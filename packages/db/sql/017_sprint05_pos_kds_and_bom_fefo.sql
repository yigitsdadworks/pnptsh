-- ============================================================================
-- Panoptes Resort OS — Sprint 05: F&B Touch POS, KDS & WMS BOM/FEFO Depletion
-- File: 017_sprint05_pos_kds_and_bom_fefo.sql
-- ============================================================================

-- 1. Forced modifier enforcement metadata on public.pos_menu_plu_item
ALTER TABLE public.pos_menu_plu_item
  ADD COLUMN IF NOT EXISTS requires_modifier BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS required_modifier_groups_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Check lifecycle status, table merge link, and offline GMP-3 fiscal sync status on public.pos_check_header
ALTER TABLE public.pos_check_header
  ADD COLUMN IF NOT EXISTS check_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS check_status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
  ADD COLUMN IF NOT EXISTS merged_into_check_id UUID REFERENCES public.pos_check_header(pos_check_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS fiscal_sync_status VARCHAR(32) NOT NULL DEFAULT 'SYNCED';

CREATE INDEX IF NOT EXISTS idx_pos_check_header_check_code
  ON public.pos_check_header (tenant_id, check_code)
  WHERE check_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pos_check_header_table_status
  ON public.pos_check_header (tenant_id, table_id, check_status);

-- 3. Per-line logical code, fire status, allergy notes, and void waste flag on public.pos_check_line
--    (Note: pos_check_line is append-only; live course/KDS status transitions live on pos_kds_ticket_state)
ALTER TABLE public.pos_check_line
  ADD COLUMN IF NOT EXISTS line_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS fire_status VARCHAR(24) NOT NULL DEFAULT 'HELD',
  ADD COLUMN IF NOT EXISTS allergy_notes TEXT,
  ADD COLUMN IF NOT EXISTS void_waste_tracked BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_pos_check_line_line_code
  ON public.pos_check_line (tenant_id, pos_check_id, line_code)
  WHERE line_code IS NOT NULL;

-- 4. Split Sub-Checks table (tenderable individually with partial settlement tracking)
CREATE TABLE IF NOT EXISTS public.pos_check_subcheck (
  sub_check_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  pos_check_id UUID NOT NULL REFERENCES public.pos_check_header(pos_check_id) ON DELETE CASCADE,
  sub_check_code VARCHAR(80) NOT NULL,
  share_index SMALLINT NOT NULL,
  seat_label VARCHAR(48),
  split_mode VARCHAR(24) NOT NULL DEFAULT 'EQUAL_N_WAYS',
  allocated_amount_try NUMERIC(18,2) NOT NULL CHECK (allocated_amount_try >= 0),
  settled_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (settled_amount_try >= 0),
  tip_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (tip_amount_try >= 0),
  sub_check_status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  settlement_tender VARCHAR(32),
  settled_at TIMESTAMPTZ(6),
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, pos_check_id, sub_check_code)
);

CREATE INDEX IF NOT EXISTS idx_pos_check_subcheck_check
  ON public.pos_check_subcheck (tenant_id, pos_check_id, sub_check_status);

ALTER TABLE public.pos_check_subcheck ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_check_subcheck FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_pos_check_subcheck_tenant ON public.pos_check_subcheck;
CREATE POLICY rls_pos_check_subcheck_tenant
  ON public.pos_check_subcheck
  USING (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid);

-- 5. KDS Ticket State extensions for Course Hold/Fire, Void Alert, Modifiers/Allergies & Recall persistence
ALTER TABLE public.pos_kds_ticket_state
  ADD COLUMN IF NOT EXISTS ticket_code VARCHAR(64),
  ADD COLUMN IF NOT EXISTS course_number SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS ticket_type VARCHAR(24) NOT NULL DEFAULT 'ORDER',
  ADD COLUMN IF NOT EXISTS allergy_notes TEXT,
  ADD COLUMN IF NOT EXISTS modifiers_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS prep_started_at TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS recalled_at TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS recall_count SMALLINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_pos_kds_ticket_state_ticket_code
  ON public.pos_kds_ticket_state (tenant_id, ticket_code)
  WHERE ticket_code IS NOT NULL;

-- 6. Blind-Drop Z-Report card & total variance columns on public.cashier_shift_session
ALTER TABLE public.cashier_shift_session
  ADD COLUMN IF NOT EXISTS system_expected_card NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS blind_declared_card NUMERIC(18,2),
  ADD COLUMN IF NOT EXISTS card_variance_try NUMERIC(18,2),
  ADD COLUMN IF NOT EXISTS total_variance_try NUMERIC(18,2),
  ADD COLUMN IF NOT EXISTS z_report_closed_at TIMESTAMPTZ(6);

-- 7. Composite index on wms_depot_physical_lot for fast FEFO depletion strictly scoped by (tenant_id, sku_id, expiry_date_skt)
CREATE INDEX IF NOT EXISTS idx_wms_depot_physical_lot_fefo_sku
  ON public.wms_depot_physical_lot (tenant_id, sku_id, expiry_date_skt ASC)
  WHERE qty_on_hand_stock_uom > 0;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.pos_check_subcheck TO app_user;
  END IF;
END $$;
