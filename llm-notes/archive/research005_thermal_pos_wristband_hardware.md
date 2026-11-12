# Strategic Technical Specification: Medical SPA & FTR Engine, Private Family Baths & Turnstile Controller, Cashless RFID Wristband Ecosystem & Multi-Outlet POS/BOM Depletion

**Document Reference:** `SPEC-PANOPTESH-OPS-005`  
**Classification:** Core System Architecture & Operational Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research005_thermal_pos_wristband_hardware.md)

---

## 1. Executive Architectural Overview

A flagship thermal resort and fractional timeshare town (*Termal Kasaba*) like Narven operates far beyond standard hotel room keys and restaurant cash registers. Thousands of resident owners, transient hotel guests, and day-pass visitors (*Günübirlik Giriş*) traverse gender-segregated and mixed thermal complexes, private family thermal suites (*Aile Banyoları*), clinical physical therapy (*Fizik Tedavi ve Rehabilitasyon - FTR*) units, and high-volume F&B outlets without carrying physical cash, wallets, or smartphones into wet zones.

This specification defines four mission-critical operational subsystems designed in strict compliance with the **13 Ironclad Architectural Rules**:
1. **Medical SPA, Balneotherapy & Physical Therapy (FTR) Scheduling Engine:** Clinical consultation intake, wristband-bound medical contraindication enforcement at thermal turnstiles, multi-resource constraint scheduling (Cabin + Specialist Therapist + Medical Equipment + L4 Sanitization Buffer), AST-driven therapist commission calculation, and multi-session package depletion ledgers.
2. **Private Family Thermal Baths (*Aile Banyoları*) & Gender-Segregated Zone Turnstile Controller:** Reservation and walk-in allocation engine synchronized with hydrological tub cycling (`USED` -> `DRAINING` -> `SANITIZING` -> `REFILLING` -> `TEMP_CHECK` -> `READY`), plus a dynamic turnstile state machine enforcing gender-segregated access and L4-parameterized child age/gender boundary cutoffs.
3. **Cashless RFID/NFC Smart Wristband (*Akıllı Bileklik*) & Agnostic Hardware Adapter Layer:** Mutual cryptographic authentication (MIFARE DESFire EV3 / NTAG424 DNA), instant hot-swapping of lost bands, Dual-Mode Spending (Mode A: Post-to-Folio vs. Mode B: Prepaid Digital Wallet with checkout refund), real-time parental spending caps, and an Offline-First Local Edge Broker ensuring zero lockouts across door locks (Häfele, Assa Abloy, Dormakaba, Tesa) and turnstiles during network blips.
4. **Multi-Outlet Touch POS, Kitchen Display System (KDS) & Real-Time Recipe (BOM) Depletion Engine:** High-velocity POS integrated with Rule 13's Universal Board Matrix and Rule 12's Multi-Depot FEFO/SKT Warehouse Engine, executing real-time Bill of Materials (BOM) ingredient explosions upon KDS order firing and capturing theoretical vs. actual food cost (COGS) variances.

```mermaid
graph TD
    subgraph Layer 1: L4 Governance & Identity Core
        L4[L4 Constant Panel & AST Engine<br/>Zero Hardcoded Rates/Timers/Cutoffs]
        MasterID[Master Identity & RBAC Gatekeeper<br/>L1 Operational to L4 Super Admin]
        BoardMatrix[Rule 13: Universal Board Matrix<br/>Meal & Thermal Entitlements]
    end

    subgraph Layer 2: Cashless RFID/NFC & Edge Hardware Harness
        Wristband[DESFire EV3 / NTAG424 DNA Wristband<br/>AES-128 Mutual Auth]
        EdgeBroker[Offline-First Local Edge Broker<br/>Cached Whitelists & Event Queue]
        Locks[Agnostic Door Lock Adapters<br/>Häfele / Assa Abloy / Dormakaba / Tesa]
        Turnstiles[Thermal & Buffet Turnstiles<br/>Gender, Child Age & Medical Gate]
    end

    subgraph Layer 3: Thermal, FTR & Family Bath Operations
        FTR[Medical SPA & FTR Engine<br/>Cabin + Therapist + Equipment Solver]
        AileBanyo[Aile Banyoları Controller<br/>Hydrological Valve & Temp State Machine]
    end

    subgraph Layer 4: Multi-Outlet POS, KDS & FEFO BOM Engine
        POS[Touch POS & Dual-Mode Wallet<br/>Post-to-Folio vs Prepaid Top-Up]
        KDS[Kitchen Display System<br/>Prep Routing & Fire Events]
        BOM[Real-Time BOM Explosion Engine<br/>Rule 12 Satellite Sub-Depot FEFO Depletion]
    end

    L4 --> EdgeBroker
    L4 --> FTR
    L4 --> AileBanyo
    L4 --> POS
    MasterID --> Wristband
    BoardMatrix --> Turnstiles
    BoardMatrix --> POS
    Wristband --> EdgeBroker
    EdgeBroker --> Locks
    EdgeBroker --> Turnstiles
    Turnstiles --> FTR
    Turnstiles --> AileBanyo
    Wristband --> POS
    POS --> KDS
    KDS --> BOM
```

---

## 2. L4 Constant Panel Namespace Registry (`thermal`, `spa_ftr`, `wristband`, `pos_bom`)

