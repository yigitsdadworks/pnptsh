/**
 * @panoptesh/domain - Step 6 Canonical Report Formula & Departmental KPI Engine (EXEC-08)
 *
 * Implements the canonical mathematical formulas from STEP_6_REPORTS_FORMULAS_AND_EDGE_INFRASTRUCTURE.md:
 * 1. USALI 12th Ed. Departmental KPIs (computeUsaliPropertyKpis)
 * 2. Turkish Statutory Payroll, SGK & Tourism Denkleştirme Engine (computeTurkishPayrollAndDenklestirme)
 * 3. WMS Recipe AvT (Actual vs. Theoretical) Variance Engine (computeRecipeAvtVarianceReport)
 * 4. Turkish Statutory Tax & Tourism Levy Formulas (computeKonaklamaVergisi, computeKurFarkiKdvDecomposition, computeTgaTurizmPayi)
 *
 * Strict Compliance:
 * - Zero float financial coercion (banned parseFloat, Number(), unary +, raw arithmetic on Money/Quantity tokens).
 * - Exact Decimal (precision 40, ROUND_HALF_EVEN) and Money integer-kuruş arithmetic.
 */

import {
  Decimal,
  toDecimal,
  Money,
  Quantity,
  resolveStatutoryKonaklamaTaxRate,
} from '@panoptesh/kernel';

// ============================================================================
// 1. USALI 12th Ed. Departmental KPIs & Profitability (EXEC-08 / FIN-01)
// ============================================================================

export interface UsaliPropertyKpisInput {
  readonly physicalRoomsCount: number; // U_phys (total physical units resolved to leaves)
  readonly oooRoomsCount: number; // U_ooo (rooms in Out-of-Order status)
  readonly oosRoomsCount?: number; // U_oos (Out-of-Service rooms; NOT deducted per USALI 12th Ed.)
  readonly soldRoomNights: number; // RN_sold (overnight paid + owner/comp room nights)
  readonly netRoomRevenueTry: Money; // Net Room Accommodation Revenue (Account 600.01)
  readonly totalNetRevenueTry: Money; // Total Net Operating Revenue (Rooms + F&B + Spa + Clinic + Rec + Devremülk)
  readonly departmentalProfitTry: Money; // Total Departmental Profit (Schedules 1..4)
  readonly undistributedOperatingExpensesTry: Money; // Total Undistributed Operating Expenses (A&G, IT, S&M, POM, Utilities)
  readonly budgetTotalRevenueTry?: Money; // Budget Total Net Revenue for Flow-Through calculation
  readonly budgetGopTry?: Money; // Budget Gross Operating Profit for Flow-Through calculation
  // Energy & Utility Consumption (POR)
  readonly electricityKwh?: Quantity | Decimal | number;
  readonly waterLiters?: Quantity | Decimal | number;
  readonly geothermalMwh?: Quantity | Decimal | number;
}

export interface UsaliPropertyKpisResult {
  readonly physicalRoomsCount: number;
  readonly availableRoomsCount: number; // U_avail = U_phys - U_ooo
  readonly oooRoomsCount: number;
  readonly oosRoomsCount: number;
  readonly soldRoomNights: number;
  readonly occupancyPct: Decimal; // (RN_sold / U_avail) * 100
  readonly adrTry: Money; // Net Room Revenue / RN_sold
  readonly revParTry: Money; // Net Room Revenue / U_avail
  readonly tRevParTry: Money; // Total Net Revenue / U_avail
  readonly gopTry: Money; // Departmental Profit - Undistributed Expenses
  readonly gopParTry: Money; // GOP / U_avail
  readonly flowThroughPct?: Decimal | undefined; // ((Actual GOP - Budget GOP) / (Actual Total Revenue - Budget Total Revenue)) * 100
  // Utility Intensity per Occupied Room (POR)
  readonly kwhPerPor: Decimal; // kWh / RN_sold
  readonly litersPerPor: Decimal; // Liters / RN_sold
  readonly geothermalMwhPerPor: Decimal; // Geothermal MWh / RN_sold
}

/**
 * Computes USALI 12th Ed. Canonical Property KPIs and Profitability:
 * - Available Rooms: U_avail = U_phys - U_ooo (OOS is not deducted per USALI 12th Ed.)
 * - Occupancy %: (RN_sold / U_avail) * 100
 * - ADR: Net Room Revenue / RN_sold
 * - RevPAR: Net Room Revenue / U_avail
 * - TRevPAR: Total Net Revenue / U_avail
 * - GOP: Departmental Profit - Undistributed Operating Expenses
 * - GOPPAR: GOP / U_avail
 * - Flow-Through %: ((Actual GOP - Budget GOP) / (Actual Rev - Budget Rev)) * 100
 * - Utility Intensity POR (kWh/POR, Liters/POR, Geothermal MWh/POR)
 */
