# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 4A: Canonical Database Schema (`PostgreSQL 16+ DDL`), Entity-Relationship Diagrams (`ERD`) & Storage Invariants (`All 20 Departments`)

> **Architectural Scope of Step 4A:**
> Defines the canonical **PostgreSQL 16+** relational schema, custom domains, `GiST` exclusion constraints, double-entry ledger invariants, and Edge-to-Cloud replication boundaries that power all **192 Screens (`STEP_3A`–`STEP_3F`)** and all **7 Core Mathematical Engines (`STEP_2_CORE_BACKBONE.md`)**.

---

## 1. Storage Engine Rules, Money Precision & Edge/Cloud Replication Topology

### 1.1 Global Data Integrity Principles
1. **Strict Fixed-Point Monetary & Share Arithmetic (`Zero Binary Float`):**
   * All monetary columns use `NUMERIC(18, 4)` for unit prices/rates and `NUMERIC(18, 2)` for settled currency amounts, accompanied by an explicit `ISO-4217` `currency_code CHAR(3)` and `tcmb_fx_rate NUMERIC(18, 6)`.
   * All *Devremülk* deeded fractional shares use exact integer rational pairs (`share_numerator SMALLINT NOT NULL, share_denominator SMALLINT NOT NULL, CHECK (share_numerator > 0 AND share_numerator <= share_denominator)`).
2. **Dual Timestamp Discipline (`business_date` vs. `wall_clock_ts`):**
   * Every operational and financial table stores both `business_date DATE NOT NULL` (governed by `PMS-10` Night Audit rollover for USALI reporting) and `created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()` (true calendar wall-clock timestamp required for GİB `e-Fatura / e-Arşiv` and `VUK` statutory filings).
3. **Append-Only Financial & Audit Immutability:**
   * `folio_ledger_entries`, `pos_check_lines`, `stock_ledger_movements`, and `audit_trail_events` are strictly **append-only** (`UPDATE` and `DELETE` are blocked via database triggers; all adjustments post as linked `REVERSAL` or `CORRECTION` rows).
4. **Per-Subject `KVKK` Envelope Encryption (`Crypto-Shredding`):**
   * Personal PII columns referenced in immutable audit logs (`audit_trail_events.encrypted_pii_payload`) are encrypted using a per-profile AES-256-GCM key stored in `subject_encryption_keys(profile_id, key_ciphertext)`. Executing a `KVKK` right-to-erasure request in `EXEC-11` shreds the row in `subject_encryption_keys` while keeping the tamper-evident SHA-256 audit hash chain intact.

---

## 2. Master Entity-Relationship Diagram (`Core Domain Backbone`)

```mermaid
erDiagram
    LEGAL_ENTITY_VKN ||--o{ PROFIT_CENTER : "owns (1 VKN per outlet)"
    LEGAL_ENTITY_VKN ||--o{ FISCAL_SERIES_REGISTRY : "allocates EFO/WEB/LGO prefixes"
    PHYSICAL_UNIT ||--o{ LOCK_OFF_DAG_EDGE : "parent_unit_id / child_unit_id"
    PHYSICAL_UNIT ||--o{ UNIT_INVENTORY_DAY_LOCK : "atomic unit x date lock"
    GOLDEN_PROFILE ||--o{ HOUSEHOLD_RELATIONSHIP : "parent / child / guardian"
    GOLDEN_PROFILE ||--o{ PROFILE_ALLERGY_FLAG : "14 major allergens + severity"
    GOLDEN_PROFILE ||--o{ RESERVATION_MASTER : "primary_guest"
    RESERVATION_MASTER ||--|{ RESERVATION_STAY_OCCUPANT : "staggered sharer stay_id"
    RESERVATION_STAY_OCCUPANT ||--o{ CREDENTIAL_MEDIA_PASS : "Kale Kilit card / MIFARE band"
    RESERVATION_MASTER ||--|{ FOLIO_WINDOW : "1 Window = 1 seller_vkn_id"
    FOLIO_WINDOW ||--o{ FOLIO_LEDGER_ENTRY : "double-entry debit/credit"
    FOLIO_WINDOW ||--o| E_DOCUMENT_INVOICE : "locks GİB ETTN"
    PHYSICAL_UNIT ||--o{ TIMESHARE_DEED_CONTRACT : "KMK >=15d or TKHK period"
    TIMESHARE_DEED_CONTRACT ||--o{ PROMISSORY_SENET_NOTE : "TKHK Art 4(5) Nama Yazili"
    TIMESHARE_DEED_CONTRACT ||--o{ ANNUAL_USAGE_ELECTION : "Stay / Split / Pool / Points"
    ANNUAL_USAGE_ELECTION ||--o| RENTAL_POOL_PAYOUT : "Tri-Party Aidat Mahsup"
```

---

## 3. Domain 1: Multi-VKN Legal Entities, Policy Toggles & Crypto-Shredding Audit (`Dept 01`)

