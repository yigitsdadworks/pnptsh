/**
 * @panoptesh/ui — Workstation Session, Keyboard Chord Dispatcher & 192-Screen RPC Action Bridge
 *
 * Implements Wave 18A high-density operational surfaces:
 * 1. TerminalBadgeSessionManager: <200ms workstation badge / PIN session switching with mTLS station binding & SGK pre-shift gate.
 * 2. HospitalityKeyboardChordDispatcher: F1–F12 + Alt chords with can() RBAC enforcement.
 * 3. ScreenRpcActionBridge: 100% (192/192) canonical screen-to-router action bindings across all 20 departments to the 31 edge RPC routers.
 * 4. TerminalBadgeAndChordBar: Workstation mTLS badge bar, active operator role chip, fast switch trigger, and chord strip.
 */

import { h, Fragment, type VNode, type FC } from './jsx-runtime.js';
import { SCREEN_CATALOGUE, type ScreenDefinition } from '@panoptesh/contracts';
import { can, type ActorContext } from '@panoptesh/kernel';

// Ensure JSX Fragment and types are actively utilized
void Fragment;
export type TerminalBadgeNode = VNode;
export type { ScreenDefinition };

// ============================================================================
// 1. TerminalBadgeSessionManager (Step 4C < 200 ms Workstation Badge / PIN Switching)
// ============================================================================

export class SgkPreShiftGateBlockedError extends Error {
  readonly actorId: string;
  readonly roleCode: string;
  readonly stationId: string;

  constructor(actorId: string, roleCode: string, stationId: string, message?: string) {
    super(
      message ??
        `SGK Pre-Shift Gate Blocked: Staff member ${actorId} (${roleCode}) has not cleared active SGK İşe Giriş verification for station ${stationId}.`,
    );
    this.name = 'SgkPreShiftGateBlockedError';
    this.actorId = actorId;
    this.roleCode = roleCode;
    this.stationId = stationId;
  }
}

export interface WorkstationMtlsBinding {
  readonly stationId: string;
  readonly mtlsCertFingerprint: string;
  readonly vlanId?: string | undefined;
  readonly terminalType?: ('FRONT_DESK' | 'POS_OUTLET' | 'SPA_RECEPTION' | 'GATE_SECURITY' | 'SHARED_TERMINAL') | undefined;
}

export interface RegisteredStaffBadge {
  readonly badgeUid: string;
  readonly pinHashOrCode: string;
  readonly actor: ActorContext;
  readonly staffName?: string | undefined;
  readonly assignedDepts?: readonly number[] | undefined;
}

export type BadgeSwitchReason =
  | 'SUCCESS'
  | 'SGK_NOT_VERIFIED'
  | 'BADGE_NOT_FOUND'
  | 'ACTOR_INACTIVE'
  | 'PIN_MISMATCH'
  | 'STATION_MTLS_INVALID';

export interface BadgeSwitchAuditEntry {
  readonly previousActorId: string | null;
  readonly newActorId: string;
  readonly stationId: string;
  readonly elapsedMs: number;
  readonly timestampIso: string;
  readonly badgeUid: string;
  readonly reason: BadgeSwitchReason;
  readonly preservedDraftKeyCount: number;
}

export interface SwitchBadgeInput {
  readonly badgeUid: string;
  readonly pinCode?: string | undefined;
  readonly preserveDraftState?: Record<string, unknown> | undefined;
  readonly throwOnBlocked?: boolean | undefined;
}

export interface SwitchBadgeResult {
  readonly switched: boolean;
  readonly reason: BadgeSwitchReason;
  readonly activeActor?: ActorContext | undefined;
  readonly previousActor?: ActorContext | null | undefined;
  readonly elapsedMs: number;
  readonly preservedDraftState?: Record<string, unknown> | undefined;
  readonly auditEntry: BadgeSwitchAuditEntry;
}

export class TerminalBadgeSessionManager {
  private readonly stationBinding: WorkstationMtlsBinding;
  private readonly badgeRegistry = new Map<string, RegisteredStaffBadge>();
  private activeActor: ActorContext | null = null;
  private draftStateSnapshot: Record<string, unknown> = {};
  private readonly auditLog: BadgeSwitchAuditEntry[] = [];

  constructor(
    stationBinding: WorkstationMtlsBinding,
    initialActor?: ActorContext | null,
    initialBadges?: readonly RegisteredStaffBadge[],
  ) {
    this.stationBinding = stationBinding;
    this.activeActor = initialActor ?? null;
    if (initialBadges) {
      for (const badge of initialBadges) {
        this.registerBadge(badge);
      }
    }
  }

  getStationBinding(): Readonly<WorkstationMtlsBinding> {
    return this.stationBinding;
  }

  getActiveActor(): ActorContext | null {
    return this.activeActor;
  }

  getDraftStateSnapshot(): Readonly<Record<string, unknown>> {
    return this.draftStateSnapshot;
  }

  getAuditLog(): readonly BadgeSwitchAuditEntry[] {
    return [...this.auditLog];
  }

  registerBadge(registration: RegisteredStaffBadge): void {
    this.badgeRegistry.set(registration.badgeUid, registration);
  }

  verifyStationMtls(certFingerprint: string): boolean {
    return (
      Boolean(this.stationBinding.mtlsCertFingerprint) &&
      this.stationBinding.mtlsCertFingerprint.toLowerCase() === certFingerprint.toLowerCase()
    );
  }

