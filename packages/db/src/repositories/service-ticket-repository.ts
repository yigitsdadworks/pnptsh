/**
 * @panoptesh/db — Unified Inter-Departmental Service Ticket & Communications Repository
 *
 * Enforces:
 * - Strict PostgreSQL 17.11 Forced Tenant + Actor/Role + Anti-IDOR RLS via `withTenantActorTransaction`
 * - 4 Selectable Visibility Scopes: DEPARTMENT_ALL, DEPT_LEAD_ONLY, ASSIGNEE_AND_LEAD, EXECUTIVE_CONFIDENTIAL
 * - Append-Only Audit & Dual-Audience Thread (`service_ticket_event`: INTERNAL_STAFF, GUEST_VISIBLE, LEAD_ONLY_AUDIT, EXEC_AUDIT)
 * - SLA Pause/Resume on PENDING_GUEST, Anti-Ping-Pong Escalation (transfer_count >= 2), and L0->L3 Automated Escalation Ladder
 * - Operational Interlocks: CMMS OOO -> HK INSPECTED closure gate, 1-click Devremülk OPC Tour / CMMS WO / HK Task linking
 */

import crypto from 'node:crypto';
import { OPERATIONAL_TICKET_DEPARTMENTS } from '@panoptesh/contracts';
import type {
  SqlQueryDriver,
  TenantActorTransactionContext,
} from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export type TicketInboundChannel =
  | 'CALL_CENTER'
  | 'GUEST_SUPERAPP'
  | 'WHATSAPP'
  | 'FRONT_DESK'
  | 'RESTAURANT_POS'
  | 'ROOM_SERVICE'
  | 'STAFF_PWA'
  | 'INSPECTION';

export type TicketCategoryCode =
  | 'REPAIR_CMMS'
  | 'FNB_DISSATISFACTION'
  | 'DEVREMULK_SALES_LEAD'
  | 'RESERVATION_INQUIRY'
  | 'BILLING_FINANCE_DISPUTE'
  | 'HOUSEKEEPING'
  | 'SPA_MEDICAL'
  | 'VIP_RECOVERY'
  | 'GENERAL_SUPPORT';

export type TicketPriorityCode = 'CRITICAL_VIP' | 'HIGH' | 'NORMAL' | 'LOW';

export type TicketVisibilityScope =
  | 'DEPARTMENT_ALL'
  | 'DEPT_LEAD_ONLY'
  | 'ASSIGNEE_AND_LEAD'
  | 'EXECUTIVE_CONFIDENTIAL';

export type TicketStatus =
  | 'OPEN'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'PENDING_GUEST'
  | 'TRANSFERRED'
  | 'RESOLVED'
  | 'VERIFIED_CLOSED'
  | 'REOPENED'
  | 'CANCELLED';

export type TicketEventAudience =
  | 'INTERNAL_STAFF'
  | 'GUEST_VISIBLE'
  | 'LEAD_ONLY_AUDIT'
  | 'EXEC_AUDIT';

export interface TicketActorContext {
  readonly tenantId: string;
  readonly actorUserUuid: string | null;
  readonly actorRoleCode: string;
  readonly actorKind: 'STAFF' | 'GUEST' | 'SYSTEM_SLA_WORKER';
  readonly departmentNo: number;
  readonly privilegeTier: 0 | 10 | 20 | 30 | 40 | 99;
  readonly supervisedDeptNos?: readonly number[] | undefined;
  readonly isYmmAuditor?: boolean | undefined;
}

export interface CreateServiceTicketInput {
  readonly inboundChannel: TicketInboundChannel;
  readonly callerName?: string | null | undefined;
  readonly callerPhoneE164?: string | null | undefined;
  readonly callerEmail?: string | null | undefined;
  readonly callerLanguage?: string | undefined;
  readonly ctiCallId?: string | null | undefined;
  readonly isCallbackRequested?: boolean | undefined;
  readonly callbackDueAt?: string | null | undefined;
  readonly categoryCode: TicketCategoryCode;
  readonly subcategoryCode?: string | null | undefined;
  readonly reasonCode?: string | null | undefined;
  readonly priorityCode?: TicketPriorityCode | undefined;
  readonly subject: string;
  readonly descriptionText: string;
  readonly targetDepartmentNo: number;
  readonly visibilityScope?: TicketVisibilityScope | undefined;
  readonly assigneeUserId?: string | null | undefined;
  readonly watcherUserIds?: readonly string[] | undefined;
  readonly isGuestVisible?: boolean | undefined;
  readonly unitId?: string | null | undefined;
  readonly profileId?: string | null | undefined;
  readonly reservationId?: string | null | undefined;
  readonly folioWindowId?: string | null | undefined;
  readonly posCheckId?: string | null | undefined;
  readonly hkTaskId?: string | null | undefined;
  readonly cmmsWoId?: string | null | undefined;
  readonly tsContractId?: string | null | undefined;
  readonly tsTourId?: string | null | undefined;
  readonly dofId?: string | null | undefined;
  readonly conciergeRequestId?: string | null | undefined;
  readonly clientIdempotencyKey?: string | null | undefined;
  readonly businessDate?: string | undefined;
}

export interface ListServiceTicketsFilter {
  readonly status?: string | undefined;
  readonly targetDepartmentNo?: number | undefined;
  readonly categoryCode?: string | undefined;
  readonly priorityCode?: string | undefined;
  readonly visibilityScope?: string | undefined;
  readonly assignedToMe?: boolean | undefined;
  readonly escalatedOnly?: boolean | undefined;
  readonly limit?: number | undefined;
}

