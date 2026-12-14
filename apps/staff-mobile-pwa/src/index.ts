/**
 * @panoptesh/staff-mobile-pwa
 *
 * Offline-Capable Field Staff PWA for Housekeeping (HK), Bell/Valet, CMMS, Guard & Emergency Muster:
 * - OfflinePwaMutationOutbox: Local mutation buffering for dead Wi-Fi zones, telemetry tagging (`is_reconstructed: true`), and idempotent replay.
 * - HousekeepingMaidTaskController (OPS-02 & OPS-04): 6-stage room turnover state machine with corridor timestamps, Demirbaş & minibar logging (T13), and PMS-07 Queue-Room turnstile activation.
 * - BellboyLuggageAndBuggyController (OPS-03A/B & M19): RFID luggage custody tracking with corridor timestamps, SLA breach calculation, and electric buggy batch routing across forest slopes.
 * - CmmsAndLegionellaFieldController (OPS-05 & OPS-05-LEG): Loop-specific geothermal hot-water return temperature logging (>= 50°C Legionella threshold T34) and CMMS <-> HK reclean interlock.
 * - EmergencyMusterRollCallController (SEC-05 & MED-01): Aggregation of live KBS guests + PDKS staff + turnstile zone counts for emergency evacuation roll-call.
 */

import {
  Money,
  Decimal,
} from '@panoptesh/kernel';
import {
  HkTaskCorridorStatus,
  BellLuggageStatus,
  CmmsWorkOrderStatus,
  InvalidStateTransitionError,
} from '@panoptesh/contracts';

// ============================================================================
// 1. OfflinePwaMutationOutbox
// ============================================================================

export type PwaActorRole =
  | 'MAID'
  | 'INSPECTOR'
  | 'BELLBOY'
  | 'CMMS_TECH'
  | 'SECURITY_GUARD'
  | 'NURSE'
  | 'DUTY_MANAGER';

export type PwaMutationType =
  | 'HK_STAGE_TRANSITION'
  | 'DEMIRBAS_DISCREPANCY'
  | 'MINIBAR_CONSUMPTION'
  | 'BELL_LUGGAGE_STAGE'
  | 'BUGGY_DISPATCH'
  | 'WATER_TEMPERATURE_LOG'
  | 'CMMS_WORK_ORDER_STATUS'
  | 'MUSTER_CHECK_IN';

export interface PwaMutationInput {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly actorId: string;
  readonly actorRole: PwaActorRole;
  readonly mutationType: PwaMutationType;
  readonly payload: Record<string, unknown>;
  readonly clientTimestamp: string;
}

export interface PwaMutation extends PwaMutationInput {
  readonly sequence: number;
  readonly isReconstructed: boolean;
  readonly reconstructedAt?: string | undefined;
  syncStatus: 'PENDING' | 'SYNCED' | 'FAILED' | 'DUPLICATE';
}

export interface MutationSyncResult {
  readonly mutationId: string;
  readonly idempotencyKey: string;
  readonly status: 'SUCCESS' | 'DUPLICATE' | 'FAILED';
  readonly isReconstructed: boolean;
  readonly serverTimestamp: string;
  readonly message?: string | undefined;
}

export interface SyncReport {
  readonly totalProcessed: number;
  readonly syncedCount: number;
  readonly duplicateCount: number;
  readonly failedCount: number;
  readonly results: readonly MutationSyncResult[];
}

export class OfflinePwaMutationOutbox {
  private isOnline: boolean;
  private sequenceCounter: number = 0;
  private readonly outboxQueue: PwaMutation[] = [];
  private readonly processedIdempotencyKeys: Set<string> = new Set();
  private readonly serverReplayLog: MutationSyncResult[] = [];

  constructor(initialOnline: boolean = true) {
    this.isOnline = initialOnline;
  }

  setOnline(status: boolean): void {
    this.isOnline = status;
  }

  getIsOnline(): boolean {
    return this.isOnline;
  }

  bufferMutation(input: PwaMutationInput): PwaMutation {
    this.sequenceCounter += 1;
    const isOffline = !this.isOnline;

    const mutation: PwaMutation = {
      ...input,
      sequence: this.sequenceCounter,
      isReconstructed: isOffline,
      reconstructedAt: undefined,
      syncStatus: 'PENDING',
    };

    this.outboxQueue.push(mutation);
    return mutation;
  }

  getPendingMutations(): readonly PwaMutation[] {
    return this.outboxQueue.filter((m) => m.syncStatus === 'PENDING');
  }

  getAllMutations(): readonly PwaMutation[] {
    return [...this.outboxQueue];
  }

  clearSynced(): void {
    const pendingOnly = this.outboxQueue.filter((m) => m.syncStatus === 'PENDING');
    this.outboxQueue.length = 0;
    this.outboxQueue.push(...pendingOnly);
  }

  isDuplicateIdempotencyKey(idempotencyKey: string): boolean {
    return this.processedIdempotencyKeys.has(idempotencyKey);
  }

  /**
   * P0-13: Post-commit drain — mark ONLY acknowledged (SUCCESS / DUPLICATE) mutations
   * as drained AFTER the PostgreSQL transaction commits. Failed/unacknowledged mutations
   * remain PENDING in the outbox so nothing is lost on PG rollback or transient error.
   */
  commitSyncResults(results: readonly MutationSyncResult[]): SyncReport {
    let syncedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;
    const byMutationId = new Map<string, MutationSyncResult>();
    for (const r of results) {
      byMutationId.set(r.mutationId, r);
      if (r.status === 'SUCCESS') syncedCount += 1;
      else if (r.status === 'DUPLICATE') duplicateCount += 1;
      else failedCount += 1;
      this.serverReplayLog.push(r);
    }

    for (const item of this.outboxQueue) {
      const res = byMutationId.get(item.id);
      if (!res) continue;
      if (res.status === 'SUCCESS') {
        item.syncStatus = 'SYNCED';
        this.processedIdempotencyKeys.add(item.idempotencyKey);
      } else if (res.status === 'DUPLICATE') {
        item.syncStatus = 'DUPLICATE';
      }
      // FAILED items stay 'PENDING' so they can be retried after fixing the error/privilege
    }

    return {
      totalProcessed: results.length,
      syncedCount,
      duplicateCount,
      failedCount,
      results,
    };
  }