In adherence to **Rule 1 (Zero Hardcoded Constants)**, all operational timers, medical thresholds, child age boundaries, sanitization turnarounds, wallet caps, and discount matrices are stored in `sys_calculation_parameters` with `TSTZRANGE` non-overlapping temporal exclusivity.

| Namespace | Parameter Key | Data Type | Production Baseline / AST Formula Expression | Operational & Regulatory Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `spa_ftr` | `thermal_high_temp_warn_threshold_c` | `DECIMAL` | `38.5000` | Pool/sauna temperature (°C) triggering medical contraindication gate checks |
| `spa_ftr` | `cabin_sanitization_buffer_mins` | `JSON_MATRIX` | `{"FTR_CLINICAL": 15, "MUD_BATH": 25, "MASSAGE_STD": 10, "HYDRO_TUB": 20}` | Mandatory post-session cabin turnaround buffer before next booking |
| `spa_ftr` | `therapist_commission_formula` | `FORMULA` | `ROUND(net_service_price * (base_comm_pct / 100) * skill_tier_mult * IF(rating_score >= 4.8, 1.15, 1.00), 4)` | AST formula computing specialist/therapist incentive payout per completed session |
| `thermal` | `segregated_zone_child_max_age_months` | `INTEGER` | `72` | Maximum age in months (e.g., 72 mos = 6.0 yrs) for opposite-gender child entry into segregated zones |
| `thermal` | `aile_banyo_slot_duration_mins` | `INTEGER` | `90` | Standard reservation block duration for private family thermal suites |
| `thermal` | `aile_banyo_hydro_cycle_mins` | `JSON_MATRIX` | `{"DRAIN": 8, "SANITIZE": 12, "REFILL": 10, "MAX_OVERSTAY_GRACE": 10}` | Expected duration benchmarks for hydrological tub turnover stages |
| `thermal` | `aile_banyo_target_temp_range_c` | `JSON_MATRIX` | `{"MIN_TEMP": 39.0, "MAX_TEMP": 42.5, "LEGIONELLA_FLUSH_MIN": 60.0}` | Thermal spring intake temperature bounds required before suite marks `READY` |
| `wristband` | `default_folio_credit_limit_try` | `DECIMAL` | `25000.0000` | Default Mode A post-to-folio credit ceiling for verified hotel/timeshare stays |
| `wristband` | `edge_whitelist_sync_interval_secs` | `INTEGER` | `15` | Heartbeat interval for delta-syncing active wristband entitlements to edge controllers |
| `wristband` | `turnstile_anti_passback_cooldown_secs`| `INTEGER` | `180` | Cooldown window preventing consecutive taps of the same wristband at entry gates |
| `pos_bom` | `stakeholder_discount_matrix` | `JSON_MATRIX` | `{"DEEDED_OWNER": 15.0, "RCI_GUEST": 5.0, "STAFF_L1_L2": 35.0, "EXEC_L3_L4": 50.0}` | Dynamic POS discount percentages resolved via guest/staff identity tier |
| `pos_bom` | `cogs_variance_alert_threshold_pct` | `PERCENTAGE` | `3.5000` | Triggers L2 F&B Director & Chef DÖF alert when actual vs. theoretical BOM depletion exceeds threshold |

---

## 3. Medical SPA, Balneotherapy & Physical Therapy (FTR) Scheduling Engine

### 3.1 Clinical & Wellness Intake & Contraindication Gatekeeper
Under Turkish Ministry of Health (*Sağlık Bakanlığı Kaplıcalar Yönetmeliği*) regulations, curative balneotherapy and FTR units require structured clinical screening prior to thermal immersion or electro/hydro-therapy.
* **Clinical Consultation Intake:** Licensed physicians or senior physiotherapists (L2 clinical role) record guest vitals (systolic/diastolic BP, resting heart rate, SpO2) and structured medical flags (`HYPERTENSION_UNCONTROLLED`, `CARDIAC_ARRHYTHMIA`, `PREGNANCY`, `OPEN_EPIDERMAL_WOUND`, `EPILEPSY`, `ACUTE_INFECTION`).
* **Wristband-Linked Contraindication Enforcement:**
  * Each contraindication maps to a gate policy (`HARD_BLOCK`, `REQUIRE_DOCTOR_OVERRIDE`, or `WARN_AT_TURNSTILE`).
  * When a guest with `OPEN_EPIDERMAL_WOUND` or `HYPERTENSION_UNCONTROLLED` taps their wristband at a high-temperature thermal pool ($> 38.5^\circ\text{C}$, governed by `spa_ftr.thermal_high_temp_warn_threshold_c`), fin sauna, or shock pool turnstile, the local edge controller evaluates the guest's signed entitlement bitmap.
  * If `HARD_BLOCK` is active, the turnstile remains locked, illuminates an amber clinical assistance beacon, and notifies the poolside lifeguard/attendant terminal without exposing sensitive ICD-10 diagnosis text on public screens (preserving KVKK / ISO 27001 privacy).

### 3.2 Multi-Resource Constraint Scheduling Solver
A valid FTR or SPA appointment requires the simultaneous availability of **four distinct dimensions**:
$$\text{Valid Slot} = \text{Treatment Cabin } (C_i) \cap \text{Specialist Therapist } (T_j) \cap \text{Mobile Medical Equipment } (E_k) \cap \text{Sanitization Buffer } (\Delta t_{\text{clean}})$$

