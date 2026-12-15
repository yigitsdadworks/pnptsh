/**
 * @panoptesh/db — Canonical RMS Daily Rate & Restriction Calendar Repository
 *
 * Replaces all hardcoded room-tier rate formulas with 100% live PostgreSQL
 * pricing & restriction evaluation against `public.rms_daily_rate_restriction_grid`:
 *   - Single / Double / Extra-Adult occupancy rates (`NUMERIC(18,2)`)
 *   - Stop-Sale (`stop_sell`)
 *   - Closed-to-Arrival (`closed_to_arrival_cta`)
 *   - Closed-to-Departure (`closed_to_departure_ctd`)
 *   - Min-LOS / Max-LOS (`min_los_nights`, `max_los_nights`)
 */

import { Decimal, Money, computeGrossInclusiveTaxBreakdown, toDecimal } from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { resolveStatutoryTaxRatesTx } from './statutory-tax-rates.js';

export type RateRestrictionViolationType = 'CTA' | 'CTD' | 'MIN_LOS' | 'MAX_LOS' | 'STOP_SELL';

export class RateRestrictionViolationError extends Error {
  public readonly statusCode = 422;
  public readonly code = 'RESTRICTION_VIOLATION';
  public readonly violationType: RateRestrictionViolationType;
  public readonly stayDate?: string;

  constructor(violationType: RateRestrictionViolationType, detail: string, stayDate?: string) {
    super(`RESTRICTION_VIOLATION: ${violationType} — ${detail}`);
    this.name = 'RateRestrictionViolationError';
    this.violationType = violationType;
    if (stayDate) {
      this.stayDate = stayDate;
    }
  }
}

export interface StayPricingQuoteInput {
  readonly categoryId: string;
  readonly ratePlanId: string;
  readonly arrivalDate: string;
  readonly departureDate: string;
  readonly adultCount?: number;
  readonly childAgesMonths?: readonly number[];
  readonly boardBasisCode?: string;
  readonly overrideRestrictions?: boolean;
  /** When true, if zero grid rows exist for this plan/category, return ok: false instead of throwing. */
  readonly allowUnconfiguredDates?: boolean;
}

export interface StayNightlyBreakdownItem {
  readonly stayDate: string;
  readonly rateTry: string;
  readonly adultRoomTry: string;
  readonly childSupplementTry: string;
  readonly boardSupplementTry: string;
  readonly taxMode?: 'GROSS_INCLUSIVE';
  readonly netTry?: string;
  readonly kdvTry?: string;
  readonly konaklamaTaxTry?: string;
  readonly derivedFromParentRatePlanId?: string | null;
}

export interface StayPricingQuoteResult {
  readonly ok: boolean;
  readonly errorCode?: string;
  readonly message?: string;
  readonly ratePlanId: string;
  readonly ratePlanCode: string;
  readonly parentRatePlanId: string | null;
  readonly categoryId: string;
  readonly nights: number;
  readonly adultCount: number;
  readonly childAgesMonths: readonly number[];
  readonly boardBasisCode: string;
  readonly taxMode?: 'GROSS_INCLUSIVE';
  readonly agreedNightlyBreakdownJsonb: readonly StayNightlyBreakdownItem[];
  readonly agreedTotalTry: string;
  readonly netTotalTry?: string;
  readonly kdvTotalTry?: string;
  readonly konaklamaTaxTotalTry?: string;
  readonly averageNightlyTry: string;
  readonly overriddenViolations: readonly string[];
}

export interface DailyRateGridRow {
  readonly tenant_id: string;
  readonly rate_plan_id: string;
  readonly rate_plan_code: string;
  readonly rate_plan_name_tr: string;
  readonly category_id: string;
  readonly category_code: string;
  readonly category_name_tr: string;
  readonly stay_date: string;
  readonly single_rate: string;
  readonly double_rate: string;
  readonly extra_adult_rate: string;
  readonly bid_hurdle_price: string;
  readonly stop_sell: boolean;
  readonly closed_to_arrival_cta: boolean;
  readonly closed_to_departure_ctd: boolean;
  readonly min_los_nights: number;
  readonly max_los_nights: number;
}

export interface BulkUpsertDailyRatesInput {
  readonly ratePlanId: string;
  readonly categoryId: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly singleRate: number;
  readonly doubleRate: number;
  readonly extraAdultRate?: number;
  readonly bidHurdlePrice?: number;
  readonly stopSell?: boolean;
  readonly closedToArrival?: boolean;
  readonly closedToDeparture?: boolean;
  readonly minLosNights?: number;
  readonly maxLosNights?: number;
}

