-- =============================================================================
-- Migration 043: Wave-15 Sprint 02 — Multi-VKN Fiscal Separation, Canonical
--                Folio Window Purpose & DB-Backed Revenue/Outlet GL Mapping
-- =============================================================================
-- Closes: O-P0-2, N-P0-1, N-P0-5, O-P1-4, O-P1-5, O-P2-12, N-P2-2
-- Forward-only, idempotent, non-destructive DDL.

-- 1. Partial unique index on public.legal_entity_vkn (tenant_id) WHERE entity_role = 'HOTEL_OPERATOR'
--    Guarantees every tenant has at most one deterministic primary hotel operator VKN.
CREATE UNIQUE INDEX IF NOT EXISTS uq_legal_entity_vkn_tenant_hotel_operator
  ON public.legal_entity_vkn (tenant_id)
  WHERE entity_role = 'HOTEL_OPERATOR';

-- 2. Backfill seller_vkn_id on existing Logo fiscal outbox rows before adding CHECK constraint.
UPDATE public.integration_transactional_outbox o
   SET seller_vkn_id = COALESCE(
     (
       SELECT v.vkn_id
         FROM public.legal_entity_vkn v
        WHERE v.tenant_id = o.tenant_id
          AND o.idempotency_key LIKE 'HOA_%'
          AND v.entity_role IN ('HOA', 'TIMESHARE_HOA')
        ORDER BY v.created_at ASC
        LIMIT 1
     ),
     (
       SELECT v.vkn_id
         FROM public.legal_entity_vkn v
        WHERE v.tenant_id = o.tenant_id
          AND v.entity_role = 'HOTEL_OPERATOR'
        ORDER BY v.created_at ASC
        LIMIT 1
     ),
     (
       SELECT v.vkn_id
         FROM public.legal_entity_vkn v
        WHERE v.tenant_id = o.tenant_id
        ORDER BY v.created_at ASC
        LIMIT 1
     )
   )
 WHERE o.seller_vkn_id IS NULL
   AND UPPER(o.target_system) IN (
     'LOGO_REST',
     'LOGO_REST_GL',
     'LOGO_MAHSUP',
     'LOGO_INVOICE',
     'LOGO_SALES_INVOICE',
     'LOGO_GIDER_PUSULASI',
     'LOGO_IRSALIYE',
     'LOGO_EADISYON'
   );

ALTER TABLE public.integration_transactional_outbox
  DROP CONSTRAINT IF EXISTS chk_outbox_fiscal_logo_requires_seller_vkn;

ALTER TABLE public.integration_transactional_outbox
  ADD CONSTRAINT chk_outbox_fiscal_logo_requires_seller_vkn
  CHECK (
    UPPER(target_system) NOT IN (
      'LOGO_REST',
      'LOGO_REST_GL',
      'LOGO_MAHSUP',
      'LOGO_INVOICE',
      'LOGO_SALES_INVOICE',
      'LOGO_GIDER_PUSULASI',
      'LOGO_IRSALIYE',
      'LOGO_EADISYON'
    )
    OR seller_vkn_id IS NOT NULL
  );

