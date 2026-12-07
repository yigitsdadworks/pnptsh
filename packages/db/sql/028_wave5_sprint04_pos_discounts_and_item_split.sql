-- Wave-5 Sprint 04: POS Check/Item Discounts & True Item-to-Seat BY_ITEM Split Persistence
-- Adds tenant-RLS-enabled public.pos_check_discount and extends public.pos_check_subcheck
-- with assigned_line_ids_jsonb, subtotal_try, and vat_try while preserving pos_check_line append-only immutability.

CREATE TABLE IF NOT EXISTS public.pos_check_discount (
  discount_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  pos_check_id UUID NOT NULL REFERENCES public.pos_check_header(pos_check_id) ON DELETE CASCADE,
  check_line_id UUID NULL REFERENCES public.pos_check_line(check_line_id) ON DELETE CASCADE,
  scope VARCHAR(16) NOT NULL CHECK (scope IN ('CHECK', 'ITEM')),
  discount_type VARCHAR(16) NOT NULL CHECK (discount_type IN ('PERCENT', 'FIXED_TRY')),
  discount_value NUMERIC(18, 4) NOT NULL,
  discount_amount_try NUMERIC(18, 2) NOT NULL,
  net_reduction_try NUMERIC(18, 2) NOT NULL,
  vat_reduction_try NUMERIC(18, 2) NOT NULL,
  reason TEXT NOT NULL,
  authorized_by_actor VARCHAR(128) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pos_check_discount_tenant_check
  ON public.pos_check_discount (tenant_id, pos_check_id, created_at);

ALTER TABLE public.pos_check_discount ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_check_discount FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pos_check_discount_tenant ON public.pos_check_discount;
CREATE POLICY rls_pos_check_discount_tenant
  ON public.pos_check_discount
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE public.pos_check_subcheck
  ADD COLUMN IF NOT EXISTS assigned_line_ids_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subtotal_try NUMERIC(18, 2) NULL,
  ADD COLUMN IF NOT EXISTS vat_try NUMERIC(18, 2) NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pos_check_discount TO app_user;
  END IF;
END $$;
