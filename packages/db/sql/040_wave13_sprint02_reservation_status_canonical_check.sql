-- ============================================================================
-- Migration 040: Wave-13 Sprint 02 — Canonical Reservation Status CHECK
-- ============================================================================
-- Closes: P0-01 (Systemic CHECKED_IN vs IN_HOUSE reservation status split-brain).
-- 1. Normalizes any legacy public.reservation_master rows where
--    reservation_status = 'IN_HOUSE' to canonical 'CHECKED_IN'.
-- 2. Enforces CHECK constraint chk_reservation_master_status_canonical on
--    public.reservation_master(reservation_status), explicitly banning
--    'IN_HOUSE' on reservation_master (reserving 'IN_HOUSE' strictly for
--    public.reservation_stay_occupant.occupant_status).
-- Idempotent DDL (DROP CONSTRAINT IF EXISTS / ADD CONSTRAINT).
-- ============================================================================

UPDATE public.reservation_master
   SET reservation_status = 'CHECKED_IN'
 WHERE reservation_status = 'IN_HOUSE';

ALTER TABLE public.reservation_master
  DROP CONSTRAINT IF EXISTS chk_reservation_master_status_canonical,
  ADD CONSTRAINT chk_reservation_master_status_canonical
  CHECK (
    reservation_status IN (
      'INQUIRY',
      'TENTATIVE_OPTION',
      'CONFIRMED',
      'RESERVED',
      'GUARANTEED',
      'OPTION',
      'ASSIGNED',
      'QUEUE_ROOM_HELD',
      'CHECKED_IN',
      'CHECKED_OUT',
      'CANCELLED',
      'NO_SHOW'
    )
  );
