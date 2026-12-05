/**
 * @panoptesh/db — Canonical Operations Repository
 * (`public.hk_room_cleaning_task`, `public.cmms_engineering_work_order`, `public.valet_vehicle_custody`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export type SleepSkipDiscrepancyType = 'NONE' | 'DND' | 'SLEEP_OUT' | 'SKIP';

export interface HkCleaningTaskRow {
  readonly hk_task_id: string;
  readonly tenant_id: string;
  readonly unit_id: string;
  readonly business_date: string;
  readonly task_type: string;
  readonly effort_credits: string;
  readonly sleep_skip_discrepancy: SleepSkipDiscrepancyType;
  readonly dnd_door_photo_uri: string | null;
  readonly task_status: string;
  readonly queued_at: string;
}

export interface CmmsWorkOrderRow {
  readonly wo_id: string;
  readonly tenant_id: string;
  readonly unit_id: string | null;
  readonly wo_priority: string;
  readonly hold_classification: string;
  readonly wo_status: string;
}

export interface ValetCustodyRow {
  readonly valet_ticket_id: string;
  readonly tenant_id: string;
  readonly reservation_id: string | null;
  readonly license_plate: string;
  readonly parking_bay_code: string;
  readonly key_safe_hook_no: number;
  readonly valet_status: string;
}

export class CanonicalOperationsRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async enqueueHkTask(
    tenantId: string,
    input: {
      readonly hkTaskId?: string;
      readonly sellerVknId?: string | null;
      readonly unitId: string;
      readonly businessDate: string;
      readonly taskType: string;
      readonly effortCredits: string;
      readonly queuePositionOrder?: number;
      readonly sleepSkipDiscrepancy?: SleepSkipDiscrepancyType | 'SLEEP';
      readonly dndDoorPhotoUri?: string | null;
      readonly taskStatus?: string;
    },
  ): Promise<HkCleaningTaskRow> {
    const hkTaskId = input.hkTaskId ?? crypto.randomUUID();
    const rawDisc = (input.sleepSkipDiscrepancy ?? 'NONE').trim().toUpperCase();
    const normalizedDiscrepancy: SleepSkipDiscrepancyType =
      rawDisc === 'SLEEP'
        ? 'SLEEP_OUT'
        : rawDisc === 'DND' || rawDisc === 'SLEEP_OUT' || rawDisc === 'SKIP'
          ? rawDisc
          : 'NONE';
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `INSERT INTO public.hk_room_cleaning_task (
           hk_task_id, task_id, tenant_id, seller_vkn_id, unit_id, business_date,
           task_type, effort_credits, queue_position_order,
           is_locked_current_next1, hypoallergenic_kit_req, sleep_skip_discrepancy,
           dnd_door_photo_uri,
           task_status, queued_at, is_experiment, is_reconstructed
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date,
           $6, $7::numeric, $8,
           false, false, $9,
           $10,
           $11, NOW(), false, false
         )
         ON CONFLICT (hk_task_id) DO UPDATE SET
           task_status = EXCLUDED.task_status,
           sleep_skip_discrepancy = EXCLUDED.sleep_skip_discrepancy,
           dnd_door_photo_uri = COALESCE(EXCLUDED.dnd_door_photo_uri, public.hk_room_cleaning_task.dnd_door_photo_uri),
           inspected_at = CASE WHEN EXCLUDED.task_status = 'INSPECTED' THEN NOW() ELSE public.hk_room_cleaning_task.inspected_at END
         RETURNING hk_task_id, tenant_id, unit_id, business_date::text,
                   task_type, effort_credits::text, sleep_skip_discrepancy, dnd_door_photo_uri,
                   task_status, queued_at::text`,
        [
          hkTaskId,
          tenantId,
          input.sellerVknId ?? null,
          input.unitId,
          input.businessDate,
          input.taskType,
          input.effortCredits,
          input.queuePositionOrder ?? 1,
          normalizedDiscrepancy,
          input.dndDoorPhotoUri ?? null,
          input.taskStatus ?? 'QUEUED',
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist hk_room_cleaning_task ${hkTaskId}`);
      return row;
    });
  }

  public async transitionHkTaskStatus(
    tenantId: string,
    hkTaskId: string,
    taskStatus: string,
  ): Promise<HkCleaningTaskRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `UPDATE public.hk_room_cleaning_task
         SET task_status = $3::varchar,
             clean_done_at = CASE WHEN $3::varchar IN ('CLEAN', 'CLEAN_DONE', 'CLEAN_UNINSPECTED') THEN NOW() ELSE clean_done_at END,
             inspector_requested_at = CASE WHEN $3::varchar IN ('CLEAN', 'CLEAN_DONE', 'CLEAN_UNINSPECTED') THEN COALESCE(inspector_requested_at, NOW()) ELSE inspector_requested_at END,
             inspected_at = CASE WHEN $3::varchar = 'INSPECTED' THEN NOW() ELSE inspected_at END
         WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid
         RETURNING hk_task_id, tenant_id, unit_id, business_date::text,
                   task_type, effort_credits::text, sleep_skip_discrepancy, dnd_door_photo_uri,
                   task_status, queued_at::text`,
        [tenantId, hkTaskId, taskStatus],
      );
      return res.rows[0] ?? null;
    });
  }

  public async createCmmsWorkOrder(
    tenantId: string,
    input: {
      readonly woId?: string;
      readonly sellerVknId?: string | null;
      readonly unitId?: string | null;
      readonly assetQrCode?: string | null;
      readonly woPriority: string;
      readonly holdClassification: string;
      readonly ptwPermitType?: string | null;
      readonly woStatus?: string;
    },
  ): Promise<CmmsWorkOrderRow> {
    const woId = input.woId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<CmmsWorkOrderRow>(
        `INSERT INTO public.cmms_engineering_work_order (
           wo_id, order_id, tenant_id, seller_vkn_id, unit_id, asset_qr_code,
           wo_priority, hold_classification, ptw_permit_type, wo_status, order_status
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5,
           $6, $7, $8, $9::varchar, $9::varchar
         )
         ON CONFLICT (wo_id) DO UPDATE SET
           wo_status = EXCLUDED.wo_status,
           order_status = EXCLUDED.order_status
         RETURNING wo_id, tenant_id, unit_id, wo_priority, hold_classification, wo_status`,
        [
          woId,
          tenantId,
          input.sellerVknId ?? null,
          input.unitId ?? null,
          input.assetQrCode ?? null,
          input.woPriority,
          input.holdClassification,
          input.ptwPermitType ?? null,
          input.woStatus ?? 'OPEN',
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist cmms_engineering_work_order ${woId}`);
      return row;
    });
  }

  public async recordValetCustody(
    tenantId: string,
    input: {
      readonly valetTicketId?: string;
      readonly reservationId?: string | null;
      readonly licensePlate: string;
      readonly parkingBayCode: string;
      readonly keySafeHookNo: number;
      readonly valetStatus?: string;
    },
  ): Promise<ValetCustodyRow> {
    const valetTicketId = input.valetTicketId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<ValetCustodyRow>(
        `INSERT INTO public.valet_vehicle_custody (
           valet_ticket_id, tenant_id, reservation_id, license_plate,
           walk_around_photo_uris, parking_bay_code, key_safe_hook_no,
           ev_kwh_delivered, valet_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4,
           ARRAY[]::text[], $5, $6,
           0.00, $7
         )
         ON CONFLICT (valet_ticket_id) DO UPDATE SET
           valet_status = EXCLUDED.valet_status,
           parking_bay_code = EXCLUDED.parking_bay_code
         RETURNING valet_ticket_id, tenant_id, reservation_id, license_plate,
                   parking_bay_code, key_safe_hook_no, valet_status`,
        [
          valetTicketId,
          tenantId,
          input.reservationId ?? null,
          input.licensePlate,
          input.parkingBayCode,
          input.keySafeHookNo,
          input.valetStatus ?? 'PARKED',
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist valet_vehicle_custody ${valetTicketId}`);
      return row;
    });
  }

  public async listHkTasks(tenantId: string, limit = 50): Promise<HkCleaningTaskRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<HkCleaningTaskRow>(
        `SELECT hk_task_id, tenant_id, unit_id, business_date::text, task_type,
                effort_credits::text, sleep_skip_discrepancy, dnd_door_photo_uri,
                task_status, queued_at::text
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid
          ORDER BY business_date DESC
          LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