export function computeUsaliPropertyKpis(input: UsaliPropertyKpisInput): UsaliPropertyKpisResult {
  const physRoomsDec = toDecimal(input.physicalRoomsCount);
  const oooRoomsDec = toDecimal(input.oooRoomsCount);
  const oosCount = input.oosRoomsCount ?? 0;

  // 1. Available Rooms: U_avail = max(0, U_phys - U_ooo)
  const availRoomsDec = Decimal.max(0, physRoomsDec.minus(oooRoomsDec));
  const availableRoomsCount = parseInt(availRoomsDec.toFixed(0), 10);

  const soldNightsDec = toDecimal(input.soldRoomNights);

  // 2. Occupancy % = (RN_sold / U_avail) * 100
  let occupancyPct = toDecimal(0);
  if (availRoomsDec.greaterThan(0)) {
    occupancyPct = soldNightsDec
      .dividedBy(availRoomsDec)
      .times(100)
      .toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
  }

  // 3. ADR = Net Room Revenue / RN_sold
  let adrTry = Money.zero('TRY');
  if (soldNightsDec.greaterThan(0)) {
    const adrDec = input.netRoomRevenueTry.amount.dividedBy(soldNightsDec);
    adrTry = Money.from(adrDec, 'TRY');
  }

  // 4. RevPAR = Net Room Revenue / U_avail
  let revParTry = Money.zero('TRY');
  if (availRoomsDec.greaterThan(0)) {
    const revParDec = input.netRoomRevenueTry.amount.dividedBy(availRoomsDec);
    revParTry = Money.from(revParDec, 'TRY');
  }

  // 5. TRevPAR = Total Net Revenue / U_avail
  let tRevParTry = Money.zero('TRY');
  if (availRoomsDec.greaterThan(0)) {
    const tRevParDec = input.totalNetRevenueTry.amount.dividedBy(availRoomsDec);
    tRevParTry = Money.from(tRevParDec, 'TRY');
  }

  // 6. GOP = Departmental Profit - Undistributed Expenses
  const gopTry = input.departmentalProfitTry.subtract(input.undistributedOperatingExpensesTry);

  // 7. GOPPAR = GOP / U_avail
  let gopParTry = Money.zero('TRY');
  if (availRoomsDec.greaterThan(0)) {
    const gopParDec = gopTry.amount.dividedBy(availRoomsDec);
    gopParTry = Money.from(gopParDec, 'TRY');
  }

  // 8. Flow-Through % = ((Actual GOP - Budget GOP) / (Actual Total Revenue - Budget Total Revenue)) * 100
  let flowThroughPct: Decimal | undefined;
  if (input.budgetTotalRevenueTry && input.budgetGopTry) {
    const deltaRev = input.totalNetRevenueTry.subtract(input.budgetTotalRevenueTry);
    const deltaGop = gopTry.subtract(input.budgetGopTry);

    if (deltaRev.amount.isZero()) {
      flowThroughPct = toDecimal(0);
    } else {
      flowThroughPct = deltaGop.amount
        .dividedBy(deltaRev.amount)
        .times(100)
        .toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
    }
  }

  // 9. Utility Intensity per Occupied Room (POR)
  let kwhPerPor = toDecimal(0);
  let litersPerPor = toDecimal(0);
  let geothermalMwhPerPor = toDecimal(0);

  if (soldNightsDec.greaterThan(0)) {
    if (input.electricityKwh !== undefined) {
      const elecDec =
        input.electricityKwh instanceof Quantity
          ? input.electricityKwh.amount
          : toDecimal(input.electricityKwh);
      kwhPerPor = elecDec.dividedBy(soldNightsDec).toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
    }

    if (input.waterLiters !== undefined) {
      const waterDec =
        input.waterLiters instanceof Quantity
          ? input.waterLiters.amount
          : toDecimal(input.waterLiters);
      litersPerPor = waterDec.dividedBy(soldNightsDec).toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
    }

    if (input.geothermalMwh !== undefined) {
      const geoDec =
        input.geothermalMwh instanceof Quantity
          ? input.geothermalMwh.amount
          : toDecimal(input.geothermalMwh);
      geothermalMwhPerPor = geoDec.dividedBy(soldNightsDec).toDecimalPlaces(6, Decimal.ROUND_HALF_EVEN);
    }
  }

  return {
    physicalRoomsCount: input.physicalRoomsCount,
    availableRoomsCount,
    oooRoomsCount: input.oooRoomsCount,
    oosRoomsCount: oosCount,
    soldRoomNights: input.soldRoomNights,
    occupancyPct,
    adrTry,
    revParTry,
    tRevParTry,
    gopTry,
    gopParTry,
    flowThroughPct,
    kwhPerPor,
    litersPerPor,
    geothermalMwhPerPor,
  };
}

// ============================================================================
// 2. Turkish Statutory Payroll, SGK & Tourism Denkleştirme Engine (HR-03A / HR-07)
// ============================================================================

export interface ProgressiveTaxBracket {
  readonly upperThreshold: Decimal;
  readonly taxRate: Decimal;
}

export interface StatutoryPayrollSchedule {
  readonly taxYear: number;
  readonly minimumWageGrossTry: Money;
  readonly sgkCeilingMultiplier: Decimal; // 7.5 (or updated statutory multiplier)
  readonly brackets: readonly ProgressiveTaxBracket[];
}

export const DEFAULT_STATUTORY_PAYROLL_TAX_YEAR = 2026;

