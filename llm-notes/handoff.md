# Project Handoff & Session Memory: Narven Hotel & Timeshare PMS

**Repository:** `panoptes-hotel`  
**Current Date:** October 8, 2026  
**Status:** Early System Architecture, Red-Teamed Verification & Systems Engineering Phase (NO CODING)  
**Primary Target:** Narven Termal Kasaba (Bolu, Turkey) - Dual Boutique/Resort Hotel & Tapulu Hisseli Gayrimenkul (Timeshare/Devremülk) Platform.  
**Commercialization Plan:** Narven as Flagship Beta Tester -> Subsequent packaging and sales to other thermal resorts, timeshare facilities, and luxury hotels.

---

## 1. Ironclad Architectural Rules & Non-Negotiables

### Rule 1: Zero Hardcoded Constants & Dynamic L4 Calculation Engine
* **No hardcoded calculations or rates anywhere in application code.**
* Taxes (%2 Konaklama, KDV %10/%20), statutory late interest, rental pool commission waterfalls, cleaning surcharges, exchange fees, points multipliers, and currency conversion buffers are 100% dynamic.
* Configured and managed exclusively by **L4 Super Admins** through an AST/DSL **Calculation Engine & Constant Panel**.
* **Temporal Parameter Immutability:** All parameters use `[effective_from, effective_to]` ranges with PostgreSQL GiST non-overlapping exclusion constraints.
* **Temporal Snapshotting on Invoicing/Night Audit:** When folios or invoices are closed, the engine calculates proposals and writes **hard, immutable snapshot values** to the database. Historical invoices are **NEVER** dynamically recalculated on read, preventing retroactive financial distortion and tax audit penalties.

### Rule 2: 4-Tiered Admin & Department-Based Screen RBAC
* **L1 (Base / Operational Staff):** Front desk receptionists, room attendants/maids, POS waitstaff, thermal bath attendants, maintenance technicians. Strictly bounded to assigned department screens and tasks.
* **L2 (Department Chiefs / Directors):** Front Office Manager, Executive Housekeeper, F&B Director, Technical Chief, Spa/Thermal Director. Authorization for voids, discounts, shift schedules, department DÖF actions, and escalated approvals.
* **L3 (High Directors / C-Suite / GM / Board):** General Manager, CFO, COO, Board Members. Cross-department visibility, executive BI dashboards, financial aging reports, capital expenditure approvals.
* **L4 (Overall Super Admin / Platform Owner):** Full system control, Dynamic Calculation Engine, Constant Panel, License Registry, Soft-Delete Recovery Console, Integration API Credentials, and System Audit Vault.
* **Code-Driven Gatekeeper:** Permissions enforced at the server/API layer via secure session tokens/cookies and middleware, not merely cosmetically in the frontend UI. Sensitive actions implement a Maker-Checker (Two-Phase Commit) flow.

### Rule 3: Universal Soft Deletes & Super Admin Revert Engine
* **Zero Hard Deletes:** `DELETE FROM` statements are completely prohibited across the operational schema.
* Every table contains `deleted_at`, `deleted_by`, `deletion_reason`, and `deleted_by_tx_id` (UUID).
* **Partial Unique Indexes:** All unique constraints explicitly specify `WHERE deleted_at IS NULL` to prevent collisions when re-creating records with soft-deleted predecessors (e.g., room numbers, user names, TCKN).
* **Cascade Restore Integrity:** When a parent entity is soft-deleted, a unique `deleted_by_tx_id` tags all cascaded child records. The Super Admin Revert Engine restores **only** records sharing that specific transaction ID, preventing accidental resurrection of children that were independently deleted prior to the parent.
* **Super Admin Recovery Vault:** An L4 dashboard displaying the soft-delete log with 1-click atomic restoration.