1. **Skill Matrix & Gender Preference Enforcement:** The solver verifies that Therapist $T_j$ holds an active, non-expired certification for the requested modality (e.g., *Chiropractic Mobilization*, *Peloid Mud Wrapping*, *Lymphatic Drainage*) and satisfies the guest's explicit therapist gender preference (`MALE_ONLY`, `FEMALE_ONLY`, `NO_PREFERENCE`).
2. **Shift & Ergonomic Fatigue Bounds:** Enforces therapist shift boundaries, mandatory break windows, and maximum consecutive high-exertion sessions defined in the L4 Constant Panel.
3. **Parameterized Sanitization Buffer:** Every booking automatically appends a locked `CLEANING_TURNAROUND` block to Cabin $C_i$ and Equipment $E_k$ using `spa_ftr.cabin_sanitization_buffer_mins`. The cabin cannot be booked for the next guest until the attendant taps their staff RFID band inside the cabin to confirm UV/chemical sanitization completion.
4. **PostgreSQL Exclusion Constraints:** At the database layer, `btree_gist` exclusion constraints (`EXCLUDE USING gist`) on ` TSTZRANGE` prevent double-booking of cabins, therapists, or serialized medical devices even under concurrent high-concurrency reception/PWA booking loads.

### 3.3 AST Therapist Commission & Multi-Session Package Depletion
* **Package & Cure Depletion Ledger (*Kür Paketi Defteri*):** Guests purchasing 7-day or 14-day FTR cures (e.g., *10x Peloid Mud Bath + 10x Electrotherapy + 5x Medical Massage*) receive an itemized entitlement ledger. Each completed session atomically decrements the remaining session balance upon dual RFID tap (Therapist Band + Guest Band at cabin reader) and posts the unbundled session revenue recognition payload to the accounting Gate Forwarder (Rule 6).
* **Dynamic Therapist Commissions:** Upon session sign-off, the L4 AST Engine evaluates `spa_ftr.therapist_commission_formula`, snapping an immutable commission accrual record tied to the exact `parameter_id` active at completion time.

### 3.4 PostgreSQL DDL: Medical SPA & FTR Scheduling

```sql
CREATE TABLE spa_clinical_intakes (
    intake_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL, -- Rule 7 Synthetic Master ID
    reservation_id UUID,
    clinician_staff_id UUID NOT NULL,
    systolic_bp SMALLINT,
    diastolic_bp SMALLINT,
    resting_hr SMALLINT,
    contraindication_flags JSONB NOT NULL DEFAULT '[]'::JSONB, -- e.g. ["HYPERTENSION_UNCONTROLLED", "OPEN_WOUND"]
    thermal_gate_policy VARCHAR(32) NOT NULL DEFAULT 'UNRESTRICTED', -- 'UNRESTRICTED', 'WARN_AT_TURNSTILE', 'HARD_BLOCK_HIGH_TEMP'
    max_allowed_pool_temp_c NUMERIC(5, 2),
    clinical_notes_encrypted BYTEA, -- KVKK / ISO 27001 encrypted medical notes
    valid_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_active_clinical_intake_guest
ON spa_clinical_intakes (master_account_id, reservation_id)
WHERE deleted_at IS NULL;

CREATE TABLE spa_package_ledgers (
    package_ledger_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL,
    reservation_id UUID,
    service_catalog_code VARCHAR(64) NOT NULL,
    total_sessions_purchased SMALLINT NOT NULL CHECK (total_sessions_purchased > 0),
    sessions_consumed SMALLINT NOT NULL DEFAULT 0 CHECK (sessions_consumed >= 0),
    unbundled_unit_price_try NUMERIC(18, 4) NOT NULL,
    snapshotted_kdv_rate NUMERIC(6, 4) NOT NULL, -- Rule 1 Temporal Snapshot
    applied_parameter_id UUID NOT NULL REFERENCES sys_calculation_parameters(parameter_id),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID,
    CONSTRAINT chk_session_balance CHECK (sessions_consumed <= total_sessions_purchased)
);

CREATE TABLE spa_ftr_appointments (
    appointment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL,
    package_ledger_id UUID REFERENCES spa_package_ledgers(package_ledger_id),
    service_catalog_code VARCHAR(64) NOT NULL,
    cabin_id UUID NOT NULL,
    therapist_staff_id UUID NOT NULL,
    equipment_id UUID, -- Nullable if modality requires no mobile medical device
    treatment_Slot TSTZRANGE NOT NULL, -- [start_time, end_time)
    occupied_plus_buffer_slot TSTZRANGE NOT NULL, -- [start_time, end_time + L4 sanitization buffer)
    appointment_status VARCHAR(32) NOT NULL DEFAULT 'RESERVED', -- 'RESERVED', 'IN_SESSION', 'COMPLETED', 'SANITIZING', 'NO_SHOW'
    guest_rfid_checkin_at TIMESTAMPTZ,
    therapist_rfid_signoff_at TIMESTAMPTZ,
    -- Rule 1: Immutable Financial & Commission Snapshot
    snapshotted_service_price_try NUMERIC(18, 4) NOT NULL,
    snapshotted_therapist_commission_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    commission_parameter_id UUID REFERENCES sys_calculation_parameters(parameter_id),
    parameter_vector_sha256 CHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

-- Multi-Resource Non-Overlapping Exclusion Constraints (Rule 3 Partial Index with WHERE deleted_at IS NULL)
ALTER TABLE spa_ftr_appointments
ADD CONSTRAINT excl_spa_cabin_no_double_book
EXCLUDE USING gist (
    cabin_id WITH =,
    occupied_plus_buffer_slot WITH &&
) WHERE (deleted_at IS NULL AND appointment_status <> 'NO_SHOW');

ALTER TABLE spa_ftr_appointments
ADD CONSTRAINT excl_spa_therapist_no_double_book
EXCLUDE USING gist (
    therapist_staff_id WITH =,
    treatment_slot WITH &&
) WHERE (deleted_at IS NULL AND appointment_status <> 'NO_SHOW');

ALTER TABLE spa_ftr_appointments
ADD CONSTRAINT excl_spa_equipment_no_double_book
EXCLUDE USING gist (
    equipment_id WITH =,
    occupied_plus_buffer_slot WITH &&
) WHERE (deleted_at IS NULL AND equipment_id IS NOT NULL AND appointment_status <> 'NO_SHOW');
```

