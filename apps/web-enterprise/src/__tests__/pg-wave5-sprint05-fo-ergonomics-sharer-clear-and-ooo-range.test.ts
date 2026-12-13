import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CoreStaffIamRepository,
  HkInterlockError,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { renderToHtml, getHospitalityInteractiveClientScript } from '@panoptesh/ui';
import { createPanopteshPortalServer } from '../portal-server.js';
import { LiveFolioBillingPanel } from '../screens/LiveCorePmsSpinePanels.js';
import { TapeChartScreen } from '../screens/PMSScreens.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-5 Sprint 05 — FO Tape Chart Ergonomics, Walk-In Check-In, Profile Sharer Clear/DOB, Partial Inline Folio Move & Future-Arrival OOO Guard', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';

  const tenantKey = `w5s05_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w5s05_gm_${suf}`;
  const adminPin = '591374';
  const businessDate = '2026-11-10';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitWalkInId = crypto.randomUUID(); // Room 501 — VACANT + INSPECTED (for Walk-In)
  const unitAvailMoveId = crypto.randomUUID(); // Room 502 — VACANT + INSPECTED (for Room Move dropdown)
  const unitDirtyId = crypto.randomUUID(); // Room 503 — VACANT + DIRTY (excluded from available)
  const unitFutureOooId = crypto.randomUUID(); // Room 504 — VACANT + INSPECTED (for Future-Arrival OOO guard)
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();

  let walkInResId = '';
  let walkInProfileId = '';
  let splitEntryId = '';
  let futureArrivalResId = '';
  let futureArrivalPnr = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave5-sprint05-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W5S05_${suf}`, `Wave5 Sprint05 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Sprint05 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave5 Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `W5B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 3, 2)`,
        [catId, tenantId, `STE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $5::uuid, $6::uuid, '501', $7::uuid, 5, 'SEC-5', $8::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $5::uuid, $6::uuid, '502', $7::uuid, 5, 'SEC-5', $8::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $5::uuid, $6::uuid, '503', $7::uuid, 5, 'SEC-5', $8::uuid, 'VACANT', 'DIRTY'),
           ($4::uuid, $5::uuid, $6::uuid, '504', $7::uuid, 5, 'SEC-5', $8::uuid, 'VACANT', 'INSPECTED')`,
        [unitWalkInId, unitAvailMoveId, unitDirtyId, unitFutureOooId, tenantId, vknId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB')`,
        [pkgId, tenantId, `PKG_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 0.00, 7, 'FIRST_NIGHT', 100.00)`,
        [polId, tenantId, `POL_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Walk-In', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Front Desk', 5, 'ROOMS', 'CC-FO-05')`,
        [profitCenterId, tenantId, vknId, `FO_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
         SELECT $1::uuid, $2::uuid, $3::uuid, d::date, 4500.00, 5200.00, 1200.00
           FROM generate_series('2026-11-10'::date, '2026-11-25'::date, interval '1 day') AS d`,
        [tenantId, rpId, catId],
      );
    });

    await iamRepo.upsertStaffUser(tenantId, {
      username: adminUsername,
      fullName: 'Wave5 GM Operator',
      roleCode: 'GENERAL_MANAGER',
      departmentCode: 'EXEC',
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
    });

    // Seed a future CONFIRMED arrival on Room 504 (2026-11-15..2026-11-18, > businessDate 2026-11-10)
    const futureRes = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Defne',
        lastName: 'Gelecek',
        citizenshipCountry: 'TR',
        tcknOrPassport: '12345678901',
        birthDate: '1991-03-14',
      },
      unitId: unitFutureOooId,
      categoryId: catId,
      ratePlanId: rpId,
      channelSourceCode: 'DIRECT_PMS',
      arrivalDate: '2026-11-15',
      departureDate: '2026-11-18',
      adultCount: 2,
      boardBasisCode: 'BB',
    });
    futureArrivalResId = futureRes.reservation_id;
    futureArrivalPnr = futureRes.pnr_code;

    server = createPanopteshPortalServer();
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId,
        actorId: adminUsername,
        pinCode: adminPin,
      }),
    });
    expect(loginRes.status).toBe(200);
    adminCookie = extractSessionCookie(loginRes.headers.get('set-cookie'));
    expect(adminCookie).toContain('panoptesh_session=');
  }, 60_000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver
      .withTransaction(async (client) => {
        await client.query(`DELETE FROM public.iam_staff_user WHERE username = $1`, [adminUsername]);
      })
      .catch(() => {});
    await driver.close();
  }, 30_000);

  it('1. GET /api/core-pms/units/available returns only live Vacant+Inspected units & supports excludeUnitId', async () => {
    const res = await fetch(`${baseUrl}/api/core-pms/units/available?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Cookie: adminCookie },
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      units: Array<{ unitId: string; unitNumber: string; hkConditionStatus: string; foOccupancyStatus: string; categoryName: string }>;
      ratePlans: Array<{ ratePlanId: string; ratePlanCode: string }>;
      businessDate: string;
    };
    expect(json.ok).toBe(true);
    expect(json.businessDate).toBe(businessDate);
    const unitNumbers = json.units.map((u) => u.unitNumber);
    expect(unitNumbers).toContain('501');
    expect(unitNumbers).toContain('502');
    // Room 503 is DIRTY and Room 504 is RESERVED — neither may be listed as Vacant + Inspected
    expect(unitNumbers).not.toContain('503');
    expect(unitNumbers).not.toContain('504');
    expect(json.units.every((u) => u.foOccupancyStatus === 'VACANT' && u.hkConditionStatus === 'INSPECTED')).toBe(true);
    expect(json.ratePlans.some((rp) => rp.ratePlanId === rpId)).toBe(true);

    // Verify excludeUnitId excludes current unit for Room Move dropdown
    const exclRes = await fetch(
      `${baseUrl}/api/core-pms/units/available?tenantId=${encodeURIComponent(tenantKey)}&excludeUnitId=${encodeURIComponent(unitWalkInId)}`,
      { headers: { Cookie: adminCookie } },
    );
    const exclJson = (await exclRes.json()) as { units: Array<{ unitId: string }> };
    expect(exclJson.units.some((u) => u.unitId === unitWalkInId)).toBe(false);
    expect(exclJson.units.some((u) => u.unitId === unitAvailMoveId)).toBe(true);
  });

  it('2. POST /api/core-pms/walk-in atomically creates golden_profile + reservation_master + CHECKED_IN stay + OCCUPIED unit + KBS outbox, and UI renders Walk-In & Room Move dropdown', async () => {
    const res = await fetch(`${baseUrl}/api/core-pms/walk-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        guestName: 'Kerem Walkin',
        tcknOrPassport: '23456789012',
        birthDate: '1988-06-20',
        citizenshipCountry: 'TR',
        gender: 'M',
        unitId: unitWalkInId,
        departureDate: '2026-11-12',
        ratePlanId: rpId,
        adultCount: 2,
        childCount: 0,
      }),
    });
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      ok: boolean;
      reservationId: string;
      profileId: string;
      pnrCode: string;
      assignedUnitId: string;
      assignedUnitNumber: string;
      status: string;
    };
    expect(json.ok).toBe(true);
    expect(json.status).toBe('CHECKED_IN');
    expect(json.assignedUnitId).toBe(unitWalkInId);
    expect(json.assignedUnitNumber).toBe('501');
    walkInResId = json.reservationId;
    walkInProfileId = json.profileId;

    // Verify live PostgreSQL rows: reservation_master, physical_unit, reservation_stay_occupant, integration_transactional_outbox
    await driver.withTenantTransaction(tenantId, async (client) => {
      const rm = await client.query<{ reservation_status: string; channel_source_code: string }>(
        `SELECT reservation_status, channel_source_code FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, walkInResId],
      );
      expect(rm.rows[0]?.reservation_status).toBe('CHECKED_IN');
      expect(rm.rows[0]?.channel_source_code).toBe('WALK_IN');

      const pu = await client.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitWalkInId],
      );
      expect(pu.rows[0]?.fo_occupancy_status).toBe('OCCUPIED');

      const occ = await client.query<{ occupant_status: string; kbs_arrival_status: string }>(
        `SELECT occupant_status, kbs_arrival_status FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND profile_id = $3::uuid`,
        [tenantId, walkInResId, walkInProfileId],
      );
      expect(occ.rows[0]?.occupant_status).toBe('IN_HOUSE');
      expect(occ.rows[0]?.kbs_arrival_status).toBe('QUEUED');

      const kbs = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system LIKE 'KBS%'`,
        [tenantId],
      );
      expect(Number(kbs.rows[0]?.cnt ?? 0)).toBeGreaterThanOrEqual(1);
    });

    // Verify Room 501 is no longer returned by GET /api/core-pms/units/available
    const availAfter = await fetch(`${baseUrl}/api/core-pms/units/available?tenantId=${encodeURIComponent(tenantKey)}`, {
      headers: { Cookie: adminCookie },
    });
    const availAfterJson = (await availAfter.json()) as { units: Array<{ unitId: string }> };
    expect(availAfterJson.units.some((u) => u.unitId === unitWalkInId)).toBe(false);

    // Verify UI SSR & Client Runtime contain Walk-In button/modal and Room Move select dropdown
    const tapeHtml = renderToHtml(TapeChartScreen({}));
    expect(tapeHtml).toContain('data-testid="pms-walk-in-checkin-btn"');
    expect(tapeHtml).toContain('+ Walk-In Check-In');
    const runtimeJs = getHospitalityInteractiveClientScript();
    expect(runtimeJs).toContain('room-modal-move-target-select');
    expect(runtimeJs).toContain('/api/core-pms/units/available');
    expect(runtimeJs).toContain('openWalkInModal');
    expect(runtimeJs).toContain('/api/core-pms/walk-in');
  });

  it('3. POST /api/core-pms/profiles/:id computes real DOB completed_months_at_ref (7y 6m = 90) and clearing sharersRaw: "" removes accompanying sharers', async () => {
    // Attach a child sharer born 2019-05-10 for arrival 2026-11-10 -> exactly 7y 6m = 90 completed months
    const addRes = await fetch(`${baseUrl}/api/core-pms/profiles/${encodeURIComponent(walkInProfileId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        reservationId: walkInResId,
        sharers: [
          {
            firstName: 'Ela',
            lastName: 'Walkin',
            tcknOrPassport: '34567890123',
            citizenshipCountry: 'TR',
            birthDate: '2019-05-10',
          },
        ],
      }),
    });
    expect(addRes.status).toBe(200);
    const addJson = (await addRes.json()) as {
      ok: boolean;
      sharers: Array<{ profileId: string; firstName: string; completedMonthsAtRef: number }>;
    };
    expect(addJson.ok).toBe(true);
    expect(addJson.sharers).toHaveLength(1);
    expect(addJson.sharers[0]?.completedMonthsAtRef).toBe(90);

    // Confirm in PostgreSQL reservation_stay_occupant
    await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ completed_months_at_ref: number; profile_id: string }>(
        `SELECT completed_months_at_ref, profile_id::text
           FROM public.reservation_stay_occupant
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND profile_id <> $3::uuid`,
        [tenantId, walkInResId, walkInProfileId],
      );
      expect(q.rows).toHaveLength(1);
      expect(q.rows[0]?.completed_months_at_ref).toBe(90);
    });

    // Now clear accompanying sharers via sharersRaw: ""
    const clearRes = await fetch(`${baseUrl}/api/core-pms/profiles/${encodeURIComponent(walkInProfileId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        reservationId: walkInResId,
        sharersRaw: '',
      }),
    });
    expect(clearRes.status).toBe(200);
    const clearJson = (await clearRes.json()) as { ok: boolean; sharers: unknown[]; removedSharerCount: number };
    expect(clearJson.ok).toBe(true);
    expect(clearJson.sharers).toHaveLength(0);
    expect(clearJson.removedSharerCount).toBe(1);

    // Verify in PostgreSQL: accompanying sharer removed, primary guest preserved!
    await driver.withTenantTransaction(tenantId, async (client) => {
      const nonPrimary = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
           FROM public.reservation_stay_occupant
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND profile_id <> $3::uuid`,
        [tenantId, walkInResId, walkInProfileId],
      );
      expect(Number(nonPrimary.rows[0]?.cnt ?? -1)).toBe(0);

      const primary = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
           FROM public.reservation_stay_occupant
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND profile_id = $3::uuid`,
        [tenantId, walkInResId, walkInProfileId],
      );
      expect(Number(primary.rows[0]?.cnt ?? 0)).toBe(1);
    });
  });

  it('4. Inline partial-amount Folio Move (splitAmountTry) renders on PMS-05 and transfers exact partial TRY to Window 2 in PG', async () => {
    // Post a 1000.00 TRY charge to Window 1 of the Walk-In stay
    const posted = await folioRepo.postFolioCharge(tenantId, {
      reservationId: walkInResId,
      windowNumber: 1,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: 1000,
      applyAccommodationTax: false,
      description: 'Thermal Cure Session',
      referenceNo: 'SPA-501',
    });
    splitEntryId = posted.entry_id;

    // Verify LiveFolioBillingPanel renders the inline splitAmountTry input on the entry row
    const panelHtml = renderToHtml(
      LiveFolioBillingPanel({
        liveState: {
          folioEntries: [
            {
              entry_id: splitEntryId,
              reservation_id: walkInResId,
              pnr_code: 'PNR-TEST',
              unit_number: '501',
              window_number: 1,
              trx_code: 'SPA_THERMAL',
              logo_gl_account_code: '120.01.001',
              entry_direction: 'D',
              business_date: businessDate,
              net_amount_try: '909.09',
              kdv_amount_try: '90.91',
              konaklama_tax_amt_try: '0.00',
              debit_amount_try: '1000.00',
              credit_amount_try: '0.00',
              gross_amount_try: '1000.00',
              description: 'Thermal Cure Session',
              created_at: new Date().toISOString(),
            },
          ],
          folioSummaries: [{ window_number: 1, balance_try: '1000.00' }],
          pgReservations: [{ reservation_id: walkInResId, pnr_code: 'PNR-TEST', guest_first_name: 'Kerem', guest_last_name: 'Walkin', unit_number: '501' }],
        } as unknown as Parameters<typeof LiveFolioBillingPanel>[0]['liveState'],
      }),
    );
    expect(panelHtml).toContain('name="splitAmountTry"');
    expect(panelHtml).toContain('data-testid="inline-folio-split-amount-input"');

    // Submit inline form payload with targetWindowNumber=2 & splitAmountTry="350.00" (no explicit operationMode)
    const xferRes = await fetch(`${baseUrl}/api/core-pms/folio/entries/${encodeURIComponent(splitEntryId)}/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        targetWindowNumber: '2',
        splitAmountTry: '350.00',
      }),
    });
    expect(xferRes.status).toBe(200);
    const xferJson = (await xferRes.json()) as {
      ok: boolean;
      operationMode: string;
      targetWindowNumber: number;
      transferredGrossTry: string;
      remainingGrossTry: string;
    };
    expect(xferJson.ok).toBe(true);
    expect(xferJson.operationMode).toBe('SPLIT_AMOUNT');
    expect(xferJson.targetWindowNumber).toBe(2);
    expect(xferJson.transferredGrossTry).toBe('350.00');
    expect(xferJson.remainingGrossTry).toBe('650.00');

    // Verify Window 2 balance is 350.00 TRY and Window 1 balance is 650.00 TRY in PostgreSQL
    await driver.withTenantTransaction(tenantId, async (client) => {
      const winQ = await client.query<{ window_number: number; net_balance: string }>(
        `SELECT fw.window_number,
                COALESCE(SUM(COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)), 0)::numeric(18,2)::text AS net_balance
           FROM public.folio_window fw
           LEFT JOIN public.folio_ledger_entry le
             ON le.tenant_id = fw.tenant_id
            AND le.folio_window_id = fw.folio_window_id
            AND (le.logo_gl_account_code LIKE '120.01.%' OR le.logo_gl_account_code LIKE '120.02.%')
          WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid
          GROUP BY fw.window_number
          ORDER BY fw.window_number ASC`,
        [tenantId, walkInResId],
      );
      const w1 = winQ.rows.find((r) => r.window_number === 1);
      const w2 = winQ.rows.find((r) => r.window_number === 2);
      expect(w1?.net_balance).toBe('650.00');
      expect(w2?.net_balance).toBe('350.00');
    });
  });

  it('5. CoreHkAndCmmsRepository.createWorkOrder (OOO) blocks future CONFIRMED arrival overlapping [oooStartDate..oooEndDate] with 409 unless forceOccupiedOverride: true', async () => {
    // Future CONFIRMED arrival on Room 504 is 2026-11-15..2026-11-18 (> businessDate 2026-11-10)
    // Case A: OOO window [2026-11-13..2026-11-16] overlaps arrival 2026-11-15 -> MUST throw 409 ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO
    let caughtErr: unknown = null;
    try {
      await hkRepo.createWorkOrder(tenantId, {
        unitId: unitFutureOooId,
        woPriority: 'HIGH',
        holdClassification: 'OOO',
        issueDescription: 'Scheduled bathroom tiling renovation',
        oooStartDate: '2026-11-13',
        oooEndDate: '2026-11-16',
      });
    } catch (err) {
      caughtErr = err;
    }
    expect(caughtErr).toBeInstanceOf(HkInterlockError);
    const interlockErr = caughtErr as HkInterlockError;
    expect(interlockErr.statusCode).toBe(409);
    expect(interlockErr.code).toBe('ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO');
    expect(interlockErr.message).toContain(futureArrivalPnr);
    expect(interlockErr.message).toContain('2026-11-15');

    // Also verify via HTTP endpoint POST /api/core-pms/cmms/work-orders -> 409
    const httpBlockRes = await fetch(`${baseUrl}/api/core-pms/cmms/work-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        unitId: unitFutureOooId,
        woPriority: 'HIGH',
        holdClassification: 'OOO',
        issueDescription: 'HTTP OOO overlap test',
        oooStartDate: '2026-11-14',
        oooEndDate: '2026-11-17',
      }),
    });
    expect(httpBlockRes.status).toBe(409);
    const httpBlockJson = (await httpBlockRes.json()) as { ok: boolean; error?: string; message?: string };
    expect(httpBlockJson.ok).toBe(false);
    expect(String(httpBlockJson.message || httpBlockJson.error || '')).toContain('ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO');

    // Case B: OOO with forceOccupiedOverride: true -> succeeds (201) and marks unit OUT_OF_ORDER
    const overrideRes = await fetch(`${baseUrl}/api/core-pms/cmms/work-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        unitId: unitFutureOooId,
        woPriority: 'HIGH',
        holdClassification: 'OOO',
        issueDescription: 'Emergency pipe burst override',
        oooStartDate: '2026-11-14',
        oooEndDate: '2026-11-17',
        forceOccupiedOverride: true,
        overrideReason: 'GM approved relocation of future arrival',
      }),
    });
    expect(overrideRes.status).toBe(201);
    const overrideJson = (await overrideRes.json()) as { ok: boolean; workOrder: { wo_id: string } };
    expect(overrideJson.ok).toBe(true);
    expect(overrideJson.workOrder.wo_id).toBeTruthy();

    await driver.withTenantTransaction(tenantId, async (client) => {
      const pu = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitFutureOooId],
      );
      expect(pu.rows[0]?.hk_condition_status).toBe('OUT_OF_ORDER');
    });
  });
});
