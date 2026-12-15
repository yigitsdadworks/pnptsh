CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE EXTENSION IF NOT EXISTS unaccent;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
        CREATE EXTENSION IF NOT EXISTS vector;
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pgvector not installed locally; skipping vector extension';
END $$;

CREATE OR REPLACE FUNCTION pg_uuidv7() RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    v_time_ms BIGINT := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
    v_bytes   BYTEA  := decode(lpad(to_hex(v_time_ms), 12, '0'), 'hex') || gen_random_bytes(10);
BEGIN
    v_bytes := set_byte(v_bytes, 6, (get_byte(v_bytes, 6) & 15) | 112); -- version 7 (0111)
    v_bytes := set_byte(v_bytes, 8, (get_byte(v_bytes, 8) & 63) | 128); -- variant RFC 4122 (10)
    RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;

DO $$ BEGIN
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
END $$;

ALTER ROLE metric_eval_ro SET statement_timeout = '2000ms';

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_copilot_ro;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_stage_writer;

CREATE OR REPLACE FUNCTION enforce_append_only_ledger()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Table % is strictly append-only. UPDATE and DELETE operations are forbidden.', TG_TABLE_NAME
        USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS audit_trail_events_append_only ON audit_trail_events;

CREATE TRIGGER audit_trail_events_append_only
    BEFORE UPDATE OR DELETE ON audit_trail_events
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS shift_handover_logbook_append_only ON shift_handover_logbook;

CREATE TRIGGER shift_handover_logbook_append_only
    BEFORE UPDATE OR DELETE ON shift_handover_logbook
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS internal_domain_events_append_only ON internal_domain_events;

CREATE TRIGGER internal_domain_events_append_only
    BEFORE UPDATE OR DELETE ON internal_domain_events
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS metric_definition_version_append_only ON metric_definition_version;

CREATE TRIGGER metric_definition_version_append_only
    BEFORE UPDATE OR DELETE ON metric_definition_version
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS commercial_margin_variance_snapshot_append_only ON commercial_margin_variance_snapshot;

CREATE TRIGGER commercial_margin_variance_snapshot_append_only
    BEFORE UPDATE OR DELETE ON commercial_margin_variance_snapshot
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS folio_ledger_entry_append_only ON folio_ledger_entry;

CREATE TRIGGER folio_ledger_entry_append_only
    BEFORE UPDATE OR DELETE ON folio_ledger_entry
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS package_allowance_ledger_append_only ON package_allowance_ledger;

CREATE TRIGGER package_allowance_ledger_append_only
    BEFORE UPDATE OR DELETE ON package_allowance_ledger
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS ts_qa_and_commission_ledger_append_only ON ts_qa_and_commission_ledger;

CREATE TRIGGER ts_qa_and_commission_ledger_append_only
    BEFORE UPDATE OR DELETE ON ts_qa_and_commission_ledger
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS ts_club_points_ledger_append_only ON ts_club_points_ledger;

CREATE TRIGGER ts_club_points_ledger_append_only
    BEFORE UPDATE OR DELETE ON ts_club_points_ledger
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS pos_check_line_append_only ON pos_check_line;

CREATE TRIGGER pos_check_line_append_only
    BEFORE UPDATE OR DELETE ON pos_check_line
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS wms_stock_movement_ledger_append_only ON wms_stock_movement_ledger;

CREATE TRIGGER wms_stock_movement_ledger_append_only
    BEFORE UPDATE OR DELETE ON wms_stock_movement_ledger
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

DROP TRIGGER IF EXISTS hr_leave_accrual_and_request_append_only ON hr_leave_accrual_and_request;

CREATE TRIGGER hr_leave_accrual_and_request_append_only
    BEFORE UPDATE OR DELETE ON hr_leave_accrual_and_request
    FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();

CREATE OR REPLACE FUNCTION enforce_structural_export_immutability()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.transmission_status = 'APPROVED_TRANSMITTED' THEN
        RAISE EXCEPTION 'structural_export_audit_log entry % is transmitted and immutable', OLD.export_id
            USING ERRCODE = '55000';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS structural_export_audit_log_immutable ON structural_export_audit_log;

CREATE TRIGGER structural_export_audit_log_immutable
    BEFORE UPDATE OR DELETE ON structural_export_audit_log
    FOR EACH ROW EXECUTE FUNCTION enforce_structural_export_immutability();

CREATE OR REPLACE FUNCTION enforce_ai_action_proposal_finality()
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
$$;

DROP TRIGGER IF EXISTS ai_action_proposal_finality ON ai_action_proposal;

CREATE TRIGGER ai_action_proposal_finality
    BEFORE UPDATE OR DELETE ON ai_action_proposal
    FOR EACH ROW EXECUTE FUNCTION enforce_ai_action_proposal_finality();

ALTER TABLE spa_appointment_booking
    ADD COLUMN IF NOT EXISTS effective_block_end_ts timestamp(6) with time zone;

UPDATE spa_appointment_booking
    SET effective_block_end_ts = appointment_end_ts + CASE WHEN COALESCE(requires_thermal_refill, false) THEN interval '25 minutes' ELSE interval '0 minutes' END
    WHERE effective_block_end_ts IS NULL;

ALTER TABLE spa_appointment_booking
    ALTER COLUMN effective_block_end_ts SET NOT NULL;

CREATE OR REPLACE FUNCTION public.sync_spa_booking_effective_block_end_ts()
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
$$;

DROP TRIGGER IF EXISTS trg_spa_booking_effective_block_end_ts ON spa_appointment_booking;

CREATE TRIGGER trg_spa_booking_effective_block_end_ts
    BEFORE INSERT OR UPDATE OF appointment_start_ts, appointment_end_ts, requires_thermal_refill
    ON spa_appointment_booking
    FOR EACH ROW EXECUTE FUNCTION public.sync_spa_booking_effective_block_end_ts();

ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_therapist_excl,
    ADD CONSTRAINT spa_appointment_therapist_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        therapist_user_id WITH =,
        tstzrange(appointment_start_ts, appointment_end_ts, '[)') WITH &&
    ) WHERE (therapist_user_id IS NOT NULL AND booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));

ALTER TABLE spa_appointment_booking
    DROP CONSTRAINT IF EXISTS spa_appointment_cabin_excl,
    ADD CONSTRAINT spa_appointment_cabin_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        cabin_id WITH =,
        tstzrange(appointment_start_ts, effective_block_end_ts, '[)') WITH &&
    ) WHERE (booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));

ALTER TABLE spa_booking_therapist_lock
    DROP CONSTRAINT IF EXISTS spa_therapist_lock_excl,
    ADD CONSTRAINT spa_therapist_lock_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        therapist_user_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&
    );

ALTER TABLE spa_booking_equipment_lock
    DROP CONSTRAINT IF EXISTS spa_equipment_lock_excl,
    ADD CONSTRAINT spa_equipment_lock_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        equipment_asset_id WITH =,
        tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&
    );

ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS unit_stay_occupant_excl;

ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS uq_reservation_stay_occupant_res_profile,
    ADD CONSTRAINT uq_reservation_stay_occupant_res_profile
    UNIQUE (tenant_id, reservation_id, profile_id);

ALTER TABLE reservation_master
    DROP CONSTRAINT IF EXISTS reservation_master_unit_date_excl,
    ADD CONSTRAINT reservation_master_unit_date_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        assigned_unit_id WITH =,
        daterange(arrival_date, departure_date, '[)') WITH &&
    ) WHERE (assigned_unit_id IS NOT NULL AND reservation_status IN ('CONFIRMED', 'CHECKED_IN'));

CREATE OR REPLACE FUNCTION public.enforce_lock_off_unit_exclusivity()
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
$$;

DROP TRIGGER IF EXISTS trg_reservation_master_lock_off_excl ON public.reservation_master;

CREATE TRIGGER trg_reservation_master_lock_off_excl
    BEFORE INSERT OR UPDATE OF assigned_unit_id, arrival_date, departure_date, reservation_status
    ON public.reservation_master
    FOR EACH ROW EXECUTE FUNCTION public.enforce_lock_off_unit_exclusivity();

ALTER TABLE ts_election_stay_allocation
    DROP CONSTRAINT IF EXISTS ts_election_stay_excl,
    ADD CONSTRAINT ts_election_stay_excl
    EXCLUDE USING gist (
        tenant_id WITH =,
        unit_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
    );

UPDATE public.timeshare_deed_contract
    SET period_nights = 15
    WHERE legal_regime::text IN ('KMK_634_DEED_MIN_15D', 'DEVREMULK_DEEDED_KMK')
      AND period_nights < 15;

ALTER TABLE public.timeshare_deed_contract
    DROP CONSTRAINT IF EXISTS chk_kmk_634_min_15_nights,
    ADD CONSTRAINT chk_kmk_634_min_15_nights CHECK (
      legal_regime::text NOT IN ('KMK_634_DEED_MIN_15D', 'DEVREMULK_DEEDED_KMK')
      OR period_nights >= 15
    );

ALTER TABLE public.ts_annual_usage_election
    ALTER COLUMN authorized_guest_tckn TYPE VARCHAR(64);

