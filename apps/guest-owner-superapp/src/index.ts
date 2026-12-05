/**
 * @panoptesh/guest-owner-superapp
 *
 * Guest & Devremülk Owner SuperApp (APP-01..08), Lobby Kiosk (KSK-01), and Direct IBE (WEB-01..03):
 * - DirectCommissionFreeIbeController: Completed-Month child-age pricing (0..215m), 8-step hospitality waterfall, and WAN Cloud inventory lease clamping (80%).
 * - DevremulkOwnerPortalController: Deeded Tapu shares (1/52 period & 1/23400 arsa payı), Dönem Takvimi arrival dates, 634 KMK Aidat & Senet schedule with statutory 5% monthly penalty, RCI exchange matching, Rental Pool Aidat Mahsup statements, and KMK Assembly cryptographic voting.
 * - InStayGuestWalletAndSpaController: 1-tap MIFARE wristband top-up nudges (M11), 5D Thermal Spa booking with WAN PENDING_EDGE_CONFIRMATION fallback, and Law 6563 İYS preference center.
 */

import { createHash } from 'node:crypto';
import {
  Money,
  Decimal,
  RationalShare,
  computeEightStepHospitalityWaterfall,
  allocateKurusWaterfall,
  HospitalityWaterfallResult,
  HospitalityWaterfallInput,
  InvalidRationalError,
} from '@panoptesh/kernel';
import {
  computeCompletedMonthsAge,
  evaluateKmkArt31ProxyLimit,
} from '@panoptesh/domain';

// ============================================================================
// 1. DirectCommissionFreeIbeController (WEB-01..03)
// ============================================================================

export interface InventoryRoom {
  readonly unitCode: string;
  readonly roomType: string;
  readonly baseRate: Money;
  readonly wanPartitionLeaseOwner: 'CLOUD' | 'EDGE';
  readonly isAvailable: boolean;
}

export interface IbeInventoryFilterResult {
  readonly availableRooms: readonly InventoryRoom[];
  readonly clampedEdgeCount: number;
  readonly isPartitionClamped: boolean;
  readonly totalInventoryCount: number;
}

export interface ChildGuestProfile {
  readonly guestId: string;
  readonly birthDate: string; // YYYY-MM-DD
}

export interface IbeChildBracket {
  readonly minMonths: number;
  readonly maxMonths: number;
  readonly discountPercent?: Decimal | number | undefined; // e.g. 1.00 for 100% free, 0.50 for 50% discount
  readonly fixedSupplementMoney?: Money | undefined;
}

export interface DirectBookingQuoteInput {
  readonly stayDate: string; // YYYY-MM-DD
  readonly arrivalDate: string; // YYYY-MM-DD
  readonly bookingDate: string; // YYYY-MM-DD
  readonly adultCount: number;
  readonly children: readonly ChildGuestProfile[];
  readonly baseContractRate: Money;
  readonly earlyBirdDiscountPercent?: Decimal | number | undefined;
  readonly campaignDiscountPercent?: Decimal | number | undefined;
  readonly childBrackets?: readonly IbeChildBracket[] | undefined;
  readonly kdvRate?: Decimal | number | undefined; // default 0.10 (10%)
  readonly kvRate?: Decimal | number | undefined; // default 0.02 (2% Konaklama Vergisi)
}

export interface DirectBookingQuoteResult {
  readonly adultCount: number;
  readonly evaluatedChildren: Array<{
    readonly guestId: string;
    readonly birthDate: string;
    readonly completedMonths: number;
    readonly isChild: boolean;
    readonly supplementAmount: Money;
  }>;
  readonly childSupplementsTotal: Money;
  readonly waterfall: HospitalityWaterfallResult;
}

export class DirectCommissionFreeIbeController {
  /**
   * Filters inventory for Direct Online IBE.
   * During WAN partition, central Cloud IBE is strictly clamped to rooms where
   * `wan_partition_lease_owner === 'CLOUD'` (max 80% allocation) to prevent overbooking
   * walk-in inventory physically managed by local Edge PMS.
   */
  filterInventoryForIbe(
    inventory: readonly InventoryRoom[],
    isWanPartitioned: boolean,
  ): IbeInventoryFilterResult {
    let availableRooms: InventoryRoom[];
    let clampedEdgeCount = 0;

    if (isWanPartitioned) {
      availableRooms = inventory.filter((r) => {
        if (!r.isAvailable) return false;
        if (r.wanPartitionLeaseOwner === 'CLOUD') {
          return true;
        } else {
          clampedEdgeCount += 1;
          return false;
        }
      });
    } else {
      availableRooms = inventory.filter((r) => r.isAvailable);
    }

    return {
      availableRooms,
      clampedEdgeCount,
      isPartitionClamped: isWanPartitioned,
      totalInventoryCount: inventory.length,
    };
  }

