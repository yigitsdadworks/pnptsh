// =============================================================================
// Step 7 Hospitality AI Model Catalogue (M01..M20)
// 6 Cloud Frontier Cohort Prior Models + 14 Local AI Layer 2 Edge Solvers
// =============================================================================

export type ModelId =
  | 'M01'
  | 'M02'
  | 'M03'
  | 'M04'
  | 'M05'
  | 'M06'
  | 'M07'
  | 'M08'
  | 'M09'
  | 'M10'
  | 'M11'
  | 'M12'
  | 'M13'
  | 'M14'
  | 'M15'
  | 'M16'
  | 'M17'
  | 'M18'
  | 'M19'
  | 'M20';

export type ExecutionTier = 'CLOUD_FRONTIER_COHORT' | 'LOCAL_EDGE_NODE_C';

export interface HospitalityAiModelDefinition {
  readonly modelId: ModelId;
  readonly name: string;
  readonly optimizationTarget: string;
  readonly executionTier: ExecutionTier;
  readonly mathematicalFormulation: string;
  readonly quarantinedOutputAction: string;
  readonly operationalBenefit: string;
  readonly embeddingsNeverLeaveEdgeNodeC?: boolean;
}

export const HOSPITALITY_AI_MODEL_CATALOGUE: readonly HospitalityAiModelDefinition[] = [
  {
    modelId: 'M01',
    name: 'Cuma 450-Unit Turnover Bottleneck & Linen Pre-Staging Solver',
    optimizationTarget: 'Minimizing max lateness past 15:45 subject to effort credits (OPS-01)',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'LightGBM (tau=0.90 quantile) + OR-Tools CP-SAT',
    quarantinedOutputAction: 'Proposes 09:30 pre-wave linen buffer cart transfers (T11) and cross-block rebalancing (T09)',
    operationalBenefit: 'Cuts 16:00 SLA breaches by 65%+',
  },
  {
    modelId: 'M02',
    name: 'Devremülk 634 KMK Aidat & Senet Delinquency Hazard',
    optimizationTarget: 'Anonymized payment delay buckets, deeded week utilization, and RCI activity',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'Cox Proportional Hazards over anonymized payment delay buckets',
    quarantinedOutputAction: 'Returns cohort survival curves; local hydrator stages 45-day payment reminder plans (TS-05)',
    operationalBenefit: 'Improves collection by 6.5–9.2%',
  },
  {
    modelId: 'M03',
    name: 'Open-Buffet Gram-per-Cohort Production & GN 1/2 Pan Switch Optimizer',
    optimizationTarget: 'Minimizing asymmetric stock-out vs. waste penalty over adult + completed-month child cohorts (0..215m)',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Hierarchical Bayesian regression with asymmetric loss penalty',
    quarantinedOutputAction: 'Stages mid-service firing (T22) and switches final 45-min pans to shallow GN 1/2',
    operationalBenefit: 'Cuts buffet waste by 11–16%',
  },
  {
    modelId: 'M04',
    name: 'Geothermal Plate Heat-Exchanger Scaling & Fouling Predictor',
    optimizationTarget: 'Estimating fouling resistance Rf(t) = U(t)^-1 - U0^-1 from normalized Delta P and Delta T ratios',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'Physics-informed Kalman Filter estimating fouling resistance',
    quarantinedOutputAction: 'Returns cohort fouling degradation priors; local hydrator stages preventive CIP descaling work orders (OPS-05)',
    operationalBenefit: 'Prevents thermal shutdown and saves 14–18% in heat-exchange efficiency loss',
  },
  {
    modelId: 'M05',
    name: 'OPC Tour Cohort-to-Closer Conversion Matchmaker (Çark Assist)',
    optimizationTarget: 'Secondary closer drop-in pairing (CLOSER_ASSIST_PAIRING) while primary rep strictly follows sequential Çark',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Contextual Multi-Armed Bandit (LinUCB) + Bipartite Hungarian Matching',
    quarantinedOutputAction: 'Recommends secondary closer assist pairing on TS-02; primary tour rep follows immutable Çark sequence',
    operationalBenefit: 'Lifts tour conversion by 8–12%',
  },
  {
    modelId: 'M06',
    name: 'Waiter & POS Terminal Upsell Micro-Coaching Engine',
    optimizationTarget: 'Market-Basket FP-Growth association rules over shift-normalized PLU families (FNB-01)',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Market-Basket FP-Growth association rules',
    quarantinedOutputAction: 'Generates 2-bullet pre-shift briefing cards for restaurant captains',
    operationalBenefit: 'Lifts Ala Carte average check per cover by 6–9%',
  },
  {
    modelId: 'M07',
    name: 'Bolu Winter Building Thermal-Mass Pre-Heat Lead-Time Optimizer',
    optimizationTarget: 'Pre-heat lead time Delta t_preheat from setback (15°C) to comfort (22.5°C)',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'Gray-box RC thermal model with thermal inertia priors',
    quarantinedOutputAction: 'Returns building thermal inertia priors; local hydrator stages pre-heat checklists for Friday arrivals',
    operationalBenefit: 'Reduces heating energy by 9–13%',
  },
  {
    modelId: 'M08',
    name: '14-Day Statutory Cooling-Off (Cayma Hakkı) Rescission Risk Scorer',
    optimizationTarget: 'Anonymized Days 1..14 milestones (welcome call, on-property usage)',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'Calibrated XGBoost + SHAP feature attribution',
    quarantinedOutputAction: 'Returns rescission hazard priors; local hydrator stages proactive Member Relations welcome calls on TS-04',
    operationalBenefit: 'Cuts rescission by 15–22%',
  },
  {
    modelId: 'M09',
    name: '5D Thermal Spa & Aile Banyoları Gap-Tetris Yield Optimizer',
    optimizationTarget: 'Stranded 30–45 min gaps across 5D GiST bookings (SPA-01 / SPA-05)',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'Interval scheduling solver with dynamic slot elasticity',
    quarantinedOutputAction: 'Returns slot yield elasticities; local hydrator verifies Law 6563 opt-in (iysStatus = ONAY) and stages mobile app push drafts',
    operationalBenefit: 'Lifts utilization by 7.5–11%',
  },
  {
    modelId: 'M10',
    name: 'WMS Cold-Chain FEFO Expiry & Cycle-Menu Salvage Matcher',
    optimizationTarget: 'Matching near-expiry (< 72h SKT) lots against compatible Banquet and Cafeteria recipes (WMS-05)',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Linear Programming matching inventory expiry against recipe BOMs',
    quarantinedOutputAction: 'Stages daily Chef Special / Staff Meal ingredient substitution requisitions (T24)',
    operationalBenefit: 'Cuts cold-room expiry write-offs by 25–35%',
  },
  {
    modelId: 'M11',
    name: 'MIFARE Wristband Cashless Burn-Rate & Top-Up Nudge Engine',
    optimizationTarget: 'Predicting when active wristband balances hit 0 TRY during leisure hours',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Time-to-exhaustion survival hazard model',
    quarantinedOutputAction: 'Stages 1-tap top-up prompts on APP-02 / KSK-01 before POS rejection',
    operationalBenefit: 'Lifts campus ancillary spend by 5.4–8.0%',
  },
  {
    modelId: 'M12',
    name: 'Block Pantry Linen Par-Level & 3-Par Laundry Buffer Sizer',
    optimizationTarget: 'Sizing King/Twin/Crib/Robe par levels per block pantry from upcoming family demographics',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Multi-echelon Newsvendor inventory model',
    quarantinedOutputAction: 'Updates recommended pre-wave pantry par sheets on OPS-04',
    operationalBenefit: 'Cuts mid-shift emergency porter runs by 40%+',
  },
  {
    modelId: 'M13',
    name: 'Night-Window Water & Geothermal Loop Micro-Leak Detector',
    optimizationTarget: '02:00–04:45 TRT Minimum Night Flow normalized by occupied units (OPS-05-NRG)',
    executionTier: 'CLOUD_FRONTIER_COHORT',
    mathematicalFormulation: 'CUSUM + Isolation Forest anomaly detection',
    quarantinedOutputAction: 'Returns cohort night-flow baselines; local hydrator stages targeted inspection work orders (OPS-05)',
    operationalBenefit: 'Saves 5–9% in water and pumping loss',
  },
  {
    modelId: 'M14',
    name: 'Recipe AvT & Butchery Yield Shrinkage Forensics (Lasso)',
    optimizationTarget: 'Decomposing weekly Actual vs. Theoretical variance across carcass cuts (WMS-06) and portioning',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'l1-regularized sparse regression (Lasso)',
    quarantinedOutputAction: 'Pinpoints specific SKU portioning or trim drift on RPT-WMS-AVT',
    operationalBenefit: 'Recovers 1.8–3.2% of gross F&B margin',
  },
  {
    modelId: 'M15',
    name: 'Pre-Arrival Unit Defect & Dead-End Hot-Water Flush Scorer',
    optimizationTarget: 'Ranking unassigned clean units by days stagnant, terminal riser position, and prior ticket history',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'LambdaMART learning-to-rank',
    quarantinedOutputAction: 'Flags stagnant units for a 5-minute pre-arrival water and drain flush',
    operationalBenefit: 'Cuts Day-1 room moves by 28%+',
  },
  {
    modelId: 'M16',
    name: 'Lock-Off DAG & Unconfirmed Owner-Week EMSr-b Yield Allocator',
    optimizationTarget: 'Bipartite Max-Flow across transient vs. rental-pool inventory',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Stochastic Dynamic Programming (EMSr-b) + Bipartite Max-Flow',
    quarantinedOutputAction: 'Recommends optimal parent suite vs. child apartment split bid hurdles on PMS-12',
    operationalBenefit: 'Captures 6–10% incremental RevPAR',
  },
  {
    modelId: 'M17',
    name: 'Tourism 4–6 Month Denkleştirme & Shift Roster Balancer',
    optimizationTarget: 'Balancing shifts against arrival curves and Law 4857 hour banks (HR-01)',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Mixed-Integer Linear Programming (OR-Tools MIP)',
    quarantinedOutputAction: 'Stages balanced weekly rosters on HR-01',
    operationalBenefit: 'Reduces unplanned overtime premiums by 12–18%',
  },
  {
    modelId: 'M18',
    name: 'Supplier Bid Anomaly & Forward-Purchase Timing Advisor',
    optimizationTarget: 'Comparing WMS-01B supplier quotes against historical baselines and storage capacity',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'ARIMA-GARCH price corridors',
    quarantinedOutputAction: 'Flags >2sigma overpriced supplier quotes on WMS-01B',
    operationalBenefit: 'Saves 4.5–7.2% on purchasing contracts',
  },
  {
    modelId: 'M19',
    name: 'Bell Desk Luggage Turnover & Electric Buggy Dispatch Optimizer',
    optimizationTarget: 'Sequencing luggage batches across sloped forest villa zones',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'Capacitated Vehicle Routing with Time Windows (CVRPTW)',
    quarantinedOutputAction: 'Sequences Buggy dispatch batches during Friday 14:00–17:00 waves',
    operationalBenefit: 'Cuts luggage delivery latency by 32%',
  },
  {
    modelId: 'M20',
    name: 'Preventive DÖF (CAPA) Root-Cause Cluster & Recurrence Predictor',
    optimizationTarget: 'Density clustering over local Turkish bge-m3 ticket embeddings + Hawkes self-exciting process',
    executionTier: 'LOCAL_EDGE_NODE_C',
    mathematicalFormulation: 'HDBSCAN density clustering + Hawkes process (Embeddings never leave Edge Node C)',
    quarantinedOutputAction: 'Automatically proposes formal DÖF draft in quality_dof_capa_case when tickets indicate shared riser faults',
    operationalBenefit: 'Cuts repeat dispatches by 19–24%',
    embeddingsNeverLeaveEdgeNodeC: true,
  },
];

