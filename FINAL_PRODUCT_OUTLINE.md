# PANOPTES HOTEL & TIMESHARE ENTERPRISE PLATFORM
## Master Product Outline & End-to-End Architectural Blueprint

**Document Reference:** `MASTER-PANOPTES-OUTLINE-v1.0`  
**Flagship Deployment Target:** Narven Termal Kasaba (Bolu, Turkey)  
**Commercialization Strategy:** Single-Tenant Flagship Beta at Narven $\rightarrow$ Packaged Enterprise Rollout to Thermal Resorts, Deeded Timeshare (*Devremülk*) Estates, and Luxury Hospitality Groups.  
**Current Phase:** Complete System Architecture, Domain Modeling & Red-Team Verification

---

## 1. Executive Vision & Product Positioning

**Panoptes** is a ground-up, single-tenant enterprise operating system that unifies **High-Turnover Boutique/Resort Hotel Management (PMS)**, **Turkish Deeded Fractional Real Estate (*Tapulu Hisseli Gayrimenkul / Devremülk*) Lifecycle Management**, **Medical SPA & Thermal Balneotherapy Scheduling**, **Multi-Depot Warehouse & FEFO Inventory (WMS)**, **Cashless RFID Micro-Economies**, and **Omniscient Executive Business Intelligence ("God View")** into a single cohesive platform.

### 1.1 Why Panoptes Exists (The Market Gap)
1. **No Unified Hotel + Turkish *Devremülk* Platform:** Global PMS tools (Opera, Mews, Cloudbeds) lack Turkish deeded fractional share (*1/26, 1/52 Kat Mülkiyeti Kanunu*), 52-week floating/fixed rotation, *Yıldat/Aidat* assessment, *Senet* promissory note tracking, and 14-day statutory withdrawal (*Cayma Hakkı*) workflows. Local tools (ElektraWeb, Sedna) bolt on rigid, dated timeshare modules that fracture inventory and accounting.
2. **True Single-Tenant Isolation (Zero Noisy-Neighbor or KVKK Leakage):** Every customer property operates on a dedicated **Vercel Edge/Serverless deployment + Private Neon PostgreSQL cluster + Private S3/R2 Vault + Local Edge Broker**, controlled via a cryptographic heartbeat license (`sys_app_license`).
3. **Institutional Memory & Continuous 5–10% AI Micro-Optimization:** Legacy PMS platforms record transactions after the fact while operational context ("crumbs") vanishes into WhatsApp groups and verbal shift handovers. Panoptes embeds contextual discussions, Gantt charts, and Kanban boards directly inside every operational screen, allowing a dual-tier AI architecture (Local Zero-PII Copilot + Scheduled PII-Stripped Frontier Delta Auditor) to uncover cross-departmental bottlenecks.

---

## 2. The 21 Ironclad Architectural Rules & Phase-2 Red-Team Amendments (Non-Negotiables)

Every bounded context, database schema, API endpoint, and hardware adapter in Panoptes obeys **21 foundational rules** (including the Phase-2 Adversarial Red-Team Amendments from [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research008_opus_redteam_phase2.md)):

