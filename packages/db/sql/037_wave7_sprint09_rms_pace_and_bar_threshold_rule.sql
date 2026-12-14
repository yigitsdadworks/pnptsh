-- =============================================================================
-- Migration 037: Wave-7 Sprint 09 — RMS Pace Forecast Columns & BAR Threshold Rules
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Extend public.rms_pace_forecast_snapshot with capacity, unpriced nights,
--    forecast metadata and capture provenance
-- ---------------------------------------------------------------------------
ALTER TABLE public.rms_pace_forecast_snapshot
  ADD COLUMN IF NOT EXISTS otb_unpriced_room_nights INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS capacity_rooms INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS forecast_sample_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS forecast_method VARCHAR(40) NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS capture_source VARCHAR(16) NOT NULL DEFAULT 'LIVE',
  ADD COLUMN IF NOT EXISTS captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'chk_rms_pace_forecast_method'
       AND conrelid = 'public.rms_pace_forecast_snapshot'::regclass
  ) THEN
    ALTER TABLE public.rms_pace_forecast_snapshot
      ADD CONSTRAINT chk_rms_pace_forecast_method
      CHECK (forecast_method IN ('NONE', 'OTB_ONLY_INSUFFICIENT_HISTORY', 'SEGMENT_OTB_ONLY', 'ADDITIVE_PICKUP_MEDIAN_DOW8W'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'chk_rms_pace_capture_source'
       AND conrelid = 'public.rms_pace_forecast_snapshot'::regclass
  ) THEN
    ALTER TABLE public.rms_pace_forecast_snapshot
      ADD CONSTRAINT chk_rms_pace_capture_source
      CHECK (capture_source IN ('LIVE', 'RECONSTRUCTED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_rms_pace_target_segment
  ON public.rms_pace_forecast_snapshot (tenant_id, target_stay_date, segment_code, snapshot_date);

-- ---------------------------------------------------------------------------
-- 2. BAR Threshold Rule table (per tenant, category, rate plan)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rms_bar_threshold_rule (
  rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.unit_category(category_id) ON DELETE CASCADE,
  rate_plan_id UUID NOT NULL REFERENCES public.rms_rate_plan(rate_plan_id) ON DELETE CASCADE,
  occupancy_from_pct NUMERIC(5,2) NOT NULL,
  occupancy_to_pct NUMERIC(5,2) NOT NULL,
  single_rate NUMERIC(18,2) NOT NULL,
  double_rate NUMERIC(18,2) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deactivated_at TIMESTAMPTZ,
  CONSTRAINT chk_rms_bar_rule_occ_range
    CHECK (occupancy_from_pct >= 0 AND occupancy_to_pct <= 100 AND occupancy_from_pct < occupancy_to_pct),
  CONSTRAINT chk_rms_bar_rule_positive_rates
    CHECK (single_rate > 0 AND double_rate > 0)
);

CREATE INDEX IF NOT EXISTS idx_rms_bar_threshold_rule_active
  ON public.rms_bar_threshold_rule (tenant_id, category_id, rate_plan_id)
  WHERE is_active;

-- ---------------------------------------------------------------------------
-- 3. Row-Level Security (Forced) on public.rms_bar_threshold_rule
-- ---------------------------------------------------------------------------
ALTER TABLE public.rms_bar_threshold_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rms_bar_threshold_rule FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_rms_bar_threshold_rule_tenant ON public.rms_bar_threshold_rule;
CREATE POLICY rls_rms_bar_threshold_rule_tenant
  ON public.rms_bar_threshold_rule
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- 4. Statement-Level Tenant Revision Triggers (Sprint 06 pattern; no hot-row trigger)
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.rms_bar_threshold_rule;
CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.rms_bar_threshold_rule
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.rms_bar_threshold_rule;
CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.rms_bar_threshold_rule
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.rms_bar_threshold_rule;
CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.rms_bar_threshold_rule
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

-- ---------------------------------------------------------------------------
-- 5. App User Role Grants (NO DELETE grant — rules are deactivated, not deleted)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE ON TABLE public.rms_bar_threshold_rule TO app_user;
  END IF;
END $$;
