import { describe, it, expect, beforeEach } from 'vitest';
import {
  DOMAIN_ROUTER_REGISTRY,
  CanonicalDomainRouterKey,
  executeEdgeRpcCall,
  IdempotencyStore,
  PartitionedAuditTrailLedger,
  EdgeRpcRequest,
} from '../routers/domain-routers.js';
import {
  HOSPITALITY_AI_MODEL_CATALOGUE,
  CLOUD_FRONTIER_MODELS,
  LOCAL_EDGE_MODELS,
  runNightlyAiLayer2Sweep,
  NightlySweepContext,
} from '../solvers/hospitality-models-m01-to-m20.js';
import {
  GODVIEW_WIDGET_CATALOGUE,
  FlightRecorderStateRing,
  captureGodView1mSnapshot,
  scrubGodViewTimeMachine,
  executeGodViewEntityAction,
  WAN_PARTITION_AMBER_BADGE,
} from '../godview/godview-flight-recorder.js';
import { ActorContext } from '@panoptesh/kernel';

// =============================================================================
// Test Actors Setup
// =============================================================================

const authorizedGmActor: ActorContext = {
  id: 'actor-gm-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: ['VKN-HOTEL-01', 'VKN-HOA-01'],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01'],
  singleActorLimitTry: 100000,
};

const unverifiedSgkActor: ActorContext = {
  id: 'actor-unverified-002',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: false, // Pre-shift gate blocked
  allowedVknIds: ['VKN-HOTEL-01'],
};

const expiredYmmAuditor: ActorContext = {
  id: 'actor-ymm-003',
  roleCode: 'D01_BOARD_MEMBER_OWNERSHIP_REPRESENTATIVE',
  roleIndex: 0,
  isActive: true,
  sgkVerified: true,
  isReadonlyYmmAuditor: true,
  auditorAccessUntil: new Date(Date.now() - 3600000).toISOString(), // Expired 1 hour ago
  allowedVknIds: ['VKN-HOTEL-01'],
};

const activeYmmAuditor: ActorContext = {
  id: 'actor-ymm-004',
  roleCode: 'D01_BOARD_MEMBER_OWNERSHIP_REPRESENTATIVE',
  roleIndex: 0,
  isActive: true,
  sgkVerified: true,
  isReadonlyYmmAuditor: true,
  auditorAccessUntil: new Date(Date.now() + 86400000).toISOString(), // Valid for 24h
  allowedVknIds: ['VKN-HOTEL-01'],
};

