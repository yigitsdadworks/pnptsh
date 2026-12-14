import { z } from 'zod';

/**
 * Custom error thrown when a state machine transition violates lifecycle rules or guards.
 */
export class InvalidStateTransitionError extends Error {
  public readonly machine: string;
  public readonly fromState: string;
  public readonly toState: string;

  constructor(machine: string, fromState: string, toState: string, reason: string) {
    super(`[${machine}] Invalid state transition from "${fromState}" to "${toState}": ${reason}`);
    this.name = 'InvalidStateTransitionError';
    this.machine = machine;
    this.fromState = fromState;
    this.toState = toState;
    Object.setPrototypeOf(this, InvalidStateTransitionError.prototype);
  }
}

// =============================================================================
// 1. Physical Unit Front-Office Occupancy × Housekeeping Condition
// =============================================================================

export const FrontOfficeOccupancyStatusSchema = z.enum([
  'VACANT',
  'OCCUPIED',
  'DUE_OUT',
  'DAY_USE_OCCUPIED',
]);
export type FrontOfficeOccupancyStatus = z.infer<typeof FrontOfficeOccupancyStatusSchema>;

export const HousekeepingConditionStatusSchema = z.enum([
  'DIRTY',
  'CLEANING_IN_PROGRESS',
  'CLEAN',
  'INSPECTED',
  'OOO',
  'OOS',
]);
export type HousekeepingConditionStatus = z.infer<typeof HousekeepingConditionStatusSchema>;

export interface PhysicalUnitOccupancyContext {
  readonly hkConditionStatus: HousekeepingConditionStatus;
  readonly isQueueRoomHeld?: boolean;
}

const VALID_FO_OCCUPANCY_TRANSITIONS: Record<FrontOfficeOccupancyStatus, readonly FrontOfficeOccupancyStatus[]> = {
  VACANT: ['OCCUPIED', 'DAY_USE_OCCUPIED', 'DUE_OUT'],
  OCCUPIED: ['DUE_OUT', 'VACANT'],
  DUE_OUT: ['VACANT', 'OCCUPIED'],
  DAY_USE_OCCUPIED: ['VACANT', 'OCCUPIED'],
};

// =============================================================================
// 2. Reservation Lifecycle
// =============================================================================

export const ReservationLifecycleStatusSchema = z.enum([
  'INQUIRY',
  'TENTATIVE_OPTION',
  'CONFIRMED',
  'QUEUE_ROOM_HELD',
  'CHECKED_IN',
  'CHECKED_OUT',
  'CANCELLED',
  'NO_SHOW',
]);
export type ReservationLifecycleStatus = z.infer<typeof ReservationLifecycleStatusSchema>;

/**
 * Canonical pre-arrival reservation statuses (Wave-15 Sprint 05 N-P0-4).
 * Used uniformly across Night Audit pre-check due-ins, EOD No-Show sweeps,
 * and KVKK active-stay retention checks.
 */
export const ACTIVE_PRE_ARRIVAL_STATUSES = [
  'INQUIRY',
  'TENTATIVE_OPTION',
  'CONFIRMED',
  'RESERVED',
  'GUARANTEED',
  'OPTION',
  'ASSIGNED',
  'QUEUE_ROOM_HELD',
] as const;
export type ActivePreArrivalStatus = (typeof ACTIVE_PRE_ARRIVAL_STATUSES)[number];

/**
 * Canonical inventory-holding reservation statuses (Wave-15 Sprint 05 N-P0-4).
 * Used uniformly across physical unit overlap checks, category capacity /
 * overbooking ceilings, group/allotment utilization, and KVKK retention checks.
 */
export const INVENTORY_HOLDING_STATUSES = [
  'CONFIRMED',
  'RESERVED',
  'GUARANTEED',
  'OPTION',
  'ASSIGNED',
  'QUEUE_ROOM_HELD',
  'TENTATIVE_OPTION',
  'CHECKED_IN',
] as const;
export type InventoryHoldingStatus = (typeof INVENTORY_HOLDING_STATUSES)[number];

