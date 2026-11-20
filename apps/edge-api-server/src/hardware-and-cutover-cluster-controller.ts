import { Decimal, Money, Quantity } from '@panoptesh/kernel';
import {
  MockLogoRestServer,
  MockKaleLockAndTurnstileHardware,
  MockGmp3YnOkcFiscalTerminal,
  type DoorActivationState,
  type EncodedCardState,
  type TurnstileTapResponse,
  type DoorLockTapResponse,
  type Gmp3SettlementInput,
  type Gmp3TenderType,
} from '@panoptesh/hil-hardware-simulators';
import {
  importElektraMasterCrosswalk,
  runShadowReplayParityDiff,
  OvernightBetaCutoverRunbookExecutor,
  type ElektraMasterImportInput,
  type ReplayDailyComparisonItem,
  type CutoverTrialBalanceOpeningDebitsCredits,
  type CutoverCheckpointResult,
  type FivePointGoNoGoEvaluation,
} from '@panoptesh/elektra-cutover-cli';
import {
  getDefaultStatefulResortDb,
  type HousekeepingConditionStatus,
  type FrontOfficeOccupancyStatus,
} from './state/stateful-resort-database.js';
import { getRouterStateSynchronizer } from './state/router-state-synchronizer.js';

// Ensure Quantity.of convenience factory is available alongside Quantity.from
const quantityStatic = Quantity as unknown as {
  of?: (amount: Decimal | string | bigint, unit?: string) => Quantity;
};
if (!quantityStatic.of) {
  Object.defineProperty(Quantity, 'of', {
    value: (amount: Decimal | string | bigint, unit = 'UNIT'): Quantity =>
      Quantity.from(amount, unit),
    writable: true,
    configurable: true,
  });
}

function createQuantityOfOne(): Quantity {
  if (typeof quantityStatic.of === 'function') {
    return quantityStatic.of('1', 'UNIT');
  }
  return Quantity.from('1', 'UNIT');
}

export interface CutoverHistoryEntry {
  readonly runId: string;
  readonly executedAtIso: string;
  readonly crosswalkCount: number;
  readonly parityVarianceTry: string;
  readonly isBetaCutoverUnlocked: boolean;
  readonly overallStatus: string;
  readonly decision: string;
}

export interface TenantHardwareAndCutoverCluster {
  readonly tenantId: string;
  readonly logoRestServer: MockLogoRestServer;
  readonly kaleHardware: MockKaleLockAndTurnstileHardware;
  readonly gmp3Terminal: MockGmp3YnOkcFiscalTerminal;
  readonly cutoverHistory: CutoverHistoryEntry[];
}

export interface EncodeKaleCardAndSyncRoomInput {
  readonly tenantId: string;
  readonly cardUid: string;
  readonly stayId: string;
  readonly folioWindowId?: string | undefined;
  readonly primaryDoorAddr: string;
  readonly lockOffConnectingDoors?: string[] | undefined;
  readonly doorActivationState?: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | undefined;
  readonly unitReadinessStatus?: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED' | undefined;
  readonly turnstileZones?: string[] | undefined;
  readonly dailySpendCapTry?: string | undefined;
}

export interface EncodeKaleCardAndSyncRoomResult {
  readonly encodedCard: EncodedCardState;
  readonly doorAddr: string;
  readonly unitReadinessStatus: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED';
  readonly revision: number;
}

export interface TapTurnstileAndDoorLockInput {
  readonly tenantId: string;
  readonly cardUid: string;
  readonly turnstileId?: string | undefined;
  readonly zoneCode?: string | undefined;
  readonly doorAddr: string;
  readonly unitReadinessStatus?: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED' | undefined;
}

export interface TapTurnstileAndDoorLockResult {
  readonly cardUid: string;
  readonly turnstileResult: TurnstileTapResponse;
  readonly doorResult: DoorLockTapResponse;
  readonly finalCardState: EncodedCardState | undefined;
  readonly revision: number;
}

export interface SettleGmp3FiscalCheckInput {
  readonly tenantId: string;
  readonly checkId: string;
  readonly tableOrOutletId?: string | undefined;
  readonly itemGrossTry?: string | undefined;
  readonly kdvRatePercent?: 1 | 10 | 20 | undefined;
  readonly voluntaryTipTry?: string | undefined;
  readonly tenderType?:
    | 'CASH'
    | 'CREDIT_CARD'
    | 'PREPAID_WRISTBAND_WALLET'
    | 'ROOM_FOLIO_CHARGE'
    | undefined;
}

export interface SettleGmp3FiscalCheckResult {
  readonly checkId: string;
  readonly tableOrOutletId: string;
  readonly tenderType: Gmp3TenderType;
  readonly fiscalReceiptNo: string;
  readonly zNo: string;
  readonly priorOkcReceiptRef: string;
  readonly gibReceiptEttn: string;
  readonly grossTotalTry: string;
  readonly tipLiabilityTry: string;
  readonly taxableMatrahTry: string;
  readonly totalKdvTry: string;
  readonly revision: number;
}

