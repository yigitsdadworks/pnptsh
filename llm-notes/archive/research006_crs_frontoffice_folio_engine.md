# Strategic Technical Specification: Central Reservation System (CRS), Hybrid Inventory Tensor, Multi-Window Split Folio & Front Office Hardware Engine

**Document Reference:** `SPEC-PANOPTESH-CRS-FO-006`  
**Classification:** Core System Architecture & Operational Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`)  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research006_crs_frontoffice_folio_engine.md)

---

## Executive Architectural Overview

Operating a large-scale hybrid thermal resort and fractional real-estate destination like Narven Termal Kasaba requires unifying two traditionally incompatible hospitality paradigms:
1. **Transient Resort & Tour Operator Hospitality:** High-velocity daily bookings across global OTAs (Booking.com, Expedia, Airbnb, Agoda), domestic Turkish Tour Operators (ETS Tur, Jolly Tur, Setur, Tatilbudur, Otelz), corporate MICE blocks, and walk-in thermal wellness guests governed by complex Turkish child-age discount brackets (*Çocuk Yaş Kırılım Matrisi*) and multi-currency agency contracts.
2. **Deeded Fractional Ownership (*Tapulu Hisseli Gayrimenkul / Devremülk*):** Over 450 residential units (1+1, 2+1, 3+1 apartments, and luxury duplex villas) subject to 1/26 and 1/52 cadastral title deeds under *Kat Mülkiyeti Kanunu* (KMK Ek Madde 57–65), owner banking/exchange workflows, and dynamic consignment into the resort's Rental Pool (*Kiralama Havuzu*, Rule 11).

This specification establishes the four mission-critical subsystems that govern availability, distribution, financial cashiering, and physical front-desk arrival/departure operations—adhering strictly to all **13 Ironclad Architectural Rules** (Zero Hardcoded Constants via the L4 Constant Panel, 4-Tier RBAC, Universal Soft-Deletes with `deleted_by_tx_id` cascade restore, and Temporal Financial Snapshotting).

```mermaid
graph TB
    subgraph Domain 1: Unified Hybrid Inventory Tensor
        LockOff[Lock-Off DAG Topology<br/>3+1 Villa <-> 2+1 Apt + 1+0 Studio]
        StateTensor[Hybrid Availability Tensor<br/>Deeded / Consigned / Transient / MICE / OOO]
        Solver[Tape Chart Assignment Solver<br/>Proximity, Accessibility & Wear-Balancing]
    end

    subgraph Domain 2: Two-Way CRS & Child-Bracket Pricing Engine
        ChannelBus[Event-Driven ARI Delta Bus<br/>Global OTAs & Turkish Tour Operators]
        ChildAST[L4 AST Child-Bracket Pricing Engine<br/>Exact Age at Check-In & Single-Parent Overrides]
        Guardrails[Atomic Overbooking & Restriction Engine<br/>Stop-Sell, MLOS, CTA/CTD, Channel Buffers]
    end

    subgraph Domain 3: Multi-Window Split Folio & Night Audit
        FolioEngine[Unlimited Split Folio Windows<br/>Master Agency / Personal / Owner Utility / Co-Guest]
        FXEngine[TCMB FX Ledger & Immutable Rate Locking<br/>Efektif Alış / Döviz Satış & Contract Pegs]
        NightAudit[Night Audit State Machine<br/>Pre-Audit Checks, Temporal Snapshot & Date Roll]
    end

    subgraph Domain 4: Front Desk Hardware, KVKK & ANPR Hub
        OCR[TCKK / Passport MRZ & NFC Reader<br/>Master Account Hygiene & KBS Pre-Fill]
        KVKK[Digital Tablet Signature Pad<br/>KVKK Explicit Consent & Konaklama Belgesi]
        ANPR[ANPR Barrier Gate & VIP Alert Bus<br/>Plate-to-Deed / Reservation Matching]
        MICEBatch[MICE / Tour Bus Fast-Track<br/>Rooming List Ingestion & Batch RFID Encoding]
    end

    LockOff --> StateTensor
    StateTensor --> Solver
    StateTensor <--> ChannelBus
    ChildAST --> ChannelBus
    Guardrails --> ChannelBus
    ChannelBus --> FolioEngine
    FXEngine --> FolioEngine
    FolioEngine --> NightAudit
    OCR --> KVKK
    ANPR --> OCR
    MICEBatch --> FolioEngine
```

---

## 1. Unified Hybrid Inventory Engine (Hotel + Timeshare Deeded Weeks + Rental Pool + Lock-Off Units)

### 1.1 The Conflict-Free Hybrid Availability Tensor

Standard hotel PMS engines model inventory either strictly by room category count (transient hotels) or strictly by fixed unit-week slots (legacy timeshare software). Panoptesh eliminates synchronization race conditions by modeling physical accommodation as a **Directed Acyclic Graph (DAG) of Physical Inventory Nodes** intersected with a **Continuous Temporal Availability Tensor** at 1-day granularity.

Every physical space is represented as an `inv_physical_nodes` record. Availability is never stored as a mutable integer counter that can drift out of sync; instead, sellable category availability for any date range $[t_{\text{start}}, t_{\text{end}})$ is derived atomically from active allocation locks and materialized into high-speed, lock-free read views with PostgreSQL serializable/exclusion guarantees on write.

```mermaid
stateDiagram-v2
    [*] --> DEEDED_OWNER_RESERVED : Annual Calendar Roll (52-Week Rotation)
    DEEDED_OWNER_RESERVED --> OWNER_CONFIRMED : Owner Confirms Stay (T - Cutoff)
    DEEDED_OWNER_RESERVED --> RENTAL_POOL_CONSIGNED : Owner Signs Digital Consignment (Rule 11)
    DEEDED_OWNER_RESERVED --> EXCHANGE_BANKED : Owner Deposits Week to Internal Exchange Pool
    
    RENTAL_POOL_CONSIGNED --> TRANSIENT_SELLABLE : Instant Release to CRS / OTAs
    EXCHANGE_BANKED --> TRANSIENT_SELLABLE : L2 Inventory Yield Release (Per L4 Policy)
    
    TRANSIENT_SELLABLE --> GROUP_MICE_BLOCKED : Hard / Soft Group Allotment
    GROUP_MICE_BLOCKED --> TRANSIENT_SELLABLE : Auto-Release at Contract Cutoff (L4 Timer)
    
    TRANSIENT_SELLABLE --> TRANSIENT_BOOKED : OTA / Direct / Tour Operator Reservation
    GROUP_MICE_BLOCKED --> TRANSIENT_BOOKED : Rooming List Pick-Up
    
    OWNER_CONFIRMED --> OCCUPIED_IN_HOUSE : Front Desk / Fast-Track Check-In
    TRANSIENT_BOOKED --> OCCUPIED_IN_HOUSE : Front Desk Check-In
    
    TRANSIENT_SELLABLE --> MAINTENANCE_OOO : L2 Technical Chief + Front Office Lock (Deducts Inventory)
    TRANSIENT_SELLABLE --> HOUSEKEEPING_OOS : Minor Repair / Deep Thermal Descaling (Non-Deducting)
    MAINTENANCE_OOO --> TRANSIENT_SELLABLE : DÖF / Work Order Closed & Inspected
    
    OCCUPIED_IN_HOUSE --> TURNOVER_DIRTY : Check-Out Completed
    TURNOVER_DIRTY --> TRANSIENT_SELLABLE : Housekeeping + Thermal Bath Sanitized