  syncOutbox(
    customHandler?: (mutation: PwaMutation) => { success: boolean; message?: string },
  ): SyncReport {
    if (!this.isOnline) {
      return {
        totalProcessed: 0,
        syncedCount: 0,
        duplicateCount: 0,
        failedCount: 0,
        results: [],
      };
    }

    const pending = this.outboxQueue.filter((m) => m.syncStatus === 'PENDING');
    const results: MutationSyncResult[] = [];
    const nowIso = new Date().toISOString();

    let syncedCount = 0;
    let duplicateCount = 0;
    let failedCount = 0;

    for (const item of pending) {
      // Idempotency check: deduplicate if previously processed
      if (this.processedIdempotencyKeys.has(item.idempotencyKey)) {
        item.syncStatus = 'DUPLICATE';
        duplicateCount += 1;
        const res: MutationSyncResult = {
          mutationId: item.id,
          idempotencyKey: item.idempotencyKey,
          status: 'DUPLICATE',
          isReconstructed: item.isReconstructed,
          serverTimestamp: nowIso,
          message: 'Mutation already applied via idempotency key deduplication cache',
        };
        results.push(res);
        this.serverReplayLog.push(res);
        continue;
      }

      // If replaying offline mutations, mark telemetry cleanly
      const isReplayed = item.isReconstructed;
      const reconstructedTimestamp = isReplayed ? (item.reconstructedAt ?? nowIso) : undefined;

      let success = true;
      let errMsg: string | undefined;

      if (customHandler) {
        try {
          const handlerRes = customHandler(item);
          success = handlerRes.success;
          errMsg = handlerRes.message;
        } catch (err: unknown) {
          success = false;
          errMsg = err instanceof Error ? err.message : String(err);
        }
      }

      if (success) {
        item.syncStatus = 'SYNCED';
        this.processedIdempotencyKeys.add(item.idempotencyKey);
        syncedCount += 1;
        const res: MutationSyncResult = {
          mutationId: item.id,
          idempotencyKey: item.idempotencyKey,
          status: 'SUCCESS',
          isReconstructed: isReplayed,
          serverTimestamp: reconstructedTimestamp ?? nowIso,
        };
        results.push(res);
        this.serverReplayLog.push(res);
      } else {
        item.syncStatus = 'FAILED';
        failedCount += 1;
        const res: MutationSyncResult = {
          mutationId: item.id,
          idempotencyKey: item.idempotencyKey,
          status: 'FAILED',
          isReconstructed: isReplayed,
          serverTimestamp: nowIso,
          message: errMsg,
        };
        results.push(res);
        this.serverReplayLog.push(res);
      }
    }

    return {
      totalProcessed: pending.length,
      syncedCount,
      duplicateCount,
      failedCount,
      results,
    };
  }
}

// ============================================================================
// 2. HousekeepingMaidTaskController (OPS-02 & OPS-04)
// ============================================================================

export const VALID_HK_6STAGE_TRANSITIONS: Record<HkTaskCorridorStatus, readonly HkTaskCorridorStatus[]> = {
  QUEUED: ['STRIP_DONE', 'CLEAN_STARTED'],
  STRIP_DONE: ['CLEAN_STARTED'],
  CLEAN_STARTED: ['CLEAN_DONE'],
  CLEAN_DONE: ['INSPECTOR_REQUESTED'],
  INSPECTOR_REQUESTED: ['INSPECTED_PASSED', 'REJECTED_RECLEAN'],
  REJECTED_RECLEAN: ['CLEAN_STARTED'],
  INSPECTED_PASSED: [],
};

export interface HkTaskCorridorTimestamps {
  queued_at: string;
  strip_done_at?: string | undefined;
  clean_started_at?: string | undefined;
  clean_done_at?: string | undefined;
  inspector_requested_at?: string | undefined;
  inspected_at?: string | undefined;
  is_experiment: boolean;
  is_reconstructed: boolean;
}

export interface HkStageTransitionHistoryItem {
  readonly fromStatus: HkTaskCorridorStatus;
  readonly toStatus: HkTaskCorridorStatus;
  readonly timestamp: string;
  readonly actorId: string;
  readonly notes?: string | undefined;
  readonly isReconstructed: boolean;
}

export interface DemirbasDiscrepancy {
  readonly discrepancyId: string;
  readonly taskId: string;
  readonly unitCode: string;
  readonly itemCode: string;
  readonly discrepancyType: 'MISSING' | 'DAMAGED' | 'MALFUNCTIONING' | 'MISPLACED';
  readonly notes: string;
  readonly photoUrl?: string | undefined;
  readonly reportedByStaffId: string;
  readonly timestamp: string;
}

export interface MinibarConsumptionEntry {
  readonly entryId: string;
  readonly taskId: string;
  readonly unitCode: string;
  readonly itemCode: string;
  readonly count: number;
  readonly unitPrice: Money;
  readonly totalCharge: Money;
  readonly folioTarget: 'WINDOW_A_GUEST' | 'WINDOW_B_COMPANY';
  readonly consumedAt: string;
  readonly recordedByStaffId: string;
}

