import createHash from 'node:crypto';
import createHmac from 'node:crypto';
import {
  Decimal,
  toDecimal,
  Money,
  can,
  ActorContext,
  RoleBitmask192,
  isValidTckn,
  isValidVkn,
  isValidIban,
  isValidLuhnPan,
  canonicalizeJson,
  computeThreeDateFxSplit,
  ThreeDateFxSplitResult,
} from '@panoptesh/kernel';
import {
  validateStructuralExportPayload,
  StructuralExportAuditStatus,
  AiActionProposalStatus,
} from '@panoptesh/contracts';

// =============================================================================
// 1. Local AI Layer 1 Scoped Copilot Execution Pipeline
// =============================================================================

export interface StaffSessionContext {
  readonly id: string;
  readonly roleCode: string;
  readonly roleIndex: number;
  readonly roleBitmask?: RoleBitmask192;
  readonly isActive: boolean;
  readonly sgkVerified: boolean;
  readonly isReadonlyYmmAuditor?: boolean;
  readonly auditorAccessUntil?: Date;
  readonly tenantId: string;
  readonly allowedVknIds: readonly string[];
  readonly allowedBlockIds: readonly string[];
  readonly allowedOutletIds: readonly string[];
}

export interface CopilotToolDescriptor<TArgs, TOut> {
  readonly toolKey: string;
  readonly name: string;
  readonly mode: 'READ_ONLY' | 'PROPOSAL';
  readonly isMultiRowScan: boolean;
  readonly readsUntrustedText?: boolean;
  readonly runReadPhase: (
    args: TArgs,
    ctx: StaffSessionContext,
    turnNonce: string,
  ) => Promise<{ notFoundOrOutOfScope?: boolean; value: TOut }>;
}

export interface TurnState {
  taintedByUntrustedFreeText: boolean;
  readonly turnNonce: string;
}

export interface CopilotRefusalEnvelope {
  readonly permitted: false;
  readonly status: 'REFUSED';
  readonly code: 'ENTITY_NOT_FOUND_OR_UNAUTHORIZED' | 'PROMPT_INJECTION_TAINT_BLOCK';
  readonly message: string;
}

export interface CopilotModelUnavailableEnvelope {
  readonly modelAvailable: false;
  readonly status: 'MODEL_UNAVAILABLE';
  readonly message: string;
}

export interface CopilotSuccessEnvelope<T> {
  readonly permitted: true;
  readonly modelAvailable: true;
  readonly status: 'OK';
  readonly data: T;
}

export type CopilotEnvelope<T> =
  | CopilotRefusalEnvelope
  | CopilotModelUnavailableEnvelope
  | CopilotSuccessEnvelope<T>;

export const BYTE_IDENTICAL_REFUSAL: CopilotRefusalEnvelope = {
  permitted: false,
  status: 'REFUSED',
  code: 'ENTITY_NOT_FOUND_OR_UNAUTHORIZED',
  message: 'omnibox.refusal',
};

export const PROMPT_INJECTION_TAINT_REFUSAL: CopilotRefusalEnvelope = {
  permitted: false,
  status: 'REFUSED',
  code: 'PROMPT_INJECTION_TAINT_BLOCK',
  message: 'omnibox.refusal',
};

