/**
 * @panoptesh/db — Canonical Housekeeping Tasks & CMMS Work Orders + OOO Interlock Repository
 *
 * 100% PostgreSQL-backed operational interlock:
 *   - `public.hk_room_cleaning_task` (assign, start, clean, inspect -> syncs `physical_unit.hk_condition_status`)
 *   - `public.cmms_engineering_work_order`:
 *       - Opening an `OOO` work order automatically locks `physical_unit.hk_condition_status = 'OUT_OF_ORDER'`
 *       - Completing an `OOO` work order automatically spawns a post-repair HK task and moves unit to `DIRTY`
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface HkCleaningTaskRow {
  readonly hk_task_id: string;
  readonly unit_id: string;
  readonly unit_number: string;
  readonly block_name: string;
  readonly business_date: string;
  readonly task_type: string;
  readonly effort_credits: string;
  readonly task_status: string;
  readonly queued_at: string;
  readonly clean_done_at: string | null;
  readonly inspected_at: string | null;
  readonly notes: string | null;
  readonly inspection_failed_reason: string | null;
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
  readonly spawned_post_repair_hk: string | null;
  readonly issue_description: string | null;
  readonly resolution_notes: string | null;
  readonly completed_at: string | null;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

export class CoreHkAndCmmsRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listHkTasks(tenantId: string, limit = 100): Promise<HkCleaningTaskRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `SELECT t.hk_task_id,
                t.unit_id,
                u.unit_number,
                b.block_name,
                TO_CHAR(t.business_date, 'YYYY-MM-DD') AS business_date,
                t.task_type,
                t.effort_credits::text,
                t.task_status,
                t.queued_at::text,
                t.clean_done_at::text,
                t.inspected_at::text,
                t.notes,
                t.inspection_failed_reason
         FROM public.hk_room_cleaning_task t
         INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id
         INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE t.tenant_id = $1::uuid
         ORDER BY t.queued_at DESC
         LIMIT $2`,
        [tenantUuid, Math.min(Math.max(1, limit), 200)],
      );
      return res.rows;
    });
  }

  public async createHkTask(
    tenantId: string,
    input: { readonly unitId: string; readonly taskType?: string; readonly effortCredits?: number; readonly notes?: string | null },
  ): Promise<HkCleaningTaskRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const taskType = (input.taskType || 'DEPARTURE_CLEAN').trim().toUpperCase().slice(0, 32);
    const credits = Math.max(0.25, Number(input.effortCredits ?? 1.0));
    const notesText = input.notes?.trim() || null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
      const taskId = crypto.randomUUID();

      await client.query(
        `INSERT INTO public.hk_room_cleaning_task (
           hk_task_id, tenant_id, unit_id, business_date, task_type,
           effort_credits, queue_position_order, task_status, notes
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, $5, $6, 1, 'QUEUED', $7
         )`,
        [taskId, tenantUuid, input.unitId, businessDate, taskType, credits.toFixed(2), notesText],
      );

      const res = await client.query<HkCleaningTaskRow>(
        `SELECT t.hk_task_id, t.unit_id, u.unit_number, b.block_name,
                TO_CHAR(t.business_date, 'YYYY-MM-DD') AS business_date,
                t.task_type, t.effort_credits::text, t.task_status,
                t.queued_at::text, t.clean_done_at::text, t.inspected_at::text,
                t.notes, t.inspection_failed_reason
         FROM public.hk_room_cleaning_task t
         INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id
         INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE t.hk_task_id = $1::uuid`,
        [taskId],
      );
      return res.rows[0]!;
    });
  }

  public async advanceHkTaskStatus(
    tenantId: string,
    hkTaskId: string,
    nextStatus: 'IN_PROGRESS' | 'CLEAN' | 'INSPECTED',
  ): Promise<HkCleaningTaskRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const upd = await client.query<{ unit_id: string }>(
        `UPDATE public.hk_room_cleaning_task
         SET task_status = $3::varchar,
             clean_started_at = CASE WHEN $3::varchar = 'IN_PROGRESS' THEN NOW() ELSE clean_started_at END,
             clean_done_at = CASE WHEN $3::varchar = 'CLEAN' THEN NOW() ELSE clean_done_at END,
             inspected_at = CASE WHEN $3::varchar = 'INSPECTED' THEN NOW() ELSE inspected_at END
         WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid
         RETURNING unit_id`,
        [tenantUuid, hkTaskId, nextStatus],
      );
      const unitId = upd.rows[0]?.unit_id;
      if (!unitId) throw new Error(`HK_TASK_NOT_FOUND: ${hkTaskId}`);

      if (nextStatus === 'CLEAN' || nextStatus === 'INSPECTED') {
        await client.query(
          `UPDATE public.physical_unit SET hk_condition_status = $3
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
          [tenantUuid, unitId, nextStatus],
        );
      }

      const res = await client.query<HkCleaningTaskRow>(
        `SELECT t.hk_task_id, t.unit_id, u.unit_number, b.block_name,
                TO_CHAR(t.business_date, 'YYYY-MM-DD') AS business_date,
                t.task_type, t.effort_credits::text, t.task_status,
                t.queued_at::text, t.clean_done_at::text, t.inspected_at::text,
                t.notes, t.inspection_failed_reason
         FROM public.hk_room_cleaning_task t
         INNER JOIN public.physical_unit u ON u.unit_id = t.unit_id
         INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE t.hk_task_id = $1::uuid`,
        [hkTaskId],
      );
      return res.rows[0]!;
    });
  }

  public async listWorkOrders(tenantId: string, limit = 100): Promise<CmmsWorkOrderRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<CmmsWorkOrderRow>(
        `SELECT w.wo_id,
                w.unit_id,
                u.unit_number,
                b.block_name,
                w.asset_qr_code,
                w.wo_priority,
                w.hold_classification,
                w.wo_status,
                w.spawned_post_repair_hk,
                w.issue_description,
                w.resolution_notes,
                w.completed_at::text
         FROM public.cmms_engineering_work_order w
         LEFT JOIN public.physical_unit u ON u.unit_id = w.unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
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
      readonly holdClassification?: 'NONE' | 'OOS' | 'OOO';
      readonly issueDescription?: string | null;
    },
  ): Promise<CmmsWorkOrderRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const priority = (input.woPriority || 'HIGH').trim().toUpperCase().slice(0, 16);
    const hold = (input.holdClassification || 'OOO').trim().toUpperCase().slice(0, 16);
    const issueDesc = input.issueDescription?.trim() || null;
    const woId = crypto.randomUUID();

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.cmms_engineering_work_order (
           wo_id, tenant_id, unit_id, asset_qr_code, wo_priority, hold_classification, wo_status, issue_description
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, $5, $6, 'OPEN', $7
         )`,
        [woId, tenantUuid, input.unitId || null, input.assetQrCode?.trim() || null, priority, hold, issueDesc],
      );

      // CMMS <-> Inventory Interlock: OOO immediately blocks room in public.physical_unit
      if (input.unitId && hold === 'OOO') {
        await client.query(
          `UPDATE public.physical_unit SET hk_condition_status = 'OUT_OF_ORDER'
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
          [tenantUuid, input.unitId],
        );
      }

      const res = await client.query<CmmsWorkOrderRow>(
        `SELECT w.wo_id, w.unit_id, u.unit_number, b.block_name, w.asset_qr_code,
                w.wo_priority, w.hold_classification, w.wo_status, w.spawned_post_repair_hk,
                w.issue_description, w.resolution_notes, w.completed_at::text
         FROM public.cmms_engineering_work_order w
         LEFT JOIN public.physical_unit u ON u.unit_id = w.unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE w.wo_id = $1::uuid`,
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
    const tenantUuid = normalizeTenantUuid(tenantId);
    const resNotes = resolutionNotes?.trim() || null;
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const curRes = await client.query<{ unit_id: string | null; hold_classification: string }>(
        `SELECT unit_id, hold_classification FROM public.cmms_engineering_work_order
         WHERE tenant_id = $1::uuid AND wo_id = $2::uuid`,
        [tenantUuid, woId],
      );
      const cur = curRes.rows[0];
      if (!cur) throw new Error(`WORK_ORDER_NOT_FOUND: ${woId}`);

      let spawnedHkId: string | null = null;
      if (cur.unit_id && cur.hold_classification === 'OOO') {
        const bdRes = await client.query<{ bd: string }>(
          `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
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
          [spawnedHkId, tenantUuid, cur.unit_id, businessDate, resNotes ? `Post-repair: ${resNotes}` : 'Post-repair clean after OOO work order'],
        );
        // Move unit from OUT_OF_ORDER -> DIRTY so Housekeeping must inspect before resale
        await client.query(
          `UPDATE public.physical_unit SET hk_condition_status = 'DIRTY'
           WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
          [tenantUuid, cur.unit_id],
        );
      }

      await client.query(
        `UPDATE public.cmms_engineering_work_order
         SET wo_status = 'COMPLETED',
             spawned_post_repair_hk = COALESCE($3::uuid, spawned_post_repair_hk),
             resolution_notes = COALESCE($4, resolution_notes),
             completed_at = NOW()
         WHERE tenant_id = $1::uuid AND wo_id = $2::uuid`,
        [tenantUuid, woId, spawnedHkId, resNotes],
      );

      const res = await client.query<CmmsWorkOrderRow>(
        `SELECT w.wo_id, w.unit_id, u.unit_number, b.block_name, w.asset_qr_code,
                w.wo_priority, w.hold_classification, w.wo_status, w.spawned_post_repair_hk,
                w.issue_description, w.resolution_notes, w.completed_at::text
         FROM public.cmms_engineering_work_order w
         LEFT JOIN public.physical_unit u ON u.unit_id = w.unit_id
         LEFT JOIN public.campus_building_block b ON b.block_id = u.block_id
         WHERE w.wo_id = $1::uuid`,
        [woId],
      );
      return res.rows[0]!;
    });
  }
}
