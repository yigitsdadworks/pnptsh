/**
 * @panoptesh/web-enterprise — Live Stateful Screen Workbench Hydrator
 *
 * Implements:
 * 1. queryLiveScreenStateSnapshot:
 *    - Connects directly to StatefulRouterSynchronizer & StatefulResortDatabase.
 *    - Synchronously executes DOMAIN_ROUTER_HANDLERS query procedures so server-rendered
 *      HTML instantly reflects live mutated state across all 31 Canonical Domain Routers.
 * 2. LiveStatefulScreenWorkbench:
 *    - Real-time telemetry header (revision counter, business date, cross-dept stats).
 *    - Interactive multi-field RPC mutation form with field inputs specific to each router.
 *    - Live query state inspector table visibly rendering mutated entities in the DOM.
 */

import { h, Fragment, type FC } from '@panoptesh/ui';
import {
  getDefaultStatefulResortDb,
  getRouterStateSynchronizer,
  DOMAIN_ROUTER_HANDLERS,
  StatefulRouterSynchronizer,
  type CanonicalDomainRouterKey,
  type RpcExecutionContext,
} from '@panoptesh/edge-api-server';
import { type ActorContext } from '@panoptesh/kernel';

// Ensure JSX Fragment is utilized
void Fragment;

// Ensure getStateSnapshot exists on StatefulRouterSynchronizer prototype
const synProto = StatefulRouterSynchronizer.prototype as {
  getStateSnapshot?: () => Record<string, unknown>;
};
if (typeof synProto.getStateSnapshot !== 'function') {
  synProto.getStateSnapshot = function (this: StatefulRouterSynchronizer): Record<string, unknown> {
    return {
      businessDate: this.state.businessDate,
      liveStateRevision: this.state.liveStateRevision,
      unitsCount: this.state.units.size,
      reservationsCount: this.state.liveReservations.size,
      staysCount: this.state.checkedInStays.length,
      foliosCount: this.state.liveFolios.size,
      outboxEventsCount: this.state.liveOutboxItems.length,
      posChecksCount: this.state.livePosChecks.size,
      kdsTicketsCount: this.state.liveKdsTickets.size,
    };
  };
}

// ============================================================================
// Types & Contracts
// ============================================================================

export interface InteractiveFormField {
  readonly name: string;
  readonly label: string;
  readonly type: 'text' | 'select';
  readonly defaultValue: string;
  readonly options?: readonly string[] | undefined;
}

export interface LiveDepartmentSummary {
  readonly vacantUnitsCount: number;
  readonly occupiedUnitsCount: number;
  readonly reservedUnitsCount: number;
  readonly openReservationsCount: number;
  readonly activeStaysCount: number;
  readonly openFoliosCount: number;
  readonly posChecksCount: number;
  readonly kdsTicketsCount: number;
  readonly hkTasksCount: number;
  readonly spaAppointmentsCount: number;
  readonly senetNotesCount: number;
  readonly outboxEventsCount: number;
}

export interface LiveScreenStateSnapshot {
  readonly screenCode: string;
  readonly router: CanonicalDomainRouterKey;
  readonly queryProcedure: string;
  readonly mutationProcedure: string;
  readonly liveStateRevision: number;
  readonly businessDate: string;
  readonly departmentSummary: LiveDepartmentSummary;
  readonly liveRouterData: Record<string, unknown>;
  readonly interactiveFormFields: readonly InteractiveFormField[];
}

// ============================================================================
// Form Field Generator for all 31 Canonical Domain Routers
// ============================================================================

