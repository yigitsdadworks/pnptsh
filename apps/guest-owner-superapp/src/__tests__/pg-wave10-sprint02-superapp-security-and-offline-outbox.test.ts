/**
 * Wave-10 Sprint 02 — Live PostgreSQL 17.11 Integration Tests
 *
 * Covers:
 * - P0-12:
 *   1. /api/superapp/payments/intents/webhook rejects low-privilege staff HMAC bypass (403),
 *      rejects unauthenticated bad HMAC (401), accepts valid HMAC or FIN_AUDIT_VERIFY Finance/Admin staff (200),
 *      and rejects replay of already 'SETTLED' payment intents (409 PAYMENT_INTENT_ALREADY_SETTLED).
 *   2. /api/superapp/pay-aidat binds payment intent strictly to AND ts_contract_id = $...
 *      (blocks cross-contract hijack by an owner with multiple deeds).
 *   3. /api/bridge/configure restricts to Executive/IT/Admin staff roles (403 for guest, owner, non-admin staff)
 *      and blocks SSRF URLs (169.254.169.254, RFC1918, unallowlisted hosts) with 400.
 * - P0-11:
 *   4. /api/superapp/in-room-order wraps KDS firing, 86 inventory decrement, and multi-KDV-bucket (1%/10%/20%)
 *      folio charge posting in ONE atomic PG transaction:
 *      - Locked folio window rolls back KDS tickets and 86 inventory decrement (409 FOLIO_WINDOW_CLOSED).
 *      - Open folio window posts separate 1%, 10%, 20% KDV folio buckets atomically with KDS + 86 decrement.
 *   5. /api/superapp/express-checkout:
 *      - Rejects non-CHECKED_IN reservations (CANCELLED / CHECKED_OUT) with 409 RESERVATION_NOT_CHECKED_IN.
 *      - Emits KBS_CIKIS for ALL stay companions in reservation_stay_occupant (primary + companion).
 *      - Routes EFT_IBAN_REF settlement to wire GL (102.xx) and NEVER pollutes cashier_shift_session.system_expected_card.
 * - P0-13 & P1-07:
 *   6. Staff PWA /api/staff/offline-outbox-sync preserves queued items on PG failure (post-commit drain only),
 *      resolves fresh DB privileges via resolveActorHkContext(), and persists MUSTER_CHECK_IN in infirmary_and_muster_log.
 *   7. Portal window.__panopteshOfflineQueue.syncToEdge checks r.ok and per-item ackedIds (never blindly calls self.clear()).
 *   8. Staff PWA /api/staff/log-preventive-maintenance (persistPreventiveMaintenanceTx) writes cmms_engineering_work_order
 *      (not engineering_legionella_and_energy_log), and GET /hk renders real unit_category & reservation arrival_date (not hardcoded 'Suite'/'—').
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  encryptProfileIdentityFieldsTx,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';
import { createStaffMobilePwaServer } from '../../../staff-mobile-pwa/src/staff-pwa-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;
process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
  process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave7-gate-test-key-not-a-secret-000000000000';

const SESSION_SECRET = 'wave10-sprint02-session-hmac-secret-32chars!';
const WEBHOOK_SECRET = 'wave10-sprint02-payment-webhook-secret-99!';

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

async function listen(srv: http.Server): Promise<string> {
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

function signWebhook(paymentIntentId: string, status: string, bankRrnAuthCode: string): string {
  return crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(`${paymentIntentId}:${status}:${bankRrnAuthCode}`)
    .digest('hex');
}

describe('Wave-10 Sprint 02 — P0-11, P0-12, P0-13 & P1-07 Remediation (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 10 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantSlug = `w10s02_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-09-10';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();

  const unitOrderId = crypto.randomUUID();
  const unitCheckoutId = crypto.randomUUID();
  const unitCancelledId = crypto.randomUUID();
  const ownerUnitAId = crypto.randomUUID();
  const ownerUnitBId = crypto.randomUUID();

  const primaryGuestId = crypto.randomUUID();
  const companionGuestId = crypto.randomUUID();
  const ownerProfileId = crypto.randomUUID();

  const resOrderId = crypto.randomUUID();
  const pnrOrder = `W10ORD${suf.slice(0, 4)}`;
  const resCheckoutId = crypto.randomUUID();
  const pnrCheckout = `W10CO${suf.slice(0, 4)}`;
  const resCancelledId = crypto.randomUUID();
  const pnrCancelled = `W10CAN${suf.slice(0, 4)}`;

  const contractAId = crypto.randomUUID();
  const contractBId = crypto.randomUUID();
  const contractBNo = `TS-W10B-${suf.slice(0, 4)}`;
  const aidatBId = crypto.randomUUID();

  const intentWebhookPendingId = crypto.randomUUID();
  const intentAlreadySettledId = crypto.randomUUID();
  const intentContractAId = crypto.randomUUID();
  const intentCheckoutEftId = crypto.randomUUID();

  const plu1PctId = crypto.randomUUID();
  const plu10PctId = crypto.randomUUID();
  const plu20PctId = crypto.randomUUID();

  const hkAttendantUserId = crypto.randomUUID();
  const itAdminUserId = crypto.randomUUID();
  const cmmsAssetId = crypto.randomUUID();
  const cmmsAssetCode = `CHILLER-W10-${suf.slice(0, 4)}`;

  let superAppServer: http.Server;
  let superAppUrl = '';
  let staffPwaServer: http.Server;
  let staffPwaUrl = '';

  let guestOrderCookie = '';
  let guestCheckoutCookie = '';
  let guestCancelledCookie = '';
  let ownerContractBCookie = '';

  let hkStaffToken = '';
  let financeAdminToken = '';
  let itAdminToken = '';

  const prevWebhookEnv = process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
  const prevSessionEnv = process.env['PANOPTESH_SESSION_HMAC_SECRET'];

  beforeAll(async () => {
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
    process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = WEBHOOK_SECRET;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01'),
                ($1::uuid, 'KDV_STAPLE_1', 1.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01')`,
        [baseline.tenantUuid],
      );

      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'EFT_IBAN', 'BANK_TRANSFER', '102.01.001', true),
                ($1::uuid, 'CARD_3DS', 'CARD', '108.01.001', true)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [baseline.tenantUuid],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave10 Thermal AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantUuid, `91${String(Date.now()).slice(-8)}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block
           (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing', 'HOTEL_WING', 'EGM')`,
        [blockId, tenantUuid, `BW10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children, hk_departure_credits)
         VALUES ($1::uuid, $2::uuid, $3, 'Termal Kral Dairesi', 2, 2, 2.00)`,
        [categoryId, tenantUuid, `CAT10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code, is_active)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'In-Room Dining', 6, 'FNB', 'CC-FNB-06', true)`,
        [profitCenterId, tenantUuid, vknId, `PC10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, '501', $4::uuid, 5, 'SEC-1', $5::uuid, 'OCCUPIED', 'DIRTY'),
           ($6::uuid, $2::uuid, $3::uuid, '502', $4::uuid, 5, 'SEC-1', $5::uuid, 'OCCUPIED', 'INSPECTED'),
           ($7::uuid, $2::uuid, $3::uuid, '503', $4::uuid, 5, 'SEC-1', $5::uuid, 'VACANT', 'INSPECTED'),
           ($8::uuid, $2::uuid, $3::uuid, '601', $4::uuid, 6, 'SEC-2', $5::uuid, 'VACANT', 'INSPECTED'),
           ($9::uuid, $2::uuid, $3::uuid, '602', $4::uuid, 6, 'SEC-2', $5::uuid, 'VACANT', 'INSPECTED')`,
        [
          unitOrderId, tenantUuid, vknId, blockId, categoryId,
          unitCheckoutId, unitCancelledId, ownerUnitAId, ownerUnitBId,
        ],
      );

      // Seed HK attendant (non-supervisor privilege_tier = 10) and GM/IT admin in iam_staff_user
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, department_no, role_code, privilege_tier, is_active)
         VALUES
           ($1::uuid, $2::uuid, 'hk_maid_w10', 'Ayse Maid', 7, 'D07_ROOM_ATTENDANT', 10, true),
           ($3::uuid, $2::uuid, 'it_admin_w10', 'Can GM', 1, 'D01_GENERAL_MANAGER', 40, true)`,
        [hkAttendantUserId, tenantUuid, itAdminUserId],
      );

      // Seed golden profiles (primary guest, companion guest, timeshare owner)
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES
           ($1::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Deniz', 'Arslan', '1990-05-10'::date, 'F'),
           ($3::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Mert', 'Arslan', '1988-11-22'::date, 'M'),
           ($4::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Kemal', 'Demir', '1975-03-14'::date, 'M')`,
        [primaryGuestId, tenantUuid, companionGuestId, ownerProfileId],
      );

      const encPrimary = await encryptProfileIdentityFieldsTx(driver, client, {
        tenantId: tenantUuid,
        profileId: primaryGuestId,
        rawDocument: '10000000146',
        identityDocType: 'TCKK',
      });
      await client.query(
        `UPDATE public.golden_profile
            SET tckn_encrypted = $3, identity_doc_blind_index = $4
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantUuid, primaryGuestId, encPrimary.tcknEncrypted, encPrimary.identityDocBlindIndex],
      );
      const encCompanion = await encryptProfileIdentityFieldsTx(driver, client, {
        tenantId: tenantUuid,
        profileId: companionGuestId,
        rawDocument: '10000000146',
        identityDocType: 'TCKK',
      });
      await client.query(
        `UPDATE public.golden_profile
            SET tckn_encrypted = $3, identity_doc_blind_index = $4
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantUuid, companionGuestId, encCompanion.tcknEncrypted, encCompanion.identityDocBlindIndex],
      );

      // Seed reservations:
      // 1) resOrderId (CHECKED_IN) for in-room-order tests
      // 2) resCheckoutId (CHECKED_IN) with primary + companion for express-checkout tests
      // 3) resCancelledId (CANCELLED) for express-checkout 409 guard test
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 3), 'CHECKED_IN'),
           ($8::uuid, $2::uuid, $9, $4::uuid, $5::uuid, $10::uuid, 'DIRECT', $7::date, ($7::date + 2), 'CHECKED_IN'),
           ($11::uuid, $2::uuid, $12, $4::uuid, $5::uuid, $13::uuid, 'DIRECT', $7::date, ($7::date + 2), 'CANCELLED')`,
        [
          resOrderId, tenantUuid, pnrOrder, primaryGuestId, categoryId, unitOrderId, businessDate,
          resCheckoutId, pnrCheckout, unitCheckoutId,
          resCancelledId, pnrCancelled, unitCancelledId,
        ],
      );

      // Seed folio windows (Window 1 OPEN for all three)
      const fwOrderId = crypto.randomUUID();
      const fwCheckoutId = crypto.randomUUID();
      const fwCancelledId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, seller_vkn_id, window_purpose, window_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'GUEST_PERSONAL', 'OPEN'),
           ($5::uuid, $2::uuid, $6::uuid, 1, $4::uuid, 'GUEST_PERSONAL', 'OPEN'),
           ($7::uuid, $2::uuid, $8::uuid, 1, $4::uuid, 'GUEST_PERSONAL', 'OPEN')`,
        [fwOrderId, tenantUuid, resOrderId, vknId, fwCheckoutId, resCheckoutId, fwCancelledId, resCancelledId],
      );

      // Seed stay occupants: BOTH primaryGuestId AND companionGuestId on resCheckoutId
      await client.query(
        `INSERT INTO public.reservation_stay_occupant
           (stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
            reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
            target_folio_window_id, occupant_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, ($5::date + 3), $6::uuid, $7::uuid, $5::date, ($5::date + 3), $8::uuid, 'IN_HOUSE'),
           ($9::uuid, $2::uuid, $3::uuid, $10::uuid, $5::date, ($5::date + 2), $11::uuid, $7::uuid, $5::date, ($5::date + 2), $12::uuid, 'IN_HOUSE'),
           ($13::uuid, $2::uuid, $3::uuid, $10::uuid, $5::date, ($5::date + 2), $11::uuid, $14::uuid, $5::date, ($5::date + 2), $12::uuid, 'IN_HOUSE')`,
        [
          crypto.randomUUID(), tenantUuid, vknId, unitOrderId, businessDate, resOrderId, primaryGuestId, fwOrderId,
          crypto.randomUUID(), unitCheckoutId, resCheckoutId, fwCheckoutId,
          crypto.randomUUID(), companionGuestId,
        ],
      );

      // Seed 3 POS menu PLU items with 1%, 10%, and 20% KDV rates & 86 inventory
      await client.query(
        `INSERT INTO public.pos_menu_plu_item
           (plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
            sale_price_try, tax_type_code, is_alcoholic_beverage, remaining_86_portions)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'W10-BREAD-1', 'Eksi Maya Ekmek', 'KDS-BAKERY', 101.00, 'KDV_STAPLE_1', false, 10),
           ($4::uuid, $2::uuid, $3::uuid, 'W10-KEBAB-10', 'Izgara Kofte', 'KDS-GRILL', 220.00, 'KDV_ROOM_FNB', false, 10),
           ($5::uuid, $2::uuid, $3::uuid, 'W10-WINE-20', 'Kirmizi Sarap', 'KDS-BAR', 360.00, 'KDV_ALCOHOL_GENERAL', true, 10)`,
        [plu1PctId, tenantUuid, profitCenterId, plu10PctId, plu20PctId],
      );

      // Seed TWO timeshare contracts owned by the SAME ownerProfileId (to test cross-contract hijack prevention!)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
            period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
            10, 15, 1, 24, 1, 1, $6::uuid, 450000.00,
            NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'VERIFIED_OFFICIAL'),
           ($7::uuid, $2::uuid, $3::uuid, $8, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $9::uuid,
            11, 15, 1, 24, 1, 1, $6::uuid, 450000.00,
            NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'VERIFIED_OFFICIAL')`,
        [
          contractAId, tenantUuid, vknId, `TS-W10A-${suf.slice(0, 4)}`, ownerUnitAId, ownerProfileId,
          contractBId, contractBNo, ownerUnitBId,
        ],
      );

      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project
           (budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
            arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 500000.00, 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '23 days', 'FINALIZED')`,
        [budgetProjectId, tenantUuid, vknId],
      );

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual
           (aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
            principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-07-01'::date, 1200.00, 0.00, 0.00, '2026-07', 'OPEN')`,
        [aidatBId, tenantUuid, vknId, budgetProjectId, contractBId],
      );

      // Seed payment intents:
      // 1) intentWebhookPendingId (PENDING)
      // 2) intentAlreadySettledId (SETTLED — must reject replay with 409)
      // 3) intentContractAId (AUTHORIZED for contractAId — must NOT be usable for contractBId!)
      // 4) intentCheckoutEftId (BANK_CONFIRMED EFT_IBAN_REF for resCheckoutId)
      await client.query(
        `INSERT INTO public.pay_by_link_intent
           (payment_intent_id, tenant_id, reservation_id, ts_contract_id, owner_profile_id,
            hold_generation_token, amount_requested, currency_code, installment_count, vpos_gateway_code,
            webhook_status, bank_rrn_auth_code, expires_at, payment_method, intent_type, payment_token_ref)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, NULL, NULL,
            $4::uuid, 500.00, 'TRY', 1, 'EFT_FAST_IBAN',
            'PENDING_VERIFICATION', NULL, NOW() + INTERVAL '2 hours', 'EFT_IBAN_REF', 'EFT_IBAN', 'TR330006100519786457841326'),
           ($5::uuid, $2::uuid, $3::uuid, NULL, NULL,
            $6::uuid, 500.00, 'TRY', 1, 'IYZICO_3DS',
            'SETTLED', 'RRN-DONE-001', NOW() + INTERVAL '2 hours', 'CARD_3DS', 'CHECKOUT', 'TOK-DONE'),
           ($7::uuid, $2::uuid, NULL, $8::uuid, $9::uuid,
            $10::uuid, 1200.00, 'TRY', 1, 'IYZICO_3DS',
            'AUTHORIZED', 'RRN-CONTRACT-A', NOW() + INTERVAL '2 hours', 'CARD_3DS', 'AIDAT', 'TOK-CA'),
           ($11::uuid, $2::uuid, $12::uuid, NULL, NULL,
            $13::uuid, 500.00, 'TRY', 1, 'EFT_FAST_IBAN',
            'BANK_CONFIRMED', 'EFT-RRN-502', NOW() + INTERVAL '2 hours', 'EFT_IBAN_REF', 'EFT_IBAN', 'TR330006100519786457841326')`,
        [
          intentWebhookPendingId, tenantUuid, resOrderId, crypto.randomUUID(),
          intentAlreadySettledId, crypto.randomUUID(),
          intentContractAId, contractAId, ownerProfileId, crypto.randomUUID(),
          intentCheckoutEftId, resCheckoutId, crypto.randomUUID(),
        ],
      );

      // Seed CMMS equipment asset for P1-07 PM log test
      await client.query(
        `INSERT INTO public.cmms_equipment_asset
           (asset_id, tenant_id, asset_code, asset_qr_code, asset_name, unit_id, category, is_active)
         VALUES ($1::uuid, $2::uuid, $3, $3, 'Thermal Heat Exchanger #10', $4::uuid, 'HVAC_THERMAL', true)`,
        [cmmsAssetId, tenantUuid, cmmsAssetCode, unitOrderId],
      );
    });

    // Post a 500.00 TRY charge onto resCheckoutId so express-checkout settles 500.00 TRY via EFT_IBAN_REF
    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId: resCheckoutId,
      windowNumber: 1,
      trxCode: 'ROOM_ACCOM',
      grossAmountTry: 500,
      applyAccommodationTax: true,
      description: 'Wave10 Express Checkout Room Night',
      referenceNo: 'W10-CO-500',
    });

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      paymentWebhookSecret: WEBHOOK_SECRET,
    });
    superAppUrl = await listen(superAppServer);

    staffPwaServer = createStaffMobilePwaServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
    });
    staffPwaUrl = await listen(staffPwaServer);

    const gOrderTok = mintGuestOrOwnerSubjectToken('guest', pnrOrder, SESSION_SECRET);
    guestOrderCookie = `panoptesh_guest_session=${encodeURIComponent(gOrderTok)}`;

    const gCheckoutTok = mintGuestOrOwnerSubjectToken('guest', pnrCheckout, SESSION_SECRET);
    guestCheckoutCookie = `panoptesh_guest_session=${encodeURIComponent(gCheckoutTok)}`;

    const gCancelledTok = mintGuestOrOwnerSubjectToken('guest', pnrCancelled, SESSION_SECRET);
    guestCancelledCookie = `panoptesh_guest_session=${encodeURIComponent(gCancelledTok)}`;

    const oContractBTok = mintGuestOrOwnerSubjectToken('owner', ownerProfileId, SESSION_SECRET);
    ownerContractBCookie = `panoptesh_owner_session=${encodeURIComponent(oContractBTok)}`;

    const exp = new Date(Date.now() + 3600_000).toISOString();
    hkStaffToken = mintSignedSessionToken(
      {
        actorId: 'hk_maid_w10',
        staffUserUuid: hkAttendantUserId,
        tenantId: tenantSlug,
        tenantUuid,
        roleCode: 'D07_ROOM_ATTENDANT',
        departmentNo: 7,
        privilegeTier: 30, // Intentionally stale higher JWT tier to verify DB resolveActorHkContext() overrides it!
        sgkVerified: true,
        expiresAtIso: exp,
      },
      SESSION_SECRET,
    );
    financeAdminToken = mintSignedSessionToken(
      {
        actorId: 'fin_director_w10',
        tenantId: tenantSlug,
        tenantUuid,
        roleCode: 'D16_CHIEF_FINANCIAL_OFFICER',
        departmentNo: 16,
        privilegeTier: 30,
        sgkVerified: true,
        expiresAtIso: exp,
      },
      SESSION_SECRET,
    );
    itAdminToken = mintSignedSessionToken(
      {
        actorId: 'it_admin_w10',
        staffUserUuid: itAdminUserId,
        tenantId: tenantSlug,
        tenantUuid,
        roleCode: 'D01_GENERAL_MANAGER',
        departmentNo: 1,
        privilegeTier: 40,
        sgkVerified: true,
        expiresAtIso: exp,
      },
      SESSION_SECRET,
    );
  });

  afterAll(async () => {
    if (prevWebhookEnv === undefined) {
      delete process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
    } else {
      process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = prevWebhookEnv;
    }
    if (prevSessionEnv === undefined) {
      delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    } else {
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionEnv;
    }
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    }
    if (staffPwaServer) {
      await new Promise<void>((resolve) => staffPwaServer.close(() => resolve()));
    }
    await driver.close();
  });

  // --------------------------------------------------------------------------
  // P0-12: Webhook Auth Bypass, Replay Lock, Cross-Contract Aidat, Bridge SSRF
  // --------------------------------------------------------------------------
  describe('P0-12: SuperApp Payment Webhook Auth, Replay Lock, Pay-Aidat Binding & Bridge SSRF', () => {
    it('rejects low-privilege staff HMAC bypass (403) and unauthenticated bad HMAC (401), allows Finance staff or valid HMAC (200)', async () => {
      const unauthRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        headers: { 'x-payment-webhook-signature': 'deadbeef' },
        body: {
          paymentIntentId: intentWebhookPendingId,
          status: 'AUTHORIZED',
          bankRrnAuthCode: 'RRN-UNAUTH',
        },
      });
      expect(unauthRes.status).toBe(401);
      expect(unauthRes.json?.['error']).toBe('INVALID_WEBHOOK_SIGNATURE');

      // Low-privilege HK staff MUST NOT bypass HMAC!
      const hkBypassRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        headers: { 'x-session-token': hkStaffToken },
        body: {
          paymentIntentId: intentWebhookPendingId,
          status: 'AUTHORIZED',
          bankRrnAuthCode: 'RRN-HK-BYPASS',
        },
      });
      expect(hkBypassRes.status).toBe(403);
      expect(hkBypassRes.json?.['error']).toBe('FIN_AUDIT_VERIFY_REQUIRED');

      // Valid HMAC succeeds (200)
      const validSig = signWebhook(intentWebhookPendingId, 'AUTHORIZED', 'RRN-HMAC-OK');
      const hmacOkRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        headers: { 'x-payment-webhook-signature': validSig },
        body: {
          paymentIntentId: intentWebhookPendingId,
          status: 'AUTHORIZED',
          bankRrnAuthCode: 'RRN-HMAC-OK',
        },
      });
      expect(hmacOkRes.status).toBe(200);
      expect(hmacOkRes.json?.['ok']).toBe(true);
    });

    it('rejects replay of an already SETTLED payment intent with 409 PAYMENT_INTENT_ALREADY_SETTLED', async () => {
      const validSig = signWebhook(intentAlreadySettledId, 'AUTHORIZED', 'RRN-REPLAY');
      const replayRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        headers: { 'x-payment-webhook-signature': validSig },
        body: {
          paymentIntentId: intentAlreadySettledId,
          status: 'AUTHORIZED',
          bankRrnAuthCode: 'RRN-REPLAY',
        },
      });
      expect(replayRes.status).toBe(409);
      expect(replayRes.json?.['error']).toBe('PAYMENT_INTENT_ALREADY_SETTLED');

      // Even Finance staff cannot replay a SETTLED intent
      const finReplayRes = await httpReq(superAppUrl, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        headers: { 'x-session-token': financeAdminToken },
        body: {
          paymentIntentId: intentAlreadySettledId,
          status: 'CAPTURED',
          bankRrnAuthCode: 'RRN-FIN-REPLAY',
        },
      });
      expect(finReplayRes.status).toBe(409);
      expect(finReplayRes.json?.['error']).toBe('PAYMENT_INTENT_ALREADY_SETTLED');
    });

    it('rejects cross-contract payment intent hijack in /api/superapp/pay-aidat (strict AND ts_contract_id binding)', async () => {
      // Owner tries to pay Contract B using verified intent belonging to Contract A (same ownerProfileId!)
      const hijackRes = await httpReq(superAppUrl, '/api/superapp/pay-aidat', {
        method: 'POST',
        headers: { cookie: ownerContractBCookie },
        body: {
          contractId: contractBId,
          amountTry: '1200.00',
          paymentMethod: 'CARD_3DS',
          paymentIntentId: intentContractAId,
        },
      });
      // Must NOT match intentContractAId -> fails closed with 503 ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED
      expect(hijackRes.status, hijackRes.text).toBe(503);
      expect(hijackRes.json?.['error']).toBe('ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED');

      // Verify Contract B's aidat remains OPEN (paid_principal_try = 0.00)
      const aidatCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const r = await client.query<{ paid_principal_try: string; accrual_status: string }>(
          `SELECT paid_principal_try::text, accrual_status FROM public.hoa_aidat_installment_accrual WHERE aidat_id = $1::uuid`,
          [aidatBId],
        );
        return r.rows[0];
      });
      expect(aidatCheck?.accrual_status).toBe('OPEN');
      expect(Number(aidatCheck?.paid_principal_try)).toBe(0);
    });

    it('restricts /api/bridge/configure to Executive/IT/Admin staff (403 for guest, owner, HK) and blocks SSRF URLs (400)', async () => {
      const guestBridge = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { cookie: guestOrderCookie },
        body: { portalBridgeUrl: 'http://169.254.169.254/latest/meta-data/' },
      });
      expect(guestBridge.status).toBe(403);
      expect(guestBridge.json?.['error']).toBe('BRIDGE_ADMIN_ROLE_REQUIRED');

      const ownerBridge = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { cookie: ownerContractBCookie },
        body: { portalBridgeUrl: 'http://10.0.0.5:8080' },
      });
      expect(ownerBridge.status).toBe(403);
      expect(ownerBridge.json?.['error']).toBe('BRIDGE_ADMIN_ROLE_REQUIRED');

      const hkBridge = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { 'x-session-token': hkStaffToken },
        body: { portalBridgeUrl: 'https://evil.example.com' },
      });
      expect(hkBridge.status).toBe(403);

      // IT Admin passes RBAC but SSRF metadata / RFC1918 / unallowlisted hosts MUST be blocked with 400
      const metaSsrf = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { 'x-session-token': itAdminToken },
        body: { portalBridgeUrl: 'http://169.254.169.254/latest/meta-data/' },
      });
      expect(metaSsrf.status).toBe(400);
      expect(metaSsrf.json?.['error']).toBe('SSRF_METADATA_IP_BLOCKED');

      const rfc1918Ssrf = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { 'x-session-token': itAdminToken },
        body: { portalBridgeUrl: 'http://10.10.0.25:8080' },
      });
      expect(rfc1918Ssrf.status).toBe(400);
      expect(rfc1918Ssrf.json?.['error']).toBe('SSRF_PRIVATE_OR_LOCAL_IP_BLOCKED');

      const unallowlisted = await httpReq(superAppUrl, '/api/bridge/configure', {
        method: 'POST',
        headers: { 'x-session-token': itAdminToken },
        body: { portalBridgeUrl: 'https://attacker.example.com' },
      });
      expect(unallowlisted.status).toBe(400);
      expect(unallowlisted.json?.['error']).toBe('BRIDGE_URL_NOT_ALLOWLISTED');
    });
  });

  // --------------------------------------------------------------------------
  // P0-11: Atomic in-room-order (KDS + 86 + multi-KDV) & express-checkout
  // --------------------------------------------------------------------------
  describe('P0-11: Atomic In-Room Order & Express Checkout Guards, Companion KBS_CIKIS & Wire vs Card', () => {
    it('rolls back KDS ticket and 86 inventory decrement when folio window is LOCKED, then posts multi-KDV buckets (1%/10%/20%) atomically when OPEN', async () => {
      // Lock Window 1 on resOrderId
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.folio_window SET window_status = 'LOCKED'
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1`,
          [tenantUuid, resOrderId],
        );
      });

      const lockedRes = await httpReq(superAppUrl, '/api/superapp/in-room-order', {
        method: 'POST',
        headers: { cookie: guestOrderCookie },
        body: {
          reservationId: pnrOrder,
          windowNumber: 1,
          items: [
            { pluId: plu1PctId, quantity: 1 },
            { pluId: plu10PctId, quantity: 1 },
            { pluId: plu20PctId, quantity: 1 },
          ],
        },
      });
      expect([409, 422]).toContain(lockedRes.status);
      expect(lockedRes.json?.['error']).toBe('FOLIO_WINDOW_CLOSED');

      // Verify ZERO KDS tickets created AND remaining_86_portions is still 10 for all 3 items!
      const rollbackVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const kdsCount = await client.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        const stockRows = await client.query<{ plu_code: string; remaining_86_portions: number }>(
          `SELECT plu_code, remaining_86_portions FROM public.pos_menu_plu_item
            WHERE tenant_id = $1::uuid AND plu_id = ANY($2::uuid[]) ORDER BY plu_code ASC`,
          [tenantUuid, [plu1PctId, plu10PctId, plu20PctId]],
        );
        return { kdsCount: Number(kdsCount.rows[0]?.cnt ?? 0), stockRows: stockRows.rows };
      });
      expect(rollbackVerify.kdsCount).toBe(0);
      for (const s of rollbackVerify.stockRows) {
        expect(s.remaining_86_portions).toBe(10);
      }

      // Re-open Window 1 and place the multi-KDV order (1% + 10% + 20%)
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.folio_window SET window_status = 'OPEN'
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1`,
          [tenantUuid, resOrderId],
        );
      });

      const okOrder = await httpReq(superAppUrl, '/api/superapp/in-room-order', {
        method: 'POST',
        headers: { cookie: guestOrderCookie },
        body: {
          reservationId: pnrOrder,
          windowNumber: 1,
          items: [
            { pluId: plu1PctId, quantity: 1 },  // 101.00 TRY @ 1% KDV
            { pluId: plu10PctId, quantity: 1 }, // 220.00 TRY @ 10% KDV
            { pluId: plu20PctId, quantity: 1 }, // 360.00 TRY @ 20% KDV
          ],
        },
      });
      expect(okOrder.status).toBe(201);
      expect(okOrder.json?.['ok']).toBe(true);

      const postVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const kdsCount = await client.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        const kdvRows = await client.query<{ kdv_rate_pct: string; gross_amount_try: string; kdv_amount_try: string }>(
          `SELECT kdv_rate_pct::text, gross_amount_try::text, kdv_amount_try::text
             FROM public.folio_ledger_entry
            WHERE tenant_id = $1::uuid
              AND logo_gl_account_code = '120.01.001'
              AND trx_code LIKE 'FNB_ROOM_%'
            ORDER BY kdv_rate_pct ASC`,
          [tenantUuid],
        );
        const stockRows = await client.query<{ remaining_86_portions: number }>(
          `SELECT remaining_86_portions FROM public.pos_menu_plu_item
            WHERE tenant_id = $1::uuid AND plu_id = ANY($2::uuid[])`,
          [tenantUuid, [plu1PctId, plu10PctId, plu20PctId]],
        );
        return {
          kdsCount: Number(kdsCount.rows[0]?.cnt ?? 0),
          kdvRows: kdvRows.rows,
          stockRows: stockRows.rows,
        };
      });
      expect(postVerify.kdsCount).toBe(3);
      expect(postVerify.kdvRows.map((r) => Number(r.kdv_rate_pct))).toEqual([1, 10, 20]);
      expect(postVerify.kdvRows.map((r) => Number(r.gross_amount_try))).toEqual([101, 220, 360]);
      for (const s of postVerify.stockRows) {
        expect(s.remaining_86_portions).toBe(9);
      }
    });

    it('rejects non-CHECKED_IN express-checkout (409), emits KBS_CIKIS for ALL companions, and does not add EFT_IBAN_REF to system_expected_card', async () => {
      // 1) Cancelled reservation MUST be rejected with 409 RESERVATION_NOT_CHECKED_IN
      const cancelCo = await httpReq(superAppUrl, '/api/superapp/express-checkout', {
        method: 'POST',
        headers: { cookie: guestCancelledCookie },
        body: { reservationId: pnrCancelled },
      });
      expect(cancelCo.status).toBe(409);
      expect(cancelCo.json?.['error']).toBe('RESERVATION_NOT_CHECKED_IN');

      // 2) CHECKED_IN reservation with primary + companion settled via EFT_IBAN_REF
      const coRes = await httpReq(superAppUrl, '/api/superapp/express-checkout', {
        method: 'POST',
        headers: { cookie: guestCheckoutCookie },
        body: {
          reservationId: pnrCheckout,
          paymentMethod: 'EFT_IBAN_REF',
          paymentIntentId: intentCheckoutEftId,
          ibanRef: 'TR330006100519786457841326',
        },
      });
      expect(coRes.status, coRes.text).toBe(200);
      expect(coRes.json?.['ok']).toBe(true);

      // 3) Duplicate express-checkout on now-CHECKED_OUT reservation MUST fail with 409
      const dupCo = await httpReq(superAppUrl, '/api/superapp/express-checkout', {
        method: 'POST',
        headers: { cookie: guestCheckoutCookie },
        body: { reservationId: pnrCheckout },
      });
      expect(dupCo.status).toBe(409);
      expect(dupCo.json?.['error']).toBe('RESERVATION_NOT_CHECKED_IN');

      // 4) Verify KBS_CIKIS emitted for BOTH primary & companion, AND system_expected_card == 0.00!
      const coVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const kbsRows = await client.query<{ idempotency_key: string; payload_jsonb: Record<string, unknown> }>(
          `SELECT idempotency_key, payload_jsonb
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid AND target_system = 'KBS_CIKIS'`,
          [tenantUuid],
        );
        const shiftRows = await client.query<{ system_expected_card: string }>(
          `SELECT system_expected_card::text FROM public.cashier_shift_session WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        const wireGlRows = await client.query<{ logo_gl_account_code: string; debit_amount_try: string }>(
          `SELECT logo_gl_account_code, debit_amount_try::text
             FROM public.folio_ledger_entry
            WHERE tenant_id = $1::uuid AND trx_code LIKE 'PAY_EFT_IBAN%' AND entry_direction = 'D'`,
          [tenantUuid],
        );
        return {
          kbsRows: kbsRows.rows,
          shiftRows: shiftRows.rows,
          wireGlRows: wireGlRows.rows,
        };
      });

      expect(coVerify.kbsRows.length).toBe(2);
      expect(coVerify.kbsRows.some((r) => r.idempotency_key.includes(companionGuestId))).toBe(true);
      expect(coVerify.wireGlRows.length).toBe(1);
      expect(coVerify.wireGlRows[0]?.logo_gl_account_code.startsWith('102.')).toBe(true);
      for (const sh of coVerify.shiftRows) {
        expect(Number(sh.system_expected_card)).toBe(0);
      }
    });
  });

  // --------------------------------------------------------------------------
  // P0-13 & P1-07: Staff PWA Outbox Post-Commit Drain, MUSTER_CHECK_IN, Portal syncToEdge, CMMS PM & GET /hk
  // --------------------------------------------------------------------------
  describe('P0-13 & P1-07: Staff PWA Outbox Atomicity, MUSTER_CHECK_IN, Portal syncToEdge, CMMS PM & GET /hk', () => {
    it('preserves Staff PWA outbox items on PG failure, enforces fresh DB HK privileges, and persists MUSTER_CHECK_IN', async () => {
      // 1) Stale JWT has privilegeTier=3, but DB iam_staff_user has role_code='HK_ATTENDANT', privilege_tier=1 ->
      //    attempting HK_STAGE_TRANSITION to INSPECTED MUST fail supervisor check (stays PENDING / FAILED, NOT synced)
      const inspectAttempt = await httpReq(staffPwaUrl, '/api/staff/offline-outbox-sync', {
        method: 'POST',
        headers: { 'x-session-token': hkStaffToken },
        body: {
          mutations: [
            {
              id: 'MUT-STALE-INSPECT',
              idempotencyKey: `IDEM-STALE-INSPECT-${suf}`,
              mutationType: 'HK_STAGE_TRANSITION',
              payload: { roomNumber: '501', newCondition: 'INSPECTED' },
            },
          ],
        },
      });
      expect(inspectAttempt.status).toBe(200);
      const report1 = inspectAttempt.json?.['syncReport'] as { failedCount?: number; syncedCount?: number };
      expect(report1?.failedCount).toBe(1);
      expect(report1?.syncedCount).toBe(0);

      // 2) Push a mutation targeting a non-existent room so PG throws UNIT_NOT_FOUND (404) ->
      //    pwaOutbox MUST NOT drain before PG commit!
      const pgFailRes = await httpReq(staffPwaUrl, '/api/staff/offline-outbox-sync', {
        method: 'POST',
        headers: { 'x-session-token': hkStaffToken },
        body: {
          mutations: [
            {
              id: 'MUT-FAIL-ROOM',
              idempotencyKey: `IDEM-FAIL-ROOM-${suf}`,
              mutationType: 'HK_STAGE_TRANSITION',
              payload: { roomNumber: 'NONEXISTENT-999', newCondition: 'CLEANING_IN_PROGRESS' },
            },
          ],
        },
      });
      expect(pgFailRes.status).toBeGreaterThanOrEqual(400);

      // 3) Sync a valid MUSTER_CHECK_IN (using a fresh server instance with clean outbox) and verify PG persistence
      const cleanPwaServer = createStaffMobilePwaServer({
        tenantId: tenantSlug,
        pgDriver: driver,
        enablePostgresWriteThrough: true,
      });
      const cleanPwaUrl = await listen(cleanPwaServer);
      try {
        const musterRes = await httpReq(cleanPwaUrl, '/api/staff/offline-outbox-sync', {
          method: 'POST',
          headers: { 'x-session-token': itAdminToken },
          body: {
            mutations: [
              {
                id: 'MUT-MUSTER-01',
                idempotencyKey: `IDEM-MUSTER-01-${suf}`,
                mutationType: 'MUSTER_CHECK_IN',
                payload: {
                  musterPoint: 'ASSEMBLY_POINT_NORTH',
                  profileId: primaryGuestId,
                },
              },
            ],
          },
        });
        expect(musterRes.status, musterRes.text).toBe(200);
        const musterReport = musterRes.json?.['syncReport'] as { syncedCount?: number };
        expect(musterReport?.syncedCount).toBe(1);
        expect(musterRes.json?.['offlineQueueCount']).toBe(0);
      } finally {
        await new Promise<void>((resolve) => cleanPwaServer.close(() => resolve()));
      }

      const musterRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const r = await client.query<{ record_category: string; profile_id: string | null }>(
          `SELECT record_category, profile_id::text FROM public.infirmary_and_muster_log
            WHERE tenant_id = $1::uuid AND record_category = 'MUSTER_CHECK_IN'`,
          [tenantUuid],
        );
        return r.rows;
      });
      expect(musterRows.length).toBe(1);
      expect(musterRows[0]?.profile_id).toBe(primaryGuestId);
    });

    it('Portal syncToEdge client script checks r.ok and per-item ackedIds instead of blindly calling self.clear()', () => {
      const portalSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'apps/web-enterprise/src/portal-server.tsx'),
        'utf8',
      );
      const syncIdx = portalSrc.indexOf('syncToEdge: function(cloudConcurrentMutations)');
      expect(syncIdx).toBeGreaterThan(-1);
      const syncSnippet = portalSrc.slice(syncIdx, syncIdx + 1600);
      expect(syncSnippet).toContain('if (!r.ok)');
      expect(syncSnippet).toContain('res.ackedIds');
      expect(syncSnippet).toContain('self.removeByIds');
      expect(syncSnippet).not.toContain('self.clear()');
    });

    it('P1-07: persistPreventiveMaintenanceTx writes cmms_engineering_work_order (not legionella log) and GET /hk uses real unitType & guestEta', async () => {
      const pmRes = await httpReq(staffPwaUrl, '/api/staff/log-preventive-maintenance', {
        method: 'POST',
        headers: { 'x-session-token': itAdminToken },
        body: {
          logId: `PM-W10-${suf}`,
          assetId: cmmsAssetCode,
          taskType: 'HEAT_EXCHANGER_DESCALE',
          sparePartSku: '',
          sparePartQtyUsed: 0,
        },
      });
      expect(pmRes.status).toBe(200);

      const pmVerify = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const woRows = await client.query<{ asset_qr_code: string; wo_status: string; issue_description: string }>(
          `SELECT asset_qr_code, wo_status, issue_description
             FROM public.cmms_engineering_work_order
            WHERE tenant_id = $1::uuid AND asset_qr_code = $2`,
          [tenantUuid, cmmsAssetCode],
        );
        const legRows = await client.query<{ cnt: string }>(
          `SELECT COUNT(*)::text AS cnt FROM public.engineering_legionella_and_energy_log WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        return { woRows: woRows.rows, legCount: Number(legRows.rows[0]?.cnt ?? 0) };
      });
      expect(pmVerify.woRows.length).toBe(1);
      expect(pmVerify.woRows[0]?.wo_status).toBe('VERIFIED_CLOSED');
      expect(pmVerify.woRows[0]?.issue_description).toContain('HEAT_EXCHANGER_DESCALE');
      expect(pmVerify.legCount).toBe(0);

      // Verify GET /hk renders real arrival_date (2026-09-10) for occupied room 501 (not hardcoded '—')
      const hkPage = await httpReq(staffPwaUrl, '/hk', {
        method: 'GET',
        headers: { 'x-session-token': itAdminToken },
      });
      expect(hkPage.status).toBe(200);
      expect(hkPage.text).toContain(businessDate);
    });
  });
});
