CREATE TABLE IF NOT EXISTS "durable_saga_state" (
  "saga_id" TEXT PRIMARY KEY,
  "tenant_id" UUID NOT NULL REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE,
  "saga_type" TEXT NOT NULL,
  "correlation_key" TEXT,
  "correlation_id" TEXT,
  "current_step" TEXT NOT NULL DEFAULT 'INIT',
  "current_step_index" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL,
  "step_log_json" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "state_payload_json" TEXT,
  "payload_json" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "compensation_log_json" TEXT NOT NULL DEFAULT '[]',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "idx_durable_saga_state_tenant_id" ON "durable_saga_state" ("tenant_id");

ALTER TABLE public.durable_saga_state ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.durable_saga_state FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_durable_saga_state_tenant ON public.durable_saga_state;

CREATE POLICY rls_durable_saga_state_tenant ON public.durable_saga_state USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid) WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE "resort_tenant_campus" DROP CONSTRAINT IF EXISTS "fk_resort_tenant_campus_seller_vkn_id", ADD CONSTRAINT "fk_resort_tenant_campus_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_legal_entity_vkn_tenant_id" ON "legal_entity_vkn" ("tenant_id");

ALTER TABLE "legal_entity_vkn" DROP CONSTRAINT IF EXISTS "fk_legal_entity_vkn_tenant_id", ADD CONSTRAINT "fk_legal_entity_vkn_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_profit_center_facility_tenant_id" ON "profit_center_facility" ("tenant_id");

ALTER TABLE "profit_center_facility" DROP CONSTRAINT IF EXISTS "fk_profit_center_facility_tenant_id", ADD CONSTRAINT "fk_profit_center_facility_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "profit_center_facility" DROP CONSTRAINT IF EXISTS "fk_profit_center_facility_seller_vkn_id", ADD CONSTRAINT "fk_profit_center_facility_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_fiscal_series_registry_tenant_id" ON "fiscal_series_registry" ("tenant_id");

ALTER TABLE "fiscal_series_registry" DROP CONSTRAINT IF EXISTS "fk_fiscal_series_registry_tenant_id", ADD CONSTRAINT "fk_fiscal_series_registry_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "fiscal_series_registry" DROP CONSTRAINT IF EXISTS "fk_fiscal_series_registry_vkn_id", ADD CONSTRAINT "fk_fiscal_series_registry_vkn_id" FOREIGN KEY ("vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_admin_policy_toggles_tenant_id" ON "admin_policy_toggles" ("tenant_id");

ALTER TABLE "admin_policy_toggles" DROP CONSTRAINT IF EXISTS "fk_admin_policy_toggles_tenant_id", ADD CONSTRAINT "fk_admin_policy_toggles_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "admin_policy_toggles" DROP CONSTRAINT IF EXISTS "fk_admin_policy_toggles_updated_by_user_id", ADD CONSTRAINT "fk_admin_policy_toggles_updated_by_user_id" FOREIGN KEY ("updated_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_statutory_tax_rate_schedule_tenant_id" ON "statutory_tax_rate_schedule" ("tenant_id");

ALTER TABLE "statutory_tax_rate_schedule" DROP CONSTRAINT IF EXISTS "fk_statutory_tax_rate_schedule_tenant_id", ADD CONSTRAINT "fk_statutory_tax_rate_schedule_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_iam_staff_user_tenant_id" ON "iam_staff_user" ("tenant_id");

ALTER TABLE "iam_staff_user" DROP CONSTRAINT IF EXISTS "fk_iam_staff_user_tenant_id", ADD CONSTRAINT "fk_iam_staff_user_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "iam_staff_user" DROP CONSTRAINT IF EXISTS "fk_iam_staff_user_employee_id", ADD CONSTRAINT "fk_iam_staff_user_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_maker_checker_approval_request_tenant_id" ON "maker_checker_approval_request" ("tenant_id");

ALTER TABLE "maker_checker_approval_request" DROP CONSTRAINT IF EXISTS "fk_maker_checker_approval_request_tenant_id", ADD CONSTRAINT "fk_maker_checker_approval_request_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "maker_checker_approval_request" DROP CONSTRAINT IF EXISTS "fk_maker_checker_approval_request_maker_user_id", ADD CONSTRAINT "fk_maker_checker_approval_request_maker_user_id" FOREIGN KEY ("maker_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_master_reason_code_tenant_id" ON "master_reason_code" ("tenant_id");

ALTER TABLE "master_reason_code" DROP CONSTRAINT IF EXISTS "fk_master_reason_code_tenant_id", ADD CONSTRAINT "fk_master_reason_code_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_subject_encryption_keys_tenant_id" ON "subject_encryption_keys" ("tenant_id");

ALTER TABLE "subject_encryption_keys" DROP CONSTRAINT IF EXISTS "fk_subject_encryption_keys_tenant_id", ADD CONSTRAINT "fk_subject_encryption_keys_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "subject_encryption_keys" DROP CONSTRAINT IF EXISTS "fk_subject_encryption_keys_profile_id", ADD CONSTRAINT "fk_subject_encryption_keys_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_audit_trail_events_tenant_id" ON "audit_trail_events" ("tenant_id");