export interface QueueRoomActivationEvent {
  readonly activationId: string;
  readonly unitCode: string;
  readonly reservationId: string;
  readonly guestId: string;
  readonly wristbandCardUid?: string | undefined;
  readonly turnstileSector: 'SECTOR_A_RESORT_GATE' | 'SECTOR_B_VILLA_ENCLAVE' | 'SECTOR_C_THERMAL_POOL';
  readonly activationStatus: 'ACTIVE_VALIDATED';
  readonly activatedAt: string;
}

export interface HkTurnoverTask {
  readonly taskId: string;
  readonly unitCode: string;
  readonly assignedMaidId: string;
  inspectorId?: string | undefined;
  currentStatus: HkTaskCorridorStatus;
  timestamps: HkTaskCorridorTimestamps;
  readonly history: HkStageTransitionHistoryItem[];
  frontOfficeOccupancy: 'VACANT' | 'OCCUPIED' | 'DUE_OUT';
  isQueueRoomHeld: boolean;
  associatedReservationId?: string | undefined;
  associatedGuestId?: string | undefined;
  wristbandCardUid?: string | undefined;
}

export class HousekeepingMaidTaskController {
  private readonly tasks: Map<string, HkTurnoverTask> = new Map();
  private readonly demirbasLogs: DemirbasDiscrepancy[] = [];
  private readonly minibarLogs: MinibarConsumptionEntry[] = [];
  private readonly queueRoomActivations: QueueRoomActivationEvent[] = [];

  createTask(params: {
    taskId: string;
    unitCode: string;
    assignedMaidId: string;
    frontOfficeOccupancy?: 'VACANT' | 'OCCUPIED' | 'DUE_OUT' | undefined;
    isQueueRoomHeld?: boolean | undefined;
    associatedReservationId?: string | undefined;
    associatedGuestId?: string | undefined;
    wristbandCardUid?: string | undefined;
    queuedAt?: string | undefined;
    isExperiment?: boolean | undefined;
    isReconstructed?: boolean | undefined;
  }): HkTurnoverTask {
    const queuedAt = params.queuedAt ?? new Date().toISOString();
    const task: HkTurnoverTask = {
      taskId: params.taskId,
      unitCode: params.unitCode,
      assignedMaidId: params.assignedMaidId,
      currentStatus: 'QUEUED',
      timestamps: {
        queued_at: queuedAt,
        is_experiment: params.isExperiment ?? false,
        is_reconstructed: params.isReconstructed ?? false,
      },
      history: [
        {
          fromStatus: 'QUEUED',
          toStatus: 'QUEUED',
          timestamp: queuedAt,
          actorId: params.assignedMaidId,
          notes: 'Task created and queued',
          isReconstructed: params.isReconstructed ?? false,
        },
      ],
      frontOfficeOccupancy: params.frontOfficeOccupancy ?? 'VACANT',
      isQueueRoomHeld: params.isQueueRoomHeld ?? false,
      associatedReservationId: params.associatedReservationId,
      associatedGuestId: params.associatedGuestId,
      wristbandCardUid: params.wristbandCardUid,
    };

    this.tasks.set(params.taskId, task);
    return task;
  }

  getTask(taskId: string): HkTurnoverTask | undefined {
    return this.tasks.get(taskId);
  }

  transitionStage(params: {
    taskId: string;
    toStatus: HkTaskCorridorStatus;
    actorId: string;
    timestamp?: string | undefined;
    notes?: string | undefined;
    isReconstructed?: boolean | undefined;
  }): { task: HkTurnoverTask; activationEvent?: QueueRoomActivationEvent | undefined } {
    const task = this.tasks.get(params.taskId);
    if (!task) {
      throw new Error(`Housekeeping turnover task "${params.taskId}" not found`);
    }

    const fromStatus = task.currentStatus;
    const allowed = VALID_HK_6STAGE_TRANSITIONS[fromStatus];
    if (!allowed.includes(params.toStatus)) {
      throw new InvalidStateTransitionError(
        'hk_task_corridor',
        fromStatus,
        params.toStatus,
        `Stage transition from "${fromStatus}" to "${params.toStatus}" is not permitted`,
      );
    }

    const eventTime = params.timestamp ?? new Date().toISOString();
    const isReconstructed = params.isReconstructed ?? false;

    // Record sub-stage corridor timestamps
    switch (params.toStatus) {
      case 'STRIP_DONE':
        task.timestamps.strip_done_at = eventTime;
        break;
      case 'CLEAN_STARTED':
        task.timestamps.clean_started_at = eventTime;
        break;
      case 'CLEAN_DONE':
        task.timestamps.clean_done_at = eventTime;
        break;
      case 'INSPECTOR_REQUESTED':
        task.timestamps.inspector_requested_at = eventTime;
        break;
      case 'INSPECTED_PASSED':
      case 'REJECTED_RECLEAN':
        task.timestamps.inspected_at = eventTime;
        task.inspectorId = params.actorId;
        break;
    }

    if (isReconstructed) {
      task.timestamps.is_reconstructed = true;
    }

    task.currentStatus = params.toStatus;
    task.history.push({
      fromStatus,
      toStatus: params.toStatus,
      timestamp: eventTime,
      actorId: params.actorId,
      notes: params.notes,
      isReconstructed,
    });

    let activationEvent: QueueRoomActivationEvent | undefined;

    // PMS-07 Automatic Queue-Room Turnstile Sector Activation:
    // Triggers when a DUE_IN / QUEUE_ROOM_HELD unit reaches VACANT + INSPECTED_PASSED
    if (
      params.toStatus === 'INSPECTED_PASSED' &&
      task.frontOfficeOccupancy === 'VACANT' &&
      (task.isQueueRoomHeld || task.associatedReservationId)
    ) {
      activationEvent = {
        activationId: `QRACT-${task.unitCode}-${Date.now()}`,
        unitCode: task.unitCode,
        reservationId: task.associatedReservationId ?? `RES-${task.unitCode}`,
        guestId: task.associatedGuestId ?? `GUEST-${task.unitCode}`,
        wristbandCardUid: task.wristbandCardUid,
        turnstileSector: 'SECTOR_B_VILLA_ENCLAVE',
        activationStatus: 'ACTIVE_VALIDATED',
        activatedAt: eventTime,
      };
      this.queueRoomActivations.push(activationEvent);
    }

    return { task, activationEvent };
  }

