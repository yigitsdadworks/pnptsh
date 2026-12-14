/**
 * @panoptesh/db — Canonical RMS On-the-Books Pace, Pickup, Forecast & BAR Threshold Repository
 *
 * Wave-7 Sprint 09:
 * - Captures daily live OTB pace snapshots (D..D+89) by channel segment + 'ALL'
 * - Reconstructs historical pace snapshots for ElektraWeb cutover Day-1 history
 * - Computes additive pickup forecasts using 8-week same-weekday median pickup
 * - Manages per-(category, rate_plan) occupancy-band BAR threshold rules
 * - Produces and applies server-recomputed BAR rate recommendations preserving grid restrictions
 */

import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import {
  RmsRateCalendarRepository,
  type BulkUpsertDailyRatesInput,
} from './rms-rate-calendar-repository.js';

export type RmsForecastMethod =
  | 'NONE'
  | 'OTB_ONLY_INSUFFICIENT_HISTORY'
  | 'SEGMENT_OTB_ONLY'
  | 'ADDITIVE_PICKUP_MEDIAN_DOW8W';

export type RmsCaptureSource = 'LIVE' | 'RECONSTRUCTED';

export class RmsPaceForecastError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(code: string, message: string, statusCode: number) {
    super(`${code}: ${message}`);
    this.name = 'RmsPaceForecastError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface RmsPaceReportRow {
  readonly stayDate: string;
  readonly capacityRooms: number;
  readonly otbRooms: number;
  readonly otbRevenueTry: string;
  readonly unpricedRoomNights: number;
  readonly pickup1d: number | null;
  readonly pickup7d: number | null;
  readonly pickup30d: number | null;
  readonly stlyOtbRooms: number | null;
  readonly forecastRooms: number;
  readonly forecastMethod: RmsForecastMethod;
  readonly forecastSampleCount: number;
  readonly forecastOccupancyPct: string | null;
}

export interface RmsPaceReport {
  readonly snapshotDate: string | null;
  readonly rows: readonly RmsPaceReportRow[];
}

export interface RmsPaceSegmentRow {
  readonly snapshotDate: string;
  readonly stayDate: string;
  readonly segmentCode: string;
  readonly otbRooms: number;
  readonly otbRevenueTry: string;
  readonly unpricedRoomNights: number;
  readonly capacityRooms: number;
  readonly forecastRooms: number;
  readonly forecastMethod: RmsForecastMethod;
  readonly forecastSampleCount: number;
  readonly captureSource: RmsCaptureSource;
}

export interface RmsBarThresholdRuleRow {
  readonly ruleId: string;
  readonly tenantId: string;
  readonly categoryId: string;
  readonly categoryCode: string;
  readonly categoryNameTr: string;
  readonly ratePlanId: string;
  readonly ratePlanCode: string;
  readonly ratePlanNameTr: string;
  readonly occupancyFromPct: string;
  readonly occupancyToPct: string;
  readonly singleRate: string;
  readonly doubleRate: string;
  readonly isActive: boolean;
  readonly createdByUserId: string | null;
  readonly createdAt: string;
  readonly deactivatedAt: string | null;
}

export interface CreateBarRuleInput {
  readonly categoryId: string;
  readonly ratePlanId: string;
  readonly occupancyFromPct: number;
  readonly occupancyToPct: number;
  readonly singleRate: number;
  readonly doubleRate: number;
  readonly createdByUserId?: string | null;
}

export interface RmsBarRecommendationRow {
  readonly stayDate: string;
  readonly categoryId: string;
  readonly categoryCode: string;
  readonly ratePlanId: string;
  readonly ratePlanCode: string;
  readonly forecastOccupancyPct: string;
  readonly ruleId: string;
  readonly currentSingleRate: string | null;
  readonly currentDoubleRate: string | null;
  readonly recommendedSingleRate: string;
  readonly recommendedDoubleRate: string;
  readonly changed: boolean;
}

export interface ApplyBarRecommendationItem {
  readonly stayDate: string;
  readonly categoryId: string;
  readonly ratePlanId: string;
}

