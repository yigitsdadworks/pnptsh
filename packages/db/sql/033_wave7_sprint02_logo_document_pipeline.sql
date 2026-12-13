-- =============================================================================
-- Migration 033: Wave-7 Sprint 02 — Logo Sole-Issuer Document Pipeline (D7)
-- =============================================================================
-- Owner Decision D7 (2026-12-14): Logo ERP is the sole issuer of every legally
-- binding invoice and accounting document (e-Fatura, e-Arsiv, e-Adisyon, return,
-- kur farki). The PMS never invents GIB invoice numbers or ETTNs.
-- =============================================================================

-- 1. Make legal-identity columns nullable and fix already_sent_to_gib default
ALTER TABLE public.e_document_invoice ALTER COLUMN gib_invoice_number DROP NOT NULL;
ALTER TABLE public.e_document_invoice ALTER COLUMN gib_ettn_uuid DROP NOT NULL;
ALTER TABLE public.e_document_invoice ALTER COLUMN already_sent_to_gib SET DEFAULT FALSE;

-- 2. Add status-evidence columns for recording Logo issuance / rejection
ALTER TABLE public.e_document_invoice ADD COLUMN IF NOT EXISTS logo_status_evidence_ref VARCHAR(200);
ALTER TABLE public.e_document_invoice ADD COLUMN IF NOT EXISTS logo_status_updated_at TIMESTAMPTZ;
ALTER TABLE public.e_document_invoice ADD COLUMN IF NOT EXISTS logo_status_updated_by UUID;

-- 3. Normalize existing logo_sync_status values to the new state set (in order)
UPDATE public.e_document_invoice
   SET logo_sync_status = 'NOT_APPLICABLE'
 WHERE document_type = 'PROFORMA'
   AND logo_sync_status <> 'NOT_APPLICABLE';

UPDATE public.e_document_invoice
   SET logo_sync_status = 'QUEUED'
 WHERE logo_sync_status IN ('PENDING', 'PENDING_EXPORT');

UPDATE public.e_document_invoice
   SET logo_sync_status = 'SENT_TO_LOGO'
 WHERE logo_sync_status = 'SYNCED';

UPDATE public.e_document_invoice
   SET logo_sync_status = 'REJECTED'
 WHERE logo_sync_status = 'FAILED';

DO $$
DECLARE
  v_unknown_count INTEGER;
BEGIN
  SELECT COUNT(*)::int
    INTO v_unknown_count
    FROM public.e_document_invoice
   WHERE logo_sync_status NOT IN ('NOT_APPLICABLE', 'QUEUED', 'SENT_TO_LOGO', 'ISSUED', 'REJECTED');

  IF v_unknown_count > 0 THEN
    RAISE EXCEPTION 'LOGO_SYNC_STATUS_UNKNOWN_VALUES_PRESENT';
  END IF;
END $$;

-- 4. Set default logo_sync_status to QUEUED
ALTER TABLE public.e_document_invoice ALTER COLUMN logo_sync_status SET DEFAULT 'QUEUED';

-- 5. Enforce logo_sync_status state machine & ISSUED legal-identity invariant
-- State meanings:
--   NOT_APPLICABLE : Proforma. Not a legal document; never sent to Logo.
--   QUEUED         : The invoice row exists and a LOGO_SALES_INVOICE outbox row is enqueued.
--   SENT_TO_LOGO   : Logo accepted the sales document and returned a positive LOGICALREF.
--   ISSUED         : Logo issued the legal document. The GIB number and ETTN are recorded.
--   REJECTED       : Logo or GIB rejected the document. The reason is in logo_status_evidence_ref.
ALTER TABLE public.e_document_invoice
  DROP CONSTRAINT IF EXISTS chk_e_document_invoice_logo_sync_status;
ALTER TABLE public.e_document_invoice
  ADD CONSTRAINT chk_e_document_invoice_logo_sync_status
  CHECK (logo_sync_status IN ('NOT_APPLICABLE', 'QUEUED', 'SENT_TO_LOGO', 'ISSUED', 'REJECTED'));

ALTER TABLE public.e_document_invoice
  DROP CONSTRAINT IF EXISTS chk_e_document_invoice_issued_has_gib_identity;
ALTER TABLE public.e_document_invoice
  ADD CONSTRAINT chk_e_document_invoice_issued_has_gib_identity
  CHECK (
    logo_sync_status <> 'ISSUED'
    OR (gib_invoice_number IS NOT NULL AND gib_ettn_uuid IS NOT NULL AND already_sent_to_gib)
  );

-- 6. Create public.logo_service_card_map (PMS trx_code -> Logo service card)
CREATE TABLE IF NOT EXISTS public.logo_service_card_map (
  tenant_id UUID NOT NULL,
  trx_code VARCHAR(24) NOT NULL,
  logo_service_code VARCHAR(32) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, trx_code)
);

ALTER TABLE public.logo_service_card_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logo_service_card_map FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_logo_service_card_map_tenant ON public.logo_service_card_map;
CREATE POLICY rls_logo_service_card_map_tenant
  ON public.logo_service_card_map
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- App User Role Grants
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.logo_service_card_map TO app_user;
  END IF;
END $$;
