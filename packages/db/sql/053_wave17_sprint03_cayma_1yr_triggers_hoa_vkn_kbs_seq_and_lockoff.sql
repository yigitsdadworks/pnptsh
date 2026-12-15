-- ============================================================================
-- Migration 053: Wave-17 Sprint 03 — Unified TKHK 6502 1-Yr Cooling-Off
--                Function & Triggers, Multi-VKN HOA GL NOT NULL Guard,
--                Monotonic KBS Event Sequence & Lock-Off Advisory Lock
-- ============================================================================
-- Closes:
-- - N-P0-3 / O-P1-3: Single source of truth SQL function
--   public.effective_tkhk6502_cooling_off_end(cooling_off_ends_at, signed_at, withdrawal_form_delivered_at)
--   enforced in enforce_tkhk6502_cooling_off_no_debt() and
--   enforce_tkhk6502_cooling_off_no_payment() triggers.
-- - N-P0-3: Validate & enforce CHECK (seller_vkn_id IS NOT NULL) on
--   public.hoa_gl_journal_entry after deterministic contract/role-scoped backfill.
-- - O-P2-11: Create monotonic public.kbs_event_seq sequence (replacing COUNT(*)+1).
-- - O-P2-6: Add pg_advisory_xact_lock serialization to
--   public.enforce_lock_off_unit_exclusivity().
-- Idempotent forward-only DDL (CUTOVER-09 compliant).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Unified TKHK 6502 Effective Cooling-Off End Function (N-P0-3 / O-P1-3)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.effective_tkhk6502_cooling_off_end(
  p_cooling_off_ends_at TIMESTAMPTZ,
  p_signed_at TIMESTAMPTZ,
  p_withdrawal_form_delivered_at TIMESTAMPTZ
)
RETURNS TIMESTAMPTZ
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_cooling_off_ends_at IS NULL THEN NULL
    WHEN p_withdrawal_form_delivered_at IS NULL THEN
      GREATEST(p_cooling_off_ends_at, p_signed_at + INTERVAL '1 year' + INTERVAL '14 days')
    ELSE p_cooling_off_ends_at
  END;
$$;

-- Update senet/debt cooling-off trigger function to use unified 1-yr extension rule
CREATE OR REPLACE FUNCTION public.enforce_tkhk6502_cooling_off_no_debt()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_effective_cooling_off_end TIMESTAMPTZ;
  v_contract_status TEXT;
BEGIN
  IF TG_OP = 'INSERT' OR (
    TG_OP = 'UPDATE' AND NEW.custody_status IN ('PAID_SETTLED', 'BANK_COLLECTION_TAHSIL')
  ) THEN
    SELECT public.effective_tkhk6502_cooling_off_end(
             c.cooling_off_ends_at,
             c.signed_at,
             c.withdrawal_form_delivered_at
           ),
           c.contract_status
      INTO v_effective_cooling_off_end, v_contract_status
      FROM public.timeshare_deed_contract c
     WHERE c.ts_contract_id = NEW.ts_contract_id;

    IF v_contract_status = 'CAYMA_RESCINDED' THEN
      RAISE EXCEPTION 'TKHK6502_CONTRACT_RESCINDED: senet cannot be issued or collected on rescinded contract %', NEW.ts_contract_id
        USING ERRCODE = 'P0001';
    END IF;

    IF v_effective_cooling_off_end IS NULL OR v_effective_cooling_off_end > NOW() THEN
      RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_DEBT: senet cannot be issued or collected before %',
        COALESCE(v_effective_cooling_off_end::text, 'UNSET_COOLING_OFF_WINDOW')
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Update payment/aidat cooling-off trigger function to use unified 1-yr extension rule
CREATE OR REPLACE FUNCTION public.enforce_tkhk6502_cooling_off_no_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_effective_cooling_off_end TIMESTAMPTZ;
  v_contract_status TEXT;
