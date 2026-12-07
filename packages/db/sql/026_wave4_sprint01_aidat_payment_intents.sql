-- Wave-4 Sprint 01: Support Owner Aidat EFT/Card Payment Intents on public.pay_by_link_intent
-- Allows owner Aidat payment intents (linked by ts_contract_id / owner_profile_id without requiring reservation_id)
-- and adds lookup indexes for subject-scoped token ownership verification.

ALTER TABLE public.pay_by_link_intent
  ALTER COLUMN reservation_id DROP NOT NULL;

ALTER TABLE public.pay_by_link_intent
  ADD COLUMN IF NOT EXISTS ts_contract_id UUID NULL REFERENCES public.timeshare_deed_contract(ts_contract_id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS owner_profile_id UUID NULL REFERENCES public.golden_profile(profile_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_pay_by_link_intent_owner_contract
  ON public.pay_by_link_intent (tenant_id, ts_contract_id, created_at DESC)
  WHERE ts_contract_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pay_by_link_intent_owner_profile
  ON public.pay_by_link_intent (tenant_id, owner_profile_id, created_at DESC)
  WHERE owner_profile_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pay_by_link_intent_token_ref
  ON public.pay_by_link_intent (tenant_id, payment_token_ref)
  WHERE payment_token_ref IS NOT NULL;
