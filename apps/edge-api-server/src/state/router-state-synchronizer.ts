import { Money, toDecimal, allocateKurusWaterfall } from '@panoptesh/kernel';
import type { CanonicalDomainRouterKey, RpcExecutionContext } from '../routers/domain-routers.js';
import {
  getStatefulResortDatabase,
  resetStatefulResortDatabases,
  type StatefulResortOperationalDatabase,
} from './stateful-resort-database.js';

// =============================================================================
// Resolver type for bridging with StatefulResortDb if available
// =============================================================================

export type StatefulResortDbResolver = (tenantId: string) => unknown;
let globalDbResolver: StatefulResortDbResolver | null = null;

export function registerStatefulResortDbResolver(resolver: StatefulResortDbResolver): void {
  globalDbResolver = resolver;
}

export function getLinkedStatefulResortDb(
  tenantId = 'TENANT-NARVEN-01',
): StatefulResortOperationalDatabase {
  return globalDbResolver
    ? (globalDbResolver(tenantId) as StatefulResortOperationalDatabase)
    : getStatefulResortDatabase(tenantId);
}

// Helper: safe Money creation with zero raw float operations
function parseMoneySafe(val: unknown, defaultCurrency = 'TRY'): Money {
  if (val instanceof Money) return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return Money.zero(defaultCurrency);
    const parts = trimmed.split(/\s+/);
    const numPart = parts[0]?.replace(/[^\d.-]/g, '') ?? '0';
    const curr = parts.length > 1 && parts[1]?.length ? parts[1] : defaultCurrency;
    try {
      return Money.from(toDecimal(numPart), curr);
    } catch {
      return Money.zero(defaultCurrency);
    }
  }
  if (typeof val === 'number') {
    return Money.from(toDecimal(val.toString()), defaultCurrency);
  }
  return Money.zero(defaultCurrency);
}

// =============================================================================
// Canonical Procedure Aliases Mapping
// =============================================================================

export const PROCEDURE_CANONICAL_MAP: Readonly<Record<string, string>> = {
  executeQuickCheckIn: 'executeFrontDeskCheckIn',
  checkIn: 'executeFrontDeskCheckIn',
  assignRoomAndEncodeKey: 'executeFrontDeskCheckIn',
  moveOrResizeTapeChartReservation: 'moveOrResizeTapeChartReservation',
  updateGuestProfile: 'updateGuestProfile',
  splitTransferFolioLine: 'splitTransferFolioLine',
  splitTransferWindow: 'splitTransferFolioLine',
  settleFolioPayment: 'settleFolioPayment',
  voidOrRebateFolioLine: 'voidOrRebateFolioLine',
  getFolioWindows: 'getGuestFolioBalance',
  postFolioChargeWithWaterfall: 'postFolioCharge',
  getNightAuditChecklist: 'getNightAuditReadiness',
  executeNightAuditClosure: 'executeNightAuditRollover',
  resolveNightAuditException: 'resolveNightAuditException',
  getRateHurdleMatrix: 'getDynamicRateGrid',
  publishRateAndRestrictionUpdate: 'updateRateHurdle',
  getTourOperatorContracts: 'getAgencyAllotmentStatus',
  verifyAgencyProformaFiyatKontrol: 'verifyAgencyProformaFiyatKontrol',
  postBatchAgencyInvoice: 'generateBatchAgencyInvoice',
  previewThreeDateFxSplit: 'calculateKurFarkiDrift',
  postKurFarkiAdjustment: 'postKurFarkiInvoice',
  getLogoOutboxStatus: 'getOutboxQueueStatus',
  dispatchLogoRestVoucherBatch: 'retryFailedOutboxVoucher',
  getOpcTourFunnel: 'getCarkRotationStatus',
  issueOpcTourGiftVoucher: 'assignTourToCarkRep',
  getDevremulkContractStatus: 'getCaymaDossierStatus',
  exerciseStatutoryCoolingOffCancellation: 'processContractCaymaNotice',
  getPromissorySenetSchedule: 'getSenetPortfolioOverview',
  recordSenetCollectionOrProtest: 'registerSenetCollection',
  getHoaAidatLedger: 'getHoaBudgetTally',
  castGeneralAssemblyArsaPayiVote: 'castGeneralAssemblyArsaPayiVote',
  getRentalPoolPayoutPreview: 'getRentalPoolPerformance',
  executeRentalPoolMahsupOffset: 'executeAidatMahsupOffset',
  getOpenPosChecks: 'getOutletActiveChecks',
  settlePosCheckWithSplit: 'closeAdisyonCheckToFolio',
  getActiveKdsStationTickets: 'getKdsActiveOrders',
  bumpKdsTicketCourseState: 'advanceCourseFiring',
  getWristbandBalanceAndLimits: 'getWristbandBalance',
  chargeOrTopUpWristband: 'topUpWristbandBalance',
  getFefoLotInventory: 'getExpiringLotsReport',
  executeButcheryYieldBreakdown: 'recordButcheryYieldBreakdown',
  getBlindDockDeliveries: 'getPendingPurchaseOrders',
  verifyThreeWayPurchaseMatch: 'confirmBlindReceivingGoods',
  getFiveDSpaSchedule: 'getSpaAvailableSlots',
  bookFiveDSpaAppointment: 'bookSpaTreatment',
  getFamilyBathSuiteStatus: 'getTurnaroundSchedule',
  completeBathHydroSanitization: 'completeBathCleaningTurnaround',
  getFtrCurePrescriptions: 'getHealthTourismDossier',
  validateHealthTourismKdvExemption: 'approveKdvk13lExemption',
  getTurnstileAndKidsCustodyState: 'getFacilityOccupancyRate',
  verifyKidsClubDualCustodianRelease: 'registerKidsClubCheckIn',
  getHkEffortCreditBoard: 'getHousekeeperWorkBoard',
  transitionRoomCleaningStage: 'updateRoomHousekeepingStatus',
  getCmmsWorkOrdersAndLoops: 'getLegionellaTelemetry',
  triggerLegionellaThermalFlushOrOooLock: 'createMaintenanceWorkOrder',
  getGateAnprAndMusterStatus: 'getEmergencyMusterRoll',
  recordAnprEntryOrMusterRollCall: 'logGateVehiclePassage',
  getShiftRosterAndDenklestirme: 'getStaffDenklestirmeBalance',
  verifyPreShiftSgkAndClockIn: 'verifySgkShiftClockIn',
  getPendingMakerCheckerQueue: 'getPendingMakerCheckerQueues',
  decideMakerCheckerProposal: 'approveMakerCheckerProposal',
  getGodViewAndThreeMarginSnapshot: 'getOmniscientGodViewFrame',
  stageScopedCopilotOrFrontierExport: 'triggerLayer2NightlySweep',
};

export const CANONICAL_MUTATIONS = new Set<string>([
  'assignRoomAllocation',
  'moveOrResizeTapeChartReservation',
  'createReservationBooking',
  'updateGuestProfile',
  'executeFrontDeskCheckIn',
  'executeQuickCheckIn',
  'checkIn',
  'assignRoomAndEncodeKey',
  'escalateQueuePriority',
  'postFolioCharge',
  'splitTransferFolioLine',
  'splitTransferWindow',
  'settleFolioPayment',
  'voidOrRebateFolioLine',
  'postFolioChargeWithWaterfall',
  'executeNightAuditRollover',
  'executeNightAuditClosure',
  'resolveNightAuditException',
  'updateRateHurdle',
  'updateStopSaleRelease',
  'verifyAgencyProformaFiyatKontrol',
  'generateBatchAgencyInvoice',
  'postKurFarkiInvoice',
  'retryFailedOutboxVoucher',
  'assignTourToCarkRep',
  'processContractCaymaNotice',
  'exerciseStatutoryCoolingOffCancellation',
  'registerSenetCollection',
  'postMonthlyAidatAssessment',
  'castGeneralAssemblyArsaPayiVote',
  'executeAidatMahsupOffset',
  'closeAdisyonCheckToFolio',
  'settlePosCheckWithSplit',
  'advanceCourseFiring',
  'bumpKdsTicketCourseState',
  'topUpWristbandBalance',
  'chargeOrTopUpWristband',
  'recordButcheryYieldBreakdown',
  'confirmBlindReceivingGoods',
  'bookSpaTreatment',
  'completeBathCleaningTurnaround',
  'approveKdvk13lExemption',
  'registerKidsClubCheckIn',
  'updateRoomHousekeepingStatus',
  'transitionRoomCleaningStage',
  'createMaintenanceWorkOrder',
  'triggerLegionellaThermalFlushOrOooLock',
  'logGateVehiclePassage',
  'verifySgkShiftClockIn',
  'approveMakerCheckerProposal',
  'triggerLayer2NightlySweep',
]);

// Unit state structure for PMS Tape Chart
export interface LiveUnitState {
  readonly unitId: string;
  readonly unitNumber: string;
  readonly categoryCode: string;
  readonly role: 'PARENT_COMPOSITE' | 'CHILD_LEAF' | 'STANDALONE_UNIT';
  readonly parentUnitId?: string;
  readonly childUnitIds?: readonly string[];
  foOccupancyStatus: string;
  hkConditionStatus: string;
  lockOffCoupled: boolean;
  lockOffStatus?: string;
  assignedReservationId?: string;
  isOutOfOrder: boolean;
}

// Folio state structure
export type FolioPayerRoutingRole =
  | 'AGENCY_OR_COMPANY_CARI'
  | 'GUEST_PERSONAL_EXTRAS'
  | 'MEDICAL_CLINIC_13L'
  | 'TIMESHARE_HOA_DUES'
  | 'SHARER_SPLIT';

export interface LiveFolioWindowLineItem {
  entryId: string;
  date: string;
  code: string;
  description: string;
  amountTry: string;
  lineType?: 'CHARGE' | 'PAYMENT' | 'VOID_REBATE' | 'TRANSFER_OUT' | 'TRANSFER_IN';
}

export interface LiveFolioState {
  readonly folioId: string;
  windows: Array<{
    windowNumber: number;
    purpose: string;
    payerRoutingRole?: FolioPayerRoutingRole;
    payerTitle?: string;
    sellerVkn: string;
    sellerTitle?: string;
    balanceTry: string;
    settledTry?: string;
    status?: 'OPEN' | 'SETTLED_ZERO_BALANCE';
    lineItems?: Array<LiveFolioWindowLineItem>;
  }>;
  totalBalanceMoney: Money;
  lineItems: Array<Record<string, unknown>>;
}

export function createInitialFolioWindowLineItems(
  windowNumber: number,
): Array<LiveFolioWindowLineItem> {
  switch (windowNumber) {
    case 1:
      return [
        {
          entryId: 'RM-101',
          date: '2026-11-12',
          code: 'RM-101',
          description: 'Thermal Suite Nightly Tariff',
          amountTry: '9600.00',
          lineType: 'CHARGE',
        },
        {
          entryId: 'PKG-FB',
          date: '2026-11-12',
          code: 'PKG-FB',
          description: 'Full-Board Thermal Buffet',
          amountTry: '3450.00',
          lineType: 'CHARGE',
        },
        {
          entryId: 'TAX-KV',
          date: '2026-11-12',
          code: 'TAX-KV',
          description: 'Konaklama Vergisi (%2) + KDV (%10)',
          amountTry: '1566.00',
          lineType: 'CHARGE',
        },
      ];
    case 2:
      return [
        {
          entryId: 'HOA-P28',
          date: '2026-11-12',
          code: 'HOA-P28',
          description: 'Period 28 Annual Maintenance Dues',
          amountTry: '2850.00',
          lineType: 'CHARGE',
        },
        {
          entryId: 'UTIL-MTR',
          date: '2026-11-12',
          code: 'UTIL-MTR',
          description: 'Sub-Meter Thermal Heating Share',
          amountTry: '650.00',
          lineType: 'CHARGE',
        },
      ];
    case 3:
      return [
        {
          entryId: 'FTR-BAL',
          date: '2026-11-12',
          code: 'FTR-BAL',
          description: 'Balneotherapy & Peloid Cure (KDV 13/l)',
          amountTry: '2800.00',
          lineType: 'CHARGE',
        },
        {
          entryId: 'MED-HYD',
          date: '2026-11-12',
          code: 'MED-HYD',
          description: 'Physician Hydrotherapy Consultation',
          amountTry: '1400.00',
          lineType: 'CHARGE',
        },
      ];
    case 4:
      return [
        {
          entryId: 'POS-CHK',
          date: '2026-11-12',
          code: 'POS-CHK',
          description: 'Anatolian Grill A-La-Carte Adisyon',
          amountTry: '1250.00',
          lineType: 'CHARGE',
        },
        {
          entryId: 'SPA-RET',
          date: '2026-11-12',
          code: 'SPA-RET',
          description: 'Organic Thermal Mineral Retail Kit',
          amountTry: '600.00',
          lineType: 'CHARGE',
        },
      ];
    default:
      return [];
  }
}

// =============================================================================
// Tenant Live Router State
// =============================================================================

export class TenantLiveRouterState {
  readonly tenantId: string;
  liveStateRevision: number = 1;

  // 1. pmsTapeChart
  readonly units: Map<string, LiveUnitState> = new Map();
  get liveUnits(): Map<string, LiveUnitState> {
    return this.units;
  }
  readonly liveAllocations: Array<Record<string, unknown>> = [];

  // 2. reservationCrs
  readonly liveReservations: Map<string, Record<string, unknown>> = new Map();

  // 3. frontDeskCheckIn
  readonly arrivals: Array<Record<string, unknown>> = [];
  readonly checkedInStays: Array<Record<string, unknown>> = [];

  // 4. queueRoom
  readonly liveQueueCards: Map<string, Record<string, unknown>> = new Map();

  // 5. folioBilling
  readonly liveFolios: Map<string, LiveFolioState> = new Map();
  readonly livePostedLineItems: Array<Record<string, unknown>> = [];

  // 6. nightAudit
  businessDate: string = '2026-11-12';
  auditCompletedCount: number = 0;
  lastNightAuditClosure: Record<string, unknown> | null = null;
  readonly nightAuditDiscrepancies: Array<{
    discrepancyId: string;
    unitNumber: string;
    foStatus: string;
    hkStatus: string;
    discrepancyType: 'SLEEP_HK_OCC_FO_VAC' | 'SKIP_HK_VAC_FO_OCC' | 'RATE_VARIANCE_EXCEPTION';
    status: 'OPEN_EXCEPTION' | 'RESOLVED';
    resolutionNote?: string;
  }> = [];
  readonly nightAuditDueInNoShows: Array<{
    reservationId: string;
    guestName: string;
    unitNumber: string;
    rateTry: string;
    status: 'PENDING_ARRIVAL' | 'NO_SHOW_CHARGED' | 'REINSTATED';
  }> = [];
  readonly nightAuditDueOuts: Array<{
    reservationId: string;
    guestName: string;
    unitNumber: string;
    balanceTry: string;
    status: 'PENDING_DEPARTURE' | 'EXTENDED_STAYOVER' | 'CHECKED_OUT_ZERO_BAL';
  }> = [];

  // 7. rmsRateGrid
  readonly liveRateCells: Array<Record<string, unknown>> = [];

  // 8. b2bTourOperator
  readonly liveContracts: Array<Record<string, unknown>> = [];

  // 9. cityLedgerAr
  readonly liveArInvoices: Array<Record<string, unknown>> = [];
  totalArBalanceMoney: Money = Money.from('202000.00', 'TRY');

  // 10. kurFarkiSettlement
  readonly liveKurFarkiAdjustments: Array<Record<string, unknown>> = [];

  // 11. logoAndGibOutbox
  readonly liveOutboxItems: Array<Record<string, unknown>> = [];

  // 12. timeshareTourCark
  readonly liveCarkTours: Array<Record<string, unknown>> = [];

  // 13. devremulkContractCayma
  readonly liveDevremulkContracts: Map<string, Record<string, unknown>> = new Map();

  // 14. senetVault
  readonly liveSenetNotes: Map<string, Record<string, unknown>> = new Map();

  // 15. hoaAidatAndAssembly
  readonly liveHoaLedgers: Array<Record<string, unknown>> = [];

  // 16. rentalPoolMahsup
  readonly liveRentalPoolOffsets: Array<Record<string, unknown>> = [];

  // 17. posTouchTerminal
  readonly livePosChecks: Map<string, Record<string, unknown>> = new Map();

  // 18. kitchenCourseKds
  readonly liveKdsTickets: Map<string, Record<string, unknown>> = new Map();

  // 19. wristbandWallet
  readonly liveWristbands: Map<string, { wristbandId: string; balanceMoney: Money; creditLimitMoney: Money }> = new Map();

  // 20. wmsFefoAndButchery
  readonly liveLots: Array<Record<string, unknown>> = [];

  // 21. blindReceivingThreeWayMatch
  readonly livePurchaseOrders: Array<Record<string, unknown>> = [];

  // 22. spaFiveDGrid
  readonly liveBookedAppointments: Array<Record<string, unknown>> = [];

  // 23. aileBanyosuTurnaround
  readonly liveSuites: Array<Record<string, unknown>> = [];

  // 24. ftrClinic13l
  readonly liveExemptions: Map<string, Record<string, unknown>> = new Map();

  // 25. turnstileAndKidsClub
  readonly liveKidsCustodyRoster: Array<Record<string, unknown>> = [];

  // 26. hkEffortCredit
  readonly liveWorkBoard: Array<Record<string, unknown>> = [];

  // 27. cmmsAndLegionella
  readonly liveWorkOrders: Array<Record<string, unknown>> = [];
  get liveCmmsTickets(): Array<Record<string, unknown>> {
    return this.liveWorkOrders;
  }

  // 28. securityGateAnprMuster
  readonly liveGatePassages: Array<Record<string, unknown>> = [];

  // 29. hrDenklestirmeAndSgk
  readonly liveClockIns: Array<Record<string, unknown>> = [];

  // 30. execGovernanceMakerChecker
  readonly liveMakerCheckerProposals: Map<string, Record<string, unknown>> = new Map();

