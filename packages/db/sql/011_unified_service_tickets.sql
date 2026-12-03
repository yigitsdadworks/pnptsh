-- ============================================================================
-- Migration 011: Unified Inter-Departmental Communications & Service Ticket Engine
-- Target: PostgreSQL 17.11 (Forced Tenant + Actor/Role + Anti-IDOR RLS)
-- Benchmarked against: HotSOS, Actabl ALICE, Quore, OPERA Cloud, ElektraWeb
-- ============================================================================

-- 1. Extend iam_staff_user with explicit privilege tier & cross-dept supervision
-- Tiers: 10 = DEPT_STAFF, 20 = DEPT_LEAD, 30 = DUTY_MANAGER, 40 = EXECUTIVE_GLOBAL
ALTER TABLE public.iam_staff_user
  ADD COLUMN IF NOT EXISTS privilege_tier SMALLINT NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS is_department_lead BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS supervised_dept_nos SMALLINT[] NOT NULL DEFAULT ARRAY[]::SMALLINT[];

ALTER TABLE public.iam_staff_user
  DROP CONSTRAINT IF EXISTS chk_iam_staff_privilege_tier;
ALTER TABLE public.iam_staff_user
  ADD CONSTRAINT chk_iam_staff_privilege_tier
  CHECK (privilege_tier IN (10, 20, 30, 40));

CREATE INDEX IF NOT EXISTS idx_iam_staff_tenant_dept_tier
  ON public.iam_staff_user (tenant_id, department_no, privilege_tier)
  WHERE is_active = true;

-- Backfill executive tier for existing GM / SuperAdmin rows
UPDATE public.iam_staff_user
   SET privilege_tier = 40, is_department_lead = true
 WHERE role_code IN (
   'SUPER_ADMIN', 'GENERAL_MANAGER', 'D01_GENERAL_MANAGER',
   'D01_PLATFORM_SYSTEM_ADMINISTRATOR', 'D01_RESIDENT_MANAGER_HOTEL_MANAGER',
   'D01_EXECUTIVE_ASSISTANT_MANAGER', 'D01_ROOMS_DIVISION_DIRECTOR',
   'D01_BOARD_MEMBER_OWNERSHIP_REPRESENTATIVE', 'D01_ASSET_MANAGER'
 )
   AND privilege_tier < 40;

-- Backwards-compatible legacy link columns on existing operational tables
ALTER TABLE public.guest_concierge_request
  ADD COLUMN IF NOT EXISTS migrated_ticket_id UUID;

ALTER TABLE public.cmms_engineering_work_order
  ADD COLUMN IF NOT EXISTS source_ticket_id UUID;

ALTER TABLE public.hk_room_cleaning_task
  ADD COLUMN IF NOT EXISTS source_ticket_id UUID;

ALTER TABLE public.quality_dof_capa_case
  ADD COLUMN IF NOT EXISTS source_ticket_id UUID;

ALTER TABLE public.ts_opc_lead_tour
  ADD COLUMN IF NOT EXISTS source_ticket_id UUID;

-- 2. Concurrency-safe per-tenant ticket sequence (produces TKT-YYYY-000001)
CREATE TABLE IF NOT EXISTS public.service_ticket_tenant_seq (
  tenant_id    UUID PRIMARY KEY REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  last_seq_no  BIGINT NOT NULL DEFAULT 0
);

