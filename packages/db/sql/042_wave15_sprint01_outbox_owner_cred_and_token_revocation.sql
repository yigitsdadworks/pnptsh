-- ============================================================================
-- Migration 042: Wave-15 Sprint 01 — Outbox Integrity, Owner Credential RLS &
--                SuperApp Subject Token Revocation
-- ============================================================================
-- Closes:
-- - N-P0-2: panoptesh_iam.owner_credential schema-migrated with tenant_id UUID,
--           profile_id UUID NOT NULL, identity_doc_blind_index TEXT,
--           password_updated_at TIMESTAMPTZ, NO plaintext tckn column,
--           ENABLE + FORCE ROW LEVEL SECURITY, and SELECT/INSERT/UPDATE grants
--           for app_user (no runtime DDL).
-- - N-P1-7: public.subject_token_revocation with RLS + tenant_id + jti PK.
-- - O-P0-3: Strict canonical delivery_status CHECK constraint on
--           public.integration_transactional_outbox.
-- - O-P0-1: BEFORE UPDATE trigger blocking payload_jsonb mutation once
--           OLD.delivery_status <> 'PENDING' unless app.kvkk_redaction_active='true'.
-- Idempotent forward-only DDL.
-- ============================================================================

-- 1. Schema & table: panoptesh_iam.owner_credential (N-P0-2)
CREATE SCHEMA IF NOT EXISTS panoptesh_iam;

CREATE TABLE IF NOT EXISTS panoptesh_iam.owner_credential (
  owner_id                 TEXT PRIMARY KEY,
  tenant_id                UUID NOT NULL,
  profile_id               UUID NOT NULL,
  full_name                TEXT NOT NULL,
  email                    TEXT,
  identity_doc_blind_index TEXT,
  phone_e164               TEXT NOT NULL,
  password_hash_scrypt     TEXT NOT NULL,
  must_change_password     BOOLEAN NOT NULL DEFAULT FALSE,
  temp_password_expires_at TIMESTAMPTZ,
  last_reset_requested_at  TIMESTAMPTZ,
  failed_attempts          INTEGER NOT NULL DEFAULT 0,
  locked_until             TIMESTAMPTZ,
  password_updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Forward-only hardening if panoptesh_iam.owner_credential existed from earlier dev runs
ALTER TABLE panoptesh_iam.owner_credential
  DROP COLUMN IF EXISTS tckn;

ALTER TABLE panoptesh_iam.owner_credential
  ADD COLUMN IF NOT EXISTS identity_doc_blind_index TEXT;

ALTER TABLE panoptesh_iam.owner_credential
  ADD COLUMN IF NOT EXISTS last_reset_requested_at TIMESTAMPTZ;

ALTER TABLE panoptesh_iam.owner_credential
  ADD COLUMN IF NOT EXISTS password_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'panoptesh_iam'
       AND table_name = 'owner_credential'
       AND column_name = 'tenant_id'
       AND data_type <> 'uuid'
  ) THEN
    DELETE FROM panoptesh_iam.owner_credential
     WHERE tenant_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
    ALTER TABLE panoptesh_iam.owner_credential
      ALTER COLUMN tenant_id TYPE UUID USING tenant_id::uuid;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'panoptesh_iam'
       AND table_name = 'owner_credential'
       AND column_name = 'profile_id'
       AND is_nullable = 'YES'
  ) THEN
    DELETE FROM panoptesh_iam.owner_credential WHERE profile_id IS NULL;
    ALTER TABLE panoptesh_iam.owner_credential
      ALTER COLUMN profile_id SET NOT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_owner_credential_tenant_phone
  ON panoptesh_iam.owner_credential (tenant_id, phone_e164);

CREATE INDEX IF NOT EXISTS idx_owner_credential_tenant_email
  ON panoptesh_iam.owner_credential (tenant_id, LOWER(email));

CREATE INDEX IF NOT EXISTS idx_owner_credential_tenant_blind_idx
  ON panoptesh_iam.owner_credential (tenant_id, identity_doc_blind_index)
  WHERE identity_doc_blind_index IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_owner_credential_tenant_profile
  ON panoptesh_iam.owner_credential (tenant_id, profile_id);

