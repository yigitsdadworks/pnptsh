-- ============================================================================
-- Migration 048: Wave-16 Sprint 02 — Audit Trail Immutability, Bridge Anti-Replay
--                Deduplication, Idempotent POS/Minibar Ref & Maker-Checker Nonce
-- ============================================================================
-- Closes:
-- - O-P1-9: Append-only trigger trg_audit_trail_events_append_only on
--           public.audit_trail_events + REVOKE UPDATE, DELETE FROM app_user.
-- - O-P1-5: Force-RLS table public.bridge_event_dedup for durable cross-app
--           bridge anti-replay + partial unique index uq_folio_ledger_entry_pos_minibar_ref.
-- - O-P0-2: Force-RLS table public.maker_checker_approval_nonce for one-time
--           cryptographic Maker-Checker approval nonce consumption.
-- Idempotent forward-only DDL.
-- ============================================================================

-- 1. Immutable Audit Trail Trigger (O-P1-9)
CREATE OR REPLACE FUNCTION public.enforce_audit_trail_events_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION
    'AUDIT_TRAIL_APPEND_ONLY: public.audit_trail_events is immutable and forbids % (event_uuid=%)',
    TG_OP,
    OLD.event_uuid
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_trail_events_append_only
  ON public.audit_trail_events;

CREATE TRIGGER trg_audit_trail_events_append_only
  BEFORE UPDATE OR DELETE ON public.audit_trail_events
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_audit_trail_events_append_only();

-- 2. Durable Bridge Event Deduplication Table (O-P1-5)
CREATE TABLE IF NOT EXISTS public.bridge_event_dedup (
  tenant_id   UUID NOT NULL,
  event_id    TEXT NOT NULL,
  source_app  TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_bridge_event_dedup_tenant_received
  ON public.bridge_event_dedup (tenant_id, received_at DESC);

ALTER TABLE public.bridge_event_dedup ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bridge_event_dedup FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_bridge_event_dedup
  ON public.bridge_event_dedup;

CREATE POLICY tenant_isolation_bridge_event_dedup
  ON public.bridge_event_dedup
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Idempotent POS / Minibar Folio Reference Partial Unique Index (O-P1-5)
CREATE UNIQUE INDEX IF NOT EXISTS uq_folio_ledger_entry_pos_minibar_ref
  ON public.folio_ledger_entry (tenant_id, trx_code, reference_no)
  WHERE reference_no IS NOT NULL
    AND TRIM(entry_direction) = 'D'
    AND transaction_group = 'RECEIVABLE'
    AND (trx_code LIKE 'FNB_POS%' OR trx_code LIKE 'MINIBAR%');

-- 4. Maker-Checker Approval Nonce Replay Table (O-P0-2)
CREATE TABLE IF NOT EXISTS public.maker_checker_approval_nonce (
  tenant_id         UUID NOT NULL,
  approval_nonce    TEXT NOT NULL,
  request_sha256    TEXT NOT NULL,
  maker_actor_id    UUID NOT NULL,
  approver_actor_id UUID NOT NULL,
  consumed_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, approval_nonce)
);

CREATE INDEX IF NOT EXISTS idx_maker_checker_approval_nonce_tenant_consumed
  ON public.maker_checker_approval_nonce (tenant_id, consumed_at DESC);

ALTER TABLE public.maker_checker_approval_nonce ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_checker_approval_nonce FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_maker_checker_approval_nonce
  ON public.maker_checker_approval_nonce;

CREATE POLICY tenant_isolation_maker_checker_approval_nonce
  ON public.maker_checker_approval_nonce
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 5. Least-Privilege Grants & Revokes for app_user
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    REVOKE UPDATE, DELETE ON TABLE public.audit_trail_events FROM app_user;
    GRANT SELECT, INSERT ON TABLE public.bridge_event_dedup TO app_user;
    GRANT SELECT, INSERT ON TABLE public.maker_checker_approval_nonce TO app_user;
  END IF;
END $$;