-- 3. SLA & Escalation Policy Matrix (bridges EXEC-13 exec_sla_escalation_and_report_schedule)
CREATE TABLE IF NOT EXISTS public.service_ticket_sla_policy (
  sla_policy_id              UUID PRIMARY KEY DEFAULT public.pg_uuidv7(),
  tenant_id                  UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  sla_rule_id                UUID REFERENCES public.exec_sla_escalation_and_report_schedule(rule_id) ON DELETE SET NULL,
  category_code              VARCHAR(32) NOT NULL,
  priority_code              VARCHAR(16) NOT NULL,
  default_target_dept_no     SMALLINT NOT NULL,
  default_visibility_scope   VARCHAR(32) NOT NULL DEFAULT 'DEPARTMENT_ALL',
  frt_target_minutes         INTEGER NOT NULL,
  resolution_target_minutes  INTEGER NOT NULL,
  pause_on_pending_guest     BOOLEAN NOT NULL DEFAULT true,
  l1_escalate_after_minutes  INTEGER NOT NULL,
  l1_target_role_code        VARCHAR(48) NOT NULL DEFAULT 'DEPT_LEAD',
  l2_escalate_after_minutes  INTEGER NOT NULL,
  l2_target_role_code        VARCHAR(48) NOT NULL DEFAULT 'D05_ASSISTANT_FOM_DUTY_MANAGER',
  l3_escalate_after_minutes  INTEGER NOT NULL,
  l3_target_role_code        VARCHAR(48) NOT NULL DEFAULT 'D01_GENERAL_MANAGER',
  night_delegation_enabled   BOOLEAN NOT NULL DEFAULT true,
  night_start_trt_hour       SMALLINT NOT NULL DEFAULT 23,
  night_end_trt_hour         SMALLINT NOT NULL DEFAULT 7,
  auto_spawn_dof_on_breach   BOOLEAN NOT NULL DEFAULT false,
  is_active                  BOOLEAN NOT NULL DEFAULT true,
  created_at                 TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_ticket_sla_policy_cat_prio UNIQUE (tenant_id, category_code, priority_code),
  CONSTRAINT chk_sla_policy_category CHECK (category_code IN (
    'REPAIR_CMMS', 'FNB_DISSATISFACTION', 'DEVREMULK_SALES_LEAD',
    'RESERVATION_INQUIRY', 'BILLING_FINANCE_DISPUTE', 'HOUSEKEEPING',
    'SPA_MEDICAL', 'VIP_RECOVERY', 'GENERAL_SUPPORT'
  )),
  CONSTRAINT chk_sla_policy_priority CHECK (priority_code IN ('CRITICAL_VIP', 'HIGH', 'NORMAL', 'LOW')),
  CONSTRAINT chk_sla_policy_target_dept CHECK (default_target_dept_no BETWEEN 1 AND 20 AND default_target_dept_no <> 18),
  CONSTRAINT chk_sla_policy_vis_scope CHECK (default_visibility_scope IN (
    'DEPARTMENT_ALL', 'DEPT_LEAD_ONLY', 'ASSIGNEE_AND_LEAD', 'EXECUTIVE_CONFIDENTIAL'
  )),
  CONSTRAINT chk_sla_ladder_monotonic CHECK (
    frt_target_minutes > 0
    AND l1_escalate_after_minutes > 0
    AND l2_escalate_after_minutes > l1_escalate_after_minutes
    AND l3_escalate_after_minutes >= l2_escalate_after_minutes
    AND resolution_target_minutes >= frt_target_minutes
  )
);