export interface ApplyBarRecommendationsResult {
  readonly appliedCount: number;
  readonly appliedStayDates: readonly string[];
  readonly skipped: readonly {
    readonly stayDate: string;
    readonly categoryId: string;
    readonly ratePlanId: string;
    readonly reason: 'NO_RULE_MATCH' | 'NO_FORECAST';
  }[];
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const ACTIVE_RESERVATION_STATUSES_SQL =
  `('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'RESERVED', 'GUARANTEED', 'OPTION')`;

const HISTORICAL_LIVE_OR_COMPLETED_STATUSES_SQL =
  `('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'RESERVED', 'GUARANTEED', 'OPTION', 'CHECKED_OUT', 'NO_SHOW')`;

const SEGMENT_CODE_EXPR_SQL =
  `LEFT(COALESCE(NULLIF(TRIM(r.channel_source_code), ''), 'UNSPECIFIED'), 24)`;

function normalizeTenantUuid(tenantId: string): string {
  if (UUID_REGEX.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

function parseIsoDateUtcMs(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map((n) => Number(n));
  return Date.UTC(y!, m! - 1, d!);
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const ms = parseIsoDateUtcMs(isoDate) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

function diffDaysIso(fromIso: string, toIso: string): number {
  return Math.round((parseIsoDateUtcMs(toIso) - parseIsoDateUtcMs(fromIso)) / 86_400_000);
}

function isValidIsoDate(val: string): boolean {
  if (!ISO_DATE_REGEX.test(val)) return false;
  const ms = parseIsoDateUtcMs(val);
  if (!Number.isFinite(ms)) return false;
  return new Date(ms).toISOString().slice(0, 10) === val;
}

function formatFixed2(raw: string | number): string {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

function pctStringToBasisPoints(pctStr: string): number {
  const cleaned = pctStr.trim();
  const [wholePart = '0', fracPart = ''] = cleaned.split('.');
  const frac2 = (fracPart + '00').slice(0, 2);
  const sign = cleaned.startsWith('-') ? -1 : 1;
  const wholeAbs = Math.abs(Number.parseInt(wholePart, 10) || 0);
  const fracAbs = Number.parseInt(frac2, 10) || 0;
  return sign * (wholeAbs * 100 + fracAbs);
}

function computeOccupancyPctFixed2(forecastRooms: number, capacityRooms: number): string | null {
  if (capacityRooms <= 0) return null;
  const capped = Math.max(0, Math.min(forecastRooms, capacityRooms));
  // Pure integer basis-point rounding (half away from zero): capped / capacity * 100.00
  const capBig = BigInt(capacityRooms);
  const bp = (BigInt(capped) * 10000n * 2n + capBig) / (2n * capBig);
  const whole = bp / 100n;
  const frac = bp % 100n;
  return `${whole.toString()}.${frac.toString().padStart(2, '0')}`;
}

/**
 * Private SQL fragment builder for hotel-wide sellable capacity on a given stay date.
 * Mirrors ota-channel-manager-repository.ts:384-421 verbatim with the per-category filter removed.
 */
function buildHotelCapacitySqlFragment(tenantExpr: string, stayDateExpr: string): string {
  return `GREATEST(
    0,
    COALESCE((
      SELECT COUNT(*)::int
      FROM public.physical_unit pu
      WHERE pu.tenant_id = ${tenantExpr}
    ), 0)
    - COALESCE((
      SELECT COUNT(DISTINCT pu_ooo.unit_id)::int
      FROM public.physical_unit pu_ooo
      WHERE pu_ooo.tenant_id = ${tenantExpr}
        AND (
          EXISTS (
            SELECT 1 FROM public.cmms_engineering_work_order w
            WHERE w.tenant_id = pu_ooo.tenant_id
              AND w.unit_id = pu_ooo.unit_id
              AND w.hold_classification = 'OOO'
              AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
              AND (
                (w.ooo_start_date IS NULL AND pu_ooo.hk_condition_status = 'OUT_OF_ORDER')
                OR (w.ooo_start_date IS NOT NULL
                    AND ${stayDateExpr} >= w.ooo_start_date
                    AND ${stayDateExpr} < COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date))
              )
          )
          OR (
            (pu_ooo.hk_condition_status = 'OUT_OF_ORDER' OR pu_ooo.fo_occupancy_status IN ('OUT_OF_ORDER', 'OOO'))
            AND NOT EXISTS (
              SELECT 1 FROM public.cmms_engineering_work_order w2
              WHERE w2.tenant_id = pu_ooo.tenant_id
                AND w2.unit_id = pu_ooo.unit_id
                AND w2.hold_classification = 'OOO'
                AND w2.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                AND w2.ooo_start_date IS NOT NULL
            )
          )
        )
    ), 0)
  )`;
}

async function getTenantBusinessDateTx(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const res = await client.query<{ bd: string }>(
    `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
       FROM public.resort_tenant_campus
      WHERE tenant_id = $1::uuid`,
    [tenantUuid],
  );
  const bd = res.rows[0]?.bd;
  if (!bd) {
    throw new RmsPaceForecastError(
      'TENANT_NOT_PROVISIONED',
      `Tenant ${tenantUuid} has no resort_tenant_campus business date row.`,
      409,
    );
  }
  return bd;
}

/**
 * Pure additive pickup forecast function (8-week same-weekday median pickup).
 * - Fewer than 4 samples -> OTB_ONLY_INSUFFICIENT_HISTORY
 * - Otherwise median of samples (for even count, mean of two middle values rounded half away from zero)
 * - Unconstrained: GREATEST(0, otbRooms + median), never capped by capacity.
 */
export function computeAdditivePickupForecast(
  otbRooms: number,
  samples: readonly number[],
): { readonly forecastRooms: number; readonly method: RmsForecastMethod; readonly sampleCount: number } {
  const sampleCount = samples.length;
  if (sampleCount < 4) {
    return {
      forecastRooms: otbRooms,
      method: 'OTB_ONLY_INSUFFICIENT_HISTORY',
      sampleCount,
    };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  let median: number;
  if (sorted.length % 2 === 1) {
    median = sorted[(sorted.length - 1) / 2]!;
  } else {
    const mid = sorted.length / 2;
    const sum = sorted[mid - 1]! + sorted[mid]!;
    // Round half away from zero using exact integer math
    median = sum >= 0 ? Math.floor((sum + 1) / 2) : -Math.floor((-sum + 1) / 2);
  }
  return {
    forecastRooms: Math.max(0, otbRooms + median),
    method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
    sampleCount,
  };
}

export class RmsPaceForecastRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  /**
   * Method 1: Capture live OTB pace snapshot for D..D+89 (where D is tenant business date)
   * and immediately compute additive pickup forecasts in the same transaction.
   */
  public async captureLivePaceSnapshot(
    tenantId: string,
  ): Promise<{ readonly snapshotDate: string; readonly rowsWritten: number }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const capacitySql = buildHotelCapacitySqlFragment('$1::uuid', 'd.stay_date');

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const snapshotDate = await getTenantBusinessDateTx(client, tenantUuid);

      const insertRes = await client.query(
        `WITH horizon AS (
           SELECT gs::date AS stay_date
             FROM generate_series($2::date, ($2::date + INTERVAL '89 days')::date, INTERVAL '1 day') AS gs
         ),
         daily_capacity AS (
           SELECT d.stay_date,
                  ${capacitySql}::int AS capacity_rooms
             FROM horizon d
         ),
         active_room_nights AS (
           SELECT d.stay_date,
                  ${SEGMENT_CODE_EXPR_SQL} AS segment_code,
                  g.double_rate
             FROM horizon d
             INNER JOIN public.reservation_master r
                ON r.tenant_id = $1::uuid
               AND r.is_day_use_gunubirlik = FALSE
               AND r.reservation_status IN ${ACTIVE_RESERVATION_STATUSES_SQL}
               AND r.arrival_date <= d.stay_date
               AND r.departure_date > d.stay_date
             LEFT JOIN public.rms_daily_rate_restriction_grid g
                ON g.tenant_id = r.tenant_id
               AND g.rate_plan_id = r.rate_plan_id
               AND g.category_id = r.booked_category_id
               AND g.stay_date = d.stay_date
         ),
         segment_rows AS (
           SELECT $1::uuid AS tenant_id,
                  $2::date AS snapshot_date,
                  arn.stay_date AS target_stay_date,
                  arn.segment_code,
                  COUNT(*)::int AS otb_rooms,
                  COALESCE(SUM(COALESCE(arn.double_rate, 0)), 0)::numeric(18,2) AS otb_room_revenue_try,
                  COUNT(*) FILTER (WHERE arn.double_rate IS NULL)::int AS otb_unpriced_room_nights,
                  dc.capacity_rooms,
                  COUNT(*)::int AS forecast_final_rooms,
                  0::int AS forecast_sample_count,
                  'NONE'::varchar(40) AS forecast_method,
                  'LIVE'::varchar(16) AS capture_source
             FROM active_room_nights arn
             INNER JOIN daily_capacity dc ON dc.stay_date = arn.stay_date
            GROUP BY arn.stay_date, arn.segment_code, dc.capacity_rooms
           HAVING COUNT(*) >= 1
         ),
         all_rows AS (
           SELECT $1::uuid AS tenant_id,
                  $2::date AS snapshot_date,
                  dc.stay_date AS target_stay_date,
                  'ALL'::varchar(24) AS segment_code,
                  COUNT(arn.segment_code)::int AS otb_rooms,
                  COALESCE(SUM(COALESCE(arn.double_rate, 0)), 0)::numeric(18,2) AS otb_room_revenue_try,
                  COUNT(arn.segment_code) FILTER (WHERE arn.double_rate IS NULL)::int AS otb_unpriced_room_nights,
                  dc.capacity_rooms,
                  COUNT(arn.segment_code)::int AS forecast_final_rooms,
                  0::int AS forecast_sample_count,
                  'NONE'::varchar(40) AS forecast_method,
                  'LIVE'::varchar(16) AS capture_source
             FROM daily_capacity dc
             LEFT JOIN active_room_nights arn ON arn.stay_date = dc.stay_date
            GROUP BY dc.stay_date, dc.capacity_rooms
         )
         INSERT INTO public.rms_pace_forecast_snapshot (
           tenant_id,
           snapshot_date,
           target_stay_date,
           segment_code,
           otb_rooms,
           otb_room_revenue_try,
           otb_unpriced_room_nights,
           capacity_rooms,
           forecast_final_rooms,
           forecast_sample_count,
           forecast_method,
           capture_source,
           captured_at
         )
         SELECT tenant_id,
                snapshot_date,
                target_stay_date,
                segment_code,
                otb_rooms,
                otb_room_revenue_try,
                otb_unpriced_room_nights,
                capacity_rooms,
                forecast_final_rooms,
                forecast_sample_count,
                forecast_method,
                capture_source,
                NOW()
           FROM (
             SELECT * FROM all_rows
             UNION ALL
             SELECT * FROM segment_rows
           ) combined
         ON CONFLICT (tenant_id, snapshot_date, target_stay_date, segment_code)
         DO UPDATE SET
           otb_rooms = EXCLUDED.otb_rooms,
           otb_room_revenue_try = EXCLUDED.otb_room_revenue_try,
           otb_unpriced_room_nights = EXCLUDED.otb_unpriced_room_nights,
           capacity_rooms = EXCLUDED.capacity_rooms,
           forecast_final_rooms = EXCLUDED.forecast_final_rooms,
           forecast_sample_count = EXCLUDED.forecast_sample_count,
           forecast_method = EXCLUDED.forecast_method,
           captured_at = NOW()
         WHERE public.rms_pace_forecast_snapshot.capture_source = 'LIVE'`,
        [tenantUuid, snapshotDate],
      );

      await this.computeForecastForSnapshotTx(client, tenantUuid, snapshotDate);

      return {
        snapshotDate,
        rowsWritten: insertRes.rowCount ?? 0,
      };
    });
  }

  /**
   * Method 2: Reconstruct historical pace snapshots for [fromSnapshotDate, toSnapshotDate]
   * (chunked by 31 snapshot dates per transaction).
   */
  public async reconstructHistoricalPace(
    tenantId: string,
    input: { readonly fromSnapshotDate: string; readonly toSnapshotDate: string },
  ): Promise<{
    readonly rowsWritten: number;
    readonly skippedExisting: number;
    readonly limitation: string;
  }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const fromDate = (input.fromSnapshotDate ?? '').trim();
    const toDate = (input.toSnapshotDate ?? '').trim();

    if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate) || fromDate > toDate) {
      throw new RmsPaceForecastError(
        'RMS_RECONSTRUCT_RANGE_INVALID',
        'fromSnapshotDate and toSnapshotDate must be valid YYYY-MM-DD dates with from <= to.',
        422,
      );
    }