---

## 4. Private Family Thermal Baths (*Aile Banyoları*) & Gender-Segregated Turnstile Controller

### 4.1 *Aile Banyoları* Hydrological Cycling & Reservation State Machine
Narven's signature Private Family Thermal Suites (*Aile Banyoları*) feature private natural thermal spring tubs that must be completely drained, descaled, sanitized, and refilled with fresh $40^\circ\text{C}$–$42^\circ\text{C}$ mineral water between every family session.

```mermaid
stateDiagram-v2
    [*] --> READY: Thermal Temp Verified (39.0°C - 42.5°C)
    READY --> RESERVED_WAITING: Slot Booked (Pre-Arrival PWA / Walk-In)
    RESERVED_WAITING --> IN_USE: Family RFID Band Tap at Suite Door
    IN_USE --> OVERSTAY_WARNING: T - 10 mins Audio/LED Alert + Grace Window
    IN_USE --> USED_DIRTY: Checkout Tap or Slot Expiration
    OVERSTAY_WARNING --> USED_DIRTY: Attendant Intervention / Auto-Release
    USED_DIRTY --> DRAINING: PLC Motorized Drain Valve Open / Attendant Start
    DRAINING --> SANITIZING: Tub Empty Sensor -> Descaling & Disinfection
    SANITIZING --> REFILLING: Attendant RFID Tap + Drain Valve Closed + Spring Valve Open
    REFILLING --> TEMP_CHECK: High-Water Float Sensor Triggered
    TEMP_CHECK --> READY: Inline Thermistor Confirms L4 Temp Bounds
    TEMP_CHECK --> DÖF_ESCALATION: Temp Out of Bounds (<39°C or >42.5°C) -> Auto Maintenance Ticket
```

* **Hydrological Telemetry & Safety Interlocks:**
  * Each suite integrates via the Agnostic Hardware Adapter Layer with motorized drain/fill valves (or attendant tablet workflow with RFID checkpoints where valves are manual).
  * During `TEMP_CHECK`, an inline PT100 thermistor validates that incoming spring water satisfies `thermal.aile_banyo_target_temp_range_c`. If boiler or well-pump pressure drops (Rule 4 & Rule 9), the system blocks the suite from transitioning to `READY`, automatically opens a High-Priority Technical Maintenance Kanban card, and seamlessly re-allocates the incoming family to a standby suite.
  * **Anti-Drowning / Wellness Distress Monitoring:** Each suite includes a wall-mounted emergency pull-cord and an L4-configurable session timer that triggers an acoustic chime 10 minutes before slot end.

### 4.2 Gender-Segregated & Mixed Zone Turnstile Controller
Thermal resorts in Turkey operate dedicated **Women-Only (*Kadınlar Bölümü*)**, **Men-Only (*Erkekler Bölümü*)**, and **Mixed Family (*Karma Aile Havuzları*)** zones, plus dynamic schedule zones (e.g., a special therapy pool operating Women-Only 09:00–14:00 and Men-Only 14:30–20:00).

1. **Dynamic Schedule Matrix:** Every turnstile queries its active zone schedule (`WOMEN_ONLY`, `MEN_ONLY`, `MIXED_FAMILY`, `CLOSED_FOR_SANITIZATION`). Before a zone flips from Women-Only to Men-Only, a mandatory `SWEEP_AND_LOCK` barrier state requires L1/L2 spa security attendants to physically sweep locker rooms and tap confirmation checkpoints.
2. **Child Age & Gender Boundary Enforcement:**
   * Cultural and facility policy strictly limits the age of male children entering the Women-Only thermal complex (and female children entering the Men-Only complex).
   * Rather than hardcoding "6 years old", the turnstile edge engine evaluates `thermal.segregated_zone_child_max_age_months` (default `72` months) from the L4 Constant Panel against the child's verified birth date (`date_of_birth` from Master Identity / KBS check-in) encoded on the wristband session profile:
     $$\text{Access Granted} \iff (\text{Guest.Gender} == \text{Zone.ActiveGender}) \lor \left(\text{MONTHS\_BETWEEN}(\text{CurrentDate}, \text{Guest.BirthDate}) < \text{L4.segregated\_zone\_child\_max\_age\_months}\right)$$
   * If a 7-year-old boy taps at the Women-Only turnstile, the gate denies entry and displays a courteous multilingual message directing the family to the Mixed Family Thermal Zone or Private *Aile Banyoları*.