export interface StayPricingResolution {
  readonly ok: boolean;
  readonly errorCode?:
    | 'RATE_PLAN_NOT_FOUND'
    | 'CATEGORY_NOT_FOUND'
    | 'INVALID_DATE_RANGE'
    | 'RATE_NOT_CONFIGURED_FOR_DATES'
    | 'STOP_SELL_ACTIVE'
    | 'CLOSED_TO_ARRIVAL'
    | 'CLOSED_TO_DEPARTURE'
    | 'MIN_LOS_VIOLATION'
    | 'MAX_LOS_VIOLATION';
  readonly message?: string;
  readonly ratePlanId?: string;
  readonly ratePlanCode?: string;
  readonly categoryId?: string;
  readonly categoryCode?: string;
  readonly nights?: number;
  readonly missingDates?: readonly string[];
  readonly nightlyBreakdown?: readonly { readonly stayDate: string; readonly rateTry: string }[];
  readonly totalBaseRoomTry?: string;
  readonly averageNightlyTry?: string;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function enumerateDateRange(startIso: string, endIso: string, inclusiveEnd: boolean): string[] {
  const s = new Date(`${startIso.slice(0, 10)}T00:00:00Z`);
  const e = new Date(`${endIso.slice(0, 10)}T00:00:00Z`);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return [];
  const dates: string[] = [];
  const cur = new Date(s.getTime());
  const limit = inclusiveEnd ? e.getTime() : e.getTime() - 86400000;
  let guard = 0;
  while (cur.getTime() <= limit && guard < 366) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

export function toCents(numStr: string | number): bigint {
  try {
    return Money.from(toDecimal(numStr), 'TRY').toKurus();
  } catch {
    return 0n;
  }
}

export function centsToFixed(cents: bigint | number): string {
  return new Decimal(typeof cents === 'bigint' ? cents.toString() : cents).dividedBy(100).toFixed(2);
}

function deriveRateMoney(parentAmount: Money, offsetPct: Decimal, offsetFlat: Decimal): Money {
  const multiplier = new Decimal(1).plus(offsetPct.dividedBy(100));
  const raw = parentAmount.amount.times(multiplier).plus(offsetFlat);
  const clamped = Decimal.max(new Decimal(0), raw);
  return Money.from(clamped, 'TRY');
}

interface RawGridNightRow {
  readonly stay_date: string;
  readonly single_rate: string;
  readonly double_rate: string;
  readonly extra_adult_rate: string;
  readonly bid_hurdle_price: string;
  readonly stop_sell: boolean;
  readonly closed_to_arrival_cta: boolean;
  readonly closed_to_departure_ctd: boolean;
  readonly min_los_nights: number;
  readonly max_los_nights: number;
}

/**
 * Cascades BAR / parent rate plan updates to all derived child rate plans
 * (`rms_rate_plan.parent_rate_plan_id = parentRatePlanId`) recursively with cycle protection.
 */
export async function cascadeDerivedRatePlansTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
  parentRatePlanId: string,
  categoryId: string,
  stayDates: readonly string[],
  visited: Set<string> = new Set<string>(),
): Promise<{ readonly cascadedPlansCount: number; readonly cascadedRowsCount: number }> {
  if (stayDates.length === 0 || visited.has(parentRatePlanId)) {
    return { cascadedPlansCount: 0, cascadedRowsCount: 0 };
  }
  visited.add(parentRatePlanId);

  const childrenRes = await client.query<{
    rate_plan_id: string;
    derived_offset_pct: string;
    derived_offset_flat: string;
  }>(
    `SELECT rate_plan_id::text,
            COALESCE(derived_offset_pct, 0)::text AS derived_offset_pct,
            COALESCE(derived_offset_flat, 0)::text AS derived_offset_flat
     FROM public.rms_rate_plan
     WHERE tenant_id = $1::uuid
       AND parent_rate_plan_id = $2::uuid`,
    [tenantUuid, parentRatePlanId],
  );
  if (childrenRes.rows.length === 0) {
    return { cascadedPlansCount: 0, cascadedRowsCount: 0 };
  }

  const parentGridRes = await client.query<RawGridNightRow>(
    `SELECT TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
            single_rate::text,
            double_rate::text,
            extra_adult_rate::text,
            bid_hurdle_price::text,
            stop_sell,
            closed_to_arrival_cta,
            closed_to_departure_ctd,
            min_los_nights,
            max_los_nights
     FROM public.rms_daily_rate_restriction_grid
     WHERE tenant_id = $1::uuid
       AND rate_plan_id = $2::uuid
       AND category_id = $3::uuid
       AND stay_date = ANY($4::date[])`,
    [tenantUuid, parentRatePlanId, categoryId, [...stayDates]],
  );
  if (parentGridRes.rows.length === 0) {
    return { cascadedPlansCount: 0, cascadedRowsCount: 0 };
  }

  let cascadedPlansCount = 0;
  let cascadedRowsCount = 0;

  for (const child of childrenRes.rows) {
    if (visited.has(child.rate_plan_id)) continue;
    const offsetPct = toDecimal(child.derived_offset_pct);
    const offsetFlat = toDecimal(child.derived_offset_flat);
    cascadedPlansCount += 1;

    for (const pRow of parentGridRes.rows) {
      const sgl = deriveRateMoney(Money.from(pRow.single_rate, 'TRY'), offsetPct, offsetFlat);
      const dbl = deriveRateMoney(Money.from(pRow.double_rate, 'TRY'), offsetPct, offsetFlat);
      const ext = deriveRateMoney(Money.from(pRow.extra_adult_rate, 'TRY'), offsetPct, offsetFlat);
      const hurdle = deriveRateMoney(Money.from(pRow.bid_hurdle_price, 'TRY'), offsetPct, offsetFlat);

      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid (
           tenant_id, rate_plan_id, category_id, stay_date,
           single_rate, double_rate, extra_adult_rate, bid_hurdle_price,
           stop_sell, closed_to_arrival_cta, closed_to_departure_ctd,
           min_los_nights, max_los_nights, updated_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date,
           $5::numeric, $6::numeric, $7::numeric, $8::numeric,
           $9, $10, $11,
           $12, $13, NOW()
         )
         ON CONFLICT (rate_plan_id, category_id, stay_date) DO UPDATE SET
           single_rate = EXCLUDED.single_rate,
           double_rate = EXCLUDED.double_rate,
           extra_adult_rate = EXCLUDED.extra_adult_rate,
           bid_hurdle_price = EXCLUDED.bid_hurdle_price,
           stop_sell = EXCLUDED.stop_sell,
           closed_to_arrival_cta = EXCLUDED.closed_to_arrival_cta,
           closed_to_departure_ctd = EXCLUDED.closed_to_departure_ctd,
           min_los_nights = EXCLUDED.min_los_nights,
           max_los_nights = EXCLUDED.max_los_nights,
           updated_at = NOW()`,
        [
          tenantUuid,
          child.rate_plan_id,
          categoryId,
          pRow.stay_date,
          sgl.amount.toFixed(2),
          dbl.amount.toFixed(2),
          ext.amount.toFixed(2),
          hurdle.amount.toFixed(2),
          pRow.stop_sell,
          pRow.closed_to_arrival_cta,
          pRow.closed_to_departure_ctd,
          pRow.min_los_nights,
          pRow.max_los_nights,
        ],
      );
      cascadedRowsCount += 1;
    }

    // Recursively cascade to grandchildren (e.g. BAR -> NR -> NR_CORP)
    const nested = await cascadeDerivedRatePlansTx(
      client,
      tenantUuid,
      child.rate_plan_id,
      categoryId,
      stayDates,
      visited,
    );
    cascadedPlansCount += nested.cascadedPlansCount;
    cascadedRowsCount += nested.cascadedRowsCount;
  }

  return { cascadedPlansCount, cascadedRowsCount };
}

/**
 * Live transactional pricing & restriction validation engine.
 * Enforces CTA (arrivalDate), CTD (departureDate), MinLOS, MaxLOS, Stop-Sale,
 * Derived Rate Plan Inheritance (`parent_rate_plan_id`), Child-Age Brackets
 * (`rate_plan_child_age_bracket` & `rms_child_age_bracket`), and Board Supplements
 * (`rms_board_basis_supplement`) using `@panoptesh/kernel` integer kuruş math.
 */
export async function quoteAndValidateStayPricing(
  client: DatabaseQueryClient,
  tenantId: string,
  input: StayPricingQuoteInput,
): Promise<StayPricingQuoteResult> {
  const tenantUuid = normalizeTenantUuid(tenantId);
  const stayNights = enumerateDateRange(input.arrivalDate, input.departureDate, false);
  if (stayNights.length === 0) {
    throw new Error('INVALID_DATE_RANGE: Departure date must be strictly after arrival date.');
  }

  const adultCount = Math.max(1, Math.trunc(Number(input.adultCount ?? 2)));
  const childAgesMonths = Array.isArray(input.childAgesMonths)
    ? input.childAgesMonths.map((n) => Math.max(0, Math.trunc(Number(n) || 0)))
    : [];
  const boardBasisCode = (input.boardBasisCode || 'BB').trim().toUpperCase().slice(0, 8);

  // 1. Load target rate plan + derivation metadata
  const rpRes = await client.query<{
    rate_plan_id: string;
    rate_plan_code: string;
    parent_rate_plan_id: string | null;
    derived_offset_pct: string;
    derived_offset_flat: string;
    child_ordering_rule: string;
  }>(
    `SELECT rate_plan_id::text,
            rate_plan_code,
            parent_rate_plan_id::text,
            COALESCE(derived_offset_pct, 0)::text AS derived_offset_pct,
            COALESCE(derived_offset_flat, 0)::text AS derived_offset_flat,
            COALESCE(child_ordering_rule, 'OLDEST_FIRST') AS child_ordering_rule
     FROM public.rms_rate_plan
     WHERE tenant_id = $1::uuid AND rate_plan_id = $2::uuid
     LIMIT 1`,
    [tenantUuid, input.ratePlanId],
  );
  const rp = rpRes.rows[0];
  if (!rp) {
    if (input.allowUnconfiguredDates) {
      return {
        ok: false,
        errorCode: 'RATE_PLAN_NOT_FOUND',
        message: `Rate plan ${input.ratePlanId} not found.`,
        ratePlanId: input.ratePlanId,
        ratePlanCode: '',
        parentRatePlanId: null,
        categoryId: input.categoryId,
        nights: stayNights.length,
        adultCount,
        childAgesMonths,
        boardBasisCode,
        agreedNightlyBreakdownJsonb: [],
        agreedTotalTry: '0.00',
        averageNightlyTry: '0.00',
        overriddenViolations: [],
      };
    }
    throw new Error(`RATE_PLAN_NOT_FOUND: ${input.ratePlanId}`);
  }

  // Dates to inspect: all stay nights PLUS departureDate (for CTD check)
  const queryDates = Array.from(new Set([...stayNights, input.departureDate.slice(0, 10)]));

  const loadGridForPlan = async (planId: string): Promise<Map<string, RawGridNightRow>> => {
    const res = await client.query<RawGridNightRow>(
      `SELECT TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
              single_rate::text,
              double_rate::text,
              extra_adult_rate::text,
              bid_hurdle_price::text,
              stop_sell,
              closed_to_arrival_cta,
              closed_to_departure_ctd,
              min_los_nights,
              max_los_nights
       FROM public.rms_daily_rate_restriction_grid
       WHERE tenant_id = $1::uuid
         AND rate_plan_id = $2::uuid
         AND category_id = $3::uuid
         AND stay_date = ANY($4::date[])`,
      [tenantUuid, planId, input.categoryId, queryDates],
    );
    return new Map(res.rows.map((r) => [r.stay_date, r]));
  };

  const ownGrid = await loadGridForPlan(rp.rate_plan_id);
  const resolvedGrid = new Map<string, { row: RawGridNightRow; derivedFromParent: string | null }>();
  for (const [d, row] of ownGrid.entries()) {
    resolvedGrid.set(d, { row, derivedFromParent: null });
  }

  // 2. Dynamic Derived Rate Plan Inheritance fallback when child plan has missing dates
  if (rp.parent_rate_plan_id) {
    const parentGrid = await loadGridForPlan(rp.parent_rate_plan_id);
    const offsetPct = toDecimal(rp.derived_offset_pct);
    const offsetFlat = toDecimal(rp.derived_offset_flat);

    for (const d of queryDates) {
      if (resolvedGrid.has(d)) continue;
      const pRow = parentGrid.get(d);
      if (!pRow) continue;
      const derivedRow: RawGridNightRow = {
        stay_date: pRow.stay_date,
        single_rate: deriveRateMoney(Money.from(pRow.single_rate, 'TRY'), offsetPct, offsetFlat).amount.toFixed(2),
        double_rate: deriveRateMoney(Money.from(pRow.double_rate, 'TRY'), offsetPct, offsetFlat).amount.toFixed(2),
        extra_adult_rate: deriveRateMoney(Money.from(pRow.extra_adult_rate, 'TRY'), offsetPct, offsetFlat).amount.toFixed(2),
        bid_hurdle_price: deriveRateMoney(Money.from(pRow.bid_hurdle_price, 'TRY'), offsetPct, offsetFlat).amount.toFixed(2),
        stop_sell: pRow.stop_sell,
        closed_to_arrival_cta: pRow.closed_to_arrival_cta,
        closed_to_departure_ctd: pRow.closed_to_departure_ctd,
        min_los_nights: pRow.min_los_nights,
        max_los_nights: pRow.max_los_nights,
      };
      resolvedGrid.set(d, { row: derivedRow, derivedFromParent: rp.parent_rate_plan_id });
    }
  }

  // 3. Enforce restrictions on any configured dates (even if partial dates exist)
  const overriddenViolations: string[] = [];
  const handleViolation = (type: RateRestrictionViolationType, detail: string, stayDate?: string): void => {
    if (input.overrideRestrictions) {
      overriddenViolations.push(`${type}:${stayDate ?? input.arrivalDate}:${detail}`);
      return;
    }
    throw new RateRestrictionViolationError(type, detail, stayDate);
  };

  const arrivalEntry = resolvedGrid.get(stayNights[0]!);
  if (arrivalEntry) {
    if (arrivalEntry.row.closed_to_arrival_cta) {
      handleViolation('CTA', `Closed to Arrival (CTA) is active on ${stayNights[0]} for ${rp.rate_plan_code}.`, stayNights[0]);
    }
    if (stayNights.length < arrivalEntry.row.min_los_nights) {
      handleViolation(
        'MIN_LOS',
        `Minimum Length of Stay is ${arrivalEntry.row.min_los_nights} night(s) arriving ${stayNights[0]} (requested ${stayNights.length}).`,
        stayNights[0],
      );
    }
    if (stayNights.length > arrivalEntry.row.max_los_nights) {
      handleViolation(
        'MAX_LOS',
        `Maximum Length of Stay is ${arrivalEntry.row.max_los_nights} night(s) arriving ${stayNights[0]} (requested ${stayNights.length}).`,
        stayNights[0],
      );
    }
  }

  const departureEntry = resolvedGrid.get(input.departureDate.slice(0, 10));
  if (departureEntry?.row.closed_to_departure_ctd) {
    handleViolation(
      'CTD',
      `Closed to Departure (CTD) is active on ${input.departureDate.slice(0, 10)} for ${rp.rate_plan_code}.`,
      input.departureDate.slice(0, 10),
    );
  }

  for (const d of stayNights) {
    const entry = resolvedGrid.get(d);
    if (entry?.row.stop_sell) {
      handleViolation('STOP_SELL', `Stop-Sale is active on ${d} for ${rp.rate_plan_code}.`, d);
    }
  }

  // 4. Verify all stay nights have pricing rows
  const missingDates = stayNights.filter((d) => !resolvedGrid.has(d));
  if (missingDates.length > 0) {
    if (input.allowUnconfiguredDates) {
      return {
        ok: false,
        errorCode: 'RATE_NOT_CONFIGURED_FOR_DATES',
        message: `No daily rates configured for ${rp.rate_plan_code} on: ${missingDates.join(', ')}.`,
        ratePlanId: rp.rate_plan_id,
        ratePlanCode: rp.rate_plan_code,
        parentRatePlanId: rp.parent_rate_plan_id,
        categoryId: input.categoryId,
        nights: stayNights.length,
        adultCount,
        childAgesMonths,
        boardBasisCode,
        agreedNightlyBreakdownJsonb: [],
        agreedTotalTry: '0.00',
        averageNightlyTry: '0.00',
        overriddenViolations,
      };
    }
    throw new Error(`RATE_NOT_CONFIGURED_FOR_DATES: ${rp.rate_plan_code} missing ${missingDates.join(', ')}`);
  }

  // 5. Load Child-Age Brackets (rate_plan_child_age_bracket first, then rms_child_age_bracket from 006)
  type NormalizedChildBracket = {
    readonly childOrdinal: number | null;
    readonly minMonths: number;
    readonly maxMonths: number;
    readonly discountPct: Decimal;
    readonly fixedSupplementTry: Money | null;
    readonly firstChildFree: boolean;
  };
  const childBrackets: NormalizedChildBracket[] = [];

  if (childAgesMonths.length > 0) {
    const candidatePlanIds = rp.parent_rate_plan_id ? [rp.rate_plan_id, rp.parent_rate_plan_id] : [rp.rate_plan_id];
    const rpBracketRes = await client.query<{
      rate_plan_id: string;
      child_ordinal: number;
      min_completed_months: number;
      max_completed_months: number;
      discount_pct: string;
      fixed_supplement_amt: string | null;
    }>(
      `SELECT rate_plan_id::text,
              child_ordinal::int,
              min_completed_months::int,
              max_completed_months::int,
              discount_pct::text,
              fixed_supplement_amt::text
       FROM public.rate_plan_child_age_bracket
       WHERE tenant_id = $1::uuid
         AND rate_plan_id = ANY($2::uuid[])
       ORDER BY (CASE WHEN rate_plan_id = $3::uuid THEN 0 ELSE 1 END) ASC, child_ordinal ASC, min_completed_months ASC`,
      [tenantUuid, candidatePlanIds, rp.rate_plan_id],
    );

    if (rpBracketRes.rows.length > 0) {
      // Prefer brackets belonging to the target plan if any exist; otherwise inherited parent brackets
      const targetPlanRows = rpBracketRes.rows.filter((b) => b.rate_plan_id === rp.rate_plan_id);
      const effectiveRows = targetPlanRows.length > 0 ? targetPlanRows : rpBracketRes.rows;
      for (const b of effectiveRows) {
        childBrackets.push({
          childOrdinal: b.child_ordinal,
          minMonths: b.min_completed_months,
          maxMonths: b.max_completed_months,
          discountPct: toDecimal(b.discount_pct),
          fixedSupplementTry: b.fixed_supplement_amt !== null ? Money.from(b.fixed_supplement_amt, 'TRY') : null,
          firstChildFree: false,
        });
      }
    } else {
      // Fallback to public.rms_child_age_bracket (006_child_brackets_and_spa_slots.sql)
      const rmsBracketRes = await client.query<{
        rate_plan_id: string | null;
        min_months: number;
        max_months: number;
        discount_percent: string;
        first_child_free: boolean;
      }>(
        `SELECT rate_plan_id::text,
                min_months::int,
                max_months::int,
                discount_percent::text,
                first_child_free
         FROM public.rms_child_age_bracket
         WHERE tenant_id = $1::uuid
           AND is_active = true
           AND (rate_plan_id = ANY($2::uuid[]) OR rate_plan_id IS NULL)
         ORDER BY (CASE WHEN rate_plan_id = $3::uuid THEN 0 WHEN rate_plan_id IS NOT NULL THEN 1 ELSE 2 END) ASC,
                  min_months ASC`,
        [tenantUuid, candidatePlanIds, rp.rate_plan_id],
      );
      for (const b of rmsBracketRes.rows) {
        childBrackets.push({
          childOrdinal: null,
          minMonths: b.min_months,
          maxMonths: b.max_months,
          discountPct: toDecimal(b.discount_percent),
          fixedSupplementTry: null,
          firstChildFree: b.first_child_free,
        });
      }
    }
  }

  // 6. Load Board-Basis Supplement (public.rms_board_basis_supplement)
  const boardRes = await client.query<{
    adult_supplement_try: string;
    child_supplement_try: string;
  }>(
    `SELECT adult_supplement_try::text, child_supplement_try::text
     FROM public.rms_board_basis_supplement
     WHERE tenant_id = $1::uuid
       AND UPPER(board_basis_code) = $2
       AND is_active = true
     LIMIT 1`,
    [tenantUuid, boardBasisCode],
  );
  const adultBoardSup = boardRes.rows[0] ? Money.from(boardRes.rows[0].adult_supplement_try, 'TRY') : Money.zero('TRY');
  const childBoardSup = boardRes.rows[0] ? Money.from(boardRes.rows[0].child_supplement_try, 'TRY') : Money.zero('TRY');

  // Sort children per rate plan's child_ordering_rule
  const orderedChildren = [...childAgesMonths].sort((a, b) =>
    rp.child_ordering_rule === 'YOUNGEST_FIRST' ? a - b : b - a,
  );

  // 7. Compute exact integer kuruş totals night-by-night (GROSS-inclusive matching Night Audit D1)
  let totalMoney = Money.zero('TRY');
  let totalNetMoney = Money.zero('TRY');
  let totalKdvMoney = Money.zero('TRY');
  let totalKonaklamaMoney = Money.zero('TRY');
  const breakdown: StayNightlyBreakdownItem[] = [];

  for (const d of stayNights) {
    const entry = resolvedGrid.get(d)!;
    const row = entry.row;
    const singleMoney = Money.from(row.single_rate, 'TRY');
    const doubleMoney = Money.from(row.double_rate, 'TRY');
    const extraAdultMoney = Money.from(row.extra_adult_rate, 'TRY');

    let adultRoomMoney = adultCount === 1 ? singleMoney : doubleMoney;
    if (adultCount > 2) {
      adultRoomMoney = adultRoomMoney.add(Money.from(extraAdultMoney.amount.times(adultCount - 2), 'TRY'));
    }

    // Per-adult reference rate for percentage child supplements (matches Sprint 01 Night Audit)
    const childBaseRef =
      extraAdultMoney.toKurus() > 0n
        ? extraAdultMoney
        : Money.from(doubleMoney.amount.dividedBy(2), 'TRY');

    let childSupplementMoney = Money.zero('TRY');
    let paidChildCount = 0;
    let firstFreeConsumed = false;

    for (let idx = 0; idx < orderedChildren.length; idx += 1) {
      const ageMonths = orderedChildren[idx]!;
      const ordinal = idx + 1;
      const matched =
        childBrackets.find(
          (b) => b.childOrdinal === ordinal && ageMonths >= b.minMonths && ageMonths <= b.maxMonths,
        ) ??
        childBrackets.find(
          (b) => (b.childOrdinal === null || b.childOrdinal <= ordinal) && ageMonths >= b.minMonths && ageMonths <= b.maxMonths,
        );

      if (!matched) {
        // No matching bracket: treat as extra adult if configured, else 50% of per-adult base
        childSupplementMoney = childSupplementMoney.add(childBaseRef);
        paidChildCount += 1;
        continue;
      }

      if (matched.firstChildFree && !firstFreeConsumed) {
        firstFreeConsumed = true;
        continue;
      }

      if (matched.fixedSupplementTry !== null) {
        childSupplementMoney = childSupplementMoney.add(matched.fixedSupplementTry);
        if (matched.fixedSupplementTry.toKurus() > 0n) {
          paidChildCount += 1;
        }
        continue;
      }

      const payablePct = Decimal.max(new Decimal(0), new Decimal(100).minus(matched.discountPct));
      const childCharge = Money.from(childBaseRef.amount.times(payablePct).dividedBy(100), 'TRY');
      if (childCharge.toKurus() > 0n) {
        childSupplementMoney = childSupplementMoney.add(childCharge);
        paidChildCount += 1;
      }
    }

    const boardSupplementMoney = Money.from(adultBoardSup.amount.times(adultCount), 'TRY').add(
      Money.from(childBoardSup.amount.times(paidChildCount), 'TRY'),
    );

    const nightTotal = adultRoomMoney.add(childSupplementMoney).add(boardSupplementMoney);
    const { kdvPct, konaklamaPct } = await resolveStatutoryTaxRatesTx(
      client,
      tenantUuid,
      d,
      true,
      'ROOM',
    );
    const nightTax = computeGrossInclusiveTaxBreakdown(nightTotal, kdvPct, konaklamaPct);
    totalMoney = totalMoney.add(nightTotal);
    totalNetMoney = totalNetMoney.add(nightTax.netMoney);
    totalKdvMoney = totalKdvMoney.add(nightTax.kdvMoney);
    totalKonaklamaMoney = totalKonaklamaMoney.add(nightTax.konaklamaMoney);

    breakdown.push({
      stayDate: d,
      rateTry: nightTotal.amount.toFixed(2),
      adultRoomTry: adultRoomMoney.amount.toFixed(2),
      childSupplementTry: childSupplementMoney.amount.toFixed(2),
      boardSupplementTry: boardSupplementMoney.amount.toFixed(2),
      taxMode: 'GROSS_INCLUSIVE',
      netTry: nightTax.netMoney.amount.toFixed(2),
      kdvTry: nightTax.kdvMoney.amount.toFixed(2),
      konaklamaTaxTry: nightTax.konaklamaMoney.amount.toFixed(2),
      derivedFromParentRatePlanId: entry.derivedFromParent,
    });
  }

  const avgNightly = Money.from(totalMoney.amount.dividedBy(stayNights.length), 'TRY');

  return {
    ok: true,
    ratePlanId: rp.rate_plan_id,
    ratePlanCode: rp.rate_plan_code,
    parentRatePlanId: rp.parent_rate_plan_id,
    categoryId: input.categoryId,
    nights: stayNights.length,
    adultCount,
    childAgesMonths,
    boardBasisCode,
    taxMode: 'GROSS_INCLUSIVE',
    agreedNightlyBreakdownJsonb: breakdown,
    agreedTotalTry: totalMoney.amount.toFixed(2),
    netTotalTry: totalNetMoney.amount.toFixed(2),
    kdvTotalTry: totalKdvMoney.amount.toFixed(2),
    konaklamaTaxTotalTry: totalKonaklamaMoney.amount.toFixed(2),
    averageNightlyTry: avgNightly.amount.toFixed(2),
    overriddenViolations,
  };
}

export class RmsRateCalendarRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listDailyRates(
    tenantId: string,
    filters?: {
      readonly ratePlanId?: string;
      readonly categoryId?: string;
      readonly startDate?: string;
      readonly endDate?: string;
      readonly limit?: number;
    },
  ): Promise<DailyRateGridRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      const conds: string[] = ['g.tenant_id = $1::uuid'];
      if (filters?.ratePlanId) {
        params.push(filters.ratePlanId);
        conds.push(`g.rate_plan_id = $${params.length}::uuid`);
      }
      if (filters?.categoryId) {
        params.push(filters.categoryId);
        conds.push(`g.category_id = $${params.length}::uuid`);
      }
      if (filters?.startDate) {
        params.push(filters.startDate);
        conds.push(`g.stay_date >= $${params.length}::date`);
      }
      if (filters?.endDate) {
        params.push(filters.endDate);
        conds.push(`g.stay_date <= $${params.length}::date`);
      }
      params.push(Math.min(Math.max(1, filters?.limit ?? 120), 500));

      const res = await client.query<DailyRateGridRow>(
        `SELECT g.tenant_id,
                g.rate_plan_id,
                r.rate_plan_code,
                r.rate_plan_name_tr,
                g.category_id,
                c.category_code,
                c.category_name_tr,
                TO_CHAR(g.stay_date, 'YYYY-MM-DD') AS stay_date,
                g.single_rate::text,
                g.double_rate::text,
                g.extra_adult_rate::text,
                g.bid_hurdle_price::text,
                g.stop_sell,
                g.closed_to_arrival_cta,
                g.closed_to_departure_ctd,
                g.min_los_nights,
                g.max_los_nights
         FROM public.rms_daily_rate_restriction_grid g
         INNER JOIN public.rms_rate_plan r ON r.rate_plan_id = g.rate_plan_id
         INNER JOIN public.unit_category c ON c.category_id = g.category_id
         WHERE ${conds.join(' AND ')}
         ORDER BY g.stay_date ASC, r.rate_plan_code ASC, c.category_code ASC
         LIMIT $${params.length}`,
        params,
      );
      return res.rows;
    });
  }

  public async bulkUpsertDailyRates(
    tenantId: string,
    input: BulkUpsertDailyRatesInput,
  ): Promise<{
    readonly updatedCount: number;
    readonly cascadedPlansCount: number;
    readonly cascadedRowsCount: number;
    readonly startDate: string;
    readonly endDate: string;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const dates = enumerateDateRange(input.startDate, input.endDate, true);
    if (dates.length === 0) {
      throw new Error('INVALID_RATE_DATE_RANGE');
    }
    const singleRate = Math.max(0, Number(input.singleRate));
    const doubleRate = Math.max(0, Number(input.doubleRate));
    const extraAdultRate = Math.max(0, Number(input.extraAdultRate ?? 0));
    const bidHurdle = Math.max(0, Number(input.bidHurdlePrice ?? 0));
    const minLos = Math.max(1, Math.trunc(Number(input.minLosNights ?? 1)));
    const maxLos = Math.max(minLos, Math.trunc(Number(input.maxLosNights ?? 30)));

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      for (const stayDate of dates) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date,
             single_rate, double_rate, extra_adult_rate, bid_hurdle_price,
             stop_sell, closed_to_arrival_cta, closed_to_departure_ctd,
             min_los_nights, max_los_nights, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::date,
             $5, $6, $7, $8,
             $9, $10, $11,
             $12, $13, NOW()
           )
           ON CONFLICT (rate_plan_id, category_id, stay_date) DO UPDATE SET
             single_rate = EXCLUDED.single_rate,
             double_rate = EXCLUDED.double_rate,
             extra_adult_rate = EXCLUDED.extra_adult_rate,
             bid_hurdle_price = EXCLUDED.bid_hurdle_price,
             stop_sell = EXCLUDED.stop_sell,
             closed_to_arrival_cta = EXCLUDED.closed_to_arrival_cta,
             closed_to_departure_ctd = EXCLUDED.closed_to_departure_ctd,
             min_los_nights = EXCLUDED.min_los_nights,
             max_los_nights = EXCLUDED.max_los_nights,
             updated_at = NOW()`,
          [
            tenantUuid,
            input.ratePlanId,
            input.categoryId,
            stayDate,
            singleRate.toFixed(2),
            doubleRate.toFixed(2),
            extraAdultRate.toFixed(2),
            bidHurdle.toFixed(2),
            Boolean(input.stopSell),
            Boolean(input.closedToArrival),
            Boolean(input.closedToDeparture),
            minLos,
            maxLos,
          ],
        );
      }

      // Automatically cascade updates to any derived child rate plans (`parent_rate_plan_id = input.ratePlanId`)
      const cascade = await cascadeDerivedRatePlansTx(
        client,
        tenantUuid,
        input.ratePlanId,
        input.categoryId,
        dates,
      );

      return {
        updatedCount: dates.length,
        cascadedPlansCount: cascade.cascadedPlansCount,
        cascadedRowsCount: cascade.cascadedRowsCount,
        startDate: dates[0]!,
        endDate: dates[dates.length - 1]!,
      };
    });
  }

  public async quoteStayPricing(
    tenantId: string,
    input: StayPricingQuoteInput,
  ): Promise<StayPricingQuoteResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) =>
      quoteAndValidateStayPricing(client, tenantUuid, input),
    );
  }

  /**
   * Real PostgreSQL RMS hurdle/rate/restriction update with automatic cascading
   * to derived child rate plans (`parent_rate_plan_id`).
   */
  public async updateRateHurdleAndCascade(
    tenantId: string,
    input: {
      readonly categoryId?: string;
      readonly categoryCode?: string;
      readonly ratePlanId?: string;
      readonly ratePlanCode?: string;
      readonly startDate: string;
      readonly endDate: string;
      readonly hurdleMultiplier?: string | number;
      readonly singleRateTry?: string | number;
      readonly doubleRateTry?: string | number;
      readonly extraAdultRateTry?: string | number;
      readonly bidHurdlePriceTry?: string | number;
      readonly stopSell?: boolean;
      readonly closedToArrival?: boolean;
      readonly closedToDeparture?: boolean;
      readonly minLosNights?: number;
      readonly maxLosNights?: number;
    },
  ): Promise<{
    readonly ratePlanId: string;
    readonly ratePlanCode: string;
    readonly categoryId: string;
    readonly categoryCode: string;
    readonly updatedCount: number;
    readonly cascadedPlansCount: number;
    readonly cascadedRowsCount: number;
    readonly startDate: string;
    readonly endDate: string;
    readonly appliedHurdleMultiplier: string;
    readonly minLosUpdated: number;
    readonly maxLosUpdated: number;
    readonly ctaUpdated: boolean;
    readonly ctdUpdated: boolean;
    readonly stopSellUpdated: boolean;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const dates = enumerateDateRange(input.startDate, input.endDate, true);
    if (dates.length === 0) {
      throw new Error('INVALID_RATE_DATE_RANGE');
    }
    const multDec =
      input.hurdleMultiplier !== undefined && input.hurdleMultiplier !== null
        ? toDecimal(input.hurdleMultiplier)
        : new Decimal(1);

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // Resolve category
      let catRow: { category_id: string; category_code: string } | undefined;
      if (input.categoryId) {
        const r = await client.query<{ category_id: string; category_code: string }>(
          `SELECT category_id::text, category_code FROM public.unit_category WHERE tenant_id = $1::uuid AND category_id = $2::uuid LIMIT 1`,
          [tenantUuid, input.categoryId],
        );
        catRow = r.rows[0];
      } else if (input.categoryCode) {
        const r = await client.query<{ category_id: string; category_code: string }>(
          `SELECT category_id::text, category_code FROM public.unit_category WHERE tenant_id = $1::uuid AND UPPER(category_code) = UPPER($2) LIMIT 1`,
          [tenantUuid, input.categoryCode],
        );
        catRow = r.rows[0];
      } else {
        const r = await client.query<{ category_id: string; category_code: string }>(
          `SELECT category_id::text, category_code FROM public.unit_category WHERE tenant_id = $1::uuid ORDER BY category_code ASC LIMIT 1`,
          [tenantUuid],
        );
        catRow = r.rows[0];
      }
      if (!catRow) {
        throw new Error(`CATEGORY_NOT_FOUND: ${input.categoryId ?? input.categoryCode ?? 'default'}`);
      }

      // Resolve rate plan
      let rpRow: { rate_plan_id: string; rate_plan_code: string } | undefined;
      if (input.ratePlanId) {
        const r = await client.query<{ rate_plan_id: string; rate_plan_code: string }>(
          `SELECT rate_plan_id::text, rate_plan_code FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND rate_plan_id = $2::uuid LIMIT 1`,
          [tenantUuid, input.ratePlanId],
        );
        rpRow = r.rows[0];
      } else if (input.ratePlanCode) {
        const r = await client.query<{ rate_plan_id: string; rate_plan_code: string }>(
          `SELECT rate_plan_id::text, rate_plan_code FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2) LIMIT 1`,
          [tenantUuid, input.ratePlanCode],
        );
        rpRow = r.rows[0];
      } else {
        const r = await client.query<{ rate_plan_id: string; rate_plan_code: string }>(
          `SELECT rate_plan_id::text, rate_plan_code FROM public.rms_rate_plan WHERE tenant_id = $1::uuid AND parent_rate_plan_id IS NULL ORDER BY rate_plan_code ASC LIMIT 1`,
          [tenantUuid],
        );
        rpRow = r.rows[0];
      }
      if (!rpRow) {
        throw new Error(`RATE_PLAN_NOT_FOUND: ${input.ratePlanId ?? input.ratePlanCode ?? 'default'}`);
      }

      // Load existing grid rows for the target date range so multiplier updates preserve base values
      const existingRes = await client.query<RawGridNightRow>(
        `SELECT TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
                single_rate::text,
                double_rate::text,
                extra_adult_rate::text,
                bid_hurdle_price::text,
                stop_sell,
                closed_to_arrival_cta,
                closed_to_departure_ctd,
                min_los_nights,
                max_los_nights
         FROM public.rms_daily_rate_restriction_grid
         WHERE tenant_id = $1::uuid
           AND rate_plan_id = $2::uuid
           AND category_id = $3::uuid
           AND stay_date = ANY($4::date[])`,
        [tenantUuid, rpRow.rate_plan_id, catRow.category_id, dates],
      );
      const existingByDate = new Map(existingRes.rows.map((r) => [r.stay_date, r]));

      let lastMinLos = 1;
      let lastMaxLos = 30;
      let lastCta = false;
      let lastCtd = false;
      let lastStopSell = false;

      for (const stayDate of dates) {
        const prev = existingByDate.get(stayDate);
        const nextDouble =
          input.doubleRateTry !== undefined
            ? Money.from(toDecimal(input.doubleRateTry), 'TRY')
            : Money.from(toDecimal(prev?.double_rate ?? '0').times(multDec), 'TRY');
        const nextSingle =
          input.singleRateTry !== undefined
            ? Money.from(toDecimal(input.singleRateTry), 'TRY')
            : prev
              ? Money.from(toDecimal(prev.single_rate).times(multDec), 'TRY')
              : Money.from(nextDouble.amount.times('0.85'), 'TRY');
        const nextExtra =
          input.extraAdultRateTry !== undefined
            ? Money.from(toDecimal(input.extraAdultRateTry), 'TRY')
            : prev
              ? Money.from(toDecimal(prev.extra_adult_rate).times(multDec), 'TRY')
              : Money.from(nextDouble.amount.times('0.35'), 'TRY');
        const nextHurdle =
          input.bidHurdlePriceTry !== undefined
            ? Money.from(toDecimal(input.bidHurdlePriceTry), 'TRY')
            : prev
              ? Money.from(toDecimal(prev.bid_hurdle_price).times(multDec), 'TRY')
              : Money.zero('TRY');

        const nextStopSell = input.stopSell !== undefined ? Boolean(input.stopSell) : (prev?.stop_sell ?? false);
        const nextCta =
          input.closedToArrival !== undefined ? Boolean(input.closedToArrival) : (prev?.closed_to_arrival_cta ?? false);
        const nextCtd =
          input.closedToDeparture !== undefined
            ? Boolean(input.closedToDeparture)
            : (prev?.closed_to_departure_ctd ?? false);
        const nextMinLos =
          input.minLosNights !== undefined
            ? Math.max(1, Math.trunc(Number(input.minLosNights)))
            : (prev?.min_los_nights ?? 1);
        const nextMaxLos =
          input.maxLosNights !== undefined
            ? Math.max(nextMinLos, Math.trunc(Number(input.maxLosNights)))
            : Math.max(nextMinLos, prev?.max_los_nights ?? 30);

        lastMinLos = nextMinLos;
        lastMaxLos = nextMaxLos;
        lastCta = nextCta;
        lastCtd = nextCtd;
        lastStopSell = nextStopSell;

        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date,
             single_rate, double_rate, extra_adult_rate, bid_hurdle_price,
             stop_sell, closed_to_arrival_cta, closed_to_departure_ctd,
             min_los_nights, max_los_nights, updated_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::date,
             $5::numeric, $6::numeric, $7::numeric, $8::numeric,
             $9, $10, $11,
             $12, $13, NOW()
           )
           ON CONFLICT (rate_plan_id, category_id, stay_date) DO UPDATE SET
             single_rate = EXCLUDED.single_rate,
             double_rate = EXCLUDED.double_rate,
             extra_adult_rate = EXCLUDED.extra_adult_rate,
             bid_hurdle_price = EXCLUDED.bid_hurdle_price,
             stop_sell = EXCLUDED.stop_sell,
             closed_to_arrival_cta = EXCLUDED.closed_to_arrival_cta,
             closed_to_departure_ctd = EXCLUDED.closed_to_departure_ctd,
             min_los_nights = EXCLUDED.min_los_nights,
             max_los_nights = EXCLUDED.max_los_nights,
             updated_at = NOW()`,
          [
            tenantUuid,
            rpRow.rate_plan_id,
            catRow.category_id,
            stayDate,
            nextSingle.amount.toFixed(2),
            nextDouble.amount.toFixed(2),
            nextExtra.amount.toFixed(2),
            nextHurdle.amount.toFixed(2),
            nextStopSell,
            nextCta,
            nextCtd,
            nextMinLos,
            nextMaxLos,
          ],
        );
      }

      const cascade = await cascadeDerivedRatePlansTx(
        client,
        tenantUuid,
        rpRow.rate_plan_id,
        catRow.category_id,
        dates,
      );

      return {
        ratePlanId: rpRow.rate_plan_id,
        ratePlanCode: rpRow.rate_plan_code,
        categoryId: catRow.category_id,
        categoryCode: catRow.category_code,
        updatedCount: dates.length,
        cascadedPlansCount: cascade.cascadedPlansCount,
        cascadedRowsCount: cascade.cascadedRowsCount,
        startDate: dates[0]!,
        endDate: dates[dates.length - 1]!,
        appliedHurdleMultiplier: multDec.toFixed(4),
        minLosUpdated: lastMinLos,
        maxLosUpdated: lastMaxLos,
        ctaUpdated: lastCta,
        ctdUpdated: lastCtd,
        stopSellUpdated: lastStopSell,
      };
    });
  }

  public async resolveStayPricingFromDb(
    tenantId: string,
    input: {
      readonly ratePlanId?: string;
      readonly ratePlanCode?: string;
      readonly categoryId?: string;
      readonly categoryCode?: string;
      readonly unitNumber?: string;
      readonly checkInDate: string;
      readonly checkOutDate: string;
      readonly adults: number;
    },
  ): Promise<StayPricingResolution> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const stayNights = enumerateDateRange(input.checkInDate, input.checkOutDate, false);
    if (stayNights.length === 0) {
      return {
        ok: false,
        errorCode: 'INVALID_DATE_RANGE',
        message: 'Check-out date must be strictly after check-in date.',
      };
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // 1. Resolve category_id (from explicit categoryId, unitNumber, categoryCode, or first tenant category)
      let categoryId = input.categoryId ?? null;
      let categoryCode = input.categoryCode ?? '';
      if (!categoryId && input.unitNumber) {
        const uRes = await client.query<{ category_id: string; category_code: string }>(
          `SELECT u.category_id, c.category_code
           FROM public.physical_unit u
           INNER JOIN public.unit_category c ON c.category_id = u.category_id
           WHERE u.tenant_id = $1::uuid AND u.unit_number = $2
           LIMIT 1`,
          [tenantUuid, input.unitNumber],
        );
        if (uRes.rows[0]) {
          categoryId = uRes.rows[0].category_id;
          categoryCode = uRes.rows[0].category_code;
        }
      }
      if (!categoryId && input.categoryCode && input.categoryCode !== 'ALL') {
        const cRes = await client.query<{ category_id: string; category_code: string }>(
          `SELECT category_id, category_code FROM public.unit_category
           WHERE tenant_id = $1::uuid AND UPPER(category_code) = UPPER($2) LIMIT 1`,
          [tenantUuid, input.categoryCode],
        );
        if (cRes.rows[0]) {
          categoryId = cRes.rows[0].category_id;
          categoryCode = cRes.rows[0].category_code;
        }
      }
      if (!categoryId) {
        const cRes = await client.query<{ category_id: string; category_code: string }>(
          `SELECT category_id, category_code FROM public.unit_category
           WHERE tenant_id = $1::uuid ORDER BY category_code ASC LIMIT 1`,
          [tenantUuid],
        );
        if (cRes.rows[0]) {
          categoryId = cRes.rows[0].category_id;
          categoryCode = cRes.rows[0].category_code;
        }
      }
      if (!categoryId) {
        return {
          ok: false,
          errorCode: 'CATEGORY_NOT_FOUND',
          message: 'No unit category exists in PostgreSQL. Create a category in PMS-01-CFG first.',
        };
      }

      // 2. Resolve rate_plan_id
      let ratePlanId = input.ratePlanId ?? null;
      let ratePlanCode = input.ratePlanCode ?? '';
      if (!ratePlanId && input.ratePlanCode) {
        const rRes = await client.query<{ rate_plan_id: string; rate_plan_code: string }>(
          `SELECT rate_plan_id, rate_plan_code FROM public.rms_rate_plan
           WHERE tenant_id = $1::uuid AND UPPER(rate_plan_code) = UPPER($2) LIMIT 1`,
          [tenantUuid, input.ratePlanCode],
        );
        if (rRes.rows[0]) {
          ratePlanId = rRes.rows[0].rate_plan_id;
          ratePlanCode = rRes.rows[0].rate_plan_code;
        }
      }
      if (!ratePlanId) {
        const rRes = await client.query<{ rate_plan_id: string; rate_plan_code: string }>(
          `SELECT rate_plan_id, rate_plan_code FROM public.rms_rate_plan
           WHERE tenant_id = $1::uuid ORDER BY rate_plan_code ASC LIMIT 1`,
          [tenantUuid],
        );
        if (rRes.rows[0]) {
          ratePlanId = rRes.rows[0].rate_plan_id;
          ratePlanCode = rRes.rows[0].rate_plan_code;
        }
      }
      if (!ratePlanId) {
        return {
          ok: false,
          errorCode: 'RATE_PLAN_NOT_FOUND',
          message: 'No rate plan exists in PostgreSQL. Create a rate plan in PMS-12 first.',
        };
      }

      // 3. Query every stay night from public.rms_daily_rate_restriction_grid
      const gridRes = await client.query<{
        stay_date: string;
        single_rate: string;
        double_rate: string;
        extra_adult_rate: string;
        stop_sell: boolean;
        closed_to_arrival_cta: boolean;
        closed_to_departure_ctd: boolean;
        min_los_nights: number;
        max_los_nights: number;
      }>(
        `SELECT TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
                single_rate::text,
                double_rate::text,
                extra_adult_rate::text,
                stop_sell,
                closed_to_arrival_cta,
                closed_to_departure_ctd,
                min_los_nights,
                max_los_nights
         FROM public.rms_daily_rate_restriction_grid
         WHERE tenant_id = $1::uuid
           AND rate_plan_id = $2::uuid
           AND category_id = $3::uuid
           AND stay_date = ANY($4::date[])
         ORDER BY stay_date ASC`,
        [tenantUuid, ratePlanId, categoryId, stayNights],
      );

      const byDate = new Map(gridRes.rows.map((r) => [r.stay_date, r]));
      const missingDates = stayNights.filter((d) => !byDate.has(d));
      if (missingDates.length > 0) {
        return {
          ok: false,
          errorCode: 'RATE_NOT_CONFIGURED_FOR_DATES',
          message: `No daily rates configured in PostgreSQL (PMS-12) for ${ratePlanCode}/${categoryCode} on: ${missingDates.join(', ')}.`,
          ratePlanId,
          ratePlanCode,
          categoryId,
          categoryCode,
          missingDates,
        };
      }

      // 4. Enforce Stop-Sale, CTA, CTD, MinLOS, MaxLOS
      const checkInRow = byDate.get(stayNights[0]!)!;
      const lastNightRow = byDate.get(stayNights[stayNights.length - 1]!)!;
      if (checkInRow.closed_to_arrival_cta) {
        return {
          ok: false,
          errorCode: 'CLOSED_TO_ARRIVAL',
          message: `Closed to Arrival (CTA) is active on ${stayNights[0]} for ${ratePlanCode}/${categoryCode}.`,
          ratePlanId,
          ratePlanCode,
          categoryId,
          categoryCode,
        };
      }
      if (lastNightRow.closed_to_departure_ctd) {
        return {
          ok: false,
          errorCode: 'CLOSED_TO_DEPARTURE',
          message: `Closed to Departure (CTD) is active on ${input.checkOutDate} for ${ratePlanCode}/${categoryCode}.`,
          ratePlanId,
          ratePlanCode,
          categoryId,
          categoryCode,
        };
      }
      if (stayNights.length < checkInRow.min_los_nights) {
        return {
          ok: false,
          errorCode: 'MIN_LOS_VIOLATION',
          message: `Minimum Length of Stay is ${checkInRow.min_los_nights} night(s) for ${ratePlanCode}/${categoryCode} arriving ${stayNights[0]}.`,
          ratePlanId,
          ratePlanCode,
          categoryId,
          categoryCode,
        };
      }
      if (stayNights.length > checkInRow.max_los_nights) {
        return {
          ok: false,
          errorCode: 'MAX_LOS_VIOLATION',
          message: `Maximum Length of Stay is ${checkInRow.max_los_nights} night(s) for ${ratePlanCode}/${categoryCode}.`,
          ratePlanId,
          ratePlanCode,
          categoryId,
          categoryCode,
        };
      }

      const adultsCount = Math.max(1, Math.trunc(input.adults || 2));
      let totalCents = 0n;
      const nightlyBreakdown: { stayDate: string; rateTry: string }[] = [];

      for (const d of stayNights) {
        const row = byDate.get(d)!;
        if (row.stop_sell) {
          return {
            ok: false,
            errorCode: 'STOP_SELL_ACTIVE',
            message: `Stop-Sale is active on ${d} for ${ratePlanCode}/${categoryCode}.`,
            ratePlanId,
            ratePlanCode,
            categoryId,
            categoryCode,
          };
        }
        let nightCents: bigint;
        if (adultsCount === 1) {
          nightCents = toCents(row.single_rate);
        } else if (adultsCount === 2) {
          nightCents = toCents(row.double_rate);
        } else {
          nightCents = toCents(row.double_rate) + BigInt(adultsCount - 2) * toCents(row.extra_adult_rate);
        }
        totalCents += nightCents;
        nightlyBreakdown.push({ stayDate: d, rateTry: centsToFixed(nightCents) });
      }

      const avgNightlyTry = new Decimal(totalCents.toString())
        .dividedBy(100)
        .dividedBy(stayNights.length)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        .toFixed(2);

      return {
        ok: true,
        ratePlanId,
        ratePlanCode,
        categoryId,
        categoryCode,
        nights: stayNights.length,
        nightlyBreakdown,
        totalBaseRoomTry: centsToFixed(totalCents),
        averageNightlyTry: avgNightlyTry,
      };
    });
  }
}
