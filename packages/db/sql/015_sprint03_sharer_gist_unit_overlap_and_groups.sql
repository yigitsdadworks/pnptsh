-- ============================================================================
-- Migration 015: Sprint 03 — Front Office PMS Lifecycle, Sharer GiST Fix,
--                Unit-Date Overlap GiST, Lock-Off Mutual Exclusivity & Stay Segments
-- Target: PostgreSQL 17.11
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Drop broken unit-date GiST constraint on reservation_stay_occupant that
--    crashed (23P01) whenever adding a 2nd guest sharer to the same room/dates.
ALTER TABLE public.reservation_stay_occupant
  DROP CONSTRAINT IF EXISTS unit_stay_occupant_excl;

-- Deduplicate any pre-existing (tenant_id, reservation_id, profile_id) rows
WITH ranked_occ AS (
  SELECT stay_id,
         ROW_NUMBER() OVER (PARTITION BY tenant_id, reservation_id, profile_id ORDER BY created_at ASC, stay_id ASC) AS rn
  FROM public.reservation_stay_occupant
)
DELETE FROM public.reservation_stay_occupant
WHERE stay_id IN (SELECT stay_id FROM ranked_occ WHERE rn > 1);

-- Replace with unique constraint on (tenant_id, reservation_id, profile_id)
-- so multiple sharers can occupy the same room/dates cleanly while preventing duplicate profile rows on the same reservation.
ALTER TABLE public.reservation_stay_occupant
  DROP CONSTRAINT IF EXISTS uq_reservation_stay_occupant_res_profile,
  ADD CONSTRAINT uq_reservation_stay_occupant_res_profile
  UNIQUE (tenant_id, reservation_id, profile_id);

-- 2. Resolve any legacy overlapping CONFIRMED/CHECKED_IN unit assignments before adding GiST
WITH overlapping_later AS (
  SELECT r2.reservation_id
  FROM public.reservation_master r1
  JOIN public.reservation_master r2
    ON r1.tenant_id = r2.tenant_id
   AND r1.assigned_unit_id = r2.assigned_unit_id
   AND r1.reservation_id <> r2.reservation_id
   AND (r1.created_at < r2.created_at OR (r1.created_at = r2.created_at AND r1.reservation_id < r2.reservation_id))
  WHERE r1.assigned_unit_id IS NOT NULL
    AND r1.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
    AND r2.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
    AND daterange(r1.arrival_date, r1.departure_date, '[)') && daterange(r2.arrival_date, r2.departure_date, '[)')
)
UPDATE public.reservation_master
   SET assigned_unit_id = NULL
 WHERE reservation_id IN (SELECT reservation_id FROM overlapping_later);

-- Add partial GiST exclusion constraint on reservation_master preventing double-selling any physical unit
ALTER TABLE public.reservation_master
  DROP CONSTRAINT IF EXISTS reservation_master_unit_date_excl,
  ADD CONSTRAINT reservation_master_unit_date_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    assigned_unit_id WITH =,
    daterange(arrival_date, departure_date, '[)') WITH &&
  ) WHERE (assigned_unit_id IS NOT NULL AND reservation_status IN ('CONFIRMED', 'CHECKED_IN'));

-- 3. Lock-Off DAG parent/child mutual exclusivity trigger on reservation_master
CREATE OR REPLACE FUNCTION public.enforce_lock_off_unit_exclusivity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_conflict RECORD;
BEGIN
  IF NEW.assigned_unit_id IS NULL OR NEW.reservation_status NOT IN ('CONFIRMED', 'CHECKED_IN') THEN
    RETURN NEW;
  END IF;

  SELECT r.reservation_id, r.pnr_code, r.assigned_unit_id, r.reservation_status
    INTO v_conflict
    FROM public.reservation_master r
   WHERE r.tenant_id = NEW.tenant_id
     AND r.reservation_id <> NEW.reservation_id
     AND r.assigned_unit_id IS NOT NULL
     AND r.reservation_status IN ('CONFIRMED', 'CHECKED_IN')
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

DROP TRIGGER IF EXISTS trg_reservation_master_lock_off_excl ON public.reservation_master;
CREATE TRIGGER trg_reservation_master_lock_off_excl
  BEFORE INSERT OR UPDATE OF assigned_unit_id, arrival_date, departure_date, reservation_status
  ON public.reservation_master
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_lock_off_unit_exclusivity();

-- 4. Stay segments table for mid-stay room moves & split-night stays
CREATE TABLE IF NOT EXISTS public.reservation_stay_segment (
  segment_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  reservation_id   UUID NOT NULL REFERENCES public.reservation_master(reservation_id) ON DELETE CASCADE,
  unit_id          UUID NOT NULL REFERENCES public.physical_unit(unit_id) ON DELETE RESTRICT,
  category_id      UUID REFERENCES public.unit_category(category_id) ON DELETE SET NULL,
  segment_start    DATE NOT NULL,
  segment_end      DATE NOT NULL,
  nightly_rate_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  move_reason      TEXT,
  created_at       TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_reservation_stay_segment_dates CHECK (segment_end >= segment_start)
);

CREATE INDEX IF NOT EXISTS idx_reservation_stay_segment_tenant_res
  ON public.reservation_stay_segment (tenant_id, reservation_id, segment_start);

ALTER TABLE public.reservation_stay_segment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservation_stay_segment FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_reservation_stay_segment_tenant ON public.reservation_stay_segment;
CREATE POLICY rls_reservation_stay_segment_tenant ON public.reservation_stay_segment
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.reservation_stay_segment TO app_user;
  END IF;
END $$;
