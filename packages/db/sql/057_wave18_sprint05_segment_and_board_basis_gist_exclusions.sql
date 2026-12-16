-- ============================================================================
-- Migration 057: Wave-18 Sprint 05 — Stay-Segment & Board-Basis GiST Exclusions
--                and Segment-Scoped Reservation Master Unit Assignment Window
-- Target: PostgreSQL 17.11
-- ============================================================================
-- Closes:
-- - O-P2-6:  GiST overlap exclusion on public.reservation_stay_segment preventing
--            overlapping physical room stay segments per (tenant_id, unit_id), plus
--            segment-scoped unit_assigned_from_date on public.reservation_master so
--            mid-stay room moves into a unit vacated on moveDate never trigger a
--            false whole-stay overlap conflict.
-- - O-P2-10: GiST effective-period exclusion on public.board_basis_tax_component
--            preventing overlapping active effective date ranges for the same
--            (tenant_id, board_basis_code, component_code).
-- Idempotent forward-only DDL.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. reservation_stay_segment GiST overlap exclusion (O-P2-6)
ALTER TABLE public.reservation_stay_segment
  DROP CONSTRAINT IF EXISTS reservation_stay_segment_unit_date_excl;

ALTER TABLE public.reservation_stay_segment
  ADD CONSTRAINT reservation_stay_segment_unit_date_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    unit_id WITH =,
    daterange(segment_start, segment_end, '[)') WITH &&
  ) WHERE (unit_id IS NOT NULL);

-- 2. Segment-scoped unit assignment start date on reservation_master (O-P2-6)
--    Normal stays have unit_assigned_from_date = NULL (effective range = [arrival_date, departure_date)).
--    Mid-stay room moves set unit_assigned_from_date = splitDate so the GiST exclusion on
--    reservation_master covers [splitDate, departure_date) while prior unit occupancy is
--    protected by reservation_stay_segment_unit_date_excl on [arrival_date, splitDate).
ALTER TABLE public.reservation_master
  ADD COLUMN IF NOT EXISTS unit_assigned_from_date DATE;

ALTER TABLE public.reservation_master
  DROP CONSTRAINT IF EXISTS chk_reservation_master_unit_assigned_from;

ALTER TABLE public.reservation_master
  ADD CONSTRAINT chk_reservation_master_unit_assigned_from
  CHECK (
    unit_assigned_from_date IS NULL
    OR (unit_assigned_from_date >= arrival_date AND unit_assigned_from_date < departure_date)
  );

ALTER TABLE public.reservation_master
  DROP CONSTRAINT IF EXISTS reservation_master_unit_date_excl;

ALTER TABLE public.reservation_master
  ADD CONSTRAINT reservation_master_unit_date_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    assigned_unit_id WITH =,
    daterange(COALESCE(unit_assigned_from_date, arrival_date), departure_date, '[)') WITH &&
  ) WHERE (
    assigned_unit_id IS NOT NULL
    AND reservation_status = ANY (
      ARRAY[
        'CONFIRMED'::character varying,
        'RESERVED'::character varying,
        'GUARANTEED'::character varying,
        'OPTION'::character varying,
        'ASSIGNED'::character varying,
        'QUEUE_ROOM_HELD'::character varying,
        'TENTATIVE_OPTION'::character varying,
        'CHECKED_IN'::character varying
      ]::text[]
    )
  );

-- 3. board_basis_tax_component effective-period GiST exclusion (O-P2-10)
ALTER TABLE public.board_basis_tax_component
  DROP CONSTRAINT IF EXISTS board_basis_tax_component_effective_period_excl;

ALTER TABLE public.board_basis_tax_component
  ADD CONSTRAINT board_basis_tax_component_effective_period_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    board_basis_code WITH =,
    component_code WITH =,
    daterange(effective_from, COALESCE(effective_to + 1, DATE '9999-12-31'), '[)') WITH &&
  ) WHERE (is_active = true);