export interface ExecuteElektraCutoverPipelineInput {
  readonly tenantId: string;
  readonly simulateVariance?: boolean | undefined;
}

export interface ExecuteElektraCutoverPipelineResult {
  readonly runId: string;
  readonly tenantId: string;
  readonly crosswalkSummary: {
    readonly totalReconstructedRecordCount: number;
    readonly roomsCount: number;
    readonly lockOffEdgesCount: number;
    readonly b2bContractsCount: number;
    readonly timesharesCount: number;
    readonly allTaggedIsReconstructed: boolean;
  };
  readonly shadowReplaySummary: {
    readonly daysReplayed: number;
    readonly totalUnexplainedVarianceTry: string;
    readonly isBetaCutoverUnlocked: boolean;
  };
  readonly runbookResult: {
    readonly overallStatus: 'SUCCESS_GO_LIVE' | 'ABORTED_ROLLBACK';
    readonly decision: 'GO' | 'NO_GO_ABORT';
    readonly stepsCount: number;
    readonly steps: readonly CutoverCheckpointResult[];
    readonly goNoGoEvaluation: FivePointGoNoGoEvaluation;
    readonly adminPolicyToggles: Record<string, string>;
  };
  readonly revision: number;
}

export interface HardwareAndCutoverStatusResult {
  readonly tenantId: string;
  readonly hilSimulatorsActive: boolean;
  readonly fireAlarmFailOpen: boolean;
  readonly cutoverRunsCount: number;
  readonly cutoverHistory: readonly CutoverHistoryEntry[];
}

const sharedTenantClusterRegistry = new Map<string, TenantHardwareAndCutoverCluster>();
let cutoverRunSequence = 100;

function normalizeTenantId(tenantId?: string): string {
  return tenantId && tenantId.trim().length > 0 ? tenantId.trim() : 'default-tenant';
}

function bumpTenantOperationalRevision(tenantId: string): number {
  const resortDb = getDefaultStatefulResortDb(tenantId);
  const synchronizer = getRouterStateSynchronizer(tenantId);
  const currentMax =
    resortDb.revisionCounter >= synchronizer.state.liveStateRevision
      ? resortDb.revisionCounter
      : synchronizer.state.liveStateRevision;
  const nextRev = currentMax + 1;
  resortDb.revisionCounter = nextRev;
  synchronizer.state.liveStateRevision = nextRev;
  return nextRev;
}

function mapReadinessToHkAndFo(
  readiness: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED',
): {
  hkConditionStatus: HousekeepingConditionStatus;
  foOccupancyStatus: FrontOfficeOccupancyStatus;
} {
  if (readiness === 'VACANT_DIRTY') {
    return { hkConditionStatus: 'DIRTY', foOccupancyStatus: 'VACANT' };
  }
  if (readiness === 'OCCUPIED') {
    return { hkConditionStatus: 'CLEAN', foOccupancyStatus: 'OCCUPIED' };
  }
  return { hkConditionStatus: 'INSPECTED', foOccupancyStatus: 'VACANT' };
}

export class HardwareAndCutoverClusterController {
  private readonly tenantRegistry: Map<string, TenantHardwareAndCutoverCluster>;

  constructor(registry: Map<string, TenantHardwareAndCutoverCluster> = sharedTenantClusterRegistry) {
    this.tenantRegistry = registry;
  }

  public getOrCreateTenantCluster(tenantId: string): TenantHardwareAndCutoverCluster {
    const safeTenantId = normalizeTenantId(tenantId);
    let cluster = this.tenantRegistry.get(safeTenantId);
    if (!cluster) {
      cluster = {
        tenantId: safeTenantId,
        logoRestServer: new MockLogoRestServer(),
        kaleHardware: new MockKaleLockAndTurnstileHardware(),
        gmp3Terminal: new MockGmp3YnOkcFiscalTerminal(),
        cutoverHistory: [],
      };
      this.tenantRegistry.set(safeTenantId, cluster);
    }
    return cluster;
  }

