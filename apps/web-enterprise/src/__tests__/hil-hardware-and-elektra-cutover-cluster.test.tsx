import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import {
  createPanopteshPortalServer,
  type PanopteshPortalServer,
} from '../portal-server.js';
import { resetAllLiveRouterState } from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
  TEST_KALE_ENCODER_AES_HEX,
} from '@panoptesh/kernel/testing';
import {
  startEdgeLanHardwareDaemon,
  type EdgeLanHardwareDaemonHandle,
} from '@panoptesh/edge-lan-hardware-service';
import {
  startStationUsbBridgeDaemon,
  type StationUsbBridgeDaemonHandle,
} from '@panoptesh/station-usb-bridge';
import {
  Gmp3SimulatorTcpServer,
  ModbusTurnstileSimulatorServer,
  MockPcscCardReaderTransport,
} from '../../../../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';

interface KaleEncodeAndTapResponse {
  readonly ok?: boolean;
  readonly tenantId?: string;
  readonly cardUid?: string;
  readonly stayId?: string;
  readonly primaryDoorAddr?: string;
  readonly encodedCard?: {
    readonly cardUid: string;
    readonly stayId: string;
    readonly kaleLockPayload: {
      readonly primaryDoorAddr: string;
      readonly doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
      readonly keySequenceCounter: number;
    };
  };
  readonly turnstileResult: {
    readonly accessGranted: boolean;
    readonly reason: string;
    readonly failOpenOverride: boolean;
    readonly hardwareTxId?: string;
    readonly kaleSectorWriteBack?: {
      readonly cardUid: string;
      readonly primaryDoorAddr: string;
      readonly doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
      readonly rawPayloadHex?: string;
    };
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
}

interface Gmp3SettleCheckResponse {
  readonly ok?: boolean;
  readonly checkId?: string;
  readonly fiscalReceiptNo: string;
  readonly zNo: string;
  readonly priorOkcReceiptRef: string;
  readonly gibReceiptEttn: string;
  readonly grossTotalTry: string;
  readonly tipLiabilityTry: string;
  readonly taxableMatrahTry: string;
  readonly totalKdvTry: string;
  readonly tlvBinaryFrameHex?: string;
  readonly hardwareAckHex?: string;
}

interface ElektraPipelineResponse {
  readonly ok?: boolean;
  readonly runId: string;
  readonly tenantId: string;
  readonly crosswalkSummary: {
    readonly allTaggedIsReconstructed: boolean;
    readonly totalReconstructedRecordCount?: number;
    readonly roomsCount?: number;
    readonly lockOffEdgesCount?: number;
    readonly b2bContractsCount?: number;
    readonly timesharesCount?: number;
    readonly logoAccountsCount?: number;
  };
  readonly shadowReplaySummary: {
    readonly daysReplayed: number;
    readonly totalUnexplainedVarianceTry: string;
    readonly isBetaCutoverUnlocked: boolean;
    readonly reportSummaryText?: string;
  };
  readonly runbookResult: {
    readonly overallStatus: 'SUCCESS_GO_LIVE' | 'ABORTED_ROLLBACK';
    readonly decision?: 'GO' | 'NO_GO_ABORT';
    readonly stepsCount?: number;
    readonly steps?: readonly unknown[];
    readonly adminPolicyToggles?: Record<string, string>;
    readonly goNoGoEvaluation?: {
      readonly decision: 'GO' | 'NO_GO_ABORT';
      readonly checkpoint1TrialBalanceDiffZero: boolean;
      readonly checkpoint2RoomParityExact: boolean;
      readonly checkpoint3KaleJoinCardPass: boolean;
      readonly checkpoint4Gmp3TestReceiptPass: boolean;
      readonly checkpoint5LogoKbsHeartbeatPass: boolean;
    };
  };
  readonly adminPolicyToggles?: Record<string, string>;
}

interface HardwareAndCutoverStatusResponse {
  readonly tenantId: string;
  readonly hilSimulatorsActive: boolean;
  readonly daemonsConfigured?: {
    readonly edgeLanHttpUrl: boolean;
    readonly usbBridgeUrl: boolean;
    readonly pciVaultUrl: boolean;
  };
  readonly fireAlarmFailOpen: boolean;
  readonly cutoverRunsCount: number;
  readonly cutoverHistory: readonly unknown[];
}

function buildCutoverInput(varianceOnDay7Try = '0.00') {
  const days = Array.from({ length: 7 }, (_, i) => {
    const dayStr = `2026-11-0${i + 1}`;
    const legacyRoom = '180000.00';
    const panopteshRoom =
      i === 6 && varianceOnDay7Try !== '0.00'
        ? (180000 + Number(varianceOnDay7Try)).toFixed(2)
        : legacyRoom;
    return {
      businessDate: dayStr,
      legacyRoomRevenue: legacyRoom,
      panopteshRoomRevenue: panopteshRoom,
      legacyChildPricing: '12000.00',
      panopteshChildPricing: '12000.00',
      legacyKdv: '18000.00',
      panopteshKdv: '18000.00',
      legacyKv: '1800.00',
      panopteshKv: '1800.00',
      legacyLogoGlDebit: '199800.00',
      panopteshLogoGlDebit: '199800.00',
      legacyLogoGlCredit: '199800.00',
      panopteshLogoGlCredit: '199800.00',
    };
  });
  return {
    tenantId: 'default-tenant',
    crosswalk: {
      rooms: [
        {
          roomId: 'room-parent-204',
          roomNumber: 'B-204',
          categoryCode: 'SUITE_CONNECT',
          buildingBlock: 'BLOCK-B2',
          isLockOffChild: false,
          doorLockHardwareAddr: 'B-204',
          currentKeySeqCounter: 3,
        },
        {
          roomId: 'room-child-204a',
          roomNumber: 'B-204A',
          categoryCode: 'STD_THERMAL',
          buildingBlock: 'BLOCK-B2',
          isLockOffChild: true,
          parentRoomId: 'room-parent-204',
          connectingDoorAddr: 'LOCKOFF-204-A',
          doorLockHardwareAddr: 'B-204A',
          currentKeySeqCounter: 3,
        },
      ],
      contracts: [
        {
          contractId: 'B2B-ETS-01',
          agencyCode: 'ETS_TUR',
          agencyName: 'ETS Turizm A.Ş.',
          currency: 'TRY',
          marketSegment: 'DOMESTIC_THERMAL_B2B',
          contractedDailyRate: '4250.00',
          earlyBirdDiscountPct: '0.10',
          paymentTermsDays: 14,
          validFrom: '2026-01-01',
          validUntil: '2026-12-31',
        },
      ],
      timeshares: [
        {
          deedContractId: 'ts-deed-0842',
          ownerFullName: 'Ahmet Yıldırım',
          ownerTcknOrVkn: '10000000146',
          unitNumber: 'VILLA-301',
          annualPeriodNo: 10,
          contractDate: '2026-11-01',
          coolingOffLockedUntil: '2026-11-15T23:59:59Z',
          coolingOffStatus: 'LOCKED',
          senetNotes: [
            {
              senetNumber: 'SNT-842-01',
              installmentNo: 1,
              dueDate: '2026-12-15',
              nominalAmount: '25000.00',
              protestStatus: 'CLEAN',
            },
          ],
        },
      ],
      logoAccounts: [
        {
          elektraAccountCode: 'ACC-ROOM',
          logoGlCode: '600.01.001',
          logoCariArpCode: '120.01.ETS',
          accountDescription: 'Konaklama Gelirleri',
        },
      ],
    },
    dailyComparisons: days,
  };
}

describe('Wave 43 (Plan 18): HIL Hardware Simulators & ElektraWeb 3-Phase Cutover Live Cluster E2E Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let authCookie: string;
  let gmp3Sim: Gmp3SimulatorTcpServer;
  let modbusSim: ModbusTurnstileSimulatorServer;
  let edgeLanHandle: EdgeLanHardwareDaemonHandle;
  let usbBridgeHandle: StationUsbBridgeDaemonHandle;

  beforeEach(async () => {
    resetAllLiveRouterState();
    const authEnv = ensureTestAuthEnvironment();
    authCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);

    gmp3Sim = new Gmp3SimulatorTcpServer();
    modbusSim = new ModbusTurnstileSimulatorServer();
    await gmp3Sim.start('127.0.0.1', 0);
    await modbusSim.start('127.0.0.1', 0);

    edgeLanHandle = await startEdgeLanHardwareDaemon({
      httpPort: 0,
      tcpPrinterPort: 0,
      serviceAuthToken: authEnv.hardwareServiceToken,
      gmp3TcpHost: '127.0.0.1',
      gmp3TcpPort: gmp3Sim.port,
      modbusHost: '127.0.0.1',
      modbusPort: modbusSim.port,
    });
    usbBridgeHandle = await startStationUsbBridgeDaemon({
      port: 0,
      serviceAuthToken: authEnv.hardwareServiceToken,
      masterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });

    server = createPanopteshPortalServer({
      sessionHmacSecret: authEnv.sessionHmacSecret,
      bridgeHmacSecret: authEnv.bridgeHmacSecret,
      hardwareDaemons: {
        edgeLanHttpUrl: edgeLanHandle.httpUrl,
        edgeLanTcpPort: edgeLanHandle.tcpPort,
        usbBridgeUrl: usbBridgeHandle.url,
        usbBridgeWsUrl: usbBridgeHandle.wsUrl,
        hardwareServiceToken: authEnv.hardwareServiceToken,
        pciServiceToken: authEnv.pciServiceToken,
      },
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await Promise.all([
      edgeLanHandle.stop(),
      usbBridgeHandle.stop(),
      gmp3Sim.stop(),
      modbusSim.stop(),
    ]);
    resetAllLiveRouterState();
  });

  it('1. Kale Kilit Queue-Room Auto-Activation via Turnstile Sector Write-Back: holds room door when VACANT_DIRTY while granting pool zone access, then auto-activates card when VACANT_INSPECTED over real Modbus TCP', async () => {
    // Step 1A: Early arrival while room B-204 is still VACANT_DIRTY
    const dirtyRes = await fetch(`${baseUrl}/api/hardware/kale-encode-and-tap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        tenantId: 'default-tenant',
        cardUid: 'UID-KALE-QUEUE-204',
        stayId: 'STAY-QUEUE-204',
        primaryDoorAddr: 'B-204',
        doorActivationState: 'HELD_UNTIL_ROOM_READY',
        unitReadinessStatus: 'VACANT_DIRTY',
        zoneCode: 'ZONE_THERMAL_POOLS',
        dailySpendCapTry: '5000.00',
      }),
    });
    expect(dirtyRes.status).toBe(200);

    const dirtyData = (await dirtyRes.json()) as KaleEncodeAndTapResponse;
    expect(dirtyData.turnstileResult.accessGranted).toBe(true);
    expect(dirtyData.turnstileResult.hardwareTxId).toMatch(/^MB-\d+/);
    expect(dirtyData.turnstileResult.kaleSectorWriteBack).toBeUndefined();
    expect(dirtyData.doorResult.accessGranted).toBe(false);
    expect(dirtyData.doorResult.reason).toBe('DOOR_LOCKED_ROOM_NOT_READY');

    // Step 1B: Housekeeping marks room B-204 VACANT_INSPECTED; guest taps turnstile & then physical door lock
    const inspectedRes = await fetch(`${baseUrl}/api/hardware/kale-encode-and-tap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        tenantId: 'default-tenant',
        cardUid: 'UID-KALE-QUEUE-204',
        stayId: 'STAY-QUEUE-204',
        primaryDoorAddr: 'B-204',
        doorActivationState: 'HELD_UNTIL_ROOM_READY',
        unitReadinessStatus: 'VACANT_INSPECTED',
        zoneCode: 'ZONE_THERMAL_POOLS',
        dailySpendCapTry: '5000.00',
      }),
    });
    expect(inspectedRes.status).toBe(200);

    const inspectedData = (await inspectedRes.json()) as KaleEncodeAndTapResponse;
    expect(inspectedData.turnstileResult.accessGranted).toBe(true);
    expect(inspectedData.turnstileResult.kaleSectorWriteBack).toBeDefined();
    expect(inspectedData.turnstileResult.kaleSectorWriteBack?.doorActivationState).toBe('ACTIVE');
    expect(inspectedData.turnstileResult.kaleSectorWriteBack?.rawPayloadHex).toBeTruthy();
    expect(inspectedData.doorResult.accessGranted).toBe(true);
    expect(inspectedData.doorResult.reason).toBe('DOOR_UNLOCKED');
    expect(modbusSim.commands.length).toBeGreaterThanOrEqual(2);
  });

  it('2. GMP-3 YN ÖKC Fiscal Terminal Split/Tip Settlement: settles check with 0% KDV voluntary tip liability separation over real TCP TLV + CRC-16/CCITT socket', async () => {
    const settleRes = await fetch(`${baseUrl}/api/hardware/gmp3-settle-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({
        tenantId: 'default-tenant',
        checkId: 'CHK-GMP3-01',
        tableOrOutletId: 'OUTLET-MAIN-REST-T12',
        itemGrossTry: '1100.00',
        kdvRatePercent: 10,
        voluntaryTipTry: '150.00',
        tenderType: 'CREDIT_CARD',
      }),
    });
    expect(settleRes.status).toBe(200);

    const settleData = (await settleRes.json()) as Gmp3SettleCheckResponse;
    expect(settleData.ok).toBe(true);
    expect(settleData.fiscalReceiptNo).toMatch(/^ÖKC-\d+/);
    expect(settleData.zNo).toMatch(/^Z-\d+/);
    expect(settleData.priorOkcReceiptRef).toBeTruthy();
    expect(settleData.grossTotalTry).toBe('1250.00');
    expect(settleData.tipLiabilityTry).toBe('150.00');
    expect(settleData.taxableMatrahTry).toBe('1000.00');
    expect(settleData.totalKdvTry).toBe('100.00');
    expect(settleData.tlvBinaryFrameHex).toBeTruthy();
    expect(settleData.hardwareAckHex).toMatch(/^06/);
    expect(gmp3Sim.receivedFrames.length).toBeGreaterThanOrEqual(1);
    expect(gmp3Sim.receivedFrames[0]?.crcValid).toBe(true);
  });

  it('3. ElektraWeb 3-Phase Cutover Pipeline: rejects empty input (400 CUTOVER_INPUT_REQUIRED), then verifies Master Crosswalk, 7-day 0.00 TRY Shadow Replay parity, and 9-step Overnight Runbook GO decision', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/cutover/run-elektra-pipeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({ tenantId: 'default-tenant' }),
    });
    expect(emptyRes.status).toBe(400);
    const emptyErr = (await emptyRes.json()) as { error: string };
    expect(emptyErr.error).toBe('CUTOVER_INPUT_REQUIRED');

    const cutoverRes = await fetch(`${baseUrl}/api/cutover/run-elektra-pipeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify(buildCutoverInput('0.00')),
    });
    expect(cutoverRes.status).toBe(200);

    const cutoverData = (await cutoverRes.json()) as ElektraPipelineResponse;
    expect(cutoverData.runId).toBeTruthy();
    expect(cutoverData.tenantId).toBe('default-tenant');

    // Phase A.1: Master Crosswalk
    expect(cutoverData.crosswalkSummary.allTaggedIsReconstructed).toBe(true);

    // Phase A.2-A.3: 7-Day Shadow Replay Parity Diff
    expect(cutoverData.shadowReplaySummary.daysReplayed).toBe(7);
    expect(cutoverData.shadowReplaySummary.totalUnexplainedVarianceTry).toBe('0.00');
    expect(cutoverData.shadowReplaySummary.isBetaCutoverUnlocked).toBe(true);

    // Phase B: 9-Step Overnight Runbook (23:30 -> 07:00)
    expect(cutoverData.runbookResult.overallStatus).toBe('SUCCESS_GO_LIVE');
    const decision =
      cutoverData.runbookResult.decision ??
      cutoverData.runbookResult.goNoGoEvaluation?.decision;
    expect(decision).toBe('GO');

    const stepsCount =
      cutoverData.runbookResult.stepsCount ??
      cutoverData.runbookResult.steps?.length;
    expect(stepsCount).toBe(9);

    const policyToggles =
      cutoverData.runbookResult.adminPolicyToggles ??
      cutoverData.adminPolicyToggles ??
      {};
    expect(policyToggles['AI_LAYER2_NIGHTLY_SWEEP']).toBe('DISABLED');

    // Verify GET /api/hardware/status and GET /api/cutover/status reflect authentic external daemons & completed cutover run
    const hwStatusRes = await fetch(`${baseUrl}/api/hardware/status?tenantId=default-tenant`, {
      headers: { Cookie: authCookie },
    });
    expect(hwStatusRes.status).toBe(200);
    const hwStatus = (await hwStatusRes.json()) as HardwareAndCutoverStatusResponse;
    expect(hwStatus.hilSimulatorsActive).toBe(false);
    expect(hwStatus.daemonsConfigured?.edgeLanHttpUrl).toBe(true);
    expect(hwStatus.daemonsConfigured?.usbBridgeUrl).toBe(true);
    expect(hwStatus.cutoverRunsCount).toBeGreaterThanOrEqual(1);

    const cutoverStatusRes = await fetch(`${baseUrl}/api/cutover/status?tenantId=default-tenant`, {
      headers: { Cookie: authCookie },
    });
    expect(cutoverStatusRes.status).toBe(200);
    const cutoverStatus = (await cutoverStatusRes.json()) as HardwareAndCutoverStatusResponse;
    expect(cutoverStatus.hilSimulatorsActive).toBe(false);
    expect(cutoverStatus.cutoverRunsCount).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(cutoverStatus.cutoverHistory)).toBe(true);
  });

  it('4. ElektraWeb Cutover Variance Gate & Rollback Protection: locks beta cutover and triggers ABORTED_ROLLBACK when daily parity variance exists', async () => {
    const varianceRes = await fetch(`${baseUrl}/api/cutover/run-elektra-pipeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify(buildCutoverInput('42.50')),
    });
    expect(varianceRes.status).toBe(200);

    const varianceData = (await varianceRes.json()) as ElektraPipelineResponse;
    expect(varianceData.shadowReplaySummary.isBetaCutoverUnlocked).toBe(false);
    expect(varianceData.shadowReplaySummary.totalUnexplainedVarianceTry).not.toBe('0.00');
    expect(varianceData.runbookResult.overallStatus).toBe('ABORTED_ROLLBACK');
  });
});
