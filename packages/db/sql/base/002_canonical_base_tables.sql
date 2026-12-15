CREATE TABLE IF NOT EXISTS "resort_tenant_campus" (
  "tenant_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "seller_vkn_id" UUID,
  "campus_code" VARCHAR(24) NOT NULL UNIQUE,
  "campus_name" TEXT NOT NULL,
  "current_business_date" DATE NOT NULL,
  "night_audit_cutoff_time" TIME(6) NOT NULL DEFAULT '03:00:00'::time,
  "default_currency" CHAR(3) NOT NULL DEFAULT 'TRY',
  "early_departure_penalty_kdv_pct" NUMERIC(5, 2),
  "kvkk_art9_cross_border_notice_url" TEXT,
  "kvkk_art9_hosting_region" VARCHAR(32),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "legal_entity_vkn" (
  "vkn_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "vkn_tax_number" VARCHAR(11) NOT NULL,
  "legal_title" TEXT NOT NULL,
  "tax_office_name" TEXT NOT NULL,
  "mersis_no" VARCHAR(20),
  "entity_role" VARCHAR(32) NOT NULL,
  "hoa_fiscal_mode" VARCHAR(32),
  "health_tourism_cert_no" VARCHAR(64),
  "logo_company_nr" SMALLINT NOT NULL,
  "logo_period_nr" SMALLINT NOT NULL,
  "e_defter_locked_until" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_id", "vkn_tax_number")
);

CREATE TABLE IF NOT EXISTS "profit_center_facility" (
  "profit_center_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "facility_code" VARCHAR(24) NOT NULL,
  "facility_name_tr" TEXT NOT NULL,
  "department_no" SMALLINT NOT NULL,
  "usali_schedule_code" VARCHAR(16) NOT NULL,
  "logo_cost_center_code" VARCHAR(32) NOT NULL,
  "scheduling_engine_mode" VARCHAR(16) NOT NULL DEFAULT 'NONE',
  "e_adisyon_obligated" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "facility_code")
);

CREATE TABLE IF NOT EXISTS "fiscal_series_registry" (
  "series_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "vkn_id" UUID NOT NULL,
  "document_type" VARCHAR(24) NOT NULL,
  "emitter_channel" VARCHAR(16) NOT NULL,
  "series_prefix" CHAR(3) NOT NULL,
  "fiscal_year" SMALLINT NOT NULL,
  "last_assigned_seq" BIGINT NOT NULL DEFAULT 0,
  UNIQUE ("vkn_id", "document_type", "series_prefix", "fiscal_year")
);

CREATE TABLE IF NOT EXISTS "admin_policy_toggles" (
  "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "policy_code" VARCHAR(64) NOT NULL,
  "policy_tier" VARCHAR(24) NOT NULL,
  "enforcement_mode" VARCHAR(32) NOT NULL,
  "threshold_numeric" NUMERIC(18, 4),
  "action_payload_jsonb" JSONB NOT NULL,
  "updated_by_user_id" UUID NOT NULL,
  "legal_2fa_approval_id" UUID,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("tenant_id", "policy_code")
);

CREATE TABLE IF NOT EXISTS "statutory_tax_rate_schedule" (
  "tax_schedule_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "tax_type_code" VARCHAR(32) NOT NULL,
  "rate_percent" NUMERIC(8, 4) NOT NULL,
  "gib_exemption_code" VARCHAR(16),
  "effective_from" DATE NOT NULL,
  "effective_to" DATE,
  "presidential_decree_ref" TEXT
);

CREATE TABLE IF NOT EXISTS "iam_staff_user" (
  "user_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID,
  "username" VARCHAR(64) NOT NULL,
  "full_name" TEXT NOT NULL,
  "role_code" VARCHAR(48) NOT NULL,
  "department_no" SMALLINT NOT NULL,
  "password_argon2_hash" TEXT,
  "terminal_quick_pin_hash" TEXT,
  "mifare_badge_uid_hex" VARCHAR(32),
  "supervisor_override_cap" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "allowed_vkn_ids" UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  "is_readonly_ymm_auditor" BOOLEAN NOT NULL DEFAULT FALSE,
  "auditor_access_until" TIMESTAMPTZ(6),
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "username"),
  UNIQUE ("tenant_id", "mifare_badge_uid_hex")
);

CREATE TABLE IF NOT EXISTS "maker_checker_approval_request" (
  "approval_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "screen_code" VARCHAR(16) NOT NULL,
  "action_code" VARCHAR(32) NOT NULL,
  "target_aggregate_type" VARCHAR(32) NOT NULL,
  "target_aggregate_id" UUID NOT NULL,
  "maker_user_id" UUID NOT NULL,
  "maker_reason_code" VARCHAR(32) NOT NULL,
  "maker_notes" TEXT,
  "financial_impact_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "before_state_jsonb" JSONB NOT NULL,
  "proposed_after_jsonb" JSONB NOT NULL,
  "approval_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "decided_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "master_reason_code" (
  "reason_code" VARCHAR(32) PRIMARY KEY,
  "tenant_id" UUID NOT NULL,
  "reason_category" VARCHAR(24) NOT NULL,
  "description_tr" TEXT NOT NULL,
  "requires_photo_evidence" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "reason_code")
);

CREATE TABLE IF NOT EXISTS "subject_encryption_keys" (
  "profile_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "key_algorithm" VARCHAR(24) NOT NULL DEFAULT 'AES-256-GCM',
  "encrypted_dek" BYTEA,
  "shredded_at" TIMESTAMPTZ(6),
  "shred_reason_dsar_id" UUID
);

CREATE TABLE IF NOT EXISTS "audit_trail_events" (
  "event_uuid" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "origin_node" VARCHAR(16) NOT NULL,
  "shard_id" SMALLINT NOT NULL,
  "shard_seq_no" BIGINT NOT NULL,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "business_date" DATE NOT NULL,
  "actor_user_id" UUID NOT NULL,
  "supervisor_authorizer" UUID,
  "department_code" VARCHAR(8) NOT NULL,
  "screen_code" VARCHAR(16) NOT NULL,
  "action_type" VARCHAR(32) NOT NULL,
  "aggregate_type" VARCHAR(32) NOT NULL,
  "aggregate_id" UUID NOT NULL,
  "subject_profile_id" UUID,
  "public_diff_jsonb" JSONB NOT NULL,
  "encrypted_pii_payload" BYTEA,
  "reason_code" VARCHAR(32),
  "prev_event_sha256" CHAR(64) NOT NULL,
  "event_sha256" CHAR(64) NOT NULL,
  UNIQUE ("tenant_id", "origin_node", "shard_id", "shard_seq_no")
);

CREATE TABLE IF NOT EXISTS "registered_shift_terminal" (
  "terminal_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "terminal_code" VARCHAR(32) NOT NULL,
  "profit_center_id" UUID,
  "mtls_cert_thumbprint" CHAR(64) NOT NULL UNIQUE,
  "paired_gmp3_okc_ip" VARCHAR(45),
  "paired_gmp3_serial_no" VARCHAR(32),
  "has_local_usb_kale_enc" BOOLEAN NOT NULL DEFAULT FALSE,
  "has_local_usb_ocr_scan" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "terminal_code")
);

