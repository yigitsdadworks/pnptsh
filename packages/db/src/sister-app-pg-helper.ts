import { createHash, randomUUID } from 'node:crypto';
import { Decimal } from '@panoptesh/kernel';
import type { DatabaseQueryClient } from './read-replica.js';
import type { SqlQueryDriver } from './pg-pool-driver.js';
import { toDeterministicUuid } from './live-postgres-write-through-adapter.js';

export interface SisterAppBaselineUuids {
  readonly tenantUuid: string;
  readonly vknUuid: string;
  readonly profitCenterUuid: string;
  readonly staffUserUuid: string;
  readonly blockUuid: string;
  readonly categoryUuid: string;
  readonly unitUuid: string;
  readonly profileUuid: string;
  readonly resUuid: string;
  readonly stayUuid: string;
  readonly folioWindowUuid: string;
  readonly pluUuid: string;
  readonly depotUuid: string;
  readonly skuUuid: string;
  readonly lotUuid: string;
  readonly tsContractUuid: string;
  readonly hoaBudgetUuid: string;
  readonly cabinUuid: string;
  readonly baselineSpaBookingUuid: string;
}

let auditSeqCounter = 1;

export function isPgConnectivityError(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code ?? '').toUpperCase();
  const message = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === '08001' ||
    code === '08003' ||
    code === '08006' ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03'
  ) {
    return true;
  }
  return (
    message.includes('econnrefused') ||
    message.includes('connection terminated') ||
    message.includes('timeout exceeded') ||
    message.includes('could not connect') ||
    message.includes('connect etimedout')
  );
}

export function computeSisterAppBaselineUuids(tenantId: string): SisterAppBaselineUuids {
  const safeTenantId = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenantId);
  return {
    tenantUuid,
    vknUuid: toDeterministicUuid('vkn', `${safeTenantId}:default`),
    profitCenterUuid: toDeterministicUuid(`pc:${tenantUuid}`, 'PC-MAIN-FNB'),
    staffUserUuid: toDeterministicUuid(`staff:${tenantUuid}`, 'sys_operator'),
    blockUuid: toDeterministicUuid(`block:${tenantUuid}`, 'BLK-MAIN'),
    categoryUuid: toDeterministicUuid(`cat:${tenantUuid}`, 'STD'),
    unitUuid: toDeterministicUuid(`unit:${tenantUuid}`, '101'),
    profileUuid: toDeterministicUuid(`profile:${tenantUuid}`, 'GUEST-DEFAULT'),
    resUuid: toDeterministicUuid(`res:${tenantUuid}`, 'RES-DEFAULT-001'),
    stayUuid: toDeterministicUuid(`stay:${tenantUuid}`, 'STAY-DEFAULT-001'),
    folioWindowUuid: toDeterministicUuid(`folio_win:${tenantUuid}`, 'FOL-DEFAULT-W1'),
    pluUuid: toDeterministicUuid(`plu:${tenantUuid}`, 'PLU-FNB-001'),
    depotUuid: toDeterministicUuid(`depot:${tenantUuid}`, 'DEPOT-MAIN'),
    skuUuid: toDeterministicUuid(`sku:${tenantUuid}`, 'SKU-BEEF-01'),
    lotUuid: toDeterministicUuid(`wms_lot:${tenantUuid}`, 'LOT-DEFAULT-01'),
    tsContractUuid: toDeterministicUuid(`ts_contract:${tenantUuid}`, 'DVR-DEFAULT-01'),
    hoaBudgetUuid: toDeterministicUuid(`hoa_budget:${tenantUuid}`, '2026'),
    cabinUuid: toDeterministicUuid(`cabin:${tenantUuid}`, 'CAB-THERMAL-01'),
    baselineSpaBookingUuid: toDeterministicUuid(`spa:${tenantUuid}`, 'SPA-SEED-CANONICAL'),
  };
}

