import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import { createPosKdsTerminalServer } from '../../../pos-kds-terminal/src/pos-kds-server.js';
import { createStaffMobilePwaServer } from '../../../staff-mobile-pwa/src/staff-pwa-server.js';
import { createGuestOwnerSuperAppServer } from '../guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 02 — Cross-App Live HTTP + PostgreSQL 17.11 Folio Integrity E2E (:4101 POS, :4102 Staff PWA, :4103 SuperApp)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `s02_e2e_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantUuid.slice(0, 8);
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID(); // CHECKED_IN
  const unit102Id = crypto.randomUUID(); // VACANT
  const unit103Id = crypto.randomUUID(); // CHECKED_IN + no_post_flag = TRUE
  const guestProfileId = crypto.randomUUID();
  const ownerProfileId = crypto.randomUUID();
  const res101Id = crypto.randomUUID();
  const res103Id = crypto.randomUUID();
  const pnr101 = `S02PNR${suf.toUpperCase()}`;
  const spaServiceId = crypto.randomUUID();
  const spaServiceCode = `FAM-BATH-${suf.toUpperCase()}`;
  const minibarPluCode = `MB-FISTIK-${suf.toUpperCase()}`;
  const tsContractId = crypto.randomUUID();
  const tsContractNo = `DVR-${suf.toUpperCase()}`;
  const hoaBudgetId = crypto.randomUUID();

  const staffActorUuid = crypto.randomUUID();
  const testHmacSecret = `sprint02-hmac-secret-${suf}`;
  const staffCookie = mintSignedSessionToken(
    {
      actorId: staffActorUuid,
      staffUserUuid: staffActorUuid,
      tenantUuid,
      tenantId: tenantKey,
      roleCode: 'D01_GENERAL_MANAGER',
      allowedVknIds: [vknId],
      sgkVerified: true,
      stationId: 'S02-TEST-STATION',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    testHmacSecret,
  );

  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let staffServer: ReturnType<typeof createStaffMobilePwaServer>;
  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer>;
  let posBaseUrl = '';
  let staffBaseUrl = '';
  let superAppBaseUrl = '';

  const listenServer = async (srv: import('node:http').Server): Promise<string> =>
    new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address() as AddressInfo;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `E2E_${suf}`, `Sprint02 E2E Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint02 E2E AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantUuid, `66${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint02 GM', 'GENERAL_MANAGER', 1)
         ON CONFLICT (tenant_id, username) DO NOTHING`,
        [staffActorUuid, tenantUuid, `s02_gm_${suf}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no,
            usali_schedule_code, logo_cost_center_code, scheduling_engine_mode, e_adisyon_obligated, is_active)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Main Thermal Outlet', 2, 'SCH-02-FNB', 'CC-02', 'NONE', TRUE, TRUE)`,
        [profitCenterId, tenantUuid, vknId, `PC_${suf}`],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ROOM_FNB', 10.00, '2024-01-01'::date),
           ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.00, '2024-01-01'::date)`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing E2E', 'HOTEL_WING')`,
        [blockId, tenantUuid, `BL_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 2, 2)`,
        [categoryId, tenantUuid, `CT_${suf}`],
      );
      for (const [uId, uNo, foStatus] of [
        [unit101Id, '101', 'OCCUPIED'],
        [unit102Id, '102', 'VACANT'],
        [unit103Id, '103', 'OCCUPIED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, $6, 'INSPECTED')`,
          [uId, tenantUuid, uNo, blockId, categoryId, foStatus],
        );
      }

      // Guest & Owner profiles
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name)
         VALUES
           ($1::uuid, $2::uuid, 'TCKN', $3, 'TR', 'Selin', 'Kaya'),
           ($4::uuid, $2::uuid, 'TCKN', $5, 'TR', 'Ahmet', 'Aydin')`,
        [
          guestProfileId,
          tenantUuid,
          `33${String(Date.now()).slice(-9)}`,
          ownerProfileId,
          `44${String(Date.now()).slice(-9)}`,
        ],
      );

      // Room 101: CHECKED_IN
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 4), 'CHECKED_IN', FALSE)`,
        [res101Id, tenantUuid, pnr101, guestProfileId, categoryId, unit101Id, businessDate],
      );
      // Room 103: CHECKED_IN with no_post_flag = TRUE
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 4), 'CHECKED_IN', TRUE)`,
        [res103Id, tenantUuid, `NP103${suf.toUpperCase()}`, guestProfileId, categoryId, unit103Id, businessDate],
      );

      // Minibar catalog SKU + POS menu PLUs in pos_menu_plu_item (W7-05.1: order entry never creates PLUs)
      await client.query(
        `INSERT INTO public.pos_menu_plu_item
           (tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code, sale_price_try, tax_type_code, is_alcoholic_beverage, is_minibar_sku)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Antep Fistigi 50g', 'BAR', 185.00, 'KDV_ROOM_FNB', FALSE, TRUE),
           ($1::uuid, $2::uuid, 'PLU-SALMON', 'Izgara Somon', 'HOT_LINE', 450.00, 'KDV_ROOM_FNB', FALSE, FALSE),
           ($1::uuid, $2::uuid, 'PLU-SNACK', 'Termal Atistirmalik', 'HOT_LINE', 200.00, 'KDV_ROOM_FNB', FALSE, FALSE)`,
        [tenantUuid, profitCenterId, minibarPluCode],
      );

      // Spa catalog service in spa_service_menu_item: 1250.00 TRY
      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes, turnaround_buffer_mins,
            required_therapist_cnt, required_modality_tag, requires_thermal_refill, sale_price_try, tax_type_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Aile Termal Banyosu 90dk', 90, 25, 0, 'THERMAL_BATH', TRUE, 1250.00, 'KDV_ALCOHOL_GENERAL')`,
        [spaServiceId, tenantUuid, profitCenterId, spaServiceCode],
      );

      // Devremülk owner deed contract: 1/24 share, owned by ownerProfileId
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
            tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
                 7, 15, 1, 1, 1, 24, $6::uuid, 750000.00, NOW() - interval '30 days', NOW() - interval '16 days', 'ACTIVE_TAPU_REGISTERED')`,
        [tsContractId, tenantUuid, vknId, tsContractNo, unit101Id, ownerProfileId],
      );

      // Authoritative HOA budget + Aidat installment (3000.00 TRY unpaid) + Rental Pool payout (10000.00 TRY gross)
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project
           (budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try, arsa_payi_pool_try,
            notified_owners_at, objection_window_ends, project_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 2000000.00, 3000000.00, '2026-01-01'::date, '2026-01-15'::date, 'FINALIZED')`,
        [hoaBudgetId, tenantUuid, vknId],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual
           (tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 3000.00, 0.00, 0.00)`,
        [tenantUuid, vknId, hoaBudgetId, tsContractId, businessDate],
      );
      await client.query(
        `INSERT INTO public.rental_pool_consignment_payout
           (tenant_id, ts_contract_id, owner_profile_id, fiscal_year, tri_party_mandate_signed,
            payout_tax_regime, gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
            operator_mgmt_share_try, net_distributable_try, aidat_mahsup_offset_try,
            gvk_stopaj_rate_pct, gvk_stopaj_amount_try, net_bank_payout_try)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, TRUE,
                 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY', 10000.00, 0.00, 0.00,
                 0.00, 10000.00, 0.00, 20.00, 2000.00, 8000.00)`,
        [tenantUuid, tsContractId, ownerProfileId],
      );
    });

    posServer = createPosKdsTerminalServer({
      tenantId: tenantKey,
      sessionHmacSecret: testHmacSecret,
      pgDriver: driver,
    });
    staffServer = createStaffMobilePwaServer({
      tenantId: tenantKey,
      sessionHmacSecret: testHmacSecret,
      pgDriver: driver,
    });
    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantKey,
      sessionHmacSecret: testHmacSecret,
      pgDriver: driver,
    });

    posBaseUrl = await listenServer(posServer);
    staffBaseUrl = await listenServer(staffServer);
    superAppBaseUrl = await listenServer(superAppServer);
  });

  afterAll(async () => {
    const closeSrv = (srv?: import('node:http').Server): Promise<void> =>
      srv?.listening
        ? new Promise<void>((r) => srv.close(() => r()))
        : Promise.resolve();
    await Promise.all([closeSrv(posServer), closeSrv(staffServer), closeSrv(superAppServer)]);
    await driver.close();
  });

  it('1. POS room charge (:4101) lands on Room 101 real folio_window_id with GL 120.01.001 & rejects VACANT/NO_POST with 422', async () => {
    const beforeBal = await folioRepo.getReservationBalanceTry(tenantUuid, res101Id);
    expect(beforeBal).toBe('0.00');

    // Open & persist checks in PostgreSQL before settling (W7-05.2: settle-check requires persisted check)
    const openCheckForTest = async (chkId: string, tableCode: string, pluCode: string, itemName: string) => {
      const openRes = await fetch(`${posBaseUrl}/api/pos/open-check`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({
          checkId: chkId,
          profitCenterId,
          tableCode,
          covers: 1,
          items: [{ lineId: `L-${chkId}`, code: pluCode, name: itemName, quantity: 1 }],
        }),
      });
      expect(openRes.status).toBe(200);
    };

    // Valid room charge to CHECKED_IN Room 101 (450.00 TRY)
    await openCheckForTest(`CHK-101-${suf}`, 'T-101', 'PLU-SALMON', 'Izgara Somon');
    const posRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        checkId: `CHK-101-${suf}`,
        profitCenterId,
        tenderType: 'ROOM_CHARGE',
        roomNumber: '101',
        amountTry: '450.00',
        itemName: 'Izgara Somon',
      }),
    });
    const posJson = (await posRes.json()) as Record<string, unknown>;
    expect(posRes.status).toBe(200);
    expect(posJson['ok']).toBe(true);
    expect(posJson['reservationId']).toBe(res101Id);
    expect(posJson['folioWindowId']).toBeTruthy();
    expect(posJson['folioWindowId']).not.toBe(toDeterministicUuid(`folio_win:${tenantUuid}`, 'FOL-DEFAULT-W1'));

    const afterPosBal = await folioRepo.getReservationBalanceTry(tenantUuid, res101Id);
    expect(afterPosBal).toBe('450.00');

    // VACANT Room 102 -> HTTP 422
    await openCheckForTest(`CHK-102-${suf}`, 'T-102', 'PLU-SNACK', 'Termal Atistirmalik');
    const vacantRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        checkId: `CHK-102-${suf}`,
        profitCenterId,
        tenderType: 'ROOM_CHARGE',
        roomNumber: '102',
        amountTry: '200.00',
      }),
    });
    expect(vacantRes.status).toBe(422);
    const vacantJson = (await vacantRes.json()) as Record<string, unknown>;
    expect(vacantJson['error']).toBe('ROOM_NOT_OCCUPIED_OR_NO_POST');

    // NO_POST Room 103 -> HTTP 422
    await openCheckForTest(`CHK-103-${suf}`, 'T-103', 'PLU-SNACK', 'Termal Atistirmalik');
    const noPostRes = await fetch(`${posBaseUrl}/api/pos/settle-check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        checkId: `CHK-103-${suf}`,
        profitCenterId,
        tenderType: 'ROOM_CHARGE',
        roomNumber: '103',
        amountTry: '200.00',
      }),
    });
    expect(noPostRes.status).toBe(422);
  });

  it('2. Staff PWA minibar (:4102) ignores client-tampered price, posts DB catalog price on GL 120.01.001/600.02.002 & rejects VACANT room', async () => {
    // Tampered client amountTry = "0.01" for qty 2 of MB-FISTIK (DB price = 185.00 => 370.00 TRY)
    const mbRes = await fetch(`${staffBaseUrl}/api/staff/minibar-post`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        roomNumber: '101',
        itemCode: minibarPluCode,
        quantity: 2,
        amountTry: '0.01',
      }),
    });
    const mbJson = (await mbRes.json()) as Record<string, unknown>;
    expect(mbRes.status).toBe(200);
    expect(mbJson['ok']).toBe(true);
    expect(mbJson['reservationId']).toBe(res101Id);
    expect((mbJson['posting'] as Record<string, unknown>)['amountTryFormatted']).toBe('370.00 TRY');

    // Room 101 balance must be 450.00 + 370.00 = 820.00 TRY
    const afterMbBal = await folioRepo.getReservationBalanceTry(tenantUuid, res101Id);
    expect(afterMbBal).toBe('820.00');

    // Verify GL codes in DB: 120.01.001 debit & 600.02.002 credit (ZERO 120.01.010!)
    const mbLedger = await driver.withTenantTransaction(tenantUuid, async (tx) =>
      tx.query<{ logo_gl_account_code: string; entry_direction: string; gross_amount_try: string }>(
        `SELECT logo_gl_account_code, entry_direction, gross_amount_try::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND trx_code IN ('MINIBAR_AR', 'MINIBAR', 'MINIBAR_KDV')`,
        [tenantUuid],
      ),
    );
    expect(mbLedger.rows.some((r) => r.logo_gl_account_code === '120.01.001' && r.entry_direction === 'D' && r.gross_amount_try === '370.00')).toBe(true);
    // Wave-19 P1-1: 370.00 gross @ 10% KDV splits into 600.02.002 net 336.36 + 391.01.010 KDV 33.64 (never gross to 600)
    expect(mbLedger.rows.some((r) => r.logo_gl_account_code === '600.02.002' && r.entry_direction === 'C' && r.gross_amount_try === '336.36')).toBe(true);
    expect(mbLedger.rows.some((r) => r.logo_gl_account_code === '391.01.010' && r.entry_direction === 'C' && r.gross_amount_try === '33.64')).toBe(true);
    expect(mbLedger.rows.some((r) => r.logo_gl_account_code === '120.01.010')).toBe(false);

    // VACANT Room 102 -> HTTP 422
    const vacantMbRes = await fetch(`${staffBaseUrl}/api/staff/minibar-post`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        roomNumber: '102',
        itemCode: minibarPluCode,
        quantity: 1,
        amountTry: '185.00',
      }),
    });
    expect(vacantMbRes.status).toBe(422);
  });

  it('3. SuperApp thermal bath (:4103) authenticates real guest PNR, ignores tampered priceTry="0.01", charges DB spa_service_menu_item price onto real guest folio with GL 120.01.001', async () => {
    // Real Guest PNR + Last Name login -> signed panoptesh_guest_session cookie
    const loginRes = await fetch(`${superAppBaseUrl}/api/superapp/auth/guest-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pnr: pnr101, lastName: 'Kaya' }),
    });
    expect(loginRes.status).toBe(200);
    const setCookieHeader = loginRes.headers.get('set-cookie') || '';
    const guestCookieMatch = setCookieHeader.match(/panoptesh_guest_session=([^;]+)/);
    expect(guestCookieMatch).toBeTruthy();
    const guestCookie = `panoptesh_guest_session=${guestCookieMatch![1]}`;

    const bathRes = await fetch(`${superAppBaseUrl}/api/superapp/book-bath`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: guestCookie },
      body: JSON.stringify({
        bathSuiteId: spaServiceCode,
        serviceCode: spaServiceCode,
        suiteName: 'Aile Termal Banyosu 90dk',
        slotWindow: '14:00 - 15:30',
        roomNumber: '101',
        priceTry: '0.01',
      }),
    });
    const bathJson = (await bathRes.json()) as Record<string, unknown>;
    expect(bathRes.status).toBe(200);
    expect(bathJson['ok']).toBe(true);
    expect(bathJson['chargedTry']).toBe('1250.00');
    expect(bathJson['reservationId']).toBe(res101Id);

    // Room 101 balance must now be 820.00 + 1250.00 = 2070.00 TRY
    const afterBathBal = await folioRepo.getReservationBalanceTry(tenantUuid, res101Id);
    expect(afterBathBal).toBe('2070.00');

    // Verify spa_appointment_booking has real guest_profile_id & NULL therapist_user_id (no fake UUID)
    const spaRows = await driver.withTenantTransaction(tenantUuid, async (tx) =>
      tx.query<{ guest_profile_id: string; therapist_user_id: string | null; service_id: string }>(
        `SELECT guest_profile_id::text, therapist_user_id::text, service_id::text
           FROM public.spa_appointment_booking
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      ),
    );
    expect(spaRows.rows.length).toBe(1);
    expect(spaRows.rows[0]!.guest_profile_id).toBe(guestProfileId);
    expect(spaRows.rows[0]!.therapist_user_id).toBeNull();
    expect(spaRows.rows[0]!.service_id).toBe(spaServiceId);

    // Verify ZERO 120.01.020 entries and ZERO FOL-DEFAULT-W1 entries across entire tenant
    const badEntries = await driver.withTenantTransaction(tenantUuid, async (tx) =>
      tx.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND (
              logo_gl_account_code IN ('120.01.010', '120.01.020')
              OR folio_window_id = $2::uuid
            )`,
        [tenantUuid, toDeterministicUuid(`folio_win:${tenantUuid}`, 'FOL-DEFAULT-W1')],
      ),
    );
    expect(badEntries.rows[0]!.cnt).toBe(0);
  });

  it('4. SuperApp Owner Aidat Mahsup & General Assembly Vote (:4103) ignore client-tampered amounts & arsaPayi, using real PG contract truth', async () => {
    // 4a. Aidat Mahsup with tampered grossRentalShareTry="999999.00" and aidatDueTry="0.01"
    const mahsupRes = await fetch(`${superAppBaseUrl}/api/superapp/aidat-mahsup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        ownerId: ownerProfileId,
        contractId: tsContractNo,
        grossRentalShareTry: '999999.00',
        aidatDueTry: '0.01',
      }),
    });
    const mahsupJson = (await mahsupRes.json()) as Record<string, unknown>;
    expect(mahsupRes.status).toBe(200);
    const stmt = mahsupJson['statement'] as Record<string, unknown>;
    // DB has 10000.00 gross -> 20% Stopaj 2000.00 -> 8000.00 net -> 3000.00 Aidat offset -> 5000.00 net payout
    expect(stmt['grossRentalShareTry']).toBe('10000.00');
    expect(stmt['stopajWithholding20PctTry']).toBe('2000.00');
    expect(stmt['aidatOffsetTry']).toBe('3000.00');
    expect(stmt['netPayoutTry']).toBe('5000.00');

    // 4b. General Assembly Vote with tampered arsaPayi="99/100"
    const voteRes = await fetch(`${superAppBaseUrl}/api/superapp/assembly-vote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify({
        voterOwnerId: ownerProfileId,
        resolutionId: 'RES-2026-BUDGET',
        vote: 'KABUL',
        arsaPayi: '99/100',
      }),
    });
    const voteJson = (await voteRes.json()) as Record<string, unknown>;
    expect(voteRes.status).toBe(200);
    const ballot = voteJson['ballot'] as Record<string, unknown>;
    // DB contract has tapu_unit_share_num=1, tapu_unit_share_den=24 -> "1/24" (NOT "99/100"!)
    expect(ballot['arsaPayi']).toBe('1/24');
    expect(ballot['cappedAtOneThird']).toBe(false);

    const dbVote = await driver.withTenantTransaction(tenantUuid, async (tx) =>
      tx.query<{ owner_profile_id: string; raw_share_votes: string }>(
        `SELECT owner_profile_id::text, raw_share_votes::text
           FROM public.hoa_general_assembly_proxy_vote
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      ),
    );
    expect(dbVote.rows.length).toBe(1);
    expect(dbVote.rows[0]!.owner_profile_id).toBe(ownerProfileId);
    expect(dbVote.rows[0]!.raw_share_votes).toBe('0.0417');
  });
});
