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

import { h, Fragment, type FC, type VNode } from '@panoptesh/ui';
import {
  getDefaultStatefulResortDb,
  getRouterStateSynchronizer,
  DOMAIN_ROUTER_HANDLERS,
  StatefulRouterSynchronizer,
  type CanonicalDomainRouterKey,
  type RpcExecutionContext,
} from '@panoptesh/edge-api-server';
import { executeCanonicalReportView } from '@panoptesh/domain';
import { type ActorContext, Money, UNAUTHENTICATED_TENANT_UUID } from '@panoptesh/kernel';
import type {
  FacilityTopologySnapshot,
  PropertyProfileRow,
  OtaConnectionRow,
  OtaSkuMappingRow,
  DailyRateGridRow,
  GuestProfile360Row,
  ReservationLifecycleRow,
  FolioSummaryRow,
  CoreFolioLedgerEntryRow,
  CoreNightAuditRunRow,
  NightAuditPreCheckReport,
  LiveManagementFlashReport,
  CityLedgerAgingReport,
  CashierShiftListRow,
  ProfitCenterOption,
  AdvanceDepositBalanceRow,
  ResolvedTenderGlAccount,
  RmsPaceReport,
  RmsBarThresholdRuleRow,
  RmsBarRecommendationRow,
  B2bAllotmentBlockSummaryRow,
  SpaWorkbenchSnapshot,
  CoreHkCleaningTaskRow,
  CoreCmmsWorkOrderRow,
  StaffIamUserRow,
  AuditEventRow,
  FolioInvoiceRow,
  OutboundMessageRow,
} from '@panoptesh/db';
import { getCachedLivePgSnapshot, type LivePgPaginationMeta } from './live-pg-cache.js';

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
  readonly defaultValue?: string | undefined;
  readonly required?: boolean | undefined;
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
  readonly facilityTopology?: FacilityTopologySnapshot | null;
  readonly propertyProfile?: PropertyProfileRow | null;
  readonly pgTables?: Readonly<Record<string, readonly Record<string, unknown>[]>>;
  readonly otaConnections?: readonly OtaConnectionRow[];
  readonly otaSkuMappings?: readonly OtaSkuMappingRow[];
  readonly dailyRates?: readonly DailyRateGridRow[];
  readonly guestProfiles?: readonly GuestProfile360Row[];
  readonly pgReservations?: readonly ReservationLifecycleRow[];
  readonly reservationPagination?: LivePgPaginationMeta;
  readonly folioSummaries?: readonly FolioSummaryRow[];
  readonly folioEntries?: readonly CoreFolioLedgerEntryRow[];
  readonly folioEntryPagination?: LivePgPaginationMeta;
  readonly nightAuditState?: { readonly currentBusinessDate: string; readonly runs: readonly CoreNightAuditRunRow[] };
  readonly nightAuditPreCheck?: NightAuditPreCheckReport | null;
  readonly managementFlash?: LiveManagementFlashReport | null;
  readonly spaWorkbenchSnapshot?: SpaWorkbenchSnapshot | undefined;
  readonly cityLedgerAging?: CityLedgerAgingReport | null | undefined;
  readonly cashierWorkbench?: {
    readonly shifts: readonly CashierShiftListRow[];
    readonly profitCenters: readonly ProfitCenterOption[];
    readonly activeTenders: readonly ResolvedTenderGlAccount[];
  } | null | undefined;
  readonly depositQueue?: readonly AdvanceDepositBalanceRow[] | null | undefined;
  readonly rmsPaceReport?: RmsPaceReport | null | undefined;
  readonly rmsBarRules?: readonly RmsBarThresholdRuleRow[] | undefined;
  readonly rmsBarRecommendations?: readonly RmsBarRecommendationRow[] | undefined;
  readonly b2bAllotments?: readonly B2bAllotmentBlockSummaryRow[] | undefined;
  readonly hkTasks?: readonly CoreHkCleaningTaskRow[];
  readonly cmmsWorkOrders?: readonly CoreCmmsWorkOrderRow[];
  readonly staffUsers?: readonly StaffIamUserRow[];
  readonly auditEvents?: readonly AuditEventRow[];
  readonly folioInvoices?: readonly FolioInvoiceRow[];
  readonly outboundMessages?: readonly OutboundMessageRow[];
  readonly tenantId?: string;
  readonly viewUnits?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly viewReservations?: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly snapshotError?: string | null;
  readonly stayOccupants?: readonly {
    readonly stay_id: string;
    readonly reservation_id: string;
    readonly pnr_code: string;
    readonly unit_number: string;
    readonly guest_name: string;
    readonly citizenship_country: string;
    readonly tckn_or_passport: string | null;
    readonly kbs_arrival_status: string;
    readonly occupant_status: string;
  }[];
}

// ============================================================================
// Form Field Generator for all 31 Canonical Domain Routers
// ============================================================================

