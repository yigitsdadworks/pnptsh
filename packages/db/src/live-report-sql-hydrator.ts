/**
 * @panoptesh/db - Live PostgreSQL Report Hydrator (`packages/db/src/live-report-sql-hydrator.ts`)
 *
 * Hydrates `LiveResortReportDataSource` directly from PostgreSQL 17 operational tables:
 * `physical_unit`, `folio_ledger_entry`, `reservation_stay_occupant`, `reservation_master`,
 * `pos_check_header`, `pos_check_line`, `wms_depot_physical_lot`, `spa_appointment_booking`,
 * `timeshare_deed_contract`, `promissory_senet_note`, `cmms_engineering_work_order`,
 * `engineering_legionella_and_energy_log`, `utility_sub_meter_reading`, `night_audit_run_log`,
 * `rms_pace_forecast_snapshot`, `rms_demand_calendar_day`, and `audit_trail_events`.
 */

import { Decimal } from 'decimal.js';
import type { DatabaseQueryClient } from './read-replica.js';
import type { SqlQueryDriver } from './pg-pool-driver.js';
import { resolveStatutoryTaxRatesTx } from './repositories/statutory-tax-rates.js';

export interface HistoricalDailyReportRow {
  readonly dateIso: string;
  readonly availableRooms: number;
  readonly soldRooms: number;
  readonly netRoomRevenueTry: string;
  readonly totalNetRevenueTry: string;
}

export interface ForecastHorizonReportRow {
  readonly horizonWindow: string;
  readonly forecastAvailableRooms: number;
  readonly otbRooms: number;
  readonly expectedRevenueTry: string;
}

export interface SegmentMixReportRow {
  readonly segmentName: string;
  readonly channelCategory: string;
  readonly soldRoomNights: number;
  readonly netRevenueTry: string;
}

export interface LiveResortReportSqlSnapshot {
  readonly physicalRoomsCount: number;
  readonly oooRoomsCount: number;
  readonly oosRoomsCount: number;
  readonly soldRoomNights: number;
  readonly netRoomRevenueTry: string;
  readonly totalNetRevenueTry: string;
  readonly departmentalProfitTry: string;
  readonly undistributedOperatingExpensesTry: string;
  readonly totalFolioDebitTry: string;
  readonly totalFolioCreditTry: string;
  readonly budgetOccupancyPct: string;
  readonly budgetAdrTry: string;
  readonly budgetTotalRevenueTry: string;
  readonly budgetGopTry: string;
  readonly stlyOccupancyPct: string;
  readonly stlyAdrTry: string;
  readonly stlyTotalRevenueTry: string;
  readonly stlyGopTry: string;
  readonly kbsPendingCount: number;
  readonly kbsSubmittedCount: number;
  readonly openPosChecksCount: number;
  readonly posNetRevenueTry: string;
  readonly expiringFefoLotsCount: number;
  readonly spaAppointmentsCount: number;
  readonly spaRevenueTry: string;
  readonly activeDevremulkContractsCount: number;
  readonly rescindedCaymaContractsCount: number;
  readonly overdueSenetCount: number;
  readonly openCmmsWorkOrdersCount: number;
  readonly electricityKwh: number;
  readonly waterLiters: number;
  readonly geothermalMwh: number;
  readonly historicalDailyRows: readonly HistoricalDailyReportRow[];
  readonly forecastHorizonRows: readonly ForecastHorizonReportRow[];
  readonly segmentMixRows: readonly SegmentMixReportRow[];
  readonly auditTrailRows: readonly Record<string, string | number | boolean>[];
  readonly customRowsByReportCode?: Partial<Record<string, readonly Record<string, string | number | boolean>[]>>;
  readonly customSummaryByReportCode?: Partial<Record<string, Record<string, string>>>;
  readonly statutoryKvRateDecimal?: number;
}

function hasWithTenantTransaction(
  db: DatabaseQueryClient | SqlQueryDriver,
): db is SqlQueryDriver {
  return (
    typeof (db as Partial<SqlQueryDriver>).withTenantTransaction === 'function'
  );
}

function toSafeInt(val: unknown): number {
  const n = parseInt(String(val ?? '0'), 10);
  return Number.isFinite(n) ? n : 0;
}

function toFixedMoneyString(val: unknown): string {
  try {
    return new Decimal(String(val ?? '0.00')).toFixed(2);
  } catch {
    return '0.00';
  }
}

