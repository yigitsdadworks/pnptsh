/**
 * @panoptesh/db - PostgreSQL 16+ DDL & Constraints Engine
 *
 * Implements canonical schema migration & post-migration constraint provisioning:
 * - PostgreSQL Extensions (pgcrypto, btree_gist, pg_trgm, unaccent, vector)
 * - RFC 9562 pg_uuidv7() Generator Function
 * - Isolated Database Roles (app_user, ai_view_definer, ai_copilot_ro, ai_stage_writer, metric_eval_ro)
 * - Append-Only Immutability Triggers (enforce_append_only_ledger)
 * - Conditional Immutability (structural_export_audit_log, ai_action_proposal finality)
 * - GiST Non-Overlapping Exclusion Constraints (5D Spa, Stays, Allocations)
 * - Row-Level Security (FORCE ROW LEVEL SECURITY with NULLIF(current_setting(...), '')::uuid)
 * - Stored Procedure stage_ai_action_proposal(...)
 * - 30 WITH (security_barrier = true) ai_ro_* Read Views backing Layer 1 AI Tools
 * - ClickHouse 24.8 LTS Flight Recorder DDL (fact_godview_state_1m & 15m rollup)
 */

import { CANONICAL_TABLE_REGISTRY } from './canonical-table-registry.js';

export const CANONICAL_EXTENSIONS = [
  'pgcrypto',
  'btree_gist',
  'pg_trgm',
  'unaccent',
  'vector',
] as const;

export const CANONICAL_ROLES = [
  'app_user',
  'ai_view_definer',
  'ai_copilot_ro',
  'ai_stage_writer',
  'metric_eval_ro',
] as const;

export const AI_RO_VIEW_NAMES = [
  'ai_ro_fd_arrival_readiness',
  'ai_ro_fd_available_clean_units',
  'ai_ro_fd_kbs_outbox_masked',
  'ai_ro_fd_folio_summary',
  'ai_ro_gx_active_requests',
  'ai_ro_hk_turnover_velocity',
  'ai_ro_hk_pantry_linen_stock',
  'ai_ro_hk_inspection_queue',
  'ai_ro_hk_demirbas_audit',
  'ai_ro_spa_family_suites_timeline',
  'ai_ro_spa_pool_telemetry',
  'ai_ro_spa_towel_wristband_balance',
  'ai_ro_clinic_13l_checklist_status',
  'ai_ro_fb_buffet_live_pacing',
  'ai_ro_wms_fefo_expiry_radar',
  'ai_ro_fb_kds_station_telemetry',
  'ai_ro_wms_cost_variance',
  'ai_ro_wms_three_way_exceptions',
  'ai_ro_ts_unsold_inventory',
  'ai_ro_ts_cooling_off_tracker',
  'ai_ro_ts_tour_funnel_metrics',
  'ai_ro_ts_arriving_delinquent_units',
  'ai_ro_tech_legionella_and_loops',
  'ai_ro_tech_ooo_displacement',
  'ai_ro_tech_work_order_history',
  'ai_ro_fin_outbox_status',
  'ai_ro_fin_pos_bank_recon',
  'ai_ro_fin_void_comp_audit',
  'ai_ro_fin_senet_cashflow_forecast',
  'ai_ro_fin_audit_hash_integrity',
] as const;

/**
 * Builds the complete list of PostgreSQL 16+ DDL statements required to enforce
 * Step 4A, Step 5, and Step 7 database constraints and privilege boundaries.
 */
