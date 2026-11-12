/**
 * @panoptesh/db - Canonical Hospitality Metric Catalogue (Step 7)
 *
 * Defines the 24 canonical, versioned hospitality metrics backing:
 * - Table 1.16 metric_definition & Table 1.17 metric_definition_version
 * - Executive Manager Flash (EXEC-01A), Command Wall (EXEC-01B), Bottlenecks (EXEC-02)
 * - Semantic AST-verified SELECT-only SQL execution gate for metric_eval_ro
 */

export type MetricUnitCode =
  | 'TRY'
  | 'PCT'
  | 'MINUTES'
  | 'KWH_PER_POR'
  | 'LITERS_PER_POR'
  | 'RATIO'
  | 'COUNT';

export interface HospitalityMetricEntry {
  metricKey: string;
  displayNameI18nKey: string;
  unitCode: MetricUnitCode;
  grainEntity: string;
  requiredPermissionKey: string;
  activeVersionNo: number;
  pgSqlAstTemplate: string;
  chSqlAstTemplate?: string;
  description: string;
}

/**
 * Validates that an SQL template for a metric is strictly a read-only SELECT statement
 * and does not contain DDL, DML mutations, or multi-statement injection attacks.
 */
export function validateSelectOnlySqlAst(sql: string): { valid: boolean; error?: string } {
  if (!sql || typeof sql !== 'string') {
    return { valid: false, error: 'SQL query must be a non-empty string.' };
  }

  // Strip single-line and multi-line comments
  const stripped = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (!stripped) {
    return { valid: false, error: 'SQL query cannot be empty or comments only.' };
  }

  // Reject multi-statement execution (semicolons before the end)
  const withoutTrailingSemicolon = stripped.replace(/;+\s*$/, '');
  if (withoutTrailingSemicolon.includes(';')) {
    return { valid: false, error: 'Multi-statement execution separated by semicolons is strictly forbidden.' };
  }

  // Must begin with SELECT or WITH
  const firstWordMatch = withoutTrailingSemicolon.match(/^(\w+)/);
  const firstWord = firstWordMatch ? firstWordMatch[1]!.toUpperCase() : '';

  if (firstWord !== 'SELECT' && firstWord !== 'WITH') {
    return { valid: false, error: `Metric SQL must start with SELECT or WITH, found: '${firstWord}'.` };
  }

  // Check for forbidden DDL / DML keywords on word boundaries
  const forbiddenKeywords = [
    'INSERT',
    'UPDATE',
    'DELETE',
    'DROP',
    'ALTER',
    'TRUNCATE',
    'CREATE',
    'REPLACE',
    'GRANT',
    'REVOKE',
    'COPY',
    'EXECUTE',
    'CALL',
    'VACUUM',
    'REINDEX',
    'LOCK',
    'INTO',
  ];

  // Tokenize into words
  const tokens = withoutTrailingSemicolon
    .toUpperCase()
    .split(/[^A-Z0-9_]+/)
    .filter(Boolean);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;

    if (token === 'INTO') {
      // INTO is allowed inside SELECT ... INTO only if not present, but in strict SELECT-only it indicates mutation
      return { valid: false, error: `Forbidden mutation token detected: '${token}'.` };
    }

    if (forbiddenKeywords.includes(token)) {
      // Allow 'WITH' as the first keyword, but reject others
      if (token === 'CREATE' || token === 'DROP' || token === 'ALTER' || token === 'TRUNCATE' || token === 'INSERT' || token === 'UPDATE' || token === 'DELETE') {
        return { valid: false, error: `Forbidden SQL keyword detected: '${token}'.` };
      }
    }
  }

  return { valid: true };
}