export function getInteractiveFormFieldsForRouter(
  router: CanonicalDomainRouterKey,
  _procedure: string,
  liveUnitCodes?: readonly string[],
): readonly InteractiveFormField[] {
  const unitOpts = liveUnitCodes && liveUnitCodes.length > 0 ? liveUnitCodes : [];
  const defaultUnit = unitOpts[0] ?? '';
  switch (router) {
    case 'pmsTapeChart':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: '' },
        {
          name: 'targetUnitId',
          label: 'Target Unit',
          type: 'select',
          defaultValue: defaultUnit,
          options: unitOpts,
        },
        {
          name: 'hkConditionStatus',
          label: 'Housekeeping Condition',
          type: 'select',
          defaultValue: 'INSPECTED',
          options: ['INSPECTED', 'CLEAN', 'DIRTY', 'OUT_OF_ORDER'],
        },
      ];

    case 'reservationCrs':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: '' },
        { name: 'guestName', label: 'Guest Name', type: 'text', defaultValue: '' },
        {
          name: 'roomCategory',
          label: 'Room Category',
          type: 'select',
          defaultValue: 'SUITE_2BR_LOCKOFF',
          options: ['SUITE_2BR_LOCKOFF', 'STD_ROOM_A', 'STD_ROOM_B', 'VILLA_DELUXE'],
        },
        { name: 'checkInDate', label: 'Check-In Date', type: 'text', defaultValue: new Date().toISOString().slice(0, 10) },
        { name: 'checkOutDate', label: 'Check-Out Date', type: 'text', defaultValue: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10) },
      ];

    case 'frontDeskCheckIn':
      return [
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: '' },
        {
          name: 'assignedUnitId',
          label: 'Assigned Unit',
          type: 'select',
          defaultValue: defaultUnit,
          options: unitOpts,
        },
        { name: 'guestFullName', label: 'Guest Full Name', type: 'text', defaultValue: '' },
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
        { name: 'queueCardId', label: 'Queue Card ID', type: 'text', defaultValue: '' },
        { name: 'roomNumber', label: 'Room Number', type: 'text', defaultValue: defaultUnit },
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
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: '' },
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
        { name: 'businessDate', label: 'Business Date', type: 'text', defaultValue: new Date().toISOString().slice(0, 10) },
        { name: 'operatorNotes', label: 'Audit Operator Notes', type: 'text', defaultValue: 'EOD Rollover Approved' },
      ];

    case 'rmsRateGrid':
      return [
        { name: 'stayDate', label: 'Stay Date', type: 'text', defaultValue: new Date().toISOString().slice(0, 10) },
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
          defaultValue: '',
          options: ['', 'DER_TOURISTIK', 'CORAL_TRAVEL', 'ODEON'],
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
        { name: 'agencyCode', label: 'Agency Code', type: 'text', defaultValue: '' },
        { name: 'invoiceAmountTry', label: 'Invoice Amount (TRY)', type: 'text', defaultValue: '85000.00' },
        { name: 'paymentDueDate', label: 'Due Date', type: 'text', defaultValue: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) },
      ];

    case 'kurFarkiSettlement':
      return [
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: '' },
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
        { name: 'tourId', label: 'OPC Tour ID', type: 'text', defaultValue: '' },
        { name: 'repId', label: 'Sales Rep ID', type: 'text', defaultValue: '' },
        { name: 'timeshareUnitId', label: 'Devremulk Unit', type: 'text', defaultValue: '' },
      ];

    case 'devremulkContractCayma':
      return [
        { name: 'contractId', label: 'Devremülk Contract ID', type: 'text', defaultValue: '' },
        { name: 'memberFullName', label: 'Member Name', type: 'text', defaultValue: '' },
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
        { name: 'senetId', label: 'Senet ID', type: 'text', defaultValue: '' },
        { name: 'debtorName', label: 'Debtor Name', type: 'text', defaultValue: '' },
        { name: 'collectionAmountTry', label: 'Collection Amount (TRY)', type: 'text', defaultValue: '12500.00' },
      ];

    case 'hoaAidatAndAssembly':
      return [
        { name: 'unitNumber', label: 'HOA Unit Number', type: 'text', defaultValue: 'VILLA-102' },
        { name: 'assessmentMonth', label: 'Assessment Month', type: 'text', defaultValue: new Date().toISOString().slice(0, 7) },
        { name: 'aidatFeeTry', label: 'Aidat Fee (TRY)', type: 'text', defaultValue: '3500.00' },
      ];

    case 'rentalPoolMahsup':
      return [
        { name: 'ownerId', label: 'Owner ID', type: 'text', defaultValue: 'OWNER-VILLA-102' },
        { name: 'poolPeriod', label: 'Rental Pool Period', type: 'text', defaultValue: `${new Date().getUTCFullYear()}-Q${Math.floor(new Date().getUTCMonth() / 3) + 1}` },
        { name: 'offsetAmountTry', label: 'Offset Amount (TRY)', type: 'text', defaultValue: '18500.00' },
      ];

    case 'posTouchTerminal':
      return [
        { name: 'checkId', label: 'Check ID', type: 'text', defaultValue: '' },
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
        { name: 'wristbandId', label: 'Wristband UID', type: 'text', defaultValue: '' },
        { name: 'guestName', label: 'Guest Full Name', type: 'text', defaultValue: '' },
        { name: 'topUpAmountTry', label: 'Top-Up Amount (TRY)', type: 'text', defaultValue: '1000.00' },
      ];

    case 'wmsFefoAndButchery':
      return [
        { name: 'batchLotNumber', label: 'Lot Batch Number', type: 'text', defaultValue: `LOT-BEEF-${new Date().toISOString().slice(0, 7)}` },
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
        { name: 'poNumber', label: 'PO Number', type: 'text', defaultValue: '' },
        { name: 'vendorVkn', label: 'Vendor VKN', type: 'text', defaultValue: '' },
        { name: 'acceptedItemsCount', label: 'Accepted Item Count', type: 'text', defaultValue: '25' },
      ];

    case 'spaFiveDGrid':
      return [
        { name: 'appointmentId', label: 'Appointment ID', type: 'text', defaultValue: '' },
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
        { name: 'dossierId', label: 'FTR Dossier ID', type: 'text', defaultValue: '' },
        {
          name: 'passportCountry',
          label: 'Passport Country',
          type: 'select',
          required: true,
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
        { name: 'guardianId', label: 'Guardian ID', type: 'text', defaultValue: '' },
        { name: 'childFullName', label: 'Child Full Name', type: 'text', defaultValue: '' },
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
          defaultValue: defaultUnit,
          options: unitOpts,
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
        { name: 'proposalId', label: 'Proposal ID', type: 'text', defaultValue: '' },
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

export function getInteractiveFieldsForRouter(
  router: CanonicalDomainRouterKey | string,
  procedure: string = 'mutate',
): readonly InteractiveFormField[] {
  return getInteractiveFormFieldsForRouter(router as CanonicalDomainRouterKey, procedure);
}

// ============================================================================
// Default Actor & Screen-to-Router RPC Resolver for Live Hydration
// ============================================================================

export const UNPRIVILEGED_VIEWER_ACTOR: ActorContext = {
  id: 'UNAUTHENTICATED-VIEWER',
  tenantUuid: UNAUTHENTICATED_TENANT_UUID,
  roleCode: 'GUEST_READONLY_VIEWER',
  roleIndex: -1,
  roleBitmask: [0n, 0n, 0n],
  isActive: false,
  sgkVerified: false,
  allowedVknIds: [],
  allowedBlockIds: [],
  allowedOutletIds: [],
  singleActorLimitTry: 0,
};

export function resolveDefaultRpcForScreen(screenCode: string): {
  router: CanonicalDomainRouterKey;
  queryProc: string;
  mutationProc: string;
} {
  const norm = (screenCode ?? '').trim().toUpperCase();

  if (/^RPT-(0[1-9]|[12]\d|3[0-2])$/.test(norm)) {
    return {
      router: 'folioBilling',
      queryProc: 'executeCanonicalReportView',
      mutationProc: 'postFolioCharge',
    };
  }

  switch (norm) {
    // Dept 5: Front Office, Reception, Cashiering & Night Audit
    case 'PMS-01':
    case 'PMS-02':
    case 'PMS-03-OUT':
      return { router: 'pmsTapeChart', queryProc: 'getTapeChartGrid', mutationProc: 'assignRoomAllocation' };
    case 'PMS-03':
    case 'FO-01':
      return { router: 'frontDeskCheckIn', queryProc: 'getCheckedInStays', mutationProc: 'executeFrontDeskCheckIn' };
    case 'PMS-04':
      return { router: 'wristbandWallet', queryProc: 'getWristbandBalance', mutationProc: 'topUpWristbandBalance' };
    case 'PMS-16':
      return { router: 'queueRoom', queryProc: 'getRoomQueueStatus', mutationProc: 'escalateQueuePriority' };
    case 'PMS-05':
    case 'PMS-05A':
    case 'PMS-05-HIST':
    case 'PMS-05-SPL':
    case 'PMS-06':
    case 'PMS-06-CLS':
      return { router: 'folioBilling', queryProc: 'getActiveFolios', mutationProc: 'postFolioCharge' };
    case 'PMS-07':
    case 'PMS-08':
    case 'PMS-17':
      return { router: 'queueRoom', queryProc: 'getRoomQueueStatus', mutationProc: 'escalateQueuePriority' };
    case 'PMS-10':
    case 'PMS-10-IA':
    case 'FIN-02':
      return { router: 'nightAudit', queryProc: 'getNightAuditChecklist', mutationProc: 'executeNightAuditRollover' };

    // Dept 2: Revenue Management (RMS), Pricing & Physical Unit Topology
    case 'PMS-01-CFG':
    case 'PMS-11':
    case 'PMS-12':
    case 'PMS-12-RTE':
    case 'PMS-12-POL':
    case 'PMS-12-CAL':
    case 'PMS-12-FC':
    case 'PMS-12-GRP':
    case 'PMS-12-PKG':
    case 'PMS-12-AGE':
    case 'RMS-01':
    case 'RMS-02':
    case 'RMS-03':
      return { router: 'rmsRateGrid', queryProc: 'getDynamicRateGrid', mutationProc: 'updateRateHurdle' };

    // Dept 3: Central Reservations (CRS), CRO & Voucher Inbox
    case 'CRS-01':
    case 'CRS-02':
    case 'PMS-02-RES':
    case 'PMS-02-DEP':
    case 'PMS-02-WL':
    case 'PMS-14-INB':
    case 'PMS-15':
      return { router: 'reservationCrs', queryProc: 'getReservationsList', mutationProc: 'createReservationBooking' };

    // Dept 6: Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport
    case 'PMS-09':
    case 'GX-10':
    case 'GX-11':
    case 'GX-12':
    case 'GX-13':
    case 'OPS-03A':
      return { router: 'queueRoom', queryProc: 'getRoomQueueStatus', mutationProc: 'escalateQueuePriority' };
    case 'OPS-03B':
      return { router: 'securityGateAnprMuster', queryProc: 'getEmergencyMusterRoll', mutationProc: 'logGateVehiclePassage' };

    // Dept 4: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
    case 'B2B-01':
    case 'B2B-02':
    case 'MICE-01':
    case 'MICE-02':
    case 'MICE-03':
    case 'SLS-01':
    case 'SLS-02':
    case 'PMS-13A':
    case 'PMS-13B':
    case 'PMS-14A':
    case 'PMS-14B':
    case 'PMS-14C':
    case 'PMS-14-SPO':
    case 'PMS-14-CORP':
      return { router: 'b2bTourOperator', queryProc: 'getTourOperatorContracts', mutationProc: 'updateStopSaleRelease' };

    // Dept 16: Operational Finance, City Ledger (AR), Kur Farkı & Cashier
    case 'FIN-01':
    case 'FIN-15':
    case 'FIN-17':
      return { router: 'folioBilling', queryProc: 'getActiveFolios', mutationProc: 'postFolioCharge' };
    case 'FIN-03':
      return { router: 'kurFarkiSettlement', queryProc: 'calculateKurFarkiDrift', mutationProc: 'exportTaxReturnToLogo' };
    case 'FIN-04':
    case 'FIN-05':
    case 'FIN-06':
    case 'FIN-12':
    case 'FIN-12A':
    case 'FIN-13':
    case 'FIN-16':
      return { router: 'cityLedgerAr', queryProc: 'getCityLedgerBalances', mutationProc: 'generateBatchAgencyInvoice' };
    case 'FIN-07':
    case 'FIN-07-KF':
    case 'FIN-08':
    case 'FIN-09':
    case 'FIN-10':
      return { router: 'kurFarkiSettlement', queryProc: 'calculateKurFarkiDrift', mutationProc: 'postKurFarkiInvoice' };

    // Dept 1 & Statutory Integration Outbox
    case 'EXEC-06A':
    case 'EXEC-06B':
    case 'EXEC-10':
      return { router: 'logoAndGibOutbox', queryProc: 'getOutboxQueueStatus', mutationProc: 'retryFailedOutboxVoucher' };
    case 'EXEC-03':
    case 'EXEC-04A':
    case 'EXEC-04B':
    case 'EXEC-04C':
    case 'EXEC-05':
    case 'EXEC-11':
    case 'EXEC-12':
    case 'EXEC-13':
    case 'EXEC-14':
    case 'OPS-00':
      return { router: 'execGovernanceMakerChecker', queryProc: 'getPendingMakerCheckerQueues', mutationProc: 'approveMakerCheckerProposal' };
    case 'EXEC-01':
    case 'EXEC-01A':
    case 'EXEC-01B':
    case 'EXEC-02':
    case 'EXEC-07':
    case 'EXEC-08':
    case 'EXEC-09':
    case 'RPT-STUDIO':
      return { router: 'step7IntelligenceAndGodView', queryProc: 'getOmniscientGodViewFrame', mutationProc: 'triggerLayer2NightlySweep' };

    // Dept 15: Timeshare (Devremülk), Vacation Club & HOA (Site Yönetimi)
    case 'TS-01':
    case 'TS-02':
    case 'TS-03':
    case 'TS-13':
    case 'TS-14':
      return { router: 'timeshareTourCark', queryProc: 'getCarkRotationStatus', mutationProc: 'assignTourToCarkRep' };
    case 'TS-04':
    case 'TS-04-CAY':
    case 'TS-05':
    case 'TS-06':
    case 'TS-07':
    case 'TS-08A':
      return { router: 'devremulkContractCayma', queryProc: 'getCaymaDossierStatus', mutationProc: 'processContractCaymaNotice' };
    case 'TS-08':
    case 'TS-08B':
    case 'TS-09':
      return { router: 'hoaAidatAndAssembly', queryProc: 'getHoaBudgetTally', mutationProc: 'postMonthlyAidatAssessment' };
    case 'TS-10':
      return { router: 'rentalPoolMahsup', queryProc: 'getRentalPoolPerformance', mutationProc: 'executeAidatMahsupOffset' };
    case 'TS-11':
    case 'TS-12':
      return { router: 'senetVault', queryProc: 'getSenetPortfolioOverview', mutationProc: 'registerSenetCollection' };

    // Dept 9 & 10: Food & Beverage Service & Kitchen Production
    case 'FNB-01':
    case 'FNB-01-PAY':
    case 'FNB-03':
    case 'FNB-05':
    case 'FNB-06':
    case 'FNB-07':
    case 'FNB-08':
    case 'FNB-09':
    case 'FNB-10':
    case 'FNB-11':
    case 'FNB-12':
    case 'FNB-13':
      return { router: 'posTouchTerminal', queryProc: 'getOutletActiveChecks', mutationProc: 'closeAdisyonCheckToFolio' };
    case 'FNB-02':
    case 'FNB-04':
    case 'FNB-14':
    case 'WMS-07':
    case 'WMS-10':
      return { router: 'kitchenCourseKds', queryProc: 'getKdsActiveOrders', mutationProc: 'bumpKdsTicketCourseState' };

    // Dept 18: Guest Self-Service Channels & Digital Content Studio
    case 'APP-01':
    case 'APP-02':
    case 'APP-03':
    case 'APP-04':
    case 'APP-05':
    case 'APP-06':
    case 'APP-08':
    case 'CMS-01':
      return { router: 'wristbandWallet', queryProc: 'getWristbandBalance', mutationProc: 'topUpWristbandBalance' };

    // Dept 14: Procurement, Central Warehouse (WMS), Receiving & Cost Control
    case 'WMS-02':
    case 'WMS-03':
    case 'WMS-09B':
      return { router: 'blindReceivingThreeWayMatch', queryProc: 'getPendingPurchaseOrders', mutationProc: 'confirmBlindReceivingGoods' };
    case 'WMS-01':
    case 'WMS-01A':
    case 'WMS-01B':
    case 'WMS-04':
    case 'WMS-05':
    case 'WMS-06':
    case 'WMS-08':
    case 'WMS-09A':
    case 'WMS-11':
    case 'WMS-12':
    case 'WMS-13':
      return { router: 'wmsFefoAndButchery', queryProc: 'getExpiringLotsReport', mutationProc: 'recordButcheryYieldBreakdown' };

    // Dept 11 & 12: Thermal Spa, Private Baths & Medical FTR Clinic (13/l)
    case 'SPA-01':
    case 'SPA-02':
    case 'SPA-03':
    case 'SPA-07':
    case 'SPA-08':
    case 'SPA-09':
    case 'SPA-10':
    case 'SPA-11':
    case 'SPA-12':
    case 'SPA-13':
      return { router: 'spaFiveDGrid', queryProc: 'getSpaAvailableSlots', mutationProc: 'bookSpaTreatment' };
    case 'SPA-04':
    case 'SPA-04B':
    case 'MED-01':
    case 'MED-02':
    case 'MED-03':
    case 'MED-04':
      return { router: 'ftrClinic13l', queryProc: 'getHealthTourismDossier', mutationProc: 'approveKdvk13lExemption' };
    case 'SPA-05':
    case 'SPA-06':
      return { router: 'aileBanyosuTurnaround', queryProc: 'getTurnaroundSchedule', mutationProc: 'completeBathCleaningTurnaround' };

    // Dept 13: Recreation, Kids Club, Adventure Park & Kiosks
    case 'GX-01':
    case 'GX-02':
    case 'GX-03':
    case 'GX-04':
    case 'GX-05':
    case 'GX-06':
    case 'GX-07':
    case 'GX-09':
    case 'GX-15':
    case 'GX-16':
    case 'REC-01':
    case 'REC-02':
    case 'REC-03':
    case 'REC-04':
    case 'REC-05':
    case 'REC-06':
    case 'KSK-01':
    case 'KSK-02':
    case 'KSK-03':
    case 'KSK-04':
      return { router: 'turnstileAndKidsClub', queryProc: 'getFacilityOccupancyRate', mutationProc: 'registerKidsClubCheckIn' };

    // Dept 7: Housekeeping & Room Inventory
    case 'OPS-01':
    case 'OPS-02':
    case 'OPS-03':
    case 'OPS-04':
    case 'OPS-06':
    case 'OPS-07':
    case 'OPS-08':
    case 'OPS-09':
      return { router: 'hkEffortCredit', queryProc: 'getHousekeeperWorkBoard', mutationProc: 'updateRoomHousekeepingStatus' };

    // Dept 8: Engineering, CMMS, Preventive Maintenance & Energy
    case 'OPS-05':
    case 'OPS-05-OOO':
    case 'OPS-05-PM':
    case 'OPS-05-LEG':
    case 'OPS-05-NRG':
    case 'OPS-05-PTW':
    case 'OPS-05-FLT':
    case 'OPS-05-GRD':
    case 'OPS-10':
    case 'ENG-01':
    case 'ENG-02':
    case 'ENG-03':
    case 'ENG-04':
    case 'ENG-05':
    case 'ENG-06':
    case 'ENG-07':
      return { router: 'cmmsAndLegionella', queryProc: 'getLegionellaTelemetry', mutationProc: 'createMaintenanceWorkOrder' };

    // Dept 9-10: Contextual F&B Waste & Allergen Drawers
    case 'FNB-04-WST':
    case 'FNB-08-ALG':
      return { router: 'kitchenCourseKds', queryProc: 'getKdsActiveOrders', mutationProc: 'advanceCourseFiring' };

    // Dept 12: Medical FTR Contextual Drawers
    case 'MED-05':
      return { router: 'ftrClinic13l', queryProc: 'getHealthTourismDossier', mutationProc: 'approveKdvk13lExemption' };

    // Dept 14: Procurement & WMS Contextual Drawers
    case 'WMS-01-RFQ':
      return { router: 'blindReceivingThreeWayMatch', queryProc: 'getPendingPurchaseOrders', mutationProc: 'confirmBlindReceivingGoods' };
    case 'WMS-05-CNT':
    case 'WMS-06-DSP':
      return { router: 'wmsFefoAndButchery', queryProc: 'getExpiringLotsReport', mutationProc: 'depleteFefoLot' };

    // Dept 15: Devremülk & HOA Contextual Drawers
    case 'TS-02-CRK':
      return { router: 'timeshareTourCark', queryProc: 'getCarkQueueStatus', mutationProc: 'assignTourToCarkRep' };
    case 'TS-03-TAPU':
      return { router: 'devremulkContractCayma', queryProc: 'getCaymaDossierStatus', mutationProc: 'processContractCaymaNotice' };
    case 'TS-06-RCI':
      return { router: 'rentalPoolMahsup', queryProc: 'getRentalPoolBalance', mutationProc: 'executeAidatMahsupOffset' };
    case 'TS-11-PRT':
      return { router: 'hoaAidatAndAssembly', queryProc: 'getHoaAidatBalance', mutationProc: 'postMonthlyAidatAssessment' };

    // Dept 16: Finance Contextual Drawers
    case 'FIN-03-REC':
    case 'FIN-11-TAX':
      return { router: 'kurFarkiSettlement', queryProc: 'calculateKurFarkiDrift', mutationProc: 'exportTaxReturnToLogo' };
    case 'FIN-05-DSP':
    case 'FIN-08-CON':
      return { router: 'cityLedgerAr', queryProc: 'getCityLedgerAging', mutationProc: 'generateBatchAgencyInvoice' };

    // Dept 18: SuperApp Contextual Drawers
    case 'APP-07':
      return { router: 'reservationCrs', queryProc: 'fetchReservation', mutationProc: 'syncIysConsentLedger' };

    // Dept 20: Direct IBE Contextual Drawers
    case 'IBE-02':
    case 'IBE-03':
      return { router: 'reservationCrs', queryProc: 'fetchReservation', mutationProc: 'createReservationBooking' };

    // Dept 19: Security, Gate Control & Infirmary
    case 'SEC-01':
    case 'SEC-01A':
    case 'SEC-02':
    case 'SEC-03':
    case 'SEC-04':
    case 'SEC-05':
    case 'SEC-06':
      return { router: 'securityGateAnprMuster', queryProc: 'getEmergencyMusterRoll', mutationProc: 'logGateVehiclePassage' };

    // Dept 17: Human Resources & Payroll
    case 'HR-01':
    case 'HR-02':
    case 'HR-03':
    case 'HR-03A':
    case 'HR-03B':
    case 'HR-04':
    case 'HR-05':
    case 'HR-07':
    case 'HR-08':
    case 'HR-09':
    case 'HR-10':
    case 'HR-11':
    case 'HR-12':
      return { router: 'hrDenklestirmeAndSgk', queryProc: 'getStaffDenklestirmeBalance', mutationProc: 'verifySgkShiftClockIn' };

    // Dept 20: Direct IBE Web Commerce, Extranet & Marketing
    case 'WEB-01':
    case 'WEB-02':
    case 'WEB-03':
    case 'MKT-01':
    case 'MKT-02':
    case 'MKT-03':
    case 'MKT-04':
      return { router: 'step7IntelligenceAndGodView', queryProc: 'getOmniscientGodViewFrame', mutationProc: 'triggerLayer2NightlySweep' };

    default:
      throw new Error(`UNMAPPED_WORKSPACE_SCREEN: ${norm || '<EMPTY>'}`);
  }
}

// ============================================================================
// Live Screen State Snapshot Query
// ============================================================================

export function queryLiveScreenStateSnapshot(
  screenCode?: string,
  routerOrActor?: CanonicalDomainRouterKey | ActorContext,
  queryProcedureOrTenantId?: string,
  mutationProcedure?: string,
  actor?: ActorContext,
  tenantId?: string,
): LiveScreenStateSnapshot {
  const resolvedScreenCode = (screenCode ?? 'PMS-01').trim().toUpperCase() || 'PMS-01';

  let actualRouter: CanonicalDomainRouterKey;
  let actualQueryProc: string;
  let actualMutationProc: string;
  let actualActor: ActorContext;
  let actualTenantId: string;

  if (
    typeof routerOrActor === 'string' &&
    typeof queryProcedureOrTenantId === 'string' &&
    typeof mutationProcedure === 'string'
  ) {
    actualRouter = routerOrActor as CanonicalDomainRouterKey;
    actualQueryProc = queryProcedureOrTenantId;
    actualMutationProc = mutationProcedure;
    actualActor = actor ?? UNPRIVILEGED_VIEWER_ACTOR;
    actualTenantId = tenantId ?? 'default-tenant';
  } else {
    if (typeof routerOrActor === 'object' && routerOrActor !== null) {
      actualActor = routerOrActor as ActorContext;
    } else {
      actualActor = UNPRIVILEGED_VIEWER_ACTOR;
    }
    actualTenantId =
      typeof queryProcedureOrTenantId === 'string' ? queryProcedureOrTenantId : 'default-tenant';

    const defaultRpc = resolveDefaultRpcForScreen(resolvedScreenCode);
    actualRouter = defaultRpc.router;
    actualQueryProc = defaultRpc.queryProc;
    actualMutationProc = defaultRpc.mutationProc;
  }

  const pgSnapshot = getCachedLivePgSnapshot(actualTenantId);
  const synchronizer = getRouterStateSynchronizer(actualTenantId);
  const resortDb = getDefaultStatefulResortDb(actualTenantId);

  const immutableUnits = pgSnapshot?.viewUnits
    ? Object.values(pgSnapshot.viewUnits)
    : Array.from(synchronizer.state.units.values());
  const immutableReservations = pgSnapshot?.viewReservations
    ? Object.values(pgSnapshot.viewReservations)
    : Array.from(synchronizer.state.liveReservations.values());

  // Compute live department summary strictly from immutable PG snapshot views when present
  let vacantUnitsCount = 0;
  let occupiedUnitsCount = 0;
  let reservedUnitsCount = 0;

  for (const unit of immutableUnits) {
    const occ = String(unit['foOccupancyStatus'] ?? 'VACANT');
    if (occ === 'OCCUPIED') {
      occupiedUnitsCount += 1;
    } else if (occ === 'RESERVED') {
      reservedUnitsCount += 1;
    } else {
      vacantUnitsCount += 1;
    }
  }

  const departmentSummary: LiveDepartmentSummary = {
    vacantUnitsCount,
    occupiedUnitsCount,
    reservedUnitsCount,
    openReservationsCount: pgSnapshot
      ? (pgSnapshot.reservationPagination?.totalCount ?? immutableReservations.length)
      : synchronizer.state.liveReservations.size,
    activeStaysCount: pgSnapshot ? pgSnapshot.stayOccupants.length : synchronizer.state.checkedInStays.length,
    openFoliosCount: pgSnapshot ? pgSnapshot.folioSummaries.length : synchronizer.state.liveFolios.size,
    posChecksCount: synchronizer.state.livePosChecks.size,
    kdsTicketsCount: synchronizer.state.liveKdsTickets.size,
    hkTasksCount: pgSnapshot ? pgSnapshot.hkTasks.length : synchronizer.state.liveWorkBoard.length,
    spaAppointmentsCount: synchronizer.state.liveBookedAppointments.length,
    senetNotesCount: synchronizer.state.liveSenetNotes.size,
    outboxEventsCount: pgSnapshot ? pgSnapshot.outboundMessages.length : synchronizer.state.liveOutboxItems.length,
  };

  // Synchronously execute query handler (or canonical report engine for RPT-01..RPT-32)
  let liveRouterData: Record<string, unknown> = {};
  if (actualQueryProc === 'executeCanonicalReportView' && /^RPT-(0[1-9]|[12]\d|3[0-2])$/.test(resolvedScreenCode)) {
    try {
      let folioDebit = Money.zero('TRY');
      if (pgSnapshot) {
        for (const f of pgSnapshot.folioSummaries) {
          const parsed = Number(String(f.balance_try ?? '0').replace(/,/g, ''));
          if (Number.isFinite(parsed) && parsed > 0) {
            folioDebit = folioDebit.add(Money.from(parsed.toFixed(2), 'TRY'));
          }
        }
      } else {
        for (const f of synchronizer.state.liveFolios.values()) {
          for (const w of f.windows ?? []) {
            const parsed = Number(String(w.balanceTry ?? '0').replace(/,/g, ''));
            if (Number.isFinite(parsed) && parsed > 0) {
              folioDebit = folioDebit.add(Money.from(parsed.toFixed(2), 'TRY'));
            }
          }
        }
      }
      const totalRooms = Math.max(immutableUnits.length, 1);
      const reportExec = executeCanonicalReportView(resolvedScreenCode, {
        tenantId: actualTenantId,
        businessDate:
          pgSnapshot?.nightAuditState?.currentBusinessDate ??
          synchronizer.state.businessDate ??
          new Date().toISOString().slice(0, 10),
        liveState: {
          physicalRoomsCount: totalRooms,
          oooRoomsCount: 0,
          oosRoomsCount: 0,
          soldRoomNights: occupiedUnitsCount,
          netRoomRevenueTry: folioDebit.amount.toFixed(2),
          totalNetRevenueTry: folioDebit.amount.toFixed(2),
          departmentalProfitTry: folioDebit.amount.toFixed(2),
          undistributedOperatingExpensesTry: '0.00',
          totalFolioDebitTry: folioDebit.amount.toFixed(2),
          totalFolioCreditTry: folioDebit.amount.toFixed(2),
          openPosChecksCount: synchronizer.state.livePosChecks.size,
          spaAppointmentsCount: synchronizer.state.liveBookedAppointments.length,
          electricityKwh: 0,
          waterLiters: 0,
          geothermalMwh: 0,
        },
      });
      liveRouterData = {
        reportCode: resolvedScreenCode,
        familyCode: reportExec.reportCode,
        familyName: reportExec.familyName,
        departmentName: reportExec.departmentName,
        reportRows: reportExec.rows,
        summaryTotals: reportExec.summaryTotals,
        generatedAtIso: reportExec.generatedAtIso,
      };
    } catch {
      // Fall back to synchronizer collections below
    }
  } else {
    const routerHandlers = DOMAIN_ROUTER_HANDLERS[actualRouter];
    const queryHandler = routerHandlers?.[actualQueryProc];

    if (typeof queryHandler === 'function') {
      try {
        const ctx: RpcExecutionContext = {
          rpcId: `q_${resolvedScreenCode}_${Date.now()}`,
          router: actualRouter,
          procedure: actualQueryProc,
          callType: 'QUERY',
          actor: actualActor,
        };
        const queryRes = queryHandler({ tenantId: actualTenantId, screenCode: resolvedScreenCode }, ctx);
        if (queryRes && typeof (queryRes as Promise<unknown>).then === 'function') {
          void (queryRes as Promise<unknown>).catch(() => {
            // Async query handlers cannot resolve synchronously inside SSR snapshot hydration
          });
        } else if (queryRes && typeof queryRes === 'object') {
          liveRouterData = { ...(queryRes as Record<string, unknown>) };
        }
      } catch {
        // Fallback cleanly to synchronizer state
      }
    }
  }

  // Ensure key collections are present in liveRouterData from immutable snapshot views
  if (!liveRouterData['units']) {
    liveRouterData['units'] = immutableUnits;
  }
  if (!liveRouterData['liveAllocations']) {
    liveRouterData['liveAllocations'] = pgSnapshot ? [] : synchronizer.state.liveAllocations;
  }
  if (!liveRouterData['liveReservations']) {
    liveRouterData['liveReservations'] = immutableReservations;
  }
  if (!liveRouterData['checkedInStays']) {
    liveRouterData['checkedInStays'] = pgSnapshot ? pgSnapshot.stayOccupants : synchronizer.state.checkedInStays;
  }
  if (!liveRouterData['liveFolios']) {
    liveRouterData['liveFolios'] = pgSnapshot ? pgSnapshot.folioSummaries : Array.from(synchronizer.state.liveFolios.values());
  }
  if (!liveRouterData['livePostedLineItems']) {
    liveRouterData['livePostedLineItems'] = pgSnapshot ? pgSnapshot.folioEntries : synchronizer.state.livePostedLineItems;
  }
  if (!liveRouterData['livePosChecks']) {
    liveRouterData['livePosChecks'] = Array.from(synchronizer.state.livePosChecks.values());
  }
  if (!liveRouterData['liveKdsTickets']) {
    liveRouterData['liveKdsTickets'] = Array.from(synchronizer.state.liveKdsTickets.values());
  }
  if (!liveRouterData['liveOutboxItems']) {
    liveRouterData['liveOutboxItems'] = pgSnapshot ? pgSnapshot.outboundMessages : synchronizer.state.liveOutboxItems;
  }
  if (!liveRouterData['liveWorkBoard']) {
    liveRouterData['liveWorkBoard'] = pgSnapshot ? pgSnapshot.hkTasks : synchronizer.state.liveWorkBoard;
  }
  if (!liveRouterData['liveQueueCards']) {
    liveRouterData['liveQueueCards'] = Array.from(synchronizer.state.liveQueueCards.values());
  }

  const businessDate =
    pgSnapshot?.nightAuditState?.currentBusinessDate ??
    synchronizer.state.businessDate ??
    resortDb?.businessDate ??
    new Date().toISOString().slice(0, 10);
  const liveUnitCodes = pgSnapshot?.facilityTopology?.units?.map((u) => u.unit_number) ?? [];
  const interactiveFormFields = getInteractiveFormFieldsForRouter(actualRouter, actualMutationProc, liveUnitCodes);

  return {
    screenCode: resolvedScreenCode,
    router: actualRouter,
    queryProcedure: actualQueryProc,
    mutationProcedure: actualMutationProc,
    liveStateRevision: synchronizer.liveStateRevision,
    businessDate,
    departmentSummary,
    liveRouterData,
    interactiveFormFields,
    tenantId: actualTenantId,
    facilityTopology: pgSnapshot?.facilityTopology ?? null,
    propertyProfile: pgSnapshot?.propertyProfile ?? null,
    pgTables: pgSnapshot?.pgTables ?? {},
    otaConnections: pgSnapshot?.otaConnections ?? [],
    otaSkuMappings: pgSnapshot?.otaSkuMappings ?? [],
    dailyRates: pgSnapshot?.dailyRates ?? [],
    guestProfiles: pgSnapshot?.guestProfiles ?? [],
    pgReservations: pgSnapshot?.pgReservations ?? [],
    ...(pgSnapshot?.reservationPagination ? { reservationPagination: pgSnapshot.reservationPagination } : {}),
    folioSummaries: pgSnapshot?.folioSummaries ?? [],
    folioEntries: pgSnapshot?.folioEntries ?? [],
    ...(pgSnapshot?.folioEntryPagination ? { folioEntryPagination: pgSnapshot.folioEntryPagination } : {}),
    nightAuditState: pgSnapshot?.nightAuditState ?? { currentBusinessDate: businessDate, runs: [] },
    nightAuditPreCheck: pgSnapshot?.nightAuditPreCheck ?? null,
    managementFlash: pgSnapshot?.managementFlash ?? null,
    ...(pgSnapshot?.spaWorkbenchSnapshot ? { spaWorkbenchSnapshot: pgSnapshot.spaWorkbenchSnapshot } : {}),
    ...(pgSnapshot?.cityLedgerAging !== undefined ? { cityLedgerAging: pgSnapshot.cityLedgerAging } : {}),
    ...(pgSnapshot?.cashierWorkbench !== undefined ? { cashierWorkbench: pgSnapshot.cashierWorkbench } : {}),
    ...(pgSnapshot?.depositQueue !== undefined ? { depositQueue: pgSnapshot.depositQueue } : {}),
    ...(pgSnapshot?.rmsPaceReport !== undefined ? { rmsPaceReport: pgSnapshot.rmsPaceReport } : {}),
    ...(pgSnapshot?.rmsBarRules !== undefined ? { rmsBarRules: pgSnapshot.rmsBarRules } : {}),
    ...(pgSnapshot?.rmsBarRecommendations !== undefined ? { rmsBarRecommendations: pgSnapshot.rmsBarRecommendations } : {}),
    ...(pgSnapshot?.b2bAllotments ? { b2bAllotments: pgSnapshot.b2bAllotments } : {}),
    hkTasks: pgSnapshot?.hkTasks ?? [],
    cmmsWorkOrders: pgSnapshot?.cmmsWorkOrders ?? [],
    staffUsers: pgSnapshot?.staffUsers ?? [],
    auditEvents: pgSnapshot?.auditEvents ?? [],
    folioInvoices: pgSnapshot?.folioInvoices ?? [],
    outboundMessages: pgSnapshot?.outboundMessages ?? [],
    ...(pgSnapshot?.viewUnits ? { viewUnits: pgSnapshot.viewUnits } : {}),
    ...(pgSnapshot?.viewReservations ? { viewReservations: pgSnapshot.viewReservations } : {}),
    ...(pgSnapshot?.snapshotError !== undefined ? { snapshotError: pgSnapshot.snapshotError } : {}),
    stayOccupants: pgSnapshot?.stayOccupants ?? [],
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
      class="live-stateful-workbench live-stateful-screen-workbench"
    >
      {/* 1. Live Resort State Telemetry Header */}
      <div class="live-telemetry-header">
        <div class="telemetry-badges-row">
          <span data-testid="live-state-revision-badge" class="badge-revision">
            Live Synced · #{snapshot.liveStateRevision}
          </span>
          <span
            data-testid="live-workbench-revision-badge"
            data-live-revision={String(snapshot.liveStateRevision)}
            class="badge-revision badge-revision-workbench"
            style="display:none;"
          >
            Sync #{snapshot.liveStateRevision}
          </span>
          <span data-testid="live-business-date-badge" class="badge-bizdate">
            Business Date: {snapshot.businessDate}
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
          class="interactive-rpc-form live-workbench-mutation-form"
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
                      required={field.required ? true : undefined}
                    >
                      {!field.defaultValue ? (
                        <option value="" selected={true}>
                          —
                        </option>
                      ) : null}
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
                    value={field.defaultValue ?? ''}
                    data-testid={`rpc-field-${field.name}`}
                    class="form-input-control"
                    required={field.required ? true : undefined}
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
              class="submit-rpc-btn live-workbench-submit-btn"
            >
              Commit Live {router}.{mutationProcedure} Mutation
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

        {/* Full Structured Domain Tables for All Remaining 24 Domain Routers (Zero JSON Truncation) */}
        {router !== 'pmsTapeChart' &&
          router !== 'frontDeskCheckIn' &&
          router !== 'folioBilling' &&
          router !== 'logoAndGibOutbox' &&
          router !== 'posTouchTerminal' &&
          router !== 'kitchenCourseKds' &&
          router !== 'reservationCrs' && (
            <div class="inspector-section" data-testid={`structured-router-inspector-${router}`}>
              <h4 class="section-title">Structured Domain Ledger: {router}</h4>
              {renderStructuredRouterDomainTable(router, snapshot)}
              {renderLiveDomainRecordsTable(screenCode, snapshot)}
            </div>
          )}
      </div>
    </section>
  );
};

// ============================================================================
// Structured Multi-Column Domain Table Renderer for All 31 Domain Routers
// ============================================================================

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return '-';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint') {
    return String(val);
  }
  if (Array.isArray(val)) {
    return val
      .map((item) =>
        typeof item === 'object' && item !== null
          ? Object.entries(item as Record<string, unknown>)
              .map(([k, v]) => `${k}: ${formatCellValue(v)}`)
              .join(' | ')
          : String(item),
      )
      .join('; ');
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof (obj as { format?: () => string }).format === 'function') {
      return (obj as { format: () => string }).format();
    }
    return Object.entries(obj)
      .map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? String((v as Record<string, unknown>)['id'] ?? (v as Record<string, unknown>)['status'] ?? '[Record]') : String(v ?? '-')}`)
      .join(' · ');
  }
  return String(val);
}

export function renderStructuredRouterDomainTable(
  router: CanonicalDomainRouterKey,
  snapshot: LiveScreenStateSnapshot,
): VNode {
  const data = snapshot.liveRouterData ?? {};
  const arrayEntries = Object.entries(data).filter(([, v]) => Array.isArray(v) && (v as unknown[]).length > 0);

  if (arrayEntries.length > 0) {
    const [collectionKey, rawRows] = arrayEntries[0] as [string, Array<Record<string, unknown>>];
    const rows = rawRows.filter((r) => typeof r === 'object' && r !== null);
    if (rows.length > 0) {
      const columns = Array.from(
        rows.reduce((acc, row) => {
          for (const k of Object.keys(row)) {
            if (acc.size < 6) acc.add(k);
          }
          return acc;
        }, new Set<string>()),
      );
      return (
        <table class="live-data-table" data-testid={`router-records-table-${router}`} data-collection={collectionKey}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col}>{col}</th>
              ))}
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const rowId = String(
                row['id'] ??
                  row['reservationId'] ??
                  row['unitId'] ??
                  row['contractId'] ??
                  row['lotId'] ??
                  row['appointmentId'] ??
                  row['ticketId'] ??
                  row['workOrderId'] ??
                  `${router}-${idx + 1}`,
              );
              return (
                <tr key={rowId} data-testid={`router-row-${router}-${rowId}`}>
                  {columns.map((col) => (
                    <td key={col} class="cell-field-val">
                      {formatCellValue(row[col])}
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      class="btn btn-secondary"
                      data-action={`inspect-${router}-row`}
                      data-screen-code={snapshot.screenCode}
                      data-entity-id={rowId}
                    >
                      Inspect ({rowId})
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      );
    }
  }

  const scalarAndObjectEntries = Object.entries(data);
  return (
    <table class="live-data-table" data-testid={`router-records-table-${router}`}>
      <thead>
        <tr>
          <th>Domain Field ({router})</th>
          <th>Structured Live Value</th>
          <th>Procedure Binding</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {scalarAndObjectEntries.map(([key, value]) => (
          <tr key={key} data-testid={`router-field-row-${router}-${key}`}>
            <td class="cell-field-key">{key}</td>
            <td class="cell-field-val">{formatCellValue(value)}</td>
            <td>
              <code>
                {router}.{snapshot.mutationProcedure}
              </code>
            </td>
            <td>
              <button
                type="button"
                class="btn btn-secondary"
                data-action={`sync-${router}-${key}`}
                data-screen-code={snapshot.screenCode}
                data-field-key={key}
              >
                Sync Field
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ============================================================================
// Live Domain Records Ledger Table Component / Helper
// ============================================================================

/**
 * Renders a compact, semantic HTML table displaying live entities from
 * StatefulRouterSynchronizer state (units, reservations, folios, POS checks, HK tasks).
 */
export function renderLiveDomainRecordsTable(
  screenCodeOrLiveState?: string | LiveScreenStateSnapshot,
  maybeSnapshot?: LiveScreenStateSnapshot,
): VNode | null {
  const snapshot =
    typeof screenCodeOrLiveState === 'string'
      ? (maybeSnapshot ?? queryLiveScreenStateSnapshot(screenCodeOrLiveState))
      : (screenCodeOrLiveState ?? maybeSnapshot ?? queryLiveScreenStateSnapshot('PMS-01'));
  const resolvedTenant = snapshot.tenantId ?? 'default-tenant';
  const synchronizer = getRouterStateSynchronizer(resolvedTenant);
  const state = synchronizer.state;

  const units = snapshot.viewUnits
    ? Object.values(snapshot.viewUnits).map((u) => ({
        unitId: String(u['unitId'] ?? ''),
        unitNumber: String(u['unitNumber'] ?? ''),
        foOccupancyStatus: String(u['foOccupancyStatus'] ?? 'VACANT'),
        hkConditionStatus: String(u['hkConditionStatus'] ?? 'INSPECTED'),
        role: String(u['role'] ?? 'STANDALONE_UNIT'),
        categoryCode: String(u['categoryCode'] ?? ''),
      }))
    : Array.from(state.units.values());
  const reservations = snapshot.viewReservations
    ? Object.values(snapshot.viewReservations)
    : Array.from(state.liveReservations.values());
  const folios = Array.from(state.liveFolios.values());
  const posChecks = Array.from(state.livePosChecks.values());
  const hkTasks = state.liveWorkBoard;

  return (
    <div
      data-testid={`primary-screen-live-ledger-container-${snapshot.screenCode}`}
      class="primary-screen-live-ledger-container"
    >
      <table
        data-testid={`primary-screen-live-ledger-${snapshot.screenCode}`}
        data-revision={String(snapshot.liveStateRevision)}
        class="primary-screen-live-ledger-table"
      >
        <caption data-testid="live-ledger-caption">
          Live Domain Ledger &mdash; {snapshot.screenCode}
        </caption>
        <thead>
          <tr>
            <th>Domain Entity</th>
            <th>Primary Identifier</th>
            <th>Operational Status</th>
            <th>Secondary Details / Ledger Balance</th>
          </tr>
        </thead>
        <tbody>
          {/* Live Units */}
          {units.map((u) => (
            <tr
              key={`unit-${u.unitId}`}
              data-testid={`live-unit-row-${u.unitId}`}
              data-unit-id={u.unitId}
              data-fo-status={u.foOccupancyStatus}
              data-hk-status={u.hkConditionStatus}
            >
              <td>
                <span class="entity-type-badge">UNIT</span>
              </td>
              <td>
                <strong>unitId: {u.unitId}</strong> ({u.unitNumber})
              </td>
              <td>
                foStatus: <span class="fo-status">{u.foOccupancyStatus}</span> | hkStatus:{' '}
                <span class="hk-status">{u.hkConditionStatus}</span>
              </td>
              <td>
                Role: {u.role} &middot; Cat: {u.categoryCode}
              </td>
            </tr>
          ))}

          {/* Live Reservations */}
          {reservations.map((r, idx) => {
            const resId = String(r['reservationId'] ?? `RES-${idx}`);
            const guestName = String(r['guestName'] ?? 'Guest');
            const status = String(r['reservationStatus'] ?? r['status'] ?? 'CONFIRMED');
            return (
              <tr
                key={`res-${resId}`}
                data-testid={`live-res-row-${resId}`}
                data-reservation-id={resId}
                data-guest-name={guestName}
                data-status={status}
              >
                <td>
                  <span class="entity-type-badge">RESERVATION</span>
                </td>
                <td>
                  <strong>reservationId: {resId}</strong>
                </td>
                <td>
                  status: <span class="res-status">{status}</span>
                </td>
                <td>
                  guestName: <span>{guestName}</span>
                </td>
              </tr>
            );
          })}

          {/* Live Folios */}
          {folios.map((f) => {
            const rawMoney = f.totalBalanceMoney as unknown as {
              minorUnits?: bigint;
              amountMinor?: bigint;
              toMinorUnits?: () => bigint;
            } | undefined;
            const balanceMinor =
              rawMoney?.minorUnits ??
              rawMoney?.amountMinor ??
              (typeof rawMoney?.toMinorUnits === 'function' ? rawMoney.toMinorUnits() : 0n);
            return (
              <tr
                key={`folio-${f.folioId}`}
                data-testid={`live-folio-row-${f.folioId}`}
                data-folio-id={f.folioId}
                data-balance-minor={String(balanceMinor)}
              >
                <td>
                  <span class="entity-type-badge">FOLIO</span>
                </td>
                <td>
                  <strong>folioId: {f.folioId}</strong>
                </td>
                <td>
                  Windows: {f.windows?.length ?? 0}
                </td>
                <td>
                  balanceMinor: <span>{String(balanceMinor)}</span> (TRY)
                </td>
              </tr>
            );
          })}

          {/* Live POS Checks */}
          {posChecks.map((c, idx) => {
            const checkId = String(c['checkId'] ?? `CHK-${idx}`);
            const tableNum = String(c['tableNumber'] ?? '-');
            const status = String(c['settledStatus'] ?? c['status'] ?? 'OPEN');
            return (
              <tr
                key={`pos-${checkId}`}
                data-testid={`live-pos-row-${checkId}`}
                data-check-id={checkId}
                data-status={status}
              >
                <td>
                  <span class="entity-type-badge">POS_CHECK</span>
                </td>
                <td>
                  <strong>checkId: {checkId}</strong> (Table {tableNum})
                </td>
                <td>
                  status: <span class="pos-status">{status}</span>
                </td>
                <td>
                  Covers: {String(c['covers'] ?? 1)}
                </td>
              </tr>
            );
          })}

          {/* Live HK Tasks */}
          {hkTasks.map((t, idx) => {
            const taskId = String(t['taskId'] ?? t['roomNumber'] ?? `HK-TASK-${idx}`);
            const roomNumber = String(t['roomNumber'] ?? '-');
            const stage = String(t['stage'] ?? t['status'] ?? 'INSPECTED');
            return (
              <tr
                key={`hk-${taskId}`}
                data-testid={`live-hk-row-${taskId}`}
                data-task-id={taskId}
                data-status={stage}
              >
                <td>
                  <span class="entity-type-badge">HK_TASK</span>
                </td>
                <td>
                  <strong>taskId: {taskId}</strong> (Room {roomNumber})
                </td>
                <td>
                  stage: <span class="hk-stage">{stage}</span>
                </td>
                <td>
                  Attendant: {String(t['attendantName'] ?? t['housekeeperName'] ?? 'Unassigned')}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} data-testid="live-ledger-revision-counter">
              Live Revision Counter: <strong>{snapshot.liveStateRevision}</strong>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
