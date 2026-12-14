-- =============================================================================
-- Migration 038: Wave-7 Sprint 10 — Cashier Shift Attribution, Tender GL Map &
--                Closed-Period / Append-Only Folio Ledger Enforcement
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Link folio_ledger_entry rows to the cashier shift session that posted them
-- ---------------------------------------------------------------------------
ALTER TABLE public.folio_ledger_entry
  ADD COLUMN IF NOT EXISTS cashier_shift_session_id UUID
    REFERENCES public.cashier_shift_session(shift_session_id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_folio_ledger_entry_cashier_shift
  ON public.folio_ledger_entry (tenant_id, cashier_shift_session_id)
  WHERE cashier_shift_session_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Enforce at most one OPEN shift per (tenant_id, cashier_user_id)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.cashier_shift_session
     WHERE shift_status = 'OPEN'
     GROUP BY tenant_id, cashier_user_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'CASHIER_SHIFT_DUPLICATE_OPEN_SHIFTS_PRESENT: close duplicates before migrating';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_cashier_shift_one_open_per_cashier
  ON public.cashier_shift_session (tenant_id, cashier_user_id)
  WHERE shift_status = 'OPEN';

-- ---------------------------------------------------------------------------
-- 3. Per-company Tender -> Tekduzen GL Account mapping (N16)
--    No rows are inserted by this migration; accounts are company configuration.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.folio_tender_gl_account (
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  tender_code VARCHAR(16) NOT NULL CHECK (tender_code ~ '^[A-Z][A-Z0-9_]{1,15}$'),
  tender_kind VARCHAR(16) NOT NULL CHECK (tender_kind IN ('CASH','CARD','BANK_TRANSFER','OTHER')),
  logo_gl_account_code VARCHAR(32) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, tender_code)
);

ALTER TABLE public.folio_tender_gl_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folio_tender_gl_account FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_folio_tender_gl_account_tenant ON public.folio_tender_gl_account;
CREATE POLICY rls_folio_tender_gl_account_tenant
  ON public.folio_tender_gl_account
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Statement-level tenant revision triggers (Sprint 06 pattern; no hot-row trigger)
DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.folio_tender_gl_account;
CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.folio_tender_gl_account
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.folio_tender_gl_account;
CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.folio_tender_gl_account
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.folio_tender_gl_account;
CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.folio_tender_gl_account
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.folio_tender_gl_account TO app_user;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Closed-Period Lock & Append-Only Guard on public.folio_ledger_entry (N18)
--    Leaves trg_folio_ledger_open_window_guard untouched.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_folio_ledger_closed_period()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'FOLIO_LEDGER_APPEND_ONLY: posted ledger rows are corrected by reversal postings'
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'INSERT' AND EXISTS (
    SELECT 1
      FROM public.night_audit_run_log n
     WHERE n.tenant_id = NEW.tenant_id
       AND n.business_date_closed >= NEW.business_date
  ) THEN
    RAISE EXCEPTION 'FOLIO_BUSINESS_DATE_CLOSED: business date % is closed by night audit', NEW.business_date
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- Keep folio_ledger_entry_append_only active (checked by BC.1 gate) while routing
-- UPDATE/DELETE through enforce_folio_ledger_closed_period() so P0001 FOLIO_LEDGER_APPEND_ONLY fires.
DROP TRIGGER IF EXISTS folio_ledger_entry_append_only ON public.folio_ledger_entry;
CREATE TRIGGER folio_ledger_entry_append_only
  BEFORE UPDATE OR DELETE ON public.folio_ledger_entry
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_folio_ledger_closed_period();

DROP TRIGGER IF EXISTS trg_folio_ledger_closed_period_guard ON public.folio_ledger_entry;
CREATE TRIGGER trg_folio_ledger_closed_period_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.folio_ledger_entry
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_folio_ledger_closed_period();
