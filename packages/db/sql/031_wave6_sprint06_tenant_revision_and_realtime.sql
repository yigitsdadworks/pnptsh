-- =============================================================================
-- Wave-6 Sprint 06: O(1) Trigger-Bumped tenant_revision, CMMS Equipment Assets
-- & Tenant-Scoped Cross-Lambda Realtime Event Outbox
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. O(1) Tenant Revision Counter on public.resort_tenant_campus (Opus P1-5 / Neon P1-4)
-- ---------------------------------------------------------------------------
ALTER TABLE public.resort_tenant_campus
  ADD COLUMN IF NOT EXISTS tenant_revision BIGINT NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.bump_campus_self_revision()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.tenant_revision = OLD.tenant_revision THEN
    NEW.tenant_revision := OLD.tenant_revision + 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bump_campus_self_revision ON public.resort_tenant_campus;
CREATE TRIGGER trg_bump_campus_self_revision
  BEFORE UPDATE ON public.resort_tenant_campus
  FOR EACH ROW
  EXECUTE FUNCTION public.bump_campus_self_revision();

CREATE OR REPLACE FUNCTION public.bump_tenant_revision()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_tenant_id := OLD.tenant_id;
  ELSE
    v_tenant_id := NEW.tenant_id;
  END IF;

  IF v_tenant_id IS NOT NULL THEN
    BEGIN
      UPDATE public.resort_tenant_campus
         SET tenant_revision = tenant_revision + 1
       WHERE tenant_id = v_tenant_id;
    EXCEPTION
      WHEN OTHERS THEN
        -- Ignore when parent campus row is simultaneously being cascaded/deleted
        NULL;
    END;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. CMMS Equipment Asset Registry for Live PM Asset Verification (Opus P2-4)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cmms_equipment_asset (
  asset_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  asset_code VARCHAR(64) NOT NULL,
  asset_qr_code VARCHAR(64) NULL,
  asset_name TEXT NOT NULL,
  unit_id UUID NULL REFERENCES public.physical_unit(unit_id) ON DELETE SET NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'HVAC_THERMAL',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_pm_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cmms_equipment_asset_tenant_code UNIQUE (tenant_id, asset_code)
);

CREATE INDEX IF NOT EXISTS idx_cmms_equipment_asset_tenant_qr
  ON public.cmms_equipment_asset (tenant_id, asset_qr_code)
  WHERE asset_qr_code IS NOT NULL;

ALTER TABLE public.cmms_equipment_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cmms_equipment_asset FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_cmms_equipment_asset_tenant ON public.cmms_equipment_asset;
CREATE POLICY rls_cmms_equipment_asset_tenant
  ON public.cmms_equipment_asset
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- 3. Tenant-Scoped Cross-Lambda Realtime Event Outbox (Opus P1-7)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.realtime_event_outbox (
  event_seq_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id UUID NOT NULL DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  topic VARCHAR(160) NOT NULL,
  event_name VARCHAR(96) NOT NULL,
  payload_jsonb JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_realtime_event_outbox_tenant_seq
  ON public.realtime_event_outbox (tenant_id, event_seq_id DESC);

CREATE INDEX IF NOT EXISTS idx_realtime_event_outbox_tenant_topic_seq
  ON public.realtime_event_outbox (tenant_id, topic, event_seq_id ASC);

ALTER TABLE public.realtime_event_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.realtime_event_outbox FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_realtime_event_outbox_tenant ON public.realtime_event_outbox;
CREATE POLICY rls_realtime_event_outbox_tenant
  ON public.realtime_event_outbox
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

CREATE OR REPLACE FUNCTION public.notify_realtime_event_outbox()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM pg_notify(
    'panoptesh_realtime_events',
    json_build_object(
      'eventSeqId', NEW.event_seq_id,
      'eventId', NEW.event_id::text,
      'tenantUuid', NEW.tenant_id::text,
      'topic', NEW.topic,
      'eventName', NEW.event_name
    )::text
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_realtime_event_outbox ON public.realtime_event_outbox;
CREATE TRIGGER trg_notify_realtime_event_outbox
  AFTER INSERT ON public.realtime_event_outbox
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_realtime_event_outbox();

-- ---------------------------------------------------------------------------
-- 4. Attach O(1) bump_tenant_revision() across ALL Core + Secondary Tables
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.table_name
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema
       AND t.table_name = c.table_name
     WHERE c.table_schema = 'public'
       AND t.table_type = 'BASE TABLE'
       AND c.column_name = 'tenant_id'
       AND c.table_name NOT IN (
         'resort_tenant_campus',
         'panoptesh_schema_migrations',
         'realtime_event_outbox',
         'superapp_rate_limit_bucket',
         'service_ticket_tenant_seq'
       )
     ORDER BY c.table_name
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_bump_tenant_revision ON public.%I;', rec.table_name);
    EXECUTE format(
      'CREATE TRIGGER trg_bump_tenant_revision AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.bump_tenant_revision();',
      rec.table_name
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 5. App User Role Grants
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cmms_equipment_asset TO app_user;
    GRANT SELECT, INSERT, DELETE ON TABLE public.realtime_event_outbox TO app_user;
    GRANT USAGE, SELECT ON SEQUENCE public.realtime_event_outbox_event_seq_id_seq TO app_user;
  END IF;
END $$;