export interface ServiceTicketRow {
  readonly ticket_id: string;
  readonly tenant_id: string;
  readonly ticket_no: string;
  readonly business_date: string;
  readonly inbound_channel: TicketInboundChannel;
  readonly caller_name: string | null;
  readonly caller_phone_e164: string | null;
  readonly caller_email: string | null;
  readonly caller_language: string;
  readonly cti_call_id: string | null;
  readonly is_callback_requested: boolean;
  readonly callback_due_at: string | null;
  readonly category_code: TicketCategoryCode;
  readonly subcategory_code: string | null;
  readonly reason_code: string | null;
  readonly priority_code: TicketPriorityCode;
  readonly subject: string;
  readonly description_text: string;
  readonly origin_department_no: number;
  readonly target_department_no: number;
  readonly visibility_scope: TicketVisibilityScope;
  readonly created_by_user_id: string | null;
  readonly created_by_guest_profile_id: string | null;
  readonly assignee_user_id: string | null;
  readonly watcher_user_ids: string[];
  readonly is_guest_visible: boolean;
  readonly ticket_status: TicketStatus;
  readonly escalation_level: number;
  readonly transfer_count: number;
  readonly reopen_count: number;
  readonly frt_due_at: string;
  readonly sla_due_at: string;
  readonly sla_paused_at: string | null;
  readonly sla_paused_seconds: number;
  readonly first_responded_at: string | null;
  readonly acknowledged_at: string | null;
  readonly started_at: string | null;
  readonly resolved_at: string | null;
  readonly verified_closed_at: string | null;
  readonly frt_breached: boolean;
  readonly sla_breached: boolean;
  readonly recovery_offered_code: string | null;
  readonly recovery_cost_try: string;
  readonly guest_csat_1to5: string | null;
  readonly resolution_summary: string | null;
  readonly unit_id: string | null;
  readonly profile_id: string | null;
  readonly reservation_id: string | null;
  readonly pos_check_id: string | null;
  readonly hk_task_id: string | null;
  readonly cmms_wo_id: string | null;
  readonly ts_contract_id: string | null;
  readonly ts_tour_id: string | null;
  readonly dof_id: string | null;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface ServiceTicketEventRow {
  readonly event_id: string;
  readonly ticket_id: string;
  readonly event_seq: string;
  readonly event_type: string;
  readonly audience_scope: TicketEventAudience;
  readonly actor_user_id: string | null;
  readonly actor_guest_profile_id: string | null;
  readonly actor_role_code: string | null;
  readonly actor_department_no: number | null;
  readonly from_status: string | null;
  readonly to_status: string | null;
  readonly from_department_no: number | null;
  readonly to_department_no: number | null;
  readonly transfer_reason_code: string | null;
  readonly comment_body: string | null;
  readonly occurred_at: string;
}

export interface ServiceTicketDeptKpiRow {
  readonly tenant_id: string;
  readonly target_department_no: number;
  readonly total_tickets: string;
  readonly active_backlog: string;
  readonly resolved_tickets: string;
  readonly escalated_active: string;
  readonly sla_breached_count: string;
  readonly frt_breached_count: string;
  readonly transferred_count: string;
  readonly reopened_count: string;
  readonly avg_frt_minutes: string | null;
  readonly avg_mttr_minutes: string | null;
  readonly sla_compliance_pct: string | null;
  readonly bounce_rate_pct: string | null;
  readonly avg_csat_1to5: string | null;
}

const DEFAULT_SLA_BY_PRIORITY: Record<
  TicketPriorityCode,
  { frtMin: number; l1Min: number; l2Min: number; l3Min: number; resolveMin: number }
> = {
  CRITICAL_VIP: { frtMin: 5, l1Min: 10, l2Min: 20, l3Min: 30, resolveMin: 30 },
  HIGH: { frtMin: 15, l1Min: 30, l2Min: 45, l3Min: 60, resolveMin: 60 },
  NORMAL: { frtMin: 30, l1Min: 120, l2Min: 180, l3Min: 240, resolveMin: 240 },
  LOW: { frtMin: 120, l1Min: 480, l2Min: 960, l3Min: 1440, resolveMin: 1440 },
};

function resolveTenantLocalHour(nowMs: number, timeZone?: string | null): number {
  const safeTz = (timeZone || 'Europe/Istanbul').trim() || 'Europe/Istanbul';
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      hour: '2-digit',
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const parsed = Number.parseInt(parts.find((p) => p.type === 'hour')?.value ?? '', 10);
    if (Number.isFinite(parsed)) {
      return parsed === 24 ? 0 : parsed % 24;
    }
  } catch {
    // Fall back to Europe/Istanbul when an unrecognized timezone string is stored
  }
  const istParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(new Date(nowMs));
  const istParsed = Number.parseInt(istParts.find((p) => p.type === 'hour')?.value ?? '0', 10);
  return Number.isFinite(istParsed) ? (istParsed === 24 ? 0 : istParsed % 24) : new Date(nowMs).getUTCHours();
}

function isHourWithinWindow(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return false;
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

interface AdminSlaToggleOverride {
  frtMin?: number | undefined;
  l1Min?: number | undefined;
  l2Min?: number | undefined;
  l3Min?: number | undefined;
  resolveMin?: number | undefined;
  nightStartHour?: number | undefined;
  nightEndHour?: number | undefined;
  nightDelegationEnabled?: boolean | undefined;
}

function parseAdminSlaPayload(
  payload: Record<string, unknown> | null | undefined,
  priorityCode: TicketPriorityCode,
  categoryCode: string,
  thresholdNumeric?: string | null,
): AdminSlaToggleOverride {
  const out: AdminSlaToggleOverride = {};
  if (payload && typeof payload === 'object') {
    const nested =
      (payload[`${categoryCode}:${priorityCode}`] as Record<string, unknown> | undefined) ??
      (payload[priorityCode] as Record<string, unknown> | undefined) ??
      payload;
    const numOrUndef = (v: unknown): number | undefined => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };
    out.frtMin = numOrUndef(nested['frtMin'] ?? nested['frtTargetMinutes'] ?? nested['frt_target_minutes']);
    out.l1Min = numOrUndef(nested['l1Min'] ?? nested['l1EscalateAfterMinutes'] ?? nested['l1_escalate_after_minutes']);
    out.l2Min = numOrUndef(nested['l2Min'] ?? nested['l2EscalateAfterMinutes'] ?? nested['l2_escalate_after_minutes']);
    out.l3Min = numOrUndef(nested['l3Min'] ?? nested['l3EscalateAfterMinutes'] ?? nested['l3_escalate_after_minutes']);
    out.resolveMin = numOrUndef(nested['resolveMin'] ?? nested['resolutionTargetMinutes'] ?? nested['resolution_target_minutes']);
    const ns = Number(nested['nightStartHour'] ?? nested['night_start_trt_hour']);
    const ne = Number(nested['nightEndHour'] ?? nested['night_end_trt_hour']);
    if (Number.isInteger(ns) && ns >= 0 && ns <= 23) out.nightStartHour = ns;
    if (Number.isInteger(ne) && ne >= 0 && ne <= 23) out.nightEndHour = ne;
    if (typeof nested['nightDelegationEnabled'] === 'boolean') {
      out.nightDelegationEnabled = nested['nightDelegationEnabled'];
    }
  }
  const thresh = Number(thresholdNumeric);
  if (!out.resolveMin && Number.isFinite(thresh) && thresh > 0) {
    out.resolveMin = thresh;
  }
  return out;
}

export const DEPARTMENT_DIRECTORY: Readonly<Record<number, string>> =
  OPERATIONAL_TICKET_DEPARTMENTS;

