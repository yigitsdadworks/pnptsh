# PANOPTESH HOSPITALITY, RESORT, WELLNESS & TIMESHARE ENTERPRISE OS
## Master Product, Modular Sub-Facility & Commercial SaaS/Edge Architecture Outline (v3.0 — Universal Multi-Tenant & Seat-Based Commercial Edition)
**Commercial Model:** Multi-Tenant B2B SaaS + Hybrid Edge Hospitality OS (Seat-Based + Concurrent Terminal + Add-On Sub-Facility Module Licensing)  
**Supported Property Archetypes:** Boutique & City Hotels • All-Inclusive Beach Resorts • Thermal & Medical Rehabilitation Resorts • Ski & Mountain Resorts • Deeded/Points Timeshare Villages • Mixed-Use Mega-Campuses (*Beta Validation Tenant #1: Narven Thermal Town*)  
**Earlier Chronological Draft & Research Archive:** [`llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md) & [`llm-notes/archive/`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive)

---

## How This Document Is Organized (Reader's Guide)

Panoptesh is a **universal, one-fits-all modular Hospitality & Resort Operating System** designed to be sold across domestic and international hospitality markets via **Seat-Based & Sub-Facility Subscription Licensing** (following initial beta testing at *Narven*). Nothing in the platform is hardcoded to a single property's brand names, venues, or geography:
* **Dynamic Sub-Facility Engine (`tenant_sub_facilities`):** Any hotel or resort can instantiate `0..N` custom-named sub-facilities—such as a *Day Spa*, *Medical FTR Clinic*, *Private Family Bath Suites*, *Kids Club*, *Adventure Park*, *Ski/Equipment Rental Room*, *Minimarket*, or *Leased Retail Arcade*—by selecting a **Sub-Facility Logic Archetype (`FACILITY_ARCHETYPE_ENUM`)** and toggling its operational rules.
* **Department-Aligned Structure:** Unrelated domains (such as *Housekeeping*, *Engineering/SCADA*, and *HR/Payroll*) are strictly separated into their own departmental chapters.

Every Departmental Chapter (**Chapters 2 through 19**) follows the exact same **6-part internal structure**:
1. **Department Mission, Roles & Configurable Scope:** Who works here and how the module scales from a 50-room boutique hotel to a 1,500-unit multi-facility resort.
2. **End-to-End Operational Workflows:** How daily operations flow step-by-step from trigger to completion.
3. **Complete Feature Set & Mathematical Formulas:** Every concrete sub-function, calculation, and algorithm.
4. **Statutory, Hardware & Red-Team Guardrails:** What the database/hardware physically blocks (`S0/S1` invariants).
5. **Department Screens, Buttons & Shortcuts:** The exact UI screens, buttons, and hardware peripherals used by this department.
6. **Numbered Feature Elimination Checklist (`[DEPT-F01..FXX]`):** Tagged by commercial tier (`CORE`, `ADD-ON PACK`, `OPTIONAL`) so features can be pruned or packaged easily.

### Master Table of Contents
* **PART I: UNIVERSAL PLATFORM FOUNDATION, SEAT LICENSING, COMPOSABLE SUB-FACILITIES & EXECUTIVE GOVERNANCE**
  * **Chapter 1:** Universal Product Vision, Seat-Based Commercial Licensing, Composable Sub-Facility Engine & The 21 Architectural Laws
  * **Chapter 2:** Executive Management (`God View`), Sub-Facility Builder, Zero-PII AI Copilot, Constant Panel & QMS/Inspection Readiness
* **PART II: COMMERCIAL, REVENUE, DISTRIBUTION & GUEST ACQUISITION DEPARTMENTS**
  * **Chapter 3:** Revenue Management (`RMS`), Open Pricing, `FPLOS` Hurdles & Child-Age AST Pricing Department
  * **Chapter 4:** Central Reservations (`CRS`), 2-Way OTA Channel Manager, Web Booking Engine (`IBE`) & Call Center (`CRO`)
  * **Chapter 5:** B2B Tour Operators, MICE, Regulated Congresses (*TİTCK / EFPIA*), High-Capacity Banquets/Weddings & Pro Sports Camps
* **PART III: HOTEL ACCOMMODATION & FRONT-OF-HOUSE GUEST OPERATIONS**
  * **Chapter 6:** Front Office, Reception, Lock-Off Inventory, 4-Window Cashiering, Bell Desk & Guest Relations (`GR`)
  * **Chapter 7:** Housekeeping (`HK`), Configurable Unit Inventory (*Demirbaş*) Audits & Industrial UHF-RFID Laundry Department
  * **Chapter 8:** Digital Guest & Owner Experience (White-Label Super-App PWA, Self-Service Kiosks & In-Room Smart TV `IPTV`)
* **PART IV: DEEDED TIMESHARE (*DEVREMÜLK*), VACATION CLUB & HOA (*SİTE YÖNETİMİ*) MODULE PACK**
  * **Chapter 9:** Timeshare & Fractional Sales, Statutory Cooling-Off (*Cayma*) Escrow, Promissory Note (*Senet*) Vault & Secondary Resale (`ROFR`)
  * **Chapter 10:** Member Services, Points/Exchange Club (`ClubPoints` / `RCI`) & Condominium/HOA Management (*Aidat*, Sub-Meters, Rental Pool & Legal Recovery)
* **PART V: COMPOSABLE WELLNESS, MEDICAL CLINIC & RECREATION SUB-FACILITY PACKS**
  * **Chapter 11:** Configurable Wellness, Thermal & Medical SPA Sub-Facilities (`Day Spa / Hammam`, `FTR Clinic`, `Private Family Suites`, `Infirmary`)
  * **Chapter 12:** Configurable Recreation, Family & Outdoor Activity Sub-Facilities (`Kids Club`, `Adventure Park`, `Equipment/Ski Rental`, `Excursions`, `Equestrian`, `Pet Hotel`)
* **PART VI: CULINARY, F&B POS, COMMERCIAL TENANT LEASING & SUPPLY CHAIN (`WMS`)**
  * **Chapter 13:** Front-of-House F&B Service, Multi-Concept Touch POS, Banquet, BLE Bar Control, Retail Minimarket & Third-Party Tenant Leasing
  * **Chapter 14:** Central Commissary Kitchen (`Cook-Chill` HACCP), Butchery (*Kasaphane*), Cost Control & Multi-Depot Warehouse (`WMS`)
* **PART VII: HUMAN RESOURCES, WORKFORCE LIFE-SUPPORT, FINANCE & ACCOUNTING**
  * **Chapter 15:** Human Resources (`HR`), Labor-Law Shift Rosters, Statutory Payroll (*Bordro* & Garnishments), Staff Dormitory (*Lojman*), Commuter Shuttles & Uniforms
  * **Chapter 16:** Finance, Dual-Ledger Accounting (`Local GAAP/THP <-> USALI 12th Ed.`), Fiscal E-Docs, Treasury, Investment Grants & CAPEX Subcontractor Billing
* **PART VIII: ENGINEERING, MODULAR SCADA, ENVIRONMENTAL, SECURITY & IT INFRASTRUCTURE**
  * **Chapter 17:** Technical Services (`CMMS`), Modular Utility/Pool/Geothermal SCADA, Smart Room (`GRMS`), Wastewater (`AAT`) & Hazardous Waste
  * **Chapter 18:** Campus Security, ANPR Gates, NFC Guard Patrols, Contractor Safety Gate, Hot-Work Fire Permits, Emergency Mustering & Vehicle Fleet
  * **Chapter 19:** Property IT, Micro-VLAN Cybersecurity, Statutory Wi-Fi WORM Logger & 48-Hour Offline Edge HA Cluster
* **PART IX: SYSTEM-WIDE CONSOLIDATED MATRICES, RED-TEAM GUARANTEES & MIGRATION PLAYBOOK**
  * **Chapter 20:** Consolidated 115-Screen Directory, Global Hotkey Grammar (`F1`–`F12`) & 20-Role RBAC Matrix
  * **Chapter 21:** Consolidated 255-Report Index & 15 Real-Time Reconciliation Materialized Views (`MV-01`..`MV-15`)
  * **Chapter 22:** Consolidated 165-Table Database Architecture (`150 PG OLTP + 15 ClickHouse OLAP`), Zero-PII Vault & 65 Webhooks
  * **Chapter 23:** Consolidated Red-Team Remediation Registry (`158 Fixes`), 40 Chaos Tests, 32 Nightly Invariants, 18 `HIL` Emulators & Legacy Migration Playbook

---

# PART I: UNIVERSAL PLATFORM FOUNDATION, SEAT LICENSING, COMPOSABLE SUB-FACILITIES & EXECUTIVE GOVERNANCE

## Chapter 1: Universal Product Vision, Seat-Based Commercial Licensing, Composable Sub-Facility Engine & The 21 Architectural Laws

### 1.1 Commercial Product Vision: One Platform Across Every Hospitality Archetype
Panoptesh is architected as a **universal, multi-tenant B2B Hospitality & Resort Enterprise Platform** that scales from a single 50-room boutique hotel to a 1,500-unit multi-facility resort town (*with Narven serving as Beta Testing Tenant #1*). Instead of hardcoding property-specific venues (such as a specific spa brand, adventure park, ski room, or market), Panoptesh separates **Core Platform Capabilities** from **Addable Sub-Facility Archetypes** and **Commercial Module Packs**:

1. **Seat-Based + Terminal + Module-Pack Subscription Licensing (`lic_tenant_subscriptions`):**
   * **Named Staff Seats (`Back-Office / Management`):** Per-seat monthly/annual subscription for Finance, HR, Revenue Management, Sales, Call Center (`CRO`), Cost Control, and Executive users (`with concurrent session enforcement and role-based seat pools`).
   * **Operational Terminal Seats (`Front-Line Devices`):** Per-terminal licensing for Reception Workstations, F&B Touch POS Registers, Kitchen Display Screens (`KDS`), Self-Check-In Kiosks, Gate Turnstile Controllers, and Maid/Waiter Handhelds.
   * **Add-On Commercial Module Packs (`Feature-Flagged per Tenant`):**
     * **`PACK-CORE-PMS`:** CRS, Channel Manager, Front Office, Housekeeping, Basic F&B POS, Dual-Ledger Finance (`USALI 12th Ed. + Local GAAP/THP`).
     * **`PACK-SPA-WELLNESS`:** 4D Spa/Hammam Scheduler, Private Suite Valve Automation, Smart Lockers (`+ optional Medical FTR Clinic & State Insurance/SGK add-on`).
     * **`PACK-RECREATION`:** Addable Recreation Sub-Facilities (`Kids Club Custody`, `Adventure/Zipline Park`, `Ski/Watersports Equipment Rental Room`, `Arcade`, `Excursions`, `Pet Hotel`).
     * **`PACK-TIMESHARE-HOA`:** Deeded/Points Fractional Sales, Cooling-Off Escrow, Promissory Note Vault, ClubPoints/RCI, Condominium HOA (*Aidat* & Sub-Meters), and Owner Rental Pool.
     * **`PACK-WMS-COMMISSARY`:** Multi-Depot FEFO Warehouse, Weighbridge, Carcass Butchery, and Central *Cook-Chill* Commissary Kitchen.
     * **`PACK-RETAIL-LEASING`:** First-Party Minimarket Scale POS + Third-Party Commercial Tenant Leasing (`Model A/B/C` Cashless Clearinghouse).
     * **`PACK-SCADA-BMS`:** Pool Chemistry SCADA, Smart Room `KNX/BACnet GRMS`, Geothermal/Boiler/Solar Plant SCADA, and Wastewater/ESG Telemetry.
     * **`PACK-CAPEX-CONSTRUCTION`:** Subcontractor Progress Billing (*Hakediş*), Retention/Bond Tracking, and 120-Point Unit Commissioning.

2. **The Composable Sub-Facility Engine (`tenant_sub_facilities` & `facility_logic_templates`):**
   * During tenant onboarding (or at any time via the No-Code Sub-Facility Builder in `EXEC-04`), a hotel/resort administrator can instantiate **any number of custom-named sub-facilities** by selecting a **Logic Template** and configuring its parameters:

| Sub-Facility Logic Template (`FACILITY_ARCHETYPE`) | What Any Property Can Create & Name (`0..N Instances`) | Configurable Logic Toggles & Rules | Example Beta Preset (*Narven*) |
| :--- | :--- | :--- | :--- |
| **`ARCHETYPE_SPA_WELLNESS`** | Hotel Day Spa, Rooftop Hammam, Thalasso Center, Thermal Balneotherapy Wing | `4D Resource Solver (Therapist×Cabin×Equip×Clean)`, `Gender-Segregated Schedule/Turnstiles`, `Smart Locker & Towel Quota` | *Ashvin Thermal & Wellness SPA* |
| **`ARCHETYPE_MEDICAL_CLINIC`** | Physical Therapy (`FTR`) Clinic, Longevity/Detox Clinic, Resort Infirmary (*Revir*) | `ICD-10 EMR`, `Vital-Sign Turnstile Interlock`, `State Insurance (SGK MEDULA)`, `Health Tourism 0% VAT Unbundling` | *FTR Clinic & Campus Revir* |
| **`ARCHETYPE_PRIVATE_BATH_SUITE`**| Private Family Thermal Suites (*Aile Banyoları*), VIP Hammam Cabanas, Day-Use Pool Cabanas | `Timed Session (60/90m)`, `Modbus Drain/Fill Valve Cycle`, `Mandatory Maid NFC Sanitize Tap Before Refill`, `Pull-Cord Override` | *46 Private Family Bath Suites* |
| **`ARCHETYPE_KIDS_CLUB`** | Baby Care Lounge, Mini Club (`3–6y`), Junior Club (`7–12y`), Teen E-Sports Lounge | `Configurable Age-in-Months Brackets`, `Dual-RFID Guardian Custody`, `Educator-to-Child Ratio Gate`, `Baby Puree KDS`, `PEGI Limit` | *4-Tier Kids Club & Mamahane* |
| **`ARCHETYPE_ADVENTURE_ACTIVITY`**| Zip-Line & High-Ropes Park, Waterpark Slides, Go-Kart/ATV Track, Climbing Wall, Tennis/Padel | `Adult/Minor (<216m) Parental Co-Sign Waiver Gate`, `Harness/Gear Barcode Check`, `Weather/Wind Auto-Closure`, `Slot Capacity` | *Forest Adventure Park* |
| **`ARCHETYPE_EQUIPMENT_RENTAL`** | Winter Ski/Snowboard Room, Scuba/Watersports Center, Mountain Bike/Golf Cart Rental | `RS-232 Calibration Gate (e.g., ISO 11088 DIN Ski Tester)`, `Checkout Unreturned Gear Hold`, `Mountain/Boat Shuttle Roll-Call` | *Winter Ski Room & Shuttle* |
| **`ARCHETYPE_SPECIALTY_STAY`** | Forest Chalets with Fireplaces, Overwater Bungalows, Glamping Domes, Pet Hotel Kennels | `N-Burn Chimney Sweep Interlock`, `Firewood Delivery`, `Vet Vaccine/Microchip Gate & Kennel IP Camera` | *Fireplace Villas & Pet Hotel* |
| **`ARCHETYPE_FNB_OUTLET`** | Fine Dining, Buffet Hall, Pool/Beach Bar, Banquet Ballroom, Bakery, Room Service | `Touch Table POS`, `Backward-Scheduled KDS`, `3s BLE Bottle Scale`, `Sun-Lounger QR`, `Ramadan/Seasonal Wave Mode` | *18 Campus Restaurants & Bars* |
| **`ARCHETYPE_RETAIL_MINIMARKET`**| Resort Minimarket, Gourmet Deli, Butcher Counter, Gift/Pro Shop | `EAN-13 (Prefix 27/29) Variable-Weight Scale Barcodes`, `+15% App Delivery Pre-Auth Buffer`, `Self-Catering Owner Discounts` | *Resort Minimarket & Deli* |
| **`ARCHETYPE_LEASED_COMMERCIAL`** | Arcade/Shopping Street Boutiques, Hair Salon, Photo Studio, External Water-Sports Concession | **`Model A`** (`3rd-Party Tax ID Pass-Through Clearinghouse`), **`Model B`** (`Revenue-Share Consignment`), **`Model C`** (`Fixed/Turnover Rent + Sub-Meters`) | *Leased Retail Street Tenants* |
| **`ARCHETYPE_UTILITY_SCADA_NODE`**| Swimming Pools, Boiler/Chiller Plant, Solar Array, Geothermal Wells, Wastewater (`AAT`) | `Modbus/BACnet Telemetry`, `Pool Cl/pH Turnstile Lockout`, `Geothermal Reinjection/PHE Fouling`, `Winter Pipe-Freeze Guard` | *Pools, Geothermal & AAT Plant* |

3. **Configurable Jurisdiction, Tax & Climate Profiles (`tenant_jurisdiction_profiles`):**
   * **Statutory & Fiscal Adapter Plug-Ins:** The core ledger is jurisdiction-agnostic (`Dual-Ledger USALI 12th Ed. + Local Statutory Chart`). For Turkish properties (`TR_PROFILE`), native adapters activate `GİB e-Fatura/e-Arşiv/e-Adisyon/e-Defter`, `Jandarma/Polis KBS`, `SGK MUHSGK/MEDULA`, `U-ETDS`, `5651 TÜBİTAK WORM`, `6502 TKHK`, and `634 KMK`. For international properties (`EU / MENA / GLOBAL`), fiscal adapters swap cleanly to `Peppol / Fiskaly / ZATCA / Schengen Police Reporting` without touching core PMS/POS logic.
   * **Climate & Environmental Profile:** Cold-climate mountain/continental resorts enable `Winter Frost Pipe-Freeze Floor (+6°C)` and `Seasonal Winter Tire Dispatch Gates`; coastal/tropical resorts enable `Chiller Dew-Point Mold Guard (Balcony Open -> AC Setback)` and `Marine/Beach Flag Lifeguard Gates`.

### 1.2 The 21 Non-Negotiable Architectural Laws Enforced Across Every Tenant & Module
| Law ID | Architectural Law | Technical & Database Enforcement Mechanism |
| :--- | :--- | :--- |
| **Law 1** | **Zero Hardcoded Constants (`L4 Constant Panel`)** | All tax rates (`KDV/VAT`, `Occupancy Tax`, `Tourism Levy`), HOA penalty caps, child age brackets, equipment calibration tables, and utility tariffs reside in `gov_parameter_snapshots` (`EXEC-04`). |
| **Law 1-A** | **Pinned Snapshot Night Audit & Tax-Event Re-Rating** | Night Audit pins `parameter_snapshot_id` (never `now()`). If a statutory tax rate changes mid-stay, invoice-time fiscal lines evaluate against the tax-event date (*vergiyi doğuran olay*) and post balanced `TAX_RERATE` contra lines. |
| **Law 2** | **Universal Maker-Checker Dual Control (`Draft -> Approve`)** | No L1/L2 staff member can unilaterally execute rebates above threshold, rate overrides, contract cancellations, or inventory adjustments; all generate a `Draft Proposal` requiring higher-tier approval (`EXEC-03`). |
| **Law 3** | **Universal Soft-Delete with Transaction-Group Restore** | Operational configuration tables prohibit physical `DELETE`; deletions stamp `deleted_at`, `deleted_by`, `deletion_reason`, and `deleted_by_tx_id` for 1-click L4 atomic group restoration (`EXEC-05`). |
| **Law 3-bis** | **Append-Only Immutable Financial & Stock Ledgers** | Financial folios, GL journals, wristband wallets, stock movements, and commission ledgers block `UPDATE` and `DELETE` via `trg_append_only_ledger`; corrections occur strictly via signed contra-entries (*Ters Kayıt*). |
| **Law 3-ter** | **GDPR / KVKK Per-Subject Crypto-Shredding (`pii_vault.*`)** | Every guest/owner/employee's PII is encrypted in `pii_vault.*` using a unique per-subject AES-256-GCM key (`pii_subject_keys`). Upon statutory retention expiry (unless `legal_hold = TRUE`), destroying the key renders historical PII permanently unreadable without breaking foreign keys in `public.*`. |
| **Law 4** | **Zero-PII Tokenization for AI & BI (`ai_ro_*` Views)** | Operational tables (`public.*`), ClickHouse OLAP (`ch.*`), and all 45 AI Copilot tools (`T01`–`T45`) see only `guest_token_uuid`, `age_months`, and `vip_tier`—never raw names, national IDs, phones, or clinical notes. |
| **Law 5** | **Penny-Exact Three-Ledger Trial Balance (`0.00` Variance)** | At every instant, `Guest Ledger + City Ledger + Deposit Ledger == GL Control (108.01 + 120.01 - 380.01)` with **`0.00` currency variance** (`INV-01`). |
| **Law 6** | **Simultaneous Single-Transaction `GAAP/THP <-> USALI` Posting**| Every revenue, COGS, payroll, and expense entry posts simultaneously to the local statutory chart (`e.g., THP 100–799`) and **USALI 12th Revised Edition** (`Schedules 1–15`). |
| **Law 7** | **Completed-Month Child Age Evaluation (`Zero Gap/Overlap`)** | All child pricing, spa turnstile gender cutoffs, `PEGI` gaming limits, and minor waiver checks (`<216 months`) use `fn_age_completed_months(birth_date, check_in_date)` on contiguous integer month intervals. |
| **Law 8** | **Recursive Lock-Off `coexist_key` GiST Exclusion** | Lock-Off parent (`3+1`) and child (`2+1` + `1+0`) connecting units are governed by `inv_lock_lockoff_family()` and PostgreSQL `EXCLUDE USING gist`, making double-booking mathematically impossible. |
| **Law 9** | **Statutory Cooling-Off (*Cayma Hakkı*) Zero-Release Escrow** | Database triggers (`trg_block_cayma_window_collection`) lock `100%` of timeshare proceeds collected during the statutory withdrawal window (+ official holidays) inside `GL 380.09 Escrow` and block sales commission payouts. |
| **Law 10** | **Cryptographic MIFARE DESFire EV3 Single-Wristband Identity** | Every guest/owner receives an AES-128 diversified DESFire EV3 wristband (or card/mobile key) acting as room key, pool/spa turnstile pass, Kids Club guardian token, minor waiver co-signer, arcade card, and offline-capable POS wallet (`<50ms` LAN multicast freeze). |
| **Law 11** | **Hardware-First Verification (`Zero Unbacked Manual Overrides`)** | Cashier paid marks require fiscal EFT-POS (`GMP3 ØKC`) hardware ACKs; carcass/waste weights require BLE/RS-232 scale packets; private bath refills require Maid NFC taps; ski rentals require RS-232 `ISO 11088` binding tester pass packets. |
| **Law 12** | **Edge Authority & Hardware Life-Safety Fail-Open** | All turnstiles and barriers feature hardwired fire/seismic dry-contact fail-open relays, zero anti-passback on exit lanes (`CHECK (NOT (direction = 'EXIT' AND anti_passback_enabled))`), and local PLC thermal/chlorine interlocks. |
| **Law 13** | **Event-Driven Legal & Statutory Clocks** | All cooling-off (*Cayma*), default notice (*İhtarname*), enforcement (*İcra*), mediation (*Arabuluculuk*), and `ROFR` clocks advance strictly on recorded service (*tebliğ*) events and official holiday / judicial recess calendars. |
| **Law 14** | **Strict Tenant Isolation (`RLS`) & Regional Data Residency** | Every table carries `tenant_id` and `property_id` enforced via PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`), with sovereign data residency for clinical and identity vaults. |
| **Law 15** | **Idempotency Outlives Soft-Deletion** | Unique idempotency indexes on webhooks, POS transactions, and OTA bookings never include `WHERE deleted_at IS NULL`, preventing replay duplication after soft-deletes. |
| **Law 16** | **Accept-Then-Resolve External Truth (`Zero Dropped Webhooks`)**| External facts (OTA bookings during a race, offline POS charges, weather-stranded stayovers) are never rejected with HTTP 500; they ingest into deterministic exception queues (`CONFIRMED_OVERBOOKED`, `OFFLINE_OVERDRAFT`, `FORCE_MAJEURE_EXTENSION`). |
| **Law 17** | **48-Hour Offline Edge Autonomy (`Optional Hybrid Edge Cluster`)**| Properties in remote mountains/forests can deploy a local 3-node Patroni PostgreSQL 17.11 + NATS JetStream edge cluster that runs 100% of reception, locks, turnstiles, POS, KDS, and SCADA with zero degradation if external internet fibers are cut for 48 hours (`T-40`). |
| **Law 18** | **Nightly 32-Invariant Self-Audit (`fn_run_nightly_32_invariants`)**| Every Night Audit verifies up to 32 mathematical and statutory invariants (`INV-01`..`INV-32`, scoped to active module packs) and seals the daily audit state with a SHA-256 Merkle root. |

---

## Chapter 2: Executive Management (`God View`), Sub-Facility Builder, Zero-PII AI Copilot & QMS/Inspection Readiness

### 2.1 Department Mission, Roles & Multi-Property Scope
* **Primary Users:** Property Owner / Board (`L4`), Holding CEO, General Manager (`GM`, `L3`), Chief Financial Officer (`CFO`, `L3`), SaaS Tenant Administrator (`L4`), Quality & Compliance Director (`QMS`), and Data Protection Officer (`DPO`).
* **Operational Problem Solved:** Gives executive leadership a single real-time command center across one or multiple properties (and all active sub-facilities, depots, pools, and utility nodes) without waiting for end-of-month spreadsheets, while allowing no-code configuration of **Sub-Facilities**, **Seat Subscriptions**, **Maker-Checker Governance**, and **instant statutory inspection dossiers**.

### 2.2 Step-by-Step Executive, Sub-Facility Onboarding & Governance Workflows
1. **No-Code Tenant Onboarding, Seat Allocation & Sub-Facility Instantiation (`EXEC-04`):**
   * When a new hotel or resort subscribes to Panoptesh, the administrator selects a **Base Property Blueprint** (`Boutique Hotel`, `All-Inclusive Resort`, `Thermal/Medical Resort`, `Timeshare Village`, or `Custom Hybrid`), allocates **Named User Seats** and **Terminal Licenses**, and adds custom **Sub-Facilities** (`e.g., adding 2 Spa Wings, 1 Kids Club, 1 Zipline Adventure Park, 1 Ski Rental Room, and 8 Restaurants`)—automatically provisioning their USALI profit centers, turnstile rules, and reporting hierarchies in under 15 minutes!
2. **Morning 60-Second Executive Briefing (`EXEC-01` & `EXEC-02`):**
   * At `08:00 AM`, the GM opens `EXEC-01` (**Omniscient God View**): reviews the 3D/2D property digital twin, overnight 3-Ledger Trial Balance (`0.00` variance), live `ADR / RevPAR / TRevPAR / GOPPAR` across active sub-facilities, utility telemetry, and AI-flagged operational anomalies (`M01`–`M20`).
3. **Maker-Checker Proposal Deliberation (`EXEC-03`):**
   * When a department head submits a pricing, HOA fee (*Aidat*), or rebate proposal (`Draft`), `EXEC-03` runs a sandboxed dry-run simulation showing exact revenue, tax, and GOPPAR impact before the GM/CFO approves with hardware 2FA (`WebAuthn`).
4. **Unannounced Statutory Inspector Gate Protocol (`EXEC-06`, `< 120 Seconds`):**
   * When inspectors from any regulatory authority (Tourism, Health, Agriculture/Food, Labor/Social Security, Police/Data Protection, Consumer Trade, or Tax Authority) arrive at the gate, Security flags `INSPECTOR_ARRIVAL` $\rightarrow$ `EXEC-06` executes `fn_generate_inspector_gate_binder(authority_code)` $\rightarrow$ compiles a cryptographically signed, cross-reconciled PDF/ZIP inspection dossier in **under 120 seconds**.

### 2.3 Complete Feature Set & Mathematical Formulas
* **Composable Sub-Facility & Seat Subscription Manager (`EXEC-04`):**
  * Manages `lic_tenant_subscriptions` (`named_seats_limit`, `pos_terminal_seats_limit`, `active_module_packs[]`) and `tenant_sub_facilities` (`facility_id`, `archetype_code`, `custom_display_name`, `usali_schedule_code`, `operating_hours_json`, `turnstile_policy_json`).
* **18-Widget Omniscient "God View" & 24-Hour Flight Recorder (`EXEC-01`):**
  * Interactive 3D/2D property map color-coding every room/villa/sub-facility by occupancy, HK turnaround status, room temperature, or active maintenance alarm, with a **Time-Machine Slider** (`1-minute granularity` via ClickHouse `fact_godview_state_1m`) to replay property state across the past 24 hours.
* **Zero-PII AI Copilot (`45 Deterministic Read-Only Tools T01–T45`) & 20 Frontier ML Models (`M01–M20`) (`EXEC-02`):**
  * Natural-language executive assistant querying strictly `ai_ro_*` `security_barrier` views (`zero PII exposure`), returning verifiable SQL/AST citations and 1-click `[Create Action Proposal]` buttons.
  * Includes **20 domain-specific ML models (`M01`–`M20`, dynamically activated based on enabled module packs)**: `M01` Unconstrained Demand Forecaster, `M02` Cancellation/No-Show Predictor, `M03` Mid-Week Spa/Wellness Bundle Optimizer, `M04` Timeshare Tour Purchase Propensity, `M05` HOA *Aidat* Delinquency Early Warning, `M06` F&B Buffet Cover & Pan-Depletion Forecaster, `M07` Kitchen Food-Waste Computer Vision Classifier, `M08` Heat-Exchanger (`PHE`) Fouling $R_f(t)$ Predictor, `M09` Room HVAC Thermal-Mass Pre-Heat Optimizer, `M10` Housekeeping Turnaround Duration Estimator, `M11` Staff Commuter Shuttle Capacity Optimizer, `M12` Spa Therapist/Cabin Utilization Optimizer, `M13` Online Review / In-Stay Churn Sentiment Detector, `M14` POS Cashier Void/Discount Fraud Anomaly Detector, `M15` Butchery Carcass Yield Anomaly Detector, `M16` Utility Sub-Meter Leak/Freeze Detector, `M17` Call-Center (`CRO`) Call-to-Close Conversion Scorer, `M18` B2B Tour Operator Allotment Wash Predictor, `M19` Linen Ragging/Loss Lifecycle Predictor, and `M20` Scope 1/2/3 Carbon Intensity Forecaster.
* **L4 Constant Panel & Sandboxed AST Rule Engine (`EXEC-04`):**
  * Manages 80+ versioned parameters with temporal validity (`effective_from`, `effective_to`), cryptographic SHA-256 snapshots, and a non-Turing-complete JSON Abstract Syntax Tree (`AST`) evaluator guaranteed to terminate in `< 5 ms`.
* **7-Authority, 65-Assertion Statutory Inspection Readiness Simulator (`EXEC-06`):**
  * Continuously runs up to 65 live SQL compliance assertions scoped to the property's active sub-facilities: (1) **Tourism (`INSP-TUR-01..09`)**, (2) **Health/Pools/Clinic (`INSP-HLT-01..11`)**, (3) **Agriculture/Food HACCP (`INSP-AGR-01..10`)**, (4) **Labor/OHS (`INSP-LAB-01..10`)**, (5) **Law Enforcement/Wi-Fi (`INSP-JAN-01..07`)**, (6) **Consumer Trade (`INSP-TRD-01..09`)**, and (7) **Tax/Fiscal (`INSP-FIN-01..09`)**.
  * **Weighted Statutory Risk Exposure Score:**
    $$\text{ComplianceScore}_{\text{Property}} = 100 - \sum_{a \in \text{ActiveAssertions}} w_a \cdot \mathbb{I}(\text{Assertion}_a = \text{FAIL})$$

### 2.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Zero Direct AI Database Mutation:** AI Copilot runs under the `panoptesh_ai_readonly` PostgreSQL role (`SET default_transaction_read_only = on`); any recommended action must be staged as a human-approved Maker-Checker proposal (`EXEC-03`).
* **`S0` Guardrail — Self-Approval Prohibition (`trg_enforce_maker_checker_dual_control`):** Database trigger blocks `approved_by == created_by` on all proposals.
* **`S0` Guardrail — Seat & Module-Pack Entitlement Gate:** API gateway and RLS policies verify active seat tokens and enabled module packs (`lic_tenant_subscriptions`) without ever locking existing historical ledger data if an add-on pack is downgraded (`Read-Only Archive Preservation`).

### 2.5 Department Screens, Action Buttons & Shortcuts
* **`EXEC-01`** Omniscient "God View" 3D/2D Property & Live P&L Canvas (`[Replay 24h Flight Recorder]`, `[Drill Into Sub-Facility]`, `[Export Board PDF]`).
* **`EXEC-02`** Zero-PII AI Copilot & Natural-Language BI Studio (`F1` global drawer, `[Run Tool T01..T45]`, `[Draft Proposal]`).
* **`EXEC-03`** Maker-Checker Proposal & Tariff Deliberation Hub (`[Run Dry-Run Backtest]`, `[Approve with WebAuthn 2FA]`).
* **`EXEC-04`** L4 Constant Panel, Sub-Facility Builder, Seat License Manager & AST Rule Editor (`[Add Sub-Facility]`, `[Manage Seat Licenses]`, `[Fork Parameter Snapshot]`).
* **`EXEC-05`** Universal Soft-Delete Vault & GDPR/KVKK Crypto-Shredder (`[Batch Restore tx_id]`, `[Execute Subject Key Shred]`).
* **`EXEC-06`** ISO Quality (`CAPA/DÖF`), License Vault & Statutory Inspection Radar (`F11`, `[Generate 120s Inspector Gate Binder]`).

### 2.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-211`..`RPT-235` (Executive Flash, Board Pack, Sub-Facility USALI GOPPAR Waterfall, Seat & Terminal License Utilization, AI Anomaly Digest, ISO CAPA/DÖF Aging, Statutory Inspection Readiness Audit, Holding Elimination Trial Balance).
* **Owned Tables:** `lic_tenant_subscriptions`, `tenant_sub_facilities`, `gov_parameter_snapshots`, `gov_ast_pricing_rules`, `gov_maker_checker_proposals`, `gov_soft_delete_tx_log`, `gov_qms_dof_actions`, `gov_license_certificate_vault`, `gov_nightly_invariant_audit_runs`, `holding_intercompany_clearings`, `pii_vault.pii_subject_keys`, and ClickHouse `ch.fact_godview_state_1m`.

### 2.7 Executive, Licensing & Sub-Facility Governance Feature Elimination Checklist (`EXEC-F01` to `EXEC-F11`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`EXEC-F01`** | **Composable Sub-Facility Builder & Seat Licensing Engine** | Lets any hotel/resort add custom Spa, Recreation, F&B, Retail, or SCADA sub-facilities and manage seat licenses. | **CORE** |
| **`EXEC-F02`** | **L4 Constant Panel & Sandboxed AST Engine** | Stores 80+ statutory tax/operational constants & JSON pricing formulas with zero code deploys. | **CORE** |
| **`EXEC-F03`** | **Maker-Checker Dual Control (`Draft -> Approve`)** | Requires higher-tier 2FA approval (`EXEC-03`) for rebates, rate overrides, and HOA fee runs. | **CORE** |
| **`EXEC-F04`** | **Universal Soft-Delete & `tx_id` Group Restore** | Blocks physical `DELETE` on config tables; allows 1-click L4 rollback of accidental batch deletes. | **CORE** |
| **`EXEC-F05`** | **GDPR / KVKK Per-Subject Crypto-Shredding Vault** | Encrypts PII in `pii_vault.*` with per-subject keys (`pii_subject_keys`) destroyed upon retention expiry. | **CORE** |
| **`EXEC-F06`** | **Omniscient "God View" Digital Twin & Flight Recorder** | 18-widget live canvas + 24-hour 1-minute time-machine slider (`ch.fact_godview_state_1m`). | **ADD-ON PACK** |
| **`EXEC-F07`** | **Zero-PII AI Copilot (`45 Tools T01–T45`)** | Natural-language BI & anomaly assistant querying strictly `ai_ro_*` read-only tokenized views. | **ADD-ON PACK** |
| **`EXEC-F08`** | **20 Frontier ML Forecasting Models (`M01–M20`)** | Demand, cancellation, buffet cover, heat-exchanger fouling $R_f$, and churn sentiment predictors. | **ADD-ON PACK** |
| **`EXEC-F09`** | **7-Authority 120-Second Inspection Gate Binder** | Up to 65 daily statutory SQL assertions + 1-click signed PDF/ZIP dossier for arriving inspectors. | **CORE** |
| **`EXEC-F10`** | **ISO 9001/22000/14001/27001 `CAPA/DÖF` & License Vault** | Corrective action tracker + 90/60/30-day renewal radar for operating/ministry licenses. | **CORE** |
| **`EXEC-F11`** | **Multi-Property Holding Consolidation & Blueprints** | Inter-company points/voucher clearing (`GL 136/336`) and turnkey property onboarding presets. | **OPTIONAL** |

---

# PART II: COMMERCIAL, REVENUE, DISTRIBUTION & GUEST ACQUISITION DEPARTMENTS

## Chapter 3: Revenue Management (`RMS`), Open Pricing, `FPLOS` Hurdles & Child-Age AST Pricing Department

### 3.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Revenue & Distribution Director (`L3`), Revenue Analyst (`L2`), and General Manager (`L3`).
* **Operational Problem Solved:** Optimizes either **Room-Only `RevPAR`** (for standard city/boutique hotels) or **Total Property Profit (`TRevPAR / GOPPAR`)** across active Spa, F&B, and Recreation sub-facilities—bridging weekend vs. mid-week occupancy gaps and enforcing unambiguous, completed-month child-age pricing rules.

### 3.2 Step-by-Step Revenue Management Workflows
1. **Nightly Unconstrained Demand & Bid-Price Calculation (`03:30 AM`):**
   * Following Night Audit, `M01` (Expectation-Maximization Forecaster) un-truncates historical denied/regret bookings and computes a 365-day unconstrained demand curve per unit category and length-of-stay (`LOS 1..14`).
2. **Continuous Open-Pricing & `FPLOS` 14-Bit Hurdle Push:**
   * `PMS-12` computes the optimal marginal **Total GOP Bid Price** and encodes a 14-bit **Full-Pattern Length-of-Stay (`FPLOS`)** binary mask (`Bit k = 1` if a stay of $k$ nights is profitable above the hurdle), pushing updated rates and `CTA / CTD / MinLOS` restrictions to all OTA/CRS channels within `< 15 seconds`.
3. **Mid-Week Orphan-Night Ancillary Sub-Facility Auto-Bundling:**
   * Whenever mid-week occupancy (`T - 14 days`) drops below threshold, `PMS-12` automatically packages **Mid-Week Wellness, Spa, Cure, or Activity Bundles (`Sun–Thu` / `Mon–Fri`)** utilizing idle weekday capacity in any configured `ARCHETYPE_SPA_WELLNESS` or `ARCHETYPE_RECREATION` sub-facility to fill empty weekday rooms without discounting public weekend BAR rates!

### 3.3 Complete Feature Set & Mathematical Formulas
* **AI Total-RMS (`TRevPAR` & `GOPPAR`) Stochastic Dynamic Programming Solver:**
  $$\text{Accept Stay }(a, L, s) \iff R_{\text{Room}}(a, L, s) + \mathbb{E}\left[\sum_{f \in \text{SubFacilities}} M_{f}(s, L)\right] - L \cdot C_{\text{VarHK+Util}} \ge \sum_{t=a}^{a+L-1} \pi_t(c)$$
  where $\pi_t(c)$ is the shadow bid-price of unit category $c$ on night $t$, $M_{f}(s, L)$ is the segment-specific net margin across active sub-facilities (`Spa, F&B, Recreation, Retail`), and $C_{\text{VarHK+Util}}$ is variable housekeeping + utility cost.
* **Completed-Month Child-Age AST Pricing Engine (`fn_age_completed_months`):**
  * Eliminates the classic hotel ambiguity ("Is a child who turned 6 four months ago in `0–6` or `6–12`?").
  * Evaluates exact completed integer months at check-in:
    $$\text{AgeMonths}(b, d_{\text{in}}) = 12 \cdot (\text{Year}(d_{\text{in}}) - \text{Year}(b)) + (\text{Month}(d_{\text{in}}) - \text{Month}(b)) - \mathbb{I}(\text{Day}(d_{\text{in}}) < \text{Day}(b))$$
  * Configurable L4 Constant Panel brackets (`e.g., Default Preset: Infant 0–23 mos Free + Crib, Child 1 24–71 mos Free, Child 2 72–143 mos 50% Extra Bed, Adult >= 144 mos 100%`).
* **MICE & Sports Group Displacement Calculator (*BlockBuster*):**
  * Compares a proposed group block's total room + banquet + sub-facility GOP against displaced high-yield transient bookings, outputting a deterministic **Minimum Acceptable Group Rate (`Walk-Away Floor`)**.

### 3.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Contiguous Child-Bracket Partition (`trg_validate_child_age_brackets`):** Database trigger rejects any Constant Panel edit where child month brackets have a `1-month gap` or `overlap` between `0` and `215` months.
* **`S0` Guardrail — Sub-Floor Rate Quarantine (`crs_channel_rate_hurdle_guard`):** If an OTA promotion or human typo attempts to sell a room below the L4 `Minimum Absolute Cost Floor`, the rate push is blocked and incoming sub-floor OTA webhooks are quarantined in `RATE_DISCREPANCY_HOLD` for Revenue Director review.

### 3.5 Department Screens, Action Buttons & Shortcuts
* **`PMS-12`** AI Total-RMS, `FPLOS` 14-Bit Hurdles, Mid-Week Sub-Facility Bundler & Group Displacement Workbench (`[Accept AI Open-Pricing Batch]`, `[Launch Midweek Sub-Facility Bundle]`, `[Run Group BlockBuster]`).

### 3.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-076`..`RPT-090` (365-Day Pickup & Pace Matrix, Unconstrained Regret/Denial Log, `TRevPAR` vs. `GOPPAR` Segment Yield, Group Displacement Audit, Comp-Set Rate Parity Matrix).
* **Owned Tables:** `rms_demand_forecasts`, `rms_fplos_hurdle_matrix`, `rms_compset_rate_shopper`, `rms_group_displacement_evals`.

### 3.7 Revenue Management Feature Elimination Checklist (`RMS-F01` to `RMS-F07`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`RMS-F01`** | **Completed-Month Child-Age AST Pricing** | Computes exact integer months (`fn_age_completed_months`) for configurable child brackets. | **CORE** |
| **`RMS-F02`** | **Sub-Floor Cost Hurdle Quarantine** | Blocks pushing or accepting any rate below the L4 Minimum Cost Floor (`crs_channel_rate_hurdle_guard`). | **CORE** |
| **`RMS-F03`** | **AI Total-RMS (`TRevPAR / GOPPAR`) Bid-Price Solver** | Optimizes room hurdles by factoring in ancillary Sub-Facility margin and variable HK/utility cost. | **ADD-ON PACK** |
| **`RMS-F04`** | **14-Bit `FPLOS` Stay-Pattern Hurdle Matrix** | Automatically closes unprofitable 1-night peak stays while keeping multi-night stays open. | **CORE** |
| **`RMS-F05`** | **Mid-Week Orphan-Night Sub-Facility Bundler** | Auto-packages idle Mon–Thu rooms with idle Spa, Wellness, or Recreation sub-facility capacity. | **CORE** |
| **`RMS-F06`** | **MICE & Sports Group Displacement (*BlockBuster*)** | Calculates exact transient GOP displaced by a proposed group block to set the walk-away floor rate. | **ADD-ON PACK** |
| **`RMS-F07`** | **Dynamic Seasonal Comp-Set Rate Shopper** | Benchmarks rates against configurable regional/seasonal competitor sets (`Summer / Winter / City`). | **OPTIONAL** |

---

## Chapter 4: Central Reservations (`CRS`), 2-Way OTA Channel Manager, Direct Web Booking Engine (`IBE`) & Call Center (`CRO`) Department

### 4.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Reservations Manager (`L2`), Call Center Agents (`CRO`, `L1` — licensed per concurrent/named seat), Telemarketing Supervisors (`L2`), and Digital Distribution Specialists (`L2`).
* **Operational Problem Solved:** Unifies all direct and indirect booking channels—global OTAs (`Booking.com, Expedia, Agoda, Airbnb`), regional OTAs/Tour Operators (`ETSTur, Jolly, Tatilbudur, Setur, Coral, Paximum`), niche portals (`HalalBooking`), the property's Direct Web Booking Engine (`IBE`), and an **N-seat Call Center (`CRO`)**—onto a single real-time inventory tensor with zero overbooking and native WhatsApp conversational commerce.

### 4.2 Step-by-Step Distribution & Call Center Workflows
1. **2-Way OTA Booking Ingestion & Virtual Credit Card (`VCC`) Isolation:**
   * Guest books on Booking.com or Expedia $\rightarrow$ native XML/JSON webhook arrives at `PMS-11` in `< 2 seconds` $\rightarrow$ deducts category-day availability (`inv_category_day_ledger`) $\rightarrow$ attaches the OTA Virtual Credit Card (`VCC`) strictly to **`Window 1` (`Room & Tax Only`)** and locks `Window 1` against incidental minibar/spa charges (`P3-16`).
2. **Call Center (`CRO`) Inbound Call -> WhatsApp 3-Tier Quote -> 3DS `Pay-by-Link` Closure (`PMS-15`):**
   * **Step 1 (`< 200ms` SIP CTI Screen-Pop):** Caller dials property reservation line $\rightarrow$ SIP PBX matches CLI against `pii_vault` $\rightarrow$ pops caller's Golden Profile, past stays, children's exact ages (`in months`), membership/timeshare status, and live marketing consent (`İYS / GDPR`) badge before the agent answers.
   * **Step 2 (3-Tier Interactive WhatsApp Carousel):** Agent clicks `[Send WhatsApp 3-Tier Quote (F2)]` $\rightarrow$ Meta WhatsApp Cloud API (`v21.0`) delivers a rich interactive carousel comparing **Good / Better / Best Room & Sub-Facility Packages** with bank installment (`Taksit`) tables.
   * **Step 3 (Live 3D Secure `Pay-by-Link` & Multi-Touch Commission):** Guest taps `[Pay Deposit]` inside WhatsApp $\rightarrow$ agent's screen shows live status (`LINK_OPENED` $\rightarrow$ `BANK_3DS_SMS_SENT` $\rightarrow$ `AUTHORIZED_CAPTURED`) $\rightarrow$ booking confirms automatically and credits `cro_commission_ledger`.

### 4.3 Complete Feature Set & Mathematical Formulas
* **Native 2-Way OTA, GDS & Metasearch Channel Manager (`PMS-11`):**
  * Event-driven delta ARI push (`< 5 seconds`), automatic channel buffer rules during peak turnover days, Airbnb villa calendar sync, and automated morning charging of maturing OTA Virtual Credit Cards (`VCC`).
* **Direct Web Booking Engine (`IBE`) with Family Lock-Off & Sub-Facility Package Configurator:**
  * Allows guests to enter exact child birth dates, compare room/suite floorplans, bundle active Spa/Recreation sub-facility packages, and recover abandoned carts via automated consent-verified WhatsApp reminders.
* **Multi-Touch Call Center (`CRO`) Agent Commission Attribution Formula (`research037`):**
  * Prevents "link-sniping" disputes when Agent A quotes a guest on Tuesday, Agent B answers follow-up questions on Wednesday, and Agent C closes the 3DS payment on Thursday:
    $$\text{Commission}_{a} = P_{\text{Pool}} \times \left(0.50 \cdot \mathbb{I}_{a = \text{Originator}} + 0.20 \cdot \frac{\text{TalkSec}_a}{\sum_k \text{TalkSec}_k} + 0.30 \cdot \mathbb{I}_{a = \text{LiveCloser}}\right)$$
  * Requires `>= 90 seconds` of verified SIP talk time to claim the `30% LiveCloser` share, and vests into payroll (`HR-06`) only after checkout (or after the statutory cooling-off window on timeshare packages).

### 4.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Real-Time Marketing Consent (`İYS / GDPR`) Pre-Dial & Mid-Batch Opt-Out Firewall (`T-15`):** Outbound telemarketing dialer queries `crm_communication_consents` milliseconds before dialing; if a contact revokes consent mid-campaign, the call/WhatsApp is aborted instantly (`ERR_CONSENT_REVOKED`).
* **`S0` Guardrail — PCI-DSS Dual-Tone (`DTMF`) Audio Masking:** Call recordings automatically mute audio/SIP RTP packets whenever a caller enters card digits or CVV, routing all payments via 3D Secure `Pay-by-Link`.

### 4.5 Department Screens, Action Buttons & Shortcuts
* **`PMS-11`** 2-Way OTA Channel Manager (`ARI`), VCC & Rate Parity Console (`[Push Full ARI Refresh]`, `[Quarantine Sub-Floor Rate]`, `[Auto-Charge Due VCCs]`).
* **`PMS-15`** Seat-Licensed CRO Call Center, CTI Screen-Pop, Consent Dialer & WhatsApp 3DS Workbench (`[Send WhatsApp 3-Tier Quote]`, `[Generate PCI Pay-by-Link]`, `[Schedule Callback]`).

### 4.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-061`..`RPT-075` (Channel Mix & Net ADR after OTA Commission, VCC Uncharged Aging, CRO Agent Conversion & Talk-Time Leaderboard, Abandoned Cart Recovery, Marketing Consent Audit).
* **Owned Tables:** `crs_channel_mappings`, `crs_ari_push_log`, `crs_ota_vcc_cards`, `cro_call_sessions`, `cro_whatsapp_quotes`, `cro_commission_ledger`, `crm_communication_consents`.

### 4.7 CRS, Channel Manager & Call Center (`CRO`) Feature Elimination Checklist (`CRS-F01` to `CRS-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`CRS-F01`** | **Native 2-Way OTA & Tour Operator Channel Manager** | Sub-5s ARI sync with global/regional OTAs (`Booking, Expedia, Airbnb, ETS, Jolly, Setur, Paximum`). | **CORE** |
| **`CRS-F02`** | **OTA Virtual Credit Card (`VCC`) Window-1 Isolation** | Locks OTA VCC strictly to `Window 1` (`Room+Tax`), routing extensions/minibar to `Window 2` (`P3-16`). | **CORE** |
| **`CRS-F03`** | **Direct Web Booking Engine (`IBE`) & Sub-Facility Builder**| Commission-free direct booking with child-age month calculator, Lock-Off picker, and package add-ons. | **CORE** |
| **`CRS-F04`** | **`<200ms` SIP CTI Screen-Pop (`Seat-Licensed CRO`)** | Pops Golden Profile, stay history, membership/deeds, and consent badge on inbound ring. | **ADD-ON PACK** |
| **`CRS-F05`** | **WhatsApp 3-Tier Interactive Carousel & 3DS Link** | Sends Good/Better/Best quote cards with installment tables and live 3D Secure payment tracking. | **ADD-ON PACK** |
| **`CRS-F06`** | **Marketing Consent (`İYS / GDPR`) Pre-Dial Firewall** | Blocks outbound telemarketing calls/messages if marketing consent is absent or revoked (`T-15`). | **CORE** |
| **`CRS-F07`** | **Multi-Touch CRO Commission Split (`50/20/30%`)** | Splits agent commission across Quote Originator (`50%`), Talk-Time Assist (`20%`), and Closer (`30%`). | **ADD-ON PACK** |
| **`CRS-F08`** | **Google Hotel Ads / Meta Commission-Per-Stay Bidding** | Automated metasearch bidding weighted by net post-cancellation stay margin. | **OPTIONAL** |

---

## Chapter 5: B2B Tour Operators, MICE, Regulated Congresses (*TİTCK / EFPIA*), High-Capacity Banquets/Weddings & Pro Sports Camps Department

### 5.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Corporate & MICE Sales Director (`L3`), B2B Contracting Manager (`L2`), Congress/PCO Coordinator (`L2`), Banquet Manager (`L2`), and Sports Camp Liaison (`L2`).
* **Operational Problem Solved:** Manages B2B tour operator allotment contracts (`EB1/EB2/EB3` advance cash deductions), combinable convention ballrooms (`Banquet Event Orders`), strict **regulated medical/pharmaceutical congress sponsorship rules (*TİTCK / EFPIA*)**, high-capacity weddings (*Jewelry Safe dual-custody*), and professional sports team training camps.

### 5.2 Step-by-Step B2B, Congress & Event Workflows
1. **Tour Operator Early-Booking (`EB`) Advance Amortization & Anti-Name-Swap Workflow (`PMS-14`):**
   * Tour Operator (`e.g., ETS / Jolly / TUI / Jet2`) wires a pre-season advance in January (`GL 380.02`) in exchange for `20% EB1` discount + `15%` allotment deduction on each summer invoice.
   * If an agency attempts to swap the guest names on an `EB1` booking 48 hours before an August arrival (`to resell a cheap January rate at peak August prices`, `T-17`), `PMS-14` flags `ERR_EB_NAME_SWAP_REPRICING` and automatically reprices the booking to the current August BAR contract rate!
2. **Regulated Medical/Pharmaceutical Congress (*TİTCK / EFPIA*) Physician Check-In & XML Sanitization (`PMS-08` & `PMS-05`, `P3-03`):**
   * Under **TİTCK / EFPIA** regulations, pharmaceutical sponsors (`Bayer, Pfizer, Abdi İbrahim`) may pay **only** the healthcare professional's (`HCP`) single-room (`SGL`) congress package; they are legally prohibited from funding spouses/children or entertainment extras.
   * When an HCP checks in with a spouse and child:
     1. `Window 1` (Pharma Sponsor / PCO Master Invoice) bills **exact contracted `SGL` Congress Rate**.
     2. `Window 2` (Physician Personal Folio) automatically bills $\text{Rate}_{\text{DBL+CHD}} - \text{Rate}_{\text{SGL}}$ (*Companion Difference / Refakatçi Farkı*) + all minibar/spa extras.
     3. **UBL-TR XML Sanitizer (`trg_sanitize_titck_ubl_xml`):** Strips all companion names, child ages, and room-occupancy > 1 metadata from the `Window 1` e-Fatura XML so the sponsor's invoice passes *TİTCK* audit with zero manual editing!
3. **High-Capacity Wedding Jewelry Safe (*Takı Kasası*) Dual-Custody Workflow (`PMS-13`):**
   * Issues two cryptographic MIFARE DESFire EV3 keys (`Key A: Bride/Groom Family Representative`, `Key B: Night Duty Manager`). Opening the safe requires simultaneous dual-tap (`|t_A - t_B| <= 5s`), triggers automatic ONVIF CCTV high-bitrate recording bookmarking (`OPS-12`), and prints a signed custody handoff receipt.

### 5.3 Complete Feature Set & Mathematical Formulas
* **Combinable MICE Function Space DAG & Redline BEO Versioning (`PMS-13`):**
  * Models air-wall dependencies (`Grand Ballroom = Hall A + Hall B + Hall C + Foyer`) with setup/teardown buffers (`Classroom -> Gala Rounds requires 120m turnaround`).
  * Any change to a published Banquet Event Order (`BEO v2 -> v3`, e.g., cover count `+40` or allergen menu swap) highlights redline diffs on Kitchen KDS (`FNB-02`), Banquet Captain tablets, and AV Engineering screens.
* **Tour Operator Cumulative vs. Sequential Discount Combinability Formula (`PMS-14`):**
  $$\text{NetRate}_{\text{Sequential}} = \text{BaseRate} \times (1 - d_{\text{EB1}}) \times \left(\frac{\text{PayNights}}{\text{StayNights}}\right) - d_{\text{ChildContract}}$$
  $$\text{NetRate}_{\text{Additive}} = \text{BaseRate} \times \left(1 - \left(d_{\text{EB1}} + \frac{\text{FreeNights}}{\text{StayNights}}\right)\right)$$
  *(Evaluated per contract AST rule in `b2b_tour_operator_contracts`, eliminating pre-checkout agency voucher disputes).*
* **Pro Sports Team Training Camp Add-On Sub-Facility:**
  * Tracks daily natural-grass pitch `STIMP` ball-roll speed, soil moisture %, turf mowing schedule, team ice-bath/cryotherapy recovery blocks, dedicated team dining room nutritionist macros, and `1/N` player-number laundry mesh-bag tracking.

### 5.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — *TİTCK / EFPIA* Companion Leakage Firewall (`INV-06`, `P3-03`):** Hard-blocks posting any `Window 2` companion difference, alcohol, or non-HCP spa charge onto a `TITCK_REGULATED_CONGRESS` sponsor master folio.
* **`S0` Guardrail — Contract Stamp Tax Gate (*488 Sayılı Damga Vergisi*, `P3-06`):** Every signed B2B Tour Operator, MICE, or Wedding contract automatically calculates and logs sequential Stamp Tax (`9.48‰` + surety multipliers) in `fin_stamp_tax_register` before activating group blocks.

### 5.5 Department Screens, Action Buttons & Shortcuts
* **`PMS-08`** Group Rooming List, Congress Sub-Blocks & Sports Camp Coordinator (`[Import Rooming List]`, `[Auto-Split DBL-SGL to W2]`).
* **`PMS-13`** MICE Function Space Diary, Redline BEO Publisher & Wedding Safe Vault (`[Lock Combinable Hall]`, `[Publish BEO Delta]`, `[Dual-Tap Wedding Safe]`).
* **`PMS-14`** B2B Tour Operator Master Contracts, `EB1..EB3` Advance Burn-Down & Voucher Reconciler (`[Simulate EB+7=6]`, `[Enforce Anti-Name-Swap]`).

### 5.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-091`..`RPT-105` (MICE Function Space Utilization, BEO Kitchen/Beverage Profit Margin, Tour Operator Allotment Pickup & EB Advance Burn-Down, *TİTCK* Congress Compliance Audit, Sports Camp Pitch & Recovery Log).
* **Owned Tables:** `mice_function_space_dag`, `mice_events_beo_versions`, `mice_group_subblocks`, `mice_wedding_safe_custody_logs`, `b2b_tour_operator_contracts`, `b2b_eb_advance_amortizations`, `sports_camp_pitch_telemetry`.

### 5.7 B2B, MICE, Congress, Wedding & Sports Camp Feature Elimination Checklist (`MICE-F01` to `MICE-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`MICE-F01`** | **Tour Operator `EB1..EB3` Advance Burn-Down** | Tracks pre-season agency cash advances (`GL 380.02`) and deducts agreed % per stay invoice. | **CORE** |
| **`MICE-F02`** | **Early-Booking (`EB`) Anti-Name-Swap Repricer** | Blocks agency guest name-swaps after `EB` cutoff unless repriced to current BAR (`T-17`). | **CORE** |
| **`MICE-F03`** | **Combinable Hall DAG & Redline BEO Publisher** | Prevents booking `Hall A` while `Grand Ballroom (A+B+C)` is held; pushes live BEO diffs to KDS. | **CORE** |
| **`MICE-F04`** | ***TİTCK / EFPIA* Pharma Congress `DBL-SGL` & XML Sanitizer**| Splits `DBL-SGL` companion diff to `Window 2` and strips companion PII from Sponsor UBL XML (`P3-03`). | **ADD-ON PACK** |
| **`MICE-F05`** | **PCO Multi-Sponsor Sub-Block Inventory Manager** | Lets Professional Congress Organizers manage sub-allocations per pharma sponsor (`Bayer, Pfizer`). | **ADD-ON PACK** |
| **`MICE-F06`** | **Wedding Jewelry Safe Dual-RFID & CCTV Lock** | Requires simultaneous Family + Duty Manager NFC tap (`<=5s`) + automatic RTSP video bookmark. | **CORE** |
| **`MICE-F07`** | **Pro Sports Camp Pitch (`STIMP`) & Kit-Bag Tracker** | Logs grass pitch telemetry, cryotherapy blocks, and `1/N` player-number laundry mesh bags. | **OPTIONAL** |
| **`MICE-F08`** | **B2B Agency Extranet & Pre-Checkout Voucher Diff** | Self-service portal for agencies to upload rooming lists and reconcile voucher rate discrepancies. | **ADD-ON PACK** |

---

# PART III: HOTEL ACCOMMODATION & FRONT-OF-HOUSE GUEST OPERATIONS

## Chapter 6: Front Office, Reception, Lock-Off Inventory, 4-Window Cashiering, Bell Desk & Guest Relations (`GR`) Department

### 6.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Front Office Manager (`L2`), Receptionists (`L1`), Front Office Cashiers (`L1`), Night Auditor (`L2`), Bell Captain / Buggy Drivers (`L1`), and Guest Relations / VIP Protocol Officers (`GR`, `L1/L2`).
* **Operational Problem Solved:** Scales from standard single-room hotel check-in to **mass-turnover resort waves (450+ families checking in/out on a single Friday or Sunday)**, manages optional recursive Lock-Off apartments/suites (`3+1 <-> 2+1 + 1+0`), transmits `100%` of guest/infant identities to Police/Jandarma `KBS` within `< 60 seconds`, encodes DESFire EV3 wristbands/cards, routes charges across 4 tax-isolated folio windows, and handles VIP/State Protocol guests and online reputation defense.

### 6.2 Step-by-Step Front Office & Guest Relations Workflows
1. **Mass Turnover Wave & Express Check-In Workflow (`PMS-07` -> `PMS-03` -> `PMS-04`):**
   * **Pre-Arrival (`T - 24h`):** Guests upload IDs and vehicle plates in the White-Label Super-App (`APP-02`); `PMS-07` pre-assigns optimal rooms/apartments and pre-encodes family wristband/keycard packets.
   * **Main Gate ANPR Arrival (`T = 0`):** Gate camera reads license plate $\rightarrow$ alerts Bell Desk & Reception $\rightarrow$ guest walks to Express Handover Desk (or Lobby Kiosk `KSK-01`).
   * **60-Second MRZ Scan & `KBS` Police Transmission (`PMS-03`):** Receptionist scans passports/national IDs on Desko optical/NFC reader (`F4`) $\rightarrow$ `fn_tckn_is_valid` verifies checksum $\rightarrow$ fires SOAP/REST payload to **Police / Jandarma `KBS`** within `< 60 seconds` $\rightarrow$ taps wristbands/cards on encoder (`F5`) $\rightarrow$ dispatches Bellboy / EV buggy (`OPS-12`).
2. **4-Window Split Folio Routing & Checkout Settlement (`PMS-05` & `PMS-06`):**
   * Charges route automatically by rule: `Window 1` (Room/Package/OTA VCC), `Window 2` (Personal Extras, Minibar, Leased Retail `Model A` pass-throughs), `Window 3` (`0% VAT Code 351` International Health Tourism clinical procedures `P3-02`), and `Window 4` (Corporate Sponsor / HOA *Aidat* / Utility Sub-Meters).
   * At checkout, Cashier triggers fiscal EFT-POS (`Beko 300 TR / Ingenico GMP3 ØKC`, `F7`), captures wristband pre-auth or issues `e-Fatura / e-Arşiv`, and verifies Equipment Rental (`T-32`) and Unit Inventory (*Demirbaş*, `OPS-02`) clearance.
3. **In-Stay Sentiment Recovery, *Şikayetvar / Review* `15m` SLA & State Protocol (`Ring-0`) Workflow (`GX-10` & `GX-11`):**
   * **In-Stay Micro-Pulse:** 30 minutes after check-in (or first dinner), guest receives a 1-tap WhatsApp/App pulse (`1–5 stars`). Any score $\le 3$ immediately halts external review solicitation and opens a **15-minute SLA Recovery Ticket** on the GR Manager's tablet (with pre-approved recovery authority: fruit basket, private suite slot, or late checkout).
   * **Online Review & *Şikayetvar.com* Webhook Bridge:** Ingests public complaints in real time, cross-references the guest's exact stay, room, maid, waiter, and room-temperature logs, and drafts an evidence-backed response within `< 15 minutes`.
   * **State Protocol (`Ring-0 INCOGNITO_ALIAS_MODE`, `T-35`):** For Cabinet Ministers, Judges, Celebrities, or high-security VIPs, replaces the guest's real name across all reception, maid, waiter, and Bellboy screens with a sterile alias (`e.g., Guest #P-904`), while preserving encrypted real identity inside `KBS` and Infirmary clinical emergency records!

### 6.3 Complete Feature Set & Mathematical Formulas
* **Recursive Lock-Off Villa, Suite & Connecting-Room DAG (`PMS-01`):**
  * Models physical connecting doors (`Parent 3+1 Suite = Child A [2+1 Master] + Child B [1+0 Studio]`, or standard connecting hotel rooms `Room 101 + 102 = Family Suite 101A`).
  * Locking or booking the Parent atomically blocks both Children (and vice versa) via canonical lock ordering (`inv_lock_lockoff_family()`) and PostgreSQL `EXCLUDE USING gist (coexist_key WITH =, stay_daterange WITH &&)`.
* **Multi-Currency Folio Valuation & Central Bank (`TCMB / ECB`) Daily FX Rate Lock (`PMS-06`):**
  * Locks daily official FX rates (`e.g., TCMB 15:35 TRT`); computes realized FX gain/loss (*646 / 656 Kambiyo Kar/Zarar*) when a foreign-currency deposit is settled at checkout.
* **Electric Bellboy Buggy Dispatch Solver (`CVRPTW-E`):**
  * Assigns luggage/guest transfers across the resort buggy fleet by minimizing guest wait time subject to battery state-of-charge ($\text{SoC} \ge 25\%$) and campus terrain grade constraints.

### 6.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — 100% Companion & Infant `KBS` Gate (`INV-11`):** Every occupant (including newborn infants) must have `kbs_status = 'TRANSMITTED'`; Night Audit flags any mismatch between physical beds/cribs and `KBS` active records (`MV-02`).
* **`S0` Guardrail — Append-Only Folio & Fiscal Hardware Receipt Lock (`Law 3-bis` & `Law 11`):** Cashiers cannot delete a posted folio line or mark a folio paid by credit card without a verified cryptographic RRN/Approval packet from the physical fiscal EFT-POS terminal.
* **`S0` Guardrail — Severe Weather Stranded-Guest Protection (`Rule 21`):** If highway/airport access closes due to blizzard/storm on checkout day, `FORCE_MAJEURE_EXTENSION` extends stranded guests at the L4 Distress Tariff and auto-resolves incoming conflicting arrivals via Lock-Off/category re-slotting.

### 6.5 Department Screens, Action Buttons & Shortcuts
* **`PMS-01`** Hybrid Room & Lock-Off Dependency Tape Chart (`F3`, `[Split Lock-Off]`, `[Drag-Move Stay]`).
* **`PMS-02`** Universal Reservation & Family Child-Age AST Quote (`F2`).
* **`PMS-03`** Express Check-In, Desko MRZ/NFC Scanner & Instant `KBS` (`F4`, `[Transmit KBS Now]`).
* **`PMS-04`** MIFARE DESFire EV3 Wristband/Keycard & Apple/Google Wallet Encoder (`F5`, `[Freeze Lost Band <50ms]`).
* **`PMS-05`** 4-Window Split Folio, Tax Firewall & Routing Workbench (`F6`, `[Unbundle KDV 13/l]`, `[Sanitize TİTCK XML]`).
* **`PMS-06`** GMP3 ØKC Cashiering, Split-Tender & FX Settlement (`F7`, `[Fire GMP3 EFT-POS]`, `[Issue e-Fatura]`).
* **`PMS-07`** Mass Turnover Wave Controller (`[Batch Pre-Assign]`, `[Release Ready Wave]`).
* **`PMS-09`** Golden Guest Profile, Household Graph & Deduplication (`F8`, `[Split Father/Son Shared Phone]`).
* **`PMS-10`** Zero-Downtime Online Night Audit & 32-Invariant Runner (`[Pin Snapshot & Execute Night Audit]`).
* **`GX-01`** Omnichannel Concierge Inbox (`WhatsApp / Instagram / App`).
* **`GX-10`** Reputation (*Şikayetvar / Google / TripAdvisor* `15m` SLA), In-Stay Recovery & LQA 850-Point Mystery Audit Hub.
* **`GX-11`** State Protocol (`Ring-0 INCOGNITO_ALIAS`) & VIP Close-Protection Command.

### 6.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-001`..`RPT-060` (In-House Guest Ledger, `KBS` Police Discrepancy Matrix, Arrivals/Departures Wave, Lock-Off Yield Comparison, Cashier Shift Z-Report, Foreign Currency Exchange Log, Rebate/Allowance Maker-Checker Log, VIP Protocol Roster, Online Reputation SLA & Root-Cause Attribution).
* **Owned Tables:** `inv_physical_nodes`, `inv_lockoff_edges`, `inv_category_day_ledger`, `pms_reservations`, `pms_reservation_companions`, `pms_wristband_credentials`, `pms_folios`, `pms_folio_windows`, `pms_folio_postings`, `kbs_transmission_log`, `gx_concierge_threads`, `gx_reputation_sikayetvar_tickets`, `gx_lqa_audit_runs`.

### 6.7 Front Office & Guest Relations Feature Elimination Checklist (`FO-F01` to `FO-F12`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`FO-F01`** | **Recursive Lock-Off Villa/Suite/Room DAG (`coexist_key`)** | Atomically locks Parent (`3+1` or Connecting Suite) when Child room is booked, and vice versa (`INV-10`). | **CORE** |
| **`FO-F02`** | **Optical MRZ + ICAO 9303 NFC Scan & `<60s` `KBS` Gate** | Validates ID checksums and transmits all occupants (including infants) to Police/Jandarma `KBS`. | **CORE** |
| **`FO-F03`** | **MIFARE DESFire EV3 Single-Wristband / Keycard Encoder** | Encodes AES-128 room key, turnstile pass, age/gender bits, and POS wallet (`<50ms` LAN freeze). | **CORE** |
| **`FO-F04`** | **4-Window Tax-Isolated Split Folio Engine** | Routes Room/VCC (`W1`), Extras (`W2`), `0% VAT KDV 13/l` (`W3`), and Sponsor/HOA (`W4`). | **CORE** |
| **`FO-F05`** | **Fiscal EFT-POS (`GMP3 ØKC`) Hardware Receipt Lock** | Blocks manual credit-card settlement without an encrypted hardware RRN/Approval packet. | **CORE** |
| **`FO-F06`** | **Mass Turnover Wave Controller** | Pre-assigns units, pre-encodes wristband packets, and staggers SMS room-ready wave releases. | **CORE** |
| **`FO-F07`** | **Zero-Downtime Online Night Audit (`Pinned Snapshot`)** | Runs 20-step rollover + 32 invariants at `03:00 AM` without freezing POS or reception terminals. | **CORE** |
| **`FO-F08`** | **Household Graph & Shared-Phone Disambiguator** | Prevents merging father/adult-son profiles sharing one mobile number during legacy import. | **CORE** |
| **`FO-F09`** | **In-Stay 30m Sentiment Pulse & *Şikayetvar* `15m` Bridge**| Intercepts $\le 3$-star in-stay pulses before public posting; syncs *Şikayetvar* with stay logs. | **ADD-ON PACK** |
| **`FO-F10`** | **LQA 850-Point Mystery Shopper Self-Audit App** | Tablet checklist for GR to run unannounced luxury quality audits attributed to specific shifts. | **OPTIONAL** |
| **`FO-F11`** | **State Protocol `Ring-0 INCOGNITO_ALIAS_MODE`** | Masks Cabinet Minister/Judge/VIP names on staff screens (`Guest #P-904`) while preserving `KBS`. | **OPTIONAL** |
| **`FO-F12`** | **FIAS SIP PBX 3-Strike Wake-Up Welfare Escalation** | Dispatches Bellboy welfare check if a guest's scheduled wake-up call goes unanswered 3 times. | **ADD-ON PACK** |

---

## Chapter 7: Housekeeping (`HK`), Configurable Unit Inventory (*Demirbaş*) Audits & Industrial UHF-RFID Laundry Department

### 7.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Executive Housekeeper (`L2`), Floor Supervisors (`L1/L2`), Room Attendants / Maids (`L1`), Runner / Minibar Attendants (`L1`), and Industrial Laundry Manager (`L2`).
* **Operational Problem Solved:**Adapts seamlessly between standard hotel rooms (`Minibar + Towel Check`) and residence apartments/villas with full kitchens and **configurable N-item fixture/appliance checklists (*Daire Demirbaş*, e.g., 68 items)**—orchestrating high-velocity Friday/Sunday turnover waves and UHF-RFID laundry tracking.

### 7.2 Step-by-Step Housekeeping & Laundry Workflows
1. **Mass Turnover & Effort-Credit Dispatch (`OPS-01` & `OPS-02`):**
   * The instant a guest taps `[Express Check-Out]` on their TV/App (or hands wristbands/keys at reception), `OPS-01` flips the unit to `VACANT_DIRTY` and assigns it to the nearest Floor Team based on **Configurable Effort Credits** (`Standard Room = 1.0 cr`, `1+1 Suite = 1.8 cr`, `2+1 Apartment = 2.6 cr`, `3+1 Villa = 4.0 cr`, `+0.5 cr Deep-Clean/Allergy`), prioritizing units where the next incoming guest has already passed the Main Gate ANPR camera!
2. **Configurable Unit Inventory (*Daire Demirbaş* / Minibar) Checkout Verification (`OPS-02`):**
   * For residence/timeshare units, the Runner/Maid verifies the unit's configured inventory template (`e.g., 68 kitchen/appliance items`) on their tablet. If an item is missing or broken, the maid snaps a timestamped photo in `OPS-02`, which instantly alerts Front Desk Cashiering (`PMS-06`) before security deposit release.
3. **48-Hour Continuous DND Two-Person Welfare Check (`OPS-03`):**
   * If any occupied room keeps its `Do Not Disturb (DND)` active continuously for **48 hours** (configurable per property in `EXEC-04`), `OPS-03` triggers a mandatory **Two-Person Welfare Check (`HK Supervisor + Security Officer`)** with NFC door-tap logging.
4. **Industrial UHF-RFID Linen Lifecycle & Sports Camp Li-Ion Pod Gate (`OPS-04`):**
   * Every sheet, duvet, and towel contains a washable **EPC Gen2 UHF-RFID chip**. Bulk laundry carts roll through the UHF portal (`reading 200 items in 2 seconds`), tracking exact wash counts (`auto-retiring towels to cleaning rags at 120 washes`), par-level shortages per block, and **scanning sports camp kit bags to block entry if an athlete left a Lithium-Ion GPS tracker pod inside (`T-27`, preventing dryer fires!)**.

### 7.3 Complete Feature Set & Mathematical Formulas
* **Dynamic Maid Effort-Credit Balancing Formula (`OPS-01`):**
  $$\text{MaxShiftCredits}_{\text{Maid}} = C_{\text{ShiftCap}}, \quad \text{Credit}(u) = C_{\text{Base}}(\text{Type}_u) + 0.4 \cdot \mathbb{I}_{\text{Departure}} + 0.6 \cdot \mathbb{I}_{\text{HypoallergenicPurge}}$$
* **UHF-RFID Linen Shrinkage & Wash-Cost Amortization:**
  $$\text{CostPerUse}_{\text{Linen } i} = \frac{\text{AcquisitionCost}_i}{\text{MaxRatedWashes}_i} + \left(\text{Weight\_kg}_i \times C_{\text{Water+Steam+Detergent/kg}}\right)$$

### 7.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Hypoallergenic / Feather-Free / Pet-Free Room Purge Gate:** If an incoming guest has a severe feather or pet-dander allergy in `pms_reservation_companions`, the unit cannot flip to `VACANT_INSPECTED` until the HK Supervisor scans the **HEPA UV-C Filter & Synthetic Pillow Kit QR** inside the room.
* **`S1` Guardrail — Room-Phone Maid Status Caller-ID Match (`research015`):** If a maid dials `*901` (`Room Clean`) from a room phone, the SIP PBX verifies that the room extension matches the unit assigned to that maid (`blocking remote status spoofing`).

### 7.5 Department Screens, Action Buttons & Shortcuts
* **`OPS-01`** HK Mass Turnover Gantt & Effort-Credit Optimizer (`[Auto-Balance Maid Credits]`, `[Prioritize Arrived Guests]`).
* **`OPS-02`** Maid Mobile Tablet: Configurable *Demirbaş* Checklist, Minibar & Damage Photo Logger (`[Mark Room Clean]`, `[Flag Missing Demirbaş]`).
* **`OPS-03`** 48-Hour Continuous DND Welfare Check & Lost-and-Found Photo Custody Console (`[Dispatch 2-Person Welfare Team]`, `[Log Found Item]`).
* **`OPS-04`** Industrial UHF-RFID Laundry Portal, Par-Level & Sports Kit Li-Ion Scanner (`[Scan UHF Laundry Cart]`, `[Flag Ragging Batch]`).

### 7.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-166`..`RPT-180` (Turnover Completion Velocity, Maid Productivity & Inspection Failure Rate, Unit *Demirbaş* Breakage/Missing Recovery, 48h DND Welfare Audit, UHF Linen Wash-Cycle & Shrinkage Matrix).
* **Owned Tables:** `ops_hk_turnover_waves`, `ops_hk_room_tasks`, `ops_hk_demirbas_checklists`, `ops_hk_lost_and_found`, `ops_laundry_uhf_items`, `ops_laundry_portal_scans`.

### 7.7 Housekeeping & Laundry Feature Elimination Checklist (`HK-F01` to `HK-F07`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`HK-F01`** | **Mass Turnover Effort-Credit Balancer** | Dynamically assigns rooms/apartments (`1.0–4.0 cr`) to maids prioritized by live ANPR guest arrivals. | **CORE** |
| **`HK-F02`** | **Configurable Unit *Demirbaş* Audit & Photo Dispute** | Verifies room/kitchen inventory at checkout and pushes damage photos to Cashier (`PMS-06`). | **CORE** |
| **`HK-F03`** | **48-Hour Continuous DND Two-Person Welfare Check** | Triggers mandatory `HK Supervisor + Security` welfare check after 48h uninterrupted DND. | **CORE** |
| **`HK-F04`** | **Hypoallergenic HEPA / Synthetic Pillow QR Purge Gate** | Blocks `VACANT_INSPECTED` for allergy bookings until supervisor scans HEPA/pillow kit QR. | **ADD-ON PACK** |
| **`HK-F05`** | **UHF-RFID Bulk Laundry Portal (`200 Items / 2s`)** | Tracks exact wash cycles per sheet/towel, par shortages, and auto-retires at 120 washes. | **ADD-ON PACK** |
| **`HK-F06`** | **Sports Camp Laundry Lithium-Ion GPS Pod Gate** | Blocks washing team kit bags until all athlete Li-Ion GPS pods are scanned out (`T-27`). | **OPTIONAL** |
| **`HK-F07`** | **AI Photo Recognition Lost-and-Found Matcher** | Matches guest lost-item descriptions against maid-uploaded found-item photos and shipping flow. | **OPTIONAL** |

---

## Chapter 8: Digital Guest & Owner Experience (White-Label Super-App PWA, Self-Service Kiosks & In-Room Smart TV `IPTV`) Department

### 8.1 Department Mission, Roles & White-Label Scope
* **Primary Users:** Transient Hotel Guests, Timeshare/Club Owners, Medical/Spa Patients, and Day-Pass Visitors.
* **Operational Problem Solved:** Provides a **fully white-labeled iOS/Android/PWA Guest Super-App (`APP-01`..`APP-06`)**, **Lobby Self-Check-In Kiosks (`KSK-01`)**, and **In-Room Interactive Smart TVs (`TV-01`)** that dynamically render only the sub-facilities (`Spa, Kids Club, Ski Room, Minimarket, Owner Portal`) enabled for that specific property.

### 8.2 Step-by-Step Digital Guest Workflows
1. **Zero-Queue Lobby Kiosk Check-In & Dual-Hopper Wristband/Keycard Dispensing (`KSK-01`):**
   * Guest scans QR booking confirmation $\rightarrow$ places Passport/ID on Desko MRZ/NFC glass $\rightarrow$ takes live liveness selfie $\rightarrow$ `KSK-01` transmits `KBS` in `< 10 seconds` and dispenses **Adult Wristbands/Cards from Hopper A** and **Child Safety Wristbands from Hopper B** while provisioning Apple/Google Wallet NFC room keys!
2. **In-Stay Family Wallet, Screen-Time & Dynamic Sub-Facility Booking (`APP-03` & `APP-05`):**
   * Parents open `APP-03` to set individual daily spending caps and Teen E-Sports screen-time limits (`90 mins/day`) on each child's wristband, view live Kids Club custody status, book slots at any enabled `ARCHETYPE_SPA_WELLNESS` or `ARCHETYPE_RECREATION` sub-facility, and navigate 3D campus footpaths.
3. **Smart TV (`IPTV`) Express Check-Out & Automatic Privacy Credential Wipe (`TV-01`):**
   * On departure morning, guest reviews their 4-Window Folio on the room TV (`TV-01`), approves settlement with their saved 3DS card, and taps `[Express Check-Out]`.
   * **Mandatory Privacy Wipe Gate (`it_iptv_room_terminals`):** Within `3 seconds` of checkout, Panoptesh sends an encrypted `SAMSUNG_LYNK / LG_PROCENTRIC / ADB` command that wipes all Netflix, YouTube, Spotify, and browser session tokens from the Smart TV before the next guest enters!

### 8.3 Department Screens & Interfaces (`GX-12` to `GX-19`)
* **`GX-12` (`APP-01`)** White-Label Home & 3D/2D Property Wayfinding Map.
* **`GX-13` (`APP-02`)** Pre-Arrival Digital Registration, MRZ Scan, ANPR Plate Entry & Baby Kit Selector.
* **`GX-14` (`APP-03`)** Digital Key (`BLE / Apple Wallet`), Family Wristband Spend Sliders & Kids Club Live Custody Feed.
* **`GX-15` (`APP-04`)** Timeshare / Club Owner Portal: Annual Week/Split-Week/Points Election, HOA *Aidat* Payment, M-Bus Utility Meter Live View & Rental Pool Consignment Dashboard *(shown only if `PACK-TIMESHARE-HOA` is enabled)*.
* **`GX-16` (`APP-05`)** Dynamic Sub-Facility Booking Hub (`Spa, Private Suites, Ski/Equipment Rental, Excursions & Restaurants`).
* **`GX-17` (`APP-06`)** In-Room Dining, Minimarket Grocery Delivery, Firewood Order & Housekeeping Request Drawer.
* **`GX-18` (`KSK-01`)** Lobby Self-Service Check-In/Out Kiosk with Dual-Hopper Wristband/Keycard Dispenser & GMP3 EFT-POS.
* **`GX-19` (`TV-01`)** In-Room Hospitality Smart TV Portal (`Folio View, Sub-Facility Promo, Weather & Auto Privacy Wipe`).

### 8.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-236`..`RPT-242` (Kiosk Check-In Adoption & Hopper Stock, Digital Key Usage, Super-App Sub-Facility Conversion, Smart TV Credential Wipe Compliance Audit).
* **Owned Tables:** `kiosk_wristband_dispensers`, `it_iptv_room_terminals`, `gx_app_push_notifications`, `pbx_wakeup_calls`.

### 8.5 Digital Guest Experience Feature Elimination Checklist (`DIG-F01` to `DIG-F07`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`DIG-F01`** | **Pre-Arrival Mobile Check-In, MRZ & ANPR Plate Entry** | Lets guests scan IDs and enter license plates 24h before arrival (`APP-02`) for express gate entry. | **CORE** |
| **`DIG-F02`** | **Family Wristband Spend & Gaming Screen-Time Sliders** | Parents adjust each child's daily spend cap and E-Sports minutes in real time (`APP-03`). | **CORE** |
| **`DIG-F03`** | **Timeshare / Club Owner Self-Service Portal (`APP-04`)** | Owners elect stay/Split-Week/Points, view live M-Bus sub-meters, pay *Aidat*, and track Rental Pool. | **ADD-ON PACK** |
| **`DIG-F04`** | **In-Room Dining, Minimarket & Firewood Delivery** | Room service and grocery ordering (`APP-06`) with `+15%` variable-weight pre-auth buffer (`T-28`). | **CORE** |
| **`DIG-F05`** | **Dual-Hopper Wristband/Card Lobby Kiosk (`KSK-01`)** | Self-service MRZ/NFC scan + `KBS` + Adult/Child wristband dispensing in `<45 seconds`. | **ADD-ON PACK** |
| **`DIG-F06`** | **Apple Wallet & Google Wallet NFC Express Room Key** | Provisions smartphone/watch NFC room & turnstile passes alongside physical wristbands. | **OPTIONAL** |
| **`DIG-F07`** | **Smart TV (`IPTV`) Folio Checkout & Auto Privacy Wipe** | In-room TV folio settlement + mandatory `<3s` checkout wipe of Netflix/YouTube tokens. | **CORE** |

---

# PART IV: DEEDED TIMESHARE (*DEVREMÜLK*), VACATION CLUB & HOA (*SİTE YÖNETİMİ*) MODULE PACK (`PACK-TIMESHARE-HOA`)
*(Note: Part IV is an optional commercial Module Pack enabled for Deeded Timeshare Resorts, Fractional Residences, Vacation Clubs, and Branded Condominiums).*

## Chapter 9: Timeshare & Fractional Sales, Statutory Cooling-Off (*Cayma*) Escrow, Promissory Note (*Senet*) Vault & Secondary Resale (`ROFR`) Department

### 9.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Timeshare Sales Director (`L3`), OPC Marketing Supervisors (`L2`), Sales Representatives & `T.O.` (Take-Over) Closers (`L1/L2`), Contract & Title Deed (*Tapu*) Specialists (`L2`), and Promissory Note (*Senet*) Treasury Clerks (`L2`).
* **Operational Problem Solved:** Manages the entire lifecycle of **fractional deeded shares (*Tapulu Devremülk*, e.g., `1/26` bi-weekly, `1/52` weekly, or `1/12` monthly shares under *634 Sayılı KMK Art. 57–65*)** and **Consumer Protection Law No. 6502 (*TKHK Art. 50* / EU Timeshare Directive)**, preventing fraction over-sales ($\sum \le 1.000000$), enforcing the statutory **14-day *Cayma Hakkı* (Right of Withdrawal) zero-release escrow lock**, tracking physical promissory notes (*Senet*) with barcode custody, and operating the corporate **Right of First Refusal (`ROFR / Önalım`)** secondary resale desk.

### 9.2 Step-by-Step Timeshare Sales & Contract Workflows
1. **Lead Acquisition -> Sales Tour Reception -> Fair *Çark* Rep Rotation (`TS-02`):**
   * Invited families check in at the Sales Welcome Lounge $\rightarrow$ `TS-02` verifies marketing consent and assigns the next eligible Sales Representative via the deterministic **Fair Rotation Wheel (*Çark*)**, starts the 90-minute tour timer, and logs any `T.O.` (Take-Over Manager) table join and Tour Gift Voucher issuance.
2. **4D Deed Selection -> *6502 TKHK* 16-pt Handwritten OCR Gate -> 14-Day *Cayma* Escrow Lock (`TS-01` -> `TS-03` -> `TS-04`):**
   * **Step 1 (Deed Lock):** Closer selects `Parcel / Block / Unit / Week Period (e.g., Week 28 Red High Season, 1/52 Share)` on `TS-01`; database trigger (`trg_enforce_unit_fraction_cap_unity`) verifies $\sum \text{fractions} \le 1.000000$.
   * **Step 2 (Statutory Pre-Information & 16-pt Handwritten OCR Gate):** Buyer signs the statutory contract. Before `TS-03` allows transition to `SIGNED_CAYMA_OPEN`, an on-premise OCR model verifies that the buyer **personally handwrote the date and *"Bir nüshasını elden teslim aldım"* in 16-pt bold boxes** (*TKHK Art. 50* requirement) and, for off-plan units, verifies an active **Building Completion Insurance Policy (*Bina Tamamlama Sigortası*, `TKHK Art. 51`)**.
   * **Step 3 (Mandatory 14-Day *Cayma* Escrow Freeze):** Any down payment or *Senet* logged during the **14-day statutory cooling-off window** (+ official/religious holidays per `Law 13`) is locked `100%` inside **`GL 380.09 Cayma Escrow`** (`TS-04`). Zero revenue is recognized and zero sales commission is released until `Day 15 (00:00)` after verified delivery!
3. **Physical Promissory Note (*Senet*) Safe Custody & `TTK Art. 714` Bank Protest Recall Workflow (`TS-05`, `P3-31`):**
   * Installment promissory notes (*Senetler*) are printed with unique QR/barcodes and scanned into physical fireproof safe slots (`IN_SAFE`) or dispatched to banks for collection (`AT_BANK_COLLECTION / Tahsil Cirosu`).
   * **Direct-Wire Protest Interlock (`P3-31`):** If a buyer wires an installment directly to the property's IBAN at `16:45` on maturity date while their physical *Senet* is sitting at a bank branch for collection, `TS-05` immediately fires a **Host-to-Host Bank Recall API (`Protesto Durdurma / Senet İade Talimatı`)** and blocks the cashier from closing the receipt until the bank returns `RECALL_ACK_CONFIRMED`—preventing unlawful Central Bank (*TBB Risk Merkezi*) protest blacklisting of a paid buyer!
4. **Secondary Resale (`İkinci El`), Corporate `ROFR` (*Önalım*) & Upgrade Trade-In (`TS-11`):**
   * When an existing owner wants to sell their deed or upgrade from a `1+1 Mid-Season` to a `3+1 High-Season Villa`, `TS-11` calculates the **30-Day Corporate ROFR Buyback Floor** and net equity trade-in credit, protecting external market price floors.

### 9.3 Complete Feature Set & Mathematical Formulas
* **Unit Fractional Ownership Unity Constraint (`TS-01`):**
  $$\forall u \in \text{Units}: \quad \sum_{d \in \text{ActiveDeeds}(u)} f_d + \sum_{r \in \text{ActiveHolds}(u)} f_r \le 1.000000 \quad \left(\text{e.g., } \frac{26}{26} \text{ or } \frac{52}{52}\right)$$
* **Sales Commission Vesting & Cancellation Clawback Formula (`HR-06` & `TS-04`):**
  $$\text{PayableCommission}_{s}(t) = C_{\text{Total}}(s) \times \mathbb{I}(t > t_{\text{CaymaEnd}}) \times \left(0.40 \cdot \mathbb{I}_{\text{DownPayment}\ge 20\%} + 0.60 \cdot \frac{\text{CollectedInstallments}(t)}{\text{TotalContractPrice}}\right)$$

### 9.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — 14-Day *Cayma Hakkı* Zero-Penalty Refund (`INV-15`):** If a buyer exercises withdrawal within 14 days, `TS-04` refunds `100%` of escrowed funds and marks all barcoded *Senet* notes `CANCELLED_BY_CAYMA` with **`0.00` deduction**.
* **`S0` Guardrail — Off-Plan 36-Month Delivery & *Bina Tamamlama Sigortası* Gate (`TKHK Art. 51`):** Blocks creating any off-plan (*Ön Ödemeli*) timeshare contract unless `completion_insurance_policy_no IS NOT NULL` and `projected_handover_date <= contract_date + INTERVAL '36 months'`.

### 9.5 Department Screens, Action Buttons & Shortcuts
* **`TS-01`** Fractional Deeded *Tapu* & 52-Week Inventory Matrix (`[Reserve Fraction]`, `[Generate Tapu Dossier]`).
* **`TS-02`** Sales Tour Reception, Fair *Çark* Rep Rotation & Table Telemetry (`[Assign Rep]`, `[Summon T.O. Closer]`).
* **`TS-03`** Contract Generator & 16-pt Handwritten *Cayma* OCR Verifier (`[Verify Handwritten OCR]`, `[Lock Contract]`).
* **`TS-04`** 14-Day *Cayma Hakkı* Escrow Vault & Zero-Penalty Cancellation Console (`[Release Day-15 Escrow]`, `[Refund Cayma]`).
* **`TS-05`** Promissory Note (*Senet*) Barcode Vault & `TTK Art. 714` Bank Protest Recall Console (`[Print QR Senet]`, `[Recall Bank Protest]`).
* **`TS-11`** Secondary Resale Desk, Corporate `ROFR` (*Önalım*) & Upgrade Trade-In Calculator (`[Exercise ROFR]`, `[Calculate Trade-In]`).

### 9.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-106`..`RPT-120` (*Tapu* Fraction Utilization & Unsold Matrix, Sales Tour `VPG` [Volume Per Guest] & Rep/T.O. Conversion, 14-Day *Cayma* Escrow Aging, *Senet* Maturity & Bank Collection Portfolio, Secondary Resale & Upgrade Equity Roll-Forward).
* **Owned Tables:** `ts_deeded_fractions`, `ts_sales_tours`, `ts_contracts`, `ts_cayma_escrow_ledger`, `ts_promissory_notes`, `ts_rofr_resale_listings`.

### 9.7 Timeshare Sales & Contract Feature Elimination Checklist (`TSS-F01` to `TSS-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`TSS-F01`** | **Fractional *Tapu* Unity Matrix ($\le 1.000000$)** | Manages `1/12`, `1/26`, and `1/52` deeded shares per unit/week with hard over-sale trigger block. | **ADD-ON PACK** |
| **`TSS-F02`** | **Sales Tour Reception, Fair *Çark* & `T.O.` Tracker** | Assigns reps by fair rotation, tracks 90m tour timers, Take-Over closers, and gift vouchers. | **ADD-ON PACK** |
| **`TSS-F03`** | ***6502 TKHK* 16-pt Handwritten Date/Signature OCR Gate** | Verifies buyer's handwritten date and *"Elden teslim aldım"* clause before activating contract. | **ADD-ON PACK** |
| **`TSS-F04`** | **Mandatory 14-Day *Cayma Hakkı* `100%` Escrow Lock** | Freezes all funds/notes collected during the 14-day cooling-off window in `GL 380.09 Escrow`. | **ADD-ON PACK** |
| **`TSS-F05`** | **Off-Plan 36-Month *Bina Tamamlama Sigortası* Gate** | Blocks off-plan contract creation without an active Building Completion Insurance policy. | **ADD-ON PACK** |
| **`TSS-F06`** | **Physical *Senet* Barcode Safe & Bank Protest Recall** | Tracks physical note safe slots and fires automatic `TTK Art. 714` bank protest recall on direct wires (`P3-31`). | **ADD-ON PACK** |
| **`TSS-F07`** | **Secondary Resale Desk & Corporate `ROFR` (*Önalım*)** | Evaluates 30-day corporate buyback floor and processes `1+1 -> 3+1` equity trade-in upgrades. | **ADD-ON PACK** |
| **`TSS-F08`** | **Installment-Linked Commission Vesting & Clawback** | Vests sales commissions post-*Cayma* and prorates by collected down-payment/installments. | **ADD-ON PACK** |

---

## Chapter 10: Member Services (*Üye İlişkileri*), Vacation Club (`ClubPoints` / `RCI`) & *634 KMK* HOA (*Aidat*, Sub-Meters, Rental Pool & *İcra*) Department

### 10.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Member Services Director (`Üye İlişkileri Müdürü`, `L2`), Member Advisors (`L1`), HOA Finance & *Aidat* Specialists (`Site Yönetimi Muhasebesi`, `L2`), and In-House Legal / *İcra* Counsel (`L2`).
* **Operational Problem Solved:** Serves deeded timeshare owners, branded residence owners, and vacation club members across their annual usage elections (`Primary Stay`, `3+4 Split-Week`, `ClubPoints`, `RCI/II Exchange`, or `Rental Pool Consignment`), enforces *634 Sayılı Kat Mülkiyeti Kanunu (`KMK`)* annual maintenance fee (*Aidat / Yıldat*) billing with strict **simple `5%/month` penalty caps**, bills apartment M-Bus utility sub-meters fairly, and runs the event-driven *İhtarname / İcra* legal recovery pipeline.

### 10.2 Step-by-Step Member Services & HOA Workflows
1. **Annual Owner Usage Election (`TS-06` & `APP-04`):**
   * Prior to the season window, deeded owners choose one of 5 options in `APP-04` or via Member Services (`TS-06`):
     1. **Occupy Deeded Week (`7 Nights`)**;
     2. **Split-Week Election (`3-Night Weekend + 4-Night Mid-Week`)**;
     3. **Convert to Internal `ClubPoints`** (`to stay in a different season/unit type or across sister properties`);
     4. **Deposit into External Exchange (`RCI / Interval International`)**; or
     5. **Consign to the Property Rental Pool (*Kiralama Havuzu*)** for cash passive income.
2. ***KMK Art. 20* Annual *Aidat* Billing, Simple `5%` Penalty & Check-In Gate Lock (`TS-08`):**
   * Following the KMK Annual General Assembly (*Genel Kurul*), `TS-08` posts annual *Aidat* accruals per fraction (`1/26` or `1/52`).
   * If an owner has overdue *Aidat*, `TS-08` places an automatic **`AIDAT_ARREARS_HOLD`** on `TS-06` / `PMS-03`: the owner cannot check in, bank to RCI, or consign to the Rental Pool until arrears are settled or a formal installment plan is signed at the Member Services desk.
3. **Checkout M-Bus Utility Sub-Meter Billing (*Sayaç Paylaşım*, `TS-09`):**
   * At check-in (`t_in`) and check-out (`t_out`), Panoptesh automatically reads the unit's ultrasonic **EN 13757 M-Bus Heating (`kWh`), Hot Water (`m³`), and Cold Water (`m³`)** meters and posts the exact consumption delta to `Window 4` (capped at the KMK Daily Climate Ceiling if sharing a Lock-Off meter `P3-09`).
4. **Owner Rental Pool (*Kiralama Havuzu*) Payout & `20% GVK Art. 70` Tax Withholding (`TS-10`):**
   * When a consigned owner week is rented to a transient guest, `TS-10` calculates the monthly net payout waterfall, withholds statutory **`20% GVK Art. 70` Rental Income Stopaj** (for individual owners; `0%` + `20% KDV` invoice for corporate owners), exports the `MUHSGK Code 041` XML declaration, and wires net proceeds to the owner's IBAN.
5. **Event-Driven *Hukuk / İcra* Recovery Pipeline (`TS-12`):**
   * Progresses strictly on recorded legal service (*Tebliğ*) events: `OVERDUE_AIDAT_OR_SENET` $\rightarrow$ `PTT_BARKODLU_IHTARNAME_SENT` $\rightarrow$ `TEBLIG_CONFIRMED (+Wait Statutory Days)` $\rightarrow$ `ICRA_TAKIBI_OPENED (UYAP XML)` $\rightarrow$ if debtor objects (`ITIRAZ_LOGGED`), branches to `MANDATORY_ARABULUCULUK (Mediation)` $\rightarrow$ `ITIRAZIN_IPTALI_DAVASI`.

### 10.3 Complete Feature Set & Mathematical Formulas
* **Statutory *634 KMK Art. 20* Simple `5%/Month` Late-Penalty Formula (`Zero Compound Interest`, `INV-16`):**
  $$\text{Penalty}_{i}(t) = \min\left(P_i,\; P_i \times 0.05 \times \frac{\max(0, \text{DaysOverdue}_i(t))}{30}\right)$$
  where $P_i$ is the **unpaid principal** of *Aidat* tranche $i$. Compound interest (interest-on-interest) is hard-blocked at the SQL function level (`fn_calculate_kmk_art20_simple_penalty`), and payments allocate `Principal-First` when legally required to stop penalty accrual.
* **Owner Rental Pool (*Kiralama Havuzu*) Net Settlement Waterfall (`TS-10`):**
  $$\text{NetBase}_{o} = R_{\text{GrossRoom}} - C_{\text{OTA\_Comm}} - C_{\text{TurnoverHK}} - M_{\text{ResortFee (Configurable \%)}}$$
  $$\text{OwnerNetWire}_{o} = \begin{cases} \text{NetBase}_o \times (1 - 0.20_{\text{GVK70\_Stopaj}}), & \text{if Individual (*Gerçek Kişi*)} \\ \text{NetBase}_o \times (1 + 0.20_{\text{KDV}}), & \text{if Corporate (*Tüzel Kişi Fatura*)} \end{cases}$$
* **ClubPoints Dynamic Valuation & IFRS 15 Breakage Engine (`TS-07`):**
  * Tracks deferred liability (`GL 380.05`) per point cohort; recognizes revenue proportionally as points are redeemed for stays/spa/F&B plus statistical expiration breakage (*IFRS 15*).

### 10.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — *TMK Art. 640* Deceased-Owner Multi-Heir Unanimity Gate (`P3-29`, `INV-17`):** When MERNİS or family notification flags a deeded owner as `DECEASED`, `TS-06` sets `estate_status = 'INHERITANCE_UNDIVIDED_ELBIRLIGI'` and blocks any single heir from unilaterally selling, renting, or converting the week until either (a) all heirs listed on the **Certificate of Inheritance (*Veraset İlamı*)** co-approve via OTP in `APP-04`, or (b) a formal estate representative (*Tereke Temsilcisi*) is uploaded!
* **`S0` Guardrail — *KMK Art. 31* Annual General Assembly `5%` Proxy Cap Gate (`T-24`):** At HOA General Assemblies (`TS-12`), no single proxy holder (*Vekil*) may cast votes exceeding **5% of total property votes**, automatically capping excess proxies on the voting ballot.

### 10.5 Department Screens, Action Buttons & Shortcuts
* **`TS-06`** Annual Owner Usage Election, Split-Week (`3+4`) & Heir Unanimity Console (`[Confirm Stay]`, `[Split 3+4]`, `[Convert to Points]`).
* **`TS-07`** ClubPoints Engine, Dynamic Chart & RCI/Interval Exchange Bridge (`[Bank to RCI]`, `[Book Internal Exchange]`).
* **`TS-08`** KMK Annual *Aidat* Billing, Simple `5%` Penalty & Check-In Arrears Gate (`[Run Annual Aidat Accrual]`, `[Post Payment]`).
* **`TS-09`** Unit M-Bus Utility Sub-Meter Billing (*Sayaç Paylaşım*, `[Capture Checkout M-Bus Delta]`).
* **`TS-10`** Owner Rental Pool (*Kiralama Havuzu*) Waterfall & `MUHSGK 041` Exporter (`[Consign Week]`, `[Run Pool Payout]`).
* **`TS-12`** Event-Driven *Hukuk / İcra* Pipeline & KMK General Assembly Proxy Auditor (`[Generate PTT İhtarname]`, `[Audit 5% Proxy Cap]`).

### 10.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-121`..`RPT-135` (KMK *Aidat* Collection & Simple `5%` Penalty Aging `MV-03`, ClubPoints IFRS 15 Liability Roll-Forward `MV-05`, RCI Exchange Bank Balance, Unit M-Bus Sub-Meter Recovery, Rental Pool Owner Settlement & `GVK 70 Stopaj` Worksheet `MV-12`, Legal *İcra* Docket Aging).
* **Owned Tables:** `ts_owner_elections`, `ts_clubpoints_ledger`, `ts_rci_exchange_deposits`, `ts_kmk_aidat_ledgers`, `ts_rental_pool_consignments`, `ts_legal_icra_dockets`, `ts_deceased_estate_heirs`, `iot_mbus_meter_readings`.

### 10.7 Member Services, Vacation Club & KMK HOA Feature Elimination Checklist (`HOA-F01` to `HOA-F09`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`HOA-F01`** | **Annual Owner Election & Split-Week (`3+4`) Engine** | Lets owners occupy 7N, split into `3N Weekend + 4N Midweek`, convert to Points, or consign. | **ADD-ON PACK** |
| **`HOA-F02`** | **KMK Annual *Aidat* Billing & Simple `5%/Mo` Penalty** | Enforces *KMK Art. 20* simple monthly `5%` penalty capped at `100%` principal (`zero compound`). | **ADD-ON PACK** |
| **`HOA-F03`** | **Overdue *Aidat* Check-In & Exchange Arrears Gate** | Blocks check-in, RCI banking, and Rental Pool consignment until overdue *Aidat* is cleared. | **ADD-ON PACK** |
| **`HOA-F04`** | **Checkout M-Bus Utility Sub-Meter Billing** | Reads apartment ultrasonic heat (`kWh`) & hot/cold water (`m³`) at check-in/out (`P3-09` cap). | **ADD-ON PACK** |
| **`HOA-F05`** | **Owner Rental Pool & `20% GVK Art. 70` Stopaj Engine** | Computes `Gross - OTA - HK - Fee - 20% Stopaj` waterfall and exports `MUHSGK 041` XML. | **ADD-ON PACK** |
| **`HOA-F06`** | ***TMK Art. 640* Deceased-Owner Multi-Heir Unanimity** | Freezes unilateral transfer/election on deceased owner deeds until all heirs co-approve via OTP. | **ADD-ON PACK** |
| **`HOA-F07`** | **ClubPoints Dynamic Chart & IFRS 15 Liability Engine** | Converts weeks to points with FIFO bucket expiration and deferred revenue (`GL 380.05`) tracking. | **ADD-ON PACK** |
| **`HOA-F08`** | **RCI / Interval International 2-Way Deposit Bridge** | Validates ownership & *Aidat* clearance before confirming external exchange deposits. | **OPTIONAL** |
| **`HOA-F09`** | **Event-Driven *İhtarname / İcra* & `5%` Proxy Cap** | Tracks *Tebliğ*-driven legal recovery and caps General Assembly proxies at `5%` (*KMK Art. 31*). | **ADD-ON PACK** |

---

# PART V: COMPOSABLE WELLNESS, MEDICAL CLINIC & RECREATION SUB-FACILITY PACKS (`PACK-SPA-WELLNESS` & `PACK-RECREATION`)

## Chapter 11: Configurable Wellness, Thermal & Medical SPA Sub-Facilities (`ARCHETYPE_SPA_WELLNESS`, `ARCHETYPE_MEDICAL_CLINIC` & `ARCHETYPE_PRIVATE_BATH_SUITE`)

### 11.1 Department Mission, Roles & Composable Sub-Facility Scope
* **Primary Users:** Spa & Wellness Director (`L2`), FTR / Medical Specialist Physicians (`L2`), Physiotherapists, Hydrotherapists & Massage Therapists (`L1`), Balneotherapy / Peloid Mud Attendants (`L1`), Private Suite (*Aile Banyoları / VIP Cabana*) Supervisors (`L1`), and 24/7 Property Infirmary (*Revir*) Nurses (`L2`).
* **Operational Problem Solved:** Instead of hardcoding a single spa setup, any property can instantiate `0..N` wellness or clinical sub-facilities (`e.g., Hotel Rooftop Spa, Turkish Hammam, Thermal Balneotherapy Wing, Ministry-Licensed FTR Rehabilitation Clinic, Private Family Thermal Suites, or Property Infirmary`) and toggle the exact sub-facility rules it needs: **4D Resource Scheduling**, **Clinical Vital-Sign Turnstile Interlocks**, **State Insurance (`SGK MEDULA V3`) Billing**, **International Health Tourism `0% VAT (KDV 13/l)` Unbundling**, **Private Suite Drain/Fill Valve Automation**, and **Optional Gender-Segregated / Halal Privacy Turnstiles**.

### 11.2 Step-by-Step Clinical FTR, Wellness Spa & Private Suite Workflows
1. **Optional Medical / FTR Physician Intake -> Vital-Sign Contraindication Gate -> 4D Treatment Scheduling (`SPA-02` -> `SPA-01`):**
   * For properties enabling `ARCHETYPE_MEDICAL_CLINIC`, the physician examines the patient in `SPA-02`, marks painful joints/dermatomes on the interactive 3D body map, assigns `ICD-10` diagnosis (`e.g., M51.1 Lumbar Disc Disorder`), and prescribes a multi-day treatment cure (`Peloid Mud + Hydrotherapy + Electrotherapy`).
   * **Clinical Wristband Turnstile Lock:** If the nurse's intake vitals show **uncontrolled hypertension (`BP >= 180/110 mmHg`), active fever (`>= 38.2°C`), or acute cardiac contraindication**, `SPA-02` writes a real-time **`HIGH_TEMP_THERMAL_LOCK`** bit to the guest's wristband—physically blocking turnstile entry to `40°C–42°C` thermal pools and saunas while permitting `28°C` rehabilitation pools!
2. **Optional Domestic *SGK MEDULA V3* (`Grup A/B/C`) & `SÜDGE` Biometric Session Verification (`SPA-03`):**
   * For Turkish Ministry-licensed FTR clinics, `SPA-03` obtains the `MEDULA V3` e-prescription pre-authorization (`Takip No`), enforces the `1 session/day` statutory limit, and logs the patient's **SGK biometric palm/finger-vein session confirmation token (`SÜDGE`)** before transmitting the claim (`MV-06`).
3. **Optional International Health Tourism `KDV Art. 13/l` (`0% VAT Code 351`) Package Unbundling (`SPA-04` & `PMS-05`, `P3-02`):**
   * Under *3065 Sayılı KDV Kanunu Madde 13/l*, medical/FTR services rendered to non-resident foreign passport holders in a Ministry-certified Health Tourism facility qualify for **`0% KDV` (Full Exemption Code `351`)**, whereas accommodation, F&B, and non-medical wellness massages remain subject to **`10%/20% KDV + 2% Konaklama Vergisi`**.
   * `SPA-04` verifies (`Foreign Passport + Entry Stamp + Ministry Health Tourism Cert + ICD-10 Plan + USS/E-Nabız Transmission`) and routes **only clinical FTR lines to `Window 3 (0% KDV Code 351)`**, keeping room/board on `Window 1` (`INV-05`).
4. **Private Family Bath Suites / VIP Hammam Cabanas (`ARCHETYPE_PRIVATE_BATH_SUITE`) Automated Hydro-Sanitization Cycle (`SPA-05`):**
   * For properties operating private thermal bath suites (*Aile Banyoları*) or hydro-massage suites fed by motorized Modbus `DN50` valves:
     1. **`SESSION_ACTIVE (60m or 90m)`:** Guest unlocks door via wristband; `T - 10m` gentle chime alerts end of session.
     2. **`AUTO_DRAINING (6m)`:** Upon guest exit, PLC opens `DN50` bottom drain valve (`emptying 100% of used water`).
     3. **`AWAITING_MAID_NFC_SANITIZE` (`Hard Hardware Interlock`):** The fresh-water fill valve **physically cannot open** until an attendant enters the suite, scrubs the tub with disinfectant, and **taps their Staff NFC Badge on the tub-side waterproof reader (`INV-20`)**!
     4. **`AUTO_FILLING_FRESH_WATER (12m at Target Temp)` $\rightarrow$ `READY_FOR_NEXT_GUEST`.**
5. **Configurable Gender-Segregated Wing & Male-Technician 3-Point Escort Protocol (`SPA-06`, `P3-26`):**
   * For spas or pools configured with gender-segregated zones (or *TS OIC/SMIIC 9* Halal certification), male maintenance/engineering staff badges are **hard-blocked** at Women-Only Pool & Hammam turnstiles during operating hours (`ERR_GENDER_ZONE_RESTRICTED`).
   * In an emergency daytime pipe/pump failure (`T-26`), unlocking the turnstile for a male technician requires a **3-Point Protocol**: (1) Female Spa Supervisor physical NFC tap (`confirming visual privacy curtain/evacuation sweep`), (2) Automatic switching of internal maintenance cameras to `PRIVACY_BLUR_MASK`, and (3) Continuous BLE proximity pairing between the technician and the escorting Female Supervisor!

### 11.3 Complete Feature Set & Mathematical Formulas
* **4D Spa & Clinic Appointment Constraint Solver (`SPA-01`):**
  $$\forall b_1 \neq b_2: \quad \left(\text{Therapist}_{b_1} = \text{Therapist}_{b_2} \lor \text{Cabin}_{b_1} = \text{Cabin}_{b_2} \lor \text{Equip}_{b_1} = \text{Equip}_{b_2}\right) \implies \left[s_1, e_1 + \tau_{\text{clean}}\right) \cap \left[s_2, e_2 + \tau_{\text{clean}}\right) = \emptyset$$
  Enforced at the database level via PostgreSQL `EXCLUDE USING gist` (`INV-19`, configurable turnaround $\tau_{\text{clean}} \ge 15\text{ mins}$).

### 11.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Private Bath Suite Emergency Pull-Cord Deadbolt Override (`T-25`):** If a guest pulls the red emergency syncope cord inside a deadbolted Private Bath Suite, the PLC immediately: (1) releases the electronic privacy deadbolt for rescue entry, (2) cuts off hot water inflow and opens the fast drain valve (preventing drowning), and (3) dispatches the Infirmary nurse and lifeguard with a flashing map alert on `GX-04` and `SPA-05`.
* **`S0` Guardrail — Single-Patient Peloid Mud Disposal Gate (`research044`):** Spent therapeutic mud (*Peloid*) is logged per patient session and barred from reuse unless processed through a validated autoclave spore-test batch.

### 11.5 Department Screens, Action Buttons & Shortcuts
* **`SPA-01`** 4D Multi-Venue Spa & Clinic Gantt (`F9`, `Therapist × Cabin × Equipment × Clean Buffer`).
* **`SPA-02`** Medical / FTR Physician Clinical EMR (`ICD-10`, 3D Body Map, Vital-Sign Contraindication Gate).
* **`SPA-03`** Domestic *SGK MEDULA V3* (`Grup A/B/C`) & `SÜDGE` Biometric Session Console.
* **`SPA-04`** International Health Tourism (`KDV 13/l Code 351` Unbundler & `USS/E-Nabız` Sync).
* **`SPA-05`** Private Bath Suites (*Aile Banyoları*) Live Valve SCADA & Maid NFC Sanitization Matrix.
* **`SPA-06`** Gender-Segregated Turnstile, Child Age-Month Cutoff & Sightline Airlock Monitor.
* **`SPA-07`** Peloid Mud Batch & Medical Waste (`EWC 18 01 03*`) Cold-Depot Custody Tracker.
* **`SPA-08`** Smart Locker & UHF-RFID Spa Towel Dispenser Console.
* **`SPA-09`** Therapist Treatment Prim & Retail Upsell Commission Workbench.
* **`SPA-10`** Geriatric Morse Fall-Risk & Hydrotherapy Hoist Scheduler.
* **`GX-04`** 24/7 Property Infirmary (*Revir*), Vaccine Cold-Chain & `112` Emergency Dispatch Console.

### 11.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-136`..`RPT-150` (4D Cabin/Therapist Utilization by Sub-Facility, Clinical Cure Outcomes, SGK `MEDULA` Claim Aging `MV-06`, `KDV 13/l` Zero-VAT Audit Dossier, Private Suite Turnaround & Sanitization Log, Therapist Commission Run, Infirmary Incident & Cold-Chain Log).
* **Owned Tables:** `spa_4d_appointments`, `spa_ftr_treatment_plans`, `spa_clinical_vital_holds`, `spa_medula_sudge_claims`, `spa_aile_banyosu_cycles`, `spa_peloid_mud_batches`, `gx_revir_clinical_encounters`.

### 11.7 Wellness, Thermal & Medical SPA Sub-Facility Feature Elimination Checklist (`SPA-F01` to `SPA-F09`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`SPA-F01`** | **4D Spa & Clinic Constraint Solver (`GiST` Non-Overlap)** | Schedules `Therapist × Cabin × Equipment × Clean` across any number of spa sub-facilities (`INV-19`). | **ADD-ON PACK** |
| **`SPA-F02`** | **Clinical EMR & Vital-Sign Turnstile Lock** | Blocks `40°C+` thermal turnstiles if intake vitals show `BP >= 180/110` or fever (`SPA-02`). | **ADD-ON PACK** |
| **`SPA-F03`** | **Private Bath Suite Valve SCADA & Maid NFC Sanitize** | Enforces `Drain -> Maid NFC Scrub Tap -> Fill` + pull-cord deadbolt rescue (`INV-20`). | **ADD-ON PACK** |
| **`SPA-F04`** | **Configurable Gender-Segregated Turnstiles & Age Gate** | Enforces boy/girl age-in-months cutoffs and 3-point escort for male technicians (`P3-26`). | **ADD-ON PACK** |
| **`SPA-F05`** | **International Health Tourism `KDV 13/l` (`0% VAT`) Gate**| Unbundles clinical FTR procedures (`Window 3 Code 351`) from `10% KDV` room/board (`P3-02`). | **OPTIONAL** |
| **`SPA-F06`** | **Domestic *SGK MEDULA V3* & `SÜDGE` Biometric Bridge** | Submits `FTR Grup A/B/C` claims with `1/day` session cap and palm/finger-vein token (`MV-06`). | **OPTIONAL** |
| **`SPA-F07`** | **Single-Patient Peloid Mud & Autoclave Batch Tracker** | Prevents unsterilized peloid mud reuse and tracks `EWC 18 01 03*` medical waste. | **OPTIONAL** |
| **`SPA-F08`** | **Geriatric Morse Fall-Risk & Hydrotherapy Hoist Sync** | Flags high-fall-risk seniors and reserves ceiling hoist + 2-person transfer assistance. | **OPTIONAL** |
| **`SPA-F09`** | **24/7 Property Infirmary (*Revir*) & `112` Intercept** | Logs emergency encounters, cold-chain fridge probes, and room-phone `112` dial location alerts. | **CORE** |

---

## Chapter 12: Configurable Recreation, Family & Outdoor Activity Sub-Facilities (`ARCHETYPE_KIDS_CLUB`, `ARCHETYPE_ADVENTURE_ACTIVITY`, `ARCHETYPE_EQUIPMENT_RENTAL` & `ARCHETYPE_SPECIALTY_STAY`)

### 12.1 Department Mission, Roles & Composable Sub-Facility Scope
* **Primary Users:** Recreation & Entertainment Director (`L2`), Kids Club Educators & Babysitters (`L1`), Youth / E-Sports Supervisors (`L1`), Adventure Park / Watersports / Equestrian Instructors (`L1/L2`), Ski & Equipment Rental Technicians (`L1/L2`), Excursion / Transfer Coordinators (`L2`), and Pet Hotel Caretakers (`L1`).
* **Operational Problem Solved:** Allows any resort to add **modular recreation sub-facilities** (`Kids Club`, `Adventure/Zipline Park`, `Aquapark`, `Ski/Snowboard Room`, `Watersports/Diving Center`, `Equestrian Club`, `Coinless Arcade`, `Highway Excursions`, `Fireplace Chalets`, or `Pet Hotel`) by choosing from pre-built operational templates—enforcing **cryptographic child custody**, **educator-to-child ratios**, **parental minor waivers (`< 216 months`)**, **hardware equipment calibration (`ISO 11088 DIN`)**, and **highway passenger manifests (`U-ETDS`)**.

### 12.2 Step-by-Step Configurable Recreation Sub-Facility Workflows
1. **Kids Club Sub-Facility (`ARCHETYPE_KIDS_CLUB`) Cryptographic Dual-RFID Custody & Baby Puree KDS (`GX-02`):**
   * **Check-In:** Child (`e.g., 6y 4m / 76 mos`) and Guardian tap wristbands simultaneously on the Kids Club dual reader. `GX-02` verifies the property's configured **Educator-to-Child Staffing Ratio** (`e.g., 1:3 for 0–35m, 1:8 for 36–83m, 1:12 for 84–143m`), requires supervisor acknowledgment of any severe food allergy (`Anaphylactic Peanut`), and releases the turnstile.
   * **Optional 24/7 Baby Puree Kitchen (*Mamahane* KDS):** Parents order salt/sugar-free organic steamed purees (`IDDSI Level 3/4`) via `APP-03`, prepared to order with allergen barcode checks.
   * **Pick-Up Release:** Child can exit **only** when an adult listed in `authorized_guardian_ids[]` (blocking any adult flagged with a court custody restriction!) taps their wristband and matches their check-in photo on the gate tablet.
   * **Workshop Kiln Tracker & `PEGI` Age-Gated Teen E-Sports:** Tracks ceramic/craft items to checkout (`so no child leaves their craft behind`) and evaluates `fn_age_completed_months` on gaming pods to enforce **`PEGI 3 / 7 / 12 / 16 / 18` game launch restrictions** and parent-configured daily screen-time sliders.
2. **Adventure, Zipline, ATV & Watersports Sub-Facility (`ARCHETYPE_ADVENTURE_ACTIVITY`) & *TMK Art. 16* Minor Waiver Gate (`GX-03` & `GX-06`, `P3-05`):**
   * Any participant under **216 completed months (`< 18.0 years`)** is **hard-blocked** (`ERR_MINOR_REQUIRES_GUARDIAN_WAIVER`, `T-21`) from self-signing a Zipline, Climbing Wall, ATV, Watersports, Equestrian, or Ski rental waiver; the turnstile/tablet unlocks only after a verified parent co-signs via NFC wristband tap or biometric `APP-03` approval (`INV-26`).
3. **Ski, Snowboard & Equipment Rental Sub-Facility (`ARCHETYPE_EQUIPMENT_RENTAL`, `GX-09`, `T-31` & `T-32`):**
   * **Ski Binding Torque Calibration (`ISO 11088`):** For mountain/winter resorts (or resorts running ski shuttles), guest enters height, weight (measured on floor scale), age (`in months`), skier type (`I, II, III`), and boot sole length (`mm`) $\rightarrow$ `GX-09` computes the exact **`ISO 11088 DIN Z-Value`** $\rightarrow$ technician mounts boot on the **RS-232 Electronic Binding Tester**; rental release is blocked until the tester returns a cryptographic `TORQUE_TEST_PASS` packet!
   * **Return Shuttle Anti-Stranding Roll-Call Gate (`T-31`):** Every guest boarding a morning mountain/beach/excursion shuttle taps their wristband (`outbound_manifest`). Before the return bus departs, the driver's tablet counts return taps; if any morning passenger has not tapped back on (and has not logged an `EARLY_INDIVIDUAL_RETURN` override), `GX-09` blocks bus departure and fires a **P0 Passenger Stranding Alert**!
   * **Checkout Unreturned Equipment Hold (`T-32`):** Express Check-Out (`PMS-06` / `TV-01`) is hard-blocked (`ERR_UNRETURNED_EQUIPMENT_HOLD`, `INV-27`) until all barcoded skis, poles, scuba gear, bicycles, or locker keys are scanned back into `GX-09`.
4. **Excursion & Airport Transfer Sub-Facility (`GX-07`) with Ministry of Transport `U-ETDS` Gate:**
   * At `T - 30m` before any excursion coach or VIP airport transfer departs onto public highways, `GX-07` submits the passenger/driver/guide manifest via SOAP/REST to **`servis.turkiye.gov.tr` (`U-ETDS`)**, prints the QR-coded **U-ETDS + TÜRSAB Law No. 1618 Road Manifest**, and only then releases the Main Gate ANPR exit barrier (`chk_uetds_gate_release`)!
5. **Specialty Stays (`ARCHETYPE_SPECIALTY_STAY`: Fireplace Chalets `30-Burn Lock` & Pet Hotel) (`GX-05` & `GX-08`):**
   * **Fireplace Villa Chimney Fire Guard (`P3-27`):** For villas/chalets with wood-burning fireplaces, tracks cumulative wood-package burns (`creosote buildup counter`); after **N burns (default `30`)**, `GX-05` hard-blocks (`ERR_CHIMNEY_SWEEP_REQUIRED`) dispatching new firewood until Engineering completes and scans a **Chimney Sweep & Draft Inspection (`OPS-05`)**!
   * **Pet Hotel Sub-Facility (`GX-08`):** Verifies microchip ID, rabies vaccination, and antiparasitic dates before kennel check-in, providing live kennel IP-camera streams and temperature/humidity telemetry in the owner's Super-App.

### 12.3 Department Screens, Action Buttons & Shortcuts
* **`GX-02`** Configurable Multi-Tier Kids Club (Dual-RFID Custody, Ratio Gate, Baby Puree KDS, Kiln Tracker & `PEGI` E-Sports).
* **`GX-03`** Adventure / Zipline / Watersports Sub-Facility & `TMK Art. 16` Parental Waiver Console.
* **`GX-05`** Fireplace Chalets & Glamping (`N-Burn Chimney Sweep Interlock` & Firewood Dispatcher).
* **`GX-06`** Equestrian / Golf / Tennis Sub-Facility (Workload Cap, Weight Limit & Vet/Coach Gate).
* **`GX-07`** Excursions & Transfers (`U-ETDS` & TÜRSAB Law 1618 Gate), Box-Lunch Auto-Order & Coinless RFID Arcade.
* **`GX-08`** Pet Hotel Sub-Facility (Vet Vaccine Gate & Kennel IoT/Camera Console).
* **`GX-09`** Ski & Equipment Rental Room (`ISO 11088 DIN` Binding Tester, Locker Sync & Shuttle Roll-Call).

### 12.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-243`..`RPT-250` (Kids Club Custody & Educator Ratio Audit, Baby Puree Allergen Log, Adventure & Ski Room `ISO 11088 DIN` Waiver/Calibration Log, `U-ETDS` Highway Manifest Archive, Arcade `e-Ticket` Prize WMS Depletion, Fireplace Chimney Sweep Status).
* **Owned Tables:** `gx_miniclub_custody_sessions`, `gx_mamahane_puree_orders`, `gx_ceramic_kiln_items`, `gx_esports_gaming_sessions`, `gx_activity_waivers`, `gx_ski_equipment_rentals`, `gx_ski_shuttle_rollcalls`, `gx_uetds_highway_manifests`, `gx_villa_chimney_burn_logs`, `gx_equestrian_horse_logs`, `gx_pet_hotel_stays`.

### 12.5 Recreation, Kids Club, Equipment Rental & Specialty Stays Feature Elimination Checklist (`REC-F01` to `REC-F09`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`REC-F01`** | **Kids Club Dual-RFID Custody Turnstile & Ratio Gate** | Requires simultaneous Child + Authorized Guardian tap + enforces configurable educator ratios. | **ADD-ON PACK** |
| **`REC-F02`** | **Baby Care (`0–35m`) Kit & 24/7 Puree (*Mamahane*) KDS** | Auto-stages cribs/sterilizers for HK and runs custom salt/sugar-free baby puree orders. | **OPTIONAL** |
| **`REC-F03`** | **`PEGI` Age-Gated Teen E-Sports & Craft Kiln Tracker** | Enforces `PEGI 3..18` game launch limits by age-in-months and tracks workshop crafts to checkout. | **OPTIONAL** |
| **`REC-F04`** | ***TMK Art. 16* Minor Parental Waiver Gate (`<216m`)** | Blocks under-18s from Adventure/Zipline/Ski/Watersports without parent co-sign (`P3-05`). | **ADD-ON PACK** |
| **`REC-F05`** | **Coinless RFID Arcade `e-Ticket` & Prize Shop WMS** | Accumulates won tickets on DESFire EV3 bands, allows sibling pooling, and depletes prize SKUs. | **OPTIONAL** |
| **`REC-F06`** | **Ski / Equipment Rental (`ISO 11088 DIN`) & Shuttle Roll-Call**| RS-232 binding torque tester gate, checkout gear hold (`T-32`), and return bus roll-call (`T-31`). | **OPTIONAL** |
| **`REC-F07`** | **Ministry of Transport `U-ETDS` & TÜRSAB Gate** | Transmits highway passenger manifests to `servis.turkiye.gov.tr` before opening Main Gate barrier. | **CORE** |
| **`REC-F08`** | **Fireplace Villa `N-Burn` Chimney Sweep Lock** | Blocks firewood dispatch after N burns (default 30) until Engineering logs a chimney sweep (`P3-27`). | **OPTIONAL** |
| **`REC-F09`** | **Equestrian Workload Cap & Pet Hotel Sub-Facilities** | Enforces horse daily ride caps/FEI passports and Pet Hotel rabies vaccine/kennel IP cameras. | **OPTIONAL** |

---

# PART VI: CULINARY, F&B POS, COMMERCIAL TENANT LEASING & SUPPLY CHAIN (`WMS`)

## Chapter 13: Front-of-House F&B Service, Multi-Concept Touch POS, Banquet, BLE Bar Control, Retail Minimarket & Third-Party Tenant Leasing Department

### 13.1 Department Mission, Roles & Composable Sub-Facility Scope
* **Primary Users:** F&B Director (`L3`), Outlet Managers (`L2`), Waiters / Sommeliers / Bartenders (`L1`), Outlet Cashiers (`L1`), Minimarket/Deli Clerks (`L1`), and Commercial Leasing Manager (`L2`).
* **Operational Problem Solved:** Runs any number of **dining, cafe, poolside, room-service, and retail minimarket outlets (`ARCHETYPE_FNB_OUTLET` & `ARCHETYPE_RETAIL_MINIMARKET`)** plus optional **leased third-party commercial shops (`ARCHETYPE_LEASED_COMMERCIAL`)**—supporting sub-second offline-capable wristband/card tap payments, nested recipe BOM depletion, severe allergen blocks, high-volume simultaneous banquet/*İftar* waves, 3-second BLE bar bottle audits, and strict tax separation between property-owned outlets and third-party VKN shop tenants.

### 13.2 Step-by-Step F&B POS, Minimarket & Retail Leasing Workflows
1. **Table-Service Order -> Allergen Check -> Backward-Scheduled KDS Fire -> `1/N` Split Payment (`FNB-01` & `FNB-02`):**
   * Waiter taps guest wristband/card at table (`or scans table QR`) $\rightarrow$ `FNB-01` immediately loads the guest's board entitlement (`RO / BB / HB / FB / Ultra-All-Inclusive / Self-Catering`) and flashes any **Severe Food Allergies (`e.g., Celiac Gluten / Peanut`)** from `pms_reservation_companions`.
   * **Backward-Scheduled Multi-Station KDS (`FNB-02`):** If Table 12 orders a `22-minute Ribeye (Grill Station)` and a `6-minute Sea Bass (Fish Station)` for `Course 2`, `FNB-02` fires the Ribeye at `T = 0` and holds the Sea Bass on the Fish screen until `T + 16 minutes` so both plates hit the pass hot at the exact same second!
   * **Check Settlement:** Supports split-by-seat, split-by-item, or `1/N` equal split across multiple wristbands, credit cards (`GMP3 ØKC`), and room folios (`Window 2`).
2. **3-Second BLE Bar Liquor Scale & Full-for-Empty Bottle QR Audit (`FNB-05`):**
   * Every spirit/wine bottle receives a serialized waterproof **QR Stamp (`#BTL-88412`)** upon issue from the Central Beverage Depot (`WMS-04`).
   * At shift close, the bartender places open bottles onto the **Bluetooth (`BLE`) Bar Scale** (`3 seconds per bottle`) $\rightarrow$ `FNB-05` converts gross weight minus tare glass weight and specific gravity ($\rho_{\text{ethanol/sugar}}$) into exact remaining milliliters and compares $\Delta \text{Volume}_{\text{Physical}}$ against $\sum \text{POS\_Pours}_{\text{BOM}}$, flagging any unauthorized free-pouring or watering-down (`> 3% variance`).
   * **Full-for-Empty Crush-Bin Interlock (`INV-25`):** A bar cannot draw a new bottle of premium spirit unless the matching empty bottle's QR stamp is scanned into the optical glass-crush bin!
3. **Resort Minimarket / Deli Sub-Facility (`ARCHETYPE_RETAIL_MINIMARKET`) Variable-Weight Scale Barcode & `+15%` Pre-Auth Buffer (`FNB-03`, `T-28`):**
   * Guests or self-catering owners order fresh butcher meat, deli cheese, and produce at the Resort Minimarket (or via `APP-06`).
   * For app orders of variable-weight items (`e.g., 2.00 kg Lamb Chops`), `APP-06` pre-authorizes a **`+15%` weight tolerance buffer** on the guest's wristband/card; when the clerk weighs the actual cut (`e.g., 1.84 kg` or `2.12 kg`) on the **Digi/Bizerba Networked Scale** and prints the `EAN-13 (Prefix 27/29)` price-embedded barcode, `FNB-03` captures the exact weighed amount and releases the unused pre-auth instantly!
4. **Leased Commercial Street / Arcade Tenants (`ARCHETYPE_LEASED_COMMERCIAL`) & Wristband Clearinghouse (`FNB-04`, `P3-01`):**
   * For resorts with leased boutiques, hair salons, photo studios, or external water-sports concessions, guests pay seamlessly with their Property Wristband across all shops under three configurable legal/fiscal models:
     1. **`Model A` (Independent Third-Party VKN Tenant — Hair Salon, Boutique, Souvenir):** The tenant issues its own GMP3 ØKC fiscal receipt under its own Tax ID (`VKN`). The property acts solely as a **Cashless Payment Clearinghouse (`GL 336.01 Tenant Payable` — Zero Double-VAT!)**, enforces a **Verified Pre-Auth / Escrow Credit Gate (`P3-01`, `INV-08`)**, and retains a **60-day `5%` Chargeback Reserve Holdback**.
     2. **`Model B` (Revenue-Share Consignment Booth — Local Artisans):** Sold on the property's fiscal POS; triggers automatic back-to-back consignment purchase accrual (`GL 153 / 320`) or *e-Gider Pusulası / e-Müstahsil*.
     3. **`Model C` (Fixed-Rent + M-Bus Utility Sub-Meter Recovery):** Bills monthly CPI/TÜFE-indexed base rent plus exact shop electricity, heating (`kWh`), and water (`m³`).

### 13.3 Complete Feature Set & Mathematical Formulas
* **Commercial Lease Rent (`MAG` vs. Turnover Percentage *Ciro Kirası*) & Netting Formula (`FNB-04`):**
  $$\text{MonthlyRent}_{t} = \max\left(\text{MAG}_{\text{Indexed}, t},\; \alpha_t \times \text{NetVerifiedTurnover}_{t}\right) + \text{CAM}_{t} + \text{M-BusUtilities}_{t}$$
  $$\text{NetTenantWire}_{t} = \text{WristbandCollections}_{t} \times (1 - r_{\text{MDR}} - r_{\text{ChargebackHold}}) - \text{MonthlyRent}_{t} \times (1 + \text{KDV}_{20\%})$$
* **High-Volume Simultaneous Banquet / Ramadan *İftar* Wave & Silent *Sahur* Dispatcher (`FNB-07`, `T-29`):**
  * Staggers hot soup/main-course regeneration across satellite ovens synchronized to the local city's **Diyanet *Maghrib (İftar)* Timestamp**, and routes `03:15 AM` *Sahur* / early-departure breakfast boxes to rooms using a silent **"Hang on Door Hook + Silent App Push"** mode if the room is in `DND`!

### 13.4 Statutory, Security & Red-Team Guardrails
* **`S0` Guardrail — Third-Party Tenant `Model A` Unbacked Credit Block (`P3-01`, `INV-08`):** Blocks any third-party shop wristband tap (`ERR_MODEL_A_REQUIRES_PREAUTH_OR_DEPOSIT`) if the guest is on an unbacked cash-only folio without a credit card pre-authorization or prepaid wallet balance.
* **`S0` Guardrail — Severe Allergen POS/KDS Hard Block:** If a waiter rings a dish containing peanuts/shellfish/gluten for a seat whose wristband profile carries `ANAPHYLACTIC_ALLERGY`, `FNB-01` blocks firing to KDS without an explicit Chef/Manager override token.

### 13.5 Department Screens, Action Buttons & Shortcuts
* **`FNB-01`** Multi-Concept Touch Table POS (`Modifier BOMs`, `Seat/Course Fire`, `1/N Split`, `Allergen Shield`).
* **`FNB-02`** Multi-Station Backward-Scheduled Kitchen Display System (`KDS`) & Expo Pass Screen.
* **`FNB-03`** Resort Minimarket & Bakery Barcode + Digi Variable-Weight Scale POS.
* **`FNB-04`** Commercial Tenant Lease, *Ciro Kirası* (`MAG vs. %`) & `Model A/B/C` Clearinghouse.
* **`FNB-05`** 3-Second BLE Bar Liquor Scale & Serialized Bottle QR Audit Console.
* **`FNB-06`** AI Vision Buffet Pan Fill-Level & Food-Waste Scale Monitor.
* **`FNB-07`** Simultaneous Banquet / Ramadan *İftar* Wave & Silent *Sahur* Dispatcher.
* **`FNB-08`** Banquet Bar & Beverage Package Consumption Limiter.
* **`FNB-09`** Room Service & Pool/Beach QR Sun-Lounger Ordering Console.
* **`FNB-10`** GİB *e-Adisyon* & GMP3 ØKC Fiscal Receipt Monitor.

### 13.6 Department Reports & Owned Database Tables
* **Reports:** `RPT-151`..`RPT-165` (Outlet Covers & Average Check by Meal Period, Waiter Upsell Leaderboard, BLE Bar Pour Variance, POS Void/Discount CCTV Audit, Minimarket Shrinkage, Leased Tenant *Ciro Kirası* Settlement `MV-07`).
* **Owned Tables:** `fnb_outlets`, `fnb_pos_checks`, `fnb_pos_check_items`, `fnb_kds_station_tickets`, `fnb_bar_serialized_bottles`, `fnb_bar_ble_scale_audits`, `retail_kapali_sokak_leases`, `retail_tenant_settlements`.

### 13.7 Front-of-House F&B, Minimarket & Retail Leasing Feature Elimination Checklist (`FNB-F01` to `FNB-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`FNB-F01`** | **Touch Table POS, Modifier BOMs & `1/N` Split** | Handles board entitlements, modifier recipe swaps, seat/course fire, and `1/N` check splits. | **CORE** |
| **`FNB-F02`** | **Backward-Scheduled Multi-Station KDS & Allergen Gate** | Synchronizes grill/fish prep times to hit the pass together; blocks anaphylactic allergen orders. | **CORE** |
| **`FNB-F03`** | **Minimarket Variable-Weight Barcode & `+15%` Buffer** | Integrates Digi/Bizerba `EAN-13 (27/29)` scale labels and `+15%` app order pre-auth (`T-28`). | **ADD-ON PACK** |
| **`FNB-F04`** | **Leased Commercial Tenant `Model A/B/C` Clearinghouse** | Separates third-party VKN pass-through (`GL 336.01`, `P3-01` pre-auth gate) from consignment. | **ADD-ON PACK** |
| **`FNB-F05`** | **3-Second BLE Bar Liquor Scale & Crush-Bin QR Gate** | Audits open bottle weight vs. POS pours and enforces empty-bottle QR scan before new issue. | **ADD-ON PACK** |
| **`FNB-F06`** | **Banquet / Ramadan *İftar* Wave & Silent *Sahur* Mode** | Synchronizes kitchen oven waves to local *Maghrib* and delivers `03:15 AM` boxes silently. | **OPTIONAL** |
| **`FNB-F07`** | **Poolside / Beach Sun-Lounger & Cabana QR Ordering** | Guests scan umbrella QR to order drinks/snacks settled via wristband tap on runner arrival. | **OPTIONAL** |
| **`FNB-F08`** | **GİB *e-Adisyon* & GMP3 ØKC Live Fiscal Bridge** | Automatically opens GİB *e-Adisyon* on table fire and binds final GMP3/e-Fatura receipt. | **CORE** |

---

## Chapter 14: Central Commissary Kitchen (`Cook-Chill` HACCP), Butchery (*Kasaphane*), Cost Control & Multi-Depot Warehouse (`WMS`) Department (`PACK-WMS-COMMISSARY`)

### 14.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Executive Chef (`L2`), Sous Chefs & Butcher Master (`Kasapbaşı`, `L2`), Cost Controller (`Maliyet Kontrol Müdürü`, `L2`), Purchasing Manager (`Satınalma Müdürü`, `L2`), Receiving Weighbridge Clerk (`Kantar / Mal Kabul`, `L1`), and Warehouse Storekeepers (`L1`).
* **Operational Problem Solved:** Scales from a single-kitchen hotel store to a **multi-depot resort commissary (`e.g., 68 distributed warehouses, cold rooms, and outlet sub-depots`)**—controlling procurement, cold-chain receiving, local agricultural sourcing (*e-Müstahsil*), carcass butchery yield, ISO 22000 *Cook-Chill* central commissary production, and FEFO stock depletion.

### 14.2 Step-by-Step Procurement, Receiving, Butchery & Kitchen Production Workflows
1. **3-Quote NPV Procurement -> ANPR Weighbridge -> Blind Receiving & Cold-Chain Gate (`WMS-01` & `WMS-02`):**
   * **NPV Bid Comparison (`WMS-01`):** Evaluates supplier quotes by discounting payment terms (`Cash vs. 45-Day Deferred vs. 90-Day Check`) at the daily `TLREF` / benchmark interest rate to select the true lowest **Net Present Value (`NPV`)** cost.
   * **Blind Receiving & Cold-Chain Reject Gate (`WMS-02`):** When a supplier truck arrives at the Receiving Dock, the storekeeper's tablet shows **only the ordered SKUs—never the ordered quantities (`Blind Count`)**! The clerk weighs the goods on the RS-232 dock scale and inserts the Bluetooth core temperature probe (`Frozen <= -18°C`, `Chilled Meat <= +4°C`, `Fresh Fish <= +2°C`). If temperature exceeds the HACCP limit, `WMS-02` automatically locks acceptance (`ERR_COLD_CHAIN_BREACH`) and prints a statutory Rejection Delivery Note (*Red İrsaliyesi*).
2. **Direct Farmer Agricultural Sourcing (*GİB e-Müstahsil Makbuzu*) & Wild Mushroom Safety Gate (`WMS-03`, `T-30`):**
   * When local village farmers or cooperatives deliver non-VAT-registered produce, eggs, honey, or wild forest mushrooms, `WMS-03` weighs the batch, withholds statutory **`2% / 4% GVK Art. 94 Stopaj`**, and issues an instant **GİB `e-Müstahsil Makbuzu`**.
   * **Wild Mushroom Mycologist Gate (`T-30`):** Any wild mushroom SKU (`SKU_WILD_FUNGI`) is hard-blocked (`status = QUARANTINE_AWAITING_MYCOLOGIST`) from entering kitchen stock until the certified Food Engineer / Mycologist uploads a signed inspection photo and releases the batch!
3. ***Kasaphane* (Butchery) Carcass Breakdown & Penny-Exact Cost Conservation (`WMS-06`, `P3-50`):**
   * A whole `240 kg` beef carcass arrives at `380 TRY/kg` (`Total Invoice = 91,200.00 TRY`).
   * The Master Butcher breaks it down on the networked scale into `Tenderloin (Bonfile)`, `Entrecôte (Antrikot)`, `Striploin (Kontrfile)`, `Cubed Stew Meat (Kuşbaşı)`, `Ground Beef (Kıyma)`, `Soup Bones`, and `Trim/Suet Loss`.
   * `WMS-06` allocates the `91,200.00 TRY` across the sub-cuts using **Relative Market-Value Weighting** with last-cut penny reconciliation (`INV-24`: $\sum \text{AllocatedCutCost}_k \equiv 91,200.00\text{ TRY}$, **`0.00 TRY` rounding loss!**) and flags a **`P1_BUTCHERY_YIELD_ANOMALY`** if high-value `Bonfile` weight falls below the biological breed band (`1.6%–2.3%` of carcass weight, `P3-50`)!
4. **Central Kitchen ISO 22000 *Cook-Chill* Blast-Chiller Printer Interlock & `72h` *Şahit Numune* Vault (`WMS-07`):**
   * Under **ISO 22000 HACCP**, cooked bulk sauces/soups/braises must cool from **`+65°C` to `<= +10°C` within `<= 120 minutes`** (and to `+3°C` for cold storage).
   * **Hardware ZPL Printer Lock (`INV-23`):** The Zebra ZPL thermal shelf-life label printer in the Central Kitchen is **physically locked by `WMS-07`** and refuses to print a valid barcode for any *Cook-Chill* batch unless the Blast Chiller's Modbus core probe confirms the `+65°C -> +10°C` curve completed in `<= 120 minutes`!
   * **Mandatory `72-Hour` Witness Sample (*Şahit Numune*) Vault:** For every buffet and banquet dish served, `WMS-07` prints a mandatory `200g` sterile witness-sample QR label (`scanned into the +2°C Witness Fridge and locked from disposal for 72 hours per Ministry of Agriculture Law No. 5996`).

### 14.3 Complete Feature Set & Mathematical Formulas
* **Butchery Relative Market-Value Cost Allocation Formula (`WMS-06`):**
  $$w_k = \frac{Q_k \cdot P_{\text{Market}, k}}{\sum_{j=1}^{M} Q_j \cdot P_{\text{Market}, j}}, \quad \text{UnitCost}_k = \frac{w_k \cdot C_{\text{TotalCarcass}}}{Q_k}$$
* **Monthly Actual vs. Theoretical (`AvT`) Cost of Goods Sold (`SMM`) Variance Formula (`WMS-08`):**
  $$\text{ActualConsumption}_i = \text{OpeningStock}_i + \text{Purchases}_i - \text{TransfersOut}_i - \text{ClosingBlindCount}_i$$
  $$\text{UnexplainedVariance}_i = \text{ActualConsumption}_i - \left(\sum_{m \in \text{POS\_Sold}} q_m \cdot \text{BOM}_{m,i} + \text{LoggedWaste}_i + \text{StaffMealBOM}_i\right)$$
* **Menu Engineering Matrix (`Kasavana & Smith` Stars / Plowhorses / Puzzles / Dogs, `WMS-05`):**
  * Classifies every menu item daily along **Popularity Index** ($\ge 70\% \times \frac{1}{N}$) and **Weighted Contribution Margin** ($P_m - \text{LiveFEFO\_BOM\_Cost}_m$).

### 14.4 Department Screens, Action Buttons & Shortcuts
* **`WMS-01`** 3-Quote NPV Procurement Bidding & Purchase Order Matrix.
* **`WMS-02`** ANPR Weighbridge (*Kantar*), Blind Receiving & Cold-Chain Temperature Probe Gate.
* **`WMS-03`** Farmer *GİB e-Müstahsil Makbuzu* & Wild Mushroom Mycologist Sign-Off Console.
* **`WMS-04`** Multi-Depot FEFO Stock Transfer, Lot Expiry (`SKT`) & Barcode Scanner Hub.
* **`WMS-05`** Nested Multi-Level Recipe BOM, Allergen Matrix & Menu Engineering Studio.
* **`WMS-06`** *Kasaphane* Carcass/Fish Yield & Relative-Value Sub-Cut Cost Allocator.
* **`WMS-07`** Central Kitchen *Cook-Chill* (`120m`) ZPL Printer Interlock & `72h` *Şahit Numune* Vault.
* **`WMS-08`** Monthly Blind Physical Count & Actual vs. Theoretical (`AvT`) Cost Variance Workbench.
* **`WMS-09`** Stewarding Porcelain, Glassware & Silverware Par-Level / Breakage Ledger.

### 14.5 Department Reports & Owned Database Tables
* **Reports:** `RPT-181`..`RPT-195` (F&B Actual vs. Theoretical `AvT` Cost Variance `MV-04`, Butchery Carcass Yield & Breed-Band Audit, Supplier Price Index & NPV Savings, Cold-Chain Rejection Log, FEFO Expiring Lot (`SKT`) Radar, Buffet Waste per Pax, `72h` *Şahit Numune* Compliance Log).
* **Owned Tables:** `wms_depots`, `wms_sku_catalog`, `wms_fefo_inventory_lots`, `wms_purchase_orders`, `wms_blind_receivings`, `wms_emustahsil_vouchers`, `wms_recipe_boms`, `wms_butchery_yield_tests`, `wms_cook_chill_batches`, `wms_witness_samples_72h`.

### 14.6 Central Kitchen, Butchery & Multi-Depot WMS Feature Elimination Checklist (`WMS-F01` to `WMS-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`WMS-F01`** | **3-Quote `TLREF` NPV Procurement & 3-Way Match** | Discounts supplier payment terms to true NPV and matches PO $\leftrightarrow$ Blind Scale $\leftrightarrow$ e-Fatura. | **CORE** |
| **`WMS-F02`** | **Blind Receiving (`Zero PO Qty Shown`) & Cold-Chain Gate**| Forces dock clerks to weigh/count blind and rejects deliveries failing Bluetooth probe temps. | **CORE** |
| **`WMS-F03`** | **Multi-Depot FEFO Stock & Expiring Lot (`SKT`) Engine** | Tracks lot-level expiration dates (`SKT`) and depletes oldest lots first (`FEFO`) across N depots. | **CORE** |
| **`WMS-F04`** | ***Kasaphane* Carcass Yield & `0.00` Cost Allocator** | Allocates carcass cost across sub-cuts by market value (`INV-24`) and checks breed yield bands (`P3-50`). | **ADD-ON PACK** |
| **`WMS-F05`** | **Central Kitchen *Cook-Chill* (`120m`) ZPL Printer Lock** | Physically locks shelf-life label printing unless Blast Chiller cooled `+65°C -> +10°C` in `<=120m`. | **ADD-ON PACK** |
| **`WMS-F06`** | **Mandatory `72-Hour` *Şahit Numune* QR Vault** | Prints and tracks `72h` witness food samples required for Ministry of Agriculture inspections. | **CORE** |
| **`WMS-F07`** | **Farmer *GİB e-Müstahsil* & Wild Mushroom Gate** | Issues `e-Müstahsil` (`2% Stopaj`) at dock and quarantines wild mushrooms for Mycologist sign-off. | **OPTIONAL** |
| **`WMS-F08`** | **AI Vision Buffet Pan Monitor & Waste Scale** | Overhead camera + scale measuring buffet pan depletion and post-meal plate waste (`g/pax`). | **OPTIONAL** |

---

# PART VII: HUMAN RESOURCES, WORKFORCE LIFE-SUPPORT, FINANCE & ACCOUNTING

## Chapter 15: Human Resources (`HR`), Labor-Law Shift Rosters, Statutory Payroll (*Bordro* & `İİK Art. 83 İcra`), Staff Dormitory (*Lojman*), Commuter Shuttles & Uniform *Zimmet* Department

### 15.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** HR & Workforce Director (`L3`), Payroll & *Puantaj* Specialists (`L2`), Staff Dormitory (*Lojman*) & Shuttle Coordinator (`L1/L2`), Occupational Safety Specialist (*İSG Uzmanı*, `L2`), and Uniform/Laundry Room Attendants (`L1`).
* **Operational Problem Solved:** Manages full-time, seasonal, and outsourced hospitality staff—enforcing **Labor Law (`e.g., Turkish Law No. 4857`) shift rules**, calculating statutory *Bordro* and **`İİK Art. 83` wage garnishments (*Maaş Haczi*)**, operating optional **on-site staff dormitories (*Lojman*)**, dynamically right-sizing **daily staff commuter buses (*Personel Servisi*)**, and enforcing **6-department exit clearance (*İlişik Kesme*)**.

### 15.2 Step-by-Step HR, Payroll, *Lojman* & Shuttle Workflows
1. **Demand-Driven Shift Rostering & *4857 Sayılı İş Kanunu* Hard Guardrails (`HR-01`):**
   * Generates weekly departmental shift rosters driven by forecasted room turnovers, banquet BEOs, and Spa/Sub-Facility bookings.
   * **Hard Statutory Roster Blocks (`trg_enforce_4857_shift_rules`):** Blocks publishing any shift assignment that violates: (a) **`>= 11.0 hours` uninterrupted rest between shifts**, (b) **`<= 45.0 hours` regular weekly hours**, (c) **`<= 7.5 hours` night shift** (unless a verified Tourism Sector Written Overtime Consent *Turizm Sektörü Gece Çalışma Muvafakatnamesi* is on file, capped at `11.0h/day`), (d) **`270 hours/year` cumulative overtime cap**, or (e) mandatory weekly 24-hour rest day (*Hafta Tatili*).
2. **Dynamic `T-18h` Staff Commuter Shuttle (*Servis*) Right-Sizing & `T-30m` Missed-Shuttle Early Warning (`HR-04`):**
   * At `14:00` daily (`T - 18h`), `HR-04` aggregates the next day's rostered commuter staff by geocoded city stop and right-sizes the bus fleet (`19-seat Sprinter` vs. `27-seat Midi` vs. `45-seat Coach`).
   * **`T - 30 Minute` Operational Early Warning:** When a morning shuttle departs its city stop and a rostered Breakfast Chef has not tapped their DESFire EV3 badge on the bus reader, `HR-04` alerts the Sous Chef's tablet **35 minutes before shift start** so a standby dormitory (*Lojman*) cook can be called in immediately.
3. **Optional Staff Dormitory (*Lojman*) Bed Assignment & Shift Anti-Sleep-Clash Guard (`HR-04`):**
   * For resorts with staff dormitories, `fn_prevent_lojman_shift_sleep_clash()` **hard-blocks** assigning a Night-Shift worker (`23:00–07:00`) and a Morning-Shift worker (`07:00–15:00`) to the same shared room (`preventing daytime sleep disruption and staff turnover!`).
   * Tracks room M-Bus electricity sub-meters (`configurable free kWh quota per bed; overages prorated by occupied bed-days only if a signed 4857 Art. 32 written consent is on file P3-17`).
4. **Turkish Statutory Payroll (*Bordro*), `SGK MUHSGK` & `İİK Art. 83` Garnishment Waterfall (`HR-03`, `P3-53`):**
   * Computes gross-to-net salary, SGK employer incentives (`5510 5-Point`, `6111`, `İŞKUR`), cumulative income tax brackets (*Gelir Vergisi Dilimleri*), and minimum-wage tax exemptions.
   * **Strict `İİK Art. 83` Garnishment Priority Waterfall (`INV-28`, `P3-53`):** When an employee has multiple court enforcement files (*İcra Dosyaları*), `HR-03` deducts in strict statutory order:
     1. **Priority 1:** Ongoing Monthly Alimony (*Cari Nafaka*) — deducted **`100%` in full** first;
     2. **Priority 2:** Ordinary Debt Garnishments (*Adi Alacak İcraları* + *Birikmiş Nafaka*) — takes **strictly `25%` (`1/4`) of the remaining post-alimony net wage**, paid to the `1st-rank` file by arrival date (*Sıra Cetveli*) until `0.00`;
     3. **Priority 3:** Employer Salary Advances (*Maaş Avansı*) & *Zimmet* deductions — deducted from the remaining `75%` net wage (`requires written consent`).
5. **UHF Uniform Dispenser, *Kıstelyevm* Depreciation & 6-Department Exit Clearance (*İlişik Kesme*, `HR-08`):**
   * Automated UHF uniform cabinet dispenses clean uniforms on a `1 Dirty In = 1 Clean Out` rule.
   * Upon resignation/termination, releasing final severance/pay (`FINAL_TERMINATION_SETTLEMENT`) requires **6 cryptographic clearance sign-offs**: (1) Uniform/Laundry UHF return, (2) *Lojman* bed/key inspection, (3) IT Zebra/Tablet/AD revocation, (4) Security SALTO/Gate badge deactivation, (5) Finance salary-advance settlement, and (6) HR exit interview—with any unreturned item valued strictly at **pro-rata depreciated residual value (*Kıstelyevm*, `P3-17`)**.

### 15.3 Department Screens, Action Buttons & Shortcuts
* **`HR-01`** Demand-Driven Shift Roster & *4857* (`11h Rest / 45h Week / 7.5h Night`) Guard.
* **`HR-02`** Cryptographic DESFire EV3 Staff PDKS Turnstile (`Zero Biometric Template Storage P3-60`) & USALI FTE Cost-Split Console.
* **`HR-03`** Statutory *Bordro*, `SGK MUHSGK` XML & `İİK Art. 83` *İcra* Garnishment Waterfall Workbench.
* **`HR-04`** Staff *Lojman* Bed Matrix (`Anti-Sleep-Clash`), `T-18h` Shuttle Optimizer & UHF Uniform Cabinet.
* **`HR-05`** *6331 İSG-KATİP* Occupational Safety, High-Hazard Certs & Periodic Medical Exam Gate.
* **`HR-06`** Spa, Timeshare Sales & CRO Multi-Touch Commission Vesting Engine.
* **`HR-07`** *İŞKUR* On-the-Job Training Grant Optimizer & Seasonal Staff Onboarding.
* **`HR-08`** 6-Department Exit Clearance (*İlişik Kesme*) & *Kıstelyevm* Severance Release Gate.

### 15.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-196`..`RPT-210` (Monthly *Puantaj* & *Bordro* Register, `SGK MUHSGK` & Incentive Savings, `İİK Art. 83` *İcra* Queue Ledger, *4857* Overtime & Rest-Rule Audit, *Lojman* Occupancy & Sub-Meter Proration, Shuttle Route Utilization & Contractor *Hakediş* SLA Penalty, USALI Schedule 15 FTE Productivity).
* **Owned Tables:** `hr_employees`, `hr_shift_rosters`, `hr_pdks_attendance_logs`, `hr_payroll_runs`, `hr_icra_garnishment_files`, `hr_lojman_beds`, `hr_shuttle_routes_manifests`, `hr_employee_zimmet_items`.

### 15.5 HR, Payroll, *Lojman* & Shuttle Feature Elimination Checklist (`HR-F01` to `HR-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`HR-F01`** | ***4857* Statutory Shift Roster Guard (`11h / 45h / 7.5h`)** | Hard-blocks publishing rosters violating `11h` rest, `45h` weekly regular, or `7.5h` night shift limits. | **CORE** |
| **`HR-F02`** | **Cryptographic DESFire EV3 PDKS (`Zero Biometric`)** | Tracks staff time & attendance via DESFire EV3 challenge-response without KVKK biometric fines (`P3-60`). | **CORE** |
| **`HR-F03`** | **Statutory *Bordro*, `MUHSGK` & `İİK Art. 83` *İcra* Engine** | Computes statutory payroll and deducts `100%` Cari Nafaka then `25%` 1st-rank *İcra* (`INV-28`). | **CORE** |
| **`HR-F04`** | **Staff *Lojman* Bed Matrix & Shift Anti-Sleep-Clash** | Blocks putting night-shift and day-shift workers in the same dormitory room and prorates `>120 kWh` overages. | **ADD-ON PACK** |
| **`HR-F05`** | **Dynamic `T-18h` Shuttle Optimizer & `T-30m` Alert** | Right-sizes commuter bus capacities (`19/27/45-seat`) and alerts Sous Chef `35m` early if cook misses bus. | **ADD-ON PACK** |
| **`HR-F06`** | ***6331 İSG-KATİP* & Medical Exam Expiration Gate** | Blocks scheduling boiler/electrician/kitchen staff whose statutory medical or safety certs expired. | **CORE** |
| **`HR-F07`** | **6-Department Exit Clearance (*İlişik Kesme*) Gate** | Requires Uniform, *Lojman*, IT, Security, Finance, and HR sign-offs before final severance release. | **CORE** |
| **`HR-F08`** | **UHF Uniform Cabinet & *İŞKUR* Grant Optimizer** | Automated `1-dirty-in = 1-clean-out` uniform cabinet and *İŞKUR* OJT grant payroll tracker. | **OPTIONAL** |

---

## Chapter 16: Finance, Dual-Ledger Accounting (`Local GAAP/THP <-> USALI 12th Ed.`), Fiscal E-Docs (`GİB`), Treasury, State Grants (*DYS/E-TUYS*) & CAPEX *Taşeron Hakediş* Department

### 16.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Chief Financial Officer (`CFO`, `L3`), Chief Accountant (`Muhasebe Müdürü`, `L2`), Income Auditor (`Gelirler Kontrol`, `L2`), Accounts Payable / Receivable Clerks (`L1`), Treasury & Bank Specialist (`Finansman`, `L2`), CAPEX Cost Engineer (`Hakediş Mühendisi`, `L2`), and Sworn CPA (`YMM`, `Read-Only Audit`).
* **Operational Problem Solved:** Eliminates dual-entry reconciliation between international hotel management reporting (**USALI 12th Revised Edition**) and local statutory tax accounting (**Turkish Tek Düzen Hesap Planı `THP 100–799`** or local GAAP), automates **GİB e-Transformation** documents, optimizes **bank POS *Valör* (`+1..+38d`)**, defends credit-card chargebacks, maximizes **state investment grants (*DYS / E-TUYS / KVK 32/A*)**, and controls **CAPEX construction subcontractor progress billing (*Taşeron Hakediş*, `PACK-CAPEX-CONSTRUCTION`)**.

### 16.2 Step-by-Step Accounting, Tax, Treasury & CAPEX Workflows
1. **Simultaneous Dual-Ledger Posting (`THP <-> USALI 12th Ed.`) & Month-End Reflection (`FIN-01`):**
   * Every operational posting maps via `fin_dual_chart_mappings` to both a **Statutory Account (`e.g., THP 600.01.010 / 740.02.015`)** and a **USALI 12th Ed. Schedule/Line (`e.g., Schedule 1 Rooms Transient / Schedule 3A Health & Spa`)** (`INV-03`).
   * At month-end, `FIN-01` executes 1-click **`740 -> 741 -> 622` Hizmet Üretim Maliyeti** and **`760/770 -> 761/771 -> 631/632`** reflection vouchers (*Yansıtma Fişleri*).
2. **Full GİB E-Transformation Outbox, VAT Withholding (*Tevkifat*) & Stamp Tax Register (`FIN-02`, `FIN-03`, `FIN-07`):**
   * Automatically routes `e-Fatura` (`B2B VKN registered`), `e-Arşiv` (`B2C/Foreigners`), `e-İrsaliye`, `e-Adisyon`, `e-SMM`, `e-Müstahsil`, `e-Gider Pusulası`, and monthly XBRL-GL **`e-Defter` (*Yevmiye & Kebir*)** with hardware HSM `Mali Mühür` signing.
   * Computes independent-base **`2% Konaklama Vergisi` (`GL 360.04`)**, **`7.5‰ / 3.75‰ TGA Turizm Payı`** (`MV-10`), GİB buyer/seller **VAT Withholding (*KDV Tevkifatı*: `9/10` Security/Cleaning, `4/10` Construction, `5/10` Catering, `2/10` Shuttle)**, and sequential **Stamp Tax (*488 Sayılı Damga Vergisi Defteri*, `P3-06`)**.
3. **Bank Credit Card POS *Valör* Arbitrage & 6-Artifact Chargeback Defense (`FIN-04`):**
   * Reconciles every credit card slip (`Single-Shot` and `2–9 Taksit`) across banks against its contracted *Valör* release date (`+1 to +38 days`) and MDR commission (`MV-11`), recommending whether to hold until maturity or trigger **Early Unblock (*Erken Bloke Çözüm*)** by comparing the bank's early-discount rate against `TLREF`.
   * **15-Second Chargeback Dossier:** Compiles `MRZ/NFC Scan + KBS Receipt + SALTO Door Lock Logs + 5651 Wi-Fi MAC Log + 3DS Cryptogram + ANPR Gate Photo` into a single PDF to defeat fraudulent card-absent disputes (`>94%` win rate).
4. **State Grants (*DYS & E-TUYS*) & *KVK Art. 32/A Tevsi Yatırım* Corporate Tax Reduction (`FIN-08`, `research031`):**
   * **Ministry of Industry *E-TUYS Yatırım Teşvik Belgesi*:** Tracks machinery/equipment procured with **`0% KDV` (*KDV Art. 13/d Code 308*)** and places a hard **5-Year Non-Disposal Lock (*5 Yıl Satılamaz Şerhi*, `T-37`)** on the fixed asset in `FIN-08`.
   * **Expansion Investment (*KVK Art. 32/A Tevsi Yatırım*) Tax Formula:** Computes the exact expansion investment ratio $\rho_{\text{tevsi}} = \frac{\text{CAPEX}_{\text{etuys}}}{\text{GrossFixedAssets}_{\text{GL 250–258}}}$ to apply the **`80%` Reduced Corporate Tax Rate (`reducing corporate tax from 25% to 5%` until the `40% Yatırıma Katkı Tutarı` cap is exhausted!)**.
5. **Construction Subcontractor Progress Billing (*Taşeron Hakediş*) & `GL 258 -> 252/253/255` Capitalization (`FIN-06`, `PACK-CAPEX-CONSTRUCTION`):**
   * For properties building new wings/villas or undergoing renovations, `FIN-06` calculates monthly *Yeşil Defter / Metraj* progress, deducts `15%` Advance Amortization (`GL 179`), `10%` Cash Performance Retention (`GL 326`), Owner-Supplied *E-TUYS* Rebar Over-Wastage Penalty, Subcontractor Worker Cafeteria Turnstile Meals (`P3-16`), Site M-Bus Electricity, `5% GVK Art. 42` Multi-Year Construction Stopaj (`GL 360.01`), and `4/10 KDV2 Tevkifat` (`GL 360.02`).
   * **Hard SGK *Borcu Yoktur* & Minimum Labor (`6.75% Asgari İşçilik`) EFT Gate (`T-36`, `INV-29`):** Bank wire release to any subcontractor is **hard-blocked** unless a valid real-time `SGK Borcu Yoktur` clearance letter is verified and cumulative reported SGK worker payroll meets the statutory construction minimum labor ratio!

### 16.3 Department Screens, Action Buttons & Shortcuts
* **`FIN-01`** Dual-Ledger (`THP 100–799` $\leftrightarrow$ `USALI 12th Ed.`) Live Journal & `741/761/771` Reflection Workbench.
* **`FIN-02`** GİB `e-Fatura / e-Arşiv / e-İrsaliye / e-Adisyon / e-SMM / e-Müstahsil / e-Defter` Outbox.
* **`FIN-03`** `2% Konaklama Vergisi`, `TGA Turizm Payı` & VAT Withholding (*KDV2 Tevkifat*) Worksheet Engine.
* **`FIN-04`** Bank POS *Valör* (`+1..+38d`), Early-Unblock Arbitrage & 6-Artifact Chargeback Dossier Builder.
* **`FIN-05`** City Ledger (`B2B AR`) Credit Limit, Aging & Automated Dunning Workbench.
* **`FIN-06`** CAPEX Construction Subcontractor Progress Billing (*Taşeron Hakediş*), `SGK` Gate & `GL 258` Capitalization.
* **`FIN-07`** Sequential Stamp Tax Register (*488 Sayılı Damga Vergisi Defteri*).
* **`FIN-08`** State Grants (*DYS / E-TUYS 5-Year Lock / KVK 32/A Tevsi Yatırım*) & Fixed-Asset Register.
* **`FIN-09`** *TMS 29 / VUK Mükerrer 298-Ç* Inflation Accounting (`Yİ-ÜFE` Coefficient) Workbench.
* **`FIN-10`** Multi-Property Holding Consolidation & Inter-Company Elimination Console.
* **`FIN-11`** Quarterly Soft-Close & Yearly Merkle-Sealed Hard-Close Console.

### 16.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-196`..`RPT-210` & `MV-01`, `MV-10`, `MV-11`, `MV-13` (3-Ledger Trial Balance vs. GL Control, USALI Schedules 1–14 Departmental P&L, Statutory THP *Mizan* & *Bilanço*, Bank POS *Valör* Cash-Flow Calendar, *Konaklama Vergisi* & *Turizm Payı* Declarations, *E-TUYS* Contribution Tracker, Subcontractor *Hakediş* & Retention Ledger).
* **Owned Tables:** `fin_gl_accounts`, `fin_dual_chart_mappings`, `fin_journal_vouchers`, `fin_journal_lines`, `fin_gib_edocuments`, `fin_pos_settlement_reconciliations`, `fin_stamp_tax_register`, `fin_state_grant_dossiers`, `capex_subcontractor_contracts`, `capex_hakedis_certificates`, `fin_fixed_assets`.

### 16.5 Finance, Accounting, Tax, Grants & CAPEX Feature Elimination Checklist (`FIN-F01` to `FIN-F10`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`FIN-F01`** | **Simultaneous Dual-Ledger (`THP 100–799` $\leftrightarrow$ `USALI 12`)** | Posts every voucher simultaneously to statutory THP and USALI 12th Ed. Departmental P&L (`INV-03`). | **CORE** |
| **`FIN-F02`** | **Full GİB E-Transformation & Hardware HSM `e-Defter`** | Automates `e-Fatura`, `e-Arşiv`, `e-İrsaliye`, `e-Adisyon`, `e-SMM`, `e-Müstahsil`, and `e-Defter`. | **CORE** |
| **`FIN-F03`** | ***Konaklama Vergisi* (`2%`), *Turizm Payı* (`7.5‰`) & *Tevkifat*** | Independent-base `2%` tax calculation, TGA net base (`MV-10`), and automatic KDV2 withholding. | **CORE** |
| **`FIN-F04`** | **Bank POS *Valör* (`+1..+38d`) & Early-Unblock Arbitrage** | Tracks bank POS settlement calendars and compares early-unblock discount rates against `TLREF`. | **CORE** |
| **`FIN-F05`** | **15-Second 6-Artifact Chargeback Defense Builder** | Compiles MRZ/NFC + KBS + SALTO Lock + 5651 Wi-Fi + 3DS + ANPR photo into a 1-click bank dispute PDF. | **CORE** |
| **`FIN-F06`** | **CAPEX Subcontractor *Taşeron Hakediş* & `SGK` Gate** | Automates *Metraj* billing, retention/rebar/meal deductions, and blocks EFT without `SGK` clearance (`INV-29`). | **ADD-ON PACK** |
| **`FIN-F07`** | **State Grants (*DYS / E-TUYS 5-Yr Lock / KVK 32/A*)** | Enforces 5-year non-disposal lock (`T-37`) and computes *KVK 32/A Tevsi Yatırım* `80%` corporate tax cut. | **ADD-ON PACK** |
| **`FIN-F08`** | **Sequential Stamp Tax Register (*488 Damga Vergisi*)** | Assigns sequential *Sıra No* and computes `9.48‰` stamp tax on contracts (`P3-06`). | **CORE** |
| **`FIN-F09`** | ***TMS 29 / VUK 298-Ç* Inflation Accounting Workbench** | Applies `Yİ-ÜFE` purchasing-power coefficients to non-monetary assets (`GL 150/250/500`). | **ADD-ON PACK** |
| **`FIN-F10`** | **Multi-Property Holding Consolidation & Elimination** | Consolidates multi-entity resort holdings with automatic inter-company elimination vouchers. | **OPTIONAL** |

---

# PART VIII: ENGINEERING, MODULAR SCADA, ENVIRONMENTAL, SECURITY & IT INFRASTRUCTURE (`PACK-SCADA-BMS`)

## Chapter 17: Technical Services (`CMMS`), Modular Utility/Pool/Geothermal SCADA, Smart Room (`GRMS`), Wastewater (`AAT`) & *MoTAT* Waste Department

### 17.1 Department Mission, Roles & Composable SCADA Scope
* **Primary Users:** Chief Engineer & SCADA Lead (`Teknik Müdür`, `L2`), HVAC / Boiler / Geothermal Technicians (`L1/L2`), Pool Water-Chemistry Technicians (`L1`), Environmental Engineer (`Çevre Mühendisi`, `L2`), and Commissioning Engineers (`L2`).
* **Operational Problem Solved:** Provides a core **CMMS Preventive Maintenance & Work Order Engine (`OPS-05`)** for every hotel, plus **modular `ARCHETYPE_UTILITY_SCADA_NODE` telemetry plugins** that any property can enable based on its physical infrastructure: **Swimming Pool `ORP/Cl/pH` SCADA (`1..N Pools`)**, **Smart Room `KNX/BACnet GRMS` (`Winter Frost Guard` or `Summer AC Mold Guard`)**, **Geothermal Wellhead & Plate Heat Exchanger (`PHE`) SCADA**, **Biological Wastewater Treatment (`AAT`) SCADA**, and **Ministry of Environment *EÇBS / MoTAT* Waste Custody**.

### 17.2 Step-by-Step Engineering, Modular SCADA & Environmental Workflows
1. **Optional Geothermal Wellhead, Closed-Loop Reinjection & Plate Heat Exchanger (`PHE`) Fouling ($R_f$) SCADA (`OPS-06`):**
   * **$\text{CO}_2$ Anti-Flashing Wellhead Pressure Guard (`INV-21`):** For thermal resorts, geothermal water contains dissolved $\text{CO}_2$ and $\text{Ca(HCO}_3)_2$. If wellhead pressure drops below the flash point (`3.0 bar`), $\text{CO}_2$ outgasses and precipitates massive calcium carbonate ($\text{CaCO}_3$) scale inside pipes within hours! `OPS-06` monitors Modbus wellhead pressure/flow and modulates VFD downhole pumps to keep $P_{\text{wellhead}} \ge P_{\text{flash}}$ at all times.
   * **Statutory *Law No. 5686* Reinjection Mass-Balance ($\ge 99.5\%$):** Continuously verifies that extracted geothermal mass flow matches reinjection well return flow ($\dot{m}_{\text{reinjection}} / \dot{m}_{\text{production}} \ge 99.5\%$), preventing license revocation.
   * **Plate Heat Exchanger (`PHE`) Fouling Resistance $R_f(t)$ Predictor (`M08` — Applicable to Geothermal, District Heating & Chiller PHEs):**
     $$R_f(t) = \frac{1}{U_{\text{actual}}(t)} - \frac{1}{U_{\text{clean}}}, \quad U_{\text{actual}}(t) = \frac{\dot{m}_c c_p (T_{c,\text{out}} - T_{c,\text{in}})}{A \cdot \Delta T_{\text{LMTD}}}$$
     When $R_f(t)$ crosses `0.00018 m²·K/W` (or $\Delta P > 0.8\text{ bar}$), `OPS-06` automatically schedules a **CIP (*Clean-in-Place*) Citric/Sulfamic Acid Descaling Work Order** during low-load night hours.
2. **Multi-Pool Real-Time `ORP / Free-Cl / pH` SCADA & Automatic Turnstile Lockout (`OPS-07`):**
   * Polls Modbus RTU/TCP water-quality analyzers every 30 seconds across all configured swimming/thermal pools (*Ministry of Health Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları Yönetmeliği*).
   * **Hardware Turnstile Interlock (`INV-22`):** If any pool's `Free Chlorine` (`0.6–1.5 ppm` indoor / `1.0–3.0 ppm` outdoor) or `pH` (`6.5–7.8`) drifts outside statutory safety bounds for `> 3 minutes`—or if a lifeguard taps `[Fecal / Vomitus Contamination Alert]` (`triggering 20 ppm hyperchlorination`)—`OPS-07` **automatically locks that pool zone's MIFARE DESFire EV3 entry turnstiles** (`leaving exit lanes free`) and dispatches the Pool Chemist!
3. **8-State Smart Room `GRMS` (`KNX / BACnet`) with Configurable Climate Guard (`OPS-08`):**
   * **Winter Pipe-Freeze Floor (`+6°C` Minimum) vs. Summer Dew-Point Guard:** In cold-climate mountain/continental properties, opening a balcony door when outdoor temperature $< +2°C$ enforces a hard **`+6.0°C` Frost-Protection Minimum Setpoint (`VALVE_MIN_MODULATION_15_PCT`)** so underfloor/radiator pipes never freeze and burst! In coastal summer resorts, opening a balcony door shuts off chilled-water fan coils to prevent condensation mold.
   * **Multi-Occupant Anti-Darkness & Anti-Freeze Guard (`T-33`):** When parents tap into a Spa or Restaurant while a family member remains in the suite/room, `OPS-08` checks `in_room_occupant_count = CheckedIn_Companions - Active_Campus_Zone_Taps` (`plus optional mmWave presence radar`) before entering `TEMPORARY_AWAY` setback—never plunging an occupied room into darkness!
   * **M-Bus Ultrasonic Pipe-Burst Cutoff:** If a room's M-Bus water meter logs continuous flow `> 25 L/min` at `03:00 AM` (or while `VACANT`), `OPS-08` closes the motorized solenoid shutoff valve and dispatches the night plumber.
4. **Optional Biological Wastewater Treatment Plant (`AAT` MBR SCADA) & *MoTAT* Hazardous/Medical Waste Custody (`OPS-10`, `research044`):**
   * **`AAT` SCADA:** Monitors effluent `COD (<90 mg/L)`, `BOD5 (<30 mg/L)`, `TSS (<60 mg/L)`, `pH (6–9)`, and aeration basin Dissolved Oxygen (`DO 2.0–2.8 mg/L`, stepping down VFD blowers to save `20%` electricity). If effluent `COD > 90 mg/L`, automatically closes the landscape-irrigation reuse valve and diverts flow to the emergency buffer basin.
   * ***MoTAT* Medical Waste (`EWC 18 01 03*`) 48-Hour Cold-Depot Gate (`INV-31`):** Clinic/Infirmary infectious medical waste bags are weighed on a Bluetooth scale into the `+4°C` Medical Waste Depot; if any bag reaches `42 hours` (`6h before the 48h statutory limit`), `OPS-10` escalates to the Environmental Engineer.
   * **Kitchen Fryer Oil (`EWC 20 01 25`) Mass-Balance (`>= 65%` Recovery):** Reconciles monthly `WMS-04` fryer oil issued to kitchens against weighed *MoTAT* waste-oil drums, flagging sink-dumping or theft if recovery drops below `65%`.
5. **120-Point New Room/Villa Commissioning (*Geçici Kabul*, `OPS-15`):**
   * Enforces 120 granular checks across **MEP (`001–030`)**, **Smart Building KNX/M-Bus/Wi-Fi 6 (`031–060`)**, **Acoustic/Thermal Envelope (`061–090`)**, and **HK Unit *Demirbaş* (`091–120`)** before flipping a newly built/renovated unit to `RENTABLE_IN_PMS` and triggering `GL 258 -> 252/253/255` capitalization (`fn_commission_and_capitalize_unit`).

### 17.3 Department Screens, Action Buttons & Shortcuts
* **`OPS-05`** CMMS Preventive Maintenance, Spare Parts & Mobile Technician Work-Order Console.
* **`OPS-06`** Geothermal / Boiler / Chiller Plant & PHE Fouling ($R_f$) SCADA Console.
* **`OPS-07`** Multi-Pool Real-Time `ORP / Free-Cl / pH` Chemistry SCADA & Turnstile Lockout Console.
* **`OPS-08`** Smart Room `GRMS` (`KNX / BACnet Climate Guard`) & M-Bus Leak Valve Cutoff Console.
* **`OPS-10`** Biological Wastewater (`AAT`) SCADA, *MoTAT* Medical Waste (`48h`) & Fryer-Oil Mass-Balance Console.
* **`OPS-15`** 120-Point New Unit Commissioning (*Geçici Kabul* Punch List) Console.

### 17.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-211`..`RPT-225` & `MV-15` (Geothermal/Boiler Plant & PHE Fouling $R_f$ Trend, Multi-Pool Hourly Ministry Chemistry Log, `AAT` Effluent SKKY Table 21 Compliance, *MoTAT* Waste Manifest & Fryer Oil Mass-Balance, GSTC Scope 1/2/3 Carbon & Water per Occupied Room-Night, CMMS SLA & MTTR).
* **Owned Tables:** `scada_geothermal_readings`, `scada_pool_chemistry_logs`, `iot_grms_room_states`, `env_aat_wastewater_telemetry`, `env_waste_motat_manifests`, `esg_daily_sustainability_metrics`, `ops_cmms_work_orders`, `capex_unit_commissioning_checklists`.

### 17.5 Engineering, Modular SCADA & Environmental Feature Elimination Checklist (`ENG-F01` to `ENG-F08`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`ENG-F01`** | **CMMS Preventive Maintenance & Mobile Technician App** | Dispatches plumbers/electricians with room OOO/OOS triggers and spare-part inventory deduction. | **CORE** |
| **`ENG-F02`** | **Geothermal Wellhead (`>=3.0 bar`), Reinjection & PHE $R_f$ SCADA** | Prevents $\text{CO}_2$ pipe scaling (`INV-21`), verifies `>=99.5%` reinjection (`Law 5686`), and predicts PHE CIP descaling. | **ADD-ON PACK** |
| **`ENG-F03`** | **Multi-Pool `ORP / Free-Cl / pH` SCADA & Turnstile Lockout** | Polls pool chemistry every `30s` and physically locks pool entry turnstiles on out-of-spec water (`INV-22`). | **ADD-ON PACK** |
| **`ENG-F04`** | **Smart Room `GRMS` (`Climate Guard` & Multi-Occupant Guard)**| Keeps heating `>=+6°C` in winter frosts (or cuts AC in summer) and never cuts power while family remains inside (`T-33`). | **ADD-ON PACK** |
| **`ENG-F05`** | **M-Bus Ultrasonic Pipe-Burst Solenoid Shutoff** | Detects `>25 L/min` night/vacant water leaks via M-Bus and closes motorized room shutoff valve. | **ADD-ON PACK** |
| **`ENG-F06`** | **Wastewater (`AAT`) SCADA & Irrigation Valve Interlock** | Monitors `COD / BOD5 / DO`, modulates VFD blowers (`-20% kWh`), and blocks irrigation reuse if `COD > 90`. | **OPTIONAL** |
| **`ENG-F07`** | ***MoTAT* Medical Waste (`48h`) & Fryer-Oil (`>=65%`) Gate** | Enforces `+4°C` `48h` medical waste evacuation (`INV-31`) and audits kitchen fryer-oil recovery. | **CORE** |
| **`ENG-F08`** | **120-Point New Unit Commissioning (*Geçici Kabul*)** | Enforces 120 MEP/KNX/Envelope/HK checks before activating newly built units and capitalizing `GL 258`. | **ADD-ON PACK** |

---

## Chapter 18: Property Security, ANPR Gates, NFC Guard Patrols, *6331 İSG* Contractor Gate, Hot-Work Fire Permits, Seismic/Fire Mustering & Vehicle Fleet (`UTTS`) Department

### 18.1 Department Mission, Roles & Configurable Scope
* **Primary Users:** Security Chief (`Güvenlik Müdürü`, `L2`), Gatehouse & Patrol Guards (`L1`), Fire Safety Officers (`L1/L2`), and Fleet & Dispatch Coordinator (`Ulaştırma Şefi`, `L2`).
* **Operational Problem Solved:** Secures properties of any footprint (`from single-entry city hotels to multi-gate forested resorts`), prevents fires during maintenance (`Hot-Work Permits`), blocks uncertified subcontractor workers at the service gate (*6331 Sayılı İSG Kanunu*), coordinates **AFAD seismic/fire emergency mustering**, and manages the property's **vehicle & EV buggy fleet** under seasonal tire rules and GİB `UTTS` fuel auditing.

### 18.2 Step-by-Step Security, Fire-Safety, Mustering & Fleet Workflows
1. **ANPR Vehicle Gate Control, Contractor *6331 İSG* Gate & CCTV Audit Bookmarking (`OPS-12` & `OPS-13`):**
   * **ANPR Vehicle Gate (`OPS-12`):** Matches plates against in-house guests, pre-registered arrivals, club/timeshare owners, and supplier PO delivery slots (`WMS-02`).
   * **Contractor *6331 İSG* Turnstile Lock (`OPS-13`):** Subcontractor workers tapping at the Service Gate turnstile are **physically blocked from entry** if any of 4 documents in `hr_contractor_workers` is missing or expired: (1) Active `SGK İşe Giriş Bildirgesi`, (2) High-Hazard `İSG` Safety Training Certificate, (3) Valid Periodic Medical Exam (*Ağır ve Tehlikeli İşler Raporu*), or (4) Vocational Competence Certificate (*Mesleki Yeterlilik Belgesi*).
   * **ONVIF CCTV Audit Bookmarking (`OPS-12`):** Every high-risk transaction (`POS Void > Threshold`, `Cash Drawer Open Without Sale`, `Wedding Safe Open`, `Manual Gate Barrier Override`, `UTTS Fuel Dispenser Anomaly`) automatically bookmarks the exact timestamped `RTSP` video clip from the overhead camera!
2. **Hot-Work Permit (*Sıcak İş İzni*) & `+60m` Smolder NFC Gate (`OPS-13`):**
   * Before any welding, grinding, or roof-torch work begins on property:
     1. `OPS-13` requires a digital `HOT_WORK_PERMIT` (`max 4 hours`) with an assigned **Fire Watcher (*Yangın Gözcüsü*)** and fire extinguisher barcode scan.
     2. Temporarily switches **only the specific work zone's optical smoke head** to `THERMAL_RATE_OF_RISE_ONLY` (never disabling the building's fire panel!) with an automatic 4-hour hard restore timer.
     3. **Mandatory `T + 30m` & `T + 60m` Post-Work Smolder NFC Check:** The permit **cannot close** (and escalates a P0 alarm at `T + 65m`) until the Fire Watcher physically returns to the work site 30 and 60 minutes after welding stops, taps the zone's NFC checkpoint, and uploads a clear thermal/visual photo!
3. **Perimeter NFC Guard Patrol & 90-Second "Man-Down" Alarm (`OPS-12`):**
   * Night guards tap weatherproof NFC checkpoints along randomized perimeter routes; if the guard's rugged device accelerometer detects a fall followed by **90 seconds of immobility (`Man-Down`)**, `OPS-12` sounds a P0 alarm at the Security Command Center with the guard's live GPS/BLE coordinates.
4. **Seismic / Fire Emergency Fail-Open & Live RFID Mustering (`OPS-14`, `F12`):**
   * Connects the property's fire alarm panel and optional triaxial seismic accelerometer (`P-wave / PGA threshold`) directly to `OPS-14` and hardware dry-contact relays:
     1. **Instant Fail-Open (`Law 12`):** All turnstiles and vehicle barriers drop into **hardwired free-wheeling fail-open mode** (`zero anti-passback on exit lanes`).
     2. **Live RFID/BLE Mustering & Priority Extraction Roster:** As guests and staff gather at `Muster Points A, B, C`, mobile UHF/NFC readers check them off in real time while `OPS-14` generates an instant **Priority Rescue & Extraction List** sorted by last-seen room/zone for **wheelchair users (`ADA`), elderly/FTR patients, and families with infants (`<24m`)**!
5. **Property Vehicle Fleet, GİB `UTTS` Fuel Audit & Seasonal Winter Tire Mandate (`OPS-09`, `T-39`):**
   * **Configurable Seasonal Winter Tire & Snow-Chain Gate (`INV-32`, `T-39`):** For properties in winter-mandate provinces (`default Nov 15 – Apr 15`), `fn_enforce_winter_tire_mandate()` **hard-blocks** dispatching any off-campus highway vehicle unless `tire_season_mounted = 'WINTER'`, `tire_tread_depth_mm >= 4.00`, and `snow_chains_onboard = TRUE`!
   * **GİB `UTTS` Fuel Dispenser vs. CAN-Bus / Engine-Hour Siphoning Audit:** Cross-checks fuel pumped via the mandatory *Ulusal Taşıt Tanıma Sistemi (`UTTS`)* nozzle ring against vehicle CAN-bus tank level delta (`or Liters / Engine Operating Hour for tractors and diesel generators`), flagging any `> 3%` fuel siphoning anomaly.

### 18.3 Department Screens, Action Buttons & Shortcuts
* **`OPS-09`** Property Vehicle Fleet, `UTTS` Fuel Audit, Utility Tractor Map & Seasonal Winter Tire Gate.
* **`OPS-12`** ANPR Gate Control, NFC Guard Tours, EV Buggy Dispatch & CCTV Audit Bookmarks.
* **`OPS-13`** Contractor *6331 İSG* Turnstile Gate & Hot-Work Permit (`+60m` Smolder NFC Check).
* **`OPS-14`** Emergency Seismic / Fire Command (`F12`), Turnstile Fail-Open & Live RFID Mustering Console.

### 18.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-226`..`RPT-235` (ANPR Gate Vehicle Log, Guard Patrol SLA, Contractor *6331 İSG* Blocked Entry Log, Hot-Work Permit & Smolder Audit, Seismic/Fire Mustering Drill Speed, Fleet `UTTS` Fuel vs. CAN-Bus Variance, Generator/Tractor Engine-Hr Log).
* **Owned Tables:** `ops_anpr_gate_events`, `ops_guard_patrol_checkpoints`, `ops_contractor_isg_clearances`, `ops_hot_work_permits`, `ops_emergency_muster_sessions`, `ops_campus_fleet_vehicles`, `ops_fleet_utts_fuel_logs`, `ops_electric_buggies`.

### 18.5 Security, Fire-Safety, Mustering & Fleet Feature Elimination Checklist (`SEC-F01` to `SEC-F07`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`SEC-F01`** | **ANPR Vehicle Gates & ONVIF CCTV Audit Bookmarking** | Matches vehicle plates at gates and bookmarks `RTSP` video clips on POS voids, safe opens, or overrides. | **CORE** |
| **`SEC-F02`** | **Contractor *6331 İSG* Service-Gate Turnstile Lock** | Physically blocks subcontractor workers lacking active `SGK`, High-Hazard `İSG`, or Medical Exam certs. | **CORE** |
| **`SEC-F03`** | **Hot-Work Fire Permit & `+60m` Smolder NFC Gate** | Requires `+30m` and `+60m` post-welding NFC tap + photo before closing any hot-work permit. | **CORE** |
| **`SEC-F04`** | **Seismic / Fire Fail-Open & Live RFID Mustering** | Drops all turnstiles to free-wheeling fail-open and builds ADA/Infant priority rescue lists (`F12`). | **CORE** |
| **`SEC-F05`** | **Seasonal Winter Tire (`>=4.0mm`) & Snow-Chain Gate (`T-39`)**| Hard-blocks highway vehicle dispatch during configured winter dates without winter tires/chains (`INV-32`). | **ADD-ON PACK** |
| **`SEC-F06`** | **GİB `UTTS` Fuel vs. CAN-Bus / Engine-Hour Siphoning Audit**| Reconciles `UTTS` fuel pumped against CAN-bus tank level and tractor/generator engine hours (`>3%` alert). | **ADD-ON PACK** |
| **`SEC-F07`** | **Perimeter NFC Guard Patrol & `90s` Man-Down Alarm** | Tracks randomized guard NFC tours and triggers P0 alarm if accelerometer detects `90s` fall immobility. | **ADD-ON PACK** |

---

## Chapter 19: Property IT, Micro-VLAN Cybersecurity, Law No. 5651 TÜBİTAK WORM Logger & 48-Hour Offline Edge HA Cluster Department

### 19.1 Department Mission, Roles & Deployment Topology Scope
* **Primary Users:** IT & Cybersecurity Director (`BT Müdürü`, `L2/L3`), Network & Systems Engineers (`L2`), and Helpdesk Technicians (`L1`).
* **Operational Problem Solved:** Supports both **Pure Cloud SaaS** deployment (for urban hotels with redundant fiber) and **Hybrid 3-Node Local Edge HA Cluster** deployment (for mountain, forest, or island resorts requiring **48-hour zero-downtime local autonomy** when external fiber trunks are severed)—isolating per-room Wi-Fi 6 casting via `PPSK`, seamlessly re-binding Wi-Fi sessions during room moves, and maintaining a **cryptographically signed Law No. 5651 TÜBİTAK WORM log vault**.

### 19.2 Step-by-Step IT, 5651 & Offline Edge Workflows
1. **Check-In Per-Room `PPSK` Wi-Fi Provisioning & Seamless Room-Move `RADIUS CoA` (`OPS-11`, `P3-25`):**
   * Upon check-in (`or via 5651 SMS OTP for day visitors`), the guest's devices bind to a dynamic **Per-Stay Private Pre-Shared Key (`PPSK`) micro-VLAN** (`allowing AirPlay/Chromecast strictly to their own room's Smart TV while blocking cross-room mDNS discovery`).
   * **Seamless Room-Move Re-Binding (`T-34`, `P3-25`):** If a guest moves from Room `204` to Suite `508` mid-stay, `OPS-11` sends a **RADIUS `CoA` (*Change of Authorization*)** packet that re-tags their active MAC sessions to `508` in `< 100 ms`—zero dropped video calls and zero captive-portal re-login!
2. **Nightly Law No. 5651 Log Hashing & TÜBİTAK `RFC 3161` Time-Stamp Vault (`OPS-11`):**
   * Every night at `00:05`, `OPS-11` compiles all guest/staff DHCP and NAT port-range translations (`it_5651_wifi_auth_sessions`), computes a `SHA-512` digest, obtains an official cryptographic **TÜBİTAK Kamu SM `RFC 3161` Time-Stamp Token (`Zaman Damgası`)**, and locks the archive in WORM storage for **2+ years (`it_5651_tubitak_daily_archives`)**.
3. **48-Hour WAN Fiber-Cut Survival (`Hybrid Edge Island Mode`, `T-40`):**
   * For properties deploying the **On-Premise 3-Node High-Availability Edge Cluster (`Patroni PostgreSQL 17.11 + Synchronous Standby + NATS JetStream + Redis Sentinel`)**:
     * When external ISP fiber trunks are severed by a storm or construction cut (`T-40`), **100% of property operations continue at sub-millisecond LAN speed** (Reception check-in/out, DESFire EV3 wristband encoding, `<50ms` lost-band multicast freeze, SALTO locks, turnstiles, F&B POS/KDS outlets, LAN fiscal EFT-POS, 4D Spa, and Pool/Plant SCADA).
     * Outbound government/cloud payloads (`KBS`, `GİB e-Fatura/e-Arşiv`, `MEDULA`, `U-ETDS`, `OTA ARI`) queue deterministically in `nats_jetstream_outbox` with idempotency keys (`Law 15`) and flush in chronological order the instant WAN connectivity returns!

### 19.3 Department Screens, Action Buttons & Shortcuts
* **`OPS-11`** Property IT, Micro-VLAN Firewall, Law No. 5651 TÜBİTAK WORM Logger, IPTV Privacy Wipe & Edge HA Cluster Console (`[Verify TÜBİTAK 5651 Token]`, `[Force Room IPTV Wipe]`, `[Simulate WAN Fiber Cut]`).

### 19.4 Department Reports & Owned Database Tables
* **Reports:** `RPT-251`..`RPT-255` (Law No. 5651 TÜBİTAK Daily Time-Stamp Audit, Edge Cluster Replication & Failover Health, IPTV Checkout Privacy Wipe Log, Offline Outbox Queue Drain Audit, Hardware Terminal Heartbeat Matrix).
* **Owned Tables:** `it_5651_wifi_auth_sessions`, `it_5651_tubitak_daily_archives`, `it_edge_cluster_nodes`, `it_offline_sync_outbox`.

### 19.5 Property IT, 5651 WORM & Offline Edge Feature Elimination Checklist (`IT-F01` to `IT-F05`)
| Feature ID | Feature Name | Concrete Operational Function | Tier |
| :--- | :--- | :--- | :---: |
| **`IT-F01`** | **3-Node On-Premise Edge HA Cluster (`48h` Island Mode)** | Runs Patroni PG 17.11 + NATS JetStream locally so resorts survive 48h WAN fiber cuts (`T-40`). | **ADD-ON PACK** |
| **`IT-F02`** | **Law No. 5651 TÜBİTAK `RFC 3161` WORM Logger** | Logs DHCP/NAT port ranges and signs daily `SHA-512` archives with TÜBİTAK Kamu SM time-stamps. | **CORE** |
| **`IT-F03`** | **Per-Room `PPSK` Micro-VLAN & `<100ms` `RADIUS CoA`** | Isolates Smart TV casting per room and re-tags Wi-Fi sessions seamlessly on room moves (`P3-25`). | **CORE** |
| **`IT-F04`** | **Checkout Smart TV (`IPTV`) Credential Wipe** | Remotely clears Netflix/YouTube tokens and pairing cache the millisecond a room checks out. | **CORE** |
| **`IT-F05`** | **Offline Government Outbox (`KBS / GİB / MEDULA / U-ETDS`)**| Queues statutory payloads during WAN outages and flushes idempotently (`Law 15`) upon reconnection. | **CORE** |

---

# PART IX: SYSTEM-WIDE CONSOLIDATED MATRICES, RED-TEAM GUARANTEES & MIGRATION PLAYBOOK

## Chapter 20: Consolidated 115-Screen Directory & Global Hotkey Grammar (`F1`–`F12`)
*(Full button-by-button and API-endpoint specification archived in [`llm-notes/archive/research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md))*

| Screen Range | Department / Commercial Module Suite | Count | Screen IDs & Titles |
| :--- | :--- | :---: | :--- |
| **`EXEC-01`..`06`** | Executive Governance, Sub-Facility Builder, Seat Licensing & QMS | **6** | `01` God View 3D/2D, `02` Zero-PII AI Copilot, `03` Maker-Checker Hub, `04` Constant Panel, Sub-Facility Builder & Seat Licensing, `05` Soft-Delete & GDPR/KVKK Shredder, `06` 7-Authority Inspection Radar |
| **`PMS-01`..`15`** | Front Office, CRS, RMS, MICE, B2B & Seat-Licensed CRO | **15** | `01` Hybrid & Lock-Off Tape Chart, `02` Fast Quote, `03` Express Check-In & KBS, `04` DESFire EV3 Encoder, `05` 4-Window Split Folio, `06` GMP3 Cashiering, `07` Mass Turnover Wave, `08` Group Rooming & Congress, `09` Golden Profile, `10` Online Night Audit, `11` 2-Way Channel Mgr, `12` AI Total-RMS, `13` MICE BEO & Wedding Safe, `14` B2B Tour Op Contracts, `15` CRO Call Center & WhatsApp 3DS |
| **`TS-01`..`12`** | Timeshare (*Devremülk*), Vacation Club & KMK HOA (`PACK-TIMESHARE-HOA`) | **12** | `01` Fractional *Tapu* Matrix, `02` Sales Tour *Çark*, `03` 6502 Handwritten OCR Gate, `04` 14-Day *Cayma* Escrow, `05` *Senet* Barcode Vault, `06` Owner Elections & Split-Week, `07` ClubPoints & RCI, `08` KMK *Aidat* & Simple `5%` Cap, `09` M-Bus Sub-Meters, `10` Rental Pool (`20% Stopaj`), `11` Secondary Resale & `ROFR`, `12` *Hukuk/İcra* & General Assembly |
| **`SPA-01`..`10`** | Composable Wellness, Thermal & Medical SPA (`PACK-SPA-WELLNESS`) | **10** | `01` 4D Multi-Venue Spa Gantt, `02` Medical/FTR EMR, `03` SGK `MEDULA V3` & `SÜDGE`, `04` Health Tourism (`KDV 13/l`), `05` Private Bath Suites SCADA, `06` Gender Turnstile & Airlocks, `07` Peloid Mud & Medical Waste, `08` Smart Lockers & Towels, `09` Therapist Commissions, `10` Geriatric Fall-Risk & Hoist |
| **`FNB-01`..`10`** | Front-of-House F&B POS, KDS, Minimarket & Retail Leasing | **10** | `01` Touch Table POS, `02` Backward-Scheduled KDS, `03` Minimarket Scale POS, `04` Commercial Tenant Leasing (`Model A/B/C`), `05` 3s BLE Bar Scale, `06` AI Vision Buffet Monitor, `07` Banquet / *İftar & Sahur* Wave, `08` Banquet Beverage Limiter, `09` Room/Lounger QR Order, `10` *e-Adisyon* & GMP3 Monitor |
| **`WMS-01`..`09`** | Multi-Depot Warehouse, Weighbridge, Butchery & Central Kitchen | **9** | `01` 3-Quote NPV Bidding, `02` Weighbridge & Blind Receiving, `03` Farmer *e-Müstahsil* & Mushroom Gate, `04` Multi-Depot FEFO Transfers, `05` Nested Recipe & Menu Engineering, `06` *Kasaphane* Carcass Yield, `07` *Cook-Chill* (`120m`) Printer Lock & `72h` Witness Vault, `08` Monthly `AvT` Cost Variance, `09` Porcelain Breakage |
| **`FIN-01`..`11`** | Finance, Dual-Ledger (`THP/USALI`), Tax, Grants & CAPEX | **11** | `01` Dual-Ledger Journal, `02` GİB E-Doc Outbox, `03` *Konaklama Vergisi*, *Turizm Payı* & *Tevkifat*, `04` Bank POS *Valör* & Chargeback Dossier, `05` City Ledger AR, `06` Subcontractor *Taşeron Hakediş* & `SGK` Gate, `07` Stamp Tax Register, `08` State Grants (*DYS/E-TUYS/KVK 32/A*), `09` *TMS 29* Inflation, `10` Holding Consolidation, `11` Soft/Hard Close |
| **`OPS-01`..`15`** | Housekeeping, Modular SCADA, IT & Property Security | **15** | `01` HK Turnover Gantt, `02` Maid *Demirbaş* Tablet, `03` 48h DND Welfare Check, `04` UHF Linen & Li-Ion Gate, `05` CMMS Work Orders, `06` Geothermal/Boiler SCADA, `07` Multi-Pool Chemistry SCADA, `08` Smart Room `GRMS` (`Climate Guard`), `09` Vehicle Fleet (`UTTS`/Winter Tire), `10` Wastewater `AAT` & *MoTAT*, `11` Law 5651 & Edge HA, `12` ANPR Gate & Guard Tours, `13` *6331 İSG* & Hot-Work Permit, `14` Seismic/Fire Mustering, `15` 120-Point Commissioning |
| **`HR-01`..`08`** | Human Resources, *4857* Roster, *Bordro*, *Lojman* & Shuttles | **8** | `01` *4857* Shift Roster, `02` DESFire EV3 PDKS, `03` *Bordro*, `MUHSGK` & `İİK 83 İcra`, `04` *Lojman* Bed Matrix & Shuttle Optimizer, `05` *İSG-KATİP* & Medical Gate, `06` Commission Vesting, `07` *İŞKUR* Grants, `08` 6-Point Exit Clearance (*İlişik Kesme*) |
| **`GX-01`..`19`** | Guest Relations, Composable Recreation Sub-Facilities, App, Kiosk & TV | **19** | `01` Omnichannel Concierge, `02` Multi-Tier Kids Club (*Mamahane/Kiln/PEGI*), `03` Adventure Sub-Facility (`TMK 16` Waiver), `04` *Revir* Infirmary, `05` Fireplace Chalets (`N-Burn` Lock), `06` Equestrian/Sports Sub-Facility, `07` Excursions (`U-ETDS`) & Arcade, `08` Pet Hotel, `09` Ski/Equipment Rental (`ISO 11088 DIN`), `10` *Şikayetvar* & LQA, `11` State Protocol (`Ring-0`), `12..17` White-Label Super-App (`APP-01..06`), `18` Kiosk (`KSK-01`), `19` Smart TV (`TV-01`) |

---

## Chapter 21: Consolidated 255-Report Index & 15 Real-Time Reconciliation Materialized Views (`MV-01`..`MV-15`)
*(Complete column-by-column definitions and SQL/ClickHouse formulas archived in [`llm-notes/archive/research047_complete_255_report_columns_formulas_filter_encyclopedia.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research047_complete_255_report_columns_formulas_filter_encyclopedia.md))*

* **Category A (`RPT-001`..`RPT-035`):** Front Office, Occupancy, Lock-Off Yield, `KBS` Police Reconciliation (`MV-02`) & Cashier Shift Reports (35 Reports).
* **Category B (`RPT-036`..`RPT-060`):** Three-Ledger Trial Balance (`MV-01`), 4-Window Folio Routing, Foreign Currency & City Ledger Aging Reports (25 Reports).
* **Category C (`RPT-061`..`RPT-090`):** AI Total-RMS, `FPLOS` Bid-Price, OTA Channel Mix, VCC Aging & Seat-Licensed Call Center (`CRO`) Conversion Reports (30 Reports).
* **Category D (`RPT-091`..`RPT-105`):** MICE Banquet BEO Profitability, *TİTCK* Pharma Congress Audit (`MV-09`), Weddings & B2B Tour Operator `EB` Burn-Down Reports (15 Reports).
* **Category E (`RPT-106`..`RPT-135`):** Timeshare (*Devremülk*) Sales `VPG`, 14-Day *Cayma* Escrow (`MV-08`), *Senet* Maturity, KMK *Aidat* Simple `5%` Arrears (`MV-03`), ClubPoints IFRS 15 (`MV-05`), M-Bus Sub-Meters & Rental Pool `GVK 70 Stopaj` (`MV-12`) Reports (30 Reports).
* **Category F (`RPT-136`..`RPT-150`):** Composable 4D Wellness/Medical SPA Sub-Facilities, FTR Outcomes, SGK `MEDULA V3` (`MV-06`), `KDV 13/l` (`0% VAT`) Dossiers & Private Bath Suite Sanitization Reports (15 Reports).
* **Category G (`RPT-151`..`RPT-165`):** F&B POS Covers, BLE Bar Pour Variance, Buffet Waste & Leased Commercial Tenant *Ciro Kirası* (`MV-07`) Reports (15 Reports).
* **Category H (`RPT-166`..`RPT-180`):** Housekeeping Mass Turnover Velocity, Unit *Demirbaş* Recovery, 48h DND Welfare & UHF-RFID Laundry Reports (15 Reports).
* **Category I (`RPT-181`..`RPT-195`):** Multi-Depot WMS, Weighbridge, Farmer *e-Müstahsil*, *Kasaphane* Carcass Yield, *Cook-Chill* HACCP & Monthly `AvT` Food Cost Variance (`MV-04`) Reports (15 Reports).
* **Category J (`RPT-196`..`RPT-210`):** HR *4857* Rosters, Statutory *Bordro*, `MUHSGK`, `İİK Art. 83` *İcra* Waterfall, *Lojman*, Shuttle Optimization, USALI Schedules 1–14, Bank POS *Valör* (`MV-11`), *Konaklama Vergisi / Turizm Payı* (`MV-10`), State Grants (*DYS/E-TUYS*) & Subcontractor *Taşeron Hakediş* (`MV-13`) Reports (15 Reports).
* **Category K–N (`RPT-211`..`RPT-255`):** Plant/Geothermal/PHE Fouling $R_f$ (`MV-15`), Multi-Pool Chemistry, Wastewater `AAT`, *MoTAT* Waste, GSTC Carbon/Water ESG, Fleet `UTTS`, Security/Mustering, Law 5651 WORM, Composable Recreation Sub-Facilities (`Kids Club / Adventure / Ski Room`) & Executive God-View Flash (`MV-14`) Reports (45 Reports).

---

## Chapter 22: Consolidated 165-Table Multi-Tenant Database Architecture (`150 PostgreSQL 17.11 OLTP + 15 ClickHouse 24.8 OLAP`), Zero-PII Vault & 65 Webhooks
*(Complete table-by-table DDL, Mermaid ERDs, foreign keys, GiST exclusion constraints, and RLS policies archived in [`llm-notes/archive/research048_complete_150_table_erd_foreign_key_index_dictionary.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research048_complete_150_table_erd_foreign_key_index_dictionary.md))*

1. **Multi-Tenant & Composable Sub-Facility Foundation (`lic_tenant_subscriptions` & `tenant_sub_facilities`):** Every table enforces `tenant_id` and `property_id` isolation via PostgreSQL `FORCE ROW LEVEL SECURITY`, while `tenant_sub_facilities` dynamically binds operational records (`appointments, POS checks, turnstiles, waivers, SCADA sensors, USALI schedules`) to tenant-created sub-facility instances.
2. **Isolated `pii_vault.*` Schema (10 Tables):** Holds all AES-256-GCM encrypted personal identifiers (`pii_subject_keys`, `guest_pii_records`, `employee_pii_records`, `guest_identity_graph`, `clinical_anamnesis_vault`, `ring0_protocol_aliases`).
3. **Operational `public.*` Schema (140 Tables across 16 Bounded Contexts):** References only `guest_token_uuid` / `employee_token_uuid`; protected by `trg_append_only_ledger` on all financial/stock/wallet tables and `btree_gist` exclusion constraints on physical rooms, Lock-Off families, *Tapu* fractions, and 4D Spa appointments.
4. **Analytical `ch.*` ClickHouse 24.8 Star Schema (15 Tables):** Powers sub-second God-View 1-minute state replay (`fact_godview_state_1m`), 365-day RMS pace cubes, USALI live P&L rollups, and SCADA time-series compression.
5. **65 HMAC-SHA256 Signed Enterprise Webhooks (`WH-01`–`WH-65`):** Real-time event bus for external integrations with automatic exponential backoff and dead-letter replay.

---

## Chapter 23: Consolidated Red-Team Remediation Registry (`158 Fixes`), 40 Chaos Scenarios (`T-01`..`T-40`), 32 Nightly Invariants (`INV-01`..`INV-32`), 18 `HIL` Emulators & Legacy Migration Playbook
*(Full red-team proofs and SQL test suites archived in [`research008`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research008_opus_redteam_phase2.md), [`research040`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research040_opus_redteam_phase3.md), [`research046`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md), and [`research050`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/research050_legacy_migration_elektraweb_netsis_riser_data_cleansing_playbook.md))*

### 23.1 Summary of the 32 Nightly Mathematical & Statutory Invariants (`INV-01`..`INV-32`)
Executed automatically at `03:00 AM` during every Online Night Audit (`fn_run_nightly_32_invariants()`, dynamically scoped to the tenant's enabled Module Packs and Sub-Facilities):
* **Financial & Tax (`INV-01`..`INV-08`):** 3-Ledger Trial Balance $\equiv 0.00$ (`INV-01`); Double-Entry Symmetry (`INV-02`); USALI $\equiv$ Local GAAP/THP P&L (`INV-03`); Independent-Base `10% KDV` + `2% Konaklama Vergisi` (`INV-04`); `KDV 13/l Code 351` Foreign Clinical Gate (`INV-05`); *TİTCK* Congress XML Companion Zero-PII (`INV-06`); Wristband Wallet Conservation (`INV-07`); Leased Retail `Model A` Pre-Auth Gate (`INV-08`).
* **PMS, Lock-Off & Identity (`INV-09`..`INV-13`):** Zero Room Double-Booking (`INV-09`); Lock-Off Parent/Child Mutual Exclusion (`INV-10`); `100%` Companion/Infant `KBS` within 60s (`INV-11`); Completed-Month Child Age Evaluation (`INV-12`); Gender-Segregated Wing Zero Unescorted Opposite-Gender Entry (`INV-13`).
* **Timeshare & KMK HOA (`INV-14`..`INV-18` — When `PACK-TIMESHARE-HOA` Enabled):** Unit *Tapu* Fraction Sum $\le 1.000000$ (`INV-14`); 14-Day *Cayma* `100%` Escrow Lock (`INV-15`); Simple `5%/Month` *KMK Art. 20* Penalty Cap (`INV-16`); *TMK Art. 640* Deceased-Owner Heir Unanimity (`INV-17`); Lock-Off Shared Sub-Meter Climate Ceiling (`INV-18`).
* **Composable Sub-Facilities, SCADA, WMS & HR/CAPEX (`INV-19`..`INV-32`):** 4D Spa Non-Overlap + Clean Buffer (`INV-19`); Private Bath Suite Maid NFC Sanitize Tap (`INV-20`); Geothermal `>=3.0 bar` & `>=99.5%` Reinjection (`INV-21`); Pool Turnstile Lock on Cl/pH Out-of-Band (`INV-22`); *Cook-Chill* `120m` ZPL Printer Lock (`INV-23`); Butchery Carcass `0.00` Cost Conservation (`INV-24`); Bar Empty-Bottle Crush QR Match (`INV-25`); *TMK Art. 16* Minor Parental Waiver (`<216m`, `INV-26`); Equipment/Ski Rental Checkout Unreturned Gear Hold (`INV-27`); Payroll `İİK Art. 83` Garnishment Waterfall (`INV-28`); Subcontractor *Hakediş* `SGK Borcu Yoktur` Gate (`INV-29`); Sequential Stamp Tax Register (`INV-30`); *MoTAT* Waste Oil `>=65%` & Medical Waste `<=48h` (`INV-31`); Seasonal Winter Tire Gate (`INV-32`).

### 23.2 Universal Legacy PMS/ERP Migration Engine & 30-Day Parallel Shadow Cutover
1. **Universal Legacy Data Cleansing & Quarantine Pipeline (`MIG-01`..`MIG-15`):** Built-in ETL connectors for migrating properties off **ElektraWeb, Opera PMS, Protel, Fidelio, Logo Netsis/Tiger, SAP, Mikro, and Riser CRM**—automatically quarantining and resolving shared-phone household profile collisions (`MIG-01`), over-sold historical timeshare fractions (`MIG-02`), unreconciled promissory notes (`MIG-03`), unlawful compound HOA interest (`MIG-04`), orphaned OTA deposits (`MIG-05`), negative warehouse stock (`MIG-06`), zombie open POS checks (`MIG-07`), undated loyalty/ClubPoints (`MIG-08`), missing `İYS/GDPR` timestamps (`MIG-09`), paper gift vouchers (`MIG-10`), employee seniority date drifts (`MIG-11`), fixed-asset depreciation/*E-TUYS* locks (`MIG-12`), open subcontractor retentions (`MIG-13`), mid-cure clinical patients (`MIG-14`), and **7-day dual-protocol Mifare Classic $\rightarrow$ DESFire EV3 wristband/card transition with zero guest queuing (`MIG-15`)**.
2. **30-Day Parallel Shadow Run & 15-Minute `03:00 AM` Cutover:** Cutover for any onboarding hotel or resort is authorized only after **7 consecutive nights** of `0.00` parity across all ledgers and `100%` passing nightly invariants.
