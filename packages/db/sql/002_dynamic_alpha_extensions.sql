-- ============================================================================
-- Panoptesh Alpha Dynamic Schema Extensions (002_dynamic_alpha_extensions.sql)
-- Adds the remaining 11 operational tables not yet present in the 154-table
-- canonical schema so every single module across Depts 01-20 is 100% backed
-- by normalized PostgreSQL 17.11 tables with forced tenant RLS and zero floats.
-- ============================================================================

-- 1. CMS / IPTV Guest Portal Content & Digital Compendium (CMS-01)
CREATE TABLE IF NOT EXISTS public.cms_iptv_content_item (
  content_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  channel_code VARCHAR(32) NOT NULL,
  title TEXT NOT NULL,
  locale_code VARCHAR(8) NOT NULL DEFAULT 'tr',
  content_type VARCHAR(32) NOT NULL DEFAULT 'COMPENDIUM',
  publish_status VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  target_segment VARCHAR(48) NOT NULL DEFAULT 'ALL_GUESTS',
  body_summary TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cms_iptv_content_item_tenant ON public.cms_iptv_content_item(tenant_id);

-- 2. Self Check-In Kiosk Fleet & Peripheral Telemetry (KSK-01)
CREATE TABLE IF NOT EXISTS public.kiosk_terminal_fleet (
  kiosk_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  terminal_code VARCHAR(32) NOT NULL,
  location_label TEXT NOT NULL,
  online_status VARCHAR(24) NOT NULL DEFAULT 'ONLINE',
  key_card_stock INTEGER NOT NULL DEFAULT 100,
  passport_scanner_state VARCHAR(24) NOT NULL DEFAULT 'READY',
  pos_pinpad_state VARCHAR(24) NOT NULL DEFAULT 'READY',
  checkins_today INTEGER NOT NULL DEFAULT 0,
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, terminal_code)
);
CREATE INDEX IF NOT EXISTS idx_kiosk_terminal_fleet_tenant ON public.kiosk_terminal_fleet(tenant_id);

-- 3. HR Recruitment ATS Pipeline & Candidate Onboarding (HR-08)
CREATE TABLE IF NOT EXISTS public.hr_recruitment_candidate (
  candidate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  position_title TEXT NOT NULL,
  department_code VARCHAR(32) NOT NULL,
  pipeline_stage VARCHAR(32) NOT NULL DEFAULT 'SCREENING',
  expected_salary_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  source_channel VARCHAR(32) NOT NULL DEFAULT 'DIRECT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_hr_recruitment_candidate_tenant ON public.hr_recruitment_candidate(tenant_id);

-- 4. HR Salary Advances, BES & Court Garnishments / Icra (HR-04)
CREATE TABLE IF NOT EXISTS public.hr_payroll_advance_garnishment (
  record_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  record_type VARCHAR(32) NOT NULL DEFAULT 'SALARY_ADVANCE',
  amount_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  installment_count SMALLINT NOT NULL DEFAULT 1,
  deduction_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  reference_no VARCHAR(48),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_hr_payroll_advance_garnishment_tenant ON public.hr_payroll_advance_garnishment(tenant_id);

-- 5. HR Termination & Multi-Department Exit Clearance (HR-12)
CREATE TABLE IF NOT EXISTS public.hr_exit_clearance_record (
  clearance_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  department_code VARCHAR(32) NOT NULL,
  exit_date DATE NOT NULL DEFAULT CURRENT_DATE,
  sgk_exit_code VARCHAR(16) NOT NULL DEFAULT '03',
  it_access_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  lojman_key_returned BOOLEAN NOT NULL DEFAULT FALSE,
  clearance_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_hr_exit_clearance_record_tenant ON public.hr_exit_clearance_record(tenant_id);

-- 6. CRM Loyalty Program Members, Tiers & Points Ledger (MKT-02)
CREATE TABLE IF NOT EXISTS public.crm_loyalty_member_tier (
  member_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  member_code VARCHAR(32) NOT NULL,
  guest_name TEXT NOT NULL,
  tier_level VARCHAR(24) NOT NULL DEFAULT 'SILVER',
  points_balance INTEGER NOT NULL DEFAULT 0,
  lifetime_stays INTEGER NOT NULL DEFAULT 0,
  lifetime_spend_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, member_code)
);
CREATE INDEX IF NOT EXISTS idx_crm_loyalty_member_tier_tenant ON public.crm_loyalty_member_tier(tenant_id);

-- 7. CRM CDP Guest 360 & RFM Cohort Segments (MKT-01)
CREATE TABLE IF NOT EXISTS public.crm_cdp_rfm_segment (
  segment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  segment_code VARCHAR(32) NOT NULL,
  segment_name TEXT NOT NULL,
  rfm_rule TEXT NOT NULL,
  member_count INTEGER NOT NULL DEFAULT 0,
  avg_ltv_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  iys_opt_in_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, segment_code)
);
CREATE INDEX IF NOT EXISTS idx_crm_cdp_rfm_segment_tenant ON public.crm_cdp_rfm_segment(tenant_id);

-- 8. Marketing Promo Codes, Corporate Access Codes & Flash Sales (WEB-02)
CREATE TABLE IF NOT EXISTS public.mkt_promo_code_campaign (
  promo_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  promo_code VARCHAR(32) NOT NULL,
  campaign_name TEXT NOT NULL,
  discount_type VARCHAR(16) NOT NULL DEFAULT 'PERCENT',
  discount_value NUMERIC(10,2) NOT NULL DEFAULT 0.00,
  valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_to DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '90 days')::date,
  usage_count INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 500,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (tenant_id, promo_code)
);
CREATE INDEX IF NOT EXISTS idx_mkt_promo_code_campaign_tenant ON public.mkt_promo_code_campaign(tenant_id);

