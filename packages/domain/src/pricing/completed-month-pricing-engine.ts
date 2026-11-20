import {
  Decimal,
  Money,
  computeEightStepHospitalityWaterfall,
  HospitalityWaterfallResult,
} from '@panoptesh/kernel';

// ============================================================================
// Types: Completed-Month Child Age & Occupancy Pricing
// ============================================================================

export type AgeReferenceRule = 'ARRIVAL_DATE' | 'BOOKING_DATE' | 'EACH_STAY_NIGHT';
export type ChildOrderingRule = 'OLDEST_FIRST' | 'YOUNGEST_FIRST';

export interface ChildGuestProfile {
  readonly guestId: string;
  readonly birthDate: string; // YYYY-MM-DD
}

export interface ChildAgeBracket {
  readonly bracketCode: string;
  readonly minMonths: number; // inclusive, starts at 0
  readonly maxMonths: number; // inclusive, up to 215
  readonly childPositionIndex?: number | undefined; // 1 = 1st child, 2 = 2nd child, 3 = 3rd+ child
  readonly discountPercent?: (Decimal | number | string) | undefined; // e.g. 1.00 for 100% free, 0.50 for 50% discount
  readonly fixedSupplementMoney?: Money | undefined; // fixed supplement amount instead of percent
}

export interface RatePlanChildPricingConfig {
  readonly ratePlanCode: string;
  readonly ageReferenceRule: AgeReferenceRule;
  readonly childOrderingRule: ChildOrderingRule;
  readonly singleAdultOverride: boolean; // 1 Adult + 1 Child bills child as 2nd Adult
  readonly brackets: readonly ChildAgeBracket[];
  readonly adultBaseRate: Money;
  readonly baseOccupancyAdults?: number | undefined;
  readonly singleSupplementMultiplier?: (Decimal | number | string) | undefined; // e.g. 1.50 or 1.70
  readonly thirdAdultDiscountPercent?: (Decimal | number | string) | undefined; // e.g. 0.30 or '30'
  readonly fourthAdultDiscountPercent?: (Decimal | number | string) | undefined; // e.g. 0.50 or '50'
  readonly extraAdultSupplementTry?: Money | undefined;
}

export interface OccupancyPricingNightInput {
  readonly stayDate: string; // YYYY-MM-DD
  readonly arrivalDate: string; // YYYY-MM-DD
  readonly bookingDate: string; // YYYY-MM-DD
  readonly adultCount: number;
  readonly children: readonly ChildGuestProfile[];
}

export interface EvaluatedChildDetail {
  readonly guestId: string;
  readonly birthDate: string;
  readonly completedMonths: number;
  readonly isChild: boolean; // true if completedMonths <= 215
  readonly childPositionIndex?: number | undefined;
  readonly assignedBracketCode: string;
  readonly billedAsAdult: boolean;
  readonly supplementMoney: Money;
}

export interface OccupancyPricingNightResult {
  readonly stayDate: string;
  readonly effectiveAdultCount: number;
  readonly effectiveChildCount: number;
  readonly evaluatedChildren: readonly EvaluatedChildDetail[];
  readonly totalChildSupplementsMoney: Money;
  readonly hospitalityWaterfall: HospitalityWaterfallResult;
}

// ============================================================================
// 1. Contiguous Completed-Month Calendar Math
// ============================================================================

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split('-');
  if (parts.length !== 3) {
    throw new Error(`Invalid date format (expected YYYY-MM-DD): ${dateStr}`);
  }
  const year = parseInt(parts[0]!, 10);
  const month = parseInt(parts[1]!, 10);
  const day = parseInt(parts[2]!, 10);
  return { year, month, day };
}

/**
 * Computes exact completed months between birthdate and reference date:
 * M_child(d_ref) = 12 * (Y_ref - Y_dob) + (m_ref - m_dob) - I(d_ref < d_dob,eff)
 * where d_dob,eff = min(d_dob, days_in_month(Y_ref, m_ref)).
 *
 * Handles leap years (Feb 29 -> Feb 28 in non-leap years) and month-ends (Jan 31 / Mar 31 / May 31).
 * 0..215 months = Child (0..17.99 years)
 * >= 216 months = Adult
 */
