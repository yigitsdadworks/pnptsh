# PANOPTES HOTEL & TIMESHARE ENTERPRISE PLATFORM
## Exhaustive Master Product, Functional & Architectural Outline (Superset Edition)

**Document Reference:** `MASTER-PANOPTES-OUTLINE-v2.0-SUPERSET`  
**Flagship Deployment Target:** Narven Termal Kasaba (Bolu, Turkey — 450,000 $m^2$ Health & Thermal Town)  
**Commercialization Strategy:** Single-Tenant Flagship Beta at Narven $\rightarrow$ Packaged Enterprise Rollout to Thermal Resorts, Deeded Timeshare (*Devremülk*) Estates, Medical SPAs, and Luxury Hospitality Groups.  
**Workspace Documentation Archive:** All 25 deep-dive functional, statutory, and red-team reasoning specifications (`13,000+ lines`) reside in [`llm-notes/`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes).  
**Purpose of This Document:** This document is the **complete, unfiltered functional superset** of the Panoptes platform—incorporating every feature, sub-function, screen, workflow, calculation, hardware interface, report, and Turkish statutory guardrail across global and domestic competitors so leadership can review, prioritize, or prune features at will.

---

## 1. Executive Vision & Competitive Superset Positioning

**Panoptes** is a ground-up, single-tenant enterprise operating system that natively unifies **16 hospitality and real-estate software categories** that resorts previously had to stitch together across fragmented vendors:

| # | Software Category Replaced / Unified | Global & Turkish Competitors Benchmarked & Surpassed | Deep-Dive Spec in `llm-notes/` |
| :-: | :--- | :--- | :--- |
| **1** | **Enterprise Hotel PMS & Cashiering** | Oracle OPERA Cloud, Mews, Cloudbeds, Apaleo, Protel, ElektraWeb, Sedna, AmonRa, RMOS | [`research001`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research001.md), [`research006`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research009_competitor_matrix_turkish_global_pms.md) |
| **2** | **Deeded Timeshare (*Devremülk*), Vacation Club & Exchange** | SPI Software (Orange), Resort Data Processing (RDP), Viewpoint, Merlin, RCI/II, ElektraWeb Devremülk | [`research_timeshare`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research_timeshare.md), [`research010`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) |
| **3** | **KMK HOA General Assembly, Proxy Voting & Sub-Metering** | Apsiyon, Biyos, Senyonet, Turkish *634 Sayılı KMK* Toplu Yapı Systems | [`research010`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research013`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md) |
| **4** | **Timeshare Sales Floor CRM, 6502 *Cayma*, *Senet* & *İcra* Portal** | SPI Sales, Track CRM, Turkish Legal/Enforcement (*İcraPro / YTS*) Systems | [`research007`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research010`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) |
| **5** | **Medical SPA, Balneotherapy, FTR Clinic & Smart Lockers** | TAC Reservation Assistant, Zenoti, Core by Premier, SpaSoft, Pabau EMR, Gantner | [`research005`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research016`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md) |
| **6** | **F&B Touch POS, KDS, E-Ink Buffet Labels & Market Delivery** | Oracle MICROS Simphony, Toast, SambaPOS, NarPOS, Adisyon, Arkhe | [`research005`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research020`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md) |
| **7** | **Multi-Depot WMS, e-Procurement, Butchery Yield & Cost Control** | Oracle Materials Control (MC), Crunchtime, MarketMan, ElektraWeb Satınalma/Stok/Maliyet | [`research004`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research004_proposals_upsell_warehouse.md), [`research012`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md) |
| **8** | **MICE, Banquet Event Orders (BEO) & Function Space Diary** | Oracle OPERA Cloud S&C, Amadeus Delphi.fdc, ElektraWeb Banket | [`research011`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md) |
| **9** | **Turkish Tour Operator Contracting, CRS, OTA & Metasearch** | Sedna Kontrat, AmonRa, HotelRunner, SiteMinder, D-Edge, SynXis, Paximum | [`research006`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research011`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md), [`research024`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md) |
| **10** | **AI Revenue Management System (RMS) & Rate Shopper** | IDeaS G3 RMS, Duetto (GameChanger / BlockBuster), Atomize, RateGain | [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md) |
| **11** | **Omnichannel Guest Journey, Concierge, Kids Club & Adventure Park** | ALICE by Actabl, Duve, Canary Technologies, Akia, ReviewPro, TrustYou | [`research013`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research023`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md) |
| **12** | **Predictive Housekeeping, UHF-RFID Laundry, CMMS & SCADA** | Optii, Flexkeeping, Amadeus HotSOS, Knowcross, Maximo | [`research002`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research002_operations_bi_engine.md), [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research021`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) |
| **13** | **Turkish HR, 4857 PDKS Shift Roster, SGK & Payroll (*Bordro*)** | Logo Bordro Plus, Kolay İK, Meyer PDKS | [`research007`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research021`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) |
| **14** | **USALI 12th Ed P&L, POS Valor Recon, ERP Bridge & Tax Compliance** | Logo Tiger, Mikro V16/Fly, Fairmas, PMI, EGM/Jandarma AKBS | [`research_erp_fiscal`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research_erp_fiscal.md), [`research017`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research017_accounting_finops_treasury_budget_usali.md) |
| **15** | **Smart Room GRMS/BMS, PBX FIAS, 5651 Wi-Fi, IPTV & Security** | Assa Abloy VingCard, Interel KNX, 3CX/Asterisk FIAS, Samsung LYNK, Guardso | [`research013`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research015`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research018`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md), [`research022`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md) |
| **16** | **Embedded Collaboration, "God View" Flight-Recorder & Dual-Tier AI** | Slack + Jira/Linear + Palantir Foundry + Local/Frontier LLM Harnesses | [`research003`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research003_god_view_collaboration_bi.md), [`research025`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md) |

---

## 2. The 21 Ironclad Architectural Rules & Phase-2 Red-Team Guardrails

Every module, table, and workflow is governed by **21 non-negotiable engineering rules** (validated against PostgreSQL 17 during our Phase-2 Red-Team Audit in [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research008_opus_redteam_phase2.md)):

