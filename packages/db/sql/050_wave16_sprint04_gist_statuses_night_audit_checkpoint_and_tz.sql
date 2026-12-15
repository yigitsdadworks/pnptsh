-- ============================================================================
-- Migration 050: Wave-16 Sprint 04 — Widened GiST Inventory-Holding Exclusion,
--                Chunked Night Audit Checkpoints & Europe/Istanbul Spa Trigger
-- Closes: O-P1-3, O-P1-11, N-P2-3
-- Target: PostgreSQL 17.11
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- 1. Widened GiST Unit-Overlap Exclusion on public.reservation_master (O-P1-3)
--    Protects all canonical INVENTORY_HOLDING_STATUSES:
--    CONFIRMED, RESERVED, GUARANTEED, OPTION, ASSIGNED, QUEUE_ROOM_HELD,
--    TENTATIVE_OPTION, CHECKED_IN.
--    (Sharers share a single reservation_master row via reservation_stay_occupant.)
-- ---------------------------------------------------------------------------
WITH overlapping_later AS (
  SELECT r2.reservation_id
  FROM public.reservation_master r1
  JOIN public.reservation_master r2
    ON r1.tenant_id = r2.tenant_id
   AND r1.assigned_unit_id = r2.assigned_unit_id
   AND r1.reservation_id <> r2.reservation_id
   AND (r1.created_at < r2.created_at OR (r1.created_at = r2.created_at AND r1.reservation_id < r2.reservation_id))
  WHERE r1.assigned_unit_id IS NOT NULL
    AND r1.reservation_status IN (
      'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
      'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
    )
    AND r2.reservation_status IN (
      'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
      'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
    )
    AND daterange(r1.arrival_date, r1.departure_date, '[)') && daterange(r2.arrival_date, r2.departure_date, '[)')
)
UPDATE public.reservation_master
   SET assigned_unit_id = NULL
 WHERE reservation_id IN (SELECT reservation_id FROM overlapping_later);

ALTER TABLE public.reservation_master
  DROP CONSTRAINT IF EXISTS ex_reservation_unit_stay_overlap,
  DROP CONSTRAINT IF EXISTS reservation_master_unit_date_excl,
  ADD CONSTRAINT reservation_master_unit_date_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    assigned_unit_id WITH =,
    daterange(arrival_date, departure_date, '[)') WITH &&
  ) WHERE (
    assigned_unit_id IS NOT NULL
    AND reservation_status IN (
      'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
      'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
    )
  );

-- Also widen Lock-Off DAG mutual exclusivity trigger to all INVENTORY_HOLDING_STATUSES
CREATE OR REPLACE FUNCTION public.enforce_lock_off_unit_exclusivity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_conflict RECORD;
BEGIN
  IF NEW.assigned_unit_id IS NULL OR NEW.reservation_status NOT IN (
    'CONFIRMED', 'RESERVED', 'GUARANTEED', 'OPTION',
    'ASSIGNED', 'QUEUE_ROOM_HELD', 'TENTATIVE_OPTION', 'CHECKED_IN'
  ) THEN
    RETURN NEW;
  END IF;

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
-- 2. Chunked Night Audit Batch Checkpoints (O-P1-11)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.night_audit_batch_checkpoint (
  tenant_id           UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  business_date       DATE NOT NULL,
  job_id              UUID NOT NULL,
  total_stays         INT NOT NULL,
  processed_stays     INT NOT NULL DEFAULT 0,
  last_reservation_id UUID,
  status              VARCHAR(24) NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED')),
  started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, business_date)
);

CREATE INDEX IF NOT EXISTS idx_night_audit_batch_checkpoint_status
  ON public.night_audit_batch_checkpoint (tenant_id, status, updated_at DESC);

ALTER TABLE public.night_audit_batch_checkpoint ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.night_audit_batch_checkpoint FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_night_audit_batch_checkpoint_tenant ON public.night_audit_batch_checkpoint;
CREATE POLICY rls_night_audit_batch_checkpoint_tenant ON public.night_audit_batch_checkpoint
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE ON public.night_audit_batch_checkpoint TO app_user;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Property-Timezone Spa Trigger (N-P2-3)
--    Derive fallback appointment_date in Europe/Istanbul instead of UTC.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_spa_booking_effective_block_end_ts()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_service_buffer_mins integer := 0;
  v_effective_buffer_mins integer := 0;
  v_min_block_end timestamptz;
BEGIN
  IF NEW.appointment_end_ts <= NEW.appointment_start_ts THEN
    RAISE EXCEPTION 'SPA_INVALID_TIME_RANGE: appointment_end_ts (%) must be strictly after appointment_start_ts (%)',
      NEW.appointment_end_ts, NEW.appointment_start_ts
      USING ERRCODE = '22007';
  END IF;

  IF NEW.service_id IS NOT NULL THEN
    SELECT COALESCE(turnaround_buffer_mins, 0)
      INTO v_service_buffer_mins
      FROM public.spa_service_menu_item
     WHERE tenant_id = NEW.tenant_id
       AND service_id = NEW.service_id
     LIMIT 1;
    v_service_buffer_mins := GREATEST(0, COALESCE(v_service_buffer_mins, 0));
  END IF;

  IF COALESCE(NEW.requires_thermal_refill, false) THEN
    v_effective_buffer_mins := GREATEST(25, v_service_buffer_mins);
  ELSE
    v_effective_buffer_mins := v_service_buffer_mins;
  END IF;

  v_min_block_end := NEW.appointment_end_ts + make_interval(mins => v_effective_buffer_mins);

  IF NEW.effective_block_end_ts IS NULL OR NEW.effective_block_end_ts < v_min_block_end THEN
    NEW.effective_block_end_ts := v_min_block_end;
  END IF;

  IF NEW.appointment_date IS NULL THEN
    NEW.appointment_date := (NEW.appointment_start_ts AT TIME ZONE 'Europe/Istanbul')::date;
  END IF;

  RETURN NEW;
END;
$function$;