export function computeCompletedMonthsAge(birthDateStr: string, referenceDateStr: string): number {
  const dob = parseDateParts(birthDateStr);
  const ref = parseDateParts(referenceDateStr);

  const dim = daysInMonth(ref.year, ref.month);
  const effectiveDobDay = Math.min(dob.day, dim);

  let months = 12 * (ref.year - dob.year) + (ref.month - dob.month);

  if (ref.day < effectiveDobDay) {
    months -= 1;
  }

  return Math.max(0, months);
}

/**
 * Validates that child age brackets cover [0, 215] months contiguously
 * without gaps and without overlaps.
 */
export function validateContiguousChildAgeBrackets(brackets: readonly ChildAgeBracket[]): void {
  if (brackets.length === 0) {
    throw new Error('Child age bracket configuration cannot be empty');
  }

  // Group by childPositionIndex (or 0 for position-agnostic) to validate contiguous coverage per group
  const baseGroup = brackets.filter((b) => b.childPositionIndex == null || b.childPositionIndex === 1);
  const targetBrackets = baseGroup.length > 0 ? baseGroup : brackets;

  const sorted = [...targetBrackets].sort((a, b) => a.minMonths - b.minMonths);

  if (sorted[0]!.minMonths !== 0) {
    throw new Error(`First child age bracket must start at month 0, but starts at ${sorted[0]!.minMonths}`);
  }

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i]!;
    if (cur.maxMonths < cur.minMonths) {
      throw new Error(`Invalid bracket ${cur.bracketCode}: maxMonths (${cur.maxMonths}) < minMonths (${cur.minMonths})`);
    }

    if (i > 0) {
      const prev = sorted[i - 1]!;
      if (cur.minMonths !== prev.maxMonths + 1) {
        throw new Error(
          `Non-contiguous child age brackets: bracket ${prev.bracketCode} ends at ${prev.maxMonths}, but bracket ${cur.bracketCode} starts at ${cur.minMonths}`,
        );
      }
    }
  }

  const last = sorted[sorted.length - 1]!;
  if (last.maxMonths !== 215) {
    throw new Error(
      `Last child age bracket must end exactly at month 215 (17.99 years), but ends at ${last.maxMonths}`,
    );
  }
}

// ============================================================================
// 2. Completed-Month Child Occupancy Pricing Engine
// ============================================================================

export interface WaterfallOverrides {
  readonly earlyBirdDiscountPercent?: (Decimal | number) | undefined;
  readonly campaignDiscountPercent?: (Decimal | number) | undefined;
  readonly kvRateOverride?: (Decimal | number) | undefined;
  readonly kdvRate?: (Decimal | number) | undefined;
}