function normalizeTenantUuid(tenantId: string): string {
  const trimmed = tenantId.trim();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return toDeterministicUuid('tenant', trimmed || 'default-tenant');
}

function toActorTxContext(actor: TicketActorContext): TenantActorTransactionContext {
  return {
    tenantUuid: normalizeTenantUuid(actor.tenantId),
    actorUserUuid: actor.actorUserUuid,
    actorKind: actor.actorKind,
    departmentNo: actor.departmentNo,
    privilegeTier: actor.privilegeTier,
    supervisedDeptNos: actor.supervisedDeptNos,
    isYmmAuditor: actor.isYmmAuditor,
  };
}

function maskPhoneIfRequired(
  phone: string | null,
  actor: TicketActorContext,
): string | null {
  if (!phone) return null;
  if (actor.actorKind === 'SYSTEM_SLA_WORKER') return phone;
  // EXEC-07 PII masking: tier < 20 outside FO(5), CRO(3), GX(6), Devremülk(15,16) sees masked phone
  const piiDepts = new Set([1, 3, 5, 6, 15, 16]);
  if (actor.privilegeTier >= 20 || piiDepts.has(actor.departmentNo)) {
    return phone;
  }
  if (phone.length <= 7) return '***';
  return `${phone.slice(0, 6)}***${phone.slice(-4)}`;
}

function maskTicketRowForActor(
  row: ServiceTicketRow,
  actor: TicketActorContext,
): ServiceTicketRow {
  const maskedPhone = maskPhoneIfRequired(row.caller_phone_e164, actor);
  if (maskedPhone === row.caller_phone_e164) return row;
  return {
    ...row,
    caller_phone_e164: maskedPhone,
    caller_email: row.caller_email ? '***@***' : null,
  };
}

