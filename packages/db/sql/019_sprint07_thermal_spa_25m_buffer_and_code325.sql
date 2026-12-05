-- =============================================================================
-- Sprint 07: Thermal Spa 5D Scheduling, 25-Minute Thermal Sanitization Buffer
--            GiST Exclusion, Real PG Therapist Roster/Commissions & KDVK 13/l (Code 325)
-- =============================================================================

-- 1. Extend public.spa_appointment_booking with 25-minute thermal buffer column,
--    lifecycle timestamps, folio linkage, and KDVK Art. 13/l Code 325 tracking.
ALTER TABLE public.spa_appointment_booking
  ADD COLUMN IF NOT EXISTS effective_block_end_ts timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS reservation_id uuid REFERENCES public.reservation_master(reservation_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS folio_window_id uuid REFERENCES public.folio_window(folio_window_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS folio_entry_id uuid REFERENCES public.folio_ledger_entry(entry_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS health_tourism_dossier_id uuid REFERENCES public.health_tourism_exemption_dossier(dossier_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_code_325_exempt boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kdv_exemption_code character varying(16),
  ADD COLUMN IF NOT EXISTS requires_medical_clearance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS checked_in_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS service_started_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS no_show_at timestamp(6) with time zone;

-- Backfill effective_block_end_ts for any existing rows
UPDATE public.spa_appointment_booking
   SET effective_block_end_ts = appointment_end_ts
     + CASE WHEN COALESCE(requires_thermal_refill, false) THEN interval '25 minutes' ELSE interval '0 minutes' END
 WHERE effective_block_end_ts IS NULL;

ALTER TABLE public.spa_appointment_booking
  ALTER COLUMN effective_block_end_ts SET NOT NULL;

-- Trigger function to keep effective_block_end_ts strictly synchronized with
-- appointment_end_ts + mandatory 25-minute thermal sanitization & refill buffer.
CREATE OR REPLACE FUNCTION public.sync_spa_booking_effective_block_end_ts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.appointment_end_ts <= NEW.appointment_start_ts THEN
    RAISE EXCEPTION 'SPA_INVALID_TIME_RANGE: appointment_end_ts (%) must be strictly after appointment_start_ts (%)',
      NEW.appointment_end_ts, NEW.appointment_start_ts
      USING ERRCODE = '22007';
  END IF;

  NEW.effective_block_end_ts := NEW.appointment_end_ts + (
    CASE
      WHEN COALESCE(NEW.requires_thermal_refill, false) THEN interval '25 minutes'
      ELSE interval '0 minutes'
    END
  );

  IF NEW.appointment_date IS NULL THEN
    NEW.appointment_date := (NEW.appointment_start_ts AT TIME ZONE 'UTC')::date;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_spa_booking_effective_block_end_ts ON public.spa_appointment_booking;
CREATE TRIGGER trg_spa_booking_effective_block_end_ts
  BEFORE INSERT OR UPDATE OF appointment_start_ts, appointment_end_ts, requires_thermal_refill
  ON public.spa_appointment_booking
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_spa_booking_effective_block_end_ts();

-- Enforce canonical Spa appointment lifecycle statuses
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.spa_appointment_booking'::regclass
       AND conname = 'chk_spa_booking_lifecycle_status'
  ) THEN
    ALTER TABLE public.spa_appointment_booking
      ADD CONSTRAINT chk_spa_booking_lifecycle_status
      CHECK (booking_status IN ('BOOKED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'VOIDED'));
  END IF;
END $$;

-- Recreate Cabin GiST Exclusion Constraint using effective_block_end_ts (includes 25-min thermal buffer)
ALTER TABLE public.spa_appointment_booking
  DROP CONSTRAINT IF EXISTS spa_appointment_cabin_excl,
  ADD CONSTRAINT spa_appointment_cabin_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    cabin_id WITH =,
    tstzrange(appointment_start_ts, effective_block_end_ts, '[)') WITH &&
  ) WHERE (booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));

-- Recreate Therapist GiST Exclusion Constraint (non-null therapist only, active statuses)
ALTER TABLE public.spa_appointment_booking
  DROP CONSTRAINT IF EXISTS spa_appointment_therapist_excl,
  ADD CONSTRAINT spa_appointment_therapist_excl
  EXCLUDE USING gist (
    tenant_id WITH =,
    therapist_user_id WITH =,
    tstzrange(appointment_start_ts, appointment_end_ts, '[)') WITH &&
  ) WHERE (therapist_user_id IS NOT NULL AND booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'));

CREATE INDEX IF NOT EXISTS idx_spa_booking_therapist_date
  ON public.spa_appointment_booking (tenant_id, therapist_user_id, appointment_date)
  WHERE therapist_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_spa_booking_cabin_window
  ON public.spa_appointment_booking (tenant_id, cabin_id, appointment_start_ts, effective_block_end_ts);

-- 2. Extend public.spa_therapist_roster with real shift windows & commission rate
ALTER TABLE public.spa_therapist_roster
  ADD COLUMN IF NOT EXISTS commission_rate_pct numeric(5,2) NOT NULL DEFAULT 15.00,
  ADD COLUMN IF NOT EXISTS shift_start_time time without time zone NOT NULL DEFAULT '08:00:00',
  ADD COLUMN IF NOT EXISTS shift_end_time time without time zone NOT NULL DEFAULT '22:00:00',
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

-- 3. Extend public.spa_service_menu_item with medical clearance & classification metadata
ALTER TABLE public.spa_service_menu_item
  ADD COLUMN IF NOT EXISTS requires_medical_clearance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS service_classification character varying(24) NOT NULL DEFAULT 'AESTHETIC_WELLNESS';

-- 4. Link public.spa_health_intake_form to golden_profile and physician clearance
ALTER TABLE public.spa_health_intake_form
  ADD COLUMN IF NOT EXISTS guest_profile_id uuid REFERENCES public.golden_profile(profile_id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS physician_cleared_by uuid REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS physician_cleared_at timestamp(6) with time zone;

CREATE INDEX IF NOT EXISTS idx_spa_health_intake_guest_profile
  ON public.spa_health_intake_form (tenant_id, guest_profile_id, signed_at DESC)
  WHERE guest_profile_id IS NOT NULL;

-- 5. Add GİB KDV exemption reason code column on folio_ledger_entry (e.g. '325' for KDVK 13/l)
ALTER TABLE public.folio_ledger_entry
  ADD COLUMN IF NOT EXISTS kdv_exemption_code character varying(16);

-- 6. Therapist Commission Ledger (persisted upon COMPLETED appointment)
CREATE TABLE IF NOT EXISTS public.spa_therapist_commission_ledger (
  commission_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  spa_booking_id uuid NOT NULL UNIQUE REFERENCES public.spa_appointment_booking(spa_booking_id) ON DELETE CASCADE,
  therapist_user_id uuid NOT NULL,
  service_id uuid REFERENCES public.spa_service_menu_item(service_id) ON DELETE SET NULL,
  business_date date NOT NULL,
  gross_service_amount_try numeric(18,2) NOT NULL CHECK (gross_service_amount_try >= 0),
  commission_rate_pct numeric(5,2) NOT NULL CHECK (commission_rate_pct >= 0 AND commission_rate_pct <= 100),
  commission_amount_try numeric(18,2) NOT NULL CHECK (commission_amount_try >= 0),
  ledger_status character varying(24) NOT NULL DEFAULT 'ACCRUED',
  accrued_at timestamp(6) with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_spa_therapist_commission_tenant_therapist
  ON public.spa_therapist_commission_ledger (tenant_id, therapist_user_id, business_date);

ALTER TABLE public.spa_therapist_commission_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_therapist_commission_ledger FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_therapist_commission_ledger_tenant ON public.spa_therapist_commission_ledger;
CREATE POLICY rls_spa_therapist_commission_ledger_tenant
  ON public.spa_therapist_commission_ledger
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 7. Thermal Cabin 25-Minute Sanitization Turnaround Task Table
CREATE TABLE IF NOT EXISTS public.spa_cabin_sanitization_task (
  sanitization_task_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  spa_booking_id uuid NOT NULL UNIQUE REFERENCES public.spa_appointment_booking(spa_booking_id) ON DELETE CASCADE,
  cabin_id uuid NOT NULL REFERENCES public.spa_cabin_resource(cabin_id) ON DELETE CASCADE,
  window_start_ts timestamp(6) with time zone NOT NULL,
  window_end_ts timestamp(6) with time zone NOT NULL,
  buffer_minutes smallint NOT NULL DEFAULT 25,
  task_status character varying(24) NOT NULL DEFAULT 'PENDING_SANITIZATION',
  completed_at timestamp(6) with time zone,
  created_at timestamp(6) with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_spa_cabin_sanitization_tenant_cabin
  ON public.spa_cabin_sanitization_task (tenant_id, cabin_id, task_status);

ALTER TABLE public.spa_cabin_sanitization_task ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_cabin_sanitization_task FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_spa_cabin_sanitization_task_tenant ON public.spa_cabin_sanitization_task;
CREATE POLICY rls_spa_cabin_sanitization_task_tenant
  ON public.spa_cabin_sanitization_task
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 8. Ensure non-superuser app_user retains full DML permissions on all Spa & Medical tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_appointment_booking TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_cabin_resource TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_service_menu_item TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_therapist_roster TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_health_intake_form TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_therapist_commission_ledger TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.spa_cabin_sanitization_task TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.health_tourism_exemption_dossier TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ftr_clinical_cure_session TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.folio_ledger_entry TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.folio_window TO app_user;
  END IF;
END $$;