### 4.3 PostgreSQL DDL: Family Thermal Suites & Turnstile Access Logs

```sql
CREATE TABLE thermal_family_suites (
    suite_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    suite_code VARCHAR(32) NOT NULL, -- e.g., 'AB-101', 'AB-VIP-04'
    max_occupancy SMALLINT NOT NULL DEFAULT 6,
    hydro_state VARCHAR(32) NOT NULL DEFAULT 'READY', -- 'READY', 'RESERVED_WAITING', 'IN_USE', 'USED_DIRTY', 'DRAINING', 'SANITIZING', 'REFILLING', 'TEMP_CHECK', 'DOF_MAINTENANCE'
    last_sanitized_by UUID,
    last_sanitized_at TIMESTAMPTZ,
    last_verified_water_temp_c NUMERIC(5, 2),
    plc_controller_endpoint VARCHAR(128),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_thermal_suite_code
ON thermal_family_suites (suite_code)
WHERE deleted_at IS NULL;

CREATE TABLE thermal_zone_schedules (
    schedule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_code VARCHAR(64) NOT NULL, -- e.g., 'THERMAL_WOMEN_MAIN', 'THERMAL_MEN_MAIN', 'SALT_ROOM_DYNAMIC'
    active_window TSTZRANGE NOT NULL,
    gender_policy VARCHAR(32) NOT NULL, -- 'WOMEN_ONLY', 'MEN_ONLY', 'MIXED_FAMILY', 'SWEEP_AND_LOCK'
    applied_child_max_age_months SMALLINT NOT NULL, -- Snapshotted from L4 Constant Panel
    sweep_verified_by UUID,
    sweep_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

ALTER TABLE thermal_zone_schedules
ADD CONSTRAINT excl_zone_schedule_no_overlap
EXCLUDE USING gist (
    zone_code WITH =,
    active_window WITH &&
) WHERE (deleted_at IS NULL);
```

---

## 5. Cashless RFID/NFC Smart Wristband (*Akıllı Bileklik*) & Agnostic Hardware Adapter Layer

### 5.1 Cryptographic Mutual Authentication & Instant Hot-Swapping
Cheap MIFARE Classic 1K wristbands rely on static UIDs that can be cloned in seconds using a \$30 handheld cloner. Panoptesh mandates **MIFARE DESFire EV3** or **NXP NTAG424 DNA** silicone wristbands operating over ISO/IEC 14443A:
* **AES-128 3-Pass Mutual Authentication:** Every reader/turnstile contains a Secure Access Module (SAM AV3) or edge HSM key vault. Tapping a wristband executes a diversified AES-128 challenge-response handshake using the band's hardware UID and an encrypted application file storing `wristband_token_id` and `key_version`. Static UID-only reads are rejected across all readers.
* **Lost/Damaged Wristband Hot-Swap Flow:**
  1. When a guest reports a lost wristband at Reception, Spa Desk, or via the Guest PWA, an L1/L2 operator triggers `HOT_SWAP_WRISTBAND`.
  2. In a single atomic database transaction, the old wristband record is soft-deleted (`deleted_at = NOW()`, `deletion_reason = 'LOST_HOT_SWAP'`) and added to the high-priority **Edge Blacklist Revocation Broadcast** pushed to all door lock gateways and turnstiles within `< 500ms`.
  3. A new physical wristband is cryptographically bound to the existing `wallet_account_id` and `reservation_id`. All room door permissions, remaining FTR package sessions, board entitlements, and prepaid wallet balances transfer instantaneously with zero financial ledger fragmentation.

### 5.2 Dual-Mode Spending & Parental Control Architecture

```mermaid
sequenceDiagram
    participant Guest as Guest / Child Wristband
    participant Reader as POS / Turnstile Edge Reader
    participant Edge as Local Edge Broker
    participant Engine as Core Wallet & L4 Engine
    participant Folio as Folio / Prepaid Ledger

    Guest->>Reader: Tap DESFire EV3 Wristband
    Reader->>Edge: 3-Pass AES-128 Challenge-Response Verified
    Edge->>Engine: Authorize Spend (TokenID, Outlet: VitaminBar, Amount: 420 TRY)
    Engine->>Engine: Check Revocation Status & Parental Daily/Tx Caps
    alt Parental Cap Exceeded or Category Blocked
        Engine-->>Reader: DECLINED (PARENTAL_LIMIT_EXCEEDED)
    else Authorized
        Engine->>Engine: Resolve Discount via L4 (Owner 15% / Board Inclusion)
        alt Mode A: Post-to-Folio (Hotel / Verified Owner)
            Engine->>Folio: Verify Credit Limit -> Post Immutable Charge Snapshot
            Folio-->>Engine: Ack (TxHash, FolioBalance)
        else Mode B: Prepaid Digital Wallet (Day Visitor / Günübirlik)
            Engine->>Folio: Atomic Debit from Prepaid Balance (SELECT ... FOR UPDATE)
            Folio-->>Engine: Ack (NewWalletBalance)
        end
        Engine-->>Reader: APPROVED (Display Guest Name & Remaining Balance)
    end
```