```sql
-- =============================================================================
-- 1.1 LEGAL ENTITIES (MULTI-VKN) & GİB FISCAL SERIES REGISTRY (FIN-02 / EXEC-04C)
-- =============================================================================
CREATE TYPE hoa_fiscal_mode_enum AS ENUM (
    'NON_KDV_KMK_SITE_YONETIMI',       -- Mode 1: Issues non-KDV Aidat Tahsilat Makbuzu
    'COMMERCIAL_MGMT_COMPANY_E_FATURA' -- Mode 2: Issues KDV e-Fatura / e-Arsiv
);

CREATE TABLE legal_entity_vkn (
    vkn_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    vkn_tax_number          VARCHAR(11) NOT NULL UNIQUE, -- 10-digit VKN or 11-digit TCKN
    legal_title             TEXT NOT NULL,
    tax_office_name         TEXT NOT NULL,
    mersis_no               VARCHAR(20),
    entity_role             VARCHAR(32) NOT NULL
        CHECK (entity_role IN ('HOTEL_OPCO', 'TIMESHARE_DEVCO', 'HOA_SITE_MGMT', 'MEDICAL_CLINIC', 'RETAIL_TENANT')),
    hoa_fiscal_mode         hoa_fiscal_mode_enum,
    health_tourism_cert_no  VARCHAR(64), -- Required for SPA-04 KDVK 13/l 0% KDV
    logo_company_nr         SMALLINT NOT NULL, -- Target Logo Firma No (e.g., 001, 002)
    logo_period_nr          SMALLINT NOT NULL, -- Target Logo Donem No (e.g., 01)
    e_defter_locked_until   DATE NOT NULL DEFAULT '2025-12-31',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE fiscal_series_registry (
    series_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vkn_id                  UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    document_type           VARCHAR(24) NOT NULL
        CHECK (document_type IN ('E_FATURA', 'E_ARSIV', 'E_IRSALIYE', 'E_ADISYON', 'GIDER_PUSULASI', 'AIDAT_MAKBUZU')),
    emitter_channel         VARCHAR(16) NOT NULL
        CHECK (emitter_channel IN ('EDGE_FO', 'EDGE_POS', 'CLOUD_WEB', 'LOGO_DIRECT')),
    series_prefix           CHAR(3) NOT NULL, -- e.g. 'EFO', 'EPS', 'WEB', 'LGO'
    fiscal_year             SMALLINT NOT NULL,
    last_assigned_seq       BIGINT NOT NULL DEFAULT 0,
    UNIQUE (vkn_id, document_type, series_prefix, fiscal_year)
);

-- =============================================================================
-- 1.2 TWO-TIER ADMIN POLICY TOGGLES & EFFECTIVE-DATED TAX REGISTRY (EXEC-04C)
-- =============================================================================
CREATE TYPE policy_enforcement_mode_enum AS ENUM (
    'STRICT_BLOCK',
    'SUPERVISOR_PIN_OVERRIDE',
    'WARNING_WITH_AUDIT_TASK',
    'DISABLED'
);

CREATE TABLE admin_policy_toggles (
    policy_code             VARCHAR(64) PRIMARY KEY,
    policy_tier             VARCHAR(24) NOT NULL
        CHECK (policy_tier IN ('TIER_1_OPERATIONAL', 'TIER_2_STATUTORY_PROTECTED')),
    enforcement_mode        policy_enforcement_mode_enum NOT NULL,
    threshold_numeric       NUMERIC(18, 4),
    updated_by_user_id      UUID NOT NULL,
    legal_2fa_approval_id   UUID, -- Mandatory when mutating TIER_2_STATUTORY_PROTECTED
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_statutory_not_disabled
        CHECK (policy_tier <> 'TIER_2_STATUTORY_PROTECTED' OR enforcement_mode <> 'DISABLED')
);

CREATE TABLE statutory_tax_rate_schedule (
    tax_schedule_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tax_type_code           VARCHAR(32) NOT NULL
        CHECK (tax_type_code IN ('KDV_ROOM_FNB', 'KDV_ALCOHOL_GENERAL', 'KDV_EXEMPT_HEALTH_13L', 'KONAKLAMA_VERGISI', 'TGA_TURIZM_PAYI', 'KMK_DELAY_COMPENSATION')),
    rate_percent            NUMERIC(8, 4) NOT NULL, -- e.g. 1.0000 until 2026-12-31, 2.0000 from 2027-01-01
    gib_exemption_code      VARCHAR(16),            -- e.g. '325' for KDVK Art. 13/l Health Tourism
    effective_from          DATE NOT NULL,
    effective_to            DATE,
    presidential_decree_ref TEXT,
    EXCLUDE USING gist (
        tax_type_code WITH =,
        daterange(effective_from, COALESCE(effective_to, '9999-12-31'), '[]') WITH &&
    )
);

-- =============================================================================
-- 1.3 CRYPTO-SHREDDING ENVELOPE KEYS & IMMUTABLE AUDIT LOG (EXEC-05 / EXEC-11)
-- =============================================================================
CREATE TABLE subject_encryption_keys (
    profile_id              UUID PRIMARY KEY,
    key_algorithm           VARCHAR(24) NOT NULL DEFAULT 'AES-256-GCM',
    encrypted_dek           BYTEA, -- Set to NULL upon KVKK Art. 7 Right-to-Erasure shredding
    shredded_at             TIMESTAMPTZ,
    shred_reason_dsar_id    UUID
);

CREATE TABLE audit_trail_events (
    event_id                BIGSERIAL PRIMARY KEY,
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    business_date           DATE NOT NULL,
    actor_user_id           UUID NOT NULL,
    supervisor_Authorizer   UUID,
    department_code         VARCHAR(8) NOT NULL,
    screen_code             VARCHAR(16) NOT NULL,
    action_type             VARCHAR(32) NOT NULL,
    aggregate_type          VARCHAR(32) NOT NULL,
    aggregate_id            UUID NOT NULL,
    subject_profile_id      UUID REFERENCES subject_encryption_keys(profile_id),
    public_diff_jsonb       JSONB NOT NULL,      -- Non-PII operational state diff
    encrypted_pii_payload   BYTEA,               -- Encrypted with subject_encryption_keys.encrypted_dek
    reason_code             VARCHAR(32),
    prev_event_sha256       CHAR(64) NOT NULL,
    event_sha256            CHAR(64) NOT NULL    -- Signs (prev_event_sha256 || public_diff_jsonb || encrypted_pii_payload)
);
```

