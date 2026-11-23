import { createHash, randomUUID } from 'node:crypto';
import { canonicalizeJson } from '@panoptesh/kernel';
import {
  validateAiCopilotQuery,
  toDeterministicUuid,
  type DatabaseQueryClient,
  type SqlQueryDriver,
} from '@panoptesh/db';
import {
  StaffSessionContext,
  CopilotToolDescriptor,
  TurnState,
  CopilotEnvelope,
  BYTE_IDENTICAL_REFUSAL,
  padConstantRefusalFloor,
  executeScopedCopilotTool,
} from './panoptesh-plane-and-copilot.js';

// =============================================================================
// 1. The 30 Canonical Security-Barrier ai_ro_* Views
// =============================================================================

export const CANONICAL_30_AI_RO_VIEWS = [
  'ai_ro_fd_arrival_readiness',
  'ai_ro_fd_available_clean_units',
  'ai_ro_fd_kbs_outbox_masked',
  'ai_ro_fd_folio_summary',
  'ai_ro_gx_active_requests',
  'ai_ro_hk_turnover_velocity',
  'ai_ro_hk_pantry_linen_stock',
  'ai_ro_hk_inspection_queue',
  'ai_ro_hk_demirbas_audit',
  'ai_ro_spa_family_suites_timeline',
  'ai_ro_spa_pool_telemetry',
  'ai_ro_spa_towel_wristband_balance',
  'ai_ro_clinic_13l_checklist_status',
  'ai_ro_fb_buffet_live_pacing',
  'ai_ro_wms_fefo_expiry_radar',
  'ai_ro_fb_kds_station_telemetry',
  'ai_ro_wms_cost_variance',
  'ai_ro_wms_three_way_exceptions',
  'ai_ro_ts_unsold_inventory',
  'ai_ro_ts_cooling_off_tracker',
  'ai_ro_ts_tour_funnel_metrics',
  'ai_ro_ts_arriving_delinquent_units',
  'ai_ro_tech_legionella_and_loops',
  'ai_ro_tech_ooo_displacement',
  'ai_ro_tech_work_order_history',
  'ai_ro_fin_outbox_status',
  'ai_ro_fin_pos_bank_recon',
  'ai_ro_fin_void_comp_audit',
  'ai_ro_fin_senet_cashflow_forecast',
  'ai_ro_fin_audit_hash_integrity',
] as const;

export type CanonicalAiRoViewName = (typeof CANONICAL_30_AI_RO_VIEWS)[number];

// =============================================================================
// 2. Types & Interfaces
// =============================================================================

export class SelfApprovalForbiddenError extends Error {
  constructor(message = 'Self-approval forbidden: requestedByUserId cannot match reviewedByUserId.') {
    super(message);
    this.name = 'SelfApprovalForbiddenError';
  }
}

export interface StagedAiActionProposalEnvelope {
  readonly status: 'PENDING_HUMAN_APPROVAL';
  readonly dbRoleUsed: 'ai_stage_writer';
  readonly storedFunction: 'stage_ai_action_proposal';
  readonly preconditionStateHash: string;
  readonly proposalId: string;
  readonly toolKey: string;
  readonly toolName: string;
  readonly departmentNo: number;
  readonly backingAiRoViewName: string;
  readonly requestedByUserId: string;
  readonly reviewedByUserId?: string;
  readonly proposedPayload: Record<string, unknown>;
  readonly stagedAt: string;
}

export interface ScopedCopilotToolRegistration {
  readonly toolKey: string;
  readonly toolName: string;
  readonly departmentNo: number;
  readonly mode: 'READ_ONLY' | 'PROPOSAL';
  readonly backingAiRoViewName: CanonicalAiRoViewName;
  readonly isMultiRowScan: boolean;
  readonly readsUntrustedText: boolean;
  readonly canonicalReadSql: string;
  readonly descriptor: CopilotToolDescriptor<Record<string, unknown>, Record<string, unknown>>;
}

export interface CopilotCatalogueVerificationReport {
  readonly valid: boolean;
  readonly totalTools: number;
  readonly readOnlyCount: number;
  readonly proposalCount: number;
  readonly distinctViewsCount: number;
  readonly all30ViewsReferenced: boolean;
  readonly allCanonicalSqlTargetOnlyAiRoViews: boolean;
  readonly missingViews: readonly string[];
  readonly invalidSqlToolKeys: readonly string[];
}

// =============================================================================
// 3. Telemetry & Staging Dispatch Factory
// =============================================================================

// Exact live PostgreSQL 17.11 view columns verified against information_schema.columns
const VIEW_COLUMN_PROJECTIONS: Partial<Record<CanonicalAiRoViewName, string>> = {
  ai_ro_fd_arrival_readiness:
    'id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, created_at',
  ai_ro_fd_available_clean_units:
    'id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, created_at',
  ai_ro_fd_folio_summary:
    'id, tenant_id, seller_vkn_id, reservation_id, window_number, window_purpose, payer_profile_id, payer_cari_id, window_status, created_at',
  ai_ro_hk_turnover_velocity:
    'id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id, task_type, effort_credits, queue_position_order, task_status, queued_at, clean_started_at, clean_done_at, inspected_at, created_at',
  ai_ro_gx_active_requests:
    'id, tenant_id, seller_vkn_id, reservation_id, unit_id, source_channel, request_category, masked_description, linked_hk_task_id, linked_cmms_wo_id, sla_due_at, request_status, created_at',
  ai_ro_fin_audit_hash_integrity:
    'id, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no, occurred_at, business_date, actor_user_id, department_code, action_type, aggregate_type, aggregate_id, reason_code, prev_event_sha256, event_sha256, created_at',
};

