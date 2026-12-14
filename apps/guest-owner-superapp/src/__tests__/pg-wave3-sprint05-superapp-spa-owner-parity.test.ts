import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';
import { createPanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';
import {
  mintSignedTestStaffSession,
} from '../../../../packages/kernel/src/testing/test-auth-helpers.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const SESSION_SECRET = 'wave3-sprint05-test-hmac-secret-32chars!';

async function httpRequest(
  baseUrl: string,
  path: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: unknown;
  } = {},
): Promise<{ status: number; text: string; json: Record<string, unknown> | null; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const bodyStr = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      url,
      {
        method: options.method ?? 'GET',
        headers: {
          ...(bodyStr ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(bodyStr)) } : {}),
          ...(options.headers ?? {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json: Record<string, unknown> | null = null;
          try {
            json = JSON.parse(text) as Record<string, unknown>;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, text, json, headers: res.headers });
        });
      },
    );
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

describe('Wave-3 Sprint 05: SuperApp Thermal Spa/Owner Parity, :4100 Embedded Unification & Vercel 12-Route Smoke (PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let superAppServer: http.Server;
  let superAppUrl: string;
  let portalServer: http.Server;
  let portalUrl: string;
  let staffCookie: string;

  const tenantSlug = `w3s5-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);

  let vknId = '';
  let unitId = '';
  let guestProfileId = '';
  let reservationId = '';
  let pnrCode = '';
  let cabinId = '';
  let serviceId = '';
  let ownerProfileId = '';
  let ownerContractId = '';
  let ownerPayoutId = '';
  let corporateCariId = '';
  let guestWindow1Id = '';
  let corpWindow3Id = '';

  const businessDate = '2026-12-10';
  const arrivalDate = '2026-12-10';
  const tomorrowDate = '2026-12-11';
  const departureDate = '2026-12-13';
  const outsideStayDate = '2026-12-20';

  beforeAll(async () => {
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
    process.env['DATABASE_URL'] = DATABASE_URL;

    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });

    let fixtureStaffUserUuid = '';
    let fixtureProfitCenterUuid = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);
      vknId = baseline.vknUuid;
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;

      await client.query(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = $2::date, timezone = 'Europe/Istanbul'
          WHERE tenant_id = $1::uuid`,
        [tenantUuid, businessDate],
      );

      // Seed dedicated physical unit (cloning category/block from baseline unit to avoid GiST overlap with baseline reservation)
      unitId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, fo_occupancy_status, hk_condition_status
         )
         SELECT $1::uuid, tenant_id, seller_vkn_id, 'W3S5-401', block_id, 4,
                hk_section_code, category_id, 'OCCUPIED', 'CLEAN'
           FROM public.physical_unit
          WHERE tenant_id = $2::uuid AND unit_id = $3::uuid
          LIMIT 1`,
        [unitId, tenantUuid, baseline.unitUuid],
      );

      // Seed guest profile + checked-in reservation
      guestProfileId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country, tckn_or_passport, birth_date, gender, kvkk_consent_accepted
         ) VALUES ($1::uuid, $2::uuid, 'Defne', 'Yilmaz', 'TR', '11111111110', '1990-05-15'::date, 'F', true)`,
        [guestProfileId, tenantUuid],
      );

      reservationId = crypto.randomUUID();
      pnrCode = `PNR-W3S5-${Date.now().toString(36).toUpperCase().slice(-5)}`;
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date, adult_count, child_count,
           reservation_status, hold_generation_token
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           'DIRECT', $6::date, $7::date, 2, 0,
           'CHECKED_IN', $8::uuid
         )`,
        [reservationId, tenantUuid, pnrCode, guestProfileId, unitId, arrivalDate, departureDate, crypto.randomUUID()],
      );

      // Seed guest-payable Window 1 (balance 1500.00 TRY) and corporate Window 3 (payer_cari_id != NULL, balance 4000.00 TRY)
      corporateCariId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.b2b_cari_account (
           cari_id, tenant_id, account_type, logo_arp_code, legal_title, contract_currency, city_ledger_credit_limit, is_active
         ) VALUES ($1::uuid, $2::uuid, 'CORPORATE', '120.02.W3S5', 'Anatolia Corp B2B', 'TRY', 500000.00, true)`,
        [corporateCariId, tenantUuid],
      );

      guestWindow1Id = crypto.randomUUID();
      corpWindow3Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, payer_cari_id, window_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_MAIN', $4::uuid, $5::uuid, NULL, 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, 3, 'CORPORATE_B2B', $4::uuid, NULL, $7::uuid, 'OPEN')`,
        [guestWindow1Id, tenantUuid, reservationId, vknId, guestProfileId, corpWindow3Id, corporateCariId],
      );

      const batch1 = crypto.randomUUID();
      const batch2 = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id, business_date, entry_direction,
           trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
           konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try, fx_currency_code, fx_amount,
           debit_amount_try, credit_amount_try, amount_net_try, is_revenue, transaction_group, journal_batch_id, description
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 'D', 'ROOM_CHG', 'ROOMS', '120.01.001', 1363.64, 10.00, 136.36, 0, 0, 1500.00, 'TRY', 1500.00, 1500.00, 0.00, 1363.64, true, 'ROOMS', $7::uuid, 'Room Night W1'),
           ($8::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 'C', 'ROOM_REV', 'ROOMS', '600.01.001', 1363.64, 10.00, 136.36, 0, 0, 1500.00, 'TRY', 1500.00, 0.00, 1500.00, 1363.64, false, 'ROOMS', $7::uuid, 'Room Rev W1'),
           ($9::uuid, $2::uuid, $10::uuid, $4::uuid, $5::uuid, $6::date, 'D', 'CORP_CHG', 'ROOMS', '120.01.002', 3636.36, 10.00, 363.64, 0, 0, 4000.00, 'TRY', 4000.00, 4000.00, 0.00, 3636.36, true, 'ROOMS', $11::uuid, 'Corporate Contract W3'),
           ($12::uuid, $2::uuid, $10::uuid, $4::uuid, $5::uuid, $6::date, 'C', 'CORP_REV', 'ROOMS', '600.01.001', 3636.36, 10.00, 363.64, 0, 0, 4000.00, 'TRY', 4000.00, 0.00, 4000.00, 3636.36, false, 'ROOMS', $11::uuid, 'Corporate Rev W3')`,
        [
          crypto.randomUUID(), tenantUuid, guestWindow1Id, vknId, unitId, businessDate, batch1,
          crypto.randomUUID(),
          crypto.randomUUID(), corpWindow3Id, batch2,
          crypto.randomUUID(),
        ],
      );

      // Seed saved card token in pay_by_link_intent for SAVED_VCC_TOKEN selector
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, expires_at, payment_method, intent_type, payment_token_ref, idempotency_key
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           100.00, 'TRY', 1, 'GARANTI_VPOS',
           'SETTLED', NOW() + INTERVAL '30 days', 'SAVED_VCC_TOKEN', '3DS_PAYMENT', 'tok_vcc_saved_9911', $5
         )`,
        [crypto.randomUUID(), tenantUuid, reservationId, crypto.randomUUID(), `idemp-saved-tok-${Date.now()}`],
      );

      // Seed Spa cabin + service (with requires_medical_clearance = true)
      cabinId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.spa_cabin_resource (
           cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'VIP-THERMAL-05', true)`,
        [cabinId, tenantUuid, vknId],
      );
      serviceId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.spa_service_menu_item (
           service_id, tenant_id, profit_center_id, service_code, service_name_tr,
           duration_minutes, turnaround_buffer_mins, required_modality_tag,
           requires_thermal_refill, requires_medical_clearance, sale_price_try
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'VIP-THERMAL-05', 'VIP Private Thermal Family Bath', 90, 25, 'HYDROTHERAPY', true, true, 1250.00)`,
        [serviceId, tenantUuid, baseline.profitCenterUuid],
      );

      // Seed Devremulk Owner + Deed + 2 Aidat rows + 2 Rental Pool Payout rows (for ALL-row Decimal aggregation & Mahsup)
      ownerProfileId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country, tckn_or_passport, kvkk_consent_accepted
         ) VALUES ($1::uuid, $2::uuid, 'Kemal', 'Demir', 'TR', '22222222220', true)`,
        [ownerProfileId, tenantUuid],
      );

      ownerContractId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           signed_at, cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'TS-W3S5-001', 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $4::uuid,
           12, 15, 1, 24, 1, 1, $5::uuid, 450000.00,
           NOW() - INTERVAL '60 days', NOW() - INTERVAL '46 days', 'VERIFIED_OFFICIAL'
         )`,
        [ownerContractId, tenantUuid, vknId, unitId, ownerProfileId],
      );

      // Seed HOA Annual Budget Project + Two Aidat accruals: 1200.10 + 800.20 = 2000.30 TRY total
      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project (
           budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
           arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 500000.00, 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '23 days', 'FINALIZED')`,
        [budgetProjectId, tenantUuid, vknId],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual (
           aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
           principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-01-15', 1200.10, 0.00, 0.00, '2026-01', 'OPEN'),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-02-15', 800.20, 0.00, 0.00, '2026-02', 'OPEN')`,
        [crypto.randomUUID(), tenantUuid, vknId, budgetProjectId, ownerContractId, crypto.randomUUID()],
      );

      // Two Rental Pool Payout rows: 10000.10 + 15000.25 = 25000.35 TRY gross; 5600.06 + 8400.14 = 14000.20 TRY net
      ownerPayoutId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout (
           payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
           tri_party_mandate_signed, payout_tax_regime, gross_room_revenue_try,
           ota_agency_comm_try, hk_turnover_fee_try, operator_mgmt_share_try,
           net_distributable_try, aidat_mahsup_offset_try, gvk_stopaj_rate_pct,
           gvk_stopaj_amount_try, kdv2_reverse_charge_try, net_bank_payout_try, mahsup_settlement_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 2026, true, 'GVK_94_INDIVIDUAL_20_STOPAJ', 10000.10, 0.00, 0.00, 3000.03, 7000.07, 0.00, 20.00, 1400.01, 0.00, 5600.06, 'UNSETTLED'),
           ($5::uuid, $2::uuid, $3::uuid, $4::uuid, 2025, true, 'GVK_94_INDIVIDUAL_20_STOPAJ', 15000.25, 0.00, 0.00, 4500.07, 10500.18, 0.00, 20.00, 2100.04, 0.00, 8400.14, 'SETTLED')`,
        [ownerPayoutId, tenantUuid, ownerContractId, ownerProfileId, crypto.randomUUID()],
      );
    });

    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
    });
    await new Promise<void>((resolve) => superAppServer.listen(0, '127.0.0.1', resolve));
    const saAddr = superAppServer.address() as AddressInfo;
    superAppUrl = `http://127.0.0.1:${saAddr.port}`;

    portalServer = createPanopteshPortalServer();
    await new Promise<void>((resolve) => portalServer.listen(0, '127.0.0.1', resolve));
    const pAddr = portalServer.address() as AddressInfo;
    portalUrl = `http://127.0.0.1:${pAddr.port}`;

    const signedStaffTok = mintSignedTestStaffSession(
      {
        roleCode: 'GENERAL_MANAGER',
        staffUserUuid: fixtureStaffUserUuid,
        tenantId: tenantSlug,
        tenantUuid: toDeterministicUuid('tenant', tenantSlug),
      },
      SESSION_SECRET,
    ).replace(/^panoptesh_session=/, '');
    staffCookie = `panoptesh_session=${signedStaffTok}; panoptesh_staff_session=${signedStaffTok}`;
    (globalThis as Record<string, unknown>)['__w3s5PcUuid'] = fixtureProfitCenterUuid;
  });

  afterAll(async () => {
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    }
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer.close(() => resolve()));
    }
    if (driver) {
      await driver.close();
    }
  });

  it('W3-5.1: :4103 /api/superapp/book-thermal-bath enforces spa_health_intake_form clearance (422), stay-window bounds (422), future TRT +03:00 date booking (200), and PG GiST 25-min buffer overlap (409)', async () => {
    const guestToken = mintGuestOrOwnerSubjectToken('guest', reservationId, SESSION_SECRET);
    const headers = {
      'x-guest-stay-token': guestToken,
      'x-tenant-id': tenantSlug,
    };

    // 1. Date outside guest stay [2026-12-10, 2026-12-13] -> 422 BOOKING_DATE_OUTSIDE_STAY_WINDOW
    const outOfStayRes = await httpRequest(superAppUrl, '/api/superapp/book-thermal-bath', {
      method: 'POST',
      headers,
      body: {
        reservationId,
        bathSuiteId: 'VIP-THERMAL-05',
        serviceId,
        bookingDate: outsideStayDate,
        startTime: '14:00',
        durationMinutes: 90,
      },
    });
    expect(outOfStayRes.status).toBe(422);
    expect(outOfStayRes.json?.['error']).toBe('BOOKING_DATE_OUTSIDE_STAY_WINDOW');

    // 2. Future date within stay (tomorrow) WITHOUT spa_health_intake_form -> 422 MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED
    const unClearedRes = await httpRequest(superAppUrl, '/api/superapp/book-thermal-bath', {
      method: 'POST',
      headers,
      body: {
        reservationId,
        bathSuiteId: 'VIP-THERMAL-05',
        serviceId,
        bookingDate: tomorrowDate,
        startTime: '14:00',
        durationMinutes: 90,
      },
    });
    expect(unClearedRes.status).toBe(422);
    expect(unClearedRes.json?.['error']).toBe('MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED');

    // 3. Sign & clear spa_health_intake_form in PostgreSQL
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.spa_health_intake_form (
           intake_id, tenant_id, guest_profile_id, guest_name, contraindication_flags,
           thermal_clearance_status, kvkk_signed, signed_at
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'Defne Yilmaz', 'NONE', 'CLEARED', true, NOW())`,
        [crypto.randomUUID(), tenantUuid, guestProfileId],
      );
    });

    // 4. Book tomorrow 14:00-15:30 TRT (+03:00) -> 200 OK & persisted in PG with exact future date
    const okRes = await httpRequest(superAppUrl, '/api/superapp/book-thermal-bath', {
      method: 'POST',
      headers,
      body: {
        reservationId,
        bathSuiteId: 'VIP-THERMAL-05',
        serviceId,
        bookingDate: tomorrowDate,
        startTime: '14:00',
        durationMinutes: 90,
      },
    });
    expect(okRes.status, `okRes body: ${okRes.text}`).toBe(200);
    expect(okRes.json?.['ok']).toBe(true);
    expect(okRes.json?.['bookingDate']).toBe(tomorrowDate);
    expect(okRes.json?.['chargedTry']).toBe('1250.00');

    // Verify real PG spa_appointment_booking row has appointment_date = tomorrowDate and 14:00+03:00 (= 11:00Z)
    const pgCheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ appointment_date: string; start_utc: string; effective_block_end_ts: string }>(
        `SELECT appointment_date::text,
                to_char(appointment_start_ts AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS start_utc,
                effective_block_end_ts::text
           FROM public.spa_appointment_booking
          WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid`,
        [tenantUuid, String(okRes.json?.['spaBookingId'])],
      ),
    );
    expect(pgCheck.rows[0]?.appointment_date).toBe(tomorrowDate);
    expect(pgCheck.rows[0]?.start_utc).toBe(`${tomorrowDate}T11:00:00Z`);

    // 5. Overlap inside 25-min thermal buffer (15:40 < 15:55 effective_block_end_ts) -> 409 SLOT_ALREADY_BOOKED_GIST_EXCLUSION
    const overlapRes = await httpRequest(superAppUrl, '/api/superapp/book-thermal-bath', {
      method: 'POST',
      headers,
      body: {
        reservationId,
        bathSuiteId: 'VIP-THERMAL-05',
        serviceId,
        bookingDate: tomorrowDate,
        startTime: '15:40',
        durationMinutes: 60,
      },
    });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.json?.['error']).toBe('SLOT_ALREADY_BOOKED_GIST_EXCLUSION');
  });

  it('W3-5.2: SuperApp SSR omits card inputs/saved tokens (D3) and renders exact ALL-row Decimal aggregation for Rental Pool & Aidat', async () => {
    const guestTok = mintGuestOrOwnerSubjectToken('guest', reservationId, SESSION_SECRET);
    const ownerTok = mintGuestOrOwnerSubjectToken('owner', ownerProfileId, SESSION_SECRET);

    const htmlFolio = await httpRequest(superAppUrl, `/folio-checkout?tenantId=${encodeURIComponent(tenantSlug)}`, {
      headers: { cookie: `panoptesh_guest_session=${guestTok}` },
    });
    expect(htmlFolio.status).toBe(200);
    expect(htmlFolio.text).not.toContain('id="express-checkout-saved-token"');
    expect(htmlFolio.text).not.toContain('tok_vcc_saved_9911');
    expect(htmlFolio.text).toContain('Online card payment is not available yet.');

    const htmlOwner = await httpRequest(superAppUrl, `/owner-portal?tenantId=${encodeURIComponent(tenantSlug)}`, {
      headers: { cookie: `panoptesh_owner_session=${ownerTok}` },
    });
    expect(htmlOwner.status).toBe(200);
    // D3: No card inputs or saved-token dropdowns in owner-pay-aidat-form
    expect(htmlOwner.text).not.toContain('id="owner-pay-aidat-card-pan"');
    expect(htmlOwner.text).not.toContain('id="owner-pay-aidat-saved-token"');
    expect(htmlOwner.text).toContain('Online card payment is not available yet.');
    // Exact Decimal sum across BOTH Aidat rows (1200.10 + 800.20 = 2000.30 TRY)
    expect(htmlOwner.text).toContain('2000.30 TRY');
    // Exact Decimal sum across BOTH Rental Pool payout rows (10000.10 + 15000.25 = 25000.35 TRY gross; 5600.06 + 8400.14 = 14000.20 TRY net)
    expect(htmlOwner.text).toContain('25000.35 TRY');
    expect(htmlOwner.text).toContain('14000.20 TRY');
  });

  it('W3-5.3: :4100 embedded /api/superapp/express-checkout (EFT 202 + isGuestPayableWindow + e_document_invoice), /aidat-mahsup, /assembly-vote (DB arsaPayi + 5% PG cap), /pos/fire-course & /kds/bump-ticket hit real PG', async () => {
    const portalHeaders = {
      cookie: staffCookie,
      'x-tenant-id': tenantSlug,
    };

    // 1. Embedded express-checkout with EFT_IBAN_REF -> HTTP 202 PENDING_BANK_VERIFICATION + Finance ticket
    const eftRes = await httpRequest(portalUrl, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId,
        paymentMethod: 'EFT_IBAN_REF',
        ibanReference: 'TR330006100519786457841326',
      },
    });
    expect(eftRes.status, `eftRes body: ${eftRes.text}`).toBe(202);
    expect(eftRes.json?.['status']).toBe('PENDING_BANK_VERIFICATION');
    expect(eftRes.json?.['checkedOut']).toBe(false);
    expect(eftRes.json?.['frontDeskTicketId']).toBeTruthy();

    // 2. Embedded express-checkout with verified CARD intent -> settles guest-payable W1+W2 only, leaves corp W3 untouched, emits e_document_invoice
    const verifiedCheckoutIntentId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, hold_generation_token,
           amount_requested, currency_code, installment_count, vpos_gateway_code,
           webhook_status, bank_rrn_auth_code, expires_at, payment_method, intent_type, payment_token_ref
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid,
           2750.00, 'TRY', 1, 'GARANTI_VPOS',
           'VERIFIED', 'VPOS-CHK-9911', NOW() + INTERVAL '24 hours', '3DS_CREDIT_CARD', '3DS_PAYMENT', 'tok_vcc_saved_9911'
         )`,
        [verifiedCheckoutIntentId, tenantUuid, reservationId, crypto.randomUUID()],
      );
    });
    const cardCheckoutRes = await httpRequest(portalUrl, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        reservationId,
        paymentMethod: 'CREDIT_CARD',
        paymentIntentId: verifiedCheckoutIntentId,
        paymentToken: 'tok_vcc_saved_9911',
      },
    });
    expect(cardCheckoutRes.status, `cardCheckoutRes: ${cardCheckoutRes.text}`).toBe(200);
    expect(cardCheckoutRes.json?.['checkedOut']).toBe(true);
    expect(cardCheckoutRes.json?.['eDocumentInvoiceId']).toBeTruthy();
    expect(cardCheckoutRes.json?.['untouchedNonGuestWindowIds']).toContain(corpWindow3Id);

    // Verify e_document_invoice row exists in PostgreSQL
    const invCheck = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ invoice_id: string; document_type: string }>(
        `SELECT invoice_id::text, document_type FROM public.e_document_invoice
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [tenantUuid, String(cardCheckoutRes.json?.['eDocumentInvoiceId'])],
      ),
    );
    expect(invCheck.rows[0]?.document_type).toBe('E_ARSIV');

    // 3. Embedded /api/superapp/aidat-mahsup -> executes TimeshareHoaRepository.executeRentalPoolMahsup in PG
    const mahsupRes = await httpRequest(portalUrl, '/api/superapp/aidat-mahsup', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        tsContractId: ownerContractId,
        payoutId: ownerPayoutId,
      },
    });
    expect(mahsupRes.status, `mahsupRes: ${mahsupRes.text}`).toBe(200);
    expect(mahsupRes.json?.['ok']).toBe(true);

    // 4. Embedded /api/superapp/assembly-vote -> derives DB arsaPayi (1/24), ignores client spoof (99/100), persists to PG & enforces 5% proxy cap
    const voteRes = await httpRequest(portalUrl, '/api/superapp/assembly-vote', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        resolutionId: 'GA-2026-W3S5',
        voterOwnerId: ownerProfileId,
        tsContractId: ownerContractId,
        arsaPayi: '99/100',
        vote: 'KABUL',
        proxyRepresentativeId: 'PROXY-AGENT-01',
        totalResortOwners: 20,
      },
    });
    expect(voteRes.status, `voteRes: ${voteRes.text}`).toBe(200);
    expect(voteRes.json?.['arsaPayi']).toBe('1/24');

    // Exceed KMK Art. 31/4 proxy cap (max 2 proxies for <=40 owners) via heldProxyCount=3 -> 409 KMK_ART_31_PROXY_CAP_EXCEEDED
    const capRes = await httpRequest(portalUrl, '/api/superapp/assembly-vote', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        resolutionId: 'GA-2026-W3S5',
        voterOwnerId: ownerProfileId,
        tsContractId: ownerContractId,
        vote: 'KABUL',
        proxyRepresentativeId: 'PROXY-AGENT-01',
        totalResortOwners: 20,
        heldProxyCount: 3,
      },
    });
    expect(capRes.status).toBe(409);
    expect(capRes.json?.['error']).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');

    // 5. Embedded /api/pos/open-check -> /api/pos/fire-course & /api/kds/bump-ticket -> persist directly to PG pos_check_line & pos_kds_ticket_state
    const tktCode = `TKT-W3S5-${Date.now().toString(36).toUpperCase()}`;
    const chkCode = `CHK-W3S5-${Date.now()}`;
    const openPosRes = await httpRequest(portalUrl, '/api/pos/open-check', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        profitCenterId: String((globalThis as Record<string, unknown>)['__w3s5PcUuid'] ?? ''),
        checkId: chkCode,
        tableCode: 'T-W3S5',
        items: [{ lineId: 'L1', code: 'PLU-FNB-001', name: 'Course 1 Dish', quantity: 1, unitPriceTry: '250.00', kdvPercent: 10, courseNumber: 1, kdsStationCode: 'HOT_LINE' }],
      },
    });
    expect(openPosRes.status, `openPosRes: ${openPosRes.text}`).toBe(200);
    const fireRes = await httpRequest(portalUrl, '/api/pos/fire-course', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        checkId: chkCode,
        courseNumber: 1,
        station: 'HOT_LINE',
        ticketId: tktCode,
      },
    });
    expect(fireRes.status, `fireRes: ${fireRes.text}`).toBe(200);
    expect(fireRes.json?.['status']).toBe('FIRED');

    const bumpRes = await httpRequest(portalUrl, '/api/kds/bump-ticket', {
      method: 'POST',
      headers: portalHeaders,
      body: {
        tenantId: tenantSlug,
        ticketId: tktCode,
        nextStatus: 'SERVED',
      },
    });
    expect(bumpRes.status, `bumpRes: ${bumpRes.text}`).toBe(200);
    expect(bumpRes.json?.['status']).toBe('SERVED');

    const kdsPg = await driver.withTenantTransaction(tenantUuid, async (client) =>
      client.query<{ kds_status: string; bumped_at: string | null }>(
        `SELECT kds_status, bumped_at::text
           FROM public.pos_kds_ticket_state
          WHERE tenant_id = $1::uuid AND ticket_code = $2
          LIMIT 1`,
        [tenantUuid, tktCode],
      ),
    );
    expect(kdsPg.rows[0]?.kds_status).toBe('SERVED');
    expect(kdsPg.rows[0]?.bumped_at).toBeTruthy();
  });

  it('W3-5.4: Unified Vercel api/index.mjs routes all 12 operational paths with 0 HTTP 500s and 0 accidental fall-throughs', async () => {
    const apiMod = (await import('../../../../api/index.mjs')) as {
      default: (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void> | void;
    };
    const vercelServer = http.createServer((req, res) => {
      void apiMod.default(req, res);
    });
    await new Promise<void>((resolve) => vercelServer.listen(0, '127.0.0.1', resolve));
    const vAddr = vercelServer.address() as AddressInfo;
    const vUrl = `http://127.0.0.1:${vAddr.port}`;

    try {
      const paths = [
        '/login',
        '/pos',
        '/kds',
        '/hk',
        '/pool-plant',
        '/guest',
        '/guest/login',
        '/thermal-spa',
        '/owner-portal',
        '/rci-exchange',
        '/general-assembly',
        '/change-password',
      ];
      for (const p of paths) {
        const res = await httpRequest(vUrl, p, {
          headers: { cookie: staffCookie },
        });
        expect(res.status, `Path ${p} returned HTTP ${res.status}`).toBeLessThan(500);
        expect([200, 302, 303, 307]).toContain(res.status);
      }
    } finally {
      await new Promise<void>((resolve) => vercelServer.close(() => resolve()));
    }
  });
});
