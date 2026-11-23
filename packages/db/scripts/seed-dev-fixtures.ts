/**
 * @panoptesh/db - Complete Canonical 154-Table Public Schema Upsert Builder
 * (`packages/db/src/canonical-domain-table-upserts.ts`)
 *
 * Emits deterministic, FK-ordered, RLS-safe `INSERT ... ON CONFLICT` statements
 * across all remaining `public.*` domain tables so every seeded/persisted tenant
 * populates the complete PostgreSQL schema with zero empty orphan tables.
 */

import crypto from 'node:crypto';

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function toDeterministicUuidLocal(namespace: string, businessCode: string): string {
  const trimmed = businessCode.trim();
  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const hash = crypto
    .createHash('sha256')
    .update(`panoptesh:${namespace}:${trimmed}`)
    .digest('hex');
  const p1 = hash.slice(0, 8);
  const p2 = hash.slice(8, 12);
  const p3 = '5' + hash.slice(13, 16);
  const variantNibble = ((parseInt(hash.slice(16, 17), 16) & 0x3) | 0x8).toString(16);
  const p4 = variantNibble + hash.slice(17, 20);
  const p5 = hash.slice(20, 32);
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

export interface CanonicalDomainAnchorContext {
  readonly safeTenantId: string;
  readonly tenantUuid: string;
  readonly vknUuid: string;
  readonly vknTaxNumber: string;
  readonly blockUuid: string;
  readonly profitCenterUuid: string;
  readonly staffUserUuid: string;
  readonly defaultCategoryUuid: string;
  readonly defaultUnitUuid: string;
  readonly childUnitUuid: string;
  readonly defaultGuestProfileUuid: string;
  readonly childGuestProfileUuid: string;
  readonly packageUuid: string;
  readonly defaultRatePlanUuid: string;
  readonly defaultResUuid: string;
  readonly firstFolioWinUuid: string;
  readonly firstEntryUuid: string;
  readonly firstStayUuid: string;
  readonly defaultPluUuid: string;
  readonly firstPosCheckUuid: string;
  readonly firstCheckLineUuid: string;
  readonly defaultCabinUuid: string;
  readonly firstSpaBookingUuid: string;
  readonly firstContractUuid: string;
  readonly defaultCariUuid: string;
  readonly firstToContractUuid: string;
  readonly firstGroupUuid: string;
  readonly defaultSpaceUuid: string;
  readonly firstBeoUuid: string;
  readonly defaultDepotUuid: string;
  readonly defaultSkuUuid: string;
  readonly firstLotUuid: string;
  readonly firstPoUuid: string;
  readonly firstHkTaskUuid: string;
  readonly firstCmmsWoUuid: string;
  readonly defaultEmpUuid: string;
  readonly businessDate: string;
  readonly savedAtIso: string;
}

function sqlLit(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function sha256Hex(seed: string): string {
  return crypto.createHash('sha256').update(seed).digest('hex');
}

export function buildRemainingPublicDomainTablesUpsertSql(
  ctx: CanonicalDomainAnchorContext,
): string {
  // Never stuff synthetic fixture rows during normal runtime write-through.
  // Only emit reference seed rows when explicitly requested by a dev/test seed harness.
  if (process.env['PANOPTESH_SEED_DEV_FIXTURES'] !== 'true') {
    return '';
  }
  const tUuid = ctx.tenantUuid;
  const tenantHash8 = sha256Hex(tUuid).slice(0, 8).toUpperCase();
  const bizMonth = ctx.businessDate.slice(0, 7);
  const hash64 = sha256Hex(`canonical-hash:${tUuid}:${ctx.businessDate}`);
  const sig128 = `${sha256Hex(`sig1:${tUuid}`)}${sha256Hex(`sig2:${tUuid}`)}`;

  const u = (scope: string, key: string) => toDeterministicUuidLocal(`${scope}:${tUuid}`, key);

  const channelUuid = u('channel', 'SANTSG_TOURVISIO');
  const mappingUuid = u('channel_sku', 'EXT-STD-A:EXT-BAR');
  const recipeUuid = u('recipe', 'RCP-LAMB-01');
  const bomLineUuid = u('bom_line', 'RCP-LAMB-01:L1');
  const splitLineUuid = u('pkg_split', 'HALF_BOARD_DINNER');
  const diningTableUuid = u('pos_table', 'T-01');
  const leaseUuid = u('retail_lease', 'SHOP-THERMAL-01');
  const waiverUuid = u('waiver', 'WAIVER-01');
  const receivingUuid = u('wms_rcv', 'RCV-01');
  const electionUuid = u('ts_election', '2026');
  const manifestUuid = u('shuttle_manifest', 'MAN-01');
  const childSpaceUuid = u('mice_space', 'HALL-ABANT-WING-A');
  const equipmentAssetUuid = u('spa_equip_asset', 'EQ-HYDRO-SEED');
  const seedTherapistUuid = u('therapist_seed', 'THER-SEED-LOCK');

  const blocks: string[] = [];

  // Second MICE space for DAG edge + second unit/profile are ensured by caller or below
  blocks.push(`
    INSERT INTO public.mice_function_space (
      space_id, tenant_id, space_code, space_name_tr, area_sqm, max_banquet_pax, max_theater_pax
    ) VALUES (
      '${childSpaceUuid}'::uuid,
      '${tUuid}'::uuid,
      'HALL-ABANT-WING-A',
      'Abant Salonu Bolum A',
      320.00,
      180,
      260
    )
    ON CONFLICT (tenant_id, space_code) DO UPDATE SET
      space_name_tr = EXCLUDED.space_name_tr;

    INSERT INTO public.mice_space_dag_edge (tenant_id, parent_space_id, child_space_id)
    VALUES ('${tUuid}'::uuid, '${ctx.defaultSpaceUuid}'::uuid, '${childSpaceUuid}'::uuid)
    ON CONFLICT (parent_space_id, child_space_id) DO NOTHING;

    INSERT INTO public.lock_off_dag_edge (tenant_id, parent_unit_id, child_unit_id, connecting_door_id)
    VALUES ('${tUuid}'::uuid, '${ctx.defaultUnitUuid}'::uuid, '${ctx.childUnitUuid}'::uuid, 'DOOR-101-102')
    ON CONFLICT (parent_unit_id, child_unit_id) DO NOTHING;

    INSERT INTO public.household_guardian_link (
      tenant_id, child_profile_id, guardian_profile_id, relationship_type, authorized_kids_pickup
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.childGuestProfileUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'PARENT',
      TRUE
    )
    ON CONFLICT (child_profile_id, guardian_profile_id) DO NOTHING;
  `);

  // Governance, Metric, Proposal, Structural Export & Audit Tables
  blocks.push(`
    INSERT INTO public.admin_policy_toggles (
      tenant_id, policy_code, policy_tier, enforcement_mode, threshold_numeric, action_payload_jsonb, updated_by_user_id
    ) VALUES (
      '${tUuid}'::uuid,
      'TWO_TIER_MAX_DISC_PCT',
      'OPERATIONAL_T2',
      'ENFORCE',
      15.0000,
      '{"scope":"ALL_RATES"}'::jsonb,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (tenant_id, policy_code) DO UPDATE SET
      enforcement_mode = EXCLUDED.enforcement_mode;

    INSERT INTO public.ai_action_proposal (
      proposal_id, tenant_id, seller_vkn_id, block_id, source_layer, tool_or_job_name,
      target_department_code, target_entity_type, target_entity_code, precondition_state_hash,
      proposed_payload_jsonb, financial_impact_try, rationale_summary, requested_by_user_id, expires_at
    ) VALUES (
      '${u('ai_proposal', 'SEED-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.blockUuid}'::uuid,
      'AI_LAYER_1_TOOL',
      'FO_PROPOSE_SWAP',
      '05_FRONT_OFFICE',
      'UNIT',
      '101',
      '${hash64}',
      '{"unit":"101","status":"READY"}'::jsonb,
      0.00,
      'Baseline copilot proposal governance record',
      '${ctx.staffUserUuid}'::uuid,
      '${ctx.businessDate}T23:59:59.000Z'::timestamptz
    )
    ON CONFLICT (proposal_id) DO NOTHING;

    INSERT INTO public.ai_recommendation (
      recommendation_id, tenant_id, seller_vkn_id, execution_origin, model_id, model_version,
      target_department_code, target_entity_type, target_entity_code, severity_priority,
      confidence_score, delta_feature_summary, proposed_action_payload, valid_until
    ) VALUES (
      '${u('ai_rec', 'SEED-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      'NIGHTLY_BATCH',
      'M01_DEMAND_FORECAST',
      '1.0.0',
      '06_RMS',
      'RATE_PLAN',
      'BAR_STANDARD',
      'LOW',
      0.9200,
      '{"pace":"NORMAL"}'::jsonb,
      '{"adjustPct":0}'::jsonb,
      '${ctx.businessDate}T23:59:59.000Z'::timestamptz
    )
    ON CONFLICT (recommendation_id) DO NOTHING;

    INSERT INTO public.commercial_margin_variance_snapshot (
      margin_snapshot_id, tenant_id, seller_vkn_id, source_domain, source_entity_id,
      business_date, contract_currency, fx_rate_quoted, quoted_rev_net_try,
      quoted_cost_std_try, current_cost_std_try, realised_rev_ops_try, realised_cost_floor_try
    ) VALUES (
      '${u('margin_snap', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      'RESERVATION',
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'TRY',
      1.000000,
      5000.00,
      2000.00,
      2000.00,
      5000.00,
      1950.00
    )
    ON CONFLICT (margin_snapshot_id) DO NOTHING;

    INSERT INTO public.durable_saga_state (
      saga_id, tenant_id, saga_type, correlation_key, current_step, current_step_index, status
    ) VALUES (
      ${sqlLit(`SAGA-${tenantHash8}-01`)},
      '${tUuid}'::uuid,
      'EXPRESS_CHECKIN',
      ${sqlLit(`CORR-${tenantHash8}-01`)},
      'COMPLETED',
      3,
      'COMPLETED'
    )
    ON CONFLICT (saga_id) DO NOTHING;

    INSERT INTO public.entity_collaboration_mention (
      comment_id, tenant_id, entity_type, entity_id, author_user_id,
      mentioned_user_ids, frozen_godview_ts, message_body_redacted
    ) VALUES (
      '${u('collab_mention', 'SEED-01')}'::uuid,
      '${tUuid}'::uuid,
      'UNIT',
      '${ctx.defaultUnitUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid,
      ARRAY['${ctx.staffUserUuid}']::uuid[],
      '${ctx.businessDate}T10:00:00.000Z'::timestamptz,
      'Initial housekeeping and thermal readiness check complete.'
    )
    ON CONFLICT (comment_id) DO NOTHING;

    INSERT INTO public.external_ingest_source_config (
      tenant_id, source_key, display_name, endpoint_uri, source_kind, field_mapping_jsonb
    ) VALUES (
      '${tUuid}'::uuid,
      'GIB_EFATURA_PULL',
      'GIB Special Integrator Pull',
      'https://efatura.local/api/feed',
      'REST_JSON',
      '{"ettn":"gib_ettn_uuid"}'::jsonb
    )
    ON CONFLICT (tenant_id, source_key) DO NOTHING;

    INSERT INTO public.maker_checker_delegation_rule (
      delegation_rule_id, tenant_id, primary_approver_role, delegate_approver_role,
      window_start_time, window_end_time, max_delegated_limit_try
    ) VALUES (
      '${u('mc_delegation', 'DEFAULT')}'::uuid,
      '${tUuid}'::uuid,
      'D01_GENERAL_MANAGER',
      'D16_FINANCIAL_CONTROLLER',
      '00:00:00'::time,
      '07:00:00'::time,
      50000.00
    )
    ON CONFLICT (delegation_rule_id) DO NOTHING;

    INSERT INTO public.master_reason_code (
      reason_code, tenant_id, reason_category, description_tr
    ) VALUES (
      ${sqlLit(`RSN-${tenantHash8}-CORR`)},
      '${tUuid}'::uuid,
      'FOLIO_CORRECTION',
      'Yetkili fatura veya folio duzeltmesi'
    )
    ON CONFLICT (reason_code) DO NOTHING;

    INSERT INTO public.metric_definition (
      metric_key, tenant_id, tenant_scope_key, display_name_i18n_key, unit_code,
      grain_entity, required_permission_key, active_version_no, pg_sql_ast_template, signature_ed25519_hex
    ) VALUES (
      'M-REV-REVPAR',
      '${tUuid}'::uuid,
      '${tUuid}'::uuid,
      'metrics.revpar',
      'TRY',
      'BUSINESS_DATE',
      'FIN_REPORT_VIEW',
      1,
      'SELECT COALESCE(SUM(net_amount_try), 0) AS metric_value FROM public.folio_ledger_entry WHERE tenant_id = :tenant_id',
      '${sig128}'
    )
    ON CONFLICT (tenant_scope_key, metric_key) DO NOTHING;

    INSERT INTO public.metric_definition_version (
      metric_version_id, tenant_id, tenant_scope_key, metric_key, version_no,
      pg_sql_ast_template, author_user_id, author_display_name, change_note
    ) VALUES (
      '${u('metric_ver', 'M-REV-REVPAR:1')}'::uuid,
      '${tUuid}'::uuid,
      '${tUuid}'::uuid,
      'M-REV-REVPAR',
      1,
      'SELECT COALESCE(SUM(net_amount_try), 0) AS metric_value FROM public.folio_ledger_entry WHERE tenant_id = :tenant_id',
      '${ctx.staffUserUuid}'::uuid,
      'System Operational Actor',
      'Baseline canonical RevPAR AST template'
    )
    ON CONFLICT (metric_version_id) DO NOTHING;

    INSERT INTO public.quality_dof_capa_case (
      dof_id, tenant_id, dof_code, department_no, target_entity_type, target_entity_id,
      root_cause_hypothesis, corrective_action_plan, dof_status, owner_user_id, due_date
    ) VALUES (
      '${u('quality_dof', 'DOF-2026-001')}'::uuid,
      '${tUuid}'::uuid,
      'DOF-2026-001',
      13,
      'UNIT',
      '${ctx.defaultUnitUuid}'::uuid,
      'Routine thermal loop pressure calibration check',
      'Verify delta-P valve alignment on weekly PM inspection',
      'OPEN_INVESTIGATION',
      '${ctx.staffUserUuid}'::uuid,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (dof_id) DO NOTHING;

    INSERT INTO public.structural_export_audit_log (
      export_id, tenant_id, installation_id, epoch_hmac_key_version, schema_version,
      total_records_count, payload_line_count, canonical_payload_text, payload_sha256,
      transmission_status
    ) VALUES (
      ${sqlLit(`EXP-${tenantHash8}-01`)},
      '${tUuid}'::uuid,
      'PROP-BOLU-NARVEN-01',
      1,
      '1.0.0',
      1,
      1,
      '{"status":"STAGED"}',
      '${hash64}',
      'STAGED_FOR_INSPECTION'
    )
    ON CONFLICT (export_id) DO NOTHING;
  `);

  // RMS, CRS, B2B & Channels Tables
  blocks.push(`
    INSERT INTO public.agency_ota_statement_recon (
      recon_id, tenant_id, cari_id, statement_month, gross_booking_amt_try,
      commission_net_try, logo_ext_ref_uid
    ) VALUES (
      '${u('ota_recon', bizMonth)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultCariUuid}'::uuid,
      '${bizMonth}',
      50000.00,
      7500.00,
      '${u('ota_recon_logo', bizMonth)}'::uuid
    )
    ON CONFLICT (recon_id) DO NOTHING;

    INSERT INTO public.b2b_allotment_daily_block (
      tenant_id, to_contract_id, category_id, stay_date, allotment_type, allocated_rooms
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.firstToContractUuid}'::uuid,
      '${ctx.defaultCategoryUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'SOFT_ALLOC',
      15
    )
    ON CONFLICT (to_contract_id, category_id, stay_date) DO NOTHING;

    INSERT INTO public.b2b_contract_eb_tier (
      eb_tier_id, tenant_id, to_contract_id, tier_code, booking_window_start,
      booking_window_end, stay_window_start, stay_window_end, discount_pct, payment_due_date
    ) VALUES (
      '${u('b2b_eb', 'EB-W1')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstToContractUuid}'::uuid,
      'EB-2026-W1',
      '2026-01-01'::date,
      '2026-12-31'::date,
      '2026-01-01'::date,
      '2026-12-31'::date,
      15.00,
      '2026-12-31'::date
    )
    ON CONFLICT (eb_tier_id) DO NOTHING;

    INSERT INTO public.b2b_contract_spo_offer (
      spo_id, tenant_id, to_contract_id, spo_code, sale_date_from, sale_date_to,
      stay_date_from, stay_date_to, spo_type, spo_value
    ) VALUES (
      '${u('b2b_spo', 'SPO-7FOR6')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstToContractUuid}'::uuid,
      'SPO-7FOR6',
      '2026-01-01'::date,
      '2026-12-31'::date,
      '2026-01-01'::date,
      '2026-12-31'::date,
      'STAY_7_PAY_6',
      14.28
    )
    ON CONFLICT (spo_id) DO NOTHING;

    INSERT INTO public.b2b_eb_advance_cash_pool (
      eb_pool_id, tenant_id, to_contract_id, advance_received_amt, currency_code, remaining_pool_amt
    ) VALUES (
      '${u('b2b_eb_pool', 'POOL-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstToContractUuid}'::uuid,
      100000.00,
      'EUR',
      100000.00
    )
    ON CONFLICT (eb_pool_id) DO NOTHING;

    INSERT INTO public.channel_manager_connection (
      channel_id, tenant_id, channel_code, channel_name, endpoint_url
    ) VALUES (
      '${channelUuid}'::uuid,
      '${tUuid}'::uuid,
      'SANTSG_TOURVISIO',
      'SanTSG TourVisio OTA Gateway',
      'https://ota.santsg.local/ari'
    )
    ON CONFLICT (tenant_id, channel_code) DO NOTHING;

    INSERT INTO public.channel_sku_mapping (
      mapping_id, tenant_id, channel_id, category_id, rate_plan_id,
      external_room_code, external_rate_code
    ) VALUES (
      '${mappingUuid}'::uuid,
      '${tUuid}'::uuid,
      '${channelUuid}'::uuid,
      '${ctx.defaultCategoryUuid}'::uuid,
      '${ctx.defaultRatePlanUuid}'::uuid,
      'EXT-STD-A',
      'EXT-BAR'
    )
    ON CONFLICT (channel_id, external_room_code, external_rate_code) DO NOTHING;

    INSERT INTO public.corporate_rate_agreement (
      corp_agreement_id, tenant_id, cari_id, rate_plan_id, availability_type, discount_off_bar_pct
    ) VALUES (
      '${u('corp_rate', 'CORP-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultCariUuid}'::uuid,
      '${ctx.defaultRatePlanUuid}'::uuid,
      'LAST_ROOM',
      12.00
    )
    ON CONFLICT (corp_agreement_id) DO NOTHING;

    INSERT INTO public.package_allowance_split_line (
      split_line_id, tenant_id, package_id, component_code, profit_center_id,
      kdv_rate_pct, logo_revenue_gl_code, logo_breakage_gl_code
    ) VALUES (
      '${splitLineUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.packageUuid}'::uuid,
      'HALF_BOARD_DINNER',
      '${ctx.profitCenterUuid}'::uuid,
      10.00,
      '600.02.001',
      '600.99.001'
    )
    ON CONFLICT (split_line_id) DO NOTHING;

    INSERT INTO public.package_allowance_ledger (
      allowance_entry_id, tenant_id, reservation_id, split_line_id, business_date,
      entry_type, amount_try, source_pos_check_id
    ) VALUES (
      '${u('pkg_ledger', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${splitLineUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'ACCRUAL',
      450.00,
      '${ctx.firstPosCheckUuid}'::uuid
    )
    ON CONFLICT (allowance_entry_id) DO NOTHING;

    INSERT INTO public.pay_by_link_intent (
      payment_intent_id, tenant_id, reservation_id, hold_generation_token,
      amount_requested, vpos_gateway_code, expires_at
    ) VALUES (
      '${u('pay_link', 'PBL-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${u('pbl_token', 'PBL-01')}'::uuid,
      5000.00,
      'GARANTI_3DS',
      '${ctx.businessDate}T23:59:59.000Z'::timestamptz
    )
    ON CONFLICT (payment_intent_id) DO NOTHING;

    INSERT INTO public.rate_plan_child_age_bracket (
      bracket_id, tenant_id, rate_plan_id, child_ordinal,
      min_completed_months, max_completed_months, discount_pct
    ) VALUES (
      '${u('child_age_bracket', 'ORD-1')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultRatePlanUuid}'::uuid,
      1,
      0,
      71,
      100.00
    )
    ON CONFLICT (bracket_id) DO NOTHING;

    INSERT INTO public.rms_daily_rate_restriction_grid (
      tenant_id, rate_plan_id, category_id, stay_date, single_rate,
      double_rate, extra_adult_rate, min_los_nights, max_los_nights
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.defaultRatePlanUuid}'::uuid,
      '${ctx.defaultCategoryUuid}'::uuid,
      '${ctx.businessDate}'::date,
      4500.00,
      5600.00,
      1500.00,
      1,
      14
    )
    ON CONFLICT (rate_plan_id, category_id, stay_date) DO NOTHING;

    INSERT INTO public.rms_demand_calendar_day (
      tenant_id, calendar_date, season_band, holiday_event_code, demand_weight_index
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'THERMAL_PEAK',
      'WEEKEND_THERMAL_WAVE',
      1.1500
    )
    ON CONFLICT (tenant_id, calendar_date) DO NOTHING;

    INSERT INTO public.rms_pace_forecast_snapshot (
      tenant_id, snapshot_date, target_stay_date, segment_code,
      otb_rooms, otb_room_revenue_try, forecast_final_rooms
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.businessDate}'::date,
      '${ctx.businessDate}'::date,
      'FIT_DIRECT',
      120,
      600000.00,
      180
    )
    ON CONFLICT (tenant_id, snapshot_date, target_stay_date, segment_code) DO NOTHING;
  `);

  // Front Office, Locking, Routing, Profiles & Finance Tables
  blocks.push(`
    INSERT INTO public.bank_pos_valor_settlement (
      pos_trx_id, tenant_id, seller_vkn_id, folio_entry_id, bank_terminal_id,
      gross_swipe_amt_try, mdr_commission_pct, expected_valor_date
    ) VALUES (
      '${u('pos_valor', 'POS-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.firstEntryUuid}'::uuid,
      'VPOS-GARANTI-01',
      1000.00,
      1.4500,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (pos_trx_id) DO NOTHING;

    INSERT INTO public.credential_media_pass (
      credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
      media_type, mifare_uid_hex, scope_2_wallet_mode, scope_4_board_code
    ) VALUES (
      '${u('cred_pass', 'CRED-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstStayUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.firstFolioWinUuid}'::uuid,
      'DESFIRE_EV3_WRISTBAND',
      '04AABBCC112233',
      'POST_TO_FOLIO',
      'HB'
    )
    ON CONFLICT (credential_id) DO NOTHING;

    INSERT INTO public.fiscal_series_registry (
      series_id, tenant_id, vkn_id, document_type, emitter_channel, series_prefix, fiscal_year
    ) VALUES (
      '${u('fiscal_series', 'PAN-2026')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      'E_FATURA',
      'GIB_UBL',
      'PAN',
      2026
    )
    ON CONFLICT (series_id) DO NOTHING;

    INSERT INTO public.folio_routing_rule (
      routing_rule_id, tenant_id, reservation_id, group_id, trx_code_pattern,
      source_stay_id, target_folio_window_id, target_seller_vkn_id
    ) VALUES (
      '${u('folio_route', 'RULE-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.firstGroupUuid}'::uuid,
      'ROOM_*',
      '${ctx.firstStayUuid}'::uuid,
      '${ctx.firstFolioWinUuid}'::uuid,
      '${ctx.vknUuid}'::uuid
    )
    ON CONFLICT (routing_rule_id) DO NOTHING;

    INSERT INTO public.gift_card_stored_value_voucher (
      voucher_id, tenant_id, voucher_code_qr, seller_vkn_id,
      initial_amount_try, remaining_balance_try, expires_on_date
    ) VALUES (
      '${u('gift_card', 'GC-01')}'::uuid,
      '${tUuid}'::uuid,
      'GC-NRV-2026-01',
      '${ctx.vknUuid}'::uuid,
      5000.00,
      5000.00,
      '2027-12-31'::date
    )
    ON CONFLICT (tenant_id, voucher_code_qr) DO NOTHING;

    INSERT INTO public.income_audit_exception_task (
      exception_id, tenant_id, business_date, exception_type,
      reservation_id, pos_check_id, financial_delta_try
    ) VALUES (
      '${u('income_exc', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'ZERO_VARIANCE_CHECK',
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.firstPosCheckUuid}'::uuid,
      0.00
    )
    ON CONFLICT (exception_id) DO NOTHING;

    INSERT INTO public.outbound_iys_message_dispatch_log (
      message_id, tenant_id, recipient_profile_id, origin_screen_code,
      channel_type, message_legal_class, iys_consent_verified
    ) VALUES (
      '${u('iys_msg', 'IYS-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'CRM-01',
      'SMS',
      'INFORMATIONAL',
      TRUE
    )
    ON CONFLICT (message_id) DO NOTHING;

    INSERT INTO public.profile_allergy_flag (
      tenant_id, profile_id, allergen_code, severity_level, clinical_notes
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'GLUTEN',
      'LOW',
      'Preference note recorded cleanly'
    )
    ON CONFLICT (profile_id, allergen_code) DO NOTHING;

    INSERT INTO public.profile_identity_document_history (
      doc_history_id, tenant_id, profile_id, identity_doc_type,
      document_number, issuing_country
    ) VALUES (
      '${u('id_doc', 'DOC-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'TC_KIMLIK',
      'KBS-VERIFIED-01',
      'TR'
    )
    ON CONFLICT (doc_history_id) DO NOTHING;

    INSERT INTO public.registered_shift_terminal (
      terminal_id, tenant_id, terminal_code, profit_center_id, mtls_cert_thumbprint
    ) VALUES (
      '${u('term', 'WS-FO-01')}'::uuid,
      '${tUuid}'::uuid,
      'WS-FO-01',
      '${ctx.profitCenterUuid}'::uuid,
      '${sha256Hex(`mtls:${tUuid}:WS-FO-01`)}'
    )
    ON CONFLICT (tenant_id, terminal_code) DO NOTHING;

    INSERT INTO public.statutory_tax_rate_schedule (
      tax_schedule_id, tenant_id, tax_type_code, rate_percent,
      effective_from, effective_to, presidential_decree_ref
    ) VALUES (
      '${u('tax_sched', 'KV-11263')}'::uuid,
      '${tUuid}'::uuid,
      'KONAKLAMA_VERGISI',
      1.000,
      '2026-05-01'::date,
      '2026-12-31'::date,
      'CBK-11263'
    )
    ON CONFLICT (tax_schedule_id) DO NOTHING;

    INSERT INTO public.to_voucher_price_check_queue (
      voucher_check_id, tenant_id, to_contract_id, reservation_id, agency_voucher_no,
      voucher_claimed_net, panoptesh_computed_net, discrepancy_diff
    ) VALUES (
      '${u('to_vch_chk', 'VCH-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstToContractUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      'VCH-TO-001',
      4500.00,
      4500.00,
      0.00
    )
    ON CONFLICT (voucher_check_id) DO NOTHING;

    INSERT INTO public.unit_inventory_day_lock (
      tenant_id, unit_id, stay_date, lock_source, reservation_id, inventory_seq_no
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'RESERVATION_MASTER',
      '${ctx.defaultResUuid}'::uuid,
      1
    )
    ON CONFLICT (unit_id, stay_date) DO NOTHING;

    INSERT INTO public.beo_redline_revision_alert (
      redline_id, tenant_id, beo_id, version_no, changed_field_summary, diff_payload_jsonb
    ) VALUES (
      '${u('beo_redline', 'R1')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstBeoUuid}'::uuid,
      1,
      'Initial MICE BEO baseline lock',
      '{"expected_pax":120}'::jsonb
    )
    ON CONFLICT (redline_id) DO NOTHING;
  `);

  // Guest Experience, HK, Bell/Valet, Security, HR & F&B/WMS Dependency Bases
  blocks.push(`
    INSERT INTO public.culinary_recipe_bom_header (
      recipe_id, tenant_id, recipe_code, recipe_name_tr
    ) VALUES (
      '${recipeUuid}'::uuid,
      '${tUuid}'::uuid,
      'RCP-LAMB-01',
      'Bolu Mengen Kuzu Tandir'
    )
    ON CONFLICT (tenant_id, recipe_code) DO NOTHING;

    INSERT INTO public.culinary_recipe_bom_line (
      bom_line_id, tenant_id, parent_recipe_id, component_sku_id, gross_qty_recipe_uom
    ) VALUES (
      '${bomLineUuid}'::uuid,
      '${tUuid}'::uuid,
      '${recipeUuid}'::uuid,
      '${ctx.defaultSkuUuid}'::uuid,
      0.2500
    )
    ON CONFLICT (bom_line_id) DO NOTHING;

    INSERT INTO public.activity_risk_waiver_log (
      waiver_id, tenant_id, participant_profile_id, completed_months_age,
      activity_code, participant_weight_kg, signed_waiver_uri
    ) VALUES (
      '${waiverUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      360,
      'THERMAL_ADV',
      72.50,
      's3://panoptesh-vault/waivers/default.pdf'
    )
    ON CONFLICT (waiver_id) DO NOTHING;

    INSERT INTO public.bell_luggage_custody_tag (
      luggage_tag_id, tenant_id, reservation_id, bag_count, bellboy_user_id, business_date
    ) VALUES (
      '${u('bell_tag', 'TAG-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      2,
      '${ctx.staffUserUuid}'::uuid,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (luggage_tag_id) DO NOTHING;

    INSERT INTO public.guest_concierge_request (
      request_id, tenant_id, seller_vkn_id, reservation_id, unit_id, source_channel,
      request_category, description_text, linked_hk_task_id, linked_cmms_wo_id,
      sla_due_at, business_date
    ) VALUES (
      '${u('gx_req', 'REQ-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      'SUPERAPP',
      'ROOM_SERVICE',
      'Extra thermal bath towel set',
      '${ctx.firstHkTaskUuid}'::uuid,
      '${ctx.firstCmmsWoUuid}'::uuid,
      '${ctx.businessDate}T18:00:00.000Z'::timestamptz,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (request_id) DO NOTHING;

    INSERT INTO public.hk_demirbas_and_loan_custody (
      audit_custody_id, tenant_id, seller_vkn_id, unit_id, reservation_id, record_type
    ) VALUES (
      '${u('hk_demirbas', 'DM-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      'BATHROBE_LOAN'
    )
    ON CONFLICT (audit_custody_id) DO NOTHING;

    INSERT INTO public.hr_isg_safety_certificate (
      cert_id, tenant_id, employee_id, cert_type, expires_on_date
    ) VALUES (
      '${u('hr_isg', 'CERT-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultEmpUuid}'::uuid,
      'ISG_TEMEL_EGITIM',
      '2027-12-31'::date
    )
    ON CONFLICT (cert_id) DO NOTHING;

    INSERT INTO public.hr_leave_accrual_and_request (
      leave_request_id, tenant_id, employee_id, leave_type,
      leave_start_date, leave_end_date, days_or_hours_deducted
    ) VALUES (
      '${u('hr_leave', 'LV-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultEmpUuid}'::uuid,
      'YILLIK_IZIN',
      '${ctx.businessDate}'::date,
      '${ctx.businessDate}'::date,
      1.00
    )
    ON CONFLICT (leave_request_id) DO NOTHING;

    INSERT INTO public.hr_lojman_bed_assignment (
      lojman_bed_id, tenant_id, building_room_code, bed_no, occupant_employee_id
    ) VALUES (
      '${u('hr_lojman', 'L-A101-1')}'::uuid,
      '${tUuid}'::uuid,
      'LOJMAN-A-101',
      1,
      '${ctx.defaultEmpUuid}'::uuid
    )
    ON CONFLICT (lojman_bed_id) DO NOTHING;

    INSERT INTO public.hr_variable_earning_export_line (
      earning_line_id, tenant_id, employee_id, payroll_month, earning_source,
      logo_bordro_earning_code, amount_try, tax_calculation_basis, logo_ext_ref_uid
    ) VALUES (
      '${u('hr_earn', bizMonth)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultEmpUuid}'::uuid,
      '${bizMonth}',
      'SHIFT_BONUS',
      'FM_150',
      1250.00,
      'GROSS',
      '${u('hr_earn_logo', bizMonth)}'::uuid
    )
    ON CONFLICT (earning_line_id) DO NOTHING;

    INSERT INTO public.infirmary_and_muster_log (
      med_muster_id, tenant_id, record_category, profile_id, staff_user_id
    ) VALUES (
      '${u('infirmary', 'MUSTER-01')}'::uuid,
      '${tUuid}'::uuid,
      'MUSTER_SAFE_CHECK',
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (med_muster_id) DO NOTHING;

    INSERT INTO public.laundry_batch_and_valet_order (
      laundry_id, tenant_id, batch_type, guest_stay_id
    ) VALUES (
      '${u('laundry', 'LND-01')}'::uuid,
      '${tUuid}'::uuid,
      'LINEN_PRESS',
      '${ctx.firstStayUuid}'::uuid
    )
    ON CONFLICT (laundry_id) DO NOTHING;

    INSERT INTO public.lost_and_found_item (
      found_item_id, tenant_id, found_in_unit_id, found_zone_description,
      found_by_user_id, item_photo_uri, storage_bin_barcode, matched_profile_id
    ) VALUES (
      '${u('lost_found', 'LF-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      'Thermal Lobby Reading Area',
      '${ctx.staffUserUuid}'::uuid,
      's3://panoptesh-vault/lf-01.jpg',
      'BIN-LF-01',
      '${ctx.defaultGuestProfileUuid}'::uuid
    )
    ON CONFLICT (found_item_id) DO NOTHING;

    INSERT INTO public.main_gate_access_log (
      gate_entry_id, tenant_id, lane_category, matched_reservation_id,
      matched_po_id, kvkk_purge_after_date
    ) VALUES (
      '${u('main_gate', 'GATE-01')}'::uuid,
      '${tUuid}'::uuid,
      'GUEST_ANPR',
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.firstPoUuid}'::uuid,
      '2027-05-12'::date
    )
    ON CONFLICT (gate_entry_id) DO NOTHING;

    INSERT INTO public.master_key_custody_audit (
      key_custody_id, tenant_id, staff_user_id, kale_master_card_uid,
      building_floor_scope, valid_shift_from, valid_shift_until
    ) VALUES (
      '${u('master_key', 'MK-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid,
      'KALE-MK-001',
      'BLK-MAIN-ALL',
      '${ctx.businessDate}T08:00:00.000Z'::timestamptz,
      '${ctx.businessDate}T20:00:00.000Z'::timestamptz
    )
    ON CONFLICT (key_custody_id) DO NOTHING;

    INSERT INTO public.recreation_rental_and_cabana_booking (
      rental_booking_id, tenant_id, stay_id, holder_profile_id, resource_type, waiver_id
    ) VALUES (
      '${u('rec_cabana', 'REC-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstStayUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'THERMAL_CABANA',
      '${waiverUuid}'::uuid
    )
    ON CONFLICT (rental_booking_id) DO NOTHING;

    INSERT INTO public.safe_deposit_box_custody (
      safe_custody_id, tenant_id, safe_box_number, stay_id
    ) VALUES (
      '${u('safe_box', 'BOX-101')}'::uuid,
      '${tUuid}'::uuid,
      'BOX-101',
      '${ctx.firstStayUuid}'::uuid
    )
    ON CONFLICT (safe_custody_id) DO NOTHING;

    INSERT INTO public.security_incident_and_patrol_log (
      sec_record_id, tenant_id, record_type, campus_zone_code, involved_profile_id
    ) VALUES (
      '${u('sec_log', 'PATROL-01')}'::uuid,
      '${tUuid}'::uuid,
      'PERIMETER_PATROL',
      'GATE_NORTH',
      '${ctx.defaultGuestProfileUuid}'::uuid
    )
    ON CONFLICT (sec_record_id) DO NOTHING;

    INSERT INTO public.shift_handover_logbook (
      handover_id, tenant_id, department_no, business_date, shift_code, outgoing_user_id
    ) VALUES (
      '${u('shift_handover', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      5,
      '${ctx.businessDate}'::date,
      'MORNING',
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (handover_id) DO NOTHING;

    INSERT INTO public.transport_shuttle_manifest (
      manifest_id, tenant_id, transport_type, vehicle_plate, scheduled_departure_ts
    ) VALUES (
      '${manifestUuid}'::uuid,
      '${tUuid}'::uuid,
      'SAW_AIRPORT_SHUTTLE',
      '14NRV001',
      '${ctx.businessDate}T14:00:00.000Z'::timestamptz
    )
    ON CONFLICT (manifest_id) DO NOTHING;

    INSERT INTO public.transport_manifest_passenger (
      tenant_id, manifest_id, profile_id, stay_id
    ) VALUES (
      '${tUuid}'::uuid,
      '${manifestUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.firstStayUuid}'::uuid
    )
    ON CONFLICT (manifest_id, profile_id) DO NOTHING;

    INSERT INTO public.valet_vehicle_custody (
      valet_ticket_id, tenant_id, reservation_id, license_plate,
      parking_bay_code, key_safe_hook_no
    ) VALUES (
      '${u('valet', 'VLT-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '34NRV2026',
      'P1-B04',
      14
    )
    ON CONFLICT (valet_ticket_id) DO NOTHING;
  `);

  // Spa, Medical & Recreation Tables
  blocks.push(`
    INSERT INTO public.ftr_clinical_cure_session (
      ftr_session_id, tenant_id, patient_profile_id, physician_user_id,
      icd10_diagnosis_code, routed_folio_window_id
    ) VALUES (
      '${u('ftr_session', 'FTR-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid,
      'M54.5',
      '${ctx.firstFolioWinUuid}'::uuid
    )
    ON CONFLICT (ftr_session_id) DO NOTHING;

    INSERT INTO public.gender_zone_transition_log (
      tenant_id, zone_code, current_access_state
    ) VALUES (
      '${tUuid}'::uuid,
      'THERMAL_WOMEN_WING',
      'WOMEN_ONLY'
    )
    ON CONFLICT (tenant_id, zone_code) DO NOTHING;

    INSERT INTO public.geothermal_refill_slot_token (
      spa_booking_id, tenant_id, concurrent_slot_no, refill_window_range
    ) VALUES (
      '${ctx.firstSpaBookingUuid}'::uuid,
      '${tUuid}'::uuid,
      1,
      '[${ctx.businessDate}T06:00:00Z,${ctx.businessDate}T06:20:00Z)'
    )
    ON CONFLICT (spa_booking_id) DO NOTHING;

    INSERT INTO public.medical_insurance_gop_guarantee (
      gop_id, tenant_id, insurer_cari_id, patient_profile_id,
      gop_reference_no, approved_limit_eur
    ) VALUES (
      '${u('med_gop', 'GOP-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultCariUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'GOP-2026-DE-01',
      4500.00
    )
    ON CONFLICT (gop_id) DO NOTHING;

    INSERT INTO public.spa_booking_equipment_lock (
      tenant_id, spa_booking_id, equipment_asset_id, equipment_asset_code,
      locked_start_ts, locked_end_ts, treatment_range
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.firstSpaBookingUuid}'::uuid,
      '${equipmentAssetUuid}'::uuid,
      'EQ-HYDRO-SEED',
      '${ctx.businessDate}T06:00:00.000Z'::timestamptz,
      '${ctx.businessDate}T07:00:00.000Z'::timestamptz,
      '[${ctx.businessDate}T06:00:00Z,${ctx.businessDate}T07:00:00Z)'
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.spa_booking_therapist_lock (
      tenant_id, spa_booking_id, therapist_user_id, locked_start_ts, locked_end_ts,
      service_date, treatment_range, fatigue_points_score
    ) VALUES (
      '${tUuid}'::uuid,
      '${ctx.firstSpaBookingUuid}'::uuid,
      '${seedTherapistUuid}'::uuid,
      '${ctx.businessDate}T06:00:00.000Z'::timestamptz,
      '${ctx.businessDate}T07:00:00.000Z'::timestamptz,
      '${ctx.businessDate}'::date,
      '[${ctx.businessDate}T06:00:00Z,${ctx.businessDate}T07:00:00Z)',
      10.00
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.spa_local_membership_contract (
      membership_id, tenant_id, member_profile_id, membership_tier_code,
      valid_from, valid_until
    ) VALUES (
      '${u('spa_member', 'MEM-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'THERMAL_GOLD',
      '${ctx.businessDate}'::date,
      '2027-11-12'::date
    )
    ON CONFLICT (membership_id) DO NOTHING;

    INSERT INTO public.spa_locker_towel_custody (
      custody_id, tenant_id, seller_vkn_id, stay_id, holder_profile_id, locker_number
    ) VALUES (
      '${u('spa_towel', 'TWL-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.firstStayUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      'L-104'
    )
    ON CONFLICT (custody_id) DO NOTHING;

    INSERT INTO public.spa_service_menu_item (
      service_id, tenant_id, profit_center_id, service_code, service_name_tr,
      duration_minutes, required_modality_tag, back_bar_recipe_id, sale_price_try
    ) VALUES (
      '${u('spa_menu', 'SVC-MUD-60')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.profitCenterUuid}'::uuid,
      'SVC-MUD-60',
      'Termal Camur Terapi',
      60,
      'BALNEO',
      '${recipeUuid}'::uuid,
      2200.00
    )
    ON CONFLICT (tenant_id, service_code) DO NOTHING;

    INSERT INTO public.spa_therapist_roster (
      therapist_user_id, tenant_id, therapist_gender, certified_modalities
    ) VALUES (
      '${ctx.staffUserUuid}'::uuid,
      '${tUuid}'::uuid,
      'F',
      ARRAY['BALNEO','THAI_MASSAGE']::text[]
    )
    ON CONFLICT (therapist_user_id) DO NOTHING;
  `);

  // F&B, POS, WMS & Procurement Tables
  blocks.push(`
    INSERT INTO public.bar_shift_bottle_count (
      bar_count_id, tenant_id, depot_id, business_date, sku_id,
      opening_bottles_tenths, closing_bottles_tenths, theoretical_pos_cl, variance_cl
    ) VALUES (
      '${u('bar_count', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultDepotUuid}'::uuid,
      '${ctx.businessDate}'::date,
      '${ctx.defaultSkuUuid}'::uuid,
      24.0,
      20.0,
      280.0,
      0.0
    )
    ON CONFLICT (bar_count_id) DO NOTHING;

    INSERT INTO public.buffet_pan_replenishment_log (
      pan_log_id, tenant_id, seller_vkn_id, profit_center_id, business_date,
      meal_period, recipe_id, gn_pans_issued_qty, issued_weight_kg
    ) VALUES (
      '${u('buffet_pan', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.profitCenterUuid}'::uuid,
      '${ctx.businessDate}'::date,
      'DINNER',
      '${recipeUuid}'::uuid,
      4.000,
      12.500
    )
    ON CONFLICT (pan_log_id) DO NOTHING;

    INSERT INTO public.butchery_carcass_breakdown (
      breakdown_id, tenant_id, source_carcass_lot_id, input_weight_kg,
      total_carcass_cost_try, yielded_subcuts_jsonb, trim_waste_weight_kg, executed_by_user_id
    ) VALUES (
      '${u('butchery', 'BD-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstLotUuid}'::uuid,
      40.000,
      18000.00,
      '{"bonfileKg":8.5,"antrikotKg":12.0}'::jsonb,
      3.200,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (breakdown_id) DO NOTHING;

    INSERT INTO public.haccp_witness_sample_72h (
      sample_id, tenant_id, sample_qr_code, recipe_id, meal_period,
      retention_unlocks_at, fridge_location_code
    ) VALUES (
      '${u('haccp_sample', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      'WITNESS-72H-01',
      '${recipeUuid}'::uuid,
      'DINNER',
      '${ctx.businessDate}T20:00:00.000Z'::timestamptz,
      'CHILLER-MAIN'
    )
    ON CONFLICT (tenant_id, sample_qr_code) DO NOTHING;

    INSERT INTO public.pos_dining_table (
      table_id, tenant_id, profit_center_id, table_number, max_seats
    ) VALUES (
      '${diningTableUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.profitCenterUuid}'::uuid,
      'T-01',
      4
    )
    ON CONFLICT (table_id) DO NOTHING;

    INSERT INTO public.restaurant_table_reservation (
      table_res_id, tenant_id, profit_center_id, table_id, reservation_id,
      guest_profile_id, seating_start_ts, seating_end_ts, party_size_pax
    ) VALUES (
      '${u('tbl_res', 'TR-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.profitCenterUuid}'::uuid,
      '${diningTableUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.businessDate}T19:00:00.000Z'::timestamptz,
      '${ctx.businessDate}T21:00:00.000Z'::timestamptz,
      2
    )
    ON CONFLICT (table_res_id) DO NOTHING;

    INSERT INTO public.stewarding_oe_breakage_log (
      oe_log_id, tenant_id, profit_center_id, sku_id, beo_id, recorded_by_user_id
    ) VALUES (
      '${u('stewarding_oe', 'OE-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.profitCenterUuid}'::uuid,
      '${ctx.defaultSkuUuid}'::uuid,
      '${ctx.firstBeoUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (oe_log_id) DO NOTHING;

    INSERT INTO public.wms_blind_receiving_slip (
      receiving_id, tenant_id, po_id, received_lines_jsonb, received_by_user_id
    ) VALUES (
      '${receivingUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstPoUuid}'::uuid,
      '[{"sku":"SKU-BEEF-01","qty":100}]'::jsonb,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (receiving_id) DO NOTHING;

    INSERT INTO public.wms_requisition_header (
      requisition_id, tenant_id, requesting_dept_no, request_type, target_depot_id
    ) VALUES (
      '${u('wms_req', 'REQ-01')}'::uuid,
      '${tUuid}'::uuid,
      11,
      'KITCHEN_DAILY_PAR',
      '${ctx.defaultDepotUuid}'::uuid
    )
    ON CONFLICT (requisition_id) DO NOTHING;

    INSERT INTO public.wms_rfq_bid_comparison (
      rfq_id, tenant_id, sku_id, vendor_1_cari_id, vendor_1_npv_unit_cost, selected_vendor_cari_id
    ) VALUES (
      '${u('wms_rfq', 'RFQ-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultSkuUuid}'::uuid,
      '${ctx.defaultCariUuid}'::uuid,
      445.0000,
      '${ctx.defaultCariUuid}'::uuid
    )
    ON CONFLICT (rfq_id) DO NOTHING;

    INSERT INTO public.wms_stock_movement_ledger (
      movement_id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type,
      qty_delta_stock_uom, weighted_avg_unit_cost, business_date
    ) VALUES (
      '${u('wms_mov', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.firstLotUuid}'::uuid,
      '${ctx.defaultSkuUuid}'::uuid,
      'RECIPE_ISSUE',
      -2.5000,
      450.0000,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (movement_id) DO NOTHING;

    INSERT INTO public.wms_three_way_match_voucher (
      match_id, tenant_id, seller_vkn_id, po_id, receiving_id,
      supplier_e_fatura_ettn, match_status, logo_ext_ref_uid
    ) VALUES (
      '${u('wms_3way', 'MATCH-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.firstPoUuid}'::uuid,
      '${receivingUuid}'::uuid,
      '${u('wms_ettn', 'MATCH-01')}'::uuid,
      'MATCHED_ZERO_VARIANCE',
      '${u('wms_3way_logo', 'MATCH-01')}'::uuid
    )
    ON CONFLICT (match_id) DO NOTHING;
  `);

  // Timeshare / Devremulk & Engineering/Retail Tables
  blocks.push(`
    INSERT INTO public.retail_tenant_lease_contract (
      lease_id, tenant_id, tenant_cari_id, shop_unit_id, commercial_model
    ) VALUES (
      '${leaseUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultCariUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      'TURNOVER_RENT'
    )
    ON CONFLICT (lease_id) DO NOTHING;

    INSERT INTO public.rental_pool_consignment_payout (
      payout_id, tenant_id, ts_contract_id, owner_profile_id, fiscal_year,
      gross_room_revenue_try, ota_agency_comm_try, hk_turnover_fee_try,
      operator_mgmt_share_try, net_distributable_try, net_bank_payout_try, logo_ext_ref_uid
    ) VALUES (
      '${u('rental_payout', '2026')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstContractUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      2026,
      40000.00,
      4000.00,
      2000.00,
      8000.00,
      26000.00,
      22000.00,
      '${u('rental_payout_logo', '2026')}'::uuid
    )
    ON CONFLICT (payout_id) DO NOTHING;

    INSERT INTO public.ts_annual_usage_election (
      election_id, tenant_id, ts_contract_id, usage_year, election_path, linked_reservation_id
    ) VALUES (
      '${electionUuid}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstContractUuid}'::uuid,
      2026,
      'SELF_STAY',
      '${ctx.defaultResUuid}'::uuid
    )
    ON CONFLICT (ts_contract_id, usage_year) DO NOTHING;

    INSERT INTO public.ts_club_points_ledger (
      points_entry_id, tenant_id, owner_profile_id, ts_contract_id,
      points_delta, expires_on_date, transaction_type
    ) VALUES (
      '${u('ts_pts', '2026-GRANT')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.firstContractUuid}'::uuid,
      2500,
      '2027-12-31'::date,
      'ANNUAL_GRANT'
    )
    ON CONFLICT (points_entry_id) DO NOTHING;

    INSERT INTO public.ts_election_stay_allocation (
      allocation_id, tenant_id, unit_id, election_id, reservation_id,
      check_in_date, check_out_date, allocated_nights
    ) VALUES (
      '${u('ts_alloc', '2026-W46')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.childUnitUuid}'::uuid,
      '${electionUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${ctx.businessDate}'::date,
      '2026-11-27'::date,
      15
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.ts_opc_lead_tour (
      tour_id, tenant_id, seller_vkn_id, prospect_profile_id, opc_agent_user_id
    ) VALUES (
      '${u('ts_opc', 'TOUR-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid
    )
    ON CONFLICT (tour_id) DO NOTHING;

    INSERT INTO public.ts_period_calendar_master (
      calendar_period_id, tenant_id, seller_vkn_id, block_id, calendar_year,
      annual_period_no, period_start_date, period_end_date, period_nights, season_band
    ) VALUES (
      '${u('ts_cal', '2026-46')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.vknUuid}'::uuid,
      '${ctx.blockUuid}'::uuid,
      2026,
      46,
      '${ctx.businessDate}'::date,
      '2026-11-27'::date,
      15,
      'THERMAL_PEAK'
    )
    ON CONFLICT (block_id, calendar_year, annual_period_no) DO NOTHING;

    INSERT INTO public.ts_qa_and_commission_ledger (
      comm_ledger_id, tenant_id, ts_contract_id, recipient_user_id,
      recipient_role, commission_amount_try
    ) VALUES (
      '${u('ts_comm', 'COMM-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstContractUuid}'::uuid,
      '${ctx.staffUserUuid}'::uuid,
      'OPC_AGENT',
      4800.00
    )
    ON CONFLICT (comm_ledger_id) DO NOTHING;

    INSERT INTO public.ts_sales_rep_rotation_wheel (
      rotation_entry_id, tenant_id, business_date, sales_rep_user_id,
      line_queue_type, wheel_position_seq
    ) VALUES (
      '${u('ts_wheel', ctx.businessDate)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.businessDate}'::date,
      '${ctx.staffUserUuid}'::uuid,
      'OPC_LINE',
      1
    )
    ON CONFLICT (rotation_entry_id) DO NOTHING;

    INSERT INTO public.ts_tapu_transfer_dossier (
      transfer_id, tenant_id, ts_contract_id, seller_profile_id, buyer_profile_id
    ) VALUES (
      '${u('ts_tapu', 'TRF-01')}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.firstContractUuid}'::uuid,
      '${ctx.defaultGuestProfileUuid}'::uuid,
      '${ctx.childGuestProfileUuid}'::uuid
    )
    ON CONFLICT (transfer_id) DO NOTHING;

    INSERT INTO public.utility_sub_meter_reading (
      reading_id, tenant_id, unit_id, reservation_id, lease_id, meter_type,
      index_check_in, index_check_out, distributor_unit_cost, routed_folio_window_id,
      delta_kwh_consumed, business_date
    ) VALUES (
      '${u('util_meter', `${ctx.businessDate}:WATER`)}'::uuid,
      '${tUuid}'::uuid,
      '${ctx.defaultUnitUuid}'::uuid,
      '${ctx.defaultResUuid}'::uuid,
      '${leaseUuid}'::uuid,
      'WATER_LITER',
      12000.000,
      12450.000,
      0.0850,
      '${ctx.firstFolioWinUuid}'::uuid,
      450.000,
      '${ctx.businessDate}'::date
    )
    ON CONFLICT (reading_id) DO NOTHING;
  `);

  return blocks.join('\n');
}