-- 4. Core Unified Service Ticket Table
CREATE TABLE IF NOT EXISTS public.service_ticket (
  ticket_id                     UUID PRIMARY KEY DEFAULT public.pg_uuidv7(),
  tenant_id                     UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  seller_vkn_id                 UUID REFERENCES public.legal_entity_vkn(vkn_id) ON DELETE SET NULL,
  profit_center_id              UUID REFERENCES public.profit_center_facility(profit_center_id) ON DELETE SET NULL,
  ticket_no                     VARCHAR(32) NOT NULL,
  business_date                 DATE NOT NULL,

  -- Inbound Channel & Call Center (CRO / CTI) Caller Intake
  inbound_channel               VARCHAR(24) NOT NULL,
  caller_name                   VARCHAR(160),
  caller_phone_e164             VARCHAR(20),
  caller_email                  VARCHAR(160),
  caller_language               CHAR(2) NOT NULL DEFAULT 'TR',
  cti_call_id                   VARCHAR(64),
  is_callback_requested         BOOLEAN NOT NULL DEFAULT false,
  callback_due_at               TIMESTAMPTZ(6),

  -- Classification & Content
  category_code                 VARCHAR(32) NOT NULL,
  subcategory_code              VARCHAR(48),
  reason_code                   VARCHAR(32),
  priority_code                 VARCHAR(16) NOT NULL DEFAULT 'NORMAL',
  subject                       VARCHAR(200) NOT NULL,
  description_text              TEXT NOT NULL,

  -- Routing, Ownership & Visibility Gatekeeper
  origin_department_no          SMALLINT NOT NULL,
  target_department_no          SMALLINT NOT NULL,
  visibility_scope              VARCHAR(32) NOT NULL DEFAULT 'DEPARTMENT_ALL',
  created_by_user_id            UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  created_by_guest_profile_id   UUID REFERENCES public.golden_profile(profile_id) ON DELETE SET NULL,
  assignee_user_id              UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  assigned_by_user_id           UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  watcher_user_ids              UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  is_guest_visible              BOOLEAN NOT NULL DEFAULT false,

  -- Lifecycle, Escalation Ladder & Transfer/Bounce Counters
  ticket_status                 VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  escalation_level              SMALLINT NOT NULL DEFAULT 0,
  last_escalated_at             TIMESTAMPTZ(6),
  escalated_to_user_id          UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  transfer_count                SMALLINT NOT NULL DEFAULT 0,
  reopen_count                  SMALLINT NOT NULL DEFAULT 0,

  -- SLA Timestamps & Pause Accounting (FRT / MTTR)
  sla_policy_id                 UUID REFERENCES public.service_ticket_sla_policy(sla_policy_id) ON DELETE SET NULL,
  frt_due_at                    TIMESTAMPTZ(6) NOT NULL,
  sla_due_at                    TIMESTAMPTZ(6) NOT NULL,
  sla_paused_at                 TIMESTAMPTZ(6),
  sla_paused_seconds            INTEGER NOT NULL DEFAULT 0,
  first_responded_at            TIMESTAMPTZ(6),
  acknowledged_at               TIMESTAMPTZ(6),
  started_at                    TIMESTAMPTZ(6),
  resolved_at                   TIMESTAMPTZ(6),
  verified_closed_at            TIMESTAMPTZ(6),
  reopened_at                   TIMESTAMPTZ(6),
  cancelled_at                  TIMESTAMPTZ(6),
  frt_breached                  BOOLEAN NOT NULL DEFAULT false,
  sla_breached                  BOOLEAN NOT NULL DEFAULT false,

  -- Service Recovery, Guest Satisfaction & Root-Cause Outcome
  recovery_offered_code         VARCHAR(32),
  recovery_cost_try             NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
  recovery_accepted             BOOLEAN,
  guest_csat_1to5               NUMERIC(3, 2),
  resolution_summary            TEXT,

  -- Typed Foreign-Key Integrations Across Campus Modules
  unit_id                       UUID REFERENCES public.physical_unit(unit_id) ON DELETE SET NULL,
  profile_id                    UUID REFERENCES public.golden_profile(profile_id) ON DELETE SET NULL,
  reservation_id                UUID REFERENCES public.reservation_master(reservation_id) ON DELETE SET NULL,
  folio_window_id               UUID REFERENCES public.folio_window(folio_window_id) ON DELETE SET NULL,
  pos_check_id                  UUID REFERENCES public.pos_check_header(pos_check_id) ON DELETE SET NULL,
  hk_task_id                    UUID REFERENCES public.hk_room_cleaning_task(hk_task_id) ON DELETE SET NULL,
  cmms_wo_id                    UUID REFERENCES public.cmms_engineering_work_order(wo_id) ON DELETE SET NULL,
  ts_contract_id                UUID REFERENCES public.timeshare_deed_contract(ts_contract_id) ON DELETE SET NULL,
  ts_tour_id                    UUID REFERENCES public.ts_opc_lead_tour(tour_id) ON DELETE SET NULL,
  dof_id                        UUID REFERENCES public.quality_dof_capa_case(dof_id) ON DELETE SET NULL,
  concierge_request_id          UUID REFERENCES public.guest_concierge_request(request_id) ON DELETE SET NULL,

  -- Idempotency (PWA Offline Outbox Replay) & Optimistic Concurrency
  client_idempotency_key        VARCHAR(128),
  optimistic_lock_version       INTEGER NOT NULL DEFAULT 1,
  created_at                    TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_service_ticket_tenant_no UNIQUE (tenant_id, ticket_no),
  CONSTRAINT chk_ticket_inbound_channel CHECK (inbound_channel IN (
    'CALL_CENTER', 'GUEST_SUPERAPP', 'WHATSAPP', 'FRONT_DESK',
    'RESTAURANT_POS', 'ROOM_SERVICE', 'STAFF_PWA', 'INSPECTION'
  )),
  CONSTRAINT chk_ticket_category CHECK (category_code IN (
    'REPAIR_CMMS', 'FNB_DISSATISFACTION', 'DEVREMULK_SALES_LEAD',
    'RESERVATION_INQUIRY', 'BILLING_FINANCE_DISPUTE', 'HOUSEKEEPING',
    'SPA_MEDICAL', 'VIP_RECOVERY', 'GENERAL_SUPPORT'
  )),
  CONSTRAINT chk_ticket_priority CHECK (priority_code IN ('CRITICAL_VIP', 'HIGH', 'NORMAL', 'LOW')),
  CONSTRAINT chk_ticket_visibility_scope CHECK (visibility_scope IN (
    'DEPARTMENT_ALL', 'DEPT_LEAD_ONLY', 'ASSIGNEE_AND_LEAD', 'EXECUTIVE_CONFIDENTIAL'
  )),
  CONSTRAINT chk_ticket_status CHECK (ticket_status IN (
    'OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'PENDING_GUEST',
    'TRANSFERRED', 'RESOLVED', 'VERIFIED_CLOSED', 'REOPENED', 'CANCELLED'
  )),
  CONSTRAINT chk_ticket_depts CHECK (
    origin_department_no BETWEEN 1 AND 20
    AND target_department_no BETWEEN 1 AND 20
    AND target_department_no <> 18
  ),
  CONSTRAINT chk_ticket_escalation_lvl CHECK (escalation_level BETWEEN 0 AND 3),
  CONSTRAINT chk_ticket_counters_nonneg CHECK (
    transfer_count >= 0 AND reopen_count >= 0 AND sla_paused_seconds >= 0 AND recovery_cost_try >= 0
  ),
  CONSTRAINT chk_ticket_caller_phone_e164 CHECK (
    caller_phone_e164 IS NULL OR caller_phone_e164 ~ '^\+[1-9][0-9]{6,18}$'
  ),
  CONSTRAINT chk_ticket_csat_range CHECK (guest_csat_1to5 IS NULL OR (guest_csat_1to5 >= 1.00 AND guest_csat_1to5 <= 5.00)),
  CONSTRAINT chk_ticket_creator_xor CHECK (
    created_by_user_id IS NOT NULL OR created_by_guest_profile_id IS NOT NULL
  ),
  CONSTRAINT chk_ticket_executive_never_guest_visible CHECK (
    visibility_scope <> 'EXECUTIVE_CONFIDENTIAL' OR is_guest_visible = false
  ),
  CONSTRAINT chk_ticket_terminal_timestamps CHECK (
    (ticket_status NOT IN ('RESOLVED', 'VERIFIED_CLOSED') OR resolved_at IS NOT NULL)
    AND (ticket_status <> 'VERIFIED_CLOSED' OR verified_closed_at IS NOT NULL)
    AND (ticket_status <> 'CANCELLED' OR cancelled_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_service_ticket_idempotency
  ON public.service_ticket (tenant_id, client_idempotency_key)
  WHERE client_idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ticket_dept_inbox
  ON public.service_ticket (tenant_id, target_department_no, ticket_status, priority_code, sla_due_at)
  WHERE ticket_status NOT IN ('VERIFIED_CLOSED', 'CANCELLED');

CREATE INDEX IF NOT EXISTS idx_ticket_assignee_active
  ON public.service_ticket (tenant_id, assignee_user_id, ticket_status, sla_due_at)
  WHERE assignee_user_id IS NOT NULL AND ticket_status NOT IN ('VERIFIED_CLOSED', 'CANCELLED');

CREATE INDEX IF NOT EXISTS idx_ticket_sla_scanner
  ON public.service_ticket (tenant_id, sla_due_at, escalation_level)
  WHERE ticket_status IN ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'TRANSFERRED', 'REOPENED')
    AND sla_paused_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_ticket_profile_phone
  ON public.service_ticket (tenant_id, caller_phone_e164)
  WHERE caller_phone_e164 IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ticket_entity_refs
  ON public.service_ticket (tenant_id, unit_id, reservation_id, pos_check_id, cmms_wo_id, hk_task_id, ts_contract_id);

CREATE INDEX IF NOT EXISTS idx_ticket_kpi_bizdate
  ON public.service_ticket (tenant_id, business_date, target_department_no, category_code);

-- 5. Immutable Append-Only Communication Thread & Audit Event Stream
CREATE TABLE IF NOT EXISTS public.service_ticket_event (
  event_id                 UUID PRIMARY KEY DEFAULT public.pg_uuidv7(),
  tenant_id                UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  ticket_id                UUID NOT NULL REFERENCES public.service_ticket(ticket_id) ON DELETE CASCADE,
  event_seq                BIGINT GENERATED ALWAYS AS IDENTITY,
  event_type               VARCHAR(32) NOT NULL,
  audience_scope           VARCHAR(24) NOT NULL DEFAULT 'INTERNAL_STAFF',
  actor_user_id            UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  actor_guest_profile_id   UUID REFERENCES public.golden_profile(profile_id) ON DELETE SET NULL,
  actor_role_code          VARCHAR(48),
  actor_department_no      SMALLINT,

  from_status              VARCHAR(24),
  to_status                VARCHAR(24),
  from_department_no       SMALLINT,
  to_department_no         SMALLINT,
  from_visibility_scope    VARCHAR(32),
  to_visibility_scope      VARCHAR(32),
  from_escalation_level    SMALLINT,
  to_escalation_level      SMALLINT,
  transfer_reason_code     VARCHAR(48),

  comment_body             TEXT,
  mentioned_user_ids       UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  attachment_uris          TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  metadata_jsonb           JSONB NOT NULL DEFAULT '{}'::jsonb,
  client_idempotency_key   VARCHAR(128),
  occurred_at              TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_ticket_event_type CHECK (event_type IN (
    'CREATED', 'COMMENT_INTERNAL', 'REPLY_GUEST', 'GUEST_REPLY',
    'ACKNOWLEDGED', 'ASSIGNED', 'REASSIGNED', 'STATUS_CHANGED',
    'VISIBILITY_CHANGED', 'PRIORITY_CHANGED', 'TRANSFERRED_DEPT',
    'ESCALATED_SLA', 'SLA_PAUSED', 'SLA_RESUMED', 'ENTITY_LINKED',
    'RESOLVED', 'VERIFIED_CLOSED', 'REOPENED', 'CANCELLED', 'CSAT_RECORDED'
  )),
  CONSTRAINT chk_ticket_event_audience CHECK (audience_scope IN (
    'INTERNAL_STAFF', 'GUEST_VISIBLE', 'LEAD_ONLY_AUDIT', 'EXEC_AUDIT'
  ))
);

CREATE INDEX IF NOT EXISTS idx_ticket_event_timeline
  ON public.service_ticket_event (tenant_id, ticket_id, occurred_at ASC, event_seq ASC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ticket_event_idempotency
  ON public.service_ticket_event (tenant_id, ticket_id, client_idempotency_key)
  WHERE client_idempotency_key IS NOT NULL;

DROP TRIGGER IF EXISTS trg_append_only_service_ticket_event ON public.service_ticket_event;
CREATE TRIGGER trg_append_only_service_ticket_event
  BEFORE UPDATE OR DELETE ON public.service_ticket_event
  FOR EACH ROW EXECUTE FUNCTION public.enforce_append_only_ledger();

-- 6. Polymorphic N:M Sub-Entity Link Table
CREATE TABLE IF NOT EXISTS public.service_ticket_entity_link (
  link_id                  UUID PRIMARY KEY DEFAULT public.pg_uuidv7(),
  tenant_id                UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  ticket_id                UUID NOT NULL REFERENCES public.service_ticket(ticket_id) ON DELETE CASCADE,
  entity_type              VARCHAR(36) NOT NULL,
  entity_id                UUID NOT NULL,
  link_role                VARCHAR(24) NOT NULL DEFAULT 'LINKED_CONTEXT',
  created_by_user_id       UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  created_at               TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_ticket_entity_link UNIQUE (tenant_id, ticket_id, entity_type, entity_id, link_role),
  CONSTRAINT chk_ticket_entity_type CHECK (entity_type IN (
    'CMMS_WORK_ORDER', 'HK_CLEANING_TASK', 'POS_CHECK', 'RESERVATION',
    'PHYSICAL_UNIT', 'GOLDEN_PROFILE', 'TIMESHARE_CONTRACT', 'OPC_TOUR',
    'DOF_CAPA_CASE', 'CONCIERGE_REQUEST', 'FOLIO_WINDOW', 'SHIFT_HANDOVER', 'BEO_EVENT'
  )),
  CONSTRAINT chk_ticket_link_role CHECK (link_role IN (
    'TRIGGER_SOURCE', 'SPAWNED_SUBTASK', 'BLOCKING_DEPENDENCY', 'LINKED_CONTEXT'
  ))
);

-- 7. Escalation Audit & Worker Idempotency Ledger
CREATE TABLE IF NOT EXISTS public.service_ticket_escalation_log (
  escalation_log_id        UUID PRIMARY KEY DEFAULT public.pg_uuidv7(),
  tenant_id                UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  ticket_id                UUID NOT NULL REFERENCES public.service_ticket(ticket_id) ON DELETE CASCADE,
  sla_cycle_no             SMALLINT NOT NULL DEFAULT 1,
  escalation_level         SMALLINT NOT NULL CHECK (escalation_level BETWEEN 1 AND 3),
  breach_kind              VARCHAR(32) NOT NULL,
  notified_role_code       VARCHAR(48) NOT NULL,
  notified_user_id         UUID REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  night_delegation_applied BOOLEAN NOT NULL DEFAULT false,
  dispatched_channels      TEXT[] NOT NULL DEFAULT ARRAY['PORTAL_SSE']::TEXT[],
  escalated_at             TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_ticket_escalation_once UNIQUE (tenant_id, ticket_id, sla_cycle_no, escalation_level, breach_kind),
  CONSTRAINT chk_escalation_breach_kind CHECK (breach_kind IN (
    'FRT_BREACH', 'SLA_L1_WARNING', 'SLA_L2_BREACH', 'SLA_L3_CRITICAL', 'BOUNCE_THRESHOLD'
  ))
);

-- Bidirectional Legacy FKs
ALTER TABLE public.guest_concierge_request
  DROP CONSTRAINT IF EXISTS fk_concierge_migrated_ticket,
  ADD CONSTRAINT fk_concierge_migrated_ticket
    FOREIGN KEY (migrated_ticket_id) REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

ALTER TABLE public.cmms_engineering_work_order
  DROP CONSTRAINT IF EXISTS fk_cmms_source_ticket,
  ADD CONSTRAINT fk_cmms_source_ticket
    FOREIGN KEY (source_ticket_id) REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

ALTER TABLE public.hk_room_cleaning_task
  DROP CONSTRAINT IF EXISTS fk_hk_source_ticket,
  ADD CONSTRAINT fk_hk_source_ticket
    FOREIGN KEY (source_ticket_id) REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

ALTER TABLE public.quality_dof_capa_case
  DROP CONSTRAINT IF EXISTS fk_dof_source_ticket,
  ADD CONSTRAINT fk_dof_source_ticket
    FOREIGN KEY (source_ticket_id) REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

ALTER TABLE public.ts_opc_lead_tour
  DROP CONSTRAINT IF EXISTS fk_opc_tour_source_ticket,
  ADD CONSTRAINT fk_opc_tour_source_ticket
    FOREIGN KEY (source_ticket_id) REFERENCES public.service_ticket(ticket_id) ON DELETE SET NULL;

-- ============================================================================
-- 8. Forced Tenant + Actor/Role + Anti-IDOR Row-Level Security
-- ============================================================================

ALTER TABLE public.service_ticket_tenant_seq     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_tenant_seq     FORCE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_sla_policy     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_sla_policy     FORCE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket                FORCE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_event          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_event          FORCE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_entity_link    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_entity_link    FORCE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_escalation_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_ticket_escalation_log FORCE ROW LEVEL SECURITY;

-- Tenant-scoped sequence & SLA policy policies
DROP POLICY IF EXISTS p_ticket_seq_tenant ON public.service_ticket_tenant_seq;
CREATE POLICY p_ticket_seq_tenant ON public.service_ticket_tenant_seq
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DROP POLICY IF EXISTS p_ticket_sla_policy_tenant ON public.service_ticket_sla_policy;
CREATE POLICY p_ticket_sla_policy_tenant ON public.service_ticket_sla_policy
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Deterministic Visibility Gatekeeper Function (Fail-Closed)
CREATE OR REPLACE FUNCTION public.can_actor_view_service_ticket(p_ticket public.service_ticket)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  WITH ctx AS (
    SELECT
      NULLIF(current_setting('app.current_tenant_id', true), '')::uuid          AS t_id,
      NULLIF(current_setting('app.current_user_id', true), '')::uuid            AS u_id,
      COALESCE(current_setting('app.current_actor_kind', true), '')             AS actor_kind,
      COALESCE(NULLIF(current_setting('app.current_department_no', true), '')::smallint, 0) AS dept_no,
      COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, -1) AS tier,
      COALESCE(NULLIF(current_setting('app.current_supervised_depts', true), '')::smallint[], ARRAY[]::smallint[]) AS sup_depts,
      COALESCE(current_setting('app.current_is_ymm_auditor', true), 'false')::boolean AS is_ymm
  )
  SELECT CASE
    WHEN ctx.t_id IS NULL OR p_ticket.tenant_id <> ctx.t_id THEN false
    WHEN ctx.actor_kind = 'SYSTEM_SLA_WORKER' AND ctx.tier = 99 THEN true
    WHEN ctx.u_id IS NULL THEN false
    WHEN ctx.actor_kind = 'STAFF' AND ctx.is_ymm = true THEN
      p_ticket.visibility_scope = 'DEPARTMENT_ALL'
      AND p_ticket.category_code IN ('BILLING_FINANCE_DISPUTE', 'DEVREMULK_SALES_LEAD')
    WHEN ctx.actor_kind = 'GUEST' THEN
      p_ticket.is_guest_visible = true
      AND p_ticket.visibility_scope <> 'EXECUTIVE_CONFIDENTIAL'
      AND (p_ticket.created_by_guest_profile_id = ctx.u_id OR p_ticket.profile_id = ctx.u_id)
    WHEN ctx.actor_kind = 'STAFF' THEN
      (ctx.tier >= 40)
      OR (p_ticket.created_by_user_id = ctx.u_id)
      OR (p_ticket.assignee_user_id = ctx.u_id)
      OR (ctx.u_id = ANY(p_ticket.watcher_user_ids))
      OR (
        CASE p_ticket.visibility_scope
          WHEN 'DEPARTMENT_ALL' THEN
            (p_ticket.target_department_no = ctx.dept_no)
            OR (p_ticket.target_department_no = ANY(ctx.sup_depts))
            OR (ctx.tier >= 30)
          WHEN 'DEPT_LEAD_ONLY' THEN
            (ctx.tier >= 30)
            OR (ctx.tier >= 20 AND (
                  p_ticket.target_department_no = ctx.dept_no
                  OR p_ticket.target_department_no = ANY(ctx.sup_depts)
                ))
          WHEN 'ASSIGNEE_AND_LEAD' THEN
            (ctx.tier >= 30)
            OR (ctx.tier >= 20 AND (
                  p_ticket.target_department_no = ctx.dept_no
                  OR p_ticket.target_department_no = ANY(ctx.sup_depts)
                ))
          WHEN 'EXECUTIVE_CONFIDENTIAL' THEN
            (ctx.tier >= 30 AND p_ticket.escalation_level >= 2)
          ELSE false
        END
      )
    ELSE false
  END
  FROM ctx;
$$;

DROP POLICY IF EXISTS p_service_ticket_select ON public.service_ticket;
CREATE POLICY p_service_ticket_select ON public.service_ticket
  FOR SELECT USING (public.can_actor_view_service_ticket(service_ticket));

DROP POLICY IF EXISTS p_service_ticket_insert ON public.service_ticket;
CREATE POLICY p_service_ticket_insert ON public.service_ticket
  FOR INSERT WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND COALESCE(current_setting('app.current_is_ymm_auditor', true), 'false')::boolean = false
    AND (
      (
        current_setting('app.current_actor_kind', true) = 'STAFF'
        AND created_by_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
      )
      OR (
        current_setting('app.current_actor_kind', true) = 'GUEST'
        AND created_by_guest_profile_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND inbound_channel = 'GUEST_SUPERAPP'
        AND is_guest_visible = true
        AND visibility_scope IN ('DEPARTMENT_ALL', 'DEPT_LEAD_ONLY')
      )
    )
  );

DROP POLICY IF EXISTS p_service_ticket_update ON public.service_ticket;
CREATE POLICY p_service_ticket_update ON public.service_ticket
  FOR UPDATE
  USING (
    public.can_actor_view_service_ticket(service_ticket)
    AND COALESCE(current_setting('app.current_is_ymm_auditor', true), 'false')::boolean = false
    AND (
      current_setting('app.current_actor_kind', true) = 'SYSTEM_SLA_WORKER'
      OR (
        current_setting('app.current_actor_kind', true) = 'STAFF'
        AND (
          COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0) >= 30
          OR (COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0) >= 20
              AND (target_department_no = COALESCE(NULLIF(current_setting('app.current_department_no', true), '')::smallint, 0)
                   OR target_department_no = ANY(COALESCE(NULLIF(current_setting('app.current_supervised_depts', true), '')::smallint[], ARRAY[]::smallint[]))))
          OR assignee_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
          OR created_by_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
          OR (visibility_scope = 'DEPARTMENT_ALL'
              AND target_department_no = COALESCE(NULLIF(current_setting('app.current_department_no', true), '')::smallint, 0))
        )
      )
      OR (
        current_setting('app.current_actor_kind', true) = 'GUEST'
        AND is_guest_visible = true
        AND created_by_guest_profile_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
      )
    )
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );

