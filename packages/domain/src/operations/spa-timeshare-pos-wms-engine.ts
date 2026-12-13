import { Decimal, toDecimal, Money, Quantity, allocateKurusWaterfall } from '@panoptesh/kernel';
import {
  DevremulkContractStatus,
  SenetNoteStatus,
} from '@panoptesh/contracts';

// =============================================================================
// 1. 5D Thermal Spa & Aile Banyoları Slot Solver
// =============================================================================

export interface SpaBookingInterval {
  readonly start: Date;
  readonly end: Date;
}

export interface ExistingSpaBooking {
  readonly bookingId: string;
  readonly roomId: string;
  readonly therapistIds: readonly string[];
  readonly equipmentIds?: readonly string[];
  readonly tubId?: string;
  readonly sessionInterval: SpaBookingInterval;
  readonly turnaroundInterval: SpaBookingInterval;
  readonly refillInterval?: SpaBookingInterval;
}

export interface SpaBookingRequest {
  readonly bookingId: string;
  readonly roomId: string;
  readonly therapistIds: readonly string[];
  readonly equipmentIds?: readonly string[];
  readonly tubId?: string;
  readonly startTime: Date;
  readonly durationMinutes: number;
  readonly turnaroundMinutes?: number; // Default 25m for Aile Banyosu, 15m for cabin
  readonly requiresGeothermalRefill?: boolean;
  readonly refillDurationMinutes?: number; // Default 10m
  readonly guestGender?: 'MALE' | 'FEMALE';
  readonly genderPreference?: 'MALE' | 'FEMALE' | 'NO_PREFERENCE';
  readonly requiredSkill?: string | undefined;
}

export interface GeothermalRefillPoolConfig {
  readonly maxConcurrentRefills: number; // e.g. 6 concurrent refill slots
  readonly activeRefillIntervals: readonly SpaBookingInterval[];
}

export interface TherapistRosterInfo {
  readonly therapistId: string;
  readonly gender: 'MALE' | 'FEMALE';
  readonly certifiedSkills: readonly string[];
  readonly currentDailyFatigueCredits: number;
  readonly maxDailyFatigueCredits: number;
}

export interface SpaBookingValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly conflictDimension?:
    | 'ROOM'
    | 'THERAPIST'
    | 'EQUIPMENT'
    | 'TUB'
    | 'GEOTHERMAL_REFILL_CAPACITY'
    | 'GENDER_MISMATCH'
    | 'FATIGUE_CAP_EXCEEDED'
    | 'UNCERTIFIED_SKILL'
    | undefined;
  readonly sessionInterval?: SpaBookingInterval | undefined;
  readonly turnaroundInterval?: SpaBookingInterval | undefined;
  readonly refillInterval?: SpaBookingInterval | undefined;
}

export function intervalsOverlap(a: SpaBookingInterval, b: SpaBookingInterval): boolean {
  return a.start.getTime() < b.end.getTime() && a.end.getTime() > b.start.getTime();
}

/**
 * 5D Thermal Spa & Aile Banyoları Slot Solver (Engine 5).
 * Validates non-overlapping intervals across:
 * (1) Treatment Room / Aile Banyosu Suite [start, end + turnaround]
 * (2) Certified Therapist(s) [start, end] + Gender Match + Fatigue Cap
 * (3) Portable Medical/Spa Equipment [start, end]
 * (4) Hydrotherapy/Mud Tub [start, end + turnaround]
 * (5) Geothermal Header Refill Capacity Pool (max concurrent refills)
 */