| Rule # | Architectural Pillar | Engineering Enforcement |
| :--- | :--- | :--- |
| **Rule 1** | **Zero Hardcoded Constants & L4 AST Calculation Engine** | All tax rates (KDV, %2 Konaklama, Turizm Payı), late-fee interest, commission waterfalls, child age brackets, sanitization buffers, and cutoff timers live in `sys_calculation_parameters` (`namespace.snake_case` keys) with `NUMERIC(18,4)` fixed-point math, DAG cycle detection, GiST `[effective_from, effective_to)` exclusion constraints, and **immutable temporal snapshotting** on invoice/folio close. |
| **Rule 1-A** | **Statutory Bounds, Tax-Event Re-Rating & Pinned Evaluation Dates** | Every parameter declares `statutory_ceiling/floor/reference` and `evaluation_date_basis`. The AST never resolves against `now()`; Night Audit pins a `parameter_snapshot_id`. Management accruals freeze nightly, whereas fiscal tax lines re-rate against the **tax-event date (*vergiyi doğuran olay*)** at invoice issuance (with balanced `TAX_RERATE` contra lines if KDV rates change mid-stay). |
| **Rule 2** | **4-Tier RBAC + Context-Aware ABAC & Strict Human SoD** | **L1** (Operational Staff), **L2** (Department Chiefs), **L3** (C-Suite / GM / CFO / Board), **L4-T** (Tenant Super Admin — Narven business parameters) and **L4-V** (Vendor Infrastructure Admin — zero business-parameter write access). Enforced at API middleware + PgBouncer-safe `SET LOCAL` RLS. Maker-Checker enforces distinct `master_account_id` humans (`maker <> checker <> committer`) bound to `payload_sha256`. |
| **Rule 3** | **Universal Soft-Deletes & Atomic Cascade Revert (Master Data)** | Master/operational tables carry `deleted_at`, `deleted_by`, `deletion_reason`, and `deleted_by_tx_id` with `WHERE deleted_at IS NULL` partial unique indexes and `trg_parent_must_be_live` FK triggers. Restoring a parent runs a savepoint dry-run and restores **only** child rows sharing the exact `deleted_by_tx_id`. |
| **Rule 3-bis** | **Fiscal & Ledger Immutability Tier (Zero Soft-Delete on Money)** | Fiscal folio postings, wallet ledgers, BOM depletion logs, commission escrows, owner payouts, and legal-expense subledgers are **strictly append-only by database trigger**. Soft-delete and Super-Admin revert are prohibited on financial ledgers; corrections occur exclusively via balanced contra-entries. |
| **Rule 3-ter** | **KVKK Per-Subject Crypto-Shredding & Retention Destruction** | Because soft-delete does not satisfy KVKK statutory destruction (*imha*), Subject PII is encrypted with per-subject DEKs (`pii_subject_keys`). A scheduled destruction job (≤ 6-month intervals) crypto-shreds expired keys (unless under `legal_hold`) so OLTP, OLAP, audit logs, and backups become permanently unreadable without breaking ledger FK referential integrity. |
| **Rule 4** | **Total Operational, ISO QMS & Ministry Compliance Scope** | Tracks ISO 9001, 22000, 14001, 27001, 10002, 50001, GSTC, closed-loop DÖF (*Düzeltici Önleyici Faaliyet*), domains/SSL/TÜRKPATENT trademarks, Ministry operating licenses, boiler/chiller/elevator green tags, and daily pool chemistry/legionella logs. |
| **Rule 5** | **Model-Agnostic AI & Device-Agnostic Hardware Harnesses** | Local OpenAI-compatible LLM harness (running strictly under caller ABAC/RLS read-only views) + Nightly (03:30 AM) / Weekly PII-stripped Frontier Delta pipeline. All AI outputs land in `ai_recommendations (state = 'QUARANTINED')` requiring human L2 proposal promotion (preventing prompt-injection auto-execution). |
| **Rule 6** | **Financial Gate Forwarder & Historical Data Cushions** | Panoptes does **not** issue legal e-Faturas directly; it captures payments, sends digital receipts, and forwards verified payloads to **Logo (Go/Tiger)** or **Mikro (v16/Fly/Run)**. Quarterly Soft Closures & cryptographically sealed Yearly Hard Closures (SHA-256 Merkle root) provide sub-second YoY BI queries. |
| **Rule 7** | **Master Identity (`master_account_id`), TCKN Checksum & Hygiene** | Deterministic synthetic IDs, strict `fn_tckn_is_valid()` 11-digit checksum verification before deterministic merges, suppression of shared-phone merge evidence (`phone_shared_count >= 2` routes to `HOUSEHOLD_LINKED` instead of merging father/son), reversible merge lineage, and front-desk contact hygiene prompts. |
| **Rule 8** | **Embedded Collaboration & Visual Workspaces** | Record-anchored `@mention` comment drawers, interactive Gantt charts (Cuma/Pazar mass turnovers, thermal maintenance), and Dual Kanban (Departmental + Personal *"Panom"*). |
| **Rule 9** | **"God View" & Continuous AI Micro-Optimization** | Real-time executive command canvas correlating operational crumbs across departments to surface 5–10% bottom-line efficiency gains. |
| **Rule 10** | **Strategic Pricing & Proposal Workspace** | $T-90$/$T-60$ automated triggers (plus dynamic re-triggers on late-announced *Bayram* administrative bridge holidays) and 3-stage governance (`L2 Propose -> L3 Review/Approve -> L4-T Activate`) for *Yıldat* budgets and seasonal tariffs. |
| **Rule 11** | **Parameterized Timeshare Consignment & Pre-Arrival Upsell** | Dynamic L4 cutoff windows for deeded owners to confirm stay or consign into the Rental Pool (*Kiralama Havuzu*), paired with İYS-verified earlybird discounted open-buffet and thermal bath upsells. |
| **Rule 12** | **Enterprise Multi-Depot WMS, Production Batches & FEFO/SKT** | Central Receiving (*Mal Kabul*) + cold chain + departmental satellite sub-depots, `IN_TRANSIT` transfer slips, mandatory Lot/SKT capture, FEFO picking, batch production sheets for open-buffet consumption, allergen/alcohol gates, and a 06:00 AM Chef Expiry Radar. |
| **Rule 13** | **Universal Composite Board & Meal Plan Matrix** | Decoupled meal privileges (RO, BB, HB, FB, AI, UAI, Dinner-Only Corporate, Ramadan Iftar+Sahur keyed to Diyanet *imsakiye* sunset/dawn expressions and `entitlement_date`) with unbundled departmental revenue allocation and live RFID wristband turnstile validation. |
| **Rule 14** | **Clinical Contraindication & Offline-Resilient RFID Wristbands** | MIFARE DESFire EV3 mutual authentication, medical contraindication gates at high-temp thermal turnstiles, exact calendar-month (`fn_age_completed_months`) opposite-gender child age cutoffs, dual-mode wallets, exact deterministic whitelists (Bloom filters restricted strictly to blacklists), and door-lock key-sequence re-keying on lost bands. |
| **Rule 15** | **Hybrid Inventory Tensor, Category Ledger & Multi-Window Folios** | Conflict-free allocation across Hotel, Deeded Weeks, Rental Pool, and Lock-Off units (`coexist_key` + canonical `inv_lock_lockoff_family` xact lock + `inv_category_day_ledger` to prevent unassigned category oversell), exact calendar-month child pricing (`fn_age_completed_months`), unlimited split folio windows, and TCMB FX ledger locking. |
| **Rule 16** | **Statutory Consumer Protection, Legal Enforcement & Labor Guardrails** | Strict database-enforced prohibition on taking any payment or *Senet* during the 14-day *Cayma Hakkı* window (6502), event-driven *Hukuk/İcra* pipeline branching on debtor *itiraz* (rather than unconditional mediation before *ilamsız icra*), 4857 Labor Law shift/PDKS guardrails, and 1-way authoritative adapter ownership during ElektraWeb shadow migration. |
| **Rule 17** | **Edge Authority & Hardware Life-Safety Independence** | Doors, gates, fire egress (hardwired dry-contact fail-open on all turnstiles/barriers + zero anti-passback on exit lanes), PLC valves, and temperature interlocks are authoritative **at the local edge or in hardware**. No cloud, license, or WAN outage can trap a guest or open a scalding valve. |
| **Rule 18** | **Legal Clocks Are Event-Driven (Never Simple Day Offsets)** | *Cayma*, *tebliğ*, *itiraz*, *kesinleşme*, *zamanaşımı*, and fiscal issuance deadlines are computed from recorded legal events plus official holiday and judicial recess (*adli tatil*) calendars, never raw timestamp arithmetic. |
| **Rule 19** | **KVKK Data Residency Tiers (T0 In-Country Mandate)** | **T0** (TCKN, passport, health intakes, child data, biometrics) resides strictly on Turkey-resident infrastructure. Only pseudonymized **T1** (under notified KVKK Art. 9 safeguards) and anonymized **T2** aggregates may cross borders. |
| **Rule 20** | **Idempotency Outlives Soft-Deletion** | Idempotency keys and external reference unique indexes (`external_booking_id`, POS `client_tx_id`, outbox sequences) **never** use `WHERE deleted_at IS NULL`, preventing duplicate replay after a soft-delete. |
| **Rule 21** | **Accept-Then-Resolve for External Physical/OTA Truth** | Facts that already occurred externally (OTA webhook confirmations, offline POS/wallet sales, physical buffet consumption, snow-closure stranded stayovers) are **always recorded** and routed to explicit resolution states (`CONFIRMED_OVERBOOKED`, `OFFLINE_OVERDRAFT`, `FORCE_MAJEURE_EXTENSION`), never dropped by a constraint violation. |

