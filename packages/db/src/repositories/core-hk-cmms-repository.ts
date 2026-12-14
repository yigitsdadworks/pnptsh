/**
 * @panoptesh/db — Canonical Housekeeping Tasks, Discrepancy Ops & CMMS Work Orders Repository
 *
 * 100% PostgreSQL-backed operational interlock:
 *   - `public.hk_room_cleaning_task`:
 *       - 2-step maid -> supervisor inspection gate (`DIRTY -> CLEANING_IN_PROGRESS -> CLEAN_UNINSPECTED -> INSPECTED`)
 *       - Supervisor-only `INSPECTED` approval & `FAILED_RECLEAN` -> `DIRTY` loop (`403 SUPERVISOR_INSPECTION_REQUIRED`)
 *       - Real DND + FO-vs-HK Discrepancy (`SLEEP_OUT` / `SKIP`) comparing maid physical occupancy vs live
 *         `reservation_master` (`CHECKED_IN`), auto-creating Dept 05 Front Office `service_ticket` alerts
 *   - `public.cmms_engineering_work_order`:
 *       - Full lifecycle: `OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> VERIFIED` (plus `COMPLETED`)
 *       - Opening an `OOO` work order locks `physical_unit.hk_condition_status = 'OUT_OF_ORDER'`
 *       - Opening an `OOS` work order sets `physical_unit.hk_condition_status = 'OUT_OF_SERVICE'`
 *       - Resolving/Completing an `OOO` work order spawns a `POST_REPAIR_CLEAN` HK task and moves unit to `DIRTY`
 *       - Resolving/Completing an `OOS` work order releases unit back to `previous_hk_condition_status` (or `DIRTY`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { ServiceTicketRepository, type TicketActorContext } from './service-ticket-repository.js';

export type HkDiscrepancyType = 'NONE' | 'DND' | 'SLEEP_OUT' | 'SKIP';
export type HkMaidPhysicalOccupancy = 'OCCUPIED' | 'VACANT' | 'DND';
export type CmmsWorkOrderStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'VERIFIED' | 'COMPLETED';

export const HK_SUPERVISOR_ROLE_CODES = new Set<string>([
  'HOUSEKEEPING_SUP',
  'HOUSEKEEPING_SUPERVISOR',
  'D07_FLOOR_SUPERVISOR',
  'EXECUTIVE_HOUSEKEEPER',
  'D07_EXECUTIVE_HOUSEKEEPER',
  'D07_ASSISTANT_EXECUTIVE_HOUSEKEEPER',
  'DUTY_MANAGER',
  'D05_DUTY_MANAGER',
  'D05_ASSISTANT_FOM_DUTY_MANAGER',
  'GENERAL_MANAGER',
  'D01_GENERAL_MANAGER',
  'SUPER_ADMIN',
  'HK_SUPERVISOR',
  'HK_INSPECTOR',
  'OPERATIONS_DIRECTOR',
  'D01_OPERATIONS_DIRECTOR',
]);

export interface HkActorContext {
  readonly userId?: string | null;
  readonly roleCode?: string | null;
  readonly privilegeTier?: number | null;
  readonly departmentNo?: number | null;
  readonly supervisedDeptNos?: readonly number[] | undefined;
}

export class HkAuthorizationError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(code = 'SUPERVISOR_INSPECTION_REQUIRED', message?: string, statusCode = 403) {
    super(
      message ??
        'Only Housekeeping Supervisors or Managers (privilegeTier >= 30) may approve INSPECTED or fail room inspection.',
    );
    this.name = 'HkAuthorizationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class HkInterlockError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly blockingWorkOrderId: string | null;

  constructor(code: string, message: string, statusCode = 409, blockingWorkOrderId: string | null = null) {
    super(message);
    this.name = 'HkInterlockError';
    this.code = code;
    this.statusCode = statusCode;
    this.blockingWorkOrderId = blockingWorkOrderId;
  }
}

export function isHkSupervisorActor(actor?: HkActorContext | null): boolean {
  if (!actor) return false;
  if (typeof actor.privilegeTier === 'number' && actor.privilegeTier >= 30) {
    return true;
  }
  const normalizedRole = (actor.roleCode ?? '').trim().toUpperCase();
  if (HK_SUPERVISOR_ROLE_CODES.has(normalizedRole)) {
    if (typeof actor.privilegeTier === 'number' && actor.privilegeTier < 20) {
      return false;
    }
    return true;
  }
  return false;
}

export const VALID_HK_TASK_TRANSITIONS: Readonly<Record<string, ReadonlySet<string>>> = {
  QUEUED: new Set(['IN_PROGRESS']),
  DIRTY: new Set(['IN_PROGRESS']),
  FAILED_RECLEAN: new Set(['IN_PROGRESS']),
  IN_PROGRESS: new Set(['CLEAN_DONE']),
  CLEANING_IN_PROGRESS: new Set(['CLEAN_DONE']),
  CLEAN_STARTED: new Set(['CLEAN_DONE']),
  CLEAN_DONE: new Set(['INSPECTED', 'FAILED_RECLEAN']),
  CLEAN: new Set(['INSPECTED', 'FAILED_RECLEAN']),
  CLEAN_UNINSPECTED: new Set(['INSPECTED', 'FAILED_RECLEAN']),
  INSPECTED: new Set([]),
};

export interface HkCleaningTaskRow {
  readonly hk_task_id: string;
  readonly unit_id: string;
  readonly unit_number: string;
  readonly block_name: string;
  readonly business_date: string;
  readonly assigned_attendant_id: string | null;
  readonly queue_position_order: number;
  readonly task_type: string;
  readonly effort_credits: string;
  readonly task_status: string;
  readonly hk_condition_status?: string;
  readonly fo_occupancy_status?: string;
  readonly queued_at: string;
  readonly clean_done_at: string | null;
  readonly inspector_requested_at?: string | null;
  readonly inspected_at: string | null;
  readonly inspected_by_user_id?: string | null;
  readonly notes: string | null;
  readonly inspection_failed_reason: string | null;
  readonly sleep_skip_discrepancy?: HkDiscrepancyType;
  readonly dnd_door_photo_uri?: string | null;
  readonly discrepancy_notes?: string | null;
  readonly discrepancy_reported_at?: string | null;
  readonly discrepancy_resolved_at?: string | null;
  readonly discrepancy_ticket_id?: string | null;
}

export interface HkDiscrepancyReportResult {
  readonly task: HkCleaningTaskRow;
  readonly unitId: string;
  readonly unitNumber: string;
  readonly discrepancyType: HkDiscrepancyType;
  readonly foIsOccupied: boolean;
  readonly activeReservationId: string | null;
  readonly alertTicketId: string | null;
  readonly alertTicketCode: string | null;
}

export interface HkDiscrepancyBoardRow {
  readonly hk_task_id: string;
  readonly unit_id: string;
  readonly unit_number: string;
  readonly block_name: string;
  readonly fo_occupancy_status: string;
  readonly hk_condition_status: string;
  readonly active_reservation_id: string | null;
  readonly active_pnr_code: string | null;
  readonly sleep_skip_discrepancy: HkDiscrepancyType;
  readonly dnd_door_photo_uri: string | null;
  readonly discrepancy_notes: string | null;
  readonly discrepancy_reported_at: string | null;
  readonly discrepancy_ticket_id: string | null;
  readonly discrepancy_ticket_code: string | null;
}

export interface CmmsWorkOrderRow {
  readonly wo_id: string;
  readonly unit_id: string | null;
  readonly unit_number: string | null;
  readonly block_name: string | null;
  readonly asset_qr_code: string | null;
  readonly wo_priority: string;
  readonly hold_classification: string;
  readonly wo_status: string;
  readonly assigned_tech_user_id?: string | null;
  readonly spawned_post_repair_hk: string | null;
  readonly issue_description: string | null;
  readonly resolution_notes: string | null;
  readonly started_at?: string | null;
  readonly completed_at: string | null;
  readonly verified_at?: string | null;
  readonly verified_by_user_id?: string | null;
  readonly previous_hk_condition_status?: string | null;
  readonly hk_condition_status?: string | null;
  readonly ooo_start_date?: string | null;
  readonly ooo_end_date?: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeTenantUuid(tenantId: string): string {
  if (UUID_RE.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function normalizeOptionalUuid(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed.toLowerCase() : null;
}

const HK_TASK_SELECT_SQL = `
  SELECT t.hk_task_id::text,
         t.unit_id::text,
         u.unit_number,
         b.block_name,
         TO_CHAR(t.business_date, 'YYYY-MM-DD') AS business_date,
         t.assigned_attendant_id::text,
         t.queue_position_order::int,
         t.task_type,
         t.effort_credits::text,
         t.task_status,
         u.hk_condition_status,
         u.fo_occupancy_status,
         t.queued_at::text,
         t.clean_done_at::text,
         t.inspector_requested_at::text,
         t.inspected_at::text,
         t.inspected_by_user_id::text,
         t.notes,
         t.inspection_failed_reason,
         t.sleep_skip_discrepancy,
         t.dnd_door_photo_uri,
         t.discrepancy_notes,
         t.discrepancy_reported_at::text,
         t.discrepancy_resolved_at::text,
         t.discrepancy_ticket_id::text
    FROM public.hk_room_cleaning_task t
    INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id
    INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
`;

const CMMS_WO_SELECT_SQL = `
  SELECT w.wo_id::text,
         w.unit_id::text,
         u.unit_number,
         b.block_name,
         w.asset_qr_code,
         w.wo_priority,
         w.hold_classification,
         w.wo_status,
         w.assigned_tech_user_id::text,
         w.spawned_post_repair_hk::text,
         w.issue_description,
         w.resolution_notes,
         w.started_at::text,
         w.completed_at::text,
         w.verified_at::text,
         w.verified_by_user_id::text,
         w.previous_hk_condition_status,
         u.hk_condition_status,
         TO_CHAR(w.ooo_start_date, 'YYYY-MM-DD') AS ooo_start_date,
         TO_CHAR(w.ooo_end_date, 'YYYY-MM-DD') AS ooo_end_date
    FROM public.cmms_engineering_work_order w
    LEFT JOIN public.physical_unit u ON u.unit_id = w.unit_id
    LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
`;

const VALID_CMMS_TRANSITIONS: Record<string, ReadonlySet<CmmsWorkOrderStatus>> = {
  OPEN: new Set(['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'COMPLETED']),
  ASSIGNED: new Set(['IN_PROGRESS', 'RESOLVED', 'COMPLETED']),
  IN_PROGRESS: new Set(['RESOLVED', 'COMPLETED']),
  RESOLVED: new Set(['VERIFIED', 'COMPLETED']),
  COMPLETED: new Set(['VERIFIED']),
  VERIFIED: new Set([]),
};

export class CoreHkAndCmmsRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listHkTasks(tenantId: string, limit = 100): Promise<HkCleaningTaskRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL}
         WHERE t.tenant_id = $1::uuid
         ORDER BY t.business_date DESC, t.queue_position_order ASC, t.queued_at DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async createHkTask(
    tenantId: string,
    input: {
      readonly unitId: string;
      readonly taskType?: string;
      readonly effortCredits?: number;
      readonly notes?: string | null;
      readonly sleepSkipDiscrepancy?: HkDiscrepancyType;
      readonly assignedAttendantId?: string | null;
    },
  ): Promise<HkCleaningTaskRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const taskType = (input.taskType || 'DEPARTURE_CLEAN').trim().toUpperCase().slice(0, 32);
    const credits = Math.max(0.25, Number(input.effortCredits ?? 1.0));
    const notesText = input.notes?.trim() || null;
    const discrepancy: HkDiscrepancyType = input.sleepSkipDiscrepancy ?? 'NONE';
    let attendantUuid = normalizeOptionalUuid(input.assignedAttendantId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);

      // Credit-based load balancing across active HK attendants when attendant is not explicitly specified
      if (!attendantUuid) {
        const balancedMaidRes = await client.query<{ user_id: string }>(
          `SELECT u.user_id::text
             FROM public.iam_staff_user u
             LEFT JOIN public.hk_room_cleaning_task t
               ON t.tenant_id = u.tenant_id
              AND t.assigned_attendant_id = u.user_id
              AND t.business_date = $2::date
              AND t.task_status <> 'CANCELLED'
            WHERE u.tenant_id = $1::uuid
              AND u.is_active = true
              AND u.department_no = 7
              AND u.privilege_tier <= 20
            GROUP BY u.user_id
            ORDER BY COALESCE(SUM(t.effort_credits), 0) ASC, COUNT(t.hk_task_id) ASC, u.user_id ASC
            LIMIT 1`,
          [tenantUuid, businessDate],
        );
        attendantUuid = balancedMaidRes.rows[0]?.user_id ?? null;
        if (!attendantUuid) {
          const fallbackDeptMaid = await client.query<{ user_id: string }>(
            `SELECT u.user_id::text
               FROM public.iam_staff_user u
               LEFT JOIN public.hk_room_cleaning_task t
                 ON t.tenant_id = u.tenant_id
                AND t.assigned_attendant_id = u.user_id
                AND t.business_date = $2::date
                AND t.task_status <> 'CANCELLED'
              WHERE u.tenant_id = $1::uuid
                AND u.is_active = true
                AND u.department_no = 7
              GROUP BY u.user_id
              ORDER BY COALESCE(SUM(t.effort_credits), 0) ASC, COUNT(t.hk_task_id) ASC, u.user_id ASC
              LIMIT 1`,
            [tenantUuid, businessDate],
          );
          attendantUuid = fallbackDeptMaid.rows[0]?.user_id ?? null;
        }
      }

      // Compute priority tier: 1=VIP arrival, 2=Due-In, 3=Stayover, 4=Vacant
      const prioRes = await client.query<{ priority_tier: number }>(
        `SELECT CASE
                  WHEN EXISTS (
                    SELECT 1
                      FROM public.reservation_master rm
                      JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
                     WHERE rm.tenant_id = u.tenant_id
                       AND rm.assigned_unit_id = u.unit_id
                       AND rm.reservation_status = 'CONFIRMED'
                       AND rm.arrival_date <= $3::date
                       AND UPPER(COALESCE(gp.vip_loyalty_tier, 'CLASSIC')) NOT IN ('', 'CLASSIC', 'STANDARD', 'NONE')
                  ) THEN 1
                  WHEN EXISTS (
                    SELECT 1
                      FROM public.reservation_master rm
                     WHERE rm.tenant_id = u.tenant_id
                       AND rm.assigned_unit_id = u.unit_id
                       AND rm.reservation_status = 'CONFIRMED'
                       AND (rm.arrival_date <= $3::date OR rm.is_queue_room_waiting = true)
                  ) THEN 2
                  WHEN u.fo_occupancy_status IN ('OCCUPIED', 'OCCUPIED_STAYOVER')
                    OR EXISTS (
                      SELECT 1
                        FROM public.reservation_master rm
                       WHERE rm.tenant_id = u.tenant_id
                         AND rm.assigned_unit_id = u.unit_id
                         AND rm.reservation_status = 'CHECKED_IN'
                    ) THEN 3
                  ELSE 4
                END::int AS priority_tier
           FROM public.physical_unit u
          WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid`,
        [tenantUuid, input.unitId, businessDate],
      );
      const initialTier = prioRes.rows[0]?.priority_tier ?? 4;
      const taskId = crypto.randomUUID();

      await client.query(
        `INSERT INTO public.hk_room_cleaning_task (
           hk_task_id, tenant_id, unit_id, business_date, assigned_attendant_id, task_type,
           effort_credits, queue_position_order, sleep_skip_discrepancy, task_status, notes
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, $5::uuid, $6, $7, $8, $9, 'QUEUED', $10
         )`,
        [
          taskId,
          tenantUuid,
          input.unitId,
          businessDate,
          attendantUuid,
          taskType,
          credits.toFixed(2),
          initialTier,
          discrepancy,
          notesText,
        ],
      );

      // Re-rank queue_position_order across open tasks on businessDate: VIP arrivals -> Due-In -> Stayover -> Vacant
      await client.query(
        `WITH ranked AS (
           SELECT t.hk_task_id,
                  LEAST(
                    ROW_NUMBER() OVER (
                      ORDER BY
                        CASE
                          WHEN EXISTS (
                            SELECT 1
                              FROM public.reservation_master rm
                              JOIN public.golden_profile gp ON gp.profile_id = rm.primary_profile_id
                             WHERE rm.tenant_id = t.tenant_id
                               AND rm.assigned_unit_id = t.unit_id
                               AND rm.reservation_status = 'CONFIRMED'
                               AND rm.arrival_date <= $2::date
                               AND UPPER(COALESCE(gp.vip_loyalty_tier, 'CLASSIC')) NOT IN ('', 'CLASSIC', 'STANDARD', 'NONE')
                          ) THEN 1
                          WHEN EXISTS (
                            SELECT 1
                              FROM public.reservation_master rm
                             WHERE rm.tenant_id = t.tenant_id
                               AND rm.assigned_unit_id = t.unit_id
                               AND rm.reservation_status = 'CONFIRMED'
                               AND (rm.arrival_date <= $2::date OR rm.is_queue_room_waiting = true)
                          ) THEN 2
                          WHEN u.fo_occupancy_status IN ('OCCUPIED', 'OCCUPIED_STAYOVER')
                            OR EXISTS (
                              SELECT 1
                                FROM public.reservation_master rm
                               WHERE rm.tenant_id = t.tenant_id
                                 AND rm.assigned_unit_id = t.unit_id
                                 AND rm.reservation_status = 'CHECKED_IN'
                            ) THEN 3
                          ELSE 4
                        END ASC,
                        t.queued_at ASC,
                        t.hk_task_id ASC
                    ),
                    32767
                  )::smallint AS computed_pos
             FROM public.hk_room_cleaning_task t
             INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id AND u.tenant_id = t.tenant_id
            WHERE t.tenant_id = $1::uuid
              AND t.business_date = $2::date
              AND t.task_status NOT IN ('INSPECTED', 'CANCELLED')
         )
         UPDATE public.hk_room_cleaning_task tgt
            SET queue_position_order = ranked.computed_pos
           FROM ranked
          WHERE tgt.hk_task_id = ranked.hk_task_id`,
        [tenantUuid, businessDate],
      );

      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [taskId],
      );
      return res.rows[0]!;
    });
  }

  public async advanceHkTaskStatus(
    tenantId: string,
    hkTaskId: string,
    nextStatus:
      | 'IN_PROGRESS'
      | 'CLEANING_IN_PROGRESS'
      | 'CLEAN'
      | 'CLEAN_DONE'
      | 'CLEAN_UNINSPECTED'
      | 'INSPECTED'
      | 'FAILED_RECLEAN',
    actor?: HkActorContext | null,
  ): Promise<HkCleaningTaskRow> {
    const normalized = nextStatus.trim().toUpperCase();
    const isSupervisorAction = normalized === 'INSPECTED' || normalized === 'FAILED_RECLEAN';
    if (isSupervisorAction && !isHkSupervisorActor(actor)) {
      throw new HkAuthorizationError(
        'SUPERVISOR_INSPECTION_REQUIRED',
        `Role '${actor?.roleCode ?? 'UNKNOWN'}' (tier ${actor?.privilegeTier ?? 0}) cannot transition HK task to ${normalized}; supervisor privilege (tier >= 30) is required.`,
      );
    }

    const mappedTaskStatus =
      normalized === 'CLEANING_IN_PROGRESS' || normalized === 'IN_PROGRESS'
        ? 'IN_PROGRESS'
        : normalized === 'CLEAN' || normalized === 'CLEAN_DONE' || normalized === 'CLEAN_UNINSPECTED'
          ? 'CLEAN_DONE'
          : normalized === 'INSPECTED'
            ? 'INSPECTED'
            : 'FAILED_RECLEAN';

    const mappedUnitCondition =
      mappedTaskStatus === 'IN_PROGRESS'
        ? 'CLEANING_IN_PROGRESS'
        : mappedTaskStatus === 'CLEAN_DONE'
          ? 'CLEAN_UNINSPECTED'
          : mappedTaskStatus === 'INSPECTED'
            ? 'INSPECTED'
            : 'DIRTY';

    const tenantUuid = normalizeTenantUuid(tenantId);
    const actorUserUuid = normalizeOptionalUuid(actor?.userId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const existingRes = await client.query<{
        unit_id: string;
        task_status: string;
        hk_condition_status: string;
      }>(
        `SELECT t.unit_id::text, t.task_status, u.hk_condition_status
           FROM public.hk_room_cleaning_task t
           INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id AND u.tenant_id = t.tenant_id
          WHERE t.tenant_id = $1::uuid AND t.hk_task_id = $2::uuid
          FOR UPDATE OF t, u`,
        [tenantUuid, hkTaskId],
      );
      const existingRow = existingRes.rows[0];
      if (!existingRow) throw new Error(`HK_TASK_NOT_FOUND: ${hkTaskId}`);
      const unitId = existingRow.unit_id;

      // P1-10: Block CLEAN / INSPECTED transitions while an unresolved DND / SKIP / SLEEP_OUT discrepancy exists on the room
      if (mappedTaskStatus === 'CLEAN_DONE' || mappedTaskStatus === 'INSPECTED') {
        const unresolvedDiscRes = await client.query<{
          hk_task_id: string;
          sleep_skip_discrepancy: string;
        }>(
          `SELECT hk_task_id::text, sleep_skip_discrepancy
             FROM public.hk_room_cleaning_task
            WHERE tenant_id = $1::uuid
              AND unit_id = $2::uuid
              AND sleep_skip_discrepancy IN ('DND', 'SKIP', 'SLEEP_OUT')
              AND discrepancy_resolved_at IS NULL
            LIMIT 1`,
          [tenantUuid, unitId],
        );
        const unresolvedDisc = unresolvedDiscRes.rows[0];
        if (unresolvedDisc) {
          throw new HkInterlockError(
            'HK_UNRESOLVED_DISCREPANCY_BLOCK',
            `HK_UNRESOLVED_DISCREPANCY_BLOCK: Cannot transition unit to ${mappedTaskStatus} while unresolved ${unresolvedDisc.sleep_skip_discrepancy} discrepancy exists on task ${unresolvedDisc.hk_task_id}. Resolve the discrepancy first.`,
            409,
          );
        }
      }

      // CMMS <-> HK OOO Interlock when promoting to INSPECTED
      if (mappedTaskStatus === 'INSPECTED') {
        const blockingWoRes = await client.query<{ wo_id: string; hold_classification: string }>(
          `SELECT wo_id::text, hold_classification
             FROM public.cmms_engineering_work_order
            WHERE tenant_id = $1::uuid
              AND unit_id = $2::uuid
              AND hold_classification IN ('OOO', 'OOO_BLOCK')
              AND wo_status NOT IN ('COMPLETED', 'RESOLVED', 'VERIFIED', 'VERIFIED_CLOSED', 'CLOSED')
            LIMIT 1`,
          [tenantUuid, unitId],
        );
        const blockingWo = blockingWoRes.rows[0];
        if (blockingWo) {
          throw new HkInterlockError(
            'CMMS_HK_RECLEAN_INTERLOCK_ACTIVE',
            `Cannot mark unit INSPECTED while OOO work order ${blockingWo.wo_id} is still open.`,
            409,
            blockingWo.wo_id,
          );
        }
      }

      // Explicit HK State Machine check under FOR UPDATE lock
      const currentTaskStatus = existingRow.task_status.trim().toUpperCase();
      const allowedNext = VALID_HK_TASK_TRANSITIONS[currentTaskStatus] ?? new Set<string>();
      if (!allowedNext.has(mappedTaskStatus)) {
        throw new HkInterlockError(
          'INVALID_HK_STATE_TRANSITION',
          `INVALID_HK_STATE_TRANSITION: Cannot transition HK task ${hkTaskId} from ${currentTaskStatus} (unit: ${existingRow.hk_condition_status}) directly to ${mappedTaskStatus}. Allowed flow: DIRTY/QUEUED -> IN_PROGRESS -> CLEAN -> INSPECTED.`,
          409,
        );
      }
      if (existingRow.hk_condition_status === 'OUT_OF_ORDER' && mappedTaskStatus === 'INSPECTED') {
        throw new HkInterlockError(
          'INVALID_HK_STATE_TRANSITION',
          `INVALID_HK_STATE_TRANSITION: Cannot mark OUT_OF_ORDER unit INSPECTED directly; release via CMMS first.`,
          409,
        );
      }

      await client.query(
        `UPDATE public.hk_room_cleaning_task
            SET task_status = $3::varchar,
                clean_started_at = CASE WHEN $3::varchar = 'IN_PROGRESS' THEN COALESCE(clean_started_at, NOW()) ELSE clean_started_at END,
                clean_done_at = CASE WHEN $3::varchar = 'CLEAN_DONE' THEN NOW() ELSE clean_done_at END,
                inspector_requested_at = CASE WHEN $3::varchar = 'CLEAN_DONE' THEN NOW() ELSE inspector_requested_at END,
                inspected_at = CASE WHEN $3::varchar = 'INSPECTED' THEN NOW() WHEN $3::varchar = 'FAILED_RECLEAN' THEN NULL ELSE inspected_at END,
                inspected_by_user_id = CASE WHEN $3::varchar IN ('INSPECTED', 'FAILED_RECLEAN') THEN COALESCE($4::uuid, inspected_by_user_id) ELSE inspected_by_user_id END,
                inspection_failed_reason = CASE WHEN $3::varchar = 'INSPECTED' THEN NULL ELSE inspection_failed_reason END
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
        [tenantUuid, hkTaskId, mappedTaskStatus, actorUserUuid],
      );

      await client.query(
        `UPDATE public.physical_unit
            SET hk_condition_status = $3
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unitId, mappedUnitCondition],
      );

      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [hkTaskId],
      );
      return res.rows[0]!;
    });
  }

  public async failInspection(
    tenantId: string,
    hkTaskIdOrUnitRef: {
      readonly hkTaskId?: string | undefined;
      readonly unitId?: string | undefined;
      readonly unitNumber?: string | undefined;
    },
    failedReason: string,
    actor?: HkActorContext | null,
  ): Promise<HkCleaningTaskRow> {
    if (!isHkSupervisorActor(actor)) {
      throw new HkAuthorizationError(
        'SUPERVISOR_INSPECTION_REQUIRED',
        'Only Housekeeping Supervisors or Managers (privilegeTier >= 30) may fail a room inspection.',
      );
    }
    const cleanReason = failedReason.trim();
    if (!cleanReason) {
      throw new Error('INSPECTION_FAILED_REASON_REQUIRED');
    }

    const tenantUuid = normalizeTenantUuid(tenantId);
    const actorUserUuid = normalizeOptionalUuid(actor?.userId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let resolvedTaskId = normalizeOptionalUuid(hkTaskIdOrUnitRef.hkTaskId);
      let resolvedUnitId = normalizeOptionalUuid(hkTaskIdOrUnitRef.unitId);

      if (!resolvedTaskId) {
        if (!resolvedUnitId && hkTaskIdOrUnitRef.unitNumber) {
          const unitLookup = await client.query<{ unit_id: string }>(
            `SELECT unit_id::text FROM public.physical_unit
              WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
              LIMIT 1`,
            [tenantUuid, hkTaskIdOrUnitRef.unitNumber.trim()],
          );
          resolvedUnitId = unitLookup.rows[0]?.unit_id ?? null;
        }
        if (resolvedUnitId) {
          const latestTask = await client.query<{ hk_task_id: string }>(
            `SELECT hk_task_id::text FROM public.hk_room_cleaning_task
              WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
              ORDER BY queued_at DESC
              LIMIT 1`,
            [tenantUuid, resolvedUnitId],
          );
          resolvedTaskId = latestTask.rows[0]?.hk_task_id ?? null;
        }
      }

      if (!resolvedTaskId) {
        throw new Error('HK_TASK_NOT_FOUND');
      }

      const curTaskRes = await client.query<{ unit_id: string; task_status: string }>(
        `SELECT unit_id::text, task_status
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, resolvedTaskId],
      );
      const curTask = curTaskRes.rows[0];
      if (!curTask) throw new Error(`HK_TASK_NOT_FOUND: ${resolvedTaskId}`);
      const curUpper = curTask.task_status.trim().toUpperCase();
      if (!(VALID_HK_TASK_TRANSITIONS[curUpper]?.has('FAILED_RECLEAN'))) {
        throw new HkInterlockError(
          'INVALID_HK_STATE_TRANSITION',
          `INVALID_HK_STATE_TRANSITION: Cannot fail inspection from ${curUpper}; room must be CLEAN_DONE / CLEAN_UNINSPECTED first.`,
          409,
        );
      }

      const upd = await client.query<{ unit_id: string }>(
        `UPDATE public.hk_room_cleaning_task
            SET task_status = 'FAILED_RECLEAN',
                inspection_failed_reason = $3,
                inspected_at = NULL,
                inspected_by_user_id = COALESCE($4::uuid, inspected_by_user_id)
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid
          RETURNING unit_id::text`,
        [tenantUuid, resolvedTaskId, cleanReason, actorUserUuid],
      );
      const unitId = upd.rows[0]?.unit_id;
      if (!unitId) throw new Error(`HK_TASK_NOT_FOUND: ${resolvedTaskId}`);

      await client.query(
        `UPDATE public.physical_unit
            SET hk_condition_status = 'DIRTY'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unitId],
      );

      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [resolvedTaskId],
      );
      return res.rows[0]!;
    });
  }

  public async flagRoomDiscrepancy(
    tenantId: string,
    input: {
      readonly unitId?: string | undefined;
      readonly unitNumber?: string | undefined;
      readonly hkTaskId?: string | undefined;
      readonly discrepancyType?: HkDiscrepancyType | 'SLEEP' | undefined;
      readonly maidPhysicalOccupancy?: HkMaidPhysicalOccupancy | undefined;
      readonly notes?: string | null | undefined;
      readonly dndDoorPhotoUri?: string | null | undefined;
    },
    actor?: HkActorContext | null,
  ): Promise<HkDiscrepancyReportResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const actorUserUuid = normalizeOptionalUuid(actor?.userId);

    const txResult = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // 1. Resolve physical_unit
      let unitRow: { unit_id: string; unit_number: string; fo_occupancy_status: string } | null = null;
      const candidateUnitUuid = normalizeOptionalUuid(input.unitId);
      if (candidateUnitUuid) {
        const res = await client.query<{ unit_id: string; unit_number: string; fo_occupancy_status: string }>(
          `SELECT unit_id::text, unit_number, fo_occupancy_status
             FROM public.physical_unit
            WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
            LIMIT 1`,
          [tenantUuid, candidateUnitUuid],
        );
        unitRow = res.rows[0] ?? null;
      }
      if (!unitRow && (input.unitNumber || input.unitId)) {
        const key = (input.unitNumber ?? input.unitId ?? '').trim();
        const res = await client.query<{ unit_id: string; unit_number: string; fo_occupancy_status: string }>(
          `SELECT unit_id::text, unit_number, fo_occupancy_status
             FROM public.physical_unit
            WHERE tenant_id = $1::uuid AND UPPER(unit_number) = UPPER($2)
            LIMIT 1`,
          [tenantUuid, key],
        );
        unitRow = res.rows[0] ?? null;
      }
      if (!unitRow) {
        throw new Error(`UNIT_NOT_FOUND: ${input.unitId ?? input.unitNumber ?? 'unknown'}`);
      }

      // 2. Compare against live reservation_master CHECKED_IN status
      const activeResQuery = await client.query<{
        reservation_id: string;
        pnr_code: string;
      }>(
        `SELECT reservation_id::text, pnr_code
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid
            AND assigned_unit_id = $2::uuid
            AND reservation_status = 'CHECKED_IN'
          ORDER BY arrival_date DESC
          LIMIT 1`,
        [tenantUuid, unitRow.unit_id],
      );
      const activeRes = activeResQuery.rows[0] ?? null;
      const foIsOccupied = Boolean(activeRes) || unitRow.fo_occupancy_status === 'OCCUPIED';

      // 3. Determine real discrepancy type
      let resolvedDiscrepancy: HkDiscrepancyType = 'NONE';
      if (input.discrepancyType) {
        const raw = input.discrepancyType.trim().toUpperCase();
        if (raw === 'SLEEP' || raw === 'SLEEP_OUT') resolvedDiscrepancy = 'SLEEP_OUT';
        else if (raw === 'SKIP') resolvedDiscrepancy = 'SKIP';
        else if (raw === 'DND') resolvedDiscrepancy = 'DND';
        else resolvedDiscrepancy = 'NONE';
      } else if (input.maidPhysicalOccupancy) {
        const occ = input.maidPhysicalOccupancy.trim().toUpperCase();
        if (occ === 'DND') {
          resolvedDiscrepancy = 'DND';
        } else if (occ === 'VACANT' && foIsOccupied) {
          resolvedDiscrepancy = 'SLEEP_OUT';
        } else if (occ === 'OCCUPIED' && !foIsOccupied) {
          resolvedDiscrepancy = 'SKIP';
        } else {
          resolvedDiscrepancy = 'NONE';
        }
      }

      // 4. Resolve or create hk_room_cleaning_task for this unit
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
           FROM public.resort_tenant_campus
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);

      let targetTaskId = normalizeOptionalUuid(input.hkTaskId);
      if (!targetTaskId) {
        const existingTask = await client.query<{ hk_task_id: string }>(
          `SELECT hk_task_id::text
             FROM public.hk_room_cleaning_task
            WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
            ORDER BY business_date DESC, queued_at DESC
            LIMIT 1`,
          [tenantUuid, unitRow.unit_id],
        );
        targetTaskId = existingTask.rows[0]?.hk_task_id ?? null;
      }

      if (!targetTaskId) {
        targetTaskId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.hk_room_cleaning_task (
             hk_task_id, tenant_id, unit_id, business_date, task_type,
             effort_credits, queue_position_order, sleep_skip_discrepancy,
             dnd_door_photo_uri, discrepancy_notes, discrepancy_reported_by_user_id,
             discrepancy_reported_at, task_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::date, 'DISCREPANCY_CHECK',
             0.50, 1, $5::varchar,
             $6, $7, $8::uuid,
             CASE WHEN $5::varchar <> 'NONE' THEN NOW() ELSE NULL END, 'QUEUED'
           )`,
          [
            targetTaskId,
            tenantUuid,
            unitRow.unit_id,
            businessDate,
            resolvedDiscrepancy,
            input.dndDoorPhotoUri ?? null,
            input.notes?.trim() || null,
            actorUserUuid,
          ],
        );
      } else {
        await client.query(
          `UPDATE public.hk_room_cleaning_task
              SET sleep_skip_discrepancy = $3::varchar,
                  dnd_door_photo_uri = COALESCE($4, dnd_door_photo_uri),
                  discrepancy_notes = COALESCE($5, discrepancy_notes),
                  discrepancy_reported_by_user_id = COALESCE($6::uuid, discrepancy_reported_by_user_id),
                  discrepancy_reported_at = CASE WHEN $3::varchar <> 'NONE' THEN NOW() ELSE discrepancy_reported_at END,
                  discrepancy_resolved_at = CASE WHEN $3::varchar = 'NONE' THEN NOW() ELSE NULL END
            WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
          [
            tenantUuid,
            targetTaskId,
            resolvedDiscrepancy,
            input.dndDoorPhotoUri ?? null,
            input.notes?.trim() || null,
            actorUserUuid,
          ],
        );
      }

      // Resolve a valid staff user UUID for service_ticket RLS if actorUserUuid is absent
      let effectiveStaffUserId = actorUserUuid;
      if (!effectiveStaffUserId) {
        const fallbackStaff = await client.query<{ user_id: string }>(
          `SELECT user_id::text FROM public.iam_staff_user
            WHERE tenant_id = $1::uuid AND is_active = true
            ORDER BY privilege_tier DESC
            LIMIT 1`,
          [tenantUuid],
        );
        effectiveStaffUserId = fallbackStaff.rows[0]?.user_id ?? null;
      }

      const taskRes = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [targetTaskId],
      );

      return {
        task: taskRes.rows[0]!,
        unitId: unitRow.unit_id,
        unitNumber: unitRow.unit_number,
        businessDate,
        resolvedDiscrepancy,
        foIsOccupied,
        activeReservationId: activeRes?.reservation_id ?? null,
        activePnrCode: activeRes?.pnr_code ?? null,
        effectiveStaffUserId,
      };
    });

    // 5. Auto-create Dept 05 Front Office alert service_ticket for SLEEP_OUT / SKIP discrepancies
    let alertTicketId: string | null = null;
    let alertTicketCode: string | null = null;
    if (
      (txResult.resolvedDiscrepancy === 'SLEEP_OUT' || txResult.resolvedDiscrepancy === 'SKIP') &&
      txResult.effectiveStaffUserId
    ) {
      const ticketRepo = new ServiceTicketRepository(this.driver);
      const tierNum = typeof actor?.privilegeTier === 'number' ? actor.privilegeTier : 10;
      const validTier = (
        tierNum === 99 || tierNum === 40 || tierNum === 30 || tierNum === 20 || tierNum === 10 ? tierNum : 10
      ) as 10 | 20 | 30 | 40 | 99;
      const ticketActor: TicketActorContext = {
        tenantId: tenantUuid,
        actorUserUuid: txResult.effectiveStaffUserId,
        actorRoleCode: actor?.roleCode ?? 'ROOM_ATTENDANT',
        actorKind: 'STAFF',
        departmentNo: actor?.departmentNo ?? 7,
        privilegeTier: validTier,
        supervisedDeptNos: actor?.supervisedDeptNos,
      };
      const desc =
        txResult.resolvedDiscrepancy === 'SLEEP_OUT'
          ? `Housekeeping reported SLEEP_OUT (no luggage / physically vacant) in Room ${txResult.unitNumber} while Front Office shows OCCUPIED${txResult.activePnrCode ? ` (PNR ${txResult.activePnrCode})` : ''}.${input.notes ? ` Notes: ${input.notes.trim()}` : ''}`
          : `Housekeeping reported SKIP (luggage / guest present) in Room ${txResult.unitNumber} while Front Office shows VACANT.${input.notes ? ` Notes: ${input.notes.trim()}` : ''}`;

      const ticket = await ticketRepo.createTicket(ticketActor, {
        inboundChannel: 'STAFF_PWA',
        categoryCode: 'HOUSEKEEPING',
        subcategoryCode: txResult.resolvedDiscrepancy,
        reasonCode: `HK_DISCREPANCY_${txResult.resolvedDiscrepancy}`,
        priorityCode: 'HIGH',
        subject: `[HK Discrepancy: ${txResult.resolvedDiscrepancy}] Room ${txResult.unitNumber}`,
        descriptionText: desc,
        targetDepartmentNo: 5, // Dept 05 Front Office / Duty Manager
        visibilityScope: 'DEPARTMENT_ALL',
        unitId: txResult.unitId,
        reservationId: txResult.activeReservationId,
        hkTaskId: txResult.task.hk_task_id,
        businessDate: txResult.businessDate,
      });

      alertTicketId = ticket.ticket_id;
      alertTicketCode = ticket.ticket_no;

      await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `UPDATE public.hk_room_cleaning_task
              SET discrepancy_ticket_id = $3::uuid
            WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
          [tenantUuid, txResult.task.hk_task_id, alertTicketId],
        );
      });
    }

    const updatedTask = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [txResult.task.hk_task_id],
      );
      return res.rows[0]!;
    });

    return {
      task: updatedTask,
      unitId: txResult.unitId,
      unitNumber: txResult.unitNumber,
      discrepancyType: txResult.resolvedDiscrepancy,
      foIsOccupied: txResult.foIsOccupied,
      activeReservationId: txResult.activeReservationId,
      alertTicketId,
      alertTicketCode,
    };
  }

  public async listDiscrepancies(tenantId: string, limit = 100): Promise<HkDiscrepancyBoardRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<HkDiscrepancyBoardRow>(
        `SELECT t.hk_task_id::text,
                t.unit_id::text,
                u.unit_number,
                b.block_name,
                u.fo_occupancy_status,
                u.hk_condition_status,
                r.reservation_id::text AS active_reservation_id,
                r.pnr_code AS active_pnr_code,
                t.sleep_skip_discrepancy,
                t.dnd_door_photo_uri,
                t.discrepancy_notes,
                t.discrepancy_reported_at::text,
                t.discrepancy_ticket_id::text,
                st.ticket_no AS discrepancy_ticket_code
           FROM public.hk_room_cleaning_task t
           INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id
           INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
           LEFT JOIN LATERAL (
             SELECT rm.reservation_id, rm.pnr_code
               FROM public.reservation_master rm
              WHERE rm.tenant_id = t.tenant_id
                AND rm.assigned_unit_id = t.unit_id
                AND rm.reservation_status = 'CHECKED_IN'
              ORDER BY rm.arrival_date DESC
              LIMIT 1
           ) r ON true
           LEFT JOIN public.service_ticket st ON st.ticket_id = t.discrepancy_ticket_id
          WHERE t.tenant_id = $1::uuid
            AND t.sleep_skip_discrepancy <> 'NONE'
          ORDER BY t.discrepancy_reported_at DESC NULLS LAST, t.queued_at DESC
          LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async resolveDiscrepancy(
    tenantId: string,
    hkTaskId: string,
    resolutionNotes?: string | null,
  ): Promise<HkCleaningTaskRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const cleanResolutionNotes = resolutionNotes?.trim() || null;
      const upd = await client.query<{
        hk_task_id: string;
        discrepancy_ticket_id: string | null;
      }>(
        `UPDATE public.hk_room_cleaning_task
            SET sleep_skip_discrepancy = 'NONE',
                discrepancy_resolved_at = NOW(),
                discrepancy_notes = CASE
                  WHEN $3::text IS NOT NULL AND LENGTH($3::text) > 0
                    THEN COALESCE(discrepancy_notes || ' | Resolved: ', 'Resolved: ') || $3::text
                  ELSE discrepancy_notes
                END
          WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid
          RETURNING hk_task_id::text, discrepancy_ticket_id::text`,
        [tenantUuid, hkTaskId, cleanResolutionNotes],
      );
      const updatedRow = upd.rows[0];
      if (!updatedRow) throw new Error(`HK_TASK_NOT_FOUND: ${hkTaskId}`);

      // P1-10: Also resolve linked operational service_ticket row(s) inside the same transaction
      await client.query(
        `SELECT set_config('app.current_actor_kind', 'SYSTEM_SLA_WORKER', true),
                set_config('app.current_privilege_tier', '99', true),
                set_config('app.current_is_ymm_auditor', 'false', true)`,
      );
      await client.query(
        `UPDATE public.service_ticket
            SET ticket_status = 'RESOLVED',
                resolved_at = COALESCE(resolved_at, NOW()),
                resolution_summary = COALESCE(
                  NULLIF($4::text, ''),
                  resolution_summary,
                  'Housekeeping discrepancy resolved'
                ),
                updated_at = NOW()
          WHERE tenant_id = $1::uuid
            AND ticket_status NOT IN ('RESOLVED', 'VERIFIED_CLOSED', 'CANCELLED')
            AND (
              ($2::uuid IS NOT NULL AND ticket_id = $2::uuid)
              OR hk_task_id = $3::uuid
            )`,
        [tenantUuid, updatedRow.discrepancy_ticket_id, hkTaskId, cleanResolutionNotes],
      );

      const res = await client.query<HkCleaningTaskRow>(
        `${HK_TASK_SELECT_SQL} WHERE t.hk_task_id = $1::uuid`,
        [hkTaskId],
      );
      return res.rows[0]!;
    });
  }

  public async listWorkOrders(tenantId: string, limit = 100): Promise<CmmsWorkOrderRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<CmmsWorkOrderRow>(
        `${CMMS_WO_SELECT_SQL}
         WHERE w.tenant_id = $1::uuid
         ORDER BY w.wo_status DESC, w.wo_id DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async createWorkOrder(
    tenantId: string,
    input: {
      readonly unitId?: string | null;
      readonly assetQrCode?: string | null;
      readonly woPriority?: string;
      readonly holdClassification?: 'NONE' | 'OOS' | 'OOO' | 'OUT_OF_SERVICE' | 'OUT_OF_ORDER';
      readonly workOrderType?: 'NONE' | 'OOS' | 'OOO' | 'OUT_OF_SERVICE' | 'OUT_OF_ORDER' | string;
      readonly severity?: 'ROUTINE' | 'URGENT' | 'OOO_BLOCKING' | string;
      readonly issueDescription?: string | null;
      readonly assignedTechUserId?: string | null;
      readonly forceOccupiedOverride?: boolean;
      readonly overrideReason?: string | null;
      readonly actorUserId?: string | null;
      readonly oooStartDate?: string | null;
      readonly oooEndDate?: string | null;
    },
  ): Promise<CmmsWorkOrderRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const priority = (input.woPriority || 'HIGH').trim().toUpperCase().slice(0, 16);
    const rawWorkOrderType = input.workOrderType?.trim().toUpperCase() || '';
    const rawHoldInput = input.holdClassification?.trim().toUpperCase() || '';
    const rawSeverity = input.severity?.trim().toUpperCase() || '';
    const isExplicitOoo =
      rawWorkOrderType === 'OOO' ||
      rawWorkOrderType === 'OUT_OF_ORDER' ||
      rawHoldInput === 'OOO' ||
      rawHoldInput === 'OUT_OF_ORDER' ||
      rawSeverity === 'OOO_BLOCKING';
    const isExplicitOos =
      !isExplicitOoo &&
      (rawWorkOrderType === 'OOS' ||
        rawWorkOrderType === 'OUT_OF_SERVICE' ||
        rawHoldInput === 'OOS' ||
        rawHoldInput === 'OUT_OF_SERVICE' ||
        rawSeverity === 'OOS');
    const hold = isExplicitOoo
      ? 'OOO'
      : isExplicitOos
        ? 'OOS'
        : rawHoldInput === 'NONE' || rawWorkOrderType === 'NONE'
          ? 'NONE'
          : 'OOO';
    const issueDesc = input.issueDescription?.trim() || null;
    const assignedTechUuid = normalizeOptionalUuid(input.assignedTechUserId);
    const woId = crypto.randomUUID();

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      let previousHkCondition: string | null = null;
      let occupiedStay: { reservation_id: string; pnr_code: string; unit_number: string | null } | null = null;
      let sameDayArrival: {
        reservation_id: string;
        pnr_code: string;
        unit_number: string | null;
        arrival_date: string;
      } | null = null;

      const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;
      const cleanOooStart =
        input.oooStartDate && isoDateRe.test(input.oooStartDate.trim())
          ? input.oooStartDate.trim()
          : null;
      const cleanOooEnd =
        input.oooEndDate && isoDateRe.test(input.oooEndDate.trim())
          ? input.oooEndDate.trim()
          : null;

      if (input.unitId) {
        const unitRes = await client.query<{ hk_condition_status: string }>(
          `SELECT hk_condition_status FROM public.physical_unit
            WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
          [tenantUuid, input.unitId],
        );
        previousHkCondition = unitRes.rows[0]?.hk_condition_status ?? null;

        // W3-4.2, W4-4.1 & W5-5.3: Guard occupied CHECKED_IN rooms and overlapping CONFIRMED arrivals (same-day & future within [oooStartDate, oooEndDate]) against accidental OUT_OF_ORDER blocking
        if (hold === 'OOO') {
          const occRes = await client.query<{
            reservation_id: string;
            pnr_code: string;
            unit_number: string | null;
          }>(
            `SELECT r.reservation_id::text, r.pnr_code, u.unit_number
               FROM public.reservation_master r
               LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
              WHERE r.tenant_id = $1::uuid
                AND r.assigned_unit_id = $2::uuid
                AND r.reservation_status = 'CHECKED_IN'
              LIMIT 1`,
            [tenantUuid, input.unitId],
          );
          occupiedStay = occRes.rows[0] ?? null;
          if (occupiedStay && input.forceOccupiedOverride !== true) {
            throw new HkInterlockError(
              'OCCUPIED_ROOM_REQUIRES_RELOCATION_BEFORE_OOO',
              `OCCUPIED_ROOM_REQUIRES_RELOCATION_BEFORE_OOO: Unit ${occupiedStay.unit_number ?? input.unitId} has active CHECKED_IN stay (${occupiedStay.pnr_code}). Relocate guest before marking OUT_OF_ORDER or supply forceOccupiedOverride=true.`,
              409,
            );
          }

          const arrRes = await client.query<{
            reservation_id: string;
            pnr_code: string;
            unit_number: string | null;
            arrival_date: string;
            departure_date: string;
            eff_start: string;
            eff_end: string;
          }>(
            `SELECT r.reservation_id::text, r.pnr_code, u.unit_number,
                    TO_CHAR(r.arrival_date, 'YYYY-MM-DD') AS arrival_date,
                    TO_CHAR(r.departure_date, 'YYYY-MM-DD') AS departure_date,
                    TO_CHAR(COALESCE($3::date, rtc.current_business_date), 'YYYY-MM-DD') AS eff_start,
                    TO_CHAR(COALESCE($4::date, (COALESCE($3::date, rtc.current_business_date) + INTERVAL '1 day')::date), 'YYYY-MM-DD') AS eff_end
               FROM public.reservation_master r
               JOIN public.resort_tenant_campus rtc ON rtc.tenant_id = r.tenant_id
               LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
              WHERE r.tenant_id = $1::uuid
                AND r.assigned_unit_id = $2::uuid
                AND r.reservation_status = 'CONFIRMED'
                AND r.arrival_date <= COALESCE($4::date, (COALESCE($3::date, rtc.current_business_date) + INTERVAL '1 day')::date)
                AND r.departure_date > COALESCE($3::date, rtc.current_business_date)
              ORDER BY r.arrival_date ASC
              LIMIT 1`,
            [tenantUuid, input.unitId, cleanOooStart, cleanOooEnd],
          );
          sameDayArrival = arrRes.rows[0] ?? null;
          if (sameDayArrival && input.forceOccupiedOverride !== true) {
            const winStart = arrRes.rows[0]?.eff_start ?? cleanOooStart ?? 'business_date';
            const winEnd = arrRes.rows[0]?.eff_end ?? cleanOooEnd ?? 'business_date+1d';
            throw new HkInterlockError(
              'ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO',
              `ASSIGNED_ARRIVAL_REQUIRES_REASSIGNMENT_BEFORE_OOO: Unit ${sameDayArrival.unit_number ?? input.unitId} has a CONFIRMED arrival (${sameDayArrival.pnr_code} on ${sameDayArrival.arrival_date}) overlapping OOO window [${winStart}..${winEnd}]. Reassign arrival before marking OUT_OF_ORDER or supply forceOccupiedOverride=true.`,
              409,
            );
          }
        }
      }

      const initialStatus: CmmsWorkOrderStatus = assignedTechUuid ? 'ASSIGNED' : 'OPEN';
      await client.query(
        `INSERT INTO public.cmms_engineering_work_order (
           wo_id, order_id, tenant_id, unit_id, asset_qr_code, wo_priority, hold_classification,
           assigned_tech_user_id, wo_status, order_status, issue_description, previous_hk_condition_status,
           ooo_start_date, ooo_end_date
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4, $5, $6,
           $7::uuid, $8::varchar, $8::varchar, $9, $10,
           $11::date, $12::date
         )`,
        [
          woId,
          tenantUuid,
          input.unitId || null,
          input.assetQrCode?.trim() || null,
          priority,
          hold,
          assignedTechUuid,
          initialStatus,
          issueDesc,
          previousHkCondition,
          hold === 'OOO' ? cleanOooStart : null,
          hold === 'OOO' ? cleanOooEnd : null,
        ],
      );

      // CMMS <-> Inventory Interlock: OOO blocks room as OUT_OF_ORDER; OOS marks OUT_OF_SERVICE
      if (input.unitId && hold === 'OOO') {
        await client.query(
          `UPDATE public.physical_unit SET hk_condition_status = 'OUT_OF_ORDER'
            WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
          [tenantUuid, input.unitId],
        );

        // Log explicit occupied-room or same-day-arrival OOO override into immutable audit_trail_events
        const overriddenStay = occupiedStay ?? sameDayArrival;
        if (overriddenStay && input.forceOccupiedOverride === true) {
          let actorUserId = normalizeOptionalUuid(input.actorUserId);
          if (!actorUserId) {
            const staffRes = await client.query<{ user_id: string }>(
              `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
              [tenantUuid],
            );
            actorUserId = staffRes.rows[0]?.user_id ?? null;
          }
          if (actorUserId) {
            const bdRes = await client.query<{ bd: string }>(
              `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
                 FROM public.resort_tenant_campus
                WHERE tenant_id = $1::uuid`,
              [tenantUuid],
            );
            const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
            const seqRes = await client.query<{ next_seq: string; prev_hash: string | null }>(
              `SELECT COALESCE(MAX(shard_seq_no), 0) + 1 AS next_seq,
                      (SELECT event_sha256 FROM public.audit_trail_events
                        WHERE tenant_id = $1::uuid AND origin_node = 'CMMS-OOO' AND shard_id = 1
                        ORDER BY shard_seq_no DESC LIMIT 1) AS prev_hash
                 FROM public.audit_trail_events
                WHERE tenant_id = $1::uuid AND origin_node = 'CMMS-OOO' AND shard_id = 1`,
              [tenantUuid],
            );
            const nextSeq = Number(seqRes.rows[0]?.next_seq ?? 1);
            const prevHash = seqRes.rows[0]?.prev_hash ?? '0'.repeat(64);
            const diffPayload = {
              woId,
              unitId: input.unitId,
              unitNumber: overriddenStay.unit_number,
              activeReservationId: overriddenStay.reservation_id,
              activePnrCode: overriddenStay.pnr_code,
              guardType: occupiedStay ? 'CHECKED_IN_OCCUPIED' : 'SAME_DAY_CONFIRMED_ARRIVAL',
              holdClassification: hold,
              overrideReason: input.overrideReason?.trim() || issueDesc || 'EMERGENCY_OCCUPIED_OOO_OVERRIDE',
            };
            const eventSha = crypto
              .createHash('sha256')
              .update(`${prevHash}:CMMS_OOO_OCCUPIED_OVERRIDE:${JSON.stringify(diffPayload)}`)
              .digest('hex');

            await client.query(
              `INSERT INTO public.audit_trail_events (
                 tenant_id, origin_node, shard_id, shard_seq_no,
                 business_date, actor_user_id, department_code, screen_code,
                 action_type, aggregate_type, aggregate_id,
                 public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
               ) VALUES (
                 $1::uuid, 'CMMS-OOO', 1, $2,
                 $3::date, $4::uuid, 'OPS', 'OPS-05',
                 'CMMS_OOO_OCCUPIED_OVERRIDE', 'CMMS_WORK_ORDER', $5::uuid,
                 $6::jsonb, 'FORCE_OCCUPIED_OOO_OVERRIDE', $7, $8
               )`,
              [
                tenantUuid,
                nextSeq,
                businessDate,
                actorUserId,
                woId,
                JSON.stringify(diffPayload),
                prevHash,
                eventSha,
              ],
            );
          }
        }
      } else if (input.unitId && hold === 'OOS') {
        await client.query(
          `UPDATE public.physical_unit SET hk_condition_status = 'OUT_OF_SERVICE'
            WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND hk_condition_status <> 'OUT_OF_ORDER'`,
          [tenantUuid, input.unitId],
        );
      }

      const res = await client.query<CmmsWorkOrderRow>(
        `${CMMS_WO_SELECT_SQL} WHERE w.wo_id = $1::uuid`,
        [woId],
      );
      return res.rows[0]!;
    });
  }

  public async transitionWorkOrderStatus(
    tenantId: string,
    woId: string,
    input: {
      readonly nextStatus: Exclude<CmmsWorkOrderStatus, 'OPEN'>;
      readonly assignedTechUserId?: string | null;
      readonly resolutionNotes?: string | null;
    },
    actor?: HkActorContext | null,
  ): Promise<CmmsWorkOrderRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const nextStatus = input.nextStatus.trim().toUpperCase() as Exclude<CmmsWorkOrderStatus, 'OPEN'>;
    const assignedTechUuid = normalizeOptionalUuid(input.assignedTechUserId);
    const resNotes = input.resolutionNotes?.trim() || null;
    const verifierUuid = normalizeOptionalUuid(actor?.userId);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{
        unit_id: string | null;
        hold_classification: string;
        wo_status: string;
        spawned_post_repair_hk: string | null;
        previous_hk_condition_status: string | null;
      }>(
        `SELECT unit_id::text, hold_classification, wo_status, spawned_post_repair_hk::text, previous_hk_condition_status
           FROM public.cmms_engineering_work_order
          WHERE tenant_id = $1::uuid AND wo_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, woId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`WORK_ORDER_NOT_FOUND: ${woId}`);

      const allowed = VALID_CMMS_TRANSITIONS[cur.wo_status] ?? new Set();
      if (!allowed.has(nextStatus)) {
        throw new Error(`INVALID_CMMS_TRANSITION: ${cur.wo_status} -> ${nextStatus}`);
      }

      let spawnedHkId: string | null = cur.spawned_post_repair_hk;
      const isClosingOrVerifying =
        nextStatus === 'RESOLVED' || nextStatus === 'COMPLETED' || nextStatus === 'VERIFIED';

      if (isClosingOrVerifying && cur.unit_id) {
        if (cur.hold_classification === 'OOO') {
          if (!spawnedHkId) {
            const bdRes = await client.query<{ bd: string }>(
              `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
                 FROM public.resort_tenant_campus
                WHERE tenant_id = $1::uuid`,
              [tenantUuid],
            );
            const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
            spawnedHkId = crypto.randomUUID();
            await client.query(
              `INSERT INTO public.hk_room_cleaning_task (
                 hk_task_id, tenant_id, unit_id, business_date, task_type,
                 effort_credits, queue_position_order, task_status, notes
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4::date, 'POST_REPAIR_CLEAN', 1.00, 1, 'QUEUED', $5
               )`,
              [
                spawnedHkId,
                tenantUuid,
                cur.unit_id,
                businessDate,
                resNotes ? `Post-repair: ${resNotes}` : 'Post-repair clean after OOO work order',
              ],
            );
          }

          // Only release OUT_OF_ORDER -> DIRTY if no other active OOO work order exists on this unit
          const otherOoo = await client.query<{ cnt: string }>(
            `SELECT COUNT(*)::text AS cnt
               FROM public.cmms_engineering_work_order
              WHERE tenant_id = $1::uuid
                AND unit_id = $2::uuid
                AND wo_id <> $3::uuid
                AND hold_classification IN ('OOO', 'OOO_BLOCK')
                AND wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'VERIFIED_CLOSED', 'CLOSED')`,
            [tenantUuid, cur.unit_id, woId],
          );
          if (Number(otherOoo.rows[0]?.cnt ?? '0') === 0) {
            await client.query(
              `UPDATE public.physical_unit SET hk_condition_status = 'DIRTY'
                WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
              [tenantUuid, cur.unit_id],
            );
          }
        } else if (cur.hold_classification === 'OOS') {
          const otherActive = await client.query<{ cnt: string }>(
            `SELECT COUNT(*)::text AS cnt
               FROM public.cmms_engineering_work_order
              WHERE tenant_id = $1::uuid
                AND unit_id = $2::uuid
                AND wo_id <> $3::uuid
                AND hold_classification IN ('OOO', 'OOO_BLOCK', 'OOS')
                AND wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'VERIFIED_CLOSED', 'CLOSED')`,
            [tenantUuid, cur.unit_id, woId],
          );
          if (Number(otherActive.rows[0]?.cnt ?? '0') === 0) {
            const restoredCondition =
              cur.previous_hk_condition_status &&
              cur.previous_hk_condition_status !== 'OUT_OF_ORDER' &&
              cur.previous_hk_condition_status !== 'OUT_OF_SERVICE'
                ? cur.previous_hk_condition_status
                : 'DIRTY';
            await client.query(
              `UPDATE public.physical_unit SET hk_condition_status = $3
                WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
              [tenantUuid, cur.unit_id, restoredCondition],
            );
          }
        }
      }

      await client.query(
        `UPDATE public.cmms_engineering_work_order
            SET wo_status = $3::varchar,
                order_status = $3::varchar,
                assigned_tech_user_id = COALESCE($4::uuid, assigned_tech_user_id),
                started_at = CASE WHEN $3::varchar = 'IN_PROGRESS' THEN COALESCE(started_at, NOW()) ELSE started_at END,
                completed_at = CASE WHEN $3::varchar IN ('RESOLVED', 'COMPLETED') THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
                verified_at = CASE WHEN $3::varchar = 'VERIFIED' THEN NOW() ELSE verified_at END,
                verified_by_user_id = CASE WHEN $3::varchar = 'VERIFIED' THEN COALESCE($5::uuid, verified_by_user_id) ELSE verified_by_user_id END,
                spawned_post_repair_hk = COALESCE($6::uuid, spawned_post_repair_hk),
                resolution_notes = COALESCE($7, resolution_notes)
          WHERE tenant_id = $1::uuid AND wo_id = $2::uuid`,
        [tenantUuid, woId, nextStatus, assignedTechUuid, verifierUuid, spawnedHkId, resNotes],
      );

      const res = await client.query<CmmsWorkOrderRow>(
        `${CMMS_WO_SELECT_SQL} WHERE w.wo_id = $1::uuid`,
        [woId],
      );
      return res.rows[0]!;
    });
  }

  public async completeWorkOrder(
    tenantId: string,
    woId: string,
    resolutionNotes?: string | null,
  ): Promise<CmmsWorkOrderRow> {
    return this.transitionWorkOrderStatus(tenantId, woId, {
      nextStatus: 'COMPLETED',
      resolutionNotes: resolutionNotes ?? null,
    });
  }
}