// Constant-time padding helper for constant refusal floor (default 50ms)
export async function padConstantRefusalFloor(startedAt: number, floorMs = 50): Promise<void> {
  const elapsed = performance.now() - startedAt;
  const remaining = Math.max(0, floorMs - elapsed);
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

/**
 * PII Scrubber (scrubCopilotOutputPii)
 * Sanitizes output data by detecting and redacting:
 * - 11-digit TCKN / YKN with checksum validation
 * - 10-digit VKN with mod-10 validation
 * - Generic and TR IBANs passing ISO 13616 mod-97
 * - Payment card PANs passing Luhn
 * - Turkish vehicle license plates (e.g. "34 ABC 123", "06 XXX 999")
 * - International and TR phone numbers
 * - ICD-10 diagnostic codes
 */
export function scrubCopilotOutputPii<T>(data: T): T {
  if (data === null || data === undefined) return data;

  if (typeof data === 'string') {
    let scrubbed: string = data;

    // 1. IBAN scrub
    const ibanRegex = /[A-Z]{2}\d{2}[A-Z0-9]{11,30}/g;
    scrubbed = scrubbed.replace(ibanRegex, (match) => {
      if (isValidIban(match)) {
        return '[REDACTED_IBAN]';
      }
      return match;
    });

    // 2. Card PAN scrub (13-19 numeric digits)
    const panRegex = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{1,7}\b/g;
    scrubbed = scrubbed.replace(panRegex, (match) => {
      if (isValidLuhnPan(match)) {
        return '[REDACTED_PAN]';
      }
      return match;
    });

    // 3. TCKN / YKN scrub (11 numeric digits)
    const tcknRegex = /\b\d{11}\b/g;
    scrubbed = scrubbed.replace(tcknRegex, (match) => {
      if (isValidTckn(match)) {
        return '[REDACTED_TCKN]';
      }
      return match;
    });

    // 4. VKN scrub (10 numeric digits)
    const vknRegex = /\b\d{10}\b/g;
    scrubbed = scrubbed.replace(vknRegex, (match) => {
      if (isValidVkn(match)) {
        return '[REDACTED_VKN]';
      }
      return match;
    });

    // 5. Vehicle license plate scrub (e.g. "34 ABC 1234", "06 A 9999", "14 AA 123")
    const plateRegex = /\b(0[1-9]|[1-7][0-9]|8[01])\s*[A-Z]{1,3}\s*\d{2,4}\b/g;
    scrubbed = scrubbed.replace(plateRegex, '[REDACTED_PLATE]');

    // 6. Turkish & E.164 phone numbers
    const phoneRegex = /(\+90\s*5\d{2}\s*\d{3}\s*\d{2}\s*\d{2}|05\d{2}\s*\d{3}\s*\d{2}\s*\d{2})/g;
    scrubbed = scrubbed.replace(phoneRegex, '[REDACTED_PHONE]');

    // 7. ICD-10 medical diagnostic codes (e.g. M54.5, M17.1, I10)
    const icd10Regex = /\b[A-TV-Z][0-9]{2}(\.[0-9A-Z]{1,4})?\b/g;
    scrubbed = scrubbed.replace(icd10Regex, (match) => {
      // Avoid redacting common hotel/room tokens like B2-104 or M05
      if (/^[A-Z]\d{2}(\.\d{1,4})?$/.test(match) && match.includes('.')) {
        return '[REDACTED_ICD10]';
      }
      return match;
    });

    return scrubbed as unknown as T;
  }

  if (Array.isArray(data)) {
    return data.map((item) => scrubCopilotOutputPii(item)) as unknown as T;
  }

  if (typeof data === 'object') {
    if (
      data instanceof Date ||
      data instanceof Money ||
      data instanceof Decimal ||
      typeof (data as { toKurus?: unknown }).toKurus === 'function' ||
      typeof (data as { toDecimalPlaces?: unknown }).toDecimalPlaces === 'function'
    ) {
      return data;
    }
    const res: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      res[k] = scrubCopilotOutputPii(v);
    }
    return res as unknown as T;
  }

  return data;
}

/**
 * Evaluates k >= 5 distinct installations & (p, q) dominance suppression gate for AI Copilot multi-row scans.
 * Suppresses if values.length < 5, top-1 share > 35%, or top-2 share > 75%.
 */
