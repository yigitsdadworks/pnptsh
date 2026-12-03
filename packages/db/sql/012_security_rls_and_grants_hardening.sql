-- ============================================================================
-- Migration 012: Critical Security, Forced RLS & app_user Grants Hardening
-- Target: PostgreSQL 17.11 (Non-Superuser app_user Forced RLS Enforcement)
-- ============================================================================

-- 1. Tighten enforce_service_ticket_update_guards() on public.service_ticket
CREATE OR REPLACE FUNCTION public.enforce_service_ticket_update_guards()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tier SMALLINT := COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0);
  v_kind TEXT     := COALESCE(current_setting('app.current_actor_kind', true), '');
BEGIN
  IF NEW.tenant_id <> OLD.tenant_id
     OR NEW.ticket_no <> OLD.ticket_no
     OR COALESCE(NEW.created_by_user_id, '00000000-0000-0000-0000-000000000000'::uuid)
        <> COALESCE(OLD.created_by_user_id, '00000000-0000-0000-0000-000000000000'::uuid) THEN
    RAISE EXCEPTION 'IMMUTABLE_TICKET_IDENTITY_FIELDS';
  END IF;

  -- Strict Guest update guardrails: guests may only transition RESOLVED -> VERIFIED_CLOSED | REOPENED
  -- and may never alter routing, visibility, priority, creator ownership, visibility flag, or recovery cost.
  IF v_kind = 'GUEST' THEN
    IF NEW.target_department_no IS DISTINCT FROM OLD.target_department_no
       OR NEW.visibility_scope IS DISTINCT FROM OLD.visibility_scope
       OR NEW.priority_code IS DISTINCT FROM OLD.priority_code
       OR NEW.created_by_guest_profile_id IS DISTINCT FROM OLD.created_by_guest_profile_id
       OR NEW.is_guest_visible IS DISTINCT FROM OLD.is_guest_visible
       OR NEW.recovery_cost_try IS DISTINCT FROM OLD.recovery_cost_try THEN
      RAISE EXCEPTION 'FORBIDDEN_GUEST_TICKET_FIELD_MUTATION';
    END IF;

    IF NEW.ticket_status IS DISTINCT FROM OLD.ticket_status THEN
      IF NOT (OLD.ticket_status = 'RESOLVED' AND NEW.ticket_status IN ('VERIFIED_CLOSED', 'REOPENED')) THEN
        RAISE EXCEPTION 'FORBIDDEN_GUEST_TICKET_STATUS_TRANSITION';
      END IF;
    END IF;
  END IF;

  -- Strict low-tier Staff guardrails (privilege_tier < 20)
  IF v_kind = 'STAFF' AND v_tier < 20 THEN
    IF NEW.visibility_scope = 'EXECUTIVE_CONFIDENTIAL'
       AND OLD.visibility_scope IS DISTINCT FROM 'EXECUTIVE_CONFIDENTIAL' THEN
      RAISE EXCEPTION 'FORBIDDEN_VISIBILITY_UPGRADE_TO_EXEC';
    END IF;

    IF NEW.escalation_level IS DISTINCT FROM OLD.escalation_level THEN
      RAISE EXCEPTION 'FORBIDDEN_ESCALATION_LEVEL_MUTATION_REQUIRES_LEAD';
    END IF;

    IF NEW.created_by_guest_profile_id IS DISTINCT FROM OLD.created_by_guest_profile_id THEN
      RAISE EXCEPTION 'IMMUTABLE_GUEST_CREATOR_FIELD';
    END IF;
  END IF;

  IF NEW.visibility_scope <> OLD.visibility_scope AND v_kind <> 'SYSTEM_SLA_WORKER' THEN
    IF OLD.visibility_scope = 'EXECUTIVE_CONFIDENTIAL' AND v_tier < 40 THEN
      RAISE EXCEPTION 'FORBIDDEN_VISIBILITY_DOWNGRADE_FROM_EXEC';
    END IF;
    IF OLD.visibility_scope IN ('DEPT_LEAD_ONLY', 'ASSIGNEE_AND_LEAD')
       AND NEW.visibility_scope = 'DEPARTMENT_ALL'
       AND v_tier < 20 THEN
      RAISE EXCEPTION 'FORBIDDEN_VISIBILITY_DOWNGRADE_REQUIRES_LEAD';
    END IF;
  END IF;

  NEW.optimistic_lock_version := OLD.optimistic_lock_version + 1;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_service_ticket_update_guards ON public.service_ticket;