export const STATUTORY_PAYROLL_SCHEDULES: Readonly<Record<number, StatutoryPayrollSchedule>> = {
  2024: {
    taxYear: 2024,
    minimumWageGrossTry: Money.from('20002.50', 'TRY'),
    sgkCeilingMultiplier: toDecimal('7.5'),
    brackets: [
      { upperThreshold: toDecimal(110000), taxRate: toDecimal('0.15') },
      { upperThreshold: toDecimal(230000), taxRate: toDecimal('0.20') },
      { upperThreshold: toDecimal(870000), taxRate: toDecimal('0.27') },
      { upperThreshold: toDecimal(3000000), taxRate: toDecimal('0.35') },
      { upperThreshold: toDecimal('Infinity'), taxRate: toDecimal('0.40') },
    ],
  },
  2025: {
    taxYear: 2025,
    minimumWageGrossTry: Money.from('26005.50', 'TRY'),
    sgkCeilingMultiplier: toDecimal('7.5'),
    brackets: [
      { upperThreshold: toDecimal(158000), taxRate: toDecimal('0.15') },
      { upperThreshold: toDecimal(330000), taxRate: toDecimal('0.20') },
      { upperThreshold: toDecimal(800000), taxRate: toDecimal('0.27') },
      { upperThreshold: toDecimal(4300000), taxRate: toDecimal('0.35') },
      { upperThreshold: toDecimal('Infinity'), taxRate: toDecimal('0.40') },
    ],
  },
  2026: {
    taxYear: 2026,
    minimumWageGrossTry: Money.from('33030.00', 'TRY'),
    sgkCeilingMultiplier: toDecimal('7.5'),
    brackets: [
      { upperThreshold: toDecimal(190000), taxRate: toDecimal('0.15') },
      { upperThreshold: toDecimal(400000), taxRate: toDecimal('0.20') },
      { upperThreshold: toDecimal(1500000), taxRate: toDecimal('0.27') },
      { upperThreshold: toDecimal(5300000), taxRate: toDecimal('0.35') },
      { upperThreshold: toDecimal('Infinity'), taxRate: toDecimal('0.40') },
    ],
  },
};

export function resolveStatutoryPayrollSchedule(
  taxYear?: number,
  explicitSchedule?: StatutoryPayrollSchedule,
): StatutoryPayrollSchedule {
  if (explicitSchedule) {
    return explicitSchedule;
  }
  const resolvedYear = taxYear ?? DEFAULT_STATUTORY_PAYROLL_TAX_YEAR;
  const schedule = STATUTORY_PAYROLL_SCHEDULES[resolvedYear];
  if (!schedule) {
    throw new Error(
      `Unsupported statutory payroll taxYear ${resolvedYear}; provide explicit payrollSchedule.`,
    );
  }
  return schedule;
}

// Legacy 2024 export retained for backward compatibility; prefer STATUTORY_PAYROLL_SCHEDULES.
export const STATUTORY_PROGRESSIVE_TAX_BRACKETS: readonly ProgressiveTaxBracket[] =
  STATUTORY_PAYROLL_SCHEDULES[2024]!.brackets;

/**
 * Computes progressive income tax for a bracket slice [startBase, endBase].
 */
export function computeProgressiveIncomeTaxSlice(
  startBase: Decimal,
  endBase: Decimal,
  brackets: readonly ProgressiveTaxBracket[] = STATUTORY_PROGRESSIVE_TAX_BRACKETS,
): Decimal {
  if (endBase.lessThanOrEqualTo(startBase) || endBase.isZero()) {
    return toDecimal(0);
  }

  let totalTax = toDecimal(0);
  let previousThreshold = toDecimal(0);

  for (const bracket of brackets) {
    const currentThreshold = bracket.upperThreshold;
    if (startBase.greaterThanOrEqualTo(currentThreshold)) {
      previousThreshold = currentThreshold;
      continue;
    }

    const bracketSliceStart = Decimal.max(startBase, previousThreshold);
    const bracketSliceEnd = Decimal.min(endBase, currentThreshold);

    if (bracketSliceEnd.greaterThan(bracketSliceStart)) {
      const taxableSpan = bracketSliceEnd.minus(bracketSliceStart);
      const taxForSpan = taxableSpan.times(bracket.taxRate);
      totalTax = totalTax.plus(taxForSpan);
    }

    if (endBase.lessThanOrEqualTo(currentThreshold)) {
      break;
    }

    previousThreshold = currentThreshold;
  }

  return totalTax.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
}

export interface TurkishPayrollDenklestirmeInput {
  readonly employeeId: string;
  readonly employeeName?: string;
  readonly baseGrossSalaryTry: Money; // Monthly base gross salary
  readonly hasTisCollectiveBargaining?: boolean; // false = 4-month denkleştirme, true = 6-month
  readonly denklestirmeHorizonWeeks?: number; // default 16 (4 months) or 26 (6 months)
  readonly weeklyActualHours?: readonly number[]; // e.g. [54, 50, 42, 34...]
  readonly totalActualHoursInHorizon?: number; // Total actual hours over the balancing horizon
  readonly previousCumulativeTaxBaseTry?: Money; // Kümülatif Gelir Vergisi Matrahı prior to current month
  readonly previousMinimumWageCumulativeTaxBaseTry?: Money; // Prior cumulative tax base of statutory minimum wage earner
  readonly payrollMonthIndex?: number; // 1..12 fallback to derive priorMinWageCumulBase when previousMinimumWageCumulativeTaxBaseTry omitted
  readonly hasZeroOverdueSgkDebt?: boolean; // Law 5510 5-point treasury incentive (15.75% vs 20.75%); fail-closed when omitted or false
  readonly sgkDebtClearanceVerifiedAtIso?: string; // Timestamp of verified zero-overdue SGK debt clearance
  readonly taxYear?: number; // Effective tax year (2024 | 2025 | 2026)
  readonly payrollSchedule?: StatutoryPayrollSchedule; // Explicit statutory schedule override (e.g. from DB statutory_tax_rate_schedule)
  readonly minimumWageGrossTry?: Money; // Statutory minimum wage gross override
  readonly sgkCeilingGrossTry?: Money | undefined; // Law 5510 Art. 82 SGK ceiling override
  readonly annualCumulativeOvertimeHours?: number; // For statutory 270h annual overtime cap check
}