---

## 3. End-to-End System Topology

```mermaid
graph TB
    subgraph Edge_And_Hardware["On-Premises Resort Edge (Narven Local LAN)"]
        LocalEdge[Offline-First Edge Broker<br/>15s Delta Whitelist Sync]
        Locks[RFID Door Locks & Turnstiles<br/>MIFARE DESFire EV3 / Gender & Medical Gates]
        POS[Touch POS, KDS & Hostel/Buffet Terminals]
        FrontHW[TCKK/Passport NFC OCR, KVKK Tablets & ANPR Barrier]
        LocalLLM[Tier-1 Local LLM Copilot<br/>Zero-PII Front Desk & Ops Assistant]
        
        LocalEdge <--> Locks
        LocalEdge <--> POS
        LocalEdge <--> FrontHW
    end

    subgraph Core_Tenant["Single-Tenant Cloud Boundary (Dedicated Vercel + Private Neon PostgreSQL)"]
        APIGW[ABAC Security Gateway & Maker-Checker Engine]
        AST[L4 AST Calculation Engine & Temporal Constant Registry]
        PMS[Core PMS, Hybrid Inventory Tensor & Multi-Window Folio Engine]
        TS[Deeded Timeshare, 52-Week Matrix, Aidat, Senet & Rental Pool]
        SPA[Medical SPA, FTR Constraint Solver & Aile Banyosu Hydro-Engine]
        WMS[Multi-Depot WMS, Lot/SKT FEFO & Real-Time POS BOM Depletion]
        WFM[4857 Workforce PDKS, Housekeeping Dispatcher & Legal/İcra Portal]
        Collab[God View, Record Comment Drawers, Gantt & Dual Kanban]
        Outbox[(Transactional Outbox & Event Bus)]
    end

    subgraph Analytical_And_AI["OLAP & Scheduled Frontier Intelligence"]
        ClickHouse[(ClickHouse / Read-Replica Star Schema<br/>Quarterly Soft & Yearly Hard Cushions)]
        Sanitizer[PII Stripper & Behavioral Delta Encoder]
        FrontierAI[Tier-2 Frontier LLM Pipeline<br/>Nightly 03:30 AM Yield, Churn & Bottleneck Audit]
    end

    subgraph External_Ecosystem["Turkish Regulatory, ERP, Payment & OTA Gateways"]
        ERP[Logo Go/Tiger & Mikro ERP<br/>Gate Forwarder & Official e-Fatura/e-Arşiv]
        KBS[EGM & Jandarma AKBS<br/>Fault-Tolerant Identity Reporting]
        VPOS[Turkish Bank Virtual POS<br/>3DS 2.0, 8-Digit BIN & Installment Matrix]
        OTA[2-Way OTA & Domestic Tour Operator CRS<br/>Booking, Expedia, ETS, Jolly, Otelz]
        TCMB[TCMB Daily FX Feed & İYS Consent Sync]
    end

    LocalEdge <--> APIGW
    LocalLLM <--> APIGW
    APIGW --> AST
    APIGW --> PMS
    APIGW --> TS
    APIGW --> SPA
    APIGW --> WMS
    APIGW --> WFM
    APIGW --> Collab
    PMS --> Outbox
    TS --> Outbox
    SPA --> Outbox
    WMS --> Outbox
    Outbox --> ClickHouse
    ClickHouse --> Sanitizer
    Sanitizer --> FrontierAI
    FrontierAI --> Collab
    Outbox <--> ERP
    Outbox --> KBS
    APIGW <--> VPOS
    Outbox <--> OTA
    Outbox <--> TCMB
```

