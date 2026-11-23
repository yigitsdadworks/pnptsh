/**
 * @panoptesh/db — Canonical Engineering, Legionella, Pool & Spa Repository
 * (`public.engineering_legionella_and_energy_log`, `public.pool_thermal_water_quality_log`, `public.spa_service_menu_item`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface LegionellaEnergyLogRow {
  readonly eng_log_id: string;
  readonly tenant_id: string;
  readonly business_date: string;
  readonly loop_type: string;
  readonly loop_code: string | null;
  readonly boiler_or_source_temp_c: string | null;
  readonly return_loop_temp_c: string | null;
  readonly lab_legionella_cfu_l: number | null;
}

export class CanonicalEngineeringSpaWellnessRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async recordLegionellaLog(
    tenantId: string,
    input: {
      readonly engLogId?: string;
      readonly sellerVknId?: string | null;
      readonly businessDate: string;
      readonly loopType: string;
      readonly loopCode: string;
      readonly boilerTempC: string;
      readonly returnTempC: string;
      readonly labLegionellaCfuL: number;
    },
  ): Promise<LegionellaEnergyLogRow> {
    const engLogId = input.engLogId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<LegionellaEnergyLogRow>(
        `INSERT INTO public.engineering_legionella_and_energy_log (
           eng_log_id, tenant_id, seller_vkn_id, business_date,
           loop_type, loop_code, boiler_or_source_temp_c,
           return_loop_temp_c, lab_legionella_cfu_l, recorded_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date,
           $5, $6, $7::numeric,
           $8::numeric, $9, NOW()
         )
         RETURNING eng_log_id, tenant_id, business_date::text, loop_type, loop_code,
                   boiler_or_source_temp_c::text, return_loop_temp_c::text, lab_legionella_cfu_l`,
        [
          engLogId,
          tenantId,
          input.sellerVknId ?? null,
          input.businessDate,
          input.loopType,
          input.loopCode,
          input.boilerTempC,
          input.returnTempC,
          input.labLegionellaCfuL,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist engineering_legionella_and_energy_log ${engLogId}`);
      return row;
    });
  }

  public async listSpaServiceMenu(
    tenantId: string,
    limit = 100,
  ): Promise<Array<{ service_id: string; service_code: string; duration_minutes: number; sale_price_try: string }>> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        service_id: string;
        service_code: string;
        duration_minutes: number;
        sale_price_try: string;
      }>(
        `SELECT service_id, service_code, duration_minutes, sale_price_try::text
         FROM public.spa_service_menu_item
         WHERE tenant_id = $1::uuid
         ORDER BY service_code ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
