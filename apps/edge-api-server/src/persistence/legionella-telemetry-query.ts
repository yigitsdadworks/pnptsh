import type { SqlQueryDriver } from '@panoptesh/db';

export interface LegionellaLoopLogEntry {
  readonly eng_log_id: string;
  readonly business_date: string;
  readonly loop_type: string;
  readonly loop_code: string | null;
  readonly boiler_or_source_temp_c: string | null;
  readonly return_loop_temp_c: string | null;
  readonly lab_legionella_cfu_l: number | null;
  readonly recorded_at: string | null;
}

export interface PoolWaterQualityLogEntry {
  readonly water_log_id: string;
  readonly basin_code: string;
  readonly basin_regime_type: string;
  readonly water_temp_celsius: string;
  readonly ph_value: string;
  readonly free_chlorine_ppm: string | null;
  readonly combined_chlorine_ppm: string;
  readonly orp_mv: number;
  readonly tested_at: string;
}

export interface LegionellaWorkOrderSummary {
  readonly wo_id: string;
  readonly wo_priority: string;
  readonly wo_status: string;
  readonly issue_description: string | null;
}

export interface LegionellaComplianceAlert {
  readonly source: 'LEGIONELLA_LOOP' | 'POOL_WATER_QUALITY';
  readonly recordId: string;
  readonly locationCode: string;
  readonly metric: string;
  readonly measuredValue: number;
  readonly threshold: string;
  readonly severity: 'ALERT';
}

export interface LiveLegionellaTelemetryResult {
  readonly status: 'COMPLIANT' | 'ALERT' | 'NO_TELEMETRY_RECORDED';
  readonly secondaryGeothermalSupplyTempC: string | null;
  readonly secondaryGeothermalReturnTempC: string | null;
  readonly latestBasinCode: string | null;
  readonly latestBasinTempC: string | null;
  readonly latestPhValue: string | null;
  readonly latestFreeChlorinePpm: string | null;
  readonly statutoryFiftyDegreeCompliance: boolean | null;
  readonly legionellaRiskLevel: 'SAFE_COMPLIANT' | 'ALERT' | 'NO_DATA';
  readonly autoThermalFlushRequired: boolean;
  readonly alerts: readonly LegionellaComplianceAlert[];
  readonly legionellaLoopLogs: readonly LegionellaLoopLogEntry[];
  readonly waterQualityLogs: readonly PoolWaterQualityLogEntry[];
  readonly openWorkOrders: readonly LegionellaWorkOrderSummary[];
}

/**
 * Queries real geothermal Legionella loop measurements and pool water quality
 * telemetry from PostgreSQL and computes statutory compliance & alerts without
 * hardcoded sensor stubs.
 */