  logDemirbasDiscrepancy(entry: Omit<DemirbasDiscrepancy, 'discrepancyId'>): DemirbasDiscrepancy {
    const record: DemirbasDiscrepancy = {
      ...entry,
      discrepancyId: `DEM-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    this.demirbasLogs.push(record);
    return record;
  }

  logMinibarConsumption(params: {
    taskId: string;
    unitCode: string;
    itemCode: string;
    count: number;
    unitPrice: Money;
    folioTarget?: 'WINDOW_A_GUEST' | 'WINDOW_B_COMPANY' | undefined;
    consumedAt?: string | undefined;
    recordedByStaffId: string;
  }): MinibarConsumptionEntry {
    const totalCharge = params.unitPrice.multiply(params.count);
    const entry: MinibarConsumptionEntry = {
      entryId: `MINI-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      taskId: params.taskId,
      unitCode: params.unitCode,
      itemCode: params.itemCode,
      count: params.count,
      unitPrice: params.unitPrice,
      totalCharge,
      folioTarget: params.folioTarget ?? 'WINDOW_A_GUEST',
      consumedAt: params.consumedAt ?? new Date().toISOString(),
      recordedByStaffId: params.recordedByStaffId,
    };
    this.minibarLogs.push(entry);
    return entry;
  }

  getDemirbasLogs(unitCode?: string): readonly DemirbasDiscrepancy[] {
    return unitCode ? this.demirbasLogs.filter((l) => l.unitCode === unitCode) : this.demirbasLogs;
  }

  getMinibarLogs(unitCode?: string): readonly MinibarConsumptionEntry[] {
    return unitCode ? this.minibarLogs.filter((l) => l.unitCode === unitCode) : this.minibarLogs;
  }

  getQueueRoomActivations(): readonly QueueRoomActivationEvent[] {
    return this.queueRoomActivations;
  }
}

// ============================================================================
// 3. BellboyLuggageAndBuggyController (OPS-03A/B & M19)
// ============================================================================

export const VALID_BELL_LUGGAGE_STAGE_TRANSITIONS: Record<BellLuggageStatus, readonly BellLuggageStatus[]> = {
  TAGGED_AT_CURB: ['STORAGE_HELD', 'DISPATCHED_BELLBOY'],
  STORAGE_HELD: ['DISPATCHED_BELLBOY'],
  DISPATCHED_BELLBOY: ['IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED_TO_ROOM', 'STORAGE_HELD'],
  DELIVERED_TO_ROOM: [],
};

export interface LuggageCorridorTimestamps {
  tagged_at: string;
  storage_held_at?: string | undefined;
  bellboy_dispatched_at?: string | undefined;
  in_transit_at?: string | undefined;
  room_delivered_at?: string | undefined;
}

export interface LuggageCustodyRecord {
  readonly luggageTagId: string;
  readonly barcodeOrRfidEpc: string;
  readonly reservationId: string;
  readonly guestName: string;
  readonly destinationUnitCode: string;
  currentStatus: BellLuggageStatus;
  timestamps: LuggageCorridorTimestamps;
  assignedStaffId?: string | undefined;
  assignedBuggyId?: string | undefined;
  readonly slaTargetMinutes: number; // target delivery SLA e.g. 20 min
  elapsedMinutes?: number | undefined;
  isSlaBreached?: boolean | undefined;
  isReconstructed: boolean;
}

export interface BuggyRouteStop {
  readonly stopSequence: number;
  readonly unitCode: string;
  readonly luggageTagIds: readonly string[];
  readonly passengerCount: number;
  status: 'PENDING' | 'EN_ROUTE' | 'COMPLETED';
  arrivedAt?: string | undefined;
}

export interface BuggyRouteBatch {
  readonly batchId: string;
  readonly buggyId: string;
  readonly driverStaffId: string;
  readonly batterySocPercent: number; // 0-100
  readonly villaCluster: 'LOWER_VALLEY' | 'MID_RIDGE' | 'UPPER_PINE_VILLAS' | 'EAGLE_NEST_PRESIDENTIAL';
  readonly slopeGradientPercent: number; // e.g. 18% steep incline
  readonly highTorqueModeEngaged: boolean; // Auto-engaged if slope >= 15%
  readonly stops: BuggyRouteStop[];
  status: 'PREPARING' | 'DISPATCHED' | 'COMPLETED' | 'REJECTED_LOW_BATTERY';
  dispatchedAt?: string | undefined;
  completedAt?: string | undefined;
}

export class BellboyLuggageAndBuggyController {
  private readonly luggageStore: Map<string, LuggageCustodyRecord> = new Map();
  private readonly buggyBatches: Map<string, BuggyRouteBatch> = new Map();

  tagLuggageAtCurb(params: {
    luggageTagId: string;
    barcodeOrRfidEpc: string;
    reservationId: string;
    guestName: string;
    destinationUnitCode: string;
    taggedAt?: string | undefined;
    slaTargetMinutes?: number | undefined;
    isReconstructed?: boolean | undefined;
  }): LuggageCustodyRecord {
    const taggedAt = params.taggedAt ?? new Date().toISOString();
    const record: LuggageCustodyRecord = {
      luggageTagId: params.luggageTagId,
      barcodeOrRfidEpc: params.barcodeOrRfidEpc,
      reservationId: params.reservationId,
      guestName: params.guestName,
      destinationUnitCode: params.destinationUnitCode,
      currentStatus: 'TAGGED_AT_CURB',
      timestamps: {
        tagged_at: taggedAt,
      },
      slaTargetMinutes: params.slaTargetMinutes ?? 20,
      isReconstructed: params.isReconstructed ?? false,
    };
    this.luggageStore.set(params.luggageTagId, record);
    return record;
  }

