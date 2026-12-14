import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  getSharedPostgresPoolDriver,
  CoreStaffIamRepository,
  ReservationLifecycleRepository,
} from '@panoptesh/db';
import { createPanopteshPortalServer } from '../portal-server';
import { resolveCanonicalProcedureName } from '../../../edge-api-server/src/routers/domain-router-handlers';

function getSetCookies(res: Response): string[] {
  const hdrs = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof hdrs.getSetCookie === 'function') {
    return hdrs.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractSessionCookie(res: Response): string {
  for (const sc of getSetCookies(res)) {
    const first = sc.split(';')[0]?.trim() ?? '';
    if (first.startsWith('panoptesh_session=')) return first;
  }
  return '';
}

describe('Wave-8 Sprint 02 (P0-04, P0-05, P0-11, P1-15): Night Audit Resolution, Maker-Checker Atomic Execution & Procedure Aliases', () => {
  const driver = getSharedPostgresPoolDriver();
  const iamRepo = new CoreStaffIamRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);

  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const unitExtendId = crypto.randomUUID();
  const unitReinstateId = crypto.randomUUID();
  const unitNoShowId = crypto.randomUUID();
  const unitUnpricedId = crypto.randomUUID();
  const unitMcId = crypto.randomUUID();
  const businessDate = '2026-08-15';
  const nextBusinessDate = '2026-08-16';
  const dayAfterNext = '2026-08-17';

  const makerUsername = `w8s02_maker_${crypto.randomBytes(3).toString('hex')}`;
  const checkerUsername = `w8s02_checker_${crypto.randomBytes(3).toString('hex')}`;
  const makerPin = '432198';
  const checkerPin = '876543';

  let makerUserId = '';
  let checkerUserId = '';
  let makerCookie = '';
  let checkerCookie = '';

  let portalServer: ReturnType<typeof createPanopteshPortalServer> | null = null;
  let portalBaseUrl = '';

  let extendResId = '';
  let reinstateResId = '';
  let noShowResId = '';
  let unpricedResId = '';
  let mcTargetResId = '';
  let mcApprovalId = crypto.randomUUID();
  let mcUnsupportedApprovalId = crypto.randomUUID();

  beforeAll(async () => {
    // 1. Seed tenant campus, VKN, statutory tax schedule, block, category, units, package, policy, rate plan & RMS daily rate grid
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus
           (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, 'Wave8 Sprint02 Resort', $3::date)`,
        [tenantId, `W8S02-${tenantId.slice(0, 6).toUpperCase()}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, '5551112233', 'Wave8 Sprint02 Turizm A.S.', 'Bolu VD', 'HOTEL_OPERATOR', '001', '01')`,
        [vknId, tenantId],
      );

      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, vknId],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, effective_from, rate_percent, presidential_decree_ref)
         VALUES
           ($1::uuid, 'KDV_ROOM_10', '2025-01-01', 10.00, 'KDV 10%'),
           ($1::uuid, 'KDV_FNB_10', '2025-01-01', 10.00, 'KDV 10% F&B/Penalty'),
           ($1::uuid, 'KDV_STD_20', '2025-01-01', 20.00, 'KDV 20% Standard'),
           ($1::uuid, 'KONAKLAMA_2', '2025-01-01', 2.00, 'Konaklama 2%')
         ON CONFLICT DO NOTHING`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block
           (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, 'BLK-W8', 'Thermal Wing W8', 'HOTEL_WING')`,
        [blockId, tenantId],
      );

      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, base_occupancy_adults, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, 'DLX-W8', 'Deluxe Thermal Suite', 2, 3, 1)`,
        [categoryId, tenantId],
      );

      const units = [
        [unitExtendId, '801'],
        [unitReinstateId, '802'],
        [unitNoShowId, '803'],
        [unitUnpricedId, '804'],
        [unitMcId, '805'],
      ] as const;

      for (const [uid, num] of units) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, seller_vkn_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 8, 'SEC-8', 'VACANT', 'INSPECTED')`,
          [uid, tenantId, vknId, blockId, categoryId, num],
        );
      }

      await client.query(
        `INSERT INTO public.package_wrapper
           (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'BB-W8', 'Oda Kahvalti W8')`,
        [packageId, tenantId],
      );

      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, 'FLEX-1N-W8', 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId],
      );

      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, 'BAR-W8', 'Best Available Rate W8', $3::uuid, $4::uuid)`,
        [ratePlanId, tenantId, packageId, cancelPolicyId],
      );

      for (const d of ['2026-08-14', businessDate, nextBusinessDate, dayAfterNext]) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, stop_sell)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 3800.00, 4200.00, 1200.00, false)`,
          [tenantId, ratePlanId, categoryId, d],
        );
      }
    });

    // 2. Seed two distinct staff users (Maker GM & Checker GM — proves even a GM cannot self-approve)
    const maker = await iamRepo.upsertStaffUser(tenantId, {
      username: makerUsername,
      fullName: 'Wave8 Maker Manager',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: makerPin,
      isActive: true,
    });
    makerUserId = maker.user_id;

    const checker = await iamRepo.upsertStaffUser(tenantId, {
      username: checkerUsername,
      fullName: 'Wave8 Checker GM',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: checkerPin,
      isActive: true,
    });
    checkerUserId = checker.user_id;

    // 3. Create guest & test reservations via real ReservationLifecycleRepository
    const guestInput = {
      firstName: 'Deniz',
      lastName: 'Kaya',
      nationalityCode: 'TUR',
      tcknOrPassport: '12345678902',
      birthDate: '1988-05-12',
      gender: 'M' as const,
      email: 'deniz.kaya@example.com',
      phone: '+905551112233',
    };

    // 3a. Due-out CHECKED_IN reservation for EXTEND_STAY_1N test (2026-08-14 -> 2026-08-15)
    const rExtend = await resRepo.createReservation(tenantId, {
      guest: guestInput,
      categoryId,
      unitId: unitExtendId,
      ratePlanId,
      channelSourceCode: 'DIRECT',
      arrivalDate: '2026-08-14',
      departureDate: businessDate,
      adultCount: 2,
      agreedTotalTry: 4200.0,
    });
    extendResId = rExtend.reservation_id;
    await resRepo.transitionReservationStatus(tenantId, extendResId, 'CHECKED_IN', {
      actorUserId: checkerUsername,
      kbsFacilityCode: '14001',
    });

    // 3b. Due-in CONFIRMED reservation for REINSTATE_ARRIVAL test (2026-08-15 -> 2026-08-16)
    const rReinstate = await resRepo.createReservation(tenantId, {
      guest: guestInput,
      categoryId,
      unitId: unitReinstateId,
      ratePlanId,
      channelSourceCode: 'DIRECT',
      arrivalDate: businessDate,
      departureDate: nextBusinessDate,
      adultCount: 2,
      agreedTotalTry: 4200.0,
    });
    reinstateResId = rReinstate.reservation_id;

    // 3c. Due-in CONFIRMED reservation for CHARGE_NOSHOW_1N test (2026-08-15 -> 2026-08-17)
    const rNoShow = await resRepo.createReservation(tenantId, {
      guest: guestInput,
      categoryId,
      unitId: unitNoShowId,
      ratePlanId,
      channelSourceCode: 'DIRECT',
      arrivalDate: businessDate,
      departureDate: dayAfterNext,
      adultCount: 2,
      agreedTotalTry: 8400.0,
    });
    noShowResId = rNoShow.reservation_id;

    // 3d. Unpriced CONFIRMED reservation (no rate plan, agreed_total_try = 0) to prove CHARGE_NOSHOW_1N fails closed
    const rUnpriced = await resRepo.createReservation(tenantId, {
      guest: guestInput,
      categoryId,
      unitId: unitUnpricedId,
      channelSourceCode: 'DIRECT',
      arrivalDate: businessDate,
      departureDate: nextBusinessDate,
      adultCount: 2,
      agreedTotalTry: 0,
    });
    unpricedResId = rUnpriced.reservation_id;
    await driver.withTenantTransaction(tenantId, (c) =>
      c.query(
        `UPDATE public.reservation_master SET rate_plan_id = NULL, agreed_total_try = 0.00 WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, unpricedResId],
      ),
    );

    // 3e. Target reservation for Maker-Checker atomic mutation test
    const rMc = await resRepo.createReservation(tenantId, {
      guest: guestInput,
      categoryId,
      unitId: unitMcId,
      ratePlanId,
      channelSourceCode: 'DIRECT',
      arrivalDate: businessDate,
      departureDate: dayAfterNext,
      adultCount: 2,
      agreedTotalTry: 8400.0,
    });
    mcTargetResId = rMc.reservation_id;

    // 4. Seed two PENDING maker_checker_approval_request rows (1 valid RESERVATION_MASTER, 1 unsupported target)
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.maker_checker_approval_request
           (approval_id, tenant_id, screen_code, action_code, target_aggregate_type, target_aggregate_id,
            maker_user_id, maker_reason_code, maker_notes, financial_impact_try, before_state_jsonb, proposed_after_jsonb, approval_status)
         VALUES
           ($1::uuid, $2::uuid, 'PMS-02', 'FIN_REBATE_POST', 'RESERVATION_MASTER', $3::uuid,
            $4::uuid, 'VIP_RATE_ADJUST', 'Approved VIP tariff override', 900.00,
            '{"agreed_total_try":"8400.00"}'::jsonb, '{"agreed_total_try":"7500.00"}'::jsonb, 'PENDING'),
           ($5::uuid, $2::uuid, 'EXEC-03', 'FIN_REBATE_POST', 'UNSUPPORTED_ENTITY_XYZ', $6::uuid,
            $4::uuid, 'UNKNOWN_OP', 'Should fail closed with 422', 500.00,
            '{}'::jsonb, '{"foo":"bar"}'::jsonb, 'PENDING')`,
        [mcApprovalId, tenantId, mcTargetResId, makerUserId, mcUnsupportedApprovalId, crypto.randomUUID()],
      );
    });

    // 5. Boot live Portal Server and authenticate Maker + Checker via real /api/session/switch-badge
    portalServer = createPanopteshPortalServer({ sessionHmacSecret: 'w8-s02-test-hmac-secret-32bytes!' });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    const login = async (username: string, pinCode: string): Promise<string> => {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantId },
        body: JSON.stringify({ username, pinCode }),
      });
      const bodyJson = await res.json();
      expect(res.status, `login failed for ${username}: ${JSON.stringify(bodyJson)}`).toBe(200);
      const cookie = extractSessionCookie(res);
      expect(cookie).toMatch(/^panoptesh_session=/);
      return cookie;
    };

    makerCookie = await login(makerUsername, makerPin);
    checkerCookie = await login(checkerUsername, checkerPin);
  }, 60_000);

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
  });

  it('P0-04: EXTEND_STAY_1N extends departure_date by +1 night and keeps reservation CHECKED_IN (NEVER CHECKED_OUT), while invalid choice returns 422', async () => {
    // Unrecognized choice must fail closed with 422 INVALID_NIGHT_AUDIT_RESOLUTION_CHOICE
    const badRes = await fetch(`${portalBaseUrl}/api/pms/night-audit-action`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'RESOLVE_DUE_OUT',
        reservationId: extendResId,
        resolutionChoice: 'UNKNOWN_CHOICE',
      }),
    });
    expect(badRes.status).toBe(422);
    const badJson = (await badRes.json()) as Record<string, unknown>;
    expect(badJson['error']).toBe('INVALID_NIGHT_AUDIT_RESOLUTION_CHOICE');

    // EXTEND_STAY_1N extends departure_date from 2026-08-15 to 2026-08-16 and preserves CHECKED_IN
    const extRes = await fetch(`${portalBaseUrl}/api/pms/night-audit-action`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'RESOLVE_DUE_OUT',
        reservationId: extendResId,
        resolutionChoice: 'EXTEND_STAY_1N',
      }),
    });
    const extJson = (await extRes.json()) as Record<string, unknown>;
    expect(extRes.status, JSON.stringify(extJson)).toBe(200);
    expect(extJson['ok']).toBe(true);
    expect(extJson['resolutionChoice']).toBe('EXTEND_STAY_1N');
    expect(extJson['extendedDepartureDate']).toBe(nextBusinessDate);

    const dbRow = await driver.withTenantTransaction(tenantId, (c) =>
      c.query<{ reservation_status: string; departure_date: string }>(
        `SELECT reservation_status, TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, extendResId],
      ),
    );
    expect(dbRow.rows[0]!.reservation_status).toBe('CHECKED_IN');
    expect(dbRow.rows[0]!.departure_date).toBe(nextBusinessDate);
  });

  it('P0-04: REINSTATE_ARRIVAL keeps status CONFIRMED (NEVER NO_SHOW) and advances arrival_date to next business date', async () => {
    const reinRes = await fetch(`${portalBaseUrl}/api/pms/night-audit-action`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'PROCESS_NO_SHOW',
        reservationId: reinstateResId,
        resolutionChoice: 'REINSTATE_ARRIVAL',
      }),
    });
    const reinJson = (await reinRes.json()) as Record<string, unknown>;
    expect(reinRes.status, JSON.stringify(reinJson)).toBe(200);
    expect(reinJson['ok']).toBe(true);
    expect(reinJson['resolutionChoice']).toBe('REINSTATE_ARRIVAL');

    const dbRow = await driver.withTenantTransaction(tenantId, (c) =>
      c.query<{ reservation_status: string; arrival_date: string; departure_date: string }>(
        `SELECT reservation_status,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, reinstateResId],
      ),
    );
    expect(dbRow.rows[0]!.reservation_status).toBe('CONFIRMED');
    expect(dbRow.rows[0]!.arrival_date).toBe(nextBusinessDate);
    expect(dbRow.rows[0]!.departure_date > dbRow.rows[0]!.arrival_date).toBe(true);
  });

  it('P0-04 & P1-15: CHARGE_NOSHOW_1N posts a balanced 1-night penalty folio entry, transitions to NO_SHOW, releases unit, and fails closed if unpriced', async () => {
    // 1. Unpriced reservation must fail closed with 422 NOSHOW_PENALTY_RATE_UNPRICED and stay CONFIRMED
    const unpricedRes = await fetch(`${portalBaseUrl}/api/pms/night-audit-action`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'PROCESS_NO_SHOW',
        reservationId: unpricedResId,
        resolutionChoice: 'CHARGE_NOSHOW_1N',
      }),
    });
    expect(unpricedRes.status).toBe(422);
    const unpricedJson = (await unpricedRes.json()) as Record<string, unknown>;
    expect(unpricedJson['error']).toBe('NOSHOW_PENALTY_RATE_UNPRICED');

    const unpricedCheck = await driver.withTenantTransaction(tenantId, (c) =>
      c.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, unpricedResId],
      ),
    );
    expect(unpricedCheck.rows[0]!.reservation_status).toBe('CONFIRMED');

    // 2. Priced reservation posts 4200.00 TRY balanced 1N penalty BEFORE transitioning to NO_SHOW and releasing room
    const nsRes = await fetch(`${portalBaseUrl}/api/pms/night-audit-action`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'PROCESS_NO_SHOW',
        reservationId: noShowResId,
        resolutionChoice: 'CHARGE_NOSHOW_1N',
      }),
    });
    const nsJson = (await nsRes.json()) as Record<string, unknown>;
    expect(nsRes.status, JSON.stringify(nsJson)).toBe(200);
    expect(nsJson['ok']).toBe(true);
    expect(nsJson['penaltyPostedTry']).toBe('4200.00');

    const dbCheck = await driver.withTenantTransaction(tenantId, async (c) => {
      const r = await c.query<{ reservation_status: string; cancellation_penalty_try: string }>(
        `SELECT reservation_status, cancellation_penalty_try::numeric(18,2)::text AS cancellation_penalty_try
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, noShowResId],
      );
      const u = await c.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitNoShowId],
      );
      const l = await c.query<{ total_debit: string; total_credit: string; row_count: string }>(
        `SELECT COALESCE(SUM(le.debit_amount_try), 0)::numeric(18,2)::text AS total_debit,
                COALESCE(SUM(le.credit_amount_try), 0)::numeric(18,2)::text AS total_credit,
                COUNT(*)::text AS row_count
           FROM public.folio_ledger_entry le
           INNER JOIN public.folio_window fw ON fw.folio_window_id = le.folio_window_id
          WHERE le.tenant_id = $1::uuid
            AND fw.reservation_id = $2::uuid
            AND le.journal_batch_id IN (
              SELECT DISTINCT le2.journal_batch_id
                FROM public.folio_ledger_entry le2
                INNER JOIN public.folio_window fw2 ON fw2.folio_window_id = le2.folio_window_id
               WHERE le2.tenant_id = $1::uuid
                 AND fw2.reservation_id = $2::uuid
                 AND le2.trx_code = 'NO_SHOW_PENALTY'
            )`,
        [tenantId, noShowResId],
      );
      return { res: r.rows[0]!, unit: u.rows[0]!, ledger: l.rows[0]! };
    });

    expect(dbCheck.res.reservation_status).toBe('NO_SHOW');
    expect(dbCheck.res.cancellation_penalty_try).toBe('4200.00');
    expect(dbCheck.unit.fo_occupancy_status).toBe('VACANT');
    expect(Number(dbCheck.ledger.row_count)).toBeGreaterThanOrEqual(2);
    expect(dbCheck.ledger.total_debit).toBe('4200.00');
    expect(dbCheck.ledger.total_credit).toBe('4200.00');
  });

  it('P0-05: Maker-Checker approve rejects same-actor (403), fails closed on unsupported target (422), executes mutation atomically in PG, persists checker_user_id, and rejects re-approval (409)', async () => {
    // 1. Same-actor approval rejected with 403 MAKER_CHECKER_SAME_ACTOR
    const selfRes = await fetch(`${portalBaseUrl}/api/maker-checker/${mcApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: makerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(selfRes.status).toBe(403);
    const selfJson = (await selfRes.json()) as Record<string, unknown>;
    expect(selfJson['error']).toBe('MAKER_CHECKER_SAME_ACTOR');

    // 2. Unsupported target fails closed with 422 UNSUPPORTED_MAKER_CHECKER_TARGET and remains PENDING in PG
    const unsupRes = await fetch(`${portalBaseUrl}/api/maker-checker/${mcUnsupportedApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(unsupRes.status).toBe(422);
    const unsupJson = (await unsupRes.json()) as Record<string, unknown>;
    expect(unsupJson['error']).toBe('UNSUPPORTED_MAKER_CHECKER_TARGET');

    const unsupDb = await driver.withTenantTransaction(tenantId, (c) =>
      c.query<{ approval_status: string }>(
        `SELECT approval_status FROM public.maker_checker_approval_request WHERE tenant_id = $1::uuid AND approval_id = $2::uuid`,
        [tenantId, mcUnsupportedApprovalId],
      ),
    );
    expect(unsupDb.rows[0]!.approval_status).toBe('PENDING');

    // 3. Distinct Checker approves valid RESERVATION_MASTER proposal -> atomically mutates agreed_total_try AND records checker_user_id
    const okRes = await fetch(`${portalBaseUrl}/api/maker-checker/${mcApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const okJson = (await okRes.json()) as Record<string, unknown>;
    expect(okRes.status, JSON.stringify(okJson)).toBe(200);
    expect(okJson['ok']).toBe(true);
    expect(okJson['executedInTransaction']).toBe(true);
    expect(okJson['checkerUserId']).toBe(checkerUserId);

    const afterDb = await driver.withTenantTransaction(tenantId, async (c) => {
      const mc = await c.query<{
        approval_status: string;
        decided_at: string | null;
        checker_user_id: string | null;
      }>(
        `SELECT approval_status,
                decided_at::text,
                proposed_after_jsonb->>'checker_user_id' AS checker_user_id
           FROM public.maker_checker_approval_request
          WHERE tenant_id = $1::uuid AND approval_id = $2::uuid`,
        [tenantId, mcApprovalId],
      );
      const resRow = await c.query<{ agreed_total_try: string }>(
        `SELECT agreed_total_try::numeric(18,2)::text AS agreed_total_try
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, mcTargetResId],
      );
      return { mc: mc.rows[0]!, res: resRow.rows[0]! };
    });

    expect(afterDb.mc.approval_status).toBe('APPROVED');
    expect(afterDb.mc.decided_at).toBeTruthy();
    expect(afterDb.mc.checker_user_id).toBe(checkerUserId);
    expect(afterDb.res.agreed_total_try).toBe('7500.00');

    // 4. Re-approving an already APPROVED request returns 409 APPROVAL_NOT_PENDING
    const dupRes = await fetch(`${portalBaseUrl}/api/maker-checker/${mcApprovalId}/approve`, {
      method: 'POST',
      headers: { Cookie: checkerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(dupRes.status).toBe(409);
    const dupJson = (await dupRes.json()) as Record<string, unknown>;
    expect(dupJson['error']).toBe('APPROVAL_NOT_PENDING');
  });

  it('P0-11: resolveCanonicalProcedureName routes direct implemented procedures to themselves and never shadows them via PROCEDURE_ALIASES', () => {
    expect(resolveCanonicalProcedureName('hoaAidatAndAssembly', 'castGeneralAssemblyArsaPayiVote')).toBe(
      'castGeneralAssemblyArsaPayiVote',
    );
    expect(resolveCanonicalProcedureName('b2bTourOperator', 'verifyAgencyProformaFiyatKontrol')).toBe(
      'verifyAgencyProformaFiyatKontrol',
    );
    expect(resolveCanonicalProcedureName('timeshareTourCark', 'issueOpcTourGiftVoucher')).toBe(
      'issueOpcTourGiftVoucher',
    );
    // Legitimate non-shadowing aliases still resolve to their canonical handlers
    expect(resolveCanonicalProcedureName('folioBilling', 'getFolioWindows')).toBe('getGuestFolioBalance');
    expect(resolveCanonicalProcedureName('nightAudit', 'executeNightAuditClosure')).toBe('executeNightAuditRollover');
  });
});