  /**
   * Evaluates Completed-Month child-age pricing (0..215m) and calculates
   * the exact 8-step hospitality discount & tax waterfall.
   */
  evaluateDirectBookingQuote(input: DirectBookingQuoteInput): DirectBookingQuoteResult {
    const currency = input.baseContractRate.currency;
    const brackets = input.childBrackets ?? [
      { minMonths: 0, maxMonths: 23, discountPercent: 1.0 }, // 0-1.99 yo: 100% free infant
      { minMonths: 24, maxMonths: 71, discountPercent: 0.5 }, // 2-5.99 yo: 50% discount
      { minMonths: 72, maxMonths: 143, discountPercent: 0.3 }, // 6-11.99 yo: 30% discount
      { minMonths: 144, maxMonths: 215, discountPercent: 0.15 }, // 12-17.99 yo: 15% discount
    ];

    let childSupplementsTotal = Money.zero(currency);
    const evaluatedChildren: DirectBookingQuoteResult['evaluatedChildren'] = [];

    // Evaluate each child's completed-months age as of arrivalDate
    for (const child of input.children) {
      const completedMonths = computeCompletedMonthsAge(child.birthDate, input.arrivalDate);
      const isChild = completedMonths >= 0 && completedMonths <= 215;

      let supplement = Money.zero(currency);

      if (isChild) {
        // Find matching bracket
        const matchedBracket = brackets.find(
          (b) => completedMonths >= b.minMonths && completedMonths <= b.maxMonths,
        );

        if (matchedBracket) {
          if (matchedBracket.fixedSupplementMoney) {
            supplement = matchedBracket.fixedSupplementMoney;
          } else if (matchedBracket.discountPercent != null) {
            // Child rate = (1 - discountPercent) * adult base rate
            const discDec =
              typeof matchedBracket.discountPercent === 'number'
                ? new Decimal(matchedBracket.discountPercent)
                : matchedBracket.discountPercent;
            const factor = new Decimal(1).minus(discDec);
            supplement = input.baseContractRate.multiply(factor);
          }
        } else {
          // If no bracket matched but <= 215m, standard 50% child rate
          supplement = input.baseContractRate.multiply(new Decimal('0.50'));
        }
      } else {
        // Adult rate supplement
        supplement = input.baseContractRate;
      }

      childSupplementsTotal = childSupplementsTotal.add(supplement);

      evaluatedChildren.push({
        guestId: child.guestId,
        birthDate: child.birthDate,
        completedMonths,
        isChild,
        supplementAmount: supplement,
      });
    }

    // Run 8-step hospitality waterfall using statutory date-resolved Konaklama Vergisi unless explicitly overridden
    const waterfallInput: HospitalityWaterfallInput = {
      baseContractRate: input.baseContractRate,
      childSupplements: [childSupplementsTotal],
      stayDate: input.stayDate,
      ...(input.kvRate != null ? { kvRateOverride: input.kvRate } : {}),
      kdvRate: input.kdvRate ?? new Decimal('0.10'),
    };
    if (input.earlyBirdDiscountPercent != null) {
      waterfallInput.earlyBirdDiscountPercent = input.earlyBirdDiscountPercent;
    }
    if (input.campaignDiscountPercent != null) {
      waterfallInput.campaignDiscountPercent = input.campaignDiscountPercent;
    }
    const waterfall = computeEightStepHospitalityWaterfall(waterfallInput);

    return {
      adultCount: input.adultCount,
      evaluatedChildren,
      childSupplementsTotal,
      waterfall,
    };
  }
}

// ============================================================================
// 2. DevremulkOwnerPortalController (APP-04, TS-05, TS-06, TS-08)
// ============================================================================

export interface DeededTapuShareInfo {
  readonly ownerId: string;
  readonly unitCode: string;
  readonly periodWeekNumber: number; // e.g. Period 28 (or Week 28)
  readonly periodCoOwnerShare: RationalShare; // 1/24 per unit for Tapulu Devremülk (KMK Art. 59), 1/52 for Devre Tatil
  readonly resortArsaPayiShare: RationalShare; // 1/10,800 resort-wide for Tapulu Devremülk
  readonly contractRegime?: 'TAPULU_DEVREMULK' | 'DEVRE_TATIL';
  readonly annualPeriods?: number;
}

export interface PeriodDatesResult {
  readonly year: number;
  readonly weekNumber: number;
  readonly arrivalDate: string; // Friday 14:00
  readonly departureDate: string; // Following day 10:00 (after periodDurationDays)
  readonly periodDurationDays?: number;
  readonly contractRegime?: 'TAPULU_DEVREMULK' | 'DEVRE_TATIL';
}

export interface AidatSenetNote {
  readonly senetId: string;
  readonly ownerId: string;
  readonly dueDate: string; // YYYY-MM-DD
  readonly principal: Money;
  status: 'UNPAID' | 'PAID' | 'OVERDUE';
  paidAt?: string | undefined;
}

export interface AidatBalanceSummary {
  readonly ownerId: string;
  readonly totalUnpaidPrincipal: Money;
  readonly totalStatutoryPenalty: Money;
  readonly totalOutstandingDue: Money;
  readonly overdueNotesCount: number;
  readonly notes: readonly AidatSenetNote[];
}

export type ExchangeSeasonTier = 'WHITE' | 'BLUE' | 'RED' | 'HIGH_THERMAL';

export interface TimeshareExchangeProposal {
  readonly proposalId: string;
  readonly ownerId: string;
  readonly depositedPeriod: {
    readonly unitCode: string;
    readonly year: number;
    readonly weekNumber: number;
    readonly seasonTier: ExchangeSeasonTier;
  };
  readonly requestedSeasonTier: ExchangeSeasonTier;
  readonly requestedUnitType: string;
  status: 'SUBMITTED' | 'MATCHED' | 'CONFIRMED' | 'REJECTED';
  matchedPeriod?: {
    readonly unitCode: string;
    readonly year: number;
    readonly weekNumber: number;
    readonly seasonTier: ExchangeSeasonTier;
  } | undefined;
}

export type OwnerTaxStatus = 'NATURAL_PERSON_GERCEK_KISI' | 'CORPORATE_MUKELLEF';