CREATE TABLE IF NOT EXISTS "maker_checker_delegation_rule" (
  "delegation_rule_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "primary_approver_role" VARCHAR(48) NOT NULL,
  "delegate_approver_role" VARCHAR(48) NOT NULL DEFAULT 'NIGHT_MANAGER',
  "window_start_time" TIME(6) NOT NULL DEFAULT '23:00:00'::time,
  "window_end_time" TIME(6) NOT NULL DEFAULT '07:00:00'::time,
  "max_delegated_limit_try" NUMERIC(18, 2) NOT NULL DEFAULT 50000.00,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS "shift_handover_logbook" (
  "handover_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "department_no" SMALLINT NOT NULL,
  "business_date" DATE NOT NULL,
  "shift_code" VARCHAR(16) NOT NULL,
  "outgoing_user_id" UUID NOT NULL,
  "incoming_user_id" UUID,
  "pinned_vip_notes" TEXT,
  "open_incident_refs" UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  "signed_off_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "internal_domain_events" (
  "event_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "event_name" VARCHAR(64) NOT NULL,
  "aggregate_type" VARCHAR(32) NOT NULL,
  "aggregate_id" UUID NOT NULL,
  "ws_channel_topic" VARCHAR(64) NOT NULL,
  "payload_jsonb" JSONB NOT NULL,
  "published_to_ws" BOOLEAN NOT NULL DEFAULT FALSE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "metric_definition" (
  "metric_key" VARCHAR(64) NOT NULL,
  "tenant_id" UUID,
  "tenant_scope_key" UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  "display_name_i18n_key" VARCHAR(128) NOT NULL,
  "unit_code" VARCHAR(24) NOT NULL,
  "grain_entity" VARCHAR(64) NOT NULL,
  "required_permission_key" VARCHAR(64) NOT NULL,
  "active_version_no" INTEGER NOT NULL DEFAULT 1,
  "pg_sql_ast_template" TEXT NOT NULL,
  "ch_sql_ast_template" TEXT,
  "signature_ed25519_hex" CHAR(128) NOT NULL,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("tenant_scope_key", "metric_key"),
  UNIQUE ("tenant_id", "metric_key")
);

CREATE TABLE IF NOT EXISTS "metric_definition_version" (
  "metric_version_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "tenant_scope_key" UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
  "metric_key" VARCHAR(64) NOT NULL,
  "version_no" INTEGER NOT NULL,
  "pg_sql_ast_template" TEXT NOT NULL,
  "ch_sql_ast_template" TEXT,
  "author_user_id" UUID NOT NULL,
  "author_origin_plane" VARCHAR(16) NOT NULL DEFAULT 'CLOUD_HQ',
  "author_display_name" VARCHAR(128) NOT NULL,
  "maker_checker_ref_id" UUID,
  "change_note" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_scope_key", "metric_key", "version_no")
);

CREATE TABLE IF NOT EXISTS "ai_action_proposal" (
  "proposal_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "block_id" UUID,
  "source_layer" VARCHAR(24) NOT NULL,
  "tool_or_job_name" VARCHAR(64) NOT NULL,
  "target_department_code" VARCHAR(32) NOT NULL,
  "target_entity_type" VARCHAR(32) NOT NULL,
  "target_entity_code" VARCHAR(64) NOT NULL,
  "precondition_state_hash" CHAR(64) NOT NULL,
  "proposed_payload_jsonb" JSONB NOT NULL,
  "financial_impact_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "rationale_summary" TEXT NOT NULL,
  "requested_by_user_id" UUID,
  "approval_status" VARCHAR(28) NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL',
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "maker_checker_id" UUID,
  "executed_audit_event_id" UUID,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "ai_recommendation" (
  "recommendation_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "execution_origin" VARCHAR(24) NOT NULL,
  "model_id" VARCHAR(32) NOT NULL,
  "model_version" VARCHAR(32) NOT NULL,
  "target_department_code" VARCHAR(32) NOT NULL,
  "target_entity_type" VARCHAR(32) NOT NULL,
  "target_entity_code" VARCHAR(64) NOT NULL,
  "severity_priority" VARCHAR(16) NOT NULL,
  "confidence_score" NUMERIC(5, 4) NOT NULL,
  "expected_gain_try" NUMERIC(18, 2),
  "expected_gain_metric" VARCHAR(64),
  "delta_feature_summary" JSONB NOT NULL,
  "proposed_action_payload" JSONB NOT NULL,
  "quarantine_status" VARCHAR(32) NOT NULL DEFAULT 'QUARANTINED_PENDING_REVIEW',
  "converted_proposal_id" UUID,
  "reviewed_by_user_id" UUID,
  "reviewed_at" TIMESTAMPTZ(6),
  "realized_gain_try" NUMERIC(18, 2),
  "valid_until" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "structural_export_audit_log" (
  "export_id" VARCHAR(64) PRIMARY KEY,
  "tenant_id" UUID NOT NULL,
  "installation_id" VARCHAR(64) NOT NULL,
  "epoch_hmac_key_version" INTEGER NOT NULL,
  "schema_version" VARCHAR(16) NOT NULL,
  "total_records_count" INTEGER NOT NULL,
  "payload_line_count" INTEGER NOT NULL,
  "has_unregistered_fields" BOOLEAN NOT NULL DEFAULT FALSE,
  "prohibited_key_count" INTEGER NOT NULL DEFAULT 0,
  "violation_details_jsonb" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "canonical_payload_text" TEXT NOT NULL,
  "payload_sha256" CHAR(64) NOT NULL,
  "inspected_by_user_id" UUID,
  "inspected_at" TIMESTAMPTZ(6),
  "audit_event_uuid" UUID,
  "transmission_status" VARCHAR(24) NOT NULL DEFAULT 'STAGED_FOR_INSPECTION',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "external_ingest_source_config" (
  "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "source_key" VARCHAR(64) NOT NULL,
  "display_name" VARCHAR(128) NOT NULL,
  "endpoint_uri" TEXT NOT NULL,
  "credentials_vault_ref" VARCHAR(128),
  "source_kind" VARCHAR(32) NOT NULL,
  "poll_cadence" VARCHAR(24) NOT NULL DEFAULT 'HOURLY',
  "field_mapping_jsonb" JSONB NOT NULL,
  "high_water_mark_cursor" VARCHAR(128),
  "last_batch_sha256" CHAR(64),
  "is_enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("tenant_id", "source_key")
);

CREATE TABLE IF NOT EXISTS "commercial_margin_variance_snapshot" (
  "margin_snapshot_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "source_domain" VARCHAR(24) NOT NULL,
  "source_entity_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "contract_currency" CHAR(3) NOT NULL DEFAULT 'TRY',
  "fx_rate_quoted" NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
  "fx_rate_invoiced" NUMERIC(18, 6),
  "fx_rate_settled_or_mark" NUMERIC(18, 6),
  "is_fx_settled" BOOLEAN NOT NULL DEFAULT FALSE,
  "quoted_rev_net_try" NUMERIC(18, 2) NOT NULL,
  "quoted_cost_std_try" NUMERIC(18, 2) NOT NULL,
  "quoted_margin_try" NUMERIC(18, 2),
  "current_cost_std_try" NUMERIC(18, 2) NOT NULL,
  "current_margin_try" NUMERIC(18, 2),
  "realised_rev_ops_try" NUMERIC(18, 2) NOT NULL,
  "realised_cost_floor_try" NUMERIC(18, 2) NOT NULL,
  "realised_margin_ops_try" NUMERIC(18, 2),
  "delta_material_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "delta_yield_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "delta_labour_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "delta_utility_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "delta_commercial_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "delta_overhead_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "commercial_fx_drift_net_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "accounting_kur_farki_net_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "quality_dof_capa_case" (
  "dof_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "dof_code" VARCHAR(24) NOT NULL,
  "department_no" SMALLINT NOT NULL,
  "target_entity_type" VARCHAR(32) NOT NULL,
  "target_entity_id" UUID,
  "root_cause_hypothesis" TEXT NOT NULL,
  "corrective_action_plan" TEXT,
  "dof_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN_INVESTIGATION',
  "owner_user_id" UUID NOT NULL,
  "due_date" DATE NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_id", "dof_code")
);

CREATE TABLE IF NOT EXISTS "entity_collaboration_mention" (
  "comment_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "entity_type" VARCHAR(32) NOT NULL,
  "entity_id" UUID NOT NULL,
  "author_user_id" UUID NOT NULL,
  "mentioned_user_ids" UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  "frozen_godview_ts" TIMESTAMPTZ(6),
  "message_body_redacted" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "campus_building_block" (
  "block_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "block_code" VARCHAR(16) NOT NULL,
  "block_name" TEXT NOT NULL,
  "block_type" VARCHAR(24) NOT NULL,
  "default_changeover_day" SMALLINT,
  "kbs_authority_type" VARCHAR(20) NOT NULL DEFAULT 'JANDARMA',
  "kbs_tesis_kodu" VARCHAR(32),
  UNIQUE ("tenant_id", "block_code")
);

CREATE TABLE IF NOT EXISTS "unit_category" (
  "category_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "category_code" VARCHAR(24) NOT NULL,
  "category_name_tr" TEXT NOT NULL,
  "is_composite_parent" BOOLEAN NOT NULL DEFAULT FALSE,
  "base_occupancy_adults" SMALLINT NOT NULL DEFAULT 2,
  "max_adults" SMALLINT NOT NULL,
  "max_children" SMALLINT NOT NULL,
  "max_infants" SMALLINT NOT NULL DEFAULT 1,
  "hk_stayover_credits" NUMERIC(5, 2) NOT NULL DEFAULT 0.50,
  "hk_departure_credits" NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  "overbooking_buffer_qty" SMALLINT NOT NULL DEFAULT 0,
  "edge_offline_lease_pct" NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
  UNIQUE ("tenant_id", "category_code")
);

CREATE TABLE IF NOT EXISTS "physical_unit" (
  "unit_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "unit_number" VARCHAR(16) NOT NULL,
  "block_id" UUID NOT NULL,
  "floor_number" SMALLINT NOT NULL,
  "hk_section_code" VARCHAR(16) NOT NULL,
  "category_id" UUID NOT NULL,
  "changeover_weekday" SMALLINT,
  "kale_lock_door_addr" VARCHAR(32),
  "kale_lock_is_online" BOOLEAN NOT NULL DEFAULT FALSE,
  "fo_occupancy_status" VARCHAR(32) NOT NULL DEFAULT 'VACANT',
  "hk_condition_status" VARCHAR(32) NOT NULL DEFAULT 'INSPECTED',
  "connecting_door_bolted" BOOLEAN NOT NULL DEFAULT TRUE,
  "is_wheelchair_accessible" BOOLEAN NOT NULL DEFAULT FALSE,
  "wan_partition_lease_owner" VARCHAR(16) NOT NULL DEFAULT 'CLOUD',
  "tapu_ada_parsel_meta" JSONB,
  UNIQUE ("tenant_id", "unit_number")
);

CREATE TABLE IF NOT EXISTS "lock_off_dag_edge" (
  "tenant_id" UUID NOT NULL,
  "parent_unit_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "child_unit_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "connecting_door_id" VARCHAR(32) NOT NULL,
  PRIMARY KEY ("parent_unit_id", "child_unit_id")
);

CREATE TABLE IF NOT EXISTS "unit_inventory_day_lock" (
  "tenant_id" UUID NOT NULL,
  "unit_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stay_date" DATE NOT NULL,
  "origin_node" VARCHAR(16) NOT NULL DEFAULT 'EDGE',
  "lock_source" VARCHAR(32) NOT NULL,
  "reservation_id" UUID,
  "caused_by_unit_id" UUID,
  "inventory_seq_no" BIGINT NOT NULL,
  PRIMARY KEY ("unit_id", "stay_date")
);

CREATE TABLE IF NOT EXISTS "rms_demand_calendar_day" (
  "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "calendar_date" DATE NOT NULL,
  "season_band" VARCHAR(16) NOT NULL,
  "holiday_event_code" VARCHAR(32),
  "demand_weight_index" NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
  "is_changeover_wave_day" BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY ("tenant_id", "calendar_date")
);

CREATE TABLE IF NOT EXISTS "package_wrapper" (
  "package_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "package_code" VARCHAR(24) NOT NULL,
  "package_name_tr" TEXT NOT NULL,
  "allowance_rollover_mode" VARCHAR(24) NOT NULL DEFAULT 'DAILY_USE_OR_LOSE',
  "is_bundled_konaklama_base" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "package_code")
);

CREATE TABLE IF NOT EXISTS "package_allowance_split_line" (
  "split_line_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "package_id" UUID NOT NULL,
  "component_code" VARCHAR(32) NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "per_adult_daily_amt" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "per_child_daily_amt" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "kdv_rate_pct" NUMERIC(5, 2) NOT NULL,
  "logo_revenue_gl_code" VARCHAR(32) NOT NULL,
  "logo_breakage_gl_code" VARCHAR(32) NOT NULL
);

CREATE TABLE IF NOT EXISTS "cancellation_deposit_policy" (
  "policy_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "policy_code" VARCHAR(24) NOT NULL,
  "deposit_pct_at_booking" NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
  "balance_due_days_before" SMALLINT NOT NULL DEFAULT 14,
  "free_cancel_days_before" SMALLINT NOT NULL DEFAULT 7,
  "late_cancel_penalty_type" VARCHAR(24) NOT NULL,
  "late_cancel_penalty_val" NUMERIC(18, 2) NOT NULL DEFAULT 100.00,
  UNIQUE ("tenant_id", "policy_code")
);

CREATE TABLE IF NOT EXISTS "rms_rate_plan" (
  "rate_plan_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "rate_plan_code" VARCHAR(24) NOT NULL,
  "rate_plan_name_tr" TEXT NOT NULL,
  "package_id" UUID NOT NULL,
  "cancel_policy_id" UUID NOT NULL,
  "parent_rate_plan_id" UUID,
  "derived_offset_pct" NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  "derived_offset_flat" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "currency_code" CHAR(3) NOT NULL DEFAULT 'TRY',
  "is_day_use_gunubirlik" BOOLEAN NOT NULL DEFAULT FALSE,
  "day_use_checkin_time" TIME(6),
  "day_use_checkout_cutoff" TIME(6),
  "age_reference_rule" VARCHAR(24) NOT NULL DEFAULT 'ARRIVAL_DATE',
  "child_ordering_rule" VARCHAR(24) NOT NULL DEFAULT 'OLDEST_FIRST',
  UNIQUE ("tenant_id", "rate_plan_code")
);

CREATE TABLE IF NOT EXISTS "rate_plan_child_age_bracket" (
  "bracket_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "rate_plan_id" UUID NOT NULL,
  "child_ordinal" SMALLINT NOT NULL,
  "min_completed_months" SMALLINT NOT NULL,
  "max_completed_months" SMALLINT NOT NULL,
  "discount_pct" NUMERIC(5, 2) NOT NULL,
  "fixed_supplement_amt" NUMERIC(18, 2),
  "single_adult_override" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "rms_daily_rate_restriction_grid" (
  "tenant_id" UUID NOT NULL,
  "rate_plan_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stay_date" DATE NOT NULL,
  "single_rate" NUMERIC(18, 2) NOT NULL,
  "double_rate" NUMERIC(18, 2) NOT NULL,
  "extra_adult_rate" NUMERIC(18, 2) NOT NULL,
  "bid_hurdle_price" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "stop_sell" BOOLEAN NOT NULL DEFAULT FALSE,
  "closed_to_arrival_cta" BOOLEAN NOT NULL DEFAULT FALSE,
  "closed_to_departure_ctd" BOOLEAN NOT NULL DEFAULT FALSE,
  "min_los_nights" SMALLINT NOT NULL DEFAULT 1,
  "max_los_nights" SMALLINT NOT NULL DEFAULT 30,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("rate_plan_id", "category_id", "stay_date")
);

CREATE TABLE IF NOT EXISTS "channel_manager_connection" (
  "channel_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "channel_code" VARCHAR(32) NOT NULL,
  "channel_name" TEXT NOT NULL,
  "endpoint_url" TEXT NOT NULL,
  "commission_default_pct" NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
  "is_foreign_non_resident" BOOLEAN NOT NULL DEFAULT FALSE,
  "last_heartbeat_at" TIMESTAMPTZ(6),
  "last_pushed_seq_no" BIGINT NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "channel_code")
);

CREATE TABLE IF NOT EXISTS "channel_sku_mapping" (
  "mapping_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "channel_id" UUID NOT NULL,
  "category_id" UUID NOT NULL,
  "rate_plan_id" UUID NOT NULL,
  "external_room_code" VARCHAR(64) NOT NULL,
  "external_rate_code" VARCHAR(64) NOT NULL,
  "rate_multiplier_pct" NUMERIC(6, 2) NOT NULL DEFAULT 100.00,
  UNIQUE ("channel_id", "external_room_code", "external_rate_code")
);

CREATE TABLE IF NOT EXISTS "rms_pace_forecast_snapshot" (
  "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "snapshot_date" DATE NOT NULL,
  "target_stay_date" DATE NOT NULL,
  "segment_code" VARCHAR(24) NOT NULL,
  "otb_rooms" INTEGER NOT NULL,
  "otb_room_revenue_try" NUMERIC(18, 2) NOT NULL,
  "forecast_final_rooms" INTEGER NOT NULL,
  PRIMARY KEY ("tenant_id", "snapshot_date", "target_stay_date", "segment_code")
);

CREATE TABLE IF NOT EXISTS "golden_profile" (
  "profile_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "identity_doc_type" VARCHAR(24) NOT NULL DEFAULT 'TCKK',
  "tckn_or_passport" VARCHAR(32),
  "citizenship_country" CHAR(2) NOT NULL,
  "holds_tr_ykn_residence" BOOLEAN NOT NULL DEFAULT FALSE,
  "first_name" TEXT NOT NULL,
  "last_name" TEXT NOT NULL,
  "father_name" VARCHAR(100),
  "mother_name" VARCHAR(100),
  "birth_date" DATE,
  "dob_precision" VARCHAR(32) NOT NULL DEFAULT 'EXACT_DAY',
  "gender" CHAR(1),
  "mobile_phone_e164" VARCHAR(20),
  "email_address" TEXT,
  "vip_loyalty_tier" VARCHAR(24) NOT NULL DEFAULT 'CLASSIC',
  "blacklist_status" VARCHAR(24) NOT NULL DEFAULT 'NONE',
  "blacklist_reason_code" VARCHAR(32),
  "mobility_evac_assist" BOOLEAN NOT NULL DEFAULT FALSE,
  "thermal_cardiac_flag" BOOLEAN NOT NULL DEFAULT FALSE,
  "iys_sms_opt_in" BOOLEAN NOT NULL DEFAULT FALSE,
  "iys_whatsapp_opt_in" BOOLEAN NOT NULL DEFAULT FALSE,
  "iys_email_opt_in" BOOLEAN NOT NULL DEFAULT FALSE,
  "iys_last_synced_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "profile_identity_document_history" (
  "doc_history_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profile_id" UUID NOT NULL,
  "identity_doc_type" VARCHAR(24) NOT NULL,
  "document_number" VARCHAR(32) NOT NULL,
  "issuing_country" CHAR(2) NOT NULL,
  "issued_date" DATE,
  "expiry_date" DATE,
  "mrz_raw_scan_hash" CHAR(64),
  "verified_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "household_guardian_link" (
  "tenant_id" UUID NOT NULL,
  "child_profile_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "guardian_profile_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "relationship_type" VARCHAR(24) NOT NULL,
  "authorized_kids_pickup" BOOLEAN NOT NULL DEFAULT TRUE,
  "court_custody_blocked" BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY ("child_profile_id", "guardian_profile_id")
);

CREATE TABLE IF NOT EXISTS "profile_allergy_flag" (
  "tenant_id" UUID NOT NULL,
  "profile_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "allergen_code" VARCHAR(24) NOT NULL,
  "severity_level" VARCHAR(16) NOT NULL,
  "clinical_notes" TEXT,
  PRIMARY KEY ("profile_id", "allergen_code")
);

CREATE TABLE IF NOT EXISTS "b2b_cari_account" (
  "cari_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "account_type" VARCHAR(24) NOT NULL,
  "logo_arp_code" VARCHAR(32) NOT NULL,
  "vkn_tax_number" VARCHAR(20),
  "legal_title" TEXT NOT NULL,
  "tursab_license_no" VARCHAR(24),
  "contract_currency" CHAR(3) NOT NULL DEFAULT 'EUR',
  "city_ledger_credit_limit" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "logo_arp_code")
);

CREATE TABLE IF NOT EXISTS "b2b_tour_operator_contract" (
  "to_contract_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "cari_id" UUID NOT NULL,
  "contract_code" VARCHAR(32) NOT NULL,
  "season_year" SMALLINT NOT NULL,
  "market_nationality_codes" CHAR(2)[] DEFAULT '{}'::char(2)[] NOT NULL,
  "contract_currency" CHAR(3) NOT NULL,
  "rate_plan_id" UUID NOT NULL,
  "free_pax_group_ratio" SMALLINT NOT NULL DEFAULT 20,
  "free_driver_guide_rooms" SMALLINT NOT NULL DEFAULT 1,
  "anti_name_swap_after_eb" BOOLEAN NOT NULL DEFAULT TRUE,
  "contract_status" VARCHAR(24) NOT NULL DEFAULT 'APPROVED',
  UNIQUE ("tenant_id", "contract_code")
);

CREATE TABLE IF NOT EXISTS "b2b_contract_eb_tier" (
  "eb_tier_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "to_contract_id" UUID NOT NULL,
  "tier_code" VARCHAR(16) NOT NULL,
  "booking_window_start" DATE NOT NULL,
  "booking_window_end" DATE NOT NULL,
  "stay_window_start" DATE NOT NULL,
  "stay_window_end" DATE NOT NULL,
  "discount_pct" NUMERIC(5, 2) NOT NULL,
  "payment_due_date" DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS "b2b_contract_spo_offer" (
  "spo_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "to_contract_id" UUID NOT NULL,
  "spo_code" VARCHAR(24) NOT NULL,
  "sale_date_from" DATE NOT NULL,
  "sale_date_to" DATE NOT NULL,
  "stay_date_from" DATE NOT NULL,
  "stay_date_to" DATE NOT NULL,
  "spo_type" VARCHAR(24) NOT NULL,
  "spo_value" NUMERIC(18, 2) NOT NULL,
  "combinable_with_eb" BOOLEAN NOT NULL DEFAULT FALSE,
  "combinable_with_longstay" BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE ("tenant_id", "spo_code")
);

CREATE TABLE IF NOT EXISTS "b2b_allotment_daily_block" (
  "tenant_id" UUID NOT NULL,
  "to_contract_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "category_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stay_date" DATE NOT NULL,
  "allotment_type" VARCHAR(24) NOT NULL,
  "allocated_rooms" SMALLINT NOT NULL,
  "sold_rooms" SMALLINT NOT NULL DEFAULT 0,
  "release_days_before" SMALLINT NOT NULL DEFAULT 14,
  PRIMARY KEY ("to_contract_id", "category_id", "stay_date")
);

CREATE TABLE IF NOT EXISTS "b2b_eb_advance_cash_pool" (
  "eb_pool_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "to_contract_id" UUID NOT NULL,
  "advance_received_amt" NUMERIC(18, 2) NOT NULL,
  "currency_code" CHAR(3) NOT NULL,
  "per_invoice_deduct_pct" NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
  "utilized_burn_down_amt" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "remaining_pool_amt" NUMERIC(18, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS "to_voucher_price_check_queue" (
  "voucher_check_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "to_contract_id" UUID NOT NULL,
  "reservation_id" UUID,
  "agency_voucher_no" VARCHAR(48) NOT NULL,
  "voucher_claimed_net" NUMERIC(18, 2) NOT NULL,
  "panoptesh_computed_net" NUMERIC(18, 2) NOT NULL,
  "discrepancy_diff" NUMERIC(18, 2) NOT NULL,
  "discrepancy_reason_code" VARCHAR(32),
  "audit_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING'
);

CREATE TABLE IF NOT EXISTS "corporate_rate_agreement" (
  "corp_agreement_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "cari_id" UUID NOT NULL,
  "rate_plan_id" UUID NOT NULL,
  "availability_type" VARCHAR(16) NOT NULL,
  "discount_off_bar_pct" NUMERIC(5, 2) NOT NULL,
  "annual_rn_target" INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS "group_block_master" (
  "group_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "group_code" VARCHAR(24) NOT NULL,
  "group_name" TEXT NOT NULL,
  "organizer_cari_id" UUID NOT NULL,
  "arrival_date" DATE NOT NULL,
  "departure_date" DATE NOT NULL,
  "block_status" VARCHAR(24) NOT NULL,
  "routing_template_code" VARCHAR(32) NOT NULL DEFAULT 'SPONSOR_SINGLE_COMPANION_SPLIT',
  "master_pm_folio_win_id" UUID,
  UNIQUE ("tenant_id", "group_code")
);

CREATE TABLE IF NOT EXISTS "mice_function_space" (
  "space_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "space_code" VARCHAR(24) NOT NULL,
  "space_name_tr" TEXT NOT NULL,
  "is_composite_ballroom" BOOLEAN NOT NULL DEFAULT FALSE,
  "area_sqm" NUMERIC(8, 2) NOT NULL,
  "max_banquet_pax" SMALLINT NOT NULL,
  "max_theater_pax" SMALLINT NOT NULL,
  "default_setup_mins" SMALLINT NOT NULL DEFAULT 120,
  "default_teardown_mins" SMALLINT NOT NULL DEFAULT 60,
  UNIQUE ("tenant_id", "space_code")
);

CREATE TABLE IF NOT EXISTS "mice_space_dag_edge" (
  "tenant_id" UUID NOT NULL,
  "parent_space_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "child_space_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  PRIMARY KEY ("parent_space_id", "child_space_id")
);

CREATE TABLE IF NOT EXISTS "banquet_event_order_beo" (
  "beo_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "beo_number" VARCHAR(24) NOT NULL,
  "group_id" UUID,
  "space_id" UUID NOT NULL,
  "event_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "event_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "setup_buffer_range" VARCHAR(128) NOT NULL,
  "expected_pax" SMALLINT NOT NULL,
  "guaranteed_pax" SMALLINT NOT NULL,
  "actual_counted_pax" SMALLINT,
  "billed_pax" SMALLINT,
  "ddr_per_person_rate" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "version_no" SMALLINT NOT NULL DEFAULT 1,
  "organizer_signed_at" TIMESTAMPTZ(6),
  UNIQUE ("tenant_id", "beo_number")
);

CREATE TABLE IF NOT EXISTS "beo_redline_revision_alert" (
  "redline_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "beo_id" UUID NOT NULL,
  "version_no" SMALLINT NOT NULL,
  "changed_field_summary" TEXT NOT NULL,
  "diff_payload_jsonb" JSONB NOT NULL,
  "kitchen_ack_by" UUID,
  "banquet_ack_by" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "reservation_master" (
  "reservation_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "pnr_code" VARCHAR(16) NOT NULL,
  "primary_profile_id" UUID NOT NULL,
  "group_id" UUID,
  "booked_category_id" UUID,
  "assigned_unit_id" UUID,
  "rate_plan_id" UUID,
  "package_id" UUID,
  "channel_source_code" VARCHAR(24) NOT NULL,
  "agency_cari_id" UUID,
  "arrival_date" DATE NOT NULL,
  "departure_date" DATE NOT NULL,
  "is_day_use_gunubirlik" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_queue_room_waiting" BOOLEAN NOT NULL DEFAULT FALSE,
  "reservation_status" VARCHAR(24) NOT NULL,
  "option_expires_at" TIMESTAMPTZ(6),
  "hold_generation_token" UUID NOT NULL DEFAULT gen_random_uuid(),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_id", "pnr_code")
);

CREATE TABLE IF NOT EXISTS "reservation_stay_occupant" (
  "stay_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "unit_id" UUID NOT NULL,
  "arrival_date" DATE NOT NULL,
  "departure_date" DATE NOT NULL,
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "reservation_id" UUID NOT NULL,
  "profile_id" UUID NOT NULL,
  "sharer_arrival_date" DATE NOT NULL,
  "sharer_departure_date" DATE NOT NULL,
  "completed_months_at_ref" SMALLINT NOT NULL,
  "booked_child_months" SMALLINT,
  "age_discrepancy_flagged" BOOLEAN NOT NULL DEFAULT FALSE,
  "target_folio_window_id" UUID NOT NULL,
  "reg_card_signature_uri" TEXT,
  "kbs_arrival_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "kbs_departure_status" VARCHAR(24) NOT NULL DEFAULT 'NOT_DEPARTED',
  "kbs_reference_uuid" UUID,
  "occupant_status" VARCHAR(24) NOT NULL DEFAULT 'IN_HOUSE',
  "business_date" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "credential_media_pass" (
  "credential_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "stay_id" UUID,
  "holder_profile_id" UUID NOT NULL,
  "target_folio_window_id" UUID,
  "media_type" VARCHAR(24) NOT NULL,
  "mifare_uid_hex" VARCHAR(32) NOT NULL,
  "kale_key_seq_counter" INTEGER NOT NULL DEFAULT 1,
  "scope_1_door_status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "scope_2_wallet_mode" VARCHAR(24) NOT NULL,
  "daily_spend_cap_try" NUMERIC(18, 2),
  "prepaid_wallet_bal_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "offline_kiosk_escrow_hold_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "scope_4_board_code" VARCHAR(16) NOT NULL,
  "issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "revoked_at" TIMESTAMPTZ(6)
);

CREATE TABLE IF NOT EXISTS "pay_by_link_intent" (
  "payment_intent_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID NOT NULL,
  "hold_generation_token" UUID NOT NULL,
  "amount_requested" NUMERIC(18, 2) NOT NULL,
  "currency_code" CHAR(3) NOT NULL DEFAULT 'TRY',
  "installment_count" SMALLINT NOT NULL DEFAULT 1,
  "vpos_gateway_code" VARCHAR(24) NOT NULL,
  "webhook_status" VARCHAR(32) NOT NULL DEFAULT 'LINK_SENT',
  "bank_rrn_auth_code" VARCHAR(32),
  "expires_at" TIMESTAMPTZ(6) NOT NULL
);

CREATE TABLE IF NOT EXISTS "folio_window" (
  "folio_window_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID,
  "window_number" SMALLINT NOT NULL,
  "window_purpose" VARCHAR(32) NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "payer_profile_id" UUID,
  "payer_cari_id" UUID,
  "window_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "e_document_invoice_id" UUID,
  UNIQUE ("reservation_id", "window_number"),
  UNIQUE ("folio_window_id", "seller_vkn_id")
);

CREATE TABLE IF NOT EXISTS "folio_routing_rule" (
  "routing_rule_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID,
  "group_id" UUID,
  "trx_code_pattern" VARCHAR(32) NOT NULL,
  "source_stay_id" UUID,
  "target_folio_window_id" UUID NOT NULL,
  "target_seller_vkn_id" UUID NOT NULL,
  "split_percentage" NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
  "daily_cap_try" NUMERIC(18, 2)
);

CREATE TABLE IF NOT EXISTS "folio_ledger_entry" (
  "entry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "folio_window_id" UUID NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "stay_id" UUID,
  "business_date" DATE NOT NULL,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "entry_direction" CHAR(1) NOT NULL,
  "trx_code" VARCHAR(24) NOT NULL,
  "usali_schedule_code" VARCHAR(16) NOT NULL,
  "logo_gl_account_code" VARCHAR(32) NOT NULL,
  "is_non_fiscal_passthrough" BOOLEAN NOT NULL DEFAULT FALSE,
  "net_amount_try" NUMERIC(18, 2) NOT NULL,
  "kdv_rate_pct" NUMERIC(5, 2) NOT NULL,
  "kdv_amount_try" NUMERIC(18, 2) NOT NULL,
  "konaklama_tax_rate_pct" NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  "konaklama_tax_amt_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "gross_amount_try" NUMERIC(18, 2) NOT NULL,
  "fx_currency_code" CHAR(3) NOT NULL DEFAULT 'TRY',
  "fx_amount" NUMERIC(18, 2) NOT NULL,
  "tcmb_fx_rate" NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
  "reverses_entry_id" UUID,
  "prior_okc_receipt_ref" VARCHAR(64),
  "unit_id" UUID,
  "transaction_group" VARCHAR(32) DEFAULT 'ROOM_REVENUE',
  "is_revenue" BOOLEAN NOT NULL DEFAULT TRUE,
  "is_operating_expense" BOOLEAN NOT NULL DEFAULT FALSE,
  "debit_amount_try" NUMERIC(18, 2) DEFAULT 0.00,
  "credit_amount_try" NUMERIC(18, 2) DEFAULT 0.00,
  "amount_net_try" NUMERIC(18, 2) DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS "package_allowance_ledger" (
  "allowance_entry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID NOT NULL,
  "split_line_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "entry_type" VARCHAR(24) NOT NULL,
  "amount_try" NUMERIC(18, 2) NOT NULL,
  "source_pos_check_id" UUID
);

CREATE TABLE IF NOT EXISTS "cashier_shift_session" (
  "shift_session_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "cashier_user_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "opening_float_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "system_expected_cash" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "blind_declared_cash" NUMERIC(18, 2),
  "general_cashier_counted" NUMERIC(18, 2),
  "over_short_variance_try" NUMERIC(18, 2),
  "variance_reason_code" VARCHAR(32),
  "shift_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS "night_audit_run_log" (
  "audit_run_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "business_date_closed" DATE NOT NULL,
  "cutoff_partition_ts" TIMESTAMPTZ(6) NOT NULL,
  "guest_ledger_balance" NUMERIC(18, 2) NOT NULL,
  "city_ledger_balance" NUMERIC(18, 2) NOT NULL,
  "deposit_ledger_balance" NUMERIC(18, 2) NOT NULL,
  "income_auditor_user_id" UUID,
  "income_audit_signed_at" TIMESTAMPTZ(6),
  "logo_mahsup_pushed" BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE ("tenant_id", "business_date_closed")
);

CREATE TABLE IF NOT EXISTS "income_audit_exception_task" (
  "exception_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "exception_type" VARCHAR(32) NOT NULL,
  "reservation_id" UUID,
  "pos_check_id" UUID,
  "financial_delta_try" NUMERIC(18, 2) NOT NULL,
  "resolution_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS "guest_concierge_request" (
  "request_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "reservation_id" UUID,
  "unit_id" UUID,
  "source_channel" VARCHAR(24) NOT NULL,
  "request_category" VARCHAR(24) NOT NULL,
  "description_text" TEXT NOT NULL,
  "linked_hk_task_id" UUID,
  "linked_cmms_wo_id" UUID,
  "sla_due_at" TIMESTAMPTZ(6) NOT NULL,
  "request_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "pulse_score_1to5" NUMERIC(3, 2),
  "business_date" DATE
);

CREATE TABLE IF NOT EXISTS "lost_and_found_item" (
  "found_item_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "found_in_unit_id" UUID,
  "found_zone_description" TEXT NOT NULL,
  "found_by_user_id" UUID NOT NULL,
  "item_photo_uri" TEXT NOT NULL,
  "storage_bin_barcode" VARCHAR(32) NOT NULL,
  "matched_profile_id" UUID,
  "custody_status" VARCHAR(24) NOT NULL DEFAULT 'IN_STORAGE'
);

CREATE TABLE IF NOT EXISTS "bell_luggage_custody_tag" (
  "luggage_tag_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID NOT NULL,
  "bag_count" SMALLINT NOT NULL,
  "holding_rack_slot" VARCHAR(16),
  "bellboy_user_id" UUID,
  "luggage_stage" VARCHAR(32) NOT NULL DEFAULT 'CURB_TAGGED_HOLDING',
  "tagged_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "bellboy_dispatched_at" TIMESTAMPTZ(6),
  "in_transit_at" TIMESTAMPTZ(6),
  "room_delivered_at" TIMESTAMPTZ(6),
  "delivered_photo_uri" TEXT,
  "delivered_at" TIMESTAMPTZ(6),
  "business_date" DATE,
  "is_experiment" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_reconstructed" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "valet_vehicle_custody" (
  "valet_ticket_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_id" UUID,
  "license_plate" VARCHAR(20) NOT NULL,
  "walk_around_photo_uris" TEXT[] DEFAULT '{}'::text[] NOT NULL,
  "parking_bay_code" VARCHAR(16) NOT NULL,
  "key_safe_hook_no" SMALLINT NOT NULL,
  "ev_kwh_delivered" NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  "valet_status" VARCHAR(24) NOT NULL DEFAULT 'PARKED'
);

CREATE TABLE IF NOT EXISTS "transport_shuttle_manifest" (
  "manifest_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "transport_type" VARCHAR(24) NOT NULL,
  "flight_number" VARCHAR(16),
  "tursab_agency_license" VARCHAR(24),
  "vehicle_d2_cert_no" VARCHAR(24),
  "vehicle_plate" VARCHAR(20) NOT NULL,
  "scheduled_departure_ts" TIMESTAMPTZ(6) NOT NULL,
  "kumanya_lunchbox_count" SMALLINT NOT NULL DEFAULT 0,
  "uetds_transmission_ref" VARCHAR(48)
);

CREATE TABLE IF NOT EXISTS "transport_manifest_passenger" (
  "tenant_id" UUID NOT NULL,
  "manifest_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "profile_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "stay_id" UUID,
  "seat_number" VARCHAR(8),
  "boarded_outbound_ack" BOOLEAN NOT NULL DEFAULT FALSE,
  "boarded_return_ack" BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY ("manifest_id", "profile_id")
);

CREATE TABLE IF NOT EXISTS "e_document_invoice" (
  "invoice_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "folio_window_id" UUID,
  "seller_vkn_id" UUID NOT NULL,
  "buyer_cari_id" UUID,
  "gib_ettn_uuid" UUID NOT NULL,
  "document_type" VARCHAR(24) NOT NULL,
  "gib_invoice_number" VARCHAR(16) NOT NULL,
  "fiscal_document_ts" TIMESTAMPTZ(6) NOT NULL,
  "business_date" DATE NOT NULL,
  "earliest_checkout_date" DATE,
  "gib_exemption_code" VARCHAR(16),
  "already_sent_to_gib" BOOLEAN NOT NULL DEFAULT TRUE,
  "refund_workflow_state" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  "panoptesh_ext_ref_uid" UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  "logo_sync_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "logo_logical_ref" INTEGER,
  UNIQUE ("tenant_id", "gib_ettn_uuid"),
  UNIQUE ("tenant_id", "gib_invoice_number")
);

CREATE TABLE IF NOT EXISTS "city_ledger_ar_settlement" (
  "settlement_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "cari_id" UUID NOT NULL,
  "logo_bank_voucher_ref" INTEGER NOT NULL,
  "invoice_fx_rate" NUMERIC(18, 6) NOT NULL,
  "payment_fx_rate" NUMERIC(18, 6) NOT NULL,
  "settled_fx_amount" NUMERIC(18, 2) NOT NULL,
  "realized_kur_farki_try" NUMERIC(18, 2) NOT NULL,
  "pro_rata_kdv_01_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "pro_rata_kdv_10_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "pro_rata_kdv_20_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "exempt_00_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "konaklama_vergisi_excluded_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "kur_farki_settlement_mode" VARCHAR(40) NOT NULL DEFAULT 'OUTBOUND_LEHTE_EFATURA',
  "kur_farki_invoice_id" UUID,
  "open_balance_try" NUMERIC(18, 2) DEFAULT 0.00,
  "settlement_status" VARCHAR(24) DEFAULT 'OPEN_RECEIVABLE',
  "invoice_date" DATE
);

CREATE TABLE IF NOT EXISTS "agency_ota_statement_recon" (
  "recon_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "cari_id" UUID NOT NULL,
  "statement_month" CHAR(7) NOT NULL,
  "gross_booking_amt_try" NUMERIC(18, 2) NOT NULL,
  "eb_advance_deducted_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "commission_net_try" NUMERIC(18, 2) NOT NULL,
  "domestic_kdv_191_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "foreign_ota_kdv2_360_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "logo_ext_ref_uid" UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE
);

CREATE TABLE IF NOT EXISTS "bank_pos_valor_settlement" (
  "pos_trx_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "folio_entry_id" UUID,
  "bank_terminal_id" VARCHAR(24) NOT NULL,
  "gross_swipe_amt_try" NUMERIC(18, 2) NOT NULL,
  "mdr_commission_pct" NUMERIC(5, 2) NOT NULL,
  "expected_valor_date" DATE NOT NULL,
  "chargeback_case_status" VARCHAR(24) NOT NULL DEFAULT 'NONE',
  "reconciliation_status" VARCHAR(24) NOT NULL DEFAULT 'SETTLED'
);

CREATE TABLE IF NOT EXISTS "retail_tenant_lease_contract" (
  "lease_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "tenant_cari_id" UUID NOT NULL,
  "shop_unit_id" UUID NOT NULL,
  "commercial_model" VARCHAR(16) NOT NULL,
  "monthly_base_rent_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "turnover_rent_pct" NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  "clearing_fee_pct" NUMERIC(5, 2) NOT NULL DEFAULT 2.50
);

CREATE TABLE IF NOT EXISTS "integration_transactional_outbox" (
  "outbox_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "target_system" VARCHAR(24) NOT NULL,
  "idempotency_key" VARCHAR(128) NOT NULL,
  "payload_jsonb" JSONB NOT NULL,
  "delivery_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  "retry_count" SMALLINT NOT NULL DEFAULT 0,
  "next_retry_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "last_error_detail" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_id", "idempotency_key")
);

CREATE TABLE IF NOT EXISTS "ts_period_calendar_master" (
  "calendar_period_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "block_id" UUID NOT NULL,
  "calendar_year" SMALLINT NOT NULL,
  "annual_period_no" SMALLINT NOT NULL,
  "period_start_date" DATE NOT NULL,
  "period_end_date" DATE NOT NULL,
  "period_nights" SMALLINT NOT NULL,
  "season_band" VARCHAR(16) NOT NULL,
  "is_annual_bakim_period" BOOLEAN NOT NULL DEFAULT FALSE,
  "club_points_valuation" INTEGER NOT NULL DEFAULT 1000,
  UNIQUE ("block_id", "calendar_year", "annual_period_no")
);

CREATE TABLE IF NOT EXISTS "ts_opc_lead_tour" (
  "tour_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "prospect_profile_id" UUID NOT NULL,
  "opc_agent_user_id" UUID NOT NULL,
  "assigned_sales_rep_id" UUID,
  "closing_to_manager_id" UUID,
  "tour_table_no" SMALLINT,
  "tour_status" VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
  "gift_voucher_barcode" VARCHAR(32),
  "gift_ikram_cost_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "soft_hold_expires_at" TIMESTAMPTZ(6),
  "business_date" DATE,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("tenant_id", "gift_voucher_barcode")
);

CREATE TABLE IF NOT EXISTS "ts_sales_rep_rotation_wheel" (
  "rotation_entry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "sales_rep_user_id" UUID NOT NULL,
  "line_queue_type" VARCHAR(16) NOT NULL,
  "wheel_position_seq" SMALLINT NOT NULL,
  "override_director_id" UUID,
  "override_reason_code" VARCHAR(32)
);

CREATE TABLE IF NOT EXISTS "timeshare_deed_contract" (
  "ts_contract_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "contract_no" VARCHAR(24) NOT NULL,
  "legal_regime" "timeshare_legal_regime_enum" NOT NULL,
  "unit_id" UUID NOT NULL,
  "annual_period_no" SMALLINT NOT NULL,
  "period_nights" SMALLINT NOT NULL,
  "period_co_owner_num" SMALLINT NOT NULL DEFAULT 1,
  "period_co_owner_den" SMALLINT NOT NULL DEFAULT 1,
  "tapu_unit_share_num" SMALLINT NOT NULL DEFAULT 1,
  "tapu_unit_share_den" SMALLINT NOT NULL DEFAULT 24,
  "buyer_profile_id" UUID NOT NULL,
  "construction_permit_ok" BOOLEAN NOT NULL DEFAULT TRUE,
  "notary_yevmiye_no" VARCHAR(48),
  "tapu_tescil_no" VARCHAR(48),
  "contract_currency" CHAR(3) NOT NULL DEFAULT 'TRY',
  "total_contract_price" NUMERIC(18, 2) NOT NULL,
  "signed_at" TIMESTAMPTZ(6) NOT NULL,
  "pre_info_form_scan_uri" TEXT,
  "signed_contract_uri" TEXT,
  "cayma_notice_form_uri" TEXT,
  "handwritten_ack_verified" BOOLEAN NOT NULL DEFAULT FALSE,
  "cooling_off_ends_at" TIMESTAMPTZ(6) NOT NULL,
  "estate_escrow_hold" BOOLEAN NOT NULL DEFAULT FALSE,
  "contract_status" VARCHAR(32) NOT NULL DEFAULT 'COOLING_OFF_LOCKED',
  "contract_id" UUID,
  "signing_date" DATE,
  UNIQUE ("tenant_id", "contract_no")
);

CREATE TABLE IF NOT EXISTS "ts_qa_and_commission_ledger" (
  "comm_ledger_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "ts_contract_id" UUID NOT NULL,
  "qa_officer_user_id" UUID,
  "qa_10pt_script_passed" BOOLEAN NOT NULL DEFAULT FALSE,
  "qa_recording_ref" TEXT,
  "recipient_user_id" UUID NOT NULL,
  "recipient_role" VARCHAR(24) NOT NULL,
  "commission_amount_try" NUMERIC(18, 2) NOT NULL,
  "commission_state" VARCHAR(24) NOT NULL DEFAULT 'LOCKED_IN_COOLING_OFF'
);

CREATE TABLE IF NOT EXISTS "promissory_senet_note" (
  "senet_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "ts_contract_id" UUID NOT NULL,
  "installment_seq_no" SMALLINT NOT NULL,
  "total_installments" SMALLINT NOT NULL,
  "note_legal_form" VARCHAR(24) NOT NULL DEFAULT 'NAMA_YAZILI_CIRO_EDILEMEZ',
  "due_date" DATE NOT NULL,
  "amount_try" NUMERIC(18, 2) NOT NULL,
  "collection_bank_branch" TEXT,
  "custody_status" VARCHAR(40) NOT NULL DEFAULT 'PRINTED_AWAITING_SIGNATURE',
  "tkhk19_warning_served_at" DATE,
  UNIQUE ("ts_contract_id", "installment_seq_no")
);

CREATE TABLE IF NOT EXISTS "ts_annual_usage_election" (
  "election_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "ts_contract_id" UUID NOT NULL,
  "usage_year" SMALLINT NOT NULL,
  "election_path" VARCHAR(32) NOT NULL,
  "linked_reservation_id" UUID,
  "authorized_guest_name" TEXT,
  "authorized_guest_tckn" VARCHAR(64),
  "tri_party_mahsup_signed" BOOLEAN NOT NULL DEFAULT FALSE,
  "elected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE ("ts_contract_id", "usage_year")
);

CREATE TABLE IF NOT EXISTS "ts_election_stay_allocation" (
  "allocation_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "unit_id" UUID NOT NULL,
  "election_id" UUID NOT NULL,
  "reservation_id" UUID NOT NULL,
  "check_in_date" DATE NOT NULL,
  "check_out_date" DATE NOT NULL,
  "allocated_nights" SMALLINT NOT NULL,
  "is_day_use_visit" BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE ("election_id", "reservation_id")
);

CREATE TABLE IF NOT EXISTS "ts_club_points_ledger" (
  "points_entry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "owner_profile_id" UUID NOT NULL,
  "ts_contract_id" UUID,
  "points_delta" INTEGER NOT NULL,
  "expires_on_date" DATE NOT NULL,
  "transaction_type" VARCHAR(24) NOT NULL
);

CREATE TABLE IF NOT EXISTS "hoa_annual_budget_project" (
  "budget_project_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "hoa_vkn_id" UUID NOT NULL,
  "fiscal_year" SMALLINT NOT NULL,
  "equal_share_pool_try" NUMERIC(18, 2) NOT NULL,
  "arsa_payi_pool_try" NUMERIC(18, 2) NOT NULL,
  "notified_owners_at" DATE NOT NULL,
  "objection_window_ends" DATE NOT NULL,
  "project_status" VARCHAR(32) NOT NULL DEFAULT 'NOTIFIED_7D_WAIT'
);

CREATE TABLE IF NOT EXISTS "hoa_aidat_installment_accrual" (
  "aidat_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "budget_project_id" UUID NOT NULL,
  "ts_contract_id" UUID NOT NULL,
  "due_date" DATE NOT NULL,
  "principal_amount_try" NUMERIC(18, 2) NOT NULL,
  "paid_principal_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "simple_delay_comp_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "settlement_source" VARCHAR(24),
  "fiscal_doc_id" UUID
);

CREATE TABLE IF NOT EXISTS "rental_pool_consignment_payout" (
  "payout_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "ts_contract_id" UUID NOT NULL,
  "owner_profile_id" UUID NOT NULL,
  "fiscal_year" SMALLINT NOT NULL,
  "tri_party_mandate_signed" BOOLEAN NOT NULL DEFAULT TRUE,
  "payout_tax_regime" VARCHAR(32) NOT NULL DEFAULT 'KDVK_17_4D_EXEMPT_STOPAJ_ONLY',
  "gross_room_revenue_try" NUMERIC(18, 2) NOT NULL,
  "ota_agency_comm_try" NUMERIC(18, 2) NOT NULL,
  "hk_turnover_fee_try" NUMERIC(18, 2) NOT NULL,
  "operator_mgmt_share_try" NUMERIC(18, 2) NOT NULL,
  "net_distributable_try" NUMERIC(18, 2) NOT NULL,
  "aidat_mahsup_offset_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "gvk_stopaj_rate_pct" NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
  "gvk_stopaj_amount_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "kdv2_reverse_charge_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "net_bank_payout_try" NUMERIC(18, 2) NOT NULL,
  "logo_ext_ref_uid" UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE
);

CREATE TABLE IF NOT EXISTS "ts_tapu_transfer_dossier" (
  "transfer_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "ts_contract_id" UUID NOT NULL,
  "seller_profile_id" UUID NOT NULL,
  "buyer_profile_id" UUID NOT NULL,
  "gate1_cooling_matured" BOOLEAN NOT NULL DEFAULT FALSE,
  "gate2_senet_zero_bal" BOOLEAN NOT NULL DEFAULT FALSE,
  "gate3_aidat_borcu_yoktur" BOOLEAN NOT NULL DEFAULT FALSE,
  "gate4_future_stays_moved" BOOLEAN NOT NULL DEFAULT FALSE,
  "webtapu_application_no" VARCHAR(32),
  "completed_at" TIMESTAMPTZ(6)
);

CREATE TABLE IF NOT EXISTS "hoa_general_assembly_proxy_vote" (
  "assembly_vote_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "assembly_date" DATE NOT NULL,
  "owner_profile_id" UUID NOT NULL,
  "proxy_holder_profile_id" UUID,
  "raw_share_votes" NUMERIC(10, 4) NOT NULL,
  "capped_effective_votes" NUMERIC(10, 4) NOT NULL,
  "ibra_conflict_excluded" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "hoa_assembly_resolution_vote" (
  "ballot_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "assembly_vote_id" UUID NOT NULL,
  "resolution_no" SMALLINT NOT NULL,
  "resolution_title" TEXT NOT NULL,
  "is_ibra_release_vote" BOOLEAN NOT NULL DEFAULT FALSE,
  "vote_choice" VARCHAR(16) NOT NULL,
  "counted_votes" NUMERIC(10, 4) NOT NULL,
  UNIQUE ("assembly_vote_id", "resolution_no")
);

CREATE TABLE IF NOT EXISTS "wms_depot_location" (
  "depot_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "depot_code" VARCHAR(24) NOT NULL,
  "depot_name_tr" TEXT NOT NULL,
  "profit_center_id" UUID,
  "temperature_regime" VARCHAR(16) NOT NULL DEFAULT 'AMBIENT',
  UNIQUE ("tenant_id", "depot_code")
);

CREATE TABLE IF NOT EXISTS "wms_sku_master" (
  "sku_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "sku_code" VARCHAR(32) NOT NULL,
  "sku_name_tr" TEXT NOT NULL,
  "purchasing_uom" VARCHAR(16) NOT NULL,
  "stocking_uom" VARCHAR(16) NOT NULL,
  "recipe_uom" VARCHAR(16) NOT NULL,
  "purchase_to_stock_factor" NUMERIC(12, 4) NOT NULL DEFAULT 1.0000,
  "stock_to_recipe_factor" NUMERIC(12, 4) NOT NULL DEFAULT 1000.0000,
  "base_allergen_mask" VARCHAR(14) NOT NULL DEFAULT '00000000000000',
  "moving_weighted_avg_try" NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
  "logo_inventory_gl_code" VARCHAR(32) NOT NULL,
  "logo_cogs_gl_code" VARCHAR(32) NOT NULL,
  UNIQUE ("tenant_id", "sku_code")
);

CREATE TABLE IF NOT EXISTS "wms_depot_physical_lot" (
  "lot_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "depot_id" UUID NOT NULL,
  "sku_id" UUID NOT NULL,
  "vendor_brand_name" TEXT,
  "lot_allergen_mask" VARCHAR(14) NOT NULL,
  "received_date" DATE NOT NULL,
  "expiry_date_skt" DATE NOT NULL,
  "qty_on_hand_stock_uom" NUMERIC(18, 4) NOT NULL,
  "lot_purchase_unit_cost" NUMERIC(18, 4) NOT NULL
);

CREATE TABLE IF NOT EXISTS "culinary_recipe_bom_header" (
  "recipe_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "recipe_code" VARCHAR(32) NOT NULL,
  "recipe_name_tr" TEXT NOT NULL,
  "is_sub_recipe_prep" BOOLEAN NOT NULL DEFAULT FALSE,
  "portion_yield_count" NUMERIC(10, 2) NOT NULL DEFAULT 1.00,
  "cooking_shrinkage_pct" NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  "rolled_up_allergen_mask" VARCHAR(14) NOT NULL DEFAULT '00000000000000',
  "calculated_portion_cost" NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
  UNIQUE ("tenant_id", "recipe_code")
);

CREATE TABLE IF NOT EXISTS "culinary_recipe_bom_line" (
  "bom_line_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "parent_recipe_id" UUID NOT NULL,
  "component_sku_id" UUID,
  "component_sub_recipe_id" UUID,
  "gross_qty_recipe_uom" NUMERIC(12, 4) NOT NULL,
  "trim_yield_pct" NUMERIC(5, 2) NOT NULL DEFAULT 100.00
);

CREATE TABLE IF NOT EXISTS "butchery_carcass_breakdown" (
  "breakdown_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "source_carcass_lot_id" UUID NOT NULL,
  "input_weight_kg" NUMERIC(12, 3) NOT NULL,
  "total_carcass_cost_try" NUMERIC(18, 2) NOT NULL,
  "yielded_subcuts_jsonb" JSONB NOT NULL,
  "trim_waste_weight_kg" NUMERIC(12, 3) NOT NULL,
  "executed_by_user_id" UUID NOT NULL,
  "executed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "haccp_witness_sample_72h" (
  "sample_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "sample_qr_code" VARCHAR(32) NOT NULL,
  "recipe_id" UUID NOT NULL,
  "meal_period" VARCHAR(16) NOT NULL,
  "collected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "retention_unlocks_at" TIMESTAMPTZ(6) NOT NULL,
  "fridge_location_code" VARCHAR(24) NOT NULL,
  "locked_by_med01_alert" BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE ("tenant_id", "sample_qr_code")
);

CREATE TABLE IF NOT EXISTS "pos_menu_plu_item" (
  "plu_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "plu_code" VARCHAR(24) NOT NULL,
  "ean13_or_scale_prefix" VARCHAR(16),
  "scale_barcode_profile" VARCHAR(24),
  "item_name_tr" TEXT NOT NULL,
  "recipe_id" UUID,
  "kds_station_code" VARCHAR(24) NOT NULL,
  "target_prep_minutes" SMALLINT NOT NULL DEFAULT 10,
  "sale_price_try" NUMERIC(18, 2) NOT NULL,
  "tax_type_code" VARCHAR(32) NOT NULL DEFAULT 'KDV_ROOM_FNB',
  "alcohol_regulatory_class" VARCHAR(24) NOT NULL DEFAULT 'NONE',
  "is_alcoholic_beverage" BOOLEAN NOT NULL DEFAULT FALSE,
  "ai_package_included" BOOLEAN NOT NULL DEFAULT FALSE,
  "remaining_86_portions" SMALLINT,
  UNIQUE ("tenant_id", "plu_code")
);

CREATE TABLE IF NOT EXISTS "pos_dining_table" (
  "table_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "table_number" VARCHAR(16) NOT NULL,
  "max_seats" SMALLINT NOT NULL,
  "table_state" VARCHAR(24) NOT NULL DEFAULT 'VACANT'
);

CREATE TABLE IF NOT EXISTS "restaurant_table_reservation" (
  "table_res_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "table_id" UUID,
  "reservation_id" UUID,
  "guest_profile_id" UUID NOT NULL,
  "seating_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "seating_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "party_size_pax" SMALLINT NOT NULL,
  "consumes_ai_free_quota" BOOLEAN NOT NULL DEFAULT FALSE,
  "cover_charge_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "booking_status" VARCHAR(24) NOT NULL DEFAULT 'CONFIRMED'
);

CREATE TABLE IF NOT EXISTS "pos_check_header" (
  "pos_check_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "table_id" UUID,
  "waiter_user_id" UUID NOT NULL,
  "stay_id" UUID,
  "folio_window_id" UUID,
  "business_date" DATE NOT NULL,
  "opened_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "closed_at" TIMESTAMPTZ(6),
  "guest_cover_count" SMALLINT NOT NULL DEFAULT 1,
  "e_adisyon_ettn_uuid" UUID,
  "gmp3_okc_receipt_no" VARCHAR(32),
  "settlement_tender" VARCHAR(32),
  "ikram_target_dept_no" SMALLINT,
  "voluntary_tip_amt_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "check_id" UUID,
  "outlet_id" UUID,
  UNIQUE ("tenant_id", "e_adisyon_ettn_uuid")
);

CREATE TABLE IF NOT EXISTS "pos_check_line" (
  "check_line_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "pos_check_id" UUID NOT NULL,
  "plu_id" UUID NOT NULL,
  "seat_no" SMALLINT NOT NULL DEFAULT 1,
  "course_no" SMALLINT NOT NULL DEFAULT 1,
  "quantity" NUMERIC(10, 3) NOT NULL,
  "unit_price_try" NUMERIC(18, 2) NOT NULL,
  "allowance_covered_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "net_payable_try" NUMERIC(18, 2) NOT NULL,
  "modifiers_jsonb" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "allergy_clean_protocol" BOOLEAN NOT NULL DEFAULT FALSE,
  "kds_fire_at_ts" TIMESTAMPTZ(6),
  "reverses_check_line_id" UUID,
  "void_classification" VARCHAR(24),
  "void_reason_code" VARCHAR(32),
  "void_authorizer_id" UUID,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "pos_kds_ticket_state" (
  "check_line_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "kds_station_code" VARCHAR(24) NOT NULL,
  "kds_status" VARCHAR(24) NOT NULL DEFAULT 'HOLD_SYNC',
  "fired_at" TIMESTAMPTZ(6),
  "bumped_at" TIMESTAMPTZ(6),
  "bumped_ready_at" TIMESTAMPTZ(6),
  "expo_ready_at" TIMESTAMPTZ(6),
  "table_delivered_at" TIMESTAMPTZ(6),
  "delivered_at" TIMESTAMPTZ(6),
  "expo_acknowledged_by" UUID,
  "is_experiment" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_reconstructed" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "buffet_pan_replenishment_log" (
  "pan_log_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "profit_center_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "meal_period" VARCHAR(16) NOT NULL,
  "recipe_id" UUID NOT NULL,
  "gn_pans_issued_qty" NUMERIC(8, 2) NOT NULL,
  "issued_weight_kg" NUMERIC(10, 3) NOT NULL,
  "usable_chiller_return_kg" NUMERIC(10, 3) NOT NULL DEFAULT 0.000,
  "discarded_waste_kg" NUMERIC(10, 3) NOT NULL DEFAULT 0.000,
  "leftover_weight_kg" NUMERIC(10, 3) DEFAULT 0.000,
  "prepared_weight_kg" NUMERIC(10, 3) DEFAULT 0.000
);

CREATE TABLE IF NOT EXISTS "bar_shift_bottle_count" (
  "bar_count_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "depot_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "sku_id" UUID NOT NULL,
  "opening_bottles_tenths" NUMERIC(10, 1) NOT NULL,
  "closing_bottles_tenths" NUMERIC(10, 1) NOT NULL,
  "theoretical_pos_cl" NUMERIC(12, 2) NOT NULL,
  "variance_cl" NUMERIC(12, 2) NOT NULL
);

CREATE TABLE IF NOT EXISTS "wms_requisition_header" (
  "requisition_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "requesting_dept_no" SMALLINT NOT NULL,
  "request_type" VARCHAR(24) NOT NULL,
  "target_depot_id" UUID NOT NULL,
  "req_status" VARCHAR(24) NOT NULL DEFAULT 'APPROVED'
);

CREATE TABLE IF NOT EXISTS "wms_rfq_bid_comparison" (
  "rfq_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "sku_id" UUID NOT NULL,
  "vendor_1_cari_id" UUID NOT NULL,
  "vendor_1_npv_unit_cost" NUMERIC(18, 4) NOT NULL,
  "vendor_2_cari_id" UUID,
  "vendor_2_npv_unit_cost" NUMERIC(18, 4),
  "vendor_3_cari_id" UUID,
  "vendor_3_npv_unit_cost" NUMERIC(18, 4),
  "selected_vendor_cari_id" UUID NOT NULL,
  "sole_source_reason_code" VARCHAR(32)
);

CREATE TABLE IF NOT EXISTS "wms_purchase_order" (
  "po_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "po_number" VARCHAR(24) NOT NULL,
  "vendor_cari_id" UUID NOT NULL,
  "expected_delivery_date" DATE NOT NULL,
  "po_lines_jsonb" JSONB NOT NULL,
  "po_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN_AWAITING_DOCK',
  UNIQUE ("tenant_id", "po_number")
);

CREATE TABLE IF NOT EXISTS "wms_blind_receiving_slip" (
  "receiving_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "po_id" UUID NOT NULL,
  "inbound_e_irsaliye_ettn" UUID,
  "e_irsaliye_yaniti_ettn" UUID,
  "truck_temp_celsius" NUMERIC(5, 2),
  "received_lines_jsonb" JSONB NOT NULL,
  "received_by_user_id" UUID NOT NULL,
  "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "wms_three_way_match_voucher" (
  "match_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "po_id" UUID NOT NULL,
  "receiving_id" UUID NOT NULL,
  "supplier_e_fatura_ettn" UUID NOT NULL,
  "qty_variance_pct" NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  "price_variance_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "match_status" VARCHAR(24) NOT NULL,
  "logo_ext_ref_uid" UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  UNIQUE ("tenant_id", "supplier_e_fatura_ettn")
);

CREATE TABLE IF NOT EXISTS "wms_stock_movement_ledger" (
  "movement_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "lot_id" UUID NOT NULL,
  "sku_id" UUID NOT NULL,
  "movement_type" VARCHAR(24) NOT NULL,
  "qty_delta_stock_uom" NUMERIC(18, 4) NOT NULL,
  "weighted_avg_unit_cost" NUMERIC(18, 4) NOT NULL,
  "item_id" UUID,
  "actual_consumption_qty" NUMERIC(18, 4) DEFAULT 0.0000,
  "theoretical_recipe_qty" NUMERIC(18, 4) DEFAULT 0.0000,
  "business_date" DATE,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "stewarding_oe_breakage_log" (
  "oe_log_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "sku_id" UUID NOT NULL,
  "beo_id" UUID,
  "issued_count" INTEGER NOT NULL DEFAULT 0,
  "returned_count" INTEGER NOT NULL DEFAULT 0,
  "broken_missing_count" INTEGER NOT NULL DEFAULT 0,
  "recorded_by_user_id" UUID NOT NULL,
  "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "spa_cabin_resource" (
  "cabin_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "cabin_code" VARCHAR(24) NOT NULL,
  "is_private_family_bath" BOOLEAN NOT NULL DEFAULT FALSE,
  "capability_tags" TEXT[] DEFAULT '{}'::text[] NOT NULL,
  "aile_banyosu_state" VARCHAR(32) NOT NULL DEFAULT 'READY_INSPECTED',
  "pull_cord_tested_ok" BOOLEAN NOT NULL DEFAULT TRUE,
  "suite_id" UUID,
  "refill_completed_at" TIMESTAMPTZ(6),
  "drain_started_at" TIMESTAMPTZ(6),
  "recorded_date" DATE,
  UNIQUE ("tenant_id", "cabin_code")
);

CREATE TABLE IF NOT EXISTS "spa_service_menu_item" (
  "service_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "profit_center_id" UUID NOT NULL,
  "service_code" VARCHAR(24) NOT NULL,
  "service_name_tr" TEXT NOT NULL,
  "duration_minutes" SMALLINT NOT NULL,
  "turnaround_buffer_mins" SMALLINT NOT NULL DEFAULT 15,
  "required_therapist_cnt" SMALLINT NOT NULL DEFAULT 1,
  "required_modality_tag" VARCHAR(32) NOT NULL,
  "requires_thermal_refill" BOOLEAN NOT NULL DEFAULT FALSE,
  "fatigue_points_score" NUMERIC(4, 2) NOT NULL DEFAULT 2.00,
  "back_bar_recipe_id" UUID,
  "sale_price_try" NUMERIC(18, 2) NOT NULL,
  "tax_type_code" VARCHAR(32) NOT NULL DEFAULT 'KDV_ALCOHOL_GENERAL',
  UNIQUE ("tenant_id", "service_code")
);

CREATE TABLE IF NOT EXISTS "spa_local_membership_contract" (
  "membership_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "member_profile_id" UUID NOT NULL,
  "membership_tier_code" VARCHAR(24) NOT NULL,
  "valid_from" DATE NOT NULL,
  "valid_until" DATE NOT NULL,
  "remaining_session_punch" SMALLINT,
  "freeze_days_used" SMALLINT NOT NULL DEFAULT 0,
  "membership_status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE IF NOT EXISTS "spa_therapist_roster" (
  "therapist_user_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "therapist_gender" CHAR(1) NOT NULL,
  "certified_modalities" TEXT[] DEFAULT '{}'::text[] NOT NULL,
  "daily_fatigue_cap_pts" NUMERIC(5, 2) NOT NULL DEFAULT 14.00
);

CREATE TABLE IF NOT EXISTS "spa_appointment_booking" (
  "spa_booking_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "therapist_user_id" UUID NOT NULL,
  "guest_profile_id" UUID NOT NULL,
  "service_id" UUID,
  "cabin_id" UUID NOT NULL,
  "appointment_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "appointment_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "assigned_therapist_ids" UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  "mobile_equipment_ids" UUID[] DEFAULT '{}'::uuid[] NOT NULL,
  "treatment_range" TEXT NOT NULL,
  "turnaround_clean_range" TEXT NOT NULL,
  "requires_thermal_refill" BOOLEAN NOT NULL DEFAULT FALSE,
  "refill_window_range" TEXT,
  "therapist_ready_at" TIMESTAMPTZ(6),
  "session_completed_at" TIMESTAMPTZ(6),
  "fatigue_points_score" NUMERIC(4, 2) NOT NULL DEFAULT 2.00,
  "health_intake_signed" BOOLEAN NOT NULL DEFAULT FALSE,
  "booking_status" VARCHAR(24) NOT NULL DEFAULT 'BOOKED',
  "service_duration_minutes" INTEGER,
  "appointment_date" DATE,
  "is_experiment" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_reconstructed" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "spa_booking_therapist_lock" (
  "tenant_id" UUID NOT NULL,
  "spa_booking_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "therapist_user_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "locked_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "locked_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "service_date" DATE NOT NULL,
  "treatment_range" TEXT NOT NULL,
  "fatigue_points_score" NUMERIC(4, 2) NOT NULL,
  PRIMARY KEY ("spa_booking_id", "therapist_user_id")
);

CREATE TABLE IF NOT EXISTS "spa_booking_equipment_lock" (
  "tenant_id" UUID NOT NULL,
  "spa_booking_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "equipment_asset_id" UUID NOT NULL,
  "equipment_asset_code" VARCHAR(32) NOT NULL,
  "locked_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "locked_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "treatment_range" TEXT NOT NULL,
  PRIMARY KEY ("spa_booking_id", "equipment_asset_code")
);

CREATE TABLE IF NOT EXISTS "geothermal_refill_slot_token" (
  "spa_booking_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "header_pool_code" VARCHAR(24) NOT NULL DEFAULT 'MAIN_GEOTHERMAL_HEADER',
  "concurrent_slot_no" SMALLINT NOT NULL,
  "refill_window_range" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "spa_locker_towel_custody" (
  "custody_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "stay_id" UUID,
  "holder_profile_id" UUID NOT NULL,
  "locker_number" VARCHAR(16),
  "towels_issued_open" SMALLINT NOT NULL DEFAULT 0,
  "bathrobes_issued_open" SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "pool_thermal_water_quality_log" (
  "water_log_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "basin_code" VARCHAR(24) NOT NULL,
  "basin_regime_type" VARCHAR(32) NOT NULL,
  "water_temp_celsius" NUMERIC(5, 2) NOT NULL,
  "ph_value" NUMERIC(4, 2) NOT NULL,
  "free_chlorine_ppm" NUMERIC(5, 2),
  "thermal_flow_m3_per_hr" NUMERIC(8, 2),
  "tested_by_user_id" UUID NOT NULL,
  "tested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "gender_zone_transition_log" (
  "tenant_id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "zone_code" VARCHAR(24) NOT NULL,
  "current_access_state" VARCHAR(32) NOT NULL,
  "max_opposite_child_mos" SMALLINT NOT NULL DEFAULT 71,
  "last_sweep_verified_by" UUID,
  "last_sweep_verified_at" TIMESTAMPTZ(6),
  PRIMARY KEY ("tenant_id", "zone_code")
);

CREATE TABLE IF NOT EXISTS "ftr_clinical_cure_session" (
  "ftr_session_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "patient_profile_id" UUID NOT NULL,
  "physician_user_id" UUID NOT NULL,
  "icd10_diagnosis_code" VARCHAR(16) NOT NULL,
  "hbys_external_sync_ref" VARCHAR(48),
  "pre_bp_systolic_mmhg" SMALLINT,
  "post_bp_systolic_mmhg" SMALLINT,
  "patient_signature_uri" TEXT,
  "routed_folio_window_id" UUID NOT NULL
);

CREATE TABLE IF NOT EXISTS "health_tourism_exemption_dossier" (
  "dossier_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "folio_window_id" UUID NOT NULL UNIQUE,
  "patient_profile_id" UUID NOT NULL,
  "clinic_vkn_id" UUID NOT NULL,
  "citizenship_country" CHAR(2) NOT NULL,
  "holds_tr_ykn_residence" BOOLEAN NOT NULL,
  "days_in_tr_last_365d" SMALLINT NOT NULL,
  "passport_no" VARCHAR(32) NOT NULL,
  "foreign_home_address" TEXT NOT NULL,
  "entry_stamp_scan_uri" TEXT NOT NULL,
  "licensed_clinic_premise" BOOLEAN NOT NULL,
  "service_class" VARCHAR(24) NOT NULL,
  "gib_exemption_code" VARCHAR(8) NOT NULL DEFAULT '325',
  "physician_approved_by" UUID NOT NULL,
  "auditor_approved_by" UUID NOT NULL
);

CREATE TABLE IF NOT EXISTS "medical_insurance_gop_guarantee" (
  "gop_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "insurer_cari_id" UUID NOT NULL,
  "patient_profile_id" UUID NOT NULL,
  "gop_reference_no" VARCHAR(48) NOT NULL,
  "approved_limit_eur" NUMERIC(18, 2) NOT NULL,
  "patient_copay_eur" NUMERIC(18, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS "kids_club_custody_session" (
  "custody_session_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "child_profile_id" UUID NOT NULL,
  "age_zone_code" VARCHAR(24) NOT NULL,
  "drop_off_guardian_id" UUID NOT NULL,
  "pickup_guardian_id" UUID,
  "checked_in_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "checked_out_at" TIMESTAMPTZ(6),
  "custody_state" VARCHAR(24) NOT NULL DEFAULT 'IN_CLUB_CUSTODY'
);

CREATE TABLE IF NOT EXISTS "activity_risk_waiver_log" (
  "waiver_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "participant_profile_id" UUID NOT NULL,
  "completed_months_age" SMALLINT NOT NULL,
  "guardian_co_signer_id" UUID,
  "activity_code" VARCHAR(24) NOT NULL,
  "participant_weight_kg" NUMERIC(5, 1) NOT NULL,
  "signed_waiver_uri" TEXT NOT NULL,
  "signed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "recreation_rental_and_cabana_booking" (
  "rental_booking_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "stay_id" UUID,
  "holder_profile_id" UUID NOT NULL,
  "resource_type" VARCHAR(24) NOT NULL,
  "serialized_asset_barcode" VARCHAR(32),
  "waiver_id" UUID,
  "rented_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "returned_at" TIMESTAMPTZ(6),
  "checkout_hold_active" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS "hk_room_cleaning_task" (
  "hk_task_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "unit_id" UUID NOT NULL,
  "business_date" DATE NOT NULL,
  "assigned_attendant_id" UUID,
  "task_type" VARCHAR(32) NOT NULL,
  "effort_credits" NUMERIC(5, 2) NOT NULL,
  "queue_position_order" SMALLINT NOT NULL,
  "is_locked_current_next1" BOOLEAN NOT NULL DEFAULT FALSE,
  "hypoallergenic_kit_req" BOOLEAN NOT NULL DEFAULT FALSE,
  "sleep_skip_discrepancy" VARCHAR(16) NOT NULL DEFAULT 'NONE',
  "dnd_door_photo_uri" TEXT,
  "task_status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  "task_id" UUID,
  "task_kind" VARCHAR(32),
  "queued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "strip_done_at" TIMESTAMPTZ(6),
  "clean_started_at" TIMESTAMPTZ(6),
  "clean_done_at" TIMESTAMPTZ(6),
  "inspector_requested_at" TIMESTAMPTZ(6),
  "inspected_at" TIMESTAMPTZ(6),
  "is_experiment" BOOLEAN NOT NULL DEFAULT FALSE,
  "is_reconstructed" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "hk_demirbas_and_loan_custody" (
  "audit_custody_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "unit_id" UUID NOT NULL,
  "reservation_id" UUID,
  "record_type" VARCHAR(24) NOT NULL,
  "loan_item_barcode" VARCHAR(32),
  "missing_damaged_jsonb" JSONB,
  "damage_photo_uri" TEXT,
  "cleared_at" TIMESTAMPTZ(6)
);

CREATE TABLE IF NOT EXISTS "laundry_batch_and_valet_order" (
  "laundry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "batch_type" VARCHAR(24) NOT NULL,
  "soiled_weight_kg" NUMERIC(10, 2),
  "clean_returned_kg" NUMERIC(10, 2),
  "guest_stay_id" UUID,
  "express_surcharge_apply" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "cmms_engineering_work_order" (
  "wo_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "unit_id" UUID,
  "asset_qr_code" VARCHAR(32),
  "wo_priority" VARCHAR(16) NOT NULL,
  "hold_classification" VARCHAR(16) NOT NULL,
  "ptw_permit_type" VARCHAR(24),
  "assigned_tech_user_id" UUID,
  "wo_status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  "spawned_post_repair_hk" UUID,
  "order_id" UUID,
  "order_status" VARCHAR(24),
  "target_sla_at" TIMESTAMPTZ(6)
);

CREATE TABLE IF NOT EXISTS "engineering_legionella_and_energy_log" (
  "eng_log_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "seller_vkn_id" UUID,
  "business_date" DATE NOT NULL,
  "loop_type" VARCHAR(32) NOT NULL,
  "boiler_or_source_temp_c" NUMERIC(5, 2),
  "return_loop_temp_c" NUMERIC(5, 2),
  "lab_legionella_cfu_l" INTEGER,
  "electricity_kwh" NUMERIC(14, 2),
  "geothermal_intake_m3" NUMERIC(14, 2),
  "sorted_waste_kg" NUMERIC(12, 2),
  "loop_code" VARCHAR(32),
  "heat_transfer_coefficient_actual" NUMERIC(10, 4),
  "heat_transfer_coefficient_design" NUMERIC(10, 4),
  "recorded_at" TIMESTAMPTZ(6)
);

CREATE TABLE IF NOT EXISTS "utility_sub_meter_reading" (
  "reading_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "unit_id" UUID NOT NULL,
  "reservation_id" UUID,
  "lease_id" UUID,
  "meter_type" VARCHAR(16) NOT NULL,
  "index_check_in" NUMERIC(14, 3) NOT NULL,
  "index_check_out" NUMERIC(14, 3),
  "checkin_photo_uri" TEXT,
  "checkout_photo_uri" TEXT,
  "distributor_unit_cost" NUMERIC(12, 4) NOT NULL,
  "routed_folio_window_id" UUID,
  "delta_kwh_consumed" NUMERIC(14, 2) DEFAULT 0.00,
  "business_date" DATE
);

CREATE TABLE IF NOT EXISTS "security_incident_and_patrol_log" (
  "sec_record_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "record_type" VARCHAR(24) NOT NULL,
  "campus_zone_code" VARCHAR(32) NOT NULL,
  "involved_profile_id" UUID,
  "cctv_camera_bookmark" TEXT,
  "witness_statement_uris" TEXT[] DEFAULT '{}'::text[] NOT NULL,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "safe_deposit_box_custody" (
  "safe_custody_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "safe_box_number" VARCHAR(16) NOT NULL,
  "stay_id" UUID NOT NULL,
  "dual_key_issued_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "key_returned_at" TIMESTAMPTZ(6),
  "checkout_hold_active" BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS "main_gate_access_log" (
  "gate_entry_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "lane_category" VARCHAR(24) NOT NULL,
  "vehicle_plate" VARCHAR(20),
  "matched_reservation_id" UUID,
  "matched_po_id" UUID,
  "entered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "exited_at" TIMESTAMPTZ(6),
  "kvkk_purge_after_date" DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS "master_key_custody_audit" (
  "key_custody_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "staff_user_id" UUID NOT NULL,
  "kale_master_card_uid" VARCHAR(32) NOT NULL,
  "building_floor_scope" VARCHAR(32) NOT NULL,
  "valid_shift_from" TIMESTAMPTZ(6) NOT NULL,
  "valid_shift_until" TIMESTAMPTZ(6) NOT NULL,
  "returned_to_cabinet_at" TIMESTAMPTZ(6),
  "emergency_cancel_card_issued" BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS "infirmary_and_muster_log" (
  "med_muster_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "record_category" VARCHAR(24) NOT NULL,
  "profile_id" UUID,
  "staff_user_id" UUID,
  "vitals_bp_hr_spo2_jsonb" JSONB,
  "is_sgk_workplace_accident" BOOLEAN NOT NULL DEFAULT FALSE,
  "acute_gi_or_legionella" BOOLEAN NOT NULL DEFAULT FALSE,
  "muster_safe_verified_at" TIMESTAMPTZ(6),
  "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "gift_card_stored_value_voucher" (
  "voucher_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "voucher_code_qr" VARCHAR(32) NOT NULL,
  "seller_vkn_id" UUID NOT NULL,
  "initial_amount_try" NUMERIC(18, 2) NOT NULL,
  "remaining_balance_try" NUMERIC(18, 2) NOT NULL,
  "expires_on_date" DATE NOT NULL,
  UNIQUE ("tenant_id", "voucher_code_qr")
);

CREATE TABLE IF NOT EXISTS "outbound_iys_message_dispatch_log" (
  "message_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "recipient_profile_id" UUID NOT NULL,
  "origin_screen_code" VARCHAR(16) NOT NULL,
  "channel_type" VARCHAR(16) NOT NULL,
  "message_legal_class" VARCHAR(24) NOT NULL,
  "iys_consent_verified" BOOLEAN NOT NULL,
  "dispatched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "hr_employee_operational_card" (
  "employee_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "tckn_no" CHAR(11) NOT NULL,
  "full_name" TEXT NOT NULL,
  "worker_type" VARCHAR(32) NOT NULL DEFAULT 'PERMANENT',
  "sgk_ise_giris_bildirge" VARCHAR(32) NOT NULL,
  "work_permit_expires_on" DATE,
  "birth_date" DATE NOT NULL,
  "is_under_18_intern" BOOLEAN NOT NULL DEFAULT FALSE,
  "department_no" SMALLINT NOT NULL,
  "role_code" VARCHAR(48) NOT NULL,
  "mifare_pdks_badge_uid" VARCHAR(32) NOT NULL,
  "biometric_opt_in_signed" BOOLEAN NOT NULL DEFAULT FALSE,
  "tis_union_active" BOOLEAN NOT NULL DEFAULT FALSE,
  "denklestirme_bank_hours" NUMERIC(7, 2) NOT NULL DEFAULT 0.00,
  "ytd_overtime_hours" NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
  "max_advance_limit_try" NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  "employment_status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  UNIQUE ("tenant_id", "tckn_no"),
  UNIQUE ("tenant_id", "mifare_pdks_badge_uid")
);

CREATE TABLE IF NOT EXISTS "hr_shift_roster_assignment" (
  "shift_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "shift_date" DATE NOT NULL,
  "shift_start_ts" TIMESTAMPTZ(6) NOT NULL,
  "shift_end_ts" TIMESTAMPTZ(6) NOT NULL,
  "net_working_hours" NUMERIC(4, 2) NOT NULL,
  "is_night_shift" BOOLEAN NOT NULL DEFAULT FALSE,
  "shuttle_route_code" VARCHAR(24)
);

CREATE TABLE IF NOT EXISTS "hr_pdks_attendance_punch" (
  "punch_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "shift_id" UUID,
  "clock_in_ts" TIMESTAMPTZ(6) NOT NULL,
  "clock_out_ts" TIMESTAMPTZ(6),
  "overtime_disposition" VARCHAR(24) DEFAULT 'NONE',
  "sgk_e_rapor_leave_ref" VARCHAR(32),
  "overtime_hours_ytd" NUMERIC(8, 2) DEFAULT 0.00,
  "attendance_year" SMALLINT
);

CREATE TABLE IF NOT EXISTS "hr_leave_accrual_and_request" (
  "leave_request_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "leave_type" VARCHAR(32) NOT NULL,
  "leave_start_date" DATE NOT NULL,
  "leave_end_date" DATE NOT NULL,
  "days_or_hours_deducted" NUMERIC(6, 2) NOT NULL,
  "approval_status" VARCHAR(24) NOT NULL DEFAULT 'APPROVED'
);

CREATE TABLE IF NOT EXISTS "hr_lojman_bed_assignment" (
  "lojman_bed_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "building_room_code" VARCHAR(24) NOT NULL,
  "bed_no" SMALLINT NOT NULL,
  "occupant_employee_id" UUID,
  "dominant_shift_band" VARCHAR(16),
  UNIQUE ("tenant_id", "building_room_code", "bed_no")
);

CREATE TABLE IF NOT EXISTS "hr_isg_safety_certificate" (
  "cert_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "cert_type" VARCHAR(32) NOT NULL,
  "expires_on_date" DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS "hr_variable_earning_export_line" (
  "earning_line_id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "employee_id" UUID NOT NULL,
  "payroll_month" CHAR(7) NOT NULL,
  "earning_source" VARCHAR(32) NOT NULL,
  "logo_bordro_earning_code" VARCHAR(24) NOT NULL,
  "amount_try" NUMERIC(18, 2) NOT NULL,
  "tax_calculation_basis" VARCHAR(16) NOT NULL,
  "logo_ext_ref_uid" UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE
);