  /**
   * Fast in-memory operator badge/PIN session swap (< 200 ms).
   * Enforces station mTLS binding, badge existence, active status, and SGK pre-shift gate.
   */
  switchBadgeFast(input: SwitchBadgeInput, stationCertFingerprint?: string): SwitchBadgeResult {
    const startTime = performance.now();
    const previousActor = this.activeActor;
    const previousActorId = previousActor ? previousActor.id : null;

    // 1. Station mTLS binding check
    if (stationCertFingerprint && !this.verifyStationMtls(stationCertFingerprint)) {
      const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;
      const auditEntry: BadgeSwitchAuditEntry = {
        previousActorId,
        newActorId: 'UNKNOWN',
        stationId: this.stationBinding.stationId,
        elapsedMs,
        timestampIso: new Date().toISOString(),
        badgeUid: input.badgeUid,
        reason: 'STATION_MTLS_INVALID',
        preservedDraftKeyCount: 0,
      };
      this.auditLog.push(auditEntry);
      return {
        switched: false,
        reason: 'STATION_MTLS_INVALID',
        elapsedMs,
        auditEntry,
      };
    }

    // 2. Badge existence check
    const registered = this.badgeRegistry.get(input.badgeUid);
    if (!registered) {
      const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;
      const auditEntry: BadgeSwitchAuditEntry = {
        previousActorId,
        newActorId: 'UNKNOWN',
        stationId: this.stationBinding.stationId,
        elapsedMs,
        timestampIso: new Date().toISOString(),
        badgeUid: input.badgeUid,
        reason: 'BADGE_NOT_FOUND',
        preservedDraftKeyCount: 0,
      };
      this.auditLog.push(auditEntry);
      return {
        switched: false,
        reason: 'BADGE_NOT_FOUND',
        elapsedMs,
        auditEntry,
      };
    }

    // 3. Optional PIN verification
    if (registered.pinHashOrCode && input.pinCode !== undefined && input.pinCode !== registered.pinHashOrCode) {
      const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;
      const auditEntry: BadgeSwitchAuditEntry = {
        previousActorId,
        newActorId: registered.actor.id,
        stationId: this.stationBinding.stationId,
        elapsedMs,
        timestampIso: new Date().toISOString(),
        badgeUid: input.badgeUid,
        reason: 'PIN_MISMATCH',
        preservedDraftKeyCount: 0,
      };
      this.auditLog.push(auditEntry);
      return {
        switched: false,
        reason: 'PIN_MISMATCH',
        elapsedMs,
        auditEntry,
      };
    }

    // 4. Staff active status check
    if (!registered.actor.isActive) {
      const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;
      const auditEntry: BadgeSwitchAuditEntry = {
        previousActorId,
        newActorId: registered.actor.id,
        stationId: this.stationBinding.stationId,
        elapsedMs,
        timestampIso: new Date().toISOString(),
        badgeUid: input.badgeUid,
        reason: 'ACTOR_INACTIVE',
        preservedDraftKeyCount: 0,
      };
      this.auditLog.push(auditEntry);
      return {
        switched: false,
        reason: 'ACTOR_INACTIVE',
        elapsedMs,
        auditEntry,
      };
    }

    // 5. SGK Pre-Shift Verification Gate
    if (!registered.actor.sgkVerified) {
      const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;
      const auditEntry: BadgeSwitchAuditEntry = {
        previousActorId,
        newActorId: registered.actor.id,
        stationId: this.stationBinding.stationId,
        elapsedMs,
        timestampIso: new Date().toISOString(),
        badgeUid: input.badgeUid,
        reason: 'SGK_NOT_VERIFIED',
        preservedDraftKeyCount: 0,
      };
      this.auditLog.push(auditEntry);

      if (input.throwOnBlocked) {
        throw new SgkPreShiftGateBlockedError(
          registered.actor.id,
          registered.actor.roleCode,
          this.stationBinding.stationId,
        );
      }

      return {
        switched: false,
        reason: 'SGK_NOT_VERIFIED',
        elapsedMs,
        auditEntry,
      };
    }

    // 6. Preserve draft form state across operator switch
    if (input.preserveDraftState) {
      this.draftStateSnapshot = { ...this.draftStateSnapshot, ...input.preserveDraftState };
    }
    const preservedDraftKeyCount = Object.keys(this.draftStateSnapshot).length;

    // 7. Instant in-memory actor swap
    this.activeActor = registered.actor;
    const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;

    const auditEntry: BadgeSwitchAuditEntry = {
      previousActorId,
      newActorId: registered.actor.id,
      stationId: this.stationBinding.stationId,
      elapsedMs,
      timestampIso: new Date().toISOString(),
      badgeUid: input.badgeUid,
      reason: 'SUCCESS',
      preservedDraftKeyCount,
    };
    this.auditLog.push(auditEntry);

    return {
      switched: true,
      reason: 'SUCCESS',
      activeActor: this.activeActor,
      previousActor,
      elapsedMs,
      preservedDraftState: { ...this.draftStateSnapshot },
      auditEntry,
    };
  }
}

// ============================================================================
// 2. HospitalityKeyboardChordDispatcher (Step 6 F1–F12 + Alt Chords)
// ============================================================================

export type HospitalityChordActionType =
  | 'NAVIGATE_SCREEN'
  | 'OPEN_OMNIBOX'
  | 'BADGE_SWITCH'
  | 'TOGGLE_FULLSCREEN';

export interface HospitalityChordDefinition {
  readonly chordKey: string;
  readonly label: string;
  readonly description: string;
  readonly actionType: HospitalityChordActionType;
  readonly targetScreenCode?: string | undefined;
  readonly requiredPermissionKey?: string | undefined;
  readonly category: 'FRONT_OFFICE' | 'OPS' | 'SPA' | 'SYSTEM' | 'POS' | 'AUDIT';
}

export interface ChordDispatchResult {
  readonly handled: boolean;
  readonly chordKey: string;
  readonly actionType: HospitalityChordActionType;
  readonly targetScreenCode?: string | undefined;
  readonly deniedReason?: string | undefined;
}

