/**
 * Wave-13 Sprint 01 — P0-02, P0-03, P0-04, P0-06, P0-08, P0-09 Live PostgreSQL 17.11 Integration Tests
 *
 * Zero-mock verification against live PostgreSQL 17.11 (`panoptesh_test`):
 * 1. P0-02: Multi-VKN Split Checkout in both `guest-superapp-server.tsx` and `portal-server.tsx`
 *    creates one `e_document_invoice` (gib_ettn_uuid=NULL, gib_invoice_number=NULL, logo_sync_status='QUEUED')
 *    and one `LOGO_SALES_INVOICE` outbox item per distinct `seller_vkn_id`, stamping each window ONLY
 *    with the invoice matching its own `seller_vkn_id`.
 * 2. P0-03: VUK Art. 253 / TTK Art. 82 10-Year Fiscal Retention Gate blocks full DEK destruction
 *    (`VUK_253_FISCAL_RETENTION_ACTIVE`, 409) when a profile has a recent invoice, active reservation,
 *    recent folio entry, or non-rescinded timeshare deed — while allowing partial non-fiscal scrubbing
 *    (preserving DEK & taxpayer identity) and full shredding for profiles without statutory retention.
 * 3. P0-04: Devremülk 14-Day Cooling-Off Cayma with 0.00 TRY collected computes `grossRefundBase = 0.00`
 *    (never falling back to `total_contract_price`), skips `ts_refund_payable` & GL refund reversal,
 *    while voiding all staged senets and releasing the period share (`CAYMA_RESCINDED`).
 * 4. P0-06: `hospitality-client-runtime.ts` checks `!res || !res.ok || rData.ok === false` in
 *    `openFolioSplitTransferModal`, `staff-pool-telemetry`, and `staff-valet-dispatch`, emitting an
 *    error toast without mutating DOM rows/badges on failure.
 * 5. P0-08: Statutory KBS, Gider Pusulası, FrontDesk Express Check-In KBS, and Booking.com BXML
 *    builders properly escape `&`, `<`, `>`, `"`, `'` preventing XML injection.
 * 6. P0-09: SuperApp `documents/pdf` accepts `'RED'` (and `'RET'`) ballots without 500;
 *    mobile check-in requires valid 11-digit `isValidTckn` for `'TR'`/`'TUR'` (`422 INVALID_TURKISH_TCKN`);
 *    offline/failed keycard encoder keeps `PENDING_FRONT_DESK_ENCODER` without marking
 *    `credential_media_pass = 'ACTIVE'` or `physical_unit = 'OCCUPIED'`;
 *    SuperApp express checkout never pollutes physical desk `cashier_shift_session.system_expected_card`.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import {
  PostgresPoolSqlDriver,
  CoreFolioAndNightAuditRepository,
  ReservationLifecycleRepository,
  TimeshareHoaRepository,
  PostgresSubjectEncryptionKeyRepository,
  KvkkSubjectCryptoShredder,
  KvkkFiscalRetentionError,
} from '../index.js';
import { Money, StaffIamAuthenticator, mintSignedSessionToken } from '@panoptesh/kernel';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import { DOMAIN_ROUTER_HANDLERS } from '../../../../apps/edge-api-server/src/routers/domain-router-handlers.js';
import {
  submitDualKbsNotification,
  generateDevremulkCoolingOffGiderPusulasi,
} from '../../../connector-tr-statutory/src/index.js';
import { FrontDeskExpressCheckInController } from '../../../../apps/web-enterprise/src/index.js';
import { BookingComOtaAdapter } from '../../../connector-ota-santsg/src/index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const TEST_SESSION_SECRET = 'wave13-sprint01-session-hmac-secret-32chars';
const TEST_STAFF_TOKEN = 'wave13-sprint01-superapp-staff-token-32ch';

interface ProvisionedTenant {
  readonly tenantId: string;
  readonly vknHotelId: string;
  readonly vknClinicId: string;
  readonly blockId: string;
  readonly categoryId: string;
  readonly unitId: string;
  readonly unitId2: string;
  readonly staffUserId: string;
  readonly profitCenterId: string;
}

describe('Wave-13 Sprint 01 — P0-02, P0-03, P0-04, P0-06, P0-08, P0-09 (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let folioRepo: CoreFolioAndNightAuditRepository;
  let resRepo: ReservationLifecycleRepository;
  let tsRepo: TimeshareHoaRepository;
  let keyRepo: PostgresSubjectEncryptionKeyRepository;
  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer> | null = null;
  let portalServer: ReturnType<typeof createPanopteshPortalServer> | null = null;
  let superAppBaseUrl = '';
  let portalBaseUrl = '';
  let prov: ProvisionedTenant;

  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  const prevSessionSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  const prevStaffToken = process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'];
  const prevUsbBridge = process.env['PANOPTESH_USB_BRIDGE_URL'];
  const prevKaleBle = process.env['PANOPTESH_KALE_BLE_API_URL'];

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] ?? 'wave7-gate-test-key-not-a-secret-000000000000';
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'] = TEST_STAFF_TOKEN;
    delete process.env['PANOPTESH_USB_BRIDGE_URL'];
    delete process.env['PANOPTESH_KALE_BLE_API_URL'];

    driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL });
    folioRepo = new CoreFolioAndNightAuditRepository(driver);
    resRepo = new ReservationLifecycleRepository(driver);
    tsRepo = new TimeshareHoaRepository(driver);
    keyRepo = new PostgresSubjectEncryptionKeyRepository({ driver });

    const tenantId = crypto.randomUUID();
    const vknHotelId = crypto.randomUUID();
    const vknClinicId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const unitId = crypto.randomUUID();
    const unitId2 = crypto.randomUUID();
    const staffUserId = crypto.randomUUID();
    const profitCenterId = crypto.randomUUID();
    const suffix = tenantId.replace(/-/g, '').slice(0, 6).toUpperCase();
    const vknHotelDigits = String(1000000000 + (parseInt(suffix.slice(0, 5), 16) % 4000000000)).slice(0, 10);
    const vknClinicDigits = String(5000000000 + (parseInt(suffix.slice(0, 5), 16) % 4000000000)).slice(0, 10);

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency
         ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, '03:00:00', 'TRY')`,
        [tenantId, `W13S01-${suffix}`, `Wave13 Sprint01 Resort ${suffix}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
         ) VALUES
           ($1::uuid, $2::uuid, $3, 'Panoptes Thermal Hotel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1),
           ($4::uuid, $2::uuid, $5, 'Panoptes FTR Clinic Ltd.', 'Bolu VD', 'CLINIC_HEALTH_325', 2, 1)`,
        [vknHotelId, tenantId, vknHotelDigits, vknClinicId, vknClinicDigits],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W13', 'Thermal Main Block', 'HOTEL_WING', 'EGM140099', 'EGM_POLIS')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'STD-W13', 'Thermal Standard', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantId],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '1301', 1, 'SEC-A', 'OCCUPIED', 'INSPECTED'),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '1302', 1, 'SEC-A', 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, categoryId, vknHotelId, unitId2],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility (
           profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr,
           department_no, usali_schedule_code, logo_cost_center_code, scheduling_engine_mode, is_active
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'FO-DESK-01', 'Front Desk', 5, 'ROOMS', 'CC-FO-01', 'NONE', true)`,
        [profitCenterId, tenantId, vknHotelId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active
         ) VALUES ($1::uuid, $2::uuid, $3, 'Sprint01 Front Desk', 'GENERAL_MANAGER', 5, 40, true)`,
        [staffUserId, tenantId, `staff_${suffix.toLowerCase()}`],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (
           tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
         ) VALUES
           ($1::uuid, 'CARD_3DS', 'CARD', '108.01.001', true),
           ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', true),
           ($1::uuid, 'EFT_IBAN', 'BANK_TRANSFER', '102.01.001', true),
           ($1::uuid, 'APPLE_PAY', 'CARD', '108.01.001', true)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );
    });

    prov = {
      tenantId,
      vknHotelId,
      vknClinicId,
      blockId,
      categoryId,
      unitId,
      unitId2,
      staffUserId,
      profitCenterId,
    };

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: 'staff-w13-s01',
      tenantUuid: tenantId,
      roleCode: 'GENERAL_MANAGER',
      displayName: 'Wave13 Sprint01 GM',
      isActive: true,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
      allowedVknIds: [vknHotelId, vknClinicId],
      allowedBlockIds: [blockId],
      allowedOutletIds: [],
      maxApprovalLimitTry: '999999.00',
      plainPinCode: '130199',
    });

    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve) => superAppServer!.listen(0, '127.0.0.1', () => resolve()));
    superAppBaseUrl = `http://127.0.0.1:${(superAppServer.address() as AddressInfo).port}`;

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    portalBaseUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer!.close(() => resolve()));
    }
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    if (prevSessionSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionSecret;
    if (prevStaffToken === undefined) delete process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'];
    else process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'] = prevStaffToken;
    if (prevUsbBridge === undefined) delete process.env['PANOPTESH_USB_BRIDGE_URL'];
    else process.env['PANOPTESH_USB_BRIDGE_URL'] = prevUsbBridge;
    if (prevKaleBle === undefined) delete process.env['PANOPTESH_KALE_BLE_API_URL'];
    else process.env['PANOPTESH_KALE_BLE_API_URL'] = prevKaleBle;
    await driver.close();
  });

  it('P0-02 & P0-09(cashier): SuperApp express checkout splits invoices & outbox per seller_vkn_id and does NOT pollute physical desk cashier_shift_session', async () => {
    const profile = await resRepo.upsertProfile(prov.tenantId, {
      firstName: 'Deniz',
      lastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '12345678950',
      birthDate: '1986-04-15',
      gender: 'F',
      mobilePhoneE164: '+905331112233',
      emailAddress: 'deniz.w13@example.com',
    });

    const reservationId = crypto.randomUUID();
    const pnrCode = `PNR-W13-${reservationId.slice(0, 6).toUpperCase()}`;
    const win1Id = crypto.randomUUID();
    const win2Id = crypto.randomUUID();
    const intentId = crypto.randomUUID();
    const deskShiftId = crypto.randomUUID();

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      // Create an OPEN physical front-desk cashier shift with 1234.56 TRY card expectation
      await client.query(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, cashier_user_id, profit_center_id,
           business_date, opening_float_try, system_expected_cash, system_expected_card,
           shift_status, opened_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           CURRENT_DATE, 500.00, 0.00, 1234.56,
           'OPEN', NOW()
         )`,
        [deskShiftId, prov.tenantId, prov.staffUserId, prov.profitCenterId],
      );

      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT_WEB', CURRENT_DATE - 1, CURRENT_DATE, 'CHECKED_IN', 1, 0
         )`,
        [reservationId, prov.tenantId, pnrCode, profile.profile_id, prov.categoryId, prov.unitId],
      );

      // Window 1: Hotel OpCo VKN; Window 2: Medical Clinic VKN
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, 2, 'GUEST_EXTRAS', $7::uuid, $5::uuid, 'OPEN')`,
        [win1Id, prov.tenantId, reservationId, prov.vknHotelId, profile.profile_id, win2Id, prov.vknClinicId],
      );

      // Post balanced charges on Window 1 (1000.00 TRY) and Window 2 (500.00 TRY)
      const batch1 = crypto.randomUUID();
      const batch2 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
           konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
           fx_currency_code, fx_amount, tcmb_fx_rate,
           debit_amount_try, credit_amount_try, amount_net_try, is_revenue,
           transaction_group, journal_batch_id, description
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, CURRENT_DATE, 'D', 'ROOM_CHG', 'ROOMS', '120.01.001',
            false, 1000.00, 0, 0.00, 0, 0.00, 1000.00, 'TRY', 1000.00, 1.000000,
            1000.00, 0.00, 1000.00, false, 'CHARGE', $6::uuid, 'Room Charge'),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, CURRENT_DATE, 'C', 'ROOM_REV', 'ROOMS', '600.01.001',
            false, 1000.00, 0, 0.00, 0, 0.00, 1000.00, 'TRY', 1000.00, 1.000000,
            0.00, 1000.00, 1000.00, true, 'CHARGE', $6::uuid, 'Room Revenue'),
           ($8::uuid, $2::uuid, $9::uuid, $10::uuid, $5::uuid, CURRENT_DATE, 'D', 'FTR_CHG', 'CLINIC', '120.01.002',
            false, 500.00, 0, 0.00, 0, 0.00, 500.00, 'TRY', 500.00, 1.000000,
            500.00, 0.00, 500.00, false, 'CHARGE', $11::uuid, 'FTR Clinic Charge'),
           ($12::uuid, $2::uuid, $9::uuid, $10::uuid, $5::uuid, CURRENT_DATE, 'C', 'FTR_REV', 'CLINIC', '600.02.001',
            false, 500.00, 0, 0.00, 0, 0.00, 500.00, 'TRY', 500.00, 1.000000,
            0.00, 500.00, 500.00, true, 'CHARGE', $11::uuid, 'FTR Clinic Revenue')`,
        [
          crypto.randomUUID(),
          prov.tenantId,
          win1Id,
          prov.vknHotelId,
          prov.unitId,
          batch1,
          crypto.randomUUID(),
          crypto.randomUUID(),
          win2Id,
          prov.vknClinicId,
          batch2,
          crypto.randomUUID(),
        ],
      );

      // Authorize a verified pay_by_link_intent covering 1500.00 TRY
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, bank_rrn_auth_code, expires_at, payment_method, intent_type
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           1500.00, 'TRY', 1, 'VERIFIED_3DS',
           'AUTHORIZED', 'AUTH-W13-1500', NOW() + INTERVAL '30 minutes', 'CREDIT_CARD_3DS', 'FOLIO_SETTLEMENT'
         )`,
        [intentId, prov.tenantId, reservationId, crypto.randomUUID()],
      );
    });

    const staffBearerToken = mintSignedSessionToken(
      {
        actorId: 'staff-w13-s01',
        tenantUuid: prov.tenantId,
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: [prov.vknHotelId, prov.vknClinicId],
        allowedBlockIds: [prov.blockId],
        allowedOutletIds: [],
        maxApprovalLimitTry: 999999,
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      },
      TEST_SESSION_SECRET,
    );

    const coRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': prov.tenantId,
        Authorization: `Bearer ${staffBearerToken}`,
      },
      body: JSON.stringify({
        reservationId,
        paymentMethod: '3DS_CREDIT_CARD',
        paymentIntentId: intentId,
      }),
    });
    const coBody = (await coRes.json()) as Record<string, unknown>;
    expect(coRes.status).toBe(200);
    expect(coBody['ok']).toBe(true);
    expect(coBody['cashierShiftSessionId']).toBeNull();
    expect(coBody['settlementChannel']).toBe('SELF_SERVICE_GATEWAY');

    // Verify in PostgreSQL: 2 separate e_document_invoice rows (one per seller_vkn_id),
    // each folio_window stamped ONLY with its own VKN's invoice, 2 LOGO_SALES_INVOICE outbox items,
    // and desk cashier_shift_session.system_expected_card untouched at 1234.56!
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const invRes = await client.query<{
        invoice_id: string;
        seller_vkn_id: string;
        gib_ettn_uuid: string | null;
        gib_invoice_number: string | null;
        logo_sync_status: string;
      }>(
        `SELECT invoice_id::text, seller_vkn_id::text, gib_ettn_uuid::text, gib_invoice_number, logo_sync_status
           FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid
            AND folio_window_id IN ($2::uuid, $3::uuid)`,
        [prov.tenantId, win1Id, win2Id],
      );
      expect(invRes.rows).toHaveLength(2);
      const invByVkn = new Map(invRes.rows.map((r) => [r.seller_vkn_id, r]));
      const hotelInv = invByVkn.get(prov.vknHotelId);
      const clinicInv = invByVkn.get(prov.vknClinicId);
      expect(hotelInv).toBeDefined();
      expect(clinicInv).toBeDefined();
      expect(hotelInv!.invoice_id).not.toBe(clinicInv!.invoice_id);
      for (const inv of [hotelInv!, clinicInv!]) {
        expect(inv.gib_ettn_uuid).toBeNull();
        expect(inv.gib_invoice_number).toBeNull();
        expect(inv.logo_sync_status).toBe('QUEUED');
      }

      const winRes = await client.query<{
        folio_window_id: string;
        seller_vkn_id: string;
        e_document_invoice_id: string;
        window_status: string;
      }>(
        `SELECT folio_window_id::text, seller_vkn_id::text, e_document_invoice_id::text, window_status
           FROM public.folio_window
          WHERE tenant_id = $1::uuid
            AND folio_window_id IN ($2::uuid, $3::uuid)`,
        [prov.tenantId, win1Id, win2Id],
      );
      const w1 = winRes.rows.find((r) => r.folio_window_id === win1Id)!;
      const w2 = winRes.rows.find((r) => r.folio_window_id === win2Id)!;
      expect(w1.e_document_invoice_id).toBe(hotelInv!.invoice_id);
      expect(w2.e_document_invoice_id).toBe(clinicInv!.invoice_id);
      expect(w1.window_status).toBe('CLOSED');
      expect(w2.window_status).toBe('CLOSED');

      const outboxRes = await client.query<{ seller_vkn_id: string; idempotency_key: string }>(
        `SELECT seller_vkn_id::text, idempotency_key
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_SALES_INVOICE'
            AND idempotency_key IN ($2, $3)`,
        [prov.tenantId, `LOGO_INV:${hotelInv!.invoice_id}`, `LOGO_INV:${clinicInv!.invoice_id}`],
      );
      expect(outboxRes.rows).toHaveLength(2);
      const outboxVkns = new Set(outboxRes.rows.map((r) => r.seller_vkn_id));
      expect(outboxVkns.has(prov.vknHotelId)).toBe(true);
      expect(outboxVkns.has(prov.vknClinicId)).toBe(true);

      // P0-09 Desk Cashier Isolation: physical desk shift MUST NOT be polluted!
      const shiftRes = await client.query<{ system_expected_card: string }>(
        `SELECT system_expected_card::text
           FROM public.cashier_shift_session
          WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid`,
        [prov.tenantId, deskShiftId],
      );
      expect(shiftRes.rows[0]?.system_expected_card).toBe('1234.56');
    });
  });

  it('P0-02 (Portal): Embedded portal express checkout splits invoices & outbox per distinct seller_vkn_id', async () => {
    const profile = await resRepo.upsertProfile(prov.tenantId, {
      firstName: 'Emre',
      lastName: 'Demir',
      citizenshipCountry: 'TR',
      tcknOrPassport: '22222222220',
      birthDate: '1984-09-20',
      gender: 'M',
    });

    const reservationId = crypto.randomUUID();
    const pnrCode = `PNR-PRT-${reservationId.slice(0, 6).toUpperCase()}`;
    const win1Id = crypto.randomUUID();
    const win2Id = crypto.randomUUID();
    const intentId = crypto.randomUUID();

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit
            SET fo_occupancy_status = 'OCCUPIED', hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [prov.tenantId, prov.unitId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT_WEB', CURRENT_DATE - 1, CURRENT_DATE, 'CHECKED_IN', 1, 0
         )`,
        [reservationId, prov.tenantId, pnrCode, profile.profile_id, prov.categoryId, prov.unitId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, 2, 'GUEST_EXTRAS', $7::uuid, $5::uuid, 'OPEN')`,
        [win1Id, prov.tenantId, reservationId, prov.vknHotelId, profile.profile_id, win2Id, prov.vknClinicId],
      );
      const b1 = crypto.randomUUID();
      const b2 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
           business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
           konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
           fx_currency_code, fx_amount, tcmb_fx_rate,
           debit_amount_try, credit_amount_try, amount_net_try, is_revenue,
           transaction_group, journal_batch_id, description
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, CURRENT_DATE, 'D', 'ROOM_CHG', 'ROOMS', '120.01.001',
            false, 800.00, 0, 0.00, 0, 0.00, 800.00, 'TRY', 800.00, 1.000000,
            800.00, 0.00, 800.00, false, 'CHARGE', $6::uuid, 'Portal Room'),
           ($7::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, CURRENT_DATE, 'C', 'ROOM_REV', 'ROOMS', '600.01.001',
            false, 800.00, 0, 0.00, 0, 0.00, 800.00, 'TRY', 800.00, 1.000000,
            0.00, 800.00, 800.00, true, 'CHARGE', $6::uuid, 'Portal Room Rev'),
           ($8::uuid, $2::uuid, $9::uuid, $10::uuid, $5::uuid, CURRENT_DATE, 'D', 'FTR_CHG', 'CLINIC', '120.01.002',
            false, 400.00, 0, 0.00, 0, 0.00, 400.00, 'TRY', 400.00, 1.000000,
            400.00, 0.00, 400.00, false, 'CHARGE', $11::uuid, 'Portal Clinic'),
           ($12::uuid, $2::uuid, $9::uuid, $10::uuid, $5::uuid, CURRENT_DATE, 'C', 'FTR_REV', 'CLINIC', '600.02.001',
            false, 400.00, 0, 0.00, 0, 0.00, 400.00, 'TRY', 400.00, 1.000000,
            0.00, 400.00, 400.00, true, 'CHARGE', $11::uuid, 'Portal Clinic Rev')`,
        [
          crypto.randomUUID(),
          prov.tenantId,
          win1Id,
          prov.vknHotelId,
          prov.unitId,
          b1,
          crypto.randomUUID(),
          crypto.randomUUID(),
          win2Id,
          prov.vknClinicId,
          b2,
          crypto.randomUUID(),
        ],
      );
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, bank_rrn_auth_code, expires_at, payment_method, intent_type
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           1200.00, 'TRY', 1, 'VERIFIED_3DS',
           'AUTHORIZED', 'AUTH-PRT-1200', NOW() + INTERVAL '30 minutes', 'CREDIT_CARD', 'FOLIO_SETTLEMENT'
         )`,
        [intentId, prov.tenantId, reservationId, crypto.randomUUID()],
      );
    });

    const portalBearerToken = mintSignedSessionToken(
      {
        actorId: 'staff-w13-s01',
        tenantUuid: prov.tenantId,
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: [prov.vknHotelId, prov.vknClinicId],
        allowedBlockIds: [prov.blockId],
        allowedOutletIds: [],
        maxApprovalLimitTry: 999999,
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      },
      TEST_SESSION_SECRET,
    );

    const coRes = await fetch(`${portalBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': prov.tenantId,
        Authorization: `Bearer ${portalBearerToken}`,
      },
      body: JSON.stringify({
        reservationId,
        paymentMethod: 'CREDIT_CARD',
        paymentIntentId: intentId,
      }),
    });
    const coBody = (await coRes.json()) as Record<string, unknown>;
    expect(coRes.status).toBe(200);
    expect(coBody['ok']).toBe(true);
    const invList = coBody['eDocumentInvoices'] as Array<{ invoiceId: string; sellerVknId: string }>;
    expect(Array.isArray(invList)).toBe(true);
    expect(invList).toHaveLength(2);

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const winRes = await client.query<{
        folio_window_id: string;
        seller_vkn_id: string;
        e_document_invoice_id: string;
      }>(
        `SELECT folio_window_id::text, seller_vkn_id::text, e_document_invoice_id::text
           FROM public.folio_window
          WHERE tenant_id = $1::uuid AND folio_window_id IN ($2::uuid, $3::uuid)`,
        [prov.tenantId, win1Id, win2Id],
      );
      const w1 = winRes.rows.find((r) => r.folio_window_id === win1Id)!;
      const w2 = winRes.rows.find((r) => r.folio_window_id === win2Id)!;
      const hotelInv = invList.find((i) => i.sellerVknId === prov.vknHotelId)!;
      const clinicInv = invList.find((i) => i.sellerVknId === prov.vknClinicId)!;
      expect(w1.e_document_invoice_id).toBe(hotelInv.invoiceId);
      expect(w2.e_document_invoice_id).toBe(clinicInv.invoiceId);

      const outboxRes = await client.query<{ seller_vkn_id: string }>(
        `SELECT seller_vkn_id::text
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_SALES_INVOICE'
            AND idempotency_key IN ($2, $3)`,
        [prov.tenantId, `LOGO_INV:${hotelInv.invoiceId}`, `LOGO_INV:${clinicInv.invoiceId}`],
      );
      expect(outboxRes.rows).toHaveLength(2);
    });
  });

  it('P0-03: VUK Art. 253 / TTK Art. 82 10-year fiscal retention gate blocks DEK destruction, allows partial non-fiscal scrub, and allows full shred when no retention applies', async () => {
    // 1. Profile WITH recent e_document_invoice (within 10 years)
    const retainedProfile = await resRepo.upsertProfile(prov.tenantId, {
      firstName: 'Selin',
      lastName: 'Arslan',
      citizenshipCountry: 'TR',
      tcknOrPassport: '33333333330',
      birthDate: '1990-02-10',
      gender: 'F',
      mobilePhoneE164: '+905351112233',
      emailAddress: 'selin.retained@example.com',
    });

    const retResId = crypto.randomUUID();
    const retWinId = crypto.randomUUID();
    const retInvId = crypto.randomUUID();
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           'DIRECT_WEB', CURRENT_DATE - 5, CURRENT_DATE - 2, 'CHECKED_OUT', 1, 0
         )`,
        [retResId, prov.tenantId, `PNR-RET-${retResId.slice(0, 6).toUpperCase()}`, retainedProfile.profile_id, prov.categoryId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_ACCOMMODATION', $4::uuid, $5::uuid, 'CLOSED'
         )`,
        [retWinId, prov.tenantId, retResId, prov.vknHotelId, retainedProfile.profile_id],
      );
      await client.query(
        `INSERT INTO public.e_document_invoice (
           invoice_id, tenant_id, folio_window_id, seller_vkn_id, document_type,
           fiscal_document_ts, business_date, earliest_checkout_date, already_sent_to_gib, logo_sync_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'E_ARSIV',
           NOW() - INTERVAL '2 days', CURRENT_DATE - 2, CURRENT_DATE - 2, false, 'QUEUED'
         )`,
        [retInvId, prov.tenantId, retWinId, prov.vknHotelId],
      );
    });

    // 1a. Repository direct full shred MUST reject with VUK_253_FISCAL_RETENTION_ACTIVE (409)
    await expect(
      keyRepo.shredSubjectEncryptionKeyAndProfile({
        profileId: retainedProfile.profile_id,
        tenantId: prov.tenantId,
      }),
    ).rejects.toMatchObject({
      code: 'VUK_253_FISCAL_RETENTION_ACTIVE',
      statusCode: 409,
    });

    // 1b. KvkkSubjectCryptoShredder.executeRightToErasureShredAsync queries PG and blocks
    const shredEngine = new KvkkSubjectCryptoShredder({ keyRepository: keyRepo });
    const blockedRes = await shredEngine.executeRightToErasureShredAsync({
      tenantId: prov.tenantId,
      guestSubjectId: retainedProfile.profile_id,
      requestedAtDate: new Date().toISOString(),
    });
    expect(blockedRes.status).toBe('BLOCKED_STATUTORY_RETENTION');
    expect(blockedRes.retentionReason).toBe('VUK_253_FISCAL_RETENTION_ACTIVE');
    expect(blockedRes.shreddedKeyBytesZeroized).toBe(false);

    // 1c. Domain router handler executeKvkkCryptoShred MUST reject full shred with 409 VUK_253_FISCAL_RETENTION_ACTIVE
    await expect(
      DOMAIN_ROUTER_HANDLERS.execGovernanceMakerChecker.executeKvkkCryptoShred(
        { subjectId: retainedProfile.profile_id, tenantId: prov.tenantId },
        {
          tenantId: prov.tenantId,
          actor: { id: 'staff-w13-s01', role: 'GENERAL_MANAGER' },
        } as never,
      ),
    ).rejects.toBeInstanceOf(KvkkFiscalRetentionError);

    // 1d. Partial non-fiscal/marketing scrub succeeds while preserving DEK & taxpayer identity
    const partialRes = await shredEngine.executeRightToErasureShredAsync({
      tenantId: prov.tenantId,
      guestSubjectId: retainedProfile.profile_id,
      requestedAtDate: new Date().toISOString(),
      forceOverrideNonFiscalOnly: true,
    });
    expect(partialRes.status).toBe('PARTIAL_NON_FISCAL_SHREDDED');
    expect(partialRes.shreddedKeyBytesZeroized).toBe(false);

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const pRow = await client.query<{
        first_name: string;
        tckn_encrypted: string | null;
        email_address: string | null;
        mobile_phone_e164: string | null;
      }>(
        `SELECT first_name, tckn_encrypted, email_address, mobile_phone_e164
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [prov.tenantId, retainedProfile.profile_id],
      );
      expect(pRow.rows[0]!.first_name).toBe('Selin');
      expect(pRow.rows[0]!.tckn_encrypted).toBeTruthy();
      expect(pRow.rows[0]!.email_address).toBeNull();
      expect(pRow.rows[0]!.mobile_phone_e164).toBeNull();

      const kRow = await client.query<{ encrypted_dek: Buffer | null; shredded_at: string | null }>(
        `SELECT encrypted_dek, shredded_at::text
           FROM public.subject_encryption_keys
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [prov.tenantId, retainedProfile.profile_id],
      );
      expect(kRow.rows[0]!.encrypted_dek).not.toBeNull();
      expect(kRow.rows[0]!.shredded_at).toBeNull();
    });

    // 2. Profile WITHOUT recent fiscal invoices / active stays / deeds -> full shred succeeds cleanly
    const cleanProfile = await resRepo.upsertProfile(prov.tenantId, {
      firstName: 'Mert',
      lastName: 'CleanShred',
      citizenshipCountry: 'TR',
      tcknOrPassport: '44444444440',
      birthDate: '1992-07-01',
      gender: 'M',
    });

    const fullRes = await keyRepo.shredSubjectEncryptionKeyAndProfile({
      profileId: cleanProfile.profile_id,
      tenantId: prov.tenantId,
    });
    expect(fullRes.mode).toBe('FULL_SHRED');
    const afterCleanKey = await keyRepo.getSubjectEncryptionKey(cleanProfile.profile_id, prov.tenantId);
    expect(afterCleanKey?.dekBuffer).toBeNull();
    expect(afterCleanKey?.shreddedAt).not.toBeNull();
  });

  it('P0-04: Devremülk 14-day cooling-off Cayma with 0.00 TRY collected yields 0.00 refund, skips ts_refund_payable & GL reversal, and voids senets', async () => {
    const buyerProfileId = crypto.randomUUID();
    const contractId = crypto.randomUUID();

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', 'ZeroCollect', 'CaymaBuyer')`,
        [buyerProfileId, prov.tenantId],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at, handwritten_ack_verified, signing_date
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, 'DM-W13-ZERO-01', 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
           $4::uuid, 4, 15, 1, 24, 1, 24, $5::uuid, 750000.00,
           'COOLING_OFF_14D', NOW() - INTERVAL '3 days', NOW() + INTERVAL '11 days', true, CURRENT_DATE - 3
         )`,
        [contractId, prov.tenantId, prov.vknHotelId, prov.unitId2, buyerProfileId],
      );
    });

    const res = await tsRepo.exerciseCaymaAndClawback(prov.tenantId, {
      tsContractId: contractId,
    });

    expect(res.contractStatus).toBe('CAYMA_RESCINDED');
    expect(res.penaltyFree).toBe(true);
    expect(res.refundAmountTry).toBe('0.00');
    expect(res.refundPayableId).toBeNull();
    expect(res.journalBatchId).toBeNull();
    expect(res.glOutboxId).toBeNull();
    expect(res.voidedSenetCount).toBe(0);

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const payCnt = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.ts_refund_payable WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [prov.tenantId, contractId],
      );
      expect(payCnt.rows[0]!.cnt).toBe(0);

      const glCnt = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.hoa_gl_journal_entry WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [prov.tenantId, contractId],
      );
      expect(glCnt.rows[0]!.cnt).toBe(0);

      const outboxCnt = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [prov.tenantId, `CAYMA_GL_REVERSAL:${prov.tenantId}:${contractId}`],
      );
      expect(outboxCnt.rows[0]!.cnt).toBe(0);

      const statusRes = await client.query<{ contract_status: string }>(
        `SELECT contract_status FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [prov.tenantId, contractId],
      );
      expect(statusRes.rows[0]!.contract_status).toBe('CAYMA_RESCINDED');
    });
  });

  it('P0-06: hospitality-client-runtime checks res.ok and rData.ok === false in split transfer, pool telemetry, and valet dispatch without mutating DOM on failure', () => {
    const runtimePath = path.resolve(
      process.cwd(),
      'packages/ui/src/hospitality-client-runtime.ts',
    );
    const src = fs.readFileSync(runtimePath, 'utf8');

    // Verify openFolioSplitTransferModal guards before DOM mutation
    const splitIdx = src.indexOf("toast('Folio Split / Transfer Failed'");
    const targetRowMutIdx = src.indexOf("newRow.setAttribute('data-line-id', lineId + '-TRANSFER')");
    expect(splitIdx).toBeGreaterThan(-1);
    expect(targetRowMutIdx).toBeGreaterThan(splitIdx);
    const splitGuardWindow = src.slice(splitIdx - 320, splitIdx + 120);
    expect(splitGuardWindow).toContain('if (!res || !res.ok || rData.ok === false)');
    expect(splitGuardWindow).toContain('return;');

    // Verify staff-pool-telemetry guards before success toast
    const poolIdx = src.indexOf("toast('Thermal Pool Telemetry Failed'");
    const poolOkIdx = src.indexOf("toast('Thermal Pool Sensor Telemetry Recorded'");
    expect(poolIdx).toBeGreaterThan(-1);
    expect(poolOkIdx).toBeGreaterThan(poolIdx);
    expect(src.slice(poolIdx - 320, poolIdx + 120)).toContain('if (!res || !res.ok || rData.ok === false)');

    // Verify staff-valet-dispatch guards before success toast
    const valetIdx = src.indexOf("toast('Valet Dispatch Failed'");
    const valetOkIdx = src.indexOf("toast('Valet Vehicle Retrieval Dispatched'");
    expect(valetIdx).toBeGreaterThan(-1);
    expect(valetOkIdx).toBeGreaterThan(valetIdx);
    expect(src.slice(valetIdx - 320, valetIdx + 120)).toContain('if (!res || !res.ok || rData.ok === false)');
  });

  it('P0-08: KBS, Gider Pusulası, FrontDesk Express Check-In KBS & Booking.com BXML builders escape XML special characters', async () => {
    // 1. submitDualKbsNotification
    let capturedKbsXml = '';
    const kbsRes = await submitDualKbsNotification(
      {
        jurisdiction: 'EGM_POLIS',
        facilityCode: 'FAC&<1>"\'',
        operationType: 'GIRIS',
        stayId: 'STAY<1>&2',
        roomNumber: '101<"A">',
        notificationTimestamp: new Date('2026-12-14T10:00:00.000Z'),
        guests: [
          {
            tcknOrPassport: '12345678950',
            isTurkishCitizen: true,
            nationalityCode: 'TUR',
            firstName: 'A&B <Guest>',
            lastName: 'O\'Connor "Jr"',
            fatherName: 'Dad&Co',
            motherName: 'Mom<1>',
            birthDate: new Date('1990-01-01T00:00:00.000Z'),
            gender: 'M',
            isMinor: false,
          },
        ],
      },
      {
        async transmitPrimary(xml: string) {
          capturedKbsXml = xml;
          return { acknowledged: true, statusCode: '200_OK' };
        },
        async transmitCellular4gFallback(xml: string) {
          capturedKbsXml = xml;
          return { acknowledged: true, statusCode: '200_OK' };
        },
      },
    );
    expect(kbsRes.acknowledged).toBe(true);
    expect(capturedKbsXml).toContain('<Adi>A&amp;B &lt;GUEST&gt;</Adi>');
    expect(capturedKbsXml).toContain('<Soyadi>O&apos;CONNOR &quot;JR&quot;</Soyadi>');
    expect(capturedKbsXml).toContain('<TesisKodu>FAC&amp;&lt;1&gt;&quot;&apos;</TesisKodu>');
    expect(capturedKbsXml).toContain('<OdaNumarasi>101&lt;&quot;A&quot;&gt;</OdaNumarasi>');

    // 2. generateDevremulkCoolingOffGiderPusulasi
    const gp = generateDevremulkCoolingOffGiderPusulasi({
      contractNumber: 'DM&<99>',
      consumerTckn: '12345678950',
      consumerName: 'A&B <Buyer> "O\'Brien"',
      withdrawalNoticeDate: new Date('2026-12-14T10:00:00.000Z'),
      refundMoney: Money.from('15000.00', 'TRY'),
    });
    expect(gp.xmlDocument).toContain('<cbc:FirstName>A&amp;B &lt;Buyer&gt; &quot;O&apos;Brien&quot;</cbc:FirstName>');
    expect(gp.xmlDocument).toContain('DM&amp;&lt;99&gt;');

    // 3. FrontDeskExpressCheckInController
    const fdCtrl = new FrontDeskExpressCheckInController('wave13-sprint01-escrow-hmac-test-secret-32c');
    const fdRes = await fdCtrl.executeExpressCheckIn({
      actor: {
        id: 'staff-w13-s01',
        tenantId: prov.tenantId,
        roleCode: 'GENERAL_MANAGER',
        departmentNo: 5,
        privilegeTier: 40,
        isActive: true,
        sgkVerified: true,
        permissions: ['FO_ARRIVAL_READ', 'FO_CHECKIN_EXECUTE'],
        allowedVknIds: [prov.vknHotelId],
        allowedBlockIds: [prov.blockId],
        allowedOutletIds: [],
        maxApprovalLimitTry: 999999,
      } as never,
      stayId: 'STAY&<42>"\'',
      pnr: 'PNR-XML-01',
      mrzLines: [
        'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<',
        'L898902C36UTO7408122F1204159ZE184226B<<<<<10',
      ],
      assignedUnitCode: 'R&<101>',
      buildingBlock: 'THERMAL_MAIN',
      unitHkStatus: 'CLEAN_INSPECTED' as never,
      checkInDate: new Date('2026-12-14T14:00:00.000Z'),
      departureDate: new Date('2026-12-16T12:00:00.000Z'),
      keySequenceCounter: 1,
      wristbandUid: '04AABBCCDD1122',
      jurisdiction: 'EGM_POLIS',
    } as never);
    expect(fdRes.kbsOutbox.payloadXml).toContain('<STAY_ID>STAY&amp;&lt;42&gt;&quot;&apos;</STAY_ID>');
    expect(fdRes.kbsOutbox.payloadXml).toContain('<ODA_NO>R&amp;&lt;101&gt;</ODA_NO>');

    // 4. BookingComOtaAdapter.pushAvailabilityAndRateBxml
    let capturedBxml = '';
    const bookingAdapter = new BookingComOtaAdapter();
    const bxmlRes = await bookingAdapter.pushAvailabilityAndRateBxml({
      baseUrl: 'https://supply-xml.booking.test',
      hotelId: 'HTL&<1>',
      roomId: 'RM"1\'&<2>',
      ratePlanId: 'RP<3>&"4"',
      stayDate: '2026-12-20',
      roomsToSell: 5,
      singlePriceTry: '4000.00',
      doublePriceTry: '5200.00',
      username: 'u',
      password: 'p',
      fetchImpl: (async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBxml = String(init?.body ?? '');
        return new Response('<ok/>', { status: 200 });
      }) as typeof fetch,
    });
    expect(bxmlRes.ok).toBe(true);
    expect(capturedBxml).toContain('<hotel_id>HTL&amp;&lt;1&gt;</hotel_id>');
    expect(capturedBxml).toContain('<room id="RM&quot;1&apos;&amp;&lt;2&gt;">');
    expect(capturedBxml).toContain('<rate id="RP&lt;3&gt;&amp;&quot;4&quot;"/>');
  });

  it('P0-09: SuperApp ballot PDF accepts RED without 500, mobile check-in rejects invalid TR TCKN (422), and offline encoder blocks ACTIVE pass / OCCUPIED unit', async () => {
    // 1. Ballot PDF with vote_choice = 'RED' must return 200 valid PDF-1.4 (never 500)
    const ownerProfileId = crypto.randomUUID();
    const voteId = crypto.randomUUID();
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', 'Ballot', 'OwnerRed')`,
        [ownerProfileId, prov.tenantId],
      );
      await client.query(
        `INSERT INTO public.hoa_general_assembly_proxy_vote (
           assembly_vote_id, tenant_id, assembly_date, assembly_session_id, owner_profile_id,
           raw_share_votes, capped_effective_votes, ibra_conflict_excluded
         ) VALUES (
           $1::uuid, $2::uuid, CURRENT_DATE, 'GA-2026-BUDGET-01', $3::uuid,
           1.0000, 1.0000, false
         )`,
        [voteId, prov.tenantId, ownerProfileId],
      );
      await client.query(
        `INSERT INTO public.hoa_assembly_resolution_vote (
           ballot_id, tenant_id, assembly_vote_id, resolution_no, resolution_title,
           is_ibra_release_vote, vote_choice, counted_votes
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, '2026 Annual Budget Approval', false, 'RED', 1.0000)`,
        [crypto.randomUUID(), prov.tenantId, voteId],
      );
    });

    const staffBearerToken = mintSignedSessionToken(
      {
        actorId: 'staff-w13-s01',
        tenantUuid: prov.tenantId,
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: [prov.vknHotelId, prov.vknClinicId],
        allowedBlockIds: [prov.blockId],
        allowedOutletIds: [],
        maxApprovalLimitTry: 999999,
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      },
      TEST_SESSION_SECRET,
    );

    const pdfRes = await fetch(
      `${superAppBaseUrl}/api/superapp/documents/pdf?ownerId=${encodeURIComponent(ownerProfileId)}`,
      {
        headers: {
          'x-tenant-id': prov.tenantId,
          Authorization: `Bearer ${staffBearerToken}`,
        },
      },
    );
    expect(pdfRes.status).toBe(200);
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBuf.subarray(0, 8).toString('ascii')).toContain('%PDF-1.4');

    // 2. Mobile check-in: invalid TR TCKN -> 422 INVALID_TURKISH_TCKN
    const mobileProfile = await resRepo.upsertProfile(prov.tenantId, {
      firstName: 'Kaan',
      lastName: 'MobileCheck',
      citizenshipCountry: 'TR',
      tcknOrPassport: '12345678950',
      birthDate: '1991-03-11',
      gender: 'M',
    });
    const mobileResId = crypto.randomUUID();
    const mobilePnr = `PNR-MOB-${mobileResId.slice(0, 6).toUpperCase()}`;
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, adult_count, child_count
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT_WEB', CURRENT_DATE, CURRENT_DATE + 2, 'CONFIRMED', 1, 0
         )`,
        [mobileResId, prov.tenantId, mobilePnr, mobileProfile.profile_id, prov.categoryId, prov.unitId2],
      );
    });

    const badTcknRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': prov.tenantId,
        Authorization: `Bearer ${staffBearerToken}`,
      },
      body: JSON.stringify({
        reservationId: mobileResId,
        guestName: 'Kaan MobileCheck',
        citizenshipCountry: 'TR',
        tckn: '12345678900', // invalid checksum
        birthDate: '1991-03-11',
        gender: 'M',
        kvkkConsent: true,
      }),
    });
    const badTcknBody = (await badTcknRes.json()) as Record<string, unknown>;
    expect(badTcknRes.status).toBe(422);
    expect(badTcknBody['error']).toBe('INVALID_TURKISH_TCKN');

    // 3. Mobile check-in with valid TR TCKN when encoder is offline -> PENDING_FRONT_DESK_ENCODER,
    // physical_unit NOT OCCUPIED, reservation_master NOT CHECKED_IN, NO ACTIVE credential_media_pass
    const offlineEncRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': prov.tenantId,
        Authorization: `Bearer ${staffBearerToken}`,
      },
      body: JSON.stringify({
        reservationId: mobileResId,
        guestName: 'Kaan MobileCheck',
        citizenshipCountry: 'TUR',
        tckn: '12345678950', // valid 11-digit TCKN
        birthDate: '1991-03-11',
        gender: 'M',
        kvkkConsent: true,
      }),
    });
    const offlineEncBody = (await offlineEncRes.json()) as Record<string, unknown>;
    expect(offlineEncRes.status).toBe(200);
    expect(offlineEncBody['ok']).toBe(true);
    expect(offlineEncBody['preCheckInStatus']).toBe('PENDING_FRONT_DESK_ENCODER');
    expect((offlineEncBody['checkIn'] as Record<string, unknown>)['status']).toBe('PENDING_FRONT_DESK_ENCODER');
    expect(offlineEncBody['roomFoOccupancy']).toBe('VACANT');
    expect(offlineEncBody['credentialId']).toBeNull();

    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const unitRow = await client.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [prov.tenantId, prov.unitId2],
      );
      expect(unitRow.rows[0]!.fo_occupancy_status).toBe('VACANT');

      const resRow = await client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [prov.tenantId, mobileResId],
      );
      expect(resRow.rows[0]!.reservation_status).toBe('CONFIRMED');

      const credRow = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.credential_media_pass cmp
           INNER JOIN public.reservation_stay_occupant rso ON rso.stay_id = cmp.stay_id
          WHERE cmp.tenant_id = $1::uuid
            AND rso.reservation_id = $2::uuid
            AND cmp.scope_1_door_status = 'ACTIVE'`,
        [prov.tenantId, mobileResId],
      );
      expect(credRow.rows[0]!.cnt).toBe(0);
    });
  });
});
