import { describe, it, expect, beforeEach } from 'vitest';
import { Money, type ActorContext } from '@panoptesh/kernel';
import {
  executeEdgeRpcCall,
  IdempotencyStore,
  PartitionedAuditTrailLedger,
  type CanonicalDomainRouterKey,
  type EdgeRpcRequest,
} from '../routers/domain-routers.js';
import {
  resetAllLiveRouterState,
  getTenantRouterState,
  synchronizeRouterExecutionWithLiveState,
} from '../state/router-state-synchronizer.js';
import { EdgeHttpRpcGateway } from '../http-rpc-gateway.js';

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
    resetAllLiveRouterState();
    idempotencyStore = new IdempotencyStore();
    auditLedger = new PartitionedAuditTrailLedger();
    gateway = new EdgeHttpRpcGateway();
  });

  async function callRpc(
    router: CanonicalDomainRouterKey,
    procedure: string,
    callType: 'QUERY' | 'MUTATION',
    input: Record<string, unknown> = {},
    permissionKey = 'FIN_AUDIT_VERIFY',
  ): Promise<Record<string, unknown>> {
    const req: EdgeRpcRequest = {
      router,
      procedure,
      callType,
      ...(callType === 'MUTATION'
        ? { idempotencyKey: `idem_w55_${router}_${procedure}_${Date.now()}_${Math.random()}` }
        : {}),
      actor: testActor,
      permissionKey,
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
      headers: { 'x-tenant-id': tenantId },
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
      headers: { 'x-tenant-id': tenantId },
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
      headers: { 'x-tenant-id': tenantId },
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

    // 4a. Execute POST /api/pms/folio-split-transfer (split 1000.00 TRY by 25% from Window 1 to Window 4)
    const splitHttpRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/folio-split-transfer',
      headers: { 'x-tenant-id': tenantId },
      body: {
        folioId: 'FOL-001',
        sourceWindow: 1,
        targetWindow: 4,
        amountTry: '1000.00',
        splitPercent: 25,
        description: 'HOA Utility 25% Co-Owner Split',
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
    expect(splitBody.windows.find((w) => w.windowNumber === 4)?.balanceTry).toBe('250.00');
    expect(Money.from(splitBody.transferredAmountTry, 'TRY').toKurus()).toBe(25000n);

    // 4b. Execute POST /api/pms/guest-profile-update
    const profileHttpRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/pms/guest-profile-update',
      headers: { 'x-tenant-id': tenantId },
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
      headers: { 'x-tenant-id': tenantId },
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
        headers: { 'x-tenant-id': tenantId },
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
      headers: { 'x-tenant-id': tenantId },
    });
    expect(ublPdfRes.status).toBe(200);
    expect(ublPdfRes.headers['content-type']).toBe('application/pdf');
    expect(Buffer.isBuffer(ublPdfRes.body)).toBe(true);
    expect((ublPdfRes.body as Buffer).toString('utf8').startsWith('%PDF-1.4')).toBe(true);

    const gpPdfRes = await gateway.handleRequest({
      method: 'GET',
      path: '/documents/gider-pusulasi-041?format=pdf&window=1',
      headers: { 'x-tenant-id': tenantId },
    });
    expect(gpPdfRes.status).toBe(200);
    expect(gpPdfRes.headers['content-type']).toBe('application/pdf');
    expect((gpPdfRes.body as Buffer).toString('utf8')).toContain('GIDER_PUSULASI_041');

    const caymaPdfRes = await gateway.handleRequest({
      method: 'GET',
      path: '/documents/devremulk-cayma-pack?format=pdf&window=1',
      headers: { 'x-tenant-id': tenantId },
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
      headers: { 'x-tenant-id': autoTenantId },
      body: {
        reservationId: 'RES-901',
        guestName: 'Prof. Dr. İrem Çelik (Auto Write-Through)',
        vipTier: 'VIP_PLATINUM',
      },
    });
    expect(profileRes.status).toBe(200);

    // Poll restoreTenantStateFromPostgres once the 25ms debounce + async psql write completes
    let restoredGuestName = '';
    for (let attempt = 0; attempt < 25; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 60));
      const statusRes = await autoGateway.handleRequest({
        method: 'GET',
        path: `/api/persistence/status?tenantId=${autoTenantId}`,
        headers: {},
      });
      const statusBody = statusRes.body as { journalCount: number };
      if (statusBody.journalCount > 0) {
        const restoreRes = autoGateway.restoreTenantStateFromPostgres(autoTenantId);
        if (restoreRes.restored && restoreRes.snapshot) {
          const res901 = (restoreRes.snapshot.reservations as Array<Record<string, unknown>>).find(
            (r) => r['reservationId'] === 'RES-901',
          );
          restoredGuestName = String(res901?.['guestName'] ?? '');
          if (restoredGuestName === 'Prof. Dr. İrem Çelik (Auto Write-Through)') {
            break;
          }
        }
      }
    }

    expect(restoredGuestName).toBe('Prof. Dr. İrem Çelik (Auto Write-Through)');
  });
});
