/**
 * Wave-4 Sprint 01 — Live PostgreSQL 17.11 + Real HTTP + Real PCI Vault Integration Test
 *
 * Verifies:
 * 1. W4-1.1a: getGuestSuperAppLiveSnapshot scoping (unscoped returns 0 tokens/owner financials);
 *             Guest A's /folio-checkout SSR contains ONLY Guest A's tokens (0 from Guest B);
 *             Guest A attempting to charge Guest B's token via SAVED_VCC_TOKEN or 3DS_CREDIT_CARD -> 403 PAYMENT_TOKEN_OWNERSHIP_MISMATCH.
 * 2. W4-1.1b: Owner A's /owner-portal SSR shows ONLY Owner A's deeds (real ownerTapuDeeds hydration),
 *             Aidat debt, and rental payouts (0 data from Owner B).
 * 3. W4-1.2:  Authenticated Owner can tokenize a card on POST /api/superapp/payments/tokenize (200, not 403);
 *             POST /api/superapp/pay-aidat with unverified EFT_IBAN -> 202 PENDING_BANK_VERIFICATION + Finance ticket without reducing debt;
 *             POST /api/superapp/pay-aidat with unconfigured/declined card -> 402 PAYMENT_DECLINED without reducing debt;
 *             POST /api/superapp/pay-aidat with live PCI Vault tokenized card -> 200 + reduces Aidat balance in PG.
 * 4. W4-1.3a: :4100 embedded POST /api/superapp/express-checkout rejects empty paymentMethod on unpaid guest balance with 402
 *             EVEN when an agency window exists, and rejects card without PCI Vault with 402;
 *             :4100 embedded POST /api/superapp/mobile-checkin blocks pre-arrival check-in (PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE).
 * 5. W4-1.3b: Mobile bottom-nav renders href="/guest" for Stay when VERCEL=1.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CorePmsOperationsRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  startPciTokenizationVaultDaemon,
  type PciTokenizationVaultDaemonHandle,
} from '../../../pci-tokenization-vault/src/index.js';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';
import { createPanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';
import { mintSignedTestStaffSession } from '../../../../packages/kernel/src/testing/test-auth-helpers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET = 'wave4-sprint01-test-hmac-secret-32chars!';
process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
const PCI_SERVICE_TOKEN = 'w4-sprint01-pci-service-token';

function mintSubjectToken(kind: 'guest' | 'owner', subjectId: string): string {
  return mintGuestOrOwnerSubjectToken(kind, subjectId, SESSION_SECRET);
}

async function httpRequest(
  baseUrl: string,
  path: string,
  options?: { method?: string; headers?: Record<string, string>; body?: unknown },
): Promise<{ status: number; text: string; json: Record<string, unknown> | null }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options?.headers ?? {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { status: res.status, text, json };
}

describe('Wave-4 Sprint 01 — SuperApp PCI/KVKK Isolation, Owner Aidat & Embedded Checkout Security (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const opsRepo = new CorePmsOperationsRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantSlug = `w4s01_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-06-15';
  const futureArrivalDate = '2026-06-20';
  const futureDepartureDate = '2026-06-24';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();

  // Guest A & Guest B
  const unitAId = crypto.randomUUID();
  const unitBId = crypto.randomUUID();
  const unitFutureId = crypto.randomUUID();
  const guestAProfileId = crypto.randomUUID();
  const guestBProfileId = crypto.randomUUID();
  const guestFutureProfileId = crypto.randomUUID();
  const reservationAId = crypto.randomUUID();
  const reservationBId = crypto.randomUUID();
  const reservationFutureId = crypto.randomUUID();
  const pnrA = `W4GA${suf}`;
  const pnrB = `W4GB${suf}`;
  const pnrFuture = `W4GF${suf}`;
  const tokenGuestA = `tok_guestA_${suf}11`;
  const tokenGuestB = `tok_guestB_${suf}22`;

  // Owner A & Owner B
  const ownerAUnitId = crypto.randomUUID();
  const ownerBUnitId = crypto.randomUUID();
  const ownerAProfileId = crypto.randomUUID();
  const ownerBProfileId = crypto.randomUUID();
  const ownerAContractId = crypto.randomUUID();
  const ownerBContractId = crypto.randomUUID();
  const ownerAContractNo = `TS-W4A-${suf}`;
  const ownerBContractNo = `TS-W4B-${suf}`;
  const ownerAAidatId = crypto.randomUUID();
  const ownerBAidatId = crypto.randomUUID();

  let vposServer: http.Server;
  let pciVault: PciTokenizationVaultDaemonHandle;
  let superAppWithVault: http.Server;
  let superAppWithVaultUrl = '';
  let superAppNoVault: http.Server;
  let superAppNoVaultUrl = '';
  let portalServer: http.Server;
  let portalUrl = '';
  let staffCookie = '';

  beforeAll(async () => {
    vposServer = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (c) => {
        raw += String(c);
      });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            approved: true,
            authCode: `AUTH-W4-${Date.now().toString(36).toUpperCase().slice(-6)}`,
            rrn: `RRN${Date.now().toString().slice(-9)}`,
          }),
        );
      });
    });
    await new Promise<void>((resolve) => vposServer.listen(0, '127.0.0.1', resolve));
    const vposUrl = `http://127.0.0.1:${(vposServer.address() as AddressInfo).port}`;

    pciVault = await startPciTokenizationVaultDaemon({
      host: '127.0.0.1',
      port: 0,
      masterKek: crypto.randomBytes(32),
      serviceAuthToken: PCI_SERVICE_TOKEN,
      disableDiskStore: true,
      vposConfig: {
        gatewayUrl: vposUrl,
        apiKey: 'w4-vpos-api-key',
      },
    });

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [baseline.tenantUuid],
      );
      const effectiveVknId = baseline.vknUuid;
      const effectiveBlockId = baseline.blockUuid;
      const effectiveCatId = baseline.categoryUuid;

      // Physical units
      for (const [uid, num, fo, hk] of [
        [unitAId, `A${suf.slice(0, 3)}`, 'OCCUPIED', 'INSPECTED'],
        [unitBId, `B${suf.slice(0, 3)}`, 'OCCUPIED', 'INSPECTED'],
        [unitFutureId, `F${suf.slice(0, 3)}`, 'VACANT', 'INSPECTED'],
        [ownerAUnitId, `VA${suf.slice(0, 2)}`, 'VACANT', 'INSPECTED'],
        [ownerBUnitId, `VB${suf.slice(0, 2)}`, 'VACANT', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 1, 'SEC-W4', $6, $7)`,
          [uid, tenantUuid, effectiveBlockId, effectiveCatId, num, fo, hk],
        );
      }

      // Golden profiles
      for (const [pid, first, last] of [
        [guestAProfileId, 'GuestA', 'Alpha'],
        [guestBProfileId, 'GuestB', 'Beta'],
        [guestFutureProfileId, 'Future', 'Arriver'],
        [ownerAProfileId, 'OwnerA', 'Primary'],
        [ownerBProfileId, 'OwnerB', 'Other'],
      ] as const) {
        await client.query(
          `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country)
           VALUES ($1::uuid, $2::uuid, $3, $4, 'TR')`,
          [pid, tenantUuid, first, last],
        );
      }

      // Reservations: Guest A (CHECKED_IN), Guest B (CHECKED_IN), Future (CONFIRMED, arrival > businessDate)
      for (const [rid, pnr, pid, uid, arr, dep, st] of [
        [reservationAId, pnrA, guestAProfileId, unitAId, '2026-06-14', '2026-06-17', 'CHECKED_IN'],
        [reservationBId, pnrB, guestBProfileId, unitBId, '2026-06-14', '2026-06-17', 'CHECKED_IN'],
        [reservationFutureId, pnrFuture, guestFutureProfileId, unitFutureId, futureArrivalDate, futureDepartureDate, 'CONFIRMED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
             channel_source_code, arrival_date, departure_date, adult_count, child_count,
             reservation_status, hold_generation_token
           ) VALUES (
             $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
             'DIRECT', $6::date, $7::date, 2, 0,
             $8, $9::uuid
           )`,
          [rid, tenantUuid, pnr, pid, uid, arr, dep, st, crypto.randomUUID()],
        );
      }

      // Folio windows for Guest A: W1 (GUEST, 1500.00 TRY) + W3 (AGENCY/CORPORATE, 5000.00 TRY)
      const winA1Id = crypto.randomUUID();
      const winA3Id = crypto.randomUUID();
      const winB1Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, window_number, seller_vkn_id, window_purpose, window_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'GUEST_ACCOMMODATION', 'OPEN'),
           ($5::uuid, $2::uuid, $3::uuid, 3, $4::uuid, 'AGENCY_PACKAGE_BILLING', 'OPEN'),
           ($6::uuid, $2::uuid, $7::uuid, 1, $4::uuid, 'GUEST_ACCOMMODATION', 'OPEN')`,
        [winA1Id, tenantUuid, reservationAId, effectiveVknId, winA3Id, winB1Id, reservationBId],
      );

      // Saved card tokens in pay_by_link_intent: one for Guest A, one for Guest B
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, expires_at, payment_method, intent_type, payment_token_ref
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1500.00, 'TRY', 1, 'GARANTI_VPOS', 'AUTHORIZED', NOW() + INTERVAL '24 hours', 'SAVED_VCC_TOKEN', '3DS_PAYMENT', $5),
           ($6::uuid, $2::uuid, $7::uuid, $8::uuid, 2200.00, 'TRY', 1, 'ISBANK_VPOS', 'AUTHORIZED', NOW() + INTERVAL '24 hours', 'SAVED_VCC_TOKEN', '3DS_PAYMENT', $9)`,
        [
          crypto.randomUUID(),
          tenantUuid,
          reservationAId,
          crypto.randomUUID(),
          tokenGuestA,
          crypto.randomUUID(),
          reservationBId,
          crypto.randomUUID(),
          tokenGuestB,
        ],
      );

      // Timeshare deed contracts for Owner A and Owner B
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           signed_at, cooling_off_ends_at, contract_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid, 12, 15, 1, 24, 1, 1, $6::uuid, 450000.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '46 days', 'VERIFIED_OFFICIAL'),
           ($7::uuid, $2::uuid, $3::uuid, $8, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $9::uuid, 18, 15, 1, 24, 1, 1, $10::uuid, 520000.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '46 days', 'VERIFIED_OFFICIAL')`,
        [
          ownerAContractId,
          tenantUuid,
          effectiveVknId,
          ownerAContractNo,
          ownerAUnitId,
          ownerAProfileId,
          ownerBContractId,
          ownerBContractNo,
          ownerBUnitId,
          ownerBProfileId,
        ],
      );

      // HOA Annual Budget Project + Separate Aidat accruals for Owner A (1111.10) and Owner B (9999.90)
      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project (
           budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
           arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 500000.00, 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '23 days', 'FINALIZED')`,
        [budgetProjectId, tenantUuid, effectiveVknId],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
           principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-06-30', 1111.10, 0.00, 0.00, '2026-06', 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $7::uuid, '2026-06-30', 9999.90, 0.00, 0.00, '2026-06', 'OPEN')`,
        [ownerAAidatId, tenantUuid, effectiveVknId, budgetProjectId, ownerAContractId, ownerBAidatId, ownerBContractId],
      );

      // Separate Rental Pool Payouts for Owner A (10000.00 / 5600.00) and Owner B (80000.00 / 44800.00)
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout (
           payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime, gross_room_revenue_try,
           ota_agency_comm_try, hk_turnover_fee_try, operator_mgmt_share_try,
           net_distributable_try, aidat_mahsup_offset_try, gvk_stopaj_rate_pct,
           gvk_stopaj_amount_try, kdv2_reverse_charge_try, net_bank_payout_try, mahsup_settlement_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 2026, true, 'GVK_94_INDIVIDUAL_20_STOPAJ', 10000.00, 0.00, 0.00, 3000.00, 7000.00, 0.00, 20.00, 1400.00, 0.00, 5600.00, 'UNSETTLED'),
           ($5::uuid, $2::uuid, $6::uuid, $7::uuid, 2026, true, 'GVK_94_INDIVIDUAL_20_STOPAJ', 80000.00, 0.00, 0.00, 24000.00, 56000.00, 0.00, 20.00, 11200.00, 0.00, 44800.00, 'UNSETTLED')`,
        [crypto.randomUUID(), tenantUuid, ownerAContractId, ownerAProfileId, crypto.randomUUID(), ownerBContractId, ownerBProfileId],
      );
    });

    // Post real balanced double-entry folio charges to Guest A (W1: 1500 TRY, W3 Agency: 5000 TRY)
    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId: reservationAId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      departmentCode: 'ROOMS',
      grossAmountTry: '1500.00',
      description: 'Guest A Room Charge',
    });
    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId: reservationAId,
      windowNumber: 3,
      trxCode: 'AGENCY_PACKAGE',
      departmentCode: 'ROOMS',
      grossAmountTry: '5000.00',
      description: 'Agency Package Charge W3',
    });

    superAppWithVault = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      hardwareDaemons: {
        pciVaultUrl: pciVault.url,
        pciServiceToken: PCI_SERVICE_TOKEN,
      },
    });
    await new Promise<void>((resolve) => superAppWithVault.listen(0, '127.0.0.1', resolve));
    superAppWithVaultUrl = `http://127.0.0.1:${(superAppWithVault.address() as AddressInfo).port}`;

    superAppNoVault = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
    });
    await new Promise<void>((resolve) => superAppNoVault.listen(0, '127.0.0.1', resolve));
    superAppNoVaultUrl = `http://127.0.0.1:${(superAppNoVault.address() as AddressInfo).port}`;

    portalServer = createPanopteshPortalServer();
    await new Promise<void>((resolve) => portalServer.listen(0, '127.0.0.1', resolve));
    portalUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;

    const signedStaffTok = mintSignedTestStaffSession(
      { roleCode: 'GENERAL_MANAGER', tenantId: tenantSlug, tenantUuid },
      SESSION_SECRET,
    ).replace(/^panoptesh_session=/, '');
    staffCookie = `panoptesh_session=${signedStaffTok}; panoptesh_staff_session=${signedStaffTok}`;
  });

  afterAll(async () => {
    if (superAppWithVault) {
      await new Promise<void>((resolve) => superAppWithVault.close(() => resolve()));
    }
    if (superAppNoVault) {
      await new Promise<void>((resolve) => superAppNoVault.close(() => resolve()));
    }
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer.close(() => resolve()));
    }
    if (pciVault) await pciVault.stop();
    if (vposServer) {
      await new Promise<void>((resolve) => vposServer.close(() => resolve()));
    }
    await driver.close();
  });

  it('1. W4-1.1a: Unscoped snapshot returns 0 tokens/owner data; Guest A /folio-checkout shows ONLY Guest A tokens (0 from Guest B); foreign SAVED_VCC_TOKEN returns 403 PAYMENT_TOKEN_OWNERSHIP_MISMATCH', async () => {
    // 1. Unscoped call MUST return empty arrays for sensitive fields
    const unscoped = await opsRepo.getGuestSuperAppLiveSnapshot(tenantSlug);
    expect(unscoped.savedCardTokens).toEqual([]);
    expect(unscoped.deedContracts).toEqual([]);
    expect(unscoped.aidatAccruals).toEqual([]);
    expect(unscoped.rentalPayouts).toEqual([]);

    // 2. Scoped call for Guest A returns ONLY Guest A's token
    const scopedA = await opsRepo.getGuestSuperAppLiveSnapshot(tenantSlug, {
      reservationId: reservationAId,
      guestProfileId: guestAProfileId,
    });
    expect(scopedA.savedCardTokens.map((t) => t.payment_token_ref)).toEqual([tokenGuestA]);
    expect(scopedA.savedCardTokens.some((t) => t.payment_token_ref === tokenGuestB)).toBe(false);

    // 3. Guest A SSR /folio-checkout contains Guest A's token and NEVER Guest B's token
    const guestACookie = `panoptesh_guest_session=${mintSubjectToken('guest', reservationAId)}`;
    const folioHtml = await httpRequest(
      superAppWithVaultUrl,
      `/folio-checkout?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: guestACookie } },
    );
    expect(folioHtml.status).toBe(200);
    expect(folioHtml.text).toContain(tokenGuestA);
    expect(folioHtml.text).not.toContain(tokenGuestB);

    // 4. Guest A attempting to charge Guest B's token via SAVED_VCC_TOKEN -> 403 PAYMENT_TOKEN_OWNERSHIP_MISMATCH
    const foreignVccRes = await httpRequest(superAppWithVaultUrl, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: { cookie: guestACookie },
      body: {
        tenantId: tenantSlug,
        reservationId: reservationAId,
        paymentMethod: 'SAVED_VCC_TOKEN',
        paymentToken: tokenGuestB,
      },
    });
    expect(foreignVccRes.status).toBe(403);
    expect(foreignVccRes.json?.['error']).toBe('PAYMENT_TOKEN_OWNERSHIP_MISMATCH');

    // 5. Guest A attempting to charge Guest B's token even by switching paymentMethod to 3DS_CREDIT_CARD -> 403 PAYMENT_TOKEN_OWNERSHIP_MISMATCH
    const foreignCardRes = await httpRequest(superAppWithVaultUrl, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: { cookie: guestACookie },
      body: {
        tenantId: tenantSlug,
        reservationId: reservationAId,
        paymentMethod: '3DS_CREDIT_CARD',
        paymentToken: tokenGuestB,
      },
    });
    expect(foreignCardRes.status).toBe(403);
    expect(foreignCardRes.json?.['error']).toBe('PAYMENT_TOKEN_OWNERSHIP_MISMATCH');
  });

  it('2. W4-1.1b: Owner A /owner-portal SSR shows ONLY Owner A deeds (hydrated from PG), Aidat, and rental payouts (0 data from Owner B)', async () => {
    const ownerACookie = `panoptesh_owner_session=${mintSubjectToken('owner', ownerAProfileId)}`;
    const ownerHtml = await httpRequest(
      superAppWithVaultUrl,
      `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: ownerACookie } },
    );
    expect(ownerHtml.status).toBe(200);

    // Owner A's own deed, Aidat, and rental payouts MUST appear
    expect(ownerHtml.text).toContain(ownerAContractNo);
    expect(ownerHtml.text).toContain('1111.10 TRY');
    expect(ownerHtml.text).toContain('10000.00 TRY');
    expect(ownerHtml.text).toContain('5600.00 TRY');

    // Owner B's deed, Aidat, combined Aidat, and rental payouts MUST NOT appear
    expect(ownerHtml.text).not.toContain(ownerBContractNo);
    expect(ownerHtml.text).not.toContain('9999.90 TRY');
    expect(ownerHtml.text).not.toContain('11111.00 TRY');
    expect(ownerHtml.text).not.toContain('80000.00 TRY');
    expect(ownerHtml.text).not.toContain('90000.00 TRY');
    expect(ownerHtml.text).not.toContain('44800.00 TRY');
  });

  it('3. W4-1.2: Authenticated Owner can tokenize card on /payments/tokenize (200); /pay-aidat enforces EFT 202 hold, 402 when PCI Vault unconfigured, and 200 when PCI Vault authorizes', async () => {
    const ownerACookie = `panoptesh_owner_session=${mintSubjectToken('owner', ownerAProfileId)}`;

    // 1. Authenticated Owner can tokenize card via PCI Vault (NOT 403!)
    const tokRes = await httpRequest(superAppWithVaultUrl, '/api/superapp/payments/tokenize', {
      method: 'POST',
      headers: { cookie: ownerACookie },
      body: {
        pan: '4532015112830366',
        expiryMonth: 12,
        expiryYear: 2029,
        cvv: '123',
      },
    });
    expect(tokRes.status, `tokenize body: ${tokRes.text}`).toBe(200);
    expect(tokRes.json?.['ok']).toBe(true);
    const ownerCardToken = String(tokRes.json?.['token'] ?? '');
    expect(ownerCardToken).toMatch(/^tok_/i);

    // 2. Unverified EFT_IBAN -> HTTP 202 PENDING_BANK_VERIFICATION + Finance ticket, Aidat debt UNCHANGED in PG
    const eftRes = await httpRequest(superAppWithVaultUrl, '/api/superapp/pay-aidat', {
      method: 'POST',
      headers: { cookie: ownerACookie },
      body: {
        tenantId: tenantSlug,
        contractId: ownerAContractId,
        amountTry: '500.00',
        paymentMethod: 'EFT_IBAN',
        ibanRef: 'TR330006100519786457841326',
      },
    });
    expect(eftRes.status, `eftRes body: ${eftRes.text}`).toBe(202);
    expect(eftRes.json?.['status']).toBe('PENDING_BANK_VERIFICATION');
    expect(eftRes.json?.['settled']).toBe(false);
    expect(eftRes.json?.['paymentIntentId']).toBeTruthy();
    expect(eftRes.json?.['financeTicketId']).toBeTruthy();

    // Verify Aidat debt is STILL 0.00 paid in PG
    const afterEftCheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ paid_principal_try: string }>(
        `SELECT paid_principal_try::text FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND aidat_id = $2::uuid`,
        [tenantUuid, ownerAAidatId],
      ),
    );
    expect(Number(afterEftCheck.rows[0]?.paid_principal_try)).toBe(0);

    // 3. CARD_3DS when PCI Vault is UNCONFIGURED -> HTTP 402 PAYMENT_DECLINED, Aidat debt UNCHANGED
    const prevEnvVault = process.env['PANOPTESH_PCI_VAULT_URL'];
    delete process.env['PANOPTESH_PCI_VAULT_URL'];
    try {
      const noVaultRes = await httpRequest(superAppNoVaultUrl, '/api/superapp/pay-aidat', {
        method: 'POST',
        headers: { cookie: ownerACookie },
        body: {
          tenantId: tenantSlug,
          contractId: ownerAContractId,
          amountTry: '500.00',
          paymentMethod: 'CARD_3DS',
          paymentTokenRef: ownerCardToken,
        },
      });
      expect(noVaultRes.status, `noVaultRes body: ${noVaultRes.text}`).toBe(402);
      expect(noVaultRes.json?.['error']).toBe('PAYMENT_DECLINED');
    } finally {
      if (prevEnvVault !== undefined) process.env['PANOPTESH_PCI_VAULT_URL'] = prevEnvVault;
    }

    // 4. CARD_3DS with live PCI Vault -> HTTP 200, vposAuthCode returned, Aidat debt reduced in PG
    const paidCardRes = await httpRequest(superAppWithVaultUrl, '/api/superapp/pay-aidat', {
      method: 'POST',
      headers: { cookie: ownerACookie },
      body: {
        tenantId: tenantSlug,
        contractId: ownerAContractId,
        amountTry: '500.00',
        paymentMethod: 'CARD_3DS',
        paymentTokenRef: ownerCardToken,
      },
    });
    expect(paidCardRes.status, `paidCardRes body: ${paidCardRes.text}`).toBe(200);
    expect(paidCardRes.json?.['ok']).toBe(true);
    expect(paidCardRes.json?.['vposAuthCode']).toBeTruthy();

    const afterCardCheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ paid_principal_try: string }>(
        `SELECT paid_principal_try::text FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND aidat_id = $2::uuid`,
        [tenantUuid, ownerAAidatId],
      ),
    );
    expect(Number(afterCardCheck.rows[0]?.paid_principal_try)).toBe(500);
  });

  it('4. W4-1.3a: :4100 embedded /express-checkout rejects empty paymentMethod with 402 even with agency window & requires PCI Vault on card; :4100 /mobile-checkin blocks pre-arrival', async () => {
    const portalHeaders = { cookie: staffCookie, 'x-tenant-id': tenantSlug };

    // 1. Empty paymentMethod on unpaid Guest A (who ALSO has W3 Agency window!) -> 402 OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT
    const emptyMethodRes = await httpRequest(portalUrl, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId: reservationAId,
        paymentMethod: '',
      },
    });
    expect(emptyMethodRes.status, `emptyMethodRes: ${emptyMethodRes.text}`).toBe(402);
    expect(emptyMethodRes.json?.['error']).toBe('OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT');

    // Verify Guest A is STILL CHECKED_IN in PG
    const resACheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationAId],
      ),
    );
    expect(resACheck.rows[0]?.reservation_status).toBe('CHECKED_IN');

    // 2. Card method without PCI Vault configured -> 402 PAYMENT_DECLINED
    const prevVault = process.env['PANOPTESH_PCI_VAULT_URL'];
    delete process.env['PANOPTESH_PCI_VAULT_URL'];
    try {
      const cardNoVaultRes = await httpRequest(portalUrl, '/api/superapp/express-checkout', {
        method: 'POST',
        headers: portalHeaders,
        body: {
          tenantId: tenantSlug,
          reservationId: reservationAId,
          paymentMethod: '3DS_CREDIT_CARD',
          paymentToken: 'tok_unauth_portal_999',
        },
      });
      expect(cardNoVaultRes.status, `cardNoVaultRes: ${cardNoVaultRes.text}`).toBe(402);
      expect(cardNoVaultRes.json?.['error']).toBe('PAYMENT_DECLINED');
    } finally {
      if (prevVault !== undefined) process.env['PANOPTESH_PCI_VAULT_URL'] = prevVault;
    }

    // 3. :4100 /api/superapp/mobile-checkin on future reservation (businessDate < arrivalDate) -> PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE, stays CONFIRMED
    const preCheckInRes = await httpRequest(portalUrl, '/api/superapp/mobile-checkin', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId: reservationFutureId,
        kvkkConsent: true,
        signatureAccepted: true,
      },
    });
    expect(preCheckInRes.status, `preCheckInRes: ${preCheckInRes.text}`).toBe(200);
    expect(preCheckInRes.json?.['status']).toBe('PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE');
    expect(preCheckInRes.json?.['checkedIn']).toBe(false);

    const futureResCheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, reservationFutureId],
      ),
    );
    expect(futureResCheck.rows[0]?.reservation_status).toBe('CONFIRMED');
  });

  it('5. W4-1.3b: Mobile bottom-nav renders href="/guest" for Stay when VERCEL=1', async () => {
    const prevVercel = process.env['VERCEL'];
    process.env['VERCEL'] = '1';
    try {
      const guestACookie = `panoptesh_guest_session=${mintSubjectToken('guest', reservationAId)}`;
      const htmlRes = await httpRequest(
        superAppWithVaultUrl,
        `/guest?tenantId=${encodeURIComponent(tenantSlug)}`,
        { headers: { cookie: guestACookie } },
      );
      expect(htmlRes.status).toBe(200);
      const bottomNavMatch = htmlRes.text.match(/<nav[^>]*class="neon-bottom-nav"[\s\S]*?<\/nav>/);
      expect(bottomNavMatch).toBeTruthy();
      expect(bottomNavMatch![0]).toContain('<a href="/guest"');
      expect(bottomNavMatch![0]).toContain('<span>Stay</span>');
      expect(bottomNavMatch![0]).not.toContain('<a href="/"');
    } finally {
      if (prevVercel === undefined) delete process.env['VERCEL'];
      else process.env['VERCEL'] = prevVercel;
    }
  });
});