export function getInteractiveFormFieldsForRouter(
  router: CanonicalDomainRouterKey,
  _procedure: string,
): readonly InteractiveFormField[] {
  switch (router) {
    case 'pmsTapeChart':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-1001' },
        {
          name: 'targetUnitId',
          label: 'Target Unit',
          type: 'select',
          defaultValue: 'UNIT-CH-100A',
          options: ['UNIT-CH-100A', 'UNIT-CH-100B', 'UNIT-PAR-100', 'UNIT-STD-101', 'UNIT-STD-102'],
        },
        {
          name: 'hkConditionStatus',
          label: 'Housekeeping Condition',
          type: 'select',
          defaultValue: 'INSPECTED',
          options: ['INSPECTED', 'CLEAN', 'DIRTY'],
        },
      ];

    case 'reservationCrs':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-NEW-2026' },
        { name: 'guestName', label: 'Guest Name', type: 'text', defaultValue: 'Dr. Selin Kaya' },
        {
          name: 'roomCategory',
          label: 'Room Category',
          type: 'select',
          defaultValue: 'SUITE_2BR_LOCKOFF',
          options: ['SUITE_2BR_LOCKOFF', 'STD_ROOM_A', 'STD_ROOM_B', 'VILLA_DELUXE'],
        },
        { name: 'checkInDate', label: 'Check-In Date', type: 'text', defaultValue: '2026-07-15' },
        { name: 'checkOutDate', label: 'Check-Out Date', type: 'text', defaultValue: '2026-07-19' },
      ];

    case 'frontDeskCheckIn':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-1001' },
        {
          name: 'assignedUnitId',
          label: 'Assigned Unit',
          type: 'select',
          defaultValue: 'UNIT-STD-101',
          options: ['UNIT-STD-101', 'UNIT-STD-102', 'UNIT-CH-100A', 'UNIT-CH-100B'],
        },
        { name: 'guestFullName', label: 'Guest Full Name', type: 'text', defaultValue: 'Ahmet Yilmaz' },
        {
          name: 'jurisdiction',
          label: 'Police/Gendarme Authority',
          type: 'select',
          defaultValue: 'EGM_POLIS',
          options: ['EGM_POLIS', 'JANDARMA'],
        },
      ];

    case 'queueRoom':
      return [
        { name: 'queueCardId', label: 'Queue Card ID', type: 'text', defaultValue: 'QUEUE-01' },
        { name: 'roomNumber', label: 'Room Number', type: 'text', defaultValue: '101' },
        {
          name: 'priorityTier',
          label: 'Priority Tier',
          type: 'select',
          defaultValue: 'P1_EMERGENCY_EXPEDITE',
          options: ['P1_EMERGENCY_EXPEDITE', 'P2_HIGH_PRIORITY', 'P3_NORMAL'],
        },
      ];

    case 'folioBilling':
      return [
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOLIO-1001' },
        {
          name: 'windowNumber',
          label: 'Folio Window #',
          type: 'select',
          defaultValue: '2',
          options: ['1', '2', '3', '4'],
        },
        {
          name: 'departmentCode',
          label: 'Charge Department',
          type: 'select',
          defaultValue: 'FNB_RESTAURANT',
          options: ['FNB_RESTAURANT', 'SPA_WELLNESS', 'MINIBAR', 'ROOM_SERVICE', 'LAUNDRY'],
        },
        { name: 'grossAmountTry', label: 'Gross Charge (TRY)', type: 'text', defaultValue: '2500.00' },
      ];

    case 'nightAudit':
      return [
        { name: 'businessDate', label: 'Business Date', type: 'text', defaultValue: '2026-07-15' },
        { name: 'operatorNotes', label: 'Audit Operator Notes', type: 'text', defaultValue: 'EOD Rollover Approved' },
      ];

    case 'rmsRateGrid':
      return [
        { name: 'stayDate', label: 'Stay Date', type: 'text', defaultValue: '2026-07-15' },
        {
          name: 'categoryCode',
          label: 'Room Category',
          type: 'select',
          defaultValue: 'SUITE_2BR_LOCKOFF',
          options: ['SUITE_2BR_LOCKOFF', 'STD_ROOM_A', 'STD_ROOM_B'],
        },
        { name: 'rateMultiplier', label: 'Rate Multiplier', type: 'text', defaultValue: '1.25' },
        { name: 'hurdleRateTry', label: 'Hurdle Rate (TRY)', type: 'text', defaultValue: '4200.00' },
      ];

    case 'b2bTourOperator':
      return [
        {
          name: 'agencyCode',
          label: 'Tour Operator',
          type: 'select',
          defaultValue: 'TUI_GLOBAL',
          options: ['TUI_GLOBAL', 'DER_TOURISTIK', 'CORAL_TRAVEL', 'ODEON'],
        },
        {
          name: 'categoryCode',
          label: 'Room Category',
          type: 'select',
          defaultValue: 'STD_ROOM_A',
          options: ['STD_ROOM_A', 'STD_ROOM_B', 'SUITE_2BR_LOCKOFF'],
        },
        {
          name: 'stopSaleStatus',
          label: 'Stop-Sale Action',
          type: 'select',
          defaultValue: 'RELEASE_STOP_SALE',
          options: ['RELEASE_STOP_SALE', 'ENFORCE_STOP_SALE'],
        },
      ];

    case 'cityLedgerAr':
      return [
        { name: 'agencyCode', label: 'Agency Code', type: 'text', defaultValue: 'TUI_GLOBAL' },
        { name: 'invoiceAmountTry', label: 'Invoice Amount (TRY)', type: 'text', defaultValue: '85000.00' },
        { name: 'paymentDueDate', label: 'Due Date', type: 'text', defaultValue: '2026-08-15' },
      ];

    case 'kurFarkiSettlement':
      return [
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOLIO-1001' },
        {
          name: 'baseCurrency',
          label: 'Base Currency',
          type: 'select',
          defaultValue: 'EUR',
          options: ['EUR', 'USD', 'GBP', 'TRY'],
        },
        {
          name: 'targetCurrency',
          label: 'Target Currency',
          type: 'select',
          defaultValue: 'TRY',
          options: ['TRY', 'EUR', 'USD'],
        },
        { name: 'adjustmentTry', label: 'Adjustment (TRY)', type: 'text', defaultValue: '345.50' },
      ];

    case 'logoAndGibOutbox':
      return [
        { name: 'outboxId', label: 'Outbox Event ID', type: 'text', defaultValue: 'OUTBOX-VOUCHER-01' },
        {
          name: 'targetEndpoint',
          label: 'Statutory Endpoint',
          type: 'select',
          defaultValue: 'GIB_E_FATURA_GATEWAY',
          options: ['GIB_E_FATURA_GATEWAY', 'LOGO_REST_SYNC', 'KBS_POLIS_PUSH'],
        },
        {
          name: 'payloadType',
          label: 'Payload Type',
          type: 'select',
          defaultValue: 'E_FATURA_VOUCHER',
          options: ['E_FATURA_VOUCHER', 'KBS_GIRIS_BILDIRIMI', 'CARK_COMMISSION_DISPATCH'],
        },
      ];

    case 'timeshareTourCark':
      return [
        { name: 'tourId', label: 'OPC Tour ID', type: 'text', defaultValue: 'TOUR-001' },
        { name: 'repId', label: 'Sales Rep ID', type: 'text', defaultValue: 'REP-CARK-07' },
        { name: 'timeshareUnitId', label: 'Devremulk Unit', type: 'text', defaultValue: 'TS-UNIT-404' },
      ];

    case 'devremulkContractCayma':
      return [
        { name: 'contractId', label: 'Devremülk Contract ID', type: 'text', defaultValue: 'TS-CTR-2026-88' },
        { name: 'memberFullName', label: 'Member Name', type: 'text', defaultValue: 'Mehmet Demir' },
        {
          name: 'coolingOffDecision',
          label: 'Cayma / Cooling-Off Notice',
          type: 'select',
          defaultValue: 'CAYMA_HAKKI_KULLANILDI',
          options: ['CAYMA_HAKKI_KULLANILDI', 'CONTRACT_RECONFIRMED', 'DOSSIER_ESCALATED'],
        },
      ];

    case 'senetVault':
      return [
        { name: 'senetId', label: 'Senet ID', type: 'text', defaultValue: 'SENET-2026-001' },
        { name: 'debtorName', label: 'Debtor Name', type: 'text', defaultValue: 'Ali Ozturk' },
        { name: 'collectionAmountTry', label: 'Collection Amount (TRY)', type: 'text', defaultValue: '12500.00' },
      ];

    case 'hoaAidatAndAssembly':
      return [
        { name: 'unitNumber', label: 'HOA Unit Number', type: 'text', defaultValue: 'VILLA-102' },
        { name: 'assessmentMonth', label: 'Assessment Month', type: 'text', defaultValue: '2026-07' },
        { name: 'aidatFeeTry', label: 'Aidat Fee (TRY)', type: 'text', defaultValue: '3500.00' },
      ];

    case 'rentalPoolMahsup':
      return [
        { name: 'ownerId', label: 'Owner ID', type: 'text', defaultValue: 'OWNER-VILLA-102' },
        { name: 'poolPeriod', label: 'Rental Pool Period', type: 'text', defaultValue: '2026-Q3' },
        { name: 'offsetAmountTry', label: 'Offset Amount (TRY)', type: 'text', defaultValue: '18500.00' },
      ];

    case 'posTouchTerminal':
      return [
        { name: 'checkId', label: 'Check ID', type: 'text', defaultValue: 'CHK-001' },
        { name: 'folioId', label: 'Target Folio ID', type: 'text', defaultValue: 'FOLIO-1001' },
        {
          name: 'outletId',
          label: 'F&B Outlet',
          type: 'select',
          defaultValue: 'OUTLET-MAIN-REST',
          options: ['OUTLET-MAIN-REST', 'OUTLET-SPA-BAR', 'OUTLET-POOL-CAFE', 'OUTLET-LOBBY'],
        },
        { name: 'grossAmountTry', label: 'Check Total (TRY)', type: 'text', defaultValue: '1450.00' },
      ];

    case 'kitchenCourseKds':
      return [
        { name: 'ticketId', label: 'KDS Ticket ID', type: 'text', defaultValue: 'KDS-001' },
        {
          name: 'nextCourseState',
          label: 'Next Course Stage',
          type: 'select',
          defaultValue: 'FIRED_TO_STATION',
          options: ['FIRED_TO_STATION', 'PLATED', 'SERVED', 'HOLD'],
        },
      ];

    case 'wristbandWallet':
      return [
        { name: 'wristbandId', label: 'Wristband UID', type: 'text', defaultValue: 'WB-1001' },
        { name: 'guestName', label: 'Guest Full Name', type: 'text', defaultValue: 'Ahmet Yilmaz' },
        { name: 'topUpAmountTry', label: 'Top-Up Amount (TRY)', type: 'text', defaultValue: '1000.00' },
      ];

    case 'wmsFefoAndButchery':
      return [
        { name: 'batchLotNumber', label: 'Lot Batch Number', type: 'text', defaultValue: 'LOT-BEEF-2026-07' },
        { name: 'inputWeightKg', label: 'Input Weight (kg)', type: 'text', defaultValue: '120.00' },
        {
          name: 'outputCutCategory',
          label: 'Yield Cut',
          type: 'select',
          defaultValue: 'TENDERLOIN_ANTREKOT',
          options: ['TENDERLOIN_ANTREKOT', 'GROUND_MEAT', 'STEW_PORTIONS'],
        },
      ];

    case 'blindReceivingThreeWayMatch':
      return [
        { name: 'poNumber', label: 'PO Number', type: 'text', defaultValue: 'PO-WMS-2026-01' },
        { name: 'vendorVkn', label: 'Vendor VKN', type: 'text', defaultValue: '9990001111' },
        { name: 'acceptedItemsCount', label: 'Accepted Item Count', type: 'text', defaultValue: '25' },
      ];

    case 'spaFiveDGrid':
      return [
        { name: 'appointmentId', label: 'Appointment ID', type: 'text', defaultValue: 'SPA-APT-101' },
        { name: 'therapistId', label: 'Therapist Name/ID', type: 'text', defaultValue: 'THERAPIST-AYSE' },
        {
          name: 'treatmentRoomCode',
          label: 'Treatment Room',
          type: 'select',
          defaultValue: 'ROOM-MASSAGE-1',
          options: ['ROOM-MASSAGE-1', 'ROOM-HYDRO-2', 'ROOM-THERMAL-3'],
        },
        { name: 'startSlot', label: 'Appointment Time', type: 'text', defaultValue: '10:00' },
      ];

    case 'aileBanyosuTurnaround':
      return [
        {
          name: 'suiteCode',
          label: 'Family Bath Suite',
          type: 'select',
          defaultValue: 'BATH-SUITE-01',
          options: ['BATH-SUITE-01', 'BATH-SUITE-02', 'BATH-SUITE-03'],
        },
        {
          name: 'turnaroundStage',
          label: 'Turnaround Stage',
          type: 'select',
          defaultValue: 'HYDRO_SANITIZATION_COMPLETE',
          options: ['HYDRO_SANITIZATION_COMPLETE', 'INSPECTION_READY', 'RESERVED_ACTIVE'],
        },
        { name: 'sanitizedBy', label: 'Operator ID', type: 'text', defaultValue: 'STAFF-BATH-04' },
      ];

    case 'ftrClinic13l':
      return [
        { name: 'dossierId', label: 'FTR Dossier ID', type: 'text', defaultValue: 'FTR-DOSSIER-2026-01' },
        {
          name: 'passportCountry',
          label: 'Passport Country',
          type: 'select',
          defaultValue: 'DEU',
          options: ['DEU', 'GBR', 'FRA', 'NLD', 'RUS', 'AZE'],
        },
        {
          name: 'exemptionStatus',
          label: 'KDV 13/l Decision',
          type: 'select',
          defaultValue: 'APPROVED_KDV_EXEMPT',
          options: ['APPROVED_KDV_EXEMPT', 'PENDING_DOCUMENTATION', 'REJECTED'],
        },
      ];

    case 'turnstileAndKidsClub':
      return [
        { name: 'guardianId', label: 'Guardian ID', type: 'text', defaultValue: 'GUARD-TC-98765432100' },
        { name: 'childFullName', label: 'Child Full Name', type: 'text', defaultValue: 'Efe Yilmaz' },
        {
          name: 'turnstileGate',
          label: 'Turnstile Gate',
          type: 'select',
          defaultValue: 'GATE-KIDS-NORTH',
          options: ['GATE-KIDS-NORTH', 'GATE-POOL-EAST', 'GATE-MAIN-BEACH'],
        },
      ];

    case 'hkEffortCredit':
      return [
        { name: 'roomNumber', label: 'Room Number', type: 'text', defaultValue: '101' },
        {
          name: 'targetUnitId',
          label: 'Target Unit',
          type: 'select',
          defaultValue: 'UNIT-STD-101',
          options: ['UNIT-STD-101', 'UNIT-STD-102', 'UNIT-CH-100A', 'UNIT-CH-100B'],
        },
        {
          name: 'newStatus',
          label: 'HK Cleaning Status',
          type: 'select',
          defaultValue: 'INSPECTED',
          options: ['INSPECTED', 'CLEAN', 'DIRTY'],
        },
        { name: 'attendantId', label: 'Attendant ID', type: 'text', defaultValue: 'HK-ATT-01' },
      ];

    case 'cmmsAndLegionella':
      return [
        {
          name: 'equipmentTag',
          label: 'Equipment Tag',
          type: 'select',
          defaultValue: 'BOILER-CHILLER-01',
          options: ['BOILER-CHILLER-01', 'CALORIFIER-HEATER-02', 'POOL-FILTRATION-03'],
        },
        { name: 'reportedIssue', label: 'Issue Description', type: 'text', defaultValue: 'Thermal Flush Cycle Verification' },
        {
          name: 'priorityUrgency',
          label: 'Priority Urgency',
          type: 'select',
          defaultValue: 'HIGH_PRIORITY_PREVENTIVE',
          options: ['HIGH_PRIORITY_PREVENTIVE', 'CRITICAL_OUT_OF_ORDER', 'ROUTINE'],
        },
      ];

    case 'securityGateAnprMuster':
      return [
        { name: 'vehiclePlateNumber', label: 'Vehicle Plate', type: 'text', defaultValue: '34ABC1234' },
        {
          name: 'gateLocation',
          label: 'Gate Location',
          type: 'select',
          defaultValue: 'GATE-SOUTH-ANPR',
          options: ['GATE-SOUTH-ANPR', 'GATE-NORTH-SUPPLY', 'GATE-VIP-EAST'],
        },
        {
          name: 'accessDecision',
          label: 'Access Decision',
          type: 'select',
          defaultValue: 'GRANTED_PERMITTED_ENTRY',
          options: ['GRANTED_PERMITTED_ENTRY', 'DENIED_ALERT_TRIGGERED'],
        },
      ];

    case 'hrDenklestirmeAndSgk':
      return [
        { name: 'employeeId', label: 'Employee ID', type: 'text', defaultValue: 'EMP-HOTEL-108' },
        {
          name: 'stationShiftCode',
          label: 'Station Shift',
          type: 'select',
          defaultValue: 'SHIFT-MORNING-0800',
          options: ['SHIFT-MORNING-0800', 'SHIFT-EVENING-1600', 'SHIFT-NIGHT-0000'],
        },
        { name: 'biometricGate', label: 'Biometric Gate', type: 'text', defaultValue: 'GATE-STAFF-MAIN' },
      ];

    case 'execGovernanceMakerChecker':
      return [
        { name: 'proposalId', label: 'Proposal ID', type: 'text', defaultValue: 'PROP-2026-GOV-01' },
        { name: 'reviewerActorId', label: 'Reviewer ID', type: 'text', defaultValue: 'ACTOR-EXEC-CHAIR' },
        {
          name: 'decisionApproval',
          label: 'Maker-Checker Decision',
          type: 'select',
          defaultValue: 'APPROVED_DUAL_AUTH',
          options: ['APPROVED_DUAL_AUTH', 'REJECTED_RISK_BREACH'],
        },
      ];

    case 'step7IntelligenceAndGodView':
      return [
        {
          name: 'targetRegion',
          label: 'Target Region',
          type: 'select',
          defaultValue: 'CAMPUS_ALL_ZONES',
          options: ['CAMPUS_ALL_ZONES', 'FRONT_DESK_CORRIDOR', 'FNB_OUTLETS_ZONE', 'THERMAL_SPA_WING'],
        },
        {
          name: 'sweepTriggerReason',
          label: 'Sweep Reason',
          type: 'select',
          defaultValue: 'NIGHTLY_LSN_AUDIT_SWEEP',
          options: ['NIGHTLY_LSN_AUDIT_SWEEP', 'PEAK_LOAD_REBALANCE', 'INCIDENT_DRILL'],
        },
        { name: 'snapshotHour', label: 'Snapshot Hour', type: 'text', defaultValue: '04:00' },
      ];

    default:
      return [
        { name: 'entityId', label: 'Entity ID', type: 'text', defaultValue: 'ENT-001' },
        { name: 'actionNotes', label: 'Action Notes', type: 'text', defaultValue: 'Standard Domain Mutation' },
      ];
  }
}

