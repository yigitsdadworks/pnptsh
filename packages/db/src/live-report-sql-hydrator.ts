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
    const runQueries = async (client: DatabaseQueryClient): Promise<LiveResortReportSqlSnapshot> => {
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
               WHERE (is_revenue = TRUE OR (entry_direction = 'C' AND is_operating_expense = FALSE))
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS') OR logo_gl_account_code LIKE '600.01%')
             ), 0)::text AS net_room_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE (is_revenue = TRUE OR (entry_direction = 'C' AND is_operating_expense = FALSE))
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
             COUNT(*) FILTER (
               WHERE occupant_status IN ('IN_HOUSE', 'CHECKED_IN')
                 AND arrival_date <= $2::date
                 AND departure_date > $2::date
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
             AND b.booking_status <> 'CANCELLED'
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
             AND custody_status NOT IN ('PAID', 'SETTLED', 'CANCELLED')`,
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
             (SELECT COUNT(*) FROM public.reservation_stay_occupant rso WHERE rso.tenant_id = $1::uuid AND rso.arrival_date <= d.dt AND rso.departure_date > d.dt AND rso.occupant_status IN ('IN_HOUSE', 'CHECKED_IN', 'CHECKED_OUT'))::int AS sold_rooms,
             COALESCE((
               SELECT SUM(fle.net_amount_try)
               FROM public.folio_ledger_entry fle
               WHERE fle.tenant_id = $1::uuid
                 AND fle.business_date = d.dt
                 AND (fle.is_revenue = TRUE OR (fle.entry_direction = 'C' AND fle.is_operating_expense = FALSE))
                 AND fle.reverses_entry_id IS NULL
                 AND (fle.usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS') OR fle.logo_gl_account_code LIKE '600.01%')
             ), 0)::numeric(18,2)::text AS net_room_rev,
             COALESCE((
               SELECT SUM(fle.net_amount_try)
               FROM public.folio_ledger_entry fle
               WHERE fle.tenant_id = $1::uuid
                 AND fle.business_date = d.dt
                 AND (fle.is_revenue = TRUE OR (fle.entry_direction = 'C' AND fle.is_operating_expense = FALSE))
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
             (SELECT COUNT(*)
              FROM public.reservation_stay_occupant rso
              WHERE rso.tenant_id = $1::uuid
                AND rso.arrival_date <= ($2::date - INTERVAL '1 year')::date
                AND rso.departure_date > ($2::date - INTERVAL '1 year')::date
                AND rso.occupant_status IN ('IN_HOUSE', 'CHECKED_IN', 'CHECKED_OUT'))::text AS stly_sold_rooms,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE (is_revenue = TRUE OR (entry_direction = 'C' AND is_operating_expense = FALSE))
                 AND reverses_entry_id IS NULL
                 AND (usali_schedule_code IN ('SCH-01-ROOMS', 'USALI_01_ROOMS') OR logo_gl_account_code LIKE '600.01%')
             ), 0)::text AS stly_net_room_rev,
             COALESCE(SUM(net_amount_try) FILTER (
               WHERE (is_revenue = TRUE OR (entry_direction = 'C' AND is_operating_expense = FALSE))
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
            AND (fle.is_revenue = TRUE OR (fle.entry_direction = 'C' AND fle.is_operating_expense = FALSE))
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
      const elecKwh = Number(elecKwhDec.toFixed(2));
      const waterLiters = Number(waterLitersDec.toFixed(2));
      const geothermalMwh = Number(geoM3Dec.dividedBy(new Decimal('20')).toFixed(4));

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
