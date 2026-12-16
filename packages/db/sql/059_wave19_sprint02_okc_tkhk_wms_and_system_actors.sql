-- ============================================================================
-- Migration 059: Wave-19 Sprint 02 — VUK 598 ÖKC Tahsilat register & card evidence,
--                fiscal_sync_status invariant, TKHK cayma-vs-termination guard,
--                WMS supplier-invoice identity, system actors, Logo auxil code
-- Target: PostgreSQL 17.11
-- ============================================================================
-- Closes: P0-3, P1-9, P1-4, P1-8, W19-N1, P2-4 (DDL part).
-- Greenfield: clean VALID constraints, zero legacy backfill. Idempotent forward-only DDL.
--
-- NOTE (TKHK statuses): timeshare_deed_contract.contract_status, promissory_senet_note.custody_status
-- and ts_qa_and_commission_ledger.commission_state are free-form VARCHAR columns without CHECK
-- constraints in this schema, so the new termination vocabulary (TERMINATED_CONTRACTUAL,
-- CANCELLED_TERMINATION, CLAWED_BACK_TERMINATION) needs no constraint widening; it is written
-- by terminateContractContractualTx and guarded by ts_refund_payable's CHECK below.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. pos_okc_ariza_register — append-only ÖKC arıza (device fault) register (P1-9)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pos_okc_ariza_register (
  register_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE RESTRICT,
  event_type VARCHAR(16) NOT NULL DEFAULT 'ARIZA_OPENED'
    CHECK (event_type IN ('ARIZA_OPENED', 'RESOLVED')),
  seller_vkn_id UUID NOT NULL,
  outlet_code TEXT NOT NULL,
  terminal_id TEXT NOT NULL,
  pos_check_id UUID NOT NULL,
  sub_check_code TEXT NULL,
  tenders_jsonb JSONB NOT NULL,
  amount_try NUMERIC(18,2) NOT NULL CHECK (amount_try > 0),
  supervisor_user_id UUID NOT NULL,
  reason_code VARCHAR(24) NOT NULL
    CHECK (reason_code IN ('DEVICE_FAULT', 'POWER', 'NETWORK', 'SERVICE_VISIT')),
  reason_note TEXT NOT NULL CHECK (length(btrim(reason_note)) > 0),
  service_ticket_no TEXT NULL,
  business_date DATE NOT NULL,
  resolved_at TIMESTAMPTZ NULL,
  resolution_ref TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_pos_okc_ariza_register_resolution CHECK (
    (event_type = 'RESOLVED' AND resolved_at IS NOT NULL AND length(btrim(COALESCE(resolution_ref, ''))) > 0)
    OR (event_type = 'ARIZA_OPENED' AND resolved_at IS NULL AND resolution_ref IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_pos_okc_ariza_register_check
  ON public.pos_okc_ariza_register (tenant_id, pos_check_id, event_type);

CREATE OR REPLACE FUNCTION public.enforce_pos_okc_ariza_register_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION
    'POS_OKC_ARIZA_REGISTER_APPEND_ONLY: public.pos_okc_ariza_register is immutable and forbids % (register_id=%); append a RESOLVED row instead',
    TG_OP, OLD.register_id
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_pos_okc_ariza_register_append_only ON public.pos_okc_ariza_register;
CREATE TRIGGER trg_pos_okc_ariza_register_append_only
  BEFORE UPDATE OR DELETE ON public.pos_okc_ariza_register
  FOR EACH ROW EXECUTE FUNCTION public.enforce_pos_okc_ariza_register_append_only();

ALTER TABLE public.pos_okc_ariza_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_okc_ariza_register FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_pos_okc_ariza_register_tenant ON public.pos_okc_ariza_register;
CREATE POLICY rls_pos_okc_ariza_register_tenant ON public.pos_okc_ariza_register
  USING (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid);

-- ---------------------------------------------------------------------------
-- 2. pos_tender_authorization — D3-safe card evidence (no PAN, no CVV) (P1-9)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pos_tender_authorization (
  authorization_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE RESTRICT,
  pos_check_id UUID NOT NULL,
  sub_check_code TEXT NULL,
  tender_type VARCHAR(16) NOT NULL DEFAULT 'CARD' CHECK (tender_type = 'CARD'),
  amount_try NUMERIC(18,2) NOT NULL CHECK (amount_try > 0),
  bank_auth_code TEXT NOT NULL CHECK (length(btrim(bank_auth_code)) > 0),
  host_ref TEXT NOT NULL CHECK (length(btrim(host_ref)) > 0),
  terminal_id TEXT NOT NULL CHECK (length(btrim(terminal_id)) > 0),
  batch_no TEXT NOT NULL CHECK (length(btrim(batch_no)) > 0),
  stan TEXT NOT NULL CHECK (length(btrim(stan)) > 0),
  card_mask TEXT NOT NULL,
  source VARCHAR(32) NOT NULL
    CHECK (source IN ('OKC_TAHSILAT', 'STANDALONE_BANK_POS_MANUAL', 'ORCHESTRATOR')),
  captured_by UUID NOT NULL,
  supervisor_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- D3: at most BIN6 + last4, never a full PAN
  CONSTRAINT chk_pos_tender_authorization_card_mask_d3
    CHECK (card_mask ~ '^([0-9]{6})?[*Xx]{2,9}[0-9]{4}$'),
  CONSTRAINT chk_pos_tender_authorization_manual_needs_supervisor
    CHECK (source <> 'STANDALONE_BANK_POS_MANUAL' OR supervisor_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_pos_tender_authorization_slip
  ON public.pos_tender_authorization (tenant_id, terminal_id, batch_no, stan);
CREATE INDEX IF NOT EXISTS idx_pos_tender_authorization_check
  ON public.pos_tender_authorization (tenant_id, pos_check_id);

ALTER TABLE public.pos_tender_authorization ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_tender_authorization FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_pos_tender_authorization_tenant ON public.pos_tender_authorization;
CREATE POLICY rls_pos_tender_authorization_tenant ON public.pos_tender_authorization
  USING (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid)
  WITH CHECK (tenant_id = (NULLIF(current_setting('app.current_tenant_id', true), ''))::uuid);

CREATE OR REPLACE FUNCTION public.enforce_pos_tender_authorization_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION
    'POS_TENDER_AUTHORIZATION_APPEND_ONLY: card evidence is immutable and forbids % (authorization_id=%)',
    TG_OP, OLD.authorization_id
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_pos_tender_authorization_append_only ON public.pos_tender_authorization;
CREATE TRIGGER trg_pos_tender_authorization_append_only
  BEFORE UPDATE OR DELETE ON public.pos_tender_authorization
  FOR EACH ROW EXECUTE FUNCTION public.enforce_pos_tender_authorization_append_only();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    REVOKE ALL ON TABLE public.pos_okc_ariza_register FROM app_user;
    GRANT SELECT, INSERT ON TABLE public.pos_okc_ariza_register TO app_user;
    REVOKE ALL ON TABLE public.pos_tender_authorization FROM app_user;
    GRANT SELECT, INSERT ON TABLE public.pos_tender_authorization TO app_user;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. pos_check_header.fiscal_sync_status — safe default + closed vocabulary (P1-9)
-- ---------------------------------------------------------------------------
ALTER TABLE public.pos_check_header
  ALTER COLUMN fiscal_sync_status SET DEFAULT 'FISCAL_UNSET';

ALTER TABLE public.pos_check_header
  DROP CONSTRAINT IF EXISTS chk_pos_check_header_fiscal_sync_status;
ALTER TABLE public.pos_check_header
  ADD CONSTRAINT chk_pos_check_header_fiscal_sync_status
  CHECK (fiscal_sync_status IN (
    'FISCAL_UNSET', 'SYNCED', 'FISCAL_PENDING', 'QUEUED_OFFLINE_RETRY',
    'NON_FISCAL_ROOM_TRANSFER', 'OKC_ARIZA_MANUAL', 'FISCAL_REJECTED'
  ));

-- ---------------------------------------------------------------------------
-- 4. TKHK cayma vs contractual termination (P1-4)
-- ---------------------------------------------------------------------------
ALTER TABLE public.ts_refund_payable
  ADD COLUMN IF NOT EXISTS within_statutory_window BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.ts_refund_payable
  DROP CONSTRAINT IF EXISTS chk_ts_refund_payable_cayma_penalty_free;
ALTER TABLE public.ts_refund_payable
  ADD CONSTRAINT chk_ts_refund_payable_cayma_penalty_free
  CHECK (
    NOT within_statutory_window
    OR (termination_mode = 'STATUTORY_14D_PENALTY_FREE' AND penalty_amount_try = 0 AND penalty_free)
  );

ALTER TABLE public.timeshare_deed_contract
  ADD COLUMN IF NOT EXISTS termination_penalty_terms_jsonb JSONB NULL;

ALTER TABLE public.timeshare_deed_contract
  DROP CONSTRAINT IF EXISTS chk_timeshare_deed_contract_termination_terms_shape;
ALTER TABLE public.timeshare_deed_contract
  ADD CONSTRAINT chk_timeshare_deed_contract_termination_terms_shape
  CHECK (
    termination_penalty_terms_jsonb IS NULL
    OR (
      jsonb_typeof(termination_penalty_terms_jsonb) = 'object'
      AND termination_penalty_terms_jsonb ? 'clauseRef'
      AND ((termination_penalty_terms_jsonb ? 'penaltyPct') <> (termination_penalty_terms_jsonb ? 'penaltyFixedTry'))
    )
  );

-- ---------------------------------------------------------------------------
-- 5. WMS 3-way match supplier invoice identity (P1-8)
-- ---------------------------------------------------------------------------
ALTER TABLE public.wms_three_way_match_voucher
  ADD COLUMN IF NOT EXISTS supplier_invoice_doc_type TEXT NOT NULL DEFAULT 'E_FATURA',
  ADD COLUMN IF NOT EXISTS supplier_invoice_doc_ref TEXT NULL,
  ADD COLUMN IF NOT EXISTS invoice_source TEXT NOT NULL DEFAULT 'MANUAL_ENTRY';

ALTER TABLE public.wms_three_way_match_voucher
  ALTER COLUMN supplier_e_fatura_ettn DROP NOT NULL;

ALTER TABLE public.wms_three_way_match_voucher
  DROP CONSTRAINT IF EXISTS chk_wms_twm_invoice_doc_type;
ALTER TABLE public.wms_three_way_match_voucher
  ADD CONSTRAINT chk_wms_twm_invoice_doc_type
  CHECK (supplier_invoice_doc_type IN ('E_FATURA', 'E_ARSIV', 'PAPER'));

ALTER TABLE public.wms_three_way_match_voucher
  DROP CONSTRAINT IF EXISTS chk_wms_twm_invoice_source;
ALTER TABLE public.wms_three_way_match_voucher
  ADD CONSTRAINT chk_wms_twm_invoice_source
  CHECK (invoice_source IN ('MANUAL_ENTRY', 'LOGO_INBOUND'));

ALTER TABLE public.wms_three_way_match_voucher
  DROP CONSTRAINT IF EXISTS chk_wms_twm_identifier_matches_doc_type;
ALTER TABLE public.wms_three_way_match_voucher
  ADD CONSTRAINT chk_wms_twm_identifier_matches_doc_type
  CHECK (
    (supplier_invoice_doc_type IN ('E_FATURA', 'E_ARSIV') AND supplier_e_fatura_ettn IS NOT NULL)
    OR (supplier_invoice_doc_type = 'PAPER'
        AND supplier_e_fatura_ettn IS NULL
        AND length(btrim(COALESCE(supplier_invoice_doc_ref, ''))) > 0)
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_twm_paper_doc_ref
  ON public.wms_three_way_match_voucher (tenant_id, supplier_invoice_doc_ref)
  WHERE supplier_invoice_doc_type = 'PAPER';

-- ---------------------------------------------------------------------------
-- 6. System actors (W19-N1)
-- ---------------------------------------------------------------------------
ALTER TABLE public.iam_staff_user
  ADD COLUMN IF NOT EXISTS is_system_actor BOOLEAN NOT NULL DEFAULT false;

-- The legacy tier CHECK (10/20/30/40) cannot hold tier-0 platform principals; replace it with a
-- closed vocabulary that keeps humans on 10..40 and pins system actors to tier 0.
ALTER TABLE public.iam_staff_user DROP CONSTRAINT IF EXISTS chk_iam_staff_privilege_tier;
ALTER TABLE public.iam_staff_user
  ADD CONSTRAINT chk_iam_staff_privilege_tier
  CHECK (
    (is_system_actor AND privilege_tier = 0)
    OR (NOT is_system_actor AND privilege_tier = ANY (ARRAY[10, 20, 30, 40]))
  );

ALTER TABLE public.iam_staff_user DROP CONSTRAINT IF EXISTS chk_iam_staff_system_actor_no_login;
ALTER TABLE public.iam_staff_user
  ADD CONSTRAINT chk_iam_staff_system_actor_no_login
  CHECK (
    NOT is_system_actor
    OR (password_argon2_hash IS NULL AND terminal_quick_pin_hash IS NULL AND mifare_badge_uid_hex IS NULL)
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_iam_staff_user_system_actor_username
  ON public.iam_staff_user (tenant_id, username)
  WHERE is_system_actor;

CREATE OR REPLACE FUNCTION public.provision_system_actors(p_tenant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prev TEXT := current_setting('app.current_tenant_id', true);
  v_kind TEXT;
BEGIN
  PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
  FOREACH v_kind IN ARRAY ARRAY['SYSTEM_CRON', 'SYSTEM_BRIDGE', 'GUEST_SELF_SERVICE', 'SYSTEM_GODVIEW'] LOOP
    INSERT INTO public.iam_staff_user (
      user_id, tenant_id, username, full_name, role_code, department_no,
      supervisor_override_cap, allowed_vkn_ids, is_active, privilege_tier, is_system_actor
    ) VALUES (
      gen_random_uuid(), p_tenant_id, v_kind, 'System Principal ' || v_kind, 'SYSTEM', 0,
      0.00, '{}'::uuid[], true, 0, true
    )
    ON CONFLICT (tenant_id, username) DO NOTHING;
  END LOOP;
  PERFORM set_config('app.current_tenant_id', COALESCE(v_prev, ''), true);
END;
$$;

REVOKE ALL ON FUNCTION public.provision_system_actors(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.trg_provision_system_actors_on_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.provision_system_actors(NEW.tenant_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_resort_tenant_campus_provision_system_actors ON public.resort_tenant_campus;
CREATE TRIGGER trg_resort_tenant_campus_provision_system_actors
  AFTER INSERT ON public.resort_tenant_campus
  FOR EACH ROW EXECUTE FUNCTION public.trg_provision_system_actors_on_tenant();

-- Bootstrap platform principals for every tenant that already exists.
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT tenant_id FROM public.resort_tenant_campus LOOP
    PERFORM public.provision_system_actors(r.tenant_id);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 7. legal_entity_vkn.logo_auxil_code (P2-4) — per-VKN Logo AUXIL_CODE configuration
-- ---------------------------------------------------------------------------
ALTER TABLE public.legal_entity_vkn
  ADD COLUMN IF NOT EXISTS logo_auxil_code VARCHAR(32) NULL;