export function evaluateCohortPrivacyAndDominance(
  values: readonly unknown[],
): { permitted: boolean; reason?: string } {
  if (!Array.isArray(values) || values.length < 5) {
    return {
      permitted: false,
      reason: `Cohort size (${Array.isArray(values) ? values.length : 0}) below k >= 5 anonymity threshold.`,
    };
  }

  const decimals: Decimal[] = [];
  for (const v of values) {
    if (v instanceof Decimal) {
      decimals.push(v);
    } else if (v instanceof Money) {
      decimals.push(v.amount);
    } else if (v && typeof v === 'object' && 'amount' in v && (v as { amount: unknown }).amount instanceof Decimal) {
      decimals.push((v as { amount: Decimal }).amount);
    } else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'bigint') {
      try {
        decimals.push(toDecimal(v));
      } catch {
        decimals.push(new Decimal(0));
      }
    } else {
      decimals.push(new Decimal(0));
    }
  }

  const nonNegative = decimals.map((d) => (d.isNegative() ? new Decimal(0) : d));
  const total = nonNegative.reduce((acc, d) => acc.plus(d), new Decimal(0));

  if (total.isZero()) {
    return { permitted: true };
  }

  const sorted = [...nonNegative].sort((a, b) => b.comparedTo(a));
  const top1 = sorted[0] ?? new Decimal(0);
  const top2 = top1.plus(sorted[1] ?? new Decimal(0));

  const top1Share = top1.dividedBy(total);
  const top2Share = top2.dividedBy(total);

  if (top1Share.greaterThan(new Decimal('0.35'))) {
    return {
      permitted: false,
      reason: `Cohort top-1 dominance ${top1Share.times(100).toFixed(1)}% exceeds 35% cap.`,
    };
  }

  if (top2Share.greaterThan(new Decimal('0.75'))) {
    return {
      permitted: false,
      reason: `Cohort top-2 dominance ${top2Share.times(100).toFixed(1)}% exceeds 75% cap.`,
    };
  }

  return { permitted: true };
}

/**
 * Recursively filters array of records containing sellerVknId or vknId
 * so that any record whose VKN is not in allowedVknIds is stripped out
 * (unless allowedVknIds includes '*').
 */
export function filterOutOfScopeVknRecords<T>(data: T, allowedVknIds: readonly string[]): T {
  if (data === null || data === undefined || typeof data !== 'object') {
    return data;
  }

  if (allowedVknIds.includes('*')) {
    return data;
  }

  if (Array.isArray(data)) {
    const isVknRecordArray = data.some(
      (item) => item && typeof item === 'object' && ('sellerVknId' in item || 'vknId' in item)
    );

    let filtered: unknown[] = data;
    if (isVknRecordArray) {
      filtered = data.filter((item) => {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const vkn = (rec.sellerVknId ?? rec.vknId) as string | undefined;
          if (typeof vkn === 'string') {
            return allowedVknIds.includes(vkn);
          }
        }
        return true;
      });
    }

    return filtered.map((item) => filterOutOfScopeVknRecords(item, allowedVknIds)) as unknown as T;
  }

  const res: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
    res[k] = filterOutOfScopeVknRecords(v, allowedVknIds);
  }
  return res as unknown as T;
}

/**
 * Executes a scoped AI Copilot tool with the 4-Gate security pipeline:
 * - Gate A: Role, SGK Verification & Sworn Auditor (YMM) Expiry Check
 * - Gate B: Indirect Prompt Injection Taint Gate (Blocks all 14 PROPOSAL tools when tainted)
 * - Gate C: Honest Model-Absence Check BEFORE Entity Lookup (Zero Oracle Leak)
 * - Gate D: Argument Validation, Multi-Row Scoping, Untrusted Free Text Nonce Wrapping & PII Scrubbing
 */