ALTER TABLE "audit_trail_events" DROP CONSTRAINT IF EXISTS "fk_audit_trail_events_tenant_id", ADD CONSTRAINT "fk_audit_trail_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "audit_trail_events" DROP CONSTRAINT IF EXISTS "fk_audit_trail_events_seller_vkn_id", ADD CONSTRAINT "fk_audit_trail_events_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "audit_trail_events" DROP CONSTRAINT IF EXISTS "fk_audit_trail_events_subject_profile_id", ADD CONSTRAINT "fk_audit_trail_events_subject_profile_id" FOREIGN KEY ("subject_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE SET NULL;

ALTER TABLE "audit_trail_events" DROP CONSTRAINT IF EXISTS "fk_audit_trail_events_actor_user_id", ADD CONSTRAINT "fk_audit_trail_events_actor_user_id" FOREIGN KEY ("actor_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_registered_shift_terminal_tenant_id" ON "registered_shift_terminal" ("tenant_id");

ALTER TABLE "registered_shift_terminal" DROP CONSTRAINT IF EXISTS "fk_registered_shift_terminal_tenant_id", ADD CONSTRAINT "fk_registered_shift_terminal_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "registered_shift_terminal" DROP CONSTRAINT IF EXISTS "fk_registered_shift_terminal_profit_center_id", ADD CONSTRAINT "fk_registered_shift_terminal_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_maker_checker_delegation_rule_tenant_id" ON "maker_checker_delegation_rule" ("tenant_id");

ALTER TABLE "maker_checker_delegation_rule" DROP CONSTRAINT IF EXISTS "fk_maker_checker_delegation_rule_tenant_id", ADD CONSTRAINT "fk_maker_checker_delegation_rule_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_shift_handover_logbook_tenant_id" ON "shift_handover_logbook" ("tenant_id");

ALTER TABLE "shift_handover_logbook" DROP CONSTRAINT IF EXISTS "fk_shift_handover_logbook_tenant_id", ADD CONSTRAINT "fk_shift_handover_logbook_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "shift_handover_logbook" DROP CONSTRAINT IF EXISTS "fk_shift_handover_logbook_outgoing_user_id", ADD CONSTRAINT "fk_shift_handover_logbook_outgoing_user_id" FOREIGN KEY ("outgoing_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_internal_domain_events_tenant_id" ON "internal_domain_events" ("tenant_id");

ALTER TABLE "internal_domain_events" DROP CONSTRAINT IF EXISTS "fk_internal_domain_events_tenant_id", ADD CONSTRAINT "fk_internal_domain_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_metric_definition_tenant_id" ON "metric_definition" ("tenant_id");

ALTER TABLE "metric_definition" DROP CONSTRAINT IF EXISTS "fk_metric_definition_tenant_id", ADD CONSTRAINT "fk_metric_definition_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_metric_definition_version_tenant_id" ON "metric_definition_version" ("tenant_id");

ALTER TABLE "metric_definition_version" DROP CONSTRAINT IF EXISTS "fk_metric_definition_version_tenant_id", ADD CONSTRAINT "fk_metric_definition_version_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "metric_definition_version" DROP CONSTRAINT IF EXISTS "fk_metric_definition_version_author_user_id", ADD CONSTRAINT "fk_metric_definition_version_author_user_id" FOREIGN KEY ("author_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ai_action_proposal_tenant_id" ON "ai_action_proposal" ("tenant_id");

ALTER TABLE "ai_action_proposal" DROP CONSTRAINT IF EXISTS "fk_ai_action_proposal_tenant_id", ADD CONSTRAINT "fk_ai_action_proposal_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ai_action_proposal" DROP CONSTRAINT IF EXISTS "fk_ai_action_proposal_seller_vkn_id", ADD CONSTRAINT "fk_ai_action_proposal_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "ai_action_proposal" DROP CONSTRAINT IF EXISTS "fk_ai_action_proposal_block_id", ADD CONSTRAINT "fk_ai_action_proposal_block_id" FOREIGN KEY ("block_id") REFERENCES "campus_building_block" ("block_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_ai_recommendation_tenant_id" ON "ai_recommendation" ("tenant_id");

ALTER TABLE "ai_recommendation" DROP CONSTRAINT IF EXISTS "fk_ai_recommendation_tenant_id", ADD CONSTRAINT "fk_ai_recommendation_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ai_recommendation" DROP CONSTRAINT IF EXISTS "fk_ai_recommendation_seller_vkn_id", ADD CONSTRAINT "fk_ai_recommendation_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_structural_export_audit_log_tenant_id" ON "structural_export_audit_log" ("tenant_id");

ALTER TABLE "structural_export_audit_log" DROP CONSTRAINT IF EXISTS "fk_structural_export_audit_log_tenant_id", ADD CONSTRAINT "fk_structural_export_audit_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_external_ingest_source_config_tenant_id" ON "external_ingest_source_config" ("tenant_id");

ALTER TABLE "external_ingest_source_config" DROP CONSTRAINT IF EXISTS "fk_external_ingest_source_config_tenant_id", ADD CONSTRAINT "fk_external_ingest_source_config_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_commercial_margin_variance_snapshot_tenant_id" ON "commercial_margin_variance_snapshot" ("tenant_id");

ALTER TABLE "commercial_margin_variance_snapshot" DROP CONSTRAINT IF EXISTS "fk_commercial_margin_variance_snapshot_tenant_id", ADD CONSTRAINT "fk_commercial_margin_variance_snapshot_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "commercial_margin_variance_snapshot" DROP CONSTRAINT IF EXISTS "fk_commercial_margin_variance_snapshot_seller_vkn_id", ADD CONSTRAINT "fk_commercial_margin_variance_snapshot_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_quality_dof_capa_case_tenant_id" ON "quality_dof_capa_case" ("tenant_id");

ALTER TABLE "quality_dof_capa_case" DROP CONSTRAINT IF EXISTS "fk_quality_dof_capa_case_tenant_id", ADD CONSTRAINT "fk_quality_dof_capa_case_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "quality_dof_capa_case" DROP CONSTRAINT IF EXISTS "fk_quality_dof_capa_case_owner_user_id", ADD CONSTRAINT "fk_quality_dof_capa_case_owner_user_id" FOREIGN KEY ("owner_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_entity_collaboration_mention_tenant_id" ON "entity_collaboration_mention" ("tenant_id");

ALTER TABLE "entity_collaboration_mention" DROP CONSTRAINT IF EXISTS "fk_entity_collaboration_mention_tenant_id", ADD CONSTRAINT "fk_entity_collaboration_mention_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "entity_collaboration_mention" DROP CONSTRAINT IF EXISTS "fk_entity_collaboration_mention_author_user_id", ADD CONSTRAINT "fk_entity_collaboration_mention_author_user_id" FOREIGN KEY ("author_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_campus_building_block_tenant_id" ON "campus_building_block" ("tenant_id");

ALTER TABLE "campus_building_block" DROP CONSTRAINT IF EXISTS "fk_campus_building_block_tenant_id", ADD CONSTRAINT "fk_campus_building_block_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_unit_category_tenant_id" ON "unit_category" ("tenant_id");

ALTER TABLE "unit_category" DROP CONSTRAINT IF EXISTS "fk_unit_category_tenant_id", ADD CONSTRAINT "fk_unit_category_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_physical_unit_tenant_id" ON "physical_unit" ("tenant_id");

ALTER TABLE "physical_unit" DROP CONSTRAINT IF EXISTS "fk_physical_unit_tenant_id", ADD CONSTRAINT "fk_physical_unit_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "physical_unit" DROP CONSTRAINT IF EXISTS "fk_physical_unit_seller_vkn_id", ADD CONSTRAINT "fk_physical_unit_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "physical_unit" DROP CONSTRAINT IF EXISTS "fk_physical_unit_block_id", ADD CONSTRAINT "fk_physical_unit_block_id" FOREIGN KEY ("block_id") REFERENCES "campus_building_block" ("block_id") ON DELETE CASCADE;

ALTER TABLE "physical_unit" DROP CONSTRAINT IF EXISTS "fk_physical_unit_category_id", ADD CONSTRAINT "fk_physical_unit_category_id" FOREIGN KEY ("category_id") REFERENCES "unit_category" ("category_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_lock_off_dag_edge_tenant_id" ON "lock_off_dag_edge" ("tenant_id");

ALTER TABLE "lock_off_dag_edge" DROP CONSTRAINT IF EXISTS "fk_lock_off_dag_edge_tenant_id", ADD CONSTRAINT "fk_lock_off_dag_edge_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "lock_off_dag_edge" DROP CONSTRAINT IF EXISTS "fk_lock_off_dag_edge_parent_unit_id", ADD CONSTRAINT "fk_lock_off_dag_edge_parent_unit_id" FOREIGN KEY ("parent_unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "lock_off_dag_edge" DROP CONSTRAINT IF EXISTS "fk_lock_off_dag_edge_child_unit_id", ADD CONSTRAINT "fk_lock_off_dag_edge_child_unit_id" FOREIGN KEY ("child_unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS "idx_unit_inventory_day_lock_tenant_id" ON "unit_inventory_day_lock" ("tenant_id");

ALTER TABLE "unit_inventory_day_lock" DROP CONSTRAINT IF EXISTS "fk_unit_inventory_day_lock_tenant_id", ADD CONSTRAINT "fk_unit_inventory_day_lock_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "unit_inventory_day_lock" DROP CONSTRAINT IF EXISTS "fk_unit_inventory_day_lock_unit_id", ADD CONSTRAINT "fk_unit_inventory_day_lock_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "unit_inventory_day_lock" DROP CONSTRAINT IF EXISTS "fk_unit_inventory_day_lock_reservation_id", ADD CONSTRAINT "fk_unit_inventory_day_lock_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_rms_demand_calendar_day_tenant_id" ON "rms_demand_calendar_day" ("tenant_id");

ALTER TABLE "rms_demand_calendar_day" DROP CONSTRAINT IF EXISTS "fk_rms_demand_calendar_day_tenant_id", ADD CONSTRAINT "fk_rms_demand_calendar_day_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_package_wrapper_tenant_id" ON "package_wrapper" ("tenant_id");

ALTER TABLE "package_wrapper" DROP CONSTRAINT IF EXISTS "fk_package_wrapper_tenant_id", ADD CONSTRAINT "fk_package_wrapper_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_package_allowance_split_line_tenant_id" ON "package_allowance_split_line" ("tenant_id");

ALTER TABLE "package_allowance_split_line" DROP CONSTRAINT IF EXISTS "fk_package_allowance_split_line_tenant_id", ADD CONSTRAINT "fk_package_allowance_split_line_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "package_allowance_split_line" DROP CONSTRAINT IF EXISTS "fk_package_allowance_split_line_profit_center_id", ADD CONSTRAINT "fk_package_allowance_split_line_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "package_allowance_split_line" DROP CONSTRAINT IF EXISTS "fk_package_allowance_split_line_package_id", ADD CONSTRAINT "fk_package_allowance_split_line_package_id" FOREIGN KEY ("package_id") REFERENCES "package_wrapper" ("package_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_cancellation_deposit_policy_tenant_id" ON "cancellation_deposit_policy" ("tenant_id");

ALTER TABLE "cancellation_deposit_policy" DROP CONSTRAINT IF EXISTS "fk_cancellation_deposit_policy_tenant_id", ADD CONSTRAINT "fk_cancellation_deposit_policy_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_rms_rate_plan_tenant_id" ON "rms_rate_plan" ("tenant_id");

ALTER TABLE "rms_rate_plan" DROP CONSTRAINT IF EXISTS "fk_rms_rate_plan_tenant_id", ADD CONSTRAINT "fk_rms_rate_plan_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "rms_rate_plan" DROP CONSTRAINT IF EXISTS "fk_rms_rate_plan_package_id", ADD CONSTRAINT "fk_rms_rate_plan_package_id" FOREIGN KEY ("package_id") REFERENCES "package_wrapper" ("package_id") ON DELETE CASCADE;

ALTER TABLE "rms_rate_plan" DROP CONSTRAINT IF EXISTS "fk_rms_rate_plan_cancel_policy_id", ADD CONSTRAINT "fk_rms_rate_plan_cancel_policy_id" FOREIGN KEY ("cancel_policy_id") REFERENCES "cancellation_deposit_policy" ("policy_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_rate_plan_child_age_bracket_tenant_id" ON "rate_plan_child_age_bracket" ("tenant_id");

ALTER TABLE "rate_plan_child_age_bracket" DROP CONSTRAINT IF EXISTS "fk_rate_plan_child_age_bracket_tenant_id", ADD CONSTRAINT "fk_rate_plan_child_age_bracket_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "rate_plan_child_age_bracket" DROP CONSTRAINT IF EXISTS "fk_rate_plan_child_age_bracket_rate_plan_id", ADD CONSTRAINT "fk_rate_plan_child_age_bracket_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_rms_daily_rate_restriction_grid_tenant_id" ON "rms_daily_rate_restriction_grid" ("tenant_id");

ALTER TABLE "rms_daily_rate_restriction_grid" DROP CONSTRAINT IF EXISTS "fk_rms_daily_rate_restriction_grid_tenant_id", ADD CONSTRAINT "fk_rms_daily_rate_restriction_grid_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "rms_daily_rate_restriction_grid" DROP CONSTRAINT IF EXISTS "fk_rms_daily_rate_restriction_grid_category_id", ADD CONSTRAINT "fk_rms_daily_rate_restriction_grid_category_id" FOREIGN KEY ("category_id") REFERENCES "unit_category" ("category_id") ON DELETE CASCADE;

ALTER TABLE "rms_daily_rate_restriction_grid" DROP CONSTRAINT IF EXISTS "fk_rms_daily_rate_restriction_grid_rate_plan_id", ADD CONSTRAINT "fk_rms_daily_rate_restriction_grid_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_channel_manager_connection_tenant_id" ON "channel_manager_connection" ("tenant_id");

ALTER TABLE "channel_manager_connection" DROP CONSTRAINT IF EXISTS "fk_channel_manager_connection_tenant_id", ADD CONSTRAINT "fk_channel_manager_connection_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_channel_sku_mapping_tenant_id" ON "channel_sku_mapping" ("tenant_id");

ALTER TABLE "channel_sku_mapping" DROP CONSTRAINT IF EXISTS "fk_channel_sku_mapping_tenant_id", ADD CONSTRAINT "fk_channel_sku_mapping_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "channel_sku_mapping" DROP CONSTRAINT IF EXISTS "fk_channel_sku_mapping_category_id", ADD CONSTRAINT "fk_channel_sku_mapping_category_id" FOREIGN KEY ("category_id") REFERENCES "unit_category" ("category_id") ON DELETE CASCADE;

ALTER TABLE "channel_sku_mapping" DROP CONSTRAINT IF EXISTS "fk_channel_sku_mapping_rate_plan_id", ADD CONSTRAINT "fk_channel_sku_mapping_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE CASCADE;

ALTER TABLE "channel_sku_mapping" DROP CONSTRAINT IF EXISTS "fk_channel_sku_mapping_channel_id", ADD CONSTRAINT "fk_channel_sku_mapping_channel_id" FOREIGN KEY ("channel_id") REFERENCES "channel_manager_connection" ("channel_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_rms_pace_forecast_snapshot_tenant_id" ON "rms_pace_forecast_snapshot" ("tenant_id");

ALTER TABLE "rms_pace_forecast_snapshot" DROP CONSTRAINT IF EXISTS "fk_rms_pace_forecast_snapshot_tenant_id", ADD CONSTRAINT "fk_rms_pace_forecast_snapshot_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_golden_profile_tenant_id" ON "golden_profile" ("tenant_id");

ALTER TABLE "golden_profile" DROP CONSTRAINT IF EXISTS "fk_golden_profile_tenant_id", ADD CONSTRAINT "fk_golden_profile_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_profile_identity_document_history_tenant_id" ON "profile_identity_document_history" ("tenant_id");

ALTER TABLE "profile_identity_document_history" DROP CONSTRAINT IF EXISTS "fk_profile_identity_document_history_tenant_id", ADD CONSTRAINT "fk_profile_identity_document_history_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "profile_identity_document_history" DROP CONSTRAINT IF EXISTS "fk_profile_identity_document_history_profile_id", ADD CONSTRAINT "fk_profile_identity_document_history_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_household_guardian_link_tenant_id" ON "household_guardian_link" ("tenant_id");

ALTER TABLE "household_guardian_link" DROP CONSTRAINT IF EXISTS "fk_household_guardian_link_tenant_id", ADD CONSTRAINT "fk_household_guardian_link_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "household_guardian_link" DROP CONSTRAINT IF EXISTS "fk_household_guardian_link_child_profile_id", ADD CONSTRAINT "fk_household_guardian_link_child_profile_id" FOREIGN KEY ("child_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "household_guardian_link" DROP CONSTRAINT IF EXISTS "fk_household_guardian_link_guardian_profile_id", ADD CONSTRAINT "fk_household_guardian_link_guardian_profile_id" FOREIGN KEY ("guardian_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS "idx_profile_allergy_flag_tenant_id" ON "profile_allergy_flag" ("tenant_id");

ALTER TABLE "profile_allergy_flag" DROP CONSTRAINT IF EXISTS "fk_profile_allergy_flag_tenant_id", ADD CONSTRAINT "fk_profile_allergy_flag_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "profile_allergy_flag" DROP CONSTRAINT IF EXISTS "fk_profile_allergy_flag_profile_id", ADD CONSTRAINT "fk_profile_allergy_flag_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_cari_account_tenant_id" ON "b2b_cari_account" ("tenant_id");

ALTER TABLE "b2b_cari_account" DROP CONSTRAINT IF EXISTS "fk_b2b_cari_account_tenant_id", ADD CONSTRAINT "fk_b2b_cari_account_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_tour_operator_contract_tenant_id" ON "b2b_tour_operator_contract" ("tenant_id");

ALTER TABLE "b2b_tour_operator_contract" DROP CONSTRAINT IF EXISTS "fk_b2b_tour_operator_contract_tenant_id", ADD CONSTRAINT "fk_b2b_tour_operator_contract_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "b2b_tour_operator_contract" DROP CONSTRAINT IF EXISTS "fk_b2b_tour_operator_contract_rate_plan_id", ADD CONSTRAINT "fk_b2b_tour_operator_contract_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE CASCADE;

ALTER TABLE "b2b_tour_operator_contract" DROP CONSTRAINT IF EXISTS "fk_b2b_tour_operator_contract_cari_id", ADD CONSTRAINT "fk_b2b_tour_operator_contract_cari_id" FOREIGN KEY ("cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_contract_eb_tier_tenant_id" ON "b2b_contract_eb_tier" ("tenant_id");

ALTER TABLE "b2b_contract_eb_tier" DROP CONSTRAINT IF EXISTS "fk_b2b_contract_eb_tier_tenant_id", ADD CONSTRAINT "fk_b2b_contract_eb_tier_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "b2b_contract_eb_tier" DROP CONSTRAINT IF EXISTS "fk_b2b_contract_eb_tier_to_contract_id", ADD CONSTRAINT "fk_b2b_contract_eb_tier_to_contract_id" FOREIGN KEY ("to_contract_id") REFERENCES "b2b_tour_operator_contract" ("to_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_contract_spo_offer_tenant_id" ON "b2b_contract_spo_offer" ("tenant_id");

ALTER TABLE "b2b_contract_spo_offer" DROP CONSTRAINT IF EXISTS "fk_b2b_contract_spo_offer_tenant_id", ADD CONSTRAINT "fk_b2b_contract_spo_offer_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "b2b_contract_spo_offer" DROP CONSTRAINT IF EXISTS "fk_b2b_contract_spo_offer_to_contract_id", ADD CONSTRAINT "fk_b2b_contract_spo_offer_to_contract_id" FOREIGN KEY ("to_contract_id") REFERENCES "b2b_tour_operator_contract" ("to_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_allotment_daily_block_tenant_id" ON "b2b_allotment_daily_block" ("tenant_id");

ALTER TABLE "b2b_allotment_daily_block" DROP CONSTRAINT IF EXISTS "fk_b2b_allotment_daily_block_tenant_id", ADD CONSTRAINT "fk_b2b_allotment_daily_block_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "b2b_allotment_daily_block" DROP CONSTRAINT IF EXISTS "fk_b2b_allotment_daily_block_category_id", ADD CONSTRAINT "fk_b2b_allotment_daily_block_category_id" FOREIGN KEY ("category_id") REFERENCES "unit_category" ("category_id") ON DELETE CASCADE;

ALTER TABLE "b2b_allotment_daily_block" DROP CONSTRAINT IF EXISTS "fk_b2b_allotment_daily_block_to_contract_id", ADD CONSTRAINT "fk_b2b_allotment_daily_block_to_contract_id" FOREIGN KEY ("to_contract_id") REFERENCES "b2b_tour_operator_contract" ("to_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_b2b_eb_advance_cash_pool_tenant_id" ON "b2b_eb_advance_cash_pool" ("tenant_id");

ALTER TABLE "b2b_eb_advance_cash_pool" DROP CONSTRAINT IF EXISTS "fk_b2b_eb_advance_cash_pool_tenant_id", ADD CONSTRAINT "fk_b2b_eb_advance_cash_pool_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "b2b_eb_advance_cash_pool" DROP CONSTRAINT IF EXISTS "fk_b2b_eb_advance_cash_pool_to_contract_id", ADD CONSTRAINT "fk_b2b_eb_advance_cash_pool_to_contract_id" FOREIGN KEY ("to_contract_id") REFERENCES "b2b_tour_operator_contract" ("to_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_to_voucher_price_check_queue_tenant_id" ON "to_voucher_price_check_queue" ("tenant_id");

ALTER TABLE "to_voucher_price_check_queue" DROP CONSTRAINT IF EXISTS "fk_to_voucher_price_check_queue_tenant_id", ADD CONSTRAINT "fk_to_voucher_price_check_queue_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "to_voucher_price_check_queue" DROP CONSTRAINT IF EXISTS "fk_to_voucher_price_check_queue_to_contract_id", ADD CONSTRAINT "fk_to_voucher_price_check_queue_to_contract_id" FOREIGN KEY ("to_contract_id") REFERENCES "b2b_tour_operator_contract" ("to_contract_id") ON DELETE CASCADE;

ALTER TABLE "to_voucher_price_check_queue" DROP CONSTRAINT IF EXISTS "fk_to_voucher_price_check_queue_reservation_id", ADD CONSTRAINT "fk_to_voucher_price_check_queue_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_corporate_rate_agreement_tenant_id" ON "corporate_rate_agreement" ("tenant_id");

ALTER TABLE "corporate_rate_agreement" DROP CONSTRAINT IF EXISTS "fk_corporate_rate_agreement_tenant_id", ADD CONSTRAINT "fk_corporate_rate_agreement_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "corporate_rate_agreement" DROP CONSTRAINT IF EXISTS "fk_corporate_rate_agreement_rate_plan_id", ADD CONSTRAINT "fk_corporate_rate_agreement_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE CASCADE;

ALTER TABLE "corporate_rate_agreement" DROP CONSTRAINT IF EXISTS "fk_corporate_rate_agreement_cari_id", ADD CONSTRAINT "fk_corporate_rate_agreement_cari_id" FOREIGN KEY ("cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_group_block_master_tenant_id" ON "group_block_master" ("tenant_id");

ALTER TABLE "group_block_master" DROP CONSTRAINT IF EXISTS "fk_group_block_master_tenant_id", ADD CONSTRAINT "fk_group_block_master_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "group_block_master" DROP CONSTRAINT IF EXISTS "fk_group_block_master_organizer_cari_id", ADD CONSTRAINT "fk_group_block_master_organizer_cari_id" FOREIGN KEY ("organizer_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

ALTER TABLE "group_block_master" DROP CONSTRAINT IF EXISTS "fk_group_block_master_master_pm_folio_win_id", ADD CONSTRAINT "fk_group_block_master_master_pm_folio_win_id" FOREIGN KEY ("master_pm_folio_win_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_mice_function_space_tenant_id" ON "mice_function_space" ("tenant_id");

ALTER TABLE "mice_function_space" DROP CONSTRAINT IF EXISTS "fk_mice_function_space_tenant_id", ADD CONSTRAINT "fk_mice_function_space_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_mice_space_dag_edge_tenant_id" ON "mice_space_dag_edge" ("tenant_id");

ALTER TABLE "mice_space_dag_edge" DROP CONSTRAINT IF EXISTS "fk_mice_space_dag_edge_tenant_id", ADD CONSTRAINT "fk_mice_space_dag_edge_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "mice_space_dag_edge" DROP CONSTRAINT IF EXISTS "fk_mice_space_dag_edge_parent_space_id", ADD CONSTRAINT "fk_mice_space_dag_edge_parent_space_id" FOREIGN KEY ("parent_space_id") REFERENCES "mice_function_space" ("space_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_banquet_event_order_beo_tenant_id" ON "banquet_event_order_beo" ("tenant_id");

ALTER TABLE "banquet_event_order_beo" DROP CONSTRAINT IF EXISTS "fk_banquet_event_order_beo_tenant_id", ADD CONSTRAINT "fk_banquet_event_order_beo_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "banquet_event_order_beo" DROP CONSTRAINT IF EXISTS "fk_banquet_event_order_beo_group_id", ADD CONSTRAINT "fk_banquet_event_order_beo_group_id" FOREIGN KEY ("group_id") REFERENCES "group_block_master" ("group_id") ON DELETE SET NULL;

ALTER TABLE "banquet_event_order_beo" DROP CONSTRAINT IF EXISTS "fk_banquet_event_order_beo_space_id", ADD CONSTRAINT "fk_banquet_event_order_beo_space_id" FOREIGN KEY ("space_id") REFERENCES "mice_function_space" ("space_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_beo_redline_revision_alert_tenant_id" ON "beo_redline_revision_alert" ("tenant_id");

ALTER TABLE "beo_redline_revision_alert" DROP CONSTRAINT IF EXISTS "fk_beo_redline_revision_alert_tenant_id", ADD CONSTRAINT "fk_beo_redline_revision_alert_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "beo_redline_revision_alert" DROP CONSTRAINT IF EXISTS "fk_beo_redline_revision_alert_beo_id", ADD CONSTRAINT "fk_beo_redline_revision_alert_beo_id" FOREIGN KEY ("beo_id") REFERENCES "banquet_event_order_beo" ("beo_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_reservation_master_tenant_id" ON "reservation_master" ("tenant_id");

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_tenant_id", ADD CONSTRAINT "fk_reservation_master_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_booked_category_id", ADD CONSTRAINT "fk_reservation_master_booked_category_id" FOREIGN KEY ("booked_category_id") REFERENCES "unit_category" ("category_id") ON DELETE SET NULL;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_assigned_unit_id", ADD CONSTRAINT "fk_reservation_master_assigned_unit_id" FOREIGN KEY ("assigned_unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE SET NULL;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_package_id", ADD CONSTRAINT "fk_reservation_master_package_id" FOREIGN KEY ("package_id") REFERENCES "package_wrapper" ("package_id") ON DELETE SET NULL;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_rate_plan_id", ADD CONSTRAINT "fk_reservation_master_rate_plan_id" FOREIGN KEY ("rate_plan_id") REFERENCES "rms_rate_plan" ("rate_plan_id") ON DELETE SET NULL;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_primary_profile_id", ADD CONSTRAINT "fk_reservation_master_primary_profile_id" FOREIGN KEY ("primary_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_agency_cari_id", ADD CONSTRAINT "fk_reservation_master_agency_cari_id" FOREIGN KEY ("agency_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE SET NULL;

ALTER TABLE "reservation_master" DROP CONSTRAINT IF EXISTS "fk_reservation_master_group_id", ADD CONSTRAINT "fk_reservation_master_group_id" FOREIGN KEY ("group_id") REFERENCES "group_block_master" ("group_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_reservation_stay_occupant_tenant_id" ON "reservation_stay_occupant" ("tenant_id");

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_tenant_id", ADD CONSTRAINT "fk_reservation_stay_occupant_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_seller_vkn_id", ADD CONSTRAINT "fk_reservation_stay_occupant_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_unit_id", ADD CONSTRAINT "fk_reservation_stay_occupant_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_profile_id", ADD CONSTRAINT "fk_reservation_stay_occupant_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_reservation_id", ADD CONSTRAINT "fk_reservation_stay_occupant_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE CASCADE;

ALTER TABLE "reservation_stay_occupant" DROP CONSTRAINT IF EXISTS "fk_reservation_stay_occupant_target_folio_window_id", ADD CONSTRAINT "fk_reservation_stay_occupant_target_folio_window_id" FOREIGN KEY ("target_folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_credential_media_pass_tenant_id" ON "credential_media_pass" ("tenant_id");

ALTER TABLE "credential_media_pass" DROP CONSTRAINT IF EXISTS "fk_credential_media_pass_tenant_id", ADD CONSTRAINT "fk_credential_media_pass_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "credential_media_pass" DROP CONSTRAINT IF EXISTS "fk_credential_media_pass_holder_profile_id", ADD CONSTRAINT "fk_credential_media_pass_holder_profile_id" FOREIGN KEY ("holder_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "credential_media_pass" DROP CONSTRAINT IF EXISTS "fk_credential_media_pass_stay_id", ADD CONSTRAINT "fk_credential_media_pass_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "credential_media_pass" DROP CONSTRAINT IF EXISTS "fk_credential_media_pass_target_folio_window_id", ADD CONSTRAINT "fk_credential_media_pass_target_folio_window_id" FOREIGN KEY ("target_folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_pay_by_link_intent_tenant_id" ON "pay_by_link_intent" ("tenant_id");

ALTER TABLE "pay_by_link_intent" DROP CONSTRAINT IF EXISTS "fk_pay_by_link_intent_tenant_id", ADD CONSTRAINT "fk_pay_by_link_intent_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pay_by_link_intent" DROP CONSTRAINT IF EXISTS "fk_pay_by_link_intent_reservation_id", ADD CONSTRAINT "fk_pay_by_link_intent_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_folio_window_tenant_id" ON "folio_window" ("tenant_id");

ALTER TABLE "folio_window" DROP CONSTRAINT IF EXISTS "fk_folio_window_tenant_id", ADD CONSTRAINT "fk_folio_window_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "folio_window" DROP CONSTRAINT IF EXISTS "fk_folio_window_seller_vkn_id", ADD CONSTRAINT "fk_folio_window_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

ALTER TABLE "folio_window" DROP CONSTRAINT IF EXISTS "fk_folio_window_payer_profile_id", ADD CONSTRAINT "fk_folio_window_payer_profile_id" FOREIGN KEY ("payer_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE SET NULL;

ALTER TABLE "folio_window" DROP CONSTRAINT IF EXISTS "fk_folio_window_payer_cari_id", ADD CONSTRAINT "fk_folio_window_payer_cari_id" FOREIGN KEY ("payer_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE SET NULL;

ALTER TABLE "folio_window" DROP CONSTRAINT IF EXISTS "fk_folio_window_reservation_id", ADD CONSTRAINT "fk_folio_window_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_folio_routing_rule_tenant_id" ON "folio_routing_rule" ("tenant_id");

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_tenant_id", ADD CONSTRAINT "fk_folio_routing_rule_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_target_seller_vkn_id", ADD CONSTRAINT "fk_folio_routing_rule_target_seller_vkn_id" FOREIGN KEY ("target_seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_group_id", ADD CONSTRAINT "fk_folio_routing_rule_group_id" FOREIGN KEY ("group_id") REFERENCES "group_block_master" ("group_id") ON DELETE SET NULL;

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_reservation_id", ADD CONSTRAINT "fk_folio_routing_rule_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_source_stay_id", ADD CONSTRAINT "fk_folio_routing_rule_source_stay_id" FOREIGN KEY ("source_stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "folio_routing_rule" DROP CONSTRAINT IF EXISTS "fk_folio_routing_rule_target_folio_window_id", ADD CONSTRAINT "fk_folio_routing_rule_target_folio_window_id" FOREIGN KEY ("target_folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_folio_ledger_entry_tenant_id" ON "folio_ledger_entry" ("tenant_id");

ALTER TABLE "folio_ledger_entry" DROP CONSTRAINT IF EXISTS "fk_folio_ledger_entry_tenant_id", ADD CONSTRAINT "fk_folio_ledger_entry_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "folio_ledger_entry" DROP CONSTRAINT IF EXISTS "fk_folio_ledger_entry_seller_vkn_id", ADD CONSTRAINT "fk_folio_ledger_entry_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

ALTER TABLE "folio_ledger_entry" DROP CONSTRAINT IF EXISTS "fk_folio_ledger_entry_unit_id", ADD CONSTRAINT "fk_folio_ledger_entry_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE SET NULL;

ALTER TABLE "folio_ledger_entry" DROP CONSTRAINT IF EXISTS "fk_folio_ledger_entry_stay_id", ADD CONSTRAINT "fk_folio_ledger_entry_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "folio_ledger_entry" DROP CONSTRAINT IF EXISTS "fk_folio_ledger_entry_folio_window_id", ADD CONSTRAINT "fk_folio_ledger_entry_folio_window_id" FOREIGN KEY ("folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_package_allowance_ledger_tenant_id" ON "package_allowance_ledger" ("tenant_id");

ALTER TABLE "package_allowance_ledger" DROP CONSTRAINT IF EXISTS "fk_package_allowance_ledger_tenant_id", ADD CONSTRAINT "fk_package_allowance_ledger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "package_allowance_ledger" DROP CONSTRAINT IF EXISTS "fk_package_allowance_ledger_reservation_id", ADD CONSTRAINT "fk_package_allowance_ledger_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE CASCADE;

ALTER TABLE "package_allowance_ledger" DROP CONSTRAINT IF EXISTS "fk_package_allowance_ledger_split_line_id", ADD CONSTRAINT "fk_package_allowance_ledger_split_line_id" FOREIGN KEY ("split_line_id") REFERENCES "package_allowance_split_line" ("split_line_id") ON DELETE CASCADE;

ALTER TABLE "package_allowance_ledger" DROP CONSTRAINT IF EXISTS "fk_package_allowance_ledger_source_pos_check_id", ADD CONSTRAINT "fk_package_allowance_ledger_source_pos_check_id" FOREIGN KEY ("source_pos_check_id") REFERENCES "pos_check_header" ("pos_check_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_cashier_shift_session_tenant_id" ON "cashier_shift_session" ("tenant_id");

ALTER TABLE "cashier_shift_session" DROP CONSTRAINT IF EXISTS "fk_cashier_shift_session_tenant_id", ADD CONSTRAINT "fk_cashier_shift_session_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "cashier_shift_session" DROP CONSTRAINT IF EXISTS "fk_cashier_shift_session_profit_center_id", ADD CONSTRAINT "fk_cashier_shift_session_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "cashier_shift_session" DROP CONSTRAINT IF EXISTS "fk_cashier_shift_session_cashier_user_id", ADD CONSTRAINT "fk_cashier_shift_session_cashier_user_id" FOREIGN KEY ("cashier_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_night_audit_run_log_tenant_id" ON "night_audit_run_log" ("tenant_id");

ALTER TABLE "night_audit_run_log" DROP CONSTRAINT IF EXISTS "fk_night_audit_run_log_tenant_id", ADD CONSTRAINT "fk_night_audit_run_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "night_audit_run_log" DROP CONSTRAINT IF EXISTS "fk_night_audit_run_log_income_auditor_user_id", ADD CONSTRAINT "fk_night_audit_run_log_income_auditor_user_id" FOREIGN KEY ("income_auditor_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_income_audit_exception_task_tenant_id" ON "income_audit_exception_task" ("tenant_id");

ALTER TABLE "income_audit_exception_task" DROP CONSTRAINT IF EXISTS "fk_income_audit_exception_task_tenant_id", ADD CONSTRAINT "fk_income_audit_exception_task_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "income_audit_exception_task" DROP CONSTRAINT IF EXISTS "fk_income_audit_exception_task_reservation_id", ADD CONSTRAINT "fk_income_audit_exception_task_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "income_audit_exception_task" DROP CONSTRAINT IF EXISTS "fk_income_audit_exception_task_pos_check_id", ADD CONSTRAINT "fk_income_audit_exception_task_pos_check_id" FOREIGN KEY ("pos_check_id") REFERENCES "pos_check_header" ("pos_check_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_guest_concierge_request_tenant_id" ON "guest_concierge_request" ("tenant_id");

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_tenant_id", ADD CONSTRAINT "fk_guest_concierge_request_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_seller_vkn_id", ADD CONSTRAINT "fk_guest_concierge_request_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_unit_id", ADD CONSTRAINT "fk_guest_concierge_request_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE SET NULL;

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_reservation_id", ADD CONSTRAINT "fk_guest_concierge_request_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_linked_hk_task_id", ADD CONSTRAINT "fk_guest_concierge_request_linked_hk_task_id" FOREIGN KEY ("linked_hk_task_id") REFERENCES "hk_room_cleaning_task" ("hk_task_id") ON DELETE SET NULL;

ALTER TABLE "guest_concierge_request" DROP CONSTRAINT IF EXISTS "fk_guest_concierge_request_linked_cmms_wo_id", ADD CONSTRAINT "fk_guest_concierge_request_linked_cmms_wo_id" FOREIGN KEY ("linked_cmms_wo_id") REFERENCES "cmms_engineering_work_order" ("wo_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_lost_and_found_item_tenant_id" ON "lost_and_found_item" ("tenant_id");

ALTER TABLE "lost_and_found_item" DROP CONSTRAINT IF EXISTS "fk_lost_and_found_item_tenant_id", ADD CONSTRAINT "fk_lost_and_found_item_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "lost_and_found_item" DROP CONSTRAINT IF EXISTS "fk_lost_and_found_item_found_in_unit_id", ADD CONSTRAINT "fk_lost_and_found_item_found_in_unit_id" FOREIGN KEY ("found_in_unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE SET NULL;

ALTER TABLE "lost_and_found_item" DROP CONSTRAINT IF EXISTS "fk_lost_and_found_item_matched_profile_id", ADD CONSTRAINT "fk_lost_and_found_item_matched_profile_id" FOREIGN KEY ("matched_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE SET NULL;

ALTER TABLE "lost_and_found_item" DROP CONSTRAINT IF EXISTS "fk_lost_and_found_item_found_by_user_id", ADD CONSTRAINT "fk_lost_and_found_item_found_by_user_id" FOREIGN KEY ("found_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_bell_luggage_custody_tag_tenant_id" ON "bell_luggage_custody_tag" ("tenant_id");

ALTER TABLE "bell_luggage_custody_tag" DROP CONSTRAINT IF EXISTS "fk_bell_luggage_custody_tag_tenant_id", ADD CONSTRAINT "fk_bell_luggage_custody_tag_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "bell_luggage_custody_tag" DROP CONSTRAINT IF EXISTS "fk_bell_luggage_custody_tag_reservation_id", ADD CONSTRAINT "fk_bell_luggage_custody_tag_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE CASCADE;

ALTER TABLE "bell_luggage_custody_tag" DROP CONSTRAINT IF EXISTS "fk_bell_luggage_custody_tag_bellboy_user_id", ADD CONSTRAINT "fk_bell_luggage_custody_tag_bellboy_user_id" FOREIGN KEY ("bellboy_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_valet_vehicle_custody_tenant_id" ON "valet_vehicle_custody" ("tenant_id");

ALTER TABLE "valet_vehicle_custody" DROP CONSTRAINT IF EXISTS "fk_valet_vehicle_custody_tenant_id", ADD CONSTRAINT "fk_valet_vehicle_custody_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "valet_vehicle_custody" DROP CONSTRAINT IF EXISTS "fk_valet_vehicle_custody_reservation_id", ADD CONSTRAINT "fk_valet_vehicle_custody_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_transport_shuttle_manifest_tenant_id" ON "transport_shuttle_manifest" ("tenant_id");

ALTER TABLE "transport_shuttle_manifest" DROP CONSTRAINT IF EXISTS "fk_transport_shuttle_manifest_tenant_id", ADD CONSTRAINT "fk_transport_shuttle_manifest_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_transport_manifest_passenger_tenant_id" ON "transport_manifest_passenger" ("tenant_id");

ALTER TABLE "transport_manifest_passenger" DROP CONSTRAINT IF EXISTS "fk_transport_manifest_passenger_tenant_id", ADD CONSTRAINT "fk_transport_manifest_passenger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "transport_manifest_passenger" DROP CONSTRAINT IF EXISTS "fk_transport_manifest_passenger_profile_id", ADD CONSTRAINT "fk_transport_manifest_passenger_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "transport_manifest_passenger" DROP CONSTRAINT IF EXISTS "fk_transport_manifest_passenger_stay_id", ADD CONSTRAINT "fk_transport_manifest_passenger_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "transport_manifest_passenger" DROP CONSTRAINT IF EXISTS "fk_transport_manifest_passenger_manifest_id", ADD CONSTRAINT "fk_transport_manifest_passenger_manifest_id" FOREIGN KEY ("manifest_id") REFERENCES "transport_shuttle_manifest" ("manifest_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_e_document_invoice_tenant_id" ON "e_document_invoice" ("tenant_id");

ALTER TABLE "e_document_invoice" DROP CONSTRAINT IF EXISTS "fk_e_document_invoice_tenant_id", ADD CONSTRAINT "fk_e_document_invoice_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "e_document_invoice" DROP CONSTRAINT IF EXISTS "fk_e_document_invoice_seller_vkn_id", ADD CONSTRAINT "fk_e_document_invoice_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

ALTER TABLE "e_document_invoice" DROP CONSTRAINT IF EXISTS "fk_e_document_invoice_buyer_cari_id", ADD CONSTRAINT "fk_e_document_invoice_buyer_cari_id" FOREIGN KEY ("buyer_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE SET NULL;

ALTER TABLE "e_document_invoice" DROP CONSTRAINT IF EXISTS "fk_e_document_invoice_folio_window_id", ADD CONSTRAINT "fk_e_document_invoice_folio_window_id" FOREIGN KEY ("folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_city_ledger_ar_settlement_tenant_id" ON "city_ledger_ar_settlement" ("tenant_id");

ALTER TABLE "city_ledger_ar_settlement" DROP CONSTRAINT IF EXISTS "fk_city_ledger_ar_settlement_tenant_id", ADD CONSTRAINT "fk_city_ledger_ar_settlement_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "city_ledger_ar_settlement" DROP CONSTRAINT IF EXISTS "fk_city_ledger_ar_settlement_cari_id", ADD CONSTRAINT "fk_city_ledger_ar_settlement_cari_id" FOREIGN KEY ("cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

ALTER TABLE "city_ledger_ar_settlement" DROP CONSTRAINT IF EXISTS "fk_city_ledger_ar_settlement_invoice_id", ADD CONSTRAINT "fk_city_ledger_ar_settlement_invoice_id" FOREIGN KEY ("invoice_id") REFERENCES "e_document_invoice" ("invoice_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_agency_ota_statement_recon_tenant_id" ON "agency_ota_statement_recon" ("tenant_id");

ALTER TABLE "agency_ota_statement_recon" DROP CONSTRAINT IF EXISTS "fk_agency_ota_statement_recon_tenant_id", ADD CONSTRAINT "fk_agency_ota_statement_recon_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "agency_ota_statement_recon" DROP CONSTRAINT IF EXISTS "fk_agency_ota_statement_recon_cari_id", ADD CONSTRAINT "fk_agency_ota_statement_recon_cari_id" FOREIGN KEY ("cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_bank_pos_valor_settlement_tenant_id" ON "bank_pos_valor_settlement" ("tenant_id");

ALTER TABLE "bank_pos_valor_settlement" DROP CONSTRAINT IF EXISTS "fk_bank_pos_valor_settlement_tenant_id", ADD CONSTRAINT "fk_bank_pos_valor_settlement_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "bank_pos_valor_settlement" DROP CONSTRAINT IF EXISTS "fk_bank_pos_valor_settlement_seller_vkn_id", ADD CONSTRAINT "fk_bank_pos_valor_settlement_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "bank_pos_valor_settlement" DROP CONSTRAINT IF EXISTS "fk_bank_pos_valor_settlement_folio_entry_id", ADD CONSTRAINT "fk_bank_pos_valor_settlement_folio_entry_id" FOREIGN KEY ("folio_entry_id") REFERENCES "folio_ledger_entry" ("entry_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_retail_tenant_lease_contract_tenant_id" ON "retail_tenant_lease_contract" ("tenant_id");

ALTER TABLE "retail_tenant_lease_contract" DROP CONSTRAINT IF EXISTS "fk_retail_tenant_lease_contract_tenant_id", ADD CONSTRAINT "fk_retail_tenant_lease_contract_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "retail_tenant_lease_contract" DROP CONSTRAINT IF EXISTS "fk_retail_tenant_lease_contract_shop_unit_id", ADD CONSTRAINT "fk_retail_tenant_lease_contract_shop_unit_id" FOREIGN KEY ("shop_unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "retail_tenant_lease_contract" DROP CONSTRAINT IF EXISTS "fk_retail_tenant_lease_contract_tenant_cari_id", ADD CONSTRAINT "fk_retail_tenant_lease_contract_tenant_cari_id" FOREIGN KEY ("tenant_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_integration_transactional_outbox_tenant_id" ON "integration_transactional_outbox" ("tenant_id");

ALTER TABLE "integration_transactional_outbox" DROP CONSTRAINT IF EXISTS "fk_integration_transactional_outbox_tenant_id", ADD CONSTRAINT "fk_integration_transactional_outbox_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "integration_transactional_outbox" DROP CONSTRAINT IF EXISTS "fk_integration_transactional_outbox_seller_vkn_id", ADD CONSTRAINT "fk_integration_transactional_outbox_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_ts_period_calendar_master_tenant_id" ON "ts_period_calendar_master" ("tenant_id");

ALTER TABLE "ts_period_calendar_master" DROP CONSTRAINT IF EXISTS "fk_ts_period_calendar_master_tenant_id", ADD CONSTRAINT "fk_ts_period_calendar_master_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_period_calendar_master" DROP CONSTRAINT IF EXISTS "fk_ts_period_calendar_master_seller_vkn_id", ADD CONSTRAINT "fk_ts_period_calendar_master_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "ts_period_calendar_master" DROP CONSTRAINT IF EXISTS "fk_ts_period_calendar_master_block_id", ADD CONSTRAINT "fk_ts_period_calendar_master_block_id" FOREIGN KEY ("block_id") REFERENCES "campus_building_block" ("block_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_opc_lead_tour_tenant_id" ON "ts_opc_lead_tour" ("tenant_id");

ALTER TABLE "ts_opc_lead_tour" DROP CONSTRAINT IF EXISTS "fk_ts_opc_lead_tour_tenant_id", ADD CONSTRAINT "fk_ts_opc_lead_tour_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_opc_lead_tour" DROP CONSTRAINT IF EXISTS "fk_ts_opc_lead_tour_seller_vkn_id", ADD CONSTRAINT "fk_ts_opc_lead_tour_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "ts_opc_lead_tour" DROP CONSTRAINT IF EXISTS "fk_ts_opc_lead_tour_prospect_profile_id", ADD CONSTRAINT "fk_ts_opc_lead_tour_prospect_profile_id" FOREIGN KEY ("prospect_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "ts_opc_lead_tour" DROP CONSTRAINT IF EXISTS "fk_ts_opc_lead_tour_opc_agent_user_id", ADD CONSTRAINT "fk_ts_opc_lead_tour_opc_agent_user_id" FOREIGN KEY ("opc_agent_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_sales_rep_rotation_wheel_tenant_id" ON "ts_sales_rep_rotation_wheel" ("tenant_id");

ALTER TABLE "ts_sales_rep_rotation_wheel" DROP CONSTRAINT IF EXISTS "fk_ts_sales_rep_rotation_wheel_tenant_id", ADD CONSTRAINT "fk_ts_sales_rep_rotation_wheel_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_sales_rep_rotation_wheel" DROP CONSTRAINT IF EXISTS "fk_ts_sales_rep_rotation_wheel_sales_rep_user_id", ADD CONSTRAINT "fk_ts_sales_rep_rotation_wheel_sales_rep_user_id" FOREIGN KEY ("sales_rep_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_timeshare_deed_contract_tenant_id" ON "timeshare_deed_contract" ("tenant_id");

ALTER TABLE "timeshare_deed_contract" DROP CONSTRAINT IF EXISTS "fk_timeshare_deed_contract_tenant_id", ADD CONSTRAINT "fk_timeshare_deed_contract_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "timeshare_deed_contract" DROP CONSTRAINT IF EXISTS "fk_timeshare_deed_contract_seller_vkn_id", ADD CONSTRAINT "fk_timeshare_deed_contract_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "timeshare_deed_contract" DROP CONSTRAINT IF EXISTS "fk_timeshare_deed_contract_unit_id", ADD CONSTRAINT "fk_timeshare_deed_contract_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "timeshare_deed_contract" DROP CONSTRAINT IF EXISTS "fk_timeshare_deed_contract_buyer_profile_id", ADD CONSTRAINT "fk_timeshare_deed_contract_buyer_profile_id" FOREIGN KEY ("buyer_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_qa_and_commission_ledger_tenant_id" ON "ts_qa_and_commission_ledger" ("tenant_id");

ALTER TABLE "ts_qa_and_commission_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_qa_and_commission_ledger_tenant_id", ADD CONSTRAINT "fk_ts_qa_and_commission_ledger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_qa_and_commission_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_qa_and_commission_ledger_ts_contract_id", ADD CONSTRAINT "fk_ts_qa_and_commission_ledger_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

ALTER TABLE "ts_qa_and_commission_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_qa_and_commission_ledger_recipient_user_id", ADD CONSTRAINT "fk_ts_qa_and_commission_ledger_recipient_user_id" FOREIGN KEY ("recipient_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_promissory_senet_note_tenant_id" ON "promissory_senet_note" ("tenant_id");

ALTER TABLE "promissory_senet_note" DROP CONSTRAINT IF EXISTS "fk_promissory_senet_note_tenant_id", ADD CONSTRAINT "fk_promissory_senet_note_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "promissory_senet_note" DROP CONSTRAINT IF EXISTS "fk_promissory_senet_note_seller_vkn_id", ADD CONSTRAINT "fk_promissory_senet_note_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "promissory_senet_note" DROP CONSTRAINT IF EXISTS "fk_promissory_senet_note_ts_contract_id", ADD CONSTRAINT "fk_promissory_senet_note_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_annual_usage_election_tenant_id" ON "ts_annual_usage_election" ("tenant_id");

ALTER TABLE "ts_annual_usage_election" DROP CONSTRAINT IF EXISTS "fk_ts_annual_usage_election_tenant_id", ADD CONSTRAINT "fk_ts_annual_usage_election_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_annual_usage_election" DROP CONSTRAINT IF EXISTS "fk_ts_annual_usage_election_linked_reservation_id", ADD CONSTRAINT "fk_ts_annual_usage_election_linked_reservation_id" FOREIGN KEY ("linked_reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "ts_annual_usage_election" DROP CONSTRAINT IF EXISTS "fk_ts_annual_usage_election_ts_contract_id", ADD CONSTRAINT "fk_ts_annual_usage_election_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_election_stay_allocation_tenant_id" ON "ts_election_stay_allocation" ("tenant_id");

ALTER TABLE "ts_election_stay_allocation" DROP CONSTRAINT IF EXISTS "fk_ts_election_stay_allocation_tenant_id", ADD CONSTRAINT "fk_ts_election_stay_allocation_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_election_stay_allocation" DROP CONSTRAINT IF EXISTS "fk_ts_election_stay_allocation_unit_id", ADD CONSTRAINT "fk_ts_election_stay_allocation_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "ts_election_stay_allocation" DROP CONSTRAINT IF EXISTS "fk_ts_election_stay_allocation_reservation_id", ADD CONSTRAINT "fk_ts_election_stay_allocation_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE CASCADE;

ALTER TABLE "ts_election_stay_allocation" DROP CONSTRAINT IF EXISTS "fk_ts_election_stay_allocation_election_id", ADD CONSTRAINT "fk_ts_election_stay_allocation_election_id" FOREIGN KEY ("election_id") REFERENCES "ts_annual_usage_election" ("election_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_club_points_ledger_tenant_id" ON "ts_club_points_ledger" ("tenant_id");

ALTER TABLE "ts_club_points_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_club_points_ledger_tenant_id", ADD CONSTRAINT "fk_ts_club_points_ledger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_club_points_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_club_points_ledger_owner_profile_id", ADD CONSTRAINT "fk_ts_club_points_ledger_owner_profile_id" FOREIGN KEY ("owner_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "ts_club_points_ledger" DROP CONSTRAINT IF EXISTS "fk_ts_club_points_ledger_ts_contract_id", ADD CONSTRAINT "fk_ts_club_points_ledger_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_hoa_annual_budget_project_tenant_id" ON "hoa_annual_budget_project" ("tenant_id");

ALTER TABLE "hoa_annual_budget_project" DROP CONSTRAINT IF EXISTS "fk_hoa_annual_budget_project_tenant_id", ADD CONSTRAINT "fk_hoa_annual_budget_project_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hoa_annual_budget_project" DROP CONSTRAINT IF EXISTS "fk_hoa_annual_budget_project_hoa_vkn_id", ADD CONSTRAINT "fk_hoa_annual_budget_project_hoa_vkn_id" FOREIGN KEY ("hoa_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hoa_aidat_installment_accrual_tenant_id" ON "hoa_aidat_installment_accrual" ("tenant_id");

ALTER TABLE "hoa_aidat_installment_accrual" DROP CONSTRAINT IF EXISTS "fk_hoa_aidat_installment_accrual_tenant_id", ADD CONSTRAINT "fk_hoa_aidat_installment_accrual_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hoa_aidat_installment_accrual" DROP CONSTRAINT IF EXISTS "fk_hoa_aidat_installment_accrual_seller_vkn_id", ADD CONSTRAINT "fk_hoa_aidat_installment_accrual_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "hoa_aidat_installment_accrual" DROP CONSTRAINT IF EXISTS "fk_hoa_aidat_installment_accrual_ts_contract_id", ADD CONSTRAINT "fk_hoa_aidat_installment_accrual_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

ALTER TABLE "hoa_aidat_installment_accrual" DROP CONSTRAINT IF EXISTS "fk_hoa_aidat_installment_accrual_budget_project_id", ADD CONSTRAINT "fk_hoa_aidat_installment_accrual_budget_project_id" FOREIGN KEY ("budget_project_id") REFERENCES "hoa_annual_budget_project" ("budget_project_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_rental_pool_consignment_payout_tenant_id" ON "rental_pool_consignment_payout" ("tenant_id");

ALTER TABLE "rental_pool_consignment_payout" DROP CONSTRAINT IF EXISTS "fk_rental_pool_consignment_payout_tenant_id", ADD CONSTRAINT "fk_rental_pool_consignment_payout_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "rental_pool_consignment_payout" DROP CONSTRAINT IF EXISTS "fk_rental_pool_consignment_payout_owner_profile_id", ADD CONSTRAINT "fk_rental_pool_consignment_payout_owner_profile_id" FOREIGN KEY ("owner_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "rental_pool_consignment_payout" DROP CONSTRAINT IF EXISTS "fk_rental_pool_consignment_payout_ts_contract_id", ADD CONSTRAINT "fk_rental_pool_consignment_payout_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ts_tapu_transfer_dossier_tenant_id" ON "ts_tapu_transfer_dossier" ("tenant_id");

ALTER TABLE "ts_tapu_transfer_dossier" DROP CONSTRAINT IF EXISTS "fk_ts_tapu_transfer_dossier_tenant_id", ADD CONSTRAINT "fk_ts_tapu_transfer_dossier_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ts_tapu_transfer_dossier" DROP CONSTRAINT IF EXISTS "fk_ts_tapu_transfer_dossier_buyer_profile_id", ADD CONSTRAINT "fk_ts_tapu_transfer_dossier_buyer_profile_id" FOREIGN KEY ("buyer_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "ts_tapu_transfer_dossier" DROP CONSTRAINT IF EXISTS "fk_ts_tapu_transfer_dossier_ts_contract_id", ADD CONSTRAINT "fk_ts_tapu_transfer_dossier_ts_contract_id" FOREIGN KEY ("ts_contract_id") REFERENCES "timeshare_deed_contract" ("ts_contract_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hoa_general_assembly_proxy_vote_tenant_id" ON "hoa_general_assembly_proxy_vote" ("tenant_id");

ALTER TABLE "hoa_general_assembly_proxy_vote" DROP CONSTRAINT IF EXISTS "fk_hoa_general_assembly_proxy_vote_tenant_id", ADD CONSTRAINT "fk_hoa_general_assembly_proxy_vote_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hoa_general_assembly_proxy_vote" DROP CONSTRAINT IF EXISTS "fk_hoa_general_assembly_proxy_vote_owner_profile_id", ADD CONSTRAINT "fk_hoa_general_assembly_proxy_vote_owner_profile_id" FOREIGN KEY ("owner_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hoa_assembly_resolution_vote_tenant_id" ON "hoa_assembly_resolution_vote" ("tenant_id");

ALTER TABLE "hoa_assembly_resolution_vote" DROP CONSTRAINT IF EXISTS "fk_hoa_assembly_resolution_vote_tenant_id", ADD CONSTRAINT "fk_hoa_assembly_resolution_vote_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hoa_assembly_resolution_vote" DROP CONSTRAINT IF EXISTS "fk_hoa_assembly_resolution_vote_assembly_vote_id", ADD CONSTRAINT "fk_hoa_assembly_resolution_vote_assembly_vote_id" FOREIGN KEY ("assembly_vote_id") REFERENCES "hoa_general_assembly_proxy_vote" ("assembly_vote_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_depot_location_tenant_id" ON "wms_depot_location" ("tenant_id");

ALTER TABLE "wms_depot_location" DROP CONSTRAINT IF EXISTS "fk_wms_depot_location_tenant_id", ADD CONSTRAINT "fk_wms_depot_location_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_depot_location" DROP CONSTRAINT IF EXISTS "fk_wms_depot_location_profit_center_id", ADD CONSTRAINT "fk_wms_depot_location_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_wms_sku_master_tenant_id" ON "wms_sku_master" ("tenant_id");

ALTER TABLE "wms_sku_master" DROP CONSTRAINT IF EXISTS "fk_wms_sku_master_tenant_id", ADD CONSTRAINT "fk_wms_sku_master_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_depot_physical_lot_tenant_id" ON "wms_depot_physical_lot" ("tenant_id");

ALTER TABLE "wms_depot_physical_lot" DROP CONSTRAINT IF EXISTS "fk_wms_depot_physical_lot_tenant_id", ADD CONSTRAINT "fk_wms_depot_physical_lot_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_depot_physical_lot" DROP CONSTRAINT IF EXISTS "fk_wms_depot_physical_lot_seller_vkn_id", ADD CONSTRAINT "fk_wms_depot_physical_lot_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "wms_depot_physical_lot" DROP CONSTRAINT IF EXISTS "fk_wms_depot_physical_lot_depot_id", ADD CONSTRAINT "fk_wms_depot_physical_lot_depot_id" FOREIGN KEY ("depot_id") REFERENCES "wms_depot_location" ("depot_id") ON DELETE CASCADE;

ALTER TABLE "wms_depot_physical_lot" DROP CONSTRAINT IF EXISTS "fk_wms_depot_physical_lot_sku_id", ADD CONSTRAINT "fk_wms_depot_physical_lot_sku_id" FOREIGN KEY ("sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_culinary_recipe_bom_header_tenant_id" ON "culinary_recipe_bom_header" ("tenant_id");

ALTER TABLE "culinary_recipe_bom_header" DROP CONSTRAINT IF EXISTS "fk_culinary_recipe_bom_header_tenant_id", ADD CONSTRAINT "fk_culinary_recipe_bom_header_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_culinary_recipe_bom_line_tenant_id" ON "culinary_recipe_bom_line" ("tenant_id");

ALTER TABLE "culinary_recipe_bom_line" DROP CONSTRAINT IF EXISTS "fk_culinary_recipe_bom_line_tenant_id", ADD CONSTRAINT "fk_culinary_recipe_bom_line_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "culinary_recipe_bom_line" DROP CONSTRAINT IF EXISTS "fk_culinary_recipe_bom_line_component_sku_id", ADD CONSTRAINT "fk_culinary_recipe_bom_line_component_sku_id" FOREIGN KEY ("component_sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE SET NULL;

ALTER TABLE "culinary_recipe_bom_line" DROP CONSTRAINT IF EXISTS "fk_culinary_recipe_bom_line_parent_recipe_id", ADD CONSTRAINT "fk_culinary_recipe_bom_line_parent_recipe_id" FOREIGN KEY ("parent_recipe_id") REFERENCES "culinary_recipe_bom_header" ("recipe_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_butchery_carcass_breakdown_tenant_id" ON "butchery_carcass_breakdown" ("tenant_id");

ALTER TABLE "butchery_carcass_breakdown" DROP CONSTRAINT IF EXISTS "fk_butchery_carcass_breakdown_tenant_id", ADD CONSTRAINT "fk_butchery_carcass_breakdown_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "butchery_carcass_breakdown" DROP CONSTRAINT IF EXISTS "fk_butchery_carcass_breakdown_source_carcass_lot_id", ADD CONSTRAINT "fk_butchery_carcass_breakdown_source_carcass_lot_id" FOREIGN KEY ("source_carcass_lot_id") REFERENCES "wms_depot_physical_lot" ("lot_id") ON DELETE CASCADE;

ALTER TABLE "butchery_carcass_breakdown" DROP CONSTRAINT IF EXISTS "fk_butchery_carcass_breakdown_executed_by_user_id", ADD CONSTRAINT "fk_butchery_carcass_breakdown_executed_by_user_id" FOREIGN KEY ("executed_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_haccp_witness_sample_72h_tenant_id" ON "haccp_witness_sample_72h" ("tenant_id");

ALTER TABLE "haccp_witness_sample_72h" DROP CONSTRAINT IF EXISTS "fk_haccp_witness_sample_72h_tenant_id", ADD CONSTRAINT "fk_haccp_witness_sample_72h_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "haccp_witness_sample_72h" DROP CONSTRAINT IF EXISTS "fk_haccp_witness_sample_72h_recipe_id", ADD CONSTRAINT "fk_haccp_witness_sample_72h_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "culinary_recipe_bom_header" ("recipe_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_pos_menu_plu_item_tenant_id" ON "pos_menu_plu_item" ("tenant_id");

ALTER TABLE "pos_menu_plu_item" DROP CONSTRAINT IF EXISTS "fk_pos_menu_plu_item_tenant_id", ADD CONSTRAINT "fk_pos_menu_plu_item_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pos_menu_plu_item" DROP CONSTRAINT IF EXISTS "fk_pos_menu_plu_item_profit_center_id", ADD CONSTRAINT "fk_pos_menu_plu_item_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "pos_menu_plu_item" DROP CONSTRAINT IF EXISTS "fk_pos_menu_plu_item_recipe_id", ADD CONSTRAINT "fk_pos_menu_plu_item_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "culinary_recipe_bom_header" ("recipe_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_pos_dining_table_tenant_id" ON "pos_dining_table" ("tenant_id");

ALTER TABLE "pos_dining_table" DROP CONSTRAINT IF EXISTS "fk_pos_dining_table_tenant_id", ADD CONSTRAINT "fk_pos_dining_table_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pos_dining_table" DROP CONSTRAINT IF EXISTS "fk_pos_dining_table_profit_center_id", ADD CONSTRAINT "fk_pos_dining_table_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_restaurant_table_reservation_tenant_id" ON "restaurant_table_reservation" ("tenant_id");

ALTER TABLE "restaurant_table_reservation" DROP CONSTRAINT IF EXISTS "fk_restaurant_table_reservation_tenant_id", ADD CONSTRAINT "fk_restaurant_table_reservation_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "restaurant_table_reservation" DROP CONSTRAINT IF EXISTS "fk_restaurant_table_reservation_profit_center_id", ADD CONSTRAINT "fk_restaurant_table_reservation_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "restaurant_table_reservation" DROP CONSTRAINT IF EXISTS "fk_restaurant_table_reservation_guest_profile_id", ADD CONSTRAINT "fk_restaurant_table_reservation_guest_profile_id" FOREIGN KEY ("guest_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "restaurant_table_reservation" DROP CONSTRAINT IF EXISTS "fk_restaurant_table_reservation_reservation_id", ADD CONSTRAINT "fk_restaurant_table_reservation_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "restaurant_table_reservation" DROP CONSTRAINT IF EXISTS "fk_restaurant_table_reservation_table_id", ADD CONSTRAINT "fk_restaurant_table_reservation_table_id" FOREIGN KEY ("table_id") REFERENCES "pos_dining_table" ("table_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_pos_check_header_tenant_id" ON "pos_check_header" ("tenant_id");

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_tenant_id", ADD CONSTRAINT "fk_pos_check_header_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_seller_vkn_id", ADD CONSTRAINT "fk_pos_check_header_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_profit_center_id", ADD CONSTRAINT "fk_pos_check_header_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_stay_id", ADD CONSTRAINT "fk_pos_check_header_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_folio_window_id", ADD CONSTRAINT "fk_pos_check_header_folio_window_id" FOREIGN KEY ("folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE SET NULL;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_table_id", ADD CONSTRAINT "fk_pos_check_header_table_id" FOREIGN KEY ("table_id") REFERENCES "pos_dining_table" ("table_id") ON DELETE SET NULL;

ALTER TABLE "pos_check_header" DROP CONSTRAINT IF EXISTS "fk_pos_check_header_waiter_user_id", ADD CONSTRAINT "fk_pos_check_header_waiter_user_id" FOREIGN KEY ("waiter_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_pos_check_line_tenant_id" ON "pos_check_line" ("tenant_id");

ALTER TABLE "pos_check_line" DROP CONSTRAINT IF EXISTS "fk_pos_check_line_tenant_id", ADD CONSTRAINT "fk_pos_check_line_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pos_check_line" DROP CONSTRAINT IF EXISTS "fk_pos_check_line_seller_vkn_id", ADD CONSTRAINT "fk_pos_check_line_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "pos_check_line" DROP CONSTRAINT IF EXISTS "fk_pos_check_line_pos_check_id", ADD CONSTRAINT "fk_pos_check_line_pos_check_id" FOREIGN KEY ("pos_check_id") REFERENCES "pos_check_header" ("pos_check_id") ON DELETE CASCADE;

ALTER TABLE "pos_check_line" DROP CONSTRAINT IF EXISTS "fk_pos_check_line_plu_id", ADD CONSTRAINT "fk_pos_check_line_plu_id" FOREIGN KEY ("plu_id") REFERENCES "pos_menu_plu_item" ("plu_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_pos_kds_ticket_state_tenant_id" ON "pos_kds_ticket_state" ("tenant_id");

ALTER TABLE "pos_kds_ticket_state" DROP CONSTRAINT IF EXISTS "fk_pos_kds_ticket_state_tenant_id", ADD CONSTRAINT "fk_pos_kds_ticket_state_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pos_kds_ticket_state" DROP CONSTRAINT IF EXISTS "fk_pos_kds_ticket_state_seller_vkn_id", ADD CONSTRAINT "fk_pos_kds_ticket_state_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "pos_kds_ticket_state" DROP CONSTRAINT IF EXISTS "fk_pos_kds_ticket_state_check_line_id", ADD CONSTRAINT "fk_pos_kds_ticket_state_check_line_id" FOREIGN KEY ("check_line_id") REFERENCES "pos_check_line" ("check_line_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_buffet_pan_replenishment_log_tenant_id" ON "buffet_pan_replenishment_log" ("tenant_id");

ALTER TABLE "buffet_pan_replenishment_log" DROP CONSTRAINT IF EXISTS "fk_buffet_pan_replenishment_log_tenant_id", ADD CONSTRAINT "fk_buffet_pan_replenishment_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "buffet_pan_replenishment_log" DROP CONSTRAINT IF EXISTS "fk_buffet_pan_replenishment_log_seller_vkn_id", ADD CONSTRAINT "fk_buffet_pan_replenishment_log_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "buffet_pan_replenishment_log" DROP CONSTRAINT IF EXISTS "fk_buffet_pan_replenishment_log_profit_center_id", ADD CONSTRAINT "fk_buffet_pan_replenishment_log_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "buffet_pan_replenishment_log" DROP CONSTRAINT IF EXISTS "fk_buffet_pan_replenishment_log_recipe_id", ADD CONSTRAINT "fk_buffet_pan_replenishment_log_recipe_id" FOREIGN KEY ("recipe_id") REFERENCES "culinary_recipe_bom_header" ("recipe_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_bar_shift_bottle_count_tenant_id" ON "bar_shift_bottle_count" ("tenant_id");

ALTER TABLE "bar_shift_bottle_count" DROP CONSTRAINT IF EXISTS "fk_bar_shift_bottle_count_tenant_id", ADD CONSTRAINT "fk_bar_shift_bottle_count_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "bar_shift_bottle_count" DROP CONSTRAINT IF EXISTS "fk_bar_shift_bottle_count_depot_id", ADD CONSTRAINT "fk_bar_shift_bottle_count_depot_id" FOREIGN KEY ("depot_id") REFERENCES "wms_depot_location" ("depot_id") ON DELETE CASCADE;

ALTER TABLE "bar_shift_bottle_count" DROP CONSTRAINT IF EXISTS "fk_bar_shift_bottle_count_sku_id", ADD CONSTRAINT "fk_bar_shift_bottle_count_sku_id" FOREIGN KEY ("sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_requisition_header_tenant_id" ON "wms_requisition_header" ("tenant_id");

ALTER TABLE "wms_requisition_header" DROP CONSTRAINT IF EXISTS "fk_wms_requisition_header_tenant_id", ADD CONSTRAINT "fk_wms_requisition_header_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_requisition_header" DROP CONSTRAINT IF EXISTS "fk_wms_requisition_header_target_depot_id", ADD CONSTRAINT "fk_wms_requisition_header_target_depot_id" FOREIGN KEY ("target_depot_id") REFERENCES "wms_depot_location" ("depot_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_rfq_bid_comparison_tenant_id" ON "wms_rfq_bid_comparison" ("tenant_id");

ALTER TABLE "wms_rfq_bid_comparison" DROP CONSTRAINT IF EXISTS "fk_wms_rfq_bid_comparison_tenant_id", ADD CONSTRAINT "fk_wms_rfq_bid_comparison_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_rfq_bid_comparison" DROP CONSTRAINT IF EXISTS "fk_wms_rfq_bid_comparison_selected_vendor_cari_id", ADD CONSTRAINT "fk_wms_rfq_bid_comparison_selected_vendor_cari_id" FOREIGN KEY ("selected_vendor_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

ALTER TABLE "wms_rfq_bid_comparison" DROP CONSTRAINT IF EXISTS "fk_wms_rfq_bid_comparison_sku_id", ADD CONSTRAINT "fk_wms_rfq_bid_comparison_sku_id" FOREIGN KEY ("sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_purchase_order_tenant_id" ON "wms_purchase_order" ("tenant_id");

ALTER TABLE "wms_purchase_order" DROP CONSTRAINT IF EXISTS "fk_wms_purchase_order_tenant_id", ADD CONSTRAINT "fk_wms_purchase_order_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_purchase_order" DROP CONSTRAINT IF EXISTS "fk_wms_purchase_order_vendor_cari_id", ADD CONSTRAINT "fk_wms_purchase_order_vendor_cari_id" FOREIGN KEY ("vendor_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_blind_receiving_slip_tenant_id" ON "wms_blind_receiving_slip" ("tenant_id");

ALTER TABLE "wms_blind_receiving_slip" DROP CONSTRAINT IF EXISTS "fk_wms_blind_receiving_slip_tenant_id", ADD CONSTRAINT "fk_wms_blind_receiving_slip_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_blind_receiving_slip" DROP CONSTRAINT IF EXISTS "fk_wms_blind_receiving_slip_po_id", ADD CONSTRAINT "fk_wms_blind_receiving_slip_po_id" FOREIGN KEY ("po_id") REFERENCES "wms_purchase_order" ("po_id") ON DELETE CASCADE;

ALTER TABLE "wms_blind_receiving_slip" DROP CONSTRAINT IF EXISTS "fk_wms_blind_receiving_slip_received_by_user_id", ADD CONSTRAINT "fk_wms_blind_receiving_slip_received_by_user_id" FOREIGN KEY ("received_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_three_way_match_voucher_tenant_id" ON "wms_three_way_match_voucher" ("tenant_id");

ALTER TABLE "wms_three_way_match_voucher" DROP CONSTRAINT IF EXISTS "fk_wms_three_way_match_voucher_tenant_id", ADD CONSTRAINT "fk_wms_three_way_match_voucher_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_three_way_match_voucher" DROP CONSTRAINT IF EXISTS "fk_wms_three_way_match_voucher_seller_vkn_id", ADD CONSTRAINT "fk_wms_three_way_match_voucher_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "wms_three_way_match_voucher" DROP CONSTRAINT IF EXISTS "fk_wms_three_way_match_voucher_po_id", ADD CONSTRAINT "fk_wms_three_way_match_voucher_po_id" FOREIGN KEY ("po_id") REFERENCES "wms_purchase_order" ("po_id") ON DELETE CASCADE;

ALTER TABLE "wms_three_way_match_voucher" DROP CONSTRAINT IF EXISTS "fk_wms_three_way_match_voucher_receiving_id", ADD CONSTRAINT "fk_wms_three_way_match_voucher_receiving_id" FOREIGN KEY ("receiving_id") REFERENCES "wms_blind_receiving_slip" ("receiving_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_wms_stock_movement_ledger_tenant_id" ON "wms_stock_movement_ledger" ("tenant_id");

ALTER TABLE "wms_stock_movement_ledger" DROP CONSTRAINT IF EXISTS "fk_wms_stock_movement_ledger_tenant_id", ADD CONSTRAINT "fk_wms_stock_movement_ledger_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "wms_stock_movement_ledger" DROP CONSTRAINT IF EXISTS "fk_wms_stock_movement_ledger_seller_vkn_id", ADD CONSTRAINT "fk_wms_stock_movement_ledger_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "wms_stock_movement_ledger" DROP CONSTRAINT IF EXISTS "fk_wms_stock_movement_ledger_sku_id", ADD CONSTRAINT "fk_wms_stock_movement_ledger_sku_id" FOREIGN KEY ("sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE CASCADE;

ALTER TABLE "wms_stock_movement_ledger" DROP CONSTRAINT IF EXISTS "fk_wms_stock_movement_ledger_lot_id", ADD CONSTRAINT "fk_wms_stock_movement_ledger_lot_id" FOREIGN KEY ("lot_id") REFERENCES "wms_depot_physical_lot" ("lot_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_stewarding_oe_breakage_log_tenant_id" ON "stewarding_oe_breakage_log" ("tenant_id");

ALTER TABLE "stewarding_oe_breakage_log" DROP CONSTRAINT IF EXISTS "fk_stewarding_oe_breakage_log_tenant_id", ADD CONSTRAINT "fk_stewarding_oe_breakage_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "stewarding_oe_breakage_log" DROP CONSTRAINT IF EXISTS "fk_stewarding_oe_breakage_log_profit_center_id", ADD CONSTRAINT "fk_stewarding_oe_breakage_log_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "stewarding_oe_breakage_log" DROP CONSTRAINT IF EXISTS "fk_stewarding_oe_breakage_log_beo_id", ADD CONSTRAINT "fk_stewarding_oe_breakage_log_beo_id" FOREIGN KEY ("beo_id") REFERENCES "banquet_event_order_beo" ("beo_id") ON DELETE SET NULL;

ALTER TABLE "stewarding_oe_breakage_log" DROP CONSTRAINT IF EXISTS "fk_stewarding_oe_breakage_log_sku_id", ADD CONSTRAINT "fk_stewarding_oe_breakage_log_sku_id" FOREIGN KEY ("sku_id") REFERENCES "wms_sku_master" ("sku_id") ON DELETE CASCADE;

ALTER TABLE "stewarding_oe_breakage_log" DROP CONSTRAINT IF EXISTS "fk_stewarding_oe_breakage_log_recorded_by_user_id", ADD CONSTRAINT "fk_stewarding_oe_breakage_log_recorded_by_user_id" FOREIGN KEY ("recorded_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_spa_cabin_resource_tenant_id" ON "spa_cabin_resource" ("tenant_id");

ALTER TABLE "spa_cabin_resource" DROP CONSTRAINT IF EXISTS "fk_spa_cabin_resource_tenant_id", ADD CONSTRAINT "fk_spa_cabin_resource_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_cabin_resource" DROP CONSTRAINT IF EXISTS "fk_spa_cabin_resource_seller_vkn_id", ADD CONSTRAINT "fk_spa_cabin_resource_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_spa_service_menu_item_tenant_id" ON "spa_service_menu_item" ("tenant_id");

ALTER TABLE "spa_service_menu_item" DROP CONSTRAINT IF EXISTS "fk_spa_service_menu_item_tenant_id", ADD CONSTRAINT "fk_spa_service_menu_item_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_service_menu_item" DROP CONSTRAINT IF EXISTS "fk_spa_service_menu_item_profit_center_id", ADD CONSTRAINT "fk_spa_service_menu_item_profit_center_id" FOREIGN KEY ("profit_center_id") REFERENCES "profit_center_facility" ("profit_center_id") ON DELETE CASCADE;

ALTER TABLE "spa_service_menu_item" DROP CONSTRAINT IF EXISTS "fk_spa_service_menu_item_back_bar_recipe_id", ADD CONSTRAINT "fk_spa_service_menu_item_back_bar_recipe_id" FOREIGN KEY ("back_bar_recipe_id") REFERENCES "culinary_recipe_bom_header" ("recipe_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_spa_local_membership_contract_tenant_id" ON "spa_local_membership_contract" ("tenant_id");

ALTER TABLE "spa_local_membership_contract" DROP CONSTRAINT IF EXISTS "fk_spa_local_membership_contract_tenant_id", ADD CONSTRAINT "fk_spa_local_membership_contract_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_local_membership_contract" DROP CONSTRAINT IF EXISTS "fk_spa_local_membership_contract_member_profile_id", ADD CONSTRAINT "fk_spa_local_membership_contract_member_profile_id" FOREIGN KEY ("member_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_spa_therapist_roster_tenant_id" ON "spa_therapist_roster" ("tenant_id");

ALTER TABLE "spa_therapist_roster" DROP CONSTRAINT IF EXISTS "fk_spa_therapist_roster_tenant_id", ADD CONSTRAINT "fk_spa_therapist_roster_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_spa_appointment_booking_tenant_id" ON "spa_appointment_booking" ("tenant_id");

ALTER TABLE "spa_appointment_booking" DROP CONSTRAINT IF EXISTS "fk_spa_appointment_booking_tenant_id", ADD CONSTRAINT "fk_spa_appointment_booking_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_appointment_booking" DROP CONSTRAINT IF EXISTS "fk_spa_appointment_booking_guest_profile_id", ADD CONSTRAINT "fk_spa_appointment_booking_guest_profile_id" FOREIGN KEY ("guest_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "spa_appointment_booking" DROP CONSTRAINT IF EXISTS "fk_spa_appointment_booking_cabin_id", ADD CONSTRAINT "fk_spa_appointment_booking_cabin_id" FOREIGN KEY ("cabin_id") REFERENCES "spa_cabin_resource" ("cabin_id") ON DELETE CASCADE;

ALTER TABLE "spa_appointment_booking" DROP CONSTRAINT IF EXISTS "fk_spa_appointment_booking_service_id", ADD CONSTRAINT "fk_spa_appointment_booking_service_id" FOREIGN KEY ("service_id") REFERENCES "spa_service_menu_item" ("service_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_spa_booking_therapist_lock_tenant_id" ON "spa_booking_therapist_lock" ("tenant_id");

ALTER TABLE "spa_booking_therapist_lock" DROP CONSTRAINT IF EXISTS "fk_spa_booking_therapist_lock_tenant_id", ADD CONSTRAINT "fk_spa_booking_therapist_lock_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_booking_therapist_lock" DROP CONSTRAINT IF EXISTS "fk_spa_booking_therapist_lock_spa_booking_id", ADD CONSTRAINT "fk_spa_booking_therapist_lock_spa_booking_id" FOREIGN KEY ("spa_booking_id") REFERENCES "spa_appointment_booking" ("spa_booking_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_spa_booking_equipment_lock_tenant_id" ON "spa_booking_equipment_lock" ("tenant_id");

ALTER TABLE "spa_booking_equipment_lock" DROP CONSTRAINT IF EXISTS "fk_spa_booking_equipment_lock_tenant_id", ADD CONSTRAINT "fk_spa_booking_equipment_lock_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_booking_equipment_lock" DROP CONSTRAINT IF EXISTS "fk_spa_booking_equipment_lock_spa_booking_id", ADD CONSTRAINT "fk_spa_booking_equipment_lock_spa_booking_id" FOREIGN KEY ("spa_booking_id") REFERENCES "spa_appointment_booking" ("spa_booking_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_geothermal_refill_slot_token_tenant_id" ON "geothermal_refill_slot_token" ("tenant_id");

ALTER TABLE "geothermal_refill_slot_token" DROP CONSTRAINT IF EXISTS "fk_geothermal_refill_slot_token_tenant_id", ADD CONSTRAINT "fk_geothermal_refill_slot_token_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "geothermal_refill_slot_token" DROP CONSTRAINT IF EXISTS "fk_geothermal_refill_slot_token_spa_booking_id", ADD CONSTRAINT "fk_geothermal_refill_slot_token_spa_booking_id" FOREIGN KEY ("spa_booking_id") REFERENCES "spa_appointment_booking" ("spa_booking_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_spa_locker_towel_custody_tenant_id" ON "spa_locker_towel_custody" ("tenant_id");

ALTER TABLE "spa_locker_towel_custody" DROP CONSTRAINT IF EXISTS "fk_spa_locker_towel_custody_tenant_id", ADD CONSTRAINT "fk_spa_locker_towel_custody_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "spa_locker_towel_custody" DROP CONSTRAINT IF EXISTS "fk_spa_locker_towel_custody_seller_vkn_id", ADD CONSTRAINT "fk_spa_locker_towel_custody_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "spa_locker_towel_custody" DROP CONSTRAINT IF EXISTS "fk_spa_locker_towel_custody_holder_profile_id", ADD CONSTRAINT "fk_spa_locker_towel_custody_holder_profile_id" FOREIGN KEY ("holder_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "spa_locker_towel_custody" DROP CONSTRAINT IF EXISTS "fk_spa_locker_towel_custody_stay_id", ADD CONSTRAINT "fk_spa_locker_towel_custody_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_pool_thermal_water_quality_log_tenant_id" ON "pool_thermal_water_quality_log" ("tenant_id");

ALTER TABLE "pool_thermal_water_quality_log" DROP CONSTRAINT IF EXISTS "fk_pool_thermal_water_quality_log_tenant_id", ADD CONSTRAINT "fk_pool_thermal_water_quality_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "pool_thermal_water_quality_log" DROP CONSTRAINT IF EXISTS "fk_pool_thermal_water_quality_log_seller_vkn_id", ADD CONSTRAINT "fk_pool_thermal_water_quality_log_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "pool_thermal_water_quality_log" DROP CONSTRAINT IF EXISTS "fk_pool_thermal_water_quality_log_tested_by_user_id", ADD CONSTRAINT "fk_pool_thermal_water_quality_log_tested_by_user_id" FOREIGN KEY ("tested_by_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_gender_zone_transition_log_tenant_id" ON "gender_zone_transition_log" ("tenant_id");

ALTER TABLE "gender_zone_transition_log" DROP CONSTRAINT IF EXISTS "fk_gender_zone_transition_log_tenant_id", ADD CONSTRAINT "fk_gender_zone_transition_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_ftr_clinical_cure_session_tenant_id" ON "ftr_clinical_cure_session" ("tenant_id");

ALTER TABLE "ftr_clinical_cure_session" DROP CONSTRAINT IF EXISTS "fk_ftr_clinical_cure_session_tenant_id", ADD CONSTRAINT "fk_ftr_clinical_cure_session_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "ftr_clinical_cure_session" DROP CONSTRAINT IF EXISTS "fk_ftr_clinical_cure_session_patient_profile_id", ADD CONSTRAINT "fk_ftr_clinical_cure_session_patient_profile_id" FOREIGN KEY ("patient_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "ftr_clinical_cure_session" DROP CONSTRAINT IF EXISTS "fk_ftr_clinical_cure_session_routed_folio_window_id", ADD CONSTRAINT "fk_ftr_clinical_cure_session_routed_folio_window_id" FOREIGN KEY ("routed_folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE CASCADE;

ALTER TABLE "ftr_clinical_cure_session" DROP CONSTRAINT IF EXISTS "fk_ftr_clinical_cure_session_physician_user_id", ADD CONSTRAINT "fk_ftr_clinical_cure_session_physician_user_id" FOREIGN KEY ("physician_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_health_tourism_exemption_dossier_tenant_id" ON "health_tourism_exemption_dossier" ("tenant_id");

ALTER TABLE "health_tourism_exemption_dossier" DROP CONSTRAINT IF EXISTS "fk_health_tourism_exemption_dossier_tenant_id", ADD CONSTRAINT "fk_health_tourism_exemption_dossier_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "health_tourism_exemption_dossier" DROP CONSTRAINT IF EXISTS "fk_health_tourism_exemption_dossier_seller_vkn_id", ADD CONSTRAINT "fk_health_tourism_exemption_dossier_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "health_tourism_exemption_dossier" DROP CONSTRAINT IF EXISTS "fk_health_tourism_exemption_dossier_patient_profile_id", ADD CONSTRAINT "fk_health_tourism_exemption_dossier_patient_profile_id" FOREIGN KEY ("patient_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "health_tourism_exemption_dossier" DROP CONSTRAINT IF EXISTS "fk_health_tourism_exemption_dossier_folio_window_id", ADD CONSTRAINT "fk_health_tourism_exemption_dossier_folio_window_id" FOREIGN KEY ("folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_medical_insurance_gop_guarantee_tenant_id" ON "medical_insurance_gop_guarantee" ("tenant_id");

ALTER TABLE "medical_insurance_gop_guarantee" DROP CONSTRAINT IF EXISTS "fk_medical_insurance_gop_guarantee_tenant_id", ADD CONSTRAINT "fk_medical_insurance_gop_guarantee_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "medical_insurance_gop_guarantee" DROP CONSTRAINT IF EXISTS "fk_medical_insurance_gop_guarantee_patient_profile_id", ADD CONSTRAINT "fk_medical_insurance_gop_guarantee_patient_profile_id" FOREIGN KEY ("patient_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "medical_insurance_gop_guarantee" DROP CONSTRAINT IF EXISTS "fk_medical_insurance_gop_guarantee_insurer_cari_id", ADD CONSTRAINT "fk_medical_insurance_gop_guarantee_insurer_cari_id" FOREIGN KEY ("insurer_cari_id") REFERENCES "b2b_cari_account" ("cari_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_kids_club_custody_session_tenant_id" ON "kids_club_custody_session" ("tenant_id");

ALTER TABLE "kids_club_custody_session" DROP CONSTRAINT IF EXISTS "fk_kids_club_custody_session_tenant_id", ADD CONSTRAINT "fk_kids_club_custody_session_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "kids_club_custody_session" DROP CONSTRAINT IF EXISTS "fk_kids_club_custody_session_child_profile_id", ADD CONSTRAINT "fk_kids_club_custody_session_child_profile_id" FOREIGN KEY ("child_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_activity_risk_waiver_log_tenant_id" ON "activity_risk_waiver_log" ("tenant_id");

ALTER TABLE "activity_risk_waiver_log" DROP CONSTRAINT IF EXISTS "fk_activity_risk_waiver_log_tenant_id", ADD CONSTRAINT "fk_activity_risk_waiver_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "activity_risk_waiver_log" DROP CONSTRAINT IF EXISTS "fk_activity_risk_waiver_log_participant_profile_id", ADD CONSTRAINT "fk_activity_risk_waiver_log_participant_profile_id" FOREIGN KEY ("participant_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_recreation_rental_and_cabana_booking_tenant_id" ON "recreation_rental_and_cabana_booking" ("tenant_id");

ALTER TABLE "recreation_rental_and_cabana_booking" DROP CONSTRAINT IF EXISTS "fk_recreation_rental_and_cabana_booking_tenant_id", ADD CONSTRAINT "fk_recreation_rental_and_cabana_booking_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "recreation_rental_and_cabana_booking" DROP CONSTRAINT IF EXISTS "fk_recreation_rental_and_cabana_booking_holder_profile_id", ADD CONSTRAINT "fk_recreation_rental_and_cabana_booking_holder_profile_id" FOREIGN KEY ("holder_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

ALTER TABLE "recreation_rental_and_cabana_booking" DROP CONSTRAINT IF EXISTS "fk_recreation_rental_and_cabana_booking_stay_id", ADD CONSTRAINT "fk_recreation_rental_and_cabana_booking_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

ALTER TABLE "recreation_rental_and_cabana_booking" DROP CONSTRAINT IF EXISTS "fk_recreation_rental_and_cabana_booking_waiver_id", ADD CONSTRAINT "fk_recreation_rental_and_cabana_booking_waiver_id" FOREIGN KEY ("waiver_id") REFERENCES "activity_risk_waiver_log" ("waiver_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_hk_room_cleaning_task_tenant_id" ON "hk_room_cleaning_task" ("tenant_id");

ALTER TABLE "hk_room_cleaning_task" DROP CONSTRAINT IF EXISTS "fk_hk_room_cleaning_task_tenant_id", ADD CONSTRAINT "fk_hk_room_cleaning_task_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hk_room_cleaning_task" DROP CONSTRAINT IF EXISTS "fk_hk_room_cleaning_task_seller_vkn_id", ADD CONSTRAINT "fk_hk_room_cleaning_task_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "hk_room_cleaning_task" DROP CONSTRAINT IF EXISTS "fk_hk_room_cleaning_task_unit_id", ADD CONSTRAINT "fk_hk_room_cleaning_task_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "hk_room_cleaning_task" DROP CONSTRAINT IF EXISTS "fk_hk_room_cleaning_task_assigned_attendant_id", ADD CONSTRAINT "fk_hk_room_cleaning_task_assigned_attendant_id" FOREIGN KEY ("assigned_attendant_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_hk_demirbas_and_loan_custody_tenant_id" ON "hk_demirbas_and_loan_custody" ("tenant_id");

ALTER TABLE "hk_demirbas_and_loan_custody" DROP CONSTRAINT IF EXISTS "fk_hk_demirbas_and_loan_custody_tenant_id", ADD CONSTRAINT "fk_hk_demirbas_and_loan_custody_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hk_demirbas_and_loan_custody" DROP CONSTRAINT IF EXISTS "fk_hk_demirbas_and_loan_custody_seller_vkn_id", ADD CONSTRAINT "fk_hk_demirbas_and_loan_custody_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "hk_demirbas_and_loan_custody" DROP CONSTRAINT IF EXISTS "fk_hk_demirbas_and_loan_custody_unit_id", ADD CONSTRAINT "fk_hk_demirbas_and_loan_custody_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "hk_demirbas_and_loan_custody" DROP CONSTRAINT IF EXISTS "fk_hk_demirbas_and_loan_custody_reservation_id", ADD CONSTRAINT "fk_hk_demirbas_and_loan_custody_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_laundry_batch_and_valet_order_tenant_id" ON "laundry_batch_and_valet_order" ("tenant_id");

ALTER TABLE "laundry_batch_and_valet_order" DROP CONSTRAINT IF EXISTS "fk_laundry_batch_and_valet_order_tenant_id", ADD CONSTRAINT "fk_laundry_batch_and_valet_order_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "laundry_batch_and_valet_order" DROP CONSTRAINT IF EXISTS "fk_laundry_batch_and_valet_order_guest_stay_id", ADD CONSTRAINT "fk_laundry_batch_and_valet_order_guest_stay_id" FOREIGN KEY ("guest_stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_cmms_engineering_work_order_tenant_id" ON "cmms_engineering_work_order" ("tenant_id");

ALTER TABLE "cmms_engineering_work_order" DROP CONSTRAINT IF EXISTS "fk_cmms_engineering_work_order_tenant_id", ADD CONSTRAINT "fk_cmms_engineering_work_order_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "cmms_engineering_work_order" DROP CONSTRAINT IF EXISTS "fk_cmms_engineering_work_order_seller_vkn_id", ADD CONSTRAINT "fk_cmms_engineering_work_order_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

ALTER TABLE "cmms_engineering_work_order" DROP CONSTRAINT IF EXISTS "fk_cmms_engineering_work_order_unit_id", ADD CONSTRAINT "fk_cmms_engineering_work_order_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE SET NULL;

ALTER TABLE "cmms_engineering_work_order" DROP CONSTRAINT IF EXISTS "fk_cmms_engineering_work_order_assigned_tech_user_id", ADD CONSTRAINT "fk_cmms_engineering_work_order_assigned_tech_user_id" FOREIGN KEY ("assigned_tech_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_engineering_legionella_and_energy_log_tenant_id" ON "engineering_legionella_and_energy_log" ("tenant_id");

ALTER TABLE "engineering_legionella_and_energy_log" DROP CONSTRAINT IF EXISTS "fk_engineering_legionella_and_energy_log_tenant_id", ADD CONSTRAINT "fk_engineering_legionella_and_energy_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "engineering_legionella_and_energy_log" DROP CONSTRAINT IF EXISTS "fk_engineering_legionella_and_energy_log_seller_vkn_id", ADD CONSTRAINT "fk_engineering_legionella_and_energy_log_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_utility_sub_meter_reading_tenant_id" ON "utility_sub_meter_reading" ("tenant_id");

ALTER TABLE "utility_sub_meter_reading" DROP CONSTRAINT IF EXISTS "fk_utility_sub_meter_reading_tenant_id", ADD CONSTRAINT "fk_utility_sub_meter_reading_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "utility_sub_meter_reading" DROP CONSTRAINT IF EXISTS "fk_utility_sub_meter_reading_unit_id", ADD CONSTRAINT "fk_utility_sub_meter_reading_unit_id" FOREIGN KEY ("unit_id") REFERENCES "physical_unit" ("unit_id") ON DELETE CASCADE;

ALTER TABLE "utility_sub_meter_reading" DROP CONSTRAINT IF EXISTS "fk_utility_sub_meter_reading_reservation_id", ADD CONSTRAINT "fk_utility_sub_meter_reading_reservation_id" FOREIGN KEY ("reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "utility_sub_meter_reading" DROP CONSTRAINT IF EXISTS "fk_utility_sub_meter_reading_routed_folio_window_id", ADD CONSTRAINT "fk_utility_sub_meter_reading_routed_folio_window_id" FOREIGN KEY ("routed_folio_window_id") REFERENCES "folio_window" ("folio_window_id") ON DELETE SET NULL;

ALTER TABLE "utility_sub_meter_reading" DROP CONSTRAINT IF EXISTS "fk_utility_sub_meter_reading_lease_id", ADD CONSTRAINT "fk_utility_sub_meter_reading_lease_id" FOREIGN KEY ("lease_id") REFERENCES "retail_tenant_lease_contract" ("lease_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_security_incident_and_patrol_log_tenant_id" ON "security_incident_and_patrol_log" ("tenant_id");

ALTER TABLE "security_incident_and_patrol_log" DROP CONSTRAINT IF EXISTS "fk_security_incident_and_patrol_log_tenant_id", ADD CONSTRAINT "fk_security_incident_and_patrol_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "security_incident_and_patrol_log" DROP CONSTRAINT IF EXISTS "fk_security_incident_and_patrol_log_involved_profile_id", ADD CONSTRAINT "fk_security_incident_and_patrol_log_involved_profile_id" FOREIGN KEY ("involved_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_safe_deposit_box_custody_tenant_id" ON "safe_deposit_box_custody" ("tenant_id");

ALTER TABLE "safe_deposit_box_custody" DROP CONSTRAINT IF EXISTS "fk_safe_deposit_box_custody_tenant_id", ADD CONSTRAINT "fk_safe_deposit_box_custody_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "safe_deposit_box_custody" DROP CONSTRAINT IF EXISTS "fk_safe_deposit_box_custody_stay_id", ADD CONSTRAINT "fk_safe_deposit_box_custody_stay_id" FOREIGN KEY ("stay_id") REFERENCES "reservation_stay_occupant" ("stay_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_main_gate_access_log_tenant_id" ON "main_gate_access_log" ("tenant_id");

ALTER TABLE "main_gate_access_log" DROP CONSTRAINT IF EXISTS "fk_main_gate_access_log_tenant_id", ADD CONSTRAINT "fk_main_gate_access_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "main_gate_access_log" DROP CONSTRAINT IF EXISTS "fk_main_gate_access_log_matched_reservation_id", ADD CONSTRAINT "fk_main_gate_access_log_matched_reservation_id" FOREIGN KEY ("matched_reservation_id") REFERENCES "reservation_master" ("reservation_id") ON DELETE SET NULL;

ALTER TABLE "main_gate_access_log" DROP CONSTRAINT IF EXISTS "fk_main_gate_access_log_matched_po_id", ADD CONSTRAINT "fk_main_gate_access_log_matched_po_id" FOREIGN KEY ("matched_po_id") REFERENCES "wms_purchase_order" ("po_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_master_key_custody_audit_tenant_id" ON "master_key_custody_audit" ("tenant_id");

ALTER TABLE "master_key_custody_audit" DROP CONSTRAINT IF EXISTS "fk_master_key_custody_audit_tenant_id", ADD CONSTRAINT "fk_master_key_custody_audit_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "master_key_custody_audit" DROP CONSTRAINT IF EXISTS "fk_master_key_custody_audit_staff_user_id", ADD CONSTRAINT "fk_master_key_custody_audit_staff_user_id" FOREIGN KEY ("staff_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_infirmary_and_muster_log_tenant_id" ON "infirmary_and_muster_log" ("tenant_id");

ALTER TABLE "infirmary_and_muster_log" DROP CONSTRAINT IF EXISTS "fk_infirmary_and_muster_log_tenant_id", ADD CONSTRAINT "fk_infirmary_and_muster_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "infirmary_and_muster_log" DROP CONSTRAINT IF EXISTS "fk_infirmary_and_muster_log_profile_id", ADD CONSTRAINT "fk_infirmary_and_muster_log_profile_id" FOREIGN KEY ("profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE SET NULL;

ALTER TABLE "infirmary_and_muster_log" DROP CONSTRAINT IF EXISTS "fk_infirmary_and_muster_log_staff_user_id", ADD CONSTRAINT "fk_infirmary_and_muster_log_staff_user_id" FOREIGN KEY ("staff_user_id") REFERENCES "iam_staff_user" ("user_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_gift_card_stored_value_voucher_tenant_id" ON "gift_card_stored_value_voucher" ("tenant_id");

ALTER TABLE "gift_card_stored_value_voucher" DROP CONSTRAINT IF EXISTS "fk_gift_card_stored_value_voucher_tenant_id", ADD CONSTRAINT "fk_gift_card_stored_value_voucher_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "gift_card_stored_value_voucher" DROP CONSTRAINT IF EXISTS "fk_gift_card_stored_value_voucher_seller_vkn_id", ADD CONSTRAINT "fk_gift_card_stored_value_voucher_seller_vkn_id" FOREIGN KEY ("seller_vkn_id") REFERENCES "legal_entity_vkn" ("vkn_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_outbound_iys_message_dispatch_log_tenant_id" ON "outbound_iys_message_dispatch_log" ("tenant_id");

ALTER TABLE "outbound_iys_message_dispatch_log" DROP CONSTRAINT IF EXISTS "fk_outbound_iys_message_dispatch_log_tenant_id", ADD CONSTRAINT "fk_outbound_iys_message_dispatch_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "outbound_iys_message_dispatch_log" DROP CONSTRAINT IF EXISTS "fk_outbound_iys_message_dispatch_log_recipient_profile_id", ADD CONSTRAINT "fk_outbound_iys_message_dispatch_log_recipient_profile_id" FOREIGN KEY ("recipient_profile_id") REFERENCES "golden_profile" ("profile_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hr_employee_operational_card_tenant_id" ON "hr_employee_operational_card" ("tenant_id");

ALTER TABLE "hr_employee_operational_card" DROP CONSTRAINT IF EXISTS "fk_hr_employee_operational_card_tenant_id", ADD CONSTRAINT "fk_hr_employee_operational_card_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hr_shift_roster_assignment_tenant_id" ON "hr_shift_roster_assignment" ("tenant_id");

ALTER TABLE "hr_shift_roster_assignment" DROP CONSTRAINT IF EXISTS "fk_hr_shift_roster_assignment_tenant_id", ADD CONSTRAINT "fk_hr_shift_roster_assignment_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_shift_roster_assignment" DROP CONSTRAINT IF EXISTS "fk_hr_shift_roster_assignment_employee_id", ADD CONSTRAINT "fk_hr_shift_roster_assignment_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hr_pdks_attendance_punch_tenant_id" ON "hr_pdks_attendance_punch" ("tenant_id");

ALTER TABLE "hr_pdks_attendance_punch" DROP CONSTRAINT IF EXISTS "fk_hr_pdks_attendance_punch_tenant_id", ADD CONSTRAINT "fk_hr_pdks_attendance_punch_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_pdks_attendance_punch" DROP CONSTRAINT IF EXISTS "fk_hr_pdks_attendance_punch_employee_id", ADD CONSTRAINT "fk_hr_pdks_attendance_punch_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE CASCADE;

ALTER TABLE "hr_pdks_attendance_punch" DROP CONSTRAINT IF EXISTS "fk_hr_pdks_attendance_punch_shift_id", ADD CONSTRAINT "fk_hr_pdks_attendance_punch_shift_id" FOREIGN KEY ("shift_id") REFERENCES "hr_shift_roster_assignment" ("shift_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_hr_leave_accrual_and_request_tenant_id" ON "hr_leave_accrual_and_request" ("tenant_id");

ALTER TABLE "hr_leave_accrual_and_request" DROP CONSTRAINT IF EXISTS "fk_hr_leave_accrual_and_request_tenant_id", ADD CONSTRAINT "fk_hr_leave_accrual_and_request_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_leave_accrual_and_request" DROP CONSTRAINT IF EXISTS "fk_hr_leave_accrual_and_request_employee_id", ADD CONSTRAINT "fk_hr_leave_accrual_and_request_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hr_lojman_bed_assignment_tenant_id" ON "hr_lojman_bed_assignment" ("tenant_id");

ALTER TABLE "hr_lojman_bed_assignment" DROP CONSTRAINT IF EXISTS "fk_hr_lojman_bed_assignment_tenant_id", ADD CONSTRAINT "fk_hr_lojman_bed_assignment_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_lojman_bed_assignment" DROP CONSTRAINT IF EXISTS "fk_hr_lojman_bed_assignment_occupant_employee_id", ADD CONSTRAINT "fk_hr_lojman_bed_assignment_occupant_employee_id" FOREIGN KEY ("occupant_employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_hr_isg_safety_certificate_tenant_id" ON "hr_isg_safety_certificate" ("tenant_id");

ALTER TABLE "hr_isg_safety_certificate" DROP CONSTRAINT IF EXISTS "fk_hr_isg_safety_certificate_tenant_id", ADD CONSTRAINT "fk_hr_isg_safety_certificate_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_isg_safety_certificate" DROP CONSTRAINT IF EXISTS "fk_hr_isg_safety_certificate_employee_id", ADD CONSTRAINT "fk_hr_isg_safety_certificate_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_hr_variable_earning_export_line_tenant_id" ON "hr_variable_earning_export_line" ("tenant_id");

ALTER TABLE "hr_variable_earning_export_line" DROP CONSTRAINT IF EXISTS "fk_hr_variable_earning_export_line_tenant_id", ADD CONSTRAINT "fk_hr_variable_earning_export_line_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "resort_tenant_campus" ("tenant_id") ON DELETE CASCADE;

ALTER TABLE "hr_variable_earning_export_line" DROP CONSTRAINT IF EXISTS "fk_hr_variable_earning_export_line_employee_id", ADD CONSTRAINT "fk_hr_variable_earning_export_line_employee_id" FOREIGN KEY ("employee_id") REFERENCES "hr_employee_operational_card" ("employee_id") ON DELETE CASCADE;