export class ServiceTicketRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  private async runAsActor<R>(
    actor: TicketActorContext,
    fn: (client: DatabaseQueryClient) => Promise<R>,
  ): Promise<R> {
    if (!this.driver.withTenantActorTransaction) {
      throw new Error('SQL_DRIVER_MISSING_WITH_TENANT_ACTOR_TRANSACTION');
    }
    return this.driver.withTenantActorTransaction(toActorTxContext(actor), fn);
  }

  public async createTicket(
    actor: TicketActorContext,
    input: CreateServiceTicketInput,
  ): Promise<ServiceTicketRow> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    const subject = input.subject.trim();
    const description = input.descriptionText.trim();
    if (!subject || !description) {
      throw new Error('MISSING_REQUIRED_TICKET_SUBJECT_OR_DESCRIPTION');
    }
    if (
      !Number.isInteger(input.targetDepartmentNo) ||
      input.targetDepartmentNo < 1 ||
      input.targetDepartmentNo > 20 ||
      input.targetDepartmentNo === 18
    ) {
      throw new Error(`INVALID_TARGET_DEPARTMENT_NO: ${input.targetDepartmentNo}`);
    }

    const priority: TicketPriorityCode = input.priorityCode ?? 'NORMAL';
    const businessDate = (input.businessDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

    return this.runAsActor(actor, async (client) => {
      // Idempotency replay check for offline PWA / retry safety
      if (input.clientIdempotencyKey) {
        const existing = await client.query<ServiceTicketRow>(
          `SELECT * FROM public.service_ticket
            WHERE tenant_id = $1::uuid AND client_idempotency_key = $2
            LIMIT 1`,
          [tenantUuid, input.clientIdempotencyKey],
        );
        if (existing.rows[0]) {
          return maskTicketRowForActor(existing.rows[0], actor);
        }
      }

      // Resolve tenant-configured SLA policy (service_ticket_sla_policy + admin_policy_toggles)
      const polRes = await client.query<{
        sla_policy_id: string;
        frt_target_minutes: number;
        resolution_target_minutes: number;
        default_visibility_scope: TicketVisibilityScope;
      }>(
        `SELECT sla_policy_id, frt_target_minutes, resolution_target_minutes, default_visibility_scope
           FROM public.service_ticket_sla_policy
          WHERE tenant_id = $1::uuid
            AND category_code = $2
            AND priority_code = $3
            AND is_active = true
          LIMIT 1`,
        [tenantUuid, input.categoryCode, priority],
      );
      const toggleRes = await client.query<{
        policy_code: string;
        threshold_numeric: string | null;
        action_payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT policy_code, threshold_numeric::text, action_payload_jsonb
           FROM public.admin_policy_toggles
          WHERE tenant_id = $1::uuid
            AND policy_code IN ('SERVICE_TICKET_SLA', $2)
            AND enforcement_mode <> 'DISABLED'`,
        [tenantUuid, `SLA_POLICY_${priority}`],
      );
      const pol = polRes.rows[0];
      const baseToggle = toggleRes.rows.find((r) => r.policy_code === 'SERVICE_TICKET_SLA');
      const prioToggle = toggleRes.rows.find((r) => r.policy_code === `SLA_POLICY_${priority}`);
      const toggleOverride = parseAdminSlaPayload(
        prioToggle?.action_payload_jsonb ?? baseToggle?.action_payload_jsonb,
        priority,
        input.categoryCode,
        prioToggle?.threshold_numeric ?? baseToggle?.threshold_numeric,
      );
      const defaults = DEFAULT_SLA_BY_PRIORITY[priority];
      const frtMinutes = toggleOverride.frtMin ?? pol?.frt_target_minutes ?? defaults.frtMin;
      const resolveMinutes = toggleOverride.resolveMin ?? pol?.resolution_target_minutes ?? defaults.resolveMin;

      const visibilityScope: TicketVisibilityScope =
        input.visibilityScope ??
        pol?.default_visibility_scope ??
        (input.categoryCode === 'FNB_DISSATISFACTION' || input.categoryCode === 'VIP_RECOVERY'
          ? 'DEPT_LEAD_ONLY'
          : 'DEPARTMENT_ALL');

      const isGuestVisible =
        visibilityScope === 'EXECUTIVE_CONFIDENTIAL'
          ? false
          : actor.actorKind === 'GUEST'
            ? true
            : Boolean(input.isGuestVisible);

      // Concurrency-safe per-tenant ticket numbering (TKT-YYYY-000001)
      const seqRes = await client.query<{ last_seq_no: string }>(
        `INSERT INTO public.service_ticket_tenant_seq (tenant_id, last_seq_no)
         VALUES ($1::uuid, 1)
         ON CONFLICT (tenant_id)
         DO UPDATE SET last_seq_no = public.service_ticket_tenant_seq.last_seq_no + 1
         RETURNING last_seq_no`,
        [tenantUuid],
      );
      const seqNo = Number(seqRes.rows[0]?.last_seq_no ?? 1);
      const year = businessDate.slice(0, 4);
      const ticketNo = `TKT-${year}-${String(seqNo).padStart(6, '0')}`;

      const nowMs = Date.now();
      const frtDueIso = new Date(nowMs + frtMinutes * 60_000).toISOString();
      const slaDueIso = new Date(nowMs + resolveMinutes * 60_000).toISOString();

      const createdByUserId = actor.actorKind === 'STAFF' ? actor.actorUserUuid : null;
      const createdByGuestId = actor.actorKind === 'GUEST' ? actor.actorUserUuid : null;
      const originDeptNo = actor.actorKind === 'GUEST' ? 18 : Math.max(1, Math.min(20, actor.departmentNo));

      const ins = await client.query<ServiceTicketRow>(
        `INSERT INTO public.service_ticket (
           tenant_id, ticket_no, business_date,
           inbound_channel, caller_name, caller_phone_e164, caller_email, caller_language,
           cti_call_id, is_callback_requested, callback_due_at,
           category_code, subcategory_code, reason_code, priority_code,
           subject, description_text,
           origin_department_no, target_department_no, visibility_scope,
           created_by_user_id, created_by_guest_profile_id,
           assignee_user_id, assigned_by_user_id, watcher_user_ids, is_guest_visible,
           ticket_status, sla_policy_id, frt_due_at, sla_due_at,
           unit_id, profile_id, reservation_id, folio_window_id, pos_check_id,
           hk_task_id, cmms_wo_id, ts_contract_id, ts_tour_id, dof_id, concierge_request_id,
           client_idempotency_key
         ) VALUES (
           $1::uuid, $2, $3::date,
           $4, $5, $6, $7, $8,
           $9, $10, $11::timestamptz,
           $12, $13, $14, $15,
           $16, $17,
           $18, $19, $20,
           $21::uuid, $22::uuid,
           $23::uuid, $24::uuid, $25::uuid[], $26,
           'OPEN', $27::uuid, $28::timestamptz, $29::timestamptz,
           $30::uuid, $31::uuid, $32::uuid, $33::uuid, $34::uuid,
           $35::uuid, $36::uuid, $37::uuid, $38::uuid, $39::uuid, $40::uuid,
           $41
         ) RETURNING *`,
        [
          tenantUuid,
          ticketNo,
          businessDate,
          input.inboundChannel,
          input.callerName?.trim() || null,
          input.callerPhoneE164?.trim() || null,
          input.callerEmail?.trim() || null,
          (input.callerLanguage || 'TR').slice(0, 2).toUpperCase(),
          input.ctiCallId?.trim() || null,
          Boolean(input.isCallbackRequested),
          input.callbackDueAt || null,
          input.categoryCode,
          input.subcategoryCode?.trim() || null,
          input.reasonCode?.trim() || null,
          priority,
          subject,
          description,
          originDeptNo,
          input.targetDepartmentNo,
          visibilityScope,
          createdByUserId,
          createdByGuestId,
          input.assigneeUserId || null,
          input.assigneeUserId ? createdByUserId : null,
          input.watcherUserIds ? [...input.watcherUserIds] : [],
          isGuestVisible,
          pol?.sla_policy_id ?? null,
          frtDueIso,
          slaDueIso,
          input.unitId || null,
          input.profileId || createdByGuestId,
          input.reservationId || null,
          input.folioWindowId || null,
          input.posCheckId || null,
          input.hkTaskId || null,
          input.cmmsWoId || null,
          input.tsContractId || null,
          input.tsTourId || null,
          input.dofId || null,
          input.conciergeRequestId || null,
          input.clientIdempotencyKey || null,
        ],
      );
      const ticket = ins.rows[0]!;

      // Append immutable CREATED event
      await client.query(
        `INSERT INTO public.service_ticket_event (
           tenant_id, ticket_id, event_type, audience_scope,
           actor_user_id, actor_guest_profile_id, actor_role_code, actor_department_no,
           to_status, to_department_no, to_visibility_scope, comment_body
         ) VALUES (
           $1::uuid, $2::uuid, 'CREATED', $3,
           $4::uuid, $5::uuid, $6, $7,
           'OPEN', $8, $9, $10
         )`,
        [
          tenantUuid,
          ticket.ticket_id,
          isGuestVisible ? 'GUEST_VISIBLE' : 'INTERNAL_STAFF',
          createdByUserId,
          createdByGuestId,
          actor.actorRoleCode,
          originDeptNo,
          input.targetDepartmentNo,
          visibilityScope,
          description,
        ],
      );

      return maskTicketRowForActor(ticket, actor);
    });
  }

  public async listTickets(
    actor: TicketActorContext,
    filter: ListServiceTicketsFilter = {},
  ): Promise<ServiceTicketRow[]> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    const limit = Math.min(Math.max(1, filter.limit ?? 100), 250);
    return this.runAsActor(actor, async (client) => {
      const clauses = ['tenant_id = $1::uuid'];
      const params: unknown[] = [tenantUuid];

      if (filter.status) {
        if (filter.status === 'ACTIVE') {
          clauses.push(`ticket_status NOT IN ('VERIFIED_CLOSED', 'CANCELLED')`);
        } else {
          params.push(filter.status);
          clauses.push(`ticket_status = $${params.length}`);
        }
      }
      if (filter.targetDepartmentNo) {
        params.push(filter.targetDepartmentNo);
        clauses.push(`target_department_no = $${params.length}`);
      }
      if (filter.categoryCode) {
        params.push(filter.categoryCode);
        clauses.push(`category_code = $${params.length}`);
      }
      if (filter.priorityCode) {
        params.push(filter.priorityCode);
        clauses.push(`priority_code = $${params.length}`);
      }
      if (filter.visibilityScope) {
        params.push(filter.visibilityScope);
        clauses.push(`visibility_scope = $${params.length}`);
      }
      if (filter.assignedToMe && actor.actorUserUuid) {
        params.push(actor.actorUserUuid);
        clauses.push(`assignee_user_id = $${params.length}::uuid`);
      }
      if (filter.escalatedOnly) {
        clauses.push(`escalation_level >= 1`);
      }
      params.push(limit);

      const res = await client.query<ServiceTicketRow>(
        `SELECT * FROM public.service_ticket
          WHERE ${clauses.join(' AND ')}
          ORDER BY
            CASE priority_code WHEN 'CRITICAL_VIP' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'NORMAL' THEN 3 ELSE 4 END ASC,
            escalation_level DESC,
            sla_due_at ASC
          LIMIT $${params.length}`,
        params,
      );
      return res.rows.map((r) => maskTicketRowForActor(r, actor));
    });
  }

  public async getTicketWithTimeline(
    actor: TicketActorContext,
    ticketId: string,
  ): Promise<{ ticket: ServiceTicketRow; events: ServiceTicketEventRow[] } | null> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    return this.runAsActor(actor, async (client) => {
      const tRes = await client.query<ServiceTicketRow>(
        `SELECT * FROM public.service_ticket
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          LIMIT 1`,
        [tenantUuid, ticketId],
      );
      const ticket = tRes.rows[0];
      if (!ticket) {
        // Uniform null -> HTTP 404 (anti-IDOR: indistinguishable between nonexistent and RLS-denied)
        return null;
      }
      const evRes = await client.query<ServiceTicketEventRow>(
        `SELECT * FROM public.service_ticket_event
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          ORDER BY occurred_at ASC, event_seq ASC`,
        [tenantUuid, ticketId],
      );
      return {
        ticket: maskTicketRowForActor(ticket, actor),
        events: evRes.rows,
      };
    });
  }

  public async addComment(
    actor: TicketActorContext,
    ticketId: string,
    params: {
      readonly commentBody: string;
      readonly audienceScope?: TicketEventAudience | undefined;
      readonly clientIdempotencyKey?: string | undefined;
    },
  ): Promise<ServiceTicketEventRow | null> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    const body = params.commentBody.trim();
    if (!body) throw new Error('EMPTY_TICKET_COMMENT_BODY');

    return this.runAsActor(actor, async (client) => {
      const tRes = await client.query<ServiceTicketRow>(
        `SELECT * FROM public.service_ticket
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          LIMIT 1`,
        [tenantUuid, ticketId],
      );
      const ticket = tRes.rows[0];
      if (!ticket) return null;

      const audience: TicketEventAudience =
        actor.actorKind === 'GUEST'
          ? 'GUEST_VISIBLE'
          : (params.audienceScope ?? 'INTERNAL_STAFF');

      if (audience === 'LEAD_ONLY_AUDIT' && actor.privilegeTier < 20) {
        throw new Error('FORBIDDEN_LEAD_ONLY_AUDIT_COMMENT');
      }
      if (audience === 'EXEC_AUDIT' && actor.privilegeTier < 40) {
        throw new Error('FORBIDDEN_EXEC_AUDIT_COMMENT');
      }

      const eventType =
        actor.actorKind === 'GUEST'
          ? 'GUEST_REPLY'
          : audience === 'GUEST_VISIBLE'
            ? 'REPLY_GUEST'
            : 'COMMENT_INTERNAL';

      const ins = await client.query<ServiceTicketEventRow>(
        `INSERT INTO public.service_ticket_event (
           tenant_id, ticket_id, event_type, audience_scope,
           actor_user_id, actor_guest_profile_id, actor_role_code, actor_department_no,
           comment_body, client_idempotency_key
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4,
           $5::uuid, $6::uuid, $7, $8,
           $9, $10
         ) RETURNING *`,
        [
          tenantUuid,
          ticketId,
          eventType,
          audience,
          actor.actorKind === 'STAFF' ? actor.actorUserUuid : null,
          actor.actorKind === 'GUEST' ? actor.actorUserUuid : null,
          actor.actorRoleCode,
          actor.departmentNo,
          body,
          params.clientIdempotencyKey ?? null,
        ],
      );

      // First staff reply satisfies FRT if not already recorded
      if (actor.actorKind === 'STAFF' && !ticket.first_responded_at) {
        await client.query(
          `UPDATE public.service_ticket
              SET first_responded_at = NOW(),
                  frt_breached = (NOW() > frt_due_at)
            WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
          [tenantUuid, ticketId],
        );
      }
      return ins.rows[0]!;
    });
  }

  public async transitionStatus(
    actor: TicketActorContext,
    ticketId: string,
    params: {
      readonly targetStatus: TicketStatus;
      readonly commentBody?: string | undefined;
      readonly resolutionSummary?: string | undefined;
      readonly recoveryOfferedCode?: string | undefined;
      readonly recoveryCostTry?: number | undefined;
      readonly guestCsat1to5?: number | undefined;
      readonly reasonCode?: string | undefined;
      readonly claimSelf?: boolean | undefined;
      readonly assigneeUserId?: string | null | undefined;
    },
  ): Promise<ServiceTicketRow | null> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    return this.runAsActor(actor, async (client) => {
      const tRes = await client.query<ServiceTicketRow>(
        `SELECT * FROM public.service_ticket
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, ticketId],
      );
      const current = tRes.rows[0];
      if (!current) return null;

      const nextStatus = params.targetStatus;
      const nowIso = new Date().toISOString();

      // CMMS OOO -> HK INSPECTED closure interlock before VERIFIED_CLOSED
      if (nextStatus === 'VERIFIED_CLOSED' && current.cmms_wo_id) {
        const woRes = await client.query<{ wo_status: string; hold_classification: string | null }>(
          `SELECT wo_status, hold_classification FROM public.cmms_engineering_work_order
            WHERE tenant_id = $1::uuid AND wo_id = $2::uuid LIMIT 1`,
          [tenantUuid, current.cmms_wo_id],
        );
        const wo = woRes.rows[0];
        if (wo && !['COMPLETED', 'VERIFIED_CLOSED', 'CLOSED'].includes(wo.wo_status)) {
          throw new Error(`CMMS_WORK_ORDER_NOT_COMPLETED: ${wo.wo_status}`);
        }
        if (wo && wo.hold_classification === 'OOO' && current.hk_task_id) {
          const hkRes = await client.query<{ task_status: string }>(
            `SELECT task_status FROM public.hk_room_cleaning_task
              WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid LIMIT 1`,
            [tenantUuid, current.hk_task_id],
          );
          if (hkRes.rows[0] && hkRes.rows[0].task_status !== 'INSPECTED') {
            throw new Error(`HK_POST_REPAIR_INSPECTION_REQUIRED: ${hkRes.rows[0].task_status}`);
          }
        }
      }

      if (nextStatus === 'RESOLVED' && !(params.resolutionSummary || params.commentBody || current.resolution_summary)) {
        throw new Error('RESOLUTION_SUMMARY_REQUIRED');
      }

      // SLA pause/resume math
      let pausedSeconds = current.sla_paused_seconds;
      let slaDueAt = current.sla_due_at;
      let slaPausedAt: string | null = current.sla_paused_at;

      if (current.sla_paused_at && nextStatus !== 'PENDING_GUEST') {
        const deltaSec = Math.max(0, Math.floor((Date.now() - Date.parse(current.sla_paused_at)) / 1000));
        pausedSeconds += deltaSec;
        slaDueAt = new Date(Date.parse(current.sla_due_at) + deltaSec * 1000).toISOString();
        slaPausedAt = null;
      } else if (nextStatus === 'PENDING_GUEST' && !current.sla_paused_at) {
        slaPausedAt = nowIso;
      }

      const assigneeId =
        params.assigneeUserId !== undefined
          ? params.assigneeUserId
          : params.claimSelf && actor.actorKind === 'STAFF'
            ? actor.actorUserUuid
            : current.assignee_user_id;

      let reopenCount = current.reopen_count;
      let escalationLevel = current.escalation_level;
      let resolvedAt = current.resolved_at;
      let verifiedClosedAt = current.verified_closed_at;
      let reopenedAt: string | null = null;
      let cancelledAt: string | null = null;

      if (nextStatus === 'RESOLVED') {
        resolvedAt = nowIso;
      } else if (nextStatus === 'VERIFIED_CLOSED') {
        resolvedAt = resolvedAt ?? nowIso;
        verifiedClosedAt = nowIso;
      } else if (nextStatus === 'REOPENED') {
        reopenCount += 1;
        escalationLevel = Math.max(escalationLevel, 1);
        resolvedAt = null;
        verifiedClosedAt = null;
        reopenedAt = nowIso;
        const tightMin = Math.max(15, Math.floor(DEFAULT_SLA_BY_PRIORITY[current.priority_code].resolveMin * 0.5));
        slaDueAt = new Date(Date.now() + tightMin * 60_000).toISOString();
      } else if (nextStatus === 'CANCELLED') {
        cancelledAt = nowIso;
      }

      const upd = await client.query<ServiceTicketRow>(
        `UPDATE public.service_ticket
            SET ticket_status = $3::varchar,
                assignee_user_id = $4::uuid,
                acknowledged_at = CASE WHEN $3::text IN ('ACKNOWLEDGED','IN_PROGRESS','RESOLVED','VERIFIED_CLOSED') THEN COALESCE(acknowledged_at, NOW()) ELSE acknowledged_at END,
                started_at = CASE WHEN $3::text IN ('IN_PROGRESS','RESOLVED','VERIFIED_CLOSED') THEN COALESCE(started_at, NOW()) ELSE started_at END,
                first_responded_at = CASE WHEN $3::text IN ('ACKNOWLEDGED','IN_PROGRESS','PENDING_GUEST','RESOLVED','VERIFIED_CLOSED') THEN COALESCE(first_responded_at, NOW()) ELSE first_responded_at END,
                frt_breached = CASE WHEN first_responded_at IS NULL AND $3::text IN ('ACKNOWLEDGED','IN_PROGRESS','PENDING_GUEST','RESOLVED','VERIFIED_CLOSED') THEN (NOW() > frt_due_at) ELSE frt_breached END,
                sla_paused_at = $5::timestamptz,
                sla_paused_seconds = $6,
                sla_due_at = $7::timestamptz,
                resolved_at = $8::timestamptz,
                verified_closed_at = $9::timestamptz,
                reopened_at = COALESCE($10::timestamptz, reopened_at),
                cancelled_at = COALESCE($11::timestamptz, cancelled_at),
                reopen_count = $12,
                escalation_level = $13,
                sla_breached = CASE WHEN $3::text IN ('RESOLVED','VERIFIED_CLOSED') THEN (NOW() > $7::timestamptz) ELSE sla_breached END,
                resolution_summary = COALESCE($14, resolution_summary),
                recovery_offered_code = COALESCE($15, recovery_offered_code),
                recovery_cost_try = COALESCE($16, recovery_cost_try),
                guest_csat_1to5 = COALESCE($17, guest_csat_1to5),
                reason_code = COALESCE($18, reason_code)
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          RETURNING *`,
        [
          tenantUuid,
          ticketId,
          nextStatus,
          assigneeId,
          slaPausedAt,
          pausedSeconds,
          slaDueAt,
          resolvedAt,
          verifiedClosedAt,
          reopenedAt,
          cancelledAt,
          reopenCount,
          escalationLevel,
          params.resolutionSummary?.trim() || params.commentBody?.trim() || null,
          params.recoveryOfferedCode?.trim() || null,
          params.recoveryCostTry !== undefined ? params.recoveryCostTry : null,
          params.guestCsat1to5 !== undefined ? params.guestCsat1to5 : null,
          params.reasonCode?.trim() || null,
        ],
      );
      const updated = upd.rows[0]!;

      const evType =
        nextStatus === 'ACKNOWLEDGED'
          ? 'ACKNOWLEDGED'
          : nextStatus === 'RESOLVED'
            ? 'RESOLVED'
            : nextStatus === 'VERIFIED_CLOSED'
              ? 'VERIFIED_CLOSED'
              : nextStatus === 'REOPENED'
                ? 'REOPENED'
                : nextStatus === 'CANCELLED'
                  ? 'CANCELLED'
                  : nextStatus === 'PENDING_GUEST'
                    ? 'SLA_PAUSED'
                    : 'STATUS_CHANGED';

      await client.query(
        `INSERT INTO public.service_ticket_event (
           tenant_id, ticket_id, event_type, audience_scope,
           actor_user_id, actor_guest_profile_id, actor_role_code, actor_department_no,
           from_status, to_status, comment_body
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4,
           $5::uuid, $6::uuid, $7, $8,
           $9, $10, $11
         )`,
        [
          tenantUuid,
          ticketId,
          evType,
          actor.actorKind === 'GUEST' || nextStatus === 'PENDING_GUEST' ? 'GUEST_VISIBLE' : 'INTERNAL_STAFF',
          actor.actorKind === 'STAFF' ? actor.actorUserUuid : null,
          actor.actorKind === 'GUEST' ? actor.actorUserUuid : null,
          actor.actorRoleCode,
          actor.departmentNo,
          current.ticket_status,
          nextStatus,
          params.commentBody?.trim() || params.resolutionSummary?.trim() || `Transitioned ${current.ticket_status} -> ${nextStatus}`,
        ],
      );

      return maskTicketRowForActor(updated, actor);
    });
  }

  public async transferDepartment(
    actor: TicketActorContext,
    ticketId: string,
    params: {
      readonly targetDepartmentNo: number;
      readonly transferReasonCode: string;
      readonly note?: string | undefined;
      readonly visibilityScope?: TicketVisibilityScope | undefined;
    },
  ): Promise<ServiceTicketRow | null> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    if (
      !Number.isInteger(params.targetDepartmentNo) ||
      params.targetDepartmentNo < 1 ||
      params.targetDepartmentNo > 20 ||
      params.targetDepartmentNo === 18
    ) {
      throw new Error(`INVALID_TARGET_DEPARTMENT_NO: ${params.targetDepartmentNo}`);
    }
    const reason = params.transferReasonCode.trim();
    if (!reason) throw new Error('TRANSFER_REASON_CODE_REQUIRED');

    return this.runAsActor(actor, async (client) => {
      const tRes = await client.query<ServiceTicketRow>(
        `SELECT * FROM public.service_ticket
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          FOR UPDATE`,
        [tenantUuid, ticketId],
      );
      const current = tRes.rows[0];
      if (!current) return null;
      if (current.target_department_no === params.targetDepartmentNo) {
        throw new Error('TRANSFER_TARGET_MUST_DIFFER_FROM_CURRENT_DEPARTMENT');
      }

      const nextTransferCount = current.transfer_count + 1;
      // Anti-ping-pong interlock: >= 2 transfers auto-escalates to Duty Manager (L2)
      const nextEscLevel = nextTransferCount >= 2 ? Math.max(current.escalation_level, 2) : current.escalation_level;
      const nextVis = params.visibilityScope ?? current.visibility_scope;

      const upd = await client.query<ServiceTicketRow>(
        `UPDATE public.service_ticket
            SET target_department_no = $3,
                visibility_scope = $4,
                assignee_user_id = NULL,
                ticket_status = 'TRANSFERRED',
                transfer_count = $5,
                escalation_level = $6,
                last_escalated_at = CASE WHEN $6 > escalation_level THEN NOW() ELSE last_escalated_at END,
                watcher_user_ids = CASE
                  WHEN $7::uuid IS NOT NULL AND NOT ($7::uuid = ANY(watcher_user_ids))
                  THEN array_append(watcher_user_ids, $7::uuid)
                  ELSE watcher_user_ids
                END
          WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid
          RETURNING *`,
        [tenantUuid, ticketId, params.targetDepartmentNo, nextVis, nextTransferCount, nextEscLevel, actor.actorUserUuid],
      );
      const updated = upd.rows[0]!;

      await client.query(
        `INSERT INTO public.service_ticket_event (
           tenant_id, ticket_id, event_type, audience_scope,
           actor_user_id, actor_role_code, actor_department_no,
           from_status, to_status, from_department_no, to_department_no,
           from_visibility_scope, to_visibility_scope,
           from_escalation_level, to_escalation_level,
           transfer_reason_code, comment_body
         ) VALUES (
           $1::uuid, $2::uuid, 'TRANSFERRED_DEPT', 'INTERNAL_STAFF',
           $3::uuid, $4, $5,
           $6, 'TRANSFERRED', $7, $8,
           $9, $10,
           $11, $12,
           $13, $14
         )`,
        [
          tenantUuid,
          ticketId,
          actor.actorUserUuid,
          actor.actorRoleCode,
          actor.departmentNo,
          current.ticket_status,
          current.target_department_no,
          params.targetDepartmentNo,
          current.visibility_scope,
          nextVis,
          current.escalation_level,
          nextEscLevel,
          reason,
          params.note?.trim() || `Forwarded Dept ${current.target_department_no} -> Dept ${params.targetDepartmentNo} (${reason})`,
        ],
      );

      if (nextTransferCount >= 2) {
        await client.query(
          `INSERT INTO public.service_ticket_escalation_log (
             tenant_id, ticket_id, sla_cycle_no, escalation_level, breach_kind, notified_role_code
           ) VALUES ($1::uuid, $2::uuid, $3, 2, 'BOUNCE_THRESHOLD', 'D05_ASSISTANT_FOM_DUTY_MANAGER')
           ON CONFLICT DO NOTHING`,
          [tenantUuid, ticketId, 1 + current.reopen_count],
        );
      }

      return maskTicketRowForActor(updated, actor);
    });
  }

  public async getDeptKpis(actor: TicketActorContext): Promise<ServiceTicketDeptKpiRow[]> {
    const tenantUuid = normalizeTenantUuid(actor.tenantId);
    return this.runAsActor(actor, async (client) => {
      const res = await client.query<ServiceTicketDeptKpiRow>(
        `SELECT * FROM public.v_service_ticket_dept_kpi
          WHERE tenant_id = $1::uuid
          ORDER BY target_department_no ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  /**
   * Background SLA Escalation Scanner (runs under SYSTEM_SLA_WORKER tier=99).
   * Evaluates unpaused active tickets, promotes L0->L1->L2->L3 idempotently,
   * and logs ESCALATED_SLA events + service_ticket_escalation_log rows.
   */
  public async evaluateSlaEscalations(tenantId: string): Promise<{ escalatedCount: number }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const sysActor: TicketActorContext = {
      tenantId: tenantUuid,
      actorUserUuid: null,
      actorRoleCode: 'SYSTEM_SLA_WORKER',
      actorKind: 'SYSTEM_SLA_WORKER',
      departmentNo: 1,
      privilegeTier: 99,
    };

    return this.runAsActor(sysActor, async (client) => {
      const [active, campusRes, slaPolicyRes, slaToggleRes] = await Promise.all([
        client.query<ServiceTicketRow>(
          `SELECT * FROM public.service_ticket
            WHERE tenant_id = $1::uuid
              AND ticket_status IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'TRANSFERRED', 'REOPENED')
              AND sla_paused_at IS NULL
            ORDER BY sla_due_at ASC
            LIMIT 200`,
          [tenantUuid],
        ),
        client.query<{ timezone: string | null }>(
          `SELECT timezone FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
          [tenantUuid],
        ),
        client.query<{
          category_code: string;
          priority_code: TicketPriorityCode;
          frt_target_minutes: number;
          resolution_target_minutes: number;
          l1_escalate_after_minutes: number;
          l1_target_role_code: string;
          l2_escalate_after_minutes: number;
          l2_target_role_code: string;
          l3_escalate_after_minutes: number;
          l3_target_role_code: string;
          night_delegation_enabled: boolean;
          night_start_trt_hour: number;
          night_end_trt_hour: number;
        }>(
          `SELECT category_code, priority_code, frt_target_minutes, resolution_target_minutes,
                  l1_escalate_after_minutes, l1_target_role_code,
                  l2_escalate_after_minutes, l2_target_role_code,
                  l3_escalate_after_minutes, l3_target_role_code,
                  night_delegation_enabled, night_start_trt_hour, night_end_trt_hour
             FROM public.service_ticket_sla_policy
            WHERE tenant_id = $1::uuid AND is_active = true`,
          [tenantUuid],
        ),
        client.query<{
          policy_code: string;
          threshold_numeric: string | null;
          action_payload_jsonb: Record<string, unknown>;
        }>(
          `SELECT policy_code, threshold_numeric::text, action_payload_jsonb
             FROM public.admin_policy_toggles
            WHERE tenant_id = $1::uuid
              AND (policy_code = 'SERVICE_TICKET_SLA' OR policy_code LIKE 'SLA_POLICY_%')
              AND enforcement_mode <> 'DISABLED'`,
          [tenantUuid],
        ),
      ]);

      const slaPolicyByKey = new Map<string, (typeof slaPolicyRes.rows)[number]>();
      for (const row of slaPolicyRes.rows) {
        slaPolicyByKey.set(`${row.category_code}:${row.priority_code}`, row);
      }
      const slaToggleByCode = new Map<string, (typeof slaToggleRes.rows)[number]>();
      for (const row of slaToggleRes.rows) {
        slaToggleByCode.set(row.policy_code, row);
      }
      const globalSlaToggle = slaToggleByCode.get('SERVICE_TICKET_SLA');

      let escalatedCount = 0;
      const nowMs = Date.now();
      const tenantLocalHour = resolveTenantLocalHour(nowMs, campusRes.rows[0]?.timezone);

      for (const t of active.rows) {
        const elapsedMin = (nowMs - Date.parse(t.created_at)) / 60_000 - t.sla_paused_seconds / 60;
        const defaultLadder = DEFAULT_SLA_BY_PRIORITY[t.priority_code];
        const dbPolicy = slaPolicyByKey.get(`${t.category_code}:${t.priority_code}`);
        const prioToggle = slaToggleByCode.get(`SLA_POLICY_${t.priority_code}`);
        const override = parseAdminSlaPayload(
          prioToggle?.action_payload_jsonb ?? globalSlaToggle?.action_payload_jsonb,
          t.priority_code,
          t.category_code,
          prioToggle?.threshold_numeric ?? globalSlaToggle?.threshold_numeric,
        );
        const ladder = {
          l1Min: override.l1Min ?? dbPolicy?.l1_escalate_after_minutes ?? defaultLadder.l1Min,
          l2Min: override.l2Min ?? dbPolicy?.l2_escalate_after_minutes ?? defaultLadder.l2Min,
          l3Min: override.l3Min ?? dbPolicy?.l3_escalate_after_minutes ?? defaultLadder.l3Min,
        };
        const nightEnabled = override.nightDelegationEnabled ?? dbPolicy?.night_delegation_enabled ?? true;
        const nightStart = override.nightStartHour ?? dbPolicy?.night_start_trt_hour ?? 23;
        const nightEnd = override.nightEndHour ?? dbPolicy?.night_end_trt_hour ?? 7;
        const isNightDelegation = nightEnabled && isHourWithinWindow(tenantLocalHour, nightStart, nightEnd);

        const frtMissed = !t.first_responded_at && nowMs > Date.parse(t.frt_due_at);
        const slaMissed = nowMs > Date.parse(t.sla_due_at);

        let targetLevel = t.escalation_level;
        let breachKind: 'FRT_BREACH' | 'SLA_L1_WARNING' | 'SLA_L2_BREACH' | 'SLA_L3_CRITICAL' | null = null;
        let notifyRole = dbPolicy?.l1_target_role_code ?? 'DEPT_LEAD';

        if (elapsedMin >= ladder.l3Min || (slaMissed && t.priority_code === 'CRITICAL_VIP')) {
          if (t.escalation_level < 3) {
            targetLevel = 3;
            breachKind = 'SLA_L3_CRITICAL';
            notifyRole = isNightDelegation
              ? 'D05_NIGHT_MANAGER'
              : (dbPolicy?.l3_target_role_code ?? 'D01_GENERAL_MANAGER');
          }
        } else if (elapsedMin >= ladder.l2Min) {
          if (t.escalation_level < 2) {
            targetLevel = 2;
            breachKind = 'SLA_L2_BREACH';
            notifyRole = isNightDelegation
              ? 'D05_NIGHT_MANAGER'
              : (dbPolicy?.l2_target_role_code ?? 'D05_ASSISTANT_FOM_DUTY_MANAGER');
          }
        } else if (frtMissed || elapsedMin >= ladder.l1Min) {
          if (t.escalation_level < 1) {
            targetLevel = 1;
            breachKind = frtMissed ? 'FRT_BREACH' : 'SLA_L1_WARNING';
            notifyRole = isNightDelegation
              ? 'D05_NIGHT_MANAGER'
              : (dbPolicy?.l1_target_role_code ?? 'DEPT_LEAD');
          }
        }

        if (breachKind && targetLevel > t.escalation_level) {
          const cycleNo = 1 + t.reopen_count;
          const logRes = await client.query(
            `INSERT INTO public.service_ticket_escalation_log (
               tenant_id, ticket_id, sla_cycle_no, escalation_level, breach_kind,
               notified_role_code, night_delegation_applied
             ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)
             ON CONFLICT DO NOTHING
             RETURNING escalation_log_id`,
            [tenantUuid, t.ticket_id, cycleNo, targetLevel, breachKind, notifyRole, isNightDelegation],
          );
          if ((logRes.rowCount ?? 0) > 0) {
            await client.query(
              `UPDATE public.service_ticket
                  SET escalation_level = $3,
                      last_escalated_at = NOW(),
                      frt_breached = frt_breached OR $4,
                      sla_breached = sla_breached OR $5
                WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
              [tenantUuid, t.ticket_id, targetLevel, frtMissed, slaMissed],
            );
            await client.query(
              `INSERT INTO public.service_ticket_event (
                 tenant_id, ticket_id, event_type, audience_scope,
                 actor_role_code, from_escalation_level, to_escalation_level, comment_body
               ) VALUES (
                 $1::uuid, $2::uuid, 'ESCALATED_SLA', 'LEAD_ONLY_AUDIT',
                 'SYSTEM_SLA_WORKER', $3, $4, $5
               )`,
              [
                tenantUuid,
                t.ticket_id,
                t.escalation_level,
                targetLevel,
                `Automated SLA Escalation L${t.escalation_level} -> L${targetLevel} (${breachKind}) notified ${notifyRole}${isNightDelegation ? ' [Night Delegation]' : ''}`,
              ],
            );
            escalatedCount += 1;
          }
        }
      }
      return { escalatedCount };
    });
  }
}

export function createDeterministicStaffActorUuid(tenantId: string, username: string): string {
  return crypto.createHash('sha256').update(`${tenantId}:${username}`).digest('hex').slice(0, 32);
}
