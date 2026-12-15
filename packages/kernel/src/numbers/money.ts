import { Decimal, toDecimal } from './decimal.js';

export type SupportedCurrency = 'TRY' | 'EUR' | 'USD' | 'GBP' | 'CHF' | 'RUB' | 'SAR' | 'AED';
export type CurrencyCode = SupportedCurrency;

export const SUPPORTED_CURRENCY_CODES: readonly SupportedCurrency[] = [
  'TRY',
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'RUB',
  'SAR',
  'AED',
];

export const SUPPORTED_CURRENCY_SET: ReadonlySet<string> = new Set<SupportedCurrency>(
  SUPPORTED_CURRENCY_CODES,
);

export class CurrencyMismatchError extends Error {
  constructor(c1: string, c2: string) {
    super(`Cannot operate on mismatched currencies: ${c1} and ${c2}`);
    this.name = 'CurrencyMismatchError';
  }
}

export class InvalidAllocationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidAllocationError';
  }
}

export class InvalidMoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMoneyError';
  }
}

/**
 * Immutable Money class wrapping Decimal (precision: 40, rounding: ROUND_HALF_EVEN).
 * Stores currency and guarantees exact kuruş/minor-unit integer arithmetic.
 */
export class Money {
  readonly amount: Decimal;
  readonly currency: SupportedCurrency;
  readonly minorUnits: bigint;

  constructor(amount: Decimal | string | number | bigint, currency: string) {
    const dec = toDecimal(amount);
    const normCurrency = String(currency ?? '').trim().toUpperCase();
    if (!SUPPORTED_CURRENCY_SET.has(normCurrency)) {
      throw new CurrencyMismatchError(String(currency), 'TRY');
    }
    // Round strictly to 2 decimal places (kuruş) using ROUND_HALF_EVEN
    this.amount = dec.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
    this.currency = normCurrency as SupportedCurrency;
    const kurusDec = this.amount.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN);
    this.minorUnits = BigInt(kurusDec.toFixed(0));
  }

  static from(amount: Decimal | string | number | bigint, currency: string): Money {
    return new Money(amount, currency);
  }

  static zero(currency: string): Money {
    return new Money(0, currency);
  }

  /**
   * Constructs Money from integer kuruş (e.g. 15000 kuruş -> 150.00 TRY).
   */
  static fromKurus(kurus: bigint | number, currency: string): Money {
    const kurusDec = new Decimal(kurus.toString());
    const majorUnit = kurusDec.dividedBy(100);
    return new Money(majorUnit, currency);
  }

  /**
   * Converts Money amount to exact integer kuruş (e.g. 150.00 TRY -> 15000n).
   */
  toKurus(): bigint {
    const kurusDec = this.amount.times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN);
    return BigInt(kurusDec.toFixed(0));
  }

  assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new CurrencyMismatchError(this.currency, other.currency);
    }
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.amount.plus(other.amount), this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.amount.minus(other.amount), this.currency);
  }

  multiply(factor: Decimal | string | number | bigint): Money {
    const factorDec = toDecimal(factor);
    return new Money(this.amount.times(factorDec), this.currency);
  }

  /**
   * Multiplies by a rational ratio (numerator / denominator) with exact kuruş rounding.
   */
  multiplyRatio(numerator: bigint | number, denominator: bigint | number): Money {
    const n = new Decimal(numerator.toString());
    const d = new Decimal(denominator.toString());
    if (d.isZero()) {
      throw new InvalidAllocationError('Division by zero in multiplyRatio');
    }
    const result = this.amount.times(n).dividedBy(d);
    return new Money(result, this.currency);
  }

  /**
   * Divides exactly by divisor. Throws if remainder cannot be represented cleanly in kuruş.
   */
  divideExact(divisor: Decimal | bigint | number | string): Money {
    const d = toDecimal(divisor);
    if (!d.isFinite() || d.lte(0)) {
      throw new InvalidAllocationError('divideExact divisor must be a finite positive number');
    }
    if (d.isInteger()) {
      const divisorBig = BigInt(d.toFixed(0));
      if (this.minorUnits % divisorBig !== 0n) {
        throw new InvalidAllocationError(
          `Non-exact kuruş division in divideExact: ${this.format()} / ${d.toString()} leaves a fractional kuruş remainder (use allocateKurusWaterfall instead)`,
        );
      }
    }
    const rawQuotient = this.amount.dividedBy(d);
    const exactMinor = rawQuotient.times(100);
    if (!exactMinor.isInteger()) {
      throw new InvalidAllocationError(
        `Non-exact kuruş division in divideExact: ${this.format()} / ${d.toString()} leaves a fractional kuruş remainder (use allocateKurusWaterfall instead)`,
      );
    }
    return new Money(rawQuotient, this.currency);
  }

  allocate(weights: readonly (number | bigint | Decimal)[]): Money[] {
    return allocateKurusWaterfall(this, weights);
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.amount.equals(other.amount);
  }

  isZero(): boolean {
    return this.amount.isZero();
  }

  isPositive(): boolean {
    return this.amount.greaterThan(0);
  }

  isNegative(): boolean {
    return this.amount.lessThan(0);
  }

  format(): string {
    return `${this.amount.toFixed(2)} ${this.currency}`;
  }

  toString(): string {
    return this.format();
  }

  toJSON(): { amount: string; currency: string } {
    return {
      amount: this.amount.toFixed(2),
      currency: this.currency,
    };
  }
}