  getLuggage(luggageTagId: string): LuggageCustodyRecord | undefined {
    return this.luggageStore.get(luggageTagId);
  }

  transitionLuggageStage(params: {
    luggageTagId: string;
    toStatus: BellLuggageStatus;
    staffId?: string | undefined;
    buggyId?: string | undefined;
    timestamp?: string | undefined;
    isReconstructed?: boolean | undefined;
  }): LuggageCustodyRecord {
    const item = this.luggageStore.get(params.luggageTagId);
    if (!item) {
      throw new Error(`Luggage item "${params.luggageTagId}" not found`);
    }

    const fromStatus = item.currentStatus;
    const allowed = VALID_BELL_LUGGAGE_STAGE_TRANSITIONS[fromStatus];
    if (!allowed.includes(params.toStatus)) {
      throw new InvalidStateTransitionError(
        'bell_luggage_custody',
        fromStatus,
        params.toStatus,
        `Cannot transition luggage custody from "${fromStatus}" to "${params.toStatus}"`,
      );
    }

    const eventTime = params.timestamp ?? new Date().toISOString();
    if (params.isReconstructed) {
      item.isReconstructed = true;
    }

    switch (params.toStatus) {
      case 'STORAGE_HELD':
        item.timestamps.storage_held_at = eventTime;
        break;
      case 'DISPATCHED_BELLBOY':
        item.timestamps.bellboy_dispatched_at = eventTime;
        if (params.staffId) item.assignedStaffId = params.staffId;
        if (params.buggyId) item.assignedBuggyId = params.buggyId;
        break;
      case 'IN_TRANSIT':
        item.timestamps.in_transit_at = eventTime;
        break;
      case 'DELIVERED_TO_ROOM': {
        item.timestamps.room_delivered_at = eventTime;
        // Compute exact elapsed minutes from curb tag to room delivery
        const startMs = new Date(item.timestamps.tagged_at).getTime();
        const endMs = new Date(eventTime).getTime();
        const rawMin = parseInt(new Decimal(endMs - startMs).dividedBy(60000).toFixed(0), 10);
        const elapsedMinutes = Math.max(0, rawMin);
        item.elapsedMinutes = elapsedMinutes;
        item.isSlaBreached = elapsedMinutes > item.slaTargetMinutes;
        break;
      }
    }

    item.currentStatus = params.toStatus;
    return item;
  }

  createAndDispatchBuggyBatch(params: {
    batchId: string;
    buggyId: string;
    driverStaffId: string;
    batterySocPercent: number;
    villaCluster: 'LOWER_VALLEY' | 'MID_RIDGE' | 'UPPER_PINE_VILLAS' | 'EAGLE_NEST_PRESIDENTIAL';
    slopeGradientPercent: number;
    stops: Array<{
      unitCode: string;
      luggageTagIds: readonly string[];
      passengerCount: number;
    }>;
    dispatchTimestamp?: string | undefined;
  }): BuggyRouteBatch {
    // Safety Interlock: High slope terrain requires minimum 20% battery charge
    if (params.batterySocPercent < 20) {
      const rejectedBatch: BuggyRouteBatch = {
        batchId: params.batchId,
        buggyId: params.buggyId,
        driverStaffId: params.driverStaffId,
        batterySocPercent: params.batterySocPercent,
        villaCluster: params.villaCluster,
        slopeGradientPercent: params.slopeGradientPercent,
        highTorqueModeEngaged: false,
        stops: [],
        status: 'REJECTED_LOW_BATTERY',
      };
      this.buggyBatches.set(params.batchId, rejectedBatch);
      throw new Error(
        `[Buggy Dispatch Rejected] Buggy "${params.buggyId}" battery SOC (${params.batterySocPercent}%) is below minimum 20% safety threshold for steep resort slope climbing`,
      );
    }

    // High torque mode automatically engaged if slope >= 15%
    const highTorqueModeEngaged = params.slopeGradientPercent >= 15;
    const nowIso = params.dispatchTimestamp ?? new Date().toISOString();

    const formattedStops: BuggyRouteStop[] = params.stops.map((s, idx) => ({
      stopSequence: idx + 1,
      unitCode: s.unitCode,
      luggageTagIds: s.luggageTagIds,
      passengerCount: s.passengerCount,
      status: 'PENDING',
    }));

    const batch: BuggyRouteBatch = {
      batchId: params.batchId,
      buggyId: params.buggyId,
      driverStaffId: params.driverStaffId,
      batterySocPercent: params.batterySocPercent,
      villaCluster: params.villaCluster,
      slopeGradientPercent: params.slopeGradientPercent,
      highTorqueModeEngaged,
      stops: formattedStops,
      status: 'DISPATCHED',
      dispatchedAt: nowIso,
    };

    // Transition all assigned luggage items to IN_TRANSIT
    for (const stop of formattedStops) {
      for (const tagId of stop.luggageTagIds) {
        const luggage = this.luggageStore.get(tagId);
        if (luggage) {
          if (luggage.currentStatus === 'TAGGED_AT_CURB' || luggage.currentStatus === 'STORAGE_HELD') {
            luggage.currentStatus = 'DISPATCHED_BELLBOY';
            luggage.timestamps.bellboy_dispatched_at = nowIso;
            luggage.assignedStaffId = params.driverStaffId;
            luggage.assignedBuggyId = params.buggyId;
          }
          if (luggage.currentStatus === 'DISPATCHED_BELLBOY') {
            luggage.currentStatus = 'IN_TRANSIT';
            luggage.timestamps.in_transit_at = nowIso;
          }
        }
      }
    }

    this.buggyBatches.set(params.batchId, batch);
    return batch;
  }