1. **Rule 1 (Zero Hardcoded Constants & L4 AST Calculation Engine):** All tax rates (KDV, 2% Konaklama, TGA Turizm Payı), late-fee interest, commission waterfalls, child age brackets, sanitization buffers, and cutoff timers live in `sys_calculation_parameters` (`namespace.snake_case`) evaluated via a sandboxed, loop-free AST using `NUMERIC(18,4)` fixed-point math and GiST `[effective_from, effective_to)` exclusion constraints.
2. **Rule 1-A (Tax-Event Re-Rating & Pinned Evaluation Dates):** Night Audit pins a `parameter_snapshot_id` (never `now()`). Management accruals freeze nightly, whereas fiscal tax lines re-rate against the **tax-event date (*vergiyi doğuran olay*)** at invoice issuance (posting balanced `TAX_RERATE` contra lines if KDV rates shift mid-stay, e.g., 8% $\rightarrow$ 10%).
3. **Rule 2 (4-Tier RBAC + Context-Aware ABAC & Strict Human SoD):** **L1** (Operational Staff), **L2** (Department Chiefs), **L3** (C-Suite / GM / CFO / Board), **L4-T** (Tenant Super Admin — Narven business parameters), and **L4-V** (Vendor Infrastructure Admin — zero business-parameter write access). Maker-Checker binds approvals to `payload_sha256` and enforces distinct human `master_account_id`s (`maker <> checker <> committer`).
4. **Rule 3 (Universal Soft-Deletes & Atomic Cascade Revert for Master Data):** Operational/master tables carry `deleted_at`, `deleted_by`, `deletion_reason`, and `deleted_by_tx_id` with `WHERE deleted_at IS NULL` partial unique indexes and `trg_parent_must_be_live` FK checks. Super-Admin Revert runs a savepoint dry-run and restores **only** child rows sharing the exact `deleted_by_tx_id`.
5. **Rule 3-bis (Append-Only Financial & Inventory Ledgers):** Fiscal folio postings, wallet ledgers, BOM depletion logs, commission escrows, owner payouts, and legal-expense subledgers are **strictly append-only by database trigger**. Soft-delete and revert are blocked on financial ledgers; adjustments occur exclusively via balanced contra-entries.
6. **Rule 3-ter (KVKK Per-Subject Crypto-Shredding):** Subject PII is encrypted with per-subject DEKs (`pii_subject_keys`). A scheduled destruction job ($\le 6$-month intervals) crypto-shreds expired keys (unless under `legal_hold`) so OLTP, OLAP, audit logs, and backups become permanently unreadable without breaking ledger FKs.
7. **Rule 4 (Total Operational, ISO QMS & Ministry Compliance Scope):** Tracks ISO 9001, 22000, 14001, 27001, 10002, 50001, GSTC Stage-3, closed-loop DÖF, domains/SSL/TÜRKPATENT trademarks, Ministry licenses, boiler/chiller/elevator green tags, and daily pool chemistry/legionella logs.
8. **Rule 5 (Model-Agnostic AI & Device-Agnostic Hardware Harnesses):** Local zero-PII LLM harness (running under caller ABAC read-only views) + scheduled nightly/weekly PII-stripped Frontier Delta pipeline. All AI recommendations land in `ai_recommendations (state = 'QUARANTINED')` requiring human L2 promotion.
9. **Rule 6 (Financial Gate Forwarder & Historical Data Cushions):** Panoptes captures payments, sends digital receipts, and forwards verified payloads to **Logo** or **Mikro** for official e-Fatura/e-Arşiv issuance. Quarterly Soft Closures & cryptographically sealed Yearly Hard Closures (SHA-256 Merkle root) provide sub-second YoY BI queries.
10. **Rule 7 (Master Identity `master_account_id`, TCKN Checksum & Hygiene):** Deterministic synthetic IDs, strict `fn_tckn_is_valid()` 11-digit checksum verification before deterministic merges, suppression of shared-phone merge evidence (`phone_shared_count >= 2` routes to `HOUSEHOLD_LINKED` instead of merging father/son), reversible merge lineage, and front-desk contact hygiene prompts.
11. **Rule 8 (Embedded Collaboration & Visual Workspaces):** Record-anchored `@mention` comment drawers, interactive Gantt charts (Cuma/Pazar mass turnovers, thermal maintenance), and Dual Kanban (Departmental + Personal *"Panom"*).
12. **Rule 9 ("God View" & Continuous AI Micro-Optimization):** Real-time executive command canvas with Flight-Recorder historical time-machine replay correlating operational crumbs across departments for 5–10% efficiency gains.
13. **Rule 10 (Strategic Pricing & Proposal Workspace):** $T-90$/$T-60$ automated triggers (plus dynamic re-triggers on late-announced *Bayram* administrative bridge holidays) and 3-stage governance (`L2 Propose -> L3 Approve -> L4-T Activate`).
14. **Rule 11 (Parameterized Timeshare Consignment & Pre-Arrival Upsell):** Dynamic L4 cutoff windows for deeded owners to confirm stay or consign into the Rental Pool (*Kiralama Havuzu*), paired with İYS-verified earlybird discounted open-buffet and thermal bath upsells.
15. **Rule 12 (Enterprise Multi-Depot WMS, Production Batches & FEFO/SKT):** Central Receiving (*Mal Kabul*) + cold chain + departmental satellite sub-depots, `IN_TRANSIT` transfer slips, mandatory Lot/SKT capture, FEFO picking, batch production sheets for open-buffet consumption, and a 06:00 AM Chef Expiry Radar.
16. **Rule 13 (Universal Composite Board & Meal Plan Matrix):** Decoupled meal privileges (RO, BB, HB, FB, AI, UAI, Dinner-Only Corporate, Ramadan Iftar+Sahur keyed to Diyanet *imsakiye* expressions and `entitlement_date`) with unbundled departmental revenue allocation and live RFID wristband turnstile validation.
17. **Rule 14 (Clinical Contraindication Gates & Offline-Resilient RFID Wristbands):** MIFARE DESFire EV3 mutual authentication, medical contraindication gates at high-temp thermal turnstiles, exact calendar-month (`fn_age_completed_months`) opposite-gender child age cutoffs, dual-mode wallets, exact deterministic whitelists (Bloom filters restricted strictly to blacklists), and door-lock key-sequence re-keying on lost bands.
18. **Rule 15 (Hybrid Inventory Tensor, Category Ledger & Multi-Window Folios):** Conflict-free allocation across Hotel, Deeded Weeks, Rental Pool, and Lock-Off units (`coexist_key` + canonical `inv_lock_lockoff_family` xact lock + `inv_category_day_ledger` to prevent unassigned category oversell), exact calendar-month child pricing (`fn_age_completed_months`), unlimited split folio windows, and TCMB FX ledger locking.
19. **Rule 16 (Statutory Consumer Protection, Legal Enforcement & Labor Guardrails):** Strict database trigger blocking any payment or *Senet* during the 14-day *Cayma Hakkı* window (6502), mandatory *Nama Yazılı Tüketici Senedi*, event-driven *Hukuk/İcra* pipeline branching on debtor *itiraz*, 4857 Labor Law shift/PDKS guardrails, and 1-way authoritative adapter ownership during ElektraWeb shadow migration.
20. **Rule 17 (Edge Authority & Hardware Life-Safety Independence):** Hardwired fire-alarm dry-contact fail-open on all turnstiles/barriers, zero anti-passback on exit lanes (`CHECK (NOT (direction = 'EXIT' AND anti_passback_enabled))`), and local hardware PLC thermal interlocks.
21. **Rule 18 (Event-Driven Legal Clocks):** *Cayma*, *tebliğ*, *itiraz*, *kesinleşme*, *zamanaşımı*, and fiscal issuance deadlines are computed from recorded legal events + official holiday and judicial recess (*adli tatil*) calendars.
22. **Rule 19 (KVKK Art. 9 Data Residency Tiers):** **T0** (TCKN, passport, health intakes, child data, biometrics) resides strictly on Turkey-resident infrastructure; only pseudonymized **T1** and anonymized **T2** aggregates may cross borders.
23. **Rule 20 (Idempotency Outlives Soft-Deletion):** Idempotency keys and external reference unique indexes (`external_booking_id`, POS `client_tx_id`, outbox sequences) never use `WHERE deleted_at IS NULL`.
24. **Rule 21 (Accept-Then-Resolve External Truth):** External facts (OTA webhooks, offline sales, Bolu snow-closure stranded stayovers) are always ingested and routed to explicit resolution states (`CONFIRMED_OVERBOOKED`, `OFFLINE_OVERDRAFT`, `FORCE_MAJEURE_EXTENSION`).

---