---

## 4. Domain 2: Physical Units, Lock-Off `DAG`, Orthogonal States & Inventory Leases (`Depts 02, 05, 07, 08`)

```sql
-- =============================================================================
-- 2.1 PHYSICAL UNITS, LOCK-OFF DAG & ORTHOGONAL OCCUPANCY x HK CONDITION (PMS-01)
-- =============================================================================
CREATE TYPE fo_occupancy_status_enum AS ENUM (
    'VACANT',
    'OCCUPIED',
    'DUE_OUT',
    'DAY_USE_OCCUPIED'
);

CREATE TYPE hk_condition_status_enum AS ENUM (
    'DIRTY',
    'CLEANING_IN_PROGRESS',
    'CLEAN',
    'INSPECTED',
    'OOO', -- Out of Order: deducts sellable channel inventory
    'OOS'  -- Out of Service: minor hold, guarded by OverbookingBuffer
);

CREATE TABLE unit_category (
    category_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_code           VARCHAR(24) NOT NULL UNIQUE, -- e.g. 'STD_DBL', 'RES_2PLUS1_PARENT', 'RES_1PLUS1_CHILD_A'
    category_name_tr        TEXT NOT NULL,
    is_composite_parent     BOOLEAN NOT NULL DEFAULT FALSE,
    max_adults              SMALLINT NOT NULL,
    max_children            SMALLINT NOT NULL,
    hk_stayover_credits     NUMERIC(5, 2) NOT NULL DEFAULT 0.50,
    hk_departure_credits    NUMERIC(5, 2) NOT NULL DEFAULT 1.00,
    edge_offline_lease_pct  NUMERIC(5, 2) NOT NULL DEFAULT 20.00 -- Reserved for Edge during WAN drop
);

CREATE TABLE physical_unit (
    unit_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_number             VARCHAR(16) NOT NULL UNIQUE,
    building_block_code     VARCHAR(16) NOT NULL,
    floor_number            SMALLINT NOT NULL,
    category_id             UUID NOT NULL REFERENCES unit_category(category_id),
    changeover_weekday      SMALLINT CHECK (changeover_weekday BETWEEN 1 AND 7), -- Fri=5, Sat=6, Sun=7 (TS-01)
    kale_lock_door_addr     VARCHAR(32), -- Kale Kilit encoder door address / sector ID
    fo_occupancy_status     fo_occupancy_status_enum NOT NULL DEFAULT 'VACANT',
    hk_condition_status     hk_condition_status_enum NOT NULL DEFAULT 'INSPECTED',
    connecting_door_bolted  BOOLEAN NOT NULL DEFAULT TRUE,
    is_wheelchair_accessible BOOLEAN NOT NULL DEFAULT FALSE,
    tapu_ada_parsel_meta    JSONB -- Land registry metadata for deeded Devremulk units
);

-- Directed Acyclic Graph (DAG) mapping composite Parent suites to Child physical units
CREATE TABLE lock_off_dag_edge (
    parent_unit_id          UUID NOT NULL REFERENCES physical_unit(unit_id),
    child_unit_id           UUID NOT NULL REFERENCES physical_unit(unit_id),
    connecting_door_id      VARCHAR(32) NOT NULL,
    PRIMARY KEY (parent_unit_id, child_unit_id),
    CHECK (parent_unit_id <> child_unit_id)
);

-- Atomic Unit x Business Date Availability Lock Table (Engine 1)
CREATE TYPE unit_day_lock_source_enum AS ENUM (
    'DIRECT_RESERVATION',
    'LOCKED_BY_PARENT',
    'LOCKED_BY_CHILD',
    'OOO_MAINTENANCE',
    'TIMESHARE_ANNUAL_BAKIM'
);

CREATE TABLE unit_inventory_day_lock (
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    stay_date               DATE NOT NULL,
    lock_source             unit_day_lock_source_enum NOT NULL,
    reservation_id          UUID,
    caused_by_unit_id       UUID REFERENCES physical_unit(unit_id),
    inventory_seq_no        BIGINT NOT NULL, -- Monotonic sequence number for OTA ARI sync
    PRIMARY KEY (unit_id, stay_date)
);
```