export function validateFiveDimensionalSpaBooking(
  request: SpaBookingRequest,
  existingBookings: readonly ExistingSpaBooking[],
  therapistRosters: readonly TherapistRosterInfo[],
  refillPoolConfig?: GeothermalRefillPoolConfig,
): SpaBookingValidationResult {
  const errors: string[] = [];

  const turnaroundMinutes = request.turnaroundMinutes ?? 25;
  const sessionStart = request.startTime;
  const sessionEnd = new Date(sessionStart.getTime() + request.durationMinutes * 60_000);
  const sessionInterval: SpaBookingInterval = { start: sessionStart, end: sessionEnd };

  const roomTurnaroundEnd = new Date(sessionEnd.getTime() + turnaroundMinutes * 60_000);
  const roomInterval: SpaBookingInterval = { start: sessionStart, end: roomTurnaroundEnd };

  const turnaroundInterval: SpaBookingInterval = { start: sessionEnd, end: roomTurnaroundEnd };

  let refillInterval: SpaBookingInterval | undefined;
  if (request.requiresGeothermalRefill) {
    const refillMins = request.refillDurationMinutes ?? 10;
    // Refill happens during the turnaround window (e.g., last 10m of turnaround)
    const refillStart = new Date(roomTurnaroundEnd.getTime() - refillMins * 60_000);
    refillInterval = { start: refillStart, end: roomTurnaroundEnd };
  }

  // Dimension 1: Physical Room / Aile Banyosu Suite (cannot overlap roomInterval)
  for (const eb of existingBookings) {
    if (eb.roomId === request.roomId) {
      const ebTotalInterval: SpaBookingInterval = {
        start: eb.sessionInterval.start,
        end: eb.turnaroundInterval.end,
      };
      if (intervalsOverlap(roomInterval, ebTotalInterval)) {
        errors.push(`Dimension 1 Conflict: Room "${request.roomId}" is occupied or in turnaround.`);
        return {
          valid: false,
          errors,
          conflictDimension: 'ROOM',
          sessionInterval,
          turnaroundInterval,
          refillInterval,
        };
      }
    }
  }

  // Dimension 2: 1..N Certified Therapists & Fatigue Cap
  for (const tid of request.therapistIds) {
    const roster = therapistRosters.find((r) => r.therapistId === tid);
    if (!roster) {
      errors.push(`Dimension 2 Error: Therapist "${tid}" not found on active roster.`);
      return {
        valid: false,
        errors,
        conflictDimension: 'THERAPIST',
        sessionInterval,
        turnaroundInterval,
        refillInterval,
      };
    }

    if (request.requiredSkill && !roster.certifiedSkills.includes(request.requiredSkill)) {
      errors.push(
        `Dimension 2 Skill Error: Therapist "${tid}" is not certified for skill "${request.requiredSkill}".`,
      );
      return {
        valid: false,
        errors,
        conflictDimension: 'UNCERTIFIED_SKILL',
        sessionInterval,
        turnaroundInterval,
        refillInterval,
      };
    }

    // Gender preference check
    if (request.genderPreference && request.genderPreference !== 'NO_PREFERENCE') {
      if (roster.gender !== request.genderPreference) {
        errors.push(
          `Dimension 2 Gender Mismatch: Guest requested ${request.genderPreference} therapist, but therapist "${tid}" is ${roster.gender}.`,
        );
        return {
          valid: false,
          errors,
          conflictDimension: 'GENDER_MISMATCH',
          sessionInterval,
          turnaroundInterval,
          refillInterval,
        };
      }
    }

    // Fatigue cap check (each session costs 20 credits by default)
    const sessionCredits = 20;
    if (roster.currentDailyFatigueCredits + sessionCredits > roster.maxDailyFatigueCredits) {
      errors.push(
        `Dimension 2 Fatigue Cap Exceeded: Therapist "${tid}" has ${roster.currentDailyFatigueCredits}/${roster.maxDailyFatigueCredits} credits.`,
      );
      return {
        valid: false,
        errors,
        conflictDimension: 'FATIGUE_CAP_EXCEEDED',
        sessionInterval,
        turnaroundInterval,
        refillInterval,
      };
    }

    // Hands-on time overlap check [sessionStart, sessionEnd]
    for (const eb of existingBookings) {
      if (eb.therapistIds.includes(tid)) {
        if (intervalsOverlap(sessionInterval, eb.sessionInterval)) {
          errors.push(`Dimension 2 Conflict: Therapist "${tid}" is already booked in another session.`);
          return {
            valid: false,
            errors,
            conflictDimension: 'THERAPIST',
            sessionInterval,
            turnaroundInterval,
            refillInterval,
          };
        }
      }
    }
  }

  // Dimension 3: Portable Equipment
  if (request.equipmentIds && request.equipmentIds.length > 0) {
    for (const eqId of request.equipmentIds) {
      for (const eb of existingBookings) {
        if (eb.equipmentIds?.includes(eqId)) {
          if (intervalsOverlap(sessionInterval, eb.sessionInterval)) {
            errors.push(`Dimension 3 Conflict: Equipment "${eqId}" is already allocated.`);
            return {
              valid: false,
              errors,
              conflictDimension: 'EQUIPMENT',
              sessionInterval,
              turnaroundInterval,
              refillInterval,
            };
          }
        }
      }
    }
  }

  // Dimension 4: Hydrotherapy / Mud Tub
  if (request.tubId) {
    for (const eb of existingBookings) {
      if (eb.tubId === request.tubId) {
        const ebTubTotal: SpaBookingInterval = {
          start: eb.sessionInterval.start,
          end: eb.turnaroundInterval.end,
        };
        if (intervalsOverlap(roomInterval, ebTubTotal)) {
          errors.push(`Dimension 4 Conflict: Tub "${request.tubId}" is in use or draining.`);
          return {
            valid: false,
            errors,
            conflictDimension: 'TUB',
            sessionInterval,
            turnaroundInterval,
            refillInterval,
          };
        }
      }
    }
  }

  // Dimension 5: Geothermal Header Refill Capacity Pool
  if (refillInterval && refillPoolConfig) {
    let concurrentRefills = 0;
    for (const activeRefill of refillPoolConfig.activeRefillIntervals) {
      if (intervalsOverlap(refillInterval, activeRefill)) {
        concurrentRefills++;
      }
    }
    // Also check existing bookings with refill intervals
    for (const eb of existingBookings) {
      if (eb.refillInterval && intervalsOverlap(refillInterval, eb.refillInterval)) {
        concurrentRefills++;
      }
    }

    if (concurrentRefills >= refillPoolConfig.maxConcurrentRefills) {
      errors.push(
        `Dimension 5 Capacity Exceeded: Concurrent geothermal refills (${concurrentRefills + 1}) exceed pool cap (${refillPoolConfig.maxConcurrentRefills}).`,
      );
      return {
        valid: false,
        errors,
        conflictDimension: 'GEOTHERMAL_REFILL_CAPACITY',
        sessionInterval,
        turnaroundInterval,
        refillInterval,
      };
    }
  }

  return {
    valid: true,
    errors: [],
    sessionInterval,
    turnaroundInterval,
    refillInterval,
  };
}

