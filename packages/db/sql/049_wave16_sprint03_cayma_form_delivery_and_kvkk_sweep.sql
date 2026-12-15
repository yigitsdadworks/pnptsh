-- ============================================================================
-- Migration 049: Wave-16 Sprint 03 — TKHK 6502 Withdrawal Form Delivery
--                Tracking & KVKK 6-Month Periodic Destruction Audit Log
-- ============================================================================
-- Closes:
-- - O-P1-7: Add withdrawal_form_delivered_at and pre_contract_info_delivered_at
--           to public.timeshare_deed_contract so missing withdrawal form
--           delivery extends the statutory cooling-off window by 1 year + 14 days
--           (TKHK 6502 Art. 50 / Devre Tatil Yönetmeliği).
-- - O-P1-10: Force-RLS public.kvkk_periodic_destruction_log table for the
--            statutory 6-month KVKK Art. 7 periodic destruction sweep, with
--            least-privilege GRANT SELECT, INSERT to app_user.
-- Idempotent forward-only DDL.
-- ============================================================================

-- 1. TKHK 6502 Art. 50 Withdrawal Form & Pre-Contract Info Delivery Timestamps (O-P1-7)
ALTER TABLE public.timeshare_deed_contract
  ADD COLUMN IF NOT EXISTS withdrawal_form_delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pre_contract_info_delivered_at TIMESTAMPTZ;

-- 1b. Owner Credential Active Flag & Nullable Contact Columns for KVKK Art. 7 FULL_SHRED (N-P1-4)
ALTER TABLE panoptesh_iam.owner_credential
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE panoptesh_iam.owner_credential
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN phone_e164 DROP NOT NULL;

-- 2. KVKK 6-Month Periodic Destruction Audit Log Table (O-P1-10)
CREATE TABLE IF NOT EXISTS public.kvkk_periodic_destruction_log (
  log_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL,
  executed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  subjects_evaluated    INT NOT NULL,
  subjects_shredded     INT NOT NULL,
  subjects_retained_vuk INT NOT NULL,
  attachments_deleted   INT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_kvkk_periodic_destruction_log_tenant_executed
  ON public.kvkk_periodic_destruction_log (tenant_id, executed_at DESC);

ALTER TABLE public.kvkk_periodic_destruction_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kvkk_periodic_destruction_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_kvkk_periodic_destruction_log
  ON public.kvkk_periodic_destruction_log;

CREATE POLICY tenant_isolation_kvkk_periodic_destruction_log
  ON public.kvkk_periodic_destruction_log
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Least-Privilege Grants for app_user
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT ON TABLE public.kvkk_periodic_destruction_log TO app_user;
  END IF;
END $$;