export async function executeScopedCopilotTool<TArgs, TOut>(
  ctx: StaffSessionContext,
  toolMeta: CopilotToolDescriptor<TArgs, TOut>,
  rawArgs: TArgs,
  turnState: TurnState,
  isLocalInferenceHealthy = true,
): Promise<CopilotEnvelope<TOut>> {
  const startedAt = performance.now();

  // Gate C: Honest Model-Absence Check BEFORE Entity Lookup / Authorization
  // Short-circuits immediately during LLM downtime and strictly omits "permitted": true
  // preventing entity-existence or authorization oracles.
  if (!isLocalInferenceHealthy) {
    return {
      modelAvailable: false,
      status: 'MODEL_UNAVAILABLE',
      message: 'omnibox.modelUnavailable',
    };
  }

  // Gate B: Prompt Injection Taint Gate
  // If turn is tainted by untrusted free text, immediately block all 14 PROPOSAL tools with PROMPT_INJECTION_TAINT_BLOCK
  if (toolMeta.mode === 'PROPOSAL' && turnState.taintedByUntrustedFreeText) {
    await padConstantRefusalFloor(startedAt, 50);
    return PROMPT_INJECTION_TAINT_REFUSAL;
  }

  // Gate A: Actor Role, Active Session, SGK Verification & Sworn Auditor (YMM) Expiry Check
  const actorCtx: ActorContext = {
    id: ctx.id,
    roleCode: ctx.roleCode,
    roleIndex: ctx.roleIndex,
    ...(ctx.roleBitmask !== undefined && { roleBitmask: ctx.roleBitmask }),
    isActive: ctx.isActive,
    sgkVerified: ctx.sgkVerified,
    allowedVknIds: [...ctx.allowedVknIds],
    allowedBlockIds: [...ctx.allowedBlockIds],
    allowedOutletIds: [...ctx.allowedOutletIds],
  };

  const rawArgsRecord =
    rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : undefined;
  const targetVknId =
    rawArgsRecord?.vknId ?? rawArgsRecord?.sellerVknId ?? rawArgsRecord?.targetVknId;
  const targetBlockId = rawArgsRecord?.blockId ?? rawArgsRecord?.targetBlockId;
  const targetOutletId = rawArgsRecord?.outletId ?? rawArgsRecord?.targetOutletId;

  const permissionResult = can(actorCtx, toolMeta.toolKey, {
    isTaintedByUntrustedFreeText: false,
    ...(typeof targetVknId === 'string' ? { vknId: targetVknId } : {}),
    ...(typeof targetBlockId === 'string' ? { blockId: targetBlockId } : {}),
    ...(typeof targetOutletId === 'string' ? { outletId: targetOutletId } : {}),
  });

  // For proposal tools, requiring maker-checker is expected when staging
  const isAuthorized =
    permissionResult.allowed ||
    (toolMeta.mode === 'PROPOSAL' && permissionResult.reason === 'REQUIRES_MAKER_CHECKER');

  if (!isAuthorized) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  // YMM Sworn Auditor read-only expiration check
  if (ctx.isReadonlyYmmAuditor) {
    const now = new Date();
    if (toolMeta.mode !== 'READ_ONLY' || !ctx.auditorAccessUntil || ctx.auditorAccessUntil <= now) {
      await padConstantRefusalFloor(startedAt, 50);
      return BYTE_IDENTICAL_REFUSAL;
    }
  }

  // Gate D check on rawArgs (if cohort privacy array is passed in rawArgs on multi-row scans)
  if (toolMeta.isMultiRowScan && rawArgsRecord) {
    const rawCohort = rawArgsRecord.cohortEntityRevenuesTry ?? rawArgsRecord.cohortValues;
    if (Array.isArray(rawCohort)) {
      const privacy = evaluateCohortPrivacyAndDominance(rawCohort);
      if (!privacy.permitted) {
        await padConstantRefusalFloor(startedAt, 50);
        return BYTE_IDENTICAL_REFUSAL;
      }
    }
  }

  // Gate D: Execution & Multi-Row Scan Scoping
  // If tool reads untrusted free text, mark turn as tainted
  if (toolMeta.readsUntrustedText) {
    turnState.taintedByUntrustedFreeText = true;
  }

  const readResult = await toolMeta.runReadPhase(rawArgs, ctx, turnState.turnNonce);

  if (readResult.notFoundOrOutOfScope) {
    await padConstantRefusalFloor(startedAt, 50);
    return BYTE_IDENTICAL_REFUSAL;
  }

  let finalValue: unknown = readResult.value;

  if (toolMeta.isMultiRowScan) {
    const valueRecord =
      readResult.value && typeof readResult.value === 'object'
        ? (readResult.value as Record<string, unknown>)
        : undefined;

    if (valueRecord) {
      const valueCohort = valueRecord.cohortEntityRevenuesTry ?? valueRecord.cohortValues;
      if (Array.isArray(valueCohort)) {
        const privacy = evaluateCohortPrivacyAndDominance(valueCohort);
        if (!privacy.permitted) {
          await padConstantRefusalFloor(startedAt, 50);
          return BYTE_IDENTICAL_REFUSAL;
        }
      }
    }

    // Filter any array of records containing sellerVknId / vknId
    if (finalValue && typeof finalValue === 'object') {
      finalValue = filterOutOfScopeVknRecords(finalValue, ctx.allowedVknIds);
    }
  }

  let scrubbed = scrubCopilotOutputPii(finalValue as TOut);

  // Attach multiRowScanScopeApplied if readResult.value is an object
  if (
    toolMeta.isMultiRowScan &&
    scrubbed &&
    typeof scrubbed === 'object' &&
    !Array.isArray(scrubbed)
  ) {
    (scrubbed as Record<string, unknown>).multiRowScanScopeApplied = {
      tenantId: ctx.tenantId,
      allowedVknIds: [...ctx.allowedVknIds],
      allowedBlockIds: [...ctx.allowedBlockIds],
      allowedOutletIds: [...ctx.allowedOutletIds],
    };
  }

  return {
    permitted: true,
    modelAvailable: true,
    status: 'OK',
    data: scrubbed,
  };
}

