-- ============================================================================
-- Panoptesh Child Age Pricing Brackets & Spa Bath Slot Schedule (006_child_brackets_and_spa_slots.sql)
-- Closes the last 2 missing DB tables identified in the hardcode audit:
--   1. public.rms_child_age_bracket (per-tenant / per-rate-plan child age month bands & discounts)
--   2. public.spa_bath_slot_schedule (bookable private thermal bath / spa time-slot windows & prices)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rms_child_age_bracket (
  bracket_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  rate_plan_id UUID REFERENCES public.rms_rate_plan(rate_plan_id) ON DELETE CASCADE,
  bracket_code VARCHAR(24) NOT NULL,
  min_months SMALLINT NOT NULL DEFAULT 0,
  max_months SMALLINT NOT NULL DEFAULT 23,
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  first_child_free BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, bracket_code)
);
CREATE INDEX IF NOT EXISTS idx_rms_child_age_bracket_tenant ON public.rms_child_age_bracket(tenant_id, min_months);

CREATE TABLE IF NOT EXISTS public.spa_bath_slot_schedule (
  slot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  slot_code VARCHAR(32) NOT NULL,
  bath_name TEXT NOT NULL,
  time_window_label VARCHAR(48) NOT NULL,
  duration_minutes SMALLINT NOT NULL DEFAULT 90,
  price_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  thermal_temp_c NUMERIC(4,1) NOT NULL DEFAULT 40.0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, slot_code)
);
CREATE INDEX IF NOT EXISTS idx_spa_bath_slot_schedule_tenant ON public.spa_bath_slot_schedule(tenant_id);

-- Enable & Force Tenant RLS on both new tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['rms_child_age_bracket', 'spa_bath_slot_schedule']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS rls_%s_tenant ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY rls_%s_tenant ON public.%I USING (tenant_id = (NULLIF(current_setting(''app.current_tenant_id'', true), ''''))::uuid) WITH CHECK (tenant_id = (NULLIF(current_setting(''app.current_tenant_id'', true), ''''))::uuid);',
      tbl,
      tbl
    );
  END LOOP;
END $$;