/**
 * Largest-Remainder Zero-Residual Allocation Waterfall (Hamilton-Hare method).
 * Splits any Money amount across N weights or shares (e.g., 10,000 folio/package splits
 * or HOA Arsa Payı shares) such that sum(allocated_i) === total with 0.00 kuruş residual.
 */
export function allocateKurusWaterfall(
  total: Money,
  weights: readonly (number | bigint | Decimal)[],
): Money[] {
  if (weights.length === 0) return [];
  if (weights.length === 1) return [total];

  const totalKurus = total.toKurus();
  if (totalKurus === 0n) {
    return weights.map(() => Money.zero(total.currency));
  }

  const decWeights = weights.map((w) => {
    const dec = toDecimal(w);
    if (dec.isNegative()) {
      throw new InvalidAllocationError('Allocation weights must be non-negative');
    }
    return dec;
  });

  const sumWeights = decWeights.reduce((acc, w) => acc.plus(w), new Decimal(0));
  if (sumWeights.isZero()) {
    throw new InvalidAllocationError('Sum of allocation weights must be greater than zero');
  }

  const isNeg = totalKurus < 0n;
  const absTotalKurus = isNeg ? -totalKurus : totalKurus;

  // Calculate base share in kuruş and remainder fraction for each weight
  interface ShareSlot {
    index: number;
    baseKurus: bigint;
    fraction: Decimal;
  }

  let allocatedBaseSum = 0n;
  const slots: ShareSlot[] = [];

  for (let i = 0; i < decWeights.length; i++) {
    const w = decWeights[i]!;
    if (w.isZero()) {
      slots.push({ index: i, baseKurus: 0n, fraction: new Decimal(0) });
      continue;
    }

    // Exact high-precision fraction
    const exactKurus = new Decimal(absTotalKurus.toString()).times(w).dividedBy(sumWeights);
    const baseKurusNum = exactKurus.floor();
    const baseKurus = BigInt(baseKurusNum.toFixed(0));
    const fraction = exactKurus.minus(baseKurusNum);

    slots.push({
      index: i,
      baseKurus,
      fraction,
    });
    allocatedBaseSum += baseKurus;
  }

  // Residual kuruş to distribute
  let residualKurus = Number(absTotalKurus - allocatedBaseSum);

  // Stable sort descending by fractional remainder, breaking ties by initial index
  const sortedSlots = [...slots].sort((a, b) => {
    const diff = b.fraction.minus(a.fraction);
    if (diff.isZero()) return a.index - b.index;
    return diff.isPositive() ? 1 : -1;
  });

  // Distribute 1 kuruş to each highest remainder until residual is zero
  const finalKurusByOriginalIndex: bigint[] = new Array(weights.length).fill(0n);
  for (let i = 0; i < sortedSlots.length; i++) {
    const slot = sortedSlots[i]!;
    let share = slot.baseKurus;
    if (residualKurus > 0) {
      share += 1n;
      residualKurus--;
    }
    finalKurusByOriginalIndex[slot.index] = isNeg ? -share : share;
  }

  // Construct resulting Money objects
  const result = finalKurusByOriginalIndex.map((kurus) =>
    Money.fromKurus(kurus, total.currency),
  );

  // Exact sanity check: sum must bit-exact equal total
  const sumResultKurus = result.reduce((acc, m) => acc + m.toKurus(), 0n);
  if (sumResultKurus !== totalKurus) {
    throw new InvalidAllocationError(
      `Allocation invariant breached: sum=${sumResultKurus} kuruş, total=${totalKurus} kuruş`,
    );
  }

  return result;
}