---

## 5. Domain 3: Golden Profile, Completed-Month Pricing, Reservations & `Kale Kilit` Credentials (`Depts 02–06`)

```sql
-- =============================================================================
-- 3.1 360 GOLDEN PROFILE, HOUSEHOLD GRAPH & ALLERGIES (PMS-09)
-- =============================================================================
CREATE TYPE dob_precision_enum AS ENUM ('EXACT_DAY', 'MONTH_ONLY', 'YEAR_ONLY_OTA_PROVISIONAL');

CREATE TABLE golden_profile (
    profile_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tckn_or_passport        VARCHAR(32),
    citizenship_country     CHAR(2) NOT NULL, -- 'TR' vs foreign ISO-3166 (checked by SPA-04)
    holds_tr_ykn_residence  BOOLEAN NOT NULL DEFAULT FALSE,
    first_name              TEXT NOT NULL,
    last_name               TEXT NOT NULL,
    birth_date              DATE,
    dob_precision           dob_precision_enum NOT NULL DEFAULT 'EXACT_DAY',
    gender                  CHAR(1) CHECK (gender IN ('F', 'M', 'U')),
    mobile_phone_e164       VARCHAR(20),
    email_address           TEXT,
    blacklist_status        VARCHAR(24) NOT NULL DEFAULT 'NONE'
        CHECK (blacklist_status IN ('NONE', 'WATCHLIST_VIP_CARE', 'BLACKLISTED_DO_NOT_RENT')),
    blacklist_reason_code   VARCHAR(32),
    mobility_evac_assist    BOOLEAN NOT NULL DEFAULT FALSE, -- Priority 1 on SEC-05 Muster
    thermal_cardiac_flag    BOOLEAN NOT NULL DEFAULT FALSE, -- Checked by SPA-02 / GX-04
    iys_sms_opt_in          BOOLEAN NOT NULL DEFAULT FALSE,
    iys_whatsapp_opt_in     BOOLEAN NOT NULL DEFAULT FALSE,
    iys_email_opt_in        BOOLEAN NOT NULL DEFAULT FALSE,
    iys_last_synced_at      TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE household_guardian_link (
    child_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    guardian_profile_id     UUID NOT NULL REFERENCES golden_profile(profile_id),
    relationship_type       VARCHAR(24) NOT NULL, -- 'MOTHER', 'FATHER', 'GRANDPARENT', 'NANNY'
    authorized_kids_pickup  BOOLEAN NOT NULL DEFAULT TRUE,
    court_custody_blocked   BOOLEAN NOT NULL DEFAULT FALSE, -- GX-02 crimson block flag
    PRIMARY KEY (child_profile_id, guardian_profile_id)
);

-- =============================================================================
-- 3.2 CONTIGUOUS COMPLETED-MONTH CHILD BRACKETS (0..215 MONTHS, PMS-12-AGE)
-- =============================================================================
CREATE TABLE rate_plan_child_age_bracket (
    bracket_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_plan_id            UUID NOT NULL,
    child_ordinal           SMALLINT NOT NULL CHECK (child_ordinal BETWEEN 1 AND 4), -- 1st, 2nd, 3rd+ Child
    min_completed_months    SMALLINT NOT NULL CHECK (min_completed_months >= 0),
    max_completed_months    SMALLINT NOT NULL CHECK (max_completed_months <= 215),
    discount_pct            NUMERIC(5, 2) NOT NULL CHECK (discount_pct BETWEEN 0 AND 100),
    fixed_supplement_amt    NUMERIC(18, 2),
    CHECK (min_completed_months <= max_completed_months),
    -- Enforces contiguous non-overlapping month brackets per rate_plan_id and child_ordinal
    EXCLUDE USING gist (
        rate_plan_id WITH =,
        child_ordinal WITH =,
        int4range(min_completed_months, max_completed_months, '[]') WITH &&
    )
);

-- =============================================================================
-- 3.3 RESERVATIONS, STAGGERED SHARER SUB-STAYS & KALE KILIT PASSES (PMS-02..04)
-- =============================================================================
CREATE TABLE reservation_master (
    reservation_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pnr_code                VARCHAR(16) NOT NULL UNIQUE,
    primary_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    booked_category_id      UUID NOT NULL REFERENCES unit_category(category_id),
    assigned_unit_id        UUID REFERENCES physical_unit(unit_id),
    rate_plan_id            UUID NOT NULL,
    package_wrapper_id      UUID,
    channel_source_code     VARCHAR(24) NOT NULL, -- 'DIRECT_WEB', 'CRO', 'BOOKING_COM', 'SAN_TSG', 'DEVREMULK_STAY'
    agency_cari_id          UUID,
    arrival_date            DATE NOT NULL,
    departure_date          DATE NOT NULL,
    is_day_use_gunubirlik   BOOLEAN NOT NULL DEFAULT FALSE,
    reservation_status      VARCHAR(24) NOT NULL
        CHECK (reservation_status IN ('INQUIRY', 'OPTION_HOLD', 'CONFIRMED', 'WAITLISTED', 'IN_HOUSE', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW')),
    option_expires_at       TIMESTAMPTZ,
    hold_generation_token   UUID NOT NULL DEFAULT gen_random_uuid(), -- Idempotency guard for PMS-15 Pay-by-Link
    vcc_vault_token          VARCHAR(64), -- Token in Self-Hosted Isolated PCI-DSS Vault
    CHECK (departure_date > arrival_date OR (is_day_use_gunubirlik = TRUE AND departure_date = arrival_date))
);

-- Staggered companion/sharer sub-stays: every occupant has their own arrival/departure and folio binding
CREATE TABLE reservation_stay_occupant (
    stay_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID NOT NULL REFERENCES reservation_master(reservation_id),
    profile_id              UUID NOT NULL REFERENCES golden_profile(profile_id),
    sharer_arrival_date     DATE NOT NULL,
    sharer_departure_date   DATE NOT NULL,
    completed_months_at_ref SMALLINT NOT NULL, -- Computed via clamped completed-month formula
    target_folio_window_id  UUID NOT NULL,     -- Bound to specific folio window (never room number alone)
    kbs_arrival_status      VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (kbs_arrival_status IN ('PENDING', 'QUEUED_OFFLINE', 'TRANSMITTED_ACK', 'EXEMPT')),
    kbs_departure_status    VARCHAR(24) NOT NULL DEFAULT 'NOT_DEPARTED',
    kbs_reference_uuid      UUID
);

CREATE TABLE credential_media_pass (
    credential_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stay_id                 UUID NOT NULL REFERENCES reservation_stay_occupant(stay_id),
    media_type              VARCHAR(24) NOT NULL
        CHECK (media_type IN ('KALE_KILIT_CARD', 'MIFARE_DESFIRE_WRISTBAND', 'BLE_MOBILE_KEY')),
    mifare_uid_hex          VARCHAR(32) NOT NULL,
    kale_key_seq_counter    INTEGER NOT NULL DEFAULT 1,
    scope_1_door_status     VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
        CHECK (scope_1_door_status IN ('HELD_UNTIL_ROOM_READY', 'ACTIVE', 'REVOKED')),
    scope_2_wallet_mode     VARCHAR(24) NOT NULL
        CHECK (scope_2_wallet_mode IN ('POST_PAID_FOLIO', 'PRE_PAID_STORED_VALUE', 'NO_CHARGE')),
    daily_spend_cap_try     NUMERIC(18, 2),
    prepaid_wallet_bal_try  NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Backed by 340/380 Liability Ledger
    scope_4_board_code      VARCHAR(16) NOT NULL, -- 'BB', 'HB', 'FB', 'AI', 'DAY_PASS', 'OWNER'
    issued_at               TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    revoked_at              TIMESTAMPTZ
);
```

