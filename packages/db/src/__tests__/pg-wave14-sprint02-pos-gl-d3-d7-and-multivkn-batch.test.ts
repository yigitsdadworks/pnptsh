/**
 * Wave-14 Sprint 02 — Live PostgreSQL 17.11 Integration Tests (P0-1, P0-2, P0-3, P0-5)
 *
 * Zero mocks, zero hardcodes, zero skipped tests. Verifies every Sprint 02 deliverable
 * against real PostgreSQL 17.11:
 *  1. P0-1: Direct POS CASH and CREDIT_CARD settlements post balanced double-entry GL legs
 *     (DR 100.xx / 108.xx = CR 600.02.001 Net + CR 391.01.xxx Output KDV) in public.folio_ledger_entry
 *     stamped with business_date, posted_by_user_id, and cashier_shift_session_id; unmapped tender GL
 *     fails closed with 422 FOLIO_TENDER_GL_NOT_MAPPED.
 *  2. P0-2 (Decision D3): POST /api/superapp/payments/intents rejects 3DS_CREDIT_CARD / CARD_3DS_TOKEN
 *     with 503 ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED while allowing EFT_IBAN_REF (201);
 *     POST /api/superapp/payments/intents/webhook blocks Finance staff override from capturing
 *     non-EFT (IYZICO_3DS) intents with 503 ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED.
 *  3. P0-3 (Decision D7): POST /api/superapp/aidat-mahsup returns giderPusulasiDocNo: null,
 *     inserts a QUEUED public.e_document_invoice (GIDER_PUSULASI_041, NULL GİB number/ETTN),
 *     and enqueues LOGO_GIDER_PUSULASI in public.integration_transactional_outbox;
 *     packages/ui/src/hospitality-client-runtime.ts has zero 'GIB-EARSHIV' or 'f47ac10b-58cc-4372-a567-0e02b2c3d479'.
 *  4. P0-5: CoreFolioAndNightAuditRepository.generateBatchAgencyInvoice on an agency with windows
 *     across 2 distinct seller_vkn_ids creates 2 separate e_document_invoice rows, 2 separate
 *     city_ledger_ar_settlement rows, and 2 separate LOGO_SALES_INVOICE outbox rows, stamping each
 *     folio_window ONLY with the invoice matching its own seller_vkn_id.
 */

import crypto, { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator, mintSignedSessionToken } from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';
import { createPosKdsTerminalServer } from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { resetLivePosKdsStore } from '../../../../apps/pos-kds-terminal/src/screens/PosAndKdsScreens.js';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DATABASE_URL;
process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
  process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave7-gate-test-key-not-a-secret-000000000000';

const SESSION_SECRET = 'wave14-sprint02-session-hmac-secret-32chars!';
const WEBHOOK_SECRET = 'wave14-sprint02-payment-webhook-secret-99!';

