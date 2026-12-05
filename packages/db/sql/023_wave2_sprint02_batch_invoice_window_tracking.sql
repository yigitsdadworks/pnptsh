-- Wave-2 Sprint 02: Per-window batch agency invoice tracking to prevent double-billing windows 2..N
ALTER TABLE public.folio_window
  ADD COLUMN IF NOT EXISTS e_document_invoice_id UUID NULL
  REFERENCES public.e_document_invoice(invoice_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_folio_window_e_document_invoice_id
  ON public.folio_window (tenant_id, e_document_invoice_id)
  WHERE e_document_invoice_id IS NOT NULL;
