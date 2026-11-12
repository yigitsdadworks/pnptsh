# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 4A (Part 1 of 2): Complete Canonical Database Schema (`PostgreSQL 16+ DDL`) — Governance, Multi-VKN, Dual-Plane AI (`Step 7`), Physical Units (`DAG`), `RMS`, CRS, B2B Tour Operators, MICE, Front Office & Operational Finance (`Depts 01–06 & 16` — `79 Tables in Part 1`)

> **Architectural Scope of Step 4A (`Part 1 + Part 2 = 153 Canonical PostgreSQL 16+ Tables` across All 20 Departments):**
> * **Part 1 (`STEP_4A_DATABASE_SCHEMA_AND_ERD.md` — This File, `79 Tables` across Sections 1–6):**
>   * **Section 1 / Domain 1 (`Dept 01 & Step 7 Dual-Plane AI`):** Multi-VKN Legal Entities, Fiscal Series, Two-Tier Policy Toggles, Tax Registry, RBAC, Maker-Checker, Crypto-Shredding Audit, Shift Handover Logbook, Internal Event Bus, Versioned `MetricRegistry`, Local AI Proposal Staging (`ai_action_proposal`), Quarantined Frontier Recommendations (`ai_recommendation`), Structural Export Audit (`structural_export_audit_log`), Resumable Ingest Sources, Three-Margin & Six-Component Exact Variance Snapshots (`commercial_margin_variance_snapshot`), Quality DÖF/CAPA Investigations (`quality_dof_capa_case`), and Entity Collaboration Mentions (`entity_collaboration_mention`) (`24 Tables: 1.01..1.24`)
>   * **Section 2 / Domain 2 (`Depts 02 & 05`):** Buildings, Physical Units, Lock-Off `DAG`, Orthogonal States, Inventory Leases, Rate Plans, Completed-Month Child Brackets (`0..215m`), Packages, Season Calendar & Channel Manager (`14 Tables: 2.01..2.14`, plus Demand Pace Snapshot 2.15 / 15 Tables Total)
>   * **Section 3 / Domain 3 (`Depts 03 & 04`):** 360° Golden Profile, Document History, Household Graph, Allergies, B2B Tour Operator Contracts (`EB`, `SPO`, Allotments, `EB` Advance Pool, *Fiyat Kontrol*), Group Blocks, Divisible MICE Spaces & `BEO` Redlines (`11 Tables: 3.01..3.11`, plus 3.12..3.15 MICE/BEO / 17 Tables Total)
>   * **Section 4 / Domain 4 (`Depts 05, 06 & 16`):** Reservations, Staggered Sharer Sub-Stays, `Kale Kilit` & MIFARE Passes, `Pay-by-Link` Intents, `N`-Window Double-Entry Folios (`1 Window = 1 Seller VKN`), Folio Routing Rules, Cashier Shifts/Blind Drops, Night Audit, Income Audit, Concierge/Bell/Valet/Transfers/Passengers, City Ledger (`AR`), Gross-Bucket *Kur Farkı*, `KDV-2` OTA Recon, Retail Tenant Leases & `Logo REST API` Sync (`14 Tables: 4.01..4.14`, plus 4.14B..4.20 / 23 Tables Total)
>   * **Section 5 / Section 6 Overview:** Section 5 (`9 tables: 5.01..5.09`), Section 6 (`7 tables: 6.01..6.07`). Total in Part 1 = 79 tables (`24 + 15 + 17 + 23 = 79 Tables`).
> * **Part 2 ([`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md) — `74 Tables` across Sections 7–14):**
>   * **Sections 7–14 / Domains 5–9 (`Depts 07–15, 17–20`):** Section 7, Section 8 (`6 tables: 8.01..8.06`), Section 9 (`10 tables: 9.01..9.10`), Section 10, Section 11 (`7 tables: 11.01..11.07`), Section 12 (`8 tables: 12.01..12.08`), Section 13 (`11 tables: 13.01..13.11`), and Section 14 (`15 + 22 + 17 + 11 + 9 = 74 Tables`).

---

## 1. Global Storage Engine Rules & Precision Standards (`@panoptesh/db` Enforcement)

1. **Strict Fixed-Point Arithmetic (`Zero Binary Float` — Enforced by `arch.test.ts`):**
   * Monetary columns use `NUMERIC(18, 4)` for unit prices/rates and `NUMERIC(18, 2)` for posted ledger amounts (`mapped to Decimal.js in @panoptesh/kernel`), paired with `currency_code CHAR(3)` and `tcmb_fx_rate NUMERIC(18, 6)`. Raw `Float` types and JS `Number(x.amount)` / `+x.price` coercions are banned by static AST tests (`test:arch`).
   * Fractional *Devremülk* ownership shares use exact integer rationals (`period_co_owner_num / period_co_owner_den` and `tapu_unit_share_num / tapu_unit_share_den`).
2. **Dual Timestamp Discipline (`business_date` vs. `wall_clock_ts`):**
   * Every operational and financial transaction records both `business_date DATE NOT NULL` (advanced by `PMS-10` Night Audit) and `created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()` (true calendar wall-clock timestamp for GİB `e-Fatura / e-Arşiv` compliance).
3. **Append-Only Financial & Audit Ledgers (`src/apply-constraints.ts` + Non-Superuser `app_user`):**
   * `folio_ledger_entry`, `package_allowance_ledger`, `pos_check_line`, `wms_stock_movement_ledger`, and `audit_trail_events` revoke `UPDATE` and `DELETE` from `app_user` and attach PostgreSQL `<table_name>_append_only` triggers (`tested by db_enforcement.test.ts`); corrections post strictly as linked reversal rows (`reverses_entry_id` / `reverses_check_line_id`), while mutable kitchen preparation status lives in `pos_kds_ticket_state`.
4. **Multi-Property `tenant_id` Scoping & Row-Level Security (`EXEC-12` Readiness):**
   * Every tenant-owned root table carries `tenant_id UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id)` with natural-code `UNIQUE` constraints scoped as `UNIQUE (tenant_id, <code_column>)` and enforced by PostgreSQL Row-Level Security (`RLS` on `NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`) with `ALTER TABLE ... FORCE ROW LEVEL SECURITY`.

---

## 2. Section 1 / Domain 1: Governance, Multi-VKN, Policy Toggles, RBAC, Dual-Plane AI & Crypto-Shredding Audit (`Dept 01 & Step 7` — `24 Tables: 1.01..1.24`)

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- RFC 9562 PostgreSQL 16+ Compatible UUIDv7 Generator Function
CREATE OR REPLACE FUNCTION pg_uuidv7() RETURNS uuid LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    v_time_ms BIGINT := floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint;
    v_bytes   BYTEA  := decode(lpad(to_hex(v_time_ms), 12, '0'), 'hex') || gen_random_bytes(10);
BEGIN
    v_bytes := set_byte(v_bytes, 6, (get_byte(v_bytes, 6) & 15) | 112); -- version 7 (0111)
    v_bytes := set_byte(v_bytes, 8, (get_byte(v_bytes, 8) & 63) | 128); -- variant RFC 4122 (10)
    RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;

-- 1.01 Multi-Tenant Campus Master
CREATE TABLE resort_tenant_campus (
    tenant_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campus_code             VARCHAR(24) NOT NULL UNIQUE, -- e.g. 'NARVEN_BOLU'
    campus_name             TEXT NOT NULL,
    current_business_date   DATE NOT NULL,
    night_audit_cutoff_time TIME NOT NULL DEFAULT '03:00:00',
    default_currency        CHAR(3) NOT NULL DEFAULT 'TRY',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 1.02 Legal Entities (Multi-VKN) & Dual HOA Mode (FIN-02 / EXEC-04C)
CREATE TYPE hoa_fiscal_mode_enum AS ENUM (
    'NON_KDV_KMK_SITE_YONETIMI',       -- Mode 1: Issues non-KDV Aidat Tahsilat Makbuzu
    'COMMERCIAL_MGMT_COMPANY_E_FATURA' -- Mode 2: Issues KDV e-Fatura / e-Arsiv
);

CREATE TABLE legal_entity_vkn (
    vkn_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    vkn_tax_number          VARCHAR(11) NOT NULL UNIQUE,
    legal_title             TEXT NOT NULL,
    tax_office_name         TEXT NOT NULL,
    mersis_no               VARCHAR(20),
    entity_role             VARCHAR(32) NOT NULL
        CHECK (entity_role IN ('HOTEL_OPCO', 'TIMESHARE_DEVCO', 'HOA_SITE_MGMT', 'MEDICAL_CLINIC', 'RETAIL_TENANT')),
    hoa_fiscal_mode         hoa_fiscal_mode_enum,
    health_tourism_cert_no  VARCHAR(64),
    logo_company_nr         SMALLINT NOT NULL,
    logo_period_nr          SMALLINT NOT NULL,
    e_defter_locked_until   DATE NOT NULL DEFAULT '2025-12-31',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 1.03 Profit Centers & Composable Sub-Facilities (EXEC-04B)
CREATE TABLE profit_center_facility (
    profit_center_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    facility_code           VARCHAR(24) NOT NULL UNIQUE,
    facility_name_tr        TEXT NOT NULL,
    department_no           SMALLINT NOT NULL CHECK (department_no BETWEEN 1 AND 20),
    usali_schedule_code     VARCHAR(16) NOT NULL,
    logo_cost_center_code   VARCHAR(32) NOT NULL,
    scheduling_engine_mode  VARCHAR(16) NOT NULL DEFAULT 'NONE'
        CHECK (scheduling_engine_mode IN ('NONE', 'DAG_ROOM_NIGHT', 'SPA_5D_SLOT', 'MICE_DAG_SLOT')),
    e_adisyon_obligated     BOOLEAN NOT NULL DEFAULT FALSE,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE
);

-- 1.04 Gapless 3-Character GİB Fiscal Series Registry (FIN-02)
CREATE TABLE fiscal_series_registry (
    series_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vkn_id                  UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    document_type           VARCHAR(24) NOT NULL
        CHECK (document_type IN ('E_FATURA', 'E_ARSIV', 'E_IRSALIYE', 'E_ADISYON', 'GIDER_PUSULASI', 'AIDAT_MAKBUZU')),
    emitter_channel         VARCHAR(16) NOT NULL
        CHECK (emitter_channel IN ('EDGE_FO', 'EDGE_POS', 'CLOUD_WEB', 'LOGO_DIRECT')),
    series_prefix           CHAR(3) NOT NULL,
    fiscal_year             SMALLINT NOT NULL,
    last_assigned_seq       BIGINT NOT NULL DEFAULT 0,
    UNIQUE (vkn_id, document_type, series_prefix, fiscal_year)
);

-- 1.05 Two-Tier Admin Policy Toggles (Engine 7, EXEC-04C)
CREATE TYPE policy_enforcement_mode_enum AS ENUM (
    'STRICT_BLOCK',
    'SUPERVISOR_PIN_OVERRIDE',
    'WARNING_WITH_AUDIT_TASK',
    'DISABLED'
);

CREATE TABLE admin_policy_toggles (
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    policy_code             VARCHAR(64) NOT NULL,
    policy_tier             VARCHAR(24) NOT NULL
        CHECK (policy_tier IN ('TIER_1_OPERATIONAL', 'TIER_2_STATUTORY_PROTECTED')),
    enforcement_mode        policy_enforcement_mode_enum NOT NULL,
    threshold_numeric       NUMERIC(18, 4),
    action_payload_jsonb    JSONB NOT NULL DEFAULT '{}'::jsonb, -- e.g. route_to_clean_station_kds, post_folio_charge, offer_aidat_offset
    updated_by_user_id      UUID NOT NULL,
    legal_2fa_approval_id   UUID,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_id, policy_code),
    CONSTRAINT chk_statutory_not_disabled
        CHECK (policy_tier <> 'TIER_2_STATUTORY_PROTECTED' OR enforcement_mode <> 'DISABLED')
);

-- 1.06 Effective-Dated Statutory Tax & Parameter Schedule (EXEC-04C)
-- Seeded with: KDV_RETAIL_STAPLE_FOOD = 1.0000%, KDV_ROOM_FNB = 10.0000%, KDV_ALCOHOL_GENERAL = 20.0000%,
-- KDV_EXEMPT_HEALTH_13L = 0.0000% (Code 325), KONAKLAMA_VERGISI = 1.0000% / 2.0000%, TGA_TURIZM_PAYI = 0.5000% (Law 7183 & 7491 binde bes)
CREATE TABLE statutory_tax_rate_schedule (
    tax_schedule_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tax_type_code           VARCHAR(32) NOT NULL
        CHECK (tax_type_code IN ('KDV_RETAIL_STAPLE_FOOD', 'KDV_ROOM_FNB', 'KDV_ALCOHOL_GENERAL', 'KDV_EXEMPT_HEALTH_13L', 'KONAKLAMA_VERGISI', 'TGA_TURIZM_PAYI', 'KMK_DELAY_COMPENSATION')),
    rate_percent            NUMERIC(8, 4) NOT NULL,
    gib_exemption_code      VARCHAR(16),
    effective_from          DATE NOT NULL,
    effective_to            DATE,
    presidential_decree_ref TEXT,
    CHECK (effective_to IS NULL OR effective_from <= effective_to),
    EXCLUDE USING gist (
        tax_type_code WITH =,
        daterange(effective_from, COALESCE(effective_to, '9999-12-31'), '[]') WITH &&
    )
);

-- 1.07 Staff Users, RBAC Roles & Shared Terminal PIN/Badge Auth (EXEC-04A / EXEC-07)
CREATE TABLE iam_staff_user (
    user_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    employee_id             UUID,
    username                VARCHAR(64) NOT NULL,
    full_name               TEXT NOT NULL,
    role_code               VARCHAR(48) NOT NULL, -- Maps to the 157 cataloged resort positions
    department_no           SMALLINT NOT NULL,
    password_argon2_hash    TEXT,
    terminal_quick_pin_hash TEXT,                 -- For <200ms POS / Front Desk terminal switching
    mifare_badge_uid_hex    VARCHAR(32),
    supervisor_override_cap NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    allowed_vkn_ids         UUID[] NOT NULL,
    is_readonly_ymm_auditor BOOLEAN NOT NULL DEFAULT FALSE,
    auditor_access_until    TIMESTAMPTZ,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (tenant_id, username),
    UNIQUE (tenant_id, mifare_badge_uid_hex)
);

-- 1.08 Maker-Checker Dual-Control Approval Queue (EXEC-03 / EXEC-13)
CREATE TABLE maker_checker_approval_request (
    approval_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    screen_code             VARCHAR(16) NOT NULL,
    action_code             VARCHAR(32) NOT NULL,
    target_aggregate_type   VARCHAR(32) NOT NULL,
    target_aggregate_id     UUID NOT NULL,
    maker_user_id           UUID NOT NULL REFERENCES iam_staff_user(user_id),
    maker_reason_code       VARCHAR(32) NOT NULL,
    maker_notes             TEXT,
    financial_impact_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    before_state_jsonb      JSONB NOT NULL,
    proposed_after_jsonb    JSONB NOT NULL,
    approval_status         VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')),
    checker_user_id         UUID REFERENCES iam_staff_user(user_id),
    decided_at              TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CHECK (maker_user_id <> checker_user_id)
);

-- 1.09 Master Reason-Code & Transaction-Code Dictionary (EXEC-14)
CREATE TABLE master_reason_code (
    reason_code             VARCHAR(32) PRIMARY KEY,
    reason_category         VARCHAR(24) NOT NULL
        CHECK (reason_category IN ('VOID_POST_FIRE', 'REBATE', 'COMP_UPGRADE', 'ROOM_MOVE', 'OOO_HOLD', 'BLACKLIST', 'SOLE_SOURCE_PO', 'PRICE_OVERRIDE')),
    description_tr          TEXT NOT NULL,
    requires_photo_evidence BOOLEAN NOT NULL DEFAULT FALSE,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE
);

-- 1.10 Per-Subject KVKK Envelope Encryption Keys (EXEC-11 Crypto-Shredding)
CREATE TABLE subject_encryption_keys (
    profile_id              UUID PRIMARY KEY,
    key_algorithm           VARCHAR(24) NOT NULL DEFAULT 'AES-256-GCM',
    encrypted_dek           BYTEA, -- Set to NULL upon KVKK Art. 7 Right-to-Erasure shredding
    shredded_at             TIMESTAMPTZ,
    shred_reason_dsar_id    UUID
);

-- 1.11 Immutable 16-Shard Hash-Chained Audit Trail (EXEC-05, Conflict-Free Edge/Cloud & High-Concurrency)
CREATE TABLE audit_trail_events (
    event_uuid              UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- UUIDv7 time-ordered
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    origin_node             VARCHAR(16) NOT NULL CHECK (origin_node IN ('EDGE', 'CLOUD')),
    shard_id                SMALLINT NOT NULL CHECK (shard_id BETWEEN 0 AND 15),
    shard_seq_no            BIGINT NOT NULL,
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    business_date           DATE NOT NULL,
    actor_user_id           UUID NOT NULL,
    supervisor_authorizer   UUID,
    department_code         VARCHAR(8) NOT NULL,
    screen_code             VARCHAR(16) NOT NULL,
    action_type             VARCHAR(32) NOT NULL,
    aggregate_type          VARCHAR(32) NOT NULL,
    aggregate_id            UUID NOT NULL,
    subject_profile_id      UUID REFERENCES subject_encryption_keys(profile_id),
    public_diff_jsonb       JSONB NOT NULL,
    encrypted_pii_payload   BYTEA,
    reason_code             VARCHAR(32) REFERENCES master_reason_code(reason_code),
    prev_event_sha256       CHAR(64) NOT NULL,
    event_sha256            CHAR(64) NOT NULL,
    UNIQUE (tenant_id, origin_node, shard_id, shard_seq_no)
);

-- 1.12 Registered Shift Terminals, mTLS Fingerprints & Hardware Pairings (EXEC-04A / EXEC-06B)
CREATE TABLE registered_shift_terminal (
    terminal_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    terminal_code           VARCHAR(32) NOT NULL,
    profit_center_id        UUID REFERENCES profit_center_facility(profit_center_id),
    mtls_cert_thumbprint    CHAR(64) NOT NULL UNIQUE,
    paired_gmp3_okc_ip      VARCHAR(45),
    paired_gmp3_serial_no   VARCHAR(32),
    has_local_usb_kale_enc  BOOLEAN NOT NULL DEFAULT FALSE,
    has_local_usb_ocr_scan  BOOLEAN NOT NULL DEFAULT FALSE,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (tenant_id, terminal_code)
);

-- 1.13 Configurable Time-of-Day Maker-Checker Delegation Rules (EXEC-13)
CREATE TABLE maker_checker_delegation_rule (
    delegation_rule_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    primary_approver_role   VARCHAR(48) NOT NULL,
    delegate_approver_role  VARCHAR(48) NOT NULL DEFAULT 'NIGHT_MANAGER',
    window_start_time       TIME NOT NULL DEFAULT '23:00:00',
    window_end_time         TIME NOT NULL DEFAULT '07:00:00',
    max_delegated_limit_try NUMERIC(18, 2) NOT NULL DEFAULT 50000.00,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE
);

-- 1.14 Cross-Department Shift Handover Logbook (OPS-00)
CREATE TABLE shift_handover_logbook (
    handover_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    department_no           SMALLINT NOT NULL CHECK (department_no BETWEEN 1 AND 20),
    business_date           DATE NOT NULL,
    shift_code              VARCHAR(16) NOT NULL CHECK (shift_code IN ('MORNING', 'AFTERNOON', 'NIGHT')),
    outgoing_user_id        UUID NOT NULL REFERENCES iam_staff_user(user_id),
    incoming_user_id        UUID REFERENCES iam_staff_user(user_id),
    pinned_vip_notes        TEXT,
    open_incident_refs      UUID[] NOT NULL DEFAULT '{}',
    signed_off_at           TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 1.15 Durable Transactional Internal Domain Event Bus (STEP_4C Event & WebSocket Fanout)
CREATE TABLE internal_domain_events (
    event_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    event_name              VARCHAR(64) NOT NULL,
    aggregate_type          VARCHAR(32) NOT NULL,
    aggregate_id            UUID NOT NULL,
    ws_channel_topic        VARCHAR(64) NOT NULL,
    payload_jsonb           JSONB NOT NULL,
    published_to_ws         BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 1.16 Database-Backed Versioned Metric Registry (Class 2: Cloud-Authoritative)
CREATE TABLE metric_definition (
    metric_key              VARCHAR(64) NOT NULL,
    tenant_id               UUID REFERENCES resort_tenant_campus(tenant_id), -- NULL = Global Chain Standard; non-NULL = EXEC-12 Property Override
    tenant_scope_key        UUID GENERATED ALWAYS AS (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid)) STORED,
    display_name_i18n_key   VARCHAR(128) NOT NULL,
    unit_code               VARCHAR(24) NOT NULL CHECK (unit_code IN ('TRY', 'PCT', 'MINUTES', 'KWH_PER_POR', 'LITERS_PER_POR', 'RATIO', 'COUNT')),
    grain_entity            VARCHAR(64) NOT NULL,
    required_permission_key VARCHAR(64) NOT NULL,               -- Bound 1:1 to @panoptesh/kernel actionRegistry (replaces undefined L1..L4)
    active_version_no       INT NOT NULL DEFAULT 1,
    pg_sql_ast_template     TEXT NOT NULL,                      -- AST-verified SELECT-only PostgreSQL 16 template (:tenant_id, :allowed_vkn_ids)
    ch_sql_ast_template     TEXT,                               -- AST-verified SELECT-only ClickHouse 24.8 template for EXEC-01B/02
    signature_ed25519_hex   CHAR(128) NOT NULL,                 -- Signed on EXEC-03 Maker-Checker approval
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_scope_key, metric_key)
);

-- 1.17 Append-Only Metric Definition Version History (Class 2 — Zero Local Edge User FK Crash!)
CREATE TABLE metric_definition_version (
    metric_version_id       UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_scope_key        UUID NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000'::uuid,
    metric_key              VARCHAR(64) NOT NULL,
    version_no              INT NOT NULL,
    pg_sql_ast_template     TEXT NOT NULL,
    ch_sql_ast_template     TEXT,
    author_user_id          UUID NOT NULL,                      -- Intentionally NO FK to local iam_staff_user so Cloud HQ sync never fails!
    author_origin_plane     VARCHAR(16) NOT NULL DEFAULT 'CLOUD_HQ' CHECK (author_origin_plane IN ('CLOUD_HQ', 'EDGE_CAMPUS')),
    author_display_name     VARCHAR(128) NOT NULL,
    maker_checker_ref_id    UUID,
    change_note             TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (tenant_scope_key, metric_key) REFERENCES metric_definition(tenant_scope_key, metric_key),
    UNIQUE (tenant_scope_key, metric_key, version_no)
);

-- 1.18 AI Layer 1 & Layer 2 Human-in-the-Loop Action Proposal Staging (Class 1)
CREATE TYPE ai_proposable_tool_enum AS ENUM (
    'fd_propose_unit_swap', 'fd_propose_late_checkout_allocation',
    'hk_propose_maid_zone_rebalance', 'hk_propose_emergency_linen_transfer', 'hk_propose_deep_clean_schedule',
    'spa_propose_therapist_schedule_swap', 'spa_propose_offpeak_promo_slot_release',
    'fb_propose_mid_service_batch_firing', 'wms_propose_requisition_from_central_store',
    'ts_propose_owner_week_exchange_option',
    'tech_propose_preventive_work_order', 'tech_propose_submeter_utility_rebill_batch', 'tech_propose_dof_capa_from_repeated_faults',
    'fin_propose_straddle_or_kur_farki_voucher_draft'
);

CREATE TABLE ai_action_proposal (
    proposal_id             UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID REFERENCES legal_entity_vkn(vkn_id),
    block_id                UUID REFERENCES campus_building_block(block_id),
    source_layer            VARCHAR(24) NOT NULL CHECK (source_layer IN ('AI_LAYER_1_TOOL', 'AI_LAYER_2_SWEEP', 'FRONTIER_RECOMMENDATION')),
    tool_or_job_name        VARCHAR(64) NOT NULL CHECK (tool_or_job_name IN (
        'fd_propose_unit_swap', 'fd_propose_late_checkout_allocation',
        'hk_propose_maid_zone_rebalance', 'hk_propose_emergency_linen_transfer', 'hk_propose_deep_clean_schedule',
        'spa_propose_therapist_schedule_swap', 'spa_propose_offpeak_promo_slot_release',
        'fb_propose_mid_service_batch_firing', 'wms_propose_requisition_from_central_store',
        'ts_propose_owner_week_exchange_option',
        'tech_propose_preventive_work_order', 'tech_propose_submeter_utility_rebill_batch', 'tech_propose_dof_capa_from_repeated_faults',
        'fin_propose_straddle_or_kur_farki_voucher_draft'
    )),
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,
    precondition_state_hash CHAR(64) NOT NULL,                  -- Aborts TOCTOU stale execution if aggregate mutated since staging
    proposed_payload_jsonb  JSONB NOT NULL,
    financial_impact_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    rationale_summary       TEXT NOT NULL,
    requested_by_user_id    UUID REFERENCES iam_staff_user(user_id),
    approval_status         VARCHAR(28) NOT NULL DEFAULT 'PENDING_HUMAN_APPROVAL'
        CHECK (approval_status IN (
            'PENDING_HUMAN_APPROVAL', 'ROUTED_TO_MAKER_CHECKER',
            'APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED'
        )),
    reviewed_by_user_id     UUID REFERENCES iam_staff_user(user_id),
    reviewed_at             TIMESTAMPTZ,
    maker_checker_id        UUID REFERENCES maker_checker_approval_request(approval_id),
    executed_audit_event_id UUID REFERENCES audit_trail_events(event_uuid),
    expires_at              TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_no_self_approval
        CHECK (requested_by_user_id IS NULL OR reviewed_by_user_id IS NULL OR requested_by_user_id <> reviewed_by_user_id),
    CONSTRAINT chk_executed_requires_reviewer_and_audit
        CHECK (approval_status <> 'APPROVED_AND_EXECUTED' OR (
            reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL AND executed_audit_event_id IS NOT NULL
        ))
);

-- 1.19 Quarantined Optimization & Frontier Recommendations (Class 1)
CREATE TABLE ai_recommendation (
    recommendation_id       UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID REFERENCES legal_entity_vkn(vkn_id),
    execution_origin        VARCHAR(24) NOT NULL CHECK (execution_origin IN ('LOCAL_EDGE_SOLVER', 'FRONTIER_HYDRATED')),
    model_id                VARCHAR(32) NOT NULL,
    model_version           VARCHAR(32) NOT NULL,
    target_department_code  VARCHAR(32) NOT NULL,
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_code      VARCHAR(64) NOT NULL,
    severity_priority       VARCHAR(16) NOT NULL CHECK (severity_priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    confidence_score        NUMERIC(5, 4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    expected_gain_try       NUMERIC(18, 2),                     -- Aligned with STEP_4A NUMERIC(18,2) monetary standard
    expected_gain_metric    VARCHAR(64),
    delta_feature_summary   JSONB NOT NULL,
    proposed_action_payload JSONB NOT NULL,
    quarantine_status       VARCHAR(32) NOT NULL DEFAULT 'QUARANTINED_PENDING_REVIEW'
        CHECK (quarantine_status IN (
            'QUARANTINED_PENDING_REVIEW', 'APPROVED_STAGED_PROPOSAL',
            'REJECTED_FALSE_POSITIVE', 'EXPIRED_UNACTED'
        )),
    converted_proposal_id   UUID REFERENCES ai_action_proposal(proposal_id),
    reviewed_by_user_id     UUID REFERENCES iam_staff_user(user_id),
    reviewed_at             TIMESTAMPTZ,
    realized_gain_try       NUMERIC(18, 2),
    valid_until             TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_export_approved_integrity
        CHECK (quarantine_status <> 'APPROVED_STAGED_PROPOSAL' OR (
            converted_proposal_id IS NOT NULL AND reviewed_by_user_id IS NOT NULL AND reviewed_at IS NOT NULL
        ))
);

-- 1.20 Structural Export Envelope & Forensic Pre-Send Audit Log (Class 1)
CREATE TABLE structural_export_audit_log (
    export_id               VARCHAR(64) PRIMARY KEY,
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    installation_id         VARCHAR(64) NOT NULL,
    epoch_hmac_key_version  INT NOT NULL,
    schema_version          VARCHAR(16) NOT NULL,
    total_records_count     INT NOT NULL CHECK (total_records_count >= 0),
    payload_line_count      INT NOT NULL CHECK (payload_line_count >= 0),
    has_unregistered_fields BOOLEAN NOT NULL DEFAULT FALSE,     -- Unconditional CHECK removed so ABORTED violations are logged!
    prohibited_key_count    INT NOT NULL DEFAULT 0 CHECK (prohibited_key_count >= 0),
    violation_details_jsonb JSONB NOT NULL DEFAULT '[]'::jsonb,
    canonical_payload_text  TEXT NOT NULL,                      -- Exact UTF-8 line-by-line string (prevents JSONB key-reordering drift)
    payload_sha256          CHAR(64) NOT NULL,                  -- Verified byte-for-byte on mTLS egress
    inspected_by_user_id    UUID REFERENCES iam_staff_user(user_id),
    inspected_at            TIMESTAMPTZ,
    audit_event_uuid        UUID REFERENCES audit_trail_events(event_uuid),
    transmission_status     VARCHAR(24) NOT NULL DEFAULT 'STAGED_FOR_INSPECTION'
        CHECK (transmission_status IN ('STAGED_FOR_INSPECTION', 'APPROVED_TRANSMITTED', 'ABORTED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_export_approved_integrity CHECK (
        transmission_status <> 'APPROVED_TRANSMITTED' OR (
            has_unregistered_fields = FALSE
            AND prohibited_key_count = 0
            AND inspected_by_user_id IS NOT NULL
            AND inspected_at IS NOT NULL
            AND audit_event_uuid IS NOT NULL
        )
    )
);

-- 1.21 Config-Only Resumable External Ingest Source Registry (Class 1)
CREATE TABLE external_ingest_source_config (
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    source_key              VARCHAR(64) NOT NULL,
    display_name            VARCHAR(128) NOT NULL,
    endpoint_uri            TEXT NOT NULL CHECK (endpoint_uri ~ '^https://'),
    credentials_vault_ref   VARCHAR(128),                       -- Zero plaintext API keys in JSONB
    source_kind             VARCHAR(32) NOT NULL CHECK (source_kind IN ('ERP', 'WEATHER_METEO', 'HIGHWAY_FEED', 'OPTIONAL_SCADA', 'BENCHMARK')),
    poll_cadence            VARCHAR(24) NOT NULL DEFAULT 'HOURLY',
    field_mapping_jsonb     JSONB NOT NULL,
    high_water_mark_cursor  VARCHAR(128),
    last_batch_sha256       CHAR(64),
    is_enabled              BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (tenant_id, source_key)
);

-- 1.22 Three-Margin & Six-Component Exact Variance Snapshot (T-440 & T-441, Class 1)
CREATE TABLE commercial_margin_variance_snapshot (
    margin_snapshot_id      UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    source_domain           VARCHAR(24) NOT NULL CHECK (source_domain IN ('BANQUET_BEO', 'B2B_TO_CONTRACT', 'KITCHEN_AVT_CYCLE')),
    source_entity_id        UUID NOT NULL,
    business_date           DATE NOT NULL,
    contract_currency       CHAR(3) NOT NULL DEFAULT 'TRY',
    fx_rate_quoted          NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    fx_rate_invoiced        NUMERIC(18, 6),
    fx_rate_settled_or_mark NUMERIC(18, 6),
    is_fx_settled           BOOLEAN NOT NULL DEFAULT FALSE,
    -- All operational margins stored Net of KDV & Konaklama Vergisi at fx_rate_quoted:
    quoted_rev_net_try      NUMERIC(18, 2) NOT NULL,
    quoted_cost_std_try     NUMERIC(18, 2) NOT NULL,
    quoted_margin_try       NUMERIC(18, 2) GENERATED ALWAYS AS (quoted_rev_net_try - quoted_cost_std_try) STORED,
    current_cost_std_try    NUMERIC(18, 2) NOT NULL,
    current_margin_try      NUMERIC(18, 2) GENERATED ALWAYS AS (quoted_rev_net_try - current_cost_std_try) STORED,
    realised_rev_ops_try    NUMERIC(18, 2) NOT NULL,
    realised_cost_floor_try NUMERIC(18, 2) NOT NULL,
    realised_margin_ops_try NUMERIC(18, 2) GENERATED ALWAYS AS (realised_rev_ops_try - realised_cost_floor_try) STORED,
    -- 6 Orthogonal Variance Components (Sum == quoted_margin_try - realised_margin_ops_try to 0.00 kuruş!):
    delta_material_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_yield_try         NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_labour_try        NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_utility_try       NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_commercial_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    delta_overhead_try      NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    -- Isolated Two-Stage FX Effects (Never Folded Into Operational Margin):
    commercial_fx_drift_net_try  NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    accounting_kur_farki_net_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_six_component_exact_kurus_identity CHECK (
        (quoted_rev_net_try - quoted_cost_std_try) - (realised_rev_ops_try - realised_cost_floor_try)
        = (delta_material_try + delta_yield_try + delta_labour_try + delta_utility_try + delta_commercial_try + delta_overhead_try)
    )
);

-- 1.23 Quality DÖF / CAPA Root-Cause Investigation Register (T39, M20, W07, Class 1)
CREATE TABLE quality_dof_capa_case (
    dof_id                  UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    dof_code                VARCHAR(24) NOT NULL,
    department_no           SMALLINT NOT NULL CHECK (department_no BETWEEN 1 AND 20),
    target_entity_type      VARCHAR(32) NOT NULL,
    target_entity_id        UUID,
    root_cause_hypothesis   TEXT NOT NULL,
    corrective_action_plan  TEXT,
    dof_status              VARCHAR(24) NOT NULL DEFAULT 'OPEN_INVESTIGATION'
        CHECK (dof_status IN ('OPEN_INVESTIGATION', 'ACTION_IN_PROGRESS', 'EFFECTIVENESS_VERIFICATION', 'CLOSED_VERIFIED')),
    owner_user_id           UUID NOT NULL REFERENCES iam_staff_user(user_id),
    due_date                DATE NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (tenant_id, dof_code)
);

-- 1.24 Operational Entity @mention & Frozen Flight-Recorder Snapshot Threads (Class 1)
CREATE TABLE entity_collaboration_mention (
    comment_id              UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    entity_type             VARCHAR(32) NOT NULL,
    entity_id               UUID NOT NULL,
    author_user_id          UUID NOT NULL REFERENCES iam_staff_user(user_id),
    mentioned_user_ids      UUID[] NOT NULL DEFAULT '{}',
    frozen_godview_ts       TIMESTAMPTZ,                        -- Links exact 1-min Flight Recorder snapshot card
    message_body_redacted   TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

---

## 3. Section 2 / Domain 2: Physical Units (`DAG`), `RMS`, Completed-Month Pricing, Packages & Channel Manager (`Depts 02 & 05` — `Section 2: 14 Tables: 2.01..2.14 / Domain 2: 15 Tables Total`)

```sql
-- 2.01 Campus Buildings / Residence Blocks & KBS Jurisdiction (PMS-01-CFG / PMS-03)
CREATE TABLE campus_building_block (
    block_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    block_code              VARCHAR(16) NOT NULL,
    block_name              TEXT NOT NULL,
    block_type              VARCHAR(24) NOT NULL
        CHECK (block_type IN ('HOTEL_MAIN', 'THERMAL_RESIDENCE', 'FOREST_VILLA', 'COMMERCIAL_ARCADE', 'STAFF_LOJMAN')),
    default_changeover_day  SMALLINT CHECK (default_changeover_day BETWEEN 1 AND 7), -- Fri=5, Sat=6, Sun=7
    kbs_authority_type      VARCHAR(20) NOT NULL DEFAULT 'JANDARMA'
        CHECK (kbs_authority_type IN ('EGM_POLIS', 'JANDARMA')),
    kbs_tesis_kodu          VARCHAR(32),
    UNIQUE (tenant_id, block_code)
);

-- 2.02 Room & Villa Categories (PMS-01-CFG / PMS-12)
CREATE TABLE unit_category (
    category_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    category_code           VARCHAR(24) NOT NULL,
    category_name_tr        TEXT NOT NULL,
    is_composite_parent     BOOLEAN NOT NULL DEFAULT FALSE,
    base_occupancy_adults   SMALLINT NOT NULL DEFAULT 2,
    max_adults              SMALLINT NOT NULL,
    max_children            SMALLINT NOT NULL,
    max_infants             SMALLINT NOT NULL DEFAULT 1,
    hk_stayover_credits     NUMERIC(5, 2) NOT NULL DEFAULT 0.50,
    hk_departure_credits    NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
    overbooking_buffer_qty  SMALLINT NOT NULL DEFAULT 0,
    edge_offline_lease_pct  NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
    UNIQUE (tenant_id, category_code)
);

-- 2.03 Physical Units & Orthogonal FO Occupancy x HK Condition Axes (PMS-01)
CREATE TYPE fo_occupancy_status_enum AS ENUM ('VACANT', 'OCCUPIED', 'DUE_OUT', 'DAY_USE_OCCUPIED');
CREATE TYPE hk_condition_status_enum AS ENUM ('DIRTY', 'CLEANING_IN_PROGRESS', 'CLEAN', 'INSPECTED', 'OOO', 'OOS');

CREATE TABLE physical_unit (
    unit_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    unit_number             VARCHAR(16) NOT NULL,
    block_id                UUID NOT NULL REFERENCES campus_building_block(block_id),
    floor_number            SMALLINT NOT NULL,
    hk_section_code         VARCHAR(16) NOT NULL,
    category_id             UUID NOT NULL REFERENCES unit_category(category_id),
    changeover_weekday      SMALLINT CHECK (changeover_weekday BETWEEN 1 AND 7),
    kale_lock_door_addr     VARCHAR(32),
    kale_lock_is_online     BOOLEAN NOT NULL DEFAULT FALSE,
    fo_occupancy_status     fo_occupancy_status_enum NOT NULL DEFAULT 'VACANT',
    hk_condition_status     hk_condition_status_enum NOT NULL DEFAULT 'INSPECTED',
    connecting_door_bolted  BOOLEAN NOT NULL DEFAULT TRUE,
    is_wheelchair_accessible BOOLEAN NOT NULL DEFAULT FALSE,
    wan_partition_lease_owner VARCHAR(16) NOT NULL DEFAULT 'CLOUD'
        CHECK (wan_partition_lease_owner IN ('EDGE', 'CLOUD')), -- Assigned at connected Lock-Off DAG root-tree level
    tapu_ada_parsel_meta    JSONB,
    UNIQUE (tenant_id, unit_number)
);

-- 2.04 Lock-Off Directed Acyclic Graph (DAG) Edges (PMS-01-CFG)
CREATE TABLE lock_off_dag_edge (
    parent_unit_id          UUID NOT NULL REFERENCES physical_unit(unit_id),
    child_unit_id           UUID NOT NULL REFERENCES physical_unit(unit_id),
    connecting_door_id      VARCHAR(32) NOT NULL,
    PRIMARY KEY (parent_unit_id, child_unit_id),
    CHECK (parent_unit_id <> child_unit_id)
);

-- 2.05 Atomic Unit x Stay-Date Availability Lock Table (Engine 3)
CREATE TYPE unit_day_lock_source_enum AS ENUM (
    'DIRECT_RESERVATION', 'LOCKED_BY_PARENT', 'LOCKED_BY_CHILD', 'OOO_MAINTENANCE', 'TIMESHARE_ANNUAL_BAKIM'
);

CREATE TABLE unit_inventory_day_lock (
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    stay_date               DATE NOT NULL,
    origin_node             VARCHAR(16) NOT NULL DEFAULT 'EDGE' CHECK (origin_node IN ('EDGE', 'CLOUD')),
    lock_source             unit_day_lock_source_enum NOT NULL,
    reservation_id          UUID,
    caused_by_unit_id       UUID REFERENCES physical_unit(unit_id),
    inventory_seq_no        BIGINT NOT NULL,
    PRIMARY KEY (unit_id, stay_date)
);

-- 2.06 Season, Bayram, School-Break & Demand Calendar (PMS-12-CAL)
CREATE TABLE rms_demand_calendar_day (
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    calendar_date           DATE NOT NULL,
    season_band             VARCHAR(16) NOT NULL CHECK (season_band IN ('RED_PEAK', 'WHITE_HIGH', 'BLUE_SHOULDER')),
    holiday_event_code      VARCHAR(32), -- e.g. 'RAMAZAN_BAYRAMI', 'KURBAN_BAYRAMI', 'SOMESTR_TATILI'
    demand_weight_index     NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
    is_changeover_wave_day  BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (tenant_id, calendar_date)
);

-- 2.07 Cross-Facility Package Wrappers & Allowance Rules (PMS-12-PKG)
CREATE TABLE package_wrapper (
    package_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_code            VARCHAR(24) NOT NULL UNIQUE, -- 'BB', 'HB', 'FB', 'AI', 'THERMAL_CURE_7D'
    package_name_tr         TEXT NOT NULL,
    allowance_rollover_mode VARCHAR(24) NOT NULL DEFAULT 'DAILY_USE_OR_LOSE'
        CHECK (allowance_rollover_mode IN ('DAILY_USE_OR_LOSE', 'STAY_ROLLOVER')),
    is_bundled_konaklama_base BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2.08 Package Statutory Multi-Rate KDV & USALI Decomposition Lines (PMS-12-PKG)
CREATE TABLE package_allowance_split_line (
    split_line_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_id              UUID NOT NULL REFERENCES package_wrapper(package_id),
    component_code          VARCHAR(32) NOT NULL, -- 'ROOM_BASE', 'FNB_NON_ALC_10', 'FNB_ALCOHOL_20', 'SPA_WELLNESS_20'
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    per_adult_daily_amt     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    per_child_daily_amt     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    kdv_rate_pct            NUMERIC(5, 2) NOT NULL, -- 10.00 or 20.00
    logo_revenue_gl_code    VARCHAR(32) NOT NULL,
    logo_breakage_gl_code   VARCHAR(32) NOT NULL
);

-- 2.09 Cancellation, Deposit & No-Show Policies (PMS-12-POL)
CREATE TABLE cancellation_deposit_policy (
    policy_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    policy_code             VARCHAR(24) NOT NULL UNIQUE,
    deposit_pct_at_booking  NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
    balance_due_days_before SMALLINT NOT NULL DEFAULT 14,
    free_cancel_days_before SMALLINT NOT NULL DEFAULT 7,
    late_cancel_penalty_type VARCHAR(24) NOT NULL
        CHECK (late_cancel_penalty_type IN ('FIRST_NIGHT', 'PERCENT_OF_STAY', 'FULL_STAY')),
    late_cancel_penalty_val NUMERIC(18, 2) NOT NULL DEFAULT 100.00
);

-- 2.10 Rate Plans, Derived Formulas & Day-Use (Günübirlik) Rules (PMS-12-RTE)
CREATE TABLE rms_rate_plan (
    rate_plan_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_plan_code          VARCHAR(24) NOT NULL UNIQUE,
    rate_plan_name_tr       TEXT NOT NULL,
    package_id              UUID NOT NULL REFERENCES package_wrapper(package_id),
    cancel_policy_id        UUID NOT NULL REFERENCES cancellation_deposit_policy(policy_id),
    parent_rate_plan_id     UUID REFERENCES rms_rate_plan(rate_plan_id),
    derived_offset_pct      NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    derived_offset_flat     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    currency_code           CHAR(3) NOT NULL DEFAULT 'TRY',
    is_day_use_gunubirlik   BOOLEAN NOT NULL DEFAULT FALSE,
    day_use_checkin_time    TIME,
    day_use_checkout_cutoff TIME,
    age_reference_rule      VARCHAR(24) NOT NULL DEFAULT 'ARRIVAL_DATE'
        CHECK (age_reference_rule IN ('ARRIVAL_DATE', 'BOOKING_DATE', 'EACH_STAY_NIGHT')),
    child_ordering_rule     VARCHAR(24) NOT NULL DEFAULT 'OLDEST_FIRST'
        CHECK (child_ordering_rule IN ('OLDEST_FIRST', 'YOUNGEST_FIRST'))
);

-- 2.11 Contiguous Completed-Month Child-Age Brackets (0..215 Months, PMS-12-AGE)
CREATE TABLE rate_plan_child_age_bracket (
    bracket_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_plan_id            UUID NOT NULL REFERENCES rms_rate_plan(rate_plan_id),
    child_ordinal           SMALLINT NOT NULL CHECK (child_ordinal BETWEEN 1 AND 4),
    min_completed_months    SMALLINT NOT NULL CHECK (min_completed_months >= 0),
    max_completed_months    SMALLINT NOT NULL CHECK (max_completed_months <= 215),
    discount_pct            NUMERIC(5, 2) NOT NULL CHECK (discount_pct BETWEEN 0 AND 100),
    fixed_supplement_amt    NUMERIC(18, 2),
    single_adult_override   BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK (min_completed_months <= max_completed_months),
    EXCLUDE USING gist (
        rate_plan_id WITH =,
        child_ordinal WITH =,
        (CASE WHEN single_adult_override THEN 1 ELSE 0 END) WITH =,
        int4range(min_completed_months, max_completed_months, '[]') WITH &&
    )
);

-- 2.12 Daily Rate, Restriction & Hurdle Matrix (PMS-12)
CREATE TABLE rms_daily_rate_restriction_grid (
    rate_plan_id            UUID NOT NULL REFERENCES rms_rate_plan(rate_plan_id),
    category_id             UUID NOT NULL REFERENCES unit_category(category_id),
    stay_date               DATE NOT NULL,
    single_rate             NUMERIC(18, 2) NOT NULL,
    double_rate             NUMERIC(18, 2) NOT NULL,
    extra_adult_rate        NUMERIC(18, 2) NOT NULL,
    bid_hurdle_price        NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    stop_sell               BOOLEAN NOT NULL DEFAULT FALSE,
    closed_to_arrival_cta   BOOLEAN NOT NULL DEFAULT FALSE,
    closed_to_departure_ctd BOOLEAN NOT NULL DEFAULT FALSE,
    min_los_nights          SMALLINT NOT NULL DEFAULT 1,
    max_los_nights          SMALLINT NOT NULL DEFAULT 30,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (rate_plan_id, category_id, stay_date)
);

-- 2.13 Native 2-Way Channel Manager Connections (PMS-11)
CREATE TABLE channel_manager_connection (
    channel_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_code            VARCHAR(32) NOT NULL UNIQUE, -- 'BOOKING_DIRECT', 'EXPEDIA_EQC', 'SAN_TSG_SEJOUR', 'ETS_ODAMAX'
    channel_name            TEXT NOT NULL,
    endpoint_url            TEXT NOT NULL,
    commission_default_pct  NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
    is_foreign_non_resident BOOLEAN NOT NULL DEFAULT FALSE, -- True triggers KDV-2 reverse charge in FIN-12A
    last_heartbeat_at       TIMESTAMPTZ,
    last_pushed_seq_no      BIGINT NOT NULL DEFAULT 0,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2.14 Channel Room & Rate SKU Mapping Grid (PMS-11)
CREATE TABLE channel_sku_mapping (
    mapping_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id              UUID NOT NULL REFERENCES channel_manager_connection(channel_id),
    category_id             UUID NOT NULL REFERENCES unit_category(category_id),
    rate_plan_id            UUID NOT NULL REFERENCES rms_rate_plan(rate_plan_id),
    external_room_code      VARCHAR(64) NOT NULL,
    external_rate_code      VARCHAR(64) NOT NULL,
    rate_multiplier_pct     NUMERIC(6, 2) NOT NULL DEFAULT 100.00,
    UNIQUE (channel_id, external_room_code, external_rate_code)
);

-- 2.15 Demand Forecast & STLY Pace Snapshot (PMS-12-FC)
CREATE TABLE rms_pace_forecast_snapshot (
    snapshot_date           DATE NOT NULL,
    target_stay_date        DATE NOT NULL,
    segment_code            VARCHAR(24) NOT NULL,
    otb_rooms               INTEGER NOT NULL,
    otb_room_revenue_try    NUMERIC(18, 2) NOT NULL,
    forecast_final_rooms    INTEGER NOT NULL,
    PRIMARY KEY (snapshot_date, target_stay_date, segment_code)
);
```

---

## 4. Section 3 / Domain 3: 360° Golden Profile, B2B Tour Operators, Groups & MICE (`Depts 03 & 04` — `Section 3: 11 Tables: 3.01..3.11 / Domain 3: 17 Tables Total`)

```sql
-- 3.01 360 Golden Guest & Owner Profile (PMS-09)
CREATE TYPE dob_precision_enum AS ENUM ('EXACT_DAY', 'MONTH_ONLY', 'YEAR_ONLY_OTA_PROVISIONAL');

CREATE TABLE golden_profile (
    profile_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    identity_doc_type       VARCHAR(24) NOT NULL DEFAULT 'TCKK'
        CHECK (identity_doc_type IN ('TCKK', 'PASSPORT', 'YKN', 'MAVI_KART')),
    tckn_or_passport        VARCHAR(32),
    citizenship_country     CHAR(2) NOT NULL,
    holds_tr_ykn_residence  BOOLEAN NOT NULL DEFAULT FALSE,
    first_name              TEXT NOT NULL,
    last_name               TEXT NOT NULL,
    father_name             VARCHAR(100), -- Required by Jandarma / EGM KBS XML schemas
    mother_name             VARCHAR(100), -- Required by Jandarma / EGM KBS XML schemas
    birth_date              DATE,
    dob_precision           dob_precision_enum NOT NULL DEFAULT 'EXACT_DAY',
    gender                  CHAR(1) CHECK (gender IN ('F', 'M', 'U')),
    mobile_phone_e164       VARCHAR(20),
    email_address           TEXT,
    vip_loyalty_tier        VARCHAR(24) NOT NULL DEFAULT 'CLASSIC',
    blacklist_status        VARCHAR(24) NOT NULL DEFAULT 'NONE'
        CHECK (blacklist_status IN ('NONE', 'WATCHLIST_VIP_CARE', 'BLACKLISTED_DO_NOT_RENT')),
    blacklist_reason_code   VARCHAR(32) REFERENCES master_reason_code(reason_code),
    mobility_evac_assist    BOOLEAN NOT NULL DEFAULT FALSE,
    thermal_cardiac_flag    BOOLEAN NOT NULL DEFAULT FALSE,
    iys_sms_opt_in          BOOLEAN NOT NULL DEFAULT FALSE,
    iys_whatsapp_opt_in     BOOLEAN NOT NULL DEFAULT FALSE,
    iys_email_opt_in        BOOLEAN NOT NULL DEFAULT FALSE,
    iys_last_synced_at      TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 3.01B Profile Identity Document History (Engine 2 — Passport Renewals & KBS Audit)
CREATE TABLE profile_identity_document_history (
    doc_history_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id              UUID NOT NULL REFERENCES golden_profile(profile_id),
    identity_doc_type       VARCHAR(24) NOT NULL CHECK (identity_doc_type IN ('TCKK', 'PASSPORT', 'YKN', 'MAVI_KART')),
    document_number         VARCHAR(32) NOT NULL,
    issuing_country         CHAR(2) NOT NULL,
    issued_date             DATE,
    expiry_date             DATE,
    mrz_raw_scan_hash       CHAR(64),
    verified_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

-- 3.02 Household & Authorized Kids-Club Guardian Graph (PMS-09 / GX-02)
CREATE TABLE household_guardian_link (
    child_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    guardian_profile_id     UUID NOT NULL REFERENCES golden_profile(profile_id),
    relationship_type       VARCHAR(24) NOT NULL,
    authorized_kids_pickup  BOOLEAN NOT NULL DEFAULT TRUE,
    court_custody_blocked   BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (child_profile_id, guardian_profile_id)
);

-- 3.03 Profile Severe Allergies & Dietary Flags (PMS-09 -> FNB-01/02/GX-02)
CREATE TABLE profile_allergy_flag (
    profile_id              UUID NOT NULL REFERENCES golden_profile(profile_id),
    allergen_code           VARCHAR(24) NOT NULL, -- 14 EU/TR major allergens + 'FEATHER_PILLOW'
    severity_level          VARCHAR(16) NOT NULL CHECK (severity_level IN ('ANAPHYLAXIS_SEVERE', 'INTOLERANCE', 'PREFERENCE')),
    clinical_notes          TEXT,
    PRIMARY KEY (profile_id, allergen_code)
);

-- 3.04 B2B Accounts: Tour Operators, Agencies, Corporates & PCOs (SLS-01 / FIN-05)
CREATE TABLE b2b_cari_account (
    cari_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_type            VARCHAR(24) NOT NULL
        CHECK (account_type IN ('TOUR_OPERATOR', 'OTA_GLOBAL', 'CORPORATE_LRA', 'PCO_ORGANIZER', 'INSURANCE_GOP')),
    logo_arp_code           VARCHAR(32) NOT NULL UNIQUE, -- Synced 1:1 with Logo 120/320 Cari
    vkn_tax_number          VARCHAR(20),
    legal_title             TEXT NOT NULL,
    tursab_license_no       VARCHAR(24),
    contract_currency       CHAR(3) NOT NULL DEFAULT 'EUR',
    city_ledger_credit_limit NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    is_active               BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3.05 B2B Tour Operator Master Contract (PMS-14A)
CREATE TABLE b2b_tour_operator_contract (
    to_contract_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cari_id                 UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    contract_code           VARCHAR(32) NOT NULL UNIQUE,
    season_year             SMALLINT NOT NULL,
    market_nationality_codes CHAR(2)[] NOT NULL,
    contract_currency       CHAR(3) NOT NULL,
    rate_plan_id            UUID NOT NULL REFERENCES rms_rate_plan(rate_plan_id),
    free_pax_group_ratio    SMALLINT NOT NULL DEFAULT 20, -- e.g. 20+1 free pax
    free_driver_guide_rooms SMALLINT NOT NULL DEFAULT 1,
    anti_name_swap_after_eb BOOLEAN NOT NULL DEFAULT TRUE,
    contract_status         VARCHAR(24) NOT NULL DEFAULT 'APPROVED'
);

-- 3.06 Tour Operator Early Booking (EB1 / EB2 / EB3) Tiers (PMS-14A)
CREATE TABLE b2b_contract_eb_tier (
    eb_tier_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    to_contract_id          UUID NOT NULL REFERENCES b2b_tour_operator_contract(to_contract_id),
    tier_code               VARCHAR(16) NOT NULL, -- 'EB1', 'EB2', 'EB3'
    booking_window_start    DATE NOT NULL,
    booking_window_end      DATE NOT NULL,
    stay_window_start       DATE NOT NULL,
    stay_window_end         DATE NOT NULL,
    discount_pct            NUMERIC(5, 2) NOT NULL,
    payment_due_date        DATE NOT NULL
);

-- 3.07 Tour Operator Special Promotion Offers (SPO) & Combinability (PMS-14-SPO)
CREATE TABLE b2b_contract_spo_offer (
    spo_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    to_contract_id          UUID NOT NULL REFERENCES b2b_tour_operator_contract(to_contract_id),
    spo_code                VARCHAR(24) NOT NULL UNIQUE,
    sale_date_from          DATE NOT NULL,
    sale_date_to            DATE NOT NULL,
    stay_date_from          DATE NOT NULL,
    stay_date_to            DATE NOT NULL,
    spo_type                VARCHAR(24) NOT NULL
        CHECK (spo_type IN ('PERCENT_DISCOUNT', 'FLAT_RATE_REDUCTION', 'LONG_STAY_7_EQUALS_6', 'FREE_BOARD_UPGRADE')),
    spo_value               NUMERIC(18, 2) NOT NULL,
    combinable_with_eb      BOOLEAN NOT NULL DEFAULT FALSE,
    combinable_with_longstay BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3.08 Tour Operator Allotment & Release Monitor (PMS-14B)
CREATE TABLE b2b_allotment_daily_block (
    to_contract_id          UUID NOT NULL REFERENCES b2b_tour_operator_contract(to_contract_id),
    category_id             UUID NOT NULL REFERENCES unit_category(category_id),
    stay_date               DATE NOT NULL,
    allotment_type          VARCHAR(24) NOT NULL CHECK (allotment_type IN ('GUARANTEED_COMMITMENT', 'RELEASE_ALLOTMENT')),
    allocated_rooms         SMALLINT NOT NULL,
    sold_rooms              SMALLINT NOT NULL DEFAULT 0,
    release_days_before     SMALLINT NOT NULL DEFAULT 14,
    PRIMARY KEY (to_contract_id, category_id, stay_date)
);

-- 3.09 Early Booking (EB) Pre-Season Cash Advance Burn-Down Pool (PMS-14C)
CREATE TABLE b2b_eb_advance_cash_pool (
    eb_pool_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    to_contract_id          UUID NOT NULL REFERENCES b2b_tour_operator_contract(to_contract_id),
    advance_received_amt    NUMERIC(18, 2) NOT NULL,
    currency_code           CHAR(3) NOT NULL,
    per_invoice_deduct_pct  NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
    utilized_burn_down_amt  NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    remaining_pool_amt      NUMERIC(18, 2) NOT NULL
);

-- 3.10 Tour Operator Voucher Inbox & 7-Layer Fiyat Kontrol Queue (PMS-14-INB)
CREATE TABLE to_voucher_price_check_queue (
    voucher_check_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    to_contract_id          UUID NOT NULL REFERENCES b2b_tour_operator_contract(to_contract_id),
    reservation_id          UUID,
    agency_voucher_no       VARCHAR(48) NOT NULL,
    voucher_claimed_net     NUMERIC(18, 2) NOT NULL,
    panoptesh_computed_net   NUMERIC(18, 2) NOT NULL,
    discrepancy_diff        NUMERIC(18, 2) NOT NULL,
    discrepancy_reason_code VARCHAR(32), -- e.g. 'EB_CUTOFF_EXCEEDED', 'CHILD_MONTH_BRACKET_MISMATCH'
    audit_status            VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (audit_status IN ('AUTO_MATCHED_GREEN', 'DISCREPANCY_FLAGGED', 'CLAIM_SENT_TO_TO', 'APPROVED_OVERRIDE'))
);

-- 3.11 Corporate Negotiated Rates (LRA / NLRA, PMS-14-CORP)
CREATE TABLE corporate_rate_agreement (
    corp_agreement_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cari_id                 UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    rate_plan_id            UUID NOT NULL REFERENCES rms_rate_plan(rate_plan_id),
    availability_type       VARCHAR(16) NOT NULL CHECK (availability_type IN ('LRA', 'NLRA')),
    discount_off_bar_pct    NUMERIC(5, 2) NOT NULL,
    annual_rn_target        INTEGER NOT NULL DEFAULT 100
);

-- 3.12 Group Block & Congress Master Routing (PMS-08)
CREATE TABLE group_block_master (
    group_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_code              VARCHAR(24) NOT NULL UNIQUE,
    group_name              TEXT NOT NULL,
    organizer_cari_id       UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    arrival_date            DATE NOT NULL,
    departure_date          DATE NOT NULL,
    block_status            VARCHAR(24) NOT NULL CHECK (block_status IN ('TENTATIVE', 'DEFINITE', 'IN_HOUSE', 'COMPLETED', 'LOST')),
    routing_template_code   VARCHAR(32) NOT NULL DEFAULT 'SPONSOR_SINGLE_COMPANION_SPLIT',
    master_pm_folio_win_id  UUID
);

-- 3.13 MICE Function Spaces & Divisible Ballroom DAG (PMS-13A)
CREATE TABLE mice_function_space (
    space_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    space_code              VARCHAR(24) NOT NULL UNIQUE, -- 'GRAND_BALLROOM', 'HALL_A', 'HALL_B'
    space_name_tr           TEXT NOT NULL,
    is_composite_ballroom   BOOLEAN NOT NULL DEFAULT FALSE,
    area_sqm                NUMERIC(8, 2) NOT NULL,
    max_banquet_pax         SMALLINT NOT NULL,
    max_theater_pax         SMALLINT NOT NULL,
    default_setup_mins      SMALLINT NOT NULL DEFAULT 120,
    default_teardown_mins   SMALLINT NOT NULL DEFAULT 60
);

CREATE TABLE mice_space_dag_edge (
    parent_space_id         UUID NOT NULL REFERENCES mice_function_space(space_id),
    child_space_id          UUID NOT NULL REFERENCES mice_function_space(space_id),
    PRIMARY KEY (parent_space_id, child_space_id)
);

-- 3.14 Banquet Event Order (BEO) & Guaranteed Cover Studio (PMS-13B / SLS-02)
CREATE TABLE banquet_event_order_beo (
    beo_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    beo_number              VARCHAR(24) NOT NULL UNIQUE,
    group_id                UUID REFERENCES group_block_master(group_id),
    space_id                UUID NOT NULL REFERENCES mice_function_space(space_id),
    event_start_ts          TIMESTAMPTZ NOT NULL,
    event_end_ts            TIMESTAMPTZ NOT NULL,
    setup_buffer_range      TSTZRANGE NOT NULL,
    expected_pax            SMALLINT NOT NULL,
    guaranteed_pax          SMALLINT NOT NULL,
    actual_counted_pax      SMALLINT,
    billed_pax              SMALLINT GENERATED ALWAYS AS (GREATEST(guaranteed_pax, COALESCE(actual_counted_pax, 0))) STORED,
    ddr_per_person_rate     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    version_no              SMALLINT NOT NULL DEFAULT 1,
    organizer_signed_at     TIMESTAMPTZ
);

-- 3.15 BEO Live Redline Diff Revisions (PMS-13B -> FNB-02 / WMS-10 / SLS-02)
CREATE TABLE beo_redline_revision_alert (
    redline_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    beo_id                  UUID NOT NULL REFERENCES banquet_event_order_beo(beo_id),
    version_no              SMALLINT NOT NULL,
    changed_field_summary   TEXT NOT NULL,
    diff_payload_jsonb      JSONB NOT NULL,
    kitchen_ack_by          UUID,
    banquet_ack_by          UUID,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

---

## 5. Section 4 / Domain 4: Reservations, Staggered Sharers, `Kale Kilit`, `N`-Window Folios, Cashiering, Guest Ops & Finance (`Depts 05, 06 & 16` — `Section 4: 14 Tables: 4.01..4.14 / Domain 4: 23 Tables Total`)

```sql
-- 4.01 Reservation Master Record (PMS-02 / PMS-02-RES)
CREATE TABLE reservation_master (
    reservation_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES resort_tenant_campus(tenant_id),
    pnr_code                VARCHAR(16) NOT NULL, -- Namespaced 'E-...' (Edge) vs 'C-...' (Cloud) during WAN partition
    primary_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    group_id                UUID REFERENCES group_block_master(group_id),
    booked_category_id      UUID REFERENCES unit_category(category_id), -- Nullable for non-room Walk-In Spa Day-Pass / Local Membership accounts
    assigned_unit_id        UUID REFERENCES physical_unit(unit_id),
    rate_plan_id            UUID REFERENCES rms_rate_plan(rate_plan_id),
    package_id              UUID REFERENCES package_wrapper(package_id),
    channel_source_code     VARCHAR(24) NOT NULL,
    agency_cari_id          UUID REFERENCES b2b_cari_account(cari_id),
    arrival_date            DATE NOT NULL,
    departure_date          DATE NOT NULL,
    is_day_use_gunubirlik   BOOLEAN NOT NULL DEFAULT FALSE,
    is_queue_room_waiting   BOOLEAN NOT NULL DEFAULT FALSE, -- PMS-07 Mass Turnover Queue
    reservation_status      VARCHAR(24) NOT NULL
        CHECK (reservation_status IN ('INQUIRY', 'OPTION_HOLD', 'CONFIRMED', 'WAITLISTED', 'IN_HOUSE', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW')),
    option_expires_at       TIMESTAMPTZ,
    hold_generation_token   UUID NOT NULL DEFAULT gen_random_uuid(),
    vcc_vault_token          VARCHAR(64),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (tenant_id, pnr_code),
    CHECK (departure_date > arrival_date OR (is_day_use_gunubirlik = TRUE AND departure_date = arrival_date))
);

-- 4.02 Staggered Companion/Sharer Sub-Stays & KBS Outbox State (PMS-02-RES / PMS-03)
CREATE TABLE reservation_stay_occupant (
    stay_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    profile_id              UUID NOT NULL REFERENCES golden_profile(profile_id),
    sharer_arrival_date     DATE NOT NULL,
    sharer_departure_date   DATE NOT NULL,
    completed_months_at_ref SMALLINT NOT NULL,
    booked_child_months     SMALLINT,
    age_discrepancy_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    target_folio_window_id  UUID NOT NULL,
    reg_card_signature_uri  TEXT,
    kbs_arrival_status      VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (kbs_arrival_status IN ('PENDING', 'QUEUED_OFFLINE', 'TRANSMITTED_ACK', 'EXEMPT')),
    kbs_departure_status    VARCHAR(24) NOT NULL DEFAULT 'NOT_DEPARTED',
    kbs_reference_uuid      UUID
);

-- 4.03 Multi-Scope Wristband & Kale Kilit Smart Card Credentials (PMS-04 / SPA-01 / SPA-11)
CREATE TABLE credential_media_pass (
    credential_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id), -- Nullable for Walk-In Day-Pass (SPA-01) & Local Members (SPA-11)
    holder_profile_id       UUID NOT NULL REFERENCES golden_profile(profile_id),
    target_folio_window_id  UUID,
    media_type              VARCHAR(24) NOT NULL
        CHECK (media_type IN ('KALE_KILIT_CARD', 'MIFARE_DESFIRE_WRISTBAND', 'BLE_MOBILE_KEY')),
    mifare_uid_hex          VARCHAR(32) NOT NULL,
    kale_key_seq_counter    INTEGER NOT NULL DEFAULT 1,
    scope_1_door_status     VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
        CHECK (scope_1_door_status IN ('HELD_UNTIL_ROOM_READY', 'ACTIVE', 'REVOKED')),
    scope_2_wallet_mode     VARCHAR(24) NOT NULL
        CHECK (scope_2_wallet_mode IN ('POST_PAID_FOLIO', 'PRE_PAID_STORED_VALUE', 'NO_CHARGE')),
    daily_spend_cap_try     NUMERIC(18, 2),
    prepaid_wallet_bal_try  NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    offline_kiosk_escrow_hold_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- 24h hold (250 TRY) on lost band until forest kiosks sync
    scope_4_board_code      VARCHAR(16) NOT NULL,
    issued_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    revoked_at              TIMESTAMPTZ
);

-- 4.04 CRO Quote-to-Close & Idempotent 3DS Pay-by-Link Intents (PMS-15 / PMS-02-DEP)
CREATE TABLE pay_by_link_intent (
    payment_intent_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    hold_generation_token   UUID NOT NULL,
    amount_requested        NUMERIC(18, 2) NOT NULL,
    currency_code           CHAR(3) NOT NULL DEFAULT 'TRY',
    installment_count       SMALLINT NOT NULL DEFAULT 1,
    vpos_gateway_code       VARCHAR(24) NOT NULL,
    webhook_status          VARCHAR(32) NOT NULL DEFAULT 'LINK_SENT'
        CHECK (webhook_status IN ('LINK_SENT', 'LINK_OPENED', '3DS_IN_PROGRESS_EXTENDED', 'PAID_POSTED', 'CARD_DECLINED', 'EXPIRED_REVOKED')),
    bank_rrn_auth_code      VARCHAR(32),
    expires_at              TIMESTAMPTZ NOT NULL
);

-- 4.05 N-Window Split Folio (Strict 1 Window = 1 Seller VKN Invariant, PMS-05)
CREATE TABLE folio_window (
    folio_window_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID REFERENCES reservation_master(reservation_id), -- Nullable for Walk-In Day-Pass / Member Folios
    window_number           SMALLINT NOT NULL CHECK (window_number BETWEEN 1 AND 8),
    window_purpose          VARCHAR(32) NOT NULL
        CHECK (window_purpose IN ('W1_ACCOMMODATION_AGENCY', 'W2_GUEST_EXTRAS', 'W3_MEDICAL_CLINIC_13L', 'W4_HOA_UTILITY', 'GROUP_MASTER_PM', 'COMPANY_SPONSOR', 'TRAVEL_AGENCY', 'CUSTOM_SPLIT', 'WALK_IN_DAY_PASS', 'TENANT_VKN_PASS_THROUGH', 'LATE_CHARGE_POST_CHECKOUT')),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    payer_profile_id        UUID REFERENCES golden_profile(profile_id),
    payer_cari_id           UUID REFERENCES b2b_cari_account(cari_id),
    window_status           VARCHAR(24) NOT NULL DEFAULT 'OPEN'
        CHECK (window_status IN ('OPEN', 'CLOSED_INVOICED', 'LATE_CHARGE_QUEUE')),
    UNIQUE (reservation_id, window_number),
    UNIQUE (folio_window_id, seller_vkn_id)
);

-- 4.05B Automated Folio Routing Rules (PMS-05 / PMS-08)
CREATE TABLE folio_routing_rule (
    routing_rule_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    group_id                UUID REFERENCES group_block_master(group_id),
    trx_code_pattern        VARCHAR(32) NOT NULL, -- e.g. 'ROOM_*', 'FNB_MINIBAR', 'SPA_MED_*'
    source_stay_id          UUID REFERENCES reservation_stay_occupant(stay_id),
    target_folio_window_id  UUID NOT NULL,
    target_seller_vkn_id    UUID NOT NULL,
    split_percentage        NUMERIC(5, 2) NOT NULL DEFAULT 100.00,
    daily_cap_try           NUMERIC(18, 2),
    FOREIGN KEY (target_folio_window_id, target_seller_vkn_id) REFERENCES folio_window(folio_window_id, seller_vkn_id)
);

-- 4.06 Double-Entry Folio Ledger Postings (Append-Only, PMS-05 / PMS-06 / PMS-10)
CREATE TABLE folio_ledger_entry (
    entry_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID NOT NULL,
    seller_vkn_id           UUID NOT NULL,
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id),
    business_date           DATE NOT NULL,
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    entry_direction         CHAR(1) NOT NULL CHECK (entry_direction IN ('D', 'C')),
    trx_code                VARCHAR(24) NOT NULL,
    usali_schedule_code     VARCHAR(16) NOT NULL,
    logo_gl_account_code    VARCHAR(32) NOT NULL,
    is_non_fiscal_passthrough BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE for FIN-17 Model A tenant room-charge clearing (136/336)
    net_amount_try          NUMERIC(18, 2) NOT NULL,
    kdv_rate_pct            NUMERIC(5, 2) NOT NULL,
    kdv_amount_try          NUMERIC(18, 2) NOT NULL,
    konaklama_tax_rate_pct  NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    konaklama_tax_amt_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    gross_amount_try        NUMERIC(18, 2) NOT NULL,
    fx_currency_code        CHAR(3) NOT NULL DEFAULT 'TRY',
    fx_amount               NUMERIC(18, 2) NOT NULL,
    tcmb_fx_rate            NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    reverses_entry_id       UUID REFERENCES folio_ledger_entry(entry_id),
    prior_okc_receipt_ref   VARCHAR(64),
    FOREIGN KEY (folio_window_id, seller_vkn_id) REFERENCES folio_window(folio_window_id, seller_vkn_id)
);

-- 4.07 Package Allowance Accrual, Drawdown & Breakage Sub-Ledger (PMS-12-PKG / PMS-10)
CREATE TABLE package_allowance_ledger (
    allowance_entry_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    split_line_id           UUID NOT NULL REFERENCES package_allowance_split_line(split_line_id),
    business_date           DATE NOT NULL,
    entry_type              VARCHAR(24) NOT NULL
        CHECK (entry_type IN ('NIGHTLY_ACCRUAL', 'OUTLET_CONSUMPTION', 'NIGHT_AUDIT_BREAKAGE_SWEEP')),
    amount_try              NUMERIC(18, 2) NOT NULL,
    source_pos_check_id     UUID
);

-- 4.08 Cashier Shift Sessions & Blind Cash Drops (PMS-06-CLS / FNB-07 / FIN-12)
CREATE TABLE cashier_shift_session (
    shift_session_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cashier_user_id         UUID NOT NULL REFERENCES iam_staff_user(user_id),
    profit_center_id        UUID NOT NULL REFERENCES profit_center_facility(profit_center_id),
    business_date           DATE NOT NULL,
    opening_float_try       NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    system_expected_cash    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    blind_declared_cash     NUMERIC(18, 2),
    general_cashier_counted NUMERIC(18, 2),
    over_short_variance_try NUMERIC(18, 2),
    variance_reason_code    VARCHAR(32),
    shift_status            VARCHAR(24) NOT NULL DEFAULT 'OPEN'
        CHECK (shift_status IN ('OPEN', 'BLIND_DROPPED', 'VERIFIED_BY_ANA_KASA'))
);

-- 4.09 Zero-Downtime Night Audit & Morning Income Audit Exceptions (PMS-10 / PMS-10-IA)
CREATE TABLE night_audit_run_log (
    audit_run_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_date_closed    DATE NOT NULL UNIQUE,
    cutoff_partition_ts     TIMESTAMPTZ NOT NULL,
    guest_ledger_balance    NUMERIC(18, 2) NOT NULL,
    city_ledger_balance     NUMERIC(18, 2) NOT NULL,
    deposit_ledger_balance  NUMERIC(18, 2) NOT NULL,
    income_auditor_user_id  UUID REFERENCES iam_staff_user(user_id),
    income_audit_signed_at  TIMESTAMPTZ,
    logo_mahsup_pushed      BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE income_audit_exception_task (
    exception_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_date           DATE NOT NULL,
    exception_type          VARCHAR(32) NOT NULL
        CHECK (exception_type IN ('CHILD_AGE_MISMATCH', 'MANUAL_RATE_OVERRIDE', 'POST_FIRE_VOID', 'REBATE_ISSUED', 'SLEEP_SKIP_DISCREPANCY')),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    pos_check_id            UUID,
    financial_delta_try     NUMERIC(18, 2) NOT NULL,
    resolution_status       VARCHAR(24) NOT NULL DEFAULT 'OPEN'
        CHECK (resolution_status IN ('OPEN', 'BILLED_TO_AGENCY', 'CHARGED_TO_GUEST', 'APPROVED_WAIVED'))
);

-- 4.10 Omnichannel Concierge Requests, Traces & SLA Escalation (GX-01 / PMS-17)
CREATE TABLE guest_concierge_request (
    request_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    unit_id                 UUID REFERENCES physical_unit(unit_id),
    source_channel          VARCHAR(24) NOT NULL CHECK (source_channel IN ('GUEST_APP', 'WHATSAPP', 'PBX_CALL', 'IN_STAY_PULSE_GX10')),
    request_category        VARCHAR(24) NOT NULL CHECK (request_category IN ('HK_AMENITY', 'CMMS_FAULT', 'BELL_LUGGAGE', 'VIP_SETUP_GX13', 'SERVICE_RECOVERY')),
    description_text        TEXT NOT NULL,
    linked_hk_task_id       UUID,
    linked_cmms_wo_id       UUID,
    sla_due_at              TIMESTAMPTZ NOT NULL,
    request_status          VARCHAR(24) NOT NULL DEFAULT 'OPEN'
);

-- 4.11 Lost & Found Chain-of-Custody Register (GX-12)
CREATE TABLE lost_and_found_item (
    found_item_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    found_in_unit_id        UUID REFERENCES physical_unit(unit_id),
    found_zone_description  TEXT NOT NULL,
    found_by_user_id        UUID NOT NULL REFERENCES iam_staff_user(user_id),
    item_photo_uri          TEXT NOT NULL,
    storage_bin_barcode     VARCHAR(32) NOT NULL,
    matched_profile_id      UUID REFERENCES golden_profile(profile_id),
    custody_status          VARCHAR(24) NOT NULL DEFAULT 'IN_STORAGE'
        CHECK (custody_status IN ('IN_STORAGE', 'CLAIMED_BY_GUEST', 'SHIPPED_COURIER', 'STATUTORY_DISPOSED'))
);

-- 4.12 Bell Desk Luggage Custody & Queue-Room Auto-Dispatch (OPS-03A)
CREATE TABLE bell_luggage_custody_tag (
    luggage_tag_id          UUID PRIMARY KEY DEFAULT pg_uuidv7(),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    bag_count               SMALLINT NOT NULL,
    holding_rack_slot       VARCHAR(16),
    bellboy_user_id         UUID REFERENCES iam_staff_user(user_id),
    luggage_stage           VARCHAR(32) NOT NULL DEFAULT 'CURB_TAGGED_HOLDING'
        CHECK (luggage_stage IN ('CURB_TAGGED_HOLDING', 'AUTO_DISPATCHED_ROOM_READY', 'IN_TRANSIT', 'DELIVERED_IN_ROOM', 'DEPARTURE_STORED')),
    tagged_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    bellboy_dispatched_at   TIMESTAMPTZ,
    in_transit_at           TIMESTAMPTZ,
    room_delivered_at       TIMESTAMPTZ,
    delivered_photo_uri     TEXT,
    is_experiment           BOOLEAN NOT NULL DEFAULT FALSE,
    is_reconstructed        BOOLEAN NOT NULL DEFAULT FALSE
);

-- 4.13 Valet Parking, Walk-Around Photos & EV Charging (OPS-03B)
CREATE TABLE valet_vehicle_custody (
    valet_ticket_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    license_plate           VARCHAR(20) NOT NULL,
    walk_around_photo_uris  TEXT[] NOT NULL,
    parking_bay_code        VARCHAR(16) NOT NULL,
    key_safe_hook_no        SMALLINT NOT NULL,
    ev_kwh_delivered        NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    valet_status            VARCHAR(24) NOT NULL DEFAULT 'PARKED'
        CHECK (valet_status IN ('PARKED', 'SUMMONED_BY_GUEST', 'RETRIEVING', 'DELIVERED_AT_PORCH'))
);

-- 4.14 Airport Transfer & TÜRSAB / U-ETDS Excursion Manifest (GX-11 / GX-07)
CREATE TABLE transport_shuttle_manifest (
    manifest_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transport_type          VARCHAR(24) NOT NULL CHECK (transport_type IN ('VIP_AIRPORT_TRANSFER', 'RESORT_SHUTTLE', 'TURSAB_EXCURSION_GX07')),
    flight_number           VARCHAR(16),
    tursab_agency_license   VARCHAR(24),
    vehicle_d2_cert_no      VARCHAR(24),
    vehicle_plate           VARCHAR(20) NOT NULL,
    scheduled_departure_ts  TIMESTAMPTZ NOT NULL,
    kumanya_lunchbox_count  SMALLINT NOT NULL DEFAULT 0,
    uetds_transmission_ref  VARCHAR(48)
);

-- 4.14B Transport & Excursion Passenger Seat / Roll-Call Manifest (GX-07 / GX-11)
CREATE TABLE transport_manifest_passenger (
    manifest_id             UUID NOT NULL REFERENCES transport_shuttle_manifest(manifest_id),
    profile_id              UUID NOT NULL REFERENCES golden_profile(profile_id),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id),
    seat_number             VARCHAR(8),
    boarded_outbound_ack    BOOLEAN NOT NULL DEFAULT FALSE,
    boarded_return_ack      BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (manifest_id, profile_id)
);

-- 4.15 Formalized E-Document Invoice & Locked GİB ETTN (FIN-02 / PMS-05-HIST)
CREATE TABLE e_document_invoice (
    invoice_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID,
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    buyer_cari_id           UUID REFERENCES b2b_cari_account(cari_id),
    gib_ettn_uuid           UUID NOT NULL UNIQUE,
    document_type           VARCHAR(24) NOT NULL
        CHECK (document_type IN ('TEMEL_E_FATURA', 'TICARI_E_FATURA', 'E_ARSIV', 'E_IADE', 'GIDER_PUSULASI', 'AIDAT_MAKBUZU')),
    gib_invoice_number      VARCHAR(16) NOT NULL UNIQUE,
    fiscal_document_ts      TIMESTAMPTZ NOT NULL,
    business_date           DATE NOT NULL,
    earliest_checkout_date  DATE, -- Enforces VUK 231/5 <= 7 days & same month on batch agency invoices
    gib_exemption_code      VARCHAR(16),
    already_sent_to_gib     BOOLEAN NOT NULL DEFAULT TRUE,
    refund_workflow_state   VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
        CHECK (refund_workflow_state IN ('ACTIVE', 'CANCELLED_IN_8D_WINDOW', 'GIDER_PUSULASI_REFUNDED', 'AWAITING_BUYER_E_IADE', 'E_IADE_MATCHED')),
    panoptesh_ext_ref_uid    UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    logo_sync_status        VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (logo_sync_status IN ('PENDING', 'PUSHED_VERIFIED', 'RETRY_QUEUED', 'PRIOR_PERIOD_ADJUSTED')),
    logo_logical_ref        INTEGER,
    FOREIGN KEY (folio_window_id, seller_vkn_id) REFERENCES folio_window(folio_window_id, seller_vkn_id)
);

-- 4.16 City Ledger (AR) Open Items & Gross-Bucket Pro-Rata Kur Farkı Settlement (FIN-05, KDVK Art. 24/c)
CREATE TABLE city_ledger_ar_settlement (
    settlement_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id              UUID NOT NULL REFERENCES e_document_invoice(invoice_id),
    cari_id                 UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    logo_bank_voucher_ref   INTEGER NOT NULL, -- Pulled from Logo REST API 102 Banka Tahsilatı
    invoice_fx_rate         NUMERIC(18, 6) NOT NULL,
    payment_fx_rate         NUMERIC(18, 6) NOT NULL,
    settled_fx_amount       NUMERIC(18, 2) NOT NULL,
    realized_kur_farki_try  NUMERIC(18, 2) NOT NULL,
    pro_rata_kdv_01_try     NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Computed per gross FX tax bucket
    pro_rata_kdv_10_try     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    pro_rata_kdv_20_try     NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    exempt_00_try           NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    konaklama_vergisi_excluded_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    kur_farki_settlement_mode VARCHAR(40) NOT NULL DEFAULT 'OUTBOUND_LEHTE_EFATURA'
        CHECK (kur_farki_settlement_mode IN ('OUTBOUND_LEHTE_EFATURA', 'INBOUND_ALEYHTE_DOMESTIC_EFATURA', 'ALEYHTE_FOREIGN_NON_RESIDENT_VOUCHER')),
    kur_farki_invoice_id    UUID REFERENCES e_document_invoice(invoice_id)
);

-- 4.17 Tour Operator & Foreign-OTA Statement Reconciliation & KDV-2 (FIN-12A)
CREATE TABLE agency_ota_statement_recon (
    recon_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cari_id                 UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    statement_month         CHAR(7) NOT NULL, -- 'YYYY-MM'
    gross_booking_amt_try   NUMERIC(18, 2) NOT NULL,
    eb_advance_deducted_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    commission_net_try      NUMERIC(18, 2) NOT NULL,
    domestic_kdv_191_try    NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    foreign_ota_kdv2_360_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Sorumlu Sıfatıyla KDV-2 (20%)
    logo_ext_ref_uid        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()
);

-- 4.18 Bank POS Valör Calendar & KVKK-Safe Chargeback Dossier (FIN-04)
CREATE TABLE bank_pos_valor_settlement (
    pos_trx_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_entry_id          UUID REFERENCES folio_ledger_entry(entry_id),
    bank_terminal_id        VARCHAR(24) NOT NULL,
    gross_swipe_amt_try     NUMERIC(18, 2) NOT NULL,
    mdr_commission_pct      NUMERIC(5, 2) NOT NULL,
    expected_valor_date     DATE NOT NULL,
    chargeback_case_status  VARCHAR(24) NOT NULL DEFAULT 'NONE'
        CHECK (chargeback_case_status IN ('NONE', 'DOSSIER_COMPILED_NO_KBS', 'WON', 'LOST'))
);

-- 4.19 Commercial Retail Tenant Leases (Models A, B & C, FIN-17)
CREATE TABLE retail_tenant_lease_contract (
    lease_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_cari_id          UUID NOT NULL REFERENCES b2b_cari_account(cari_id),
    shop_unit_id            UUID NOT NULL REFERENCES physical_unit(unit_id),
    commercial_model         VARCHAR(16) NOT NULL
        CHECK (commercial_model IN ('MODEL_A_OWN_VKN_CLEARING', 'MODEL_B_RESORT_VKN_CONCESSION', 'MODEL_C_BASE_OR_TURNOVER_RENT')),
    monthly_base_rent_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    turnover_rent_pct       NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    clearing_fee_pct        NUMERIC(5, 2) NOT NULL DEFAULT 2.50
);

-- 4.20 Transactional Integration Outbox & Dead-Letter Queue (EXEC-06A)
CREATE TABLE integration_transactional_outbox (
    outbox_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_system           VARCHAR(24) NOT NULL
        CHECK (target_system IN ('LOGO_REST_API', 'GIB_SPECIAL_INTEGRATOR', 'EGM_JANDARMA_KBS', 'OTA_CHANNEL_SWITCH', 'IYS_GATEWAY', 'HOTSPOT_5651')),
    idempotency_key         VARCHAR(128) NOT NULL UNIQUE,
    payload_jsonb           JSONB NOT NULL,
    delivery_status         VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (delivery_status IN ('PENDING', 'IN_FLIGHT_QUERY_BEFORE_RETRY', 'DELIVERED_ACK', 'DEAD_LETTER_REPAIR_QUEUE')),
    retry_count             SMALLINT NOT NULL DEFAULT 0,
    next_retry_at           TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    last_error_detail       TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
```

---

## 6. Continuation to Step 4A Part 2 (`Domains 5–9`)
See **[`STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_4A_PART2_OPERATIONAL_DEPARTMENT_SCHEMAS.md)** for the remaining canonical PostgreSQL 16+ tables (`Depts 07–15, 17–20`).