-- 9. Spa Health Intake, Contraindications & KVKK Consent (SPA-09)
CREATE TABLE IF NOT EXISTS public.spa_health_intake_form (
  intake_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  unit_number VARCHAR(16),
  contraindication_flags TEXT NOT NULL DEFAULT 'NONE',
  thermal_clearance_status VARCHAR(24) NOT NULL DEFAULT 'CLEARED',
  kvkk_signed BOOLEAN NOT NULL DEFAULT TRUE,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_spa_health_intake_form_tenant ON public.spa_health_intake_form(tenant_id);

-- 10. Spa Thermal Equipment & Hydrotherapy Maintenance (SPA-12)
CREATE TABLE IF NOT EXISTS public.spa_equipment_maintenance_log (
  equipment_log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  equipment_code VARCHAR(32) NOT NULL,
  equipment_name TEXT NOT NULL,
  zone_name VARCHAR(48) NOT NULL DEFAULT 'THERMAL_MAIN',
  operational_status VARCHAR(24) NOT NULL DEFAULT 'OPERATIONAL',
  next_service_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days')::date,
  technician_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_spa_equipment_maintenance_log_tenant ON public.spa_equipment_maintenance_log(tenant_id);

-- 11. Direct Web Booking Engine (IBE) Configurations & Funnel Rules (WEB-01 / WEB-03)
CREATE TABLE IF NOT EXISTS public.web_booking_engine_config (
  config_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  channel_name TEXT NOT NULL,
  currency_code VARCHAR(8) NOT NULL DEFAULT 'TRY',
  min_stay_nights SMALLINT NOT NULL DEFAULT 1,
  instant_confirm_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  abandonment_recovery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  conversion_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_web_booking_engine_config_tenant ON public.web_booking_engine_config(tenant_id);

-- ============================================================================
-- Enable & Force Tenant Row-Level Security (RLS) on all 11 extension tables
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cms_iptv_content_item',
    'kiosk_terminal_fleet',
    'hr_recruitment_candidate',
    'hr_payroll_advance_garnishment',
    'hr_exit_clearance_record',
    'crm_loyalty_member_tier',
    'crm_cdp_rfm_segment',
    'mkt_promo_code_campaign',
    'spa_health_intake_form',
    'spa_equipment_maintenance_log',
    'web_booking_engine_config'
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