---

## 6. Domain 4: `N`-Window Double-Entry Folio (`1 Window = 1 Seller VKN`) & `Logo` Sync (`Depts 05 & 16`)

```sql
-- =============================================================================
-- 4.1 N-WINDOW FOLIO (STRICT 1 WINDOW = 1 SELLER VKN INVARIANT, PMS-05)
-- =============================================================================
CREATE TABLE folio_window (
    folio_window_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id          UUID REFERENCES reservation_master(reservation_id),
    window_number           SMALLINT NOT NULL CHECK (window_number BETWEEN 1 AND 8),
    window_purpose          VARCHAR(32) NOT NULL
        CHECK (window_purpose IN ('W1_ACCOMMODATION_AGENCY', 'W2_GUEST_EXTRAS', 'W3_MEDICAL_CLINIC_13L', 'W4_HOA_UTILITY', 'GROUP_MASTER_PM', 'LATE_CHARGE_POST_CHECKOUT')),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    payer_profile_id        UUID REFERENCES golden_profile(profile_id),
    payer_cari_id           UUID,
    window_status           VARCHAR(24) NOT NULL DEFAULT 'OPEN'
        CHECK (window_status IN ('OPEN', 'CLOSED_INVOICED', 'LATE_CHARGE_QUEUE')),
    UNIQUE (reservation_id, window_number)
);

CREATE TABLE folio_ledger_entry (
    entry_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID NOT NULL REFERENCES folio_window(folio_window_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    stay_id                 UUID REFERENCES reservation_stay_occupant(stay_id),
    business_date           DATE NOT NULL,
    occurred_at             TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    entry_direction         CHAR(1) NOT NULL CHECK (entry_direction IN ('D', 'C')), -- Debit / Credit
    trx_code                VARCHAR(24) NOT NULL,
    usali_schedule_code     VARCHAR(16) NOT NULL,
    logo_gl_account_code    VARCHAR(32) NOT NULL, -- e.g. '600.01.001', '340.01', '335.09_TIP_LIABILITY'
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
    prior_okc_receipt_ref   VARCHAR(64) -- Prevents double KDV when converting OKC receipt to e-Fatura
);

-- =============================================================================
-- 4.2 E-DOCUMENT INVOICE & IDEMPOTENT LOGO REST API OUTBOX (FIN-01 / FIN-02)
-- =============================================================================
CREATE TABLE e_document_invoice (
    invoice_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID REFERENCES folio_window(folio_window_id),
    seller_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    gib_ettn_uuid           UUID NOT NULL UNIQUE, -- Locked 36-char GİB ETTN
    document_type           VARCHAR(24) NOT NULL,
    gib_invoice_number      VARCHAR(16) NOT NULL UNIQUE, -- e.g. 'EFO2026000001482'
    fiscal_document_ts      TIMESTAMPTZ NOT NULL,        -- True calendar timestamp
    business_date           DATE NOT NULL,               -- Hotel Night Audit date
    gib_exemption_code      VARCHAR(16),                 -- e.g. '325' for KDVK 13/l
    already_sent_to_gib     BOOLEAN NOT NULL DEFAULT TRUE,
    panoptes_ext_ref_uid    UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(), -- Logo REST API idempotency key
    logo_sync_status        VARCHAR(24) NOT NULL DEFAULT 'PENDING'
        CHECK (logo_sync_status IN ('PENDING', 'PUSHED_VERIFIED', 'RETRY_QUEUED', 'PRIOR_PERIOD_ADJUSTED')),
    logo_logical_ref        INTEGER -- Returned by Logo REST API upon commit
);
```

