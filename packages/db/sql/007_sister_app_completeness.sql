-- =============================================================================
-- 007_sister_app_completeness.sql
-- Completes real PostgreSQL backing for Staff Mobile PWA (:4102) and
-- Guest & Co-Owner SuperApp (:4103):
--   1. public.hoa_assembly_agenda_item (published HOA General Assembly agenda
--      items before/during voting, with forced Tenant RLS)
--   2. public.pos_menu_plu_item.is_minibar_sku (flags SKUs served in room minibars)
--   3. public.pool_thermal_water_quality_log.combined_chlorine_ppm & orp_mv
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.hoa_assembly_agenda_item (
  agenda_item_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  agenda_code         VARCHAR(48) NOT NULL,
  fiscal_year         SMALLINT NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::SMALLINT,
  resolution_title    TEXT NOT NULL,
  quorum_requirement  VARCHAR(64) NOT NULL DEFAULT 'KMK Art. 31 Double Majority',
  resolution_status   VARCHAR(32) NOT NULL DEFAULT 'OPEN_FOR_VOTE',
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, agenda_code)
);

CREATE INDEX IF NOT EXISTS idx_hoa_assembly_agenda_item_tenant_id
  ON public.hoa_assembly_agenda_item (tenant_id);

ALTER TABLE public.hoa_assembly_agenda_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hoa_assembly_agenda_item FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_assembly_agenda_item_tenant ON public.hoa_assembly_agenda_item;
CREATE POLICY rls_hoa_assembly_agenda_item_tenant ON public.hoa_assembly_agenda_item
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE public.pos_menu_plu_item
  ADD COLUMN IF NOT EXISTS is_minibar_sku BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.pool_thermal_water_quality_log
  ADD COLUMN IF NOT EXISTS combined_chlorine_ppm NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS orp_mv INTEGER NOT NULL DEFAULT 720;
