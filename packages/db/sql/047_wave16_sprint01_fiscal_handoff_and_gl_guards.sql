-- ============================================================================
-- Migration 047: Wave-16 Sprint 01 — Logo Fiscal Handoff, Effective-Dated
--                Package Tax Splits, D8 Tender GL Prefix, HOA e-Defter Lock &
--                Missing Tenant Revision Triggers
-- ============================================================================
-- Closes:
-- - O-P1-1 / N-P1-1: Partial unique index uq_e_document_invoice_active_window_vkn
--                    on public.e_document_invoice preventing duplicate active
--                    invoices per (tenant_id, folio_window_id, seller_vkn_id).
-- - O-P1-6:          Effective-dated public.board_basis_tax_component
--                    (effective_from, effective_to, nullable konaklama_tax_rate_pct
--                    for full-package KV default, SUM(share_pct)=100.00 per
--                    (tenant_id, board_basis_code, effective_from)).
-- - O-P2-10:         D8 Tekduzen Tender GL prefix CHECK constraint on
--                    public.folio_tender_gl_account (CASH->100.%, CARD->108.%,
--                    BANK_TRANSFER/WIRE/EFT->102.%).
-- - N-P2-4:          HOA e-Defter period lock trigger on public.hoa_gl_journal_entry
--                    + missing trg_tenant_rev_{ins,upd,del} triggers on
--                    public.folio_revenue_gl_account and
--                    public.board_basis_tax_component.
-- Idempotent forward-only DDL.
-- ============================================================================

-- 1. Active Invoice Uniqueness per (tenant_id, folio_window_id, seller_vkn_id) (O-P1-1, N-P1-1)
CREATE UNIQUE INDEX IF NOT EXISTS uq_e_document_invoice_active_window_vkn
  ON public.e_document_invoice (tenant_id, folio_window_id, seller_vkn_id)
  WHERE logo_sync_status IN ('QUEUED', 'SENT_TO_LOGO', 'ISSUED')
    AND folio_window_id IS NOT NULL;

-- 2. Effective-Dated Package Tax Components & Nullable KV Override (O-P1-6)
ALTER TABLE public.board_basis_tax_component
  ADD COLUMN IF NOT EXISTS effective_from DATE NOT NULL DEFAULT DATE '2025-01-01',
  ADD COLUMN IF NOT EXISTS effective_to DATE;

ALTER TABLE public.board_basis_tax_component
  ALTER COLUMN konaklama_tax_rate_pct DROP NOT NULL,
  ALTER COLUMN konaklama_tax_rate_pct DROP DEFAULT;

ALTER TABLE public.board_basis_tax_component
  DROP CONSTRAINT IF EXISTS chk_board_basis_tax_component_effective_range;

ALTER TABLE public.board_basis_tax_component
  ADD CONSTRAINT chk_board_basis_tax_component_effective_range
  CHECK (effective_to IS NULL OR effective_to >= effective_from);

ALTER TABLE public.board_basis_tax_component
  DROP CONSTRAINT IF EXISTS uq_board_basis_tax_component_tenant_board_comp;

ALTER TABLE public.board_basis_tax_component
  ADD CONSTRAINT uq_board_basis_tax_component_tenant_board_comp
  UNIQUE (tenant_id, board_basis_code, component_code, effective_from);

CREATE INDEX IF NOT EXISTS idx_board_basis_tax_component_effective
  ON public.board_basis_tax_component (tenant_id, board_basis_code, effective_from, effective_to)
  WHERE is_active = TRUE;

-- Update deferred constraint trigger to validate SUM(share_pct) = 100.00 per
-- (tenant_id, board_basis_code, effective_from)
CREATE OR REPLACE FUNCTION public.enforce_board_basis_tax_component_sum_100()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
  v_board_code VARCHAR(16);
  v_effective_from DATE;
  v_active_cnt INTEGER;
  v_sum_pct NUMERIC(8,2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_tenant_id := OLD.tenant_id;
    v_board_code := OLD.board_basis_code;
    v_effective_from := OLD.effective_from;
  ELSE
    v_tenant_id := NEW.tenant_id;
    v_board_code := NEW.board_basis_code;
    v_effective_from := NEW.effective_from;
  END IF;

  SELECT COUNT(*)::int, COALESCE(SUM(share_pct), 0.00)
    INTO v_active_cnt, v_sum_pct
    FROM public.board_basis_tax_component
   WHERE tenant_id = v_tenant_id
     AND board_basis_code = v_board_code
     AND effective_from = v_effective_from
     AND is_active = TRUE;

  IF v_active_cnt > 0 AND v_sum_pct <> 100.00 THEN
    RAISE EXCEPTION
      'BOARD_BASIS_TAX_COMPONENT_SUM_INVALID: active component share_pct sum for (tenant_id=%, board_basis_code=%, effective_from=%) is %, expected 100.00',
      v_tenant_id,
      v_board_code,
      v_effective_from,
      v_sum_pct
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' AND (
    OLD.tenant_id IS DISTINCT FROM NEW.tenant_id
    OR OLD.board_basis_code IS DISTINCT FROM NEW.board_basis_code
    OR OLD.effective_from IS DISTINCT FROM NEW.effective_from
  ) THEN
    SELECT COUNT(*)::int, COALESCE(SUM(share_pct), 0.00)
      INTO v_active_cnt, v_sum_pct
      FROM public.board_basis_tax_component
     WHERE tenant_id = OLD.tenant_id
       AND board_basis_code = OLD.board_basis_code
       AND effective_from = OLD.effective_from
       AND is_active = TRUE;

    IF v_active_cnt > 0 AND v_sum_pct <> 100.00 THEN
      RAISE EXCEPTION
        'BOARD_BASIS_TAX_COMPONENT_SUM_INVALID: active component share_pct sum for (tenant_id=%, board_basis_code=%, effective_from=%) is %, expected 100.00',
        OLD.tenant_id,
        OLD.board_basis_code,
        OLD.effective_from,
        v_sum_pct
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 3. D8 Tekduzen Tender GL Prefix Constraint on public.folio_tender_gl_account (O-P2-10)
ALTER TABLE public.folio_tender_gl_account
  DROP CONSTRAINT IF EXISTS chk_folio_tender_gl_account_d8_prefix;

