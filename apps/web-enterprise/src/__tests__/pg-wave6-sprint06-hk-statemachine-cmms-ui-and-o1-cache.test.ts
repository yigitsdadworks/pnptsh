import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CoreStaffIamRepository,
  DynamicDomainTableRepository,
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  HkInterlockError,
  type DomainTableDefinition,
  PostgresPoolSqlDriver,
  RealtimeOutboxRepository,
  ReservationLifecycleRepository,
  ServiceTicketRepository,
  buildTenantScopedSseTopic,
  toDeterministicUuid,
  type TicketActorContext,
} from '@panoptesh/db';
import {
  EdgeHttpRpcGateway,
  executeStatefulRouterProcedure,
  getRouterStateSynchronizer,
  DOMAIN_ROUTER_HANDLERS,
  type RpcExecutionContext,
} from '../../../../apps/edge-api-server/src/index.js';
import { renderToHtml } from '@panoptesh/ui';
import { createStaffMobilePwaServer } from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';
import {
  getCachedLivePgSnapshot,
  getLivePgCacheTelemetry,
  invalidateLivePgSnapshotCache,
  refreshLivePgSnapshot,
} from '../live-pg-cache.js';
import { createPanopteshPortalServer, renderPortalDocumentHtml } from '../portal-server.js';
import { LiveCmmsWorkOrderPanel } from '../screens/LiveCorePmsSpinePanels.js';
import { queryLiveScreenStateSnapshot } from '../live-workbench-hydrator.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractSessionCookie(setCookieHeader: string | null): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(/panoptesh_session=([^;\s]+)/);
  return match ? `panoptesh_session=${match[1]}` : '';
}

async function readSseChunkUntil(
  url: string,
  headers: Record<string, string>,
  predicate: (accumulatedText: string) => boolean,
  timeoutMs = 5000,
): Promise<{ status: number; body: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let body = '';
  let status = 0;
  try {
    const resp = await fetch(url, { headers, signal: ctrl.signal });
    status = resp.status;
    if (!resp.ok || !resp.body) {
      return { status, body: await resp.text().catch(() => '') };
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      body += decoder.decode(value, { stream: true });
      if (predicate(body)) {
        ctrl.abort();
        break;
      }
    }
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      throw err;
    }
  } finally {
    clearTimeout(timer);
  }
  return { status, body };
}