```

#### Inventory Allocation State Semantics
1. **`DEEDED_OWNER_RESERVED`**: Default state seeded by the 52-Week Calendar & Rotation Engine (`research_timeshare.md`) for deeded 1/26 and 1/52 units. Held exclusively for the beneficiary (*İntifa Hakkı Sahibi*) or bare owner until the dynamic L4 parameter `timeshare.consignment_cutoff_days` expires.
2. **`OWNER_CONFIRMED`**: The owner has verified occupancy and optionally purchased pre-arrival open-buffet or family thermal bath packages (Rule 11).
3. **`RENTAL_POOL_CONSIGNED`**: The owner executed a digital consignment agreement (*Kiralama Havuzu Sözleşmesi*). The specific unit-week immediately transitions into the transient sellable pool, tagged with a `consignment_contract_id` so that resulting net accommodation revenue triggers the L4 rental pool waterfall split upon Night Audit.
4. **`EXCHANGE_BANKED`**: The owner froze (*dondurma*) their week in exchange for internal seasonal points/credits. The physical unit-week is released to CRS or Internal Exchange fulfillment.
5. **`GROUP_MICE_BLOCKED`**: Inventory reserved for corporate seminars, governmental delegations, or tour operator allotments (*Kontenjan*). Supports **Hard Blocks** (immediately deducted from sellable availability) and **Elastic Soft Blocks** (automatically clawed back to `TRANSIENT_SELLABLE` at $T - \text{Param}(\text{group.cutoff\_release\_hours})$ if unpicked).
6. **`MAINTENANCE_OOO` (Out-of-Order) vs. `HOUSEKEEPING_OOS` (Out-of-Service)**:
   * **OOO** removes the physical node from sellable inventory across all channels (e.g., burst thermal pipe, boiler renovation) and requires **dual L2 authorization** (Technical Chief + Front Office Manager) whenever the lock overlaps an unconsigned deeded week or reduces category availability below zero.
   * **OOS** is an intra-day or short-window operational hold (e.g., 2-hour marble thermal tub descaling, carpet steam cleaning) that blocks immediate room assignment at the front desk without reducing sellable OTA category counts.

---

### 1.2 Lock-Off Unit (*Bağlantılı / Bölünebilir Ünite*) DAG Topology

Luxury thermal resorts frequently construct modular architectural units equipped with dual acoustic security doors, independent HVAC zones, separate smart utility sub-meters, and independent RFID lock addresses. At Narven, a physical **3+1 Grand Thermal Villa (Node $P$)** can be sold and occupied as:
* **Composite Mode:** One unified **3+1 Villa** ($P$), OR
* **Split (Lock-Off) Mode:** One **2+1 Family Apartment** ($C_1$) plus one independent **1+0 Thermal Studio** ($C_2$).

```mermaid
graph TD
    P["Parent Physical Node: Villa 401 (3+1 Composite)<br/>Category: VILLA_3P1 | RFID Door: 401-MAIN"]
    C1["Child Node A: Unit 401-A (2+1 Main Residence)<br/>Category: APT_2P1 | RFID Door: 401-A | Sub-Meter: M-401A"]
    C2["Child Node B: Unit 401-B (1+0 Thermal Studio)<br/>Category: STUDIO_1P0 | RFID Door: 401-B | Sub-Meter: M-401B"]
    Door["Acoustic Interconnecting Fire Door<br/>Hardware State: UNLOCKED (Composite) vs DEADBOLTED (Split)"]

    P -->|Decomposes Into| C1
    P -->|Decomposes Into| C2
    C1 -.->|Separated By| Door
    C2 -.->|Separated By| Door
```

#### Atomic Mutual-Exclusion Rules for Lock-Offs
To guarantee **zero double-allocation** across parent and child nodes without artificial inventory partitioning:
1. **Downward Lock Propagation:** When Parent Node $P$ (`VILLA_3P1`) is allocated for date range $[d_1, d_2)$, the database transaction atomically inserts shadow availability locks of type `LOCKOFF_PARENT_SHADOW` onto all descendant nodes ($C_1, C_2$) for $[d_1, d_2)$. Available inventory for `APT_2P1` and `STUDIO_1P0` immediately decrements by 1 each.
2. **Upward Lock Propagation:** When either Child Node $C_1$ (`APT_2P1`) or $C_2$ (`STUDIO_1P0`) is allocated for $[d_1, d_2)$, the transaction atomically inserts a `LOCKOFF_CHILD_SHADOW` lock onto Parent Node $P$ for $[d_1, d_2)$ (unless a shadow lock already exists from the sibling node). Available inventory for `VILLA_3P1` immediately decrements by 1, while the unbooked sibling ($C_2$ or $C_1$) remains independently sellable.
3. **Housekeeping Interconnecting Door Protocol:** Whenever a unit transitions between Composite Mode and Split Mode across consecutive stays, the Turnover Engine automatically injects a mandatory checklists step (`VERIFY_LOCKOFF_DOOR_DEADBOLT`) onto the room attendant's tablet, requiring photo/NFC verification that the interconnecting acoustic door is physically deadbolted or opened to match the incoming reservation topology.

---

### 1.3 Dynamic Room Assignment Solver for the Tape Chart

While transient guests book a **Virtual Room Category** (e.g., `APT_1P1_FOREST_VIEW`), physical unit assignment (`unit_id`) is deferred until pre-arrival batch assignment or check-in (except for fixed-unit deeded owners). The Panoptesh **Tape Chart Solver** runs a weighted constraint-satisfaction and linear optimization pass governed by L4 weights:

$$\text{Score}(r, u) = w_{\text{gap}} \cdot \Phi_{\text{gap}}(r, u) + w_{\text{prox}} \cdot \Phi_{\text{prox}}(r, u) + w_{\text{wear}} \cdot \Phi_{\text{wear}}(u) + w_{\text{acc}} \cdot \Phi_{\text{acc}}(r, u) + w_{\text{vip}} \cdot \Phi_{\text{view}}(r, u)$$

* **Tetris Fragmentation Minimization ($\Phi_{\text{gap}}$):** Penalizes leaving 1- or 2-night orphan gaps between existing fixed timeshare stays or long-stay allocations on the Tape Chart, maximizing contiguous multi-night availability blocks for Friday/Sunday turnovers.
* **Multi-Room Family Proximity ($\Phi_{\text{prox}}$):** Reservations linked via a shared `master_group_booking_id` (e.g., extended Turkish families booking three 1+1 apartments together) are minimized over a 3D Manhattan distance metric $(\Delta \text{Block}, \Delta \text{Floor}, \Delta \text{CorridorMeters})$.
* **Accessibility & Medical Routing ($\Phi_{\text{acc}}$):** Matches guest mobility flags (wheelchair access, proximity to elevator, ground-floor thermal rehabilitation access) against unit physical attributes.
* **Timeshare Wear-and-Tear & Rental Pool Fairness ($\Phi_{\text{wear}}$):** Tracks cumulative occupied guest-nights and rental-pool revenue per physical unit (`rolling_90d_occupied_nights`, `rental_pool_yield_balance`). The solver balances physical wear across identical apartments and ensures equitable rotational distribution among owners who consigned their weeks into the Rental Pool.

---

### 1.4 PostgreSQL DDL: Hybrid Inventory, Lock-Off Topology & Allocation Ledger

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Physical Inventory Nodes (Supports Lock-Off DAG via parent_node_id)
CREATE TABLE inv_physical_nodes (
    node_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_node_id UUID REFERENCES inv_physical_nodes(node_id),
    unit_code VARCHAR(32) NOT NULL, -- e.g., 'A-101', 'VILLA-401', 'VILLA-401A', 'VILLA-401B'
    room_category_code VARCHAR(32) NOT NULL, -- e.g., 'APT_1P1', 'APT_2P1', 'VILLA_3P1', 'STUDIO_1P0'
    is_composite_lockoff BOOLEAN NOT NULL DEFAULT FALSE,
    block_code VARCHAR(16) NOT NULL,
    floor_number INTEGER NOT NULL,
    corridor_coord_meters NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    has_thermal_line BOOLEAN NOT NULL DEFAULT TRUE,
    is_accessible_ada BOOLEAN NOT NULL DEFAULT FALSE,
    view_tier VARCHAR(32) NOT NULL DEFAULT 'FOREST_STANDARD', -- 'LAKE_PANORAMA', 'FOREST_PREMIUM', etc.
    rfid_lock_address VARCHAR(64) NOT NULL,
    electricity_submeter_id VARCHAR(64),
    thermal_water_submeter_id VARCHAR(64),
    rolling_90d_wear_score NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_inv_physical_nodes_code
    ON inv_physical_nodes (unit_code)
    WHERE deleted_at IS NULL;

-- 2. Conflict-Free Temporal Allocation Ledger (GiST Exclusion Protected)
CREATE TABLE inv_node_allocations (
    allocation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL REFERENCES inv_physical_nodes(node_id),
    stay_daterange DATERANGE NOT NULL, -- [check_in_date, check_out_date) half-open interval
    allocation_state VARCHAR(32) NOT NULL CHECK (
        allocation_state IN (
            'DEEDED_OWNER_RESERVED', 'OWNER_CONFIRMED', 'RENTAL_POOL_CONSIGNED',
            'EXCHANGE_BANKED', 'GROUP_MICE_BLOCKED', 'TRANSIENT_BOOKED',
            'OCCUPIED_IN_HOUSE', 'MAINTENANCE_OOO', 'HOUSEKEEPING_OOS',
            'LOCKOFF_PARENT_SHADOW', 'LOCKOFF_CHILD_SHADOW'
        )
    ),
    blocks_physical_occupancy BOOLEAN NOT NULL DEFAULT TRUE,
    source_reservation_id UUID,
    source_deed_share_id UUID,
    consignment_contract_id UUID,
    linked_lockoff_allocation_id UUID REFERENCES inv_node_allocations(allocation_id),
    authorized_by_l2_user_id UUID,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID,
    -- GiST Exclusion: Zero overlapping physical occupancy locks on the same node
    CONSTRAINT excl_node_no_double_allocation EXCLUDE USING gist (
        node_id WITH =,
        stay_daterange WITH &&
    ) WHERE (deleted_at IS NULL AND blocks_physical_occupancy = TRUE AND allocation_state NOT IN ('RENTAL_POOL_CONSIGNED', 'EXCHANGE_BANKED'))
);

CREATE INDEX idx_inv_allocations_daterange
    ON inv_node_allocations USING gist (stay_daterange)
    WHERE deleted_at IS NULL;
```