/**
 * 8-Step Commercial Discount & Tax Waterfall Input
 */
export interface HospitalityWaterfallInput {
  baseContractRate: Money;
  earlyBirdDiscountPercent?: number | Decimal;
  earlyBirdDiscountAmount?: Money;
  campaignDiscountPercent?: number | Decimal;
  campaignDiscountAmount?: Money;
  childSupplements?: Money[];
  applyDiscountsToChildSupplements?: boolean | undefined;
  stayDate?: string | Date;
  kvRateOverride?: number | Decimal;
  kdvRate?: number | Decimal;
  isHistorical2023RateLock?: boolean; // Pre-July 2023 rate lock (8% instead of 10%, 18% instead of 20%)
  isExemptKv?: boolean; // Diplomatic or student accommodation exemption
}

export type EightStepWaterfallInput = HospitalityWaterfallInput;
export type EightStepWaterfallResult = HospitalityWaterfallResult;

/**
 * 8-Step Commercial Discount & Tax Waterfall Result
 */
export interface HospitalityWaterfallResult {
  step1BaseRate: Money;
  step2EarlyBirdDiscount: Money;
  step3CampaignDiscount: Money;
  step4ChildSupplementsTotal: Money;
  step5NetAccommodationBase: Money; // Matrah
  step6KonaklamaVergisi: Money; // Law 7194 (calculated strictly on net base, never compounded with KDV)
  step6KvRate: Decimal;
  step7Kdv: Money; // Statutory KDV (1% / 10% / 20%, or 8% historical)
  step7KdvRate: Decimal;
  step8GrossFolioTotal: Money; // Net Base + KV + KDV
}

/**
 * Computes the 8-Step Hospitality Pricing Waterfall:
 * 1. Base Contract Rate
 * 2. Early-Bird Discount
 * 3. Campaign / SPO Sequential Discount (applied to balance after EB)
 * 4. Completed-Month Child Tier Pricing supplements
 * 5. Net Accommodation Base (Matrah)
 * 6. Konaklama Vergisi at the scheduled rate (Law 7194, strictly on Matrah, never compounded with KDV)
 * 7. Statutory KDV (1% / 10% / 20%, with date-locked 2023 vs 2026 lookup)
 * 8. Gross Folio Total
 */