ALTER TABLE public.folio_tender_gl_account
  ADD CONSTRAINT chk_folio_tender_gl_account_d8_prefix
  CHECK (
    (tender_kind = 'CASH' AND logo_gl_account_code LIKE '100.%')
    OR (tender_kind IN ('CARD', 'POS_CARD', 'EFT_POS') AND logo_gl_account_code LIKE '108.%')
    OR (tender_kind IN ('BANK_TRANSFER', 'WIRE', 'EFT') AND logo_gl_account_code LIKE '102.%')
    OR (tender_kind NOT IN ('CASH', 'CARD', 'POS_CARD', 'EFT_POS', 'BANK_TRANSFER', 'WIRE', 'EFT'))
  );

-- 4. HOA e-Defter Period Lock Trigger on public.hoa_gl_journal_entry (N-P2-4)
CREATE OR REPLACE FUNCTION public.enforce_hoa_gl_journal_entry_edefter_lock()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_locked_until DATE;
  v_vkn_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_vkn_id := OLD.seller_vkn_id;
    IF v_vkn_id IS NOT NULL THEN
      SELECT v.e_defter_locked_until
        INTO v_locked_until
        FROM public.legal_entity_vkn v
       WHERE v.vkn_id = v_vkn_id;
    ELSE
      SELECT MAX(v.e_defter_locked_until)
        INTO v_locked_until
        FROM public.legal_entity_vkn v
       WHERE v.tenant_id = OLD.tenant_id
         AND UPPER(v.entity_role) IN ('HOA', 'TIMESHARE_HOA', 'HOA_SITE_MANAGEMENT');
    END IF;

    IF v_locked_until IS NOT NULL AND OLD.business_date <= v_locked_until THEN
      RAISE EXCEPTION
        'E_DEFTER_PERIOD_LOCKED: cannot DELETE hoa_gl_journal_entry with business_date % on or before e_defter_locked_until % (vkn_id=%)',
        OLD.business_date,
        v_locked_until,
        v_vkn_id
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  -- INSERT or UPDATE: check NEW.business_date against NEW.seller_vkn_id (or tenant HOA VKN)
  v_vkn_id := NEW.seller_vkn_id;
  IF v_vkn_id IS NOT NULL THEN
    SELECT v.e_defter_locked_until
      INTO v_locked_until
      FROM public.legal_entity_vkn v
     WHERE v.vkn_id = v_vkn_id;
  ELSE
    SELECT MAX(v.e_defter_locked_until)
      INTO v_locked_until
      FROM public.legal_entity_vkn v
     WHERE v.tenant_id = NEW.tenant_id
       AND UPPER(v.entity_role) IN ('HOA', 'TIMESHARE_HOA', 'HOA_SITE_MANAGEMENT');
  END IF;

  IF v_locked_until IS NOT NULL AND NEW.business_date <= v_locked_until THEN
    RAISE EXCEPTION
      'E_DEFTER_PERIOD_LOCKED: cannot % hoa_gl_journal_entry with business_date % on or before e_defter_locked_until % (vkn_id=%)',
      TG_OP,
      NEW.business_date,
      v_locked_until,
      v_vkn_id
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.seller_vkn_id IS DISTINCT FROM NEW.seller_vkn_id THEN
      IF OLD.seller_vkn_id IS NOT NULL THEN
        SELECT v.e_defter_locked_until
          INTO v_locked_until
          FROM public.legal_entity_vkn v
         WHERE v.vkn_id = OLD.seller_vkn_id;
      ELSE
        SELECT MAX(v.e_defter_locked_until)
          INTO v_locked_until
          FROM public.legal_entity_vkn v
         WHERE v.tenant_id = OLD.tenant_id
           AND UPPER(v.entity_role) IN ('HOA', 'TIMESHARE_HOA', 'HOA_SITE_MANAGEMENT');
      END IF;
    END IF;
    IF v_locked_until IS NOT NULL AND OLD.business_date <= v_locked_until THEN
      RAISE EXCEPTION
        'E_DEFTER_PERIOD_LOCKED: cannot UPDATE hoa_gl_journal_entry from locked business_date % on or before e_defter_locked_until % (vkn_id=%)',
        OLD.business_date,
        v_locked_until,
        OLD.seller_vkn_id
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hoa_gl_journal_entry_edefter_lock ON public.hoa_gl_journal_entry;
CREATE TRIGGER trg_hoa_gl_journal_entry_edefter_lock
  BEFORE INSERT OR UPDATE OR DELETE ON public.hoa_gl_journal_entry
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_hoa_gl_journal_entry_edefter_lock();

-- 5. Missing Statement-Level Tenant Revision Triggers (N-P2-4)
DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.folio_revenue_gl_account;
CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.folio_revenue_gl_account
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.folio_revenue_gl_account;
CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.folio_revenue_gl_account
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.folio_revenue_gl_account;
CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.folio_revenue_gl_account
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.board_basis_tax_component;
CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.board_basis_tax_component
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.board_basis_tax_component;
CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.board_basis_tax_component
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.board_basis_tax_component;
CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.board_basis_tax_component
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();