## 3. Domain 1: Core PMS, Front Office, Reservations, Tape Chart & Lobby Kiosks
*Detailed in [`research006`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research009_competitor_matrix_turkish_global_pms.md), [`research015`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research019`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md)*

### 3.1 Unified Hybrid Inventory Tensor & Lock-Off Unit Topology
* **Single Conflict-Free Availability Tensor:** Manages Hotel Standard Rooms, Suites, `1+1` ($65\text{ m}^2$), `2+1` ($105\text{ m}^2$), `3+1` ($155\text{ m}^2$) Apartments, and `Forest Villas` ($220\text{ m}^2$) across 10 inventory states:
  1. `TRANSIENT_HOTEL_CONFIRMED` (FIT, Direct Web, OTA, Walk-in)
  2. `DEEDED_OWNER_CONFIRMED` (*Tapulu Malik Kullanımı*)
  3. `RENTAL_POOL_CONSIGNED` (*Kiralama Havuzuna Bırakılmış*)
  4. `EXCHANGE_BANKED_OR_INBOUND` (Internal P2P Swap, RCI, Interval International)
  5. `CLUB_POINTS_RESERVATION` (ClubPoints / Split-Week / Bonus Time)
  6. `GROUP_MICE_BLOCK` (`DEFINITE_DEDUCT`, `ELASTIC_WASH`, `NON_DEDUCT_INQUIRY`)
  7. `TOUR_OPERATOR_ALLOTMENT_OR_GUARANTEE`
  8. `LOCKOFF_PARENT_SHADOW` / `LOCKOFF_CHILD_SHADOW`
  9. `OUT_OF_ORDER_OOO` (Deducts inventory; blocks check-in; requires Maintenance Ticket + return status)
  10. `OUT_OF_SERVICE_OOS` (Minor defect or show-room hold; configurable whether deducted from sellable availability)
* **Lock-Off Unit (*Bağlantılı / Bölünebilir Ünite*) DAG & `coexist_key` Guardrail:**
  * Physical composite units (e.g., `3+1 Villa` splitting into `2+1 Main Apartment` + `1+0 Studio`) use a generated `coexist_key` column in the PostgreSQL `btree_gist` exclusion constraint (`P2-A01`).
  * Booking `2+1` and `1+0` on overlapping dates creates two independent `LOCKOFF_CHILD_SHADOW` rows on the parent `3+1 Villa` that can overlap *each other* while blocking any direct booking of the `3+1 Villa`. Cancelling one child never orphans the sibling's lock!
  * Automatic **Interconnecting Door Deadbolt Verification Task** dispatched to Housekeeping whenever a lock-off transitions between combined and split occupancy.
* **Category-Day Ledger & Fixed-Pin Feasibility Engine (`P2-A02`):**
  * Unassigned category-level bookings decrement `inv_category_day_ledger` atomically via `CHECK (booked_count <= physical_capacity + overbook_allowance)` while verifying interval graph coloring feasibility against pinned (`is_unit_locked_dnm = TRUE`) deeded owner rooms.

### 3.2 Complete Reservation Lifecycle & Specialized Stay Mechanics
* **Reservation Types & Rate Structures:**
  * Single Room, Multi-Room Family Link (*Aile Bağlantılı Rezervasyon* with shared master confirmation `#`), Split-Rate / Rate-Change Mid-Stay (*Kademeli Günlük Fiyat*), Day-Use / Thermal Hourly Room (*Günübirlik Oda Kullanımı* `10:00–18:00` releasing inventory back for night sale if cleaned!), Complimentary (`COMP`), and House Use (`HU`).
* **Sharewiths (*Paylaşımlı Oda / Çoklu Folyo ve Farklı Giriş-Çıkış*):**
  * Supports 2 to 6 independent guests sharing one physical apartment with staggered arrival/departure dates (e.g., Corporate convention roommates or extended family members arriving on different days), with automatic rate-splitting rules: `FULL_RATE_ON_PRIMARY`, `EQUAL_SPLIT_BY_ACTIVE_OCCUPANTS`, or `CUSTOM_FIXED_SHARE`.
* **Accompanying Guests (*Beraberindeki Kişiler*) vs. Separate Folios:**
  * Captures full identity, birth date, TCKN/Passport, and KBS reporting for every adult, child, and infant in the unit.
* **Incognito / Confidential / VIP Masking (`is_incognito = TRUE`):**
  * Masks guest name (`"GUEST - CONFIDENTIAL"`) on standard L1 terminal lists, PBX operator directories, and restaurant hostess screens; tells operators *"Do not confirm guest presence to external callers or visitors"*.
* **Waitlist & Option Expiry Engine:**
  * Prioritizes waitlisted requests by `VIP/Owner Tier -> Length of Stay -> Total Revenue Value`. When a cancellation occurs, holds the released slot for 30 minutes and sends an instant automated WhatsApp/SMS payment link (`"A 2+1 Apartment just opened for Bayram! Confirm within 30 mins"`).
* **Overbooking Walk / Relocation & Bolu Snow-Closure Force Majeure Engine (`P2-K01`):**
  * During winter closures of the Bolu Dağı highway (`ops_force_majeure_events`), waives automatic no-show penalties for stranded arrivals and applies distressed-rate extensions for stranded in-house guests using a strict displacement priority (`OCCUPIED_IN_HOUSE_STRANDED > DEEDED_OWNER_CONFIRMED > MICE_CONTRACTUAL > OTA_PREPAID`).
  * If an arrival must be "walked" to a partner hotel (e.g., Gazelle / Abant Palace), tracks the **Relocation Ledger** (partner hotel invoice, taxi/shuttle cost, welcome apology gift basket, and priority return transfer).
* **Mid-Stay Room Move (*Oda Değişimi*) Workflow:**
  * Requires structured reason code (`GUEST_UPGRADE_PAID`, `FREE_UPGRADE_OP_NEED`, `MAINTENANCE_DEFECT_AC_HEATING`, `NOISE_COMPLAINT`, `VIEW_PREFERENCE`).
  * Atomically: (1) switches old room to `OCCUPIED_DIRTY` (or `OOO` if maintenance defect!), (2) re-keys guest's Apple Wallet / RFID wristbands and increments door lock key-sequence, (3) notifies PBX/IPTV (`GI/GO`), (4) dispatches Bellboy luggage transfer ticket, and (5) prompts receptionist whether to keep original rate or apply target room's tariff.
* **Inter-Department Traces (*Departman Uyarıları / İzler*):**
  * Date-and-time triggered operational reminders attached to a reservation and routed to a specific department (e.g., *"On Check-In Day 15:00 -> Send Baby Crib & Bottle Warmer [Housekeeping]"*, *"On Day 3 19:00 -> Deliver Anniversary Cake to Table [F&B]"*). Resolves only when the target department marks the trace `COMPLETED` with staff signature.

### 3.3 Tape Chart (*Blokaj*), <45s Counter Check-In, Kiosks, Digital Keys & ANPR
* **Interactive Tape Chart & 4-Factor Auto-Assignment Solver:**
  * Optimizes unassigned rooms via: (1) **Tetris Gap Minimization** (eliminating unsellable 1-night orphan gaps between 7-night stays), (2) **3D Manhattan Proximity** (placing a family's 3 booked apartments on the same floor/corridor), (3) **ADA / Medical Proximity** (elevator & ramp access for FTR patients), and (4) **Wear-and-Tear / Rental-Pool Equity** (rotating occupancy evenly across consigned timeshare apartments so all pool owners earn fair payouts!).
* **<45-Second Counter Check-In & Hardware Integration:**
  * Optical MRZ + ICAO 9303 NFC reader scans Turkish ID (*TCKK*) or Passport in 1.5 seconds $\rightarrow$ validates 11-digit TCKN checksum (`fn_tckn_is_valid`) $\rightarrow$ checks child age brackets (`fn_age_completed_months`) for age-fraud discrepancies $\rightarrow$ pushes digital *Konaklama Belgesi* & KVKK/İYS consent to countertop signature tablet $\rightarrow$ captures EMV Pre-Auth $\rightarrow$ encodes MIFARE DESFire EV3 wristbands $\rightarrow$ queues asynchronous EGM/Jandarma AKBS report.
* **Self-Service Lobby Kiosks with Motorized RFID Wristband Dispensers (`Suite 15`):**
  * QR lookup $\rightarrow$ ID scan + live facial match $\rightarrow$ KVKK e-signature $\rightarrow$ EMV pinpad payment $\rightarrow$ dispenses encoded Adult & Child silicone RFID wristbands from internal dual hoppers! If arriving early (`10:00–14:00`), dispenses wristbands with immediate campus/pool/restaurant entitlements and activates the apartment door lock over-the-air the instant Housekeeping marks the unit `INSPECTED`.
* **Apple Wallet & Google Wallet NFC Room Keys (Express Mode & Power Reserve):**
  * Native digital pass provisioning allowing iPhone and Apple Watch users to unlock doors and tap turnstiles without waking their phone, working up to 5 hours after phone battery depletion.
* **ANPR (*Plaka Tanıma Sistemi*) Vehicle Gate Barrier Automation:**
  * Matches arriving vehicle license plates against active reservations and deeded owner profiles; opens main barrier automatically, triggers BMS apartment pre-heating (`Suite 13`), alerts VIP desk, and blocks checkout barrier exit if the guest's folio has an unsettled balance (subject to legal guardrails in `P2-C11`).

---

## 4. Domain 2: Multi-Window Cashiering, AR, Night Audit, USALI FinOps & Fiscal Gate
*Detailed in [`research_erp_fiscal`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research_erp_fiscal.md), [`research006`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research009_competitor_matrix_turkish_global_pms.md), [`research017`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research017_accounting_finops_treasury_budget_usali.md)*

### 4.1 Unlimited Split Folio Windows ($W_1 \dots W_n$) & Automated Charge Routing
* **8 Standard Folio Window Templates per Reservation:**
  * **$W_1$ (Agency / Corporate / OTA VCC Master):** Room + contracted Board charges routed automatically; guest never sees confidential B2B/Tour Operator net rates on their personal receipt!
  * **$W_2$ (Primary Guest Personal Extras):** Minibar, A La Carte dining, paid spa treatments, room service.
  * **$W_3$ (Timeshare Owner Utility, Extra Cleaning & Aidat Offset):** Sub-metered electricity/heating/water overages (`Suite 13`), split-week extra turnover cleaning fees, and *Demirbaş* breakage charges.
  * **$W_4 \dots W_7$ (Co-Guest / Sharewith Individual Windows):** Separate personal windows for each adult roommate.
  * **$W_8$ (Shadow Package Allowance Wrapper):** Tracks consumed vs. unconsumed daily credits (e.g., *"Includes 1,000 TRY/day Spa credit"*) and writes off unused allowance to `Package Profit` at Night Audit without inflating guest invoices.
* **4-Tier Charge Routing Engine & Daily Cap Overflow:**
  * Evaluates `Specific Line Override -> Guest/Window Rule -> Group/Company Contract Rule -> Default Window`. Supports daily spending caps (e.g., *"Company pays up to 750 TRY/day of F&B on $W_1$; any excess automatically spills over to Guest Personal Window $W_2$"*!).
* **Interactive Cashier Operations (Append-Only Ledger `Rule 3-bis`):**
  * Drag-and-drop charge transfer between windows or across rooms (with guest/L2 signature); split single charge by amount, percentage, or equal shares; Rebate/Allowance contra-posting with mandatory reason code and L2 Maker-Checker approval.

### 4.2 Credit Card Lifecycle, Advance Deposits, City Ledger (AR) & Blind Drops
* **Credit Card Pre-Auth & Incremental Auth Engine:**
  * Calculates check-in pre-authorization (`Unpaid Room+Tax + DailyIncidentalBuffer * Nights`).
  * Runs automated nightly **Incremental Authorization (*Ek Provizyon*)** when a guest's $W_2$ folio balance approaches their current pre-auth ceiling; if incremental auth declines, automatically pauses wristband POS charging privileges (`POST_TO_FOLIO_SUSPENDED`) and alerts Reception.
  * Executes automatic **Pre-Auth Release / Void (*Provizyon Çözme*)** on check-out if the guest settles by cash or a different card, preventing bank complaints over frozen credit limits.
* **3-Ledger Accounting Triangulation:**
  1. **Advance Deposit Ledger (`340 Alınan Sipariş Avansları`):** Prepayments collected before arrival sit in unearned liability and never mix with in-house revenue until atomic check-in.
  2. **Guest Ledger (`108 / 120 Konaklayan Misafir Cari`):** Live in-house balances.
  3. **City Ledger / Accounts Receivable (`120 Acente & Kurumsal Cari`):** Direct-bill corporate and tour operator accounts with credit limits, 6-bucket aging (`Current, 1–30, 31–60, 61–90, 91–120, 120+`), 3-stage Dunning letters, unapplied payment matching, and Travel Agent Commission calculation.
* **Blind Cash Drop (*Kör Kasa Teslimi*):**
  * At shift close, the cashier counts physical TRY, EUR, USD, and GBP notes/coins into a denomination grid **without seeing the system's expected cash balance**—eliminating the ability to pocket cash overages or conceal shortages!

### 4.3 Non-Blocking 20-Step Night Audit, Gate Forwarder, POS Valor Recon & USALI 12th P&L
* **Checkpointed 20-Step Night Audit State Machine (`P2-J01`):**
  * Runs via a durable queue worker pinning `parameter_snapshot_id` (`P2-J04`): resolves due-outs/no-shows $\rightarrow$ verifies open POS checks (allowing 24h/Sahur outlets to remain open via `entitlement_date`!) $\rightarrow$ posts idempotent room, composite board unbundling (`Rule 13`), and tax accruals $\rightarrow$ reconciles 3-Ledger Trial Balance (`Opening + Debits - Credits = Closing`) $\rightarrow$ rolls business date $\rightarrow$ generates SHA-256 daily snapshot.
* **Logo / Mikro Gate Forwarder & Turkish Tax Suite:**
  * Transmits balanced daily journal vouchers (*Mahsup Fişi*) and UBL-TR 1.2 invoice payloads isolating **2% Konaklama Vergisi (Code 0059)**, **KDV (10% / 20%)** with invoice-date tax re-rating (`Rule 1-A`), **TGA Turizm Payı (*Binde 7.5* standard / *Binde 3.75* thermal incentive)**, and **GİB e-Adisyon / GMP-3 ÖKC** fiscal receipt links.
* **Bank POS Valor & Commission Settlement Reconciliation (`Suite 17`):**
  * Matches every physical and Virtual POS slip (`RRN / Approval Code`) against bank settlement files, verifying exact block/valor release dates (`e.g., 28-day block`) and installment commission rates, plus 1-click **Chargeback (*Ters İbraz*) Defense Dossier PDF** generation.
* **Live USALI 12th Revised Edition Departmental P&L & GOPPAR:**
  * Maps every transaction simultaneously to Turkish THP (`600/740/760/770`) and USALI 12th Schedules (Schedules 1–16, including All-Inclusive Package Subschedules, Schedule 9 Energy/Water/Waste, and Schedule 15 FTE Labor Productivity).

---

## 5. Domain 3: Channel Manager (CRS), OTA VCCs, Tour Operator Contracts & AI RMS
*Detailed in [`research006`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research011`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md), [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research024`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md)*

### 5.1 Two-Way OTA Channel Manager, Virtual Credit Cards (VCC) & Airbnb Villa Sync
* **Sub-50ms Transactional ARI Delta Bus:** Pushes Availability, Rates, and Restrictions (`MinLOS, MaxLOS, CTA, CTD, Stop-Sell`) to Booking.com, Expedia, Airbnb, Agoda, HotelRunner/SiteMinder bridges, Otelz, ETS Tur, Jolly Tur, Setur, Tatilbudur, Paximum, and Google Hotel Ads.
* **OTA Virtual Credit Card (VCC) Automation & Guardrails (`Suite 24`):**
  * Parses `VCC_Activation_Date` and `VCC_Max_Authorized_Amount`; runs an automated `08:00 AM` batch charging active arrival VCCs on $W_1$.
  * **Hard Guardrails:** Blocks charging guest extras ($W_2$) to an OTA VCC and blocks refunding guest personal payments onto an OTA VCC.
  * **Monthly OTA Commission Reconciliation Workbench:** Flags No-Shows, Waived Cancellations, Invalid Cards, and Shortened Stays and syncs them back to Booking.com/Expedia APIs before the monthly reconciliation cutoff so the resort never pays commission on unmaterialized stays!
* **Discount Stacking Guard & Hurdle-Violating Modification Interceptor:**
  * Prevents OTA Geo-Rates, Mobile Rates, and Genius/Preferred discounts from unintentionally stacking below the L4 Minimum Margin Floor.
  * If an OTA guest books a 4-night stay to bypass a 3-night weekend `MinLOS` hurdle and then submits a modification shortening the stay to 1 Saturday night, the webhook interceptor catches the hurdle violation and re-prices to the 1-night rack rate or routes to `MODIFICATION_REVIEW_QUEUE`.

### 5.2 Turkish Tour Operator Contracting (*Kontrat & Aksiyon Motoru*) & Child-Bracket AST
* **Master Season Contract Sheets (Sedna / AmonRa Superset):**
  * Market/Nationality-locked contracts (`TR`, `CIS`, `EU`, `MENA`) with `ALLOTMENT_RELEASE`, `GUARANTEE_COMMITMENT` (*Boş-Dolu Garantisi*), and `BACK_TO_BACK_CHAIN` inventory modes.
* **Multi-Layered Action & Early Booking Combinability Algebra:**
  * Supports `EB1 / EB2 / EB3` (with retroactive *EB Uzatma* tracking), `Stay X Pay Y` (`7=6`, `14=12` on Cheapest, First, Last, or Prorated Average night), `Long-Stay %`, `Honeymoon`, `Senior 60+`, and `Midweek Thermal Promo` with configurable `SEQUENTIAL_COMPOUND` vs. `ADDITIVE_ON_BASE` stacking matrices.
  * **Pre-Checkout Agency Voucher vs. Folio Audit** & **Season-End Volume Kick-Back / Override Rebate Ledger**.
* **Turkish Child-Bracket Age AST Engine (`fn_age_completed_months`):**
  * Evaluates exact completed calendar months on check-in date (`P2-D01` verified fix—eliminating the `365.2425` birthday bug) across arbitrary contract brackets (e.g., `1st Child 0–83 mos Free`, `2nd Child 0–35 mos Free / 36–143 mos 50%`), including Single-Parent (`1 Adult + 1/2 Children`) overrides and automatic Front Desk TCKK OCR age-discrepancy alerts.

### 5.3 AI Revenue Management System (RMS), Open Pricing & *BlockBuster* Displacement
* **Open Pricing & FPLOS Hurdle Solver (Duetto / IDeaS G3 Superset):** Independent yielding by channel, segment, and unit type; automated `MinLOS/CTA/CTD` hurdle recommendations.
* **Regional Thermal Competitor Rate Shopper:** Scrapes daily rates and stop-sells across Bolu, Abant, Sapanca, and Afyon thermal competitors.
* **MICE Group Displacement Calculator (*BlockBuster*):** Weighs total group room + BEO F&B/AV net profit against displaced transient room + thermal/POS ancillary margin to output a Minimum Acceptable Group Rate.

---

## 6. Domain 4: Deeded Timeshare (*Devremülk*), Vacation Club, Exchange, Resale & KMK HOA
*Detailed in [`research_timeshare`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research_timeshare.md), [`research004`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research004_proposals_upsell_warehouse.md), [`research010`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research023`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

### 6.1 Turkish *Kat Mülkiyeti Kanunu* (KMK) Deeded Share Registry & 52-Week Calendar Engine
* **Deeded Fractional Registry (*Tapu & Hisse Kütüğü*):**
  * Supports `1/52` (7-day weekly), `1/26` (14-day bi-weekly), `1/104` (**Biennial** Odd-Year *Tek Yıl* / Even-Year *Çift Yıl*), and `1/156` (**Triennial**) co-ownership deeds across `Ada / Parsel / Blok / Bağımsız Bölüm / Dönem Kodu`.
  * Tracks multi-owner co-tenancy (*Paylı / Elbirliği Mülkiyeti*), mortgages, liens (*İpotek / Haciz / Aile Konutu Şerhi*), and mandatory **KMK Madde 61 Annual Maintenance Periods (*Bakım Dönemi*)**.
* **52-Week Period Matrix & Dynamic Hijri-Gregorian Holiday Overlay:**
  * Supports **Fixed Weeks (`Sabit Dönem 1–52` + Leap `Week 53 Artık Hafta`)** and **Floating Season Bands (`Super-Red Sömestr/Bayram`, `Kırmızı`, `Beyaz`, `Mavi`)** across Friday-to-Friday and Sunday-to-Sunday turnover cycles.
  * Automatically shifts floating rotation fairness using modular arithmetic and overlays drifting Islamic holidays (*Ramazan Bayramı* & *Kurban Bayramı* shifting ~11 days earlier each solar year) so high-demand holiday weeks are governed accurately.

### 6.2 Dual-Ledger Vacation Club Points, Split-Week Stays, Banking & Borrowing
* **Deeded + ClubPoints Overlay (HGV / MVC / DVC Benchmark):**
  * Owners can occupy their deeded week directly OR convert their annual right-of-use into **Narven ClubPoints** based on a skim-free equilibrium valuation chart (`Midweek Night = 10% of Weekly Points`, `Friday/Saturday Weekend Night = 20% of Weekly Points`).
* **Split-Week Stays (*Bölünmüş Hafta: 3 Gece Haftasonu + 4 Gece Haftaiçi*) & Housekeeping Tokens:**
  * Allows splitting a 7-night entitlement into two separate stays, consuming 1 included **Housekeeping Turnover Token** on the first stay and automatically charging the L4 **Extra Split-Stay Turnover Cleaning Fee** on the second stay!
* **Banking (*Dönem Dondurma*), Borrowing (*Avans Kullanım*) & Open Season (*Bonus Time*):**
  * Parameterized deadlines for banking unused weeks/points into next year; borrowing from next year gated by **Mandatory Prepayment of Next Year's Estimated *Yıldat*** (`research010`); points rescue/extension fees; and short-notice (e.g., $\le 14$ days before arrival) discounted cash **Open Season / Bonus Time** bookings for owners.
* **Guest Certificates (*Misafir Sertifikası / Vekalet Atama*):**
  * Owners can assign their week to relatives or friends via the Owner PWA (`annual_free_guest_certificates` quota followed by an L4 administrative issuance fee), generating a dedicated pre-arrival KBS & KVKK link for the assignee.

### 6.3 Parameterized Rental Pool (*Kiralama Havuzu*), P2P Swaps & External Exchange (RCI / II)
* **Parameterized Consignment & Pre-Arrival Upsell Funnel (`Rule 11`):**
  * At $T-\text{Configured Days}$ (seasonally parameterized in L4), prompts owners via SMS/Email/PWA:
    * **Option A (Deposit to Rental Pool):** Digital consignment contract execution, immediate release of the apartment into transient OTA/Direct channels, configurable revenue waterfall (`Gross Room Revenue - OTA Channel Commission - Turnover Cleaning Fee -> Owner % / Resort Management %`), automatic withholding/KDV check, and net payout to Owner Bank IBAN or **1-Click *Yıldat* Debt Offset**.
    * **Option B (Owner Confirms Attendance):** Immediate earlybird upsell carousel offering **20–25% discounted Open-Buffet Meal Packages** and **15% discounted *Aile Banyosu* / FTR Cure pre-bookings**.
* **Internal Member-to-Member Direct & Triangular (3-Way Cycle) Swap Engine:**
  * Bulletin board matching owners who want to swap Season/Week/Unit types (`Owner A -> Owner B` or 3-way `A -> B -> C -> A` cycle solver!) with automated upgrade-tier difference settlement.
* **External Exchange Network Bridge (RCI, Interval International, 7Across):**
  * **5-Point Spacebanking Verification Gate:** Blocks RCI/II deposit approval if the owner has unpaid *Yıldat* or overdue *Senet* installments.
  * Sliding-scale **Trading Power Units (TPU)** calculation, bulk spacebanking, and **Inbound Exchange Guest Manifest Import** (attaching mandatory resort thermal/energy surcharge folios to incoming RCI/II guests).

### 6.4 Official Secondary Resale Board, ROFR (*Önalım*), Inheritance (*Miras*) & KMK HOA
* **Resort-Managed Secondary Resale Marketplace & Anti-Scam Protection:**
  * Official listing board with price-floor guardrails, **7-Ledger Automated *Borcu Yoktur* (No-Debt Clearance) Verification**, contractual **15-Day Right of First Refusal (ROFR / *Önalım Hakkı*)** buyback evaluation timer, 4% *Tapu Harcı* & WebTapu transfer packet generator, and **TÜFE/FX-Indexed Equity Upgrade (*Üst Tipe Geçiş*) Calculator**.
* **Deceased Owner / Inheritance (*Veraset İlamı*) & Co-Heir Representative Engine:**
  * Places deceased accounts in `ESTATE_SUCCESSION_HOLD`, ingests notary/court *Mirasçılık Belgesi*, enforces **KMK Madde 31 Common Representative (*Ortak Temsilci Atama*)**, and rotates annual usage rights fairly across multiple heirs.
* **Statutory 634 Sayılı KMK General Assembly (*Kat Malikleri Genel Kurulu*) & Voting Engine:**
  * Automates 15-day *Çağrı Mektubu* dispatch, validates **KMK Madde 31 Proxy Caps** ($\le 5\%$ of total votes for properties $>40$ units) and **$1/3$ Single-Owner Voting Ceiling**, blocks Board members on *İbra* (release of liability) votes, computes Dual-Majority (*Sayı ve Arsa Payı Çoğunluğu*) live quorums, archives the digital *Karar Defteri* & *Muhalefet Şerhi*, and separates **Operating Budget (*İşletme Projesi*)** from **Reserve Fund (*Demirbaş Yenileme Fonu*)** accounting.
* **Stay-Based Smart Utility Sub-Metering & KMK Madde 64 Holdover Eviction Packet:**
  * Reads M-Bus/Modbus (or mobile OCR photo) **Electricity (`kWh`), Calorimeter Heating (`MWh`), Cold Water (`m³`), and Thermal Hot Water (`m³`)** meters at exact Check-In and Check-Out (`Suite 13`), billing overages above contract quotas to Owner Window $W_3$.
  * Generates a 1-click **KMK Madde 64 Administrative Police/Zabıta Eviction Dossier** if a holdover occupant refuses to vacate at period end.

---

## 7. Domain 5: Timeshare Sales Floor CRM, 6502 *Cayma*, Off-Plan Pre-Sales, *Senet* & *İcra*
*Detailed in [`research007`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research010`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research023`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

### 7.1 OPC Lead Capture, Tour Waves & Live 40-Table Sales Pit Board
* **Lead & Tour Generation:** Off-Premises Contact (OPC) field tablets, telemarketing Mini-Vac packages, in-house hotel guest tour invitations, and Owner Referral reward tracking.
* **Sales Floor Pit Rotation (`Reception Tour Desk -> Podium Speaker -> Liner (Sales Rep) -> Take-Over Closer -> VLO Quality Officer`):**
  * Live visual Pit Board with 15-minute atomic inventory reservation holds while a contract is on the closing table, and promotional tour-gift voucher tracking (thermal day passes, dinner buffets, fuel cards charged to `SALES_PROMO_CC`).

### 7.2 Statutory *6502 Sayılı TKHK* Guardrails, Off-Plan Insurance & Commission Escrow
* **Pre-Contract *Ön Bilgilendirme Formu* Sequence Lock:**
  * Hard-blocks printing the main contract unless the statutory *Ön Bilgilendirme Formu* was signed at least $\ge 1$ day prior (or logged with separate timestamped verification), preventing the statutory withdrawal window from expanding from 14 days to **1 full year** under TKHK!
* **Hard 14-Day *Cayma Hakkı* Zero-Payment & Zero-*Senet* Database Trigger (`P2-F01`):**
  * Database trigger strictly raises `CAYMA_WINDOW_OPEN` if any staff member attempts to collect cash, charge a card, or print/store a *Senet* before `cooling_off_expires_at` (computed via `Rule 18` event-driven legal clock from actual deed/contract delivery!).
* **Off-Plan Construction Pre-Sale (*Ön Ödemeli Devre Tatil*) Guardrail (`Suite 23`):**
  * Blocks activating any off-plan contract without a linked **Building Completion Insurance Policy (*Bina Tamamlama Sigortası*)** or Bank Guarantee Letter and tracks the 36-month statutory delivery ceiling.
* **Multi-Tier Sales Commission Escrow & Automated Clawback:**
  * Calculates Liner, Closer, Team Leader, and OPC commissions via L4 AST; holds in `ESCROW_PENDING` until both the 14-day cooling-off window AND minimum down-payment threshold clear; automatically posts offsetting `CLAWBACK_DEBIT` entries if a contract defaults early or withdraws via late postal dispatch (`P2-F02`).

### 7.3 *Nama Yazılı Tüketici Senedi* Servicing & Event-Driven *Hukuk/İcra* Portal
* **Mandatory *Nama Yazılı* Consumer Promissory Note Generator:**
  * Prints statutory **Nama Yazılı (Registered to Name, NOT to Order/*Emre Yazılı*)** promissory notes as mandated by *6502 Sayılı Kanun Madde 4/5* (since *emre yazılı* notes taken from consumers are legally void!).
  * Tracks physical vault custody (`VAULT_CUSTODY -> BANK_COLLECTION -> PAID / PROTESTED`), calculates statutory **Early Payoff Discounts (*Erken Kapama İndirimi*)**, enforces the **Muacceliyet (Acceleration) Precondition** (requiring default on at least 2 consecutive installments totaling $\ge 10\%$ of contract value + 30-day written notice before accelerating remaining notes!), and triggers `TAPU_TRANSFER_ELIGIBLE` at 100% principal clearance.
* **Event-Driven *Hukuk & İcra* Pipeline (`P2-F05` Remediated):**
  * Models legal reality accurately: `Soft Reminder -> Official Notary Notice (Noter İhtarnamesi + Tebliğ Date) -> Direct Enforcement Filing (İlamsız İcra Takibi / Ödeme Emri Tebliği)`, branching into **Mandatory Mediation (*Dava Şartı Arabuluculuk*) + *İtirazın İptali Davası*** only if the debtor files a formal objection (*İtiraz*) within 7 days of service!
  * **External Law Firm ABAC Portal:** Row-isolated view (`assigned_law_firm_id`) for contracted attorneys to log *İcra Esas No*, upload court PDFs, post court/attorney fees (*AAÜT*) to a segregated `legal_expense_subledger`, and submit Maker-Checker **Debt Restructuring Protocols (*Borç Yapılandırma Protokolü*)**.

---

## 8. Domain 6: Medical SPA, Balneotherapy, *Aile Banyoları*, Smart Lockers & Sports
*Detailed in [`research005`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research016`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md)*

### 8.1 Clinical Balneotherapy & Physical Therapy (FTR) EMR (`Sağlık Bakanlığı Kaplıca Yönetmeliği`)
* **Physician & FTR Assessment (`T0` Encrypted Store):**
  * Interactive **3D/2D Anatomical Body Map** charting VAS pain scores (0–10), Ashworth spasticity grades, goniometric Joint Range-of-Motion (ROM) degree deltas (pre-cure vs. post-cure), surgical scars, and open dermatological lesions (blocking peloid mud application on open wounds!).
  * ICD-10 diagnosis coding and **14-Day Thermal Cure Prescription Builder (*Kaplıca Kür Reçetesi*)** across Peloid Mud Baths, Sulfur/Bicarbonate Baths, Underwater Jet Massage, Electrotherapy/TENS, Traction, Paraffin, and Inhalation therapy.
  * **Pre-Session Vital Signs Interlock (`<180 min` freshness gate)** and **Dynamic RFID Wristband Contraindication Policy** (blocking or warning guests with `HYPERTENSION_UNCONTROLLED`, `CARDIAC_ARRHYTHMIA`, or `PREGNANCY` when they tap at high-temperature $>38.5^\circ\text{C}$ thermal pool or sauna turnstiles!).
  * **`e-İmza` Cure Completion Discharge Report (*Kür Sonu Epikriz Raporu*)**.

### 8.2 4D Appointment Solver, *Aile Banyoları* Hydro-Engine & Gender Turnstiles
* **4D Constraint Scheduling Solver (`TAC / Zenoti Superset`):**
  * Enforces non-overlapping allocation across `Treatment Cabin` $\cap$ `Certified Therapist (matching gender preference & skill matrix)` $\cap$ `Portable Medical Equipment` $\cap$ `L4 Modality Sanitization Buffer` via PostgreSQL `btree_gist` exclusion constraints, plus **3-Phase Pipelined Turkish Hammam (*Göbek Taşı + Kese-Köpük*)** multi-attendant throughput scheduling.
* **Private Family Thermal Baths (*Aile Banyoları*) 9-State Hydrological Engine:**
  * Automates slot reservations and physical tub turnaround: `READY -> RESERVED_WAITING -> IN_USE -> OVERSTAY_WARNING -> USED_DIRTY -> DRAINING -> SANITIZING -> REFILLING -> TEMP_CHECK (PT100 inline sensor 38°C–41°C) -> READY` (with hardware PLC high-temp scalding cutoff `Rule 17` and automatic maintenance escalation if drain/fill valves exceed SLA).
* **Gender-Segregated Zone Turnstiles & Exact Calendar-Month Child Gate (`P2-D01`):**
  * Enforces Women-Only, Men-Only, and Mixed Family pool schedules (with `SWEEP_AND_LOCK` transition buffer) and validates opposite-gender accompanying children using exact completed calendar months (`fn_age_completed_months(dob, current_date) < thermal.segregated_zone_child_max_age_months`, e.g., 72 months).

### 8.3 Anti-Clustering Smart Lockers, Day Passes, Local Memberships, Back-Bar BOM & Sports
* **4-Factor Spatial-Temporal Smart Locker Allocator (Gantner GT7 Benchmark):**
  * Assigns changing-room lockers by maximizing physical distance from any locker assigned within the last 10 minutes—preventing 15 arriving guests from crowding around adjacent lockers simultaneously! Supports ADA/VIP lower-row pinning and `<100ms` *"Forgot My Locker Number"* wristband info readers.
* **Day-Pass (*Günübirlik*) Guests, Local Bolu Memberships & Heated Loungers:**
  * Dynamic weekday/weekend/holiday day-pass pricing, family bundles, local resident 6/12-month wellness memberships with **Contract Freeze (*Üyelik Dondurma*)** proration, and NFC-reserved **Heated Stone Loungers (*Sıcak Taş Yatak*)** & Poolside Cabanas with waiter call buttons.
* **Back-Bar Cabin BOM Depletion & 5-Tier Therapist Commissions:**
  * Deducts exact grams of peloid mud and milliliters of aromatherapy oil from the `CABIN_CLUSTER_DEPOT` upon treatment completion (`Rule 12` FEFO), tracks therapist ergonomic fatigue points, and calculates 5-tier commissions (Base + Modality Weight + Utilization Bonus + **Requested Therapist Fee *"İsme Özel Terapist Farkı"*** + Chair-Side Retail Upsell %).
* **Fitness, InBody Biometrics, Reformer Pilates & BMS Floodlight Sports Courts:**
  * InBody 770 / Tanita body-composition import, visual Reformer carriage booking, and outdoor tennis/football/basketball court reservations that automatically switch court floodlights ON/OFF via BACnet/Modbus relays!

---

## 9. Domain 7: Cashless RFID Wristband, Touch POS, KDS, Buffet Labels & *Kasaba Market*
*Detailed in [`research004`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research004_proposals_upsell_warehouse.md), [`research005`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research020`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md)*

### 9.1 MIFARE DESFire EV3 Cryptographic Wristband, Dual Wallets & Parental Controls
* **Clone-Proof Security & Hot-Swap:** AES-128 3-pass mutual authentication (`MIFARE DESFire EV3 / NTAG424 DNA`), `<500ms` lost-band revocation (`Bloom blacklist + exact deterministic whitelist` per `P2-C01`), and offline battery door-lock key-sequence counter incrementing (`P2-C02`).
* **Dual-Mode Spending & Parental Caps:**
  * **Mode A (Post-to-Folio):** For hotel guests and verified owners within pre-auth/credit limits.
  * **Mode B (Prepaid Digital Wallet):** Top-up via kiosks/reception/PWA for day visitors (*Günübirlik*) with instant unspent balance refund at departure (structured under 6493 Sayılı Kanun closed-loop campus exemption).
  * **Parental Controls:** Parents toggle child spending privileges, set daily TRY caps, and block specific categories (`ALCOHOL_BLOCKED` mandatory for minors $<18$, `ARCADE_DAILY_CAP`, `SPA_BLOCKED`).

### 9.2 Advanced Table-Service Touch POS (Oracle Simphony / SambaPOS Superset)
* **Floor Plans, Seat Assignment & Dynamic BOM Modifiers:**
  * Vector table maps with 7-state SLA aging rings; clockwise seat ordering (`Seat 1..N` + `Seat 0 Shared`); Forced/Optional Modifier trees with action prefixes (`NO = 0.0x`, `LIGHT = 0.5x`, `EXTRA = 1.5x`, `DOUBLE = 2.0x`, `ON_SIDE = +1 dip cup`) that dynamically scale raw ingredient gram deductions in the WMS!
* **4-Course Hold & Fire (*Marş Sistemi*) & Fractional Check Splitting:**
  * Waiter handheld `[🔥 FIRE COURSE 3: ANA YEMEK YÜRÜ]` and `[⚡ RUSH]`; Split Check by Seat, by Drag-and-Drop Item, by Equal Shares, or **Fractional `1/N` Item Split** (splitting 1 shared Künefe or wine bottle `1/3` across 3 guests with exact penny rounding and a single BOM deduction guard!).
  * Table Merge/Unmerge, Table Move with KDS re-routing banner, Waiter Shift Handover (*Garson Masa Devri*), Smart Combo Auto-Bundling, Happy Hour pricing, and Void/Waste/Return state machine (`RETURN_TO_STOCK` vs. `PHYSICAL_WASTE_SPOILAGE`).

### 9.3 Backward-Paced KDS, Wireless E-Ink Buffet Labels & *Kasaba Market* / Villa BBQ Delivery
* **Backward-Scheduled Cook-Time Pacing KDS:**
  * Calculates $T_{\text{activate}}(i) = T_{\text{fire}} + (D_{\max} - D_i)$ across `KDS-GRILL`, `KDS-HOT`, `KDS-COLD`, and `KDS-PASTRY` so a 16-minute well-done steak, 8-minute mantı, and 3-minute salad finish at the exact same minute for the Expo pass!
* **Wireless 4-Color E-Ink Open-Buffet Smart Labels (*Dijital Büfe İsimlikleri*):**
  * Synced automatically from the Daily Buffet Production Sheet (`Suite 12`), displaying 5-language dish names (`TR, EN, DE, RU, AR`), calories, Halal/Vegan icons, and 14 EU/Turkish Codex allergen badges in front of every chafing dish.
* **Apartment Grocery Delivery (*Kasaba Market*), Villa BBQ Packages & Corridor Tray Retrieval:**
  * Families order groceries, breakfast baskets, returnable 19L Demijohn water (*Damacana Depozito Takibi*), and multi-department **Villa BBQ Packages (*Mangal Paketi*: Butcher meats + Cold mezes + Market charcoal/firelighters + optional grill-lighting task)** via the PWA for buggy delivery; parses variable-weight EAN-13 deli barcodes (`27PPPPPWWWWWC`); and tracks **In-Room Dining Corridor Dirty Tray Retrieval** via QR/NFC door-frame taps!

---

## 10. Domain 8: Multi-Depot WMS, e-Procurement, Butchery Yield, Buffet Production & SMM Cost Control
*Detailed in [`research004`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research004_proposals_upsell_warehouse.md), [`research012`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md)*

### 10.1 Multi-Tier Warehouse Topology, FEFO/SKT Picking & 06:00 AM Chef Expiry Radar
* **20+ Central & Satellite Sub-Depots:** Central Receiving (*Mal Kabul*), Dry Food, Cold Chain (`-18°C Meat`, `+2°C Poultry`, `+4°C Dairy`, `+8°C Produce`), Non-Food/Chemicals, Technical Spares, and satellite depots (*Nar/Kızılcık* Main Kitchen, A La Carte, Bakery/Patisserie, Vitamin Bars, Spa Cluster Depots, Floor Linen Stations, Pool Chemistry).
* **Inter-Depot Requisitions (*Ambar Talep*), In-Transit Transfers (*Ambar Transfer*) & Cycle Counts:**
  * Enforces satellite depot par-level ceilings; requires barcode dispatch + physical arrival scan to clear `IN_TRANSIT` state; requires photo evidence + L2 sign-off for wastage/spoilage (*Fire/Zayi Fişleri*).
* **Lot/SKT FEFO Engine & Daily 06:00 AM Chef Expiry Radar (`Rule 12`):**
  * Allocates stock strictly by First-Expired, First-Out (`expiry_date ASC`) and sends daily 06:00 AM warnings ($T-7, T-5, T-3$ days) to the Executive Chef's tablet with AI recipe utilization nudges (open-buffet specials, *meze*, pastry compotes, or the 350-seat *Personel Yemekhanesi*).

### 10.2 e-Procurement, 3-Quote NPV Bidding, Blind Receiving (*Kör Mal Kabul*) & HACCP Gate
* **Purchase Requisitions, Market Lists & 3-Quote NPV Comparison Matrix:**
  * Auto-drafts requisitions from par levels + 14-day occupancy/BEO forecasts; supports daily afternoon **Fresh Market Lists (*Günlük Pazar/Hal Listesi*)**.
  * Dispatches magic-link **Supplier Bidding Portals** to 3–10 approved vendors and evaluates quotes using **Net Present Value (NPV) Payment-Term Adjustment** (`procurement.monthly_discount_rate_pct`) so a 60-day credit bid is compared accurately against a 0-day cash bid! Requires L3 override if awarding to a non-lowest NPV bid.
* **Blind Receiving Mode (*Kör Mal Kabul*) & ISO 22000 HACCP Cold-Chain Gate:**
  * Receiving Clerk's rugged tablet **masks the ordered quantity (`??? kg`)**, forcing physical weighing on the Bluetooth/RS-232 dock scale after tare (*Dara*) deduction.
  * Captures mandatory vehicle + product core temperatures (`vehicle_temp_c`, `product_core_temp_c`); auto-generates a **Goods Rejection Protocol (*Mal Kabul Red Tutanağı*)** if cold-chain bounds or minimum remaining shelf-life % (`e.g., 75%`) are violated; executes automated **3-Way Match (`PO <-> Goods Receipt <-> Logo/Mikro e-Fatura`)**.

### 10.3 Nested Sub-Recipes, Butchery Yield (*Kasaphane*), Buffet Production & Beverage Control
* **3-Tier UOM Graph & 5-Level Nested Sub-Recipes (*Yarı Mamuller*):**
  * Converts seamlessly between Purchasing UOM (`50kg Sack`), Stock UOM (`kg`), and Recipe UOM (`gram`); tracks internal batch prep lots (`Béchamel`, *Baklava*, *Bone Broth*) with internal shelf-life (*İç SKT*) and automatic 14-allergen inheritance roll-up.
* **Market-Value Coefficient Butchery Yield Engine (*Kasaphane Et Parçalama Motoru*):**
  * Breaks down whole carcasses/hindquarters into *Bonfile*, *Antrikot*, *Kontrfile*, *Sote*, *Kıyma*, *Kemik*, and *Sinir/Fire*, allocating total input cost via weighted market-value coefficients ($\text{Cost}_i = \text{TotalCost} \times \frac{W_i K_i}{\sum W_j K_j}$) so tenderloin and soup bones carry realistic unit costs while absorbing trim waste accurately!
* **Open-Buffet Batch Production & Post-Service Leftover Transformation (*Büfe Üretim ve Dönüşüm*):**
  * Depletes open-buffet inventory via **Pre-Service Batch Production Orders** (`fnb_buffet_production_runs`) and reconciles post-service trays at `22:00` into: (A) **Safe Cold Return to Chiller**, (B) **Staff Cafeteria Transfer Credit (`STAFF_DINING_CC`)**, and (C) **Weighed Chafing-Dish Display Waste**.
* **Draft Flowmeter Telemetry, Bluetooth Scale Open-Bottle Weighing & Monthly SMM Reconciliation:**
  * Compares dispensed draft liters against POS sales; weighs partial bar bottles by specific gravity (`tare_grams` subtracted); computes daily and monthly **Theoretical vs. Actual Food & Beverage Cost % (SMM)** and **Cost Per Cover (*Kuver Maliyeti*)**.

---

## 11. Domain 9: MICE, Congress, Weddings, Function Space Diary & BEO Engine
*Detailed in [`research011`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md)*

### 11.1 Divisible Ballroom DAG, Setup Transition Solver & Interactive Function Diary
* **Combinable/Divisible Function Space Hierarchy:**
  * Models movable partition halls (`Grand Ballroom = Hall A + Hall B + Hall C`) with bidirectional GiST shadow locks, 9 setup styles (`THEATER, CLASSROOM, BANQUET_ROUND_10, BANQUET_ROUND_8, U_SHAPE, BOARDROOM, COCKTAIL, CABARET, EXHIBITION`), setup/teardown transition buffers, and `LOUD_EVENT` vs. `QUIET_REQUIRED` acoustic adjacency warnings.
* **Interactive Function Diary (OPERA S&C / Delphi Superset):**
  * Multi-resolution drag-and-drop grid (`Inquiry, Tentative Option 1, Tentative Option 2 Challenge Queue, Definite, In-House, Actualized, Lost/Turndown`), synchronized bottom sleeping-room availability drawer, and `"Do Not Move" (DNM)` space pinning.

### 11.2 Banquet Event Order (BEO / *Banket Organizasyon Fişi*) & DDP Unbundling
* **Attendance Guarantee Waterfall (`Expected -> Guaranteed Floor at T-72h -> Over-Set % -> Actual Signed Pax`)**: Bills `MAX(guaranteed_pax, actual_pax)`.
* **Redline Diff Versioning:** Any revision to a distributed BEO (`v1 -> v2`) pushes a red/green diff alert to Kitchen KDS, Banquet Captain, and AV Technician tablets with read-receipt tracking, while updating outside-the-door 10" digital signage tablets automatically (`Suite 22`).
* **Day Delegate Package (DDP) Tax & Cost-Center Unbundling:** Decomposes lump-sum corporate meeting packages across Room Rental (20% KDV), Coffee Breaks/Lunch (10% KDV), and AV Rental (20% KDV), plus automated **Tour Leader / Bus Driver Complimentary (*Free*) Recalculation** based on actual checked-in paying rooms.

---

## 12. Domain 10: Predictive Housekeeping, Laundry, Geothermal SCADA & 4857 HR/Payroll
*Detailed in [`research002`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research002_operations_bi_engine.md), [`research007`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research021`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md)*

### 12.1 Predictive Housekeeping, 450-Unit Mass Turnover Gantt & DND Welfare Protocol
* **Dynamic Maid Credit Matrix & Cuma/Pazar Mass Turnover Gantt:**
  * Balances workload points across `Hotel Room`, `1+1`, `2+1`, `3+1`, and `Villa` units (`Stayover`, `Split-Week Clean`, `Departure Turnover`, `45-Point Deep Clean`), factoring in inter-block walking distance (MST) and 68-item apartment kitchen inventory checks.
* **DND Liability Proof & 48-Hour Mandatory Welfare Check (`Suite 21`):**
  * Captures timestamped door photo or GRMS digital DND register at `14:00`; if continuous DND reaches `>= 48 hours` (`24h` for solo seniors), triggers a mandatory **L2 Security & Duty Manager Welfare Check**.
* **GSTC Eco-Linen Cycle, Orthogonal Mattress Flip (`Q1–Q4`) & Pest Control Quarantine:**
  * Tracks 3-day stayover sheet changes, 90-day mattress flips, and Ministry of Health *Biyosidal* pest-control spraying with a hard 4-hour `PEST_CONTROL_VENTILATION_HOLD` blocking Front Desk check-in!
* **Apartment Furnishing Manifest (*Daire Demirbaş*) & UHF-RFID Laundry:**
  * Mobile turnover checklist for broken/missing apartment appliances/smallwares (posting to Folio or holding deposit) and bulk UHF-RFID laundry chute/cart portal scanning tracking wash-cycle aging (`max_rated_wash_cycles = 120`) and spa bathrobe/towel loans.

### 12.2 Geothermal Wellfield SCADA, Pool Chemistry Interlocks & Bolu Winter Ops
* **Geothermal Well & Plate Heat-Exchanger ($\text{PHE}$) SCADA:**
  * Monitors extraction wellhead temp/pressure/flow, $\text{CO}_2$ bubble-point flashing guard ($<3.0\text{ bar}$), $\Delta T_{\text{LMTD}}$ fouling resistance $R_f$ (auto-scheduling Acid CIP descaling before thermal output drops!), and 100% reinjection well back-pressure compliance (*Law No. 5686*).
* **Automated Pool Controller (ORP/pH/Cl) & *Legionella* Governance:**
  * Live Modbus telemetry + mandatory 3x/day (`07:30, 13:30, 19:30`) manual photometer cross-check; triggers `POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK` if Free Chlorine or pH breaches Ministry of Health bounds; automates sand-filter $\Delta P \ge 0.50\text{ bar}$ backwash alerts, weekly $70^\circ\text{C}$ boiler legionella thermal shock, and monthly accredited lab chain-of-custody.
* **Bolu Winter Snowplow & De-Icing Operations:**
  * Weekly generator auto-test & 48h winter diesel autonomy alerts; 6-zone snowplow checklists separating asphalt Rock Salt (*Kaya Tuzu*) from forest/stone-safe Eco-Urea (*Üre Granülü*).

### 12.3 Turkish 4857 Labor Law PDKS, SGK, Foreign Permits & Payroll (*Bordro*) Bridge
* **4857 Sayılı İş Kanunu Shift Guardrails:** Enforces 45h weekly standard, 11h daily max, mandatory 11h uninterrupted inter-shift rest (blocking clopenings), 7.5h night shift rules, UBGT holiday double-pay, and 270h annual overtime ceilings.
* **SGK, Certification Gatekeeper & Foreign Therapists:**
  * T-1 *SGK İşe Giriş* turnstile lock, Seasonal Worker (*Kod 19*) recall registry, Law 3308 Intern quotas, 60/30/15-day Foreign Worker Permit (*Çalışma İzni*) radar for Balinese/Thai spa therapists, and hard shift-locks for expired *Hijyen Belgesi*, *TSSF Cankurtaran Brövesi*, or *Kazan Ateşçisi* licenses.
* **Turkish Payroll (*Bordro*) Solver:** Gross-to-Net / Net-to-Gross Newton-Raphson solver, **BES (3% PEK)**, **Wage Garnishments (*Maaş Haczi* FIFO queue with Alimony Tier-1 + 1/4 Net Wage cap + 7-day legal reply timer)**, **Article 51 Tip/Service Charge Point Pool**, and **Severance (*Kıdem/İhbar*)** accrual ledger.

---

## 13. Domain 11: Omnichannel GX, Loyalty, Mini Club, *Macera Parkı*, *Revir* & Retail
*Detailed in [`research013`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research014`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research023`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

* **8-Stage Automated Guest Journey & Multi-Tier Loyalty:** İYS-compliant WhatsApp/SMS/Email/PWA lifecycle flows, $T+4\text{h}$ in-stay satisfaction pulse check, 40+ structured preferences (with automatic Patisserie + Housekeeping + Hostess birthday/anniversary task generation), loyalty points/tiers, gift cards, and cashless staff tipping.
* **Concierge, Valet (4-Corner Vehicle Photo Walkaround), OCPP EV Charging & Photo-Logged Lost-and-Found (90-Day Custody).**
* **Mini Club (Kids Club) Cryptographic Guardian-Child Dual-RFID Custody Gate:** Blocks child sign-out unless the scanning adult's wristband is cryptographically linked as an authorized guardian!
* **Forest Adventure Park (*Macera Parkı* — Zipline, High Ropes, Climbing Wall, ATV/UTV, Bikes):** Mandatory Digital Liability Waiver tablet signature, connected scale weight/height safety interlock, PPE/ATV usage-hour maintenance lockout (`SAFETY_LOCKOUT_MAINTENANCE_DUE`), and high-wind weather suspension.
* **On-Site Infirmary (*Revir*) EMR & Cross-Module Safety Triggers:** Logs clinical incidents, places 24h high-temp thermal holds on syncope patients' wristbands, and fires an **ISO 22000 Critical Food Safety Alert** to the GM/Executive Chef if $\ge 2$ guests report GI symptoms within 12 hours!
* **Coinless RFID Game Center (Bowling, Arcade, Billiards, VR), Bolu Nature Excursions (Abant/Yedigöller/Kartalkaya Bus Seat Map + Automatic Kitchen Box-Lunch *Kumanya* Order) & *Kapalı Sokaklar* Leased Shop Wristband Clearinghouse (*Ciro Kirası* Auto-Offset).**

---

## 14. Domain 12: Smart Room GRMS/BMS, FIAS PBX, 5651 Wi-Fi, IPTV, Security & GSTC ESG
*Detailed in [`research013`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research015`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research018`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md), [`research022`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md), [`research023`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

* **Smart Room IoT / GRMS & BMS Energy Automation (KNX / BACnet / Modbus):** Drops vacant apartments to $14^\circ\text{C}$ anti-freeze eco-mode with closed water valves; automatically pre-heats to $22.5^\circ\text{C}$ at $T-90\text{m}$ before arrival or upon ANPR gate entry; applies $-1.5^\circ\text{C}$ mild eco-setback when the family taps into the restaurant or spa; cuts HVAC when balcony doors open $>120\text{s}$; and shuts motorized water valves on flood-sensor trip.
* **FIAS / SIP IP-PBX & Call Center (CRO) 360° Screen-Pop:** Wake-up calls with 3-attempt missed-call Bellboy welfare check escalation, maid room-phone dial codes (`*901` Clean, `*903` Inspected, `*905` Minibar), emergency `112/999` exact apartment location intercept, and PCI-safe WhatsApp/SMS 3DS pay-by-link for call center agents.
* **Law No. 5651 Captive Portal, RADIUS QoS & Daily TÜBİTAK Kamu SM (RFC 3161) Time-Stamped 2-Year WORM Log Vault.**
* **Interactive Hospitality IPTV & Campus Digital Signage CMS:** Live thermal pool crowd-density meters on room TVs, tonight's buffet menu & allergens, express TV check-out, and mandatory **Check-Out Streaming Credential Wipe (Netflix/YouTube reset)**.
* **Campus Security, NFC Guard Tour Patrols (with Man-Down Immobility Alarm), External Contractor *6331 İSG* & Hot-Work Permit Gatekeeper, ONVIF CCTV Audit-Log Video Bookmarking, and Uber-Style Electric Buggy Dispatch (with `<20% SoC` battery charging rotation).**
* **Seismic & Fire Emergency RFID Mustering Engine:** Instant ADA/Wheelchair & FTR patient extraction list with last-seen zone + outdoor Assembly Point handheld RFID roll-call.
* **Mandatory GSTC Stage-3 Sustainable Tourism & *Sıfır Atık / MoTAT* ESG Ledger:** Daily $\text{kg CO}_2\text{e / Guest-Night}$, $\text{Liters Water / Guest-Night}$, Geothermal Extraction-to-Reinjection Ratio, and 8-stream source-separated waste tracking.


---

## 15. Domain 13: God View, Collaboration, AI Copilot & 20 Frontier "Delta" Models
*Detailed in [`research003`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research003_god_view_collaboration_bi.md) & [`research025`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md)*

### 15.1 Executive God View (*Tanrı Gözü*) Live Telemetry Wall & Time-Slider Replay
* **Real-Time 450-Ha Campus Map & 12-Metric KPI Strip:**
  * Displays live occupancy, RevPAR, TrevPAR, Thermal/Spa Capacity Utilization, Pool Water Chemistry/Temp, Active Kitchen KDS Ticket SLA, Housekeeping Turnover Progress (`Dirty` → `In Progress` → `Clean` → `Inspected`), Geothermal Wellhead Pressure/Fouling $R_f$, Campus Headcount by RFID Zone, Today's Cash/CC/Senet Collections, and Active Security/Medical Alerts.
* **Time-Slider Replay Engine (`T-7 Days` to `T+14 Days` Forecast):**
  * Allows the GM and Board to scrub backward through historical operational bottlenecks (e.g., Friday `15:30` check-in queue + housekeeping turnover lag) or scrub forward into the next 14 days of predicted arrivals, F&B covers, spa demand, and staffing gaps.
* **Cross-Departmental Collaboration, Mentions (`@user`, `#room-104`, `$folio-8912`) & Immutable Shift Handover (*Vardiya Devir Defteri*):**
  * Contextual chat threads anchored directly to any entity (`Reservation`, `Room`, `Guest`, `BEO`, `Maintenance Ticket`, `Senet`) with mandatory incoming-shift digital sign-off.

### 15.2 Panoptes AI Copilot (MCP Tool Registry, Guardrails & Multi-Modal Voice/Vision)
* **45+ Strongly-Typed MCP Tools Across Read, Propose (Maker-Checker Draft), and Execute Classes:**
  * Every financial, rate, inventory, or legal mutation invoked via natural language (`Cmd+J`) creates a **Pending Maker-Checker Proposal** (`Draft → L3/L4 Approval → Commit`) with full pre/post diff preview; AI can never bypass the 4-Tier RBAC or Constant Panel bounds.
* **Multi-Modal Field Operations:**
  * **Voice-to-Action:** Housekeeping/Engineering/Waiter Turkish voice memos ("*B3-204 banyo bataryası su kaçırıyor, acil tesisatçı lazım*") parsed into structured work orders with priority and asset tagging.
  * **Vision Inspection:** Smart-phone photo analysis for apartment minibar consumption, *Daire Demirbaş* damage detection, and blind-receiving delivery invoice OCR.

### 15.3 The 20 Frontier "Delta" Predictive & Prescriptive Models
1. **`MOD-01` F&B Dish-Level Cover & Prep Forecaster:** Predicts adult/child covers per meal period (`T-72h, T-24h, T-4h`) from in-house guest demographics, weather, and board plans to cut buffet overproduction waste by 22–35%.
2. **`MOD-02` Dynamic Thermal & Spa Yield Pricer:** Adjusts walk-in day-pass and off-peak treatment rates based on real-time bather load and 7-day weather forecasts.
3. **`MOD-03` *Senet* Default & *Cayma Hakkı* Remorse Early-Warning Classifier:** Identifies high-risk timeshare contracts during Days 1–10 of the 14-day cooling-off period (`welcome call missed`, `spouse objection`, `high DTI`) for proactive Member Relations retention outreach.
4. **`MOD-04` *Aidat* Delinquency Propensity & Optimal Collection Channel Selector:** Routes reminders via WhatsApp, SMS, or personal call at the highest-conversion day/time per owner.
5. **`MOD-05` Predictive Housekeeping Duration & Friday/Sunday Bottleneck Solver:** Predicts exact minutes per unit turnover based on guest length-of-stay, child count, and historical maid speed, dynamically re-routing attendants at `12:30` so early-arriving VIPs get rooms first.
6. **`MOD-06` Geothermal Plate Heat-Exchanger ($\text{PHE}$) Fouling ($R_f$) & Pump Cavitation Predictor:** Forecasts scale build-up 14 days before thermal output degrades, scheduling Acid CIP during Tuesday `02:00–05:00` low-load windows.
7. **`MOD-07` Guest In-Stay Churn & Detractor Rescue Radar:** Detects "silent detractors" mid-stay (e.g., `F&B void + HK delay + zero spa usage`) and dispatches a Guest Relations recovery visit *before* the guest posts a 1-star review.
8. **`MOD-08` Smart Room Pre-Heating Thermal Inertia Optimizer:** Learns each apartment block's exterior wall insulation and Bolu ambient temperature curve to start heating at the exact minute needed to hit $22.5^\circ\text{C}$ upon arrival without wasting energy.
9. **`MOD-09` Timeshare Sales Tour Lead-to-Table Optimal Closer Matcher:** Pairs incoming tour families with the sales representative whose historical closing rate is highest for that demographic/region.
10. **`MOD-10` F&B Menu Engineering & Recipe Margin Erosion Sentinel:** Flags dishes whose live FIFO/WAC ingredient cost has drifted $>4\%$ above target food-cost percentage due to supplier inflation, proposing instant portion or price adjustments.
11. **`MOD-11` OTA Virtual Card (VCC) Uncollected Balance & Chargeback Risk Scanner:** Alerts Front Desk prior to check-out if an OTA VCC remains uncharged or carries high dispute indicators.
12. **`MOD-12` Cross-Outlet Next-Best-Offer (NBO) Concierge Engine:** Triggers personalized, non-intrusive PWA/WhatsApp offers (e.g., *Aile Banyosu* slot at 20% off on a snowy afternoon when the family has been inside their apartment for 4 hours).
13. **`MOD-13` Supplier Price Anomaly & Collusion Detector:** Audits procurement quotes and purchase invoices against seasonal commodity indices (*TÜİK / Hal Fiyatları*).
14. **`MOD-14` Staff Burnout, Absenteeism & Turnover Predictor:** Flags high-fatigue shift patterns across Housekeeping and Kitchen teams.
15. **`MOD-15` MICE Group Materialization & Wash-Factor Predictor:** Predicts actual room pickup and banquet attendance for corporate/medical congress blocks.
16. **`MOD-16` Internal Shrinkage, Cash-Drawer Variance & POS Sweethearting Detector:** Correlates POS `NO_SALE` drawer opens, post-print item voids, line-discounts, and CCTV bookmarks to flag anomalous cashier behavior.
17. **`MOD-17` Dynamic Child-Bracket & Family Package Bundle Optimizer:** Tests and recommends seasonal family package configurations (`Kids Stay & Eat Free` vs `Thermal Family Pack`).
18. **`MOD-18` Pool Bio-Chemical Drift Forecaster:** Predicts free-chlorine depletion 60 minutes ahead of peak bather influx after school/tour bus arrivals.
19. **`MOD-19` Golden-Record Fuzzy Identity Resolution & Household Graph Builder:** Connects father/mother/child/company entities across hotel stays, timeshare deeds, and spa visits without false-positive auto-merges.
20. **`MOD-20` Night-Audit Pre-Flight Anomaly Sweeper:** Runs continuously at `18:00, 21:00, 23:00` so the Night Auditor has zero surprise blockers at `02:00`.

---

## 16. Domain 14: Legacy ElektraWeb Migration & 5-Stage Golden Record Cutover
*Detailed in [`research007`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research008`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/research008_opus_redteam_phase2.md), [`elektra_guests.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/elektra_guests.md)*

1. **Stage 1 — Immutable Raw Ingestion Vault (`mig_raw_elektra_*`):**
   * Stores raw CSV/SQL dumps with SHA-256 file hashes and row-level provenance so any migrated balance can be traced back to the exact legacy ElektraWeb record.
2. **Stage 2 — Algorithmic TCKN Checksum & Normalization Gate (`P2-I01`):**
   * Normalizes Turkish upper/lower case (`İ/i`, `I/ı`), E.164 phone numbers, and validates every 11-digit TCKN via the official modulo-10/11 algorithm (`fn_tckn_is_valid`). Invalid checksums (such as `56983838198` in `elektra_guests.md`) are quarantined as `TCKN_INVALID_LEGACY` so KBS transmission never crashes at check-in.
3. **Stage 3 — Household-Aware Identity Graph & Human Merge Workbench (`P2-I02`):**
   * Distinguishes true duplicate records from **Shared-Phone Family Members** (e.g., `Utku Kapoğlu` and `Uğur Utku Kapoğlu` sharing `+905545734846` in `elektra_guests.md`), linking them as `HOUSEHOLD_LINKED` rather than corrupting one person's identity into another's.
4. **Stage 4 — Trial-Balance & Open-Folio / *Tapu* / *Senet* Parallel Shadow Run:**
   * Reconciles every in-house guest folio balance, city-ledger AR account, warehouse stock lot, timeshare deed (*Tapu*), *Aidat* balance, and active *Senet* note to `0.00 TRY` variance during a 14-day parallel shadow operation.
5. **Stage 5 — Atomic Cutover & Read-Only Legacy Archive Vault.**