---

## 2. Two-Way Channel Manager (OTA CRS), Turkish Tour Operator Contracting & Child-Bracket Pricing Engine

### 2.1 Event-Driven Two-Way ARI Delta Push & Webhook Ingestion

Panoptesh operates an internal **Central Reservation System (CRS)** and native **Two-Way Channel Adapter Hub** interfacing with both global OTA aggregators (Booking.com, Expedia, Airbnb, Agoda, HotelRunner/SiteMinder XML bridges) and Turkish domestic B2B Tour Operator Extranets (**ETS Tur, Jolly Tur, Setur, Tatilbudur, Otelz**).

```mermaid
sequenceDiagram
    autonumber
    participant Owner as Timeshare Owner / Front Desk
    participant Tensor as Hybrid Inventory Tensor
    participant AST as L4 AST Pricing & Child Engine
    participant Outbox as Transactional Outbox (CDC)
    participant Worker as Channel ARI Delta Dispatcher
    participant OTA as Global OTAs & Turkish Tour Operators

    Owner->>Tensor: Consigns 1+1 Week to Rental Pool (Rule 11)
    Tensor->>Tensor: Transitions State -> RENTAL_POOL_CONSIGNED (Sellable +1)
    Tensor->>Outbox: Emits InventoryDeltaEvent (Category: APT_1P1, Dates: [D1, D2))
    Outbox->>Worker: Streams Event (< 50ms Latency)
    Worker->>AST: Evaluates Channel Buffers, Stop-Sells, BAR & Child Matrix
    AST-->>Worker: Returns Parameterized Rate/Inventory Payload per Channel
    par Parallel Async Push (SOAP/OTA-XML & REST JSON)
        Worker->>OTA: Push ARI Delta to Booking.com / Expedia / Airbnb
        Worker->>OTA: Push Contract Allotment & Price Grid to ETS Tur / Jolly / Setur
    end
    OTA-->>Worker: 200 OK (Sync Receipt Logged with Payload Hash)
    Note over OTA,Tensor: Incoming Booking Webhook Flow
    OTA->>Worker: POST /webhooks/crs/reservation (Idempotency-Key: OTA-RES-99812)
    Worker->>AST: Re-Verify Exact Child Ages at Check-In Date & Contract Rules
    Worker->>Tensor: Acquire Category Lock & Insert Reservation (ACID Serializable)
    Tensor->>Outbox: Emit Remaining Availability Delta (-1) to All Other Channels
```

#### Atomic Overbooking Guardrails & Channel Buffers
To prevent simultaneous high-concurrency bookings during flash sales or *Erken Rezervasyon* (Early Bird) campaigns from causing overbookings:
1. **Dynamic Channel Safety Buffers:** Configured in the L4 Constant Panel (`crs.channel_safety_buffer_threshold`). When remaining category availability drops to or below the configured threshold (e.g., $\le 2$ units), the ARI dispatcher automatically pushes `availability = 0` to slower-syncing secondary channels while keeping the last units exclusively available on high-margin Direct Web and primary contracted channels.
2. **Restriction Matrix per Channel & Rate Plan:** Full support for **Stop-Sell**, **MLOS** (Minimum Length of Stay—e.g., 3-night minimum during Kurban Bayramı), **MaxLOS**, **CTA** (Closed to Arrival—e.g., blocking Saturday arrivals on timeshare blocks locked to Friday check-ins), and **CTD** (Closed to Departure).

---

### 2.2 Turkish Resort Child Pricing Matrix (*Çocuk Yaş Kırılım Motoru*)

Turkish resort and thermal hotel pricing is uniquely complex compared to Western per-room pricing. Domestic contracts (ETS Tur, Jolly Tur, Direct Family Packages) price rooms using an **Adult + Child Age-Bracket Multiplier Matrix (*Kişi ve Çocuk Yaş Kırılım Çarpanı*)** where exact fractional age on the date of check-in governs whether a child stays free (*Ücretsiz*) or pays a bracketed percentage of the base per-person rate.

