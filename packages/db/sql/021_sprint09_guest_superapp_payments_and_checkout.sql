-- =============================================================================
-- Migration 021: Sprint 09 — Guest SuperApp Payments, Express Checkout,
--                Mobile Pre-Check-In (KBS 1774 + KVKK) & Digital Key Revocation
-- =============================================================================
-- 1. Enhances public.pay_by_link_intent for real 3DS / Pay-by-Link / Pre-Auth / EFT
--    payment intent lifecycle tracking in PostgreSQL with idempotency & status guards.
-- 2. Enhances public.golden_profile & public.reservation_stay_occupant for Mobile
--    Pre-Check-In (KBS 1774 ID document ref, KVKK consent, digital signature hash,
--    and PRE_CHECKED_IN_AWAITING_ROOM state machine).
-- 3. Enhances public.credential_media_pass with revocation audit metadata.
-- 4. Grants DML privileges to app_user on all Sprint 09 tables.

-- 1. Enhance public.pay_by_link_intent for real 3DS / Pay-by-Link / Pre-Auth lifecycle
ALTER TABLE public.pay_by_link_intent
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(32) NOT NULL DEFAULT '3DS_CREDIT_CARD',
  ADD COLUMN IF NOT EXISTS intent_type VARCHAR(24) NOT NULL DEFAULT '3DS_PAYMENT',
  ADD COLUMN IF NOT EXISTS payment_token_ref VARCHAR(128),
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
  ADD COLUMN IF NOT EXISTS folio_window_id UUID REFERENCES public.folio_window(folio_window_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS webhook_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS captured_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS settled_entry_id UUID,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_pay_by_link_intent_idempotency
  ON public.pay_by_link_intent (tenant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pay_by_link_intent_res
  ON public.pay_by_link_intent (tenant_id, reservation_id, created_at DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_pay_by_link_webhook_status'
  ) THEN
    ALTER TABLE public.pay_by_link_intent
      ADD CONSTRAINT chk_pay_by_link_webhook_status
      CHECK (
        webhook_status IN (
          'CREATED',
          'LINK_SENT',
          'PENDING_PAYMENT',
          '3DS_CHALLENGE_PENDING',
          'AUTHORIZED',
          'PRE_AUTH_HELD',
          'CAPTURED',
          'PAID',
          'SETTLED',
          'FAILED',
          'DECLINED',
          'EXPIRED',
          'CANCELLED'
        )
      );
  END IF;
END $$;

-- 2. Enhance public.golden_profile & public.reservation_stay_occupant for Mobile Pre-Check-In
ALTER TABLE public.golden_profile
  ADD COLUMN IF NOT EXISTS id_document_ref TEXT,
  ADD COLUMN IF NOT EXISTS kvkk_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS kvkk_consent_at TIMESTAMPTZ;

ALTER TABLE public.reservation_stay_occupant
  ADD COLUMN IF NOT EXISTS pre_checkin_status VARCHAR(32),
  ADD COLUMN IF NOT EXISTS kvkk_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS kvkk_consent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS digital_signature_hash VARCHAR(128);

-- 3. Enhance public.credential_media_pass for Digital Key revocation audit
ALTER TABLE public.credential_media_pass
  ADD COLUMN IF NOT EXISTS revoked_reason VARCHAR(64),
  ADD COLUMN IF NOT EXISTS revoked_by_actor VARCHAR(128);

CREATE INDEX IF NOT EXISTS idx_credential_media_pass_stay_status
  ON public.credential_media_pass (tenant_id, stay_id, scope_1_door_status);

-- 4. Ensure app_user has DML grants on Sprint 09 tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE ON
      public.pay_by_link_intent,
      public.golden_profile,
      public.reservation_master,
      public.reservation_stay_occupant,
      public.physical_unit,
      public.hk_room_cleaning_task,
      public.credential_media_pass,
      public.folio_window,
      public.folio_ledger_entry,
      public.integration_transactional_outbox
    TO app_user;
  END IF;
END $$;
