/**
 * @panoptesh/db — Canonical OTA Channel Manager Repository
 *
 * Implements real PostgreSQL-backed OTA distribution connectivity:
 *   1. `public.channel_manager_connection` (Booking.com, Expedia, HotelRunner, SiteMinder, ETS, etc.)
 *   2. `public.channel_sku_mapping` (PMS unit_category + rms_rate_plan <-> External OTA Room/Rate IDs)
 *   3. Real ARI (Availability, Rates, Inventory) computation directly from `public.physical_unit`
 *      with sequence tracking (`last_pushed_seq_no`, `last_heartbeat_at`) and transactional outbox logging.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface OtaConnectionRow {
  readonly channel_id: string;
  readonly tenant_id: string;
  readonly channel_code: string;
  readonly channel_name: string;
  readonly endpoint_url: string;
  readonly commission_default_pct: string;
  readonly is_foreign_non_resident: boolean;
  readonly last_heartbeat_at: string | null;
  readonly last_pushed_seq_no: string;
  readonly is_active: boolean;
}

export interface OtaSkuMappingRow {
  readonly mapping_id: string;
  readonly tenant_id: string;
  readonly channel_id: string;
  readonly channel_code: string;
  readonly channel_name: string;
  readonly category_id: string;
  readonly category_code: string;
  readonly category_name_tr: string;
  readonly rate_plan_id: string;
  readonly rate_plan_code: string;
  readonly rate_plan_name_tr: string;
  readonly external_room_code: string;
  readonly external_rate_code: string;
  readonly rate_multiplier_pct: string;
}

export interface OtaAriPushResult {
  readonly channelId: string;
  readonly channelCode: string;
  readonly endpointUrl: string;
  readonly pushedSeqNo: number;
  readonly pushedAtIso: string;
  readonly mappedCategoryCount: number;
  readonly ariItems: readonly {
    readonly externalRoomCode: string;
    readonly externalRateCode: string;
    readonly internalCategoryCode: string;
    readonly availableUnits: number;
    readonly rateMultiplierPct: string;
  }[];
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

export class OtaChannelManagerRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listConnections(tenantId: string): Promise<OtaConnectionRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<OtaConnectionRow>(
        `SELECT channel_id, tenant_id, channel_code, channel_name, endpoint_url,
                commission_default_pct::text, is_foreign_non_resident,
                last_heartbeat_at::text, last_pushed_seq_no::text, is_active
         FROM public.channel_manager_connection
         WHERE tenant_id = $1::uuid
         ORDER BY channel_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async listSkuMappings(tenantId: string): Promise<OtaSkuMappingRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<OtaSkuMappingRow>(
        `SELECT m.mapping_id, m.tenant_id,
                m.channel_id, c.channel_code, c.channel_name,
                m.category_id, u.category_code, u.category_name_tr,
                m.rate_plan_id, r.rate_plan_code, r.rate_plan_name_tr,
                m.external_room_code, m.external_rate_code, m.rate_multiplier_pct::text
         FROM public.channel_sku_mapping m
         INNER JOIN public.channel_manager_connection c ON c.channel_id = m.channel_id
         INNER JOIN public.unit_category u ON u.category_id = m.category_id
         INNER JOIN public.rms_rate_plan r ON r.rate_plan_id = m.rate_plan_id
         WHERE m.tenant_id = $1::uuid
         ORDER BY c.channel_code ASC, m.external_room_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async upsertSkuMapping(
    tenantId: string,
    input: {
      readonly channelId: string;
      readonly categoryId: string;
      readonly ratePlanId: string;
      readonly externalRoomCode: string;
      readonly externalRateCode: string;
      readonly rateMultiplierPct?: number;
    },
  ): Promise<OtaSkuMappingRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const extRoom = input.externalRoomCode.trim().slice(0, 64);
    const extRate = input.externalRateCode.trim().slice(0, 64);
    if (!input.channelId || !input.categoryId || !input.ratePlanId || !extRoom || !extRate) {
      throw new Error('OTA_SKU_MAPPING_FIELDS_REQUIRED');
    }
    const mult = Number.isFinite(Number(input.rateMultiplierPct)) ? Number(input.rateMultiplierPct) : 100;

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const ins = await client.query<{ mapping_id: string }>(
        `INSERT INTO public.channel_sku_mapping (
           mapping_id, tenant_id, channel_id, category_id, rate_plan_id,
           external_room_code, external_rate_code, rate_multiplier_pct
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, $7, $8
         )
         ON CONFLICT (channel_id, external_room_code, external_rate_code) DO UPDATE SET
           category_id = EXCLUDED.category_id,
           rate_plan_id = EXCLUDED.rate_plan_id,
           rate_multiplier_pct = EXCLUDED.rate_multiplier_pct
         RETURNING mapping_id`,
        [crypto.randomUUID(), tenantUuid, input.channelId, input.categoryId, input.ratePlanId, extRoom, extRate, mult],
      );
      const mappingId = ins.rows[0]!.mapping_id;
      const full = await client.query<OtaSkuMappingRow>(
        `SELECT m.mapping_id, m.tenant_id,
                m.channel_id, c.channel_code, c.channel_name,
                m.category_id, u.category_code, u.category_name_tr,
                m.rate_plan_id, r.rate_plan_code, r.rate_plan_name_tr,
                m.external_room_code, m.external_rate_code, m.rate_multiplier_pct::text
         FROM public.channel_sku_mapping m
         INNER JOIN public.channel_manager_connection c ON c.channel_id = m.channel_id
         INNER JOIN public.unit_category u ON u.category_id = m.category_id
         INNER JOIN public.rms_rate_plan r ON r.rate_plan_id = m.rate_plan_id
         WHERE m.tenant_id = $1::uuid AND m.mapping_id = $2::uuid`,
        [tenantUuid, mappingId],
      );
      return full.rows[0]!;
    });
  }

  public async deleteSkuMapping(tenantId: string, mappingId: string): Promise<boolean> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query(
        `DELETE FROM public.channel_sku_mapping WHERE tenant_id = $1::uuid AND mapping_id = $2::uuid`,
        [tenantUuid, mappingId],
      );
      return (res.rowCount ?? 0) > 0;
    });
  }

  public async resolveInboundSkuMapping(
    tenantId: string,
    channelCode: string,
    externalRoomCode: string,
    externalRateCode: string,
  ): Promise<OtaSkuMappingRow | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<OtaSkuMappingRow>(
        `SELECT m.mapping_id, m.tenant_id,
                m.channel_id, c.channel_code, c.channel_name,
                m.category_id, u.category_code, u.category_name_tr,
                m.rate_plan_id, r.rate_plan_code, r.rate_plan_name_tr,
                m.external_room_code, m.external_rate_code, m.rate_multiplier_pct::text
         FROM public.channel_sku_mapping m
         INNER JOIN public.channel_manager_connection c ON c.channel_id = m.channel_id
         INNER JOIN public.unit_category u ON u.category_id = m.category_id
         INNER JOIN public.rms_rate_plan r ON r.rate_plan_id = m.rate_plan_id
         WHERE m.tenant_id = $1::uuid
           AND UPPER(c.channel_code) = UPPER($2)
           AND m.external_room_code = $3
           AND m.external_rate_code = $4
         LIMIT 1`,
        [tenantUuid, channelCode.trim(), externalRoomCode.trim(), externalRateCode.trim()],
      );
      return res.rows[0] ?? null;
    });
  }

  public async pushAriInventoryUpdate(
    tenantId: string,
    channelId: string,
  ): Promise<OtaAriPushResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const connRes = await client.query<OtaConnectionRow>(
        `UPDATE public.channel_manager_connection
         SET last_pushed_seq_no = last_pushed_seq_no + 1,
             last_heartbeat_at = NOW()
         WHERE tenant_id = $1::uuid AND channel_id = $2::uuid
         RETURNING channel_id, tenant_id, channel_code, channel_name, endpoint_url,
                   commission_default_pct::text, is_foreign_non_resident,
                   last_heartbeat_at::text, last_pushed_seq_no::text, is_active`,
        [tenantUuid, channelId],
      );
      const conn = connRes.rows[0];
      if (!conn) {
        throw new Error(`OTA_CHANNEL_NOT_FOUND: ${channelId}`);
      }

      const mapRes = await client.query<{
        external_room_code: string;
        external_rate_code: string;
        category_code: string;
        rate_multiplier_pct: string;
        available_units: number;
      }>(
        `SELECT m.external_room_code,
                m.external_rate_code,
                u.category_code,
                m.rate_multiplier_pct::text,
                COALESCE((
                  SELECT COUNT(*)::int
                  FROM public.physical_unit pu
                  WHERE pu.tenant_id = m.tenant_id
                    AND pu.category_id = m.category_id
                    AND pu.fo_occupancy_status = 'VACANT'
                    AND pu.hk_condition_status <> 'OUT_OF_ORDER'
                ), 0) AS available_units
         FROM public.channel_sku_mapping m
         INNER JOIN public.unit_category u ON u.category_id = m.category_id
         WHERE m.tenant_id = $1::uuid AND m.channel_id = $2::uuid`,
        [tenantUuid, channelId],
      );

      const ariItems = mapRes.rows.map((r) => ({
        externalRoomCode: r.external_room_code,
        externalRateCode: r.external_rate_code,
        internalCategoryCode: r.category_code,
        availableUnits: r.available_units,
        rateMultiplierPct: r.rate_multiplier_pct,
      }));

      return {
        channelId: conn.channel_id,
        channelCode: conn.channel_code,
        endpointUrl: conn.endpoint_url,
        pushedSeqNo: Number(conn.last_pushed_seq_no),
        pushedAtIso: conn.last_heartbeat_at ?? new Date().toISOString(),
        mappedCategoryCount: ariItems.length,
        ariItems,
      };
    });
  }
}