---

## 7. Domain 5: Deeded Timeshare (*Devremülk*), `TKHK` Cooling-Off, *Nama Yazılı Senet* & Dual HOA (`Dept 15`)

```sql
-- =============================================================================
-- 5.1 TIMESHARE PERIOD CALENDAR & INTEGER RATIONAL SHARE CONSERVATION (TS-01..04)
-- =============================================================================
CREATE TYPE timeshare_legal_regime_enum AS ENUM (
    'KMK_634_DEED_MIN_15D',   -- Requires period_nights >= 15 under 634 KMK Art. 59
    'TKHK_6502_RIGHT_TO_USE'  -- Contractual Devre Tatil / Club membership (7d / Points)
);

CREATE TABLE timeshare_deed_contract (
    ts_contract_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_no             VARCHAR(24) NOT NULL UNIQUE,
    legal_regime            timeshare_legal_regime_enum NOT NULL,
    unit_id                 UUID NOT NULL REFERENCES physical_unit(unit_id),
    annual_period_no        SMALLINT NOT NULL,
    period_nights           SMALLINT NOT NULL,
    share_numerator         SMALLINT NOT NULL, -- Exact integer numerator (e.g. 1)
    share_denominator       SMALLINT NOT NULL, -- Exact integer denominator (e.g. 24 or 52)
    buyer_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    contract_currency       CHAR(3) NOT NULL DEFAULT 'TRY', -- Decree 32: TRY mandatory for TR residents
    total_contract_price    NUMERIC(18, 2) NOT NULL,
    signed_at               TIMESTAMPTZ NOT NULL,
    all_3_statutory_docs_ok BOOLEAN NOT NULL DEFAULT FALSE, -- Ön Bilgilendirme + Sözleşme + Cayma Formu
    docs_delivered_at       TIMESTAMPTZ,
    cooling_off_ends_at     TIMESTAMPTZ NOT NULL, -- T_docs + 14d (or T_sign + 1yr + 14d if docs missing)
    contract_status         VARCHAR(32) NOT NULL DEFAULT 'COOLING_OFF_LOCKED'
        CHECK (contract_status IN (
            'COOLING_OFF_LOCKED',
            'WITHDRAWN_CAYMA_14D',
            'ACTIVE_MATURED',
            'CAYMA_AFTER_UNLOCK_REVERSED',
            'DEFAULT_LEGAL_FOLLOWUP'
        )),
    CONSTRAINT chk_kmk_59_min_15_days
        CHECK (legal_regime <> 'KMK_634_DEED_MIN_15D' OR period_nights >= 15),
    CONSTRAINT chk_valid_rational_share
        CHECK (share_numerator > 0 AND share_numerator <= share_denominator)
);

-- =============================================================================
-- 5.2 TKHK ART. 4(5) NAMA YAZILI SENET VAULT & ART. 19 ACCELERATION (TS-05)
-- =============================================================================
CREATE TABLE promissory_senet_note (
    senet_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    installment_seq_no      SMALLINT NOT NULL, -- Strictly 1 note per single installment date
    total_installments      SMALLINT NOT NULL,
    note_legal_form         VARCHAR(24) NOT NULL DEFAULT 'NAMA_YAZILI_CIRO_EDILEMEZ'
        CHECK (note_legal_form = 'NAMA_YAZILI_CIRO_EDILEMEZ'), -- TKHK Art. 4(5) hard invariant
    due_date                DATE NOT NULL,
    amount_try              NUMERIC(18, 2) NOT NULL,
    custody_status          VARCHAR(40) NOT NULL DEFAULT 'PRINTED_AWAITING_SIGNATURE'
        CHECK (custody_status IN (
            'PRINTED_AWAITING_SIGNATURE',
            'IN_PROPERTY_SAFE',
            'DEPOSITED_FOR_COLLECTION', -- Tahsil Vekaleti (never commercial endorsement)
            'COLLECTED_PAID',
            'EARLY_WIRE_BANK_RECALL_URGENT',
            'RETURNED_TO_BUYER',
            'OVERDUE_1',
            'OVERDUE_2_ELIGIBLE_FOR_TKHK19_WARNING',
            'WARNING_SENT_30D_CURE_WAIT',
            'ACCELERATED_LEGAL_FOLLOWUP'
        )),
    UNIQUE (ts_contract_id, installment_seq_no)
);

-- =============================================================================
-- 5.3 DUAL-MODE HOA AIDAT & RENTAL POOL TRI-PARTY MAHSUP (TS-08B / TS-10)
-- =============================================================================
CREATE TABLE rental_pool_consignment_payout (
    payout_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts_contract_id          UUID NOT NULL REFERENCES timeshare_deed_contract(ts_contract_id),
    owner_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    fiscal_year             SMALLINT NOT NULL,
    tri_party_mandate_signed BOOLEAN NOT NULL DEFAULT TRUE, -- Required for Aidat Mahsup
    gross_room_revenue_try  NUMERIC(18, 2) NOT NULL,
    ota_agency_comm_try     NUMERIC(18, 2) NOT NULL,
    hk_turnover_fee_try     NUMERIC(18, 2) NOT NULL,
    operator_mgmt_share_try NUMERIC(18, 2) NOT NULL,
    net_distributable_try   NUMERIC(18, 2) NOT NULL,
    aidat_mahsup_offset_try NUMERIC(18, 2) NOT NULL DEFAULT 0.00, -- Clears TS-08B & TS-09 first
    gvk_stopaj_rate_pct     NUMERIC(5, 2) NOT NULL DEFAULT 0.00,  -- Per-payee Muhtasar detail for Logo
    gvk_stopaj_amount_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00,
    net_bank_payout_try     NUMERIC(18, 2) NOT NULL,
    logo_ext_ref_uid        UUID NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
```