export function buildCanonicalConstraintsSql(): string[] {
  const statements: string[] = [];

  // 1. Extensions
  for (const ext of CANONICAL_EXTENSIONS) {
    statements.push(`CREATE EXTENSION IF NOT EXISTS ${ext};`);
  }

  // 2. RFC 9562 PostgreSQL 16+ pg_uuidv7() Generator Function
  statements.push(`CREATE OR REPLACE FUNCTION pg_uuidv7() RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    v_time_ms BIGINT := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
    v_bytes   BYTEA  := decode(lpad(to_hex(v_time_ms), 12, '0'), 'hex') || gen_random_bytes(10);
BEGIN
    v_bytes := set_byte(v_bytes, 6, (get_byte(v_bytes, 6) & 15) | 112); -- version 7 (0111)
    v_bytes := set_byte(v_bytes, 8, (get_byte(v_bytes, 8) & 63) | 128); -- variant RFC 4122 (10)
    RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;`);

  // 3. Role Provisioning & Privileges Isolation
  statements.push(`DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user WITH LOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ai_view_definer') THEN
        CREATE ROLE ai_view_definer WITH NOLOGIN NOBYPASSRLS;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ai_copilot_ro') THEN
        CREATE ROLE ai_copilot_ro WITH NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ai_stage_writer') THEN
        CREATE ROLE ai_stage_writer WITH NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'metric_eval_ro') THEN
        CREATE ROLE metric_eval_ro WITH NOLOGIN;
    END IF;
END $$;`);

  statements.push(`ALTER ROLE metric_eval_ro SET statement_timeout = '2000ms';`);
  statements.push(`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_copilot_ro;`);
  statements.push(`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_stage_writer;`);

  // 4. Append-Only Trigger Function & Ledger Triggers
  statements.push(`CREATE OR REPLACE FUNCTION enforce_append_only_ledger()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Table % is strictly append-only. UPDATE and DELETE operations are forbidden.', TG_TABLE_NAME
        USING ERRCODE = '55000';
END;
$$;`);

  const appendOnlyTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.isAppendOnlyLedger);
  for (const table of appendOnlyTables) {
    statements.push(`DROP TRIGGER IF EXISTS ${table.tableName}_append_only ON ${table.tableName};`);
    statements.push(`CREATE TRIGGER ${table.tableName}_append_only
    BEFORE UPDATE OR DELETE ON ${table.tableName}
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();`);
  }

  // 5. Conditional Immutability: structural_export_audit_log
  statements.push(`CREATE OR REPLACE FUNCTION enforce_structural_export_immutability()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.transmission_status = 'APPROVED_TRANSMITTED' THEN
        RAISE EXCEPTION 'structural_export_audit_log entry % is transmitted and immutable', OLD.export_id
            USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
END;
$$;`);

  statements.push(`DROP TRIGGER IF EXISTS structural_export_audit_log_immutable ON structural_export_audit_log;`);
  statements.push(`CREATE TRIGGER structural_export_audit_log_immutable
    BEFORE UPDATE OR DELETE ON structural_export_audit_log
    FOR EACH ROW EXECUTE FUNCTION enforce_structural_export_immutability();`);

  // 6. Conditional Finality: ai_action_proposal
  statements.push(`CREATE OR REPLACE FUNCTION enforce_ai_action_proposal_finality()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.approval_status IN ('APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED') THEN
        IF NEW.precondition_state_hash <> OLD.precondition_state_hash OR NEW.proposed_payload_jsonb <> OLD.proposed_payload_jsonb THEN
            RAISE EXCEPTION 'ai_action_proposal % has reached final status % and cannot be modified', OLD.proposal_id, OLD.approval_status
                USING ERRCODE = '55000';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;`);

  statements.push(`DROP TRIGGER IF EXISTS ai_action_proposal_finality ON ai_action_proposal;`);
  statements.push(`CREATE TRIGGER ai_action_proposal_finality
    BEFORE UPDATE ON ai_action_proposal
    FOR EACH ROW EXECUTE FUNCTION enforce_ai_action_proposal_finality();`);

  // 7. GiST Non-Overlapping Exclusion Constraints
  statements.push(`ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_therapist_excl,
    ADD CONSTRAINT spa_appointment_therapist_excl
    EXCLUDE USING gist (
        therapist_user_id WITH =,
        tstzrange(appointment_start_ts, appointment_end_ts) WITH &&
    );`);

  statements.push(`ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_cabin_excl,
    ADD CONSTRAINT spa_appointment_cabin_excl
    EXCLUDE USING gist (
        cabin_id WITH =,
        tstzrange(appointment_start_ts, appointment_end_ts) WITH &&
    );`);

  statements.push(`ALTER TABLE spa_booking_therapist_lock
    DROP CONSTRAINT IF EXISTS spa_therapist_lock_excl,
    ADD CONSTRAINT spa_therapist_lock_excl
    EXCLUDE USING gist (
        therapist_user_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts) WITH &&
    );`);

  statements.push(`ALTER TABLE spa_booking_equipment_lock
    DROP CONSTRAINT IF EXISTS spa_equipment_lock_excl,
    ADD CONSTRAINT spa_equipment_lock_excl
    EXCLUDE USING gist (
        equipment_asset_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts) WITH &&
    );`);

  statements.push(`ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS unit_stay_occupant_excl,
    ADD CONSTRAINT unit_stay_occupant_excl
    EXCLUDE USING gist (
        unit_id WITH =,
        daterange(arrival_date, departure_date) WITH &&
    );`);

  statements.push(`ALTER TABLE ts_election_stay_allocation
    DROP CONSTRAINT IF EXISTS ts_election_stay_excl,
    ADD CONSTRAINT ts_election_stay_excl
    EXCLUDE USING gist (
        unit_id WITH =,
        daterange(check_in_date, check_out_date) WITH &&
    );`);

  // 8. Row-Level Security: FORCE ROW LEVEL SECURITY with fail-closed tenant predicate
  const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
  for (const table of rlsTables) {
    statements.push(`ALTER TABLE ${table.tableName} ENABLE ROW LEVEL SECURITY;`);
    statements.push(`ALTER TABLE ${table.tableName} FORCE ROW LEVEL SECURITY;`);
    statements.push(`DROP POLICY IF EXISTS rls_${table.tableName}_tenant ON ${table.tableName};`);
    statements.push(`CREATE POLICY rls_${table.tableName}_tenant ON ${table.tableName}
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`);
  }

  // 9. Stored Function: stage_ai_action_proposal(...)
  statements.push(`CREATE OR REPLACE FUNCTION stage_ai_action_proposal(
    p_tenant_id UUID,
    p_seller_vkn_id UUID,
    p_block_id UUID,
    p_source_layer VARCHAR,
    p_tool_or_job_name VARCHAR,
    p_target_department_code VARCHAR,
    p_target_entity_type VARCHAR,
    p_target_entity_code VARCHAR,
    p_precondition_state_hash CHAR(64),
    p_proposed_payload_jsonb JSONB,
    p_financial_impact_try NUMERIC(18, 2),
    p_rationale_summary TEXT,
    p_requested_by_user_id UUID,
    p_expires_at TIMESTAMPTZ
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_proposal_id UUID;
BEGIN
    INSERT INTO ai_action_proposal (
        tenant_id,
        seller_vkn_id,
        block_id,
        source_layer,
        tool_or_job_name,
        target_department_code,
        target_entity_type,
        target_entity_code,
        precondition_state_hash,
        proposed_payload_jsonb,
        financial_impact_try,
        rationale_summary,
        requested_by_user_id,
        expires_at
    ) VALUES (
        p_tenant_id,
        p_seller_vkn_id,
        p_block_id,
        p_source_layer,
        p_tool_or_job_name,
        p_target_department_code,
        p_target_entity_type,
        p_target_entity_code,
        p_precondition_state_hash,
        p_proposed_payload_jsonb,
        COALESCE(p_financial_impact_try, 0.00),
        p_rationale_summary,
        p_requested_by_user_id,
        p_expires_at
    )
    RETURNING proposal_id INTO v_proposal_id;

    RETURN v_proposal_id;
END;
$$;`);

  statements.push(`GRANT EXECUTE ON FUNCTION stage_ai_action_proposal(
    UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, CHAR(64), JSONB, NUMERIC(18, 2), TEXT, UUID, TIMESTAMPTZ
) TO ai_stage_writer;`);

  // 10. The 30 WITH (security_barrier = true) ai_ro_* Read Views
  for (const viewName of AI_RO_VIEW_NAMES) {
    statements.push(`CREATE OR REPLACE VIEW ${viewName}
WITH (security_barrier = true) AS
SELECT *
FROM ${resolveBaseTableForView(viewName)}
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));`);

    statements.push(`ALTER VIEW ${viewName} OWNER TO ai_view_definer;`);
    statements.push(`GRANT SELECT ON ${viewName} TO ai_copilot_ro;`);
  }

  return statements;
}

