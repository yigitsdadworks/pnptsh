/**
 * Wave-19 Sprint 04 (P0-4) — KVKK occupant retention guard, opt-in auto-sweep, dry-run & DPO approval gate
 * (Live PostgreSQL 17). Application code under test runs on a strictly `app_user` connection
 * (non-superuser, no BYPASSRLS); only fixture seeding / profile ageing uses the admin connection.
 */
import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  checkSubjectFiscalRetentionTx,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';

const ADMIN_URL =
  process.env['MIGRATION_DATABASE_URL'] ||
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const APP_USER_PASSWORD = 'app_user_ci_pass';

function deriveAppUserUrl(adminUrl: string): string {
  const u = new URL(adminUrl);
  u.username = 'app_user';
  u.password = APP_USER_PASSWORD;
  return u.toString();
}

type KvkkResult = {
  executed: boolean;
  dryRun: boolean;
  dpoApprovalRef: string | null;
  subjectsEvaluated: number;
  subjectsShredded: number;
  eligibleCount: number;
  eligibleProfileIds: string[];
  logId: string | null;
};

const workerMod = (await import('../../../../scripts/run-background-worker.mjs')) as {
  runKvkkPeriodicDestructionCycle: (
    driver: unknown,
    tenantId: string,
    options?: Record<string, unknown>,
  ) => Promise<KvkkResult>;
  runBackgroundWorkerCycle: (options: Record<string, unknown>) => Promise<{
    kvkkDestruction: { perTenant: Array<{ tenantId: string; result: KvkkResult }> };
  }>;
  resolveWorkerCliOptions: (
    argv: string[],
    env?: Record<string, string | undefined>,
  ) => { once: boolean; opts: Record<string, unknown> };
};