// =============================================================================
// 2. 8-Point KDVK Art. 13/l (Code 325) International Health Tourism Exemption Gate
// =============================================================================

export interface HealthTourismDossierInput {
  readonly dossierId: string;
  readonly guestId: string;
  readonly citizenship: string;
  readonly hasTurkishCitizenshipOrMaviKart: boolean;
  readonly hasYknResidencyPermit: boolean;
  readonly daysInTurkeyLast12Months: number;
  readonly foreignPassportNumber?: string;
  readonly hasPassportBioScan: boolean;
  readonly hasEntryStampOrETicket: boolean;
  readonly isMinistryLicensedPremises: boolean;
  readonly sellerVknId: string;
  readonly clinicVknId: string;
  readonly serviceClassification: 'MEDICAL_FTR_CURE' | 'AESTHETIC_WELLNESS';
  readonly ftrDoctorPrescriptionId?: string;
  readonly hasSignedClinicalCureLogs: boolean;
  readonly hasFxPaymentProof: boolean;
  readonly folioWindowNumber: number;
  readonly hasAccommodationOrFnbItemsInWindow: boolean;
  readonly hasMedicalDirectorSignOff: boolean;
  readonly hasIncomeAuditorSignOff: boolean;
  readonly invoiceGrossMatrah: Money;
}

export interface HealthTourismExemptionResult {
  readonly status: 'VERIFIED_EXEMPT_CODE_325' | 'DISQUALIFIED_RETROACTIVE_20PCT_KDV';
  readonly isExempt: boolean;
  readonly effectiveKdvRateDecimal: Decimal;
  readonly calculatedKdvMoney: Money;
  readonly missingRequirements: readonly string[];
  readonly ublTrExemptionReasonCode?: string;
  readonly ublTrExemptionReasonText?: string;
}

/**
 * Evaluates the 8-Point KDVK Art. 13/l Health Tourism Exemption Gate (GİB Code 325).
 * If any of the 8 mandatory statutory conditions fail, automatically downgrades to 20% standard KDV.
 */
export function evaluateHealthTourism13lExemption(
  input: HealthTourismDossierInput,
): HealthTourismExemptionResult {
  const missing: string[] = [];

  // Point 1: Non-Turkish Citizenship & Zero YKN Residency + Passport Bio Scan
  if (
    input.citizenship.toUpperCase() === 'TR' ||
    input.hasTurkishCitizenshipOrMaviKart ||
    input.hasYknResidencyPermit ||
    !input.foreignPassportNumber ||
    !input.hasPassportBioScan
  ) {
    missing.push('Point 1: Valid foreign passport bio-scan required. Turkish citizens, Mavi Kart, and YKN 99 resident permit holders are strictly excluded.');
  }

  // Point 2: Non-Residency Duration (< 180 days in last 12 months) + Entry Stamp / E-Ticket
  if (input.daysInTurkeyLast12Months >= 180 || !input.hasEntryStampOrETicket) {
    missing.push('Point 2: Non-resident stay duration must be < 180 days with border entry stamp or e-ticket proof.');
  }

  // Point 3: Ministry of Health Authorized Clinical Premises & Clinic VKN match
  if (!input.isMinistryLicensedPremises || input.sellerVknId !== input.clinicVknId) {
    missing.push('Point 3: Services must be rendered inside Ministry of Health licensed premises under Clinic VKN.');
  }

  // Point 4: Eligible Medical / FTR Service Classification & Doctor Prescription
  if (
    input.serviceClassification === 'AESTHETIC_WELLNESS' ||
    !input.ftrDoctorPrescriptionId
  ) {
    missing.push('Point 4: Must be curative/rehabilitative FTR medical service with specialist physician prescription (cosmetic/wellness excluded).');
  }

  // Point 5: Signed Clinical Cure Session Logs
  if (!input.hasSignedClinicalCureLogs) {
    missing.push('Point 5: Detailed clinical cure session logs signed by patient are mandatory.');
  }

  // Point 6: Foreign Currency / Foreign Card Payment Proof
  if (!input.hasFxPaymentProof) {
    missing.push('Point 6: Foreign currency bank transfer or foreign credit card payment proof is required.');
  }

  // Point 7: Strict Folio Unbundling (Window 3 Only, Zero Hotel/F&B/Konaklama Vergisi Mixing)
  if (input.folioWindowNumber !== 3 || input.hasAccommodationOrFnbItemsInWindow) {
    missing.push('Point 7: Must be billed exclusively on Folio Window 3 (Medical Clinic) with zero accommodation or F&B items.');
  }

  // Point 8: Medical Director + Income Auditor Dual Sign-off (UBL-TR Code 325 Tag)
  if (!input.hasMedicalDirectorSignOff || !input.hasIncomeAuditorSignOff) {
    missing.push('Point 8: Dual sign-off by Medical Director and Income Auditor required prior to GİB Code 325 seal.');
  }

  if (missing.length === 0) {
    return {
      status: 'VERIFIED_EXEMPT_CODE_325',
      isExempt: true,
      effectiveKdvRateDecimal: new Decimal('0.00'),
      calculatedKdvMoney: Money.zero(input.invoiceGrossMatrah.currency),
      missingRequirements: [],
      ublTrExemptionReasonCode: '325',
      ublTrExemptionReasonText: '3065 s. KDVK 13/l Yabancılara Verilen Sağlık Hizmetleri İstisnası',
    };
  }

  // Automatic downgrade to standard 20% KDV
  const kdvRate20 = new Decimal('0.20');
  const calculatedKdv = input.invoiceGrossMatrah.multiply(kdvRate20);

  return {
    status: 'DISQUALIFIED_RETROACTIVE_20PCT_KDV',
    isExempt: false,
    effectiveKdvRateDecimal: kdvRate20,
    calculatedKdvMoney: calculatedKdv,
    missingRequirements: missing,
  };
}

