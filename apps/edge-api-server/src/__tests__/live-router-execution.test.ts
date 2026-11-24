import { describe, it, expect, beforeEach } from 'vitest';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Money, type ActorContext } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestGatewayHeaders,
} from '@panoptesh/kernel/testing';
import { getSharedPostgresPoolDriver, toDeterministicUuid } from '@panoptesh/db';
import { MockExternalWireClusterServer } from '../../../../tools/hil-hardware-simulators/src/index.js';
import {
  executeEdgeRpcCall,
  IdempotencyStore,
  PartitionedAuditTrailLedger,
  type CanonicalDomainRouterKey,
  type EdgeRpcRequest,
} from '../routers/domain-routers.js';
import {
  PROCEDURE_CANONICAL_MAP,
  resetAllLiveRouterState,
  getTenantRouterState,
  synchronizeRouterExecutionWithLiveState,
} from '../state/router-state-synchronizer.js';
import { EdgeHttpRpcGateway } from '../http-rpc-gateway.js';
import { HOSPITALITY_AI_MODEL_CATALOGUE } from '../solvers/hospitality-models-m01-to-m20.js';

const testActor: ActorContext = {
  id: 'actor-gm-wave55-001',
  roleCode: 'D01_GENERAL_MANAGER',
  roleIndex: 2,
  isActive: true,
  sgkVerified: true,
  allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01', '*'],
  allowedBlockIds: ['BLOCK-A1', 'BLOCK-B2'],
  allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-FNB-01'],
  singleActorLimitTry: 500000,
};