export interface TurkishPayrollDenklestirmeResult {
  readonly employeeId: string;
  readonly taxYear: number;
  // Law 4857 Art. 63 Tourism Denkleştirme
  readonly totalActualHours: Decimal;
  readonly standardRegularHours: Decimal;
  readonly horizonWeeks: number;
  readonly denklestirmeBankHours: Decimal;
  readonly overtimeHours: Decimal;
  readonly hourlyWageTry: Money;
  readonly overtimePayTry: Money;
  readonly isStatutory270HourCapExceeded: boolean;
  readonly dailyCapViolationDetected: boolean; // Law 4857 Art. 41: daily hours cannot exceed 11h (>66h/wk)
  // Gross & Employee Deductions
  readonly baseGrossSalaryTry: Money;
  readonly totalGrossWageTry: Money;
  readonly sgkCeilingTry: Money;
  readonly sgkBaseTry: Money;
  readonly sgkEmployeeShareTry: Money; // 14%
  readonly unemploymentEmployeeShareTry: Money; // 1%
  readonly totalEmployeeSgkTry: Money; // 15%
  // Income Tax & Stamp Tax with Minimum Wage Exemption
  readonly currentTaxBaseTry: Money;
  readonly cumulativeTaxBaseTry: Money;
  readonly grossIncomeTaxTry: Money;
  readonly incomeTaxExemptionTry: Money; // Asgari Ücret Vergi İstisnası
  readonly netIncomeTaxTry: Money;
  readonly grossStampTaxTry: Money; // 0.759%
  readonly stampTaxExemptionTry: Money; // Asgari Ücret Damga Vergisi İstisnası
  readonly netStampTaxTry: Money;
  readonly totalEmployeeDeductionsTry: Money;
  readonly netSalaryTry: Money; // Ödenecek Net Ücret
  // Employer Costs & Law 5510 5-Point Treasury Discount
  readonly employerSgkRate: Decimal; // 0.1575 vs 0.2075
  readonly employerSgkShareTry: Money;
  readonly employerUnemploymentShareTry: Money; // 2%
  readonly totalEmployerCostTry: Money;
  readonly hasTreasury5PointIncentiveApplied: boolean;
}

/**
 * Evaluates Law 4857 Art. 63 Tourism 4-Month Denkleştirme and Gross-to-Net Turkish Statutory Payroll:
 * 1. Law 4857 Art. 63 Denkleştirme:
 *    - Balancing period: up to 4 months (or 6 months with TİS).
 *    - Overtime is payable at 1.5x only when total actual hours exceed 45h x weeks.
 *    - Balanced peak weeks (>45h, up to 66h legal cap) incur 0.00 overtime when offset by low weeks.
 * 2. Gross-to-Net Payroll:
 *    - SGK Employee: 14% + Unemployment 1% = 15% total deduction.
 *    - Progressive Income Tax (15%, 20%, 27%, 35%, 40%) evaluated on cumulative tax base.
 *    - Stamp Tax: 0.759% (Damga Vergisi).
 *    - Statutory Minimum Wage Income & Stamp Tax Exemption (Asgari Ücret Vergi İstisnası).
 *    - Employer SGK: Law 5510 5-point treasury incentive (15.75% vs 20.75%) + 2% employer unemployment.
 */