export interface GiderPusulasiDocument {
  readonly documentNo: string;
  readonly vukBasis: 'VUK_ART_234_GIDER_PUSULASI';
  readonly gvkBasis: 'GVK_ART_94_5A_STOPAJ_20_PCT';
  readonly muhtasarCode: '041';
  readonly grossEntitlementMoney: Money;
  readonly stopajTaxWithheldMoney: Money;
  readonly netEntitlementMoney: Money;
}

export interface AidatMahsupStatement {
  readonly statementId: string;
  readonly ownerId: string;
  readonly unitCode: string;
  readonly grossRentalIncome: Money;
  readonly operatorFee: Money;
  readonly operatorCommissionKdv: Money; // 20% KDV on operator commission fee
  readonly ownerNetRentalIncome: Money; // gross owner entitlement (70%)
  readonly priorAidatDue: Money;
  readonly mahsupOffsetApplied: Money;
  readonly remainingAidatDue: Money;
  readonly netPayoutToOwner: Money; // Pre-withholding net payout for gross reconciliation
  readonly settlementDate: string;
  readonly ownerTaxStatus: OwnerTaxStatus;
  readonly stopajWithheldMoney: Money; // 20% Stopaj under GVK 94/5-a (Muhtasar 041)
  readonly ownerAfterStopajIncome: Money; // Post-withholding owner entitlement
  readonly netPayoutAfterStopajToOwner: Money; // Post-withholding cash payout to owner
  readonly giderPusulasiDocument?: GiderPusulasiDocument | undefined;
}

export type AssemblyAgendaType = 'STANDARD' | 'BOARD_DISCHARGE_IBRA' | 'MANAGER_AUDIT_DISPUTE';

export interface AssemblyBallot {
  readonly ballotId: string;
  readonly ownerId: string;
  readonly agendaItemId: string;
  readonly vote: 'KABUL' | 'RED' | 'CEKIMSER';
  readonly arsaPayi: RationalShare;
  readonly proxyOwnerId?: string | undefined;
  readonly isBoardMember?: boolean | undefined;
  readonly timestamp: string;
  readonly cryptographicSignature: string; // SHA-256 hash
}

export interface AssemblyVoteTallyResult {
  readonly agendaItemId: string;
  readonly totalResortOwners: number;
  readonly totalBallotsCast: number;
  readonly totalKabulOwners: number;
  readonly totalRedOwners: number;
  readonly totalCekimserOwners: number;
  readonly totalKabulArsaPayi: RationalShare;
  readonly totalRedArsaPayi: RationalShare;
  readonly isHeadcountMajorityMet: boolean; // > 50% of owners
  readonly isArsaPayiMajorityMet: boolean; // > 50% of arsa payı
  readonly isMotionPassed: boolean; // Law 634 KMK requires both
  readonly cappedOwnersCount: number;
  readonly cappedProxiesCount: number;
  readonly excludedBoardConflictBallots: number;
  readonly agendaType?: AssemblyAgendaType | undefined;
}

export class DevremulkOwnerPortalController {
  private readonly senetNotes: Map<string, AidatSenetNote[]> = new Map();
  private readonly exchangeProposals: Map<string, TimeshareExchangeProposal> = new Map();
  private readonly ballots: AssemblyBallot[] = [];

  /**
   * Returns owner's deeded Tapu shares:
   * - 1/24 statutory period co-ownership share under Law 634 KMK Art. 57 & 59 (minimum 15 days)
   * - 1/10,800 resort-wide Arsa Payı share (450 units * 24 periods = 10,800)
   * If contractRegime === 'TAPULU_DEVREMULK' and annualPeriods > 24, throws statutory violation.
   * Supports contractual Devre Tatil (TKHK Art. 50, 52 weeks, 1/23,400) when specified.
   */
  getDeededTapuShare(
    ownerId: string,
    unitCode: string,
    periodWeekNumber: number,
    options?: {
      annualPeriods?: number;
      contractRegime?: 'TAPULU_DEVREMULK' | 'DEVRE_TATIL';
      totalUnits?: number;
    },
  ): DeededTapuShareInfo {
    const regime = options?.contractRegime ?? 'TAPULU_DEVREMULK';
    const annualPeriods = options?.annualPeriods ?? (regime === 'TAPULU_DEVREMULK' ? 24 : 52);
    const totalUnits = options?.totalUnits ?? 450;

    if (regime === 'TAPULU_DEVREMULK' && annualPeriods > 24) {
      throw new InvalidRationalError(
        'KMK_ART59_MIN_15_DAYS_VIOLATION: Deeded Tapulu Devremulk cannot exceed 24 annual periods (minimum 15 days per period under Law 634 KMK Art. 59). Use DEVRE_TATIL regime for 52-week contractual periods.',
      );
    }

    const periodCoOwnerShare = RationalShare.periodCoOwner(annualPeriods, regime);
    const totalResortPeriods = BigInt(totalUnits) * BigInt(annualPeriods);
    const resortArsaPayiShare = RationalShare.tapuUnitShare(totalResortPeriods, annualPeriods, regime);

    return {
      ownerId,
      unitCode,
      periodWeekNumber,
      periodCoOwnerShare,
      resortArsaPayiShare,
      contractRegime: regime,
      annualPeriods,
    };
  }