export const CANONICAL_HOSPITALITY_CHORDS: readonly HospitalityChordDefinition[] = [
  {
    chordKey: 'F1',
    label: 'Tape Chart',
    description: 'Jump to PMS-01 Interactive Tape Chart & Lock-Off Rack',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-01',
    requiredPermissionKey: 'FO_ARRIVAL_READ',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F2',
    label: 'Res Studio',
    description: 'Jump to PMS-02 Fit/Group Reservation Studio',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-02',
    requiredPermissionKey: 'FO_RESERVATION_READ',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F3',
    label: 'Guest Profile',
    description: 'Jump to PMS-09 Golden Guest Profile & KVKK Search',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-09',
    requiredPermissionKey: 'GX_SLA_READ',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F4',
    label: 'Express Check-In',
    description: 'Jump to PMS-03 Express Check-In & Passport/MRZ Desk',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-03',
    requiredPermissionKey: 'FO_CHECKIN_EXECUTE',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F5',
    label: 'Folio Studio',
    description: 'Jump to PMS-05 8-Window Multi-VKN Folio Studio',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-05',
    requiredPermissionKey: 'FO_FOLIO_POST',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F6',
    label: 'Cashier Shift',
    description: 'Jump to PMS-06 Cashier Shift & Split-Tender Settlement',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-06',
    requiredPermissionKey: 'FO_FOLIO_ANOMALY',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'F7',
    label: 'HK Dispatch Board',
    description: 'Jump to OPS-01 Housekeeping Effort-Credit Dispatch Board',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'OPS-01',
    requiredPermissionKey: 'HK_TURNOVER_READ',
    category: 'OPS',
  },
  {
    chordKey: 'F8',
    label: '5D Spa Grid',
    description: 'Jump to SPA-01 5D Thermal Spa & Balneotherapy Grid',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'SPA-01',
    requiredPermissionKey: 'SPA_BOOKING_CREATE',
    category: 'SPA',
  },
  {
    chordKey: 'F9',
    label: 'Night Audit',
    description: 'Jump to PMS-10 13-Stage Zero-Downtime Night Audit',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-10',
    requiredPermissionKey: 'FIN_AUDIT_VERIFY',
    category: 'AUDIT',
  },
  {
    chordKey: 'F10',
    label: 'Omnibox Jumper',
    description: 'Open Cmd/Ctrl+K Omnibox Command Jumper across 192 screens & 32 reports',
    actionType: 'OPEN_OMNIBOX',
    category: 'SYSTEM',
  },
  {
    chordKey: 'F11',
    label: 'Toggle Fullscreen KDS/POS',
    description: 'Toggle Fullscreen KDS / Touch POS Mode (FNB-01 / FNB-02)',
    actionType: 'TOGGLE_FULLSCREEN',
    targetScreenCode: 'FNB-01',
    requiredPermissionKey: 'FB_KDS_READ',
    category: 'POS',
  },
  {
    chordKey: 'F12',
    label: 'Fast Badge Switch',
    description: 'Trigger <200ms Terminal Badge / PIN Fast Session Switcher',
    actionType: 'BADGE_SWITCH',
    category: 'SYSTEM',
  },
  {
    chordKey: 'ALT+S',
    label: 'Fast Badge Switch',
    description: 'Trigger <200ms Terminal Badge / PIN Fast Session Switcher',
    actionType: 'BADGE_SWITCH',
    category: 'SYSTEM',
  },
  {
    chordKey: 'ALT+N',
    label: 'New Walk-In Res',
    description: 'Quick Walk-In / New Reservation (PMS-02-WLK)',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-02-WLK',
    requiredPermissionKey: 'FO_RESERVATION_READ',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'ALT+C',
    label: 'Express Checkout',
    description: 'Quick Express Checkout & Key Drop (PMS-03-OUT)',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-03-OUT',
    requiredPermissionKey: 'FO_CHECKIN_EXECUTE',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'ALT+F',
    label: 'Folio Transfer / Split',
    description: 'Folio Charge Transfer & Sub-Window Split (PMS-05-SPL)',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-05-SPL',
    requiredPermissionKey: 'FO_FOLIO_POST',
    category: 'FRONT_OFFICE',
  },
  {
    chordKey: 'ALT+P',
    label: 'POS Wristband Tap',
    description: 'POS Quick NFC Wristband Tap Order (FNB-01)',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'FNB-01',
    requiredPermissionKey: 'FNB_ORDER_BILL',
    category: 'POS',
  },
  {
    chordKey: 'ALT+K',
    label: 'Encode Kale Kilit Key',
    description: 'Encode Kale Kilit RFID Door Key (PMS-04)',
    actionType: 'NAVIGATE_SCREEN',
    targetScreenCode: 'PMS-04',
    requiredPermissionKey: 'FO_KEYCARD_ISSUE',
    category: 'FRONT_OFFICE',
  },
];

export class HospitalityKeyboardChordDispatcher {
  private readonly chords = new Map<string, HospitalityChordDefinition>();

  constructor(customChords?: readonly HospitalityChordDefinition[]) {
    const list = customChords ?? CANONICAL_HOSPITALITY_CHORDS;
    for (const chord of list) {
      this.chords.set(chord.chordKey.toUpperCase(), chord);
    }
  }

  getChord(chordKey: string): HospitalityChordDefinition | undefined {
    return this.chords.get(chordKey.trim().toUpperCase());
  }

  getAllChords(): readonly HospitalityChordDefinition[] {
    return Array.from(this.chords.values());
  }

  /**
   * Dispatches a keyboard chord with can() RBAC enforcement.
   */
  dispatchKeyChord(chordKey: string, actor: ActorContext): ChordDispatchResult {
    const normalizedKey = chordKey.trim().toUpperCase();
    const chord = this.chords.get(normalizedKey);

    if (!chord) {
      return {
        handled: false,
        chordKey,
        actionType: 'NAVIGATE_SCREEN',
        deniedReason: 'CHORD_NOT_RECOGNIZED',
      };
    }

    // SGK Pre-Shift gate check for all staff operations
    if (!actor.isActive || !actor.sgkVerified) {
      return {
        handled: false,
        chordKey,
        actionType: chord.actionType,
        targetScreenCode: chord.targetScreenCode,
        deniedReason: 'DENIED_SGK_NOT_VERIFIED',
      };
    }

    // RBAC validation via can()
    if (chord.requiredPermissionKey) {
      const permResult = can(actor, chord.requiredPermissionKey);
      if (!permResult.allowed) {
        return {
          handled: false,
          chordKey,
          actionType: chord.actionType,
          targetScreenCode: chord.targetScreenCode,
          deniedReason: permResult.reason,
        };
      }
    }

    return {
      handled: true,
      chordKey,
      actionType: chord.actionType,
      targetScreenCode: chord.targetScreenCode,
    };
  }
}

// ============================================================================
// 3. ScreenRpcActionBridge (192/192 Canonical Screen-to-Router Action Binding)
// ============================================================================

export interface ScreenRpcBinding {
  readonly screenCode: string;
  readonly departmentNo: number;
  readonly router: string;
  readonly queryProcedure: string;
  readonly mutationProcedure: string;
  readonly queryEndpoint: string;
  readonly mutationEndpoint: string;
  readonly sseTopic: string;
  readonly defaultActionLabel: string;
}

export interface VerificationResult {
  readonly verifiedCount: number;
  readonly totalScreenCount: number;
  readonly allValid: boolean;
  readonly issues: readonly string[];
}

export const CANONICAL_DOMAIN_ROUTERS: Record<
  string,
  {
    queryProcedure: string;
    mutationProcedure: string;
    sseTopic: string;
    defaultActionLabel: string;
  }
