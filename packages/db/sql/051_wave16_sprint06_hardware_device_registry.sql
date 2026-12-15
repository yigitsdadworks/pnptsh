-- ============================================================================
-- Migration 051: Wave-16 Sprint 06 — Production Hardware Device Registry
--                (Force-RLS, app_user Least-Privilege Grants & Tenant Revision)
-- Closes: O-P0-6
-- Target: PostgreSQL 17.11
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.hardware_device_registry (
  device_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  device_code           VARCHAR(48) NOT NULL,
  device_kind           VARCHAR(32) NOT NULL CHECK (
    device_kind IN (
      'ESCPOS_PRINTER',
      'KALE_ENCODER',
      'OKC_GMP3',
      'EFT_POS',
      'MRZ_SCANNER',
      'MODBUS_PLC'
    )
  ),
  station_code          VARCHAR(48) NOT NULL,
  transport_kind        VARCHAR(24) NOT NULL CHECK (
    transport_kind IN (
      'TCP_RAW',
      'SERIAL_USB',
      'PCSC_NFC',
      'HTTPS_MTLS'
    )
  ),
  endpoint_host         VARCHAR(255) NOT NULL,
  endpoint_port         INT,
  mtls_cert_fingerprint VARCHAR(128),
  is_active             BOOLEAN NOT NULL DEFAULT true,
  health_status         VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN' CHECK (
    health_status IN ('ONLINE', 'DEGRADED', 'OFFLINE', 'UNKNOWN')
  ),
  last_heartbeat_at     TIMESTAMPTZ,
  last_error_detail     TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_hardware_device_registry_tenant_code UNIQUE (tenant_id, device_code)
);

CREATE INDEX IF NOT EXISTS idx_hardware_device_registry_tenant_kind_active
  ON public.hardware_device_registry (tenant_id, device_kind, is_active);

CREATE INDEX IF NOT EXISTS idx_hardware_device_registry_tenant_health_hb
  ON public.hardware_device_registry (tenant_id, health_status, last_heartbeat_at);

ALTER TABLE public.hardware_device_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hardware_device_registry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_hardware_device_registry_tenant ON public.hardware_device_registry;
CREATE POLICY rls_hardware_device_registry_tenant
  ON public.hardware_device_registry
  FOR ALL
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT SELECT, INSERT, UPDATE ON TABLE public.hardware_device_registry TO app_user;
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_tenant_rev_ins ON public.hardware_device_registry;
DROP TRIGGER IF EXISTS trg_tenant_rev_upd ON public.hardware_device_registry;
DROP TRIGGER IF EXISTS trg_tenant_rev_del ON public.hardware_device_registry;

CREATE TRIGGER trg_tenant_rev_ins
  AFTER INSERT ON public.hardware_device_registry
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

CREATE TRIGGER trg_tenant_rev_upd
  AFTER UPDATE ON public.hardware_device_registry
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();

CREATE TRIGGER trg_tenant_rev_del
  AFTER DELETE ON public.hardware_device_registry
  REFERENCING OLD TABLE AS old_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.record_tenant_revision_stmt();
