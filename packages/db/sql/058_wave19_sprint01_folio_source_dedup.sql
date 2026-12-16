-- ============================================================================
-- Migration 058: Wave-19 Sprint 01 — Cross-App Folio Source Dedup Key
-- Target: PostgreSQL 17.11
-- ============================================================================
-- Closes: P0-1 / P0-2 (source-level idempotency key spanning POS, PWA minibar,
--         SuperApp and portal on receivable debit legs).
-- Greenfield: clean VALID constraints, no legacy backfill. Idempotent DDL.
-- ============================================================================

ALTER TABLE public.folio_ledger_entry
  ADD COLUMN IF NOT EXISTS source_app TEXT,
  ADD COLUMN IF NOT EXISTS source_ref TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_ledger_entry_source_debit
  ON public.folio_ledger_entry (tenant_id, source_app, source_ref)
  WHERE source_ref IS NOT NULL
    AND TRIM(entry_direction) = 'D'
    AND transaction_group = 'RECEIVABLE';