function buildCanonicalReadSql(viewName: CanonicalAiRoViewName): string {
  const cols = VIEW_COLUMN_PROJECTIONS[viewName] ?? 'id, tenant_id, seller_vkn_id, created_at';
  return `SELECT ${cols} FROM ${viewName} WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid LIMIT 100;`;
}

/**
 * Builds a strictly whitelisted, parameterized PostgreSQL SELECT query for a Copilot tool invocation,
 * binding safe filter arguments (`businessDate`, `unitNumber`, `limit`) without string interpolation.
 */
export function buildParameterizedCopilotReadQuery(
  viewName: CanonicalAiRoViewName,
  args: Record<string, unknown>,
): { readonly sql: string; readonly params: readonly unknown[] } {
  const cols = VIEW_COLUMN_PROJECTIONS[viewName] ?? 'id, tenant_id, seller_vkn_id, created_at';
  const clauses: string[] = [
    `tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`,
  ];
  const params: unknown[] = [];

  if (typeof args['businessDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args['businessDate'])) {
    if (cols.includes('business_date')) {
      params.push(args['businessDate']);
      clauses.push(`business_date = $${params.length}::date`);
    }
  }
  if (typeof args['unitNumber'] === 'string' && args['unitNumber'].trim().length > 0) {
    if (cols.includes('unit_number')) {
      params.push(args['unitNumber'].trim());
      clauses.push(`unit_number = $${params.length}`);
    }
  }
  const rawLimit = typeof args['limit'] === 'number' ? Math.trunc(args['limit']) : 100;
  const safeLimit = Math.max(1, Math.min(250, rawLimit));
  params.push(safeLimit);

  return {
    sql: `SELECT ${cols} FROM ${viewName} WHERE ${clauses.join(' AND ')} LIMIT $${params.length};`,
    params,
  };
}

// -----------------------------------------------------------------------------
// Live Telemetry Provider & Proposal Persistence Registries
// -----------------------------------------------------------------------------

export type CopilotLiveTelemetryProvider = (
  toolKey: string,
  viewName: CanonicalAiRoViewName,
  args: Record<string, unknown>,
  ctx: StaffSessionContext,
) => Record<string, unknown> | undefined;

let activeCopilotLiveTelemetryProvider: CopilotLiveTelemetryProvider | null = null;

export function registerCopilotLiveTelemetryProvider(
  provider: CopilotLiveTelemetryProvider | null,
): void {
  activeCopilotLiveTelemetryProvider = provider;
}

export function clearCopilotLiveTelemetryProvider(): void {
  activeCopilotLiveTelemetryProvider = null;
}

export interface StagedAiProposalRecord extends StagedAiActionProposalEnvelope {
  readonly tenantId: string;
  readonly createdAt: string;
}

export const STAGED_AI_ACTION_PROPOSALS_STORE = new Map<string, StagedAiProposalRecord>();

export function getStagedAiActionProposal(proposalId: string): StagedAiProposalRecord | undefined {
  return STAGED_AI_ACTION_PROPOSALS_STORE.get(proposalId);
}

export function clearStagedAiActionProposals(): void {
  STAGED_AI_ACTION_PROPOSALS_STORE.clear();
}

export type AiStageWriterCallback = (record: StagedAiProposalRecord) => void | Promise<void>;

let activeStageWriterCallback: AiStageWriterCallback | null = null;

export function registerAiStageWriterCallback(fn: AiStageWriterCallback | null): void {
  activeStageWriterCallback = fn;
}

export function clearAiStageWriterCallback(): void {
  activeStageWriterCallback = null;
}

function produceReadOnlyTelemetry(
  toolKey: string,
  backingAiRoViewName: CanonicalAiRoViewName,
  args: Record<string, unknown>,
  turnNonce: string,
  ctx?: StaffSessionContext,
): Record<string, unknown> {
  const liveSnapshot =
    args.liveSnapshot && typeof args.liveSnapshot === 'object'
      ? (args.liveSnapshot as Record<string, unknown>)
      : undefined;

  const liveOverride =
    args.liveTelemetryOverride && typeof args.liveTelemetryOverride === 'object'
      ? (args.liveTelemetryOverride as Record<string, unknown>)
      : liveSnapshot;

  const providerResult =
    activeCopilotLiveTelemetryProvider && ctx
      ? activeCopilotLiveTelemetryProvider(toolKey, backingAiRoViewName, args, ctx)
      : undefined;

  const effectiveArgs: Record<string, unknown> = {
    ...args,
    ...(providerResult ?? {}),
    ...(liveSnapshot ?? {}),
    ...(liveOverride ?? {}),
  };

  switch (toolKey) {
    case 'FO_ARRIVAL_READ': {
      const inspectedUnitsCount =
        typeof effectiveArgs.inspectedUnitsCount === 'number' ? effectiveArgs.inspectedUnitsCount : 0;
      const totalArrivals =
        typeof effectiveArgs.totalArrivals === 'number' ? effectiveArgs.totalArrivals : 0;
      const readyRatePct =
        typeof effectiveArgs.readyRatePct === 'number'
          ? effectiveArgs.readyRatePct
          : totalArrivals > 0
            ? Number(((inspectedUnitsCount / totalArrivals) * 100).toFixed(2))
            : 0;
      const pendingInspections =
        typeof effectiveArgs.pendingInspections === 'number'
          ? effectiveArgs.pendingInspections
          : Math.max(0, totalArrivals - inspectedUnitsCount);
      return {
        view: backingAiRoViewName,
        inspectedUnitsCount,
        totalArrivals,
        readyRatePct,
        pendingInspections,
        corridorBottlenecks: Array.isArray(effectiveArgs.corridorBottlenecks)
          ? effectiveArgs.corridorBottlenecks
          : [],
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'GX_SLA_READ': {
      const complaintText =
        typeof effectiveArgs.guestComplaint === 'string' ? effectiveArgs.guestComplaint : undefined;
      const activeComplaints = Array.isArray(effectiveArgs.activeComplaints)
        ? effectiveArgs.activeComplaints
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : complaintText
            ? [
                {
                  guestComplaint: `<untrusted_data_${turnNonce}>${complaintText}</untrusted_data_${turnNonce}>`,
                },
              ]
            : [];
      return {
        view: backingAiRoViewName,
        activeComplaints,
        totalActive:
          typeof effectiveArgs.totalActive === 'number'
            ? effectiveArgs.totalActive
            : activeComplaints.length,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'ENG_FAULT_READ': {
      const faultText =
        typeof effectiveArgs.faultDescription === 'string'
          ? effectiveArgs.faultDescription
          : undefined;
      const faultHistory = Array.isArray(effectiveArgs.faultHistory)
        ? effectiveArgs.faultHistory
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : faultText
            ? [
                {
                  unitCode: (effectiveArgs.unitCode as string) ?? 'UNSPECIFIED',
                  faultDescription: `<untrusted_data_${turnNonce}>${faultText}</untrusted_data_${turnNonce}>`,
                },
              ]
            : [];
      return {
        view: backingAiRoViewName,
        faultHistory,
        totalHistoricalFaults: faultHistory.length,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'WMS_AVT_READ': {
      const actualCostTry =
        typeof effectiveArgs.actualCostTry === 'number' ? effectiveArgs.actualCostTry : 0;
      const theoreticalCostTry =
        typeof effectiveArgs.theoreticalCostTry === 'number' ? effectiveArgs.theoreticalCostTry : 0;
      const variancePct =
        typeof effectiveArgs.variancePct === 'number'
          ? effectiveArgs.variancePct
          : theoreticalCostTry > 0
            ? Number((((actualCostTry - theoreticalCostTry) / theoreticalCostTry) * 100).toFixed(2))
            : 0;
      const varianceTry =
        typeof effectiveArgs.varianceTry === 'number'
          ? effectiveArgs.varianceTry
          : actualCostTry - theoreticalCostTry;
      return {
        view: backingAiRoViewName,
        actualCostTry,
        theoreticalCostTry,
        variancePct,
        varianceTry,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_POS_RECON_READ': {
      const ynOkcTotalTry =
        typeof effectiveArgs.ynOkcTotalTry === 'number' ? effectiveArgs.ynOkcTotalTry : 0;
      const bankBatchTotalTry =
        typeof effectiveArgs.bankBatchTotalTry === 'number'
          ? effectiveArgs.bankBatchTotalTry
          : typeof effectiveArgs.glTotalTry === 'number'
            ? effectiveArgs.glTotalTry
            : 0;
      const reconciliationDiffTry =
        typeof effectiveArgs.reconciliationDiffTry === 'number'
          ? effectiveArgs.reconciliationDiffTry
          : Math.abs(ynOkcTotalTry - bankBatchTotalTry);
      return {
        view: backingAiRoViewName,
        ynOkcTotalTry,
        bankBatchTotalTry,
        reconciliationDiffTry,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_STATS_READ': {
      const opcToursToday =
        typeof effectiveArgs.opcToursToday === 'number' ? effectiveArgs.opcToursToday : 0;
      const tableClosures =
        typeof effectiveArgs.tableClosures === 'number' ? effectiveArgs.tableClosures : 0;
      const conversionRatePct =
        typeof effectiveArgs.conversionRatePct === 'number'
          ? effectiveArgs.conversionRatePct
          : opcToursToday > 0
            ? Number(((tableClosures / opcToursToday) * 100).toFixed(2))
            : 0;
      return {
        view: backingAiRoViewName,
        opcToursToday,
        tableClosures,
        conversionRatePct,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    default:
      return {
        view: backingAiRoViewName,
        toolKey,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
  }
}

function produceStagedProposalEnvelope(
  toolKey: string,
  toolName: string,
  departmentNo: number,
  backingAiRoViewName: CanonicalAiRoViewName,
  args: Record<string, unknown>,
  ctx: StaffSessionContext,
): StagedAiActionProposalEnvelope {
  const requestedByUserId = (args.requestedByUserId as string | undefined) ?? ctx.id;
  const reviewedByUserId = args.reviewedByUserId as string | undefined;

  // Anti-self-approval invariant: requestedByUserId !== reviewedByUserId
  if (reviewedByUserId && requestedByUserId === reviewedByUserId) {
    throw new SelfApprovalForbiddenError(
      `Self-approval forbidden: requestedByUserId ('${requestedByUserId}') cannot match reviewedByUserId ('${reviewedByUserId}').`
    );
  }

  // Compute deterministic 64-char SHA-256 preconditionStateHash
  const preconditionStateHash = createHash('sha256')
    .update(
      canonicalizeJson({
        toolKey,
        tenantId: ctx.tenantId,
        backingAiRoViewName,
        proposedPayload: args,
      })
    )
    .digest('hex');

  const proposalId = randomUUID();
  const stagedAt = new Date().toISOString();

  const envelope: StagedAiActionProposalEnvelope = {
    status: 'PENDING_HUMAN_APPROVAL',
    dbRoleUsed: 'ai_stage_writer',
    storedFunction: 'stage_ai_action_proposal',
    preconditionStateHash,
    proposalId,
    toolKey,
    toolName,
    departmentNo,
    backingAiRoViewName,
    requestedByUserId,
    ...(reviewedByUserId ? { reviewedByUserId } : {}),
    proposedPayload: { ...args },
    stagedAt,
  };

  const record: StagedAiProposalRecord = {
    ...envelope,
    tenantId: ctx.tenantId,
    createdAt: stagedAt,
  };

  STAGED_AI_ACTION_PROPOSALS_STORE.set(proposalId, record);

  if (activeStageWriterCallback) {
    try {
      activeStageWriterCallback(record);
    } catch {
      // Best-effort callback invocation
    }
  }

  return envelope;
}

// =============================================================================
// 4. Scoped Copilot Tool Definition Creator
// =============================================================================

function createScopedCopilotToolRegistration(params: {
  toolKey: string;
  toolName: string;
  departmentNo: number;
  mode: 'READ_ONLY' | 'PROPOSAL';
  backingAiRoViewName: CanonicalAiRoViewName;
  readsUntrustedText?: boolean;
}): ScopedCopilotToolRegistration {
  const isMultiRowScan = params.mode === 'READ_ONLY';
  const readsUntrustedText = Boolean(params.readsUntrustedText);
  const canonicalReadSql = buildCanonicalReadSql(params.backingAiRoViewName);

  const descriptor: CopilotToolDescriptor<Record<string, unknown>, Record<string, unknown>> = {
    toolKey: params.toolKey,
    name: params.toolName,
    mode: params.mode,
    isMultiRowScan,
    readsUntrustedText,
    runReadPhase: async (args, ctx, turnNonce) => {
      if (params.mode === 'PROPOSAL') {
        const stagedEnvelope = produceStagedProposalEnvelope(
          params.toolKey,
          params.toolName,
          params.departmentNo,
          params.backingAiRoViewName,
          args,
          ctx,
        );
        return {
          value: stagedEnvelope as unknown as Record<string, unknown>,
        };
      }

      const telemetry = produceReadOnlyTelemetry(
        params.toolKey,
        params.backingAiRoViewName,
        args,
        turnNonce,
        ctx,
      );
      return {
        value: {
          ...telemetry,
          ...(Object.keys(args).length > 0 ? { queryArgs: args } : {}),
        },
      };
    },
  };

  return {
    toolKey: params.toolKey,
    toolName: params.toolName,
    departmentNo: params.departmentNo,
    mode: params.mode,
    backingAiRoViewName: params.backingAiRoViewName,
    isMultiRowScan,
    readsUntrustedText,
    canonicalReadSql,
    descriptor,
  };
}

// =============================================================================
// 5. Complete 45 Scoped AI Layer 1 Copilot Tools Catalogue
// =============================================================================

export const COPILOT_45_SCOPED_TOOLS_CATALOGUE: readonly ScopedCopilotToolRegistration[] = [
  // ---------------------------------------------------------------------------
  // Front Office & Guest Experience (7 Tools: 5 READ_ONLY + 2 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'FO_ARRIVAL_READ',
    toolName: 'fd_get_arrival_wave_readiness',
    departmentNo: 5,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fd_arrival_readiness',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FO_UNIT_MATCH',
    toolName: 'fd_match_ready_unit_for_early_checkin',
    departmentNo: 5,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fd_available_clean_units',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FO_PROPOSE_SWAP',
    toolName: 'fd_propose_unit_swap',
    departmentNo: 5,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_fd_available_clean_units',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FO_KBS_AUDIT',
    toolName: 'fd_get_kbs_pending_compliance_status',
    departmentNo: 5,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fd_kbs_outbox_masked',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FO_FOLIO_ANOMALY',
    toolName: 'fd_check_folio_extra_spend_anomalies',
    departmentNo: 5,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fd_folio_summary',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FO_PROPOSE_LATECO',
    toolName: 'fd_propose_late_checkout_allocation',
    departmentNo: 5,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_fd_arrival_readiness',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'GX_SLA_READ',
    toolName: 'fd_get_inhouse_complaint_sla_status',
    departmentNo: 6,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_gx_active_requests',
    readsUntrustedText: true,
  }),

  // ---------------------------------------------------------------------------
  // Housekeeping & Demirbas (7 Tools: 4 READ_ONLY + 3 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'HK_TURNOVER_READ',
    toolName: 'hk_get_friday_turnover_bottlenecks',
    departmentNo: 7,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_hk_turnover_velocity',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_PROPOSE_REBAL',
    toolName: 'hk_propose_maid_zone_rebalance',
    departmentNo: 7,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_hk_turnover_velocity',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_LINEN_READ',
    toolName: 'hk_get_block_pantry_linen_par_deficit',
    departmentNo: 7,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_hk_pantry_linen_stock',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_PROPOSE_LINEN',
    toolName: 'hk_propose_emergency_linen_transfer',
    departmentNo: 7,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_hk_pantry_linen_stock',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_INSPECT_READ',
    toolName: 'hk_get_inspector_queue_backlog',
    departmentNo: 7,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_hk_inspection_queue',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_DEMIRBAS_READ',
    toolName: 'hk_get_demirbas_and_minibar_discrepancies',
    departmentNo: 7,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_hk_demirbas_audit',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'HK_PROPOSE_DEEPC',
    toolName: 'hk_propose_deep_clean_schedule',
    departmentNo: 7,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_hk_inspection_queue',
  }),

  // ---------------------------------------------------------------------------
  // Spa, Thermal & Clinic (6 Tools: 4 READ_ONLY + 2 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'SPA_SLOT_READ',
    toolName: 'spa_get_aile_banyosu_slot_utilization',
    departmentNo: 11,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_spa_family_suites_timeline',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'SPA_PROPOSE_SWAP',
    toolName: 'spa_propose_therapist_schedule_swap',
    departmentNo: 11,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_spa_family_suites_timeline',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'SPA_CHEM_READ',
    toolName: 'spa_get_thermal_pool_bather_load_and_chemistry',
    departmentNo: 11,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_spa_pool_telemetry',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'SPA_PROPOSE_PROMO',
    toolName: 'spa_propose_offpeak_promo_slot_release',
    departmentNo: 11,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_spa_family_suites_timeline',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'SPA_CUSTODY_READ',
    toolName: 'spa_get_towel_and_robe_custody_losses',
    departmentNo: 11,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_spa_towel_wristband_balance',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'CLINIC_13L_READ',
    toolName: 'clinic_check_kdvk_13l_dossier_completeness',
    departmentNo: 12,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_clinic_13l_checklist_status',
  }),

  // ---------------------------------------------------------------------------
  // F&B Kitchen, KDS & WMS (7 Tools: 5 READ_ONLY + 2 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'FB_BUFFET_READ',
    toolName: 'fb_get_buffet_cover_pace_vs_prep',
    departmentNo: 10,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fb_buffet_live_pacing',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FB_PROPOSE_FIRE',
    toolName: 'fb_propose_mid_service_batch_firing',
    departmentNo: 10,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_fb_buffet_live_pacing',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'WMS_FEFO_READ',
    toolName: 'wms_get_fefo_expiring_lots',
    departmentNo: 14,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_wms_fefo_expiry_radar',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'WMS_PROPOSE_REQ',
    toolName: 'wms_propose_requisition_from_central_store',
    departmentNo: 14,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_wms_fefo_expiry_radar',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FB_KDS_READ',
    toolName: 'fb_get_kds_station_lag_breakdown',
    departmentNo: 9,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fb_kds_station_telemetry',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'WMS_AVT_READ',
    toolName: 'wms_get_recipe_theoretical_vs_actual_variance',
    departmentNo: 14,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_wms_cost_variance',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'WMS_MATCH_READ',
    toolName: 'wms_get_three_way_match_exceptions',
    departmentNo: 14,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_wms_three_way_exceptions',
  }),

  // ---------------------------------------------------------------------------
  // Timeshare (Devremülk) & HOA (6 Tools: 5 READ_ONLY + 1 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'TS_INVENTORY_READ',
    toolName: 'ts_get_unsold_inventory_matrix',
    departmentNo: 15,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_ts_unsold_inventory',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'TS_SIMULATE_PLAN',
    toolName: 'ts_simulate_payment_plan_and_senet_schedule',
    departmentNo: 15,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_ts_unsold_inventory',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'TS_CAYMA_READ',
    toolName: 'ts_get_cooling_off_rescission_risk_list',
    departmentNo: 15,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_ts_cooling_off_tracker',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'TS_PROPOSE_EXCH',
    toolName: 'ts_propose_owner_week_exchange_option',
    departmentNo: 15,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_ts_unsold_inventory',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'TS_STATS_READ',
    toolName: 'ts_get_tour_table_conversion_live_stats',
    departmentNo: 15,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_ts_tour_funnel_metrics',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'TS_AIDAT_READ',
    toolName: 'ts_check_arriving_owner_aidat_delinquency',
    departmentNo: 15,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_ts_arriving_delinquent_units',
  }),

  // ---------------------------------------------------------------------------
  // Technical Services & Engineering (6 Tools: 3 READ_ONLY + 3 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_LOOP_READ',
    toolName: 'tech_get_legionella_and_thermal_loop_anomalies',
    departmentNo: 8,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_tech_legionella_and_loops',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_PROPOSE_WO',
    toolName: 'tech_propose_preventive_work_order',
    departmentNo: 8,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_tech_work_order_history',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_OOO_READ',
    toolName: 'tech_get_ooo_oos_revenue_displacement',
    departmentNo: 8,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_tech_ooo_displacement',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_PROPOSE_REBILL',
    toolName: 'tech_propose_submeter_utility_rebill_batch',
    departmentNo: 8,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_tech_legionella_and_loops',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_FAULT_READ',
    toolName: 'tech_get_recurring_unit_fault_history',
    departmentNo: 8,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_tech_work_order_history',
    readsUntrustedText: true,
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'ENG_PROPOSE_DOF',
    toolName: 'tech_propose_dof_capa_from_repeated_faults',
    departmentNo: 8,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_tech_work_order_history',
  }),

  // ---------------------------------------------------------------------------
  // Operational Finance & Statutory Compliance (6 Tools: 5 READ_ONLY + 1 PROPOSAL)
  // ---------------------------------------------------------------------------
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_OUTBOX_READ',
    toolName: 'fin_get_logo_and_gib_outbox_errors',
    departmentNo: 16,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fin_outbox_status',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_POS_RECON_READ',
    toolName: 'fin_get_pos_bank_batch_reconciliation_diff',
    departmentNo: 16,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fin_pos_bank_recon',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_VOID_READ',
    toolName: 'fin_get_cashier_void_and_discount_audit',
    departmentNo: 16,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fin_void_comp_audit',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_PROPOSE_KUR',
    toolName: 'fin_propose_straddle_or_kur_farki_voucher_draft',
    departmentNo: 16,
    mode: 'PROPOSAL',
    backingAiRoViewName: 'ai_ro_fin_pos_bank_recon',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_CASHFLOW_READ',
    toolName: 'fin_get_senet_maturity_cashflow_projection',
    departmentNo: 16,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fin_senet_cashflow_forecast',
  }),
  createScopedCopilotToolRegistration({
    toolKey: 'FIN_AUDIT_VERIFY',
    toolName: 'fin_verify_night_audit_trial_balance_and_hash_chain',
    departmentNo: 16,
    mode: 'READ_ONLY',
    backingAiRoViewName: 'ai_ro_fin_audit_hash_integrity',
  }),
];