export class LiveReportSqlHydrator {
  public async hydrate(
    db: DatabaseQueryClient | SqlQueryDriver,
    tenantUuid: string,
    businessDate: string,
  ): Promise<LiveResortReportSqlSnapshot> {
    const runQueries = async (rawClient: DatabaseQueryClient): Promise<LiveResortReportSqlSnapshot> => {
      // Serialize all queries on a single pg.Client to prevent pg@9.0 concurrent-client warnings
      let queryChain: Promise<unknown> = Promise.resolve();
      const client: DatabaseQueryClient = {
        query<T = unknown>(sql: string, params?: unknown[]) {
          const next = queryChain.then(() => rawClient.query<T>(sql, params));
          queryChain = next.catch(() => undefined);
          return next;
        },
      };
      const [
        unitsRes,
        folioRes,
        staysRes,
        posRes,
        wmsRes,
        spaRes,
        tsRes,
        senetRes,
        cmmsRes,
        engRes,
        waterRes,
        naRes,
        histRes,
        stlyRes,
        budgetRes,
        forecastRes,
        segmentRes,
        auditRes,
      ] = await Promise.all([
        client.query<{
          total_units: string;
          ooo_units: string;
          oos_units: string;
        }>(
          `/* hydrate:units */
           SELECT
             COUNT(*)::text AS total_units,
             COUNT(*) FILTER (WHERE UPPER(fo_occupancy_status) IN ('OOO', 'OUT_OF_ORDER'))::text AS ooo_units,
             COUNT(*) FILTER (WHERE UPPER(fo_occupancy_status) IN ('OOS', 'OUT_OF_SERVICE'))::text AS oos_units
           FROM public.physical_unit
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{
          net_room_rev: string;
          total_net_rev: string;
          dept_exp: string;
          undistrib_exp: string;
          total_debit: string;
          total_credit: string;
        }>(
          `/* hydrate:folio_summary */
           SELECT
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_revenue = TRUE
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS', 'ROOMS') OR logo_gl_account_code LIKE '600.01%')
             ), 0)::text AS net_room_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_revenue = TRUE
                 AND reverses_entry_id IS NULL
                 AND is_non_fiscal_passthrough = FALSE
             ), 0)::text AS total_net_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_operating_expense = TRUE
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code LIKE 'SCH-%-EXP' OR usali_schedule_code LIKE 'USALI_%_EXP')
             ), 0)::text AS dept_exp,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_operating_expense = TRUE
                 AND reverses_entry_id IS NULL
                 AND (
                   usali_schedule_code IN ('SCH-ADMIN', 'SCH-IT', 'SCH-SALES', 'SCH-POMEC', 'SCH-UTILITIES', 'EXP-ADMIN', 'EXP-UTILITIES')
                   OR (logo_gl_account_code LIKE '7%' AND usali_schedule_code NOT LIKE 'SCH-%-EXP' AND usali_schedule_code NOT LIKE 'USALI_%_EXP')
                 )
             ), 0)::text AS undistrib_exp,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::text AS total_debit,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::text AS total_credit
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          sold_nights: string;
          kbs_pending: string;
          kbs_submitted: string;
        }>(
          `/* hydrate:stays */
           SELECT
             COALESCE(
               NULLIF((
                 SELECT COUNT(DISTINCT rm.reservation_id)
                   FROM public.reservation_master rm
                  WHERE rm.tenant_id = $1::uuid
                    AND rm.reservation_status IN ('CHECKED_IN', 'CHECKED_OUT')
                    AND rm.arrival_date <= $2::date
                    AND rm.departure_date > $2::date
               ), 0),
               COUNT(DISTINCT COALESCE(reservation_id, unit_id, stay_id)) FILTER (
                 WHERE occupant_status IN ('IN_HOUSE', 'CHECKED_IN')
                   AND arrival_date <= $2::date
                   AND departure_date > $2::date
               )
             )::text AS sold_nights,
             COUNT(*) FILTER (WHERE kbs_arrival_status = 'PENDING')::text AS kbs_pending,
             COUNT(*) FILTER (WHERE kbs_arrival_status IN ('SUBMITTED', 'ACKNOWLEDGED', 'CONFIRMED'))::text AS kbs_submitted
           FROM public.reservation_stay_occupant
           WHERE tenant_id = $1::uuid`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          open_checks: string;
          pos_net_rev: string;
        }>(
          `/* hydrate:pos */
           SELECT
             (SELECT COUNT(*)::text FROM public.pos_check_header WHERE tenant_id = $1::uuid AND closed_at IS NULL) AS open_checks,
             COALESCE((
               SELECT SUM(l.net_payable_try)
               FROM public.pos_check_line l
               JOIN public.pos_check_header h ON h.pos_check_id = l.pos_check_id
               WHERE h.tenant_id = $1::uuid
                 AND h.business_date = $2::date
                 AND l.reverses_check_line_id IS NULL
             ), 0)::text AS pos_net_rev`,
          [tenantUuid, businessDate],
        ),
        client.query<{ expiring_lots: string }>(
          `/* hydrate:wms */
           SELECT COUNT(*)::text AS expiring_lots
           FROM public.wms_depot_physical_lot
           WHERE tenant_id = $1::uuid
             AND qty_on_hand_stock_uom > 0
             AND expiry_date_skt <= ($2::date + INTERVAL '7 days')`,
          [tenantUuid, businessDate],
        ),
        client.query<{ spa_cnt: string; spa_rev: string }>(
          `/* hydrate:spa */
           SELECT
             COUNT(*)::text AS spa_cnt,
             COALESCE(SUM(COALESCE(m.sale_price_try, 0)), 0)::text AS spa_rev
           FROM public.spa_appointment_booking b
           LEFT JOIN public.spa_service_menu_item m ON m.service_id = b.service_id
           WHERE b.tenant_id = $1::uuid
             AND b.booking_status NOT IN ('CANCELLED', 'NO_SHOW', 'VOIDED')
             AND (b.appointment_date = $2::date OR b.appointment_date IS NULL)`,
          [tenantUuid, businessDate],
        ),
        client.query<{ active_cnt: string; cayma_cnt: string }>(
          `/* hydrate:timeshare */
           SELECT
             COUNT(*) FILTER (WHERE contract_status NOT IN ('CAYMA_RESCINDED', 'CANCELLED', 'TERMINATED'))::text AS active_cnt,
             COUNT(*) FILTER (WHERE contract_status = 'CAYMA_RESCINDED')::text AS cayma_cnt
           FROM public.timeshare_deed_contract
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
        client.query<{ overdue_cnt: string }>(
          `/* hydrate:senet */
           SELECT COUNT(*)::text AS overdue_cnt
           FROM public.promissory_senet_note
           WHERE tenant_id = $1::uuid
             AND due_date < $2::date
             AND custody_status NOT IN ('PAID_SETTLED', 'CANCELLED_CAYMA', 'VOIDED_CAYMA')`,
          [tenantUuid, businessDate],
        ),
        client.query<{ open_wo: string }>(
          `/* hydrate:cmms */
           SELECT COUNT(*)::text AS open_wo
           FROM public.cmms_engineering_work_order
           WHERE tenant_id = $1::uuid
             AND wo_status NOT IN ('CLOSED', 'COMPLETED', 'CANCELLED')`,
          [tenantUuid],
        ),
        client.query<{ elec_kwh: string; geo_m3: string }>(
          `/* hydrate:engineering_energy */
           SELECT
             COALESCE(SUM(electricity_kwh), 0)::text AS elec_kwh,
             COALESCE(SUM(geothermal_intake_m3), 0)::text AS geo_m3
           FROM public.engineering_legionella_and_energy_log
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{ water_liters: string; meter_elec_kwh: string }>(
          `/* hydrate:utility_sub_meter */
           SELECT
             COALESCE(SUM(
               CASE
                 WHEN UPPER(meter_type) LIKE '%M3%' THEN GREATEST(COALESCE(index_check_out - index_check_in, delta_kwh_consumed, 0), 0) * 1000
                 ELSE GREATEST(COALESCE(index_check_out - index_check_in, delta_kwh_consumed, 0), 0)
               END
             ) FILTER (WHERE UPPER(meter_type) LIKE 'WATER%' OR UPPER(meter_type) = 'FRESH_WATER'), 0)::text AS water_liters,
             COALESCE(SUM(
               GREATEST(COALESCE(delta_kwh_consumed, index_check_out - index_check_in, 0), 0)
             ) FILTER (WHERE UPPER(meter_type) LIKE 'ELEC%'), 0)::text AS meter_elec_kwh
           FROM public.utility_sub_meter_reading
           WHERE tenant_id = $1::uuid
             AND business_date = $2::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          guest_bal: string;
          city_bal: string;
          deposit_bal: string;
        }>(
          `/* hydrate:night_audit */
           SELECT
             COALESCE(guest_ledger_balance, 0)::text AS guest_bal,
             COALESCE(city_ledger_balance, 0)::text AS city_bal,
             COALESCE(deposit_ledger_balance, 0)::text AS deposit_bal
           FROM public.night_audit_run_log
           WHERE tenant_id = $1::uuid
           ORDER BY business_date_closed DESC
           LIMIT 1`,
          [tenantUuid],
        ),
        client.query<{
          date_iso: string;
          available_rooms: number;
          sold_rooms: number;
          net_room_rev: string;
          total_net_rev: string;
        }>(
          `/* hydrate:historical_daily */
           WITH dates AS (
             SELECT DISTINCT business_date AS dt
             FROM public.folio_ledger_entry
             WHERE tenant_id = $1::uuid
               AND business_date BETWEEN ($2::date - INTERVAL '30 days') AND $2::date
             UNION
             SELECT DISTINCT business_date_closed AS dt
             FROM public.night_audit_run_log
             WHERE tenant_id = $1::uuid
               AND business_date_closed BETWEEN ($2::date - INTERVAL '30 days') AND $2::date
           )
           SELECT
             TO_CHAR(d.dt, 'YYYY-MM-DD') AS date_iso,
             (SELECT COUNT(*) FROM public.physical_unit pu WHERE pu.tenant_id = $1::uuid AND UPPER(pu.fo_occupancy_status) NOT IN ('OOO', 'OUT_OF_ORDER'))::int AS available_rooms,
             COALESCE(
               NULLIF((
                 SELECT COUNT(DISTINCT rm.reservation_id)
                   FROM public.reservation_master rm
                  WHERE rm.tenant_id = $1::uuid
                    AND rm.reservation_status IN ('CHECKED_IN', 'CHECKED_OUT')
                    AND rm.arrival_date <= d.dt
                    AND rm.departure_date > d.dt
               ), 0),
               (SELECT COUNT(DISTINCT COALESCE(rso.reservation_id, rso.unit_id, rso.stay_id))
                  FROM public.reservation_stay_occupant rso
                 WHERE rso.tenant_id = $1::uuid
                   AND rso.arrival_date <= d.dt
                   AND rso.departure_date > d.dt
                   AND rso.occupant_status IN ('IN_HOUSE', 'CHECKED_IN', 'CHECKED_OUT'))
             )::int AS sold_rooms,
             COALESCE((
               SELECT SUM(fle.net_amount_try)
               FROM public.folio_ledger_entry fle
               WHERE fle.tenant_id = $1::uuid
                 AND fle.business_date = d.dt
                 AND fle.is_revenue = TRUE
                 AND fle.reverses_entry_id IS NULL
                 AND (fle.usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS', 'ROOMS') OR fle.logo_gl_account_code LIKE '600.01%')
             ), 0)::numeric(18,2)::text AS net_room_rev,
             COALESCE((
               SELECT SUM(fle.net_amount_try)
               FROM public.folio_ledger_entry fle
               WHERE fle.tenant_id = $1::uuid
                 AND fle.business_date = d.dt
                 AND fle.is_revenue = TRUE
                 AND fle.reverses_entry_id IS NULL
                 AND fle.is_non_fiscal_passthrough = FALSE
             ), 0)::numeric(18,2)::text AS total_net_rev
           FROM dates d
           ORDER BY d.dt ASC`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          stly_sold_rooms: string;
          stly_net_room_rev: string;
          stly_total_net_rev: string;
          stly_dept_exp: string;
          stly_undistrib_exp: string;
        }>(
          `/* hydrate:stly_summary */
           SELECT
             COALESCE(
               NULLIF((
                 SELECT COUNT(DISTINCT rm.reservation_id)
                   FROM public.reservation_master rm
                  WHERE rm.tenant_id = $1::uuid
                    AND rm.reservation_status IN ('CHECKED_IN', 'CHECKED_OUT')
                    AND rm.arrival_date <= ($2::date - INTERVAL '1 year')::date
                    AND rm.departure_date > ($2::date - INTERVAL '1 year')::date
               ), 0),
               (SELECT COUNT(DISTINCT COALESCE(rso.reservation_id, rso.unit_id, rso.stay_id))
                  FROM public.reservation_stay_occupant rso
                 WHERE rso.tenant_id = $1::uuid
                   AND rso.arrival_date <= ($2::date - INTERVAL '1 year')::date
                   AND rso.departure_date > ($2::date - INTERVAL '1 year')::date
                   AND rso.occupant_status IN ('IN_HOUSE', 'CHECKED_IN', 'CHECKED_OUT'))
             )::text AS stly_sold_rooms,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_revenue = TRUE
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS', 'ROOMS') OR logo_gl_account_code LIKE '600.01%')
             ), 0)::text AS stly_net_room_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_revenue = TRUE
                 AND reverses_entry_id IS NULL
                 AND is_non_fiscal_passthrough = FALSE
             ), 0)::text AS stly_total_net_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_operating_expense = TRUE
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code LIKE 'SCH-%-EXP' OR usali_schedule_code LIKE 'USALI_%_EXP')
             ), 0)::text AS stly_dept_exp,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE is_operating_expense = TRUE
                 AND reverses_entry_id IS NULL
                 AND (
                   usali_schedule_code IN ('SCH-ADMIN', 'SCH-IT', 'SCH-SALES', 'SCH-POMEC', 'SCH-UTILITIES', 'EXP-ADMIN', 'EXP-UTILITIES')
                   OR (logo_gl_account_code LIKE '7%' AND usali_schedule_code NOT LIKE 'SCH-%-EXP' AND usali_schedule_code NOT LIKE 'USALI_%_EXP')
                 )
             ), 0)::text AS stly_undistrib_exp
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid
             AND business_date = ($2::date - INTERVAL '1 year')::date`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          budget_rooms: string;
          budget_rev: string;
          demand_weight_index: string;
        }>(
          `/* hydrate:budget_summary */
           SELECT
             COALESCE((
               SELECT SUM(forecast_final_rooms)
               FROM public.rms_pace_forecast_snapshot
               WHERE tenant_id = $1::uuid AND target_stay_date = $2::date
             ), 0)::text AS budget_rooms,
             COALESCE((
               SELECT SUM(otb_room_revenue_try)
               FROM public.rms_pace_forecast_snapshot
               WHERE tenant_id = $1::uuid AND target_stay_date = $2::date
             ), 0)::text AS budget_rev,
             COALESCE((
               SELECT demand_weight_index
               FROM public.rms_demand_calendar_day
               WHERE tenant_id = $1::uuid AND calendar_date = $2::date
               LIMIT 1
             ), 1.00)::text AS demand_weight_index`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          horizon_window: string;
          forecast_available_rooms: number;
          otb_rooms: number;
          expected_revenue_try: string;
        }>(
          `/* hydrate:forecast_horizons */
           SELECT
             CASE
               WHEN (target_stay_date - $2::date) <= 30 THEN '+1..+30 Days (Short Term)'
               WHEN (target_stay_date - $2::date) <= 60 THEN '+31..+60 Days (Mid Term)'
               WHEN (target_stay_date - $2::date) <= 90 THEN '+61..+90 Days (Long Term)'
               ELSE '+91+ Days (Extended)'
             END AS horizon_window,
             COALESCE(SUM(forecast_final_rooms), 0)::int AS forecast_available_rooms,
             COALESCE(SUM(otb_rooms), 0)::int AS otb_rooms,
             COALESCE(SUM(otb_room_revenue_try), 0)::numeric(18,2)::text AS expected_revenue_try
           FROM public.rms_pace_forecast_snapshot
           WHERE tenant_id = $1::uuid
             AND target_stay_date > $2::date
           GROUP BY 1
           ORDER BY MIN(target_stay_date) ASC`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          segment_name: string;
          channel_category: string;
          sold_room_nights: number;
          net_revenue_try: string;
        }>(
          `/* hydrate:segment_mix */
           SELECT
             COALESCE(rm.channel_source_code, 'DIRECT_WEB') AS segment_name,
             CASE
               WHEN UPPER(COALESCE(rm.channel_source_code, '')) IN ('WEB', 'DIRECT', 'CRO', 'WALK_IN', 'DIRECT_WEB') THEN 'DIRECT'
               WHEN UPPER(COALESCE(rm.channel_source_code, '')) IN ('MICE', 'GROUP', 'BANQUET') THEN 'GROUP'
               ELSE 'INDIRECT'
             END AS channel_category,
             COUNT(DISTINCT rm.reservation_id)::int AS sold_room_nights,
             COALESCE(SUM(fle.net_amount_try), 0)::numeric(18,2)::text AS net_revenue_try
           FROM public.reservation_master rm
           LEFT JOIN public.reservation_stay_occupant rso
             ON rso.reservation_id = rm.reservation_id AND rso.tenant_id = rm.tenant_id
           LEFT JOIN public.folio_ledger_entry fle
             ON fle.stay_id = rso.stay_id
            AND fle.tenant_id = rm.tenant_id
            AND fle.business_date = $2::date
            AND fle.is_revenue = TRUE
            AND fle.reverses_entry_id IS NULL
           WHERE rm.tenant_id = $1::uuid
             AND rm.reservation_status NOT IN ('CANCELLED', 'NO_SHOW')
             AND rm.arrival_date <= $2::date
             AND rm.departure_date > $2::date
           GROUP BY 1, 2
           ORDER BY sold_room_nights DESC`,
          [tenantUuid, businessDate],
        ),
        client.query<{
          event_id: string;
          timestamp_iso: string;
          action_type: string;
          actor_user_id: string;
          supervisor_pin_user: string;
          target_entity: string;
          original_value_try: string;
          adjusted_value_try: string;
          variance_try: string;
          reason_code: string;
        }>(
          `/* hydrate:audit_trail */
           SELECT
             event_uuid::text AS event_id,
             TO_CHAR(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS timestamp_iso,
             action_type,
             actor_user_id::text AS actor_user_id,
             COALESCE(supervisor_authorizer::text, 'SYSTEM') AS supervisor_pin_user,
             CONCAT(aggregate_type, ' / ', aggregate_id::text) AS target_entity,
             COALESCE(public_diff_jsonb->>'originalValueTry', '0.00 TRY') AS original_value_try,
             COALESCE(public_diff_jsonb->>'adjustedValueTry', '0.00 TRY') AS adjusted_value_try,
             COALESCE(public_diff_jsonb->>'varianceTry', '0.00 TRY') AS variance_try,
             COALESCE(reason_code, 'UNSPECIFIED') AS reason_code
           FROM public.audit_trail_events
           WHERE tenant_id = $1::uuid
           ORDER BY occurred_at DESC
           LIMIT 100`,
          [tenantUuid],
        ),
      ]);

      const unitRow = unitsRes.rows[0];
      const folioRow = folioRes.rows[0];
      const stayRow = staysRes.rows[0];
      const posRow = posRes.rows[0];
      const wmsRow = wmsRes.rows[0];
      const spaRow = spaRes.rows[0];
      const tsRow = tsRes.rows[0];
      const senetRow = senetRes.rows[0];
      const cmmsRow = cmmsRes.rows[0];
      const engRow = engRes.rows[0];
      const waterRow = waterRes.rows[0];
      const naRow = naRes.rows[0];
      const stlyRow = stlyRes.rows[0];
      const budgetRow = budgetRes.rows[0];

      const physicalRoomsCount = toSafeInt(unitRow?.total_units);
      const oooRoomsCount = toSafeInt(unitRow?.ooo_units);
      const oosRoomsCount = toSafeInt(unitRow?.oos_units);
      const availRoomsCount = Math.max(0, physicalRoomsCount - oooRoomsCount);

      const netRoomRevStr = toFixedMoneyString(folioRow?.net_room_rev);
      const totalNetRevStr = toFixedMoneyString(folioRow?.total_net_rev);
      const totalNetDec = new Decimal(totalNetRevStr);
      const deptExpDec = new Decimal(toFixedMoneyString(folioRow?.dept_exp));
      const undistribExpDec = new Decimal(toFixedMoneyString(folioRow?.undistrib_exp));
      const deptProfitStr = totalNetDec.minus(deptExpDec).toFixed(2);
      const undistribExpStr = undistribExpDec.toFixed(2);

      // Budget metrics derived strictly from rms_pace_forecast_snapshot + rms_demand_calendar_day
      const budgetRoomsDec = new Decimal(String(budgetRow?.budget_rooms ?? '0'));
      const budgetRevDec = new Decimal(toFixedMoneyString(budgetRow?.budget_rev));
      const budgetOccupancyPct =
        availRoomsCount > 0 && budgetRoomsDec.greaterThan(0)
          ? `${Decimal.min(100, budgetRoomsDec.dividedBy(availRoomsCount).times(100)).toFixed(2)}%`
          : '0.00%';
      const budgetAdrTry = budgetRoomsDec.greaterThan(0)
        ? budgetRevDec.dividedBy(budgetRoomsDec).toFixed(2)
        : '0.00';
      const budgetTotalRevenueTry = budgetRevDec.toFixed(2);
      const budgetGopTry = budgetRevDec.greaterThan(0)
        ? budgetRevDec.minus(deptExpDec).minus(undistribExpDec).toFixed(2)
        : '0.00';

      // STLY metrics derived strictly from folio_ledger_entry & reservation_stay_occupant (-1 year)
      const stlySoldDec = new Decimal(String(stlyRow?.stly_sold_rooms ?? '0'));
      const stlyNetRoomDec = new Decimal(toFixedMoneyString(stlyRow?.stly_net_room_rev));
      const stlyTotalNetDec = new Decimal(toFixedMoneyString(stlyRow?.stly_total_net_rev));
      const stlyDeptExpDec = new Decimal(toFixedMoneyString(stlyRow?.stly_dept_exp));
      const stlyUndistribExpDec = new Decimal(toFixedMoneyString(stlyRow?.stly_undistrib_exp));
      const stlyOccupancyPct =
        availRoomsCount > 0 && stlySoldDec.greaterThan(0)
          ? `${stlySoldDec.dividedBy(availRoomsCount).times(100).toFixed(2)}%`
          : '0.00%';
      const stlyAdrTry = stlySoldDec.greaterThan(0)
        ? stlyNetRoomDec.dividedBy(stlySoldDec).toFixed(2)
        : '0.00';
      const stlyTotalRevenueTry = stlyTotalNetDec.toFixed(2);
      const stlyGopTry = stlyTotalNetDec.minus(stlyDeptExpDec).minus(stlyUndistribExpDec).toFixed(2);

      const engElecDec = new Decimal(String(engRow?.elec_kwh ?? '0'));
      const meterElecDec = new Decimal(String(waterRow?.meter_elec_kwh ?? '0'));
      const elecKwhDec = engElecDec.greaterThan(0) ? engElecDec : meterElecDec;
      const geoM3Dec = new Decimal(String(engRow?.geo_m3 ?? '0'));
      const waterLitersDec = new Decimal(String(waterRow?.water_liters ?? '0'));
      const soldNights = toSafeInt(stayRow?.sold_nights);
      const geoM3PerMwhConfig = new Decimal(
        process.env['PANOPTESH_GEOTHERMAL_M3_PER_MWH']?.trim() || '20.0000',
      );
      const elecKwh = Number(elecKwhDec.toFixed(2));
      const waterLiters = Number(waterLitersDec.toFixed(2));
      const geothermalMwh = geoM3PerMwhConfig.isPositive()
        ? Number(geoM3Dec.dividedBy(geoM3PerMwhConfig).toFixed(4))
        : 0;

      const historicalDailyRows: HistoricalDailyReportRow[] = histRes.rows.map((r) => ({
        dateIso: r.date_iso,
        availableRooms: toSafeInt(r.available_rooms),
        soldRooms: toSafeInt(r.sold_rooms),
        netRoomRevenueTry: toFixedMoneyString(r.net_room_rev),
        totalNetRevenueTry: toFixedMoneyString(r.total_net_rev),
      }));

      const forecastHorizonRows: ForecastHorizonReportRow[] = forecastRes.rows.map((r) => ({
        horizonWindow: r.horizon_window,
        forecastAvailableRooms: toSafeInt(r.forecast_available_rooms),
        otbRooms: toSafeInt(r.otb_rooms),
        expectedRevenueTry: toFixedMoneyString(r.expected_revenue_try),
      }));

      const segmentMixRows: SegmentMixReportRow[] = segmentRes.rows.map((r) => ({
        segmentName: r.segment_name,
        channelCategory: r.channel_category,
        soldRoomNights: toSafeInt(r.sold_room_nights),
        netRevenueTry: toFixedMoneyString(r.net_revenue_try),
      }));

      const auditTrailRows: Record<string, string | number | boolean>[] = auditRes.rows.map((r) => ({
        eventId: r.event_id,
        timestampIso: r.timestamp_iso,
        actionType: r.action_type,
        actorUserId: r.actor_user_id,
        supervisorPinUser: r.supervisor_pin_user,
        targetEntity: r.target_entity,
        originalValueTry: r.original_value_try,
        adjustedValueTry: r.adjusted_value_try,
        varianceTry: r.variance_try,
        reasonCode: r.reason_code,
      }));

      const [hkRowsRes, spaRowsRes, poRowsRes, posRowsRes, cmmsRowsRes, stayRowsRes, tsRowsRes, outboxRowsRes, folioRowsRes] = await Promise.all([
        client.query<{
          attendant_id: string;
          rooms_cleaned: number;
          effort_credits: string;
          discrepancies_cnt: number;
        }>(
          `SELECT COALESCE(assigned_attendant_id::text, 'UNASSIGNED') AS attendant_id,
                  COUNT(*)::int AS rooms_cleaned,
                  COALESCE(SUM(effort_credits), 0)::numeric(10,2)::text AS effort_credits,
                  COUNT(*) FILTER (WHERE sleep_skip_discrepancy <> 'NONE')::int AS discrepancies_cnt
             FROM public.hk_room_cleaning_task
            WHERE tenant_id = $1::uuid
            GROUP BY assigned_attendant_id
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          resource_code: string;
          sessions_cnt: number;
          total_minutes: number;
          service_rev_try: string;
          avg_turnaround_mins: number;
          therapist_commission_rate: string;
        }>(
          `SELECT COALESCE(c.cabin_code, b.cabin_id::text, 'CABIN-DEFAULT') AS resource_code,
                  COUNT(*)::int AS sessions_cnt,
                  COALESCE(SUM(COALESCE(b.service_duration_minutes, s.duration_minutes, 60)), 0)::int AS total_minutes,
                  COALESCE(SUM(COALESCE(s.sale_price_try, 0)), 0)::numeric(18,2)::text AS service_rev_try,
                  COALESCE(ROUND(AVG(COALESCE(s.turnaround_buffer_mins, 0))), 0)::int AS avg_turnaround_mins,
                  COALESCE(
                    AVG(
                      LEAST(
                        0.25,
                        GREATEST(
                          0.05,
                          COALESCE(b.fatigue_points_score, s.fatigue_points_score, 1.0) /
                          NULLIF(COALESCE(tr.daily_fatigue_cap_pts, 10.0), 0)
                        )
                      )
                    ),
                    0.10
                  )::numeric(6,4)::text AS therapist_commission_rate
             FROM public.spa_appointment_booking b
             LEFT JOIN public.spa_cabin_resource c ON c.cabin_id = b.cabin_id AND c.tenant_id = b.tenant_id
             LEFT JOIN public.spa_service_menu_item s ON s.service_id = b.service_id AND s.tenant_id = b.tenant_id
             LEFT JOIN public.spa_therapist_roster tr ON tr.therapist_user_id = b.therapist_user_id AND tr.tenant_id = b.tenant_id
            WHERE b.tenant_id = $1::uuid
              AND b.booking_status NOT IN ('CANCELLED', 'NO_SHOW', 'VOIDED')
            GROUP BY COALESCE(c.cabin_code, b.cabin_id::text, 'CABIN-DEFAULT')
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          po_number: string;
          supplier_name: string;
          po_value_try: string;
          npv_savings_try: string;
          scale_variance_pct: string;
          match_status: string;
        }>(
          `SELECT po.po_number,
                  COALESCE(c.legal_title, po.vendor_cari_id::text) AS supplier_name,
                  COALESCE((
                    SELECT SUM(COALESCE((elem->>'totalTry')::numeric, (elem->>'unitPriceTry')::numeric * COALESCE((elem->>'qty')::numeric, 1), 0))
                    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(po.po_lines_jsonb) = 'array' THEN po.po_lines_jsonb ELSE '[]'::jsonb END) elem
                  ), 0)::numeric(18,2)::text AS po_value_try,
                  COALESCE((
                    SELECT MAX(
                      GREATEST(COALESCE(r.vendor_1_npv_unit_cost, 0), COALESCE(r.vendor_2_npv_unit_cost, 0), COALESCE(r.vendor_3_npv_unit_cost, 0))
                      - COALESCE(LEAST(NULLIF(r.vendor_1_npv_unit_cost, 0), NULLIF(r.vendor_2_npv_unit_cost, 0), NULLIF(r.vendor_3_npv_unit_cost, 0)), 0)
                    )
                    FROM public.wms_rfq_bid_comparison r
                    WHERE r.tenant_id = po.tenant_id AND r.selected_vendor_cari_id = po.vendor_cari_id
                  ), 0)::numeric(18,2)::text AS npv_savings_try,
                  COALESCE(m.qty_variance_pct, 0)::numeric(10,2)::text AS scale_variance_pct,
                  COALESCE(m.match_status::text, po.po_status::text) AS match_status
             FROM public.wms_purchase_order po
             LEFT JOIN public.b2b_cari_account c ON c.cari_id = po.vendor_cari_id AND c.tenant_id = po.tenant_id
             LEFT JOIN public.wms_three_way_match_voucher m ON m.po_id = po.po_id AND m.tenant_id = po.tenant_id
            WHERE po.tenant_id = $1::uuid
            ORDER BY po.expected_delivery_date DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          check_id: string;
          table_code: string;
          tip_try: string;
          status: string;
        }>(
          `SELECT pos_check_id::text AS check_id,
                  COALESCE(table_id::text, 'POS') AS table_code,
                  COALESCE(voluntary_tip_amt_try, 0)::numeric(18,2)::text AS tip_try,
                  CASE WHEN closed_at IS NULL THEN 'OPEN' ELSE COALESCE(settlement_tender, 'CLOSED') END AS status
             FROM public.pos_check_header
            WHERE tenant_id = $1::uuid
            ORDER BY opened_at DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          wo_id: string;
          priority: string;
          status: string;
        }>(
          `SELECT wo_id::text AS wo_id,
                  wo_priority::text AS priority,
                  wo_status::text AS status
             FROM public.cmms_engineering_work_order
            WHERE tenant_id = $1::uuid
            ORDER BY target_sla_at DESC NULLS LAST
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          stay_id: string;
          unit_number: string;
          arrival_date: string;
          departure_date: string;
          occupant_status: string;
        }>(
          `SELECT rso.stay_id::text AS stay_id,
                  COALESCE(pu.unit_number, 'UNASSIGNED') AS unit_number,
                  rso.arrival_date::text AS arrival_date,
                  rso.departure_date::text AS departure_date,
                  rso.occupant_status::text AS occupant_status
             FROM public.reservation_stay_occupant rso
             LEFT JOIN public.physical_unit pu ON pu.unit_id = rso.unit_id
            WHERE rso.tenant_id = $1::uuid
            ORDER BY rso.arrival_date DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          contract_id: string;
          legal_regime: string;
          period_nights: number;
          status: string;
        }>(
          `SELECT contract_id::text AS contract_id,
                  legal_regime::text AS legal_regime,
                  period_nights::int AS period_nights,
                  contract_status::text AS status
             FROM public.timeshare_deed_contract
            WHERE tenant_id = $1::uuid
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          outbox_id: string;
          target_system: string;
          delivery_status: string;
        }>(
          `SELECT outbox_id::text AS outbox_id,
                  target_system,
                  delivery_status::text AS delivery_status
             FROM public.integration_transactional_outbox
            WHERE tenant_id = $1::uuid
            ORDER BY created_at DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          trx_code: string;
          direction: string;
          gross_try: string;
          kdv_try: string;
          kv_try: string;
        }>(
          `SELECT trx_code,
                  entry_direction::text AS direction,
                  COALESCE(SUM(gross_amount_try), 0)::numeric(18,2)::text AS gross_try,
                  COALESCE(SUM(kdv_amount_try), 0)::numeric(18,2)::text AS kdv_try,
                  COALESCE(SUM(konaklama_tax_amt_try), 0)::numeric(18,2)::text AS kv_try
             FROM public.folio_ledger_entry
            WHERE tenant_id = $1::uuid
            GROUP BY trx_code, entry_direction
            LIMIT 50`,
          [tenantUuid],
        ),
      ]);

      const [
        resMasterRowsRes,
        beoRowsRes,
        cariRowsRes,
        senetRowsRes,
        valorRowsRes,
        demirbasRowsRes,
        haccpRowsRes,
        butcheryRowsRes,
        ftrRowsRes,
        kidsRowsRes,
        wmsLotRowsRes,
        hrEmpRowsRes,
        hrShiftRowsRes,
        secRowsRes,
        shuttleRowsRes,
        engLogRowsRes,
        exportRowsRes,
      ] = await Promise.all([
        client.query<{ pnr_code: string; channel_source_code: string; arrival_date: string; departure_date: string; reservation_status: string }>(
          `SELECT pnr_code, channel_source_code, arrival_date::text, departure_date::text, reservation_status::text
             FROM public.reservation_master WHERE tenant_id = $1::uuid ORDER BY arrival_date DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ beo_number: string; expected_pax: number; guaranteed_pax: number; billed_pax: number; ddr_per_person_rate: string }>(
          `SELECT beo_number, expected_pax::int, guaranteed_pax::int, COALESCE(billed_pax, guaranteed_pax)::int AS billed_pax, COALESCE(ddr_per_person_rate, 0)::numeric(18,2)::text AS ddr_per_person_rate
             FROM public.banquet_event_order_beo WHERE tenant_id = $1::uuid ORDER BY event_start_ts DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ logo_arp_code: string; legal_title: string; account_type: string; contract_currency: string; city_ledger_credit_limit: string }>(
          `SELECT logo_arp_code, legal_title, account_type::text, contract_currency, COALESCE(city_ledger_credit_limit, 0)::numeric(18,2)::text AS city_ledger_credit_limit
             FROM public.b2b_cari_account WHERE tenant_id = $1::uuid LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ senet_id: string; installment_seq_no: number; due_date: string; amount_try: string; custody_status: string }>(
          `SELECT senet_id::text, installment_seq_no::int, due_date::text, amount_try::numeric(18,2)::text, custody_status::text
             FROM public.promissory_senet_note WHERE tenant_id = $1::uuid ORDER BY due_date ASC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ pos_trx_id: string; bank_terminal_id: string; gross_swipe_amt_try: string; mdr_commission_pct: string; expected_valor_date: string; chargeback_case_status: string }>(
          `SELECT pos_trx_id::text, bank_terminal_id, gross_swipe_amt_try::numeric(18,2)::text, mdr_commission_pct::numeric(6,4)::text, expected_valor_date::text, COALESCE(chargeback_case_status::text, 'NONE') AS chargeback_case_status
             FROM public.bank_pos_valor_settlement WHERE tenant_id = $1::uuid ORDER BY expected_valor_date DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ audit_custody_id: string; record_type: string; loan_item_barcode: string; cleared_at: string | null }>(
          `SELECT audit_custody_id::text, record_type::text, COALESCE(loan_item_barcode, 'N/A') AS loan_item_barcode, cleared_at::text
             FROM public.hk_demirbas_and_loan_custody WHERE tenant_id = $1::uuid LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ sample_qr_code: string; meal_period: string; fridge_location_code: string; locked_by_med01_alert: boolean }>(
          `SELECT sample_qr_code, meal_period::text, fridge_location_code, locked_by_med01_alert
             FROM public.haccp_witness_sample_72h WHERE tenant_id = $1::uuid ORDER BY collected_at DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ breakdown_id: string; input_weight_kg: string; trim_waste_weight_kg: string }>(
          `SELECT breakdown_id::text,
                  COALESCE(input_weight_kg, 0)::numeric(12,3)::text AS input_weight_kg,
                  COALESCE(trim_waste_weight_kg, 0)::numeric(12,3)::text AS trim_waste_weight_kg
             FROM public.butchery_carcass_breakdown
            WHERE tenant_id = $1::uuid
            ORDER BY executed_at DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{
          dossier_number: string;
          patient_full_name: string;
          country_of_residence: string;
          completed_sessions: number;
          insurer_gop_status: string;
          exempt_kdv_rev_try: string;
          doc_pass_status: string;
        }>(
          `SELECT COALESCE(d.dossier_id::text, MIN(f.ftr_session_id::text)) AS dossier_number,
                  COALESCE(
                    NULLIF(TRIM(COALESCE(MAX(gp.first_name), '') || ' ' || COALESCE(MAX(gp.last_name), '')), ''),
                    'ICD-10 ' || COALESCE(MAX(f.icd10_diagnosis_code), 'UNSPECIFIED')
                  ) AS patient_full_name,
                  COALESCE(
                    NULLIF(TRIM(MAX(d.citizenship_country)), ''),
                    NULLIF(TRIM(MAX(gp.citizenship_country)), ''),
                    'UNKNOWN'
                  ) AS country_of_residence,
                  COUNT(DISTINCT f.ftr_session_id)::int AS completed_sessions,
                  COALESCE(MAX(f.hbys_external_sync_ref), 'PENDING') AS insurer_gop_status,
                  COALESCE(SUM(CASE WHEN fle.entry_direction = 'D' THEN fle.gross_amount_try ELSE 0 END), 0)::numeric(18,2)::text AS exempt_kdv_rev_try,
                  CASE
                    WHEN BOOL_AND(d.dossier_id IS NOT NULL AND d.physician_approved_by IS NOT NULL AND d.auditor_approved_by IS NOT NULL AND d.passport_no IS NOT NULL AND d.entry_stamp_scan_uri IS NOT NULL)
                      THEN 'VERIFIED'
                    ELSE 'INCOMPLETE'
                  END AS doc_pass_status
             FROM public.ftr_clinical_cure_session f
             LEFT JOIN public.golden_profile gp ON gp.profile_id = f.patient_profile_id AND gp.tenant_id = f.tenant_id
             LEFT JOIN public.health_tourism_exemption_dossier d ON d.patient_profile_id = f.patient_profile_id AND d.tenant_id = f.tenant_id
             LEFT JOIN public.folio_ledger_entry fle ON fle.folio_window_id = COALESCE(d.folio_window_id, f.routed_folio_window_id) AND fle.tenant_id = f.tenant_id
            WHERE f.tenant_id = $1::uuid
            GROUP BY d.dossier_id, f.patient_profile_id
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ custody_session_id: string; child_name: string; age_zone_code: string; guardian_verified: boolean; custody_state: string; session_date: string }>(
          `SELECT k.custody_session_id::text,
                  COALESCE(
                    NULLIF(TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')), ''),
                    'Zone ' || k.age_zone_code::text
                  ) AS child_name,
                  k.age_zone_code::text,
                  (k.drop_off_guardian_id IS NOT NULL) AS guardian_verified,
                  k.custody_state::text,
                  k.checked_in_at::date::text AS session_date
             FROM public.kids_club_custody_session k
             LEFT JOIN public.golden_profile gp ON gp.profile_id = k.child_profile_id AND gp.tenant_id = k.tenant_id
            WHERE k.tenant_id = $1::uuid
            ORDER BY k.checked_in_at DESC
            LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ lot_id: string; vendor_brand_name: string; expiry_date_skt: string; qty_on_hand_stock_uom: string; lot_purchase_unit_cost: string }>(
          `SELECT lot_id::text, COALESCE(vendor_brand_name, 'SUPPLIER') AS vendor_brand_name, expiry_date_skt::text, qty_on_hand_stock_uom::numeric(18,3)::text, lot_purchase_unit_cost::numeric(18,4)::text
             FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid ORDER BY expiry_date_skt ASC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ employee_id: string; full_name: string; role_code: string; ytd_overtime_hours: string; denklestirme_bank_hours: string; employment_status: string }>(
          `SELECT employee_id::text, full_name, role_code, COALESCE(ytd_overtime_hours, 0)::numeric(8,2)::text AS ytd_overtime_hours, COALESCE(denklestirme_bank_hours, 0)::numeric(8,2)::text AS denklestirme_bank_hours, employment_status::text
             FROM public.hr_employee_operational_card WHERE tenant_id = $1::uuid LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ shift_id: string; shift_date: string; net_working_hours: string; is_night_shift: boolean; shuttle_route_code: string }>(
          `SELECT shift_id::text, shift_date::text, net_working_hours::numeric(6,2)::text, is_night_shift, COALESCE(shuttle_route_code, 'CAMPUS') AS shuttle_route_code
             FROM public.hr_shift_roster_assignment WHERE tenant_id = $1::uuid ORDER BY shift_date DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ sec_record_id: string; record_type: string; campus_zone_code: string; occurred_at: string }>(
          `SELECT sec_record_id::text, record_type::text, campus_zone_code, occurred_at::text
             FROM public.security_incident_and_patrol_log WHERE tenant_id = $1::uuid ORDER BY occurred_at DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ manifest_id: string; transport_type: string; vehicle_plate: string; uetds_transmission_ref: string; kumanya_lunchbox_count: number; departure_date: string }>(
          `SELECT manifest_id::text, transport_type::text, vehicle_plate, COALESCE(uetds_transmission_ref, 'PENDING') AS uetds_transmission_ref, COALESCE(kumanya_lunchbox_count, 0)::int AS kumanya_lunchbox_count, scheduled_departure_ts::date::text AS departure_date
             FROM public.transport_shuttle_manifest WHERE tenant_id = $1::uuid ORDER BY scheduled_departure_ts DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ eng_log_id: string; business_date: string; loop_type: string; lab_legionella_cfu_l: string; electricity_kwh: string; sorted_waste_kg: string }>(
          `SELECT eng_log_id::text, business_date::text, loop_type::text, COALESCE(lab_legionella_cfu_l, 0)::numeric(10,2)::text AS lab_legionella_cfu_l, COALESCE(electricity_kwh, 0)::numeric(14,2)::text AS electricity_kwh, COALESCE(sorted_waste_kg, 0)::numeric(12,2)::text AS sorted_waste_kg
             FROM public.engineering_legionella_and_energy_log WHERE tenant_id = $1::uuid ORDER BY business_date DESC LIMIT 50`,
          [tenantUuid],
        ),
        client.query<{ export_id: string; schema_version: string; total_records_count: number; transmission_status: string }>(
          `SELECT export_id::text, schema_version, total_records_count::int, transmission_status::text
             FROM public.structural_export_audit_log WHERE tenant_id = $1::uuid ORDER BY created_at DESC LIMIT 50`,
          [tenantUuid],
        ),
      ]);

      const spaTotalSessions = Math.max(1, spaRowsRes.rows.reduce((s, r) => s + toSafeInt(r.sessions_cnt), 0));
      const spaTotalRevDec = new Decimal(toFixedMoneyString(spaRow?.spa_rev));

      const customRowsByReportCode: Record<string, Array<Record<string, string | number | boolean>>> = {
        'RPT-03': folioRowsRes.rows.map((r) => ({
          trxCode: r.trx_code,
          direction: r.direction,
          grossAmountTry: `${toFixedMoneyString(r.gross_try)} TRY`,
          kdvAmountTry: `${toFixedMoneyString(r.kdv_try)} TRY`,
          konaklamaTaxTry: `${toFixedMoneyString(r.kv_try)} TRY`,
        })),
        'RPT-04': resMasterRowsRes.rows.map((r) => ({
          pnrCode: r.pnr_code,
          channelSource: r.channel_source_code,
          arrivalDate: r.arrival_date,
          departureDate: r.departure_date,
          status: r.reservation_status,
        })),
        'RPT-05': stayRowsRes.rows.map((r) => ({
          stayId: r.stay_id,
          unitNumber: r.unit_number,
          arrivalDate: r.arrival_date,
          departureDate: r.departure_date,
          occupantStatus: r.occupant_status,
        })),
        'RPT-06': beoRowsRes.rows.map((r) => ({
          beoNumber: r.beo_number,
          expectedPax: toSafeInt(r.expected_pax),
          guaranteedPax: toSafeInt(r.guaranteed_pax),
          billedPax: toSafeInt(r.billed_pax),
          ddrRateTry: `${toFixedMoneyString(r.ddr_per_person_rate)} TRY`,
        })),
        'RPT-07': cariRowsRes.rows.map((r) => ({
          arpCode: r.logo_arp_code,
          legalTitle: r.legal_title,
          accountType: r.account_type,
          currency: r.contract_currency,
          creditLimitTry: `${toFixedMoneyString(r.city_ledger_credit_limit)} TRY`,
        })),
        'RPT-08': tsRowsRes.rows.map((r) => ({
          contractId: r.contract_id,
          legalRegime: r.legal_regime,
          periodNights: r.period_nights,
          status: r.status,
        })),
        'RPT-09': senetRowsRes.rows.map((r) => ({
          senetId: r.senet_id,
          installmentSeq: toSafeInt(r.installment_seq_no),
          dueDate: r.due_date,
          amountTry: `${toFixedMoneyString(r.amount_try)} TRY`,
          custodyStatus: r.custody_status,
        })),
        'RPT-10': outboxRowsRes.rows.map((r) => ({
          outboxId: r.outbox_id,
          targetSystem: r.target_system,
          deliveryStatus: r.delivery_status,
        })),
        'RPT-11': outboxRowsRes.rows
          .filter((r) => r.target_system.toUpperCase().includes('KBS'))
          .map((r) => ({
            outboxId: r.outbox_id,
            targetSystem: r.target_system,
            deliveryStatus: r.delivery_status,
          })),
        'RPT-12': valorRowsRes.rows.map((r) => ({
          posTrxId: r.pos_trx_id,
          bankTerminalId: r.bank_terminal_id,
          grossSwipeTry: `${toFixedMoneyString(r.gross_swipe_amt_try)} TRY`,
          mdrCommissionPct: `${r.mdr_commission_pct}%`,
          expectedValorDate: r.expected_valor_date,
          chargebackStatus: r.chargeback_case_status,
        })),
        'RPT-13': folioRowsRes.rows.map((r) => ({
          trxCode: r.trx_code,
          direction: r.direction,
          intercompanyGrossTry: `${toFixedMoneyString(r.gross_try)} TRY`,
        })),
        'RPT-14': hkRowsRes.rows.map((r) => ({
          attendantName: r.attendant_id,
          roomsCleanedCount: toSafeInt(r.rooms_cleaned),
          completedEffortCredits: r.effort_credits,
          shiftCapCredits: 18,
          productivityPct: new Decimal(r.effort_credits).dividedBy(18).times(100).toFixed(2),
          sleepSkipDiscrepancy: r.discrepancies_cnt > 0 ? `${r.discrepancies_cnt} FLAGGED` : 'NONE',
        })),
        'RPT-15': demirbasRowsRes.rows.map((r) => ({
          auditCustodyId: r.audit_custody_id,
          recordType: r.record_type,
          loanItemBarcode: r.loan_item_barcode,
          status: r.cleared_at ? 'CLEARED' : 'OPEN_CUSTODY',
        })),
        'RPT-16': cmmsRowsRes.rows.map((r) => ({
          workOrderId: r.wo_id,
          priorityLevel: r.priority,
          status: r.status,
        })),
        'RPT-18': posRowsRes.rows.map((r) => ({
          checkId: r.check_id,
          tableCode: r.table_code,
          voluntaryTipTry: `${toFixedMoneyString(r.tip_try)} TRY`,
          status: r.status,
        })),
        'RPT-19': posRowsRes.rows.map((r) => ({
          checkId: r.check_id,
          outletTable: r.table_code,
          settlementStatus: r.status,
        })),
        'RPT-20': [
          ...butcheryRowsRes.rows.map((r) => {
            const grossDec = new Decimal(toFixedMoneyString(r.input_weight_kg));
            const wasteDec = new Decimal(toFixedMoneyString(r.trim_waste_weight_kg));
            const usableDec = Decimal.max(new Decimal(0), grossDec.minus(wasteDec));
            const ratioPct = grossDec.gt(0) ? usableDec.dividedBy(grossDec).times(100).toFixed(2) : '0.00';
            return {
              batchCode: r.breakdown_id,
              description: 'Butchery Carcass Breakdown',
              grossWeightKg: grossDec.toFixed(2),
              usableYieldKg: usableDec.toFixed(2),
              yieldRatioPct: `${ratioPct}%`,
              haccpSampleStatus: 'CARCASS_YIELD_RECORDED',
            };
          }),
          ...haccpRowsRes.rows.map((r) => ({
            batchCode: r.sample_qr_code,
            description: `HACCP ${r.meal_period} (${r.fridge_location_code})`,
            grossWeightKg: 'N/A',
            usableYieldKg: 'N/A',
            yieldRatioPct: 'N/A',
            haccpSampleStatus: r.locked_by_med01_alert ? 'LOCKED_MED01_ALERT' : 'SEALED_72H_4C',
          })),
        ],
        'RPT-21': spaRowsRes.rows.map((r) => {
          const directRevDec = new Decimal(toFixedMoneyString(r.service_rev_try));
          const shareRev = directRevDec.gt(0)
            ? directRevDec
            : spaTotalRevDec.times(toSafeInt(r.sessions_cnt)).dividedBy(spaTotalSessions);
          const avgShiftHours =
            hrShiftRowsRes.rows.length > 0
              ? hrShiftRowsRes.rows
                  .reduce((acc, s) => acc.plus(new Decimal(s.net_working_hours || '8')), new Decimal(0))
                  .dividedBy(hrShiftRowsRes.rows.length)
              : new Decimal(8);
          const shiftWindowMinutes = Decimal.max(new Decimal(60), avgShiftHours.times(60));
          const utilPct = new Decimal(toSafeInt(r.total_minutes))
            .dividedBy(shiftWindowMinutes)
            .times(100)
            .toFixed(2);
          const commissionRate = new Decimal(r.therapist_commission_rate || '0.10');
          return {
            resourceCode: r.resource_code,
            resourceName: `Thermal Suite ${r.resource_code}`,
            bookedHoursOrTurns: toSafeInt(r.sessions_cnt),
            utilizationRatePct: `${utilPct}%`,
            serviceRevenueTry: `${shareRev.toFixed(2)} TRY`,
            therapistCommissionTry: `${shareRev.times(commissionRate).toFixed(2)} TRY`,
            turnaroundDurationMins: toSafeInt(r.avg_turnaround_mins),
          };
        }),
        'RPT-22': ftrRowsRes.rows.map((r) => ({
          dossierNumber: r.dossier_number,
          patientFullName: r.patient_full_name,
          countryOfResidence: r.country_of_residence,
          ftrCompletedSessions: toSafeInt(r.completed_sessions),
          insurerGopStatus: r.insurer_gop_status,
          exemptKdv325RevenueTry: `${toFixedMoneyString(r.exempt_kdv_rev_try)} TRY`,
          statutory8DocPass: r.doc_pass_status,
        })),
        'RPT-23': kidsRowsRes.rows.map((r, idx) => {
          const sameDateRows = kidsRowsRes.rows.filter((k) => k.session_date === r.session_date);
          const posInDate = sameDateRows.findIndex((k) => k.custody_session_id === r.custody_session_id);
          const dateKumanya = shuttleRowsRes.rows
            .filter((s) => s.departure_date === r.session_date)
            .reduce((sum, s) => sum + toSafeInt(s.kumanya_lunchbox_count), 0);
          const perRowKumanya =
            sameDateRows.length > 0
              ? Math.floor(dateKumanya / sameDateRows.length) +
                (posInDate >= 0 && posInDate < dateKumanya % sameDateRows.length ? 1 : 0)
              : idx === 0
                ? dateKumanya
                : 0;
          return {
            sessionOrAssetCode: r.custody_session_id,
            childOrParticipant: r.child_name,
            ageZoneMonths: r.age_zone_code,
            guardianWaiverSigned: r.guardian_verified ? 'SIGNED' : 'PENDING',
            custodyOrRentalStatus: r.custody_state,
            kumanyaBoxIssued: perRowKumanya > 0 ? `${perRowKumanya} ISSUED` : 'NONE',
          };
        }),
        'RPT-24': poRowsRes.rows.map((r) => ({
          poNumber: r.po_number,
          supplierName: r.supplier_name,
          poValueTry: `${toFixedMoneyString(r.po_value_try)} TRY`,
          threeQuoteNpvSavingsTry: `${toFixedMoneyString(r.npv_savings_try)} TRY`,
          receivingScaleVariancePct: `${r.scale_variance_pct}%`,
          threeWayMatchStatus: r.match_status,
        })),
        'RPT-25': wmsLotRowsRes.rows.map((r) => ({
          lotId: r.lot_id,
          vendorBrand: r.vendor_brand_name,
          expiryDateSkt: r.expiry_date_skt,
          qtyOnHand: r.qty_on_hand_stock_uom,
          unitCostTry: `${toFixedMoneyString(r.lot_purchase_unit_cost)} TRY`,
        })),
        'RPT-26': hrEmpRowsRes.rows.map((r) => ({
          employeeId: r.employee_id,
          fullName: r.full_name,
          roleCode: r.role_code,
          ytdOvertimeHours: r.ytd_overtime_hours,
          denklestirmeBankHours: r.denklestirme_bank_hours,
          status: r.employment_status,
        })),
        'RPT-27': hrShiftRowsRes.rows.map((r) => ({
          shiftId: r.shift_id,
          shiftDate: r.shift_date,
          netWorkingHours: r.net_working_hours,
          isNightShift: r.is_night_shift,
          shuttleRoute: r.shuttle_route_code,
        })),
        'RPT-28': secRowsRes.rows.map((r) => ({
          secRecordId: r.sec_record_id,
          recordType: r.record_type,
          campusZoneCode: r.campus_zone_code,
          occurredAt: r.occurred_at,
        })),
        'RPT-29': shuttleRowsRes.rows.map((r) => ({
          manifestId: r.manifest_id,
          transportType: r.transport_type,
          vehiclePlate: r.vehicle_plate,
          uetdsRef: r.uetds_transmission_ref,
          kumanyaCount: toSafeInt(r.kumanya_lunchbox_count),
        })),
        'RPT-30': engLogRowsRes.rows.map((r) => ({
          engLogId: r.eng_log_id,
          businessDate: r.business_date,
          loopType: r.loop_type,
          legionellaCfuL: r.lab_legionella_cfu_l,
          electricityKwh: r.electricity_kwh,
          sortedWasteKg: r.sorted_waste_kg,
        })),
        'RPT-31': exportRowsRes.rows.map((r) => ({
          exportId: r.export_id,
          schemaVersion: r.schema_version,
          recordsCount: toSafeInt(r.total_records_count),
          transmissionStatus: r.transmission_status,
        })),
        'RPT-32': folioRowsRes.rows.map((r) => ({
          trxCode: r.trx_code,
          direction: r.direction,
          consolidatedGrossTry: `${toFixedMoneyString(r.gross_try)} TRY`,
        })),
      };

      const { konaklamaPct } = await resolveStatutoryTaxRatesTx(client, tenantUuid, businessDate, true);
      const statutoryKvRateDecimal = konaklamaPct / 100;

      return {
        physicalRoomsCount,
        oooRoomsCount,
        oosRoomsCount,
        soldRoomNights: soldNights,
        netRoomRevenueTry: netRoomRevStr,
        totalNetRevenueTry: totalNetRevStr,
        departmentalProfitTry: deptProfitStr,
        undistributedOperatingExpensesTry: undistribExpStr,
        totalFolioDebitTry: toFixedMoneyString(folioRow?.total_debit),
        totalFolioCreditTry: toFixedMoneyString(folioRow?.total_credit),
        budgetOccupancyPct,
        budgetAdrTry,
        budgetTotalRevenueTry,
        budgetGopTry,
        stlyOccupancyPct,
        stlyAdrTry,
        stlyTotalRevenueTry,
        stlyGopTry,
        kbsPendingCount: toSafeInt(stayRow?.kbs_pending),
        kbsSubmittedCount: toSafeInt(stayRow?.kbs_submitted),
        openPosChecksCount: toSafeInt(posRow?.open_checks),
        posNetRevenueTry: toFixedMoneyString(posRow?.pos_net_rev),
        expiringFefoLotsCount: toSafeInt(wmsRow?.expiring_lots),
        spaAppointmentsCount: toSafeInt(spaRow?.spa_cnt),
        spaRevenueTry: toFixedMoneyString(spaRow?.spa_rev),
        activeDevremulkContractsCount: toSafeInt(tsRow?.active_cnt),
        rescindedCaymaContractsCount: toSafeInt(tsRow?.cayma_cnt),
        overdueSenetCount: toSafeInt(senetRow?.overdue_cnt),
        openCmmsWorkOrdersCount: toSafeInt(cmmsRow?.open_wo),
        electricityKwh: elecKwh,
        waterLiters,
        geothermalMwh,
        historicalDailyRows,
        forecastHorizonRows,
        segmentMixRows,
        auditTrailRows,
        customRowsByReportCode,
        statutoryKvRateDecimal,
        ...(naRow
          ? {
              customSummaryByReportCode: {
                'RPT-02': {
                  guestLedgerBalanceTry: `${toFixedMoneyString(naRow.guest_bal)} TRY`,
                  cityLedgerBalanceTry: `${toFixedMoneyString(naRow.city_bal)} TRY`,
                  depositLedgerBalanceTry: `${toFixedMoneyString(naRow.deposit_bal)} TRY`,
                },
              },
            }
          : {}),
      };
    };

    if (hasWithTenantTransaction(db)) {
      return db.withTenantTransaction(tenantUuid, runQueries);
    }
    return runQueries(db);
  }
}

export async function hydrateLiveReportDataSource(
  db: DatabaseQueryClient | SqlQueryDriver,
  tenantUuid: string,
  businessDate: string,
): Promise<LiveResortReportSqlSnapshot> {
  const hydrator = new LiveReportSqlHydrator();
  return hydrator.hydrate(db, tenantUuid, businessDate);
}