### Rule 4: Total Operational & Business Intelligence (BI) System Scope
The platform is not a standard PMS+ERP+CRM—it is an **all-encompassing operational and institutional intelligence gathering ecosystem**:
* **ISO Quality Management Systems (QMS) & DÖF:** ISO 9001 (Quality), ISO 22000 (Food Safety), ISO 14001 (Environmental), ISO 27001 (InfoSec), ISO 10002 (Guest Complaints), ISO 50001 (Energy), and GSTC / Türkiye Sürdürülebilir Turizm. Audit schedules, non-conformity tracking, closed-loop DÖF (Düzeltici Önleyici Faaliyet) lifecycle.
* **Digital & Intellectual Property Asset Tracking:** Domain name registries, DNS records, SSL/TLS certificates, hosting renewals, TÜRKPATENT trademark renewals (*marka tescil*), patent maintenance.
* **Official Operating Licenses & Ministry Compliance:** Kültür ve Turizm Bakanlığı Turizm İşletme Belgesi, Sağlık Bakanlığı Kaplıca/Termal Tesis Ruhsatı, ÇED Raporu, İtfaiye Yangın Uygunluk Belgesi, İşyeri Açma ve Çalışma Ruhsatı.
* **Physical Plant, Machinery & Facility Compliance:** Steam boilers (*buhar kazanı*), chillers, elevator green tags (*TMMOB yeşil etiket*), thermal well pump station inspections, daily pool chemistry/water test logs (chlorine, pH, legionella tests).
* **Analytical Ingestion Pipeline:** Decoupled event-driven CDC (Change Data Capture) piping operational and transactional metrics into an analytical OLAP star schema (ClickHouse / Neon Read Replica) for executive BI dashboards and dual-tier AI ingestion.

### Rule 5: Pipeline & Harness Architecture (Model-Agnostic AI & Device-Agnostic Hardware)
We focus strictly on the **pipeline harness, data sanitization, and execution workflows**, avoiding premature coupling to specific underlying models or chipsets:
* **Local Real-time Operational Harness:** Standardized OpenAI-compatible local API harness interfacing with the local tenant database. Zero PII leakage guarantee: PII never leaves the tenant boundary. Models are interchangeable (Llama, Gemma, Qwen, Mistral).
* **Scheduled Frontier Delta Analytics Pipeline:** Automated Cron Scheduler executing nightly (03:30 AM) and weekly runs. Strips PII and transmits behavioral delta vectors to frontier APIs (Gemini Pro, Claude Sonnet). Ingests output recommendations into the tenant DB.
* **Agnostic Hardware Adapter Layer:** Decoupled event-driven driver/adapter pattern for RFID/NFC cards, wristbands, door locks (Häfele, Kale, Dormakaba, Tesa), and turnstiles.

### Rule 6: Financial Gate Forwarder & Historical Data Cushions
* **The Gate Forwarder Model:** The PMS **does not** generate legal e-Faturas. It captures payments, issues branded digital receipts via SMS/Email, and transmits verified transactional payloads to Logo/Mikro. Closed bills cannot be edited; reversals/cancellations follow a formal accounting door (*İptal / İade Hareketi*).
* **Temporal Data Cushions:**
  * **Quarterly Soft Closures & Yearly Hard Closures:** Historical operational and revenue figures are locked into pre-computed materialized snapshots. Executive BI and YoY charts query these cushions with zero computational lag on past years.
  * **Restrospective Recalculations:** Strictly restricted to L3/L4 with multi-signature authorization.
* **Maker-Checker Tariff & Aidat Adjustments:** Rate increases are contract-dependent (no hardcoded legal caps). Governed by a 3-step pipeline: **L2 Proposes -> L3 Approves/Revises -> L4 Applies to Constant Panel**.

### Rule 7: Master Identity & Data Hygiene Engine
* **Synthetic Master Account ID (`master_account_id`):** Internal deterministic keys prevent over-reliance on external identifiers.
* **Pre-Save Deduplication Alerts:** Warns operators upon exact (TCKN/Passport) or fuzzy (Name + Normalized Phone) matches before creating duplicate records.
* **Contact Data Hygiene:** Tracks stale/bounced phone numbers and emails (`ACTIVE_VERIFIED`, `STALE_SUSPECT`, `OBSOLETE`), prompting front desk staff during check-in to verify data, driving 99%+ deliverability on marketing campaigns.

### Rule 8: Built-in Collaboration & Visual Workspaces (Slack + Confluence inside the PMS)
* **Screen-Embedded Discussion Threads:** Every record (Folio, Reservation, Share, Ticket, DÖF) includes an integrated sliding comment drawer with staff `@mentions`, attachments, and status markers.
* **Interactive Gantt Scheduling:** Visual timeline control for mass Friday/Sunday turnovers, deep thermal maintenance, and annual compliance audit milestones.
* **Dual Kanban System:** Team-based operational Kanban boards (Housekeeping, Facility Maintenance, Timeshare Aftersales, ISO/DÖF) and Personal Kanban boards ("Panom") for daily individual task tracking.