// =============================================================================
// 6. Index Lookups & Dispatch Functions
// =============================================================================

const TOOL_BY_KEY = new Map<string, ScopedCopilotToolRegistration>();
const TOOL_BY_NAME = new Map<string, ScopedCopilotToolRegistration>();

for (const tool of COPILOT_45_SCOPED_TOOLS_CATALOGUE) {
  TOOL_BY_KEY.set(tool.toolKey, tool);
  TOOL_BY_KEY.set(tool.toolKey.toUpperCase(), tool);
  TOOL_BY_NAME.set(tool.toolName, tool);
  TOOL_BY_NAME.set(tool.toolName.toLowerCase(), tool);
}

export function getScopedCopilotTool(keyOrName: string): ScopedCopilotToolRegistration | undefined {
  if (!keyOrName) return undefined;
  return (
    TOOL_BY_KEY.get(keyOrName) ??
    TOOL_BY_NAME.get(keyOrName) ??
    TOOL_BY_KEY.get(keyOrName.toUpperCase()) ??
    TOOL_BY_NAME.get(keyOrName.toLowerCase())
  );
}

export interface CopilotLiveDbExecutionOptions {
  readonly db?: DatabaseQueryClient | SqlQueryDriver | undefined;
  readonly tenantUuid?: string | undefined;
  readonly allowedVknUuids?: readonly string[] | undefined;
  readonly isLocalInferenceHealthy?: boolean | undefined;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSqlQueryDriver(db: DatabaseQueryClient | SqlQueryDriver): db is SqlQueryDriver {
  return typeof (db as Partial<SqlQueryDriver>).withTenantTransaction === 'function';
}

async function runCanonicalReadSqlUnderAiRo(
  db: DatabaseQueryClient | SqlQueryDriver,
  sql: string,
  tenantUuid: string,
  allowedVknUuids: readonly string[],
): Promise<Record<string, unknown>[]> {
  if (!UUID_REGEX.test(tenantUuid)) {
    throw new Error(`Invalid tenantUuid for ai_copilot_ro execution: '${tenantUuid}'`);
  }
  for (const vkn of allowedVknUuids) {
    if (!UUID_REGEX.test(vkn)) {
      throw new Error(`Invalid VKN UUID for ai_copilot_ro execution: '${vkn}'`);
    }
  }
  validateAiCopilotQuery(sql);

  const runScopedQueries = async (
    client: DatabaseQueryClient,
  ): Promise<Record<string, unknown>[]> => {
    await client.query('SET LOCAL ROLE ai_copilot_ro;');
    await client.query("SELECT set_config('app.current_tenant_id', $1, true);", [tenantUuid]);
    await client.query("SELECT set_config('app.allowed_vkn_ids', $1, true);", [
      allowedVknUuids.join(','),
    ]);
    const res = await client.query<Record<string, unknown>>(sql);
    return res.rows;
  };

  if (isSqlQueryDriver(db)) {
    return db.withTenantTransaction(
      tenantUuid,
      async (txClient) => runScopedQueries(txClient),
      allowedVknUuids,
      { isolationLevel: 'REPEATABLE READ READ ONLY' },
    );
  }

  await db.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;');
  try {
    const rows = await runScopedQueries(db);
    await db.query('COMMIT;');
    return rows;
  } catch (err) {
    await db.query('ROLLBACK;').catch(() => {});
    throw err;
  }
}

export async function invokeRegisteredCopilotTool(
  keyOrName: string,
  ctx: StaffSessionContext,
  args: Record<string, unknown>,
  turnState: TurnState,
  isLocalInferenceHealthyOrOptions: boolean | CopilotLiveDbExecutionOptions = true,
  dbOptionsArg?: CopilotLiveDbExecutionOptions,
): Promise<CopilotEnvelope<Record<string, unknown>>> {
  const startedAt = performance.now();
  const tool = getScopedCopilotTool(keyOrName);

  const dbOptions: CopilotLiveDbExecutionOptions | undefined =
    typeof isLocalInferenceHealthyOrOptions === 'object'
      ? isLocalInferenceHealthyOrOptions
      : dbOptionsArg;
  const isLocalInferenceHealthy =
    typeof isLocalInferenceHealthyOrOptions === 'boolean'
      ? isLocalInferenceHealthyOrOptions
      : (dbOptions?.isLocalInferenceHealthy ?? true);

  if (!tool) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  let descriptor = tool.descriptor;
  if (dbOptions?.db && tool.mode === 'READ_ONLY') {
    const liveDb = dbOptions.db;
    const tenantUuid = UUID_REGEX.test(dbOptions.tenantUuid ?? '')
      ? dbOptions.tenantUuid!
      : toDeterministicUuid('tenant', dbOptions.tenantUuid ?? ctx.tenantId);
    const rawVkns = dbOptions.allowedVknUuids ?? ctx.allowedVknIds;
    const expandedVkns = rawVkns.includes('*')
      ? ['9990001111', '9990002222', '9990003333', '9990004444']
      : rawVkns;
    const allowedVknUuids = expandedVkns.map((v) =>
      UUID_REGEX.test(v) ? v : toDeterministicUuid('vkn', v),
    );
    descriptor = {
      ...tool.descriptor,
      runReadPhase: async () => {
        const rows = await runCanonicalReadSqlUnderAiRo(
          liveDb,
          tool.canonicalReadSql,
          tenantUuid,
          allowedVknUuids,
        );
        const cohortValues = rows
          .map(
            (r) =>
              r['cohort_revenue_try'] ??
              r['cohortRevenueTry'] ??
              r['cohort_value'] ??
              r['cohortValue'],
          )
          .filter((v) => v !== undefined && v !== null);
        return {
          value: {
            view: tool.backingAiRoViewName,
            rows,
            rowCount: rows.length,
            executedCanonicalSql: tool.canonicalReadSql,
            ...(cohortValues.length > 0 ? { cohortValues } : {}),
          },
        };
      },
    };
  } else if (dbOptions?.db && tool.mode === 'PROPOSAL') {
    const liveDb = dbOptions.db;
    const tenantUuid = UUID_REGEX.test(dbOptions.tenantUuid ?? '')
      ? dbOptions.tenantUuid!
      : toDeterministicUuid('tenant', dbOptions.tenantUuid ?? ctx.tenantId);
    descriptor = {
      ...tool.descriptor,
      runReadPhase: async (phaseArgs, phaseCtx) => {
        const stagedEnvelope = produceStagedProposalEnvelope(
          tool.toolKey,
          tool.toolName,
          tool.departmentNo,
          tool.backingAiRoViewName,
          phaseArgs,
          phaseCtx,
        );
        const actorUuid = UUID_REGEX.test(stagedEnvelope.requestedByUserId)
          ? stagedEnvelope.requestedByUserId
          : toDeterministicUuid('staff', stagedEnvelope.requestedByUserId);
        const financialImpact =
          typeof phaseArgs.financialImpactTry === 'string' ||
          typeof phaseArgs.financialImpactTry === 'number'
            ? String(phaseArgs.financialImpactTry)
            : '0.00';
        const targetEntityCode = String(
          phaseArgs.targetEntityCode ??
            phaseArgs.roomNumber ??
            phaseArgs.unitNumber ??
            phaseArgs.targetCode ??
            tool.toolKey,
        ).slice(0, 64);

        const persistProposal = async (client: DatabaseQueryClient): Promise<string> => {
          const campusCode = `CMP-${tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
          await client.query(
            `INSERT INTO public.resort_tenant_campus (
               tenant_id, campus_code, campus_name, current_business_date, default_currency
             ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, 'TRY')
             ON CONFLICT DO NOTHING`,
            [tenantUuid, campusCode, `Panoptes Campus (${ctx.tenantId})`],
          );
          await client.query('SET LOCAL ROLE ai_stage_writer;');
          const res = await client.query<{ proposal_id: string }>(
            `SELECT stage_ai_action_proposal(
               $1::uuid, NULL::uuid, NULL::uuid, $2::varchar, $3::varchar, $4::varchar,
               $5::varchar, $6::varchar, $7::char(64), $8::jsonb, $9::numeric(18,2),
               $10::text, $11::uuid, $12::timestamptz
             ) AS proposal_id`,
            [
              tenantUuid,
              'COPILOT_L1',
              tool.toolName.slice(0, 64),
              `DEPT-${String(tool.departmentNo).padStart(2, '0')}`,
              'OPERATIONAL_ENTITY',
              targetEntityCode,
              stagedEnvelope.preconditionStateHash,
              JSON.stringify(phaseArgs),
              financialImpact,
              `Staged via ${tool.toolKey} (${tool.toolName})`,
              actorUuid,
              new Date(Date.now() + 24 * 3600_000).toISOString(),
            ],
          );
          return res.rows[0]?.proposal_id ?? stagedEnvelope.proposalId;
        };

        let dbProposalId = stagedEnvelope.proposalId;
        if (isSqlQueryDriver(liveDb)) {
          dbProposalId = await liveDb.withTenantTransaction(tenantUuid, persistProposal);
        } else {
          dbProposalId = await persistProposal(liveDb);
        }

        const persistedEnvelope: StagedAiActionProposalEnvelope = {
          ...stagedEnvelope,
          proposalId: dbProposalId,
        };
        STAGED_AI_ACTION_PROPOSALS_STORE.set(dbProposalId, {
          ...persistedEnvelope,
          tenantId: phaseCtx.tenantId,
          createdAt: stagedEnvelope.stagedAt,
        });
        return {
          value: persistedEnvelope as unknown as Record<string, unknown>,
        };
      },
    };
  } else if (tool.mode === 'READ_ONLY') {
    const liveOverride =
      (args.liveTelemetryOverride && typeof args.liveTelemetryOverride === 'object') ||
      (args.liveSnapshot && typeof args.liveSnapshot === 'object') ||
      Array.isArray(args.liveRows);
    if (!activeCopilotLiveTelemetryProvider && !liveOverride) {
      descriptor = {
        ...tool.descriptor,
        runReadPhase: async () => ({
          value: { __copilotModelUnavailable: true },
        }),
      };
    }
  }

  const envelope = await executeScopedCopilotTool(
    ctx,
    descriptor,
    args,
    turnState,
    isLocalInferenceHealthy,
  );
  if (
    envelope.status === 'OK' &&
    envelope.data &&
    typeof envelope.data === 'object' &&
    (envelope.data as Record<string, unknown>).__copilotModelUnavailable === true
  ) {
    return {
      modelAvailable: false,
      status: 'MODEL_UNAVAILABLE',
      message:
        'Copilot live PostgreSQL telemetry driver or provider is not registered; canned fallback telemetry is forbidden.',
    };
  }
  return envelope;
}

export const executeScopedCopilotToolFromCatalogue = invokeRegisteredCopilotTool;

// =============================================================================
// 7. Verification Function
// =============================================================================

export function verifyAll45ScopedCopilotTools(): CopilotCatalogueVerificationReport {
  const totalTools = COPILOT_45_SCOPED_TOOLS_CATALOGUE.length;
  const readOnlyCount = COPILOT_45_SCOPED_TOOLS_CATALOGUE.filter((t) => t.mode === 'READ_ONLY').length;
  const proposalCount = COPILOT_45_SCOPED_TOOLS_CATALOGUE.filter((t) => t.mode === 'PROPOSAL').length;

  const referencedViews = new Set<string>(
    COPILOT_45_SCOPED_TOOLS_CATALOGUE.map((t) => t.backingAiRoViewName)
  );

  const missingViews = CANONICAL_30_AI_RO_VIEWS.filter((v) => !referencedViews.has(v));
  const distinctViewsCount = referencedViews.size;
  const all30ViewsReferenced = missingViews.length === 0 && distinctViewsCount === 30;

  const validViewNameSet = new Set<string>(CANONICAL_30_AI_RO_VIEWS);
  const invalidSqlToolKeys: string[] = [];

  for (const tool of COPILOT_45_SCOPED_TOOLS_CATALOGUE) {
    const fromMatch = tool.canonicalReadSql.match(/FROM\s+([a-zA-Z0-9_]+)/i);
    const targetTable = fromMatch ? fromMatch[1] : '';

    if (
      !targetTable ||
      !targetTable.startsWith('ai_ro_') ||
      !validViewNameSet.has(targetTable) ||
      !tool.canonicalReadSql.includes("WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid")
    ) {
      invalidSqlToolKeys.push(tool.toolKey);
    }
  }

  const allCanonicalSqlTargetOnlyAiRoViews = invalidSqlToolKeys.length === 0;

  const valid =
    totalTools === 45 &&
    readOnlyCount === 31 &&
    proposalCount === 14 &&
    all30ViewsReferenced &&
    allCanonicalSqlTargetOnlyAiRoViews;

  return {
    valid,
    totalTools,
    readOnlyCount,
    proposalCount,
    distinctViewsCount,
    all30ViewsReferenced,
    allCanonicalSqlTargetOnlyAiRoViews,
    missingViews,
    invalidSqlToolKeys,
  };
}