-- Update Integrity Guards Trigger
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

-- Event Thread RLS
DROP POLICY IF EXISTS p_ticket_event_select ON public.service_ticket_event;
CREATE POLICY p_ticket_event_select ON public.service_ticket_event
  FOR SELECT USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.service_ticket t
      WHERE t.ticket_id = service_ticket_event.ticket_id
        AND public.can_actor_view_service_ticket(t)
    )
    AND (
      COALESCE(current_setting('app.current_actor_kind', true), '') = 'SYSTEM_SLA_WORKER'
      OR (
        current_setting('app.current_actor_kind', true) = 'GUEST'
        AND audience_scope = 'GUEST_VISIBLE'
      )
      OR (
        current_setting('app.current_actor_kind', true) = 'STAFF'
        AND CASE audience_scope
          WHEN 'GUEST_VISIBLE'   THEN true
          WHEN 'INTERNAL_STAFF'  THEN true
          WHEN 'LEAD_ONLY_AUDIT' THEN COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0) >= 20
          WHEN 'EXEC_AUDIT'      THEN COALESCE(NULLIF(current_setting('app.current_privilege_tier', true), '')::smallint, 0) >= 40
          ELSE false
        END
      )
    )
  );

DROP POLICY IF EXISTS p_ticket_event_insert ON public.service_ticket_event;
CREATE POLICY p_ticket_event_insert ON public.service_ticket_event
  FOR INSERT WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND COALESCE(current_setting('app.current_is_ymm_auditor', true), 'false')::boolean = false
    AND EXISTS (
      SELECT 1 FROM public.service_ticket t
      WHERE t.ticket_id = service_ticket_event.ticket_id
        AND public.can_actor_view_service_ticket(t)
    )
    AND (
      current_setting('app.current_actor_kind', true) <> 'GUEST'
      OR (audience_scope = 'GUEST_VISIBLE' AND event_type IN ('CREATED', 'GUEST_REPLY', 'REOPENED', 'VERIFIED_CLOSED', 'CSAT_RECORDED'))
    )
  );