ALTER TABLE panoptesh_iam.owner_credential ENABLE ROW LEVEL SECURITY;
ALTER TABLE panoptesh_iam.owner_credential FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_owner_credential ON panoptesh_iam.owner_credential;
CREATE POLICY tenant_isolation_owner_credential
  ON panoptesh_iam.owner_credential
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. SuperApp Subject Token Revocation table (N-P1-7)
CREATE TABLE IF NOT EXISTS public.subject_token_revocation (
  jti          TEXT PRIMARY KEY,
  tenant_id    UUID NOT NULL,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('guest', 'owner')),
  subject_id   TEXT NOT NULL,
  revoked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reason       TEXT
);

CREATE INDEX IF NOT EXISTS idx_subject_token_revocation_tenant_revoked
  ON public.subject_token_revocation (tenant_id, revoked_at DESC);

ALTER TABLE public.subject_token_revocation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_token_revocation FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_subject_token_revocation ON public.subject_token_revocation;
CREATE POLICY tenant_isolation_subject_token_revocation
  ON public.subject_token_revocation
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Strict Canonical Outbox delivery_status CHECK constraint (O-P0-3)
-- Normalize any legacy non-canonical rows in greenfield dev DBs before enforcing CHECK.
DO $$
BEGIN
  UPDATE public.integration_transactional_outbox
     SET delivery_status = CASE UPPER(delivery_status)
       WHEN 'PUBLISHED' THEN 'ACK_CONFIRMED'
       WHEN 'ACKED' THEN 'ACK_CONFIRMED'
       WHEN 'ACK_LINKED' THEN 'ACK_CONFIRMED'
       WHEN 'DISPATCHED_ACK' THEN 'ACK_CONFIRMED'
       WHEN 'DELIVERED' THEN 'ACK_CONFIRMED'
       WHEN 'RETRY_SCHEDULED' THEN 'FAILED_RETRY'
       WHEN 'DEAD_LETTER_QUEUE' THEN 'DEAD_LETTER'
       ELSE 'PENDING'
     END
   WHERE delivery_status NOT IN (
     'PENDING',
     'IN_FLIGHT',
     'ACK_CONFIRMED',
     'FAILED_RETRY',
     'UNCERTAIN_DELIVERY',
     'DEAD_LETTER'
   );

  ALTER TABLE public.integration_transactional_outbox
    DROP CONSTRAINT IF EXISTS chk_integration_transactional_outbox_delivery_status;

  ALTER TABLE public.integration_transactional_outbox
    ADD CONSTRAINT chk_integration_transactional_outbox_delivery_status
    CHECK (
      delivery_status IN (
        'PENDING',
        'IN_FLIGHT',
        'ACK_CONFIRMED',
        'FAILED_RETRY',
        'UNCERTAIN_DELIVERY',
        'DEAD_LETTER'
      )
    );
END $$;

-- 4. Outbox Payload Immutability Trigger after PENDING (O-P0-1)
CREATE OR REPLACE FUNCTION public.enforce_outbox_payload_immutable_after_pending()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.delivery_status <> 'PENDING'
     AND NEW.payload_jsonb IS DISTINCT FROM OLD.payload_jsonb
     AND COALESCE(current_setting('app.kvkk_redaction_active', true), '') <> 'true' THEN
    RAISE EXCEPTION
      'OUTBOX_PAYLOAD_IMMUTABLE_AFTER_PENDING: cannot mutate payload_jsonb once delivery_status is % (outbox_id=%)',
      OLD.delivery_status,
      OLD.outbox_id
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_outbox_payload_immutable_after_pending
  ON public.integration_transactional_outbox;

CREATE TRIGGER trg_outbox_payload_immutable_after_pending
  BEFORE UPDATE ON public.integration_transactional_outbox
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_outbox_payload_immutable_after_pending();

-- 5. Least-Privilege Grants for app_user (no runtime DDL)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE ON SCHEMA panoptesh_iam TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE panoptesh_iam.owner_credential TO app_user;
    GRANT SELECT, INSERT, DELETE ON TABLE public.subject_token_revocation TO app_user;
  END IF;
END $$;
