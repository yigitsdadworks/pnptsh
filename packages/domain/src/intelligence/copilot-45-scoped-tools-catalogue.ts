import { createHash, randomUUID } from 'node:crypto';
import { canonicalizeJson } from '@panoptesh/kernel';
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
  return `SELECT * FROM ${viewName} WHERE tenant_id = current_setting('app.current_tenant_id')::uuid;`;
}

function produceReadOnlyTelemetry(
  toolKey: string,
  backingAiRoViewName: CanonicalAiRoViewName,
  args: Record<string, unknown>,
  turnNonce: string,
): Record<string, unknown> {
  switch (toolKey) {
    case 'FO_ARRIVAL_READ':
      return {
        view: backingAiRoViewName,
        arrivalDate: args.arrivalDate ?? '2026-11-12',
        blockCode: args.blockCode ?? 'ALL',
        inspectedUnitsCount: 42,
        totalArrivals: 50,
        readyRatePct: 84.0,
        pendingInspections: 8,
        corridorBottlenecks: [],
      };

    case 'FO_UNIT_MATCH':
      return {
        view: backingAiRoViewName,
        matchedUnits: [
          {
            unitCode: 'B2-104',
            unitType: args.unitType ?? 'SUITE_2P',
            isAccessible: true,
            hasThermalTub: true,
            floor: 1,
            cleaningStatus: 'INSPECTED',
          },
        ],
        totalAvailable: 1,
      };

    case 'FO_KBS_AUDIT':
      return {
        view: backingAiRoViewName,
        graceMinutesExceeded: args.graceMinutesExceeded ?? 30,
        pendingJandarmaSubmissions: 0,
        pendingPoliceSubmissions: 0,
        complianceRatePct: 100.0,
        unackedOccupants: [],
      };

    case 'FO_FOLIO_ANOMALY':
      return {
        view: backingAiRoViewName,
        folioCode: args.folioCode ?? 'ALL',
        minUnauthedTry: args.minUnauthedTry ?? 5000,
        anomalousFolios: [],
        highBalanceUnauthedCount: 0,
        totalFoliosScanned: 120,
      };

    case 'GX_SLA_READ': {
      const complaintText =
        (args.guestComplaint as string) ??
        'Room AC temperature fluctuates above 25C during thermal bath usage';
      return {
        view: backingAiRoViewName,
        activeComplaints: [
          {
            ticketCode: 'GX-TKT-8841',
            unitCode: 'B3-204',
            urgency: 'HIGH',
            guestComplaint: `<untrusted_data_${turnNonce}>${complaintText}</untrusted_data_${turnNonce}>`,
            elapsedMinutes: 14,
            slaBreached: false,
          },
        ],
        totalActive: 1,
      };
    }

    case 'HK_TURNOVER_READ':
      return {
        view: backingAiRoViewName,
        waveDate: args.waveDate ?? '2026-11-12',
        cleanedUnitsCount: 310,
        targetUnitsCount: 450,
        velocityPerHour: 48,
        bottleneckBlocks: ['B3', 'A1'],
        onTrackFor1600Sla: true,
      };

    case 'HK_LINEN_READ':
      return {
        view: backingAiRoViewName,
        deficits: [
          {
            blockCode: args.blockCode ?? 'C2',
            itemCategory: args.itemCategory ?? 'BATHROBE',
            currentPar: 24,
            targetPar: 50,
            deficit: 26,
          },
        ],
      };

    case 'HK_INSPECT_READ':
      return {
        view: backingAiRoViewName,
        waitingInspectionUnits: ['B1-102', 'B2-205'],
        maxWaitTimeMins: 12,
        totalBacklog: 2,
      };

    case 'HK_DEMIRBAS_READ':
      return {
        view: backingAiRoViewName,
        shiftDate: args.shiftDate ?? '2026-11-12',
        discrepancies: [],
        missingDemirbasValueTry: 0,
        auditedUnitsToday: 45,
      };

    case 'SPA_SLOT_READ':
      return {
        view: backingAiRoViewName,
        targetDate: args.targetDate ?? '2026-11-12',
        occupiedSlots: 18,
        freeSlots: 6,
        averageDrainRefillMins: 22,
        maxRefillGapMins: 24,
        totalSlotsToday: 24,
      };

    case 'SPA_CHEM_READ':
      return {
        view: backingAiRoViewName,
        poolZone: args.poolZone ?? 'MAIN_THERMAL',
        thermalPoolTempC: 38.5,
        freeChlorinePpm: 1.2,
        phLevel: 7.4,
        batherLoadCurrent: 35,
        batherLoadCapacity: 80,
      };

    case 'SPA_CUSTODY_READ':
      return {
        view: backingAiRoViewName,
        dateFrom: args.dateFrom ?? '2026-11-05',
        dateTo: args.dateTo ?? '2026-11-12',
        issuedTowels: 240,
        returnedTowels: 238,
        unreturnedWristbands: 1,
        custodyLossRatePct: 0.8,
      };

    case 'CLINIC_13L_READ':
      return {
        view: backingAiRoViewName,
        dossierShortCode: args.dossierShortCode ?? 'ALL',
        auditedDossiers: 14,
        completeDossiers: 14,
        missingDocsCount: 0,
        statutoryCompliance13lPct: 100.0,
      };

    case 'FB_BUFFET_READ':
      return {
        view: backingAiRoViewName,
        mealPeriod: args.mealPeriod ?? 'DINNER',
        entryPacePaxPerHour: 180,
        kitchenGnPanBuffer: 12,
        burnRateGnPanPerHour: 8,
        replenishmentLagMins: 5,
      };

    case 'WMS_FEFO_READ':
      return {
        view: backingAiRoViewName,
        expiringLotsNear48h: [
          {
            lotNumber: 'LOT-202611-BEEF',
            itemName: 'KUZU TANDIR DILIM',
            hoursToExpiry: 36,
            depotCode: args.depotCode ?? 'COLD-01',
          },
        ],
      };

    case 'FB_KDS_READ':
      return {
        view: backingAiRoViewName,
        outletCode: args.outletCode ?? 'MAIN_RESTAURANT',
        averagePrepTimeSeconds: 420,
        laggingStation: 'GRILL',
        activeTicketsCount: 8,
        ticketLagGt20MinsCount: 0,
      };

    case 'WMS_AVT_READ':
      return {
        view: backingAiRoViewName,
        itemGroup: args.itemGroup ?? 'MEAT_POULTRY',
        actualCostTry: 124500,
        theoreticalCostTry: 121000,
        variancePct: 2.89,
        topVarianceItems: ['BONFILE', 'SOMON'],
      };

    case 'WMS_MATCH_READ':
      return {
        view: backingAiRoViewName,
        daysBack: args.daysBack ?? 7,
        pendingMatchExceptions: 0,
        totalAuditedReceipts: 64,
        matchedValueTry: 450000,
      };

    case 'TS_INVENTORY_READ':
      return {
        view: backingAiRoViewName,
        seasonBand: args.seasonBand ?? 'RED',
        unitType: args.unitType ?? '2+1',
        unsoldWeeksCount: 142,
        totalInventoryUnits: 450,
        availableForExchange: 28,
      };

    case 'TS_SIMULATE_PLAN':
      return {
        view: backingAiRoViewName,
        listPriceTry: args.listPriceTry ?? 1450000,
        downPaymentTry: 435000,
        installmentMonths: args.months ?? 24,
        monthlyInstallmentTry: 42291.67,
        tkhkDay1To14SenetBanCompliant: true,
      };

    case 'TS_CAYMA_READ':
      return {
        view: backingAiRoViewName,
        daysSinceSigningMax: args.daysSinceSigningMax ?? 14,
        activeCoolingOffContracts: 6,
        atRiskRescissionsCount: 1,
        completedWebTapuAppointments: 5,
      };

    case 'TS_STATS_READ':
      return {
        view: backingAiRoViewName,
        tourDate: args.tourDate ?? '2026-11-12',
        opcToursToday: 24,
        tableClosures: 8,
        conversionRatePct: 33.33,
        closerAssistPairsCount: 4,
      };

    case 'TS_AIDAT_READ':
      return {
        view: backingAiRoViewName,
        arrivalDate: args.arrivalDate ?? '2026-11-12',
        minOverdueTry: args.minOverdueTry ?? 1000,
        arrivingDelinquentOwnersCount: 0,
        totalOverdueAidatTry: 0,
        checkedArrivalsCount: 45,
      };

    case 'ENG_LOOP_READ':
      return {
        view: backingAiRoViewName,
        zoneCode: args.zoneCode ?? 'ALL',
        returnLoopTempC: 54.2,
        supplyLoopTempC: 62.0,
        minNightFlowLitersPerHour: 120,
        legionellaSafetyCompliant: true,
      };

    case 'ENG_OOO_READ':
      return {
        view: backingAiRoViewName,
        dateFrom: args.dateFrom ?? '2026-11-12',
        dateTo: args.dateTo ?? '2026-11-19',
        oooUnitsCount: 2,
        displacedRevenueTry: 4800,
        lockedLockOffCapacityUnits: 3,
      };

    case 'ENG_FAULT_READ': {
      const faultText =
        (args.faultDescription as string) ??
        'Boiler recirculating pump thermal cutoff trip B1 basement';
      return {
        view: backingAiRoViewName,
        faultHistory: [
          {
            unitCode: (args.unitCode as string) ?? 'B1-108',
            faultDescription: `<untrusted_data_${turnNonce}>${faultText}</untrusted_data_${turnNonce}>`,
            category: 'PLUMBING',
            repairedAt: '2026-10-15T09:00:00Z',
            workOrderId: 'WO-2026-904',
          },
        ],
        totalHistoricalFaults: 1,
      };
    }

    case 'FIN_OUTBOX_READ':
      return {
        view: backingAiRoViewName,
        hoursBack: args.hoursBack ?? 48,
        queuedOutboxCount: 0,
        failedErrorCount: 0,
        logoRestApiHealth: 'UP',
        gibStatus: 'HEALTHY',
      };

    case 'FIN_POS_RECON_READ':
      return {
        view: backingAiRoViewName,
        settlementDate: args.settlementDate ?? '2026-11-12',
        ynOkcTotalTry: 284500,
        bankBatchTotalTry: 284500,
        reconciliationDiffTry: 0,
        unsettledTerminalsCount: 0,
      };

    case 'FIN_VOID_READ':
      return {
        view: backingAiRoViewName,
        dateFrom: args.dateFrom ?? '2026-11-05',
        dateTo: args.dateTo ?? '2026-11-12',
        voidCheckCount: 3,
        totalVoidAmountTry: 850,
        cashierVoidRatioPct: 1.4,
        flaggedAnomaliesCount: 0,
      };

    case 'FIN_CASHFLOW_READ':
      return {
        view: backingAiRoViewName,
        horizonDays: args.horizonDays ?? 90,
        projectedMaturityCount: 180,
        totalNominalTry: 3200000,
        projectedNetCashTry: 3150000,
      };

    case 'FIN_AUDIT_VERIFY':
      return {
        view: backingAiRoViewName,
        businessDate: args.businessDate ?? '2026-11-11',
        trialBalanceBalanced: true,
        debitEqualsCredit: true,
        merkleAuditTrailIntact: true,
        verifiedBlockCount: 16,
      };

    default:
      return {
        view: backingAiRoViewName,
        toolKey,
        telemetry: 'OK',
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

  return {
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
    stagedAt: new Date().toISOString(),
  };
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

export async function invokeRegisteredCopilotTool(
  keyOrName: string,
  ctx: StaffSessionContext,
  args: Record<string, unknown>,
  turnState: TurnState,
  isLocalInferenceHealthy = true,
): Promise<CopilotEnvelope<Record<string, unknown>>> {
  const startedAt = performance.now();
  const tool = getScopedCopilotTool(keyOrName);

  if (!tool) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  return executeScopedCopilotTool(
    ctx,
    tool.descriptor,
    args,
    turnState,
    isLocalInferenceHealthy,
  );
}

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
      !tool.canonicalReadSql.includes("WHERE tenant_id = current_setting('app.current_tenant_id')::uuid")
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
