import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import { createGuestOwnerSuperAppServer } from '../guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractCookieValue(setCookieHeader: string | null, name: string): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(new RegExp(`(?:^|,\\s*)${name}=([^;\\s]+)`));
  return match?.[1] ? `${name}=${match[1]}` : '';
}

describe('Wave-2 Sprint 03 — SuperApp EFT Fraud Closure, Multi-Window Checkout, Pre-Arrival Gate, Aidat Mahsup & KMK Proxy PG Cap (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 10 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `w2s03_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const agencyCariId = crypto.randomUUID();

  // Units:
  // 301: EFT_IBAN_REF fraud test (450.00 TRY)
  // 302: Multi-window W1 AGENCY (5,000.00 TRY) + W2 GUEST_EXTRAS (400.00 TRY)
  // 303: Pre-arrival mobile check-in (arrival 2026-12-08 > businessDate 2026-12-05, VACANT/INSPECTED)
  // 304: Same-day mobile check-in with companion (arrival 2026-12-05, VACANT/INSPECTED)
  // 305: Timeshare owner unit for Aidat Mahsup & Assembly Voting
  const unit301Id = crypto.randomUUID();
  const unit302Id = crypto.randomUUID();
  const unit303Id = crypto.randomUUID();
  const unit304Id = crypto.randomUUID();
  const unit305Id = crypto.randomUUID();

  const profile301Id = crypto.randomUUID();
  const profile302Id = crypto.randomUUID();
  const profile303Id = crypto.randomUUID();
  const profile304Id = crypto.randomUUID();

  const res301Id = crypto.randomUUID();
  const res302Id = crypto.randomUUID();
  const res303Id = crypto.randomUUID();
  const res304Id = crypto.randomUUID();

  const pnr301 = `W23A${suf}`;
  const pnr302 = `W23B${suf}`;
  const pnr303 = `W23C${suf}`;
  const pnr304 = `W23D${suf}`;

  const w302AgencyId = crypto.randomUUID();
  const w302GuestId = crypto.randomUUID();

  // Timeshare owners (6 distinct owners + 1 proxy holder)
  const ownerIds = Array.from({ length: 6 }, () => crypto.randomUUID());
  const contractIds = Array.from({ length: 6 }, () => crypto.randomUUID());
  const proxyHolderProfileId = crypto.randomUUID();

  const sessionHmacSecret = `w2s03-session-secret-${suf}`;
  const webhookHmacSecret = `w2s03-webhook-secret-${suf}`;

  const staffCookie = mintSignedSessionToken(
    {
      actorId: crypto.randomUUID(),
      tenantUuid,
      tenantId: tenantKey,
      roleCode: 'D01_GENERAL_MANAGER',
      allowedVknIds: [vknId],
      sgkVerified: true,
      stationId: 'W2S03-STATION',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    sessionHmacSecret,
  );

  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer>;
  let superAppBaseUrl = '';

  const listenServer = async (srv: http.Server): Promise<string> =>
    new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address() as AddressInfo;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

  async function guestLogin(baseUrl: string, pnr: string, lastName: string): Promise<string> {
    const res = await fetch(`${baseUrl}/api/superapp/auth/guest-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pnr, lastName }),
    });
    expect(res.status).toBe(200);
    const cookie = extractCookieValue(res.headers.get('set-cookie'), 'panoptesh_guest_session');
    expect(cookie).toContain('panoptesh_guest_session=');
    return cookie;
  }

  beforeAll(async () => {
    process.env['PANOPTES_SESSION_SECRET'] = sessionHmacSecret;

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `W23_${suf}`, `Wave2 Sprint03 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'CARD_3DS', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'APPLE_PAY', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE),
                ($1::uuid, 'EFT_IBAN', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave2 Sprint03 Thermal AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantUuid, `73${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ROOM_FNB', 10.00, '2024-01-01'::date),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2024-01-01'::date)`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing W23', 'HOTEL_WING', 'EGM')`,
        [blockId, tenantUuid, `BW23_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Deluxe W23', 2, 2)`,
        [categoryId, tenantUuid, `CW23_${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account (
           cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency, city_ledger_credit_limit
         ) VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', $3, $4, 'Anatolia Tour Operator AS', 'TRY', 500000.00)`,
        [agencyCariId, tenantUuid, `AG_${suf.slice(0, 6)}`, `61${String(Date.now()).slice(-8)}`],
      );

      for (const [uId, uNo, foStatus, hkCond] of [
        [unit301Id, '301', 'OCCUPIED', 'INSPECTED'],
        [unit302Id, '302', 'OCCUPIED', 'INSPECTED'],
        [unit303Id, '303', 'VACANT', 'INSPECTED'],
        [unit304Id, '304', 'VACANT', 'INSPECTED'],
        [unit305Id, '305', 'VACANT', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 3, 'SEC-3', $6::uuid, $7, $8)`,
          [uId, tenantUuid, vknId, uNo, blockId, categoryId, foStatus, hkCond],
        );
      }

      for (const [pId, fName, lName, doc, gender] of [
        [profile301Id, 'Selin', 'Kaya', '10000000146', 'F'],
        [profile302Id, 'Emre', 'Demir', '10000000146', 'M'],
        [profile303Id, 'Deniz', 'Yilmaz', '10000000146', 'F'],
        [profile304Id, 'Caner', 'Arslan', '10000000146', 'M'],
        [proxyHolderProfileId, 'Avukat', 'Vekil', '10000000146', 'M'],
      ] as const) {
        await client.query(
          `INSERT INTO public.golden_profile
             (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
           VALUES ($1::uuid, $2::uuid, 'TCKK', $3, 'TR', $4, $5, '1990-05-10'::date, $6)`,
          [pId, tenantUuid, doc, fName, lName, gender],
        );
      }

      // Reservations
      for (const [rId, pnr, pId, uId, arr, dep, st] of [
        [res301Id, pnr301, profile301Id, unit301Id, '2026-12-03', '2026-12-05', 'CHECKED_IN'],
        [res302Id, pnr302, profile302Id, unit302Id, '2026-12-03', '2026-12-05', 'CHECKED_IN'],
        [res303Id, pnr303, profile303Id, unit303Id, '2026-12-08', '2026-12-12', 'CONFIRMED'], // 3 days in future!
        [res304Id, pnr304, profile304Id, unit304Id, '2026-12-05', '2026-12-08', 'CONFIRMED'], // Today!
      ] as const) {
        await client.query(
          `INSERT INTO public.reservation_master
             (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
              channel_source_code, arrival_date, departure_date, reservation_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, $8::date, $9)`,
          [rId, tenantUuid, pnr, pId, categoryId, uId, arr, dep, st],
        );
      }

      // Folio windows & stay for res301 (Guest Primary W1)
      const w301Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PRIMARY', $4::uuid, $5::uuid, 'OPEN')`,
        [w301Id, tenantUuid, res301Id, vknId, profile301Id],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant
           (stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
            reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
            completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-12-03', '2026-12-05',
                 $5::uuid, $6::uuid, '2026-12-03', '2026-12-05',
                 360, $7::uuid, 'PENDING_KBS_DISPATCH', 'IN_HOUSE', $8::date)`,
        [crypto.randomUUID(), tenantUuid, vknId, unit301Id, res301Id, profile301Id, w301Id, businessDate],
      );

      // Folio windows for res302: W1 AGENCY (payer_cari_id set) + W2 GUEST_EXTRAS
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_cari_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'AGENCY', $4::uuid, $5::uuid, 'OPEN')`,
        [w302AgencyId, tenantUuid, res302Id, vknId, agencyCariId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2, 'GUEST_EXTRAS', $4::uuid, $5::uuid, 'OPEN')`,
        [w302GuestId, tenantUuid, res302Id, vknId, profile302Id],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant
           (stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
            reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
            completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-12-03', '2026-12-05',
                 $5::uuid, $6::uuid, '2026-12-03', '2026-12-05',
                 360, $7::uuid, 'PENDING_KBS_DISPATCH', 'IN_HOUSE', $8::date)`,
        [crypto.randomUUID(), tenantUuid, vknId, unit302Id, res302Id, profile302Id, w302GuestId, businessDate],
      );

      // Seed 6 timeshare owners + contracts for Mahsup & Assembly Proxy Cap tests
      for (let i = 0; i < 6; i++) {
        await client.query(
          `INSERT INTO public.golden_profile
             (profile_id, tenant_id, first_name, last_name, citizenship_country, email_address)
           VALUES ($1::uuid, $2::uuid, $3, $4, 'TR', $5)`,
          [ownerIds[i], tenantUuid, `Owner${i + 1}`, `Deed${suf.slice(0, 4)}`, `owner${i + 1}_${suf}@panoptes.test`],
        );
        await client.query(
          `INSERT INTO public.timeshare_deed_contract (
             ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
             unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
             tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id,
             total_contract_price, signed_at, handwritten_ack_verified, cooling_off_ends_at, contract_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
             $5::uuid, $6, 15, 1, 1,
             1, 100, $7::uuid,
             450000.00, '2026-01-10T10:00:00Z', true, '2026-01-24T10:00:00Z', 'ACTIVE_DEEDED'
           )`,
          [contractIds[i], tenantUuid, vknId, `DVR-W23-${i + 1}-${suf}`, unit305Id, i + 1, ownerIds[i]],
        );
      }

      // Seed ONE UNSETTLED rental_pool_consignment_payout for owner 0 (gross 2000.00, mgmt 800.00, net_distributable 1200.00)
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout (
           tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime,
           gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
           operator_mgmt_share_try, net_distributable_try, aidat_mahsup_offset_try,
           gvk_stopaj_rate_pct, gvk_stopaj_amount_try, kdv2_reverse_charge_try,
           net_bank_payout_try, mahsup_settlement_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 2026,
           true, 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY',
           2000.00, 0.00, 0.00,
           800.00, 1200.00, 0.00,
           20.00, 0.00, 0.00,
           0.00, 'UNSETTLED'
         )`,
        [tenantUuid, contractIds[0], ownerIds[0]],
      );
    });

    // Post real folio charges via CoreFolioAndNightAuditRepository
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res301Id,
      windowNumber: 1,
      trxCode: 'ROOM_NIGHT',
      grossAmountTry: '450.00',
      description: 'Thermal Suite Room Charge (EFT Test)',
    });
    // res302: W1 AGENCY = 5,000.00 TRY, W2 GUEST_EXTRAS = 400.00 TRY
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res302Id,
      windowNumber: 1,
      trxCode: 'ROOM_NIGHT',
      grossAmountTry: '5000.00',
      description: 'Agency Package Room Allocation (W1)',
    });
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res302Id,
      windowNumber: 2,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: '400.00',
      description: 'Guest Personal Thermal Extras (W2)',
    });

    // Accrue unpaid Aidat for owner 0 (600.00 TRY, due 2026-10-06 -> 60 days overdue on 2026-12-05 -> 60.00 TRY delay comp)
    // Note: runMonthlyAidatAccrualBatch splits across active contracts, so insert a clean accrual for contractIds[0] directly
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const budgetId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project (
           budget_project_id, tenant_id, hoa_vkn_id, fiscal_year,
           equal_share_pool_try, arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 2026,
           300000.00, 300000.00, '2026-01-01'::date, '2026-01-08'::date, 'FINALIZED_ACTIVE'
         )`,
        [budgetId, tenantUuid, vknId],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           tenant_id, seller_vkn_id, budget_project_id, ts_contract_id,
           due_date, billing_year_month, principal_amount_try, paid_principal_try,
           simple_delay_comp_try, paid_delay_comp_try, accrual_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           '2026-10-06'::date, '2026-10', 600.00, 0.00,
           0.00, 0.00, 'OPEN'
         )`,
        [tenantUuid, vknId, budgetId, contractIds[0]],
      );
    });

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantKey,
      pgDriver: driver,
      requireAuth: true,
      sessionHmacSecret,
      bridgeHmacSecret: webhookHmacSecret,
      paymentWebhookSecret: webhookHmacSecret,
    });
    superAppBaseUrl = await listenServer(superAppServer);
  }, 30_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => superAppServer?.close(() => resolve()));
    await driver.close();
  }, 20_000);

  it('1. W2-3.1a: Unverified EFT_IBAN_REF returns 202 PENDING_BANK_VERIFICATION (no checkout/settlement), then settles with e_document_invoice + cashier_shift_session after HMAC bank webhook', async () => {
    const cookie301 = await guestLogin(superAppBaseUrl, pnr301, 'Kaya');

    // Attempt free-stay fraud with unverified EFT string
    const unverifiedRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie301 },
      body: JSON.stringify({
        paymentMethod: 'EFT_IBAN_REF',
        ibanReference: 'TR1234567890',
      }),
    });
    expect(unverifiedRes.status).toBe(202);
    const unverifiedJson = (await unverifiedRes.json()) as {
      ok: boolean;
      status: string;
      checkoutCompleted: boolean;
      reservationStatus: string;
      paymentIntentId: string;
      webhookStatus: string;
      frontDeskTicketId: string;
      folioBalanceTry: string;
    };
    expect(unverifiedJson.ok).toBe(true);
    expect(unverifiedJson.status).toBe('PENDING_BANK_VERIFICATION');
    expect(unverifiedJson.checkoutCompleted).toBe(false);
    expect(unverifiedJson.reservationStatus).toBe('CHECKED_IN');
    expect(unverifiedJson.webhookStatus).toBe('PENDING_VERIFICATION');
    expect(unverifiedJson.folioBalanceTry).toBe('450.00');
    expect(unverifiedJson.paymentIntentId).toBeTruthy();
    expect(unverifiedJson.frontDeskTicketId).toBeTruthy();

    // Verify PostgreSQL state: reservation STILL CHECKED_IN, balance STILL 450.00, pending intent & Front Desk ticket exist
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res301Id)).toBe('450.00');
    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const rm = await tx.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [res301Id],
      );
      expect(rm.rows[0]?.reservation_status).toBe('CHECKED_IN');

      const intent = await tx.query<{ webhook_status: string }>(
        `SELECT webhook_status FROM public.pay_by_link_intent WHERE payment_intent_id = $1::uuid`,
        [unverifiedJson.paymentIntentId],
      );
      expect(intent.rows[0]?.webhook_status).toBe('PENDING_VERIFICATION');

      const inv = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.e_document_invoice WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      expect(inv.rows[0]?.cnt).toBe(0);
    });

    // Now verify via HMAC-SHA256 bank webhook -> BANK_CONFIRMED
    const bankRef = 'FAST-DEKONT-20261205-001';
    const sig = crypto
      .createHmac('sha256', webhookHmacSecret)
      .update(`${unverifiedJson.paymentIntentId}:BANK_CONFIRMED:${bankRef}`)
      .digest('hex');
    const hookRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-payment-webhook-signature': sig,
      },
      body: JSON.stringify({
        paymentIntentId: unverifiedJson.paymentIntentId,
        status: 'BANK_CONFIRMED',
        bankRrnAuthCode: bankRef,
      }),
    });
    expect(hookRes.status).toBe(200);

    // Retry Express Checkout now that bank webhook verified the EFT intent -> 200 CHECKED_OUT + e_document_invoice + cashier_shift_session
    const coRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie301 },
      body: JSON.stringify({
        paymentMethod: 'EFT_IBAN_REF',
        ibanReference: 'TR1234567890',
      }),
    });
    const coJson = (await coRes.json()) as {
      ok: boolean;
      status: string;
      settledAmountTry: string;
      remainingFolioBalanceTry: string;
      eDocumentInvoiceId: string;
      cashierShiftSessionId: string;
      gibOutboxId: string;
    };
    expect(coRes.status, JSON.stringify(coJson)).toBe(200);
    expect(coJson.status).toBe('CHECKED_OUT_EXPRESS');
    expect(coJson.settledAmountTry).toBe('450.00');
    expect(coJson.remainingFolioBalanceTry).toBe('0.00');
    expect(coJson.eDocumentInvoiceId).toBeTruthy();
    expect(coJson.cashierShiftSessionId).toBeTruthy();

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const rm = await tx.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [res301Id],
      );
      expect(rm.rows[0]?.reservation_status).toBe('CHECKED_OUT');

      const inv = await tx.query<{ invoice_id: string; document_type: string }>(
        `SELECT invoice_id::text, document_type FROM public.e_document_invoice WHERE invoice_id = $1::uuid`,
        [coJson.eDocumentInvoiceId],
      );
      expect(inv.rows[0]?.document_type).toBe('E_ARSIV_INVOICE');

      const outbox = await tx.query<{ inv_id: string }>(
        `SELECT payload_jsonb->>'invoiceId' AS inv_id
           FROM public.integration_transactional_outbox
          WHERE outbox_id = $1::uuid AND target_system = 'LOGO_SALES_INVOICE'`,
        [coJson.gibOutboxId],
      );
      expect(outbox.rows[0]?.inv_id).toBe(coJson.eDocumentInvoiceId);

      const shift = await tx.query<{ system_expected_card: string }>(
        `SELECT system_expected_card::text FROM public.cashier_shift_session WHERE shift_session_id = $1::uuid`,
        [coJson.cashierShiftSessionId],
      );
      expect(shift.rows[0]?.system_expected_card).toBe('450.00');
    });
  });

  it('2. W2-3.1b: Multi-Window Reservation (W1 AGENCY 5,000 TRY + W2 GUEST 400 TRY) settles ONLY W2 (400 TRY), leaving W1 agency balance untouched', async () => {
    const cookie302 = await guestLogin(superAppBaseUrl, pnr302, 'Demir');

    // Create & verify a payment intent for ONLY the 400.00 TRY guest-payable W2 balance
    const intentRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie302 },
      body: JSON.stringify({
        paymentMethod: '3DS_CREDIT_CARD',
        amountTry: '400.00',
      }),
    });
    expect(intentRes.status).toBe(201);
    const intentJson = (await intentRes.json()) as {
      paymentIntent: { payment_intent_id: string };
    };
    const intentId = intentJson.paymentIntent.payment_intent_id;

    const authCode = 'VPOS-W2-400';
    const sig = crypto
      .createHmac('sha256', webhookHmacSecret)
      .update(`${intentId}:AUTHORIZED:${authCode}`)
      .digest('hex');
    const hookRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-payment-webhook-signature': sig },
      body: JSON.stringify({ paymentIntentId: intentId, status: 'AUTHORIZED', bankRrnAuthCode: authCode }),
    });
    expect(hookRes.status).toBe(200);

    // Express checkout MUST settle ONLY W2 (400.00 TRY) and leave W1 AGENCY (5,000.00 TRY) open & untouched!
    const coRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie302 },
      body: JSON.stringify({
        paymentMethod: '3DS_CREDIT_CARD',
        paymentIntentId: intentId,
        expectedAmountTry: '400.00',
      }),
    });
    const coJson = (await coRes.json()) as {
      ok: boolean;
      settledAmountTry: string;
      settledWindowIds: string[];
      untouchedNonGuestWindowIds: string[];
      eDocumentInvoiceId: string;
    };
    expect(coRes.status, JSON.stringify(coJson)).toBe(200);
    expect(coJson.settledAmountTry).toBe('400.00');
    expect(coJson.settledWindowIds).toEqual([w302GuestId]);
    expect(coJson.untouchedNonGuestWindowIds).toEqual([w302AgencyId]);

    // Verify in PostgreSQL: W2 balance = 0.00 & CLOSED & linked to e_document_invoice; W1 balance = 5000.00 & OPEN & uninvoiced!
    expect(await folioRepo.getFolioWindowBalanceTry(tenantKey, w302GuestId)).toBe('0.00');
    expect(await folioRepo.getFolioWindowBalanceTry(tenantKey, w302AgencyId)).toBe('5000.00');

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const wins = await tx.query<{
        folio_window_id: string;
        window_status: string;
        e_document_invoice_id: string | null;
      }>(
        `SELECT folio_window_id::text, window_status, e_document_invoice_id::text
           FROM public.folio_window
          WHERE reservation_id = $1::uuid
          ORDER BY window_number ASC`,
        [res302Id],
      );
      const w1 = wins.rows.find((w) => w.folio_window_id === w302AgencyId)!;
      const w2 = wins.rows.find((w) => w.folio_window_id === w302GuestId)!;
      expect(w1.window_status).toBe('OPEN');
      expect(w1.e_document_invoice_id).toBeNull();
      expect(w2.window_status).toBe('CLOSED');
      expect(w2.e_document_invoice_id).toBe(coJson.eDocumentInvoiceId);
    });
  });

  it('3. W2-3.2: Mobile Check-In blocks early arrival (businessDate < arrivalDate -> PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE, no CHECKED_IN/door key) and persists companions on arrival', async () => {
    // 3a. Pre-arrival (2026-12-05 < 2026-12-08) even though room 303 is VACANT/INSPECTED
    const cookie303 = await guestLogin(superAppBaseUrl, pnr303, 'Yilmaz');
    const preRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie303 },
      body: JSON.stringify({
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1991-04-12',
        gender: 'F',
        kvkkConsentAccepted: true,
        companions: [
          {
            firstName: 'Leyla',
            lastName: 'Yilmaz',
            tcknOrPassport: 'P98765432',
            citizenshipCountry: 'DE',
            birthDate: '1993-08-22',
            gender: 'F',
          },
        ],
      }),
    });
    expect(preRes.status).toBe(200);
    const preJson = (await preRes.json()) as {
      ok: boolean;
      preCheckInStatus: string;
      roomReady: boolean;
      credentialId: string | null;
      companionsPersistedCount: number;
    };
    expect(preJson.ok).toBe(true);
    expect(preJson.preCheckInStatus).toBe('PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE');
    expect(preJson.roomReady).toBe(false);
    expect(preJson.credentialId).toBeNull();
    expect(preJson.companionsPersistedCount).toBe(1);

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const rm = await tx.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [res303Id],
      );
      expect(rm.rows[0]?.reservation_status).toBe('CONFIRMED'); // NOT CHECKED_IN!

      const pu = await tx.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit WHERE unit_id = $1::uuid`,
        [unit303Id],
      );
      expect(pu.rows[0]?.fo_occupancy_status).toBe('VACANT');

      const keys = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.credential_media_pass cmp
           JOIN public.reservation_stay_occupant rso ON rso.stay_id = cmp.stay_id
          WHERE rso.reservation_id = $1::uuid AND cmp.scope_1_door_status = 'ACTIVE'`,
        [res303Id],
      );
      expect(keys.rows[0]?.cnt).toBe(0);

      const occs = await tx.query<{ pre_checkin_status: string }>(
        `SELECT pre_checkin_status FROM public.reservation_stay_occupant WHERE reservation_id = $1::uuid`,
        [res303Id],
      );
      expect(occs.rows.length).toBe(2); // Primary + companion saved
      expect(occs.rows.every((o) => o.pre_checkin_status === 'PRE_CHECKED_IN_AWAITING_ARRIVAL_DATE')).toBe(true);
    });

    // 3b. Same-day arrival (2026-12-05 === 2026-12-05) with companion -> CHECKED_IN + KBS_EGM outbox for both
    const cookie304 = await guestLogin(superAppBaseUrl, pnr304, 'Arslan');
    const arrRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie304 },
      body: JSON.stringify({
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1989-02-18',
        gender: 'M',
        kvkkConsentAccepted: true,
        companions: [
          {
            firstName: 'Ege',
            lastName: 'Arslan',
            tcknOrPassport: 'U12345678',
            citizenshipCountry: 'TR',
            birthDate: '1992-11-03',
            gender: 'M',
          },
        ],
      }),
    });
    expect(arrRes.status).toBe(200);
    const arrJson = (await arrRes.json()) as {
      ok: boolean;
      preCheckInStatus: string;
      companionsPersistedCount: number;
      credentialId: string;
    };
    expect(arrJson.preCheckInStatus).toBe('CHECKED_IN');
    expect(arrJson.companionsPersistedCount).toBe(1);
    expect(arrJson.credentialId).toBeTruthy();

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const kbs = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'KBS_EGM' AND (payload_jsonb->>'reservationId') = $2`,
        [tenantUuid, res304Id],
      );
      expect(kbs.rows[0]?.cnt).toBe(2); // Primary + companion both queued for KBS 1774!
    });
  });

  it('4. W2-3.3a: POST /api/superapp/aidat-mahsup settles existing unpaid accruals once via TimeshareHoaRepository.executeRentalPoolMahsup with balanced GL (idempotent on replay, zero double-count)', async () => {
    // 1st call: settles UNSETTLED payout (net_dist 1200, stopaj 240, afterStopaj 960) against unpaid aidat (600 principal + 60 delay = 660) -> netBankPayout = 300
    const firstRes = await fetch(`${superAppBaseUrl}/api/superapp/aidat-mahsup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        ownerId: ownerIds[0],
        contractId: contractIds[0],
      }),
    });
    const firstJson = (await firstRes.json()) as {
      ok: boolean;
      alreadySettled: boolean;
      journalBatchId: string;
      remainingAidatDueTry: string;
      statement: {
        grossRentalShareTry: string;
        stopajWithholding20PctTry: string;
        aidatOffsetTry: string;
        netPayoutTry: string;
      };
    };
    expect(firstRes.status, JSON.stringify(firstJson)).toBe(200);
    expect(firstJson.ok).toBe(true);
    expect(firstJson.alreadySettled).toBe(false);
    expect(firstJson.statement.grossRentalShareTry).toBe('2000.00');
    expect(firstJson.statement.stopajWithholding20PctTry).toBe('240.00');
    expect(firstJson.statement.aidatOffsetTry).toBe('660.00');
    expect(firstJson.statement.netPayoutTry).toBe('300.00');
    expect(firstJson.remainingAidatDueTry).toBe('0.00');
    expect(firstJson.journalBatchId).toBeTruthy();

    // Verify PG: NO new accrual row inserted (count === 1), existing row is SETTLED, balanced hoa_gl_journal_entry exists!
    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const acc = await tx.query<{
        paid_principal_try: string;
        paid_delay_comp_try: string;
        accrual_status: string;
      }>(
        `SELECT paid_principal_try::text, paid_delay_comp_try::text, accrual_status
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, contractIds[0]],
      );
      expect(acc.rows.length).toBe(1);
      expect(acc.rows[0]?.paid_principal_try).toBe('600.00');
      expect(acc.rows[0]?.paid_delay_comp_try).toBe('60.00');
      expect(acc.rows[0]?.accrual_status).toBe('SETTLED');

      const gl = await tx.query<{ sum_d: string; sum_c: string; cnt: number }>(
        `SELECT SUM(debit_amount_try)::text AS sum_d, SUM(credit_amount_try)::text AS sum_c, COUNT(*)::int AS cnt
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
        [tenantUuid, firstJson.journalBatchId],
      );
      expect(gl.rows[0]?.cnt).toBeGreaterThanOrEqual(2);
      expect(gl.rows[0]?.sum_d).toBe('660.00');
      expect(gl.rows[0]?.sum_c).toBe('660.00');
    });

    // 2nd call (replay): MUST be idempotent (alreadySettled = true, zero double-count, zero new GL!)
    const replayRes = await fetch(`${superAppBaseUrl}/api/superapp/aidat-mahsup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        ownerId: ownerIds[0],
        contractId: contractIds[0],
      }),
    });
    expect(replayRes.status).toBe(200);
    const replayJson = (await replayRes.json()) as {
      ok: boolean;
      alreadySettled: boolean;
      journalBatchId: string | null;
      statement: { aidatOffsetTry: string; netPayoutTry: string };
    };
    expect(replayJson.alreadySettled).toBe(true);
    expect(replayJson.journalBatchId).toBeNull();
    expect(replayJson.statement.aidatOffsetTry).toBe('0.00');
    expect(replayJson.statement.netPayoutTry).toBe('0.00');
  });

  it('5. W2-3.3b: POST /api/superapp/assembly-vote persists proxy_holder_profile_id in PG & rejects 6th proxy on 100-unit resort purely from live PG counts EVEN AFTER SERVER RESTART', async () => {
    const assemblySessionId = `GA-2026-W23-${suf}`;

    // Cast 5 proxy votes for owners 0..4 through proxyHolderProfileId (5% of 100 units = max 5 allowed)
    for (let i = 0; i < 5; i++) {
      const res = await fetch(`${superAppBaseUrl}/api/superapp/assembly-vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({
          resolutionId: assemblySessionId,
          assemblySessionId,
          voterOwnerId: ownerIds[i],
          contractId: contractIds[i],
          vote: 'KABUL',
          proxyRepresentativeId: proxyHolderProfileId,
          totalResortOwners: 100,
        }),
      });
      const j = (await res.json()) as { ok: boolean; proxyHolderProfileId: string };
      expect(res.status, JSON.stringify(j)).toBe(200);
      expect(j.proxyHolderProfileId).toBe(proxyHolderProfileId);
    }

    // Verify all 5 rows persisted proxy_holder_profile_id in PostgreSQL
    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const cntRes = await tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.hoa_general_assembly_proxy_vote
          WHERE tenant_id = $1::uuid
            AND assembly_session_id = $2
            AND proxy_holder_profile_id = $3::uuid`,
        [tenantUuid, assemblySessionId, proxyHolderProfileId],
      );
      expect(cntRes.rows[0]?.cnt).toBe(5);
    });

    // Simulate full server restart with fresh instance (zero RAM ballots!)
    const restartedServer = createGuestOwnerSuperAppServer({
      tenantId: tenantKey,
      pgDriver: driver,
      requireAuth: true,
      sessionHmacSecret,
      bridgeHmacSecret: webhookHmacSecret,
      paymentWebhookSecret: webhookHmacSecret,
    });
    const restartedUrl = await listenServer(restartedServer);
    try {
      // 6th owner attempts to vote via same proxyHolderProfileId -> MUST be rejected with 400 KMK_ART_31_PROXY_CAP_EXCEEDED from live PG!
      const sixthRes = await fetch(`${restartedUrl}/api/superapp/assembly-vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({
          resolutionId: assemblySessionId,
          assemblySessionId,
          voterOwnerId: ownerIds[5],
          contractId: contractIds[5],
          vote: 'KABUL',
          proxyRepresentativeId: proxyHolderProfileId,
          totalResortOwners: 100,
        }),
      });
      expect(sixthRes.status).toBe(400);
      const sixthJson = (await sixthRes.json()) as { ok: boolean; error: string };
      expect(sixthJson.ok).toBe(false);
      expect(sixthJson.error).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');
    } finally {
      await new Promise<void>((resolve) => restartedServer.close(() => resolve()));
    }
  });

  it('6. W2-3.3c: Owner Portal SSR renders Direct Aidat Payment & General Assembly Voting UI forms', async () => {
    const htmlRes = await fetch(`${superAppBaseUrl}/owner-portal`, {
      headers: { cookie: staffCookie },
    });
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('data-testid="owner-pay-aidat-form"');
    expect(html).toContain('data-action="superapp-pay-aidat"');
    expect(html).toContain('data-testid="owner-assembly-vote-form"');
    expect(html).toContain('data-action="superapp-assembly-vote"');
    expect(html).toContain('name="proxyRepresentativeId"');
  });
});
