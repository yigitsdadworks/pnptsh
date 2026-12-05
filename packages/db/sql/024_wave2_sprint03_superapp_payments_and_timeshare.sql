-- Wave-2 Sprint 03: SuperApp Payments, Express Checkout, and Timeshare HOA Integrity
-- 1. Allow PENDING_VERIFICATION / VERIFIED / BANK_CONFIRMED on public.pay_by_link_intent
-- 2. Track mahsup_settlement_status & mahsup_settled_at on public.rental_pool_consignment_payout
-- 3. Track assembly_session_id + index (tenant_id, assembly_session_id, proxy_holder_profile_id)
--    on public.hoa_general_assembly_proxy_vote for KMK Art. 31 5% proxy cap live PG counting.

ALTER TABLE public.pay_by_link_intent
  DROP CONSTRAINT IF EXISTS chk_pay_by_link_webhook_status;

ALTER TABLE public.pay_by_link_intent
  ADD CONSTRAINT chk_pay_by_link_webhook_status
  CHECK (webhook_status::text = ANY (ARRAY[
    'CREATED',
    'LINK_SENT',
    'PENDING_PAYMENT',
    'PENDING_VERIFICATION',
    '3DS_CHALLENGE_PENDING',
    'AUTHORIZED',
    'VERIFIED',
    'BANK_CONFIRMED',
    'PRE_AUTH_HELD',
    'CAPTURED',
    'PAID',
    'SETTLED',
    'FAILED',
    'DECLINED',
    'EXPIRED',
    'CANCELLED'
  ]::text[]));

ALTER TABLE public.rental_pool_consignment_payout
  ADD COLUMN IF NOT EXISTS mahsup_settlement_status VARCHAR(24) NOT NULL DEFAULT 'UNSETTLED',
  ADD COLUMN IF NOT EXISTS mahsup_settled_at TIMESTAMPTZ NULL;

ALTER TABLE public.rental_pool_consignment_payout
  DROP CONSTRAINT IF EXISTS chk_rental_pool_mahsup_status;

ALTER TABLE public.rental_pool_consignment_payout
  ADD CONSTRAINT chk_rental_pool_mahsup_status
  CHECK (mahsup_settlement_status IN ('UNSETTLED', 'SETTLED'));

CREATE INDEX IF NOT EXISTS idx_rental_pool_payout_unsettled
  ON public.rental_pool_consignment_payout (tenant_id, ts_contract_id, mahsup_settlement_status);

ALTER TABLE public.hoa_general_assembly_proxy_vote
  ADD COLUMN IF NOT EXISTS assembly_session_id VARCHAR(64) NULL;

CREATE INDEX IF NOT EXISTS idx_hoa_proxy_vote_session_holder
  ON public.hoa_general_assembly_proxy_vote (tenant_id, assembly_session_id, proxy_holder_profile_id)
  WHERE proxy_holder_profile_id IS NOT NULL;

ALTER TABLE public.reservation_stay_occupant
  ALTER COLUMN pre_checkin_status TYPE VARCHAR(48);