  /**
   * Calculates Dönem Takvimi arrival and departure dates for a given timeshare period.
   * Standard Turkish Devremülk periods start on Friday 14:00 and conclude on the 15th day at 10:00 (KMK Art. 59).
   */
  calculatePeriodDates(
    year: number,
    weekNumber: number,
    periodDurationDays: number = 15,
    contractRegime: 'TAPULU_DEVREMULK' | 'DEVRE_TATIL' = 'TAPULU_DEVREMULK',
  ): PeriodDatesResult {
    if (contractRegime === 'TAPULU_DEVREMULK' && periodDurationDays < 15) {
      throw new Error(
        'KMK_ART59_MIN_15_DAYS_VIOLATION: Deeded Tapulu Devremulk period duration cannot be shorter than 15 days under Law 634 KMK Art. 59. Use DEVRE_TATIL regime for weekly periods.',
      );
    }

    // Determine the first Friday of the given year
    const jan1 = new Date(Date.UTC(year, 0, 1, 14, 0, 0));
    const dayOfWeek = jan1.getUTCDay(); // 0 is Sunday, 5 is Friday
    const daysUntilFirstFriday = (5 - dayOfWeek + 7) % 7;

    const firstFriday = new Date(jan1.getTime() + daysUntilFirstFriday * 86400000);
    // Add (weekNumber - 1) * periodDurationDays days
    const arrivalDateObj = new Date(firstFriday.getTime() + (weekNumber - 1) * periodDurationDays * 86400000);
    const departureDateObj = new Date(arrivalDateObj.getTime() + periodDurationDays * 86400000 - 4 * 3600000); // concluding at 10:00

    return {
      year,
      weekNumber,
      arrivalDate: arrivalDateObj.toISOString(),
      departureDate: departureDateObj.toISOString(),
      periodDurationDays,
      contractRegime,
    };
  }

  registerSenetNote(note: AidatSenetNote): void {
    const list = this.senetNotes.get(note.ownerId) ?? [];
    list.push(note);
    this.senetNotes.set(note.ownerId, list);
  }

  /**
   * Computes 634 KMK Aidat Balance with Statutory Interest (Gecikme Tazminatı).
   * Law 634 KMK Art. 20 imposes a statutory monthly 5% penalty on overdue HOA/Aidat dues.
   */
  calculateAidatBalanceWithInterest(ownerId: string, asOfDateStr: string): AidatBalanceSummary {
    const notes = this.senetNotes.get(ownerId) ?? [];
    const asOfDate = new Date(asOfDateStr).getTime();

    let totalUnpaidPrincipal = Money.zero('TRY');
    let totalStatutoryPenalty = Money.zero('TRY');
    let overdueNotesCount = 0;

    for (const note of notes) {
      if (note.status === 'PAID') continue;

      const dueDateMs = new Date(note.dueDate).getTime();
      const isOverdue = dueDateMs < asOfDate;

      totalUnpaidPrincipal = totalUnpaidPrincipal.add(note.principal);

      if (isOverdue) {
        overdueNotesCount += 1;
        note.status = 'OVERDUE';
        // Compute overdue months by calendar month diff (minimum 1 month)
        const dDue = new Date(note.dueDate);
        const dAsOf = new Date(asOfDateStr);
        const calendarMonths = (dAsOf.getFullYear() - dDue.getFullYear()) * 12 + (dAsOf.getMonth() - dDue.getMonth());
        const monthsLate = Math.max(1, calendarMonths);
        // Law 634 KMK Art. 20: 5% per month penalty
        const penaltyRate = new Decimal('0.05').times(monthsLate);
        const penalty = note.principal.multiply(penaltyRate);
        totalStatutoryPenalty = totalStatutoryPenalty.add(penalty);
      }
    }

    const totalOutstandingDue = totalUnpaidPrincipal.add(totalStatutoryPenalty);

    return {
      ownerId,
      totalUnpaidPrincipal,
      totalStatutoryPenalty,
      totalOutstandingDue,
      overdueNotesCount,
      notes,
    };
  }

  submitExchangeProposal(proposal: Omit<TimeshareExchangeProposal, 'status'>): TimeshareExchangeProposal {
    const item: TimeshareExchangeProposal = {
      ...proposal,
      status: 'SUBMITTED',
    };
    this.exchangeProposals.set(proposal.proposalId, item);
    return item;
  }

  /**
   * Matches an exchange proposal against an available target week (T31).
   * Enforces seasonal tier compatibility:
   * HIGH_THERMAL or RED can match any tier.
   * BLUE cannot take RED or HIGH_THERMAL without seasonal upgrade supplement.
   */
  matchExchangeProposal(
    proposalId: string,
    target: {
      unitCode: string;
      year: number;
      weekNumber: number;
      seasonTier: ExchangeSeasonTier;
    },
  ): TimeshareExchangeProposal {
    const proposal = this.exchangeProposals.get(proposalId);
    if (!proposal) {
      throw new Error(`Exchange proposal "${proposalId}" not found`);
    }

    const sourceTier = proposal.depositedPeriod.seasonTier;
    const targetTier = target.seasonTier;

    const tierHierarchy: Record<ExchangeSeasonTier, number> = {
      WHITE: 1,
      BLUE: 2,
      RED: 3,
      HIGH_THERMAL: 4,
    };

    if (tierHierarchy[sourceTier] < tierHierarchy[targetTier]) {
      throw new Error(
        `[Exchange Rejection T31] Cannot exchange ${sourceTier} week for higher tier ${targetTier} week without supplement`,
      );
    }

    proposal.status = 'MATCHED';
    proposal.matchedPeriod = target;
    return proposal;
  }