```
+---------------------------------------------------------------------------------------------------+
|                     L4 AST CHILD-BRACKET PRICING EVALUATION PIPELINE                              |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|  1. EXACT AGE COMPUTATION AT CHECK-IN:                                                            |
|     exact_age(guest) = DAYS_BETWEEN(guest.birth_date, reservation.check_in_date) / 365.2425       |
|     (Re-verified at Front Desk Check-In via TCKK / Passport OCR; triggers Rate Diff Alert if      |
|      declared booking age differs from legal ID age across a bracket boundary!)                   |
|                                                                                                   |
|  2. DETERMINISTIC CHILD SORTING (L4 Parameter: pricing.child_sort_order = 'ASCENDING_AGE'):       |
|     Children in the room are sorted youngest-first (Child #1 = youngest, Child #2 = oldest)       |
|     OR oldest-first depending on the specific Tour Operator contract rule attached to the rate.   |
|                                                                                                   |
|  3. SAMPLE L4 JSON_MATRIX RULE (Zero Hardcoding - Stored in sys_calculation_parameters):          |
|     - 1 Adult + 0 Children  -> Single Supplement Multiplier: 1.50x Base Per-Person Rate           |
|     - 1 Adult + 1 Child     -> Single Parent Override (Bayi/Contract Rule):                       |
|                                * Child 0.00 - 6.99 yrs: 1.50x (Single Adult + Free Baby)          |
|                                * Child 7.00 - 11.99 yrs: 1.75x (Single Parent Family Discount)    |
|     - 2 Adults + 1st Child  -> 0.00 - 6.99 yrs: 0.00x (FREE) | 7.00 - 11.99 yrs: 0.50x (50%)      |
|     - 2 Adults + 2nd Child  -> 0.00 - 2.99 yrs: 0.00x (FREE) | 3.00 - 11.99 yrs: 0.50x (50%)      |
|     - Any Guest >= 12.00 yrs -> Classified as Adult (3rd Adult Extra Bed Multiplier: 0.70x)       |
+---------------------------------------------------------------------------------------------------+
```

#### L4 AST DSL Formula Execution for Daily Room & Board Rate
Rather than hardcoding `if (age < 7)` in backend code, the CRS invokes the L4 AST Engine (`research002_operations_bi_engine.md`) using the contract's `pricing_matrix_param_key`:

$$\text{DailyRate}(d) = \text{BasePP}(d) \times \left( \text{AdultMultiplier}(N_{\text{adults}}, N_{\text{children}}) + \sum_{k=1}^{N_{\text{children}}} \text{LOOKUP\_CHILD\_BRACKET}\big(\text{ContractMatrix}, k, \text{Age}_k(d_{\text{check\_in}})\big) \right)$$

When the reservation is confirmed, the daily breakdown—including unbundled board plan components (Rule 13: Breakfast CC, Dinner CC, Thermal Access CC)—is written as an immutable rate schedule. If a guest books online claiming a child is 6 years old (Free), and the Front Desk TCKK OCR scan at check-in reveals the child is 8.4 years old (50% bracket), the system automatically flags a **`CHILD_AGE_BRACKET_DISCREPANCY`** alert at check-in and calculates the exact tariff delta for receptionist collection or L2 Front Office Manager waiver.

---

### 2.3 PostgreSQL DDL: Channels, Tour Operator Contracts & Reservations

```sql
-- 1. Distribution Channels & Tour Operator Contracts
CREATE TABLE crs_distribution_channels (
    channel_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_code VARCHAR(32) NOT NULL, -- 'BOOKING_COM', 'EXPEDIA', 'ETS_TUR', 'JOLLY_TUR', 'SETUR', 'DIRECT_WEB'
    channel_type VARCHAR(32) NOT NULL CHECK (channel_type IN ('GLOBAL_OTA', 'TR_TOUR_OPERATOR', 'DIRECT', 'GDS', 'CORPORATE_B2B')),
    master_account_id UUID NOT NULL, -- Links to Rule 7 Master Identity / AR Account
    default_currency VARCHAR(3) NOT NULL DEFAULT 'TRY',
    fx_rate_lock_policy VARCHAR(32) NOT NULL CHECK (
        fx_rate_lock_policy IN ('LOCK_AT_BOOKING', 'LOCK_AT_CHECKIN_TCMB', 'DAILY_POSTING_TCMB', 'FIXED_CONTRACT_PEG')
    ),
    fixed_contract_fx_peg NUMERIC(18, 6), -- Used only if fx_rate_lock_policy = 'FIXED_CONTRACT_PEG'
    child_matrix_param_key VARCHAR(128) NOT NULL, -- References sys_calculation_parameters.param_key (Rule 1)
    commission_rate_param_key VARCHAR(128) NOT NULL, -- References L4 parameter for agency commission
    safety_buffer_param_key VARCHAR(128) NOT NULL, -- References L4 parameter for stop-sell threshold
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_crs_channel_code
    ON crs_distribution_channels (channel_code)
    WHERE deleted_at IS NULL;

-- 2. Master Reservations Table
CREATE TABLE crs_reservations (
    reservation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    confirmation_code VARCHAR(24) NOT NULL, -- e.g., 'NRV-2026-884120'
    external_channel_booking_ref VARCHAR(64), -- e.g., Booking.com or ETS Voucher ID
    channel_id UUID NOT NULL REFERENCES crs_distribution_channels(channel_id),
    primary_guest_master_id UUID NOT NULL, -- References Rule 7 Master Identity
    group_block_id UUID, -- Nullable; links MICE / Tour Bus rooming lists
    reservation_type VARCHAR(32) NOT NULL CHECK (
        reservation_type IN ('TRANSIENT', 'TOUR_OPERATOR_VOUCHER', 'TIMESHARE_OWNER_STAY', 'TIMESHARE_EXCHANGE', 'MICE_GROUP', 'COMP_HOUSE_USE')
    ),
    room_category_code VARCHAR(32) NOT NULL,
    assigned_node_id UUID REFERENCES inv_physical_nodes(node_id),
    board_plan_code VARCHAR(32) NOT NULL, -- Links to Rule 13 Universal Board Matrix ('RO', 'BB', 'HB', 'FB', 'AI')
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    adult_count INTEGER NOT NULL CHECK (adult_count >= 1),
    child_count INTEGER NOT NULL DEFAULT 0 CHECK (child_count >= 0),
    declared_child_birthdates JSONB NOT NULL DEFAULT '[]'::jsonb, -- Verified against OCR at check-in
    contract_currency VARCHAR(3) NOT NULL DEFAULT 'TRY',
    locked_fx_rate_to_try NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    total_contract_net_amount NUMERIC(18, 4) NOT NULL,
    reservation_status VARCHAR(32) NOT NULL CHECK (
        reservation_status IN ('TENTATIVE', 'CONFIRMED', 'WAITLISTED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'NO_SHOW')
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID,
    CONSTRAINT chk_res_dates CHECK (check_out_date > check_in_date)
);

CREATE UNIQUE INDEX uq_crs_res_confirmation_code
    ON crs_reservations (confirmation_code)
    WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_crs_res_external_ref
    ON crs_reservations (channel_id, external_channel_booking_ref)
    WHERE deleted_at IS NULL AND external_channel_booking_ref IS NOT NULL;
```

---

## 3. Multi-Window Split Folio, Charge Routing & Multi-Currency Cashiering Engine

