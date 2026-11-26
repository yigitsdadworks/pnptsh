-- ============================================================================
-- Panoptesh Internal PMS Operations Completeness (004_internal_pms_operations_completeness.sql)
-- Adds 4 RLS-protected operational tables + outbox rendering columns:
--   1. public.fx_daily_exchange_rate
--   2. public.rms_board_basis_supplement
--   3. public.ota_sync_audit_log
--   4. public.payment_card_preauth
--   5. ALTER public.outbound_iys_message_dispatch_log (rendered_subject, rendered_body, delivery_status)
-- ============================================================================

-- 1. Multi-Currency Daily Exchange Rates (TCMB / Hotel Desk)
CREATE TABLE IF NOT EXISTS public.fx_daily_exchange_rate (
  fx_rate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  rate_date DATE NOT NULL,
  currency_code CHAR(3) NOT NULL,
  buy_rate_try NUMERIC(18,6) NOT NULL,
  sell_rate_try NUMERIC(18,6) NOT NULL,
  source_code VARCHAR(32) NOT NULL DEFAULT 'HOTEL_DESK',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, rate_date, currency_code)
);
CREATE INDEX IF NOT EXISTS idx_fx_daily_exchange_rate_tenant_date ON public.fx_daily_exchange_rate(tenant_id, rate_date DESC);

-- 2. Board Basis / Meal Plan Nightly Supplement Pricing (RO, BB, HB, FB, AI)
CREATE TABLE IF NOT EXISTS public.rms_board_basis_supplement (
  supplement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  board_basis_code VARCHAR(8) NOT NULL,
  board_basis_name TEXT NOT NULL,
  adult_supplement_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  child_supplement_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, board_basis_code)
);
CREATE INDEX IF NOT EXISTS idx_rms_board_basis_supplement_tenant ON public.rms_board_basis_supplement(tenant_id);

-- 3. OTA Sync & Webhook Audit Log
CREATE TABLE IF NOT EXISTS public.ota_sync_audit_log (
  sync_log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  channel_code VARCHAR(32) NOT NULL,
  sync_direction VARCHAR(16) NOT NULL,
  operation_type VARCHAR(32) NOT NULL,
  http_status SMALLINT,
  sync_status VARCHAR(24) NOT NULL DEFAULT 'SUCCESS',
  reference_code VARCHAR(64),
  payload_jsonb JSONB,
  error_message TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ota_sync_audit_log_tenant_ts ON public.ota_sync_audit_log(tenant_id, occurred_at DESC);

-- 4. Payment Card Pre-Authorization & Deposit Schedule
CREATE TABLE IF NOT EXISTS public.payment_card_preauth (
  preauth_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  reservation_id UUID REFERENCES public.reservation_master(reservation_id) ON DELETE CASCADE,
  masked_pan VARCHAR(24) NOT NULL,
  card_brand VARCHAR(16) NOT NULL DEFAULT 'VISA',
  auth_code VARCHAR(32),
  amount_try NUMERIC(18,2) NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'TRY',
  preauth_status VARCHAR(24) NOT NULL DEFAULT 'AUTHORIZED',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_card_preauth_tenant_res ON public.payment_card_preauth(tenant_id, reservation_id);

-- 5. Add rendered email/SMS content & delivery status to outbound_iys_message_dispatch_log
ALTER TABLE public.outbound_iys_message_dispatch_log
  ADD COLUMN IF NOT EXISTS template_code VARCHAR(32),
  ADD COLUMN IF NOT EXISTS rendered_subject TEXT,
  ADD COLUMN IF NOT EXISTS rendered_body TEXT,
  ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(24) NOT NULL DEFAULT 'QUEUED';

-- Enable & Force Tenant RLS on the 4 new tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'fx_daily_exchange_rate',
    'rms_board_basis_supplement',
    'ota_sync_audit_log',
    'payment_card_preauth'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS rls_%s_tenant ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY rls_%s_tenant ON public.%I USING (tenant_id = (NULLIF(current_setting(''app.current_tenant_id'', true), ''''))::uuid) WITH CHECK (tenant_id = (NULLIF(current_setting(''app.current_tenant_id'', true), ''''))::uuid);',
      tbl,
      tbl
    );
  END LOOP;
END $$;