  public encodeKaleCardAndSyncRoom(
    input: EncodeKaleCardAndSyncRoomInput,
  ): EncodeKaleCardAndSyncRoomResult {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const cluster = this.getOrCreateTenantCluster(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    const unitReadinessStatus: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED' =
      input.unitReadinessStatus ?? 'VACANT_INSPECTED';
    const doorActivationState: DoorActivationState =
      input.doorActivationState ??
      (unitReadinessStatus === 'VACANT_DIRTY' ? 'HELD_UNTIL_ROOM_READY' : 'ACTIVE');

    cluster.kaleHardware.setUnitStatus(input.primaryDoorAddr, unitReadinessStatus);

    const dailySpendCap = Money.from(input.dailySpendCapTry ?? '5000.00', 'TRY');
    const buildingBlock = input.primaryDoorAddr.split('-')[0] || 'BLOCK-A1';
    const folioWindowId = input.folioWindowId ?? `FOLIO-${input.stayId}-W1`;

    const encodedCard = cluster.kaleHardware.encodeCard({
      encoderStationId: 'ENC-FD-01',
      cardUid: input.cardUid,
      stayId: input.stayId,
      folioWindowId,
      mediaType: 'MIFARE_DESFIRE_WRISTBAND_AND_KALE_CARD',
      kaleLockPayload: {
        lockMode: 'HYBRID_DATA_ON_CARD_AND_ONLINE_UPDATER',
        buildingBlock,
        primaryDoorAddr: input.primaryDoorAddr,
        lockOffConnectingDoors: input.lockOffConnectingDoors ?? [],
        validFromLocal: '2026-11-12T14:00:00',
        validUntilLocal: '2026-11-19T12:00:00',
        keySequenceCounter: 1,
        overridePreviousGuestKeys: true,
        doorActivationState,
      },
      panopteshMifareScopes: {
        scope1TurnstileZones: input.turnstileZones ?? [
          'ZONE_THERMAL_POOLS',
          'ZONE_SPA_WELLNESS',
          'ZONE_AQUAPARK',
        ],
        scope2Wallet: {
          mode: 'POST_PAID_FOLIO',
          dailySpendCapTry: dailySpendCap,
          offlineKioskPocketCapTry: Money.from('750.00', 'TRY'),
          alcoholAllowed: true,
        },
        scope3KidsClubGuardianOf: [],
        scope4BoardEntitlement: 'HALF_BOARD_PLUS',
      },
    });

    const { hkConditionStatus, foOccupancyStatus } = mapReadinessToHkAndFo(unitReadinessStatus);
    const keycardState: 'ACTIVE' | 'HELD_UNTIL_ROOM_READY' =
      doorActivationState === 'HELD_UNTIL_ROOM_READY' ? 'HELD_UNTIL_ROOM_READY' : 'ACTIVE';

    // Synchronize unit in StatefulResortOperationalDatabase & RouterStateSynchronizer
    const existingDbUnit = resortDb.physicalUnits.get(input.primaryDoorAddr);
    if (existingDbUnit) {
      existingDbUnit.hkConditionStatus = hkConditionStatus;
      existingDbUnit.foOccupancyStatus = foOccupancyStatus;
      existingDbUnit.activeStayId = input.stayId;
    } else {
      resortDb.physicalUnits.set(input.primaryDoorAddr, {
        unitId: input.primaryDoorAddr,
        unitNumber: input.primaryDoorAddr,
        categoryCode: 'STD_ROOM',
        role: 'STANDALONE',
        foOccupancyStatus,
        hkConditionStatus,
        activeStayId: input.stayId,
      });
    }

    const existingSyncUnit = synchronizer.state.units.get(input.primaryDoorAddr);
    if (existingSyncUnit) {
      existingSyncUnit.hkConditionStatus = hkConditionStatus;
      existingSyncUnit.foOccupancyStatus = foOccupancyStatus;
    } else {
      synchronizer.state.units.set(input.primaryDoorAddr, {
        unitId: input.primaryDoorAddr,
        unitNumber: input.primaryDoorAddr,
        categoryCode: 'STD_ROOM_A',
        role: 'STANDALONE_UNIT',
        foOccupancyStatus,
        hkConditionStatus,
        lockOffCoupled: (input.lockOffConnectingDoors?.length ?? 0) > 0,
        isOutOfOrder: false,
      });
    }

    // Synchronize stay in StatefulResortOperationalDatabase & RouterStateSynchronizer
    const existingStay = resortDb.stays.get(input.stayId);
    if (existingStay) {
      existingStay.unitId = input.primaryDoorAddr;
      existingStay.wristbandUid = input.cardUid;
      existingStay.keycardState = keycardState;
      existingStay.folioId = folioWindowId;
    } else {
      resortDb.stays.set(input.stayId, {
        stayId: input.stayId,
        reservationId: `RES-${input.stayId}`,
        unitId: input.primaryDoorAddr,
        guestName: 'Narven Thermal Guest',
        checkInAt: new Date().toISOString(),
        kbsStatus: 'DISPATCHED_EGM',
        folioId: folioWindowId,
        wristbandUid: input.cardUid,
        keycardState,
      });
    }

    const syncStayIdx = synchronizer.state.checkedInStays.findIndex(
      (s) => s['stayId'] === input.stayId,
    );
    const syncStayPayload: Record<string, unknown> = {
      stayId: input.stayId,
      unitId: input.primaryDoorAddr,
      wristbandUid: input.cardUid,
      keycardState,
      folioId: folioWindowId,
    };
    if (syncStayIdx >= 0) {
      synchronizer.state.checkedInStays[syncStayIdx] = {
        ...synchronizer.state.checkedInStays[syncStayIdx],
        ...syncStayPayload,
      };
    } else {
      synchronizer.state.checkedInStays.push(syncStayPayload);
    }

    // Synchronize wristband wallet limit in synchronizer & resortDb
    resortDb.wristbands.set(input.cardUid, {
      wristbandUid: input.cardUid,
      stayId: input.stayId,
      guestName: existingStay?.guestName ?? 'Narven Thermal Guest',
      ageCategory: 'ADULT',
      balanceTryString: dailySpendCap.amount.toFixed(2),
      chargeLimitTryString: dailySpendCap.amount.toFixed(2),
      status: 'ACTIVE',
    });
    synchronizer.state.liveWristbands.set(input.cardUid, {
      wristbandId: input.cardUid,
      balanceMoney: dailySpendCap,
      creditLimitMoney: dailySpendCap,
    });

    resortDb.outboxEvents.push({
      eventId: `EV-KALE-${input.cardUid}`,
      channel: 'KALE_KILIT_LOCK',
      referenceId: input.cardUid,
      status: 'ACKED',
      payloadSummary: `Encoded Kale card ${input.cardUid} for ${input.primaryDoorAddr} (${doorActivationState})`,
      createdAt: new Date().toISOString(),
    });

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      encodedCard,
      doorAddr: input.primaryDoorAddr,
      unitReadinessStatus,
      revision,
    };
  }