### 3.1 Unlimited Split Folio Windows & Automated Charge Routing Matrix

A single stay at Narven frequently involves multiple paying entities. Rather than limiting a reservation to a single bill or a rigid two-tab A/B folio, Panoptesh supports **Unlimited Dynamic Folio Windows ($W_1, W_2, \dots, W_n$)** per reservation, governed by a **Rule-Based Automated Charge Routing Engine**:

| Folio Window | Typical Payer / Entity | Automated Routing Rules (Revenue Center / Transaction Code) | Invoicing / Gate Forwarder Target |
| :--- | :--- | :--- | :--- |
| **Window 1 ($W_1$)** | Tour Operator (e.g., ETS Tur) or Corporate MICE Master | `ROOM_REVENUE`, `BOARD_HB_BREAKFAST`, `BOARD_HB_DINNER`, `KONAKLAMA_VERGISI_2PCT` | City Ledger (AR) $\rightarrow$ Logo/Mikro B2B e-Fatura |
| **Window 2 ($W_2$)** | Primary Guest Personal Extras | `POS_ALACARTE`, `MINIBAR`, `SPA_MASSAGE`, `THERMAL_FAMILY_BATH`, `LAUNDRY` | Guest Credit Card / Cash $\rightarrow$ e-Arşiv Receipt |
| **Window 3 ($W_3$)** | Timeshare Owner Utility & Surcharge Ledger | `TIMESHARE_EXTRA_CLEANING`, `SUBMETER_ELECTRICITY`, `SUBMETER_THERMAL_WATER`, `YILDAT_INSTALLMENT` | Owner Current Account (*Cari Hesap*) |
| **Window 4..$N$ ($W_k$)** | Split Co-Guest / Companion Folios | Explicit per-guest RFID Wristband charges or 50%/50% split room shares | Individual Co-Guest Settlement |

#### Precedence Hierarchy of the Charge Routing Engine
Whenever a charge is posted (either from Night Audit room/board accrual or real-time from an F&B / Spa POS terminal via RFID wristband tap), the **Routing Resolver** evaluates active `fin_charge_routing_rules` in strict priority order:
1. **Priority 1 (RFID Wristband / Specific Guest Override):** Charges tapped by `guest_profile_id = G_2` route directly to $G_2$'s personal Folio Window ($W_4$).
2. **Priority 2 (Package / Pre-Paid Entitlement Allowance):** Checks if the charge is covered by the reservation's active Rule 13 Board Plan or Rule 11 Pre-Arrival Upsell package (consuming the entitlement credit at $0.00$ extra charge to the guest and crediting the internal departmental revenue center).
3. **Priority 3 (Reservation-Level Routing Rule):** Routes specific `revenue_center_code` or `transaction_code` patterns (e.g., `ROOM_*`, `BOARD_*`) to the designated Agency/Corporate Window ($W_1$), supporting daily monetary caps (e.g., "Company pays up to 1,500 TRY/day for F&B; excess automatically overflows to Guest Window $W_2$").
4. **Priority 4 (Fallback Default):** Routes to the primary guest's default extras window ($W_2$).

---

### 3.2 Foreign Currency (FX) Ledger & TCMB Integration

International tourists (European, Gulf/MENA, Russian) and foreign-currency-pegged OTA contracts (`EUR`, `USD`, `GBP`, `CHF`, `SAR`) require strict multi-currency accounting that complies with Turkish Tax Procedure Law (*Vergi Usul Kanunu - VUK*) and connects cleanly to Rule 6's **Logo/Mikro Gate Forwarder**:

1. **Automated Daily TCMB Exchange Rate Ingestion:**
   * At **15:35 TRT** every business day, a scheduled background worker fetches the official XML feed from the Central Bank of the Republic of Turkey (*TCMB Günlük Kur Bülteni*) for the following day's value date, storing `doviz_alis` (Forex Buying), `doviz_satis` (Forex Selling), `efektif_alis` (Banknote Buying), and `efektif_satis` (Banknote Selling) into `fin_tcmb_fx_rates`.
2. **Immutable FX Rate Locking per Contract Rule:**
   * Depending on the channel's `fx_rate_lock_policy` (configured via L4 parameters), the reservation's foreign currency rate is either locked at check-in using TCMB `doviz_alis` / `doviz_satis` or evaluated daily at Night Audit.
   * Every single line item (`fin_folio_postings`) stores **both** the `original_currency_amount` (e.g., `120.00 EUR`) and the **immutable snapped `try_equivalent_amount`** (e.g., `4,584.00 TRY` at locked rate `38.2000`), alongside the `fx_rate_snapshot_id`.
3. **Multi-Currency Cashiering & Kur Farkı (FX Realized Gain/Loss):**
   * If a guest settles a `TRY` or `EUR` folio window using physical `USD` banknotes or a foreign credit card, the cashiering module applies the active L4-parameterized TCMB rate type (e.g., `efektif_alis` for physical cash intake, minus any L4-configured exchange spread buffer `fx.cash_exchange_spread_pct`).
   * Any discrepancy between the check-in/accrual FX rate and the settlement-date TCMB rate automatically generates a balanced **Realized FX Variance (*Kambiyo Karı / Zararı*)** journal entry for the Logo/Mikro Gate Forwarder payload.
4. **Audit-Proof Transfer, Split & Void Workflows (RBAC + Rule 6):**
   * Moving a charge between windows, splitting a line item by percentage/amount, or voiding an erroneous posting **never overwrites or deletes** a closed or audited posting. Instead, it writes an offsetting contra-posting (`VOID_REVERSAL` or `WINDOW_TRANSFER_OUT` / `WINDOW_TRANSFER_IN`) linked via `parent_posting_id`. Voids exceeding L4 threshold parameters require **L2 Department Chief approval** (Maker-Checker).

---

### 3.3 The Night Audit State Machine (*Gece Raporu ve Gün Sonu Motoru*)

Unlike legacy PMS platforms that freeze the entire hotel for 45 minutes during Night Audit, Panoptesh executes a **Non-Blocking Atomic Night Audit State Machine** (typically triggered at 02:30 AM or manually initiated by the Night Auditor):

```mermaid
stateDiagram-v2
    [*] --> PRE_AUDIT_VALIDATION : Night Auditor Initiates Run
    PRE_AUDIT_VALIDATION --> BLOCKED_EXCEPTIONS : Unresolved Hard Blockers Found
    BLOCKED_EXCEPTIONS --> PRE_AUDIT_VALIDATION : Auditor Resolves Pending Arrivals / Open POS / KBS
    
    PRE_AUDIT_VALIDATION --> ATOMIC_ACCRUAL_POSTING : All Hard Checks Green
    ATOMIC_ACCRUAL_POSTING --> TAX_AND_WATERFALL_SNAPSHOT : Room & Unbundled Board Posted (Rule 13)
    TAX_AND_WATERFALL_SNAPSHOT --> GATE_FORWARDER_QUEUE : KDV, %2 Konaklama & Rental Pool Splits Snapped (Rule 1 & 6)
    GATE_FORWARDER_QUEUE --> BUSINESS_DATE_ROLL : Outbox Payloads Queued for Logo/Mikro & OLAP CDC
    BUSINESS_DATE_ROLL --> [*] : Business Date Incremented (T -> T+1) & Trial Balance Locked
```