    const businessDate = await this.driver.withTenantTransaction(tenantUuid, async (client) =>
      getTenantBusinessDateTx(client, tenantUuid),
    );

    if (toDate >= businessDate) {
      throw new RmsPaceForecastError(
        'RMS_RECONSTRUCT_RANGE_INVALID',
        `toSnapshotDate (${toDate}) must be strictly before tenant business date (${businessDate}).`,
        422,
      );
    }

    const totalDays = diffDaysIso(fromDate, toDate) + 1;
    if (totalDays > 400) {
      throw new RmsPaceForecastError(
        'RMS_RECONSTRUCT_RANGE_TOO_LARGE',
        `Reconstruction range of ${totalDays} days exceeds maximum of 400 days.`,
        422,
      );
    }

    const allSnapshotDates: string[] = [];
    for (let i = 0; i < totalDays; i += 1) {
      allSnapshotDates.push(addDaysIso(fromDate, i));
    }

    const capacitySql = buildHotelCapacitySqlFragment('$1::uuid', 'd.stay_date');
    let rowsWritten = 0;
    let skippedExisting = 0;

    // Chunk by 31 snapshot dates per transaction
    for (let offset = 0; offset < allSnapshotDates.length; offset += 31) {
      const chunk = allSnapshotDates.slice(offset, offset + 31);
      await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        for (const snapDate of chunk) {
          const res = await client.query<{ total_candidates: number; inserted_count: number }>(
            `WITH horizon AS (
               SELECT gs::date AS stay_date
                 FROM generate_series($2::date, ($2::date + INTERVAL '89 days')::date, INTERVAL '1 day') AS gs
             ),
             daily_capacity AS (
               SELECT d.stay_date,
                      ${capacitySql}::int AS capacity_rooms
                 FROM horizon d
             ),
             hist_room_nights AS (
               SELECT d.stay_date,
                      ${SEGMENT_CODE_EXPR_SQL} AS segment_code,
                      g.double_rate
                 FROM horizon d
                 INNER JOIN public.reservation_master r
                    ON r.tenant_id = $1::uuid
                   AND r.is_day_use_gunubirlik = FALSE
                   AND r.arrival_date <= d.stay_date
                   AND r.departure_date > d.stay_date
                   AND r.created_at::date <= $2::date
                   AND (
                     r.reservation_status IN ${HISTORICAL_LIVE_OR_COMPLETED_STATUSES_SQL}
                     OR (
                       r.reservation_status = 'CANCELLED'
                       AND r.cancelled_at IS NOT NULL
                       AND r.cancelled_at::date > $2::date
                     )
                   )
                 LEFT JOIN public.rms_daily_rate_restriction_grid g
                    ON g.tenant_id = r.tenant_id
                   AND g.rate_plan_id = r.rate_plan_id
                   AND g.category_id = r.booked_category_id
                   AND g.stay_date = d.stay_date
             ),
             segment_rows AS (
               SELECT $1::uuid AS tenant_id,
                      $2::date AS snapshot_date,
                      hrn.stay_date AS target_stay_date,
                      hrn.segment_code,
                      COUNT(*)::int AS otb_rooms,
                      COALESCE(SUM(COALESCE(hrn.double_rate, 0)), 0)::numeric(18,2) AS otb_room_revenue_try,
                      COUNT(*) FILTER (WHERE hrn.double_rate IS NULL)::int AS otb_unpriced_room_nights,
                      dc.capacity_rooms,
                      COUNT(*)::int AS forecast_final_rooms,
                      0::int AS forecast_sample_count,
                      'SEGMENT_OTB_ONLY'::varchar(40) AS forecast_method,
                      'RECONSTRUCTED'::varchar(16) AS capture_source
                 FROM hist_room_nights hrn
                 INNER JOIN daily_capacity dc ON dc.stay_date = hrn.stay_date
                GROUP BY hrn.stay_date, hrn.segment_code, dc.capacity_rooms
               HAVING COUNT(*) >= 1
             ),
             all_rows AS (
               SELECT $1::uuid AS tenant_id,
                      $2::date AS snapshot_date,
                      dc.stay_date AS target_stay_date,
                      'ALL'::varchar(24) AS segment_code,
                      COUNT(hrn.segment_code)::int AS otb_rooms,
                      COALESCE(SUM(COALESCE(hrn.double_rate, 0)), 0)::numeric(18,2) AS otb_room_revenue_try,
                      COUNT(hrn.segment_code) FILTER (WHERE hrn.double_rate IS NULL)::int AS otb_unpriced_room_nights,
                      dc.capacity_rooms,
                      COUNT(hrn.segment_code)::int AS forecast_final_rooms,
                      0::int AS forecast_sample_count,
                      'NONE'::varchar(40) AS forecast_method,
                      'RECONSTRUCTED'::varchar(16) AS capture_source
                 FROM daily_capacity dc
                 LEFT JOIN hist_room_nights hrn ON hrn.stay_date = dc.stay_date
                GROUP BY dc.stay_date, dc.capacity_rooms
             ),
             combined AS (
               SELECT * FROM all_rows
               UNION ALL
               SELECT * FROM segment_rows
             ),
             ins AS (
               INSERT INTO public.rms_pace_forecast_snapshot (
                 tenant_id,
                 snapshot_date,
                 target_stay_date,
                 segment_code,
                 otb_rooms,
                 otb_room_revenue_try,
                 otb_unpriced_room_nights,
                 capacity_rooms,
                 forecast_final_rooms,
                 forecast_sample_count,
                 forecast_method,
                 capture_source,
                 captured_at
               )
               SELECT tenant_id,
                      snapshot_date,
                      target_stay_date,
                      segment_code,
                      otb_rooms,
                      otb_room_revenue_try,
                      otb_unpriced_room_nights,
                      capacity_rooms,
                      forecast_final_rooms,
                      forecast_sample_count,
                      forecast_method,
                      capture_source,
                      NOW()
                 FROM combined
               ON CONFLICT (tenant_id, snapshot_date, target_stay_date, segment_code) DO NOTHING
               RETURNING 1
             )
             SELECT (SELECT COUNT(*)::int FROM combined) AS total_candidates,
                    (SELECT COUNT(*)::int FROM ins) AS inserted_count`,
            [tenantUuid, snapDate],
          );
          const row = res.rows[0];
          const inserted = row?.inserted_count ?? 0;
          const total = row?.total_candidates ?? 0;
          rowsWritten += inserted;
          skippedExisting += Math.max(0, total - inserted);
        }
      });
    }

    return {
      rowsWritten,
      skippedExisting,
      limitation:
        'Reconstructed OTB ignores bookings whose stay dates were modified (date-shifted) after snapshot date S.',
    };
  }

  /**
   * Method 3: Compute additive pickup forecast for a snapshot date (segment 'ALL' only;
   * non-'ALL' segments receive SEGMENT_OTB_ONLY).
   */
  public async computeForecastForSnapshot(
    tenantId: string,
    snapshotDate: string,
  ): Promise<{ readonly updatedAllRows: number }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) =>
      this.computeForecastForSnapshotTx(client, tenantUuid, snapshotDate),
    );
  }

  private async computeForecastForSnapshotTx(
    client: DatabaseQueryClient,
    tenantUuid: string,
    snapshotDate: string,
  ): Promise<{ readonly updatedAllRows: number }> {
    // 1. Mark non-'ALL' segments as SEGMENT_OTB_ONLY
    await client.query(
      `UPDATE public.rms_pace_forecast_snapshot
          SET forecast_final_rooms = otb_rooms,
              forecast_method = 'SEGMENT_OTB_ONLY',
              forecast_sample_count = 0
        WHERE tenant_id = $1::uuid
          AND snapshot_date = $2::date
          AND segment_code <> 'ALL'`,
      [tenantUuid, snapshotDate],
    );

    // 2. Load 'ALL' rows for this snapshotDate
    const allRes = await client.query<{ target_stay_date: string; otb_rooms: number }>(
      `SELECT TO_CHAR(target_stay_date, 'YYYY-MM-DD') AS target_stay_date,
              otb_rooms
         FROM public.rms_pace_forecast_snapshot
        WHERE tenant_id = $1::uuid
          AND snapshot_date = $2::date
          AND segment_code = 'ALL'
        ORDER BY target_stay_date ASC`,
      [tenantUuid, snapshotDate],
    );

    if (allRes.rows.length === 0) {
      return { updatedAllRows: 0 };
    }

    // 3. Collect all candidate historical target dates T_k = T - 7k (k=1..8) with T_k < S
    const candidateTargetDatesSet = new Set<string>();
    const targetCandidates = allRes.rows.map((row) => {
      const lead = diffDaysIso(snapshotDate, row.target_stay_date);
      const historyTargets: { readonly tk: string; readonly snapAtLead: string }[] = [];
      for (let k = 1; k <= 8; k += 1) {
        const tk = addDaysIso(row.target_stay_date, -7 * k);
        if (tk < snapshotDate) {
          candidateTargetDatesSet.add(tk);
          historyTargets.push({ tk, snapAtLead: addDaysIso(tk, -lead) });
        }
      }
      return { targetStayDate: row.target_stay_date, otbRooms: row.otb_rooms, historyTargets };
    });

    // 4. Load all needed historical 'ALL' rows in ONE query
    const historyMap = new Map<string, number>();
    const candidateDates = Array.from(candidateTargetDatesSet);
    if (candidateDates.length > 0) {
      const histRes = await client.query<{
        snapshot_date: string;
        target_stay_date: string;
        otb_rooms: number;
      }>(
        `SELECT TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
                TO_CHAR(target_stay_date, 'YYYY-MM-DD') AS target_stay_date,
                otb_rooms
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND segment_code = 'ALL'
            AND target_stay_date = ANY($2::date[])`,
        [tenantUuid, candidateDates],
      );
      for (const h of histRes.rows) {
        historyMap.set(`${h.target_stay_date}|${h.snapshot_date}`, h.otb_rooms);
      }
    }

    // 5. Compute median pickup in TypeScript and batch update
    const targetDates: string[] = [];
    const forecastRoomsArr: number[] = [];
    const methodsArr: string[] = [];
    const sampleCountsArr: number[] = [];

    for (const item of targetCandidates) {
      const samples: number[] = [];
      for (const cand of item.historyTargets) {
        const otbAtLead = historyMap.get(`${cand.tk}|${cand.snapAtLead}`);
        const otbFinal = historyMap.get(`${cand.tk}|${cand.tk}`);
        if (otbAtLead !== undefined && otbFinal !== undefined) {
          samples.push(otbFinal - otbAtLead);
        }
      }
      const computed = computeAdditivePickupForecast(item.otbRooms, samples);
      targetDates.push(item.targetStayDate);
      forecastRoomsArr.push(computed.forecastRooms);
      methodsArr.push(computed.method);
      sampleCountsArr.push(computed.sampleCount);
    }

    const updRes = await client.query(
      `UPDATE public.rms_pace_forecast_snapshot AS s
          SET forecast_final_rooms = u.forecast_rooms,
              forecast_method = u.forecast_method,
              forecast_sample_count = u.sample_count
         FROM UNNEST($3::date[], $4::int[], $5::varchar[], $6::int[])
              AS u(target_stay_date, forecast_rooms, forecast_method, sample_count)
        WHERE s.tenant_id = $1::uuid
          AND s.snapshot_date = $2::date
          AND s.segment_code = 'ALL'
          AND s.target_stay_date = u.target_stay_date`,
      [tenantUuid, snapshotDate, targetDates, forecastRoomsArr, methodsArr, sampleCountsArr],
    );

    return { updatedAllRows: updRes.rowCount ?? 0 };
  }

  /**
   * Method 4: Pace report for the latest snapshot (segment 'ALL' only).
   */
  public async getPaceReport(
    tenantId: string,
    options?: { readonly horizonDays?: number },
  ): Promise<RmsPaceReport> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const rawHorizon = Number(options?.horizonDays ?? 30);
    const horizonDays = Math.min(90, Math.max(1, Number.isFinite(rawHorizon) ? Math.trunc(rawHorizon) : 30));

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const latestRes = await client.query<{ latest_date: string | null }>(
        `SELECT TO_CHAR(MAX(snapshot_date), 'YYYY-MM-DD') AS latest_date
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND segment_code = 'ALL'`,
        [tenantUuid],
      );
      const snapshotDate = latestRes.rows[0]?.latest_date ?? null;
      if (!snapshotDate) {
        return { snapshotDate: null, rows: [] };
      }

      const endStayDate = addDaysIso(snapshotDate, horizonDays - 1);
      const rowsRes = await client.query<{
        stay_date: string;
        capacity_rooms: number;
        otb_rooms: number;
        otb_room_revenue_try: string;
        otb_unpriced_room_nights: number;
        pickup_1d: number | null;
        pickup_7d: number | null;
        pickup_30d: number | null;
        stly_otb_rooms: number | null;
        forecast_final_rooms: number;
        forecast_method: RmsForecastMethod;
        forecast_sample_count: number;
      }>(
        `SELECT TO_CHAR(cur.target_stay_date, 'YYYY-MM-DD') AS stay_date,
                cur.capacity_rooms,
                cur.otb_rooms,
                cur.otb_room_revenue_try::text AS otb_room_revenue_try,
                cur.otb_unpriced_room_nights,
                CASE WHEN p1.otb_rooms IS NOT NULL THEN (cur.otb_rooms - p1.otb_rooms)::int ELSE NULL END AS pickup_1d,
                CASE WHEN p7.otb_rooms IS NOT NULL THEN (cur.otb_rooms - p7.otb_rooms)::int ELSE NULL END AS pickup_7d,
                CASE WHEN p30.otb_rooms IS NOT NULL THEN (cur.otb_rooms - p30.otb_rooms)::int ELSE NULL END AS pickup_30d,
                stly.otb_rooms AS stly_otb_rooms,
                cur.forecast_final_rooms,
                cur.forecast_method,
                cur.forecast_sample_count
           FROM public.rms_pace_forecast_snapshot cur
           LEFT JOIN public.rms_pace_forecast_snapshot p1
             ON p1.tenant_id = cur.tenant_id
            AND p1.segment_code = 'ALL'
            AND p1.target_stay_date = cur.target_stay_date
            AND p1.snapshot_date = (cur.snapshot_date - INTERVAL '1 day')::date
           LEFT JOIN public.rms_pace_forecast_snapshot p7
             ON p7.tenant_id = cur.tenant_id
            AND p7.segment_code = 'ALL'
            AND p7.target_stay_date = cur.target_stay_date
            AND p7.snapshot_date = (cur.snapshot_date - INTERVAL '7 days')::date
           LEFT JOIN public.rms_pace_forecast_snapshot p30
             ON p30.tenant_id = cur.tenant_id
            AND p30.segment_code = 'ALL'
            AND p30.target_stay_date = cur.target_stay_date
            AND p30.snapshot_date = (cur.snapshot_date - INTERVAL '30 days')::date
           LEFT JOIN public.rms_pace_forecast_snapshot stly
             ON stly.tenant_id = cur.tenant_id
            AND stly.segment_code = 'ALL'
            AND stly.target_stay_date = (cur.target_stay_date - INTERVAL '364 days')::date
            AND stly.snapshot_date = (cur.snapshot_date - INTERVAL '364 days')::date
          WHERE cur.tenant_id = $1::uuid
            AND cur.snapshot_date = $2::date
            AND cur.segment_code = 'ALL'
            AND cur.target_stay_date >= $2::date
            AND cur.target_stay_date <= $3::date
          ORDER BY cur.target_stay_date ASC`,
        [tenantUuid, snapshotDate, endStayDate],
      );

      const rows: RmsPaceReportRow[] = rowsRes.rows.map((r) => ({
        stayDate: r.stay_date,
        capacityRooms: r.capacity_rooms,
        otbRooms: r.otb_rooms,
        otbRevenueTry: formatFixed2(r.otb_room_revenue_try),
        unpricedRoomNights: r.otb_unpriced_room_nights,
        pickup1d: r.pickup_1d,
        pickup7d: r.pickup_7d,
        pickup30d: r.pickup_30d,
        stlyOtbRooms: r.stly_otb_rooms,
        forecastRooms: r.forecast_final_rooms,
        forecastMethod: r.forecast_method,
        forecastSampleCount: r.forecast_sample_count,
        forecastOccupancyPct: computeOccupancyPctFixed2(r.forecast_final_rooms, r.capacity_rooms),
      }));

      return { snapshotDate, rows };
    });
  }

  /**
   * Method 5: List segment rows of the latest snapshot for one stay date.
   */
  public async listPaceBySegment(
    tenantId: string,
    stayDate: string,
  ): Promise<{ readonly snapshotDate: string | null; readonly stayDate: string; readonly rows: readonly RmsPaceSegmentRow[] }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const cleanStayDate = stayDate.trim();
    if (!isValidIsoDate(cleanStayDate)) {
      throw new RmsPaceForecastError(
        'RMS_STAY_DATE_REQUIRED',
        'stayDate must be a valid YYYY-MM-DD date.',
        422,
      );
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const latestRes = await client.query<{ latest_date: string | null }>(
        `SELECT TO_CHAR(MAX(snapshot_date), 'YYYY-MM-DD') AS latest_date
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND segment_code = 'ALL'`,
        [tenantUuid],
      );
      const snapshotDate = latestRes.rows[0]?.latest_date ?? null;
      if (!snapshotDate) {
        return { snapshotDate: null, stayDate: cleanStayDate, rows: [] };
      }

      const segRes = await client.query<{
        snapshot_date: string;
        target_stay_date: string;
        segment_code: string;
        otb_rooms: number;
        otb_room_revenue_try: string;
        otb_unpriced_room_nights: number;
        capacity_rooms: number;
        forecast_final_rooms: number;
        forecast_method: RmsForecastMethod;
        forecast_sample_count: number;
        capture_source: RmsCaptureSource;
      }>(
        `SELECT TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date,
                TO_CHAR(target_stay_date, 'YYYY-MM-DD') AS target_stay_date,
                segment_code,
                otb_rooms,
                otb_room_revenue_try::text AS otb_room_revenue_try,
                otb_unpriced_room_nights,
                capacity_rooms,
                forecast_final_rooms,
                forecast_method,
                forecast_sample_count,
                capture_source
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND target_stay_date = $3::date
          ORDER BY CASE WHEN segment_code = 'ALL' THEN 0 ELSE 1 END, segment_code ASC`,
        [tenantUuid, snapshotDate, cleanStayDate],
      );

      return {
        snapshotDate,
        stayDate: cleanStayDate,
        rows: segRes.rows.map((r) => ({
          snapshotDate: r.snapshot_date,
          stayDate: r.target_stay_date,
          segmentCode: r.segment_code,
          otbRooms: r.otb_rooms,
          otbRevenueTry: formatFixed2(r.otb_room_revenue_try),
          unpricedRoomNights: r.otb_unpriced_room_nights,
          capacityRooms: r.capacity_rooms,
          forecastRooms: r.forecast_final_rooms,
          forecastMethod: r.forecast_method,
          forecastSampleCount: r.forecast_sample_count,
          captureSource: r.capture_source,
        })),
      };
    });
  }

  // =========================================================================
  // W7-09.3: BAR Threshold Rules & Recommendations
  // =========================================================================

  public async listBarRules(tenantId: string): Promise<readonly RmsBarThresholdRuleRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        rule_id: string;
        tenant_id: string;
        category_id: string;
        category_code: string;
        category_name_tr: string;
        rate_plan_id: string;
        rate_plan_code: string;
        rate_plan_name_tr: string;
        occupancy_from_pct: string;
        occupancy_to_pct: string;
        single_rate: string;
        double_rate: string;
        is_active: boolean;
        created_by_user_id: string | null;
        created_at: string;
        deactivated_at: string | null;
      }>(
        `SELECT r.rule_id::text,
                r.tenant_id::text,
                r.category_id::text,
                c.category_code,
                c.category_name_tr,
                r.rate_plan_id::text,
                rp.rate_plan_code,
                rp.rate_plan_name_tr,
                r.occupancy_from_pct::text,
                r.occupancy_to_pct::text,
                r.single_rate::text,
                r.double_rate::text,
                r.is_active,
                r.created_by_user_id::text,
                r.created_at::text,
                r.deactivated_at::text
           FROM public.rms_bar_threshold_rule r
           INNER JOIN public.unit_category c
              ON c.category_id = r.category_id AND c.tenant_id = r.tenant_id
           INNER JOIN public.rms_rate_plan rp
              ON rp.rate_plan_id = r.rate_plan_id AND rp.tenant_id = r.tenant_id
          WHERE r.tenant_id = $1::uuid
            AND r.is_active = TRUE
          ORDER BY c.category_code ASC, rp.rate_plan_code ASC, r.occupancy_from_pct ASC`,
        [tenantUuid],
      );

      return res.rows.map((row) => ({
        ruleId: row.rule_id,
        tenantId: row.tenant_id,
        categoryId: row.category_id,
        categoryCode: row.category_code,
        categoryNameTr: row.category_name_tr,
        ratePlanId: row.rate_plan_id,
        ratePlanCode: row.rate_plan_code,
        ratePlanNameTr: row.rate_plan_name_tr,
        occupancyFromPct: formatFixed2(row.occupancy_from_pct),
        occupancyToPct: formatFixed2(row.occupancy_to_pct),
        singleRate: formatFixed2(row.single_rate),
        doubleRate: formatFixed2(row.double_rate),
        isActive: row.is_active,
        createdByUserId: row.created_by_user_id,
        createdAt: row.created_at,
        deactivatedAt: row.deactivated_at,
      }));
    });
  }

  public async createBarRule(
    tenantId: string,
    input: CreateBarRuleInput,
  ): Promise<RmsBarThresholdRuleRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const categoryId = (input.categoryId ?? '').trim();
    const ratePlanId = (input.ratePlanId ?? '').trim();
    const fromPct = Number(input.occupancyFromPct);
    const toPct = Number(input.occupancyToPct);
    const singleRate = Number(input.singleRate);
    const doubleRate = Number(input.doubleRate);

    if (
      !UUID_REGEX.test(categoryId) ||
      !UUID_REGEX.test(ratePlanId) ||
      !Number.isFinite(fromPct) ||
      !Number.isFinite(toPct) ||
      fromPct < 0 ||
      toPct > 100 ||
      fromPct >= toPct ||
      !Number.isFinite(singleRate) ||
      !Number.isFinite(doubleRate) ||
      singleRate <= 0 ||
      doubleRate <= 0
    ) {
      throw new RmsPaceForecastError(
        'RMS_BAR_RULE_INVALID',
        'BAR rule requires valid categoryId, ratePlanId, 0 <= from < to <= 100, and positive single/double rates.',
        422,
      );
    }

    const fromStr = formatFixed2(fromPct);
    const toStr = formatFixed2(toPct);
    const singleStr = formatFixed2(singleRate);
    const doubleStr = formatFixed2(doubleRate);
    const newFromBp = pctStringToBasisPoints(fromStr);
    const newToBp = pctStringToBasisPoints(toStr);
    const createdBy =
      input.createdByUserId && UUID_REGEX.test(input.createdByUserId.trim())
        ? input.createdByUserId.trim()
        : null;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      // Lock existing active rules for this (category, rate_plan) to prevent concurrent overlap
      const existingRes = await client.query<{
        rule_id: string;
        occupancy_from_pct: string;
        occupancy_to_pct: string;
      }>(
        `SELECT rule_id::text, occupancy_from_pct::text, occupancy_to_pct::text
           FROM public.rms_bar_threshold_rule
          WHERE tenant_id = $1::uuid
            AND category_id = $2::uuid
            AND rate_plan_id = $3::uuid
            AND is_active = TRUE
          FOR UPDATE`,
        [tenantUuid, categoryId, ratePlanId],
      );

      for (const ex of existingRes.rows) {
        const exFromBp = pctStringToBasisPoints(ex.occupancy_from_pct);
        const exToBp = pctStringToBasisPoints(ex.occupancy_to_pct);
        if (newFromBp < exToBp && exFromBp < newToBp) {
          throw new RmsPaceForecastError(
            'RMS_BAR_RULE_OVERLAP',
            `Occupancy band [${fromStr}, ${toStr}) overlaps existing active rule ${ex.rule_id} [${ex.occupancy_from_pct}, ${ex.occupancy_to_pct}).`,
            409,
          );
        }
      }

      const insRes = await client.query<{ rule_id: string }>(
        `INSERT INTO public.rms_bar_threshold_rule (
           tenant_id,
           category_id,
           rate_plan_id,
           occupancy_from_pct,
           occupancy_to_pct,
           single_rate,
           double_rate,
           is_active,
           created_by_user_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::numeric, $5::numeric, $6::numeric, $7::numeric, TRUE, $8::uuid
         )
         RETURNING rule_id::text`,
        [tenantUuid, categoryId, ratePlanId, fromStr, toStr, singleStr, doubleStr, createdBy],
      );
      const ruleId = insRes.rows[0]!.rule_id;

      const joinedRes = await client.query<{
        rule_id: string;
        tenant_id: string;
        category_id: string;
        category_code: string;
        category_name_tr: string;
        rate_plan_id: string;
        rate_plan_code: string;
        rate_plan_name_tr: string;
        occupancy_from_pct: string;
        occupancy_to_pct: string;
        single_rate: string;
        double_rate: string;
        is_active: boolean;
        created_by_user_id: string | null;
        created_at: string;
        deactivated_at: string | null;
      }>(
        `SELECT r.rule_id::text,
                r.tenant_id::text,
                r.category_id::text,
                c.category_code,
                c.category_name_tr,
                r.rate_plan_id::text,
                rp.rate_plan_code,
                rp.rate_plan_name_tr,
                r.occupancy_from_pct::text,
                r.occupancy_to_pct::text,
                r.single_rate::text,
                r.double_rate::text,
                r.is_active,
                r.created_by_user_id::text,
                r.created_at::text,
                r.deactivated_at::text
           FROM public.rms_bar_threshold_rule r
           INNER JOIN public.unit_category c
              ON c.category_id = r.category_id AND c.tenant_id = r.tenant_id
           INNER JOIN public.rms_rate_plan rp
              ON rp.rate_plan_id = r.rate_plan_id AND rp.tenant_id = r.tenant_id
          WHERE r.tenant_id = $1::uuid
            AND r.rule_id = $2::uuid`,
        [tenantUuid, ruleId],
      );
      const row = joinedRes.rows[0]!;
      return {
        ruleId: row.rule_id,
        tenantId: row.tenant_id,
        categoryId: row.category_id,
        categoryCode: row.category_code,
        categoryNameTr: row.category_name_tr,
        ratePlanId: row.rate_plan_id,
        ratePlanCode: row.rate_plan_code,
        ratePlanNameTr: row.rate_plan_name_tr,
        occupancyFromPct: formatFixed2(row.occupancy_from_pct),
        occupancyToPct: formatFixed2(row.occupancy_to_pct),
        singleRate: formatFixed2(row.single_rate),
        doubleRate: formatFixed2(row.double_rate),
        isActive: row.is_active,
        createdByUserId: row.created_by_user_id,
        createdAt: row.created_at,
        deactivatedAt: row.deactivated_at,
      };
    });
  }

  public async deactivateBarRule(
    tenantId: string,
    ruleId: string,
    _actorUserId?: string | null,
  ): Promise<{ readonly ruleId: string; readonly deactivatedAt: string }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const cleanRuleId = (ruleId ?? '').trim();
    if (!UUID_REGEX.test(cleanRuleId)) {
      throw new RmsPaceForecastError(
        'RMS_BAR_RULE_NOT_FOUND',
        `BAR threshold rule ${cleanRuleId} not found.`,
        404,
      );
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ rule_id: string; deactivated_at: string }>(
        `UPDATE public.rms_bar_threshold_rule
            SET is_active = FALSE,
                deactivated_at = NOW()
          WHERE tenant_id = $1::uuid
            AND rule_id = $2::uuid
            AND is_active = TRUE
          RETURNING rule_id::text, deactivated_at::text`,
        [tenantUuid, cleanRuleId],
      );
      const row = res.rows[0];
      if (!row) {
        throw new RmsPaceForecastError(
          'RMS_BAR_RULE_NOT_FOUND',
          `Active BAR threshold rule ${cleanRuleId} not found.`,
          404,
        );
      }
      return { ruleId: row.rule_id, deactivatedAt: row.deactivated_at };
    });
  }

  public async getBarRecommendations(
    tenantId: string,
    options?: { readonly horizonDays?: number },
  ): Promise<{ readonly snapshotDate: string | null; readonly rows: readonly RmsBarRecommendationRow[] }> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const rawHorizon = Number(options?.horizonDays ?? 30);
    const horizonDays = Math.min(90, Math.max(1, Number.isFinite(rawHorizon) ? Math.trunc(rawHorizon) : 30));

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const latestRes = await client.query<{ latest_date: string | null }>(
        `SELECT TO_CHAR(MAX(snapshot_date), 'YYYY-MM-DD') AS latest_date
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND segment_code = 'ALL'`,
        [tenantUuid],
      );
      const snapshotDate = latestRes.rows[0]?.latest_date ?? null;
      if (!snapshotDate) {
        return { snapshotDate: null, rows: [] };
      }

      const endStayDate = addDaysIso(snapshotDate, horizonDays - 1);
      const snapRes = await client.query<{
        stay_date: string;
        capacity_rooms: number;
        forecast_final_rooms: number;
      }>(
        `SELECT TO_CHAR(target_stay_date, 'YYYY-MM-DD') AS stay_date,
                capacity_rooms,
                forecast_final_rooms
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND segment_code = 'ALL'
            AND target_stay_date >= $2::date
            AND target_stay_date <= $3::date
          ORDER BY target_stay_date ASC`,
        [tenantUuid, snapshotDate, endStayDate],
      );

      if (snapRes.rows.length === 0) {
        return { snapshotDate, rows: [] };
      }

      const rulesRes = await client.query<{
        rule_id: string;
        category_id: string;
        category_code: string;
        rate_plan_id: string;
        rate_plan_code: string;
        occupancy_from_pct: string;
        occupancy_to_pct: string;
        single_rate: string;
        double_rate: string;
      }>(
        `SELECT r.rule_id::text,
                r.category_id::text,
                c.category_code,
                r.rate_plan_id::text,
                rp.rate_plan_code,
                r.occupancy_from_pct::text,
                r.occupancy_to_pct::text,
                r.single_rate::text,
                r.double_rate::text
           FROM public.rms_bar_threshold_rule r
           INNER JOIN public.unit_category c
              ON c.category_id = r.category_id AND c.tenant_id = r.tenant_id
           INNER JOIN public.rms_rate_plan rp
              ON rp.rate_plan_id = r.rate_plan_id AND rp.tenant_id = r.tenant_id
          WHERE r.tenant_id = $1::uuid
            AND r.is_active = TRUE
          ORDER BY c.category_code ASC, rp.rate_plan_code ASC, r.occupancy_from_pct ASC`,
        [tenantUuid],
      );

      if (rulesRes.rows.length === 0) {
        return { snapshotDate, rows: [] };
      }

      const stayDates = snapRes.rows.map((s) => s.stay_date);
      const gridRes = await client.query<{
        rate_plan_id: string;
        category_id: string;
        stay_date: string;
        single_rate: string;
        double_rate: string;
      }>(
        `SELECT rate_plan_id::text,
                category_id::text,
                TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
                single_rate::text,
                double_rate::text
           FROM public.rms_daily_rate_restriction_grid
          WHERE tenant_id = $1::uuid
            AND stay_date = ANY($2::date[])`,
        [tenantUuid, stayDates],
      );

      const gridMap = new Map<string, { singleRate: string; doubleRate: string }>();
      for (const g of gridRes.rows) {
        gridMap.set(`${g.rate_plan_id}|${g.category_id}|${g.stay_date}`, {
          singleRate: formatFixed2(g.single_rate),
          doubleRate: formatFixed2(g.double_rate),
        });
      }

      const recommendations: RmsBarRecommendationRow[] = [];
      for (const s of snapRes.rows) {
        const occPct = computeOccupancyPctFixed2(s.forecast_final_rooms, s.capacity_rooms);
        if (occPct === null) continue;
        const occBp = pctStringToBasisPoints(occPct);

        for (const rule of rulesRes.rows) {
          const fromBp = pctStringToBasisPoints(rule.occupancy_from_pct);
          const toBp = pctStringToBasisPoints(rule.occupancy_to_pct);
          const matches = occBp >= fromBp && (occBp < toBp || (toBp === 10000 && occBp === 10000));
          if (!matches) continue;

          const cur = gridMap.get(`${rule.rate_plan_id}|${rule.category_id}|${s.stay_date}`) ?? null;
          const recSingle = formatFixed2(rule.single_rate);
          const recDouble = formatFixed2(rule.double_rate);
          const changed =
            cur === null || cur.singleRate !== recSingle || cur.doubleRate !== recDouble;

          recommendations.push({
            stayDate: s.stay_date,
            categoryId: rule.category_id,
            categoryCode: rule.category_code,
            ratePlanId: rule.rate_plan_id,
            ratePlanCode: rule.rate_plan_code,
            forecastOccupancyPct: occPct,
            ruleId: rule.rule_id,
            currentSingleRate: cur ? cur.singleRate : null,
            currentDoubleRate: cur ? cur.doubleRate : null,
            recommendedSingleRate: recSingle,
            recommendedDoubleRate: recDouble,
            changed,
          });
        }
      }

      return { snapshotDate, rows: recommendations };
    });
  }

  /**
   * Server-recomputed BAR recommendation application.
   * Never accepts rates from the client. Calls RmsRateCalendarRepository.bulkUpsertDailyRates
   * sequentially OUTSIDE the RMS repository transaction.
   */
  public async applyBarRecommendations(
    tenantId: string,
    input: {
      readonly items: readonly ApplyBarRecommendationItem[];
      readonly actorUserId?: string | null;
    },
    rateCalendarRepo?: RmsRateCalendarRepository,
  ): Promise<ApplyBarRecommendationsResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const items = Array.isArray(input.items) ? input.items : [];
    if (items.length > 366) {
      throw new RmsPaceForecastError(
        'RMS_BAR_APPLY_TOO_MANY',
        `Cannot apply ${items.length} items in one request (maximum is 366).`,
        422,
      );
    }

    if (items.length === 0) {
      return { appliedCount: 0, appliedStayDates: [], skipped: [] };
    }

    // Phase 1: Recompute matches & read existing grid restrictions inside a read transaction
    const plan = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const latestRes = await client.query<{ latest_date: string | null }>(
        `SELECT TO_CHAR(MAX(snapshot_date), 'YYYY-MM-DD') AS latest_date
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND segment_code = 'ALL'`,
        [tenantUuid],
      );
      const snapshotDate = latestRes.rows[0]?.latest_date ?? null;

      const uniqueDates = Array.from(
        new Set(items.map((i) => String(i.stayDate ?? '').trim()).filter((d) => isValidIsoDate(d))),
      );

      const forecastMap = new Map<string, string | null>();
      if (snapshotDate && uniqueDates.length > 0) {
        const snapRes = await client.query<{
          stay_date: string;
          capacity_rooms: number;
          forecast_final_rooms: number;
        }>(
          `SELECT TO_CHAR(target_stay_date, 'YYYY-MM-DD') AS stay_date,
                  capacity_rooms,
                  forecast_final_rooms
             FROM public.rms_pace_forecast_snapshot
            WHERE tenant_id = $1::uuid
              AND snapshot_date = $2::date
              AND segment_code = 'ALL'
              AND target_stay_date = ANY($3::date[])`,
          [tenantUuid, snapshotDate, uniqueDates],
        );
        for (const s of snapRes.rows) {
          forecastMap.set(s.stay_date, computeOccupancyPctFixed2(s.forecast_final_rooms, s.capacity_rooms));
        }
      }

      const rulesRes = await client.query<{
        rule_id: string;
        category_id: string;
        rate_plan_id: string;
        occupancy_from_pct: string;
        occupancy_to_pct: string;
        single_rate: string;
        double_rate: string;
      }>(
        `SELECT rule_id::text,
                category_id::text,
                rate_plan_id::text,
                occupancy_from_pct::text,
                occupancy_to_pct::text,
                single_rate::text,
                double_rate::text
           FROM public.rms_bar_threshold_rule
          WHERE tenant_id = $1::uuid
            AND is_active = TRUE`,
        [tenantUuid],
      );

      const gridMap = new Map<
        string,
        {
          extra_adult_rate: string | null;
          bid_hurdle_price: string | null;
          stop_sell: boolean | null;
          closed_to_arrival_cta: boolean | null;
          closed_to_departure_ctd: boolean | null;
          min_los_nights: number | null;
          max_los_nights: number | null;
        }
      >();
      if (uniqueDates.length > 0) {
        const gridRes = await client.query<{
          rate_plan_id: string;
          category_id: string;
          stay_date: string;
          extra_adult_rate: string | null;
          bid_hurdle_price: string | null;
          stop_sell: boolean | null;
          closed_to_arrival_cta: boolean | null;
          closed_to_departure_ctd: boolean | null;
          min_los_nights: number | null;
          max_los_nights: number | null;
        }>(
          `SELECT rate_plan_id::text,
                  category_id::text,
                  TO_CHAR(stay_date, 'YYYY-MM-DD') AS stay_date,
                  extra_adult_rate::text,
                  bid_hurdle_price::text,
                  stop_sell,
                  closed_to_arrival_cta,
                  closed_to_departure_ctd,
                  min_los_nights,
                  max_los_nights
             FROM public.rms_daily_rate_restriction_grid
            WHERE tenant_id = $1::uuid
              AND stay_date = ANY($2::date[])`,
          [tenantUuid, uniqueDates],
        );
        for (const g of gridRes.rows) {
          gridMap.set(`${g.rate_plan_id}|${g.category_id}|${g.stay_date}`, g);
        }
      }

      const toApply: BulkUpsertDailyRatesInput[] = [];
      const skipped: {
        readonly stayDate: string;
        readonly categoryId: string;
        readonly ratePlanId: string;
        readonly reason: 'NO_RULE_MATCH' | 'NO_FORECAST';
      }[] = [];

      for (const rawItem of items) {
        const stayDate = String(rawItem.stayDate ?? '').trim();
        const categoryId = String(rawItem.categoryId ?? '').trim();
        const ratePlanId = String(rawItem.ratePlanId ?? '').trim();

        const occPct = forecastMap.get(stayDate) ?? null;
        if (occPct === null) {
          skipped.push({ stayDate, categoryId, ratePlanId, reason: 'NO_FORECAST' });
          continue;
        }
        const occBp = pctStringToBasisPoints(occPct);
        const matchedRule = rulesRes.rows.find((r) => {
          if (r.category_id !== categoryId || r.rate_plan_id !== ratePlanId) return false;
          const fromBp = pctStringToBasisPoints(r.occupancy_from_pct);
          const toBp = pctStringToBasisPoints(r.occupancy_to_pct);
          return occBp >= fromBp && (occBp < toBp || (toBp === 10000 && occBp === 10000));
        });
        if (!matchedRule) {
          skipped.push({ stayDate, categoryId, ratePlanId, reason: 'NO_RULE_MATCH' });
          continue;
        }

        const existingGrid = gridMap.get(`${ratePlanId}|${categoryId}|${stayDate}`);
        const upsertPayload: BulkUpsertDailyRatesInput = {
          ratePlanId,
          categoryId,
          startDate: stayDate,
          endDate: stayDate,
          singleRate: Number(matchedRule.single_rate),
          doubleRate: Number(matchedRule.double_rate),
          ...(existingGrid && existingGrid.extra_adult_rate !== null
            ? { extraAdultRate: Number(existingGrid.extra_adult_rate) }
            : {}),
          ...(existingGrid && existingGrid.bid_hurdle_price !== null
            ? { bidHurdlePrice: Number(existingGrid.bid_hurdle_price) }
            : {}),
          ...(existingGrid && existingGrid.stop_sell !== null
            ? { stopSell: existingGrid.stop_sell }
            : {}),
          ...(existingGrid && existingGrid.closed_to_arrival_cta !== null
            ? { closedToArrival: existingGrid.closed_to_arrival_cta }
            : {}),
          ...(existingGrid && existingGrid.closed_to_departure_ctd !== null
            ? { closedToDeparture: existingGrid.closed_to_departure_ctd }
            : {}),
          ...(existingGrid && existingGrid.min_los_nights !== null
            ? { minLosNights: existingGrid.min_los_nights }
            : {}),
          ...(existingGrid && existingGrid.max_los_nights !== null
            ? { maxLosNights: existingGrid.max_los_nights }
            : {}),
        };
        toApply.push(upsertPayload);
      }

      return { toApply, skipped };
    });

    // Phase 2: Sequentially call bulkUpsertDailyRates OUTSIDE the RMS repository transaction
    const rateRepo = rateCalendarRepo ?? new RmsRateCalendarRepository(this.driver);
    const appliedStayDates: string[] = [];
    for (const payload of plan.toApply) {
      await rateRepo.bulkUpsertDailyRates(tenantUuid, payload);
      appliedStayDates.push(payload.startDate);
    }

    return {
      appliedCount: appliedStayDates.length,
      appliedStayDates,
      skipped: plan.skipped,
    };
  }
}