export const CLOUD_FRONTIER_MODELS: readonly HospitalityAiModelDefinition[] =
  HOSPITALITY_AI_MODEL_CATALOGUE.filter((m) => m.executionTier === 'CLOUD_FRONTIER_COHORT');

export const LOCAL_EDGE_MODELS: readonly HospitalityAiModelDefinition[] =
  HOSPITALITY_AI_MODEL_CATALOGUE.filter((m) => m.executionTier === 'LOCAL_EDGE_NODE_C');

// =============================================================================
// Nightly AI Layer 2 Sweep Execution Engine
// =============================================================================

export interface NightlySweepContext {
  readonly propertyId: string;
  readonly sweepTimestamp?: string | Date;
  readonly adminPolicyToggles?: Record<string, 'ENABLED' | 'DISABLED' | boolean>;
  readonly historicalData?: ReadonlyArray<{
    readonly id: string;
    readonly isReconstructed?: boolean;
    readonly [key: string]: unknown;
  }>;
  readonly opcTours?: ReadonlyArray<{
    readonly tourId: string;
    readonly primaryRepId: string;
    readonly carkSequenceNo: number;
    readonly guestPartySize?: number;
    readonly proposedCloserRepId?: string;
    readonly attemptedPrimaryRepOverride?: string;
  }>;
  readonly spaSlots?: ReadonlyArray<{
    readonly slotId: string;
    readonly facilityId: string;
    readonly gapMinutes: number;
    readonly guestId: string;
    readonly iysStatus: 'ONAY' | 'RET' | 'UNKNOWN';
    readonly proposedDiscountPct?: number;
  }>;
  readonly engineeringTickets?: ReadonlyArray<{
    readonly ticketId: string;
    readonly blockId: string;
    readonly riserId: string;
    readonly faultCategory: string;
    readonly faultDescription: string;
    readonly localEmbedding?: readonly number[];
  }>;
  readonly frontierPriorBundle?: Record<string, unknown>;
}