export async function queryLiveLegionellaTelemetry(
  pgDriver: SqlQueryDriver,
  tenantUuid: string,
): Promise<LiveLegionellaTelemetryResult> {
  return pgDriver.withTenantTransaction(tenantUuid, async (c) => {
    const [loopsRes, waterRes, wosRes] = await Promise.all([
      c.query<LegionellaLoopLogEntry>(
        `SELECT eng_log_id::text,
                business_date::text,
                loop_type,
                loop_code,
                boiler_or_source_temp_c::text,
                return_loop_temp_c::text,
                lab_legionella_cfu_l,
                recorded_at::text
         FROM public.engineering_legionella_and_energy_log
         WHERE tenant_id = $1::uuid
           AND (
             boiler_or_source_temp_c IS NOT NULL
             OR return_loop_temp_c IS NOT NULL
             OR lab_legionella_cfu_l IS NOT NULL
           )
         ORDER BY recorded_at DESC NULLS LAST, business_date DESC
         LIMIT 50`,
        [tenantUuid],
      ),
      c.query<PoolWaterQualityLogEntry>(
        `SELECT water_log_id::text,
                basin_code,
                basin_regime_type,
                water_temp_celsius::text,
                ph_value::text,
                free_chlorine_ppm::text,
                combined_chlorine_ppm::text,
                orp_mv,
                tested_at::text
         FROM public.pool_thermal_water_quality_log
         WHERE tenant_id = $1::uuid
         ORDER BY tested_at DESC
         LIMIT 50`,
        [tenantUuid],
      ),
      c.query<LegionellaWorkOrderSummary>(
        `SELECT wo_id::text, wo_priority, wo_status, issue_description
         FROM public.cmms_engineering_work_order
         WHERE tenant_id = $1::uuid
         ORDER BY wo_id DESC
         LIMIT 50`,
        [tenantUuid],
      ),
    ]);

    const alerts: LegionellaComplianceAlert[] = [];

    // Evaluate the latest reading per distinct geothermal loop so remediated
    // historical flushes clear once a subsequent compliant measurement arrives.
    const seenLoops = new Set<string>();
    for (const loop of loopsRes.rows) {
      const loopKey = `${loop.loop_type}:${loop.loop_code ?? 'DEFAULT'}`;
      if (seenLoops.has(loopKey)) continue;
      seenLoops.add(loopKey);

      if (loop.return_loop_temp_c !== null) {
        const retTemp = Number(loop.return_loop_temp_c);
        if (Number.isFinite(retTemp) && retTemp < 50.0) {
          alerts.push({
            source: 'LEGIONELLA_LOOP',
            recordId: loop.eng_log_id,
            locationCode: loop.loop_code ?? loop.loop_type,
            metric: 'return_loop_temp_c',
            measuredValue: retTemp,
            threshold: '>= 50.0 C',
            severity: 'ALERT',
          });
        }
      }
      if (loop.lab_legionella_cfu_l !== null && loop.lab_legionella_cfu_l > 0) {
        alerts.push({
          source: 'LEGIONELLA_LOOP',
          recordId: loop.eng_log_id,
          locationCode: loop.loop_code ?? loop.loop_type,
          metric: 'lab_legionella_cfu_l',
          measuredValue: loop.lab_legionella_cfu_l,
          threshold: '0 CFU/L',
          severity: 'ALERT',
        });
      }
    }

    // Evaluate latest reading per pool/thermal basin against statutory ranges.
    const seenBasins = new Set<string>();
    for (const water of waterRes.rows) {
      if (seenBasins.has(water.basin_code)) continue;
      seenBasins.add(water.basin_code);

      const basinTemp = Number(water.water_temp_celsius);
      if (Number.isFinite(basinTemp) && (basinTemp < 15.0 || basinTemp > 44.0)) {
        alerts.push({
          source: 'POOL_WATER_QUALITY',
          recordId: water.water_log_id,
          locationCode: water.basin_code,
          metric: 'water_temp_celsius',
          measuredValue: basinTemp,
          threshold: '15.0 - 44.0 C',
          severity: 'ALERT',
        });
      }
      const ph = Number(water.ph_value);
      if (Number.isFinite(ph) && (ph < 6.5 || ph > 7.8)) {
        alerts.push({
          source: 'POOL_WATER_QUALITY',
          recordId: water.water_log_id,
          locationCode: water.basin_code,
          metric: 'ph_value',
          measuredValue: ph,
          threshold: '6.5 - 7.8 pH',
          severity: 'ALERT',
        });
      }
      if (water.free_chlorine_ppm !== null) {
        const cl = Number(water.free_chlorine_ppm);
        if (Number.isFinite(cl) && (cl < 0.5 || cl > 3.0)) {
          alerts.push({
            source: 'POOL_WATER_QUALITY',
            recordId: water.water_log_id,
            locationCode: water.basin_code,
            metric: 'free_chlorine_ppm',
            measuredValue: cl,
            threshold: '0.5 - 3.0 ppm',
            severity: 'ALERT',
          });
        }
      }
    }

    const latestLoop = loopsRes.rows[0] ?? null;
    const latestWater = waterRes.rows[0] ?? null;
    const hasTelemetry = loopsRes.rows.length > 0 || waterRes.rows.length > 0;
    const loopViolations = alerts.filter((a) => a.source === 'LEGIONELLA_LOOP');
    const status: LiveLegionellaTelemetryResult['status'] = !hasTelemetry
      ? 'NO_TELEMETRY_RECORDED'
      : alerts.length > 0
        ? 'ALERT'
        : 'COMPLIANT';

    return {
      status,
      secondaryGeothermalSupplyTempC: latestLoop?.boiler_or_source_temp_c ?? null,
      secondaryGeothermalReturnTempC: latestLoop?.return_loop_temp_c ?? null,
      latestBasinCode: latestWater?.basin_code ?? null,
      latestBasinTempC: latestWater?.water_temp_celsius ?? null,
      latestPhValue: latestWater?.ph_value ?? null,
      latestFreeChlorinePpm: latestWater?.free_chlorine_ppm ?? null,
      statutoryFiftyDegreeCompliance:
        loopsRes.rows.length > 0 ? loopViolations.length === 0 : null,
      legionellaRiskLevel: !hasTelemetry
        ? 'NO_DATA'
        : alerts.length > 0
          ? 'ALERT'
          : 'SAFE_COMPLIANT',
      autoThermalFlushRequired: alerts.length > 0,
      alerts,
      legionellaLoopLogs: loopsRes.rows,
      waterQualityLogs: waterRes.rows,
      openWorkOrders: wosRes.rows,
    };
  });
}