  completeBuggyStop(batchId: string, stopSequence: number, completedAt?: string): BuggyRouteBatch {
    const batch = this.buggyBatches.get(batchId);
    if (!batch) {
      throw new Error(`Buggy batch "${batchId}" not found`);
    }

    const stop = batch.stops.find((s) => s.stopSequence === stopSequence);
    if (!stop) {
      throw new Error(`Stop sequence ${stopSequence} not found in batch "${batchId}"`);
    }

    const nowIso = completedAt ?? new Date().toISOString();
    stop.status = 'COMPLETED';
    stop.arrivedAt = nowIso;

    // Deliver all luggage for this stop to the unit
    for (const tagId of stop.luggageTagIds) {
      const luggage = this.luggageStore.get(tagId);
      if (luggage && luggage.currentStatus === 'IN_TRANSIT') {
        this.transitionLuggageStage({
          luggageTagId: tagId,
          toStatus: 'DELIVERED_TO_ROOM',
          timestamp: nowIso,
        });
      }
    }

    // If all stops are completed, mark batch as completed
    const allDone = batch.stops.every((s) => s.status === 'COMPLETED');
    if (allDone) {
      batch.status = 'COMPLETED';
      batch.completedAt = nowIso;
    }

    return batch;
  }

  getBuggyBatch(batchId: string): BuggyRouteBatch | undefined {
    return this.buggyBatches.get(batchId);
  }
}

// ============================================================================
// 4. CmmsAndLegionellaFieldController (OPS-05 & OPS-05-LEG)
// ============================================================================

export interface GeothermalWaterTemperatureReading {
  readonly logId: string;
  readonly loopId: string;
  readonly location: string;
  readonly temperatureCelsius: Decimal | number;
  readonly loggedByStaffId: string;
  readonly timestamp: string;
  readonly isSafeLegionellaThreshold: boolean; // >= 50.0°C per T34
}

export interface ThermalShockFlushWorkOrder {
  readonly workOrderId: string;
  readonly type: 'LEGIONELLA_THERMAL_SHOCK_FLUSH';
  readonly priority: 'EMERGENCY_P1';
  readonly loopId: string;
  readonly location: string;
  readonly measuredTemperatureCelsius: number;
  readonly targetFlushTemperatureCelsius: number; // 70.0°C statutory thermal shock
  readonly minFlushDurationMinutes: number; // 30 minutes
  readonly status: 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
  readonly createdAt: string;
  readonly alertReason: string;
}

export interface CmmsWorkOrderRecord {
  readonly workOrderId: string;
  readonly unitCode: string;
  readonly issueDescription: string;
  currentStatus: CmmsWorkOrderStatus;
  assignedTechnicianId?: string | undefined;
  verifiedByInspectorId?: string | undefined;
  readonly isOooOrOccupiedUnit: boolean;
  hkRecleanTaskId?: string | undefined;
  createdAt: string;
  completedAt?: string | undefined;
  verifiedClosedAt?: string | undefined;
}

export class CmmsAndLegionellaFieldController {
  private readonly temperatureLogs: GeothermalWaterTemperatureReading[] = [];
  private readonly legionellaWorkOrders: ThermalShockFlushWorkOrder[] = [];
  private readonly workOrders: Map<string, CmmsWorkOrderRecord> = new Map();

  /**
   * Logs loop-specific geothermal & hot-water return temperature.
   * Statutory safety threshold: >= 50.0°C (Legionella prevention T34).
   * If < 50.0°C, automatically triggers emergency thermal shock flush work order.
   */
  logWaterTemperature(params: {
    loopId: string;
    location: string;
    temperatureCelsius: Decimal | number;
    loggedByStaffId: string;
    timestamp?: string | undefined;
  }): { reading: GeothermalWaterTemperatureReading; triggeredEmergencyWorkOrder?: ThermalShockFlushWorkOrder | undefined } {
    const decTemp =
      typeof params.temperatureCelsius === 'number'
        ? new Decimal(params.temperatureCelsius)
        : params.temperatureCelsius;
    const numTemp = parseInt(decTemp.times(100).toFixed(0), 10) / 100;
    const isSafe = decTemp.greaterThanOrEqualTo(50.0);
    const nowIso = params.timestamp ?? new Date().toISOString();

    const reading: GeothermalWaterTemperatureReading = {
      logId: `TEMP-${params.loopId}-${Date.now()}`,
      loopId: params.loopId,
      location: params.location,
      temperatureCelsius: decTemp,
      loggedByStaffId: params.loggedByStaffId,
      timestamp: nowIso,
      isSafeLegionellaThreshold: isSafe,
    };

    this.temperatureLogs.push(reading);

    let triggeredEmergencyWorkOrder: ThermalShockFlushWorkOrder | undefined;

    // Safety Interlock T34: Temperature < 50.0°C mandates automated thermal shock flush
    if (!isSafe) {
      triggeredEmergencyWorkOrder = {
        workOrderId: `WO-LEG-SHOCK-${Date.now()}`,
        type: 'LEGIONELLA_THERMAL_SHOCK_FLUSH',
        priority: 'EMERGENCY_P1',
        loopId: params.loopId,
        location: params.location,
        measuredTemperatureCelsius: numTemp,
        targetFlushTemperatureCelsius: 70.0,
        minFlushDurationMinutes: 30,
        status: 'OPEN',
        createdAt: nowIso,
        alertReason: `CRITICAL T34: Loop "${params.loopId}" return temperature (${numTemp.toFixed(1)}°C) fell below 50.0°C Legionella inhibition limit. Automatic 70°C thermal shock flush triggered.`,
      };
      this.legionellaWorkOrders.push(triggeredEmergencyWorkOrder);
    }

    return { reading, triggeredEmergencyWorkOrder };
  }