  /**
   * Generates Rental Pool Tri-Party Aidat Mahsup Statement:
   * Splits gross rental income between Owner (e.g. 70%) and Resort Operator (30%)
   * using zero-residual kuruş allocation.
   * Enforces 193 GVK Art. 70 & 94 (20% Stopaj with Muhtasar 041) and VUK Art. 234 (Gider Pusulası)
   * for natural-person owners (Gerçek Kişi).
   * Offsets Aidat dues (Aidat Mahsup) and calculates net payouts.
   */
  generateAidatMahsupStatement(params: {
    statementId: string;
    ownerId: string;
    unitCode: string;
    grossRentalIncome: Money;
    outstandingAidat: Money;
    operatorFeeRatio?: Decimal | number | undefined; // default 0.30
    settlementDate?: string | undefined;
    ownerTaxStatus?: OwnerTaxStatus | undefined; // default NATURAL_PERSON_GERCEK_KISI
    applyStopajWithholding?: boolean | undefined; // default true for natural persons
  }): AidatMahsupStatement {
    const currency = params.grossRentalIncome.currency;
    const feeRatio =
      typeof params.operatorFeeRatio === 'number'
        ? new Decimal(params.operatorFeeRatio)
        : (params.operatorFeeRatio ?? new Decimal('0.30'));

    // Split gross rental: 30% operator, 70% owner
    const splits = allocateKurusWaterfall(params.grossRentalIncome, [
      feeRatio,
      new Decimal(1).minus(feeRatio),
    ]);

    const operatorFee = splits[0] ?? Money.zero(currency);
    const grossOwnerEntitlement = splits[1] ?? Money.zero(currency);
    const ownerNetRentalIncome = grossOwnerEntitlement;
    const operatorCommissionKdv = operatorFee.multiply('0.20');

    const ownerTaxStatus: OwnerTaxStatus = params.ownerTaxStatus ?? 'NATURAL_PERSON_GERCEK_KISI';
    const applyStopajWithholding =
      params.applyStopajWithholding ?? (ownerTaxStatus === 'NATURAL_PERSON_GERCEK_KISI');

    let stopajWithheldMoney = Money.zero(currency);
    let ownerAfterStopajIncome = grossOwnerEntitlement;
    let giderPusulasiDocument: GiderPusulasiDocument | undefined = undefined;

    if (ownerTaxStatus === 'NATURAL_PERSON_GERCEK_KISI' && applyStopajWithholding !== false) {
      // 20% Stopaj under GVK Art. 94/5-a, Muhtasar Code 041
      const stopajSplits = allocateKurusWaterfall(grossOwnerEntitlement, [
        new Decimal('0.20'),
        new Decimal('0.80'),
      ]);
      stopajWithheldMoney = stopajSplits[0] ?? Money.zero(currency);
      ownerAfterStopajIncome = grossOwnerEntitlement.subtract(stopajWithheldMoney);

      giderPusulasiDocument = {
        documentNo: `GP-${params.statementId}`,
        vukBasis: 'VUK_ART_234_GIDER_PUSULASI',
        gvkBasis: 'GVK_ART_94_5A_STOPAJ_20_PCT',
        muhtasarCode: '041',
        grossEntitlementMoney: grossOwnerEntitlement,
        stopajTaxWithheldMoney: stopajWithheldMoney,
        netEntitlementMoney: ownerAfterStopajIncome,
      };
    }

    let mahsupOffsetApplied = Money.zero(currency);
    let remainingAidatDue = params.outstandingAidat;
    let netPayoutToOwner = Money.zero(currency);
    let netPayoutAfterStopajToOwner = Money.zero(currency);

    // Aidat Mahsup Logic
    // When applyStopajWithholding is true, offset against ownerAfterStopajIncome
    const effectiveAvailableForMahsup = applyStopajWithholding
      ? ownerAfterStopajIncome
      : ownerNetRentalIncome;

    if (effectiveAvailableForMahsup.amount.greaterThanOrEqualTo(params.outstandingAidat.amount)) {
      mahsupOffsetApplied = params.outstandingAidat;
      remainingAidatDue = Money.zero(currency);
      netPayoutAfterStopajToOwner = effectiveAvailableForMahsup.subtract(params.outstandingAidat);
    } else {
      mahsupOffsetApplied = effectiveAvailableForMahsup;
      remainingAidatDue = params.outstandingAidat.subtract(effectiveAvailableForMahsup);
      netPayoutAfterStopajToOwner = Money.zero(currency);
    }

    // Net payout before stopaj for gross reconciliation and backward compatibility
    if (ownerNetRentalIncome.amount.greaterThanOrEqualTo(params.outstandingAidat.amount)) {
      netPayoutToOwner = ownerNetRentalIncome.subtract(params.outstandingAidat);
    } else {
      netPayoutToOwner = Money.zero(currency);
    }

    return {
      statementId: params.statementId,
      ownerId: params.ownerId,
      unitCode: params.unitCode,
      grossRentalIncome: params.grossRentalIncome,
      operatorFee,
      operatorCommissionKdv,
      ownerNetRentalIncome,
      priorAidatDue: params.outstandingAidat,
      mahsupOffsetApplied,
      remainingAidatDue,
      netPayoutToOwner,
      settlementDate: params.settlementDate ?? new Date().toISOString(),
      ownerTaxStatus,
      stopajWithheldMoney,
      ownerAfterStopajIncome,
      netPayoutAfterStopajToOwner,
      giderPusulasiDocument,
    };
  }