* **Mode A (Post-to-Folio):** Active for checked-in hotel guests and verified timeshare owners with a credit card pre-authorization or good-standing *Aidat* status. Purchases accrue to the room/unit folio up to `wristband.default_folio_credit_limit_try`.
* **Mode B (Prepaid Digital Wallet / *Ön Ödemeli Cüzdan*):** Active for day visitors (*Günübirlik Giriş*), external spa guests, or cash-basis residents. Guests top up via reception or self-service lobby kiosks (Cash / Credit Card via Bank Virtual POS). At checkout, unspent balances are refunded via the original payment rail or cash dispenser with a formal accounting reversal receipt (Rule 6 Gate Forwarder).
* **Parental Spending Controls:** From the Guest/Owner PWA or reception desk, parents can toggle child wristband charging privileges (`ENABLED` / `DISABLED`), set a `max_single_tx_try` cap, a `max_daily_spend_try` ceiling, and restrict specific product categories (e.g., permitting Vitamin Bar smoothies while blocking arcade tokens or retail shops).

### 5.3 Offline-First Agnostic Hardware Adapter Layer
Under **Rule 5 (Agnostic Hardware Adapter Layer)**, application services never communicate directly with proprietary vendor SDKs. A standardized **Local Edge Hardware Broker** (running on redundant on-premise industrial nodes) translates canonical Panoptesh domain events (`GrantDoorAccess`, `RevokeWristband`, `OpenTurnstile`) into vendor-specific protocols:
* **Supported Lock & Turnstile Drivers:** Häfele Dialock, Assa Abloy Visionline, Dormakaba Ambiance, Tesa Hotel, and RS485/Modbus TCP tripod/wing turnstiles.
* **Zero-Lockout Offline Resilience:**
  * Online door locks and turnstile controllers maintain a locally cached **Cryptographic Whitelist & Entitlement Bloom Filter** synced every 15 seconds (`wristband.edge_whitelist_sync_interval_secs`).
  * Furthermore, upon check-in or kiosk issuance, the wristband's encrypted DESFire application file is encoded with the guest's assigned room number, checkout timestamp, gender/birth-year bitmask, and an offline emergency micro-spend allowance.
  * If LAN or cloud connectivity drops, door locks validate the encrypted room payload directly using their onboard SAM key, and pool/buffet turnstiles validate against their local edge SQLite/LMDB cache, queuing access telemetry for replay once connectivity restores. **A network outage can never lock a guest out of their villa/room or trap them inside a thermal zone.**

### 5.4 PostgreSQL DDL: Cashless Wristbands, Wallets & Edge Sync