const VALID_RESERVATION_TRANSITIONS: Record<ReservationLifecycleStatus, readonly ReservationLifecycleStatus[]> = {
  INQUIRY: ['TENTATIVE_OPTION', 'CANCELLED'],
  TENTATIVE_OPTION: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['QUEUE_ROOM_HELD', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  QUEUE_ROOM_HELD: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
  NO_SHOW: [],
};

// =============================================================================
// 3. N-Window Folio Lifecycle
// =============================================================================

export const FolioLifecycleStatusSchema = z.enum([
  'OPEN',
  'LOCKED_FOR_SETTLEMENT',
  'SETTLED_CLOSED',
  'REOPENED_BY_FINANCE_MAKER_CHECKER',
  'ARCHIVED',
]);
export type FolioLifecycleStatus = z.infer<typeof FolioLifecycleStatusSchema>;

export interface FolioTransitionContext {
  readonly makerCheckerApproved?: boolean;
}

const VALID_FOLIO_TRANSITIONS: Record<FolioLifecycleStatus, readonly FolioLifecycleStatus[]> = {
  OPEN: ['LOCKED_FOR_SETTLEMENT'],
  LOCKED_FOR_SETTLEMENT: ['SETTLED_CLOSED', 'OPEN'],
  SETTLED_CLOSED: ['REOPENED_BY_FINANCE_MAKER_CHECKER', 'ARCHIVED'],
  REOPENED_BY_FINANCE_MAKER_CHECKER: ['OPEN', 'LOCKED_FOR_SETTLEMENT', 'SETTLED_CLOSED'],
  ARCHIVED: [],
};

// =============================================================================
// 4. Zero-Downtime Night Audit 13-Stage State Machine
// =============================================================================

export const NightAuditStageSchema = z.enum([
  'PREFLIGHT_CHECK',
  'SHIFT_CLOSURE_GATE',
  'POS_Z_BATCH_RECON',
  'ROOM_AND_PACKAGE_POSTING',
  'BREAKAGE_SWEEP',
  'KUR_FARKI_ACCRUAL',
  'TRIAL_BALANCE_PROOF',
  'BUSINESS_DATE_ROLLOVER',
  'KBS_NIGHT_RECON',
  'LOGO_OUTBOX_DISPATCH',
  'DOWNTIME_PACK_GENERATION',
  'MERKLE_ANCHOR_SEAL',
  'COMPLETED',
]);
export type NightAuditStage = z.infer<typeof NightAuditStageSchema>;

const NIGHT_AUDIT_ORDERED_STAGES: readonly NightAuditStage[] = [
  'PREFLIGHT_CHECK',
  'SHIFT_CLOSURE_GATE',
  'POS_Z_BATCH_RECON',
  'ROOM_AND_PACKAGE_POSTING',
  'BREAKAGE_SWEEP',
  'KUR_FARKI_ACCRUAL',
  'TRIAL_BALANCE_PROOF',
  'BUSINESS_DATE_ROLLOVER',
  'KBS_NIGHT_RECON',
  'LOGO_OUTBOX_DISPATCH',
  'DOWNTIME_PACK_GENERATION',
  'MERKLE_ANCHOR_SEAL',
  'COMPLETED',
];

// =============================================================================
// 5. Deeded Devremülk Contract & TKHK Art. 50 14-Day Cooling-Off State Machine
// =============================================================================

export const DevremulkContractStatusSchema = z.enum([
  'DRAFT_TOUR_TABLE',
  'SIGNED_14D_COOLING_OFF_LOCKED',
  'ACTIVE_UNLOCKED',
  'CAYMA_EXERCISED_WITHIN_14D',
  'CAYMA_AFTER_UNLOCK_POSTMARKED',
  'RESCINDED_REFUNDED',
  'DEEDED_COMPLETED',
]);
export type DevremulkContractStatus = z.infer<typeof DevremulkContractStatusSchema>;

export interface DevremulkContractContext {
  readonly coolingOffElapsedDays?: number;
  readonly isCoolingOffExpired?: boolean;
  readonly attemptedAction?: 'COLLECT_PAYMENT' | 'ISSUE_SENET' | 'NORMAL_OPERATION';
}

const VALID_DEVREMULK_TRANSITIONS: Record<DevremulkContractStatus, readonly DevremulkContractStatus[]> = {
  DRAFT_TOUR_TABLE: ['SIGNED_14D_COOLING_OFF_LOCKED'],
  SIGNED_14D_COOLING_OFF_LOCKED: ['ACTIVE_UNLOCKED', 'CAYMA_EXERCISED_WITHIN_14D'],
  ACTIVE_UNLOCKED: ['DEEDED_COMPLETED', 'CAYMA_AFTER_UNLOCK_POSTMARKED'],
  CAYMA_EXERCISED_WITHIN_14D: ['RESCINDED_REFUNDED'],
  CAYMA_AFTER_UNLOCK_POSTMARKED: ['RESCINDED_REFUNDED'],
  RESCINDED_REFUNDED: [],
  DEEDED_COMPLETED: [],
};

// =============================================================================
// 6. Nama Yazılı Senet Note Lifecycle (TKHK Art. 19 Acceleration Guard)
// =============================================================================

export const SenetNoteStatusSchema = z.enum([
  'STAGED_POST_14D',
  'ACTIVE_IN_VAULT',
  'BANK_COLLECTION_TAHSIL',
  'PAID_SETTLED',
  'OVERDUE_DEFAULT',
  'PROTESTED_NOTARY',
  'LEGAL_ICRA',
]);
export type SenetNoteStatus = z.infer<typeof SenetNoteStatusSchema>;

export interface SenetAccelerationContext {
  readonly isAcceleration?: boolean;
  readonly consecutiveOverdueNotes?: number;
  readonly overduePrincipalRatioPct?: number;
  readonly writtenWarningDays?: number;
}

const VALID_SENET_TRANSITIONS: Record<SenetNoteStatus, readonly SenetNoteStatus[]> = {
  STAGED_POST_14D: ['ACTIVE_IN_VAULT'],
  ACTIVE_IN_VAULT: ['BANK_COLLECTION_TAHSIL', 'PAID_SETTLED', 'OVERDUE_DEFAULT'],
  BANK_COLLECTION_TAHSIL: ['PAID_SETTLED', 'OVERDUE_DEFAULT'],
  PAID_SETTLED: [],
  OVERDUE_DEFAULT: ['PROTESTED_NOTARY', 'PAID_SETTLED', 'LEGAL_ICRA'],
  PROTESTED_NOTARY: ['LEGAL_ICRA', 'PAID_SETTLED'],
  LEGAL_ICRA: ['PAID_SETTLED'],
};

// =============================================================================
// 7. Course-Paced Kitchen KDS State Machine
// =============================================================================

export const KitchenKdsStatusSchema = z.enum([
  'HOLD_COURSE',
  'FIRED_TO_STATION',
  'PREP_IN_PROGRESS',
  'EXPO_READY',
  'TABLE_DELIVERED',
  'VOIDED',
]);
export type KitchenKdsStatus = z.infer<typeof KitchenKdsStatusSchema>;

const VALID_KITCHEN_KDS_TRANSITIONS: Record<KitchenKdsStatus, readonly KitchenKdsStatus[]> = {
  HOLD_COURSE: ['FIRED_TO_STATION', 'VOIDED'],
  FIRED_TO_STATION: ['PREP_IN_PROGRESS', 'VOIDED'],
  PREP_IN_PROGRESS: ['EXPO_READY', 'VOIDED'],
  EXPO_READY: ['TABLE_DELIVERED', 'VOIDED'],
  TABLE_DELIVERED: [],
  VOIDED: [],
};

// =============================================================================
// 8. 5D Thermal Spa & Aile Banyosu Turnaround State Machine
// =============================================================================

export const ThermalSpaTurnaroundStatusSchema = z.enum([
  'BOOKED_RESERVED',
  'GUEST_IN_SESSION',
  'SESSION_COMPLETED_DRAINING',
  'DISINFECTION_IN_PROGRESS',
  'GEOTHERMAL_REFILLING',
  'INSPECTED_READY',
]);
export type ThermalSpaTurnaroundStatus = z.infer<typeof ThermalSpaTurnaroundStatusSchema>;

const VALID_SPA_TURNAROUND_TRANSITIONS: Record<ThermalSpaTurnaroundStatus, readonly ThermalSpaTurnaroundStatus[]> = {
  BOOKED_RESERVED: ['GUEST_IN_SESSION'],
  GUEST_IN_SESSION: ['SESSION_COMPLETED_DRAINING'],
  SESSION_COMPLETED_DRAINING: ['DISINFECTION_IN_PROGRESS'],
  DISINFECTION_IN_PROGRESS: ['GEOTHERMAL_REFILLING'],
  GEOTHERMAL_REFILLING: ['INSPECTED_READY'],
  INSPECTED_READY: ['BOOKED_RESERVED', 'GUEST_IN_SESSION'],
};

// =============================================================================
// 9. Gender-Transition Turnstile State Machine
// =============================================================================

export const GenderTurnstileStatusSchema = z.enum([
  'MALE_HOURS_ACTIVE',
  'DRAIN_SWEEP_LOCKOUT',
  'STAFF_EMPTY_VERIFIED',
  'FEMALE_HOURS_ACTIVE',
  'FIRE_ALARM_FAIL_OPEN',
]);
export type GenderTurnstileStatus = z.infer<typeof GenderTurnstileStatusSchema>;

const VALID_GENDER_TURNSTILE_TRANSITIONS: Record<GenderTurnstileStatus, readonly GenderTurnstileStatus[]> = {
  MALE_HOURS_ACTIVE: ['DRAIN_SWEEP_LOCKOUT', 'FIRE_ALARM_FAIL_OPEN'],
  DRAIN_SWEEP_LOCKOUT: ['STAFF_EMPTY_VERIFIED', 'FIRE_ALARM_FAIL_OPEN'],
  STAFF_EMPTY_VERIFIED: ['FEMALE_HOURS_ACTIVE', 'MALE_HOURS_ACTIVE', 'FIRE_ALARM_FAIL_OPEN'],
  FEMALE_HOURS_ACTIVE: ['DRAIN_SWEEP_LOCKOUT', 'FIRE_ALARM_FAIL_OPEN'],
  FIRE_ALARM_FAIL_OPEN: ['DRAIN_SWEEP_LOCKOUT'],
};

// =============================================================================
// 10. Dual KBS (EGM / Jandarma) Outbox State Machine
// =============================================================================

export const KbsOutboxStatusSchema = z.enum([
  'STAGED_ON_CHECKIN',
  'TRANSMITTING_PRIMARY',
  'ACK_CONFIRMED',
  'RETRY_4G_FALLBACK',
  'DEAD_LETTER_P1_ALERT',
]);
export type KbsOutboxStatus = z.infer<typeof KbsOutboxStatusSchema>;

const VALID_KBS_OUTBOX_TRANSITIONS: Record<KbsOutboxStatus, readonly KbsOutboxStatus[]> = {
  STAGED_ON_CHECKIN: ['TRANSMITTING_PRIMARY'],
  TRANSMITTING_PRIMARY: ['ACK_CONFIRMED', 'RETRY_4G_FALLBACK'],
  RETRY_4G_FALLBACK: ['ACK_CONFIRMED', 'DEAD_LETTER_P1_ALERT'],
  ACK_CONFIRMED: [],
  DEAD_LETTER_P1_ALERT: ['TRANSMITTING_PRIMARY'],
};

// =============================================================================
// 11. Bidirectional Logo REST API Outbox State Machine
// =============================================================================

export const LogoOutboxStatusSchema = z.enum([
  'STAGED',
  'QUERY_BEFORE_RETRY_CHECK',
  'DISPATCHED',
  'ACK_LOGICALREF_LINKED',
  'CLOSED_PERIOD_REJECTED',
  'RETRY_BACKOFF',
]);
export type LogoOutboxStatus = z.infer<typeof LogoOutboxStatusSchema>;

const VALID_LOGO_OUTBOX_TRANSITIONS: Record<LogoOutboxStatus, readonly LogoOutboxStatus[]> = {
  STAGED: ['QUERY_BEFORE_RETRY_CHECK'],
  QUERY_BEFORE_RETRY_CHECK: ['DISPATCHED', 'ACK_LOGICALREF_LINKED'],
  DISPATCHED: ['ACK_LOGICALREF_LINKED', 'CLOSED_PERIOD_REJECTED', 'RETRY_BACKOFF'],
  RETRY_BACKOFF: ['QUERY_BEFORE_RETRY_CHECK'],
  ACK_LOGICALREF_LINKED: [],
  CLOSED_PERIOD_REJECTED: [],
};

// =============================================================================
// 12. Housekeeping Cleaning Task Corridor State Machine
// =============================================================================

export const HkTaskCorridorStatusSchema = z.enum([
  'QUEUED',
  'STRIP_DONE',
  'CLEAN_STARTED',
  'CLEAN_DONE',
  'INSPECTOR_REQUESTED',
  'INSPECTED_PASSED',
  'REJECTED_RECLEAN',
]);
export type HkTaskCorridorStatus = z.infer<typeof HkTaskCorridorStatusSchema>;

const VALID_HK_TASK_TRANSITIONS: Record<HkTaskCorridorStatus, readonly HkTaskCorridorStatus[]> = {
  QUEUED: ['STRIP_DONE', 'CLEAN_STARTED'],
  STRIP_DONE: ['CLEAN_STARTED'],
  CLEAN_STARTED: ['CLEAN_DONE'],
  CLEAN_DONE: ['INSPECTOR_REQUESTED'],
  INSPECTOR_REQUESTED: ['INSPECTED_PASSED', 'REJECTED_RECLEAN'],
  REJECTED_RECLEAN: ['CLEAN_STARTED'],
  INSPECTED_PASSED: [],
};

// =============================================================================
// 13. Bell Desk Luggage Custody State Machine
// =============================================================================

export const BellLuggageStatusSchema = z.enum([
  'TAGGED_AT_CURB',
  'STORAGE_HELD',
  'DISPATCHED_BELLBOY',
  'IN_TRANSIT',
  'DELIVERED_TO_ROOM',
]);
export type BellLuggageStatus = z.infer<typeof BellLuggageStatusSchema>;

const VALID_BELL_LUGGAGE_TRANSITIONS: Record<BellLuggageStatus, readonly BellLuggageStatus[]> = {
  TAGGED_AT_CURB: ['STORAGE_HELD', 'DISPATCHED_BELLBOY'],
  STORAGE_HELD: ['DISPATCHED_BELLBOY'],
  DISPATCHED_BELLBOY: ['IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED_TO_ROOM', 'STORAGE_HELD'],
  DELIVERED_TO_ROOM: [],
};

// =============================================================================
// 14. CMMS Work Order & Lock-Off OOO Interlock State Machine
// =============================================================================

export const CmmsWorkOrderStatusSchema = z.enum([
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'PARTS_HOLD',
  'COMPLETED_PENDING_HK_RECLEAN',
  'VERIFIED_CLOSED',
]);
export type CmmsWorkOrderStatus = z.infer<typeof CmmsWorkOrderStatusSchema>;

const VALID_CMMS_TRANSITIONS: Record<CmmsWorkOrderStatus, readonly CmmsWorkOrderStatus[]> = {
  OPEN: ['ASSIGNED'],
  ASSIGNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['PARTS_HOLD', 'COMPLETED_PENDING_HK_RECLEAN'],
  PARTS_HOLD: ['IN_PROGRESS'],
  COMPLETED_PENDING_HK_RECLEAN: ['VERIFIED_CLOSED', 'IN_PROGRESS'],
  VERIFIED_CLOSED: [],
};

// =============================================================================
// 15. Blind Receiving & 3-Way Match State Machine
// =============================================================================

export const BlindReceivingStatusSchema = z.enum([
  'ASN_EXPECTED',
  'BLIND_WEIGHED_AT_DOCK',
  'QUALITY_HACCP_PASSED',
  'THREE_WAY_MATCHED',
  'POSTED_TO_WMS_AND_LOGO',
  'VARIANCE_QUARANTINED',
]);
export type BlindReceivingStatus = z.infer<typeof BlindReceivingStatusSchema>;

const VALID_BLIND_RECEIVING_TRANSITIONS: Record<BlindReceivingStatus, readonly BlindReceivingStatus[]> = {
  ASN_EXPECTED: ['BLIND_WEIGHED_AT_DOCK'],
  BLIND_WEIGHED_AT_DOCK: ['QUALITY_HACCP_PASSED', 'VARIANCE_QUARANTINED'],
  QUALITY_HACCP_PASSED: ['THREE_WAY_MATCHED', 'VARIANCE_QUARANTINED'],
  THREE_WAY_MATCHED: ['POSTED_TO_WMS_AND_LOGO'],
  VARIANCE_QUARANTINED: ['QUALITY_HACCP_PASSED', 'THREE_WAY_MATCHED'],
  POSTED_TO_WMS_AND_LOGO: [],
};

// =============================================================================
// 16. KDVK Art. 13/l International Health Tourism Dossier State Machine
// =============================================================================

export const HealthTourismDossierStatusSchema = z.enum([
  'DOSSIER_OPEN',
  'COLLECTING_8_MANDATORY_DOCS',
  'VERIFIED_EXEMPT_CODE_325',
  'DISQUALIFIED_RETROACTIVE_20PCT_KDV',
]);
export type HealthTourismDossierStatus = z.infer<typeof HealthTourismDossierStatusSchema>;

export interface HealthTourismDossierContext {
  readonly mandatoryDocsCount?: number;
  readonly hasAll8MandatoryDocs?: boolean;
}

const VALID_HEALTH_TOUSISM_TRANSITIONS: Record<HealthTourismDossierStatus, readonly HealthTourismDossierStatus[]> = {
  DOSSIER_OPEN: ['COLLECTING_8_MANDATORY_DOCS'],
  COLLECTING_8_MANDATORY_DOCS: ['VERIFIED_EXEMPT_CODE_325', 'DISQUALIFIED_RETROACTIVE_20PCT_KDV'],
  VERIFIED_EXEMPT_CODE_325: [],
  DISQUALIFIED_RETROACTIVE_20PCT_KDV: [],
};

// =============================================================================
// 17. Step 7 ai_action_proposal State Machine
// =============================================================================

export const AiActionProposalStatusSchema = z.enum([
  'PENDING_HUMAN_APPROVAL',
  'ROUTED_TO_MAKER_CHECKER',
  'APPROVED_AND_EXECUTED',
  'REJECTED_BY_USER',
  'ABORTED_STALE_PRECONDITION',
  'EXPIRED_UNACTED',
]);
export type AiActionProposalStatus = z.infer<typeof AiActionProposalStatusSchema>;

const VALID_AI_ACTION_TRANSITIONS: Record<AiActionProposalStatus, readonly AiActionProposalStatus[]> = {
  PENDING_HUMAN_APPROVAL: [
    'ROUTED_TO_MAKER_CHECKER',
    'APPROVED_AND_EXECUTED',
    'REJECTED_BY_USER',
    'ABORTED_STALE_PRECONDITION',
    'EXPIRED_UNACTED',
  ],
  ROUTED_TO_MAKER_CHECKER: [
    'APPROVED_AND_EXECUTED',
    'REJECTED_BY_USER',
    'ABORTED_STALE_PRECONDITION',
    'EXPIRED_UNACTED',
  ],
  APPROVED_AND_EXECUTED: [],
  REJECTED_BY_USER: [],
  ABORTED_STALE_PRECONDITION: [],
  EXPIRED_UNACTED: [],
};

// =============================================================================
// 18. Step 7 structural_export_audit_log State Machine
// =============================================================================

export const StructuralExportAuditStatusSchema = z.enum([
  'STAGED_FOR_INSPECTION',
  'APPROVED_TRANSMITTED',
  'ABORTED',
]);
export type StructuralExportAuditStatus = z.infer<typeof StructuralExportAuditStatusSchema>;

export interface StructuralExportAuditContext {
  readonly hasUnregisteredFields?: boolean;
  readonly prohibitedTokenCount?: number;
  readonly inspectedByUserId?: string | null;
}

const VALID_STRUCTURAL_EXPORT_TRANSITIONS: Record<StructuralExportAuditStatus, readonly StructuralExportAuditStatus[]> = {
  STAGED_FOR_INSPECTION: ['APPROVED_TRANSMITTED', 'ABORTED'],
  APPROVED_TRANSMITTED: [],
  ABORTED: [],
};

// =============================================================================
// Master Canonical StateMachineId Type
// =============================================================================

export type StateMachineId =
  | 'physical_unit_occupancy'
  | 'reservation_lifecycle'
  | 'folio_lifecycle'
  | 'night_audit_13_stage'
  | 'devremulk_contract_cooling_off'
  | 'senet_note_lifecycle'
  | 'kitchen_kds'
  | 'thermal_spa_turnaround'
  | 'gender_turnstile'
  | 'kbs_outbox'
  | 'logo_outbox'
  | 'hk_task_corridor'
  | 'bell_luggage_custody'
  | 'cmms_work_order'
  | 'blind_receiving_3way_match'
  | 'health_tourism_dossier'
  | 'ai_action_proposal'
  | 'structural_export_audit_log';

export const STATE_MACHINE_IDS: readonly StateMachineId[] = [
  'physical_unit_occupancy',
  'reservation_lifecycle',
  'folio_lifecycle',
  'night_audit_13_stage',
  'devremulk_contract_cooling_off',
  'senet_note_lifecycle',
  'kitchen_kds',
  'thermal_spa_turnaround',
  'gender_turnstile',
  'kbs_outbox',
  'logo_outbox',
  'hk_task_corridor',
  'bell_luggage_custody',
  'cmms_work_order',
  'blind_receiving_3way_match',
  'health_tourism_dossier',
  'ai_action_proposal',
  'structural_export_audit_log',
] as const;

/**
 * Deterministic transition validator function for all 18 Hospitality State Machines.
 * Enforces valid transition paths and domain guards (such as checking into a clean room,
 * zero-collection during 14-day cooling off, TKHK Art. 19 acceleration thresholds, etc.).
 */
export function assertValidTransition(
  machine: StateMachineId,
  fromState: string,
  toState: string,
  context?: unknown,
): void {
  switch (machine) {
    case 'physical_unit_occupancy': {
      const fromParsed = FrontOfficeOccupancyStatusSchema.safeParse(fromState);
      const toParsed = FrontOfficeOccupancyStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Invalid state values: from="${fromState}", to="${toState}"`,
        );
      }
      const allowed = VALID_FO_OCCUPANCY_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Transition from "${fromState}" to "${toState}" is not permitted`,
        );
      }
      // Hard guard: Check-in to OCCUPIED requires INSPECTED hk_condition_status (unless explicit Queue-Room)
      if (toParsed.data === 'OCCUPIED' || toParsed.data === 'DAY_USE_OCCUPIED') {
        const ctx = context as PhysicalUnitOccupancyContext | undefined;
        if (!ctx) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            'Missing PhysicalUnitOccupancyContext for check-in transition',
          );
        }
        if (ctx.hkConditionStatus !== 'INSPECTED' && !ctx.isQueueRoomHeld) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `Cannot check in guest into unit with housekeeping condition "${ctx.hkConditionStatus}". Room must be "INSPECTED" or flagged as Queue-Room held.`,
          );
        }
      }
      break;
    }

    case 'reservation_lifecycle': {
      const fromParsed = ReservationLifecycleStatusSchema.safeParse(fromState);
      const toParsed = ReservationLifecycleStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Invalid state values for reservation lifecycle`,
        );
      }
      const allowed = VALID_RESERVATION_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition reservation from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'folio_lifecycle': {
      const fromParsed = FolioLifecycleStatusSchema.safeParse(fromState);
      const toParsed = FolioLifecycleStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid folio lifecycle state values`);
      }
      const allowed = VALID_FOLIO_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition folio from "${fromState}" to "${toState}"`,
        );
      }
      if (toParsed.data === 'REOPENED_BY_FINANCE_MAKER_CHECKER') {
        const ctx = context as FolioTransitionContext | undefined;
        if (!ctx?.makerCheckerApproved) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            'Reopening a settled closed folio requires explicit Finance Maker-Checker 2FA approval',
          );
        }
      }
      break;
    }

    case 'night_audit_13_stage': {
      const fromIdx = NIGHT_AUDIT_ORDERED_STAGES.indexOf(fromState as NightAuditStage);
      const toIdx = NIGHT_AUDIT_ORDERED_STAGES.indexOf(toState as NightAuditStage);
      if (fromIdx === -1 || toIdx === -1) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Night Audit stage values`);
      }
      if (toIdx !== fromIdx + 1) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Night Audit stages must execute sequentially. Expected step ${fromIdx + 2} (${NIGHT_AUDIT_ORDERED_STAGES[fromIdx + 1]}), received step ${toIdx + 1} (${toState})`,
        );
      }
      break;
    }

    case 'devremulk_contract_cooling_off': {
      const fromParsed = DevremulkContractStatusSchema.safeParse(fromState);
      const toParsed = DevremulkContractStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Devremülk contract state values`);
      }
      const ctx = context as DevremulkContractContext | undefined;

      // Hard guard: zero collection and zero Senet issuance during SIGNED_14D_COOLING_OFF_LOCKED
      if (fromParsed.data === 'SIGNED_14D_COOLING_OFF_LOCKED') {
        if (ctx?.attemptedAction === 'COLLECT_PAYMENT' || ctx?.attemptedAction === 'ISSUE_SENET') {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `TKHK Art. 50 Violation: Zero collection and zero Senet note issuance are permitted during the 14-day statutory cooling-off lock`,
          );
        }
      }

      const allowed = VALID_DEVREMULK_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Devremülk contract from "${fromState}" to "${toState}"`,
        );
      }

      if (fromParsed.data === 'SIGNED_14D_COOLING_OFF_LOCKED' && toParsed.data === 'ACTIVE_UNLOCKED') {
        const days = ctx?.coolingOffElapsedDays ?? 0;
        const expired = ctx?.isCoolingOffExpired ?? false;
        if (days < 14 && !expired) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `Cannot unlock contract before 14-day cooling-off period has fully elapsed (elapsed: ${days} days)`,
          );
        }
      }
      break;
    }

    case 'senet_note_lifecycle': {
      const fromParsed = SenetNoteStatusSchema.safeParse(fromState);
      const toParsed = SenetNoteStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Senet note state values`);
      }
      const allowed = VALID_SENET_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Senet note from "${fromState}" to "${toState}"`,
        );
      }

      const ctx = context as SenetAccelerationContext | undefined;
      // TKHK Art. 19 Acceleration Guard
      if (ctx?.isAcceleration) {
        const consecutive = ctx.consecutiveOverdueNotes ?? 0;
        const ratio = ctx.overduePrincipalRatioPct ?? 0;
        const warningDays = ctx.writtenWarningDays ?? 0;

        if (consecutive < 2) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `TKHK Art. 19 Acceleration Guard: Requires at least 2 consecutive overdue promissory notes (current: ${consecutive})`,
          );
        }
        if (ratio < 10) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `TKHK Art. 19 Acceleration Guard: Overdue amount must equal at least 10% of total principal (current: ${ratio}%)`,
          );
        }
        if (warningDays < 30) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `TKHK Art. 19 Acceleration Guard: Requires at least 30-day written notary warning prior to maturity acceleration (current: ${warningDays} days)`,
          );
        }
      }
      break;
    }

    case 'kitchen_kds': {
      const fromParsed = KitchenKdsStatusSchema.safeParse(fromState);
      const toParsed = KitchenKdsStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Kitchen KDS state values`);
      }
      const allowed = VALID_KITCHEN_KDS_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Kitchen ticket from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'thermal_spa_turnaround': {
      const fromParsed = ThermalSpaTurnaroundStatusSchema.safeParse(fromState);
      const toParsed = ThermalSpaTurnaroundStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Spa turnaround state values`);
      }
      const allowed = VALID_SPA_TURNAROUND_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Spa / Aile Banyosu turnaround from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'gender_turnstile': {
      const fromParsed = GenderTurnstileStatusSchema.safeParse(fromState);
      const toParsed = GenderTurnstileStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid gender turnstile state values`);
      }
      const allowed = VALID_GENDER_TURNSTILE_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition gender turnstile from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'kbs_outbox': {
      const fromParsed = KbsOutboxStatusSchema.safeParse(fromState);
      const toParsed = KbsOutboxStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid KBS outbox state values`);
      }
      const allowed = VALID_KBS_OUTBOX_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition KBS outbox from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'logo_outbox': {
      const fromParsed = LogoOutboxStatusSchema.safeParse(fromState);
      const toParsed = LogoOutboxStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Logo outbox state values`);
      }
      const allowed = VALID_LOGO_OUTBOX_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Logo outbox from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'hk_task_corridor': {
      const fromParsed = HkTaskCorridorStatusSchema.safeParse(fromState);
      const toParsed = HkTaskCorridorStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Housekeeping task state values`);
      }
      const allowed = VALID_HK_TASK_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Housekeeping task from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'bell_luggage_custody': {
      const fromParsed = BellLuggageStatusSchema.safeParse(fromState);
      const toParsed = BellLuggageStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Bell luggage state values`);
      }
      const allowed = VALID_BELL_LUGGAGE_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Bell luggage from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'cmms_work_order': {
      const fromParsed = CmmsWorkOrderStatusSchema.safeParse(fromState);
      const toParsed = CmmsWorkOrderStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid CMMS work order state values`);
      }
      const allowed = VALID_CMMS_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition CMMS work order from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'blind_receiving_3way_match': {
      const fromParsed = BlindReceivingStatusSchema.safeParse(fromState);
      const toParsed = BlindReceivingStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Blind Receiving state values`);
      }
      const allowed = VALID_BLIND_RECEIVING_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Blind Receiving voucher from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'health_tourism_dossier': {
      const fromParsed = HealthTourismDossierStatusSchema.safeParse(fromState);
      const toParsed = HealthTourismDossierStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid Health Tourism dossier state values`);
      }
      const allowed = VALID_HEALTH_TOUSISM_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition Health Tourism dossier from "${fromState}" to "${toState}"`,
        );
      }
      if (toParsed.data === 'VERIFIED_EXEMPT_CODE_325') {
        const ctx = context as HealthTourismDossierContext | undefined;
        const count = ctx?.mandatoryDocsCount ?? 0;
        const all8 = ctx?.hasAll8MandatoryDocs ?? false;
        if (count < 8 && !all8) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `KDVK Art. 13/l Code 325 VAT exemption requires all 8 mandatory statutory documents (current: ${count}/8)`,
          );
        }
      }
      break;
    }

    case 'ai_action_proposal': {
      const fromParsed = AiActionProposalStatusSchema.safeParse(fromState);
      const toParsed = AiActionProposalStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid AI action proposal state values`);
      }
      const allowed = VALID_AI_ACTION_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition AI proposal from "${fromState}" to "${toState}"`,
        );
      }
      break;
    }

    case 'structural_export_audit_log': {
      const fromParsed = StructuralExportAuditStatusSchema.safeParse(fromState);
      const toParsed = StructuralExportAuditStatusSchema.safeParse(toState);
      if (!fromParsed.success || !toParsed.success) {
        throw new InvalidStateTransitionError(machine, fromState, toState, `Invalid structural export audit state values`);
      }
      const allowed = VALID_STRUCTURAL_EXPORT_TRANSITIONS[fromParsed.data];
      if (!allowed.includes(toParsed.data)) {
        throw new InvalidStateTransitionError(
          machine,
          fromState,
          toState,
          `Cannot transition structural export log from "${fromState}" to "${toState}"`,
        );
      }
      if (toParsed.data === 'APPROVED_TRANSMITTED') {
        const ctx = context as StructuralExportAuditContext | undefined;
        if (!ctx) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            'Missing inspection context for structural export transmission',
          );
        }
        if (ctx.hasUnregisteredFields || (ctx.prohibitedTokenCount ?? 0) > 0) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `Export envelope contains prohibited tokens or unregistered fields; must be ABORTED, not approved`,
          );
        }
        if (!ctx.inspectedByUserId) {
          throw new InvalidStateTransitionError(
            machine,
            fromState,
            toState,
            `Export envelope cannot be approved without daytime compliance inspector signature`,
          );
        }
      }
      break;
    }

    default: {
      const _exhaustiveCheck: never = machine;
      throw new Error(`Unknown state machine: ${_exhaustiveCheck}`);
    }
  }
}
