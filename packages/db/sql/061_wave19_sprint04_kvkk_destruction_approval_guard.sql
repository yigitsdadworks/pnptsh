-- ============================================================================
-- Migration 061: Wave-19 Sprint 04 — KVKK destruction DPO approval guard,
--                dry-run audit flag & profile inactivity clock
-- Target: PostgreSQL 17.11
-- ============================================================================
-- Closes: P0-4 (DDL part).
-- Greenfield: clean VALID constraints, zero legacy backfill. Idempotent forward-only DDL.
-- ============================================================================

-- 1. Destruction log: dry-run flag + DPO (KVKK Veri Sorumlusu / DPO) approval reference.
ALTER TABLE public.kvkk_periodic_destruction_log
  ADD COLUMN IF NOT EXISTS dry_run BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS dpo_approval_ref TEXT;

-- 2. golden_profile inactivity clock used by the purpose/inactivity eligibility filter.
ALTER TABLE public.golden_profile
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE OR REPLACE FUNCTION public.golden_profile_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Bump only when the caller did not set updated_at explicitly.
  IF NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at THEN
    NEW.updated_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_golden_profile_touch_updated_at ON public.golden_profile;
CREATE TRIGGER trg_golden_profile_touch_updated_at
  BEFORE UPDATE ON public.golden_profile
  FOR EACH ROW EXECUTE FUNCTION public.golden_profile_touch_updated_at();
