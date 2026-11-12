# Strategic Functional & Technical Specification: MICE, Banquet & Event Management (S&C) + Turkish Tour Operator & B2B Contracting Engine

**Document Reference:** `SPEC-PANOPTESH-MICE-B2B-011`  
**Classification:** Core Functional & Enterprise Architecture Specification  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — Congress Center, Ballrooms, Corporate Dealer Retreats, Weddings & Domestic/Global Tour Operator Contracts  
**Competitive Benchmarks:** Oracle OPERA Cloud Sales & Event Management, Amadeus Delphi.fdc, Sedna PMS / AmonRa Cloud Kontrat & Aksiyon Engine, ElektraWeb Banket & Acente Modülü

---

## 1. Executive Overview & Domain Scope

Large Turkish thermal resorts and hybrid hospitality estates like **Narven Termal Kasaba** rely on two massive B2B commercial pillars outside transient retail bookings and timeshare usage:
1. **MICE, Congress, Corporate Retreats, Dealer Meetings (*Bayi Toplantıları*), Government Seminars & Weddings:** Narven operates multi-purpose, divisible congress and meeting halls alongside banquet venues (*Nar Restoran*, *Kızılcık Restoran*, outdoor forest/lakeside event zones). These require visual **Function Space Diaries**, **Combinable/Divisible Hall Topologies**, **Banquet Event Orders (BEO / *Banket Organizasyon Fişi*)**, **Day Delegate Packages (DDP)**, **AV Equipment & Setup Resource Scheduling**, and **Group Room Block Wash & Pickup Management**.
2. **Turkish Tour Operator & B2B Agency Contracting (*Acente Kontrat ve Aksiyon Motoru*):** In the Turkish hospitality market (working with ETS Tur, Jolly Tur, Setur, Tatilbudur, Otelz, Coral/Odeon, TUI, Anex), resort contracts are governed by intricate multi-layered calculation sheets (*Kontrat Tablosu*) featuring **Early Booking tiers (*Erken Rezervasyon EB1/EB2/EB3*)**, **Free-Night Actions (*7 Kal 6 Öde / 14 Kal 12 Öde*)**, **Long-Stay / Senior / Honeymoon / Repeat Guest combinability matrices**, **Allotment vs. Guarantee (Commitment) blocks**, **Kick-Back / Volume Override rebates**, and **Tour Leader / Bus Driver complimentary (*Free*) policies**.

This specification defines every screen, functional toggle, calculation formula, workflow, report, and PostgreSQL schema required to surpass Oracle OPERA S&C, Delphi, Sedna, AmonRa, and ElektraWeb.

```mermaid
graph TB
    subgraph B2B_Contract_Engine["Turkish Tour Operator & B2B Contracting Engine (Sedna/AmonRa Superset)"]
        ContractSheet[Master Season Contract Sheet<br/>Periods, Room/Board Matrix, Markets]
        Allotment[Allotment, Guarantee & Commitment Ledger<br/>Release Cutoffs & Back-to-Back Chains]
        EBEngine[Early Booking Tier Engine<br/>EB1 / EB2 / EB3 Booking-Window Matrix]
        ActionMatrix[Special Offers & Action Matrix<br/>Stay X Pay Y, Day-Selection Rules, Combinability]
        Kickback[Annual Turnover Kick-Back & Override Rebate Ledger]
        B2BPortal[Agency Extranet & TÜRSAB / XML B2B Portal]
    end

    subgraph MICE_Banquet_Suite["MICE, Congress, Wedding & Banquet Suite (OPERA S&C / Delphi Superset)"]
        FuncDiary[Interactive Function Space Diary<br/>Combinable Halls, Setup Styles, Turnaround Buffers]
        GroupBlock[Group Sleeping Room Block<br/>Elastic/Shoulder Dates, Wash Curves, Rooming List]
        BEOManager[BEO Generator & Revision Engine<br/>Culinary, Setup, AV, Security & Billing Instructions]
        DDPEngine[Day Delegate & Wedding Package Unbundler<br/>Room Rental + Coffee Breaks + Gala + AV]
        AVInventory[AV, Staging & Banquet Equipment Scheduler]
    end

    subgraph Core_PMS_Integration["Panoptesh Core Execution & Accounting"]
        L4AST[L4 AST Calculation Engine<br/>Zero Hardcoded Rates & Tax-Event Rules]
        MultiFolio[Multi-Window Master & Split Folios<br/>W1: Master Agency/Company, W2: Delegate Extras]
        WMS_KDS[WMS Banquet Batch Production & KDS]
        GateFwd[Logo / Mikro ERP Gate Forwarder]
    end

    ContractSheet --> L4AST
    Allotment --> GroupBlock
    EBEngine --> L4AST
    ActionMatrix --> L4AST
    Kickback --> GateFwd
    B2BPortal --> Allotment

    FuncDiary --> BEOManager
    GroupBlock --> MultiFolio
    BEOManager --> WMS_KDS
    DDPEngine --> MultiFolio
    AVInventory --> BEOManager
    MultiFolio --> GateFwd
```

