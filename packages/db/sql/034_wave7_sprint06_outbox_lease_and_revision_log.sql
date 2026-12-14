-- =============================================================================
-- Migration 034: Wave-7 Sprint 06 — Outbox Lease Ownership & Append-Only
-- Tenant Revision Event Log (replaces hot-row resort_tenant_campus trigger)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Outbox Lease Ownership & Delivery Attempt Counter (W7-06.1)
-- ---------------------------------------------------------------------------
ALTER TABLE public.integration_transactional_outbox
  ADD COLUMN IF NOT EXISTS locked_by UUID NULL,
  ADD COLUMN IF NOT EXISTS delivery_attempt_count INTEGER NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 2. Append-Only Tenant Revision Event Log (W7-06.4)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenant_revision_event (
  rev_id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_tenant_revision_event_tenant_rev
  ON public.tenant_revision_event (tenant_id, rev_id DESC);

ALTER TABLE public.tenant_revision_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_revision_event FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_tenant_revision_event_tenant ON public.tenant_revision_event;
CREATE POLICY rls_tenant_revision_event_tenant
  ON public.tenant_revision_event
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, DELETE ON TABLE public.tenant_revision_event TO app_user;
    GRANT USAGE, SELECT ON SEQUENCE public.tenant_revision_event_rev_id_seq TO app_user;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Statement-Level Trigger Function (W7-06.4)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_tenant_revision_stmt()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.tenant_revision_event (tenant_id)
    SELECT DISTINCT tenant_id FROM old_rows WHERE tenant_id IS NOT NULL;
  ELSE
    INSERT INTO public.tenant_revision_event (tenant_id)
    SELECT DISTINCT tenant_id FROM new_rows WHERE tenant_id IS NOT NULL;
  END IF;
  RETURN NULL;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Replace Per-Row Triggers with Statement-Level Triggers (W7-06.4)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.table_name,
           cls.relkind,
           EXISTS (SELECT 1 FROM pg_inherits inh WHERE inh.inhrelid = cls.oid) AS is_inh_child
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema
       AND t.table_name = c.table_name
      JOIN pg_namespace ns
        ON ns.nspname = c.table_schema
      JOIN pg_class cls
        ON cls.relnamespace = ns.oid
       AND cls.relname = c.table_name
     WHERE c.table_schema = 'public'
       AND t.table_type = 'BASE TABLE'
       AND c.column_name = 'tenant_id'
       AND c.table_name NOT IN (
         'resort_tenant_campus',
         'panoptesh_schema_migrations',
         'realtime_event_outbox',
         'superapp_rate_limit_bucket',
         'service_ticket_tenant_seq',
         'tenant_revision_event',
         'actor_header_jti_seen'
       )
     ORDER BY c.table_name
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_bump_tenant_revision ON public.%I;', rec.table_name);

    IF rec.relkind IN ('p', 'v', 'm') OR rec.is_inh_child THEN
      RAISE NOTICE 'Skipping statement trigger on public.% (relkind=%, is_inh_child=%)',
        rec.table_name, rec.relkind, rec.is_inh_child;
      CONTINUE;
    END IF;

    EXECUTE format('DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.%I;', rec.table_name);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.%I;', rec.table_name);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.%I;', rec.table_name);

    EXECUTE format(
      'CREATE TRIGGER trg_tenant_rev_ins AFTER INSERT ON public.%I REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();',
      rec.table_name
    );
    EXECUTE format(
      'CREATE TRIGGER trg_tenant_rev_upd AFTER UPDATE ON public.%I REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();',
      rec.table_name
    );
    EXECUTE format(
      'CREATE TRIGGER trg_tenant_rev_del AFTER DELETE ON public.%I REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();',
      rec.table_name
    );
  END LOOP;
END $$;

-- Also attach statement triggers to public.resort_tenant_campus so business-date changes bump revision
DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.resort_tenant_campus;
CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.resort_tenant_campus
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.resort_tenant_campus;
CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.resort_tenant_campus
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.record_tenant_revision_stmt();

DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.resort_tenant_campus;
CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.resort_tenant_campus
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.record_tenant_revision_stmt();

-- Drop legacy per-row hot-row function (keep trg_bump_campus_self_revision & tenant_revision column)
DROP FUNCTION IF EXISTS public.bump_tenant_revision() CASCADE;
