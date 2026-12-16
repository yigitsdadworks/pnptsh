-- ============================================================================
-- Migration 060: Wave-19 Sprint 03 — SECURITY DEFINER tenant/login enumeration
--                under FORCE RLS & persisted Night Audit override context
-- Target: PostgreSQL 17.11
-- ============================================================================
-- Closes: P0-5 (DDL part), P2-10 (DDL part).
-- Greenfield: clean VALID constraints, zero legacy backfill. Idempotent forward-only DDL.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. list_active_tenants() — tenant enumeration for worker / cron under app_user
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_active_tenants()
RETURNS TABLE(tenant_id UUID)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT tenant_id FROM public.resort_tenant_campus ORDER BY tenant_id ASC;
$$;

REVOKE ALL ON FUNCTION public.list_active_tenants() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- 2. discover_staff_login_tenants() — tenant-only candidate discovery (zero PII / PIN hashes)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.discover_staff_login_tenants(p_username TEXT, p_badge_uid_hex TEXT)
RETURNS TABLE(tenant_id UUID)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT DISTINCT tenant_id
    FROM public.iam_staff_user
   WHERE is_active = true
     AND (p_username IS NOT NULL OR p_badge_uid_hex IS NOT NULL)
     AND (p_username IS NULL OR LOWER(username) = LOWER(p_username))
     AND (p_badge_uid_hex IS NULL OR UPPER(mifare_badge_uid_hex) = UPPER(p_badge_uid_hex))
   LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.discover_staff_login_tenants(TEXT, TEXT) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT EXECUTE ON FUNCTION public.list_active_tenants() TO app_user;
    GRANT EXECUTE ON FUNCTION public.discover_staff_login_tenants(TEXT, TEXT) TO app_user;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Night Audit checkpoint override context (P2-10)
-- ---------------------------------------------------------------------------
ALTER TABLE public.night_audit_batch_checkpoint
  ADD COLUMN IF NOT EXISTS force_rollover BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS override_reason TEXT,
  ADD COLUMN IF NOT EXISTS requested_by_actor_id UUID;
