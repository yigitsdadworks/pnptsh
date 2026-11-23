import { describe, expect, it } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  LockOffDagSolver,
  PhysicalUnitNode,
  MultiNightBookingRequest,
  solveMultiNightBipartiteMaxFlow,
} from '@panoptesh/domain';
import {
  executeAll20HospitalityModels,
  runNightlyAiLayer2Sweep,
  runNightlyAiLayer2SweepAsync,
  solveM01DemandQuantileForecast,
  solveM02DynamicBarElasticityHurdle,
  solveM03OverbookingBinomialRisk,
  solveM04LockOffSplitYieldEvaluator,
  solveM05OpcTourCloserAssistPairing,
  solveM06BuffetCoversKalmanFilter,
  solveM07ButcheryCarcassYieldOptimizer,
  solveM08FefoSpoilageHazardEstimator,
  solveM09ThermalSpaSlotGapFill,
  solveM10AileBanyosuGeothermalRefillPacing,
  solveM11PromissorySenetDefaultCoxHazard,
  solveM12DevremulkUpgradeLinUcbBandit,
  solveM13HvacThermalRcDecayPreCooling,
  solveM14GeothermalHeatExchangerWeibullHazard,
  solveM15HousekeepingMaidRoutingBinPacking,
  solveM16EpdkPeakTariffLoadShiftingScheduler,
  solveM17Law4857DenklestirmeRosterOptimizer,
  solveM18SupplierLeadTimeAndPriceDriftZScore,
  solveM19NightAuditFolioAnomalyDetector,
  solveM20HawkesBgeM3RootCauseClusterer,
  computeCosineSimilarity,
  computeHawkesIntensity,
  MODEL_REGISTRY_M01_TO_M20,
} from '../solvers/hospitality-models-m01-to-m20.js';
import { getSharedPostgresPoolDriver, toDeterministicUuid } from '@panoptesh/db';

