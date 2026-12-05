-- =============================================================================
-- Migration 020: Sprint 08 — Deeded Timeshare / Devremülk, Aidat & KMK 634 Governance
-- =============================================================================
-- 1. Enhances public.hoa_aidat_installment_accrual with billing_year_month idempotency,
--    paid_delay_comp_try tracking, accrual_status, and last_payment_at.
-- 2. Enhances public.ts_annual_usage_election with 24-period metadata & RCI Spacebank lock fields.
-- 3. Creates append-only, RLS-enforced public.hoa_aidat_payment_journal & public.hoa_gl_journal_entry
--    with a deferred PostgreSQL double-entry balance trigger.
-- 4. Grants DML privileges to app_user on all Timeshare / HOA tables.

-- 1. Enhance hoa_aidat_installment_accrual
ALTER TABLE public.hoa_aidat_installment_accrual
  ADD COLUMN IF NOT EXISTS billing_year_month VARCHAR(7),
  ADD COLUMN IF NOT EXISTS paid_delay_comp_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS last_payment_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS accrual_status VARCHAR(24) NOT NULL DEFAULT 'OPEN';

CREATE UNIQUE INDEX IF NOT EXISTS uq_hoa_aidat_contract_billing_month
  ON public.hoa_aidat_installment_accrual (tenant_id, ts_contract_id, billing_year_month)
  WHERE billing_year_month IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_hoa_aidat_contract_due_date
  ON public.hoa_aidat_installment_accrual (tenant_id, ts_contract_id, due_date ASC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_hoa_aidat_non_negative'
  ) THEN
    ALTER TABLE public.hoa_aidat_installment_accrual
      ADD CONSTRAINT chk_hoa_aidat_non_negative
      CHECK (
        principal_amount_try >= 0
        AND paid_principal_try >= 0
        AND simple_delay_comp_try >= 0
        AND paid_delay_comp_try >= 0
      );
  END IF;
END $$;

-- 2. Enhance ts_annual_usage_election for 24-period tracking & RCI Spacebank lock
ALTER TABLE public.ts_annual_usage_election
  ADD COLUMN IF NOT EXISTS annual_period_no SMALLINT,
  ADD COLUMN IF NOT EXISTS rci_spacebank_ref VARCHAR(64),
  ADD COLUMN IF NOT EXISTS rci_trading_power_points SMALLINT,
  ADD COLUMN IF NOT EXISTS election_status VARCHAR(24) NOT NULL DEFAULT 'LOCKED';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_ts_annual_usage_election_period_range'
  ) THEN
    ALTER TABLE public.ts_annual_usage_election
      ADD CONSTRAINT chk_ts_annual_usage_election_period_range
      CHECK (annual_period_no IS NULL OR (annual_period_no >= 1 AND annual_period_no <= 24));
  END IF;
END $$;