CREATE TRIGGER trg_service_ticket_update_guards
  BEFORE UPDATE ON public.service_ticket
  FOR EACH ROW EXECUTE FUNCTION public.enforce_service_ticket_update_guards();

-- 2. Tighten p_ticket_esc_log_insert policy on public.service_ticket_escalation_log
DROP POLICY IF EXISTS p_ticket_esc_log_insert ON public.service_ticket_escalation_log;
CREATE POLICY p_ticket_esc_log_insert ON public.service_ticket_escalation_log
  FOR INSERT WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (
      COALESCE(current_setting('app.current_actor_kind', true), '') = 'SYSTEM_SLA_WORKER'
      OR (
        COALESCE(current_setting('app.current_actor_kind', true), '') = 'STAFF'
        AND COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0) >= 20
        AND COALESCE(current_setting('app.current_is_ymm_auditor', true), 'false')::boolean = false
      )
    )
  );

-- 3. Backfill iam_staff_user.privilege_tier and is_department_lead
-- Tier 40: GM / EAM / SuperAdmin / Platform Admin / Ownership / Rooms Division Director
UPDATE public.iam_staff_user
   SET privilege_tier = 40
 WHERE privilege_tier < 40
   AND (
     role_code IN (
       'SUPER_ADMIN', 'SYSTEM_ADMIN', 'GM', 'EAM', 'GENERAL_MANAGER',
       'D01_GENERAL_MANAGER', 'D01_PLATFORM_SYSTEM_ADMINISTRATOR',
       'D01_RESIDENT_MANAGER_HOTEL_MANAGER', 'D01_EXECUTIVE_ASSISTANT_MANAGER',
       'D01_ROOMS_DIVISION_DIRECTOR', 'D01_BOARD_MEMBER_OWNERSHIP_REPRESENTATIVE',
       'D01_ASSET_MANAGER'
     )
   );

-- Tier 30: Duty / Night / Quality Managers
UPDATE public.iam_staff_user
   SET privilege_tier = 30
 WHERE privilege_tier < 30
   AND (
     role_code IN (
       'DUTY_MANAGER', 'NIGHT_MANAGER', 'QUALITY_MANAGER',
       'D05_ASSISTANT_FOM_DUTY_MANAGER', 'D05_NIGHT_MANAGER',
       'D06_NIGHT_MANAGER', 'D01_QUALITY_ASSURANCE_MANAGER', 'D01_QUALITY_MANAGER'
     )
     OR role_code ~* '(DUTY_MANAGER|NIGHT_MANAGER|QUALITY_.*MANAGER)'
   );

-- Tier 20: Department Leads / Managers / Supervisors / Directors / Chief Roles
UPDATE public.iam_staff_user
   SET privilege_tier = 20
 WHERE privilege_tier < 20
   AND (
     role_code IN (
       'EXECUTIVE_CHEF', 'CHIEF_ENGINEER', 'EXECUTIVE_HOUSEKEEPER',
       'FINANCIAL_CONTROLLER', 'FINANCE_CONTROLLER', 'FRONT_OFFICE_MANAGER',
       'SPA_DIRECTOR', 'FB_OUTLET_CAPTAIN'
     )
     OR role_code ~* '(_DIRECTOR|_MANAGER|_SUPERVISOR|_LEAD|_HEAD|_CAPTAIN|CHIEF_ENGINEER|EXECUTIVE_CHEF|EXECUTIVE_HOUSEKEEPER|FINANCIAL_CONTROLLER|FINANCE_CONTROLLER)'
   );

-- Sync is_department_lead flag with privilege_tier >= 20
UPDATE public.iam_staff_user
   SET is_department_lead = (privilege_tier >= 20)
 WHERE is_department_lead IS DISTINCT FROM (privilege_tier >= 20);

-- 4. Comprehensive non-superuser `app_user` grants across schema public
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE ON SCHEMA public TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO app_user;
  END IF;
END $$;