### Rule 9: "God View" & Continuous AI Micro-Optimization (5–10% Gains)
* **Omniscient Executive Canvas:** Real-time visibility aggregating all departmental streams, workloads, and in-flight communication threads.
* **Retaining Operational "Crumbs":** By capturing discussions, shift notes, and task latencies directly inside the app rather than in third-party chats, scheduled frontier AI runs (Gemini Pro / Claude) can correlate cross-departmental friction points. This reveals micro-inefficiencies (e.g., linen delivery lags during mass checkouts, thermal heating/water pressure mismatches, and early signals of timeshare aidat default), consistently driving 5% to 10% bottom-line performance gains.

### Rule 10: Strategic Pricing & Proposal Workspace
* **Collaborative Deliberation Canvas:** Dedicated workspace capturing mid-decision deliberations, historical revenue comparisons, simulation models, and rationale for both **Yıldat** and **Seasonal/Holiday Room Tariffs** (Bayramlar, Sömestr, Winter Peak).
* **Automated System Triggers:** Proactively alerts L2 directors ahead of seasonal demand spikes (e.g., $T-60$ days to Kurban Bayramı) or annual budget windows (October 1st for upcoming fiscal year operations project).
* **3-Stage Governance:** L2 compiles and proposes $\rightarrow$ L3 reviews, comments, and approves $\rightarrow$ L4 commits to Constant & Formula Registry with effective date bounds.

### Rule 11: Parameterized Timeshare Consignment & Pre-Arrival Upsell Engine
* **Fully Dynamic Policy Cutoffs:** Consignment deadline windows for timeshare owners to deposit their week into the Rental Pool (*Kiralama Havuzu*) are **100% dynamic L4 parameters in the Constant Panel** (no hardcoded days).
* **Automated Usage Campaign ($T-\text{Configured Days}$):** Sends multi-channel notifications (SMS/Email) prompting owners to confirm occupancy or release into the rental pool.
* **If Depositing to Pool:** Immediate digital consignment agreement execution and instantaneous inventory release into transient booking channels (Direct Web / OTAs).
* **If Confirming Stay (Direct Ancillary Upsell):**
  - **Open-Buffet Meal Plans (*Açık Büfe Restoran Paketleri*):** Weekly and daily meal packages discounted 20–25% for earlybird purchase, stabilizing F&B demand forecasting.
  - **Thermal & Therapy Pre-Booking:** Interactive slot selector for private family thermal baths (*aile banyosu*), mud baths, salt rooms, and specialist physical therapy with a 15% prepaid discount.
  - Instant online settlement via integrated Bank Virtual POS (with installment support) and generation of a fast-track arrival QR pass.

### Rule 12: Enterprise Multi-Location Warehouse Management (Multi-Depot WMS) & FEFO/SKT Engine
* **Multi-Tier Depot Hierarchy:** Central Receiving Hub (*Mal Kabul / Ana Depo*), Dry Food, Cold Storage (Meat -18°C, Dairy +4°C, Produce +8°C), Chemicals, and distributed satellite depots (Main Kitchen, A La Carte, Bakery, Thermal Vitamin Bars, Floor Linen Stations, Technical Spares, Pool Chemistry).
* **Inter-Depot Transfers & Requisitions:** Internal material requisition slips (*Ambar Talep Fişi*), transfer slips (*Ambar Transfer Fişi*) with `IN_TRANSIT` auditing, wastage/breakage logs (*Fire & Zayi Fişleri*), and cycle counts (*Sayım Fark Fişleri*).
* **Lot-Level Expiry (SKT) & FEFO Routing:** Mandatory Lot and Expiration Date (*Son Kullanma Tarihi - SKT*) capture at goods receipt. Requisitions enforce First-Expired, First-Out picking across accessible depots.
* **Proactive Daily Expiry Radar ($T-5$ / $T-3$ Day Alerts):** Automated morning scans alert the Executive Chef and F&B Manager to near-expiry ingredients.
* **AI Recipe Utilization Nudges:** Recommends specific open-buffet specials, cold appetizers (*meze*), pastry preparations, or staff dining hall menus (*Personel Yemekhanesi*) to absorb excess perishable stock with zero waste.