---

## 4. Complete Product Module Breakdown (12 Core Suites)

### Suite 1: Core Governance, L4 AST Calculation Engine & Security Foundation
*Reference: [`research002_operations_bi_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research002_operations_bi_engine.md)*
* **Sandboxed L4 Formula Engine:** Deterministic recursive-descent AST parser supporting `DECIMAL(18,4)` arithmetic, `LOOKUP_TIER`, `DAYS_BETWEEN`, `MONTHS_BETWEEN`, and conditional branching without `eval()`. Validates DAG acyclicity on save and enforces a 50ms timeout.
* **Temporal Parameter Registry:** Namespace-organized parameters (`fiscal`, `timeshare`, `spa_ftr`, `thermal`, `wristband`, `pos_bom`, `crs_pricing`, `labor_4857`) with PostgreSQL `tstzrange` non-overlapping exclusion constraints and dry-run simulation sandbox.
* **4-Tier RBAC/ABAC & Maker-Checker Engine:** Granular screen and action permissions across 8 resort departments; two-phase commit approvals for voids, discounts, aidat overrides, and legal settlements; WORM audit logging.
* **Universal Soft-Delete & Super Admin Recovery Vault:** Transaction-tagged (`deleted_by_tx_id`) cascade soft deletion and 1-click atomic restoration with conflict pre-validation.

### Suite 2: Unified Hybrid Inventory, Channel Manager (CRS) & Front Office Core
*Reference: [`research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research006_crs_frontoffice_folio_engine.md)*
* **Hybrid Availability Tensor & Lock-Off DAG:** Unifies hotel rooms, 1+1/2+1/3+1 apartments, and lock-off villas (`LOCKOFF_PARENT_SHADOW` / `LOCKOFF_CHILD_SHADOW` GiST exclusion locks) across transient guests, deeded owners, banked/exchanged weeks, rental pool consignments, and MICE blocks.
* **Two-Way OTA & Turkish Tour Operator CRS:** Sub-50ms transactional outbox pushing ARI deltas to Booking.com, Expedia, Airbnb, ETS Tur, Jolly Tur, Setur, Tatilbudur, and Otelz.
* **Turkish Child-Bracket Pricing Engine (*Çocuk Yaş Kırılım Motoru*):** Evaluates exact fractional child ages at check-in via the L4 AST Engine (`0–6.99 Free`, `7–11.99 50%`, single-parent overrides) and flags check-in TCKK OCR age discrepancies automatically.
* **Tape Chart Solver & <45s Counter Check-In:** Tetris gap minimization, multi-room family 3D Manhattan proximity, optical MRZ + NFC TCKK/Passport scanning, tablet biometric signature for KVKK & İYS consent, and ANPR license plate gate barrier automation.

