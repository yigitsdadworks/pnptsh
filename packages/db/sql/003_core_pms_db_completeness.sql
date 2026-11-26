-- ============================================================================
-- Panoptesh Core PMS DB Completeness Migration (003_core_pms_db_completeness.sql)
-- Non-destructive forward-only ALTER TABLE + 2 RLS-protected tables closing
-- all 7 verified DB-side schema gaps across Core PMS, Folio, OTA, HK/CMMS,
-- Property Settings, Integration Credentials, and Guest Message Templates.
-- ============================================================================

-- 1. public.reservation_master — complete booking, pricing, guarantee & cancellation fields
ALTER TABLE public.reservation_master
  ADD COLUMN IF NOT EXISTS adult_count SMALLINT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS child_count SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS child_ages_months SMALLINT[] NOT NULL DEFAULT '{}'::smallint[],
  ADD COLUMN IF NOT EXISTS board_basis_code VARCHAR(8) NOT NULL DEFAULT 'BB',
  ADD COLUMN IF NOT EXISTS agreed_total_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS agreed_nightly_breakdown_jsonb JSONB,
  ADD COLUMN IF NOT EXISTS payment_guarantee_method VARCHAR(32) NOT NULL DEFAULT 'PAY_AT_HOTEL',
  ADD COLUMN IF NOT EXISTS special_requests TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancellation_penalty_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ota_booking_ref VARCHAR(64);

-- 2. public.folio_ledger_entry — human-readable description, reference no & audit actor
ALTER TABLE public.folio_ledger_entry
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS reference_no VARCHAR(64),
  ADD COLUMN IF NOT EXISTS posted_by_user_id UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL;

-- 3. public.channel_manager_connection — real OTA property ID, protocol & encrypted credentials
ALTER TABLE public.channel_manager_connection
  ADD COLUMN IF NOT EXISTS external_hotel_id VARCHAR(64),
  ADD COLUMN IF NOT EXISTS sync_protocol VARCHAR(32) NOT NULL DEFAULT 'OTA_XML_2015B',
  ADD COLUMN IF NOT EXISTS api_key_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS webhook_signing_secret TEXT;

-- 4. public.resort_tenant_campus — hotel property profile & operational policies
ALTER TABLE public.resort_tenant_campus
  ADD COLUMN IF NOT EXISTS property_address TEXT,
  ADD COLUMN IF NOT EXISTS city VARCHAR(64),
  ADD COLUMN IF NOT EXISTS country_iso2 CHAR(2) NOT NULL DEFAULT 'TR',
  ADD COLUMN IF NOT EXISTS phone VARCHAR(32),
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS timezone VARCHAR(48) NOT NULL DEFAULT 'Europe/Istanbul',
  ADD COLUMN IF NOT EXISTS default_checkin_time TIME NOT NULL DEFAULT '14:00:00',
  ADD COLUMN IF NOT EXISTS default_checkout_time TIME NOT NULL DEFAULT '12:00:00';

-- 5. public.cmms_engineering_work_order & public.hk_room_cleaning_task — issue/resolution notes & timestamps
ALTER TABLE public.cmms_engineering_work_order
  ADD COLUMN IF NOT EXISTS issue_description TEXT,
  ADD COLUMN IF NOT EXISTS resolution_notes TEXT,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

ALTER TABLE public.hk_room_cleaning_task
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS inspection_failed_reason TEXT;

-- 6. public.system_integration_credential — encrypted per-tenant partner secrets (KBS, GIB, VPOS, OTA, SMS)
CREATE TABLE IF NOT EXISTS public.system_integration_credential (
  credential_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  integration_code VARCHAR(32) NOT NULL,
  provider_name TEXT NOT NULL,
  environment_mode VARCHAR(16) NOT NULL DEFAULT 'SANDBOX',
  endpoint_url TEXT,
  account_or_merchant_id VARCHAR(64),
  secret_encrypted TEXT,
  connection_status VARCHAR(24) NOT NULL DEFAULT 'UNCONFIGURED',
  last_tested_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, integration_code)
);
CREATE INDEX IF NOT EXISTS idx_system_integration_credential_tenant ON public.system_integration_credential(tenant_id);

-- 7. public.guest_message_template — editable multi-language confirmation/cancellation/pre-arrival templates
CREATE TABLE IF NOT EXISTS public.guest_message_template (
  template_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  template_code VARCHAR(32) NOT NULL,
  locale_code VARCHAR(8) NOT NULL DEFAULT 'tr',
  channel_type VARCHAR(16) NOT NULL DEFAULT 'EMAIL',
  subject_line TEXT NOT NULL,
  body_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, template_code, locale_code, channel_type)
);
CREATE INDEX IF NOT EXISTS idx_guest_message_template_tenant ON public.guest_message_template(tenant_id);

-- Enable & Force Tenant RLS on the 2 new tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['system_integration_credential', 'guest_message_template']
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
