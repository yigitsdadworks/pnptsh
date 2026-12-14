/**
 * Wave-5 Sprint 01 — Live PostgreSQL 17.11 + Real HTTP Integration Test
 *
 * Verifies:
 * 1. W5-1.1: hospitality-client-runtime.ts superapp-pay-aidat reads contractId and branches on
 *            HTTP 202 / PENDING_BANK_VERIFICATION / settled: false without falsely displaying
 *            "Aidat Paid (Remaining: 0.00 TRY)" or "Direct Aidat Payment Settled (FIFO)".
 * 2. W5-1.2: Multi-deed Owner Portal SSR renders ALL owner deeds + <select name="contractId"> in
 *            Aidat & Mahsup forms; pay-aidat honors contractId (and rejects foreign contractId);
 *            owner_credential with profile_id IS NULL still loads deeds/Aidat/payouts via fallback;
 *            staff & owner SSR scopedStore isolation never leaks/mutates shared store.
 * 3. W5-1.3: guestLoginAttempts & ownerResetPhoneCooldown persist in public.superapp_rate_limit_bucket
 *            across fresh createGuestOwnerSuperAppServer instances (simulating Vercel cold lambdas).
 * 4. W5-1.4: :4100 embedded POST /api/superapp/mobile-checkin rejects missing kvkkConsent (422
 *            KVKK_CONSENT_REQUIRED) and missing signature (422 SIGNATURE_REQUIRED) before check-in.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { getHospitalityInteractiveClientScript } from '@panoptesh/ui';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';
import { getLiveGuestOwnerSuperAppStore } from '../screens/GuestSuperAppScreens.js';
import { createPanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';
import { mintSignedTestStaffSession } from '../../../../packages/kernel/src/testing/test-auth-helpers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET = 'wave5-sprint01-test-hmac-secret-32chars!';
process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;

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

describe('Wave-5 Sprint 01 — EFT Aidat 202 UX, Multi-Deed Owner Portal, PG Rate-Limits & :4100 KVKK Check-In (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });

  const tenantSlug = `w5s01_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-06-15';
  const futureArrivalDate = '2026-06-22';
  const futureDepartureDate = '2026-06-26';

  // Multi-deed Owner A (2 deeds)
  const ownerAUnit1Id = crypto.randomUUID();
  const ownerAUnit2Id = crypto.randomUUID();
  const ownerAProfileId = crypto.randomUUID();
  const ownerADeed1Id = crypto.randomUUID();
  const ownerADeed2Id = crypto.randomUUID();
  const ownerADeed1No = `TS-W5A1-${suf}`;
  const ownerADeed2No = `TS-W5A2-${suf}`;
  const ownerAAidat1Id = crypto.randomUUID();
  const ownerAAidat2Id = crypto.randomUUID();

  // Null-profile_id Owner B (linked via email/phone fallback)
  const ownerBUnitId = crypto.randomUUID();
  const ownerBProfileId = crypto.randomUUID();
  const ownerBDeedId = crypto.randomUUID();
  const ownerBDeedNo = `TS-W5B-${suf}`;
  const ownerBAidatId = crypto.randomUUID();
  const ownerBOwnerId = `OWN-NULLPROF-${suf}`;
  const ownerBEmail = `nullprof.${suf.toLowerCase()}@example.com`;
  const ownerBPhone = `+90555${String(Math.floor(1000000 + Math.random() * 8999999))}`;

  // Future guest reservation for :4100 KVKK check-in test
  const futureUnitId = crypto.randomUUID();
  const futureGuestProfileId = crypto.randomUUID();
  const futureResId = crypto.randomUUID();
  const futurePnr = `W5F${suf}`;

  let superAppServer: http.Server;
  let superAppUrl = '';
  let portalServer: http.Server;
  let portalUrl = '';
  let staffCookie = '';

  beforeAll(async () => {
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);

      for (const [uid, num] of [
        [ownerAUnit1Id, `V1${suf.slice(0, 2)}`],
        [ownerAUnit2Id, `V2${suf.slice(0, 2)}`],
        [ownerBUnitId, `VB${suf.slice(0, 2)}`],
        [futureUnitId, `F1${suf.slice(0, 2)}`],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 1, 'SEC-W5', 'VACANT', 'INSPECTED')`,
          [uid, tenantUuid, baseline.blockUuid, baseline.categoryUuid, num],
        );
      }

      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, first_name, last_name, citizenship_country, email_address, mobile_phone_e164)
         VALUES
           ($1::uuid, $2::uuid, 'MultiDeed', 'OwnerA', 'TR', $3, '+905551112233'),
           ($4::uuid, $2::uuid, 'NullProf', 'OwnerB', 'TR', $5, $6),
           ($7::uuid, $2::uuid, 'Future', 'GuestW5', 'TR', 'future.w5@example.com', '+905559998877')`,
        [
          ownerAProfileId,
          tenantUuid,
          `multideed.${suf.toLowerCase()}@example.com`,
          ownerBProfileId,
          ownerBEmail,
          ownerBPhone,
          futureGuestProfileId,
        ],
      );

      // 2 deeds for Owner A, 1 deed for Owner B
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           signed_at, cooling_off_ends_at, contract_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid, 10, 15, 1, 24, 1, 1, $6::uuid, 950000.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '46 days', 'VERIFIED_OFFICIAL'),
           ($7::uuid, $2::uuid, $3::uuid, $8, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $9::uuid, 22, 15, 1, 24, 1, 1, $6::uuid, 980000.00, NOW() - INTERVAL '59 days', NOW() - INTERVAL '45 days', 'VERIFIED_OFFICIAL'),
           ($10::uuid, $2::uuid, $3::uuid, $11, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $12::uuid, 14, 15, 1, 24, 1, 1, $13::uuid, 910000.00, NOW() - INTERVAL '58 days', NOW() - INTERVAL '44 days', 'VERIFIED_OFFICIAL')`,
        [
          ownerADeed1Id,
          tenantUuid,
          baseline.vknUuid,
          ownerADeed1No,
          ownerAUnit1Id,
          ownerAProfileId,
          ownerADeed2Id,
          ownerADeed2No,
          ownerAUnit2Id,
          ownerBDeedId,
          ownerBDeedNo,
          ownerBUnitId,
          ownerBProfileId,
        ],
      );

      // HOA Annual Budget Project + Aidat accruals for each deed
      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project (
           budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
           arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 500000.00, 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '23 days', 'FINALIZED')`,
        [budgetProjectId, tenantUuid, baseline.vknUuid],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
           principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-06-30', 12000.00, 0.00, 0.00, '2026-06', 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $7::uuid, '2026-06-30', 15000.00, 0.00, 0.00, '2026-06', 'OPEN'),
           ($8::uuid, $2::uuid, $3::uuid, $4::uuid, $9::uuid, '2026-06-30', 9500.00, 0.00, 0.00, '2026-06', 'OPEN')`,
        [
          ownerAAidat1Id,
          tenantUuid,
          baseline.vknUuid,
          budgetProjectId,
          ownerADeed1Id,
          ownerAAidat2Id,
          ownerADeed2Id,
          ownerBAidatId,
          ownerBDeedId,
        ],
      );

      // Future reservation for :4100 KVKK check-in test
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, adult_count, child_count,
           reservation_status, hold_generation_token
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, 'DIRECT', $6::date, $7::date, 2, 0, 'CONFIRMED', $8::uuid)`,
        [
          futureResId,
          tenantUuid,
          futurePnr,
          futureGuestProfileId,
          futureUnitId,
          futureArrivalDate,
          futureDepartureDate,
          crypto.randomUUID(),
        ],
      );
    });

    // Seed Owner B credential with profile_id IS NULL (to verify W5-1.2 SSR fallback)
    await driver.query(
      `CREATE SCHEMA IF NOT EXISTS panoptesh_iam`,
    );
    await driver.query(
      `CREATE TABLE IF NOT EXISTS panoptesh_iam.owner_credential (
        owner_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        profile_id UUID,
        full_name TEXT NOT NULL,
        email TEXT,
        tckn TEXT,
        phone_e164 TEXT NOT NULL,
        password_hash_scrypt TEXT NOT NULL,
        must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
        temp_password_expires_at TIMESTAMPTZ,
        last_reset_requested_at TIMESTAMPTZ,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
    );
    await driver.query(
      `INSERT INTO panoptesh_iam.owner_credential (
         owner_id, tenant_id, profile_id, full_name, email, tckn, phone_e164, password_hash_scrypt
       ) VALUES ($1, $2, NULL, 'NullProf OwnerB', $3, NULL, $4, 'scrypt$test$hash')
       ON CONFLICT (owner_id) DO UPDATE SET profile_id = NULL, email = EXCLUDED.email, phone_e164 = EXCLUDED.phone_e164`,
      [ownerBOwnerId, tenantSlug, ownerBEmail, ownerBPhone],
    );

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
    });
    await new Promise<void>((resolve) => superAppServer.listen(0, '127.0.0.1', resolve));
    superAppUrl = `http://127.0.0.1:${(superAppServer.address() as AddressInfo).port}`;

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
    if (superAppServer) await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    if (portalServer) await new Promise<void>((resolve) => portalServer.close(() => resolve()));
    await driver.query(`DELETE FROM panoptesh_iam.owner_credential WHERE tenant_id = $1`, [tenantSlug]).catch(() => {});
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(`DELETE FROM public.superapp_rate_limit_bucket WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }).catch(() => {});
    await driver.close();
  });

  it('1. W5-1.1: hospitality-client-runtime superapp-pay-aidat sends contractId and branches cleanly on HTTP 202 PENDING_BANK_VERIFICATION', () => {
    const runtimeScript = getHospitalityInteractiveClientScript('GUEST_OWNER_SUPERAPP');

    // Verify contractId extraction and payload inclusion on both pay-aidat and aidat-mahsup
    expect(runtimeScript).toContain("select[name=\"contractId\"], [name=\"contractId\"]");
    expect(runtimeScript).toContain('payAidatPayload.contractId = resolvedAidatContractId;');
    expect(runtimeScript).toContain('mahsupPayload.contractId = resolvedMahsupContractId;');

    // Verify explicit 202 / PENDING_BANK_VERIFICATION / settled === false branch before settled UI update
    const payAidatIdx = runtimeScript.indexOf('data-action="superapp-pay-aidat"');
    expect(payAidatIdx).toBeGreaterThan(-1);
    const payAidatBlock = runtimeScript.slice(payAidatIdx, payAidatIdx + 5000);

    const branch202Idx = payAidatBlock.indexOf(
      "res.status === 202 || rData.settled === false || rData.status === 'PENDING_BANK_VERIFICATION'",
    );
    const settledIdx = payAidatBlock.indexOf("Aidat Paid (Remaining:");
    expect(branch202Idx).toBeGreaterThan(-1);
    expect(settledIdx).toBeGreaterThan(branch202Idx);
    expect(payAidatBlock).toContain('Pending Bank Verification (Ref: ');
    expect(payAidatBlock).toContain('Aidat remains open until Finance reconciles the IBAN transfer.');
    expect(payAidatBlock).toContain('EFT Aidat Pending Bank Verification');
  });

  it('2. W5-1.2: Multi-deed Owner SSR renders all deeds + contractId selector; pay-aidat honors contractId; profile_id IS NULL fallback works; scopedStore is isolated', async () => {
    // 2a. Multi-deed Owner A SSR
    const ownerACookie = `panoptesh_owner_session=${mintSubjectToken('owner', ownerAProfileId)}`;
    const ownerAHtmlRes = await httpRequest(
      superAppUrl,
      `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: ownerACookie } },
    );
    expect(ownerAHtmlRes.status).toBe(200);
    expect(ownerAHtmlRes.text).toContain('data-testid="owner-deeds-list"');
    expect(ownerAHtmlRes.text).toContain(ownerADeed1No);
    expect(ownerAHtmlRes.text).toContain(ownerADeed2No);
    expect(ownerAHtmlRes.text).toContain('id="owner-pay-aidat-contract"');
    expect(ownerAHtmlRes.text).toContain('name="contractId"');
    expect(ownerAHtmlRes.text).toContain(ownerADeed1Id);
    expect(ownerAHtmlRes.text).toContain(ownerADeed2Id);
    expect(ownerAHtmlRes.text).toContain('id="owner-mahsup-contract"');
    // Must not contain Owner B's deed
    expect(ownerAHtmlRes.text).not.toContain(ownerBDeedNo);

    // 2b. POST /api/superapp/pay-aidat with explicit contractId for Deed 2 -> 202 targeting Deed 2
    const payDeed2Res = await httpRequest(
      superAppUrl,
      `/api/superapp/pay-aidat?tenantId=${encodeURIComponent(tenantSlug)}`,
      {
        method: 'POST',
        headers: { cookie: ownerACookie },
        body: {
          contractId: ownerADeed2Id,
          amountTry: '5000.00',
          paymentMethod: 'EFT_IBAN',
          paymentRef: `TR99W5DEED2${suf}`,
        },
      },
    );
    expect(payDeed2Res.status, `payDeed2Res: ${payDeed2Res.text}`).toBe(202);
    expect(payDeed2Res.json?.['status']).toBe('PENDING_BANK_VERIFICATION');
    expect(payDeed2Res.json?.['settled']).toBe(false);
    expect(payDeed2Res.json?.['tsContractId']).toBe(ownerADeed2Id);
    expect(payDeed2Res.json?.['contractNo']).toBe(ownerADeed2No);

    // 2c. POST /api/superapp/pay-aidat with foreign Owner B contractId -> 422 OWNER_CONTRACT_NOT_FOUND
    const foreignDeedRes = await httpRequest(
      superAppUrl,
      `/api/superapp/pay-aidat?tenantId=${encodeURIComponent(tenantSlug)}`,
      {
        method: 'POST',
        headers: { cookie: ownerACookie },
        body: {
          contractId: ownerBDeedId,
          amountTry: '1000.00',
          paymentMethod: 'EFT_IBAN',
          paymentRef: `TR99FOREIGN${suf}`,
        },
      },
    );
    expect(foreignDeedRes.status).toBe(422);
    expect(foreignDeedRes.json?.['error']).toBe('OWNER_CONTRACT_NOT_FOUND');

    // 2d. Owner B with owner_credential.profile_id IS NULL still loads deeds & Aidat via fallback
    const ownerBCookie = `panoptesh_owner_session=${mintSubjectToken('owner', ownerBOwnerId)}`;
    const ownerBHtmlRes = await httpRequest(
      superAppUrl,
      `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: ownerBCookie } },
    );
    expect(ownerBHtmlRes.status).toBe(200);
    expect(ownerBHtmlRes.text).toContain(ownerBDeedNo);
    expect(ownerBHtmlRes.text).toContain('9500.00');
    expect(ownerBHtmlRes.text).not.toContain(ownerADeed1No);

    // 2e. scopedStore isolation: mutate shared store folioBalanceTry & bathBookings, verify staff/owner SSR never leaks or mutates shared store
    const sharedStore = getLiveGuestOwnerSuperAppStore(tenantSlug);
    sharedStore.folioBalanceTry = '77777.00';

    const staffHtmlRes = await httpRequest(
      superAppUrl,
      `/guest?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: staffCookie } },
    );
    expect(staffHtmlRes.status).toBe(200);
    expect(sharedStore.folioBalanceTry).toBe('77777.00');

    // Owner SSR must NOT see sharedStore's 77777.00 guest folio balance and must NOT pollute sharedStore snapshot with owner deeds/tokens
    const ownerIsolatedRes = await httpRequest(
      superAppUrl,
      `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}`,
      { headers: { cookie: ownerACookie } },
    );
    expect(ownerIsolatedRes.status).toBe(200);
    expect(ownerIsolatedRes.text).not.toContain('77777.00');
    const sharedSnapAfter = (sharedStore as unknown as Record<string, unknown>)['livePgSuperAppSnapshot'] as {
      deedContracts?: unknown[];
      aidatAccruals?: unknown[];
      rentalPayouts?: unknown[];
      savedCardTokens?: unknown[];
    };
    expect(sharedSnapAfter?.deedContracts ?? []).toHaveLength(0);
    expect(sharedSnapAfter?.aidatAccruals ?? []).toHaveLength(0);
    expect(sharedSnapAfter?.rentalPayouts ?? []).toHaveLength(0);
    expect(sharedSnapAfter?.savedCardTokens ?? []).toHaveLength(0);
  });

  it('3. W5-1.3: guestLoginAttempts & ownerResetPhoneCooldown persist in PG superapp_rate_limit_bucket across fresh server instances', async () => {
    const server1 = createGuestOwnerSuperAppServer({ tenantId: tenantSlug, pgDriver: driver });
    await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', resolve));
    const url1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;

    const badPnr = `LOCKPNR${suf}`;
    const resetPhone = `+90532${String(Math.floor(1000000 + Math.random() * 8999999))}`;
    const testIp = '198.51.100.42';

    try {
      // Trigger 5 failed guest-login attempts on Server 1
      for (let i = 0; i < 5; i++) {
        const failRes = await httpRequest(
          url1,
          `/api/superapp/auth/guest-login?tenantId=${encodeURIComponent(tenantSlug)}`,
          {
            method: 'POST',
            headers: { 'x-forwarded-for': testIp },
            body: { pnr: badPnr, lastName: 'WrongSurname' },
          },
        );
        expect(failRes.status, `attempt ${i + 1}: ${failRes.text}`).toBe(401);
      }

      // 6th attempt on Server 1 -> 429
      const lock1Res = await httpRequest(
        url1,
        `/api/superapp/auth/guest-login?tenantId=${encodeURIComponent(tenantSlug)}`,
        {
          method: 'POST',
          headers: { 'x-forwarded-for': testIp },
          body: { pnr: badPnr, lastName: 'WrongSurname' },
        },
      );
      expect(lock1Res.status, `lock1Res: ${lock1Res.text}`).toBe(429);
      expect(lock1Res.json?.['error']).toBe('GUEST_LOGIN_RATE_LIMITED');

      // 1st owner-reset-password on Server 1 -> 200
      const reset1Res = await httpRequest(
        url1,
        `/api/superapp/auth/owner-reset-password?tenantId=${encodeURIComponent(tenantSlug)}`,
        {
          method: 'POST',
          headers: { 'x-forwarded-for': testIp },
          body: { phone: resetPhone },
        },
      );
      expect(reset1Res.status, `reset1Res: ${reset1Res.text}`).toBe(200);
    } finally {
      await new Promise<void>((resolve) => server1.close(() => resolve()));
    }

    // Start brand-new Server 2 (empty in-memory maps — simulates Vercel cold lambda restart)
    const server2 = createGuestOwnerSuperAppServer({ tenantId: tenantSlug, pgDriver: driver });
    await new Promise<void>((resolve) => server2.listen(0, '127.0.0.1', resolve));
    const url2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

    try {
      // Guest login lockout MUST survive cold restart via PostgreSQL
      const lock2Res = await httpRequest(
        url2,
        `/api/superapp/auth/guest-login?tenantId=${encodeURIComponent(tenantSlug)}`,
        {
          method: 'POST',
          headers: { 'x-forwarded-for': testIp },
          body: { pnr: badPnr, lastName: 'WrongSurname' },
        },
      );
      expect(lock2Res.status, `lock2Res: ${lock2Res.text}`).toBe(429);
      expect(lock2Res.json?.['error']).toBe('GUEST_LOGIN_RATE_LIMITED');

      // Owner reset phone cooldown MUST survive cold restart via PostgreSQL
      const reset2Res = await httpRequest(
        url2,
        `/api/superapp/auth/owner-reset-password?tenantId=${encodeURIComponent(tenantSlug)}`,
        {
          method: 'POST',
          headers: { 'x-forwarded-for': testIp },
          body: { phone: resetPhone },
        },
      );
      expect(reset2Res.status, `reset2Res: ${reset2Res.text}`).toBe(429);
      expect(reset2Res.json?.['error']).toBe('PASSWORD_RESET_RATE_LIMITED');

      // Verify rows exist in public.superapp_rate_limit_bucket
      const bucketRows = await driver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{ bucket_kind: string; attempt_count: number }>(
          `SELECT bucket_kind, attempt_count
             FROM public.superapp_rate_limit_bucket
            WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
      );
      const kinds = new Set(bucketRows.rows.map((r) => r.bucket_kind));
      expect(kinds.has('GUEST_LOGIN_ATTEMPT')).toBe(true);
      expect(kinds.has('OWNER_RESET_PHONE_COOLDOWN')).toBe(true);
      expect(kinds.has('OWNER_RESET_IP_WINDOW')).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server2.close(() => resolve()));
    }
  });

  it('4. W5-1.4: :4100 embedded /api/superapp/mobile-checkin rejects missing KVKK consent (422) and missing signature (422)', async () => {
    const portalHeaders = {
      cookie: staffCookie,
      'x-tenant-id': tenantSlug,
    };

    // Missing kvkkConsent -> 422 KVKK_CONSENT_REQUIRED
    const noKvkkRes = await httpRequest(portalUrl, '/api/superapp/mobile-checkin', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId: futureResId,
      },
    });
    expect(noKvkkRes.status, `noKvkkRes: ${noKvkkRes.text}`).toBe(422);
    expect(noKvkkRes.json?.['error']).toBe('KVKK_CONSENT_REQUIRED');

    // kvkkConsent: true but missing signature -> 422 SIGNATURE_REQUIRED
    const noSigRes = await httpRequest(portalUrl, '/api/superapp/mobile-checkin', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId: futureResId,
        kvkkConsent: true,
      },
    });
    expect(noSigRes.status, `noSigRes: ${noSigRes.text}`).toBe(422);
    expect(noSigRes.json?.['error']).toBe('SIGNATURE_REQUIRED');

    // kvkkConsent: true + signatureData present -> 200 PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE (stays CONFIRMED)
    const validPreRes = await httpRequest(portalUrl, '/api/superapp/mobile-checkin', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId: futureResId,
        kvkkConsent: true,
        signatureData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      },
    });
    expect(validPreRes.status, `validPreRes: ${validPreRes.text}`).toBe(200);
    expect(validPreRes.json?.['status']).toBe('PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE');
    expect(validPreRes.json?.['checkedIn']).toBe(false);
  });
});
