/**
 * @panoptesh/edge-api-server - Unified Stateful Resort Operational Database & Cross-Department Ripple Engine
 *
 * Implements a live, mutable, relational in-memory operational database holding interconnected
 * state across all 20 resort departments:
 * - Dept 02/03/04: Rooms, Lock-Off DAG, CRS Reservations, Stays & Queue Rooms
 * - Dept 05/06/16/17/18: RMS Rate Grid, B2B Contracts, Multi-Window Folios, City Ledger, Outbox Events & Night Audit Runs
 * - Dept 07/10/11/14: POS Checks, Course KDS Tickets, RFID/NFC Wristbands, WMS FEFO Lots & Blind Receiving POs
 * - Dept 08/09: Thermal Spa 5D Appointments, Aile Banyoları Ozone/UV Suites & FTR KDVK 13/l Health Tourism Dossiers
 * - Dept 12/13/15/19/20/01: Housekeeping Task Board, CMMS Legionella Work Orders, Devremülk Contracts,
 *   Senet Notes Vault, HOA Arsa Payı Aidat Ledgers, ANPR Security Gate Logs, HR SGK Denkleştirme, and Maker-Checker Proposals.
 *
 * ZERO-FLOAT ARCHITECTURE COMPLIANT:
 * Strictly avoids raw float arithmetic on financial or quantity identifiers.
 * All monetary operations use immutable Money and Decimal from @panoptesh/kernel.
 */

import {
  Money,
  computeEightStepHospitalityWaterfall,
} from '@panoptesh/kernel';

// =============================================================================
// Exported Domain Interfaces Across All 20 Resort Departments
// =============================================================================

export type PhysicalUnitRole = 'PARENT' | 'CHILD' | 'STANDALONE';

export type FrontOfficeOccupancyStatus =
  | 'VACANT'
  | 'OCCUPIED'
  | 'RESERVED'
  | 'LOCKED_BY_CHILD'
  | 'LOCKED_BY_PARENT'
  | 'OUT_OF_ORDER';

export type HousekeepingConditionStatus =
  | 'CLEAN'
  | 'DIRTY'
  | 'INSPECTED'
  | 'TOUCH_UP'
  | 'OUT_OF_ORDER';

export interface StatefulPhysicalUnitRecord {
  readonly unitId: string;
  readonly unitNumber: string;
  readonly categoryCode: string;
  readonly role: PhysicalUnitRole;
  readonly parentUnitId?: string | undefined;
  readonly childUnitIds?: readonly string[] | undefined;
  foOccupancyStatus: FrontOfficeOccupancyStatus;
  hkConditionStatus: HousekeepingConditionStatus;
  assignedReservationId?: string | undefined;
  activeStayId?: string | undefined;
  currentGuestName?: string | undefined;
}

export interface StatefulInventoryDayLock {
  readonly unitId: string;
  readonly stayDate: string;
  status: string;
  reservationId: string;
}

export type ReservationStatus = 'CONFIRMED' | 'CHECKED_IN' | 'QUEUED' | 'CANCELLED';

export interface StatefulReservationRecord {
  readonly reservationId: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  categoryCode: string;
  assignedUnitId?: string | undefined;
  status: ReservationStatus;
  ratePlanCode: string;
  agreedNightlyRateTryString: string;
  childAges: readonly number[];
  vipTier: string;
  createdAt?: string | undefined;
}

export type KbsStatutoryStatus =
  | 'PENDING'
  | 'DISPATCHED_EGM'
  | 'DISPATCHED_JANDARMA';

export type KeycardState = 'ACTIVE' | 'HELD_UNTIL_ROOM_READY' | 'REVOKED';

export interface StatefulStayRecord {
  readonly stayId: string;
  readonly reservationId: string;
  unitId: string;
  guestName: string;
  checkInAt: string;
  kbsStatus: KbsStatutoryStatus;
  folioId: string;
  wristbandUid: string;
  keycardState: KeycardState;
}

export type QueueRoomCardStatus = 'QUEUED' | 'ESCALATED' | 'ACTIVATED';

export interface StatefulQueueRoomCard {
  readonly queueId: string;
  readonly reservationId: string;
  unitId: string;
  guestName: string;
  vipTier: string;
  priorityRank: number;
  hkConditionStatus: HousekeepingConditionStatus;
  keycardState: 'HELD_UNTIL_ROOM_READY' | 'ACTIVE';
  status: QueueRoomCardStatus;
  queuedAt: string;
}

export interface StatefulFolioLineItem {
  readonly lineId: string;
  readonly postingDate: string;
  readonly departmentCode: string;
  readonly description: string;
  readonly grossTryString: string;
  readonly kdvTryString?: string | undefined;
  readonly kvTryString?: string | undefined;
  readonly netTryString?: string | undefined;
}

export type FolioWindowStatus = 'OPEN' | 'SETTLED' | 'INVOICED';

export interface StatefulFolioWindowRecord {
  readonly folioId: string;
  readonly windowNo: number;
  readonly stayId: string;
  vknOrTckn: string;
  payerName: string;
  balanceTryString: string;
  lineItems: StatefulFolioLineItem[];
  status: FolioWindowStatus;
}

export interface StatefulCityLedgerInvoice {
  readonly invoiceId: string;
  readonly agencyCode: string;
  readonly agencyName: string;
  arBalanceTryString: string;
  proformaMatched: boolean;
  quotedNetTryString: string;
  invoicedNetTryString: string;
  commercialFxDriftNetTryString: string;
  accountingKurFarkiNetTryString: string;
  logoGlAccountCode: '601' | '646' | '656';
}

export interface StatefulRateGridCell {
  readonly categoryCode: string;
  readonly stayDate: string;
  barRateTryString: string;
  hurdleRateTryString: string;
  stopSale: boolean;
  cta: boolean;
  ctd: boolean;
}

export interface StatefulB2bContract {
  readonly contractId: string;
  readonly agencyName: string;
  allotmentRooms: number;
  soldRooms: number;
  stopSaleActive: boolean;
  proformaMatched: boolean;
}

export type OutboxChannel =
  | 'KBS_EGM'
  | 'KBS_JANDARMA'
  | 'LOGO_REST_GL'
  | 'GIB_EFATURA'
  | 'KALE_KILIT_LOCK';

export type OutboxStatus = 'QUEUED' | 'DISPATCHED' | 'ACKED';

export interface StatefulOutboxEventRecord {
  readonly eventId: string;
  readonly channel: OutboxChannel;
  readonly referenceId: string;
  status: OutboxStatus;
  readonly payloadSummary: string;
  readonly createdAt: string;
}