  createWorkOrder(params: {
    workOrderId: string;
    unitCode: string;
    issueDescription: string;
    assignedTechnicianId?: string | undefined;
    isOooOrOccupiedUnit?: boolean | undefined;
    createdAt?: string | undefined;
  }): CmmsWorkOrderRecord {
    const record: CmmsWorkOrderRecord = {
      workOrderId: params.workOrderId,
      unitCode: params.unitCode,
      issueDescription: params.issueDescription,
      currentStatus: 'OPEN',
      assignedTechnicianId: params.assignedTechnicianId,
      isOooOrOccupiedUnit: params.isOooOrOccupiedUnit ?? true,
      createdAt: params.createdAt ?? new Date().toISOString(),
    };
    this.workOrders.set(params.workOrderId, record);
    return record;
  }

  /**
   * CMMS <-> HK Interlock:
   * Completing maintenance in an OOO/occupied unit automatically:
   * 1. Transitions CMMS status to COMPLETED_PENDING_HK_RECLEAN.
   * 2. Automatically creates a mandatory Housekeeping turnover task with HK DIRTY condition.
   * 3. Prohibits CMMS from reaching VERIFIED_CLOSED until HK turnover passes INSPECTED_PASSED.
   */
  completeMaintenanceAndTriggerHkReclean(
    workOrderId: string,
    technicianId: string,
    hkController: HousekeepingMaidTaskController,
    timestamp?: string,
  ): { workOrder: CmmsWorkOrderRecord; hkTask: HkTurnoverTask } {
    const wo = this.workOrders.get(workOrderId);
    if (!wo) {
      throw new Error(`CMMS work order "${workOrderId}" not found`);
    }

    const nowIso = timestamp ?? new Date().toISOString();
    wo.currentStatus = 'COMPLETED_PENDING_HK_RECLEAN';
    wo.completedAt = nowIso;
    wo.assignedTechnicianId = technicianId;

    // Automatically queue mandatory Housekeeping reclean task
    const recleanTaskId = `HK-RECLEAN-${wo.unitCode}-${Date.now()}`;
    const hkTask = hkController.createTask({
      taskId: recleanTaskId,
      unitCode: wo.unitCode,
      assignedMaidId: 'UNASSIGNED_POOL',
      frontOfficeOccupancy: 'VACANT',
      isQueueRoomHeld: false,
      queuedAt: nowIso,
    });

    wo.hkRecleanTaskId = recleanTaskId;
    return { workOrder: wo, hkTask };
  }

  /**
   * Verifies and closes CMMS work order only if the associated Housekeeping reclean task
   * has achieved INSPECTED_PASSED condition.
   */
  verifyAndCloseWorkOrder(
    workOrderId: string,
    hkController: HousekeepingMaidTaskController,
    inspectorId: string,
    timestamp?: string,
  ): CmmsWorkOrderRecord {
    const wo = this.workOrders.get(workOrderId);
    if (!wo) {
      throw new Error(`CMMS work order "${workOrderId}" not found`);
    }

    if (wo.currentStatus !== 'COMPLETED_PENDING_HK_RECLEAN') {
      throw new Error(
        `Cannot verify and close work order "${workOrderId}" in state "${wo.currentStatus}". Must be in COMPLETED_PENDING_HK_RECLEAN.`,
      );
    }

    if (wo.hkRecleanTaskId) {
      const hkTask = hkController.getTask(wo.hkRecleanTaskId);
      if (!hkTask || hkTask.currentStatus !== 'INSPECTED_PASSED') {
        const currentHk = hkTask?.currentStatus ?? 'NOT_FOUND';
        throw new Error(
          `[CMMS-HK Interlock Violation] Cannot release unit "${wo.unitCode}" to guest inventory: Housekeeping reclean task "${wo.hkRecleanTaskId}" status is "${currentHk}", must be "INSPECTED_PASSED"`,
        );
      }
    }

    const nowIso = timestamp ?? new Date().toISOString();
    wo.currentStatus = 'VERIFIED_CLOSED';
    wo.verifiedClosedAt = nowIso;
    wo.verifiedByInspectorId = inspectorId;
    return wo;
  }

  getTemperatureLogs(): readonly GeothermalWaterTemperatureReading[] {
    return this.temperatureLogs;
  }

  getLegionellaWorkOrders(): readonly ThermalShockFlushWorkOrder[] {
    return this.legionellaWorkOrders;
  }

  getWorkOrder(workOrderId: string): CmmsWorkOrderRecord | undefined {
    return this.workOrders.get(workOrderId);
  }
}

// ============================================================================
// 5. EmergencyMusterRollCallController (SEC-05 & MED-01)
// ============================================================================

export type MusterStationId =
  | 'ASSEMBLY_POINT_A_MAIN_LAWN'
  | 'ASSEMBLY_POINT_B_TENNIS_COURTS'
  | 'ASSEMBLY_POINT_C_HELI_PAD';

export interface RosterPerson {
  readonly personId: string;
  readonly type: 'GUEST' | 'STAFF' | 'VISITOR';
  readonly fullName: string;
  readonly unitCodeOrDept: string;
  readonly lastKnownZone: string;
  readonly lastKnownTimestamp: string;
  status: 'UNACCOUNTED' | 'ACCOUNTED_SAFE';
  checkedInStationId?: MusterStationId | undefined;
  checkedInTimestamp?: string | undefined;
  rfidBadgeUid?: string | undefined;
}