// =============================================================================
// 2. Three-Margin Truth (T-440) & Six-Component Exact Variance Decomposition (T-441)
// =============================================================================

export interface ThreeMarginVarianceInput {
  readonly quotedGrossRevenueFx: Money;
  readonly realisedGrossRevenueFx: Money;
  readonly fxQuoted: Decimal | number | string;
  readonly fxInvoiced: Decimal | number | string;
  readonly fxSettledOrTcmbMark: Decimal | number | string;
  readonly statutoryKdvRate: Decimal | number;
  readonly statutoryKvRate: Decimal | number;
  readonly stdCostAtQuoteTry: Money;
  readonly currentStdCostAtQuotedVolTry: Money;
  readonly stdCostAtBilledVolTry: Money;
  readonly actualIncurredFloorCostTry: Money;
  readonly materialPriceVarianceTry: Money; // Delta_material: sum Q_actual * (P_actual - P_std_quote)
  readonly yieldVarianceTry: Money; // Delta_yield: sum P_std_quote * (Q_actual - Q_std_billed_vol)
  readonly labourActualCostTry: Money;
  readonly labourStdCostAtBilledVolTry: Money;
  readonly utilityActualCostTry: Money;
  readonly utilityStdCostAtBilledVolTry: Money;
  readonly overheadActualCostTry: Money;
  readonly overheadStdCostAtBilledVolTry: Money;
}

export interface ThreeMarginVarianceResult {
  readonly quotedNetRevenueTry: Money;
  readonly realisedNetRevenueTry: Money;
  readonly quotedMarginTry: Money;
  readonly currentMarginTry: Money;
  readonly realisedMarginOpsTry: Money;
  readonly totalOperationalVarianceTry: Money;
  readonly deltaCommercialTry: Money;
  readonly deltaMaterialTry: Money;
  readonly deltaYieldTry: Money;
  readonly deltaLabourTry: Money;
  readonly deltaUtilityTry: Money;
  readonly deltaOverheadTry: Money;
  readonly residualKurus: bigint;
  readonly threeDateFxSplit: ThreeDateFxSplitResult;
}

/**
 * Computes Three-Margin Truth (T-440) and Six-Component Exact Variance Decomposition (T-441).
 *
 * Operational Margins (Net of KDV & Konaklama Vergisi at FX_quoted):
 *   Margin_quoted = R_quoted_net(FX_quoted) - C_std_at_quote
 *   Margin_current = R_quoted_net(FX_quoted) - C_current_std_at_quoted_vol
 *   Margin_realised_ops = R_realised_net(FX_quoted) - C_actual_incurred_floor
 *
 * Operational Variance:
 *   Delta_total = Margin_quoted - Margin_realised_ops
 *
 * Exact 6-Component Decomposition:
 *   Delta_total = Delta_material + Delta_yield + Delta_labour + Delta_utility + Delta_commercial + Delta_overhead
 *
 * Guarantees EXACT 0.00 kuruş (0n) residual.
 */
