/**
 * @panoptesh/db — Canonical F&B, POS, KDS, Spa & WMS Repository
 * (`public.pos_check_header`, `public.pos_kds_ticket_state`, `public.spa_appointment_booking`,
 *  `public.wms_depot_physical_lot`, `public.wms_purchase_order`)
 */

import crypto from 'node:crypto';
import { Decimal, Money, toDecimal } from '@panoptesh/kernel';
import type { SqlQueryDriver } from '../pg-pool-driver.js';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';
import {
  PostgresSubjectEncryptionKeyRepository,
  encryptSubjectPiiFieldWithDek,
} from '../kvkk-crypto-shredder-and-outbox-worker.js';
import {
  normalizeStatutoryKdvPct,
  resolveOutputKdvGlAccount,
  resolveStatutoryTaxRatesTx,
} from './statutory-tax-rates.js';
import { resolveHotelOperatorVknIdTx } from '../tenant-context-resolver.js';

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
export interface DepleteFefoBySkuOptions {
  readonly depotId: string;
  readonly movementType?: string;
  readonly businessDate?: string;
  readonly sellerVknId?: string | null;
  readonly requireFullStock?: boolean;
  readonly actualConsumptionQty?: string | null;
  readonly theoreticalRecipeQty?: string | null;
}

export async function depleteFefoBySkuAtomicTx(
  client: DatabaseQueryClient,
  tenantId: string,
  skuId: string,
  quantityToDeplete: string,
  options: DepleteFefoBySkuOptions,
): Promise<FefoSkuDepletionResult> {
  const requestedDec = toDecimal(quantityToDeplete).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
  if (!requestedDec.isFinite() || requestedDec.lte(0)) {
    throw new Error(`INVALID_DEPLETION_QUANTITY: quantityToDeplete must be > 0 (got ${quantityToDeplete})`);
  }
  if (!UUID_REGEX.test(skuId)) {
    throw new Error(`INVALID_SKU_ID: skuId must be a valid UUID (got ${skuId})`);
  }
  const depotId = options?.depotId?.trim() ?? '';
  if (!depotId || !UUID_REGEX.test(depotId)) {
    throw new Error(`INVALID_DEPOT_ID: depotId is required and must be a valid UUID (got ${String(options?.depotId ?? '')})`);
  }

  const movementType = (options?.movementType ?? 'POS_BOM_DEPLETION').slice(0, 32);
  let businessDate = options?.businessDate?.trim() ?? '';
  if (!businessDate) {
    const bdRes = await client.query<{ bd: string | null }>(
      `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS bd
         FROM public.resort_tenant_campus
        WHERE tenant_id = $1::uuid
        LIMIT 1`,
      [tenantId],
    );
    businessDate = bdRes.rows[0]?.bd?.trim() ?? '';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(businessDate)) {
    throw new Error(
      `MISSING_PROPERTY_BUSINESS_DATE: Property current_business_date is required for FEFO depletion (tenant ${tenantId}).`,
    );
  }

  const totalActualDec =
    options?.actualConsumptionQty !== undefined && options?.actualConsumptionQty !== null
      ? toDecimal(options.actualConsumptionQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
      : null;
  const totalTheoreticalDec =
    options?.theoreticalRecipeQty !== undefined && options?.theoreticalRecipeQty !== null
      ? toDecimal(options.theoreticalRecipeQty).toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
      : null;
  if (totalActualDec !== null && (!totalActualDec.isFinite() || totalActualDec.lt(0))) {
    throw new Error(`INVALID_ACTUAL_CONSUMPTION_QTY: actualConsumptionQty must be >= 0 (got ${options.actualConsumptionQty})`);
  }
  if (totalTheoreticalDec !== null && (!totalTheoreticalDec.isFinite() || totalTheoreticalDec.lt(0))) {
    throw new Error(`INVALID_THEORETICAL_RECIPE_QTY: theoreticalRecipeQty must be >= 0 (got ${options.theoreticalRecipeQty})`);
  }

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
        AND expiry_date_skt >= $3::date
        AND depot_id = $4::uuid
        AND qty_on_hand_stock_uom > 0
      ORDER BY expiry_date_skt ASC, received_date ASC, lot_id ASC
      FOR UPDATE SKIP LOCKED`,
    [tenantId, skuId, businessDate, depotId],
  );

  // Exact Decimal arithmetic (4 decimal places matching numeric(18,4) — zero float scaling)
  let remainingDec = requestedDec;
  let allocatedActualDec = new Decimal(0);
  let allocatedTheoreticalDec = new Decimal(0);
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
    if (remainingDec.lte(0)) break;
    const lotOnHandDec = toDecimal(lot.qty_on_hand_stock_uom).toDecimalPlaces(4, Decimal.ROUND_HALF_UP);
    if (lotOnHandDec.lte(0)) continue;

    const takeDec = Decimal.min(remainingDec, lotOnHandDec);
    const takeStr = takeDec.toFixed(4);
    const updatedRes = await client.query<{ qty_on_hand_stock_uom: string }>(
      `UPDATE public.wms_depot_physical_lot
          SET qty_on_hand_stock_uom = qty_on_hand_stock_uom - $3::numeric(18,4)
        WHERE tenant_id = $1::uuid
          AND lot_id = $2::uuid
          AND sku_id = $4::uuid
          AND depot_id = $5::uuid
          AND expiry_date_skt >= $6::date
          AND qty_on_hand_stock_uom >= $3::numeric(18,4)
        RETURNING qty_on_hand_stock_uom::text`,
      [tenantId, lot.lot_id, takeStr, skuId, depotId, businessDate],
    );
    if (!updatedRes.rows[0]) continue;

    const isCompletingRequest = remainingDec.equals(takeDec);
    const actualForLotDec =
      totalActualDec !== null
        ? isCompletingRequest
          ? Decimal.max(new Decimal(0), totalActualDec.minus(allocatedActualDec))
          : totalActualDec.times(takeDec).dividedBy(requestedDec).toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
        : takeDec;
    const theoreticalForLotDec =
      totalTheoreticalDec !== null
        ? isCompletingRequest
          ? Decimal.max(new Decimal(0), totalTheoreticalDec.minus(allocatedTheoreticalDec))
          : totalTheoreticalDec.times(takeDec).dividedBy(requestedDec).toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
        : takeDec;
    allocatedActualDec = allocatedActualDec.plus(actualForLotDec);
    allocatedTheoreticalDec = allocatedTheoreticalDec.plus(theoreticalForLotDec);

    const movementId = crypto.randomUUID();
    const negQtyStr = takeDec.negated().toFixed(4);
    const effectiveVkn = lot.seller_vkn_id ?? options?.sellerVknId ?? null;
    await client.query(
      `INSERT INTO public.wms_stock_movement_ledger (
         movement_id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type,
         qty_delta_stock_uom, weighted_avg_unit_cost, actual_consumption_qty, theoretical_recipe_qty, business_date
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6,
         $7::numeric(18,4), $8::numeric(18,4), $9::numeric(18,4), $10::numeric(18,4), $11::date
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
        actualForLotDec.toFixed(4),
        theoreticalForLotDec.toFixed(4),
        businessDate,
      ],
    );

    depletedLots.push({
      lotId: lot.lot_id,
      skuId,
      depotId: lot.depot_id,
      expiryDateSkt: lot.expiry_date_skt,
      depletedQty: takeStr,
      remainingQty: toDecimal(updatedRes.rows[0].qty_on_hand_stock_uom).toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4),
      unitCostTry: lot.lot_purchase_unit_cost,
      movementId,
    });
    remainingDec = remainingDec.minus(takeDec);
  }

  if (options?.requireFullStock && remainingDec.gt(0)) {
    const err = new Error(
      `INSUFFICIENT_FEFO_LOT_STOCK: SKU ${skuId} in depot ${depotId} short by ${remainingDec.toFixed(4)}`,
    ) as Error & { code: string };
    err.code = 'INSUFFICIENT_FEFO_LOT_STOCK';
    throw err;
  }

  const totalDepletedDec = requestedDec.minus(remainingDec);
  return {
    skuId,
    requestedQty: requestedDec.toFixed(4),
    totalDepletedQty: totalDepletedDec.toFixed(4),
    shortfallQty: remainingDec.toFixed(4),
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
    options: DepleteFefoBySkuOptions,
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

  // ===========================================================================
  // Sprint 07: Thermal Spa 5D Scheduling, 25-Min Buffer, Real PG Therapist
  //            Roster/Fatigue/Commissions, Medical Contraindication Gate &
  //            KDVK Art. 13/l (Code 325) Stay Folio Posting
  // ===========================================================================

  public async signSpaHealthIntakeClearance(
    tenantId: string,
    input: SignSpaHealthIntakeInput,
  ): Promise<SpaHealthIntakeRow> {
    if (!UUID_REGEX.test(input.guestProfileId)) {
      throw createSpaDomainError('INVALID_GUEST_PROFILE_ID', 'guestProfileId must be a valid UUID', 400);
    }
    const intakeId = input.intakeId ?? crypto.randomUUID();
    return this.driver.withTenantTransaction(tenantId, async (client) => {
      let guestName = input.guestName?.trim() || '';
      if (!guestName) {
        const profRes = await client.query<{ full_name: string }>(
          `SELECT TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')) AS full_name
             FROM public.golden_profile
            WHERE tenant_id = $1::uuid AND profile_id = $2::uuid
            LIMIT 1`,
          [tenantId, input.guestProfileId],
        );
        guestName = profRes.rows[0]?.full_name || 'Guest';
      }

      if (input.kvkkSigned !== true) {
        throw createSpaDomainError(
          'KVKK_CONSENT_REQUIRED',
          'Explicit KVKK medical/health data consent (kvkkSigned=true) is required before creating spa health intake.',
          422,
        );
      }

      const contraindicationFlags = (input.contraindicationFlags ?? 'NONE').trim() || 'NONE';
      const clearanceStatus = (input.thermalClearanceStatus?.trim() || 'PENDING_REVIEW').toUpperCase();
      const kvkkSigned = true;
      const kvkkConsentVersion =
        input.kvkkConsentVersion?.trim() || 'KVKK-HEALTH-2026-v1';
      const kvkkConsentTimestamp =
        input.kvkkConsentTimestamp instanceof Date
          ? input.kvkkConsentTimestamp.toISOString()
          : typeof input.kvkkConsentTimestamp === 'string' &&
              input.kvkkConsentTimestamp.trim().length > 0
            ? input.kvkkConsentTimestamp.trim()
            : null;
      const physicianClearedBy =
        input.physicianClearedBy && UUID_REGEX.test(input.physicianClearedBy)
          ? input.physicianClearedBy
          : null;

      let clinicalNotesEncrypted: string | null = null;
      let keyVersion = 1;
      const rawClinicalNotes = input.clinicalNotes?.trim();
      if (rawClinicalNotes && rawClinicalNotes.length > 0) {
        const keyRepo = new PostgresSubjectEncryptionKeyRepository({
          driver: this.driver,
        });
        const dekRes = await keyRepo.ensureOrLoadSubjectDekTx(client, {
          profileId: input.guestProfileId,
          tenantId,
        });
        keyVersion = dekRes.keyVersion;
        clinicalNotesEncrypted = encryptSubjectPiiFieldWithDek(
          rawClinicalNotes,
          dekRes.dekBuffer,
          dekRes.keyVersion,
        );
      }

      const res = await client.query<SpaHealthIntakeRow>(
        `INSERT INTO public.spa_health_intake_form (
           intake_id, tenant_id, guest_profile_id, guest_name, unit_number,
           contraindication_flags, thermal_clearance_status, kvkk_signed,
           kvkk_consent_timestamp, kvkk_consent_version, clinical_notes_encrypted, key_version,
           physician_cleared_by, physician_cleared_at, signed_at
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, $5,
           $6, $7, $8,
           COALESCE($9::timestamptz, NOW()), $10, $11, $12,
           $13::uuid, CASE WHEN $13::uuid IS NOT NULL THEN NOW() ELSE NULL END, NOW()
         )
         RETURNING intake_id::text, tenant_id::text, guest_profile_id::text, guest_name,
                   unit_number, contraindication_flags, thermal_clearance_status,
                   kvkk_signed, kvkk_consent_timestamp::text, kvkk_consent_version,
                   clinical_notes_encrypted, key_version,
                   physician_cleared_by::text, physician_cleared_at::text, signed_at::text`,
        [
          intakeId,
          tenantId,
          input.guestProfileId,
          guestName,
          input.unitNumber ?? null,
          contraindicationFlags,
          clearanceStatus,
          kvkkSigned,
          kvkkConsentTimestamp,
          kvkkConsentVersion,
          clinicalNotesEncrypted,
          keyVersion,
          physicianClearedBy,
        ],
      );
      const row = res.rows[0];
      if (!row) {
        throw new Error(`Failed to persist spa_health_intake_form ${intakeId}`);
      }
      return row;
    });
  }

  public async bookSpaAppointmentAtomic(
    tenantId: string,
    input: BookSpaAppointmentInput,
  ): Promise<BookSpaAppointmentResult> {
    if (!UUID_REGEX.test(input.guestProfileId)) {
      throw createSpaDomainError('INVALID_GUEST_PROFILE_ID', 'guestProfileId must be a valid UUID', 400);
    }
    if (!UUID_REGEX.test(input.cabinId)) {
      throw createSpaDomainError('INVALID_CABIN_ID', 'cabinId must be a valid UUID', 400);
    }
    if (input.therapistUserId && !UUID_REGEX.test(input.therapistUserId)) {
      throw createSpaDomainError('INVALID_THERAPIST_ID', 'therapistUserId must be a valid UUID', 400);
    }

    const startTs = input.appointmentStartTs instanceof Date
      ? input.appointmentStartTs
      : new Date(input.appointmentStartTs);
    if (!Number.isFinite(startTs.getTime())) {
      throw createSpaDomainError('INVALID_APPOINTMENT_START_TS', 'appointmentStartTs must be a valid timestamp', 400);
    }

    const spaBookingId = input.spaBookingId && UUID_REGEX.test(input.spaBookingId)
      ? input.spaBookingId
      : crypto.randomUUID();

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      // 1. Verify Cabin exists & is operational
      const cabinRes = await client.query<{
        cabin_id: string;
        cabin_code: string;
        seller_vkn_id: string | null;
        is_private_family_bath: boolean;
        aile_banyosu_state: string;
      }>(
        `SELECT cabin_id::text, cabin_code, seller_vkn_id::text, is_private_family_bath, aile_banyosu_state
           FROM public.spa_cabin_resource
          WHERE tenant_id = $1::uuid AND cabin_id = $2::uuid
          LIMIT 1`,
        [tenantId, input.cabinId],
      );
      const cabin = cabinRes.rows[0];
      if (!cabin) {
        throw createSpaDomainError('SPA_CABIN_NOT_FOUND', `Spa cabin ${input.cabinId} not found`, 404);
      }
      if (cabin.aile_banyosu_state === 'OUT_OF_ORDER' || cabin.aile_banyosu_state === 'MAINTENANCE') {
        throw createSpaDomainError(
          'SPA_CABIN_UNAVAILABLE',
          `Spa cabin ${cabin.cabin_code} is currently ${cabin.aile_banyosu_state}`,
          422,
        );
      }

      // 2. Load Service definition from PG if serviceId provided
      interface SpaServiceMenuQueryRow {
        service_id: string;
        service_code: string;
        service_name_tr: string;
        duration_minutes: number;
        turnaround_buffer_mins: number;
        required_modality_tag: string | null;
        requires_thermal_refill: boolean;
        requires_medical_clearance: boolean;
        service_classification: string;
        fatigue_points_score: string;
        sale_price_try: string;
        tax_type_code: string | null;
      }
      let serviceRow: SpaServiceMenuQueryRow | null = null;

      if (input.serviceId && UUID_REGEX.test(input.serviceId)) {
        const svcRes = await client.query<SpaServiceMenuQueryRow>(
          `SELECT service_id::text, service_code, service_name_tr, duration_minutes,
                  turnaround_buffer_mins, required_modality_tag, requires_thermal_refill,
                  requires_medical_clearance, service_classification,
                  fatigue_points_score::text, sale_price_try::text, tax_type_code
             FROM public.spa_service_menu_item
            WHERE tenant_id = $1::uuid AND service_id = $2::uuid
            LIMIT 1`,
          [tenantId, input.serviceId],
        );
        serviceRow = svcRes.rows[0] ?? null;
      }

      const durationMinutes = Number(input.durationMinutes ?? serviceRow?.duration_minutes ?? 60);
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        throw createSpaDomainError('INVALID_DURATION_MINUTES', 'durationMinutes must be > 0', 400);
      }

      const tzRes = await client.query<{ timezone: string | null }>(
        `SELECT timezone FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantId],
      );
      const propertyTimeZone = tzRes.rows[0]?.timezone?.trim() || 'Europe/Istanbul';

      const requiresThermalRefill = Boolean(
        input.requiresThermalRefill ?? serviceRow?.requires_thermal_refill ?? cabin.is_private_family_bath,
      );
      const configuredTurnaroundMins =
        serviceRow?.turnaround_buffer_mins !== null && serviceRow?.turnaround_buffer_mins !== undefined
          ? Math.max(0, Number(serviceRow.turnaround_buffer_mins))
          : 0;
      const bufferMinutes = requiresThermalRefill
        ? Math.max(25, configuredTurnaroundMins)
        : configuredTurnaroundMins;
      const endTs = new Date(startTs.getTime() + durationMinutes * 60_000);
      const effectiveBlockEndTs = new Date(endTs.getTime() + bufferMinutes * 60_000);
      const appointmentDate = formatDateInPropertyTimezone(startTs, propertyTimeZone);
      const appointmentEndDate = formatDateInPropertyTimezone(endTs, propertyTimeZone);

      const requiresMedicalClearance = Boolean(
        input.requiresMedicalClearance ??
          serviceRow?.requires_medical_clearance ??
          (serviceRow?.service_classification === 'MEDICAL_FTR_CURE'),
      );
      const requiredSkill = (input.requiredSkill ?? serviceRow?.required_modality_tag ?? null)?.trim() || null;
      const sessionFatiguePoints = Number(input.fatiguePointsScore ?? serviceRow?.fatigue_points_score ?? 2);

      // 3. Real PG Therapist Roster, Shift, Skill, Gender Preference & Daily Fatigue Verification
      let therapistSummary: BookSpaAppointmentResult['therapistValidation'] = null;
      if (input.therapistUserId) {
        const thRes = await client.query<{
          therapist_user_id: string;
          therapist_gender: string;
          certified_modalities: string[];
          daily_fatigue_cap_pts: string;
          commission_rate_pct: string;
          shift_start_time: string;
          shift_end_time: string;
          is_active: boolean;
          staff_is_active: boolean | null;
        }>(
          `SELECT r.therapist_user_id::text,
                  TRIM(r.therapist_gender) AS therapist_gender,
                  r.certified_modalities,
                  r.daily_fatigue_cap_pts::text,
                  r.commission_rate_pct::text,
                  r.shift_start_time::text,
                  r.shift_end_time::text,
                  r.is_active,
                  u.is_active AS staff_is_active
             FROM public.spa_therapist_roster r
             LEFT JOIN public.iam_staff_user u
               ON u.user_id = r.therapist_user_id
              AND u.tenant_id = r.tenant_id
            WHERE r.tenant_id = $1::uuid
              AND r.therapist_user_id = $2::uuid
            LIMIT 1`,
          [tenantId, input.therapistUserId],
        );
        const roster = thRes.rows[0];
        if (!roster || !roster.is_active || roster.staff_is_active === false) {
          throw createSpaDomainError(
            'THERAPIST_NOT_FOUND',
            `Active therapist ${input.therapistUserId} not found in spa_therapist_roster`,
            422,
          );
        }

        // Shift window check (compare HH:MM:SS in property local timezone, e.g. Europe/Istanbul UTC+3,
        // against spa_therapist_roster.shift_start_time..shift_end_time)
        const startHms = formatTimeInPropertyTimezone(startTs, propertyTimeZone);
        const endHms = formatTimeInPropertyTimezone(endTs, propertyTimeZone);
        const shiftStart = roster.shift_start_time.slice(0, 8);
        const shiftEnd = roster.shift_end_time.slice(0, 8);
        const crossesMidnight = appointmentEndDate !== appointmentDate && endHms !== '00:00:00';
        if (startHms < shiftStart || endHms > shiftEnd || crossesMidnight) {
          throw createSpaDomainError(
            'THERAPIST_OFF_SHIFT',
            `Therapist ${input.therapistUserId} shift is ${shiftStart}-${shiftEnd} (${propertyTimeZone}); requested ${startHms}-${endHms}`,
            422,
          );
        }

        // Skill / modality certification check
        if (requiredSkill) {
          const normalizedSkills = (roster.certified_modalities ?? []).map((s) => s.toUpperCase());
          if (!normalizedSkills.includes(requiredSkill.toUpperCase())) {
            throw createSpaDomainError(
              'THERAPIST_SKILL_MISMATCH',
              `Therapist ${input.therapistUserId} lacks required certification '${requiredSkill}' (has: ${normalizedSkills.join(', ') || 'NONE'})`,
              422,
            );
          }
        }

        // Gender preference check
        if (input.genderPreference && input.genderPreference !== 'NO_PREFERENCE') {
          const wantGender = normalizeGenderCode(input.genderPreference);
          const actualGender = normalizeGenderCode(roster.therapist_gender);
          if (wantGender && actualGender && wantGender !== actualGender) {
            throw createSpaDomainError(
              'THERAPIST_GENDER_MISMATCH',
              `Guest requested ${wantGender} therapist, but therapist ${input.therapistUserId} is ${actualGender}`,
              422,
            );
          }
        }

        // Real PG daily fatigue credits computation
        const fatigueRes = await client.query<{ used_pts: string }>(
          `SELECT COALESCE(SUM(fatigue_points_score), 0)::numeric(8,2)::text AS used_pts
             FROM public.spa_appointment_booking
            WHERE tenant_id = $1::uuid
              AND therapist_user_id = $2::uuid
              AND appointment_date = $3::date
              AND booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')`,
          [tenantId, input.therapistUserId, appointmentDate],
        );
        const currentDailyFatigue = Number(fatigueRes.rows[0]?.used_pts ?? '0');
        const maxDailyFatigue = Number(roster.daily_fatigue_cap_pts);
        if (currentDailyFatigue + sessionFatiguePoints > maxDailyFatigue) {
          throw createSpaDomainError(
            'THERAPIST_FATIGUE_LIMIT_EXCEEDED',
            `Therapist ${input.therapistUserId} fatigue limit exceeded: ${currentDailyFatigue} + ${sessionFatiguePoints} > ${maxDailyFatigue}`,
            422,
          );
        }

        therapistSummary = {
          therapistUserId: roster.therapist_user_id,
          therapistGender: roster.therapist_gender,
          certifiedModalities: roster.certified_modalities ?? [],
          currentDailyFatiguePoints: currentDailyFatigue,
          sessionFatiguePoints,
          maxDailyFatiguePoints: maxDailyFatigue,
          commissionRatePct: Number(roster.commission_rate_pct),
        };
      }

      // 4. Real PG Medical Contraindication Clearance Gate (SPA-06 / SPA-12)
      let healthIntakeSigned = false;
      const intakeRes = await client.query<{
        intake_id: string;
        contraindication_flags: string;
        thermal_clearance_status: string;
        kvkk_signed: boolean;
        physician_cleared_by: string | null;
      }>(
        `SELECT intake_id::text, contraindication_flags, thermal_clearance_status,
                kvkk_signed, physician_cleared_by::text
           FROM public.spa_health_intake_form
          WHERE tenant_id = $1::uuid
            AND guest_profile_id = $2::uuid
          ORDER BY signed_at DESC
          LIMIT 1`,
        [tenantId, input.guestProfileId],
      );
      const latestIntake = intakeRes.rows[0] ?? null;

      if (latestIntake && latestIntake.kvkk_signed) {
        const flagsUpper = (latestIntake.contraindication_flags ?? 'NONE').toUpperCase();
        const hasHighRiskFlag =
          flagsUpper !== 'NONE' &&
          /(HYPERTENSION|CARDIAC|HEART|PACEMAKER|UNCONTROLLED_BP|ARRHYTHMIA|STROKE)/i.test(flagsUpper);
        const isCleared =
          latestIntake.thermal_clearance_status.toUpperCase() === 'CLEARED' &&
          (!hasHighRiskFlag || latestIntake.physician_cleared_by !== null);
        healthIntakeSigned = isCleared;
      }

      if (requiresMedicalClearance && !healthIntakeSigned) {
        throw createSpaDomainError(
          'MEDICAL_CONTRAINDICATION_CLEARANCE_REQUIRED',
          `Guest ${input.guestProfileId} requires signed medical contraindication clearance (SPA-06/SPA-12) before thermal/medical cure booking`,
          422,
        );
      }

      // 5. Resolve in-house reservation if not explicitly provided
      let resolvedReservationId: string | null =
        input.reservationId && UUID_REGEX.test(input.reservationId) ? input.reservationId : null;
      if (!resolvedReservationId && input.postToFolio !== false) {
        const resLookup = await client.query<{ reservation_id: string }>(
          `SELECT reservation_id::text
             FROM public.reservation_master
            WHERE tenant_id = $1::uuid
              AND primary_profile_id = $2::uuid
              AND reservation_status = 'CHECKED_IN'
            ORDER BY arrival_date DESC
            LIMIT 1`,
          [tenantId, input.guestProfileId],
        );
        resolvedReservationId = resLookup.rows[0]?.reservation_id ?? null;
      }

      // 6. Atomic INSERT into public.spa_appointment_booking
      //    (PG trigger sets effective_block_end_ts = appointment_end_ts + 25m if requires_thermal_refill;
      //     PG GiST spa_appointment_cabin_excl & spa_appointment_therapist_excl reject overlaps with 23P01!)
      const treatmentRangeText = `[${startTs.toISOString()},${endTs.toISOString()})`;
      const turnaroundRangeText = `[${endTs.toISOString()},${effectiveBlockEndTs.toISOString()})`;
      const refillRangeText = requiresThermalRefill ? turnaroundRangeText : null;
      const assignedTherapistIds = input.therapistUserId ? [input.therapistUserId] : [];
      const mobileEquipmentIds = (input.mobileEquipmentIds ?? []).filter((id) => UUID_REGEX.test(id));

      const insertRes = await client.query<SpaAppointmentBookingRow>(
        `INSERT INTO public.spa_appointment_booking (
           spa_booking_id, tenant_id, therapist_user_id, guest_profile_id, service_id, cabin_id,
           appointment_start_ts, appointment_end_ts, effective_block_end_ts, assigned_therapist_ids, mobile_equipment_ids,
           treatment_range, turnaround_clean_range, requires_thermal_refill, refill_window_range,
           fatigue_points_score, health_intake_signed, booking_status, service_duration_minutes,
           appointment_date, reservation_id, requires_medical_clearance
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
           $7::timestamptz, $8::timestamptz, $21::timestamptz, $9::uuid[], $10::uuid[],
           $11, $12, $13, $14,
           $15::numeric(4,2), $16, 'BOOKED', $17,
           $18::date, $19::uuid, $20
         )
         RETURNING spa_booking_id::text, tenant_id::text, therapist_user_id::text,
                   guest_profile_id::text, service_id::text, cabin_id::text,
                   appointment_start_ts::text, appointment_end_ts::text,
                   effective_block_end_ts::text, requires_thermal_refill,
                   requires_medical_clearance, health_intake_signed,
                   fatigue_points_score::text, booking_status, service_duration_minutes,
                   appointment_date::text, reservation_id::text, folio_window_id::text,
                   folio_entry_id::text, health_tourism_dossier_id::text,
                   is_code_325_exempt, kdv_exemption_code`,
        [
          spaBookingId,
          tenantId,
          input.therapistUserId ?? null,
          input.guestProfileId,
          serviceRow?.service_id ?? null,
          input.cabinId,
          startTs.toISOString(),
          endTs.toISOString(),
          assignedTherapistIds,
          mobileEquipmentIds,
          treatmentRangeText,
          turnaroundRangeText,
          requiresThermalRefill,
          refillRangeText,
          sessionFatiguePoints.toFixed(2),
          healthIntakeSigned,
          durationMinutes,
          appointmentDate,
          resolvedReservationId,
          requiresMedicalClearance,
          effectiveBlockEndTs.toISOString(),
        ],
      );
      let bookingRow = insertRes.rows[0];
      if (!bookingRow) {
        throw new Error(`Failed to persist spa_appointment_booking ${spaBookingId}`);
      }

      // 7. Real In-House Stay Folio Posting + KDVK Art. 13/l (Code 325) 0% KDV Exemption
      let folioPosting: BookSpaAppointmentResult['folioPosting'] = null;
      const rawGross = input.grossAmountTry ?? serviceRow?.sale_price_try ?? null;
      const chargeGrossMoney = rawGross !== null ? Money.from(rawGross, 'TRY') : Money.zero('TRY');

      if (input.postToFolio !== false && resolvedReservationId && chargeGrossMoney.toKurus() > 0n) {
        const ctx13l = input.healthTourism13lContext ?? null;
        let targetWindowNumber =
          input.folioWindowNumber ??
          ctx13l?.folioWindowNumber ??
          (ctx13l ? 3 : 1);

        // Load reservation metadata to open/resolve the real folio_window
        const resMeta = await client.query<{
          primary_profile_id: string;
          assigned_unit_id: string | null;
        }>(
          `SELECT primary_profile_id::text, assigned_unit_id::text
             FROM public.reservation_master
            WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
            LIMIT 1`,
          [tenantId, resolvedReservationId],
        );
        const reservation = resMeta.rows[0];
        if (!reservation) {
          throw createSpaDomainError(
            'RESERVATION_NOT_FOUND',
            `Reservation ${resolvedReservationId} not found for folio posting`,
            404,
          );
        }

        // Wave-16 Sprint 01 (O-P1-12): For KDVK 13/l or medical clinic services, fail closed with
        // CLINIC_SELLER_VKN_REQUIRED if no clinic VKN is configured — never silently fall back to HOTEL_OPERATOR VKN.
        const isMedicalClinicOr13l =
          Boolean(ctx13l) ||
          serviceRow?.service_classification === 'MEDICAL_FTR_CURE' ||
          requiresMedicalClearance;

        let sellerVknId: string | null = null;
        if (ctx13l?.clinicVknId && UUID_REGEX.test(ctx13l.clinicVknId)) {
          const vknCheck = await client.query<{ vkn_id: string }>(
            `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid AND vkn_id = $2::uuid LIMIT 1`,
            [tenantId, ctx13l.clinicVknId],
          );
          sellerVknId = vknCheck.rows[0]?.vkn_id ?? null;
        }
        if (!sellerVknId && cabin.seller_vkn_id) {
          sellerVknId = cabin.seller_vkn_id;
        }
        if (!sellerVknId && isMedicalClinicOr13l) {
          const clinicVknRes = await client.query<{ vkn_id: string }>(
            `SELECT vkn_id::text
               FROM public.legal_entity_vkn
              WHERE tenant_id = $1::uuid
                AND UPPER(entity_role) IN ('MEDICAL_CLINIC', 'CLINIC', 'SPA_CLINIC', 'HEALTH_TOURISM_CLINIC')
              ORDER BY created_at ASC
              LIMIT 1`,
            [tenantId],
          );
          sellerVknId = clinicVknRes.rows[0]?.vkn_id ?? null;
          if (!sellerVknId) {
            throw createSpaDomainError(
              'CLINIC_SELLER_VKN_REQUIRED',
              `KDVK 13/l and medical clinic services require a configured clinic seller VKN for tenant ${tenantId}; refusing to fall back to HOTEL_OPERATOR VKN.`,
              422,
            );
          }
        }
        if (!sellerVknId) {
          try {
            sellerVknId = await resolveHotelOperatorVknIdTx(client, tenantId);
          } catch {
            sellerVknId = null;
          }
        }
        if (!sellerVknId) {
          throw createSpaDomainError(
            'SELLER_VKN_NOT_CONFIGURED',
            `No HOTEL_OPERATOR legal_entity_vkn configured for tenant ${tenantId}`,
            422,
          );
        }

        // Wave-15 Sprint 02 (N-P0-5): Enforce strict Window VKN Isolation.
        // Never overwrite Spa/Clinic sellerVknId onto a mismatched existing window (e.g. Window 1).
        let folioWindowId: string;
        const winRes = await client.query<{
          folio_window_id: string;
          seller_vkn_id: string;
          window_status: string;
        }>(
          `SELECT folio_window_id::text, seller_vkn_id::text, window_status
             FROM public.folio_window
            WHERE tenant_id = $1::uuid
              AND reservation_id = $2::uuid
              AND window_number = $3
            LIMIT 1`,
          [tenantId, resolvedReservationId, targetWindowNumber],
        );
        const existingTargetWin = winRes.rows[0];
        if (
          existingTargetWin &&
          existingTargetWin.seller_vkn_id === sellerVknId &&
          existingTargetWin.window_status === 'OPEN'
        ) {
          folioWindowId = existingTargetWin.folio_window_id;
        } else if (!existingTargetWin) {
          folioWindowId = crypto.randomUUID();
          const windowPurpose =
            targetWindowNumber === 3
              ? 'SPA_CLINIC'
              : targetWindowNumber === 2
                ? 'INCIDENTALS'
                : 'ACCOMMODATION';
          await client.query(
            `INSERT INTO public.folio_window (
               folio_window_id, tenant_id, reservation_id, window_number,
               window_purpose, seller_vkn_id, payer_profile_id, window_status
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4,
               $5, $6::uuid, $7::uuid, 'OPEN'
             )`,
            [
              folioWindowId,
              tenantId,
              resolvedReservationId,
              targetWindowNumber,
              windowPurpose,
              sellerVknId,
              reservation.primary_profile_id,
            ],
          );
        } else {
          // Existing target window has a different seller_vkn_id (or is not OPEN):
          // auto-route to an existing OPEN window matching sellerVknId, or allocate next free window 2..8.
          const allWinsRes = await client.query<{
            folio_window_id: string;
            window_number: number;
            seller_vkn_id: string;
            window_status: string;
          }>(
            `SELECT folio_window_id::text, window_number, seller_vkn_id::text, window_status
               FROM public.folio_window
              WHERE tenant_id = $1::uuid
                AND reservation_id = $2::uuid
              ORDER BY window_number ASC`,
            [tenantId, resolvedReservationId],
          );
          const matchingOpenWin = allWinsRes.rows.find(
            (w) => w.seller_vkn_id === sellerVknId && w.window_status === 'OPEN',
          );
          if (matchingOpenWin) {
            folioWindowId = matchingOpenWin.folio_window_id;
            targetWindowNumber = matchingOpenWin.window_number;
          } else {
            const usedNumbers = new Set(allWinsRes.rows.map((w) => Number(w.window_number)));
            let freeWinNo: number | null = null;
            for (let wn = 2; wn <= 8; wn++) {
              if (!usedNumbers.has(wn)) {
                freeWinNo = wn;
                break;
              }
            }
            if (freeWinNo === null) {
              throw createSpaDomainError(
                'CROSS_VKN_WINDOW_MISMATCH',
                `Window W${targetWindowNumber} belongs to seller VKN ${existingTargetWin.seller_vkn_id}, which mismatches Spa/Clinic seller VKN ${sellerVknId}, and no free window (2..8) is available on reservation ${resolvedReservationId}.`,
                422,
              );
            }
            folioWindowId = crypto.randomUUID();
            targetWindowNumber = freeWinNo;
            await client.query(
              `INSERT INTO public.folio_window (
                 folio_window_id, tenant_id, reservation_id, window_number,
                 window_purpose, seller_vkn_id, payer_profile_id, window_status
               ) VALUES (
                 $1::uuid, $2::uuid, $3::uuid, $4,
                 'SPA_CLINIC', $5::uuid, $6::uuid, 'OPEN'
               )`,
              [
                folioWindowId,
                tenantId,
                resolvedReservationId,
                freeWinNo,
                sellerVknId,
                reservation.primary_profile_id,
              ],
            );
          }
        }

        // Verify live PG Window 3 unbundling (Point 7: zero hotel/F&B items in Window 3)
        const mixedItemsRes = await client.query<{ has_mixed: boolean }>(
          `SELECT EXISTS (
             SELECT 1
               FROM public.folio_ledger_entry
              WHERE tenant_id = $1::uuid
                AND folio_window_id = $2::uuid
                AND (
                  usali_schedule_code IN ('ROOMS', 'FNB', 'SCH-01', 'SCH-02')
                  OR konaklama_tax_rate_pct > 0
                )
           ) AS has_mixed`,
          [tenantId, folioWindowId],
        );
        const hasAccommodationOrFnbInPgWindow = Boolean(mixedItemsRes.rows[0]?.has_mixed);

        // Load clinical dossier row from PG if dossierId was provided
        interface HealthTourismDossierQueryRow {
          dossier_id: string;
          citizenship_country: string;
          holds_tr_ykn_residence: boolean;
          days_in_tr_last_365d: number;
          passport_no: string;
          entry_stamp_scan_uri: string;
          licensed_clinic_premise: boolean;
          service_class: string;
          clinic_vkn_id: string;
          seller_vkn_id: string | null;
          physician_approved_by: string;
          auditor_approved_by: string;
        }
        let dossierRow: HealthTourismDossierQueryRow | null = null;

        if (ctx13l?.dossierId && UUID_REGEX.test(ctx13l.dossierId)) {
          const dRes = await client.query<HealthTourismDossierQueryRow>(
            `SELECT dossier_id::text, TRIM(citizenship_country) AS citizenship_country,
                    holds_tr_ykn_residence, days_in_tr_last_365d, passport_no,
                    entry_stamp_scan_uri, licensed_clinic_premise, service_class,
                    clinic_vkn_id::text, seller_vkn_id::text,
                    physician_approved_by::text, auditor_approved_by::text
               FROM public.health_tourism_exemption_dossier
              WHERE tenant_id = $1::uuid AND dossier_id = $2::uuid
              LIMIT 1`,
            [tenantId, ctx13l.dossierId],
          );
          dossierRow = dRes.rows[0] ?? null;
        }

        // Resolve tenant business_date first (never CURRENT_DATE — P1-18)
        const bdRes = await client.query<{ business_date: string }>(
          `SELECT TO_CHAR(current_business_date, 'YYYY-MM-DD') AS business_date
             FROM public.resort_tenant_campus
            WHERE tenant_id = $1::uuid
            LIMIT 1`,
          [tenantId],
        );
        const businessDate = bdRes.rows[0]?.business_date;
        if (!businessDate) {
          throw new Error(`TENANT_BUSINESS_DATE_NOT_CONFIGURED: tenant ${tenantId} has no current_business_date`);
        }

        // Evaluate KDVK Art. 13/l (Code 325)
        let isCode325Exempt = false;
        let kdvRatePct: 0 | 1 | 10 | 20 = 20;
        let kdvExemptionCode: string | null = null;
        let missing13lRequirements: string[] = [];

        if (ctx13l) {
          if (ctx13l.preEvaluatedExemption) {
            // Respect pre-evaluated result from @panoptesh/domain evaluateHealthTourism13lExemption,
            // while ALSO enforcing live PG Window 3 unbundling (Point 7).
            const pgUnbundlingFailed =
              targetWindowNumber !== 3 || hasAccommodationOrFnbInPgWindow;
            if (ctx13l.preEvaluatedExemption.isExempt && !pgUnbundlingFailed) {
              isCode325Exempt = true;
              kdvRatePct = 0;
              kdvExemptionCode = ctx13l.preEvaluatedExemption.ublTrExemptionReasonCode ?? '325';
              missing13lRequirements = [];
            } else {
              isCode325Exempt = false;
              kdvRatePct = 20;
              kdvExemptionCode = null;
              missing13lRequirements = [
                ...ctx13l.preEvaluatedExemption.missingRequirements,
                ...(pgUnbundlingFailed
                  ? ['Point 7: Must be billed exclusively on Folio Window 3 (Medical Clinic) with zero accommodation or F&B items.']
                  : []),
              ];
            }
          } else {
            const evalRes = evaluateKdvk13lFromDossierAndInput({
              citizenship: ctx13l.citizenship ?? dossierRow?.citizenship_country ?? 'TR',
              hasTurkishCitizenshipOrMaviKart: ctx13l.hasTurkishCitizenshipOrMaviKart ?? false,
              hasYknResidencyPermit: ctx13l.hasYknResidencyPermit ?? dossierRow?.holds_tr_ykn_residence ?? false,
              daysInTurkeyLast12Months: ctx13l.daysInTurkeyLast12Months ?? dossierRow?.days_in_tr_last_365d ?? 365,
              foreignPassportNumber: ctx13l.foreignPassportNumber ?? dossierRow?.passport_no,
              hasPassportBioScan: ctx13l.hasPassportBioScan ?? Boolean(dossierRow?.passport_no),
              hasEntryStampOrETicket: ctx13l.hasEntryStampOrETicket ?? Boolean(dossierRow?.entry_stamp_scan_uri),
              isMinistryLicensedPremises: ctx13l.isMinistryLicensedPremises ?? dossierRow?.licensed_clinic_premise ?? false,
              sellerVknId: ctx13l.sellerVknId ?? dossierRow?.seller_vkn_id ?? sellerVknId,
              clinicVknId: ctx13l.clinicVknId ?? dossierRow?.clinic_vkn_id ?? sellerVknId,
              serviceClassification:
                ctx13l.serviceClassification ??
                (dossierRow?.service_class === 'MEDICAL_FTR_CURE' ? 'MEDICAL_FTR_CURE' : 'AESTHETIC_WELLNESS'),
              ftrDoctorPrescriptionId: ctx13l.ftrDoctorPrescriptionId ?? (dossierRow?.physician_approved_by ? `RX-${dossierRow.dossier_id.slice(0, 8)}` : undefined),
              hasSignedClinicalCureLogs: ctx13l.hasSignedClinicalCureLogs ?? Boolean(dossierRow),
              hasFxPaymentProof: ctx13l.hasFxPaymentProof ?? false,
              folioWindowNumber: targetWindowNumber,
              hasAccommodationOrFnbItemsInWindow: hasAccommodationOrFnbInPgWindow,
              hasMedicalDirectorSignOff: ctx13l.hasMedicalDirectorSignOff ?? Boolean(dossierRow?.physician_approved_by),
              hasIncomeAuditorSignOff: ctx13l.hasIncomeAuditorSignOff ?? Boolean(dossierRow?.auditor_approved_by),
            });
            isCode325Exempt = evalRes.isExempt;
            kdvRatePct = normalizeStatutoryKdvPct(evalRes.kdvRatePct);
            kdvExemptionCode = evalRes.kdvExemptionCode;
            missing13lRequirements = evalRes.missingRequirements;
          }
        } else {
          // Standard non-13/l spa treatment: resolve statutory KDV rate on hotel business_date (fail-closed, zero CURRENT_DATE / ?? 20 fallback)
          const spaTaxHint = serviceRow?.tax_type_code?.trim() || 'SPA';
          const { kdvPct } = await resolveStatutoryTaxRatesTx(
            client,
            tenantId,
            businessDate,
            false,
            spaTaxHint,
          );
          kdvRatePct = kdvPct;
        }

        // Exact integer-kurus tax breakdown using @panoptesh/kernel Decimal & Money
        const divisor = new Decimal(1).plus(new Decimal(kdvRatePct).dividedBy(100));
        const netMoney = kdvRatePct === 0
          ? chargeGrossMoney
          : Money.from(chargeGrossMoney.amount.dividedBy(divisor), 'TRY');
        const kdvMoney = chargeGrossMoney.subtract(netMoney);

        const entryId = crypto.randomUUID();
        const offsetId = crypto.randomUUID();
        const batchId = crypto.randomUUID();
        const trxCode = isCode325Exempt ? 'MED_CURE_325' : 'SPA_TREATMENT';
        const descText =
          input.description?.trim() ||
          `${serviceRow?.service_name_tr ?? 'Thermal Spa Treatment'}${isCode325Exempt ? ' (KDVK 13/l Code 325 Exempt 0% KDV)' : ''}`;
        const refText = (input.referenceNo?.trim() || `SPA-${spaBookingId.slice(0, 8)}`).slice(0, 64);

        const grossStr = chargeGrossMoney.amount.toFixed(2);
        const netStr = netMoney.amount.toFixed(2);
        const kdvStr = kdvMoney.amount.toFixed(2);
        const kdvGlAccountCode = resolveOutputKdvGlAccount(kdvRatePct);

        // Balanced Double-Entry Journal Batch on canonical 120.01.001 / 600.03.001 + 391.01.xxx Output KDV:
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
             business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
             amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
             kdv_exemption_code
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
             $6::date, 'D', $7, 'SPA_WELLNESS', '120.01.001',
             $8, $9, $10, 0.00, 0.00,
             $11, 'TRY', $11, $11, 0.00,
             $8, false, 'RECEIVABLE', $12::uuid, $13, $14,
             $15
           )`,
          [
            entryId, tenantId, folioWindowId, sellerVknId, reservation.assigned_unit_id,
            businessDate, trxCode,
            netStr, kdvRatePct, kdvStr,
            grossStr, batchId, descText, refText,
            kdvExemptionCode,
          ],
        );

        if (kdvMoney.toKurus() > 0n) {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
               kdv_exemption_code
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', $7, 'SPA_WELLNESS', '600.03.001',
               $8, $9, 0.00, 0.00, 0.00,
               $8, 'TRY', $8, 0.00, $8,
               $8, true, 'SPA_WELLNESS', $10::uuid, $11, $12,
               $13
             )`,
            [
              offsetId, tenantId, folioWindowId, sellerVknId, reservation.assigned_unit_id,
              businessDate, `${trxCode}_REV`.slice(0, 24),
              netStr, kdvRatePct, batchId, descText, refText,
              kdvExemptionCode,
            ],
          );
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
               kdv_exemption_code
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', $7, 'SCH-TAX-KDV', $8,
               0.00, $9, $10, 0.00, 0.00,
               $10, 'TRY', $10, 0.00, $10,
               0.00, false, 'TAX_LIABILITY', $11::uuid, $12, $13,
               $14
             )`,
            [
              crypto.randomUUID(), tenantId, folioWindowId, sellerVknId, reservation.assigned_unit_id,
              businessDate, `${trxCode}_KDV`.slice(0, 24),
              kdvGlAccountCode, kdvRatePct, kdvStr, batchId, descText, refText,
              kdvExemptionCode,
            ],
          );
        } else {
          await client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id,
               business_date, entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
               gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
               amount_net_try, is_revenue, transaction_group, journal_batch_id, description, reference_no,
               kdv_exemption_code
             ) VALUES (
               $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
               $6::date, 'C', $7, 'SPA_WELLNESS', '600.03.001',
               $8, $9, 0.00, 0.00, 0.00,
               $10, 'TRY', $10, 0.00, $10,
               $8, true, 'SPA_WELLNESS', $11::uuid, $12, $13,
               $14
             )`,
            [
              offsetId, tenantId, folioWindowId, sellerVknId, reservation.assigned_unit_id,
              businessDate, `${trxCode}_REV`.slice(0, 24),
              netStr, kdvRatePct,
              grossStr, batchId, descText, refText,
              kdvExemptionCode,
            ],
          );
        }

        // Link folio entry & Code 325 metadata back to spa_appointment_booking
        const linkedRes = await client.query<SpaAppointmentBookingRow>(
          `UPDATE public.spa_appointment_booking
              SET folio_window_id = $3::uuid,
                  folio_entry_id = $4::uuid,
                  health_tourism_dossier_id = $5::uuid,
                  is_code_325_exempt = $6,
                  kdv_exemption_code = $7
            WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid
            RETURNING spa_booking_id::text, tenant_id::text, therapist_user_id::text,
                      guest_profile_id::text, service_id::text, cabin_id::text,
                      appointment_start_ts::text, appointment_end_ts::text,
                      effective_block_end_ts::text, requires_thermal_refill,
                      requires_medical_clearance, health_intake_signed,
                      fatigue_points_score::text, booking_status, service_duration_minutes,
                      appointment_date::text, reservation_id::text, folio_window_id::text,
                      folio_entry_id::text, health_tourism_dossier_id::text,
                      is_code_325_exempt, kdv_exemption_code`,
          [
            tenantId,
            spaBookingId,
            folioWindowId,
            entryId,
            dossierRow?.dossier_id ?? null,
            isCode325Exempt,
            kdvExemptionCode,
          ],
        );
        if (linkedRes.rows[0]) {
          bookingRow = linkedRes.rows[0];
        }

        folioPosting = {
          folioWindowId,
          windowNumber: targetWindowNumber,
          folioEntryId: entryId,
          offsetEntryId: offsetId,
          journalBatchId: batchId,
          receivableGlAccount: '120.01.001',
          revenueGlAccount: '600.03.001',
          trxCode,
          grossAmountTry: grossStr,
          netAmountTry: netStr,
          kdvRatePct,
          kdvAmountTry: kdvStr,
          isCode325Exempt,
          kdvExemptionCode,
          missing13lRequirements,
        };
      }

      return {
        booking: bookingRow,
        therapistValidation: therapistSummary,
        folioPosting,
      };
    });
  }

  public async transitionSpaAppointmentStatus(
    tenantId: string,
    bookingId: string,
    targetStatus: 'CHECKED_IN' | 'IN_SERVICE' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED',
  ): Promise<SpaAppointmentBookingRow> {
    if (!UUID_REGEX.test(bookingId)) {
      throw createSpaDomainError('INVALID_SPA_BOOKING_ID', 'bookingId must be a valid UUID', 400);
    }

    const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
      BOOKED: ['CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW', 'CANCELLED'],
      CONFIRMED: ['CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW', 'CANCELLED'],
      CHECKED_IN: ['IN_SERVICE', 'COMPLETED', 'NO_SHOW', 'CANCELLED'],
      IN_SERVICE: ['COMPLETED'],
      COMPLETED: [],
      NO_SHOW: [],
      CANCELLED: [],
      VOIDED: [],
    };

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const curRes = await client.query<{ booking_status: string }>(
        `SELECT booking_status
           FROM public.spa_appointment_booking
          WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid
          FOR UPDATE`,
        [tenantId, bookingId],
      );
      const current = curRes.rows[0];
      if (!current) {
        throw createSpaDomainError('SPA_BOOKING_NOT_FOUND', `Spa booking ${bookingId} not found`, 404);
      }

      const allowed = ALLOWED_TRANSITIONS[current.booking_status] ?? [];
      if (!allowed.includes(targetStatus)) {
        throw createSpaDomainError(
          'INVALID_SPA_LIFECYCLE_TRANSITION',
          `Cannot transition Spa booking ${bookingId} from ${current.booking_status} to ${targetStatus}`,
          422,
        );
      }

      const tsColumnSql =
        targetStatus === 'CHECKED_IN'
          ? ', checked_in_at = NOW()'
          : targetStatus === 'IN_SERVICE'
            ? ', service_started_at = NOW()'
            : targetStatus === 'COMPLETED'
              ? ', session_completed_at = NOW()'
              : targetStatus === 'CANCELLED'
                ? ', cancelled_at = NOW()'
                : ', no_show_at = NOW()';

      const updRes = await client.query<SpaAppointmentBookingRow>(
        `UPDATE public.spa_appointment_booking
            SET booking_status = $3${tsColumnSql}
          WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid
          RETURNING spa_booking_id::text, tenant_id::text, therapist_user_id::text,
                    guest_profile_id::text, service_id::text, cabin_id::text,
                    appointment_start_ts::text, appointment_end_ts::text,
                    effective_block_end_ts::text, requires_thermal_refill,
                    requires_medical_clearance, health_intake_signed,
                    fatigue_points_score::text, booking_status, service_duration_minutes,
                    appointment_date::text, reservation_id::text, folio_window_id::text,
                    folio_entry_id::text, health_tourism_dossier_id::text,
                    is_code_325_exempt, kdv_exemption_code`,
        [tenantId, bookingId, targetStatus],
      );
      const row = updRes.rows[0];
      if (!row) {
        throw new Error(`Failed to update spa_appointment_booking ${bookingId}`);
      }
      return row;
    });
  }

  public async completeSpaAppointmentAndAccrueCommission(
    tenantId: string,
    bookingId: string,
  ): Promise<CompleteSpaAppointmentResult> {
    if (!UUID_REGEX.test(bookingId)) {
      throw createSpaDomainError('INVALID_SPA_BOOKING_ID', 'bookingId must be a valid UUID', 400);
    }

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const curRes = await client.query<SpaAppointmentBookingRow>(
        `SELECT spa_booking_id::text, tenant_id::text, therapist_user_id::text,
                guest_profile_id::text, service_id::text, cabin_id::text,
                appointment_start_ts::text, appointment_end_ts::text,
                effective_block_end_ts::text, requires_thermal_refill,
                requires_medical_clearance, health_intake_signed,
                fatigue_points_score::text, booking_status, service_duration_minutes,
                appointment_date::text, reservation_id::text, folio_window_id::text,
                folio_entry_id::text, health_tourism_dossier_id::text,
                is_code_325_exempt, kdv_exemption_code
           FROM public.spa_appointment_booking
          WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid
          FOR UPDATE`,
        [tenantId, bookingId],
      );
      const cur = curRes.rows[0];
      if (!cur) {
        throw createSpaDomainError('SPA_BOOKING_NOT_FOUND', `Spa booking ${bookingId} not found`, 404);
      }
      if (['CANCELLED', 'VOIDED', 'NO_SHOW'].includes(cur.booking_status)) {
        throw createSpaDomainError(
          'INVALID_SPA_LIFECYCLE_TRANSITION',
          `Cannot complete Spa booking ${bookingId} in terminal status ${cur.booking_status}`,
          422,
        );
      }

      const updRes = await client.query<SpaAppointmentBookingRow>(
        `UPDATE public.spa_appointment_booking
            SET booking_status = 'COMPLETED',
                session_completed_at = COALESCE(session_completed_at, NOW())
          WHERE tenant_id = $1::uuid AND spa_booking_id = $2::uuid
          RETURNING spa_booking_id::text, tenant_id::text, therapist_user_id::text,
                    guest_profile_id::text, service_id::text, cabin_id::text,
                    appointment_start_ts::text, appointment_end_ts::text,
                    effective_block_end_ts::text, requires_thermal_refill,
                    requires_medical_clearance, health_intake_signed,
                    fatigue_points_score::text, booking_status, service_duration_minutes,
                    appointment_date::text, reservation_id::text, folio_window_id::text,
                    folio_entry_id::text, health_tourism_dossier_id::text,
                    is_code_325_exempt, kdv_exemption_code`,
        [tenantId, bookingId],
      );
      const completedBooking = updRes.rows[0]!;

      // 1. Accrue Therapist Commission into public.spa_therapist_commission_ledger
      let commissionLedgerRow: SpaTherapistCommissionRow | null = null;
      if (completedBooking.therapist_user_id) {
        const rosterRes = await client.query<{ commission_rate_pct: string }>(
          `SELECT commission_rate_pct::text
             FROM public.spa_therapist_roster
            WHERE tenant_id = $1::uuid AND therapist_user_id = $2::uuid
            LIMIT 1`,
          [tenantId, completedBooking.therapist_user_id],
        );
        const commissionRatePct = Number(rosterRes.rows[0]?.commission_rate_pct ?? '15.00');

        let grossAmountStr = '0.00';
        if (completedBooking.folio_entry_id) {
          const leRes = await client.query<{ gross_amount_try: string }>(
            `SELECT gross_amount_try::text
               FROM public.folio_ledger_entry
              WHERE tenant_id = $1::uuid AND entry_id = $2::uuid
              LIMIT 1`,
            [tenantId, completedBooking.folio_entry_id],
          );
          if (leRes.rows[0]?.gross_amount_try) {
            grossAmountStr = leRes.rows[0].gross_amount_try;
          }
        }
        if (grossAmountStr === '0.00' && completedBooking.service_id) {
          const svcRes = await client.query<{ sale_price_try: string }>(
            `SELECT sale_price_try::text
               FROM public.spa_service_menu_item
              WHERE tenant_id = $1::uuid AND service_id = $2::uuid
              LIMIT 1`,
            [tenantId, completedBooking.service_id],
          );
          if (svcRes.rows[0]?.sale_price_try) {
            grossAmountStr = svcRes.rows[0].sale_price_try;
          }
        }

        const grossMoney = Money.from(grossAmountStr, 'TRY');
        const commissionMoney = Money.from(
          grossMoney.amount.times(commissionRatePct).dividedBy(100),
          'TRY',
        );
        const businessDate =
          completedBooking.appointment_date ??
          new Date(completedBooking.appointment_start_ts).toISOString().slice(0, 10);

        const commRes = await client.query<SpaTherapistCommissionRow>(
          `INSERT INTO public.spa_therapist_commission_ledger (
             commission_id, tenant_id, spa_booking_id, therapist_user_id, service_id,
             business_date, gross_service_amount_try, commission_rate_pct,
             commission_amount_try, ledger_status, accrued_at
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5::date, $6::numeric(18,2), $7::numeric(5,2),
             $8::numeric(18,2), 'ACCRUED', NOW()
           )
           ON CONFLICT (spa_booking_id) DO UPDATE SET
             ledger_status = public.spa_therapist_commission_ledger.ledger_status
           RETURNING commission_id::text, tenant_id::text, spa_booking_id::text,
                     therapist_user_id::text, service_id::text, business_date::text,
                     gross_service_amount_try::text, commission_rate_pct::text,
                     commission_amount_try::text, ledger_status, accrued_at::text`,
          [
            tenantId,
            bookingId,
            completedBooking.therapist_user_id,
            completedBooking.service_id,
            businessDate,
            grossMoney.amount.toFixed(2),
            commissionRatePct.toFixed(2),
            commissionMoney.amount.toFixed(2),
          ],
        );
        commissionLedgerRow = commRes.rows[0] ?? null;
      }

      // 1b. Push accrued Spa Therapist Commission to HR/Payroll (public.hr_variable_earning_export_line)
      let hrVariableEarningLine: HrVariableEarningLineRow | null = null;
      if (commissionLedgerRow && completedBooking.therapist_user_id) {
        const empLookup = await client.query<{ employee_id: string }>(
          `SELECT employee_id::text AS employee_id
             FROM public.iam_staff_user
            WHERE tenant_id = $1::uuid AND user_id = $2::uuid AND employee_id IS NOT NULL
           UNION ALL
           SELECT employee_id::text AS employee_id
             FROM public.hr_employee_operational_card
            WHERE tenant_id = $1::uuid AND employee_id = $2::uuid
           LIMIT 1`,
          [tenantId, completedBooking.therapist_user_id],
        );
        const employeeId = empLookup.rows[0]?.employee_id ?? null;
        if (employeeId) {
          const payrollMonth = commissionLedgerRow.business_date.slice(0, 7);
          const extRefUid = toDeterministicUuid('spa-hr-comm', bookingId);
          const hrRes = await client.query<HrVariableEarningLineRow>(
            `INSERT INTO public.hr_variable_earning_export_line (
               earning_line_id, tenant_id, employee_id, payroll_month,
               earning_source, logo_bordro_earning_code, amount_try,
               tax_calculation_basis, logo_ext_ref_uid
             ) VALUES (
               gen_random_uuid(), $1::uuid, $2::uuid, $3,
               'SPA_COMMISSION', 'SPA_COMM', $4::numeric(18,2),
               'GROSS', $5::uuid
             )
             ON CONFLICT (logo_ext_ref_uid) DO UPDATE SET
               amount_try = EXCLUDED.amount_try
             RETURNING earning_line_id::text, tenant_id::text, employee_id::text,
                       payroll_month, earning_source, logo_bordro_earning_code,
                       amount_try::text, tax_calculation_basis, logo_ext_ref_uid::text`,
            [
              tenantId,
              employeeId,
              payrollMonth,
              commissionLedgerRow.commission_amount_try,
              extRefUid,
            ],
          );
          hrVariableEarningLine = hrRes.rows[0] ?? null;
        }
      }

      // 2. Spawn mandatory 25-minute cabin sanitization turnaround task if thermal_refill_required
      let sanitizationTaskRow: SpaCabinSanitizationTaskRow | null = null;
      if (completedBooking.requires_thermal_refill) {
        const sanRes = await client.query<SpaCabinSanitizationTaskRow>(
          `INSERT INTO public.spa_cabin_sanitization_task (
             sanitization_task_id, tenant_id, spa_booking_id, cabin_id,
             window_start_ts, window_end_ts, buffer_minutes, task_status, created_at
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
             $4::timestamptz, $5::timestamptz, 25, 'PENDING_SANITIZATION', NOW()
           )
           ON CONFLICT (spa_booking_id) DO UPDATE SET
             task_status = public.spa_cabin_sanitization_task.task_status
           RETURNING sanitization_task_id::text, tenant_id::text, spa_booking_id::text,
                     cabin_id::text, window_start_ts::text, window_end_ts::text,
                     buffer_minutes, task_status, completed_at::text, created_at::text`,
          [
            tenantId,
            bookingId,
            completedBooking.cabin_id,
            completedBooking.appointment_end_ts,
            completedBooking.effective_block_end_ts,
          ],
        );
        sanitizationTaskRow = sanRes.rows[0] ?? null;

        await client.query(
          `UPDATE public.spa_cabin_resource
              SET aile_banyosu_state = 'DRAINING_SANITIZING',
                  drain_started_at = NOW()
            WHERE tenant_id = $1::uuid AND cabin_id = $2::uuid`,
          [tenantId, completedBooking.cabin_id],
        );
      }

      return {
        booking: completedBooking,
        commissionLedgerRow,
        hrVariableEarningLine,
        sanitizationTaskRow,
      };
    });
  }

  public async listSpaWorkbenchSnapshot(tenantId: string): Promise<SpaWorkbenchSnapshot> {
    const tenantUuid = UUID_REGEX.test(tenantId)
      ? tenantId.toLowerCase()
      : toDeterministicUuid('tenant', tenantId);
    return this.driver.withTenantTransaction(tenantUuid, async (client) => {
      const [therapistsRes, commissionsRes, hrRes] = await Promise.all([
        client.query<SpaTherapistSummaryRow>(
          `SELECT r.therapist_user_id::text,
                  COALESCE(u.full_name, e.full_name, r.therapist_user_id::text) AS therapist_name,
                  TRIM(r.therapist_gender) AS therapist_gender,
                  r.certified_modalities,
                  r.daily_fatigue_cap_pts::text,
                  r.commission_rate_pct::text,
                  r.shift_start_time::text,
                  r.shift_end_time::text,
                  r.is_active,
                  COALESCE(u.employee_id, e.employee_id)::text AS employee_id
             FROM public.spa_therapist_roster r
             LEFT JOIN public.iam_staff_user u
               ON u.tenant_id = r.tenant_id AND u.user_id = r.therapist_user_id
             LEFT JOIN public.hr_employee_operational_card e
               ON e.tenant_id = r.tenant_id AND e.employee_id = COALESCE(u.employee_id, r.therapist_user_id)
            WHERE r.tenant_id = $1::uuid
            ORDER BY therapist_name ASC`,
          [tenantUuid],
        ),
        client.query<SpaTherapistCommissionRow>(
          `SELECT commission_id::text, tenant_id::text, spa_booking_id::text,
                  therapist_user_id::text, service_id::text, business_date::text,
                  gross_service_amount_try::text, commission_rate_pct::text,
                  commission_amount_try::text, ledger_status, accrued_at::text
             FROM public.spa_therapist_commission_ledger
            WHERE tenant_id = $1::uuid
            ORDER BY accrued_at DESC
            LIMIT 100`,
          [tenantUuid],
        ),
        client.query<HrVariableEarningLineRow>(
          `SELECT earning_line_id::text, tenant_id::text, employee_id::text,
                  payroll_month, earning_source, logo_bordro_earning_code,
                  amount_try::text, tax_calculation_basis, logo_ext_ref_uid::text
             FROM public.hr_variable_earning_export_line
            WHERE tenant_id = $1::uuid AND earning_source = 'SPA_COMMISSION'
            ORDER BY payroll_month DESC, earning_line_id DESC
            LIMIT 100`,
          [tenantUuid],
        ),
      ]);
      return {
        therapists: therapistsRes.rows,
        commissions: commissionsRes.rows,
        hrCommissionLines: hrRes.rows,
      };
    });
  }

  public async getSpaAvailableSlots(
    tenantId: string,
    input: {
      readonly startTs: string | Date;
      readonly durationMinutes: number;
      readonly requiresThermalRefill?: boolean;
      readonly requiredSkill?: string | null;
      readonly genderPreference?: 'M' | 'F' | 'MALE' | 'FEMALE' | 'NO_PREFERENCE' | null;
    },
  ): Promise<SpaAvailabilityResult> {
    const startTs = input.startTs instanceof Date ? input.startTs : new Date(input.startTs);
    if (!Number.isFinite(startTs.getTime())) {
      throw createSpaDomainError('INVALID_APPOINTMENT_START_TS', 'startTs must be a valid timestamp', 400);
    }
    const endTs = new Date(startTs.getTime() + input.durationMinutes * 60_000);
    const bufferMins = input.requiresThermalRefill ? 25 : 0;
    const effectiveEndTs = new Date(endTs.getTime() + bufferMins * 60_000);

    return this.driver.withTenantTransaction(tenantId, async (client) => {
      const tzRes = await client.query<{ timezone: string | null }>(
        `SELECT timezone FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantId],
      );
      const propertyTimeZone = tzRes.rows[0]?.timezone?.trim() || 'Europe/Istanbul';
      const appointmentDate = formatDateInPropertyTimezone(startTs, propertyTimeZone);
      const startHms = formatTimeInPropertyTimezone(startTs, propertyTimeZone);
      const endHms = formatTimeInPropertyTimezone(endTs, propertyTimeZone);
      const cabinRes = await client.query<{
        cabin_id: string;
        cabin_code: string;
        is_private_family_bath: boolean;
        aile_banyosu_state: string;
      }>(
        `SELECT c.cabin_id::text, c.cabin_code, c.is_private_family_bath, c.aile_banyosu_state
           FROM public.spa_cabin_resource c
          WHERE c.tenant_id = $1::uuid
            AND c.aile_banyosu_state NOT IN ('OUT_OF_ORDER', 'MAINTENANCE')
            AND NOT EXISTS (
              SELECT 1
                FROM public.spa_appointment_booking b
               WHERE b.tenant_id = c.tenant_id
                 AND b.cabin_id = c.cabin_id
                 AND b.booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')
                 AND tstzrange(b.appointment_start_ts, b.effective_block_end_ts, '[)')
                     && tstzrange($2::timestamptz, $3::timestamptz, '[)')
            )
          ORDER BY c.cabin_code ASC`,
        [tenantId, startTs.toISOString(), effectiveEndTs.toISOString()],
      );

      const wantGender =
        input.genderPreference && input.genderPreference !== 'NO_PREFERENCE'
          ? normalizeGenderCode(input.genderPreference)
          : null;

      const therapistRes = await client.query<{
        therapist_user_id: string;
        therapist_gender: string;
        certified_modalities: string[];
        daily_fatigue_cap_pts: string;
        used_fatigue_pts: string;
      }>(
        `SELECT r.therapist_user_id::text,
                TRIM(r.therapist_gender) AS therapist_gender,
                r.certified_modalities,
                r.daily_fatigue_cap_pts::text,
                COALESCE((
                  SELECT SUM(b2.fatigue_points_score)
                    FROM public.spa_appointment_booking b2
                   WHERE b2.tenant_id = r.tenant_id
                     AND b2.therapist_user_id = r.therapist_user_id
                     AND b2.appointment_date = $4::date
                     AND b2.booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')
                ), 0)::numeric(8,2)::text AS used_fatigue_pts
           FROM public.spa_therapist_roster r
          WHERE r.tenant_id = $1::uuid
            AND r.is_active = true
            AND r.shift_start_time <= $5::time
            AND r.shift_end_time >= $6::time
            AND NOT EXISTS (
              SELECT 1
                FROM public.spa_appointment_booking b
               WHERE b.tenant_id = r.tenant_id
                 AND b.therapist_user_id = r.therapist_user_id
                 AND b.booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW')
                 AND tstzrange(b.appointment_start_ts, b.appointment_end_ts, '[)')
                     && tstzrange($2::timestamptz, $3::timestamptz, '[)')
            )`,
        [tenantId, startTs.toISOString(), endTs.toISOString(), appointmentDate, startHms, endHms],
      );

      const availableTherapists = therapistRes.rows.filter((t) => {
        if (wantGender && normalizeGenderCode(t.therapist_gender) !== wantGender) {
          return false;
        }
        if (input.requiredSkill) {
          const skills = (t.certified_modalities ?? []).map((s) => s.toUpperCase());
          if (!skills.includes(input.requiredSkill.toUpperCase())) return false;
        }
        return Number(t.used_fatigue_pts) < Number(t.daily_fatigue_cap_pts);
      });

      return {
        startTs: startTs.toISOString(),
        endTs: endTs.toISOString(),
        effectiveBlockEndTs: effectiveEndTs.toISOString(),
        availableCabins: cabinRes.rows,
        availableTherapists,
      };
    });
  }
}

// =============================================================================
// Sprint 07 Types & Pure Helpers
// =============================================================================

export interface SignSpaHealthIntakeInput {
  readonly intakeId?: string;
  readonly guestProfileId: string;
  readonly guestName?: string | null;
  readonly unitNumber?: string | null;
  readonly contraindicationFlags?: string;
  readonly thermalClearanceStatus?: string;
  readonly kvkkSigned?: boolean;
  readonly kvkkConsentTimestamp?: string | Date;
  readonly kvkkConsentVersion?: string;
  readonly clinicalNotes?: string;
  readonly physicianClearedBy?: string | null;
}

export interface SpaHealthIntakeRow {
  readonly intake_id: string;
  readonly tenant_id: string;
  readonly guest_profile_id: string | null;
  readonly guest_name: string;
  readonly unit_number: string | null;
  readonly contraindication_flags: string;
  readonly thermal_clearance_status: string;
  readonly kvkk_signed: boolean;
  readonly kvkk_consent_timestamp?: string | null;
  readonly kvkk_consent_version?: string | null;
  readonly clinical_notes_encrypted?: string | null;
  readonly key_version?: number;
  readonly physician_cleared_by: string | null;
  readonly physician_cleared_at: string | null;
  readonly signed_at: string;
}

export interface SpaHealthTourism13lContext {
  readonly dossierId?: string | null;
  readonly citizenship?: string;
  readonly hasTurkishCitizenshipOrMaviKart?: boolean;
  readonly hasYknResidencyPermit?: boolean;
  readonly daysInTurkeyLast12Months?: number;
  readonly foreignPassportNumber?: string;
  readonly hasPassportBioScan?: boolean;
  readonly hasEntryStampOrETicket?: boolean;
  readonly isMinistryLicensedPremises?: boolean;
  readonly sellerVknId?: string;
  readonly clinicVknId?: string;
  readonly serviceClassification?: 'MEDICAL_FTR_CURE' | 'AESTHETIC_WELLNESS';
  readonly ftrDoctorPrescriptionId?: string;
  readonly hasSignedClinicalCureLogs?: boolean;
  readonly hasFxPaymentProof?: boolean;
  readonly folioWindowNumber?: number;
  readonly hasMedicalDirectorSignOff?: boolean;
  readonly hasIncomeAuditorSignOff?: boolean;
  readonly preEvaluatedExemption?: {
    readonly isExempt: boolean;
    readonly status: string;
    readonly effectiveKdvRateDecimal: string;
    readonly missingRequirements: readonly string[];
    readonly ublTrExemptionReasonCode?: string;
    readonly ublTrExemptionReasonText?: string;
  } | null;
}

export interface BookSpaAppointmentInput {
  readonly spaBookingId?: string;
  readonly guestProfileId: string;
  readonly cabinId: string;
  readonly serviceId?: string | null;
  readonly therapistUserId?: string | null;
  readonly appointmentStartTs: string | Date;
  readonly durationMinutes?: number;
  readonly requiresThermalRefill?: boolean;
  readonly requiresMedicalClearance?: boolean;
  readonly requiredSkill?: string | null;
  readonly genderPreference?: 'M' | 'F' | 'MALE' | 'FEMALE' | 'NO_PREFERENCE' | null;
  readonly fatiguePointsScore?: number;
  readonly mobileEquipmentIds?: readonly string[];
  readonly reservationId?: string | null;
  readonly folioWindowNumber?: number;
  readonly postToFolio?: boolean;
  readonly grossAmountTry?: string | number;
  readonly healthTourism13lContext?: SpaHealthTourism13lContext | null;
  readonly description?: string | null;
  readonly referenceNo?: string | null;
}

export interface SpaAppointmentBookingRow {
  readonly spa_booking_id: string;
  readonly tenant_id: string;
  readonly therapist_user_id: string | null;
  readonly guest_profile_id: string;
  readonly service_id: string | null;
  readonly cabin_id: string;
  readonly appointment_start_ts: string;
  readonly appointment_end_ts: string;
  readonly effective_block_end_ts: string;
  readonly requires_thermal_refill: boolean;
  readonly requires_medical_clearance: boolean;
  readonly health_intake_signed: boolean;
  readonly fatigue_points_score: string;
  readonly booking_status: string;
  readonly service_duration_minutes: number | null;
  readonly appointment_date: string | null;
  readonly reservation_id: string | null;
  readonly folio_window_id: string | null;
  readonly folio_entry_id: string | null;
  readonly health_tourism_dossier_id: string | null;
  readonly is_code_325_exempt: boolean;
  readonly kdv_exemption_code: string | null;
}

export interface BookSpaAppointmentResult {
  readonly booking: SpaAppointmentBookingRow;
  readonly therapistValidation: {
    readonly therapistUserId: string;
    readonly therapistGender: string;
    readonly certifiedModalities: readonly string[];
    readonly currentDailyFatiguePoints: number;
    readonly sessionFatiguePoints: number;
    readonly maxDailyFatiguePoints: number;
    readonly commissionRatePct: number;
  } | null;
  readonly folioPosting: {
    readonly folioWindowId: string;
    readonly windowNumber: number;
    readonly folioEntryId: string;
    readonly offsetEntryId: string;
    readonly journalBatchId: string;
    readonly receivableGlAccount: string;
    readonly revenueGlAccount: string;
    readonly trxCode: string;
    readonly grossAmountTry: string;
    readonly netAmountTry: string;
    readonly kdvRatePct: number;
    readonly kdvAmountTry: string;
    readonly isCode325Exempt: boolean;
    readonly kdvExemptionCode: string | null;
    readonly missing13lRequirements: readonly string[];
  } | null;
}

export interface SpaTherapistCommissionRow {
  readonly commission_id: string;
  readonly tenant_id: string;
  readonly spa_booking_id: string;
  readonly therapist_user_id: string;
  readonly service_id: string | null;
  readonly business_date: string;
  readonly gross_service_amount_try: string;
  readonly commission_rate_pct: string;
  readonly commission_amount_try: string;
  readonly ledger_status: string;
  readonly accrued_at: string;
}

export interface SpaCabinSanitizationTaskRow {
  readonly sanitization_task_id: string;
  readonly tenant_id: string;
  readonly spa_booking_id: string;
  readonly cabin_id: string;
  readonly window_start_ts: string;
  readonly window_end_ts: string;
  readonly buffer_minutes: number;
  readonly task_status: string;
  readonly completed_at: string | null;
  readonly created_at: string;
}

export interface HrVariableEarningLineRow {
  readonly earning_line_id: string;
  readonly tenant_id: string;
  readonly employee_id: string;
  readonly payroll_month: string;
  readonly earning_source: string;
  readonly logo_bordro_earning_code: string;
  readonly amount_try: string;
  readonly tax_calculation_basis: string;
  readonly logo_ext_ref_uid: string;
}

export interface SpaTherapistSummaryRow {
  readonly therapist_user_id: string;
  readonly therapist_name: string;
  readonly therapist_gender: string;
  readonly certified_modalities: readonly string[];
  readonly daily_fatigue_cap_pts: string;
  readonly commission_rate_pct: string;
  readonly shift_start_time: string;
  readonly shift_end_time: string;
  readonly is_active: boolean;
  readonly employee_id: string | null;
}

export interface SpaWorkbenchSnapshot {
  readonly therapists: readonly SpaTherapistSummaryRow[];
  readonly commissions: readonly SpaTherapistCommissionRow[];
  readonly hrCommissionLines: readonly HrVariableEarningLineRow[];
}

export interface CompleteSpaAppointmentResult {
  readonly booking: SpaAppointmentBookingRow;
  readonly commissionLedgerRow: SpaTherapistCommissionRow | null;
  readonly hrVariableEarningLine: HrVariableEarningLineRow | null;
  readonly sanitizationTaskRow: SpaCabinSanitizationTaskRow | null;
}

export interface SpaAvailabilityResult {
  readonly startTs: string;
  readonly endTs: string;
  readonly effectiveBlockEndTs: string;
  readonly availableCabins: ReadonlyArray<{
    readonly cabin_id: string;
    readonly cabin_code: string;
    readonly is_private_family_bath: boolean;
    readonly aile_banyosu_state: string;
  }>;
  readonly availableTherapists: ReadonlyArray<{
    readonly therapist_user_id: string;
    readonly therapist_gender: string;
    readonly certified_modalities: readonly string[];
    readonly daily_fatigue_cap_pts: string;
    readonly used_fatigue_pts: string;
  }>;
}

export function formatTimeInPropertyTimezone(
  isoTs: string | Date,
  timeZone = 'Europe/Istanbul',
): string {
  const date = isoTs instanceof Date ? isoTs : new Date(isoTs);
  if (!Number.isFinite(date.getTime())) {
    throw createSpaDomainError('INVALID_APPOINTMENT_TS', `Invalid timestamp: ${String(isoTs)}`, 400);
  }
  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return formatted.startsWith('24:') ? `00:${formatted.slice(3)}` : formatted;
}

export function formatDateInPropertyTimezone(
  isoTs: string | Date,
  timeZone = 'Europe/Istanbul',
): string {
  const date = isoTs instanceof Date ? isoTs : new Date(isoTs);
  if (!Number.isFinite(date.getTime())) {
    throw createSpaDomainError('INVALID_APPOINTMENT_TS', `Invalid timestamp: ${String(isoTs)}`, 400);
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function createSpaDomainError(code: string, message: string, httpStatus = 422): Error & { code: string; httpStatus: number } {
  const err = new Error(`${code}: ${message}`) as Error & { code: string; httpStatus: number };
  err.code = code;
  err.httpStatus = httpStatus;
  return err;
}

function normalizeGenderCode(raw: string | null | undefined): 'M' | 'F' | null {
  if (!raw) return null;
  const u = raw.trim().toUpperCase();
  if (u === 'M' || u === 'MALE') return 'M';
  if (u === 'F' || u === 'FEMALE') return 'F';
  return null;
}

function evaluateKdvk13lFromDossierAndInput(input: {
  readonly citizenship: string;
  readonly hasTurkishCitizenshipOrMaviKart: boolean;
  readonly hasYknResidencyPermit: boolean;
  readonly daysInTurkeyLast12Months: number;
  readonly foreignPassportNumber?: string | undefined;
  readonly hasPassportBioScan: boolean;
  readonly hasEntryStampOrETicket: boolean;
  readonly isMinistryLicensedPremises: boolean;
  readonly sellerVknId: string;
  readonly clinicVknId: string;
  readonly serviceClassification: 'MEDICAL_FTR_CURE' | 'AESTHETIC_WELLNESS';
  readonly ftrDoctorPrescriptionId?: string | undefined;
  readonly hasSignedClinicalCureLogs: boolean;
  readonly hasFxPaymentProof: boolean;
  readonly folioWindowNumber: number;
  readonly hasAccommodationOrFnbItemsInWindow: boolean;
  readonly hasMedicalDirectorSignOff: boolean;
  readonly hasIncomeAuditorSignOff: boolean;
}): {
  readonly isExempt: boolean;
  readonly kdvRatePct: number;
  readonly kdvExemptionCode: string | null;
  readonly missingRequirements: string[];
} {
  const missing: string[] = [];

  if (
    input.citizenship.toUpperCase() === 'TR' ||
    input.hasTurkishCitizenshipOrMaviKart ||
    input.hasYknResidencyPermit ||
    !input.foreignPassportNumber ||
    !input.hasPassportBioScan
  ) {
    missing.push('Point 1: Valid foreign passport bio-scan required (TR/Mavi Kart/YKN excluded).');
  }
  if (input.daysInTurkeyLast12Months >= 180 || !input.hasEntryStampOrETicket) {
    missing.push('Point 2: Non-resident stay duration must be < 180 days with border entry stamp or e-ticket.');
  }
  if (!input.isMinistryLicensedPremises || input.sellerVknId !== input.clinicVknId) {
    missing.push('Point 3: Services must be rendered inside Ministry of Health licensed premises under Clinic VKN.');
  }
  if (input.serviceClassification === 'AESTHETIC_WELLNESS' || !input.ftrDoctorPrescriptionId) {
    missing.push('Point 4: Must be curative/rehabilitative FTR medical service with physician prescription.');
  }
  if (!input.hasSignedClinicalCureLogs) {
    missing.push('Point 5: Signed clinical cure session logs are mandatory.');
  }
  if (!input.hasFxPaymentProof) {
    missing.push('Point 6: Foreign currency bank transfer or foreign card payment proof is required.');
  }
  if (input.folioWindowNumber !== 3 || input.hasAccommodationOrFnbItemsInWindow) {
    missing.push('Point 7: Must be billed exclusively on Folio Window 3 with zero accommodation or F&B items.');
  }
  if (!input.hasMedicalDirectorSignOff || !input.hasIncomeAuditorSignOff) {
    missing.push('Point 8: Dual sign-off by Medical Director and Income Auditor required prior to GİB Code 325.');
  }

  if (missing.length === 0) {
    return {
      isExempt: true,
      kdvRatePct: 0,
      kdvExemptionCode: '325',
      missingRequirements: [],
    };
  }
  return {
    isExempt: false,
    kdvRatePct: 20,
    kdvExemptionCode: null,
    missingRequirements: missing,
  };
}
