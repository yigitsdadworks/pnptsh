-- ============================================================================
-- Migration 054: Wave-18 Sprint 02 — Night Audit Run-Log Immutability,
--                Monotonic Business-Date Guard, Strict D8 Tender GL Prefix,
--                POS Room-Charge Dedup Index & Least-Privilege hw_daemon Role
-- ============================================================================
-- Closes:
-- - O-P1-1: Append-only trigger trg_night_audit_run_log_append_only on
--           public.night_audit_run_log + REVOKE UPDATE, DELETE FROM app_user,
--           plus trg_resort_tenant_campus_business_date_monotonic rejecting
--           backward moves of resort_tenant_campus.current_business_date.
-- - O-P2-1: Strict chk_folio_tender_gl_account_d8_prefix & tender_kind CHECK
--           removing the 'OTHER' / catch-all prefix bypass.
-- - O-P2-4: Extend uq_folio_ledger_entry_pos_minibar_ref to also cover
--           POS_ROOM_CHARGE% debit legs keyed on reference_no.
-- - O-P1-6: Least-privilege hw_daemon NOLOGIN role with grants ONLY on
--           hardware_device_registry (+ SELECT on resort_tenant_campus,
--           INSERT on tenant_revision_event) and explicit RLS policy.
-- Idempotent forward-only DDL. Target: PostgreSQL 17.11.
-- ============================================================================

-- 1. Immutable Night Audit Run Log Trigger (O-P1-1)
CREATE OR REPLACE FUNCTION public.enforce_night_audit_run_log_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION
    'NIGHT_AUDIT_RUN_LOG_APPEND_ONLY: public.night_audit_run_log is immutable and forbids % (audit_run_id=%, business_date_closed=%)',
    TG_OP,
    OLD.audit_run_id,
    OLD.business_date_closed
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_night_audit_run_log_append_only
  ON public.night_audit_run_log;

CREATE TRIGGER trg_night_audit_run_log_append_only
  BEFORE UPDATE OR DELETE ON public.night_audit_run_log
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_night_audit_run_log_append_only();

-- 2. Monotonic Business Date Guard on public.resort_tenant_campus (O-P1-1)
CREATE OR REPLACE FUNCTION public.enforce_resort_tenant_campus_business_date_monotonic()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.current_business_date IS NOT NULL
     AND (NEW.current_business_date IS NULL OR NEW.current_business_date < OLD.current_business_date) THEN
    RAISE EXCEPTION
      'BUSINESS_DATE_BACKWARD_MOVE_FORBIDDEN: cannot move resort_tenant_campus.current_business_date backward from % to % (tenant_id=%)',
      OLD.current_business_date,
      NEW.current_business_date,
      OLD.tenant_id
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resort_tenant_campus_business_date_monotonic
  ON public.resort_tenant_campus;

CREATE TRIGGER trg_resort_tenant_campus_business_date_monotonic
  BEFORE UPDATE ON public.resort_tenant_campus
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_resort_tenant_campus_business_date_monotonic();

-- 3. Strict D8 Tekduzen Tender GL CHECK Constraint (O-P2-1, zero catch-all bypass)
ALTER TABLE public.folio_tender_gl_account
  DROP CONSTRAINT IF EXISTS folio_tender_gl_account_tender_kind_check;

ALTER TABLE public.folio_tender_gl_account
  ADD CONSTRAINT folio_tender_gl_account_tender_kind_check
  CHECK (
    tender_kind IN (
      'CASH',
      'CARD',
      'POS_CARD',
      'EFT_POS',
      'BANK_TRANSFER',
      'WIRE',
      'EFT',
      'CITY_LEDGER',
      'ADVANCE_DEPOSIT'
    )
  );

ALTER TABLE public.folio_tender_gl_account
  DROP CONSTRAINT IF EXISTS chk_folio_tender_gl_account_d8_prefix;

ALTER TABLE public.folio_tender_gl_account
  ADD CONSTRAINT chk_folio_tender_gl_account_d8_prefix
  CHECK (
    (tender_kind = 'CASH' AND logo_gl_account_code LIKE '100.%')
    OR (tender_kind IN ('CARD', 'POS_CARD', 'EFT_POS') AND logo_gl_account_code LIKE '108.%')
    OR (tender_kind IN ('BANK_TRANSFER', 'WIRE', 'EFT') AND logo_gl_account_code LIKE '102.%')
    OR (tender_kind = 'CITY_LEDGER' AND logo_gl_account_code LIKE '120.%')
    OR (tender_kind = 'ADVANCE_DEPOSIT' AND logo_gl_account_code LIKE '340.%')
  );

-- 4. Extend POS / Minibar Folio Reference Partial Unique Index for POS_ROOM_CHARGE (O-P2-4)
DROP INDEX IF EXISTS public.uq_folio_ledger_entry_pos_minibar_ref;

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_ledger_entry_pos_minibar_ref
  ON public.folio_ledger_entry (tenant_id, trx_code, reference_no)
  WHERE reference_no IS NOT NULL
    AND TRIM(entry_direction) = 'D'
    AND transaction_group = 'RECEIVABLE'
    AND (
      trx_code LIKE 'FNB_POS%'
      OR trx_code LIKE 'MINIBAR%'
      OR trx_code LIKE 'POS_ROOM_CHARGE%'
    );

-- 5. Least-Privilege Revokes for app_user on night_audit_run_log (O-P1-1)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    REVOKE UPDATE, DELETE ON TABLE public.night_audit_run_log FROM app_user;
  END IF;
END $$;

-- 6. Least-Privilege hw_daemon Role & RLS Policy (O-P1-6)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hw_daemon') THEN
    CREATE ROLE hw_daemon NOLOGIN;
  END IF;

  IF current_user <> 'hw_daemon' THEN
    BEGIN
      EXECUTE format('GRANT hw_daemon TO %I', current_user);
    EXCEPTION
      WHEN insufficient_privilege THEN
        NULL;
    END;
  END IF;

  REVOKE ALL ON ALL TABLES IN SCHEMA public FROM hw_daemon;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM hw_daemon;

  GRANT USAGE ON SCHEMA public TO hw_daemon;
  GRANT SELECT, INSERT, UPDATE ON TABLE public.hardware_device_registry TO hw_daemon;
  GRANT SELECT ON TABLE public.resort_tenant_campus TO hw_daemon;
  GRANT INSERT ON TABLE public.tenant_revision_event TO hw_daemon;
  GRANT USAGE, SELECT ON SEQUENCE public.tenant_revision_event_rev_id_seq TO hw_daemon;
END $$;

DROP POLICY IF EXISTS rls_hardware_device_registry_hw_daemon
  ON public.hardware_device_registry;

CREATE POLICY rls_hardware_device_registry_hw_daemon
  ON public.hardware_device_registry
  FOR ALL
  TO hw_daemon
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
