/**
 * @panoptesh/edge-api-server - Stateful Resort Database & Cross-Department Ripple Engine Test Suite
 *
 * Verifies live in-memory operational database integrity across all 20 resort departments:
 * - Comprehensive seeded state verification
 * - Ripple 1: CRS Reservation & Lock-Off DAG Inventory Lock (Child -> Parent & Parent -> Children)
 * - Ripple 2: Express Check-In & Statutory KBS Dispatch (Dirty Queueing vs Clean Activation)
 * - Ripple 3: POS Check Settlement, KDS Ticket Fire & FEFO WMS Inventory Depletion
 * - Ripple 4: Housekeeping Inspection & Kale Kilit Keycard Auto-Activation
 * - Ripple 5: Night Audit Pipeline, 8-Step Hospitality Waterfall & Logo GL Outbox Voucher
 * - Live Department Snapshot Summary
 * - Singleton Registry & Multi-Tenant Isolation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  StatefulResortOperationalDatabase,
  getDefaultStatefulResortDb,
  resetStatefulResortDatabases,
} from '../state/stateful-resort-database.js';

describe('StatefulResortOperationalDatabase & Cross-Department Ripple Engine', () => {
  let db: StatefulResortOperationalDatabase;

  beforeEach(() => {
    resetStatefulResortDatabases();
    db = getDefaultStatefulResortDb('TENANT-TEST-RESORT');
  });

  // ===========================================================================
  // 1. Initial Seeded State Across All 20 Departments
  // ===========================================================================
  describe('1. Initial Seeded State Verification Across All 20 Departments', () => {
    it('seeds Department 02/03/04 Rooms, Lock-Off DAG, CRS Reservations, Stays & Queue Rooms', () => {
      // Physical units
      expect(db.physicalUnits.size).toBeGreaterThanOrEqual(7);
      expect(db.physicalUnits.has('UNIT-PAR-100')).toBe(true);
      expect(db.physicalUnits.has('UNIT-CH-100A')).toBe(true);
      expect(db.physicalUnits.has('UNIT-CH-100B')).toBe(true);
      expect(db.physicalUnits.has('UNIT-STD-101')).toBe(true);
      expect(db.physicalUnits.has('UNIT-STD-102')).toBe(true);
      expect(db.physicalUnits.has('UNIT-VILLA-201')).toBe(true);
      expect(db.physicalUnits.has('UNIT-TS-301')).toBe(true);

      const parentSuite = db.physicalUnits.get('UNIT-PAR-100')!;
      expect(parentSuite.role).toBe('PARENT');
      expect(parentSuite.childUnitIds).toEqual(['UNIT-CH-100A', 'UNIT-CH-100B']);

      const childA = db.physicalUnits.get('UNIT-CH-100A')!;
      expect(childA.role).toBe('CHILD');
      expect(childA.parentUnitId).toBe('UNIT-PAR-100');

      // Reservations
      expect(db.reservations.has('RES-1001')).toBe(true);
      expect(db.reservations.has('RES-1002')).toBe(true);
      expect(db.reservations.has('RES-1003')).toBe(true);

      // Stays
      expect(db.stays.has('STAY-5001')).toBe(true);
      const seededStay = db.stays.get('STAY-5001')!;
      expect(seededStay.guestName).toBe('Ahmet Yilmaz');
      expect(seededStay.unitId).toBe('UNIT-STD-102');
      expect(seededStay.kbsStatus).toBe('DISPATCHED_EGM');
      expect(seededStay.keycardState).toBe('ACTIVE');

      // Queue Room Cards
      expect(db.queueRoomCards.has('QUEUE-01')).toBe(true);
      const queueCard = db.queueRoomCards.get('QUEUE-01')!;
      expect(queueCard.reservationId).toBe('RES-1002');
      expect(queueCard.unitId).toBe('UNIT-STD-101');
      expect(queueCard.keycardState).toBe('HELD_UNTIL_ROOM_READY');
      expect(queueCard.status).toBe('QUEUED');
    });

    it('seeds Department 05/06/16/17/18 RMS, B2B, Folios, City Ledger & Outbox', () => {
      expect(db.folioWindows.has('FOLIO-1001-W1')).toBe(true);
      expect(db.folioWindows.has('FOLIO-1001-W2')).toBe(true);

      const folioW1 = db.folioWindows.get('FOLIO-1001-W1')!;
      expect(folioW1.windowNo).toBe(1);
      expect(folioW1.status).toBe('OPEN');

      expect(db.cityLedgerInvoices.has('CL-INV-2026-01')).toBe(true);
      const clInvoice = db.cityLedgerInvoices.get('CL-INV-2026-01')!;
      expect(clInvoice.agencyCode).toBe('AGY-TUI');
      expect(clInvoice.proformaMatched).toBe(true);
      expect(clInvoice.logoGlAccountCode).toBe('601');

      expect(db.rateGridCells.size).toBeGreaterThan(0);
      expect(db.b2bContracts.has('B2B-TUI-2026')).toBe(true);
    });

    it('seeds Department 07/10/11/14 POS Checks, Course KDS, Wristbands & WMS FEFO Lots', () => {
      expect(db.posChecks.has('CHK-9001')).toBe(true);
      expect(db.posChecks.has('CHK-9002')).toBe(true);
      expect(db.kdsTickets.has('KDS-7001')).toBe(true);

      expect(db.wristbands.has('WB-MIFARE-01')).toBe(true);
      const wb = db.wristbands.get('WB-MIFARE-01')!;
      expect(wb.guestName).toBe('Ahmet Yilmaz');
      expect(wb.status).toBe('ACTIVE');

      expect(db.wmsStockLots.has('LOT-BEEF-01')).toBe(true);
      expect(db.wmsStockLots.has('LOT-SALMON-02')).toBe(true);
      expect(db.wmsStockLots.has('LOT-THERMAL-SALT-03')).toBe(true);

      expect(db.purchaseOrders.has('PO-2026-401')).toBe(true);
      const po = db.purchaseOrders.get('PO-2026-401')!;
      expect(po.threeWayMatchStatus).toBe('MATCHED');
    });

    it('seeds Department 08/09 Thermal Spa 5D, Aile Banyoları & FTR KDVK 13/l Clinic', () => {
      expect(db.spaAppointments.has('SPA-APT-301')).toBe(true);
      expect(db.aileBanyosuSuites.has('BATH-SUITE-01')).toBe(true);
      expect(db.aileBanyosuSuites.has('BATH-SUITE-02')).toBe(true);

      const ftrDossier = db.ftrDossiers.get('FTR-DOS-801')!;
      expect(ftrDossier.guestName).toBe('Hans Gruber');
      expect(ftrDossier.passportCountry).toBe('DEU');
      expect(ftrDossier.kdvk13lExemptApproved).toBe(true);
    });

    it('seeds Department 12/13/15/19/20/01 Operations, CMMS, Devremülk, HOA, Gate, HR & Governance', () => {
      expect(db.hkTaskBoard.has('UNIT-STD-101')).toBe(true);
      expect(db.cmmsWorkOrders.has('WO-501')).toBe(true);
      expect(db.devremulkContracts.has('DEV-CNT-2026-01')).toBe(true);
      expect(db.senetNotes.has('SNT-2026-001')).toBe(true);
      expect(db.senetNotes.has('SNT-2026-002')).toBe(true);
      expect(db.hoaAidatLedgers.has('HOA-2026-U301')).toBe(true);
      expect(db.securityGateLogs.length).toBeGreaterThan(0);
      expect(db.hrEmployees.has('EMP-101')).toBe(true);
      expect(db.makerCheckerProposals.has('MC-PROP-01')).toBe(true);
    });
  });

  // ===========================================================================
  // 2. Ripple 1: CRS Reservation & Lock-Off DAG Inventory Lock
  // ===========================================================================
  describe('2. Ripple 1: CRS Reservation & Lock-Off DAG Inventory Lock', () => {
    it('locks child unit and automatically propagates upward to lock parent unit', () => {
      const priorRevision = db.revisionCounter;

      const result = db.createReservationAndLockInventory({
        reservationId: 'RES-NEW-CH-100A',
        guestName: 'Selin Yildiz',
        categoryCode: 'STD_ROOM',
        unitId: 'UNIT-CH-100A',
        checkInDate: '2026-07-20',
        checkOutDate: '2026-07-23',
        nightlyRateTryString: '4100.00',
        vipTier: 'VIP_SILVER',
      });

      expect(db.revisionCounter).toBeGreaterThan(priorRevision);
      expect(result.reservation.reservationId).toBe('RES-NEW-CH-100A');
      expect(result.reservation.status).toBe('CONFIRMED');

      // The child unit is marked RESERVED
      const childUnit = db.physicalUnits.get('UNIT-CH-100A')!;
      expect(childUnit.foOccupancyStatus).toBe('RESERVED');
      expect(childUnit.assignedReservationId).toBe('RES-NEW-CH-100A');
      expect(childUnit.currentGuestName).toBe('Selin Yildiz');

      // Upward propagation: Parent unit is marked LOCKED_BY_CHILD
      const parentUnit = db.physicalUnits.get('UNIT-PAR-100')!;
      expect(parentUnit.foOccupancyStatus).toBe('LOCKED_BY_CHILD');

      // lockedUnitIds includes both child and parent
      expect(result.lockedUnitIds).toContain('UNIT-CH-100A');
      expect(result.lockedUnitIds).toContain('UNIT-PAR-100');

      // Inventory day locks exist for both
      expect(db.inventoryDayLocks.has('UNIT-CH-100A:2026-07-20')).toBe(true);
      expect(db.inventoryDayLocks.has('UNIT-PAR-100:2026-07-20')).toBe(true);
    });

    it('locks parent suite and automatically propagates downward to lock all child units', () => {
      const result = db.createReservationAndLockInventory({
        reservationId: 'RES-NEW-PAR-100',
        guestName: 'Royal Family Suite Booking',
        categoryCode: 'SUITE_PAR',
        unitId: 'UNIT-PAR-100',
        checkInDate: '2026-07-25',
        checkOutDate: '2026-07-28',
        nightlyRateTryString: '9500.00',
      });

      expect(result.reservation.status).toBe('CONFIRMED');

      // Parent is RESERVED
      const parentUnit = db.physicalUnits.get('UNIT-PAR-100')!;
      expect(parentUnit.foOccupancyStatus).toBe('RESERVED');

      // Downward propagation: Children are LOCKED_BY_PARENT
      const childA = db.physicalUnits.get('UNIT-CH-100A')!;
      const childB = db.physicalUnits.get('UNIT-CH-100B')!;
      expect(childA.foOccupancyStatus).toBe('LOCKED_BY_PARENT');
      expect(childB.foOccupancyStatus).toBe('LOCKED_BY_PARENT');

      expect(result.lockedUnitIds).toEqual(['UNIT-PAR-100', 'UNIT-CH-100A', 'UNIT-CH-100B']);
    });
  });

  // ===========================================================================
  // 3. Ripple 2: Express Check-In & KBS Statutory Dispatch
  // ===========================================================================
  describe('3. Ripple 2: Express Check-In & KBS Statutory Dispatch', () => {
    it('executes check-in for an inspected unit: activates stay, opens Folio W1, activates wristband & queues KBS outbox', () => {
      const result = db.executeCheckInRipple({
        reservationId: 'RES-1003',
        unitId: 'UNIT-VILLA-201',
        guestName: 'Mehmet Kaya',
        passportOrTckn: '23456789012',
        jurisdiction: 'EGM_POLIS',
        initialDepositTryString: '5000.00',
      });

      // Unit flipped to OCCUPIED
      expect(result.unit.foOccupancyStatus).toBe('OCCUPIED');
      expect(result.unit.currentGuestName).toBe('Mehmet Kaya');
      expect(result.unit.activeStayId).toBe(result.stay.stayId);

      // Stay active
      expect(result.stay.keycardState).toBe('ACTIVE');
      expect(result.stay.kbsStatus).toBe('DISPATCHED_EGM');
      expect(db.stays.has(result.stay.stayId)).toBe(true);

      // Folio Window 1 created with credit balance for deposit
      expect(result.folioWindow.windowNo).toBe(1);
      expect(result.folioWindow.status).toBe('OPEN');
      expect(result.folioWindow.lineItems.length).toBe(1);
      const balanceMoney = Money.from(result.folioWindow.balanceTryString, 'TRY');
      expect(balanceMoney.isNegative()).toBe(true); // -5000.00 credit

      // Wristband active
      expect(result.wristband.status).toBe('ACTIVE');
      expect(db.wristbands.has(result.wristband.wristbandUid)).toBe(true);

      // KBS outbox event queued
      expect(result.kbsOutboxEvent.channel).toBe('KBS_EGM');
      expect(result.kbsOutboxEvent.status).toBe('QUEUED');
      expect(result.kbsOutboxEvent.payloadSummary).toContain('GIRIS_BILDIRIMI');
    });

    it('queues room card and holds keycard if target room is DIRTY', () => {
      const result = db.executeCheckInRipple({
        reservationId: 'RES-1002',
        unitId: 'UNIT-STD-101', // seeded as DIRTY
        guestName: 'Fatma Demir',
        jurisdiction: 'JANDARMA',
      });

      expect(result.unit.foOccupancyStatus).toBe('OCCUPIED');
      expect(result.stay.keycardState).toBe('HELD_UNTIL_ROOM_READY');
      expect(result.stay.kbsStatus).toBe('DISPATCHED_JANDARMA');

      // A queue card was registered
      const queueCards = Array.from(db.queueRoomCards.values()).filter(
        (q) => q.unitId === 'UNIT-STD-101',
      );
      expect(queueCards.length).toBeGreaterThan(0);
      expect(queueCards.some((q) => q.keycardState === 'HELD_UNTIL_ROOM_READY')).toBe(true);
    });
  });

  // ===========================================================================
  // 4. Ripple 3: POS Check Settlement, KDS Fire & WMS FEFO Inventory Depletion
  // ===========================================================================
  describe('4. Ripple 3: POS Check Settlement, KDS Fire & WMS FEFO Inventory Depletion', () => {
    it('settles check, fires KDS ticket, depletes earliest expiring lot (FEFO), and posts to folio with exact Money math', () => {
      // Current earliest expiring available lot is Karadeniz Somonu (2026-07-17)
      const salmonLot = db.wmsStockLots.get('LOT-SALMON-02')!;
      expect(salmonLot.status).toBe('AVAILABLE');
      expect(salmonLot.expiryDate).toBe('2026-07-17');

      const folioW2 = db.folioWindows.get('FOLIO-1001-W2')!;
      const startBalance = Money.from(folioW2.balanceTryString, 'TRY');
      expect(startBalance.isZero()).toBe(true);

      const result = db.settlePosCheckRipple({
        checkId: 'CHK-9001',
        stayId: 'STAY-5001',
        wristbandUid: 'WB-MIFARE-01',
        grossTotalTryString: '450.00',
      });

      // Check status posted
      expect(result.check.status).toBe('POSTED_TO_FOLIO');

      // KDS ticket fired to station
      expect(result.kdsTicket.courseState).toBe('FIRED_TO_STATION');

      // Earliest FEFO lot depleted
      expect(result.depletedLotId).toBe('LOT-SALMON-02');
      expect(salmonLot.status).toBe('DEPLETED');

      // Folio Window 2 balance incremented by exact Money
      expect(result.updatedFolioWindow).toBeDefined();
      expect(result.updatedFolioWindow!.balanceTryString).toBe('450.00');

      // Line item recorded in Folio Window
      const postedLineItem = result.updatedFolioWindow!.lineItems.find((li) =>
        li.description.includes('CHK-9001'),
      );
      expect(postedLineItem).toBeDefined();
      expect(postedLineItem?.grossTryString).toBe('450.00');

      // Wristband balance updated
      expect(result.updatedWristband).toBeDefined();
      expect(result.updatedWristband!.balanceTryString).toBe('2950.00'); // 2500.00 + 450.00
    });
  });

  // ===========================================================================
  // 5. Ripple 4: Housekeeping Room Inspection & Keycard Auto-Activation
  // ===========================================================================
  describe('5. Ripple 4: Housekeeping Room Inspection & Keycard Auto-Activation', () => {
    it('flips room condition to INSPECTED, auto-activates waiting Queue Room card and dispatches Kale Kilit lock write-back', () => {
      // UNIT-STD-101 has QUEUE-01 waiting with HELD_UNTIL_ROOM_READY
      const queueCard = db.queueRoomCards.get('QUEUE-01')!;
      expect(queueCard.status).toBe('QUEUED');
      expect(queueCard.keycardState).toBe('HELD_UNTIL_ROOM_READY');

      const result = db.completeHkRoomInspectionRipple({
        unitId: 'UNIT-STD-101',
        attendantId: 'ATT-CHIEF-01',
        cleaningStage: 'INSPECTED',
      });

      // Unit is INSPECTED
      expect(result.unit.hkConditionStatus).toBe('INSPECTED');
      expect(result.hkTask.cleaningStage).toBe('INSPECTED');
      expect(result.hkTask.attendantId).toBe('ATT-CHIEF-01');

      // Queue card was automatically activated
      expect(result.autoActivatedQueueCard).toBeDefined();
      expect(result.autoActivatedQueueCard?.status).toBe('ACTIVATED');
      expect(result.autoActivatedQueueCard?.keycardState).toBe('ACTIVE');

      // Kale Kilit outbox event was appended
      expect(result.kaleLockOutboxEvent).toBeDefined();
      expect(result.kaleLockOutboxEvent?.channel).toBe('KALE_KILIT_LOCK');
      expect(result.kaleLockOutboxEvent?.payloadSummary).toContain('kale_sector_write_back');
    });

    it('updates cleaning stage to CLEAN without auto-activating keycard until INSPECTED', () => {
      const result = db.completeHkRoomInspectionRipple({
        unitId: 'UNIT-STD-101',
        attendantId: 'ATT-CHIEF-01',
        cleaningStage: 'CLEAN',
      });

      expect(result.unit.hkConditionStatus).toBe('CLEAN');
      expect(result.autoActivatedQueueCard).toBeUndefined();
      expect(result.kaleLockOutboxEvent).toBeUndefined();
    });
  });

  // ===========================================================================
  // 6. Ripple 5: Night Audit Pipeline, 8-Step Tax Waterfall & Logo GL Outbox
  // ===========================================================================
  describe('6. Ripple 5: Night Audit Pipeline, 8-Step Tax Waterfall & Logo GL Outbox', () => {
    it('posts nightly accommodation waterfall to active folios, advances business date, and queues Logo GL voucher', () => {
      const initialBusinessDate = db.businessDate;
      expect(initialBusinessDate).toBe('2026-07-15');

      const result = db.runNightAuditRipple({
        actorId: 'NIGHT-AUDITOR-01',
      });

      expect(result.previousBusinessDate).toBe('2026-07-15');
      expect(result.newBusinessDate).toBe('2026-07-16');
      expect(db.businessDate).toBe('2026-07-16');

      expect(result.staysPostedCount).toBeGreaterThan(0);
      const postedRevenueMoney = Money.from(result.totalRoomRevenuePostedTryString, 'TRY');
      expect(postedRevenueMoney.isPositive()).toBe(true);

      // Audit run record stored
      expect(db.nightAuditRuns.length).toBe(1);
      expect(result.auditRun.status).toBe('COMPLETED');
      expect(result.auditRun.businessDateBefore).toBe('2026-07-15');
      expect(result.auditRun.businessDateAfter).toBe('2026-07-16');

      // Logo REST GL outbox event emitted
      expect(result.logoGlOutboxEvent.channel).toBe('LOGO_REST_GL');
      expect(result.logoGlOutboxEvent.status).toBe('QUEUED');
      expect(result.logoGlOutboxEvent.payloadSummary).toContain('End-of-day Logo GL Voucher');

      // In-house folio has received the room line item with waterfall details
      const stay5001 = db.stays.get('STAY-5001')!;
      const folioW1 = db.folioWindows.get(stay5001.folioId)!;
      const roomChargeItem = folioW1.lineItems.find((li) => li.departmentCode === 'ROOM_REVENUE');
      expect(roomChargeItem).toBeDefined();
      expect(roomChargeItem?.postingDate).toBe('2026-07-15');
      expect(roomChargeItem?.kdvTryString).toBeDefined();
      expect(roomChargeItem?.kvTryString).toBeDefined();
    });
  });

  // ===========================================================================
  // 7. Department Snapshot Summary & Multi-Tenant Registry Isolation
  // ===========================================================================
  describe('7. Department Snapshot Summary & Multi-Tenant Registry Isolation', () => {
    it('produces a comprehensive live snapshot summary across all department categories', () => {
      const summary = db.getDepartmentSnapshotSummary();

      expect(summary.tenantId).toBe('TENANT-TEST-RESORT');
      expect(summary.businessDate).toBe('2026-07-15');
      expect(summary.revisionCounter).toBeGreaterThanOrEqual(1);

      // Rooms
      expect(summary.departments.rooms.physicalUnitsCount).toBe(7);
      expect(summary.departments.rooms.reservationsCount).toBe(3);
      expect(summary.departments.rooms.staysCount).toBe(1);
      expect(summary.departments.rooms.queueRoomCardsCount).toBe(1);

      // Finance
      expect(summary.departments.finance.folioWindowsCount).toBe(2);
      expect(summary.departments.finance.cityLedgerInvoicesCount).toBe(1);
      expect(summary.departments.finance.rateGridCellsCount).toBeGreaterThan(0);

      // F&B & Supply
      expect(summary.departments.fnbAndSupply.posChecksCount).toBe(2);
      expect(summary.departments.fnbAndSupply.kdsTicketsCount).toBe(1);
      expect(summary.departments.fnbAndSupply.wmsStockLotsCount).toBe(3);

      // Thermal Spa
      expect(summary.departments.thermalSpaAndClinic.spaAppointmentsCount).toBe(1);
      expect(summary.departments.thermalSpaAndClinic.aileBanyosuSuitesCount).toBe(2);
      expect(summary.departments.thermalSpaAndClinic.ftrDossiersCount).toBe(1);

      // Operations & Governance
      expect(summary.departments.operationsAndGovernance.hkTasksCount).toBe(3);
      expect(summary.departments.operationsAndGovernance.cmmsWorkOrdersCount).toBe(1);
      expect(summary.departments.operationsAndGovernance.devremulkContractsCount).toBe(1);
      expect(summary.departments.operationsAndGovernance.senetNotesCount).toBe(2);
      expect(summary.departments.operationsAndGovernance.hoaAidatLedgersCount).toBe(1);
      expect(summary.departments.operationsAndGovernance.hrEmployeesCount).toBe(2);
      expect(summary.departments.operationsAndGovernance.makerCheckerProposalsCount).toBe(1);
    });

    it('isolates different tenants into independent stateful databases', () => {
      const tenantAlpha = getDefaultStatefulResortDb('TENANT-ALPHA');
      const tenantBeta = getDefaultStatefulResortDb('TENANT-BETA');

      expect(tenantAlpha).not.toBe(tenantBeta);
      expect(tenantAlpha.tenantId).toBe('TENANT-ALPHA');
      expect(tenantBeta.tenantId).toBe('TENANT-BETA');

      // Mutating tenantAlpha does not affect tenantBeta
      tenantAlpha.createReservationAndLockInventory({
        reservationId: 'RES-ALPHA-ONLY',
        guestName: 'Alpha Guest',
        categoryCode: 'STD_ROOM',
        checkInDate: '2026-07-20',
        checkOutDate: '2026-07-22',
      });

      expect(tenantAlpha.reservations.has('RES-ALPHA-ONLY')).toBe(true);
      expect(tenantBeta.reservations.has('RES-ALPHA-ONLY')).toBe(false);
    });

    it('clears all instances when resetStatefulResortDatabases is called', () => {
      const initialDb = getDefaultStatefulResortDb('TENANT-RESET-ME');
      initialDb.createReservationAndLockInventory({
        reservationId: 'RES-BEFORE-RESET',
        guestName: 'Transient Guest',
        categoryCode: 'STD_ROOM',
        checkInDate: '2026-07-20',
        checkOutDate: '2026-07-22',
      });

      resetStatefulResortDatabases();

      const freshDb = getDefaultStatefulResortDb('TENANT-RESET-ME');
      expect(freshDb).not.toBe(initialDb);
      expect(freshDb.reservations.has('RES-BEFORE-RESET')).toBe(false);
    });
  });
});