export function computeEightStepHospitalityWaterfall(
  input: HospitalityWaterfallInput,
): HospitalityWaterfallResult {
  const currency = input.baseContractRate.currency;

  // Step 1: Base Contract Rate
  const step1BaseRate = input.baseContractRate;

  // Step 4 (pre-evaluated for optional discount base): Completed-Month Child Tier Pricing supplements
  let step4ChildSupplementsTotal = Money.zero(currency);
  if (input.childSupplements && input.childSupplements.length > 0) {
    for (const supp of input.childSupplements) {
      supp.assertSameCurrency(step1BaseRate);
      step4ChildSupplementsTotal = step4ChildSupplementsTotal.add(supp);
    }
  }

  const discountableInitialBase = input.applyDiscountsToChildSupplements
    ? step1BaseRate.add(step4ChildSupplementsTotal)
    : step1BaseRate;

  // Step 2: Early-Bird Discount
  let step2EarlyBirdDiscount = Money.zero(currency);
  if (input.earlyBirdDiscountAmount) {
    input.earlyBirdDiscountAmount.assertSameCurrency(step1BaseRate);
    step2EarlyBirdDiscount = input.earlyBirdDiscountAmount;
  } else if (input.earlyBirdDiscountPercent != null) {
    const ebPercent = toDecimal(input.earlyBirdDiscountPercent);
    step2EarlyBirdDiscount = discountableInitialBase.multiply(ebPercent);
  }
  // Clamp discount to discountable initial base
  if (step2EarlyBirdDiscount.amount.greaterThan(discountableInitialBase.amount)) {
    step2EarlyBirdDiscount = discountableInitialBase;
  }

  // Balance after EB
  const balanceAfterEb = discountableInitialBase.subtract(step2EarlyBirdDiscount);

  // Step 3: Campaign / Sequential Discount (applied to remaining balance)
  let step3CampaignDiscount = Money.zero(currency);
  if (input.campaignDiscountAmount) {
    input.campaignDiscountAmount.assertSameCurrency(step1BaseRate);
    step3CampaignDiscount = input.campaignDiscountAmount;
  } else if (input.campaignDiscountPercent != null) {
    const campPercent = toDecimal(input.campaignDiscountPercent);
    step3CampaignDiscount = balanceAfterEb.multiply(campPercent);
  }
  // Clamp discount to balance after EB
  if (step3CampaignDiscount.amount.greaterThan(balanceAfterEb.amount)) {
    step3CampaignDiscount = balanceAfterEb;
  }

  // Step 5: Net Accommodation Base (Matrah)
  const step5NetAccommodationBase = input.applyDiscountsToChildSupplements
    ? balanceAfterEb.subtract(step3CampaignDiscount)
    : balanceAfterEb.subtract(step3CampaignDiscount).add(step4ChildSupplementsTotal);

  // Step 6: Konaklama Vergisi at the scheduled rate (Law 7194 / 6802 Art. 34)
  // Evaluated strictly on Net Accommodation Base, NEVER compounded with KDV
  let step6KvRate = new Decimal('0');
  let step6KonaklamaVergisi = Money.zero(currency);
  if (!input.isExemptKv && step5NetAccommodationBase.isPositive()) {
    if (input.kvRateOverride == null) {
      throw new Error(
        'KONAKLAMA_RATE_REQUIRED: computeEightStepHospitalityWaterfall needs kvRateOverride from statutory_tax_rate_schedule',
      );
    }
    step6KvRate = toDecimal(input.kvRateOverride);
    step6KonaklamaVergisi = step5NetAccommodationBase.multiply(step6KvRate);
  } else if (input.kvRateOverride != null) {
    step6KvRate = toDecimal(input.kvRateOverride);
  }

  // Step 7: Statutory KDV (VAT) — must be supplied explicitly from statutory_tax_rate_schedule
  let step7KdvRate = new Decimal('0');
  if (step5NetAccommodationBase.isPositive()) {
    if (input.kdvRate == null) {
      throw new Error(
        'KDV_RATE_REQUIRED: computeEightStepHospitalityWaterfall needs explicit kdvRate from statutory_tax_rate_schedule',
      );
    }
    step7KdvRate = toDecimal(input.kdvRate);
  } else if (input.kdvRate != null) {
    step7KdvRate = toDecimal(input.kdvRate);
  }

  if (input.isHistorical2023RateLock) {
    // July 10, 2023 VAT reform: 8% -> 10%, 18% -> 20%
    if (step7KdvRate.equals(new Decimal('0.10'))) {
      step7KdvRate = new Decimal('0.08');
    } else if (step7KdvRate.equals(new Decimal('0.20'))) {
      step7KdvRate = new Decimal('0.18');
    }
  }

  const step7Kdv = step5NetAccommodationBase.isPositive()
    ? step5NetAccommodationBase.multiply(step7KdvRate)
    : Money.zero(currency);

  // Step 8: Gross Folio Total = Matrah + KV + KDV
  const step8GrossFolioTotal = step5NetAccommodationBase
    .add(step6KonaklamaVergisi)
    .add(step7Kdv);

  return {
    step1BaseRate,
    step2EarlyBirdDiscount,
    step3CampaignDiscount,
    step4ChildSupplementsTotal,
    step5NetAccommodationBase,
    step6KonaklamaVergisi,
    step6KvRate,
    step7Kdv,
    step7KdvRate,
    step8GrossFolioTotal,
  };
}

/**
 * 3-Date Kur Farkı & Operational FX Disaggregation Input
 */