> = {
  pmsTapeChart: {
    queryProcedure: 'getTapeChartGrid',
    mutationProcedure: 'assignRoomAllocation',
    sseTopic: 'pms-tape-chart',
    defaultActionLabel: 'Assign Physical Room Unit',
  },
  reservationCrs: {
    queryProcedure: 'fetchReservation',
    mutationProcedure: 'createReservationBooking',
    sseTopic: 'crs-booking-events',
    defaultActionLabel: 'Create Guaranteed Reservation',
  },
  frontDeskCheckIn: {
    queryProcedure: 'getArrivingGuests',
    mutationProcedure: 'executeFrontDeskCheckIn',
    sseTopic: 'front-desk-checkin',
    defaultActionLabel: 'Execute Express Check-In & Issue Key',
  },
  queueRoom: {
    queryProcedure: 'getQueuedArrivals',
    mutationProcedure: 'escalateQueuePriority',
    sseTopic: 'queue-room-escalations',
    defaultActionLabel: 'Escalate Housekeeping Room Priority',
  },
  folioBilling: {
    queryProcedure: 'getGuestFolioBalance',
    mutationProcedure: 'postFolioCharge',
    sseTopic: 'folio-ledger',
    defaultActionLabel: 'Post 8-Step Waterfall Folio Charge',
  },
  nightAudit: {
    queryProcedure: 'getNightAuditReadiness',
    mutationProcedure: 'executeNightAuditRollover',
    sseTopic: 'night-audit-stream',
    defaultActionLabel: 'Execute 13-Stage Zero-Downtime Night Audit',
  },
  rmsRateGrid: {
    queryProcedure: 'getDynamicRateGrid',
    mutationProcedure: 'updateRateHurdle',
    sseTopic: 'rms-hurdle-updates',
    defaultActionLabel: 'Publish Yield Hurdle & Rate Tier',
  },
  b2bTourOperator: {
    queryProcedure: 'getAgencyAllotmentStatus',
    mutationProcedure: 'updateStopSaleRelease',
    sseTopic: 'b2b-allotments',
    defaultActionLabel: 'Update Agency Allotment & Stop-Sale',
  },
  cityLedgerAr: {
    queryProcedure: 'getCityLedgerAging',
    mutationProcedure: 'generateBatchAgencyInvoice',
    sseTopic: 'city-ledger-stream',
    defaultActionLabel: 'Generate Batch Agency Invoice',
  },
  kurFarkiSettlement: {
    queryProcedure: 'calculateKurFarkiDrift',
    mutationProcedure: 'postKurFarkiInvoice',
    sseTopic: 'fx-settlement-events',
    defaultActionLabel: 'Settle Kur Farkı Exchange Difference',
  },
  logoAndGibOutbox: {
    queryProcedure: 'getOutboxQueueStatus',
    mutationProcedure: 'retryFailedOutboxVoucher',
    sseTopic: 'gib-outbox-status',
    defaultActionLabel: 'Dispatch E-Fatura / E-Arşiv to GİB Outbox',
  },
  timeshareTourCark: {
    queryProcedure: 'getCarkRotationStatus',
    mutationProcedure: 'assignTourToCarkRep',
    sseTopic: 'timeshare-cark-events',
    defaultActionLabel: 'Rotate Timeshare Presentation Desk',
  },
  devremulkContractCayma: {
    queryProcedure: 'getCaymaDossierStatus',
    mutationProcedure: 'processContractCaymaNotice',
    sseTopic: 'timeshare-contract-lifecycle',
    defaultActionLabel: 'Process 14-Day Cayma Statutory Dossier',
  },
  senetVault: {
    queryProcedure: 'getSenetPortfolioOverview',
    mutationProcedure: 'registerSenetCollection',
    sseTopic: 'senet-vault-stream',
    defaultActionLabel: 'Register Promissory Note Collection',
  },
  hoaAidatAndAssembly: {
    queryProcedure: 'getHoaBudgetTally',
    mutationProcedure: 'postMonthlyAidatAssessment',
    sseTopic: 'hoa-assembly-stream',
    defaultActionLabel: 'Post Monthly HOA Aidat Assessment',
  },
  rentalPoolMahsup: {
    queryProcedure: 'getRentalPoolPerformance',
    mutationProcedure: 'executeAidatMahsupOffset',
    sseTopic: 'rental-pool-stream',
    defaultActionLabel: 'Execute Rental Pool Aidat Mahsup Offset',
  },
  posTouchTerminal: {
    queryProcedure: 'getOutletActiveChecks',
    mutationProcedure: 'closeAdisyonCheckToFolio',
    sseTopic: 'pos-terminal-orders',
    defaultActionLabel: 'Settle Adisyon Check to Guest Folio',
  },
  kitchenCourseKds: {
    queryProcedure: 'getKdsActiveOrders',
    mutationProcedure: 'advanceCourseFiring',
    sseTopic: 'kds-station-events',
    defaultActionLabel: 'Fire Next Course Order to Kitchen Station',
  },
  wristbandWallet: {
    queryProcedure: 'getWristbandBalance',
    mutationProcedure: 'topUpWristbandBalance',
    sseTopic: 'wristband-wallet-tx',
    defaultActionLabel: 'Top-Up NFC Wristband Wallet Balance',
  },
  wmsFefoAndButchery: {
    queryProcedure: 'getExpiringLotsReport',
    mutationProcedure: 'recordButcheryYieldBreakdown',
    sseTopic: 'wms-inventory-stream',
    defaultActionLabel: 'Record FEFO Butchery Yield Breakdown',
  },
  blindReceivingThreeWayMatch: {
    queryProcedure: 'getPendingPurchaseOrders',
    mutationProcedure: 'confirmBlindReceivingGoods',
    sseTopic: 'wms-receiving-stream',
    defaultActionLabel: 'Confirm 3-Way Blind Goods Receiving Match',
  },
  spaFiveDGrid: {
    queryProcedure: 'getSpaAvailableSlots',
    mutationProcedure: 'bookSpaTreatment',
    sseTopic: 'spa-5d-grid',
    defaultActionLabel: 'Book 5D Balneotherapy & Spa Session',
  },
  aileBanyosuTurnaround: {
    queryProcedure: 'getTurnaroundSchedule',
    mutationProcedure: 'completeBathCleaningTurnaround',
    sseTopic: 'spa-turnaround-stream',
    defaultActionLabel: 'Complete Private Family Bath Turnaround',
  },
  ftrClinic13l: {
    queryProcedure: 'getHealthTourismDossier',
    mutationProcedure: 'approveKdvk13lExemption',
    sseTopic: 'ftr-clinic-stream',
    defaultActionLabel: 'Approve Health Tourism KDVK 13-L Exemption',
  },
  turnstileAndKidsClub: {
    queryProcedure: 'getFacilityOccupancyRate',
    mutationProcedure: 'registerKidsClubCheckIn',
    sseTopic: 'turnstile-occupancy-stream',
    defaultActionLabel: 'Scan Turnstile & Register Kids Club',
  },
  hkEffortCredit: {
    queryProcedure: 'getHousekeeperWorkBoard',
    mutationProcedure: 'updateRoomHousekeepingStatus',
    sseTopic: 'hk-room-turnover',
    defaultActionLabel: 'Update Housekeeping Effort-Credit Status',
  },
  cmmsAndLegionella: {
    queryProcedure: 'getLegionellaTelemetry',
    mutationProcedure: 'createMaintenanceWorkOrder',
    sseTopic: 'cmms-telemetry-stream',
    defaultActionLabel: 'Create CMMS Preventive Maintenance Order',
  },
  securityGateAnprMuster: {
    queryProcedure: 'getEmergencyMusterRoll',
    mutationProcedure: 'logGateVehiclePassage',
    sseTopic: 'gate-anpr-muster-stream',
    defaultActionLabel: 'Log ANPR Gate Vehicle Passage',
  },
  hrDenklestirmeAndSgk: {
    queryProcedure: 'getStaffDenklestirmeBalance',
    mutationProcedure: 'verifySgkShiftClockIn',
    sseTopic: 'hr-denklestirme-stream',
    defaultActionLabel: 'Verify SGK Shift Clock-In & Denkleştirme',
  },
  execGovernanceMakerChecker: {
    queryProcedure: 'getPendingMakerCheckerQueues',
    mutationProcedure: 'approveMakerCheckerProposal',
    sseTopic: 'maker-checker-governance',
    defaultActionLabel: 'Approve Governance Maker-Checker Proposal',
  },
  step7IntelligenceAndGodView: {
    queryProcedure: 'getOmniscientGodViewFrame',
    mutationProcedure: 'triggerLayer2NightlySweep',
    sseTopic: 'god-view-telemetry',
    defaultActionLabel: 'Trigger Omniscient God-View Telemetry Sweep',
  },
};

