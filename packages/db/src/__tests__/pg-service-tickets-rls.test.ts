import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  ServiceTicketRepository,
  type TicketActorContext,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('PostgreSQL 17.11 Forced RLS & Interlocks: Service Tickets', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const repo = new ServiceTicketRepository(driver);

  const tenantId = crypto.randomUUID();
  const otherTenantId = crypto.randomUUID();
  const businessDate = '2026-12-03';

  // Staff UUIDs
  const gmUserId = crypto.randomUUID();
  const fnbLeadUserId = crypto.randomUUID();
  const fnbWaiterAUserId = crypto.randomUUID();
  const fnbWaiterBUserId = crypto.randomUUID();
  const hkLeadUserId = crypto.randomUUID();
  const hkAttendantUserId = crypto.randomUUID();
  const engLeadUserId = crypto.randomUUID();
  const dutyMgrUserId = crypto.randomUUID();
  const ymmAuditorUserId = crypto.randomUUID();

  // Guest profile UUIDs
  const guestAProfileId = crypto.randomUUID();
  const guestBProfileId = crypto.randomUUID();

  // Facility / CMMS / HK interlock fixtures
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const cmmsWoId = crypto.randomUUID();
  const hkTaskId = crypto.randomUUID();

  const gmActor: TicketActorContext = {
    tenantId,
    actorUserUuid: gmUserId,
    actorRoleCode: 'GENERAL_MANAGER',
    actorKind: 'STAFF',
    departmentNo: 1,
    privilegeTier: 40,
  };

  const dutyMgrActor: TicketActorContext = {
    tenantId,
    actorUserUuid: dutyMgrUserId,
    actorRoleCode: 'ASSISTANT_FOM_DUTY_MANAGER',
    actorKind: 'STAFF',
    departmentNo: 5,
    privilegeTier: 30,
  };

  const fnbLeadActor: TicketActorContext = {
    tenantId,
    actorUserUuid: fnbLeadUserId,
    actorRoleCode: 'FNB_MANAGER',
    actorKind: 'STAFF',
    departmentNo: 9,
    privilegeTier: 20,
    supervisedDeptNos: [9, 10],
  };

  const fnbWaiterAActor: TicketActorContext = {
    tenantId,
    actorUserUuid: fnbWaiterAUserId,
    actorRoleCode: 'WAITER',
    actorKind: 'STAFF',
    departmentNo: 9,
    privilegeTier: 10,
  };

  const fnbWaiterBActor: TicketActorContext = {
    tenantId,
    actorUserUuid: fnbWaiterBUserId,
    actorRoleCode: 'WAITER',
    actorKind: 'STAFF',
    departmentNo: 9,
    privilegeTier: 10,
  };

  const hkLeadActor: TicketActorContext = {
    tenantId,
    actorUserUuid: hkLeadUserId,
    actorRoleCode: 'EXECUTIVE_HOUSEKEEPER',
    actorKind: 'STAFF',
    departmentNo: 7,
    privilegeTier: 20,
    supervisedDeptNos: [7],
  };

  const hkAttendantActor: TicketActorContext = {
    tenantId,
    actorUserUuid: hkAttendantUserId,
    actorRoleCode: 'ROOM_ATTENDANT',
    actorKind: 'STAFF',
    departmentNo: 7,
    privilegeTier: 10,
  };

  const engLeadActor: TicketActorContext = {
    tenantId,
    actorUserUuid: engLeadUserId,
    actorRoleCode: 'CHIEF_ENGINEER',
    actorKind: 'STAFF',
    departmentNo: 12,
    privilegeTier: 20,
    supervisedDeptNos: [12],
  };

  const ymmAuditorActor: TicketActorContext = {
    tenantId,
    actorUserUuid: ymmAuditorUserId,
    actorRoleCode: 'EXTERNAL_YMM_AUDITOR',
    actorKind: 'STAFF',
    departmentNo: 4,
    privilegeTier: 20,
    isYmmAuditor: true,
  };

  const guestAActor: TicketActorContext = {
    tenantId,
    actorUserUuid: guestAProfileId,
    actorRoleCode: 'GUEST',
    actorKind: 'GUEST',
    departmentNo: 18,
    privilegeTier: 0,
  };

  const guestBActor: TicketActorContext = {
    tenantId,
    actorUserUuid: guestBProfileId,
    actorRoleCode: 'GUEST',
    actorKind: 'GUEST',
    departmentNo: 18,
    privilegeTier: 0,
  };

  beforeAll(async () => {
    const codeSuffix = tenantId.slice(0, 8);
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `TKT_${codeSuffix}`, `Ticket RLS Test Campus ${codeSuffix}`, businessDate],
      );

      const staffRows: Array<[string, string, string, string, number]> = [
        [gmUserId, `gm_${codeSuffix}`, 'Test GM', 'GENERAL_MANAGER', 1],
        [dutyMgrUserId, `dm_${codeSuffix}`, 'Test Duty Manager', 'ASSISTANT_FOM_DUTY_MANAGER', 5],
        [fnbLeadUserId, `fnbl_${codeSuffix}`, 'Test FnB Lead', 'FNB_MANAGER', 9],
        [fnbWaiterAUserId, `fnba_${codeSuffix}`, 'Test Waiter A', 'WAITER', 9],
        [fnbWaiterBUserId, `fnbb_${codeSuffix}`, 'Test Waiter B', 'WAITER', 9],
        [hkLeadUserId, `hkl_${codeSuffix}`, 'Test HK Lead', 'EXECUTIVE_HOUSEKEEPER', 7],
        [hkAttendantUserId, `hka_${codeSuffix}`, 'Test HK Attendant', 'ROOM_ATTENDANT', 7],
        [engLeadUserId, `engl_${codeSuffix}`, 'Test Chief Eng', 'CHIEF_ENGINEER', 12],
        [ymmAuditorUserId, `ymm_${codeSuffix}`, 'Test YMM Auditor', 'EXTERNAL_YMM_AUDITOR', 4],
      ];
      for (const [uid, uname, fname, role, dept] of staffRows) {
        await client.query(
          `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, is_active)
           VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, true)`,
          [uid, tenantId, uname, fname, role, dept],
        );
      }

      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $3::uuid, 'TR', 'Ahmet', 'Yilmaz'),
                ($2::uuid, $3::uuid, 'TR', 'Mehmet', 'Demir')`,
        [guestAProfileId, guestBProfileId, tenantId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Test Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BLK_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Test Suite', 2, 1)`,
        [categoryId, tenantId, `CAT_${codeSuffix}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id)
         VALUES ($1::uuid, $2::uuid, '9901', $3::uuid, 1, 'SEC-1', $4::uuid)`,
        [unitId, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.cmms_engineering_work_order (wo_id, tenant_id, unit_id, wo_priority, hold_classification, wo_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'HIGH', 'OOO', 'OPEN')`,
        [cmmsWoId, tenantId, unitId],
      );
      await client.query(
        `INSERT INTO public.hk_room_cleaning_task (hk_task_id, tenant_id, unit_id, business_date, task_type, effort_credits, queue_position_order, task_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 'DEEP_CLEAN', 2.0, 1, 'DIRTY')`,
        [hkTaskId, tenantId, unitId, businessDate],
      );
    });
  });

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.service_ticket_escalation_log WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.service_ticket_event WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.service_ticket WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.service_ticket_tenant_seq WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid`, [tenantId]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
      });
    } finally {
      await driver.close();
    }
  });

  it('enforces all 4 visibility scopes (DEPARTMENT_ALL, DEPT_LEAD_ONLY, ASSIGNEE_AND_LEAD, EXECUTIVE_CONFIDENTIAL) under Forced RLS', async () => {
    // 1. DEPARTMENT_ALL -> Dept 9
    const deptAllTkt = await repo.createTicket(fnbLeadActor, {
      inboundChannel: 'RESTAURANT_POS',
      categoryCode: 'GENERAL_SUPPORT',
      subject: 'Dept 9 Coffee Machine Calibration',
      descriptionText: 'Barista station 2 requires grind adjustment.',
      targetDepartmentNo: 9,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    // Peer in Dept 9 sees it; unrelated Dept 7 staff does NOT
    expect(await repo.getTicketWithTimeline(fnbWaiterAActor, deptAllTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(hkAttendantActor, deptAllTkt.ticket_id)).toBeNull();

    // 2. DEPT_LEAD_ONLY -> Dept 9
    const leadOnlyTkt = await repo.createTicket(gmActor, {
      inboundChannel: 'CALL_CENTER',
      categoryCode: 'FNB_DISSATISFACTION',
      subject: 'VIP Dinner Dissatisfaction Complaint',
      descriptionText: 'Guest reported cold main course at thermal terrace.',
      targetDepartmentNo: 9,
      visibilityScope: 'DEPT_LEAD_ONLY',
      businessDate,
    });

    expect(await repo.getTicketWithTimeline(fnbLeadActor, leadOnlyTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(dutyMgrActor, leadOnlyTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(fnbWaiterAActor, leadOnlyTkt.ticket_id)).toBeNull();

    // 3. ASSIGNEE_AND_LEAD -> Dept 9 assigned to Waiter A
    const assigneeTkt = await repo.createTicket(fnbLeadActor, {
      inboundChannel: 'STAFF_PWA',
      categoryCode: 'GENERAL_SUPPORT',
      subject: 'Private Wine Cellar Audit',
      descriptionText: 'Count vintage stock assigned solely to Waiter A.',
      targetDepartmentNo: 9,
      visibilityScope: 'ASSIGNEE_AND_LEAD',
      assigneeUserId: fnbWaiterAUserId,
      businessDate,
    });

    expect(await repo.getTicketWithTimeline(fnbWaiterAActor, assigneeTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(fnbLeadActor, assigneeTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(fnbWaiterBActor, assigneeTkt.ticket_id)).toBeNull();

    // 4. EXECUTIVE_CONFIDENTIAL -> Dept 9 (escalation_level = 0)
    const execTkt = await repo.createTicket(gmActor, {
      inboundChannel: 'FRONT_DESK',
      categoryCode: 'VIP_RECOVERY',
      subject: 'Executive Confidential Protocol Incident',
      descriptionText: 'Restricted strictly to GM/Executive tier.',
      targetDepartmentNo: 9,
      visibilityScope: 'EXECUTIVE_CONFIDENTIAL',
      businessDate,
    });

    expect(await repo.getTicketWithTimeline(gmActor, execTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(fnbLeadActor, execTkt.ticket_id)).toBeNull();
    expect(await repo.getTicketWithTimeline(fnbWaiterAActor, execTkt.ticket_id)).toBeNull();
    expect(await repo.getTicketWithTimeline(dutyMgrActor, execTkt.ticket_id)).toBeNull();

    // Cross-tenant anti-IDOR check
    const crossTenantGm: TicketActorContext = { ...gmActor, tenantId: otherTenantId };
    expect(await repo.getTicketWithTimeline(crossTenantGm, deptAllTkt.ticket_id)).toBeNull();
  });

  it('enforces Guest-only isolation (GUEST_VISIBLE vs INTERNAL_STAFF) and anti-IDOR null returns', async () => {
    const guestTkt = await repo.createTicket(guestAActor, {
      inboundChannel: 'GUEST_SUPERAPP',
      categoryCode: 'HOUSEKEEPING',
      subject: 'Extra Thermal Towels Needed',
      descriptionText: 'Please deliver 2 bathrobes to Suite 9901.',
      targetDepartmentNo: 7,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    expect(guestTkt.is_guest_visible).toBe(true);
    expect(guestTkt.created_by_guest_profile_id).toBe(guestAProfileId);

    // Staff adds an INTERNAL_STAFF note and a GUEST_VISIBLE reply
    await repo.addComment(hkAttendantActor, guestTkt.ticket_id, {
      commentBody: 'INTERNAL: Linen closet 2B low on XL robes, pulling from laundry.',
      audienceScope: 'INTERNAL_STAFF',
    });
    await repo.addComment(hkAttendantActor, guestTkt.ticket_id, {
      commentBody: 'Your thermal bathrobes are on the way to Suite 9901.',
      audienceScope: 'GUEST_VISIBLE',
    });

    // Guest A sees ONLY GUEST_VISIBLE events — never INTERNAL_STAFF
    const guestAView = await repo.getTicketWithTimeline(guestAActor, guestTkt.ticket_id);
    expect(guestAView).not.toBeNull();
    expect(guestAView!.events.every((e) => e.audience_scope === 'GUEST_VISIBLE')).toBe(true);
    expect(guestAView!.events.some((e) => e.comment_body?.includes('INTERNAL:'))).toBe(false);
    expect(guestAView!.events.some((e) => e.comment_body?.includes('on the way'))).toBe(true);

    // Staff sees both internal and guest-visible events
    const staffView = await repo.getTicketWithTimeline(hkAttendantActor, guestTkt.ticket_id);
    expect(staffView).not.toBeNull();
    expect(staffView!.events.some((e) => e.audience_scope === 'INTERNAL_STAFF')).toBe(true);

    // Guest B (another guest) gets uniform null (anti-IDOR) on read and write
    expect(await repo.getTicketWithTimeline(guestBActor, guestTkt.ticket_id)).toBeNull();
    expect(
      await repo.addComment(guestBActor, guestTkt.ticket_id, { commentBody: 'Unauthorized reply' }),
    ).toBeNull();
  });

  it('enforces YMM auditor read-only restrictions (financial scope only, zero writes)', async () => {
    const billingTkt = await repo.createTicket(gmActor, {
      inboundChannel: 'FRONT_DESK',
      categoryCode: 'BILLING_FINANCE_DISPUTE',
      subject: 'Konaklama Vergisi Invoice Dispute',
      descriptionText: 'Corporate agency requests KDV breakdown audit.',
      targetDepartmentNo: 4,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    const hkTkt = await repo.createTicket(hkLeadActor, {
      inboundChannel: 'STAFF_PWA',
      categoryCode: 'HOUSEKEEPING',
      subject: 'Minibar Restock Checklist',
      descriptionText: 'Routine floor 1 minibar restock.',
      targetDepartmentNo: 7,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    // YMM auditor CAN read DEPARTMENT_ALL billing ticket, CANNOT read HK ticket
    expect(await repo.getTicketWithTimeline(ymmAuditorActor, billingTkt.ticket_id)).not.toBeNull();
    expect(await repo.getTicketWithTimeline(ymmAuditorActor, hkTkt.ticket_id)).toBeNull();

    // YMM auditor CANNOT create a ticket or add a comment (Forced RLS rejects INSERT)
    await expect(
      repo.createTicket(ymmAuditorActor, {
        inboundChannel: 'FRONT_DESK',
        categoryCode: 'BILLING_FINANCE_DISPUTE',
        subject: 'Unauthorized YMM Create',
        descriptionText: 'Must be rejected by RLS.',
        targetDepartmentNo: 4,
        businessDate,
      }),
    ).rejects.toThrow();

    await expect(
      repo.addComment(ymmAuditorActor, billingTkt.ticket_id, {
        commentBody: 'Unauthorized YMM comment',
      }),
    ).rejects.toThrow();
  });

  it('enforces Guest UPDATE guard trigger (blocks field mutation & illegal status jumps, allows RESOLVED -> VERIFIED_CLOSED)', async () => {
    const tkt = await repo.createTicket(guestAActor, {
      inboundChannel: 'GUEST_SUPERAPP',
      categoryCode: 'HOUSEKEEPING',
      subject: 'Pillow Menu Request',
      descriptionText: 'Orthopedic pillow needed.',
      targetDepartmentNo: 7,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    // Direct SQL attempt by Guest to mutate priority_code or target_department_no must fail
    await expect(
      driver.withTenantActorTransaction(
        {
          tenantUuid: tenantId,
          actorUserUuid: guestAProfileId,
          actorKind: 'GUEST',
          departmentNo: 18,
          privilegeTier: 0,
        },
        async (client) => {
          await client.query(
            `UPDATE public.service_ticket SET priority_code = 'CRITICAL_VIP' WHERE ticket_id = $1::uuid`,
            [tkt.ticket_id],
          );
        },
      ),
    ).rejects.toThrow(/FORBIDDEN_GUEST_TICKET_FIELD_MUTATION/);

    // Guest attempting OPEN -> CANCELLED must fail with FORBIDDEN_GUEST_TICKET_STATUS_TRANSITION
    await expect(
      repo.transitionStatus(guestAActor, tkt.ticket_id, {
        targetStatus: 'CANCELLED',
        commentBody: 'Guest trying illegal cancel',
      }),
    ).rejects.toThrow(/FORBIDDEN_GUEST_TICKET_STATUS_TRANSITION/);

    // Staff resolves the ticket -> Guest CAN verify & close (RESOLVED -> VERIFIED_CLOSED)
    const resolved = await repo.transitionStatus(hkAttendantActor, tkt.ticket_id, {
      targetStatus: 'RESOLVED',
      resolutionSummary: 'Orthopedic pillow delivered to Suite 9901.',
    });
    expect(resolved?.ticket_status).toBe('RESOLVED');

    const closed = await repo.transitionStatus(guestAActor, tkt.ticket_id, {
      targetStatus: 'VERIFIED_CLOSED',
      guestCsat1to5: 5,
      commentBody: 'Thank you!',
    });
    expect(closed?.ticket_status).toBe('VERIFIED_CLOSED');
  });

  it('enforces escalation log INSERT guard and anti-ping-pong L2 escalation on >= 2 transfers', async () => {
    const tkt = await repo.createTicket(hkLeadActor, {
      inboundChannel: 'FRONT_DESK',
      categoryCode: 'REPAIR_CMMS',
      subject: 'Thermal Valve Noise in Corridor',
      descriptionText: 'Needs routing triage.',
      targetDepartmentNo: 7,
      visibilityScope: 'DEPARTMENT_ALL',
      businessDate,
    });

    // Low-tier staff (tier 10) cannot directly insert into service_ticket_escalation_log
    await expect(
      driver.withTenantActorTransaction(
        {
          tenantUuid: tenantId,
          actorUserUuid: hkAttendantUserId,
          actorKind: 'STAFF',
          departmentNo: 7,
          privilegeTier: 10,
        },
        async (client) => {
          await client.query(
            `INSERT INTO public.service_ticket_escalation_log
               (tenant_id, ticket_id, sla_cycle_no, escalation_level, breach_kind, notified_role_code)
             VALUES ($1::uuid, $2::uuid, 1, 1, 'FRT_BREACH', 'DEPT_LEAD')`,
            [tenantId, tkt.ticket_id],
          );
        },
      ),
    ).rejects.toThrow();

    // Transfer 1: Dept 7 -> Dept 12 (transfer_count = 1, escalation_level stays 0)
    const xfer1 = await repo.transferDepartment(hkLeadActor, tkt.ticket_id, {
      targetDepartmentNo: 12,
      transferReasonCode: 'MECHANICAL_VALVE',
      note: 'Forwarding to Technical Engineering',
    });
    expect(xfer1?.transfer_count).toBe(1);
    expect(xfer1?.escalation_level).toBe(0);

    // Transfer 2: Dept 12 -> Dept 5 (anti-ping-pong triggers L2 escalation + BOUNCE_THRESHOLD log)
    const xfer2 = await repo.transferDepartment(engLeadActor, tkt.ticket_id, {
      targetDepartmentNo: 5,
      transferReasonCode: 'NEEDS_ROOM_MOVE',
      note: 'Forwarding to Front Office for room move',
    });
    expect(xfer2?.transfer_count).toBe(2);
    expect(xfer2?.escalation_level).toBe(2);

    const escLogs = await driver.withTenantActorTransaction(
      {
        tenantUuid: tenantId,
        actorUserUuid: gmUserId,
        actorKind: 'STAFF',
        departmentNo: 1,
        privilegeTier: 40,
      },
      async (client) =>
        client.query<{ breach_kind: string; escalation_level: number }>(
          `SELECT breach_kind, escalation_level
             FROM public.service_ticket_escalation_log
            WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
          [tenantId, tkt.ticket_id],
        ),
    );
    expect(escLogs.rows.some((r) => r.breach_kind === 'BOUNCE_THRESHOLD' && r.escalation_level === 2)).toBe(true);
  });

  it('enforces CMMS OOO -> HK INSPECTED closure interlock and aggregates v_service_ticket_dept_kpi', async () => {
    const oooTkt = await repo.createTicket(engLeadActor, {
      inboundChannel: 'INSPECTION',
      categoryCode: 'REPAIR_CMMS',
      subject: 'Suite 9901 Thermal Pipe OOO Repair',
      descriptionText: 'Linked to OOO CMMS WO and post-repair HK inspection.',
      targetDepartmentNo: 12,
      visibilityScope: 'DEPARTMENT_ALL',
      unitId,
      cmmsWoId,
      hkTaskId,
      businessDate,
    });

    // 1. Blocked while CMMS WO is OPEN
    await expect(
      repo.transitionStatus(engLeadActor, oooTkt.ticket_id, {
        targetStatus: 'VERIFIED_CLOSED',
        resolutionSummary: 'Attempting premature close before CMMS completion',
      }),
    ).rejects.toThrow(/CMMS_WORK_ORDER_NOT_COMPLETED/);

    // 2. Mark CMMS WO COMPLETED, keep HK task DIRTY -> blocked by HK interlock
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.cmms_engineering_work_order SET wo_status = 'COMPLETED' WHERE wo_id = $1::uuid`,
        [cmmsWoId],
      );
    });

    await expect(
      repo.transitionStatus(engLeadActor, oooTkt.ticket_id, {
        targetStatus: 'VERIFIED_CLOSED',
        resolutionSummary: 'Attempting close before HK post-repair inspection',
      }),
    ).rejects.toThrow(/HK_POST_REPAIR_INSPECTION_REQUIRED/);

    // 3. Mark HK task INSPECTED -> VERIFIED_CLOSED succeeds
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.hk_room_cleaning_task SET task_status = 'INSPECTED' WHERE hk_task_id = $1::uuid`,
        [hkTaskId],
      );
    });

    const verified = await repo.transitionStatus(engLeadActor, oooTkt.ticket_id, {
      targetStatus: 'VERIFIED_CLOSED',
      resolutionSummary: 'CMMS repair completed and HK inspected.',
    });
    expect(verified?.ticket_status).toBe('VERIFIED_CLOSED');
    expect(verified?.verified_closed_at).not.toBeNull();

    // 4. Verify v_service_ticket_dept_kpi returns real live aggregations for this tenant
    const kpis = await repo.getDeptKpis(gmActor);
    expect(kpis.length).toBeGreaterThanOrEqual(3);
    const dept12Kpi = kpis.find((k) => Number(k.target_department_no) === 12);
    expect(dept12Kpi).toBeDefined();
    expect(Number(dept12Kpi!.total_tickets)).toBeGreaterThanOrEqual(1);
    expect(Number(dept12Kpi!.resolved_tickets)).toBeGreaterThanOrEqual(1);
  });
});