#### Pre-Audit Validation Checklist
Before the business date can roll from $D$ to $D+1$, the engine verifies:
1. **Zero Unresolved Due-Ins / Due-Outs:** All reservations with `check_in_date = D` must be either `CHECKED_IN`, moved to `NO_SHOW` (generating an automated no-show penalty proposal if applicable), or date-amended. All `check_out_date = D` stays must be `CHECKED_OUT` or extended.
2. **POS & Thermal Turnstile Settlement:** All open checks across F&B restaurants, Vitamin Bars, and Spa terminals must be closed or transferred to room folios.
3. **100% Statutory KBS Synchronization Parity:** Cross-checks in-house physical headcount (`OCCUPIED_IN_HOUSE` guests + accompanying family members) against verified EGM/Jandarma KBS transmission receipts (`research_erp_fiscal.md`). Any un-transmitted guest blocks the audit until transmitted.
4. **Temporal Snapshotting Execution (Rule 1):** Evaluates the L4 AST Engine for every in-house reservation, writing hard, immutable `DECIMAL(18,4)` values for Net Room, Unbundled Meal Allocations, `%2 Konaklama Vergisi`, `KDV`, and Timeshare Rental Pool Commission splits (`owner_net_share`, `resort_management_fee`). Historical audit snapshots are cryptographically hashed (`sha256_audit_seal`) and can never be retroactively altered on read.

---

### 3.4 PostgreSQL DDL: Multi-Window Folios, Routing Rules, FX & Night Audit

```sql
-- 1. Daily TCMB Official Foreign Exchange Rate Registry
CREATE TABLE fin_tcmb_fx_rates (
    fx_rate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rate_date DATE NOT NULL,
    currency_code VARCHAR(3) NOT NULL, -- 'EUR', 'USD', 'GBP', 'CHF', 'SAR'
    tcmb_bulletin_no VARCHAR(32) NOT NULL,
    doviz_alis NUMERIC(18, 6) NOT NULL,
    doviz_satis NUMERIC(18, 6) NOT NULL,
    efektif_alis NUMERIC(18, 6) NOT NULL,
    efektif_satis NUMERIC(18, 6) NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_fin_tcmb_fx_date_curr
    ON fin_tcmb_fx_rates (rate_date, currency_code)
    WHERE deleted_at IS NULL;

-- 2. Unlimited Split Folio Windows per Reservation
CREATE TABLE fin_folio_windows (
    folio_window_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES crs_reservations(reservation_id),
    window_number INTEGER NOT NULL CHECK (window_number >= 1), -- 1, 2, 3, 4... N
    window_title VARCHAR(128) NOT NULL, -- e.g., 'W1: ETS Tur Master Package', 'W2: Guest Personal Extras'
    payer_master_account_id UUID NOT NULL, -- Links to Guest, Agency, Corporate, or Timeshare Owner Cari
    billing_profile_type VARCHAR(32) NOT NULL CHECK (
        billing_profile_type IN ('AGENCY_AR_LEDGER', 'CORPORATE_MASTER', 'GUEST_PERSONAL', 'TIMESHARE_OWNER_LEDGER', 'CO_GUEST_SPLIT')
    ),
    window_currency VARCHAR(3) NOT NULL DEFAULT 'TRY',
    window_status VARCHAR(32) NOT NULL DEFAULT 'OPEN' CHECK (window_status IN ('OPEN', 'LOCKED_FOR_CHECKOUT', 'SETTLED_CLOSED')),
    gate_forwarder_tx_id UUID, -- Populated when forwarded to Logo/Mikro (Rule 6)
    closed_at TIMESTAMPTZ,
    closed_by_user_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_fin_folio_res_win_num
    ON fin_folio_windows (reservation_id, window_number)
    WHERE deleted_at IS NULL;

-- 3. Automated Charge Routing Rules per Reservation
CREATE TABLE fin_charge_routing_rules (
    routing_rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES crs_reservations(reservation_id),
    priority_order INTEGER NOT NULL DEFAULT 100,
    source_guest_id UUID, -- Nullable: if set, matches charges by a specific co-guest's RFID wristband
    revenue_center_pattern VARCHAR(64) NOT NULL, -- e.g., 'ROOM_*', 'BOARD_*', 'SPA_*', 'UTILITY_*'
    target_folio_window_id UUID NOT NULL REFERENCES fin_folio_windows(folio_window_id),
    daily_cap_try NUMERIC(18, 4), -- Optional daily allowance cap before overflowing to fallback window
    overflow_folio_window_id UUID REFERENCES fin_folio_windows(folio_window_id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

-- 4. Immutable Folio Line-Item Postings (Temporal Snapshot Compliant - Rule 1 & Rule 6)
CREATE TABLE fin_folio_postings (
    posting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_window_id UUID NOT NULL REFERENCES fin_folio_windows(folio_window_id),
    business_date DATE NOT NULL,
    posting_type VARCHAR(32) NOT NULL CHECK (
        posting_type IN ('CHARGE', 'TAX_ACCRUAL', 'PAYMENT', 'DEPOSIT_APPLICATION', 'WINDOW_TRANSFER_IN', 'WINDOW_TRANSFER_OUT', 'VOID_REVERSAL', 'FX_VARIANCE')
    ),
    revenue_center_code VARCHAR(32) NOT NULL, -- 'ACCOMMODATION', 'REST_MAIN_BUFFET', 'THERMAL_SPA', 'MINIBAR', 'UTILITY_ELEC'
    transaction_code VARCHAR(32) NOT NULL,
    description TEXT NOT NULL,
    original_currency VARCHAR(3) NOT NULL,
    original_gross_amount NUMERIC(18, 4) NOT NULL,
    locked_fx_rate NUMERIC(18, 6) NOT NULL DEFAULT 1.000000,
    -- Hard Immutable TRY Snapshots (Never recalculated on read - Rule 1)
    net_amount_try_snapshot NUMERIC(18, 4) NOT NULL,
    kdv_rate_pct_snapshot NUMERIC(6, 4) NOT NULL,
    kdv_amount_try_snapshot NUMERIC(18, 4) NOT NULL,
    konaklama_tax_rate_pct_snapshot NUMERIC(6, 4) NOT NULL DEFAULT 0.0000,
    konaklama_tax_try_snapshot NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    gross_amount_try_snapshot NUMERIC(18, 4) NOT NULL,
    -- Timeshare Rental Pool Waterfall Snapshot (Populated if unit is RENTAL_POOL_CONSIGNED)
    rental_pool_owner_share_try_snapshot NUMERIC(18, 4) DEFAULT 0.0000,
    rental_pool_resort_fee_try_snapshot NUMERIC(18, 4) DEFAULT 0.0000,
    l4_formula_version_id UUID, -- Audit trail to exact L4 parameter version used
    parent_posting_id UUID REFERENCES fin_folio_postings(posting_id), -- Links splits, transfers & voids
    night_audit_run_id UUID,
    posted_by_user_id UUID NOT NULL,
    approved_by_l2_user_id UUID, -- Required for Voids / Manual Rebates
    posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_fin_postings_window_date
    ON fin_folio_postings (folio_window_id, business_date)
    WHERE deleted_at IS NULL;
```

---

## 4. Front Desk Check-In/Out Hardware, KVKK Consent, ANPR Gate & Guest Experience Hub