-- 3. Normalize public.folio_window.window_purpose to canonical enum & enforce CHECK constraint (N-P2-2)
UPDATE public.folio_window
   SET window_purpose = CASE
     WHEN UPPER(TRIM(window_purpose)) IN ('ACCOMMODATION', 'INCIDENTALS', 'SPA_CLINIC', 'CORPORATE', 'AGENCY', 'HOA')
       THEN UPPER(TRIM(window_purpose))
     WHEN UPPER(TRIM(window_purpose)) ~ '(SPA|CLINIC|MEDICAL|FTR|13L|THERMAL|WELLNESS)'
       THEN 'SPA_CLINIC'
     WHEN UPPER(TRIM(window_purpose)) ~ '(HOA|AIDAT|TIMESHARE|OWNER)'
       THEN 'HOA'
     WHEN UPPER(TRIM(window_purpose)) ~ '(AGENCY|OTA|TOUR)'
       THEN 'AGENCY'
     WHEN UPPER(TRIM(window_purpose)) ~ '(CORP|COMPANY|CITY_LEDGER|GROUP|PM_EVENT)'
       THEN 'CORPORATE'
     WHEN UPPER(TRIM(window_purpose)) ~ '(INCIDENTAL|EXTRA|POS|FNB|PERSONAL|OUTLET|WALK_IN|LATE_CHARGE|CUSTOM_SPLIT)'
       THEN 'INCIDENTALS'
     ELSE 'ACCOMMODATION'
   END
 WHERE window_purpose IS NULL
    OR window_purpose NOT IN ('ACCOMMODATION', 'INCIDENTALS', 'SPA_CLINIC', 'CORPORATE', 'AGENCY', 'HOA');

ALTER TABLE public.folio_window
  DROP CONSTRAINT IF EXISTS chk_folio_window_purpose_canonical;

ALTER TABLE public.folio_window
  ADD CONSTRAINT chk_folio_window_purpose_canonical
  CHECK (window_purpose IN ('ACCOMMODATION', 'INCIDENTALS', 'SPA_CLINIC', 'CORPORATE', 'AGENCY', 'HOA'));

-- 4. Deterministic priority & created_at ordering columns on public.folio_routing_rule (O-P1-4)
ALTER TABLE public.folio_routing_rule
  ADD COLUMN IF NOT EXISTS priority INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_folio_routing_rule_tenant_res_prio
  ON public.folio_routing_rule (tenant_id, reservation_id, priority ASC, created_at ASC);

-- 5. Explicit HOA seller_vkn_id attribution on public.hoa_gl_journal_entry (O-P0-2)
ALTER TABLE public.hoa_gl_journal_entry
  ADD COLUMN IF NOT EXISTS seller_vkn_id UUID REFERENCES public.legal_entity_vkn(vkn_id) ON DELETE SET NULL;

-- 6. DB-backed Revenue & POS Outlet GL Account mapping (O-P2-12)
ALTER TABLE public.profit_center_facility
  ADD COLUMN IF NOT EXISTS revenue_gl_account_code VARCHAR(32);

CREATE TABLE IF NOT EXISTS public.folio_revenue_gl_account (
  tenant_id                UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  mapping_scope            VARCHAR(16) NOT NULL CHECK (mapping_scope IN ('TRX_CODE', 'POS_OUTLET')),
  mapping_key              VARCHAR(64) NOT NULL,
  usali_schedule_code      VARCHAR(32) NOT NULL,
  logo_gl_account_code     VARCHAR(32) NOT NULL,
  tax_category_hint        VARCHAR(32),
  apply_accommodation_tax  BOOLEAN NOT NULL DEFAULT FALSE,
  is_active                BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, mapping_scope, mapping_key)
);

CREATE INDEX IF NOT EXISTS idx_folio_revenue_gl_account_tenant_active
  ON public.folio_revenue_gl_account (tenant_id, mapping_scope, is_active);

ALTER TABLE public.folio_revenue_gl_account ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folio_revenue_gl_account FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_folio_revenue_gl_account ON public.folio_revenue_gl_account;
CREATE POLICY tenant_isolation_folio_revenue_gl_account
  ON public.folio_revenue_gl_account
  USING (
    current_setting('app.current_tenant_id', true) IS NOT NULL
    AND current_setting('app.current_tenant_id', true) <> ''
    AND tenant_id = current_setting('app.current_tenant_id', true)::uuid
  )
  WITH CHECK (
    current_setting('app.current_tenant_id', true) IS NOT NULL
    AND current_setting('app.current_tenant_id', true) <> ''
    AND tenant_id = current_setting('app.current_tenant_id', true)::uuid
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.folio_revenue_gl_account TO app_user;
  END IF;
END $$;