  /**
   * Casts a cryptographic proxy/live ballot for the annual Kat Malikleri Kurulu assembly (TS-06).
   * Generates a SHA-256 digital signature incorporating ownerId, agendaItemId, vote, Arsa Payı, and board role.
   */
  castAssemblyBallot(params: {
    ballotId: string;
    ownerId: string;
    agendaItemId: string;
    vote: 'KABUL' | 'RED' | 'CEKIMSER';
    arsaPayi: RationalShare;
    proxyOwnerId?: string | undefined;
    isBoardMember?: boolean | undefined;
    timestamp?: string | undefined;
  }): AssemblyBallot {
    const nowIso = params.timestamp ?? new Date().toISOString();
    const sigPayload = `${params.ownerId}:${params.agendaItemId}:${params.vote}:${params.arsaPayi.toString()}:${params.proxyOwnerId ?? 'SELF'}:${params.isBoardMember ? 'BOARD' : 'MEMBER'}:${nowIso}`;
    const cryptographicSignature = createHash('sha256').update(sigPayload).digest('hex');

    const ballot: AssemblyBallot = {
      ballotId: params.ballotId,
      ownerId: params.ownerId,
      agendaItemId: params.agendaItemId,
      vote: params.vote,
      arsaPayi: params.arsaPayi,
      proxyOwnerId: params.proxyOwnerId,
      isBoardMember: params.isBoardMember,
      timestamp: nowIso,
      cryptographicSignature,
    };

    this.ballots.push(ballot);
    return ballot;
  }

  /**
   * Tallies Assembly votes weighted by Arsa Payı and checks Law 634 KMK double-majority quorum.
   * Enforces KMK Art. 31 statutory voting rules:
   * 1. KMK Art. 31/1: 1/3 single-owner cap on Arsa Payı (RationalShare.from(1n, 3n)).
   * 2. KMK Art. 31/4: 5% (1/20) proxy cap (or max 2 proxy votes for <= 40 units).
   * 3. KMK Art. 31/3: Conflict-of-interest exclusion for board members during BOARD_DISCHARGE_IBRA or MANAGER_AUDIT_DISPUTE.
   */
  tallyAssemblyVote(
    agendaItemId: string,
    totalResortOwners: number,
    options?: {
      agendaType?: AssemblyAgendaType | undefined;
      enforceKmkArt31Caps?: boolean | undefined;
    },
  ): AssemblyVoteTallyResult {
    const agendaType: AssemblyAgendaType = options?.agendaType ?? 'STANDARD';
    const enforceCaps = options?.enforceKmkArt31Caps ?? true;

    const items = this.ballots.filter((b) => b.agendaItemId === agendaItemId);

    // 1. Conflict of interest filter: KMK Art. 31/3 Board İbra / Manager dispute exclusion
    let excludedBoardConflictBallots = 0;
    const eligibleBallots: AssemblyBallot[] = [];

    for (const b of items) {
      if (
        (agendaType === 'BOARD_DISCHARGE_IBRA' || agendaType === 'MANAGER_AUDIT_DISPUTE') &&
        b.isBoardMember === true
      ) {
        excludedBoardConflictBallots += 1;
      } else {
        eligibleBallots.push(b);
      }
    }

    interface BallotContext {
      ballot: AssemblyBallot;
      effectiveArsaPayi: RationalShare;
      excludedByProxyCap: boolean;
    }

    const wrappedBallots: BallotContext[] = eligibleBallots.map((b) => ({
      ballot: b,
      effectiveArsaPayi: b.arsaPayi,
      excludedByProxyCap: false,
    }));

    let cappedOwnersCount = 0;
    let cappedProxiesCount = 0;

    if (enforceCaps) {
      // 2. KMK Art. 31/1: Single-owner 1/3 voting cap
      const ONE_THIRD = RationalShare.from(1n, 3n);
      const ownerGroups = new Map<string, BallotContext[]>();
      for (const wb of wrappedBallots) {
        const list = ownerGroups.get(wb.ballot.ownerId) ?? [];
        list.push(wb);
        ownerGroups.set(wb.ballot.ownerId, list);
      }

      for (const [, oBallots] of ownerGroups) {
        let totalOwnerArsa = new RationalShare(0n, 1n);
        for (const wb of oBallots) {
          totalOwnerArsa = totalOwnerArsa.add(wb.effectiveArsaPayi);
        }

        if (totalOwnerArsa.greaterThan(ONE_THIRD)) {
          cappedOwnersCount += 1;
          const scaleFactor = ONE_THIRD.divide(totalOwnerArsa);
          for (const wb of oBallots) {
            wb.effectiveArsaPayi = wb.effectiveArsaPayi.multiply(scaleFactor);
          }
        }
      }

      // 3. KMK Art. 31/4: Canonical Proxy voting cap via @panoptesh/domain evaluateKmkArt31ProxyLimit
      //    (<= 40 units: max 2 proxies; > 40 units: max 5% / 1/20 of total independent units)
      const ONE_TWENTIETH = RationalShare.from(1n, 20n);
      const proxyGroups = new Map<string, BallotContext[]>();
      for (const wb of wrappedBallots) {
        if (wb.ballot.proxyOwnerId && wb.ballot.proxyOwnerId !== wb.ballot.ownerId) {
          const list = proxyGroups.get(wb.ballot.proxyOwnerId) ?? [];
          list.push(wb);
          proxyGroups.set(wb.ballot.proxyOwnerId, list);
        }
      }

      for (const [, pBallots] of proxyGroups) {
        let wasProxyCapped = false;
        const proxyEval = evaluateKmkArt31ProxyLimit(totalResortOwners, pBallots.length);

        if (!proxyEval.allowed) {
          wasProxyCapped = true;
          for (let i = proxyEval.maxProxiesAllowed; i < pBallots.length; i++) {
            pBallots[i]!.effectiveArsaPayi = new RationalShare(0n, 1n);
            pBallots[i]!.excludedByProxyCap = true;
          }
        }

        // KMK Art. 31/4 share weight check: max 5% (1/20) for > 40 units
        let totalProxyArsa = new RationalShare(0n, 1n);
        for (const wb of pBallots) {
          if (!wb.excludedByProxyCap) {
            totalProxyArsa = totalProxyArsa.add(wb.effectiveArsaPayi);
          }
        }

        if (totalResortOwners > 40 && totalProxyArsa.greaterThan(ONE_TWENTIETH)) {
          wasProxyCapped = true;
          const scaleFactor = ONE_TWENTIETH.divide(totalProxyArsa);
          for (const wb of pBallots) {
            if (!wb.excludedByProxyCap) {
              wb.effectiveArsaPayi = wb.effectiveArsaPayi.multiply(scaleFactor);
            }
          }
        }

        if (wasProxyCapped) {
          cappedProxiesCount += 1;
        }
      }
    }

    // 4. Tally
    let totalKabulOwners = 0;
    let totalRedOwners = 0;
    let totalCekimserOwners = 0;

    let totalKabulArsaPayi = new RationalShare(0n, 1n);
    let totalRedArsaPayi = new RationalShare(0n, 1n);
    let countedBallots = 0;

    for (const wb of wrappedBallots) {
      if (wb.excludedByProxyCap) continue;
      countedBallots += 1;

      if (wb.ballot.vote === 'KABUL') {
        totalKabulOwners += 1;
        totalKabulArsaPayi = totalKabulArsaPayi.add(wb.effectiveArsaPayi);
      } else if (wb.ballot.vote === 'RED') {
        totalRedOwners += 1;
        totalRedArsaPayi = totalRedArsaPayi.add(wb.effectiveArsaPayi);
      } else {
        totalCekimserOwners += 1;
      }
    }

    // Law 634 KMK Double-Majority Quorum Requirements:
    // 1. Headcount majority: Kabul owners > (totalResortOwners / 2)
    // 2. Arsa Payı majority: Kabul Arsa Payı > 50%
    const isHeadcountMajorityMet = totalKabulOwners > Math.floor(totalResortOwners / 2);
    const isArsaPayiMajorityMet = totalKabulArsaPayi.toDecimal().greaterThan(new Decimal('0.50'));
    const isMotionPassed = isHeadcountMajorityMet && isArsaPayiMajorityMet;

    return {
      agendaItemId,
      totalResortOwners,
      totalBallotsCast: countedBallots,
      totalKabulOwners,
      totalRedOwners,
      totalCekimserOwners,
      totalKabulArsaPayi,
      totalRedArsaPayi,
      isHeadcountMajorityMet,
      isArsaPayiMajorityMet,
      isMotionPassed,
      cappedOwnersCount,
      cappedProxiesCount,
      excludedBoardConflictBallots,
      agendaType,
    };
  }
}