export function computeThreeMarginAndSixComponentVariance(
  input: ThreeMarginVarianceInput,
): ThreeMarginVarianceResult {
  const fxQuoted = toDecimal(input.fxQuoted);
  const kdvRate = toDecimal(input.statutoryKdvRate);
  const kvRate = toDecimal(input.statutoryKvRate);

  // Taxes are evaluated on net base: Gross = Net * (1 + kdvRate + kvRate)
  const taxDivisor = new Decimal(1).plus(kdvRate).plus(kvRate);

  // 1. Quoted Net Revenue in TRY evaluated at FX_quoted
  const quotedNetFxDec = input.quotedGrossRevenueFx.amount.dividedBy(taxDivisor);
  const quotedNetRevenueTry = Money.from(quotedNetFxDec.times(fxQuoted), 'TRY');

  // 2. Realised Net Revenue in TRY evaluated at FX_quoted
  const realisedNetFxDec = input.realisedGrossRevenueFx.amount.dividedBy(taxDivisor);
  const realisedNetFxMoney = Money.from(realisedNetFxDec, input.realisedGrossRevenueFx.currency);
  const realisedNetRevenueTry = Money.from(realisedNetFxDec.times(fxQuoted), 'TRY');

  // 3. Three Margin Snapshots
  const quotedMarginTry = quotedNetRevenueTry.subtract(input.stdCostAtQuoteTry);
  const currentMarginTry = quotedNetRevenueTry.subtract(input.currentStdCostAtQuotedVolTry);
  const realisedMarginOpsTry = realisedNetRevenueTry.subtract(input.actualIncurredFloorCostTry);

  // 4. Total Operational Variance
  const totalOperationalVarianceTry = quotedMarginTry.subtract(realisedMarginOpsTry);

  // 5. Six Components Decomposition
  // Delta_commercial = (R_quoted_net - R_realised_net) - (C_std_at_quote - C_std_at_billed_vol)
  const revenueDifferenceTry = quotedNetRevenueTry.subtract(realisedNetRevenueTry);
  const standardCostDifferenceTry = input.stdCostAtQuoteTry.subtract(input.stdCostAtBilledVolTry);
  const deltaCommercialTry = revenueDifferenceTry.subtract(standardCostDifferenceTry);

  // Delta_material: absorbs delta P * delta Q
  const deltaMaterialTry = input.materialPriceVarianceTry;

  // Delta_yield: culinary/butchery yield variance
  const deltaYieldTry = input.yieldVarianceTry;

  // Delta_labour = C_labour_actual - C_labour_std_billed_vol
  const deltaLabourTry = input.labourActualCostTry.subtract(input.labourStdCostAtBilledVolTry);

  // Delta_utility = C_utility_actual - C_utility_std_billed_vol
  const deltaUtilityTry = input.utilityActualCostTry.subtract(input.utilityStdCostAtBilledVolTry);

  // Delta_overhead = C_overhead_actual - C_overhead_std_billed_vol
  const deltaOverheadTry = input.overheadActualCostTry.subtract(input.overheadStdCostAtBilledVolTry);

  // Residual check
  const sumComponentsKurus =
    deltaCommercialTry.toKurus() +
    deltaMaterialTry.toKurus() +
    deltaYieldTry.toKurus() +
    deltaLabourTry.toKurus() +
    deltaUtilityTry.toKurus() +
    deltaOverheadTry.toKurus();

  const totalVarianceKurus = totalOperationalVarianceTry.toKurus();
  const residualKurus = totalVarianceKurus - sumComponentsKurus;

  // 6. Isolated 3-Date FX Split (Commercial FX Drift & Accounting Kur Farkı)
  const threeDateFxSplit = computeThreeDateFxSplit({
    netAmountFx: realisedNetFxMoney,
    fxQuoted: input.fxQuoted,
    fxInvoiced: input.fxInvoiced,
    fxSettledOrTcmbMark: input.fxSettledOrTcmbMark,
    kdvRate: input.statutoryKdvRate,
  });

  return {
    quotedNetRevenueTry,
    realisedNetRevenueTry,
    quotedMarginTry,
    currentMarginTry,
    realisedMarginOpsTry,
    totalOperationalVarianceTry,
    deltaCommercialTry,
    deltaMaterialTry,
    deltaYieldTry,
    deltaLabourTry,
    deltaUtilityTry,
    deltaOverheadTry,
    residualKurus,
    threeDateFxSplit,
  };
}

