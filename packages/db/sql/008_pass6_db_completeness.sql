-- =============================================================================
-- 008_pass6_db_completeness.sql
-- Fills the 3 genuine schema gaps identified by the Pass-6 Audit:
--   1. public.finance_department_budget_target (EXEC-01A Dept Budget & LY Actuals)
--   2. public.cmms_statutory_inspection_certificate (OPS-05-PM Elevator/Boiler Certs)
--   3. public.cmms_contractor_hakedis_claim (Engineering Contractor Progress Billing)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.finance_department_budget_target (
  budget_target_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  fiscal_year        SMALLINT NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::SMALLINT,
  fiscal_month       SMALLINT NOT NULL DEFAULT EXTRACT(MONTH FROM CURRENT_DATE)::SMALLINT,
  department_code    VARCHAR(32) NOT NULL,
  department_name    TEXT NOT NULL,
  budget_daily_try   NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  prior_year_try     NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, fiscal_year, fiscal_month, department_code)
);

CREATE INDEX IF NOT EXISTS idx_finance_department_budget_target_tenant_id
  ON public.finance_department_budget_target (tenant_id);

ALTER TABLE public.finance_department_budget_target ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_department_budget_target FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_finance_department_budget_target_tenant ON public.finance_department_budget_target;
CREATE POLICY rls_finance_department_budget_target_tenant ON public.finance_department_budget_target
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE TABLE IF NOT EXISTS public.cmms_statutory_inspection_certificate (
  certificate_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  asset_code         VARCHAR(48) NOT NULL,
  asset_name         TEXT NOT NULL,
  inspection_body    VARCHAR(128) NOT NULL DEFAULT 'MMO / Accredited Inspection Body',
  certificate_no     VARCHAR(64) NOT NULL,
  label_status       VARCHAR(32) NOT NULL DEFAULT 'GREEN_LABEL_VALID',
  valid_until_date   DATE NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, certificate_no)
);

CREATE INDEX IF NOT EXISTS idx_cmms_statutory_inspection_certificate_tenant_id
  ON public.cmms_statutory_inspection_certificate (tenant_id);

ALTER TABLE public.cmms_statutory_inspection_certificate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cmms_statutory_inspection_certificate FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cmms_statutory_inspection_certificate_tenant ON public.cmms_statutory_inspection_certificate;
CREATE POLICY rls_cmms_statutory_inspection_certificate_tenant ON public.cmms_statutory_inspection_certificate
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE TABLE IF NOT EXISTS public.cmms_contractor_hakedis_claim (
  hakedis_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  claim_code         VARCHAR(48) NOT NULL,
  contractor_name    TEXT NOT NULL,
  work_scope         TEXT NOT NULL,
  claimed_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  claim_status       VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  submitted_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, claim_code)
);

CREATE INDEX IF NOT EXISTS idx_cmms_contractor_hakedis_claim_tenant_id
  ON public.cmms_contractor_hakedis_claim (tenant_id);

ALTER TABLE public.cmms_contractor_hakedis_claim ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cmms_contractor_hakedis_claim FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cmms_contractor_hakedis_claim_tenant ON public.cmms_contractor_hakedis_claim;
CREATE POLICY rls_cmms_contractor_hakedis_claim_tenant ON public.cmms_contractor_hakedis_claim
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Fix genuine DDL default width bug: default 'NAMA_YAZILI_CIRO_EDILEMEZ' was 25 chars in a VARCHAR(24) column
ALTER TABLE public.promissory_senet_note
  ALTER COLUMN note_legal_form SET DEFAULT 'NAMA_YAZILI_NON_ENDORS';