export function computeTurkishPayrollAndDenklestirme(
  input: TurkishPayrollDenklestirmeInput,
): TurkishPayrollDenklestirmeResult {
  // ---------------------------------------------------------------------------
  // 1. Tourism Denkleştirme Evaluation (Law 4857 Art. 63)
  // ---------------------------------------------------------------------------
  const defaultWeeks = input.hasTisCollectiveBargaining ? 26 : 16;
  const horizonWeeks =
    input.weeklyActualHours !== undefined && input.weeklyActualHours.length > 0
      ? input.weeklyActualHours.length
      : (input.denklestirmeHorizonWeeks ?? defaultWeeks);

  let totalActualHours = toDecimal(0);
  let dailyCapViolationDetected = false;

  if (input.weeklyActualHours !== undefined && input.weeklyActualHours.length > 0) {
    for (const weekHour of input.weeklyActualHours) {
      const decHour = toDecimal(weekHour);
      totalActualHours = totalActualHours.plus(decHour);
      // 6 days * 11 hours maximum daily cap = 66 hours/week maximum
      if (decHour.greaterThan(66)) {
        dailyCapViolationDetected = true;
      }
    }
  } else if (input.totalActualHoursInHorizon !== undefined) {
    totalActualHours = toDecimal(input.totalActualHoursInHorizon);
  }

  // Standard regular hours = 45 hours * weeks
  const standardRegularHours = toDecimal(horizonWeeks).times(45);

  // Overtime hours across the balancing horizon: max(0, totalActualHours - standardRegularHours)
  const denklestirmeBankHours = totalActualHours.minus(standardRegularHours);
  const overtimeHours = Decimal.max(0, denklestirmeBankHours);

  // Hourly base wage = Monthly Base Gross / 225 hours (Turkish Labor Law statutory divisor)
  const hourlyWageDec = input.baseGrossSalaryTry.amount.dividedBy(toDecimal(225));
  const hourlyWageTry = Money.from(hourlyWageDec, 'TRY');

  // Overtime rate = 1.5x standard hourly rate
  const overtimeHourlyRateDec = hourlyWageDec.times(toDecimal('1.5'));
  const overtimePayDec = overtimeHours.times(overtimeHourlyRateDec);
  const overtimePayTry = Money.from(overtimePayDec, 'TRY');

  // Statutory 270-Hour Annual Overtime Cap check
  const priorAnnualOvertime = toDecimal(input.annualCumulativeOvertimeHours ?? 0);
  const totalAnnualOvertime = priorAnnualOvertime.plus(overtimeHours);
  const isStatutory270HourCapExceeded = totalAnnualOvertime.greaterThan(270);

  // ---------------------------------------------------------------------------
  // 2. Gross-to-Net Payroll Computation (effective-dated schedule & Law 5510 SGK ceiling)
  // ---------------------------------------------------------------------------
  const activeSchedule = resolveStatutoryPayrollSchedule(input.taxYear, input.payrollSchedule);
  const activeBrackets = activeSchedule.brackets;

  // Total Gross Wage = Base Gross + Overtime Pay
  const totalGrossWageTry = input.baseGrossSalaryTry.add(overtimePayTry);

  const minWageGross = input.minimumWageGrossTry ?? activeSchedule.minimumWageGrossTry;
  const sgkCeilingTry =
    input.sgkCeilingGrossTry ?? minWageGross.multiply(activeSchedule.sgkCeilingMultiplier);
  const sgkBaseTry = totalGrossWageTry.amount.greaterThan(sgkCeilingTry.amount)
    ? sgkCeilingTry
    : totalGrossWageTry;

  // Employee Social Security Deductions: 14% SGK + 1% Unemployment (evaluated on sgkBaseTry capped at 7.5x minimum wage)
  const sgkEmployeeDec = sgkBaseTry.amount.times(toDecimal('0.14'));
  const sgkEmployeeShareTry = Money.from(sgkEmployeeDec, 'TRY');

  const unempEmployeeDec = sgkBaseTry.amount.times(toDecimal('0.01'));
  const unemploymentEmployeeShareTry = Money.from(unempEmployeeDec, 'TRY');

  const totalEmployeeSgkTry = sgkEmployeeShareTry.add(unemploymentEmployeeShareTry);

  // Current Month Income Tax Base = Gross - 15% Employee SGK
  const currentTaxBaseTry = totalGrossWageTry.subtract(totalEmployeeSgkTry);

  // Cumulative Income Tax Base (Kümülatif Gelir Vergisi Matrahı)
  const startTaxBase = input.previousCumulativeTaxBaseTry ?? Money.zero('TRY');
  const cumulativeTaxBaseTry = startTaxBase.add(currentTaxBaseTry);

  // Progressive Income Tax across active statutory schedule brackets
  const grossIncomeTaxDec = computeProgressiveIncomeTaxSlice(
    startTaxBase.amount,
    cumulativeTaxBaseTry.amount,
    activeBrackets,
  );
  const grossIncomeTaxTry = Money.from(grossIncomeTaxDec, 'TRY');

  // Stamp Tax: 0.759% (Damga Vergisi)
  const grossStampTaxDec = totalGrossWageTry.amount.times(toDecimal('0.00759'));
  const grossStampTaxTry = Money.from(grossStampTaxDec, 'TRY');

  // Minimum Wage Tax Exemption (Asgari Ücret Vergi İstisnası) evaluated cumulatively across active brackets
  const minWageEmployeeSgkDec = minWageGross.amount.times(toDecimal('0.15'));
  const minWageTaxBaseDec = minWageGross.amount.minus(minWageEmployeeSgkDec);
  const priorMinWageCumulBase =
    input.previousMinimumWageCumulativeTaxBaseTry?.amount ??
    (input.payrollMonthIndex != null
      ? minWageTaxBaseDec.times(Math.max(0, input.payrollMonthIndex - 1))
      : toDecimal(0));

  const maxMinWageIncomeTaxExemption = computeProgressiveIncomeTaxSlice(
    priorMinWageCumulBase,
    priorMinWageCumulBase.plus(minWageTaxBaseDec),
    activeBrackets,
  );
  const incomeTaxExemptionDec = Decimal.min(grossIncomeTaxTry.amount, maxMinWageIncomeTaxExemption);
  const incomeTaxExemptionTry = Money.from(incomeTaxExemptionDec, 'TRY');

  // Minimum wage stamp tax exemption = 0.759% of minimum wage gross
  const maxMinWageStampTaxExemption = minWageGross.amount.times(toDecimal('0.00759'));
  const stampTaxExemptionDec = Decimal.min(grossStampTaxTry.amount, maxMinWageStampTaxExemption);
  const stampTaxExemptionTry = Money.from(stampTaxExemptionDec, 'TRY');

  // Net Income Tax and Net Stamp Tax
  const netIncomeTaxTry = grossIncomeTaxTry.subtract(incomeTaxExemptionTry);
  const netStampTaxTry = grossStampTaxTry.subtract(stampTaxExemptionTry);

  // Total Employee Deductions = Employee SGK (15%) + Net Income Tax + Net Stamp Tax
  const totalEmployeeDeductionsTry = totalEmployeeSgkTry
    .add(netIncomeTaxTry)
    .add(netStampTaxTry);

  // Net Payable Salary = Gross - Total Employee Deductions
  const netSalaryTry = totalGrossWageTry.subtract(totalEmployeeDeductionsTry);

  // ---------------------------------------------------------------------------
  // 3. Employer Costs & Law 5510 5-Point Treasury Incentive (fail-closed)
  // ---------------------------------------------------------------------------
  // Fail-closed: only apply 5-point discount (15.75%) when zero overdue SGK debt is explicitly confirmed;
  // omitted or false applies full 20.75% rate.
  const hasClearanceTimestampValid =
    input.sgkDebtClearanceVerifiedAtIso === undefined ||
    input.sgkDebtClearanceVerifiedAtIso.trim().length > 0;
  const hasZeroDebt = input.hasZeroOverdueSgkDebt === true && hasClearanceTimestampValid;
  const employerSgkRate = hasZeroDebt ? toDecimal('0.1575') : toDecimal('0.2075');
  const hasTreasury5PointIncentiveApplied = hasZeroDebt;

  const employerSgkDec = sgkBaseTry.amount.times(employerSgkRate);
  const employerSgkShareTry = Money.from(employerSgkDec, 'TRY');

  // Employer Unemployment: 2.0%
  const employerUnempDec = sgkBaseTry.amount.times(toDecimal('0.02'));
  const employerUnemploymentShareTry = Money.from(employerUnempDec, 'TRY');

  // Total Employer Cost = Gross + Employer SGK + Employer Unemployment
  const totalEmployerCostTry = totalGrossWageTry
    .add(employerSgkShareTry)
    .add(employerUnemploymentShareTry);

  return {
    employeeId: input.employeeId,
    taxYear: activeSchedule.taxYear,
    totalActualHours,
    standardRegularHours,
    horizonWeeks,
    denklestirmeBankHours,
    overtimeHours,
    hourlyWageTry,
    overtimePayTry,
    isStatutory270HourCapExceeded,
    dailyCapViolationDetected,
    baseGrossSalaryTry: input.baseGrossSalaryTry,
    totalGrossWageTry,
    sgkCeilingTry,
    sgkBaseTry,
    sgkEmployeeShareTry,
    unemploymentEmployeeShareTry,
    totalEmployeeSgkTry,
    currentTaxBaseTry,
    cumulativeTaxBaseTry,
    grossIncomeTaxTry,
    incomeTaxExemptionTry,
    netIncomeTaxTry,
    grossStampTaxTry,
    stampTaxExemptionTry,
    netStampTaxTry,
    totalEmployeeDeductionsTry,
    netSalaryTry,
    employerSgkRate,
    employerSgkShareTry,
    employerUnemploymentShareTry,
    totalEmployerCostTry,
    hasTreasury5PointIncentiveApplied,
  };
}