BEGIN
  IF NEW.ts_contract_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT public.effective_tkhk6502_cooling_off_end(
           c.cooling_off_ends_at,
           c.signed_at,
           c.withdrawal_form_delivered_at
         ),
         c.contract_status
    INTO v_effective_cooling_off_end, v_contract_status
    FROM public.timeshare_deed_contract c
   WHERE c.ts_contract_id = NEW.ts_contract_id;

  IF v_contract_status = 'CAYMA_RESCINDED' THEN
    RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_PAYMENT: payment blocked on rescinded contract %', NEW.ts_contract_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_effective_cooling_off_end IS NULL OR v_effective_cooling_off_end > NOW() THEN
    RAISE EXCEPTION 'TKHK6502_COOLING_OFF_NO_PAYMENT: payment cannot be collected before %',
      COALESCE(v_effective_cooling_off_end::text, 'UNSET_COOLING_OFF_WINDOW')
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Multi-VKN HOA GL Integrity: CHECK (seller_vkn_id IS NOT NULL) (N-P0-3)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_null_count INTEGER;
BEGIN
  SELECT COUNT(*)::int
    INTO v_null_count
    FROM public.hoa_gl_journal_entry
   WHERE seller_vkn_id IS NULL;

  IF v_null_count > 0 THEN
    -- Temporarily disable append-only & e-Defter triggers strictly for one-time
    -- deterministic VKN attribution backfill on legacy NULL rows.
    ALTER TABLE public.hoa_gl_journal_entry DISABLE TRIGGER hoa_gl_journal_entry_append_only;
    IF EXISTS (
      SELECT 1
        FROM pg_trigger
       WHERE tgname = 'trg_hoa_gl_journal_entry_edefter_lock'
         AND tgrelid = 'public.hoa_gl_journal_entry'::regclass
    ) THEN
      ALTER TABLE public.hoa_gl_journal_entry DISABLE TRIGGER trg_hoa_gl_journal_entry_edefter_lock;
    END IF;

    -- 2a. Scope contract-linked HOA GL entries directly to their contract's seller_vkn_id
    UPDATE public.hoa_gl_journal_entry g
       SET seller_vkn_id = c.seller_vkn_id
      FROM public.timeshare_deed_contract c
     WHERE g.seller_vkn_id IS NULL
       AND g.ts_contract_id = c.ts_contract_id
       AND c.seller_vkn_id IS NOT NULL;

    -- 2b. Scope batch-level HOA GL entries deterministically by explicit entity_role priority + ORDER BY
    UPDATE public.hoa_gl_journal_entry g
       SET seller_vkn_id = (
         SELECT v.vkn_id
           FROM public.legal_entity_vkn v
          WHERE v.tenant_id = g.tenant_id
            AND v.entity_role IN (
              'HOA',
              'TIMESHARE_HOA',
              'HOA_ASSOCIATION',
              'TIMESHARE_DEVELOPER',
              'OPERATOR_RESORT',
              'HOTEL_OPERATOR'
            )
          ORDER BY CASE v.entity_role
            WHEN 'HOA' THEN 1
            WHEN 'TIMESHARE_HOA' THEN 2
            WHEN 'HOA_ASSOCIATION' THEN 3
            WHEN 'TIMESHARE_DEVELOPER' THEN 4
            WHEN 'OPERATOR_RESORT' THEN 5
            ELSE 6
          END ASC,
          v.vkn_id ASC
          LIMIT 1
       )
     WHERE g.seller_vkn_id IS NULL;

    ALTER TABLE public.hoa_gl_journal_entry ENABLE TRIGGER hoa_gl_journal_entry_append_only;
    IF EXISTS (
      SELECT 1
        FROM pg_trigger
       WHERE tgname = 'trg_hoa_gl_journal_entry_edefter_lock'
         AND tgrelid = 'public.hoa_gl_journal_entry'::regclass
    ) THEN
      ALTER TABLE public.hoa_gl_journal_entry ENABLE TRIGGER trg_hoa_gl_journal_entry_edefter_lock;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'chk_hoa_gl_journal_entry_seller_vkn_not_null'
       AND conrelid = 'public.hoa_gl_journal_entry'::regclass
  ) THEN
    ALTER TABLE public.hoa_gl_journal_entry
      ADD CONSTRAINT chk_hoa_gl_journal_entry_seller_vkn_not_null
      CHECK (seller_vkn_id IS NOT NULL);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Monotonic KBS Event Sequence (O-P2-11)
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.kbs_event_seq START 1;

-- ---------------------------------------------------------------------------
-- 4. Lock-Off DAG Exclusivity Advisory Lock Serialization (O-P2-6)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_lock_off_unit_exclusivity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_conflict RECORD;
  v_lockoff_group_id UUID;
BEGIN
  IF NEW.assigned_unit_id IS NULL OR NEW.reservation_status NOT IN (
    'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
    'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
  ) THEN
    RETURN NEW;
  END IF;

  -- Resolve canonical root parent unit of the lock-off DAG group so concurrent
  -- parent and child bookings serialize on the exact same advisory xact lock.
  WITH RECURSIVE ancestors AS (
    SELECT e.parent_unit_id
      FROM public.lock_off_dag_edge e
     WHERE e.tenant_id = NEW.tenant_id
       AND e.child_unit_id = NEW.assigned_unit_id
    UNION
    SELECT e2.parent_unit_id
      FROM public.lock_off_dag_edge e2
      JOIN ancestors a ON a.parent_unit_id = e2.child_unit_id
     WHERE e2.tenant_id = NEW.tenant_id
  )
  SELECT MIN(parent_unit_id::text)::uuid
    INTO v_lockoff_group_id
    FROM ancestors;

  PERFORM pg_advisory_xact_lock(
    hashtext(NEW.tenant_id::text),
    hashtext('lockoff:' || COALESCE(v_lockoff_group_id::text, NEW.assigned_unit_id::text))
  );

  SELECT r.reservation_id, r.pnr_code, r.assigned_unit_id, r.reservation_status
    INTO v_conflict
    FROM public.reservation_master r
   WHERE r.tenant_id = NEW.tenant_id
     AND r.reservation_id <> NEW.reservation_id
     AND r.assigned_unit_id IS NOT NULL
     AND r.reservation_status IN (
       'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
       'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
     )
     AND daterange(r.arrival_date, r.departure_date, '[)') && daterange(NEW.arrival_date, NEW.departure_date, '[)')
     AND EXISTS (
       SELECT 1
         FROM public.lock_off_dag_edge e
        WHERE e.tenant_id = NEW.tenant_id
          AND (
            (e.parent_unit_id = NEW.assigned_unit_id AND e.child_unit_id = r.assigned_unit_id)
            OR
            (e.child_unit_id = NEW.assigned_unit_id AND e.parent_unit_id = r.assigned_unit_id)
          )
     )
   LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'LOCK_OFF_EXCLUSIVITY_CONFLICT: Unit % cannot be assigned (% to %) because linked lock-off unit % is active under reservation % (%)',
      NEW.assigned_unit_id, NEW.arrival_date, NEW.departure_date,
      v_conflict.assigned_unit_id, v_conflict.pnr_code, v_conflict.reservation_status
      USING ERRCODE = '23P01';
  END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Least-Privilege Grants for app_user
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT EXECUTE ON FUNCTION public.effective_tkhk6502_cooling_off_end(TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ) TO app_user;
    GRANT USAGE, SELECT ON SEQUENCE public.kbs_event_seq TO app_user;
  END IF;
END $$;
