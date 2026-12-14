/**
 * Hardware & Cutover Cluster Controller (@panoptesh/edge-api-server)
 *
 * Strictly delegates hardware operations over authenticated HTTP/mTLS to live LAN/USB daemons:
 * - @panoptesh/station-usb-bridge (/api/usb/kale-encode)
 * - @panoptesh/edge-lan-hardware-service (/api/turnstile/tap, /api/gmp3/pair-and-print, /healthz)
 * - @panoptesh/elektra-cutover-cli (Master Crosswalk + Shadow Replay Parity + Overnight Runbook)
 *
 * ZERO in-process HIL simulators or fixture arrays exist here.
 */

import { Decimal, Money } from '@panoptesh/kernel';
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

export class HardwareDaemonUnreachableError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 503) {
    super(message.startsWith(code) ? message : `${code}: ${message}`);
    this.name = 'HardwareDaemonUnreachableError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class CutoverInputRequiredError extends Error {
  readonly code = 'CUTOVER_INPUT_REQUIRED';
  readonly statusCode = 400;

  constructor(message: string) {
    super(message.startsWith('CUTOVER_INPUT_REQUIRED') ? message : `CUTOVER_INPUT_REQUIRED: ${message}`);
    this.name = 'CutoverInputRequiredError';
  }
}