### Suite 3: Multi-Window Cashiering, Gate Forwarder & Turkish Fiscal Compliance
*References: [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research003_god_view_collaboration_bi.md), [`research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research006_crs_frontoffice_folio_engine.md), [`research_erp_fiscal.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_erp_fiscal.md)*
* **Unlimited Split Folio Windows ($W_1 \dots W_n$):** Automated 4-tier priority charge routing across Agency/Corporate Master, Guest Personal Extras, Timeshare Owner Utility/Aidat Offset, and Co-Guest split windows with daily cap overflow.
* **TCMB Foreign Currency Ledger & Bank Virtual POS:** Automated 15:35 TRT TCMB exchange rate ingestion, immutable FX rate locking, realized FX variance (*Kambiyo Karı/Zararı*) calculation, and 3D Secure 2.0 direct bank Virtual POS routing with 8-digit BIN installment matrices.
* **Logo/Mikro Gate Forwarder & GİB Tax Isolation:** Captures payments, issues digital receipts, and transmits balanced journal vouchers (*Mahsup Fişi*) and invoice payloads (isolating %2 *Konaklama Vergisi* Code 0059 and KDV %10/%20) to Logo or Mikro. Enforces append-only ledger integrity via formal *İptal/İade* reversal doors.
* **Zero-Penalty Asynchronous KBS Outbox:** Local check-in transaction decoupled from EGM/Jandarma AKBS SOAP/REST outages via an exponential-backoff queue and pre-midnight Exception Dashboard.

