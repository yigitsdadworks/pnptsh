import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { renderToHtml } from '@panoptesh/ui';
import { createPanopteshPortalServer } from '../portal-server.js';
import { LiveFolioBillingPanel, LiveReservationLifecyclePanel } from '../screens/LiveCorePmsSpinePanels.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-3 Sprint 01 — Fix JS/Server Crashes, Core PMS Rewire, Atomic Date-Shift Moves & Partial Folio Splits', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';

  const tenantKey = `w3s01_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w3s01_admin_${suf}`;
  const adminPin = '357913';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const stdCatId = crypto.randomUUID();
  const suiteCatId = crypto.randomUUID();
  const unit801Id = crypto.randomUUID();
  const unit802Id = crypto.randomUUID();
  const unit803Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();

  let createdResId = '';
  let createdProfileId = '';
  let createdPnr = '';
  let createdChargeEntryId = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave3-sprint01-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-10-05'::date)`,
        [tenantId, `W3S01_${suf}`, `Wave3 Sprint01 Resort ${suf}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave3 Sprint01 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `88${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave3 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W3B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Standard Thermal', 2, 2),
           ($2::uuid, $3::uuid, $5, 'Deluxe Thermal Suite', 3, 2)`,
        [stdCatId, suiteCatId, tenantId, `STD_${suf}`, `STE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, '801', $6::uuid, 8, 'SEC-8', $7::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $4::uuid, $5::uuid, '802', $6::uuid, 8, 'SEC-8', $8::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $4::uuid, $5::uuid, '803', $6::uuid, 8, 'SEC-8', $7::uuid, 'VACANT', 'DIRTY')`,
        [unit801Id, unit802Id, unit803Id, tenantId, vknId, blockId, stdCatId, suiteCatId],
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
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Wave3', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      for (const stayDate of ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
           VALUES
             ($1::uuid, $2::uuid, $3::uuid, $5::date, 3000.00, 4000.00, 1000.00),
             ($1::uuid, $2::uuid, $4::uuid, $5::date, 5000.00, 6000.00, 1500.00)`,
          [tenantId, rpId, stdCatId, suiteCatId, stayDate],
        );
      }
    });

    await iamRepo.upsertStaffUser(tenantKey, {
      username: adminUsername,
      fullName: 'Wave3 Sprint01 Admin',
      roleCode: 'SUPER_ADMIN',
      departmentNo: 1,
      pinCode: adminPin,
      isActive: true,
    });

    server = createPanopteshPortalServer();
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId: tenantKey, actorId: adminUsername, pinCode: adminPin }),
    });
    expect(loginRes.status).toBe(200);
    adminCookie = extractSessionCookie(loginRes.headers.get('set-cookie'));
    expect(adminCookie).toContain('panoptesh_session=');

    // Create a confirmed reservation on Unit 801 (2026-10-05 -> 2026-10-07)
    const created = await resRepo.createReservation(tenantKey, {
      guest: {
        firstName: 'Selin',
        lastName: 'Demir',
        citizenshipCountry: 'TR',
        tcknOrPassport: '12345678950',
      },
      unitId: unit801Id,
      categoryId: stdCatId,
      ratePlanId: rpId,
      arrivalDate: '2026-10-05',
      departureDate: '2026-10-07',
      adultCount: 2,
      boardBasisCode: 'BB',
      agreedTotalTry: 8000,
    });
    createdResId = created.reservation_id;
    createdProfileId = created.primary_profile_id;
    createdPnr = created.pnr_code;
  });

  afterAll(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver.withTransaction(async (client) => {
      await client.query(`SET LOCAL session_replication_role = 'replica'`);
      await client.query(`DELETE FROM public.iam_staff_user WHERE username = $1`, [adminUsername]);
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_stay_segment WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_daily_rate_restriction_grid WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.rms_rate_plan WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.package_wrapper WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tenantId]);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  it('W3-1.1: Zero occurrences of undeclared getCurrentScreenCode or opsRepoForQuote in client/gateway sources', () => {
    const repoRoot = fs.existsSync(path.join(process.cwd(), 'packages/ui/src/hospitality-client-runtime.ts'))
      ? process.cwd()
      : path.resolve(process.cwd(), '../..');
    const clientRuntimePath = path.join(repoRoot, 'packages/ui/src/hospitality-client-runtime.ts');
    const gatewayPath = path.join(repoRoot, 'apps/edge-api-server/src/http-rpc-gateway.ts');
    const clientSrc = fs.readFileSync(clientRuntimePath, 'utf8');
    const gatewaySrc = fs.readFileSync(gatewayPath, 'utf8');

    expect(clientSrc).not.toContain('getCurrentScreenCode');
    expect(clientSrc).toContain('detectActiveScreenCode()');
    expect(gatewaySrc).not.toContain('opsRepoForQuote');
  });

  it('W3-1.2a: Check-in via /api/core-pms/reservations/:id/status (targetStatus) & HK update via /api/core-pms/units/:unitId/hk-status', async () => {
    const ciRes = await fetch(`${baseUrl}/api/core-pms/reservations/${createdResId}/status?tenantId=${tenantKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        targetStatus: 'CHECKED_IN',
        tcknOrPassport: '12345678950',
        birthDate: '1990-05-15',
        fatherName: 'Ahmet',
        motherName: 'Fatma',
      }),
    });
    const ciData = (await ciRes.json()) as { ok: boolean; reservation?: { reservation_status: string } };
    expect(ciRes.status).toBe(200);
    expect(ciData.ok).toBe(true);
    expect(ciData.reservation?.reservation_status).toBe('CHECKED_IN');

    // Update Unit 803 from DIRTY -> INSPECTED via /api/core-pms/units/803/hk-status
    const hkRes = await fetch(`${baseUrl}/api/core-pms/units/803/hk-status?tenantId=${tenantKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ tenantId: tenantKey, hkConditionStatus: 'INSPECTED' }),
    });
    const hkData = (await hkRes.json()) as { ok: boolean; unit?: { hk_condition_status: string } };
    expect(hkRes.status).toBe(200);
    expect(hkData.ok).toBe(true);
    expect(hkData.unit?.hk_condition_status).toBe('INSPECTED');

    const pgHk = await driver.withTenantTransaction(tenantId, (client) =>
      client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit803Id],
      ),
    );
    expect(pgHk.rows[0]?.hk_condition_status).toBe('INSPECTED');
  });

  it('W3-1.3a: POST /api/core-pms/reservations/:id/move-room honors BOTH targetUnitId and checkOutDate atomically in PG', async () => {
    const moveRes = await fetch(`${baseUrl}/api/core-pms/reservations/${createdResId}/move-room?tenantId=${tenantKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        targetUnitId: unit802Id,
        checkInDate: '2026-10-05',
        checkOutDate: '2026-10-09',
        recalculateRate: true,
        reason: 'Suite upgrade + 2-night extension',
      }),
    });
    const moveData = (await moveRes.json()) as { ok: boolean; targetUnitId?: string; previousUnitId?: string };
    expect(moveRes.status).toBe(200);
    expect(moveData.ok).toBe(true);
    expect(moveData.targetUnitId).toBe(unit802Id);

    const pgCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const rm = await client.query<{
        assigned_unit_id: string;
        arrival_date: string;
        departure_date: string;
      }>(
        `SELECT assigned_unit_id::text,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, createdResId],
      );
      const oldUnit = await client.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit801Id],
      );
      return { rm: rm.rows[0], oldUnit: oldUnit.rows[0] };
    });

    expect(pgCheck.rm?.assigned_unit_id).toBe(unit802Id);
    expect(pgCheck.rm?.arrival_date).toBe('2026-10-05');
    expect(pgCheck.rm?.departure_date).toBe('2026-10-09');
    expect(pgCheck.oldUnit?.fo_occupancy_status).toBe('VACANT');
    expect(pgCheck.oldUnit?.hk_condition_status).toBe('DIRTY');
  });

  it('W3-1.2b: GET /api/core-pms/tape-chart-grid & POST /api/core-pms/profiles/:id read/write live PostgreSQL', async () => {
    const gridRes = await fetch(
      `${baseUrl}/api/core-pms/tape-chart-grid?tenantId=${tenantKey}&startDate=2026-10-05&days=6`,
      { headers: { Cookie: adminCookie } },
    );
    const gridData = (await gridRes.json()) as {
      ok: boolean;
      dateColumns: Array<{ date: string; occPct: string }>;
      rows: Array<{ unitCode: string; bookings: Array<{ resId: string; checkOutDate: string }> }>;
    };
    expect(gridRes.status).toBe(200);
    expect(gridData.ok).toBe(true);
    expect(gridData.dateColumns.length).toBe(6);
    const row802 = gridData.rows.find((r) => r.unitCode === '802');
    expect(row802).toBeDefined();
    expect(row802?.bookings.some((b) => b.resId === createdResId && b.checkOutDate === '2026-10-09')).toBe(true);

    const profRes = await fetch(`${baseUrl}/api/core-pms/profiles/${createdProfileId}?tenantId=${tenantKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        reservationId: createdResId,
        guestName: 'Selin Demir-Kaya',
        vipTier: 'VIP_GOLD',
        specialTrace: 'Hypoallergenic thermal pillows requested',
      }),
    });
    const profData = (await profRes.json()) as { ok: boolean; profile?: { last_name: string; vip_loyalty_tier: string } };
    expect(profRes.status).toBe(200);
    expect(profData.ok).toBe(true);
    expect(profData.profile?.last_name).toBe('Demir-Kaya');
    expect(profData.profile?.vip_loyalty_tier).toBe('VIP_GOLD');

    const pgProf = await driver.withTenantTransaction(tenantId, async (client) => {
      const p = await client.query<{ last_name: string; vip_loyalty_tier: string }>(
        `SELECT last_name, vip_loyalty_tier FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, createdProfileId],
      );
      const r = await client.query<{ special_requests: string | null }>(
        `SELECT special_requests FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, createdResId],
      );
      return { profile: p.rows[0], res: r.rows[0] };
    });
    expect(pgProf.profile?.last_name).toBe('Demir-Kaya');
    expect(pgProf.profile?.vip_loyalty_tier).toBe('VIP_GOLD');
    expect(pgProf.res?.special_requests).toBe('Hypoallergenic thermal pillows requested');
  });

  it('W3-1.2c & W3-1.3b: POST /api/core-pms/folio/charges + partial SPLIT_PERCENT (40%) & SPLIT_AMOUNT (250 TRY) with balanced GLs', async () => {
    // Post 1000.00 TRY charge via /api/core-pms/folio/charges
    const chargeRes = await fetch(`${baseUrl}/api/core-pms/folio/charges?tenantId=${tenantKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        tenantId: tenantKey,
        roomNumber: '802',
        windowNumber: 1,
        departmentCode: 'THERMAL_SPA',
        amountTry: '1000.00',
        description: 'Thermal Private Family Bath Package',
      }),
    });
    const chargeData = (await chargeRes.json()) as { ok: boolean; entry?: { entry_id: string } };
    expect(chargeRes.status).toBe(201);
    expect(chargeData.ok).toBe(true);
    expect(chargeData.entry?.entry_id).toBeTruthy();
    createdChargeEntryId = chargeData.entry!.entry_id;

    // 1. Split 40% to Window 2 -> 400.00 TRY to W2, 600.00 TRY remaining net on W1
    const splitPctRes = await fetch(
      `${baseUrl}/api/core-pms/folio/entries/${createdChargeEntryId}/transfer?tenantId=${tenantKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          tenantId: tenantKey,
          targetWindowNumber: 2,
          operationMode: 'SPLIT_PERCENT',
          splitPercent: 40,
          reason: '40% corporate split',
        }),
      },
    );
    const splitPctData = (await splitPctRes.json()) as {
      ok: boolean;
      operationMode?: string;
      transferredGrossTry?: string;
      remainingGrossTry?: string;
    };
    expect(splitPctRes.status).toBe(200);
    expect(splitPctData.ok).toBe(true);
    expect(splitPctData.operationMode).toBe('SPLIT_PERCENT');
    expect(splitPctData.transferredGrossTry).toBe('400.00');
    expect(splitPctData.remainingGrossTry).toBe('600.00');

    // 2. Split 250.00 TRY to Window 3 -> 250.00 TRY to W3, 350.00 TRY remaining net on W1
    const splitAmtRes = await fetch(
      `${baseUrl}/api/core-pms/folio/entries/${createdChargeEntryId}/transfer?tenantId=${tenantKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          tenantId: tenantKey,
          targetWindowNumber: 3,
          operationMode: 'SPLIT_AMOUNT',
          amountTry: '250.00',
          reason: '250 TRY sharer split',
        }),
      },
    );
    const splitAmtData = (await splitAmtRes.json()) as {
      ok: boolean;
      operationMode?: string;
      transferredGrossTry?: string;
      remainingGrossTry?: string;
    };
    expect(splitAmtRes.status).toBe(200);
    expect(splitAmtData.ok).toBe(true);
    expect(splitAmtData.operationMode).toBe('SPLIT_AMOUNT');
    expect(splitAmtData.transferredGrossTry).toBe('250.00');
    expect(splitAmtData.remainingGrossTry).toBe('350.00');

    // Verify per-window net AR balances AND overall double-entry balance directly in PostgreSQL
    const ledgerAudit = await driver.withTenantTransaction(tenantId, async (client) => {
      const winBals = await client.query<{ window_number: number; net_ar_try: string }>(
        `SELECT fw.window_number,
                COALESCE(SUM(le.debit_amount_try - le.credit_amount_try), 0)::numeric(18,2)::text AS net_ar_try
           FROM public.folio_window fw
           LEFT JOIN public.folio_ledger_entry le
             ON le.folio_window_id = fw.folio_window_id
            AND le.logo_gl_account_code LIKE '120.01.%'
          WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid
          GROUP BY fw.window_number
          ORDER BY fw.window_number ASC`,
        [tenantId, createdResId],
      );
      const spaW1Net = await client.query<{ net_spa_w1: string }>(
        `SELECT COALESCE(SUM(le.debit_amount_try - le.credit_amount_try), 0)::numeric(18,2)::text AS net_spa_w1
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE le.tenant_id = $1::uuid
            AND fw.reservation_id = $2::uuid
            AND fw.window_number = 1
            AND le.logo_gl_account_code LIKE '120.01.%'
            AND (le.entry_id = $3::uuid OR le.reverses_entry_id = $3::uuid)`,
        [tenantId, createdResId, createdChargeEntryId],
      );
      const glImbalance = await client.query<{ imbalance: string }>(
        `SELECT COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE -gross_amount_try END), 0)::numeric(18,2)::text AS imbalance
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      return { winBals: winBals.rows, spaW1Net: spaW1Net.rows[0]?.net_spa_w1, imbalance: glImbalance.rows[0]?.imbalance };
    });

    const balByWin = new Map(ledgerAudit.winBals.map((r) => [r.window_number, r.net_ar_try]));
    expect(ledgerAudit.spaW1Net).toBe('350.00');
    expect(balByWin.get(2)).toBe('400.00');
    expect(balByWin.get(3)).toBe('250.00');
    expect(ledgerAudit.imbalance).toBe('0.00');
  });

  it('W3-1.2d: Legacy /api/pms/folio-settle-payment & /api/pms/folio-void-rebate return HTTP 410 GONE_USE_CORE_PMS', async () => {
    const settleRes = await fetch(`${baseUrl}/api/pms/folio-settle-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ folioId: 'FOL-TEST', amountTry: '100.00' }),
    });
    const settleData = (await settleRes.json()) as { ok: boolean; error?: string };
    expect(settleRes.status).toBe(410);
    expect(settleData.ok).toBe(false);
    expect(settleData.error).toBe('GONE_USE_CORE_PMS');

    const voidRes = await fetch(`${baseUrl}/api/pms/folio-void-rebate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ folioId: 'FOL-TEST', lineId: 'LINE-1' }),
    });
    const voidData = (await voidRes.json()) as { ok: boolean; error?: string };
    expect(voidRes.status).toBe(410);
    expect(voidData.ok).toBe(false);
    expect(voidData.error).toBe('GONE_USE_CORE_PMS');
  });

  it('W3-1.3c: LiveCorePmsSpinePanels renders 120.01.002 entries, W1–W8 payment selector, supervisor-PIN void form, and CHECKED_IN move-room action', () => {
    const ledgerVNode = LiveFolioBillingPanel({
      liveState: {
        folioSummaries: [
          {
            folio_window_id: 'fw-2',
            reservation_id: createdResId,
            pnr_code: createdPnr,
            guest_name: 'Selin Demir-Kaya',
            unit_number: '802',
            window_number: 2,
            total_debits_try: '400.00',
            total_credits_try: '0.00',
            balance_try: '400.00',
          },
        ],
        folioEntries: [
          {
            entry_id: 'entry-sub-002',
            folio_window_id: 'fw-2',
            business_date: '2026-10-05',
            pnr_code: createdPnr,
            unit_number: '802',
            trx_code: 'THERMAL_SPA',
            logo_gl_account_code: '120.01.002',
            net_amount_try: '363.64',
            kdv_amount_try: '36.36',
            konaklama_tax_amt_try: '0.00',
            debit_amount_try: '400.00',
            credit_amount_try: '0.00',
            description: 'Thermal Bath Sub-Account 120.01.002',
            reference_no: 'REF-002',
          },
        ],
        reservations: [],
      } as unknown as Parameters<typeof LiveFolioBillingPanel>[0]['liveState'],
    });
    const ledgerHtml = renderToHtml(ledgerVNode);
    expect(ledgerHtml).toContain('Thermal Bath Sub-Account 120.01.002');
    expect(ledgerHtml).toContain('data-testid="payment-window-select"');
    expect(ledgerHtml).toContain('name="windowNumber"');
    expect(ledgerHtml).toContain('Window 8 (W8)');
    expect(ledgerHtml).toContain('name="supervisorPin"');
    expect(ledgerHtml).toContain('name="reasonCode"');
    expect(ledgerHtml).toContain('data-testid="inline-void-form-entry-sub-002"');

    const resBoardVNode = LiveReservationLifecyclePanel({
      liveState: {
        pgReservations: [
          {
            reservation_id: createdResId,
            pnr_code: createdPnr,
            guest_first_name: 'Selin',
            guest_last_name: 'Demir-Kaya',
            guest_citizenship: 'TR',
            guest_tckn: '12345678950',
            arrival_date: '2026-10-05',
            departure_date: '2026-10-09',
            reservation_status: 'CHECKED_IN',
            assigned_unit_id: unit802Id,
            unit_number: '802',
            block_code: 'W3B',
            agreed_total_try: '24000.00',
          },
        ],
        facilityTopology: {
          units: [
            { unit_id: unit801Id, block_code: 'W3B', unit_number: '801', fo_occupancy_status: 'VACANT', hk_condition_status: 'DIRTY' },
            { unit_id: unit802Id, block_code: 'W3B', unit_number: '802', fo_occupancy_status: 'OCCUPIED', hk_condition_status: 'INSPECTED' },
          ],
        },
        guestProfiles: [],
      } as unknown as Parameters<typeof LiveReservationLifecyclePanel>[0]['liveState'],
    });
    const resBoardHtml = renderToHtml(resBoardVNode);
    expect(resBoardHtml).toContain(`/api/core-pms/reservations/${encodeURIComponent(createdResId)}/move-room`);
    expect(resBoardHtml).toContain('name="targetUnitId"');
    expect(resBoardHtml).not.toContain(`/api/core-pms/reservations/${encodeURIComponent(createdResId)}/modify`);
  });
});
