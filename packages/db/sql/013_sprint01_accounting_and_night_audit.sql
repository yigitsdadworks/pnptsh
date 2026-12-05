-- ============================================================================
-- Migration 013: Sprint 01 — Folio Accounting, Night Audit & Cashier Shift Hardening
-- Target: PostgreSQL 17.11
-- ============================================================================

-- 1. DB-level idempotency for Night Audit morning STAYOVER_REFRESH HK tasks
CREATE UNIQUE INDEX IF NOT EXISTS uq_hk_task_stayover_refresh
  ON public.hk_room_cleaning_task (tenant_id, unit_id, business_date, task_type)
  WHERE task_type = 'STAYOVER_REFRESH';

-- 2. Cashier shift open/blind-close lifecycle timestamps on public.cashier_shift_session
ALTER TABLE public.cashier_shift_session
  ADD COLUMN IF NOT EXISTS opened_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS closed_by_user_id UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL;

-- 3. Composite index for fast GL control account balance queries (120.01.%, 120.02.%, 340.%)
CREATE INDEX IF NOT EXISTS idx_folio_ledger_entry_tenant_gl_date
  ON public.folio_ledger_entry (tenant_id, logo_gl_account_code, business_date);