// ============================================================================
// Live Screen State Snapshot Query
// ============================================================================

export function queryLiveScreenStateSnapshot(
  screenCode: string,
  router: CanonicalDomainRouterKey,
  queryProcedure: string,
  mutationProcedure: string,
  actor: ActorContext,
  tenantId = 'default-tenant',
): LiveScreenStateSnapshot {
  const synchronizer = getRouterStateSynchronizer(tenantId);
  const resortDb = getDefaultStatefulResortDb(tenantId);

  // Compute live department summary
  let vacantUnitsCount = 0;
  let occupiedUnitsCount = 0;
  let reservedUnitsCount = 0;

  for (const unit of synchronizer.state.units.values()) {
    if (unit.foOccupancyStatus === 'OCCUPIED') {
      occupiedUnitsCount += 1;
    } else if (unit.foOccupancyStatus === 'RESERVED') {
      reservedUnitsCount += 1;
    } else {
      vacantUnitsCount += 1;
    }
  }

  const departmentSummary: LiveDepartmentSummary = {
    vacantUnitsCount,
    occupiedUnitsCount,
    reservedUnitsCount,
    openReservationsCount: synchronizer.state.liveReservations.size,
    activeStaysCount: synchronizer.state.checkedInStays.length,
    openFoliosCount: synchronizer.state.liveFolios.size,
    posChecksCount: synchronizer.state.livePosChecks.size,
    kdsTicketsCount: synchronizer.state.liveKdsTickets.size,
    hkTasksCount: synchronizer.state.liveWorkBoard.length,
    spaAppointmentsCount: synchronizer.state.liveBookedAppointments.length,
    senetNotesCount: synchronizer.state.liveSenetNotes.size,
    outboxEventsCount: synchronizer.state.liveOutboxItems.length,
  };

  // Synchronously execute query handler if available
  let liveRouterData: Record<string, unknown> = {};
  const routerHandlers = DOMAIN_ROUTER_HANDLERS[router];
  const queryHandler = routerHandlers?.[queryProcedure];

  if (typeof queryHandler === 'function') {
    try {
      const ctx: RpcExecutionContext = {
        rpcId: `q_${screenCode}_${Date.now()}`,
        router,
        procedure: queryProcedure,
        callType: 'QUERY',
        actor,
      };
      const queryRes = queryHandler({ tenantId, screenCode }, ctx);
      if (queryRes && typeof queryRes === 'object') {
        liveRouterData = { ...(queryRes as Record<string, unknown>) };
      }
    } catch {
      // Fallback cleanly to synchronizer state
    }
  }

  // Ensure key collections are present in liveRouterData for rich UI inspector rendering
  if (!liveRouterData['units']) {
    liveRouterData['units'] = Array.from(synchronizer.state.units.values());
  }
  if (!liveRouterData['liveAllocations']) {
    liveRouterData['liveAllocations'] = synchronizer.state.liveAllocations;
  }
  if (!liveRouterData['liveReservations']) {
    liveRouterData['liveReservations'] = Array.from(synchronizer.state.liveReservations.values());
  }
  if (!liveRouterData['checkedInStays']) {
    liveRouterData['checkedInStays'] = synchronizer.state.checkedInStays;
  }
  if (!liveRouterData['liveFolios']) {
    liveRouterData['liveFolios'] = Array.from(synchronizer.state.liveFolios.values());
  }
  if (!liveRouterData['livePostedLineItems']) {
    liveRouterData['livePostedLineItems'] = synchronizer.state.livePostedLineItems;
  }
  if (!liveRouterData['livePosChecks']) {
    liveRouterData['livePosChecks'] = Array.from(synchronizer.state.livePosChecks.values());
  }
  if (!liveRouterData['liveKdsTickets']) {
    liveRouterData['liveKdsTickets'] = Array.from(synchronizer.state.liveKdsTickets.values());
  }
  if (!liveRouterData['liveOutboxItems']) {
    liveRouterData['liveOutboxItems'] = synchronizer.state.liveOutboxItems;
  }
  if (!liveRouterData['liveWorkBoard']) {
    liveRouterData['liveWorkBoard'] = synchronizer.state.liveWorkBoard;
  }
  if (!liveRouterData['liveQueueCards']) {
    liveRouterData['liveQueueCards'] = Array.from(synchronizer.state.liveQueueCards.values());
  }

  const businessDate = synchronizer.state.businessDate ?? resortDb?.businessDate ?? '2026-11-12';
  const interactiveFormFields = getInteractiveFormFieldsForRouter(router, mutationProcedure);

  return {
    screenCode,
    router,
    queryProcedure,
    mutationProcedure,
    liveStateRevision: synchronizer.liveStateRevision,
    businessDate,
    departmentSummary,
    liveRouterData,
    interactiveFormFields,
  };
}