  // 31. step7IntelligenceAndGodView
  readonly liveSweeps: Array<Record<string, unknown>> = [];

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.initializeDefaults();
  }

  private initializeDefaults(): void {
    // Units
    this.units.set('UNIT-PAR-100', {
      unitId: 'UNIT-PAR-100',
      unitNumber: '100',
      categoryCode: 'SUITE_2BR_LOCKOFF',
      role: 'PARENT_COMPOSITE',
      childUnitIds: ['UNIT-CH-100A', 'UNIT-CH-100B'],
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'INSPECTED',
      lockOffCoupled: true,
      isOutOfOrder: false,
    });
    this.units.set('UNIT-CH-100A', {
      unitId: 'UNIT-CH-100A',
      unitNumber: '100A',
      categoryCode: 'STD_ROOM_A',
      role: 'CHILD_LEAF',
      parentUnitId: 'UNIT-PAR-100',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'INSPECTED',
      lockOffCoupled: true,
      isOutOfOrder: false,
    });
    this.units.set('UNIT-CH-100B', {
      unitId: 'UNIT-CH-100B',
      unitNumber: '100B',
      categoryCode: 'STD_ROOM_B',
      role: 'CHILD_LEAF',
      parentUnitId: 'UNIT-PAR-100',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'INSPECTED',
      lockOffCoupled: true,
      isOutOfOrder: false,
    });
    this.units.set('UNIT-STD-101', {
      unitId: 'UNIT-STD-101',
      unitNumber: '101',
      categoryCode: 'STD_ROOM_A',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'CLEAN',
      lockOffCoupled: false,
      isOutOfOrder: false,
    });
    this.units.set('UNIT-STD-102', {
      unitId: 'UNIT-STD-102',
      unitNumber: '102',
      categoryCode: 'STD_ROOM_B',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'OCCUPIED',
      hkConditionStatus: 'DIRTY',
      assignedReservationId: 'RES-INIT-001',
      lockOffCoupled: false,
      isOutOfOrder: false,
    });
    this.units.set('ROOM-101', this.units.get('UNIT-STD-101')!);
    this.units.set('ROOM-102', this.units.get('UNIT-STD-102')!);
    this.units.set('ROOM-204', {
      unitId: 'UNIT-STD-204',
      unitNumber: '204',
      categoryCode: 'STD_ROOM_B',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'CLEANING_IN_PROGRESS',
      lockOffCoupled: false,
      isOutOfOrder: false,
    });
    this.units.set('ROOM-205', {
      unitId: 'UNIT-STD-205',
      unitNumber: '205',
      categoryCode: 'STD_ROOM_B',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'STRIP_DONE',
      lockOffCoupled: false,
      isOutOfOrder: false,
    });
    this.units.set('ROOM-2204', {
      unitId: 'UNIT-STD-2204',
      unitNumber: '2204',
      categoryCode: 'STD_ROOM_B',
      role: 'STANDALONE_UNIT',
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'CLEAN',
      lockOffCoupled: false,
      isOutOfOrder: false,
    });

    // Reservations
    this.liveReservations.set('RES-CRS-1001', {
      reservationId: 'RES-CRS-1001',
      pnr: 'PNR-S-1001',
      guestName: 'Ayse Demir',
      guestFullName: 'Ayse Demir',
      categoryCode: 'STD_ROOM_A',
      roomCategoryCode: 'STD_ROOM_A',
      arrivalDate: '2026-12-01',
      departureDate: '2026-12-05',
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-05',
      adultCount: 2,
      reservationStatus: 'CONFIRMED',
      status: 'CONFIRMED',
      netAccommodationAmount: '7200.00',
    });
    this.liveReservations.set('RES-901', {
      reservationId: 'RES-901',
      pnr: 'PNR-RES-901',
      guestName: 'Ali Kaya',
      guestFullName: 'Ali Kaya',
      categoryCode: 'STD_ROOM_A',
      roomCategoryCode: 'STD_ROOM_A',
      assignedUnitId: 'UNIT-STD-101',
      unitNumber: '101',
      arrivalDate: '2026-11-12',
      departureDate: '2026-11-15',
      checkInDate: '2026-11-12',
      checkOutDate: '2026-11-15',
      adultCount: 2,
      reservationStatus: 'CONFIRMED',
      status: 'CONFIRMED',
      netAccommodationAmount: '10500.00',
    });
    this.liveReservations.set('RES-902', {
      reservationId: 'RES-902',
      pnr: 'PNR-RES-902',
      guestName: 'Fatma Sahin',
      guestFullName: 'Fatma Sahin',
      categoryCode: 'STD_ROOM_B',
      roomCategoryCode: 'STD_ROOM_B',
      assignedUnitId: 'UNIT-STD-102',
      unitNumber: '102',
      arrivalDate: '2026-11-12',
      departureDate: '2026-11-14',
      checkInDate: '2026-11-12',
      checkOutDate: '2026-11-14',
      adultCount: 1,
      reservationStatus: 'CONFIRMED',
      status: 'CONFIRMED',
      netAccommodationAmount: '7000.00',
    });
    this.liveReservations.set('RES-INIT-001', {
      reservationId: 'RES-INIT-001',
      pnr: 'PNR-INIT-001',
      guestName: 'Mert Yilmaz',
      guestFullName: 'Mert Yilmaz',
      categoryCode: 'STD_ROOM_B',
      roomCategoryCode: 'STD_ROOM_B',
      assignedUnitId: 'UNIT-STD-102',
      unitNumber: '102',
      arrivalDate: '2026-11-12',
      departureDate: '2026-11-15',
      checkInDate: '2026-11-12',
      checkOutDate: '2026-11-15',
      adultCount: 2,
      reservationStatus: 'CHECKED_IN',
      status: 'CHECKED_IN',
      netAccommodationAmount: '9600.00',
    });

    // Arrivals
    this.arrivals.push(
      {
        reservationId: 'RES-901',
        guestName: 'Ali Kaya',
        roomNumber: 'ROOM-101',
        vipTier: 'VIP_1',
        hkConditionStatus: 'INSPECTED',
        kbsStagingStatus: 'READY_TO_STAGE',
        regCardSigned: true,
      },
      {
        reservationId: 'RES-902',
        guestName: 'Fatma Sahin',
        roomNumber: 'ROOM-102',
        vipTier: 'REGULAR',
        hkConditionStatus: 'INSPECTED',
        kbsStagingStatus: 'READY_TO_STAGE',
        regCardSigned: false,
      },
    );

    // Queue Cards
    this.liveQueueCards.set('Q-001', {
      queueId: 'Q-001',
      guestName: 'Burak Oz',
      assignedRoom: 'ROOM-204',
      vipTier: 'VIP_1',
      waitMinutes: 35,
      hasChildren: true,
      priorityScore: 105,
      hkCurrentStage: 'CLEANING_IN_PROGRESS',
      keycardState: 'PENDING_INSPECTION',
    });
    this.liveQueueCards.set('Q-002', {
      queueId: 'Q-002',
      guestName: 'Merve Koc',
      assignedRoom: 'ROOM-205',
      vipTier: 'REGULAR',
      waitMinutes: 20,
      hasChildren: false,
      priorityScore: 20,
      hkCurrentStage: 'STRIP_DONE',
      keycardState: 'PENDING_INSPECTION',
    });

    // Folios
    this.liveFolios.set('FOL-001', {
      folioId: 'FOL-001',
      windows: [
        {
          windowNumber: 1,
          purpose: 'W1_ACCOMMODATION_AGENCY',
          payerRoutingRole: 'AGENCY_OR_COMPANY_CARI',
          payerTitle: 'ETS Tur / Corporate Agency Master Cari',
          sellerVkn: '9990001111',
          sellerTitle: 'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)',
          balanceTry: '8500.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(1),
        },
        {
          windowNumber: 2,
          purpose: 'W2_GUEST_EXTRAS',
          payerRoutingRole: 'GUEST_PERSONAL_EXTRAS',
          payerTitle: 'Guest Personal Extras (Hotel OpCo VKN)',
          sellerVkn: '9990001111',
          sellerTitle: 'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)',
          balanceTry: '640.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(2),
        },
        {
          windowNumber: 3,
          purpose: 'W3_MEDICAL_CLINIC_13L',
          payerRoutingRole: 'MEDICAL_CLINIC_13L',
          payerTitle: 'Thermal FTR Clinic & Health Tourism (KDVK 13/l)',
          sellerVkn: '9990002222',
          sellerTitle: 'Narven Termal Sağlık ve Medikal Ltd. (VKN_CLINIC_HEALTH_03)',
          balanceTry: '0.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(3),
        },
        {
          windowNumber: 4,
          purpose: 'W4_HOA_UTILITY',
          payerRoutingRole: 'TIMESHARE_HOA_DUES',
          payerTitle: 'Devremülk HOA & Retail Outlets',
          sellerVkn: '9990003333',
          sellerTitle: 'Narven Ticari İşletmeler A.Ş. (VKN_RETAIL_OUTLETS_04)',
          balanceTry: '0.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(4),
        },
      ],
      totalBalanceMoney: Money.from('9140.00', 'TRY'),
      lineItems: [],
    });

    this.liveFolios.set('FOLIO-1001', {
      folioId: 'FOLIO-1001',
      windows: [
        {
          windowNumber: 1,
          purpose: 'W1_ACCOMMODATION_AGENCY',
          payerRoutingRole: 'AGENCY_OR_COMPANY_CARI',
          payerTitle: 'ETS Tur / Corporate Agency Master Cari',
          sellerVkn: '9990001111',
          sellerTitle: 'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)',
          balanceTry: '14616.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(1),
        },
        {
          windowNumber: 2,
          purpose: 'W2_GUEST_EXTRAS',
          payerRoutingRole: 'GUEST_PERSONAL_EXTRAS',
          payerTitle: 'Guest Personal Extras (Hotel OpCo VKN)',
          sellerVkn: '9990001111',
          sellerTitle: 'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)',
          balanceTry: '3500.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(2),
        },
        {
          windowNumber: 3,
          purpose: 'W3_MEDICAL_CLINIC_13L',
          payerRoutingRole: 'MEDICAL_CLINIC_13L',
          payerTitle: 'Thermal FTR Clinic & Health Tourism (KDVK 13/l)',
          sellerVkn: '9990002222',
          sellerTitle: 'Narven Termal Sağlık ve Medikal Ltd. (VKN_CLINIC_HEALTH_03)',
          balanceTry: '4200.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(3),
        },
        {
          windowNumber: 4,
          purpose: 'W4_HOA_UTILITY',
          payerRoutingRole: 'TIMESHARE_HOA_DUES',
          payerTitle: 'Devremülk HOA & Retail Outlets',
          sellerVkn: '9990003333',
          sellerTitle: 'Narven Ticari İşletmeler A.Ş. (VKN_RETAIL_OUTLETS_04)',
          balanceTry: '1850.00',
          settledTry: '0.00',
          status: 'OPEN',
          lineItems: createInitialFolioWindowLineItems(4),
        },
      ],
      totalBalanceMoney: Money.from('24166.00', 'TRY'),
      lineItems: [],
    });

    // Night Audit Pre-Flight Discrepancies, No-Shows & Due-Outs
    this.nightAuditDiscrepancies.push(
      {
        discrepancyId: 'DISC-NA-204',
        unitNumber: '204',
        foStatus: 'OCCUPIED',
        hkStatus: 'VACANT_CLEAN',
        discrepancyType: 'SKIP_HK_VAC_FO_OCC',
        status: 'OPEN_EXCEPTION',
        resolutionNote: 'FO shows occupied stayover; HK physical check reported vacant clean (Skip candidate)',
      },
      {
        discrepancyId: 'DISC-NA-104',
        unitNumber: '104',
        foStatus: 'OCCUPIED',
        hkStatus: 'OCCUPIED_DIRTY',
        discrepancyType: 'RATE_VARIANCE_EXCEPTION',
        status: 'OPEN_EXCEPTION',
        resolutionNote: 'Manual tariff override (-12.5% vs BAR 4,800 TRY) pending FOM night audit sign-off',
      },
    );
    this.nightAuditDueInNoShows.push({
      reservationId: 'RES-NRV-NOSHOW-01',
      guestName: 'Hakan Tekin',
      unitNumber: '108',
      rateTry: '4200.00',
      status: 'PENDING_ARRIVAL',
    });
    this.nightAuditDueOuts.push({
      reservationId: 'RES-UNIT-104',
      guestName: 'Zeynep Acar',
      unitNumber: '104',
      balanceTry: '0.00',
      status: 'PENDING_DEPARTURE',
    });

    // RMS Rates
    this.liveRateCells.push(
      {
        stayDate: '2026-11-13',
        categoryCode: 'STD_ROOM_A',
        barRateTry: '4500.00',
        hurdleRateTry: '4100.00',
        minLos: 2,
        cta: false,
        ctd: false,
        emsrBMultiplier: '1.10',
        lockOffAvailability: 12,
      },
      {
        stayDate: '2026-11-13',
        categoryCode: 'SUITE_2BR_LOCKOFF',
        barRateTry: '11000.00',
        hurdleRateTry: '9800.00',
        minLos: 3,
        cta: false,
        ctd: false,
        emsrBMultiplier: '1.25',
        lockOffAvailability: 4,
      },
    );

    // B2B Contracts
    this.liveContracts.push({
      contractCode: 'CTR-ETS-2026',
      agencyCode: 'AGY-ETS',
      committedRooms: 30,
      utilizedRooms: 22,
      remainingRooms: 8,
      releaseDays: 7,
      stopSaleActive: false,
      chainedDiscountRule: '15% EB + 5% SPO',
      freePaxRule: '20+1',
    });

    // Logo & GIB Outbox
    this.liveOutboxItems.push(
      { id: 'VCH-001', type: 'SALES_INVOICE', status: 'STAGED', docNumber: 'DOC-001' },
      { id: 'VCH-002', type: 'GL_VOUCHER', status: 'FAILED_RETRY', docNumber: 'DOC-002' },
    );

    // Devremülk Contracts
    this.liveDevremulkContracts.set('DVR-2026-081', {
      contractId: 'DVR-2026-081',
      contractNumber: 'DVR-081',
      contractStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
      tapuSafeguardLock: true,
      totalAmountTry: '240000.00',
    });

    // Senet Notes for DVR-2026-081
    for (let i = 1; i <= 24; i++) {
      const noteId = `SNT-DVR-2026-081-${i}`;
      this.liveSenetNotes.set(noteId, {
        noteId,
        contractId: 'DVR-2026-081',
        sequenceNumber: i,
        noteAmountTry: '10000.00',
        status: 'ACTIVE_IN_VAULT',
        senetType: 'NAMA_YAZILI',
        isCiroEdilemez: true,
      });
    }
    this.liveSenetNotes.set('SNT-2026-001', {
      noteId: 'SNT-2026-001',
      status: 'BANK_COLLECTION_TAHSIL',
      noteAmountTry: '15000.00',
    });

    // POS Checks
    this.livePosChecks.set('CHK-001', {
      checkId: 'CHK-001',
      tableNumber: 'Table 4',
      covers: 2,
      subtotalTry: '850.00',
      settledStatus: 'OPEN',
      lines: [
        { item: 'Thermal Kuzu Incik', quantity: 2, priceTry: '350.00' },
        { item: 'Mevsim Salata', quantity: 1, priceTry: '150.00' },
      ],
    });

    // Kitchen Tickets
    this.liveKdsTickets.set('kds_CHK-001', {
      ticketId: 'kds_CHK-001',
      tableNumber: 'Table 7',
      course: 'MAIN_COURSE',
      status: 'FIRED_TO_STATION',
      items: ['Kuzu Tandir', 'Karisik Izgara'],
    });

    // Wristbands
    this.liveWristbands.set('WB-NFC-771', {
      wristbandId: 'WB-NFC-771',
      balanceMoney: Money.from('600.00', 'TRY'),
      creditLimitMoney: Money.from('2000.00', 'TRY'),
    });

    // WMS FEFO Lots
    this.liveLots.push({
      lotId: 'LOT-DAIRY-401',
      skuCode: 'SKU-BOLU-MANDA-SUTU',
      expiryDate: '2026-11-14',
      quantityOnHand: 45,
      unitCostTry: '32.00',
      priorityTier: 'EXPIRING_CRITICAL_FEFO',
    });

    // PO Receiving
    this.livePurchaseOrders.push({
      poNumber: 'PO-2026-881',
      supplierName: 'Bolu Et ve Sut Entegre A.S.',
      threeWayMatchStatus: 'PENDING',
    });

    // Spa Family Baths
    this.liveSuites.push({
      suiteId: 'SPA-AILE-BANYOSU-1',
      status: 'DISINFECTION_IN_PROGRESS',
      waterEvacuationDone: true,
      uvOzoneSanitizationActive: true,
    });

    // FTR Clinic Dossier
    this.liveExemptions.set('DOS-13L-001', {
      dossierId: 'DOS-13L-001',
      status: 'PENDING_APPROVAL',
      isExempt: false,
    });

    // HK WorkBoard
    this.liveWorkBoard.push(
      { roomNumber: 'ROOM-101', cleanType: 'CHECKOUT_TURNOVER', effortCredits: 2.5, currentStage: 'STRIP_DONE' },
      { roomNumber: 'ROOM-102', cleanType: 'STAYOVER_CLEAN', effortCredits: 1.0, currentStage: 'CLEAN_DONE' },
      { roomNumber: 'ROOM-103', cleanType: 'DEEP_SANITIZATION', effortCredits: 3.5, currentStage: 'QUEUED' },
      { roomNumber: 'ROOM-204', cleanType: 'CHECKOUT_TURNOVER', effortCredits: 2.5, currentStage: 'CLEANING_IN_PROGRESS', hkConditionStatus: 'CLEANING' },
    );

    // CMMS Work Orders
    this.liveWorkOrders.push({
      workOrderId: 'WO-INIT-001',
      assetId: 'HVAC-B2-01',
      priority: 'P2_NORMAL',
      linkedRoomId: 'ROOM-2204',
      roomLockedOoo: false,
    });

    // Maker Checker Proposals
    this.liveMakerCheckerProposals.set('prop_fin_rebate_99', {
      proposalId: 'prop_fin_rebate_99',
      actionKey: 'FIN_REBATE_POST',
      financialImpactTry: '185000.00',
      status: 'ROUTED_TO_MAKER_CHECKER',
    });
  }
}

// =============================================================================
// Stateful Router Synchronizer
// =============================================================================

