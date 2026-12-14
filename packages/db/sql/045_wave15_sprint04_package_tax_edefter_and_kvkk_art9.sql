-- ============================================================================
-- Migration 045: Wave-15 Sprint 04 — Package Tax Split, e-Defter Lock Trigger,
--                Early-Departure KDV Policy & KVKK Art. 9 Cross-Border Config
-- ============================================================================
-- Closes:
-- - O-P1-1:  public.board_basis_tax_component (RLS-enforced, tenant-scoped)
--            with DEFERRABLE INITIALLY DEFERRED SUM(share_pct) = 100.00 guard.
-- - O-P2-7:  public.legal_entity_vkn.e_defter_locked_until nullable (no
--            hardcoded '2025-12-31' default) + BEFORE INSERT OR UPDATE OR DELETE
--            trigger on public.folio_ledger_entry rejecting postings with
--            business_date <= e_defter_locked_until.
-- - O-P2-15: public.resort_tenant_campus.early_departure_penalty_kdv_pct
--            nullable statutory KDV tier (0, 1, 10, 20).
-- - O-P2-16: public.resort_tenant_campus.kvkk_art9_cross_border_notice_url
--            and kvkk_art9_hosting_region nullable config columns.
-- Idempotent forward-only DDL.
-- ============================================================================

-- 1. All-Inclusive / Board-Basis Package Tax Component Split Table (O-P1-1)
CREATE TABLE IF NOT EXISTS public.board_basis_tax_component (
  component_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  board_basis_code       VARCHAR(16) NOT NULL CHECK (UPPER(TRIM(board_basis_code)) IN ('AI', 'UAI', 'FB', 'HB', 'BB', 'RO')),
  component_code         VARCHAR(32) NOT NULL CHECK (LENGTH(TRIM(component_code)) > 0),
  share_pct              NUMERIC(5,2) NOT NULL CHECK (share_pct > 0.00 AND share_pct <= 100.00),
  kdv_rate_pct           NUMERIC(5,2) NOT NULL CHECK (kdv_rate_pct IN (0.00, 1.00, 10.00, 20.00)),
  konaklama_tax_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (konaklama_tax_rate_pct IN (0.00, 1.00, 2.00)),
  usali_schedule_code    VARCHAR(16) NOT NULL DEFAULT 'ROOMS',
  logo_gl_account_code   VARCHAR(32) NOT NULL DEFAULT '600.01.001',
  trx_code               VARCHAR(32) NOT NULL DEFAULT 'ROOM_NIGHT_AUDIT_REV',
  is_active              BOOLEAN NOT NULL DEFAULT TRUE,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_board_basis_tax_component_tenant_board_comp UNIQUE (tenant_id, board_basis_code, component_code)
);

CREATE INDEX IF NOT EXISTS idx_board_basis_tax_component_tenant_board
  ON public.board_basis_tax_component (tenant_id, board_basis_code)
  WHERE is_active = TRUE;

ALTER TABLE public.board_basis_tax_component ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_basis_tax_component FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_board_basis_tax_component ON public.board_basis_tax_component;
CREATE POLICY tenant_isolation_board_basis_tax_component
  ON public.board_basis_tax_component
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Deferred constraint trigger enforcing SUM(share_pct) = 100.00 per (tenant_id, board_basis_code)
CREATE OR REPLACE FUNCTION public.enforce_board_basis_tax_component_sum_100()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
  v_board_code VARCHAR(16);
  v_active_cnt INTEGER;
  v_sum_pct NUMERIC(8,2);
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_tenant_id := OLD.tenant_id;
    v_board_code := OLD.board_basis_code;
  ELSE
    v_tenant_id := NEW.tenant_id;
    v_board_code := NEW.board_basis_code;
  END IF;

  SELECT COUNT(*)::int, COALESCE(SUM(share_pct), 0.00)
    INTO v_active_cnt, v_sum_pct
    FROM public.board_basis_tax_component
   WHERE tenant_id = v_tenant_id
     AND board_basis_code = v_board_code
     AND is_active = TRUE;

  IF v_active_cnt > 0 AND v_sum_pct <> 100.00 THEN
    RAISE EXCEPTION
      'BOARD_BASIS_TAX_COMPONENT_SUM_INVALID: active component share_pct sum for (tenant_id=%, board_basis_code=%) is %, expected 100.00',
      v_tenant_id,
      v_board_code,
      v_sum_pct
      USING ERRCODE = 'P0001';
  END IF;

  IF TG_OP = 'UPDATE' AND (OLD.tenant_id IS DISTINCT FROM NEW.tenant_id OR OLD.board_basis_code IS DISTINCT FROM NEW.board_basis_code) THEN
    SELECT COUNT(*)::int, COALESCE(SUM(share_pct), 0.00)
      INTO v_active_cnt, v_sum_pct
      FROM public.board_basis_tax_component
     WHERE tenant_id = OLD.tenant_id
       AND board_basis_code = OLD.board_basis_code
       AND is_active = TRUE;

    IF v_active_cnt > 0 AND v_sum_pct <> 100.00 THEN
      RAISE EXCEPTION
        'BOARD_BASIS_TAX_COMPONENT_SUM_INVALID: active component share_pct sum for (tenant_id=%, board_basis_code=%) is %, expected 100.00',
        OLD.tenant_id,
        OLD.board_basis_code,
        v_sum_pct
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_board_basis_tax_component_sum_100 ON public.board_basis_tax_component;
CREATE CONSTRAINT TRIGGER trg_board_basis_tax_component_sum_100
  AFTER INSERT OR UPDATE OR DELETE ON public.board_basis_tax_component
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_board_basis_tax_component_sum_100();

