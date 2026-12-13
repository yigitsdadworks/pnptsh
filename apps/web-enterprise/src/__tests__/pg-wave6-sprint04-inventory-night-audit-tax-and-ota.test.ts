import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CoreStaffIamRepository,
  NightAuditAuthorizationError,
  OtaChannelManagerRepository,
  PostgresPoolSqlDriver,
  RateRestrictionViolationError,
  ReservationConflictError,
  ReservationLifecycleRepository,
  RmsRateCalendarRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { HttpSanTsgTourVisioAndOtaClient } from '@panoptesh/connector-ota-santsg';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/index.js';
import { DOMAIN_ROUTER_REGISTRY } from '../../../../apps/edge-api-server/src/routers/domain-routers.js';
import { createPanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-6 Sprint 04 — Category Inventory Control, Walk-In & Early-Departure Lifecycle, Night Audit Tax Split & Lock, and OTA ARI Completeness', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const rmsRepo = new RmsRateCalendarRepository(driver);
  const otaRepo = new OtaChannelManagerRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let portalServer: http.Server | null = null;
  let portalUrl = '';
  let adminCookie = '';
  let santsgMockServer: http.Server | null = null;
  let santsgMockUrl = '';

  const sessionHmacSecret = 'test_w6_s04_gateway_secret_min_32_chars_0001';
  const capturedSantsgRequests: Array<{
    headers: http.IncomingHttpHeaders;
    body: string;
  }> = [];
  let santsgNextResponseXml =
    '<?xml version="1.0" encoding="UTF-8"?><OTA_HotelAvailNotifRS xmlns="http://www.opentravel.org/OTA/2003/05" Version="1.006"><HotelName>Error-Free Resort</HotelName><Success/></OTA_HotelAvailNotifRS>';

  const tenantKey = `w6s04_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w6s04_gm_${suf}`;
  const adminPin = '648291';
  let adminUserId = '';
  const initialBusinessDate = '2026-12-10';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catInvId = crypto.randomUUID(); // Category 1: 2 physical units + category_overbooking_limit = 1
  const catOtaId = crypto.randomUUID(); // Category 2: 6 physical units for full OTA ARI & Walk-In / Early-Dep tests
  const pkgId = crypto.randomUUID();
  const polFlexId = crypto.randomUUID();
  const polNrId = crypto.randomUUID();
  const rpBarId = crypto.randomUUID();
  const rpNrId = crypto.randomUUID();
  const cariId = crypto.randomUUID();
  const toContractId = crypto.randomUUID();
  const groupBlockId = crypto.randomUUID();
  const otaChannelId = crypto.randomUUID();

  const unitInv1 = crypto.randomUUID();
  const unitInv2 = crypto.randomUUID();
  const unitOta1 = crypto.randomUUID();
  const unitOta2 = crypto.randomUUID();
  const unitOta3 = crypto.randomUUID();
  const unitOta4 = crypto.randomUUID();
  const unitOta5 = crypto.randomUUID();
  const unitOta6 = crypto.randomUUID();

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W6S04_${suf}`, `Wave6 Sprint04 Resort ${suf}`, initialBusinessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave6 S04 Otel AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `84${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint04 Block', 'HOTEL_WING', '149980')`,
        [blockId, tenantId, `B4_${suf}`],
      );
      // Cat 1: 2 units, category_overbooking_limit = 1 -> ceiling = 3
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children, category_overbooking_limit)
         VALUES ($1::uuid, $2::uuid, $3, 'Standard Cap', 2, 1, 1)`,
        [catInvId, tenantId, `CAP_${suf}`],
      );
      // Cat 2: 6 units, overbooking = 0
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe OTA', 2, 2)`,
        [catOtaId, tenantId, `DLX_${suf}`],
      );

      for (const [uId, cat, uNo, hk] of [
        [unitInv1, catInvId, '101', 'INSPECTED'],
        [unitInv2, catInvId, '102', 'INSPECTED'],
        [unitOta1, catOtaId, '201', 'INSPECTED'],
        [unitOta2, catOtaId, '202', 'INSPECTED'],
        [unitOta3, catOtaId, '203', 'INSPECTED'],
        [unitOta4, catOtaId, '204', 'INSPECTED'],
        [unitOta5, catOtaId, '205', 'DIRTY'],
        [unitOta6, catOtaId, '206', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status, seller_vkn_id)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 1, 'SEC-1', 'VACANT', $6, $7::uuid)`,
          [uId, tenantId, blockId, cat, uNo, hk, vknId],
        );
      }

      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr, is_bundled_konaklama_base)
         VALUES ($1::uuid, $2::uuid, $3, 'Oda Kahvalti', true)`,
        [pkgId, tenantId, `PKG4_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, balance_due_days_before, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES
           ($1::uuid, $3::uuid, 'FLEX_FREE', 0.00, 1, 1, 'NONE', 0.00),
           ($2::uuid, $3::uuid, 'NR_ONE_NIGHT', 100.00, 7, 0, 'ONE_NIGHT', 100.00)`,
        [polFlexId, polNrId, tenantId],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES
           ($1::uuid, $3::uuid, 'BAR', 'Best Available Rate', $4::uuid, $5::uuid),
           ($2::uuid, $3::uuid, 'NR_EARLY', 'Non Refundable Early Policy', $4::uuid, $6::uuid)`,
        [rpBarId, rpNrId, tenantId, pkgId, polFlexId, polNrId],
      );

      // Statutory taxes: 10% KDV + 2% Accommodation Tax (Konaklama)
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.00, '2026-01-01'::date),
           ($1::uuid, 'KONAKLAMA', 2.00, '2026-01-01'::date)`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.b2b_cari_account (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'TOUR_OPERATOR', $3, $4, 'S04 Tours AS', 'TRY')`,
        [cariId, tenantId, `TO_${suf}`, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.b2b_tour_operator_contract
           (to_contract_id, tenant_id, cari_id, contract_code, season_year, contract_currency, rate_plan_id, contract_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 2026, 'TRY', $5::uuid, 'APPROVED')`,
        [toContractId, tenantId, cariId, `CTR_${suf}`, rpBarId],
      );

      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active)
         VALUES ($1::uuid, $2::uuid, 'BOOKING_COM', 'Booking.com W6S04', 'https://ota-test.invalid/ari', 15.00, true)`,
        [otaChannelId, tenantId],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping
           (tenant_id, channel_id, category_id, rate_plan_id, external_room_code, external_rate_code, rate_multiplier_pct)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'EXT-DLX-04', 'EXT-BAR-04', 100.00)`,
        [tenantId, otaChannelId, catOtaId, rpBarId],
      );
    });

    const gm = await iamRepo.upsertStaffUser(tenantId, {
      username: adminUsername,
      fullName: 'General Manager S04',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
    });
    adminUserId = gm.user_id;

    portalServer = createPanopteshPortalServer({ sessionHmacSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    portalUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;

    const loginResp = await fetch(`${portalUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantKey },
      body: JSON.stringify({ tenantId, actorId: adminUsername, pinCode: adminPin }),
    });
    expect(loginResp.status).toBe(200);
    adminCookie = extractSessionCookie(loginResp.headers.get('set-cookie'));

    // Real HTTP loopback endpoint for OpenTravel / SanTSG XML wire testing
    santsgMockServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        capturedSantsgRequests.push({
          headers: req.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
        res.end(santsgNextResponseXml);
      });
    });
    await new Promise<void>((resolve) => santsgMockServer!.listen(0, '127.0.0.1', () => resolve()));
    santsgMockUrl = `http://127.0.0.1:${(santsgMockServer.address() as AddressInfo).port}/ota/avail`;
  });

  afterAll(async () => {
    if (portalServer) await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    if (santsgMockServer) await new Promise<void>((resolve) => santsgMockServer!.close(() => resolve()));
    await driver.close();
  });

  it('W6-4.1: serializes category inventory with advisory lock + overbooking ceiling + group block + unassigned holds -> 409, enforces strict PNR uniqueness -> 409, and enforces default BAR restrictions when ratePlanId is omitted', async () => {
    const arr = '2026-12-20';
    const dep = '2026-12-22';

    // Category CAP has 2 physical units + category_overbooking_limit = 1 => ceiling 3.
    // Seed 1 OPTION unassigned hold + 1 Group Block with allocated_rooms = 1 => 2 committed, 1 remaining slot!
    await driver.withTenantTransaction(tenantId, async (client) => {
      const pId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES ($1::uuid, $2::uuid, 'TCKK', '30000000001', 'TR', 'Opt', 'Hold', '1990-01-01', 'M')`,
        [pId, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, NULL, $6::uuid, 'DIRECT_PMS', $7::date, $8::date, 'OPTION', 2000.00
         )`,
        [crypto.randomUUID(), tenantId, `OPT_${suf}`.slice(0, 16), pId, catInvId, rpBarId, arr, dep],
      );
      await client.query(
        `INSERT INTO public.group_block_master
           (group_id, tenant_id, group_code, group_name, organizer_cari_id, arrival_date, departure_date, block_status, category_id, allocated_rooms)
         VALUES ($1::uuid, $2::uuid, $3, 'S04 Group', $4::uuid, $5::date, $6::date, 'DEFINITE', $7::uuid, 1)`,
        [groupBlockId, tenantId, `GRP_${suf}`.slice(0, 16), cariId, arr, dep, catInvId],
      );
    });

    // Fire 3 concurrent category-only reservations (assigned_unit_id IS NULL) into 1 remaining slot
    const concurrentOutcomes = await Promise.allSettled([
      resRepo.createReservation(tenantId, {
        pnrCode: `CONC1_${suf}`.slice(0, 16),
        guest: { firstName: 'Conc', lastName: 'One', citizenshipCountry: 'TR', tcknOrPassport: '30000000011', birthDate: '1988-02-02', gender: 'M' },
        categoryId: catInvId,
        ratePlanId: rpBarId,
        arrivalDate: arr,
        departureDate: dep,
        agreedTotalTry: 3000,
      }),
      resRepo.createReservation(tenantId, {
        pnrCode: `CONC2_${suf}`.slice(0, 16),
        guest: { firstName: 'Conc', lastName: 'Two', citizenshipCountry: 'TR', tcknOrPassport: '30000000012', birthDate: '1989-03-03', gender: 'F' },
        categoryId: catInvId,
        ratePlanId: rpBarId,
        arrivalDate: arr,
        departureDate: dep,
        agreedTotalTry: 3000,
      }),
      resRepo.createReservation(tenantId, {
        pnrCode: `CONC3_${suf}`.slice(0, 16),
        guest: { firstName: 'Conc', lastName: 'Three', citizenshipCountry: 'TR', tcknOrPassport: '30000000013', birthDate: '1991-04-04', gender: 'M' },
        categoryId: catInvId,
        ratePlanId: rpBarId,
        arrivalDate: arr,
        departureDate: dep,
        agreedTotalTry: 3000,
      }),
    ]);

    const fulfilled = concurrentOutcomes.filter((o) => o.status === 'fulfilled');
    const rejected = concurrentOutcomes.filter((o): o is PromiseRejectedResult => o.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
    for (const r of rejected) {
      expect(r.reason).toBeInstanceOf(ReservationConflictError);
      expect((r.reason as ReservationConflictError).code).toBe('CATEGORY_INVENTORY_EXHAUSTED');
    }

    // Duplicate PNR over Portal HTTP returns 409 DUPLICATE_PNR_CONFLICT and preserves original reservation
    const winningPnr = fulfilled[0]!.status === 'fulfilled' ? fulfilled[0]!.value.pnr_code : '';
    const dupHttp = await fetch(`${portalUrl}/api/core-pms/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie, 'X-Tenant-Id': tenantKey },
      body: JSON.stringify({
        pnrCode: winningPnr,
        guestFirstName: 'OverwriteAttempt',
        guestLastName: 'Malicious',
        categoryId: catOtaId,
        arrivalDate: '2026-12-26',
        departureDate: '2026-12-27',
        agreedTotalTry: 100,
      }),
    });
    expect(dupHttp.status).toBe(409);
    const dupJson = (await dupHttp.json()) as { error: string };
    expect(dupJson.error).toBe('DUPLICATE_PNR_CONFLICT');

    // Over-capacity booking over Portal HTTP returns 409 CATEGORY_INVENTORY_EXHAUSTED
    const capHttp = await fetch(`${portalUrl}/api/core-pms/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie, 'X-Tenant-Id': tenantKey },
      body: JSON.stringify({
        pnrCode: `CAPHTTP_${suf}`.slice(0, 16),
        guestFirstName: 'Over',
        guestLastName: 'Booked',
        categoryId: catInvId,
        ratePlanId: rpBarId,
        arrivalDate: arr,
        departureDate: dep,
        agreedTotalTry: 3000,
      }),
    });
    expect(capHttp.status).toBe(409);
    const capJson = (await capHttp.json()) as { error: string };
    expect(capJson.error).toBe('CATEGORY_INVENTORY_EXHAUSTED');

    // Omitting ratePlanId STILL enforces CTA/MinLOS/StopSell via category's default active BAR rate plan
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catOtaId,
      startDate: '2026-12-28',
      endDate: '2026-12-29',
      singleRate: 2500,
      doubleRate: 3000,
      closedToArrival: true,
      minLosNights: 2,
    });
    await expect(
      resRepo.createReservation(tenantId, {
        pnrCode: `NO_RP_${suf}`.slice(0, 16),
        guest: { firstName: 'Rms', lastName: 'Blocked', citizenshipCountry: 'TR', tcknOrPassport: '30000000022', birthDate: '1992-01-01', gender: 'F' },
        categoryId: catOtaId,
        // ratePlanId omitted intentionally!
        arrivalDate: '2026-12-28',
        departureDate: '2026-12-29',
        agreedTotalTry: 3000,
      }),
    ).rejects.toThrow(RateRestrictionViolationError);
  });

  it('W6-4.2: Walk-In commits/rolls back atomically, computes real DOB completed_months_at_ref, move-room triggers OTA ARI push, and early checkout enforces policy + audit', async () => {
    // 1. Failing Walk-In on DIRTY room 205 (no override) leaves ZERO orphan profile or reservation in PostgreSQL
    const orphanTckn = `409${suf.slice(0, 8)}`.replace(/[^0-9]/g, '1').padEnd(11, '2').slice(0, 11);
    await expect(
      resRepo.createAndCheckInWalkInAtomic(tenantId, {
        pnrCode: `FAILWI_${suf}`.slice(0, 16),
        guest: {
          firstName: 'ShouldRollback',
          lastName: 'WalkIn',
          citizenshipCountry: 'TR',
          tcknOrPassport: orphanTckn,
          birthDate: '1990-05-10',
          gender: 'M',
        },
        unitId: unitOta5, // DIRTY
        categoryId: catOtaId,
        ratePlanId: rpBarId,
        arrivalDate: initialBusinessDate,
        departureDate: '2026-12-12',
        agreedTotalTry: 4000,
      }),
    ).rejects.toThrow(/ROOM_NOT_INSPECTED_FOR_CHECKIN/);

    const orphanCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const p = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.golden_profile WHERE tenant_id = $1::uuid AND first_name = 'ShouldRollback'`,
        [tenantId],
      );
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.reservation_master WHERE tenant_id = $1::uuid AND pnr_code = $2`,
        [tenantId, `FAILWI_${suf}`.slice(0, 16)],
      );
      return { profileCnt: p.rows[0]!.cnt, resCnt: r.rows[0]!.cnt };
    });
    expect(orphanCheck.profileCnt).toBe(0);
    expect(orphanCheck.resCnt).toBe(0);

    // 2. Real HTTP POST /api/core-pms/walk-in on INSPECTED unit 201 with exact DOB (2019-06-10 on arrival 2026-12-10 => 78 months; companion born 2021-01-10 => 59 months)
    const wiResp = await fetch(`${portalUrl}/api/core-pms/walk-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie, 'X-Tenant-Id': tenantKey },
      body: JSON.stringify({
        unitId: unitOta1,
        guestFirstName: 'Atlas',
        guestLastName: 'Yilmaz',
        tcknOrPassport: '12345678902',
        citizenshipCountry: 'TR',
        birthDate: '2019-06-10',
        gender: 'M',
        arrivalDate: initialBusinessDate,
        departureDate: '2026-12-13',
        agreedTotalTry: 6720,
      }),
    });
    expect(wiResp.status).toBe(201);
    const wiJson = (await wiResp.json()) as { reservationId: string };

    const sharerOcc = await resRepo.addStayOccupant(tenantId, wiJson.reservationId, {
      firstName: 'Maya',
      lastName: 'Yilmaz',
      citizenshipCountry: 'TR',
      tcknOrPassport: '22345678902',
      birthDate: '2021-01-10',
      gender: 'F',
    });
    expect(sharerOcc.stay_id).toBeTruthy();

    const monthsCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ first_name: string; completed_months_at_ref: number }>(
        `SELECT p.first_name, rso.completed_months_at_ref::int
         FROM public.reservation_stay_occupant rso
         INNER JOIN public.golden_profile p ON p.profile_id = rso.profile_id
         WHERE rso.tenant_id = $1::uuid AND rso.reservation_id = $2::uuid
         ORDER BY p.first_name ASC`,
        [tenantId, wiJson.reservationId],
      );
      return q.rows;
    });
    expect(monthsCheck).toEqual([
      { first_name: 'Atlas', completed_months_at_ref: 90 },
      { first_name: 'Maya', completed_months_at_ref: 71 },
    ]);

    // 3. POST /api/core-pms/reservations/:id/move-room moves unit 201 -> unit 202 and triggers OTA_ARI push
    const otaCountBefore = await driver.withTenantTransaction(tenantId, async (client) => {
      const c = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND target_system = 'OTA_ARI'`,
        [tenantId],
      );
      return c.rows[0]!.cnt;
    });
    const moveResp = await fetch(`${portalUrl}/api/core-pms/reservations/${wiJson.reservationId}/move-room`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie, 'X-Tenant-Id': tenantKey },
      body: JSON.stringify({ targetUnitId: unitOta2, reason: 'Quiet wing upgrade' }),
    });
    expect(moveResp.status).toBe(200);
    const otaCountAfter = await driver.withTenantTransaction(tenantId, async (client) => {
      const c = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND target_system = 'OTA_ARI'`,
        [tenantId],
      );
      return c.rows[0]!.cnt;
    });
    expect(otaCountAfter).toBeGreaterThan(otaCountBefore);

    // 4. Early-Departure on Non-Refundable rate plan posts EARLY_DEPARTURE_FEE & logs EARLY_DEPARTURE_ADJUSTMENT
    const nrStay = await resRepo.createReservation(tenantId, {
      pnrCode: `EARLY_${suf}`.slice(0, 16),
      guest: {
        firstName: 'EarlyDep',
        lastName: 'Guest',
        citizenshipCountry: 'TR',
        tcknOrPassport: '32345678902',
        birthDate: '1987-07-07',
        gender: 'F',
      },
      unitId: unitOta3,
      categoryId: catOtaId,
      ratePlanId: rpNrId,
      arrivalDate: initialBusinessDate,
      departureDate: '2026-12-13',
      agreedTotalTry: 3000,
    });
    await resRepo.transitionReservationStatus(tenantId, nrStay.reservation_id, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });
    const checkedOutNr = await resRepo.transitionReservationStatus(tenantId, nrStay.reservation_id, 'CHECKED_OUT', {
      actorUserId: adminUserId,
      allowOpenBalance: true,
    });
    expect(checkedOutNr.reservation_status).toBe('CHECKED_OUT');

    const earlyDepAudit = await driver.withTenantTransaction(tenantId, async (client) => {
      const aud = await client.query<{ action_type: string; public_diff_jsonb: Record<string, unknown> }>(
        `SELECT action_type, public_diff_jsonb FROM public.audit_trail_events
         WHERE tenant_id = $1::uuid AND aggregate_id = $2::uuid AND action_type = 'EARLY_DEPARTURE_ADJUSTMENT'`,
        [tenantId, nrStay.reservation_id],
      );
      const fee = await client.query<{ trx_code: string; gross_amount_try: string }>(
        `SELECT le.trx_code, le.gross_amount_try::text
         FROM public.folio_window fw
         INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
         WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid AND le.trx_code = 'EARLY_DEPARTURE_FEE' AND TRIM(le.entry_direction) = 'D'`,
        [tenantId, nrStay.reservation_id],
      );
      return { aud: aud.rows[0], fee: fee.rows[0] };
    });
    expect(earlyDepAudit.aud?.action_type).toBe('EARLY_DEPARTURE_ADJUSTMENT');
    expect(earlyDepAudit.aud?.public_diff_jsonb['policyOutcome']).toBe('EARLY_DEPARTURE_PENALTY_POSTED');
    expect(Number(earlyDepAudit.fee?.gross_amount_try)).toBeGreaterThan(0);

    // Inspect unit 202 and unit 203 back to clean/inspected so subsequent Night Audit tests have predictable units
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit
         SET hk_condition_status = 'INSPECTED', fo_occupancy_status = 'VACANT'
         WHERE tenant_id = $1::uuid AND unit_id = ANY($2::uuid[])`,
        [tenantId, [unitOta2, unitOta3]],
      );
    });
  });

  it('W6-4.3: Night Audit splits room revenue into 4 balanced GL legs (120.01/600.01/391.01/360.02), rejects unauthenticated forceOverride, serializes concurrent rollovers, and Edge delegates to PG', async () => {
    // Seed daily BAR rate (1000.00 Net => +100 KDV +20 Konaklama = 1120.00 Gross) for 2026-12-10..2026-12-12
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catOtaId,
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      singleRate: 1000,
      doubleRate: 1000,
    });

    // Check in stay on unit 204 for 2026-12-10..2026-12-13, AND leave 1 blocker stay arriving 2026-12-10 un-checked-in
    const stayIn = await resRepo.createReservation(tenantId, {
      pnrCode: `NASTAY_${suf}`.slice(0, 16),
      guest: { firstName: 'Audit', lastName: 'InHouse', citizenshipCountry: 'TR', tcknOrPassport: '42345678902', birthDate: '1985-05-05', gender: 'M' },
      unitId: unitOta4,
      categoryId: catOtaId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-12-10',
      departureDate: '2026-12-13',
      adultCount: 2,
    });
    await resRepo.transitionReservationStatus(tenantId, stayIn.reservation_id, 'CHECKED_IN', {
      actorUserId: adminUserId,
    });

    await resRepo.createReservation(tenantId, {
      pnrCode: `NABLK_${suf}`.slice(0, 16),
      guest: { firstName: 'DueIn', lastName: 'Blocker', citizenshipCountry: 'TR', tcknOrPassport: '52345678902', birthDate: '1986-06-06', gender: 'F' },
      unitId: unitOta6,
      categoryId: catOtaId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-12-10',
      departureDate: '2026-12-12',
      adultCount: 2,
    });

    // 1. Force override WITHOUT actorUserId MUST reject (never silently query first staff user in DB)
    await expect(
      folioRepo.executeNightAuditRollover(tenantId, { forceRollover: true }),
    ).rejects.toThrow(NightAuditAuthorizationError);

    // 2. Concurrent rollovers WITH authenticated actorUserId serialize cleanly across 2 business dates (2026-12-10 then 2026-12-11)
    const [r1, r2] = await Promise.all([
      folioRepo.executeNightAuditRollover(tenantId, { forceRollover: true, actorUserId: adminUserId }),
      folioRepo.executeNightAuditRollover(tenantId, { forceRollover: true, actorUserId: adminUserId }),
    ]);
    const closedDates = [r1.closedBusinessDate, r2.closedBusinessDate].sort();
    expect(closedDates).toEqual(['2026-12-10', '2026-12-11']);

    // Verify exact 4-leg GL tax split for stayIn on closed date 2026-12-10 (1000.00 tax-inclusive => 892.86 Net + 89.28 KDV + 17.86 Konaklama)
    const legs = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{
        entry_id: string;
        logo_gl_account_code: string;
        entry_direction: string;
        gross_amount_try: string;
        net_amount_try: string;
        is_revenue: boolean;
      }>(
        `SELECT le.entry_id::text, le.logo_gl_account_code, TRIM(le.entry_direction) AS entry_direction,
                le.gross_amount_try::text, le.net_amount_try::text, le.is_revenue
         FROM public.folio_ledger_entry le
         INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
         WHERE le.tenant_id = $1::uuid
           AND fw.reservation_id = $2::uuid
           AND le.business_date = '2026-12-10'::date
         ORDER BY le.logo_gl_account_code ASC`,
        [tenantId, stayIn.reservation_id],
      );
      return q.rows;
    });
    expect(legs.map(({ entry_id: _id, ...rest }) => rest)).toEqual([
      { logo_gl_account_code: '120.01.001', entry_direction: 'D', gross_amount_try: '1000.00', net_amount_try: '892.86', is_revenue: false },
      { logo_gl_account_code: '360.02.001', entry_direction: 'C', gross_amount_try: '17.86', net_amount_try: '0.00', is_revenue: false },
      { logo_gl_account_code: '391.01.010', entry_direction: 'C', gross_amount_try: '89.28', net_amount_try: '0.00', is_revenue: false },
      { logo_gl_account_code: '600.01.001', entry_direction: 'C', gross_amount_try: '892.86', net_amount_try: '892.86', is_revenue: true },
    ]);

    // Verify full 4-leg reversal balances cleanly to 0.00 variance
    const revRes = await folioRepo.reverseFolioEntry(tenantId, legs[0]!.entry_id, {
      reasonCode: 'W6S04_SPLIT_REVERSAL_VERIFY',
    });
    const revLegs = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ logo_gl_account_code: string; entry_direction: string; gross_amount_try: string }>(
        `SELECT logo_gl_account_code, TRIM(entry_direction) AS entry_direction, gross_amount_try::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid
         ORDER BY logo_gl_account_code ASC`,
        [tenantId, revRes.reversalBatchId],
      );
      return q.rows;
    });
    expect(revLegs).toEqual([
      { logo_gl_account_code: '120.01.001', entry_direction: 'C', gross_amount_try: '1000.00' },
      { logo_gl_account_code: '360.02.001', entry_direction: 'D', gross_amount_try: '17.86' },
      { logo_gl_account_code: '391.01.010', entry_direction: 'D', gross_amount_try: '89.28' },
      { logo_gl_account_code: '600.01.001', entry_direction: 'D', gross_amount_try: '892.86' },
    ]);

    // 3. Edge Night Audit handlers route directly to PG CoreFolioRepo & ignore fake client dates/balances
    const edgeProc = (DOMAIN_ROUTER_REGISTRY.nightAudit.procedures as Record<string, { handler?: (...args: any[]) => Promise<Record<string, unknown>> }>)['executeNightAuditRollover']!;
    const procRes = await edgeProc.handler!(
      {
        tenantId: tenantKey,
        businessDateToClose: '1999-01-01', // Fake client date must be IGNORED
        nextBusinessDate: '2099-01-01',
        forceRollover: true,
      },
      {
        requestId: 'req-w6s04-edge-na',
        router: 'nightAudit',
        procedure: 'executeNightAuditRollover',
        actor: {
          id: adminUserId,
          tenantId: tenantKey,
          roleId: 'GENERAL_MANAGER',
          departmentNo: 1,
          roleBitmask: ['0xFFFFFFFF', '0xFFFFFFFF', '0xFFFFFFFF'],
          privilegeTier: 4,
          sgkVerified: true,
          allowedVknIds: ['*', vknId],
          isActive: true,
        },
        receivedAtIso: new Date().toISOString(),
      },
    );
    expect(procRes['businessDateClosed']).toBe('2026-12-12');
    expect(procRes['nextBusinessDate']).toBe('2026-12-13');

    // Gateway /api/pms/night-audit-action (EXECUTE_EOD_ROLLOVER) also delegates strictly to PG
    const gateway = new EdgeHttpRpcGateway({ sessionHmacSecret });
    const gwResp = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/api/pms/night-audit-action',
      headers: {
        cookie: adminCookie,
        'x-tenant-id': tenantKey,
        'content-type': 'application/json',
      },
      body: {
        tenantId: tenantKey,
        actionType: 'EXECUTE_EOD_ROLLOVER',
        nextBusinessDate: '2099-12-31', // Fake date must be IGNORED
        forceOverride: true,
      },
    });
    expect(gwResp.status).toBe(200);
    const gwBody = gwResp.body as Record<string, unknown>;
    expect(gwBody['businessDateClosed']).toBe('2026-12-13');
    expect(gwBody['businessDate']).toBe('2026-12-14');
  });

  it('W6-4.4: OTA ARI includes unassigned/OPTION/group/B2B/OOO-range deductions, pushes changed-only delta ARI, and SanTSG XML attaches auth & parses structured <Errors>', async () => {
    const startHorizon = '2027-01-10';
    // Category DLX (catOtaId) has 6 physical units.
    // On 2027-01-10..2027-01-12:
    //   - 1 unassigned OPTION reservation (unit = NULL)
    //   - 1 unpicked Group Block allocation (allocated = 2, 1 picked up reservation => 1 reservation + 1 unpicked = 2 total)
    //   - 1 unpicked B2B daily allotment (allocated = 2, sold_rooms = 1 => 1 unpicked) on 2027-01-10 ONLY
    //   - 1 dated OOO CMMS work order on unitOta1 for [2027-01-10 .. 2027-01-11) ONLY (1 day OOO)
    // Net available on 2027-01-10 = 6 - 1(OOO) - 2(res: OPTION + group pickup) - 1(unpicked grp) - 1(unpicked b2b) = 1
    // Net available on 2027-01-11 = 6 - 0(OOO ended) - 2(res) - 1(unpicked grp) - 0(no b2b) = 3
    await driver.withTenantTransaction(tenantId, async (client) => {
      const pId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES ($1::uuid, $2::uuid, 'TCKK', '62345678902', 'TR', 'Ota', 'Deduction', '1990-01-01', 'M')`,
        [pId, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, NULL, $6::uuid, 'DIRECT_PMS', '2027-01-10'::date, '2027-01-12'::date, 'OPTION', 2000.00
         )`,
        [crypto.randomUUID(), tenantId, `OPT_O_${suf}`.slice(0, 16), pId, catOtaId, rpBarId],
      );
      const grp2Id = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.group_block_master
           (group_id, tenant_id, group_code, group_name, organizer_cari_id, arrival_date, departure_date, block_status, category_id, allocated_rooms)
         VALUES ($1::uuid, $2::uuid, $3, 'OTA Grp', $4::uuid, '2027-01-10'::date, '2027-01-12'::date, 'DEFINITE', $5::uuid, 2)`,
        [grp2Id, tenantId, `GO_${suf}`.slice(0, 16), cariId, catOtaId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, group_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, $7::uuid, $8::uuid, 'GROUP', '2027-01-10'::date, '2027-01-12'::date, 'CONFIRMED', 2000.00
         )`,
        [crypto.randomUUID(), tenantId, `GP_${suf}`.slice(0, 16), pId, grp2Id, catOtaId, unitOta6, rpBarId],
      );
      await client.query(
        `INSERT INTO public.b2b_allotment_daily_block
           (tenant_id, to_contract_id, category_id, stay_date, allotment_type, allocated_rooms, sold_rooms, release_days_before, stop_sell)
         VALUES ($1::uuid, $2::uuid, $3::uuid, '2027-01-10'::date, 'GUARANTEE', 2, 1, 7, false)`,
        [tenantId, toContractId, catOtaId],
      );
    });
    await hkRepo.createWorkOrder(tenantId, {
      unitId: unitOta1,
      woPriority: 'HIGH',
      holdClassification: 'OOO',
      issueDescription: 'Dated bathroom tile repair',
      oooStartDate: '2027-01-10',
      oooEndDate: '2027-01-11',
      actorUserId: adminUserId,
    });
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catOtaId,
      startDate: startHorizon,
      endDate: '2027-01-11',
      singleRate: 2500,
      doubleRate: 3000,
    });

    const firstAri = await otaRepo.pushAriInventoryUpdate(tenantId, otaChannelId, {
      startDate: startHorizon,
      days: 2,
    });
    expect(firstAri.ariItems[0]?.dailyAvailability.map((d) => ({ date: d.stayDate, avail: d.availableUnits }))).toEqual([
      { date: '2027-01-10', avail: 1 },
      { date: '2027-01-11', avail: 3 },
    ]);

    // Delta ARI immediately after with ZERO changes => skippedUnchanged = true, deltaCellsCount = 0, outboxId = null
    const unchangedDelta = await otaRepo.pushAriInventoryUpdate(tenantId, otaChannelId, {
      startDate: startHorizon,
      days: 2,
      deltaOnly: true,
    });
    expect(unchangedDelta.skippedUnchanged).toBe(true);
    expect(unchangedDelta.deltaCellsCount).toBe(0);
    expect(unchangedDelta.outboxId).toBeNull();

    // Update ONLY 2027-01-11 rate -> deltaOnly pushes ONLY the changed 2027-01-11 cell!
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catOtaId,
      startDate: '2027-01-11',
      endDate: '2027-01-11',
      singleRate: 2700,
      doubleRate: 3400,
    });
    const changedDelta = await otaRepo.pushAriInventoryUpdate(tenantId, otaChannelId, {
      startDate: startHorizon,
      days: 2,
      deltaOnly: true,
    });
    expect(changedDelta.skippedUnchanged).toBe(false);
    expect(changedDelta.deltaCellsCount).toBe(1);
    expect(changedDelta.ariItems[0]?.dailyAvailability).toHaveLength(1);
    expect(changedDelta.ariItems[0]?.dailyAvailability[0]?.stayDate).toBe('2027-01-11');
    expect(changedDelta.ariItems[0]?.dailyAvailability[0]?.doubleRateTry).toBe('3400.00');

    // SanTSG OpenTravel client: rejects missing credentials, emits standard OTA_HotelAvailNotifRQ, sends auth headers, and parses structured <Errors>
    const otaClient = new HttpSanTsgTourVisioAndOtaClient();
    await expect(
      otaClient.pushOtaHotelAvailNotifXml({
        endpointUrl: santsgMockUrl,
        hotelCode: 'HTL04',
        unitCategoryCode: 'DLX',
        dateRange: { start: '2027-01-10', end: '2027-01-11' },
        bookingLimit: 3,
        rateAmountTry: '3400.00',
      }),
    ).rejects.toThrow(/OTA_AUTH_CREDENTIAL_REQUIRED/);

    // Note santsgMockResponseXml contains <HotelName>Error-Free Resort</HotelName> AND <Success/>: structured parser MUST acknowledge!
    const okWire = await otaClient.pushOtaHotelAvailNotifXml({
      endpointUrl: santsgMockUrl,
      hotelCode: 'HTL04',
      unitCategoryCode: 'DLX',
      dateRange: { start: '2027-01-10', end: '2027-01-11' },
      bookingLimit: 3,
      rateAmountTry: '3400.00',
      apiKey: 'secret-santsg-api-key',
      bearerToken: 'secret-santsg-bearer',
    });
    expect(okWire.acknowledged).toBe(true);
    expect(okWire.otaXmlEnvelope).toContain('<OTA_HotelAvailNotifRQ');
    expect(okWire.otaXmlEnvelope).not.toContain('<OTA_Envelope>');
    expect(capturedSantsgRequests[0]?.headers['authorization']).toBe('Bearer secret-santsg-bearer');
    expect(capturedSantsgRequests[0]?.headers['x-api-key']).toBe('secret-santsg-api-key');

    // Structured <Errors><Error Code="320" ShortText="Invalid InvTypeCode"/></Errors> MUST set acknowledged = false & extract structured error
    santsgNextResponseXml =
      '<?xml version="1.0" encoding="UTF-8"?><OTA_HotelAvailNotifRS xmlns="http://www.opentravel.org/OTA/2003/05" Version="1.006"><Errors><Error Code="320" Type="3" ShortText="Invalid InvTypeCode"/></Errors></OTA_HotelAvailNotifRS>';
    const errWire = await otaClient.pushOtaHotelAvailNotifXml({
      endpointUrl: santsgMockUrl,
      hotelCode: 'HTL04',
      unitCategoryCode: 'BAD',
      dateRange: { start: '2027-01-10', end: '2027-01-11' },
      bookingLimit: 0,
      rateAmountTry: '3400.00',
      apiKey: 'secret-santsg-api-key',
    });
    expect(errWire.acknowledged).toBe(false);
    expect(errWire.errors).toEqual([{ code: '320', type: '3', message: 'Invalid InvTypeCode' }]);
  });
});