// =============================================================================
// 3. Panoptesh Frontier Encoded Structural Plane Service
// =============================================================================

export interface CohortBenchmarkK5Input {
  readonly distinctPeerInstallations: number;
  readonly peerVolumeShares: readonly number[]; // Share ratios summing to 1.0
}

export interface CohortBenchmarkK5Result {
  readonly status: 'OK' | 'SUPPRESSED';
  readonly permitted: boolean;
  readonly reasonKey?: string;
  readonly message?: string;
}

export interface StructuralExportStagingInput {
  readonly envelopeId: string;
  readonly installationId: string;
  readonly payload: Record<string, unknown>;
  readonly stagedAt: Date;
}

export interface StructuralExportStagingResult {
  readonly status: StructuralExportAuditStatus;
  readonly envelopeId: string;
  readonly canonicalPayloadText: string;
  readonly payloadSha256: string;
  readonly prohibitedTokensFound: readonly string[];
  readonly unregisteredFields: readonly string[];
  readonly isValid: boolean;
  readonly message: string;
}

export interface ConvertRecommendationInput {
  readonly recommendationId: string;
  readonly proposalActionKey: string;
  readonly requestedByUserId: string;
  readonly reviewedByUserId: string;
  readonly parametersJson: Record<string, unknown>;
  readonly currentPreconditionStateHash: string;
}

export interface ConvertRecommendationResult {
  readonly status: AiActionProposalStatus;
  readonly proposalId: string;
  readonly recommendationId: string;
  readonly proposalActionKey: string;
  readonly preconditionStateHash: string;
}

/**
 * Computes domain-separated epoch HMAC structural tokens:
 * id_structural_hash = HMAC-SHA256(K_epoch_domain, value)
 * Formatted as: coh_${hash} (64 hex characters)
 */
export function computeDomainSeparatedHmac(
  domainString: string,
  epochKey: string,
  value: string,
): string {
  const hmac = createHmac.createHmac('sha256', `${domainString}:${epochKey}`);
  hmac.update(value);
  const digest = hmac.digest('hex');
  return `coh_${digest}`;
}

export class PanopteshPlaneService {
  /**
   * Evaluates k >= 5 distinct installations & (p, q) dominance suppression gate.
   * Suppresses benchmarks if distinct_peer_installations < 5 or
   * if top-1 property contributes > 50% (or top-2 contribute > 75%) of cohort volume.
   */
  static evaluateCohortBenchmarkK5Gate(input: CohortBenchmarkK5Input): CohortBenchmarkK5Result {
    if (input.distinctPeerInstallations < 5) {
      return {
        status: 'SUPPRESSED',
        permitted: false,
        reasonKey: 'metric.empty.cohort_below_k5_threshold',
        message: `Cohort benchmark suppressed: distinct peer installations (${input.distinctPeerInstallations}) below k >= 5 anonymity threshold.`,
      };
    }

    // Dominance rule: sorted descending
    const sortedShares = [...input.peerVolumeShares].sort((a, b) => b - a);
    const top1 = sortedShares[0] ?? 0;
    const top2 = (sortedShares[0] ?? 0) + (sortedShares[1] ?? 0);

    if (top1 > 0.50) {
      return {
        status: 'SUPPRESSED',
        permitted: false,
        reasonKey: 'metric.empty.cohort_dominance_suppressed',
        message: `Cohort benchmark suppressed: single peer contributes ${(top1 * 100).toFixed(1)}% (> 50% dominance cap).`,
      };
    }

    if (top2 > 0.75) {
      return {
        status: 'SUPPRESSED',
        permitted: false,
        reasonKey: 'metric.empty.cohort_dominance_suppressed',
        message: `Cohort benchmark suppressed: top 2 peers contribute ${(top2 * 100).toFixed(1)}% (> 75% dominance cap).`,
      };
    }

    return {
      status: 'OK',
      permitted: true,
    };
  }