-- 2. Remove hardcoded '2025-12-31' default on legal_entity_vkn.e_defter_locked_until & enforce DB lock trigger (O-P2-7)
ALTER TABLE public.legal_entity_vkn
  ALTER COLUMN e_defter_locked_until DROP DEFAULT;

ALTER TABLE public.legal_entity_vkn
  ALTER COLUMN e_defter_locked_until DROP NOT NULL;

UPDATE public.legal_entity_vkn
   SET e_defter_locked_until = NULL
 WHERE e_defter_locked_until = DATE '2025-12-31';

CREATE OR REPLACE FUNCTION public.enforce_folio_ledger_entry_edefter_lock()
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
    SELECT v.e_defter_locked_until
      INTO v_locked_until
      FROM public.legal_entity_vkn v
     WHERE v.vkn_id = v_vkn_id;

    IF v_locked_until IS NOT NULL AND OLD.business_date <= v_locked_until THEN
      RAISE EXCEPTION
        'E_DEFTER_PERIOD_LOCKED: cannot DELETE folio_ledger_entry with business_date % on or before e_defter_locked_until % (vkn_id=%)',
        OLD.business_date,
        v_locked_until,
        v_vkn_id
        USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;

  -- INSERT or UPDATE: check NEW.business_date against NEW.seller_vkn_id
  v_vkn_id := NEW.seller_vkn_id;
  SELECT v.e_defter_locked_until
    INTO v_locked_until
    FROM public.legal_entity_vkn v
   WHERE v.vkn_id = v_vkn_id;

  IF v_locked_until IS NOT NULL AND NEW.business_date <= v_locked_until THEN
    RAISE EXCEPTION
      'E_DEFTER_PERIOD_LOCKED: cannot % folio_ledger_entry with business_date % on or before e_defter_locked_until % (vkn_id=%)',
      TG_OP,
      NEW.business_date,
      v_locked_until,
      v_vkn_id
      USING ERRCODE = 'P0001';
  END IF;

  -- On UPDATE, also guard OLD.business_date if it was already in a locked e-Defter period
  IF TG_OP = 'UPDATE' THEN
    IF OLD.seller_vkn_id IS DISTINCT FROM NEW.seller_vkn_id THEN
      SELECT v.e_defter_locked_until
        INTO v_locked_until
        FROM public.legal_entity_vkn v
       WHERE v.vkn_id = OLD.seller_vkn_id;
    END IF;
    IF v_locked_until IS NOT NULL AND OLD.business_date <= v_locked_until THEN
      RAISE EXCEPTION
        'E_DEFTER_PERIOD_LOCKED: cannot UPDATE folio_ledger_entry from locked business_date % on or before e_defter_locked_until % (vkn_id=%)',
        OLD.business_date,
        v_locked_until,
        OLD.seller_vkn_id
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_folio_ledger_entry_edefter_lock ON public.folio_ledger_entry;
CREATE TRIGGER trg_folio_ledger_entry_edefter_lock
  BEFORE INSERT OR UPDATE OR DELETE ON public.folio_ledger_entry
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_folio_ledger_entry_edefter_lock();

-- 3. Tenant Statutory Config Columns: Early-Departure Penalty KDV & KVKK Art. 9 Notice (O-P2-15, O-P2-16)
ALTER TABLE public.resort_tenant_campus
  ADD COLUMN IF NOT EXISTS early_departure_penalty_kdv_pct NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS kvkk_art9_cross_border_notice_url TEXT,
  ADD COLUMN IF NOT EXISTS kvkk_art9_hosting_region VARCHAR(32);

ALTER TABLE public.resort_tenant_campus
  DROP CONSTRAINT IF EXISTS chk_resort_tenant_campus_early_dep_kdv_pct;

ALTER TABLE public.resort_tenant_campus
  ADD CONSTRAINT chk_resort_tenant_campus_early_dep_kdv_pct
  CHECK (
    early_departure_penalty_kdv_pct IS NULL
    OR early_departure_penalty_kdv_pct IN (0.00, 1.00, 10.00, 20.00)
  );

-- 4. Least-Privilege Grants for app_user
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.board_basis_tax_component TO app_user;
  END IF;
END $$;