export function evaluateOccupancyChildPricing(
  config: RatePlanChildPricingConfig,
  input: OccupancyPricingNightInput,
  waterfallOverrides: WaterfallOverrides = {},
): OccupancyPricingNightResult {
  validateContiguousChildAgeBrackets(config.brackets);

  // 1. Determine reference date per ageReferenceRule
  let refDate = input.arrivalDate;
  if (config.ageReferenceRule === 'BOOKING_DATE') {
    refDate = input.bookingDate;
  } else if (config.ageReferenceRule === 'EACH_STAY_NIGHT') {
    refDate = input.stayDate;
  }

  // 2. Calculate completed months for each child
  interface ChildWithAge {
    guest: ChildGuestProfile;
    completedMonths: number;
    isChild: boolean;
  }

  const evaluatedAges: ChildWithAge[] = input.children.map((c) => {
    const months = computeCompletedMonthsAge(c.birthDate, refDate);
    return {
      guest: c,
      completedMonths: months,
      isChild: months <= 215, // >= 216 is Adult
    };
  });

  // Separate true children (<= 215m) from adults disguised as children (> 215m)
  const trueChildren: ChildWithAge[] = [];
  let extraAdultsFromAge = 0;

  for (const item of evaluatedAges) {
    if (item.isChild) {
      trueChildren.push(item);
    } else {
      extraAdultsFromAge++;
    }
  }

  // 3. Sort true children per childOrderingRule (default YOUNGEST_FIRST ascending by completedMonths for positional child index)
  if (config.childOrderingRule === 'OLDEST_FIRST') {
    trueChildren.sort((a, b) => b.completedMonths - a.completedMonths);
  } else {
    trueChildren.sort((a, b) => a.completedMonths - b.completedMonths);
  }

  let effectiveAdultCount = input.adultCount + extraAdultsFromAge;
  const evaluatedChildrenDetails: EvaluatedChildDetail[] = [];
  const supplements: Money[] = [];

  let isFirstChildForSingleAdultOverride = true;
  let positionalChildIndex = 1;

  const normalizePercentToRatio = (rawVal: Decimal | number | string): Decimal => {
    const dec = new Decimal(rawVal.toString());
    return dec.greaterThan(1) ? dec.dividedBy(100) : dec;
  };

  for (const item of trueChildren) {
    // Check singleAdultOverride: if exactly 1 adult and child present, bill first child as 2nd adult
    if (
      config.singleAdultOverride &&
      effectiveAdultCount === 1 &&
      isFirstChildForSingleAdultOverride
    ) {
      isFirstChildForSingleAdultOverride = false;
      effectiveAdultCount++; // Child becomes 2nd Adult

      // Adult supplement = 0 because adult base rate will cover double occupancy
      evaluatedChildrenDetails.push({
        guestId: item.guest.guestId,
        birthDate: item.guest.birthDate,
        completedMonths: item.completedMonths,
        isChild: true,
        childPositionIndex: 0,
        assignedBracketCode: 'SINGLE_ADULT_OVERRIDE',
        billedAsAdult: true,
        supplementMoney: Money.zero(config.adultBaseRate.currency),
      });
      continue;
    }

    const currentChildPos = positionalChildIndex;
    positionalChildIndex++;

    // Match child to position-specific bracket first, then fall back to position-agnostic bracket
    const bracket =
      config.brackets.find(
        (b) =>
          b.childPositionIndex === currentChildPos &&
          item.completedMonths >= b.minMonths &&
          item.completedMonths <= b.maxMonths,
      ) ??
      config.brackets.find(
        (b) =>
          b.childPositionIndex == null &&
          item.completedMonths >= b.minMonths &&
          item.completedMonths <= b.maxMonths,
      );

    if (!bracket) {
      throw new Error(
        `No age bracket found for child ${item.guest.guestId} with age ${item.completedMonths} months`,
      );
    }

    let supplement = Money.zero(config.adultBaseRate.currency);

    if (bracket.fixedSupplementMoney) {
      bracket.fixedSupplementMoney.assertSameCurrency(config.adultBaseRate);
      supplement = bracket.fixedSupplementMoney;
    } else if (bracket.discountPercent != null) {
      const discountDec = normalizePercentToRatio(bracket.discountPercent);
      const chargeRatio = new Decimal(1).minus(discountDec);
      if (chargeRatio.greaterThan(0)) {
        supplement = config.adultBaseRate.multiply(chargeRatio);
      }
    }

    supplements.push(supplement);

    evaluatedChildrenDetails.push({
      guestId: item.guest.guestId,
      birthDate: item.guest.birthDate,
      completedMonths: item.completedMonths,
      isChild: true,
      childPositionIndex: currentChildPos,
      assignedBracketCode: bracket.bracketCode,
      billedAsAdult: false,
      supplementMoney: supplement,
    });
  }

  // Also include adults that exceeded 215m in detail list
  for (const item of evaluatedAges) {
    if (!item.isChild) {
      evaluatedChildrenDetails.push({
        guestId: item.guest.guestId,
        birthDate: item.guest.birthDate,
        completedMonths: item.completedMonths,
        isChild: false,
        assignedBracketCode: 'EXCEEDED_215M_ADULT',
        billedAsAdult: true,
        supplementMoney: Money.zero(config.adultBaseRate.currency),
      });
    }
  }

  // Sum total supplements
  let totalSupplements = Money.zero(config.adultBaseRate.currency);
  for (const s of supplements) {
    totalSupplements = totalSupplements.add(s);
  }

  // Determine base contract rate for adults (including 3rd/4th adult discount curves when configured):
  const baseOccupancyAdults = config.baseOccupancyAdults ?? 2;
  let adultBaseRate = config.adultBaseRate;
  if (effectiveAdultCount === 1 && config.singleSupplementMultiplier != null) {
    adultBaseRate = config.adultBaseRate.multiply(
      new Decimal(config.singleSupplementMultiplier.toString()),
    );
  } else if (effectiveAdultCount > 1) {
    const hasExtraAdultDiscounts =
      config.thirdAdultDiscountPercent != null ||
      config.fourthAdultDiscountPercent != null ||
      config.extraAdultSupplementTry != null ||
      config.baseOccupancyAdults != null;

    if (effectiveAdultCount <= baseOccupancyAdults || !hasExtraAdultDiscounts) {
      adultBaseRate = config.adultBaseRate.multiply(effectiveAdultCount);
    } else {
      adultBaseRate = config.adultBaseRate.multiply(baseOccupancyAdults);
      const extraAdults = effectiveAdultCount - baseOccupancyAdults;
      for (let extraIdx = 1; extraIdx <= extraAdults; extraIdx++) {
        if (config.extraAdultSupplementTry) {
          adultBaseRate = adultBaseRate.add(config.extraAdultSupplementTry);
        } else if (extraIdx === 1) {
          const thirdDisc =
            config.thirdAdultDiscountPercent != null
              ? normalizePercentToRatio(config.thirdAdultDiscountPercent)
              : new Decimal('0.30');
          const thirdChargeRatio = new Decimal(1).minus(thirdDisc);
          adultBaseRate = adultBaseRate.add(config.adultBaseRate.multiply(thirdChargeRatio));
        } else {
          const fourthDisc =
            config.fourthAdultDiscountPercent != null
              ? normalizePercentToRatio(config.fourthAdultDiscountPercent)
              : new Decimal('0.50');
          const fourthChargeRatio = new Decimal(1).minus(fourthDisc);
          adultBaseRate = adultBaseRate.add(config.adultBaseRate.multiply(fourthChargeRatio));
        }
      }
    }
  }

  // Execute 8-Step Hospitality Waterfall
  const waterfallInput: Parameters<typeof computeEightStepHospitalityWaterfall>[0] = {
    baseContractRate: adultBaseRate,
    childSupplements: supplements,
    stayDate: input.stayDate,
  };
  if (waterfallOverrides.earlyBirdDiscountPercent !== undefined) {
    waterfallInput.earlyBirdDiscountPercent = waterfallOverrides.earlyBirdDiscountPercent;
  }
  if (waterfallOverrides.campaignDiscountPercent !== undefined) {
    waterfallInput.campaignDiscountPercent = waterfallOverrides.campaignDiscountPercent;
  }
  if (waterfallOverrides.kvRateOverride !== undefined) {
    waterfallInput.kvRateOverride = waterfallOverrides.kvRateOverride;
  }
  if (waterfallOverrides.kdvRate !== undefined) {
    waterfallInput.kdvRate = waterfallOverrides.kdvRate;
  }

  const hospitalityWaterfall = computeEightStepHospitalityWaterfall(waterfallInput);

  return {
    stayDate: input.stayDate,
    effectiveAdultCount,
    effectiveChildCount: trueChildren.filter((c) => {
      const d = evaluatedChildrenDetails.find((ed) => ed.guestId === c.guest.guestId);
      return d && !d.billedAsAdult;
    }).length,
    evaluatedChildren: evaluatedChildrenDetails,
    totalChildSupplementsMoney: totalSupplements,
    hospitalityWaterfall,
  };
}