export class StatefulRouterSynchronizer {
  readonly tenantId: string;
  readonly state: TenantLiveRouterState;
  private readonly executedRpcIds = new Set<string>();

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.state = new TenantLiveRouterState(tenantId);
  }

  get liveStateRevision(): number {
    return this.state.liveStateRevision;
  }

  reset(): void {
    this.executedRpcIds.clear();
    const newState = new TenantLiveRouterState(this.tenantId);
    Object.assign(this.state, newState);
  }

  getLinkedStatefulResortDb(): StatefulResortOperationalDatabase {
    return getLinkedStatefulResortDb(this.tenantId);
  }

  synchronizeExecution(
    ctx: RpcExecutionContext,
    input: Record<string, unknown>,
    baseResponse: Record<string, unknown>,
  ): Record<string, unknown> {
    const canonicalProc = PROCEDURE_CANONICAL_MAP[ctx.procedure] ?? ctx.procedure;
    const isMutation =
      ctx.callType === 'MUTATION' ||
      CANONICAL_MUTATIONS.has(canonicalProc) ||
      CANONICAL_MUTATIONS.has(ctx.procedure);

    if (isMutation) {
      if (ctx.rpcId && this.executedRpcIds.has(ctx.rpcId)) {
        baseResponse['liveStateRevision'] = this.state.liveStateRevision;
        if (baseResponse['domainResult'] && typeof baseResponse['domainResult'] === 'object') {
          const dResult = baseResponse['domainResult'] as Record<string, unknown>;
          dResult['liveStateRevision'] = this.state.liveStateRevision;
        }
        return baseResponse;
      }
      if (ctx.rpcId) {
        this.executedRpcIds.add(ctx.rpcId);
      }

      this.state.liveStateRevision += 1;
      this.applyMutation(ctx.router, canonicalProc, input, baseResponse, ctx.procedure);
      const resortDb = getLinkedStatefulResortDb(this.tenantId);
      const kpis = resortDb.getExecutiveKpiSummary();
      baseResponse['linkedResortDbKpis'] = kpis;
      if (baseResponse['domainResult'] && typeof baseResponse['domainResult'] === 'object') {
        const dResult = baseResponse['domainResult'] as Record<string, unknown>;
        dResult['linkedResortDbKpis'] = kpis;
      }
      baseResponse['statefulOverlay'] = {
        liveStateRevision: this.state.liveStateRevision,
        linkedResortDbKpis: kpis,
        ...(typeof baseResponse['statefulOverlay'] === 'object' && baseResponse['statefulOverlay']
          ? (baseResponse['statefulOverlay'] as Record<string, unknown>)
          : {}),
      };
    } else {
      this.applyQuery(ctx.router, canonicalProc, input, baseResponse);
    }

    // Attach liveStateRevision at top level and inside domainResult
    baseResponse['liveStateRevision'] = this.state.liveStateRevision;
    if (baseResponse['domainResult'] && typeof baseResponse['domainResult'] === 'object') {
      const dResult = baseResponse['domainResult'] as Record<string, unknown>;
      dResult['liveStateRevision'] = this.state.liveStateRevision;
    }

    return baseResponse;
  }

  private resolveUnitInState(rawTarget: string): LiveUnitState | undefined {
    const direct = this.state.units.get(rawTarget);
    if (direct) return direct;
    const candidates = [
      `UNIT-STD-${rawTarget}`,
      `UNIT-PAR-${rawTarget}`,
      `UNIT-CH-${rawTarget}`,
      `ROOM-${rawTarget}`,
      rawTarget.replace(/^ROOM-/, ''),
      rawTarget.replace(/^UNIT-(?:STD|PAR|CH)-/, ''),
    ];
    for (const c of candidates) {
      const found = this.state.units.get(c);
      if (found) return found;
    }
    for (const u of this.state.units.values()) {
      if (u.unitId === rawTarget || u.unitNumber === rawTarget) {
        return u;
      }
    }
    return undefined;
  }

  private applyMutation(
    router: CanonicalDomainRouterKey | string,
    procedure: string,
    input: Record<string, unknown>,
    baseResponse: Record<string, unknown>,
    rawProcedure: string = procedure,
  ): void {
    const resortDb = getLinkedStatefulResortDb(this.tenantId);
    const dResult = (baseResponse['domainResult'] as Record<string, unknown>) ?? {};

    switch (router) {
      // 1. pmsTapeChart
      case 'pmsTapeChart': {
        if (
          procedure === 'assignRoomAllocation' ||
          procedure === 'moveOrResizeTapeChartReservation' ||
          rawProcedure === 'moveOrResizeTapeChartReservation'
        ) {
          const resId = (input['reservationId'] as string) ?? (baseResponse['reservationId'] as string) ?? 'RES-101';
          const rawTargetUnit =
            (input['targetUnitId'] as string) ??
            (input['unitId'] as string) ??
            (baseResponse['assignedUnitId'] as string) ??
            'UNIT-STD-101';
          const hkCond = (input['hkConditionStatus'] as string) ?? 'INSPECTED';
          const checkInDateInput = (input['checkInDate'] as string) ?? (input['arrivalDate'] as string);
          const checkOutDateInput = (input['checkOutDate'] as string) ?? (input['departureDate'] as string);

          const unit = this.resolveUnitInState(rawTargetUnit);
          const targetUnitId = unit?.unitId ?? rawTargetUnit;

          // Vacate old unit(s) if reservation was moved from another room
          const existingRes = this.state.liveReservations.get(resId);
          const oldUnitId =
            (input['fromUnitId'] as string) ??
            (existingRes?.['assignedUnitId'] as string) ??
            undefined;

          for (const u of this.state.units.values()) {
            const isOldAssigned =
              (u.assignedReservationId === resId || (oldUnitId && (u.unitId === oldUnitId || u.unitNumber === oldUnitId))) &&
              u.unitId !== targetUnitId;
            if (isOldAssigned) {
              u.foOccupancyStatus = 'VACANT';
              delete u.assignedReservationId;
              delete u.lockOffStatus;

              // Unlock old parent/children if they were locked by this reservation
              if (u.parentUnitId) {
                const oldParent = this.resolveUnitInState(u.parentUnitId);
                if (oldParent && oldParent.assignedReservationId === resId) {
                  oldParent.foOccupancyStatus = 'VACANT';
                  delete oldParent.assignedReservationId;
                  delete oldParent.lockOffStatus;
                }
              }
              if (u.childUnitIds) {
                for (const chId of u.childUnitIds) {
                  const oldChild = this.resolveUnitInState(chId);
                  if (oldChild && oldChild.assignedReservationId === resId) {
                    oldChild.foOccupancyStatus = 'VACANT';
                    delete oldChild.assignedReservationId;
                    delete oldChild.lockOffStatus;
                  }
                }
              }
            }
          }

          for (const dbU of resortDb.physicalUnits.values()) {
            if (
              (dbU.assignedReservationId === resId || (oldUnitId && (dbU.unitId === oldUnitId || dbU.unitNumber === oldUnitId))) &&
              dbU.unitId !== targetUnitId
            ) {
              dbU.foOccupancyStatus = 'VACANT';
              delete dbU.assignedReservationId;
            }
          }

          const isPreArrivalRoomBlock =
            rawProcedure === 'assignRoomAllocation' &&
            !existingRes &&
            checkInDateInput === undefined &&
            input['unitId'] === undefined &&
            input['foOccupancyStatus'] === undefined &&
            input['targetStatus'] === undefined;

          const desiredUnitStatus =
            (input['foOccupancyStatus'] as string) ??
            (input['targetStatus'] as string) ??
            (isPreArrivalRoomBlock
              ? 'RESERVED'
              : rawProcedure === 'moveOrResizeTapeChartReservation' ||
                  procedure === 'moveOrResizeTapeChartReservation' ||
                  input['unitId'] !== undefined ||
                  checkInDateInput !== undefined ||
                  existingRes?.['status'] === 'CHECKED_IN' ||
                  existingRes?.['reservationStatus'] === 'CHECKED_IN'
                ? 'OCCUPIED'
                : 'RESERVED');

          if (unit) {
            unit.assignedReservationId = resId;
            unit.foOccupancyStatus = desiredUnitStatus;
            unit.hkConditionStatus = hkCond;

            // Propagate Lock-Off DAG parent/child locking
            const parentId =
              unit.parentUnitId ??
              (unit.unitId === 'UNIT-CH-100A' || unit.unitId === 'UNIT-CH-100B' ? 'UNIT-PAR-100' : undefined);
            if (parentId) {
              const parent = this.resolveUnitInState(parentId);
              if (parent) {
                parent.foOccupancyStatus = isPreArrivalRoomBlock ? 'RESERVED' : 'LOCKED_BY_CHILD';
                parent.lockOffStatus = 'LOCKED_BY_CHILD';
                parent.assignedReservationId = resId;
                parent.lockOffCoupled = true;
              }
            }

            const childIds =
              unit.childUnitIds && unit.childUnitIds.length > 0
                ? unit.childUnitIds
                : unit.unitId === 'UNIT-PAR-100'
                  ? ['UNIT-CH-100A', 'UNIT-CH-100B']
                  : [];
            for (const cId of childIds) {
              const childUnit = this.resolveUnitInState(cId);
              if (childUnit) {
                childUnit.foOccupancyStatus = isPreArrivalRoomBlock ? 'RESERVED' : 'LOCKED_BY_PARENT';
                childUnit.lockOffStatus = 'LOCKED_BY_PARENT';
                childUnit.assignedReservationId = resId;
                childUnit.lockOffCoupled = true;
              }
            }
          }

          // Update or create reservation in liveReservations
          const updatedResRecord: Record<string, unknown> = {
            ...(existingRes ?? {
              reservationId: resId,
              pnr: `PNR-${resId.slice(-6).toUpperCase()}`,
              guestName: (input['guestName'] as string) ?? 'Tape Chart Guest',
              guestFullName: (input['guestName'] as string) ?? 'Tape Chart Guest',
              categoryCode: unit?.categoryCode ?? 'STD_ROOM_A',
              roomCategoryCode: unit?.categoryCode ?? 'STD_ROOM_A',
              arrivalDate: checkInDateInput ?? '2026-11-12',
              departureDate: checkOutDateInput ?? '2026-11-15',
              checkInDate: checkInDateInput ?? '2026-11-12',
              checkOutDate: checkOutDateInput ?? '2026-11-15',
              adultCount: 2,
              reservationStatus: desiredUnitStatus === 'OCCUPIED' ? 'CHECKED_IN' : 'CONFIRMED',
              status: desiredUnitStatus === 'OCCUPIED' ? 'CHECKED_IN' : 'CONFIRMED',
              netAccommodationAmount: '8500.00',
            }),
            assignedUnitId: targetUnitId,
            unitId: targetUnitId,
            unitNumber: unit?.unitNumber ?? rawTargetUnit.replace(/^UNIT-(?:STD|PAR|CH)-/, ''),
            roomNumber: unit?.unitNumber ?? rawTargetUnit.replace(/^UNIT-(?:STD|PAR|CH)-/, ''),
            ...(checkInDateInput ? { checkInDate: checkInDateInput, arrivalDate: checkInDateInput } : {}),
            ...(checkOutDateInput ? { checkOutDate: checkOutDateInput, departureDate: checkOutDateInput } : {}),
          };
          this.state.liveReservations.set(resId, updatedResRecord);

          // Mirror into resortDb
          const dbResExisting = resortDb.reservations.get(resId);
          resortDb.reservations.set(resId, {
            reservationId: resId,
            guestName: String(updatedResRecord['guestName'] ?? dbResExisting?.guestName ?? 'Guest'),
            checkInDate: String(updatedResRecord['checkInDate'] ?? dbResExisting?.checkInDate ?? '2026-11-12'),
            checkOutDate: String(updatedResRecord['checkOutDate'] ?? dbResExisting?.checkOutDate ?? '2026-11-15'),
            categoryCode: String(updatedResRecord['categoryCode'] ?? dbResExisting?.categoryCode ?? 'STD_ROOM_A'),
            assignedUnitId: targetUnitId,
            status: (updatedResRecord['status'] as any) ?? dbResExisting?.status ?? 'CONFIRMED',
            ratePlanCode: dbResExisting?.ratePlanCode ?? 'BAR_STANDARD',
            agreedNightlyRateTryString: dbResExisting?.agreedNightlyRateTryString ?? '8500.00',
            childAges: dbResExisting?.childAges ?? [],
            vipTier: dbResExisting?.vipTier ?? 'STANDARD',
          });

          const dbUnit =
            resortDb.physicalUnits.get(targetUnitId) ??
            resortDb.physicalUnits.get(rawTargetUnit);
          if (dbUnit) {
            dbUnit.assignedReservationId = resId;
            dbUnit.foOccupancyStatus = (isPreArrivalRoomBlock ? 'VACANT' : desiredUnitStatus) as any;
            dbUnit.hkConditionStatus = (hkCond as any) ?? 'INSPECTED';
            const dbParentId =
              dbUnit.parentUnitId ??
              (targetUnitId === 'UNIT-CH-100A' || targetUnitId === 'UNIT-CH-100B' ? 'UNIT-PAR-100' : undefined);
            if (dbParentId) {
              const parent = resortDb.physicalUnits.get(dbParentId);
              if (parent) {
                parent.foOccupancyStatus = (isPreArrivalRoomBlock ? 'VACANT' : 'LOCKED_BY_CHILD') as any;
                parent.assignedReservationId = resId;
              }
            }
            const dbChildren =
              dbUnit.childUnitIds && dbUnit.childUnitIds.length > 0
                ? dbUnit.childUnitIds
                : targetUnitId === 'UNIT-PAR-100'
                  ? ['UNIT-CH-100A', 'UNIT-CH-100B']
                  : [];
            for (const cId of dbChildren) {
              const ch = resortDb.physicalUnits.get(cId);
              if (ch) {
                ch.foOccupancyStatus = (isPreArrivalRoomBlock ? 'VACANT' : 'LOCKED_BY_PARENT') as any;
                ch.assignedReservationId = resId;
              }
            }
          }

          const allocRecord = {
            allocationId: baseResponse['allocationId'] ?? `alloc_${Date.now()}`,
            reservationId: resId,
            targetUnitId,
            unitNumber: updatedResRecord['unitNumber'],
            checkInDate: updatedResRecord['checkInDate'],
            checkOutDate: updatedResRecord['checkOutDate'],
            foOccupancyStatus: unit?.foOccupancyStatus ?? desiredUnitStatus,
            hkConditionStatus: hkCond,
            allocatedAt: new Date().toISOString(),
          };
          this.state.liveAllocations.push(allocRecord);

          dResult['liveAllocations'] = [...this.state.liveAllocations];
          dResult['updatedReservation'] = { ...updatedResRecord };
          baseResponse['liveAllocations'] = [...this.state.liveAllocations];
          baseResponse['updatedReservation'] = { ...updatedResRecord };
        }
        break;
      }

      // 2. reservationCrs
      case 'reservationCrs': {
        if (
          procedure === 'updateGuestProfile' ||
          rawProcedure === 'updateGuestProfile' ||
          input['actionType'] === 'GUEST_PROFILE_UPDATE'
        ) {
          const resId = (input['reservationId'] as string) ?? 'RES-901';
          const existing = this.state.liveReservations.get(resId) ?? {
            reservationId: resId,
            pnr: `PNR-${resId.slice(-6).toUpperCase()}`,
            categoryCode: 'STD_ROOM_A',
            roomCategoryCode: 'STD_ROOM_A',
            arrivalDate: '2026-11-12',
            departureDate: '2026-11-15',
            checkInDate: '2026-11-12',
            checkOutDate: '2026-11-15',
            adultCount: 2,
            reservationStatus: 'CONFIRMED',
            status: 'CONFIRMED',
            netAccommodationAmount: '10500.00',
          };

          const guestName =
            typeof input['guestName'] === 'string' && input['guestName'].trim().length > 0
              ? input['guestName'].trim()
              : typeof input['guestFullName'] === 'string' && input['guestFullName'].trim().length > 0
                ? input['guestFullName'].trim()
                : String(existing['guestName'] ?? existing['guestFullName'] ?? 'Guest');

          const updatedRes: Record<string, unknown> = {
            ...existing,
            reservationId: resId,
            guestName,
            guestFullName: guestName,
            ...(input['tcknOrPassport'] !== undefined ? { tcknOrPassport: String(input['tcknOrPassport']) } : {}),
            ...(input['vipTier'] !== undefined ? { vipTier: String(input['vipTier']) } : {}),
            ...(input['sharers'] !== undefined ? { sharers: input['sharers'] } : {}),
            ...(input['routingRule'] !== undefined ? { routingRule: input['routingRule'] } : {}),
            ...(input['specialTrace'] !== undefined ? { specialTrace: input['specialTrace'] } : {}),
            updatedAt: new Date().toISOString(),
          };
          this.state.liveReservations.set(resId, updatedRes);

          // Update arrivals entry if present
          const arrIdx = this.state.arrivals.findIndex((a) => a['reservationId'] === resId);
          if (arrIdx >= 0) {
            this.state.arrivals[arrIdx] = {
              ...this.state.arrivals[arrIdx],
              guestName,
              guestFullName: guestName,
              ...(input['tcknOrPassport'] !== undefined ? { tcknOrPassport: String(input['tcknOrPassport']) } : {}),
              ...(input['vipTier'] !== undefined ? { vipTier: String(input['vipTier']) } : {}),
              ...(input['sharers'] !== undefined ? { sharers: input['sharers'] } : {}),
              ...(input['routingRule'] !== undefined ? { routingRule: input['routingRule'] } : {}),
              ...(input['specialTrace'] !== undefined ? { specialTrace: input['specialTrace'] } : {}),
            };
          } else {
            this.state.arrivals.push({
              reservationId: resId,
              guestName,
              guestFullName: guestName,
              roomNumber: String(updatedRes['unitNumber'] ?? updatedRes['assignedUnitId'] ?? 'ROOM-101'),
              vipTier: String(updatedRes['vipTier'] ?? 'REGULAR'),
              ...(input['tcknOrPassport'] !== undefined ? { tcknOrPassport: String(input['tcknOrPassport']) } : {}),
              ...(input['sharers'] !== undefined ? { sharers: input['sharers'] } : {}),
              ...(input['routingRule'] !== undefined ? { routingRule: input['routingRule'] } : {}),
              ...(input['specialTrace'] !== undefined ? { specialTrace: input['specialTrace'] } : {}),
              hkConditionStatus: 'INSPECTED',
              kbsStagingStatus: 'READY_TO_STAGE',
              regCardSigned: true,
            });
          }

          // Mirror into resortDb
          const dbRes = resortDb.reservations.get(resId);
          resortDb.reservations.set(resId, {
            reservationId: resId,
            guestName,
            checkInDate: String(updatedRes['checkInDate'] ?? updatedRes['arrivalDate'] ?? dbRes?.checkInDate ?? '2026-11-12'),
            checkOutDate: String(updatedRes['checkOutDate'] ?? updatedRes['departureDate'] ?? dbRes?.checkOutDate ?? '2026-11-15'),
            categoryCode: String(updatedRes['categoryCode'] ?? dbRes?.categoryCode ?? 'STD_ROOM_A'),
            ...(typeof updatedRes['assignedUnitId'] === 'string' ? { assignedUnitId: updatedRes['assignedUnitId'] } : {}),
            status: (updatedRes['status'] as any) ?? dbRes?.status ?? 'CONFIRMED',
            ratePlanCode: dbRes?.ratePlanCode ?? 'BAR_STANDARD',
            agreedNightlyRateTryString: dbRes?.agreedNightlyRateTryString ?? '8000.00',
            childAges: dbRes?.childAges ?? [],
            vipTier: String(updatedRes['vipTier'] ?? dbRes?.vipTier ?? 'STANDARD'),
          });

          dResult['updatedReservation'] = { ...updatedRes };
          baseResponse['updatedReservation'] = { ...updatedRes };
        } else if (procedure === 'createReservationBooking') {
          const resId = (baseResponse['reservationId'] as string) ?? `RES-${Date.now().toString().slice(-6)}`;
          const pnr = (baseResponse['pnr'] as string) ?? `PNR-${resId}`;
          const arrivalDate = (input['arrivalDate'] as string) ?? (input['checkInDate'] as string) ?? '2026-12-01';
          const departureDate = (input['departureDate'] as string) ?? (input['checkOutDate'] as string) ?? '2026-12-05';
          const categoryCode = (input['categoryCode'] as string) ?? (input['roomCategoryCode'] as string) ?? 'STD_ROOM_A';
          const guestFullName = (input['guestFullName'] as string) ?? (input['guestName'] as string) ?? 'CRS Guest';
          const wfObj = (dResult['waterfall'] as Record<string, unknown> | undefined) ?? {};
          const netAccomm =
            (input['netAccommodationAmount'] as string) ??
            (typeof wfObj['step5NetAccommodationBase'] === 'string'
              ? wfObj['step5NetAccommodationBase'].replace(/\s+TRY$/, '')
              : undefined) ??
            (input['baseContractRate'] as string) ??
            '7200.00';

          const resRecord = {
            reservationId: resId,
            pnr,
            guestName: guestFullName,
            guestFullName,
            arrivalDate,
            departureDate,
            checkInDate: arrivalDate,
            checkOutDate: departureDate,
            categoryCode,
            roomCategoryCode: categoryCode,
            assignedUnitId: (input['assignedUnitId'] as string) ?? 'UNIT-STD-101',
            reservationStatus: (input['status'] as string) ?? 'CONFIRMED',
            status: (input['status'] as string) ?? 'CONFIRMED',
            adultCount: input['adultCount'] ?? 2,
            netAccommodationAmount: netAccomm,
            grossFolioTotal: baseResponse['grossFolioTotal'] ?? '10000.00',
            waterfall: dResult['waterfall'],
          };
          this.state.liveReservations.set(resId, resRecord);

          // Lock unit inventory in pmsTapeChart
          const unit = this.state.units.get('UNIT-STD-101');
          if (unit && unit.foOccupancyStatus === 'VACANT') {
            unit.foOccupancyStatus = 'RESERVED';
            unit.assignedReservationId = resId;
          }

          // Mirror into resortDb
          resortDb.reservations.set(resId, {
            reservationId: resId,
            guestName: guestFullName,
            checkInDate: arrivalDate,
            checkOutDate: departureDate,
            categoryCode,
            assignedUnitId: 'UNIT-STD-101',
            status: 'CONFIRMED',
            ratePlanCode: 'BAR_STANDARD',
            agreedNightlyRateTryString: netAccomm,
            childAges: [],
            vipTier: 'STANDARD',
            createdAt: new Date().toISOString(),
          });
          const dbUnit101 = resortDb.physicalUnits.get('UNIT-STD-101');
          if (dbUnit101 && dbUnit101.foOccupancyStatus === 'VACANT') {
            dbUnit101.foOccupancyStatus = 'RESERVED';
            dbUnit101.assignedReservationId = resId;
          }

          const resList = Array.from(this.state.liveReservations.values()).map((r) => ({ ...r }));
          dResult['liveReservations'] = resList;
          baseResponse['liveReservations'] = resList;
        }
        break;
      }

      // 3. frontDeskCheckIn & frontDeskGrid
      case 'frontDeskGrid' as CanonicalDomainRouterKey:
      case 'frontDeskCheckIn': {
        if (
          procedure === 'executeFrontDeskCheckIn' ||
          procedure === 'executeQuickCheckIn' ||
          procedure === 'checkIn' ||
          procedure === 'assignRoomAndEncodeKey'
        ) {
          const resId = (input['reservationId'] as string) ?? (baseResponse['reservationId'] as string) ?? 'RES-901';
          const roomNumber = (input['roomNumber'] as string) ?? (baseResponse['roomNumber'] as string) ?? 'ROOM-101';
          const guestName = (input['guestName'] as string) ?? (baseResponse['guestName'] as string) ?? 'Ali Kaya';

          // Mark reservation checked in
          const res = this.state.liveReservations.get(resId);
          if (res) {
            res['reservationStatus'] = 'CHECKED_IN';
          }

          // Resolve target physical unit up front so checkedInStays and resortDb.stays share a single canonical stay
          let targetDbUnit = resortDb.physicalUnits.get(roomNumber);
          if (!targetDbUnit) {
            for (const u of resortDb.physicalUnits.values()) {
              if (u.unitNumber === roomNumber || u.unitNumber === roomNumber.replace('ROOM-', '') || u.unitId === roomNumber) {
                targetDbUnit = u;
                break;
              }
            }
          }
          if (!targetDbUnit) {
            targetDbUnit = resortDb.physicalUnits.get('UNIT-STD-101');
          }

          // Flip unit on pmsTapeChart to OCCUPIED
          const unit = this.state.units.get(roomNumber) ?? this.state.units.get('UNIT-STD-101');
          if (unit) {
            unit.foOccupancyStatus = 'OCCUPIED';
            unit.assignedReservationId = resId;
          }

          const dbStayId = `STAY-${resId}`;
          const resolvedUnitId = targetDbUnit?.unitId ?? unit?.unitId ?? 'UNIT-STD-101';
          const checkedInAtIso = new Date().toISOString();
          const stayRecord = {
            stayId: dbStayId,
            reservationId: resId,
            unitId: resolvedUnitId,
            roomNumber,
            guestName,
            checkedInAt: checkedInAtIso,
            kbsStatus: 'DISPATCHED_EGM',
            occupancyStatus: 'OCCUPIED',
          };
          const existingStayIdx = this.state.checkedInStays.findIndex(
            (s) => s['stayId'] === dbStayId,
          );
          if (existingStayIdx >= 0) {
            this.state.checkedInStays[existingStayIdx] = {
              ...this.state.checkedInStays[existingStayIdx],
              ...stayRecord,
            };
          } else {
            this.state.checkedInStays.push(stayRecord);
          }

          // Remove or mark in arrivals
          const arrIdx = this.state.arrivals.findIndex((a) => a['reservationId'] === resId);
          if (arrIdx >= 0) {
            this.state.arrivals[arrIdx] = {
              ...this.state.arrivals[arrIdx],
              checkedIn: true,
              kbsStagingStatus: 'CHECKED_IN',
            };
          }

          // Open folio window in folioBilling
          const folioKey = `FOL-${resId}`;
          if (!this.state.liveFolios.has(folioKey)) {
            this.state.liveFolios.set(folioKey, {
              folioId: folioKey,
              windows: [
                { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '0.00' },
                { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00' },
                { windowNumber: 3, purpose: 'W3_MEDICAL_CLINIC_13L', sellerVkn: '9990002222', balanceTry: '0.00' },
                { windowNumber: 4, purpose: 'W4_HOA_UTILITY', sellerVkn: '9990003333', balanceTry: '0.00' },
              ],
              totalBalanceMoney: Money.zero('TRY'),
              lineItems: [],
            });
          }

          // Activate wristband
          const wbKey = `WB-${resId}`;
          this.state.liveWristbands.set(wbKey, {
            wristbandId: wbKey,
            balanceMoney: Money.zero('TRY'),
            creditLimitMoney: Money.from('2000.00', 'TRY'),
          });

          // Add GIRIS_BILDIRIMI event in logoAndGibOutbox
          this.state.liveOutboxItems.push({
            id: `OUTBOX-KBS-${resId}`,
            voucherType: 'GIRIS_BILDIRIMI',
            auxilCode: 'KBS_HOTEL',
            status: 'STAGED',
            docNumber: `KBS-${resId}`,
            date: new Date().toISOString(),
          });

          // Synchronize into resortDb
          if (targetDbUnit) {
            targetDbUnit.foOccupancyStatus = 'OCCUPIED';
            targetDbUnit.assignedReservationId = resId;
            targetDbUnit.activeStayId = dbStayId;
            targetDbUnit.currentGuestName = guestName;
          }

          let dbRes = resortDb.reservations.get(resId);
          if (!dbRes) {
            dbRes = {
              reservationId: resId,
              guestName,
              checkInDate: resortDb.businessDate,
              checkOutDate: '2026-11-15',
              categoryCode: targetDbUnit?.categoryCode ?? 'STD_ROOM',
              assignedUnitId: targetDbUnit?.unitId ?? 'UNIT-STD-101',
              status: 'CHECKED_IN',
              ratePlanCode: 'BAR_STANDARD',
              agreedNightlyRateTryString: '3500.00',
              childAges: [],
              vipTier: (input['vipTier'] as string) ?? 'STANDARD',
              createdAt: new Date().toISOString(),
            };
            resortDb.reservations.set(resId, dbRes);
          } else {
            dbRes.status = 'CHECKED_IN';
            if (targetDbUnit) dbRes.assignedUnitId = targetDbUnit.unitId;
          }

          resortDb.stays.set(dbStayId, {
            stayId: dbStayId,
            reservationId: resId,
            unitId: resolvedUnitId,
            guestName,
            checkInAt: checkedInAtIso,
            kbsStatus: 'DISPATCHED_EGM',
            folioId: `FOLIO-${resId}-W1`,
            wristbandUid: `WB-${resId}`,
            keycardState: 'ACTIVE',
          });

          for (const qCard of resortDb.queueRoomCards.values()) {
            if (qCard.reservationId === resId || (targetDbUnit && qCard.unitId === targetDbUnit.unitId)) {
              qCard.status = 'ACTIVATED';
              qCard.keycardState = 'ACTIVE';
            }
          }

          resortDb.outboxEvents.push({
            eventId: `EV-KBS-${resId}-${Date.now()}`,
            channel: 'KBS_EGM',
            referenceId: dbStayId,
            status: 'QUEUED',
            payloadSummary: `GIRIS_BILDIRIMI stay=${dbStayId} unit=${targetDbUnit?.unitId ?? roomNumber} guest=${guestName}`,
            createdAt: new Date().toISOString(),
          });

          const staysCopy = [...this.state.checkedInStays];
          dResult['checkedInStays'] = staysCopy;
          baseResponse['checkedInStays'] = staysCopy;
        }
        break;
      }

      // 4. queueRoom
      case 'queueRoom': {
        if (procedure === 'escalateQueuePriority') {
          const queueId = (input['queueId'] as string) ?? (baseResponse['queueId'] as string) ?? 'Q-002';
          const card = this.state.liveQueueCards.get(queueId);
          if (card) {
            card['priorityScore'] = 150;
            card['priorityTier'] = 'P1_EMERGENCY_EXPEDITE';
            card['status'] = 'ESCALATED';
            card['escalatedAt'] = new Date().toISOString();
          }

          // Mark unit priority in hkEffortCredit
          const roomToEscalate = card ? (card['assignedRoom'] as string) : 'ROOM-205';
          const task = this.state.liveWorkBoard.find((t) => t['roomNumber'] === roomToEscalate);
          if (task) {
            task['priorityTier'] = 'P1_EMERGENCY_EXPEDITE';
          }

          const cardsList = Array.from(this.state.liveQueueCards.values()).map((c) => ({ ...c }));
          dResult['liveQueueCards'] = cardsList;
          baseResponse['liveQueueCards'] = cardsList;
        }
        break;
      }

      // 5. folioBilling
      case 'folioBilling': {
        const isSettlePayment =
          rawProcedure === 'settleFolioPayment' ||
          procedure === 'settleFolioPayment' ||
          input['actionType'] === 'SETTLE_PAYMENT' ||
          input['tenderType'] !== undefined;

        const isVoidRebate =
          rawProcedure === 'voidOrRebateFolioLine' ||
          procedure === 'voidOrRebateFolioLine' ||
          input['actionType'] === 'VOID_REBATE' ||
          input['operation'] === 'VOID_LINE' ||
          input['operation'] === 'PARTIAL_REBATE';

        const isSplitTransfer =
          !isSettlePayment &&
          !isVoidRebate &&
          (rawProcedure === 'splitTransferFolioLine' ||
            rawProcedure === 'splitTransferWindow' ||
            procedure === 'splitTransferFolioLine' ||
            input['actionType'] === 'SPLIT_TRANSFER' ||
            input['sourceWindowNumber'] !== undefined ||
            input['sourceWindow'] !== undefined ||
            input['targetWindowNumber'] !== undefined ||
            input['targetWindow'] !== undefined ||
            input['splitPercent'] !== undefined ||
            input['splitRatioPercent'] !== undefined ||
            input['transferAmountTry'] !== undefined);

        if (isSettlePayment) {
          const folioId = (input['folioId'] as string) ?? 'FOL-001';
          const windowNumber =
            parseInt(String(input['windowNumber'] ?? input['window'] ?? 1), 10) || 1;
          const tenderType = String(input['tenderType'] ?? 'CASH_TRY');
          const fxCurrency =
            input['fxCurrency'] === 'EUR' || input['fxCurrency'] === 'USD'
              ? (input['fxCurrency'] as 'EUR' | 'USD')
              : undefined;
          const fxAmountStr =
            typeof input['fxAmount'] === 'string' && input['fxAmount'].trim()
              ? input['fxAmount'].trim()
              : undefined;
          const tcmbExchangeRateStr =
            typeof input['tcmbExchangeRate'] === 'string' && input['tcmbExchangeRate'].trim()
              ? input['tcmbExchangeRate'].trim()
              : undefined;
          const cariAccountCode =
            typeof input['cariAccountCode'] === 'string' && input['cariAccountCode'].trim()
              ? input['cariAccountCode'].trim()
              : undefined;
          const cardLast4 =
            typeof input['cardLast4'] === 'string' && input['cardLast4'].trim()
              ? input['cardLast4'].trim()
              : undefined;
          const payerVknOverride =
            typeof input['payerVknOverride'] === 'string' && input['payerVknOverride'].trim()
              ? input['payerVknOverride'].trim()
              : undefined;

          let folio = this.state.liveFolios.get(folioId);
          if (!folio) {
            folio = {
              folioId,
              windows: [
                {
                  windowNumber: 1,
                  purpose: 'W1_ACCOMMODATION_AGENCY',
                  payerRoutingRole: 'AGENCY_OR_COMPANY_CARI',
                  sellerVkn: '9990001111',
                  balanceTry: '8500.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(1),
                },
                {
                  windowNumber: 2,
                  purpose: 'W2_GUEST_EXTRAS',
                  payerRoutingRole: 'GUEST_PERSONAL_EXTRAS',
                  sellerVkn: '9990001111',
                  balanceTry: '640.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(2),
                },
                {
                  windowNumber: 3,
                  purpose: 'W3_MEDICAL_CLINIC_13L',
                  payerRoutingRole: 'MEDICAL_CLINIC_13L',
                  sellerVkn: '9990002222',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(3),
                },
                {
                  windowNumber: 4,
                  purpose: 'W4_HOA_UTILITY',
                  payerRoutingRole: 'TIMESHARE_HOA_DUES',
                  sellerVkn: '9990003333',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(4),
                },
              ],
              totalBalanceMoney: Money.from('9140.00', 'TRY'),
              lineItems: [],
            };
            this.state.liveFolios.set(folioId, folio);
          }

          const targetWin =
            folio.windows.find((w) => w.windowNumber === windowNumber) ?? folio.windows[0]!;
          if (!targetWin.lineItems) {
            targetWin.lineItems = createInitialFolioWindowLineItems(targetWin.windowNumber);
          }
          if (payerVknOverride) {
            targetWin.sellerVkn = payerVknOverride;
          }

          const winOldMoney = parseMoneySafe(targetWin.balanceTry);
          let paymentMoney = Money.zero('TRY');

          if (fxCurrency && fxAmountStr && tcmbExchangeRateStr) {
            const convertedDec = toDecimal(fxAmountStr).mul(toDecimal(tcmbExchangeRateStr));
            paymentMoney = Money.from(convertedDec, 'TRY');
          } else if (input['amountTry'] !== undefined) {
            paymentMoney = parseMoneySafe(input['amountTry']);
          }

          if (paymentMoney.isZero()) {
            paymentMoney = !winOldMoney.isZero()
              ? winOldMoney
              : Money.from('1000.00', 'TRY');
          }

          const newWinMoney =
            winOldMoney.toKurus() >= paymentMoney.toKurus()
              ? winOldMoney.subtract(paymentMoney)
              : Money.zero('TRY');
          targetWin.balanceTry = newWinMoney.amount.toFixed(2);
          const prevSettledMoney = parseMoneySafe(targetWin.settledTry ?? '0.00');
          targetWin.settledTry = prevSettledMoney.add(paymentMoney).amount.toFixed(2);
          targetWin.status = newWinMoney.isZero() ? 'SETTLED_ZERO_BALANCE' : 'OPEN';

          let recomputedTotal = Money.zero('TRY');
          for (const w of folio.windows) {
            recomputedTotal = recomputedTotal.add(parseMoneySafe(w.balanceTry));
          }
          folio.totalBalanceMoney = recomputedTotal;

          const paymentEntryId = `PMT-${Date.now()}`;
          const paymentCode = `PMT-${tenderType}`;
          const negAmountStr = `-${paymentMoney.toJSON().amount}`;
          const paymentDesc =
            (input['description'] as string) ??
            `Payment Settlement (${tenderType})${fxCurrency ? ` [${fxAmountStr} ${fxCurrency} @ ${tcmbExchangeRateStr}]` : ''}${cardLast4 ? ` [Card *${cardLast4}]` : ''}${cariAccountCode ? ` [Cari: ${cariAccountCode}]` : ''}`;

          targetWin.lineItems.push({
            entryId: paymentEntryId,
            date: this.state.businessDate,
            code: paymentCode,
            description: paymentDesc,
            amountTry: negAmountStr,
            lineType: 'PAYMENT',
          });

          const paymentRecord: Record<string, unknown> = {
            lineId: paymentEntryId,
            lineItemId: paymentEntryId,
            entryId: paymentEntryId,
            code: paymentCode,
            folioId,
            actionType: 'SETTLE_PAYMENT',
            lineType: 'PAYMENT',
            windowNumber: targetWin.windowNumber,
            tenderType,
            amountTry: negAmountStr,
            paidAmountTry: paymentMoney.toJSON().amount,
            grossAmountTry: negAmountStr,
            grossTryString: negAmountStr,
            chargeTry: `-${paymentMoney.format()}`,
            sellerVkn: targetWin.sellerVkn,
            ...(fxCurrency ? { fxCurrency } : {}),
            ...(fxAmountStr ? { fxAmount: fxAmountStr } : {}),
            ...(tcmbExchangeRateStr ? { tcmbExchangeRate: tcmbExchangeRateStr } : {}),
            ...(cariAccountCode ? { cariAccountCode } : {}),
            ...(cardLast4 ? { cardLast4 } : {}),
            ...(payerVknOverride ? { payerVknOverride } : {}),
            description: paymentDesc,
            postedAt: new Date().toISOString(),
          };
          this.state.livePostedLineItems.push(paymentRecord);
          folio.lineItems.push(paymentRecord);

          // Mirror onto FOLIO-1001 if FOL-001 was targeted (or vice versa)
          const companionFolioId =
            folioId === 'FOL-001'
              ? 'FOLIO-1001'
              : folioId === 'FOLIO-1001'
                ? 'FOL-001'
                : undefined;
          if (companionFolioId && this.state.liveFolios.has(companionFolioId)) {
            const compFolio = this.state.liveFolios.get(companionFolioId)!;
            const compWin = compFolio.windows.find(
              (w) => w.windowNumber === targetWin.windowNumber,
            );
            if (compWin) {
              if (!compWin.lineItems) {
                compWin.lineItems = createInitialFolioWindowLineItems(compWin.windowNumber);
              }
              compWin.lineItems.push({
                entryId: paymentEntryId,
                date: this.state.businessDate,
                code: paymentCode,
                description: paymentDesc,
                amountTry: negAmountStr,
                lineType: 'PAYMENT',
              });
              const compOldMoney = parseMoneySafe(compWin.balanceTry);
              const compNewMoney =
                compOldMoney.toKurus() >= paymentMoney.toKurus()
                  ? compOldMoney.subtract(paymentMoney)
                  : Money.zero('TRY');
              compWin.balanceTry = compNewMoney.amount.toFixed(2);
              compWin.settledTry = parseMoneySafe(compWin.settledTry ?? '0.00')
                .add(paymentMoney)
                .amount.toFixed(2);
              compWin.status = compNewMoney.isZero() ? 'SETTLED_ZERO_BALANCE' : 'OPEN';
              let compTotal = Money.zero('TRY');
              for (const w of compFolio.windows) {
                compTotal = compTotal.add(parseMoneySafe(w.balanceTry));
              }
              compFolio.totalBalanceMoney = compTotal;
            }
          }

          if (tenderType === 'CITY_LEDGER_CARI') {
            const arInvoiceRecord = {
              invoiceId: `AR-INV-${Date.now()}`,
              folioId,
              windowNumber: targetWin.windowNumber,
              cariAccountCode: cariAccountCode ?? '120.01.ETS001',
              payerVkn: payerVknOverride ?? targetWin.sellerVkn,
              amountTry: paymentMoney.toJSON().amount,
              status: 'OPEN_RECEIVABLE',
              postedAt: new Date().toISOString(),
            };
            this.state.liveArInvoices.push(arInvoiceRecord);
            this.state.totalArBalanceMoney = this.state.totalArBalanceMoney.add(paymentMoney);
          }

          const winCopy = folio.windows.map((w) => ({
            ...w,
            ...(w.lineItems ? { lineItems: w.lineItems.map((li) => ({ ...li })) } : {}),
          }));
          const postedCopy = [...this.state.livePostedLineItems];
          dResult['actionType'] = 'SETTLE_PAYMENT';
          dResult['windowNumber'] = targetWin.windowNumber;
          dResult['tenderType'] = tenderType;
          dResult['paidAmountTry'] = paymentMoney.toJSON().amount;
          dResult['windowBalanceTry'] = targetWin.balanceTry;
          dResult['windowStatus'] = targetWin.status;
          dResult['windows'] = winCopy;
          dResult['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['livePostedLineItems'] = postedCopy;

          baseResponse['actionType'] = 'SETTLE_PAYMENT';
          baseResponse['windowNumber'] = targetWin.windowNumber;
          baseResponse['tenderType'] = tenderType;
          baseResponse['paidAmountTry'] = paymentMoney.toJSON().amount;
          baseResponse['windowBalanceTry'] = targetWin.balanceTry;
          baseResponse['windowStatus'] = targetWin.status;
          baseResponse['windows'] = winCopy;
          baseResponse['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['livePostedLineItems'] = postedCopy;
        } else if (isVoidRebate) {
          const folioId = (input['folioId'] as string) ?? 'FOL-001';
          const windowNumber =
            parseInt(String(input['windowNumber'] ?? input['window'] ?? 1), 10) || 1;
          const entryId = String(
            input['entryId'] ?? input['lineId'] ?? input['code'] ?? 'RM-101',
          );
          const operation =
            input['operation'] === 'PARTIAL_REBATE' ? 'PARTIAL_REBATE' : 'VOID_LINE';
          const reasonCode = String(input['reasonCode'] ?? 'TARIFF_DISPUTE_REBATE');
          const authorizedByActorId = String(
            input['authorizedByActorId'] ?? 'FOM-AUTH-01',
          );

          let folio = this.state.liveFolios.get(folioId);
          if (!folio) {
            folio = {
              folioId,
              windows: [
                {
                  windowNumber: 1,
                  purpose: 'W1_ACCOMMODATION_AGENCY',
                  payerRoutingRole: 'AGENCY_OR_COMPANY_CARI',
                  sellerVkn: '9990001111',
                  balanceTry: '8500.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(1),
                },
                {
                  windowNumber: 2,
                  purpose: 'W2_GUEST_EXTRAS',
                  payerRoutingRole: 'GUEST_PERSONAL_EXTRAS',
                  sellerVkn: '9990001111',
                  balanceTry: '640.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(2),
                },
                {
                  windowNumber: 3,
                  purpose: 'W3_MEDICAL_CLINIC_13L',
                  payerRoutingRole: 'MEDICAL_CLINIC_13L',
                  sellerVkn: '9990002222',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(3),
                },
                {
                  windowNumber: 4,
                  purpose: 'W4_HOA_UTILITY',
                  payerRoutingRole: 'TIMESHARE_HOA_DUES',
                  sellerVkn: '9990003333',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(4),
                },
              ],
              totalBalanceMoney: Money.from('9140.00', 'TRY'),
              lineItems: [],
            };
            this.state.liveFolios.set(folioId, folio);
          }

          const targetWin =
            folio.windows.find((w) => w.windowNumber === windowNumber) ?? folio.windows[0]!;
          if (!targetWin.lineItems) {
            targetWin.lineItems = createInitialFolioWindowLineItems(targetWin.windowNumber);
          }

          const matchedWinLine = targetWin.lineItems.find(
            (li) => li.entryId === entryId || li.code === entryId,
          );
          const explicitRebateMoney = parseMoneySafe(
            input['rebateAmountTry'] ?? input['amountTry'],
          );
          const matchedMoney = matchedWinLine
            ? parseMoneySafe(matchedWinLine.amountTry)
            : Money.zero('TRY');
          const winOldMoney = parseMoneySafe(targetWin.balanceTry);

          const voidMoney = !explicitRebateMoney.isZero()
            ? explicitRebateMoney
            : !matchedMoney.isZero()
              ? matchedMoney
              : !winOldMoney.isZero()
                ? winOldMoney
                : Money.from('500.00', 'TRY');

          const newWinMoney =
            winOldMoney.toKurus() >= voidMoney.toKurus()
              ? winOldMoney.subtract(voidMoney)
              : Money.zero('TRY');
          targetWin.balanceTry = newWinMoney.amount.toFixed(2);
          targetWin.status = newWinMoney.isZero() ? 'SETTLED_ZERO_BALANCE' : 'OPEN';

          let recomputedTotal = Money.zero('TRY');
          for (const w of folio.windows) {
            recomputedTotal = recomputedTotal.add(parseMoneySafe(w.balanceTry));
          }
          folio.totalBalanceMoney = recomputedTotal;

          const negVoidStr = `-${voidMoney.toJSON().amount}`;
          const voidEntryId = `VOID-${entryId}-${Date.now()}`;
          const voidDesc =
            (input['description'] as string) ??
            `${operation} on ${entryId} [Reason: ${reasonCode}] (Auth: ${authorizedByActorId})`;

          targetWin.lineItems.push({
            entryId: voidEntryId,
            date: this.state.businessDate,
            code: entryId,
            description: voidDesc,
            amountTry: negVoidStr,
            lineType: 'VOID_REBATE',
          });

          const voidRecord: Record<string, unknown> = {
            lineId: voidEntryId,
            lineItemId: voidEntryId,
            entryId,
            code: entryId,
            folioId,
            actionType: 'VOID_REBATE',
            lineType: 'VOID_REBATE',
            operation,
            reasonCode,
            authorizedByActorId,
            windowNumber: targetWin.windowNumber,
            amountTry: negVoidStr,
            voidedAmountTry: voidMoney.toJSON().amount,
            grossAmountTry: negVoidStr,
            grossTryString: negVoidStr,
            chargeTry: `-${voidMoney.format()}`,
            sellerVkn: targetWin.sellerVkn,
            description: voidDesc,
            postedAt: new Date().toISOString(),
          };
          this.state.livePostedLineItems.push(voidRecord);
          folio.lineItems.push(voidRecord);

          // Mirror onto companion folio
          const companionFolioId =
            folioId === 'FOL-001'
              ? 'FOLIO-1001'
              : folioId === 'FOLIO-1001'
                ? 'FOL-001'
                : undefined;
          if (companionFolioId && this.state.liveFolios.has(companionFolioId)) {
            const compFolio = this.state.liveFolios.get(companionFolioId)!;
            const compWin = compFolio.windows.find(
              (w) => w.windowNumber === targetWin.windowNumber,
            );
            if (compWin) {
              if (!compWin.lineItems) {
                compWin.lineItems = createInitialFolioWindowLineItems(compWin.windowNumber);
              }
              compWin.lineItems.push({
                entryId: voidEntryId,
                date: this.state.businessDate,
                code: entryId,
                description: voidDesc,
                amountTry: negVoidStr,
                lineType: 'VOID_REBATE',
              });
              const compOldMoney = parseMoneySafe(compWin.balanceTry);
              const compNewMoney =
                compOldMoney.toKurus() >= voidMoney.toKurus()
                  ? compOldMoney.subtract(voidMoney)
                  : Money.zero('TRY');
              compWin.balanceTry = compNewMoney.amount.toFixed(2);
              compWin.status = compNewMoney.isZero() ? 'SETTLED_ZERO_BALANCE' : 'OPEN';
              let compTotal = Money.zero('TRY');
              for (const w of compFolio.windows) {
                compTotal = compTotal.add(parseMoneySafe(w.balanceTry));
              }
              compFolio.totalBalanceMoney = compTotal;
            }
          }

          const winCopy = folio.windows.map((w) => ({
            ...w,
            ...(w.lineItems ? { lineItems: w.lineItems.map((li) => ({ ...li })) } : {}),
          }));
          const postedCopy = [...this.state.livePostedLineItems];
          dResult['actionType'] = 'VOID_REBATE';
          dResult['windowNumber'] = targetWin.windowNumber;
          dResult['entryId'] = entryId;
          dResult['operation'] = operation;
          dResult['reasonCode'] = reasonCode;
          dResult['voidedAmountTry'] = voidMoney.toJSON().amount;
          dResult['windowBalanceTry'] = targetWin.balanceTry;
          dResult['windowStatus'] = targetWin.status;
          dResult['windows'] = winCopy;
          dResult['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['livePostedLineItems'] = postedCopy;

          baseResponse['actionType'] = 'VOID_REBATE';
          baseResponse['windowNumber'] = targetWin.windowNumber;
          baseResponse['entryId'] = entryId;
          baseResponse['operation'] = operation;
          baseResponse['reasonCode'] = reasonCode;
          baseResponse['voidedAmountTry'] = voidMoney.toJSON().amount;
          baseResponse['windowBalanceTry'] = targetWin.balanceTry;
          baseResponse['windowStatus'] = targetWin.status;
          baseResponse['windows'] = winCopy;
          baseResponse['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['livePostedLineItems'] = postedCopy;
        } else if (isSplitTransfer) {
          const folioId = (input['folioId'] as string) ?? 'FOL-001';
          const sourceWindowNumber =
            parseInt(String(input['sourceWindowNumber'] ?? input['sourceWindow'] ?? input['fromWindow'] ?? 1), 10) || 1;
          const targetWindowNumber =
            parseInt(String(input['targetWindowNumber'] ?? input['targetWindow'] ?? input['toWindow'] ?? 2), 10) || 2;
          const rawSplitPct = input['splitPercent'] ?? input['splitRatioPercent'];
          const splitRatioPercent =
            rawSplitPct !== undefined ? (parseInt(String(rawSplitPct), 10) || 50) : 100;

          let folio = this.state.liveFolios.get(folioId);
          if (!folio) {
            folio = {
              folioId,
              windows: [
                {
                  windowNumber: 1,
                  purpose: 'W1_ACCOMMODATION_AGENCY',
                  payerRoutingRole: 'AGENCY_OR_COMPANY_CARI',
                  sellerVkn: '9990001111',
                  balanceTry: '8500.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(1),
                },
                {
                  windowNumber: 2,
                  purpose: 'W2_GUEST_EXTRAS',
                  payerRoutingRole: 'GUEST_PERSONAL_EXTRAS',
                  sellerVkn: '9990001111',
                  balanceTry: '640.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(2),
                },
                {
                  windowNumber: 3,
                  purpose: 'W3_MEDICAL_CLINIC_13L',
                  payerRoutingRole: 'MEDICAL_CLINIC_13L',
                  sellerVkn: '9990002222',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(3),
                },
                {
                  windowNumber: 4,
                  purpose: 'W4_HOA_UTILITY',
                  payerRoutingRole: 'TIMESHARE_HOA_DUES',
                  sellerVkn: '9990003333',
                  balanceTry: '0.00',
                  settledTry: '0.00',
                  status: 'OPEN',
                  lineItems: createInitialFolioWindowLineItems(4),
                },
              ],
              totalBalanceMoney: Money.from('9140.00', 'TRY'),
              lineItems: [],
            };
            this.state.liveFolios.set(folioId, folio);
          }

          // Ensure all 4 Seller VKN windows exist on the folio
          const defaultWindowDefs = [
            {
              windowNumber: 1,
              purpose: 'W1_ACCOMMODATION_AGENCY',
              payerRoutingRole: 'AGENCY_OR_COMPANY_CARI' as FolioPayerRoutingRole,
              sellerVkn: '9990001111',
              balanceTry: '0.00',
              settledTry: '0.00',
              status: 'OPEN' as const,
            },
            {
              windowNumber: 2,
              purpose: 'W2_GUEST_EXTRAS',
              payerRoutingRole: 'GUEST_PERSONAL_EXTRAS' as FolioPayerRoutingRole,
              sellerVkn: '9990001111',
              balanceTry: '0.00',
              settledTry: '0.00',
              status: 'OPEN' as const,
            },
            {
              windowNumber: 3,
              purpose: 'W3_MEDICAL_CLINIC_13L',
              payerRoutingRole: 'MEDICAL_CLINIC_13L' as FolioPayerRoutingRole,
              sellerVkn: '9990003333',
              balanceTry: '0.00',
              settledTry: '0.00',
              status: 'OPEN' as const,
            },
            {
              windowNumber: 4,
              purpose: 'W4_HOA_UTILITY',
              payerRoutingRole: 'TIMESHARE_HOA_DUES' as FolioPayerRoutingRole,
              sellerVkn: '9990004444',
              balanceTry: '0.00',
              settledTry: '0.00',
              status: 'OPEN' as const,
            },
          ];
          for (const def of defaultWindowDefs) {
            if (!folio.windows.some((w) => w.windowNumber === def.windowNumber)) {
              folio.windows.push({
                ...def,
                lineItems: createInitialFolioWindowLineItems(def.windowNumber),
              });
            }
          }

          const sourceWin = folio.windows.find((w) => w.windowNumber === sourceWindowNumber) ?? folio.windows[0]!;
          const targetWin = folio.windows.find((w) => w.windowNumber === targetWindowNumber) ?? folio.windows[1] ?? folio.windows[0]!;

          if (!sourceWin.lineItems) {
            sourceWin.lineItems = createInitialFolioWindowLineItems(sourceWin.windowNumber);
          }
          if (!targetWin.lineItems) {
            targetWin.lineItems = createInitialFolioWindowLineItems(targetWin.windowNumber);
          }

          // Optional Same-VKN vs Cross-VKN configuration on targetWin / Window 2
          const targetSellerVkn =
            typeof input['targetSellerVkn'] === 'string' && input['targetSellerVkn'].trim()
              ? input['targetSellerVkn'].trim()
              : typeof input['window2SellerVkn'] === 'string' && input['window2SellerVkn'].trim()
                ? input['window2SellerVkn'].trim()
                : undefined;
          if (targetSellerVkn) {
            targetWin.sellerVkn = targetSellerVkn;
            if (targetSellerVkn === '9990001111' || targetSellerVkn === 'VKN_HOTEL_OPCO_01') {
              targetWin.payerRoutingRole = 'GUEST_PERSONAL_EXTRAS';
              targetWin.sellerTitle = 'Narven Otelcilik A.Ş. (VKN_HOTEL_OPCO_01)';
            } else if (targetSellerVkn === '9990004444' || targetSellerVkn === 'VKN_HOA_DEVREMULK_02') {
              targetWin.payerRoutingRole = 'TIMESHARE_HOA_DUES';
              targetWin.sellerTitle = 'Narven Termal Devremülk İşletme Koop. (VKN_HOA_DEVREMULK_02)';
            }
          }

          const entryId =
            (input['entryId'] as string) ??
            (input['lineId'] as string) ??
            (input['lineItemId'] as string) ??
            (input['code'] as string);
          const matchedLine = entryId
            ? folio.lineItems.find((li) => li['lineId'] === entryId || li['lineItemId'] === entryId || li['entryId'] === entryId)
            : undefined;
          const matchedWinLineIdx = entryId
            ? sourceWin.lineItems.findIndex((li) => li.entryId === entryId || li.code === entryId)
            : -1;
          const matchedWinLine =
            matchedWinLineIdx >= 0 ? sourceWin.lineItems[matchedWinLineIdx] : undefined;

          const explicitMoney = parseMoneySafe(
            input['transferAmountTry'] ?? input['amountTry'] ?? input['chargeMoney'],
          );
          const matchedWinLineMoney = matchedWinLine
            ? parseMoneySafe(matchedWinLine.amountTry)
            : Money.zero('TRY');
          const matchedLineMoney = matchedLine
            ? parseMoneySafe(matchedLine['amountTry'] ?? matchedLine['grossTryString'] ?? matchedLine['chargeTry'])
            : Money.zero('TRY');
          const sourceWinOldMoney = parseMoneySafe(sourceWin.balanceTry);
          const targetWinOldMoney = parseMoneySafe(targetWin.balanceTry);

          const baseToSplitMoney = !explicitMoney.isZero()
            ? explicitMoney
            : !matchedWinLineMoney.isZero()
              ? matchedWinLineMoney
              : !matchedLineMoney.isZero()
                ? matchedLineMoney
                : !sourceWinOldMoney.isZero()
                  ? sourceWinOldMoney
                  : Money.from('1000.00', 'TRY');

          let retainedMoney = Money.zero('TRY');
          let transferredMoney = baseToSplitMoney;

          if (splitRatioPercent > 0 && splitRatioPercent < 100) {
            const allocated = allocateKurusWaterfall(baseToSplitMoney, [
              100 - splitRatioPercent,
              splitRatioPercent,
            ]);
            retainedMoney = allocated[0] ?? Money.zero('TRY');
            transferredMoney = allocated[1] ?? baseToSplitMoney;
          }

          // Mutate sourceWin.lineItems and targetWin.lineItems
          const transferDesc =
            (input['description'] as string) ??
            (matchedWinLine
              ? `${matchedWinLine.description} (Split/Transfer ${splitRatioPercent}% W${sourceWin.windowNumber} -> W${targetWin.windowNumber})`
              : `Split/Transfer (${splitRatioPercent}%) W${sourceWin.windowNumber} -> W${targetWin.windowNumber}`);

          if (matchedWinLine && matchedWinLineIdx >= 0) {
            if (retainedMoney.isZero()) {
              sourceWin.lineItems.splice(matchedWinLineIdx, 1);
            } else {
              matchedWinLine.amountTry = retainedMoney.amount.toFixed(2);
            }
          } else {
            sourceWin.lineItems.push({
              entryId: entryId ?? `TRFOUT-${Date.now()}`,
              date: this.state.businessDate,
              code: entryId ?? 'TRF-OUT',
              description: transferDesc,
              amountTry: `-${transferredMoney.amount.toFixed(2)}`,
              lineType: 'TRANSFER_OUT',
            });
          }

          targetWin.lineItems.push({
            entryId: matchedWinLine?.entryId ?? entryId ?? `TRFIN-${Date.now()}`,
            date: matchedWinLine?.date ?? this.state.businessDate,
            code: matchedWinLine?.code ?? entryId ?? 'TRF-IN',
            description: transferDesc,
            amountTry: transferredMoney.amount.toFixed(2),
            lineType: 'TRANSFER_IN',
          });

          // Deduct transferredMoney from sourceWindow and add to targetWindow while preserving totalBalanceMoney
          let newSourceMoney: Money;
          if (sourceWinOldMoney.toKurus() >= transferredMoney.toKurus()) {
            newSourceMoney = sourceWinOldMoney.subtract(transferredMoney);
          } else if (matchedWinLine) {
            let sumRemaining = Money.zero('TRY');
            for (const li of sourceWin.lineItems) {
              sumRemaining = sumRemaining.add(parseMoneySafe(li.amountTry));
            }
            newSourceMoney = sumRemaining;
          } else {
            newSourceMoney = retainedMoney;
          }
          const newTargetMoney = targetWinOldMoney.add(transferredMoney);

          sourceWin.balanceTry = newSourceMoney.amount.toFixed(2);
          targetWin.balanceTry = newTargetMoney.amount.toFixed(2);

          // Recompute totalBalanceMoney across all windows (zero kuruş leakage)
          let recomputedTotal = Money.zero('TRY');
          for (const w of folio.windows) {
            recomputedTotal = recomputedTotal.add(parseMoneySafe(w.balanceTry));
          }
          folio.totalBalanceMoney = recomputedTotal;

          if (matchedLine) {
            if (splitRatioPercent > 0 && splitRatioPercent < 100) {
              matchedLine['amountTry'] = retainedMoney.amount.toFixed(2);
              matchedLine['grossAmountTry'] = retainedMoney.amount.toFixed(2);
              matchedLine['grossTryString'] = retainedMoney.amount.toFixed(2);
              matchedLine['chargeTry'] = retainedMoney.format();
              matchedLine['windowNumber'] = sourceWin.windowNumber;
            } else {
              matchedLine['windowNumber'] = targetWin.windowNumber;
              matchedLine['sellerVkn'] = targetWin.sellerVkn;
            }
          }

          const resolvedEntryId = entryId ?? matchedWinLine?.code;
          const splitLineRecord: Record<string, unknown> = {
            lineId: resolvedEntryId ?? `SPLIT-${Date.now()}`,
            lineItemId: `SPLIT-${Date.now()}`,
            ...(resolvedEntryId ? { entryId: resolvedEntryId, code: resolvedEntryId } : {}),
            folioId,
            actionType: 'SPLIT_TRANSFER',
            lineType: 'TRANSFER_IN',
            windowNumber: targetWin.windowNumber,
            sourceWindowNumber: sourceWin.windowNumber,
            targetWindowNumber: targetWin.windowNumber,
            sourceWindow: sourceWin.windowNumber,
            targetWindow: targetWin.windowNumber,
            splitRatioPercent,
            transferredAmountTry: transferredMoney.amount.toFixed(2),
            amountTry: transferredMoney.amount.toFixed(2),
            grossAmountTry: transferredMoney.amount.toFixed(2),
            grossTryString: transferredMoney.amount.toFixed(2),
            chargeTry: transferredMoney.format(),
            sellerVkn: targetWin.sellerVkn,
            description: transferDesc,
            postedAt: new Date().toISOString(),
          };
          this.state.livePostedLineItems.push(splitLineRecord);
          folio.lineItems.push(splitLineRecord);

          // Mirror onto companion folio (FOLIO-1001 <-> FOL-001) when entryId is provided
          const companionFolioId =
            folioId === 'FOL-001'
              ? 'FOLIO-1001'
              : folioId === 'FOLIO-1001'
                ? 'FOL-001'
                : undefined;
          if (companionFolioId && this.state.liveFolios.has(companionFolioId)) {
            const compFolio = this.state.liveFolios.get(companionFolioId)!;
            const compSrc = compFolio.windows.find(
              (w) => w.windowNumber === sourceWin.windowNumber,
            );
            const compTgt = compFolio.windows.find(
              (w) => w.windowNumber === targetWin.windowNumber,
            );
            if (compSrc && compTgt) {
              if (!compSrc.lineItems) {
                compSrc.lineItems = createInitialFolioWindowLineItems(compSrc.windowNumber);
              }
              if (!compTgt.lineItems) {
                compTgt.lineItems = createInitialFolioWindowLineItems(compTgt.windowNumber);
              }
              const compMatchIdx = entryId
                ? compSrc.lineItems.findIndex((li) => li.entryId === entryId || li.code === entryId)
                : -1;
              if (compMatchIdx >= 0) {
                if (retainedMoney.isZero()) {
                  compSrc.lineItems.splice(compMatchIdx, 1);
                } else {
                  compSrc.lineItems[compMatchIdx]!.amountTry = retainedMoney.amount.toFixed(2);
                }
              }
              compTgt.lineItems.push({
                entryId: matchedWinLine?.entryId ?? entryId ?? `TRFIN-${Date.now()}`,
                date: matchedWinLine?.date ?? this.state.businessDate,
                code: matchedWinLine?.code ?? entryId ?? 'TRF-IN',
                description: transferDesc,
                amountTry: transferredMoney.amount.toFixed(2),
                lineType: 'TRANSFER_IN',
              });
              const compSrcOld = parseMoneySafe(compSrc.balanceTry);
              const compTgtOld = parseMoneySafe(compTgt.balanceTry);
              compSrc.balanceTry = (
                compSrcOld.toKurus() >= transferredMoney.toKurus()
                  ? compSrcOld.subtract(transferredMoney)
                  : retainedMoney
              ).amount.toFixed(2);
              compTgt.balanceTry = compTgtOld.add(transferredMoney).amount.toFixed(2);
              let compTot = Money.zero('TRY');
              for (const w of compFolio.windows) {
                compTot = compTot.add(parseMoneySafe(w.balanceTry));
              }
              compFolio.totalBalanceMoney = compTot;
            }
          }

          // Mirror into resortDb
          let dbFolio = resortDb.folioWindows.get(folioId);
          if (!dbFolio) {
            dbFolio = {
              folioId,
              windowNo: sourceWin.windowNumber,
              stayId: `STAY-${folioId}`,
              vknOrTckn: sourceWin.sellerVkn,
              payerName: 'Guest Folio',
              balanceTryString: folio.totalBalanceMoney.amount.toFixed(2),
              lineItems: [],
              status: 'OPEN',
            };
            resortDb.folioWindows.set(folioId, dbFolio);
          } else {
            dbFolio.balanceTryString = folio.totalBalanceMoney.amount.toFixed(2);
          }

          const winCopy = folio.windows.map((w) => ({
            ...w,
            ...(w.lineItems ? { lineItems: w.lineItems.map((li) => ({ ...li })) } : {}),
          }));
          const postedCopy = [...this.state.livePostedLineItems];
          dResult['actionType'] = 'SPLIT_TRANSFER';
          dResult['sourceWindowNumber'] = sourceWin.windowNumber;
          dResult['targetWindowNumber'] = targetWin.windowNumber;
          dResult['splitRatioPercent'] = splitRatioPercent;
          dResult['transferredAmountTry'] = transferredMoney.amount.toFixed(2);
          if (resolvedEntryId) dResult['entryId'] = resolvedEntryId;
          dResult['windows'] = winCopy;
          dResult['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['livePostedLineItems'] = postedCopy;
          dResult['kurusLeakage'] = 0;

          baseResponse['actionType'] = 'SPLIT_TRANSFER';
          baseResponse['sourceWindowNumber'] = sourceWin.windowNumber;
          baseResponse['targetWindowNumber'] = targetWin.windowNumber;
          baseResponse['splitRatioPercent'] = splitRatioPercent;
          baseResponse['transferredAmountTry'] = transferredMoney.amount.toFixed(2);
          if (resolvedEntryId) baseResponse['entryId'] = resolvedEntryId;
          baseResponse['windows'] = winCopy;
          baseResponse['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['livePostedLineItems'] = postedCopy;
          baseResponse['kurusLeakage'] = 0;
        } else if (
          procedure === 'postFolioCharge' ||
          procedure === 'postFolioChargeWithWaterfall'
        ) {
          const folioId = (input['folioId'] as string) ?? 'FOL-001';
          const rawWinVal = input['windowNumber'] ?? input['window'] ?? input['windowId'] ?? 1;
          const parsedWinNum =
            typeof rawWinVal === 'number'
              ? rawWinVal
              : parseInt(String(rawWinVal).replace(/^WIN-/i, ''), 10);
          const windowNumber = parsedWinNum >= 1 && parsedWinNum <= 4 ? parsedWinNum : 1;
          let chargeMoney = parseMoneySafe(input['chargeMoney'] ?? input['amountTry']);
          if (chargeMoney.isZero() && dResult['waterfall']) {
            const wf = dResult['waterfall'] as Record<string, unknown>;
            chargeMoney = parseMoneySafe(wf['step8GrossFolioTotal']);
          }
          if (chargeMoney.isZero()) {
            chargeMoney = Money.from('1500.00', 'TRY');
          }

          let folio = this.state.liveFolios.get(folioId);
          if (!folio) {
            folio = {
              folioId,
              windows: [
                { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '0.00', status: 'OPEN', lineItems: [] },
                { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00', status: 'OPEN', lineItems: [] },
                { windowNumber: 3, purpose: 'W3_MEDICAL_CLINIC_13L', sellerVkn: '9990002222', balanceTry: '0.00', status: 'OPEN', lineItems: [] },
                { windowNumber: 4, purpose: 'W4_HOA_UTILITY', sellerVkn: '9990003333', balanceTry: '0.00', status: 'OPEN', lineItems: [] },
              ],
              totalBalanceMoney: Money.zero('TRY'),
              lineItems: [],
            };
            this.state.liveFolios.set(folioId, folio);
          }

          const targetWindow = folio.windows.find((w) => w.windowNumber === windowNumber) ?? folio.windows[0]!;
          const winOldMoney = parseMoneySafe(targetWindow.balanceTry);
          const newWinMoney = winOldMoney.add(chargeMoney);
          targetWindow.balanceTry = newWinMoney.amount.toFixed(2);
          targetWindow.status = newWinMoney.isZero() ? 'SETTLED_ZERO_BALANCE' : 'OPEN';
          if (Array.isArray(targetWindow.lineItems)) {
            targetWindow.lineItems.push({
              entryId: `LINE-${Date.now()}`,
              date: this.state.businessDate,
              code: String(input['departmentCode'] ?? 'CHG'),
              description: String(input['description'] ?? 'Posted Folio Charge'),
              amountTry: chargeMoney.amount.toFixed(2),
              lineType: 'CHARGE',
            });
          }
          let recomputedFolioTotal = Money.zero('TRY');
          for (const w of folio.windows) {
            recomputedFolioTotal = recomputedFolioTotal.add(parseMoneySafe(w.balanceTry));
          }
          folio.totalBalanceMoney = recomputedFolioTotal;

          const lineItem = {
            lineItemId: `LINE-${Date.now()}`,
            folioId,
            windowNumber: targetWindow.windowNumber,
            sellerVkn: targetWindow.sellerVkn,
            amountTry: chargeMoney.amount.toFixed(2),
            chargeTry: chargeMoney.format(),
            description: input['description'] ?? 'Posted Folio Charge',
            postedAt: new Date().toISOString(),
          };
          this.state.livePostedLineItems.push(lineItem);
          folio.lineItems.push(lineItem);

          // Mirror into resortDb
          let dbFolio = resortDb.folioWindows.get(folioId);
          if (!dbFolio) {
            for (const w of resortDb.folioWindows.values()) {
              if (w.windowNo === windowNumber || w.folioId.includes(folioId)) {
                dbFolio = w;
                break;
              }
            }
          }
          if (!dbFolio) {
            dbFolio = {
              folioId,
              windowNo: windowNumber,
              stayId: `STAY-${folioId}`,
              vknOrTckn: targetWindow.sellerVkn,
              payerName: 'Guest Folio',
              balanceTryString: '0.00',
              lineItems: [],
              status: 'OPEN',
            };
            resortDb.folioWindows.set(folioId, dbFolio);
          }
          const oldBalMoney = Money.from(dbFolio.balanceTryString, 'TRY');
          const newBalMoney = oldBalMoney.add(chargeMoney);
          dbFolio.balanceTryString = newBalMoney.toJSON().amount;
          dbFolio.lineItems.push({
            lineId: `LI-${Date.now()}`,
            postingDate: resortDb.businessDate,
            departmentCode: (input['departmentCode'] as string) ?? 'GUEST_FOLIO',
            description: (input['description'] as string) ?? 'Posted Folio Charge',
            grossTryString: chargeMoney.toJSON().amount,
          });

          const winCopy = folio.windows.map((w) => ({
            ...w,
            ...(w.lineItems ? { lineItems: w.lineItems.map((li) => ({ ...li })) } : {}),
          }));
          dResult['windowNumber'] = targetWindow.windowNumber;
          dResult['windows'] = winCopy;
          dResult['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          dResult['livePostedLineItems'] = [...this.state.livePostedLineItems];
          baseResponse['windowNumber'] = targetWindow.windowNumber;
          baseResponse['windows'] = winCopy;
          baseResponse['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
          baseResponse['livePostedLineItems'] = [...this.state.livePostedLineItems];
        }
        break;
      }

      // 6. nightAudit
      case 'nightAudit': {
        const actionType = input['actionType'] as string | undefined;
        const isExceptionResolution =
          procedure === 'resolveNightAuditException' ||
          rawProcedure === 'resolveNightAuditException' ||
          actionType === 'RESOLVE_DISCREPANCY' ||
          actionType === 'PROCESS_NO_SHOW' ||
          actionType === 'RESOLVE_DUE_OUT';

        if (isExceptionResolution) {
          const targetId = String(
            input['targetId'] ??
              input['discrepancyId'] ??
              input['reservationId'] ??
              input['unitNumber'] ??
              '',
          );
          const resolutionChoice = String(
            input['resolutionChoice'] ??
              input['resolutionNote'] ??
              'CONFIRM_HK_SLEEP_SKIP',
          );

          if (
            actionType === 'RESOLVE_DISCREPANCY' ||
            (!actionType &&
              this.state.nightAuditDiscrepancies.some(
                (d) => d.discrepancyId === targetId || d.unitNumber === targetId,
              ))
          ) {
            const disc =
              this.state.nightAuditDiscrepancies.find(
                (d) => d.discrepancyId === targetId || d.unitNumber === targetId,
              ) ??
              this.state.nightAuditDiscrepancies.find((d) => d.status === 'OPEN_EXCEPTION') ??
              this.state.nightAuditDiscrepancies[0];
            if (disc) {
              disc.status = 'RESOLVED';
              disc.resolutionNote = resolutionChoice;
              const matchedUnit = this.resolveUnitInState(disc.unitNumber);
              if (matchedUnit) {
                matchedUnit.hkConditionStatus = 'INSPECTED';
              }
            }
          } else if (
            actionType === 'PROCESS_NO_SHOW' ||
            (!actionType &&
              this.state.nightAuditDueInNoShows.some((n) => n.reservationId === targetId))
          ) {
            const noShow =
              this.state.nightAuditDueInNoShows.find(
                (n) => n.reservationId === targetId || n.unitNumber === targetId,
              ) ??
              this.state.nightAuditDueInNoShows.find((n) => n.status === 'PENDING_ARRIVAL') ??
              this.state.nightAuditDueInNoShows[0];
            if (noShow) {
              if (resolutionChoice === 'REINSTATE_ARRIVAL') {
                noShow.status = 'REINSTATED';
              } else {
                noShow.status = 'NO_SHOW_CHARGED';
                const penaltyMoney = parseMoneySafe(noShow.rateTry || '4200.00', 'TRY');
                const nsFolioId = `FOL-${noShow.reservationId}`;
                let nsFolio = this.state.liveFolios.get(nsFolioId) ?? this.state.liveFolios.get('FOL-001');
                if (!nsFolio) {
                  nsFolio = {
                    folioId: nsFolioId,
                    windows: [
                      { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '0.00' },
                      { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00' },
                      { windowNumber: 3, purpose: 'W3_MEDICAL_CLINIC_13L', sellerVkn: '9990002222', balanceTry: '0.00' },
                      { windowNumber: 4, purpose: 'W4_HOA_UTILITY', sellerVkn: '9990003333', balanceTry: '0.00' },
                    ],
                    totalBalanceMoney: Money.zero('TRY'),
                    lineItems: [],
                  };
                  this.state.liveFolios.set(nsFolioId, nsFolio);
                }
                const w1 = nsFolio.windows[0]!;
                w1.balanceTry = parseMoneySafe(w1.balanceTry).add(penaltyMoney).amount.toFixed(2);
                nsFolio.totalBalanceMoney = nsFolio.totalBalanceMoney.add(penaltyMoney);
                const penaltyLine = {
                  lineItemId: `LINE-NOSHOW-${Date.now()}`,
                  folioId: nsFolio.folioId,
                  windowNumber: 1,
                  departmentCode: 'NO-SHOW-1N',
                  chargeTry: penaltyMoney.format(),
                  amountTry: penaltyMoney.amount.toFixed(2),
                  description: `1-Night No-Show Penalty Charge (${noShow.reservationId})`,
                  postedAt: new Date().toISOString(),
                };
                nsFolio.lineItems.push(penaltyLine);
                this.state.livePostedLineItems.push(penaltyLine);
              }
            }
          } else if (
            actionType === 'RESOLVE_DUE_OUT' ||
            (!actionType &&
              this.state.nightAuditDueOuts.some(
                (d) => d.reservationId === targetId || d.unitNumber === targetId,
              ))
          ) {
            const dueOut =
              this.state.nightAuditDueOuts.find(
                (d) => d.reservationId === targetId || d.unitNumber === targetId,
              ) ??
              this.state.nightAuditDueOuts.find((d) => d.status === 'PENDING_DEPARTURE') ??
              this.state.nightAuditDueOuts[0];
            if (dueOut) {
              if (resolutionChoice === 'EXTEND_STAY_1N') {
                dueOut.status = 'EXTENDED_STAYOVER';
              } else {
                dueOut.status = 'CHECKED_OUT_ZERO_BAL';
                dueOut.balanceTry = '0.00';
              }
            }
          }

          const discCopy = this.state.nightAuditDiscrepancies.map((d) => ({ ...d }));
          const nsCopy = this.state.nightAuditDueInNoShows.map((n) => ({ ...n }));
          const doCopy = this.state.nightAuditDueOuts.map((o) => ({ ...o }));
          dResult['nightAuditDiscrepancies'] = discCopy;
          dResult['nightAuditDueInNoShows'] = nsCopy;
          dResult['nightAuditDueOuts'] = doCopy;
          baseResponse['nightAuditDiscrepancies'] = discCopy;
          baseResponse['nightAuditDueInNoShows'] = nsCopy;
          baseResponse['nightAuditDueOuts'] = doCopy;
        } else if (
          procedure === 'executeNightAuditRollover' ||
          procedure === 'executeNightAuditClosure' ||
          rawProcedure === 'executeNightAuditClosure' ||
          actionType === 'EXECUTE_EOD_ROLLOVER'
        ) {
          const nextDate = (input['nextBusinessDate'] as string) ?? '2026-11-13';
          const prevDate = this.state.businessDate;
          this.state.businessDate = nextDate;
          this.state.auditCompletedCount += 1;

          // 1. Ensure every active checked-in stay/reservation has a live folio in this.state.liveFolios
          const activeStayResMap = new Map<string, Record<string, unknown>>();
          for (const stay of this.state.checkedInStays) {
            const rId = String(stay['reservationId'] ?? stay['stayId'] ?? '');
            if (rId) activeStayResMap.set(rId, stay);
          }
          for (const [rId, res] of this.state.liveReservations.entries()) {
            const st = String(res['status'] ?? res['reservationStatus'] ?? '');
            if (st === 'CHECKED_IN' || st === 'OCCUPIED_STAYOVER') {
              const existingStay = activeStayResMap.get(rId) ?? {};
              activeStayResMap.set(rId, { ...res, ...existingStay });
            }
          }

          for (const [rId, stayOrRes] of activeStayResMap.entries()) {
            if (rId === 'RES-INIT-001' && this.state.liveFolios.has('FOL-001')) {
              continue;
            }
            const candidateIds = [
              typeof stayOrRes['folioId'] === 'string' ? stayOrRes['folioId'] : undefined,
              `FOL-${rId}`,
              `FOLIO-${rId}`,
            ].filter((x): x is string => Boolean(x));

            const alreadyHasFolio = candidateIds.some((fid) => this.state.liveFolios.has(fid));
            if (!alreadyHasFolio) {
              const newFolioId = candidateIds[0] ?? `FOL-${rId}`;
              this.state.liveFolios.set(newFolioId, {
                folioId: newFolioId,
                windows: [
                  { windowNumber: 1, purpose: 'W1_ACCOMMODATION_AGENCY', sellerVkn: '9990001111', balanceTry: '0.00' },
                  { windowNumber: 2, purpose: 'W2_GUEST_EXTRAS', sellerVkn: '9990001111', balanceTry: '0.00' },
                  { windowNumber: 3, purpose: 'W3_MEDICAL_CLINIC_13L', sellerVkn: '9990002222', balanceTry: '0.00' },
                  { windowNumber: 4, purpose: 'W4_HOA_UTILITY', sellerVkn: '9990003333', balanceTry: '0.00' },
                ],
                totalBalanceMoney: Money.zero('TRY'),
                lineItems: [],
              });
            }
          }

          // 2. Iterate over EVERY folio in this.state.liveFolios.entries() and post itemized nightly room + package + Law 7194 2% KV + 10% KDV
          let staysProcessedCount = 0;
          let totalRoomRevenueMoney = Money.zero('TRY');
          const postedAtIso = new Date().toISOString();

          for (const [folioId, folio] of this.state.liveFolios.entries()) {
            // Find matching stay/reservation rate if any
            let linkedStayOrRes: Record<string, unknown> | undefined;
            if (folioId === 'FOL-001') {
              linkedStayOrRes = activeStayResMap.get('RES-INIT-001');
            } else {
              const strippedId = folioId.replace(/^FOLIO-/, '').replace(/^FOL-/, '');
              linkedStayOrRes =
                activeStayResMap.get(strippedId) ??
                activeStayResMap.get(`RES-${strippedId}`) ??
                this.state.liveReservations.get(strippedId) ??
                this.state.liveReservations.get(`RES-${strippedId}`);
              if (!linkedStayOrRes) {
                for (const sr of activeStayResMap.values()) {
                  if (sr['folioId'] === folioId) {
                    linkedStayOrRes = sr;
                    break;
                  }
                }
              }
            }

            const folioRec = folio as unknown as Record<string, unknown>;
            const rawRateCandidate =
              folioId === 'FOL-001'
                ? (folioRec['nightlyRateTry'] ?? folioRec['rateTry'] ?? '4500.00')
                : (folioRec['nightlyRateTry'] ??
                    folioRec['rateTry'] ??
                    linkedStayOrRes?.['rateTry'] ??
                    linkedStayOrRes?.['nightlyRateTry'] ??
                    linkedStayOrRes?.['agreedNightlyRateTryString'] ??
                    linkedStayOrRes?.['netAccommodationAmount'] ??
                    '4500.00');

            let nightlyRate = parseMoneySafe(rawRateCandidate, 'TRY');
            if (nightlyRate.isZero() || nightlyRate.isNegative()) {
              nightlyRate = Money.from('4500.00', 'TRY');
            }

            // Decompose gross nightlyRate into:
            // - RM-NIGHTLY (75.00% of gross)
            // - PKG-BOARD (14.29% of gross -> RM + PKG = 89.29% Net Matrah = 1 / 1.12)
            // - TAX-KV-KDV (10.71% of gross = 2% Law 7194 Konaklama Vergisi + 10% KDV on Net Matrah)
            const [rmLineMoney, pkgLineMoney, taxLineMoney] = allocateKurusWaterfall(
              nightlyRate,
              [7500, 1429, 1071],
            );
            const rmMoney = rmLineMoney ?? Money.zero('TRY');
            const pkgMoney = pkgLineMoney ?? Money.zero('TRY');
            const taxMoney = taxLineMoney ?? Money.zero('TRY');
            const netMatrahMoney = rmMoney.add(pkgMoney);
            const [kvShare, kdvShare] = allocateKurusWaterfall(taxMoney, [2, 10]);
            const kvMoney = kvShare ?? Money.zero('TRY');
            const kdvMoney = kdvShare ?? Money.zero('TRY');

            if (folio.windows.length === 0) {
              folio.windows.push({
                windowNumber: 1,
                purpose: 'W1_ACCOMMODATION_AGENCY',
                sellerVkn: '9990001111',
                balanceTry: '0.00',
              });
            }
            const w1 = folio.windows[0]!;
            const newW1Money = parseMoneySafe(w1.balanceTry).add(nightlyRate);
            w1.balanceTry = folioId === 'FOL-001' ? newW1Money.format() : newW1Money.amount.toFixed(2);
            folio.totalBalanceMoney = folio.totalBalanceMoney.add(nightlyRate);

            const rmLine = {
              lineItemId: `LINE-NA-RM-${folioId}-${Date.now()}`,
              folioId,
              windowNumber: 1,
              departmentCode: 'RM-NIGHTLY',
              chargeCode: 'RM-NIGHTLY',
              chargeTry: rmMoney.format(),
              amountTry: rmMoney.amount.toFixed(2),
              netMatrahTry: netMatrahMoney.amount.toFixed(2),
              grossNightlyRateTry: nightlyRate.amount.toFixed(2),
              description: `Night Audit Automated Room Charge (RM-NIGHTLY - ${folioId})`,
              postedAt: postedAtIso,
            };
            const pkgLine = {
              lineItemId: `LINE-NA-PKG-${folioId}-${Date.now()}`,
              folioId,
              windowNumber: 1,
              departmentCode: 'PKG-BOARD',
              chargeCode: 'PKG-BOARD',
              chargeTry: pkgMoney.format(),
              amountTry: pkgMoney.amount.toFixed(2),
              description: `Night Audit Thermal Cure & Board Package (PKG-BOARD - ${folioId})`,
              postedAt: postedAtIso,
            };
            const taxLine = {
              lineItemId: `LINE-NA-TAX-${folioId}-${Date.now()}`,
              folioId,
              windowNumber: 1,
              departmentCode: 'TAX-KV-KDV',
              chargeCode: 'TAX-KV-KDV',
              chargeTry: taxMoney.format(),
              amountTry: taxMoney.amount.toFixed(2),
              konaklamaTaxTry: kvMoney.amount.toFixed(2),
              kdvTaxTry: kdvMoney.amount.toFixed(2),
              description: `Law 7194 2% Konaklama Vergisi + 10% KDV (TAX-KV-KDV - ${folioId})`,
              postedAt: postedAtIso,
            };

            folio.lineItems.push(rmLine, pkgLine, taxLine);
            this.state.livePostedLineItems.push(rmLine, pkgLine, taxLine);

            // Mirror folio posting into resortDb
            let dbFolio = resortDb.folioWindows.get(folioId);
            if (!dbFolio) {
              dbFolio = {
                folioId,
                windowNo: 1,
                stayId: `STAY-${folioId}`,
                vknOrTckn: w1.sellerVkn || '9990001111',
                payerName: 'In-House Stayover Folio',
                balanceTryString: folio.totalBalanceMoney.amount.toFixed(2),
                lineItems: [],
                status: 'OPEN',
              };
              resortDb.folioWindows.set(folioId, dbFolio);
            } else {
              dbFolio.balanceTryString = folio.totalBalanceMoney.amount.toFixed(2);
            }
            dbFolio.lineItems.push(
              {
                lineId: rmLine.lineItemId,
                postingDate: nextDate,
                departmentCode: 'RM-NIGHTLY',
                description: rmLine.description,
                grossTryString: rmMoney.amount.toFixed(2),
              },
              {
                lineId: pkgLine.lineItemId,
                postingDate: nextDate,
                departmentCode: 'PKG-BOARD',
                description: pkgLine.description,
                grossTryString: pkgMoney.amount.toFixed(2),
              },
              {
                lineId: taxLine.lineItemId,
                postingDate: nextDate,
                departmentCode: 'TAX-KV-KDV',
                description: taxLine.description,
                grossTryString: taxMoney.amount.toFixed(2),
              },
            );

            staysProcessedCount += 1;
            totalRoomRevenueMoney = totalRoomRevenueMoney.add(nightlyRate);
          }

          const totalRoomRevenuePostedTry = totalRoomRevenueMoney.amount.toFixed(2);

          // Mirror into resortDb
          resortDb.businessDate = nextDate;
          resortDb.nightAuditRuns.push({
            auditRunId: (baseResponse['auditRunId'] as string) ?? `audit_${Date.now()}`,
            businessDateBefore: prevDate,
            businessDateAfter: nextDate,
            staysProcessedCount,
            totalRoomRevenuePostedTryString: totalRoomRevenuePostedTry,
            executedAt: postedAtIso,
            status: 'COMPLETED',
          });
          resortDb.outboxEvents.push({
            eventId: `EV-GL-${Date.now()}`,
            channel: 'LOGO_REST_GL',
            referenceId: `AUDIT-${Date.now()}`,
            status: 'QUEUED',
            payloadSummary: `Night audit GL voucher rollover from ${prevDate} to ${nextDate} (${staysProcessedCount} stays, ${totalRoomRevenuePostedTry} TRY)`,
            createdAt: postedAtIso,
          });

          // Queue daily GL journal voucher in logoAndGibOutbox
          this.state.liveOutboxItems.push({
            id: `OUTBOX-GL-${Date.now()}`,
            voucherType: 'GL_VOUCHER',
            auxilCode: 'NA_GL_CLOSE',
            status: 'STAGED',
            docNumber: `VUK-NA-${nextDate}`,
            date: postedAtIso,
          });

          this.state.lastNightAuditClosure = {
            auditRunId: baseResponse['auditRunId'] ?? `audit_${Date.now()}`,
            businessDateClosed: input['businessDateToClose'] ?? prevDate,
            nextBusinessDate: nextDate,
            staysProcessedCount,
            totalRoomRevenuePostedTry,
            completedAt: postedAtIso,
          };

          dResult['businessDate'] = this.state.businessDate;
          dResult['auditCompletedCount'] = this.state.auditCompletedCount;
          dResult['staysProcessedCount'] = staysProcessedCount;
          dResult['totalRoomRevenuePostedTry'] = totalRoomRevenuePostedTry;
          dResult['lastNightAuditClosure'] = { ...this.state.lastNightAuditClosure };
          baseResponse['businessDate'] = this.state.businessDate;
          baseResponse['auditCompletedCount'] = this.state.auditCompletedCount;
          baseResponse['staysProcessedCount'] = staysProcessedCount;
          baseResponse['totalRoomRevenuePostedTry'] = totalRoomRevenuePostedTry;
          baseResponse['lastNightAuditClosure'] = { ...this.state.lastNightAuditClosure };
        }
        break;
      }

      // 7. rmsRateGrid
      case 'rmsRateGrid': {
        if (procedure === 'updateRateHurdle') {
          const categoryCode = (input['categoryCode'] as string) ?? 'STD_ROOM_A';
          const hurdleMultiplier = input['hurdleMultiplier'] ? String(input['hurdleMultiplier']) : '1.15';
          const cell = this.state.liveRateCells.find((c) => c['categoryCode'] === categoryCode);
          if (cell) {
            cell['hurdleMultiplier'] = hurdleMultiplier;
            cell['updatedAt'] = new Date().toISOString();
          } else {
            this.state.liveRateCells.push({
              stayDate: '2026-11-13',
              categoryCode,
              hurdleMultiplier,
              barRateTry: '5200.00',
              hurdleRateTry: '4800.00',
            });
          }
          const cellsCopy = [...this.state.liveRateCells];
          dResult['liveRateCells'] = cellsCopy;
          baseResponse['liveRateCells'] = cellsCopy;
        }
        break;
      }

      // 8. b2bTourOperator
      case 'b2bTourOperator': {
        const isFiyatKontrol =
          rawProcedure === 'verifyAgencyProformaFiyatKontrol' ||
          procedure === 'verifyAgencyProformaFiyatKontrol' ||
          input['proformaGrossTry'] !== undefined ||
          input['agencyAmountTry'] !== undefined ||
          input['proformaAmountTry'] !== undefined ||
          input['contractExpectedTry'] !== undefined;

        if (isFiyatKontrol) {
          const contractCode =
            (input['contractCode'] as string) ??
            (input['contractId'] as string) ??
            'CTR-ETS-2026';
          const agencyCode = (input['agencyCode'] as string) ?? 'AGY-ETS';

          const proformaMoney = parseMoneySafe(
            input['proformaGrossTry'] ??
              input['agencyAmountTry'] ??
              input['proformaAmountTry'] ??
              '40375.00',
          );

          let expectedMoney: Money;
          if (
            input['contractExpectedTry'] !== undefined ||
            input['expectedAmountTry'] !== undefined
          ) {
            expectedMoney = parseMoneySafe(
              input['contractExpectedTry'] ?? input['expectedAmountTry'],
            );
          } else if (input['baseTariffTry'] !== undefined) {
            let tariffDec = parseMoneySafe(input['baseTariffTry']).amount;
            const eb1 = toDecimal((input['eb1DiscountPct'] as string | number) ?? '0');
            const eb2 = toDecimal((input['eb2DiscountPct'] as string | number) ?? '0');
            const eb3 = toDecimal((input['eb3DiscountPct'] as string | number) ?? '0');
            const one = toDecimal('1');
            tariffDec = tariffDec
              .mul(one.sub(eb1))
              .mul(one.sub(eb2))
              .mul(one.sub(eb3));
            expectedMoney = Money.from(tariffDec.toFixed(2), 'TRY');
          } else {
            expectedMoney = Money.from('40375.00', 'TRY');
          }

          const varianceKurus = proformaMoney.toKurus() - expectedMoney.toKurus();
          const absVarianceKurus = varianceKurus < 0n ? -varianceKurus : varianceKurus;
          const absVarianceMoney = Money.fromKurus(absVarianceKurus, 'TRY');
          const signPrefix = varianceKurus < 0n ? '-' : '';
          const proformaVarianceTry = `${signPrefix}${absVarianceMoney.amount.toFixed(2)}`;
          const status =
            varianceKurus === 0n ? 'RECONCILED_ZERO_VARIANCE' : 'DISPUTED_RATE_VARIANCE';

          const auditFields = {
            contractCode,
            contractId: (input['contractId'] as string) ?? contractCode,
            agencyCode,
            proformaGrossTry: proformaMoney.amount.toFixed(2),
            contractExpectedTry: expectedMoney.amount.toFixed(2),
            proformaVarianceTry,
            proformaVarianceKurus: String(varianceKurus),
            fiyatKontrolStatus: status,
            status,
            reconciled: varianceKurus === 0n,
            auditedAt: new Date().toISOString(),
          };

          const existingCtr = this.state.liveContracts.find(
            (c) => c['contractCode'] === contractCode || c['contractId'] === contractCode,
          );
          if (existingCtr) {
            Object.assign(existingCtr, auditFields);
          } else {
            this.state.liveContracts.push({
              committedRooms: 30,
              utilizedRooms: 22,
              remainingRooms: 8,
              releaseDays: 7,
              stopSaleActive: false,
              chainedDiscountRule: '15% EB + 5% SPO',
              freePaxRule: '20+1',
              ...auditFields,
            });
          }

          const ctrCopy = [...this.state.liveContracts];
          dResult['proformaGrossTry'] = auditFields.proformaGrossTry;
          dResult['contractExpectedTry'] = auditFields.contractExpectedTry;
          dResult['proformaVarianceTry'] = proformaVarianceTry;
          dResult['proformaFiyatKontrolVarianceTry'] = proformaVarianceTry;
          dResult['fiyatKontrolVarianceTry'] = proformaVarianceTry;
          dResult['status'] = status;
          dResult['fiyatKontrolStatus'] = status;
          dResult['liveContracts'] = ctrCopy;

          baseResponse['proformaGrossTry'] = auditFields.proformaGrossTry;
          baseResponse['contractExpectedTry'] = auditFields.contractExpectedTry;
          baseResponse['proformaVarianceTry'] = proformaVarianceTry;
          baseResponse['fiyatKontrolVarianceTry'] = proformaVarianceTry;
          baseResponse['status'] = status;
          baseResponse['fiyatKontrolStatus'] = status;
          baseResponse['liveContracts'] = ctrCopy;
        } else if (procedure === 'updateStopSaleRelease') {
          const contractCode = (input['contractCode'] as string) ?? 'CTR-ETS-2026';
          const stopSale = Boolean(input['stopSale']);
          const ctr = this.state.liveContracts.find((c) => c['contractCode'] === contractCode);
          if (ctr) {
            ctr['stopSaleActive'] = stopSale;
            ctr['updatedAt'] = new Date().toISOString();
          }
          const ctrCopy = [...this.state.liveContracts];
          dResult['liveContracts'] = ctrCopy;
          baseResponse['liveContracts'] = ctrCopy;
        }
        break;
      }

      // 9. cityLedgerAr
      case 'cityLedgerAr': {
        if (procedure === 'generateBatchAgencyInvoice') {
          const invMoney = Money.from('72000.00', 'TRY');
          this.state.totalArBalanceMoney = this.state.totalArBalanceMoney.add(invMoney);

          const arInv = {
            invoiceNumber: baseResponse['invoiceNumber'] ?? `GIB2026${Date.now().toString().slice(-9)}`,
            agencyCode: input['agencyCode'] ?? 'AGY-ETS',
            grossTry: invMoney.format(),
            generatedAt: new Date().toISOString(),
          };
          this.state.liveArInvoices.push(arInv);

          const invCopy = [...this.state.liveArInvoices];
          dResult['liveArInvoices'] = invCopy;
          dResult['totalArBalanceTry'] = this.state.totalArBalanceMoney.format();
          baseResponse['liveArInvoices'] = invCopy;
          baseResponse['totalArBalanceTry'] = this.state.totalArBalanceMoney.format();
        }
        break;
      }

      // 10. kurFarkiSettlement
      case 'kurFarkiSettlement': {
        if (procedure === 'postKurFarkiInvoice') {
          const kfRecord = {
            voucherId: baseResponse['voucherId'] ?? `KF-${Date.now().toString().slice(-8)}`,
            grossKurFarkiTry: dResult['grossKurFarkiTry'] ?? '1700.00',
            logoGlAccountCode: baseResponse['logoGlAccountCode'] ?? '646.01.001',
            postedAt: new Date().toISOString(),
          };
          this.state.liveKurFarkiAdjustments.push(kfRecord);

          const kfCopy = [...this.state.liveKurFarkiAdjustments];
          dResult['liveKurFarkiAdjustments'] = kfCopy;
          baseResponse['liveKurFarkiAdjustments'] = kfCopy;
        }
        break;
      }

      // 11. logoAndGibOutbox
      case 'logoAndGibOutbox': {
        if (procedure === 'retryFailedOutboxVoucher') {
          for (const item of this.state.liveOutboxItems) {
            if (item['status'] === 'FAILED_RETRY' || item['status'] === 'STAGED') {
              item['status'] = 'DISPATCHED';
              item['dispatchedAt'] = new Date().toISOString();
            }
          }
          const outboxCopy = [...this.state.liveOutboxItems];
          dResult['liveOutboxItems'] = outboxCopy;
          baseResponse['liveOutboxItems'] = outboxCopy;
        }
        break;
      }

      // 12. timeshareTourCark
      case 'timeshareTourCark': {
        if (procedure === 'assignTourToCarkRep') {
          const tourId = (input['tourId'] as string) ?? (baseResponse['tourId'] as string) ?? 'TOUR-101';
          const repId = (input['assignedRepId'] as string) ?? 'REP-AYSE';
          this.state.liveCarkTours.push({
            tourId,
            assignedRepId: repId,
            assignedAt: new Date().toISOString(),
          });
          const carkCopy = [...this.state.liveCarkTours];
          dResult['liveCarkTours'] = carkCopy;
          baseResponse['liveCarkTours'] = carkCopy;
        }
        break;
      }

      // 13. devremulkContractCayma
      case 'devremulkContractCayma': {
        if (
          procedure === 'processContractCaymaNotice' ||
          procedure === 'exerciseStatutoryCoolingOffCancellation'
        ) {
          const contractId = (input['contractId'] as string) ?? (baseResponse['contractId'] as string) ?? 'DVR-2026-081';
          const resolvedStatus = (baseResponse['resolvedStatus'] as string) ?? (dResult['resolvedStatus'] as string) ?? 'CAYMA_EXERCISED_WITHIN_14D';
          const ctr = this.state.liveDevremulkContracts.get(contractId);
          if (ctr) {
            ctr['contractStatus'] = resolvedStatus;
            ctr['caymaExercisedAt'] = new Date().toISOString();
          }

          // CRITICAL RIPPLE TO SENET VAULT: Cancel linked notes
          for (const [noteId, note] of this.state.liveSenetNotes.entries()) {
            if (note['contractId'] === contractId || noteId.startsWith(`SNT-${contractId}`)) {
              note['status'] = 'CANCELLED_CAYMA';
              note['cancelledAt'] = new Date().toISOString();
            }
          }

          // Mirror into resortDb
          const dbCtr = resortDb.devremulkContracts.get(contractId);
          if (dbCtr) {
            dbCtr.contractStatus = 'COOLING_OFF_CANCELLED';
          }
          for (const note of resortDb.senetNotes.values()) {
            if (note.contractId === contractId || (note.senetId ?? '').includes(contractId)) {
              note.status = 'CANCELLED_CAYMA';
            }
          }

          if (!dResult['resolvedStatus']) {
            dResult['resolvedStatus'] = resolvedStatus;
          }
          if (!baseResponse['resolvedStatus']) {
            baseResponse['resolvedStatus'] = resolvedStatus;
          }
        }
        break;
      }

      // 14. senetVault
      case 'senetVault': {
        if (
          procedure === 'registerSenetCollection' ||
          procedure === 'recordSenetCollectionOrProtest'
        ) {
          const noteId = (input['noteId'] as string) ?? (baseResponse['noteId'] as string) ?? 'SNT-2026-001';
          const note = this.state.liveSenetNotes.get(noteId);
          if (note) {
            note['status'] = 'PAID_SETTLED';
            note['collectedAt'] = new Date().toISOString();
          }

          // Mirror into resortDb
          const dbNote = resortDb.senetNotes.get(noteId);
          if (dbNote) {
            dbNote.status = 'COLLECTED';
          }

          const notesList = Array.from(this.state.liveSenetNotes.values()).map((n) => ({ ...n }));
          dResult['liveSenetNotes'] = notesList;
          baseResponse['liveSenetNotes'] = notesList;
        }
        break;
      }

      // 15. hoaAidatAndAssembly
      case 'hoaAidatAndAssembly': {
        const isAssemblyBallot =
          rawProcedure === 'castGeneralAssemblyArsaPayiVote' ||
          procedure === 'castGeneralAssemblyArsaPayiVote' ||
          input['voteChoice'] !== undefined ||
          input['resolutionId'] !== undefined ||
          input['arsaPayiNumerator'] !== undefined ||
          input['isBoardMember'] !== undefined;

        if (isAssemblyBallot) {
          const resolutionId = (input['resolutionId'] as string) ?? 'RES-KMK-2026-01';
          const ownerId = (input['ownerId'] as string) ?? 'OWN-KMK-001';
          const voteChoice = ((input['voteChoice'] as string) ?? 'KABUL') as
            | 'KABUL'
            | 'RED'
            | 'CEKIMSER';
          const arsaPayiDenominator =
            parseInt(String(input['arsaPayiDenominator'] ?? 23400), 10) || 23400;
          const oneThirdCapNumerator = Math.floor(arsaPayiDenominator / 3);
          const rawNumerator =
            parseInt(String(input['arsaPayiNumerator'] ?? input['arsaPayiShares'] ?? 1), 10) || 1;
          const isBoardMember = Boolean(input['isBoardMember'] ?? false);
          const isNonIbraExplicit =
            input['isIbraVote'] === false || input['resolutionType'] === 'NON_IBRA';
          const ibraConflictOfInterestExcluded = isBoardMember && !isNonIbraExplicit;

          const votingCapApplied =
            !ibraConflictOfInterestExcluded && rawNumerator > oneThirdCapNumerator;
          const effectiveArsaPayiNumerator = ibraConflictOfInterestExcluded
            ? 0
            : votingCapApplied
              ? oneThirdCapNumerator
              : rawNumerator;
          const ballotStatus = ibraConflictOfInterestExcluded
            ? 'EXCLUDED_KMK_31_IBRA_CONFLICT'
            : votingCapApplied
              ? 'RECORDED_CAPPED_AT_ONE_THIRD'
              : 'RECORDED_FULL_WEIGHT';

          const ballotRecord = {
            entryType: 'GENERAL_ASSEMBLY_BALLOT',
            resolutionId,
            ownerId,
            voteChoice,
            rawArsaPayiNumerator: rawNumerator,
            arsaPayiNumerator: effectiveArsaPayiNumerator,
            effectiveArsaPayiNumerator,
            arsaPayiDenominator,
            oneThirdCapNumerator,
            votingCapApplied,
            isBoardMember,
            ibraConflictOfInterestExcluded,
            ballotStatus,
            castAt: new Date().toISOString(),
          };
          this.state.liveHoaLedgers.push(ballotRecord);

          const hoaCopy = [...this.state.liveHoaLedgers];
          dResult['resolutionId'] = resolutionId;
          dResult['ownerId'] = ownerId;
          dResult['voteChoice'] = voteChoice;
          dResult['rawArsaPayiNumerator'] = rawNumerator;
          dResult['arsaPayiNumerator'] = effectiveArsaPayiNumerator;
          dResult['effectiveArsaPayiNumerator'] = effectiveArsaPayiNumerator;
          dResult['oneThirdCapNumerator'] = oneThirdCapNumerator;
          dResult['votingCapApplied'] = votingCapApplied;
          dResult['isBoardMember'] = isBoardMember;
          dResult['ibraConflictOfInterestExcluded'] = ibraConflictOfInterestExcluded;
          dResult['ballotStatus'] = ballotStatus;
          dResult['liveHoaLedgers'] = hoaCopy;

          baseResponse['resolutionId'] = resolutionId;
          baseResponse['ownerId'] = ownerId;
          baseResponse['voteChoice'] = voteChoice;
          baseResponse['rawArsaPayiNumerator'] = rawNumerator;
          baseResponse['arsaPayiNumerator'] = effectiveArsaPayiNumerator;
          baseResponse['effectiveArsaPayiNumerator'] = effectiveArsaPayiNumerator;
          baseResponse['oneThirdCapNumerator'] = oneThirdCapNumerator;
          baseResponse['votingCapApplied'] = votingCapApplied;
          baseResponse['isBoardMember'] = isBoardMember;
          baseResponse['ibraConflictOfInterestExcluded'] = ibraConflictOfInterestExcluded;
          baseResponse['ballotStatus'] = ballotStatus;
          baseResponse['liveHoaLedgers'] = hoaCopy;
        } else if (procedure === 'postMonthlyAidatAssessment') {
          const period = (input['periodMonth'] as string) ?? '2026-11';
          this.state.liveHoaLedgers.push({
            periodMonth: period,
            assessedTry: baseResponse['totalAssessedTry'] ?? '1950000.00',
            assessedAt: new Date().toISOString(),
          });
          const hoaCopy = [...this.state.liveHoaLedgers];
          dResult['liveHoaLedgers'] = hoaCopy;
          baseResponse['liveHoaLedgers'] = hoaCopy;
        }
        break;
      }

      // 16. rentalPoolMahsup
      case 'rentalPoolMahsup': {
        if (procedure === 'executeAidatMahsupOffset') {
          const ownerId = (input['ownerId'] as string) ?? 'OWN-8821';
          this.state.liveRentalPoolOffsets.push({
            ownerId,
            offsetAmountTry: baseResponse['offsetAmountTry'] ?? '4500.00',
            clearedAt: new Date().toISOString(),
          });
          const offsetsCopy = [...this.state.liveRentalPoolOffsets];
          dResult['liveRentalPoolOffsets'] = offsetsCopy;
          baseResponse['liveRentalPoolOffsets'] = offsetsCopy;
        }
        break;
      }

      // 17. posTouchTerminal
      case 'posTouchTerminal': {
        if (
          procedure === 'closeAdisyonCheckToFolio' ||
          procedure === 'settlePosCheckWithSplit'
        ) {
          const checkId = (input['checkId'] as string) ?? 'CHK-001';
          const check = this.state.livePosChecks.get(checkId);
          if (check) {
            check['settledStatus'] = 'CLOSED_SETTLED';
          }

          // RIPPLE TO KDS: Create and fire ticket
          const kdsId = `kds_${checkId}`;
          this.state.liveKdsTickets.set(kdsId, {
            ticketId: kdsId,
            tableNumber: check ? check['tableNumber'] : 'Table 4',
            status: 'FIRED_TO_STATION',
            firedAt: new Date().toISOString(),
          });

          // RIPPLE TO WMS: Deduct from FEFO lot
          if (this.state.liveLots.length > 0) {
            const lot = this.state.liveLots[0]!;
            const prevUnits = parseInt(String(lot['quantityOnHand'] ?? 45), 10) || 45;
            lot['quantityOnHand'] = Math.max(0, prevUnits - 2);
          }

          // RIPPLE TO FOLIO: Post charge to guest folio Window 2
          const folio = this.state.liveFolios.get('FOL-001');
          if (folio) {
            const chargeMoney = parseMoneySafe(input['chargeMoney'] ?? input['amountTry'] ?? '900.00');
            const w2 = folio.windows[1] ?? folio.windows[0]!;
            w2.balanceTry = parseMoneySafe(w2.balanceTry).add(chargeMoney).format();
            folio.totalBalanceMoney = folio.totalBalanceMoney.add(chargeMoney);
            this.state.livePostedLineItems.push({
              lineItemId: `LINE-POS-${Date.now()}`,
              folioId: 'FOL-001',
              windowNumber: w2.windowNumber,
              chargeTry: chargeMoney.format(),
              description: `POS Check ${checkId} Settlement`,
              postedAt: new Date().toISOString(),
            });
          }

          // Mirror into resortDb
          let dbCheck = resortDb.posChecks.get(checkId);
          if (dbCheck) {
            dbCheck.status = 'SETTLED';
          } else {
            resortDb.posChecks.set(checkId, {
              checkId,
              outletId: 'OUTLET-MAIN',
              tableNo: (check ? (check['tableNumber'] as string) : undefined) ?? 'Table 4',
              status: 'SETTLED',
              grossTotalTryString: '850.00',
              items: [],
            });
          }
          for (const w of resortDb.folioWindows.values()) {
            if (w.windowNo === 2) {
              const curBal = Money.from(w.balanceTryString, 'TRY');
              w.balanceTryString = curBal.add(Money.from('850.00', 'TRY')).toJSON().amount;
              break;
            }
          }

          const checksList = Array.from(this.state.livePosChecks.values()).map((c) => ({ ...c }));
          dResult['livePosChecks'] = checksList;
          baseResponse['livePosChecks'] = checksList;
        }
        break;
      }

      // 18. kitchenCourseKds
      case 'kitchenCourseKds': {
        if (
          procedure === 'advanceCourseFiring' ||
          procedure === 'bumpKdsTicketCourseState'
        ) {
          const ticketId = (input['ticketId'] as string) ?? 'kds_CHK-001';
          const targetState = (input['targetState'] as string) ?? 'EXPO_READY';
          const ticket = this.state.liveKdsTickets.get(ticketId);
          if (ticket) {
            ticket['status'] = targetState;
            ticket['firedTimestamp'] = new Date().toISOString();
          }

          // Mirror into resortDb
          let dbTicket = resortDb.kdsTickets.get(ticketId);
          if (dbTicket) {
            dbTicket.courseState = 'FIRED_TO_STATION';
          } else {
            resortDb.kdsTickets.set(ticketId, {
              ticketId,
              checkId: 'CHK-001',
              tableNo: 'Table 7',
              stationCode: 'HOT_LINE',
              activeCourseNo: 1,
              courseState: 'FIRED_TO_STATION',
              updatedAt: new Date().toISOString(),
            });
          }

          const ticketsList = Array.from(this.state.liveKdsTickets.values()).map((t) => ({ ...t }));
          dResult['liveKdsTickets'] = ticketsList;
          baseResponse['liveKdsTickets'] = ticketsList;
        }
        break;
      }

      // 19. wristbandWallet
      case 'wristbandWallet': {
        if (
          procedure === 'topUpWristbandBalance' ||
          procedure === 'chargeOrTopUpWristband'
        ) {
          const wbId = (input['wristbandId'] as string) ?? 'WB-NFC-771';
          let wb = this.state.liveWristbands.get(wbId);
          if (!wb) {
            wb = {
              wristbandId: wbId,
              balanceMoney: Money.from('600.00', 'TRY'),
              creditLimitMoney: Money.from('2000.00', 'TRY'),
            };
            this.state.liveWristbands.set(wbId, wb);
          }

          const topUpVal = parseMoneySafe(input['topUpAmountTry'] ?? input['balanceMoney']);
          const spendVal = parseMoneySafe(input['chargeMoney']);
          if (!topUpVal.isZero()) {
            wb.balanceMoney = wb.balanceMoney.add(topUpVal);
          } else if (!spendVal.isZero()) {
            wb.balanceMoney = wb.balanceMoney.subtract(spendVal);
          }

          dResult['currentBalanceTry'] = wb.balanceMoney.format();
          dResult['remainingBalanceTry'] = wb.balanceMoney.format();
          baseResponse['currentBalanceTry'] = wb.balanceMoney.format();
          baseResponse['remainingBalanceTry'] = wb.balanceMoney.format();
        }
        break;
      }

      // 20. wmsFefoAndButchery
      case 'wmsFefoAndButchery': {
        if (procedure === 'recordButcheryYieldBreakdown') {
          const cuts = [
            { code: 'BEEF_TENDERLOIN', name: 'Bonfile', allocatedCostTry: '25000.00' },
            { code: 'BEEF_RIBEYE', name: 'Antrikot', allocatedCostTry: '35000.00' },
            { code: 'BEEF_MINCE', name: 'Kiyma', allocatedCostTry: '60000.00' },
          ];
          for (const c of cuts) {
            this.state.liveLots.push({
              lotId: `LOT-${c.code}-${Date.now()}`,
              skuCode: `SKU-${c.code}`,
              quantityOnHand: 25,
              unitCostTry: '1000.00',
              expiryDate: '2026-11-20',
            });
          }

          // Mirror into resortDb
          const butcheryLotId = `LOT-BUTCHERY-${Date.now()}`;
          resortDb.wmsStockLots.set(butcheryLotId, {
            lotId: butcheryLotId,
            skuCode: 'SKU-BEEF-TENDERLOIN',
            itemName: 'Dana Bonfile Yield',
            expiryDate: '2026-11-20',
            remainingQtyString: '25.00',
            unitCode: 'KG',
            status: 'AVAILABLE',
          });

          const lotsCopy = [...this.state.liveLots];
          dResult['liveLots'] = lotsCopy;
          baseResponse['liveLots'] = lotsCopy;
        }
        break;
      }

      // 21. blindReceivingThreeWayMatch
      case 'blindReceivingThreeWayMatch': {
        if (
          procedure === 'confirmBlindReceivingGoods' ||
          procedure === 'verifyThreeWayPurchaseMatch'
        ) {
          const poNumber = (input['poNumber'] as string) ?? 'PO-2026-881';
          const po = this.state.livePurchaseOrders.find((p) => p['poNumber'] === poNumber);
          if (po) {
            po['threeWayMatchStatus'] = 'THREE_WAY_MATCHED';
            po['matchedAt'] = new Date().toISOString();
          }
          const poCopy = [...this.state.livePurchaseOrders];
          dResult['livePurchaseOrders'] = poCopy;
          baseResponse['livePurchaseOrders'] = poCopy;
        }
        break;
      }

      // 22. spaFiveDGrid
      case 'spaFiveDGrid': {
        if (
          procedure === 'bookSpaTreatment' ||
          procedure === 'bookFiveDSpaAppointment'
        ) {
          const bkgId = (input['bookingId'] as string) ?? (baseResponse['bookingId'] as string) ?? 'SPA-BKG-001';
          this.state.liveBookedAppointments.push({
            bookingId: bkgId,
            roomId: input['roomId'] ?? 'CABIN-02',
            therapistId: 'TH-EMRE',
            bookedAt: new Date().toISOString(),
          });

          // Mirror into resortDb
          const spaBkgId = bkgId;
          resortDb.spaAppointments.set(spaBkgId, {
            appointmentId: spaBkgId,
            guestName: 'Spa Guest',
            treatmentCode: 'TRT-THERMAL-MUD',
            therapistId: 'TH-EMRE',
            roomId: (input['roomId'] as string) ?? 'CABIN-02',
            equipmentId: 'EQ-MUD-01',
            slotStartIso: new Date().toISOString(),
            slotEndIso: new Date(Date.now() + 3600000).toISOString(),
            status: 'BOOKED',
          });

          const bkgCopy = [...this.state.liveBookedAppointments];
          dResult['liveBookedAppointments'] = bkgCopy;
          baseResponse['liveBookedAppointments'] = bkgCopy;
        }
        break;
      }

      // 23. aileBanyosuTurnaround
      case 'aileBanyosuTurnaround': {
        if (
          procedure === 'completeBathCleaningTurnaround' ||
          procedure === 'completeBathHydroSanitization'
        ) {
          const suiteId = (input['suiteId'] as string) ?? 'SPA-AILE-BANYOSU-1';
          const suite = this.state.liveSuites.find((s) => s['suiteId'] === suiteId);
          if (suite) {
            suite['status'] = 'VACANT_SANITIZED';
            suite['turnaroundStatus'] = 'INSPECTED_READY';
            suite['inspectedAt'] = new Date().toISOString();
          }
          const suitesCopy = [...this.state.liveSuites];
          dResult['liveSuites'] = suitesCopy;
          baseResponse['liveSuites'] = suitesCopy;
        }
        break;
      }

      // 24. ftrClinic13l
      case 'ftrClinic13l': {
        if (
          procedure === 'approveKdvk13lExemption' ||
          procedure === 'validateHealthTourismKdvExemption'
        ) {
          const dosId = (input['dossierId'] as string) ?? 'DOS-13L-001';
          const dos = this.state.liveExemptions.get(dosId);
          if (dos) {
            dos['status'] = 'EXEMPT_APPROVED';
            dos['isExempt'] = true;
          }
          const exemptionsList = Array.from(this.state.liveExemptions.values()).map((e) => ({ ...e }));
          dResult['liveExemptions'] = exemptionsList;
          baseResponse['liveExemptions'] = exemptionsList;
        }
        break;
      }

      // 25. turnstileAndKidsClub
      case 'turnstileAndKidsClub': {
        if (
          procedure === 'registerKidsClubCheckIn' ||
          procedure === 'verifyKidsClubDualCustodianRelease'
        ) {
          const childId = (input['childGuestId'] as string) ?? 'KID-101';
          this.state.liveKidsCustodyRoster.push({
            childGuestId: childId,
            custodianUid: input['custodianWristbandUid'] ?? 'WB-PARENT-901',
            status: 'VERIFIED_IN_CUSTODY',
            checkedInAt: new Date().toISOString(),
          });
          const custodyCopy = [...this.state.liveKidsCustodyRoster];
          dResult['liveKidsCustodyRoster'] = custodyCopy;
          baseResponse['liveKidsCustodyRoster'] = custodyCopy;
        }
        break;
      }

      // 26. hkEffortCredit
      case 'hkEffortCredit': {
        if (
          procedure === 'updateRoomHousekeepingStatus' ||
          procedure === 'transitionRoomCleaningStage'
        ) {
          const roomNumber = (input['roomNumber'] as string) ?? 'ROOM-101';

          // Update HK work board
          let task = this.state.liveWorkBoard.find((t) => t['roomNumber'] === roomNumber);
          if (task) {
            task['currentStage'] = 'INSPECTED_PASSED';
            task['hkConditionStatus'] = 'INSPECTED';
          } else {
            task = {
              roomNumber,
              cleanType: 'CHECKOUT_TURNOVER',
              effortCredits: 2.5,
              currentStage: 'INSPECTED_PASSED',
              hkConditionStatus: 'INSPECTED',
            };
            this.state.liveWorkBoard.push(task);
          }

          // RIPPLE TO PMS TAPE CHART: update unit hkConditionStatus
          const unit = this.state.units.get(roomNumber) ?? this.state.units.get('UNIT-STD-101');
          if (unit) {
            unit.hkConditionStatus = 'INSPECTED';
          }

          // Mirror into resortDb
          let targetHkUnit = resortDb.physicalUnits.get(roomNumber);
          if (!targetHkUnit) {
            for (const u of resortDb.physicalUnits.values()) {
              if (u.unitNumber === roomNumber || u.unitNumber === roomNumber.replace('ROOM-', '') || u.unitId === roomNumber) {
                targetHkUnit = u;
                break;
              }
            }
          }
          if (!targetHkUnit) targetHkUnit = resortDb.physicalUnits.get('UNIT-STD-101');
          if (targetHkUnit) {
            targetHkUnit.hkConditionStatus = 'INSPECTED';
          }
          for (const taskItem of resortDb.hkTaskBoard.values()) {
            if (taskItem.unitId === targetHkUnit?.unitId || taskItem.unitId === roomNumber) {
              taskItem.cleaningStage = 'INSPECTED';
              taskItem.priorityEscalated = false;
            }
          }

          // RIPPLE TO QUEUE ROOM: auto-activate waiting queue card
          for (const card of this.state.liveQueueCards.values()) {
            if (card['assignedRoom'] === roomNumber) {
              card['keycardState'] = 'ACTIVE';
              card['readyForCheckIn'] = true;
            }
          }

          const boardCopy = [...this.state.liveWorkBoard];
          dResult['liveWorkBoard'] = boardCopy;
          baseResponse['liveWorkBoard'] = boardCopy;
        }
        break;
      }

      // 27. cmmsAndLegionella
      case 'cmmsAndLegionella': {
        if (
          procedure === 'createMaintenanceWorkOrder' ||
          procedure === 'triggerLegionellaThermalFlushOrOooLock'
        ) {
          const woId = baseResponse['workOrderId'] ?? `WO-${Date.now().toString().slice(-8)}`;
          const linkedRoom = (input['linkedRoomId'] as string) ?? (baseResponse['linkedRoomId'] as string) ?? 'ROOM-2204';
          const oooLock = Boolean(input['roomLockedOoo'] ?? baseResponse['roomLockedOoo'] ?? true);

          this.state.liveWorkOrders.push({
            workOrderId: woId,
            assetId: input['assetId'] ?? 'HVAC-B2-01',
            linkedRoomId: linkedRoom,
            roomLockedOoo: oooLock,
            createdAt: new Date().toISOString(),
          });

          // RIPPLE TO PMS TAPE CHART: Mark unit OUT_OF_ORDER
          if (oooLock) {
            const unit = this.state.units.get(linkedRoom) ?? this.state.units.get('UNIT-STD-2204');
            if (unit) {
              unit.foOccupancyStatus = 'OUT_OF_ORDER';
              unit.isOutOfOrder = true;
            }
          }

          // Mirror into resortDb
          const woCmmsId = (woId as string);
          resortDb.cmmsWorkOrders.set(woCmmsId, {
            workOrderId: woCmmsId,
            unitId: linkedRoom,
            loopId: (input['assetId'] as string) ?? 'HVAC-B2-01',
            returnTempCelsius: 48.2,
            issueType: 'LEGIONELLA_THERMAL_DEFICIT',
            status: 'OPEN',
            oooHoldApplied: oooLock,
          });
          if (oooLock) {
            let targetRoom = resortDb.physicalUnits.get(linkedRoom);
            if (!targetRoom) {
              for (const u of resortDb.physicalUnits.values()) {
                if (u.unitNumber === linkedRoom || u.unitId === linkedRoom) {
                  targetRoom = u;
                  break;
                }
              }
            }
            if (targetRoom) {
              targetRoom.foOccupancyStatus = 'OUT_OF_ORDER';
              targetRoom.hkConditionStatus = 'OUT_OF_ORDER';
            }
          }

          const woCopy = [...this.state.liveWorkOrders];
          dResult['liveWorkOrders'] = woCopy;
          baseResponse['liveWorkOrders'] = woCopy;
        }
        break;
      }

      // 28. securityGateAnprMuster
      case 'securityGateAnprMuster': {
        if (procedure === 'logGateVehiclePassage') {
          const plate = (input['plateNumber'] as string) ?? '06-ABC-123';
          this.state.liveGatePassages.push({
            plateNumber: plate,
            classification: baseResponse['classification'] ?? 'IN_HOUSE_GUEST_RESERVATION_MATCH',
            loggedAt: new Date().toISOString(),
          });
          const gateCopy = [...this.state.liveGatePassages];
          dResult['liveGatePassages'] = gateCopy;
          baseResponse['liveGatePassages'] = gateCopy;
        }
        break;
      }

      // 29. hrDenklestirmeAndSgk
      case 'hrDenklestirmeAndSgk': {
        if (procedure === 'verifySgkShiftClockIn') {
          const empId = (input['employeeId'] as string) ?? 'EMP-101';
          this.state.liveClockIns.push({
            employeeId: empId,
            sgkVerified: true,
            clockInVerified: true,
            verifiedAt: new Date().toISOString(),
          });
          const clockCopy = [...this.state.liveClockIns];
          dResult['liveClockIns'] = clockCopy;
          baseResponse['liveClockIns'] = clockCopy;
        }
        break;
      }

      // 30. execGovernanceMakerChecker
      case 'execGovernanceMakerChecker': {
        if (procedure === 'approveMakerCheckerProposal') {
          const propId = (input['proposalId'] as string) ?? (baseResponse['proposalId'] as string) ?? 'prop_fin_rebate_99';
          const prop = this.state.liveMakerCheckerProposals.get(propId);
          if (prop) {
            prop['status'] = 'APPROVED_AND_EXECUTED';
            prop['decision'] = 'APPROVED';
            prop['approvedAt'] = new Date().toISOString();
          }
          const propList = Array.from(this.state.liveMakerCheckerProposals.values()).map((p) => ({ ...p }));
          dResult['liveMakerCheckerProposals'] = propList;
          baseResponse['liveMakerCheckerProposals'] = propList;
        }
        break;
      }

      // 31. step7IntelligenceAndGodView
      case 'step7IntelligenceAndGodView': {
        if (procedure === 'triggerLayer2NightlySweep') {
          this.state.liveSweeps.push({
            sweepId: `SWEEP-${Date.now()}`,
            status: baseResponse['sweepStatus'] ?? 'COMPLETED',
            executedAt: new Date().toISOString(),
          });
          const sweepCopy = [...this.state.liveSweeps];
          dResult['liveSweeps'] = sweepCopy;
          baseResponse['liveSweeps'] = sweepCopy;
        }
        break;
      }

      default:
        break;
    }
  }

  private applyQuery(
    router: CanonicalDomainRouterKey,
    procedure: string,
    input: Record<string, unknown>,
    baseResponse: Record<string, unknown>,
  ): void {
    const dResult = (baseResponse['domainResult'] as Record<string, unknown>) ?? {};

    switch (router) {
      // 1. pmsTapeChart
      case 'pmsTapeChart': {
        if (procedure === 'getTapeChartGrid') {
          const liveUnitsList = Array.from(this.state.units.values()).map((u) => ({ ...u }));
          const foHkMatrix = liveUnitsList.map((u) => ({
            unitId: u.unitId,
            unitNumber: u.unitNumber,
            foOccupancy: u.foOccupancyStatus,
            hkCondition: u.hkConditionStatus,
            lockOffCoupled: u.lockOffCoupled,
            assignedReservationId: u.assignedReservationId,
          }));

          const allocCopy = [...this.state.liveAllocations];
          dResult['units'] = liveUnitsList;
          dResult['liveAllocations'] = allocCopy;
          dResult['foOccupancyTimesHkConditionMatrix'] = foHkMatrix;
          baseResponse['units'] = liveUnitsList;
          baseResponse['liveAllocations'] = allocCopy;
        }
        break;
      }

      // 2. reservationCrs
      case 'reservationCrs': {
        if (procedure === 'fetchReservation') {
          const resId = (input['reservationId'] as string) ?? (baseResponse['reservationId'] as string);
          if (resId && this.state.liveReservations.has(resId)) {
            const stored = this.state.liveReservations.get(resId)!;
            const guestFullName = String(
              stored['guestFullName'] ??
                stored['guestName'] ??
                (dResult['guestProfile'] as Record<string, unknown> | undefined)?.['fullName'] ??
                'Ayse Demir',
            );
            const checkInDate = String(
              stored['checkInDate'] ?? stored['arrivalDate'] ?? dResult['arrivalDate'] ?? '2026-12-01',
            );
            const checkOutDate = String(
              stored['checkOutDate'] ?? stored['departureDate'] ?? dResult['departureDate'] ?? '2026-12-05',
            );
            const status = String(
              stored['status'] ?? stored['reservationStatus'] ?? dResult['reservationStatus'] ?? 'CONFIRMED',
            );
            const roomCategoryCode = String(
              stored['roomCategoryCode'] ?? stored['categoryCode'] ?? dResult['categoryCode'] ?? 'STD_ROOM_A',
            );
            const netAccommodationAmount = String(
              stored['netAccommodationAmount'] ??
                stored['agreedNightlyRateTryString'] ??
                stored['grossFolioTotal'] ??
                '7200.00',
            );

            dResult['reservationStatus'] = status;
            dResult['status'] = status;
            dResult['pnr'] = stored['pnr'] ?? dResult['pnr'];
            dResult['guestFullName'] = guestFullName;
            dResult['guestName'] = guestFullName;
            dResult['checkInDate'] = checkInDate;
            dResult['arrivalDate'] = checkInDate;
            dResult['checkOutDate'] = checkOutDate;
            dResult['departureDate'] = checkOutDate;
            dResult['roomCategoryCode'] = roomCategoryCode;
            dResult['categoryCode'] = roomCategoryCode;
            dResult['netAccommodationAmount'] = netAccommodationAmount;
            if (dResult['guestProfile'] && typeof dResult['guestProfile'] === 'object') {
              (dResult['guestProfile'] as Record<string, unknown>)['fullName'] = guestFullName;
            }
            if (stored['assignedUnitId']) dResult['assignedUnitId'] = stored['assignedUnitId'];
            if (stored['tcknOrPassport']) dResult['tcknOrPassport'] = stored['tcknOrPassport'];
            if (stored['vipTier']) dResult['vipTier'] = stored['vipTier'];
            if (stored['sharers']) dResult['sharers'] = stored['sharers'];
            if (stored['routingRule']) dResult['routingRule'] = stored['routingRule'];
            if (stored['specialTrace']) dResult['specialTrace'] = stored['specialTrace'];

            baseResponse['reservationStatus'] = status;
            baseResponse['status'] = status;
            baseResponse['pnr'] = stored['pnr'] ?? baseResponse['pnr'];
            baseResponse['guestFullName'] = guestFullName;
            baseResponse['guestName'] = guestFullName;
            baseResponse['checkInDate'] = checkInDate;
            baseResponse['arrivalDate'] = checkInDate;
            baseResponse['checkOutDate'] = checkOutDate;
            baseResponse['departureDate'] = checkOutDate;
            baseResponse['roomCategoryCode'] = roomCategoryCode;
            baseResponse['categoryCode'] = roomCategoryCode;
            baseResponse['netAccommodationAmount'] = netAccommodationAmount;
            if (stored['assignedUnitId']) baseResponse['assignedUnitId'] = stored['assignedUnitId'];
            if (stored['tcknOrPassport']) baseResponse['tcknOrPassport'] = stored['tcknOrPassport'];
            if (stored['vipTier']) baseResponse['vipTier'] = stored['vipTier'];
            if (stored['sharers']) baseResponse['sharers'] = stored['sharers'];
            if (stored['routingRule']) baseResponse['routingRule'] = stored['routingRule'];
            if (stored['specialTrace']) baseResponse['specialTrace'] = stored['specialTrace'];
          }
          const resList = Array.from(this.state.liveReservations.values()).map((r) => ({ ...r }));
          dResult['liveReservations'] = resList;
          baseResponse['liveReservations'] = resList;
        }
        break;
      }

      // 3. frontDeskCheckIn
      case 'frontDeskCheckIn': {
        if (procedure === 'getArrivingGuests') {
          const handlerArrivals = Array.isArray(dResult['arrivals'])
            ? (dResult['arrivals'] as Array<Record<string, unknown>>)
            : [];
          const mergedMap = new Map<string, Record<string, unknown>>();
          for (const a of handlerArrivals) {
            const rId = String(a['reservationId'] ?? '');
            if (rId) mergedMap.set(rId, { ...a });
          }
          for (const a of this.state.arrivals) {
            const rId = String(a['reservationId'] ?? '');
            if (rId && !mergedMap.has(rId)) {
              mergedMap.set(rId, { ...a });
            }
          }
          const arrCopy = Array.from(mergedMap.values());
          const staysCopy = [...this.state.checkedInStays];
          dResult['arrivals'] = arrCopy;
          dResult['arrivalsCount'] = arrCopy.length;
          dResult['checkedInStays'] = staysCopy;
          baseResponse['arrivals'] = arrCopy;
          baseResponse['arrivalsCount'] = arrCopy.length;
          baseResponse['checkedInStays'] = staysCopy;
        }
        break;
      }

      // 4. queueRoom
      case 'queueRoom': {
        if (procedure === 'getQueuedArrivals') {
          const queueCards = Array.from(this.state.liveQueueCards.values()).map((c) => ({ ...c }));
          dResult['queueEntries'] = queueCards;
          dResult['liveQueueCards'] = queueCards;
          baseResponse['queueEntries'] = queueCards;
          baseResponse['liveQueueCards'] = queueCards;
        }
        break;
      }

      // 5. folioBilling
      case 'folioBilling': {
        if (procedure === 'getGuestFolioBalance') {
          const folioId = (input['folioId'] as string) ?? 'FOL-001';
          const folio = this.state.liveFolios.get(folioId);
          if (folio) {
            const winCopy = folio.windows.map((w) => ({ ...w }));
            const lineCopy = [...this.state.livePostedLineItems];
            dResult['windows'] = winCopy;
            dResult['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
            dResult['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
            dResult['livePostedLineItems'] = lineCopy;
            baseResponse['windows'] = winCopy;
            baseResponse['totalFolioBalanceTry'] = folio.totalBalanceMoney.format();
            baseResponse['liveFolioBalanceTry'] = folio.totalBalanceMoney.format();
            baseResponse['livePostedLineItems'] = lineCopy;
          }
        }
        break;
      }

      // 6. nightAudit
      case 'nightAudit': {
        if (procedure === 'getNightAuditReadiness') {
          const discCopy = this.state.nightAuditDiscrepancies.map((d) => ({ ...d }));
          const nsCopy = this.state.nightAuditDueInNoShows.map((n) => ({ ...n }));
          const doCopy = this.state.nightAuditDueOuts.map((o) => ({ ...o }));
          dResult['businessDate'] = this.state.businessDate;
          dResult['auditCompletedCount'] = this.state.auditCompletedCount;
          dResult['lastNightAuditClosure'] = this.state.lastNightAuditClosure ? { ...this.state.lastNightAuditClosure } : null;
          dResult['nightAuditDiscrepancies'] = discCopy;
          dResult['nightAuditDueInNoShows'] = nsCopy;
          dResult['nightAuditDueOuts'] = doCopy;
          baseResponse['businessDate'] = this.state.businessDate;
          baseResponse['auditCompletedCount'] = this.state.auditCompletedCount;
          baseResponse['lastNightAuditClosure'] = this.state.lastNightAuditClosure ? { ...this.state.lastNightAuditClosure } : null;
          baseResponse['nightAuditDiscrepancies'] = discCopy;
          baseResponse['nightAuditDueInNoShows'] = nsCopy;
          baseResponse['nightAuditDueOuts'] = doCopy;
        }
        break;
      }

      // 7. rmsRateGrid
      case 'rmsRateGrid': {
        if (procedure === 'getDynamicRateGrid') {
          const rateCopy = [...this.state.liveRateCells];
          dResult['liveRateCells'] = rateCopy;
          baseResponse['liveRateCells'] = rateCopy;
        }
        break;
      }

      // 8. b2bTourOperator
      case 'b2bTourOperator': {
        if (procedure === 'getAgencyAllotmentStatus') {
          const ctrCopy = [...this.state.liveContracts];
          dResult['contracts'] = ctrCopy;
          dResult['liveContracts'] = ctrCopy;
          baseResponse['contracts'] = ctrCopy;
          baseResponse['liveContracts'] = ctrCopy;
        }
        break;
      }

      // 9. cityLedgerAr
      case 'cityLedgerAr': {
        if (procedure === 'getCityLedgerAging') {
          const invCopy = [...this.state.liveArInvoices];
          dResult['totalArBalanceTry'] = this.state.totalArBalanceMoney.format();
          dResult['liveArInvoices'] = invCopy;
          baseResponse['totalArBalanceTry'] = this.state.totalArBalanceMoney.format();
          baseResponse['liveArInvoices'] = invCopy;
        }
        break;
      }

      // 10. kurFarkiSettlement
      case 'kurFarkiSettlement': {
        if (procedure === 'calculateKurFarkiDrift') {
          const kfCopy = [...this.state.liveKurFarkiAdjustments];
          dResult['liveKurFarkiAdjustments'] = kfCopy;
          baseResponse['liveKurFarkiAdjustments'] = kfCopy;
        }
        break;
      }

      // 11. logoAndGibOutbox
      case 'logoAndGibOutbox': {
        if (procedure === 'getOutboxQueueStatus') {
          const outboxCopy = [...this.state.liveOutboxItems];
          dResult['liveOutboxItems'] = outboxCopy;
          dResult['liveOutboxQueue'] = outboxCopy;
          baseResponse['liveOutboxItems'] = outboxCopy;
          baseResponse['liveOutboxQueue'] = outboxCopy;
        }
        break;
      }

      // 12. timeshareTourCark
      case 'timeshareTourCark': {
        if (procedure === 'getCarkRotationStatus') {
          const carkCopy = [...this.state.liveCarkTours];
          dResult['liveCarkTours'] = carkCopy;
          baseResponse['liveCarkTours'] = carkCopy;
        }
        break;
      }

      // 13. devremulkContractCayma
      case 'devremulkContractCayma': {
        if (procedure === 'getCaymaDossierStatus') {
          const contractId = (input['contractId'] as string) ?? 'DVR-2026-081';
          const ctr = this.state.liveDevremulkContracts.get(contractId);
          if (ctr) {
            dResult['contractStatus'] = ctr['contractStatus'];
            baseResponse['contractStatus'] = ctr['contractStatus'];
          }
          const dvrList = Array.from(this.state.liveDevremulkContracts.values()).map((c) => ({ ...c }));
          dResult['liveDevremulkContracts'] = dvrList;
          baseResponse['liveDevremulkContracts'] = dvrList;
        }
        break;
      }

      // 14. senetVault
      case 'senetVault': {
        if (procedure === 'getSenetPortfolioOverview') {
          const allNotes = Array.from(this.state.liveSenetNotes.values()).map((n) => ({ ...n }));
          dResult['liveSenetNotes'] = allNotes;
          baseResponse['liveSenetNotes'] = allNotes;
        }
        break;
      }

      // 15. hoaAidatAndAssembly
      case 'hoaAidatAndAssembly': {
        if (procedure === 'getHoaBudgetTally') {
          const hoaCopy = [...this.state.liveHoaLedgers];
          dResult['liveHoaLedgers'] = hoaCopy;
          baseResponse['liveHoaLedgers'] = hoaCopy;
        }
        break;
      }

      // 16. rentalPoolMahsup
      case 'rentalPoolMahsup': {
        if (procedure === 'getRentalPoolPerformance') {
          const offsetsCopy = [...this.state.liveRentalPoolOffsets];
          dResult['liveRentalPoolOffsets'] = offsetsCopy;
          baseResponse['liveRentalPoolOffsets'] = offsetsCopy;
        }
        break;
      }

      // 17. posTouchTerminal
      case 'posTouchTerminal': {
        if (procedure === 'getOutletActiveChecks') {
          const checks = Array.from(this.state.livePosChecks.values()).map((c) => ({ ...c }));
          dResult['checks'] = checks;
          dResult['livePosChecks'] = checks;
          baseResponse['checks'] = checks;
          baseResponse['livePosChecks'] = checks;
        }
        break;
      }

      // 18. kitchenCourseKds
      case 'kitchenCourseKds': {
        if (procedure === 'getKdsActiveOrders') {
          const tickets = Array.from(this.state.liveKdsTickets.values()).map((t) => ({ ...t }));
          dResult['activeTickets'] = tickets;
          dResult['liveKdsTickets'] = tickets;
          baseResponse['activeTickets'] = tickets;
          baseResponse['liveKdsTickets'] = tickets;
        }
        break;
      }

      // 19. wristbandWallet
      case 'wristbandWallet': {
        if (procedure === 'getWristbandBalance') {
          const wbId = (input['wristbandId'] as string) ?? 'WB-NFC-771';
          const wb = this.state.liveWristbands.get(wbId);
          if (wb) {
            dResult['currentBalanceTry'] = wb.balanceMoney.format();
            baseResponse['currentBalanceTry'] = wb.balanceMoney.format();
          }
        }
        break;
      }

      // 20. wmsFefoAndButchery
      case 'wmsFefoAndButchery': {
        if (procedure === 'getExpiringLotsReport') {
          const lotsCopy = [...this.state.liveLots];
          dResult['expiringLots'] = lotsCopy;
          dResult['liveLots'] = lotsCopy;
          baseResponse['expiringLots'] = lotsCopy;
          baseResponse['liveLots'] = lotsCopy;
        }
        break;
      }

      // 21. blindReceivingThreeWayMatch
      case 'blindReceivingThreeWayMatch': {
        if (procedure === 'getPendingPurchaseOrders') {
          const poCopy = [...this.state.livePurchaseOrders];
          dResult['pendingPOs'] = poCopy;
          dResult['livePurchaseOrders'] = poCopy;
          baseResponse['pendingPOs'] = poCopy;
          baseResponse['livePurchaseOrders'] = poCopy;
        }
        break;
      }

      // 22. spaFiveDGrid
      case 'spaFiveDGrid': {
        if (procedure === 'getSpaAvailableSlots') {
          const bkgCopy = [...this.state.liveBookedAppointments];
          dResult['liveBookedAppointments'] = bkgCopy;
          baseResponse['liveBookedAppointments'] = bkgCopy;
        }
        break;
      }

      // 23. aileBanyosuTurnaround
      case 'aileBanyosuTurnaround': {
        if (procedure === 'getTurnaroundSchedule') {
          const suitesCopy = [...this.state.liveSuites];
          dResult['suites'] = suitesCopy;
          dResult['liveSuites'] = suitesCopy;
          baseResponse['suites'] = suitesCopy;
          baseResponse['liveSuites'] = suitesCopy;
        }
        break;
      }

      // 24. ftrClinic13l
      case 'ftrClinic13l': {
        if (procedure === 'getHealthTourismDossier') {
          const dosId = (input['dossierId'] as string) ?? 'DOS-13L-001';
          const dos = this.state.liveExemptions.get(dosId);
          if (dos) {
            dResult['status'] = dos['status'];
            dResult['isExempt'] = dos['isExempt'];
            baseResponse['status'] = dos['status'];
            baseResponse['isExempt'] = dos['isExempt'];
          }
          const exemptionsList = Array.from(this.state.liveExemptions.values()).map((e) => ({ ...e }));
          dResult['liveExemptions'] = exemptionsList;
          baseResponse['liveExemptions'] = exemptionsList;
        }
        break;
      }

      // 25. turnstileAndKidsClub
      case 'turnstileAndKidsClub': {
        if (procedure === 'getFacilityOccupancyRate') {
          const rosterCopy = [...this.state.liveKidsCustodyRoster];
          dResult['kidsClubChildrenInCustody'] = rosterCopy.length;
          dResult['liveKidsCustodyRoster'] = rosterCopy;
          baseResponse['kidsClubChildrenInCustody'] = rosterCopy.length;
          baseResponse['liveKidsCustodyRoster'] = rosterCopy;
        }
        break;
      }

      // 26. hkEffortCredit
      case 'hkEffortCredit': {
        if (procedure === 'getHousekeeperWorkBoard') {
          const boardCopy = [...this.state.liveWorkBoard];
          dResult['workBoard'] = boardCopy;
          dResult['liveWorkBoard'] = boardCopy;
          baseResponse['workBoard'] = boardCopy;
          baseResponse['liveWorkBoard'] = boardCopy;
        }
        break;
      }

      // 27. cmmsAndLegionella
      case 'cmmsAndLegionella': {
        if (procedure === 'getLegionellaTelemetry') {
          const woCopy = [...this.state.liveWorkOrders];
          dResult['liveWorkOrders'] = woCopy;
          baseResponse['liveWorkOrders'] = woCopy;
        }
        break;
      }

      // 28. securityGateAnprMuster
      case 'securityGateAnprMuster': {
        if (procedure === 'getEmergencyMusterRoll') {
          const gateCopy = [...this.state.liveGatePassages];
          dResult['liveGatePassages'] = gateCopy;
          baseResponse['liveGatePassages'] = gateCopy;
        }
        break;
      }

      // 29. hrDenklestirmeAndSgk
      case 'hrDenklestirmeAndSgk': {
        if (procedure === 'getStaffDenklestirmeBalance') {
          const clockCopy = [...this.state.liveClockIns];
          dResult['liveClockIns'] = clockCopy;
          baseResponse['liveClockIns'] = clockCopy;
        }
        break;
      }

      // 30. execGovernanceMakerChecker
      case 'execGovernanceMakerChecker': {
        if (procedure === 'getPendingMakerCheckerQueues') {
          const pending = Array.from(this.state.liveMakerCheckerProposals.values())
            .filter((p) => p['status'] === 'ROUTED_TO_MAKER_CHECKER')
            .map((p) => ({ ...p }));
          dResult['pendingProposals'] = pending;
          dResult['pendingCount'] = pending.length;
          baseResponse['pendingProposals'] = pending;
          baseResponse['pendingCount'] = pending.length;
        }
        break;
      }

      // 31. step7IntelligenceAndGodView
      case 'step7IntelligenceAndGodView': {
        if (procedure === 'getOmniscientGodViewFrame') {
          const sweepCopy = [...this.state.liveSweeps];
          dResult['liveSweeps'] = sweepCopy;
          baseResponse['liveSweeps'] = sweepCopy;
        }
        break;
      }

      default:
        break;
    }
  }
}

// =============================================================================
// Singleton Registry & Dispatcher
// =============================================================================

const TENANT_SYNCHRONIZERS = new Map<string, StatefulRouterSynchronizer>();

export function getRouterStateSynchronizer(tenantId = 'default-tenant'): StatefulRouterSynchronizer {
  let synchronizer = TENANT_SYNCHRONIZERS.get(tenantId);
  if (!synchronizer) {
    synchronizer = new StatefulRouterSynchronizer(tenantId);
    TENANT_SYNCHRONIZERS.set(tenantId, synchronizer);
  }
  return synchronizer;
}

export function resetAllLiveRouterState(): void {
  for (const synchronizer of TENANT_SYNCHRONIZERS.values()) {
    synchronizer.reset();
  }
  TENANT_SYNCHRONIZERS.clear();
  resetStatefulResortDatabases();
}

export function resolveTenantId(ctx: RpcExecutionContext, input?: Record<string, unknown>): string {
  if (typeof input?.['tenantId'] === 'string' && input['tenantId'].trim().length > 0) {
    return input['tenantId'].trim();
  }
  const ctxRec = ctx as unknown as Record<string, unknown>;
  if (typeof ctxRec?.['tenantId'] === 'string' && (ctxRec['tenantId'] as string).trim().length > 0) {
    return (ctxRec['tenantId'] as string).trim();
  }
  if (ctx.scopeContext && typeof (ctx.scopeContext as Record<string, unknown>)['tenantId'] === 'string') {
    return (ctx.scopeContext as Record<string, unknown>)['tenantId'] as string;
  }
  return 'default-tenant';
}

export function synchronizeRouterProcedureExecution(
  ctx: RpcExecutionContext,
  input: Record<string, unknown>,
  baseResponse: Record<string, unknown>,
): Record<string, unknown> {
  const tenantId = resolveTenantId(ctx, input);
  const synchronizer = getRouterStateSynchronizer(tenantId);
  return synchronizer.synchronizeExecution(ctx, input, baseResponse);
}

/**
 * Retrieves the live in-memory router state for a specific tenant.
 */
export function getTenantLiveRouterState(
  tenantId = 'default-tenant',
): TenantLiveRouterState {
  return getRouterStateSynchronizer(tenantId).state;
}

export const getTenantRouterState = getTenantLiveRouterState;

let syncRpcCounter = 0;

/**
 * Direct execution helper for stateful multi-tenant procedures.
 */
export function synchronizeStatefulRouterProcedure(
  tenantId = 'TENANT-NARVEN-01',
  router: CanonicalDomainRouterKey | string,
  procedure: string,
  input: Record<string, unknown> = {},
  baselineOutput: Record<string, unknown> = {},
): Record<string, unknown> {
  const synchronizer = getRouterStateSynchronizer(tenantId);
  const canonicalProc = PROCEDURE_CANONICAL_MAP[procedure] ?? procedure;
  const isMutation =
    CANONICAL_MUTATIONS.has(canonicalProc) ||
    CANONICAL_MUTATIONS.has(procedure);
  const ctx: RpcExecutionContext = {
    rpcId: `sync_${Date.now()}_${++syncRpcCounter}`,
    router: router as CanonicalDomainRouterKey,
    procedure,
    callType: isMutation ? 'MUTATION' : 'QUERY',
    actor: {
      id: 'system_sync',
      roleCode: 'SUPER_ADMIN',
      isActive: true,
      sgkVerified: true,
      allowedVknIds: ['*'],
    },
    scopeContext: { vknId: tenantId },
    tenantId,
  };
  return synchronizer.synchronizeExecution(ctx, input, baselineOutput);
}

/**
 * Synchronizes a router procedure execution with live tenant state (supports both RpcExecutionContext
 * signature and direct (tenantId, router, procedure, input, baselineOutput) signature).
 */
export function synchronizeRouterExecutionWithLiveState(
  ctxOrTenantId: RpcExecutionContext | string,
  inputOrRouter?: Record<string, unknown> | CanonicalDomainRouterKey | string,
  baseResponseOrProcedure?: Record<string, unknown> | string,
  maybeInput?: Record<string, unknown>,
  maybeBaselineOutput?: Record<string, unknown>,
): Record<string, unknown> {
  if (typeof ctxOrTenantId === 'string') {
    return synchronizeStatefulRouterProcedure(
      ctxOrTenantId,
      String(inputOrRouter ?? 'pmsTapeChart'),
      String(baseResponseOrProcedure ?? 'assignRoomAllocation'),
      maybeInput ?? {},
      maybeBaselineOutput ?? {},
    );
  }
  return synchronizeRouterProcedureExecution(
    ctxOrTenantId,
    (inputOrRouter as Record<string, unknown>) ?? {},
    (baseResponseOrProcedure as Record<string, unknown>) ?? {},
  );
}