export const SCREEN_ROUTER_MAPPING: Record<string, keyof typeof CANONICAL_DOMAIN_ROUTERS> = {
  // Dept 1: Executive Management, Platform Administration & Governance
  'EXEC-01A': 'execGovernanceMakerChecker',
  'EXEC-01B': 'step7IntelligenceAndGodView',
  'EXEC-02': 'step7IntelligenceAndGodView',
  'EXEC-03': 'execGovernanceMakerChecker',
  'EXEC-04A': 'execGovernanceMakerChecker',
  'EXEC-04B': 'execGovernanceMakerChecker',
  'EXEC-04C': 'execGovernanceMakerChecker',
  'EXEC-05': 'execGovernanceMakerChecker',
  'EXEC-06A': 'logoAndGibOutbox',
  'EXEC-06B': 'logoAndGibOutbox',
  'EXEC-07': 'execGovernanceMakerChecker',
  'EXEC-08': 'execGovernanceMakerChecker',
  'EXEC-09': 'execGovernanceMakerChecker',
  'EXEC-10': 'step7IntelligenceAndGodView',
  'EXEC-11': 'step7IntelligenceAndGodView',
  'EXEC-12': 'step7IntelligenceAndGodView',
  'EXEC-13': 'execGovernanceMakerChecker',
  'EXEC-14': 'execGovernanceMakerChecker',
  'OPS-00': 'execGovernanceMakerChecker',

  // Dept 2: Revenue Management, Pricing & Distribution Strategy
  'PMS-01-CFG': 'pmsTapeChart',
  'PMS-12': 'rmsRateGrid',
  'PMS-12-RTE': 'rmsRateGrid',
  'PMS-12-POL': 'rmsRateGrid',
  'PMS-12-CAL': 'rmsRateGrid',
  'PMS-12-FC': 'rmsRateGrid',
  'PMS-12-GRP': 'rmsRateGrid',
  'PMS-12-PKG': 'rmsRateGrid',
  'PMS-12-AGE': 'rmsRateGrid',
  'PMS-11': 'rmsRateGrid',

  // Dept 3: Central Reservations & Contact Center
  'PMS-02': 'reservationCrs',
  'PMS-15': 'reservationCrs',
  'PMS-14-INB': 'reservationCrs',
  'PMS-02-RES': 'reservationCrs',
  'PMS-02-DEP': 'reservationCrs',
  'PMS-02-WL': 'reservationCrs',
  'PMS-02-WLK': 'reservationCrs',

  // Dept 4: Sales, B2B Channels, MICE & Groups
  'SLS-01': 'b2bTourOperator',
  'PMS-14A': 'b2bTourOperator',
  'PMS-14B': 'b2bTourOperator',
  'PMS-14C': 'b2bTourOperator',
  'PMS-14-SPO': 'b2bTourOperator',
  'PMS-14-CORP': 'b2bTourOperator',
  'PMS-08': 'b2bTourOperator',
  'PMS-13A': 'b2bTourOperator',
  'PMS-13B': 'b2bTourOperator',
  'SLS-02': 'b2bTourOperator',

  // Dept 5: Front Desk, Cashiering & Night Audit
  'PMS-01': 'pmsTapeChart',
  'PMS-03': 'frontDeskCheckIn',
  'PMS-03-OUT': 'frontDeskCheckIn',
  'PMS-04': 'frontDeskCheckIn',
  'PMS-05': 'folioBilling',
  'PMS-05-HIST': 'folioBilling',
  'PMS-05-SPL': 'folioBilling',
  'PMS-06': 'folioBilling',
  'PMS-06-CLS': 'folioBilling',
  'PMS-07': 'queueRoom',
  'PMS-10': 'nightAudit',
  'PMS-10-IA': 'nightAudit',
  'PMS-16': 'pmsTapeChart',
  'PMS-17': 'pmsTapeChart',

  // Dept 6: Guest Experience, Loyalty & Concierge
  'PMS-09': 'step7IntelligenceAndGodView',
  'GX-01': 'step7IntelligenceAndGodView',
  'GX-10': 'step7IntelligenceAndGodView',
  'GX-11': 'step7IntelligenceAndGodView',
  'GX-12': 'frontDeskCheckIn',
  'GX-13': 'wristbandWallet',
  'OPS-03A': 'frontDeskCheckIn',
  'OPS-03B': 'securityGateAnprMuster',

  // Dept 7: Housekeeping & Laundry
  'OPS-01': 'hkEffortCredit',
  'OPS-02': 'hkEffortCredit',
  'OPS-04': 'hkEffortCredit',
  'OPS-06': 'hkEffortCredit',
  'OPS-07': 'hkEffortCredit',
  'OPS-08': 'hkEffortCredit',
  'OPS-09': 'hkEffortCredit',

  // Dept 8: Engineering, Facilities & CMMS
  'OPS-05': 'cmmsAndLegionella',
  'OPS-05-PM': 'cmmsAndLegionella',
  'OPS-05-LEG': 'cmmsAndLegionella',
  'OPS-05-NRG': 'cmmsAndLegionella',
  'OPS-05-PTW': 'cmmsAndLegionella',
  'OPS-05-FLT': 'cmmsAndLegionella',
  'OPS-05-GRD': 'cmmsAndLegionella',
  'TS-09': 'cmmsAndLegionella',

  // Dept 9: Food & Beverage - Outlets & Service
  'FNB-01': 'posTouchTerminal',
  'FNB-10': 'posTouchTerminal',
  'FNB-03': 'posTouchTerminal',
  'FNB-06': 'posTouchTerminal',
  'FNB-07': 'posTouchTerminal',
  'FNB-09': 'posTouchTerminal',
  'FNB-11': 'posTouchTerminal',
  'FNB-12': 'posTouchTerminal',
  'FNB-13': 'posTouchTerminal',

  // Dept 10: Food & Beverage - Kitchens, Production & Stewarding
  'FNB-02': 'kitchenCourseKds',
  'WMS-10': 'wmsFefoAndButchery',
  'FNB-05': 'wmsFefoAndButchery',
  'WMS-05': 'wmsFefoAndButchery',
  'WMS-06': 'wmsFefoAndButchery',
  'WMS-07': 'wmsFefoAndButchery',
  'FNB-14': 'kitchenCourseKds',

  // Dept 11: Spa, Thermal, Wellness & Balneotherapy
  'SPA-01': 'spaFiveDGrid',
  'SPA-05': 'aileBanyosuTurnaround',
  'SPA-06': 'spaFiveDGrid',
  'SPA-07': 'spaFiveDGrid',
  'SPA-08': 'spaFiveDGrid',
  'SPA-09': 'spaFiveDGrid',
  'SPA-10': 'spaFiveDGrid',
  'SPA-11': 'spaFiveDGrid',
  'SPA-12': 'spaFiveDGrid',
  'SPA-13': 'spaFiveDGrid',
  'GX-04': 'spaFiveDGrid',

  // Dept 12: Thermal Cure Center & Medical Wellness / FTR Clinic
  'SPA-02': 'ftrClinic13l',
  'SPA-03': 'ftrClinic13l',
  'SPA-04': 'ftrClinic13l',
  'SPA-04B': 'ftrClinic13l',

  // Dept 13: Aquapark, Pools, Beach & Sports Recreation
  'GX-02': 'turnstileAndKidsClub',
  'GX-03': 'turnstileAndKidsClub',
  'GX-05': 'wristbandWallet',
  'GX-06': 'wristbandWallet',
  'GX-07': 'wristbandWallet',
  'GX-09': 'turnstileAndKidsClub',
  'GX-15': 'turnstileAndKidsClub',
  'GX-16': 'turnstileAndKidsClub',

  // Dept 14: Purchasing, Receiving & Warehouse / Inventory
  'WMS-01A': 'blindReceivingThreeWayMatch',
  'WMS-01B': 'blindReceivingThreeWayMatch',
  'WMS-02': 'blindReceivingThreeWayMatch',
  'WMS-03': 'blindReceivingThreeWayMatch',
  'WMS-04': 'wmsFefoAndButchery',
  'WMS-08': 'blindReceivingThreeWayMatch',
  'WMS-09A': 'wmsFefoAndButchery',
  'WMS-09B': 'wmsFefoAndButchery',
  'WMS-11': 'wmsFefoAndButchery',
  'WMS-12': 'blindReceivingThreeWayMatch',
  'WMS-13': 'blindReceivingThreeWayMatch',

  // Dept 15: Timeshare / Devremülk Sales, Contracts & Member Services
  'TS-01': 'timeshareTourCark',
  'TS-13': 'rentalPoolMahsup',
  'TS-02': 'timeshareTourCark',
  'TS-03': 'timeshareTourCark',
  'TS-04': 'timeshareTourCark',
  'TS-14': 'hoaAidatAndAssembly',
  'TS-05': 'devremulkContractCayma',
  'TS-06': 'devremulkContractCayma',
  'TS-07': 'devremulkContractCayma',
  'TS-08A': 'senetVault',
  'TS-08B': 'senetVault',
  'TS-10': 'hoaAidatAndAssembly',
  'TS-11': 'hoaAidatAndAssembly',
  'TS-12': 'hoaAidatAndAssembly',

  // Dept 16: Finance, Accounting & Tax Compliance
  'FIN-01': 'folioBilling',
  'FIN-02': 'cityLedgerAr',
  'FIN-12': 'kurFarkiSettlement',
  'FIN-05': 'cityLedgerAr',
  'FIN-12A': 'kurFarkiSettlement',
  'FIN-04': 'kurFarkiSettlement',
  'FIN-13': 'kurFarkiSettlement',
  'FIN-15': 'logoAndGibOutbox',
  'FIN-09': 'folioBilling',
  'FIN-16': 'folioBilling',
  'FIN-17': 'folioBilling',
  'FIN-03': 'cityLedgerAr',

  // Dept 17: Human Resources, Payroll & Workforce Management
  'HR-01': 'hrDenklestirmeAndSgk',
  'HR-02': 'hrDenklestirmeAndSgk',
  'HR-03A': 'hrDenklestirmeAndSgk',
  'HR-03B': 'hrDenklestirmeAndSgk',
  'HR-09': 'hrDenklestirmeAndSgk',
  'HR-10': 'hrDenklestirmeAndSgk',
  'HR-11': 'hrDenklestirmeAndSgk',
  'HR-04': 'hrDenklestirmeAndSgk',
  'HR-05': 'hrDenklestirmeAndSgk',
  'HR-07': 'hrDenklestirmeAndSgk',
  'HR-12': 'hrDenklestirmeAndSgk',
  'HR-08': 'hrDenklestirmeAndSgk',

  // Dept 18: Guest Digital, Kiosk & Smart Room Technology
  'APP-01': 'step7IntelligenceAndGodView',
  'APP-02': 'frontDeskCheckIn',
  'APP-03': 'folioBilling',
  'APP-04': 'posTouchTerminal',
  'APP-05': 'spaFiveDGrid',
  'APP-06': 'step7IntelligenceAndGodView',
  'APP-08': 'step7IntelligenceAndGodView',
  'CMS-01': 'step7IntelligenceAndGodView',
  'KSK-01': 'frontDeskCheckIn',

  // Dept 19: Security, Loss Prevention & Safety
  'SEC-01': 'securityGateAnprMuster',
  'SEC-02': 'securityGateAnprMuster',
  'SEC-03': 'securityGateAnprMuster',
  'SEC-04': 'securityGateAnprMuster',
  'SEC-05': 'securityGateAnprMuster',
  'SEC-06': 'securityGateAnprMuster',
  'MED-01': 'ftrClinic13l',

  // Dept 20: Brand Marketing, Web Distribution & Digital Direct
  'WEB-01': 'reservationCrs',
  'WEB-02': 'step7IntelligenceAndGodView',
  'WEB-03': 'step7IntelligenceAndGodView',
  'MKT-01': 'step7IntelligenceAndGodView',
  'MKT-02': 'step7IntelligenceAndGodView',
  'MKT-03': 'rmsRateGrid',
  'MKT-04': 'step7IntelligenceAndGodView',
};