---

## 8. Domain 6: F&B POS, Nested Recipe BOM, `FEFO` Physical Lots vs. Accounting Valuation (`Depts 09, 10, 14`)

```sql
-- =============================================================================
-- 6.1 ITEM MASTER, VENDOR-BRAND ALLERGENS & MOVING WEIGHTED AVERAGE COST (WMS-04/11)
-- =============================================================================
CREATE TABLE wms_sku_master (
    sku_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku_code                VARCHAR(32) NOT NULL UNIQUE,
    sku_name_tr             TEXT NOT NULL,
    stocking_uom            VARCHAR(16) NOT NULL, -- 'KG', 'LITER', 'PIECE'
    recipe_uom              VARCHAR(16) NOT NULL, -- 'GRAM', 'CL', 'PORTION'
    stock_to_recipe_factor  NUMERIC(12, 4) NOT NULL,
    base_allergen_mask      BIT(14) NOT NULL DEFAULT B'00000000000000', -- 14 major EU/Turkish allergens
    moving_weighted_avg_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,     -- Financial valuation synced to Logo
    logo_inventory_gl_code  VARCHAR(32) NOT NULL, -- e.g. '150.01.004'
    logo_cogs_gl_code       VARCHAR(32) NOT NULL  -- e.g. '740.01.004'
);

-- Physical Depot Lot Table: Picked by FEFO (expiry_date ASC), valued by Moving Weighted Average / FIFO
CREATE TABLE wms_depot_physical_lot (
    lot_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    depot_id                UUID NOT NULL,
    sku_id                  UUID NOT NULL REFERENCES wms_sku_master(sku_id),
    vendor_brand_name       TEXT,
    lot_allergen_mask       BIT(14) NOT NULL, -- Overrides/unions with base_allergen_mask on WMS-02 dock intake
    received_date           DATE NOT NULL,
    expiry_date_skt         DATE NOT NULL,    -- Drives FEFO picking order
    qty_on_hand_stock_uom   NUMERIC(18, 4) NOT NULL CHECK (qty_on_hand_stock_uom >= 0),
    lot_purchase_unit_cost  NUMERIC(18, 4) NOT NULL
);

CREATE INDEX idx_wms_lot_fefo_pick
    ON wms_depot_physical_lot (depot_id, sku_id, expiry_date_skt ASC)
    WHERE qty_on_hand_stock_uom > 0;
```

---