// =============================================================================
// 3. Deeded Devremülk, TKHK Art. 50 14-Day Cooling-Off & TKHK Art. 19 Senet Vault Engine
// =============================================================================

export interface SenetNoteItem {
  readonly noteId: string;
  readonly sequenceNumber: number;
  readonly totalSequence: number;
  readonly contractNumber: string;
  readonly noteAmount: Money;
  readonly dueDate: Date;
  readonly senetType: 'NAMA_YAZILI' | 'EMRE_YAZILI';
  readonly isCiroEdilemez: boolean;
  readonly status: SenetNoteStatus;
  readonly isOverdue: boolean;
}

export interface DevremulkContractEvaluationInput {
  readonly contractId: string;
  readonly contractNumber: string;
  readonly contractStatus: DevremulkContractStatus;
  readonly signDate: Date;
  readonly allThreeDocumentsDeliveredDate?: Date;
  readonly evaluationDate: Date;
  readonly attemptedAction?:
    | 'COLLECT_DOWN_PAYMENT'
    | 'ISSUE_SENET'
    | 'ACCELERATE_SENET'
    | 'RESCIND_CONTRACT'
    | 'NORMAL_OPERATIONS';
  readonly attemptedPaymentAmount?: Money;
  readonly rescissionPostmarkDate?: Date;
  readonly rescissionArrivalDate?: Date;
  readonly senetNotes?: readonly SenetNoteItem[];
  readonly warningNoticeSentDate?: Date;
  readonly contractTotalAmount: Money;
  readonly repRotationQueue?: readonly string[];
  readonly assignedRepId?: string;
  readonly closerRepId?: string;
}

export interface DevremulkContractEvaluationResult {
  readonly allowed: boolean;
  readonly resolvedStatus: DevremulkContractStatus;
  readonly errorCode?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly coolingOffEndDate: Date;
  readonly isCoolingOffActive: boolean;
  readonly caymaAfterUnlockReversal?: {
    readonly voidSenetCount: number;
    readonly reverseRevenueRequired: boolean;
    readonly refundMandateAmount: Money;
    readonly refundDeadlineDate: Date;
    readonly restoreUnitPeriodShare: boolean;
  } | undefined;
  readonly accelerationApproved?: boolean | undefined;
  readonly carkAssignment?: {
    readonly assignedRepId: string;
    readonly closerRepId?: string | undefined;
    readonly isAssistedClose: boolean;
  } | undefined;
}

/**
 * Evaluates Deeded Devremülk Statutory Lifecycle, TKHK Art. 50 14-Day Cooling-Off,
 * Nama Yazılı Senet Vault (TKHK Art. 4(5)) and Acceleration Guard (TKHK Art. 19).
 */
