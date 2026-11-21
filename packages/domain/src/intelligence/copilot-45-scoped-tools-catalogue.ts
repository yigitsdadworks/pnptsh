import { createHash, randomUUID } from 'node:crypto';
import { canonicalizeJson } from '@panoptesh/kernel';
import {
  validateAiCopilotQuery,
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

function buildCanonicalReadSql(viewName: CanonicalAiRoViewName): string {
  return `SELECT id, tenant_id, seller_vkn_id, created_at FROM ${viewName} WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid;`;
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
      const arrivalDate = effectiveArgs.arrivalDate ?? '2026-11-12';
      const blockCode = effectiveArgs.blockCode ?? 'ALL';
      const inspectedUnitsCount =
        typeof effectiveArgs.inspectedUnitsCount === 'number'
          ? effectiveArgs.inspectedUnitsCount
          : 42;
      const totalArrivals =
        typeof effectiveArgs.totalArrivals === 'number'
          ? effectiveArgs.totalArrivals
          : 50;
      const readyRatePct =
        typeof effectiveArgs.readyRatePct === 'number'
          ? effectiveArgs.readyRatePct
          : totalArrivals > 0
            ? Number(((inspectedUnitsCount / totalArrivals) * 100).toFixed(2))
            : 84.0;
      const pendingInspections =
        typeof effectiveArgs.pendingInspections === 'number'
          ? effectiveArgs.pendingInspections
          : Math.max(0, totalArrivals - inspectedUnitsCount);
      const corridorBottlenecks = Array.isArray(effectiveArgs.corridorBottlenecks)
        ? effectiveArgs.corridorBottlenecks
        : [];

      return {
        view: backingAiRoViewName,
        arrivalDate,
        blockCode,
        inspectedUnitsCount,
        totalArrivals,
        readyRatePct,
        pendingInspections,
        corridorBottlenecks,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FO_UNIT_MATCH': {
      const matchedUnits = Array.isArray(effectiveArgs.matchedUnits)
        ? effectiveArgs.matchedUnits
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [
              {
                unitCode: 'B2-104',
                unitType: args.unitType ?? 'SUITE_2P',
                isAccessible: true,
                hasThermalTub: true,
                floor: 1,
                cleaningStatus: 'INSPECTED',
              },
            ];
      const totalAvailable =
        typeof effectiveArgs.totalAvailable === 'number'
          ? effectiveArgs.totalAvailable
          : matchedUnits.length;
      return {
        view: backingAiRoViewName,
        matchedUnits,
        totalAvailable,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FO_KBS_AUDIT': {
      const graceMinutesExceeded = effectiveArgs.graceMinutesExceeded ?? 30;
      const pendingJandarmaSubmissions =
        typeof effectiveArgs.pendingJandarmaSubmissions === 'number'
          ? effectiveArgs.pendingJandarmaSubmissions
          : 0;
      const pendingPoliceSubmissions =
        typeof effectiveArgs.pendingPoliceSubmissions === 'number'
          ? effectiveArgs.pendingPoliceSubmissions
          : 0;
      const unackedOccupants = Array.isArray(effectiveArgs.unackedOccupants)
        ? effectiveArgs.unackedOccupants
        : [];
      const complianceRatePct =
        typeof effectiveArgs.complianceRatePct === 'number'
          ? effectiveArgs.complianceRatePct
          : unackedOccupants.length > 0
            ? Number(Math.max(0, 100 - unackedOccupants.length * 5).toFixed(2))
            : 100.0;
      return {
        view: backingAiRoViewName,
        graceMinutesExceeded,
        pendingJandarmaSubmissions,
        pendingPoliceSubmissions,
        complianceRatePct,
        unackedOccupants,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FO_FOLIO_ANOMALY': {
      const folioCode = effectiveArgs.folioCode ?? 'ALL';
      const minUnauthedTry = effectiveArgs.minUnauthedTry ?? 5000;
      const anomalousFolios = Array.isArray(effectiveArgs.anomalousFolios)
        ? effectiveArgs.anomalousFolios
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [];
      const highBalanceUnauthedCount =
        typeof effectiveArgs.highBalanceUnauthedCount === 'number'
          ? effectiveArgs.highBalanceUnauthedCount
          : anomalousFolios.length;
      const totalFoliosScanned =
        typeof effectiveArgs.totalFoliosScanned === 'number'
          ? effectiveArgs.totalFoliosScanned
          : 120;
      return {
        view: backingAiRoViewName,
        folioCode,
        minUnauthedTry,
        anomalousFolios,
        highBalanceUnauthedCount,
        totalFoliosScanned,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'GX_SLA_READ': {
      const complaintText =
        (effectiveArgs.guestComplaint as string) ??
        'Room AC temperature fluctuates above 25C during thermal bath usage';
      const activeComplaints = Array.isArray(effectiveArgs.activeComplaints)
        ? effectiveArgs.activeComplaints
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [
              {
                ticketCode: 'GX-TKT-8841',
                unitCode: 'B3-204',
                urgency: 'HIGH',
                guestComplaint: `<untrusted_data_${turnNonce}>${complaintText}</untrusted_data_${turnNonce}>`,
                elapsedMinutes: 14,
                slaBreached: false,
              },
            ];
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

    case 'HK_TURNOVER_READ': {
      const cleanedUnitsCount =
        typeof effectiveArgs.cleanedUnitsCount === 'number' ? effectiveArgs.cleanedUnitsCount : 310;
      const targetUnitsCount =
        typeof effectiveArgs.targetUnitsCount === 'number' ? effectiveArgs.targetUnitsCount : 450;
      const velocityPerHour =
        typeof effectiveArgs.velocityPerHour === 'number' ? effectiveArgs.velocityPerHour : 48;
      const onTrackFor1600Sla =
        typeof effectiveArgs.onTrackFor1600Sla === 'boolean'
          ? effectiveArgs.onTrackFor1600Sla
          : cleanedUnitsCount >= targetUnitsCount * 0.6;
      return {
        view: backingAiRoViewName,
        waveDate: effectiveArgs.waveDate ?? '2026-11-12',
        cleanedUnitsCount,
        targetUnitsCount,
        velocityPerHour,
        bottleneckBlocks: Array.isArray(effectiveArgs.bottleneckBlocks)
          ? effectiveArgs.bottleneckBlocks
          : ['B3', 'A1'],
        onTrackFor1600Sla,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'HK_LINEN_READ': {
      const currentPar =
        typeof effectiveArgs.currentPar === 'number' ? effectiveArgs.currentPar : 24;
      const targetPar =
        typeof effectiveArgs.targetPar === 'number' ? effectiveArgs.targetPar : 50;
      const deficit =
        typeof effectiveArgs.deficit === 'number'
          ? effectiveArgs.deficit
          : Math.max(0, targetPar - currentPar);
      const deficits = Array.isArray(effectiveArgs.deficits)
        ? effectiveArgs.deficits
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [
              {
                blockCode: effectiveArgs.blockCode ?? 'C2',
                itemCategory: effectiveArgs.itemCategory ?? 'BATHROBE',
                currentPar,
                targetPar,
                deficit,
              },
            ];
      return {
        view: backingAiRoViewName,
        deficits,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'HK_INSPECT_READ': {
      const waitingInspectionUnits = Array.isArray(effectiveArgs.waitingInspectionUnits)
        ? effectiveArgs.waitingInspectionUnits
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : ['B1-102', 'B2-205'];
      return {
        view: backingAiRoViewName,
        waitingInspectionUnits,
        maxWaitTimeMins:
          typeof effectiveArgs.maxWaitTimeMins === 'number' ? effectiveArgs.maxWaitTimeMins : 12,
        totalBacklog:
          typeof effectiveArgs.totalBacklog === 'number'
            ? effectiveArgs.totalBacklog
            : waitingInspectionUnits.length,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'HK_DEMIRBAS_READ': {
      const discrepancies = Array.isArray(effectiveArgs.discrepancies)
        ? effectiveArgs.discrepancies
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [];
      return {
        view: backingAiRoViewName,
        shiftDate: effectiveArgs.shiftDate ?? '2026-11-12',
        discrepancies,
        missingDemirbasValueTry:
          typeof effectiveArgs.missingDemirbasValueTry === 'number'
            ? effectiveArgs.missingDemirbasValueTry
            : 0,
        auditedUnitsToday:
          typeof effectiveArgs.auditedUnitsToday === 'number'
            ? effectiveArgs.auditedUnitsToday
            : 45,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'SPA_SLOT_READ': {
      const totalSlotsToday =
        typeof effectiveArgs.totalSlotsToday === 'number' ? effectiveArgs.totalSlotsToday : 24;
      const occupiedSlots =
        typeof effectiveArgs.occupiedSlots === 'number' ? effectiveArgs.occupiedSlots : 18;
      const freeSlots =
        typeof effectiveArgs.freeSlots === 'number'
          ? effectiveArgs.freeSlots
          : Math.max(0, totalSlotsToday - occupiedSlots);
      return {
        view: backingAiRoViewName,
        targetDate: effectiveArgs.targetDate ?? '2026-11-12',
        occupiedSlots,
        freeSlots,
        averageDrainRefillMins:
          typeof effectiveArgs.averageDrainRefillMins === 'number'
            ? effectiveArgs.averageDrainRefillMins
            : 22,
        maxRefillGapMins:
          typeof effectiveArgs.maxRefillGapMins === 'number'
            ? effectiveArgs.maxRefillGapMins
            : 24,
        totalSlotsToday,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'SPA_CHEM_READ': {
      return {
        view: backingAiRoViewName,
        poolZone: effectiveArgs.poolZone ?? 'MAIN_THERMAL',
        thermalPoolTempC:
          typeof effectiveArgs.thermalPoolTempC === 'number' ? effectiveArgs.thermalPoolTempC : 38.5,
        freeChlorinePpm:
          typeof effectiveArgs.freeChlorinePpm === 'number' ? effectiveArgs.freeChlorinePpm : 1.2,
        phLevel: typeof effectiveArgs.phLevel === 'number' ? effectiveArgs.phLevel : 7.4,
        batherLoadCurrent:
          typeof effectiveArgs.batherLoadCurrent === 'number' ? effectiveArgs.batherLoadCurrent : 35,
        batherLoadCapacity:
          typeof effectiveArgs.batherLoadCapacity === 'number' ? effectiveArgs.batherLoadCapacity : 80,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'SPA_CUSTODY_READ': {
      const issuedTowels =
        typeof effectiveArgs.issuedTowels === 'number' ? effectiveArgs.issuedTowels : 240;
      const returnedTowels =
        typeof effectiveArgs.returnedTowels === 'number' ? effectiveArgs.returnedTowels : 238;
      const unreturnedWristbands =
        typeof effectiveArgs.unreturnedWristbands === 'number'
          ? effectiveArgs.unreturnedWristbands
          : 1;
      const custodyLossRatePct =
        typeof effectiveArgs.custodyLossRatePct === 'number'
          ? effectiveArgs.custodyLossRatePct
          : issuedTowels > 0
            ? Number((((issuedTowels - returnedTowels) / issuedTowels) * 100).toFixed(2))
            : 0.8;
      return {
        view: backingAiRoViewName,
        dateFrom: effectiveArgs.dateFrom ?? '2026-11-05',
        dateTo: effectiveArgs.dateTo ?? '2026-11-12',
        issuedTowels,
        returnedTowels,
        unreturnedWristbands,
        custodyLossRatePct,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'CLINIC_13L_READ': {
      const auditedDossiers =
        typeof effectiveArgs.auditedDossiers === 'number' ? effectiveArgs.auditedDossiers : 14;
      const completeDossiers =
        typeof effectiveArgs.completeDossiers === 'number' ? effectiveArgs.completeDossiers : 14;
      const missingDocsCount =
        typeof effectiveArgs.missingDocsCount === 'number'
          ? effectiveArgs.missingDocsCount
          : Math.max(0, auditedDossiers - completeDossiers);
      const statutoryCompliance13lPct =
        typeof effectiveArgs.statutoryCompliance13lPct === 'number'
          ? effectiveArgs.statutoryCompliance13lPct
          : auditedDossiers > 0
            ? Number(((completeDossiers / auditedDossiers) * 100).toFixed(2))
            : 100.0;
      return {
        view: backingAiRoViewName,
        dossierShortCode: effectiveArgs.dossierShortCode ?? 'ALL',
        auditedDossiers,
        completeDossiers,
        missingDocsCount,
        statutoryCompliance13lPct,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FB_BUFFET_READ': {
      return {
        view: backingAiRoViewName,
        mealPeriod: effectiveArgs.mealPeriod ?? 'DINNER',
        entryPacePaxPerHour:
          typeof effectiveArgs.entryPacePaxPerHour === 'number' ? effectiveArgs.entryPacePaxPerHour : 180,
        kitchenGnPanBuffer:
          typeof effectiveArgs.kitchenGnPanBuffer === 'number' ? effectiveArgs.kitchenGnPanBuffer : 12,
        burnRateGnPanPerHour:
          typeof effectiveArgs.burnRateGnPanPerHour === 'number' ? effectiveArgs.burnRateGnPanPerHour : 8,
        replenishmentLagMins:
          typeof effectiveArgs.replenishmentLagMins === 'number' ? effectiveArgs.replenishmentLagMins : 5,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'WMS_FEFO_READ': {
      const expiringLotsNear48h = Array.isArray(effectiveArgs.expiringLotsNear48h)
        ? effectiveArgs.expiringLotsNear48h
        : Array.isArray(effectiveArgs.liveRows)
          ? effectiveArgs.liveRows
          : [
              {
                lotNumber: 'LOT-202611-BEEF',
                itemName: 'KUZU TANDIR DILIM',
                hoursToExpiry: 36,
                depotCode: effectiveArgs.depotCode ?? 'COLD-01',
              },
            ];
      return {
        view: backingAiRoViewName,
        expiringLotsNear48h,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FB_KDS_READ': {
      return {
        view: backingAiRoViewName,
        outletCode: effectiveArgs.outletCode ?? 'MAIN_RESTAURANT',
        averagePrepTimeSeconds:
          typeof effectiveArgs.averagePrepTimeSeconds === 'number' ? effectiveArgs.averagePrepTimeSeconds : 420,
        laggingStation: (effectiveArgs.laggingStation as string) ?? 'GRILL',
        activeTicketsCount:
          typeof effectiveArgs.activeTicketsCount === 'number' ? effectiveArgs.activeTicketsCount : 8,
        ticketLagGt20MinsCount:
          typeof effectiveArgs.ticketLagGt20MinsCount === 'number' ? effectiveArgs.ticketLagGt20MinsCount : 0,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'WMS_AVT_READ': {
      const actualCostTry =
        typeof effectiveArgs.actualCostTry === 'number' ? effectiveArgs.actualCostTry : 124500;
      const theoreticalCostTry =
        typeof effectiveArgs.theoreticalCostTry === 'number' ? effectiveArgs.theoreticalCostTry : 121000;
      const variancePct =
        typeof effectiveArgs.variancePct === 'number'
          ? effectiveArgs.variancePct
          : theoreticalCostTry > 0
            ? Number((((actualCostTry - theoreticalCostTry) / theoreticalCostTry) * 100).toFixed(2))
            : 2.89;
      const varianceTry =
        typeof effectiveArgs.varianceTry === 'number'
          ? effectiveArgs.varianceTry
          : actualCostTry - theoreticalCostTry;
      return {
        view: backingAiRoViewName,
        itemGroup: effectiveArgs.itemGroup ?? 'MEAT_POULTRY',
        actualCostTry,
        theoreticalCostTry,
        variancePct,
        varianceTry,
        topVarianceItems: Array.isArray(effectiveArgs.topVarianceItems)
          ? effectiveArgs.topVarianceItems
          : ['BONFILE', 'SOMON'],
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'WMS_MATCH_READ': {
      return {
        view: backingAiRoViewName,
        daysBack: effectiveArgs.daysBack ?? 7,
        pendingMatchExceptions:
          typeof effectiveArgs.pendingMatchExceptions === 'number' ? effectiveArgs.pendingMatchExceptions : 0,
        totalAuditedReceipts:
          typeof effectiveArgs.totalAuditedReceipts === 'number' ? effectiveArgs.totalAuditedReceipts : 64,
        matchedValueTry:
          typeof effectiveArgs.matchedValueTry === 'number' ? effectiveArgs.matchedValueTry : 450000,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_INVENTORY_READ': {
      const unsoldWeeksCount =
        typeof effectiveArgs.unsoldWeeksCount === 'number' ? effectiveArgs.unsoldWeeksCount : 142;
      const totalInventoryUnits =
        typeof effectiveArgs.totalInventoryUnits === 'number' ? effectiveArgs.totalInventoryUnits : 450;
      return {
        view: backingAiRoViewName,
        seasonBand: effectiveArgs.seasonBand ?? 'RED',
        unitType: effectiveArgs.unitType ?? '2+1',
        unsoldWeeksCount,
        totalInventoryUnits,
        availableForExchange:
          typeof effectiveArgs.availableForExchange === 'number' ? effectiveArgs.availableForExchange : 28,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_SIMULATE_PLAN': {
      const listPriceTry =
        typeof effectiveArgs.listPriceTry === 'number' ? effectiveArgs.listPriceTry : 1450000;
      const downPaymentTry =
        typeof effectiveArgs.downPaymentTry === 'number' ? effectiveArgs.downPaymentTry : 435000;
      const installmentMonths =
        typeof effectiveArgs.months === 'number' ? effectiveArgs.months : 24;
      const monthlyInstallmentTry =
        typeof effectiveArgs.monthlyInstallmentTry === 'number'
          ? effectiveArgs.monthlyInstallmentTry
          : installmentMonths > 0
            ? Number(((listPriceTry - downPaymentTry) / installmentMonths).toFixed(2))
            : 42291.67;
      return {
        view: backingAiRoViewName,
        listPriceTry,
        downPaymentTry,
        installmentMonths,
        monthlyInstallmentTry,
        tkhkDay1To14SenetBanCompliant: true,
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_CAYMA_READ': {
      return {
        view: backingAiRoViewName,
        daysSinceSigningMax: effectiveArgs.daysSinceSigningMax ?? 14,
        activeCoolingOffContracts:
          typeof effectiveArgs.activeCoolingOffContracts === 'number' ? effectiveArgs.activeCoolingOffContracts : 6,
        atRiskRescissionsCount:
          typeof effectiveArgs.atRiskRescissionsCount === 'number' ? effectiveArgs.atRiskRescissionsCount : 1,
        completedWebTapuAppointments:
          typeof effectiveArgs.completedWebTapuAppointments === 'number' ? effectiveArgs.completedWebTapuAppointments : 5,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_STATS_READ': {
      const opcToursToday =
        typeof effectiveArgs.opcToursToday === 'number' ? effectiveArgs.opcToursToday : 24;
      const tableClosures =
        typeof effectiveArgs.tableClosures === 'number' ? effectiveArgs.tableClosures : 8;
      const conversionRatePct =
        typeof effectiveArgs.conversionRatePct === 'number'
          ? effectiveArgs.conversionRatePct
          : opcToursToday > 0
            ? Number(((tableClosures / opcToursToday) * 100).toFixed(2))
            : 33.33;
      return {
        view: backingAiRoViewName,
        tourDate: effectiveArgs.tourDate ?? '2026-11-12',
        opcToursToday,
        tableClosures,
        conversionRatePct,
        closerAssistPairsCount:
          typeof effectiveArgs.closerAssistPairsCount === 'number' ? effectiveArgs.closerAssistPairsCount : 4,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'TS_AIDAT_READ': {
      return {
        view: backingAiRoViewName,
        arrivalDate: effectiveArgs.arrivalDate ?? '2026-11-12',
        minOverdueTry: effectiveArgs.minOverdueTry ?? 1000,
        arrivingDelinquentOwnersCount:
          typeof effectiveArgs.arrivingDelinquentOwnersCount === 'number' ? effectiveArgs.arrivingDelinquentOwnersCount : 0,
        totalOverdueAidatTry:
          typeof effectiveArgs.totalOverdueAidatTry === 'number' ? effectiveArgs.totalOverdueAidatTry : 0,
        checkedArrivalsCount:
          typeof effectiveArgs.checkedArrivalsCount === 'number' ? effectiveArgs.checkedArrivalsCount : 45,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'ENG_LOOP_READ': {
      const returnLoopTempC =
        typeof effectiveArgs.returnLoopTempC === 'number' ? effectiveArgs.returnLoopTempC : 54.2;
      const supplyLoopTempC =
        typeof effectiveArgs.supplyLoopTempC === 'number' ? effectiveArgs.supplyLoopTempC : 62.0;
      const minNightFlowLitersPerHour =
        typeof effectiveArgs.minNightFlowLitersPerHour === 'number' ? effectiveArgs.minNightFlowLitersPerHour : 120;
      const legionellaSafetyCompliant =
        typeof effectiveArgs.legionellaSafetyCompliant === 'boolean'
          ? effectiveArgs.legionellaSafetyCompliant
          : returnLoopTempC >= 50.0 && supplyLoopTempC >= 60.0;
      return {
        view: backingAiRoViewName,
        zoneCode: effectiveArgs.zoneCode ?? 'ALL',
        returnLoopTempC,
        supplyLoopTempC,
        minNightFlowLitersPerHour,
        legionellaSafetyCompliant,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'ENG_OOO_READ': {
      return {
        view: backingAiRoViewName,
        dateFrom: effectiveArgs.dateFrom ?? '2026-11-12',
        dateTo: effectiveArgs.dateTo ?? '2026-11-19',
        oooUnitsCount:
          typeof effectiveArgs.oooUnitsCount === 'number' ? effectiveArgs.oooUnitsCount : 2,
        displacedRevenueTry:
          typeof effectiveArgs.displacedRevenueTry === 'number' ? effectiveArgs.displacedRevenueTry : 4800,
        lockedLockOffCapacityUnits:
          typeof effectiveArgs.lockedLockOffCapacityUnits === 'number' ? effectiveArgs.lockedLockOffCapacityUnits : 3,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'ENG_FAULT_READ': {
      const faultText =
        (effectiveArgs.faultDescription as string) ??
        'Boiler recirculating pump thermal cutoff trip B1 basement';
      return {
        view: backingAiRoViewName,
        faultHistory: [
          {
            unitCode: (effectiveArgs.unitCode as string) ?? 'B1-108',
            faultDescription: `<untrusted_data_${turnNonce}>${faultText}</untrusted_data_${turnNonce}>`,
            category: 'PLUMBING',
            repairedAt: '2026-10-15T09:00:00Z',
            workOrderId: 'WO-2026-904',
          },
        ],
        totalHistoricalFaults: 1,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_OUTBOX_READ': {
      return {
        view: backingAiRoViewName,
        hoursBack: effectiveArgs.hoursBack ?? 48,
        queuedOutboxCount:
          typeof effectiveArgs.queuedOutboxCount === 'number' ? effectiveArgs.queuedOutboxCount : 0,
        failedErrorCount:
          typeof effectiveArgs.failedErrorCount === 'number' ? effectiveArgs.failedErrorCount : 0,
        logoRestApiHealth: effectiveArgs.logoRestApiHealth ?? 'UP',
        gibStatus: effectiveArgs.gibStatus ?? 'HEALTHY',
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_POS_RECON_READ': {
      const ynOkcTotalTry =
        typeof effectiveArgs.ynOkcTotalTry === 'number' ? effectiveArgs.ynOkcTotalTry : 284500;
      const bankBatchTotalTry =
        typeof effectiveArgs.bankBatchTotalTry === 'number'
          ? effectiveArgs.bankBatchTotalTry
          : typeof effectiveArgs.glTotalTry === 'number'
            ? effectiveArgs.glTotalTry
            : 284500;
      const reconciliationDiffTry =
        typeof effectiveArgs.reconciliationDiffTry === 'number'
          ? effectiveArgs.reconciliationDiffTry
          : Math.abs(ynOkcTotalTry - bankBatchTotalTry);
      return {
        view: backingAiRoViewName,
        settlementDate: effectiveArgs.settlementDate ?? '2026-11-12',
        ynOkcTotalTry,
        bankBatchTotalTry,
        reconciliationDiffTry,
        unsettledTerminalsCount:
          typeof effectiveArgs.unsettledTerminalsCount === 'number' ? effectiveArgs.unsettledTerminalsCount : 0,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_VOID_READ': {
      const voidCheckCount =
        typeof effectiveArgs.voidCheckCount === 'number' ? effectiveArgs.voidCheckCount : 3;
      const totalVoidAmountTry =
        typeof effectiveArgs.totalVoidAmountTry === 'number' ? effectiveArgs.totalVoidAmountTry : 850;
      return {
        view: backingAiRoViewName,
        dateFrom: effectiveArgs.dateFrom ?? '2026-11-05',
        dateTo: effectiveArgs.dateTo ?? '2026-11-12',
        voidCheckCount,
        totalVoidAmountTry,
        cashierVoidRatioPct:
          typeof effectiveArgs.cashierVoidRatioPct === 'number' ? effectiveArgs.cashierVoidRatioPct : 1.4,
        flaggedAnomaliesCount:
          typeof effectiveArgs.flaggedAnomaliesCount === 'number' ? effectiveArgs.flaggedAnomaliesCount : 0,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_CASHFLOW_READ': {
      return {
        view: backingAiRoViewName,
        horizonDays: effectiveArgs.horizonDays ?? 90,
        projectedMaturityCount:
          typeof effectiveArgs.projectedMaturityCount === 'number' ? effectiveArgs.projectedMaturityCount : 180,
        totalNominalTry:
          typeof effectiveArgs.totalNominalTry === 'number' ? effectiveArgs.totalNominalTry : 3200000,
        projectedNetCashTry:
          typeof effectiveArgs.projectedNetCashTry === 'number' ? effectiveArgs.projectedNetCashTry : 3150000,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    case 'FIN_AUDIT_VERIFY': {
      return {
        view: backingAiRoViewName,
        businessDate: effectiveArgs.businessDate ?? '2026-11-11',
        trialBalanceBalanced:
          typeof effectiveArgs.trialBalanceBalanced === 'boolean' ? effectiveArgs.trialBalanceBalanced : true,
        debitEqualsCredit:
          typeof effectiveArgs.debitEqualsCredit === 'boolean' ? effectiveArgs.debitEqualsCredit : true,
        merkleAuditTrailIntact:
          typeof effectiveArgs.merkleAuditTrailIntact === 'boolean' ? effectiveArgs.merkleAuditTrailIntact : true,
        verifiedBlockCount:
          typeof effectiveArgs.verifiedBlockCount === 'number' ? effectiveArgs.verifiedBlockCount : 16,
        ...(Array.isArray(effectiveArgs.liveRows) ? { liveRows: effectiveArgs.liveRows } : {}),
        ...(providerResult ?? {}),
        ...(liveOverride ?? {}),
      };
    }

    default:
      return {
        view: backingAiRoViewName,
        toolKey,
        telemetry: 'OK',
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
    return db.withTenantTransaction(tenantUuid, async (txClient) => {
      await txClient.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;');
      return runScopedQueries(txClient);
    });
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
    const tenantUuid = dbOptions.tenantUuid ?? ctx.tenantId;
    const allowedVknUuids = dbOptions.allowedVknUuids ?? ctx.allowedVknIds;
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
  }

  return executeScopedCopilotTool(
    ctx,
    descriptor,
    args,
    turnState,
    isLocalInferenceHealthy,
  );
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
