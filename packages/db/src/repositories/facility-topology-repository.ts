/**
 * @panoptesh/db — Canonical Facility Topology Repository
 *
 * Implements 100% PostgreSQL-backed two-layer facility inventory management:
 *   Layer 1: Facility Buildings / Sections (`public.campus_building_block`)
 *            e.g. "A Blok" (`A-BLOK`), "Hotel" (`HOTEL`), "Thermal Villas" (`VILLAS`)
 *   Layer 2: Unique Rooms / Flats / Physical Units (`public.physical_unit`)
 *            e.g. "A101", "A102", "H204" linked by FK `block_id` -> `campus_building_block(block_id)`
 *   Supporting: Unit Categories (`public.unit_category`) & Lock-Off DAG (`public.lock_off_dag_edge`)
 *
 * All queries are strictly parameterized ($1..$n) and executed inside
 * `driver.withTenantTransaction(tenantUuid, ...)` with forced PostgreSQL RLS.
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface FacilityBuildingRow {
  readonly block_id: string;
  readonly tenant_id: string;
  readonly block_code: string;
  readonly block_name: string;
  readonly block_type: string;
  readonly default_changeover_day: number | null;
  readonly kbs_authority_type: string;
  readonly kbs_tesis_kodu: string | null;
  readonly unit_count: number;
}

export interface UnitCategoryRow {
  readonly category_id: string;
  readonly tenant_id: string;
  readonly category_code: string;
  readonly category_name_tr: string;
  readonly is_composite_parent: boolean;
  readonly base_occupancy_adults: number;
  readonly max_adults: number;
  readonly max_children: number;
  readonly max_infants: number;
  readonly hk_stayover_credits: string;
  readonly hk_departure_credits: string;
  readonly overbooking_buffer_qty: number;
}

export interface FacilityUnitTopologyRow {
  readonly unit_id: string;
  readonly tenant_id: string;
  readonly unit_number: string;
  readonly block_id: string;
  readonly block_code: string;
  readonly block_name: string;
  readonly block_type: string;
  readonly category_id: string;
  readonly category_code: string;
  readonly category_name_tr: string;
  readonly floor_number: number;
  readonly hk_section_code: string;
  readonly fo_occupancy_status: string;
  readonly hk_condition_status: string;
  readonly kale_lock_door_addr: string | null;
  readonly kale_lock_is_online: boolean;
  readonly connecting_door_bolted: boolean;
  readonly is_wheelchair_accessible: boolean;
}

export interface LockOffEdgeRow {
  readonly tenant_id: string;
  readonly parent_unit_id: string;
  readonly parent_unit_number: string;
  readonly child_unit_id: string;
  readonly child_unit_number: string;
  readonly connecting_door_id: string;
}

export interface PropertyProfileRow {
  readonly tenant_id: string;
  readonly campus_code: string;
  readonly campus_name: string;
  readonly current_business_date: string;
  readonly default_currency: string;
  readonly property_address: string | null;
  readonly city: string | null;
  readonly country_iso2: string;
  readonly phone: string | null;
  readonly email: string | null;
  readonly timezone: string;
  readonly default_checkin_time: string;
  readonly default_checkout_time: string;
}

export interface FacilityTopologySnapshot {
  readonly tenantId: string;
  readonly tenantUuid: string;
  readonly buildings: readonly FacilityBuildingRow[];
  readonly categories: readonly UnitCategoryRow[];
  readonly units: readonly FacilityUnitTopologyRow[];
  readonly lockOffEdges: readonly LockOffEdgeRow[];
}

export interface CreateBuildingInput {
  readonly blockCode: string;
  readonly blockName: string;
  readonly blockType?: string;
  readonly defaultChangeoverDay?: number | null;
  readonly kbsAuthorityType?: string;
  readonly kbsTesisKodu?: string | null;
}

export interface CreateUnitCategoryInput {
  readonly categoryCode: string;
  readonly categoryNameTr: string;
  readonly isCompositeParent?: boolean;
  readonly baseOccupancyAdults?: number;
  readonly maxAdults?: number;
  readonly maxChildren?: number;
  readonly maxInfants?: number;
}

export interface CreateFacilityUnitInput {
  readonly unitNumber: string;
  readonly blockId: string;
  readonly categoryId?: string | null;
  readonly floorNumber?: number;
  readonly hkSectionCode?: string;
  readonly foOccupancyStatus?: string;
  readonly hkConditionStatus?: string;
  readonly kaleLockDoorAddr?: string | null;
  readonly kaleLockIsOnline?: boolean;
  readonly connectingDoorBolted?: boolean;
  readonly isWheelchairAccessible?: boolean;
}

function normalizeTenantUuid(tenantId: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(tenantId)) return tenantId.toLowerCase();
  return toDeterministicUuid('tenant', tenantId);
}

async function ensureTenantCampusExists(
  client: DatabaseQueryClient,
  tenantUuid: string,
  rawTenantId: string,
): Promise<void> {
  const campusCode = `CMP-${tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  await client.query(
    `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
     VALUES ($1::uuid, $2, $3, $4::date)
     ON CONFLICT (tenant_id) DO NOTHING`,
    [tenantUuid, campusCode, `Panoptes Campus (${rawTenantId})`, todayIso],
  );
}

async function ensureDefaultUnitCategory(
  client: DatabaseQueryClient,
  tenantUuid: string,
): Promise<string> {
  const existing = await client.query<{ category_id: string }>(
    `SELECT category_id FROM public.unit_category WHERE tenant_id = $1::uuid ORDER BY category_code ASC LIMIT 1`,
    [tenantUuid],
  );
  if (existing.rows[0]?.category_id) {
    return existing.rows[0].category_id;
  }
  const inserted = await client.query<{ category_id: string }>(
    `INSERT INTO public.unit_category (
       category_id, tenant_id, category_code, category_name_tr,
       is_composite_parent, base_occupancy_adults, max_adults, max_children, max_infants
     ) VALUES (
       $1::uuid, $2::uuid, 'STD-1+1', 'Standard 1+1 Room / Flat',
       false, 2, 3, 2, 1
     )
     ON CONFLICT (tenant_id, category_code) DO UPDATE SET category_name_tr = EXCLUDED.category_name_tr
     RETURNING category_id`,
    [crypto.randomUUID(), tenantUuid],
  );
  return inserted.rows[0]!.category_id;
}

export class FacilityTopologyRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listBuildings(tenantId: string): Promise<FacilityBuildingRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<FacilityBuildingRow>(
        `SELECT b.block_id,
                b.tenant_id,
                b.block_code,
                b.block_name,
                b.block_type,
                b.default_changeover_day,
                b.kbs_authority_type,
                b.kbs_tesis_kodu,
                COUNT(u.unit_id)::int AS unit_count
         FROM public.campus_building_block b
         LEFT JOIN public.physical_unit u
           ON u.block_id = b.block_id AND u.tenant_id = b.tenant_id
         WHERE b.tenant_id = $1::uuid
         GROUP BY b.block_id
         ORDER BY b.block_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async createBuilding(
    tenantId: string,
    input: CreateBuildingInput,
  ): Promise<FacilityBuildingRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const blockCode = input.blockCode.trim().toUpperCase().slice(0, 16);
    const blockName = input.blockName.trim();
    const blockType = (input.blockType ?? 'HOTEL').trim().toUpperCase().slice(0, 24);
    const kbsAuthorityType = (input.kbsAuthorityType ?? 'JANDARMA').trim().toUpperCase().slice(0, 20);
    if (!blockCode || !blockName) {
      throw new Error('BUILDING_CODE_AND_NAME_REQUIRED');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampusExists(client, tenantUuid, tenantId);
      const res = await client.query<FacilityBuildingRow>(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type,
           default_changeover_day, kbs_authority_type, kbs_tesis_kodu
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8
         )
         ON CONFLICT (tenant_id, block_code) DO UPDATE SET
           block_name = EXCLUDED.block_name,
           block_type = EXCLUDED.block_type,
           default_changeover_day = EXCLUDED.default_changeover_day,
           kbs_authority_type = EXCLUDED.kbs_authority_type,
           kbs_tesis_kodu = EXCLUDED.kbs_tesis_kodu
         RETURNING block_id, tenant_id, block_code, block_name, block_type,
                   default_changeover_day, kbs_authority_type, kbs_tesis_kodu,
                   0::int AS unit_count`,
        [
          crypto.randomUUID(),
          tenantUuid,
          blockCode,
          blockName,
          blockType,
          input.defaultChangeoverDay ?? null,
          kbsAuthorityType,
          input.kbsTesisKodu?.trim() || null,
        ],
      );
      return res.rows[0]!;
    });
  }

  public async deleteBuilding(tenantId: string, blockId: string): Promise<boolean> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query(
        `DELETE FROM public.campus_building_block
         WHERE tenant_id = $1::uuid AND block_id = $2::uuid`,
        [tenantUuid, blockId],
      );
      return (res.rowCount ?? 0) > 0;
    });
  }

  public async listCategories(tenantId: string): Promise<UnitCategoryRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<UnitCategoryRow>(
        `SELECT category_id, tenant_id, category_code, category_name_tr,
                is_composite_parent, base_occupancy_adults, max_adults,
                max_children, max_infants, hk_stayover_credits::text,
                hk_departure_credits::text, overbooking_buffer_qty
         FROM public.unit_category
         WHERE tenant_id = $1::uuid
         ORDER BY category_code ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async createCategory(
    tenantId: string,
    input: CreateUnitCategoryInput,
  ): Promise<UnitCategoryRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const categoryCode = input.categoryCode.trim().toUpperCase().slice(0, 24);
    const categoryNameTr = input.categoryNameTr.trim();
    if (!categoryCode || !categoryNameTr) {
      throw new Error('CATEGORY_CODE_AND_NAME_REQUIRED');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampusExists(client, tenantUuid, tenantId);
      const res = await client.query<UnitCategoryRow>(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           is_composite_parent, base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9
         )
         ON CONFLICT (tenant_id, category_code) DO UPDATE SET
           category_name_tr = EXCLUDED.category_name_tr,
           is_composite_parent = EXCLUDED.is_composite_parent,
           base_occupancy_adults = EXCLUDED.base_occupancy_adults,
           max_adults = EXCLUDED.max_adults,
           max_children = EXCLUDED.max_children,
           max_infants = EXCLUDED.max_infants
         RETURNING category_id, tenant_id, category_code, category_name_tr,
                   is_composite_parent, base_occupancy_adults, max_adults,
                   max_children, max_infants, hk_stayover_credits::text,
                   hk_departure_credits::text, overbooking_buffer_qty`,
        [
          crypto.randomUUID(),
          tenantUuid,
          categoryCode,
          categoryNameTr,
          Boolean(input.isCompositeParent),
          Math.max(1, Number(input.baseOccupancyAdults ?? 2)),
          Math.max(1, Number(input.maxAdults ?? 4)),
          Math.max(0, Number(input.maxChildren ?? 2)),
          Math.max(0, Number(input.maxInfants ?? 1)),
        ],
      );
      return res.rows[0]!;
    });
  }

  public async listUnitsWithTopology(
    tenantId: string,
    blockId?: string,
  ): Promise<FacilityUnitTopologyRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const params: unknown[] = [tenantUuid];
      let whereExtra = '';
      if (blockId) {
        params.push(blockId);
        whereExtra = 'AND u.block_id = $2::uuid';
      }
      const res = await client.query<FacilityUnitTopologyRow>(
        `SELECT u.unit_id,
                u.tenant_id,
                u.unit_number,
                u.block_id,
                b.block_code,
                b.block_name,
                b.block_type,
                u.category_id,
                c.category_code,
                c.category_name_tr,
                u.floor_number,
                u.hk_section_code,
                u.fo_occupancy_status,
                u.hk_condition_status,
                u.kale_lock_door_addr,
                u.kale_lock_is_online,
                u.connecting_door_bolted,
                u.is_wheelchair_accessible
         FROM public.physical_unit u
         INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
         INNER JOIN public.unit_category c ON c.category_id = u.category_id
         WHERE u.tenant_id = $1::uuid ${whereExtra}
         ORDER BY b.block_code ASC, u.floor_number ASC, u.unit_number ASC`,
        params,
      );
      return res.rows;
    });
  }

  public async createUnit(
    tenantId: string,
    input: CreateFacilityUnitInput,
  ): Promise<FacilityUnitTopologyRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const unitNumber = input.unitNumber.trim().slice(0, 16);
    if (!unitNumber) {
      throw new Error('UNIT_NUMBER_REQUIRED');
    }
    if (!input.blockId) {
      throw new Error('BUILDING_BLOCK_ID_REQUIRED');
    }

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampusExists(client, tenantUuid, tenantId);
      const resolvedCategoryId =
        input.categoryId && input.categoryId.trim()
          ? input.categoryId.trim()
          : await ensureDefaultUnitCategory(client, tenantUuid);

      const floorNumber = Number.isFinite(Number(input.floorNumber))
        ? Math.trunc(Number(input.floorNumber))
        : 1;
      const hkSectionCode = (input.hkSectionCode ?? `F${floorNumber}`).trim().toUpperCase().slice(0, 16);
      const foOccupancyStatus = (input.foOccupancyStatus ?? 'VACANT').trim().toUpperCase().slice(0, 32);
      const hkConditionStatus = (input.hkConditionStatus ?? 'INSPECTED').trim().toUpperCase().slice(0, 32);

      const inserted = await client.query<{ unit_id: string }>(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
           fo_occupancy_status, hk_condition_status, connecting_door_bolted,
           is_wheelchair_accessible
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5,
           $6, $7::uuid, $8, $9,
           $10, $11, $12, $13
         )
         ON CONFLICT (tenant_id, unit_number) DO UPDATE SET
           block_id = EXCLUDED.block_id,
           floor_number = EXCLUDED.floor_number,
           hk_section_code = EXCLUDED.hk_section_code,
           category_id = EXCLUDED.category_id,
           kale_lock_door_addr = EXCLUDED.kale_lock_door_addr,
           is_wheelchair_accessible = EXCLUDED.is_wheelchair_accessible
         RETURNING unit_id`,
        [
          crypto.randomUUID(),
          tenantUuid,
          unitNumber,
          input.blockId,
          floorNumber,
          hkSectionCode,
          resolvedCategoryId,
          input.kaleLockDoorAddr?.trim() || null,
          Boolean(input.kaleLockIsOnline ?? true),
          foOccupancyStatus,
          hkConditionStatus,
          Boolean(input.connectingDoorBolted ?? true),
          Boolean(input.isWheelchairAccessible ?? false),
        ],
      );

      const unitId = inserted.rows[0]!.unit_id;
      const full = await client.query<FacilityUnitTopologyRow>(
        `SELECT u.unit_id,
                u.tenant_id,
                u.unit_number,
                u.block_id,
                b.block_code,
                b.block_name,
                b.block_type,
                u.category_id,
                c.category_code,
                c.category_name_tr,
                u.floor_number,
                u.hk_section_code,
                u.fo_occupancy_status,
                u.hk_condition_status,
                u.kale_lock_door_addr,
                u.kale_lock_is_online,
                u.connecting_door_bolted,
                u.is_wheelchair_accessible
         FROM public.physical_unit u
         INNER JOIN public.campus_building_block b ON b.block_id = u.block_id
         INNER JOIN public.unit_category c ON c.category_id = u.category_id
         WHERE u.tenant_id = $1::uuid AND u.unit_id = $2::uuid`,
        [tenantUuid, unitId],
      );
      return full.rows[0]!;
    });
  }

  public async deleteUnit(tenantId: string, unitId: string): Promise<boolean> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query(
        `DELETE FROM public.physical_unit
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unitId],
      );
      return (res.rowCount ?? 0) > 0;
    });
  }

  public async listLockOffEdges(tenantId: string): Promise<LockOffEdgeRow[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<LockOffEdgeRow>(
        `SELECT e.tenant_id,
                e.parent_unit_id,
                pu.unit_number AS parent_unit_number,
                e.child_unit_id,
                cu.unit_number AS child_unit_number,
                e.connecting_door_id
         FROM public.lock_off_dag_edge e
         INNER JOIN public.physical_unit pu ON pu.unit_id = e.parent_unit_id
         INNER JOIN public.physical_unit cu ON cu.unit_id = e.child_unit_id
         WHERE e.tenant_id = $1::uuid
         ORDER BY pu.unit_number ASC, cu.unit_number ASC`,
        [tenantUuid],
      );
      return res.rows;
    });
  }

  public async createLockOffEdge(
    tenantId: string,
    parentUnitId: string,
    childUnitId: string,
    connectingDoorId?: string,
  ): Promise<LockOffEdgeRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    if (!parentUnitId || !childUnitId || parentUnitId === childUnitId) {
      throw new Error('LOCK_OFF_PARENT_AND_CHILD_MUST_BE_DISTINCT');
    }
    const doorId = (connectingDoorId?.trim() || `DOOR-${parentUnitId.slice(0, 6)}-${childUnitId.slice(0, 6)}`).slice(0, 32);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.lock_off_dag_edge (tenant_id, parent_unit_id, child_unit_id, connecting_door_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4)
         ON CONFLICT (tenant_id, parent_unit_id, child_unit_id) DO UPDATE SET
           connecting_door_id = EXCLUDED.connecting_door_id`,
        [tenantUuid, parentUnitId, childUnitId, doorId],
      );
      const res = await client.query<LockOffEdgeRow>(
        `SELECT e.tenant_id,
                e.parent_unit_id,
                pu.unit_number AS parent_unit_number,
                e.child_unit_id,
                cu.unit_number AS child_unit_number,
                e.connecting_door_id
         FROM public.lock_off_dag_edge e
         INNER JOIN public.physical_unit pu ON pu.unit_id = e.parent_unit_id
         INNER JOIN public.physical_unit cu ON cu.unit_id = e.child_unit_id
         WHERE e.tenant_id = $1::uuid AND e.parent_unit_id = $2::uuid AND e.child_unit_id = $3::uuid`,
        [tenantUuid, parentUnitId, childUnitId],
      );
      return res.rows[0]!;
    });
  }

  public async getPropertyProfile(tenantId: string): Promise<PropertyProfileRow | null> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampusExists(client, tenantUuid, tenantId);
      const res = await client.query<PropertyProfileRow>(
        `SELECT tenant_id, campus_code, campus_name,
                TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_business_date,
                TRIM(default_currency) AS default_currency,
                property_address, city, TRIM(country_iso2) AS country_iso2,
                phone, email, timezone,
                TO_CHAR(default_checkin_time, 'HH24:MI') AS default_checkin_time,
                TO_CHAR(default_checkout_time, 'HH24:MI') AS default_checkout_time
         FROM public.resort_tenant_campus
         WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return res.rows[0] ?? null;
    });
  }

  public async updatePropertyProfile(
    tenantId: string,
    patch: {
      readonly campusName?: string;
      readonly propertyAddress?: string;
      readonly city?: string;
      readonly countryIso2?: string;
      readonly phone?: string;
      readonly email?: string;
      readonly defaultCheckinTime?: string;
      readonly defaultCheckoutTime?: string;
    },
  ): Promise<PropertyProfileRow> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      await ensureTenantCampusExists(client, tenantUuid, tenantId);
      const res = await client.query<PropertyProfileRow>(
        `UPDATE public.resort_tenant_campus
         SET campus_name = COALESCE(NULLIF($2, ''), campus_name),
             property_address = COALESCE($3, property_address),
             city = COALESCE($4, city),
             country_iso2 = COALESCE(NULLIF($5, ''), country_iso2),
             phone = COALESCE($6, phone),
             email = COALESCE($7, email),
             default_checkin_time = COALESCE(NULLIF($8, '')::time, default_checkin_time),
             default_checkout_time = COALESCE(NULLIF($9, '')::time, default_checkout_time)
         WHERE tenant_id = $1::uuid
         RETURNING tenant_id, campus_code, campus_name,
                   TO_CHAR(current_business_date, 'YYYY-MM-DD') AS current_business_date,
                   TRIM(default_currency) AS default_currency,
                   property_address, city, TRIM(country_iso2) AS country_iso2,
                   phone, email, timezone,
                   TO_CHAR(default_checkin_time, 'HH24:MI') AS default_checkin_time,
                   TO_CHAR(default_checkout_time, 'HH24:MI') AS default_checkout_time`,
        [
          tenantUuid,
          patch.campusName?.trim() ?? '',
          patch.propertyAddress?.trim() ?? null,
          patch.city?.trim() ?? null,
          patch.countryIso2?.trim().toUpperCase().slice(0, 2) ?? '',
          patch.phone?.trim() ?? null,
          patch.email?.trim() ?? null,
          patch.defaultCheckinTime?.trim() ?? '',
          patch.defaultCheckoutTime?.trim() ?? '',
        ],
      );
      return res.rows[0]!;
    });
  }

  public async listTenantVknNumbers(tenantId: string): Promise<string[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ vkn_tax_number: string }>(
        `SELECT vkn_tax_number FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid ORDER BY created_at ASC`,
        [tenantUuid],
      );
      return res.rows.map((r) => r.vkn_tax_number);
    });
  }

  /**
   * Resolves per-staff authorized VKN tax numbers (Wave-17 Sprint 01: O-P2-9).
   * - If the staff row specifies explicit `allowedVknUuids`, resolves only those `legal_entity_vkn` rows.
   * - Otherwise, only D01 GM / System Admin / D16 Financial Controller receive the full tenant VKN list.
   * - All other roles default strictly to the tenant's `HOTEL_OPERATOR` / `OPERATOR_RESORT` VKN(s).
   */
  public async listScopedVknNumbers(
    tenantId: string,
    options?: {
      readonly allowedVknUuids?: readonly string[] | null;
      readonly roleCode?: string | null;
    },
  ): Promise<string[]> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const explicitUuids = (options?.allowedVknUuids ?? [])
      .map((id) => String(id).trim().toLowerCase())
      .filter((id) => uuidRe.test(id));
    const normRole = (options?.roleCode ?? '').trim().toUpperCase();
    const isFullVknRole =
      normRole === 'D01_GENERAL_MANAGER' ||
      normRole === 'D01_PLATFORM_SYSTEM_ADMINISTRATOR' ||
      normRole === 'D16_FINANCIAL_CONTROLLER' ||
      normRole === 'D16_CHIEF_FINANCIAL_OFFICER';

    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      if (explicitUuids.length > 0) {
        const res = await client.query<{ vkn_tax_number: string }>(
          `SELECT vkn_tax_number
             FROM public.legal_entity_vkn
            WHERE tenant_id = $1::uuid
              AND vkn_id = ANY($2::uuid[])
            ORDER BY created_at ASC`,
          [tenantUuid, explicitUuids],
        );
        return res.rows.map((r) => r.vkn_tax_number);
      }
      if (isFullVknRole) {
        const res = await client.query<{ vkn_tax_number: string }>(
          `SELECT vkn_tax_number
             FROM public.legal_entity_vkn
            WHERE tenant_id = $1::uuid
            ORDER BY created_at ASC`,
          [tenantUuid],
        );
        return res.rows.map((r) => r.vkn_tax_number);
      }
      const res = await client.query<{ vkn_tax_number: string }>(
        `SELECT vkn_tax_number
           FROM public.legal_entity_vkn
          WHERE tenant_id = $1::uuid
            AND entity_role IN ('HOTEL_OPERATOR', 'OPERATOR_RESORT')
          ORDER BY created_at ASC`,
        [tenantUuid],
      );
      return res.rows.map((r) => r.vkn_tax_number);
    });
  }

  public async getFullTopologySnapshot(tenantId: string): Promise<FacilityTopologySnapshot> {
    const tenantUuid = normalizeTenantUuid(tenantId);
    const [buildings, categories, units, lockOffEdges] = await Promise.all([
      this.listBuildings(tenantId),
      this.listCategories(tenantId),
      this.listUnitsWithTopology(tenantId),
      this.listLockOffEdges(tenantId),
    ]);
    return {
      tenantId,
      tenantUuid,
      buildings,
      categories,
      units,
      lockOffEdges,
    };
  }
}
