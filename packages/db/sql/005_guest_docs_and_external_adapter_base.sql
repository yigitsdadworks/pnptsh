-- ============================================================================
-- Panoptesh Guest Document Attachments & External Adapter Base (005_guest_docs_and_external_adapter_base.sql)
-- Adds:
--   1. public.guest_document_attachment (passport/TCKN scans & signed reg cards)
--   2. External dispatch status/reference columns on reservation_stay_occupant & payment_card_preauth
--   3. Forced Tenant RLS on public.guest_document_attachment
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.guest_document_attachment (
  attachment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.golden_profile(profile_id) ON DELETE CASCADE,
  reservation_id UUID REFERENCES public.reservation_master(reservation_id) ON DELETE CASCADE,
  document_type VARCHAR(32) NOT NULL DEFAULT 'PASSPORT_SCAN',
  file_name TEXT NOT NULL,
  mime_type VARCHAR(64) NOT NULL DEFAULT 'application/pdf',
  storage_uri TEXT NOT NULL,
  sha256_checksum CHAR(64),
  signed_by_guest BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guest_document_attachment_tenant_res ON public.guest_document_attachment(tenant_id, reservation_id);
CREATE INDEX IF NOT EXISTS idx_guest_document_attachment_tenant_prof ON public.guest_document_attachment(tenant_id, profile_id);

-- Add external wire reference tracking columns to payment_card_preauth
ALTER TABLE public.payment_card_preauth
  ADD COLUMN IF NOT EXISTS gateway_provider VARCHAR(32),
  ADD COLUMN IF NOT EXISTS gateway_trx_ref VARCHAR(64);

-- Enable & Force Tenant RLS on public.guest_document_attachment
ALTER TABLE public.guest_document_attachment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_document_attachment FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_guest_document_attachment_tenant ON public.guest_document_attachment;
CREATE POLICY rls_guest_document_attachment_tenant ON public.guest_document_attachment
  USING (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid);
