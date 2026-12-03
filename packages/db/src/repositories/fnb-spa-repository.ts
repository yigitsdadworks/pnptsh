/**
 * @panoptesh/db — Canonical F&B, POS, KDS, Spa & WMS Repository
 * (`public.pos_check_header`, `public.pos_kds_ticket_state`, `public.spa_appointment_booking`,
 *  `public.wms_depot_physical_lot`, `public.wms_purchase_order`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';

export interface PosCheckHeaderRow {
  readonly pos_check_id: string;
  readonly tenant_id: string;
  readonly profit_center_id: string;
  readonly seller_vkn_id: string;
  readonly business_date: string;
  readonly guest_cover_count: number;
  readonly settlement_tender: string | null;
  readonly e_adisyon_ettn_uuid: string | null;
}

export interface WmsLotRow {
  readonly lot_id: string;
  readonly tenant_id: string;
  readonly depot_id: string;
  readonly sku_id: string;
  readonly expiry_date_skt: string;
  readonly qty_on_hand_stock_uom: string;
}

export class CanonicalFnbSpaRepository {
  constructor(private readonly driver: SqlQueryDriver) {}

  public async openPosCheck(
    tenantId: string,
    input: {
      readonly posCheckId?: string;
      readonly profitCenterId: string;
      readonly sellerVknId: string;
      readonly waiterUserId: string;
      readonly stayId?: string | null;
      readonly folioWindowId?: string | null;
      readonly businessDate: string;
      readonly guestCoverCount: number;
    },
  ): Promise<PosCheckHeaderRow> {
    const posCheckId = input.posCheckId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<PosCheckHeaderRow>(
        `INSERT INTO public.pos_check_header (
           pos_check_id, check_id, tenant_id, profit_center_id, outlet_id,
           seller_vkn_id, waiter_user_id, stay_id, folio_window_id,
           business_date, opened_at, guest_cover_count, voluntary_tip_amt_try
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $3::uuid,
           $4::uuid, $5::uuid, $6::uuid, $7::uuid,
           $8::date, NOW(), $9, 0.00
         )
         ON CONFLICT (pos_check_id) DO UPDATE SET
           guest_cover_count = EXCLUDED.guest_cover_count
         RETURNING pos_check_id, tenant_id, profit_center_id, seller_vkn_id,
                   business_date::text, guest_cover_count, settlement_tender, e_adisyon_ettn_uuid`,
        [
          posCheckId,
          tenantId,
          input.profitCenterId,
          input.sellerVknId,
          input.waiterUserId,
          input.stayId ?? null,
          input.folioWindowId ?? null,
          input.businessDate,
          input.guestCoverCount,
        ],
      );
      const row = res.rows[0];
      if (!row) throw new Error(`Failed to persist pos_check_header ${posCheckId}`);
      return row;
    });
  }

  public async depleteFefoLotAtomic(
    tenantId: string,
    lotId: string,
    quantityToDeplete: string,
  ): Promise<WmsLotRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<WmsLotRow>(
        `UPDATE public.wms_depot_physical_lot
         SET qty_on_hand_stock_uom = qty_on_hand_stock_uom - $3::numeric
         WHERE tenant_id = $1::uuid
           AND lot_id = $2::uuid
           AND qty_on_hand_stock_uom >= $3::numeric
         RETURNING lot_id, tenant_id, depot_id, sku_id, expiry_date_skt::text, qty_on_hand_stock_uom::text`,
        [tenantId, lotId, quantityToDeplete],
      );
      if (res.rowCount === 0 || !res.rows[0]) {
        const err = new Error(
          `INSUFFICIENT_FEFO_LOT_STOCK: Lot ${lotId} cannot deplete ${quantityToDeplete} (insufficient on-hand stock or lot not found)`,
        ) as Error & { code: string };
        err.code = 'INSUFFICIENT_FEFO_LOT_STOCK';
        throw err;
      }
      return res.rows[0];
    });
  }

  public async listExpiringFefoLots(
    tenantId: string,
    limit = 100,
  ): Promise<WmsLotRow[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<WmsLotRow>(
        `SELECT lot_id, tenant_id, depot_id, sku_id, expiry_date_skt::text, qty_on_hand_stock_uom::text
         FROM public.wms_depot_physical_lot
         WHERE tenant_id = $1::uuid AND qty_on_hand_stock_uom > 0
         ORDER BY expiry_date_skt ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }

  public async listPendingPurchaseOrders(
    tenantId: string,
    limit = 100,
  ): Promise<Array<{ po_id: string; po_number: string; po_status: string; expected_delivery_date: string }>> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{
        po_id: string;
        po_number: string;
        po_status: string;
        expected_delivery_date: string;
      }>(
        `SELECT po_id, po_number, po_status, expected_delivery_date::text
         FROM public.wms_purchase_order
         WHERE tenant_id = $1::uuid
         ORDER BY expected_delivery_date ASC
         LIMIT $2`,
        [tenantId, limit],
      );
      return res.rows;
    });
  }
}
