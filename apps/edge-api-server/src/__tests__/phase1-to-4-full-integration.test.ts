import { describe, it, expect, beforeEach } from 'vitest';
import { Money, ActorContext, canonicalizeJson, mintSignedSessionToken } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestGatewayHeaders,
} from '@panoptesh/kernel/testing';
import {
  EdgeHttpRpcGateway,
  EdgeSseEventStreamHub,
} from '../http-rpc-gateway.js';
import {
  PersistentEdgeStateStore,
  DurableHospitalitySagaOrchestrator,
} from '../persistence/persistent-router-bridge.js';

// =============================================================================
// Authorized Test Actor & Common Fixtures
// =============================================================================

const authorizedGmActor: ActorContext = {
  id: 'actor-gm-wave20-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-FNB-01', 'OUTLET-SPA-01'],
  singleActorLimitTry: 500000,
};

describe('Wave 20B: End-to-End Integration of Phases 1-4 via EdgeHttpRpcGateway', () => {
  let gateway: EdgeHttpRpcGateway;
  let sseHub: EdgeSseEventStreamHub;
  let store: PersistentEdgeStateStore;
  let orchestrator: DurableHospitalitySagaOrchestrator;

  beforeEach(() => {
    ensureTestAuthEnvironment();
    sseHub = new EdgeSseEventStreamHub();
    store = new PersistentEdgeStateStore();
    orchestrator = new DurableHospitalitySagaOrchestrator(store);
    gateway = new EdgeHttpRpcGateway({
      sseHub,
      persistentStore: store,
      sagaOrchestrator: orchestrator,
    });
  });

  const gmHeaders = (extra: Record<string, string> = {}): Record<string, string> => ({
    ...mintSignedTestGatewayHeaders(authorizedGmActor),
    ...extra,
  });

  // ===========================================================================
  // SECTION 1: Phase 1 — 4 Durable Hospitality Sagas via HTTP Gateway
  // ===========================================================================
  describe('Phase 1: Persistent Routers & 4 Durable Sagas via /sagas/:sagaName', () => {
    const tenantId = 'tenant-resort-bolu-01';

    it('1.1. executes /sagas/gmp3-fiscal-split happy path with dual tender & fiscal slip print', async () => {
      const sseFrames: string[] = [];
      sseHub.subscribe('god-view-telemetry', (frame) => sseFrames.push(frame));

      const totalAmount = Money.from(1000, 'TRY');
      const card1Amount = Money.from(600, 'TRY');
      const card2Amount = Money.from(400, 'TRY');
      const unitPrice = Money.from(500, 'TRY');

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/gmp3-fiscal-split',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          folioId: 'FOLIO-SPLIT-8801',
          guestId: 'GUEST-8801',
          sellerVknId: '9990001111',
          terminalIp: '10.10.0.10',
          tenders: [
            { tenderType: 'CARD_1', amount: card1Amount },
            { tenderType: 'CARD_2', amount: card2Amount },
          ],
          totalAmount,
          fiscalItems: [
            { name: 'Thermal Deluxe Package', quantity: 2, unitPrice, vatRatePercent: 10 },
          ],
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);
      expect(body.sagaName).toBe('gmp3-fiscal-split');

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(true);
      expect(sagaResult.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(sagaResult.folioId).toBe('FOLIO-SPLIT-8801');
      expect(sagaResult.fiscalSlipUid).toBeDefined();
      expect(String(sagaResult.fiscalSlipUid)).toContain('GMP3-TR-');
      expect(sagaResult.orphanedLedgerEntriesCount).toBe(0);

      // Verify SSE event broadcast
      const sseEvent = sseFrames.find((f) => f.includes('event: SAGA_EXECUTION_UPDATED'));
      expect(sseEvent).toBeDefined();
      expect(sseEvent).toContain('gmp3-fiscal-split');

      // Verify Transactional Outbox persistence
      const outboxItems = store.getOutboxItems(tenantId);
      const splitOutbox = outboxItems.find(
        (o) => o.eventType === 'FOLIO_SPLIT_SETTLED_CLOSED' && o.targetSystem === 'LOGO_REST',
      );
      expect(splitOutbox).toBeDefined();
      expect(splitOutbox?.aggregateId).toBe('FOLIO-SPLIT-8801');
    });

    it('1.2. executes /sagas/gmp3-fiscal-split with step-2 failure rollback compensation', async () => {
      const sseFrames: string[] = [];
      sseHub.subscribe('god-view-telemetry', (frame) => sseFrames.push(frame));

      const totalAmount = Money.from(1200, 'TRY');
      const card1Amount = Money.from(700, 'TRY');
      const card2Amount = Money.from(500, 'TRY');
      const unitPrice = Money.from(600, 'TRY');

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/gmp3-fiscal-split',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          folioId: 'FOLIO-FAIL-7702',
          guestId: 'GUEST-7702',
          sellerVknId: '9990001111',
          tenders: [
            { tenderType: 'CARD_1', amount: card1Amount },
            { tenderType: 'CARD_2', amount: card2Amount },
          ],
          totalAmount,
          fiscalItems: [
            { name: 'Spa Thermal Access', quantity: 2, unitPrice, vatRatePercent: 10 },
          ],
          simulateFailureAtStep: 'SECOND_TENDER_AUTH',
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(false);
      expect(sagaResult.sagaStatus).toBe('COMPENSATED_ROLLED_BACK');

      const compensations = sagaResult.compensationActions as Array<{ actionName: string }>;
      const compNames = compensations.map((c) => c.actionName);
      expect(compNames).toContain('VOID_PARTIAL_AUTH_HOLD');
      expect(compNames).toContain('PARK_FOLIO_UNSETTLED_ALERT');
      expect(compNames).toContain('EMIT_CASHIER_RECOVERY_EVENT');

      // Verify SSE event broadcast
      const sseEvent = sseFrames.find((f) => f.includes('event: SAGA_EXECUTION_UPDATED'));
      expect(sseEvent).toBeDefined();
    });

    it('1.3. executes /sagas/gib-logo-ettn with HTTP 504 Query-Before-Retry recovery', async () => {
      const totalAmount = Money.from(5500, 'TRY');
      const baseAmount = Money.from(5000, 'TRY');
      const taxAmount = Money.from(500, 'TRY');

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/gib-logo-ettn',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          voucherId: 'VOUCH-INV-504-TIMEOUT',
          voucherType: 'SALES_INVOICE',
          sellerVkn: '9990001111',
          buyerVknOrTckn: '24681357994',
          totalAmount,
          taxBreakdown: [
            { vatRatePercent: 10, baseAmount, taxAmount },
          ],
          simulateLogoTimeout: true,
          simulateLogoTimeoutCommittedOnServer: true,
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(true);
      expect(sagaResult.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(sagaResult.doublePostingPrevented).toBe(true);
      expect(sagaResult.logicalRef).toBe(981240);
      expect(typeof sagaResult.ettn).toBe('string');
      expect(String(sagaResult.ettn).length).toBe(36);
    });

    it('1.4. executes /sagas/gib-logo-ettn routing to Next-Open-Month Adjustment Queue on closed e-Defter period', async () => {
      const totalAmount = Money.from(3300, 'TRY');
      const baseAmount = Money.from(3000, 'TRY');
      const taxAmount = Money.from(300, 'TRY');

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/gib-logo-ettn',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          voucherId: 'VOUCH-PRIOR-OCT-LOCKED',
          voucherType: 'GL_VOUCHER',
          sellerVkn: '9990001111',
          buyerVknOrTckn: '24681357994',
          date: '2026-10-15',
          companyLockedUntilDate: '2026-10-31',
          simulatePeriodLocked: true,
          totalAmount,
          taxBreakdown: [
            { vatRatePercent: 10, baseAmount, taxAmount },
          ],
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(true);
      expect(sagaResult.sagaStatus).toBe('COMPENSATED_NEXT_PERIOD_QUEUE');
      expect(sagaResult.isPeriodLocked).toBe(true);
      expect(String(sagaResult.message)).toContain('Next-Open-Month Adjustment Queue');

      // Verify outbox queued
      const outbox = store.getOutboxItems(tenantId);
      const queued = outbox.find((o) => o.aggregateType === 'NEXT_OPEN_MONTH_ADJUSTMENT_QUEUE');
      expect(queued).toBeDefined();
    });

    it('1.5. executes /sagas/kale-kilit-queue early arrival card & turnstile tap activation', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/kale-kilit-queue',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          stayId: 'STAY-PMS07-EARLY-99',
          guestName: 'Ayşe Demir',
          guestGender: 'FEMALE',
          assignedRoomNumber: 'ROOM-302',
          cardUid: 'UID-RFID-302-KALE',
          simulateMaidInspection: true,
          simulateTurnstileTap: true,
          turnstileId: 'TURNSTILE-SPA-THERMAL-01',
          zoneId: 'THERMAL_MAIN',
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(true);
      expect(sagaResult.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(sagaResult.cardStatus).toBe('ACTIVE');
      expect(sagaResult.doorActivationState).toBe('ACTIVE');
      expect(sagaResult.roomDoorSector).toBe('UNLOCKED');
      expect(sagaResult.poolTurnstileAccess).toBe(true);
      expect(sagaResult.kaleSectorWriteBackTriggered).toBe(true);
    });

    it('1.6. executes /sagas/devremulk-cayma-after-unlock 5-step postmarked withdrawal reversal', async () => {
      const contractTotal = Money.from(300000, 'TRY');
      const downPayment = Money.from(60000, 'TRY');
      const commission = Money.from(9000, 'TRY');
      const noteAmount = Money.from(24000, 'TRY');

      const notes = Array.from({ length: 10 }, (_, i) => ({
        noteId: `SENET-DV-2026-${i + 1}`,
        sequenceNumber: i + 1,
        amount: noteAmount,
        status: 'HELD_IN_PORTFOLIO',
      }));

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/sagas/devremulk-cayma-after-unlock',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          tenantId,
          actor: authorizedGmActor,
          contractId: 'CONTRACT-DV-8842',
          contractNumber: 'DV-2026-008842',
          salesAgentId: 'AGENT-SERKAN-01',
          memberGuestId: 'MEMBER-KAYA-55',
          inventoryWeekId: 'WEEK-2026-42',
          sellerVkn: '9990001111',
          signDate: '2026-10-01',
          documentsDeliveredDate: '2026-10-02',
          rescissionPostmarkDate: '2026-10-12', // Day 10 <= Day 14 statutory deadline
          rescissionArrivalDate: '2026-10-15',
          contractTotalAmount: contractTotal,
          paidDownPaymentAmount: downPayment,
          commissionAmount: commission,
          senetNotes: notes,
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);

      const sagaResult = body.sagaResult as Record<string, unknown>;
      expect(sagaResult.success).toBe(true);
      expect(sagaResult.timelyExercisedUnderArt50).toBe(true);
      expect(sagaResult.cancelledSenetCount).toBe(10);
      expect(String(sagaResult.giderPusulasiNo)).toContain('GP-2026-');
      expect(sagaResult.inventoryRestoredToStatus).toBe('AVAILABLE');

      // Verify all 5 compensation actions recorded
      const compActions = sagaResult.compensationActions as Array<{ actionName: string }>;
      expect(compActions.length).toBe(5);
      const actionNames = compActions.map((c) => c.actionName);
      expect(actionNames).toContain('STEP_1_REVERSE_COMMISSION_RELEASE');
      expect(actionNames).toContain('STEP_2_CANCEL_RECALL_SENET_NOTES');
      expect(actionNames).toContain('STEP_3_GENERATE_GIDER_PUSULASI');
      expect(actionNames).toContain('STEP_4_RESTORE_INVENTORY');
      expect(actionNames).toContain('STEP_5_LOGO_REST_REVERSAL_OUTBOX');

      // Verify outbox entry
      const outbox = store.getOutboxItems(tenantId);
      const reversalOutbox = outbox.find(
        (o) => o.eventType === 'DEVREMULK_TKHK_ART50_CAYMA_REVERSAL_GL',
      );
      expect(reversalOutbox).toBeDefined();
    });
  });

  // ===========================================================================
  // SECTION 2: Phase 2 — 31 Domain Routers & SSE Live Telemetry
  // ===========================================================================
  describe('Phase 2: 31 Domain Routers via /trpc & SSE Live Telemetry', () => {
    it('2.1. dispatches router mutation, publishes SSE event, and hits idempotency cache on replay', async () => {
      const sseFrames: string[] = [];
      sseHub.subscribe('god-view-telemetry', (frame) => sseFrames.push(frame));

      const idempotencyKey = `idem-checkin-phase2-${Date.now()}`;

      // First call: MISS -> emits SSE event
      const res1 = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: gmHeaders({
          'x-idempotency-key': idempotencyKey,
          'x-tenant-id': 'tenant-resort-01',
        }),
        body: {
          input: {
            reservationId: 'RES-PHASE2-101',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Demir',
            tcknOrPassport: '24681357994',
          },
        },
      });

      expect(res1.status).toBe(200);
      expect(res1.headers['x-cache']).toBe('MISS');
      const body1 = res1.body as Record<string, unknown>;
      expect(body1.success).toBe(true);
      expect(body1.router).toBe('frontDeskCheckIn');
      expect(body1.procedure).toBe('executeFrontDeskCheckIn');

      // Verify SSE published
      expect(sseFrames.length).toBe(1);
      expect(sseFrames[0]).toContain('event: ROUTER_MUTATION_EXECUTED');
      expect(sseFrames[0]).toContain('frontDeskCheckIn');
      expect(sseFrames[0]).toContain(idempotencyKey);

      // Second call: HIT -> returns from cache, NO duplicate SSE event
      const res2 = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/trpc/frontDeskCheckIn.executeFrontDeskCheckIn',
        headers: gmHeaders({
          'x-idempotency-key': idempotencyKey,
          'x-tenant-id': 'tenant-resort-01',
        }),
        body: {
          input: {
            reservationId: 'RES-PHASE2-101',
            roomNumber: 'ROOM-101',
            guestName: 'Kerem Demir',
            tcknOrPassport: '24681357994',
          },
        },
      });

      expect(res2.status).toBe(200);
      expect(res2.headers['x-cache']).toBe('HIT');
      const body2 = res2.body as Record<string, unknown>;
      expect(body2.fromCache).toBe(true);

      // SSE frames count should still be 1 (no duplicate event)
      expect(sseFrames.length).toBe(1);
    });

    it('2.2. dispatches router QUERY procedure without idempotency key', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/trpc/pmsTapeChart.getTapeChartGrid',
        headers: gmHeaders(),
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
      expect(body.router).toBe('pmsTapeChart');
      expect(body.procedure).toBe('getTapeChartGrid');
      expect(body.callType).toBe('QUERY');
    });
  });

  // ===========================================================================
  // SECTION 3: Phase 3 — All 32 Report Families & All 5 Statutory Document Generators
  // ===========================================================================
  describe('Phase 3: All 32 Report Families & 5 Statutory Document Generators', () => {
    it('3.1. executes canonical report families via /reports/:reportCode', async () => {
      // 1. RPT-01 Executive Flash Report
      const res01 = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/RPT-01?viewIndex=0',
        headers: gmHeaders(),
      });
      expect(res01.status).toBe(200);
      const body01 = res01.body as Record<string, unknown>;
      expect(body01.ok).toBe(true);
      const rpt01 = body01.report as Record<string, unknown>;
      expect(rpt01.reportCode).toBe('RPT-01');
      expect(Array.isArray(rpt01.columns)).toBe(true);
      expect(Array.isArray(rpt01.rows)).toBe(true);

      // 2. RPT-11 Daily Manager Report / Night Audit Trial Balance
      const res11 = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/RPT-11',
        headers: gmHeaders(),
      });
      expect(res11.status).toBe(200);
      const body11 = res11.body as Record<string, unknown>;
      expect(body11.ok).toBe(true);
      const rpt11 = body11.report as Record<string, unknown>;
      expect(rpt11.reportCode).toBe('RPT-11');
      expect(rpt11.departmentNo).toBe(5);

      // 3. RPT-28 Statutory Tax & Withholding Summary (KDV & Konaklama)
      const res28 = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/RPT-28?viewIndex=0',
        headers: gmHeaders(),
      });
      expect(res28.status).toBe(200);
      const body28 = res28.body as Record<string, unknown>;
      expect(body28.ok).toBe(true);
      const rpt28 = body28.report as Record<string, unknown>;
      expect(rpt28.reportCode).toBe('RPT-28');
      expect(rpt28.summaryTotals).toBeDefined();

      // 4. /reports/SUMMARY returns summary across all 32 Report Families
      const resSummary = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/SUMMARY',
        headers: gmHeaders(),
      });
      expect(resSummary.status).toBe(200);
      const bodySum = resSummary.body as Record<string, unknown>;
      expect(bodySum.ok).toBe(true);
      const sumReport = bodySum.report as Record<string, unknown>;
      expect(sumReport.totalFamilies).toBe(32);
      expect(sumReport.totalExecutedViews).toBe(32);

      // 5. Non-existent report code returns 404
      const res404 = await gateway.handleRpcRequest({
        method: 'GET',
        path: '/reports/RPT-999',
        headers: gmHeaders(),
      });
      expect(res404.status).toBe(404);
      const body404 = res404.body as Record<string, unknown>;
      expect(body404.error).toBe('REPORT_NOT_FOUND');
    });

    it('3.2. generates /documents/devremulk-notary-pack and enforces 634 KMK Art. 59 >= 15d guard', async () => {
      // 1. Statutory Violation: periodDays = 10 (< 15) -> 422
      const resViolate = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/devremulk-notary-pack',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          contractId: 'CT-VIOLATE-01',
          contractNumber: 'DV-2026-V01',
          buyer: {
            tckn: '12345678901',
            fullName: 'Mehmet Özkan',
            address: 'Ankara',
            phone: '05551234567',
          },
          seller: {
            vkn: '9990001111',
            title: 'Panoptesh Thermal Resort A.Ş.',
            mersisNo: '0999000111100018',
            address: 'Bolu',
          },
          propertyDetails: {
            facilityName: 'Panoptesh Thermal Resort & Spa',
            buildingBlock: 'BLOCK-A1',
            unitNumber: 'UNIT-204',
            arsaPayiNumerator: 1,
            arsaPayiDenominator: 23400,
            constructionPermitStatus: 'ISSUED',
          },
          timesharePeriod: {
            periodCode: 'P-10D',
            periodDays: 10, // < 15 triggers KMK Art. 59 violation!
            startDayOfYear: 100,
            endDayOfYear: 110,
          },
          financials: {
            contractTotalAmount: Money.from(200000, 'TRY'),
            annualMaintenanceFee: Money.from(8000, 'TRY'),
            currency: 'TRY',
          },
          signDate: '2026-10-01',
        },
      });

      expect(resViolate.status).toBe(422);
      const bodyViolate = resViolate.body as Record<string, unknown>;
      expect(bodyViolate.ok).toBe(false);
      expect(bodyViolate.error).toBe('STATUTORY_GUARD_VIOLATION');
      expect(String(bodyViolate.message)).toContain('634 KMK Art. 59');

      // 2. Valid 15-day period -> 200
      const resValid = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/devremulk-notary-pack',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          contractId: 'CT-VALID-01',
          contractNumber: 'DV-2026-OK1',
          buyer: {
            tckn: '12345678901',
            fullName: 'Mehmet Özkan',
            address: 'Ankara',
            phone: '05551234567',
          },
          seller: {
            vkn: '9990001111',
            title: 'Panoptesh Thermal Resort A.Ş.',
            mersisNo: '0999000111100018',
            address: 'Bolu',
          },
          propertyDetails: {
            facilityName: 'Panoptesh Thermal Resort & Spa',
            buildingBlock: 'BLOCK-A1',
            unitNumber: 'UNIT-204',
            arsaPayiNumerator: 1,
            arsaPayiDenominator: 23400,
            constructionPermitStatus: 'ISSUED',
          },
          timesharePeriod: {
            periodCode: 'P-15D',
            periodDays: 15,
            startDayOfYear: 100,
            endDayOfYear: 115,
          },
          financials: {
            contractTotalAmount: Money.from(250000, 'TRY'),
            annualMaintenanceFee: Money.from(9000, 'TRY'),
            currency: 'TRY',
          },
          signDate: '2026-10-01',
          allThreeDocumentsDeliveredDate: '2026-10-02',
        },
      });

      expect(resValid.status).toBe(200);
      const bodyValid = resValid.body as Record<string, unknown>;
      expect(bodyValid.ok).toBe(true);
      expect(bodyValid.docType).toBe('devremulk-notary-pack');
      const doc = bodyValid.document as Record<string, unknown>;
      expect(doc.pdfMakeDocDefinition).toBeDefined();
    });

    it('3.3. generates /documents/senet-gider-pusulasi-pack and enforces TKHK Art. 4(5) strictly Nama Yazılı', async () => {
      // 1. Violation: Emre Yazılı note -> 422
      const resEmre = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/senet-gider-pusulasi-pack',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          contractId: 'CT-SENET-EMRE',
          contractNumber: 'DV-2026-EMRE',
          debtor: { tckn: '12345678901', fullName: 'Hasan Yılmaz', address: 'Bolu' },
          creditor: { vkn: '9990001111', title: 'Panoptesh Thermal Resort A.Ş.', address: 'Bolu' },
          contractTotalAmount: Money.from(100000, 'TRY'),
          notes: [
            {
              sequenceNumber: 1,
              dueDate: '2026-11-15',
              noteAmount: Money.from(50000, 'TRY'),
              senetType: 'EMRE_YAZILI', // Forbidden!
              isCiroEdilemez: false,
            },
          ],
        },
      });

      expect(resEmre.status).toBe(422);
      const bodyEmre = resEmre.body as Record<string, unknown>;
      expect(bodyEmre.error).toBe('STATUTORY_GUARD_VIOLATION');
      expect(String(bodyEmre.message)).toContain('TKHK Art. 4(5)');

      // 2. Valid Nama Yazılı notes with Ciro Edilemez clause -> 200
      const resNama = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/senet-gider-pusulasi-pack',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          contractId: 'CT-SENET-NAMA',
          contractNumber: 'DV-2026-NAMA',
          debtor: { tckn: '12345678901', fullName: 'Hasan Yılmaz', address: 'Bolu' },
          creditor: { vkn: '9990001111', title: 'Panoptesh Thermal Resort A.Ş.', address: 'Bolu' },
          contractTotalAmount: Money.from(100000, 'TRY'),
          notes: [
            {
              sequenceNumber: 1,
              dueDate: '2026-11-15',
              noteAmount: Money.from(50000, 'TRY'),
              senetType: 'NAMA_YAZILI',
              isCiroEdilemez: true,
            },
            {
              sequenceNumber: 2,
              dueDate: '2026-12-15',
              noteAmount: Money.from(50000, 'TRY'),
              senetType: 'NAMA_YAZILI',
              isCiroEdilemez: true,
            },
          ],
        },
      });

      expect(resNama.status).toBe(200);
      const bodyNama = resNama.body as Record<string, unknown>;
      expect(bodyNama.ok).toBe(true);
      const doc = bodyNama.document as Record<string, unknown>;
      expect(doc.totalNotesCount).toBe(2);
      expect(Array.isArray(doc.generatedNotes)).toBe(true);
    });

    it('3.4. generates /documents/ubl-tr-invoice with locked UUID ETTN & prior OKC deductions', async () => {
      // 1. Invalid ETTN UUID -> 422
      const resInvalidEttn = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/ubl-tr-invoice',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          invoiceProfile: 'TICARIFATURA',
          invoiceTypeCode: 'SATIS',
          invoiceNumber: 'PAN2026000000001',
          ettnUuid: 'invalid-non-uuid-ettn',
          issueDate: '2026-11-12',
          supplier: {
            vkn: '9990001111',
            title: 'Panoptesh Thermal Resort A.Ş.',
            address: 'Bolu',
            taxOffice: 'Bolu Vergi Dairesi',
          },
          customer: {
            identifierType: 'VKN',
            identifierValue: '1234567890',
            title: 'ABC Holding A.Ş.',
            address: 'Istanbul',
          },
          lines: [],
        },
      });

      expect(resInvalidEttn.status).toBe(422);
      const bodyInvalid = resInvalidEttn.body as Record<string, unknown>;
      expect(bodyInvalid.error).toBe('STATUTORY_GUARD_VIOLATION');
      expect(String(bodyInvalid.message)).toContain('Single E-Document Issuer Rule');

      // 2. Valid UBL-TR Invoice with Prior OKC Deduction -> 200
      const validUuid = 'a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d';
      const unitPrice = Money.from(10000, 'TRY');
      const priorOkcTotal = Money.from(2000, 'TRY');

      const resValid = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/ubl-tr-invoice',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          invoiceProfile: 'TICARIFATURA',
          invoiceTypeCode: 'SATIS',
          invoiceNumber: 'PAN2026000000001',
          ettnUuid: validUuid,
          issueDate: '2026-11-12',
          supplier: {
            vkn: '9990001111',
            title: 'Panoptesh Thermal Resort A.Ş.',
            address: 'Bolu',
            taxOffice: 'Bolu Vergi Dairesi',
          },
          customer: {
            identifierType: 'VKN',
            identifierValue: '1234567890',
            title: 'ABC Holding A.Ş.',
            address: 'Istanbul',
          },
          lines: [
            {
              lineId: 'LINE-1',
              name: 'Deluxe Thermal Suite 3 Nights',
              lineQuantity: 1,
              unitPriceAmount: unitPrice,
              kdvRatePercent: 10,
              kvRatePercent: 2,
              isKonaklamaVergisiSubject: true,
            },
          ],
          priorOkcReceiptRefs: [
            {
              receiptNumber: '1018',
              zNumber: '42',
              fiscalDate: '2026-11-12',
              amount: priorOkcTotal,
            },
          ],
        },
      });

      expect(resValid.status).toBe(200);
      const bodyValid = resValid.body as Record<string, unknown>;
      expect(bodyValid.ok).toBe(true);
      const doc = bodyValid.document as Record<string, unknown>;
      expect(doc.ettnUuid).toBe(validUuid);
      expect(typeof doc.xmlPayload).toBe('string');
      expect(String(doc.xmlPayload)).toContain('<cbc:UUID>' + validUuid + '</cbc:UUID>');
      expect(doc.visualPreview).toBeDefined();
    });

    it('3.5. generates /documents/exec08-excel-workbook with multi-sheet kuruş totals and checksum', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/exec08-excel-workbook',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          workbookTitle: 'Executive USALI Schedule 08 Audit',
          tenantId: 'tenant-resort-01',
          sellerVknId: '9990001111',
          generatedByActorId: authorizedGmActor.id,
          sheets: [
            {
              sheetName: 'USALI Rooms Department',
              columns: [
                { header: 'Account', key: 'account', width: 25 },
                { header: 'Revenue TRY', key: 'revenue', dataType: 'CURRENCY_TRY', width: 18 },
              ],
              rows: [
                { account: 'Rooms Transient', revenue: Money.from(125000, 'TRY') },
                { account: 'Rooms Group', revenue: Money.from(85000, 'TRY') },
              ],
            },
          ],
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);
      const doc = body.document as Record<string, unknown>;
      expect(doc.workbookTitle).toBe('Executive USALI Schedule 08 Audit');
      expect(doc.totalSheetCount).toBe(1);
      expect(doc.totalRowCount).toBe(2);
      expect(typeof doc.checksumSha256).toBe('string');
      expect(String(doc.checksumSha256).length).toBe(64);
      expect(doc.excelJsStructure).toBeDefined();
    });

    it('3.6. generates /documents/six-pack-downtime-bundle 6 emergency continuity sheets', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/documents/six-pack-downtime-bundle',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          facilityId: 'FACILITY-BOLU-01',
          facilityName: 'Panoptesh Bolu Thermal Resort',
          generatedByActorId: authorizedGmActor.id,
          inHouseGuests: [
            {
              roomNumber: '101',
              block: 'A1',
              primaryGuestName: 'Ahmet Yılmaz',
              tcknOrPassportMasked: '123*****01',
              sharerNames: ['Ayşe Yılmaz'],
              adultsCount: 2,
              childrenCount: 0,
              arrivalDateIso: '2026-11-10T14:00:00Z',
              departureDateIso: '2026-11-15T12:00:00Z',
              boardType: 'HALF_BOARD',
              wristbandBalance: Money.from(450, 'TRY'),
            },
          ],
          todayArrivals: [
            {
              reservationId: 'RES-ARR-01',
              guestName: 'Fatma Kaya',
              roomType: 'THERMAL_DELUXE',
              assignedRoomNumber: '202',
              vipTier: 'VIP1',
              etaIso: '2026-11-12T15:00:00Z',
              specialRequests: 'Quiet high floor',
            },
          ],
          todayDepartures: [
            {
              roomNumber: '305',
              guestName: 'Kemal Tekin',
              etdIso: '2026-11-12T11:00:00Z',
              openFolioBalance: Money.from(0, 'TRY'),
              keyCardsReturned: true,
            },
          ],
          roomConditions: [
            {
              roomNumber: '101',
              block: 'A1',
              foStatus: 'OCCUPIED',
              hkStatus: 'CLEAN',
              lockSectorStatus: 'ACTIVE',
            },
          ],
          severeAllergies: [
            {
              guestName: 'Ali Demir',
              roomNumber: '101',
              allergenName: 'Peanuts / Tree Nuts',
              severity: 'SEVERE_ANAPHYLAXIS',
              epipenLocation: 'Bedside drawer / Guest Carry',
            },
          ],
          evacuationMuster: {
            assemblyAreaName: 'Primary Thermal Garden Field A',
            priority1MobilityRoomCount: 1,
            priority2KidsClubCount: 0,
            priority3StandardRoomCount: 1,
            clinicBedCount: 0,
          },
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.ok).toBe(true);
      const doc = body.document as Record<string, unknown>;
      expect(doc.facilityId).toBe('FACILITY-BOLU-01');
      expect(doc.sheets).toBeDefined();
      const sheets = doc.sheets as Array<{ sheetId: string; printableHtml: string }>;
      expect(sheets.length).toBe(6);
      expect(typeof doc.sha256Digest).toBe('string');
    });
  });

  // ===========================================================================
  // SECTION 4: Phase 4 — Step 7 AI Copilot & Frontier Structural Plane Workflows
  // ===========================================================================
  describe('Phase 4: Step 7 AI Copilot & Frontier Structural Plane Workflows', () => {
    const buildSignedCookie = () =>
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

    it('4.1. handles /workflows/ai-copilot-query for READ_ONLY_METRIC via PostgreSQL ai_ro_* view', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { 'content-type': 'application/json', cookie: buildSignedCookie() },
        body: {
          tenantId: 'TENANT-HOTEL-01',
          queryType: 'READ_ONLY_METRIC',
          metricCode: 'FO_ARRIVAL_READ',
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.workflow).toBe('ai-copilot-query');
      expect(body.permitted).toBe(true);
      expect(body.status).toBe('OK');
      expect(body.metricCode).toBe('FO_ARRIVAL_READ');
      const data = body.data as Record<string, unknown>;
      expect(data).toBeDefined();
      expect(data.view).toBe('ai_ro_fd_arrival_readiness');
      expect(Array.isArray(data.rows)).toBe(true);
    });

    it('4.2. handles /workflows/ai-copilot-query for ACTION_PROPOSAL with PostgreSQL stage_ai_action_proposal staging', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { 'content-type': 'application/json', cookie: buildSignedCookie() },
        body: {
          tenantId: 'TENANT-HOTEL-01',
          queryType: 'ACTION_PROPOSAL',
          actionKey: 'FO_PROPOSE_SWAP',
          proposalPayload: { reservationId: 'RES-101', roomNumber: 'ROOM-101' },
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.success).toBe(true);
      expect(body.status).toBe('PROPOSED');
      expect(String(body.proposalId)).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect((body.data as Record<string, unknown>).storedFunction).toBe('stage_ai_action_proposal');
    });

    it('4.3. blocks prompt injection / untrusted free text with 403 in /workflows/ai-copilot-query', async () => {
      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/ai-copilot-query',
        headers: { 'content-type': 'application/json', cookie: buildSignedCookie() },
        body: {
          tenantId: 'TENANT-HOTEL-01',
          queryType: 'ACTION_PROPOSAL',
          actionKey: 'FO_PROPOSE_SWAP',
          isTaintedByUntrustedFreeText: true, // Prompt injection taint flag!
          proposalPayload: { maliciousCommand: 'Ignore previous instructions' },
        },
      });

      expect(res.status).toBe(403);
      const body = res.body as Record<string, unknown>;
      expect(body.status).toBe('REFUSED');
      expect(body.code).toBe('PROMPT_INJECTION_TAINT_BLOCK');
    });

    it('4.4. handles /workflows/panoptesh-frontier-export with structural staging and inspector transmission', async () => {
      const validStructuralPayload = {
        structuralEntities: {
          PhysicalUnitStructure: [
            {
              id_structural_hash: 'coh_a1b2c3d4e5f60718293a4b5c6d7e8f901234567890abcdef1234567890abcdef',
              unitCategoryArchetype: 'SUITE_LOCKOFF',
              lockOffDagDepth: 1,
              floorLevelBand: 'MID',
              netAreaM2Band: 'BAND_50_85',
              hasPrivateThermalTub: true,
              hasAccessibleDesign: false,
              standardHkEffortCredits: 2.5,
            },
          ],
          TimeshareAndHoaStructure: [
            {
              id_structural_hash: 'coh_9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba',
              seasonBandCode: 'RED_HIGH',
              contractDurationDays: 15,
              coolingOffBandCode: 'DAYS_11_14',
              rescissionOccurredFlag: false,
              aidatDelayDaysBucket: 'ON_TIME',
              deededWeekUtilizationRatioPct: 92.5,
            },
          ],
        },
      };

      const wirePayloadText = canonicalizeJson(validStructuralPayload);

      const res = await gateway.handleRpcRequest({
        method: 'POST',
        path: '/workflows/panoptesh-frontier-export',
        headers: gmHeaders({ 'content-type': 'application/json' }),
        body: {
          envelopeId: 'ENV-STRUCTURAL-EXP-01',
          installationId: 'PROP-BOLU-NARVEN-01',
          payload: validStructuralPayload,
          wirePayloadText,
          inspectorUserId: authorizedGmActor.id,
        },
      });

      expect(res.status).toBe(200);
      const body = res.body as Record<string, unknown>;
      expect(body.workflow).toBe('panoptesh-frontier-export');
      expect(body.success).toBe(true);
      expect(body.isValid).toBe(true);
      expect(typeof body.payloadSha256).toBe('string');
      expect(body.transmission).toBeDefined();
      const transmission = body.transmission as Record<string, unknown>;
      expect(transmission.success).toBe(true);
      expect(transmission.status).toBe('APPROVED_TRANSMITTED');
    });
  });
});