### 4.1 Passport / TCKK OCR, Master Data Hygiene & KVKK Tablet Consent Flow

During Friday/Sunday mass timeshare turnovers or peak hotel arrivals, front-desk check-in latency must be kept under **45 seconds per family**. Panoptesh accomplishes this via its **Agnostic Hardware Adapter Layer (Rule 5)** coupled with **Master Identity Hygiene (Rule 7)**:

```mermaid
sequenceDiagram
    autonumber
    participant Gate as Main Gate ANPR Camera
    participant Bus as Local Hardware Event Bus
    participant Desk as Front Desk Workstation & OCR Scanner
    participant PMS as Panoptesh Core (Identity & CRS)
    participant Pad as Countertop KVKK Tablet
    participant RFID as RFID Key/Wristband Encoder
    participant KBS as EGM / Jandarma AKBS Gateway

    Gate->>Bus: Vehicle Plate Detected (34 NRV 2026)
    Bus->>PMS: Lookup Active Reservation / Deeded Owner Plate
    PMS-->>Gate: Match Found (VIP Deeded Owner / Confirmed Guest) -> Open Barrier
    PMS-->>Desk: Push Real-Time Arrival Toast ("Mr. Yılmaz at Main Gate - Unit B-204 Ready")
    Note over Desk,KBS: Fast-Track Counter Check-In (< 45 Seconds)
    Desk->>PMS: Scan TCKK / Passport on Optical MRZ + NFC Chip Reader
    PMS->>PMS: Rule 7 Deduplication & Exact Child Age Verification
    PMS->>Pad: Render Digital Registration Card (Konaklama Belgesi) + Contact Hygiene Prompt
    Pad->>Pad: Guest Verifies Stale Phone/Email & Signs KVKK Explicit Consent (Biometric Stylus)
    Pad-->>PMS: Store Encrypted Vector Signature + Immutable PDF/A Hash
    PMS->>RFID: Batch Encode 4x Ultralight C / DESFire EV3 Thermal Wristbands (Room + Board + Pool)
    PMS->>KBS: Dispatch Law No. 1774 XML/SOAP Check-In Payload (< 5s SLA)
```

#### Step-by-Step Hardware & Legal Workflow
1. **Optical MRZ + ICAO 9303 NFC Chip Reading:**
   * When a guest places their Turkish Republic ID Card (*TC Kimlik Kartı - TCKK*) or international passport onto the desktop scanner (e.g., Desko, Thales/Gemalto, Regula via the local WebSocket Hardware Bridge), the adapter extracts `tckn`, `passport_no`, `first_name`, `last_name`, `birth_date`, `nationality`, and `document_expiry` in $< 800\text{ ms}$.
   * **Rule 7 Hygiene & Child Bracket Verification:** The system resolves the guest's `master_account_id`, flags any `STALE_SUSPECT` mobile number or email for immediate verification on the tablet, and cross-checks every child's legal `birth_date` against the reservation's priced age brackets.
2. **Countertop Tablet KVKK Explicit Consent (*Aydınlatma Metni & Açık Rıza*) & Digital Registration Card (*Konaklama Belgesi*):**
   * The receptionist triggers the countertop guest-facing tablet (iPad / Android kiosk mode).
   * The tablet displays the legally mandated statutory Registration Card (*Konaklama Belgesi*), the pre-arrival verified contact details, and granular checkboxes for **6698 sayılı KVKK**:
     * **Mandatory Statutory Processing Notice (*Aydınlatma Metni*):** Acknowledges legal obligation processing (Law No. 1774 KBS & VUK tax retention).
     * **Granular Explicit Consent (*Açık Rıza & İYS Ticari Elektronik İleti Onayı*):** Separate, non-pre-checked opt-in toggles for SMS/Email/WhatsApp promotional campaigns and thermal health/wellness preference profiling, synchronized bi-directionally with Turkey's national **İYS (*İleti Yönetim Sistemi*)** registry.
   * The guest signs with a capacitive/biometric stylus (capturing pressure, velocity, and stroke vector coordinates), generating an immutable, timestamped PDF/A document sealed in object storage.

---

### 4.2 Vehicle License Plate Recognition (ANPR / *Plaka Tanıma Sistemi*) at Resort Gates

Narven Termal Kasaba spans a vast forested campus with controlled security perimeters. The **ANPR Gate Integration Engine** links physical security barriers directly to the Hybrid Inventory and Deeded Registry engines:

1. **Multi-Source Plate Registry:** Vehicle license plates (`34 ABC 123`) are captured from:
   * **Deeded Owner Profiles:** Permanent household vehicles registered in the Owner Portal (up to the L4 parameter `timeshare.max_registered_vehicles_per_deed`).
   * **Pre-Arrival Online Check-In (Rule 11):** Transient guests and owners confirming their stay enter their plate number when purchasing early-bird meal/thermal packages.
   * **MICE / Tour Bus Manifests:** Tour operator bus plates (`06 TUR 889`) registered on the group master block.
2. **Edge Barrier Evaluation Matrix:**
   * **Active In-House or Arriving Today (`check_in_date = TODAY`):** Barrier opens automatically in $< 400\text{ ms}$; edge LED signboard displays a personalized welcome (`HOŞ GELDİNİZ SN. YILMAZ - RESEPSİYON C BLOK`); receptionist and Bellboy / VIP Relations tablets receive an instant arrival notification with estimated 2-minute driveway ETA.
   * **Deeded Owner Out-of-Period (*Dönem Dışı Tapulu Malik*):** If a deeded owner arrives outside their confirmed week without a reservation, the system checks L4 day-use facility rules (`timeshare.owner_day_use_gate_policy`), alerts Security & Member Relations on the tablet, and optionally grants day-pass parking access if their `Yıldat` account has zero overdue delinquency.
   * **Checked-Out Departure Verification:** At the exit gate, ANPR verifies that the vehicle's linked reservation has `window_status = SETTLED_CLOSED` across all personal folio windows before lifting the exit barrier.

---

### 4.3 Group / MICE & Bus Tour Fast-Track Operations

When a 45-person tour bus (e.g., ETS Tur Thermal Cultural Tour) or a 200-delegate corporate MICE group arrives simultaneously, individual counter check-in is unacceptable. Panoptesh provides a **3-Stage Group Fast-Track Pipeline**:

1. **Automated Rooming List Ingestion & Pre-Validation:**
   * Group coordinators upload Excel/CSV manifests or sync via B2B Tour Operator API at $T-48\text{ hours}$.
   * The engine batch-validates TCKN checksums (11-digit algorithmic modulo check), runs the Tape Chart Proximity Solver to cluster the group into contiguous block/floor rooms, and flags any missing birthdates or invalid IDs back to the tour guide before the bus reaches Bolu.
2. **Batch RFID Key & Wristband Encoding Station:**
   * A dedicated Group Dispatcher queue feeds a bulk hopper/stacker RFID encoder (or rapid sequential desk encoder).
   * Each wristband/keycard is pre-encoded in a single 3-second pass with:
     * **Door Lock Payload:** Encrypted sector for the assigned room (`unit_code`) valid from `check_in_date` to `check_out_date`.
     * **Turnstile Entitlement Bitmask (Rule 13):** Grants access to the group's exact board meals (e.g., Breakfast + Dinner Buffet + Thermal Pools) and blocks unauthorized zones.
     * **POS Charge Privilege Flag:** Configured according to the group's Master Routing Rule (e.g., `CASH_ONLY_WRISTBAND` if guests have not left a personal credit card deposit, or `POST_TO_WINDOW_2` if pre-authorized).
