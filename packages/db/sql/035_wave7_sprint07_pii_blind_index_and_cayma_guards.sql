-- ============================================================================
-- Migration 035: Wave-7 Sprint 07 — KVKK PII Blind Index & TKHK 6502 Cayma Guards
-- ============================================================================
-- Closes: N7 (KVKK identity blind index), N9 (TKHK 6502 Art. 50 cooling-off no-debt
-- trigger on promissory_senet_note + dispatch-date evidence & checker columns on
-- ts_refund_payable).
-- Idempotent DDL (IF NOT EXISTS / CREATE OR REPLACE / DROP TRIGGER IF EXISTS).
-- ============================================================================

-- Part 1 (W7-07.1): HMAC-SHA256 blind index column on golden_profile
ALTER TABLE public.golden_profile
  ADD COLUMN IF NOT EXISTS identity_doc_blind_index TEXT NULL;

CREATE INDEX IF NOT EXISTS ix_golden_profile_doc_blind
  ON public.golden_profile (tenant_id, identity_doc_blind_index);

-- Part 3 (W7-07.6, D5): TKHK 6502 Art. 50 — No senet issuance or collection during 14-day cooling-off window
CREATE OR REPLACE FUNCTION public.enforce_tkhk6502_cooling_off_no_debt()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cooling_off_ends_at TIMESTAMPTZ;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT c.cooling_off_ends_at
      INTO v_cooling_off_ends_at
      FROM public.timeshare_deed_contract c
     WHERE c.ts_contract_id = NEW.ts_contract_id;

    IF v_cooling_off_ends_at IS NOT NULL AND v_cooling_off_ends_at > NOW() THEN
      RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_DEBT: senet cannot be issued before %', v_cooling_off_ends_at
        USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.custody_status IN ('PAID_SETTLED', 'BANK_COLLECTION_TAHSIL') THEN
      SELECT c.cooling_off_ends_at
        INTO v_cooling_off_ends_at
        FROM public.timeshare_deed_contract c
       WHERE c.ts_contract_id = NEW.ts_contract_id;

      IF v_cooling_off_ends_at IS NOT NULL AND v_cooling_off_ends_at > NOW() THEN
        RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_DEBT: senet cannot be issued before %', v_cooling_off_ends_at
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
    RETURN NEW;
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

-- Part 4 (W7-07.7, D5): Dispatch date, evidence reference & checker actor on ts_refund_payable
ALTER TABLE public.ts_refund_payable
  ADD COLUMN IF NOT EXISTS notice_dispatched_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS notice_evidence_ref TEXT NULL,
  ADD COLUMN IF NOT EXISTS checker_actor_id TEXT NULL;