export function evaluateDevremulkCoolingOffAndSenet(
  input: DevremulkContractEvaluationInput,
): DevremulkContractEvaluationResult {
  // 1. Calculate Cooling-Off End Date
  // If all 3 documents were delivered, exactly 14 calendar days from delivery date.
  // If documents missing, statutory cooling-off extends to signDate + 1 year + 14 days.
  let coolingOffEndDate: Date;
  if (input.allThreeDocumentsDeliveredDate) {
    coolingOffEndDate = new Date(
      input.allThreeDocumentsDeliveredDate.getTime() + 14 * 24 * 60 * 60 * 1000,
    );
  } else {
    // Statutory extension for missing document delivery proof: 1 year + 14 days
    coolingOffEndDate = new Date(
      input.signDate.getTime() + (365 + 14) * 24 * 60 * 60 * 1000,
    );
  }

  const isCoolingOffActive = input.evaluationDate.getTime() <= coolingOffEndDate.getTime();

  // 2. Cooling-Off Collection & Senet Issuance Lock (TKHK Art. 50)
  if (isCoolingOffActive) {
    if (
      input.attemptedAction === 'COLLECT_DOWN_PAYMENT' ||
      input.attemptedAction === 'ISSUE_SENET'
    ) {
      return {
        allowed: false,
        resolvedStatus: 'SIGNED_14D_COOLING_OFF_LOCKED',
        errorCode: 'TKHK_ART50_COOLING_OFF_LOCKED',
        errorMessage:
          'TKHK Art. 50 Violation: Zero collection and zero Senet issuance permitted during statutory 14-day cooling-off lock.',
        coolingOffEndDate,
        isCoolingOffActive,
      };
    }
  }

  // 3. Explicit RESCIND_CONTRACT / Postmarked Cayma boundary enforcement (TKHK 6502 Art. 50)
  if (input.attemptedAction === 'RESCIND_CONTRACT') {
    const effectiveNoticeDate = input.rescissionPostmarkDate ?? input.evaluationDate;
    if (effectiveNoticeDate.getTime() > coolingOffEndDate.getTime()) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'CAYMA_STATUTORY_WINDOW_EXPIRED',
        errorMessage:
          'TKHK 6502 Art. 50 Violation: 14-day statutory withdrawal window has expired; penalty-free rescission is rejected.',
        coolingOffEndDate,
        isCoolingOffActive: false,
      };
    }

    const arrivalDate = input.rescissionArrivalDate ?? input.evaluationDate;
    const refundDeadline = new Date(arrivalDate.getTime() + 14 * 24 * 60 * 60 * 1000);
    const notesCount = input.senetNotes ? input.senetNotes.length : 0;
    const paidAmount = input.attemptedPaymentAmount ?? Money.zero(input.contractTotalAmount.currency);

    return {
      allowed: true,
      resolvedStatus: isCoolingOffActive
        ? 'CAYMA_EXERCISED_WITHIN_14D'
        : 'CAYMA_AFTER_UNLOCK_POSTMARKED',
      coolingOffEndDate,
      isCoolingOffActive,
      caymaAfterUnlockReversal: {
        voidSenetCount: notesCount,
        reverseRevenueRequired: true,
        refundMandateAmount: paidAmount,
        refundDeadlineDate: refundDeadline,
        restoreUnitPeriodShare: true,
      },
    };
  }

  // 4. Late-Arriving Cayma Postmarked within 14 Days (CAYMA_AFTER_UNLOCK_POSTMARKED)
  if (
    input.rescissionPostmarkDate &&
    input.rescissionPostmarkDate.getTime() <= coolingOffEndDate.getTime()
  ) {
    // Timely dispatched on or before Day 14!
    const arrivalDate = input.rescissionArrivalDate ?? input.evaluationDate;
    const refundDeadline = new Date(arrivalDate.getTime() + 14 * 24 * 60 * 60 * 1000);
    const notesCount = input.senetNotes ? input.senetNotes.length : 0;
    const paidAmount = input.attemptedPaymentAmount ?? Money.zero(input.contractTotalAmount.currency);

    return {
      allowed: true,
      resolvedStatus: 'CAYMA_AFTER_UNLOCK_POSTMARKED',
      coolingOffEndDate,
      isCoolingOffActive: false,
      caymaAfterUnlockReversal: {
        voidSenetCount: notesCount,
        reverseRevenueRequired: true,
        refundMandateAmount: paidAmount,
        refundDeadlineDate: refundDeadline,
        restoreUnitPeriodShare: true,
      },
    };
  }

  // 4. TKHK Art. 4(5) Nama Yazılı Senet Verification
  if (input.attemptedAction === 'ISSUE_SENET' && input.senetNotes) {
    for (const note of input.senetNotes) {
      if (note.senetType !== 'NAMA_YAZILI' || !note.isCiroEdilemez) {
        return {
          allowed: false,
          resolvedStatus: input.contractStatus,
          errorCode: 'TKHK_ART4_5_EMRE_YAZILI_PROHIBITED',
          errorMessage:
            'TKHK Art. 4(5) Violation: Promissory notes must be strictly NAMA YAZILI with Ciro Edilemez clause. Emre Yazılı notes are prohibited.',
          coolingOffEndDate,
          isCoolingOffActive,
        };
      }
      if (!note.contractNumber || note.sequenceNumber <= 0 || note.totalSequence <= 0) {
        return {
          allowed: false,
          resolvedStatus: input.contractStatus,
          errorCode: 'TKHK_ART4_5_INVALID_SEQUENCE',
          errorMessage:
            'TKHK Art. 4(5) Violation: Note must explicitly state underlying contract number and installment sequence.',
          coolingOffEndDate,
          isCoolingOffActive,
        };
      }
    }
  }

  // 5. TKHK Art. 19 Installment Default Acceleration Guard
  if (input.attemptedAction === 'ACCELERATE_SENET') {
    if (!input.senetNotes || input.senetNotes.length === 0) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'TKHK_ART19_NO_NOTES',
        errorMessage: 'No promissory notes provided for acceleration evaluation.',
        coolingOffEndDate,
        isCoolingOffActive,
      };
    }

    // Must have >= 2 consecutive overdue notes
    let maxConsecutiveOverdue = 0;
    let currentConsecutive = 0;
    let overduePrincipalTotal = Money.zero(input.contractTotalAmount.currency);

    const sortedNotes = [...input.senetNotes].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    for (const n of sortedNotes) {
      if (n.isOverdue) {
        currentConsecutive++;
        if (currentConsecutive > maxConsecutiveOverdue) {
          maxConsecutiveOverdue = currentConsecutive;
        }
        overduePrincipalTotal = overduePrincipalTotal.add(n.noteAmount);
      } else {
        currentConsecutive = 0;
      }
    }

    if (maxConsecutiveOverdue < 2) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'TKHK_ART19_INSUFFICIENT_CONSECUTIVE_DEFAULTS',
        errorMessage: `TKHK Art. 19 Violation: Requires at least 2 consecutive overdue installments (found ${maxConsecutiveOverdue}).`,
        coolingOffEndDate,
        isCoolingOffActive,
        accelerationApproved: false,
      };
    }

    // Must total >= 10% of contract price
    const minOverdueThreshold = input.contractTotalAmount.multiply(new Decimal('0.10'));
    if (overduePrincipalTotal.amount.lessThan(minOverdueThreshold.amount)) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'TKHK_ART19_OVERDUE_AMOUNT_BELOW_10_PERCENT',
        errorMessage: `TKHK Art. 19 Violation: Overdue principal (${overduePrincipalTotal.format()}) is below 10% threshold (${minOverdueThreshold.format()}).`,
        coolingOffEndDate,
        isCoolingOffActive,
        accelerationApproved: false,
      };
    }

    // Must have 30-day written cure notice expired
    if (!input.warningNoticeSentDate) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'TKHK_ART19_WARNING_NOTICE_REQUIRED',
        errorMessage: 'TKHK Art. 19 Violation: Mandatory 30-day written warning notice has not been issued.',
        coolingOffEndDate,
        isCoolingOffActive,
        accelerationApproved: false,
      };
    }

    const warningElapsedMs = input.evaluationDate.getTime() - input.warningNoticeSentDate.getTime();
    const warningElapsedDays = Math.floor(warningElapsedMs / (24 * 60 * 60 * 1000));
    if (warningElapsedDays < 30) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'TKHK_ART19_WARNING_PERIOD_NOT_EXPIRED',
        errorMessage: `TKHK Art. 19 Violation: 30-day cure period still active (${warningElapsedDays}/30 days elapsed).`,
        coolingOffEndDate,
        isCoolingOffActive,
        accelerationApproved: false,
      };
    }

    return {
      allowed: true,
      resolvedStatus: input.contractStatus,
      coolingOffEndDate,
      isCoolingOffActive,
      accelerationApproved: true,
    };
  }

  // 6. Çark (TS-02) Fair Rotation & Closer-Assist Pairing
  let carkAssignment:
    | { assignedRepId: string; closerRepId?: string | undefined; isAssistedClose: boolean }
    | undefined;
  if (input.repRotationQueue && input.assignedRepId) {
    const queueHead = input.repRotationQueue[0];
    const isHeadAssigned = input.assignedRepId === queueHead;

    if (!isHeadAssigned) {
      return {
        allowed: false,
        resolvedStatus: input.contractStatus,
        errorCode: 'CARK_ROTATION_OUT_OF_ORDER',
        errorMessage: `Çark Violation: Assigned rep "${input.assignedRepId}" is not at the head of the rotation wheel (expected "${queueHead}").`,
        coolingOffEndDate,
        isCoolingOffActive,
      };
    }

    carkAssignment = {
      assignedRepId: input.assignedRepId,
      closerRepId: input.closerRepId,
      isAssistedClose: Boolean(input.closerRepId),
    };
  }

  const resolvedStatus: DevremulkContractStatus = isCoolingOffActive
    ? 'SIGNED_14D_COOLING_OFF_LOCKED'
    : 'ACTIVE_UNLOCKED';

  return {
    allowed: true,
    resolvedStatus,
    coolingOffEndDate,
    isCoolingOffActive,
    carkAssignment,
  };
}