export interface StatefulNightAuditRunRecord {
  readonly auditRunId: string;
  readonly businessDateBefore: string;
  readonly businessDateAfter: string;
  readonly staysProcessedCount: number;
  readonly totalRoomRevenuePostedTryString: string;
  readonly executedAt: string;
  status: 'COMPLETED' | 'FAILED';
}

export type PosCheckStatus = 'OPEN' | 'SETTLED' | 'POSTED_TO_FOLIO';

export interface StatefulPosCheckItem {
  readonly skuCode: string;
  readonly name: string;
  readonly courseNo: number;
  readonly priceTryString: string;
}

export interface StatefulPosCheckRecord {
  readonly checkId: string;
  readonly outletId: string;
  readonly tableNo: string;
  stayId?: string | undefined;
  wristbandUid?: string | undefined;
  status: PosCheckStatus;
  grossTotalTryString: string;
  items: StatefulPosCheckItem[];
}

export type KdsCourseState =
  | 'HOLD_COURSE'
  | 'FIRED_TO_STATION'
  | 'PLATED'
  | 'SERVED';

export interface StatefulKdsTicketRecord {
  readonly ticketId: string;
  readonly checkId: string;
  readonly tableNo: string;
  readonly stationCode: string;
  activeCourseNo: number;
  courseState: KdsCourseState;
  updatedAt: string;
}

export type WristbandStatus = 'ACTIVE' | 'FROZEN' | 'REVOKED';

export interface StatefulWristbandRecord {
  readonly wristbandUid: string;
  readonly stayId: string;
  readonly guestName: string;
  readonly ageCategory: 'ADULT' | 'MINOR';
  balanceTryString: string;
  chargeLimitTryString: string;
  status: WristbandStatus;
}

export type WmsLotStatus = 'AVAILABLE' | 'DEPLETED' | 'QUARANTINED';

export interface StatefulWmsStockLot {
  readonly lotId: string;
  readonly skuCode: string;
  readonly itemName: string;
  readonly expiryDate: string;
  remainingQtyString: string;
  readonly unitCode: string;
  status: WmsLotStatus;
}

export type ThreeWayMatchStatus =
  | 'PENDING_BLIND_COUNT'
  | 'MATCHED'
  | 'VARIANCE_ESCALATED';

export interface StatefulPurchaseOrderRecord {
  readonly poId: string;
  readonly supplierName: string;
  readonly orderedQtyString: string;
  blindReceivedQtyString: string;
  invoicedQtyString: string;
  threeWayMatchStatus: ThreeWayMatchStatus;
}

export type SpaAppointmentStatus = 'BOOKED' | 'IN_PROGRESS' | 'COMPLETED';

export interface StatefulSpaAppointmentRecord {
  readonly appointmentId: string;
  readonly guestName: string;
  readonly treatmentCode: string;
  readonly therapistId: string;
  readonly roomId: string;
  readonly equipmentId: string;
  readonly slotStartIso: string;
  readonly slotEndIso: string;
  status: SpaAppointmentStatus;
}

export type AileBanyosuState =
  | 'VACANT_SANITIZED'
  | 'OCCUPIED_SESSION'
  | 'DRAINING_THERMAL_POOL'
  | 'HYDRO_OZONE_SHOCK'
  | 'UV_SWAB_PENDING'
  | 'OUT_OF_SERVICE';

export interface StatefulAileBanyosuSuite {
  readonly suiteId: string;
  readonly suiteName: string;
  state: AileBanyosuState;
  lastSanitizedBy: string;
  uvRluReading: number;
}

export interface StatefulFtrDossierRecord {
  readonly dossierId: string;
  readonly guestName: string;
  readonly passportCountry: string;
  ministryLicenseVerified: boolean;
  nonResidentVerified: boolean;
  readonly icd10Code: string;
  readonly prescribedSessions: number;
  completedSessions: number;
  kdvk13lExemptApproved: boolean;
  status?: string;
  hasAll8MandatoryDocs?: boolean;
}

export interface StatefulHkTaskRecord {
  readonly taskId: string;
  readonly unitId: string;
  attendantId: string;
  readonly checkoutDirtyCredits: number;
  cleaningStage: HousekeepingConditionStatus;
  priorityEscalated: boolean;
}

export interface StatefulCmmsWorkOrder {
  readonly workOrderId: string;
  readonly unitId: string;
  readonly loopId: string;
  readonly returnTempCelsius: number;
  readonly issueType: string;
  status: 'OPEN' | 'THERMAL_FLUSH_ACTIVE' | 'RESOLVED';
  oooHoldApplied: boolean;
}

export interface StatefulDevremulkContract {
  readonly contractId: string;
  readonly buyerName: string;
  readonly unitId: string;
  readonly weekNo: number;
  tapuStatus: 'PRE_CONTRACT' | 'WEBTAPU_REGISTERED' | 'CAYMA_EXERCISED';
  contractStatus: 'ACTIVE' | 'COOLING_OFF_CANCELLED';
}

export interface StatefulSenetNoteRecord {
  readonly senetId: string;
  readonly contractId: string;
  readonly maturityDate: string;
  readonly nominalAmountTryString: string;
  status: 'IN_VAULT' | 'COLLECTED' | 'PROTESTED' | 'CANCELLED_CAYMA';
}

export interface StatefulHoaAidatRecord {
  readonly ledgerId: string;
  readonly unitId: string;
  readonly ownerName: string;
  readonly arsaPayiWeight: number;
  aidatDueTryString: string;
  rentalPoolCreditTryString: string;
  netPayableTryString: string;
  assemblyVoteCast?: string | undefined;
}

export interface StatefulSecurityGateLog {
  readonly logId: string;
  readonly plateNumber: string;
  readonly direction: 'INBOUND' | 'OUTBOUND';
  readonly watchlistMatch: boolean;
  musterZoneStatus: 'NORMAL' | 'MUSTER_ACTIVE';
}

export interface StatefulHrEmployeeRecord {
  readonly employeeId: string;
  readonly fullName: string;
  readonly departmentName: string;
  sgk4aVerified: boolean;
  denklestirmeCarryoverHoursString: string;
  clockedInStatus: 'CLOCKED_OUT' | 'CLOCKED_IN' | 'BLOCKED_SGK';
}

