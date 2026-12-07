-- Wave-5 Sprint 01: PostgreSQL-Backed SuperApp Auth & Password Reset Rate Limit Buckets
-- Persists guest login attempt lockouts, owner password-reset phone cooldowns, and IP sliding windows
-- across ephemeral serverless / Vercel cold lambda restarts.

CREATE TABLE IF NOT EXISTS public.superapp_rate_limit_bucket (
  bucket_key TEXT PRIMARY KEY,
  tenant_id UUID NOT NULL,
  bucket_kind TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_superapp_rate_limit_bucket_tenant_kind_updated
  ON public.superapp_rate_limit_bucket (tenant_id, bucket_kind, updated_at);

ALTER TABLE public.superapp_rate_limit_bucket ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.superapp_rate_limit_bucket FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_superapp_rate_limit_bucket_tenant ON public.superapp_rate_limit_bucket;
CREATE POLICY rls_superapp_rate_limit_bucket_tenant
  ON public.superapp_rate_limit_bucket
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.superapp_rate_limit_bucket TO app_user;
    IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'panoptesh_iam') THEN
      GRANT USAGE ON SCHEMA panoptesh_iam TO app_user;
      IF EXISTS (
        SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'panoptesh_iam' AND table_name = 'owner_credential'
      ) THEN
        GRANT SELECT ON TABLE panoptesh_iam.owner_credential TO app_user;
      END IF;
    END IF;
  END IF;
END $$;
