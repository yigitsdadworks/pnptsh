-- =============================================================================
-- Sprint 06: Housekeeping Supervisor Gate, Discrepancy Ops (DND / SLEEP_OUT / SKIP)
--            & CMMS Work Order Lifecycle (OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> VERIFIED)
-- =============================================================================

-- 1. Housekeeping Task Inspection Audit & Discrepancy Columns
ALTER TABLE public.hk_room_cleaning_task
  ADD COLUMN IF NOT EXISTS inspected_by_user_id uuid REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discrepancy_reported_by_user_id uuid REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS discrepancy_reported_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS discrepancy_notes text,
  ADD COLUMN IF NOT EXISTS discrepancy_resolved_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS discrepancy_ticket_id uuid REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.hk_room_cleaning_task'::regclass
       AND conname = 'chk_hk_sleep_skip_discrepancy'
  ) THEN
    ALTER TABLE public.hk_room_cleaning_task
      ADD CONSTRAINT chk_hk_sleep_skip_discrepancy
      CHECK (sleep_skip_discrepancy IN ('NONE', 'DND', 'SLEEP_OUT', 'SKIP'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_hk_task_active_discrepancy
  ON public.hk_room_cleaning_task (tenant_id, sleep_skip_discrepancy)
  WHERE sleep_skip_discrepancy <> 'NONE';

CREATE INDEX IF NOT EXISTS idx_hk_task_inspection_queue
  ON public.hk_room_cleaning_task (tenant_id, task_status, inspector_requested_at)
  WHERE task_status IN ('CLEAN', 'CLEAN_DONE', 'CLEAN_UNINSPECTED', 'FAILED_RECLEAN');

-- 2. CMMS Work Order Full Lifecycle & OOO/OOS Release Tracking
ALTER TABLE public.cmms_engineering_work_order
  ADD COLUMN IF NOT EXISTS started_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS verified_at timestamp(6) with time zone,
  ADD COLUMN IF NOT EXISTS verified_by_user_id uuid REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS previous_hk_condition_status character varying(32);

CREATE INDEX IF NOT EXISTS idx_cmms_wo_unit_status
  ON public.cmms_engineering_work_order (tenant_id, unit_id, wo_status)
  WHERE unit_id IS NOT NULL;

-- 3. Align Housekeeping Supervisor privilege tier >= 30 for inspection approval gate
UPDATE public.iam_staff_user
   SET privilege_tier = 30
 WHERE privilege_tier < 30
   AND role_code IN (
     'HOUSEKEEPING_SUP',
     'HOUSEKEEPING_SUPERVISOR',
     'D07_FLOOR_SUPERVISOR',
     'EXECUTIVE_HOUSEKEEPER',
     'D07_EXECUTIVE_HOUSEKEEPER',
     'D07_ASSISTANT_EXECUTIVE_HOUSEKEEPER'
   );

-- Ensure non-superuser app_user retains full DML permissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.hk_room_cleaning_task TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.cmms_engineering_work_order TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.physical_unit TO app_user;
  END IF;
END $$;
