import {
  Decimal,
  toDecimal,
  Money,
  allocateKurusWaterfall,
} from '@panoptesh/kernel';

// Re-export core devremülk cooling-off & senet vault functionality for unified domain surface
export {
  evaluateDevremulkCoolingOffAndSenet,
  type DevremulkContractEvaluationInput,
  type DevremulkContractEvaluationResult,
} from '../operations/spa-timeshare-pos-wms-engine.js';

// =============================================================================
// KMK Law 634 Art. 31 Statutory Proxy Cap Evaluator (Canonical Single Source)
// =============================================================================

export type KmkArt31StatutoryRule =
  | 'KMK_634_ART_31_FIVE_PCT'
  | 'KMK_634_ART_31_MAX_TWO';

export interface KmkArt31ProxyLimitEvaluation {
  readonly totalIndependentUnits: number;
  readonly heldProxyCount: number;
  readonly maxProxiesAllowed: number;
  readonly allowed: boolean;
  readonly exceededBy: number;
  readonly statutoryRule: KmkArt31StatutoryRule;
  readonly citation: string;
}

export class KmkArt31ProxyLimitExceededError extends Error {
  readonly code = 'KMK_ART_31_PROXY_CAP_EXCEEDED';
  readonly evaluation: KmkArt31ProxyLimitEvaluation;
  constructor(evaluation: KmkArt31ProxyLimitEvaluation) {
    super(
      `[KMK_ART_31_PROXY_CAP_EXCEEDED] Held proxy count (${evaluation.heldProxyCount}) exceeds KMK Art. 31 statutory cap of ${evaluation.maxProxiesAllowed} for ${evaluation.totalIndependentUnits} independent units (${evaluation.statutoryRule}).`,
    );
    this.name = 'KmkArt31ProxyLimitExceededError';
    this.evaluation = evaluation;
  }
}

/**
 * Canonical Turkish Condominium Law 634 (KMK) Art. 31/4 proxy voting limit evaluator.
 * - For properties with > 40 independent units: max 5% (`Math.floor(totalIndependentUnits * 0.05)`, i.e. 1/20) per proxy holder.
 * - For properties with <= 40 independent units: max 2 proxies per proxy holder.
 */
export function evaluateKmkArt31ProxyLimit(
  totalIndependentUnits: number,
  heldProxyCount: number,
): KmkArt31ProxyLimitEvaluation {
  const safeUnits = Math.max(1, Math.trunc(totalIndependentUnits));
  const safeHeld = Math.max(0, Math.trunc(heldProxyCount));
  const isOverFortyUnits = safeUnits > 40;
  const maxProxiesAllowed = isOverFortyUnits
    ? Math.floor(safeUnits * 0.05)
    : 2;
  const allowed = safeHeld <= maxProxiesAllowed;
  const exceededBy = Math.max(0, safeHeld - maxProxiesAllowed);

  return {
    totalIndependentUnits: safeUnits,
    heldProxyCount: safeHeld,
    maxProxiesAllowed,
    allowed,
    exceededBy,
    statutoryRule: isOverFortyUnits
      ? 'KMK_634_ART_31_FIVE_PCT'
      : 'KMK_634_ART_31_MAX_TWO',
    citation:
      '634 Sayılı Kat Mülkiyeti Kanunu Madde 31/4 (<=40 bağımsız bölümde en fazla 2 vekalet; >40 bağımsız bölümde toplam oy sayısının %5 / 1/20 sınırı)',
  };
}

export interface KmkArt31AssemblyVoteInput {
  readonly rawShareVotes: number | string | Decimal;
  readonly totalPoolShares: number | string | Decimal;
  readonly totalIndependentUnits: number;
  readonly heldProxyCount: number;
  readonly isBoardMember?: boolean;
  readonly isIbraResolution?: boolean;
  readonly ibraConflictExcluded?: boolean;
}