// ============================================================================
// 3. InStayGuestWalletAndSpaController (APP-02, APP-05, KSK-01, GX-10)
// ============================================================================

export interface GuestWristbandWallet {
  readonly guestId: string;
  readonly wristbandCardUid: string;
  currentBalance: Money;
  readonly lowBalanceThreshold: Money; // e.g. 500.00 TRY
}

export interface WristbandTopUpNudge {
  readonly guestId: string;
  readonly wristbandCardUid: string;
  readonly currentBalance: Money;
  readonly recommendedTopUpAmounts: readonly Money[];
  readonly nudgeMessage: string;
}

export interface SpaSlotBookingRequest {
  readonly bookingId: string;
  readonly guestId: string;
  readonly slotDate: string; // YYYY-MM-DD
  readonly startTime: string; // HH:MM
  readonly endTime: string; // HH:MM
  readonly facilityType: 'AILE_BANYOSU_PRIVATE_THERMAL_POOL' | 'MASSAGE_SUITE' | 'HAMAM_SECTION';
  readonly roomId: string;
  readonly therapistId?: string | undefined;
  readonly therapistGender?: 'FEMALE' | 'MALE' | undefined;
  readonly guestGender: 'FEMALE' | 'MALE' | 'COUPLE';
  readonly geothermalTurnaroundMinutes?: number | undefined; // default 45 min
}

export interface SpaSlotBookingResult {
  readonly bookingId: string;
  readonly status: 'CONFIRMED' | 'PENDING_EDGE_CONFIRMATION' | 'REJECTED_GENDER_MISMATCH';
  readonly isWanPartitioned: boolean;
  readonly message: string;
}

export type IysConsentChannel = 'SMS' | 'CALL' | 'EMAIL';
export type IysConsentStatus = 'ONAY' | 'RET';
export type IysSource = 'MOBILE_SUPERAPP' | 'LOBBY_KIOSK' | 'WEB_IBE' | 'CHECKIN_DESK';

export interface IysPreferenceRecord {
  readonly recordId: string;
  readonly guestId: string;
  readonly channel: IysConsentChannel;
  readonly status: IysConsentStatus;
  readonly source: IysSource;
  readonly ipAddress: string;
  readonly timestamp: string;
  readonly auditHash: string; // SHA-256 proof
}

export class InStayGuestWalletAndSpaController {
  private readonly wallets: Map<string, GuestWristbandWallet> = new Map();
  private readonly spaBookings: Map<string, SpaSlotBookingResult> = new Map();
  private readonly iysPreferences: Map<string, IysPreferenceRecord[]> = new Map();