describe('Wave-6 Sprint 06 — HK State Machine, CMMS OOO UI, Real Telemetry & O(1) Serverless Cache/Realtime', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 10 });
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const iamRepo = new CoreStaffIamRepository(driver);
  const dynamicRepo = new DynamicDomainTableRepository(driver);
  const ticketRepo = new ServiceTicketRepository(driver);
  const outboxRepo = new RealtimeOutboxRepository(driver);

  const sessionHmacSecret = 'test_w6_s06_portal_staff_secret_32bytes_min';
  const tenantKeyA = `w6s06a_${crypto.randomUUID().slice(0, 8)}`;
  const tenantIdA = toDeterministicUuid('tenant', tenantKeyA);
  const sufA = tenantIdA.slice(0, 8);

  const tenantKeyB = `w6s06b_${crypto.randomUUID().slice(0, 8)}`;
  const tenantIdB = toDeterministicUuid('tenant', tenantKeyB);
  const sufB = tenantIdB.slice(0, 8);

  const initialBusinessDate = '2026-12-15';
  const vknIdA = crypto.randomUUID();
  const blockIdA = crypto.randomUUID();
  const catIdA = crypto.randomUUID();
  const pkgIdA = crypto.randomUUID();
  const polIdA = crypto.randomUUID();
  const rpIdA = crypto.randomUUID();

  const unitVipId = crypto.randomUUID();
  const unitDueInId = crypto.randomUUID();
  const unitStayoverId = crypto.randomUUID();
  const unitVacantId = crypto.randomUUID();
  const unitOooId = crypto.randomUUID();

  const vknIdB = crypto.randomUUID();
  const blockIdB = crypto.randomUUID();
  const catIdB = crypto.randomUUID();
  const pkgIdB = crypto.randomUUID();
  const polIdB = crypto.randomUUID();
  const rpIdB = crypto.randomUUID();
  const unitBId = crypto.randomUUID();

  let gmUserIdA = '';
  const gmUsernameA = `w6s06_gm_a_${sufA}`;
  const gmPin = '839104';

  let maid1Id = '';
  let maid2Id = '';

  let portalA: http.Server | null = null;
  let portalUrlA = '';
  let portalB: http.Server | null = null;
  let portalUrlB = '';
  let staffPwa: http.Server | null = null;
  let staffPwaUrl = '';

  let gatewayA: EdgeHttpRpcGateway;
  let gatewayB: EdgeHttpRpcGateway;

  let cookieA = '';
  let cookieB = '';

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;

    // Seed Tenant A and Tenant B into live PostgreSQL 17.11
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, timezone)
         VALUES
           ($1::uuid, $2, $3, $4::date, 'America/New_York'),
           ($5::uuid, $6, $7, $4::date, 'Europe/Istanbul')`,
        [
          tenantIdA,
          `W6S06A_${sufA}`,
          `Wave6 Sprint06 Resort A ${sufA}`,
          initialBusinessDate,
          tenantIdB,
          `W6S06B_${sufB}`,
          `Wave6 Sprint06 Resort B ${sufB}`,
        ],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'W6S06 Otel A AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1),
           ($4::uuid, $5::uuid, $6, 'W6S06 Otel B AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [
          vknIdA,
          tenantIdA,
          `86${sufA.replace(/[^0-9]/g, '1').slice(0, 8).padEnd(8, '1')}`,
          vknIdB,
          tenantIdB,
          `87${sufB.replace(/[^0-9]/g, '2').slice(0, 8).padEnd(8, '2')}`,
        ],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Block Alpha', 'HOTEL_WING', '149981'),
           ($4::uuid, $5::uuid, $6, 'Block Beta', 'HOTEL_WING', '149982')`,
        [blockIdA, tenantIdA, `BA_${sufA}`, blockIdB, tenantIdB, `BB_${sufB}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Thermal Suite', 4, 2),
           ($4::uuid, $5::uuid, $6, 'Thermal Suite B', 4, 2)`,
        [catIdA, tenantIdA, `CAT_${sufA}`, catIdB, tenantIdB, `CAT_${sufB}`],
      );

      for (const [uId, uNo, fo, hk] of [
        [unitVipId, '601', 'VACANT', 'DIRTY'],
        [unitDueInId, '602', 'VACANT', 'DIRTY'],
        [unitStayoverId, '603', 'OCCUPIED', 'DIRTY'],
        [unitVacantId, '604', 'VACANT', 'DIRTY'],
        [unitOooId, '605', 'VACANT', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status, seller_vkn_id)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 6, 'SEC-6', $6, $7, $8::uuid)`,
          [uId, tenantIdA, blockIdA, catIdA, uNo, fo, hk, vknIdA],
        );
      }

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, block_id, category_id, unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status, seller_vkn_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '701', 7, 'SEC-7', 'VACANT', 'INSPECTED', $5::uuid)`,
        [unitBId, tenantIdB, blockIdB, catIdB, vknIdB],
      );

      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr, is_bundled_konaklama_base)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Full Board', true),
           ($4::uuid, $5::uuid, $6, 'Full Board B', true)`,
        [pkgIdA, tenantIdA, `PKGA_${sufA}`, pkgIdB, tenantIdB, `PKGB_${sufB}`],
      );

      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, balance_due_days_before, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES
           ($1::uuid, $2::uuid, 'FLEX', 0.00, 1, 1, 'NONE', 0.00),
           ($3::uuid, $4::uuid, 'FLEX', 0.00, 1, 1, 'NONE', 0.00)`,
        [polIdA, tenantIdA, polIdB, tenantIdB],
      );

      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES
           ($1::uuid, $2::uuid, 'BAR', 'Best Available Rate', $3::uuid, $4::uuid),
           ($5::uuid, $6::uuid, 'BAR', 'Best Available Rate', $7::uuid, $8::uuid)`,
        [rpIdA, tenantIdA, pkgIdA, polIdA, rpIdB, tenantIdB, pkgIdB, polIdB],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.00, '2026-01-01'::date),
           ($1::uuid, 'KONAKLAMA', 2.00, '2026-01-01'::date)`,
        [tenantIdA],
      );
    });

    const gmA = await iamRepo.upsertStaffUser(tenantIdA, {
      username: gmUsernameA,
      fullName: 'GM Sprint06 A',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmPin,
      supervisorOverrideCap: 50000,
    });
    gmUserIdA = gmA.user_id;

    const maid1 = await iamRepo.upsertStaffUser(tenantIdA, {
      username: `maid1_${sufA}`,
      fullName: 'Attendant One',
      roleCode: 'HK_ATTENDANT',
      departmentNo: 7,
      pinCode: '112233',
      privilegeTier: 10,
    });
    maid1Id = maid1.user_id;

    const maid2 = await iamRepo.upsertStaffUser(tenantIdA, {
      username: `maid2_${sufA}`,
      fullName: 'Attendant Two',
      roleCode: 'HK_ATTENDANT',
      departmentNo: 7,
      pinCode: '223344',
      privilegeTier: 10,
    });
    maid2Id = maid2.user_id;

    await iamRepo.upsertStaffUser(tenantIdB, {
      username: `w6s06_gm_b_${sufB}`,
      fullName: 'GM Sprint06 B',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmPin,
      supervisorOverrideCap: 50000,
    });

    gatewayA = new EdgeHttpRpcGateway({ sessionHmacSecret, autoWriteThroughPostgres: false });
    gatewayB = new EdgeHttpRpcGateway({ sessionHmacSecret, autoWriteThroughPostgres: false });

    portalA = createPanopteshPortalServer({ gateway: gatewayA, sessionHmacSecret });
    portalB = createPanopteshPortalServer({ gateway: gatewayB, sessionHmacSecret });
    staffPwa = createStaffMobilePwaServer({
      tenantId: tenantKeyA,
      sessionHmacSecret,
      pgDriver: driver,
    });

    await new Promise<void>((resolve) => portalA!.listen(0, '127.0.0.1', () => resolve()));
    await new Promise<void>((resolve) => portalB!.listen(0, '127.0.0.1', () => resolve()));
    await new Promise<void>((resolve) => staffPwa!.listen(0, '127.0.0.1', () => resolve()));

    portalUrlA = `http://127.0.0.1:${(portalA.address() as AddressInfo).port}`;
    portalUrlB = `http://127.0.0.1:${(portalB.address() as AddressInfo).port}`;
    staffPwaUrl = `http://127.0.0.1:${(staffPwa.address() as AddressInfo).port}`;

    const loginA = await fetch(`${portalUrlA}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantKeyA },
      body: JSON.stringify({ tenantId: tenantIdA, actorId: gmUsernameA, pinCode: gmPin }),
    });
    expect(loginA.status).toBe(200);
    cookieA = extractSessionCookie(loginA.headers.get('set-cookie'));
    expect(cookieA).toContain('panoptesh_session=');

    const loginB = await fetch(`${portalUrlB}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantKeyB },
      body: JSON.stringify({ tenantId: tenantIdB, actorId: `w6s06_gm_b_${sufB}`, pinCode: gmPin }),
    });
    expect(loginB.status).toBe(200);
    cookieB = extractSessionCookie(loginB.headers.get('set-cookie'));
    expect(cookieB).toContain('panoptesh_session=');
  });

  afterAll(async () => {
    vi.useRealTimers();
    if (portalA) await new Promise<void>((resolve) => portalA!.close(() => resolve()));
    if (portalB) await new Promise<void>((resolve) => portalB!.close(() => resolve()));
    if (staffPwa) await new Promise<void>((resolve) => staffPwa!.close(() => resolve()));
    await driver
      .withTransaction(async (client) => {
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantIdA,
          tenantIdB,
        ]);
      })
      .catch(() => {});
    await driver.close();
  });

  it('W6-6.1: HK explicit state machine under FOR UPDATE rejects illegal jumps (409), effort-credit balancing + VIP/DueIn/Stayover/Vacant priority works, and ServiceTicket SLA loads tenant policy + campus timezone', async () => {
    // Seed reservations on 601 (VIP Due-In), 602 (Standard Due-In), 603 (Stayover CHECKED_IN); 604 is Vacant
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      const pVip = crypto.randomUUID();
      const pDue = crypto.randomUUID();
      const pStay = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender, vip_loyalty_tier)
         VALUES
           ($1::uuid, $4::uuid, 'TCKK', '31111111101', 'TR', 'Vip', 'Arrival', '1985-05-01', 'M', 'PLATINUM'),
           ($2::uuid, $4::uuid, 'TCKK', '31111111102', 'TR', 'DueIn', 'Guest', '1988-06-01', 'F', 'CLASSIC'),
           ($3::uuid, $4::uuid, 'TCKK', '31111111103', 'TR', 'Stayover', 'Guest', '1991-07-01', 'M', 'CLASSIC')`,
        [pVip, pDue, pStay, tenantIdA],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES
           ($1::uuid, $4::uuid, $5, $7::uuid, $10::uuid, $11::uuid, $14::uuid, 'DIRECT_PMS', $15::date, ($15::date + 2), 'CONFIRMED', 5000.00),
           ($2::uuid, $4::uuid, $6, $8::uuid, $10::uuid, $12::uuid, $14::uuid, 'DIRECT_PMS', $15::date, ($15::date + 2), 'CONFIRMED', 3000.00),
           ($3::uuid, $4::uuid, $16, $9::uuid, $10::uuid, $13::uuid, $14::uuid, 'DIRECT_PMS', ($15::date - 1), ($15::date + 2), 'CHECKED_IN', 4500.00)`,
        [
          crypto.randomUUID(),
          crypto.randomUUID(),
          crypto.randomUUID(),
          tenantIdA,
          `VIP_${sufA}`.slice(0, 16),
          `DUE_${sufA}`.slice(0, 16),
          pVip,
          pDue,
          pStay,
          catIdA,
          unitVipId,
          unitDueInId,
          unitStayoverId,
          rpIdA,
          initialBusinessDate,
          `STY_${sufA}`.slice(0, 16),
        ],
      );
    });

    // Create 4 HK tasks intentionally in reverse priority order with no manual maid assignment
    const tVacant = await hkRepo.createHkTask(tenantIdA, { unitId: unitVacantId, effortCredits: 3.0 });
    const tStay = await hkRepo.createHkTask(tenantIdA, { unitId: unitStayoverId, effortCredits: 1.5 });
    const tDue = await hkRepo.createHkTask(tenantIdA, { unitId: unitDueInId, effortCredits: 1.5 });
    const tVip = await hkRepo.createHkTask(tenantIdA, { unitId: unitVipId, effortCredits: 1.0 });

    // Credit-based balancing: Maid receiving 3.0 credits first should NOT receive the next tasks while the other maid is at 0.0!
    expect([maid1Id, maid2Id]).toContain(tVacant.assigned_attendant_id);
    expect(tStay.assigned_attendant_id).not.toBe(tVacant.assigned_attendant_id);

    const allTasks = await hkRepo.listHkTasks(tenantIdA);
    const posByUnit = new Map(allTasks.map((t) => [t.unit_id, t.queue_position_order]));
    expect(posByUnit.get(unitVipId)!).toBeLessThan(posByUnit.get(unitDueInId)!);
    expect(posByUnit.get(unitDueInId)!).toBeLessThan(posByUnit.get(unitStayoverId)!);
    expect(posByUnit.get(unitStayoverId)!).toBeLessThan(posByUnit.get(unitVacantId)!);

    // Illegal jump QUEUED (dirty) -> INSPECTED must fail with 409 INVALID_HK_STATE_TRANSITION
    await expect(
      hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'INSPECTED', {
        actorId: gmUsernameA,
        privilegeTier: 40,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_HK_STATE_TRANSITION',
      statusCode: 409,
    });

    // Legal transition QUEUED -> IN_PROGRESS
    const inProg = await hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'IN_PROGRESS', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    expect(inProg.task_status).toBe('IN_PROGRESS');

    // Illegal jump IN_PROGRESS -> INSPECTED (skipping CLEAN) must ALSO fail with 409 INVALID_HK_STATE_TRANSITION
    await expect(
      hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'INSPECTED', {
        actorId: gmUsernameA,
        privilegeTier: 40,
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_HK_STATE_TRANSITION',
      statusCode: 409,
    });

    // Legal progression IN_PROGRESS -> CLEAN_UNINSPECTED -> failInspection -> IN_PROGRESS -> CLEAN_UNINSPECTED -> INSPECTED
    const clean1 = await hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'CLEAN', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    expect(clean1.task_status).toBe('CLEAN_DONE');

    const failed = await hkRepo.failInspection(tenantIdA, { hkTaskId: tVip.hk_task_id }, 'Dust under armchair', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    expect(failed.task_status).toBe('FAILED_RECLEAN');

    await hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'IN_PROGRESS', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    await hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'CLEAN', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    const inspected = await hkRepo.advanceHkTaskStatus(tenantIdA, tVip.hk_task_id, 'INSPECTED', {
      actorId: gmUsernameA,
      privilegeTier: 40,
    });
    expect(inspected.task_status).toBe('INSPECTED');

    // ServiceTicketRepository loads tenant SLA policies from service_ticket_sla_policy + admin_policy_toggles + resort_tenant_campus.timezone
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.service_ticket_sla_policy (
           tenant_id, category_code, priority_code, default_target_dept_no,
           frt_target_minutes, resolution_target_minutes,
           l1_escalate_after_minutes, l2_escalate_after_minutes, l3_escalate_after_minutes,
           night_delegation_enabled, night_start_trt_hour, night_end_trt_hour
         ) VALUES (
           $1::uuid, 'REPAIR_CMMS', 'NORMAL', 8,
           10, 45, 5, 15, 30, true, 0, 0
         )`,
        [tenantIdA],
      );
      await client.query(
        `INSERT INTO public.admin_policy_toggles (
           tenant_id, policy_code, policy_tier, enforcement_mode, threshold_numeric, action_payload_jsonb, updated_by_user_id
         ) VALUES (
           $1::uuid, 'SLA_POLICY_NORMAL', 'OPERATIONAL', 'ENFORCE', 3,
           '{"l1EscalateAfterMinutes": 2, "l2EscalateAfterMinutes": 6, "l3EscalateAfterMinutes": 12}'::jsonb,
           $2::uuid
         )`,
        [tenantIdA, gmUserIdA],
      );
    });

    const ticketActor: TicketActorContext = {
      tenantId: tenantIdA,
      actorUserUuid: gmUserIdA,
      actorRoleCode: 'GENERAL_MANAGER',
      actorKind: 'STAFF',
      departmentNo: 1,
      privilegeTier: 40,
    };
    const createdTicket = await ticketRepo.createTicket(ticketActor, {
      inboundChannel: 'STAFF_PWA',
      categoryCode: 'REPAIR_CMMS',
      priorityCode: 'NORMAL',
      subject: 'Boiler Valve Check',
      descriptionText: 'Verify custom tenant SLA thresholds',
      targetDepartmentNo: 8,
      unitId: unitOooId,
    });

    // Backdate created_at by 4 minutes so it exceeds tenant override l1EscalateAfterMinutes (2m) while well below default hardcoded L1 (30m!)
    await driver.withTenantActorTransaction(
      {
        tenantUuid: tenantIdA,
        actorUserUuid: gmUserIdA,
        actorKind: 'STAFF',
        departmentNo: 1,
        privilegeTier: 40,
      },
      async (client) => {
        await client.query(
          `UPDATE public.service_ticket SET created_at = NOW() - INTERVAL '4 minutes' WHERE ticket_id = $1::uuid`,
          [createdTicket.ticket_id],
        );
      },
    );
    const escRes = await ticketRepo.evaluateSlaEscalations(tenantIdA);
    expect(escRes.escalatedCount).toBeGreaterThanOrEqual(1);
    const updatedTicket = await ticketRepo.getTicketWithTimeline(ticketActor, createdTicket.ticket_id);
    expect(updatedTicket?.ticket.escalation_level).toBe(1);
  });

  it('W6-6.1 & W6-6.2: Staff PM rejects nonexistent asset (404) & missing stock (409) without phantom 120 TRY lots, real Legionella telemetry detects ALERT, and CMMS OOO date inputs render & validate conflicts', async () => {
    // 1. PM logger with nonexistent asset -> 404 CMMS_ASSET_NOT_FOUND & zero fabricated lots
    const missingAssetResp = await fetch(`${staffPwaUrl}/api/staff/log-preventive-maintenance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        assetId: 'NONEXISTENT-CHILLER-999',
        taskType: 'HEAT_EXCHANGER_DESCALE',
        sparePartSku: 'SPARE-FILTER-01',
        sparePartQtyUsed: 2,
      }),
    });
    expect(missingAssetResp.status).toBe(404);
    const missingAssetJson = (await missingAssetResp.json()) as Record<string, unknown>;
    expect(missingAssetJson['error']).toBe('CMMS_ASSET_NOT_FOUND');
    expect(missingAssetJson['demirbasVerified']).toBe(false);

    const lotCountBefore = await driver.withTenantTransaction(tenantIdA, async (c) => {
      const r = await c.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid`,
        [tenantIdA],
      );
      return Number(r.rows[0]?.cnt ?? 0);
    });
    expect(lotCountBefore).toBe(0);

    // 2. Seed real cmms_equipment_asset but NO spare part SKU -> 409 INSUFFICIENT_SPARE_PART_STOCK
    const realAssetCode = `CHILLER_${sufA}`;
    const realSkuCode = `VALVE_${sufA}`;
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.cmms_equipment_asset (tenant_id, asset_code, asset_qr_code, asset_name, unit_id, category)
         VALUES ($1::uuid, $2, $2, 'Primary Geothermal Exchanger', $3::uuid, 'HVAC_THERMAL')`,
        [tenantIdA, realAssetCode, unitOooId],
      );
    });

    const missingStockResp = await fetch(`${staffPwaUrl}/api/staff/log-preventive-maintenance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        assetId: realAssetCode,
        taskType: 'HEAT_EXCHANGER_DESCALE',
        sparePartSku: realSkuCode,
        sparePartQtyUsed: 2,
      }),
    });
    expect(missingStockResp.status).toBe(409);
    const missingStockJson = (await missingStockResp.json()) as Record<string, unknown>;
    expect(missingStockJson['error']).toBe('INSUFFICIENT_SPARE_PART_STOCK');

    // 3. Seed real WMS SKU + physical lot (qty=10) -> PM succeeds & depletes real lot 10 -> 8
    const skuId = crypto.randomUUID();
    const depotId = crypto.randomUUID();
    const lotId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Valve Kit', 'ADET', 'ADET', 'ADET', '150.01', '740.01')`,
        [skuId, tenantIdA, realSkuCode],
      );
      await client.query(
        `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Engineering Store')`,
        [depotId, tenantIdA, `DEP_${sufA}`],
      );
      await client.query(
        `INSERT INTO public.wms_depot_physical_lot
           (lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '00000000000000', '2026-12-01'::date, '2028-12-01'::date, 10.0000, 45.0000)`,
        [lotId, tenantIdA, vknIdA, depotId, skuId],
      );
    });

    const realPmResp = await fetch(`${staffPwaUrl}/api/staff/log-preventive-maintenance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        assetId: realAssetCode,
        taskType: 'HEAT_EXCHANGER_DESCALE',
        sparePartSku: realSkuCode,
        sparePartQtyUsed: 2,
      }),
    });
    expect(realPmResp.status).toBe(200);
    const realPmJson = (await realPmResp.json()) as Record<string, unknown>;
    expect(realPmJson['assetVerified']).toBe(true);
    expect(realPmJson['depletedCostTry']).toBe('90.00');
    const remainingQty = await driver.withTenantTransaction(tenantIdA, async (c) => {
      const r = await c.query<{ qty: string }>(
        `SELECT qty_on_hand_stock_uom::text AS qty FROM public.wms_depot_physical_lot WHERE lot_id = $1::uuid`,
        [lotId],
      );
      return Number(r.rows[0]?.qty ?? -1);
    });
    expect(remainingQty).toBe(8);

    // 4. Live Legionella Telemetry (empty -> compliant -> out-of-range ALERT)
    const rpcCtx: RpcExecutionContext = {
      rpcId: 'leg_test',
      router: 'cmmsAndLegionella',
      procedure: 'getLegionellaTelemetry',
      callType: 'QUERY',
      actor: {
        id: gmUsernameA,
        tenantUuid: tenantIdA,
        tenantId: tenantIdA,
        roleCode: 'GENERAL_MANAGER',
        departmentNo: 1,
        privilegeTier: 40,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: ['*'],
      },
      scopeContext: { tenantId: tenantIdA },
      tenantId: tenantIdA,
    };

    const handlerEmpty = (await DOMAIN_ROUTER_HANDLERS.cmmsAndLegionella.getLegionellaTelemetry(
      { tenantId: tenantIdA },
      rpcCtx,
    )) as Record<string, unknown>;
    expect((handlerEmpty['domainResult'] as Record<string, unknown>)['status']).toBe('NO_TELEMETRY_RECORDED');
    expect((handlerEmpty['domainResult'] as Record<string, unknown>)['secondaryGeothermalReturnTempC']).toBeNull();

    // Insert compliant reading (>= 50°C return loop) first and verify COMPLIANT telemetry
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.engineering_legionella_and_energy_log
           (tenant_id, seller_vkn_id, business_date, loop_type, loop_code, boiler_or_source_temp_c, return_loop_temp_c, lab_legionella_cfu_l, recorded_at)
         VALUES ($1::uuid, $2::uuid, $3::date, 'THERMAL_LOOP', 'LOOP-NORTH', 63.0, 55.2, 0, NOW() - INTERVAL '5 minutes')`,
        [tenantIdA, vknIdA, initialBusinessDate],
      );
    });
    const handlerCompliant = (await DOMAIN_ROUTER_HANDLERS.cmmsAndLegionella.getLegionellaTelemetry(
      { tenantId: tenantIdA },
      rpcCtx,
    )) as Record<string, unknown>;
    const compliantResult = handlerCompliant['domainResult'] as Record<string, unknown>;
    expect(compliantResult['status']).toBe('COMPLIANT');
    expect(compliantResult['secondaryGeothermalReturnTempC']).toBe('55.20');
    expect(compliantResult['statutoryFiftyDegreeCompliance']).toBe(true);

    // Insert real out-of-range reading (< 50°C return loop) into PG
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.engineering_legionella_and_energy_log
           (tenant_id, seller_vkn_id, business_date, loop_type, loop_code, boiler_or_source_temp_c, return_loop_temp_c, lab_legionella_cfu_l, recorded_at)
         VALUES ($1::uuid, $2::uuid, $3::date, 'THERMAL_LOOP', 'LOOP-NORTH', 61.5, 43.2, 0, NOW())`,
        [tenantIdA, vknIdA, initialBusinessDate],
      );
    });

    const handlerAlert = (await DOMAIN_ROUTER_HANDLERS.cmmsAndLegionella.getLegionellaTelemetry(
      { tenantId: tenantIdA },
      rpcCtx,
    )) as Record<string, unknown>;
    const alertResult = handlerAlert['domainResult'] as Record<string, unknown>;
    expect(alertResult['status']).toBe('ALERT');
    expect(alertResult['legionellaRiskLevel']).toBe('ALERT');
    expect(alertResult['secondaryGeothermalReturnTempC']).toBe('43.20');
    expect(alertResult['statutoryFiftyDegreeCompliance']).toBe(false);
    expect(Array.isArray(alertResult['alerts']) && (alertResult['alerts'] as unknown[]).length).toBeGreaterThanOrEqual(1);

    const bridgeRes = await executeStatefulRouterProcedure(
      tenantIdA,
      'cmmsAndLegionella',
      'getLegionellaTelemetry',
      rpcCtx.actor,
      {},
      { callType: 'QUERY', scopeContext: rpcCtx.scopeContext },
    );
    expect(bridgeRes.success).toBe(true);
    expect(((bridgeRes.data as Record<string, unknown>)['domainResult'] as Record<string, unknown>)['status']).toBe('ALERT');

    // 5. CMMS UI inputs: LiveCmmsWorkOrderPanel & Staff PWA /maintenance both expose oooStartDate, oooEndDate, holdClassification
    const panelHtml = renderToHtml(
      LiveCmmsWorkOrderPanel({
        liveState: queryLiveScreenStateSnapshot('OPS-03', rpcCtx.actor, tenantIdA),
      }),
    );
    expect(panelHtml).toContain('name="oooStartDate"');
    expect(panelHtml).toContain('name="oooEndDate"');
    expect(panelHtml).toContain('name="holdClassification"');

    const maintResp = await fetch(`${staffPwaUrl}/maintenance`, {
      headers: { Cookie: cookieA },
    });
    expect(maintResp.status).toBe(200);
    const maintHtml = await maintResp.text();
    expect(maintHtml).toContain('name="oooStartDate"');
    expect(maintHtml).toContain('name="oooEndDate"');
    expect(maintHtml).toContain('name="holdClassification"');

    // Overlapping OOO work order against room 601 CONFIRMED arrival (2026-12-15..2026-12-17) blocks cleanly; non-overlapping future window succeeds
    const oooBlocked = await fetch(`${portalUrlA}/api/core-pms/cmms/work-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA, 'X-Tenant-Id': tenantKeyA },
      body: JSON.stringify({
        unitId: unitVipId,
        woPriority: 'HIGH',
        holdClassification: 'OUT_OF_ORDER',
        oooStartDate: '2026-12-15',
        oooEndDate: '2026-12-16',
        issueDescription: 'Overlaps CONFIRMED arrival',
      }),
    });
    expect(oooBlocked.status).toBe(409);

    const oooSuccess = await fetch(`${portalUrlA}/api/core-pms/cmms/work-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA, 'X-Tenant-Id': tenantKeyA },
      body: JSON.stringify({
        unitId: unitOooId,
        woPriority: 'NORMAL',
        holdClassification: 'OUT_OF_ORDER',
        oooStartDate: '2027-06-01',
        oooEndDate: '2027-06-04',
        issueDescription: 'Scheduled Summer Valve Replacement',
      }),
    });
    expect(oooSuccess.status).toBe(201);
    const oooJson = (await oooSuccess.json()) as { workOrder: { ooo_start_date: string; ooo_end_date: string } };
    expect(oooJson.workOrder.ooo_start_date).toBe('2027-06-01');
    expect(oooJson.workOrder.ooo_end_date).toBe('2027-06-04');
  });

  it('W6-6.3a: O(1) tenant_revision bumps on core & secondary tables, removes 15s PG_TABLES_FRESHNESS_TTL blind spot, paginates >100 Tape Chart reservations, expires schemaInvalidTableKeys, renders snapshotErrorBanner, and avoids mutating shared StatefulRouterSynchronizer', async () => {
    // 1. Cold refresh + verify shared StatefulRouterSynchronizer is NOT wiped/mutated
    const syncA = getRouterStateSynchronizer(tenantIdA);
    const sentinelKey = `SENTINEL_${sufA}`;
    syncA.state.units.set(sentinelKey, {
      unitId: sentinelKey,
      unitNumber: sentinelKey,
      categoryCode: 'SENTINEL',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'INSPECTED',
      lockOffCoupled: false,
      isOutOfOrder: false,
    } as never);

    invalidateLivePgSnapshotCache(tenantIdA);
    const revBeforeSecondary = await dynamicRepo.queryTenantRevisionToken(tenantIdA);
    const snapCold = await refreshLivePgSnapshot(tenantIdA, true, 'full');
    expect(snapCold).not.toBeNull();
    expect(snapCold!.viewUnits).toBeDefined();
    // Shared synchronizer sentinel must still exist intact (zero clearing/mutation during snapshot refresh!)
    expect(syncA.state.units.has(sentinelKey)).toBe(true);
    syncA.state.units.delete(sentinelKey);

    // 2. Write directly to a secondary table (cms_iptv_content_item) -> O(1) trigger bumps tenant_revision AND live-pg-cache reloads immediately without 15s blind spot
    const cmsContentId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.cms_iptv_content_item (content_id, tenant_id, channel_code, title)
         VALUES ($1::uuid, $2::uuid, 'CH-W6S06', 'Thermal Notice O1')`,
        [cmsContentId, tenantIdA],
      );
    });
    const revAfterSecondary = await dynamicRepo.queryTenantRevisionToken(tenantIdA);
    expect(Number(revAfterSecondary)).toBeGreaterThan(Number(revBeforeSecondary));

    const telemetryBefore = getLivePgCacheTelemetry(tenantIdA);
    const snapImmediate = await refreshLivePgSnapshot(tenantIdA, false);
    expect(snapImmediate).not.toBeNull();
    expect(
      snapImmediate!.pgTables['cms_iptv_content_item']?.some(
        (r) => String(r['content_id']) === cmsContentId,
      ),
    ).toBe(true);
    expect(getLivePgCacheTelemetry(tenantIdA).revisionCheckMisses).toBe(
      telemetryBefore.revisionCheckMisses + 1,
    );

    // 3. Seed > 100 (125) reservations across date windows & verify pagination returns >100 cleanly across pages
    const profId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantIdA, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES ($1::uuid, $2::uuid, 'TCKK', '32222222201', 'TR', 'Bulk', 'Traveler', '1990-01-01', 'F')`,
        [profId, tenantIdA],
      );
      const valuesSql: string[] = [];
      const params: unknown[] = [tenantIdA, profId, catIdA, rpIdA];
      for (let i = 0; i < 125; i += 1) {
        const idxBase = params.length;
        params.push(crypto.randomUUID(), `BULK${String(i).padStart(3, '0')}_${sufA}`.slice(0, 16), '2027-02-01', '2027-02-03');
        valuesSql.push(
          `($${idxBase + 1}::uuid, $1::uuid, $${idxBase + 2}, $2::uuid, $3::uuid, NULL, $4::uuid, 'DIRECT_PMS', $${idxBase + 3}::date, $${idxBase + 4}::date, 'CONFIRMED', 2200.00)`,
        );
      }
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
           rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try
         ) VALUES ${valuesSql.join(', ')}`,
        params,
      );
    });

    const page1Resp = await fetch(
      `${portalUrlA}/api/core-pms/reservations?startDate=2027-02-01&endDate=2027-02-10&page=1&pageSize=70`,
      { headers: { Cookie: cookieA, 'X-Tenant-Id': tenantKeyA } },
    );
    expect(page1Resp.status).toBe(200);
    const page1Json = (await page1Resp.json()) as {
      rows: Array<Record<string, unknown>>;
      totalCount: number;
      page: number;
      hasMore: boolean;
    };
    expect(page1Json.totalCount).toBe(125);
    expect(page1Json.rows.length).toBe(70);
    expect(page1Json.hasMore).toBe(true);

    const page2Resp = await fetch(
      `${portalUrlA}/api/core-pms/reservations?startDate=2027-02-01&endDate=2027-02-10&page=2&pageSize=70`,
      { headers: { Cookie: cookieA, 'X-Tenant-Id': tenantKeyA } },
    );
    const page2Json = (await page2Resp.json()) as {
      rows: Array<Record<string, unknown>>;
      totalCount: number;
      page: number;
      hasMore: boolean;
    };
    expect(page2Json.rows.length).toBe(55);
    expect(page2Json.hasMore).toBe(false);

    // Default snapshot window (pageSize=500) captures all 125+ active reservations instead of truncating at 100
    const allSnap = await refreshLivePgSnapshot(tenantIdA, true, 'full');
    expect(allSnap!.pgReservations.length).toBeGreaterThanOrEqual(125);

    // Folio entries pagination API
    const folioResId = allSnap!.pgReservations[0]!.reservation_id;
    await folioRepo.postFolioCharge(tenantIdA, {
      reservationId: folioResId,
      trxCode: 'ROOM_REV',
      grossAmountTry: 1100,
      description: 'Sprint06 Paginated Charge',
    });
    const folioPageResp = await fetch(
      `${portalUrlA}/api/core-pms/folio/entries?page=1&pageSize=10`,
      { headers: { Cookie: cookieA, 'X-Tenant-Id': tenantKeyA } },
    );
    expect(folioPageResp.status).toBe(200);
    const folioPageJson = (await folioPageResp.json()) as {
      rows: unknown[];
      totalCount: number;
      page: number;
    };
    expect(folioPageJson.totalCount).toBeGreaterThanOrEqual(1);
    expect(folioPageJson.rows.length).toBeGreaterThanOrEqual(1);

    // 4. schemaInvalidTableKeys expires automatically after 60_000ms
    const probeKey = `w6_s06_probe_${sufA}`;
    const mutableRegistry = DYNAMIC_DOMAIN_TABLE_REGISTRY as Record<string, DomainTableDefinition>;
    await driver.withTransaction(async (client) => {
      await client.query(`CREATE TABLE IF NOT EXISTS public.${probeKey} (probe_id uuid PRIMARY KEY)`);
    });
    DynamicDomainTableRepository.clearSchemaInvalidTableKeys();
    mutableRegistry[probeKey] = {
      key: probeKey,
      tableName: probeKey,
      pkColumn: 'probe_id',
      orderByColumn: 'missing_col_ttl_check',
      readPermission: 'IT_CONFIG_READ',
      writePermission: 'IT_CONFIG_WRITE',
      fields: [],
    };
    const testRepo = new DynamicDomainTableRepository(driver);
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      await testRepo.queryAllDomainTablesSnapshot(tenantIdA, 10, [probeKey]);
      expect(DynamicDomainTableRepository.getSchemaInvalidTableKeys().has(probeKey)).toBe(true);
      nowSpy.mockReturnValue(1_061_000);
      expect(DynamicDomainTableRepository.getSchemaInvalidTableKeys().has(probeKey)).toBe(false);
    } finally {
      nowSpy.mockRestore();
      delete mutableRegistry[probeKey];
      DynamicDomainTableRepository.clearSchemaInvalidTableKeys();
      await driver.withTransaction(async (client) => {
        await client.query(`DROP TABLE IF EXISTS public.${probeKey}`);
      });
    }

    // 5. snapshotErrorBanner renders in SSR HTML when live snapshot refresh degrades
    const badTenantId = crypto.randomUUID();
    const failingActor = {
      id: gmUsernameA,
      tenantUuid: badTenantId,
      tenantId: badTenantId,
      roleCode: 'GENERAL_MANAGER',
      isActive: true,
      sgkVerified: true,
      allowedVknIds: [],
    };
    const closedDriver = new PostgresPoolSqlDriver({ connectionString: 'postgres://invalid:5432/nonexistent' });
    // Trigger snapshot error via DynamicDomainTableRepository error inside live-pg-cache? Instead simulate transient query error cleanly:
    const badSpy = vi
      .spyOn(DynamicDomainTableRepository.prototype, 'queryTenantRevisionToken')
      .mockRejectedValueOnce(new Error('PG_POOL_TRANSIENT_TIMEOUT'));
    try {
      await refreshLivePgSnapshot(tenantIdA, false);
    } finally {
      badSpy.mockRestore();
      await closedDriver.close().catch(() => {});
    }
    const errHtml = renderPortalDocumentHtml({
      screenId: 'PMS-01',
      tenantId: tenantIdA,
      actor: { ...failingActor, tenantUuid: tenantIdA, tenantId: tenantIdA },
    });
    expect(errHtml).toContain('data-testid="snapshot-error-banner"');
    expect(errHtml).toContain('PG_POOL_TRANSIENT_TIMEOUT');

    // Recover cleanly for subsequent checks
    await refreshLivePgSnapshot(tenantIdA, true, 'core-pms');
    expect(getCachedLivePgSnapshot(tenantIdA)?.snapshotError).toBeNull();
  });

  it('W6-6.3b: Stateless cross-lambda HMAC sessions + PG revocation work across independent portal instances, and SSE topics + PG outbox fan out strictly per tenant without cross-tenant leaks', async () => {
    // 1. Cookie issued by Portal Lambda A works on Portal Lambda B (zero shared RAM sessionActors)
    const resFromB = await fetch(`${portalUrlB}/api/core-pms/reservations?page=1&pageSize=5`, {
      headers: { Cookie: cookieA, 'X-Tenant-Id': tenantKeyA },
    });
    expect(resFromB.status).toBe(200);

    // Revoke cookieA in PostgreSQL via Lambda A's gateway -> Lambda B immediately rejects with 401
    const rawToken = cookieA.replace(/^panoptesh_session=/, '');
    await gatewayA.revokeSessionTokenAsync(rawToken, gmUsernameA, 'GENERAL_MANAGER');

    const revokedOnB = await fetch(`${portalUrlB}/api/core-pms/reservations?page=1&pageSize=5`, {
      headers: { Cookie: cookieA, 'X-Tenant-Id': tenantKeyA },
    });
    expect(revokedOnB.status).toBe(401);

    // Re-login fresh on Lambda A for SSE checks
    const reloginA = await fetch(`${portalUrlA}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Tenant-Id': tenantKeyA },
      body: JSON.stringify({ tenantId: tenantIdA, actorId: gmUsernameA, pinCode: gmPin }),
    });
    expect(reloginA.status).toBe(200);
    cookieA = extractSessionCookie(reloginA.headers.get('set-cookie'));

    // 2. Verify strictly tenant-scoped topic naming & cross-tenant rejection on /api/events
    expect(buildTenantScopedSseTopic(tenantIdA, 'god-view-telemetry')).toBe(`${tenantIdA}:god-view-telemetry`);
    const crossTenantSpoof = await fetch(`${portalUrlB}/api/events?snapshot=true&tenantId=${tenantKeyA}`, {
      headers: { Cookie: cookieB },
    });
    expect(crossTenantSpoof.status).toBe(403);

    // 3. Cross-lambda SSE fan-out via PG realtime_event_outbox:
    // Connect live SSE streams on Portal Lambda B for BOTH Tenant A and Tenant B.
    // Publish from Portal Lambda A / Gateway A ONLY for Tenant A -> Tenant A stream on Lambda B receives it; Tenant B stream receives ZERO Tenant A events!
    const marker = `CROSS_LAMBDA_${crypto.randomUUID().slice(0, 8)}`;

    const streamPromiseA = readSseChunkUntil(
      `${portalUrlB}/api/events/stream?topic=god-view-telemetry`,
      { Cookie: cookieA, Accept: 'text/event-stream' },
      (txt) => txt.includes(marker),
      5000,
    );

    const streamPromiseB = readSseChunkUntil(
      `${portalUrlB}/api/events/stream?topic=god-view-telemetry`,
      { Cookie: cookieB, Accept: 'text/event-stream' },
      (txt) => txt.includes(marker),
      1500,
    );

    // Allow SSE streams on Lambda B to initialize baseline watermark cleanly, then publish from Lambda A directly via Gateway A & PG Outbox
    await new Promise((r) => setTimeout(r, 300));
    await outboxRepo.publishEvent(tenantIdA, {
      topic: 'god-view-telemetry',
      eventName: 'PMS_CROSS_LAMBDA_EVENT',
      payload: { marker, tenantId: tenantIdA },
    });

    const [streamResA, streamResB] = await Promise.all([streamPromiseA, streamPromiseB]);
    expect(streamResA.status).toBe(200);
    expect(streamResA.body).toContain(marker);
    expect(streamResA.body).toContain('PMS_CROSS_LAMBDA_EVENT');

    expect(streamResB.status).toBe(200);
    expect(streamResB.body).not.toContain(marker);
  });
});