```sql
CREATE TABLE rfid_wristband_tokens (
    wristband_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hardware_uid_hex VARCHAR(32) NOT NULL, -- 7-byte DESFire EV3 UID
    cryptographic_key_version SMALLINT NOT NULL DEFAULT 1,
    master_account_id UUID NOT NULL,
    reservation_id UUID,
    wallet_account_id UUID NOT NULL,
    holder_gender CHAR(1) NOT NULL CHECK (holder_gender IN ('M', 'F')),
    holder_birth_date DATE NOT NULL,
    spending_mode VARCHAR(16) NOT NULL CHECK (spending_mode IN ('POST_TO_FOLIO', 'PREPAID_WALLET', 'NO_SPEND')),
    -- Parental & Security Controls
    is_minor_band BOOLEAN NOT NULL DEFAULT FALSE,
    guardian_master_account_id UUID,
    charging_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    max_single_tx_try NUMERIC(18, 4),
    max_daily_spend_try NUMERIC(18, 4),
    blocked_pos_categories JSONB NOT NULL DEFAULT '[]'::JSONB,
    -- Lifecycle & Hot-Swap Tracking
    band_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'LOST_REVOKED', 'DAMAGED_SWAPPED', 'CHECKED_OUT'
    replaced_by_wristband_id UUID REFERENCES rfid_wristband_tokens(wristband_id),
    valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_active_wristband_hardware_uid
ON rfid_wristband_tokens (hardware_uid_hex)
WHERE deleted_at IS NULL AND band_status = 'ACTIVE';

CREATE TABLE wristband_wallet_ledgers (
    wallet_account_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    master_account_id UUID NOT NULL,
    reservation_id UUID,
    current_prepaid_balance_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000 CHECK (current_prepaid_balance_try >= 0),
    current_folio_accrued_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    folio_credit_limit_try NUMERIC(18, 4) NOT NULL, -- Initialized from L4 Constant Panel
    applied_limit_parameter_id UUID NOT NULL REFERENCES sys_calculation_parameters(parameter_id),
    wallet_status VARCHAR(32) NOT NULL DEFAULT 'OPEN', -- 'OPEN', 'FROZEN', 'SETTLED_REFUNDED'
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE wristband_wallet_transactions (
    wallet_tx_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_account_id UUID NOT NULL REFERENCES wristband_wallet_ledgers(wallet_account_id),
    wristband_id UUID NOT NULL REFERENCES rfid_wristband_tokens(wristband_id),
    tx_type VARCHAR(32) NOT NULL, -- 'TOP_UP_CARD', 'TOP_UP_CASH', 'POS_DEBIT', 'TURNSTILE_UPCHARGE', 'CHECKOUT_REFUND', 'VOID_REVERSAL'
    gross_amount_try NUMERIC(18, 4) NOT NULL,
    discount_amount_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    net_amount_try NUMERIC(18, 4) NOT NULL,
    snapshotted_kdv_rate NUMERIC(6, 4) NOT NULL,
    applied_discount_param_id UUID REFERENCES sys_calculation_parameters(parameter_id),
    pos_order_id UUID,
    edge_offline_tx_seq BIGINT, -- Non-null if captured offline at edge and replayed
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

---

## 6. Multi-Outlet Touch POS, Kitchen Display System (KDS) & Real-Time Recipe (BOM) Depletion Engine

### 6.1 High-Velocity Multi-Outlet POS & Universal Board Integration
Panoptesh powers unified touch POS terminals and handheld waiter tablets across all resort revenue centers: Main Open-Buffet Restaurant, Fine-Dining A La Carte (*Nazende*), Thermal Vitamin Bars, Patisserie & Bakery, Pool Snack Bars, and the Narven Mini-Market.
* **Rule 13 Universal Board Matrix Resolution:**
  * When a guest orders at any outlet and taps their wristband, the POS queries the guest's active composite board plan (`RO`, `BB`, `HB`, `FB`, `AI`, `UAI`, or custom group plan) for that exact calendar date and meal window.
  * Included items automatically post at `₺0.00` guest charge while crediting the internal unbundled departmental revenue allocation (Rule 13).
  * Extra chargeable items (e.g., freshly squeezed pomegranate juice on an HB plan, or A La Carte steakhouse items) dynamically evaluate `pos_bom.stakeholder_discount_matrix` via the L4 AST Engine—automatically applying deeded timeshare owner discounts (e.g., 15%) or staff meal discounts without manual cashier overrides.
* **Maker-Checker Void & Comp Governance (Rule 2 & Rule 6):** L1 cashiers/waitstaff cannot void a fired KDS item or apply arbitrary complimentary discounts. Post-fire voids require an L2 Outlet Manager RFID tap + reason code, automatically generating a Kitchen Wastage Slip (*Zayi Fişi*) if preparation has already begun.

### 6.2 KDS Routing & Real-Time Bill of Materials (BOM) FEFO Depletion
To eliminate the blind gap between POS sales and warehouse inventory, Panoptesh couples KDS order firing directly to **Rule 12's Multi-Depot FEFO/SKT Warehouse Engine**:

```mermaid
flowchart LR
    POS[Waitstaff / Touch POS<br/>Order Captured + Wristband Tap] --> Board[L4 & Rule 13 Engine<br/>Board Inclusion & Owner Discount]
    Board --> KDS[Kitchen Display System<br/>Station Routing: Grill / Cold / Bar]
    KDS -->|Order Fired Event| BOM[Nested Recipe BOM Explosion<br/>Convert Dish -> Raw Grams/Liters]
    BOM --> SubDepot[(Outlet Satellite Sub-Depot<br/>e.g. AlaCarteDepo / BarDepo)]
    SubDepot -->|Rule 12 FEFO Lot Selector| Deplete[Deduct Earliest Expiry Lot SKT<br/>Record Theoretical COGS Snapshot]
    Deplete --> Variance[Nightly Cycle Count vs Theoretical<br/>Trigger L2 Alert if Variance > 3.5%]