// =============================================================================
// 4. Multi-Concept POS Wristband Wallet & FEFO / Weighted-Avg WMS Engine
// =============================================================================

export interface WristbandSpendInput {
  readonly wristbandId: string;
  readonly currentWristbandBalance: Money;
  readonly requestedSpendAmount: Money;
  readonly outletVknId: string;
  readonly outletType: 'FNB' | 'SPA' | 'RETAIL' | 'RECREATION';
  readonly isAlcoholicItem: boolean;
  readonly guestBirthDate?: Date;
  readonly transactionTimestamp: Date;
  readonly isOfflineTransaction: boolean;
  readonly priorOfflineSpendAmount?: Money;
}

export interface WristbandSpendResult {
  readonly approved: boolean;
  readonly remainingWristbandBalance: Money;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly liabilityReductionAmount: Money;
  readonly outletVknId: string;
}

export interface InventoryLot {
  readonly lotId: string;
  readonly skuCode: string;
  readonly quantityOnHand: Quantity;
  readonly expiryDate: Date;
  readonly receivedDate: Date;
  readonly unitCostPrice: Money;
}

export interface FefoPickResult {
  readonly fullyFulfilled: boolean;
  readonly pickedLots: Array<{
    readonly lotId: string;
    readonly quantityPicked: Quantity;
    readonly expiryDate: Date;
    readonly unitCostPrice: Money;
  }>;
  readonly unfulfilledQuantity: Quantity;
  readonly movingWeightedAverageCost: Money;
}

export interface ButcherySubCutSpec {
  readonly subCutCode: string;
  readonly name: string;
  readonly yieldedWeightKg: Decimal | string | number;
  readonly marketValueMultiplier: Decimal | string | number;
}