-- Entity Link & Escalation Log RLS
DROP POLICY IF EXISTS p_ticket_link_select ON public.service_ticket_entity_link;
CREATE POLICY p_ticket_link_select ON public.service_ticket_entity_link
  FOR SELECT USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.service_ticket t
      WHERE t.ticket_id = service_ticket_entity_link.ticket_id
        AND public.can_actor_view_service_ticket(t)
    )
  );

DROP POLICY IF EXISTS p_ticket_link_insert ON public.service_ticket_entity_link;
CREATE POLICY p_ticket_link_insert ON public.service_ticket_entity_link
  FOR INSERT WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.service_ticket t
      WHERE t.ticket_id = service_ticket_entity_link.ticket_id
        AND public.can_actor_view_service_ticket(t)
    )
  );

DROP POLICY IF EXISTS p_ticket_esc_log_select ON public.service_ticket_escalation_log;
CREATE POLICY p_ticket_esc_log_select ON public.service_ticket_escalation_log
  FOR SELECT USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.service_ticket t
      WHERE t.ticket_id = service_ticket_escalation_log.ticket_id
        AND public.can_actor_view_service_ticket(t)
    )
  );

DROP POLICY IF EXISTS p_ticket_esc_log_insert ON public.service_ticket_escalation_log;
CREATE POLICY p_ticket_esc_log_insert ON public.service_ticket_escalation_log
  FOR INSERT WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );

-- ============================================================================
-- 9. Operational Response-Time & Quality KPI View (respects caller's RLS via security_invoker)
-- ============================================================================
CREATE OR REPLACE VIEW public.v_service_ticket_dept_kpi
WITH (security_invoker = true) AS
SELECT
  tenant_id,
  target_department_no,
  COUNT(*)                                                                                   AS total_tickets,
  COUNT(*) FILTER (WHERE ticket_status NOT IN ('VERIFIED_CLOSED', 'CANCELLED'))              AS active_backlog,
  COUNT(*) FILTER (WHERE ticket_status IN ('RESOLVED', 'VERIFIED_CLOSED'))                   AS resolved_tickets,
  COUNT(*) FILTER (WHERE escalation_level >= 1 AND ticket_status NOT IN ('VERIFIED_CLOSED', 'CANCELLED')) AS escalated_active,
  COUNT(*) FILTER (WHERE sla_breached = true)                                                AS sla_breached_count,
  COUNT(*) FILTER (WHERE frt_breached = true)                                                AS frt_breached_count,
  COUNT(*) FILTER (WHERE transfer_count >= 1)                                                AS transferred_count,
  COUNT(*) FILTER (WHERE reopen_count >= 1)                                                  AS reopened_count,
  ROUND(AVG(EXTRACT(EPOCH FROM (first_responded_at - created_at)) / 60.0)
        FILTER (WHERE first_responded_at IS NOT NULL), 2)                                    AS avg_frt_minutes,
  ROUND(AVG(GREATEST(0, EXTRACT(EPOCH FROM (resolved_at - created_at)) - sla_paused_seconds) / 60.0)
        FILTER (WHERE resolved_at IS NOT NULL), 2)                                           AS avg_mttr_minutes,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE resolved_at IS NOT NULL AND sla_breached = false)
    / NULLIF(COUNT(*) FILTER (WHERE resolved_at IS NOT NULL), 0),
    1
  )                                                                                          AS sla_compliance_pct,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE transfer_count >= 1)
    / NULLIF(COUNT(*), 0),
    1
  )                                                                                          AS bounce_rate_pct,
  ROUND(AVG(guest_csat_1to5) FILTER (WHERE guest_csat_1to5 IS NOT NULL), 2)                  AS avg_csat_1to5
