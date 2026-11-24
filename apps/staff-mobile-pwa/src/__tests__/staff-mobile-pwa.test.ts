import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeEach } from 'vitest';
import { Money, Decimal } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
} from '@panoptesh/kernel/testing';
import { InvalidStateTransitionError } from '@panoptesh/contracts';
import { getSharedPostgresPoolDriver } from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  OfflinePwaMutationOutbox,
  HousekeepingMaidTaskController,
  BellboyLuggageAndBuggyController,
  CmmsAndLegionellaFieldController,
  EmergencyMusterRollCallController,
  createStaffMobilePwaServer,
  resetLiveStaffMobileStore,
} from '../index.js';

describe('apps/staff-mobile-pwa — Offline Field Staff PWA Suite', () => {
  describe('1. OfflinePwaMutationOutbox (Dead Wi-Fi zone buffering & idempotent replay)', () => {
    let outbox: OfflinePwaMutationOutbox;

    beforeEach(() => {
      outbox = new OfflinePwaMutationOutbox(true);
    });

    it('buffers mutations when offline and tags telemetry cleanly as isReconstructed: true', () => {
      outbox.setOnline(false); // Staff maid enters concrete villa basement
      expect(outbox.getIsOnline()).toBe(false);

      const m1 = outbox.bufferMutation({
        id: 'mut-001',
        idempotencyKey: 'idem-uuid-001',
        actorId: 'STAFF-MAID-12',
        actorRole: 'MAID',
        mutationType: 'HK_STAGE_TRANSITION',
        payload: { taskId: 'HK-TASK-101', stage: 'STRIP_DONE' },
        clientTimestamp: '2026-11-12T10:15:00.000Z',
      });

      expect(m1.isReconstructed).toBe(true);
      expect(m1.syncStatus).toBe('PENDING');
      expect(m1.sequence).toBe(1);

      // Still offline, sync produces 0 processed
      const offlineSyncReport = outbox.syncOutbox();
      expect(offlineSyncReport.totalProcessed).toBe(0);

      // Now staff re-emerges into resort Wi-Fi corridor
      outbox.setOnline(true);
      expect(outbox.getIsOnline()).toBe(true);

      const syncReport = outbox.syncOutbox();
      expect(syncReport.totalProcessed).toBe(1);
      expect(syncReport.syncedCount).toBe(1);
      expect(syncReport.duplicateCount).toBe(0);
      expect(syncReport.failedCount).toBe(0);

      const result = syncReport.results[0]!;
      expect(result.status).toBe('SUCCESS');
      expect(result.isReconstructed).toBe(true);
    });

    it('enforces idempotent deduplication when same idempotency key is replayed', () => {
      outbox.setOnline(true);

      outbox.bufferMutation({
        id: 'mut-101',
        idempotencyKey: 'idem-duplicate-check-99',
        actorId: 'STAFF-BELLBOY-03',
        actorRole: 'BELLBOY',
        mutationType: 'BELL_LUGGAGE_STAGE',
        payload: { tagId: 'LUG-01', stage: 'DELIVERED_TO_ROOM' },
        clientTimestamp: '2026-11-12T10:20:00.000Z',
      });

      const firstSync = outbox.syncOutbox();
      expect(firstSync.syncedCount).toBe(1);
      expect(firstSync.duplicateCount).toBe(0);

      // Replay attempt with same idempotency key (e.g. mobile service worker retry)
      outbox.bufferMutation({
        id: 'mut-102-retry',
        idempotencyKey: 'idem-duplicate-check-99',
        actorId: 'STAFF-BELLBOY-03',
        actorRole: 'BELLBOY',
        mutationType: 'BELL_LUGGAGE_STAGE',
        payload: { tagId: 'LUG-01', stage: 'DELIVERED_TO_ROOM' },
        clientTimestamp: '2026-11-12T10:20:05.000Z',
      });

      const secondSync = outbox.syncOutbox();
      expect(secondSync.syncedCount).toBe(0);
      expect(secondSync.duplicateCount).toBe(1);
      expect(secondSync.results[0]?.status).toBe('DUPLICATE');
    });
  });

  describe('2. HousekeepingMaidTaskController (OPS-02 & OPS-04 Room Turnover & Turnstile Activation)', () => {
    let hkController: HousekeepingMaidTaskController;

    beforeEach(() => {
      hkController = new HousekeepingMaidTaskController();
    });

    it('drives full 6-stage turnover state machine with corridor timestamps', () => {
      const task = hkController.createTask({
        taskId: 'HK-VILLA-201-AM',
        unitCode: 'VILLA-201',
        assignedMaidId: 'MAID-FATMA',
        frontOfficeOccupancy: 'VACANT',
        isQueueRoomHeld: true,
        associatedReservationId: 'RES-TR-7821',
        associatedGuestId: 'GST-ALPER-YILMAZ',
        wristbandCardUid: '04:A1:B2:C3:D4:E5:F6',
        queuedAt: '2026-11-12T08:00:00.000Z',
      });

      expect(task.currentStatus).toBe('QUEUED');
      expect(task.timestamps.queued_at).toBe('2026-11-12T08:00:00.000Z');

      // Stage 1: STRIP_DONE
      const s1 = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'STRIP_DONE',
        actorId: 'MAID-FATMA',
        timestamp: '2026-11-12T08:20:00.000Z',
      });
      expect(s1.task.currentStatus).toBe('STRIP_DONE');
      expect(s1.task.timestamps.strip_done_at).toBe('2026-11-12T08:20:00.000Z');

      // Stage 2: CLEAN_STARTED
      const s2 = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'CLEAN_STARTED',
        actorId: 'MAID-FATMA',
        timestamp: '2026-11-12T08:25:00.000Z',
      });
      expect(s2.task.timestamps.clean_started_at).toBe('2026-11-12T08:25:00.000Z');

      // Stage 3: CLEAN_DONE
      const s3 = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'CLEAN_DONE',
        actorId: 'MAID-FATMA',
        timestamp: '2026-11-12T09:10:00.000Z',
      });
      expect(s3.task.timestamps.clean_done_at).toBe('2026-11-12T09:10:00.000Z');

      // Stage 4: INSPECTOR_REQUESTED
      const s4 = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'INSPECTOR_REQUESTED',
        actorId: 'MAID-FATMA',
        timestamp: '2026-11-12T09:12:00.000Z',
      });
      expect(s4.task.timestamps.inspector_requested_at).toBe('2026-11-12T09:12:00.000Z');

      // Stage 5: INSPECTED_PASSED -> Triggers automatic Queue-Room turnstile sector activation
      const s5 = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'INSPECTED_PASSED',
        actorId: 'INSP-AYSE',
        timestamp: '2026-11-12T09:30:00.000Z',
      });
      expect(s5.task.currentStatus).toBe('INSPECTED_PASSED');
      expect(s5.task.timestamps.inspected_at).toBe('2026-11-12T09:30:00.000Z');
      expect(s5.task.inspectorId).toBe('INSP-AYSE');

      // Verify PMS-07 Turnstile Sector Activation Event
      expect(s5.activationEvent).toBeDefined();
      expect(s5.activationEvent?.unitCode).toBe('VILLA-201');
      expect(s5.activationEvent?.turnstileSector).toBe('SECTOR_B_VILLA_ENCLAVE');
      expect(s5.activationEvent?.activationStatus).toBe('ACTIVE_VALIDATED');
      expect(s5.activationEvent?.wristbandCardUid).toBe('04:A1:B2:C3:D4:E5:F6');
    });

    it('handles inspection rejection: REJECTED_RECLEAN transitions back to CLEAN_STARTED', () => {
      const task = hkController.createTask({
        taskId: 'HK-TASK-ROOM-305',
        unitCode: 'ROOM-305',
        assignedMaidId: 'MAID-SEVIM',
        queuedAt: '2026-11-12T10:00:00.000Z',
      });

      hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'CLEAN_STARTED',
        actorId: 'MAID-SEVIM',
        timestamp: '2026-11-12T10:05:00.000Z',
      });
      hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'CLEAN_DONE',
        actorId: 'MAID-SEVIM',
        timestamp: '2026-11-12T10:45:00.000Z',
      });
      hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'INSPECTOR_REQUESTED',
        actorId: 'MAID-SEVIM',
        timestamp: '2026-11-12T10:46:00.000Z',
      });

      // Inspector rejects clean due to mirror smudge
      const rejected = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'REJECTED_RECLEAN',
        actorId: 'INSP-BULENT',
        timestamp: '2026-11-12T11:00:00.000Z',
        notes: 'Bathroom mirror streaks and dusty headboard',
      });
      expect(rejected.task.currentStatus).toBe('REJECTED_RECLEAN');

      // Invalid transition from REJECTED_RECLEAN directly to CLEAN_DONE should throw
      expect(() => {
        hkController.transitionStage({
          taskId: task.taskId,
          toStatus: 'CLEAN_DONE',
          actorId: 'MAID-SEVIM',
        });
      }).toThrow(InvalidStateTransitionError);

      // Must re-enter CLEAN_STARTED
      const reclean = hkController.transitionStage({
        taskId: task.taskId,
        toStatus: 'CLEAN_STARTED',
        actorId: 'MAID-SEVIM',
        timestamp: '2026-11-12T11:05:00.000Z',
      });
      expect(reclean.task.currentStatus).toBe('CLEAN_STARTED');
    });

    it('logs Demirbaş discrepancies and Minibar consumption with exact Money arithmetic', () => {
      const task = hkController.createTask({
        taskId: 'HK-TASK-VILLA-404',
        unitCode: 'VILLA-404',
        assignedMaidId: 'MAID-HILAL',
      });

      // Demirbaş Discrepancy
      const demirbas = hkController.logDemirbasDiscrepancy({
        taskId: task.taskId,
        unitCode: 'VILLA-404',
        itemCode: 'NESPRESSO_VERTUO_CHROME',
        discrepancyType: 'DAMAGED',
        notes: 'Water container cracked on bottom, leaking onto counter',
        photoUrl: 'https://cdn.panoptesh.internal/damages/villa-404-nespresso.jpg',
        reportedByStaffId: 'MAID-HILAL',
        timestamp: '2026-11-12T11:15:00.000Z',
      });
      expect(demirbas.discrepancyId).toBeDefined();
      expect(demirbas.discrepancyType).toBe('DAMAGED');

      // Minibar Consumption: 3 x San Pellegrino (120.00 TRY each) + 2 x Efes Beer (180.00 TRY each)
      const pellegrinoUnitPrice = Money.from('120.00', 'TRY');
      const minibarItem1 = hkController.logMinibarConsumption({
        taskId: task.taskId,
        unitCode: 'VILLA-404',
        itemCode: 'SAN_PELLEGRINO_750ML',
        count: 3,
        unitPrice: pellegrinoUnitPrice,
        folioTarget: 'WINDOW_A_GUEST',
        recordedByStaffId: 'MAID-HILAL',
      });

      expect(minibarItem1.totalCharge.equals(Money.from('360.00', 'TRY'))).toBe(true);
      expect(minibarItem1.totalCharge.toKurus()).toBe(36000n);

      const efesUnitPrice = Money.from('180.00', 'TRY');
      const minibarItem2 = hkController.logMinibarConsumption({
        taskId: task.taskId,
        unitCode: 'VILLA-404',
        itemCode: 'EFES_SPECIAL_SERI_500ML',
        count: 2,
        unitPrice: efesUnitPrice,
        folioTarget: 'WINDOW_A_GUEST',
        recordedByStaffId: 'MAID-HILAL',
      });

      expect(minibarItem2.totalCharge.equals(Money.from('360.00', 'TRY'))).toBe(true);

      const grandTotal = minibarItem1.totalCharge.add(minibarItem2.totalCharge);
      expect(grandTotal.equals(Money.from('720.00', 'TRY'))).toBe(true);
    });
  });

  describe('3. BellboyLuggageAndBuggyController (OPS-03A/B & M19)', () => {
    let bellController: BellboyLuggageAndBuggyController;

    beforeEach(() => {
      bellController = new BellboyLuggageAndBuggyController();
    });

    it('tracks barcode/RFID luggage custody stages with SLA duration computation', () => {
      const luggage = bellController.tagLuggageAtCurb({
        luggageTagId: 'LUG-RFID-9901',
        barcodeOrRfidEpc: 'E28011602000720499010001',
        reservationId: 'RES-9901',
        guestName: 'Ece & Kerem Demirel',
        destinationUnitCode: 'VILLA-102',
        taggedAt: '2026-11-12T14:00:00.000Z',
        slaTargetMinutes: 20,
      });

      expect(luggage.currentStatus).toBe('TAGGED_AT_CURB');

      // Hold in luggage room
      bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'STORAGE_HELD',
        timestamp: '2026-11-12T14:04:00.000Z',
      });

      // Dispatch to bellboy
      bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'DISPATCHED_BELLBOY',
        staffId: 'STAFF-BELLBOY-07',
        buggyId: 'BUGGY-03',
        timestamp: '2026-11-12T14:08:00.000Z',
      });

      // Buggy en route
      bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'IN_TRANSIT',
        timestamp: '2026-11-12T14:10:00.000Z',
      });

      // Delivered to room at 14:16 (16 minutes elapsed <= 20 min SLA)
      const delivered = bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'DELIVERED_TO_ROOM',
        timestamp: '2026-11-12T14:16:00.000Z',
      });

      expect(delivered.currentStatus).toBe('DELIVERED_TO_ROOM');
      expect(delivered.elapsedMinutes).toBe(16);
      expect(delivered.isSlaBreached).toBe(false);
    });

    it('detects SLA breach when delivery takes longer than SLA target', () => {
      const luggage = bellController.tagLuggageAtCurb({
        luggageTagId: 'LUG-DELAYED-88',
        barcodeOrRfidEpc: 'E28011602000720499010002',
        reservationId: 'RES-88',
        guestName: 'Murat Kara',
        destinationUnitCode: 'VILLA-305',
        taggedAt: '2026-11-12T15:00:00.000Z',
        slaTargetMinutes: 20,
      });

      bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'DISPATCHED_BELLBOY',
        staffId: 'STAFF-BELLBOY-02',
        timestamp: '2026-11-12T15:15:00.000Z',
      });

      bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'IN_TRANSIT',
        timestamp: '2026-11-12T15:20:00.000Z',
      });

      const delivered = bellController.transitionLuggageStage({
        luggageTagId: luggage.luggageTagId,
        toStatus: 'DELIVERED_TO_ROOM',
        timestamp: '2026-11-12T15:32:00.000Z', // 32 minutes elapsed > 20 min target
      });

      expect(delivered.elapsedMinutes).toBe(32);
      expect(delivered.isSlaBreached).toBe(true);
    });

    it('electric buggy batch routing engages 4x4 high torque on steep forest slope and rejects low battery (< 20%)', () => {
      // 1. Rejection due to low battery SOC (18% < 20%)
      expect(() => {
        bellController.createAndDispatchBuggyBatch({
          batchId: 'BATCH-LOW-BATTERY',
          buggyId: 'BUGGY-09-LITE',
          driverStaffId: 'STAFF-DRV-04',
          batterySocPercent: 18,
          villaCluster: 'UPPER_PINE_VILLAS',
          slopeGradientPercent: 22,
          stops: [{ unitCode: 'VILLA-501', luggageTagIds: [], passengerCount: 2 }],
        });
      }).toThrow(/battery SOC \(18%\) is below minimum 20% safety threshold/);

      // 2. High slope dispatch (22% grade >= 15% engages high torque mode)
      const tag1 = bellController.tagLuggageAtCurb({
        luggageTagId: 'LUG-SLOPE-01',
        barcodeOrRfidEpc: 'EPC-SLOPE-1',
        reservationId: 'RES-S1',
        guestName: 'Zeynep Kaya',
        destinationUnitCode: 'VILLA-502',
      });

      const batch = bellController.createAndDispatchBuggyBatch({
        batchId: 'BATCH-STEEP-SLOPE-01',
        buggyId: 'BUGGY-4X4-TORQUE',
        driverStaffId: 'STAFF-DRV-01',
        batterySocPercent: 88,
        villaCluster: 'UPPER_PINE_VILLAS',
        slopeGradientPercent: 22,
        stops: [
          { unitCode: 'VILLA-502', luggageTagIds: [tag1.luggageTagId], passengerCount: 2 },
        ],
        dispatchTimestamp: '2026-11-12T16:00:00.000Z',
      });

      expect(batch.highTorqueModeEngaged).toBe(true);
      expect(batch.status).toBe('DISPATCHED');

      // Luggage assigned to batch transitions to IN_TRANSIT
      const lugAfterDispatch = bellController.getLuggage(tag1.luggageTagId);
      expect(lugAfterDispatch?.currentStatus).toBe('IN_TRANSIT');

      // Completing the stop delivers the luggage
      bellController.completeBuggyStop(batch.batchId, 1, '2026-11-12T16:12:00.000Z');
      const lugAfterStop = bellController.getLuggage(tag1.luggageTagId);
      expect(lugAfterStop?.currentStatus).toBe('DELIVERED_TO_ROOM');
    });
  });

  describe('4. CmmsAndLegionellaFieldController (OPS-05 & OPS-05-LEG)', () => {
    let cmmsController: CmmsAndLegionellaFieldController;
    let hkController: HousekeepingMaidTaskController;

    beforeEach(() => {
      cmmsController = new CmmsAndLegionellaFieldController();
      hkController = new HousekeepingMaidTaskController();
    });

    it('permits hot-water return >= 50°C and auto-triggers thermal shock flush work order when < 50°C (T34)', () => {
      // 1. Safe reading (54.5°C >= 50.0°C)
      const safe = cmmsController.logWaterTemperature({
        loopId: 'LOOP_THERMAL_PRIMARY_RETURN',
        location: 'Thermal Center Heat Exchanger Riser A',
        temperatureCelsius: new Decimal('54.5'),
        loggedByStaffId: 'TECH-MUSTAFA',
      });
      expect(safe.reading.isSafeLegionellaThreshold).toBe(true);
      expect(safe.triggeredEmergencyWorkOrder).toBeUndefined();

      // 2. Dangerous reading (46.8°C < 50.0°C) triggers Emergency P1 thermal shock flush
      const danger = cmmsController.logWaterTemperature({
        loopId: 'LOOP_VILLA_CLUSTER_4_HOT_WATER',
        location: 'Upper Villas Recirculation Return Manifold',
        temperatureCelsius: new Decimal('46.8'),
        loggedByStaffId: 'TECH-MUSTAFA',
      });
      expect(danger.reading.isSafeLegionellaThreshold).toBe(false);
      expect(danger.triggeredEmergencyWorkOrder).toBeDefined();

      const wo = danger.triggeredEmergencyWorkOrder!;
      expect(wo.type).toBe('LEGIONELLA_THERMAL_SHOCK_FLUSH');
      expect(wo.priority).toBe('EMERGENCY_P1');
      expect(wo.targetFlushTemperatureCelsius).toBe(70.0);
      expect(wo.minFlushDurationMinutes).toBe(30);
      expect(wo.alertReason).toContain('fell below 50.0°C Legionella inhibition limit');
    });

    it('enforces CMMS <-> HK interlock: completing maintenance sets HK to DIRTY and prohibits CMMS closure until HK is INSPECTED_PASSED', () => {
      const cmmsWo = cmmsController.createWorkOrder({
        workOrderId: 'WO-HVAC-VILLA-108',
        unitCode: 'VILLA-108',
        issueDescription: 'Fan coil leaking condensate on floorboards',
      });

      // Complete technician repair in unit -> Interlock triggers
      const { workOrder, hkTask } = cmmsController.completeMaintenanceAndTriggerHkReclean(
        cmmsWo.workOrderId,
        'TECH-HASAN',
        hkController,
      );

      expect(workOrder.currentStatus).toBe('COMPLETED_PENDING_HK_RECLEAN');
      expect(workOrder.hkRecleanTaskId).toBe(hkTask.taskId);
      expect(hkTask.currentStatus).toBe('QUEUED');

      // Attempting to close CMMS work order prematurely throws error
      expect(() => {
        cmmsController.verifyAndCloseWorkOrder(cmmsWo.workOrderId, hkController, 'INSP-SEVAL');
      }).toThrow(/Cannot release unit "VILLA-108" to guest inventory: Housekeeping reclean task .* status is "QUEUED", must be "INSPECTED_PASSED"/);

      // Advance HK turnover through corridor
      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'CLEAN_STARTED',
        actorId: 'MAID-EDA',
      });
      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'CLEAN_DONE',
        actorId: 'MAID-EDA',
      });
      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'INSPECTOR_REQUESTED',
        actorId: 'MAID-EDA',
      });
      hkController.transitionStage({
        taskId: hkTask.taskId,
        toStatus: 'INSPECTED_PASSED',
        actorId: 'INSP-SEVAL',
      });

      // Now CMMS verification and closure succeeds!
      const closedWo = cmmsController.verifyAndCloseWorkOrder(
        cmmsWo.workOrderId,
        hkController,
        'INSP-SEVAL',
      );
      expect(closedWo.currentStatus).toBe('VERIFIED_CLOSED');
      expect(closedWo.verifiedClosedAt).toBeDefined();
    });
  });

  describe('5. EmergencyMusterRollCallController (SEC-05 & MED-01 Roll-Call Aggregation)', () => {
    let muster: EmergencyMusterRollCallController;

    beforeEach(() => {
      muster = new EmergencyMusterRollCallController();
    });

    it('aggregates live in-house KBS guests, PDKS staff, and tracks muster check-in stations', () => {
      muster.initializeMusterIncident({
        sessionId: 'INCIDENT-DRILL-2026-Q4',
        incidentType: 'EARTHQUAKE_DRILL',
        kbsInHouseGuests: [
          {
            guestId: 'GST-01',
            fullName: 'Mehmet Ozdemir',
            unitCode: 'VILLA-101',
            lastKnownZone: 'ZONE_THERMAL_POOL',
            lastSeenAt: '2026-11-12T09:00:00.000Z',
          },
          {
            guestId: 'GST-02',
            fullName: 'Leyla Ozdemir',
            unitCode: 'VILLA-101',
            lastKnownZone: 'ZONE_THERMAL_POOL',
            lastSeenAt: '2026-11-12T09:00:00.000Z',
          },
        ],
        pdksOnShiftStaff: [
          {
            staffId: 'STAFF-CHEF-01',
            fullName: 'Somer Sivrioglu',
            department: 'KITCHEN_MAIN',
            lastKnownZone: 'ZONE_MAIN_KITCHEN',
            lastClockedAt: '2026-11-12T07:30:00.000Z',
          },
          {
            staffId: 'STAFF-FO-01',
            fullName: 'Burak Ozturk',
            department: 'FRONT_DESK',
            lastKnownZone: 'ZONE_LOBBY',
            lastClockedAt: '2026-11-12T08:00:00.000Z',
          },
        ],
        visitors: [
          {
            visitorId: 'VIS-99',
            fullName: 'Satis Danismani Deniz',
            hostUnit: 'MARKETING_SALES',
            lastKnownZone: 'ZONE_VIP_LOUNGE',
            entryTime: '2026-11-12T08:45:00.000Z',
          },
        ],
        startedAt: '2026-11-12T09:15:00.000Z',
      });

      // Initially all 5 are unaccounted
      const initialSummary = muster.getRollCallSummary();
      expect(initialSummary.totalExpected).toBe(5);
      expect(initialSummary.totalAccounted).toBe(0);
      expect(initialSummary.totalUnaccounted).toBe(5);
      expect(initialSummary.evacuationStatus).toBe('EVACUATION_IN_PROGRESS');

      // Check-in at Assembly Point A
      muster.recordMusterCheckIn({
        personId: 'GST-01',
        stationId: 'ASSEMBLY_POINT_A_MAIN_LAWN',
        rfidBadgeUid: '04:11:22:33',
      });
      muster.recordMusterCheckIn({
        personId: 'GST-02',
        stationId: 'ASSEMBLY_POINT_A_MAIN_LAWN',
        rfidBadgeUid: '04:44:55:66',
      });

      // Check-in staff at Assembly Point B
      muster.recordMusterCheckIn({
        personId: 'STAFF-CHEF-01',
        stationId: 'ASSEMBLY_POINT_B_TENNIS_COURTS',
      });

      const partialSummary = muster.getRollCallSummary();
      expect(partialSummary.totalAccounted).toBe(3);
      expect(partialSummary.totalUnaccounted).toBe(2);
      expect(partialSummary.stationBreakdown.ASSEMBLY_POINT_A_MAIN_LAWN).toBe(2);
      expect(partialSummary.stationBreakdown.ASSEMBLY_POINT_B_TENNIS_COURTS).toBe(1);
      expect(partialSummary.evacuationStatus).toBe('CRITICAL_SEARCH_ACTIVE');

      // Verify unaccounted list has remaining 2 persons with last known locations
      const missing = partialSummary.unaccountedPersons;
      expect(missing.map((p) => p.personId)).toEqual(
        expect.arrayContaining(['STAFF-FO-01', 'VIS-99']),
      );

      // Remaining persons check in at Assembly Point C (Heli-pad)
      muster.recordMusterCheckIn({
        personId: 'STAFF-FO-01',
        stationId: 'ASSEMBLY_POINT_C_HELI_PAD',
      });
      muster.recordMusterCheckIn({
        personId: 'VIS-99',
        stationId: 'ASSEMBLY_POINT_C_HELI_PAD',
      });

      const finalSummary = muster.getRollCallSummary();
      expect(finalSummary.totalAccounted).toBe(5);
      expect(finalSummary.totalUnaccounted).toBe(0);
      expect(finalSummary.evacuationStatus).toBe('ALL_ACCOUNTED_SAFE');
    });
  });

  describe('6. Wave 60 — Staff Mobile PWA CMMS Work-Order Builder & Effort-Credit Tracker', () => {
    it('renders staff-hk-credit-tracker and staff-cmms-defect-reporter on GET /hk and handles POST /api/staff/create-cmms-ticket', async () => {
      const authEnv = ensureTestAuthEnvironment();
      const gmCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
      const authJsonHeaders = { 'Content-Type': 'application/json', Cookie: gmCookie };

      await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'wave60-staff-test');
      resetLiveStaffMobileStore('wave60-staff-test');
      const bridgeEvents: Array<{ eventType: string; payload: Record<string, unknown> }> = [];
      const server = createStaffMobilePwaServer({
        tenantId: 'wave60-staff-test',
        sessionHmacSecret: authEnv.sessionHmacSecret,
        onCrossAppMutation: (evt) => {
          bridgeEvents.push({ eventType: evt.eventType, payload: evt.payload });
        },
      });

      let baseUrl = '';
      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address() as AddressInfo;
          baseUrl = `http://127.0.0.1:${addr.port}`;
          resolve();
        });
      });

      try {
        const hkRes = await fetch(`${baseUrl}/hk`, { headers: authJsonHeaders });
        expect(hkRes.status).toBe(200);
        const hkHtml = await hkRes.text();
        expect(hkHtml).toContain('data-testid="staff-hk-credit-tracker"');
        expect(hkHtml).toContain('0.0 / 16.0 Credits — 2.5x Lock-Off Villa Multiplier Applied');
        expect(hkHtml).toContain('data-testid="staff-cmms-defect-reporter"');

        const cmmsRes = await fetch(`${baseUrl}/api/staff/create-cmms-ticket`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            unitId: 'UNIT-304',
            roomNumber: 'Room 304 (Deluxe Thermal)',
            defectCategory: 'HVAC_GEOTHERMAL',
            severity: 'OOO_BLOCKING',
            description: 'Geothermal radiant valve leak in thermal bath vestibule',
            reportedByStaffId: 'HK-MAID-12',
          }),
        });

        expect(cmmsRes.status).toBe(200);
        const cmmsBody = (await cmmsRes.json()) as {
          ok: boolean;
          workOrderId: string;
          unitId: string;
          defectCategory: string;
          severity: string;
          status: string;
        };

        expect(cmmsBody.ok).toBe(true);
        expect(cmmsBody.workOrderId).toMatch(/^WO-CMMS-/);
        expect(cmmsBody.unitId).toBe('UNIT-304');
        expect(cmmsBody.defectCategory).toBe('HVAC_GEOTHERMAL');
        expect(cmmsBody.severity).toBe('OOO_BLOCKING');
        expect(cmmsBody.status).toBe('DISPATCHED_TO_CMMS');

        expect(
          bridgeEvents.some(
            (e) =>
              e.eventType === 'STAFF_CMMS_WORK_ORDER_CREATED' &&
              e.payload['unitId'] === 'UNIT-304',
          ),
        ).toBe(true);

        expect(hkHtml).toContain('data-testid="staff-preventive-maintenance-panel"');
        expect(hkHtml).toContain('data-testid="staff-log-pm-btn"');

        const pmRes = await fetch(`${baseUrl}/api/staff/log-preventive-maintenance`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            assetId: 'ASSET-HEX-LOOP-B2',
            unitOrZoneId: 'Room 304 (Deluxe Thermal)',
            taskType: 'HEAT_EXCHANGER_DESCALE',
            sparePartSku: 'SPARE-DESCALE-GASKET-KIT',
            sparePartQtyUsed: 2,
            technicianId: 'TECH-HASAN-04',
          }),
        });

        expect(pmRes.status).toBe(200);
        const pmBody = (await pmRes.json()) as {
          ok: boolean;
          logId: string;
          assetId: string;
          unitOrZoneId: string;
          taskType: string;
          sparePartSku: string;
          sparePartQtyUsed: number;
          demirbasVerified: boolean;
        };

        expect(pmBody.ok).toBe(true);
        expect(pmBody.logId).toMatch(/^PM-LOG-/);
        expect(pmBody.assetId).toBe('ASSET-HEX-LOOP-B2');
        expect(pmBody.unitOrZoneId).toBe('Room 304 (Deluxe Thermal)');
        expect(pmBody.taskType).toBe('HEAT_EXCHANGER_DESCALE');
        expect(pmBody.sparePartSku).toBe('SPARE-DESCALE-GASKET-KIT');
        expect(pmBody.sparePartQtyUsed).toBe(2);
        expect(pmBody.demirbasVerified).toBe(true);

        expect(
          bridgeEvents.some(
            (e) =>
              e.eventType === 'STAFF_PREVENTIVE_MAINTENANCE_LOGGED' &&
              e.payload['assetId'] === 'ASSET-HEX-LOOP-B2',
          ),
        ).toBe(true);

        // 3. CMMS <-> HK Reclean Interlock: Room 304 has an open OOO_BLOCKING CMMS ticket -> must return 409 CMMS_HK_RECLEAN_INTERLOCK_ACTIVE when marking INSPECTED
        const blockedInspectRes = await fetch(`${baseUrl}/api/staff/hk-room-status`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            roomNumber: 'Room 304 (Deluxe Thermal)',
            hkCondition: 'INSPECTED',
          }),
        });
        expect(blockedInspectRes.status).toBe(409);
        const blockedInspectBody = (await blockedInspectRes.json()) as {
          ok: boolean;
          error: string;
          roomNumber: string;
        };
        expect(blockedInspectBody.ok).toBe(false);
        expect(blockedInspectBody.error).toBe('CMMS_HK_RECLEAN_INTERLOCK_ACTIVE');

        // Inspector override permits transition and records corridor timestamps + updates effort credits
        const overrideInspectRes = await fetch(`${baseUrl}/api/staff/hk-room-status`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            roomNumber: 'Room 304 (Deluxe Thermal)',
            hkCondition: 'INSPECTED',
            forceInspectorOverride: true,
          }),
        });
        expect(overrideInspectRes.status).toBe(200);
        const overrideBody = (await overrideInspectRes.json()) as {
          ok: boolean;
          room: {
            roomNumber: string;
            hkCondition: string;
            cleanStartedAtIso?: string;
            cleanDoneAtIso?: string;
            inspectedAtIso?: string;
          };
          completedEffortCredits: number;
        };
        expect(overrideBody.ok).toBe(true);
        expect(overrideBody.room.inspectedAtIso).toBeDefined();
        expect(overrideBody.completedEffortCredits).toBeGreaterThanOrEqual(2.5);

        // 4. Offline Outbox Sync API — per-mutation ABAC negative check for HK attendant + valid GM replay
        const hkMaidCookie = mintSignedTestStaffSession(
          {
            actorId: 'ACTOR-HK-01',
            roleCode: 'HK_MAID',
            allowedVknIds: ['9990001111', 'VKN-HOTEL-01'],
          },
          authEnv.sessionHmacSecret,
        );
        const forbiddenPoolOutbox = await fetch(`${baseUrl}/api/staff/offline-outbox-sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: hkMaidCookie },
          body: JSON.stringify({
            reconstructOffline: true,
            mutations: [
              {
                id: 'MUT-FORBIDDEN-POOL',
                idempotencyKey: 'IDEM-FORBIDDEN-POOL',
                mutationType: 'POOL_TELEMETRY',
                payload: { poolId: 'POOL-THERMAL-MAIN', phLevel: '7.2', tempCelsius: '38.0' },
              },
            ],
          }),
        });
        expect(forbiddenPoolOutbox.status).toBe(403);

        const forbiddenCmmsOutbox = await fetch(`${baseUrl}/api/staff/offline-outbox-sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: hkMaidCookie },
          body: JSON.stringify({
            reconstructOffline: true,
            mutations: [
              {
                id: 'MUT-FORBIDDEN-CMMS',
                idempotencyKey: 'IDEM-FORBIDDEN-CMMS',
                mutationType: 'CMMS_DEFECT',
                payload: { unitId: 'UNIT-305', description: 'Unauthorized CMMS offline' },
              },
            ],
          }),
        });
        expect(forbiddenCmmsOutbox.status).toBe(403);

        const outboxRes = await fetch(`${baseUrl}/api/staff/offline-outbox-sync`, {
          method: 'POST',
          headers: authJsonHeaders,
          body: JSON.stringify({
            reconstructOffline: true,
            mutations: [
              {
                id: 'MUT-OFFLINE-305',
                idempotencyKey: 'IDEM-OFFLINE-305',
                actorId: 'HK-MAID-12',
                actorRole: 'MAID',
                mutationType: 'HK_STAGE_TRANSITION',
                payload: { roomNumber: 'Room 305 (Thermal Suite)', stage: 'CLEAN_DONE' },
                clientTimestamp: '2026-11-20T10:00:00.000Z',
              },
            ],
          }),
        });
        expect(outboxRes.status).toBe(200);
        const outboxBody = (await outboxRes.json()) as {
          ok: boolean;
          syncReport: {
            totalProcessed: number;
            syncedCount: number;
            results: Array<{ isReconstructed: boolean; status: string }>;
          };
          offlineQueueCount: number;
        };
        expect(outboxBody.ok).toBe(true);
        expect(outboxBody.syncReport.syncedCount).toBe(1);
        expect(outboxBody.syncReport.results[0]?.isReconstructed).toBe(true);
        expect(outboxBody.offlineQueueCount).toBe(0);
      } finally {
        await new Promise<void>((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()));
        });
      }
    });
  });
});