```

1. **Nested Recipe / Bill of Materials (BOM) Tree:**
   * Every menu item (`pos_menu_items`) maps to a versioned recipe (`pos_recipe_bom_headers` & `pos_recipe_bom_lines`) supporting multi-level sub-recipes (e.g., *1x Iskender Kebap* explodes into *180g Sliced Beef Doner*, *150g Pide Bread sub-recipe*, *45g Clarified Butter*, *120g Tomato Sauce sub-recipe*, and *100g Strained Yogurt*, including gross-to-net trim/cooking yield factors).
2. **Instant Satellite Sub-Depot FEFO Deduction:**
   * Each POS outlet is bound to its dedicated **Satellite Sub-Depot** (`assigned_sub_depot_id`, e.g., `AlaCarteDepo` or `VitaminBarDepo` from `research004`).
   * The moment a POS order transitions to `FIRED_TO_KDS`, an asynchronous transactional worker explodes the BOM tree and deducts the exact raw ingredient quantities from the outlet's Satellite Sub-Depot using **First-Expired, First-Out (FEFO)** lot selection (`ORDER BY expiry_date ASC, received_at ASC`).
3. **Theoretical vs. Actual COGS Variance & DÖF Loop:**
   * Every BOM deduction snaps the exact lot unit cost (`theoretical_cogs_try`) onto the POS order line.
   * When L2 kitchen/bar chiefs perform periodic mobile cycle counts (*Sayım Fark Fişi*), the system compares actual physical consumption against theoretical BOM depletion. If variance exceeds `pos_bom.cogs_variance_alert_threshold_pct` (e.g., `3.5%` due to over-portioning, unrecorded spillage, or pilferage), the system automatically opens an ISO 22000/9001 DÖF investigation ticket on the F&B Director's Kanban board (Rule 4 & Rule 8).

### 6.3 PostgreSQL DDL: POS Outlets, KDS Orders, Recipe BOM & FEFO Depletion Ledger

```sql
CREATE TABLE pos_outlets (
    outlet_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_code VARCHAR(32) NOT NULL, -- e.g., 'MAIN_BUFFET', 'NAZENDE_ALACARTE', 'THERMAL_VITAMIN_BAR'
    outlet_name VARCHAR(128) NOT NULL,
    assigned_sub_depot_id UUID NOT NULL, -- Links to Rule 12 Satellite Sub-Warehouse
    cost_center_code VARCHAR(32) NOT NULL, -- For Logo/Mikro Gate Forwarder & Rule 13 Unbundling
    supports_board_entitlements BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_pos_outlet_code
ON pos_outlets (outlet_code)
WHERE deleted_at IS NULL;

CREATE TABLE pos_recipe_bom_lines (
    bom_line_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    menu_item_code VARCHAR(64) NOT NULL,
    raw_material_sku VARCHAR(64) NOT NULL, -- Links to WMS Stock Item
    net_quantity NUMERIC(12, 4) NOT NULL, -- e.g., 0.1800 (kg)
    uom_code VARCHAR(16) NOT NULL, -- 'KG', 'LT', 'PCS'
    prep_waste_yield_factor NUMERIC(6, 4) NOT NULL DEFAULT 1.0000, -- e.g., 1.1200 for 12% peeling/trim loss
    gross_depletion_quantity NUMERIC(12, 4) GENERATED ALWAYS AS (ROUND(net_quantity * prep_waste_yield_factor, 4)) STORED,
    kds_station_code VARCHAR(32) NOT NULL, -- 'HOT_GRILL', 'COLD_PANTRY', 'PASTRY', 'VITAMIN_BAR'
    effective_range TSTZRANGE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_active_bom_item_material
ON pos_recipe_bom_lines (menu_item_code, raw_material_sku, effective_range)
WHERE deleted_at IS NULL;

CREATE TABLE pos_orders (
    pos_order_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL REFERENCES pos_outlets(outlet_id),
    table_code VARCHAR(32),
    server_staff_id UUID NOT NULL,
    master_account_id UUID,
    wristband_id UUID REFERENCES rfid_wristband_tokens(wristband_id),
    resolved_board_plan_code VARCHAR(32), -- Rule 13 Board Matrix code active at tap
    order_status VARCHAR(32) NOT NULL DEFAULT 'OPEN', -- 'OPEN', 'FIRED_TO_KDS', 'SERVED', 'SETTLED', 'VOIDED'
    -- Rule 1: Immutable Financial & COGS Snapshots
    subtotal_gross_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    board_included_offset_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    stakeholder_discount_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    net_payable_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    snapshotted_kdv_amount_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    theoretical_bom_cogs_try NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    applied_discount_param_id UUID REFERENCES sys_calculation_parameters(parameter_id),
    void_approved_by_l2_staff_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    -- Rule 3: Universal Soft Delete Columns
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE pos_bom_fefo_depletion_logs (
    depletion_log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pos_order_id UUID NOT NULL REFERENCES pos_orders(pos_order_id),
    bom_line_id UUID NOT NULL REFERENCES pos_recipe_bom_lines(bom_line_id),
    sub_depot_id UUID NOT NULL,
    wms_lot_id UUID NOT NULL, -- Exact SKT lot depleted via FEFO
    lot_expiry_date DATE NOT NULL,
    quantity_depleted NUMERIC(12, 4) NOT NULL,
    snapshotted_lot_unit_cost_try NUMERIC(18, 4) NOT NULL,
    total_line_cogs_try NUMERIC(18, 4) NOT NULL,
    depleted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

---

## 7. Cross-Rule Compliance & Verification Matrix

| Ironclad Rule | Architectural Enforcement in `SPEC-PANOPTESH-OPS-005` |
| :--- | :--- |
| **Rule 1: Zero Hardcoded Constants & L4 AST** | All pool temperature gates, cabin sanitization buffers, therapist commission formulas, child gender/age cutoffs, hydro-cycle timers, and POS discount tiers reside in `sys_calculation_parameters` with immutable transactional snapshotting. |
| **Rule 2: 4-Tiered RBAC & Maker-Checker** | L1 attendants operate turnstiles, POS, and cabin sanitization taps; L2 clinicians/managers record medical intakes and approve post-fire POS voids; L3 reviews COGS variance DÖFs; L4 governs the Constant Panel and Revocation Vault. |
| **Rule 3: Universal Soft Deletes** | Every table (`spa_clinical_intakes`, `spa_ftr_appointments`, `thermal_family_suites`, `rfid_wristband_tokens`, `pos_orders`, etc.) includes `deleted_at`, `deleted_by`, `deletion_reason`, `deleted_by_tx_id`, and partial unique/exclusion indexes (`WHERE deleted_at IS NULL`). |
| **Rule 4 & Rule 9: Total BI, ISO Compliance & God View** | Inline water temperature failures (`TEMP_CHECK`) and BOM COGS variances (`> 3.5%`) automatically spawn ISO 9001/22000 DÖF records and stream to the God View executive canvas and ClickHouse OLAP pipeline. |
| **Rule 5: Agnostic Hardware Adapter Layer** | Vendor-neutral Local Edge Broker with 15-second delta whitelist sync and AES-128 DESFire offline verification guarantees zero guest lockouts across Häfele, Assa Abloy, Dormakaba, and Tesa locks and turnstiles. |
| **Rule 12 & Rule 13: Multi-Depot FEFO & Universal Board** | POS orders resolve Rule 13 dining inclusions in real time and explode multi-level recipes to deplete earliest-expiring SKT lots from the outlet's Satellite Sub-Depot. |
