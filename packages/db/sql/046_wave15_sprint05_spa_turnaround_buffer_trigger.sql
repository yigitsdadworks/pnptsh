-- Wave-15 Sprint 05 (N-P2-1): Honor non-thermal spa turnaround_buffer_mins in DB trigger
-- while preserving the 25-minute thermal refill minimum when requires_thermal_refill = true.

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
    NEW.appointment_date := (NEW.appointment_start_ts AT TIME ZONE 'UTC')::date;
  END IF;

  RETURN NEW;
END;
$function$;