### Rule 13: Universal Board & Meal Plan Matrix (Total Dining Flexibility)
* **Decoupled Composite Board Architecture:** Supports Room Only (RO), Bed & Breakfast (BB), Half Board (HB), Full Board (FB), All-Inclusive (AI), Ultra All-Inclusive (UAI), and arbitrary custom group packages (e.g., Dinner-Only Corporate Groups, Ramadan Iftar+Sahur packages keyed to Diyanet sunset/dawn expressions and `entitlement_date`).
* **Unbundled Revenue Allocation:** Automatically distributes package meal portions to respective departmental revenue centers (Breakfast CC, Main Restaurant CC, Beverage Bar CC) for precise Cost of Goods Sold (COGS) and P&L accounting.
* **Dynamic RFID Wristband Entitlements:** Turns on/off open-buffet turnstile access or POS meal-pass deductions based on the reservation's active board plan for that specific calendar date.

### Rule 14: Clinical Contraindication Gates, Gender-Zone Cutoffs & Offline-Resilient RFID Wristbands
* **Medical SPA / FTR Contraindication Gate:** Clinical intake flags (`HYPERTENSION_UNCONTROLLED`, `PREGNANCY`, `OPEN_WOUND`) linked to the guest's MIFARE DESFire EV3 wristband automatically warn or block entry at high-temperature thermal pool/sauna turnstiles.
* **Exact Calendar-Month Age Arithmetic (`fn_age_completed_months`):** Enforces opposite-gender child age cutoffs at Women-Only / Men-Only thermal turnstiles and Turkish child pricing brackets without floating-point `365.2425` birthday drift.
* **Deterministic Edge Whitelists & Offline Door-Lock Key Sequencing:** Edge brokers sync exact active wristband tables (Bloom filters restricted strictly to blacklists). Lost-band hot-swapping increments the card key-sequence counter on the replacement band to invalidate lost bands on offline battery door locks upon first touch, backed by a `T+15m` security re-key SLA.

### Rule 15: Unified Hybrid Inventory Tensor, Lock-Off `coexist_key` & Multi-Window FX Folios
* **Conflict-Free Hybrid Inventory:** Combines transient hotel rooms, 1/26 and 1/52 deeded weeks, rental pool consignments, and lock-off villas using `coexist_key` GiST exclusion constraints, canonical `inv_lock_lockoff_family()` transaction locks, and `inv_category_day_ledger` category-day counters.
* **Multi-Window Split Folios & TCMB FX Locking:** Supports unlimited folio windows ($W_1 \dots W_n$) with 4-tier automated charge routing, daily 15:35 TRT TCMB exchange rate ingestion, and realized FX variance (*Kambiyo Karı/Zararı*) forwarding.

### Rule 16: Statutory 6502 *Cayma Hakkı* Zero-Payment Guardrail, Event-Driven *İcra* & 4857 Labor Engine
* **Zero Payment / Zero *Senet* During 14-Day *Cayma Hakkı*:** Database triggers strictly block collecting any payment or promissory note (*Senet*) until the statutory withdrawal window closes (`CAYMA_WINDOW_OPEN`).
* **Event-Driven *Hukuk/İcra* Pipeline:** Branches from *ilamsız icra takibi* into mandatory mediation (*arabuluculuk*) and *itirazın iptali* only upon recorded debtor objection (*itiraz*), with all legal deadlines driven by recorded service (*tebliğ*) events and judicial recess (*adli tatil*) calendars (Rule 18).
* **4857 Labor Law PDKS & One-Way Shadow Migration:** Enforces weekly 45h, daily 11h, inter-shift 11h rest, and 270h annual overtime caps; validates 11-digit TCKN checksums (`fn_tckn_is_valid`) and prevents shared-phone father/son false merges during ElektraWeb Golden Record cutover.

