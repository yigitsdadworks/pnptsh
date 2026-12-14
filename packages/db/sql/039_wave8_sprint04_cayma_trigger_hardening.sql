-- ============================================================================
-- Migration 039: Wave-8 Sprint 04 — TKHK 6502 Art. 50 Cayma Trigger Hardening
-- ============================================================================
-- Closes: P0-13 (D5 Devremülk 14-day cooling-off / cayma guards).
-- 1. Hardens public.enforce_tkhk6502_cooling_off_no_debt() to fail closed when
--    cooling_off_ends_at IS NULL OR contract_status = 'CAYMA_RESCINDED'.
-- 2. Adds SECURITY DEFINER trigger public.enforce_tkhk6502_cooling_off_no_payment()
--    on public.pay_by_link_intent (WHEN ts_contract_id IS NOT NULL) and
--    public.hoa_aidat_payment_journal (BEFORE INSERT).
-- Idempotent DDL (CREATE OR REPLACE / DROP TRIGGER IF EXISTS).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_tkhk6502_cooling_off_no_debt()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cooling_off_ends_at TIMESTAMPTZ;
  v_contract_status TEXT;
BEGIN
  IF TG_OP = 'INSERT' OR (
    TG_OP = 'UPDATE' AND NEW.custody_status IN ('PAID_SETTLED', 'BANK_COLLECTION_TAHSIL')
  ) THEN
    SELECT c.cooling_off_ends_at, c.contract_status
      INTO v_cooling_off_ends_at, v_contract_status
      FROM public.timeshare_deed_contract c
     WHERE c.ts_contract_id = NEW.ts_contract_id;

    IF v_contract_status = 'CAYMA_RESCINDED' THEN
      RAISE EXCEPTION 'TKHK6502_CONTRACT_RESCINDED: senet cannot be issued or collected on rescinded contract %', NEW.ts_contract_id
        USING ERRCODE = 'P0001';
    END IF;

    IF v_cooling_off_ends_at IS NULL OR v_cooling_off_ends_at > NOW() THEN
      RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_DEBT: senet cannot be issued before %',
        COALESCE(v_cooling_off_ends_at::text, 'UNSET_COOLING_OFF_WINDOW')
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_promissory_senet_tkhk6502_no_debt_ins ON public.promissory_senet_note;
CREATE TRIGGER trg_promissory_senet_tkhk6502_no_debt_ins
  BEFORE INSERT ON public.promissory_senet_note
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tkhk6502_cooling_off_no_debt();

DROP TRIGGER IF EXISTS trg_promissory_senet_tkhk6502_no_debt_upd ON public.promissory_senet_note;
CREATE TRIGGER trg_promissory_senet_tkhk6502_no_debt_upd
  BEFORE UPDATE OF custody_status ON public.promissory_senet_note
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tkhk6502_cooling_off_no_debt();

CREATE OR REPLACE FUNCTION public.enforce_tkhk6502_cooling_off_no_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cooling_off_ends_at TIMESTAMPTZ;
  v_contract_status TEXT;
BEGIN
  IF NEW.ts_contract_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT c.cooling_off_ends_at, c.contract_status
    INTO v_cooling_off_ends_at, v_contract_status
    FROM public.timeshare_deed_contract c
   WHERE c.ts_contract_id = NEW.ts_contract_id;

  IF v_contract_status = 'CAYMA_RESCINDED' THEN
    RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_PAYMENT: payment blocked on rescinded contract %', NEW.ts_contract_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_cooling_off_ends_at IS NULL OR v_cooling_off_ends_at > NOW() THEN
    RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_PAYMENT: payment cannot be collected before %',
      COALESCE(v_cooling_off_ends_at::text, 'UNSET_COOLING_OFF_WINDOW')
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_pay_by_link_intent_tkhk6502_no_payment_ins ON public.pay_by_link_intent;
CREATE TRIGGER trg_pay_by_link_intent_tkhk6502_no_payment_ins
  BEFORE INSERT ON public.pay_by_link_intent
  FOR EACH ROW
  WHEN (NEW.ts_contract_id IS NOT NULL)
  EXECUTE FUNCTION public.enforce_tkhk6502_cooling_off_no_payment();

DROP TRIGGER IF EXISTS trg_hoa_aidat_payment_journal_tkhk6502_no_payment_ins ON public.hoa_aidat_payment_journal;
CREATE TRIGGER trg_hoa_aidat_payment_journal_tkhk6502_no_payment_ins
  BEFORE INSERT ON public.hoa_aidat_payment_journal
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_tkhk6502_cooling_off_no_payment();