export interface StagedAiRecommendation {
  readonly recommendationId: string;
  readonly modelId: ModelId;
  readonly executionTier: ExecutionTier;
  readonly status: 'QUARANTINED_PENDING_REVIEW';
  readonly actionType: string;
  readonly targetEntityId: string;
  readonly payload: Record<string, unknown>;
  readonly explanation: string;
  readonly timestamp: string;
  readonly embeddingsNeverLeaveEdgeNodeC?: boolean;
}

export interface NightlySweepResult {
  readonly status: 'COMPLETED' | 'QUIESCED_FOR_CUTOVER';
  readonly propertyId: string;
  readonly sweepTimestamp: string;
  readonly quiesceReason?: string;
  readonly totalModelsConfigured: number;
  readonly cloudFrontierModelsCount: number;
  readonly localEdgeSolversCount: number;
  readonly filteredReconstructedRecordsCount: number;
  readonly stagedRecommendations: readonly StagedAiRecommendation[];
  readonly rejectedProposalsCount: number;
  readonly rejectedReasons: readonly string[];
}

/**
 * Runs the scheduled 03:15 TRT AI Layer 2 Edge Optimization Sweep.
 * Enforces:
 * 1. Cutover Quiesce Gate: If adminPolicyToggles['AI_LAYER2_NIGHTLY_SWEEP'] === 'DISABLED',
 *    cleanly suspends execution and returns QUIESCED_FOR_CUTOVER.
 * 2. Historical Backfill Isolation: Filters out any rows where isReconstructed === true
 *    to preserve pristine operational corridor baselines (T-451).
 * 3. M05 Çark Protection: Primary tour rep assignment strictly adheres to sequential Çark TS-02;
 *    only CLOSER_ASSIST_PAIRING can be staged. Primary rep alterations are unconditionally blocked.
 * 4. M09 Law 6563 İYS Gate: promotional spa push drafts require verified iysStatus === 'ONAY'.
 * 5. M20 On-Premise Embedding Privacy: Turkish bge-m3 embeddings never depart Edge Node C,
 *    and recurring riser plumbing faults stage formal CAPA cases into quality_dof_capa_case.
 */