3. **Bellboy Digital Luggage Tag & Delivery SLA Tracking:**
   * Bellboys scan a QR code on the Group Master Manifest via mobile terminal, printing/attaching barcode/NFC luggage tags linked to each `reservation_id`.
   * Scanning the luggage tag upon departure from the lobby (`LUGGAGE_DISPATCHED`) and scanning the room door NFC tag upon drop-off (`LUGGAGE_DELIVERED`) logs exact delivery timestamps. Any bag remaining in `LUGGAGE_DISPATCHED` beyond the L4 parameter `frontoffice.luggage_delivery_sla_minutes` triggers an automated escalation alert on the Front Office Manager's Kanban board (Rule 8 & Rule 9).

---

### 4.4 PostgreSQL DDL: KVKK Consents, ANPR Vehicle Gate Logs & Group Luggage Tracking

```sql
-- 1. Digital Registration Card & KVKK / IYS Consent Ledger
CREATE TABLE fo_kvkk_registration_consents (
    consent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES crs_reservations(reservation_id),
    guest_master_id UUID NOT NULL,
    document_type VARCHAR(32) NOT NULL CHECK (document_type IN ('TCKK_ID', 'PASSPORT', 'TEMP_ID_DOC')),
    ocr_verification_method VARCHAR(32) NOT NULL CHECK (ocr_verification_method IN ('MRZ_PLUS_NFC_CHIP', 'OPTICAL_MRZ_ONLY', 'MANUAL_L2_OVERRIDE')),
    aydinlatma_metni_version VARCHAR(32) NOT NULL, -- e.g., 'KVKK-AYD-2026-V3'
    explicit_marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
    explicit_health_thermal_consent BOOLEAN NOT NULL DEFAULT FALSE,
    iys_sync_transaction_id VARCHAR(128), -- National İleti Yönetim Sistemi receipt ID
    biometric_signature_hash VARCHAR(64) NOT NULL, -- SHA-256 of stylus stroke vector + PDF/A
    signed_pdf_storage_uri TEXT NOT NULL,
    tablet_device_id VARCHAR(64) NOT NULL,
    signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_fo_kvkk_res_guest
    ON fo_kvkk_registration_consents (reservation_id, guest_master_id)
    WHERE deleted_at IS NULL;

-- 2. Vehicle Registry & ANPR Gate Access Event Log
CREATE TABLE fo_anpr_vehicle_events (
    anpr_event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    normalized_plate_number VARCHAR(24) NOT NULL, -- Uppercase, stripped whitespace: '34NRV2026'
    gate_camera_code VARCHAR(32) NOT NULL, -- 'MAIN_GATE_IN_1', 'MAIN_GATE_OUT_1', 'VIP_VILLA_GATE'
    direction VARCHAR(8) NOT NULL CHECK (direction IN ('ENTRY', 'EXIT')),
    matched_reservation_id UUID REFERENCES crs_reservations(reservation_id),
    matched_deed_share_id UUID,
    matched_master_account_id UUID,
    ocr_confidence_pct NUMERIC(5, 2) NOT NULL,
    barrier_action VARCHAR(32) NOT NULL CHECK (
        barrier_action IN ('AUTO_OPENED_GUEST', 'AUTO_OPENED_OWNER', 'AUTO_OPENED_TOUR_BUS', 'HELD_UNPAID_FOLIO', 'HELD_UNRECOGNIZED_SECURITY_CHECK')
    ),
    security_override_user_id UUID,
    snapshot_image_uri TEXT NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE INDEX idx_fo_anpr_plate_detected
    ON fo_anpr_vehicle_events (normalized_plate_number, detected_at DESC)
    WHERE deleted_at IS NULL;

-- 3. Bellboy Luggage Tag & Group Fast-Track Delivery SLA Ledger
CREATE TABLE fo_luggage_tracking (
    luggage_tag_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag_barcode VARCHAR(32) NOT NULL,
    reservation_id UUID NOT NULL REFERENCES crs_reservations(reservation_id),
    group_block_id UUID,
    piece_count INTEGER NOT NULL DEFAULT 1 CHECK (piece_count >= 1),
    current_stage VARCHAR(32) NOT NULL CHECK (
        current_stage IN ('TAGGED_AT_BUS_OR_CURB', 'STORED_IN_LUGGAGE_ROOM', 'DISPATCHED_WITH_BELLBOY', 'DELIVERED_TO_UNIT', 'COLLECTED_FOR_DEPARTURE', 'LOADED_TO_VEHICLE')
    ),
    assigned_bellboy_user_id UUID,
    dispatched_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    room_nfc_verification_hash VARCHAR(64), -- Proves physical drop-off at the unit door
    sla_breach_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Universal Soft-Delete Columns (Rule 3)
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_fo_luggage_tag_barcode
    ON fo_luggage_tracking (tag_barcode)
    WHERE deleted_at IS NULL;
```

---

## 5. 4-Tier RBAC Authorization & L4 Constant Panel Governance Matrix

In strict compliance with **Rule 1 (Zero Hardcoded Constants)** and **Rule 2 (4-Tier RBAC)**, all operational thresholds, cutoffs, pricing brackets, and override permissions across the CRS, Folio, and Front Desk engines are governed as follows:

| Parameter / Action | L4 Constant Panel Key (`sys_calculation_parameters`) | L1 (Reception / Cashier / Bellboy) | L2 (Front Office Mgr / Night Manager) | L3 (GM / CFO / Finance Director) | L4 (Super Admin) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Child Age Pricing Brackets** | `pricing.child_age_matrix_<channel>` | Execute / View Only | Propose Update (Rule 10) | Review & Approve | Commit to AST Registry |
| **Child Age OCR Discrepancy Override** | `frontoffice.child_age_waiver_limit_try` | Collect Rate Diff Only | Waive up to L4 Cap | Unlimited Waiver | Configure Cap & Audit |
| **Channel Safety Buffer (Stop-Sell)** | `crs.channel_safety_buffer_threshold` | No Access | Adjust Daily CTA/CTD | Approve Block Allotments | Configure Global Threshold |
| **Lock-Off Unit Mode Split/Merge** | `inventory.lockoff_turnover_buffer_mins` | Execute Assigned Checklist | Authorize Mode Switch | View Utilization BI | Configure DAG Topology |
| **Folio Void / Rebate / Split** | `cashier.l1_max_adjustment_try` | Split / Transfer Windows | Approve Void & Rebate | Approve Post-Closure Credit | Audit & Soft-Delete Revert |
| **FX Cash Exchange Spread** | `fx.cash_exchange_spread_pct` | Collect Multi-FX Payment | Override Locked Contract FX | Approve Corporate FX Peg | Configure TCMB Feed & Spread |
| **Bellboy Luggage SLA Alert** | `frontoffice.luggage_delivery_sla_minutes` | Scan Tag & Deliver | Reassign / Resolve Breach | View God-View Latency (Rule 9) | Configure SLA Timer |
| **ANPR Exit Gate Unpaid Hold** | `security.anpr_exit_folio_tolerance_try` | Settle Folio at Desk | Issue Gate Override Pass | Audit Security Overrides | Configure Tolerance & Rules |