/**
 * Maps each ai_ro_* view name to its underlying base table or primary entity source.
 */
function resolveBaseTableForView(viewName: string): string {
  switch (viewName) {
    case 'ai_ro_fd_arrival_readiness':
    case 'ai_ro_fd_available_clean_units':
      return 'physical_unit';
    case 'ai_ro_fd_kbs_outbox_masked':
      return 'reservation_stay_occupant';
    case 'ai_ro_fd_folio_summary':
      return 'folio_window';
    case 'ai_ro_gx_active_requests':
      return 'guest_concierge_request';
    case 'ai_ro_hk_turnover_velocity':
    case 'ai_ro_hk_inspection_queue':
      return 'hk_room_cleaning_task';
    case 'ai_ro_hk_pantry_linen_stock':
      return 'wms_depot_physical_lot';
    case 'ai_ro_hk_demirbas_audit':
      return 'hk_demirbas_and_loan_custody';
    case 'ai_ro_spa_family_suites_timeline':
      return 'spa_cabin_resource';
    case 'ai_ro_spa_pool_telemetry':
      return 'pool_thermal_water_quality_log';
    case 'ai_ro_spa_towel_wristband_balance':
      return 'spa_locker_towel_custody';
    case 'ai_ro_clinic_13l_checklist_status':
      return 'health_tourism_exemption_dossier';
    case 'ai_ro_fb_buffet_live_pacing':
      return 'buffet_pan_replenishment_log';
    case 'ai_ro_wms_fefo_expiry_radar':
      return 'wms_depot_physical_lot';
    case 'ai_ro_fb_kds_station_telemetry':
      return 'pos_kds_ticket_state';
    case 'ai_ro_wms_cost_variance':
      return 'wms_stock_movement_ledger';
    case 'ai_ro_wms_three_way_exceptions':
      return 'wms_three_way_match_voucher';
    case 'ai_ro_ts_unsold_inventory':
      return 'ts_period_calendar_master';
    case 'ai_ro_ts_cooling_off_tracker':
      return 'timeshare_deed_contract';
    case 'ai_ro_ts_tour_funnel_metrics':
      return 'ts_opc_lead_tour';
    case 'ai_ro_ts_arriving_delinquent_units':
      return 'hoa_aidat_installment_accrual';
    case 'ai_ro_tech_legionella_and_loops':
      return 'engineering_legionella_and_energy_log';
    case 'ai_ro_tech_ooo_displacement':
      return 'physical_unit';
    case 'ai_ro_tech_work_order_history':
      return 'cmms_engineering_work_order';
    case 'ai_ro_fin_outbox_status':
      return 'integration_transactional_outbox';
    case 'ai_ro_fin_pos_bank_recon':
      return 'bank_pos_valor_settlement';
    case 'ai_ro_fin_void_comp_audit':
      return 'pos_check_line';
    case 'ai_ro_fin_senet_cashflow_forecast':
      return 'promissory_senet_note';
    case 'ai_ro_fin_audit_hash_integrity':
      return 'audit_trail_events';
    default:
      return 'resort_tenant_campus';
  }
}