-- 3. HOA Aidat Payment Journal (Append-Only, Forced RLS)
CREATE TABLE IF NOT EXISTS public.hoa_aidat_payment_journal (
  payment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  ts_contract_id UUID NOT NULL REFERENCES public.timeshare_deed_contract(ts_contract_id) ON DELETE CASCADE,
  owner_profile_id UUID NOT NULL REFERENCES public.golden_profile(profile_id) ON DELETE CASCADE,
  payment_date DATE NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  payment_ref VARCHAR(96),
  paid_amount_try NUMERIC(18,2) NOT NULL CHECK (paid_amount_try > 0),
  allocated_delay_comp_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (allocated_delay_comp_try >= 0),
  allocated_principal_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (allocated_principal_try >= 0),
  unallocated_credit_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (unallocated_credit_try >= 0),
  journal_batch_id UUID NOT NULL,
  allocations_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hoa_aidat_payment_journal_tenant_contract
  ON public.hoa_aidat_payment_journal (tenant_id, ts_contract_id, payment_date DESC);

ALTER TABLE public.hoa_aidat_payment_journal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hoa_aidat_payment_journal FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_aidat_payment_journal_tenant ON public.hoa_aidat_payment_journal;
CREATE POLICY rls_hoa_aidat_payment_journal_tenant
  ON public.hoa_aidat_payment_journal
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DROP TRIGGER IF EXISTS hoa_aidat_payment_journal_append_only ON public.hoa_aidat_payment_journal;
CREATE TRIGGER hoa_aidat_payment_journal_append_only
  BEFORE UPDATE OR DELETE ON public.hoa_aidat_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_ledger();

-- 4. HOA Double-Entry GL Journal Entry (Append-Only, Forced RLS, Deferred Balance Check)
CREATE TABLE IF NOT EXISTS public.hoa_gl_journal_entry (
  entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  journal_batch_id UUID NOT NULL,
  ts_contract_id UUID REFERENCES public.timeshare_deed_contract(ts_contract_id) ON DELETE SET NULL,
  payment_id UUID REFERENCES public.hoa_aidat_payment_journal(payment_id) ON DELETE SET NULL,
  business_date DATE NOT NULL,
  gl_account_code VARCHAR(32) NOT NULL,
  entry_direction CHAR(1) NOT NULL CHECK (entry_direction IN ('D', 'C')),
  debit_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (debit_amount_try >= 0),
  credit_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (credit_amount_try >= 0),
  description TEXT,
  reference_no VARCHAR(96),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_hoa_gl_single_sided CHECK (
    (entry_direction = 'D' AND debit_amount_try > 0 AND credit_amount_try = 0)
    OR (entry_direction = 'C' AND credit_amount_try > 0 AND debit_amount_try = 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_hoa_gl_journal_entry_batch
  ON public.hoa_gl_journal_entry (tenant_id, journal_batch_id);

CREATE INDEX IF NOT EXISTS idx_hoa_gl_journal_entry_account_date
  ON public.hoa_gl_journal_entry (tenant_id, gl_account_code, business_date);

ALTER TABLE public.hoa_gl_journal_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hoa_gl_journal_entry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hoa_gl_journal_entry_tenant ON public.hoa_gl_journal_entry;
CREATE POLICY rls_hoa_gl_journal_entry_tenant
  ON public.hoa_gl_journal_entry
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE OR REPLACE FUNCTION public.enforce_hoa_gl_double_entry_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_debit NUMERIC(18,2);
  v_credit NUMERIC(18,2);
BEGIN
  SELECT COALESCE(SUM(debit_amount_try), 0), COALESCE(SUM(credit_amount_try), 0)
    INTO v_debit, v_credit
  FROM public.hoa_gl_journal_entry
  WHERE tenant_id = NEW.tenant_id
    AND journal_batch_id = NEW.journal_batch_id;

  IF v_debit <> v_credit THEN
    RAISE EXCEPTION 'HOA_GL_UNBALANCED_JOURNAL_BATCH: batch % has debit=% != credit=%',
      NEW.journal_batch_id, v_debit, v_credit
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS hoa_gl_journal_entry_append_only ON public.hoa_gl_journal_entry;
CREATE TRIGGER hoa_gl_journal_entry_append_only
  BEFORE UPDATE OR DELETE ON public.hoa_gl_journal_entry
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_ledger();

DROP TRIGGER IF EXISTS trg_hoa_gl_double_entry_balance ON public.hoa_gl_journal_entry;
CREATE CONSTRAINT TRIGGER trg_hoa_gl_double_entry_balance
  AFTER INSERT ON public.hoa_gl_journal_entry
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.enforce_hoa_gl_double_entry_balance();

-- 5. Grants for non-superuser app_user
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.timeshare_deed_contract TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hoa_annual_budget_project TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hoa_aidat_installment_accrual TO app_user;
    GRANT SELECT, INSERT ON public.hoa_aidat_payment_journal TO app_user;
    GRANT SELECT, INSERT ON public.hoa_gl_journal_entry TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.promissory_senet_note TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.rental_pool_consignment_payout TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ts_annual_usage_election TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ts_opc_lead_tour TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ts_sales_rep_rotation_wheel TO app_user;
    GRANT SELECT, INSERT ON public.ts_qa_and_commission_ledger TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ts_tapu_transfer_dossier TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hoa_general_assembly_proxy_vote TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hoa_assembly_resolution_vote TO app_user;
    GRANT SELECT, INSERT ON public.audit_trail_events TO app_user;
  END IF;
END $$;