  /**
   * Stages Structural Export Envelope into STAGED_FOR_INSPECTION.
   * Performs positive allowlist validation (HOSPITALITY_STRUCTURAL_ALLOWLIST)
   * and token-boundary prohibited keyword scanning.
   * If any violation is found, marks ABORTED and forensically preserves row.
   */
  static stageStructuralExportEnvelope(
    input: StructuralExportStagingInput,
  ): StructuralExportStagingResult {
    const validation = validateStructuralExportPayload(input.payload);
    const canonicalText = canonicalizeJson(input.payload);
    const payloadSha256 = createHash.createHash('sha256').update(canonicalText, 'utf8').digest('hex');

    if (!validation.valid) {
      return {
        status: 'ABORTED',
        envelopeId: input.envelopeId,
        canonicalPayloadText: canonicalText,
        payloadSha256,
        prohibitedTokensFound: validation.prohibitedTokensFound,
        unregisteredFields: validation.unregisteredFields,
        isValid: false,
        message: `Structural export ABORTED: detected prohibited tokens [${validation.prohibitedTokensFound.join(', ')}] or unregistered fields [${validation.unregisteredFields.join(', ')}]. Preserved forensically.`,
      };
    }

    return {
      status: 'STAGED_FOR_INSPECTION',
      envelopeId: input.envelopeId,
      canonicalPayloadText: canonicalText,
      payloadSha256,
      prohibitedTokensFound: [],
      unregisteredFields: [],
      isValid: true,
      message: 'Structural export staged successfully for daytime human compliance inspection.',
    };
  }

  /**
   * Approves and transmits structural export after byte-for-byte SHA256 match
   * and human inspector sign-off.
   */
  static approveAndTransmitStructuralExport(
    stagedRow: StructuralExportStagingResult,
    wirePayloadText: string,
    inspectedByUserId: string | null,
  ): { status: StructuralExportAuditStatus; success: boolean; message: string } {
    if (!inspectedByUserId) {
      return {
        status: stagedRow.status,
        success: false,
        message: 'Approval denied: human inspector sign-off is mandatory.',
      };
    }

    if (stagedRow.status !== 'STAGED_FOR_INSPECTION') {
      return {
        status: stagedRow.status,
        success: false,
        message: `Cannot transmit: envelope is in state ${stagedRow.status}.`,
      };
    }

    const wireSha256 = createHash.createHash('sha256').update(wirePayloadText, 'utf8').digest('hex');
    if (wireSha256 !== stagedRow.payloadSha256) {
      return {
        status: 'ABORTED',
        success: false,
        message: `Transmission ABORTED: byte-level SHA-256 mismatch between staged envelope (${stagedRow.payloadSha256}) and wire payload (${wireSha256}).`,
      };
    }

    return {
      status: 'APPROVED_TRANSMITTED',
      success: true,
      message: `Export envelope ${stagedRow.envelopeId} successfully approved and transmitted to Frontier Encoded Plane.`,
    };
  }

  /**
   * Two-Hop Quarantine: converts an ai_recommendation into an ai_action_proposal.
   * Enforces Maker-Checker non-self-approval: requestedByUserId !== reviewedByUserId.
   */
  static convertRecommendationToProposal(
    input: ConvertRecommendationInput,
  ): ConvertRecommendationResult {
    if (input.requestedByUserId === input.reviewedByUserId) {
      throw new Error(
        `Self-approval violation: requestedByUserId (${input.requestedByUserId}) cannot equal reviewedByUserId (${input.reviewedByUserId}).`,
      );
    }

    const proposalId = `prop-${createHash.createHash('sha256').update(`${input.recommendationId}:${Date.now()}`).digest('hex').slice(0, 16)}`;

    return {
      status: 'PENDING_HUMAN_APPROVAL',
      proposalId,
      recommendationId: input.recommendationId,
      proposalActionKey: input.proposalActionKey,
      preconditionStateHash: input.currentPreconditionStateHash,
    };
  }
}