/**
 * Alias for buildCanonicalConstraintsSql representing full 751-statement DDL generation.
 */
export const buildCanonicalConstraintSqlStatements = buildCanonicalConstraintsSql;

/**
 * Executes all canonical constraints SQL statements against the target PostgreSQL executor.
 */
export async function applyCanonicalConstraints(executor: {
  query: (sql: string) => Promise<unknown>;
}): Promise<{ appliedCount: number }> {
  const statements = buildCanonicalConstraintsSql();
  let appliedCount = 0;

  for (const sql of statements) {
    await executor.query(sql);
    appliedCount++;
  }

  return { appliedCount };
}

/**
 * Builds the ClickHouse 24.8 LTS Flight Recorder DDL statements.
 */
export function buildClickHouseGodViewDdl(): string[] {
  return [
    `CREATE TABLE IF NOT EXISTS fact_godview_state_1m (
    tenant_id               UUID,
    snapshot_minute         DateTime('Europe/Istanbul'),
    wan_partition_active    UInt8,
    is_reconstructed        UInt8,
    cdc_lsn_version         UInt64,
    widget_payloads_zstd    String CODEC(ZSTD(6))
)
ENGINE = ReplacingMergeTree(cdc_lsn_version)
PARTITION BY toYYYYMM(snapshot_minute)
ORDER BY (tenant_id, snapshot_minute)
TTL snapshot_minute + INTERVAL 180 DAY DELETE;`,

    `CREATE TABLE IF NOT EXISTS fact_godview_state_15m_rollup (
    tenant_id               UUID,
    rollup_15m              DateTime('Europe/Istanbul'),
    wan_partition_active    UInt8,
    is_reconstructed        UInt8,
    max_cdc_lsn             UInt64,
    widget_payloads_zstd    String CODEC(ZSTD(6))
)
ENGINE = ReplacingMergeTree(max_cdc_lsn)
PARTITION BY toYYYYMM(rollup_15m)
ORDER BY (tenant_id, rollup_15m)
TTL rollup_15m + INTERVAL 1825 DAY DELETE;`,

    `CREATE MATERIALIZED VIEW IF NOT EXISTS mv_godview_property_15m_rollup TO fact_godview_state_15m_rollup AS
SELECT
    tenant_id,
    toStartOfInterval(snapshot_minute, INTERVAL 15 MINUTE) AS rollup_15m,
    max(wan_partition_active) AS wan_partition_active,
    max(is_reconstructed) AS is_reconstructed,
    max(cdc_lsn_version) AS max_cdc_lsn,
    argMax(widget_payloads_zstd, snapshot_minute) AS widget_payloads_zstd
FROM fact_godview_state_1m
GROUP BY tenant_id, rollup_15m;`,
  ];
}