---

## 2. MICE, Congress, Banquet & Wedding Management Suite (Sales & Catering)

### 2.1 Function Space Topology & Combinable/Divisible Halls (*Bölünebilir Salonlar*)
Just as physical apartments can be lock-offs (Rule 15), conference centers feature movable acoustic partition walls (*hareketli ses yalıtımlı bölme duvarlar*):
* **Composite Space DAG:**
  * Example: `Grand Narven Ballroom (600 pax)` = `Hall A (250 pax)` + `Hall B (200 pax)` + `Hall C (150 pax)` + `Pre-Function Foyer (400 pax)`.
  * Sub-combination support: `Hall A+B (450 pax)` or `Hall B+C (350 pax)`.
  * **Bidirectional GiST Shadow Locking:** Booking `Hall A` from `09:00–17:00` automatically places a `SPACE_CHILD_SHADOW` on `Grand Ballroom` and `Hall A+B`, while leaving `Hall C` and `Hall B` bookable independently.
* **Setup Style Capacity & Turnaround Matrix:**
  Every function space stores distinct capacity ceilings, minimum setup minutes, and minimum teardown minutes per layout style (parameterized in L4):
  * `THEATER` (*Sinema Düzeni*) — Max density, minimal table setup time.
  * `CLASSROOM` (*Sınıf Düzeni*) — Power strips per row, water/notepad setup.
  * `BANQUET_ROUND_10` (*Yuvarlak Masa Gala Düzeni - 10'luk*) — Full linen, cutlery, centerpiece setup.
  * `BANQUET_ROUND_8` (*Yuvarlak Masa - 8'lik*).
  * `U_SHAPE` (*U Masa Düzeni*) — Executive board/training setup.
  * `BOARDROOM` (*Tek Masa Toplantı Düzeni*).
  * `COCKTAIL_PROLONGEE` (*Kokteyl / Bistro Düzeni*).
  * `CABARET` (*Hilal / Yarım Ay Düzeni* — stage-facing rounds with 6–7 seats so no guest has their back to the speaker).
  * `EXHIBITION_BOOTHS` (*Fuar / Stand Düzeni* — tracked by $m^2$ booth grid and power/LAN drops).
* **Setup Transition Buffer Solver:**
  If `Hall A` is booked for a `CLASSROOM` seminar ending at `17:00` and a `BANQUET_ROUND_10` Gala Dinner starting at `19:30`, the system looks up the transition matrix (`CLASSROOM -> BANQUET_ROUND_10 = 120 mins`), inserts a mandatory `SETUP_TURNOVER` block from `17:00–19:00`, and dispatches a Banquet Setup Crew work order to the Housekeeping/Banquet Kanban board.
* **Noise & Adjacency Conflict Warnings:**
  Spaces share acoustic adjacency metadata. Attempting to book a `LOUD_EVENT` (e.g., Wedding with live orchestra or DJ in `Hall A`) next to a `QUIET_REQUIRED` event (e.g., Medical Board Exam or Yoga Retreat in `Hall B`) triggers an immediate L2 warning before confirmation.

### 2.2 The Interactive Function Space Diary (Screen & UX Features)
Modeled on the best capabilities of **Amadeus Delphi** and **Oracle OPERA Cloud Function Diary**:
1. **Multi-Resolution Timeline Views:** Hour-by-hour (15-minute snap grid), Day, 7-Day, 14-Day, Monthly, and Quarterly views.
2. **Color-Coded Booking Lifecycle States:**
   * `PROSPECT / INQUIRY` (*Ön Talep* — non-deducting soft hold, auto-expires in L4-configured hours).
   * `TENTATIVE_OPTION_1` (*1. Opsiyon* — deducts space inventory, holds until `option_expiry_date`).
   * `TENTATIVE_OPTION_2` (*2. Opsiyon / Yedek Talep* — queued waitlist behind Option 1; if Option 1 is not signed by deadline, coordinator gets a 1-click "Challenge Option 1 or Promote Option 2" action).
   * `DEFINITE_CONTRACTED` (*Kesinleşmiş / Sözleşmeli* — contract signed, deposit schedule active).
   * `IN_HOUSE_LIVE` (*Operasyonda*).
   * `ACTUALIZED_COMPLETED` (*Gerçekleşmiş* — final actual pax count locked, charges posted to Master Folio).
   * `LOST / TURNDOWN / CANCELLED` (*İptal / Kaybedilen İş* — requires structured reason code: `PRICE_TOO_HIGH`, `SPACE_UNAVAILABLE`, `ROOMS_UNAVAILABLE`, `COMPETITOR_WON`, `CLIENT_POSTPONED`).
3. **Simultaneous Sleeping Room + Function Space Split-Pane View:**
   While dragging an event across the Function Diary, a synchronized bottom drawer displays transient and timeshare rental-pool sleeping room availability for those exact dates, plus group displacement impact from the RMS engine.
4. **"Do Not Move" (DNM) Pinning:**
   If a client contractually locks a specific hall (e.g., *Akşemseddin Kongre Salonu*), the coordinator toggles `is_space_locked = TRUE` so automated space optimization cannot reassign the event to another room.

### 2.3 Banquet Event Order (BEO / *Banket Organizasyon Fişi*) & Revision Diff Engine
The **BEO** is the operational bible linking Sales, Kitchen, Banquet Service, Technical/AV, Housekeeping, Security, and Accounting:
* **Structured BEO Sections:**
  1. **Header & Contacts:** Event name, company/agency, on-site decision maker (*Organizasyon Sorumlusu*) name & mobile phone, sales manager, banquet captain assigned.
  2. **Attendance Guarantee Lifecycle (`Expected -> Guaranteed -> Set -> Actual`):**
     * `expected_pax` (*Tahmini Kişi Sayısı* — initial forecast).
     * `guaranteed_pax` (*Garanti Kişi Sayısı* — binding minimum billing floor locked at $T-72\text{h}$ or L4 contract cutoff; billing is `MAX(guaranteed_pax, actual_pax)`).
     * `over_set_pax` (*Kuver Fazlası* — e.g., prepare +5% extra place settings/chairs above guaranteed pax).
     * `actual_pax` (*Gerçekleşen Kişi Sayısı* — signed off by Banquet Captain and client representative on tablet at event close).
  3. **Chronological Event Agenda:** Minute-by-minute schedule (e.g., `08:30 Welcome Coffee`, `09:00 Plenary Session`, `10:45 Morning Coffee Break`, `12:30 Open-Buffet Lunch at Nar Restoran`, `15:30 Afternoon Tea & Bolu Walnut Pastry Break`, `19:30 Gala Dinner`).
  4. **Culinary & Menu Breakdown (Linked to WMS Recipes & Allergens):**
     * Each menu course links directly to `wms_recipes` (for automatic raw-ingredient requisition and theoretical food cost calculation) and lists mandatory allergen badges (Gluten, Dairy, Nuts, Pork-Free/Halal, Vegan).
     * Special meal counts (*Özel Menü Kırılımı*: e.g., 285 Standard Beef, 10 Vegetarian, 3 Celiac Gluten-Free, 2 Nut-Allergy).
  5. **Room Setup, Signage & Decor:** Floorplan diagram attachment, podium location, head table (*Protokol Masası*) seating chart, digital door signage text (*Salon Kapı Ekranı Metni* — automatically pushed to outside-the-door LCD signage tablets!), floral/candle colors.
  6. **Technical & AV Equipment Checklist:** Wireless lapel mics, handheld mics, simultaneous translation booths (*Simultane Tercüme Kabini*), LED wall resolution, projector lumens, laser pointer, dedicated VLAN/SSID bandwidth allocation, 3-phase power drops.
* **BEO Version Control & Redline Diff Distribution:**
  * Once a BEO is marked `DISTRIBUTED` (`v1`), any subsequent edit (e.g., changing Guaranteed Pax from 200 to 240, or moving Coffee Break from 10:30 to 11:00) creates `v2` and pushes a **highlighted red/green diff alert** directly to the Executive Chef's KDS tablet, Banquet Captain's mobile app, and AV Technician's Kanban board, requiring read-receipt acknowledgment.

### 2.4 Day Delegate Packages (DDP), Wedding Packages & Revenue Unbundling
Following **Rule 13 (Universal Composite Unbundling)** and **Rule 1-A (Tax Accuracy)**:
* A **Daily Delegate Package (*Tam Gün Toplantı Paketi*)** sold at e.g. `1,800 TRY / pax` cannot be booked as a single opaque lump sum because components carry different KDV rates and belong to different departmental cost centers:
  * Meeting Room Rental (*Salon Kirası*) $\rightarrow$ 20% KDV (`BANQUET_SPACE_CC`).
  * Morning + Afternoon Coffee Breaks $\rightarrow$ 10% KDV (`BANQUET_FNB_CC`).
  * Open-Buffet Lunch $\rightarrow$ 10% KDV (`MAIN_RESTAURANT_CC`).
  * AV Equipment Bundle $\rightarrow$ 20% KDV (`TECH_AV_CC`).
* **The Unbundling Engine:** L4 defines the composite decomposition rules; the folio posts a single clean client-facing package line (`display_mode = 'PACKAGE_SUMMARY'`) if requested by the corporate client for commercial presentation, while generating the underlying statutory tax-split sub-lines for Logo/Mikro e-Fatura UBL-TR compliance.

### 2.5 Group Room Blocks, Wash Factor, Shoulder Dates & Tour Leader Comp Engine
* **Group Block Allocation Types:**
  * `DEFINITE_DEDUCT` (Hard block deducting immediately from `inv_category_day_ledger`).
  * `ELASTIC_WASH` (Deducts `contracted_rooms * expected_pickup_pct` based on historical wash curves while protecting actual picked-up rooms).
  * `NON_DEDUCT_INQUIRY` (Tracks inquiry demand on the tape chart header without blocking transient sales).
* **Shoulder Date Extension (*Ön/Arka Konaklama Uzatma*):**
  Allows group delegates arriving 1–2 days early or staying 1–2 days after the conference to book at the group contracted rate subject to L2 availability rules.
* **Automated Release / Cut-Off Schedule (*Opsiyon / Release Takvimi*):**
  Supports tiered release milestones (e.g., at $T-30\text{d}$ release 30% of unsold block; at $T-14\text{d}$ release 50%; at $T-7\text{d}$ release 100% of un-named rooms back to transient pool).
* **Tour Leader, Bus Driver & Speaker Complimentary (*Free*) Policy Calculator:**
  * Parameterized AST rules per group contract: e.g., *"1 Free Single Room per 20 paying adults, maximum 2 Free rooms per bus; Bus Driver free in Staff/Driver quarters on HB board"*.
  * Automatically re-evaluates during Night Audit based on **actual checked-in paying rooms**: if a group drops from 42 rooms to 35 rooms at check-in, the 2nd complimentary room automatically converts to a chargeable room on the Master Folio and alerts the Group Coordinator!

---

## 3. Turkish Tour Operator & B2B Contracting Engine (*Kontrat ve Aksiyon Motoru*)

Modeled to match and exceed **Sedna PMS**, **AmonRa Cloud**, and **ElektraWeb Acente Kontrat Modülü** for Turkish domestic and international tour operators:

### 3.1 Master Agency Contract Architecture (*Kontrat Tablosu*)
A single Tour Operator Contract encompasses:
1. **Market & Currency Scope:** Domestic (`TR_MARKET` in TRY), CIS/Russian (`CIS_MARKET` in EUR/USD), European (`EU_MARKET` in EUR), Middle East (`MENA_MARKET` in USD/EUR), with specific nationality applicability rules (preventing a cheaper UK-market B2B rate from being booked for a domestic guest via nationality validation at check-in!).
2. **Seasonal Period Grid (*Sezon Periyotları*):** Non-overlapping date ranges (`Low Season`, `Shoulder`, `Winter Thermal Peak`, `Sömestr`, `Ramazan Bayramı`, `Kurban Bayramı`, `Summer Forest Peak`) with distinct per-person (`PP` — Single, Double, Triple, Quad) or per-unit (`UNIT` — 1+1, 2+1, 3+1, Villa) base rates and board supplements.
3. **Allotment vs. Guarantee (Commitment) Accounting:**
   * `ALLOTMENT_RELEASE`: Agency has $N$ rooms per day with a $D$-day release period. Unsold rooms return to the resort at $T-D$.
   * `GUARANTEE_COMMITMENT` (*Garantili Kontrat*): Tour operator guarantees payment for $M$ rooms per night across the season regardless of occupancy (*Boş-Dolu Garantisi*). Night Audit posts `UNFILLED_GUARANTEE_REVENUE` to the Tour Operator Master Account if actual occupancy falls below $M$.
   * `BACK_TO_BACK_CHAIN` (*B2B Zincir Kontenjan*): 7-night or 14-night charter/bus chains where departing bus loads immediately match arriving bus loads on the same physical room block.

### 3.2 Early Booking (*Erken Rezervasyon - EB*) & Special Action (*Aksiyon*) Combinability Matrix
In Turkish resort contracting, up to 6 distinct discount types can overlap on a single reservation. Manual calculation causes massive agency billing disputes (*Fatura Mutabakat Farkları*). Panoptesh resolves this deterministically in the L4 AST Engine:

* **Supported Action Types:**
  1. **Tiered Early Booking (`EB_TIER`):** Evaluates `booking_created_at` against `eb_sale_window` AND `stay_date` against `eb_stay_window` (e.g., *Booked between Nov 1–Dec 31 for stays Apr 1–Oct 31 = 30% EB1; Booked Jan 1–Feb 28 = 20% EB2*). Includes **Retroactive EB Extension (*EB Uzatma*)** tracking: if the hotel grants ETS Tur a 10-day extension on EB1 (`EB1_EXT_1`), reservations booked in that window tag `applied_action_code = 'EB1_EXT_1'` for audit reconciliation.
  2. **Stay-Pay Free Nights (`STAY_X_PAY_Y`):** e.g., `7=6`, `14=12`, `5=4`. Configurable free-night deduction basis:
     * `CHEAPEST_NIGHT_FREE` (*En Ucuz Gün Ücretsiz*)
     * `LAST_NIGHT_FREE` (*Son Gün Ücretsiz*)
     * `FIRST_NIGHT_FREE` (*İlk Gün Ücretsiz*)
     * `AVERAGE_RATE_PRORATED` (*Ortalama Fiyattan Oransal İndirim* — preferred for even nightly revenue accruals).
  3. **Long-Stay Percentage Discount (`LONG_STAY_PCT`):** e.g., 10% off stays $\ge 10$ nights.
  4. **Demographic & Occasion Actions:** `HONEYMOON_DISCOUNT`, `SENIOR_60_PLUS_DISCOUNT` (verified via TCKK birth date at check-in), `HEALTH_WORKER_DISCOUNT`, `REPEAT_GUEST_LOYALTY`.
  5. **Day-of-Week / Midweek Thermal Promotions (`MIDWEEK_THERMAL_PROMO`):** e.g., *"Check-in Sunday or Monday for 4 nights $\rightarrow$ 15% off + 1 Free Aile Banyosu session"*.

* **Combinability & Stacking Order Algebra:**
  Every action defines:
  * `combinability_group` and an explicit compatibility matrix (`CAN_COMBINE_WITH[]` / `MUTUALLY_EXCLUSIVE_WITH[]`).
  * `application_method`:
    * `SEQUENTIAL_COMPOUND` (*Kümülatif / Çarpanlı İndirim*): $\text{Net} = \text{Base} \times (1 - d_1) \times (1 - d_2)$. (Standard in Turkish tour operator contracts: e.g., 20% EB + 10% Long Stay = $1 - (0.80 \times 0.90) = 28\%$ effective discount, NOT 30%!).
    * `ADDITIVE_ON_BASE` (*Baz Fiyat Üzerinden Toplam İndirim*): $\text{Net} = \text{Base} \times (1 - (d_1 + d_2))$.
  * `applies_to_board_supplements` (`BOOLEAN`): Whether the EB discount applies only to the base room/BB rate or also discounts the HB/FB supplement.
  * `applies_to_extra_bed_and_children` (`BOOLEAN`).

### 3.3 Agency Invoice Reconciliation (*Acente Fatura Mutabakatı*) & Kick-Back Ledger
* **Pre-Checkout Voucher vs. Folio Audit (*Voucher Kontrol Ekranı*):**
  Compares the Tour Operator's electronic voucher amount (`agency_voucher_expected_net`) against Panoptesh's calculated Contract Net amount. Any variance $> 0.01\text{ TRY}$ flags the reservation on the **Agency Discrepancy Queue** before check-out so the Contracting Manager can resolve whether an unannounced action extension or child age error occurred.
* **Season-End Volume Kick-Back / Override Rebate Engine (*Ciro Primi / Kick-Back*):**
  Tracks cumulative net room revenue produced by each agency across the fiscal year against bracketed targets (e.g., `10M TRY -> 2% Rebate`, `25M TRY -> 3.5% Rebate`, `50M TRY -> 5% Rebate`), accruing monthly rebate liability and generating credit-note (*Hizmet/Ciro Primi Faturası*) reconciliation statements for Logo/Mikro.

---

## 4. Production PostgreSQL DDL Schema (MICE & B2B Contracting)

```sql
-- =============================================================================
-- 1. FUNCTION SPACES, COMBINABLE HALL DAG & SETUP CAPACITIES
-- =============================================================================
CREATE TABLE mice_function_spaces (
    space_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    space_code VARCHAR(32) NOT NULL,
    space_name VARCHAR(128) NOT NULL,
    is_composite BOOLEAN NOT NULL DEFAULT FALSE,
    area_sqm NUMERIC(8,2) NOT NULL,
    ceiling_height_m NUMERIC(5,2),
    natural_daylight BOOLEAN NOT NULL DEFAULT FALSE,
    floor_level VARCHAR(32),
    default_hourly_rate NUMERIC(18,4) NOT NULL,
    default_daily_rate NUMERIC(18,4) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_mice_space_code
    ON mice_function_spaces (space_code) WHERE deleted_at IS NULL;

CREATE TABLE mice_space_hierarchy (
    parent_space_id UUID NOT NULL REFERENCES mice_function_spaces(space_id),
    child_space_id UUID NOT NULL REFERENCES mice_function_spaces(space_id),
    PRIMARY KEY (parent_space_id, child_space_id),
    CONSTRAINT chk_no_self_space CHECK (parent_space_id <> child_space_id)
);

CREATE TABLE mice_space_setup_styles (
    space_setup_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    space_id UUID NOT NULL REFERENCES mice_function_spaces(space_id),
    setup_style VARCHAR(32) NOT NULL CHECK (setup_style IN (
        'THEATER','CLASSROOM','BANQUET_ROUND_10','BANQUET_ROUND_8',
        'U_SHAPE','BOARDROOM','COCKTAIL','CABARET','EXHIBITION'
    )),
    max_capacity_pax INTEGER NOT NULL CHECK (max_capacity_pax > 0),
    min_setup_minutes INTEGER NOT NULL DEFAULT 60,
    min_teardown_minutes INTEGER NOT NULL DEFAULT 45,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_mice_space_setup
    ON mice_space_setup_styles (space_id, setup_style) WHERE deleted_at IS NULL;

-- =============================================================================
-- 2. BANQUET EVENTS, FUNCTION DIARY & BEO VERSIONING
-- =============================================================================
CREATE TABLE mice_banquet_events (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_number VARCHAR(32) NOT NULL,
    master_reservation_block_id UUID,
    organizer_account_id UUID NOT NULL,
    event_title VARCHAR(255) NOT NULL,
    event_type VARCHAR(32) NOT NULL CHECK (event_type IN (
        'CONGRESS','DEALER_MEETING','SEMINAR','WEDDING','GALA_DINNER',
        'COFFEE_BREAK','COCKTAIL','WORKSHOP','INTERNAL_MEETING'
    )),
    booking_status VARCHAR(24) NOT NULL CHECK (booking_status IN (
        'INQUIRY','TENTATIVE_OPT1','TENTATIVE_OPT2','DEFINITE',
        'IN_HOUSE','ACTUALIZED','CANCELLED','LOST_TURNDOWN'
    )),
    option_expires_at TIMESTAMPTZ,
    space_id UUID NOT NULL REFERENCES mice_function_spaces(space_id),
    setup_style VARCHAR(32) NOT NULL,
    is_space_locked_dnm BOOLEAN NOT NULL DEFAULT FALSE,
    noise_level VARCHAR(16) NOT NULL DEFAULT 'NORMAL' CHECK (noise_level IN ('QUIET_REQUIRED','NORMAL','LOUD_EVENT')),
    event_window TSTZRANGE NOT NULL,
    setup_buffer_window TSTZRANGE NOT NULL,
    expected_pax INTEGER NOT NULL,
    guaranteed_pax INTEGER,
    guaranteed_locked_at TIMESTAMPTZ,
    over_set_pax INTEGER NOT NULL DEFAULT 0,
    actual_pax INTEGER,
    door_signage_text VARCHAR(255),
    current_beo_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID,
    CONSTRAINT excl_mice_space_no_overlap EXCLUDE USING gist (
        space_id WITH =,
        setup_buffer_window WITH &&
    ) WHERE (deleted_at IS NULL AND booking_status IN ('TENTATIVE_OPT1','DEFINITE','IN_HOUSE'))
);

CREATE TABLE mice_beo_revisions (
    beo_revision_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES mice_banquet_events(event_id),
    version_number INTEGER NOT NULL,
    beo_snapshot_payload JSONB NOT NULL,
    diff_summary JSONB,
    distributed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    distributed_by UUID NOT NULL,
    client_signed_by VARCHAR(128),
    client_signature_uri TEXT,
    UNIQUE (event_id, version_number)
);

-- =============================================================================
-- 3. TURKISH TOUR OPERATOR CONTRACTS, EB TIERS & ACTION COMBINABILITY
-- =============================================================================
CREATE TABLE b2b_agency_contracts (
    contract_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_account_id UUID NOT NULL,
    contract_code VARCHAR(64) NOT NULL,
    season_name VARCHAR(128) NOT NULL,
    market_code VARCHAR(32) NOT NULL,
    allowed_nationality_codes TEXT[],
    contract_currency CHAR(3) NOT NULL DEFAULT 'TRY',
    allotment_mode VARCHAR(24) NOT NULL CHECK (allotment_mode IN (
        'ALLOTMENT_RELEASE','GUARANTEE_COMMITMENT','ON_REQUEST','BACK_TO_BACK'
    )),
    validity_daterange DATERANGE NOT NULL,
    free_tour_leader_pax_threshold INTEGER DEFAULT 20,
    max_free_rooms_per_group INTEGER DEFAULT 2,
    approval_status VARCHAR(24) NOT NULL DEFAULT 'DRAFT' CHECK (approval_status IN (
        'DRAFT','L2_PROPOSED','L3_APPROVED','L4_ACTIVE','EXPIRED'
    )),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE b2b_contract_actions (
    action_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL REFERENCES b2b_agency_contracts(contract_id),
    action_code VARCHAR(64) NOT NULL,
    action_kind VARCHAR(32) NOT NULL CHECK (action_kind IN (
        'EB_TIER','STAY_X_PAY_Y','LONG_STAY_PCT','HONEYMOON',
        'SENIOR_AGE','MIDWEEK_PROMO','CHILD_SPECIAL','RETRO_EB_EXTENSION'
    )),
    booking_window TSTZRANGE,
    stay_daterange DATERANGE NOT NULL,
    min_stay_nights INTEGER NOT NULL DEFAULT 1,
    discount_pct NUMERIC(8,4),
    stay_nights_x INTEGER,
    pay_nights_y INTEGER,
    free_night_basis VARCHAR(24) CHECK (free_night_basis IN (
        'CHEAPEST_NIGHT','LAST_NIGHT','FIRST_NIGHT','AVERAGE_PRORATED'
    )),
    stacking_order INTEGER NOT NULL DEFAULT 10,
    application_method VARCHAR(24) NOT NULL DEFAULT 'SEQUENTIAL_COMPOUND' CHECK (
        application_method IN ('SEQUENTIAL_COMPOUND','ADDITIVE_ON_BASE')
    ),
    combinable_action_ids UUID[],
    applies_to_board_supplement BOOLEAN NOT NULL DEFAULT TRUE,
    applies_to_extra_bed BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```