FROM public.service_ticket
GROUP BY tenant_id, target_department_no;

-- ============================================================================
-- 10. Privileges for Non-Superuser RLS Role `app_user`
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE ON SCHEMA public TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      public.service_ticket_tenant_seq,
      public.service_ticket_sla_policy,
      public.service_ticket,
      public.service_ticket_event,
      public.service_ticket_entity_link,
      public.service_ticket_escalation_log
    TO app_user;
    GRANT SELECT ON public.v_service_ticket_dept_kpi TO app_user;
    GRANT SELECT, INSERT, UPDATE ON
      public.iam_staff_user,
      public.cmms_engineering_work_order,
      public.hk_room_cleaning_task,
      public.guest_concierge_request,
      public.quality_dof_capa_case,
      public.ts_opc_lead_tour
    TO app_user;
    GRANT SELECT ON
      public.resort_tenant_campus,
      public.legal_entity_vkn,
      public.profit_center_facility,
      public.physical_unit,
      public.golden_profile,
      public.reservation_master,
      public.folio_window,
      public.pos_check_header,
      public.timeshare_deed_contract,
      public.exec_sla_escalation_and_report_schedule
    TO app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
    GRANT EXECUTE ON FUNCTION public.can_actor_view_service_ticket(public.service_ticket) TO app_user;
    GRANT EXECUTE ON FUNCTION public.pg_uuidv7() TO app_user;
  END IF;
END $$;