export interface ThreeDateFxSplitInput {
  netAmountFx: Money; // R_net,FX
  fxQuoted: Decimal | number | string; // FX rate at contracting/booking
  fxInvoiced: Decimal | number | string; // FX rate at invoice issue date
  fxSettledOrTcmbMark: Decimal | number | string; // FX rate at settlement / TCMB daily mark
  kdvRate?: Decimal | number; // e.g. 0.20 or 0.10 for KDVK Art. 24/c internal extraction
  isPriorYearSettlement?: boolean; // Settlement falls into prior fiscal year
  /**
   * Optional accountant-configured Logo GL account code for favorable kur farkı gains.
   * Defaults to Turkish Tekdüzen standard `'646.01.001'` (Kambiyo Karları);
   * pass `'601.01.001'` explicitly if the accountant books current-year export FX gains under 601.
   */
  gainGlAccountCode?: string;
}

/**
 * 3-Date Kur Farkı & Operational FX Disaggregation Result
 */
export interface ThreeDateFxSplitResult {
  quotedNetTry: Money; // R_net,FX * FX_quoted
  invoicedNetTry: Money; // R_net,FX * FX_invoiced
  commercialFxDriftNetTry: Money; // R_net,FX * (FX_invoiced - FX_quoted)
  accountingKurFarkiGrossTry: Money; // R_net,FX * (FX_settled - FX_invoiced)
  accountingKurFarkiKdvTry: Money; // Extracted KDV per KDVK Art. 24/c
  accountingKurFarkiNetTry: Money; // Gross - KDV
  logoGlAccountCode: string; // Logo GL account routing (default gain: '646.01.001', loss: '656')
  logoGlAccountDescription: string;
}

/**
 * Computes the 3-Date Kur Farkı & Operational FX Disaggregation:
 * 1. Stage A: Commercial FX Drift (invoiced - quoted)
 * 2. Stage B: Accounting Kur Farkı (settled - invoiced)
 * 3. KDVK Art. 24/c gross-bucket internal KDV extraction
 * 4. Logo GL Account code routing:
 *    - 601: Current-year favorable FX gain (Yurtdışı Satışlar / Kur Farkı Gelirleri)
 *    - 646: Prior-year favorable FX gain (Kambiyo Karları)
 *    - 656: Unfavorable FX loss (Kambiyo Zararları)
 */
export function computeThreeDateFxSplit(input: ThreeDateFxSplitInput): ThreeDateFxSplitResult {
  const fxQuoted = toDecimal(input.fxQuoted);
  const fxInvoiced = toDecimal(input.fxInvoiced);
  const fxSettled = toDecimal(input.fxSettledOrTcmbMark);
  const netFx = input.netAmountFx.amount;

  // 1. Quoted net TRY: R_net,FX * FX_quoted
  const quotedNetTry = Money.from(netFx.times(fxQuoted), 'TRY');

  // 2. Invoiced net TRY: R_net,FX * FX_invoiced
  const invoicedNetTry = Money.from(netFx.times(fxInvoiced), 'TRY');

  // 3. Commercial FX Drift: R_net,FX * (FX_invoiced - FX_quoted)
  const commercialFxDriftNetTry = Money.from(
    netFx.times(fxInvoiced.minus(fxQuoted)),
    'TRY',
  );

  // 4. Accounting Kur Farkı Gross: R_net,FX * (FX_settled - FX_invoiced)
  const deltaGross = netFx.times(fxSettled.minus(fxInvoiced));
  const accountingKurFarkiGrossTry = Money.from(deltaGross, 'TRY');

  const defaultGainGl = '646.01.001';
  const configuredGainGl = input.gainGlAccountCode?.trim() || defaultGainGl;

  let accountingKurFarkiKdvTry = Money.zero('TRY');
  let accountingKurFarkiNetTry = accountingKurFarkiGrossTry;
  let logoGlAccountCode: string = configuredGainGl;
  let logoGlAccountDescription = 'Kambiyo Karları (Tekdüzen 646)';

  if (accountingKurFarkiGrossTry.isPositive()) {
    // Favorable FX Difference (Gain)
    const kdvRate = input.kdvRate != null ? toDecimal(input.kdvRate) : new Decimal(0);
    if (kdvRate.greaterThan(0)) {
      // KDVK Art. 24/c: Internal KDV extraction
      // KDV = deltaGross - (deltaGross / (1 + r))
      const divisor = new Decimal(1).plus(kdvRate);
      const netBaseDec = deltaGross.dividedBy(divisor).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      const kdvDec = deltaGross.minus(netBaseDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);

      accountingKurFarkiKdvTry = Money.from(kdvDec, 'TRY');
      accountingKurFarkiNetTry = Money.from(netBaseDec, 'TRY');
    }

    if (input.isPriorYearSettlement) {
      logoGlAccountCode = input.gainGlAccountCode?.trim() || defaultGainGl;
      logoGlAccountDescription = 'Kambiyo Karları (Önceki Yıl / Dönem Sonu Değerleme)';
    } else {
      logoGlAccountCode = configuredGainGl;
      logoGlAccountDescription =
        configuredGainGl.startsWith('601')
          ? 'Yurtdışı Satışlar / Kur Farkı Gelirleri (Cari Yıl)'
          : 'Kambiyo Karları (Tekdüzen 646)';
    }
  } else if (accountingKurFarkiGrossTry.isNegative()) {
    // Unfavorable FX Difference (Loss)
    // Recorded on account 656 without output VAT
    logoGlAccountCode = '656';
    logoGlAccountDescription = 'Kambiyo Zararları';
    accountingKurFarkiKdvTry = Money.zero('TRY');
    accountingKurFarkiNetTry = accountingKurFarkiGrossTry;
  } else {
    // Exact 0.00 difference
    logoGlAccountCode = configuredGainGl;
    logoGlAccountDescription = 'Kur Farkı Bulunmamaktadır (0.00)';
    accountingKurFarkiKdvTry = Money.zero('TRY');
    accountingKurFarkiNetTry = Money.zero('TRY');
  }

  return {
    quotedNetTry,
    invoicedNetTry,
    commercialFxDriftNetTry,
    accountingKurFarkiGrossTry,
    accountingKurFarkiKdvTry,
    accountingKurFarkiNetTry,
    logoGlAccountCode,
    logoGlAccountDescription,
  };
}

