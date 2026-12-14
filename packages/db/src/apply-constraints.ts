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
 * - 31 WITH (security_barrier = true) ai_ro_* Read Views backing Layer 1 AI Tools
 * - PostgreSQL 17 GodView Flight Recorder Runtime Schema (panoptesh_runtime.fact_godview_state_1m & mv_godview_property_15m_rollup)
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

export const AI_RO_31_VIEW_NAMES = [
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
  'ai_ro_fb_pos_check_summary',
] as const;

export type AiRo31ViewName = (typeof AI_RO_31_VIEW_NAMES)[number];

export const AI_RO_VIEW_NAMES: readonly AiRo31ViewName[] = AI_RO_31_VIEW_NAMES;

/**
 * Builds the complete list of PostgreSQL 16+ DDL statements required to enforce
 * Step 4A, Step 5, and Step 7 database constraints and privilege boundaries.
 */
export function buildCanonicalConstraintsSql(): string[] {
  const statements: string[] = [];

  // 1. Extensions
  for (const ext of CANONICAL_EXTENSIONS) {
    if (ext === 'vector') {
      statements.push(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
        CREATE EXTENSION IF NOT EXISTS vector;
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pgvector not installed locally; skipping vector extension';
END $$;`);
    } else {
      statements.push(`CREATE EXTENSION IF NOT EXISTS ${ext};`);
    }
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
    BEGIN
        EXECUTE format('GRANT app_user, ai_view_definer, ai_copilot_ro, ai_stage_writer, metric_eval_ro TO %I', current_user);
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    GRANT USAGE ON SCHEMA public TO app_user, ai_view_definer, ai_copilot_ro, ai_stage_writer, metric_eval_ro;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
    GRANT SELECT ON ALL TABLES IN SCHEMA public TO ai_view_definer, metric_eval_ro;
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
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'ai_action_proposal % cannot be deleted (append-only proposal finality)', OLD.proposal_id
            USING ERRCODE = '55000';
    END IF;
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
    BEFORE UPDATE OR DELETE ON ai_action_proposal
    FOR EACH ROW EXECUTE FUNCTION enforce_ai_action_proposal_finality();`);

  // 7. GiST Non-Overlapping Exclusion Constraints (with Partial Status WHERE Clauses)
  // Sprint 07: Maintain mandatory 25-minute thermal sanitization & refill buffer on spa_appointment_booking
  statements.push(`ALTER TABLE spa_appointment_booking
    ADD COLUMN IF NOT EXISTS effective_block_end_ts timestamp(6) with time zone;`);

  statements.push(`UPDATE spa_appointment_booking
    SET effective_block_end_ts = appointment_end_ts + CASE WHEN COALESCE(requires_thermal_refill, false) THEN interval '25 minutes' ELSE interval '0 minutes' END
    WHERE effective_block_end_ts IS NULL;`);

  statements.push(`ALTER TABLE spa_appointment_booking
    ALTER COLUMN effective_block_end_ts SET NOT NULL;`);

  statements.push(`CREATE OR REPLACE FUNCTION public.sync_spa_booking_effective_block_end_ts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.appointment_end_ts <= NEW.appointment_start_ts THEN
        RAISE EXCEPTION 'SPA_INVALID_TIME_RANGE: appointment_end_ts (%) must be strictly after appointment_start_ts (%)',
            NEW.appointment_end_ts, NEW.appointment_start_ts
            USING ERRCODE = '22007';
    END IF;
    NEW.effective_block_end_ts := NEW.appointment_end_ts + (
        CASE WHEN COALESCE(NEW.requires_thermal_refill, false) THEN interval '25 minutes' ELSE interval '0 minutes' END
    );
    IF NEW.appointment_date IS NULL THEN
        NEW.appointment_date := (NEW.appointment_start_ts AT TIME ZONE 'UTC')::date;
    END IF;
    RETURN NEW;
END;
$$;`);

  statements.push(`DROP TRIGGER IF EXISTS trg_spa_booking_effective_block_end_ts ON spa_appointment_booking;`);
  statements.push(`CREATE TRIGGER trg_spa_booking_effective_block_end_ts
    BEFORE INSERT OR UPDATE OF appointment_start_ts, appointment_end_ts, requires_thermal_refill
    ON spa_appointment_booking
    FOR EACH ROW EXECUTE FUNCTION public.sync_spa_booking_effective_block_end_ts();`);

  statements.push(`ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_therapist_excl,
    ADD CONSTRAINT spa_appointment_therapist_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        therapist_user_id WITH =,
        tstzrange(appointment_start_ts, appointment_end_ts, '[)') WITH &&
    ) WHERE (therapist_user_id IS NOT NULL AND booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));`);

  statements.push(`ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_cabin_excl,
    ADD CONSTRAINT spa_appointment_cabin_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        cabin_id WITH =,
        tstzrange(appointment_start_ts, effective_block_end_ts, '[)') WITH &&
    ) WHERE (booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));`);

  statements.push(`ALTER TABLE spa_booking_therapist_lock
    DROP CONSTRAINT IF EXISTS spa_therapist_lock_excl,
    ADD CONSTRAINT spa_therapist_lock_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        therapist_user_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&
    );`);

  statements.push(`ALTER TABLE spa_booking_equipment_lock
    DROP CONSTRAINT IF EXISTS spa_equipment_lock_excl,
    ADD CONSTRAINT spa_equipment_lock_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        equipment_asset_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&
    );`);

  statements.push(`ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS unit_stay_occupant_excl;`);

  statements.push(`ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS uq_reservation_stay_occupant_res_profile,
    ADD CONSTRAINT uq_reservation_stay_occupant_res_profile
    UNIQUE (tenant_id, reservation_id, profile_id);`);

  statements.push(`ALTER TABLE reservation_master
    DROP CONSTRAINT IF EXISTS reservation_master_unit_date_excl,
    ADD CONSTRAINT reservation_master_unit_date_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        assigned_unit_id WITH =,
        daterange(arrival_date, departure_date, '[)') WITH &&
    ) WHERE (assigned_unit_id IS NOT NULL AND reservation_status IN ('CONFIRMED', 'CHECKED_IN'));`);

  statements.push(`CREATE OR REPLACE FUNCTION public.enforce_lock_off_unit_exclusivity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_conflict RECORD;
BEGIN
    IF NEW.assigned_unit_id IS NULL OR NEW.reservation_status NOT IN ('CONFIRMED', 'CHECKED_IN') THEN
        RETURN NEW;
    END IF;
    SELECT r.reservation_id, r.pnr_code, r.assigned_unit_id, r.reservation_status
      INTO v_conflict
      FROM public.reservation_master r
     WHERE r.tenant_id = NEW.tenant_id
       AND r.reservation_id <> NEW.reservation_id
       AND r.assigned_unit_id IS NOT NULL
       AND r.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
       AND daterange(r.arrival_date, r.departure_date, '[)') && daterange(NEW.arrival_date, NEW.departure_date, '[)')
       AND EXISTS (
         SELECT 1
           FROM public.lock_off_dag_edge e
          WHERE e.tenant_id = NEW.tenant_id
            AND (
              (e.parent_unit_id = NEW.assigned_unit_id AND e.child_unit_id = r.assigned_unit_id)
              OR
              (e.child_unit_id = NEW.assigned_unit_id AND e.parent_unit_id = r.assigned_unit_id)
            )
       )
     LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'LOCK_OFF_EXCLUSIVITY_CONFLICT: Unit % cannot be assigned (% to %) because linked lock-off unit % is active under reservation % (%)',
            NEW.assigned_unit_id, NEW.arrival_date, NEW.departure_date,
            v_conflict.assigned_unit_id, v_conflict.pnr_code, v_conflict.reservation_status
            USING ERRCODE = '23P01';
    END IF;
    RETURN NEW;
END;
$$;`);

  statements.push(`DROP TRIGGER IF EXISTS trg_reservation_master_lock_off_excl ON public.reservation_master;`);
  statements.push(`CREATE TRIGGER trg_reservation_master_lock_off_excl
    BEFORE INSERT OR UPDATE OF assigned_unit_id, arrival_date, departure_date, reservation_status
    ON public.reservation_master
    FOR EACH ROW EXECUTE FUNCTION public.enforce_lock_off_unit_exclusivity();`);

  statements.push(`ALTER TABLE ts_election_stay_allocation
    DROP CONSTRAINT IF EXISTS ts_election_stay_excl,
    ADD CONSTRAINT ts_election_stay_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        unit_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
    );`);

  // 7b. Statutory & Double-Entry CHECK Constraints (Law 634 KMK Art. 59 & Folio Direction)
  statements.push(`UPDATE public.timeshare_deed_contract
    SET period_nights = 15
    WHERE legal_regime::text IN ('KMK_634_DEED_MIN_15D', 'DEVREMULK_DEEDED_KMK')
      AND period_nights < 15;`);

  statements.push(`ALTER TABLE public.timeshare_deed_contract
    DROP CONSTRAINT IF EXISTS chk_kmk_634_min_15_nights,
    ADD CONSTRAINT chk_kmk_634_min_15_nights CHECK (
      legal_regime::text NOT IN ('KMK_634_DEED_MIN_15D', 'DEVREMULK_DEEDED_KMK')
      OR period_nights >= 15
    );`);

  statements.push(`ALTER TABLE public.ts_annual_usage_election
    ALTER COLUMN authorized_guest_tckn TYPE VARCHAR(64);`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    ADD COLUMN IF NOT EXISTS journal_batch_id uuid;`);

  statements.push(`CREATE INDEX IF NOT EXISTS idx_folio_ledger_entry_journal_batch
    ON public.folio_ledger_entry (tenant_id, journal_batch_id)
    WHERE journal_batch_id IS NOT NULL;`);

  statements.push(`CREATE OR REPLACE FUNCTION enforce_double_entry_balance()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    v_diff numeric(18,2);
BEGIN
    IF NEW.journal_batch_id IS NOT NULL THEN
        SELECT COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE -gross_amount_try END), 0)
          INTO v_diff
          FROM public.folio_ledger_entry
         WHERE tenant_id = NEW.tenant_id
           AND journal_batch_id = NEW.journal_batch_id;
        IF v_diff <> 0 THEN
            RAISE EXCEPTION 'DOUBLE_ENTRY_IMBALANCE: tenant % journal_batch_id % is out of balance by % TRY',
                NEW.tenant_id, NEW.journal_batch_id, v_diff
                USING ERRCODE = '23514';
        END IF;
    ELSE
        SELECT COALESCE(SUM(CASE WHEN entry_direction = 'D' THEN gross_amount_try ELSE -gross_amount_try END), 0)
          INTO v_diff
          FROM public.folio_ledger_entry
         WHERE tenant_id = NEW.tenant_id
           AND business_date = NEW.business_date
           AND journal_batch_id IS NULL;
        IF v_diff <> 0 THEN
            RAISE EXCEPTION 'DOUBLE_ENTRY_IMBALANCE: tenant % business_date % is out of balance by % TRY',
                NEW.tenant_id, NEW.business_date, v_diff
                USING ERRCODE = '23514';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;`);

  statements.push(`DROP TRIGGER IF EXISTS trg_folio_ledger_double_entry_balance ON public.folio_ledger_entry;`);
  statements.push(`CREATE CONSTRAINT TRIGGER trg_folio_ledger_double_entry_balance
    AFTER INSERT ON public.folio_ledger_entry
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_double_entry_balance();`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_direction,
    ADD CONSTRAINT chk_folio_entry_direction CHECK (entry_direction IN ('D', 'C'));`);

  statements.push(`UPDATE public.folio_window
    SET window_number = 3
    WHERE window_purpose = 'W3_MEDICAL_13L'
      AND (window_number < 1 OR window_number > 8);`);

  statements.push(`ALTER TABLE public.folio_window
    DROP CONSTRAINT IF EXISTS chk_folio_window_number_1_to_8,
    ADD CONSTRAINT chk_folio_window_number_1_to_8 CHECK (window_number BETWEEN 1 AND 8);`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_amounts_non_negative,
    ADD CONSTRAINT chk_folio_entry_amounts_non_negative CHECK (
      net_amount_try >= 0 AND kdv_amount_try >= 0 AND konaklama_tax_amt_try >= 0 AND gross_amount_try >= 0
    );`);

  statements.push(`ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_statutory_tax_rates,
    ADD CONSTRAINT chk_folio_entry_statutory_tax_rates CHECK (
      kdv_rate_pct IN (0, 1, 10, 20) AND konaklama_tax_rate_pct IN (0, 1, 2)
    );`);

  statements.push(`ALTER TABLE public.pos_menu_plu_item
    DROP CONSTRAINT IF EXISTS chk_pos_plu_non_negative_price_and_86,
    ADD CONSTRAINT chk_pos_plu_non_negative_price_and_86 CHECK (
      sale_price_try >= 0 AND (remaining_86_portions IS NULL OR remaining_86_portions >= 0) AND target_prep_minutes >= 0
    );`);

  statements.push(`ALTER TABLE public.rate_plan_child_age_bracket
    DROP CONSTRAINT IF EXISTS chk_child_age_0_to_215_months,
    ADD CONSTRAINT chk_child_age_0_to_215_months CHECK (
      min_completed_months >= 0 AND max_completed_months <= 215 AND min_completed_months <= max_completed_months
    );`);

  statements.push(`ALTER TABLE public.wms_depot_physical_lot
    DROP CONSTRAINT IF EXISTS chk_wms_lot_non_negative_qty_and_dates,
    ADD CONSTRAINT chk_wms_lot_non_negative_qty_and_dates CHECK (
      qty_on_hand_stock_uom >= 0 AND lot_purchase_unit_cost >= 0 AND expiry_date_skt >= received_date
    );`);

  statements.push(`ALTER TABLE public.health_tourism_exemption_dossier
    DROP CONSTRAINT IF EXISTS chk_kdvk_13l_days_in_tr_bounds,
    ADD CONSTRAINT chk_kdvk_13l_days_in_tr_bounds CHECK (days_in_tr_last_365d BETWEEN 0 AND 365);`);

  statements.push(`ALTER TABLE public.rms_daily_rate_restriction_grid
    DROP CONSTRAINT IF EXISTS chk_rms_grid_rates_and_los_valid,
    ADD CONSTRAINT chk_rms_grid_rates_and_los_valid CHECK (
      single_rate >= 0 AND double_rate >= 0 AND extra_adult_rate >= 0
      AND min_los_nights >= 1 AND max_los_nights >= min_los_nights
    );`);

  statements.push(`CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;`);
  // Note: panoptesh_runtime.sister_app_state_snapshots is decommissioned (never created);
  // sister app durability uses canonical public.* tables + panoptesh_runtime.mutation_journal.
  statements.push(`CREATE TABLE IF NOT EXISTS panoptesh_runtime.edge_hardware_gmp3_state (
      terminal_id text PRIMARY KEY,
      ip_addr text NOT NULL,
      tcp_port int NOT NULL,
      current_z_number int NOT NULL,
      last_receipt_number int NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );`);

  statements.push(`ALTER TABLE public.b2b_tour_operator_contract
    DROP CONSTRAINT IF EXISTS chk_b2b_contract_free_pax_positive,
    ADD CONSTRAINT chk_b2b_contract_free_pax_positive CHECK (
      (free_pax_group_ratio IS NULL OR free_pax_group_ratio >= 1)
      AND (free_driver_guide_rooms IS NULL OR free_driver_guide_rooms >= 0)
    );`);

  statements.push(`ALTER TABLE public.engineering_legionella_and_energy_log
    DROP CONSTRAINT IF EXISTS chk_eng_energy_meters_non_negative,
    ADD CONSTRAINT chk_eng_energy_meters_non_negative CHECK (
      (electricity_kwh IS NULL OR electricity_kwh >= 0)
      AND (geothermal_intake_m3 IS NULL OR geothermal_intake_m3 >= 0)
      AND (sorted_waste_kg IS NULL OR sorted_waste_kg >= 0)
    );`);

  // 7b. Wave-6 Sprint 04 Schema Extensions (Idempotent Additive Columns)
  statements.push(
    `ALTER TABLE public.unit_category ADD COLUMN IF NOT EXISTS category_overbooking_limit smallint NOT NULL DEFAULT 0;`,
  );
  statements.push(
    `ALTER TABLE public.cmms_engineering_work_order ADD COLUMN IF NOT EXISTS ooo_start_date date;`,
  );
  statements.push(
    `ALTER TABLE public.cmms_engineering_work_order ADD COLUMN IF NOT EXISTS ooo_end_date date;`,
  );
  statements.push(
    `CREATE INDEX IF NOT EXISTS idx_cmms_wo_unit_ooo_dates ON public.cmms_engineering_work_order (tenant_id, unit_id, ooo_start_date, ooo_end_date) WHERE unit_id IS NOT NULL AND hold_classification = 'OOO';`,
  );
  statements.push(
    `ALTER TABLE public.group_block_master ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.unit_category(category_id) ON DELETE SET NULL;`,
  );
  statements.push(
    `ALTER TABLE public.group_block_master ADD COLUMN IF NOT EXISTS allocated_rooms smallint NOT NULL DEFAULT 0;`,
  );
  statements.push(
    `ALTER TABLE public.channel_manager_connection ADD COLUMN IF NOT EXISTS last_pushed_ari_snapshot_jsonb jsonb NOT NULL DEFAULT '{}'::jsonb;`,
  );
  statements.push(
    `ALTER TABLE public.reservation_stay_occupant ALTER COLUMN completed_months_at_ref DROP NOT NULL;`,
  );

  // 8. Row-Level Security: FORCE ROW LEVEL SECURITY with fail-closed tenant predicate (USING + WITH CHECK)
  const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
  for (const table of rlsTables) {
    statements.push(`ALTER TABLE ${table.tableName} ENABLE ROW LEVEL SECURITY;`);
    statements.push(`ALTER TABLE ${table.tableName} FORCE ROW LEVEL SECURITY;`);
    statements.push(`DROP POLICY IF EXISTS rls_${table.tableName}_tenant ON ${table.tableName};`);
    if (table.tableName === 'metric_definition') {
      statements.push(`CREATE POLICY rls_${table.tableName}_tenant ON ${table.tableName}
    USING (tenant_id IS NULL OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id IS NULL OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`);
    } else {
      statements.push(`CREATE POLICY rls_${table.tableName}_tenant ON ${table.tableName}
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`);
    }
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

  // 10. The 31 WITH (security_barrier = true) ai_ro_* Read Views (Explicit Masked Column Projections)
  for (const viewName of AI_RO_31_VIEW_NAMES) {
    statements.push(`CREATE OR REPLACE VIEW ${viewName}
WITH (security_barrier = true) AS
SELECT ${resolveProjectedColumnsForView(viewName)}
FROM ${resolveBaseTableForView(viewName)}
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));`);

    statements.push(`DO $$ BEGIN
  ALTER VIEW ${viewName} OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;`);
    statements.push(`GRANT SELECT ON ${viewName} TO ai_copilot_ro;`);
  }

  // 11. PostgreSQL 17 GodView Flight Recorder Runtime Schema & Materialized Rollup
  statements.push(`CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;`);

  statements.push(`CREATE TABLE IF NOT EXISTS panoptesh_runtime.fact_godview_state_1m (
  tenant_id            TEXT NOT NULL,
  snapshot_minute      TIMESTAMPTZ NOT NULL,
  wan_partition_active BOOLEAN NOT NULL DEFAULT FALSE,
  is_reconstructed     BOOLEAN NOT NULL DEFAULT FALSE,
  cdc_lsn_version      BIGINT NOT NULL,
  widget_payloads_gz   TEXT NOT NULL,
  PRIMARY KEY (tenant_id, snapshot_minute)
);`);

  statements.push(`CREATE MATERIALIZED VIEW IF NOT EXISTS panoptesh_runtime.mv_godview_property_15m_rollup AS
SELECT
  tenant_id,
  date_trunc('hour', snapshot_minute) + floor(extract(minute FROM snapshot_minute) / 15) * interval '15 minutes' AS rollup_15m,
  BOOL_OR(wan_partition_active) AS wan_partition_active,
  BOOL_OR(is_reconstructed) AS is_reconstructed,
  MAX(cdc_lsn_version) AS max_cdc_lsn,
  (ARRAY_AGG(widget_payloads_gz ORDER BY snapshot_minute DESC))[1] AS latest_widget_payloads_gz
FROM panoptesh_runtime.fact_godview_state_1m
GROUP BY 1, 2
WITH DATA;`);

  statements.push(`CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_godview_property_15m_rollup_pk ON panoptesh_runtime.mv_godview_property_15m_rollup (tenant_id, rollup_15m);`);

  statements.push(`REVOKE ALL ON SCHEMA panoptesh_runtime FROM PUBLIC, ai_copilot_ro, ai_stage_writer, metric_eval_ro;`);

  // 12. Wave-6 Sprint 02: GİB Taxpayer Registry, Credential Metadata & Two-Phase Outbox Locking
  statements.push(`CREATE TABLE IF NOT EXISTS public.gib_taxpayer_registry (
  registry_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL,
  vkn_or_tckn           VARCHAR(11) NOT NULL,
  is_efatura_registered BOOLEAN NOT NULL DEFAULT FALSE,
  document_profile      VARCHAR(24) NOT NULL DEFAULT 'EARSIVFATURA',
  mailbox_alias         TEXT,
  source_integrator     VARCHAR(32) NOT NULL DEFAULT 'GENERIC_SOAP',
  synced_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_gib_taxpayer_registry_tenant_vkn UNIQUE (tenant_id, vkn_or_tckn)
);`);

  statements.push(`CREATE INDEX IF NOT EXISTS idx_gib_taxpayer_registry_lookup
  ON public.gib_taxpayer_registry (tenant_id, vkn_or_tckn);`);

  statements.push(`ALTER TABLE public.gib_taxpayer_registry ENABLE ROW LEVEL SECURITY;`);
  statements.push(`ALTER TABLE public.gib_taxpayer_registry FORCE ROW LEVEL SECURITY;`);
  statements.push(`DROP POLICY IF EXISTS rls_gib_taxpayer_registry_tenant ON public.gib_taxpayer_registry;`);
  statements.push(`CREATE POLICY rls_gib_taxpayer_registry_tenant ON public.gib_taxpayer_registry
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`);

  statements.push(`DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.gib_taxpayer_registry TO app_user;
  END IF;
END $$;`);

  statements.push(`ALTER TABLE IF EXISTS public.system_integration_credential
  ADD COLUMN IF NOT EXISTS metadata_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb;`);

  statements.push(`ALTER TABLE public.integration_transactional_outbox
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;`);

  statements.push(`CREATE INDEX IF NOT EXISTS idx_integration_outbox_inflight_locked
  ON public.integration_transactional_outbox (tenant_id, delivery_status, locked_at);`);

  return statements;
}

/**
 * Returns an explicit comma-separated projection list of safe/masked columns for each ai_ro_* view.
 * Zero views in buildCanonicalConstraintsSql() contain SELECT *.
 */
export function resolveProjectedColumnsForView(viewName: string): string {
  switch (viewName) {
    case 'ai_ro_fd_arrival_readiness':
      return 'unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, is_wheelchair_accessible, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fd_available_clean_units':
      return 'unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fd_kbs_outbox_masked':
      return "id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date, '***MASKED_PII***'::text AS masked_guest_identity, created_at";

    case 'ai_ro_fd_folio_summary':
      return 'folio_window_id AS id, tenant_id, seller_vkn_id, reservation_id, window_number, window_purpose, payer_profile_id, payer_cari_id, window_status, md5(folio_window_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_gx_active_requests':
      return "request_id AS id, tenant_id, seller_vkn_id, reservation_id, unit_id, source_channel, request_category, '***MASKED_PII_REQUEST***'::text AS masked_description, linked_hk_task_id, linked_cmms_wo_id, sla_due_at, request_status, md5(request_id::text) AS record_fingerprint, NOW() AS created_at";

    case 'ai_ro_hk_turnover_velocity':
      return 'hk_task_id AS id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id, task_type, effort_credits, queue_position_order, task_status, queued_at, clean_started_at, clean_done_at, inspected_at, md5(hk_task_id::text) AS record_fingerprint, queued_at AS created_at';

    case 'ai_ro_hk_pantry_linen_stock':
      return 'lot_id AS id, tenant_id, seller_vkn_id, depot_id, sku_id, vendor_brand_name, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost, md5(lot_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_hk_inspection_queue':
      return 'hk_task_id AS id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id, task_type, task_status, inspector_requested_at, inspected_at, md5(hk_task_id::text) AS record_fingerprint, queued_at AS created_at';

    case 'ai_ro_hk_demirbas_audit':
      return 'audit_custody_id AS id, tenant_id, seller_vkn_id, unit_id, reservation_id, record_type, loan_item_barcode, cleared_at, md5(audit_custody_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_spa_family_suites_timeline':
      return 'cabin_id AS id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state, pull_cord_tested_ok, md5(cabin_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_spa_pool_telemetry':
      return 'water_log_id AS id, tenant_id, seller_vkn_id, basin_code, basin_regime_type, water_temp_celsius, ph_value, free_chlorine_ppm, thermal_flow_m3_per_hr, tested_by_user_id, tested_at, md5(water_log_id::text) AS record_fingerprint, tested_at AS created_at';

    case 'ai_ro_spa_towel_wristband_balance':
      return 'custody_id AS id, tenant_id, seller_vkn_id, stay_id, holder_profile_id, locker_number, towels_issued_open, bathrobes_issued_open, md5(custody_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_clinic_13l_checklist_status':
      return "dossier_id AS id, tenant_id, seller_vkn_id, folio_window_id, clinic_vkn_id, citizenship_country, holds_tr_ykn_residence, days_in_tr_last_365d, '***MASKED_PASSPORT***'::text AS masked_passport_no, licensed_clinic_premise, service_class, gib_exemption_code, physician_approved_by, auditor_approved_by, md5(dossier_id::text) AS record_fingerprint, NOW() AS created_at";

    case 'ai_ro_fb_buffet_live_pacing':
      return 'pan_log_id AS id, tenant_id, seller_vkn_id, profit_center_id, business_date, meal_period, recipe_id, gn_pans_issued_qty, issued_weight_kg, usable_chiller_return_kg, discarded_waste_kg, md5(pan_log_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_wms_fefo_expiry_radar':
      return 'lot_id AS id, tenant_id, seller_vkn_id, depot_id, sku_id, vendor_brand_name, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost, md5(lot_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fb_kds_station_telemetry':
      return 'check_line_id AS id, tenant_id, seller_vkn_id, kds_station_code, kds_status, fired_at, bumped_ready_at, expo_ready_at, table_delivered_at, delivered_at, expo_acknowledged_by, md5(check_line_id::text) AS record_fingerprint, fired_at AS created_at';

    case 'ai_ro_wms_cost_variance':
      return 'movement_id AS id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type, qty_delta_stock_uom, weighted_avg_unit_cost, occurred_at, md5(movement_id::text) AS record_fingerprint, occurred_at AS created_at';

    case 'ai_ro_wms_three_way_exceptions':
      return 'match_id AS id, tenant_id, seller_vkn_id, po_id, receiving_id, supplier_e_fatura_ettn, qty_variance_pct, price_variance_try, match_status, logo_ext_ref_uid, md5(match_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_ts_unsold_inventory':
      return 'calendar_period_id AS id, tenant_id, seller_vkn_id, block_id, calendar_year, annual_period_no, period_start_date, period_end_date, period_nights, season_band, is_annual_bakim_period, club_points_valuation, md5(calendar_period_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_ts_cooling_off_tracker':
      return 'ts_contract_id AS id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id, annual_period_no, period_nights, total_contract_price, signed_at, cooling_off_ends_at, estate_escrow_hold, contract_status, md5(ts_contract_id::text) AS record_fingerprint, signed_at AS created_at';

    case 'ai_ro_ts_tour_funnel_metrics':
      return 'tour_id AS id, tenant_id, seller_vkn_id, prospect_profile_id, opc_agent_user_id, assigned_sales_rep_id, closing_to_manager_id, tour_table_no, tour_status, gift_ikram_cost_try, soft_hold_expires_at, created_at, md5(tour_id::text) AS record_fingerprint';

    case 'ai_ro_ts_arriving_delinquent_units':
      return 'aidat_id AS id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try, settlement_source, fiscal_doc_id, md5(aidat_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_tech_legionella_and_loops':
      return 'eng_log_id AS id, tenant_id, seller_vkn_id, business_date, loop_type, boiler_or_source_temp_c, return_loop_temp_c, lab_legionella_cfu_l, electricity_kwh, geothermal_intake_m3, sorted_waste_kg, md5(eng_log_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_tech_ooo_displacement':
      return 'unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, connecting_door_bolted, is_wheelchair_accessible, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_tech_work_order_history':
      return 'wo_id AS id, tenant_id, seller_vkn_id, unit_id, asset_qr_code, wo_priority, hold_classification, ptw_permit_type, assigned_tech_user_id, wo_status, spawned_post_repair_hk, md5(wo_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fin_outbox_status':
      return "outbox_id AS id, tenant_id, seller_vkn_id, target_system, idempotency_key, delivery_status, retry_count, next_retry_at, '***MASKED_ERROR_DETAIL***'::text AS last_error_detail, created_at, md5(outbox_id::text) AS record_fingerprint";

    case 'ai_ro_fin_pos_bank_recon':
      return 'pos_trx_id AS id, tenant_id, seller_vkn_id, folio_entry_id, bank_terminal_id, gross_swipe_amt_try, mdr_commission_pct, expected_valor_date, chargeback_case_status, md5(pos_trx_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fin_void_comp_audit':
      return 'check_line_id AS id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, void_classification, void_reason_code, void_authorizer_id, created_at, md5(check_line_id::text) AS record_fingerprint';

    case 'ai_ro_fin_senet_cashflow_forecast':
      return 'senet_id AS id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, note_legal_form, due_date, amount_try, collection_bank_branch, custody_status, md5(senet_id::text) AS record_fingerprint, NOW() AS created_at';

    case 'ai_ro_fin_audit_hash_integrity':
      return 'event_uuid AS id, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no, occurred_at, business_date, actor_user_id, department_code, action_type, aggregate_type, aggregate_id, reason_code, prev_event_sha256, event_sha256, md5(event_uuid::text) AS record_fingerprint, occurred_at AS created_at';

    case 'ai_ro_fb_pos_check_summary':
      return 'pos_check_id AS id, tenant_id, seller_vkn_id, profit_center_id, table_id, waiter_user_id, stay_id, folio_window_id, business_date, opened_at, closed_at, guest_cover_count, settlement_tender, ikram_target_dept_no, voluntary_tip_amt_try, md5(pos_check_id::text) AS record_fingerprint, opened_at AS created_at';

    default:
      return 'tenant_id, seller_vkn_id, NOW() AS created_at';
  }
}

/**
 * Maps each ai_ro_* view name to its underlying base table or primary entity source.
 */
export function resolveBaseTableForView(viewName: string): string {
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
    case 'ai_ro_fb_pos_check_summary':
      return 'pos_check_header';
    default:
      return 'resort_tenant_campus';
  }
}

/**
 * Alias for buildCanonicalConstraintsSql representing full canonical PostgreSQL DDL generation.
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
