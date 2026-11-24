import { describe, it, expect, beforeEach } from 'vitest';
import type { ActorContext } from '@panoptesh/kernel';
import {
  DOMAIN_ROUTER_REGISTRY,
  type CanonicalDomainRouterKey,
  type EdgeRpcRequest,
} from '../routers/domain-routers.js';
import {
  executeEdgeRpcCall,
  IdempotencyStore,
  PartitionedAuditTrailLedger,
} from '../routers/domain-routers.js';
import {
  resetAllLiveRouterState,
  getRouterStateSynchronizer,
} from '../state/router-state-synchronizer.js';

// =============================================================================
// Test Actor Fixture
// =============================================================================

const testActor: ActorContext = {
  id: 'actor-gm-stateful-001',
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

const MAKER_CHECKER_ACTIONS = new Set([
  'EXEC_TOGGLE_MUTATE',
  'FIN_REBATE_POST',
  'TS_CONTRACT_EXECUTE',
  'FO_PROPOSE_SWAP',
]);

function getEffectivePermissionKey(router: CanonicalDomainRouterKey, procedure: string): string {
  const rMeta = DOMAIN_ROUTER_REGISTRY[router];
  const pMeta = rMeta?.procedures[procedure];
  return pMeta?.permissionKey ?? pMeta?.defaultPermissionKey ?? rMeta?.defaultPermissionKey ?? 'FO_FOLIO_POST';
}

describe('Wave 21B: 31-Router Stateful Synchronizer & Live Mutation Binding', () => {
  let idempotencyStore: IdempotencyStore;
  let auditLedger: PartitionedAuditTrailLedger;
  const tenantId = 'tenant-resort-stateful-01';

  beforeEach(() => {
    resetAllLiveRouterState();
    idempotencyStore = new IdempotencyStore();
    auditLedger = new PartitionedAuditTrailLedger();
  });

  // Helper to execute RPC via executeEdgeRpcCall with actor and tenant context
  async function callRpc(
    router: CanonicalDomainRouterKey,
    procedure: string,
    callType: 'QUERY' | 'MUTATION',
    input: Record<string, unknown> = {},
    permissionKey?: string,
  ): Promise<Record<string, unknown>> {
    const effectivePermissionKey = permissionKey ?? getEffectivePermissionKey(router, procedure);
    const req: EdgeRpcRequest = {
      router,
      procedure,
      callType,
      ...(callType === 'MUTATION' ? { idempotencyKey: `idem_${router}_${procedure}_${Date.now()}_${Math.random()}` } : {}),
      actor: testActor,
      permissionKey: effectivePermissionKey,
      scopeContext: {
        vknId: '9990001111',
        ...(MAKER_CHECKER_ACTIONS.has(effectivePermissionKey)
          ? { checkerApprovedByActorId: 'actor-checker-cfo-02' }
          : {}),
      },
      input: { ...input, tenantId },
    };

    const res = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
    expect(res.success, `RPC ${router}.${procedure} failed with error: ${res.error}`).toBe(true);
    return res.data as Record<string, unknown>;
  }

  // ===========================================================================
  // 1. PMS Tape Chart Room Allocation Mutation -> Tape Chart Grid Query
  // ===========================================================================
  it('1. Mutating via pmsTapeChart.assignRoomAllocation updates subsequent getTapeChartGrid queries', async () => {
    const sync = getRouterStateSynchronizer(tenantId);
    const initialRev = sync.liveStateRevision;

    // Mutate room allocation
    const allocData = await callRpc('pmsTapeChart', 'assignRoomAllocation', 'MUTATION', {
      reservationId: 'RES-TAPE-8821',
      targetUnitId: 'UNIT-CH-100A',
      hkConditionStatus: 'INSPECTED',
    });

    expect(allocData.liveStateRevision).toBe(initialRev + 1);
    expect(allocData.assignedUnitId).toBe('UNIT-CH-100A');
    expect(allocData.foOccupancyStatus).toBe('OCCUPIED');

    // Query tape chart grid
    const gridData = await callRpc('pmsTapeChart', 'getTapeChartGrid', 'QUERY', {
      stayDates: ['2026-11-12', '2026-11-13'],
    });

    expect(gridData.liveStateRevision).toBe(initialRev + 1);
    const units = gridData.units as Array<Record<string, unknown>>;
    expect(Array.isArray(units)).toBe(true);

    const unit100A = units.find((u) => u['unitId'] === 'UNIT-CH-100A');
    expect(unit100A).toBeDefined();
    expect(unit100A!['foOccupancyStatus']).toBe('RESERVED');
    expect(unit100A!['assignedReservationId']).toBe('RES-TAPE-8821');

    // Parent unit UNIT-PAR-100 is coupled and locked
    const parent100 = units.find((u) => u['unitId'] === 'UNIT-PAR-100');
    expect(parent100).toBeDefined();
    expect(parent100!['foOccupancyStatus']).toBe('RESERVED');
    expect(parent100!['lockOffCoupled']).toBe(true);

    // Live allocations array reflects the allocation
    const allocs = gridData.liveAllocations as Array<Record<string, unknown>>;
    expect(allocs.length).toBeGreaterThanOrEqual(1);
    expect(allocs.some((a) => a['reservationId'] === 'RES-TAPE-8821')).toBe(true);
  });

  // ===========================================================================
  // 2. Cross-Department Check-In Ripple
  // ===========================================================================
  it('2. Cross-department Check-In ripple: reservationCrs -> frontDeskCheckIn updates pmsTapeChart, folioBilling, and logoAndGibOutbox', async () => {
    // 1. Create reservation
    const bookingRes = await callRpc('reservationCrs', 'createReservationBooking', 'MUTATION', {
      arrivalDate: '2026-11-12',
      departureDate: '2026-11-15',
      adultCount: 2,
      baseContractRate: '8000.00',
      categoryCode: 'STD_ROOM_A',
    });

    const createdResId = bookingRes.reservationId as string;
    expect(createdResId).toBeTruthy();

    // 2. Execute Check-In for this reservation and room ROOM-101
    const checkInRes = await callRpc('frontDeskCheckIn', 'executeFrontDeskCheckIn', 'MUTATION', {
      reservationId: createdResId,
      roomNumber: 'ROOM-101',
      guestName: 'Deniz Arslan',
      tcknOrPassport: '37412895436',
      jurisdiction: 'JANDARMA',
      facilityCode: '14008921',
    });

    expect(checkInRes.occupancyStatus).toBe('OCCUPIED');

    // 3. Ripple check on PMS Tape Chart: room ROOM-101 (UNIT-STD-101) is OCCUPIED
    const gridRes = await callRpc('pmsTapeChart', 'getTapeChartGrid', 'QUERY', {});
    const units = gridRes.units as Array<Record<string, unknown>>;
    const unit101 = units.find((u) => u['unitId'] === 'UNIT-STD-101');
    expect(unit101).toBeDefined();
    expect(unit101!['foOccupancyStatus']).toBe('OCCUPIED');
    expect(unit101!['assignedReservationId']).toBe(createdResId);

    // 4. Ripple check on Folio Billing: live folio exists for guest
    const folioRes = await callRpc('folioBilling', 'getGuestFolioBalance', 'QUERY', {
      folioId: `FOL-${createdResId}`,
    });
    expect(folioRes.windows).toBeDefined();

    // 5. Ripple check on Logo & GIB Outbox: GIRIS_BILDIRIMI event queued
    const outboxRes = await callRpc('logoAndGibOutbox', 'getOutboxQueueStatus', 'QUERY', {});
    const outboxItems = outboxRes.liveOutboxItems as Array<Record<string, unknown>>;
    expect(outboxItems.length).toBeGreaterThanOrEqual(1);
    const kbsItem = outboxItems.find((item) => item['docNumber'] === `KBS-${createdResId}`);
    expect(kbsItem).toBeDefined();
    expect(kbsItem!['voucherType']).toBe('GIRIS_BILDIRIMI');
  });

  // ===========================================================================
  // 3. Cross-Department POS -> KDS -> WMS -> Folio Ripple
  // ===========================================================================
  it('3. Cross-department POS -> KDS -> WMS -> Folio ripple: posTouchTerminal closes check, fires KDS, depletes FEFO lot, and charges folio', async () => {
    // 1. Settle POS check
    const posRes = await callRpc('posTouchTerminal', 'closeAdisyonCheckToFolio', 'MUTATION', {
      checkId: 'CHK-001',
      covers: 2,
      chargeMoney: '900.00',
    });

    expect(posRes.settledStatus).toBe('CLOSED_SETTLED');

    // 2. Ripple check on POS checks query: check is settled
    const checksRes = await callRpc('posTouchTerminal', 'getOutletActiveChecks', 'QUERY', {});
    const checks = checksRes.checks as Array<Record<string, unknown>>;
    const chk1 = checks.find((c) => c['checkId'] === 'CHK-001');
    expect(chk1).toBeDefined();
    expect(chk1!['settledStatus']).toBe('CLOSED_SETTLED');

    // 3. Ripple check on KDS: ticket kds_CHK-001 is fired
    const kdsRes = await callRpc('kitchenCourseKds', 'getKdsActiveOrders', 'QUERY', {});
    const tickets = kdsRes.activeTickets as Array<Record<string, unknown>>;
    const ticket = tickets.find((t) => t['ticketId'] === 'kds_CHK-001');
    expect(ticket).toBeDefined();
    expect(ticket!['status']).toBe('FIRED_TO_STATION');

    // 4. Ripple check on WMS: FEFO stock lot depleted
    const wmsRes = await callRpc('wmsFefoAndButchery', 'getExpiringLotsReport', 'QUERY', {});
    const lots = wmsRes.expiringLots as Array<Record<string, unknown>>;
    const lot = lots.find((l) => l['lotId'] === 'LOT-DAIRY-401');
    expect(lot).toBeDefined();
    expect(Number(lot!['quantityOnHand'])).toBeLessThan(45);

    // 5. Ripple check on Folio: Guest Folio Window 2 has posted POS charge
    const folioRes = await callRpc('folioBilling', 'getGuestFolioBalance', 'QUERY', {
      folioId: 'FOL-001',
    });
    const postedLines = folioRes.livePostedLineItems as Array<Record<string, unknown>>;
    expect(postedLines.some((l) => String(l['description']).includes('CHK-001'))).toBe(true);
  });

  // ===========================================================================
  // 4. Cross-Department HK Inspection -> Queue Room -> Tape Chart Ripple
  // ===========================================================================
  it('4. Cross-department HK Inspection -> Queue Room -> Tape Chart ripple: HK update to INSPECTED auto-activates waiting queue card and marks room INSPECTED', async () => {
    // Initial: Room ROOM-204 is in HK queue, and queue card Q-001 has assignedRoom ROOM-204 with keycardState PENDING_INSPECTION
    const qBefore = await callRpc('queueRoom', 'getQueuedArrivals', 'QUERY', {});
    const cardsBefore = qBefore.queueEntries as Array<Record<string, unknown>>;
    const cardBefore = cardsBefore.find((c) => c['queueId'] === 'Q-001');
    expect(cardBefore!['keycardState']).toBe('PENDING_INSPECTION');

    // HK supervisor inspects and passes ROOM-204
    await callRpc('hkEffortCredit', 'updateRoomHousekeepingStatus', 'MUTATION', {
      roomNumber: 'ROOM-204',
    });

    // 1. HK board shows passed
    const hkRes = await callRpc('hkEffortCredit', 'getHousekeeperWorkBoard', 'QUERY', {});
    const hkBoard = hkRes.workBoard as Array<Record<string, unknown>>;
    const roomTask = hkBoard.find((t) => t['roomNumber'] === 'ROOM-204');
    expect(roomTask).toBeDefined();
    expect(roomTask!['hkConditionStatus']).toBe('INSPECTED');

    // 2. Queue Room: Card Q-001 auto-activates keycard to ACTIVE
    const qAfter = await callRpc('queueRoom', 'getQueuedArrivals', 'QUERY', {});
    const cardsAfter = qAfter.queueEntries as Array<Record<string, unknown>>;
    const cardAfter = cardsAfter.find((c) => c['queueId'] === 'Q-001');
    expect(cardAfter).toBeDefined();
    expect(cardAfter!['keycardState']).toBe('ACTIVE');
    expect(cardAfter!['readyForCheckIn']).toBe(true);

    // 3. PMS Tape Chart: Unit ROOM-204 is marked INSPECTED
    const gridRes = await callRpc('pmsTapeChart', 'getTapeChartGrid', 'QUERY', {});
    const units = gridRes.units as Array<Record<string, unknown>>;
    const unit204 = units.find((u) => u['unitNumber'] === '204');
    expect(unit204).toBeDefined();
    expect(unit204!['hkConditionStatus']).toBe('INSPECTED');
  });

  // ===========================================================================
  // 5. Devremülk Cayma -> Senet Vault Ripple
  // ===========================================================================
  it('5. Devremülk Cayma -> Senet Vault ripple: contract cayma cancellation voids all linked senet notes in vault', async () => {
    // Process contract cayma rescission notice
    const caymaRes = await callRpc('devremulkContractCayma', 'processContractCaymaNotice', 'MUTATION', {
      contractId: 'DVR-2026-081',
    });

    expect(caymaRes.resolvedStatus).toBeTruthy();

    // Query cayma dossier status
    const dossierRes = await callRpc('devremulkContractCayma', 'getCaymaDossierStatus', 'QUERY', {
      contractId: 'DVR-2026-081',
    });
    expect(dossierRes.contractStatus).toBe(caymaRes.resolvedStatus);

    // Query senet vault portfolio: all 24 notes for DVR-2026-081 are marked CANCELLED_CAYMA
    const senetRes = await callRpc('senetVault', 'getSenetPortfolioOverview', 'QUERY', {});
    const notes = senetRes.liveSenetNotes as Array<Record<string, unknown>>;
    expect(notes.length).toBeGreaterThanOrEqual(24);

    const dvrNotes = notes.filter((n) => n['contractId'] === 'DVR-2026-081');
    expect(dvrNotes.length).toBe(24);
    for (const note of dvrNotes) {
      expect(note['status']).toBe('CANCELLED_CAYMA');
    }
  });

  // ===========================================================================
  // 6. All 31 Canonical Domain Routers Revision Increment & Query Sync
  // ===========================================================================
  it('6. All 31 Canonical Domain Routers increment liveStateRevision on mutation and return live mutated state on query', async () => {
    const routerKeys = Object.keys(DOMAIN_ROUTER_REGISTRY) as CanonicalDomainRouterKey[];
    expect(routerKeys.length).toBe(31);

    const sync = getRouterStateSynchronizer(tenantId);
    let expectedRevision = sync.liveStateRevision;

    for (const rKey of routerKeys) {
      const routerMeta = DOMAIN_ROUTER_REGISTRY[rKey];
      const procEntries = Object.entries(routerMeta.procedures);
      expect(procEntries.length).toBe(2);

      const queryProc = procEntries.find(([, p]) => p.callType === 'QUERY')!;
      const mutationProc = procEntries.find(([, p]) => p.callType === 'MUTATION')!;

      // 1. Run MUTATION procedure
      expectedRevision += 1;
      const mutRes = await callRpc(
        rKey,
        mutationProc[0],
        'MUTATION',
        {
          testRipple: true,
          router: rKey,
          procedure: mutationProc[0],
          ...(rKey === 'frontDeskCheckIn'
            ? { guestName: 'Test Ripple Guest', tcknOrPassport: '24681357994' }
            : {}),
        },
      );

      expect(mutRes.liveStateRevision, `${rKey}.${mutationProc[0]} must increment liveStateRevision`).toBe(expectedRevision);
      expect(sync.liveStateRevision).toBe(expectedRevision);

      // 2. Run QUERY procedure
      const qRes = await callRpc(
        rKey,
        queryProc[0],
        'QUERY',
        { testQuery: true, router: rKey, procedure: queryProc[0] },
      );

      expect(qRes.liveStateRevision, `${rKey}.${queryProc[0]} query must carry current liveStateRevision`).toBe(expectedRevision);
      expect(qRes.domainResult).toBeDefined();
    }

    // Proves that all 31 mutations incremented revision sequentially (initial 1 + 31 = 32)
    expect(expectedRevision).toBe(32);
    expect(sync.liveStateRevision).toBe(32);
  });
});