// ============================================================================
// 3. WMS Recipe AvT (Actual vs. Theoretical) Variance Engine (WMS-08 / RPT-WMS-AVT)
// ============================================================================

export interface RecipeAvtPluBatchInput {
  readonly pluCode: string;
  readonly pluName: string;
  readonly unitsSold: number;
  readonly standardBomQtyPerUnit: Quantity | Decimal | number;
}

export interface RecipeAvtItemInput {
  readonly skuCode: string;
  readonly skuName: string;
  readonly unitOfMeasure: string; // 'kg', 'L', 'unit', etc.
  readonly openingInventoryQty: Quantity | Decimal | number;
  readonly purchasesQty: Quantity | Decimal | number;
  readonly closingPhysicalCountQty: Quantity | Decimal | number;
  readonly posSoldPluBatches: readonly RecipeAvtPluBatchInput[];
  readonly unitCostTry: Money; // Standard or moving weighted average unit cost
}

export interface RecipeAvtItemResult {
  readonly skuCode: string;
  readonly skuName: string;
  readonly unitOfMeasure: string;
  readonly openingInventoryQty: Quantity;
  readonly purchasesQty: Quantity;
  readonly closingPhysicalCountQty: Quantity;
  readonly actualConsumptionQty: Quantity; // Opening + Purchases - Closing
  readonly theoreticalConsumptionQty: Quantity; // Sum(Sold Units * BOM Qty)
  readonly varianceQty: Quantity; // Actual - Theoretical
  readonly variancePct: Decimal; // (Variance Qty / Theoretical Qty) * 100
  readonly unitCostTry: Money;
  readonly actualCostTry: Money;
  readonly theoreticalCostTry: Money;
  readonly varianceCostTry: Money;
  readonly status: 'FAVORABLE' | 'UNFAVORABLE' | 'ON_BUDGET';
}

export interface RecipeAvtReportInput {
  readonly reportDate: string;
  readonly items: readonly RecipeAvtItemInput[];
}

export interface RecipeAvtReportResult {
  readonly reportDate: string;
  readonly items: readonly RecipeAvtItemResult[];
  readonly totalActualCostTry: Money;
  readonly totalTheoreticalCostTry: Money;
  readonly totalVarianceCostTry: Money;
  readonly overallVariancePct: Decimal;
}

