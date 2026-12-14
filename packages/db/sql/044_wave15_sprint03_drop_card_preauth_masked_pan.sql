-- =============================================================================
-- Migration 044: Wave-15 Sprint 03 — Drop masked_pan from payment_card_preauth
-- =============================================================================
-- Closes: O-P2-6 (Decision D3 — zero payment card data stored in the system)
-- Forward-only, idempotent, non-destructive DDL.

ALTER TABLE public.payment_card_preauth
  DROP COLUMN IF EXISTS masked_pan;
