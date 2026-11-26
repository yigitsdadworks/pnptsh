-- ============================================================================
-- Migration 010: Batch 1–4 Domain Integrity Hardening
-- Enforces distinct parties on Tapu transfers and Kids Club custody sessions,
-- and removes any earlier synthetic *-AUTO-* placeholder rows.
-- ============================================================================

-- 1. Remove any self-referential test rows before applying CHECK constraints
DELETE FROM public.ts_tapu_transfer_dossier
 WHERE seller_profile_id = buyer_profile_id;

DELETE FROM public.kids_club_custody_session
 WHERE child_profile_id = drop_off_guardian_id;

-- 2. Enforce distinct seller & buyer on Tapu transfer dossiers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_tapu_transfer_distinct_parties'
  ) THEN
    ALTER TABLE public.ts_tapu_transfer_dossier
      ADD CONSTRAINT chk_tapu_transfer_distinct_parties
      CHECK (seller_profile_id <> buyer_profile_id);
  END IF;
END $$;

-- 3. Enforce distinct child & guardian on Kids Club custody sessions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_kids_club_distinct_child_guardian'
  ) THEN
    ALTER TABLE public.kids_club_custody_session
      ADD CONSTRAINT chk_kids_club_distinct_child_guardian
      CHECK (child_profile_id <> drop_off_guardian_id);
  END IF;
END $$;

-- 4. Clean up any synthetic *-AUTO-* placeholder rows from earlier runs
DELETE FROM public.wms_purchase_order WHERE po_number LIKE '%AUTO%';
DELETE FROM public.culinary_recipe_bom_header WHERE recipe_code LIKE '%AUTO%';
DELETE FROM public.b2b_tour_operator_contract WHERE contract_code LIKE '%AUTO%';
DELETE FROM public.wms_sku_master WHERE sku_code LIKE '%AUTO%';
DELETE FROM public.rms_rate_plan WHERE rate_plan_code LIKE '%AUTO%';
DELETE FROM public.timeshare_deed_contract WHERE contract_no LIKE '%AUTO%';
DELETE FROM public.e_document_invoice WHERE gib_invoice_number LIKE '%AUTO%';