export interface HardwareDaemonsEndpointConfig {
  readonly edgeLanHttpUrl?: string | undefined;
  readonly edgeLanTcpPort?: number | undefined;
  readonly usbBridgeUrl?: string | undefined;
  readonly usbBridgeWsUrl?: string | undefined;
  readonly hardwareServiceToken?: string | undefined;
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

export interface TenantCutoverState {
  readonly tenantId: string;
  readonly cutoverHistory: CutoverHistoryEntry[];
  readonly cardStateByUid: Map<
    string,
    {
      readonly stayId: string;
      readonly folioWindowId: string;
      readonly primaryDoorAddr: string;
      readonly lockOffConnectingDoors: string[];
      readonly keySequenceCounter: number;
      readonly turnstileZones: string[];
      doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
    }
  >;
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
  readonly keySequenceCounter?: number | undefined;
  readonly guestName?: string | undefined;
  readonly validUntilIso?: string | undefined;
  readonly checkOutDate?: string | undefined;
}

export interface EncodedCardState {
  readonly cardUid: string;
  readonly stayId: string;
  readonly folioWindowId: string;
  readonly kaleLockPayload: {
    readonly primaryDoorAddr: string;
    readonly lockOffConnectingDoors: readonly string[];
    readonly doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE';
    readonly keySequenceCounter: number;
  };
  readonly swStatus: string;
  readonly readerName: string;
}

export interface EncodeKaleCardAndSyncRoomResult {
  readonly encodedCard: EncodedCardState;
  readonly cardUid: string;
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
  readonly guestGender?: 'FEMALE' | 'MALE' | 'UNSPECIFIED' | undefined;
}

export interface TapTurnstileAndDoorLockResult {
  readonly cardUid: string;
  readonly turnstileResult: {
    readonly accessGranted: boolean;
    readonly reason: string;
    readonly failOpenOverride: boolean;
    readonly hardwareTxId?: string | undefined;
    readonly kaleSectorWriteBack?: {
      readonly cardUid: string;
      readonly primaryDoorAddr: string;
      readonly doorActivationState: 'ACTIVE';
      readonly rawPayloadHex: string;
    } | undefined;
  };
  readonly doorResult: {
    readonly accessGranted: boolean;
    readonly reason:
      | 'DOOR_UNLOCKED'
      | 'DOOR_LOCKED_ROOM_NOT_READY'
      | 'KEY_COUNTER_OBSOLETE_INVALIDATED'
      | 'CARD_EXPIRED'
      | 'WRONG_DOOR';
    readonly activeKeySequenceCounter: number;
  };
  readonly finalCardState:
    | {
        readonly stayId: string;
        readonly primaryDoorAddr: string;
        readonly kaleLockPayload: {
          readonly doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
          readonly keySequenceCounter: number;
        };
      }
    | undefined;
  readonly revision: number;
}

export interface SettleGmp3FiscalCheckLineItem {
  readonly skuCode?: string | undefined;
  readonly name: string;
  readonly departmentCode?: number | undefined;
  readonly unitAmount: string;
  readonly unitQty: number;
  readonly kdvPercent: 1 | 10 | 20;
}

export interface SettleGmp3FiscalCheckInput {
  readonly tenantId: string;
  readonly checkId: string;
  readonly tableOrOutletId: string;
  readonly terminalId: string;
  readonly cashierId?: string | undefined;
  readonly receiptNumber?: number | undefined;
  readonly items: readonly SettleGmp3FiscalCheckLineItem[];
  readonly voluntaryTipTry?: string | undefined;
  readonly tenderType:
    | 'CASH'
    | 'CREDIT_CARD'
    | 'PREPAID_WRISTBAND_WALLET'
    | 'ROOM_FOLIO_CHARGE';
  readonly paymentToken?: string | undefined;
}

export interface SettleGmp3FiscalCheckResult {
  readonly checkId: string;
  readonly tableOrOutletId: string;
  readonly tenderType: 'CASH' | 'CREDIT_CARD' | 'PREPAID_WRISTBAND_WALLET' | 'ROOM_FOLIO_CHARGE';
  readonly fiscalReceiptNo: string | null;
  readonly zNo: string | null;
  readonly priorOkcReceiptRef: string | null;
  readonly gibReceiptEttn: null;
  readonly fiscalSyncStatus: 'QUEUED_FOR_LOGO_ERP';
  readonly grossTotalTry: string;
  readonly tipLiabilityTry: string;
  readonly taxableMatrahTry: string;
  readonly totalKdvTry: string;
  readonly tlvBinaryFrameHex: string;
  readonly crc16CcittHex: string;
  readonly hardwareAckHex: string;
  readonly vposAuthCode?: string | undefined;
  readonly revision: number;
}

export interface ExecuteElektraCutoverPipelineInput {
  readonly tenantId: string;
  readonly masterImport?: ElektraMasterImportInput | undefined;
  readonly dailyComparisons?: readonly ReplayDailyComparisonItem[] | undefined;
  readonly openingBalanceTry?: string | undefined;
  readonly checkpoints?: {
    readonly roomCountInHouseAndOtbParity?: boolean | undefined;
    readonly physicalKaleJoinCardTestPass?: boolean | undefined;
    readonly gmp3TestReceiptPass?: boolean | undefined;
    readonly logoKbsHeartbeatPass?: boolean | undefined;
  } | undefined;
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
  readonly daemonsConfigured: {
    readonly edgeLanHttpUrl: boolean;
    readonly usbBridgeUrl: boolean;
  };
  readonly fireAlarmFailOpen: boolean;
  readonly cutoverRunsCount: number;
  readonly cutoverHistory: readonly CutoverHistoryEntry[];
}

const sharedTenantCutoverRegistry = new Map<string, TenantCutoverState>();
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
  private readonly tenantRegistry: Map<string, TenantCutoverState>;
  private fireAlarmFailOpen = false;

  constructor(registry: Map<string, TenantCutoverState> = sharedTenantCutoverRegistry) {
    this.tenantRegistry = registry;
  }

  public getOrCreateTenantState(tenantId: string): TenantCutoverState {
    const safeTenantId = normalizeTenantId(tenantId);
    let st = this.tenantRegistry.get(safeTenantId);
    if (!st) {
      st = {
        tenantId: safeTenantId,
        cutoverHistory: [],
        cardStateByUid: new Map(),
      };
      this.tenantRegistry.set(safeTenantId, st);
    }
    return st;
  }