export const calculateCompletedMonthNightPrice = evaluateOccupancyChildPricing;
export const computeStayChildPricing = evaluateOccupancyChildPricing;

export type BoardPlanCode = 'RO' | 'BB' | 'HB' | 'FB_PLUS' | 'UAI';

export interface StayPayOfferRule {
  readonly stayNights: number; // e.g. 7
  readonly payNights: number; // e.g. 6
}

export interface SeasonalRateBand {
  readonly startDate: string; // YYYY-MM-DD inclusive
  readonly endDate: string; // YYYY-MM-DD inclusive
  readonly adultBaseRate: Money;
}

export interface MultiNightResortContractStayInput {
  readonly stayDates: readonly string[]; // YYYY-MM-DD
  readonly arrivalDate: string;
  readonly bookingDate: string;
  readonly adultCount: number;
  readonly children: readonly ChildGuestProfile[];
  readonly boardPlanCode?: BoardPlanCode | undefined;
  readonly boardSupplementPerAdultTry?: Money | undefined;
  readonly seasonalBands?: readonly SeasonalRateBand[] | undefined;
  readonly stayPayOffer?: StayPayOfferRule | undefined;
  readonly earlyBirdDiscountPercent?: (Decimal | number) | undefined;
  readonly campaignDiscountPercent?: (Decimal | number) | undefined;
  readonly kvRateOverride?: (Decimal | number) | undefined;
  readonly kdvRate?: (Decimal | number) | undefined;
}