### Suite 4: Deeded Timeshare (*Devremülk*) Registry, 52-Week Matrix & Rental Pool
*References: [`research_timeshare.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_timeshare.md), [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md)*
* **Kat Mülkiyeti Kanunu Deeded Registry:** Tracks Block, Parcel, Unit, Share Ratio (1/26, 1/52), co-owners, encumbrances, and notary/Tapu metadata.
* **52-Week Calendar & Hijri Drift Engine:** Handles Friday vs. Sunday turnover cycles, Week 53 (*Artık Hafta*) allocation, Red/White/Blue (*Kırmızı/Beyaz/Mavi*) seasonal tiers, floating period rotation math, and Islamic holiday (*Ramazan/Kurban Bayramı*) Hijri drift overrides.
* **Yıldat/Aidat Lifecycle & Delinquency Lockout:** Annual *İşletme Projesi* budget assessments, KMK Madde 20 statutory late-fee calculations via L4 AST, and automated portal/check-in/ANPR lockout rules for delinquent accounts.
* **Parameterized Consignment (*Kiralama Havuzu*), P2P Exchange & Pre-Arrival Upsell:** Dynamic L4 cutoff reminders prompting owners to either consign their week to the transient rental pool (with automated revenue-split waterfalls and aidat debt offsetting) or confirm attendance and pre-purchase discounted open-buffet meal plans and private thermal bath slots via the Owner PWA.

### Suite 5: Timeshare Sales CRM, 14-Day *Cayma Hakkı*, *Senet* & *Hukuk/İcra* Engine
*Reference: [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research007_workforce_crm_legal_lifecycle.md)*
* **Family Preview Tour (*Tanıtım Turu*) CRM:** Lead deduplication, sales rep/closer rotation, and temporary promotional RFID wristband entitlements billed to the marketing cost center.
* **Statutory 14-Day Right of Withdrawal (*6502 Sayılı Kanun*):** Enforces `COOLING_OFF_14D` state, blocks premature revenue recognition during the cooling-off window, holds sales commissions in `ESCROW_PENDING` (with automated clawback on early default), and automates zero-penalty cancellation.
* **Promissory Note (*Senet*) Portfolio & *Tapu Devri* Trigger:** Manages physical/digital *Senet* maturity schedules, bank collection states, protesto alerts, and automatic Title Deed Transfer eligibility upon 100% principal clearance.
* **5-Stage *Hukuk & İcra* Portal:** Automates escalation (`Soft Reminder -> Noter İhtarnamesi -> Arabuluculuk -> İcra Takibi -> Tapu Haciz`), provides a row-isolated portal for external law firms, segregates legal expenses/attorney fees (*AAÜT*), and manages Maker-Checker debt restructuring protocols (*Yapılandırma*).

### Suite 6: Medical SPA, Balneotherapy, *Aile Banyoları* & Turnstile Governance
*Reference: [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research005_thermal_pos_wristband_hardware.md)*
* **Clinical Intake & Wristband Contraindication Gate:** Captures doctor/FTR specialist assessments (`HYPERTENSION_UNCONTROLLED`, `PREGNANCY`, `OPEN_WOUND`) and blocks or warns guests at high-temperature thermal pool and sauna turnstiles upon RFID tap.
* **4D Constraint Scheduling Solver:** Allocates `Treatment Cabin` $\cap$ `Specialist Therapist` $\cap$ `Medical Equipment` $\cap$ `L4 Sanitization Buffer` using PostgreSQL `btree_gist` exclusion constraints, tracking multi-session cure depletion and AST therapist commissions.
* **Private Family Baths (*Aile Banyoları*) Hydrological State Machine:** Automates slot booking and the 9-state physical turnaround cycle (`IN_USE -> DRAINING -> SANITIZING -> REFILLING -> TEMP_CHECK -> READY`) with inline PT100 temperature bounds and automatic maintenance escalation.
* **Gender-Segregated Zone Controller:** Enforces Women-Only, Men-Only, and Mixed Family pool schedules and dynamically checks opposite-gender child age cutoffs (`thermal.segregated_zone_child_max_age_months`) using the child's birth date on wristband tap.

### Suite 7: Cashless RFID Wristband (*Akıllı Bileklik*), Touch POS, KDS & Board Matrix
*References: [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md), [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research005_thermal_pos_wristband_hardware.md)*
* **MIFARE DESFire EV3 Cryptographic Wristband & Edge Broker:** Prevents UID cloning via AES-128 mutual authentication, supports `<500ms` lost-band hot-swapping, and syncs 15-second delta whitelists to local edge brokers so locks and turnstiles operate seamlessly offline.
* **Dual-Mode Wallet & Parental Controls:** Supports Mode A (Post-to-Folio for hotel guests/verified owners) and Mode B (Prepaid Top-Up Wallet for day visitors with checkout refund), plus parent-configured daily/per-tx child spending limits.
* **Universal Composite Board Matrix:** Validates RO, BB, HB, FB, AI, UAI, Dinner-Only Corporate, and Ramadan Iftar+Sahur entitlements at buffet turnstiles, prompting one-tap folio walk-in charges for unentitled guests and unbundling package revenues across departmental cost centers.
* **Multi-Outlet Touch POS, KDS & Real-Time BOM Explosion:** High-speed order entry routing tickets to Kitchen Display Systems (KDS) while exploding recipes (BOM) to deduct raw ingredients in real time from the outlet's satellite sub-depot.

### Suite 8: Enterprise Multi-Depot WMS, Cold Chain & 06:00 AM Chef Expiry Radar
*Reference: [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md)*
* **Multi-Tier Warehouse Topology:** Central F&B Receiving (*Mal Kabul*), Dry Food, Cold Storage (-18°C Meat, +2°C Poultry, +4°C Dairy, +8°C Produce), Chemicals, Technical Spares, and departmental satellite depots (Main Kitchen, A La Carte, Bakery, Vitamin Bars, Floor Linen Stations, Pool Chemistry).
* **In-Transit Transfer Auditing & Cycle Counts:** Requisition slips (*Ambar Talep*) with par-level enforcement, barcode-verified `IN_TRANSIT` transfer slips (*Ambar Transfer*), photo-evidenced wastage slips (*Fire/Zayi*), and perpetual cycle counting (*Sayım Fark*).
* **Lot/SKT FEFO Engine & Daily 06:00 AM Expiry Radar:** Enforces First-Expired, First-Out picking across depots and dispatches daily morning alerts to the Executive Chef with AI recipe utilization nudges (open-buffet specials, *meze*, pastry compotes, or the 350-seat *Personel Yemekhanesi*) to eliminate food waste.

### Suite 9: High-Velocity Mass Turnover, Housekeeping, Workforce (PDKS) & Compliance
*References: [`research002_operations_bi_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research002_operations_bi_engine.md), [`research_timeshare.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_timeshare.md), [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research007_workforce_crm_legal_lifecycle.md)*
* **Cuma/Pazar 450-Unit Mass Turnover Dispatcher:** Interactive Gantt & algorithmic maid queue balancing across apartment sizes, thermal tub descaling, UHF-RFID linen circulation, and luggage holding buffers during the 4-hour Friday/Sunday crunch.
* **4857 Labor Law Shift Scheduler & PDKS:** Biometric/RFID staff attendance enforcing the 45h weekly cap, 11h daily max, mandatory 11h inter-shift rest (blocking clopenings), 7.5h night shift rules, and 270h annual overtime ceilings, integrated with *Lojman* bed tracking, shuttle routing, and housekeeping task-point incentives.
* **Total Compliance, ISO QMS & Plant Hub:** Closed-loop DÖF lifecycle across 7 ISO standards, Ministry license & trademark renewal alarms, and IoT/manual inspection logs for steam boilers, chillers, elevator green tags, thermal well pumps, and pool chlorine/pH/legionella tests.

### Suite 10: "God View", Embedded Collaboration, Strategic Proposals & Dual-Tier AI
*References: [`research001.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research001.md), [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research003_god_view_collaboration_bi.md), [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md)*
* **The Omniscient "God View" Canvas:** Real-time executive command center visualizing live occupancy, turnover Gantt progress, thermal capacity, cash/POS velocity, open DÖF/maintenance bottlenecks, and active discussion threads.
* **Record-Embedded Collaboration & Dual Kanban:** Contextual `@mention` comment drawers on every record, departmental Kanban boards, personal *"Panom"* boards, and the Strategic Pricing & Proposal Workspace ($T-90$/$T-60$ triggers).
* **Dual-Tier AI Harness:** Tier-1 Local LLM Copilot (<250ms natural-language operational lookups inside the private VPC) + Tier-2 Scheduled Frontier Delta Pipeline (nightly/weekly anonymized behavioral vectors processed by Gemini/Claude to deliver 5–10% efficiency micro-gains).