  public tapTurnstileAndDoorLock(
    input: TapTurnstileAndDoorLockInput,
  ): TapTurnstileAndDoorLockResult {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const cluster = this.getOrCreateTenantCluster(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    if (input.unitReadinessStatus) {
      cluster.kaleHardware.setUnitStatus(input.doorAddr, input.unitReadinessStatus);
      const { hkConditionStatus, foOccupancyStatus } = mapReadinessToHkAndFo(
        input.unitReadinessStatus,
      );
      const dbUnit = resortDb.physicalUnits.get(input.doorAddr);
      if (dbUnit) {
        dbUnit.hkConditionStatus = hkConditionStatus;
        dbUnit.foOccupancyStatus = foOccupancyStatus;
      }
      const syncUnit = synchronizer.state.units.get(input.doorAddr);
      if (syncUnit) {
        syncUnit.hkConditionStatus = hkConditionStatus;
        syncUnit.foOccupancyStatus = foOccupancyStatus;
      }
    }

    const turnstileResult = cluster.kaleHardware.tapTurnstile({
      turnstileId: input.turnstileId ?? 'TURN-THERMAL-01',
      zoneCode: input.zoneCode ?? 'ZONE_THERMAL_POOLS',
      cardUid: input.cardUid,
    });

    const doorResult = cluster.kaleHardware.tapDoorLock(input.doorAddr, input.cardUid);
    const finalCardState = cluster.kaleHardware.getCard(input.cardUid);

    if (finalCardState) {
      const stay = resortDb.stays.get(finalCardState.stayId);
      if (stay && finalCardState.kaleLockPayload.doorActivationState === 'ACTIVE') {
        stay.keycardState = 'ACTIVE';
      }
      if (doorResult.accessGranted) {
        const dbUnit = resortDb.physicalUnits.get(input.doorAddr);
        if (dbUnit) {
          dbUnit.foOccupancyStatus = 'OCCUPIED';
        }
        const syncUnit = synchronizer.state.units.get(input.doorAddr);
        if (syncUnit) {
          syncUnit.foOccupancyStatus = 'OCCUPIED';
        }
      }
    }

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      cardUid: input.cardUid,
      turnstileResult,
      doorResult,
      finalCardState,
      revision,
    };
  }

