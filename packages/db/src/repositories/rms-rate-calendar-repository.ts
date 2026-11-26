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

import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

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

function toCents(numStr: string | number): number {
  const n = typeof numStr === 'number' ? numStr : Number(numStr);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function centsToFixed(cents: number): string {
  return (cents / 100).toFixed(2);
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
  ): Promise<{ readonly updatedCount: number; readonly startDate: string; readonly endDate: string }> {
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
      return {
        updatedCount: dates.length,
        startDate: dates[0]!,
        endDate: dates[dates.length - 1]!,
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
      let totalCents = 0;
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
        let nightCents: number;
        if (adultsCount === 1) {
          nightCents = toCents(row.single_rate);
        } else if (adultsCount === 2) {
          nightCents = toCents(row.double_rate);
        } else {
          nightCents = toCents(row.double_rate) + (adultsCount - 2) * toCents(row.extra_adult_rate);
        }
        totalCents += nightCents;
        nightlyBreakdown.push({ stayDate: d, rateTry: centsToFixed(nightCents) });
      }

      return {
        ok: true,
        ratePlanId,
        ratePlanCode,
        categoryId,
        categoryCode,
        nights: stayNights.length,
        nightlyBreakdown,
        totalBaseRoomTry: centsToFixed(totalCents),
        averageNightlyTry: centsToFixed(Math.round(totalCents / stayNights.length)),
      };
    });
  }
}