export interface MusterSessionSummary {
  readonly sessionId: string;
  readonly incidentType: 'EARTHQUAKE_DRILL' | 'FOREST_FIRE' | 'FACILITY_EVACUATION';
  readonly startedAt: string;
  readonly totalExpected: number;
  readonly totalAccounted: number;
  readonly totalUnaccounted: number;
  readonly stationBreakdown: Record<MusterStationId, number>;
  readonly evacuationStatus: 'EVACUATION_IN_PROGRESS' | 'ALL_ACCOUNTED_SAFE' | 'CRITICAL_SEARCH_ACTIVE';
  readonly unaccountedPersons: readonly RosterPerson[];
}

export class EmergencyMusterRollCallController {
  private currentSessionId?: string | undefined;
  private incidentType?: 'EARTHQUAKE_DRILL' | 'FOREST_FIRE' | 'FACILITY_EVACUATION' | undefined;
  private sessionStartedAt?: string | undefined;
  private readonly roster: Map<string, RosterPerson> = new Map();

  initializeMusterIncident(params: {
    sessionId: string;
    incidentType: 'EARTHQUAKE_DRILL' | 'FOREST_FIRE' | 'FACILITY_EVACUATION';
    kbsInHouseGuests: Array<{
      guestId: string;
      fullName: string;
      unitCode: string;
      lastKnownZone: string;
      lastSeenAt: string;
    }>;
    pdksOnShiftStaff: Array<{
      staffId: string;
      fullName: string;
      department: string;
      lastKnownZone: string;
      lastClockedAt: string;
    }>;
    visitors?: Array<{
      visitorId: string;
      fullName: string;
      hostUnit: string;
      lastKnownZone: string;
      entryTime: string;
    }> | undefined;
    startedAt?: string | undefined;
  }): void {
    this.currentSessionId = params.sessionId;
    this.incidentType = params.incidentType;
    this.sessionStartedAt = params.startedAt ?? new Date().toISOString();
    this.roster.clear();

    // Ingest KBS guests
    for (const g of params.kbsInHouseGuests) {
      this.roster.set(g.guestId, {
        personId: g.guestId,
        type: 'GUEST',
        fullName: g.fullName,
        unitCodeOrDept: g.unitCode,
        lastKnownZone: g.lastKnownZone,
        lastKnownTimestamp: g.lastSeenAt,
        status: 'UNACCOUNTED',
      });
    }

    // Ingest PDKS on-shift staff
    for (const s of params.pdksOnShiftStaff) {
      this.roster.set(s.staffId, {
        personId: s.staffId,
        type: 'STAFF',
        fullName: s.fullName,
        unitCodeOrDept: s.department,
        lastKnownZone: s.lastKnownZone,
        lastKnownTimestamp: s.lastClockedAt,
        status: 'UNACCOUNTED',
      });
    }

    // Ingest visitors
    if (params.visitors) {
      for (const v of params.visitors) {
        this.roster.set(v.visitorId, {
          personId: v.visitorId,
          type: 'VISITOR',
          fullName: v.fullName,
          unitCodeOrDept: v.hostUnit,
          lastKnownZone: v.lastKnownZone,
          lastKnownTimestamp: v.entryTime,
          status: 'UNACCOUNTED',
        });
      }
    }
  }

  recordMusterCheckIn(params: {
    personId: string;
    stationId: MusterStationId;
    rfidBadgeUid?: string | undefined;
    timestamp?: string | undefined;
  }): RosterPerson {
    const person = this.roster.get(params.personId);
    if (!person) {
      throw new Error(`Person ID "${params.personId}" not found in emergency muster roster`);
    }

    const nowIso = params.timestamp ?? new Date().toISOString();
    person.status = 'ACCOUNTED_SAFE';
    person.checkedInStationId = params.stationId;
    person.checkedInTimestamp = nowIso;
    if (params.rfidBadgeUid) {
      person.rfidBadgeUid = params.rfidBadgeUid;
    }

    return person;
  }

  getRollCallSummary(): MusterSessionSummary {
    if (!this.currentSessionId || !this.incidentType || !this.sessionStartedAt) {
      throw new Error('No emergency muster incident currently active');
    }

    const all = Array.from(this.roster.values());
    const totalExpected = all.length;
    const accounted = all.filter((p) => p.status === 'ACCOUNTED_SAFE');
    const unaccounted = all.filter((p) => p.status === 'UNACCOUNTED');

    const stationBreakdown: Record<MusterStationId, number> = {
      ASSEMBLY_POINT_A_MAIN_LAWN: 0,
      ASSEMBLY_POINT_B_TENNIS_COURTS: 0,
      ASSEMBLY_POINT_C_HELI_PAD: 0,
    };

    for (const p of accounted) {
      if (p.checkedInStationId && p.checkedInStationId in stationBreakdown) {
        stationBreakdown[p.checkedInStationId] += 1;
      }
    }

    let evacuationStatus: 'EVACUATION_IN_PROGRESS' | 'ALL_ACCOUNTED_SAFE' | 'CRITICAL_SEARCH_ACTIVE';
    if (unaccounted.length === 0) {
      evacuationStatus = 'ALL_ACCOUNTED_SAFE';
    } else if (accounted.length > 0) {
      evacuationStatus = 'CRITICAL_SEARCH_ACTIVE';
    } else {
      evacuationStatus = 'EVACUATION_IN_PROGRESS';
    }

    return {
      sessionId: this.currentSessionId,
      incidentType: this.incidentType,
      startedAt: this.sessionStartedAt,
      totalExpected,
      totalAccounted: accounted.length,
      totalUnaccounted: unaccounted.length,
      stationBreakdown,
      evacuationStatus,
      unaccountedPersons: unaccounted,
    };
  }
}

export * from './screens/StaffMobileScreens.js';
export * from './staff-pwa-server.js';