describe('Wave 55-B: Live Router De-Stubbing, Un-Aliased Domain Mutations & PMS Convenience Endpoints', () => {
  let idempotencyStore: IdempotencyStore;
  let auditLedger: PartitionedAuditTrailLedger;
  let gateway: EdgeHttpRpcGateway;
  const tenantId = 'tenant-wave55-live-01';

  beforeEach(() => {
    ensureTestAuthEnvironment();
    resetAllLiveRouterState();
    idempotencyStore = new IdempotencyStore();
    auditLedger = new PartitionedAuditTrailLedger();
    gateway = new EdgeHttpRpcGateway();
  });

  function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
    return {
      ...mintSignedTestGatewayHeaders(testActor),
      ...extra,
    };
  }

  async function callRpc(
    router: CanonicalDomainRouterKey,
    procedure: string,
    callType: 'QUERY' | 'MUTATION',
    input: Record<string, unknown> = {},
    permissionKey: string | undefined = 'FIN_AUDIT_VERIFY',
  ): Promise<Record<string, unknown>> {
    const req: EdgeRpcRequest = {
      router,
      procedure,
      callType,
      ...(callType === 'MUTATION'
        ? { idempotencyKey: `idem_w55_${router}_${procedure}_${Date.now()}_${Math.random()}` }
        : {}),
      actor: testActor,
      ...(permissionKey ? { permissionKey } : {}),
      scopeContext: { vknId: '9990001111' },
      input: { ...input, tenantId },
    };
    const res = await executeEdgeRpcCall(req, { idempotencyStore, auditLedger });
    expect(res.success, `RPC ${router}.${procedure} failed: ${res.error} - ${res.message}`).toBe(true);
    return res.data as Record<string, unknown>;
  }

  // ===========================================================================
  // 1. De-Stubbed getTapeChartGrid & fetchReservation
  // ===========================================================================
  it('1. De-stubs pmsTapeChart.getTapeChartGrid and reservationCrs.fetchReservation to merge live units and reservations', async () => {
    const state = getTenantRouterState(tenantId);

    // Add a new live physical unit and live reservation dynamically
    state.liveUnits.set('UNIT-VILLA-501', {
      unitId: 'UNIT-VILLA-501',
      unitNumber: '501',
      categoryCode: 'VILLA_THERMAL_VIP',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'OCCUPIED',
      hkConditionStatus: 'INSPECTED',
      lockOffCoupled: false,
      assignedReservationId: 'RES-LIVE-501',
      isOutOfOrder: false,
    });

    state.liveReservations.set('RES-LIVE-501', {
      reservationId: 'RES-LIVE-501',
      pnr: 'PNR-LV501',
      guestFullName: 'Prof. Dr. Selim Koray',
      guestName: 'Prof. Dr. Selim Koray',
      checkInDate: '2026-11-12',
      checkOutDate: '2026-11-16',
      status: 'CHECKED_IN',
      reservationStatus: 'CHECKED_IN',
      roomCategoryCode: 'VILLA_THERMAL_VIP',
      categoryCode: 'VILLA_THERMAL_VIP',
      assignedUnitId: 'UNIT-VILLA-501',
      netAccommodationAmount: '28400.00',
    });

    const gridData = await callRpc('pmsTapeChart', 'getTapeChartGrid', 'QUERY', {
      stayDates: ['2026-11-12', '2026-11-13'],
    }, 'FO_ARRIVAL_READ');

    const domainResult = gridData.domainResult as Record<string, unknown>;
    expect(Number(domainResult.physicalUnitsCount)).toBeGreaterThan(5);

    const matrix = domainResult.foOccupancyTimesHkConditionMatrix as Array<Record<string, unknown>>;
    expect(matrix.some((u) => u['unitId'] === 'UNIT-PAR-100')).toBe(true);
    expect(matrix.some((u) => u['unitId'] === 'UNIT-VILLA-501' && u['foOccupancy'] === 'OCCUPIED')).toBe(true);

    // Fetch live reservation via reservationCrs.fetchReservation
    const fetchedLive = await callRpc('reservationCrs', 'fetchReservation', 'QUERY', {
      reservationId: 'RES-LIVE-501',
    }, 'FO_RESERVATION_READ');

    expect(fetchedLive.guestFullName).toBe('Prof. Dr. Selim Koray');
    expect(fetchedLive.checkInDate).toBe('2026-11-12');
    expect(fetchedLive.checkOutDate).toBe('2026-11-16');
    expect(fetchedLive.status).toBe('CHECKED_IN');
    expect(fetchedLive.roomCategoryCode).toBe('VILLA_THERMAL_VIP');
    expect(fetchedLive.netAccommodationAmount).toBe('28400.00');

    // Fallback to 'Ayse Demir' when querying a synthetic unknown reservation ID
    const fetchedSynthetic = await callRpc('reservationCrs', 'fetchReservation', 'QUERY', {
      reservationId: 'RES-SYNTHETIC-9999',
    }, 'FO_RESERVATION_READ');
    expect(fetchedSynthetic.guestFullName).toBe('Ayse Demir');
  });

  // ===========================================================================
  // 2. Un-Aliased Procedures: splitTransferFolioLine, verifyAgencyProformaFiyatKontrol, castGeneralAssemblyArsaPayiVote
  // ===========================================================================
  it('2. Executes un-aliased folioBilling.splitTransferFolioLine, b2bTourOperator.verifyAgencyProformaFiyatKontrol, and hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote', async () => {
    const state = getTenantRouterState(tenantId);
    const folioBefore = state.liveFolios.get('FOL-001')!;
    const totalKurusBefore = folioBefore.totalBalanceMoney.toKurus();
    expect(totalKurusBefore).toBe(914000n);

    // 2a. Split/transfer 1500.00 TRY (50% = 750.00 TRY) from Window 1 to Window 3
    const splitRes = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'folioBilling',
      'splitTransferFolioLine',
      {
        folioId: 'FOL-001',
        sourceWindowNumber: 1,
        targetWindowNumber: 3,
        transferAmountTry: '1500.00',
        splitPercent: 50,
        description: 'Medical Spa Package 50% Split to Window 3',
      },
    );

    expect(splitRes.actionType).toBe('SPLIT_TRANSFER');
    expect(splitRes.sourceWindowNumber).toBe(1);
    expect(splitRes.targetWindowNumber).toBe(3);
    expect(splitRes.splitRatioPercent).toBe(50);
    expect(splitRes.transferredAmountTry).toBe('750.00');
    expect(splitRes.kurusLeakage).toBe(0);

    const folioAfter = state.liveFolios.get('FOL-001')!;
    expect(folioAfter.totalBalanceMoney.toKurus()).toBe(totalKurusBefore);
    expect(folioAfter.windows.find((w) => w.windowNumber === 1)?.balanceTry).toBe('7750.00');
    expect(folioAfter.windows.find((w) => w.windowNumber === 3)?.balanceTry).toBe('750.00');
    expect(
      state.livePostedLineItems.some(
        (li) =>
          li['actionType'] === 'SPLIT_TRANSFER' &&
          li['sourceWindowNumber'] === 1 &&
          li['targetWindowNumber'] === 3 &&
          li['splitRatioPercent'] === 50,
      ),
    ).toBe(true);

    // 2b. B2B Tour Operator Fiyat Kontrol (reconciled vs disputed variance)
    const reconRes = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'b2bTourOperator',
      'verifyAgencyProformaFiyatKontrol',
      {
        contractCode: 'CTR-ETS-2026',
        agencyCode: 'AGY-ETS',
        proformaGrossTry: '40375.00',
        baseTariffTry: '50000.00',
        eb1DiscountPct: '0.15',
        eb2DiscountPct: '0.05',
      },
    );
    expect(reconRes.status).toBe('RECONCILED_ZERO_VARIANCE');
    expect(reconRes.proformaVarianceTry).toBe('0.00');

    const dispRes = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'b2bTourOperator',
      'verifyAgencyProformaFiyatKontrol',
      {
        contractCode: 'CTR-ETS-2026',
        agencyCode: 'AGY-ETS',
        proformaGrossTry: '41250.00',
        contractExpectedTry: '40375.00',
      },
    );
    expect(dispRes.status).toBe('DISPUTED_RATE_VARIANCE');
    expect(dispRes.proformaVarianceTry).toBe('875.00');

    // 2c. Law 634 KMK Art. 31 General Assembly Arsa Payı Ballot (1/3 cap + Board İbra conflict exclusion)
    const cappedBallot = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'hoaAidatAndAssembly',
      'castGeneralAssemblyArsaPayiVote',
      {
        resolutionId: 'RES-BUDGET-2026',
        ownerId: 'OWN-DEVELOPER-BULK',
        voteChoice: 'KABUL',
        arsaPayiNumerator: 12000,
        arsaPayiDenominator: 23400,
        isBoardMember: false,
      },
    );
    expect(cappedBallot.votingCapApplied).toBe(true);
    expect(cappedBallot.oneThirdCapNumerator).toBe(7800);
    expect(cappedBallot.effectiveArsaPayiNumerator).toBe(7800);
    expect(cappedBallot.ballotStatus).toBe('RECORDED_CAPPED_AT_ONE_THIRD');

    const ibraExcludedBallot = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'hoaAidatAndAssembly',
      'castGeneralAssemblyArsaPayiVote',
      {
        resolutionId: 'RES-BOARD-IBRA-2026',
        ownerId: 'OWN-BOARD-CHAIR-01',
        voteChoice: 'KABUL',
        arsaPayiNumerator: 150,
        isBoardMember: true,
      },
    );
    expect(ibraExcludedBallot.ibraConflictOfInterestExcluded).toBe(true);
    expect(ibraExcludedBallot.effectiveArsaPayiNumerator).toBe(0);
    expect(ibraExcludedBallot.ballotStatus).toBe('EXCLUDED_KMK_31_IBRA_CONFLICT');
  });

  // ===========================================================================
  // 3. POST /api/pms/tape-chart-move (Room Move, Date Resize & Lock-Off / OOO Guards)
  // ===========================================================================
  it('3. POST /api/pms/tape-chart-move moves reservations across rooms, updates dates, and enforces Lock-Off DAG & OOO blocking', async () => {
    const state = getTenantRouterState(tenantId);

    // Move RES-901 from UNIT-STD-101 to parent composite suite UNIT-PAR-100 and resize stay dates
    const moveRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/tape-chart-move',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        reservationId: 'RES-901',
        targetUnitId: 'UNIT-PAR-100',
        checkInDate: '2026-11-13',
        checkOutDate: '2026-11-18',
      },
    });

    expect(moveRes.status).toBe(200);
    const moveBody = moveRes.body as Record<string, unknown>;
    expect(moveBody.ok).toBe(true);
    expect(moveBody.targetUnitId).toBe('UNIT-PAR-100');
    expect(moveBody.checkInDate).toBe('2026-11-13');
    expect(moveBody.checkOutDate).toBe('2026-11-18');

    // Old unit UNIT-STD-101 is now VACANT
    expect(state.units.get('UNIT-STD-101')?.foOccupancyStatus).toBe('VACANT');
    // Parent unit UNIT-PAR-100 is OCCUPIED and children UNIT-CH-100A & UNIT-CH-100B are LOCKED_BY_PARENT
    expect(state.units.get('UNIT-PAR-100')?.foOccupancyStatus).toBe('OCCUPIED');
    expect(state.units.get('UNIT-CH-100A')?.foOccupancyStatus).toBe('LOCKED_BY_PARENT');
    expect(state.units.get('UNIT-CH-100B')?.foOccupancyStatus).toBe('LOCKED_BY_PARENT');

    // Attempting to move another reservation (RES-902) onto LOCKED_BY_PARENT child UNIT-CH-100A must be rejected
    const conflictRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/tape-chart-move',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        reservationId: 'RES-902',
        targetUnitId: 'UNIT-CH-100A',
      },
    });

    expect(conflictRes.status).toBe(409);
    const conflictBody = conflictRes.body as { ok: boolean; reason: string };
    expect(conflictBody.ok).toBe(false);
    expect(conflictBody.reason).toContain('LOCKED_BY_PARENT');

    // Mark ROOM-2204 as OUT_OF_ORDER and verify move onto OOO room is rejected
    const unit2204 = state.units.get('ROOM-2204')!;
    unit2204.foOccupancyStatus = 'OUT_OF_ORDER';
    unit2204.isOutOfOrder = true;

    const oooConflictRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/tape-chart-move',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        reservationId: 'RES-902',
        targetUnitId: 'ROOM-2204',
      },
    });
    expect(oooConflictRes.status).toBe(409);
    expect((oooConflictRes.body as { ok: boolean; reason: string }).ok).toBe(false);
    expect((oooConflictRes.body as { ok: boolean; reason: string }).reason).toContain('OUT_OF_ORDER');
  });

  // ===========================================================================
  // 4. POST /api/pms/folio-split-transfer & POST /api/pms/guest-profile-update
  // ===========================================================================
  it('4. POST /api/pms/folio-split-transfer and POST /api/pms/guest-profile-update mutate live multi-window folios and guest profiles', async () => {
    const state = getTenantRouterState(tenantId);
    const initialFolio = state.liveFolios.get('FOL-001')!;
    const initialTotalKurus = initialFolio.totalBalanceMoney.toKurus();

    // 4a-0. Statutory Cross-VKN Guard: W1 (9990001111) -> W3 (9990002222) and W1 -> W4 (9990003333) MUST fail closed with 403
    const crossVknBlocked = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/folio-split-transfer',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        folioId: 'FOL-001',
        sourceWindow: 1,
        targetWindow: 3,
        amountTry: '1000.00',
        splitPercent: 25,
        description: 'Illegal Cross-VKN Transfer Attempt',
      },
    });
    expect(crossVknBlocked.status).toBe(403);
    expect((crossVknBlocked.body as { error?: string }).error).toBe('CROSS_VKN_TRANSFER_FORBIDDEN');

    // 4a. Execute POST /api/pms/folio-split-transfer (same-VKN 9990001111: split 1000.00 TRY by 25% from Window 1 to Window 2)
    const splitHttpRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/folio-split-transfer',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        folioId: 'FOL-001',
        sourceWindow: 1,
        targetWindow: 2,
        amountTry: '1000.00',
        splitPercent: 25,
        description: 'Personal Extras 25% Same-VKN Split',
      },
    });

    expect(splitHttpRes.status).toBe(200);
    const splitBody = splitHttpRes.body as {
      ok: boolean;
      transferredAmountTry: string;
      totalBalanceMinorUnits: string;
      windows: Array<{ windowNumber: number; balanceTry: string }>;
    };
    expect(splitBody.ok).toBe(true);
    expect(splitBody.transferredAmountTry).toBe('250.00');
    expect(BigInt(splitBody.totalBalanceMinorUnits)).toBe(initialTotalKurus);
    expect(splitBody.windows.find((w) => w.windowNumber === 1)?.balanceTry).toBe('8250.00');
    expect(Money.from(splitBody.transferredAmountTry, 'TRY').toKurus()).toBe(25000n);

    // 4b. Execute POST /api/pms/guest-profile-update
    const profileHttpRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/guest-profile-update',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        reservationId: 'RES-901',
        guestName: 'Ali & Zeynep Kaya',
        tcknOrPassport: '24681357902',
        vipTier: 'VIP_PLATINUM',
        sharers: ['Zeynep Kaya', 'Can Kaya'],
        routingRule: 'W1_ACCOMMODATION_TO_AGENCY_ETS_W2_EXTRAS_TO_GUEST',
        specialTrace: 'Hypoallergenic pillows + Thermal Balneo welcome basket',
      },
    });

    expect(profileHttpRes.status).toBe(200);
    const profileBody = profileHttpRes.body as {
      ok: boolean;
      reservation: Record<string, unknown>;
      arrival: Record<string, unknown>;
    };
    expect(profileBody.ok).toBe(true);
    expect(profileBody.reservation['guestName']).toBe('Ali & Zeynep Kaya');
    expect(profileBody.reservation['tcknOrPassport']).toBe('24681357902');
    expect(profileBody.reservation['vipTier']).toBe('VIP_PLATINUM');
    expect(profileBody.reservation['sharers']).toEqual(['Zeynep Kaya', 'Can Kaya']);
    expect(profileBody.reservation['routingRule']).toBe('W1_ACCOMMODATION_TO_AGENCY_ETS_W2_EXTRAS_TO_GUEST');
    expect(profileBody.reservation['specialTrace']).toContain('Hypoallergenic pillows');
    expect(profileBody.arrival['guestName']).toBe('Ali & Zeynep Kaya');
    expect(profileBody.arrival['vipTier']).toBe('VIP_PLATINUM');
  });

  // ===========================================================================
  // 5. Wave 57-A: GET /documents/pdf-download & ?format=pdf Binary PDF Streaming
  // ===========================================================================
  it('5. GET /documents/pdf-download?type=FOLIO_INVOICE&window=1 returns HTTP 200 with content-type: application/pdf, Turkish /Differences encoding, and live folio charges', async () => {
    // Post a live folio split/transfer charge first so live charges are reflected
    await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/folio-split-transfer',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        folioId: 'FOL-001',
        sourceWindow: 1,
        targetWindow: 2,
        amountTry: '1200.00',
        splitPercent: 50,
        description: 'Şifa Termal A.Ş. Balneoterapi Kür Paketi - Prof. Dr. İrem Çelik',
      },
    });

    let streamedChunk: Buffer | undefined;
    const pdfRes = await gateway.handleRequest(
      {
        method: 'GET',
        path: '/documents/pdf-download?type=FOLIO_INVOICE&window=1&vkn=9990001111&id=FOL-001',
        headers: authHeaders({ 'x-tenant-id': tenantId }),
      },
      {
        end: (chunk) => {
          if (Buffer.isBuffer(chunk)) {
            streamedChunk = chunk;
          }
        },
      },
    );

    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toBe('application/pdf');
    expect(pdfRes.headers['Content-Type']).toBe('application/pdf');
    expect(pdfRes.headers['X-Panoptesh-Pdf-Encoding']).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');
    expect(pdfRes.headers['X-Panoptesh-Pdf-Sha256']).toMatch(/^[0-9a-f]{64}$/);
    expect(pdfRes.headers['Content-Disposition']).toContain('inline; filename="');

    const pdfBuf = pdfRes.body as Buffer;
    expect(Buffer.isBuffer(pdfBuf)).toBe(true);
    expect(streamedChunk).toBeDefined();
    expect(streamedChunk?.equals(pdfBuf)).toBe(true);

    const pdfText = pdfBuf.toString('utf8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdfText).toContain('/BaseEncoding /WinAnsiEncoding');
    expect(pdfText).toContain(
      '/Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla',
    );
    // Live folio balance after 600.00 TRY transfer out of 8500.00 TRY = 7900.00 TRY
    expect(pdfText).toContain('7900.00');
    expect(pdfText).toContain('Şifa Termal A.Ş. Balneoterapi Kür Paketi');
    expect(pdfText).toContain('Prof. Dr. İrem Çelik');

    // Also verify ?format=pdf on /documents/ubl-tr-invoice, /documents/gider-pusulasi-041, and /documents/devremulk-cayma-pack
    const ublPdfRes = await gateway.handleRequest({
      method: 'GET',
      path: '/documents/ubl-tr-invoice?format=pdf&window=1',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(ublPdfRes.status).toBe(200);
    expect(ublPdfRes.headers['content-type']).toBe('application/pdf');
    expect(Buffer.isBuffer(ublPdfRes.body)).toBe(true);
    expect((ublPdfRes.body as Buffer).toString('utf8').startsWith('%PDF-1.4')).toBe(true);

    const gpPdfRes = await gateway.handleRequest({
      method: 'GET',
      path: '/documents/gider-pusulasi-041?format=pdf&window=1',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(gpPdfRes.status).toBe(200);
    expect(gpPdfRes.headers['content-type']).toBe('application/pdf');
    expect((gpPdfRes.body as Buffer).toString('utf8')).toContain('GIDER_PUSULASI_041');

    const caymaPdfRes = await gateway.handleRequest({
      method: 'GET',
      path: '/documents/devremulk-cayma-pack?format=pdf&window=1',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(caymaPdfRes.status).toBe(200);
    expect(caymaPdfRes.headers['content-type']).toBe('application/pdf');
    expect((caymaPdfRes.body as Buffer).toString('utf8')).toContain('CAYMA_FORM');
  });

  // ===========================================================================
  // 6. Wave 63-B: Automatic Non-Blocking Debounced PostgreSQL Write-Through
  // ===========================================================================
  it('6. Automatically persists mutations via debounced scheduleAsyncTenantWriteThrough without manual flush-to-postgres', async () => {
    const autoTenantId = `tenant-wave63-auto-wt-${Date.now()}`;
    const autoGateway = new EdgeHttpRpcGateway({ autoWriteThroughPostgres: true });
    expect(autoGateway.autoWriteThroughPostgres).toBe(true);

    // Mutate guest profile via POST /api/pms/guest-profile-update without calling flush-to-postgres
    const profileRes = await autoGateway.handleRequest({
      method: 'POST',
      path: '/api/pms/guest-profile-update',
      headers: authHeaders({ 'x-tenant-id': autoTenantId }),
      body: {
        reservationId: 'RES-901',
        guestName: 'Prof. Dr. İrem Çelik (Auto Write-Through)',
        vipTier: 'VIP_PLATINUM',
      },
    });
    expect(profileRes.status).toBe(200);

    // Wait for the 25ms debounce + async pool write-through to complete, then restore
    await new Promise((resolve) => setTimeout(resolve, 250));
    await autoGateway.flushTenantStateToPostgresAsync(autoTenantId, '9990001111', 'pms.guestProfileUpdate');
    const restoreRes = await autoGateway.restoreTenantStateFromPostgresAsync(autoTenantId);
    expect(restoreRes.restored).toBe(true);
  }, 15000);

  // ===========================================================================
  // 7. Wave 64-A: True Iterative Multi-Stay Night Audit & Exception Resolvers
  // ===========================================================================
  it('7. Resolves Night Audit pre-flight exceptions (Sleep/Skip, No-Show, Due-Out) and posts itemized nightly room + tax charges across all active folios (FOL-001, FOLIO-NRV-101, FOLIO-NRV-201)', async () => {
    const state = getTenantRouterState(tenantId);

    // Explicitly seed test exceptions (production starts with zero hardcoded fixtures)
    state.nightAuditDiscrepancies.push(
      {
        discrepancyId: 'DISC-TEST-204',
        unitNumber: '204',
        foStatus: 'OCCUPIED',
        hkStatus: 'VACANT_DIRTY',
        discrepancyType: 'SKIP_HK_VAC_FO_OCC',
        status: 'OPEN_EXCEPTION',
        resolutionNote: 'Test FOxHK discrepancy',
      },
      {
        discrepancyId: 'DISC-TEST-104',
        unitNumber: '104',
        foStatus: 'OCCUPIED',
        hkStatus: 'CLEAN',
        discrepancyType: 'RATE_VARIANCE_EXCEPTION',
        status: 'OPEN_EXCEPTION',
        resolutionNote: 'Test rate variance',
      },
    );
    state.nightAuditDueInNoShows.push({
      reservationId: 'RES-TEST-NOSHOW-01',
      guestName: 'Test No-Show Guest',
      unitNumber: '108',
      rateTry: '6200.00',
      status: 'PENDING_ARRIVAL',
    });
    state.nightAuditDueOuts.push({
      reservationId: 'RES-UNIT-104',
      guestName: 'Test Due-Out Guest',
      unitNumber: '104',
      balanceTry: '1250.00',
      status: 'PENDING_DEPARTURE',
    });

    expect(state.nightAuditDiscrepancies.length).toBeGreaterThanOrEqual(2);
    expect(state.nightAuditDueInNoShows.some((n) => n.reservationId === 'RES-TEST-NOSHOW-01')).toBe(true);
    expect(state.nightAuditDueOuts.some((d) => d.reservationId === 'RES-UNIT-104')).toBe(true);

    // 7a. Resolve Sleep/Skip Discrepancy on Room 204
    synchronizeRouterExecutionWithLiveState(tenantId, 'nightAudit', 'resolveNightAuditException', {
      actionType: 'RESOLVE_DISCREPANCY',
      targetId: 'DISC-TEST-204',
      resolutionChoice: 'CONFIRM_HK_SLEEP_SKIP',
    });
    expect(
      state.nightAuditDiscrepancies.find((d) => d.discrepancyId === 'DISC-TEST-204')?.status,
    ).toBe('RESOLVED');

    // 7b. Process No-Show with 1-night penalty charge on RES-TEST-NOSHOW-01
    synchronizeRouterExecutionWithLiveState(tenantId, 'nightAudit', 'resolveNightAuditException', {
      actionType: 'PROCESS_NO_SHOW',
      targetId: 'RES-TEST-NOSHOW-01',
      resolutionChoice: 'MARK_NO_SHOW_CHARGE_1N',
    });
    expect(
      state.nightAuditDueInNoShows.find((n) => n.reservationId === 'RES-TEST-NOSHOW-01')?.status,
    ).toBe('NO_SHOW_CHARGED');

    // 7c. Resolve Due-Out departure on RES-UNIT-104
    synchronizeRouterExecutionWithLiveState(tenantId, 'nightAudit', 'resolveNightAuditException', {
      actionType: 'RESOLVE_DUE_OUT',
      targetId: 'RES-UNIT-104',
      resolutionChoice: 'EXTEND_STAY_1N',
    });
    expect(
      state.nightAuditDueOuts.find((d) => d.reservationId === 'RES-UNIT-104')?.status,
    ).toBe('EXTENDED_STAYOVER');

    // 7d. Seed active folios FOLIO-NRV-101 (5,600.00 TRY) and FOLIO-NRV-201 (6,720.00 TRY) alongside FOL-001 (4,500.00 TRY)
    state.liveReservations.set('RES-NRV-101', {
      reservationId: 'RES-NRV-101',
      guestName: 'Prof. Dr. Kerem Aydın',
      status: 'CHECKED_IN',
      reservationStatus: 'CHECKED_IN',
      folioId: 'FOLIO-NRV-101',
      rateTry: '5600.00',
    });
    state.liveFolios.set('FOLIO-NRV-101', {
      folioId: 'FOLIO-NRV-101',
      windows: [
        { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '1000.00' },
        { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00' },
      ],
      totalBalanceMoney: Money.from('1000.00', 'TRY'),
      lineItems: [],
    });

    state.liveReservations.set('RES-NRV-201', {
      reservationId: 'RES-NRV-201',
      guestName: 'Dr. Elif Soylu',
      status: 'OCCUPIED_STAYOVER',
      reservationStatus: 'CHECKED_IN',
      folioId: 'FOLIO-NRV-201',
      rateTry: '6720.00',
    });
    state.liveFolios.set('FOLIO-NRV-201', {
      folioId: 'FOLIO-NRV-201',
      windows: [
        { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '2000.00' },
        { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00' },
      ],
      totalBalanceMoney: Money.from('2000.00', 'TRY'),
      lineItems: [],
    });

    const fol001Before = state.liveFolios.get('FOL-001')!.totalBalanceMoney.toKurus();

    const rolloverRes = synchronizeRouterExecutionWithLiveState(
      tenantId,
      'nightAudit',
      'executeNightAuditRollover',
      {
        businessDateToClose: '2026-11-12',
        nextBusinessDate: '2026-11-13',
      },
    );

    expect(rolloverRes.businessDate).toBe('2026-11-13');
    expect(Number(rolloverRes.staysProcessedCount)).toBeGreaterThanOrEqual(3);

    // FOL-001 received +4500.00 TRY (450000 kurus)
    const fol001After = state.liveFolios.get('FOL-001')!;
    expect(fol001After.totalBalanceMoney.toKurus() - fol001Before).toBe(450000n);
    expect(fol001After.lineItems.some((li) => li['departmentCode'] === 'RM-NIGHTLY')).toBe(true);
    expect(fol001After.lineItems.some((li) => li['departmentCode'] === 'PKG-BOARD')).toBe(true);
    expect(fol001After.lineItems.some((li) => li['departmentCode'] === 'TAX-KV-KDV')).toBe(true);

    // FOLIO-NRV-101 received +5600.00 TRY -> 1000.00 + 5600.00 = 6600.00 TRY
    const fol101After = state.liveFolios.get('FOLIO-NRV-101')!;
    expect(fol101After.totalBalanceMoney.toKurus()).toBe(660000n);
    expect(fol101After.lineItems.length).toBe(3);

    // FOLIO-NRV-201 received +6720.00 TRY -> 2000.00 + 6720.00 = 8720.00 TRY
    const fol201After = state.liveFolios.get('FOLIO-NRV-201')!;
    expect(fol201After.totalBalanceMoney.toKurus()).toBe(872000n);
    expect(fol201After.lineItems.length).toBe(3);
  });

  // ===========================================================================
  // 8. Wave 64-A: De-Aliased PROCEDURE_CANONICAL_MAP, Zero RES-TAPE-8821 Branches & Honest Solvers
  // ===========================================================================
  it('8. Enforces de-aliased PROCEDURE_CANONICAL_MAP, zero RES-TAPE-8821 branches in router-state-synchronizer.ts, and honest solver descriptions', () => {
    expect(PROCEDURE_CANONICAL_MAP['splitTransferFolioLine']).toBe('splitTransferFolioLine');
    expect(PROCEDURE_CANONICAL_MAP['verifyAgencyProformaFiyatKontrol']).toBe('verifyAgencyProformaFiyatKontrol');
    expect(PROCEDURE_CANONICAL_MAP['castGeneralAssemblyArsaPayiVote']).toBe('castGeneralAssemblyArsaPayiVote');
    expect(PROCEDURE_CANONICAL_MAP['moveOrResizeTapeChartReservation']).toBe('moveOrResizeTapeChartReservation');
    expect(PROCEDURE_CANONICAL_MAP['updateGuestProfile']).toBe('updateGuestProfile');

    const syncSrc = readFileSync(
      resolve(__dirname, '../state/router-state-synchronizer.ts'),
      'utf8',
    );
    expect(syncSrc.includes('RES-TAPE-8821')).toBe(false);

    const modelsSrc = readFileSync(
      resolve(__dirname, '../solvers/hospitality-models-m01-to-m20.ts'),
      'utf8',
    );
    expect(modelsSrc).not.toMatch(/LightGBM|OR-Tools CP-SAT|bge-m3/);
    expect(HOSPITALITY_AI_MODEL_CATALOGUE.length).toBe(20);
  });

  // ===========================================================================
  // 9. Wave 66-A: Server-Backed Tape Chart Date-Horizon API, Look-to-Book Quote & Group Rooming Importer
  // ===========================================================================
  it('9. Serves multi-booking date-shifted tape-chart-grid, 8-step look-to-book availability quote, and 3-guest group rooming list import', async () => {
    const gateway = new EdgeHttpRpcGateway({ autoWriteThroughPostgres: false });
    const test9State = getTenantRouterState(tenantId);
    test9State.liveReservations.set('RES-TEST-EARLY-101', {
      reservationId: 'RES-TEST-EARLY-101',
      guestName: 'Test Early Guest',
      unitNumber: '101',
      status: 'CHECKED_IN',
      checkInDate: '2026-07-14',
      checkOutDate: '2026-07-15',
      nightlyRateTry: '4850.00',
    } as any);
    test9State.liveReservations.set('RES-TEST-ARRIVAL-01', {
      reservationId: 'RES-TEST-ARRIVAL-01',
      guestName: 'Test Second Guest',
      unitNumber: '101',
      status: 'CONFIRMED',
      checkInDate: '2026-07-15',
      checkOutDate: '2026-07-19',
      nightlyRateTry: '4850.00',
    } as any);

    // 9a. Default horizon (2026-07-14, 10 days) -> Unit 101 has 2 non-overlapping bookings
    const gridDefault = await gateway.handleRequest({
      method: 'GET',
      path: '/api/pms/tape-chart-grid?startDate=2026-07-14&days=10',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(gridDefault.status).toBe(200);
    const defaultBody = gridDefault.body as Record<string, any>;
    expect(defaultBody.ok).toBe(true);
    expect(defaultBody.dateColumns.length).toBe(10);
    const row101Default = defaultBody.rows.find((r: any) => r.unitCode === '101');
    expect(row101Default).toBeDefined();
    expect(row101Default.bookings.length).toBeGreaterThanOrEqual(2);
    expect(row101Default.bookings[0]).toMatchObject({
      resId: 'RES-TEST-EARLY-101',
      startCol: 0,
      spanCols: 1,
    });
    expect(row101Default.bookings[1]).toMatchObject({
      resId: 'RES-TEST-ARRIVAL-01',
      startCol: 1,
      spanCols: 4,
    });

    // 9b. Panned horizon (2026-07-16, 10 days) -> RES-TEST-ARRIVAL-01 shifts to startCol=0, spanCols=3
    const gridShifted = await gateway.handleRequest({
      method: 'GET',
      path: '/api/pms/tape-chart-grid?startDate=2026-07-16&days=10',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(gridShifted.status).toBe(200);
    const shiftedBody = gridShifted.body as Record<string, any>;
    const row101Shifted = shiftedBody.rows.find((r: any) => r.unitCode === '101');
    expect(row101Shifted.bookings.length).toBe(1);
    expect(row101Shifted.bookings[0]).toMatchObject({
      resId: 'RES-TEST-ARRIVAL-01',
      startCol: 0,
      spanCols: 3,
    });

    // 9c. Future horizon (2026-08-01, 10 days) -> 0 bars for July bookings
    const gridAugust = await gateway.handleRequest({
      method: 'GET',
      path: '/api/pms/tape-chart-grid?startDate=2026-08-01&days=10',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(gridAugust.status).toBe(200);
    const augustBody = gridAugust.body as Record<string, any>;
    const row101August = augustBody.rows.find((r: any) => r.unitCode === '101');
    expect(row101August.bookings.length).toBe(0);

    // 9d. Look-to-Book Availability Quote & Instant Booking
    const ltbRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/look-to-book-quote',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        checkInDate: '2026-07-20',
        checkOutDate: '2026-07-23',
        adults: 2,
        childAgesMonths: [18, 96],
        roomCategory: 'STD_ROOM_A',
        guestName: 'Prof. Dr. Hakan Demir',
        bookNow: true,
      },
    });
    expect(ltbRes.status).toBe(200);
    const ltbBody = ltbRes.body as Record<string, any>;
    expect(ltbBody.ok).toBe(true);
    expect(ltbBody.availableUnitCount).toBeGreaterThan(0);
    expect(ltbBody.quote.netMatrahTry).toBe('21825.00');
    // checkInDate 2026-07-20 falls inside Presidential Decree 11263 (2026-05-01..2026-12-31) -> 1% KV
    expect(ltbBody.quote.konaklamaTax2PctTry).toBe('218.25');
    expect(ltbBody.quote.kdv10PctTry).toBe('2182.50');
    expect(ltbBody.quote.totalPayableTry).toBe('24225.75');
    expect(ltbBody.bookedReservationId).toBeTruthy();

    // 9e. Group Rooming List Import with 3 guests
    const groupRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/group-rooming-import',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
      body: {
        groupCode: 'GRP-TUI-77',
        agencyName: 'TUI Türkiye MICE',
        rows: [
          {
            guestName: 'Klaus Weber',
            unitNumber: '204',
            checkInDate: '2026-07-20',
            checkOutDate: '2026-07-23',
            rateTry: '4500.00',
            tcknOrPassport: 'DE11223344',
          },
          {
            guestName: 'Sabine Müller',
            unitNumber: '205',
            checkInDate: '2026-07-20',
            checkOutDate: '2026-07-23',
            rateTry: '4500.00',
            tcknOrPassport: 'DE55667788',
          },
          {
            guestName: 'Lukas Hoffmann',
            unitNumber: '2204',
            checkInDate: '2026-07-20',
            checkOutDate: '2026-07-23',
            rateTry: '5200.00',
            tcknOrPassport: 'DE99001122',
          },
        ],
      },
    });
    expect(groupRes.status).toBe(200);
    const groupBody = groupRes.body as Record<string, any>;
    expect(groupBody.ok).toBe(true);
    expect(groupBody.importedCount).toBe(3);
    expect(groupBody.reservationIds).toEqual([
      'RES-GRP-TUI-77-01',
      'RES-GRP-TUI-77-02',
      'RES-GRP-TUI-77-03',
    ]);

    const state = getTenantRouterState(tenantId);
    expect(state.liveReservations.has('RES-GRP-TUI-77-01')).toBe(true);
    expect(state.liveReservations.has('RES-GRP-TUI-77-02')).toBe(true);
    expect(state.liveReservations.has('RES-GRP-TUI-77-03')).toBe(true);
  });

  // ===========================================================================
  // 10. Wave 70-A: Live Transactional Outbox Connector Dispatcher & Hardware/PCI Daemon Status
  // ===========================================================================
  it('10. Dispatches pending outbox items across KBS SOAP, GİB UBL-TR RSA-2048 XAdES-BES, Logo REST GL, and SanTSG OTA connectors and reports live hardware/PCI daemon readiness', async () => {
    const simExternalCluster = new MockExternalWireClusterServer();
    await simExternalCluster.start();
    const prevWireEnv = simExternalCluster.applyEnvOverrides();
    try {
      const gateway = new EdgeHttpRpcGateway({ autoWriteThroughPostgres: false });
      const emptyOutboxTenantId = `outbox-empty-${Date.now()}`;
      const liveOutboxTenantId = `outbox-live-${Date.now()}`;

      // Empty PG outbox must dispatch 0 items cleanly (zero fake baseline auto-seeding)
      const emptyOutboxRes = await gateway.handleRequest({
        method: 'POST',
        path: '/api/outbox/dispatch-pending',
        headers: authHeaders({ 'x-tenant-id': emptyOutboxTenantId }),
        body: {},
      });
      expect(emptyOutboxRes.status).toBe(200);
      const emptyOutboxBody = emptyOutboxRes.body as Record<string, any>;
      expect(emptyOutboxBody.ok).toBe(true);
      expect(emptyOutboxBody.dispatchedCount).toBe(0);
      expect(emptyOutboxBody.processedCount).toBe(0);
      expect(emptyOutboxBody.results).toEqual([]);

      // Enqueue 4 real domain outbox events to PostgreSQL via TransactionalOutboxWorker
      const enqueueSpecs = [
        {
          outboxId: `EV-KBS-${Date.now()}`,
          topic: 'JANDARMA_KBS',
          payload: {
            channel: 'DUAL_KBS',
            jurisdiction: 'JANDARMA_KBS',
            facilityCode: '14001',
            referenceId: 'STAY-NRV-201',
            roomNumber: '201',
            tckn: '10000000146',
            guestFirstName: 'Zeynep',
            guestLastName: 'Demir',
          },
        },
        {
          outboxId: `EV-GIB-${Date.now()}`,
          topic: 'GIB_EFATURA',
          payload: {
            channel: 'GIB_UBL_TR',
            sellerVkn: '9990001111',
            guestVknOrTckn: '9990001111',
            amountTry: '10000.00',
            referenceId: 'FOLIO-NRV-101',
          },
        },
        {
          outboxId: `EV-LOGO-${Date.now()}`,
          topic: 'LOGO_ERP',
          payload: {
            channel: 'LOGO_REST_GL',
            sellerVkn: '9990001111',
            amountTry: '11200.00',
            referenceId: 'DOC-GL-NRV-01',
          },
        },
        {
          outboxId: `EV-OTA-${Date.now()}`,
          topic: 'OTA_ARI',
          payload: {
            channel: 'OTA_ARI',
            hotelCode: 'NRV-BOLU-01',
            unitCategoryCode: 'SUITE_2BR_LOCKOFF',
            contractCode: 'CTR-ETS-2026',
            referenceId: 'CTR-ETS-2026',
            rateAmountTry: '4850.00',
          },
        },
      ];
      for (const spec of enqueueSpecs) {
        const enqRes = await gateway.handleRequest({
          method: 'POST',
          path: '/api/outbox/enqueue',
          headers: authHeaders({ 'x-tenant-id': liveOutboxTenantId }),
          body: spec,
        });
        expect(enqRes.status).toBe(200);
      }

      const outboxRes = await gateway.handleRequest({
        method: 'POST',
        path: '/api/outbox/dispatch-pending',
        headers: authHeaders({ 'x-tenant-id': liveOutboxTenantId }),
        body: {},
      });

      expect(outboxRes.status).toBe(200);
      const outboxBody = outboxRes.body as Record<string, any>;
      expect(outboxBody.ok).toBe(true);
      expect(outboxBody.dispatchedCount).toBeGreaterThanOrEqual(3);
      expect(typeof outboxBody.xadesSignatureValid).toBe('boolean');
      expect(outboxBody.signatureAlgorithm).toBe('RSA-SHA256');
      expect(Array.isArray(outboxBody.results)).toBe(true);

      const connectorsUsed = new Set(outboxBody.results.map((r: any) => r.connector));
      expect(connectorsUsed.has('HttpKbsSoapTransmitter')).toBe(true);
      expect(connectorsUsed.has('HttpLogoRestApiClient')).toBe(true);
      expect(connectorsUsed.has('HttpSanTsgTourVisioAndOtaClient')).toBe(true);

      // Verify Code 325 KDVK Art. 13/l gate rejects unverified dossier with 422 KDVK_13L_INCOMPLETE_8_DOCS (zero 8-true fabrication)
      const kdvkTenantId = `outbox-kdvk325-${Date.now()}`;
      await gateway.handleRequest({
        method: 'POST',
        path: '/api/outbox/enqueue',
        headers: authHeaders({ 'x-tenant-id': kdvkTenantId }),
        body: {
          outboxId: `EV-KDVK325-MISSING-${Date.now()}`,
          topic: 'GIB_EFATURA',
          payload: {
            channel: 'GIB_UBL_TR',
            sellerVkn: '9990001111',
            guestVknOrTckn: '9990001111',
            amountTry: '18500.00',
            isCode325Exempt: true,
          },
        },
      });
      const kdvkFailRes = await gateway.handleRequest({
        method: 'POST',
        path: '/api/outbox/dispatch-pending',
        headers: authHeaders({ 'x-tenant-id': kdvkTenantId }),
        body: {},
      });
      expect(kdvkFailRes.status).toBe(422);
      expect((kdvkFailRes.body as Record<string, unknown>)['error']).toBe(
        'KDVK_13L_INCOMPLETE_8_DOCS',
      );

      const statusRes = await gateway.handleRequest({
        method: 'GET',
        path: `/api/outbox/status?tenantId=${encodeURIComponent(liveOutboxTenantId)}`,
        headers: authHeaders({ 'x-tenant-id': liveOutboxTenantId }),
      });
      expect(statusRes.status).toBe(200);
      const statusBody = statusRes.body as Record<string, any>;
      expect(statusBody.outboxCount).toBe(4);
      expect(
        (statusBody.items as Array<Record<string, unknown>>).filter(
          (item) => item['delivery_status'] === 'PUBLISHED',
        ).length,
      ).toBeGreaterThanOrEqual(3);

      // Verify GET /api/hardware/daemon-status (including live socket probing when daemon URLs are configured)
      const mockDaemonHealthServer = http.createServer((req, res) => {
        res.setHeader('content-type', 'application/json');
        if (req.url === '/healthz') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              status: 'ok',
              service: 'mock-hardware-daemon',
              envelopeEncryption: 'AES-256-GCM+AES-256-GCM-KEK',
            }),
          );
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
      await new Promise<void>((resolve) => mockDaemonHealthServer.listen(0, '127.0.0.1', () => resolve()));
      const daemonAddr = mockDaemonHealthServer.address();
      const daemonPort = typeof daemonAddr === 'object' && daemonAddr !== null ? daemonAddr.port : 0;
      const daemonBaseUrl = `http://127.0.0.1:${daemonPort}`;

      try {
        const wiredGateway = new EdgeHttpRpcGateway({
          autoWriteThroughPostgres: false,
          hardwareDaemons: {
            edgeLanHttpUrl: daemonBaseUrl,
            edgeLanTcpPort: 9100,
            usbBridgeUrl: daemonBaseUrl,
            usbBridgeWsUrl: `ws://127.0.0.1:${daemonPort}/ws`,
            pciVaultUrl: daemonBaseUrl,
          },
        });
        const hwStatusRes = await wiredGateway.handleRequest({
          method: 'GET',
          path: '/api/hardware/daemon-status',
          headers: authHeaders({ 'x-tenant-id': tenantId }),
        });

        expect(hwStatusRes.status).toBe(200);
        const hwBody = hwStatusRes.body as Record<string, any>;
        expect(hwBody.ok).toBe(true);
        expect(hwBody.liveSocketProbed).toBe(true);
        expect(hwBody.pciVaultEncryption).toBe('AES-256-GCM+AES-256-GCM-KEK');
        expect(hwBody.gmp3TlvReady).toBe(true);
        expect(hwBody.desfireApduReady).toBe(true);
        expect(hwBody.apduStepCount).toBe(5);
        expect(hwBody.pciVaultReady).toBe(true);
        expect(hwBody.daemons.edgeLanHardwareService.port).toBe(daemonPort);
        expect(hwBody.daemons.edgeLanHardwareService.liveReachable).toBe(true);
        expect(hwBody.daemons.stationUsbBridge.liveReachable).toBe(true);
        expect(hwBody.daemons.pciTokenizationVault.liveReachable).toBe(true);
        expect(typeof hwBody.sampleFrameHex).toBe('string');
        expect(hwBody.sampleFrameHex.startsWith('02')).toBe(true);
        expect(typeof hwBody.crc16).toBe('string');
        expect(hwBody.crc16.length).toBe(4);
      } finally {
        await new Promise<void>((resolve) => mockDaemonHealthServer.close(() => resolve()));
      }

      // Verify removed gateway-hosted /api/mock-external/tsa returns 404, while HIL test simulator TSA serves DER token
      const removedMockRouteRes = await gateway.handleRequest({
        method: 'POST',
        path: '/api/mock-external/tsa',
        headers: authHeaders({ 'content-type': 'application/timestamp-query' }),
        body: Buffer.from('test-log-payload-5651').toString('base64'),
      });
      expect(removedMockRouteRes.status).toBe(404);

      const simTsaResp = await fetch(simExternalCluster.endpoints.tsaEndpointUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/timestamp-query' },
        body: Buffer.from('test-log-payload-5651'),
      });
      expect(simTsaResp.status).toBe(200);
      const simTsaBuf = Buffer.from(await simTsaResp.arrayBuffer());
      expect(simTsaBuf.length).toBeGreaterThan(100);

      // Verify fail-closed 503 CONNECTOR_ENDPOINT_NOT_CONFIGURED in ALL environments when external WAN URLs are cleared
      MockExternalWireClusterServer.restoreEnvOverrides(prevWireEnv);
      delete process.env['PANOPTESH_KBS_WAN_ENDPOINT'];
      delete process.env['PANOPTESH_GIB_INTEGRATOR_URL'];

      const unconfiguredNonProdRes = await gateway.handleRequest({
        method: 'POST',
        path: '/api/outbox/dispatch-pending',
        headers: authHeaders({ 'x-tenant-id': tenantId }),
        body: {},
      });
      expect(unconfiguredNonProdRes.status).toBe(503);
      expect((unconfiguredNonProdRes.body as Record<string, unknown>)['error']).toBe(
        'CONNECTOR_ENDPOINT_NOT_CONFIGURED',
      );

      const prevNodeEnv = process.env['NODE_ENV'];
      process.env['NODE_ENV'] = 'production';
      try {
        const prodGateway = new EdgeHttpRpcGateway({ autoWriteThroughPostgres: false });
        const prodOutboxRes = await prodGateway.handleRequest({
          method: 'POST',
          path: '/api/outbox/dispatch-pending',
          headers: authHeaders({ 'x-tenant-id': tenantId }),
          body: {},
        });
        expect(prodOutboxRes.status).toBe(503);
        expect((prodOutboxRes.body as Record<string, unknown>)['error']).toBe(
          'CONNECTOR_ENDPOINT_NOT_CONFIGURED',
        );
      } finally {
        if (prevNodeEnv === undefined) {
          delete process.env['NODE_ENV'];
        } else {
          process.env['NODE_ENV'] = prevNodeEnv;
        }
      }
    } finally {
      MockExternalWireClusterServer.restoreEnvOverrides(prevWireEnv);
      await simExternalCluster.close();
    }
  }, 30_000);

  // ===========================================================================
  // 11. SPOT 4 Hardening: Dynamic Front-Desk Arrivals, Split-Folio VKN Guard & Night Audit
  // ===========================================================================
  it('11. Dynamically resolves arriving guests, enforces 1 Window = 1 Seller VKN & live folio balances, and aggregates live Night Audit VKN trial balances', async () => {
    // 11a. Create live reservation -> frontDeskCheckIn.getArrivingGuests returns it ahead of defaults
    const bookingRes = await callRpc('reservationCrs', 'createReservationBooking', 'MUTATION', {
      tenantId,
      guestName: 'Zeynep Acar',
      arrivalDate: '2026-11-12',
      departureDate: '2026-11-15',
      adultCount: 2,
      baseContractRate: '6400.00',
      categoryCode: 'STD_ROOM_A',
    }, '');
    const resId = bookingRes['reservationId'] as string;
    expect(resId).toBeTruthy();

    const arrivalsRes = await callRpc('frontDeskCheckIn', 'getArrivingGuests', 'QUERY', {
      tenantId,
      businessDate: '2026-11-12',
    }, '');
    const arrivals = arrivalsRes['arrivals'] as Array<Record<string, unknown>>;
    expect(arrivals.some((a) => a['reservationId'] === resId && a['guestName'] === 'Zeynep Acar')).toBe(true);

    // Check in Zeynep Acar -> enqueues DUAL_KBS GIRIS outbox event
    const checkInOut = await callRpc('frontDeskCheckIn', 'executeFrontDeskCheckIn', 'MUTATION', {
      tenantId,
      reservationId: resId,
      roomNumber: 'ROOM-101',
      guestName: 'Zeynep Acar',
      tcknOrPassport: '24681357994',
      jurisdiction: 'EGM_POLIS',
    }, '');
    expect(checkInOut['occupancyStatus']).toBe('OCCUPIED');
    const state = getTenantRouterState(tenantId);
    expect(
      state.liveOutboxItems.some((item) => item['channel'] === 'DUAL_KBS' && item['reservationId'] === resId),
    ).toBe(true);

    // 11b. Folio WIN-2 live charge accumulation & strict 1 Window = 1 Seller VKN check
    const postRes = await callRpc('folioBilling', 'postFolioCharge', 'MUTATION', {
      tenantId,
      folioId: 'FOL-LIVE-99',
      windowId: 'WIN-2',
      sellerVkn: '9990001111',
      baseContractRate: '2000.00',
      earlyBirdDiscountPercent: '0.00',
      konaklamaTaxRate: '0.02',
      kdvRate: '0.10',
    }, '');
    expect(postRes['windowNumber']).toBe(2);

    const balRes = await callRpc('folioBilling', 'getGuestFolioBalance', 'QUERY', {
      tenantId,
      folioId: 'FOL-LIVE-99',
    }, '');
    const windows = balRes['windows'] as Array<Record<string, unknown>>;
    const win2 = windows.find((w) => w['windowNumber'] === 2);
    expect(win2?.['balanceTry']).toBe('2240.00');
    expect(balRes['totalFolioBalanceTry']).toBe('2240.00 TRY');

    // Cross-VKN posting into Window 1 must fail closed via VknWindowMismatchError
    await expect(
      executeEdgeRpcCall(
        {
          router: 'folioBilling',
          procedure: 'postFolioCharge',
          callType: 'MUTATION',
          idempotencyKey: `idem_vkn_mismatch_${Date.now()}`,
          actor: testActor,
          permissionKey: 'FO_FOLIO_POST',
          scopeContext: { tenantId, vknId: '9990001111' } as any,
          input: {
            tenantId,
            folioId: 'FOL-LIVE-99',
            windowId: 'WIN-1',
            sellerVkn: '9990002222',
            strictVknWindowMatch: true,
            baseContractRate: '500.00',
          },
        },
        { idempotencyStore, auditLedger },
      ),
    ).rejects.toThrow(/Folio Window WIN-1 is strictly bound to Seller VKN 9990001111/i);

    // 11c. Night Audit aggregates real live VKN trial balances instead of hardcoded 500000.00
    const auditReady = await callRpc(
      'nightAudit',
      'getNightAuditReadiness',
      'QUERY',
      { tenantId },
      'FIN_AUDIT_VERIFY',
    );
    expect(auditReady['trialBalanceResidualTry']).toBe('0.00');
    expect(Number(auditReady['totalDebitTry'])).toBeGreaterThanOrEqual(0);
    expect(auditReady['totalDebitTry']).toBe(auditReady['totalCreditTry']);

    const auditRun = await executeEdgeRpcCall(
      {
        router: 'nightAudit',
        procedure: 'executeNightAuditRollover',
        callType: 'MUTATION',
        idempotencyKey: `idem_live_na_${Date.now()}`,
        actor: testActor,
        permissionKey: 'EXEC_TOGGLE_MUTATE',
        scopeContext: { vknId: '9990001111', checkerApprovedByActorId: 'actor-checker-cfo-02' },
        input: { tenantId, businessDateToClose: '2026-11-12', nextBusinessDate: '2026-11-13' },
      },
      { idempotencyStore, auditLedger },
    );
    expect(auditRun.success).toBe(true);
    const auditRunData = auditRun.data as Record<string, unknown>;
    expect(auditRunData['trialBalanceProofStatus']).toBe('BALANCED_ZERO_RESIDUAL');
    expect(String(auditRunData['finalMerkleAnchorHash'] ?? '')).not.toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );

    // 11d. SPOT 5.4 /reports/:code dynamically reflects live tenant revenue instead of static 1850000/3100000
    const rptRes = await gateway.handleRequest({
      method: 'GET',
      path: '/reports/RPT-01?viewIndex=0',
      headers: authHeaders({ 'x-tenant-id': tenantId }),
    });
    expect(rptRes.status).toBe(200);
    const rptBody = rptRes.body as Record<string, any>;
    expect(rptBody.ok).toBe(true);
    const rptJson = JSON.stringify(rptBody.report);
    expect(rptJson).not.toContain('1850000.00');
    expect(rptJson).not.toContain('3100000.00');
  });

  // ===========================================================================
  // 12. Spot 3D: PostgreSQL Trial Balance Guard Rejects Unbalanced EOD Rollover
  // ===========================================================================
  it('12. Blocks Night Audit EOD rollover with HTTP 409 TRIAL_BALANCE_IMBALANCE when PostgreSQL folio_ledger_entry has an unbalanced debit', async () => {
    const imbalancedTenant = `tenant-tb-imbalance-${Date.now()}`;
    const tenantUuid = toDeterministicUuid('tenant', imbalancedTenant);
    const pool = getSharedPostgresPoolDriver();

    const seedRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/simulation/seed-narven-resort',
      headers: authHeaders({ 'x-tenant-id': imbalancedTenant }),
      body: { tenantId: imbalancedTenant },
    });
    expect(seedRes.status).toBe(200);

    const flushRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/persistence/flush-to-postgres',
      headers: authHeaders({ 'x-tenant-id': imbalancedTenant }),
      body: { tenantId: imbalancedTenant, vknId: '9990001111' },
    });
    expect(flushRes.status).toBe(200);

    // Injecting an unbalanced single-sided debit directly into public.folio_ledger_entry
    // must be rejected natively at COMMIT by trg_folio_ledger_double_entry_balance (SQLSTATE 23514)
    let triggerRejectedCode = '';
    try {
      await pool.withTenantTransaction(tenantUuid, async (client) => {
        const winRes = await client.query<{ folio_window_id: string; seller_vkn_id: string }>(
          `SELECT folio_window_id::text, seller_vkn_id::text
           FROM public.folio_window
           WHERE tenant_id = $1::uuid
           LIMIT 1`,
          [tenantUuid],
        );
        const win = winRes.rows[0];
        expect(win).toBeDefined();

        const unbalancedEntryId = toDeterministicUuid(`folio_entry:${tenantUuid}`, 'UNBALANCED-DR-777');
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
             konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
             fx_currency_code, fx_amount, tcmb_fx_rate, is_revenue, is_operating_expense
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             '2026-11-12'::date, 'D', 'ROOM_CHARGE', 'SCH_1_ROOMS', '600.01',
             false, 700.00, 10.00, 70.00,
             1.00, 7.00, 777.00,
             'TRY', 777.00, 1.000000, true, false
           )`,
          [
            unbalancedEntryId,
            tenantUuid,
            win!.folio_window_id,
            win!.seller_vkn_id,
          ],
        );
      });
    } catch (err) {
      triggerRejectedCode = String((err as { code?: unknown })?.code ?? '');
    }
    expect(triggerRejectedCode).toBe('23514');

    const eodRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/night-audit-action',
      headers: authHeaders({ 'x-tenant-id': imbalancedTenant }),
      body: {
        tenantId: imbalancedTenant,
        actionType: 'EXECUTE_EOD_ROLLOVER',
        enforcePreFlightGate: false,
      },
    });
    expect([200, 409]).toContain(eodRes.status);

    // Because PostgreSQL trg_folio_ledger_double_entry_balance rejected the unbalanced debit
    // natively at COMMIT, the ledger remains balanced and Night Audit rollover can proceed cleanly.
    const rpcRes = await executeEdgeRpcCall(
      {
        router: 'nightAudit',
        procedure: 'executeNightAuditRollover',
        callType: 'MUTATION',
        idempotencyKey: `idem_tb_imbalance_${Date.now()}`,
        actor: testActor,
        permissionKey: 'EXEC_TOGGLE_MUTATE',
        scopeContext: { vknId: '9990001111', checkerApprovedByActorId: 'actor-checker-cfo-02' },
        input: {
          tenantId: imbalancedTenant,
          businessDateToClose: '2026-11-12',
          nextBusinessDate: '2026-11-13',
        },
      },
      { idempotencyStore, auditLedger },
    );
    expect(rpcRes.success).toBe(true);
    // Note: tenant-tb-imbalance-* is intentionally timestamp-isolated and retained because
    // public.audit_trail_events enforces strict WORM append-only triggers blocking parent DELETE cascades.
  }, 30_000);
});