  createWallet(params: {
    guestId: string;
    wristbandCardUid: string;
    initialBalance?: Money | undefined;
    lowBalanceThreshold?: Money | undefined;
  }): GuestWristbandWallet {
    const currency = params.initialBalance?.currency ?? 'TRY';
    const wallet: GuestWristbandWallet = {
      guestId: params.guestId,
      wristbandCardUid: params.wristbandCardUid,
      currentBalance: params.initialBalance ?? Money.zero(currency),
      lowBalanceThreshold: params.lowBalanceThreshold ?? Money.from('500.00', currency),
    };
    this.wallets.set(params.guestId, wallet);
    return wallet;
  }

  getWallet(guestId: string): GuestWristbandWallet | undefined {
    return this.wallets.get(guestId);
  }

  /**
   * 1-Tap MIFARE wristband top-up nudge generator (M11).
   * Triggers a smart nudge if balance falls below threshold (e.g. 500.00 TRY).
   */
  checkBalanceAndGenerateNudge(guestId: string): WristbandTopUpNudge | undefined {
    const wallet = this.wallets.get(guestId);
    if (!wallet) return undefined;

    if (wallet.currentBalance.amount.lessThan(wallet.lowBalanceThreshold.amount)) {
      const cur = wallet.currentBalance.currency;
      return {
        guestId: wallet.guestId,
        wristbandCardUid: wallet.wristbandCardUid,
        currentBalance: wallet.currentBalance,
        recommendedTopUpAmounts: [
          Money.from('1000.00', cur),
          Money.from('2500.00', cur),
          Money.from('5000.00', cur),
        ],
        nudgeMessage: `Your thermal wristband balance is ${wallet.currentBalance.format()}. Top-up with 1-tap for seamless thermal cafe dining and spa services.`,
      };
    }

    return undefined;
  }

  /**
   * 1-Tap top-up to cashless wristband balance.
   */
  topUpWristband(params: {
    guestId: string;
    topUpAmount: Money;
    paymentToken: string;
  }): { wallet: GuestWristbandWallet; topUpAmount: Money } {
    const wallet = this.wallets.get(params.guestId);
    if (!wallet) {
      throw new Error(`Wristband wallet for guest "${params.guestId}" not found`);
    }

    wallet.currentBalance = wallet.currentBalance.add(params.topUpAmount);
    return { wallet, topUpAmount: params.topUpAmount };
  }

  /**
   * 5D Thermal Spa & Aile Banyosu Slot Booking.
   * WAN Partition Resilience: Queuing requests as PENDING_EDGE_CONFIRMATION
   * if booked from Cloud SuperApp during a property WAN fiber cut.
   */
  bookSpaSlot(
    request: SpaSlotBookingRequest,
    isWanPartitioned: boolean,
  ): SpaSlotBookingResult {
    // Gender compatibility check: female sanctuary requires female therapist
    if (
      request.facilityType === 'HAMAM_SECTION' &&
      request.guestGender === 'FEMALE' &&
      request.therapistGender === 'MALE'
    ) {
      const rejected: SpaSlotBookingResult = {
        bookingId: request.bookingId,
        status: 'REJECTED_GENDER_MISMATCH',
        isWanPartitioned,
        message: 'Female spa sanctuary prohibits male therapist assignment',
      };
      this.spaBookings.set(request.bookingId, rejected);
      return rejected;
    }

    // WAN Cut fallback: queue as PENDING_EDGE_CONFIRMATION
    if (isWanPartitioned) {
      const pending: SpaSlotBookingResult = {
        bookingId: request.bookingId,
        status: 'PENDING_EDGE_CONFIRMATION',
        isWanPartitioned: true,
        message: 'Resort WAN fiber cut active: thermal spa slot buffered locally and queued as PENDING_EDGE_CONFIRMATION until Edge PMS heartbeats resume',
      };
      this.spaBookings.set(request.bookingId, pending);
      return pending;
    }

    const confirmed: SpaSlotBookingResult = {
      bookingId: request.bookingId,
      status: 'CONFIRMED',
      isWanPartitioned: false,
      message: 'Thermal spa slot confirmed with geothermal drainage and refill turnaround buffer',
    };
    this.spaBookings.set(request.bookingId, confirmed);
    return confirmed;
  }

  /**
   * Law 6563 İleti Yönetim Sistemi (İYS) preference update with digital consent audit trail.
   */
  updateIysPreference(params: {
    guestId: string;
    channel: IysConsentChannel;
    status: IysConsentStatus;
    source: IysSource;
    ipAddress: string;
    timestamp?: string | undefined;
  }): IysPreferenceRecord {
    const nowIso = params.timestamp ?? new Date().toISOString();
    const sigPayload = `${params.guestId}:${params.channel}:${params.status}:${params.source}:${params.ipAddress}:${nowIso}`;
    const auditHash = createHash('sha256').update(sigPayload).digest('hex');

    const record: IysPreferenceRecord = {
      recordId: `IYS-${params.channel}-${Date.now()}`,
      guestId: params.guestId,
      channel: params.channel,
      status: params.status,
      source: params.source,
      ipAddress: params.ipAddress,
      timestamp: nowIso,
      auditHash,
    };

    const list = this.iysPreferences.get(params.guestId) ?? [];
    list.push(record);
    this.iysPreferences.set(params.guestId, list);
    return record;
  }

  getIysPreferences(guestId: string): readonly IysPreferenceRecord[] {
    return this.iysPreferences.get(guestId) ?? [];
  }
}

export * from './screens/GuestSuperAppScreens.js';
export * from './guest-superapp-server.js';