export interface GrossInclusiveTaxBreakdown {
  readonly netMoney: Money;
  readonly konaklamaMoney: Money;
  readonly kdvMoney: Money;
  readonly grossMoney: Money;
}

/**
 * Reverse-splits a gross tax-inclusive amount into Net Matrah, Law 7194 Konaklama Vergisi
 * (strictly non-compounding on Net Matrah), and KDV with exact zero-residual kuruş reconciliation.
 *
 * **Decision D1 Kuruş Residual Policy (O-P2-5)**:
 * 1. `netMoney` is rounded to 2 decimal places (`ROUND_HALF_EVEN`) from `gross * 100 / (100 + kdvPct + konaklamaPct)`.
 * 2. `konaklamaMoney` is rounded to 2 decimal places (`ROUND_HALF_EVEN`) from `netMoney * konaklamaPct / 100`
 *    (strictly non-compounding per Law 7194; never applied on top of KDV).
 * 3. `kdvMoney` is computed as the exact residual `grossMoney - netMoney - konaklamaMoney` so that
 *    any ±0.01 TRY kuruş rounding residual is deterministically absorbed into KDV, guaranteeing the
 *    double-entry invariant `netMoney + konaklamaMoney + kdvMoney === grossMoney` across all kuruş values.
 */
export function computeGrossInclusiveTaxBreakdown(
  grossMoney: Money,
  kdvPct: number | Decimal,
  konaklamaPct: number | Decimal,
): GrossInclusiveTaxBreakdown {
  const kdvDec = toDecimal(kdvPct);
  const kvDec = toDecimal(konaklamaPct);
  if (kdvDec.isNegative() || kvDec.isNegative()) {
    throw new InvalidMoneyError('Tax percentages must be non-negative in computeGrossInclusiveTaxBreakdown');
  }
  const divisor = new Decimal(100).plus(kdvDec).plus(kvDec);
  const currency = grossMoney.currency;
  const netMoney = Money.from(grossMoney.amount.times(100).dividedBy(divisor), currency);
  const konaklamaMoney = kvDec.greaterThan(0)
    ? Money.from(netMoney.amount.times(kvDec).dividedBy(100), currency)
    : Money.zero(currency);
  const kdvMoney = grossMoney.subtract(netMoney).subtract(konaklamaMoney);
  return { netMoney, konaklamaMoney, kdvMoney, grossMoney };
}