export interface KmkArt31AssemblyVoteEvaluation {
  readonly allowed: boolean;
  readonly errorCode?: 'KMK_ART_31_PROXY_CAP_EXCEEDED' | undefined;
  readonly rawShareVotes: string;
  readonly oneThirdCapLimit: string;
  readonly oneThirdCapApplied: boolean;
  readonly ibraConflictExcluded: boolean;
  readonly cappedEffectiveVotes: string;
  readonly proxyEvaluation: KmkArt31ProxyLimitEvaluation;
}

/**
 * Evaluates full Law 634 KMK Art. 31 General Assembly voting constraints:
 * 1. 1/3 Arsa Payı single-owner voting ceiling (`floor4(totalPoolShares / 3)`).
 * 2. 5% (1/20) proxy holder ceiling (>40 units) or max 2 proxies (<=40 units).
 * 3. Board İbra conflict exclusion (`0.0000` votes for board members on discharge votes).
 */
export function evaluateKmkArt31AssemblyVote(
  input: KmkArt31AssemblyVoteInput,
): KmkArt31AssemblyVoteEvaluation {
  const rawDec = toDecimal(input.rawShareVotes);
  const poolDec = toDecimal(input.totalPoolShares);
  if (!rawDec.isFinite() || rawDec.lte(0) || !poolDec.isFinite() || poolDec.lte(0)) {
    throw new Error('KMK Art. 31 requires positive rawShareVotes and totalPoolShares.');
  }

  const proxyEvaluation = evaluateKmkArt31ProxyLimit(
    input.totalIndependentUnits,
    input.heldProxyCount,
  );
  const oneThirdLimitDec = poolDec
    .dividedBy(new Decimal(3))
    .toDecimalPlaces(4, Decimal.ROUND_DOWN);
  const oneThirdCapApplied = rawDec.greaterThan(oneThirdLimitDec);
  const afterOneThirdDec = (oneThirdCapApplied ? oneThirdLimitDec : rawDec).toDecimalPlaces(
    4,
    Decimal.ROUND_DOWN,
  );

  const ibraConflictExcluded =
    input.ibraConflictExcluded === true ||
    (input.isBoardMember === true && input.isIbraResolution === true);

  const cappedEffectiveVotes = ibraConflictExcluded
    ? '0.0000'
    : afterOneThirdDec.toFixed(4);

  return {
    allowed: proxyEvaluation.allowed,
    ...(proxyEvaluation.allowed ? {} : { errorCode: 'KMK_ART_31_PROXY_CAP_EXCEEDED' as const }),
    rawShareVotes: rawDec.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4),
    oneThirdCapLimit: oneThirdLimitDec.toFixed(4),
    oneThirdCapApplied,
    ibraConflictExcluded,
    cappedEffectiveVotes,
    proxyEvaluation,
  };
}

/**
 * Statutory KMK Art. 20 monthly 5% simple delay compensation (`gecikme tazminatı`),
 * calculated on a daily simple basis (`principal * 0.05 * overdueDays / 30`) with zero compounding.
 */
