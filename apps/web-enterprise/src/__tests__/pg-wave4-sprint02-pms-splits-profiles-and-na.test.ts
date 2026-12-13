import crypto from 'node:crypto';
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
import {
  LiveFolioBillingPanel,
  LiveNightAuditPanel,
} from '../screens/LiveCorePmsSpinePanels.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

describe('Wave-4 Sprint 02 — Exact-TRY Split, Profile Sharers/Routing, Charge Auto-Route, Inline Void & Night Audit UI', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);

  let server: http.Server | null = null;
  let baseUrl = '';
  let adminCookie = '';
  let clerkCookie = '';

  const tenantKey = `w4s02_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const adminUsername = `w4s02_sup_${suf}`;
  const adminPin = '482913';
  const clerkUsername = `w4s02_clerk_${suf}`;
  const clerkPin = '246813';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit901Id = crypto.randomUUID();
  const unit902Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();

  let createdResId = '';
  let createdProfileId = '';
  let splitSourceEntryId = '';
  let voidTargetEntryId = '';
  let clerkUserId = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] =
      process.env['PANOPTESH_SESSION_HMAC_SECRET'] || 'wave4-sprint02-test-hmac-secret-32chars!!';

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-11-10'::date)`,
        [tenantId, `W4S02_${suf}`, `Wave4 Sprint02 Resort ${suf}`],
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
         VALUES ($1::uuid, $2::uuid, $3, 'Wave4 Sprint02 AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `84${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave4 Block', 'HOTEL_WING')`,
        [blockId, tenantId, `W4B_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Deluxe', 3, 2)`,
        [catId, tenantId, `DLX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, '901', $5::uuid, 9, 'SEC-9', $6::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, $4::uuid, '902', $5::uuid, 9, 'SEC-9', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unit901Id, unit902Id, tenantId, vknId, blockId, catId],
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
         VALUES ($1::uuid, $2::uuid, $3, 'BAR Wave4', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_${suf}`, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Front Desk Cashier', 5, 'ROOMS', 'CC-FO-01')`,
        [profitCenterId, tenantId, vknId, `FO_${suf}`],
      );
      for (const stayDate of ['2026-11-10', '2026-11-11', '2026-11-12']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 4000.00, 5000.00, 1200.00)`,
          [tenantId, rpId, catId, stayDate],
        );
      }
    });

    // Seed supervisor & non-supervisor front-desk clerk in test tenant
    await iamRepo.upsertStaffUser(tenantId, {
      username: adminUsername,
      fullName: 'Wave4 Duty Manager',
      roleCode: 'D05_FRONT_OFFICE_MANAGER',
      departmentCode: 'FO',
      pinCode: adminPin,
      supervisorOverrideCap: 50000,
    });
    const clerkInTenant = await iamRepo.upsertStaffUser(tenantId, {
      username: clerkUsername,
      fullName: 'Wave4 Front Desk Clerk',
      roleCode: 'D05_RECEPTIONIST_FRONT_DESK_AGENT',
      departmentCode: 'FO',
      pinCode: clerkPin,
      supervisorOverrideCap: 0,
    });
    clerkUserId = clerkInTenant.user_id;

    // Create & Check-In a reservation in test tenant
    const created = await resRepo.createReservation(tenantId, {
      pnrCode: `PNR-W402-${suf.slice(0, 4).toUpperCase()}`,
      guest: {
        firstName: 'Mehmet',
        lastName: 'Kaya',
        citizenshipCountry: 'TR',
        tcknOrPassport: '12345678902',
        mobilePhoneE164: '+905321112233',
        emailAddress: 'mehmet.kaya@example.com',
        birthDate: '1986-04-12',
        gender: 'M',
      },
      bookedCategoryId: catId,
      unitId: unit901Id,
      ratePlanId: rpId,
      arrivalDate: '2026-11-10',
      departureDate: '2026-11-13',
      adultsCount: 2,
      childrenCount: 0,
      agreedTotalTry: 15000,
    });
    createdResId = created.reservation_id;
    createdProfileId = created.primary_profile_id;

    await resRepo.transitionReservationStatus(tenantId, createdResId, 'CHECKED_IN', {
      tcknOrPassport: '12345678902',
      citizenshipCountry: 'TR',
      birthDate: '1986-04-12',
      gender: 'M',
      fatherName: 'Ali',
      motherName: 'Fatma',
    });

    // Seed a 1,000.00 TRY charge on Window 1 for SPLIT_BY_EXACT_TRY test
    const splitCharge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: createdResId,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: 1000,
      applyAccommodationTax: true,
      description: 'Room Night 1 for Exact-TRY Split',
    });
    splitSourceEntryId = splitCharge.entry_id;

    // Seed a 250.00 TRY charge on Window 1 for Inline Void test
    const voidCharge = await folioRepo.postFolioCharge(tenantId, {
      reservationId: createdResId,
      windowNumber: 1,
      trxCode: 'MINIBAR',
      grossAmountTry: 250,
      applyAccommodationTax: false,
      description: 'Minibar test charge for inline void',
    });
    voidTargetEntryId = voidCharge.entry_id;

    // Start live HTTP Portal Server
    server = createPanopteshPortalServer();
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Login supervisor
    const supLogin = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, actorId: adminUsername, pinCode: adminPin }),
    });
    expect(supLogin.status).toBe(200);
    adminCookie = extractSessionCookie(supLogin.headers.get('set-cookie'));
    expect(adminCookie).toContain('panoptesh_session=');

    // Login non-supervisor front-desk clerk
    const clerkLogin = await fetch(`${baseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId, actorId: clerkUsername, pinCode: clerkPin }),
    });
    expect(clerkLogin.status).toBe(200);
    clerkCookie = extractSessionCookie(clerkLogin.headers.get('set-cookie'));
    expect(clerkCookie).toContain('panoptesh_session=');
  }, 60000);

  afterAll(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
    await driver.withTransaction(async (client) => {
      await client.query(`SET LOCAL session_replication_role = 'replica'`);
      await client.query(`DELETE FROM public.iam_staff_user WHERE username IN ($1, $2)`, [adminUsername, clerkUsername]);
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  }, 30000);

  it('W4-2.1: SPLIT_BY_EXACT_TRY moves exactly 300.00 TRY to W2 and leaves 700.00 TRY on W1 in PostgreSQL', async () => {
    const res = await fetch(`${baseUrl}/api/core-pms/folio/entries/${encodeURIComponent(splitSourceEntryId)}/transfer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        tenantId,
        targetWindowNumber: 2,
        operationMode: 'SPLIT_BY_EXACT_TRY',
        amountTry: '300.00',
        reason: 'Guest requested 300 TRY on W2',
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(200);
    expect(json['ok']).toBe(true);
    expect(json['transferredGrossTry']).toBe('300.00');

    // Verify exact net balances per window directly in PostgreSQL
    const winBalances = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ window_number: number; net_balance_try: string }>(
        `SELECT fw.window_number,
                COALESCE(SUM(CASE WHEN le.logo_gl_account_code LIKE '120.01.%'
                                  THEN COALESCE(le.debit_amount_try, 0) - COALESCE(le.credit_amount_try, 0)
                                  ELSE 0 END), 0)::numeric(18,2)::text AS net_balance_try
           FROM public.folio_window fw
           LEFT JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
          WHERE fw.tenant_id = $1::uuid
            AND fw.reservation_id = $2::uuid
            AND le.trx_code IN ('ROOM_CHARGE', 'SPLT_ROOM_CHARGE', 'VOID_ROOM_CHARGE')
          GROUP BY fw.window_number
          ORDER BY fw.window_number ASC`,
        [tenantId, createdResId],
      );
      return q.rows;
    });

    const w1 = winBalances.find((r) => r.window_number === 1);
    const w2 = winBalances.find((r) => r.window_number === 2);
    expect(w1?.net_balance_try).toBe('700.00');
    expect(w2?.net_balance_try).toBe('300.00');
  });

  it('W4-2.2: POST /api/core-pms/profiles/:id persists sharersRaw (reservation_stay_occupant) & routingRule (folio_routing_rules_jsonb)', async () => {
    const res = await fetch(`${baseUrl}/api/core-pms/profiles/${encodeURIComponent(createdProfileId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        tenantId,
        reservationId: createdResId,
        guestName: 'Mehmet Kaya',
        vipTier: 'VIP_GOLD',
        sharersRaw: 'Ayse Kaya (22233344455), Can Kaya',
        routingRule: 'WIN1_ROOM_WIN2_EXTRAS',
        specialTrace: 'Hypoallergenic pillows + thermal robes',
      }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(200);
    expect(json['ok']).toBe(true);
    expect(Array.isArray(json['sharers'])).toBe(true);
    expect((json['sharers'] as unknown[]).length).toBe(2);
    expect((json['routingRules'] as Record<string, number>)?.['FNB']).toBe(2);

    // Verify directly in PostgreSQL
    const dbCheck = await driver.withTenantTransaction(tenantId, async (client) => {
      const occQ = await client.query<{ first_name: string; last_name: string; tckn_or_passport: string | null }>(
        `SELECT gp.first_name, gp.last_name, gp.tckn_or_passport
           FROM public.reservation_stay_occupant rso
           INNER JOIN public.golden_profile gp ON gp.profile_id = rso.profile_id
          WHERE rso.tenant_id = $1::uuid
            AND rso.reservation_id = $2::uuid
          ORDER BY gp.first_name ASC`,
        [tenantId, createdResId],
      );
      const rmQ = await client.query<{
        special_requests: string | null;
        folio_routing_rules_jsonb: Record<string, number> | null;
      }>(
        `SELECT special_requests, folio_routing_rules_jsonb
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
          LIMIT 1`,
        [tenantId, createdResId],
      );
      return { occupants: occQ.rows, resRow: rmQ.rows[0] };
    });

    const ayse = dbCheck.occupants.find((o) => o.first_name === 'Ayse' && o.last_name === 'Kaya');
    const can = dbCheck.occupants.find((o) => o.first_name === 'Can' && o.last_name === 'Kaya');
    expect(ayse).toBeDefined();
    expect(ayse?.tckn_or_passport).toBe('22233344455');
    expect(can).toBeDefined();
    expect(dbCheck.resRow?.special_requests).toBe('Hypoallergenic pillows + thermal robes');
    expect(dbCheck.resRow?.folio_routing_rules_jsonb?.['FNB']).toBe(2);
    expect(dbCheck.resRow?.folio_routing_rules_jsonb?.['ROOM']).toBe(1);
  });

  it('W4-2.3a: POST /api/core-pms/folio/charges without windowNumber auto-routes FNB charge to W2 via folio_routing_rules_jsonb', async () => {
    const res = await fetch(`${baseUrl}/api/core-pms/folio/charges`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({
        tenantId,
        reservationId: createdResId,
        trxCode: 'FNB_RESTAURANT',
        grossAmountTry: 450,
        description: 'Lobby Lounge Dinner (Auto-Routed)',
      }),
    });
    const json = (await res.json()) as { ok: boolean; entry: { entry_id: string; folio_window_id: string } };
    expect(res.status).toBe(201);
    expect(json.ok).toBe(true);

    // Verify in PostgreSQL that the posted charge landed on Window 2 (NOT Window 1)
    const targetWinNo = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ window_number: number }>(
        `SELECT window_number FROM public.folio_window
          WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid
          LIMIT 1`,
        [tenantId, json.entry.folio_window_id],
      );
      return q.rows[0]?.window_number;
    });
    expect(targetWinNo).toBe(2);

    // Verify + Post Charge UI renders Auto-Route (W1-W8 Rules) + W1-W8 select
    const folioHtml = renderToHtml(
      LiveFolioBillingPanel({
        liveState: {
          businessDate: '2026-11-10',
          reservations: [],
          folioSummary: [],
          folioEntries: [
            {
              entry_id: voidTargetEntryId,
              folio_window_id: json.entry.folio_window_id,
              pnr_code: 'PNR-TEST',
              unit_number: '901',
              business_date: '2026-11-10',
              occurred_at: new Date().toISOString(),
              entry_direction: 'D',
              trx_code: 'MINIBAR',
              usali_schedule_code: 'FNB',
              logo_gl_account_code: '120.01.001',
              net_amount_try: '227.27',
              kdv_rate_pct: '10.00',
              kdv_amount_try: '22.73',
              konaklama_tax_rate_pct: '0.00',
              konaklama_tax_amt_try: '0.00',
              gross_amount_try: '250.00',
              debit_amount_try: '250.00',
              credit_amount_try: '0.00',
              description: 'Minibar test',
              reference_no: null,
            },
          ],
        } as unknown as Parameters<typeof LiveFolioBillingPanel>[0]['liveState'],
      }),
    );
    expect(folioHtml).toContain('name="windowNumber"');
    expect(folioHtml).toContain('Auto-Route (W1-W8 Rules)');
    expect(folioHtml).toContain('W8 — Agency / City Ledger');
    expect(folioHtml).toContain('name="supervisorActorId"');
  });

  it('W4-2.3b: Inline Void with non-supervisor clerk session + supervisorActorId + supervisorPin succeeds (200)', async () => {
    // 1. Without supervisor PIN -> 403 SUPERVISOR_PIN_REQUIRED
    const noPinRes = await fetch(`${baseUrl}/api/core-pms/folio/entries/${encodeURIComponent(voidTargetEntryId)}/reverse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: clerkCookie,
      },
      body: JSON.stringify({
        tenantId,
        reasonCode: 'WRONG_POSTING',
      }),
    });
    expect(noPinRes.status).toBe(403);
    const noPinJson = (await noPinRes.json()) as Record<string, unknown>;
    expect(noPinJson['error']).toBe('SUPERVISOR_PIN_REQUIRED');

    // 2. With clerk's OWN PIN (non-supervisor) -> 403 SUPERVISOR_ROLE_REQUIRED
    const selfPinRes = await fetch(`${baseUrl}/api/core-pms/folio/entries/${encodeURIComponent(voidTargetEntryId)}/reverse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: clerkCookie,
      },
      body: JSON.stringify({
        tenantId,
        supervisorActorId: clerkUsername,
        supervisorPin: clerkPin,
        reasonCode: 'SELF_OVERRIDE_ATTEMPT',
      }),
    });
    expect(selfPinRes.status).toBe(403);
    const selfPinJson = (await selfPinRes.json()) as Record<string, unknown>;
    expect(selfPinJson['error']).toBe('SUPERVISOR_ROLE_REQUIRED');

    // 3. With non-supervisor clerk session + valid supervisorActorId + supervisorPin -> 200 OK
    const supOverrideRes = await fetch(`${baseUrl}/api/core-pms/folio/entries/${encodeURIComponent(voidTargetEntryId)}/reverse`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: clerkCookie,
      },
      body: JSON.stringify({
        tenantId,
        supervisorActorId: adminUsername,
        supervisorPin: adminPin,
        reasonCode: 'DUPLICATE_MINIBAR_POSTING',
      }),
    });
    const supOverrideJson = (await supOverrideRes.json()) as Record<string, unknown>;
    expect(supOverrideRes.status).toBe(200);
    expect(supOverrideJson['ok']).toBe(true);
    expect(supOverrideJson['authorizedBySupervisorId']).toBe(adminUsername);

    // Verify reversal entry exists in PostgreSQL
    const revCount = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND reverses_entry_id = $2::uuid`,
        [tenantId, voidTargetEntryId],
      );
      return q.rows[0]?.cnt ?? 0;
    });
    expect(revCount).toBeGreaterThanOrEqual(2);
  });

  it('W4-2.3c: Night Audit 409 reports all active blockers & PMS-10 UI renders all 6 pre-check counters', async () => {
    // Seed 3 additional operational blockers in PostgreSQL:
    // 1 open cashier shift, 1 unbatched EFT-POS settlement, 1 unresolved HK discrepancy
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.cashier_shift_session
           (shift_session_id, tenant_id, cashier_user_id, profit_center_id, business_date, opening_float_try, system_expected_cash, shift_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-11-10'::date, 500.00, 500.00, 'OPEN')`,
        [crypto.randomUUID(), tenantId, clerkUserId, profitCenterId],
      );
      await client.query(
        `INSERT INTO public.bank_pos_valor_settlement
           (pos_trx_id, tenant_id, seller_vkn_id, bank_terminal_id, gross_swipe_amt_try, mdr_commission_pct, expected_valor_date, reconciliation_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'TERM-W402-01', 1200.00, 1.85, '2026-11-11'::date, 'UNBATCHED')`,
        [crypto.randomUUID(), tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.hk_room_cleaning_task
           (hk_task_id, tenant_id, seller_vkn_id, unit_id, business_date, task_type, effort_credits, queue_position_order, sleep_skip_discrepancy, task_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-11-10'::date, 'STAYOVER_REFRESH', 2, 1, 'SLEEP_OUT', 'QUEUED')`,
        [crypto.randomUUID(), tenantId, vknId, unit902Id],
      );
    });

    // Trigger rollover without forceRollover -> expect 409 listing all active blockers
    const rolloverRes = await fetch(`${baseUrl}/api/core-pms/night-audit/rollover`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie,
      },
      body: JSON.stringify({ tenantId }),
    });
    const rolloverJson = (await rolloverRes.json()) as {
      ok: boolean;
      error: string;
      message: string;
      preCheck: {
        openCashierShiftsCount: number;
        unbatchedEftPosCount: number;
        unresolvedHkDiscrepanciesCount: number;
      };
    };
    expect(rolloverRes.status).toBe(409);
    expect(rolloverJson.ok).toBe(false);
    expect(rolloverJson.error).toBe('NIGHT_AUDIT_PRECHECK_BLOCKED');
    expect(rolloverJson.message).toContain('1 Open Cashier Shifts');
    expect(rolloverJson.message).toContain('1 Unbatched EFT-POS Batches');
    expect(rolloverJson.message).toContain('1 Unresolved HK Discrepancies');
    expect(rolloverJson.preCheck.openCashierShiftsCount).toBe(1);
    expect(rolloverJson.preCheck.unbatchedEftPosCount).toBe(1);
    expect(rolloverJson.preCheck.unresolvedHkDiscrepanciesCount).toBe(1);

    // Render PMS-10 LiveNightAuditPanel with live PostgreSQL preCheck and assert all 6 cards render
    const livePreCheck = await folioRepo.getNightAuditPreCheck(tenantId);
    const naHtml = renderToHtml(
      LiveNightAuditPanel({
        liveState: {
          businessDate: livePreCheck.currentBusinessDate,
          nightAuditState: { currentBusinessDate: livePreCheck.currentBusinessDate, runs: [] },
          nightAuditPreCheck: livePreCheck,
        } as unknown as Parameters<typeof LiveNightAuditPanel>[0]['liveState'],
      }),
    );
    expect(naHtml).toContain('data-testid="na-precheck-due-ins"');
    expect(naHtml).toContain('data-testid="na-precheck-due-outs"');
    expect(naHtml).toContain('data-testid="na-precheck-unposted-room-charges"');
    expect(naHtml).toContain('data-testid="na-precheck-open-cashier-shifts"');
    expect(naHtml).toContain('data-testid="na-precheck-unbatched-eftpos"');
    expect(naHtml).toContain('data-testid="na-precheck-hk-discrepancies"');
    expect(naHtml).toContain('4. Open Cashier Shifts');
    expect(naHtml).toContain('5. Unbatched EFT-POS Batches');
    expect(naHtml).toContain('6. Unresolved HK Discrepancies');
    expect(naHtml).toContain('data-testid="night-audit-blockers-summary"');
  });
});