ALTER TABLE public.folio_ledger_entry
    ADD COLUMN IF NOT EXISTS journal_batch_id uuid;

CREATE INDEX IF NOT EXISTS idx_folio_ledger_entry_journal_batch
    ON public.folio_ledger_entry (tenant_id, journal_batch_id)
    WHERE journal_batch_id IS NOT NULL;

CREATE OR REPLACE FUNCTION enforce_double_entry_balance()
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
$$;

DROP TRIGGER IF EXISTS trg_folio_ledger_double_entry_balance ON public.folio_ledger_entry;

CREATE CONSTRAINT TRIGGER trg_folio_ledger_double_entry_balance
    AFTER INSERT ON public.folio_ledger_entry
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION enforce_double_entry_balance();

ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_direction,
    ADD CONSTRAINT chk_folio_entry_direction CHECK (entry_direction IN ('D', 'C'));

UPDATE public.folio_window
    SET window_number = 3
    WHERE window_purpose = 'W3_MEDICAL_13L'
      AND (window_number < 1 OR window_number > 8);

ALTER TABLE public.folio_window
    DROP CONSTRAINT IF EXISTS chk_folio_window_number_1_to_8,
    ADD CONSTRAINT chk_folio_window_number_1_to_8 CHECK (window_number BETWEEN 1 AND 8);

ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_amounts_non_negative,
    ADD CONSTRAINT chk_folio_entry_amounts_non_negative CHECK (
      net_amount_try >= 0 AND kdv_amount_try >= 0 AND konaklama_tax_amt_try >= 0 AND gross_amount_try >= 0
    );

ALTER TABLE public.folio_ledger_entry
    DROP CONSTRAINT IF EXISTS chk_folio_entry_statutory_tax_rates,
    ADD CONSTRAINT chk_folio_entry_statutory_tax_rates CHECK (
      kdv_rate_pct IN (0, 1, 10, 20) AND konaklama_tax_rate_pct IN (0, 1, 2)
    );

ALTER TABLE public.pos_menu_plu_item
    DROP CONSTRAINT IF EXISTS chk_pos_plu_non_negative_price_and_86,
    ADD CONSTRAINT chk_pos_plu_non_negative_price_and_86 CHECK (
      sale_price_try >= 0 AND (remaining_86_portions IS NULL OR remaining_86_portions >= 0) AND target_prep_minutes >= 0
    );

ALTER TABLE public.rate_plan_child_age_bracket
    DROP CONSTRAINT IF EXISTS chk_child_age_0_to_215_months,
    ADD CONSTRAINT chk_child_age_0_to_215_months CHECK (
      min_completed_months >= 0 AND max_completed_months <= 215 AND min_completed_months <= max_completed_months
    );

ALTER TABLE public.wms_depot_physical_lot
    DROP CONSTRAINT IF EXISTS chk_wms_lot_non_negative_qty_and_dates,
    ADD CONSTRAINT chk_wms_lot_non_negative_qty_and_dates CHECK (
      qty_on_hand_stock_uom >= 0 AND lot_purchase_unit_cost >= 0 AND expiry_date_skt >= received_date
    );

ALTER TABLE public.health_tourism_exemption_dossier
    DROP CONSTRAINT IF EXISTS chk_kdvk_13l_days_in_tr_bounds,
    ADD CONSTRAINT chk_kdvk_13l_days_in_tr_bounds CHECK (days_in_tr_last_365d BETWEEN 0 AND 365);

ALTER TABLE public.rms_daily_rate_restriction_grid
    DROP CONSTRAINT IF EXISTS chk_rms_grid_rates_and_los_valid,
    ADD CONSTRAINT chk_rms_grid_rates_and_los_valid CHECK (
      single_rate >= 0 AND double_rate >= 0 AND extra_adult_rate >= 0
      AND min_los_nights >= 1 AND max_los_nights >= min_los_nights
    );

CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;

CREATE TABLE IF NOT EXISTS panoptesh_runtime.edge_hardware_gmp3_state (
      terminal_id text PRIMARY KEY,
      ip_addr text NOT NULL,
      tcp_port int NOT NULL,
      current_z_number int NOT NULL,
      last_receipt_number int NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    );

ALTER TABLE public.b2b_tour_operator_contract
    DROP CONSTRAINT IF EXISTS chk_b2b_contract_free_pax_positive,
    ADD CONSTRAINT chk_b2b_contract_free_pax_positive CHECK (
      (free_pax_group_ratio IS NULL OR free_pax_group_ratio >= 1)
      AND (free_driver_guide_rooms IS NULL OR free_driver_guide_rooms >= 0)
    );

ALTER TABLE public.engineering_legionella_and_energy_log
    DROP CONSTRAINT IF EXISTS chk_eng_energy_meters_non_negative,
    ADD CONSTRAINT chk_eng_energy_meters_non_negative CHECK (
      (electricity_kwh IS NULL OR electricity_kwh >= 0)
      AND (geothermal_intake_m3 IS NULL OR geothermal_intake_m3 >= 0)
      AND (sorted_waste_kg IS NULL OR sorted_waste_kg >= 0)
    );

ALTER TABLE public.unit_category ADD COLUMN IF NOT EXISTS category_overbooking_limit smallint NOT NULL DEFAULT 0;

ALTER TABLE public.cmms_engineering_work_order ADD COLUMN IF NOT EXISTS ooo_start_date date;

ALTER TABLE public.cmms_engineering_work_order ADD COLUMN IF NOT EXISTS ooo_end_date date;

CREATE INDEX IF NOT EXISTS idx_cmms_wo_unit_ooo_dates ON public.cmms_engineering_work_order (tenant_id, unit_id, ooo_start_date, ooo_end_date) WHERE unit_id IS NOT NULL AND hold_classification = 'OOO';

ALTER TABLE public.group_block_master ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.unit_category(category_id) ON DELETE SET NULL;

ALTER TABLE public.group_block_master ADD COLUMN IF NOT EXISTS allocated_rooms smallint NOT NULL DEFAULT 0;

ALTER TABLE public.channel_manager_connection ADD COLUMN IF NOT EXISTS last_pushed_ari_snapshot_jsonb jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.reservation_stay_occupant ALTER COLUMN completed_months_at_ref DROP NOT NULL;

ALTER TABLE resort_tenant_campus ENABLE ROW LEVEL SECURITY;

ALTER TABLE resort_tenant_campus FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_resort_tenant_campus_tenant ON resort_tenant_campus;

CREATE POLICY rls_resort_tenant_campus_tenant ON resort_tenant_campus
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE legal_entity_vkn ENABLE ROW LEVEL SECURITY;

ALTER TABLE legal_entity_vkn FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_legal_entity_vkn_tenant ON legal_entity_vkn;

CREATE POLICY rls_legal_entity_vkn_tenant ON legal_entity_vkn
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE profit_center_facility ENABLE ROW LEVEL SECURITY;

ALTER TABLE profit_center_facility FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_profit_center_facility_tenant ON profit_center_facility;

CREATE POLICY rls_profit_center_facility_tenant ON profit_center_facility
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE fiscal_series_registry ENABLE ROW LEVEL SECURITY;

ALTER TABLE fiscal_series_registry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_fiscal_series_registry_tenant ON fiscal_series_registry;

CREATE POLICY rls_fiscal_series_registry_tenant ON fiscal_series_registry
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE admin_policy_toggles ENABLE ROW LEVEL SECURITY;

ALTER TABLE admin_policy_toggles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_admin_policy_toggles_tenant ON admin_policy_toggles;

CREATE POLICY rls_admin_policy_toggles_tenant ON admin_policy_toggles
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE statutory_tax_rate_schedule ENABLE ROW LEVEL SECURITY;

ALTER TABLE statutory_tax_rate_schedule FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_statutory_tax_rate_schedule_tenant ON statutory_tax_rate_schedule;

CREATE POLICY rls_statutory_tax_rate_schedule_tenant ON statutory_tax_rate_schedule
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE iam_staff_user ENABLE ROW LEVEL SECURITY;

ALTER TABLE iam_staff_user FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_iam_staff_user_tenant ON iam_staff_user;

CREATE POLICY rls_iam_staff_user_tenant ON iam_staff_user
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE maker_checker_approval_request ENABLE ROW LEVEL SECURITY;

ALTER TABLE maker_checker_approval_request FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_maker_checker_approval_request_tenant ON maker_checker_approval_request;

CREATE POLICY rls_maker_checker_approval_request_tenant ON maker_checker_approval_request
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE master_reason_code ENABLE ROW LEVEL SECURITY;

ALTER TABLE master_reason_code FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_master_reason_code_tenant ON master_reason_code;

CREATE POLICY rls_master_reason_code_tenant ON master_reason_code
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE subject_encryption_keys ENABLE ROW LEVEL SECURITY;

ALTER TABLE subject_encryption_keys FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_subject_encryption_keys_tenant ON subject_encryption_keys;

CREATE POLICY rls_subject_encryption_keys_tenant ON subject_encryption_keys
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE audit_trail_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE audit_trail_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_audit_trail_events_tenant ON audit_trail_events;

CREATE POLICY rls_audit_trail_events_tenant ON audit_trail_events
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE registered_shift_terminal ENABLE ROW LEVEL SECURITY;