export function computeKmkArt20DelayInterestKurus(
  principalRemainingKurus: bigint,
  overdueDays: number,
): bigint {
  if (principalRemainingKurus <= 0n || overdueDays <= 0) {
    return 0n;
  }
  const exactKurus = new Decimal(principalRemainingKurus.toString())
    .times(new Decimal('0.05'))
    .times(new Decimal(Math.trunc(overdueDays)))
    .dividedBy(new Decimal(30));
  return BigInt(exactKurus.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// =============================================================================
// EPDK 1:1 Sub-Meter Utility Cost Reflection Engine (TS-09)
// Under Turkish Energy Market Regulatory Authority (EPDK) secondary sub-metering
// regulations, timeshare & condominium management CANNOT add any commercial profit
// markup when rebilling utility master invoices (Electricity kWh, Gas m3, Water m3).
// All technical loss / common area consumption must be allocated strictly by Arsa Payı.
// =============================================================================

export type EpdkUtilityType = 'ELECTRICITY_KWH' | 'THERMAL_GAS_M3' | 'WATER_M3';

export class EpdkProfitMarkupForbiddenError extends Error {
  readonly code = 'EPDK_PROFIT_MARKUP_FORBIDDEN';
  constructor(
    message = 'EPDK regulations strictly prohibit commercial profit markups on secondary sub-meter utility rebilling (Zero-Markup Law).',
  ) {
    super(`[EPDK_PROFIT_MARKUP_FORBIDDEN] ${message}`);
    this.name = 'EpdkProfitMarkupForbiddenError';
  }
}

export class EpdkInvalidNegativeMeterReadingError extends Error {
  readonly code = 'INVALID_NEGATIVE_METER_READING';
  constructor(
    message = 'Invalid negative meter reading delta: endIndex cannot be less than startIndex.',
  ) {
    super(`[INVALID_NEGATIVE_METER_READING] ${message}`);
    this.name = 'EpdkInvalidNegativeMeterReadingError';
  }
}

export interface EpdkUnitReadingInput {
  readonly unitId: string;
  readonly ownerOrGuestId: string;
  readonly startIndex: string | Decimal;
  readonly endIndex: string | Decimal;
  readonly arsaPayiWeight: string | Decimal;
}

export interface EpdkSubMeterAllocationInput {
  readonly utilityType: EpdkUtilityType;
  readonly masterSupplierInvoiceId: string;
  readonly masterInvoiceNetMoney: Money;
  readonly masterInvoiceKdvMoney: Money;
  readonly masterTotalConsumptionUnits: Decimal | string;
  readonly attemptedProfitMarkupKurus?: bigint | undefined;
  readonly unitReadings: readonly EpdkUnitReadingInput[];
}

export interface EpdkUnitAllocationLine {
  readonly unitId: string;
  readonly ownerOrGuestId: string;
  readonly startIndex: Decimal;
  readonly endIndex: Decimal;
  readonly meteredConsumption: Decimal;
  readonly arsaPayiWeight: Decimal;
  readonly commonAreaAllocatedConsumption: Decimal;
  readonly totalEffectiveConsumption: Decimal;
  readonly allocatedNetMoney: Money;
  readonly allocatedKdvMoney: Money;
  readonly allocatedGrossMoney: Money;
  readonly effectiveUnitCostGrossDecimal: Decimal;
}

export interface EpdkSubMeterAllocationResult {
  readonly utilityType: EpdkUtilityType;
  readonly masterSupplierInvoiceId: string;
  readonly masterTotalConsumptionUnits: Decimal;
  readonly totalSubMeteredConsumption: Decimal;
  readonly commonAreaConsumption: Decimal;
  readonly masterInvoiceNetMoney: Money;
  readonly masterInvoiceKdvMoney: Money;
  readonly masterInvoiceGrossMoney: Money;
  readonly totalAllocatedNetMoney: Money;
  readonly totalAllocatedKdvMoney: Money;
  readonly totalAllocatedGrossMoney: Money;
  readonly residualNetKurus: bigint;
  readonly residualKdvKurus: bigint;
  readonly residualGrossKurus: bigint;
  readonly allocations: readonly EpdkUnitAllocationLine[];
  readonly statutoryCompliance: {
    readonly epdkZeroMarkupEnforced: boolean;
    readonly citation: string;
  };
}

/**
 * Computes 1:1 Secondary Sub-Meter Utility Cost Allocation under EPDK Regulations (TS-09).
 *
 * Rules:
 * 1. Gate 1 (EPDK Zero-Markup Law): If `attemptedProfitMarkupKurus > 0n`, immediately throws `EpdkProfitMarkupForbiddenError`.
 * 2. Gate 2 (Meter Reading Validation): Rejects negative index deltas with `EpdkInvalidNegativeMeterReadingError`.
 * 3. Gate 3 (Common Area & Technical Loss Allocation via `allocateKurusWaterfall`):
 *    - Common area difference (`masterTotal - subMeteredSum`) is allocated across units by `arsaPayiWeight`.
 *    - Metered consumption is allocated directly by unit consumption.
 *    - Exact kuruş zero-residual distribution for both Net and KDV components.
 */
export function computeEpdkSubMeterCostReflection(
  input: EpdkSubMeterAllocationInput,
): EpdkSubMeterAllocationResult {
  // Gate 1: EPDK Zero-Markup Law
  if (
    input.attemptedProfitMarkupKurus !== undefined &&
    input.attemptedProfitMarkupKurus > 0n
  ) {
    throw new EpdkProfitMarkupForbiddenError();
  }

  const masterTotal = toDecimal(input.masterTotalConsumptionUnits);
  const masterGross = input.masterInvoiceNetMoney.add(input.masterInvoiceKdvMoney);

  if (input.unitReadings.length === 0) {
    const zeroNet = Money.zero(input.masterInvoiceNetMoney.currency);
    const zeroKdv = Money.zero(input.masterInvoiceKdvMoney.currency);
    return {
      utilityType: input.utilityType,
      masterSupplierInvoiceId: input.masterSupplierInvoiceId,
      masterTotalConsumptionUnits: masterTotal,
      totalSubMeteredConsumption: new Decimal(0),
      commonAreaConsumption: masterTotal,
      masterInvoiceNetMoney: input.masterInvoiceNetMoney,
      masterInvoiceKdvMoney: input.masterInvoiceKdvMoney,
      masterInvoiceGrossMoney: masterGross,
      totalAllocatedNetMoney: zeroNet,
      totalAllocatedKdvMoney: zeroKdv,
      totalAllocatedGrossMoney: zeroNet.add(zeroKdv),
      residualNetKurus: input.masterInvoiceNetMoney.toKurus(),
      residualKdvKurus: input.masterInvoiceKdvMoney.toKurus(),
      residualGrossKurus: masterGross.toKurus(),
      allocations: [],
      statutoryCompliance: {
        epdkZeroMarkupEnforced: true,
        citation:
          'EPDK İkincil Dağıtım ve Alt Sayaç Düzenlemeleri & 634 Sayılı KMK Madde 20 (Zero-Markup Pass-Through)',
      },
    };
  }

  // Gate 2: Meter Reading Validation & Consumption Calculation
  let totalSubMeteredConsumption = new Decimal(0);
  let totalArsaPayiWeight = new Decimal(0);

  const parsedUnits: Array<{
    unitId: string;
    ownerOrGuestId: string;
    startIndex: Decimal;
    endIndex: Decimal;
    meteredConsumption: Decimal;
    arsaPayiWeight: Decimal;
  }> = [];

  for (const reading of input.unitReadings) {
    const start = toDecimal(reading.startIndex);
    const end = toDecimal(reading.endIndex);
    const arsaPayi = toDecimal(reading.arsaPayiWeight);

    const meteredConsumption = end.minus(start);
    if (meteredConsumption.isNegative()) {
      throw new EpdkInvalidNegativeMeterReadingError();
    }

    totalSubMeteredConsumption = totalSubMeteredConsumption.plus(meteredConsumption);
    totalArsaPayiWeight = totalArsaPayiWeight.plus(arsaPayi);

    parsedUnits.push({
      unitId: reading.unitId,
      ownerOrGuestId: reading.ownerOrGuestId,
      startIndex: start,
      endIndex: end,
      meteredConsumption,
      arsaPayiWeight: arsaPayi,
    });
  }

  // Common area / technical loss
  const commonAreaConsumption = masterTotal.greaterThan(totalSubMeteredConsumption)
    ? masterTotal.minus(totalSubMeteredConsumption)
    : new Decimal(0);

  // Gate 3: Effective Consumption and Weights
  const effectiveConsumptions: Decimal[] = [];
  const commonAreaAllocations: Decimal[] = [];

  for (const unit of parsedUnits) {
    let commonShare = new Decimal(0);
    if (commonAreaConsumption.greaterThan(0)) {
      if (totalArsaPayiWeight.greaterThan(0)) {
        commonShare = commonAreaConsumption
          .times(unit.arsaPayiWeight)
          .dividedBy(totalArsaPayiWeight);
      } else {
        commonShare = commonAreaConsumption.dividedBy(parsedUnits.length);
      }
    }
    commonAreaAllocations.push(commonShare);

    const effective = unit.meteredConsumption.plus(commonShare);
    effectiveConsumptions.push(effective);
  }

  // Determine allocation weights for allocateKurusWaterfall
  const weights: Decimal[] = effectiveConsumptions.map((c) =>
    c.greaterThan(0) ? c : new Decimal(0),
  );
  const sumWeights = weights.reduce((acc, w) => acc.plus(w), new Decimal(0));

  // Fallback weights if total effective consumption is 0 (equal distribution)
  const allocationWeights = sumWeights.greaterThan(0)
    ? weights
    : parsedUnits.map(() => new Decimal(1));

  // Zero-Residual Kuruş Waterfall Allocation
  const allocatedNetMoneyList = allocateKurusWaterfall(
    input.masterInvoiceNetMoney,
    allocationWeights,
  );
  const allocatedKdvMoneyList = allocateKurusWaterfall(
    input.masterInvoiceKdvMoney,
    allocationWeights,
  );

  let sumAllocatedNetKurus = 0n;
  let sumAllocatedKdvKurus = 0n;
  const allocations: EpdkUnitAllocationLine[] = [];

  for (let i = 0; i < parsedUnits.length; i++) {
    const unit = parsedUnits[i]!;
    const netMoney = allocatedNetMoneyList[i]!;
    const kdvMoney = allocatedKdvMoneyList[i]!;
    const grossMoney = netMoney.add(kdvMoney);

    sumAllocatedNetKurus += netMoney.toKurus();
    sumAllocatedKdvKurus += kdvMoney.toKurus();

    const totalEff = effectiveConsumptions[i]!;
    const commonShare = commonAreaAllocations[i]!;

    const effectiveUnitCostGrossDecimal = totalEff.greaterThan(0)
      ? toDecimal(grossMoney.toKurus())
          .dividedBy(100)
          .dividedBy(totalEff)
      : new Decimal(0);

    allocations.push({
      unitId: unit.unitId,
      ownerOrGuestId: unit.ownerOrGuestId,
      startIndex: unit.startIndex,
      endIndex: unit.endIndex,
      meteredConsumption: unit.meteredConsumption,
      arsaPayiWeight: unit.arsaPayiWeight,
      commonAreaAllocatedConsumption: commonShare,
      totalEffectiveConsumption: totalEff,
      allocatedNetMoney: netMoney,
      allocatedKdvMoney: kdvMoney,
      allocatedGrossMoney: grossMoney,
      effectiveUnitCostGrossDecimal,
    });
  }

  const totalAllocatedNetMoney = Money.fromKurus(
    sumAllocatedNetKurus,
    input.masterInvoiceNetMoney.currency,
  );
  const totalAllocatedKdvMoney = Money.fromKurus(
    sumAllocatedKdvKurus,
    input.masterInvoiceKdvMoney.currency,
  );
  const totalAllocatedGrossMoney = totalAllocatedNetMoney.add(totalAllocatedKdvMoney);

  const residualNetKurus =
    input.masterInvoiceNetMoney.toKurus() - sumAllocatedNetKurus;
  const residualKdvKurus =
    input.masterInvoiceKdvMoney.toKurus() - sumAllocatedKdvKurus;
  const residualGrossKurus = masterGross.toKurus() - totalAllocatedGrossMoney.toKurus();

  return {
    utilityType: input.utilityType,
    masterSupplierInvoiceId: input.masterSupplierInvoiceId,
    masterTotalConsumptionUnits: masterTotal,
    totalSubMeteredConsumption,
    commonAreaConsumption,
    masterInvoiceNetMoney: input.masterInvoiceNetMoney,
    masterInvoiceKdvMoney: input.masterInvoiceKdvMoney,
    masterInvoiceGrossMoney: masterGross,
    totalAllocatedNetMoney,
    totalAllocatedKdvMoney,
    totalAllocatedGrossMoney,
    residualNetKurus,
    residualKdvKurus,
    residualGrossKurus,
    allocations,
    statutoryCompliance: {
      epdkZeroMarkupEnforced: true,
      citation:
        'EPDK İkincil Dağıtım ve Alt Sayaç Düzenlemeleri & 634 Sayılı KMK Madde 20 (Zero-Markup Pass-Through)',
    },
  };
}