/**
 * Computes the Monthly WMS Recipe Actual vs. Theoretical (AvT) Variance Report:
 * - Actual Consumption = Opening Inventory + Purchases - Closing Physical Count
 * - Theoretical Consumption = Sum(POS Sold PLUs * BOM Standard Recipe Quantity)
 * - Variance Qty = Actual Consumption - Theoretical Consumption
 * - Variance Money = Variance Qty * Unit Cost
 * - Status:
 *   - UNFAVORABLE: Actual > Theoretical (waste, shrinkage, over-portioning)
 *   - FAVORABLE: Actual < Theoretical (higher yield, sub-portioning)
 *   - ON_BUDGET: Actual === Theoretical
 */
export function computeRecipeAvtVarianceReport(input: RecipeAvtReportInput): RecipeAvtReportResult {
  const itemResults: RecipeAvtItemResult[] = [];
  let totalActualCost = Money.zero('TRY');
  let totalTheoreticalCost = Money.zero('TRY');
  let totalVarianceCost = Money.zero('TRY');

  for (const item of input.items) {
    const uom = item.unitOfMeasure.toLowerCase();

    // 1. Quantities
    const openingDec =
      item.openingInventoryQty instanceof Quantity
        ? item.openingInventoryQty.amount
        : toDecimal(item.openingInventoryQty);
    const purchasesDec =
      item.purchasesQty instanceof Quantity
        ? item.purchasesQty.amount
        : toDecimal(item.purchasesQty);
    const closingDec =
      item.closingPhysicalCountQty instanceof Quantity
        ? item.closingPhysicalCountQty.amount
        : toDecimal(item.closingPhysicalCountQty);

    const openingQty = Quantity.from(openingDec, uom);
    const purchasesQty = Quantity.from(purchasesDec, uom);
    const closingQty = Quantity.from(closingDec, uom);

    // Actual Consumption = Opening + Purchases - Closing
    const actualDec = openingDec.plus(purchasesDec).minus(closingDec);
    const actualConsumptionQty = Quantity.from(actualDec, uom);

    // 2. Theoretical Consumption = Sum(unitsSold * standardBomQty)
    let theoreticalDec = toDecimal(0);
    for (const batch of item.posSoldPluBatches) {
      const unitsSoldDec = toDecimal(batch.unitsSold);
      const bomQtyDec =
        batch.standardBomQtyPerUnit instanceof Quantity
          ? batch.standardBomQtyPerUnit.amount
          : toDecimal(batch.standardBomQtyPerUnit);
      theoreticalDec = theoreticalDec.plus(unitsSoldDec.times(bomQtyDec));
    }
    const theoreticalConsumptionQty = Quantity.from(theoreticalDec, uom);

    // 3. Variance Qty = Actual - Theoretical
    const varianceDec = actualDec.minus(theoreticalDec);
    const varianceQty = Quantity.from(varianceDec, uom);

    // 4. Variance Percentage
    let variancePct = toDecimal(0);
    if (!theoreticalDec.isZero()) {
      variancePct = varianceDec
        .dividedBy(theoreticalDec)
        .times(100)
        .toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
    }

    // 5. Cost Valuation
    const actualCostDec = actualDec.times(item.unitCostTry.amount);
    const actualCostTry = Money.from(actualCostDec, 'TRY');

    const theoreticalCostDec = theoreticalDec.times(item.unitCostTry.amount);
    const theoreticalCostTry = Money.from(theoreticalCostDec, 'TRY');

    const varianceCostDec = varianceDec.times(item.unitCostTry.amount);
    const varianceCostTry = Money.from(varianceCostDec, 'TRY');

    // 6. Status
    let status: 'FAVORABLE' | 'UNFAVORABLE' | 'ON_BUDGET' = 'ON_BUDGET';
    if (varianceDec.greaterThan(0)) {
      status = 'UNFAVORABLE';
    } else if (varianceDec.lessThan(0)) {
      status = 'FAVORABLE';
    }

    itemResults.push({
      skuCode: item.skuCode,
      skuName: item.skuName,
      unitOfMeasure: uom,
      openingInventoryQty: openingQty,
      purchasesQty,
      closingPhysicalCountQty: closingQty,
      actualConsumptionQty,
      theoreticalConsumptionQty,
      varianceQty,
      variancePct,
      unitCostTry: item.unitCostTry,
      actualCostTry,
      theoreticalCostTry,
      varianceCostTry,
      status,
    });

    totalActualCost = totalActualCost.add(actualCostTry);
    totalTheoreticalCost = totalTheoreticalCost.add(theoreticalCostTry);
    totalVarianceCost = totalVarianceCost.add(varianceCostTry);
  }

  // Overall Variance %
  let overallVariancePct = toDecimal(0);
  if (!totalTheoreticalCost.isZero()) {
    overallVariancePct = totalVarianceCost.amount
      .dividedBy(totalTheoreticalCost.amount)
      .times(100)
      .toDecimalPlaces(4, Decimal.ROUND_HALF_EVEN);
  }

  return {
    reportDate: input.reportDate,
    items: itemResults,
    totalActualCostTry: totalActualCost,
    totalTheoreticalCostTry: totalTheoreticalCost,
    totalVarianceCostTry: totalVarianceCost,
    overallVariancePct,
  };
}