ALTER TABLE registered_shift_terminal FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_registered_shift_terminal_tenant ON registered_shift_terminal;

CREATE POLICY rls_registered_shift_terminal_tenant ON registered_shift_terminal
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE maker_checker_delegation_rule ENABLE ROW LEVEL SECURITY;

ALTER TABLE maker_checker_delegation_rule FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_maker_checker_delegation_rule_tenant ON maker_checker_delegation_rule;

CREATE POLICY rls_maker_checker_delegation_rule_tenant ON maker_checker_delegation_rule
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE shift_handover_logbook ENABLE ROW LEVEL SECURITY;

ALTER TABLE shift_handover_logbook FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_shift_handover_logbook_tenant ON shift_handover_logbook;

CREATE POLICY rls_shift_handover_logbook_tenant ON shift_handover_logbook
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE internal_domain_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE internal_domain_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_internal_domain_events_tenant ON internal_domain_events;

CREATE POLICY rls_internal_domain_events_tenant ON internal_domain_events
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE metric_definition ENABLE ROW LEVEL SECURITY;

ALTER TABLE metric_definition FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_metric_definition_tenant ON metric_definition;

CREATE POLICY rls_metric_definition_tenant ON metric_definition
    USING (tenant_id IS NULL OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id IS NULL OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE metric_definition_version ENABLE ROW LEVEL SECURITY;

ALTER TABLE metric_definition_version FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_metric_definition_version_tenant ON metric_definition_version;

CREATE POLICY rls_metric_definition_version_tenant ON metric_definition_version
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ai_action_proposal ENABLE ROW LEVEL SECURITY;

ALTER TABLE ai_action_proposal FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ai_action_proposal_tenant ON ai_action_proposal;

CREATE POLICY rls_ai_action_proposal_tenant ON ai_action_proposal
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ai_recommendation ENABLE ROW LEVEL SECURITY;

ALTER TABLE ai_recommendation FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ai_recommendation_tenant ON ai_recommendation;

CREATE POLICY rls_ai_recommendation_tenant ON ai_recommendation
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE structural_export_audit_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE structural_export_audit_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_structural_export_audit_log_tenant ON structural_export_audit_log;

CREATE POLICY rls_structural_export_audit_log_tenant ON structural_export_audit_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE external_ingest_source_config ENABLE ROW LEVEL SECURITY;

ALTER TABLE external_ingest_source_config FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_external_ingest_source_config_tenant ON external_ingest_source_config;

CREATE POLICY rls_external_ingest_source_config_tenant ON external_ingest_source_config
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE commercial_margin_variance_snapshot ENABLE ROW LEVEL SECURITY;

ALTER TABLE commercial_margin_variance_snapshot FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_commercial_margin_variance_snapshot_tenant ON commercial_margin_variance_snapshot;

CREATE POLICY rls_commercial_margin_variance_snapshot_tenant ON commercial_margin_variance_snapshot
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE quality_dof_capa_case ENABLE ROW LEVEL SECURITY;

ALTER TABLE quality_dof_capa_case FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_quality_dof_capa_case_tenant ON quality_dof_capa_case;

CREATE POLICY rls_quality_dof_capa_case_tenant ON quality_dof_capa_case
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE entity_collaboration_mention ENABLE ROW LEVEL SECURITY;

ALTER TABLE entity_collaboration_mention FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_entity_collaboration_mention_tenant ON entity_collaboration_mention;

CREATE POLICY rls_entity_collaboration_mention_tenant ON entity_collaboration_mention
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE campus_building_block ENABLE ROW LEVEL SECURITY;

ALTER TABLE campus_building_block FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_campus_building_block_tenant ON campus_building_block;

CREATE POLICY rls_campus_building_block_tenant ON campus_building_block
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE unit_category ENABLE ROW LEVEL SECURITY;

ALTER TABLE unit_category FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_unit_category_tenant ON unit_category;

CREATE POLICY rls_unit_category_tenant ON unit_category
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE physical_unit ENABLE ROW LEVEL SECURITY;

ALTER TABLE physical_unit FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_physical_unit_tenant ON physical_unit;

CREATE POLICY rls_physical_unit_tenant ON physical_unit
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE lock_off_dag_edge ENABLE ROW LEVEL SECURITY;

ALTER TABLE lock_off_dag_edge FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_lock_off_dag_edge_tenant ON lock_off_dag_edge;

CREATE POLICY rls_lock_off_dag_edge_tenant ON lock_off_dag_edge
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE unit_inventory_day_lock ENABLE ROW LEVEL SECURITY;

ALTER TABLE unit_inventory_day_lock FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_unit_inventory_day_lock_tenant ON unit_inventory_day_lock;

CREATE POLICY rls_unit_inventory_day_lock_tenant ON unit_inventory_day_lock
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rms_demand_calendar_day ENABLE ROW LEVEL SECURITY;

ALTER TABLE rms_demand_calendar_day FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rms_demand_calendar_day_tenant ON rms_demand_calendar_day;

CREATE POLICY rls_rms_demand_calendar_day_tenant ON rms_demand_calendar_day
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE package_wrapper ENABLE ROW LEVEL SECURITY;

ALTER TABLE package_wrapper FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_package_wrapper_tenant ON package_wrapper;

CREATE POLICY rls_package_wrapper_tenant ON package_wrapper
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE package_allowance_split_line ENABLE ROW LEVEL SECURITY;

ALTER TABLE package_allowance_split_line FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_package_allowance_split_line_tenant ON package_allowance_split_line;

CREATE POLICY rls_package_allowance_split_line_tenant ON package_allowance_split_line
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE cancellation_deposit_policy ENABLE ROW LEVEL SECURITY;

ALTER TABLE cancellation_deposit_policy FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cancellation_deposit_policy_tenant ON cancellation_deposit_policy;

CREATE POLICY rls_cancellation_deposit_policy_tenant ON cancellation_deposit_policy
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rms_rate_plan ENABLE ROW LEVEL SECURITY;

ALTER TABLE rms_rate_plan FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rms_rate_plan_tenant ON rms_rate_plan;

CREATE POLICY rls_rms_rate_plan_tenant ON rms_rate_plan
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rate_plan_child_age_bracket ENABLE ROW LEVEL SECURITY;

ALTER TABLE rate_plan_child_age_bracket FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rate_plan_child_age_bracket_tenant ON rate_plan_child_age_bracket;

CREATE POLICY rls_rate_plan_child_age_bracket_tenant ON rate_plan_child_age_bracket
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rms_daily_rate_restriction_grid ENABLE ROW LEVEL SECURITY;

ALTER TABLE rms_daily_rate_restriction_grid FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rms_daily_rate_restriction_grid_tenant ON rms_daily_rate_restriction_grid;

CREATE POLICY rls_rms_daily_rate_restriction_grid_tenant ON rms_daily_rate_restriction_grid
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE channel_manager_connection ENABLE ROW LEVEL SECURITY;

ALTER TABLE channel_manager_connection FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_channel_manager_connection_tenant ON channel_manager_connection;

CREATE POLICY rls_channel_manager_connection_tenant ON channel_manager_connection
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE channel_sku_mapping ENABLE ROW LEVEL SECURITY;

ALTER TABLE channel_sku_mapping FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_channel_sku_mapping_tenant ON channel_sku_mapping;

CREATE POLICY rls_channel_sku_mapping_tenant ON channel_sku_mapping
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rms_pace_forecast_snapshot ENABLE ROW LEVEL SECURITY;

ALTER TABLE rms_pace_forecast_snapshot FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rms_pace_forecast_snapshot_tenant ON rms_pace_forecast_snapshot;

CREATE POLICY rls_rms_pace_forecast_snapshot_tenant ON rms_pace_forecast_snapshot
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE golden_profile ENABLE ROW LEVEL SECURITY;

ALTER TABLE golden_profile FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_golden_profile_tenant ON golden_profile;

CREATE POLICY rls_golden_profile_tenant ON golden_profile
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE profile_identity_document_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE profile_identity_document_history FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_profile_identity_document_history_tenant ON profile_identity_document_history;

CREATE POLICY rls_profile_identity_document_history_tenant ON profile_identity_document_history
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE household_guardian_link ENABLE ROW LEVEL SECURITY;

ALTER TABLE household_guardian_link FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_household_guardian_link_tenant ON household_guardian_link;

CREATE POLICY rls_household_guardian_link_tenant ON household_guardian_link
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE profile_allergy_flag ENABLE ROW LEVEL SECURITY;

ALTER TABLE profile_allergy_flag FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_profile_allergy_flag_tenant ON profile_allergy_flag;

CREATE POLICY rls_profile_allergy_flag_tenant ON profile_allergy_flag
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_cari_account ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_cari_account FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_cari_account_tenant ON b2b_cari_account;

CREATE POLICY rls_b2b_cari_account_tenant ON b2b_cari_account
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_tour_operator_contract ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_tour_operator_contract FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_tour_operator_contract_tenant ON b2b_tour_operator_contract;

CREATE POLICY rls_b2b_tour_operator_contract_tenant ON b2b_tour_operator_contract
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_contract_eb_tier ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_contract_eb_tier FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_contract_eb_tier_tenant ON b2b_contract_eb_tier;

CREATE POLICY rls_b2b_contract_eb_tier_tenant ON b2b_contract_eb_tier
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_contract_spo_offer ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_contract_spo_offer FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_contract_spo_offer_tenant ON b2b_contract_spo_offer;

CREATE POLICY rls_b2b_contract_spo_offer_tenant ON b2b_contract_spo_offer
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_allotment_daily_block ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_allotment_daily_block FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_allotment_daily_block_tenant ON b2b_allotment_daily_block;

CREATE POLICY rls_b2b_allotment_daily_block_tenant ON b2b_allotment_daily_block
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE b2b_eb_advance_cash_pool ENABLE ROW LEVEL SECURITY;

ALTER TABLE b2b_eb_advance_cash_pool FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_b2b_eb_advance_cash_pool_tenant ON b2b_eb_advance_cash_pool;

CREATE POLICY rls_b2b_eb_advance_cash_pool_tenant ON b2b_eb_advance_cash_pool
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE to_voucher_price_check_queue ENABLE ROW LEVEL SECURITY;

ALTER TABLE to_voucher_price_check_queue FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_to_voucher_price_check_queue_tenant ON to_voucher_price_check_queue;

CREATE POLICY rls_to_voucher_price_check_queue_tenant ON to_voucher_price_check_queue
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE corporate_rate_agreement ENABLE ROW LEVEL SECURITY;

ALTER TABLE corporate_rate_agreement FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_corporate_rate_agreement_tenant ON corporate_rate_agreement;

CREATE POLICY rls_corporate_rate_agreement_tenant ON corporate_rate_agreement
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE group_block_master ENABLE ROW LEVEL SECURITY;

ALTER TABLE group_block_master FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_group_block_master_tenant ON group_block_master;

CREATE POLICY rls_group_block_master_tenant ON group_block_master
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE mice_function_space ENABLE ROW LEVEL SECURITY;

ALTER TABLE mice_function_space FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_mice_function_space_tenant ON mice_function_space;

CREATE POLICY rls_mice_function_space_tenant ON mice_function_space
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE mice_space_dag_edge ENABLE ROW LEVEL SECURITY;

ALTER TABLE mice_space_dag_edge FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_mice_space_dag_edge_tenant ON mice_space_dag_edge;

CREATE POLICY rls_mice_space_dag_edge_tenant ON mice_space_dag_edge
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE banquet_event_order_beo ENABLE ROW LEVEL SECURITY;

ALTER TABLE banquet_event_order_beo FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_banquet_event_order_beo_tenant ON banquet_event_order_beo;

CREATE POLICY rls_banquet_event_order_beo_tenant ON banquet_event_order_beo
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE beo_redline_revision_alert ENABLE ROW LEVEL SECURITY;

ALTER TABLE beo_redline_revision_alert FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_beo_redline_revision_alert_tenant ON beo_redline_revision_alert;

CREATE POLICY rls_beo_redline_revision_alert_tenant ON beo_redline_revision_alert
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE reservation_master ENABLE ROW LEVEL SECURITY;

ALTER TABLE reservation_master FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_reservation_master_tenant ON reservation_master;

CREATE POLICY rls_reservation_master_tenant ON reservation_master
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE reservation_stay_occupant ENABLE ROW LEVEL SECURITY;

ALTER TABLE reservation_stay_occupant FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_reservation_stay_occupant_tenant ON reservation_stay_occupant;

CREATE POLICY rls_reservation_stay_occupant_tenant ON reservation_stay_occupant
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE credential_media_pass ENABLE ROW LEVEL SECURITY;

ALTER TABLE credential_media_pass FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_credential_media_pass_tenant ON credential_media_pass;

CREATE POLICY rls_credential_media_pass_tenant ON credential_media_pass
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pay_by_link_intent ENABLE ROW LEVEL SECURITY;

ALTER TABLE pay_by_link_intent FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pay_by_link_intent_tenant ON pay_by_link_intent;

CREATE POLICY rls_pay_by_link_intent_tenant ON pay_by_link_intent
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE folio_window ENABLE ROW LEVEL SECURITY;

ALTER TABLE folio_window FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_folio_window_tenant ON folio_window;

CREATE POLICY rls_folio_window_tenant ON folio_window
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE folio_routing_rule ENABLE ROW LEVEL SECURITY;

ALTER TABLE folio_routing_rule FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_folio_routing_rule_tenant ON folio_routing_rule;

CREATE POLICY rls_folio_routing_rule_tenant ON folio_routing_rule
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE folio_ledger_entry ENABLE ROW LEVEL SECURITY;

ALTER TABLE folio_ledger_entry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_folio_ledger_entry_tenant ON folio_ledger_entry;

CREATE POLICY rls_folio_ledger_entry_tenant ON folio_ledger_entry
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE package_allowance_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE package_allowance_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_package_allowance_ledger_tenant ON package_allowance_ledger;

CREATE POLICY rls_package_allowance_ledger_tenant ON package_allowance_ledger
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE cashier_shift_session ENABLE ROW LEVEL SECURITY;

ALTER TABLE cashier_shift_session FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cashier_shift_session_tenant ON cashier_shift_session;

CREATE POLICY rls_cashier_shift_session_tenant ON cashier_shift_session
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE night_audit_run_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE night_audit_run_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_night_audit_run_log_tenant ON night_audit_run_log;

CREATE POLICY rls_night_audit_run_log_tenant ON night_audit_run_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE income_audit_exception_task ENABLE ROW LEVEL SECURITY;

ALTER TABLE income_audit_exception_task FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_income_audit_exception_task_tenant ON income_audit_exception_task;

CREATE POLICY rls_income_audit_exception_task_tenant ON income_audit_exception_task
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE guest_concierge_request ENABLE ROW LEVEL SECURITY;

ALTER TABLE guest_concierge_request FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_guest_concierge_request_tenant ON guest_concierge_request;

CREATE POLICY rls_guest_concierge_request_tenant ON guest_concierge_request
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE lost_and_found_item ENABLE ROW LEVEL SECURITY;

ALTER TABLE lost_and_found_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_lost_and_found_item_tenant ON lost_and_found_item;

CREATE POLICY rls_lost_and_found_item_tenant ON lost_and_found_item
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE bell_luggage_custody_tag ENABLE ROW LEVEL SECURITY;

ALTER TABLE bell_luggage_custody_tag FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_bell_luggage_custody_tag_tenant ON bell_luggage_custody_tag;

CREATE POLICY rls_bell_luggage_custody_tag_tenant ON bell_luggage_custody_tag
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE valet_vehicle_custody ENABLE ROW LEVEL SECURITY;

ALTER TABLE valet_vehicle_custody FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_valet_vehicle_custody_tenant ON valet_vehicle_custody;

CREATE POLICY rls_valet_vehicle_custody_tenant ON valet_vehicle_custody
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE transport_shuttle_manifest ENABLE ROW LEVEL SECURITY;

ALTER TABLE transport_shuttle_manifest FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_transport_shuttle_manifest_tenant ON transport_shuttle_manifest;

CREATE POLICY rls_transport_shuttle_manifest_tenant ON transport_shuttle_manifest
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE transport_manifest_passenger ENABLE ROW LEVEL SECURITY;

ALTER TABLE transport_manifest_passenger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_transport_manifest_passenger_tenant ON transport_manifest_passenger;

CREATE POLICY rls_transport_manifest_passenger_tenant ON transport_manifest_passenger
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE e_document_invoice ENABLE ROW LEVEL SECURITY;

ALTER TABLE e_document_invoice FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_e_document_invoice_tenant ON e_document_invoice;

CREATE POLICY rls_e_document_invoice_tenant ON e_document_invoice
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE city_ledger_ar_settlement ENABLE ROW LEVEL SECURITY;

ALTER TABLE city_ledger_ar_settlement FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_city_ledger_ar_settlement_tenant ON city_ledger_ar_settlement;

CREATE POLICY rls_city_ledger_ar_settlement_tenant ON city_ledger_ar_settlement
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE agency_ota_statement_recon ENABLE ROW LEVEL SECURITY;

ALTER TABLE agency_ota_statement_recon FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_agency_ota_statement_recon_tenant ON agency_ota_statement_recon;

CREATE POLICY rls_agency_ota_statement_recon_tenant ON agency_ota_statement_recon
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE bank_pos_valor_settlement ENABLE ROW LEVEL SECURITY;

ALTER TABLE bank_pos_valor_settlement FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_bank_pos_valor_settlement_tenant ON bank_pos_valor_settlement;

CREATE POLICY rls_bank_pos_valor_settlement_tenant ON bank_pos_valor_settlement
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE retail_tenant_lease_contract ENABLE ROW LEVEL SECURITY;

ALTER TABLE retail_tenant_lease_contract FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_retail_tenant_lease_contract_tenant ON retail_tenant_lease_contract;

CREATE POLICY rls_retail_tenant_lease_contract_tenant ON retail_tenant_lease_contract
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE integration_transactional_outbox ENABLE ROW LEVEL SECURITY;

ALTER TABLE integration_transactional_outbox FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_integration_transactional_outbox_tenant ON integration_transactional_outbox;

CREATE POLICY rls_integration_transactional_outbox_tenant ON integration_transactional_outbox
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_period_calendar_master ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_period_calendar_master FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_period_calendar_master_tenant ON ts_period_calendar_master;

CREATE POLICY rls_ts_period_calendar_master_tenant ON ts_period_calendar_master
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_opc_lead_tour ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_opc_lead_tour FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_opc_lead_tour_tenant ON ts_opc_lead_tour;

CREATE POLICY rls_ts_opc_lead_tour_tenant ON ts_opc_lead_tour
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_sales_rep_rotation_wheel ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_sales_rep_rotation_wheel FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_sales_rep_rotation_wheel_tenant ON ts_sales_rep_rotation_wheel;

CREATE POLICY rls_ts_sales_rep_rotation_wheel_tenant ON ts_sales_rep_rotation_wheel
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE timeshare_deed_contract ENABLE ROW LEVEL SECURITY;

ALTER TABLE timeshare_deed_contract FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_timeshare_deed_contract_tenant ON timeshare_deed_contract;

CREATE POLICY rls_timeshare_deed_contract_tenant ON timeshare_deed_contract
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_qa_and_commission_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_qa_and_commission_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_qa_and_commission_ledger_tenant ON ts_qa_and_commission_ledger;

CREATE POLICY rls_ts_qa_and_commission_ledger_tenant ON ts_qa_and_commission_ledger
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE promissory_senet_note ENABLE ROW LEVEL SECURITY;

ALTER TABLE promissory_senet_note FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_promissory_senet_note_tenant ON promissory_senet_note;

CREATE POLICY rls_promissory_senet_note_tenant ON promissory_senet_note
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_annual_usage_election ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_annual_usage_election FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_annual_usage_election_tenant ON ts_annual_usage_election;

CREATE POLICY rls_ts_annual_usage_election_tenant ON ts_annual_usage_election
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_election_stay_allocation ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_election_stay_allocation FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_election_stay_allocation_tenant ON ts_election_stay_allocation;

CREATE POLICY rls_ts_election_stay_allocation_tenant ON ts_election_stay_allocation
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_club_points_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_club_points_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_club_points_ledger_tenant ON ts_club_points_ledger;

CREATE POLICY rls_ts_club_points_ledger_tenant ON ts_club_points_ledger
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hoa_annual_budget_project ENABLE ROW LEVEL SECURITY;

ALTER TABLE hoa_annual_budget_project FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_annual_budget_project_tenant ON hoa_annual_budget_project;

CREATE POLICY rls_hoa_annual_budget_project_tenant ON hoa_annual_budget_project
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hoa_aidat_installment_accrual ENABLE ROW LEVEL SECURITY;

ALTER TABLE hoa_aidat_installment_accrual FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_aidat_installment_accrual_tenant ON hoa_aidat_installment_accrual;

CREATE POLICY rls_hoa_aidat_installment_accrual_tenant ON hoa_aidat_installment_accrual
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE rental_pool_consignment_payout ENABLE ROW LEVEL SECURITY;

ALTER TABLE rental_pool_consignment_payout FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rental_pool_consignment_payout_tenant ON rental_pool_consignment_payout;

CREATE POLICY rls_rental_pool_consignment_payout_tenant ON rental_pool_consignment_payout
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ts_tapu_transfer_dossier ENABLE ROW LEVEL SECURITY;

ALTER TABLE ts_tapu_transfer_dossier FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_tapu_transfer_dossier_tenant ON ts_tapu_transfer_dossier;

CREATE POLICY rls_ts_tapu_transfer_dossier_tenant ON ts_tapu_transfer_dossier
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hoa_general_assembly_proxy_vote ENABLE ROW LEVEL SECURITY;

ALTER TABLE hoa_general_assembly_proxy_vote FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_general_assembly_proxy_vote_tenant ON hoa_general_assembly_proxy_vote;

CREATE POLICY rls_hoa_general_assembly_proxy_vote_tenant ON hoa_general_assembly_proxy_vote
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hoa_assembly_resolution_vote ENABLE ROW LEVEL SECURITY;

ALTER TABLE hoa_assembly_resolution_vote FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_assembly_resolution_vote_tenant ON hoa_assembly_resolution_vote;

CREATE POLICY rls_hoa_assembly_resolution_vote_tenant ON hoa_assembly_resolution_vote
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_depot_location ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_depot_location FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_depot_location_tenant ON wms_depot_location;

CREATE POLICY rls_wms_depot_location_tenant ON wms_depot_location
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_sku_master ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_sku_master FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_sku_master_tenant ON wms_sku_master;

CREATE POLICY rls_wms_sku_master_tenant ON wms_sku_master
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_depot_physical_lot ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_depot_physical_lot FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_depot_physical_lot_tenant ON wms_depot_physical_lot;

CREATE POLICY rls_wms_depot_physical_lot_tenant ON wms_depot_physical_lot
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE culinary_recipe_bom_header ENABLE ROW LEVEL SECURITY;

ALTER TABLE culinary_recipe_bom_header FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_culinary_recipe_bom_header_tenant ON culinary_recipe_bom_header;

CREATE POLICY rls_culinary_recipe_bom_header_tenant ON culinary_recipe_bom_header
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE culinary_recipe_bom_line ENABLE ROW LEVEL SECURITY;

ALTER TABLE culinary_recipe_bom_line FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_culinary_recipe_bom_line_tenant ON culinary_recipe_bom_line;

CREATE POLICY rls_culinary_recipe_bom_line_tenant ON culinary_recipe_bom_line
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE butchery_carcass_breakdown ENABLE ROW LEVEL SECURITY;

ALTER TABLE butchery_carcass_breakdown FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_butchery_carcass_breakdown_tenant ON butchery_carcass_breakdown;

CREATE POLICY rls_butchery_carcass_breakdown_tenant ON butchery_carcass_breakdown
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE haccp_witness_sample_72h ENABLE ROW LEVEL SECURITY;

ALTER TABLE haccp_witness_sample_72h FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_haccp_witness_sample_72h_tenant ON haccp_witness_sample_72h;

CREATE POLICY rls_haccp_witness_sample_72h_tenant ON haccp_witness_sample_72h
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pos_menu_plu_item ENABLE ROW LEVEL SECURITY;

ALTER TABLE pos_menu_plu_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_menu_plu_item_tenant ON pos_menu_plu_item;

CREATE POLICY rls_pos_menu_plu_item_tenant ON pos_menu_plu_item
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pos_dining_table ENABLE ROW LEVEL SECURITY;

ALTER TABLE pos_dining_table FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_dining_table_tenant ON pos_dining_table;

CREATE POLICY rls_pos_dining_table_tenant ON pos_dining_table
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE restaurant_table_reservation ENABLE ROW LEVEL SECURITY;

ALTER TABLE restaurant_table_reservation FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_restaurant_table_reservation_tenant ON restaurant_table_reservation;

CREATE POLICY rls_restaurant_table_reservation_tenant ON restaurant_table_reservation
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pos_check_header ENABLE ROW LEVEL SECURITY;

ALTER TABLE pos_check_header FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_check_header_tenant ON pos_check_header;

CREATE POLICY rls_pos_check_header_tenant ON pos_check_header
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pos_check_line ENABLE ROW LEVEL SECURITY;

ALTER TABLE pos_check_line FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_check_line_tenant ON pos_check_line;

CREATE POLICY rls_pos_check_line_tenant ON pos_check_line
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pos_kds_ticket_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE pos_kds_ticket_state FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_kds_ticket_state_tenant ON pos_kds_ticket_state;

CREATE POLICY rls_pos_kds_ticket_state_tenant ON pos_kds_ticket_state
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE buffet_pan_replenishment_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE buffet_pan_replenishment_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_buffet_pan_replenishment_log_tenant ON buffet_pan_replenishment_log;

CREATE POLICY rls_buffet_pan_replenishment_log_tenant ON buffet_pan_replenishment_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE bar_shift_bottle_count ENABLE ROW LEVEL SECURITY;

ALTER TABLE bar_shift_bottle_count FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_bar_shift_bottle_count_tenant ON bar_shift_bottle_count;

CREATE POLICY rls_bar_shift_bottle_count_tenant ON bar_shift_bottle_count
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_requisition_header ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_requisition_header FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_requisition_header_tenant ON wms_requisition_header;

CREATE POLICY rls_wms_requisition_header_tenant ON wms_requisition_header
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_rfq_bid_comparison ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_rfq_bid_comparison FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_rfq_bid_comparison_tenant ON wms_rfq_bid_comparison;

CREATE POLICY rls_wms_rfq_bid_comparison_tenant ON wms_rfq_bid_comparison
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_purchase_order ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_purchase_order FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_purchase_order_tenant ON wms_purchase_order;

CREATE POLICY rls_wms_purchase_order_tenant ON wms_purchase_order
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_blind_receiving_slip ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_blind_receiving_slip FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_blind_receiving_slip_tenant ON wms_blind_receiving_slip;

CREATE POLICY rls_wms_blind_receiving_slip_tenant ON wms_blind_receiving_slip
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_three_way_match_voucher ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_three_way_match_voucher FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_three_way_match_voucher_tenant ON wms_three_way_match_voucher;

CREATE POLICY rls_wms_three_way_match_voucher_tenant ON wms_three_way_match_voucher
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE wms_stock_movement_ledger ENABLE ROW LEVEL SECURITY;

ALTER TABLE wms_stock_movement_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_wms_stock_movement_ledger_tenant ON wms_stock_movement_ledger;

CREATE POLICY rls_wms_stock_movement_ledger_tenant ON wms_stock_movement_ledger
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE stewarding_oe_breakage_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE stewarding_oe_breakage_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_stewarding_oe_breakage_log_tenant ON stewarding_oe_breakage_log;

CREATE POLICY rls_stewarding_oe_breakage_log_tenant ON stewarding_oe_breakage_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_cabin_resource ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_cabin_resource FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_cabin_resource_tenant ON spa_cabin_resource;

CREATE POLICY rls_spa_cabin_resource_tenant ON spa_cabin_resource
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_service_menu_item ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_service_menu_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_service_menu_item_tenant ON spa_service_menu_item;

CREATE POLICY rls_spa_service_menu_item_tenant ON spa_service_menu_item
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_local_membership_contract ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_local_membership_contract FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_local_membership_contract_tenant ON spa_local_membership_contract;

CREATE POLICY rls_spa_local_membership_contract_tenant ON spa_local_membership_contract
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_therapist_roster ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_therapist_roster FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_therapist_roster_tenant ON spa_therapist_roster;

CREATE POLICY rls_spa_therapist_roster_tenant ON spa_therapist_roster
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_appointment_booking ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_appointment_booking FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_appointment_booking_tenant ON spa_appointment_booking;

CREATE POLICY rls_spa_appointment_booking_tenant ON spa_appointment_booking
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_booking_therapist_lock ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_booking_therapist_lock FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_booking_therapist_lock_tenant ON spa_booking_therapist_lock;

CREATE POLICY rls_spa_booking_therapist_lock_tenant ON spa_booking_therapist_lock
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_booking_equipment_lock ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_booking_equipment_lock FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_booking_equipment_lock_tenant ON spa_booking_equipment_lock;

CREATE POLICY rls_spa_booking_equipment_lock_tenant ON spa_booking_equipment_lock
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE geothermal_refill_slot_token ENABLE ROW LEVEL SECURITY;

ALTER TABLE geothermal_refill_slot_token FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_geothermal_refill_slot_token_tenant ON geothermal_refill_slot_token;

CREATE POLICY rls_geothermal_refill_slot_token_tenant ON geothermal_refill_slot_token
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE spa_locker_towel_custody ENABLE ROW LEVEL SECURITY;

ALTER TABLE spa_locker_towel_custody FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_locker_towel_custody_tenant ON spa_locker_towel_custody;

CREATE POLICY rls_spa_locker_towel_custody_tenant ON spa_locker_towel_custody
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE pool_thermal_water_quality_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE pool_thermal_water_quality_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pool_thermal_water_quality_log_tenant ON pool_thermal_water_quality_log;

CREATE POLICY rls_pool_thermal_water_quality_log_tenant ON pool_thermal_water_quality_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE gender_zone_transition_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE gender_zone_transition_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_gender_zone_transition_log_tenant ON gender_zone_transition_log;

CREATE POLICY rls_gender_zone_transition_log_tenant ON gender_zone_transition_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE ftr_clinical_cure_session ENABLE ROW LEVEL SECURITY;

ALTER TABLE ftr_clinical_cure_session FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ftr_clinical_cure_session_tenant ON ftr_clinical_cure_session;

CREATE POLICY rls_ftr_clinical_cure_session_tenant ON ftr_clinical_cure_session
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE health_tourism_exemption_dossier ENABLE ROW LEVEL SECURITY;

ALTER TABLE health_tourism_exemption_dossier FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_health_tourism_exemption_dossier_tenant ON health_tourism_exemption_dossier;

CREATE POLICY rls_health_tourism_exemption_dossier_tenant ON health_tourism_exemption_dossier
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE medical_insurance_gop_guarantee ENABLE ROW LEVEL SECURITY;

ALTER TABLE medical_insurance_gop_guarantee FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_medical_insurance_gop_guarantee_tenant ON medical_insurance_gop_guarantee;

CREATE POLICY rls_medical_insurance_gop_guarantee_tenant ON medical_insurance_gop_guarantee
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE kids_club_custody_session ENABLE ROW LEVEL SECURITY;

ALTER TABLE kids_club_custody_session FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_kids_club_custody_session_tenant ON kids_club_custody_session;

CREATE POLICY rls_kids_club_custody_session_tenant ON kids_club_custody_session
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE activity_risk_waiver_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE activity_risk_waiver_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_activity_risk_waiver_log_tenant ON activity_risk_waiver_log;

CREATE POLICY rls_activity_risk_waiver_log_tenant ON activity_risk_waiver_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE recreation_rental_and_cabana_booking ENABLE ROW LEVEL SECURITY;

ALTER TABLE recreation_rental_and_cabana_booking FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_recreation_rental_and_cabana_booking_tenant ON recreation_rental_and_cabana_booking;

CREATE POLICY rls_recreation_rental_and_cabana_booking_tenant ON recreation_rental_and_cabana_booking
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hk_room_cleaning_task ENABLE ROW LEVEL SECURITY;

ALTER TABLE hk_room_cleaning_task FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hk_room_cleaning_task_tenant ON hk_room_cleaning_task;

CREATE POLICY rls_hk_room_cleaning_task_tenant ON hk_room_cleaning_task
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hk_demirbas_and_loan_custody ENABLE ROW LEVEL SECURITY;

ALTER TABLE hk_demirbas_and_loan_custody FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hk_demirbas_and_loan_custody_tenant ON hk_demirbas_and_loan_custody;

CREATE POLICY rls_hk_demirbas_and_loan_custody_tenant ON hk_demirbas_and_loan_custody
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE laundry_batch_and_valet_order ENABLE ROW LEVEL SECURITY;

ALTER TABLE laundry_batch_and_valet_order FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_laundry_batch_and_valet_order_tenant ON laundry_batch_and_valet_order;

CREATE POLICY rls_laundry_batch_and_valet_order_tenant ON laundry_batch_and_valet_order
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE cmms_engineering_work_order ENABLE ROW LEVEL SECURITY;

ALTER TABLE cmms_engineering_work_order FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cmms_engineering_work_order_tenant ON cmms_engineering_work_order;

CREATE POLICY rls_cmms_engineering_work_order_tenant ON cmms_engineering_work_order
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE engineering_legionella_and_energy_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE engineering_legionella_and_energy_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_engineering_legionella_and_energy_log_tenant ON engineering_legionella_and_energy_log;

CREATE POLICY rls_engineering_legionella_and_energy_log_tenant ON engineering_legionella_and_energy_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE utility_sub_meter_reading ENABLE ROW LEVEL SECURITY;

ALTER TABLE utility_sub_meter_reading FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_utility_sub_meter_reading_tenant ON utility_sub_meter_reading;

CREATE POLICY rls_utility_sub_meter_reading_tenant ON utility_sub_meter_reading
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE security_incident_and_patrol_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE security_incident_and_patrol_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_security_incident_and_patrol_log_tenant ON security_incident_and_patrol_log;

CREATE POLICY rls_security_incident_and_patrol_log_tenant ON security_incident_and_patrol_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE safe_deposit_box_custody ENABLE ROW LEVEL SECURITY;

ALTER TABLE safe_deposit_box_custody FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_safe_deposit_box_custody_tenant ON safe_deposit_box_custody;

CREATE POLICY rls_safe_deposit_box_custody_tenant ON safe_deposit_box_custody
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE main_gate_access_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE main_gate_access_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_main_gate_access_log_tenant ON main_gate_access_log;

CREATE POLICY rls_main_gate_access_log_tenant ON main_gate_access_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE master_key_custody_audit ENABLE ROW LEVEL SECURITY;

ALTER TABLE master_key_custody_audit FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_master_key_custody_audit_tenant ON master_key_custody_audit;

CREATE POLICY rls_master_key_custody_audit_tenant ON master_key_custody_audit
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE infirmary_and_muster_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE infirmary_and_muster_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_infirmary_and_muster_log_tenant ON infirmary_and_muster_log;

CREATE POLICY rls_infirmary_and_muster_log_tenant ON infirmary_and_muster_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE gift_card_stored_value_voucher ENABLE ROW LEVEL SECURITY;

ALTER TABLE gift_card_stored_value_voucher FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_gift_card_stored_value_voucher_tenant ON gift_card_stored_value_voucher;

CREATE POLICY rls_gift_card_stored_value_voucher_tenant ON gift_card_stored_value_voucher
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE outbound_iys_message_dispatch_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE outbound_iys_message_dispatch_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_outbound_iys_message_dispatch_log_tenant ON outbound_iys_message_dispatch_log;

CREATE POLICY rls_outbound_iys_message_dispatch_log_tenant ON outbound_iys_message_dispatch_log
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_employee_operational_card ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_employee_operational_card FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_employee_operational_card_tenant ON hr_employee_operational_card;

CREATE POLICY rls_hr_employee_operational_card_tenant ON hr_employee_operational_card
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_shift_roster_assignment ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_shift_roster_assignment FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_shift_roster_assignment_tenant ON hr_shift_roster_assignment;

CREATE POLICY rls_hr_shift_roster_assignment_tenant ON hr_shift_roster_assignment
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_pdks_attendance_punch ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_pdks_attendance_punch FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_pdks_attendance_punch_tenant ON hr_pdks_attendance_punch;

CREATE POLICY rls_hr_pdks_attendance_punch_tenant ON hr_pdks_attendance_punch
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_leave_accrual_and_request ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_leave_accrual_and_request FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_leave_accrual_and_request_tenant ON hr_leave_accrual_and_request;

CREATE POLICY rls_hr_leave_accrual_and_request_tenant ON hr_leave_accrual_and_request
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_lojman_bed_assignment ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_lojman_bed_assignment FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_lojman_bed_assignment_tenant ON hr_lojman_bed_assignment;

CREATE POLICY rls_hr_lojman_bed_assignment_tenant ON hr_lojman_bed_assignment
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_isg_safety_certificate ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_isg_safety_certificate FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_isg_safety_certificate_tenant ON hr_isg_safety_certificate;

CREATE POLICY rls_hr_isg_safety_certificate_tenant ON hr_isg_safety_certificate
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE hr_variable_earning_export_line ENABLE ROW LEVEL SECURITY;

ALTER TABLE hr_variable_earning_export_line FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hr_variable_earning_export_line_tenant ON hr_variable_earning_export_line;

CREATE POLICY rls_hr_variable_earning_export_line_tenant ON hr_variable_earning_export_line
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE OR REPLACE FUNCTION stage_ai_action_proposal(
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
$$;

GRANT EXECUTE ON FUNCTION stage_ai_action_proposal(
    UUID, UUID, UUID, VARCHAR, VARCHAR, VARCHAR, VARCHAR, VARCHAR, CHAR(64), JSONB, NUMERIC(18, 2), TEXT, UUID, TIMESTAMPTZ
) TO ai_stage_writer;

CREATE OR REPLACE VIEW ai_ro_fd_arrival_readiness
WITH (security_barrier = true) AS
SELECT unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, is_wheelchair_accessible, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at
FROM physical_unit
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fd_arrival_readiness OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fd_arrival_readiness TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fd_available_clean_units
WITH (security_barrier = true) AS
SELECT unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, kale_lock_is_online, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at
FROM physical_unit
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fd_available_clean_units OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fd_available_clean_units TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fd_kbs_outbox_masked
WITH (security_barrier = true) AS
SELECT id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date, '***MASKED_PII***'::text AS masked_guest_identity, created_at
FROM reservation_stay_occupant
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fd_kbs_outbox_masked OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fd_kbs_outbox_masked TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fd_folio_summary
WITH (security_barrier = true) AS
SELECT folio_window_id AS id, tenant_id, seller_vkn_id, reservation_id, window_number, window_purpose, payer_profile_id, payer_cari_id, window_status, md5(folio_window_id::text) AS record_fingerprint, NOW() AS created_at
FROM folio_window
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fd_folio_summary OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fd_folio_summary TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_gx_active_requests
WITH (security_barrier = true) AS
SELECT request_id AS id, tenant_id, seller_vkn_id, reservation_id, unit_id, source_channel, request_category, '***MASKED_PII_REQUEST***'::text AS masked_description, linked_hk_task_id, linked_cmms_wo_id, sla_due_at, request_status, md5(request_id::text) AS record_fingerprint, NOW() AS created_at
FROM guest_concierge_request
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_gx_active_requests OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_gx_active_requests TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_hk_turnover_velocity
WITH (security_barrier = true) AS
SELECT hk_task_id AS id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id, task_type, effort_credits, queue_position_order, task_status, queued_at, clean_started_at, clean_done_at, inspected_at, md5(hk_task_id::text) AS record_fingerprint, queued_at AS created_at
FROM hk_room_cleaning_task
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_hk_turnover_velocity OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_hk_turnover_velocity TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_hk_pantry_linen_stock
WITH (security_barrier = true) AS
SELECT lot_id AS id, tenant_id, seller_vkn_id, depot_id, sku_id, vendor_brand_name, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost, md5(lot_id::text) AS record_fingerprint, NOW() AS created_at
FROM wms_depot_physical_lot
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_hk_pantry_linen_stock OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_hk_pantry_linen_stock TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_hk_inspection_queue
WITH (security_barrier = true) AS
SELECT hk_task_id AS id, tenant_id, seller_vkn_id, unit_id, business_date, assigned_attendant_id, task_type, task_status, inspector_requested_at, inspected_at, md5(hk_task_id::text) AS record_fingerprint, queued_at AS created_at
FROM hk_room_cleaning_task
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_hk_inspection_queue OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_hk_inspection_queue TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_hk_demirbas_audit
WITH (security_barrier = true) AS
SELECT audit_custody_id AS id, tenant_id, seller_vkn_id, unit_id, reservation_id, record_type, loan_item_barcode, cleared_at, md5(audit_custody_id::text) AS record_fingerprint, NOW() AS created_at
FROM hk_demirbas_and_loan_custody
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_hk_demirbas_audit OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_hk_demirbas_audit TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_spa_family_suites_timeline
WITH (security_barrier = true) AS
SELECT cabin_id AS id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, capability_tags, aile_banyosu_state, pull_cord_tested_ok, md5(cabin_id::text) AS record_fingerprint, NOW() AS created_at
FROM spa_cabin_resource
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_spa_family_suites_timeline OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_spa_family_suites_timeline TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_spa_pool_telemetry
WITH (security_barrier = true) AS
SELECT water_log_id AS id, tenant_id, seller_vkn_id, basin_code, basin_regime_type, water_temp_celsius, ph_value, free_chlorine_ppm, thermal_flow_m3_per_hr, tested_by_user_id, tested_at, md5(water_log_id::text) AS record_fingerprint, tested_at AS created_at
FROM pool_thermal_water_quality_log
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_spa_pool_telemetry OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_spa_pool_telemetry TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_spa_towel_wristband_balance
WITH (security_barrier = true) AS
SELECT custody_id AS id, tenant_id, seller_vkn_id, stay_id, holder_profile_id, locker_number, towels_issued_open, bathrobes_issued_open, md5(custody_id::text) AS record_fingerprint, NOW() AS created_at
FROM spa_locker_towel_custody
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_spa_towel_wristband_balance OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_spa_towel_wristband_balance TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_clinic_13l_checklist_status
WITH (security_barrier = true) AS
SELECT dossier_id AS id, tenant_id, seller_vkn_id, folio_window_id, clinic_vkn_id, citizenship_country, holds_tr_ykn_residence, days_in_tr_last_365d, '***MASKED_PASSPORT***'::text AS masked_passport_no, licensed_clinic_premise, service_class, gib_exemption_code, physician_approved_by, auditor_approved_by, md5(dossier_id::text) AS record_fingerprint, NOW() AS created_at
FROM health_tourism_exemption_dossier
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_clinic_13l_checklist_status OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_clinic_13l_checklist_status TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fb_buffet_live_pacing
WITH (security_barrier = true) AS
SELECT pan_log_id AS id, tenant_id, seller_vkn_id, profit_center_id, business_date, meal_period, recipe_id, gn_pans_issued_qty, issued_weight_kg, usable_chiller_return_kg, discarded_waste_kg, md5(pan_log_id::text) AS record_fingerprint, NOW() AS created_at
FROM buffet_pan_replenishment_log
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fb_buffet_live_pacing OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fb_buffet_live_pacing TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_wms_fefo_expiry_radar
WITH (security_barrier = true) AS
SELECT lot_id AS id, tenant_id, seller_vkn_id, depot_id, sku_id, vendor_brand_name, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost, md5(lot_id::text) AS record_fingerprint, NOW() AS created_at
FROM wms_depot_physical_lot
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_wms_fefo_expiry_radar OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_wms_fefo_expiry_radar TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fb_kds_station_telemetry
WITH (security_barrier = true) AS
SELECT check_line_id AS id, tenant_id, seller_vkn_id, kds_station_code, kds_status, fired_at, bumped_ready_at, expo_ready_at, table_delivered_at, delivered_at, expo_acknowledged_by, md5(check_line_id::text) AS record_fingerprint, fired_at AS created_at
FROM pos_kds_ticket_state
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fb_kds_station_telemetry OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fb_kds_station_telemetry TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_wms_cost_variance
WITH (security_barrier = true) AS
SELECT movement_id AS id, tenant_id, seller_vkn_id, lot_id, sku_id, movement_type, qty_delta_stock_uom, weighted_avg_unit_cost, occurred_at, md5(movement_id::text) AS record_fingerprint, occurred_at AS created_at
FROM wms_stock_movement_ledger
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_wms_cost_variance OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_wms_cost_variance TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_wms_three_way_exceptions
WITH (security_barrier = true) AS
SELECT match_id AS id, tenant_id, seller_vkn_id, po_id, receiving_id, supplier_e_fatura_ettn, qty_variance_pct, price_variance_try, match_status, logo_ext_ref_uid, md5(match_id::text) AS record_fingerprint, NOW() AS created_at
FROM wms_three_way_match_voucher
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_wms_three_way_exceptions OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_wms_three_way_exceptions TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_ts_unsold_inventory
WITH (security_barrier = true) AS
SELECT calendar_period_id AS id, tenant_id, seller_vkn_id, block_id, calendar_year, annual_period_no, period_start_date, period_end_date, period_nights, season_band, is_annual_bakim_period, club_points_valuation, md5(calendar_period_id::text) AS record_fingerprint, NOW() AS created_at
FROM ts_period_calendar_master
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_ts_unsold_inventory OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_ts_unsold_inventory TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_ts_cooling_off_tracker
WITH (security_barrier = true) AS
SELECT ts_contract_id AS id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id, annual_period_no, period_nights, total_contract_price, signed_at, cooling_off_ends_at, estate_escrow_hold, contract_status, md5(ts_contract_id::text) AS record_fingerprint, signed_at AS created_at
FROM timeshare_deed_contract
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_ts_cooling_off_tracker OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_ts_cooling_off_tracker TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_ts_tour_funnel_metrics
WITH (security_barrier = true) AS
SELECT tour_id AS id, tenant_id, seller_vkn_id, prospect_profile_id, opc_agent_user_id, assigned_sales_rep_id, closing_to_manager_id, tour_table_no, tour_status, gift_ikram_cost_try, soft_hold_expires_at, created_at, md5(tour_id::text) AS record_fingerprint
FROM ts_opc_lead_tour
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_ts_tour_funnel_metrics OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_ts_tour_funnel_metrics TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_ts_arriving_delinquent_units
WITH (security_barrier = true) AS
SELECT aidat_id AS id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date, principal_amount_try, paid_principal_try, simple_delay_comp_try, settlement_source, fiscal_doc_id, md5(aidat_id::text) AS record_fingerprint, NOW() AS created_at
FROM hoa_aidat_installment_accrual
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_ts_arriving_delinquent_units OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_ts_arriving_delinquent_units TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_tech_legionella_and_loops
WITH (security_barrier = true) AS
SELECT eng_log_id AS id, tenant_id, seller_vkn_id, business_date, loop_type, boiler_or_source_temp_c, return_loop_temp_c, lab_legionella_cfu_l, electricity_kwh, geothermal_intake_m3, sorted_waste_kg, md5(eng_log_id::text) AS record_fingerprint, NOW() AS created_at
FROM engineering_legionella_and_energy_log
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_tech_legionella_and_loops OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_tech_legionella_and_loops TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_tech_ooo_displacement
WITH (security_barrier = true) AS
SELECT unit_id AS id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, category_id, fo_occupancy_status, hk_condition_status, connecting_door_bolted, is_wheelchair_accessible, md5(unit_id::text) AS record_fingerprint, NOW() AS created_at
FROM physical_unit
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_tech_ooo_displacement OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_tech_ooo_displacement TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_tech_work_order_history
WITH (security_barrier = true) AS
SELECT wo_id AS id, tenant_id, seller_vkn_id, unit_id, asset_qr_code, wo_priority, hold_classification, ptw_permit_type, assigned_tech_user_id, wo_status, spawned_post_repair_hk, md5(wo_id::text) AS record_fingerprint, NOW() AS created_at
FROM cmms_engineering_work_order
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_tech_work_order_history OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_tech_work_order_history TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fin_outbox_status
WITH (security_barrier = true) AS
SELECT outbox_id AS id, tenant_id, seller_vkn_id, target_system, idempotency_key, delivery_status, retry_count, next_retry_at, '***MASKED_ERROR_DETAIL***'::text AS last_error_detail, created_at, md5(outbox_id::text) AS record_fingerprint
FROM integration_transactional_outbox
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fin_outbox_status OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fin_outbox_status TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fin_pos_bank_recon
WITH (security_barrier = true) AS
SELECT pos_trx_id AS id, tenant_id, seller_vkn_id, folio_entry_id, bank_terminal_id, gross_swipe_amt_try, mdr_commission_pct, expected_valor_date, chargeback_case_status, md5(pos_trx_id::text) AS record_fingerprint, NOW() AS created_at
FROM bank_pos_valor_settlement
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fin_pos_bank_recon OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fin_pos_bank_recon TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fin_void_comp_audit
WITH (security_barrier = true) AS
SELECT check_line_id AS id, tenant_id, seller_vkn_id, pos_check_id, plu_id, seat_no, course_no, quantity, unit_price_try, net_payable_try, void_classification, void_reason_code, void_authorizer_id, created_at, md5(check_line_id::text) AS record_fingerprint
FROM pos_check_line
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fin_void_comp_audit OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fin_void_comp_audit TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fin_senet_cashflow_forecast
WITH (security_barrier = true) AS
SELECT senet_id AS id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, note_legal_form, due_date, amount_try, collection_bank_branch, custody_status, md5(senet_id::text) AS record_fingerprint, NOW() AS created_at
FROM promissory_senet_note
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fin_senet_cashflow_forecast OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fin_senet_cashflow_forecast TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fin_audit_hash_integrity
WITH (security_barrier = true) AS
SELECT event_uuid AS id, tenant_id, seller_vkn_id, origin_node, shard_id, shard_seq_no, occurred_at, business_date, actor_user_id, department_code, action_type, aggregate_type, aggregate_id, reason_code, prev_event_sha256, event_sha256, md5(event_uuid::text) AS record_fingerprint, occurred_at AS created_at
FROM audit_trail_events
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fin_audit_hash_integrity OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fin_audit_hash_integrity TO ai_copilot_ro;

CREATE OR REPLACE VIEW ai_ro_fb_pos_check_summary
WITH (security_barrier = true) AS
SELECT pos_check_id AS id, tenant_id, seller_vkn_id, profit_center_id, table_id, waiter_user_id, stay_id, folio_window_id, business_date, opened_at, closed_at, guest_cover_count, settlement_tender, ikram_target_dept_no, voluntary_tip_amt_try, md5(pos_check_id::text) AS record_fingerprint, opened_at AS created_at
FROM pos_check_header
WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  AND (seller_vkn_id IS NULL OR seller_vkn_id = ANY(string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]));

DO $$ BEGIN
  ALTER VIEW ai_ro_fb_pos_check_summary OWNER TO ai_view_definer;
EXCEPTION WHEN insufficient_privilege THEN
  NULL;
END $$;

GRANT SELECT ON ai_ro_fb_pos_check_summary TO ai_copilot_ro;

CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;

CREATE TABLE IF NOT EXISTS panoptesh_runtime.fact_godview_state_1m (
  tenant_id            TEXT NOT NULL,
  snapshot_minute      TIMESTAMPTZ NOT NULL,
  wan_partition_active BOOLEAN NOT NULL DEFAULT FALSE,
  is_reconstructed     BOOLEAN NOT NULL DEFAULT FALSE,
  cdc_lsn_version      BIGINT NOT NULL,
  widget_payloads_gz   TEXT NOT NULL,
  PRIMARY KEY (tenant_id, snapshot_minute)
);

CREATE MATERIALIZED VIEW IF NOT EXISTS panoptesh_runtime.mv_godview_property_15m_rollup AS
SELECT
  tenant_id,
  date_trunc('hour', snapshot_minute) + floor(extract(minute FROM snapshot_minute) / 15) * interval '15 minutes' AS rollup_15m,
  BOOL_OR(wan_partition_active) AS wan_partition_active,
  BOOL_OR(is_reconstructed) AS is_reconstructed,
  MAX(cdc_lsn_version) AS max_cdc_lsn,
  (ARRAY_AGG(widget_payloads_gz ORDER BY snapshot_minute DESC))[1] AS latest_widget_payloads_gz
FROM panoptesh_runtime.fact_godview_state_1m
GROUP BY 1, 2
WITH DATA;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_godview_property_15m_rollup_pk ON panoptesh_runtime.mv_godview_property_15m_rollup (tenant_id, rollup_15m);

REVOKE ALL ON SCHEMA panoptesh_runtime FROM PUBLIC, ai_copilot_ro, ai_stage_writer, metric_eval_ro;

CREATE TABLE IF NOT EXISTS public.gib_taxpayer_registry (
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
);

CREATE INDEX IF NOT EXISTS idx_gib_taxpayer_registry_lookup
  ON public.gib_taxpayer_registry (tenant_id, vkn_or_tckn);

ALTER TABLE public.gib_taxpayer_registry ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.gib_taxpayer_registry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_gib_taxpayer_registry_tenant ON public.gib_taxpayer_registry;

CREATE POLICY rls_gib_taxpayer_registry_tenant ON public.gib_taxpayer_registry
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.gib_taxpayer_registry TO app_user;
  END IF;
END $$;

ALTER TABLE IF EXISTS public.system_integration_credential
  ADD COLUMN IF NOT EXISTS metadata_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.integration_transactional_outbox
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_integration_outbox_inflight_locked
  ON public.integration_transactional_outbox (tenant_id, delivery_status, locked_at);