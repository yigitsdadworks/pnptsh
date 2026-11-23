/**
 * @panoptesh/db — Canonical Physical Unit Repository (`public.physical_unit`)
 *
 * Strictly parameterized ($1..$n) tenant-scoped OLTP repository operating directly
 * on `public.physical_unit` inside `withTenantTransaction`.
 */

import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface PhysicalUnitRow {
  readonly unit_id: string;
  readonly tenant_id: string;
  readonly seller_vkn_id: string | null;
  readonly unit_number: string;
  readonly block_id: string;
  readonly floor_number: number;
  readonly hk_section_code: string;
  readonly category_id: string;
  readonly kale_lock_door_addr: string | null;
  readonly kale_lock_is_online: boolean;
  readonly fo_occupancy_status: string;
  readonly hk_condition_status: string;
  readonly connecting_door_bolted: boolean;
  readonly is_wheelchair_accessible: boolean;
  readonly wan_partition_lease_owner: string;
}

export interface UpsertPhysicalUnitInput {
  readonly unitId: string;
  readonly sellerVknId?: string | null;
  readonly unitNumber: string;
  readonly blockId: string;
  readonly floorNumber: number;
  readonly hkSectionCode: string;
  readonly categoryId: string;
  readonly kaleLockDoorAddr?: string | null;
  readonly kaleLockIsOnline?: boolean;
  readonly foOccupancyStatus: string;
  readonly hkConditionStatus: string;
  readonly connectingDoorBolted?: boolean;
  readonly isWheelchairAccessible?: boolean;
  readonly wanPartitionLeaseOwner?: string;
}

export class CanonicalUnitRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async listUnits(tenantId: string, limit = 500): Promise<PhysicalUnitRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PhysicalUnitRow>(
        `SELECT unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
                hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
                fo_occupancy_status, hk_condition_status, connecting_door_bolted,
                is_wheelchair_accessible, wan_partition_lease_owner
         FROM public.physical_unit
         WHERE tenant_id = $1::uuid
         ORDER BY unit_number ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async findByUnitNumber(
    tenantId: string,
    unitNumber: string,
  ): Promise<PhysicalUnitRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PhysicalUnitRow>(
        `SELECT unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
                hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
                fo_occupancy_status, hk_condition_status, connecting_door_bolted,
                is_wheelchair_accessible, wan_partition_lease_owner
         FROM public.physical_unit
         WHERE tenant_id = $1::uuid AND unit_number = $2
         LIMIT 1`,
        [tenantId, unitNumber],
      );
      return res.rows[0] ?? null;
    });
  }

  public async upsertUnit(
    tenantId: string,
    input: UpsertPhysicalUnitInput,
  ): Promise<PhysicalUnitRow> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PhysicalUnitRow>(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
           fo_occupancy_status, hk_condition_status, connecting_door_bolted,
           is_wheelchair_accessible, wan_partition_lease_owner
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, $6,
           $7, $8::uuid, $9, $10,
           $11, $12, $13, $14, $15
         )
         ON CONFLICT (unit_id) DO UPDATE SET
           fo_occupancy_status = EXCLUDED.fo_occupancy_status,
           hk_condition_status = EXCLUDED.hk_condition_status,
           kale_lock_is_online = EXCLUDED.kale_lock_is_online,
           wan_partition_lease_owner = EXCLUDED.wan_partition_lease_owner
         RETURNING unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
                   hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
                   fo_occupancy_status, hk_condition_status, connecting_door_bolted,
                   is_wheelchair_accessible, wan_partition_lease_owner`,
        [
          input.unitId,
          tenantId,
          input.sellerVknId ?? null,
          input.unitNumber,
          input.blockId,
          input.floorNumber,
          input.hkSectionCode,
          input.categoryId,
          input.kaleLockDoorAddr ?? null,
          input.kaleLockIsOnline ?? true,
          input.foOccupancyStatus,
          input.hkConditionStatus,
          input.connectingDoorBolted ?? false,
          input.isWheelchairAccessible ?? false,
          input.wanPartitionLeaseOwner ?? 'EDGE_PRIMARY',
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to upsert physical_unit ${input.unitNumber}`);
      }
      return row;
    });
  }

  public async updateUnitStatus(
    tenantId: string,
    unitId: string,
    patch: {
      readonly foOccupancyStatus?: string;
      readonly hkConditionStatus?: string;
      readonly kaleLockIsOnline?: boolean;
    },
  ): Promise<PhysicalUnitRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PhysicalUnitRow>(
        `UPDATE public.physical_unit
         SET fo_occupancy_status = COALESCE($3, fo_occupancy_status),
             hk_condition_status = COALESCE($4, hk_condition_status),
             kale_lock_is_online = COALESCE($5, kale_lock_is_online)
         WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
         RETURNING unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
                   hk_section_code, category_id, kale_lock_door_addr, kale_lock_is_online,
                   fo_occupancy_status, hk_condition_status, connecting_door_bolted,
                   is_wheelchair_accessible, wan_partition_lease_owner`,
        [
          tenantId,
          unitId,
          patch.foOccupancyStatus ?? null,
          patch.hkConditionStatus ?? null,
          patch.kaleLockIsOnline ?? null,
        ],
      );
      return res.rows[0] ?? null;
    });
  }
}