describe('Wave-19 Sprint 04 — KVKK occupant retention & DPO gate (live PG17, app_user)', () => {
  const adminDriver = new PostgresPoolSqlDriver({ connectionString: ADMIN_URL, max: 4 });
  let appDriver: PostgresPoolSqlDriver;
  let resRepo: ReservationLifecycleRepository;

  const tenantKey = `w19s4-${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const businessDate = '2026-10-15';
  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];

  let sellerVknId = '';
  let blockId = '';
  let categoryId = '';
  let ratePlanId = '';
  const unitIds: string[] = [];

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] ||= 'wave7-gate-test-key-not-a-secret-000000000000';
    process.env['APP_USER_DATABASE_URL'] ||= deriveAppUserUrl(ADMIN_URL);
    await adminDriver.query(`ALTER ROLE app_user WITH LOGIN PASSWORD '${APP_USER_PASSWORD}'`);
    appDriver = new PostgresPoolSqlDriver({ connectionString: process.env['APP_USER_DATABASE_URL']!, max: 4 });
    const who = await appDriver.query<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>(
      `SELECT current_user, r.rolsuper, r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user`,
    );
    expect(who.rows[0]).toEqual({ current_user: 'app_user', rolsuper: false, rolbypassrls: false });
    resRepo = new ReservationLifecycleRepository(appDriver);

    blockId = crypto.randomUUID();
    categoryId = crypto.randomUUID();
    ratePlanId = crypto.randomUUID();
    for (let i = 0; i < 3; i++) unitIds.push(crypto.randomUUID());

    await adminDriver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
      sellerVknId = baseline.vknUuid;
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, is_active
         ) VALUES (gen_random_uuid(), $1::uuid, 'system.audit', 'System Audit Actor', 'SYSTEM_AUDIT', 1, true)
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W19S4', 'Block W19S4', 'HOTEL_WING', '3400999004', 'EGM_POLIS')`,
        [blockId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'STD_W19S4', 'Standard W19S4', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantUuid],
      );
      for (let i = 0; i < unitIds.length; i++) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
             hk_section_code, fo_occupancy_status, hk_condition_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 2, 'SEC-2', 'VACANT', 'INSPECTED')`,
          [unitIds[i], tenantUuid, blockId, categoryId, sellerVknId, `90${i + 1}`],
        );
      }
      const pkgId = crypto.randomUUID();
      const cancelPolId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'PKG_BB', 'Bed & Breakfast')`,
        [pkgId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, deposit_pct_at_booking, balance_due_days_before,
           free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES ($1::uuid, $2::uuid, 'FLEX_7D', 0.00, 0, 7, 'FIRST_NIGHT', 100.00)`,
        [cancelPolId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, 'BAR_STD', 'Best Available Rate', $3::uuid, $4::uuid)`,
        [ratePlanId, tenantUuid, pkgId, cancelPolId],
      );
      for (let d = 15; d <= 25; d++) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, stop_sell
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 3500.00, 4000.00, 1000.00, false)`,
          [tenantUuid, ratePlanId, categoryId, `2026-10-${String(d).padStart(2, '0')}`],
        );
      }
    });
  });

  afterAll(async () => {
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    await appDriver?.close?.();
    await adminDriver.close?.();
  });

  /** Back-dates golden_profile.updated_at (admin connection) so the inactivity window has elapsed. */
  async function ageProfiles(profileIds: string[], years = 10): Promise<void> {
    await adminDriver.withTenantTransaction(tenantUuid, async (c) => {
      await c.query(
        `UPDATE public.golden_profile
            SET updated_at = NOW() - ($3::int * INTERVAL '365 days')
          WHERE tenant_id = $1::uuid AND profile_id = ANY($2::uuid[])`,
        [tenantUuid, profileIds, years],
      );
    });
  }

  async function profileFirstName(profileId: string): Promise<string> {
    const r = await appDriver.withTenantTransaction(tenantUuid, async (c) =>
      c.query<{ first_name: string }>(
        `SELECT first_name FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantUuid, profileId],
      ),
    );
    return r.rows[0]!.first_name;
  }

  async function retention(profileId: string) {
    return appDriver.withTenantTransaction(tenantUuid, async (c) =>
      checkSubjectFiscalRetentionTx(c, tenantUuid, profileId, null),
    );
  }

  /** Creates a reservation with a registered companion occupant and checks the stay in. */
  async function checkedInStayWithCompanion(unitIdx: number, tag: string) {
    const res = await resRepo.createReservation(tenantUuid, {
      pnrCode: `W19${tag}_${tenantKey.slice(-6)}`.slice(0, 16),
      guest: {
        firstName: `Prim${tag}`,
        lastName: 'Guest',
        tcknOrPassport: `P${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
        citizenshipCountry: 'DE',
        birthDate: '1980-02-03',
        gender: 'M',
      },
      unitId: unitIds[unitIdx]!,
      categoryId,
      ratePlanId,
      arrivalDate: '2026-10-18',
      departureDate: '2026-10-20',
      agreedTotalTry: 8000,
    });
    const companion = await resRepo.upsertProfile(tenantUuid, {
      firstName: `Comp${tag}`,
      lastName: 'Guest',
      tcknOrPassport: `P${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      citizenshipCountry: 'DE',
      birthDate: '1983-07-09',
      gender: 'F',
    });
    await adminDriver.withTenantTransaction(tenantUuid, async (client) => {
      const w1 = await client.query<{ folio_window_id: string }>(
        `SELECT folio_window_id::text FROM public.folio_window
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1 LIMIT 1`,
        [tenantUuid, res.reservation_id],
      );
      let w1Id = w1.rows[0]?.folio_window_id;
      if (!w1Id) {
        w1Id = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window (
             folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
             seller_vkn_id, payer_profile_id, window_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [w1Id, tenantUuid, res.reservation_id, sellerVknId, res.primary_profile_id],
        );
      }
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-10-18'::date, '2026-10-20'::date,
           $5::uuid, $6::uuid, '2026-10-18'::date, '2026-10-20'::date,
           481, $7::uuid, 'PENDING', 'RESERVED', $8::date
         )`,
        [crypto.randomUUID(), tenantUuid, sellerVknId, unitIds[unitIdx], res.reservation_id, companion.profile_id, w1Id, businessDate],
      );
    });
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_IN');
    return { reservationId: res.reservation_id, primaryId: res.primary_profile_id, companionId: companion.profile_id };
  }

  // -------------------------------------------------------------------------
  it('1. in-house companion is retained, never shredded by the sweep, and checkout emits valid KBS_CIKIS', async () => {
    const stay = await checkedInStayWithCompanion(0, 'A');

    const ret = await retention(stay.companionId);
    expect(ret.blocked).toBe(true);
    expect(ret.activeOccupantStayCount).toBeGreaterThanOrEqual(1);

    // Even with the inactivity window elapsed, active-stay occupants are never candidates and never shredded.
    await ageProfiles([stay.companionId, stay.primaryId]);
    const dry = await workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, { force: true });
    expect(dry.dryRun).toBe(true);
    expect(dry.eligibleProfileIds).not.toContain(stay.companionId);
    expect(dry.eligibleProfileIds).not.toContain(stay.primaryId);

    const live = await workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, {
      force: true,
      dryRun: false,
      dpoApprovalRef: 'DPO-W19S4-INHOUSE',
    });
    expect(live.dryRun).toBe(false);
    expect(await profileFirstName(stay.companionId)).toBe('CompA');
    expect(await profileFirstName(stay.primaryId)).toBe('PrimA');

    // Checkout completes cleanly (no KbsIncompleteIdentityError) with KBS_CIKIS for primary AND companion.
    await resRepo.transitionReservationStatus(tenantUuid, stay.reservationId, 'CHECKED_OUT');
    const cikis = await appDriver.withTenantTransaction(tenantUuid, async (c) =>
      c.query<{ idempotency_key: string; delivery_status: string }>(
        `SELECT idempotency_key, delivery_status FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'KBS_CIKIS' AND idempotency_key LIKE $2`,
        [tenantUuid, `KBS-CIKIS-${stay.reservationId}%`],
      ),
    );
    const keys = cikis.rows.map((r) => r.idempotency_key);
    expect(keys.some((k) => new RegExp(`^KBS-CIKIS-${stay.reservationId}-\\d+$`).test(k))).toBe(true);
    expect(keys.some((k) => k.includes(stay.companionId))).toBe(true);
  });

  it('2. recently checked-out companion (within 5 years) stays retained under the Law 1774 register', async () => {
    const stay = await checkedInStayWithCompanion(1, 'B');
    await resRepo.transitionReservationStatus(tenantUuid, stay.reservationId, 'CHECKED_OUT');

    const comp = await retention(stay.companionId);
    expect(comp.activeOccupantStayCount).toBe(0);
    expect(comp.recentStayRegisterCount).toBeGreaterThanOrEqual(1);
    expect(comp.blocked).toBe(true);

    // Primary guest with no invoice is retained by the 5-year departure window as well.
    const prim = await retention(stay.primaryId);
    expect(prim.recentStayRegisterCount).toBeGreaterThanOrEqual(1);
    expect(prim.blocked).toBe(true);

    await ageProfiles([stay.companionId, stay.primaryId]);
    const live = await workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, {
      force: true,
      dryRun: false,
      dpoApprovalRef: 'DPO-W19S4-REGISTER',
    });
    expect(live.executed).toBe(true);
    expect(await profileFirstName(stay.companionId)).toBe('CompB');
    expect(await profileFirstName(stay.primaryId)).toBe('PrimB');
  });

  it('3. default worker startup does NOT run the KVKK sweep unless PANOPTESH_KVKK_AUTO_SWEEP_ENABLED=true', async () => {
    expect(workerMod.resolveWorkerCliOptions([], {}).opts['checkKvkkDestructionSchedule']).toBe(false);
    expect(
      workerMod.resolveWorkerCliOptions([], { PANOPTESH_KVKK_AUTO_SWEEP_ENABLED: 'false' }).opts[
        'checkKvkkDestructionSchedule'
      ],
    ).toBe(false);
    expect(
      workerMod.resolveWorkerCliOptions([], { PANOPTESH_KVKK_AUTO_SWEEP_ENABLED: 'true' }).opts[
        'checkKvkkDestructionSchedule'
      ],
    ).toBe(true);
    expect(
      workerMod.resolveWorkerCliOptions(['--once'], { PANOPTESH_KVKK_AUTO_SWEEP_ENABLED: 'true' }).opts[
        'checkKvkkDestructionSchedule'
      ],
    ).toBe(false);

    const defaultOpts = workerMod.resolveWorkerCliOptions([], {}).opts;
    const cycle = await workerMod.runBackgroundWorkerCycle({
      ...defaultOpts,
      driver: appDriver,
      tenantId: tenantUuid,
      skipSchemaCheck: true,
      runSlaEscalations: false,
    });
    expect(cycle.kvkkDestruction.perTenant).toHaveLength(0);

    // Opt-in, but without a DPO approval ref the unattended sweep can only ever be a dry run.
    const optIn = workerMod.resolveWorkerCliOptions([], { PANOPTESH_KVKK_AUTO_SWEEP_ENABLED: 'true' }).opts;
    const optInCycle = await workerMod.runBackgroundWorkerCycle({
      ...optIn,
      driver: appDriver,
      tenantId: tenantUuid,
      skipSchemaCheck: true,
      runSlaEscalations: false,
    });
    expect(optInCycle.kvkkDestruction.perTenant).toHaveLength(1);
    expect(optInCycle.kvkkDestruction.perTenant[0]!.result.dryRun).toBe(true);
    expect(optInCycle.kvkkDestruction.perTenant[0]!.result.subjectsShredded).toBe(0);
  });

  it('4. dry-run previews eligible profiles; destructive run needs dpoApprovalRef and logs it', async () => {
    const expired = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Expired',
      lastName: 'Subject',
      tcknOrPassport: `P${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      citizenshipCountry: 'DE',
      birthDate: '1970-01-01',
      gender: 'M',
    });
    const fresh = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Fresh',
      lastName: 'Subject',
      tcknOrPassport: `P${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
      citizenshipCountry: 'DE',
      birthDate: '1971-01-01',
      gender: 'M',
    });
    await ageProfiles([expired.profile_id], 6);

    const dry = await workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, { force: true });
    expect(dry.dryRun).toBe(true);
    expect(dry.eligibleProfileIds).toContain(expired.profile_id);
    expect(dry.eligibleProfileIds).not.toContain(fresh.profile_id);
    expect(dry.eligibleCount).toBe(dry.eligibleProfileIds.length);
    expect(dry.subjectsShredded).toBe(0);
    expect(await profileFirstName(expired.profile_id)).toBe('Expired');

    await expect(
      workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, { force: true, dryRun: false }),
    ).rejects.toThrow(/KVKK_DPO_APPROVAL_REQUIRED/);
    await expect(
      workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, {
        force: true,
        dryRun: false,
        dpoApprovalRef: '   ',
      }),
    ).rejects.toThrow(/KVKK_DPO_APPROVAL_REQUIRED/);
    expect(await profileFirstName(expired.profile_id)).toBe('Expired');

    const live = await workerMod.runKvkkPeriodicDestructionCycle(appDriver, tenantUuid, {
      force: true,
      dpoApprovalRef: 'DPO-2026-0042',
    });
    expect(live.dryRun).toBe(false);
    expect(live.dpoApprovalRef).toBe('DPO-2026-0042');
    expect(live.subjectsShredded).toBeGreaterThanOrEqual(1);
    expect(await profileFirstName(expired.profile_id)).toBe('[KVKK_SHREDDED]');
    expect(await profileFirstName(fresh.profile_id)).toBe('Fresh');

    const logRow = await appDriver.withTenantTransaction(tenantUuid, async (c) =>
      c.query<{ dry_run: boolean; dpo_approval_ref: string | null }>(
        `SELECT dry_run, dpo_approval_ref FROM public.kvkk_periodic_destruction_log
          WHERE tenant_id = $1::uuid AND log_id = $2::uuid`,
        [tenantUuid, live.logId],
      ),
    );
    expect(logRow.rows[0]).toEqual({ dry_run: false, dpo_approval_ref: 'DPO-2026-0042' });

    const dryLogs = await appDriver.withTenantTransaction(tenantUuid, async (c) =>
      c.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.kvkk_periodic_destruction_log
          WHERE tenant_id = $1::uuid AND dry_run = true AND dpo_approval_ref IS NULL`,
        [tenantUuid],
      ),
    );
    expect(dryLogs.rows[0]!.cnt).toBeGreaterThanOrEqual(1);
  });
});