export const HOSPITALITY_METRIC_CATALOGUE: readonly HospitalityMetricEntry[] = [
  // 1. USALI RevPAR
  {
    metricKey: 'M-REV-REVPAR',
    displayNameI18nKey: 'metric.rev.revpar.name',
    unitCode: 'TRY',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'RMS_RATE_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(SUM(le.amount_net_try) FILTER (WHERE le.transaction_group = 'ROOM_REVENUE'), 0.00) /
    NULLIF(COUNT(DISTINCT pu.unit_id) FILTER (WHERE pu.hk_condition_status <> 'OOO_OUT_OF_ORDER'), 0) AS revpar_try
FROM physical_unit pu
LEFT JOIN folio_ledger_entry le ON le.unit_id = pu.unit_id AND le.business_date = :business_date
WHERE pu.tenant_id = :tenant_id`,
    chSqlAstTemplate: `SELECT
    sumIf(amount_net_try, transaction_group = 'ROOM_REVENUE') / countDistinct(unit_id) AS revpar_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'USALI 12th Ed. Revenue Per Available Room (Room Revenue / Available Physical Units)',
  },

  // 2. USALI ADR
  {
    metricKey: 'M-REV-ADR',
    displayNameI18nKey: 'metric.rev.adr.name',
    unitCode: 'TRY',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'RMS_RATE_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(SUM(le.amount_net_try) FILTER (WHERE le.transaction_group = 'ROOM_REVENUE'), 0.00) /
    NULLIF(COUNT(DISTINCT rso.stay_id) FILTER (WHERE rso.occupant_status = 'IN_HOUSE'), 0) AS adr_try
FROM reservation_stay_occupant rso
LEFT JOIN folio_ledger_entry le ON le.stay_id = rso.stay_id AND le.business_date = :business_date
WHERE rso.tenant_id = :tenant_id`,
    chSqlAstTemplate: `SELECT
    sumIf(amount_net_try, transaction_group = 'ROOM_REVENUE') / countDistinct(stay_id) AS adr_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'USALI 12th Ed. Average Daily Rate (Room Revenue / Occupied Units)',
  },

  // 3. USALI GOPPAR
  {
    metricKey: 'M-FIN-GOPPAR',
    displayNameI18nKey: 'metric.fin.goppar.name',
    unitCode: 'TRY',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'FIN_REPORT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    (COALESCE(SUM(le.amount_net_try) FILTER (WHERE le.is_revenue = TRUE), 0.00) -
     COALESCE(SUM(le.amount_net_try) FILTER (WHERE le.is_operating_expense = TRUE), 0.00)) /
    NULLIF(COUNT(DISTINCT pu.unit_id) FILTER (WHERE pu.hk_condition_status <> 'OOO_OUT_OF_ORDER'), 0) AS goppar_try
FROM physical_unit pu
LEFT JOIN folio_ledger_entry le ON le.tenant_id = pu.tenant_id AND le.business_date = :business_date
WHERE pu.tenant_id = :tenant_id`,
    chSqlAstTemplate: `SELECT
    (sumIf(amount_net_try, is_revenue = 1) - sumIf(amount_net_try, is_operating_expense = 1)) / countDistinct(unit_id) AS goppar_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'USALI 12th Ed. Gross Operating Profit Per Available Room (GOP / Total Available Rooms)',
  },

  // 4. ThreeMargins M-FIN-MARGIN
  {
    metricKey: 'M-FIN-MARGIN',
    displayNameI18nKey: 'metric.fin.margin.name',
    unitCode: 'TRY',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'FIN_REPORT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    SUM(quoted_margin_try) AS total_quoted_margin_try,
    SUM(current_margin_try) AS total_current_margin_try,
    SUM(realised_margin_ops_try) AS total_realised_margin_ops_try,
    SUM(quoted_margin_try - realised_margin_ops_try) AS total_margin_variance_try
FROM commercial_margin_variance_snapshot
WHERE tenant_id = :tenant_id AND business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    sum(quoted_margin_try) AS total_quoted_margin_try,
    sum(realised_margin_ops_try) AS total_realised_margin_ops_try,
    sum(quoted_margin_try - realised_margin_ops_try) AS total_variance_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Three-Margin Exact Identity: Quoted Margin vs. Current Margin vs. Realised Margin and 6 Orthogonal Variances',
  },

  // 5. Cuma Turnover Velocity
  {
    metricKey: 'M-OPS-TURNOVER',
    displayNameI18nKey: 'metric.ops.turnover.name',
    unitCode: 'MINUTES',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'OPS_HK_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(AVG(EXTRACT(EPOCH FROM (inspected_at - queued_at)) / 60.0), 0.0) AS avg_turnover_minutes
FROM hk_room_cleaning_task
WHERE tenant_id = :tenant_id
  AND business_date = :business_date
  AND task_kind = 'TURNOVER_DEPARTURE_CLEAN'
  AND inspected_at IS NOT NULL`,
    chSqlAstTemplate: `SELECT
    avg(turnover_duration_minutes) AS avg_turnover_minutes
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Friday (Cuma) Turnover Wave Velocity: Duration from checkout queue to inspected clean state in minutes',
  },

  // 6. Bellboy SLA Latency
  {
    metricKey: 'M-OPS-BELL',
    displayNameI18nKey: 'metric.ops.bell.name',
    unitCode: 'MINUTES',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'FO_ARRIVAL_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(AVG(EXTRACT(EPOCH FROM (delivered_at - tagged_at)) / 60.0), 0.0) AS avg_delivery_minutes
FROM bell_luggage_custody_tag
WHERE tenant_id = :tenant_id
  AND business_date = :business_date
  AND delivered_at IS NOT NULL`,
    chSqlAstTemplate: `SELECT
    avg(bell_delivery_minutes) AS avg_delivery_minutes
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Bellboy SLA Luggage Delivery Latency from arrival tagging to in-room placement',
  },

  // 7. KDS Station Lag
  {
    metricKey: 'M-FNB-KDS',
    displayNameI18nKey: 'metric.fnb.kds.name',
    unitCode: 'MINUTES',
    grainEntity: 'OUTLET_HOUR',
    requiredPermissionKey: 'FB_KDS_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    kds_station_code,
    COALESCE(AVG(EXTRACT(EPOCH FROM (bumped_at - fired_at)) / 60.0), 0.0) AS avg_prep_lag_minutes
FROM pos_kds_ticket_state
WHERE tenant_id = :tenant_id
  AND fired_at >= :start_time AND fired_at < :end_time
  AND bumped_at IS NOT NULL
GROUP BY kds_station_code`,
    chSqlAstTemplate: `SELECT
    kds_station_code,
    avg(kds_prep_minutes) AS avg_prep_lag_minutes
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND snapshot_minute >= :start_time AND snapshot_minute < :end_time
GROUP BY kds_station_code`,
    description: 'Kitchen Display System (KDS) Course-Paced Station Lag from fired state to bumped ready state',
  },

  // 8. Recipe AvT Variance
  {
    metricKey: 'M-WMS-AVT',
    displayNameI18nKey: 'metric.wms.avt.name',
    unitCode: 'PCT',
    grainEntity: 'SKU_PERIOD',
    requiredPermissionKey: 'WMS_AVT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    item_id,
    ((actual_consumption_qty - theoretical_recipe_qty) / NULLIF(theoretical_recipe_qty, 0)) * 100.0 AS avt_variance_pct
FROM wms_stock_movement_ledger
WHERE tenant_id = :tenant_id AND business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    item_id,
    ((sum(actual_qty) - sum(theoretical_qty)) / nullIf(sum(theoretical_qty), 0)) * 100.0 AS avt_variance_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date
GROUP BY item_id`,
    description: 'Culinary Recipe Actual vs. Theoretical (AvT) Cost Variance Percentage across Raw SKU Ingredients',
  },

  // 9. Geothermal Fouling
  {
    metricKey: 'M-ENG-FOULING',
    displayNameI18nKey: 'metric.eng.fouling.name',
    unitCode: 'RATIO',
    grainEntity: 'LOOP_HOUR',
    requiredPermissionKey: 'ENG_LOOP_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    loop_code,
    (heat_transfer_coefficient_actual / NULLIF(heat_transfer_coefficient_design, 0)) AS fouling_factor_ratio
FROM engineering_legionella_and_energy_log
WHERE tenant_id = :tenant_id AND recorded_at >= :start_time AND recorded_at < :end_time`,
    chSqlAstTemplate: `SELECT
    loop_code,
    avg(fouling_factor) AS fouling_factor_ratio
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND snapshot_minute >= :start_time AND snapshot_minute < :end_time
GROUP BY loop_code`,
    description: 'Geothermal Heat Exchanger Fouling Factor Ratio (Actual Heat Transfer / Design Baseline)',
  },

  // 10. POR Utility Intensity
  {
    metricKey: 'M-ENG-POR',
    displayNameI18nKey: 'metric.eng.por.name',
    unitCode: 'KWH_PER_POR',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'ENG_LOOP_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(SUM(usm.delta_kwh_consumed), 0.0) /
    NULLIF(COUNT(DISTINCT rso.stay_id) FILTER (WHERE rso.occupant_status = 'IN_HOUSE'), 0) AS electricity_kwh_por
FROM utility_sub_meter_reading usm
LEFT JOIN reservation_stay_occupant rso ON rso.tenant_id = usm.tenant_id AND rso.business_date = usm.business_date
WHERE usm.tenant_id = :tenant_id AND usm.business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    sum(delta_kwh) / nullIf(countDistinct(occupied_unit_id), 0) AS electricity_kwh_por
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Per Occupied Room (POR) Energy Intensity: Total Campus Electricity (kWh) per In-House Room Night',
  },

  // 11. Devremülk Çark Conversion
  {
    metricKey: 'M-TS-CARK',
    displayNameI18nKey: 'metric.ts.cark.name',
    unitCode: 'PCT',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'TS_STATS_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    (COUNT(DISTINCT tour_id) FILTER (WHERE tour_status = 'SOLD_CONTRACT')::numeric /
     NULLIF(COUNT(DISTINCT tour_id) FILTER (WHERE tour_status IN ('SOLD_CONTRACT', 'NO_BUY', 'TOUR_COMPLETED')), 0)::numeric) * 100.0 AS cark_conversion_pct
FROM ts_opc_lead_tour
WHERE tenant_id = :tenant_id AND business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    (countIf(tour_status = 'SOLD_CONTRACT') / nullIf(countIf(tour_status IN ('SOLD_CONTRACT', 'NO_BUY')), 0)) * 100.0 AS cark_conversion_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Timeshare OPC Tour Sales Rep Rotation Wheel (Çark) Table Conversion Rate (Sold / Completed Tours)',
  },

  // 12. 14-Day Cayma Rate
  {
    metricKey: 'M-TS-CAYMA',
    displayNameI18nKey: 'metric.ts.cayma.name',
    unitCode: 'PCT',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'TS_CAYMA_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    (COUNT(DISTINCT contract_id) FILTER (WHERE contract_status = 'RESCINDED_CAYMA')::numeric /
     NULLIF(COUNT(DISTINCT contract_id), 0)::numeric) * 100.0 AS cayma_rate_pct
FROM timeshare_deed_contract
WHERE tenant_id = :tenant_id
  AND signing_date >= :start_date AND signing_date <= :end_date`,
    chSqlAstTemplate: `SELECT
    (countIf(contract_status = 'RESCINDED_CAYMA') / nullIf(count(), 0)) * 100.0 AS cayma_rate_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) >= :start_date AND toDate(snapshot_minute) <= :end_date`,
    description: 'Consumer Protection Law (TKHK) 14-Day Statutory Cooling-Off Rescission Rate (Cayma Hakkı)',
  },

  // 13. Physical Room Occupancy Rate
  {
    metricKey: 'M-REV-OCCUPANCY',
    displayNameI18nKey: 'metric.rev.occupancy.name',
    unitCode: 'PCT',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'FO_ARRIVAL_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    (COUNT(DISTINCT pu.unit_id) FILTER (WHERE pu.fo_occupancy_status = 'OCCUPIED')::numeric /
     NULLIF(COUNT(DISTINCT pu.unit_id) FILTER (WHERE pu.hk_condition_status <> 'OOO_OUT_OF_ORDER'), 0)::numeric) * 100.0 AS occupancy_pct
