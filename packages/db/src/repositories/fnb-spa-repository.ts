/**
 * @panoptesh/db — Canonical F&B, POS, KDS, Spa & WMS Repository
 * (`public.pos_check_header`, `public.pos_kds_ticket_state`, `public.spa_appointment_booking`,
 *  `public.wms_depot_physical_lot`, `public.wms_purchase_order`)
 */

import crypto from 'node:crypto';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';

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

export interface BomIngredientSpec {
  readonly skuId: string;
  readonly skuCode: string;
  readonly skuNameTr: string;
  readonly unit: string;
  readonly qtyPerPortion: string;
  readonly recipeId: string;
  readonly movingWeightedAvgTry: string;
}

export interface FefoSkuDepletionResult {
  readonly skuId: string;
  readonly requestedQty: string;
  readonly totalDepletedQty: string;
  readonly shortfallQty: string;
  readonly depletedLots: ReadonlyArray<{
    readonly lotId: string;
    readonly skuId: string;
    readonly depotId: string;
    readonly expiryDateSkt: string;
    readonly depletedQty: string;
    readonly remainingQty: string;
    readonly unitCostTry: string;
    readonly movementId: string;
  }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolve real BOM recipe ingredients from PostgreSQL (`pos_menu_plu_item` ->
 * `culinary_recipe_bom_header` -> `culinary_recipe_bom_line` -> `wms_sku_master`),
 * supporting lookup by `plu_id`, `plu_code`, or `item_name_tr`, and recursively
 * expanding sub-recipes (`component_sub_recipe_id`).
 */
export async function resolvePosBomRecipeIngredientsTx(
  client: DatabaseQueryClient,
  tenantId: string,
  menuItemRef: { readonly pluId?: string; readonly pluCode?: string; readonly itemName?: string },
): Promise<BomIngredientSpec[]> {
  let recipeId: string | null = null;
  if (menuItemRef.pluId && UUID_REGEX.test(menuItemRef.pluId)) {
    const res = await client.query<{ recipe_id: string | null }>(
      `SELECT recipe_id::text
         FROM public.pos_menu_plu_item
        WHERE tenant_id = $1::uuid AND plu_id = $2::uuid
        LIMIT 1`,
      [tenantId, menuItemRef.pluId],
    );
    recipeId = res.rows[0]?.recipe_id ?? null;
  }
  if (!recipeId && menuItemRef.pluCode) {
    const res = await client.query<{ recipe_id: string | null }>(
      `SELECT recipe_id::text
         FROM public.pos_menu_plu_item
        WHERE tenant_id = $1::uuid AND UPPER(plu_code) = UPPER($2)
        LIMIT 1`,
      [tenantId, menuItemRef.pluCode.trim()],
    );
    recipeId = res.rows[0]?.recipe_id ?? null;
  }
  if (!recipeId && menuItemRef.itemName) {
    const res = await client.query<{ recipe_id: string | null }>(
      `SELECT recipe_id::text
         FROM public.pos_menu_plu_item
        WHERE tenant_id = $1::uuid AND LOWER(item_name_tr) = LOWER($2)
        LIMIT 1`,
      [tenantId, menuItemRef.itemName.trim()],
    );
    recipeId = res.rows[0]?.recipe_id ?? null;
  }
  if (!recipeId) {
    return [];
  }

  const res = await client.query<{
    sku_id: string;
    sku_code: string;
    sku_name_tr: string;
    recipe_uom: string;
    qty_per_portion: string;
    root_recipe_id: string;
    moving_weighted_avg_try: string;
  }>(
    `WITH RECURSIVE bom_tree AS (
       SELECT
         h.recipe_id AS root_recipe_id,
         bl.component_sku_id,
         bl.component_sub_recipe_id,
         (
           bl.gross_qty_recipe_uom
           / GREATEST(COALESCE(h.portion_yield_count, 1.00), 0.0001)
           / GREATEST(COALESCE(bl.trim_yield_pct, 100.00) / 100.00, 0.01)
         )::numeric(18,4) AS effective_qty,
         1 AS depth
       FROM public.culinary_recipe_bom_header h
       JOIN public.culinary_recipe_bom_line bl
         ON bl.parent_recipe_id = h.recipe_id
        AND bl.tenant_id = h.tenant_id
       WHERE h.tenant_id = $1::uuid
         AND h.recipe_id = $2::uuid

       UNION ALL

       SELECT
         bt.root_recipe_id,
         sub_bl.component_sku_id,
         sub_bl.component_sub_recipe_id,
         (
           bt.effective_qty * sub_bl.gross_qty_recipe_uom
           / GREATEST(COALESCE(sub_h.portion_yield_count, 1.00), 0.0001)
           / GREATEST(COALESCE(sub_bl.trim_yield_pct, 100.00) / 100.00, 0.01)
         )::numeric(18,4) AS effective_qty,
         bt.depth + 1 AS depth
       FROM bom_tree bt
       JOIN public.culinary_recipe_bom_header sub_h
         ON sub_h.recipe_id = bt.component_sub_recipe_id
        AND sub_h.tenant_id = $1::uuid
       JOIN public.culinary_recipe_bom_line sub_bl
         ON sub_bl.parent_recipe_id = sub_h.recipe_id
        AND sub_bl.tenant_id = $1::uuid
       WHERE bt.component_sub_recipe_id IS NOT NULL
         AND bt.depth < 6
     )
     SELECT
       s.sku_id::text AS sku_id,
       s.sku_code,
       s.sku_name_tr,
       s.recipe_uom,
       SUM(bt.effective_qty)::numeric(18,4)::text AS qty_per_portion,
       bt.root_recipe_id::text AS root_recipe_id,
       s.moving_weighted_avg_try::numeric(18,4)::text AS moving_weighted_avg_try
     FROM bom_tree bt
     JOIN public.wms_sku_master s
       ON s.sku_id = bt.component_sku_id
      AND s.tenant_id = $1::uuid
     WHERE bt.component_sku_id IS NOT NULL
     GROUP BY s.sku_id, s.sku_code, s.sku_name_tr, s.recipe_uom, bt.root_recipe_id, s.moving_weighted_avg_try
     ORDER BY s.sku_code ASC`,
    [tenantId, recipeId],
  );

  return res.rows.map((r) => ({
    skuId: r.sku_id,
    skuCode: r.sku_code,
    skuNameTr: r.sku_name_tr,
    unit: r.recipe_uom,
    qtyPerPortion: r.qty_per_portion,
    recipeId: r.root_recipe_id,
    movingWeightedAvgTry: r.moving_weighted_avg_try,
  }));
}

/**
 * Atomically deplete a target SKU across `public.wms_depot_physical_lot` ordered by
 * `expiry_date_skt ASC` (`FOR UPDATE SKIP LOCKED`), filtered strictly by
 * `WHERE tenant_id = $1::uuid AND sku_id = $2::uuid`.
 */
export async function depleteFefoBySkuAtomicTx(
  client: DatabaseQueryClient,
  tenantId: string,
  skuId: string,
  quantityToDeplete: string,
  options?: {
    readonly movementType?: string;
    readonly businessDate?: string;
    readonly sellerVknId?: string | null;
    readonly requireFullStock?: boolean;
  },
): Promise<FefoSkuDepletionResult> {
  const requestedNum = Number(quantityToDeplete);
  if (!Number.isFinite(requestedNum) || requestedNum <= 0) {
    throw new Error(`INVALID_DEPLETION_QUANTITY: quantityToDeplete must be > 0 (got ${quantityToDeplete})`);
  }
  if (!UUID_REGEX.test(skuId)) {
    throw new Error(`INVALID_SKU_ID: skuId must be a valid UUID (got ${skuId})`);
  }

  const movementType = (options?.movementType ?? 'POS_BOM_DEPLETION').slice(0, 32);
  const businessDate = options?.businessDate ?? new Date().toISOString().slice(0, 10);

  const lotRes = await client.query<{
    lot_id: string;
    seller_vkn_id: string | null;
    depot_id: string;
    sku_id: string;
    expiry_date_skt: string;
    qty_on_hand_stock_uom: string;
    lot_purchase_unit_cost: string;
  }>(
    `SELECT lot_id::text, seller_vkn_id::text, depot_id::text, sku_id::text,
            expiry_date_skt::text, qty_on_hand_stock_uom::text, lot_purchase_unit_cost::text
       FROM public.wms_depot_physical_lot
      WHERE tenant_id = $1::uuid
        AND sku_id = $2::uuid
        AND qty_on_hand_stock_uom > 0
      ORDER BY expiry_date_skt ASC, received_date ASC, lot_id ASC
      FOR UPDATE SKIP LOCKED`,
    [tenantId, skuId],
  );

  // Integer scaled to 10_000 (4 decimal places matching numeric(18,4))
  let remainingUnits = Math.round(requestedNum * 10000);
  const depletedLots: Array<{
    lotId: string;
    skuId: string;
    depotId: string;
    expiryDateSkt: string;
    depletedQty: string;
    remainingQty: string;
    unitCostTry: string;
    movementId: string;
  }> = [];

  for (const lot of lotRes.rows) {
    if (remainingUnits <= 0) break;
    const lotOnHandUnits = Math.round(Number(lot.qty_on_hand_stock_uom) * 10000);
    if (lotOnHandUnits <= 0) continue;

    const takeUnits = Math.min(remainingUnits, lotOnHandUnits);
    const takeStr = (takeUnits / 10000).toFixed(4);
    const updatedRes = await client.query<{ qty_on_hand_stock_uom: string }>(
      `UPDATE public.wms_depot_physical_lot
          SET qty_on_hand_stock_uom = qty_on_hand_stock_uom - $3::numeric(18,4)
        WHERE tenant_id = $1::uuid
          AND lot_id = $2::uuid
          AND sku_id = $4::uuid
          AND qty_on_hand_stock_uom >= $3::numeric(18,4)
        RETURNING qty_on_hand_stock_uom::text`,
      [tenantId, lot.lot_id, takeStr, skuId],
    );
    if (!updatedRes.rows[0]) continue;

    const movementId = crypto.randomUUID();
    const negQtyStr = (-takeUnits / 10000).toFixed(4);
    const effectiveVkn = lot.seller_vkn_id ?? options?.sellerVknId ?? null;
    await client.query(
      `INSERT INTO public.wms_stock_movement_ledger (
         movement_id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type,
         qty_delta_stock_uom, weighted_avg_unit_cost, actual_consumption_qty, theoretical_recipe_qty, business_date
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6,
         $7::numeric(18,4), $8::numeric(18,4), $9::numeric(18,4), $9::numeric(18,4), $10::date
       )`,
      [
        movementId,
        tenantId,
        effectiveVkn,
        lot.lot_id,
        skuId,
        movementType,
        negQtyStr,
        lot.lot_purchase_unit_cost,
        takeStr,
        businessDate,
      ],
    );

    depletedLots.push({
      lotId: lot.lot_id,
      skuId,
      depotId: lot.depot_id,
      expiryDateSkt: lot.expiry_date_skt,
      depletedQty: takeStr,
      remainingQty: Number(updatedRes.rows[0].qty_on_hand_stock_uom).toFixed(4),
      unitCostTry: lot.lot_purchase_unit_cost,
      movementId,
    });
    remainingUnits -= takeUnits;
  }

  if (options?.requireFullStock && remainingUnits > 0) {
    const err = new Error(
      `INSUFFICIENT_FEFO_LOT_STOCK: SKU ${skuId} short by ${(remainingUnits / 10000).toFixed(4)}`,
    ) as Error & { code: string };
    err.code = 'INSUFFICIENT_FEFO_LOT_STOCK';
    throw err;
  }

  const totalDepletedUnits = Math.round(requestedNum * 10000) - remainingUnits;
  return {
    skuId,
    requestedQty: (Math.round(requestedNum * 10000) / 10000).toFixed(4),
    totalDepletedQty: (totalDepletedUnits / 10000).toFixed(4),
    shortfallQty: (remainingUnits / 10000).toFixed(4),
    depletedLots,
  };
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
    skuId?: string,
  ): Promise<WmsLotRow | null> {
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<WmsLotRow>(
        `UPDATE public.wms_depot_physical_lot
         SET qty_on_hand_stock_uom = qty_on_hand_stock_uom - $3::numeric
         WHERE tenant_id = $1::uuid
           AND lot_id = $2::uuid
           AND ($4::uuid IS NULL OR sku_id = $4::uuid)
           AND qty_on_hand_stock_uom >= $3::numeric
         RETURNING lot_id, tenant_id, depot_id, sku_id, expiry_date_skt::text, qty_on_hand_stock_uom::text`,
        [tenantId, lotId, quantityToDeplete, skuId ?? null],
      );
      if (res.rowCount === 0 || !res.rows[0]) {
        const err = new Error(
          `INSUFFICIENT_FEFO_LOT_STOCK: Lot ${lotId} cannot deplete ${quantityToDeplete} (insufficient on-hand stock, SKU mismatch, or lot not found)`,
        ) as Error & { code: string };
        err.code = 'INSUFFICIENT_FEFO_LOT_STOCK';
        throw err;
      }
      return res.rows[0];
    });
  }

  public async depleteFefoBySkuAtomic(
    tenantId: string,
    skuId: string,
    quantityToDeplete: string,
    options?: {
      readonly movementType?: string;
      readonly businessDate?: string;
      readonly sellerVknId?: string | null;
      readonly requireFullStock?: boolean;
    },
  ): Promise<FefoSkuDepletionResult> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      depleteFefoBySkuAtomicTx(client, tenantId, skuId, quantityToDeplete, options),
    );
  }

  public async resolveBomRecipeIngredients(
    tenantId: string,
    menuItemRef: { readonly pluId?: string; readonly pluCode?: string; readonly itemName?: string },
  ): Promise<BomIngredientSpec[]> {
    return this.driver.withTenantTransaction(tenantId, async (client) =>
      resolvePosBomRecipeIngredientsTx(client, tenantId, menuItemRef),
    );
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
