import {
  Decimal,
  Money,
} from '@panoptesh/kernel';

// Re-export full triple ledger engine from ../ledger/triple-ledger-engine.js
export * from '../ledger/triple-ledger-engine.js';

// =============================================================================
// VUK Art. 231/5 7-Day Invoice Aging & Month-End Boundary Lock Engine
//
// Under Turkish Tax Procedure Law (Vergi Usul Kanunu - VUK) Art. 231/5:
// An invoice (e-Fatura / e-Arşiv Fatura) must be issued within a maximum of 7
// calendar days from the date of service completion / checkout (serviceCompletionTimestampUtc),
// AND CANNOT cross into the next calendar month (tax period boundary).
//
// Breaching the effective statutory deadline triggers a VUK Art. 353/1 Special
// Irregularity Penalty (Özel Usulsüzlük Cezası): 10% of the gross invoice amount,
// subject to the statutory minimum floor.
// =============================================================================

export type VukInvoiceAgingStatus =
  | 'COMPLIANT_OPEN'
  | 'WARNING_UNDER_24H'
  | 'CRITICAL_MONTH_END_LOCK'
  | 'VUK_ART231_BREACHED_USULSUZLUK';

export interface VukInvoiceAgingInput {
  readonly invoiceId?: string | undefined;
  readonly folioId?: string | undefined;
  readonly serviceCompletionTimestampUtc: Date | string;
  readonly evaluatedAtUtc?: Date | string | undefined;
  readonly invoiceGrossMoney: Money;
  readonly statutoryMinimumPenaltyMoney?: Money | undefined;
}

export interface VukInvoiceAgingEvaluation {
  readonly invoiceId?: string | undefined;
  readonly folioId?: string | undefined;
  readonly serviceCompletionTimestampUtc: Date;
  readonly evaluatedAtUtc: Date;
  readonly sevenDayDeadlineUtc: Date;
  readonly monthEndDeadlineUtc: Date;
  readonly effectiveHardDeadlineUtc: Date;
  readonly isMonthEndTruncated: boolean;
  readonly remainingHours: Decimal;
  readonly status: VukInvoiceAgingStatus;
  readonly invoiceGrossMoney: Money;
  readonly statutoryPenaltyMoney: Money;
  readonly penaltyCalculationDetail?: {
    readonly tenPercentMoney: Money;
    readonly floorMoney: Money;
    readonly appliedRule: 'TEN_PERCENT_OF_GROSS' | 'STATUTORY_MINIMUM_FLOOR' | 'NONE';
  } | undefined;
  readonly statutoryCitation: string;
}

// Statutory floor for VUK Art. 353/1 Special Irregularity Penalty (3,400.00 TRY default)
export const DEFAULT_VUK_353_MINIMUM_PENALTY_KURUS = 340000n;

/**
 * Evaluates VUK Art. 231/5 7-Day Invoice Aging and Month-End Boundary Lock.
 *
 * Rules:
 * 1. sevenDayDeadlineUtc = serviceCompletionDate + 7 calendar days at 23:59:59.999 UTC.
 * 2. monthEndDeadlineUtc = last day of serviceCompletionDate's calendar month at 23:59:59.999 UTC.
 * 3. effectiveHardDeadlineUtc = min(sevenDayDeadlineUtc, monthEndDeadlineUtc).
 * 4. isMonthEndTruncated = monthEndDeadlineUtc < sevenDayDeadlineUtc.
 * 5. Breaches trigger VUK Art. 353/1 penalty: max(invoiceGross * 10%, statutoryMinimumPenaltyFloor).
 */
