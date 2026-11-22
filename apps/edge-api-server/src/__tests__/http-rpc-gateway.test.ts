import { describe, it, expect, beforeEach } from 'vitest';
import { Money, ActorContext, mintSignedSessionToken } from '@panoptesh/kernel';
import { getSharedPostgresPoolDriver, toDeterministicUuid } from '@panoptesh/db';
import {
  EdgeHttpRpcGateway,
  EdgeSseEventStreamHub,
} from '../http-rpc-gateway.js';

// =============================================================================
// Test Actors Setup
// =============================================================================

const authorizedGmActor: ActorContext = {
  id: 'actor-gm-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-FNB-01', 'OUTLET-SPA-01'],
  singleActorLimitTry: 100000,
};

const unverifiedSgkActor: ActorContext = {
  id: 'actor-unverified-002',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: false, // Pre-shift gate blocked
  allowedVknIds: ['9990001111'],
};

describe('Wave 5 Part B: EdgeHttpRpcGateway & Domain Integration', () => {
  let gateway: EdgeHttpRpcGateway;
  let sseHub: EdgeSseEventStreamHub;

  beforeEach(() => {
    sseHub = new EdgeSseEventStreamHub();
    gateway = new EdgeHttpRpcGateway({ sseHub });
  });

  // ===========================================================================
  // SECTION 1: /healthz Readiness & WAN Partition Lease Telemetry
  // ===========================================================================
  describe('1. /healthz Readiness & WAN Partition Telemetry', () => {
    it('returns 200 with 31-router health, outbox depth, and panoptesh_test DB readiness summary', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/healthz',
        headers: {},
      });

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/json');

      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);
      expect(body.status).toBe('HEALTHY');

      const edgeLease = body.edgeLease as Record<string, unknown>;
      expect(edgeLease.status).toBe('ACTIVE');
      expect(edgeLease.wanPartitionAmberBadge).toBe(false);
      expect(edgeLease.wanPartitionActive).toBe(false);

      const routers = body.routers as Record<string, unknown>;
      expect(routers.registeredCount).toBe(31);
      expect(routers.healthy).toBe(true);

      const dbReadiness = body.dbReadiness as Record<string, unknown>;
      expect(dbReadiness.database).toBe('panoptesh_test');
      expect(dbReadiness.postgresql).toBe('READY');
      expect(dbReadiness.flightRecorderStateRing).toBe('READY');

      const outbox = body.outboxDepth as Record<string, unknown>;
      expect(outbox.total).toBe(0);
    });

    it('triggers WAN partition amber badge and DEGRADED telemetry when heartbeat exceeds 6,000ms', async () => {
      // 1. Check with simulated query latency
      const resLatency = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/healthz?simulatedLatencyMs=7500',
        headers: {},
      });

      expect(resLatency.status).toBe(200);
      const bodyLatency = resLatency.body as Record<string, unknown>;
      expect(bodyLatency.ok).toBe(false);
      expect(bodyLatency.status).toBe('DEGRADED');

      const leaseLatency = bodyLatency.edgeLease as Record<string, unknown>;
      expect(leaseLatency.status).toBe('AMBER_PARTITION_DEGRADED');
      expect(leaseLatency.wanPartitionAmberBadge).toBe(true);
      expect(leaseLatency.wanHeartbeatLatencyMs).toBe(7500);

      // 2. Check explicit partition setting on gateway
      gateway.setWanPartition(true);
      const resPartition = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/healthz',
        headers: {},
      });
      const bodyPartition = resPartition.body as Record<string, unknown>;
      expect(bodyPartition.ok).toBe(false);
      expect(bodyPartition.status).toBe('DEGRADED');
    });
  });

  // ===========================================================================
  // SECTION 2: /trpc/:router.:procedure RPC Dispatcher & Security Gates
  // ===========================================================================
  describe('2. /trpc/:router.:procedure RPC Dispatcher & Security Gates', () => {
    it('dispatches GET query procedure across routers with query parameters', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-actor-context': JSON.stringify(authorizedGmActor),
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
      expect(body.router).toBe('pmsTapeChart');
      expect(body.procedure).toBe('getTapeChartGrid');
      expect(body.callType).toBe('QUERY');
      expect(body.auditHash).toBeDefined();
    });

    it('dispatches POST mutation procedure with mandatory x-idempotency-key header', async () => {
      const idempotencyKey = `idemp-checkin-${Date.now()}`;
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-idempotency-key': idempotencyKey,
          'x-actor-context': JSON.stringify(authorizedGmActor),
        },
        body: {
          input: {
            reservationId: 'RES-901',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Kaya',
            tcknOrPassport: '24681357994',
          },
        },
      });

      expect(res.status).toBe(200);
      expect(res.headers['x-cache']).toBe('MISS');
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
      expect(body.router).toBe('frontDeskCheckIn');
      expect(body.procedure).toBe('executeFrontDeskCheckIn');
      expect(body.callType).toBe('MUTATION');
      expect(body.fromCache).toBe(false);
    });

    it('returns cached response with x-cache: HIT on duplicate mutation with identical x-idempotency-key', async () => {
      const idempotencyKey = `idemp-dedup-${Date.now()}`;

      // First call: MISS
      const res1 = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-idempotency-key': idempotencyKey,
          'x-actor-context': JSON.stringify(authorizedGmActor),
        },
        body: {
          input: {
            reservationId: 'RES-902',
            roomNumber: 'ROOM-102',
            guestName: 'Fatma Sahin',
            tcknOrPassport: '37412895436',
          },
        },
      });
      expect(res1.status).toBe(200);
      expect(res1.headers['x-cache']).toBe('MISS');

      // Second call: HIT
      const res2 = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-idempotency-key': idempotencyKey,
          'x-actor-context': JSON.stringify(authorizedGmActor),
        },
        body: {
          input: {
            reservationId: 'RES-902',
            roomNumber: 'ROOM-102',
            guestName: 'Fatma Sahin',
            tcknOrPassport: '37412895436',
          },
        },
      });
      expect(res2.status).toBe(200);
      expect(res2.headers['x-cache']).toBe('HIT');
      const body2 = res2.body as Record<string, unknown>;
      expect(body2.fromCache).toBe(true);
    });

    it('returns 400 when mutation RPC is attempted without mandatory idempotencyKey', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-actor-context': JSON.stringify(authorizedGmActor),
          // No x-idempotency-key provided
        },
        body: {
          input: { reservationId: 'RES-999' },
        },
      });

      expect(res.status).toBe(400);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('MISSING_IDEMPOTENCY_KEY');
      expect(body.message).toContain('idempotencyKey is strictly mandatory');
    });

    it('rejects unverified SGK pre-shift actor with 403 Forbidden', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: {
          'x-actor-context': JSON.stringify(unverifiedSgkActor),
        },
      });

      expect(res.status).toBe(403);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('DENIED_SGK_NOT_VERIFIED');
    });

    it('intercepts high-risk financial action and returns 202_PROPOSAL_STAGED for Maker-Checker dual authorization', async () => {
      // authorizedGmActor has singleActorLimitTry = 100,000 TRY.
      // Impact is 250,000 TRY -> triggers Gate 10: Maker-Checker interception!
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: {
          'x-idempotency-key': `idemp-mc-${Date.now()}`,
          'x-actor-context': JSON.stringify(authorizedGmActor),
          'x-scope-context': JSON.stringify({
            financialImpactTry: 250000,
            vknId: '9990001111',
          }),
        },
        body: {
          input: {
            reservationId: 'RES-HIGH-VAL',
          },
        },
      });

      expect(res.status).toBe(202);
      expect(res.headers['x-maker-checker-staged']).toBe('true');
      const body = res.body as Record<string, unknown>;
      expect(body.status).toBe('202_PROPOSAL_STAGED');
      expect(body.requiresMakerChecker).toBe(true);
      expect(body.proposalId).toBeDefined();
      expect(body.stagedBy).toBe(authorizedGmActor.id);
      expect(body.message).toContain('Maker-Checker dual authorization');
    });
  });

  // ===========================================================================
  // SECTION 3: Integrated Domain Workflows (/workflows/*)
  // ===========================================================================
  describe('3. Integrated Domain Workflows (/workflows/*)', () => {
    // -------------------------------------------------------------------------
    // Workflow 1: express-checkin
    // -------------------------------------------------------------------------
    it('workflows/express-checkin executes lock-off DAG check, FO occupancy state transition, and dual KBS payload', async () => {
      let broadcastReceived = false;
      sseHub.subscribe('god-view-telemetry', (frame) => {
        if (frame.includes('EXPRESS_CHECKIN_COMPLETED')) {
          broadcastReceived = true;
        }
      });

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/express-checkin',
        headers: {},
        body: {
          unitId: 'UNIT-101',
          reservationId: 'RES-101',
          arrivalDate: '2026-11-12',
          departureDate: '2026-11-15',
          hkConditionStatus: 'INSPECTED',
          jurisdiction: 'JANDARMA',
          facilityCode: '14008921',
          guest: {
            tcknOrPassport: '24681357994',
            nationalityCode: 'TUR',
            firstName: 'Kerem',
            lastName: 'Kaya',
            fatherName: 'Hasan',
            motherName: 'Ayşe',
            birthDate: '1988-04-20',
            isTurkishCitizen: true,
            gender: 'M',
          },
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.workflow).toBe('express-checkin');
      expect(body.success).toBe(true);
      expect(body.occupancyStatus).toBe('OCCUPIED');

      const kbs = body.kbsSubmission as Record<string, unknown>;
      expect(kbs.jurisdiction).toBe('JANDARMA');
      expect(kbs.xmlPayload).toContain('<TesisKodu>14008921</TesisKodu>');
      expect(kbs.xmlPayload).toContain('<Adi>KEREM</Adi>');
      expect(kbs.xmlPayload).toContain('<Soyadi>KAYA</Soyadi>');
      expect(broadcastReceived).toBe(true);

      // Invalid Turkish TCKN or missing guest identity must reject with 400 VALIDATION_ERROR
      const badRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/express-checkin',
        headers: {},
        body: {
          unitId: 'UNIT-101',
          reservationId: 'RES-BAD-TCKN',
          hkConditionStatus: 'INSPECTED',
          guest: {
            tcknOrPassport: '12345678901',
            nationalityCode: 'TUR',
            firstName: 'Bad',
            lastName: 'Guest',
          },
        },
      });
      expect(badRes.status).toBe(400);
      expect((badRes.body as Record<string, unknown>).error).toBe('VALIDATION_ERROR');
    });

    it('workflows/express-checkin rejects check-in with 422 when housekeeping condition is not INSPECTED and not Queue-Room held', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/express-checkin',
        headers: {},
        body: {
          unitId: 'UNIT-102',
          reservationId: 'RES-102',
          hkConditionStatus: 'DIRTY', // Hard guard violation
          isQueueRoomHeld: false,
          guest: {
            tcknOrPassport: '37412895436',
            nationalityCode: 'TUR',
            firstName: 'Can',
            lastName: 'Demir',
          },
        },
      });

      expect(res.status).toBe(422);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('CHECKIN_GUARD_VIOLATION');
      expect(body.message).toContain('physical_unit_occupancy');
    });

    // -------------------------------------------------------------------------
    // Workflow 2: folio-waterfall-post
    // -------------------------------------------------------------------------
    it('workflows/folio-waterfall-post computes 8-step Turkish hospitality tax waterfall and posts to folio', async () => {
      let folioBroadcast = false;
      sseHub.subscribe('god-view-telemetry', (frame) => {
        if (frame.includes('FOLIO_POSTING_COMPLETED')) {
          folioBroadcast = true;
        }
      });

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/folio-waterfall-post',
        headers: {},
        body: {
          folioId: 'FOLIO-801',
          sellerVkn: '9990001111',
          businessDate: '2026-11-12',
          baseContractRate: Money.from(10000, 'TRY'),
          earlyBirdDiscountPercent: '0.15', // 15% EB -> 1,500 TRY discount
          kdvRate: '0.10',
          konaklamaTaxRate: '0.02',
          description: 'Standard Deluxe Room Nightly Charge',
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.workflow).toBe('folio-waterfall-post');
      expect(body.success).toBe(true);

      const waterfall = body.waterfall as Record<string, unknown>;
      expect(waterfall.step1BaseRate).toBe('10000.00 TRY');
      expect(waterfall.step2EarlyBirdDiscount).toBe('1500.00 TRY');
      expect(waterfall.step5NetAccommodationBase).toBe('8500.00 TRY');
      expect(waterfall.step6KonaklamaVergisi).toBe('170.00 TRY'); // 2% on 8,500
      expect(waterfall.step7Kdv).toBe('850.00 TRY'); // 10% on 8,500
      expect(waterfall.step8GrossFolioTotal).toBe('9520.00 TRY'); // 8500 + 170 + 850

      const posting = body.postingResult as Record<string, unknown>;
      expect(posting.routedWindowId).toBeDefined();
      expect(posting.vukLinesCount).toBe(4); // 120 (Debit) vs 600 (Credit) + 391 (KDV) + 360 (KV)
      expect(posting.usaliVoucherHeaderId).toBeDefined();
      expect(folioBroadcast).toBe(true);
    });

    it('workflows/folio-waterfall-post rejects posting with 400 when window VKN mismatches seller VKN', async () => {
      // First, register window with Clinic VKN 9990002222
      gateway.folioTaxEngine.folioEngine.registerWindow({
        folioWindowId: 'WIN-CLINIC-EXCLUSIVE',
        reservationId: 'RES-802',
        windowNumber: 3,
        windowPurpose: 'W3_MEDICAL_CLINIC_13L',
        sellerVknId: '9990002222',
        windowStatus: 'OPEN',
        currentBalance: Money.zero('TRY'),
      });

      // Attempt to post Hotel VKN 9990001111 transaction directly to Clinic window
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/folio-waterfall-post',
        headers: {},
        body: {
          folioId: 'RES-802',
          windowId: 'WIN-CLINIC-EXCLUSIVE',
          sellerVkn: '9990001111', // Mismatch!
          baseContractRate: Money.from(5000, 'TRY'),
        },
      });

      expect(res.status).toBe(400);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('VKN_WINDOW_MISMATCH');
      expect(body.message).toContain('strictly bound to Seller VKN 9990002222');
    });

    // -------------------------------------------------------------------------
    // Workflow 3: pos-wristband-charge
    // -------------------------------------------------------------------------
    it('workflows/pos-wristband-charge executes NFC floor limit check, POS settlement, and creates course-paced KDS ticket', async () => {
      let kdsFired = false;
      sseHub.subscribe('kds-station-events', (frame) => {
        if (frame.includes('KDS_TICKET_FIRED')) {
          kdsFired = true;
        }
      });

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/pos-wristband-charge',
        headers: {},
        body: {
          checkId: 'CHK-DINER-001',
          wristbandId: 'WB-NFC-771',
          outletId: 'OUTLET-FNB-01',
          outletVknId: '9990001111',
          tableNumber: 'Table 7',
          chargeMoney: Money.from(250, 'TRY'),
          balanceMoney: Money.from(600, 'TRY'),
          isAlcoholic: false,
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.workflow).toBe('pos-wristband-charge');
      expect(body.success).toBe(true);

      const settlement = body.settlement as Record<string, unknown>;
      expect(settlement.approved).toBe(true);
      expect(settlement.remainingBalanceTry).toBe('350.00'); // 600 - 250

      const kdsTicket = body.kdsTicket as Record<string, unknown>;
      expect(kdsTicket.ticketId).toBe('kds_CHK-DINER-001');
      expect(kdsTicket.status).toBe('FIRED_TO_STATION');
      expect(kdsTicket.tableNumber).toBe('Table 7');
      expect(kdsFired).toBe(true);
    });

    it('workflows/pos-wristband-charge blocks alcohol charge for minor guest under 18 years', async () => {
      const now = new Date();
      // Minor guest: 16 years old
      const minorBirthDate = new Date(now.getFullYear() - 16, now.getMonth(), now.getDate());

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/pos-wristband-charge',
        headers: {},
        body: {
          checkId: 'CHK-BAR-002',
          wristbandId: 'WB-MINOR-16',
          chargeMoney: Money.from(180, 'TRY'),
          balanceMoney: Money.from(500, 'TRY'),
          isAlcoholic: true,
          guestBirthDate: minorBirthDate.toISOString(),
        },
      });

      expect(res.status).toBe(400);
      const body = res.body as Record<string, unknown>;
      expect(body.error).toBe('POS_WRISTBAND_CHARGE_FAILED');
      expect(body.message).toContain('TAPDK_MINORS_ALCOHOL_PROHIBITED');
    });

    // -------------------------------------------------------------------------
    // Workflow 4: panoptesh-frontier-export
    // -------------------------------------------------------------------------
    it('workflows/panoptesh-frontier-export sanitizes payload, blocks prohibited KVKK tokens with 422, and stages valid structural export', async () => {
      // 1. Toxic payload containing forbidden KVKK token ('guest') within allowlisted section
      const toxicPayload = {
        PhysicalUnitStructure: [
          {
            id_structural_hash: 'hash-001',
            unitCategoryArchetype: 'HOTEL_ROOM',
            guest_name: 'Ahmet Yılmaz', // Forbidden token 'guest'!
          },
        ],
      };

      const resToxic = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/panoptesh-frontier-export',
        headers: {},
        body: {
          envelopeId: 'ENV-TOXIC-001',
          payload: toxicPayload,
        },
      });

      expect(resToxic.status).toBe(422);
      const bodyToxic = resToxic.body as Record<string, unknown>;
      expect(bodyToxic.status).toBe('ABORTED');
      expect(bodyToxic.isValid).toBe(false);
      expect((bodyToxic.prohibitedTokensFound as string[])).toContain('guest');

      // 2. Clean allowable structural payload
      const cleanPayload = {
        PhysicalUnitStructure: [
          {
            id_structural_hash: 'hash-002',
            unitCategoryArchetype: 'HOTEL_ROOM',
            lockOffDagDepth: 0,
            floorLevelBand: 'MID',
            netAreaM2Band: 'BAND_30_50',
            hasPrivateThermalTub: false,
            hasAccessibleDesign: true,
            standardHkEffortCredits: 1.5,
          },
        ],
      };

      const resClean = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/panoptesh-frontier-export',
        headers: {},
        body: {
          envelopeId: 'ENV-CLEAN-002',
          payload: cleanPayload,
        },
      });

      expect(resClean.status).toBe(200);
      const bodyClean = resClean.body as Record<string, unknown>;
      expect(bodyClean.success).toBe(true);
      expect(bodyClean.status).toBe('STAGED_FOR_INSPECTION');
      expect(bodyClean.isValid).toBe(true);
      expect(bodyClean.payloadSha256).toBeDefined();
    });

    // -------------------------------------------------------------------------
    // Workflow 5: ai-copilot-query
    // -------------------------------------------------------------------------
    const buildSignedStaffCookie = () =>
      mintSignedSessionToken({
        actorId: 'ACTOR-GM-PORTAL-01',
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
        stationId: 'STATION-FO-01',
        maxApprovalLimitTry: '1000000.00',
        issuedAtIso: new Date().toISOString(),
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
      });

    it('workflows/ai-copilot-query executes read-only ai_ro_* PostgreSQL query with signed staff cookie and zero canned telemetry', async () => {
      const unauthRes = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: {},
        body: {
          queryType: 'READ_ONLY_METRIC',
          metricCode: 'FO_ARRIVAL_READ',
        },
      });
      expect(unauthRes.status).toBe(401);

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { cookie: buildSignedStaffCookie() },
        body: {
          queryType: 'READ_ONLY_METRIC',
          metricCode: 'FO_ARRIVAL_READ',
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.status).toBe('OK');
      expect(body.permitted).toBe(true);
      expect(body.metricCode).toBe('FO_ARRIVAL_READ');

      const data = body.data as Record<string, unknown>;
      expect(data.view).toBe('ai_ro_fd_arrival_readiness');
      expect(Array.isArray(data.rows)).toBe(true);
      expect(String(data.executedCanonicalSql)).toContain('FROM ai_ro_fd_arrival_readiness');
      expect('sampleValueDecimal' in data).toBe(false);
      expect(JSON.stringify(data)).not.toContain('10000000146');
    });

    it('workflows/ai-copilot-query blocks action proposal with 403 when tainted by untrusted free text', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { cookie: buildSignedStaffCookie() },
        body: {
          queryType: 'ACTION_PROPOSAL',
          actionKey: 'FO_PROPOSE_SWAP',
          isTaintedByUntrustedFreeText: true, // Indirect prompt injection detected
          proposalPayload: {
            roomNumber: '101',
          },
        },
      });

      expect(res.status).toBe(403);
      const body = res.body as Record<string, unknown>;
      expect(body.status).toBe('REFUSED');
      expect(body.code).toBe('PROMPT_INJECTION_TAINT_BLOCK');
      expect(body.message).toBe('omnibox.refusal');
    });

    it('workflows/ai-copilot-query stages clean action proposal into PostgreSQL public.ai_action_proposal via stage_ai_action_proposal', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { cookie: buildSignedStaffCookie() },
        body: {
          queryType: 'ACTION_PROPOSAL',
          actionKey: 'FO_PROPOSE_SWAP',
          isTaintedByUntrustedFreeText: false,
          proposalPayload: {
            roomNumber: '105',
            guestName: 'Safe Proposal',
          },
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
      expect(body.status).toBe('PROPOSED');
      expect(body.stagedProposalStatus).toBe('PENDING_HUMAN_APPROVAL');
      expect(String(body.proposalId)).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(body.actionKey).toBe('FO_PROPOSE_SWAP');

      const data = body.data as Record<string, unknown>;
      expect(data.storedFunction).toBe('stage_ai_action_proposal');

      // Verify proposal row persisted in PostgreSQL public.ai_action_proposal
      const tenantUuid = toDeterministicUuid('tenant', 'default-tenant');
      const pgDriver = getSharedPostgresPoolDriver();
      const dbRow = await pgDriver.withTenantTransaction(tenantUuid, async (client) => {
        const q = await client.query<{ proposal_id: string; approval_status: string }>(
          'SELECT proposal_id::text, approval_status FROM public.ai_action_proposal WHERE proposal_id = $1::uuid',
          [body.proposalId],
        );
        return q.rows[0];
      });
      expect(dbRow).toBeDefined();
      expect(dbRow?.proposal_id).toBe(body.proposalId);
      expect(dbRow?.approval_status).toBe('PENDING_HUMAN_APPROVAL');
    });
  });

  // ===========================================================================
  // SECTION 4: EdgeSseEventStreamHub SSE Broadcasting & Last-Event-ID Replay
  // ===========================================================================
  describe('4. EdgeSseEventStreamHub Broadcasting & Reconnection Resilience', () => {
    it('formats canonical data: {...}\\n\\n SSE frames and broadcasts to active subscribers', () => {
      const frames: string[] = [];
      const unsubscribe = sseHub.subscribe('god-view-telemetry', (frame) => {
        frames.push(frame);
      });

      const eventId = sseHub.publish('god-view-telemetry', 'WIDGET_REFRESH', {
        widgetId: 'W01',
        activeOccupancyPct: '78.5',
      });

      expect(frames).toHaveLength(1);
      const rawFrame = frames[0]!;
      expect(rawFrame).toContain(`id: ${eventId}`);
      expect(rawFrame).toContain('event: WIDGET_REFRESH');
      expect(rawFrame).toContain('data: {"activeOccupancyPct":"78.5","widgetId":"W01"}');
      expect(rawFrame.endsWith('\n\n')).toBe(true);

      unsubscribe();
      expect(sseHub.getSubscriberCount('god-view-telemetry')).toBe(0);
    });

    it('replays missed buffered events in strict order on reconnection using Last-Event-ID', () => {
      const topic = 'hardware-lan-bridge';

      // Publish 3 events before subscriber connects
      const id1 = sseHub.publish(topic, 'PRINTER_ONLINE', { printerId: 'PRN-01' });
      const id2 = sseHub.publish(topic, 'SCALE_TARED', { scaleId: 'SCL-01' });
      const id3 = sseHub.publish(topic, 'CASH_DRAWER_OPENED', { drawerId: 'DRW-01' });

      // Subscriber reconnects with Last-Event-ID = id1
      // Should replay id2 and id3 in order!
      const receivedFrames: string[] = [];
      sseHub.subscribe(
        topic,
        (frame) => {
          receivedFrames.push(frame);
        },
        id1,
      );

      expect(receivedFrames).toHaveLength(2);
      expect(receivedFrames[0]).toContain(`id: ${id2}`);
      expect(receivedFrames[0]).toContain('event: SCALE_TARED');
      expect(receivedFrames[1]).toContain(`id: ${id3}`);
      expect(receivedFrames[1]).toContain('event: CASH_DRAWER_OPENED');
    });

    it('isolates subscriptions across distinct topics without cross-topic leakage', () => {
      const godViewFrames: string[] = [];
      const kdsFrames: string[] = [];

      sseHub.subscribe('god-view-telemetry', (f) => godViewFrames.push(f));
      sseHub.subscribe('kds-station-events', (f) => kdsFrames.push(f));

      sseHub.publish('god-view-telemetry', 'CAMPUS_UPDATE', { block: 'A1' });
      sseHub.publish('kds-station-events', 'EXPEDITE_ORDER', { table: 'T-10' });

      expect(godViewFrames).toHaveLength(1);
      expect(godViewFrames[0]).toContain('CAMPUS_UPDATE');
      expect(godViewFrames[0]).not.toContain('EXPEDITE_ORDER');

      expect(kdsFrames).toHaveLength(1);
      expect(kdsFrames[0]).toContain('EXPEDITE_ORDER');
      expect(kdsFrames[0]).not.toContain('CAMPUS_UPDATE');
    });
  });
});