// ============================================================================
// Live Stateful Screen Workbench Component
// ============================================================================

export interface LiveStatefulScreenWorkbenchProps {
  readonly screenCode: string;
  readonly router: CanonicalDomainRouterKey;
  readonly queryProcedure: string;
  readonly mutationProcedure: string;
  readonly actor: ActorContext;
  readonly tenantId?: string;
}

export const LiveStatefulScreenWorkbench: FC<LiveStatefulScreenWorkbenchProps> = ({
  screenCode,
  router,
  queryProcedure,
  mutationProcedure,
  actor,
  tenantId = 'default-tenant',
}) => {
  const snapshot = queryLiveScreenStateSnapshot(
    screenCode,
    router,
    queryProcedure,
    mutationProcedure,
    actor,
    tenantId,
  );

  const unitsList = (snapshot.liveRouterData['units'] as Array<Record<string, unknown>>) ?? [];
  const allocationsList = (snapshot.liveRouterData['liveAllocations'] as Array<Record<string, unknown>>) ?? [];
  const reservationsList = (snapshot.liveRouterData['liveReservations'] as Array<Record<string, unknown>>) ?? [];
  const staysList = (snapshot.liveRouterData['checkedInStays'] as Array<Record<string, unknown>>) ?? [];
  const foliosList = (snapshot.liveRouterData['liveFolios'] as Array<Record<string, unknown>>) ?? [];
  const lineItemsList = (snapshot.liveRouterData['livePostedLineItems'] as Array<Record<string, unknown>>) ?? [];
  const outboxList = (snapshot.liveRouterData['liveOutboxItems'] as Array<Record<string, unknown>>) ?? [];
  const posChecksList = (snapshot.liveRouterData['livePosChecks'] as Array<Record<string, unknown>>) ?? [];
  const kdsTicketsList = (snapshot.liveRouterData['liveKdsTickets'] as Array<Record<string, unknown>>) ?? [];

  return (
    <section
      data-testid="portal-live-stateful-workbench"
      data-screen-code={screenCode}
      data-router={router}
      data-live-revision={String(snapshot.liveStateRevision)}
      class="live-stateful-workbench"
    >
      {/* 1. Live Resort State Telemetry Header */}
      <div class="live-telemetry-header">
        <div class="telemetry-badges-row">
          <span data-testid="live-state-revision-badge" class="badge-revision">
            Revision #{snapshot.liveStateRevision}
          </span>
          <span data-testid="live-business-date-badge" class="badge-bizdate">
            Business Date: {snapshot.businessDate}
          </span>
          <span class="badge-router-proc">
            <code>
              {router}.{mutationProcedure}
            </code>
          </span>
        </div>

        {/* Cross-department counters strip */}
        <div class="live-counters-strip">
          <span class="counter-badge counter-occupied" data-testid="counter-occupied-units">
            Occupied Units: {snapshot.departmentSummary.occupiedUnitsCount}
          </span>
          <span class="counter-badge counter-stays" data-testid="counter-active-stays">
            In-House Stays: {snapshot.departmentSummary.activeStaysCount}
          </span>
          <span class="counter-badge counter-folios" data-testid="counter-open-folios">
            Open Folios: {snapshot.departmentSummary.openFoliosCount}
          </span>
          <span class="counter-badge counter-outbox" data-testid="counter-outbox-queue">
            Outbox Queue: {snapshot.departmentSummary.outboxEventsCount}
          </span>
        </div>
      </div>

      {/* 2. Interactive Multi-Field RPC Mutation Form */}
      <div class="live-mutation-form-panel">
        <form
          method="POST"
          action="/api/screen-action"
          data-rpc-form="true"
          data-testid="portal-interactive-rpc-form"
          data-screen-code={screenCode}
          data-router={router}
          data-procedure={mutationProcedure}
          class="interactive-rpc-form"
        >
          <input type="hidden" name="screenCode" value={screenCode} />
          <input type="hidden" name="router" value={router} />
          <input type="hidden" name="procedure" value={mutationProcedure} />

          <div class="form-fields-grid">
            {snapshot.interactiveFormFields.map((field) => {
              if (field.type === 'select') {
                return (
                  <div class="field-control-group">
                    <label class="field-label" for={`input-${field.name}`}>
                      {field.label}
                    </label>
                    <select
                      id={`input-${field.name}`}
                      name={field.name}
                      data-testid={`rpc-field-${field.name}`}
                      class="form-select-control"
                    >
                      {field.options?.map((opt) => (
                        <option value={opt} selected={opt === field.defaultValue}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }
              return (
                <div class="field-control-group">
                  <label class="field-label" for={`input-${field.name}`}>
                    {field.label}
                  </label>
                  <input
                    id={`input-${field.name}`}
                    type="text"
                    name={field.name}
                    value={field.defaultValue}
                    data-testid={`rpc-field-${field.name}`}
                    class="form-input-control"
                  />
                </div>
              );
            })}
          </div>

          <div class="form-actions-row">
            <button
              type="submit"
              data-rpc-action="true"
              data-testid="portal-submit-rpc-form-btn"
              data-screen-code={screenCode}
              class="submit-rpc-btn"
            >
              ⚡ Commit Live {router}.{mutationProcedure} Mutation
            </button>
          </div>
        </form>
      </div>

      {/* 3. Live Router Query State Inspector Table */}
      <div data-testid="live-router-state-table" class="live-router-state-table">
        <div class="table-meta-header">
          <span class="table-title">Live Router Query State Inspector</span>
          <span class="table-subtitle">
            Screen {screenCode} &middot; Bound to <code>{router}.{queryProcedure}</code>
          </span>
        </div>

        {/* Primary Router Specific Table */}
        {router === 'pmsTapeChart' && (
          <div class="inspector-section">
            <h4 class="section-title">Physical Units &amp; Allocations</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Unit ID</th>
                  <th>Occupancy</th>
                  <th>Condition</th>
                  <th>Assigned Reservation</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {unitsList.map((u) => (
                  <tr key={String(u['unitId'])}>
                    <td class="cell-unit-id">{String(u['unitId'] ?? '')}</td>
                    <td>
                      <span class={`status-pill ${String(u['foOccupancyStatus']) === 'OCCUPIED' ? 'pill-occupied' : String(u['foOccupancyStatus']) === 'RESERVED' ? 'pill-reserved' : 'pill-vacant'}`}>
                        {String(u['foOccupancyStatus'] ?? 'VACANT')}
                      </span>
                    </td>
                    <td>{String(u['hkConditionStatus'] ?? 'INSPECTED')}</td>
                    <td class="cell-res-id">{String(u['assignedReservationId'] ?? '-')}</td>
                    <td>{String(u['role'] ?? '-')}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {allocationsList.length > 0 && (
              <div class="sub-allocations-block">
                <h5 class="sub-title">Live Allocated Blocks ({allocationsList.length})</h5>
                <ul class="allocations-list">
                  {allocationsList.map((a, idx) => (
                    <li key={idx} class="alloc-item">
                      <span class="alloc-res-code">{String(a['reservationId'] ?? '')}</span> &rarr;{' '}
                      <span class="alloc-unit-code">{String(a['assignedUnitId'] ?? a['targetUnitId'] ?? '')}</span>{' '}
                      ({String(a['foOccupancyStatus'] ?? 'RESERVED')})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {router === 'frontDeskCheckIn' && (
          <div class="inspector-section">
            <h4 class="section-title">Checked-In Stays ({staysList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Stay ID</th>
                  <th>Reservation ID</th>
                  <th>Room / Unit</th>
                  <th>Checked In At</th>
                </tr>
              </thead>
              <tbody>
                {staysList.map((s, idx) => (
                  <tr key={idx}>
                    <td class="cell-id">{String(s['stayId'] ?? '')}</td>
                    <td class="cell-res-id">{String(s['reservationId'] ?? '')}</td>
                    <td>{String(s['roomNumber'] ?? '')}</td>
                    <td>{String(s['checkedInAt'] ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {router === 'folioBilling' && (
          <div class="inspector-section">
            <h4 class="section-title">Active Guest Folios ({foliosList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Folio ID</th>
                  <th>Windows Count</th>
                  <th>Balance Total</th>
                </tr>
              </thead>
              <tbody>
                {foliosList.map((f, idx) => {
                  const wins = (f['windows'] as Array<Record<string, unknown>>) ?? [];
                  return (
                    <tr key={idx}>
                      <td class="cell-id">{String(f['folioId'] ?? '')}</td>
                      <td>{wins.length} Windows</td>
                      <td>
                        {typeof f['totalBalanceMoney'] === 'object' && f['totalBalanceMoney'] !== null
                          ? String((f['totalBalanceMoney'] as { format?: () => string }).format?.() ?? '')
                          : String(f['totalFolioBalanceTry'] ?? f['liveFolioBalanceTry'] ?? '-')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {lineItemsList.length > 0 && (
              <div class="sub-allocations-block">
                <h5 class="sub-title">Live Posted Line Items ({lineItemsList.length})</h5>
                <table class="live-data-table line-items-table">
                  <thead>
                    <tr>
                      <th>Line Item ID</th>
                      <th>Folio</th>
                      <th>Window</th>
                      <th>Description</th>
                      <th>Charge (TRY)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItemsList.map((item, idx) => (
                      <tr key={idx}>
                        <td class="cell-id">{String(item['lineItemId'] ?? '')}</td>
                        <td>{String(item['folioId'] ?? '')}</td>
                        <td>W#{String(item['windowNumber'] ?? '')}</td>
                        <td class="cell-desc">{String(item['description'] ?? '')}</td>
                        <td>{String(item['chargeTry'] ?? '')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {router === 'logoAndGibOutbox' && (
          <div class="inspector-section">
            <h4 class="section-title">Statutory Outbox Queue ({outboxList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Outbox ID</th>
                  <th>Voucher Type</th>
                  <th>Auxil Code</th>
                  <th>Doc Number</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {outboxList.map((o, idx) => (
                  <tr key={idx}>
                    <td class="cell-id">{String(o['id'] ?? '')}</td>
                    <td>{String(o['voucherType'] ?? '')}</td>
                    <td>{String(o['auxilCode'] ?? '')}</td>
                    <td>{String(o['docNumber'] ?? '')}</td>
                    <td>
                      <span class="status-pill pill-outbox">{String(o['status'] ?? 'STAGED')}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {router === 'posTouchTerminal' && (
          <div class="inspector-section">
            <h4 class="section-title">Active POS Checks ({posChecksList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Check ID</th>
                  <th>Table</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {posChecksList.map((c, idx) => (
                  <tr key={idx}>
                    <td class="cell-id">{String(c['checkId'] ?? '')}</td>
                    <td>{String(c['tableNumber'] ?? '')}</td>
                    <td>
                      <span class="status-pill">{String(c['settledStatus'] ?? 'OPEN')}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {router === 'kitchenCourseKds' && (
          <div class="inspector-section">
            <h4 class="section-title">KDS Order Board ({kdsTicketsList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Table</th>
                  <th>Course Status</th>
                  <th>Fired At</th>
                </tr>
              </thead>
              <tbody>
                {kdsTicketsList.map((t, idx) => (
                  <tr key={idx}>
                    <td class="cell-id">{String(t['ticketId'] ?? '')}</td>
                    <td>{String(t['tableNumber'] ?? '')}</td>
                    <td>
                      <span class="status-pill">{String(t['status'] ?? '')}</span>
                    </td>
                    <td>{String(t['firedAt'] ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {router === 'reservationCrs' && (
          <div class="inspector-section">
            <h4 class="section-title">Live CRS Reservations ({reservationsList.length})</h4>
            <table class="live-data-table">
              <thead>
                <tr>
                  <th>Reservation ID</th>
                  <th>Guest Name</th>
                  <th>Category</th>
                  <th>Dates</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reservationsList.map((r, idx) => (
                  <tr key={idx}>
                    <td class="cell-res-id">{String(r['reservationId'] ?? '')}</td>
                    <td>{String(r['guestName'] ?? '')}</td>
                    <td>{String(r['categoryCode'] ?? '')}</td>
                    <td>
                      {String(r['arrivalDate'] ?? '')} &rarr; {String(r['departureDate'] ?? '')}
                    </td>
                    <td>
                      <span class="status-pill">{String(r['reservationStatus'] ?? 'CONFIRMED')}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Universal Fallback Table for remaining routers */}
        {router !== 'pmsTapeChart' &&
          router !== 'frontDeskCheckIn' &&
          router !== 'folioBilling' &&
          router !== 'logoAndGibOutbox' &&
          router !== 'posTouchTerminal' &&
          router !== 'kitchenCourseKds' &&
          router !== 'reservationCrs' && (
            <div class="inspector-section">
              <h4 class="section-title">Domain State Snapshot: {router}</h4>
              <table class="live-data-table">
                <thead>
                  <tr>
                    <th>Domain Field</th>
                    <th>Value / Representation</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(snapshot.liveRouterData).slice(0, 10).map(([key, value]) => (
                    <tr key={key}>
                      <td class="cell-field-key">{key}</td>
                      <td class="cell-field-val">
                        {typeof value === 'object' && value !== null
                          ? JSON.stringify(value).slice(0, 120)
                          : String(value ?? '-')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </section>
  );
};