  public settleGmp3FiscalCheck(
    input: SettleGmp3FiscalCheckInput,
  ): SettleGmp3FiscalCheckResult {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const cluster = this.getOrCreateTenantCluster(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    const itemGross = Money.from(input.itemGrossTry ?? '1100.00', 'TRY');
    const voluntaryTip = Money.from(input.voluntaryTipTry ?? '100.00', 'TRY');
    const totalTenderAmount = itemGross.add(voluntaryTip);
    const kdvRate: 1 | 10 | 20 = input.kdvRatePercent ?? 10;
    const taxDepartment: 1 | 2 | 3 = kdvRate === 1 ? 1 : kdvRate === 20 ? 3 : 2;
    const tenderType: Gmp3TenderType = input.tenderType ?? 'CREDIT_CARD';
    const tableOrOutletId = input.tableOrOutletId ?? 'OUT-THERMAL-REST-01';

    const settlementInput: Gmp3SettlementInput = {
      checkId: input.checkId,
      tableOrOutletId,
      posTerminalId: 'POS-TERM-GMP3-01',
      items: [
        {
          pluCode: 'PLU-THERMAL-01',
          name: 'Narven Thermal Grill & Cure Menu',
          quantity: createQuantityOfOne(),
          unitPrice: itemGross,
          taxDepartment,
          kdvRatePercent: kdvRate,
          isAlcohol: false,
        },
      ],
      voluntaryTipAmount: voluntaryTip,
      tenders: [
        {
          tenderType,
          amount: totalTenderAmount,
          ...(tenderType === 'CREDIT_CARD'
            ? { cardAuthData: { maskedPan: '454360******1234' } }
            : {}),
        },
      ],
    };

    const res = cluster.gmp3Terminal.settleCheck(settlementInput);

    const grossTotalTry = res.grossFolioCheckTotalMoney.amount.toFixed(2);
    const tipLiabilityTry = res.tipLiabilityMoney.amount.toFixed(2);
    const taxableMatrahTry = res.taxableMatrahMoney.amount.toFixed(2);
    const totalKdvTry = res.totalKdvMoney.amount.toFixed(2);

    // Record settled check and fiscal receipt in StatefulResortOperationalDatabase & RouterStateSynchronizer
    resortDb.posChecks.set(input.checkId, {
      checkId: input.checkId,
      outletId: tableOrOutletId,
      tableNo: tableOrOutletId,
      status: tenderType === 'ROOM_FOLIO_CHARGE' ? 'POSTED_TO_FOLIO' : 'SETTLED',
      grossTotalTryString: grossTotalTry,
      items: [
        {
          skuCode: 'PLU-THERMAL-01',
          name: 'Narven Thermal Grill & Cure Menu',
          courseNo: 1,
          priceTryString: itemGross.amount.toFixed(2),
        },
      ],
    });

    synchronizer.state.livePosChecks.set(input.checkId, {
      checkId: input.checkId,
      tableNumber: tableOrOutletId,
      outletId: tableOrOutletId,
      subtotalTry: itemGross.amount.toFixed(2),
      grossTotalTry,
      tipLiabilityTry,
      taxableMatrahTry,
      totalKdvTry,
      settledStatus: 'SETTLED',
      fiscalReceiptNo: res.fiscalReceiptNo,
      zNo: res.zNo,
      priorOkcReceiptRef: res.priorOkcReceiptRef,
      gibReceiptEttn: res.gibReceiptEttn,
      tenderType,
    });

    const outboxEventId = `EV-GMP3-${input.checkId}-${res.fiscalReceiptNo}`;
    resortDb.outboxEvents.push({
      eventId: outboxEventId,
      channel: 'GIB_EFATURA',
      referenceId: res.priorOkcReceiptRef,
      status: 'ACKED',
      payloadSummary: `GMP-3 YN OKC Receipt ${res.priorOkcReceiptRef} (${grossTotalTry} TRY, ETTN ${res.gibReceiptEttn})`,
      createdAt: new Date().toISOString(),
    });
    synchronizer.state.liveOutboxItems.push({
      id: outboxEventId,
      eventId: outboxEventId,
      type: 'GMP3_OKC_RECEIPT',
      channel: 'GIB_EFATURA',
      status: 'ACKED',
      docNumber: res.priorOkcReceiptRef,
      gibReceiptEttn: res.gibReceiptEttn,
    });

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      checkId: input.checkId,
      tableOrOutletId,
      tenderType,
      fiscalReceiptNo: res.fiscalReceiptNo,
      zNo: res.zNo,
      priorOkcReceiptRef: res.priorOkcReceiptRef,
      gibReceiptEttn: res.gibReceiptEttn,
      grossTotalTry,
      tipLiabilityTry,
      taxableMatrahTry,
      totalKdvTry,
      revision,
    };
  }

