-- =============================================================================
-- 009_108_screens_schema_completeness.sql
-- Closes the final 8 genuine PostgreSQL schema gaps across all 108 ALPHA screens
-- (186 normalized tables total, 100% forced Tenant RLS):
--   1. public.fo_wakeup_call_and_trace             (PMS-17)
--   2. public.finance_petty_cash_voucher           (FIN-15)
--   3. public.finance_management_fee_accrual       (FIN-16)
--   4. public.sales_b2b_crm_opportunity            (SLS-01)
--   5. public.recreation_activity_and_babysitting_schedule (GX-05, GX-16)
--   6. public.cmms_ptw_fleet_and_grounds_log       (OPS-05-PTW, OPS-05-FLT, OPS-05-GRD)
--   7. public.wms_cycle_count_and_market_list      (WMS-12, WMS-13)
--   8. public.exec_sla_escalation_and_report_schedule (EXEC-07, EXEC-08, EXEC-13)
-- =============================================================================

-- 1. Front Office Wake-Up Calls, Guest Traces & Locator (PMS-17)
CREATE TABLE IF NOT EXISTS public.fo_wakeup_call_and_trace (
  trace_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  room_number         VARCHAR(24) NOT NULL,
  record_type         VARCHAR(24) NOT NULL DEFAULT 'WAKEUP_CALL',
  scheduled_for_ts    TIMESTAMPTZ NOT NULL DEFAULT now(),
  message_or_note     TEXT NOT NULL,
  delivery_status     VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fo_wakeup_call_and_trace_tenant_id ON public.fo_wakeup_call_and_trace (tenant_id);
ALTER TABLE public.fo_wakeup_call_and_trace ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fo_wakeup_call_and_trace FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_fo_wakeup_call_and_trace_tenant ON public.fo_wakeup_call_and_trace;
CREATE POLICY rls_fo_wakeup_call_and_trace_tenant ON public.fo_wakeup_call_and_trace
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 2. Property Petty Cash (Is Avansi) & Staff Expense Claims (FIN-15)
CREATE TABLE IF NOT EXISTS public.finance_petty_cash_voucher (
  voucher_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  voucher_no          VARCHAR(32) NOT NULL,
  custodian_name      TEXT NOT NULL,
  expense_category    VARCHAR(48) NOT NULL DEFAULT 'OPERATIONAL_MISC',
  amount_try          NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  voucher_date        DATE NOT NULL DEFAULT CURRENT_DATE,
  approval_status     VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, voucher_no)
);
CREATE INDEX IF NOT EXISTS idx_finance_petty_cash_voucher_tenant_id ON public.finance_petty_cash_voucher (tenant_id);
ALTER TABLE public.finance_petty_cash_voucher ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_petty_cash_voucher FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_finance_petty_cash_voucher_tenant ON public.finance_petty_cash_voucher;
CREATE POLICY rls_finance_petty_cash_voucher_tenant ON public.finance_petty_cash_voucher
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Management Contract Fee (Base / Incentive) & Owner Pack Accruals (FIN-16)
CREATE TABLE IF NOT EXISTS public.finance_management_fee_accrual (
  accrual_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  period_yyyymm       VARCHAR(7) NOT NULL,
  gross_revenue_try   NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  gop_amount_try      NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  base_fee_pct        NUMERIC(5,2) NOT NULL DEFAULT 3.00,
  incentive_fee_pct   NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  total_fee_try       NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  accrual_status      VARCHAR(24) NOT NULL DEFAULT 'CALCULATED',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, period_yyyymm)
);
CREATE INDEX IF NOT EXISTS idx_finance_management_fee_accrual_tenant_id ON public.finance_management_fee_accrual (tenant_id);
ALTER TABLE public.finance_management_fee_accrual ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_management_fee_accrual FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_finance_management_fee_accrual_tenant ON public.finance_management_fee_accrual;
CREATE POLICY rls_finance_management_fee_accrual_tenant ON public.finance_management_fee_accrual
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 4. B2B, Corporate & MICE Sales CRM Pipeline (SLS-01)
CREATE TABLE IF NOT EXISTS public.sales_b2b_crm_opportunity (
  opportunity_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  account_name        TEXT NOT NULL,
  segment_code        VARCHAR(24) NOT NULL DEFAULT 'MICE_CORP',
  pipeline_stage      VARCHAR(32) NOT NULL DEFAULT 'PROSPECT',
  estimated_value_try NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  expected_close_date DATE NOT NULL DEFAULT CURRENT_DATE,
  owner_sales_rep     TEXT NOT NULL DEFAULT 'UNASSIGNED',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sales_b2b_crm_opportunity_tenant_id ON public.sales_b2b_crm_opportunity (tenant_id);
ALTER TABLE public.sales_b2b_crm_opportunity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_b2b_crm_opportunity FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_sales_b2b_crm_opportunity_tenant ON public.sales_b2b_crm_opportunity;
CREATE POLICY rls_sales_b2b_crm_opportunity_tenant ON public.sales_b2b_crm_opportunity
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 5. Daily Entertainment Schedule & Vetted Babysitting Bookings (GX-05, GX-16)
CREATE TABLE IF NOT EXISTS public.recreation_activity_and_babysitting_schedule (
  schedule_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  schedule_type       VARCHAR(24) NOT NULL DEFAULT 'ENTERTAINMENT',
  activity_title      TEXT NOT NULL,
  venue_or_room       VARCHAR(64) NOT NULL,
  assigned_staff_name TEXT NOT NULL DEFAULT 'UNASSIGNED',
  event_date          DATE NOT NULL DEFAULT CURRENT_DATE,
  time_slot_label     VARCHAR(32) NOT NULL DEFAULT '10:00 - 11:00',
  capacity_or_pax     SMALLINT NOT NULL DEFAULT 10,
  booking_status      VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rec_activity_babysitting_tenant_id ON public.recreation_activity_and_babysitting_schedule (tenant_id);
ALTER TABLE public.recreation_activity_and_babysitting_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recreation_activity_and_babysitting_schedule FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_rec_activity_babysitting_tenant ON public.recreation_activity_and_babysitting_schedule;
CREATE POLICY rls_rec_activity_babysitting_tenant ON public.recreation_activity_and_babysitting_schedule
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 6. CMMS Permit-to-Work (PTW), Fleet Maintenance & Grounds/Pest-Control Log (OPS-05-PTW/FLT/GRD)
CREATE TABLE IF NOT EXISTS public.cmms_ptw_fleet_and_grounds_log (
  log_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  log_category        VARCHAR(24) NOT NULL DEFAULT 'PTW_PERMIT',
  subject_code        VARCHAR(48) NOT NULL,
  description         TEXT NOT NULL,
  contractor_or_tech  TEXT NOT NULL DEFAULT 'INTERNAL',
  scheduled_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  safety_status       VARCHAR(24) NOT NULL DEFAULT 'APPROVED',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cmms_ptw_fleet_grounds_tenant_id ON public.cmms_ptw_fleet_and_grounds_log (tenant_id);
ALTER TABLE public.cmms_ptw_fleet_and_grounds_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cmms_ptw_fleet_and_grounds_log FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_cmms_ptw_fleet_grounds_tenant ON public.cmms_ptw_fleet_and_grounds_log;
CREATE POLICY rls_cmms_ptw_fleet_grounds_tenant ON public.cmms_ptw_fleet_and_grounds_log
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 7. WMS Cycle-Count Stock-Take & Daily Fresh Perishables Market List (WMS-12, WMS-13)
CREATE TABLE IF NOT EXISTS public.wms_cycle_count_and_market_list (
  entry_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  entry_type          VARCHAR(24) NOT NULL DEFAULT 'MARKET_LIST',
  item_or_sku_name    TEXT NOT NULL,
  depot_or_kitchen    VARCHAR(48) NOT NULL DEFAULT 'MAIN_KITCHEN',
  expected_or_req_qty NUMERIC(12,3) NOT NULL DEFAULT 0,
  counted_qty         NUMERIC(12,3) NOT NULL DEFAULT 0,
  uom_code            VARCHAR(16) NOT NULL DEFAULT 'KG',
  entry_date          DATE NOT NULL DEFAULT CURRENT_DATE,
  entry_status        VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wms_cycle_count_market_tenant_id ON public.wms_cycle_count_and_market_list (tenant_id);
ALTER TABLE public.wms_cycle_count_and_market_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wms_cycle_count_and_market_list FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_wms_cycle_count_market_tenant ON public.wms_cycle_count_and_market_list;
CREATE POLICY rls_wms_cycle_count_market_tenant ON public.wms_cycle_count_and_market_list
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 8. Executive SLA Escalation Rules & Scheduled Report Jobs (EXEC-07, EXEC-08, EXEC-13)
CREATE TABLE IF NOT EXISTS public.exec_sla_escalation_and_report_schedule (
  rule_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  rule_category       VARCHAR(24) NOT NULL DEFAULT 'SLA_ESCALATION',
  rule_code           VARCHAR(48) NOT NULL,
  title               TEXT NOT NULL,
  target_role_code    VARCHAR(32) NOT NULL DEFAULT 'GM',
  threshold_or_cron   VARCHAR(64) NOT NULL DEFAULT '15m',
  is_active           BOOLEAN NOT NULL DEFAULT true,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, rule_code)
);
CREATE INDEX IF NOT EXISTS idx_exec_sla_report_schedule_tenant_id ON public.exec_sla_escalation_and_report_schedule (tenant_id);
ALTER TABLE public.exec_sla_escalation_and_report_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exec_sla_escalation_and_report_schedule FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_exec_sla_report_schedule_tenant ON public.exec_sla_escalation_and_report_schedule;
CREATE POLICY rls_exec_sla_report_schedule_tenant ON public.exec_sla_escalation_and_report_schedule
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