export interface MultiNightResortContractStayQuote {
  readonly nightlyResults: readonly OccupancyPricingNightResult[];
  readonly totalNights: number;
  readonly freeStayPayNightsCount: number;
  readonly stayPayDiscountGrossMoney: Money;
  readonly totalNetAccommodationBase: Money;
  readonly totalKonaklamaVergisi: Money;
  readonly totalKdv: Money;
  readonly totalGrossFolioStayQuote: Money;
}

export function calculateMultiNightResortContractStayQuote(
  config: RatePlanChildPricingConfig,
  stayInput: MultiNightResortContractStayInput,
): MultiNightResortContractStayQuote {
  const currency = config.adultBaseRate.currency;
  const nightlyResults: OccupancyPricingNightResult[] = [];

  for (const stayDate of stayInput.stayDates) {
    let nightBaseRate = config.adultBaseRate;
    if (stayInput.seasonalBands && stayInput.seasonalBands.length > 0) {
      const band = stayInput.seasonalBands.find(
        (b) => stayDate >= b.startDate && stayDate <= b.endDate,
      );
      if (band) {
        nightBaseRate = band.adultBaseRate;
      }
    }
    if (stayInput.boardSupplementPerAdultTry) {
      nightBaseRate = nightBaseRate.add(stayInput.boardSupplementPerAdultTry);
    }

    const nightConfig: RatePlanChildPricingConfig = {
      ...config,
      adultBaseRate: nightBaseRate,
    };

    const nightRes = evaluateOccupancyChildPricing(
      nightConfig,
      {
        stayDate,
        arrivalDate: stayInput.arrivalDate,
        bookingDate: stayInput.bookingDate,
        adultCount: stayInput.adultCount,
        children: stayInput.children,
      },
      {
        earlyBirdDiscountPercent: stayInput.earlyBirdDiscountPercent,
        campaignDiscountPercent: stayInput.campaignDiscountPercent,
        kvRateOverride: stayInput.kvRateOverride,
        kdvRate: stayInput.kdvRate,
      },
    );
    nightlyResults.push(nightRes);
  }

  let freeStayPayNightsCount = 0;
  if (
    stayInput.stayPayOffer &&
    stayInput.stayPayOffer.stayNights > stayInput.stayPayOffer.payNights &&
    stayInput.stayPayOffer.stayNights > 0 &&
    nightlyResults.length >= stayInput.stayPayOffer.stayNights
  ) {
    const cycles = Math.floor(nightlyResults.length / stayInput.stayPayOffer.stayNights);
    const freePerCycle = stayInput.stayPayOffer.stayNights - stayInput.stayPayOffer.payNights;
    freeStayPayNightsCount = cycles * freePerCycle;
  }

  // Sort nights ascending by gross total to discount the cheapest night(s) under Stay-Pay (e.g. 7=6)
  const sortedByCheapest = [...nightlyResults].sort((a, b) => {
    const diff =
      a.hospitalityWaterfall.step8GrossFolioTotal.toKurus() -
      b.hospitalityWaterfall.step8GrossFolioTotal.toKurus();
    return diff < 0n ? -1 : diff > 0n ? 1 : 0;
  });

  const freeNightDates = new Set<string>(
    sortedByCheapest.slice(0, freeStayPayNightsCount).map((n) => n.stayDate),
  );

  let stayPayDiscountGrossMoney = Money.zero(currency);
  let totalNetAccommodationBase = Money.zero(currency);
  let totalKonaklamaVergisi = Money.zero(currency);
  let totalKdv = Money.zero(currency);
  let totalGrossFolioStayQuote = Money.zero(currency);

  for (const nr of nightlyResults) {
    const wf = nr.hospitalityWaterfall;
    if (freeNightDates.has(nr.stayDate)) {
      stayPayDiscountGrossMoney = stayPayDiscountGrossMoney.add(wf.step8GrossFolioTotal);
    } else {
      totalNetAccommodationBase = totalNetAccommodationBase.add(wf.step5NetAccommodationBase);
      totalKonaklamaVergisi = totalKonaklamaVergisi.add(wf.step6KonaklamaVergisi);
      totalKdv = totalKdv.add(wf.step7Kdv);
      totalGrossFolioStayQuote = totalGrossFolioStayQuote.add(wf.step8GrossFolioTotal);
    }
  }

  return {
    nightlyResults,
    totalNights: nightlyResults.length,
    freeStayPayNightsCount,
    stayPayDiscountGrossMoney,
    totalNetAccommodationBase,
    totalKonaklamaVergisi,
    totalKdv,
    totalGrossFolioStayQuote,
  };
}