  public executeElektraCutoverPipeline(
    input: ExecuteElektraCutoverPipelineInput,
  ): ExecuteElektraCutoverPipelineResult {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const cluster = this.getOrCreateTenantCluster(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    cutoverRunSequence += 1;
    const runId = `CUTOVER-NARVEN-${cutoverRunSequence}`;
    const executedAt = new Date('2026-11-08T00:15:00Z');
    const executedAtIso = executedAt.toISOString();

    // -------------------------------------------------------------------------
    // Phase A.1: Master Crosswalk Freeze & Ingestion
    // -------------------------------------------------------------------------
    const masterImportInput: ElektraMasterImportInput = {
      rooms: [
        {
          roomId: 'ELEK-PAR-200',
          roomNumber: '200',
          categoryCode: 'SUITE_2BR_LOCKOFF',
          buildingBlock: 'BLOCK-B1',
          isLockOffChild: false,
          doorLockHardwareAddr: 'B-200',
          currentKeySeqCounter: 4,
        },
        {
          roomId: 'ELEK-CH-200A',
          roomNumber: '200A',
          categoryCode: 'STD_ROOM_A',
          buildingBlock: 'BLOCK-B1',
          isLockOffChild: true,
          parentRoomId: 'ELEK-PAR-200',
          connectingDoorAddr: 'CONN-B-200A',
          doorLockHardwareAddr: 'B-200A',
          currentKeySeqCounter: 4,
        },
        {
          roomId: 'ELEK-CH-200B',
          roomNumber: '200B',
          categoryCode: 'STD_ROOM_B',
          buildingBlock: 'BLOCK-B1',
          isLockOffChild: true,
          parentRoomId: 'ELEK-PAR-200',
          connectingDoorAddr: 'CONN-B-200B',
          doorLockHardwareAddr: 'B-200B',
          currentKeySeqCounter: 4,
        },
        {
          roomId: 'ELEK-VILLA-305',
          roomNumber: '305',
          categoryCode: 'VILLA_DELUXE',
          buildingBlock: 'BLOCK-VILLA',
          isLockOffChild: false,
          doorLockHardwareAddr: 'V-305',
          currentKeySeqCounter: 2,
        },
      ],
      contracts: [
        {
          contractId: 'CTR-ELEK-ETS-2026',
          agencyCode: 'AGY-ETS',
          agencyName: 'ETS Tur',
          currency: 'TRY',
          marketSegment: 'DOMESTIC_THERMAL_B2B',
          contractedDailyRate: Money.from('4200.00', 'TRY'),
          earlyBirdDiscountPct: new Decimal('15'),
          paymentTermsDays: 14,
          validFrom: '2026-01-01',
          validUntil: '2026-12-31',
        },
        {
          contractId: 'CTR-ELEK-JOLLY-2026',
          agencyCode: 'AGY-JOLLY',
          agencyName: 'Jolly Tur',
          currency: 'TRY',
          marketSegment: 'DOMESTIC_THERMAL_B2B',
          contractedDailyRate: Money.from('4000.00', 'TRY'),
          earlyBirdDiscountPct: new Decimal('12'),
          paymentTermsDays: 21,
          validFrom: '2026-01-01',
          validUntil: '2026-12-31',
        },
      ],
      timeshares: [
        {
          deedContractId: 'DVR-ELEK-2026-101',
          ownerFullName: 'Selim Karahan',
          ownerTcknOrVkn: '23456789012',
          unitNumber: '301',
          annualPeriodNo: 18,
          contractDate: '2026-11-01',
          coolingOffLockedUntil: '2026-11-15T23:59:59Z',
          coolingOffStatus: 'LOCKED',
          senetNotes: [
            {
              senetNumber: 'SNT-ELEK-101-01',
              installmentNo: 1,
              dueDate: '2026-12-15',
              nominalAmount: Money.from('25000.00', 'TRY'),
              protestStatus: 'CLEAN',
            },
            {
              senetNumber: 'SNT-ELEK-101-02',
              installmentNo: 2,
              dueDate: '2027-01-15',
              nominalAmount: Money.from('25000.00', 'TRY'),
              protestStatus: 'CLEAN',
            },
          ],
        },
        {
          deedContractId: 'DVR-ELEK-2026-102',
          ownerFullName: 'Zeynep Aydin',
          ownerTcknOrVkn: '34567890123',
          unitNumber: '302',
          annualPeriodNo: 22,
          contractDate: '2026-09-10',
          coolingOffLockedUntil: '2026-09-24T23:59:59Z',
          coolingOffStatus: 'UNLOCKED_MATURED',
          senetNotes: [
            {
              senetNumber: 'SNT-ELEK-102-01',
              installmentNo: 1,
              dueDate: '2026-12-01',
              nominalAmount: Money.from('30000.00', 'TRY'),
              protestStatus: 'CLEAN',
            },
          ],
        },
      ],
      logoAccounts: [
        {
          elektraAccountCode: 'ELK-108-POS',
          logoGlCode: '108.01.001',
          accountDescription: 'Kredi Karti Pos Tahsilatlari',
        },
        {
          elektraAccountCode: 'ELK-120-ACENTA',
          logoGlCode: '120.01.001',
          logoCariArpCode: '120.01.ETS',
          accountDescription: 'Yurtici Acenta Alacaklari',
        },
        {
          elektraAccountCode: 'ELK-600-ODA',
          logoGlCode: '600.01.001',
          accountDescription: 'Yurtici Konaklama Gelirleri',
        },
        {
          elektraAccountCode: 'ELK-360-KDV',
          logoGlCode: '360.01.010',
          accountDescription: 'Hesaplanan Konaklama KDV %10',
        },
      ],
    };

    const crosswalk = importElektraMasterCrosswalk(masterImportInput, executedAt);

    const allTaggedIsReconstructed =
      crosswalk.rooms.every((r) => r.metadata.is_reconstructed === true) &&
      crosswalk.lockOffDagEdges.every((e) => e.metadata.is_reconstructed === true) &&
      crosswalk.b2bContracts.every((c) => c.metadata.is_reconstructed === true) &&
      crosswalk.timeshares.every((t) => t.metadata.is_reconstructed === true) &&
      crosswalk.logoMap.every((l) => l.metadata.is_reconstructed === true);

    // -------------------------------------------------------------------------
    // Phase A.2-A.3: 7-Day Parallel Shadow-Replay & Penny-by-Penny Parity Diff
    // -------------------------------------------------------------------------
    const replayDates = [
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
      '2026-11-06',
      '2026-11-07',
    ];

    const dailyComparisons: ReplayDailyComparisonItem[] = replayDates.map((businessDate, idx) => {
      const legacyRoomRev = Money.from('180000.00', 'TRY');
      const panopteshRoomRev =
        input.simulateVariance === true && idx === 6
          ? Money.from('180015.00', 'TRY')
          : Money.from('180000.00', 'TRY');
      const childPricing = Money.from('12000.00', 'TRY');
      const kdv = Money.from('19200.00', 'TRY');
      const kv = Money.from('3840.00', 'TRY');
      const glTotal = Money.from('215040.00', 'TRY');

      return {
        businessDate,
        legacyRoomRevenue: legacyRoomRev,
        panopteshRoomRevenue: panopteshRoomRev,
        legacyChildPricing: childPricing,
        panopteshChildPricing: childPricing,
        legacyKdv: kdv,
        panopteshKdv: kdv,
        legacyKv: kv,
        panopteshKv: kv,
        legacyLogoGlDebit: glTotal,
        panopteshLogoGlDebit: glTotal,
        legacyLogoGlCredit: glTotal,
        panopteshLogoGlCredit: glTotal,
      };
    });

    const parity = runShadowReplayParityDiff(dailyComparisons);

    // -------------------------------------------------------------------------
    // Phase B: Overnight Beta Cutover Runbook (23:30 -> 07:00)
    // -------------------------------------------------------------------------
    const openingBalance = Money.from('1505280.00', 'TRY');
    const panopteshOpeningBalance = parity.isBetaCutoverUnlocked
      ? openingBalance
      : openingBalance.add(parity.totalUnexplainedVariance);
    const trialBalanceProof: CutoverTrialBalanceOpeningDebitsCredits = {
      openingDebits: openingBalance,
      openingCredits: openingBalance,
      elektraWebClosingBalance: openingBalance,
      panopteshOpeningBalance,
    };

    const runbookExecutor = new OvernightBetaCutoverRunbookExecutor();
    const runbook = runbookExecutor.executeRunbook({
      trialBalanceProof,
      roomCountInHouseAndOtbParity: true,
      physicalKaleJoinCardTestPass: true,
      gmp3TestReceiptPass: true,
      logoKbsHeartbeatPass: true,
    });

    // Post opening cutover GL voucher to MockLogoRestServer
    cluster.logoRestServer.postGlVoucher({
      TYPE: 1,
      DATE: '2026-11-08',
      AUXIL_CODE: 'CUTOVER26',
      DOC_NUMBER: `CUTOVER_${runId}`.slice(0, 32),
      NOTES1: `ElektraWeb Cutover Opening Balance Proof (${openingBalance.format()})`,
      TRANSACTIONS: {
        items: [
          {
            GL_CODE: '120.01.001',
            DEBIT: openingBalance.amount.toFixed(2),
            CREDIT: '0.00',
          },
          {
            GL_CODE: '600.01.001',
            DEBIT: '0.00',
            CREDIT: openingBalance.amount.toFixed(2),
          },
        ],
      },
    });

    // -------------------------------------------------------------------------
    // Hydrate Reconstructed Records into StatefulResortOperationalDatabase & Synchronizer
    // -------------------------------------------------------------------------
    const childIdsByParent = new Map<string, string[]>();
    for (const edge of crosswalk.lockOffDagEdges) {
      const list = childIdsByParent.get(edge.parentRoomId) ?? [];
      list.push(edge.childRoomId);
      childIdsByParent.set(edge.parentRoomId, list);
    }

    for (const r of crosswalk.rooms) {
      cluster.kaleHardware.setDoorLockState(r.doorLockHardwareAddr, {
        currentKeySequenceCounter: r.keySequenceCounter,
        isOnline: true,
      });
      cluster.kaleHardware.setUnitStatus(r.doorLockHardwareAddr, 'VACANT_INSPECTED');

      const childIds = childIdsByParent.get(r.roomId);
      const dbRole = r.isLockOffChild ? 'CHILD' : childIds?.length ? 'PARENT' : 'STANDALONE';
      const syncRole = r.isLockOffChild
        ? 'CHILD_LEAF'
        : childIds?.length
          ? 'PARENT_COMPOSITE'
          : 'STANDALONE_UNIT';

      resortDb.physicalUnits.set(r.roomId, {
        unitId: r.roomId,
        unitNumber: r.roomNumber,
        categoryCode: r.categoryCode,
        role: dbRole,
        ...(r.parentRoomId ? { parentUnitId: r.parentRoomId } : {}),
        ...(childIds?.length ? { childUnitIds: childIds } : {}),
        foOccupancyStatus: 'VACANT',
        hkConditionStatus: 'INSPECTED',
      });

      synchronizer.state.units.set(r.roomId, {
        unitId: r.roomId,
        unitNumber: r.roomNumber,
        categoryCode: r.categoryCode,
        role: syncRole,
        ...(r.parentRoomId ? { parentUnitId: r.parentRoomId } : {}),
        ...(childIds?.length ? { childUnitIds: childIds } : {}),
        foOccupancyStatus: 'VACANT',
        hkConditionStatus: 'INSPECTED',
        lockOffCoupled: Boolean(r.isLockOffChild || childIds?.length),
        isOutOfOrder: false,
      });
    }

    for (const c of crosswalk.b2bContracts) {
      resortDb.b2bContracts.set(c.contractId, {
        contractId: c.contractId,
        agencyName: c.agencyName,
        allotmentRooms: 25,
        soldRooms: 15,
        stopSaleActive: false,
        proformaMatched: true,
      });

      const existingContractIdx = synchronizer.state.liveContracts.findIndex(
        (item) => item['contractCode'] === c.contractId,
      );
      const contractPayload: Record<string, unknown> = {
        contractCode: c.contractId,
        agencyCode: c.agencyCode,
        agencyName: c.agencyName,
        committedRooms: 25,
        utilizedRooms: 15,
        remainingRooms: 10,
        releaseDays: c.paymentTermsDays,
        stopSaleActive: false,
        is_reconstructed: c.metadata.is_reconstructed,
      };
      if (existingContractIdx >= 0) {
        synchronizer.state.liveContracts[existingContractIdx] = contractPayload;
      } else {
        synchronizer.state.liveContracts.push(contractPayload);
      }
    }

    for (const ts of crosswalk.timeshares) {
      resortDb.devremulkContracts.set(ts.deedContractId, {
        contractId: ts.deedContractId,
        buyerName: ts.ownerFullName,
        unitId: ts.unitNumber,
        weekNo: ts.annualPeriodNo,
        tapuStatus: ts.isCoolingOffActive ? 'PRE_CONTRACT' : 'WEBTAPU_REGISTERED',
        contractStatus: 'ACTIVE',
      });

      synchronizer.state.liveDevremulkContracts.set(ts.deedContractId, {
        contractId: ts.deedContractId,
        contractNumber: ts.deedContractId,
        buyerName: ts.ownerFullName,
        unitId: ts.unitNumber,
        weekNo: ts.annualPeriodNo,
        contractStatus: ts.isCoolingOffActive
          ? 'SIGNED_14D_COOLING_OFF_LOCKED'
          : 'ACTIVE_MATURED',
        tapuSafeguardLock: ts.isCoolingOffActive,
        totalAmountTry: ts.totalSenetNominalAmount.amount.toFixed(2),
        is_reconstructed: ts.metadata.is_reconstructed,
      });
    }

    for (const rawTs of masterImportInput.timeshares) {
      for (const note of rawTs.senetNotes) {
        resortDb.senetNotes.set(note.senetNumber, {
          senetId: note.senetNumber,
          contractId: rawTs.deedContractId,
          maturityDate: note.dueDate,
          nominalAmountTryString: note.nominalAmount.amount.toFixed(2),
          status: 'IN_VAULT',
        });
        synchronizer.state.liveSenetNotes.set(note.senetNumber, {
          noteId: note.senetNumber,
          contractId: rawTs.deedContractId,
          sequenceNumber: note.installmentNo,
          noteAmountTry: note.nominalAmount.amount.toFixed(2),
          status: 'ACTIVE_IN_VAULT',
          senetType: 'NAMA_YAZILI',
          isCiroEdilemez: true,
          is_reconstructed: true,
        });
      }
    }

    const historyEntry: CutoverHistoryEntry = {
      runId,
      executedAtIso,
      crosswalkCount: crosswalk.totalReconstructedRecordCount,
      parityVarianceTry: parity.totalUnexplainedVariance.amount.toFixed(2),
      isBetaCutoverUnlocked: parity.isBetaCutoverUnlocked,
      overallStatus: runbook.overallStatus,
      decision: runbook.goNoGoEvaluation.decision,
    };
    cluster.cutoverHistory.push(historyEntry);

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      runId,
      tenantId: safeTenantId,
      crosswalkSummary: {
        totalReconstructedRecordCount: crosswalk.totalReconstructedRecordCount,
        roomsCount: crosswalk.rooms.length,
        lockOffEdgesCount: crosswalk.lockOffDagEdges.length,
        b2bContractsCount: crosswalk.b2bContracts.length,
        timesharesCount: crosswalk.timeshares.length,
        allTaggedIsReconstructed,
      },
      shadowReplaySummary: {
        daysReplayed: parity.daysReplayed,
        totalUnexplainedVarianceTry: parity.totalUnexplainedVariance.amount.toFixed(2),
        isBetaCutoverUnlocked: parity.isBetaCutoverUnlocked,
      },
      runbookResult: {
        overallStatus: runbook.overallStatus,
        decision: runbook.goNoGoEvaluation.decision,
        stepsCount: runbook.steps.length,
        steps: runbook.steps,
        goNoGoEvaluation: runbook.goNoGoEvaluation,
        adminPolicyToggles: runbook.adminPolicyToggles,
      },
      revision,
    };
  }

  public getHardwareAndCutoverStatus(tenantId: string): HardwareAndCutoverStatusResult {
    const safeTenantId = normalizeTenantId(tenantId);
    const cluster = this.getOrCreateTenantCluster(safeTenantId);
    return {
      tenantId: safeTenantId,
      hilSimulatorsActive: true,
      fireAlarmFailOpen: cluster.kaleHardware.isFireAlarmActive(),
      cutoverRunsCount: cluster.cutoverHistory.length,
      cutoverHistory: [...cluster.cutoverHistory],
    };
  }
}