export interface ButcheryCarcassYieldInput {
  readonly carcassLotId: string;
  readonly totalCarcassPurchaseCost: Money;
  readonly subCuts: readonly ButcherySubCutSpec[];
}

export interface ButcheryAllocatedSubCut {
  readonly subCutCode: string;
  readonly name: string;
  readonly weightKg: Decimal;
  readonly allocatedUnitCostMoney: Money;
  readonly allocatedSubCutTotalCostMoney: Money;
}

export interface ButcheryCarcassYieldResult {
  readonly carcassLotId: string;
  readonly totalAllocatedCostMoney: Money;
  readonly allocatedSubCuts: readonly ButcheryAllocatedSubCut[];
  readonly residualKurus: bigint;
}

/**
 * Validates POS wristband spend:
 * - Checks stored-value balance
 * - Enforces TAPDK alcohol age guard (>= 216 completed months / 18 years)
 * - Enforces retail take-out alcohol hours (22:00 - 06:00 restricted for retail outlets)
 * - Enforces 250 TRY offline floor escrow limit
 */
export function evaluateWristbandSpend(input: WristbandSpendInput): WristbandSpendResult {
  // 1. TAPDK Alcohol Age Guard
  if (input.isAlcoholicItem) {
    if (!input.guestBirthDate) {
      return {
        approved: false,
        remainingWristbandBalance: input.currentWristbandBalance,
        errorCode: 'TAPDK_AGE_UNKNOWN',
        errorMessage: 'TAPDK Guard: Age verification mandatory for alcoholic beverage spend.',
        liabilityReductionAmount: Money.zero(input.currentWristbandBalance.currency),
        outletVknId: input.outletVknId,
      };
    }

    const birth = input.guestBirthDate;
    const nowTrt = new Date(input.transactionTimestamp.getTime() + 3 * 3600_000);
    const completedMonths =
      (nowTrt.getUTCFullYear() - birth.getUTCFullYear()) * 12 +
      (nowTrt.getUTCMonth() - birth.getUTCMonth()) -
      (nowTrt.getUTCDate() < birth.getUTCDate() ? 1 : 0);

    if (completedMonths < 216) {
      return {
        approved: false,
        remainingWristbandBalance: input.currentWristbandBalance,
        errorCode: 'TAPDK_MINORS_ALCOHOL_PROHIBITED',
        errorMessage: `TAPDK Guard: Guest is under 18 years of age (${completedMonths} completed months). Alcohol sales prohibited.`,
        liabilityReductionAmount: Money.zero(input.currentWristbandBalance.currency),
        outletVknId: input.outletVknId,
      };
    }

    // Check retail take-out alcohol hours (22:00 to 06:00 in Europe/Istanbul Turkish statutory time)
    if (input.outletType === 'RETAIL') {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Istanbul',
        hour: 'numeric',
        hour12: false,
      }).format(input.transactionTimestamp);
      const hour = parseInt(hourStr, 10) % 24;
      if (hour >= 22 || hour < 6) {
        return {
          approved: false,
          remainingWristbandBalance: input.currentWristbandBalance,
          errorCode: 'TAPDK_RETAIL_NIGHT_HOURS_PROHIBITED',
          errorMessage: 'TAPDK Guard: Retail takeaway alcohol sales prohibited between 22:00 and 06:00.',
          liabilityReductionAmount: Money.zero(input.currentWristbandBalance.currency),
          outletVknId: input.outletVknId,
        };
      }
    }
  }

  // 2. Offline floor escrow limit: 250 TRY
  if (input.isOfflineTransaction) {
    const offlineFloorLimit = Money.from(250, 'TRY');
    const priorOffline = input.priorOfflineSpendAmount ?? Money.zero('TRY');
    const totalOfflineAttempted = priorOffline.add(input.requestedSpendAmount);

    if (totalOfflineAttempted.amount.greaterThan(offlineFloorLimit.amount)) {
      return {
        approved: false,
        remainingWristbandBalance: input.currentWristbandBalance,
        errorCode: 'OFFLINE_FLOOR_LIMIT_EXCEEDED',
        errorMessage: `Offline floor escrow limit of 250 TRY exceeded (attempted ${totalOfflineAttempted.format()}). Connect terminal online.`,
        liabilityReductionAmount: Money.zero(input.currentWristbandBalance.currency),
        outletVknId: input.outletVknId,
      };
    }
  }

  // 3. Balance verification
  if (input.requestedSpendAmount.amount.greaterThan(input.currentWristbandBalance.amount)) {
    return {
      approved: false,
      remainingWristbandBalance: input.currentWristbandBalance,
      errorCode: 'INSUFFICIENT_WRISTBAND_BALANCE',
      errorMessage: `Insufficient wristband balance (${input.currentWristbandBalance.format()}) for spend ${input.requestedSpendAmount.format()}.`,
      liabilityReductionAmount: Money.zero(input.currentWristbandBalance.currency),
      outletVknId: input.outletVknId,
    };
  }

  const newBalance = input.currentWristbandBalance.subtract(input.requestedSpendAmount);

  return {
    approved: true,
    remainingWristbandBalance: newBalance,
    liabilityReductionAmount: input.requestedSpendAmount,
    outletVknId: input.outletVknId,
  };
}