describe('Wave 5 Part A: Edge API Server Architecture', () => {
  let idempotencyStore: IdempotencyStore;
  let auditLedger: PartitionedAuditTrailLedger;
  let flightRing: FlightRecorderStateRing;

  beforeEach(() => {
    idempotencyStore = new IdempotencyStore();
    auditLedger = new PartitionedAuditTrailLedger();
    flightRing = new FlightRecorderStateRing();
  });

  // ===========================================================================
  // SECTION 1: 31 Domain Routers, Deterministic RPC & Audit Chaining
  // ===========================================================================
  describe('1. 31 Canonical Domain Routers, RPC Dispatcher & RFC 6962 Chaining', () => {
    const EXPECTED_ROUTERS: CanonicalDomainRouterKey[] = [
      'pmsTapeChart',
      'reservationCrs',
      'frontDeskCheckIn',
      'queueRoom',
      'folioBilling',
      'nightAudit',
      'rmsRateGrid',
      'b2bTourOperator',
      'cityLedgerAr',
      'kurFarkiSettlement',
      'logoAndGibOutbox',
      'timeshareTourCark',
      'devremulkContractCayma',
      'senetVault',
      'hoaAidatAndAssembly',
      'rentalPoolMahsup',
      'posTouchTerminal',
      'kitchenCourseKds',
      'wristbandWallet',
      'wmsFefoAndButchery',
      'blindReceivingThreeWayMatch',
      'spaFiveDGrid',
      'aileBanyosuTurnaround',
      'ftrClinic13l',
      'turnstileAndKidsClub',
      'hkEffortCredit',
      'cmmsAndLegionella',
      'securityGateAnprMuster',
      'hrDenklestirmeAndSgk',
      'execGovernanceMakerChecker',
      'step7IntelligenceAndGodView',
    ];

    it('contains exactly 31 Canonical Domain Routers in DOMAIN_ROUTER_REGISTRY', () => {
      const keys = Object.keys(DOMAIN_ROUTER_REGISTRY);
      expect(keys.length).toBe(31);
      expect(EXPECTED_ROUTERS.length).toBe(31);

      for (const routerKey of EXPECTED_ROUTERS) {
        expect(
          DOMAIN_ROUTER_REGISTRY[routerKey],
          `Router ${routerKey} must exist in DOMAIN_ROUTER_REGISTRY`,
        ).toBeDefined();
        expect(DOMAIN_ROUTER_REGISTRY[routerKey].routerName).toBe(routerKey);
        expect(DOMAIN_ROUTER_REGISTRY[routerKey].departmentNo).toBeGreaterThanOrEqual(1);
        expect(DOMAIN_ROUTER_REGISTRY[routerKey].departmentNo).toBeLessThanOrEqual(20);
        expect(DOMAIN_ROUTER_REGISTRY[routerKey].screenCode).toBeTruthy();
        expect(DOMAIN_ROUTER_REGISTRY[routerKey].description).toBeTruthy();
      }
    });

    it('verifies all 20 departments are covered across the 31 routers', () => {
      const departmentsRepresented = new Set(
        Object.values(DOMAIN_ROUTER_REGISTRY).map((r) => r.departmentNo),
      );
      for (let dept = 1; dept <= 20; dept++) {
        expect(
          departmentsRepresented.has(dept),
          `Department ${dept} must be represented in DOMAIN_ROUTER_REGISTRY`,
        ).toBe(true);
      }
    });

    it('enforces mandatory idempotencyKey on mutation calls', async () => {
      const reqWithoutKey: EdgeRpcRequest = {
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        callType: 'MUTATION',
        actor: authorizedGmActor,
        permissionKey: 'FO_FOLIO_POST',
        input: { amountTry: 1500, folioId: 'FOL-001' },
      };

      const res = await executeEdgeRpcCall(reqWithoutKey, { idempotencyStore, auditLedger });
      expect(res.success).toBe(false);
      expect(res.error).toBe('MISSING_IDEMPOTENCY_KEY');
      expect(res.message).toContain('idempotencyKey is strictly mandatory');
    });

    it('deduplicates identical mutation requests via idempotencyKey cache', async () => {
      const req: EdgeRpcRequest = {
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        callType: 'MUTATION',
        idempotencyKey: 'idem-folio-998811',
        actor: authorizedGmActor,
        permissionKey: 'FO_FOLIO_POST',
        scopeContext: { vknId: 'VKN-HOTEL-01' },
        input: { amountTry: 2500, folioId: 'FOL-9988' },
      };

      // 1. First execution
      const res1 = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
      expect(res1.success).toBe(true);
      expect(res1.fromCache).toBe(false);
      expect(res1.auditHash).toBeDefined();

      // 2. Retry execution with same idempotencyKey (simulating LAN retry)
      const res2 = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
      expect(res2.success).toBe(true);
      expect(res2.fromCache).toBe(true);
      expect(res2.rpcId).toBe(res1.rpcId);
      expect(res2.auditHash).toBe(res1.auditHash);
    });

    it('enforces SGK pre-shift employment gate rejection for unverified actors', async () => {
      const req: EdgeRpcRequest = {
        router: 'frontDeskCheckIn',
        procedure: 'getArrivingGuests',
        callType: 'QUERY',
        actor: unverifiedSgkActor,
        permissionKey: 'FO_ARRIVAL_READ',
      };

      const res = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
      expect(res.success).toBe(false);
      expect(res.error).toBe('DENIED_SGK_NOT_VERIFIED');
    });

    it('enforces Sworn CPA (YMM) read-only access and time-window expiry', async () => {
      // 1. Expired YMM Auditor -> blocked
      const expiredReq: EdgeRpcRequest = {
        router: 'folioBilling',
        procedure: 'getGuestFolioBalance',
        callType: 'QUERY',
        actor: expiredYmmAuditor,
        permissionKey: 'FO_FOLIO_ANOMALY',
      };
      const resExpired = await executeEdgeRpcCall(expiredReq, { idempotencyStore, auditLedger });
      expect(resExpired.success).toBe(false);
      expect(resExpired.error).toBe('DENIED_YMM_TIME_WINDOW_EXPIRED');

      // 2. Valid YMM Auditor attempting MUTATION -> blocked by YMM read-only violation
      const mutationReq: EdgeRpcRequest = {
        router: 'folioBilling',
        procedure: 'postFolioCharge',
        callType: 'MUTATION',
        idempotencyKey: 'idem-ymm-mutate-1',
        actor: activeYmmAuditor,
        permissionKey: 'FO_FOLIO_POST',
        input: { charge: 100 },
      };
      const resMutation = await executeEdgeRpcCall(mutationReq, { idempotencyStore, auditLedger });
      expect(resMutation.success).toBe(false);
      expect(resMutation.error).toBe('DENIED_YMM_READ_ONLY_VIOLATION');
    });

    it('enforces Multi-VKN scope boundary checking', async () => {
      const reqOutOfScopeVkn: EdgeRpcRequest = {
        router: 'pmsTapeChart',
        procedure: 'getTapeChartGrid',
        callType: 'QUERY',
        actor: authorizedGmActor,
        permissionKey: 'FO_ARRIVAL_READ',
        scopeContext: { vknId: 'VKN-UNAUTHORIZED-CLINIC-99' },
      };

      const res = await executeEdgeRpcCall(reqOutOfScopeVkn, { idempotencyStore, auditLedger });
      expect(res.success).toBe(false);
      expect(res.error).toBe('DENIED_VKN_SCOPE_MISMATCH');
    });

    it('proves RFC 6962 SHA-256 audit chaining and partition tamper verification across 16 partitions', async () => {
      // Emit 20 successive RPC calls to populate multiple partitions
      for (let i = 1; i <= 20; i++) {
        const req: EdgeRpcRequest = {
          router: 'frontDeskCheckIn',
          procedure: 'getArrivingGuests',
          callType: 'QUERY',
          actor: authorizedGmActor,
          permissionKey: 'FO_ARRIVAL_READ',
          scopeContext: { vknId: 'VKN-HOTEL-01' },
          input: { queryIndex: i },
        };
        const res = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
        expect(res.success).toBe(true);
        expect(res.partitionId).toBeGreaterThanOrEqual(0);
        expect(res.partitionId).toBeLessThan(16);
      }

      // Verify that all 16 partitions pass RFC 6962 cryptographic integrity checks
      for (let p = 0; p < 16; p++) {
        const isValid = auditLedger.verifyPartitionIntegrity(p);
        expect(isValid, `Partition ${p} must have cryptographic hash-chain integrity`).toBe(true);
      }
    });
  });

  // ===========================================================================
  // SECTION 2: 20 Step 7 Hospitality AI Models & Nightly AI Layer 2 Sweep
  // ===========================================================================
  describe('2. 20 Step 7 Hospitality Models (M01..M20) & Layer 2 Nightly Sweep', () => {
    it('verifies exactly 20 models (6 Cloud Frontier + 14 Local Edge Solvers)', () => {
      expect(HOSPITALITY_AI_MODEL_CATALOGUE.length).toBe(20);
      expect(CLOUD_FRONTIER_MODELS.length).toBe(6);
      expect(LOCAL_EDGE_MODELS.length).toBe(14);

      const cloudModelIds = CLOUD_FRONTIER_MODELS.map((m) => m.modelId).sort();
      expect(cloudModelIds).toEqual(['M02', 'M04', 'M07', 'M08', 'M09', 'M13'].sort());

      const localModelIds = LOCAL_EDGE_MODELS.map((m) => m.modelId).sort();
      expect(localModelIds).toEqual(
        ['M01', 'M03', 'M05', 'M06', 'M10', 'M11', 'M12', 'M14', 'M15', 'M16', 'M17', 'M18', 'M19', 'M20'].sort(),
      );
    });

    it('enforces Cutover Quiesce Gate when AI_LAYER2_NIGHTLY_SWEEP is DISABLED', () => {
      const sweepCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: {
          AI_LAYER2_NIGHTLY_SWEEP: 'DISABLED',
        },
        opcTours: [
          {
            tourId: 'TOUR-101',
            primaryRepId: 'REP-AYSE',
            carkSequenceNo: 1,
            proposedCloserRepId: 'REP-MEHMET',
          },
        ],
      };

      const result = runNightlyAiLayer2Sweep(sweepCtx);
      expect(result.status).toBe('QUIESCED_FOR_CUTOVER');
      expect(result.stagedRecommendations.length).toBe(0);
      expect(result.quiesceReason).toContain('administratively quiesced');
    });

    it('filters out historical backfill rows where isReconstructed === true', () => {
      const sweepCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: {
          AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED',
        },
        historicalData: [
          { id: 'HIST-01', metricValue: 42, isReconstructed: false },
          { id: 'HIST-02', metricValue: 55, isReconstructed: true }, // Backfilled frame
          { id: 'HIST-03', metricValue: 39, isReconstructed: true }, // Backfilled frame
          { id: 'HIST-04', metricValue: 48, isReconstructed: false },
        ],
      };

      const result = runNightlyAiLayer2Sweep(sweepCtx);
      expect(result.status).toBe('COMPLETED');
      expect(result.filteredReconstructedRecordsCount).toBe(2);
    });

    it('enforces M05 Çark Protection: allows CLOSER_ASSIST_PAIRING but blocks primary rep mutation', () => {
      // 1. Legal secondary closer assist pairing
      const legalTourCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' },
        opcTours: [
          {
            tourId: 'TOUR-201',
            primaryRepId: 'REP-EMRE',
            carkSequenceNo: 4,
            proposedCloserRepId: 'REP-CANAN',
          },
        ],
      };

      const legalRes = runNightlyAiLayer2Sweep(legalTourCtx);
      expect(legalRes.status).toBe('COMPLETED');
      expect(legalRes.stagedRecommendations.length).toBe(1);
      const rec = legalRes.stagedRecommendations[0]!;
      expect(rec.modelId).toBe('M05');
      expect(rec.actionType).toBe('CLOSER_ASSIST_PAIRING');
      expect(rec.payload['primaryRepId']).toBe('REP-EMRE');
      expect(rec.payload['closerRepId']).toBe('REP-CANAN');

      // 2. Illegal primary rep mutation attempt -> blocked
      const illegalTourCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' },
        opcTours: [
          {
            tourId: 'TOUR-202',
            primaryRepId: 'REP-EMRE',
            carkSequenceNo: 4,
            attemptedPrimaryRepOverride: 'REP-HAKAN', // Illegal override
          },
        ],
      };

      const illegalRes = runNightlyAiLayer2Sweep(illegalTourCtx);
      expect(illegalRes.stagedRecommendations.length).toBe(0);
      expect(illegalRes.rejectedProposalsCount).toBe(1);
      expect(illegalRes.rejectedReasons[0]).toContain('M05_PRIMARY_REP_MUTATION_BLOCKED');
    });

    it('enforces M09 Law 6563 İYS check: requires iysStatus === ONAY for spa push drafts', () => {
      const sweepCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' },
        spaSlots: [
          {
            slotId: 'SLOT-GAP-01',
            facilityId: 'SPA-AILE-BANYOSU-3',
            gapMinutes: 45,
            guestId: 'GST-APPROVED',
            iysStatus: 'ONAY',
            proposedDiscountPct: 20,
          },
          {
            slotId: 'SLOT-GAP-02',
            facilityId: 'SPA-AILE-BANYOSU-4',
            gapMinutes: 30,
            guestId: 'GST-REVOKED',
            iysStatus: 'RET', // Revoked consent under Law 6563
          },
          {
            slotId: 'SLOT-GAP-03',
            facilityId: 'SPA-AILE-BANYOSU-5',
            gapMinutes: 30,
            guestId: 'GST-UNKNOWN',
            iysStatus: 'UNKNOWN',
          },
        ],
      };

      const res = runNightlyAiLayer2Sweep(sweepCtx);
      expect(res.status).toBe('COMPLETED');
      expect(res.stagedRecommendations.length).toBe(1);
      expect(res.stagedRecommendations[0]!.targetEntityId).toBe('SLOT-GAP-01');
      expect(res.stagedRecommendations[0]!.payload['iysStatus']).toBe('ONAY');
      expect(res.rejectedProposalsCount).toBe(2);
      expect(res.rejectedReasons.some((r) => r.includes('GST-REVOKED'))).toBe(true);
      expect(res.rejectedReasons.some((r) => r.includes('GST-UNKNOWN'))).toBe(true);
    });

    it('enforces M20 On-Premise Embedding Privacy and stages formal DÖF for recurring riser faults', () => {
      const sweepCtx: NightlySweepContext = {
        propertyId: 'PROP-BOLU-01',
        adminPolicyToggles: { AI_LAYER2_NIGHTLY_SWEEP: 'ENABLED' },
        engineeringTickets: [
          {
            ticketId: 'TCK-101',
            blockId: 'BLOCK-B2',
            riserId: 'RISER-B2-NORTH',
            faultCategory: 'PLUMBING_RISER_LEAK',
            faultDescription: 'Riser joint vibration and micro-leakage',
            localEmbedding: [0.012, 0.45, -0.88],
          },
          {
            ticketId: 'TCK-102',
            blockId: 'BLOCK-B2',
            riserId: 'RISER-B2-NORTH', // Shared riser
            faultCategory: 'PLUMBING_RISER_LEAK',
            faultDescription: 'Water hammer sound on upper floor connection',
            localEmbedding: [0.015, 0.44, -0.87],
          },
          {
            ticketId: 'TCK-103',
            blockId: 'BLOCK-A1',
            riserId: 'RISER-A1-EAST', // Single isolated fault
            faultCategory: 'LIGHTING_FAIL',
            faultDescription: 'Corridor bulb replacement',
          },
        ],
      };

      const res = runNightlyAiLayer2Sweep(sweepCtx);
      expect(res.status).toBe('COMPLETED');
      const m20Recs = res.stagedRecommendations.filter((r) => r.modelId === 'M20');
      expect(m20Recs.length).toBe(1);
      const m20 = m20Recs[0]!;
      expect(m20.actionType).toBe('STAGE_FORMAL_DOF_CAPA_CASE');
      expect(m20.embeddingsNeverLeaveEdgeNodeC).toBe(true);
      expect(m20.payload['targetTable']).toBe('quality_dof_capa_case');
      expect(m20.payload['riserId']).toBe('RISER-B2-NORTH');
      expect(m20.payload['ticketCount']).toBe(2);
    });
  });

  // ===========================================================================
  // SECTION 3: 18 Synchronized God View Widgets, Time-Machine & Action Drawer
  // ===========================================================================
  describe('3. 18 God View Widgets, Time-Machine Scrubbing & Action Drawer', () => {
    it('asserts exactly 18 Synchronized God View Widgets (W01..W18)', () => {
      expect(GODVIEW_WIDGET_CATALOGUE.length).toBe(18);

      const expectedWidgetIds = [
        'W01', 'W02', 'W03', 'W04', 'W05', 'W06',
        'W07', 'W08', 'W09', 'W10', 'W11', 'W12',
        'W13', 'W14', 'W15', 'W16', 'W17', 'W18',
      ];

      for (let i = 0; i < 18; i++) {
        expect(GODVIEW_WIDGET_CATALOGUE[i]!.widgetId).toBe(expectedWidgetIds[i]);
        expect(GODVIEW_WIDGET_CATALOGUE[i]!.name).toBeTruthy();
        expect(GODVIEW_WIDGET_CATALOGUE[i]!.description).toBeTruthy();
        expect(GODVIEW_WIDGET_CATALOGUE[i]!.departmentNo).toBeGreaterThanOrEqual(1);
        expect(GODVIEW_WIDGET_CATALOGUE[i]!.departmentNo).toBeLessThanOrEqual(20);
      }
    });

    it('strictly enforces Zero-PII compliance and throws on personal identifiers', () => {
      expect(() => {
        captureGodView1mSnapshot(
          {
            tenantId: 'TENANT-001',
            snapshotMinute: '2026-11-13T14:32:00.000Z',
            wanHeartbeatLatencyMs: 120,
            cdcLsnVersion: 1000n,
            widgetStates: {
              W01: {
                activeGuestName: 'Ahmet Yilmaz', // PII leak attempt
                guestTckn: '12345678901', // TCKN leak attempt
              },
            },
          },
          flightRing,
        );
      }).toThrow(/PII Violation/);
    });

    it('enforces WAN partition flag and amber badge when heartbeat exceeds 6,000ms', () => {
      const snapMinute = '2026-11-13T15:00:00.000Z';
      const snapRes = captureGodView1mSnapshot(
        {
          tenantId: 'TENANT-001',
          snapshotMinute: snapMinute,
          wanHeartbeatLatencyMs: 6500, // Exceeds 6,000ms threshold
          cdcLsnVersion: 2000n,
          widgetStates: {
            W01: { blockStatus: 'ALL_NORMAL' },
          },
        },
        flightRing,
      );

      expect(snapRes.snapshot.wanPartitionActive).toBe(1);

      // Scrub Time Machine to this minute
      const scrubRes = scrubGodViewTimeMachine(
        snapMinute,
        { tenantId: 'TENANT-001' },
        flightRing,
      );

      expect(scrubRes.found).toBe(true);
      expect(scrubRes.wanPartitionActive).toBe(true);
      expect(scrubRes.wanPartitionBadge).toBe(WAN_PARTITION_AMBER_BADGE);
    });

    it('excludes isReconstructed frames from operational corridors per T-451 baseline rules', () => {
      const snapMinute = '2026-11-13T16:00:00.000Z';
      captureGodView1mSnapshot(
        {
          tenantId: 'TENANT-001',
          snapshotMinute: snapMinute,
          wanHeartbeatLatencyMs: 150,
          isReconstructed: true, // Backfilled after WAN healed
          cdcLsnVersion: 3000n,
          widgetStates: {
            W02: { velocityActualPerHour: 34 },
          },
        },
        flightRing,
      );

      // 1. Default scrub without explicit toggle -> excluded from corridors
      const scrubDefault = scrubGodViewTimeMachine(
        snapMinute,
        { tenantId: 'TENANT-001' },
        flightRing,
      );
      expect(scrubDefault.isReconstructed).toBe(true);
      expect(scrubDefault.corridorExcluded).toBe(true);
      expect(scrubDefault.corridorExclusionReason).toContain('T-451 baseline rules');

      // 2. Scrub with explicit includeReconstructed toggle -> included
      const scrubToggled = scrubGodViewTimeMachine(
        snapMinute,
        { tenantId: 'TENANT-001', includeReconstructed: true },
        flightRing,
      );
      expect(scrubToggled.isReconstructed).toBe(true);
      expect(scrubToggled.corridorExcluded).toBe(false);
    });

    it('implements ReplacingMergeTree(cdc_lsn_version) deduplication semantics', () => {
      const snapMinute = '2026-11-13T17:00:00.000Z';

      // 1. Initial snapshot at LSN 5000
      const res1 = captureGodView1mSnapshot(
        {
          tenantId: 'TENANT-001',
          snapshotMinute: snapMinute,
          wanHeartbeatLatencyMs: 100,
          cdcLsnVersion: 5000n,
          widgetStates: { W05: { totalTryRevenue: 10000 } },
        },
        flightRing,
      );
      expect(res1.action).toBe('INSERTED');

      // 2. Re-capture with lower/equal LSN 4999 -> DEDUPLICATED
      const res2 = captureGodView1mSnapshot(
        {
          tenantId: 'TENANT-001',
          snapshotMinute: snapMinute,
          wanHeartbeatLatencyMs: 100,
          cdcLsnVersion: 4999n,
          widgetStates: { W05: { totalTryRevenue: 9000 } },
        },
        flightRing,
      );
      expect(res2.action).toBe('DEDUPLICATED');

      // 3. Re-capture with higher LSN 5001 -> REPLACED
      const res3 = captureGodView1mSnapshot(
        {
          tenantId: 'TENANT-001',
          snapshotMinute: snapMinute,
          wanHeartbeatLatencyMs: 100,
          cdcLsnVersion: 5001n,
          widgetStates: { W05: { totalTryRevenue: 12000 } },
        },
        flightRing,
      );
      expect(res3.action).toBe('REPLACED');
    });

    it('executes Universal 1-Click Action Drawer (@mention, Work Order, DÖF / CAPA)', () => {
      const frozenTs = '2026-11-13T14:32:00.000Z';

      // 1. Action 1: Contextual @mention
      const mentionRes = executeGodViewEntityAction({
        actionType: 'COLLABORATION_MENTION',
        payload: {
          entityType: 'ROOM',
          entityId: 'ROOM-1402',
          authorActorId: 'actor-gm-001',
          targetActorId: 'actor-hk-sup-01',
          comment: '@Fatma Please check unit 1402 linen buffer cart before 15:45 arrival',
          frozenGodviewTs: frozenTs,
        },
      });
      expect(mentionRes.success).toBe(true);
      expect(mentionRes.targetTable).toBe('entity_collaboration_mention');
      expect(mentionRes.details['frozenGodviewTs']).toBe(frozenTs);

      // 2. Action 2: 1-Click Work Order Dispatch
      const woRes = executeGodViewEntityAction({
        actionType: 'WORK_ORDER_DISPATCH',
        payload: {
          entityType: 'ROOM',
          entityId: 'ROOM-2204',
          roomNumber: '2204',
          blockId: 'BLOCK-B2',
          faultCode: 'HVAC_THERMOSTAT_OFFLINE',
          priority: 'P1_EMERGENCY',
          dispatchedBy: 'actor-gm-001',
        },
      });
      expect(woRes.success).toBe(true);
      expect(woRes.targetTable).toBe('work_order_dispatch');
      expect(woRes.details['dispatchProtocol']).toBe('OPS-05_GX-01');
      expect(woRes.details['roomNumber']).toBe('2204');

      // 3. Action 3: 1-Click Formal DÖF / CAPA Initiation
      const dofRes = executeGodViewEntityAction({
        actionType: 'FORMAL_DOF_CAPA',
        payload: {
          entityType: 'RISER',
          entityId: 'RISER-B2-NORTH',
          departmentNo: 13,
          rootCauseCategory: 'RECURRENT_PLUMBING_WATER_HAMMER',
          initialFindings: 'Repeated micro-vibrations across 3 consecutive Friday turnover waves',
          initiatorActorId: 'actor-gm-001',
        },
      });
      expect(dofRes.success).toBe(true);
      expect(dofRes.targetTable).toBe('quality_dof_capa_case');
      expect(dofRes.details['departmentNo']).toBe(13);
      expect(dofRes.details['status']).toBe('CAPA_INITIATED');
    });
  });
});
