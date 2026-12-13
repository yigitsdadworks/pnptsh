-- =============================================================================
-- Migration 032: Wave-7 Sprint 01 — Durable Single-Use Actor Header JTI Store
-- =============================================================================
-- Global (non-tenant, no RLS) replay-prevention table for signed
-- `x-actor-context` headers across stateless/serverless instances.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.actor_header_jti_seen (
  jti        UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_actor_header_jti_seen_expires_at
  ON public.actor_header_jti_seen (expires_at);

ALTER TABLE IF EXISTS public.system_integration_credential
  ADD COLUMN IF NOT EXISTS metadata_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- App User Role Grants
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, DELETE ON TABLE public.actor_header_jti_seen TO app_user;
  END IF;
END $$;