### Rules 17–21 & 1-A / 3-bis / 3-ter (Phase-2 Red-Team Hardening Amendments)
* **Rule 1-A (Tax-Event Re-Rating & Pinned Snapshots):** Night Audit pins `parameter_snapshot_id` (never `now()`). Management accruals freeze nightly, while invoice-time fiscal lines evaluate against the tax-event date (*vergiyi doğuran olay*) with balanced `TAX_RERATE` contra lines if KDV rates shift mid-stay.
* **Rule 3-bis (Append-Only Financial Ledgers):** Soft-delete and Super-Admin revert are blocked by trigger on all folio, wallet, BOM depletion, commission, and payout ledgers; adjustments occur exclusively via contra-entry.
* **Rule 3-ter (KVKK Crypto-Shredding):** Per-subject encryption keys (`pii_subject_keys`) are destroyed on ≤ 6-month retention schedules (unless under `legal_hold`) to satisfy KVKK statutory destruction without breaking ledger FKs.
* **Rule 17 (Edge Authority & Hardware Life-Safety):** Hardwired fire-alarm dry-contact fail-open on all turnstiles/barriers, zero anti-passback on exit lanes (`CHECK (NOT (direction = 'EXIT' AND anti_passback_enabled))`), and local hardware PLC thermal interlocks.
* **Rule 18 (Event-Driven Legal Clocks):** All statutory clocks run on recorded legal events + holiday/*adli tatil* calendars.
* **Rule 19 (KVKK Art. 9 Data Residency Tiers):** Tier-0 PII/health/minor data stays strictly inside Turkey-resident infrastructure.
* **Rule 20 (Idempotency Outlives Soft-Deletion):** Idempotency and external booking unique indexes never include `WHERE deleted_at IS NULL`.
* **Rule 21 (Accept-Then-Resolve External Truth):** External facts (OTA webhooks, offline sales, Bolu snow-closure stranded stayovers) are always ingested and routed to exception states (`CONFIRMED_OVERBOOKED`, `OFFLINE_OVERDRAFT`, `FORCE_MAJEURE_EXTENSION`).

---

## 2. Document Registry (In Repository Root — 7,460+ Lines of Specifications)
* [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) (28 KB): **Master Product Outline & End-to-End Architectural Blueprint** synthesizing all 11 product suites, 21 rules, and S0 pre-build guardrails.
* [`research001.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research001.md) (26 KB): High-level vision, competitive benchmark, and PMS module overview.
* [`research002_operations_bi_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research002_operations_bi_engine.md) (43 KB): L4 Calculation Engine, Constant Panel, 4-Tier RBAC, Universal Soft-Delete Engine, Total BI & Compliance Hub.
* [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research003_god_view_collaboration_bi.md) (24 KB): God View, Embedded Collaboration, Data Hygiene, Logo/Mikro Gate Forwarder, KBS Blueprint, Continuous AI Optimization.
* [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research004_proposals_upsell_warehouse.md) (12 KB): Strategic Pricing Proposals, Universal Board Matrix, Multi-Location WMS, Resident Pre-Arrival Upsell, and Warehouse SKT/FEFO Engine.
* [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research005_thermal_pos_wristband_hardware.md) (38 KB): Medical SPA/FTR 4D Solver, *Aile Banyoları* Hydro-State Machine, Gender Turnstiles, MIFARE DESFire EV3 Wristband Wallets & POS BOM FEFO Depletion.
* [`research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research006_crs_frontoffice_folio_engine.md) (52 KB): Hybrid Inventory Tensor, Lock-Off DAG, 2-Way OTA/Tour Operator CRS, Child-Bracket AST Engine, Multi-Window FX Folios & OCR/KVKK/ANPR Check-In.
* [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research007_workforce_crm_legal_lifecycle.md) (42 KB): Timeshare Sales Tour CRM, 14-Day *Cayma Hakkı* Escrow, *Senet* & *Hukuk/İcra* Portal, 4857 Workforce PDKS & 5-Stage ElektraWeb Golden Record Migration.
* [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research008_opus_redteam_phase2.md) (134 KB): **Phase-2 Principal Adversarial Red-Team Audit (98 findings: 12 S0, 50 S1, 34 S2, 2 S3 + PostgreSQL 17 Verified SQL Fixes & 15-Scenario Chaos Matrix).**
* [`research_redteam_critique.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_redteam_critique.md) (10 KB): Phase-1 Adversarial Red-Team Report.
* [`research_timeshare.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_timeshare.md) (59 KB): Kat Mülkiyeti Kanunu deeded models, 52-week rotation math, aidat lifecycle, rental pool, mass turnovers.
* [`research_erp_fiscal.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/research_erp_fiscal.md) (65 KB): Logo/Mikro ERP sync, EGM/Jandarma AKBS, GİB %2 Konaklama Vergisi, Sanal POS.

---

## 3. Current Phase Status
* **Status:** **Final Product Outline & Phase-2 Red-Teamed Architectural Blueprint Complete** (7,460+ lines across 12 specification documents, with core S0 constraints verified against PostgreSQL 17).
* Ready to transition into **Sprint 0 / Phase 1 Database DDL Migration & Monorepo Scaffolding** (or legal/YMM sign-off review on `[VERIFY]` statutory default parameters) whenever approved.