/**
 * Returns deterministic backend RPC binding for any screen code.
 */
export function getScreenRpcBinding(screenCode: string): ScreenRpcBinding {
  const routerKey = SCREEN_ROUTER_MAPPING[screenCode];
  let screen = SCREEN_CATALOGUE.find((s) => s.code === screenCode);

  // Fallback for virtual sub-action chord codes (e.g. PMS-02-WLK, PMS-05-SPL)
  if (!screen) {
    const baseCode = screenCode.split('-').slice(0, 2).join('-');
    const baseScreen = SCREEN_CATALOGUE.find((s) => s.code === baseCode);
    if (baseScreen) {
      screen = {
        code: screenCode,
        type: 'DRAWER',
        name: `${baseScreen.name} (Sub-action: ${screenCode})`,
        departmentNo: baseScreen.departmentNo,
        departmentName: baseScreen.departmentName,
        competitorBenchmark: baseScreen.competitorBenchmark,
        targetRoles: baseScreen.targetRoles,
        formFactor: baseScreen.formFactor,
        operationalSummary: baseScreen.operationalSummary,
      };
    }
  }

  if (!routerKey || !screen) {
    throw new Error(`Screen code "${screenCode}" not recognized in canonical screen catalogue or RPC bridge.`);
  }

  const routerMeta = CANONICAL_DOMAIN_ROUTERS[routerKey];
  if (!routerMeta) {
    throw new Error(`Router "${routerKey}" for screen "${screenCode}" is not registered in canonical domain routers.`);
  }

  return {
    screenCode: screen.code,
    departmentNo: screen.departmentNo,
    router: routerKey,
    queryProcedure: routerMeta.queryProcedure,
    mutationProcedure: routerMeta.mutationProcedure,
    queryEndpoint: `/trpc/${routerKey}.${routerMeta.queryProcedure}`,
    mutationEndpoint: `/trpc/${routerKey}.${routerMeta.mutationProcedure}`,
    sseTopic: routerMeta.sseTopic,
    defaultActionLabel: routerMeta.defaultActionLabel,
  };
}