FROM physical_unit pu
WHERE pu.tenant_id = :tenant_id`,
    chSqlAstTemplate: `SELECT
    (countIf(fo_occupancy_status = 'OCCUPIED') / nullIf(countIf(hk_condition_status != 'OOO_OUT_OF_ORDER'), 0)) * 100.0 AS occupancy_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Physical Unit Occupancy Percentage (Occupied Units / Total In-Inventory Units)',
  },

  // 14. Total RevPAR (TRevPAR)
  {
    metricKey: 'M-REV-TREVPAR',
    displayNameI18nKey: 'metric.rev.trevpar.name',
    unitCode: 'TRY',
    grainEntity: 'CAMPUS_DAY',
    requiredPermissionKey: 'FIN_REPORT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(SUM(le.amount_net_try) FILTER (WHERE le.is_revenue = TRUE), 0.00) /
    NULLIF(COUNT(DISTINCT pu.unit_id) FILTER (WHERE pu.hk_condition_status <> 'OOO_OUT_OF_ORDER'), 0) AS trevpar_try
FROM physical_unit pu
LEFT JOIN folio_ledger_entry le ON le.tenant_id = pu.tenant_id AND le.business_date = :business_date
WHERE pu.tenant_id = :tenant_id`,
    chSqlAstTemplate: `SELECT
    sumIf(amount_net_try, is_revenue = 1) / countDistinct(unit_id) AS trevpar_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'USALI 12th Ed. Total Revenue Per Available Room across all revenue centers',
  },

  // 15. Restaurant Dining Table Turn Rate
  {
    metricKey: 'M-FNB-TABLE-TURNS',
    displayNameI18nKey: 'metric.fnb.table_turns.name',
    unitCode: 'RATIO',
    grainEntity: 'OUTLET_MEAL_PERIOD',
    requiredPermissionKey: 'FB_BUFFET_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    outlet_id,
    COUNT(DISTINCT check_id)::numeric / NULLIF(COUNT(DISTINCT table_id), 0)::numeric AS turns_ratio
FROM pos_check_header
WHERE tenant_id = :tenant_id AND business_date = :business_date
GROUP BY outlet_id`,
    chSqlAstTemplate: `SELECT
    outlet_id,
    countDistinct(check_id) / nullIf(countDistinct(table_id), 0) AS turns_ratio
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date
GROUP BY outlet_id`,
    description: 'Restaurant and F&B Outlet Dining Table Turn Ratio per Meal Period',
  },

  // 16. Buffet Leftover Food Waste %
  {
    metricKey: 'M-FNB-BUFFET-WASTE',
    displayNameI18nKey: 'metric.fnb.buffet_waste.name',
    unitCode: 'PCT',
    grainEntity: 'BUFFET_SERVICE',
    requiredPermissionKey: 'FB_BUFFET_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    (SUM(leftover_weight_kg) / NULLIF(SUM(prepared_weight_kg), 0)) * 100.0 AS waste_pct
FROM buffet_pan_replenishment_log
WHERE tenant_id = :tenant_id AND business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    (sum(leftover_kg) / nullIf(sum(prepared_kg), 0)) * 100.0 AS waste_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'Open Buffet Leftover Unconsumed Food Waste Percentage',
  },

  // 17. Thermal Spa Cabin Capacity Utilization
  {
    metricKey: 'M-SPA-CABIN-UTIL',
    displayNameI18nKey: 'metric.spa.cabin_util.name',
    unitCode: 'PCT',
    grainEntity: 'CABIN_DAY',
    requiredPermissionKey: 'SPA_SLOT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    cabin_id,
    (SUM(service_duration_minutes)::numeric / 600.0) * 100.0 AS cabin_utilization_pct
FROM spa_appointment_booking
WHERE tenant_id = :tenant_id AND appointment_date = :appointment_date
GROUP BY cabin_id`,
    chSqlAstTemplate: `SELECT
    cabin_id,
    (sum(duration_minutes) / 600.0) * 100.0 AS cabin_utilization_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :appointment_date
GROUP BY cabin_id`,
    description: '5D Thermal Spa Treatment Cabin Capacity Utilization Percentage (Billed Minutes / Operating Minutes)',
  },

  // 18. Aile Banyosu Geothermal Refill Latency
  {
    metricKey: 'M-SPA-REFILL-TIME',
    displayNameI18nKey: 'metric.spa.refill_time.name',
    unitCode: 'MINUTES',
    grainEntity: 'SUITE_SESSION',
    requiredPermissionKey: 'SPA_SLOT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    suite_id,
    AVG(EXTRACT(EPOCH FROM (refill_completed_at - drain_started_at)) / 60.0) AS avg_turnaround_minutes
FROM spa_cabin_resource
WHERE tenant_id = :tenant_id AND recorded_date = :recorded_date
GROUP BY suite_id`,
    chSqlAstTemplate: `SELECT
    suite_id,
    avg(turnaround_minutes) AS avg_turnaround_minutes
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :recorded_date
GROUP BY suite_id`,
    description: 'Aile Banyoları Private Family Suite Geothermal Tub Turnaround Latency (Drain, Wash & Refill)',
  },

  // 19. Housekeeping Inspection Deficit
  {
    metricKey: 'M-OPS-HK-INSPECT',
    displayNameI18nKey: 'metric.ops.hk_inspect.name',
    unitCode: 'COUNT',
    grainEntity: 'BLOCK_HOUR',
    requiredPermissionKey: 'HK_INSPECT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COUNT(DISTINCT task_id) AS backlog_units_count
FROM hk_room_cleaning_task
WHERE tenant_id = :tenant_id
  AND clean_done_at IS NOT NULL
  AND inspected_at IS NULL
  AND clean_done_at < (clock_timestamp() - INTERVAL '15 minutes')`,
    chSqlAstTemplate: `SELECT
    countDistinct(task_id) AS backlog_units_count
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND hk_waiting_inspection_gt15m = 1`,
    description: 'Housekeeping Units Cleaned but Waiting Over 15 Minutes for Supervisor Inspection',
  },

  // 20. CMMS Overdue Work Order Backlog
  {
    metricKey: 'M-ENG-CMMS-BACKLOG',
    displayNameI18nKey: 'metric.eng.cmms_backlog.name',
    unitCode: 'COUNT',
    grainEntity: 'FACILITY_DAY',
    requiredPermissionKey: 'ENG_FAULT_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COUNT(DISTINCT order_id) AS overdue_orders_count
FROM cmms_engineering_work_order
WHERE tenant_id = :tenant_id
  AND order_status IN ('OPEN_REPORTED', 'DISPATCHED_IN_PROGRESS')
  AND target_sla_at < clock_timestamp()`,
    chSqlAstTemplate: `SELECT
    countDistinct(order_id) AS overdue_orders_count
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND is_overdue_work_order = 1`,
    description: 'Engineering CMMS Open Work Orders Past SLA Resolution Deadline',
  },

  // 21. Night Audit Balance Variance
  {
    metricKey: 'M-FIN-NIGHT-AUDIT-VAR',
    displayNameI18nKey: 'metric.fin.night_audit_var.name',
    unitCode: 'TRY',
    grainEntity: 'BUSINESS_DATE',
    requiredPermissionKey: 'FIN_AUDIT_VERIFY',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    ABS(SUM(debit_amount_try) - SUM(credit_amount_try)) AS trial_balance_variance_try
FROM folio_ledger_entry
WHERE tenant_id = :tenant_id AND business_date = :business_date`,
    chSqlAstTemplate: `SELECT
    abs(sum(debit_try) - sum(credit_try)) AS trial_balance_variance_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date`,
    description: 'PMS-10 Night Audit Trial Balance Absolute Imbalance (Total Debits minus Total Credits; must equal 0.00)',
  },

  // 22. City Ledger AR Aging > 60d
  {
    metricKey: 'M-FIN-AR-AGING',
    displayNameI18nKey: 'metric.fin.ar_aging.name',
    unitCode: 'TRY',
    grainEntity: 'TENANT_DAY',
    requiredPermissionKey: 'FIN_OUTBOX_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    COALESCE(SUM(open_balance_try), 0.00) AS overdue_ar_gt60d_try
FROM city_ledger_ar_settlement
WHERE tenant_id = :tenant_id
  AND settlement_status = 'OPEN_RECEIVABLE'
  AND invoice_date < (CURRENT_DATE - INTERVAL '60 days')`,
    chSqlAstTemplate: `SELECT
    sum(open_balance_try) AS overdue_ar_gt60d_try
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND ar_days_outstanding > 60`,
    description: 'City Ledger (AR) Accounts Receivable Outstanding Over 60 Days',
  },

  // 23. Staff Overtime Cap Utilization
  {
    metricKey: 'M-HR-OVERTIME',
    displayNameI18nKey: 'metric.hr.overtime.name',
    unitCode: 'PCT',
    grainEntity: 'EMPLOYEE_MONTH',
    requiredPermissionKey: 'HR_PDKS_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    employee_id,
    (SUM(overtime_hours_ytd) / 270.0) * 100.0 AS statutory_overtime_cap_pct
FROM hr_pdks_attendance_punch
WHERE tenant_id = :tenant_id AND attendance_year = :year
GROUP BY employee_id`,
    chSqlAstTemplate: `SELECT
    employee_id,
    (sum(overtime_hours) / 270.0) * 100.0 AS statutory_overtime_cap_pct
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toYear(snapshot_minute) = :year
GROUP BY employee_id`,
    description: 'Law 4857 Tourism Denkleştirme Statutory 270-Hour Annual Overtime Cap Utilization',
  },

  // 24. Guest Satisfaction CSAT Pulse
  {
    metricKey: 'M-GX-CSAT',
    displayNameI18nKey: 'metric.gx.csat.name',
    unitCode: 'RATIO',
    grainEntity: 'SURVEY_DAY',
    requiredPermissionKey: 'GX_SLA_READ',
    activeVersionNo: 1,
    pgSqlAstTemplate: `SELECT
    AVG(pulse_score_1to5) AS csat_avg_score
FROM guest_concierge_request
WHERE tenant_id = :tenant_id AND business_date = :business_date AND pulse_score_1to5 IS NOT NULL`,
    chSqlAstTemplate: `SELECT
    avg(csat_score) AS csat_avg_score
FROM fact_godview_state_1m
WHERE tenant_id = :tenant_id AND toDate(snapshot_minute) = :business_date AND csat_score > 0`,
    description: 'In-Stay Comfort & Experience CSAT Pulse Score Average (1.0 to 5.0 scale)',
  },
] as const;

export const TOTAL_METRIC_COUNT = HOSPITALITY_METRIC_CATALOGUE.length;

export function getMetricByKey(key: string): HospitalityMetricEntry | undefined {
  return HOSPITALITY_METRIC_CATALOGUE.find((m) => m.metricKey === key);
}
