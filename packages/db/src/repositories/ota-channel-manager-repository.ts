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
import { Decimal, Money, toDecimal } from '@panoptesh/kernel';
import { normalizeIsoCountryToIso3 } from '@panoptesh/contracts';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import { ReservationLifecycleRepository, type ReservationLifecycleRow } from './reservation-lifecycle-repository.js';
import { quoteAndValidateStayPricing } from './rms-rate-calendar-repository.js';
import {
  ExternalIntegrationHubRepository,
  isLiveHttpEndpointUrl,
  type StatutoryOutboxDispatchBatchResult,
  type StatutoryOutboxTransport,
} from './external-integration-adapters.js';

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

export interface OtaAriDailyEntry {
  readonly stayDate: string;
  readonly availableUnits: number;
  readonly doubleRateTry: string | null;
  readonly singleRateTry: string | null;
  readonly extraAdultRateTry: string | null;
  readonly stopSell: boolean;
  readonly cta: boolean;
  readonly ctd: boolean;
  readonly minLos: number;
  readonly maxLos: number;
}

export interface OtaAriPushResult {
  readonly channelId: string;
  readonly channelCode: string;
  readonly endpointUrl: string;
  readonly pushedSeqNo: number;
  readonly pushedAtIso: string;
  readonly outboxId: string | null;
  readonly horizonStartDate: string;
  readonly horizonDays: number;
  readonly mappedCategoryCount: number;
  readonly deltaCellsCount?: number;
  readonly skippedUnchanged?: boolean;
  readonly ariItems: readonly {
    readonly externalRoomCode: string;
    readonly externalRateCode: string;
    readonly internalCategoryCode: string;
    readonly availableUnits: number;
    readonly rateMultiplierPct: string;
    readonly dailyAvailability: readonly OtaAriDailyEntry[];
  }[];
  readonly immediateDispatch?: StatutoryOutboxDispatchBatchResult | null;
}

export interface OtaWebhookAuthResult {
  readonly authenticated: boolean;
  readonly authMethod?: 'HMAC_SHA256' | 'BASIC_AUTH';
  readonly channelId?: string;
  readonly channelCode?: string;
  readonly signatureSha256?: string;
  readonly reason?: string;
}

export type OtaWebhookAction = 'CREATE' | 'MODIFY' | 'CANCEL';

export interface OtaWebhookIngestPayload {
  readonly action?: OtaWebhookAction | string | undefined;
  readonly channelCode: string;
  readonly externalReservationId?: string | undefined;
  readonly otaBookingRef?: string | undefined;
  readonly externalBookingId?: string | undefined;
  readonly idempotencyKey?: string | undefined;
  readonly revision?: string | number | undefined;
  readonly externalRoomCode?: string | undefined;
  readonly externalRateCode?: string | undefined;
  readonly checkInDate?: string | undefined;
  readonly checkOutDate?: string | undefined;
  readonly adults?: number | undefined;
  readonly childAgesMonths?: readonly number[] | undefined;
  readonly boardBasis?: string | undefined;
  readonly agreedTotalTry?: number | string | undefined;
  readonly guestName?: string | undefined;
  readonly guestFirstName?: string | undefined;
  readonly guestLastName?: string | undefined;
  readonly citizenshipCountry?: string | undefined;
  readonly tcknOrPassport?: string | undefined;
  readonly guestEmail?: string | undefined;
  readonly guestPhone?: string | undefined;
  readonly specialRequests?: string | undefined;
  readonly cancellationReason?: string | undefined;
}

