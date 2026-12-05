-- ============================================================================
-- Migration 014: Sprint 02 — Cross-App Folio Integrity & DB Posting Guards
-- Target: PostgreSQL 17.11
-- ============================================================================

-- 1. Reservation-level No-Post flag (blocks POS/Minibar/Spa room charges when TRUE)
ALTER TABLE public.reservation_master
  ADD COLUMN IF NOT EXISTS no_post_flag BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Allow self-service private thermal baths without a fabricated therapist UUID
ALTER TABLE public.spa_appointment_booking
  ALTER COLUMN therapist_user_id DROP NOT NULL;

-- 3. DB-level guard: block ledger postings to CLOSED/LOCKED folio windows,
--    and block room-charge receivable postings to non-CHECKED_IN or no_post_flag reservations.
CREATE OR REPLACE FUNCTION public.enforce_open_folio_window_on_post()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_window_status VARCHAR;
  v_reservation_id UUID;
  v_res_status VARCHAR;
  v_no_post BOOLEAN;
BEGIN
  SELECT fw.window_status, fw.reservation_id
    INTO v_window_status, v_reservation_id
    FROM public.folio_window fw
   WHERE fw.folio_window_id = NEW.folio_window_id
     AND fw.tenant_id = NEW.tenant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FOLIO_WINDOW_NOT_FOUND: Folio window % does not exist for tenant %',
      NEW.folio_window_id, NEW.tenant_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_window_status IN ('CLOSED', 'LOCKED') THEN
    RAISE EXCEPTION 'FOLIO_WINDOW_CLOSED: Cannot post ledger entry to % folio window %',
      v_window_status, NEW.folio_window_id
      USING ERRCODE = 'P0001';
  END IF;

  IF v_reservation_id IS NOT NULL
     AND NEW.trx_code IN ('POS_ROOM_CHARGE', 'MINIBAR_AR', 'THERMAL_BATH_WINDOW2', 'SPA_ROOM_CHARGE')
  THEN
    SELECT rm.reservation_status, COALESCE(rm.no_post_flag, FALSE)
      INTO v_res_status, v_no_post
      FROM public.reservation_master rm
     WHERE rm.reservation_id = v_reservation_id
       AND rm.tenant_id = NEW.tenant_id;

    IF NOT FOUND OR v_res_status <> 'CHECKED_IN' THEN
      RAISE EXCEPTION 'ROOM_NOT_OCCUPIED_OR_NO_POST: Reservation % is not CHECKED_IN (status=%)',
        v_reservation_id, COALESCE(v_res_status, 'MISSING')
        USING ERRCODE = 'P0001';
    END IF;

    IF v_no_post THEN
      RAISE EXCEPTION 'ROOM_NOT_OCCUPIED_OR_NO_POST: Reservation % has no_post_flag enabled',
        v_reservation_id
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_folio_ledger_open_window_guard ON public.folio_ledger_entry;
CREATE TRIGGER trg_folio_ledger_open_window_guard
  BEFORE INSERT ON public.folio_ledger_entry
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_open_folio_window_on_post();

-- 4. Index for fast active room -> checked-in reservation lookups across POS/HK/SuperApp
CREATE INDEX IF NOT EXISTS idx_reservation_master_tenant_unit_status
  ON public.reservation_master (tenant_id, assigned_unit_id, reservation_status)
  WHERE reservation_status = 'CHECKED_IN';