/**
 * Verifies that all 192 screens in SCREEN_CATALOGUE map to valid RPC endpoints and SSE topics.
 */
export function verifyAll192ScreenRpcBindings(): VerificationResult {
  const issues: string[] = [];
  let verifiedCount = 0;

  for (const screen of SCREEN_CATALOGUE) {
    try {
      const binding = getScreenRpcBinding(screen.code);
      if (!binding) {
        issues.push(`Screen ${screen.code} has no RPC binding`);
        continue;
      }
      if (binding.screenCode !== screen.code) {
        issues.push(`Screen ${screen.code} binding code mismatch: ${binding.screenCode}`);
      }
      if (binding.departmentNo !== screen.departmentNo) {
        issues.push(`Screen ${screen.code} department mismatch: expected ${screen.departmentNo}, got ${binding.departmentNo}`);
      }
      if (!binding.router || !(binding.router in CANONICAL_DOMAIN_ROUTERS)) {
        issues.push(`Screen ${screen.code} invalid router: ${binding.router}`);
      }
      if (!binding.queryProcedure) {
        issues.push(`Screen ${screen.code} queryProcedure is empty`);
      }
      if (!binding.mutationProcedure) {
        issues.push(`Screen ${screen.code} mutationProcedure is empty`);
      }
      if (binding.queryEndpoint !== `/trpc/${binding.router}.${binding.queryProcedure}`) {
        issues.push(`Screen ${screen.code} queryEndpoint malformed: ${binding.queryEndpoint}`);
      }
      if (binding.mutationEndpoint !== `/trpc/${binding.router}.${binding.mutationProcedure}`) {
        issues.push(`Screen ${screen.code} mutationEndpoint malformed: ${binding.mutationEndpoint}`);
      }
      if (!binding.sseTopic) {
        issues.push(`Screen ${screen.code} sseTopic is empty`);
      }
      if (!binding.defaultActionLabel) {
        issues.push(`Screen ${screen.code} defaultActionLabel is empty`);
      }
      verifiedCount++;
    } catch (err: unknown) {
      issues.push(`Screen ${screen.code} threw error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    verifiedCount,
    totalScreenCount: SCREEN_CATALOGUE.length,
    allValid: issues.length === 0 && verifiedCount === SCREEN_CATALOGUE.length,
    issues,
  };
}

// ============================================================================
// 4. <TerminalBadgeAndChordBar /> Component
// ============================================================================

export interface TerminalBadgeAndChordBarProps {
  readonly stationId: string;
  readonly mtlsCertFingerprint?: string | undefined;
  readonly activeActor: ActorContext;
  readonly activeScreenCode?: string | undefined;
  readonly onBadgeSwitchTrigger?: (() => void) | undefined;
  readonly onChordTrigger?: ((chordKey: string) => void) | undefined;
  readonly sessionManager?: TerminalBadgeSessionManager | undefined;
  readonly chordDispatcher?: HospitalityKeyboardChordDispatcher | undefined;
  readonly draftStateCount?: number | undefined;
}

export const TerminalBadgeAndChordBar: FC<TerminalBadgeAndChordBarProps> = (props) => {
  const {
    stationId,
    mtlsCertFingerprint,
    activeActor,
    activeScreenCode,
    onBadgeSwitchTrigger,
    onChordTrigger,
    sessionManager,
    chordDispatcher,
    draftStateCount,
  } = props;

  const dispatcher = chordDispatcher ?? new HospitalityKeyboardChordDispatcher();
  const chords = dispatcher.getAllChords();

  const currentDraftCount =
    draftStateCount !== undefined
      ? draftStateCount
      : sessionManager
        ? Object.keys(sessionManager.getDraftStateSnapshot()).length
        : 0;

  let activeBinding: ScreenRpcBinding | null = null;
  if (activeScreenCode) {
    try {
      activeBinding = getScreenRpcBinding(activeScreenCode);
    } catch {
      activeBinding = null;
    }
  }

  return (
    <div
      data-testid="terminal-badge-and-chord-bar"
      className="terminal-badge-and-chord-bar flex flex-wrap items-center justify-between gap-2 bg-slate-900 border-b border-slate-700 px-3 py-1.5 text-xs font-mono text-slate-100 select-none"
    >
      {/* 1. Workstation mTLS Station Binding Section */}
      <div data-testid="station-badge-info" className="flex items-center gap-2">
        <span
          data-testid="station-id"
          className="font-bold tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/80 px-2 py-0.5 rounded"
        >
          STATION: {stationId}
        </span>
        <span
          data-testid="mtls-status"
          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
            mtlsCertFingerprint
              ? 'bg-blue-950/80 text-blue-300 border border-blue-700'
              : 'bg-amber-950/80 text-amber-300 border border-amber-700'
          }`}
        >
          mTLS: {mtlsCertFingerprint ? 'BOUND' : 'UNBOUND'}
        </span>
      </div>

      {/* 2. Active Operator Role Chip & SGK Pre-Shift Indicator */}
      <div
        data-testid="active-operator-chip"
        className="flex items-center gap-2 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded"
      >
        <span className="text-slate-400">OPERATOR:</span>
        <span data-testid="operator-id" className="font-semibold text-white">
          {activeActor.id}
        </span>
        <span
          data-testid="operator-role"
          className="text-[11px] text-cyan-300 bg-cyan-950/70 border border-cyan-800 px-1 rounded"
        >
          {activeActor.roleCode}
        </span>
        <span
          data-testid="operator-sgk-status"
          className={`text-[10px] px-1 py-0.2 rounded font-bold ${
            activeActor.sgkVerified
              ? 'text-emerald-300 bg-emerald-900/60 border border-emerald-700'
              : 'text-rose-300 bg-rose-900/60 border border-rose-700'
          }`}
        >
          {activeActor.sgkVerified ? 'SGK_VERIFIED' : 'SGK_BLOCKED'}
        </span>
        {currentDraftCount > 0 && (
          <span
            data-testid="draft-state-count"
            className="text-[10px] text-amber-300 bg-amber-950/80 border border-amber-700 px-1 rounded"
          >
            Draft: {currentDraftCount} items
          </span>
        )}
      </div>

      {/* 3. Fast Badge / PIN Switch Trigger Button (<200ms) */}
      <button
        data-testid="fast-badge-switch-btn"
        type="button"
        onClick={onBadgeSwitchTrigger}
        className="flex items-center gap-1.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold px-2.5 py-1 rounded shadow-sm border border-cyan-400/50 cursor-pointer transition-all"
        title="Trigger <200ms Station Badge / PIN Fast Session Switcher (F12 or Alt+S)"
      >
        <span className="text-amber-300 font-extrabold">F12 / Alt+S</span>
        <span>Fast Switch (&lt;200ms)</span>
      </button>

      {/* 4. Keyboard Chord Strip */}
      <div
        data-testid="keyboard-chord-strip"
        className="flex items-center gap-1 overflow-x-auto py-0.5 scrollbar-thin"
      >
        {chords.map((chord) => (
          <button
            key={chord.chordKey}
            data-testid={`chord-btn-${chord.chordKey.toLowerCase().replace('+', '-')}`}
            type="button"
            onClick={() => onChordTrigger?.(chord.chordKey)}
            className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 rounded whitespace-nowrap transition-colors"
            title={`${chord.chordKey}: ${chord.description}`}
          >
            <span className="text-cyan-400 font-bold">{chord.chordKey}</span> {chord.label}
          </button>
        ))}
      </div>

      {/* 5. Active Screen RPC Action Bridge Badge */}
      {activeBinding && (
        <div
          data-testid="active-screen-rpc-badge"
          className="flex items-center gap-2 bg-slate-950/80 border border-purple-800/80 px-2 py-0.5 rounded text-[11px]"
        >
          <span
            data-testid="rpc-screen-code"
            className="font-bold text-purple-300 bg-purple-950 px-1 rounded border border-purple-700"
          >
            {activeBinding.screenCode}
          </span>
          <span data-testid="rpc-router-name" className="text-slate-400">
            {activeBinding.router}
          </span>
          <span
            data-testid="rpc-query-endpoint"
            className="text-emerald-400 font-mono text-[10px]"
            title={`RPC Query: ${activeBinding.queryEndpoint}`}
          >
            Q: {activeBinding.queryEndpoint}
          </span>
          <span
            data-testid="rpc-mutation-endpoint"
            className="text-amber-400 font-mono text-[10px]"
            title={`RPC Mutation: ${activeBinding.mutationEndpoint}`}
          >
            M: {activeBinding.mutationEndpoint}
          </span>
          <span
            data-testid="rpc-sse-topic"
            className="text-cyan-400 font-mono text-[10px]"
            title={`Live SSE Topic: ${activeBinding.sseTopic}`}
          >
            SSE: {activeBinding.sseTopic}
          </span>
          <span
            data-testid="rpc-default-action"
            className="text-slate-300 text-[10px] italic hidden xl:inline"
          >
            ({activeBinding.defaultActionLabel})
          </span>
        </div>
      )}
    </div>
  );
};