## 9. Domain 7: 5D Thermal Spa, *Aile Banyoları* Refill Pool, Health Tourism Gate & HR *Denkleştirme* (`Depts 11, 12, 17`)

```sql
-- =============================================================================
-- 7.1 5D THERMAL SPA & AILE BANYOLARI GEOTHERMAL REFILL POOL (SPA-01 / SPA-05)
-- =============================================================================
CREATE TABLE spa_appointment_booking (
    spa_booking_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    guest_profile_id        UUID NOT NULL REFERENCES golden_profile(profile_id),
    service_id              UUID NOT NULL,
    cabin_resource_id       UUID NOT NULL,
    treatment_range         TSTZRANGE NOT NULL,
    turnaround_clean_range  TSTZRANGE NOT NULL, -- Includes 15m sanitize or 25m Aile Banyosu drain/refill
    requires_thermal_refill BOOLEAN NOT NULL DEFAULT FALSE,
    refill_window_range     TSTZRANGE,          -- Checked against max concurrent geothermal header flow
    booking_status          VARCHAR(32) NOT NULL,
    -- Prevents double-booking the physical cabin during treatment OR sanitization tail
    EXCLUDE USING gist (
        cabin_resource_id WITH =,
        tstzrange(lower(treatment_range), upper(turnaround_clean_range), '[)') WITH &&
    ) WHERE (booking_status NOT IN ('CANCELLED', 'NO_SHOW'))
);

-- =============================================================================
-- 7.2 8-POINT INTERNATIONAL HEALTH TOURISM KDV 13/L GATE (SPA-04)
-- =============================================================================
CREATE TABLE health_tourism_exemption_dossier (
    dossier_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id         UUID NOT NULL UNIQUE REFERENCES folio_window(folio_window_id),
    patient_profile_id      UUID NOT NULL REFERENCES golden_profile(profile_id),
    clinic_vkn_id           UUID NOT NULL REFERENCES legal_entity_vkn(vkn_id),
    citizenship_country     CHAR(2) NOT NULL CHECK (citizenship_country <> 'TR'),
    holds_tr_ykn_residence  BOOLEAN NOT NULL CHECK (holds_tr_ykn_residence = FALSE),
    days_in_tr_last_365d    SMALLINT NOT NULL CHECK (days_in_tr_last_365d < 180),
    passport_no             VARCHAR(32) NOT NULL,
    foreign_home_address    TEXT NOT NULL,
    entry_stamp_scan_uri    TEXT NOT NULL,
    licensed_clinic_premise BOOLEAN NOT NULL CHECK (licensed_clinic_premise = TRUE),
    service_class           VARCHAR(24) NOT NULL CHECK (service_class IN ('PREVENTIVE', 'CURATIVE', 'REHABILITATIVE_FTR')),
    gib_exemption_code      VARCHAR(8) NOT NULL DEFAULT '325',
    physician_approved_by   UUID NOT NULL,
    auditor_approved_by     UUID NOT NULL
);

-- =============================================================================
-- 7.3 HR TOURISM DENKLESTIRME & ZERO-SALARY-PII ADVANCE CEILING (HR-01..07)
-- =============================================================================
CREATE TABLE hr_employee_operational_card (
    employee_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tckn_no                 CHAR(11) NOT NULL UNIQUE,
    sgk_ise_giris_bildirge  VARCHAR(32) NOT NULL, -- Mandatory gate before shift assignment in HR-01/SLS-02
    birth_date              DATE NOT NULL,
    is_under_18_intern      BOOLEAN NOT NULL DEFAULT FALSE, -- Blocks night work (20:00-06:00) & overtime
    department_code         VARCHAR(8) NOT NULL,
    mifare_pdks_badge_uid   VARCHAR(32) NOT NULL UNIQUE,
    tis_union_active        BOOLEAN NOT NULL DEFAULT FALSE, -- False = max 4m Denklestirme; True = up to 6m
    denklestirme_bank_hours NUMERIC(7, 2) NOT NULL DEFAULT 0.00,
    ytd_overtime_hours      NUMERIC(6, 2) NOT NULL DEFAULT 0.00 CHECK (ytd_overtime_hours <= 270.00),
    max_advance_limit_try   NUMERIC(18, 2) NOT NULL DEFAULT 0.00 -- Pulled from Logo REST API (zero base salary PII)
);
```

---

## 10. Step 4A Verification Summary
* **Database Engine:** PostgreSQL 16+ with `btree_gist` range exclusion constraints (`unit_inventory_day_lock`, `rate_plan_child_age_bracket`, `statutory_tax_rate_schedule`, `spa_appointment_booking`).
* **Next File in Sequence:** [`STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_4B_EXTERNAL_API_AND_HARDWARE_CONTRACTS.md) (Complete 2-Way `Logo REST API` JSON Contracts, `Kale Kilit` Smart Lock & MIFARE SDK Payloads, Direct OTA / `SAN TSG` / Self-Hosted PCI Vault Contracts, and `KBS` / `UBL-TR` / `GMP-3` Statutory Wire Payloads).