// ============================================================================
// 4. Turkish Statutory Tax & Tourism Levy Helpers (FIN-03 / FIN-05)
// ============================================================================

export interface KonaklamaVergisiInput {
  readonly grossPackagePriceExclKdvTry: Money;
  readonly exemptStaysDeductionTry?: Money;
  readonly businessDate: string; // ISO date 'YYYY-MM-DD'
}

export interface KonaklamaVergisiResult {
  readonly taxBaseTry: Money;
  readonly ratePercent: Decimal; // 0.01 (1%) through 2026-12-31, 0.02 (2%) thereafter
  readonly taxAmountTry: Money;
}

/**
 * Computes Effective-Dated 6802 Art. 34 Konaklama Vergisi:
 * - Rate is 1% strictly for '2026-05-01'..'2026-12-31' (Presidential Decree 11263); 2% outside window.
 */
export function computeKonaklamaVergisi(input: KonaklamaVergisiInput): KonaklamaVergisiResult {
  const exempt = input.exemptStaysDeductionTry ?? Money.zero('TRY');
  const taxBaseTry = input.grossPackagePriceExclKdvTry.subtract(exempt);

  const ratePercent = resolveStatutoryKonaklamaTaxRate(input.businessDate);

  const taxDec = taxBaseTry.amount.times(ratePercent);
  const taxAmountTry = Money.from(taxDec, 'TRY');

  return {
    taxBaseTry,
    ratePercent,
    taxAmountTry,
  };
}

export interface TgaTurizmPayiInput {
  readonly netCommercialTourismSales600Try: Money;
  readonly passiveNonTourismLeaseRent60099Try?: Money;
  readonly salesReturns610Try?: Money;
  readonly salesDiscounts611Try?: Money;
}

export interface TgaTurizmPayiResult {
  readonly tgaBaseTry: Money;
  readonly levyRate: Decimal; // 0.005 (0.50% / Binde Beş)
  readonly levyAmountTry: Money;
}

/**
 * Computes Law 7183 & Law 7491 Art. 67 TGA Tourism Promotion Levy (0.50% / Binde Beş):
 * - TGA Base = Net Sales (600) - Passive Rent (600.99) - Returns (610) - Discounts (611)
 * - TGA Levy = ROUND(TGA Base * 0.005, 2)
 */
export function computeTgaTurizmPayi(input: TgaTurizmPayiInput): TgaTurizmPayiResult {
  const rent = input.passiveNonTourismLeaseRent60099Try ?? Money.zero('TRY');
  const returns = input.salesReturns610Try ?? Money.zero('TRY');
  const discounts = input.salesDiscounts611Try ?? Money.zero('TRY');

  const tgaBaseTry = input.netCommercialTourismSales600Try
    .subtract(rent)
    .subtract(returns)
    .subtract(discounts);

  const levyRate = toDecimal('0.005');
  const levyDec = tgaBaseTry.amount.times(levyRate);
  const levyAmountTry = Money.from(levyDec, 'TRY');

  return {
    tgaBaseTry,
    levyRate,
    levyAmountTry,
  };
}

export interface KurFarkiKdvBucketInput {
  readonly kdvRate: Decimal | number; // e.g. 0.01, 0.10, 0.20
  readonly grossFxAmount: Decimal | number | string;
  readonly fxInvoiced: Decimal | number | string;
  readonly fxPaymentOrMark: Decimal | number | string;
}

export interface KurFarkiKdvBucketResult {
  readonly kdvRate: Decimal;
  readonly deltaGrossTry: Money;
  readonly extractedKdvTry: Money;
  readonly netBaseTry: Money;
}

/**
 * Computes Gross-Bucket Foreign-Currency Kur Farkı KDV Decomposition (KDVK Art. 24/c):
 * - Delta Gross = Gross FX * (FX_pay - FX_inv)
 * - Extracted KDV = ROUND(Delta Gross - (Delta Gross / (1 + r)), 2)
 * - Net Base = Delta Gross - Extracted KDV
 */
export function computeKurFarkiKdvDecomposition(
  buckets: readonly KurFarkiKdvBucketInput[],
): readonly KurFarkiKdvBucketResult[] {
  return buckets.map((bucket) => {
    const decRate = toDecimal(bucket.kdvRate);
    const grossFx = toDecimal(bucket.grossFxAmount);
    const fxInv = toDecimal(bucket.fxInvoiced);
    const fxPay = toDecimal(bucket.fxPaymentOrMark);

    const deltaGrossDec = grossFx.times(fxPay.minus(fxInv));
    const deltaGrossTry = Money.from(deltaGrossDec, 'TRY');

    if (deltaGrossTry.isPositive() && decRate.greaterThan(0)) {
      const divisor = toDecimal(1).plus(decRate);
      const netBaseDec = deltaGrossDec.dividedBy(divisor).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      const kdvDec = deltaGrossDec.minus(netBaseDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);

      return {
        kdvRate: decRate,
        deltaGrossTry,
        extractedKdvTry: Money.from(kdvDec, 'TRY'),
        netBaseTry: Money.from(netBaseDec, 'TRY'),
      };
    }

    return {
      kdvRate: decRate,
      deltaGrossTry,
      extractedKdvTry: Money.zero('TRY'),
      netBaseTry: deltaGrossTry,
    };
  });
}
