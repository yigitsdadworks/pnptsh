-- Wave-6 Sprint 05: Timeshare Cayma Refund Ledger, Medical/KVKK Explicit Consent,
-- Field-Level PII Encryption Columns, Mobile Key Sequence, and PG PCI Vault Store.

-- ---------------------------------------------------------------------------
-- 1. Spa Medical / Health Intake Explicit Consent (Opus P0-12)
-- ---------------------------------------------------------------------------
ALTER TABLE public.spa_health_intake_form
  ALTER COLUMN thermal_clearance_status SET DEFAULT 'PENDING_REVIEW',
  ALTER COLUMN kvkk_signed SET DEFAULT FALSE;

ALTER TABLE public.spa_health_intake_form
  ADD COLUMN IF NOT EXISTS kvkk_consent_timestamp TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS kvkk_consent_version TEXT NULL,
  ADD COLUMN IF NOT EXISTS clinical_notes_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'chk_spa_health_intake_clearance_status'
       AND conrelid = 'public.spa_health_intake_form'::regclass
  ) THEN
    ALTER TABLE public.spa_health_intake_form
      ADD CONSTRAINT chk_spa_health_intake_clearance_status
      CHECK (
        thermal_clearance_status IN (
          'PENDING_REVIEW',
          'CLEARED',
          'MEDICAL_HOLD',
          'CONTRAINDICATED_HOLD',
          'REJECTED'
        )
      ) NOT VALID;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. PII Field-Level AES-256-GCM Encryption & Key Versioning (Opus P1-9)
-- ---------------------------------------------------------------------------
ALTER TABLE public.golden_profile
  ADD COLUMN IF NOT EXISTS tckn_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS passport_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS clinical_notes_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS kvkk_consent_version TEXT NULL;

ALTER TABLE public.ftr_clinical_cure_session
  ADD COLUMN IF NOT EXISTS clinical_notes_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.infirmary_and_muster_log
  ADD COLUMN IF NOT EXISTS clinical_notes_encrypted TEXT NULL,
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.subject_encryption_keys
  ADD COLUMN IF NOT EXISTS key_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ NULL;

-- ---------------------------------------------------------------------------
-- 3. Monotonic Sequence & Signed Expiring Mobile Key Columns (Opus P2-7)
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.credential_media_pass_kale_seq
  AS INTEGER
  INCREMENT BY 1
  START WITH 1000
  MINVALUE 1
  NO CYCLE;

ALTER TABLE public.credential_media_pass
  ADD COLUMN IF NOT EXISTS key_token_hmac TEXT NULL,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL;

-- ---------------------------------------------------------------------------
-- 4. TKHK 6502 Timeshare Cayma Immutable Refund Payable Ledger (Opus P0-8)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ts_refund_payable (
  refund_payable_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  ts_contract_id UUID NOT NULL REFERENCES public.timeshare_deed_contract(ts_contract_id) ON DELETE CASCADE,
  buyer_profile_id UUID NOT NULL REFERENCES public.golden_profile(profile_id) ON DELETE CASCADE,
  journal_batch_id UUID NULL,
  refund_amount_try NUMERIC(18,2) NOT NULL CHECK (refund_amount_try >= 0),
  penalty_amount_try NUMERIC(18,2) NOT NULL DEFAULT 0.00 CHECK (penalty_amount_try >= 0),
  termination_mode VARCHAR(32) NOT NULL CHECK (
    termination_mode IN ('STATUTORY_14D_PENALTY_FREE', 'CONTRACTUAL_PENALTY')
  ),
  penalty_free BOOLEAN NOT NULL,
  statutory_window_verified BOOLEAN NOT NULL,
  notice_received_server_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  supervisor_approved_by UUID NULL REFERENCES public.iam_staff_user(user_id) ON DELETE SET NULL,
  voided_senet_count INTEGER NOT NULL DEFAULT 0,
  clawed_back_commission_count INTEGER NOT NULL DEFAULT 0,
  payable_status VARCHAR(24) NOT NULL DEFAULT 'ACCRUED' CHECK (
    payable_status IN ('ACCRUED', 'DISBURSED', 'SETTLED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ts_refund_payable_tenant_contract
  ON public.ts_refund_payable (tenant_id, ts_contract_id);

CREATE INDEX IF NOT EXISTS idx_ts_refund_payable_tenant_created
  ON public.ts_refund_payable (tenant_id, created_at DESC);

DROP TRIGGER IF EXISTS ts_refund_payable_append_only ON public.ts_refund_payable;
CREATE TRIGGER ts_refund_payable_append_only
  BEFORE DELETE OR UPDATE ON public.ts_refund_payable
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_append_only_ledger();

ALTER TABLE public.ts_refund_payable ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ts_refund_payable FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_ts_refund_payable_tenant ON public.ts_refund_payable;
CREATE POLICY rls_ts_refund_payable_tenant
  ON public.ts_refund_payable
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- 5. PostgreSQL-Backed PCI DSS Tokenization Vault Store (Opus P1-8)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pci_vault_token_store (
  token TEXT PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.resort_tenant_campus(tenant_id) ON DELETE CASCADE,
  encrypted_pan TEXT NOT NULL,
  pan_iv_hex VARCHAR(32) NOT NULL,
  pan_auth_tag_hex VARCHAR(32) NOT NULL,
  dek_wrapped TEXT NOT NULL,
  key_version INTEGER NOT NULL DEFAULT 1,
  last4 CHAR(4) NOT NULL,
  masked_pan VARCHAR(32) NOT NULL,
  brand VARCHAR(32) NOT NULL,
  exp_month SMALLINT NOT NULL CHECK (exp_month >= 1 AND exp_month <= 12),
  exp_year SMALLINT NOT NULL CHECK (exp_year >= 2020),
  cardholder_name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  rotated_at TIMESTAMPTZ NULL,
  expires_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_pci_vault_token_store_tenant_created
  ON public.pci_vault_token_store (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pci_vault_token_store_key_version
  ON public.pci_vault_token_store (tenant_id, key_version);

ALTER TABLE public.pci_vault_token_store ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pci_vault_token_store FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_pci_vault_token_store_tenant ON public.pci_vault_token_store;
CREATE POLICY rls_pci_vault_token_store_tenant
  ON public.pci_vault_token_store
  USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- 6. App User Role Grants
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    GRANT USAGE, SELECT ON SEQUENCE public.credential_media_pass_kale_seq TO app_user;
    GRANT SELECT, INSERT ON TABLE public.ts_refund_payable TO app_user;
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pci_vault_token_store TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.subject_encryption_keys TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.spa_health_intake_form TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.ftr_clinical_cure_session TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.infirmary_and_muster_log TO app_user;
    GRANT SELECT, INSERT, UPDATE ON TABLE public.credential_media_pass TO app_user;
  END IF;
END $$;
