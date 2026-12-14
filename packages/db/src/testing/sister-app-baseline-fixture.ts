import { createHash } from 'node:crypto';
import type { DatabaseQueryClient } from '../read-replica.js';
import { toDeterministicUuid } from '../live-postgres-write-through-adapter.js';

export interface SisterAppBaselineFixtureUuids {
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

export function computeSisterAppBaselineFixtureUuids(tenantId: string): SisterAppBaselineFixtureUuids {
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

export async function seedSisterAppBaselineFixtureTx(
  client: DatabaseQueryClient,
  tenantId: string,
  businessDate = '2026-11-12',
): Promise<SisterAppBaselineFixtureUuids> {
  const u = computeSisterAppBaselineFixtureUuids(tenantId);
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
     ON CONFLICT DO NOTHING`,
    [u.vknUuid, u.tenantUuid, vknDigits],
  );

  const vknCheck = await client.query<{ vkn_id: string }>(
    `SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid AND entity_role = 'HOTEL_OPERATOR' LIMIT 1`,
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

  const existingResCheck = await client.query<{ reservation_id: string }>(
    `SELECT reservation_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  if (!existingResCheck.rows[0]?.reservation_id) {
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
  }
  const resCheck = await client.query<{ reservation_id: string }>(
    `SELECT reservation_id::text FROM public.reservation_master WHERE tenant_id = $1::uuid LIMIT 1`,
    [u.tenantUuid],
  );
  const resolvedResUuid = resCheck.rows[0]?.reservation_id ?? u.resUuid;

  await client.query(
    `INSERT INTO public.folio_window (
       folio_window_id, tenant_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status
     ) VALUES ($1::uuid, $2::uuid, 1, 'ACCOMMODATION', $3::uuid, $4::uuid, 'OPEN')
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
    `SELECT sku_id::text FROM public.wms_sku_master WHERE tenant_id = $1::uuid AND sku_code = 'SKU-BEEF-01' LIMIT 1`,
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

  // Test-only Tekduzen tender -> GL mappings (Wave-7 Sprint 10 W7-10.8)
  await client.query(
    `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
     VALUES
       ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
       ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
       ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
     ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
    [u.tenantUuid],
  );

  // Test-only Tekduzen revenue & POS outlet -> GL mappings (Wave-15 Sprint 02 O-P2-12)
  await client.query(
    `INSERT INTO public.folio_revenue_gl_account (
       tenant_id, mapping_scope, mapping_key, usali_schedule_code,
       logo_gl_account_code, tax_category_hint, apply_accommodation_tax, is_active
     ) VALUES
       ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
       ($1::uuid, 'TRX_CODE', 'ACCOMMODATION', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
       ($1::uuid, 'TRX_CODE', 'FNB_RESTAURANT', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
       ($1::uuid, 'TRX_CODE', 'FNB_POS_REV', 'SCH-02-FNB', '600.02.001', 'FNB', FALSE, TRUE),
       ($1::uuid, 'TRX_CODE', 'MINIBAR', 'FNB', '600.02.002', 'MINIBAR', FALSE, TRUE),
       ($1::uuid, 'TRX_CODE', 'SPA_THERMAL', 'SPA_WELLNESS', '600.03.001', 'SPA', FALSE, TRUE),
       ($1::uuid, 'TRX_CODE', '*', 'FNB', '600.02.001', 'FNB', FALSE, TRUE),
       ($1::uuid, 'POS_OUTLET', $2, 'SCH-02-FNB', '600.02.001', 'FNB', FALSE, TRUE),
       ($1::uuid, 'POS_OUTLET', '*', 'SCH-02-FNB', '600.02.001', 'FNB', FALSE, TRUE)
     ON CONFLICT (tenant_id, mapping_scope, mapping_key) DO NOTHING`,
    [u.tenantUuid, resolvedPcUuid],
  );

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