export function evaluateVuk7DayInvoiceAgingDeadline(
  input: VukInvoiceAgingInput,
): VukInvoiceAgingEvaluation {
  const compDate =
    typeof input.serviceCompletionTimestampUtc === 'string'
      ? new Date(input.serviceCompletionTimestampUtc)
      : input.serviceCompletionTimestampUtc;

  const evalDate = input.evaluatedAtUtc
    ? typeof input.evaluatedAtUtc === 'string'
      ? new Date(input.evaluatedAtUtc)
      : input.evaluatedAtUtc
    : new Date();

  // Extract Turkish calendar date in Europe/Istanbul (UTC+3)
  const trtDate = new Date(compDate.getTime() + 3 * 3600_000);
  const compYear = trtDate.getUTCFullYear();
  const compMonth = trtDate.getUTCMonth(); // 0-indexed (0 = Jan, 10 = Nov)
  const compDay = trtDate.getUTCDate();

  // 1. 7 Calendar Days Deadline at 23:59:59.999 UTC (aligned to Turkish calendar date)
  const sevenDayDeadlineUtc = new Date(
    Date.UTC(compYear, compMonth, compDay + 7, 23, 59, 59, 999),
  );

  // 2. Month-End Deadline: last day of completionDate's Turkish calendar month at 23:59:59.999 UTC
  const monthEndDeadlineUtc = new Date(
    Date.UTC(compYear, compMonth + 1, 0, 23, 59, 59, 999),
  );

  // 3. Month-End Truncation Check
  const isMonthEndTruncated =
    monthEndDeadlineUtc.getTime() < sevenDayDeadlineUtc.getTime();

  // 4. Effective Hard Deadline
  const effectiveHardDeadlineUtc = isMonthEndTruncated
    ? monthEndDeadlineUtc
    : sevenDayDeadlineUtc;

  // 5. Remaining Hours (Zero-Float Decimal)
  const diffMs = effectiveHardDeadlineUtc.getTime() - evalDate.getTime();
  const remainingHours = new Decimal(diffMs).dividedBy(3_600_000);

  // 6. Status Determination
  let status: VukInvoiceAgingStatus;
  if (diffMs < 0) {
    status = 'VUK_ART231_BREACHED_USULSUZLUK';
  } else if (isMonthEndTruncated && remainingHours.lessThanOrEqualTo(24)) {
    status = 'CRITICAL_MONTH_END_LOCK';
  } else if (remainingHours.lessThanOrEqualTo(24)) {
    status = 'WARNING_UNDER_24H';
  } else {
    status = 'COMPLIANT_OPEN';
  }

  // 7. Statutory Penalty Calculation (VUK Art. 353/1)
  const statutoryFloor =
    input.statutoryMinimumPenaltyMoney ??
    Money.fromKurus(DEFAULT_VUK_353_MINIMUM_PENALTY_KURUS, input.invoiceGrossMoney.currency);

  const tenPercentKurus = (input.invoiceGrossMoney.toKurus() * 10n) / 100n;
  const tenPercentMoney = Money.fromKurus(
    tenPercentKurus,
    input.invoiceGrossMoney.currency,
  );

  let statutoryPenaltyMoney: Money;
  let penaltyDetail:
    | {
        readonly tenPercentMoney: Money;
        readonly floorMoney: Money;
        readonly appliedRule: 'TEN_PERCENT_OF_GROSS' | 'STATUTORY_MINIMUM_FLOOR' | 'NONE';
      }
    | undefined;

  if (status === 'VUK_ART231_BREACHED_USULSUZLUK') {
    if (tenPercentMoney.toKurus() > statutoryFloor.toKurus()) {
      statutoryPenaltyMoney = tenPercentMoney;
      penaltyDetail = {
        tenPercentMoney,
        floorMoney: statutoryFloor,
        appliedRule: 'TEN_PERCENT_OF_GROSS',
      };
    } else {
      statutoryPenaltyMoney = statutoryFloor;
      penaltyDetail = {
        tenPercentMoney,
        floorMoney: statutoryFloor,
        appliedRule: 'STATUTORY_MINIMUM_FLOOR',
      };
    }
  } else {
    statutoryPenaltyMoney = Money.zero(input.invoiceGrossMoney.currency);
    penaltyDetail = {
      tenPercentMoney,
      floorMoney: statutoryFloor,
      appliedRule: 'NONE',
    };
  }

  return {
    invoiceId: input.invoiceId,
    folioId: input.folioId,
    serviceCompletionTimestampUtc: compDate,
    evaluatedAtUtc: evalDate,
    sevenDayDeadlineUtc,
    monthEndDeadlineUtc,
    effectiveHardDeadlineUtc,
    isMonthEndTruncated,
    remainingHours,
    status,
    invoiceGrossMoney: input.invoiceGrossMoney,
    statutoryPenaltyMoney,
    penaltyCalculationDetail: penaltyDetail,
    statutoryCitation:
      '213 Sayılı Vergi Usul Kanunu (VUK) Madde 231/5 & Madde 353/1 (Özel Usulsüzlük Cezası)',
  };
}

export const evaluateVuk7DayInvoiceRule = evaluateVuk7DayInvoiceAgingDeadline;
