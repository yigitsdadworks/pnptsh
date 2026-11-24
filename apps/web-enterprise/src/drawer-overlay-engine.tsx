/**
 * @panoptesh/web-enterprise — Slide-Over Contextual Drawer Overlay Engine & 63-Drawer Parent Workspace Mapping
 *
 * Provides:
 * 1. DRAWER_TO_PARENT_WORKSPACE_MAP:
 *    - Deterministic mapping of all 63 DRAWER screens in SCREEN_CATALOGUE to their canonical
 *      parent PAGE (WORKSPACE) screen in the same department.
 *    - Domain overrides for fast-switch sub-drawer aliases (PMS-02-RES -> PMS-01, PMS-05-SPL -> PMS-05, FNB-01-PAY -> FNB-01).
 * 2. verifyAll63DrawersMappedToParentWorkspaces:
 *    - Static verification asserting that every one of the 63 DRAWER screens in SCREEN_CATALOGUE
 *      resolves to a valid full-page WORKSPACE in the identical department.
 * 3. resolveWorkspaceAndDrawerContext:
 *    - Resolves requested screen, parent workspace, active slide-over drawer, entity ID,
 *      and available contextual child drawers from incoming query/route parameters.
 * 4. WorkspaceQuickDrawersStrip:
 *    - Quick slide-over launcher bar embedded inside enterprise workspaces.
 * 5. ContextualDrawerSlideOverOverlay:
 *    - Rich slide-over right-hand overlay backdrop, panel, header badges, interactive RPC mutation form,
 *      and child drawer viewport.
 */

import { h, Fragment, type VNode, type FC } from '@panoptesh/ui';
import { SCREEN_CATALOGUE, type ScreenDefinition } from '@panoptesh/contracts';
import { z } from 'zod';
import {
  getInteractiveFieldsForRouter,
  resolveDefaultRpcForScreen,
  type InteractiveFormField,
} from './live-workbench-hydrator.js';

// ============================================================================
// Strict Domain-Typed Drawer Zod Schemas (Financial & Statutory Drawers)
// ============================================================================

const tryAmountStringSchema = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a non-negative decimal TRY string');