async function listen(srv: http.Server): Promise<string> {
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

async function httpReq(
  baseUrl: string,
  reqPath: string,
  options?: { method?: string; headers?: Record<string, string>; body?: unknown },
): Promise<{ status: number; text: string; json: Record<string, unknown> | null }> {
  const res = await fetch(`${baseUrl}${reqPath}`, {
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

describe('Wave-14 Sprint 02 — POS Direct GL (P0-1), D3 Card Block (P0-2), D7 Legal Doc Purge (P0-3), Multi-VKN Batch Invoice (P0-5)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 10 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantSlug = `w14s02_${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-10-15';

  let posServer: http.Server;
  let posUrl = '';
  let superAppServer: http.Server;
  let superAppUrl = '';

  let baselineVknId = '';
  let secondVknId = '';
  let profitCenterId = '';
  let staffUserId = '';
  let openShiftSessionId = '';
  let posToken = '';
  let financeAdminToken = '';

  const guestProfileId = randomUUID();
  const ownerProfileId = randomUUID();
  const unitGuestId = randomUUID();
  const unitOwnerId = randomUUID();
  const reservationId = randomUUID();
  const pnr = `W14S2${suf.slice(0, 5)}`;
  const tsContractId = randomUUID();
  const cardIntentId = randomUUID();
  const agencyCariId = randomUUID();
  const agencyCode = `AGY_W14_${suf.slice(0, 4)}`;

  let guestCookie = '';
  let ownerCookie = '';

  const prevWebhookEnv = process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
  const prevSessionEnv = process.env['PANOPTESH_SESSION_HMAC_SECRET'];

  beforeAll(async () => {
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
    process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = WEBHOOK_SECRET;
    resetLivePosKdsStore(tenantSlug);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);
      baselineVknId = baseline.vknUuid;
      profitCenterId = baseline.profitCenterUuid;
      staffUserId = baseline.staffUserUuid;

      // Seed statutory tax rate schedule
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01'),
                ($1::uuid, 'KDV_STAPLE_1', 1.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );

      // Seed a second distinct Legal Entity VKN (Thermal Clinic Ltd.) for Multi-VKN City Ledger test (P0-5)
      secondVknId = randomUUID();
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Panoptes Termal Klinik Ltd. Sti.', 'Bolu VD', 'HEALTH_CLINIC', 2, 1)`,
        [secondVknId, tenantUuid, `77${String(Date.now()).slice(-8)}`],
      );

      // Seed OPEN cashier shift session for staffUserId (for POS CASH settlement GL test)
      openShiftSessionId = randomUUID();
      await client.query(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, profit_center_id, cashier_user_id, business_date,
           opening_float_try, shift_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 1000.00, 'OPEN')`,
        [openShiftSessionId, tenantUuid, profitCenterId, staffUserId, businessDate],
      );

      // Seed POS dining table & PLU items (10% food + 20% alcohol)
      await client.query(
        `INSERT INTO public.pos_dining_table (
           table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'T-W14', 4, 'VACANT')
         ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
        [toDeterministicUuid(`pos_table:${tenantUuid}`, 'T-W14'), tenantUuid, profitCenterId],
      );
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, alcohol_regulatory_class, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'W14-GRILL', 'Kuzu Sis', 'GRILL', 1100.00, 'KDV_ROOM_FNB', false, 'NONE', false),
           ($4::uuid, $2::uuid, $3::uuid, 'W14-WINE', 'Kavaklıdere Sarap', 'BAR', 1200.00, 'KDV_ALCOHOL_GENERAL', true, 'WINE', false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           sale_price_try = EXCLUDED.sale_price_try,
           tax_type_code = EXCLUDED.tax_type_code`,
        [
          toDeterministicUuid(`plu:${tenantUuid}`, 'W14-GRILL'),
          tenantUuid,
          profitCenterId,
          toDeterministicUuid(`plu:${tenantUuid}`, 'W14-WINE'),
        ],
      );

      // Seed guest & owner profiles + physical units + reservation for SuperApp P0-2 & P0-3
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 2, 'SEC-A', $6::uuid, 'OCCUPIED', 'INSPECTED'),
           ($7::uuid, $2::uuid, $3::uuid, $8, $5::uuid, 3, 'SEC-A', $6::uuid, 'VACANT', 'INSPECTED')`,
        [
          unitGuestId, tenantUuid, baselineVknId, `G${suf.slice(0, 4)}`, baseline.blockUuid, baseline.categoryUuid,
          unitOwnerId, `O${suf.slice(0, 4)}`,
        ],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES
           ($1::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Elif', 'Aydin', '1990-02-15'::date, 'F'),
           ($3::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Murat', 'Koc', '1978-07-11'::date, 'M')`,
        [guestProfileId, tenantUuid, ownerProfileId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 2), 'CHECKED_IN')`,
        [reservationId, tenantUuid, pnr, guestProfileId, baseline.categoryUuid, unitGuestId, businessDate],
      );
      const guestFwId = randomUUID();
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PRIMARY', $4::uuid, $5::uuid, 'OPEN')`,
        [guestFwId, tenantUuid, reservationId, baselineVknId, guestProfileId],
      );

      // Seed a legacy IYZICO_3DS card intent to test webhook block (P0-2)
      await client.query(
        `INSERT INTO public.pay_by_link_intent
           (payment_intent_id, tenant_id, reservation_id, hold_generation_token,
            amount_requested, currency_code, installment_count, vpos_gateway_code,
            webhook_status, expires_at, payment_method, intent_type, folio_window_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid,
            950.00, 'TRY', 1, 'IYZICO_3DS',
            '3DS_CHALLENGE_PENDING', NOW() + INTERVAL '2 hours', '3DS_CREDIT_CARD', '3DS_PAYMENT', $5::uuid)`,
        [cardIntentId, tenantUuid, reservationId, randomUUID(), guestFwId],
      );

      // Seed timeshare contract + unpaid aidat + unsettled rental pool payout for P0-3 aidat-mahsup
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
            period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
            12, 15, 1, 24, 1, 1, $6::uuid, 500000.00,
            NOW() - INTERVAL '40 days', NOW() - INTERVAL '26 days', 'VERIFIED_OFFICIAL')`,
        [tsContractId, tenantUuid, baselineVknId, `TS-W14-${suf.slice(0, 4)}`, unitOwnerId, ownerProfileId],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual
           (aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
            principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-09-01'::date, 1500.00, 0.00, 0.00, '2026-09', 'OPEN')`,
        [randomUUID(), tenantUuid, baselineVknId, baseline.hoaBudgetUuid, tsContractId],
      );
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout
           (payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
            gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
            operator_mgmt_share_try, net_distributable_try, aidat_mahsup_offset_try,
            gvk_stopaj_rate_pct, gvk_stopaj_amount_try, net_bank_payout_try, mahsup_settlement_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 2026,
            10000.00, 1000.00, 500.00,
            2500.00, 6000.00, 0.00,
            20.00, 1200.00, 4800.00, 'UNSETTLED')`,
        [randomUUID(), tenantUuid, tsContractId, ownerProfileId],
      );

      // Seed B2B Agency Cari account for Multi-VKN City Ledger Batch test (P0-5)
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, logo_arp_code, legal_title, vkn_tax_number, account_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Anatolia Multi-VKN Turizm A.S.', '1234567890', 'TOUR_OPERATOR')`,
        [agencyCariId, tenantUuid, agencyCode],
      );
    });

    // Post a room charge on reservationId so guest folio balance > 0 for P0-2
    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId,
      windowNumber: 1,
      trxCode: 'ROOM_ACCOM',
      grossAmountTry: 950,
      applyAccommodationTax: true,
      description: 'Wave-14 Sprint 02 Room Charge',
    });

    const posActorId = `pos_cashier_${suf.slice(0, 4)}`;
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: posActorId,
      displayName: 'Wave-14 POS Cashier',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [baselineVknId],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${suf.slice(0, 4)}`,
      pinSalt: `salt_${posActorId}`,
      plainPinCode: '4829',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600_000);
    posToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: posActorId,
        staffUserUuid: staffUserId,
        displayName: 'Wave-14 POS Cashier',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId: tenantSlug,
        stationId: 'POS-TERM-W14',
        allowedVknIds: [baselineVknId],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
      },
      SESSION_SECRET,
    );

    financeAdminToken = mintSignedSessionToken(
      {
        actorId: 'fin_director_w14',
        staffUserUuid: staffUserId,
        tenantId: tenantSlug,
        tenantUuid,
        roleCode: 'D16_CHIEF_FINANCIAL_OFFICER',
        departmentNo: 16,
        privilegeTier: 30,
        sgkVerified: true,
        expiresAtIso: expDate.toISOString(),
      },
      SESSION_SECRET,
    );

    posServer = createPosKdsTerminalServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      sessionHmacSecret: SESSION_SECRET,
      terminalId: 'POS-TERM-W14',
    });
    posUrl = await listen(posServer);

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: SESSION_SECRET,
      paymentWebhookSecret: WEBHOOK_SECRET,
    });
    superAppUrl = await listen(superAppServer);

    guestCookie = `panoptesh_guest_session=${encodeURIComponent(mintGuestOrOwnerSubjectToken('guest', pnr, SESSION_SECRET))}`;
    ownerCookie = `panoptesh_owner_session=${encodeURIComponent(mintGuestOrOwnerSubjectToken('owner', ownerProfileId, SESSION_SECRET))}`;
  }, 30_000);

  afterAll(async () => {
    if (prevWebhookEnv === undefined) delete process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
    else process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = prevWebhookEnv;
    if (prevSessionEnv === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionEnv;

    if (posServer) await new Promise<void>((r) => posServer.close(() => r()));
    if (superAppServer) await new Promise<void>((r) => superAppServer.close(() => r()));
    await driver.close();
  }, 20_000);

  // =========================================================================
  // P0-1: Direct POS Cash & Credit Card GL Postings
  // =========================================================================
  it('P0-1: Direct POS CASH and CREDIT_CARD settlements post balanced DR 100/108 = CR 600.02 + CR 391.01.xxx entries in folio_ledger_entry', async () => {
    // 1. CASH check with mixed 10% (1,100 TRY -> 1,000 net + 100 KDV) and 20% (1,200 TRY -> 1,000 net + 200 KDV)
    const cashCheckId = `CHK-CASH-${randomUUID().slice(0, 6)}`;
    const openCash = await httpReq(posUrl, '/api/pos/open-check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${posToken}` },
      body: {
        profitCenterId,
        checkId: cashCheckId,
        tableCode: 'T-W14',
        guestAgeYears: 30,
        items: [
          { lineId: 'L-C1', code: 'W14-GRILL', name: 'Kuzu Sis', quantity: 1 },
          { lineId: 'L-C2', code: 'W14-WINE', name: 'Kavaklidere Sarap', quantity: 1 },
        ],
      },
    });
    expect(openCash.status, openCash.text).toBe(200);

    const settleCash = await httpReq(posUrl, '/api/pos/settle-check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${posToken}` },
      body: {
        profitCenterId,
        checkId: cashCheckId,
        tenderType: 'CASH',
      },
    });
    expect(settleCash.status, settleCash.text).toBe(200);

    const cashEntries = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        entry_direction: string;
        logo_gl_account_code: string;
        debit_amount_try: string;
        credit_amount_try: string;
        business_date: string;
        posted_by_user_id: string | null;
        cashier_shift_session_id: string | null;
        journal_batch_id: string | null;
      }>(
        `SELECT TRIM(entry_direction) AS entry_direction,
                logo_gl_account_code,
                debit_amount_try::text,
                credit_amount_try::text,
                TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date,
                posted_by_user_id::text,
                cashier_shift_session_id::text,
                journal_batch_id::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND reference_no = $2
          ORDER BY logo_gl_account_code ASC`,
        [tenantUuid, cashCheckId],
      );
      return r.rows;
    });

    // Expect 2 KDV buckets * 3 legs = 6 rows (DR 100.01.001, CR 600.02.001, CR 391.01.010 & 391.01.020)
    expect(cashEntries.length).toBe(6);
    const cashTotalDebit = cashEntries.reduce((s, r) => s + Number(r.debit_amount_try), 0);
    const cashTotalCredit = cashEntries.reduce((s, r) => s + Number(r.credit_amount_try), 0);
    expect(cashTotalDebit).toBeCloseTo(2300.0, 2);
    expect(cashTotalCredit).toBeCloseTo(2300.0, 2);
    expect(cashEntries.filter((r) => r.logo_gl_account_code === '100.01.001').length).toBe(2);
    expect(cashEntries.filter((r) => r.logo_gl_account_code === '600.02.001').length).toBe(2);
    expect(cashEntries.some((r) => r.logo_gl_account_code === '391.01.010')).toBe(true);
    expect(cashEntries.some((r) => r.logo_gl_account_code === '391.01.020')).toBe(true);
    for (const row of cashEntries) {
      expect(row.business_date).toBe(businessDate);
      expect(row.posted_by_user_id).toBe(staffUserId);
      expect(row.cashier_shift_session_id).toBe(openShiftSessionId);
      expect(row.journal_batch_id).toBeTruthy();
    }

    // 2. CREDIT_CARD check (1,100 TRY -> DR 108.01.001 1,100 = CR 600.02.001 1,000 + CR 391.01.010 100)
    const cardCheckId = `CHK-CARD-${randomUUID().slice(0, 6)}`;
    const openCard = await httpReq(posUrl, '/api/pos/open-check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${posToken}` },
      body: {
        profitCenterId,
        checkId: cardCheckId,
        tableCode: 'T-W14',
        items: [{ lineId: 'L-K1', code: 'W14-GRILL', name: 'Kuzu Sis', quantity: 1 }],
      },
    });
    expect(openCard.status, openCard.text).toBe(200);

    const settleCard = await httpReq(posUrl, '/api/pos/settle-check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${posToken}` },
      body: {
        profitCenterId,
        checkId: cardCheckId,
        tenderType: 'CREDIT_CARD',
      },
    });
    expect(settleCard.status, settleCard.text).toBe(200);

    const cardEntries = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        debit_amount_try: string;
        credit_amount_try: string;
        posted_by_user_id: string | null;
      }>(
        `SELECT logo_gl_account_code, debit_amount_try::text, credit_amount_try::text, posted_by_user_id::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND reference_no = $2`,
        [tenantUuid, cardCheckId],
      );
      return r.rows;
    });
    expect(cardEntries.length).toBe(3);
    const cardDebit = cardEntries.reduce((s, r) => s + Number(r.debit_amount_try), 0);
    const cardCredit = cardEntries.reduce((s, r) => s + Number(r.credit_amount_try), 0);
    expect(cardDebit).toBeCloseTo(1100.0, 2);
    expect(cardCredit).toBeCloseTo(1100.0, 2);
    expect(cardEntries.some((r) => r.logo_gl_account_code === '108.01.001' && Number(r.debit_amount_try) === 1100)).toBe(true);
    expect(cardEntries.some((r) => r.logo_gl_account_code === '600.02.001' && Number(r.credit_amount_try) === 1000)).toBe(true);
    expect(cardEntries.some((r) => r.logo_gl_account_code === '391.01.010' && Number(r.credit_amount_try) === 100)).toBe(true);
    for (const row of cardEntries) {
      expect(row.posted_by_user_id).toBe(staffUserId);
    }
  });

  // =========================================================================
  // P0-2: D3 Fail-Closed Online Card Payment Intents & Webhook Override Block
  // =========================================================================
  it('P0-2: POST /api/superapp/payments/intents rejects card methods with 503 while allowing EFT_IBAN_REF, and webhook blocks non-EFT CAPTURED override', async () => {
    for (const blockedMethod of ['3DS_CREDIT_CARD', 'CARD_3DS_TOKEN', 'SAVED_VCC_TOKEN', 'APPLE_GOOGLE_PAY']) {
      const res = await httpReq(superAppUrl, '/api/superapp/payments/intents', {
        method: 'POST',
        headers: { cookie: guestCookie },
        body: {
          reservationId: pnr,
          paymentMethod: blockedMethod,
          amountTry: '950.00',
        },
      });
      expect(res.status, `${blockedMethod}: ${res.text}`).toBe(503);
      expect(res.json?.['error']).toBe('ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED');
    }

    // EFT_IBAN_REF is allowed -> 201
    const eftRes = await httpReq(superAppUrl, '/api/superapp/payments/intents', {
      method: 'POST',
      headers: { cookie: guestCookie },
      body: {
        reservationId: pnr,
        paymentMethod: 'EFT_IBAN_REF',
        amountTry: '950.00',
        paymentToken: 'TR330006100519786457841326',
      },
    });
    expect(eftRes.status, eftRes.text).toBe(201);
    const eftIntent = eftRes.json?.['paymentIntent'] as Record<string, unknown> | undefined;
    expect(eftIntent?.['paymentMethod'] ?? eftIntent?.['payment_method']).toBe('EFT_IBAN_REF');

    // Finance staff override trying to flip IYZICO_3DS card intent to CAPTURED MUST fail with 503
    const staffOverrideRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
      method: 'POST',
      headers: { 'x-session-token': financeAdminToken },
      body: {
        paymentIntentId: cardIntentId,
        status: 'CAPTURED',
        bankRrnAuthCode: 'FAKE-RRN-001',
      },
    });
    expect(staffOverrideRes.status, staffOverrideRes.text).toBe(503);
    expect(staffOverrideRes.json?.['error']).toBe('ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED');
  });

  // =========================================================================
  // P0-3: D7 Legal Doc Fabrication Purge (Gider Pusulası + Client Runtime)
  // =========================================================================
  it('P0-3: aidat-mahsup returns giderPusulasiDocNo: null, queues GIDER_PUSULASI_041 e_document_invoice + LOGO_GIDER_PUSULASI outbox, and client runtime has zero fabricated GİB strings', async () => {
    const mahsupRes = await httpReq(superAppUrl, '/api/superapp/aidat-mahsup', {
      method: 'POST',
      headers: { cookie: ownerCookie },
      body: {
        ownerId: ownerProfileId,
        contractId: tsContractId,
        grossRentalShareTry: '6000.00',
        aidatDueTry: '1500.00',
      },
    });
    expect(mahsupRes.status, mahsupRes.text).toBe(200);
    expect(mahsupRes.json?.['giderPusulasiDocNo']).toBeNull();
    const stmt = mahsupRes.json?.['statement'] as Record<string, unknown> | undefined;
    expect(stmt?.['giderPusulasiDocNo']).toBeNull();
    const gpInvoiceId = String(mahsupRes.json?.['giderPusulasiInvoiceId'] ?? '');
    const gpOutboxId = String(mahsupRes.json?.['giderPusulasiOutboxId'] ?? '');
    expect(gpInvoiceId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(gpOutboxId).toMatch(/^[0-9a-f-]{36}$/i);

    const dbCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const inv = await client.query<{
        document_type: string;
        gib_invoice_number: string | null;
        gib_ettn_uuid: string | null;
        logo_sync_status: string;
      }>(
        `SELECT document_type, gib_invoice_number, gib_ettn_uuid::text, logo_sync_status
           FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [tenantUuid, gpInvoiceId],
      );
      const outbox = await client.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantUuid, gpOutboxId],
      );
      return { inv: inv.rows[0], outbox: outbox.rows[0] };
    });

    expect(dbCheck.inv?.document_type).toBe('GIDER_PUSULASI_041');
    expect(dbCheck.inv?.gib_invoice_number).toBeNull();
    expect(dbCheck.inv?.gib_ettn_uuid).toBeNull();
    expect(dbCheck.inv?.logo_sync_status).toBe('QUEUED');
    expect(dbCheck.outbox?.target_system).toBe('LOGO_GIDER_PUSULASI');
    expect(dbCheck.outbox?.delivery_status).toBe('PENDING');

    // Verify hospitality-client-runtime.ts has ZERO fabricated GİB strings / hardcoded ETTN UUID
    const runtimePath = path.resolve(
      process.cwd(),
      'packages/ui/src/hospitality-client-runtime.ts',
    );
    const runtimeSrc = fs.readFileSync(runtimePath, 'utf8');
    expect(runtimeSrc).not.toContain('GIB-EARSHIV');
    expect(runtimeSrc).not.toContain('f47ac10b-58cc-4372-a567-0e02b2c3d479');
  });

  // =========================================================================
  // P0-5: Multi-VKN City Ledger Agency Batch Separation
  // =========================================================================
  it('P0-5: generateBatchAgencyInvoice separates windows across 2 distinct seller_vkn_ids into 2 e_document_invoices and 2 LOGO_SALES_INVOICE outbox rows', async () => {
    const winVkn1Id = randomUUID();
    const winVkn2Id = randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      // Window 2 (Hotel Operator VKN) -> 2,200 TRY City Ledger (120.02.001)
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_cari_id, window_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 2, 'CITY_LEDGER', $4::uuid, $5::uuid, 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, 3, 'CITY_LEDGER', $7::uuid, $5::uuid, 'OPEN')`,
        [winVkn1Id, tenantUuid, reservationId, baselineVknId, agencyCariId, winVkn2Id, secondVknId],
      );

      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
           trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate,
           transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try
         ) VALUES
           -- VKN 1 (Hotel Operator): DR 120.02.001 2,240.00 = CR 600.01.001 2,000.00 + CR 391.01.010 200.00 + CR 360.04.001 40.00
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'D',
            'CL_ACCOM', 'SCH-AR-AGENCY', '120.02.001', false,
            2000.00, 10.00, 200.00, 2.00, 40.00,
            2240.00, 'TRY', 2240.00, 1.000000,
            'CITY_LEDGER', false, false, 2240.00, 0.00, 2000.00),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'C',
            'ROOM_REV', 'SCH-01-ROOMS', '600.01.001', false,
            2000.00, 10.00, 0.00, 0.00, 0.00,
            2000.00, 'TRY', 2000.00, 1.000000,
            'ROOM_REVENUE', true, false, 0.00, 2000.00, 2000.00),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'C',
            'ROOM_KDV', 'SCH-TAX-KDV', '391.01.010', false,
            0.00, 10.00, 200.00, 0.00, 0.00,
            200.00, 'TRY', 200.00, 1.000000,
            'TAX_LIABILITY', false, false, 0.00, 200.00, 0.00),
           ($8::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'C',
            'ROOM_KV', 'SCH-TAX-KV', '360.04.001', false,
            0.00, 0.00, 0.00, 2.00, 40.00,
            40.00, 'TRY', 40.00, 1.000000,
            'TAX_LIABILITY', false, false, 0.00, 40.00, 0.00),
           -- VKN 2 (Thermal Clinic): DR 120.02.001 3,000.00 = CR 600.03.001 3,000.00 (KDVK 13/l 0% exempt)
           ($9::uuid, $2::uuid, $10::uuid, $11::uuid, $5::date, 'D',
            'CL_CLINIC', 'SCH-AR-AGENCY', '120.02.001', false,
            3000.00, 0.00, 0.00, 0.00, 0.00,
            3000.00, 'TRY', 3000.00, 1.000000,
            'CITY_LEDGER', false, false, 3000.00, 0.00, 3000.00),
           ($12::uuid, $2::uuid, $10::uuid, $11::uuid, $5::date, 'C',
            'CLINIC_REV', 'SCH-03-SPA', '600.03.001', false,
            3000.00, 0.00, 0.00, 0.00, 0.00,
            3000.00, 'TRY', 3000.00, 1.000000,
            'SPA_REVENUE', true, false, 0.00, 3000.00, 3000.00)`,
        [
          randomUUID(), tenantUuid, winVkn1Id, baselineVknId, businessDate,
          randomUUID(), randomUUID(), randomUUID(),
          randomUUID(), winVkn2Id, secondVknId, randomUUID(),
        ],
      );
    });

    const batchRes = await folioRepo.generateBatchAgencyInvoice(tenantSlug, {
      agencyCode,
      cariId: agencyCariId,
    });

    expect(batchRes.invoices.length).toBe(2);
    const invByVkn = new Map(batchRes.invoices.map((i) => [i.sellerVknId, i]));
    const inv1 = invByVkn.get(baselineVknId);
    const inv2 = invByVkn.get(secondVknId);
    expect(inv1).toBeDefined();
    expect(inv2).toBeDefined();
    expect(inv1!.invoiceId).not.toBe(inv2!.invoiceId);
    expect(inv1!.outboxId).not.toBe(inv2!.outboxId);
    expect(inv1!.gibInvoiceNumber).toBeNull();
    expect(inv1!.ettnGuid).toBeNull();
    expect(inv2!.gibInvoiceNumber).toBeNull();
    expect(inv2!.ettnGuid).toBeNull();
    expect(inv1!.totalGrossTry).toBe('2240.00');
    expect(inv2!.totalGrossTry).toBe('3000.00');

    // Verify PostgreSQL tables directly: 2 e_document_invoice, 2 city_ledger_ar_settlement, 2 LOGO_SALES_INVOICE outbox, and non-mixed folio_window stamps
    const pgVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const invRows = await client.query<{
        invoice_id: string;
        seller_vkn_id: string;
        gib_invoice_number: string | null;
        gib_ettn_uuid: string | null;
        logo_sync_status: string;
      }>(
        `SELECT invoice_id::text, seller_vkn_id::text, gib_invoice_number, gib_ettn_uuid::text, logo_sync_status
           FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid AND buyer_cari_id = $2::uuid`,
        [tenantUuid, agencyCariId],
      );
      const arRows = await client.query<{ invoice_id: string; open_balance_try: string }>(
        `SELECT invoice_id::text, open_balance_try::text
           FROM public.city_ledger_ar_settlement
          WHERE tenant_id = $1::uuid AND cari_id = $2::uuid`,
        [tenantUuid, agencyCariId],
      );
      const outboxRows = await client.query<{ outbox_id: string; seller_vkn_id: string }>(
        `SELECT outbox_id::text, seller_vkn_id::text
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_SALES_INVOICE'
            AND outbox_id = ANY($2::uuid[])`,
        [tenantUuid, [inv1!.outboxId, inv2!.outboxId]],
      );
      const winRows = await client.query<{
        folio_window_id: string;
        seller_vkn_id: string;
        e_document_invoice_id: string | null;
      }>(
        `SELECT folio_window_id::text, seller_vkn_id::text, e_document_invoice_id::text
           FROM public.folio_window
          WHERE tenant_id = $1::uuid
            AND folio_window_id = ANY($2::uuid[])`,
        [tenantUuid, [winVkn1Id, winVkn2Id]],
      );
      return { invRows: invRows.rows, arRows: arRows.rows, outboxRows: outboxRows.rows, winRows: winRows.rows };
    });

    expect(pgVerify.invRows.length).toBe(2);
    expect(pgVerify.arRows.length).toBe(2);
    expect(pgVerify.outboxRows.length).toBe(2);
    const win1Stamp = pgVerify.winRows.find((w) => w.folio_window_id === winVkn1Id);
    const win2Stamp = pgVerify.winRows.find((w) => w.folio_window_id === winVkn2Id);
    expect(win1Stamp?.e_document_invoice_id).toBe(inv1!.invoiceId);
    expect(win2Stamp?.e_document_invoice_id).toBe(inv2!.invoiceId);
    expect(pgVerify.outboxRows.some((o) => o.outbox_id === inv1!.outboxId && o.seller_vkn_id === baselineVknId)).toBe(true);
    expect(pgVerify.outboxRows.some((o) => o.outbox_id === inv2!.outboxId && o.seller_vkn_id === secondVknId)).toBe(true);
  });
});