export interface OtaWebhookIngestResult {
  readonly ok: boolean;
  readonly statusCode: number;
  readonly action: OtaWebhookAction;
  readonly channelCode: string;
  readonly externalReservationId: string;
  readonly idempotentReplay: boolean;
  readonly reservationId?: string;
  readonly pnrCode?: string;
  readonly reservationStatus?: string;
  readonly mappedCategory?: string;
  readonly mappedRatePlan?: string;
  readonly agreedTotalTry?: string;
  readonly cancellationPenaltyTry?: string;
  readonly reservation?: ReservationLifecycleRow;
  readonly error?: string;
  readonly message?: string;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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
    horizon?: {
      readonly startDate?: string;
      readonly days?: number;
      readonly autoDispatchTransport?: StatutoryOutboxTransport;
      readonly deltaOnly?: boolean;
    },
  ): Promise<OtaAriPushResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const horizonDays = Math.min(Math.max(1, Math.trunc(horizon?.days ?? 14)), 365);
    const deltaOnly = horizon?.deltaOnly === true;

    const stagedPush = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const connRes = await client.query<
        OtaConnectionRow & { last_pushed_ari_snapshot_jsonb: Record<string, string> | null }
      >(
        `UPDATE public.channel_manager_connection
         SET last_pushed_seq_no = last_pushed_seq_no + 1,
             last_heartbeat_at = NOW()
         WHERE tenant_id = $1::uuid AND channel_id = $2::uuid
         RETURNING channel_id, tenant_id, channel_code, channel_name, endpoint_url,
                   commission_default_pct::text, is_foreign_non_resident,
                   last_heartbeat_at::text, last_pushed_seq_no::text, is_active,
                   last_pushed_ari_snapshot_jsonb`,
        [tenantUuid, channelId],
      );
      const conn = connRes.rows[0];
      if (!conn) {
        throw new Error(`OTA_CHANNEL_NOT_FOUND: ${channelId}`);
      }

      let horizonStartDate = horizon?.startDate?.trim() ?? '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(horizonStartDate)) {
        const bdRes = await client.query<{ bd: string }>(
          `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
           FROM public.resort_tenant_campus
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        horizonStartDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
      }

      // Compute true per-date availability across the horizon:
      //   COUNT(physical_unit for category)
      //   - OOO units (including dated CMMS work orders [ooo_start_date..ooo_end_date) and undated OUT_OF_ORDER rooms)
      //   - Active reservations (CONFIRMED, CHECKED_IN, IN_HOUSE, RESERVED, GUARANTEED, and OPTION holds, including unassigned)
      //   - Unpicked Group Block allocations (group_block_master)
      //   - Unpicked B2B Allotments (b2b_allotment_daily_block joined with b2b_tour_operator_contract)
      const mapRes = await client.query<{
        mapping_id: string;
        external_room_code: string;
        external_rate_code: string;
        category_code: string;
        rate_multiplier_pct: string;
        stay_date: string;
        available_units: number;
        single_rate: string | null;
        double_rate: string | null;
        extra_adult_rate: string | null;
        stop_sell: boolean | null;
        closed_to_arrival_cta: boolean | null;
        closed_to_departure_ctd: boolean | null;
        min_los_nights: number | null;
        max_los_nights: number | null;
        parent_single_rate: string | null;
        parent_double_rate: string | null;
        parent_extra_adult_rate: string | null;
        parent_stop_sell: boolean | null;
        parent_cta: boolean | null;
        parent_ctd: boolean | null;
        parent_min_los: number | null;
        parent_max_los: number | null;
        derived_offset_pct: string;
        derived_offset_flat: string;
      }>(
        `WITH horizon_dates AS (
           SELECT generate_series(
             $3::date,
             ($3::date + ($4::int - 1) * INTERVAL '1 day')::date,
             INTERVAL '1 day'
           )::date AS stay_date
         )
         SELECT m.mapping_id::text,
                m.external_room_code,
                m.external_rate_code,
                u.category_code,
                m.rate_multiplier_pct::text,
                TO_CHAR(d.stay_date, 'YYYY-MM-DD') AS stay_date,
                GREATEST(
                  0,
                  COALESCE((
                    SELECT COUNT(*)::int
                    FROM public.physical_unit pu
                    WHERE pu.tenant_id = m.tenant_id
                      AND pu.category_id = m.category_id
                  ), 0)
                  - COALESCE((
                    SELECT COUNT(DISTINCT pu_ooo.unit_id)::int
                    FROM public.physical_unit pu_ooo
                    WHERE pu_ooo.tenant_id = m.tenant_id
                      AND pu_ooo.category_id = m.category_id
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
                                  AND d.stay_date >= w.ooo_start_date
                                  AND d.stay_date < COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date))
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
                  - COALESCE((
                    SELECT COUNT(*)::int
                    FROM public.reservation_master r
                    WHERE r.tenant_id = m.tenant_id
                      AND r.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'RESERVED', 'GUARANTEED', 'OPTION')
                      AND r.arrival_date <= d.stay_date
                      AND r.departure_date > d.stay_date
                      AND (
                        r.booked_category_id = m.category_id
                        OR (
                          r.booked_category_id IS NULL
                          AND EXISTS (
                            SELECT 1
                            FROM public.physical_unit pu2
                            WHERE pu2.unit_id = r.assigned_unit_id
                              AND pu2.category_id = m.category_id
                          )
                        )
                      )
                  ), 0)
                  - COALESCE((
                    SELECT SUM(
                      GREATEST(0,
                        g.allocated_rooms - (
                          SELECT COUNT(*)::int FROM public.reservation_master rg
                          WHERE rg.tenant_id = m.tenant_id
                            AND rg.group_id = g.group_id
                            AND rg.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'RESERVED', 'GUARANTEED', 'OPTION')
                            AND rg.arrival_date <= d.stay_date
                            AND rg.departure_date > d.stay_date
                        )
                      )
                    )::int
                    FROM public.group_block_master g
                    WHERE g.tenant_id = m.tenant_id
                      AND g.category_id = m.category_id
                      AND g.allocated_rooms > 0
                      AND UPPER(g.block_status) NOT IN ('CANCELLED', 'RELEASED')
                      AND g.arrival_date <= d.stay_date
                      AND g.departure_date > d.stay_date
                  ), 0)
                  - COALESCE((
                    SELECT SUM(
                      GREATEST(0,
                        b.allocated_rooms - GREATEST(
                          COALESCE(b.sold_rooms, 0),
                          (SELECT COUNT(*)::int FROM public.reservation_master rb
                           WHERE rb.tenant_id = m.tenant_id
                             AND rb.agency_cari_id = c.cari_id
                             AND rb.booked_category_id = m.category_id
                             AND rb.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'RESERVED', 'GUARANTEED', 'OPTION')
                             AND rb.arrival_date <= d.stay_date
                             AND rb.departure_date > d.stay_date)
                        )
                      )
                    )::int
                    FROM public.b2b_allotment_daily_block b
                    INNER JOIN public.b2b_tour_operator_contract c
                      ON c.to_contract_id = b.to_contract_id AND c.tenant_id = b.tenant_id
                    WHERE b.tenant_id = m.tenant_id
                      AND b.category_id = m.category_id
                      AND b.stay_date = d.stay_date
                      AND COALESCE(b.stop_sell, false) = false
                      AND UPPER(c.contract_status) IN ('ACTIVE', 'APPROVED', 'SIGNED')
                  ), 0)
                )::int AS available_units,
                g.single_rate::text,
                g.double_rate::text,
                g.extra_adult_rate::text,
                g.stop_sell,
                g.closed_to_arrival_cta,
                g.closed_to_departure_ctd,
                g.min_los_nights::int,
                g.max_los_nights::int,
                pg.single_rate::text AS parent_single_rate,
                pg.double_rate::text AS parent_double_rate,
                pg.extra_adult_rate::text AS parent_extra_adult_rate,
                pg.stop_sell AS parent_stop_sell,
                pg.closed_to_arrival_cta AS parent_cta,
                pg.closed_to_departure_ctd AS parent_ctd,
                pg.min_los_nights::int AS parent_min_los,
                pg.max_los_nights::int AS parent_max_los,
                COALESCE(rp.derived_offset_pct, 0)::text AS derived_offset_pct,
                COALESCE(rp.derived_offset_flat, 0)::text AS derived_offset_flat
         FROM public.channel_sku_mapping m
         INNER JOIN public.unit_category u ON u.category_id = m.category_id
         INNER JOIN public.rms_rate_plan rp ON rp.rate_plan_id = m.rate_plan_id
         CROSS JOIN horizon_dates d
         LEFT JOIN public.rms_daily_rate_restriction_grid g
           ON g.tenant_id = m.tenant_id
          AND g.rate_plan_id = m.rate_plan_id
          AND g.category_id = m.category_id
          AND g.stay_date = d.stay_date
         LEFT JOIN public.rms_daily_rate_restriction_grid pg
           ON rp.parent_rate_plan_id IS NOT NULL
          AND pg.tenant_id = m.tenant_id
          AND pg.rate_plan_id = rp.parent_rate_plan_id
          AND pg.category_id = m.category_id
          AND pg.stay_date = d.stay_date
         WHERE m.tenant_id = $1::uuid AND m.channel_id = $2::uuid
         ORDER BY m.external_room_code ASC, m.external_rate_code ASC, d.stay_date ASC`,
        [tenantUuid, channelId, horizonStartDate, horizonDays],
      );

      const applyChannelMultiplier = (baseAmt: string | null, parentAmt: string | null, offsetPct: string, offsetFlat: string, channelMultPct: string): string | null => {
        let resolved: Decimal | null = null;
        if (baseAmt !== null) {
          resolved = toDecimal(baseAmt);
        } else if (parentAmt !== null) {
          const factor = new Decimal(1).plus(toDecimal(offsetPct).dividedBy(100));
          resolved = Decimal.max(new Decimal(0), toDecimal(parentAmt).times(factor).plus(toDecimal(offsetFlat)));
        }
        if (resolved === null) return null;
        const channelAdjusted = resolved.times(toDecimal(channelMultPct)).dividedBy(100);
        return Money.from(Decimal.max(new Decimal(0), channelAdjusted), 'TRY').amount.toFixed(2);
      };

      const prevSnapshot: Record<string, string> =
        conn.last_pushed_ari_snapshot_jsonb && typeof conn.last_pushed_ari_snapshot_jsonb === 'object'
          ? { ...conn.last_pushed_ari_snapshot_jsonb }
          : {};
      const nextSnapshot: Record<string, string> = { ...prevSnapshot };

      const grouped = new Map<
        string,
        {
          externalRoomCode: string;
          externalRateCode: string;
          internalCategoryCode: string;
          rateMultiplierPct: string;
          dailyAvailability: OtaAriDailyEntry[];
        }
      >();
      let deltaCellsCount = 0;

      for (const r of mapRes.rows) {
        const stopSell = Boolean(r.stop_sell ?? r.parent_stop_sell ?? false);
        const cta = Boolean(r.closed_to_arrival_cta ?? r.parent_cta ?? false);
        const ctd = Boolean(r.closed_to_departure_ctd ?? r.parent_ctd ?? false);
        const minLos = Number(r.min_los_nights ?? r.parent_min_los ?? 1);
        const maxLos = Number(r.max_los_nights ?? r.parent_max_los ?? 30);

        const dayEntry: OtaAriDailyEntry = {
          stayDate: r.stay_date,
          availableUnits: stopSell ? 0 : r.available_units,
          doubleRateTry: applyChannelMultiplier(r.double_rate, r.parent_double_rate, r.derived_offset_pct, r.derived_offset_flat, r.rate_multiplier_pct),
          singleRateTry: applyChannelMultiplier(r.single_rate, r.parent_single_rate, r.derived_offset_pct, r.derived_offset_flat, r.rate_multiplier_pct),
          extraAdultRateTry: applyChannelMultiplier(r.extra_adult_rate, r.parent_extra_adult_rate, r.derived_offset_pct, r.derived_offset_flat, r.rate_multiplier_pct),
          stopSell,
          cta,
          ctd,
          minLos,
          maxLos,
        };

        const cellKey = `${r.mapping_id}:${r.stay_date}`;
        const cellSig = JSON.stringify([
          dayEntry.availableUnits,
          dayEntry.doubleRateTry,
          dayEntry.singleRateTry,
          dayEntry.extraAdultRateTry,
          dayEntry.stopSell,
          dayEntry.cta,
          dayEntry.ctd,
          dayEntry.minLos,
          dayEntry.maxLos,
        ]);
        const isChanged = prevSnapshot[cellKey] !== cellSig;
        nextSnapshot[cellKey] = cellSig;

        if (deltaOnly && !isChanged) {
          continue;
        }
        if (isChanged) {
          deltaCellsCount += 1;
        }

        let entry = grouped.get(r.mapping_id);
        if (!entry) {
          entry = {
            externalRoomCode: r.external_room_code,
            externalRateCode: r.external_rate_code,
            internalCategoryCode: r.category_code,
            rateMultiplierPct: r.rate_multiplier_pct,
            dailyAvailability: [],
          };
          grouped.set(r.mapping_id, entry);
        }
        entry.dailyAvailability.push(dayEntry);
      }

      await client.query(
        `UPDATE public.channel_manager_connection
         SET last_pushed_ari_snapshot_jsonb = $3::jsonb
         WHERE tenant_id = $1::uuid AND channel_id = $2::uuid`,
        [tenantUuid, channelId, JSON.stringify(nextSnapshot)],
      );

      const ariItems = Array.from(grouped.values()).map((g) => ({
        externalRoomCode: g.externalRoomCode,
        externalRateCode: g.externalRateCode,
        internalCategoryCode: g.internalCategoryCode,
        availableUnits: g.dailyAvailability[0]?.availableUnits ?? 0,
        rateMultiplierPct: g.rateMultiplierPct,
        dailyAvailability: g.dailyAvailability,
      }));

      const pushedSeqNo = Number(conn.last_pushed_seq_no);
      const pushedAtIso = conn.last_heartbeat_at ?? new Date().toISOString();

      if (deltaOnly && ariItems.length === 0) {
        return {
          channelId: conn.channel_id,
          channelCode: conn.channel_code,
          endpointUrl: conn.endpoint_url,
          pushedSeqNo,
          pushedAtIso,
          outboxId: null,
          horizonStartDate,
          horizonDays,
          mappedCategoryCount: 0,
          deltaCellsCount: 0,
          skippedUnchanged: true,
          ariItems: [],
          dbCredentialEndpointUrl: null,
        };
      }

      const outboxId = crypto.randomUUID();
      const idempotencyKey = `ota_ari:${conn.channel_code}:${pushedSeqNo}:${horizonStartDate}:${horizonDays}d${deltaOnly ? ':delta' : ''}`;

      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, target_system, idempotency_key, payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, 'OTA_ARI', $3, $4::jsonb, 'PENDING'
         )
         ON CONFLICT (tenant_id, idempotency_key) DO NOTHING`,
        [
          outboxId,
          tenantUuid,
          idempotencyKey,
          JSON.stringify({
            channelId: conn.channel_id,
            channelCode: conn.channel_code,
            endpointUrl: conn.endpoint_url,
            pushedSeqNo,
            pushedAtIso,
            horizonStartDate,
            horizonDays,
            deltaOnly,
            deltaCellsCount,
            ariItems,
          }),
        ],
      );

      const credRes = await client.query<{ endpoint_url: string | null }>(
        `SELECT endpoint_url
         FROM public.system_integration_credential
         WHERE tenant_id = $1::uuid
           AND (
             UPPER(integration_code) IN ('OTA_ARI', 'OTA_CHANNEL', 'OTA')
             OR UPPER(integration_code) LIKE 'OTA%'
           )
           AND NULLIF(TRIM(endpoint_url), '') IS NOT NULL
         ORDER BY
           CASE UPPER(integration_code)
             WHEN 'OTA_ARI' THEN 1
             WHEN 'OTA_CHANNEL' THEN 2
             WHEN 'OTA' THEN 3
             ELSE 4
           END,
           updated_at DESC
         LIMIT 5`,
        [tenantUuid],
      );
      const dbCredentialEndpointUrl =
        credRes.rows.find((r) => isLiveHttpEndpointUrl(r.endpoint_url))?.endpoint_url?.trim() ?? null;

      return {
        channelId: conn.channel_id,
        channelCode: conn.channel_code,
        endpointUrl: conn.endpoint_url,
        pushedSeqNo,
        pushedAtIso,
        outboxId,
        horizonStartDate,
        horizonDays,
        mappedCategoryCount: ariItems.length,
        deltaCellsCount,
        skippedUnchanged: false,
        ariItems,
        dbCredentialEndpointUrl,
      };
    });

    const { dbCredentialEndpointUrl, ...publicStagedPush } = stagedPush;
    if (publicStagedPush.skippedUnchanged || !publicStagedPush.outboxId) {
      return {
        ...publicStagedPush,
        immediateDispatch: null,
      };
    }

    // W5-2.2: Immediately trigger outbound OTA_ARI dispatch when ANY live endpoint is configured:
    //   1. explicit `autoDispatchTransport` injected, OR
    //   2. `PANOPTES_OTA_ARI_ENDPOINT_URL` env var is a live HTTP(S) URL, OR
    //   3. active `channel_manager_connection.endpoint_url` is a live HTTP(S) URL, OR
    //   4. active `public.system_integration_credential` (`OTA_ARI` / `OTA_CHANNEL` / `OTA*`) has a live `endpoint_url`.
    // The outbox row is already durably committed in PostgreSQL so transport failures transition cleanly to FAILED_RETRY.
    const envAriEndpoint = isLiveHttpEndpointUrl(process.env['PANOPTES_OTA_ARI_ENDPOINT_URL'])
      ? process.env['PANOPTES_OTA_ARI_ENDPOINT_URL']!.trim()
      : null;
    const dbChannelEndpoint = isLiveHttpEndpointUrl(publicStagedPush.endpointUrl)
      ? publicStagedPush.endpointUrl.trim()
      : null;

    if (horizon?.autoDispatchTransport || envAriEndpoint || dbChannelEndpoint || dbCredentialEndpointUrl) {
      const hub = new ExternalIntegrationHubRepository(this.driver);
      const dispatchOutcome = await hub.dispatchStatutoryOutboxBatch(tenantId, {
        targetSystems: ['OTA_ARI'],
        ...(horizon?.autoDispatchTransport ? { transport: horizon.autoDispatchTransport } : {}),
        limit: 25,
        requestTimeoutMs: 4500,
        deadlineAtMs: Date.now() + 10_000,
      });
      return {
        ...publicStagedPush,
        immediateDispatch: dispatchOutcome,
      };
    }

    return {
      ...publicStagedPush,
      immediateDispatch: null,
    };
  }

  public async pushAriToAllActiveChannels(
    tenantId: string,
    horizon?: {
      readonly startDate?: string;
      readonly days?: number;
      readonly autoDispatchTransport?: StatutoryOutboxTransport;
      readonly deltaOnly?: boolean;
    },
  ): Promise<readonly OtaAriPushResult[]> {
    const connections = await this.listConnections(tenantId);
    const active = connections.filter((c) => c.is_active);
    const results: OtaAriPushResult[] = [];
    for (const conn of active) {
      results.push(await this.pushAriInventoryUpdate(tenantId, conn.channel_id, horizon));
    }
    return results;
  }

  /**
   * Verifies external OTA webhook requests using HMAC-SHA256 (`X-OTA-Signature` verified
   * via `crypto.timingSafeEqual` against `channel_manager_connection.webhook_signing_secret`)
   * OR `Authorization: Basic` matching `api_key_encrypted` / `webhook_signing_secret`.
   */
  public async verifyWebhookCredentials(
    tenantId: string,
    input: {
      readonly channelCode: string;
      readonly rawBody: string;
      readonly signatureHeader?: string | undefined;
      readonly authorizationHeader?: string | undefined;
    },
  ): Promise<OtaWebhookAuthResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const channelCode = input.channelCode.trim().toUpperCase();
    if (!channelCode) {
      return { authenticated: false, reason: 'MISSING_CHANNEL_CODE' };
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        channel_id: string;
        channel_code: string;
        webhook_signing_secret: string | null;
        api_key_encrypted: string | null;
        is_active: boolean;
      }>(
        `SELECT channel_id::text, channel_code, webhook_signing_secret, api_key_encrypted, is_active
         FROM public.channel_manager_connection
         WHERE tenant_id = $1::uuid AND UPPER(channel_code) = $2
         LIMIT 1`,
        [tenantUuid, channelCode],
      );
      const conn = res.rows[0];
      if (!conn || !conn.is_active) {
        return { authenticated: false, reason: 'UNKNOWN_OR_INACTIVE_OTA_CHANNEL' };
      }

      // 1. HMAC-SHA256 (`X-OTA-Signature`)
      const sigRaw = input.signatureHeader?.trim();
      if (sigRaw) {
        const secret = conn.webhook_signing_secret?.trim();
        if (!secret) {
          return { authenticated: false, reason: 'CHANNEL_WEBHOOK_SECRET_NOT_CONFIGURED' };
        }
        const providedHex = sigRaw.toLowerCase().startsWith('sha256=')
          ? sigRaw.slice(7).trim().toLowerCase()
          : sigRaw.toLowerCase();
        if (!/^[0-9a-f]{64}$/.test(providedHex)) {
          return { authenticated: false, reason: 'MALFORMED_HMAC_SIGNATURE' };
        }
        const expectedHex = crypto
          .createHmac('sha256', secret)
          .update(input.rawBody, 'utf8')
          .digest('hex');
        const providedBuf = Buffer.from(providedHex, 'hex');
        const expectedBuf = Buffer.from(expectedHex, 'hex');
        if (providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf)) {
          return {
            authenticated: true,
            authMethod: 'HMAC_SHA256',
            channelId: conn.channel_id,
            channelCode: conn.channel_code,
            signatureSha256: expectedHex,
          };
        }
        return { authenticated: false, reason: 'INVALID_HMAC_SIGNATURE' };
      }

      // 2. Basic Auth (`Authorization: Basic <base64(user:pass)>`)
      const authHeader = input.authorizationHeader?.trim();
      if (authHeader && authHeader.toLowerCase().startsWith('basic ')) {
        const decoded = Buffer.from(authHeader.slice(6).trim(), 'base64').toString('utf8');
        const colonIdx = decoded.indexOf(':');
        const password = colonIdx >= 0 ? decoded.slice(colonIdx + 1) : decoded;
        const candidates = [conn.api_key_encrypted?.trim(), conn.webhook_signing_secret?.trim()].filter(
          (v): v is string => Boolean(v && v.length > 0),
        );
        for (const candidate of candidates) {
          if (timingSafeStringEqual(password, candidate) || timingSafeStringEqual(decoded, candidate)) {
            return {
              authenticated: true,
              authMethod: 'BASIC_AUTH',
              channelId: conn.channel_id,
              channelCode: conn.channel_code,
            };
          }
        }
        return { authenticated: false, reason: 'INVALID_BASIC_CREDENTIALS' };
      }

      return { authenticated: false, reason: 'MISSING_OTA_AUTH_HEADER' };
    });
  }

  /**
   * Idempotent two-way OTA reservation webhook processor supporting CREATE, MODIFY, and CANCEL
   * keyed by `(channel_code, external_reservation_id)` against real PostgreSQL tables.
   */
  public async ingestOtaReservationWebhook(
    tenantId: string,
    payload: OtaWebhookIngestPayload,
    authMeta?: { readonly signatureSha256?: string | undefined; readonly authMethod?: string | undefined },
  ): Promise<OtaWebhookIngestResult> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const channelCode = String(payload.channelCode ?? '').trim().toUpperCase();
    const externalReservationId = String(
      payload.externalReservationId ?? payload.otaBookingRef ?? payload.externalBookingId ?? '',
    )
      .trim()
      .slice(0, 64);
    const rawAction = String(payload.action ?? 'CREATE').trim().toUpperCase();
    const action: OtaWebhookAction =
      rawAction === 'MODIFY' || rawAction === 'CANCEL' ? rawAction : 'CREATE';

    if (!channelCode || !externalReservationId) {
      return {
        ok: false,
        statusCode: 400,
        action,
        channelCode,
        externalReservationId,
        idempotentReplay: false,
        error: 'OTA_WEBHOOK_MISSING_IDENTIFIERS',
        message: 'channelCode and externalReservationId (or otaBookingRef) are required.',
      };
    }

    const idempotencyKey = (
      payload.idempotencyKey?.trim() ||
      `${action}:${externalReservationId}:${payload.revision ?? ''}:${payload.checkInDate ?? ''}:${payload.checkOutDate ?? ''}`
    ).slice(0, 160);

    // 1. Check replay / idempotency log first
    const existingDelivery = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        response_status: number;
        response_jsonb: Record<string, unknown>;
      }>(
        `SELECT response_status::int, response_jsonb
         FROM public.ota_webhook_idempotency_log
         WHERE tenant_id = $1::uuid
           AND UPPER(channel_code) = $2
           AND idempotency_key = $3
         LIMIT 1`,
        [tenantUuid, channelCode, idempotencyKey],
      );
      return res.rows[0] ?? null;
    });

    if (existingDelivery) {
      return {
        ...(existingDelivery.response_jsonb as unknown as OtaWebhookIngestResult),
        ok: existingDelivery.response_status >= 200 && existingDelivery.response_status < 300,
        statusCode: existingDelivery.response_status,
        idempotentReplay: true,
      };
    }

    const lifecycleRepo = new ReservationLifecycleRepository(this.driver);

    const recordAuditAndIdempotency = async (result: OtaWebhookIngestResult): Promise<OtaWebhookIngestResult> => {
      await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.ota_sync_audit_log (
             tenant_id, channel_code, sync_direction, operation_type,
             http_status, sync_status, reference_code, payload_jsonb, error_message
           ) VALUES (
             $1::uuid, $2, 'INBOUND', $3,
             $4, $5, $6, $7::jsonb, $8
           )`,
          [
            tenantUuid,
            channelCode,
            `WEBHOOK_${action}`,
            result.statusCode,
            result.ok ? 'SUCCESS' : 'FAILED',
            externalReservationId,
            JSON.stringify({
              action,
              authMethod: authMeta?.authMethod ?? 'UNKNOWN',
              reservationId: result.reservationId ?? null,
              pnrCode: result.pnrCode ?? null,
            }),
            result.ok ? null : (result.message ?? result.error ?? null),
          ],
        );

        if (result.ok) {
          await client.query(
            `INSERT INTO public.ota_webhook_idempotency_log (
               tenant_id, channel_code, external_reservation_id, action,
               idempotency_key, signature_sha256, reservation_id, response_status, response_jsonb
             ) VALUES (
               $1::uuid, $2, $3, $4,
               $5, $6, $7::uuid, $8, $9::jsonb
             )
             ON CONFLICT (tenant_id, channel_code, idempotency_key) DO NOTHING`,
            [
              tenantUuid,
              channelCode,
              externalReservationId,
              action,
              idempotencyKey,
              authMeta?.signatureSha256 ?? null,
              result.reservationId ?? null,
              result.statusCode,
              JSON.stringify(result),
            ],
          );
        }
      });
      return result;
    };

    // 2. Handle CREATE
    if (action === 'CREATE') {
      const extRoom = String(payload.externalRoomCode ?? '').trim();
      const extRate = String(payload.externalRateCode ?? '').trim();
      const mapping = await this.resolveInboundSkuMapping(tenantUuid, channelCode, extRoom, extRate);
      if (!mapping) {
        return recordAuditAndIdempotency({
          ok: false,
          statusCode: 422,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          error: 'OTA_SKU_MAPPING_NOT_FOUND',
          message: `No channel_sku_mapping found for ${channelCode} / room=${extRoom} / rate=${extRate}`,
        });
      }

      const checkInDate = String(payload.checkInDate ?? '').trim();
      const checkOutDate = String(payload.checkOutDate ?? '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(checkInDate) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOutDate) || checkOutDate <= checkInDate) {
        return recordAuditAndIdempotency({
          ok: false,
          statusCode: 400,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          error: 'INVALID_STAY_DATES',
          message: 'checkInDate and checkOutDate (YYYY-MM-DD, checkOut > checkIn) are required.',
        });
      }

      // Check existing reservation by (channel_source_code, ota_booking_ref) for idempotent CREATE
      const existingRes = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
        const found = await client.query<{
          reservation_id: string;
          pnr_code: string;
          reservation_status: string;
          agreed_total_try: string;
        }>(
          `SELECT reservation_id::text, pnr_code, reservation_status, agreed_total_try::text
           FROM public.reservation_master
           WHERE tenant_id = $1::uuid
             AND UPPER(channel_source_code) = $2
             AND ota_booking_ref = $3
           LIMIT 1`,
          [tenantUuid, channelCode, externalReservationId],
        );
        return found.rows[0] ?? null;
      });

      if (existingRes) {
        return recordAuditAndIdempotency({
          ok: true,
          statusCode: 200,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: true,
          reservationId: existingRes.reservation_id,
          pnrCode: existingRes.pnr_code,
          reservationStatus: existingRes.reservation_status,
          mappedCategory: mapping.category_code,
          mappedRatePlan: mapping.rate_plan_code,
          agreedTotalTry: existingRes.agreed_total_try,
        });
      }

      const rawGuestName = String(payload.guestName ?? '').trim();
      const nameParts = rawGuestName ? rawGuestName.split(/\s+/) : [];
      const firstName = (payload.guestFirstName?.trim() || nameParts[0] || 'OTA').slice(0, 80);
      const lastName = (payload.guestLastName?.trim() || nameParts.slice(1).join(' ') || 'Guest').slice(0, 80);

      const rawOtaCountry = payload.citizenshipCountry?.trim();
      const otaIso3 = normalizeIsoCountryToIso3(rawOtaCountry);
      if (!rawOtaCountry || !otaIso3) {
        return recordAuditAndIdempotency({
          ok: false,
          statusCode: 422,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          error: 'CITIZENSHIP_REQUIRED',
          message: 'Explicit valid ISO-3166 citizenshipCountry is required for OTA reservation ingestion (no DE fallback).',
        });
      }
      const normalizedOtaCountry =
        rawOtaCountry.toUpperCase().length === 2
          ? rawOtaCountry.toUpperCase()
          : otaIso3 === 'TUR'
            ? 'TR'
            : rawOtaCountry.toUpperCase().slice(0, 2);

      // P1-01: Single-TX category lock + per-night availability check (subtracting dated CMMS OOO blocks,
      // unpicked group_block_master allocations, and unpicked b2b_allotment_daily_block allotments) + reservation creation.
      try {
        const created = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `SELECT pg_advisory_xact_lock(hashtext($1::text), hashtext($2::text))`,
            [tenantUuid, mapping.category_id],
          );

          const availPerNightRes = await client.query<{
            stay_date: string;
            sellable_units: number;
            committed_units: number;
          }>(
            `WITH stay_days AS (
               SELECT gs::date AS stay_date
               FROM generate_series($3::date, ($4::date - INTERVAL '1 day')::date, INTERVAL '1 day') AS gs
             ),
             cat_total AS (
               SELECT COUNT(*)::int AS total_physical_units
               FROM public.physical_unit pu
               WHERE pu.tenant_id = $1::uuid
                 AND pu.category_id = $2::uuid
                 AND pu.fo_occupancy_status NOT IN ('OUT_OF_ORDER', 'OOO')
             )
             SELECT
               TO_CHAR(d.stay_date, 'YYYY-MM-DD') AS stay_date,
               GREATEST(0, ct.total_physical_units - (
                 SELECT COUNT(DISTINCT pu.unit_id)::int
                 FROM public.physical_unit pu
                 WHERE pu.tenant_id = $1::uuid
                   AND pu.category_id = $2::uuid
                   AND (
                     EXISTS (
                       SELECT 1 FROM public.cmms_engineering_work_order w
                       WHERE w.tenant_id = pu.tenant_id
                         AND w.unit_id = pu.unit_id
                         AND w.hold_classification = 'OOO'
                         AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                         AND (
                           (w.ooo_start_date IS NULL AND pu.hk_condition_status = 'OUT_OF_ORDER')
                           OR (w.ooo_start_date IS NOT NULL
                               AND d.stay_date >= w.ooo_start_date
                               AND d.stay_date < COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date))
                         )
                     )
                     OR (
                       pu.hk_condition_status = 'OUT_OF_ORDER'
                       AND NOT EXISTS (
                         SELECT 1 FROM public.cmms_engineering_work_order w2
                         WHERE w2.tenant_id = pu.tenant_id
                           AND w2.unit_id = pu.unit_id
                           AND w2.hold_classification = 'OOO'
                           AND w2.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                           AND w2.ooo_start_date IS NOT NULL
                       )
                     )
                   )
               ))::int AS sellable_units,
               (
                 (SELECT COUNT(*)::int
                  FROM public.reservation_master r
                  LEFT JOIN public.physical_unit pu ON pu.unit_id = r.assigned_unit_id AND pu.tenant_id = r.tenant_id
                  WHERE r.tenant_id = $1::uuid
                    AND COALESCE(r.booked_category_id, pu.category_id) = $2::uuid
                    AND r.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'OPTION')
                    AND r.arrival_date <= d.stay_date
                    AND r.departure_date > d.stay_date)
                 +
                 COALESCE((
                   SELECT SUM(
                     GREATEST(0,
                       g.allocated_rooms - (
                         SELECT COUNT(*)::int FROM public.reservation_master rg
                         WHERE rg.tenant_id = $1::uuid
                           AND rg.group_id = g.group_id
                           AND rg.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'OPTION')
                           AND rg.arrival_date <= d.stay_date
                           AND rg.departure_date > d.stay_date
                       )
                     )
                   )::int
                   FROM public.group_block_master g
                   WHERE g.tenant_id = $1::uuid
                     AND g.category_id = $2::uuid
                     AND g.allocated_rooms > 0
                     AND UPPER(g.block_status) NOT IN ('CANCELLED', 'RELEASED')
                     AND g.arrival_date <= d.stay_date
                     AND g.departure_date > d.stay_date
                 ), 0)
                 +
                 COALESCE((
                   SELECT SUM(
                     GREATEST(0,
                       b.allocated_rooms - GREATEST(
                         COALESCE(b.sold_rooms, 0),
                         (SELECT COUNT(*)::int FROM public.reservation_master rb
                          WHERE rb.tenant_id = $1::uuid
                            AND rb.agency_cari_id = c.cari_id
                            AND rb.booked_category_id = b.category_id
                            AND rb.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'OPTION')
                            AND rb.arrival_date <= d.stay_date
                            AND rb.departure_date > d.stay_date)
                       )
                     )
                   )::int
                   FROM public.b2b_allotment_daily_block b
                   INNER JOIN public.b2b_tour_operator_contract c
                     ON c.to_contract_id = b.to_contract_id AND c.tenant_id = b.tenant_id
                   WHERE b.tenant_id = $1::uuid
                     AND b.category_id = $2::uuid
                     AND b.stay_date = d.stay_date
                     AND COALESCE(b.stop_sell, false) = false
                     AND UPPER(c.contract_status) IN ('ACTIVE', 'APPROVED', 'SIGNED')
                 ), 0)
               )::int AS committed_units
             FROM stay_days d
             CROSS JOIN cat_total ct
             ORDER BY d.stay_date ASC`,
            [tenantUuid, mapping.category_id, checkInDate, checkOutDate],
          );

          for (const dayRow of availPerNightRes.rows) {
            if (dayRow.sellable_units - dayRow.committed_units <= 0) {
              throw new Error(
                `OTA_NO_AVAILABILITY: No sellable inventory in category ${mapping.category_code} on ${dayRow.stay_date} (sellable=${dayRow.sellable_units}, committed=${dayRow.committed_units}).`,
              );
            }
          }

          const freeUnitRes = await client.query<{ unit_id: string }>(
            `SELECT pu.unit_id::text
             FROM public.physical_unit pu
             WHERE pu.tenant_id = $1::uuid
               AND pu.category_id = $2::uuid
               AND pu.hk_condition_status <> 'OUT_OF_ORDER'
               AND pu.fo_occupancy_status NOT IN ('OUT_OF_ORDER', 'OOO')
               AND NOT EXISTS (
                 SELECT 1 FROM public.reservation_master rm
                 WHERE rm.tenant_id = pu.tenant_id
                   AND rm.assigned_unit_id = pu.unit_id
                   AND rm.reservation_status IN ('CONFIRMED', 'CHECKED_IN', 'IN_HOUSE', 'OPTION')
                   AND rm.departure_date > $3::date
                   AND rm.arrival_date < $4::date
               )
               AND NOT EXISTS (
                 SELECT 1 FROM public.cmms_engineering_work_order w
                 WHERE w.tenant_id = pu.tenant_id
                   AND w.unit_id = pu.unit_id
                   AND w.hold_classification = 'OOO'
                   AND w.wo_status NOT IN ('RESOLVED', 'COMPLETED', 'VERIFIED', 'CANCELLED')
                   AND w.ooo_start_date IS NOT NULL
                   AND w.ooo_start_date < $4::date
                   AND COALESCE(w.ooo_end_date, (w.ooo_start_date + INTERVAL '1 day')::date) > $3::date
               )
             ORDER BY pu.unit_number ASC
             LIMIT 1`,
            [tenantUuid, mapping.category_id, checkInDate, checkOutDate],
          );

          return lifecycleRepo.createReservationTx(client, tenantUuid, tenantUuid, {
            guest: {
              firstName,
              lastName,
              citizenshipCountry: normalizedOtaCountry,
              tcknOrPassport: payload.tcknOrPassport ?? null,
              emailAddress: payload.guestEmail ?? null,
              mobilePhoneE164: payload.guestPhone ?? null,
            },
            unitId: freeUnitRes.rows[0]?.unit_id ?? null,
            categoryId: mapping.category_id,
            ratePlanId: mapping.rate_plan_id,
            channelSourceCode: channelCode,
            arrivalDate: checkInDate,
            departureDate: checkOutDate,
            adultCount: Number(payload.adults ?? 2),
            childAgesMonths: payload.childAgesMonths ?? [],
            boardBasisCode: payload.boardBasis ?? 'BB',
            ...(payload.agreedTotalTry !== undefined ? { agreedTotalTry: payload.agreedTotalTry } : {}),
            paymentGuaranteeMethod: 'AGENCY_VOUCHER',
            specialRequests: payload.specialRequests ?? `OTA ${channelCode} #${externalReservationId}`,
            otaBookingRef: externalReservationId,
          });
        });

        return recordAuditAndIdempotency({
          ok: true,
          statusCode: 201,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          reservationId: created.reservation_id,
          pnrCode: created.pnr_code,
          reservationStatus: created.reservation_status,
          mappedCategory: mapping.category_code,
          mappedRatePlan: mapping.rate_plan_code,
          ...(created.agreed_total_try !== undefined ? { agreedTotalTry: created.agreed_total_try } : {}),
          reservation: created,
        });
      } catch (err) {
        const msg = (err as Error).message;
        const isNoAvail =
          msg.includes('OTA_NO_AVAILABILITY') || msg.includes('CATEGORY_INVENTORY_EXHAUSTED');
        const statusCode = isNoAvail ? 409 : msg.includes('RESTRICTION_VIOLATION') ? 422 : 400;
        return recordAuditAndIdempotency({
          ok: false,
          statusCode,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          error: isNoAvail
            ? 'OTA_NO_AVAILABILITY'
            : msg.includes('RESTRICTION_VIOLATION')
              ? 'RESTRICTION_VIOLATION'
              : 'OTA_CREATE_FAILED',
          message: msg,
        });
      }
    }

    // Lookup existing reservation for MODIFY or CANCEL
    const targetRes = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const found = await client.query<{
        reservation_id: string;
        pnr_code: string;
        reservation_status: string;
        assigned_unit_id: string | null;
        booked_category_id: string | null;
        rate_plan_id: string | null;
        arrival_date: string;
        departure_date: string;
        adult_count: number;
        child_ages_months: number[];
        board_basis_code: string;
        agreed_total_try: string;
      }>(
        `SELECT reservation_id::text, pnr_code, reservation_status, assigned_unit_id::text,
                booked_category_id::text, rate_plan_id::text,
                TO_CHAR(arrival_date, 'YYYY-MM-DD') AS arrival_date,
                TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date,
                adult_count::int, child_ages_months, board_basis_code, agreed_total_try::text
         FROM public.reservation_master
         WHERE tenant_id = $1::uuid
           AND UPPER(channel_source_code) = $2
           AND ota_booking_ref = $3
         LIMIT 1`,
        [tenantUuid, channelCode, externalReservationId],
      );
      return found.rows[0] ?? null;
    });

    if (!targetRes) {
      return recordAuditAndIdempotency({
        ok: false,
        statusCode: 404,
        action,
        channelCode,
        externalReservationId,
        idempotentReplay: false,
        error: 'OTA_RESERVATION_NOT_FOUND',
        message: `No reservation found for channel=${channelCode} externalReservationId=${externalReservationId}.`,
      });
    }

    // 3. Handle MODIFY
    if (action === 'MODIFY') {
      try {
        const nextArrival = payload.checkInDate?.trim() || targetRes.arrival_date;
        const nextDeparture = payload.checkOutDate?.trim() || targetRes.departure_date;
        const nextAdults = payload.adults !== undefined ? Math.max(1, Math.trunc(Number(payload.adults))) : targetRes.adult_count;
        const nextChildren = Array.isArray(payload.childAgesMonths)
          ? payload.childAgesMonths.map((n) => Math.max(0, Math.trunc(Number(n) || 0)))
          : targetRes.child_ages_months;
        const nextBoard = payload.boardBasis?.trim().toUpperCase().slice(0, 8) || targetRes.board_basis_code;

        const modified = await lifecycleRepo.modifyReservation(tenantUuid, targetRes.reservation_id, {
          arrivalDate: nextArrival,
          departureDate: nextDeparture,
          recalculateRate: payload.agreedTotalTry === undefined,
          reason: `OTA_WEBHOOK_MODIFY:${channelCode}:${externalReservationId}`,
        });

        // Update guests / children / board / totals cleanly in PG
        const updatedTotal = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
          let finalTotal = modified.agreed_total_try ?? targetRes.agreed_total_try;
          let breakdownJson: string | null = null;
          if (payload.agreedTotalTry !== undefined && Number.isFinite(Number(payload.agreedTotalTry))) {
            finalTotal = Number(payload.agreedTotalTry).toFixed(2);
          } else if (targetRes.booked_category_id && targetRes.rate_plan_id) {
            const quote = await quoteAndValidateStayPricing(client, tenantUuid, {
              categoryId: targetRes.booked_category_id,
              ratePlanId: targetRes.rate_plan_id,
              arrivalDate: nextArrival,
              departureDate: nextDeparture,
              adultCount: nextAdults,
              childAgesMonths: nextChildren,
              boardBasisCode: nextBoard,
              allowUnconfiguredDates: true,
            });
            if (quote.ok) {
              finalTotal = quote.agreedTotalTry;
              breakdownJson = JSON.stringify(quote.agreedNightlyBreakdownJsonb);
            }
          }

          await client.query(
            `UPDATE public.reservation_master
             SET adult_count = $3,
                 child_count = $4,
                 child_ages_months = $5::smallint[],
                 board_basis_code = $6,
                 agreed_total_try = $7::numeric,
                 agreed_nightly_breakdown_jsonb = COALESCE($8::jsonb, agreed_nightly_breakdown_jsonb),
                 special_requests = COALESCE($9, special_requests)
             WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
            [
              tenantUuid,
              targetRes.reservation_id,
              nextAdults,
              nextChildren.length,
              nextChildren,
              nextBoard,
              finalTotal,
              breakdownJson,
              payload.specialRequests ?? null,
            ],
          );
          return finalTotal;
        });

        return recordAuditAndIdempotency({
          ok: true,
          statusCode: 200,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          reservationId: targetRes.reservation_id,
          pnrCode: targetRes.pnr_code,
          reservationStatus: modified.reservation_status,
          agreedTotalTry: updatedTotal,
          reservation: { ...modified, agreed_total_try: updatedTotal },
        });
      } catch (err) {
        const msg = (err as Error).message;
        return recordAuditAndIdempotency({
          ok: false,
          statusCode: msg.includes('RESTRICTION_VIOLATION') ? 422 : 400,
          action,
          channelCode,
          externalReservationId,
          idempotentReplay: false,
          error: 'OTA_MODIFY_FAILED',
          message: msg,
        });
      }
    }

    // 4. Handle CANCEL
    if (targetRes.reservation_status === 'CANCELLED') {
      return recordAuditAndIdempotency({
        ok: true,
        statusCode: 200,
        action,
        channelCode,
        externalReservationId,
        idempotentReplay: true,
        reservationId: targetRes.reservation_id,
        pnrCode: targetRes.pnr_code,
        reservationStatus: 'CANCELLED',
        cancellationPenaltyTry: '0.00',
      });
    }

    // P1-01: Forbid OTA cancellation once the guest has checked in or checked out
    if (
      targetRes.reservation_status === 'CHECKED_IN' ||
      targetRes.reservation_status === 'IN_HOUSE' ||
      targetRes.reservation_status === 'CHECKED_OUT'
    ) {
      return recordAuditAndIdempotency({
        ok: false,
        statusCode: 409,
        action,
        channelCode,
        externalReservationId,
        idempotentReplay: false,
        reservationId: targetRes.reservation_id,
        pnrCode: targetRes.pnr_code,
        reservationStatus: targetRes.reservation_status,
        error: 'OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN',
        message: `OTA cancellation rejected: reservation ${targetRes.pnr_code} is already ${targetRes.reservation_status}.`,
      });
    }

    // Evaluate real cancellation policy bound to the reservation's rate_plan_id -> cancel_policy_id
    const cancelOutcome = await this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const bdRes = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(COALESCE(current_business_date, CURRENT_DATE), 'YYYY-MM-DD') AS bd
         FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      const businessDate = bdRes.rows[0]?.bd ?? new Date().toISOString().slice(0, 10);
      const arrMs = new Date(`${targetRes.arrival_date}T00:00:00Z`).getTime();
      const bizMs = new Date(`${businessDate}T00:00:00Z`).getTime();
      const daysBefore = Math.floor((arrMs - bizMs) / 86400000);

      let penaltyMoney = Money.zero('TRY');
      if (targetRes.rate_plan_id) {
        const polRes = await client.query<{
          free_cancel_days_before: number;
          late_cancel_penalty_type: string;
          late_cancel_penalty_val: string;
        }>(
          `SELECT cp.free_cancel_days_before::int,
                  cp.late_cancel_penalty_type,
                  cp.late_cancel_penalty_val::text
           FROM public.rms_rate_plan rp
           INNER JOIN public.cancellation_deposit_policy cp ON cp.policy_id = rp.cancel_policy_id
           WHERE rp.tenant_id = $1::uuid AND rp.rate_plan_id = $2::uuid
           LIMIT 1`,
          [tenantUuid, targetRes.rate_plan_id],
        );
        const pol = polRes.rows[0];
        if (pol && daysBefore < pol.free_cancel_days_before) {
          const totalMoney = Money.from(targetRes.agreed_total_try || '0.00', 'TRY');
          const nights = Math.max(
            1,
            Math.round(
              (new Date(`${targetRes.departure_date}T00:00:00Z`).getTime() - arrMs) / 86400000,
            ),
          );
          if (pol.late_cancel_penalty_type === 'FULL_STAY') {
            penaltyMoney = totalMoney;
          } else if (pol.late_cancel_penalty_type === 'FIRST_NIGHT' || pol.late_cancel_penalty_type === 'FIRST_NIGHT_PENALTY') {
            penaltyMoney = Money.from(totalMoney.amount.dividedBy(nights), 'TRY');
          } else if (pol.late_cancel_penalty_type === 'PERCENTAGE' || pol.late_cancel_penalty_type === 'PERCENT_TOTAL') {
            penaltyMoney = Money.from(
              totalMoney.amount.times(toDecimal(pol.late_cancel_penalty_val)).dividedBy(100),
              'TRY',
            );
          } else if (pol.late_cancel_penalty_type === 'FLAT_TRY') {
            penaltyMoney = Money.from(pol.late_cancel_penalty_val, 'TRY');
          }
        }
      }

      const reason = payload.cancellationReason?.trim() || `OTA_CANCEL:${channelCode}:${externalReservationId}`;
      const penaltyTryStr = penaltyMoney.amount.toFixed(2);
      await lifecycleRepo.transitionReservationStatusTx(
        client,
        tenantUuid,
        targetRes.reservation_id,
        'CANCELLED',
        {
          cancellationReason: reason,
          cancellationPenaltyTry: Number(penaltyTryStr),
        },
      );

      return { penaltyTry: penaltyTryStr };
    });

    return recordAuditAndIdempotency({
      ok: true,
      statusCode: 200,
      action,
      channelCode,
      externalReservationId,
      idempotentReplay: false,
      reservationId: targetRes.reservation_id,
      pnrCode: targetRes.pnr_code,
      reservationStatus: 'CANCELLED',
      cancellationPenaltyTry: cancelOutcome.penaltyTry,
    });
  }
}