export async function ensureSisterAppBaselineTx(
  client: DatabaseQueryClient,
  tenantId: string,
  businessDate = '2026-11-12',
): Promise<SisterAppBaselineUuids> {
  const u = computeSisterAppBaselineUuids(tenantId);
  const campusCode = `CMP-${u.tenantUuid.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  const vknDigits = createHash('sha256')
    .update(tenantId.trim() || 'default-tenant')
    .digest('hex')
    .replace(/[^0-9]/g, '7')
    .slice(0, 10)
    .padEnd(10, '1');
  const packageUuid = toDeterministicUuid(`pkg:${u.tenantUuid}`, 'PKG-THERMAL-FB');
  const policyUuid = toDeterministicUuid(`pol:${u.tenantUuid}`, 'POL-FLEX-7D');
  const ratePlanUuid = toDeterministicUuid(`rp:${u.tenantUuid}`, 'BAR_STANDARD');

  await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [u.tenantUuid]);

  await client.query(
    `INSERT INTO public.resort_tenant_campus (
       tenant_id, campus_code, campus_name, current_business_date, default_currency
     ) VALUES ($1::uuid, $2, $3, $4::date, 'TRY')
     ON CONFLICT (tenant_id) DO NOTHING`,
    [u.tenantUuid, campusCode, `Panoptes Campus (${tenantId})`, businessDate],
  );

  await client.query(
    `INSERT INTO public.legal_entity_vkn (
       vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
     ) VALUES ($1::uuid, $2::uuid, $3, 'Narven Otelcilik A.S.', 'Bolu Vergi Dairesi', 'HOTEL_OPERATOR', 1, 1)
     ON CONFLICT (tenant_id, vkn_tax_number) DO NOTHING`,
    [u.vknUuid, u.tenantUuid, vknDigits],
  );

  await client.query(
    `INSERT INTO public.legal_entity_vkn (
       vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
     ) VALUES ($1::uuid, $2::uuid, $3, 'Narven Otelcilik A.S.', 'Bolu Vergi Dairesi', 'HOTEL_OPERATOR', 1, 1)
     ON CONFLICT (vkn_id) DO NOTHING`,
    [u.vknUuid, u.tenantUuid, vknDigits],
  );

  const vknCheck = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedVknUuid = vknCheck.rows[0]?.vkn_id ?? u.vknUuid;

  await client.query(
    `INSERT INTO public.profit_center_facility (
       profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'PC-MAIN-FNB', 'Ana Restoran & Termal Tesis', 2, 'SCH-02-FNB', 'CC-FNB-01')
     ON CONFLICT (tenant_id, facility_code) DO NOTHING`,
    [u.profitCenterUuid, u.tenantUuid, resolvedVknUuid],
  );
  const pcCheck = await client.query<{ profit_center_id: string }>(
    `SELECT profit_center_id::text FROM public.profit_center_facility WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedPcUuid = pcCheck.rows[0]?.profit_center_id ?? u.profitCenterUuid;

  await client.query(
    `INSERT INTO public.iam_staff_user (
       user_id, tenant_id, username, full_name, role_code, department_no
     ) VALUES ($1::uuid, $2::uuid, 'sys_operator', 'System Operational Actor', 'GENERAL_MANAGER', 1)
     ON CONFLICT (tenant_id, username) DO NOTHING`,
    [u.staffUserUuid, u.tenantUuid],
  );
  const staffCheck = await client.query<{ user_id: string }>(
    `SELECT user_id::text FROM public.iam_staff_user WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedStaffUuid = staffCheck.rows[0]?.user_id ?? u.staffUserUuid;

  await client.query(
    `INSERT INTO public.campus_building_block (
       block_id, tenant_id, block_code, block_name, block_type
     ) VALUES ($1::uuid, $2::uuid, 'BLK-MAIN', 'Narven Main Thermal Block', 'HOTEL_AND_RESIDENCE')
     ON CONFLICT (tenant_id, block_code) DO NOTHING`,
    [u.blockUuid, u.tenantUuid],
  );
  const blockCheck = await client.query<{ block_id: string }>(
    `SELECT block_id::text FROM public.campus_building_block WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedBlockUuid = blockCheck.rows[0]?.block_id ?? u.blockUuid;

  await client.query(
    `INSERT INTO public.unit_category (
       category_id, tenant_id, category_code, category_name_tr, max_adults, max_children
     ) VALUES ($1::uuid, $2::uuid, 'STD', 'Kategori STD', 4, 2)
     ON CONFLICT (tenant_id, category_code) DO NOTHING`,
    [u.categoryUuid, u.tenantUuid],
  );
  const catCheck = await client.query<{ category_id: string }>(
    `SELECT category_id::text FROM public.unit_category WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedCatUuid = catCheck.rows[0]?.category_id ?? u.categoryUuid;

  await client.query(
    `INSERT INTO public.physical_unit (
       unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, '101', $4::uuid, 1, 'SEC-A', $5::uuid, 'VACANT', 'INSPECTED')
     ON CONFLICT (tenant_id, unit_number) DO NOTHING`,
    [u.unitUuid, u.tenantUuid, resolvedVknUuid, resolvedBlockUuid, resolvedCatUuid],
  );
  const unitCheck = await client.query<{ unit_id: string }>(
    `SELECT unit_id::text FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_number = '101' LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedUnitUuid = unitCheck.rows[0]?.unit_id ?? u.unitUuid;

  await client.query(
    `INSERT INTO public.golden_profile (
       profile_id, tenant_id, citizenship_country, first_name, last_name
     ) VALUES ($1::uuid, $2::uuid, 'TR', 'Misafir', 'Genel')
     ON CONFLICT (profile_id) DO NOTHING`,
    [u.profileUuid, u.tenantUuid],
  );

  await client.query(
    `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
     VALUES ($1::uuid, $2::uuid, 'PKG-THERMAL-FB', 'Tam Pansiyon Termal Konaklama Paketi')
     ON CONFLICT (tenant_id, package_code) DO NOTHING`,
    [packageUuid, u.tenantUuid],
  );
  const pkgCheck = await client.query<{ package_id: string }>(
    `SELECT package_id::text FROM public.package_wrapper WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedPkgUuid = pkgCheck.rows[0]?.package_id ?? packageUuid;

  await client.query(
    `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
     VALUES ($1::uuid, $2::uuid, 'POL-FLEX-7D', 'FIRST_NIGHT_PENALTY')
     ON CONFLICT (tenant_id, policy_code) DO NOTHING`,
    [policyUuid, u.tenantUuid],
  );
  const polCheck = await client.query<{ policy_id: string }>(
    `SELECT policy_id::text FROM public.cancellation_deposit_policy WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedPolUuid = polCheck.rows[0]?.policy_id ?? policyUuid;

  await client.query(
    `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
     VALUES ($1::uuid, $2::uuid, 'BAR_STANDARD', 'Standart Esnek Termal Fiyat Plani', $3::uuid, $4::uuid)
     ON CONFLICT (tenant_id, rate_plan_code) DO NOTHING`,
    [ratePlanUuid, u.tenantUuid, resolvedPkgUuid, resolvedPolUuid],
  );
  const rpCheck = await client.query<{ rate_plan_id: string }>(
    `SELECT rate_plan_id::text FROM public.rms_rate_plan WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedRpUuid = rpCheck.rows[0]?.rate_plan_id ?? ratePlanUuid;

  await client.query(
    `INSERT INTO public.reservation_master (
       reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
       rate_plan_id, package_id, channel_source_code, arrival_date, departure_date, reservation_status
     ) VALUES (
       $1::uuid, $2::uuid, 'PNR-DEFAULT-1', $3::uuid, $4::uuid, $5::uuid,
       $6::uuid, $7::uuid, 'DIRECT', $8::date, ($8::date + INTERVAL '3 days')::date, 'CONFIRMED'
     )
     ON CONFLICT (tenant_id, pnr_code) DO NOTHING`,
    [
      u.resUuid,
      u.tenantUuid,
      u.profileUuid,
      resolvedCatUuid,
      resolvedUnitUuid,
      resolvedRpUuid,
      resolvedPkgUuid,
      businessDate,
    ],
  );
  const resCheck = await client.query<{ reservation_id: string }>(
    `SELECT reservation_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedResUuid = resCheck.rows[0]?.reservation_id ?? u.resUuid;

  await client.query(
    `INSERT INTO public.folio_window (
       folio_window_id, tenant_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status
     ) VALUES ($1::uuid, $2::uuid, 1, 'W1_ACCOMMODATION', $3::uuid, $4::uuid, 'OPEN')
     ON CONFLICT (folio_window_id) DO NOTHING`,
    [u.folioWindowUuid, u.tenantUuid, resolvedVknUuid, u.profileUuid],
  );
  const fwCheck = await client.query<{ folio_window_id: string }>(
    `SELECT folio_window_id::text FROM public.folio_window WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedFwUuid = fwCheck.rows[0]?.folio_window_id ?? u.folioWindowUuid;

  await client.query(
    `INSERT INTO public.pos_menu_plu_item (
       plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code, sale_price_try
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'PLU-FNB-001', 'Termal Kuzu Tandir', 'HOT_LINE', 450.00)
     ON CONFLICT (tenant_id, plu_code) DO NOTHING`,
    [u.pluUuid, u.tenantUuid, resolvedPcUuid],
  );
  const pluCheck = await client.query<{ plu_id: string }>(
    `SELECT plu_id::text FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedPluUuid = pluCheck.rows[0]?.plu_id ?? u.pluUuid;

  await client.query(
    `INSERT INTO public.wms_depot_location (
       depot_id, tenant_id, depot_code, depot_name_tr, profit_center_id, temperature_regime
     ) VALUES ($1::uuid, $2::uuid, 'DEPOT-MAIN', 'Ana Depo ve Soguk Hava', $3::uuid, 'CHILLED')
     ON CONFLICT (tenant_id, depot_code) DO NOTHING`,
    [u.depotUuid, u.tenantUuid, resolvedPcUuid],
  );
  const depotCheck = await client.query<{ depot_id: string }>(
    `SELECT depot_id::text FROM public.wms_depot_location WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedDepotUuid = depotCheck.rows[0]?.depot_id ?? u.depotUuid;

  await client.query(
    `INSERT INTO public.wms_sku_master (
       sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
       moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code
     ) VALUES ($1::uuid, $2::uuid, 'SKU-BEEF-01', 'Dana Kusbasi', 'KG', 'KG', 'GR', 450.0000, '150.01.001', '740.01.001')
     ON CONFLICT (tenant_id, sku_code) DO NOTHING`,
    [u.skuUuid, u.tenantUuid],
  );
  const skuCheck = await client.query<{ sku_id: string }>(
    `SELECT sku_id::text FROM public.wms_sku_master WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedSkuUuid = skuCheck.rows[0]?.sku_id ?? u.skuUuid;

  await client.query(
    `INSERT INTO public.wms_depot_physical_lot (
       lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask,
       received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '00000000000000',
       $6::date, ($6::date + INTERVAL '30 days')::date, 100.0000, 450.0000
     )
     ON CONFLICT (lot_id) DO NOTHING`,
    [u.lotUuid, u.tenantUuid, resolvedVknUuid, resolvedDepotUuid, resolvedSkuUuid, businessDate],
  );
  const lotCheck = await client.query<{ lot_id: string }>(
    `SELECT lot_id::text FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedLotUuid = lotCheck.rows[0]?.lot_id ?? u.lotUuid;

  await client.query(
    `INSERT INTO public.timeshare_deed_contract (
       ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
       annual_period_no, period_nights, buyer_profile_id, total_contract_price,
       signed_at, cooling_off_ends_at, contract_status
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, 'DVR-DEFAULT-01', 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
       $4::uuid, 1, 15, $5::uuid, 240000.00, '2026-11-01T10:00:00Z'::timestamptz, '2026-11-15T10:00:00Z'::timestamptz, 'ACTIVE'
     )
     ON CONFLICT (tenant_id, contract_no) DO NOTHING`,
    [u.tsContractUuid, u.tenantUuid, resolvedVknUuid, resolvedUnitUuid, u.profileUuid],
  );
  const tsCheck = await client.query<{ ts_contract_id: string }>(
    `SELECT ts_contract_id::text FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedTsUuid = tsCheck.rows[0]?.ts_contract_id ?? u.tsContractUuid;

  await client.query(
    `INSERT INTO public.hoa_annual_budget_project (
       budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
       arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status
     ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 1200000.00, 600000.00, '2026-01-05'::date, '2026-01-12'::date, 'FINALIZED_ACTIVE')
     ON CONFLICT (budget_project_id) DO NOTHING`,
    [u.hoaBudgetUuid, u.tenantUuid, resolvedVknUuid],
  );

  await client.query(
    `INSERT INTO public.spa_cabin_resource (cabin_id, tenant_id, seller_vkn_id, cabin_code)
     VALUES ($1::uuid, $2::uuid, $3::uuid, 'CAB-THERMAL-01')
     ON CONFLICT (tenant_id, cabin_code) DO NOTHING`,
    [u.cabinUuid, u.tenantUuid, resolvedVknUuid],
  );
  const cabinCheck = await client.query<{ cabin_id: string }>(
    `SELECT cabin_id::text FROM public.spa_cabin_resource WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedCabinUuid = cabinCheck.rows[0]?.cabin_id ?? u.cabinUuid;

  return {
    ...u,
    vknUuid: resolvedVknUuid,
    profitCenterUuid: resolvedPcUuid,
    staffUserUuid: resolvedStaffUuid,
    blockUuid: resolvedBlockUuid,
    categoryUuid: resolvedCatUuid,
    unitUuid: resolvedUnitUuid,
    resUuid: resolvedResUuid,
    folioWindowUuid: resolvedFwUuid,
    pluUuid: resolvedPluUuid,
    depotUuid: resolvedDepotUuid,
    skuUuid: resolvedSkuUuid,
    lotUuid: resolvedLotUuid,
    tsContractUuid: resolvedTsUuid,
    cabinUuid: resolvedCabinUuid,
  };
}

export async function recordAuditTrailEventTx(
  client: DatabaseQueryClient,
  params: {
    readonly tenantUuid: string;
    readonly vknUuid: string;
    readonly actorUserUuid: string;
    readonly departmentCode: string;
    readonly screenCode: string;
    readonly actionType: string;
    readonly aggregateType: string;
    readonly aggregateUuid: string;
    readonly payload: Record<string, unknown>;
    readonly businessDate?: string;
    readonly reasonCode?: string | undefined;
  },
): Promise<string> {
  const eventUuid = randomUUID();
  const payloadJson = JSON.stringify(params.payload);
  const seqNo = Date.now() * 1000 + ((auditSeqCounter++) % 1000);
  const prevHash = createHash('sha256')
    .update(`prev:${params.tenantUuid}:${seqNo}`)
    .digest('hex');
  const eventHash = createHash('sha256')
    .update(`${prevHash}:${params.actionType}:${payloadJson}`)
    .digest('hex');

  await client.query(
    `INSERT INTO public.audit_trail_events (
       event_uuid, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no,
       business_date, actor_user_id, department_code, screen_code, action_type,
       aggregate_type, aggregate_id, public_diff_jsonb, reason_code, prev_event_sha256, event_sha256
     ) VALUES (
       $1::uuid, $2::uuid, $3::uuid, 'EDGE_SISTER_APP', 0, $4::bigint,
       $5::date, $6::uuid, $7, $8, $9,
       $10, $11::uuid, $12::jsonb, $13, $14, $15
     )`,
    [
      eventUuid,
      params.tenantUuid,
      params.vknUuid,
      String(seqNo),
      params.businessDate ?? '2026-11-12',
      params.actorUserUuid,
      params.departmentCode.slice(0, 8),
      params.screenCode.slice(0, 16),
      params.actionType.slice(0, 32),
      params.aggregateType.slice(0, 32),
      params.aggregateUuid,
      payloadJson,
      params.reasonCode ? params.reasonCode.slice(0, 32) : null,
      prevHash,
      eventHash,
    ],
  );
  return eventUuid;
}

export interface CanonicalPosCheckItemHydratedRow {
  readonly lineId: string;
  readonly code: string;
  readonly name: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly grossTry: string;
  readonly kdvPercent: number;
}

export interface CanonicalPosCheckHydratedRow {
  readonly posCheckId: string;
  readonly checkId: string;
  readonly tableCode: string;
  readonly outletCode: string;
  readonly sellerVkn: string;
  readonly waiterName: string;
  readonly settlementTender: string;
  readonly totalTry: string;
  readonly guestCoverCount: number;
  readonly items: readonly CanonicalPosCheckItemHydratedRow[];
}

export interface CanonicalKdsTicketHydratedRow {
  readonly checkLineId: string;
  readonly kdsStationCode: string;
  readonly kdsStatus: string;
}

export async function loadPosKdsCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly openChecks: readonly CanonicalPosCheckHydratedRow[];
  readonly kdsTickets: readonly CanonicalKdsTicketHydratedRow[];
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const chkRes = await client.query<{
      pos_check_id: string;
      settlement_tender: string | null;
      guest_cover_count: number | null;
      check_code: string | null;
      table_code: string | null;
      outlet_code: string | null;
      seller_vkn: string | null;
      waiter_name: string | null;
      total_try: string;
      line_items: unknown;
    }>(
      `SELECT h.pos_check_id::text,
              h.settlement_tender,
              h.guest_cover_count,
              MAX(CASE WHEN jsonb_typeof(l.modifiers_jsonb) = 'object' THEN l.modifiers_jsonb->>'checkId' ELSE NULL END) AS check_code,
              MAX(CASE WHEN jsonb_typeof(l.modifiers_jsonb) = 'object' THEN l.modifiers_jsonb->>'tableCode' ELSE NULL END) AS table_code,
              COALESCE(MAX(pc.facility_code), 'MAIN_RESTAURANT') AS outlet_code,
              COALESCE(MAX(v.vkn_tax_number), '9990001111') AS seller_vkn,
              COALESCE(MAX(u.full_name), 'System Operational Actor') AS waiter_name,
              COALESCE(SUM(l.net_payable_try), 0)::numeric(18,2)::text AS total_try,
              COALESCE(
                json_agg(
                  json_build_object(
                    'lineId', l.check_line_id::text,
                    'code', COALESCE(p.plu_code, l.plu_id::text),
                    'name', COALESCE(p.item_name_tr, p.plu_code, 'POS Item'),
                    'quantity', l.quantity::int,
                    'unitPriceTry', l.unit_price_try::numeric(18,2)::text,
                    'grossTry', l.net_payable_try::numeric(18,2)::text,
                    'kdvPercent', CASE
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_20' THEN 20
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_1' THEN 1
                      WHEN COALESCE(p.tax_type_code, 'KDV_10') = 'KDV_0' THEN 0
                      ELSE 10
                    END
                  )
                ) FILTER (WHERE l.check_line_id IS NOT NULL),
                '[]'::json
              ) AS line_items
         FROM public.pos_check_header h
         LEFT JOIN public.pos_check_line l
           ON l.pos_check_id = h.pos_check_id AND l.tenant_id = h.tenant_id
         LEFT JOIN public.pos_menu_plu_item p
           ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
         LEFT JOIN public.profit_center_facility pc
           ON pc.profit_center_id = h.profit_center_id AND pc.tenant_id = h.tenant_id
         LEFT JOIN public.legal_entity_vkn v
           ON v.vkn_id = h.seller_vkn_id AND v.tenant_id = h.tenant_id
         LEFT JOIN public.iam_staff_user u
           ON u.user_id = h.waiter_user_id AND u.tenant_id = h.tenant_id
        WHERE h.tenant_id = $1::uuid
        GROUP BY h.pos_check_id, h.settlement_tender, h.guest_cover_count, h.opened_at
        ORDER BY h.opened_at DESC
        LIMIT 100`,
      [tenantUuid],
    );
    const kdsRes = await client.query<{
      check_line_id: string;
      kds_station_code: string;
      kds_status: string;
    }>(
      `SELECT check_line_id::text, kds_station_code, kds_status
         FROM public.pos_kds_ticket_state
        WHERE tenant_id = $1::uuid
        ORDER BY check_line_id DESC
        LIMIT 100`,
      [tenantUuid],
    );
    return {
      openChecks: chkRes.rows.map((r) => ({
        posCheckId: r.pos_check_id,
        checkId: r.check_code ?? r.pos_check_id,
        tableCode: r.table_code ?? 'TABLE-01',
        outletCode: r.outlet_code ?? 'MAIN_RESTAURANT',
        sellerVkn: r.seller_vkn ?? '9990001111',
        waiterName: r.waiter_name ?? 'System Operational Actor',
        settlementTender: r.settlement_tender ?? 'OPEN',
        totalTry: r.total_try ?? '0.00',
        guestCoverCount: Number(r.guest_cover_count ?? 1),
        items: Array.isArray(r.line_items)
          ? (r.line_items as CanonicalPosCheckItemHydratedRow[])
          : [],
      })),
      kdsTickets: kdsRes.rows.map((r) => ({
        checkLineId: r.check_line_id,
        kdsStationCode: r.kds_station_code,
        kdsStatus: r.kds_status,
      })),
    };
  });
}

export interface CanonicalStaffRoomHydratedRow {
  readonly unitNumber: string;
  readonly hkConditionStatus: string;
  readonly foOccupancyStatus: string;
}

export async function loadStaffPwaCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly units: readonly CanonicalStaffRoomHydratedRow[];
  readonly completedEffortCredits: number;
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const unitRes = await client.query<{
      unit_number: string;
      hk_condition_status: string;
      fo_occupancy_status: string;
    }>(
      `SELECT unit_number, hk_condition_status, fo_occupancy_status
         FROM public.physical_unit
        WHERE tenant_id = $1::uuid
        ORDER BY unit_number ASC
        LIMIT 200`,
      [tenantUuid],
    );
    const creditsRes = await client.query<{ total_credits: string }>(
      `SELECT COALESCE(SUM(effort_credits), 0)::numeric(10,2)::text AS total_credits
         FROM public.hk_room_cleaning_task
        WHERE tenant_id = $1::uuid
          AND task_status IN ('INSPECTED', 'COMPLETED')`,
      [tenantUuid],
    );
    const credits = Number(creditsRes.rows[0]?.total_credits ?? 0);
    return {
      units: unitRes.rows.map((r) => ({
        unitNumber: r.unit_number,
        hkConditionStatus: r.hk_condition_status,
        foOccupancyStatus: r.fo_occupancy_status,
      })),
      completedEffortCredits: credits,
    };
  });
}

export interface CanonicalSuperAppCheckInHydratedRow {
  readonly reservationId: string;
  readonly guestName: string;
  readonly unitNumber: string;
  readonly occupantStatus: string;
  readonly kbsArrivalStatus: string;
}

export async function loadSuperAppCanonicalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
): Promise<{
  readonly checkIns: readonly CanonicalSuperAppCheckInHydratedRow[];
  readonly netLedgerChargesTry: string;
  readonly spaBookingsCount: number;
}> {
  const safeTenant = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenant);
  return driver.withTenantTransaction(tenantUuid, async (client) => {
    const stayRes = await client.query<{
      pnr_code: string;
      guest_name: string;
      unit_number: string;
      occupant_status: string;
      kbs_arrival_status: string;
    }>(
      `SELECT COALESCE(NULLIF(rso.reg_card_signature_uri, ''), rm.pnr_code) AS pnr_code,
              COALESCE(NULLIF(TRIM(COALESCE(gp.first_name, '') || ' ' || COALESCE(gp.last_name, '')), ''), 'Guest') AS guest_name,
              COALESCE(pu.unit_number, '101') AS unit_number,
              rso.occupant_status,
              rso.kbs_arrival_status
         FROM public.reservation_stay_occupant rso
         JOIN public.reservation_master rm
           ON rm.reservation_id = rso.reservation_id AND rm.tenant_id = rso.tenant_id
         LEFT JOIN public.golden_profile gp
           ON gp.profile_id = rso.profile_id AND gp.tenant_id = rso.tenant_id
         LEFT JOIN public.physical_unit pu
           ON pu.unit_id = rso.unit_id AND pu.tenant_id = rso.tenant_id
        WHERE rso.tenant_id = $1::uuid
        ORDER BY rso.created_at DESC
        LIMIT 50`,
      [tenantUuid],
    );
    const ledgerRes = await client.query<{ net_charges: string }>(
      `SELECT (
                COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D' AND trx_code IN ('THERMAL_BATH_WINDOW2', 'SPA_THERMAL_BATH', 'THERMAL_BATH_BOOKING')), 0)
                - COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C' AND trx_code LIKE '%PAYMENT%'), 0)
              )::numeric(18,2)::text AS net_charges
         FROM public.folio_ledger_entry
        WHERE tenant_id = $1::uuid`,
      [tenantUuid],
    );
    const spaRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid`,
      [tenantUuid],
    );
    return {
      checkIns: stayRes.rows.map((r) => ({
        reservationId: r.pnr_code,
        guestName: r.guest_name,
        unitNumber: r.unit_number,
        occupantStatus: r.occupant_status,
        kbsArrivalStatus: r.kbs_arrival_status,
      })),
      netLedgerChargesTry: ledgerRes.rows[0]?.net_charges ?? '0.00',
      spaBookingsCount: Number(spaRes.rows[0]?.cnt ?? 0),
    };
  });
}

export interface BalancedFolioLedgerLegSpec {
  readonly trxCode: string;
  readonly usaliScheduleCode: string;
  readonly logoGlAccountCode: string;
  readonly transactionGroup: string;
  readonly isRevenue: boolean;
  readonly isNonFiscalPassthrough?: boolean;
  readonly priorOkcReceiptRef?: string | null;
}

export interface BalancedFolioDoubleEntryParams {
  readonly businessDate: string;
  readonly netAmountTry: string | number;
  readonly kdvRatePct: 0 | 1 | 10 | 20;
  readonly kdvAmountTry: string | number;
  readonly konaklamaRatePct?: 0 | 1 | 2;
  readonly konaklamaAmountTry?: string | number;
  readonly grossAmountTry: string | number;
  readonly unitId?: string;
  readonly folioWindowId?: string;
  readonly stayId?: string | null;
  readonly debitLeg: BalancedFolioLedgerLegSpec;
  readonly creditLeg: BalancedFolioLedgerLegSpec;
}

/**
 * Inserts a strictly balanced double-entry ('D' + 'C') pair into public.folio_ledger_entry
 * inside an active tenant RLS transaction so PG Night Audit Trial Balance sums stay balanced.
 */
export async function insertBalancedFolioDoubleEntryTx(
  client: DatabaseQueryClient,
  baseline: SisterAppBaselineUuids,
  params: BalancedFolioDoubleEntryParams,
): Promise<void> {
  const zero = new Decimal(0);
  const toNonNegDec = (v: string | number | undefined): Decimal => {
    try {
      const d = new Decimal(String(v ?? '0').trim() || '0');
      return d.gt(zero) ? d : zero;
    } catch {
      return zero;
    }
  };
  const grossDec = toNonNegDec(params.grossAmountTry);
  if (grossDec.lte(zero)) return;

  const netDec = toNonNegDec(params.netAmountTry);
  const kdvDec = toNonNegDec(params.kdvAmountTry);
  const kvRate = params.konaklamaRatePct ?? 0;
  const kvDec = toNonNegDec(params.konaklamaAmountTry);
  const folioWindowId = params.folioWindowId ?? baseline.folioWindowUuid;
  const unitId = params.unitId ?? baseline.unitUuid;

  const insertSql = `INSERT INTO public.folio_ledger_entry (
     entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
     trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
     net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
     gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
     transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try
   ) VALUES (
     $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, $7::char(1),
     $8, $9, $10, $11::boolean,
     $12::numeric(18,2), $13::numeric(5,2), $14::numeric(18,2), $15::numeric(5,2), $16::numeric(18,2),
     $17::numeric(18,2), 'TRY', $17::numeric(18,2), 1.000000, $18, $19::uuid,
     $20, $21::boolean, false, $22::numeric(18,2), $23::numeric(18,2), $12::numeric(18,2)
   )`;

  const grossFixed = grossDec.toFixed(2);
  const legs: Array<{ dir: 'D' | 'C'; spec: BalancedFolioLedgerLegSpec; dr: string; cr: string }> = [
    { dir: 'D', spec: params.debitLeg, dr: grossFixed, cr: '0.00' },
    { dir: 'C', spec: params.creditLeg, dr: '0.00', cr: grossFixed },
  ];

  for (const leg of legs) {
    await client.query(insertSql, [
      randomUUID(),
      baseline.tenantUuid,
      folioWindowId,
      baseline.vknUuid,
      params.stayId ?? null,
      params.businessDate,
      leg.dir,
      leg.spec.trxCode.slice(0, 24),
      leg.spec.usaliScheduleCode.slice(0, 16),
      leg.spec.logoGlAccountCode.slice(0, 32),
      Boolean(leg.spec.isNonFiscalPassthrough),
      netDec.toFixed(2),
      params.kdvRatePct.toFixed(2),
      kdvDec.toFixed(2),
      kvRate.toFixed(2),
      kvDec.toFixed(2),
      grossFixed,
      leg.spec.priorOkcReceiptRef ? leg.spec.priorOkcReceiptRef.slice(0, 64) : null,
      unitId,
      leg.spec.transactionGroup.slice(0, 32),
      leg.spec.isRevenue,
      leg.dr,
      leg.cr,
    ]);
  }
}

export async function clearTestTenantOperationalStateAsync(
  driver: SqlQueryDriver,
  tenantId: string,
  appId?: 'pos-kds' | 'staff-pwa' | 'guest-superapp',
): Promise<void> {
  const safeTenantId = tenantId.trim() || 'default-tenant';
  const tenantUuid = toDeterministicUuid('tenant', safeTenantId);
  await driver.withTenantTransaction(tenantUuid, async (client) => {
    await client.query(`SET LOCAL session_replication_role = 'replica'`);
    if (!appId || appId === 'guest-superapp') {
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.geothermal_refill_slot_token WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.spa_appointment_booking WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_assembly_resolution_vote WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_general_assembly_proxy_vote WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.hoa_aidat_installment_accrual WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.rental_pool_consignment_payout WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.ts_annual_usage_election WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.credential_media_pass WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(
        `UPDATE public.reservation_stay_occupant
         SET occupant_status = 'CHECKED_OUT'
         WHERE tenant_id = $1::uuid
           AND occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT')`,
        [tenantUuid],
      );
    }
    if (!appId || appId === 'staff-pwa') {
      await client.query(`DELETE FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.valet_vehicle_custody WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pool_thermal_water_quality_log WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.engineering_legionella_and_energy_log WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }
    if (!appId || appId === 'pos-kds') {
      await client.query(`DELETE FROM public.pos_kds_ticket_state WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pos_check_line WHERE tenant_id = $1::uuid`, [tenantUuid]);
      await client.query(`DELETE FROM public.pos_check_header WHERE tenant_id = $1::uuid`, [tenantUuid]);
    }
  });
}
