-- =============================================================================
-- Migration 056 (Step 059): Wave-18 Sprint 04
--   O-P2-5: Widen uq_folio_ledger_entry_night_audit_stay_comp to include
--   (logo_gl_account_code, kdv_rate_pct) so two distinct package components
--   sharing a trx_code with different GL/KDV never cause a false unique-key
--   collision during Night Audit, while duplicate identical room-night
--   receivable postings remain strictly blocked.
-- =============================================================================

DROP INDEX IF EXISTS public.uq_folio_ledger_entry_night_audit_stay_comp;

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_ledger_entry_night_audit_stay_comp
  ON public.folio_ledger_entry (
    tenant_id,
    business_date,
    reference_no,
    trx_code,
    logo_gl_account_code,
    kdv_rate_pct
  )
  WHERE reference_no LIKE 'NA:%'
    AND TRIM(entry_direction) = 'D'
    AND transaction_group = 'RECEIVABLE';