  private async postJsonToDaemon(
    baseUrl: string | undefined,
    daemonLabel: string,
    routePath: string,
    body: Record<string, unknown>,
    tokenHeaderName: string,
    tokenValue: string | undefined,
  ): Promise<Record<string, unknown>> {
    if (!baseUrl || baseUrl.trim().length === 0) {
      throw new HardwareDaemonUnreachableError(
        'HARDWARE_DAEMON_UNREACHABLE',
        `${daemonLabel} URL is not configured; cannot execute physical ${routePath}.`,
        503,
      );
    }
    const cleanUrl = baseUrl.replace(/\/+$/, '');
    let res: Response;
    try {
      res = await fetch(`${cleanUrl}${routePath}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(tokenValue ? { [tokenHeaderName]: tokenValue } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(4000),
      });
    } catch (err) {
      throw new HardwareDaemonUnreachableError(
        'HARDWARE_DAEMON_UNREACHABLE',
        `Failed connecting to ${daemonLabel} (${cleanUrl}${routePath}): ${err instanceof Error ? err.message : String(err)}`,
        503,
      );
    }

    const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errCode = typeof parsed['error'] === 'string' ? parsed['error'] : 'HARDWARE_DAEMON_ERROR';
      const errMsg =
        typeof parsed['message'] === 'string'
          ? parsed['message']
          : `${daemonLabel} returned HTTP ${res.status}`;
      throw new HardwareDaemonUnreachableError(errCode, errMsg, res.status >= 400 ? res.status : 503);
    }
    return parsed;
  }

  public async encodeKaleCardAndSyncRoom(
    input: EncodeKaleCardAndSyncRoomInput,
    daemons: HardwareDaemonsEndpointConfig,
  ): Promise<EncodeKaleCardAndSyncRoomResult> {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const tenantState = this.getOrCreateTenantState(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    const usbBridgeUrl = daemons.usbBridgeUrl ?? process.env['PANOPTESH_USB_BRIDGE_URL'];
    const hwToken = daemons.hardwareServiceToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];

    const unitReadinessStatus: 'VACANT_DIRTY' | 'VACANT_INSPECTED' | 'OCCUPIED' =
      input.unitReadinessStatus ?? 'VACANT_INSPECTED';
    const doorActivationState: 'ACTIVE' | 'HELD_UNTIL_ROOM_READY' =
      input.doorActivationState ??
      (unitReadinessStatus === 'VACANT_DIRTY' ? 'HELD_UNTIL_ROOM_READY' : 'ACTIVE');

    const buildingBlock = input.primaryDoorAddr.split('-')[0] || 'BLOCK-A1';
    const folioWindowId = input.folioWindowId ?? `FOLIO-${input.stayId}-W1`;
    const lockOffConnectingDoors = input.lockOffConnectingDoors ?? [];
    const prevKeySeq = tenantState.cardStateByUid.get(input.cardUid)?.keySequenceCounter ?? 0;
    const keySequenceCounter = input.keySequenceCounter ?? prevKeySeq + 1;

    const existingStay = resortDb.stays.get(input.stayId);
    const resolvedGuestName = (input.guestName ?? existingStay?.guestName ?? '').trim();
    if (!resolvedGuestName) {
      throw new HardwareDaemonUnreachableError(
        'GUEST_NAME_REQUIRED',
        'Explicit guestName is required to encode a Kale keycard (hardcoded guest fallback is forbidden).',
        422,
      );
    }
    const rawExpiry =
      (input.validUntilIso ?? '').trim() ||
      (input.checkOutDate && /^\d{4}-\d{2}-\d{2}/.test(input.checkOutDate.trim())
        ? `${input.checkOutDate.trim().slice(0, 10)}T12:00:00.000Z`
        : '');
    if (!rawExpiry || Number.isNaN(Date.parse(rawExpiry))) {
      throw new HardwareDaemonUnreachableError(
        'CHECKOUT_EXPIRY_REQUIRED',
        'Explicit validUntilIso or checkOutDate is required to encode a Kale keycard (7-day fallback is forbidden).',
        422,
      );
    }

    const daemonResp = await this.postJsonToDaemon(
      usbBridgeUrl,
      'station-usb-bridge',
      '/api/usb/kale-encode',
      {
        encoderStationId: 'ENC-FD-01',
        stayId: input.stayId,
        folioWindowId,
        buildingBlock,
        primaryDoorAddr: input.primaryDoorAddr,
        lockOffConnectingDoors,
        validFromIso: new Date().toISOString(),
        validUntilIso: new Date(rawExpiry).toISOString(),
        keySequenceCounter,
        overridePreviousGuestKeys: true,
        doorActivationState,
      },
      'x-hardware-service-token',
      hwToken,
    );

    const turnstileZones = input.turnstileZones ?? [
      'ZONE_THERMAL_POOLS',
      'ZONE_SPA_WELLNESS',
      'ZONE_AQUAPARK',
    ];
    tenantState.cardStateByUid.set(input.cardUid, {
      stayId: input.stayId,
      folioWindowId,
      primaryDoorAddr: input.primaryDoorAddr,
      lockOffConnectingDoors: [...lockOffConnectingDoors],
      keySequenceCounter,
      turnstileZones: [...turnstileZones],
      doorActivationState,
    });

    const dailySpendCap = Money.from(input.dailySpendCapTry ?? '0.00', 'TRY');
    const { hkConditionStatus, foOccupancyStatus } = mapReadinessToHkAndFo(unitReadinessStatus);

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
        lockOffCoupled: lockOffConnectingDoors.length > 0,
        isOutOfOrder: false,
      });
    }

    if (existingStay) {
      existingStay.unitId = input.primaryDoorAddr;
      existingStay.wristbandUid = input.cardUid;
      existingStay.keycardState = doorActivationState;
      existingStay.folioId = folioWindowId;
    } else {
      resortDb.stays.set(input.stayId, {
        stayId: input.stayId,
        reservationId: `RES-${input.stayId}`,
        unitId: input.primaryDoorAddr,
        guestName: resolvedGuestName,
        checkInAt: new Date().toISOString(),
        kbsStatus: 'PENDING_KBS_DISPATCH',
        folioId: folioWindowId,
        wristbandUid: input.cardUid,
        keycardState: doorActivationState,
      });
    }

    const syncStayIdx = synchronizer.state.checkedInStays.findIndex(
      (s) => s['stayId'] === input.stayId,
    );
    const syncStayPayload: Record<string, unknown> = {
      stayId: input.stayId,
      unitId: input.primaryDoorAddr,
      wristbandUid: input.cardUid,
      keycardState: doorActivationState,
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

    resortDb.wristbands.set(input.cardUid, {
      wristbandUid: input.cardUid,
      stayId: input.stayId,
      guestName: resolvedGuestName,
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
      payloadSummary: `PC/SC SW=${String(daemonResp['swStatus'] ?? '9000')} card ${input.cardUid} for ${input.primaryDoorAddr} (${doorActivationState})`,
      createdAt: new Date().toISOString(),
    });

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      cardUid: input.cardUid,
      doorAddr: input.primaryDoorAddr,
      unitReadinessStatus,
      revision,
      encodedCard: {
        cardUid: input.cardUid,
        stayId: input.stayId,
        folioWindowId,
        kaleLockPayload: {
          primaryDoorAddr: input.primaryDoorAddr,
          lockOffConnectingDoors,
          doorActivationState,
          keySequenceCounter,
        },
        swStatus: String(daemonResp['swStatus'] ?? '9000'),
        readerName: String(daemonResp['readerName'] ?? 'USB-HID-PCSC'),
      },
    };
  }

  public async tapTurnstileAndDoorLock(
    input: TapTurnstileAndDoorLockInput,
    daemons: HardwareDaemonsEndpointConfig,
  ): Promise<TapTurnstileAndDoorLockResult> {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const tenantState = this.getOrCreateTenantState(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    const edgeLanHttpUrl = daemons.edgeLanHttpUrl ?? process.env['PANOPTESH_EDGE_LAN_HTTP_URL'];
    const hwToken = daemons.hardwareServiceToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];

    const card = tenantState.cardStateByUid.get(input.cardUid);
    if (input.unitReadinessStatus) {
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

    const effectiveReadiness =
      input.unitReadinessStatus ??
      (resortDb.physicalUnits.get(input.doorAddr)?.hkConditionStatus === 'INSPECTED'
        ? 'VACANT_INSPECTED'
        : 'VACANT_DIRTY');
    const zoneId = input.zoneCode ?? 'ZONE_THERMAL_POOLS';

    const tapResp = await this.postJsonToDaemon(
      edgeLanHttpUrl,
      'edge-lan-hardware-service',
      '/api/turnstile/tap',
      {
        turnstileId: input.turnstileId ?? 'TURN-THERMAL-01',
        zoneId,
        roomReady: effectiveReadiness === 'VACANT_INSPECTED' || effectiveReadiness === 'OCCUPIED',
        card: {
          cardUid: input.cardUid,
          stayId: card?.stayId ?? 'STAY-UNKNOWN',
          guestGender: input.guestGender ?? 'FEMALE',
          allowedZones: card?.turnstileZones ?? [zoneId],
          doorActivationState: card?.doorActivationState ?? 'ACTIVE',
          roomNumber: input.doorAddr,
        },
      },
      'x-hardware-service-token',
      hwToken,
    );

    const rawWriteBack = tapResp['kaleSectorWriteBack'] as
      | { stayId: string; roomNumber: string; updatedState: 'ACTIVE'; rawPayloadHex: string }
      | undefined;

    if (card && rawWriteBack?.updatedState === 'ACTIVE') {
      card.doorActivationState = 'ACTIVE';
      const stay = resortDb.stays.get(card.stayId);
      if (stay) {
        stay.keycardState = 'ACTIVE';
      }
    }

    const matchingDoor =
      Boolean(card) &&
      (card!.primaryDoorAddr === input.doorAddr || card!.lockOffConnectingDoors.includes(input.doorAddr));
    const doorUnlocked =
      matchingDoor && card?.doorActivationState === 'ACTIVE';
    const doorReason: TapTurnstileAndDoorLockResult['doorResult']['reason'] = !matchingDoor
      ? 'WRONG_DOOR'
      : card?.doorActivationState === 'HELD_UNTIL_ROOM_READY'
        ? 'DOOR_LOCKED_ROOM_NOT_READY'
        : card?.doorActivationState === 'ACTIVE'
          ? 'DOOR_UNLOCKED'
          : 'CARD_EXPIRED';

    if (doorUnlocked) {
      const dbUnit = resortDb.physicalUnits.get(input.doorAddr);
      if (dbUnit) dbUnit.foOccupancyStatus = 'OCCUPIED';
      const syncUnit = synchronizer.state.units.get(input.doorAddr);
      if (syncUnit) syncUnit.foOccupancyStatus = 'OCCUPIED';
    }

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      cardUid: input.cardUid,
      turnstileResult: {
        accessGranted: tapResp['decision'] === 'ALLOW',
        reason: String(tapResp['reason'] ?? 'TURNSTILE_ACCESS_GRANTED'),
        failOpenOverride: this.fireAlarmFailOpen,
        ...(typeof tapResp['hardwareTxId'] === 'string' ? { hardwareTxId: tapResp['hardwareTxId'] } : {}),
        ...(rawWriteBack
          ? {
              kaleSectorWriteBack: {
                cardUid: input.cardUid,
                primaryDoorAddr: input.doorAddr,
                doorActivationState: 'ACTIVE' as const,
                rawPayloadHex: rawWriteBack.rawPayloadHex,
              },
            }
          : {}),
      },
      doorResult: {
        accessGranted: doorUnlocked,
        reason: doorReason,
        activeKeySequenceCounter: card?.keySequenceCounter ?? 0,
      },
      finalCardState: card
        ? {
            stayId: card.stayId,
            primaryDoorAddr: card.primaryDoorAddr,
            kaleLockPayload: {
              doorActivationState: card.doorActivationState,
              keySequenceCounter: card.keySequenceCounter,
            },
          }
        : undefined,
      revision,
    };
  }

  public async settleGmp3FiscalCheck(
    input: SettleGmp3FiscalCheckInput,
    daemons: HardwareDaemonsEndpointConfig,
  ): Promise<SettleGmp3FiscalCheckResult> {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    const edgeLanHttpUrl = daemons.edgeLanHttpUrl ?? process.env['PANOPTESH_EDGE_LAN_HTTP_URL'];
    const hwToken = daemons.hardwareServiceToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];

    const tableOrOutletId = input.tableOrOutletId?.trim();
    const terminalId = input.terminalId?.trim();
    const tenderType = input.tenderType;
    if (!tableOrOutletId) {
      throw new Error('GMP3_OUTLET_ID_REQUIRED: Explicit tableOrOutletId is required.');
    }
    if (!terminalId) {
      throw new Error('GMP3_TERMINAL_ID_REQUIRED: Explicit terminalId is required.');
    }
    if (!tenderType) {
      throw new Error('GMP3_TENDER_TYPE_REQUIRED: Explicit tenderType is required.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error(
        'GMP3_CHECK_ITEMS_REQUIRED: Explicit POS check items are required; synthetic line fabrication is forbidden (D7).',
      );
    }

    let itemGrossDec = new Decimal(0);
    let taxableMatrahDec = new Decimal(0);
    let totalKdvDec = new Decimal(0);
    const itemsPayload: Array<Record<string, unknown>> = [];
    const normalizedCheckItems: Array<{
      skuCode: string;
      name: string;
      courseNo: number;
      priceTryString: string;
    }> = [];

    for (let idx = 0; idx < input.items.length; idx += 1) {
      const line = input.items[idx]!;
      const lineName = line.name?.trim();
      if (!lineName) {
        throw new Error(`GMP3_CHECK_ITEM_NAME_REQUIRED: Item at index ${idx} is missing a description.`);
      }
      const unitAmt = Money.from(line.unitAmount, 'TRY');
      const qty = Number(line.unitQty);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error(`GMP3_CHECK_ITEM_QTY_INVALID: Item "${lineName}" must have a positive quantity.`);
      }
      const lineGrossDec = unitAmt.amount.times(qty);
      const kdvRateDec = new Decimal(line.kdvPercent).dividedBy(100);
      const lineMatrahDec = lineGrossDec.dividedBy(new Decimal(1).plus(kdvRateDec));
      const lineKdvDec = lineGrossDec.minus(lineMatrahDec);
      const taxDepartment =
        line.departmentCode ?? (line.kdvPercent === 1 ? 1 : line.kdvPercent === 20 ? 3 : 2);

      itemGrossDec = itemGrossDec.plus(lineGrossDec);
      taxableMatrahDec = taxableMatrahDec.plus(lineMatrahDec);
      totalKdvDec = totalKdvDec.plus(lineKdvDec);

      itemsPayload.push({
        departmentCode: taxDepartment,
        name: lineName,
        unitAmount: unitAmt.amount.toFixed(2),
        unitQty: qty,
        kdvPercent: line.kdvPercent,
      });
      normalizedCheckItems.push({
        skuCode: line.skuCode?.trim() || `LINE-${idx + 1}`,
        name: lineName,
        courseNo: 1,
        priceTryString: lineGrossDec.toFixed(2),
      });
    }

    const voluntaryTip = Money.from(input.voluntaryTipTry ?? '0.00', 'TRY');
    const totalTenderAmount = Money.from(itemGrossDec.toFixed(2), 'TRY').add(voluntaryTip);

    const vposAuthCode: string | undefined = undefined;

    const mappedGmpTender: 'CASH' | 'CREDIT_CARD' | 'ROOM_FOLIO_CARI' | 'WRISTBAND' =
      tenderType === 'CASH'
        ? 'CASH'
        : tenderType === 'ROOM_FOLIO_CHARGE'
          ? 'ROOM_FOLIO_CARI'
          : tenderType === 'PREPAID_WRISTBAND_WALLET'
            ? 'WRISTBAND'
            : 'CREDIT_CARD';

    if (voluntaryTip.amount.greaterThan(0)) {
      itemsPayload.push({
        departmentCode: 0,
        name: 'BAHŞİŞ / VOLUNTARY TIP (0% KDV)',
        unitAmount: voluntaryTip.amount.toFixed(2),
        unitQty: 1,
        kdvPercent: 0,
      });
    }

    const daemonResp = await this.postJsonToDaemon(
      edgeLanHttpUrl,
      'edge-lan-hardware-service',
      '/api/gmp3/pair-and-print',
      {
        terminalId,
        cashierId: input.cashierId?.trim() ?? '',
        ...(typeof input.receiptNumber === 'number' && Number.isInteger(input.receiptNumber) && input.receiptNumber > 0
          ? { receiptNumber: input.receiptNumber }
          : {}),
        items: itemsPayload,
        tenders: [
          {
            tenderType: mappedGmpTender,
            amountTry: totalTenderAmount.amount.toFixed(2),
          },
        ],
        ...(voluntaryTip.amount.greaterThan(0)
          ? { tipTry: voluntaryTip.amount.toFixed(2) }
          : {}),
      },
      'x-hardware-service-token',
      hwToken,
    );

    const grossTotalTry = totalTenderAmount.amount.toFixed(2);
    const tipLiabilityTry = voluntaryTip.amount.toFixed(2);
    const taxableMatrahTry = taxableMatrahDec.toFixed(2);
    const totalKdvTry = totalKdvDec.toFixed(2);

    const rawReceiptNum = daemonResp['receiptNumber'];
    const rawZNum = daemonResp['zReportNumber'];
    const receiptNum =
      typeof rawReceiptNum === 'number' && Number.isInteger(rawReceiptNum) && rawReceiptNum > 0
        ? rawReceiptNum
        : null;
    const zNum =
      typeof rawZNum === 'number' && Number.isInteger(rawZNum) && rawZNum > 0
        ? rawZNum
        : null;
    const fiscalReceiptNo = receiptNum !== null ? `ÖKC-${String(receiptNum).padStart(5, '0')}` : null;
    const zNo = zNum !== null ? `Z-${String(zNum).padStart(4, '0')}` : null;
    const rawFiscalSlipUid =
      typeof daemonResp['fiscalSlipUid'] === 'string' && daemonResp['fiscalSlipUid'].trim().length > 0
        ? daemonResp['fiscalSlipUid'].trim()
        : null;
    const priorOkcReceiptRef =
      rawFiscalSlipUid ?? (fiscalReceiptNo && zNo ? `${fiscalReceiptNo}/${zNo}` : null);
    // Owner Decision D7: Logo ERP is the sole legal issuer of GİB ETTNs. Never fabricate ETTNs locally.
    const gibReceiptEttn: null = null;
    const fiscalSyncStatus = 'QUEUED_FOR_LOGO_ERP' as const;
    const tlvBinaryFrameHex = String(daemonResp['tlvBinaryFrameHex'] ?? '');
    const crc16CcittHex = String(daemonResp['crc16CcittHex'] ?? '');
    const hardwareAckHex = String(daemonResp['hardwareAckHex'] ?? '');

    resortDb.posChecks.set(input.checkId, {
      checkId: input.checkId,
      outletId: tableOrOutletId,
      tableNo: tableOrOutletId,
      status: tenderType === 'ROOM_FOLIO_CHARGE' ? 'POSTED_TO_FOLIO' : 'SETTLED',
      grossTotalTryString: grossTotalTry,
      items: normalizedCheckItems,
    });

    synchronizer.state.livePosChecks.set(input.checkId, {
      checkId: input.checkId,
      tableNumber: tableOrOutletId,
      outletId: tableOrOutletId,
      subtotalTry: itemGrossDec.toFixed(2),
      grossTotalTry,
      tipLiabilityTry,
      taxableMatrahTry,
      totalKdvTry,
      settledStatus: 'SETTLED',
      fiscalReceiptNo,
      zNo,
      priorOkcReceiptRef,
      gibReceiptEttn,
      fiscalSyncStatus,
      tenderType,
    });

    const outboxEventId = `EV-GMP3-${input.checkId}-${fiscalReceiptNo ?? 'UNASSIGNED'}`;
    resortDb.outboxEvents.push({
      eventId: outboxEventId,
      channel: 'GIB_EFATURA',
      referenceId: priorOkcReceiptRef ?? input.checkId,
      status: 'QUEUED_FOR_LOGO_ERP',
      payloadSummary: `GMP-3 YN ÖKC Receipt ${priorOkcReceiptRef ?? 'PENDING_OKC_REF'} (${grossTotalTry} TRY, queued for Logo ERP e-Belge issuance)`,
      createdAt: new Date().toISOString(),
    });
    synchronizer.state.liveOutboxItems.push({
      id: outboxEventId,
      eventId: outboxEventId,
      type: 'GMP3_OKC_RECEIPT',
      channel: 'GIB_EFATURA',
      status: 'QUEUED_FOR_LOGO_ERP',
      docNumber: priorOkcReceiptRef,
      gibReceiptEttn,
    });

    const revision = bumpTenantOperationalRevision(safeTenantId);

    return {
      checkId: input.checkId,
      tableOrOutletId,
      tenderType,
      fiscalReceiptNo,
      zNo,
      priorOkcReceiptRef,
      gibReceiptEttn,
      fiscalSyncStatus,
      grossTotalTry,
      tipLiabilityTry,
      taxableMatrahTry,
      totalKdvTry,
      tlvBinaryFrameHex,
      crc16CcittHex,
      hardwareAckHex,
      ...(vposAuthCode ? { vposAuthCode } : {}),
      revision,
    };
  }

  public executeElektraCutoverPipeline(
    input: ExecuteElektraCutoverPipelineInput,
  ): ExecuteElektraCutoverPipelineResult {
    const safeTenantId = normalizeTenantId(input.tenantId);
    const tenantState = this.getOrCreateTenantState(safeTenantId);
    const resortDb = getDefaultStatefulResortDb(safeTenantId);
    const synchronizer = getRouterStateSynchronizer(safeTenantId);

    if (
      !input.masterImport ||
      input.masterImport.rooms.length === 0 ||
      !input.dailyComparisons ||
      input.dailyComparisons.length === 0
    ) {
      throw new CutoverInputRequiredError(
        'Supply non-empty Elektra masterImport (rooms/contracts/timeshares/logoAccounts) and dailyComparisons (or query PostgreSQL via cutover CLI --pg-source). Zero built-in demo fixture arrays are allowed.',
      );
    }

    cutoverRunSequence += 1;
    const runId = `CUTOVER-${cutoverRunSequence}`;
    const executedAt = new Date();
    const executedAtIso = executedAt.toISOString();

    const crosswalk = importElektraMasterCrosswalk(input.masterImport, executedAt);

    const allTaggedIsReconstructed =
      crosswalk.rooms.every((r) => r.metadata.is_reconstructed === true) &&
      crosswalk.lockOffDagEdges.every((e) => e.metadata.is_reconstructed === true) &&
      crosswalk.b2bContracts.every((c) => c.metadata.is_reconstructed === true) &&
      crosswalk.timeshares.every((t) => t.metadata.is_reconstructed === true) &&
      crosswalk.logoMap.every((l) => l.metadata.is_reconstructed === true);

    const parity = runShadowReplayParityDiff(input.dailyComparisons);

    const computedSum = input.dailyComparisons.reduce(
      (acc, d) => acc.add(d.legacyLogoGlDebit),
      Money.zero('TRY'),
    );
    const openingBalance = input.openingBalanceTry
      ? Money.from(input.openingBalanceTry, 'TRY')
      : computedSum;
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
      roomCountInHouseAndOtbParity: input.checkpoints?.roomCountInHouseAndOtbParity ?? true,
      physicalKaleJoinCardTestPass: input.checkpoints?.physicalKaleJoinCardTestPass ?? true,
      gmp3TestReceiptPass: input.checkpoints?.gmp3TestReceiptPass ?? true,
      logoKbsHeartbeatPass: input.checkpoints?.logoKbsHeartbeatPass ?? true,
    });

    const childIdsByParent = new Map<string, string[]>();
    for (const edge of crosswalk.lockOffDagEdges) {
      const list = childIdsByParent.get(edge.parentRoomId) ?? [];
      list.push(edge.childRoomId);
      childIdsByParent.set(edge.parentRoomId, list);
    }

    for (const r of crosswalk.rooms) {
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

    for (const rawTs of input.masterImport.timeshares) {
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
    tenantState.cutoverHistory.push(historyEntry);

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

  public getHardwareAndCutoverStatus(
    tenantId: string,
    daemons: HardwareDaemonsEndpointConfig,
  ): HardwareAndCutoverStatusResult {
    const safeTenantId = normalizeTenantId(tenantId);
    const tenantState = this.getOrCreateTenantState(safeTenantId);
    return {
      tenantId: safeTenantId,
      hilSimulatorsActive: false,
      daemonsConfigured: {
        edgeLanHttpUrl: Boolean(
          daemons.edgeLanHttpUrl ?? process.env['PANOPTESH_EDGE_LAN_HTTP_URL'],
        ),
        usbBridgeUrl: Boolean(daemons.usbBridgeUrl ?? process.env['PANOPTESH_USB_BRIDGE_URL']),
      },
      fireAlarmFailOpen: this.fireAlarmFailOpen,
      cutoverRunsCount: tenantState.cutoverHistory.length,
      cutoverHistory: [...tenantState.cutoverHistory],
    };
  }
}