### Suite 11: Legacy PMS Migration & Golden Record Cutover Engine
*Reference: [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research007_workforce_crm_legal_lifecycle.md)*
* **5-Stage Zero-Downtime Cutover:** Ingests dirty legacy exports (such as ElektraWeb guest cards, active reservations, deeded shares, and open *Aidat/Senet* balances), resolves duplicate identities into synthetic `master_account_id` Golden Records while quarantining placeholder birthdates (`01.01.2000`) and title/gender conflicts for check-in verification, runs parallel shadow reconciliation, and seals cutover via SHA-256 multi-signature sign-off.

---

## 5. Complete Specification Registry (`panoptes-hotel`)

1. [`handoff.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/handoff.md) — Session Memory, Core Architectural Rules & Registry.
2. [`research001.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research001.md) — Executive Vision, Competitive Matrix & High-Level Architecture.
3. [`research002_operations_bi_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research002_operations_bi_engine.md) — L4 AST Calculation Engine, Temporal Constants, 4-Tier RBAC, Universal Soft-Delete & ISO/Compliance BI Hub.
4. [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research003_god_view_collaboration_bi.md) — God View, Master Identity Hygiene, Financial Gate Forwarder, Temporal Data Cushions, Collaboration & KBS Blueprint.
5. [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md) — Strategic Pricing Workspace, Universal Board Matrix, Parameterized Consignment Upsell & Multi-Depot FEFO/SKT WMS.
6. [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research005_thermal_pos_wristband_hardware.md) — Medical SPA/FTR Solver, *Aile Banyoları* Hydro-Engine, Gender Turnstiles, DESFire EV3 Wristband Wallets & POS BOM Depletion.
7. [`research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research006_crs_frontoffice_folio_engine.md) — Hybrid Inventory Tensor, Lock-Off Units, 2-Way OTA CRS, Child-Bracket AST Pricing, Multi-Window FX Folios & OCR/KVKK/ANPR Check-In.
8. [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research007_workforce_crm_legal_lifecycle.md) — Timeshare Sales Tour CRM, 14-Day *Cayma Hakkı* Escrow, *Senet* & *Hukuk/İcra* Portal, 4857 Workforce PDKS & ElektraWeb Migration Engine.
9. [`research_timeshare.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_timeshare.md) — Deep Dive on Turkish *Kat Mülkiyeti Kanunu* Deeded Shares, 52-Week Rotation Math, *Yıldat* Waterfalls & Mass Turnovers.
10. [`research_erp_fiscal.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_erp_fiscal.md) — Deep Dive on Logo/Mikro Schemas, EGM/Jandarma AKBS, GİB %2 Konaklama Vergisi UBL-TR & Turkish Bank Virtual POS 3DS 2.0.
11. [`research_redteam_critique.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_redteam_critique.md) — Phase-1 Adversarial Red-Team Report.
12. [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research008_opus_redteam_phase2.md) — **Phase-2 Principal Red-Team Audit (98 Findings: 12 S0, 50 S1, 34 S2, 2 S3 + PostgreSQL 17 Verified Remediations & 15-Scenario Chaos Matrix).**

---

## 6. Phase-2 Red-Team S0 Remediations & Pre-Build Verification Gate

Per [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research008_opus_redteam_phase2.md), the following **12 Severity-0 architectural guardrails** (validated on PostgreSQL 17) are mandatory baseline requirements before Sprint 1 coding:

1. **P2-F01 (6502 *Cayma Hakkı* Zero-Payment Trigger):** Database trigger blocking any payment or *Senet* creation while a timeshare sales contract is inside its 14-day statutory withdrawal window (`CAYMA_WINDOW_OPEN`).
2. **P2-A01 (Lock-Off `coexist_key` & Family Xact Lock):** Generated `coexist_key` column allowing sibling child shadows to overlap on a parent villa while blocking real parent allocations, paired with `inv_lock_lockoff_family()` canonical transaction locking and 1-to-1 child shadow ownership.
3. **P2-A02 (Category-Day Inventory Ledger):** `inv_category_day_ledger` with `CHECK` bounds and Hall's marriage / fixed-pin feasibility check preventing unassigned category bookings from overselling physical rooms.
4. **P2-C01 (Deterministic Whitelist, Bloom Blacklist Only):** Edge brokers sync exact deterministic active wristband tables (`15s` delta); Bloom filters are strictly banned from whitelists and permitted only for fast revocation checks.
5. **P2-C02 (Offline Battery Door-Lock Key Sequencing):** Lost-band revocation increments the card key-sequence counter on the replacement band (invalidating the lost band the instant the new band touches the offline door lock) and dispatches a `T+15m` security re-key task if untouched.
6. **P2-D01 (Exact Calendar-Month Age Function):** Replaces `DAYS_BETWEEN / 365.2425` with `fn_age_completed_months(dob, eval_date)` so 6th/7th birthday boundaries never mis-price children or mis-gate thermal gender turnstiles.
7. **P2-G01 (KVKK Per-Subject Crypto-Shredding):** Reconciles Rule 3 with KVKK deletion mandates via per-subject encryption keys destroyed on ≤ 6-month retention schedules.
8. **P2-G02 (KVKK Art. 9 Data Residency Tiers):** Keeps Tier-0 identity, health, and minor data strictly within Turkey-resident infrastructure.
9. **P2-B01 (Tax-Event Date Re-Rating):** Separates frozen nightly management accruals from invoice-time fiscal tax evaluation (*vergiyi doğuran olay*) with automatic `TAX_RERATE` contra lines when KDV rates change mid-stay.
10. **P2-C09 (Hardware Fire-Alarm Fail-Open & Free Egress):** Hardwired fire-panel dry-contact release on all turnstiles/barriers and `CHECK (NOT (direction = 'EXIT' AND anti_passback_enabled))` so no software bug can ever trap a guest.
11. **P2-B07 (Append-Only Fiscal Ledger Triggers):** Blocks `DELETE` and soft-delete updates on all financial, wallet, BOM depletion, and commission ledger tables.
12. **P2-F05 (Event-Driven *İcra* & *İtiraz* Branching):** Models *ilamsız icra* filing directly after default, branching into mandatory mediation (*arabuluculuk*) and *itirazın iptali* only if the debtor files a formal objection (*ödeme emrine itiraz*).


