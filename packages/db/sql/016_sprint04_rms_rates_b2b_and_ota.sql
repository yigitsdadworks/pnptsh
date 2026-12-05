-- ============================================================================
-- Panoptes Resort OS — Sprint 04: RMS Derived Rates, B2B Allotments & OTA Webhooks
-- File: 016_sprint04_rms_rates_b2b_and_ota.sql
-- ============================================================================

-- 1. Derived Rate Plan Inheritance FK + Index on public.rms_rate_plan
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_rms_rate_plan_parent_id'
      AND conrelid = 'public.rms_rate_plan'::regclass
  ) THEN
    ALTER TABLE public.rms_rate_plan
      ADD CONSTRAINT fk_rms_rate_plan_parent_id
      FOREIGN KEY (parent_rate_plan_id)
      REFERENCES public.rms_rate_plan(rate_plan_id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_rms_rate_plan_parent_id
  ON public.rms_rate_plan (tenant_id, parent_rate_plan_id)
  WHERE parent_rate_plan_id IS NOT NULL;

-- 2. B2B Allotment Stop-Sale & Contract Release Override Columns
ALTER TABLE public.b2b_allotment_daily_block
  ADD COLUMN IF NOT EXISTS stop_sell BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.b2b_tour_operator_contract
  ADD COLUMN IF NOT EXISTS stop_sell BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS release_days_override SMALLINT;

-- 3. Fast lookup index for OTA Create/Modify/Cancel by (tenant_id, channel_source_code, ota_booking_ref)
CREATE INDEX IF NOT EXISTS idx_reservation_master_ota_ref
  ON public.reservation_master (tenant_id, channel_source_code, ota_booking_ref)
  WHERE ota_booking_ref IS NOT NULL;

-- 4. OTA Webhook Idempotency & Replay-Protection Audit Table
CREATE TABLE IF NOT EXISTS public.ota_webhook_idempotency_log (
  delivery_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  channel_code VARCHAR(32) NOT NULL,
  external_reservation_id VARCHAR(64) NOT NULL,
  action VARCHAR(16) NOT NULL,
  idempotency_key VARCHAR(160) NOT NULL,
  signature_sha256 VARCHAR(128),
  reservation_id UUID REFERENCES public.reservation_master(reservation_id) ON DELETE SET NULL,
  response_status SMALLINT NOT NULL DEFAULT 200,
  response_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, channel_code, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_ota_webhook_idempotency_lookup
  ON public.ota_webhook_idempotency_log (tenant_id, channel_code, external_reservation_id, received_at DESC);

-- Enable & Force Tenant RLS on ota_webhook_idempotency_log
ALTER TABLE public.ota_webhook_idempotency_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ota_webhook_idempotency_log FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_ota_webhook_idempotency_log_tenant ON public.ota_webhook_idempotency_log;
CREATE POLICY rls_ota_webhook_idempotency_log_tenant
  ON public.ota_webhook_idempotency_log
  USING (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ota_webhook_idempotency_log TO app_user;
  END IF;
END $$;
