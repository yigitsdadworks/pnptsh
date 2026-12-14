-- ============================================================================
-- Migration 041: Wave-14 Sprint 01 — Cayma Immutability & Night Audit Guards
-- ============================================================================
-- Closes Opus Audit-11 P0-1 & P0-3 database invariants:
-- 1. BEFORE UPDATE OF contract_status trigger on public.timeshare_deed_contract
--    forbidding any transition out of CAYMA_RESCINDED (TKHK 6502 Art. 50).
-- 2. UNIQUE index on public.night_audit_run_log (tenant_id, business_date_closed)
--    preventing duplicate closures for the same business day.
-- 3. BEFORE INSERT trigger on public.night_audit_run_log verifying that
--    NEW.business_date_closed strictly equals resort_tenant_campus.current_business_date
--    so UTC calendar-date drift can never close the wrong business day.
-- Idempotent DDL (CREATE OR REPLACE / DROP TRIGGER IF EXISTS / IF NOT EXISTS).
-- ============================================================================

-- 1. TKHK 6502 Cayma Immutability Trigger
CREATE OR REPLACE FUNCTION public.enforce_timeshare_cayma_rescinded_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.contract_status = 'CAYMA_RESCINDED'
     AND NEW.contract_status IS DISTINCT FROM 'CAYMA_RESCINDED' THEN
    RAISE EXCEPTION
      'TKHK6502_CONTRACT_RESCINDED_IMMUTABLE: rescinded contract cannot leave CAYMA_RESCINDED (contract_id=%, attempted_status=%)',
      OLD.ts_contract_id,
      COALESCE(NEW.contract_status, 'NULL')
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_timeshare_cayma_rescinded_immutable ON public.timeshare_deed_contract;
CREATE TRIGGER trg_timeshare_cayma_rescinded_immutable
  BEFORE UPDATE OF contract_status ON public.timeshare_deed_contract
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_timeshare_cayma_rescinded_immutable();

-- 2. Deduplicate any legacy duplicate (tenant_id, business_date_closed) rows safely
DO $$
BEGIN
  DELETE FROM public.night_audit_run_log a
   USING public.night_audit_run_log b
   WHERE a.tenant_id = b.tenant_id
     AND a.business_date_closed = b.business_date_closed
     AND a.ctid > b.ctid;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_night_audit_run_log_tenant_date
  ON public.night_audit_run_log (tenant_id, business_date_closed);

-- 3. Night Audit Business-Date Match Trigger
CREATE OR REPLACE FUNCTION public.enforce_night_audit_run_log_date_match()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_current_business_date DATE;
BEGIN
  SELECT c.current_business_date
    INTO v_current_business_date
    FROM public.resort_tenant_campus c
   WHERE c.tenant_id = NEW.tenant_id;

  IF v_current_business_date IS NULL
     OR NEW.business_date_closed IS DISTINCT FROM v_current_business_date THEN
    RAISE EXCEPTION
      'NIGHT_AUDIT_DATE_MISMATCH: business_date_closed (%) does not match tenant (%) current_business_date (%)',
      COALESCE(NEW.business_date_closed::text, 'NULL'),
      NEW.tenant_id,
      COALESCE(v_current_business_date::text, 'NULL')
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_night_audit_run_log_date_match ON public.night_audit_run_log;
CREATE TRIGGER trg_night_audit_run_log_date_match
  BEFORE INSERT ON public.night_audit_run_log
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_night_audit_run_log_date_match();