/**
 * Executes Physical FEFO (First-Expired, First-Out) lot picking.
 * Orders lots strictly by expiryDate ascending, then receivedDate ascending.
 * Computes Moving Weighted Average inventory valuation across picked lots (zero LIFO).
 */
export function executeFefoLotPick(
  requestedQuantity: Quantity,
  availableLots: readonly InventoryLot[],
): FefoPickResult {
  // Strict FEFO ordering: earliest expiry date first
  const sortedLots = [...availableLots].sort((a, b) => {
    const expiryDiff = a.expiryDate.getTime() - b.expiryDate.getTime();
    if (expiryDiff !== 0) return expiryDiff;
    return a.receivedDate.getTime() - b.receivedDate.getTime();
  });

  let remainingToPick = requestedQuantity;
  const pickedLots: FefoPickResult['pickedLots'] = [];
  const currency = availableLots[0]?.unitCostPrice.currency ?? 'TRY';

  let totalCostDec = new Decimal(0);
  let totalPickedQtyDec = new Decimal(0);

  for (const lot of sortedLots) {
    if (remainingToPick.isZero()) break;
    if (lot.quantityOnHand.isZero()) continue;

    const available = lot.quantityOnHand;
    const pickQty = available.amount.greaterThan(remainingToPick.amount)
      ? remainingToPick
      : available;

    pickedLots.push({
      lotId: lot.lotId,
      quantityPicked: pickQty,
      expiryDate: lot.expiryDate,
      unitCostPrice: lot.unitCostPrice,
    });

    const lotCostDec = pickQty.amount.times(lot.unitCostPrice.amount);
    totalCostDec = totalCostDec.plus(lotCostDec);
    totalPickedQtyDec = totalPickedQtyDec.plus(pickQty.amount);

    remainingToPick = remainingToPick.subtract(pickQty);
  }

  let movingWeightedAverageCost = Money.zero(currency);
  if (totalPickedQtyDec.greaterThan(0)) {
    const avgUnitCostDec = totalCostDec.dividedBy(totalPickedQtyDec);
    movingWeightedAverageCost = Money.from(avgUnitCostDec, currency);
  }

  return {
    fullyFulfilled: remainingToPick.isZero(),
    pickedLots,
    unfulfilledQuantity: remainingToPick,
    movingWeightedAverageCost,
  };
}

/**
 * Butchery Carcass Yield & Sub-Cut Cost Allocation (WMS-06).
 * Proportionally allocates parent carcass purchase cost (C_total) to yielded sub-cuts
 * based on relative market value multipliers:
 *   Allocated Unit Cost(i) = (C_total * m_i) / sum_j(w_j * m_j)
 * Guarantees zero residual kuruş identity balance.
 */
export function allocateButcheryCarcassYieldCost(
  input: ButcheryCarcassYieldInput,
): ButcheryCarcassYieldResult {
  const currency = input.totalCarcassPurchaseCost.currency;
  const totalCarcassCost = input.totalCarcassPurchaseCost;

  // 1. Calculate denominator: sum_j (w_j * m_j)
  let denominator = new Decimal(0);
  const parsedSubCuts = input.subCuts.map((sc) => {
    const weightKg = toDecimal(sc.yieldedWeightKg);
    const multiplier = toDecimal(sc.marketValueMultiplier);
    const weightXMult = weightKg.times(multiplier);
    denominator = denominator.plus(weightXMult);
    return {
      subCutCode: sc.subCutCode,
      name: sc.name,
      weightKg,
      multiplier,
      weightXMult,
    };
  });

  if (denominator.isZero()) {
    throw new Error('Total weighted market value denominator cannot be zero in butchery cost allocation.');
  }

  // 2. Compute kuruş waterfall shares using weights = weightXMult
  const weights = parsedSubCuts.map((sc) => sc.weightXMult);
  const allocatedTotals = allocateKurusWaterfall(totalCarcassCost, weights);

  const allocatedSubCuts: ButcheryAllocatedSubCut[] = [];
  for (let i = 0; i < parsedSubCuts.length; i++) {
    const sc = parsedSubCuts[i]!;
    const lineTotal = allocatedTotals[i]!;
    const unitCostMoney = sc.weightKg.greaterThan(0)
      ? Money.from(lineTotal.amount.dividedBy(sc.weightKg), currency)
      : Money.zero(currency);

    allocatedSubCuts.push({
      subCutCode: sc.subCutCode,
      name: sc.name,
      weightKg: sc.weightKg,
      allocatedUnitCostMoney: unitCostMoney,
      allocatedSubCutTotalCostMoney: lineTotal,
    });
  }

  // Verify identity: sum(subCut totals) === totalCarcassCost
  const allocatedSumKurus = allocatedTotals.reduce((acc, m) => acc + m.toKurus(), 0n);
  const expectedKurus = totalCarcassCost.toKurus();
  const residualKurus = expectedKurus - allocatedSumKurus;

  return {
    carcassLotId: input.carcassLotId,
    totalAllocatedCostMoney: Money.fromKurus(allocatedSumKurus, currency),
    allocatedSubCuts,
    residualKurus,
  };
}