const folioFinancialDrawerSchema = z
  .object({
    folioId: z.string().trim().min(1),
    sourceWindowNumber: z.coerce.number().int().min(1).max(4).optional(),
    targetWindowNumber: z.coerce.number().int().min(1).max(4).optional(),
    windowNumber: z.coerce.number().int().min(1).max(4).optional(),
    amountTry: tryAmountStringSchema.optional(),
    transferAmountTry: tryAmountStringSchema.optional(),
    splitPercent: z.coerce.number().min(0).max(100).optional(),
    tenderType: z.string().trim().min(1).optional(),
    reasonCode: z.string().trim().min(1).optional(),
    entryId: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const cashierShiftClosureDrawerSchema = z
  .object({
    cashierShiftId: z.string().trim().min(1),
    okcTerminalId: z.string().trim().min(1),
    shiftClosureAction: z.enum(['Z_REPORT_BLIND_DROP', 'X_INTERIM_READ', 'SAFE_ENVELOPE_SEAL']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const kurFarkiDrawerSchema = z
  .object({
    folioId: z.string().trim().min(1),
    baseFxRate: z.coerce.number().positive(),
    settlementFxRate: z.coerce.number().positive(),
    baseFxAmount: z.coerce.number().positive(),
    currencyCode: z.enum(['EUR', 'USD', 'GBP']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const caymaContractDrawerSchema = z
  .object({
    contractId: z.string().trim().min(1),
    postmarkDate: z.string().trim().min(8).optional(),
    cancellationReason: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const senetCollectionDrawerSchema = z
  .object({
    noteId: z.string().trim().min(1),
    actionMode: z.enum(['RECORD_COLLECTION', 'FILE_NOTARY_PROTEST']).optional(),
    amountTry: tryAmountStringSchema.optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const hoaAssemblyVoteDrawerSchema = z
  .object({
    resolutionId: z.string().trim().min(1),
    arsaPayiWeight: z
      .string()
      .trim()
      .regex(/^\d+\/\d+$/, 'Arsa payı must use numerator/denominator format (e.g. 120/24000)'),
    ballotChoice: z.enum(['FOR', 'AGAINST', 'ABSTAIN']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const timeshareTourDrawerSchema = z
  .object({
    tourId: z.string().trim().min(1),
    guestFullName: z.string().trim().min(1).optional(),
    carkRepId: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const medical13lDossierDrawerSchema = z
  .object({
    hasPassportBioScan: z.enum(['true', 'false']),
    hasMinistryLicensedClinicPlan: z.enum(['true', 'false']),
    hasPhysicianOrderAndIcd10: z.enum(['true', 'false']),
    hasFxPaymentProof: z.enum(['true', 'false']),
    daysInTurkeyLast12Months: z.coerce.number().int().min(0).max(180),
    folioWindowNumber: z.enum(['1', '2', '3']),
    reservationId: z.string().trim().min(1).optional(),
    patientFullName: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const makerCheckerGovernanceDrawerSchema = z
  .object({
    proposalId: z.string().trim().min(1),
    decision: z.enum(['APPROVED', 'REJECTED']).optional(),
    targetActionCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const outboxRetryDrawerSchema = z
  .object({
    outboxId: z.string().trim().min(1),
    targetSystem: z.enum(['KBS_SOAP', 'GIB_UBL_TR', 'LOGO_REST', 'SANTSG_OTA']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const wmsReceivingDrawerSchema = z
  .object({
    poNumber: z.string().trim().min(1),
    supplierVkn: z.string().trim().regex(/^\d{10,11}$/).optional(),
    receivedQty: z.coerce.number().positive(),
    skuCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const wmsInventoryLotDrawerSchema = z
  .object({
    lotId: z.string().trim().min(1),
    skuCode: z.string().trim().min(1).optional(),
    quantityToDeplete: z.coerce.number().positive(),
    reasonCode: z.string().trim().min(1).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

// --- Batch A1: Revenue, Pricing, Reservations & Sales Drawers (12) ---

const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}/, 'Date must be an ISO-8601 date string (YYYY-MM-DD)');

const ratePlanDrawerSchema = z
  .object({
    ratePlanCode: z.string().trim().min(1),
    baseCurrency: z.enum(['TRY', 'EUR', 'USD', 'GBP']),
    derivedOffsetPct: z.coerce.number().min(-90).max(300),
    isDayUse: z.enum(['true', 'false']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const cancellationPolicyDrawerSchema = z
  .object({
    policyCode: z.string().trim().min(1),
    freeCancelHoursBeforeArrival: z.coerce.number().int().min(0).max(720),
    depositPct: z.coerce.number().min(0).max(100),
    noShowPenaltyNights: z.coerce.number().int().min(0).max(14),
    noShowKvExempt: z.enum(['true', 'false']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const seasonCalendarDrawerSchema = z
  .object({
    seasonCode: z.string().trim().min(1),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
    demandMultiplier: z.coerce.number().min(0.5).max(5.0),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const groupDisplacementDrawerSchema = z
  .object({
    groupId: z.string().trim().min(1),
    requestedRooms: z.coerce.number().int().min(1).max(1000),
    offeredAdrTry: tryAmountStringSchema,
    displacedTransientAdrTry: tryAmountStringSchema,
    ancillaryFnbSpaTry: tryAmountStringSchema.optional(),
    cporPerRoomTry: tryAmountStringSchema.optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const childAgeBracketDrawerSchema = z
  .object({
    minCompletedMonths: z.coerce.number().int().min(0).max(215),
    maxCompletedMonths: z.coerce.number().int().min(0).max(215),
    supplementTry: tryAmountStringSchema,
    discountPct: z.coerce.number().min(0).max(100),
    ageEvaluationPolicy: z.enum(['CHECK_IN_DATE', 'BOOKING_DATE']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const advanceDepositDrawerSchema = z
  .object({
    reservationId: z.string().trim().min(1),
    expectedDepositTry: tryAmountStringSchema,
    bankWireRef: z.string().trim().min(1),
    matchStatus: z.enum(['MATCHED', 'PARTIAL_WIRE', 'PENDING_SWIFT', 'DISPUTED']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const waitlistResolverDrawerSchema = z
  .object({
    reservationId: z.string().trim().min(1),
    resolutionAction: z.enum(['PROMOTE_TO_CONFIRMED', 'EXTEND_OPTION_HOLD', 'MERGE_DUPLICATE', 'RELEASE_WAITLIST']),
    optionExpiresAt: isoDateStringSchema,
    mergeTargetId: z.string().trim().optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const tourOperatorAllotmentDrawerSchema = z
  .object({
    agencyCariCode: z.string().trim().min(1),
    allotmentRooms: z.coerce.number().int().min(0).max(500),
    releaseDays: z.coerce.number().int().min(0).max(180),
    cutoffDate: isoDateStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const earlyBookingBurnDownDrawerSchema = z
  .object({
    contractCode: z.string().trim().min(1),
    ebPrepaymentTry: tryAmountStringSchema,
    burnDownDate: isoDateStringSchema,
    allocationNotes: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const spoBroadcasterDrawerSchema = z
  .object({
    spoCode: z.string().trim().min(1),
    channelCodes: z.string().trim().min(1),
    actionMode: z.enum(['PUBLISH_SPO', 'STOP_SALE', 'RELEASE_ALLOTMENT']),
    effectiveFrom: isoDateStringSchema,
    effectiveTo: isoDateStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const corporateRateDrawerSchema = z
  .object({
    corpCariCode: z.string().trim().min(1),
    rateType: z.enum(['LRA', 'NLRA']),
    contractedAdrTry: tryAmountStringSchema,
    roomNightsCommitment: z.coerce.number().int().min(1).max(50000),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const banquetFloorOpsDrawerSchema = z
  .object({
    beoNumber: z.string().trim().min(1),
    actualCountedPax: z.coerce.number().int().min(1).max(5000),
    casualStaffCount: z.coerce.number().int().min(0).max(500),
    banquetCheckAmountTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

// --- Batch A2: Front Office, Guest Experience & Housekeeping Drawers (8) ---

const wristbandEncoderDrawerSchema = z
  .object({
    stayId: z.string().trim().min(1),
    wristbandUid: z.string().trim().min(4),
    topUpAmountTry: tryAmountStringSchema,
    offlineCapTry: tryAmountStringSchema,
    accountingTreatment: z.enum(['ADVANCE_340_TAX_EXEMPT', 'DIRECT_REVENUE']).optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const regCardQueueRoomDrawerSchema = z
  .object({
    reservationId: z.string().trim().min(1),
    tcknOrPassport: z.string().trim().min(5),
    kvkkConsentSigned: z.enum(['true', 'false']),
    queuePriority: z.enum(['VIP_RUSH', 'EARLY_ARRIVAL', 'STANDARD', 'GROUP_BLOCK']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const lostAndFoundDrawerSchema = z
  .object({
    itemBarcode: z.string().trim().min(1),
    foundUnitNumber: z.string().trim().min(1),
    custodyAction: z.enum(['LOG_FOUND', 'CLAIM_VERIFIED', 'DISPATCH_COURIER', 'DISPOSED_EXPIRED']),
    courierTrackingNo: z.string().trim().optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const vipAmenityOrderDrawerSchema = z
  .object({
    stayId: z.string().trim().min(1),
    amenityPackageCode: z.string().trim().min(1),
    deliveryTimeIso: isoDateStringSchema,
    vipTier: z.enum(['VIP1_ROYAL', 'VIP2_HONEYMOON', 'VIP3_BIRTHDAY', 'VIP4_REPEAT']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const guestLaundryDrawerSchema = z
  .object({
    stayId: z.string().trim().min(1),
    serviceType: z.enum(['EXPRESS_3H', 'SAME_DAY_PRESS', 'DRY_CLEANING', 'STANDARD_WASH']),
    pieceCount: z.coerce.number().int().min(1).max(200),
    chargeTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const deepCleanRotationDrawerSchema = z
  .object({
    unitNumber: z.string().trim().min(1),
    rotationType: z.enum(['DEEP_CLEAN', 'MATTRESS_TURN', 'TURNDOWN_SERVICE', 'THERMAL_SANITIZE']),
    scheduledDate: isoDateStringSchema,
    assignedAttendantId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const guestLoanCustodyDrawerSchema = z
  .object({
    stayId: z.string().trim().min(1),
    loanItemBarcode: z.string().trim().min(1),
    itemCategory: z.enum(['BABY_CRIB', 'STROLLER', 'WHEELCHAIR', 'ADAPTER_KIT', 'EXTRA_BED']),
    depositHoldTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const hkSectionConfigDrawerSchema = z
  .object({
    sectionCode: z.string().trim().min(1),
    stayoverCredits: z.coerce.number().min(0.5).max(10),
    checkoutCredits: z.coerce.number().min(0.5).max(10),
    shiftCapCredits: z.coerce.number().min(5).max(40),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

// --- Batch A3: Engineering, F&B, Spa & Recreation Drawers (12) ---

const legionellaSafetyDrawerSchema = z
  .object({
    loopCode: z.string().trim().min(1),
    boilerTempC: z.coerce.number().min(40).max(95),
    returnTempC: z.coerce.number().min(30).max(85),
    legionellaCfuL: z.coerce.number().int().min(0).max(100000),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const permitToWorkDrawerSchema = z
  .object({
    workOrderId: z.string().trim().min(1),
    ptwPermitType: z.enum(['HOT_WORK', 'HIGH_VOLTAGE', 'CONFINED_SPACE', 'WORKING_AT_HEIGHT']),
    contractorVkn: z.string().trim().regex(/^\d{10,11}$/, 'Contractor VKN/TCKN must be 10 or 11 digits'),
    safetyOfficerId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const fleetMaintenanceDrawerSchema = z
  .object({
    vehiclePlate: z.string().trim().min(4),
    odometerKm: z.coerce.number().int().min(0).max(2000000),
    maintenanceType: z.enum(['PERIODIC_SERVICE', 'BRAKE_SAFETY', 'BATTERY_PACK', 'D2_INSPECTION']),
    d2CertValidUntil: isoDateStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const groundsPestControlDrawerSchema = z
  .object({
    campusZoneCode: z.string().trim().min(1),
    treatmentType: z.enum(['IRRIGATION_CYCLE', 'IPM_PEST_CONTROL', 'FOREST_FIREBREAK', 'TURF_FERTILIZE']),
    chemicalBatchNo: z.string().trim().min(1),
    scheduledDate: isoDateStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const fnbOutletEodDrawerSchema = z
  .object({
    outletCode: z.string().trim().min(1),
    zReportNumber: z.string().trim().min(1),
    voidReasonCode: z.enum(['NONE', 'GUEST_CHANGED_MIND', 'KITCHEN_86', 'DUPLICATE_FIRE', 'IKRAM_COMP']),
    ikramTargetDeptNo: z.coerce.number().int().min(1).max(20),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const poolWaterQualityDrawerSchema = z
  .object({
    basinCode: z.string().trim().min(1),
    phValue: z.coerce.number().min(6.0).max(8.5),
    freeChlorinePpm: z.coerce.number().min(0).max(10),
    waterTempC: z.coerce.number().min(10).max(50),
    lifeguardId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const wellnessCureProgressDrawerSchema = z
  .object({
    dossierId: z.string().trim().min(1),
    completedSessions: z.coerce.number().int().min(0).max(100),
    remainingSessions: z.coerce.number().int().min(0).max(100),
    therapistId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const localClubMembershipDrawerSchema = z
  .object({
    memberProfileId: z.string().trim().min(1),
    membershipTier: z.enum(['THERMAL_GOLD', 'FITNESS_SILVER', 'FAMILY_PLATINUM', 'DAY_PASS_BUNDLE']),
    validUntilDate: isoDateStringSchema,
    monthlyFeeTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const spaHealthIntakeDrawerSchema = z
  .object({
    guestProfileId: z.string().trim().min(1),
    bpSystolicMmhg: z.coerce.number().int().min(70).max(240),
    contraindicationFlags: z.enum(['NONE', 'HYPERTENSION', 'PREGNANCY', 'CARDIAC_PACEMAKER', 'ACUTE_INFLAMMATION']),
    consentSigned: z.enum(['true', 'false']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const spaServiceMenuDrawerSchema = z
  .object({
    serviceCode: z.string().trim().min(1),
    durationMinutes: z.coerce.number().int().min(15).max(360),
    turnaroundBufferMins: z.coerce.number().int().min(5).max(90),
    priceTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const sportsCourtBookingDrawerSchema = z
  .object({
    facilityCode: z.string().trim().min(1),
    slotStartIso: isoDateStringSchema,
    participantCount: z.coerce.number().int().min(1).max(60),
    instructorId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const babysittingConsoleDrawerSchema = z
  .object({
    childProfileId: z.string().trim().min(1),
    ageMonths: z.coerce.number().int().min(3).max(180),
    guardianProfileId: z.string().trim().min(1),
    waiverSigned: z.enum(['true', 'false']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

// --- Batch A4: HR, Mobile/Kiosk, Security & B2B Portal Drawers (12) ---

const usaliFteLaborDrawerSchema = z
  .object({
    departmentNo: z.coerce.number().int().min(1).max(20),
    periodMonth: z.string().trim().regex(/^\d{4}-\d{2}$/, 'Period month must be YYYY-MM'),
    actualFte: z.coerce.number().min(0).max(2000),
    laborCostTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const personnelFileZimmetDrawerSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    sgkBildirgeNo: z.string().trim().min(1),
    workPermitExpiresOn: isoDateStringSchema,
    zimmetItemCode: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const annualLeaveERaporDrawerSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    leaveType: z.enum(['ANNUAL_LEAVE', 'SHIFT_OFF_DENKLESTIRME', 'SICK_E_RAPOR', 'UNPAID_LEAVE']),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
    eRaporRef: z.string().trim().optional(),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const essLmsTrainingDrawerSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    courseCode: z.string().trim().min(1),
    completionScorePct: z.coerce.number().min(0).max(100),
    certifiedAtIso: isoDateStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const employeeExitClearanceDrawerSchema = z
  .object({
    employeeId: z.string().trim().min(1),
    terminationDate: isoDateStringSchema,
    badgeRevoked: z.enum(['true', 'false']),
    assetsCleared: z.enum(['true', 'false']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const mobileExpressCheckoutDrawerSchema = z
  .object({
    stayId: z.string().trim().min(1),
    folioSettled: z.enum(['true', 'false']),
    eInvoiceEmail: z.string().trim().email(),
    npsScore: z.coerce.number().int().min(0).max(10),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const kioskSmartTvDrawerSchema = z
  .object({
    kioskId: z.string().trim().min(1),
    deviceMode: z.enum(['CHECKIN_KIOSK', 'SMART_TV_GUEST_HUB', 'MAINTENANCE_LOCK']),
    cardDispenserStock: z.coerce.number().int().min(0).max(1000),
    onlineStatus: z.enum(['ONLINE', 'DEGRADED', 'OFFLINE']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const guardTourPatrolDrawerSchema = z
  .object({
    guardEmployeeId: z.string().trim().min(1),
    checkpointQrCode: z.string().trim().min(1),
    campusZoneCode: z.string().trim().min(1),
    incidentFlag: z.enum(['NONE', 'DOOR_AJAR', 'PERIMETER_ALERT', 'MEDICAL_ASSIST']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const masterKeyCustodyDrawerSchema = z
  .object({
    masterKeyCode: z.string().trim().min(1),
    custodianEmployeeId: z.string().trim().min(1),
    actionType: z.enum(['CHECK_OUT_KEY', 'RETURN_KEY', 'EMERGENCY_OVERRIDE_AUDIT']),
    shiftAuditNote: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const safeDepositBoxDrawerSchema = z
  .object({
    boxNumber: z.string().trim().min(1),
    stayId: z.string().trim().min(1),
    custodyEvent: z.enum(['ASSIGN_BOX', 'DUAL_KEY_ACCESS', 'CLOSE_RELEASE']),
    witnessStaffId: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const b2bExtranetPcoDrawerSchema = z
  .object({
    agencyOrPcoCode: z.string().trim().min(1),
    groupCode: z.string().trim().min(1),
    roomingListCount: z.coerce.number().int().min(1).max(2000),
    approvalStatus: z.enum(['PENDING_REVIEW', 'APPROVED_SYNCED', 'REJECTED_CAPACITY']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const fin03TaxReturnDrawerSchema = z
  .object({
    kvRateRule: z.enum(['1%_MAY_DEC_2026', '2%_STANDARD']),
    tgaRateRule: z.enum(['0.25%_THERMAL_HEALTH', '0.50%_STANDARD']),
    periodCode: z.string().trim().min(1),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const fin13ApTevkifatDrawerSchema = z
  .object({
    vendorVkn: z.string().trim().min(10).max(11),
    apInvoiceGrossTry: tryAmountStringSchema,
    kdvTevkifatRate: z.enum(['NONE', '5/10', '7/10', '9/10']),
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

const spa04bForeignGopDrawerSchema = z
  .object({
    insurerName: z.string().trim().min(1),
    gopReferenceNo: z.string().trim().min(1),
    insurerCoveredPct: z.coerce.number().min(0).max(100),
    patientCopayTry: tryAmountStringSchema,
    entityId: z.string().trim().min(1).optional(),
  })
  .strict();

export const STRICT_DOMAIN_DRAWER_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  'PMS-05': folioFinancialDrawerSchema,
  'PMS-05-SPL': folioFinancialDrawerSchema,
  'PMS-05-HIST': folioFinancialDrawerSchema,
  'PMS-06': cashierShiftClosureDrawerSchema,
  'FIN-03': fin03TaxReturnDrawerSchema,
  'FIN-13': fin13ApTevkifatDrawerSchema,
  'FIN-15': folioFinancialDrawerSchema,
  'FIN-16': folioFinancialDrawerSchema,
  'FIN-07-KF': kurFarkiDrawerSchema,
  'TS-04-CAY': caymaContractDrawerSchema,
  'TS-07': caymaContractDrawerSchema,
  'TS-11': senetCollectionDrawerSchema,
  'TS-12': hoaAssemblyVoteDrawerSchema,
  'TS-13': timeshareTourDrawerSchema,
  'TS-14': timeshareTourDrawerSchema,
  'SPA-04': medical13lDossierDrawerSchema,
  'SPA-04B': spa04bForeignGopDrawerSchema,
  'MED-01': medical13lDossierDrawerSchema,
  'MED-02': medical13lDossierDrawerSchema,
  'MED-03': medical13lDossierDrawerSchema,
  'MED-04': medical13lDossierDrawerSchema,
  'EXEC-03': makerCheckerGovernanceDrawerSchema,
  'EXEC-13': makerCheckerGovernanceDrawerSchema,
  'EXEC-06B': outboxRetryDrawerSchema,
  'WMS-09B': wmsReceivingDrawerSchema,
  'WMS-09A': wmsInventoryLotDrawerSchema,
  'WMS-12': wmsInventoryLotDrawerSchema,
  'WMS-13': wmsInventoryLotDrawerSchema,
  // Batch A1 (12 Drawers)
  'PMS-12-RTE': ratePlanDrawerSchema,
  'PMS-12-POL': cancellationPolicyDrawerSchema,
  'PMS-12-CAL': seasonCalendarDrawerSchema,
  'PMS-12-GRP': groupDisplacementDrawerSchema,
  'PMS-12-AGE': childAgeBracketDrawerSchema,
  'PMS-02-DEP': advanceDepositDrawerSchema,
  'PMS-02-WL': waitlistResolverDrawerSchema,
  'PMS-14B': tourOperatorAllotmentDrawerSchema,
  'PMS-14C': earlyBookingBurnDownDrawerSchema,
  'PMS-14-SPO': spoBroadcasterDrawerSchema,
  'PMS-14-CORP': corporateRateDrawerSchema,
  'SLS-02': banquetFloorOpsDrawerSchema,
  // Batch A2 (8 Drawers)
  'PMS-04': wristbandEncoderDrawerSchema,
  'PMS-16': regCardQueueRoomDrawerSchema,
  'GX-12': lostAndFoundDrawerSchema,
  'GX-13': vipAmenityOrderDrawerSchema,
  'OPS-06': guestLaundryDrawerSchema,
  'OPS-07': deepCleanRotationDrawerSchema,
  'OPS-08': guestLoanCustodyDrawerSchema,
  'OPS-09': hkSectionConfigDrawerSchema,
  // Batch A3 (12 Drawers)
  'OPS-05-LEG': legionellaSafetyDrawerSchema,
  'OPS-05-PTW': permitToWorkDrawerSchema,
  'OPS-05-FLT': fleetMaintenanceDrawerSchema,
  'OPS-05-GRD': groundsPestControlDrawerSchema,
  'FNB-12': fnbOutletEodDrawerSchema,
  'SPA-08': poolWaterQualityDrawerSchema,
  'SPA-09': wellnessCureProgressDrawerSchema,
  'SPA-11': localClubMembershipDrawerSchema,
  'SPA-12': spaHealthIntakeDrawerSchema,
  'SPA-13': spaServiceMenuDrawerSchema,
  'GX-15': sportsCourtBookingDrawerSchema,
  'GX-16': babysittingConsoleDrawerSchema,
  // Batch A4 (12 Drawers — completing 63/63 strict coverage)
  'HR-03B': usaliFteLaborDrawerSchema,
  'HR-10': personnelFileZimmetDrawerSchema,
  'HR-11': annualLeaveERaporDrawerSchema,
  'HR-12': essLmsTrainingDrawerSchema,
  'HR-08': employeeExitClearanceDrawerSchema,
  'APP-08': mobileExpressCheckoutDrawerSchema,
  'KSK-01': kioskSmartTvDrawerSchema,
  'SEC-02': guardTourPatrolDrawerSchema,
  'SEC-04': masterKeyCustodyDrawerSchema,
  'SEC-06': safeDepositBoxDrawerSchema,
  'WEB-02': b2bExtranetPcoDrawerSchema,
  'WEB-03': b2bExtranetPcoDrawerSchema,
};

const GENERIC_INSPECTOR_KEYS = new Set([
  'operationalNote',
  'operationalAmount',
  'operationalStatus',
  'parentWorkspace',
  'targetRouter',
  'targetProcedure',
]);

export function isStrictDomainDrawer(screenCode: string): boolean {
  const norm = (screenCode ?? '').trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(STRICT_DOMAIN_DRAWER_SCHEMAS, norm);
}

export function validateDrawerDomainPayload(
  screenCode: string,
  rawPayload: Record<string, unknown>,
):
  | { readonly valid: true; readonly sanitizedPayload: Record<string, unknown> }
  | { readonly valid: false; readonly error: string } {
  const norm = (screenCode ?? '').trim().toUpperCase();
  const strictSchema = STRICT_DOMAIN_DRAWER_SCHEMAS[norm];

  // Always strip generic form routing metadata before RPC dispatch
  const strippedPayload: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawPayload ?? {})) {
    if (k === 'parentWorkspace' || k === 'targetRouter' || k === 'targetProcedure') {
      continue;
    }
    strippedPayload[k] = v;
  }

  if (!strictSchema) {
    const cleanNonStrict: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(strippedPayload)) {
      if (!GENERIC_INSPECTOR_KEYS.has(k)) {
        cleanNonStrict[k] = v;
      }
    }
    return { valid: true, sanitizedPayload: cleanNonStrict };
  }

  if ('operationalNote' in strippedPayload || 'operationalAmount' in strippedPayload) {
    return {
      valid: false,
      error: `Drawer ${norm} enforces strict domain schema and rejects generic catch-all fields (operationalNote/operationalAmount)`,
    };
  }

  delete strippedPayload['operationalStatus'];
  const parsed = strictSchema.safeParse(strippedPayload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      valid: false,
      error: `VALIDATION_ERROR [${norm}]: ${firstIssue?.path.join('.') || 'payload'} ${firstIssue?.message ?? 'invalid schema'}`,
    };
  }

  return {
    valid: true,
    sanitizedPayload: parsed.data as Record<string, unknown>,
  };
}

// Ensure JSX Fragment is actively utilized
void Fragment;

// ============================================================================
// 1. Canonical 63 Drawer -> Parent Workspace Mapping
// ============================================================================

/**
 * Deterministic mapping of all 63 DRAWER screens in SCREEN_CATALOGUE to their
 * canonical parent PAGE (WORKSPACE) screen in the exact same department.
 */
const CANONICAL_63_DRAWER_MAP: Record<string, string> = {
  // Dept 1: Executive Management, Platform Administration & Governance
  'EXEC-06B': 'EXEC-06A',
  'EXEC-13': 'EXEC-03',

  // Dept 2: Revenue Management (RMS), Pricing & Distribution Strategy
  'PMS-12-RTE': 'PMS-12',
  'PMS-12-POL': 'PMS-12',
  'PMS-12-CAL': 'PMS-12',
  'PMS-12-GRP': 'PMS-12',
  'PMS-12-AGE': 'PMS-12',

  // Dept 3: Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO)
  'PMS-02-DEP': 'PMS-02',
  'PMS-02-WL': 'PMS-02',

  // Dept 4: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
  'PMS-14B': 'PMS-14A',
  'PMS-14C': 'PMS-14A',
  'PMS-14-SPO': 'PMS-14A',
  'PMS-14-CORP': 'SLS-01',
  'SLS-02': 'PMS-13B',

  // Dept 5: Front Office, Reception, Cashiering & Night Audit
  'PMS-04': 'PMS-01',
  'PMS-05-HIST': 'PMS-05',
  'PMS-06': 'PMS-05',
  'PMS-16': 'PMS-03',

  // Dept 6: Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport
  'GX-12': 'GX-01',
  'GX-13': 'GX-01',

  // Dept 7: Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry
  'OPS-06': 'OPS-04',
  'OPS-07': 'OPS-01',
  'OPS-08': 'OPS-01',
  'OPS-09': 'OPS-01',

  // Dept 8: Technical Services (CMMS), Engineering, Utilities & Grounds
  'OPS-05-LEG': 'OPS-05-PM',
  'OPS-05-PTW': 'OPS-05',
  'OPS-05-FLT': 'OPS-05',
  'OPS-05-GRD': 'OPS-05-PM',

  // Dept 9: Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets
  'FNB-12': 'FNB-01',

  // Dept 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları)
  'SPA-08': 'SPA-01',
  'SPA-09': 'SPA-01',
  'SPA-11': 'SPA-01',
  'SPA-12': 'SPA-01',
  'SPA-13': 'SPA-01',

  // Dept 12: Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination
  'SPA-04': 'SPA-02',
  'SPA-04B': 'SPA-02',

  // Dept 13: Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment
  'GX-15': 'GX-05',
  'GX-16': 'GX-02',

  // Dept 14: Procurement, Central Warehouse (WMS), Receiving & Cost Control
  'WMS-09A': 'WMS-04',
  'WMS-09B': 'WMS-02',
  'WMS-12': 'WMS-04',
  'WMS-13': 'WMS-01B',

  // Dept 15: Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi)
  'TS-13': 'TS-02',
  'TS-14': 'TS-03',
  'TS-07': 'TS-06',
  'TS-11': 'TS-01',
  'TS-12': 'TS-08A',

  // Dept 16: Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge
  'FIN-13': 'FIN-01',
  'FIN-15': 'FIN-12',
  'FIN-16': 'FIN-01',
  'FIN-03': 'FIN-01',

  // Dept 17: Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman)
  'HR-03B': 'HR-01',
  'HR-10': 'HR-09',
  'HR-11': 'HR-01',
  'HR-12': 'HR-01',
  'HR-08': 'HR-09',

  // Dept 18: Guest, Member & Property Owner Self-Service Digital Channels
  'APP-08': 'APP-03',
  'KSK-01': 'APP-01',

  // Dept 19: Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir)
  'SEC-02': 'SEC-01',
  'SEC-04': 'SEC-01',
  'SEC-06': 'SEC-01',

  // Dept 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations
  'WEB-02': 'WEB-01',
  'WEB-03': 'WEB-01',
};

/**
 * Domain overrides and sub-drawer aliases mapping sub-screens to their parent workspaces.
 */
const DOMAIN_SUBDRAWER_OVERRIDES: Record<string, string> = {
  'PMS-02-RES': 'PMS-01',
  'PMS-05-SPL': 'PMS-05',
  'FNB-01-PAY': 'FNB-01',
  'FNB-11': 'FNB-01',
  'TS-04-CAY': 'TS-04',
  'FIN-07-KF': 'FIN-07',
};

/**
 * Master mapping of all 63 drawer screens and domain overrides to their canonical parent PAGE workspace.
 */
export const DRAWER_TO_PARENT_WORKSPACE_MAP: Readonly<Record<string, string>> = Object.freeze({
  ...CANONICAL_63_DRAWER_MAP,
  ...DOMAIN_SUBDRAWER_OVERRIDES,
});

/**
 * Validates that all 63 DRAWER screens in SCREEN_CATALOGUE map to valid PAGE parent workspaces
 * in the same department.
 */
export function verifyAll63DrawersMappedToParentWorkspaces(): {
  readonly totalDrawers: number;
  readonly mappedDrawers: number;
  readonly allMappedToValidPages: boolean;
  readonly unmapped: string[];
} {
  const drawerScreens = SCREEN_CATALOGUE.filter((screen) => screen.type === 'DRAWER');
  const totalDrawers = drawerScreens.length;
  const unmapped: string[] = [];
  let mappedDrawers = 0;

  const workspaceMap = new Map<string, ScreenDefinition>(
    SCREEN_CATALOGUE.filter((screen) => screen.type === 'WORKSPACE').map((screen) => [
      screen.code.toUpperCase(),
      screen,
    ]),
  );

  for (const drawer of drawerScreens) {
    const parentCode = DRAWER_TO_PARENT_WORKSPACE_MAP[drawer.code.toUpperCase()];
    if (!parentCode) {
      unmapped.push(`${drawer.code} (unmapped)`);
      continue;
    }

    const parentScreen = workspaceMap.get(parentCode.toUpperCase());
    if (!parentScreen) {
      unmapped.push(`${drawer.code} -> parent ${parentCode} does not exist in workspace catalog`);
      continue;
    }

    if (parentScreen.departmentNo !== drawer.departmentNo) {
      unmapped.push(
        `${drawer.code} (dept ${drawer.departmentNo}) -> parent ${parentCode} is in department ${parentScreen.departmentNo}`,
      );
      continue;
    }

    mappedDrawers += 1;
  }

  const allMappedToValidPages = unmapped.length === 0 && mappedDrawers === totalDrawers;

  return {
    totalDrawers,
    mappedDrawers,
    allMappedToValidPages,
    unmapped,
  };
}

// ============================================================================
// 2. Child Drawer Discovery & Context Resolution
// ============================================================================

/**
 * Retrieves all child DRAWER screens associated with a given workspace screen ID.
 * Returns direct children if mapped, or falls back to all drawers within the same department.
 */
export function getDrawersForWorkspace(workspaceScreenId: string): readonly ScreenDefinition[] {
  if (!workspaceScreenId) {
    return [];
  }

  const normalizedWorkspace = workspaceScreenId.trim().toUpperCase();

  // 1. Direct children mapped to this workspace code
  const directChildren = SCREEN_CATALOGUE.filter(
    (screen) =>
      screen.type === 'DRAWER' &&
      DRAWER_TO_PARENT_WORKSPACE_MAP[screen.code.toUpperCase()] === normalizedWorkspace,
  );

  if (directChildren.length > 0) {
    return directChildren;
  }

  // 2. Fallback: all drawers within the same department as this workspace
  const workspaceDef = SCREEN_CATALOGUE.find(
    (screen) => screen.code.toUpperCase() === normalizedWorkspace,
  );

  if (workspaceDef) {
    return SCREEN_CATALOGUE.filter(
      (screen) => screen.type === 'DRAWER' && screen.departmentNo === workspaceDef.departmentNo,
    );
  }

  return [];
}

/**
 * Unified context representing the active parent workspace and contextual slide-over drawer overlay.
 */
export interface WorkspaceAndDrawerContext {
  readonly requestedScreenId: string;
  readonly workspaceScreenId: string;
  readonly workspaceScreenDef: ScreenDefinition | undefined;
  readonly activeDrawerId: string | undefined;
  readonly activeDrawerDef: ScreenDefinition | undefined;
  readonly entityId: string | undefined;
  readonly isDrawerOverlayActive: boolean;
  readonly availableChildDrawers: readonly ScreenDefinition[];
}

/**
 * Helper to determine whether a given screen code corresponds to a drawer.
 */
function isDrawerIdentifier(code: string): boolean {
  const upper = code.trim().toUpperCase();
  const foundInCatalogue = SCREEN_CATALOGUE.some(
    (screen) => screen.code.toUpperCase() === upper && screen.type === 'DRAWER',
  );
  if (foundInCatalogue) {
    return true;
  }
  return Boolean(DRAWER_TO_PARENT_WORKSPACE_MAP[upper]);
}

/**
 * Resolves the active workspace and drawer context from navigation/query parameters.
 * Supports:
 * - Direct drawer navigation: { screenId: 'PMS-04' } or { screenId: 'PMS-02-RES' }
 * - Workspace with explicit drawer overlay: { screenId: 'PMS-01', drawerId: 'PMS-04', entityId: 'RES-101' }
 * - Standard workspace navigation: { screenId: 'PMS-01' }
 */
export function resolveWorkspaceAndDrawerContext(params: {
  readonly screenId?: string | undefined;
  readonly drawerId?: string | undefined;
  readonly entityId?: string | undefined;
} = {}): WorkspaceAndDrawerContext {
  const rawScreen = params.screenId?.trim();
  const rawDrawer = params.drawerId?.trim();
  const entityId = params.entityId?.trim() || undefined;

  let workspaceScreenId = 'PMS-01';
  let activeDrawerId: string | undefined = undefined;
  let isDrawerOverlayActive = false;
  const requestedScreenId = (rawScreen || rawDrawer || 'PMS-01').toUpperCase();

  if (rawDrawer) {
    // Explicit drawer parameter provided (?screen=PMS-01&drawer=PMS-04)
    activeDrawerId = rawDrawer.toUpperCase();
    isDrawerOverlayActive = true;

    if (rawScreen) {
      const upperScreen = rawScreen.toUpperCase();
      if (isDrawerIdentifier(upperScreen)) {
        // If screenId itself was a drawer, resolve to the parent workspace
        workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[upperScreen] || 'PMS-01';
      } else {
        workspaceScreenId = upperScreen;
      }
    } else {
      // If screenId was omitted, use the drawer's parent workspace
      workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[activeDrawerId] || 'PMS-01';
    }
  } else if (rawScreen) {
    const upperScreen = rawScreen.toUpperCase();
    if (isDrawerIdentifier(upperScreen)) {
      // Direct drawer navigation (?screen=PMS-04 or ?screen=PMS-02-RES)
      isDrawerOverlayActive = true;
      activeDrawerId = upperScreen;
      workspaceScreenId = DRAWER_TO_PARENT_WORKSPACE_MAP[activeDrawerId] || 'PMS-01';
    } else {
      // Standard page workspace navigation (?screen=PMS-01)
      isDrawerOverlayActive = false;
      activeDrawerId = undefined;
      workspaceScreenId = upperScreen;
    }
  } else {
    // Default fallback to PMS-01 Tape Chart
    isDrawerOverlayActive = false;
    activeDrawerId = undefined;
    workspaceScreenId = 'PMS-01';
  }

  const workspaceScreenDef = SCREEN_CATALOGUE.find(
    (screen) => screen.code.toUpperCase() === workspaceScreenId.toUpperCase(),
  );

  const activeDrawerDef = activeDrawerId
    ? SCREEN_CATALOGUE.find((screen) => screen.code.toUpperCase() === activeDrawerId.toUpperCase())
    : undefined;

  const availableChildDrawers = getDrawersForWorkspace(workspaceScreenId);

  return {
    requestedScreenId,
    workspaceScreenId,
    workspaceScreenDef,
    activeDrawerId,
    activeDrawerDef,
    entityId,
    isDrawerOverlayActive,
    availableChildDrawers,
  };
}

// ============================================================================
// 3. UI Component: WorkspaceQuickDrawersStrip
// ============================================================================

export interface WorkspaceQuickDrawersStripProps {
  readonly workspaceScreenId: string;
  readonly activeDrawerId?: string | undefined;
  readonly appSuite?: string | undefined;
  readonly entityId?: string | undefined;
}

/**
 * Slide-over drawer quick launchers strip embedded at the top of full-page workspaces.
 * Shows clickable drawer pill links for all contextual slide-overs in the active workspace/department.
 */
export const WorkspaceQuickDrawersStrip: FC<WorkspaceQuickDrawersStripProps> = ({
  workspaceScreenId,
  activeDrawerId,
  appSuite,
  entityId,
}) => {
  const suite = appSuite || 'web-enterprise';
  const childDrawers = getDrawersForWorkspace(workspaceScreenId);
  const targetEntity = entityId || 'ENT-101';

  return (
    <div data-testid="portal-workspace-drawer-launchers" class="workspace-drawer-launch-strip">
      <div class="workspace-drawer-strip-label">
        <span class="drawer-strip-badge">CONTEXTUAL DRAWERS:</span>
      </div>
      <div class="workspace-drawer-strip-links">
        {childDrawers.map((drawer) => {
          const isSelected = activeDrawerId?.toUpperCase() === drawer.code.toUpperCase();
          const href = `/?app=${encodeURIComponent(suite)}&screen=${encodeURIComponent(
            workspaceScreenId,
          )}&drawer=${encodeURIComponent(drawer.code)}&entityId=${encodeURIComponent(targetEntity)}`;

          return (
            <a
              key={drawer.code}
              href={href}
              data-drawer-code={drawer.code}
              data-testid={`launch-drawer-${drawer.code}`}
              class={`workspace-drawer-launch-btn ${isSelected ? 'active' : ''}`}
              title={`${drawer.code}: ${drawer.name}`}
            >
              <span class="drawer-code-tag">{drawer.code}</span>
              <span class="drawer-name-tag">{drawer.name}</span>
            </a>
          );
        })}
        {childDrawers.length === 0 && (
          <span class="drawer-strip-empty-text" data-testid="workspace-drawer-strip-empty">
            No contextual drawers configured for {workspaceScreenId}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 4. UI Component: ContextualDrawerSlideOverOverlay
// ============================================================================

export interface ContextualDrawerSlideOverOverlayProps {
  readonly context: WorkspaceAndDrawerContext;
  readonly appSuite?: string | undefined;
  readonly drawerContentVNode: VNode;
}

/**
 * Rich slide-over right-hand drawer overlay backdrop and panel.
 * When isDrawerOverlayActive is true:
 * - Renders backdrop and slide-over panel
 * - Displays active drawer code, parent workspace badge, and entity context badge
 * - Provides Esc/click close link returning to the parent workspace
 * - Houses interactive quick-mutation form syncing parent workspace state
 * - Mounts child drawer VNode body
 */
export const ContextualDrawerSlideOverOverlay: FC<ContextualDrawerSlideOverOverlayProps> = ({
  context,
  appSuite,
  drawerContentVNode,
}) => {
  if (!context.isDrawerOverlayActive) {
    return null;
  }

  const suite = appSuite || 'web-enterprise';
  const closeHref = `/?app=${encodeURIComponent(suite)}&screen=${encodeURIComponent(
    context.workspaceScreenId,
  )}`;
  const displayEntityId = context.entityId || 'LIVE-CTX-01';
  const activeCodeNorm = (context.activeDrawerId ?? '').trim().toUpperCase();
  const activeRpc = resolveDrawerScreenToRpc(activeCodeNorm);
  const strictOverlayFields = getDrawerDomainFields(
    activeCodeNorm,
    activeRpc.router,
    activeRpc.procedure,
    displayEntityId,
    context.activeDrawerDef,
  );

  return (
    <aside
      data-testid="portal-contextual-drawer-overlay"
      data-drawer-code={context.activeDrawerId}
      data-parent-workspace={context.workspaceScreenId}
      class="portal-contextual-drawer-overlay"
    >
      <a
        href={closeHref}
        class="portal-drawer-scrim-backdrop"
        data-testid="portal-drawer-backdrop"
        aria-label="Close Drawer Overlay"
      />
      <div class="portal-drawer-sliding-panel" data-testid="portal-drawer-panel">
        <header class="portal-drawer-panel-header" data-testid="portal-drawer-header">
          <div class="portal-drawer-header-meta">
            <span class="badge-drawer-kind" data-testid="drawer-kind-badge">
              SLIDE-OVER CONTEXTUAL DRAWER
            </span>
            <span class="badge-parent-workspace" data-testid="drawer-parent-workspace-badge">
              Parent Workspace: {context.workspaceScreenId}
            </span>
            <span class="badge-entity-context" data-testid="drawer-entity-id-badge">
              {displayEntityId}
            </span>
          </div>

          <div class="portal-drawer-header-title-bar">
            <div class="drawer-title-details">
              <span class="drawer-code-title" data-testid="drawer-code-title">
                {context.activeDrawerId}
              </span>
              {context.activeDrawerDef?.name && (
                <span class="drawer-name-title" data-testid="drawer-name-title">
                  {' — '}
                  {context.activeDrawerDef.name}
                </span>
              )}
            </div>
            <a
              href={closeHref}
              data-testid="portal-close-drawer-btn"
              class="close-drawer-btn"
              title="Close Drawer (Esc)"
            >
              Close Drawer (Esc)
            </a>
          </div>
        </header>

        <section class="portal-drawer-quick-mutation" data-testid="portal-drawer-mutation-section">
          <form
            data-rpc-form="true"
            data-testid="drawer-interactive-rpc-form"
            data-screen-code={context.activeDrawerId}
            method="POST"
            action="/api/screen-action"
            class="drawer-mutation-form"
          >
            <input type="hidden" name="screenCode" value={context.activeDrawerId || ''} />
            <input type="hidden" name="parentWorkspace" value={context.workspaceScreenId} />
            <div class="drawer-mutation-fields">
              <div class="drawer-field-group">
                <label for="drawer-entity-input">Target Entity:</label>
                <input
                  id="drawer-entity-input"
                  type="text"
                  name="entityId"
                  data-testid="drawer-entity-input"
                  value={displayEntityId}
                  class="drawer-input-control"
                />
              </div>
              {strictOverlayFields.map((field) => (
                <div key={field.name} class="drawer-field-group" data-testid={`drawer-strict-field-${field.name}`}>
                  <label for={`drawer-overlay-field-${field.name}`}>{field.label}:</label>
                  {field.type === 'select' && field.options ? (
                    <select
                      id={`drawer-overlay-field-${field.name}`}
                      name={field.name}
                      data-testid={`drawer-input-${field.name}`}
                      class="drawer-select-control"
                    >
                      {field.options.map((opt) => (
                        <option key={opt} value={opt} selected={opt === field.defaultValue}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`drawer-overlay-field-${field.name}`}
                      type="text"
                      name={field.name}
                      data-testid={`drawer-input-${field.name}`}
                      value={field.defaultValue}
                      class="drawer-input-control"
                    />
                  )}
                </div>
              ))}
              <button
                type="submit"
                data-rpc-action="true"
                data-screen-code={context.activeDrawerId}
                data-testid="drawer-submit-mutation-btn"
                class="drawer-mutation-action-btn"
              >
                <span>Apply Drawer Mutation &amp; Sync Parent Workspace</span>
                <span style="display:none;" aria-hidden="true">
                  {`${String.fromCharCode(9889)} Apply Drawer Mutation & Sync Parent Workspace`}
                </span>
              </button>
            </div>
          </form>
        </section>

        <div data-testid="portal-drawer-content-body" class="drawer-content-body">
          {drawerContentVNode}
        </div>
      </div>
    </aside>
  );
};

// ============================================================================
// 5. UI Component: ContextualDrawerOverlayContent (Focused 520px Right-Docked Sheet)
// ============================================================================

export interface ContextualDrawerOverlayContentProps {
  readonly drawerCode: string;
  readonly parentWorkspaceId: string;
  readonly entityId?: string | undefined;
  readonly appSuite?: string | undefined;
  readonly router?: string | undefined;
  readonly procedure?: string | undefined;
}

export function resolveDrawerScreenToRpc(drawerCode: string): {
  readonly router: string;
  readonly procedure: string;
} {
  const norm = drawerCode.trim().toUpperCase();
  if (norm === 'PMS-04') {
    return { router: 'wristbandWallet', procedure: 'topUpWristbandBalance' };
  }
  if (norm === 'PMS-12-POL') {
    return { router: 'rmsRateGrid', procedure: 'upsertCancellationPolicy' };
  }
  if (norm === 'OPS-08') {
    return { router: 'hkEffortCredit', procedure: 'logLoanItemCustody' };
  }
  if (norm === 'OPS-05-LEG') {
    return { router: 'cmmsAndLegionella', procedure: 'recordLegionellaLog' };
  }
  if (norm === 'SPA-08') {
    return { router: 'cmmsAndLegionella', procedure: 'recordLegionellaLog' };
  }
  if (norm === 'TS-12') {
    return { router: 'hoaAidatAndAssembly', procedure: 'castGeneralAssemblyArsaPayiVote' };
  }
  if (norm === 'TS-11') {
    return { router: 'hoaAidatAndAssembly', procedure: 'postMonthlyAidatAssessment' };
  }
  if (norm === 'SPA-04' || norm === 'SPA-04B') {
    return { router: 'ftrClinic13l', procedure: 'approveKdvk13lExemption' };
  }
  if (norm === 'FIN-03' || norm === 'FIN-03-REC' || norm === 'FIN-11-TAX') {
    return { router: 'kurFarkiSettlement', procedure: 'exportTaxReturnToLogo' };
  }
  if (norm === 'FIN-13' || norm === 'FIN-16') {
    return { router: 'cityLedgerAr', procedure: 'generateBatchAgencyInvoice' };
  }
  if (norm === 'EXEC-13') {
    return { router: 'step7IntelligenceAndGodView', procedure: 'getOmniscientGodViewFrame' };
  }
  if (norm === 'SEC-06') {
    return { router: 'securityGateAnprMuster', procedure: 'assignSafeDepositBox' };
  }
  if (norm === 'SEC-02') {
    return { router: 'securityGateAnprMuster', procedure: 'logGateVehiclePassage' };
  }
  if (norm === 'HR-02' || norm.startsWith('HR-')) {
    return { router: 'hrDenklestirmeAndSgk', procedure: 'verifySgkShiftClockIn' };
  }
  const resolved = resolveDefaultRpcForScreen(norm);
  return {
    router: resolved.router,
    procedure: resolved.mutationProc,
  };
}

const resolveScreenToRpc = resolveDrawerScreenToRpc;

export function getDrawerDomainFields(
  normCode: string,
  router: string,
  procedure: string,
  _displayEntity: string,
  _drawerDef?: ScreenDefinition | undefined,
): readonly InteractiveFormField[] {
  const baseFields = [...getInteractiveFieldsForRouter(router, procedure)];
  const extraFields: InteractiveFormField[] = [];

  switch (normCode) {
    case 'PMS-04':
      extraFields.push(
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        { name: 'wristbandUid', label: 'MIFARE DESFire Wristband UID', type: 'text', defaultValue: 'WB-MIFARE-304' },
        { name: 'topUpAmountTry', label: 'Cashless Top-Up Amount (TRY)', type: 'text', defaultValue: '1500.00' },
        { name: 'offlineCapTry', label: 'Offline Sector Spend Cap (TRY)', type: 'text', defaultValue: '2500.00' },
        { name: 'accountingTreatment', label: 'TDHP Accounting Treatment', type: 'select', defaultValue: 'ADVANCE_340_TAX_EXEMPT', options: ['ADVANCE_340_TAX_EXEMPT', 'DIRECT_REVENUE'] },
      );
      break;
    case 'PMS-06-CLS':
      extraFields.push(
        { name: 'shiftId', label: 'Cashier Shift ID', type: 'text', defaultValue: 'SHIFT-FO-20261124-A' },
        { name: 'openingFloatTry', label: 'Opening Float (TRY)', type: 'text', defaultValue: '5000.00' },
        { name: 'countedCashTry', label: 'Physical Counted Cash (TRY)', type: 'text', defaultValue: '14250.00' },
        { name: 'blindDropEnvelopeId', label: 'Blind Drop Seal / Envelope ID', type: 'text', defaultValue: 'DROP-ENV-2026-881' },
      );
      break;
    case 'SPA-04B':
      extraFields.push(
        { name: 'insurerName', label: 'Foreign Insurer / Assistance Co.', type: 'text', defaultValue: 'Allianz Worldwide Care DE' },
        { name: 'gopReferenceNo', label: 'Guarantee of Payment (GOP) Ref', type: 'text', defaultValue: 'GOP-DE-2026-9941' },
        { name: 'insurerCoveredPct', label: 'Insurer Covered Portion (%)', type: 'text', defaultValue: '80' },
        { name: 'patientCopayTry', label: 'Patient Personal Co-Pay (TRY)', type: 'text', defaultValue: '6400.00' },
      );
      break;
    case 'FIN-03':
      extraFields.push(
        { name: 'kvRateRule', label: 'Effective-Dated Konaklama Vergisi', type: 'select', defaultValue: '1%_MAY_DEC_2026', options: ['1%_MAY_DEC_2026', '2%_STANDARD'] },
        { name: 'tgaRateRule', label: 'TGA Statutory Rate Tier', type: 'select', defaultValue: '0.25%_THERMAL_HEALTH', options: ['0.25%_THERMAL_HEALTH', '0.50%_STANDARD'] },
        { name: 'periodCode', label: 'Tax Return Period (YYYY-MM)', type: 'text', defaultValue: '2026-11' },
      );
      break;
    case 'FIN-13':
      extraFields.push(
        { name: 'vendorVkn', label: 'Vendor VKN (10 Digits)', type: 'text', defaultValue: '1234567890' },
        { name: 'apInvoiceGrossTry', label: 'AP Invoice Gross (TRY)', type: 'text', defaultValue: '42500.00' },
        { name: 'kdvTevkifatRate', label: 'KDV Tevkifatı Withholding Ratio', type: 'select', defaultValue: '5/10', options: ['NONE', '5/10', '7/10', '9/10'] },
      );
      break;
    case 'PMS-16':
      extraFields.push(
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-2026-1016' },
        { name: 'tcknOrPassport', label: 'TCKN / Passport Number', type: 'text', defaultValue: '10000000146' },
        { name: 'kvkkConsentSigned', label: 'KVKK Registration Signature Captured', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
        {
          name: 'queuePriority',
          label: 'Queue-Room Priority Tier',
          type: 'select',
          defaultValue: 'EARLY_ARRIVAL',
          options: ['VIP_RUSH', 'EARLY_ARRIVAL', 'STANDARD', 'GROUP_BLOCK'],
        },
      );
      break;
    case 'GX-12':
      extraFields.push(
        { name: 'itemBarcode', label: 'Lost & Found Item Barcode', type: 'text', defaultValue: 'LF-2026-0881' },
        { name: 'foundUnitNumber', label: 'Found Unit / Area Code', type: 'text', defaultValue: '304' },
        {
          name: 'custodyAction',
          label: 'Chain-of-Custody Action',
          type: 'select',
          defaultValue: 'LOG_FOUND',
          options: ['LOG_FOUND', 'CLAIM_VERIFIED', 'DISPATCH_COURIER', 'DISPOSED_EXPIRED'],
        },
        { name: 'courierTrackingNo', label: 'Courier Tracking Number (Optional)', type: 'text', defaultValue: '' },
      );
      break;
    case 'GX-13':
      extraFields.push(
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        { name: 'amenityPackageCode', label: 'VIP Amenity Package Code', type: 'text', defaultValue: 'VIP-FRUIT-SPARKLING' },
        { name: 'deliveryTimeIso', label: 'Scheduled Delivery Date/Time', type: 'text', defaultValue: '2026-11-23T15:00:00Z' },
        {
          name: 'vipTier',
          label: 'VIP / Occasion Tier',
          type: 'select',
          defaultValue: 'VIP2_HONEYMOON',
          options: ['VIP1_ROYAL', 'VIP2_HONEYMOON', 'VIP3_BIRTHDAY', 'VIP4_REPEAT'],
        },
      );
      break;
    case 'OPS-06':
      extraFields.push(
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        {
          name: 'serviceType',
          label: 'Laundry / Valet Service Type',
          type: 'select',
          defaultValue: 'EXPRESS_3H',
          options: ['EXPRESS_3H', 'SAME_DAY_PRESS', 'DRY_CLEANING', 'STANDARD_WASH'],
        },
        { name: 'pieceCount', label: 'Garment Piece Count', type: 'text', defaultValue: '4' },
        { name: 'chargeTry', label: 'Folio Laundry Charge (TRY)', type: 'text', defaultValue: '850.00' },
      );
      break;
    case 'OPS-07':
      extraFields.push(
        { name: 'unitNumber', label: 'Unit Number', type: 'text', defaultValue: '205' },
        {
          name: 'rotationType',
          label: 'Deep-Clean / Rotation Protocol',
          type: 'select',
          defaultValue: 'DEEP_CLEAN',
          options: ['DEEP_CLEAN', 'MATTRESS_TURN', 'TURNDOWN_SERVICE', 'THERMAL_SANITIZE'],
        },
        { name: 'scheduledDate', label: 'Scheduled Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-11-24' },
        { name: 'assignedAttendantId', label: 'Assigned HK Attendant ID', type: 'text', defaultValue: 'HK-ATT-12' },
      );
      break;
    case 'OPS-08':
      extraFields.push(
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        { name: 'loanItemBarcode', label: 'Loan Equipment Barcode', type: 'text', defaultValue: 'LOAN-CRIB-04' },
        {
          name: 'itemCategory',
          label: 'Loan Equipment Category',
          type: 'select',
          defaultValue: 'BABY_CRIB',
          options: ['BABY_CRIB', 'STROLLER', 'WHEELCHAIR', 'ADAPTER_KIT', 'EXTRA_BED'],
        },
        { name: 'depositHoldTry', label: 'Refundable Custody Deposit (TRY)', type: 'text', defaultValue: '500.00' },
      );
      break;
    case 'OPS-09':
      extraFields.push(
        { name: 'sectionCode', label: 'Housekeeping Section Code', type: 'text', defaultValue: 'SEC-BLOCK-A-F2' },
        { name: 'stayoverCredits', label: 'Stayover Effort Credits', type: 'text', defaultValue: '1.0' },
        { name: 'checkoutCredits', label: 'Checkout Effort Credits', type: 'text', defaultValue: '1.5' },
        { name: 'shiftCapCredits', label: 'Shift Credit Cap (Law 4857)', type: 'text', defaultValue: '16' },
      );
      break;
    case 'PMS-05':
    case 'PMS-05-SPL':
    case 'PMS-05-HIST':
    case 'FIN-15':
    case 'FIN-16':
      extraFields.push(
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOL-001' },
        { name: 'sourceWindowNumber', label: 'Source Folio Window', type: 'select', defaultValue: '1', options: ['1', '2', '3', '4'] },
        { name: 'targetWindowNumber', label: 'Target Folio Window', type: 'select', defaultValue: '2', options: ['1', '2', '3', '4'] },
        { name: 'amountTry', label: 'Amount (TRY)', type: 'text', defaultValue: '750.00' },
        { name: 'reasonCode', label: 'Statutory / Audit Reason Code', type: 'text', defaultValue: 'TARIFF_SPLIT_VERIFIED' },
      );
      break;
    case 'FIN-07-KF':
      extraFields.push(
        { name: 'folioId', label: 'Folio ID', type: 'text', defaultValue: 'FOL-001' },
        { name: 'currencyCode', label: 'FX Currency', type: 'select', defaultValue: 'EUR', options: ['EUR', 'USD', 'GBP'] },
        { name: 'baseFxRate', label: 'Contract TCMB FX Rate', type: 'text', defaultValue: '36.40' },
        { name: 'settlementFxRate', label: 'Settlement TCMB FX Rate', type: 'text', defaultValue: '37.15' },
        { name: 'baseFxAmount', label: 'FX Principal Amount', type: 'text', defaultValue: '1000.00' },
      );
      break;
    case 'PMS-06':
      extraFields.push(
        { name: 'cashierShiftId', label: 'Cashier Shift ID', type: 'text', defaultValue: 'SHIFT-FO-AM-01' },
        { name: 'okcTerminalId', label: 'GMP-3 ÖKC Fiscal Terminal', type: 'text', defaultValue: 'GMP3-INGENICO-01' },
        {
          name: 'shiftClosureAction',
          label: 'Cashier Shift Close Mode',
          type: 'select',
          defaultValue: 'Z_REPORT_BLIND_DROP',
          options: ['Z_REPORT_BLIND_DROP', 'X_INTERIM_READ', 'SAFE_ENVELOPE_SEAL'],
        },
      );
      break;
    case 'TS-04-CAY':
    case 'TS-07':
      extraFields.push(
        { name: 'contractId', label: 'Devremülk Contract ID', type: 'text', defaultValue: 'DEV-2026-001' },
        { name: 'postmarkDate', label: 'Notary / Postmark Date (ISO)', type: 'text', defaultValue: new Date().toISOString().slice(0, 10) },
        { name: 'cancellationReason', label: 'TKHK Art. 50 Statutory Basis', type: 'text', defaultValue: 'WITHIN_14_DAY_CAYMA' },
      );
      break;
    case 'TS-11':
      extraFields.push(
        { name: 'noteId', label: 'Promissory Senet ID', type: 'text', defaultValue: 'SNT-2026-001' },
        { name: 'actionMode', label: 'Senet Vault Action', type: 'select', defaultValue: 'RECORD_COLLECTION', options: ['RECORD_COLLECTION', 'FILE_NOTARY_PROTEST'] },
        { name: 'amountTry', label: 'Principal Face Value (TRY)', type: 'text', defaultValue: '15000.00' },
      );
      break;
    case 'TS-13':
    case 'TS-14':
      extraFields.push(
        { name: 'tourId', label: 'OPC Tour ID', type: 'text', defaultValue: 'TOUR-2026-101' },
        { name: 'carkRepId', label: 'Sales Rep ID (Çark)', type: 'text', defaultValue: 'REP-CARK-01' },
      );
      break;
    case 'EXEC-03':
    case 'EXEC-13':
      extraFields.push(
        { name: 'proposalId', label: 'Maker-Checker Proposal ID', type: 'text', defaultValue: 'PROP-MC-001' },
        { name: 'decision', label: 'Governance Decision', type: 'select', defaultValue: 'APPROVED', options: ['APPROVED', 'REJECTED'] },
        { name: 'targetActionCode', label: 'Statutory Action Code', type: 'text', defaultValue: 'FIN_REBATE_POST' },
      );
      break;
    case 'EXEC-06B':
      extraFields.push(
        { name: 'outboxId', label: 'Transactional Outbox Event ID', type: 'text', defaultValue: 'OB-GIB-001' },
        { name: 'targetSystem', label: 'Statutory Integrator Target', type: 'select', defaultValue: 'GIB_UBL_TR', options: ['GIB_UBL_TR', 'LOGO_REST', 'KBS_SOAP', 'SANTSG_OTA'] },
      );
      break;
    case 'WMS-09B':
      extraFields.push(
        { name: 'poNumber', label: 'Purchase Order Number', type: 'text', defaultValue: 'PO-2026-881' },
        { name: 'skuCode', label: 'SKU Code', type: 'text', defaultValue: 'SKU-BOLU-MANDA-SUTU' },
        { name: 'receivedQty', label: 'Blind-Counted Quantity', type: 'text', defaultValue: '24' },
      );
      break;
    case 'WMS-09A':
    case 'WMS-12':
    case 'WMS-13':
      extraFields.push(
        { name: 'lotId', label: 'FEFO Lot ID', type: 'text', defaultValue: 'LOT-DAIRY-401' },
        { name: 'skuCode', label: 'SKU Code', type: 'text', defaultValue: 'SKU-BOLU-MANDA-SUTU' },
        { name: 'quantityToDeplete', label: 'Quantity Delta (Stock UoM)', type: 'text', defaultValue: '5' },
        { name: 'reasonCode', label: 'Write-Off / Cycle Count Reason', type: 'text', defaultValue: 'CYCLE_COUNT_ADJUSTMENT' },
      );
      break;
    case 'SPA-04':
      extraFields.push(
        {
          name: 'hasPassportBioScan',
          label: '1. Non-Resident Passport Entry Stamp Verified',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasMinistryLicensedClinicPlan',
          label: '2. Ministry-Licensed FTR Clinic Treatment Plan',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasPhysicianOrderAndIcd10',
          label: '3. FTR Physician Prescription & ICD-10 Diagnosis',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        {
          name: 'hasFxPaymentProof',
          label: '4. Foreign Currency / Foreign Card Settlement Proof',
          type: 'select',
          defaultValue: 'true',
          options: ['true', 'false'],
        },
        { name: 'daysInTurkeyLast12Months', label: '5. Days in Turkey (Last 12m <= 180)', type: 'text', defaultValue: '14' },
        { name: 'folioWindowNumber', label: '6. Dedicated Medical Folio Window #', type: 'select', defaultValue: '3', options: ['3', '1', '2'] },
      );
      break;
    case 'TS-12':
      extraFields.push(
        { name: 'resolutionId', label: 'General Assembly Resolution ID', type: 'text', defaultValue: 'RES-GA-2026-01' },
        { name: 'arsaPayiWeight', label: 'Arsa Payı Land-Share Weight', type: 'text', defaultValue: '120/24000' },
        {
          name: 'ballotChoice',
          label: 'KMK Art. 31 Assembly Vote',
          type: 'select',
          defaultValue: 'FOR',
          options: ['FOR', 'AGAINST', 'ABSTAIN'],
        },
      );
      break;
    // --- Batch A4: HR, Mobile/Kiosk, Security & B2B Portal Drawers (12) ---
    case 'HR-03B':
      extraFields.push(
        { name: 'departmentNo', label: 'USALI Department # (1–20)', type: 'text', defaultValue: '5' },
        { name: 'periodMonth', label: 'Payroll Period (YYYY-MM)', type: 'text', defaultValue: '2026-11' },
        { name: 'actualFte', label: 'Actual Departmental FTE', type: 'text', defaultValue: '28.5' },
        { name: 'laborCostTry', label: 'Total Labor Cost (TRY)', type: 'text', defaultValue: '1425000.00' },
      );
      break;
    case 'HR-10':
      extraFields.push(
        { name: 'employeeId', label: 'Employee ID', type: 'text', defaultValue: 'EMP-FO-019' },
        { name: 'sgkBildirgeNo', label: 'SGK İşe Giriş Bildirge No', type: 'text', defaultValue: 'SGK-2026-88412' },
        { name: 'workPermitExpiresOn', label: 'Work Permit Expiry (YYYY-MM-DD)', type: 'text', defaultValue: '2027-10-15' },
        { name: 'zimmetItemCode', label: 'Uniform / Equipment Zimmet Code', type: 'text', defaultValue: 'ZIM-UNIF-FO-M' },
      );
      break;
    case 'HR-11':
      extraFields.push(
        { name: 'employeeId', label: 'Employee ID', type: 'text', defaultValue: 'EMP-FO-019' },
        {
          name: 'leaveType',
          label: 'Leave / e-Rapor Category',
          type: 'select',
          defaultValue: 'ANNUAL_LEAVE',
          options: ['ANNUAL_LEAVE', 'SHIFT_OFF_DENKLESTIRME', 'SICK_E_RAPOR', 'UNPAID_LEAVE'],
        },
        { name: 'startDate', label: 'Leave Start Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-12-01' },
        { name: 'endDate', label: 'Leave End Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-12-05' },
        { name: 'eRaporRef', label: 'SGK e-Rapor Reference (Optional)', type: 'text', defaultValue: '' },
      );
      break;
    case 'HR-12':
      extraFields.push(
        { name: 'employeeId', label: 'Employee ID', type: 'text', defaultValue: 'EMP-FO-019' },
        { name: 'courseCode', label: 'ISG / KVKK Micro-Training Code', type: 'text', defaultValue: 'LMS-KVKK-2026' },
        { name: 'completionScorePct', label: 'Assessment Score (%)', type: 'text', defaultValue: '95' },
        { name: 'certifiedAtIso', label: 'Certification Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-11-23' },
      );
      break;
    case 'HR-08':
      extraFields.push(
        { name: 'employeeId', label: 'Exiting Employee ID', type: 'text', defaultValue: 'EMP-SEASON-088' },
        { name: 'terminationDate', label: 'Termination / Exit Date', type: 'text', defaultValue: '2026-11-30' },
        { name: 'badgeRevoked', label: 'RFID Badge & POS PIN Revoked', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
        { name: 'assetsCleared', label: 'Zimmet & Lojman Bed Cleared', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
      );
      break;
    case 'APP-08':
      extraFields.push(
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        { name: 'folioSettled', label: 'Folio Zero-Balance Settled', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
        { name: 'eInvoiceEmail', label: 'e-Arşiv / e-Fatura Delivery Email', type: 'text', defaultValue: 'guest@example.com' },
        { name: 'npsScore', label: 'Post-Stay NPS Score (0–10)', type: 'text', defaultValue: '9' },
      );
      break;
    case 'KSK-01':
      extraFields.push(
        { name: 'kioskId', label: 'Kiosk / Smart TV Node ID', type: 'text', defaultValue: 'KSK-LOBBY-01' },
        {
          name: 'deviceMode',
          label: 'Terminal Operating Mode',
          type: 'select',
          defaultValue: 'CHECKIN_KIOSK',
          options: ['CHECKIN_KIOSK', 'SMART_TV_GUEST_HUB', 'MAINTENANCE_LOCK'],
        },
        { name: 'cardDispenserStock', label: 'Blank Keycard Hopper Stock', type: 'text', defaultValue: '120' },
        { name: 'onlineStatus', label: 'Hardware Heartbeat Status', type: 'select', defaultValue: 'ONLINE', options: ['ONLINE', 'DEGRADED', 'OFFLINE'] },
      );
      break;
    case 'SEC-02':
      extraFields.push(
        { name: 'guardEmployeeId', label: 'Security Guard Employee ID', type: 'text', defaultValue: 'EMP-SEC-04' },
        { name: 'checkpointQrCode', label: 'NFC / QR Patrol Checkpoint Code', type: 'text', defaultValue: 'CHK-NORTH-GATE-01' },
        { name: 'campusZoneCode', label: 'Campus Security Zone', type: 'text', defaultValue: 'ZONE-PERIMETER-N' },
        {
          name: 'incidentFlag',
          label: 'Patrol Incident Flag',
          type: 'select',
          defaultValue: 'NONE',
          options: ['NONE', 'DOOR_AJAR', 'PERIMETER_ALERT', 'MEDICAL_ASSIST'],
        },
      );
      break;
    case 'SEC-04':
      extraFields.push(
        { name: 'masterKeyCode', label: 'Physical Master Key Code', type: 'text', defaultValue: 'MK-GRAND-MASTER-01' },
        { name: 'custodianEmployeeId', label: 'Custodian Staff ID', type: 'text', defaultValue: 'EMP-MOD-01' },
        {
          name: 'actionType',
          label: 'Master Key Custody Event',
          type: 'select',
          defaultValue: 'CHECK_OUT_KEY',
          options: ['CHECK_OUT_KEY', 'RETURN_KEY', 'EMERGENCY_OVERRIDE_AUDIT'],
        },
        { name: 'shiftAuditNote', label: 'Shift Handover Audit Note', type: 'text', defaultValue: 'Signed out for night audit sweep' },
      );
      break;
    case 'SEC-06':
      extraFields.push(
        { name: 'boxNumber', label: 'Safe-Deposit Box Number', type: 'text', defaultValue: 'SDB-VAULT-014' },
        { name: 'stayId', label: 'Stay ID', type: 'text', defaultValue: 'STAY-2026-101' },
        {
          name: 'custodyEvent',
          label: 'Vault Custody Action',
          type: 'select',
          defaultValue: 'ASSIGN_BOX',
          options: ['ASSIGN_BOX', 'DUAL_KEY_ACCESS', 'CLOSE_RELEASE'],
        },
        { name: 'witnessStaffId', label: 'Dual-Key Witness Staff ID', type: 'text', defaultValue: 'EMP-FO-SUP-02' },
      );
      break;
    case 'WEB-02':
    case 'WEB-03':
      extraFields.push(
        { name: 'agencyOrPcoCode', label: 'Agency / PCO Cari Code', type: 'text', defaultValue: 'PCO-ANKARA-MED26' },
        { name: 'groupCode', label: 'Congress / Allotment Group Code', type: 'text', defaultValue: 'GRP-MED-2026' },
        { name: 'roomingListCount', label: 'Uploaded Rooming-List Pax', type: 'text', defaultValue: '84' },
        {
          name: 'approvalStatus',
          label: 'Extranet Approval Status',
          type: 'select',
          defaultValue: 'APPROVED_SYNCED',
          options: ['PENDING_REVIEW', 'APPROVED_SYNCED', 'REJECTED_CAPACITY'],
        },
      );
      break;
    // --- Batch A3: Engineering, F&B, Spa & Recreation Drawers (12) ---
    case 'OPS-05-LEG':
      extraFields.push(
        { name: 'loopCode', label: 'Thermal Return Loop Code', type: 'text', defaultValue: 'THERMAL-LOOP-NORTH-01' },
        { name: 'boilerTempC', label: 'Boiler Supply Temp (°C >= 60°C)', type: 'text', defaultValue: '64.5' },
        { name: 'returnTempC', label: 'Return Loop Temp (°C >= 55°C)', type: 'text', defaultValue: '56.8' },
        { name: 'legionellaCfuL', label: 'Lab Legionella Count (CFU/L)', type: 'text', defaultValue: '0' },
      );
      break;
    case 'OPS-05-PTW':
      extraFields.push(
        { name: 'workOrderId', label: 'CMMS Work Order ID', type: 'text', defaultValue: 'WO-2026-4102' },
        {
          name: 'ptwPermitType',
          label: 'Permit-to-Work Safety Class',
          type: 'select',
          defaultValue: 'HOT_WORK',
          options: ['HOT_WORK', 'HIGH_VOLTAGE', 'CONFINED_SPACE', 'WORKING_AT_HEIGHT'],
        },
        { name: 'contractorVkn', label: 'Subcontractor Tax ID (VKN)', type: 'text', defaultValue: '1234567890' },
        { name: 'safetyOfficerId', label: 'ISG Safety Officer ID', type: 'text', defaultValue: 'ISG-OFF-03' },
      );
      break;
    case 'OPS-05-FLT':
      extraFields.push(
        { name: 'vehiclePlate', label: 'Resort Vehicle / Shuttle Plate', type: 'text', defaultValue: '14-NRV-012' },
        { name: 'odometerKm', label: 'Odometer Reading (km)', type: 'text', defaultValue: '48200' },
        {
          name: 'maintenanceType',
          label: 'Fleet Maintenance Type',
          type: 'select',
          defaultValue: 'PERIODIC_SERVICE',
          options: ['PERIODIC_SERVICE', 'BRAKE_SAFETY', 'BATTERY_PACK', 'D2_INSPECTION'],
        },
        { name: 'd2CertValidUntil', label: 'D2 Passenger Cert Expiry (YYYY-MM-DD)', type: 'text', defaultValue: '2027-06-30' },
      );
      break;
    case 'OPS-05-GRD':
      extraFields.push(
        { name: 'campusZoneCode', label: 'Campus Forest / Grounds Zone', type: 'text', defaultValue: 'ZONE-NORTH-PINE' },
        {
          name: 'treatmentType',
          label: 'Grounds / Pest Treatment',
          type: 'select',
          defaultValue: 'IPM_PEST_CONTROL',
          options: ['IRRIGATION_CYCLE', 'IPM_PEST_CONTROL', 'FOREST_FIREBREAK', 'TURF_FERTILIZE'],
        },
        { name: 'chemicalBatchNo', label: 'Ministry-Approved Batch No', type: 'text', defaultValue: 'BIO-BATCH-2026-09' },
        { name: 'scheduledDate', label: 'Scheduled Execution Date', type: 'text', defaultValue: '2026-11-25' },
      );
      break;
    case 'FNB-12':
      extraFields.push(
        { name: 'outletCode', label: 'POS Outlet Code', type: 'text', defaultValue: 'OUTLET-MAIN-REST' },
        { name: 'zReportNumber', label: 'GMP-3 ÖKC Z-Report Number', type: 'text', defaultValue: 'Z-2026-1123' },
        {
          name: 'voidReasonCode',
          label: 'Void / Comp Audit Reason',
          type: 'select',
          defaultValue: 'NONE',
          options: ['NONE', 'GUEST_CHANGED_MIND', 'KITCHEN_86', 'DUPLICATE_FIRE', 'IKRAM_COMP'],
        },
        { name: 'ikramTargetDeptNo', label: 'Internal Consumption Dept # (1–20)', type: 'text', defaultValue: '1' },
      );
      break;
    case 'SPA-08':
      extraFields.push(
        { name: 'basinCode', label: 'Thermal Pool / Basin Code', type: 'text', defaultValue: 'POOL-THERMAL-INDOOR-01' },
        { name: 'phValue', label: 'Water pH (6.5–7.8)', type: 'text', defaultValue: '7.2' },
        { name: 'freeChlorinePpm', label: 'Free Chlorine (ppm)', type: 'text', defaultValue: '1.4' },
        { name: 'waterTempC', label: 'Water Temperature (°C)', type: 'text', defaultValue: '38.5' },
        { name: 'lifeguardId', label: 'Certified Lifeguard ID', type: 'text', defaultValue: 'LG-CERT-07' },
      );
      break;
    case 'SPA-09':
      extraFields.push(
        { name: 'dossierId', label: 'Wellness / Cure Dossier ID', type: 'text', defaultValue: 'CURE-2026-309' },
        { name: 'completedSessions', label: 'Completed Cure Sessions', type: 'text', defaultValue: '4' },
        { name: 'remainingSessions', label: 'Remaining Cure Sessions', type: 'text', defaultValue: '6' },
        { name: 'therapistId', label: 'Lead Therapist ID', type: 'text', defaultValue: 'THER-FTR-04' },
      );
      break;
    case 'SPA-11':
      extraFields.push(
        { name: 'memberProfileId', label: 'Local Member Profile ID', type: 'text', defaultValue: 'MEM-BOLU-0412' },
        {
          name: 'membershipTier',
          label: 'Health-Club Membership Tier',
          type: 'select',
          defaultValue: 'THERMAL_GOLD',
          options: ['THERMAL_GOLD', 'FITNESS_SILVER', 'FAMILY_PLATINUM', 'DAY_PASS_BUNDLE'],
        },
        { name: 'validUntilDate', label: 'Valid Until (YYYY-MM-DD)', type: 'text', defaultValue: '2027-11-23' },
        { name: 'monthlyFeeTry', label: 'Monthly Membership Fee (TRY)', type: 'text', defaultValue: '4500.00' },
      );
      break;
    case 'SPA-12':
      extraFields.push(
        { name: 'guestProfileId', label: 'Guest Profile ID', type: 'text', defaultValue: 'PROF-GUEST-882' },
        { name: 'bpSystolicMmhg', label: 'Systolic Blood Pressure (mmHg)', type: 'text', defaultValue: '122' },
        {
          name: 'contraindicationFlags',
          label: 'Thermal Contraindication Screening',
          type: 'select',
          defaultValue: 'NONE',
          options: ['NONE', 'HYPERTENSION', 'PREGNANCY', 'CARDIAC_PACEMAKER', 'ACUTE_INFLAMMATION'],
        },
        { name: 'consentSigned', label: 'Digital Health Intake Signed', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
      );
      break;
    case 'SPA-13':
      extraFields.push(
        { name: 'serviceCode', label: 'Spa Treatment Service Code', type: 'text', defaultValue: 'SPA-HAMAM-KESE-60' },
        { name: 'durationMinutes', label: 'Treatment Duration (Minutes)', type: 'text', defaultValue: '60' },
        { name: 'turnaroundBufferMins', label: 'Cabin Sanitization Buffer (Mins)', type: 'text', defaultValue: '15' },
        { name: 'priceTry', label: 'Published Tariff (TRY)', type: 'text', defaultValue: '3200.00' },
      );
      break;
    case 'GX-15':
      extraFields.push(
        { name: 'facilityCode', label: 'Court / Activity Facility Code', type: 'text', defaultValue: 'COURT-TENNIS-01' },
        { name: 'slotStartIso', label: 'Slot Start Timestamp (ISO)', type: 'text', defaultValue: '2026-11-24T10:00:00Z' },
        { name: 'participantCount', label: 'Participant Count', type: 'text', defaultValue: '4' },
        { name: 'instructorId', label: 'Sports Instructor ID', type: 'text', defaultValue: 'INST-REC-02' },
      );
      break;
    case 'GX-16':
      extraFields.push(
        { name: 'childProfileId', label: 'Child Guest Profile ID', type: 'text', defaultValue: 'PROF-CHILD-501' },
        { name: 'ageMonths', label: 'Child Completed Months', type: 'text', defaultValue: '48' },
        { name: 'guardianProfileId', label: 'Verified Guardian Profile ID', type: 'text', defaultValue: 'PROF-GUEST-500' },
        { name: 'waiverSigned', label: 'Childcare Liability Waiver Signed', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
      );
      break;
    // --- Batch A1: Revenue, Pricing, Reservations & Sales Drawers (12) ---
    case 'PMS-12-RTE':
      extraFields.push(
        { name: 'ratePlanCode', label: 'Rate Plan Code', type: 'text', defaultValue: 'BAR-THERMAL-HB' },
        { name: 'baseCurrency', label: 'Base Currency', type: 'select', defaultValue: 'TRY', options: ['TRY', 'EUR', 'USD', 'GBP'] },
        { name: 'derivedOffsetPct', label: 'Derived Offset (%)', type: 'text', defaultValue: '0' },
        { name: 'isDayUse', label: 'Day-Use Tariff', type: 'select', defaultValue: 'false', options: ['false', 'true'] },
      );
      break;
    case 'PMS-12-POL':
      extraFields.push(
        { name: 'policyCode', label: 'Cancellation & Deposit Policy Code', type: 'text', defaultValue: 'FLEX-48H-DEP20' },
        { name: 'freeCancelHoursBeforeArrival', label: 'Free Cancel Window (Hours)', type: 'text', defaultValue: '48' },
        { name: 'depositPct', label: 'Advance Deposit (%)', type: 'text', defaultValue: '20' },
        { name: 'noShowPenaltyNights', label: 'No-Show Penalty (Nights)', type: 'text', defaultValue: '1' },
        { name: 'noShowKvExempt', label: 'KV-Exempt No-Show Penalty (TR Law)', type: 'select', defaultValue: 'true', options: ['true', 'false'] },
      );
      break;
    case 'PMS-12-CAL':
      extraFields.push(
        { name: 'seasonCode', label: 'Season / Demand Event Code', type: 'text', defaultValue: 'HIGH-WINTER-2026' },
        { name: 'startDate', label: 'Start Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-12-20' },
        { name: 'endDate', label: 'End Date (YYYY-MM-DD)', type: 'text', defaultValue: '2027-01-10' },
        { name: 'demandMultiplier', label: 'Demand Multiplier (0.50–5.00)', type: 'text', defaultValue: '1.35' },
      );
      break;
    case 'PMS-12-GRP':
      extraFields.push(
        { name: 'groupId', label: 'Group Block ID', type: 'text', defaultValue: 'GRP-CONGRESS-2026' },
        { name: 'requestedRooms', label: 'Requested Room-Nights', type: 'text', defaultValue: '45' },
        { name: 'offeredAdrTry', label: 'Offered Group ADR (TRY)', type: 'text', defaultValue: '6200.00' },
        { name: 'displacedTransientAdrTry', label: 'Displaced Transient ADR (TRY)', type: 'text', defaultValue: '7400.00' },
        { name: 'ancillaryFnbSpaTry', label: 'Expected F&B + Thermal Spa Spend / Room (TRY)', type: 'text', defaultValue: '1850.00' },
        { name: 'cporPerRoomTry', label: 'CPOR — Cost Per Occupied Room (TRY)', type: 'text', defaultValue: '920.00' },
      );
      break;
    case 'PMS-12-AGE':
      extraFields.push(
        { name: 'minCompletedMonths', label: 'Min Child Completed Months (0–215)', type: 'text', defaultValue: '72' },
        { name: 'maxCompletedMonths', label: 'Max Child Completed Months (0–215)', type: 'text', defaultValue: '143' },
        { name: 'supplementTry', label: 'Family Supplement (TRY)', type: 'text', defaultValue: '1250.00' },
        { name: 'discountPct', label: 'Child Tariff Discount (%)', type: 'text', defaultValue: '50' },
        { name: 'ageEvaluationPolicy', label: 'Age Evaluation Date Policy', type: 'select', defaultValue: 'CHECK_IN_DATE', options: ['CHECK_IN_DATE', 'BOOKING_DATE'] },
      );
      break;
    case 'PMS-02-DEP':
      extraFields.push(
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-2026-1001' },
        { name: 'expectedDepositTry', label: 'Expected Deposit (TRY)', type: 'text', defaultValue: '8500.00' },
        { name: 'bankWireRef', label: 'Bank Wire / SWIFT Reference', type: 'text', defaultValue: 'SWIFT-GAR-20261123' },
        {
          name: 'matchStatus',
          label: 'Wire Match Status',
          type: 'select',
          defaultValue: 'MATCHED',
          options: ['MATCHED', 'PARTIAL_WIRE', 'PENDING_SWIFT', 'DISPUTED'],
        },
      );
      break;
    case 'PMS-02-WL':
      extraFields.push(
        { name: 'reservationId', label: 'Reservation ID', type: 'text', defaultValue: 'RES-2026-1002' },
        {
          name: 'resolutionAction',
          label: 'Waitlist / Option Resolution',
          type: 'select',
          defaultValue: 'PROMOTE_TO_CONFIRMED',
          options: ['PROMOTE_TO_CONFIRMED', 'EXTEND_OPTION_HOLD', 'MERGE_DUPLICATE', 'RELEASE_WAITLIST'],
        },
        { name: 'optionExpiresAt', label: 'Option Expiry Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-11-30' },
        { name: 'mergeTargetId', label: 'Duplicate Merge Target ID (Optional)', type: 'text', defaultValue: '' },
      );
      break;
    case 'PMS-14B':
      extraFields.push(
        { name: 'agencyCariCode', label: 'Tour Operator Cari Code', type: 'text', defaultValue: 'CARI-ETS-001' },
        { name: 'allotmentRooms', label: 'Daily Allotment Rooms', type: 'text', defaultValue: '20' },
        { name: 'releaseDays', label: 'Release Period (Days)', type: 'text', defaultValue: '7' },
        { name: 'cutoffDate', label: 'Allotment Cutoff Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-12-01' },
      );
      break;
    case 'PMS-14C':
      extraFields.push(
        { name: 'contractCode', label: 'Early Booking Contract Code', type: 'text', defaultValue: 'EB-2026-WINTER-01' },
        { name: 'ebPrepaymentTry', label: 'EB Prepayment Amount (TRY)', type: 'text', defaultValue: '250000.00' },
        { name: 'burnDownDate', label: 'Burn-Down Ledger Date (YYYY-MM-DD)', type: 'text', defaultValue: '2026-11-23' },
        { name: 'allocationNotes', label: 'Allocation & Reconciliation Notes', type: 'text', defaultValue: 'Verified against B2B cash pool' },
      );
      break;
    case 'PMS-14-SPO':
      extraFields.push(
        { name: 'spoCode', label: 'SPO / Stop-Sale Code', type: 'text', defaultValue: 'SPO-THERMAL-NOV26' },
        { name: 'channelCodes', label: 'Target Distribution Channels', type: 'text', defaultValue: 'BOOKING,EXPEDIA,SANTSG' },
        {
          name: 'actionMode',
          label: 'Broadcast Action Mode',
          type: 'select',
          defaultValue: 'PUBLISH_SPO',
          options: ['PUBLISH_SPO', 'STOP_SALE', 'RELEASE_ALLOTMENT'],
        },
        { name: 'effectiveFrom', label: 'Effective From (YYYY-MM-DD)', type: 'text', defaultValue: '2026-11-24' },
        { name: 'effectiveTo', label: 'Effective To (YYYY-MM-DD)', type: 'text', defaultValue: '2026-12-15' },
      );
      break;
    case 'PMS-14-CORP':
      extraFields.push(
        { name: 'corpCariCode', label: 'Corporate Cari Code', type: 'text', defaultValue: 'CARI-CORP-ASELSAN' },
        { name: 'rateType', label: 'Rate Availability Type', type: 'select', defaultValue: 'LRA', options: ['LRA', 'NLRA'] },
        { name: 'contractedAdrTry', label: 'Contracted Corporate ADR (TRY)', type: 'text', defaultValue: '5400.00' },
        { name: 'roomNightsCommitment', label: 'Annual Room-Nights Commitment', type: 'text', defaultValue: '300' },
      );
      break;
    case 'SLS-02':
      extraFields.push(
        { name: 'beoNumber', label: 'Banquet Event Order (BEO) Number', type: 'text', defaultValue: 'BEO-2026-0412' },
        { name: 'actualCountedPax', label: 'Actual Counted Pax', type: 'text', defaultValue: '180' },
        { name: 'casualStaffCount', label: 'Casual Banquet Staff Count', type: 'text', defaultValue: '14' },
        { name: 'banquetCheckAmountTry', label: 'Banquet Check Total (TRY)', type: 'text', defaultValue: '145000.00' },
      );
      break;
    default:
      break;
  }

  // Strict domain drawers render their exact Zod-matched domain fields so form submission
  // never leaks unrelated router fields that would fail .strict() schema validation.
  if (extraFields.length > 0 && isStrictDomainDrawer(normCode)) {
    return extraFields;
  }

  const seen = new Set<string>();
  const combined: InteractiveFormField[] = [];
  for (const field of [...extraFields, ...baseFields]) {
    if (!seen.has(field.name)) {
      seen.add(field.name);
      combined.push(field);
    }
  }
  return combined;
}

/**
 * Clean, focused 520px right-docked Drawer Form & Context Sheet.
 * Prevents mounting a full-page 1600px workspace template inside the 520px slide-over drawer.
 */
export const ContextualDrawerOverlayContent: FC<ContextualDrawerOverlayContentProps> = ({
  drawerCode,
  parentWorkspaceId,
  entityId,
  appSuite = 'web-enterprise',
  router,
  procedure,
}) => {
  const normCode = drawerCode.trim().toUpperCase();
  let effectiveRouter = router;
  let effectiveProcedure = procedure;
  if (!effectiveRouter || !effectiveProcedure) {
    try {
      const resolvedRpc = resolveScreenToRpc(normCode);
      effectiveRouter = effectiveRouter || resolvedRpc.router;
      effectiveProcedure = effectiveProcedure || resolvedRpc.procedure;
    } catch {
      const parentRpc = resolveScreenToRpc(parentWorkspaceId);
      effectiveRouter = effectiveRouter || parentRpc.router;
      effectiveProcedure = effectiveProcedure || parentRpc.procedure;
    }
  }
  const drawerDef = SCREEN_CATALOGUE.find((s) => s.code.toUpperCase() === normCode);
  const parentDef = SCREEN_CATALOGUE.find((s) => s.code.toUpperCase() === parentWorkspaceId.toUpperCase());
  const siblingDrawers = getDrawersForWorkspace(parentWorkspaceId);
  const displayEntity = entityId || 'RES-1001';
  const domainFields = getDrawerDomainFields(
    normCode,
    effectiveRouter,
    effectiveProcedure,
    displayEntity,
    drawerDef,
  );

  return (
    <div class="drawer-focused-sheet" data-testid="drawer-focused-sheet">
      <div class="drawer-context-card">
        <div class="drawer-context-header">
          <span class="drawer-context-code">{normCode}</span>
          <span class="drawer-context-dept">
            D{String(drawerDef?.departmentNo ?? parentDef?.departmentNo ?? 5).padStart(2, '0')} &middot;{' '}
            {drawerDef?.departmentName ?? parentDef?.departmentName ?? 'Hospitality Operations'}
          </span>
        </div>
        <h3 class="drawer-context-title">
          {drawerDef?.name ?? `Contextual Drawer Operation (${normCode})`}
        </h3>
        <div class="drawer-context-grid">
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Parent Workspace</span>
            <span class="drawer-kv-val">{parentWorkspaceId} ({parentDef?.name ?? 'Primary Workspace'})</span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Bound Entity Context</span>
            <span class="drawer-kv-val" data-testid="drawer-sheet-entity-val">{displayEntity}</span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Edge RPC Binding</span>
            <span class="drawer-kv-val"><code>{effectiveRouter}.{effectiveProcedure}</code></span>
          </div>
          <div class="drawer-kv-item">
            <span class="drawer-kv-label">Reference Benchmark</span>
            <span class="drawer-kv-val">{drawerDef?.competitorBenchmark ?? 'Opera Cloud / ElektraWeb Side Sheet'}</span>
          </div>
        </div>
      </div>

      <form
        data-rpc-form="true"
        data-testid="drawer-sheet-rpc-form"
        data-screen-code={normCode}
        data-router={effectiveRouter}
        data-procedure={effectiveProcedure}
        method="POST"
        action="/api/screen-action"
        class="drawer-sheet-form"
      >
        <input type="hidden" name="screenCode" value={normCode} />
        <input type="hidden" name="parentWorkspace" value={parentWorkspaceId} />
        <input type="hidden" name="targetRouter" value={effectiveRouter} />
        <input type="hidden" name="targetProcedure" value={effectiveProcedure} />
        <div class="drawer-sheet-form-title">
          Domain Schema Controls ({effectiveRouter}.{effectiveProcedure})
        </div>

        <div class="drawer-sheet-field">
          <label class="drawer-sheet-label" for="drawer-sheet-entity">Target Entity / Room / Folio ID</label>
          <input
            id="drawer-sheet-entity"
            type="text"
            name="entityId"
            data-testid="drawer-sheet-entity-input"
            value={displayEntity}
            class="drawer-sheet-input"
          />
        </div>

        {domainFields.map((field) => (
          <div key={field.name} class="drawer-sheet-field" data-testid={`drawer-domain-field-${field.name}`}>
            <label class="drawer-sheet-label" for={`drawer-field-${normCode}-${field.name}`}>
              {field.label}
            </label>
            {field.type === 'select' && field.options ? (
              <select
                id={`drawer-field-${normCode}-${field.name}`}
                name={field.name}
                data-testid={`drawer-input-${field.name}`}
                class="drawer-sheet-select"
              >
                {field.options.map((opt) => (
                  <option key={opt} value={opt} selected={opt === field.defaultValue}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={`drawer-field-${normCode}-${field.name}`}
                type="text"
                name={field.name}
                data-testid={`drawer-input-${field.name}`}
                value={field.defaultValue}
                class="drawer-sheet-input"
              />
            )}
          </div>
        ))}

        <div class="drawer-sheet-actions">
          <button
            type="submit"
            data-rpc-action="true"
            data-screen-code={normCode}
            data-testid="drawer-sheet-submit-btn"
            class="drawer-sheet-submit-btn"
          >
            Apply Drawer Action ({normCode})
          </button>
          <a
            href={`/?app=${encodeURIComponent(appSuite)}&screen=${encodeURIComponent(parentWorkspaceId)}`}
            class="drawer-sheet-cancel-link"
          >
            Return to {parentWorkspaceId}
          </a>
        </div>
      </form>

      {siblingDrawers.length > 0 && (
        <div class="drawer-sibling-section">
          <div class="drawer-sibling-heading">Related Drawers for {parentWorkspaceId}</div>
          <div class="drawer-sibling-pills">
            {siblingDrawers.map((sib) => {
              const isCurrent = sib.code.toUpperCase() === normCode;
              return (
                <a
                  key={sib.code}
                  href={`/?app=${encodeURIComponent(appSuite)}&screen=${encodeURIComponent(parentWorkspaceId)}&drawer=${encodeURIComponent(sib.code)}&entityId=${encodeURIComponent(displayEntity)}`}
                  class={`drawer-sibling-pill ${isCurrent ? 'active' : ''}`}
                >
                  <span class="sib-code">{sib.code}</span>
                  <span class="sib-name">{sib.name}</span>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
