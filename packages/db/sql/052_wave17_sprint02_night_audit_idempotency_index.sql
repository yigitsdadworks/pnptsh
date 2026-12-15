-- =============================================================================
-- Migration 052 (Step 055): Wave-17 Sprint 02
--   1. O-P1-5: Partial unique index on Night Audit room-night receivable rows
--      so concurrent Night Audit chunks/workers can NEVER double-post a room night.
--   2. N-P0-2: Additive Logo ERP write-back columns on public.ts_refund_payable
--      for LOGO_GIDER_PUSULASI logicalRef & issued gider_pusulasi_number, with
--      narrow append-only trigger allowing ONLY Logo write-back while preserving
--      strict immutability on all financial & statutory columns.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_ledger_entry_night_audit_stay_comp
  ON public.folio_ledger_entry (tenant_id, business_date, reference_no, trx_code)
  WHERE reference_no LIKE 'NA:%'
    AND TRIM(entry_direction) = 'D'
    AND transaction_group = 'RECEIVABLE';

ALTER TABLE public.ts_refund_payable
  ADD COLUMN IF NOT EXISTS logo_logical_ref INTEGER;

ALTER TABLE public.ts_refund_payable
  ADD COLUMN IF NOT EXISTS gider_pusulasi_number VARCHAR(64);

CREATE OR REPLACE FUNCTION public.enforce_ts_refund_payable_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Table % is strictly append-only. DELETE operations are forbidden.', TG_TABLE_NAME
      USING ERRCODE = '55000';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Allow ONLY Logo ERP write-back of logo_logical_ref / gider_pusulasi_number while
    -- guaranteeing every financial, statutory, and actor column remains strictly immutable.
    IF NEW.refund_payable_id IS NOT DISTINCT FROM OLD.refund_payable_id
       AND NEW.tenant_id IS NOT DISTINCT FROM OLD.tenant_id
       AND NEW.ts_contract_id IS NOT DISTINCT FROM OLD.ts_contract_id
       AND NEW.buyer_profile_id IS NOT DISTINCT FROM OLD.buyer_profile_id
       AND NEW.journal_batch_id IS NOT DISTINCT FROM OLD.journal_batch_id
       AND NEW.refund_amount_try IS NOT DISTINCT FROM OLD.refund_amount_try
       AND NEW.penalty_amount_try IS NOT DISTINCT FROM OLD.penalty_amount_try
       AND NEW.termination_mode IS NOT DISTINCT FROM OLD.termination_mode
       AND NEW.penalty_free IS NOT DISTINCT FROM OLD.penalty_free
       AND NEW.statutory_window_verified IS NOT DISTINCT FROM OLD.statutory_window_verified
       AND NEW.notice_received_server_at IS NOT DISTINCT FROM OLD.notice_received_server_at
       AND NEW.supervisor_approved_by IS NOT DISTINCT FROM OLD.supervisor_approved_by
       AND NEW.voided_senet_count IS NOT DISTINCT FROM OLD.voided_senet_count
       AND NEW.clawed_back_commission_count IS NOT DISTINCT FROM OLD.clawed_back_commission_count
       AND NEW.payable_status IS NOT DISTINCT FROM OLD.payable_status
       AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
       AND NEW.notice_dispatched_at IS NOT DISTINCT FROM OLD.notice_dispatched_at
       AND NEW.notice_evidence_ref IS NOT DISTINCT FROM OLD.notice_evidence_ref
       AND NEW.checker_actor_id IS NOT DISTINCT FROM OLD.checker_actor_id
    THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Table % is strictly append-only. Financial and statutory columns cannot be updated.', TG_TABLE_NAME
      USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS ts_refund_payable_append_only ON public.ts_refund_payable;
CREATE TRIGGER ts_refund_payable_append_only
  BEFORE DELETE OR UPDATE ON public.ts_refund_payable
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_ts_refund_payable_append_only();
