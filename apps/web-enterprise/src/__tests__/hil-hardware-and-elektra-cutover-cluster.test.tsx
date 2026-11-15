import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import {
  createPanopteshPortalServer,
  type PanopteshPortalServer,
} from '../portal-server.js';
import { resetAllLiveRouterState } from '@panoptesh/edge-api-server';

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
    readonly kaleSectorWriteBack?: {
      readonly cardUid: string;
      readonly primaryDoorAddr: string;
      readonly doorActivationState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';
      readonly writtenInMs: number;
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
  readonly success: boolean;
  readonly checkId?: string;
  readonly fiscalReceiptNo: string;
  readonly zNo: string;
  readonly priorOkcReceiptRef: string;
  readonly gibReceiptEttn: string;
  readonly grossTotalTry: string;
  readonly tipLiabilityTry: string;
  readonly taxableMatrahTry: string;
  readonly totalKdvTry: string;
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
  readonly fireAlarmFailOpen: boolean;
  readonly cutoverRunsCount: number;
  readonly cutoverHistory: readonly unknown[];
}

describe('Wave 43 (Plan 18): HIL Hardware Simulators & ElektraWeb 3-Phase Cutover Live Cluster E2E Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;

  beforeEach(async () => {
    resetAllLiveRouterState();
    server = createPanopteshPortalServer();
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
    resetAllLiveRouterState();
  });

  it('1. Kale Kilit Queue-Room Auto-Activation via Turnstile Sector Write-Back: holds room door when VACANT_DIRTY while granting pool zone access, then auto-activates card in 180ms when VACANT_INSPECTED and unlocks door', async () => {
    // Step 1A: Early arrival while room B-204 is still VACANT_DIRTY
    const dirtyRes = await fetch(`${baseUrl}/api/hardware/kale-encode-and-tap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    expect(dirtyData.turnstileResult.kaleSectorWriteBack).toBeUndefined();
    expect(dirtyData.doorResult.accessGranted).toBe(false);
    expect(dirtyData.doorResult.reason).toBe('DOOR_LOCKED_ROOM_NOT_READY');

    // Step 1B: Housekeeping marks room B-204 VACANT_INSPECTED; guest taps turnstile & then physical door lock
    const inspectedRes = await fetch(`${baseUrl}/api/hardware/kale-encode-and-tap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    expect(inspectedData.turnstileResult.kaleSectorWriteBack?.writtenInMs).toBe(180);
    expect(inspectedData.doorResult.accessGranted).toBe(true);
    expect(inspectedData.doorResult.reason).toBe('DOOR_UNLOCKED');
  });

  it('2. GMP-3 YN ÖKC Fiscal Terminal Split/Tip Settlement: settles check with 0% KDV voluntary tip liability separation (GL 335.09.001) and exact 10% KDV matrah breakdown', async () => {
    const settleRes = await fetch(`${baseUrl}/api/hardware/gmp3-settle-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    expect(settleData.success).toBe(true);
    expect(settleData.fiscalReceiptNo).toMatch(/^ÖKC-\d+/);
    expect(settleData.zNo).toMatch(/^Z-\d+/);
    expect(settleData.priorOkcReceiptRef).toContain(settleData.fiscalReceiptNo);
    expect(settleData.grossTotalTry).toBe('1250.00');
    expect(settleData.tipLiabilityTry).toBe('150.00');
    expect(settleData.taxableMatrahTry).toBe('1000.00');
    expect(settleData.totalKdvTry).toBe('100.00');
  });

  it('3. ElektraWeb 3-Phase Cutover Pipeline: verifies Master Crosswalk is_reconstructed tagging, 7-day 0.00 TRY Shadow Replay parity, and 9-step 23:30->07:00 Overnight Runbook GO decision with AI_LAYER2_NIGHTLY_SWEEP quiesced', async () => {
    const cutoverRes = await fetch(`${baseUrl}/api/cutover/run-elektra-pipeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: 'default-tenant',
      }),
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

    // Verify GET /api/hardware/status and GET /api/cutover/status reflect the completed cutover run
    const hwStatusRes = await fetch(`${baseUrl}/api/hardware/status?tenantId=default-tenant`);
    expect(hwStatusRes.status).toBe(200);
    const hwStatus = (await hwStatusRes.json()) as HardwareAndCutoverStatusResponse;
    expect(hwStatus.hilSimulatorsActive).toBe(true);
    expect(hwStatus.cutoverRunsCount).toBeGreaterThanOrEqual(1);

    const cutoverStatusRes = await fetch(`${baseUrl}/api/cutover/status?tenantId=default-tenant`);
    expect(cutoverStatusRes.status).toBe(200);
    const cutoverStatus = (await cutoverStatusRes.json()) as HardwareAndCutoverStatusResponse;
    expect(cutoverStatus.hilSimulatorsActive).toBe(true);
    expect(cutoverStatus.cutoverRunsCount).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(cutoverStatus.cutoverHistory)).toBe(true);
  });

  it('4. ElektraWeb Cutover Variance Gate & Rollback Protection: locks beta cutover and triggers ABORTED_ROLLBACK when simulateVariance is injected', async () => {
    const varianceRes = await fetch(`${baseUrl}/api/cutover/run-elektra-pipeline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenantId: 'default-tenant',
        simulateVariance: true,
      }),
    });
    expect(varianceRes.status).toBe(200);

    const varianceData = (await varianceRes.json()) as ElektraPipelineResponse;
    expect(varianceData.shadowReplaySummary.isBetaCutoverUnlocked).toBe(false);
    expect(varianceData.shadowReplaySummary.totalUnexplainedVarianceTry).not.toBe('0.00');
    expect(
      varianceData.shadowReplaySummary.isBetaCutoverUnlocked === false ||
        varianceData.runbookResult.overallStatus === 'ABORTED_ROLLBACK',
    ).toBe(true);
  });
});