describe('REM-09 Plan 07: Multi-Night Bipartite Max-Flow LockOffDagSolver & All 20 Hospitality Models (M01..M20)', () => {
  // ===========================================================================
  // SECTION 1: Multi-Night Edmonds-Karp LockOffDagSolver
  // ===========================================================================
  describe('1. Multi-Night Edmonds-Karp LockOffDagSolver & Arbitrary-Depth DAG', () => {
    it('propagates locks across a 3-level DAG hierarchy (Grand Villa -> Suite -> Room)', () => {
      // 3-level hierarchy:
      // GV-01 (Grand Villa) -> SUITE-A + STUDIO-B
      // SUITE-A -> ROOM-A1 + ROOM-A2
      const units: PhysicalUnitNode[] = [
        {
          unitId: 'GV-01',
          unitNumber: 'Villa-100',
          categoryCode: 'CAT_GRAND_VILLA',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['SUITE-A', 'STUDIO-B'],
        },
        {
          unitId: 'SUITE-A',
          unitNumber: 'Suite-101',
          categoryCode: 'CAT_SUITE_A',
          role: 'PARENT_COMPOSITE',
          parentUnitId: 'GV-01',
          childUnitIds: ['ROOM-A1', 'ROOM-A2'],
        },
        {
          unitId: 'STUDIO-B',
          unitNumber: 'Studio-102',
          categoryCode: 'CAT_STUDIO_B',
          role: 'CHILD_LEAF',
          parentUnitId: 'GV-01',
        },
        {
          unitId: 'ROOM-A1',
          unitNumber: 'Room-101A',
          categoryCode: 'CAT_ROOM_A1',
          role: 'CHILD_LEAF',
          parentUnitId: 'SUITE-A',
        },
        {
          unitId: 'ROOM-A2',
          unitNumber: 'Room-101B',
          categoryCode: 'CAT_ROOM_A2',
          role: 'CHILD_LEAF',
          parentUnitId: 'SUITE-A',
        },
      ];

      const solver = new LockOffDagSolver(units);

      // Case A: Booking leaf ROOM-A1 locks SUITE-A and GV-01 as LOCKED_BY_CHILD,
      // while ROOM-A2 and STUDIO-B remain free.
      const occMapA = new Map<string, boolean>([['ROOM-A1', true]]);
      const reasonMapA = new Map();
      solver.propagateMultiLevelDagLocks(occMapA, reasonMapA);

      expect(occMapA.get('ROOM-A1')).toBe(true);
      expect(occMapA.get('SUITE-A')).toBe(true);
      expect(reasonMapA.get('SUITE-A')).toBe('LOCKED_BY_CHILD');
      expect(occMapA.get('GV-01')).toBe(true);
      expect(reasonMapA.get('GV-01')).toBe('LOCKED_BY_CHILD');
      expect(occMapA.get('ROOM-A2')).toBeUndefined();
      expect(occMapA.get('STUDIO-B')).toBeUndefined();

      // Case B: Booking root GV-01 locks ALL descendants as LOCKED_BY_PARENT
      const occMapB = new Map<string, boolean>([['GV-01', true]]);
      const reasonMapB = new Map();
      solver.propagateMultiLevelDagLocks(occMapB, reasonMapB);

      expect(occMapB.get('GV-01')).toBe(true);
      expect(occMapB.get('SUITE-A')).toBe(true);
      expect(reasonMapB.get('SUITE-A')).toBe('LOCKED_BY_PARENT');
      expect(occMapB.get('STUDIO-B')).toBe(true);
      expect(reasonMapB.get('STUDIO-B')).toBe('LOCKED_BY_PARENT');
      expect(occMapB.get('ROOM-A1')).toBe(true);
      expect(reasonMapB.get('ROOM-A1')).toBe('LOCKED_BY_PARENT');
      expect(occMapB.get('ROOM-A2')).toBe(true);
      expect(reasonMapB.get('ROOM-A2')).toBe('LOCKED_BY_PARENT');
    });

    it('solves multi-night stay continuity with zero room moves and proves positive revenue lift over greedy baseline', () => {
      // 1 Lock-Off Parent suite + 2 Child units
      const units: PhysicalUnitNode[] = [
        {
          unitId: 'PARENT-SUITE-1',
          unitNumber: 'Suite-200',
          categoryCode: 'CAT_PARENT_SUITE',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['CHILD-ROOM-1A', 'CHILD-ROOM-1B'],
        },
        {
          unitId: 'CHILD-ROOM-1A',
          unitNumber: 'Room-201',
          categoryCode: 'CAT_CHILD_A',
          role: 'CHILD_LEAF',
          parentUnitId: 'PARENT-SUITE-1',
        },
        {
          unitId: 'CHILD-ROOM-1B',
          unitNumber: 'Room-202',
          categoryCode: 'CAT_CHILD_B',
          role: 'CHILD_LEAF',
          parentUnitId: 'PARENT-SUITE-1',
        },
      ];

      const stayDates = ['2026-11-20', '2026-11-21', '2026-11-22']; // 3 nights

      // Booking requests in arrival order:
      // Request 1: Parent suite arrives first with low rate (2,000 TRY/night = 6,000 TRY total)
      // Request 2: Child A arrives second with high yield (2,500 TRY/night = 7,500 TRY total)
      // Request 3: Child B arrives third with high yield (2,800 TRY/night = 8,400 TRY total)
      // Greedy 1-pass accepts Parent suite (6,000 TRY) and rejects both Child A and Child B!
      // Edmonds-Karp Max-Flow / Max-Revenue solver recognizes Child A + Child B = 15,900 TRY > 6,000 TRY,
      // and selects Child A + Child B!
      const requests: MultiNightBookingRequest[] = [
        {
          bookingId: 'REQ-PARENT',
          categoryCode: 'CAT_PARENT_SUITE',
          stayDates,
          nightlyRateTry: Money.from('2000.00', 'TRY'),
        },
        {
          bookingId: 'REQ-CHILD-A',
          categoryCode: 'CAT_CHILD_A',
          stayDates,
          nightlyRateTry: Money.from('2500.00', 'TRY'),
        },
        {
          bookingId: 'REQ-CHILD-B',
          categoryCode: 'CAT_CHILD_B',
          stayDates,
          nightlyRateTry: Money.from('2800.00', 'TRY'),
        },
      ];

      const solution = solveMultiNightBipartiteMaxFlow(units, requests);

      // Verify Greedy baseline chose parent booking
      expect(solution.greedyBaselineRevenueTry.format()).toBe('6000.00 TRY');

      // Verify Max-Flow selected higher-yielding children
      expect(solution.totalRealizedRevenueTry.format()).toBe('15900.00 TRY');
      expect(solution.totalAssignedBookings).toBe(2);
      expect(solution.unassignedBookingIds).toEqual(['REQ-PARENT']);

      // Verify positive revenue lift
      expect(solution.revenueLiftOverGreedyTry.format()).toBe('9900.00 TRY');
      expect(solution.revenueLiftOverGreedyTry.isPositive()).toBe(true);

      // Verify zero mid-stay room moves
      expect(solution.zeroMidStayRoomMovesVerified).toBe(true);
      for (const asgn of solution.assignments) {
        expect(asgn.stayDates.length).toBe(3);
        if (asgn.bookingId === 'REQ-CHILD-A') {
          expect(asgn.assignedPhysicalUnitId).toBe('CHILD-ROOM-1A');
        }
        if (asgn.bookingId === 'REQ-CHILD-B') {
          expect(asgn.assignedPhysicalUnitId).toBe('CHILD-ROOM-1B');
        }
      }

      // Verify augmenting paths occurred
      expect(solution.residualGraphAugmentingPathsCount).toBeGreaterThanOrEqual(2);
    });

    it('demonstrates residual graph augmenting path re-routing across multiple lock-off trees', () => {
      // 2 independent lock-off trees: Tree 1 and Tree 2
      const units: PhysicalUnitNode[] = [
        {
          unitId: 'P-1',
          unitNumber: 'Suite-100',
          categoryCode: 'CAT_PARENT_SUITE',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['C-1A', 'C-1B'],
        },
        { unitId: 'C-1A', unitNumber: 'Room-101', categoryCode: 'CAT_CHILD_A', role: 'CHILD_LEAF', parentUnitId: 'P-1' },
        { unitId: 'C-1B', unitNumber: 'Room-102', categoryCode: 'CAT_CHILD_B', role: 'CHILD_LEAF', parentUnitId: 'P-1' },

        {
          unitId: 'P-2',
          unitNumber: 'Suite-200',
          categoryCode: 'CAT_PARENT_SUITE',
          role: 'PARENT_COMPOSITE',
          childUnitIds: ['C-2A', 'C-2B'],
        },
        { unitId: 'C-2A', unitNumber: 'Room-201', categoryCode: 'CAT_CHILD_A', role: 'CHILD_LEAF', parentUnitId: 'P-2' },
        { unitId: 'C-2B', unitNumber: 'Room-202', categoryCode: 'CAT_CHILD_B', role: 'CHILD_LEAF', parentUnitId: 'P-2' },
      ];

      const stayDates = ['2026-11-25', '2026-11-26'];

      // Requests:
      // 1. Parent booking REQ-P1 (4,000 TRY)
      // 2. Child A booking REQ-C1 (3,000 TRY)
      // 3. Child B booking REQ-C2 (3,200 TRY)
      const requests: MultiNightBookingRequest[] = [
        { bookingId: 'REQ-P1', categoryCode: 'CAT_PARENT_SUITE', stayDates, nightlyRateTry: Money.from('2000.00', 'TRY') },
        { bookingId: 'REQ-C1', categoryCode: 'CAT_CHILD_A', stayDates, nightlyRateTry: Money.from('1500.00', 'TRY') },
        { bookingId: 'REQ-C2', categoryCode: 'CAT_CHILD_B', stayDates, nightlyRateTry: Money.from('1600.00', 'TRY') },
      ];

      const solution = solveMultiNightBipartiteMaxFlow(units, requests);

      // Both the parent and the child bookings can be accommodated across the two trees!
      expect(solution.totalAssignedBookings).toBe(3);
      expect(solution.unassignedBookingIds.length).toBe(0);
      expect(solution.zeroMidStayRoomMovesVerified).toBe(true);
      expect(solution.totalRealizedRevenueTry.format()).toBe('10200.00 TRY');
    });
  });

  // ===========================================================================
  // SECTION 2: All 20 Hospitality AI Models (M01..M20)
  // ===========================================================================
  describe('2. All 20 Quantitative Hospitality AI Models (M01..M20)', () => {
    it('verifies the model catalogue contains exactly 20 definitions with 6 cloud frontier + 14 local edge', () => {
      expect(MODEL_REGISTRY_M01_TO_M20.length).toBe(20);
      const cloud = MODEL_REGISTRY_M01_TO_M20.filter((m) => m.executionTier === 'CLOUD_FRONTIER_COHORT');
      const local = MODEL_REGISTRY_M01_TO_M20.filter((m) => m.executionTier === 'LOCAL_EDGE_NODE_C');
      expect(cloud.length).toBe(6);
      expect(local.length).toBe(14);
    });

    it('executes all 20 models deterministically via executeAll20HospitalityModels', () => {
      const report = executeAll20HospitalityModels();

      expect(report.totalModelsExecuted).toBe(20);
      expect(report.allModelsPassed).toBe(true);
      expect(report.executionTierBreakdown.cloudFrontierCount).toBe(6);
      expect(report.executionTierBreakdown.localEdgeCount).toBe(14);

      // Verify each individual model output is mathematically non-trivial
      expect(report.results.M01.p10Demand).toBeLessThan(report.results.M01.p50Demand);
      expect(report.results.M01.p50Demand).toBeLessThan(report.results.M01.p90Demand);
      expect(report.results.M01.recommendedSafetyBufferUnits).toBeGreaterThan(0);

      expect(report.results.M02.optimalBarRateTry.isPositive()).toBe(true);
      expect(report.results.M02.candidateEvaluations.length).toBeGreaterThan(0);

      expect(report.results.M03.optimalOverbookingRooms).toBeGreaterThanOrEqual(0);
      expect(report.results.M03.expectedNetContributionTry.isPositive()).toBe(true);

      expect(['SPLIT_INTO_CHILDREN', 'KEEP_INTACT_PARENT']).toContain(report.results.M04.recommendation);

      expect(report.results.M05.pairings.length).toBeGreaterThan(0);
      expect(report.results.M05.pairings.every((p) => p.carkPreserved)).toBe(true);

      expect(report.results.M06.kalmanGain).toBeGreaterThan(0);
      expect(report.results.M06.kalmanGain).toBeLessThan(1);
      expect(['FULL_GN_1_1', 'SHALLOW_GN_1_2']).toContain(report.results.M06.recommendedPanType);

      expect(report.results.M07.totalCarcassWeightKg).toBe(280);
      expect(report.results.M07.totalRealizedRevenueTry.isPositive()).toBe(true);

      expect(report.results.M08.spoilageHazardScore).toBeGreaterThanOrEqual(0);
      expect(report.results.M08.spoilageHazardScore).toBeLessThanOrEqual(1);

      expect(report.results.M09.totalEligibleGaps).toBeGreaterThan(0);
      expect(report.results.M09.rejectedDueToIysCount).toBe(1);

      expect(report.results.M10.totalTurnaroundMinutes).toBeGreaterThan(0);
      expect(report.results.M10.targetTempAttainable).toBe(true);

      expect(report.results.M11.hazardRatio).toBeGreaterThan(1.0);
      expect(report.results.M11.tkhkArt19AccelerationEligible).toBe(true);

      expect(report.results.M12.armScores.length).toBe(3);
      expect(report.results.M12.highestUcbScore).toBeGreaterThan(0);

      expect(report.results.M13.mode).toBe('PRE_HEAT');
      expect(report.results.M13.optimalLeadMinutes).toBeGreaterThan(0);

      expect(report.results.M14.foulingRatio).toBeLessThan(1.0);
      expect(report.results.M14.weibullReliabilityScore).toBeLessThan(1.0);

      expect(report.results.M15.makespanCredits).toBeGreaterThan(0);
      expect(report.results.M15.assignments.length).toBe(3);

      expect(report.results.M16.shiftedLoadsCount).toBeGreaterThan(0);
      expect(report.results.M16.savingsTry.isPositive()).toBe(true);

      expect(report.results.M17.averageWeeklyHours).toBeGreaterThan(0);
      expect(report.results.M17.breaches11hDailyCap).toBe(false);

      expect(report.results.M18.leadTimeZScore).toBeGreaterThan(0);

      expect(report.results.M19.totalRebatesCount).toBe(10);
      expect(report.results.M19.flaggedSuspiciousAmountsTry.length).toBeGreaterThan(0);

      expect(Array.isArray(report.results.M20.clusters)).toBe(true);
      expect(report.results.M20.embeddingsNeverLeftEdgeNodeC).toBe(true);
    });

    it('proves M20 clusters tickets by cosine similarity (>= 0.85) and computes Hawkes intensity even when riserId differs', () => {
      // Two tickets with DIFFERENT riserIds but highly similar embeddings (cosine >= 0.85)
      // and third isolated ticket with different embedding
      const ticket1 = {
        ticketId: 'TCK-NORTH-1',
        blockId: 'BLOCK-B',
        riserId: 'RISER-B-NORTH-PRIMARY',
        faultCategory: 'PLUMBING_MICRO_LEAK',
        faultDescription: 'Vibration and weeping joint on riser valve',
        localEmbedding: [0.05, 0.72, -0.68, 0.12],
        timestamp: 14.0,
      };
      const ticket2 = {
        ticketId: 'TCK-SOUTH-2',
        blockId: 'BLOCK-B',
        riserId: 'RISER-B-SOUTH-CORRIDOR', // Different riser!
        faultCategory: 'PLUMBING_MICRO_LEAK',
        faultDescription: 'Audible vibration and damp wall near pipe chase',
        localEmbedding: [0.052, 0.71, -0.675, 0.118], // Almost identical vector
        timestamp: 15.5,
      };
      const ticket3 = {
        ticketId: 'TCK-WEST-3',
        blockId: 'BLOCK-A',
        riserId: 'RISER-A-WEST',
        faultCategory: 'ELECTRICAL_FAULT',
        faultDescription: 'Flickering corridor luminaire',
        localEmbedding: [-0.85, 0.10, 0.40, -0.30], // Completely orthogonal vector
        timestamp: 16.0,
      };

      const cosSim = computeCosineSimilarity(ticket1.localEmbedding, ticket2.localEmbedding);
      expect(cosSim).toBeGreaterThanOrEqual(0.99); // Highly similar

      const validHistoryTimestamps = [2.0, 5.0, 8.5, 11.0, 13.5];
      const hawkesAt15 = computeHawkesIntensity(15.5, validHistoryTimestamps, 0.1, 0.8, 0.5);
      expect(hawkesAt15).toBeGreaterThan(0.1); // Self-excitation detected

      const result = solveM20HawkesBgeM3RootCauseClusterer({
        tickets: [ticket1, ticket2, ticket3],
        historyTimestamps: validHistoryTimestamps,
        similarityThreshold: 0.85,
      });

      expect(result.totalTicketsAnalyzed).toBe(3);
      expect(result.embeddingsNeverLeftEdgeNodeC).toBe(true);

      // Verify ticket1 and ticket2 were clustered together DESPITE different riserId strings
      const jointCluster = result.clusters.find((c) => c.ticketIds.includes('TCK-NORTH-1'));
      expect(jointCluster).toBeDefined();
      expect(jointCluster!.ticketIds).toContain('TCK-SOUTH-2');
      expect(jointCluster!.ticketIds.length).toBe(2);
      expect(jointCluster!.averageCosineSimilarity).toBeGreaterThanOrEqual(0.85);
      expect(jointCluster!.stagesFormalDofCapa).toBe(true);
      expect(jointCluster!.hawkesIntensity).toBeGreaterThan(0);
    });

    it('executes each individual solver function directly with customized inputs', () => {
      expect(solveM01DemandQuantileForecast({ segment: 'VIP_SPA' }).segment).toBe('VIP_SPA');
      expect(solveM02DynamicBarElasticityHurdle().optimalBarRateTry.isPositive()).toBe(true);
      expect(solveM03OverbookingBinomialRisk().totalAuthorizedCapacity).toBeGreaterThanOrEqual(100);
      expect(solveM04LockOffSplitYieldEvaluator().expectedIntactRevenueTry.isPositive()).toBe(true);
      expect(solveM05OpcTourCloserAssistPairing().pairings.length).toBeGreaterThan(0);
      expect(solveM06BuffetCoversKalmanFilter().kalmanGain).toBeGreaterThan(0);
      expect(solveM07ButcheryCarcassYieldOptimizer().totalRealizedRevenueTry.isPositive()).toBe(true);
      expect(solveM08FefoSpoilageHazardEstimator().spoilageHazardScore).toBeGreaterThanOrEqual(0);
      expect(solveM09ThermalSpaSlotGapFill().totalEligibleGaps).toBeGreaterThan(0);
      expect(solveM10AileBanyosuGeothermalRefillPacing().drainDurationMinutes).toBeGreaterThan(0);
      expect(solveM11PromissorySenetDefaultCoxHazard().hazardRatio).toBeGreaterThan(1);
      expect(solveM12DevremulkUpgradeLinUcbBandit().highestUcbScore).toBeGreaterThan(0);
      expect(solveM13HvacThermalRcDecayPreCooling().optimalLeadMinutes).toBeGreaterThan(0);
      expect(solveM14GeothermalHeatExchangerWeibullHazard().foulingRatio).toBeLessThan(1);
      expect(solveM15HousekeepingMaidRoutingBinPacking().makespanCredits).toBeGreaterThan(0);
      expect(solveM16EpdkPeakTariffLoadShiftingScheduler().shiftedLoadsCount).toBeGreaterThan(0);
      expect(solveM17Law4857DenklestirmeRosterOptimizer().averageWeeklyHours).toBeGreaterThan(0);
      expect(solveM18SupplierLeadTimeAndPriceDriftZScore().leadTimeZScore).toBeGreaterThan(0);
      expect(solveM19NightAuditFolioAnomalyDetector().totalRebatesCount).toBe(10);
    });

    it('integrates executeAll20HospitalityModels into runNightlyAiLayer2Sweep', () => {
      const sweepCtx = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' as const },
        executeAll20Models: true,
      };

      const result = runNightlyAiLayer2Sweep(sweepCtx);
      expect(result.status).toBe('COMPLETED');
      expect(result.all20ModelsReport).toBeDefined();
      expect(result.all20ModelsReport?.totalModelsExecuted).toBe(20);
      expect(result.all20ModelsReport?.allModelsPassed).toBe(true);
    });

    it('computes M14 Weibull CIP remaining hours via -Math.log(0.35) and aligns M01..M20 catalogue 1:1', () => {
      const m14Out = solveM14GeothermalHeatExchangerWeibullHazard({
        heatExchangerId: 'HEX-SPOT5-TEST',
        operatingHoursSinceLastCip: 500,
        actualHeatTransferCoeffU: 2400,
        designHeatTransferCoeffU: 2600,
        weibullScaleLambdaHours: 2000,
        weibullShapeK: 2.0,
      });
      expect(m14Out.cipAcidWashUrgent).toBe(false);
      // t_0.35 = 2000 * sqrt(-ln(0.35)) ≈ 2049h; remaining = 2049 - 500 = 1549h
      expect(m14Out.recommendedCipScheduledWithinHours).toBe(1549);

      const m01Def = MODEL_REGISTRY_M01_TO_M20.find((m) => m.modelId === 'M01');
      const m14Def = MODEL_REGISTRY_M01_TO_M20.find((m) => m.modelId === 'M14');
      const m19Def = MODEL_REGISTRY_M01_TO_M20.find((m) => m.modelId === 'M19');
      expect(m01Def?.name).toContain('Demand Quantile Forecast');
      expect(m14Def?.name).toContain('Heat-Exchanger Weibull Reliability');
      expect(m19Def?.name).toContain('Benford');
    });

    it('hydrates from PostgreSQL and persists staged M01..M20 recommendations + PROPOSAL_STAGED into ai_recommendation & ai_action_proposal', async () => {
      const tenantId = 'default-tenant';
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const res = await runNightlyAiLayer2SweepAsync({
        propertyId: 'PROP-BOLU-01',
        tenantId,
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' },
        opcTours: [
          {
            tourId: 'TOUR-PG-SWEEP-01',
            primaryRepId: 'REP-AYSE',
            carkSequenceNo: 1,
            proposedCloserRepId: 'REP-MEHMET',
          },
        ],
        executeAll20Models: true,
      });

      expect(res.status).toBe('COMPLETED');
      expect(res.persistedRecommendationsCount).toBeGreaterThanOrEqual(1);
      expect(res.persistedProposalsCount).toBeGreaterThanOrEqual(1);

      const propRows = await getSharedPostgresPoolDriver().withTenantTransaction(tenantUuid, (client) =>
        client.query<{ approval_status: string; tool_or_job_name: string }>(
          `SELECT approval_status, tool_or_job_name
           FROM public.ai_action_proposal
           WHERE tenant_id = $1::uuid AND source_layer = 'AI_LAYER_2_SWEEP'`,
          [tenantUuid],
        ),
      );
      expect(propRows.rows.some((r) => r.approval_status === 'PROPOSAL_STAGED')).toBe(true);
    });
  });
});
