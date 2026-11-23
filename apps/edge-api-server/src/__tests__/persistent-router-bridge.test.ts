import { describe, it, expect, beforeEach } from 'vitest';
import { Money, ActorContext } from '@panoptesh/kernel';
import {
  DOMAIN_ROUTER_REGISTRY,
  CanonicalDomainRouterKey,
} from '../routers/domain-routers.js';
import {
  PersistentEdgeStateStore,
  DurableHospitalitySagaOrchestrator,
  executePersistentRouterRpc,
  ROUTER_OUTBOX_EMISSION_MAP,
} from '../persistence/persistent-router-bridge.js';

// =============================================================================
// Test Actor & Tenant Fixtures
// =============================================================================

const authorizedGmActor: ActorContext = {
  id: 'actor-gm-persist-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: [
    'VKN-HOTEL-01',
    'VKN-HOA-01',
    '9990001111',
    '9990002222',
    '9990003333',
    '9990004444',
    '*',
  ],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-FNB-01'],
  singleActorLimitTry: 500000,
};

const restrictedVknActor: ActorContext = {
  id: 'actor-restricted-vkn-002',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: ['VKN-ONLY-HOTEL-01'],
  singleActorLimitTry: 100000,
};

describe('Wave 17B: Persistent Router Bridge & 4 Durable Recovery Sagas', () => {
  let store: PersistentEdgeStateStore;
  let orchestrator: DurableHospitalitySagaOrchestrator;

  beforeEach(() => {
    store = new PersistentEdgeStateStore();
    orchestrator = new DurableHospitalitySagaOrchestrator(store);
  });

  // ===========================================================================
  // 1. All 31 Canonical Domain Routers (62/62 Procedures) Persistent RPC
  // ===========================================================================
  describe('1. 31 Canonical Domain Routers (62/62 Procedures) Persistence & Outbox Emission', () => {
    const tenantId = 'tenant-resort-001';

    it('verifies that all 31 Canonical Domain Routers and 62 procedures execute and persist', async () => {
      const routerKeys = Object.keys(DOMAIN_ROUTER_REGISTRY) as CanonicalDomainRouterKey[];
      expect(routerKeys.length).toBe(31);

      const MAKER_CHECKER_ACTIONS = new Set([
        'EXEC_TOGGLE_MUTATE',
        'FIN_REBATE_POST',
        'TS_CONTRACT_EXECUTE',
        'FO_PROPOSE_SWAP',
      ]);

      let totalExecutedProcedures = 0;
      let totalMutationProcedures = 0;
      let totalQueryProcedures = 0;

      for (const routerKey of routerKeys) {
        const routerDef = DOMAIN_ROUTER_REGISTRY[routerKey];
        const procEntries = Object.entries(routerDef.procedures);
        expect(procEntries.length).toBe(2); // 1 QUERY + 1 MUTATION

        for (const [procName, procDef] of procEntries) {
          totalExecutedProcedures++;
          const isMutation = procDef.callType === 'MUTATION';
          if (isMutation) totalMutationProcedures++;
          else totalQueryProcedures++;

          const idempotencyKey = isMutation
            ? `idem_${routerKey}_${procName}_${Date.now()}_${Math.random()}`
            : undefined;

          const effectivePermissionKey = MAKER_CHECKER_ACTIONS.has(procDef.defaultPermissionKey)
            ? (MAKER_CHECKER_ACTIONS.has(routerDef.defaultPermissionKey)
                ? 'FIN_AUDIT_VERIFY'
                : routerDef.defaultPermissionKey)
            : procDef.defaultPermissionKey;

          const response = await executePersistentRouterRpc(
            {
              tenantId,
              router: routerKey,
              procedure: procName,
              callType: procDef.callType,
              actor: authorizedGmActor,
              permissionKey: effectivePermissionKey,
              sellerVknId: 'VKN-HOTEL-01',
              scopeContext: { vknId: 'VKN-HOTEL-01' },
              ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
              input: {
                testEcho: true,
                routerName: routerKey,
                procedureName: procName,
                ...(routerKey === 'frontDeskCheckIn' && isMutation
                  ? {
                      reservationId: 'RES-901',
                      guestName: 'Kerem Kaya',
                      tcknOrPassport: '24681357994',
                    }
                  : {}),
              },
            },
            { persistentStore: store },
          );

          expect(
            response.success,
            `Router ${routerKey}.${procName} (${procDef.callType}) must execute successfully`,
          ).toBe(true);

          expect(response.persistenceMeta).toBeDefined();
          expect(response.persistenceMeta?.tenantId).toBe(tenantId);

          if (isMutation) {
            expect(response.persistenceMeta?.persisted).toBe(true);
            expect(response.persistenceMeta?.journalEntryId).toBeTruthy();

            // Check if router is one of the 7 designated outbox routers
            const expectedOutboxSystems = ROUTER_OUTBOX_EMISSION_MAP[routerKey] ?? [];
            expect(response.persistenceMeta?.outboxEventsEmitted).toEqual(expectedOutboxSystems);
          } else {
            expect(response.persistenceMeta?.persisted).toBe(false);
            expect(response.persistenceMeta?.outboxEventsEmitted).toEqual([]);
          }
        }
      }

      expect(totalExecutedProcedures).toBe(62);
      expect(totalMutationProcedures).toBe(31);
      expect(totalQueryProcedures).toBe(31);

      // Verify that all 31 mutation calls were recorded into the mutation journal
      const journalRecords = store.getMutationJournal(tenantId);
      expect(journalRecords.length).toBe(31);

      // Verify cryptographic RFC 6962 integrity of mutation journal
      const isJournalValid = store.verifyJournalIntegrity(tenantId);
      expect(isJournalValid).toBe(true);

      // Verify automatic outbox items were emitted for the 7 designated routers
      const outboxItems = store.getOutboxItems(tenantId);
      // frontDeskCheckIn(1) + folioBilling(2) + nightAudit(2) + logoAndGibOutbox(2) + reservationCrs(1) + cityLedgerAr(2) + kurFarkiSettlement(1) = 11 items
      expect(outboxItems.length).toBe(11);

      // Verify cryptographic RFC 6962 integrity of transactional outbox
      const isOutboxValid = store.verifyOutboxIntegrity(tenantId);
      expect(isOutboxValid).toBe(true);
    });

    it('enforces tenantId and VKN context isolation at the persistent router level', async () => {
      // 1. Missing tenantId -> rejected with MISSING_TENANT_ID
      const resMissingTenant = await executePersistentRouterRpc(
        {
          tenantId: '',
          router: 'folioBilling',
          procedure: 'getGuestFolioBalance',
          callType: 'QUERY',
          actor: authorizedGmActor,
          permissionKey: 'FO_FOLIO_ANOMALY',
        },
        { persistentStore: store },
      );
      expect(resMissingTenant.success).toBe(false);
      expect(resMissingTenant.error).toBe('MISSING_TENANT_ID');

      // 2. Unauthorized VKN context -> rejected with UNAUTHORIZED_VKN_CONTEXT
      const resUnauthorizedVkn = await executePersistentRouterRpc(
        {
          tenantId: 'tenant-hotel-alpha',
          router: 'folioBilling',
          procedure: 'getGuestFolioBalance',
          callType: 'QUERY',
          actor: restrictedVknActor,
          sellerVknId: 'VKN-UNAUTHORIZED-OTHER-HOTEL-99',
          permissionKey: 'FO_FOLIO_ANOMALY',
        },
        { persistentStore: store },
      );
      expect(resUnauthorizedVkn.success).toBe(false);
      expect(resUnauthorizedVkn.error).toBe('UNAUTHORIZED_VKN_CONTEXT');
    });
  });

  // ===========================================================================
  // 2. Cross-Tenant Isolation in PersistentEdgeStateStore
  // ===========================================================================
  describe('2. Cross-Tenant Isolation in PersistentEdgeStateStore', () => {
    it('proves complete isolation between Tenant A and Tenant B across journals, outboxes, and sagas', () => {
      const tenantA = 'tenant_hotel_narven_001';
      const tenantB = 'tenant_thermal_palace_002';

      // Record in Tenant A
      store.recordMutationJournalEntry(tenantA, {
        actorId: 'actor-a',
        sellerVknId: 'VKN-A',
        router: 'frontDeskCheckIn',
        procedure: 'executeFrontDeskCheckIn',
        idempotencyKey: 'idem-a-1',
        partitionId: 1,
        resultSnapshot: { checkedIn: true, tenant: 'A' },
        payloadSnapshot: { guestId: 'GUEST-A' },
      });

      store.enqueueOutboxItem(tenantA, {
        targetSystem: 'DUAL_KBS',
        aggregateType: 'CHECK_IN',
        aggregateId: 'CHK-A-1',
        eventType: 'KBS_GUEST_ARRIVED',
        idempotencyKey: 'otb-a-1',
        payload: { guest: 'A' },
      });

      store.saveSagaRecord(tenantA, {
        sagaId: 'saga-a-1',
        tenantId: tenantA,
        sagaType: 'GMP3_FISCAL_SAGA',
        status: 'COMPLETED_SUCCESS',
        currentStep: 'COMPLETED',
        stepsExecuted: [],
        compensationActions: [],
        sagaInput: { tenant: 'A' },
        createdAt: new Date().toISOString(),
      });

      // Record in Tenant B
      store.recordMutationJournalEntry(tenantB, {
        actorId: 'actor-b',
        sellerVknId: 'VKN-B',
        router: 'posTouchTerminal',
        procedure: 'closeAdisyonCheckToFolio',
        idempotencyKey: 'idem-b-1',
        partitionId: 2,
        resultSnapshot: { settled: true, tenant: 'B' },
        payloadSnapshot: { tableNo: 'T-12' },
      });

      // Tenant A should only see Tenant A's entries
      const journalA = store.getMutationJournal(tenantA);
      expect(journalA.length).toBe(1);
      expect(journalA[0]?.tenantId).toBe(tenantA);
      expect(journalA[0]?.actorId).toBe('actor-a');

      const outboxA = store.getOutboxItems(tenantA);
      expect(outboxA.length).toBe(1);
      expect(outboxA[0]?.tenantId).toBe(tenantA);

      const sagaA = store.getSagaRecord(tenantA, 'saga-a-1');
      expect(sagaA).toBeDefined();
      expect(sagaA?.tenantId).toBe(tenantA);

      // Tenant B should only see Tenant B's entries
      const journalB = store.getMutationJournal(tenantB);
      expect(journalB.length).toBe(1);
      expect(journalB[0]?.tenantId).toBe(tenantB);
      expect(journalB[0]?.actorId).toBe('actor-b');

      const outboxB = store.getOutboxItems(tenantB);
      expect(outboxB.length).toBe(0); // None enqueued for B

      const sagaB = store.getSagaRecord(tenantB, 'saga-a-1');
      expect(sagaB).toBeUndefined(); // Cannot see Tenant A's saga!

      // Both tenants have independent RFC 6962 hash chains
      expect(store.verifyJournalIntegrity(tenantA)).toBe(true);
      expect(store.verifyJournalIntegrity(tenantB)).toBe(true);
      expect(store.verifyOutboxIntegrity(tenantA)).toBe(true);
      expect(store.verifySagaIntegrity(tenantA)).toBe(true);
    });
  });

  // ===========================================================================
  // 3. Saga 1: executeGmp3FiscalSplitTenderSaga
  // ===========================================================================
  describe('3. Saga 1: executeGmp3FiscalSplitTenderSaga (Happy Path & Failure Recovery)', () => {
    const tenantId = 'tenant-narven-gmp3';

    it('executes multi-step split tender (CARD_1 + CARD_2 + CASH) happy path settlement', async () => {
      const totalAmount = Money.from('3500.00', 'TRY');
      const tenders = [
        {
          tenderType: 'CARD_1' as const,
          amount: Money.from('2000.00', 'TRY'),
          cardMaskedPan: '5400********1234',
        },
        {
          tenderType: 'CARD_2' as const,
          amount: Money.from('1000.00', 'TRY'),
          cardMaskedPan: '4543********5678',
        },
        {
          tenderType: 'CASH' as const,
          amount: Money.from('500.00', 'TRY'),
        },
      ];

      const fiscalItems = [
        {
          name: 'Thermal Suite Daily Accom.',
          quantity: 1,
          unitPrice: Money.from('3000.00', 'TRY'),
          vatRatePercent: 10,
        },
        {
          name: 'Private Hammam Access',
          quantity: 1,
          unitPrice: Money.from('500.00', 'TRY'),
          vatRatePercent: 20,
        },
      ];

      const result = await orchestrator.executeGmp3FiscalSplitTenderSaga({
        tenantId,
        actor: authorizedGmActor,
        folioId: 'FOLIO-2026-0042',
        guestId: 'GUEST-9901',
        sellerVknId: 'VKN-HOTEL-01',
        terminalIp: '10.10.0.10',
        tenders,
        totalAmount,
        fiscalItems,
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(result.fiscalSlipUid).toContain('GMP3-');
      expect(result.zReportNumber).toBeGreaterThanOrEqual(1);
      expect(result.receiptNumber).toBeGreaterThanOrEqual(1);
      expect(result.qrCodeData).toContain('https://gib.gov.tr/okc/qr?z=');
      expect(result.orphanedLedgerEntriesCount).toBe(0);
      expect(result.stepsExecuted.length).toBe(4);
      expect(result.compensationActions.length).toBe(0);

      // Verify saga was registered in durable store
      const sagaState = store.getSagaRecord(tenantId, result.sagaId);
      expect(sagaState).toBeDefined();
      expect(sagaState?.status).toBe('COMPLETED_SUCCESS');

      // Verify outbox item was enqueued for Logo REST
      const outbox = store.getOutboxItems(tenantId, { targetSystem: 'LOGO_REST' });
      expect(outbox.length).toBe(1);
      expect(outbox[0]?.eventType).toBe('FOLIO_SPLIT_SETTLED_CLOSED');
    });

    it('mid-flight failure at SECOND_TENDER_AUTH: runs all 3 compensating actions and transitions to COMPENSATED_ROLLED_BACK', async () => {
      const totalAmount = Money.from('2000.00', 'TRY');
      const tenders = [
        {
          tenderType: 'CARD_1' as const,
          amount: Money.from('1000.00', 'TRY'),
        },
        {
          tenderType: 'CARD_2' as const,
          amount: Money.from('1000.00', 'TRY'),
        },
      ];

      const fiscalItems = [
        {
          name: 'Spa Package',
          quantity: 1,
          unitPrice: Money.from('2000.00', 'TRY'),
          vatRatePercent: 20,
        },
      ];

      const result = await orchestrator.executeGmp3FiscalSplitTenderSaga({
        tenantId,
        actor: authorizedGmActor,
        folioId: 'FOLIO-FAIL-01',
        guestId: 'GUEST-9902',
        sellerVknId: 'VKN-HOTEL-01',
        terminalIp: '10.10.0.10',
        tenders,
        totalAmount,
        fiscalItems,
        simulateFailureAtStep: 'SECOND_TENDER_AUTH',
      });

      expect(result.success).toBe(false);
      expect(result.sagaStatus).toBe('COMPENSATED_ROLLED_BACK');
      expect(result.orphanedLedgerEntriesCount).toBe(0);
      expect(result.error).toContain('EFT-POS second card communication timeout');

      // Assert all 3 compensating actions were executed
      expect(result.compensationActions.length).toBe(3);
      const actionNames = result.compensationActions.map((c) => c.actionName);
      expect(actionNames).toContain('VOID_PARTIAL_AUTH_HOLD');
      expect(actionNames).toContain('PARK_FOLIO_UNSETTLED_ALERT');
      expect(actionNames).toContain('EMIT_CASHIER_RECOVERY_EVENT');

      // First card auth hold was voided
      expect(result.voidedAuthCode).toBeTruthy();

      // Verify durable state in store
      const sagaState = store.getSagaRecord(tenantId, result.sagaId);
      expect(sagaState?.status).toBe('COMPENSATED_ROLLED_BACK');
      expect(store.verifySagaIntegrity(tenantId)).toBe(true);
    });

    it('mid-flight failure at FISCAL_SLIP_PRINT: voids card holds, parks folio alert, and rolls back cleanly', async () => {
      const totalAmount = Money.from('1000.00', 'TRY');
      const tenders = [
        {
          tenderType: 'CARD_1' as const,
          amount: Money.from('1000.00', 'TRY'),
        },
      ];

      const result = await orchestrator.executeGmp3FiscalSplitTenderSaga({
        tenantId,
        actor: authorizedGmActor,
        folioId: 'FOLIO-FAIL-PRINT',
        guestId: 'GUEST-9903',
        sellerVknId: 'VKN-HOTEL-01',
        tenders,
        totalAmount,
        fiscalItems: [
          {
            name: 'Restaurant Bill',
            quantity: 1,
            unitPrice: Money.from('1000.00', 'TRY'),
            vatRatePercent: 10,
          },
        ],
        simulateFailureAtStep: 'FISCAL_SLIP_PRINT',
      });

      expect(result.success).toBe(false);
      expect(result.sagaStatus).toBe('COMPENSATED_ROLLED_BACK');
      expect(result.error).toContain('GMP-3 YN ÖKC Fiscal printer hardware failure');
      expect(result.orphanedLedgerEntriesCount).toBe(0);
      expect(result.compensationActions.some((a) => a.actionName === 'VOID_PARTIAL_AUTH_HOLD')).toBe(true);
      expect(result.compensationActions.some((a) => a.actionName === 'PARK_FOLIO_UNSETTLED_ALERT')).toBe(true);
      expect(result.compensationActions.some((a) => a.actionName === 'EMIT_CASHIER_RECOVERY_EVENT')).toBe(true);
    });
  });

  // ===========================================================================
  // 4. Saga 2: executeGibAndLogoEttnDualCommitSaga
  // ===========================================================================
  describe('4. Saga 2: executeGibAndLogoEttnDualCommitSaga (Happy Path, 504 Recovery & e-Defter Lock)', () => {
    const tenantId = 'tenant-narven-gib-logo';

    it('generates deterministic ETTN and commits dual GİB Special Integrator + Logo REST API vouchers', async () => {
      const voucherId = 'VOUCHER-INV-2026-901';
      const result = await orchestrator.executeGibAndLogoEttnDualCommitSaga({
        tenantId,
        actor: authorizedGmActor,
        voucherId,
        voucherType: 'SALES_INVOICE',
        sellerVkn: '9990001111',
        buyerVknOrTckn: '12345678901',
        totalAmount: Money.from('12000.00', 'TRY'),
        taxBreakdown: [
          {
            vatRatePercent: 10,
            baseAmount: Money.from('10000.00', 'TRY'),
            taxAmount: Money.from('1000.00', 'TRY'),
          },
          {
            vatRatePercent: 20,
            baseAmount: Money.from('1000.00', 'TRY'),
            taxAmount: Money.from('200.00', 'TRY'),
          },
        ],
        date: new Date('2026-11-12'),
        auxilCode: 'HOTEL_VUK',
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(result.ettn).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(result.docNumber.length).toBeLessThanOrEqual(32);
      expect(result.auxilCode.length).toBeLessThanOrEqual(10);
      expect(result.logicalRef).toBeGreaterThanOrEqual(0);

      // Verify both GIB_UBL_TR and LOGO_REST outbox events were recorded
      const outboxGib = store.getOutboxItems(tenantId, { targetSystem: 'GIB_UBL_TR' });
      expect(outboxGib.length).toBe(1);
      expect(['PENDING', 'ACKNOWLEDGED']).toContain(outboxGib[0]?.status);

      const outboxLogo = store.getOutboxItems(tenantId, { targetSystem: 'LOGO_REST' });
      expect(outboxLogo.length).toBe(1);
      expect(['PENDING', 'ACKNOWLEDGED']).toContain(outboxLogo[0]?.status);
    });

    it('handles Logo REST API HTTP 504 Gateway Timeout: executes Query-Before-Retry to prevent double posting', async () => {
      const voucherId = 'VOUCHER-TIMEOUT-504';

      // Simulation: Server actually created the record despite timeout
      const result = await orchestrator.executeGibAndLogoEttnDualCommitSaga({
        tenantId,
        actor: authorizedGmActor,
        voucherId,
        voucherType: 'SALES_INVOICE',
        sellerVkn: '9990001111',
        buyerVknOrTckn: '12345678901',
        totalAmount: Money.from('5000.00', 'TRY'),
        taxBreakdown: [],
        date: new Date('2026-11-12'),
        simulateLogoTimeout: true,
        simulateLogoTimeoutCommittedOnServer: true,
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(result.queryBeforeRetryExecuted).toBe(true);
      expect(result.doublePostingPrevented).toBe(true);
      expect(result.logicalRef).toBe(981240); // Adopted existing ref without double posting!
    });

    it('handles closed e-Defter period rejection: routes voucher to Next-Open-Month Adjustment Queue', async () => {
      const voucherId = 'VOUCHER-OCT-CLOSED';
      const voucherDate = new Date('2026-10-15');
      const companyLockedUntilDate = new Date('2026-10-31');

      const result = await orchestrator.executeGibAndLogoEttnDualCommitSaga({
        tenantId,
        actor: authorizedGmActor,
        voucherId,
        voucherType: 'SALES_INVOICE',
        sellerVkn: '9990001111',
        buyerVknOrTckn: '12345678901',
        totalAmount: Money.from('8000.00', 'TRY'),
        taxBreakdown: [],
        date: voucherDate,
        companyLockedUntilDate,
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPENSATED_NEXT_PERIOD_QUEUE');
      expect(result.isPeriodLocked).toBe(true);
      expect(result.adjustedPostingDate).toBeDefined();

      // Adjusted date must be 2026-11-01 (first day of next open month)
      const adjustedYear = result.adjustedPostingDate?.getUTCFullYear();
      const adjustedMonth = result.adjustedPostingDate?.getUTCMonth();
      const adjustedDay = result.adjustedPostingDate?.getUTCDate();
      expect(adjustedYear).toBe(2026);
      expect(adjustedMonth).toBe(10); // 10 is November in 0-indexed month
      expect(adjustedDay).toBe(1);

      // Verify outbox item was enqueued to NEXT_OPEN_MONTH_ADJUSTMENT_QUEUE
      const queueOutbox = store.getOutboxItems(tenantId, { targetSystem: 'LOGO_REST' });
      const queuedItem = queueOutbox.find((o) => o.aggregateType === 'NEXT_OPEN_MONTH_ADJUSTMENT_QUEUE');
      expect(queuedItem).toBeDefined();
      expect(queuedItem?.status).toBe('RETRY_SCHEDULED');
    });
  });

  // ===========================================================================
  // 5. Saga 3: executeKaleKilitEarlyArrivalQueueRoomSaga
  // ===========================================================================
  describe('5. Saga 3: executeKaleKilitEarlyArrivalQueueRoomSaga (PMS-07 Early Arrival & GX-04 Turnstile Tap)', () => {
    const tenantId = 'tenant-narven-kale';

    it('encodes early-arrival Queue Room card with pool access and door locked, then activates on turnstile tap', async () => {
      const stayId = 'STAY-EARLY-001';
      const roomNumber = 'UNIT-402';
      const cardUid = 'CARD-DESFIRE-01';

      // Full lifecycle simulation: encoding -> maid inspection -> thermal pool tap
      const result = await orchestrator.executeKaleKilitEarlyArrivalQueueRoomSaga(
        {
          tenantId,
          actor: authorizedGmActor,
          stayId,
          guestName: 'Fatma Yilmaz',
          guestGender: 'FEMALE',
          assignedRoomNumber: roomNumber,
          cardUid,
          usbBridgeWsUri: 'wss://127.0.0.1:9443',
        },
        {
          simulateMaidInspection: true,
          simulateTurnstileTap: true,
          turnstileId: 'GX-04-TURNSTILE-01',
          zoneId: 'THERMAL_MAIN',
        },
      );

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPLETED_SUCCESS');
      expect(result.poolTurnstileAccess).toBe(true);
      expect(result.roomDoorSector).toBe('UNLOCKED');
      expect(result.doorActivationState).toBe('ACTIVE');
      expect(result.cardStatus).toBe('ACTIVE');
      expect(result.kaleSectorWriteBackTriggered).toBe(true);
      expect(result.kaleSectorWriteBackPayloadHex).toBeTruthy();

      // Verify steps executed
      expect(result.stepsExecuted.length).toBe(3);
      expect(result.stepsExecuted[0]?.stepName).toBe('STEP_1_ENCODE_EARLY_CARD');
      expect(result.stepsExecuted[1]?.stepName).toBe('STEP_2_MAID_INSPECTION_COMPLETED');
      expect(result.stepsExecuted[2]?.stepName).toBe('STEP_3_TURNSTILE_TAP_SECTOR_WRITE_BACK');

      // Verify outbox event emitted
      const outbox = store.getOutboxItems(tenantId, { targetSystem: 'OTA_ARI' });
      expect(outbox.length).toBe(1);
      expect(outbox[0]?.eventType).toBe('KALE_SECTOR_WRITE_BACK_COMPLETED');
    });

    it('keeps door locked and status HELD_UNTIL_ROOM_READY when maid has not yet inspected the unit', async () => {
      const result = await orchestrator.executeKaleKilitEarlyArrivalQueueRoomSaga({
        tenantId,
        actor: authorizedGmActor,
        stayId: 'STAY-EARLY-WAITING',
        guestName: 'Mehmet Demir',
        guestGender: 'MALE',
        assignedRoomNumber: 'UNIT-305',
        cardUid: 'CARD-DESFIRE-02',
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('IN_FLIGHT');
      expect(result.cardStatus).toBe('HELD_UNTIL_ROOM_READY');
      expect(result.poolTurnstileAccess).toBe(true);
      expect(result.roomDoorSector).toBe('LOCKED');
      expect(result.doorActivationState).toBe('HELD_UNTIL_ROOM_READY');
      expect(result.kaleSectorWriteBackTriggered).toBe(false);
    });
  });

  // ===========================================================================
  // 6. Saga 4: executeDevremulkCaymaAfterUnlockSaga
  // ===========================================================================
  describe('6. Saga 4: executeDevremulkCaymaAfterUnlockSaga (TKHK Art. 50 Postmarked 14-Day Reversal)', () => {
    const tenantId = 'tenant-narven-timeshare';

    it('atomically executes all 5 compensating steps for postmarked Cayma notice arriving on Day 16', async () => {
      const signDate = new Date('2026-10-25');
      const documentsDeliveredDate = new Date('2026-10-25');
      // Day 14 was 2026-11-08
      const rescissionPostmarkDate = new Date('2026-11-07'); // Postmarked on Day 13 (Timely!)
      const rescissionArrivalDate = new Date('2026-11-10'); // Arrived at reception on Day 16 (After Day-14 unlock)

      const senetNotes = Array.from({ length: 24 }, (_, i) => ({
        noteId: `SNT-DVR-081-${i + 1}`,
        sequenceNumber: i + 1,
        amount: Money.from('10000.00', 'TRY'),
        status: 'ACTIVE_IN_VAULT',
      }));

      const result = await orchestrator.executeDevremulkCaymaAfterUnlockSaga({
        tenantId,
        actor: authorizedGmActor,
        contractId: 'DVR-2026-081',
        contractNumber: 'DVR-081',
        salesAgentId: 'AGENT-REP-07',
        memberGuestId: 'GUEST-MEMBER-33',
        inventoryWeekId: 'WEEK-TER-2027-W42',
        sellerVkn: '9990001111',
        signDate,
        documentsDeliveredDate,
        rescissionPostmarkDate,
        rescissionArrivalDate,
        contractTotalAmount: Money.from('240000.00', 'TRY'),
        paidDownPaymentAmount: Money.from('20000.00', 'TRY'),
        commissionAmount: Money.from('12000.00', 'TRY'),
        senetNotes,
      });

      expect(result.success).toBe(true);
      expect(result.sagaStatus).toBe('COMPENSATED_ROLLED_BACK');
      expect(result.timelyExercisedUnderArt50).toBe(true);

      // Verify all 5 compensating steps were recorded
      expect(result.compensationActions.length).toBe(5);
      const actionNames = result.compensationActions.map((a) => a.actionName);
      expect(actionNames).toContain('STEP_1_REVERSE_COMMISSION_RELEASE');
      expect(actionNames).toContain('STEP_2_CANCEL_RECALL_SENET_NOTES');
      expect(actionNames).toContain('STEP_3_GENERATE_GIDER_PUSULASI');
      expect(actionNames).toContain('STEP_4_RESTORE_INVENTORY');
      expect(actionNames).toContain('STEP_5_LOGO_REST_REVERSAL_OUTBOX');

      // 1. Commission was clawed back
      expect(result.commissionClawedBackTry).toContain('12000.00');

      // 2. All 24 Senet notes were cancelled
      expect(result.cancelledSenetCount).toBe(24);

      // 3. Statutory Gider Pusulası was issued
      expect(result.giderPusulasiNo).toContain('GP-2026-');
      expect(result.refundMandateAmountTry).toContain('20000.00');

      // 4. Deed week inventory was restored
      expect(result.inventoryRestoredToStatus).toBe('AVAILABLE');

      // 5. Logo REST reversal outbox entry was recorded
      expect(result.logoReversalOutboxId).toBeTruthy();

      const outboxLogo = store.getOutboxItems(tenantId, { targetSystem: 'LOGO_REST' });
      expect(outboxLogo.length).toBe(1);
      expect(outboxLogo[0]?.eventType).toBe('DEVREMULK_TKHK_ART50_CAYMA_REVERSAL_GL');

      // Verify audit trail integrity for tenant
      expect(store.verifySagaIntegrity(tenantId)).toBe(true);
      expect(store.verifyOutboxIntegrity(tenantId)).toBe(true);
    });

    it('rejects postmark date falling AFTER statutory Day 14 cooling-off deadline', async () => {
      const documentsDeliveredDate = new Date('2026-10-25');
      // Day 14 was 2026-11-08. Postmark on 2026-11-10 is Day 16 (LATE!)
      const latePostmarkDate = new Date('2026-11-10');

      await expect(
        orchestrator.executeDevremulkCaymaAfterUnlockSaga({
          tenantId,
          actor: authorizedGmActor,
          contractId: 'DVR-LATE-099',
          contractNumber: 'DVR-099',
          salesAgentId: 'AGENT-01',
          memberGuestId: 'GUEST-01',
          inventoryWeekId: 'WEEK-01',
          sellerVkn: '9990001111',
          signDate: documentsDeliveredDate,
          documentsDeliveredDate,
          rescissionPostmarkDate: latePostmarkDate,
          rescissionArrivalDate: new Date('2026-11-12'),
          contractTotalAmount: Money.from('100000.00', 'TRY'),
          paidDownPaymentAmount: Money.from('10000.00', 'TRY'),
          commissionAmount: Money.from('5000.00', 'TRY'),
          senetNotes: [],
        }),
      ).rejects.toThrow('TKHK Art. 50 Violation: Rescission postmark date');
    });
  });
});