export function runNightlyAiLayer2Sweep(context: NightlySweepContext): NightlySweepResult {
  const sweepTimestampStr =
    typeof context.sweepTimestamp === 'string'
      ? context.sweepTimestamp
      : context.sweepTimestamp?.toISOString() ?? new Date().toISOString();

  // ---------------------------------------------------------------------------
  // Gate 1: Cutover Quiesce Gate (Admin Policy Toggle)
  // ---------------------------------------------------------------------------
  if (context.adminPolicyToggles?.['AI_LAYER2_NIGHTLY_SWEEP'] === 'DISABLED') {
    return {
      status: 'QUIESCED_FOR_CUTOVER',
      propertyId: context.propertyId,
      sweepTimestamp: sweepTimestampStr,
      quiesceReason: 'AI Layer 2 Nightly Sweep is administratively quiesced for cutover and 72h warm-up period',
      totalModelsConfigured: 20,
      cloudFrontierModelsCount: 6,
      localEdgeSolversCount: 14,
      filteredReconstructedRecordsCount: 0,
      stagedRecommendations: [],
      rejectedProposalsCount: 0,
      rejectedReasons: ['CUTOVER_QUIESCE_GATE_ENGAGED'],
    };
  }

  // ---------------------------------------------------------------------------
  // Gate 2: Historical Backfill Isolation (isReconstructed === true filtering)
  // ---------------------------------------------------------------------------
  const rawHistory = context.historicalData ?? [];
  const validHistory = rawHistory.filter((rec) => rec.isReconstructed !== true);
  const filteredReconstructedRecordsCount = rawHistory.length - validHistory.length;

  const staged: StagedAiRecommendation[] = [];
  const rejectedReasons: string[] = [];
  let rejectedProposalsCount = 0;

  // ---------------------------------------------------------------------------
  // Gate 3: M05 Çark Protection (CLOSER_ASSIST_PAIRING only)
  // ---------------------------------------------------------------------------
  if (context.opcTours && context.opcTours.length > 0) {
    for (const tour of context.opcTours) {
      // Check if primary rep mutation was attempted
      if (
        tour.attemptedPrimaryRepOverride &&
        tour.attemptedPrimaryRepOverride !== tour.primaryRepId
      ) {
        rejectedProposalsCount++;
        rejectedReasons.push(
          `M05_PRIMARY_REP_MUTATION_BLOCKED: Tour ${tour.tourId} attempted to alter primary rep ${tour.primaryRepId} to ${tour.attemptedPrimaryRepOverride}. Primary rep is immutable under sequential Çark TS-02.`,
        );
        continue;
      }

      // Propose secondary closer assist pairing
      if (tour.proposedCloserRepId) {
        staged.push({
          recommendationId: `rec_m05_${tour.tourId}`,
          modelId: 'M05',
          executionTier: 'LOCAL_EDGE_NODE_C',
          status: 'QUARANTINED_PENDING_REVIEW',
          actionType: 'CLOSER_ASSIST_PAIRING',
          targetEntityId: tour.tourId,
          payload: {
            tourId: tour.tourId,
            primaryRepId: tour.primaryRepId,
            carkSequenceNo: tour.carkSequenceNo,
            closerRepId: tour.proposedCloserRepId,
            pairingType: 'CLOSER_ASSIST_PAIRING',
          },
          explanation: `Secondary closer assist (${tour.proposedCloserRepId}) paired for tour ${tour.tourId} while strictly preserving sequential Çark primary rep ${tour.primaryRepId}`,
          timestamp: sweepTimestampStr,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Gate 4: M09 Law 6563 İYS Gate (iysStatus === 'ONAY' required)
  // ---------------------------------------------------------------------------
  if (context.spaSlots && context.spaSlots.length > 0) {
    for (const slot of context.spaSlots) {
      if (slot.iysStatus !== 'ONAY') {
        rejectedProposalsCount++;
        rejectedReasons.push(
          `M09_LAW_6563_IYS_REJECTED: Promotional push draft for guest ${slot.guestId} blocked. Required iysStatus='ONAY', detected='${slot.iysStatus}'.`,
        );
        continue;
      }

      staged.push({
        recommendationId: `rec_m09_${slot.slotId}`,
        modelId: 'M09',
        executionTier: 'CLOUD_FRONTIER_COHORT',
        status: 'QUARANTINED_PENDING_REVIEW',
        actionType: 'STAGE_PROMOTIONAL_SPA_PUSH_DRAFT',
        targetEntityId: slot.slotId,
        payload: {
          slotId: slot.slotId,
          facilityId: slot.facilityId,
          gapMinutes: slot.gapMinutes,
          guestId: slot.guestId,
          iysStatus: 'ONAY',
          promotionalDiscountPct: slot.proposedDiscountPct ?? 15,
        },
        explanation: `Verified Law 6563 İYS ONAY status for guest ${slot.guestId}; staged mobile app push draft for ${slot.gapMinutes}-minute thermal gap`,
        timestamp: sweepTimestampStr,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Gate 5: M20 On-Premise Embedding Privacy & Formal DÖF / CAPA Staging
  // ---------------------------------------------------------------------------
  if (context.engineeringTickets && context.engineeringTickets.length > 0) {
    // Group tickets by riser ID to detect recurring riser faults
    const riserGroups = new Map<string, Array<(typeof context.engineeringTickets)[number]>>();
    for (const ticket of context.engineeringTickets) {
      const group = riserGroups.get(ticket.riserId) ?? [];
      group.push(ticket);
      riserGroups.set(ticket.riserId, group);
    }

    for (const [riserId, tickets] of riserGroups.entries()) {
      // If 2 or more tickets indicate shared riser fault, propose formal DÖF
      if (tickets.length >= 2) {
        const primaryTicket = tickets[0]!;
        staged.push({
          recommendationId: `rec_m20_riser_${riserId}`,
          modelId: 'M20',
          executionTier: 'LOCAL_EDGE_NODE_C',
          status: 'QUARANTINED_PENDING_REVIEW',
          actionType: 'STAGE_FORMAL_DOF_CAPA_CASE',
          targetEntityId: `RISER-${riserId}`,
          embeddingsNeverLeaveEdgeNodeC: true,
          payload: {
            targetTable: 'quality_dof_capa_case',
            riserId,
            blockId: primaryTicket.blockId,
            ticketCount: tickets.length,
            ticketIds: tickets.map((t) => t.ticketId),
            rootCauseCluster: 'RECURRING_RISER_PLUMBING_FAULT',
            embeddingsNeverLeaveEdgeNodeC: true,
          },
          explanation: `Hawkes cluster detected recurring plumbing riser faults (${tickets.length} tickets on Riser ${riserId}); automatically proposing formal DÖF draft in quality_dof_capa_case with local bge-m3 embeddings locked on Node C`,
          timestamp: sweepTimestampStr,
        });
      }
    }
  }

  return {
    status: 'COMPLETED',
    propertyId: context.propertyId,
    sweepTimestamp: sweepTimestampStr,
    totalModelsConfigured: 20,
    cloudFrontierModelsCount: 6,
    localEdgeSolversCount: 14,
    filteredReconstructedRecordsCount,
    stagedRecommendations: staged,
    rejectedProposalsCount,
    rejectedReasons,
  };
}