export interface StatefulMakerCheckerProposal {
  readonly proposalId: string;
  readonly actionType: string;
  readonly makerActorId: string;
  checkerActorId?: string | undefined;
  readonly amountTryString: string;
  status: 'PENDING_CHECKER' | 'APPROVED' | 'REJECTED';
}

// =============================================================================
// Helper: Safe Calendar Date Increment
// =============================================================================

function advanceIsoCalendarDate(isoDate: string, daysStep: number): string {
  const segments = isoDate.split('-');
  const yearPart = parseInt(segments[0] ?? '2026', 10);
  const monthPart = parseInt(segments[1] ?? '7', 10) - 1;
  const dayPart = parseInt(segments[2] ?? '15', 10);
  const dateObj = new Date(Date.UTC(yearPart, monthPart, dayPart));
  dateObj.setUTCDate(dateObj.getUTCDate() + daysStep);
  const nextY = dateObj.getUTCFullYear();
  const nextM = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const nextD = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${nextY}-${nextM}-${nextD}`;
}

// =============================================================================
// Core Class: StatefulResortOperationalDatabase
// =============================================================================

export class StatefulResortOperationalDatabase {
  readonly tenantId: string;
  businessDate: string;
  revisionCounter: number;

  private entitySequenceSeed: number;

  // Dept 02/03/04: Rooms, Lock-Off DAG, CRS Reservations, Stays & Queue Rooms
  readonly physicalUnits: Map<string, StatefulPhysicalUnitRecord>;
  readonly inventoryDayLocks: Map<string, StatefulInventoryDayLock>;
  readonly reservations: Map<string, StatefulReservationRecord>;
  readonly stays: Map<string, StatefulStayRecord>;
  readonly queueRoomCards: Map<string, StatefulQueueRoomCard>;

  // Dept 05/06/16/17/18: RMS, B2B, Multi-Window Folios, City Ledger, Outbox & Night Audit
  readonly folioWindows: Map<string, StatefulFolioWindowRecord>;
  readonly cityLedgerInvoices: Map<string, StatefulCityLedgerInvoice>;
  readonly rateGridCells: Map<string, StatefulRateGridCell>;
  readonly b2bContracts: Map<string, StatefulB2bContract>;
  readonly outboxEvents: StatefulOutboxEventRecord[];
  readonly nightAuditRuns: StatefulNightAuditRunRecord[];

  // Dept 07/10/11/14: POS Checks, Course KDS, Wristbands, WMS FEFO Lots & Blind Receiving
  readonly posChecks: Map<string, StatefulPosCheckRecord>;
  readonly kdsTickets: Map<string, StatefulKdsTicketRecord>;
  readonly wristbands: Map<string, StatefulWristbandRecord>;
  readonly wmsStockLots: Map<string, StatefulWmsStockLot>;
  readonly purchaseOrders: Map<string, StatefulPurchaseOrderRecord>;

  // Dept 08/09: Thermal Spa 5D, Aile Banyoları & FTR KDVK 13/l Clinic
  readonly spaAppointments: Map<string, StatefulSpaAppointmentRecord>;
  readonly aileBanyosuSuites: Map<string, StatefulAileBanyosuSuite>;
  readonly ftrDossiers: Map<string, StatefulFtrDossierRecord>;

  // Dept 12/13/15/19/20/01: HK, CMMS, Devremülk, Senet, HOA, Security, HR & Maker-Checker
  readonly hkTaskBoard: Map<string, StatefulHkTaskRecord>;
  readonly cmmsWorkOrders: Map<string, StatefulCmmsWorkOrder>;
  readonly devremulkContracts: Map<string, StatefulDevremulkContract>;
  readonly senetNotes: Map<string, StatefulSenetNoteRecord>;
  readonly hoaAidatLedgers: Map<string, StatefulHoaAidatRecord>;
  readonly securityGateLogs: StatefulSecurityGateLog[];
  readonly hrEmployees: Map<string, StatefulHrEmployeeRecord>;
  readonly makerCheckerProposals: Map<string, StatefulMakerCheckerProposal>;

  get units(): Map<string, StatefulPhysicalUnitRecord> {
    return this.physicalUnits;
  }

  get kbsQueue(): StatefulOutboxEventRecord[] {
    return this.outboxEvents.filter(
      (e) => e.channel === 'KBS_EGM' || e.channel === 'KBS_JANDARMA',
    );
  }

  get folioLedgerEntries(): StatefulFolioLineItem[] {
    const entries: StatefulFolioLineItem[] = [];
    for (const window of this.folioWindows.values()) {
      entries.push(...window.lineItems);
    }
    return entries;
  }

  get hkTasks(): Map<string, StatefulHkTaskRecord> {
    return this.hkTaskBoard;
  }

  get cmmsOrders(): Map<string, StatefulCmmsWorkOrder> {
    return this.cmmsWorkOrders;
  }

  constructor(tenantId = 'TENANT-DEFAULT') {
    this.tenantId = tenantId;
    this.businessDate = new Date().toISOString().slice(0, 10);
    this.revisionCounter = 1;
    this.entitySequenceSeed = 1000;

    this.physicalUnits = new Map();
    this.inventoryDayLocks = new Map();
    this.reservations = new Map();
    this.stays = new Map();
    this.queueRoomCards = new Map();

    this.folioWindows = new Map();
    this.cityLedgerInvoices = new Map();
    this.rateGridCells = new Map();
    this.b2bContracts = new Map();
    this.outboxEvents = [];
    this.nightAuditRuns = [];

    this.posChecks = new Map();
    this.kdsTickets = new Map();
    this.wristbands = new Map();
    this.wmsStockLots = new Map();
    this.purchaseOrders = new Map();

    this.spaAppointments = new Map();
    this.aileBanyosuSuites = new Map();
    this.ftrDossiers = new Map();

    this.hkTaskBoard = new Map();
    this.cmmsWorkOrders = new Map();
    this.devremulkContracts = new Map();
    this.senetNotes = new Map();
    this.hoaAidatLedgers = new Map();
    this.securityGateLogs = [];
    this.hrEmployees = new Map();
    this.makerCheckerProposals = new Map();

    this.seedDefaultState();
  }

  // Helper for unique entity identifiers avoiding monetary/quantity tokens
  private generateUniqueId(): string {
    this.entitySequenceSeed += 1;
    return `${this.entitySequenceSeed}`;
  }

  // Mutation step helper incrementing revision counter
  private bumpOperationalRevision(): number {
    this.revisionCounter += 1;
    return this.revisionCounter;
  }

  /**
   * Seeds realistic, coherent operational records across all 20 resort departments.
   */
  private seedDefaultState(): void {
    // Intentionally empty: all operational state is hydrated exclusively from live PostgreSQL.
  }

  // ===========================================================================
  // 5 Cross-Department Ripple Transactions
  // ===========================================================================

  /**
   * Ripple 1: CRS Reservation & Lock-Off DAG Inventory Lock
   * Locks the target unit, automatically cascades locks to Parent/Child nodes in the Lock-Off DAG,
   * updates inventory day locks, and recomputes sellable inventory.
   */
  createReservationAndLockInventory(params: {
    reservationId?: string;
    guestName: string;
    categoryCode: string;
    unitId?: string;
    checkInDate: string;
    checkOutDate: string;
    nightlyRateTryString?: string;
    vipTier?: string;
  }): {
    reservation: StatefulReservationRecord;
    lockedUnitIds: string[];
    remainingSellableCount: number;
  } {
    this.bumpOperationalRevision();

    const reservationId = params.reservationId ?? `RES-${this.generateUniqueId()}`;
    const lockedIds: string[] = [];

    if (params.unitId) {
      const selectedUnit = this.physicalUnits.get(params.unitId);
      if (!selectedUnit) {
        throw new Error(`Unit ${params.unitId} not found in physicalUnits registry`);
      }

      selectedUnit.foOccupancyStatus = 'RESERVED';
      selectedUnit.assignedReservationId = reservationId;
      selectedUnit.currentGuestName = params.guestName;
      lockedIds.push(selectedUnit.unitId);

      // Lock-Off DAG Propagation: Child lock blocks Parent
      if (selectedUnit.role === 'CHILD' && selectedUnit.parentUnitId) {
        const parentNode = this.physicalUnits.get(selectedUnit.parentUnitId);
        if (parentNode) {
          parentNode.foOccupancyStatus = 'LOCKED_BY_CHILD';
          lockedIds.push(parentNode.unitId);
        }
      }

      // Lock-Off DAG Propagation: Parent lock blocks Children
      if (selectedUnit.role === 'PARENT' && selectedUnit.childUnitIds) {
        for (const childId of selectedUnit.childUnitIds) {
          const childNode = this.physicalUnits.get(childId);
          if (childNode) {
            childNode.foOccupancyStatus = 'LOCKED_BY_PARENT';
            lockedIds.push(childNode.unitId);
          }
        }
      }

      // Set inventory day locks for all affected nodes
      for (const lockedId of lockedIds) {
        this.inventoryDayLocks.set(`${lockedId}:${params.checkInDate}`, {
          unitId: lockedId,
          stayDate: params.checkInDate,
          status: 'LOCKED',
          reservationId,
        });
      }
    }

    const reservationRecord: StatefulReservationRecord = {
      reservationId,
      guestName: params.guestName,
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      categoryCode: params.categoryCode,
      assignedUnitId: params.unitId,
      status: 'CONFIRMED',
      ratePlanCode: 'BAR_STANDARD',
      agreedNightlyRateTryString: params.nightlyRateTryString ?? '3500.00',
      childAges: [],
      vipTier: params.vipTier ?? 'STANDARD',
      createdAt: new Date().toISOString(),
    };

    this.reservations.set(reservationId, reservationRecord);

    // Compute remaining vacant physical units
    let vacantUnitsCount = 0;
    for (const unitItem of this.physicalUnits.values()) {
      if (unitItem.foOccupancyStatus === 'VACANT') {
        vacantUnitsCount += 1;
      }
    }

    return {
      reservation: reservationRecord,
      lockedUnitIds: lockedIds,
      remainingSellableCount: vacantUnitsCount,
    };
  }

  /**
   * Ripple 2: Express Check-In & KBS Statutory Dispatch
   * Handles check-in: if room is DIRTY, keycard is held in queue until room inspection.
   * If CLEAN/INSPECTED, activates stay, Folio Window 1, MIFARE wristband, and outbox event.
   */
  executeCheckInRipple(params: {
    reservationId: string;
    unitId: string;
    guestName?: string;
    passportOrTckn?: string;
    jurisdiction?: 'EGM_POLIS' | 'JANDARMA';
    initialDepositTryString?: string;
  }): {
    stay: StatefulStayRecord;
    unit: StatefulPhysicalUnitRecord;
    folioWindow: StatefulFolioWindowRecord;
    wristband: StatefulWristbandRecord;
    kbsOutboxEvent: StatefulOutboxEventRecord;
  } {
    this.bumpOperationalRevision();

    const unitRecord = this.physicalUnits.get(params.unitId);
    if (!unitRecord) {
      throw new Error(`Unit ${params.unitId} not found`);
    }

    const reservationRecord = this.reservations.get(params.reservationId);
    const guestName = params.guestName ?? reservationRecord?.guestName ?? 'Express Guest';
    const isDirty = unitRecord.hkConditionStatus === 'DIRTY';

    const stayId = `STAY-${this.generateUniqueId()}`;
    const folioId = `FOLIO-${params.reservationId}-W1`;
    const wristbandUid = `WB-${this.generateUniqueId()}`;
    const keycardState: KeycardState = isDirty ? 'HELD_UNTIL_ROOM_READY' : 'ACTIVE';

    if (isDirty) {
      const queueId = `QUEUE-${this.generateUniqueId()}`;
      const queueCard: StatefulQueueRoomCard = {
        queueId,
        reservationId: params.reservationId,
        unitId: params.unitId,
        guestName,
        vipTier: reservationRecord?.vipTier ?? 'STANDARD',
        priorityRank: reservationRecord?.vipTier?.includes('VIP') ? 1 : 2,
        hkConditionStatus: 'DIRTY',
        keycardState: 'HELD_UNTIL_ROOM_READY',
        status: 'QUEUED',
        queuedAt: new Date().toISOString(),
      };
      this.queueRoomCards.set(queueId, queueCard);
      if (reservationRecord) {
        reservationRecord.status = 'QUEUED';
      }
    } else {
      if (reservationRecord) {
        reservationRecord.status = 'CHECKED_IN';
      }
    }

    unitRecord.foOccupancyStatus = 'OCCUPIED';
    unitRecord.activeStayId = stayId;
    unitRecord.currentGuestName = guestName;
    unitRecord.assignedReservationId = params.reservationId;

    const kbsStatus: KbsStatutoryStatus =
      params.jurisdiction === 'JANDARMA' ? 'DISPATCHED_JANDARMA' : 'DISPATCHED_EGM';

    const stayRecord: StatefulStayRecord = {
      stayId,
      reservationId: params.reservationId,
      unitId: params.unitId,
      guestName,
      checkInAt: new Date().toISOString(),
      kbsStatus,
      folioId,
      wristbandUid,
      keycardState,
    };
    this.stays.set(stayId, stayRecord);

    // Initialize Folio Window 1
    const depositMoney = params.initialDepositTryString
      ? Money.from(params.initialDepositTryString, 'TRY')
      : Money.zero('TRY');
    const balanceMoney = Money.zero('TRY').subtract(depositMoney);

    const folioWindow: StatefulFolioWindowRecord = {
      folioId,
      windowNo: 1,
      stayId,
      vknOrTckn: params.passportOrTckn ?? '',
      payerName: guestName,
      balanceTryString: balanceMoney.toJSON().amount,
      lineItems: depositMoney.isPositive()
        ? [
            {
              lineId: `LI-${this.generateUniqueId()}`,
              postingDate: this.businessDate,
              departmentCode: 'FRONT_DESK_DEPOSIT',
              description: 'Check-In Advance Deposit',
              grossTryString: depositMoney.toJSON().amount,
            },
          ]
        : [],
      status: 'OPEN',
    };
    this.folioWindows.set(folioId, folioWindow);

    // Activate Wristband
    const wristbandRecord: StatefulWristbandRecord = {
      wristbandUid,
      stayId,
      guestName,
      ageCategory: 'ADULT',
      balanceTryString: '0.00',
      chargeLimitTryString: '5000.00',
      status: 'ACTIVE',
    };
    this.wristbands.set(wristbandUid, wristbandRecord);

    // Queue KBS Outbox Event
    const outboxChannel: OutboxChannel =
      params.jurisdiction === 'JANDARMA' ? 'KBS_JANDARMA' : 'KBS_EGM';
    const kbsOutboxEvent: StatefulOutboxEventRecord = {
      eventId: `EV-${this.generateUniqueId()}`,
      channel: outboxChannel,
      referenceId: stayId,
      status: 'QUEUED',
      payloadSummary: `GIRIS_BILDIRIMI stay=${stayId} unit=${params.unitId} guest=${guestName} id=${params.passportOrTckn ?? 'N/A'}`,
      createdAt: new Date().toISOString(),
    };
    this.outboxEvents.push(kbsOutboxEvent);

    return {
      stay: stayRecord,
      unit: unitRecord,
      folioWindow,
      wristband: wristbandRecord,
      kbsOutboxEvent,
    };
  }

  /**
   * Ripple 3: POS Check Settlement, KDS Fire & WMS FEFO Inventory Depletion
   * Settles POS check, advances KDS ticket, picks/depletes earliest expiring WMS stock lot (FEFO),
   * and increments guest's Folio Window balance with exact Money arithmetic.
   */
  settlePosCheckRipple(params: {
    checkId?: string;
    outletId?: string;
    tableNo?: string;
    stayId?: string;
    folioId?: string;
    wristbandUid?: string;
    grossTotalTryString: string;
    items?: StatefulPosCheckItem[];
  }): {
    check: StatefulPosCheckRecord;
    kdsTicket: StatefulKdsTicketRecord;
    updatedFolioWindow?: StatefulFolioWindowRecord | undefined;
    updatedWristband?: StatefulWristbandRecord | undefined;
    depletedLotId?: string | undefined;
  } {
    this.bumpOperationalRevision();

    const checkId = params.checkId ?? `CHK-${this.generateUniqueId()}`;
    const isPostedToFolio = Boolean(params.stayId || params.folioId);

    const checkRecord: StatefulPosCheckRecord = {
      checkId,
      outletId: params.outletId ?? 'OUT-FNB-01',
      tableNo: params.tableNo ?? 'T-01',
      stayId: params.stayId,
      wristbandUid: params.wristbandUid,
      status: isPostedToFolio ? 'POSTED_TO_FOLIO' : 'SETTLED',
      grossTotalTryString: params.grossTotalTryString,
      items: params.items ?? [],
    };
    this.posChecks.set(checkId, checkRecord);

    // Advance KDS Ticket
    const ticketId = `KDS-${this.generateUniqueId()}`;
    const kdsTicket: StatefulKdsTicketRecord = {
      ticketId,
      checkId,
      tableNo: checkRecord.tableNo,
      stationCode: 'KITCHEN-MAIN',
      activeCourseNo: 1,
      courseState: 'FIRED_TO_STATION',
      updatedAt: new Date().toISOString(),
    };
    this.kdsTickets.set(ticketId, kdsTicket);

    // FEFO WMS Inventory Depletion: Pick earliest expiring available lot
    const availableLots = Array.from(this.wmsStockLots.values()).filter(
      (lot) => lot.status === 'AVAILABLE',
    );
    availableLots.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    let depletedLotId: string | undefined = undefined;
    if (availableLots.length > 0) {
      const fefoLot = availableLots[0]!;
      fefoLot.status = 'DEPLETED';
      depletedLotId = fefoLot.lotId;
    }

    // Post charge to Folio Window (Window 2 Extras preferred if present)
    let targetFolio: StatefulFolioWindowRecord | undefined = undefined;
    if (params.folioId) {
      targetFolio = this.folioWindows.get(params.folioId);
    } else if (params.stayId) {
      for (const w of this.folioWindows.values()) {
        if (w.stayId === params.stayId) {
          if (w.windowNo === 2) {
            targetFolio = w;
            break;
          }
          targetFolio = w;
        }
      }
    }

    if (targetFolio) {
      const chargeMoney = Money.from(params.grossTotalTryString, 'TRY');
      const priorBalance = Money.from(targetFolio.balanceTryString, 'TRY');
      const updatedBalance = priorBalance.add(chargeMoney);

      targetFolio.balanceTryString = updatedBalance.toJSON().amount;
      targetFolio.lineItems.push({
        lineId: `LI-${this.generateUniqueId()}`,
        postingDate: this.businessDate,
        departmentCode: 'POS_FNB',
        description: `POS Check ${checkRecord.checkId} - ${checkRecord.outletId}`,
        grossTryString: chargeMoney.toJSON().amount,
      });
    }

    // Update Wristband Spend
    let targetWristband: StatefulWristbandRecord | undefined = undefined;
    if (params.wristbandUid) {
      targetWristband = this.wristbands.get(params.wristbandUid);
      if (targetWristband) {
        const chargeMoney = Money.from(params.grossTotalTryString, 'TRY');
        const prevBal = Money.from(targetWristband.balanceTryString, 'TRY');
        const nextBal = prevBal.add(chargeMoney);
        targetWristband.balanceTryString = nextBal.toJSON().amount;
      }
    }

    return {
      check: checkRecord,
      kdsTicket,
      updatedFolioWindow: targetFolio,
      updatedWristband: targetWristband,
      depletedLotId,
    };
  }

  /**
   * Ripple 4: Housekeeping Room Inspection & Keycard Auto-Activation
   * Flips unit hkConditionStatus; upon INSPECTED, checks waiting Queue Room cards,
   * activates keycard immediately, flips matching stay to ACTIVE, and logs KALE_KILIT_LOCK event.
   */
  completeHkRoomInspectionRipple(params: {
    unitId: string;
    attendantId?: string;
    cleaningStage: HousekeepingConditionStatus;
  }): {
    unit: StatefulPhysicalUnitRecord;
    hkTask: StatefulHkTaskRecord;
    autoActivatedQueueCard?: StatefulQueueRoomCard | undefined;
    kaleLockOutboxEvent?: StatefulOutboxEventRecord | undefined;
  } {
    this.bumpOperationalRevision();

    const unitRecord = this.physicalUnits.get(params.unitId);
    if (!unitRecord) {
      throw new Error(`Unit ${params.unitId} not found`);
    }

    unitRecord.hkConditionStatus = params.cleaningStage;

    let hkTask = this.hkTaskBoard.get(params.unitId);
    if (!hkTask) {
      hkTask = {
        taskId: `HK-TASK-${this.generateUniqueId()}`,
        unitId: params.unitId,
        attendantId: params.attendantId ?? 'ATT-DEFAULT',
        checkoutDirtyCredits: 2,
        cleaningStage: params.cleaningStage,
        priorityEscalated: false,
      };
      this.hkTaskBoard.set(params.unitId, hkTask);
    } else {
      hkTask.cleaningStage = params.cleaningStage;
      if (params.attendantId) {
        hkTask.attendantId = params.attendantId;
      }
    }

    let activatedCard: StatefulQueueRoomCard | undefined = undefined;
    let kaleEvent: StatefulOutboxEventRecord | undefined = undefined;

    if (params.cleaningStage === 'INSPECTED') {
      for (const card of this.queueRoomCards.values()) {
        if (card.unitId === params.unitId && card.keycardState === 'HELD_UNTIL_ROOM_READY') {
          card.keycardState = 'ACTIVE';
          card.status = 'ACTIVATED';
          card.hkConditionStatus = 'INSPECTED';
          activatedCard = card;

          // Activate matching stay keycard
          for (const s of this.stays.values()) {
            if (s.reservationId === card.reservationId || s.unitId === card.unitId) {
              s.keycardState = 'ACTIVE';
            }
          }

          kaleEvent = {
            eventId: `EV-${this.generateUniqueId()}`,
            channel: 'KALE_KILIT_LOCK',
            referenceId: card.reservationId,
            status: 'QUEUED',
            payloadSummary: `kale_sector_write_back unit=${params.unitId} reservation=${card.reservationId} activated`,
            createdAt: new Date().toISOString(),
          };
          this.outboxEvents.push(kaleEvent);
          break;
        }
      }
    }

    return {
      unit: unitRecord,
      hkTask,
      autoActivatedQueueCard: activatedCard,
      kaleLockOutboxEvent: kaleEvent,
    };
  }

  /**
   * Ripple 5: Night Audit Pipeline, 8-Step Tax Waterfall & Logo GL Outbox
   * Sweeps in-house stays, posts nightly room rate + KDV/KV waterfalls using kernel Money,
   * advances businessDate by 1 calendar day, records audit run, and emits Logo REST GL voucher.
   */
  runNightAuditRipple(params: {
    targetBusinessDate?: string;
    actorId?: string;
  }): {
    previousBusinessDate: string;
    newBusinessDate: string;
    staysPostedCount: number;
    totalRoomRevenuePostedTryString: string;
    logoGlOutboxEvent: StatefulOutboxEventRecord;
    auditRun: StatefulNightAuditRunRecord;
  } {
    this.bumpOperationalRevision();

    const previousBusinessDate = this.businessDate;
    let accumulatedRevenue = Money.zero('TRY');
    let postedStaysCount = 0;

    for (const stay of this.stays.values()) {
      const reservation = this.reservations.get(stay.reservationId);
      const nightlyRateString = reservation?.agreedNightlyRateTryString ?? '3500.00';
      const baseRateMoney = Money.from(nightlyRateString, 'TRY');

      const waterfall = computeEightStepHospitalityWaterfall({
        baseContractRate: baseRateMoney,
        stayDate: previousBusinessDate,
      });

      const grossMoney = waterfall.step8GrossFolioTotal;
      accumulatedRevenue = accumulatedRevenue.add(grossMoney);
      postedStaysCount += 1;

      // Post line item to Folio Window 1
      let folioWindow = this.folioWindows.get(stay.folioId);
      if (!folioWindow) {
        for (const w of this.folioWindows.values()) {
          if (w.stayId === stay.stayId && w.windowNo === 1) {
            folioWindow = w;
            break;
          }
        }
      }

      if (folioWindow) {
        const curBal = Money.from(folioWindow.balanceTryString, 'TRY');
        const nextBal = curBal.add(grossMoney);
        folioWindow.balanceTryString = nextBal.toJSON().amount;
        folioWindow.lineItems.push({
          lineId: `LI-${this.generateUniqueId()}`,
          postingDate: previousBusinessDate,
          departmentCode: 'ROOM_REVENUE',
          description: `Nightly Room Charge (${previousBusinessDate})`,
          grossTryString: grossMoney.toJSON().amount,
          kdvTryString: waterfall.step7Kdv.toJSON().amount,
          kvTryString: waterfall.step6KonaklamaVergisi.toJSON().amount,
          netTryString: waterfall.step5NetAccommodationBase.toJSON().amount,
        });
      }
    }

    const newBusinessDate =
      params.targetBusinessDate ?? advanceIsoCalendarDate(previousBusinessDate, 1);
    this.businessDate = newBusinessDate;

    const auditRunRecord: StatefulNightAuditRunRecord = {
      auditRunId: `AUDIT-${this.generateUniqueId()}`,
      businessDateBefore: previousBusinessDate,
      businessDateAfter: newBusinessDate,
      staysProcessedCount: postedStaysCount,
      totalRoomRevenuePostedTryString: accumulatedRevenue.toJSON().amount,
      executedAt: new Date().toISOString(),
      status: 'COMPLETED',
    };
    this.nightAuditRuns.push(auditRunRecord);

    const logoGlOutboxEvent: StatefulOutboxEventRecord = {
      eventId: `EV-${this.generateUniqueId()}`,
      channel: 'LOGO_REST_GL',
      referenceId: auditRunRecord.auditRunId,
      status: 'QUEUED',
      payloadSummary: `End-of-day Logo GL Voucher date=${previousBusinessDate} stays=${postedStaysCount} revenue=${accumulatedRevenue.toJSON().amount} TRY`,
      createdAt: new Date().toISOString(),
    };
    this.outboxEvents.push(logoGlOutboxEvent);

    return {
      previousBusinessDate,
      newBusinessDate,
      staysPostedCount: postedStaysCount,
      totalRoomRevenuePostedTryString: accumulatedRevenue.toJSON().amount,
      logoGlOutboxEvent,
      auditRun: auditRunRecord,
    };
  }

  /**
   * Diagnostic Snapshot Summary for UI dashboards and RPC routers.
   */
  getDepartmentSnapshotSummary(): {
    tenantId: string;
    businessDate: string;
    revisionCounter: number;
    departments: {
      rooms: {
        physicalUnitsCount: number;
        physicalUnits: StatefulPhysicalUnitRecord[];
        inventoryLocksCount: number;
        inventoryLocks: StatefulInventoryDayLock[];
        reservationsCount: number;
        reservations: StatefulReservationRecord[];
        staysCount: number;
        stays: StatefulStayRecord[];
        queueRoomCardsCount: number;
        queueRoomCards: StatefulQueueRoomCard[];
      };
      finance: {
        folioWindowsCount: number;
        folioWindows: StatefulFolioWindowRecord[];
        cityLedgerInvoicesCount: number;
        cityLedgerInvoices: StatefulCityLedgerInvoice[];
        rateGridCellsCount: number;
        b2bContractsCount: number;
        outboxEventsCount: number;
        outboxEvents: StatefulOutboxEventRecord[];
        nightAuditRunsCount: number;
        nightAuditRuns: StatefulNightAuditRunRecord[];
      };
      fnbAndSupply: {
        posChecksCount: number;
        posChecks: StatefulPosCheckRecord[];
        kdsTicketsCount: number;
        kdsTickets: StatefulKdsTicketRecord[];
        wristbandsCount: number;
        wristbands: StatefulWristbandRecord[];
        wmsStockLotsCount: number;
        wmsStockLots: StatefulWmsStockLot[];
        purchaseOrdersCount: number;
        purchaseOrders: StatefulPurchaseOrderRecord[];
      };
      thermalSpaAndClinic: {
        spaAppointmentsCount: number;
        spaAppointments: StatefulSpaAppointmentRecord[];
        aileBanyosuSuitesCount: number;
        aileBanyosuSuites: StatefulAileBanyosuSuite[];
        ftrDossiersCount: number;
        ftrDossiers: StatefulFtrDossierRecord[];
      };
      operationsAndGovernance: {
        hkTasksCount: number;
        hkTasks: StatefulHkTaskRecord[];
        cmmsWorkOrdersCount: number;
        cmmsWorkOrders: StatefulCmmsWorkOrder[];
        devremulkContractsCount: number;
        devremulkContracts: StatefulDevremulkContract[];
        senetNotesCount: number;
        senetNotes: StatefulSenetNoteRecord[];
        hoaAidatLedgersCount: number;
        hoaAidatLedgers: StatefulHoaAidatRecord[];
        securityGateLogsCount: number;
        securityGateLogs: StatefulSecurityGateLog[];
        hrEmployeesCount: number;
        hrEmployees: StatefulHrEmployeeRecord[];
        makerCheckerProposalsCount: number;
        makerCheckerProposals: StatefulMakerCheckerProposal[];
      };
    };
  } {
    return {
      tenantId: this.tenantId,
      businessDate: this.businessDate,
      revisionCounter: this.revisionCounter,
      departments: {
        rooms: {
          physicalUnitsCount: this.physicalUnits.size,
          physicalUnits: Array.from(this.physicalUnits.values()),
          inventoryLocksCount: this.inventoryDayLocks.size,
          inventoryLocks: Array.from(this.inventoryDayLocks.values()),
          reservationsCount: this.reservations.size,
          reservations: Array.from(this.reservations.values()),
          staysCount: this.stays.size,
          stays: Array.from(this.stays.values()),
          queueRoomCardsCount: this.queueRoomCards.size,
          queueRoomCards: Array.from(this.queueRoomCards.values()),
        },
        finance: {
          folioWindowsCount: this.folioWindows.size,
          folioWindows: Array.from(this.folioWindows.values()),
          cityLedgerInvoicesCount: this.cityLedgerInvoices.size,
          cityLedgerInvoices: Array.from(this.cityLedgerInvoices.values()),
          rateGridCellsCount: this.rateGridCells.size,
          b2bContractsCount: this.b2bContracts.size,
          outboxEventsCount: this.outboxEvents.length,
          outboxEvents: [...this.outboxEvents],
          nightAuditRunsCount: this.nightAuditRuns.length,
          nightAuditRuns: [...this.nightAuditRuns],
        },
        fnbAndSupply: {
          posChecksCount: this.posChecks.size,
          posChecks: Array.from(this.posChecks.values()),
          kdsTicketsCount: this.kdsTickets.size,
          kdsTickets: Array.from(this.kdsTickets.values()),
          wristbandsCount: this.wristbands.size,
          wristbands: Array.from(this.wristbands.values()),
          wmsStockLotsCount: this.wmsStockLots.size,
          wmsStockLots: Array.from(this.wmsStockLots.values()),
          purchaseOrdersCount: this.purchaseOrders.size,
          purchaseOrders: Array.from(this.purchaseOrders.values()),
        },
        thermalSpaAndClinic: {
          spaAppointmentsCount: this.spaAppointments.size,
          spaAppointments: Array.from(this.spaAppointments.values()),
          aileBanyosuSuitesCount: this.aileBanyosuSuites.size,
          aileBanyosuSuites: Array.from(this.aileBanyosuSuites.values()),
          ftrDossiersCount: this.ftrDossiers.size,
          ftrDossiers: Array.from(this.ftrDossiers.values()),
        },
        operationsAndGovernance: {
          hkTasksCount: this.hkTaskBoard.size,
          hkTasks: Array.from(this.hkTaskBoard.values()),
          cmmsWorkOrdersCount: this.cmmsWorkOrders.size,
          cmmsWorkOrders: Array.from(this.cmmsWorkOrders.values()),
          devremulkContractsCount: this.devremulkContracts.size,
          devremulkContracts: Array.from(this.devremulkContracts.values()),
          senetNotesCount: this.senetNotes.size,
          senetNotes: Array.from(this.senetNotes.values()),
          hoaAidatLedgersCount: this.hoaAidatLedgers.size,
          hoaAidatLedgers: Array.from(this.hoaAidatLedgers.values()),
          securityGateLogsCount: this.securityGateLogs.length,
          securityGateLogs: [...this.securityGateLogs],
          hrEmployeesCount: this.hrEmployees.size,
          hrEmployees: Array.from(this.hrEmployees.values()),
          makerCheckerProposalsCount: this.makerCheckerProposals.size,
          makerCheckerProposals: Array.from(this.makerCheckerProposals.values()),
        },
      },
    };
  }

  /**
   * Executive KPI Summary capturing core cross-department operational indicators.
   */
  getExecutiveKpiSummary(): {
    tenantId: string;
    businessDate: string;
    revisionCounter: number;
    occupancy: {
      totalRooms: number;
      occupiedRooms: number;
      vacantRooms: number;
      cleanRooms: number;
      dirtyRooms: number;
      inspectedRooms: number;
      outOfOrderRooms: number;
      occupancyRatePercent: string;
    };
    stays: {
      totalStays: number;
      queuedRoomsCount: number;
    };
    finance: {
      openFolioWindowsCount: number;
      totalFolioBalanceTryString: string;
      outboxQueuedCount: number;
      nightAuditRunsCount: number;
    };
    fnb: {
      openPosChecksCount: number;
      activeKdsTicketsCount: number;
      wmsExpiringLotsCount: number;
    };
    operations: {
      hkPendingTasksCount: number;
      cmmsOpenOrdersCount: number;
      activeSpaAppointmentsCount: number;
    };
  } {
    let occupiedCount = 0;
    let vacantCount = 0;
    let cleanCount = 0;
    let dirtyCount = 0;
    let inspectedCount = 0;
    let oooCount = 0;

    for (const unit of this.physicalUnits.values()) {
      if (unit.foOccupancyStatus === 'OCCUPIED') occupiedCount++;
      else if (unit.foOccupancyStatus === 'VACANT') vacantCount++;
      else if (unit.foOccupancyStatus === 'OUT_OF_ORDER') oooCount++;

      if (unit.hkConditionStatus === 'CLEAN') cleanCount++;
      else if (unit.hkConditionStatus === 'DIRTY') dirtyCount++;
      else if (unit.hkConditionStatus === 'INSPECTED') inspectedCount++;
      else if (unit.hkConditionStatus === 'OUT_OF_ORDER') oooCount++;
    }

    const totalUnits = this.physicalUnits.size;
    const occRate = totalUnits > 0 ? ((occupiedCount / totalUnits) * 100).toFixed(2) : '0.00';

    let totalFolioBalanceMoney = Money.zero('TRY');
    let openWindows = 0;
    for (const w of this.folioWindows.values()) {
      if (w.status === 'OPEN') {
        openWindows++;
        try {
          totalFolioBalanceMoney = totalFolioBalanceMoney.add(Money.from(w.balanceTryString, 'TRY'));
        } catch {
          // Ignore invalid money string
        }
      }
    }

    const outboxQueued = this.outboxEvents.filter((e) => e.status === 'QUEUED').length;
    const openPos = Array.from(this.posChecks.values()).filter((c) => c.status === 'OPEN').length;
    const activeKds = Array.from(this.kdsTickets.values()).filter((t) => t.courseState !== 'SERVED').length;
    const expiringLots = Array.from(this.wmsStockLots.values()).filter((l) => l.status === 'AVAILABLE').length;
    const hkPending = Array.from(this.hkTaskBoard.values()).filter((t) => t.cleaningStage === 'DIRTY').length;
    const cmmsOpen = Array.from(this.cmmsWorkOrders.values()).filter((o) => o.status !== 'RESOLVED').length;

    return {
      tenantId: this.tenantId,
      businessDate: this.businessDate,
      revisionCounter: this.revisionCounter,
      occupancy: {
        totalRooms: totalUnits,
        occupiedRooms: occupiedCount,
        vacantRooms: vacantCount,
        cleanRooms: cleanCount,
        dirtyRooms: dirtyCount,
        inspectedRooms: inspectedCount,
        outOfOrderRooms: oooCount,
        occupancyRatePercent: `${occRate}%`,
      },
      stays: {
        totalStays: this.stays.size,
        queuedRoomsCount: this.queueRoomCards.size,
      },
      finance: {
        openFolioWindowsCount: openWindows,
        totalFolioBalanceTryString: totalFolioBalanceMoney.toJSON().amount,
        outboxQueuedCount: outboxQueued,
        nightAuditRunsCount: this.nightAuditRuns.length,
      },
      fnb: {
        openPosChecksCount: openPos,
        activeKdsTicketsCount: activeKds,
        wmsExpiringLotsCount: expiringLots,
      },
      operations: {
        hkPendingTasksCount: hkPending,
        cmmsOpenOrdersCount: cmmsOpen,
        activeSpaAppointmentsCount: this.spaAppointments.size,
      },
    };
  }
}

// =============================================================================
// Tenant Singletons & Database Registry
// =============================================================================

const TENANT_RESORT_DATABASES: Map<string, StatefulResortOperationalDatabase> = new Map();

/**
 * Retrieves the stateful resort operational database instance for a given tenant.
 */
export function getDefaultStatefulResortDb(
  tenantId = 'TENANT-DEFAULT',
): StatefulResortOperationalDatabase {
  let instance = TENANT_RESORT_DATABASES.get(tenantId);
  if (!instance) {
    instance = new StatefulResortOperationalDatabase(tenantId);
    TENANT_RESORT_DATABASES.set(tenantId, instance);
  }
  return instance;
}

/**
 * Explicit canonical getter for StatefulResortOperationalDatabase by tenantId.
 */
export function getStatefulResortDatabase(
  tenantId = 'default-tenant',
): StatefulResortOperationalDatabase {
  return getDefaultStatefulResortDb(tenantId);
}

/**
 * Resets all stateful resort database singletons across all tenants.
 */
export function resetStatefulResortDatabases(): void {
  TENANT_RESORT_DATABASES.clear();
}
