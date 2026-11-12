# PANOPTESH HOTEL & TIMESHARE ENTERPRISE PLATFORM
## Exhaustive Master Product, Functional & Architectural Outline (Superset Edition)

**Document Reference:** `MASTER-PANOPTESH-OUTLINE-v2.0-SUPERSET`  
**Flagship Deployment Target:** Narven Termal Kasaba (Bolu, Turkey — 450,000 $m^2$ Health & Thermal Town)  
**Commercialization Strategy:** Single-Tenant Flagship Beta at Narven $\rightarrow$ Packaged Enterprise Rollout to Thermal Resorts, Deeded Timeshare (*Devremülk*) Estates, Medical SPAs, and Luxury Hospitality Groups.  
**Workspace Documentation Archive:** All 25 deep-dive functional, statutory, and red-team reasoning specifications (`13,000+ lines`) reside in [`llm-notes/`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes).  
**Purpose of This Document:** This document is the **complete, unfiltered functional superset** of the Panoptesh platform—incorporating every feature, sub-function, screen, workflow, calculation, hardware interface, report, and Turkish statutory guardrail across global and domestic competitors so leadership can review, prioritize, or prune features at will.

---

## 1. Executive Vision & Competitive Superset Positioning

**Panoptesh** is a ground-up, single-tenant enterprise operating system that natively unifies **16 hospitality and real-estate software categories** that resorts previously had to stitch together across fragmented vendors:

| # | Software Category Replaced / Unified | Global & Turkish Competitors Benchmarked & Surpassed | Deep-Dive Spec in `llm-notes/` |
| :-: | :--- | :--- | :--- |
| **1** | **Enterprise Hotel PMS & Cashiering** | Oracle OPERA Cloud, Mews, Cloudbeds, Apaleo, Protel, ElektraWeb, Sedna, AmonRa, RMOS | [`research001`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research001.md), [`research006`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md) |
| **2** | **Deeded Timeshare (*Devremülk*), Vacation Club & Exchange** | SPI Software (Orange), Resort Data Processing (RDP), Viewpoint, Merlin, RCI/II, ElektraWeb Devremülk | [`research_timeshare`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_timeshare.md), [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) |
| **3** | **KMK HOA General Assembly, Proxy Voting & Sub-Metering** | Apsiyon, Biyos, Senyonet, Turkish *634 Sayılı KMK* Toplu Yapı Systems | [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research013`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md) |
| **4** | **Timeshare Sales Floor CRM, 6502 *Cayma*, *Senet* & *İcra* Portal** | SPI Sales, Track CRM, Turkish Legal/Enforcement (*İcraPro / YTS*) Systems | [`research007`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) |
| **5** | **Medical SPA, Balneotherapy, FTR Clinic & Smart Lockers** | TAC Reservation Assistant, Zenoti, Core by Premier, SpaSoft, Pabau EMR, Gantner | [`research005`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research016`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md) |
| **6** | **F&B Touch POS, KDS, E-Ink Buffet Labels & Market Delivery** | Oracle MICROS Simphony, Toast, SambaPOS, NarPOS, Adisyon, Arkhe | [`research005`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research020`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md) |
| **7** | **Multi-Depot WMS, e-Procurement, Butchery Yield & Cost Control** | Oracle Materials Control (MC), Crunchtime, MarketMan, ElektraWeb Satınalma/Stok/Maliyet | [`research004`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md), [`research012`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md) |
| **8** | **MICE, Banquet Event Orders (BEO) & Function Space Diary** | Oracle OPERA Cloud S&C, Amadeus Delphi.fdc, ElektraWeb Banket | [`research011`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md) |
| **9** | **Turkish Tour Operator Contracting, CRS, OTA & Metasearch** | Sedna Kontrat, AmonRa, HotelRunner, SiteMinder, D-Edge, SynXis, Paximum | [`research006`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research011`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md), [`research024`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md) |
| **10** | **AI Revenue Management System (RMS) & Rate Shopper** | IDeaS G3 RMS, Duetto (GameChanger / BlockBuster), Atomize, RateGain | [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md) |
| **11** | **Omnichannel Guest Journey, Concierge, Kids Club & Adventure Park** | ALICE by Actabl, Duve, Canary Technologies, Akia, ReviewPro, TrustYou | [`research013`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md) |
| **12** | **Predictive Housekeeping, UHF-RFID Laundry, CMMS & SCADA** | Optii, Flexkeeping, Amadeus HotSOS, Knowcross, Maximo | [`research002`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research002_operations_bi_engine.md), [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research021`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) |
| **13** | **Turkish HR, 4857 PDKS Shift Roster, SGK & Payroll (*Bordro*)** | Logo Bordro Plus, Kolay İK, Meyer PDKS | [`research007`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research021`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) |
| **14** | **USALI 12th Ed P&L, POS Valor Recon, ERP Bridge & Tax Compliance** | Logo Tiger, Mikro V16/Fly, Fairmas, PMI, EGM/Jandarma AKBS | [`research_erp_fiscal`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_erp_fiscal.md), [`research017`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research017_accounting_finops_treasury_budget_usali.md) |
| **15** | **Smart Room GRMS/BMS, PBX FIAS, 5651 Wi-Fi, IPTV & Security** | Assa Abloy VingCard, Interel KNX, 3CX/Asterisk FIAS, Samsung LYNK, Guardso | [`research013`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research015`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research018`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md), [`research022`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md) |
| **16** | **Embedded Collaboration, "God View" Flight-Recorder & Dual-Tier AI** | Slack + Jira/Linear + Palantir Foundry + Local/Frontier LLM Harnesses | [`research003`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research003_god_view_collaboration_bi.md), [`research025`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md) |

---

## 2. The 21 Ironclad Architectural Rules & Phase-2 Red-Team Guardrails

Every module, table, and workflow is governed by **21 non-negotiable engineering rules** (validated against PostgreSQL 17 during our Phase-2 Red-Team Audit in [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md)):

1. **Rule 1 (Zero Hardcoded Constants & L4 AST Calculation Engine):** All tax rates (KDV, 2% Konaklama, TGA Turizm Payı), late-fee interest, commission waterfalls, child age brackets, sanitization buffers, and cutoff timers live in `sys_calculation_parameters` (`namespace.snake_case`) evaluated via a sandboxed, loop-free AST using `NUMERIC(18,4)` fixed-point math and GiST `[effective_from, effective_to)` exclusion constraints.
2. **Rule 1-A (Tax-Event Re-Rating & Pinned Evaluation Dates):** Night Audit pins a `parameter_snapshot_id` (never `now()`). Management accruals freeze nightly, whereas fiscal tax lines re-rate against the **tax-event date (*vergiyi doğuran olay*)** at invoice issuance (posting balanced `TAX_RERATE` contra lines if KDV rates shift mid-stay, e.g., 8% $\rightarrow$ 10%).
3. **Rule 2 (4-Tier RBAC + Context-Aware ABAC & Strict Human SoD):** **L1** (Operational Staff), **L2** (Department Chiefs), **L3** (C-Suite / GM / CFO / Board), **L4-T** (Tenant Super Admin — Narven business parameters), and **L4-V** (Vendor Infrastructure Admin — zero business-parameter write access). Maker-Checker binds approvals to `payload_sha256` and enforces distinct human `master_account_id`s (`maker <> checker <> committer`).
4. **Rule 3 (Universal Soft-Deletes & Atomic Cascade Revert for Master Data):** Operational/master tables carry `deleted_at`, `deleted_by`, `deletion_reason`, and `deleted_by_tx_id` with `WHERE deleted_at IS NULL` partial unique indexes and `trg_parent_must_be_live` FK checks. Super-Admin Revert runs a savepoint dry-run and restores **only** child rows sharing the exact `deleted_by_tx_id`.
5. **Rule 3-bis (Append-Only Financial & Inventory Ledgers):** Fiscal folio postings, wallet ledgers, BOM depletion logs, commission escrows, owner payouts, and legal-expense subledgers are **strictly append-only by database trigger**. Soft-delete and revert are blocked on financial ledgers; adjustments occur exclusively via balanced contra-entries.
6. **Rule 3-ter (KVKK Per-Subject Crypto-Shredding):** Subject PII is encrypted with per-subject DEKs (`pii_subject_keys`). A scheduled destruction job ($\le 6$-month intervals) crypto-shreds expired keys (unless under `legal_hold`) so OLTP, OLAP, audit logs, and backups become permanently unreadable without breaking ledger FKs.
7. **Rule 4 (Total Operational, ISO QMS & Ministry Compliance Scope):** Tracks ISO 9001, 22000, 14001, 27001, 10002, 50001, GSTC Stage-3, closed-loop DÖF, domains/SSL/TÜRKPATENT trademarks, Ministry licenses, boiler/chiller/elevator green tags, and daily pool chemistry/legionella logs.
8. **Rule 5 (Model-Agnostic AI & Device-Agnostic Hardware Harnesses):** Local zero-PII LLM harness (running under caller ABAC read-only views) + scheduled nightly/weekly PII-stripped Frontier Delta pipeline. All AI recommendations land in `ai_recommendations (state = 'QUARANTINED')` requiring human L2 promotion.
9. **Rule 6 (Financial Gate Forwarder & Historical Data Cushions):** Panoptesh captures payments, sends digital receipts, and forwards verified payloads to **Logo** or **Mikro** for official e-Fatura/e-Arşiv issuance. Quarterly Soft Closures & cryptographically sealed Yearly Hard Closures (SHA-256 Merkle root) provide sub-second YoY BI queries.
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
*Detailed in [`research006`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md), [`research015`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research019`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md)*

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
*Detailed in [`research_erp_fiscal`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_erp_fiscal.md), [`research006`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research009`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md), [`research017`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research017_accounting_finops_treasury_budget_usali.md)*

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
*Detailed in [`research006`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md), [`research011`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md), [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research024`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md)*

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
*Detailed in [`research_timeshare`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_timeshare.md), [`research004`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md), [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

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
*Detailed in [`research007`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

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
*Detailed in [`research005`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research016`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md)*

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
*Detailed in [`research004`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md), [`research005`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md), [`research020`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md)*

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
*Detailed in [`research004`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md), [`research012`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md)*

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
*Detailed in [`research011`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md)*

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
*Detailed in [`research002`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research002_operations_bi_engine.md), [`research007`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research021`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md)*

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
*Detailed in [`research013`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md), [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

* **8-Stage Automated Guest Journey & Multi-Tier Loyalty:** İYS-compliant WhatsApp/SMS/Email/PWA lifecycle flows, $T+4\text{h}$ in-stay satisfaction pulse check, 40+ structured preferences (with automatic Patisserie + Housekeeping + Hostess birthday/anniversary task generation), loyalty points/tiers, gift cards, and cashless staff tipping.
* **Concierge, Valet (4-Corner Vehicle Photo Walkaround), OCPP EV Charging & Photo-Logged Lost-and-Found (90-Day Custody).**
* **Mini Club (Kids Club) Cryptographic Guardian-Child Dual-RFID Custody Gate:** Blocks child sign-out unless the scanning adult's wristband is cryptographically linked as an authorized guardian!
* **Forest Adventure Park (*Macera Parkı* — Zipline, High Ropes, Climbing Wall, ATV/UTV, Bikes):** Mandatory Digital Liability Waiver tablet signature, connected scale weight/height safety interlock, PPE/ATV usage-hour maintenance lockout (`SAFETY_LOCKOUT_MAINTENANCE_DUE`), and high-wind weather suspension.
* **On-Site Infirmary (*Revir*) EMR & Cross-Module Safety Triggers:** Logs clinical incidents, places 24h high-temp thermal holds on syncope patients' wristbands, and fires an **ISO 22000 Critical Food Safety Alert** to the GM/Executive Chef if $\ge 2$ guests report GI symptoms within 12 hours!
* **Coinless RFID Game Center (Bowling, Arcade, Billiards, VR), Bolu Nature Excursions (Abant/Yedigöller/Kartalkaya Bus Seat Map + Automatic Kitchen Box-Lunch *Kumanya* Order) & *Kapalı Sokaklar* Leased Shop Wristband Clearinghouse (*Ciro Kirası* Auto-Offset).**

---

## 14. Domain 12: Smart Room GRMS/BMS, FIAS PBX, 5651 Wi-Fi, IPTV, Security & GSTC ESG
*Detailed in [`research013`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md), [`research015`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md), [`research018`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md), [`research022`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md), [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

* **Smart Room IoT / GRMS & BMS Energy Automation (KNX / BACnet / Modbus):** Drops vacant apartments to $14^\circ\text{C}$ anti-freeze eco-mode with closed water valves; automatically pre-heats to $22.5^\circ\text{C}$ at $T-90\text{m}$ before arrival or upon ANPR gate entry; applies $-1.5^\circ\text{C}$ mild eco-setback when the family taps into the restaurant or spa; cuts HVAC when balcony doors open $>120\text{s}$; and shuts motorized water valves on flood-sensor trip.
* **FIAS / SIP IP-PBX & Call Center (CRO) 360° Screen-Pop:** Wake-up calls with 3-attempt missed-call Bellboy welfare check escalation, maid room-phone dial codes (`*901` Clean, `*903` Inspected, `*905` Minibar), emergency `112/999` exact apartment location intercept, and PCI-safe WhatsApp/SMS 3DS pay-by-link for call center agents.
* **Law No. 5651 Captive Portal, RADIUS QoS & Daily TÜBİTAK Kamu SM (RFC 3161) Time-Stamped 2-Year WORM Log Vault.**
* **Interactive Hospitality IPTV & Campus Digital Signage CMS:** Live thermal pool crowd-density meters on room TVs, tonight's buffet menu & allergens, express TV check-out, and mandatory **Check-Out Streaming Credential Wipe (Netflix/YouTube reset)**.
* **Campus Security, NFC Guard Tour Patrols (with Man-Down Immobility Alarm), External Contractor *6331 İSG* & Hot-Work Permit Gatekeeper, ONVIF CCTV Audit-Log Video Bookmarking, and Uber-Style Electric Buggy Dispatch (with `<20% SoC` battery charging rotation).**
* **Seismic & Fire Emergency RFID Mustering Engine:** Instant ADA/Wheelchair & FTR patient extraction list with last-seen zone + outdoor Assembly Point handheld RFID roll-call.
* **Mandatory GSTC Stage-3 Sustainable Tourism & *Sıfır Atık / MoTAT* ESG Ledger:** Daily $\text{kg CO}_2\text{e / Guest-Night}$, $\text{Liters Water / Guest-Night}$, Geothermal Extraction-to-Reinjection Ratio, and 8-stream source-separated waste tracking.


---

## 15. Domain 13: God View, Collaboration, AI Copilot & 20 Frontier "Delta" Models
*Detailed in [`research003`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research003_god_view_collaboration_bi.md) & [`research025`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md)*

### 15.1 Executive God View (*Tanrı Gözü*) Live Telemetry Wall & Time-Slider Replay
* **Real-Time 450-Ha Campus Map & 12-Metric KPI Strip:**
  * Displays live occupancy, RevPAR, TrevPAR, Thermal/Spa Capacity Utilization, Pool Water Chemistry/Temp, Active Kitchen KDS Ticket SLA, Housekeeping Turnover Progress (`Dirty` → `In Progress` → `Clean` → `Inspected`), Geothermal Wellhead Pressure/Fouling $R_f$, Campus Headcount by RFID Zone, Today's Cash/CC/Senet Collections, and Active Security/Medical Alerts.
* **Time-Slider Replay Engine (`T-7 Days` to `T+14 Days` Forecast):**
  * Allows the GM and Board to scrub backward through historical operational bottlenecks (e.g., Friday `15:30` check-in queue + housekeeping turnover lag) or scrub forward into the next 14 days of predicted arrivals, F&B covers, spa demand, and staffing gaps.
* **Cross-Departmental Collaboration, Mentions (`@user`, `#room-104`, `$folio-8912`) & Immutable Shift Handover (*Vardiya Devir Defteri*):**
  * Contextual chat threads anchored directly to any entity (`Reservation`, `Room`, `Guest`, `BEO`, `Maintenance Ticket`, `Senet`) with mandatory incoming-shift digital sign-off.

### 15.2 Panoptesh AI Copilot (MCP Tool Registry, Guardrails & Multi-Modal Voice/Vision)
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
*Detailed in [`research007`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md), [`research008`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md), [`elektra_guests.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/elektra_guests.md)*

1. **Stage 1 — Immutable Raw Ingestion Vault (`mig_raw_elektra_*`):**
   * Stores raw CSV/SQL dumps with SHA-256 file hashes and row-level provenance so any migrated balance can be traced back to the exact legacy ElektraWeb record.
2. **Stage 2 — Algorithmic TCKN Checksum & Normalization Gate (`P2-I01`):**
   * Normalizes Turkish upper/lower case (`İ/i`, `I/ı`), E.164 phone numbers, and validates every 11-digit TCKN via the official modulo-10/11 algorithm (`fn_tckn_is_valid`). Invalid checksums (such as `56983838198` in `elektra_guests.md`) are quarantined as `TCKN_INVALID_LEGACY` so KBS transmission never crashes at check-in.
3. **Stage 3 — Household-Aware Identity Graph & Human Merge Workbench (`P2-I02`):**
   * Distinguishes true duplicate records from **Shared-Phone Family Members** (e.g., `Utku Kapoğlu` and `Uğur Utku Kapoğlu` sharing `+905545734846` in `elektra_guests.md`), linking them as `HOUSEHOLD_LINKED` rather than corrupting one person's identity into another's.
4. **Stage 4 — Trial-Balance & Open-Folio / *Tapu* / *Senet* Parallel Shadow Run:**
   * Reconciles every in-house guest folio balance, city-ledger AR account, warehouse stock lot, timeshare deed (*Tapu*), *Aidat* balance, and active *Senet* note to `0.00 TRY` variance during a 14-day parallel shadow operation.
5. **Stage 5 — Atomic Cutover & Read-Only Legacy Archive Vault.**


---

## 17. Complete 115-Screen UI, Button, Hotkey & Workflow Encyclopedia
*Detailed in [`research019`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md), [`research025`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md), [`research026`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md)*

### 17.1 Global Keyboard Shortcuts, Command Bar & Tape Chart Visual Grammar
* **Zero-Mouse Receptionist & Cashier Hotkeys:**
  * `Cmd/Ctrl + K`: Universal Command Palette & Instant Record Jump (`#res-88412`, `@utku`, `room:B3-204`, `senet:2026-0981`, `sku:meat-001`)
  * `Cmd/Ctrl + J`: Context-Aware Zero-PII AI Copilot Drawer (pre-loaded with the active screen's entity context)
  * `F2`: Quick Availability & Rate Lookup Matrix (Room Class $\times$ Board $\times$ Child Bracket calculator)
  * `F3`: Instant Guest / Timeshare Owner / Walk-In Search (by Name, TCKN, Phone, Plate, Wristband UID, *Tapu* No)
  * `F4`: In-House Rack / Tape Chart (*Oda Durum Çizelgesi*) Toggle
  * `F5`: Fast Folio & Split-Window Cashier Drawer (`Window 1–8` drag-and-drop routing)
  * `F6`: MRZ / NFC Passport & TCKN Reader Trigger + Live KBS XML Outbox Status
  * `F7`: MIFARE DESFire EV3 Wristband Encoder & Family Spending-Cap Configurator
  * `F8`: Quick POS / Outlet Adisyon Lookup & Room-Charge Verification
  * `F9`: Housekeeping Live Unit Status Override & DND Photo Inspection Popup
  * `F10`: Shift Handover Log (*Vardiya Devir Defteri*) & Sticky `@mention` Drawer
  * `F12`: Emergency Seismic / Fire Mustering Roll-Call & ADA Priority Extraction Screen
* **Tape Chart (*Oda Planı*) Visual Badge Vocabulary (14 Simultaneous Micro-Indicators):**
  * `[LOCK-OFF: PARENT / A / B]` (Physical dependency indicator), `[DEVREMÜLK: OWNER / RENTAL POOL / RCI]`, `[VIP-1..5]`, `[KBS: PENDING / SENT / ERROR]`, `[DND: 14h / 48h ALERT]`, `[PEST-HOLD: 02:15 left]`, `[BABY-CRIB]`, `[ALLERGY-SEVERE]`, `[FTR-MEDICAL-ALERT]`, `[LATE-CO: 16:00]`, `[UNASSIGNED-OVERBOOK-SHIELD]`, `[VCC-UNCHARGED]`, `[AIDAT-BLOCK]`, `[CONNECTING-DOOR]`.
* **16 Right-Click Context Actions on Any Tape Chart Reservation Block:**
  1. Open 360° Reservation & Companion Card
  2. Open Multi-Window Folio (`F5`)
  3. Trigger Express Check-In + Encode Wristbands (`F7`)
  4. Scan TCKN/Passport & Push to KBS (`F6`)
  5. Auto-Assign Optimal Room (by floor/view/proximity/lock-off score)
  6. Lock Room Assignment (`DO_NOT_MOVE` pin with mandatory reason)
  7. Split Stay / Mid-Stay Room Move (with automatic HK turnover + Bellboy luggage task)
  8. Companion Split-Check-In / Partial Early Departure
  9. View / Edit *Termal Kür* & Ashvin Spa Itinerary
  10. Configure Wristband Family Spending Caps & Freeze Lost Band
  11. Post Manual Charge / Allowance / Package Upgrade
  12. Preview & Issue e-Fatura / e-Arşiv Invoice
  13. Initiate Early Departure / Shortened Stay Penalty Calculator
  14. Attach Contextual `@mention` Note or Open ISO 9001 DÖF (CAPA)
  15. Trigger Smart-Room KNX Pre-Heat (`22.5°C`) or Check-Out Eco Setback (`14°C`)
  16. View Immutable Audit Trail & CCTV Bookmark Timeline

---

### 17.2 Master Catalog of All 115 Application Screens (Staff Web, POS/KDS, Mobile Handhelds & Guest/Owner Super-App)

#### Module A: Executive God View, Governance & Constant Panel (`EXEC-01` to `EXEC-06`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`EXEC-01`** | **Omniscient "God View" 450-Ha Campus Command Canvas** | L4 Board, L3 GM, Duty Mgr | 18 live telemetry widgets (`W01–W18`), 3D/2D isometric block heatmap, Flight-Recorder Time-Machine slider (`T-7d` to `T+14d`), 1-click drill-down into any room/well/POS/turnstile with inline `@mention` and DÖF creation. |
| **`EXEC-02`** | **Enterprise Constant Panel & Bounds Editor** | L4 Board, L3 GM | Versioned key-value & JSON schema table for all tax rates, FX tolerances, overbooking caps, penalty formulas, child brackets, and thermodynamic thresholds; `[Simulate Impact]`, `[Submit Maker Proposal]`, `[L4 Approve & Activate]`. |
| **`EXEC-03`** | **L4 Visual AST Rule Builder & Sandbox Simulator** | L4 Board, Revenue Dir | Drag-and-drop non-Turing-complete rule nodes (`IF/AND/OR/DECISION_TABLE`) for pricing, commissions, and cancellation penalties; `[Run Against 10,000 Historical Stays]`, `[View Margin Delta]`, `[Publish Signed Snapshot]`. |
| **`EXEC-04`** | **Maker-Checker Approval Workbench & Soft-Delete Recovery Queue** | L4 Board, L3 Dept Heads | Unified inbox for pending high-value voids, rate overrides, contract cancellations, and soft-delete restore requests (`Rule 3` / `Rule 3-bis`); side-by-side pre/post JSON diff viewer, `[Approve with 2FA]`, `[Reject with Reason]`. |
| **`EXEC-05`** | **AI Copilot (`T01–T45`) & Frontier Delta (`M01–M20`) Recommendation Hub** | L4 Board, L3 Dept Heads | Displays daily prescriptive recommendations from the 20 Frontier AI models (`public.ai_recommendations`) with quantified TRY margin impact; `[Preview Affected Records]`, `[Accept & Convert to Proposal]`, `[Dismiss & Log Feedback]`. |
| **`EXEC-06`** | **ISO 9001 / 14001 / 22000 / 45001 / 50001 & DÖF (CAPA) Quality Board** | Quality Mgr, L3 Dept Heads | 5W1H / Fishbone root-cause editor, corrective/preventive task assignments, mandatory photo evidence upload, 30-day effectiveness verification gate, and live Ministry/TGA inspection dossier export. |

#### Module B: Front Office, Reservations, CRS, Cashiering & Night Audit (`FO-01` to `FO-16`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`FO-01`** | **Interactive Hybrid Tape Chart (*Oda Planı*) & Lock-Off DAG Visualizer** | Front Desk, Reservations | Zoomable 7/14/30-day horizontal unit timeline showing parent villas and nested lock-off child units (`3+1 → 2+1 + 1+0`), drag-and-drop move with real-time price/compatibility validation, unassigned category ribbon at top. |
| **`FO-02`** | **Unified Reservation Super-Screen (Transient, Timeshare, Tour Op, MICE)** | Reservations, CRO, Front Desk | Single-screen booking builder with live Room $\times$ Board (`RO/BB/HB/FB/THERMAL_CURE`) $\times$ Child-Age (`fn_age_completed_months`) matrix, companion grid, upsell prompts, deposit schedule, and `[Send 3DS Pay-By-Link]`. |
| **`FO-03`** | **Arrival Queue, Express Check-In & Companion Split-Check-In Workbench** | Front Desk, Guest Relations | Filterable arrival list (`VIP`, `Early Arrival`, `Owner`, `Group`, `Mobile Pre-Checked`), MRZ/NFC passport/TCKN scan button (`fn_tckn_is_valid`), digital Registration Card signature pad, `[Partial Check-In Arrived Guests]`, `[Encode Wristbands]`. |
| **`FO-04`** | **Live KBS (Jandarma / EGM) Outbox & Identity Exception Monitor** | Front Desk, Night Auditor | Real-time status of every check-in/out/room-move XML transmission (`QUEUED`, `DELIVERED`, `RETRYING`, `CHECKSUM_ERROR`), TCKN checksum repair modal, and 1-click `[Force Re-Sync to KBS]`. |
| **`FO-05`** | **MIFARE DESFire EV3 Wristband Encoder & Family Wallet Console** | Front Desk, Spa Desk | Encodes main + child wristbands with diversified AES-128 keys, assigns age-tier color/permissions (`Adult`, `Teen 13–17`, `Child 6–12`, `Infant 0–5`), sets daily/total TRY spending caps, `[Instant Lost Band Freeze & Re-Issue]`. |
| **`FO-06`** | **8-Window Split-Folio Cashiering & FX Lock Workbench** | Front Desk Cashier, Finance | Interactive 8-window folio view (`1: Master/OTA/Agency`, `2: Personal Extras`, `3: Spa`, `4: Companion B`, etc.); drag-and-drop charge transfer, multi-currency TCMB FX rate lock viewer, `[Split Charge by % or TRY]`, `[Post Payment]`, `[Issue e-Fatura / e-Arşiv]`. |
| **`FO-07`** | **OTA Virtual Credit Card (VCC) Batch Charger & Isolation Guard** | Front Office Mgr, AR Clerk | Lists all due/active Expedia EVC & Booking.com VCCs with activation date, exact authorized amount, and `NET_REMIT` vs `GROSS_REMIT` mode; `[Run 08:00 Batch Charge]`, `[Route Declined VCC to OTA Exception Queue]`. |
| **`FO-08`** | **Group Block, Rooming List Excel Importer & Batch Key/Band Encoder** | Groups Coordinator, Front Desk | Drag-and-drop Tour Operator / MICE Excel rooming list parser with fuzzy column mapping, automatic quad/triple sharing split calculation, batch room auto-assignment by block/floor, and `[Batch Encode 100 Wristbands]`. |
| **`FO-09`** | **Waitlist, Overbooking Walk Calculator & Relocation Compensation Ledger** | Revenue Mgr, Duty Mgr | Ranks waitlisted guests by LTV/VIP score when a cancel occurs; calculates exact Turkish legal walk compensation (transport + equivalent hotel + apology credit) if an overbook walk is required. |
| **`FO-10`** | **20-Step Automated Night Audit (*Gece Raporu*) Cockpit** | Night Auditor, Finance | Pre-flight blocker checklist (`18:00 / 21:00 / 23:00` auto-sweep), 1-click resolution links for open POS checks / pending arrivals / KBS queue, live progress bar across all 20 transactional steps, and Merkle-root daily closure certificate. |
| **`FO-11`** | **City Ledger (AR) Aging, Travel Agency Statement & Dunning Workbench** | AR Accountant, Finance Mgr | 30/60/90/120+ day aging buckets per agency/corporate account, automated voucher-to-invoice matching, credit-limit hard stop indicator, and `[Generate Statement & Send Dunning Notice]`. |
| **`FO-12`** | **Cashier Shift Closure, Blind Cash Drop & Safe Vault Count** | All Cashiers, Chief Cashier | Multi-currency blind cash denomination counter (`TRY, EUR, USD, GBP`), physical POS Z-report reconciliation, over/short variance explanation prompt, and dual-custody safe drop receipt. |
| **`FO-13`** | **Deposit Ledger, Pre-Payment & Advance *Avans* E-Arşiv Manager** | Reservations, Cashier | Tracks advance reservation deposits in Liability Ledger (`Guest Deposit Ledger`), automatically transferring to `Guest Ledger` upon check-in or applying forfeiture rules on late cancellation. |
| **`FO-14`** | **Mid-Stay Room Move & Upgrade Upsell Impact Calculator** | Front Desk, Duty Mgr | Compares old vs new unit class (`Free Operational Upgrade` vs `Paid Upsell`), triggers automatic Housekeeping inspection + Bellboy luggage move task + KNX HVAC transfer + wristband door-key re-sync. |
| **`FO-15`** | **Early Departure / Late Check-Out Dynamic Fee & OTA Sync Modal** | Front Desk | Evaluates tier-based Late Check-Out availability (checking HK Cuma/Pazar turnover load) and Early Departure penalties, automatically reporting stayed-date modifications to Booking.com/Expedia to reduce OTA commission. |
| **`FO-16`** | **Master Guest & Household 360° Identity Resolution Workbench** | CRM Mgr, Data Steward | Side-by-side Golden Record merge tool with explicit `HOUSEHOLD_LINKED` vs `TRUE_DUPLICATE` controls (`P2-I02`), KVKK consent timeline, stay/spend history, and crypto-shredding erasure status. |

#### Module C: Channel Manager, OTA, B2B Tour Operators & AI RMS (`CRS-01` to `CRS-10`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`CRS-01`** | **Zero-Hop Channel Manager Grid & 2-Way OTA Sync Telemetry** | Revenue Mgr, E-Commerce | Live ARI push latency monitor (`<500ms`), channel-by-channel status (`Booking.com, Expedia, ETS, Jolly, Setur, Paximum, Airbnb, Google Hotel Ads`), dead-man switch circuit breaker toggle, and `[Emergency Stop-Sell All]`. |
| **`CRS-02`** | **Promotion Stacking Simulator & Hard Price-Floor Firewall** | Revenue Mgr | Interactive calculator showing how Base Rate $\times$ Early Booking $\times$ Geo-Rate $\times$ Mobile Rate $\times$ Genius/Preferred stack on each OTA, highlighting any combination that breaches `min_net_adr_floor_try`. |
| **`CRS-03`** | **Inbound OTA Modification Quarantine & Hurdle Violation Queue** | Revenue Mgr, Reservations | Quarantines OTA stay-shortening modifications that violate MinLOS or Early Booking hurdles (e.g., Saturday Night Loophole), letting staff `[Enforce Re-Price to BAR]` or `[Override with L3 Approval]`. |
| **`CRS-04`** | **Monthly OTA Commission Reconciliation & Dispute Export Workbench** | Revenue Mgr, Finance | Compares OTA provisional commission invoice against PMS actual stayed nights, No-Shows, Invalid VCCs, and Early Departures before the 4th-of-month cutoff; `[Push Bulk Dispute via OTA API]`. |
| **`CRS-05`** | **Turkish Tour Operator Contract Builder (*Kontenjan, Aksiyon & Çocuk Matrisi*)** | Sales Dir, Contracting Mgr | Builds complex seasonal B2B contracts with EB1/EB2/EB3 rolling cutoffs, `PP DBL` multipliers (`1.5x SGL`, `2.7x TRP`), 1st/2nd child age brackets, `7=6` combinability matrix, and release-day (*Opsiyon*) timers. |
| **`CRS-06`** | **AI RMS Open-Pricing Cockpit & FPLOS Hurdle Matrix** | Revenue Mgr, L3 GM | Displays AI-recommended BAR and independent room-class offsets across a 365-day calendar, Full-Pattern Length-of-Stay (`FPLOS`) accept/reject strings, pickup pace vs LY/STLY, and `[Accept AI Pricing Batch]`. |
| **`CRS-07`** | **Thermal Competitor Rate Shopper & Parity Violation Monitor** | Revenue Mgr | Compares Narven's public rates across OTAs/Metasearch against regional thermal competitors (Gazelle, NG Afyon, Akrones, Güral Sapanca, Richmond Nua) and flags wholesale-to-B2C rate undercuts with traceable test-booking IDs. |
| **`CRS-08`** | **MICE & Group *BlockBuster* Displacement Analyzer** | Revenue Mgr, MICE Sales | Calculates transient room + F&B + thermal ancillary revenue displaced by a proposed group block vs total group room + banquet + AV contribution margin (`Accept / Counter-Offer Rate / Decline`). |
| **`CRS-09`** | **Airbnb / Vrbo Vacation-Rental & Villa Consignment Channel Console** | Revenue Mgr, Owner Relations | Manages multi-unit apartment and single-unit forest villa listings, per-stay cleaning fee routing (100% to HK GL), security deposit holds, and unified Airbnb/Booking.com guest messaging inbox. |
| **`CRS-10`** | **Direct Booking Engine CMS, Voucher Studio & Abandoned-Cart Recovery** | Marketing, E-Commerce | Configures direct web booking promos, family thermal bundles, custom gift voucher templates, and automated WhatsApp/Email abandoned-booking recovery triggers. |

#### Module D: Deeded Timeshare (*Devremülk*), ClubPoints, HOA (*Aidat*), Sales Tour CRM & Legal (`TS-01` to `TS-16`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`TS-01`** | **4D Fractional Inventory Tensor (*Blok × Daire × 52 Hafta × Yıl*) Matrix** | Timeshare Dir, Tapu Officer | Visual master grid of all 7,200+ fractional shares across apartments/villas and weeks (`W01–W52`, plus `W53` leap week and maintenance weeks), showing Deed No, Owner, Usage Election, and Encumbrance state. |
| **`TS-02`** | **Timeshare Sales Tour (*Tanıtım Turu*) Check-In, OPC Attribution & Table Assignment** | Hostess, Sales Floor Mgr | Tracks tour bus/family arrivals, verifies tour gift voucher eligibility (`60-min minimum tour duration`), runs AI Closer Matchmaker (`M09`) to assign the optimal sales rep, and updates live floor table status (`GREEN/AMBER/RED/BELL_RUNG`). |
| **`TS-03`** | **Interactive Sales Pricing Proposal (*Teklif*) & VLO Liner-to-TO Closer Screen** | Sales Rep, TO Manager | Configures deed price, down payment, and installment plan (`Nama Yazılı Senet` schedule with compounding interest); runs live Constant Panel boundary validation (`ERR_BELOW_FLOOR_PRICE`) and submits for L3 approval. |
| **`TS-04`** | **Law No. 6502 Contract Generator & 14-Day *Cayma Hakkı* Zero-Payment Vault** | Contract Officer, Legal | Prints statutory 12-pt bold Pre-Information Form (*Ön Bilgilendirme Formu*) + *Devre Tatil Sözleşmesi*, captures wet-ink scan, locks contract in `COOLING_OFF_14_DAY_LOCK`, and **hard-blocks any cash/CC/Senet collection until Day 15 (`P2-F01`)**. |
| **`TS-05`** | **Member Relations 14-Day Anti-Rescission Welcome Call & Remorse Radar (`M03`)** | Member Relations | Prioritized queue of contracts in Days 1–14 of cooling-off scored by AI cancellation risk (`M03`), guiding welcome calls, onboarding assistance, and legally compliant contract withdrawal (*Cayma*) processing. |
| **`TS-06`** | ***Tapu* (Title Deed) Transfer Tracker & Off-Plan *Bina Tamamlama Sigortası* Ledger** | Tapu Officer, Legal | Tracks *Tapu Randevu*, power of attorney (*Vekaletname*), mortgage (*İpotek*) release upon final *Senet* payment, and construction milestone progress for off-plan phases (`<=36 months`). |
| **`TS-07`** | ***Nama Yazılı Senet* (Promissory Note) Physical Vault, Bank Collection & Protesto Engine** | Treasury, Credit & Collections | Tracks every physical promissory note by barcode, vault drawer, or bank collection status (`Tahsil / Teminat`); enforces `is_nama_yazili = TRUE`, calculates notary *Protesto* deadlines (`Maturity + 2 Business Days`), and processes restructurings (*Yeniden Yapılandırma*). |
| **`TS-08`** | **Owner Annual Usage Election, Split-Week (`3+4`) & ClubPoints Conversion Desk** | Member Services (`Üye İlişkileri`) | Processes owner requests to occupy their fixed week, split into midweek/weekend stays, convert to `Narven ClubPoints` (before 90-day banking deadline), or issue a Guest Certificate (*Misafir Sertifikası*). |
| **`TS-09`** | **Rental Pool (*Kiralama Havuzu*) Consignment Contract & Owner Revenue Settlement** | Member Services, Finance | Tracks owner weeks consigned for transient hotel/OTA sale, calculates pooled vs unit-specific net revenue (`Gross Room Rev - OTA Comm - Cleaning - Management Fee`), and issues *Gider Pusulası* / *Aidat* offset credits. |
| **`TS-10`** | **RCI / Interval International (II) External Spacebank & Exchange Desk** | Exchange Coordinator | Verifies zero *Aidat* arrears, validates week Trading Power (`TPU`) or RCI Points value, exports spacebank deposit batch, and imports inbound RCI/II exchange guest reservations. |
| **`TS-11`** | **Annual *Aidat* (HOA Maintenance Fee) Budget Builder & Utility Sub-Meter Billing** | Site Yönetimi, Finance | Allocates annual KMK-approved operating budget + Reserve Fund (*Yedek Akçe*) by land-share (*Arsa Payı*) + actual stay utility consumption (`kWh` electricity, `m³` hot water/heating from KNX/M-Bus check-in/out deltas). |
| **`TS-12`** | ***Aidat* Delinquency Gate, KMK Art. 20 Late-Fee Engine (`5%/mo`) & *İcra* Dossier Exporter** | Legal Counsel, Collections | Enforces automatic reservation/check-in/RCI lock on delinquent deeds, computes statutory KMK Art. 20 late penalties capped at principal (`P2-F03`), and exports 1-click UYAP `.udf` enforcement (*İcra Takibi*) files. |
| **`TS-13`** | **Official Secondary Resale (*İkinci El Devir*) Marketplace & ROFR Workbench** | Resale Desk, L3 GM | Manages verified owner resale listings, enforces the 15-day Right of First Refusal (`ROFR / Önalım Hakkı`) workflow for management buyback, and executes atomic deed/points/contract transfer upon closing. |
| **`TS-14`** | **KMK Annual General Assembly (*Kat Malikleri Kurulu*) & Proxy Voting Cap Engine** | Site Yönetimi, Legal | Generates statutory call rosters, registers physical/digital proxies while strictly enforcing the **5% (1/20) single-representative proxy ceiling** (`40%` for co-owners of same unit) under KMK Art. 31, and records resolution tallies. |
| **`TS-15`** | **Legacy Inheritance (*Veraset / Miras*), Divorce Split & Co-Owner Partition Desk** | Legal, Tapu Officer | Handles deceased owner estate succession (*Veraset İlamı*), co-owner alternating-year usage agreements, and corporate-to-individual deed transfers. |
| **`TS-16`** | **Sales Rep, OPC & TO Closer Commission & Clawback Statement Console** | Sales Ops, HR/Payroll | Calculates multi-tier commissions (25% unlocked on Day 15 post-*Cayma* + down-payment clearance, 75% pro-rata as *Senet* notes are paid, with automatic clawback if default occurs before installment 3). |

#### Module E: Ashvin Medical SPA, FTR Clinic, *Aile Banyoları* & Turnstiles (`SPA-01` to `SPA-12`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`SPA-01`** | **4D Multi-Resource Appointment Gantt (`Therapist × Room × Equipment × Guest`)** | Spa Reception, Reservations | Drag-and-drop scheduling grid showing color-coded appointments, automatic 15-min post-treatment sanitization buffer blocks, therapist gender-match badges, and real-time conflict solver. |
| **`SPA-02`** | **Physiotherapist / Physician FTR Clinical EMR & Interactive 2D/3D Body Map** | Physician, Physiotherapist | Interactive anatomical pain/ROM pin map, ICD-10 diagnosis coding, Visual Analog Scale (`VAS 0–10`) pain tracker, InBody 770 bio-impedance import, and *Medula* / private insurance e-claim export. |
| **`SPA-03`** | **Absolute Contraindication Gatekeeper & Multi-Day *Termal Kür* Prescription Builder** | Spa Physician, FTR Lead | Screens for uncontrolled hypertension (`BP >= 160/100`), open wounds, pregnancy, or cardiac risk; auto-schedules a 7/14/21-day balneotherapy + mud/peloid + hydrotherapy sequence enforcing mandatory 45-min rest intervals. |
| **`SPA-04`** | ***Aile Banyoları* (Private Family Thermal Suites) Hydro-Control & Turnaround Board** | Family Bath Attendant, Spa Desk | Live 28-suite status grid (`AVAILABLE`, `OCCUPIED`, `DRAINING_6M`, `SANITIZING_15M`, `FILLING_12M`, `OVERSTAY_ALERT`), motorized thermal valve trigger, and automatic 15-min grace + pro-rata overstay folio charge. |
| **`SPA-05`** | **Gender-Segregated Thermal Zone Turnstile & Anti-Clustering Smart Locker Console** | Spa Desk, Locker Attendant | Live bather headcount vs Ministry capacity cap for Men's & Women's Thermal Wings, child gender-age cutoff alert (`>6.00 years`), and spatial-spread smart locker assignment/override. |
| **`SPA-06`** | **Therapist Tablet — Treatment Queue, Contraindication Sign-Off & Back-Bar BOM** | Spa Therapist | Displays upcoming client's pressure/temperature/music preferences and clinical alerts, captures pre-treatment safety confirmation, records back-bar oil/mud lot usage (`FEFO`), and prompts retail home-care recommendations. |
| **`SPA-07`** | **Local Community Wellness Membership, 10-Pack Punch-Card & Freeze Manager** | Spa Sales, Reception | Manages Bolu local residents' annual/6-month thermal & fitness memberships, photo biometric anti-passback check-in, freeze day allowance (`max 30d/yr`), and guest-pass quotas. |
| **`SPA-08`** | **Spa Retail POS, Home-Care Prescription Checkout & Therapist Commission Tracker** | Spa Cashier | Processes retail cosmetic/peloid sales and treatment checkouts via wristband/room-charge/card, attributing 5-tier service and retail commissions to the prescribing and performing therapists. |
| **`SPA-09`** | **Mud (*Peloid*) Batch Preparation, Pasteurization & Traceability Log** | Peloid Technician, Quality | Tracks raw thermal mud maturation, batch thermal pasteurization temperature/duration curves, single-use disposal compliance, and lot assignment to treatment rooms. |
| **`SPA-10`** | **Thermal Pool & Hydro-Equipment Daily Biocide / Sanitization Checklist** | Spa Hygiene Attendant | Guided mobile checklist with mandatory NFC tag tap at each *Aile Banyosu* tub, Vichy shower, and hydro-massage jet station between sessions. |
| **`SPA-11`** | **Spa Robe, Towel & Peshtemal UHF-RFID Loan / Return Kiosk Counter** | Towel Desk Attendant | Tracks wristband-linked bathrobe and towel loans against UHF-RFID return bin reads, flagging unreturned robes prior to guest check-out. |
| **`SPA-12`** | **Fitness Trainer PT Session, Class Roster (Pilates/Aqua-Gym) & InBody Progress Screen** | Fitness Coach | Manages group wellness classes, personal training packages, and longitudinal body-composition trend charts. |

#### Module F: F&B POS, KDS, Banquet, Open-Buffet, *Kasaba Market* & Kitchen (`POS-01` to `POS-14`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`POS-01`** | **Interactive Outlet Floorplan, Table Status & Course Pacing Terminal** | Waiter, Cashier, Sommelier | Multi-zone restaurant/cafe floorplan (`Vacant`, `Seated`, `Appetizers Fired`, `Mains Hold`, `Check Printed`, `Busser Needed`), seat-number (`S1–S12`) assignment, and `<50ms` offline-capable order entry. |
| **`POS-02`** | **Forced/Optional Modifier Matrix & Live Allergen/Religious Cross-Check Modal** | Waiter, Order Taker | Prompts mandatory doneness/side/sauce modifiers with BOM multipliers (`NO=0.0x`, `LIGHT=0.5x`, `EXTRA=1.5x`), and flashes a hard red warning if an ordered dish's recipe BOM conflicts with the guest's wristband allergen profile! |
| **`POS-03`** | **Fractional Check Split (`1/N`), Seat Split & Multi-Tender Wristband/GMP-3 Checkout** | Outlet Cashier, Waiter | Drag-and-drop items across seats or split any item (e.g., *Serpme Kahvaltı* or birthday cake) into `1/N` exact penny-reconciled shares; supports simultaneous Room Charge + Wristband + Credit Card + Cash with automatic e-Adisyon & YN ÖKC fiscal receipt. |
| **`POS-04`** | **Multi-Station Backward-Paced Kitchen Display System (KDS) & Expo Screen** | Line Cooks, Chef, Expo | Color-coded prep timers (`Green -> Amber -> Flashing Red`), automatic backward fire scheduling (`Grill 18m` fires 10m before `Salad 8m`), recipe photo/allergen card popup, and 86'd item instant broadcast to all waiter tablets. |
| **`POS-05`** | **Main Buffet Board-Entitlement Turnstile & Hostess Family Monitor** | Buffet Hostess | Displays live wristband taps at restaurant entrance (`BB/HB/FB Included` in Green vs `RO Walk-In / Extra Meal` prompt in Amber), automatically calculating child-bracket discounts and posting walk-in covers to room folios. |
| **`POS-06`** | **Open-Buffet Pan Replenishment, 4-Color E-Ink Tag Manager & Leftover Yield Console** | Buffet Chef, Steward | One-tap request for fresh GN 1/1 pans from main kitchen, wireless Pricer/Hanshow E-Ink buffet label sync (TR/EN/AR/DE/RU + 14 allergens + kcal), and post-service leftover weighing (`Waste` vs `Staff Cafeteria Transformation` vs `Safe Chill`). |
| **`POS-07`** | ***Kasaba Market* & Butcher/Deli Variable-Weight EAN-13 Barcode Checkout** | Market Cashier | High-speed barcode scanner parsing `Prefix 27/28/29 + 5-digit PLU + 5-digit Grams/Price` from Bizerba/Digi deli scales, supporting apartment delivery scheduling and wristband checkout. |
| **`POS-08`** | **Villa BBQ (*Kendin Pişir Kendin Ye*) & Apartment Culinary Kit Dispatcher** | Butcher, Room Service | Manages raw meat/vegetable/charcoal BBQ kits and breakfast baskets ordered by villa/apartment guests, scheduling cold-box electric buggy delivery and next-day grill/chafing-dish pickup. |
| **`POS-09`** | **In-Room / In-Apartment Dining (IRD) Dispatch & Corridor Tray Retrieval Board** | IRD Coordinator, Runner | Tracks apartment delivery orders from KDS to insulated buggy box, captures door delivery timestamp, and starts a 90-min timer to collect soiled trays/trolleys from apartment corridors. |
| **`POS-10`** | **Patisserie Custom Celebration Cake Configurator & Pre-Order Scheduler** | Guest Relations, Pastry Chef | Visual builder for birthday/anniversary/wedding cakes (size, sponge, filling, inscription, sparklers, delivery outlet/room & exact time), generating a timed Pastry Kitchen production ticket + automatic folio charge. |
| **`POS-11`** | **MICE Divisible Ballroom Space Diary & Visual 2D/3D Seating Floorplan Designer** | MICE Sales, Banquet Mgr | Manages composite ballroom partitions (`Salon A + B + C = Grand Ballroom`) with soundproof acoustic conflict locks and interactive round/classroom/theater/cabaret table layout design. |
| **`POS-12`** | **Banquet Event Order (BEO) Redline Version Controller & DDP Revenue Unbundler** | Banquet Mgr, Finance | Tracks every client change (`v1 -> v2 -> v3`) with red/green diffs alerting Kitchen/AV/Setup teams, and unbundles Inclusive Day-Delegate Packages (`DDP`) into exact Room (`10% VAT`) + F&B (`10% VAT`) + AV (`20% VAT`) USALI lines. |
| **`POS-13`** | **Beverage Gun / Draft Meter Reconciliation & Full-Bottle Corkage / Custody Locker** | Bar Manager, Cost Control | Compares poured draft/spirits flow-meter volume against POS sold ounces, and tracks VIP guests' purchased high-end bottles stored in the restaurant locker by bottle tag & remaining fill level. |
| **`POS-14`** | **ISO 22000 72-Hour Witness Sample (*Şahit Numune*) & Cooking Temperature Log** | Hygiene Officer, Sous Chef | Bluetooth probe temperature logger (`>=75°C` core cooking, `<=4°C` cold holding, `>=63°C` hot holding) + barcode printer for mandatory 150g 72-hour witness sample jars for every buffet dish and banquet event. |

#### Module G: Multi-Depot WMS, Procurement, Butchery Yield & Cost Control (`WMS-01` to `WMS-10`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`WMS-01`** | **Departmental Purchase Requisition (*Satınalma Talebi*) & Budget Guard Screen** | Chefs, Dept Heads | Creates item requests checked against real-time min/max par levels, upcoming 7-day occupancy forecast (`M01`), and remaining departmental USALI monthly budget. |
| **`WMS-02`** | **3-Quote Supplier e-Bidding Matrix & Net Present Value (NPV) Comparator** | Purchasing Mgr, L3/L4 | Sends Magic-Link RFQ portals to approved vendors, normalizes nominal quotes by payment-term days (`Cash vs 60-Day Term`) using the Constant Panel discount rate, and highlights AI supplier-anomaly warnings (`M13`). |
| **`WMS-03`** | **Blind Receiving (*Kör Mal Kabul*) Dock Terminal & HACCP Temperature Gate** | Receiving Clerk, Quality | Displays PO item names/specs **with ordered quantities hidden** so the clerk must physically weigh/count every crate; blocks cold-chain acceptance if Bluetooth probe reads `>4.0°C` (chilled) or `>-18.0°C` (frozen). |
| **`WMS-04`** | **Multi-Depot Inventory Topology, FEFO Lot Tracker & Inter-Depot Transfer Console** | Warehouse Mgr, Cost Control | Manages Main Warehouse, Cold Rooms, 12 Kitchen/Bar Sub-Depots, Spa Back-Bar, HK/Technical Stores, and Consignment Depots; enforces strict FEFO lot picking and two-step digital transfer signatures. |
| **`WMS-05`** | **Nested Recipe BOM Studio, Sub-Recipe Builder & Allergen/Calorie Auto-Rollup** | Executive Chef, Cost Control | Builds 4-level nested recipes (`Dish <- Sauce <- Stock <- Raw SKU`) with prep/cooking yield loss factors, live FIFO/WAC unit cost, target food-cost % alert (`M10`), and automatic 14-allergen propagation. |
| **`WMS-06`** | **Butchery (*Kasaphane*) Carcass Breakdown & Market-Value Coefficient Yield Calculator** | Master Butcher, Cost Control | Records raw beef/lamb/poultry carcass input weight and cut outputs (`Tenderloin, Entrecôte, Mince, Soup Bones, Fat Trim`), allocating cost via **Market-Value Coefficients** so tenderloin and bones receive realistic unit costs. |
| **`WMS-07`** | **End-of-Month Physical Stock Count (*Sayım*) Mobile Scanner & Theoretical Variance Matrix** | Cost Controller, Auditors | Offline-capable barcode/QR shelf counting with blind recount triggers for high-variance items, comparing `Opening + Purchases - Closing = Actual SMM` vs `POS Theoretical BOM Depletion`. |
| **`WMS-08`** | **3-Way Purchase Invoice Matching (`PO <-> Blind GRN <-> GİB e-Fatura`) Workbench** | AP Accountant, Cost Control | Automatically matches incoming supplier e-Fatura XML lines against PO price and Blind Receiving weight within Constant Panel tolerance (`±1.5%`), quarantining mismatches for L3 review. |
| **`WMS-09`** | **Return-to-Vendor (RTV), Spoilage (*Zayi Tutanak*) & Photo Evidence Log** | Warehouse Mgr, Chef | Logs damaged, expired, or kitchen-spoiled stock with mandatory photo proof, reason code, and automatic supplier debit-note (*İade e-Fatura*) generation. |
| **`WMS-10`** | **Staff Cafeteria (*Personel Yemeği*) Meal Cost & Leftover Transformation Ledger** | Cost Control, HR | Tracks raw ingredients + transformed safe buffet surplus consumed by staff cafeteria, allocating exact per-meal cost across departments by daily biometric PDKS headcount. |

#### Module H: Housekeeping, Laundry, Geothermal SCADA, Maintenance & HR/Payroll (`OPS-01` to `OPS-14`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`OPS-01`** | **Cuma/Pazar 450-Unit Mass Turnover Command Center & AI Maid Dispatch (`M05`)** | Executive Housekeeper | Live visual progress board for Friday/Sunday timeshare + hotel mass changeovers, dynamically balancing maid credit points across apartment blocks and re-prioritizing units when guests arrive early at the gate. |
| **`OPS-02`** | **Room Attendant Mobile App (Clean Checklist, DND Photo, Minibar & *Daire Demirbaş*)** | Room Attendant, Inspector | Guided unit cleaning timer, mandatory `14:00` DND door photo upload, 68-item apartment kitchen/appliance inventory verification (*Demirbaş Eksik/Hasar*), and 1-tap voice-to-ticket maintenance reporting. |
| **`OPS-03`** | **48-Hour Continuous DND Welfare Check Alert & Security Escort Log** | Duty Mgr, Security, HK | Tracks all rooms on continuous DND; escalates at `24h` (seniors/medical) and `48h` (all guests) requiring dual-custody (Security + Duty Mgr) physical welfare check sign-off. |
| **`OPS-04`** | **90-Day 45-Point Deep Clean, Mattress Orthogonal Flip (`Q1–Q4`) & Pest Quarantine Console** | Executive Housekeeper | Tracks quarterly deep cleans, mattress rotation state, and *Biyosidal* pest-control treatments with an automatic 4-hour `PEST_CONTROL_VENTILATION_HOLD` check-in block. |
| **`OPS-05`** | **UHF-RFID Industrial Laundry Portal, Linen Aging & External Wash Reconciliation** | Laundry Mgr | Bulk portal reader dashboard counting soiled/clean sheets, duvet covers, and towels by UHF-RFID EPC tag, alerting when items exceed `120 washes` or remain unreturned from an external laundry vendor. |
| **`OPS-06`** | **Geothermal Wellfield, Plate Heat-Exchanger ($\text{PHE}$) Fouling ($R_f$) & Reinjection SCADA** | Chief Engineer, Technical | Live Modbus schematic of extraction wellhead temp/pressure/flow, $\text{CO}_2$ bubble-point scaling guard, real-time $\Delta T_{\text{LMTD}}$ fouling resistance $R_f$ (`M06`), Acid CIP scheduler, and 100% reinjection mass-balance compliance (*Law 5686*). |
| **`OPS-07`** | **Automated Pool Chemistry (ORP/pH/Cl), Sand-Filter Backwash & *Legionella* Ledger** | Pool Technician, Hygiene | Displays live controller telemetry alongside mandatory 3x/day (`07:30, 13:30, 19:30`) manual photometer cross-checks, automatic `POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK`, weekly $70^\circ\text{C}$ legionella thermal shock logs, and monthly Ministry lab certificates. |
| **`OPS-08`** | **CMMS Work Order Dispatch, Preventive Maintenance (PPM) & Spare Parts Store** | Engineering Team | Manages reactive guest-room repairs (with SLA timers) and scheduled PPM checklists for elevators, chillers, generators, and kitchen ovens, deducting spare parts directly from the Technical Warehouse. |
| **`OPS-09`** | **Bolu Winter Snowplow Zone Tracker, Generator Diesel Autonomy & Freeze Guard** | Grounds & Technical Mgr | Tracks 6 campus snow-clearing zones (enforcing Rock Salt on asphalt vs Eco-Urea on stone/forest paths), backup generator weekly load tests, and 48-hour winter diesel tank reserves. |
| **`OPS-10`** | **4857 Labor Law Shift Roster Builder, Biometric PDKS & Certification Gatekeeper** | HR Mgr, Dept Heads | Builds departmental shift rosters enforcing 45h/wk, 11h daily max, 11h inter-shift rest, and 270h annual OT caps; **hard-blocks assigning staff whose *SGK İşe Giriş*, *Hijyen Belgesi*, *Cankurtaran*, or *Çalışma İzni* is missing/expired**. |
| **`OPS-11`** | **Turkish Payroll (*Bordro*) Calculator, BES, *Maaş Haczi* FIFO Queue & Tip Pool** | Payroll Specialist, HR Dir | Computes monthly Gross-to-Net / Net-to-Gross payroll, cumulative income tax brackets, minimum-wage tax exemptions, 3% BES, FIFO wage garnishments (*Alimony + 1/4 Net cap*), Article 51 tip points, and *Kıdem/İhbar* accruals. |
| **`OPS-12`** | **Campus Security Command, NFC Guard Tour Patrols & Man-Down Alarm Monitor** | Security Chief | Live map of security guards on 450-ha forest/perimeter patrols (`NFC checkpoint timestamps`), 90-second accelerometer **Man-Down immobility alarm**, and ONVIF CCTV bookmark player linked to POS/Cashier audit events. |
| **`OPS-13`** | **External Contractor *6331 İSG* Gatekeeper & Hot-Work / Roof Permit Console** | OHS (*İSG*) Specialist, Gate | Blocks contractor turnstile/gate entry unless valid *SGK Hizmet Listesi*, *İSG Eğitimi*, and *Ağır ve Tehlikeli İşler Raporu* are uploaded; manages time-bounded Hot-Work (*Sıcak İş*) fire-watch permits. |
| **`OPS-14`** | **Mandatory GSTC Stage-3 Carbon/Water/Energy & *Sıfır Atık / MoTAT* ESG Dashboard** | Sustainability Officer, GM | Tracks daily `kg CO2e / Guest-Night`, `Liters Water / Guest-Night`, 8-stream waste weighing, hazardous waste *MoTAT* manifests, and exports audit-ready GSTC / Türkiye Sürdürülebilir Turizm Sertifikası reports. |

#### Module I: Accounting, FinOps, USALI / Turkish THP Dual-Ledger & Compliance (`FIN-01` to `FIN-08`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`FIN-01`** | **Dual-Ledger General Ledger (*Muhasebe*) & USALI 12th Ed. <-> Turkish THP Explorer** | CFO, Chief Accountant | Interactive drill-down from USALI Departmental Schedules (`Rooms, F&B, Spa, Minor Operated, Undistributed`) and Turkish Uniform Chart of Accounts (`100–799`) down to the individual folio/invoice voucher. |
| **`FIN-02`** | **GİB e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon & e-Defter Berat Command Center** | Tax Accountant, Finance | Monitors real-time GİB outbox/inbox, `TICARI` vs `TEMEL` e-Fatura 8-day rejection timers, Tourism Accommodation Tax (`2% Konaklama Vergisi`) split validation, and monthly e-Defter XML *Berat* signing. |
| **`FIN-03`** | **Bank POS Valor (*Valör*), Commission Settlement & Daily Bank Statement Reconciler** | Treasury Specialist | Reconciles every credit card slip across Turkish banks (Garanti, İş, Yapı Kredi, Akbank, Ziraat) against contracted valor days (`T+1` vs `T+28`) and installment commission rates (`Taksit Komisyonu`), flagging bank over-deductions. |
| **`FIN-04`** | **Automated Credit Card Chargeback (*Ters İbraz*) Defense Dossier Generator** | Finance, Legal | Compiles a 1-click PDF defense bundle within 60 seconds containing: 3DS cryptogram log, MRZ/NFC passport/TCKN scan, KBS police confirmation receipt, signed Registration Card, room door-lock tap log, and POS receipts. |
| **`FIN-05`** | **TGA *Turizm Payı* (`Binde 7.5`) & Municipal *Konaklama Vergisi* (`2%`) Return Builder** | Chief Accountant | Computes monthly statutory tax bases (properly excluding *Devremülk* capital deed sales while including transient stays, *Aidat*, and F&B/Spa revenues) and exports XML declarations. |
| **`FIN-06`** | ***Kapalı Sokaklar* Commercial Tenant Lease, Sub-Meter & *Ciro Kirası* Clearinghouse** | Commercial Leasing, Finance | Tracks leased shops (hairdresser, pharmacy, boutique, souvenir) where guests pay via Narven wristbands; calculates `max(Base_Rent_TRY, X% of Wristband_Turnover) + Sub_Meter_Utilities` and settles net payout on the 5th of each month. |
| **`FIN-07`** | **Multi-Company Holding Consolidation & Inter-Property ClubPoints Clearinghouse** | Holding CFO | Eliminates inter-company revenues/expenses across legal entities and settles Due-To / Due-From balances for cross-property ClubPoints, gift cards, and centralized procurement. |
| **`FIN-08`** | **Quarterly Soft-Close / Yearly Hard-Close Merkle Seal & External Auditor Portal** | CFO, L4 Board, Statutory Auditor | Executes Temporal Cushion closures (`OPEN -> QUARTERLY_SOFT_CLOSED -> YEARLY_HARD_CLOSED`), verifies recursive SHA-256 Merkle roots, and provides read-only scoped access for independent auditors (*YMM / Bağımsız Denetim*). |

#### Module J: Omnichannel GX, Mini Club, *Macera Parkı*, *Revir*, Kiosk & Guest/Owner Super-App (`GX-01` to `GX-19`)
| Screen ID | Screen Title | Primary Roles | Core UI Components, Buttons & State Transitions |
| :--- | :--- | :--- | :--- |
| **`GX-01`** | **Guest Relations 360° Desk, In-Stay Pulse Monitor (`T+4h`) & Detractor Rescue (`M07`)** | Guest Relations | Live feed of `T+4h` post-check-in WhatsApp pulse responses, VIP arrival preparation checklists, automatic birthday/anniversary celebration workflow tracker, and AI silent-detractor rescue alerts. |
| **`GX-02`** | **Mini Club (Kids Club) Cryptographic Guardian-Child Dual-RFID Custody Console** | Mini Club Staff | Enforces simultaneous tap of Child Wristband + Authorized Parent/Guardian Wristband at drop-off and pick-up; displays child allergy/medical badges and triggers an alarm if an unauthorized adult attempts pick-up. |
| **`GX-03`** | ***Macera Parkı* (Zipline / High Ropes / ATV) Waiver, Scale Interlock & PPE Hour Console** | Adventure Park Instructor | Captures digital liability waiver signature, reads connected floor-scale weight/height (`30kg–110kg` zipline interlock), and tracks harness/carabiner/ATV cumulative usage hours (`SAFETY_LOCKOUT_MAINTENANCE_DUE`). |
| **`GX-04`** | **On-Site Infirmary (*Revir*) Clinical Incident Log & GI Outbreak / Thermal Lockout** | Resort Nurse / Doctor | Records guest/staff medical incidents, places immediate 24-hour high-temperature thermal pool locks on syncope/hypertensive patients' wristbands, and triggers an **ISO 22000 Food Safety Alert** if `>=2` GI cases occur within 12h. |
| **`GX-05`** | **Valet Parking 4-Corner Vehicle Photo Walkaround, Key Safe & OCPP EV Charger Console** | Valet, Bell Captain | Captures 4-corner damage inspection photos upon arrival, assigns physical key-hook barcode, monitors OCPP 1.6J/2.0.1 EV charger `kWh` sessions (auto-posting idle fees after 30m grace), and manages buggy hail queues. |
| **`GX-06`** | **Photo-Logged Lost & Found (*Kayıp Eşya*) 90-Day Custody & Courier Return Tracker** | Housekeeping, Guest Relations | Logs found items with photo, exact room/zone, finder staff ID, and automated guest matching; manages 90-day legal custody vault and DHL/Yurtiçi Kargo shipping label generation. |
| **`GX-07`** | **Bolu Nature Excursions (Abant / Yedigöller / Kartalkaya) Bus Seat Map & *Kumanya* Sync** | Activities Desk | Interactive tour bus/minibus seat selector (`Seat 1A–8D`), family grouping, weather cancellation mass-refund, and automatic T-12h kitchen order for packed box lunches (*Kumanya*) for Half/Full-Board guests. |
| **`GX-08`..`GX-19`** | **Guest & Timeshare Owner Mobile Super-App (`APP-01..12`), Lobby Kiosk (`KIOSK-01..04`) & In-Room Smart TV (`IPTV-01..05`)** | Guests, Timeshare Owners, Patients | Complete pre-arrival mobile check-in, Gate QR pass, family wristband spending sliders & 1-tap freeze, live pool crowd gauges, *Aile Banyosu* & Spa booking, *Kasaba Market* 30-min grocery delivery, Uber-style buggy hail, and Timeshare Owner 5-year calendar / Split-Week / Rental Pool / *Aidat* / KMK voting portal. |


---

## 18. Master Encyclopedia of All 255 Standard Operational, Financial, Statutory & BI Reports
*Detailed in [`research009`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md), [`research010`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md), [`research016`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md), [`research020`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md), [`research024`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md)*

Every report in Panoptesh supports:
1. **Temporal Cushion Point-in-Time Replay** (`As-Of` timestamp / Soft-Closed vs Live view)
2. **Multi-Currency View** (`TRY` statutory ledger, `EUR`/`USD` TCMB historical rate, or Constant-Currency indexed)
3. **1-Click Export** (`PDF`, `Excel .xlsx` with formulas preserved, `CSV`, `GİB XML`, or `Signed Audit Snapshot`)
4. **Drill-Through to Source Voucher** (clicking any summary cell opens the underlying folios, POS checks, or journal lines).

### 18.1 Front Office, Reservations, Cashiering & Night Audit Reports (`RPT-001` to `RPT-075`)
* **`RPT-001` Manager Flash Report (*Yönetici Günlük Özet Raporu*):** Today / MTD / YTD actuals vs Budget vs STLY vs Full-Year Forecast for Total Rooms, OOO, OOS, Comp, House Use, Owner Occupied, Transient Sold, Group Sold, Occupancy %, ADR, RevPAR, TRevPAR, F&B Covers & Revenue, Ashvin Spa Revenue, and Cash/CC/AR collections.
* **`RPT-002` History & Forecast (`H&F`) 365-Day Rolling Horizon:** Day-by-day past actuals + future on-the-books (`OTB`) definite/tentative rooms, adult/child PAX breakdown, board meal counts (`RO/BB/HB/FB`), room revenue, ADR, and remaining sellable physical vs virtual Lock-Off capacity.
* **`RPT-003` Daily Trial Balance (*Günlük Mizan & Üçlü Defter Mutabakatı*):** Validates the Three-Ledger Identity ($\Delta \text{Guest} + \Delta \text{Deposit} + \Delta \text{City} = \text{Net Charges} - \text{Net Payments}$) to `0.00 TRY`.
* **`RPT-004` Expected Arrivals Detailed Manifest:** Sorted by ETA / VIP Tier / Block, flagging Airport Transfers, Baby Cribs, Severe Allergies, Unassigned Rooms, Pre-Authorized Cards, and Smart-Room Pre-Heat status.
* **`RPT-005` Expected Departures & Late Check-Out Roster:** Lists departing rooms with open folio balance, unreturned spa robes, unbilled minibar/utility sub-meters, Valet car status, and approved Late Check-Out times.
* **`RPT-006` In-House Guest & Companion Registry (*Konaklayan Misafir Listesi*):** Complete room-by-room manifest with adult/child ages, board codes, wristband UIDs, vehicle license plates, and KBS transmission reference IDs.
* **`RPT-007` KBS (Jandarma / EGM) Reconciliation & Discrepancy Audit:** Compares physical in-house occupants against the Jandarma/Police XML outbox (`MATCHED`, `MISSING_TCKN`, `PENDING_SEND`, `DEPARTED_NOT_CLEARED`).
* **`RPT-008` High-Balance & Floor-Limit Exception Report:** Flags any in-house folio whose net unpaid balance exceeds the Constant Panel credit limit (`default: 25,000 TRY`) or whose pre-authorization coverage is `< 110%`.
* **`RPT-009` Rate Variance & Manual Override Audit Report (*Fiyat Fark & İndirim Denetim Raporu*):** Compares each room's charged rate against the published rack/contracted rate, highlighting manual overrides, discount reason codes, and L2/L3 approver signatures.
* **`RPT-010` Complimentary & House-Use Justification Report:** Lists all `0.00 TRY` rooms with mandatory authorization code, host department cost allocation, and imputed accommodation tax status.
* **`RPT-011` No-Show, Late Cancellation & Penalty Retention Report:** Tracks guaranteed vs non-guaranteed no-shows, automated VCC/deposit forfeiture charges, and OTA No-Show fee waiver submissions.
* **`RPT-012` Walk-In & Same-Day Booking Audit:** Highlights walk-in arrivals, payment methods collected at check-in, and receptionist upsell conversion.
* **`RPT-013` Mid-Stay Room Move & Upgrade Audit Log:** Details every room move (`from_unit -> to_unit`), distinguishing free operational moves (maintenance/lock-off) from paid front-desk upsells.
* **`RPT-014` Early Departure & Stay-Shortening Penalty Report:** Tracks shortened stays, early departure fees charged, and OTA stayed-night adjustments.
* **`RPT-015` Companion Split-Arrival & Partial Check-Out Log:** Audits rooms where family members checked in or out on staggered dates and the resulting per-person board/utility recalculations.
* **`RPT-016` Lock-Off Virtual Inventory Split & Combination Efficiency Report:** Measures how often `3+1` parent villas were sold whole vs split into `2+1 + 1+0` child units, and calculates the net incremental yield (`Lock-Off Premium %`).
* **`RPT-017` Cashier Shift Closure & Blind Drop Over/Short Report:** Per-cashier shift summary of Cash (`TRY/EUR/USD/GBP`), Credit Card slips, Refunds, Paid-Outs, and physical drop variances.
* **`RPT-018` Rebate, Allowance, Void & Adjustment Forensic Report:** Lists every negative posting or void across Front Office and POS with timestamp, staff ID, approver ID, reason code, and linked CCTV bookmark.
* **`RPT-019` Open Folios on Checked-Out / Post-Master (`PM`) Accounts:** Flags any `PM` or departed folio carrying a non-zero balance past `24 hours`.
* **`RPT-020` Deposit Ledger Liability & Unapplied Advance Payment Schedule:** Reconciles advance deposits held for future arrivals against issued *Avans* receipts.
* **`RPT-021` Foreign Currency Exchange (`Döviz Bozdurma`) & TCMB Valuation Report:** Tracks cash FX purchases at reception, applied spread, and unrealized FX gains/losses on foreign-currency folios.
* **`RPT-022` Daily Credit Card Settlement by Bank, POS Terminal & Installment Count (`Taksit`):** Breaks down card collections by acquiring bank, single-shot vs 2–12 installment plans, and expected valor settlement dates.
* **`RPT-023` OTA Virtual Credit Card (`VCC`) Uncharged & Expiring Balance Alert:** Lists all active/upcoming Expedia EVC and Booking.com VCCs that have not yet been charged or are within 7 days of expiration.
* **`RPT-024` City Ledger (`Cari Hesap`) 30/60/90/120+ Day Aging & Credit Limit Report:** Tracks outstanding B2B agency and corporate receivables, disputed invoices, and credit-limit utilization.
* **`RPT-025` Travel Agency Voucher-to-Invoice Reconciliation Matrix:** Matches physical/XML tour operator vouchers against generated e-Fatura lines and flags rate/child-age discrepancies.
* **`RPT-026` Package Unbundling & USALI Departmental Allocation Journal:** Shows how inclusive packages (`HB`, `FB`, `Thermal Cure`, `DDP`) were split across Rooms, Breakfast, Lunch, Dinner, and Spa general ledger accounts.
* **`RPT-027` Child-Bracket Age Verification & Revenue Leakage Prevented Report:** Audits guests whose declared booking age differed from their MRZ/TCKN birth date at check-in (`fn_age_completed_months`) and quantifies the recovered surcharge revenue.
* **`RPT-028` Front Desk Upsell Leaderboard & Incentive Statement:** Ranks receptionists by converted room upgrades, early check-ins, late check-outs, and thermal package add-ons.
* **`RPT-029` VIP & Repeat Guest Arrival Preparation Dossier:** Combines lifetime spend, past DÖF/complaints, pillow/minibar/room preferences, and special occasion flags for the daily `09:30` morning briefing.
* **`RPT-030` Group Block Pickup, Wash & Attrition Cutoff Monitor:** Tracks contracted group room blocks against actual rooming-list pickup and upcoming attrition penalty deadlines.
* **`RPT-031`..`RPT-075` Standard Hospitality Operational & Night Audit Reports:** Includes *Source of Business*, *Market Segment Production*, *Geographic / Nationality Origin (`TÜİK Turizm İstatistikleri`)*, *Length of Stay (`ALOS`) Distribution*, *Booking Lead-Time Pace*, *Day-of-Week Occupancy Pattern*, *Out-of-Order (`OOO`) Revenue Loss Impact*, *Wake-Up Call Execution & Missed-Call Welfare Log*, *Lost & Found 90-Day Custody Register*, *Valet Vehicle Custody & EV Charging Revenue*, *Wristband Float & Unspent Balance Liability*, *Gate ANPR Vehicle Entry/Exit Log*, and *Night Audit 20-Step Execution Certificate*.

### 18.2 Deeded Timeshare (*Devremülk*), ClubPoints, HOA (*Aidat*), Sales Tour & Legal Reports (`RPT-076` to `RPT-125`)
* **`RPT-076` 4D Fractional Inventory Master Status Report (*Blok × Daire × 52 Hafta*):** Complete matrix of Sold Deeded Weeks, Unsold Developer Inventory, RCI/Club Exchange Pool, Maintenance Weeks (`W16/W45`), and Legal Encumbrances (*İpotek / Haciz*).
* **`RPT-077` Timeshare Sales Tour Funnel & OPC Source Attribution Report:** Tracks Lead Source $\rightarrow$ Tour Bus Arrival $\rightarrow$ Qualified Tour (`>=60m`) $\rightarrow$ Liner Table Presentation $\rightarrow$ TO Closer Handover $\rightarrow$ Signed Contract $\rightarrow$ Net Post-*Cayma* Conversion %, OPC Tour Cost per Net Sale (`CPS`), and Promotional Gift Voucher Cost.
* **`RPT-078` 14-Day *Cayma Hakkı* (Right of Withdrawal) Escrow & Remorse Risk Monitor (`M03`):** Lists all contracts currently inside the statutory 14-day cooling-off window, verifying `0.00 TRY` collected (`P2-F01`), welcome-call status, and AI rescission risk score.
* **`RPT-079` *Nama Yazılı Senet* (Promissory Note) Maturity, Collection & Default Aging Portfolio:** Tracks active promissory notes by maturity month, physical location (`Kasada`, `Bankada Tahsilde`, `Teminatta`, `Avukatta İcrada`), on-time collection rate, and *Protesto* countdowns (`Maturity + 2 Business Days`).
* **`RPT-080` *Tapu* (Title Deed) Transfer Eligibility & Mortgage (*İpotek*) Release Queue:** Identifies contracts where 100% of *Senet* notes have cleared so the *Tapu* transfer or mortgage release can be scheduled.
* **`RPT-081` Off-Plan Pre-Paid Timeshare (*Ön Ödemeli Devre Tatil*) 36-Month Completion & Insurance Report:** Audits compliance with TKHK Art. 51 (*Bina Tamamlama Sigortası* policy coverage vs cumulative buyer payments and construction progress).
* **`RPT-082` Annual Owner Usage Election & 90-Day Banking Cutoff Report:** Breaks down how owners elected to use their upcoming week (`Owner Occupy`, `Split-Week 3+4`, `ClubPoints Conversion`, `Rental Pool Consignment`, `RCI/II Spacebank`, `Unconfirmed / Default`).
* **`RPT-083` ClubPoints Issuance, Redemption, Expiration & Deferred Revenue Liability Roll-Forward:** IFRS 15 / VUK deferred revenue schedule tracking points minted, redeemed across rooms/spa/F&B, and expiring at year-end.
* **`RPT-084` Rental Pool (*Kiralama Havuzu*) Consignment Performance & Owner Payout Statement:** Shows each consigned week's transient nights sold, gross room revenue, OTA commission deduction, turnover cleaning deduction, Narven management split, net owner payout, and automatic *Aidat* offset transfers.
* **`RPT-085` Annual *Aidat* (HOA Maintenance Fee) Assessment, Collection & Delinquency Aging:** Tracks current-year and prior-year *Aidat* assessments across all 7,200+ shares, payment channel breakdown, and KMK Art. 20 `5%/month` late penalty accruals (capped at principal `P2-F03`).
* **`RPT-086` Stay-Based Utility Sub-Metering (`kWh` Electricity / `m³` Thermal Heating & Hot Water) Audit:** Lists check-in vs check-out M-Bus/KNX meter readings per timeshare stay, unit tariff applied, and variance vs block master meter.
* **`RPT-087` Legal Enforcement (*Hukuk & İcra Takibi*) Dossier & Recovery Pipeline:** Tracks defaulted *Aidat* and *Senet* files handed over to legal counsel, UYAP case numbers, court/attorney fee advances, and collected recoveries.
* **`RPT-088` Official Secondary Resale (*İkinci El Devir*) Board & ROFR Exercise Report:** Audits owner-to-buyer resale transactions, transfer prices vs developer floor prices, Right of First Refusal (`ROFR`) buybacks, and transfer fee revenue.
* **`RPT-089` KMK Annual General Assembly (*Kat Malikleri Kurulu*) Quorum & Proxy Cap Compliance Certificate:** Verifies total *Arsa Payı* quorum and certifies that no proxy holder exceeded the statutory **5% (1/20)** voting cap (`40%` for co-owners) under KMK Art. 31.
* **`RPT-090` Sales Representative, Liner & TO Closer Commission, Holdback & Clawback Statement:** Detailed payroll feeder report showing earned commissions, 14-day *Cayma* holdbacks, pro-rata *Senet* collection releases, and early-default clawbacks.
* **`RPT-091`..`RPT-125` Additional Timeshare & HOA Reports:** Includes *Biennial/Triennial Odd-Even Year Parity Audit*, *Split-Week Midweek vs Weekend Balance*, *Guest Certificate (*Misafir Sertifikası*) Usage Audit*, *RCI/II Inbound vs Outbound Exchange Balance*, *HOA Reserve Fund (*Yedek Akçe*) Capital Expenditure Tracker*, and *Owner Lifetime Value & Referral Leaderboard*.

### 18.3 Ashvin Medical SPA, FTR Clinic, *Aile Banyoları* & Balneotherapy Reports (`RPT-126` to `RPT-160`)
* **`RPT-126` 4D Spa Resource Utilization Matrix (`Therapist × Treatment Room × Equipment`):** Hourly and daily utilization % across massage rooms, peloid cabins, Vichy showers, hydrotherapy tubs, and FTR traction/electrotherapy units.
* **`RPT-127` *Aile Banyoları* (Private Family Suites) Turnaround, Hydro-Cycle & Overstay Revenue Report:** Tracks total sessions per suite, average drain/sanitize/fill turnaround minutes, water/thermal energy consumed per session, and 15-min grace vs paid overstay extensions.
* **`RPT-128` Balneotherapy & FTR Clinical Outcomes Report (`VAS Pain Delta` & `ROM Improvement`):** Aggregates anonymized pre-cure vs post-cure Visual Analog Scale pain reductions and joint range-of-motion gains across ICD-10 diagnostic cohorts.
* **`RPT-129` Contraindication Gatekeeper & Medical Hold Audit Log:** Lists all guests flagged with high blood pressure (`>=160/100`), cardiac conditions, or *Revir* syncope holds whose wristbands were restricted from high-temperature thermal zones.
* **`RPT-130` Therapist Productivity, Request-Rate & 5-Tier Commission Statement:** Tracks treatment hours performed, client re-booking / specific-request rate, retail home-care attachment %, and tiered commission payouts.
* **`RPT-131` Spa Back-Bar Theoretical BOM vs Physical Cabin Consumption Variance:** Compares standard per-treatment ml/gram recipes for massage oils, thermal mud (*peloid*), and clinical consumables against actual lot scans (`FEFO`).
* **`RPT-132` Gender-Segregated Thermal Zone Bather Load & Turnstile Peak-Hour Heatmap:** Tracks hourly bather density in Men's and Women's Thermal Wings against Ministry of Health capacity limits.
* **`RPT-133` Local Community Membership Retention, Freeze & Punch-Card Liability Report:** Tracks active Bolu local members, visit frequency, remaining 10-pack sessions, and deferred membership revenue.
* **`RPT-134`..`RPT-160` Additional Spa & Wellness Reports:** Includes *Peloid Pasteurization Batch Compliance*, *Smart Locker Anti-Clustering Efficiency*, *Unreturned Spa Robe & Towel Loss Report*, *InBody Assessment Conversion to PT Packages*, and *Medula / International Health Tourism Invoice Register*.

### 18.4 F&B POS, Kitchen KDS, Banquet, *Kasaba Market*, WMS & Cost Control Reports (`RPT-161` to `RPT-215`)
* **`RPT-161` Menu Engineering Matrix (*Kasavana & Smith Stars / Plowhorses / Puzzles / Dogs*):** Classifies every F&B menu item by Contribution Margin (`Selling Price - Live Recipe BOM Cost`) vs Sales Volume Popularity.
* **`RPT-162` Actual vs Theoretical (`AvT`) Food & Beverage Cost (`SMM`) Reconciliation:** Compares `Opening Inventory + Purchases - Closing Inventory - Staff Meals = Actual SMM` against `POS Sold Items × Nested Recipe BOM + Modifier Multipliers = Theoretical SMM`, isolating unexplained variance by ingredient and kitchen station.
* **`RPT-163` Open-Buffet Per-PAX Consumption, Pan Replenishment & Leftover Waste Report:** Tracks total grams/cost produced per buffet service, cost per adult/child cover, safe leftover transformation to staff cafeteria, and plate/pan waste (`g / cover`).
* **`RPT-164` Butchery (*Kasaphane*) Carcass Yield & Market-Value Cost Allocation Report:** Compares actual butcher cut weights (`Tenderloin, Entrecôte, Mince, Bone, Trim`) against standard breed yield benchmarks and calculates net value-added savings vs buying pre-portioned meat.
* **`RPT-165` POS Void, Post-Print Cancellation, Complimentary (*İkram*) & `NO_SALE` Drawer Forensic Log (`M16`):** Correlates cashier/waiter voids, line discounts, and `NO_SALE` drawer opens with KDS fire timestamps and ONVIF CCTV bookmarks.
* **`RPT-166` Kitchen KDS Pacing, Prep-Time SLA & 86'd Item Availability Report:** Measures average ticket prep times per station (`Grill, Cold, Pastry, Bar`), percentage of tables where courses arrived together, and revenue lost to out-of-stock (`86'd`) dishes.
* **`RPT-167` Buffet Hostess Board-Entitlement vs Walk-In Extra Meal Capture Report:** Audits total in-house `BB/HB/FB` entitlements against actual buffet turnstile taps, no-show meals, and paid walk-in covers.
* **`RPT-168` *Kasaba Market* & Deli Variable-Weight Scale Sales, Margin & Shrinkage Report:** Tracks supermarket SKU velocity, butcher/deli scale barcode accuracy, apartment delivery SLA (`<=30m`), and FEFO expiry markdowns.
* **`RPT-169` MICE & Banquet Event Profitability (`BEO Actual vs Estimated Margin`):** Compares contracted BEO revenue (`Room Hire + DDP F&B + AV`) against actual banquet kitchen food cost, casual labor hours, and energy usage.
* **`RPT-170` 3-Quote Purchasing Compliance, NPV Payment-Term Savings & Supplier Price Drift (`M13`):** Audits all purchase orders for 3-quote compliance, emergency single-source overrides, and price deviations vs market indices.
* **`RPT-171` Blind Receiving (*Kör Mal Kabul*) Discrepancy & HACCP Cold-Chain Rejection Log:** Lists supplier deliveries where physical dock weight/count differed from the PO/e-İrsaliye or where truck/product temperature failed ISO 22000 thresholds.
* **`RPT-172` FEFO Lot Expiry Horizon (`7 / 14 / 30 Days`) & Slow-Moving / Dead Stock Report:** Alerts Chefs and Cost Control to lots approaching expiration so they can be prioritized in daily specials before spoiling.
* **`RPT-173`..`RPT-215` Additional POS, WMS & Cost Control Reports:** Includes *Modifier BOM Impact Report (`EXTRA` vs `NO`)*, *Villa BBQ Kit Profitability*, *In-Room Dining Corridor Tray Retrieval SLA*, *Patisserie Custom Cake Production Schedule*, *Beverage Draft Flow-Meter vs POS Variance*, *72-Hour Witness Sample (*Şahit Numune*) Custody Log*, and *Staff Cafeteria Per-Capita Meal Cost*.

### 18.5 Housekeeping, Engineering SCADA, HR/Payroll, Security, Finance & ESG Reports (`RPT-216` to `RPT-255`)
* **`RPT-216` Cuma/Pazar 450-Unit Mass Turnover Velocity & Maid Credit Productivity Report:** Tracks average cleaning minutes per unit class, inspection pass rate on first check, and Friday/Sunday `16:00` check-in readiness SLA %.
* **`RPT-217` Continuous DND (`24h / 48h`) Welfare Check & Door Photo Compliance Audit:** Verifies that every DND room had a timestamped `14:00` proof photo and that all `>=48h` rooms received a dual-custody welfare check.
* **`RPT-218` UHF-RFID Laundry Cycle Aging, Wash Loss & External Laundry Vendor Reconciliation:** Tracks linen stock in circulation, items exceeding `120 wash cycles`, and overdue pieces at external laundries.
* **`RPT-219` Apartment *Daire Demirbaş* Missing/Damaged Inventory & Security Deposit Deduction Log.**
* **`RPT-220` Geothermal Wellfield Extraction-to-Reinjection Mass Balance (*Law 5686*) & PHE Fouling ($R_f$) Log.**
* **`RPT-221` Ministry of Health Pool Water Chemistry (`ORP/pH/Free & Bound Cl`) & *Legionella* Thermal Shock Log.**
* **`RPT-222` Smart Room KNX/BMS Pre-Heating Accuracy & Vacant-Unit Energy Savings Report.**
* **`RPT-223` 4857 Labor Law Overtime (`270h Cap`), 11-Hour Inter-Shift Rest & Sunday/UBGT Holiday Audit.**
* **`RPT-224` Staff Certification, *Hijyen Belgesi*, Lifeguard & Foreign Work Permit (*Çalışma İzni*) Expiry Radar.**
* **`RPT-225` Monthly Turkish Payroll (*Bordro*), SGK *Muhtasar*, BES & *Maaş Haczi* FIFO Deduction Summary.**
* **`RPT-226` USALI 12th Revised Edition Departmental & Undistributed Operating Statement (`Summary P&L`).**
* **`RPT-227` Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı — THP*) Official Trial Balance (*Mizan*) & *Yevmiye Defteri*.**
* **`RPT-228` TGA *Turizm Payı* (`Binde 7.5`) & Municipal *Konaklama Vergisi* (`2%`) Statutory Tax Working Paper.**
* **`RPT-229` Bank POS Valor (*Valör*) Cash-Flow Forecast & Commission Over-Deduction Claim Report.**
* **`RPT-230` *Kapalı Sokaklar* Commercial Tenant Wristband Clearing & *Ciro Kirası* Settlement Statement.**
* **`RPT-231` Law No. 5651 Guest Wi-Fi DHCP/NAT Session & TÜBİTAK Time-Stamped WORM Integrity Report.**
* **`RPT-232` NFC Guard Tour Patrol Completion, Missed-Checkpoint & Man-Down Incident Report.**
* **`RPT-233` Seismic / Fire Emergency RFID Mustering Roll-Call & ADA Priority Extraction Drill Report.**
* **`RPT-234` Mandatory GSTC Stage-3 Carbon (`Scope 1, 2, 3 kg CO2e / Guest-Night`), Water & *Sıfır Atık / MoTAT* ESG Dossier.**
* **`RPT-235`..`RPT-255` Channel Manager, Parity, Multi-Property & AI Performance Reports:** Includes *OTA Commission Reconciliation Savings*, *Rate Parity Undercut Incident Log*, *Google Hotel Ads ROAS*, *Tour Operator Allotment Pickup vs Release*, *Inter-Property ClubPoints Due-To/Due-From Settlement*, and *AI Frontier Model (`M01–M20`) Forecast Accuracy & Accepted-Proposal ROI Ledger*.


---

## 19. Complete Database Schema Directory Across All 16 Bounded Contexts (138 PostgreSQL 17 OLTP Tables + 15 ClickHouse OLAP Tables)
*Detailed SQL DDL provided across [`research002`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research002_operations_bi_engine.md) through [`research027`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md)*

### 19.1 Bounded Context 1: Governance, Constant Panel, AST Rules, RBAC & Audit (`gov_*`)
1. `gov_constant_panel_parameters` — Versioned operational/tax/financial constants with hard min/max bounds (`Rule 2`).
2. `gov_ast_rule_definitions` — Non-Turing-complete JSON AST rule trees with SHA-256 integrity hashes (`Rule 1`).
3. `gov_maker_checker_proposals` — Pending L3/L4 approvals for sensitive overrides, rules, and soft-delete restores.
4. `gov_rbac_roles_permissions` — 4-Tier hierarchical roles (`L1–L4`) + departmental ABAC attribute scopes.
5. `gov_immutable_audit_trail` — Hash-chained before/after JSONB audit log with ONVIF CCTV bookmark pointers.
6. `gov_temporal_cushion_periods` — Quarterly soft-close (`SOFT_CLOSE_VOUCHER`) and yearly hard-close Merkle seals (`Rule 12`).
7. `gov_iso_dof_capa_records` — ISO 9001/14001/22000/45001/50001 corrective/preventive actions (`DÖF`) & 5W1H root causes.

### 19.2 Bounded Context 2: Master Identity, KVKK Crypto-Shredding & Collaboration (`iam_*` / `collab_*`)
8. `iam_master_identities` — Single Golden Record per human/company (`guest`, `owner`, `patient`, `staff`, `vendor`, `prospect`).
9. `iam_subject_encryption_keys` — Per-subject AES-256 PII encryption keys for KVKK Art. 7 crypto-shredding (`Rule 3-ter`).
10. `iam_household_relationships` — Explicit `SPOUSE`, `PARENT_CHILD`, `SHARED_PHONE_FAMILY`, `GUARDIAN` links (`P2-I02`).
11. `iam_kvkk_iys_consents` — Granular consent ledger (`KVKK_EXPLICIT`, `HEALTH_DATA_ART6`, `IYS_SMS`, `IYS_WHATSAPP`, `IYS_EMAIL`).
12. `collab_entity_threads` — Contextual `@mention` threads anchored to any `OperationalEntityRef`.
13. `collab_shift_handover_logs` — Immutable *Vardiya Devir Defteri* with mandatory incoming-shift counter-signature.

### 19.3 Bounded Context 3: Hybrid Inventory Tensor, Lock-Off DAG, PMS & CRS (`inv_*` / `pms_*` / `crs_*`)
14. `inv_physical_units` — Physical rooms, apartments (`1+1, 2+1, 3+1`), and forest villas with coordinates & sub-meter IDs.
15. `inv_lockoff_dag_edges` — Directed Acyclic Graph mapping composite parent units to lock-off child units + soundproof doors.
16. `inv_unit_allocations` — GiST-indexed (`btree_gist`) allocation ledger with `coexist_key` for lock-off sibling shadows (`P2-A01`).
17. `inv_category_day_ledger` — Category-level daily sold/held counters preventing unassigned booking over-allocation (`P2-A02`).
18. `pms_reservations` — Master booking header (Transient, Timeshare Owner, Rental Pool, RCI, Tour Op, MICE).
19. `pms_reservation_companions` — Per-person occupant rows with exact birth date (`fn_age_completed_months`), TCKN, and split-stay dates.
20. `pms_kbs_transmission_outbox` — Transactional outbox for Jandarma/EGM instant identity reporting with backoff retry.
21. `pms_wristband_credentials` — MIFARE DESFire EV3 UIDs, diversified key versions, age tiers, and TRY spending limits.
22. `crs_distribution_channels` — OTA, GDS, Metasearch, and B2B Tour Operator channel configs & circuit-breaker thresholds.
23. `crs_channel_rate_mappings` — Derived rate formulas, promotion stacking ceilings, and hard net-ADR floors.
24. `crs_ota_virtual_cards` — Expedia/Booking VCC vault tokens, activation windows, exact balance, and `NET/GROSS` mode.
25. `crs_modification_quarantine_queue` — Inbound OTA stay-shortening modifications violating MinLOS/FPLOS hurdles.
26. `crs_ota_commission_reconciliation` — Monthly OTA commission dispute ledger (No-Shows, Invalid Cards, Shortened Stays).
27. `crs_tour_operator_allotments` — Contracted B2B *Kontenjan*, release days (*Opsiyon*), and EB1/EB2/EB3 tiers.
28. `crs_vacation_rental_fee_splits` — Airbnb/Vrbo cleaning fee isolation from Timeshare Rental Pool splits.
29. `crs_omnichannel_guest_messages` — Unified Booking.com, Airbnb, WhatsApp, and Webchat messaging inbox.

### 19.4 Bounded Context 4: Multi-Window Folios, Cashiering, AR & Dual-Ledger FinOps (`fin_*`)
30. `fin_folios` — Up to 8 routing windows per stay (`Master`, `Incidental`, `Spa`, `Companion`, `OTA_VCC_Confidential`).
31. `fin_folio_ routing_rules` — Automated transaction-code routing across windows, corporate AR, or group masters.
32. `fin_folio_postings` — Append-only (`Rule 3-bis`) financial transaction ledger with locked historical TCMB FX rates.
33. `fin_three_ledger_snapshots` — Daily Night Audit reconciliation of `Guest Ledger`, `Deposit Ledger`, and `City Ledger`.
34. `fin_city_ledger_accounts` — B2B Travel Agency and Corporate AR accounts with credit limits and aging buckets.
35. `fin_cashier_shifts` — Blind cash drops, multi-currency vault counts, and over/short variance records.
36. `fin_gib_einvoice_outbox` — GİB *e-Fatura*, *e-Arşiv*, *e-Adisyon*, and *e-İrsaliye* UBL-TR 2.1 XML queue (`TICARI` 8-day tracker).
37. `fin_usali_thp_gl_entries` — Dual-mapped USALI 12th Ed. departmental schedules + Turkish Uniform Chart of Accounts (`THP`).
38. `fin_bank_pos_valor_settlements` — Credit card terminal slip valor dates, installment commissions, and bank reconciliation.
39. `fin_chargeback_defense_dossiers` — Compiled 3DS + MRZ/NFC + KBS + Door-Lock evidence bundles.
40. `fin_commercial_tenant_leases` — *Kapalı Sokaklar* leased shop contracts, sub-meters, and monthly *Ciro Kirası* clearing.

### 19.5 Bounded Context 5: Deeded Timeshare (*Devremülk*), ClubPoints, HOA (*Aidat*) & Legal (`ts_*`)
41. `ts_fractional_deeds` — 4D inventory registry (`Block × Apartment × Week 1..52 × Ownership Fraction`) & *Tapu* metadata.
42. `ts_sales_tours_opc_leads` — Marketing tour check-ins, OPC promoter attribution, gift vouchers, and table timers.
43. `ts_contracts_6502` — Timeshare sales contracts with hard 14-day *Cayma Hakkı* zero-payment lock (`P2-F01`).
44. `ts_preconstruction_escrow` — Off-plan TKHK Art. 51 *Bina Tamamlama Sigortası* and 36-month delivery tracking.
45. `ts_promissory_notes_senet` — *Nama Yazılı Senet* (`is_nama_yazili = TRUE`) physical barcode, maturity, and *Protesto* state.
46. `ts_owner_annual_elections` — Annual usage choices (`Occupy`, `Split-Week 3+4`, `ClubPoints`, `Rental Pool`, `RCI/II`).
47. `ts_clubpoints_ledger` — Minting, banking, borrowing, redemption, and IFRS 15 deferred revenue valuation.
48. `ts_rental_pool_consignments` — Consigned owner weeks, transient occupancy, cleaning/OTA deductions, and net payouts.
49. `ts_rci_ii_spacebank_deposits` — External exchange deposits, Trading Power (`TPU`), and inbound exchange bookings.
50. `ts_hoa_aidat_assessments` — Annual KMK maintenance fee + Reserve Fund assessments and stay sub-meter utility bills.
51. `ts_hoa_late_penalties` — Statutory KMK Art. 20 `5%/month` simple-interest late penalties capped at principal (`P2-F03`).
52. `ts_legal_icra_dossiers` — Defaulted *Aidat* and *Senet* enforcement files and UYAP `.udf` export logs.
53. `ts_secondary_resale_listings` — Verified owner resale marketplace listings and 15-day ROFR (*Önalım Hakkı*) workflows.
54. `ts_kmk_general_assembly_votes` — Annual HOA resolution voting enforcing the 5% (`1/20`) / 40% KMK Art. 31 proxy cap.
55. `ts_sales_commissions_clawbacks` — Tiered Liner/TO/OPC commissions, 14-day holdbacks, and default clawbacks.

### 19.6 Bounded Context 6: Ashvin Medical SPA, FTR Clinic, *Aile Banyoları* & Balneotherapy (`spa_*`)
56. `spa_treatment_catalog` — Massages, balneotherapy, peloid mud wraps, and FTR clinical sessions with 4D resource requirements.
57. `spa_4d_appointments` — Conflict-free `Therapist × Room × Equipment × Guest` bookings + 15m sanitization buffers.
58. `spa_ftr_clinical_emr` — Physician/Physiotherapist assessments, 2D/3D body pain maps, ICD-10 codes, and VAS/ROM scores.
59. `spa_thermal_cure_prescriptions` — Multi-day *Termal Kür* protocols with contraindication locks and 45m rest intervals.
60. `spa_aile_banyosu_suites` — 28 private family thermal suites with PLC hydro-cycle state machine (`Drain/Sanitize/Fill`).
61. `spa_smart_locker_allocations` — Gender-segregated turnstile headcount and anti-clustering locker assignments.
62. `spa_peloid_mud_batches` — Thermal mud maturation, pasteurization temperature logs, and single-use traceability.
63. `spa_local_memberships` — Bolu resident wellness memberships, biometric anti-passback, freeze days, and punch cards.
64. `spa_therapist_commissions` — 5-tier service performance, specific-request bonuses, and retail home-care commissions.

### 19.7 Bounded Context 7: F&B POS, Kitchen KDS, Banquet, *Kasaba Market* & WMS (`pos_*` / `wms_*`)
65. `pos_outlets_floorplans` — Restaurants, cafes, pool bars, and *Kasaba Market* with table layouts and GMP-3 terminal IDs.
66. `pos_checks_headers` — Guest checks with seat numbers, course states, e-Adisyon UUIDs, and split-check provenance.
67. `pos_check_line_items` — Ordered dishes with forced/optional modifiers (`NO/LIGHT/EXTRA/ON_SIDE`) and allergen flags.
68. `pos_kds_station_tickets` — Backward-paced kitchen prep tickets, fire timestamps, and expo bump logs.
69. `pos_buffet_eink_batches` — Open-buffet GN pan replenishment cycles, 4-color E-Ink tag payloads, and leftover yields.
70. `pos_witness_samples_72h` — Mandatory ISO 22000 150g 72-hour *Şahit Numune* jar barcodes and core temperature logs.
71. `pos_mice_function_spaces` — Divisible ballroom DAG (`Salon A+B+C`), acoustic locks, and 2D/3D seating layouts.
72. `pos_mice_beo_versions` — Redline-versioned Banquet Event Orders and DDP package revenue unbundling rules.
73. `wms_depots_locations` — Main warehouse, cold rooms, kitchen sub-depots, spa back-bar, and consignment stores.
74. `wms_sku_master` — Inventory items with base/purchase/recipe units, allergen tags, and cold-chain thresholds.
75. `wms_fefo_inventory_lots` — Batch/lot ledger sorted by expiry date (`FEFO`) with FIFO/WAC cost layers.
76. `wms_purchase_requisitions_rfqs` — Purchase requests and 3-quote supplier e-bidding NPV comparisons.
77. `wms_blind_receiving_grns` — Blind dock weight/count receipts and Bluetooth probe HACCP temperature gates.
78. `wms_nested_recipe_boms` — 4-level nested recipes (`Dish <- Sauce <- Stock <- Raw SKU`) with yield loss percentages.
79. `wms_butchery_carcass_yields` — *Kasaphane* carcass breakdown tests with Market-Value Coefficient cost allocation.
80. `wms_monthly_smm_reconciliations` — Actual vs Theoretical (`AvT`) food cost variance matrices.

### 19.8 Bounded Context 8: Housekeeping, Engineering SCADA, HR/Payroll, Security, GX & AI (`ops_*` / `hr_*` / `gx_*` / `ai_*`)
81. `ops_hk_turnover_tasks` — Cuma/Pazar 450-unit cleaning assignments, maid credits, and `14:00` DND proof photos.
82. `ops_hk_dnd_welfare_escalations` — 24h/48h continuous DND tracking and dual-custody security welfare check logs.
83. `ops_hk_pest_control_holds` — Biocide treatment logs enforcing a 4-hour `PEST_CONTROL_VENTILATION_HOLD` check-in block.
84. `ops_uhf_rfid_laundry_items` — Individual linen EPC tags tracking wash counts (`<=120`) and external laundry custody.
85. `ops_apartment_demirbas_manifests` — 68-item apartment furnishing checklists and missing/damage deposit charges.
86. `ops_scada_geothermal_telemetry` — Extraction/reinjection wellhead pressure/flow/temp and PHE fouling resistance $R_f$.
87. `ops_pool_chemistry_logs` — Live ORP/pH/Cl telemetry + 3x/day manual photometer cross-checks + *Legionella* shocks.
88. `ops_cmms_work_orders` — Reactive maintenance tickets, preventive PPM schedules, and technical spare-part deductions.
89. `ops_esg_gstc_sustainability_ledger` — Daily Scope 1/2/3 carbon, water intensity, and 8-stream *Sıfır Atık / MoTAT* waste logs.
90. `hr_employees_certifications` — Staff master, SGK status, *Hijyen/Cankurtaran* expiry dates, and foreign work permits.
91. `hr_shifts_pdks_biometrics` — 4857-compliant shift rosters (11h rest, 45h/wk, 270h OT cap) and turnstile attendance.
92. `hr_turkish_payroll_bordro` — Monthly Gross/Net payroll runs, BES, *Maaş Haczi* FIFO queues, and *Kıdem/İhbar* accruals.
93. `gx_miniclub_custody_logs` — Cryptographic dual-RFID Child + Guardian drop-off/pick-up verification records.
94. `gx_macera_parki_waivers_ppe` — Adventure park digital waivers, scale weight checks, and PPE/ATV usage-hour lockouts.
95. `gx_revir_infirmary_incidents` — Clinical incident logs, 24h thermal wristband holds, and GI outbreak triggers (`>=2 in 12h`).
96. `gx_security_patrols_contractors` — NFC guard tour checkpoints, Man-Down alarms, and *6331 İSG* contractor permits.
97. `gx_5651_wifi_worm_logs` — Guest/staff DHCP/NAT logs sealed daily with TÜBİTAK Kamu SM RFC 3161 timestamps.
98. `ai_action_proposals` & `ai_recommendations` — Quarantined AI Copilot (`T01–T45`) and Frontier Model (`M01–M20`) outputs.
99. `mp_intercompany_clearing_ledger` & `api_webhook_subscriptions` — Multi-property ClubPoints clearing & 65 signed webhooks.
100. **Plus 15 ClickHouse OLAP Star-Schema Tables (`dim_*` & `fact_*`, including `fact_godview_state_1m`)** for `<50ms` analytical queries and God View Flight-Recorder replay.

---

## 20. Master Mathematical, Thermodynamic, Financial & Legal Formula Reference

1. **Three-Ledger Night-Audit Conservation Identity:**
   $$\Delta \text{Guest Ledger}_t + \Delta \text{Deposit Ledger}_t + \Delta \text{City Ledger}_t \equiv \sum \text{Posted Debits}_t - \sum \text{Posted Credits}_t$$
2. **Exact Calendar-Month Child Age Bracket Evaluation (`P2-D01`):**
   $$\text{Age}_{\text{months}}(d_{\text{birth}}, d_{\text{eval}}) = 12(Y_e - Y_b) + (M_e - M_b) - \mathbb{I}(D_e < D_b)$$
3. **Turkish Tour Operator Compound Early-Booking & Free-Night Stack:**
   $$\text{Rate}_{\text{net}} = \max\left(\text{Floor}_{\text{RoomClass}}, \; \text{Rate}_{\text{Base}} \times \text{Mult}_{\text{Occ}} \times \frac{N_{\text{paid}}}{N_{\text{stayed}}} \times (1 - d_{\text{EB}}) \times (1 - d_{\text{Geo}})\right)$$
4. **3-Quote Procurement Net Present Value (`NPV`) Normalization:**
   $$\text{NPV}(\text{Quote}_i) = \frac{\text{Price}_{\text{Nominal}, i}}{\left(1 + \frac{r_{\text{annual}}}{365}\right)^{\Delta t_{\text{credit days}, i}}}$$
5. **Butchery (*Kasaphane*) Market-Value Coefficient Cost Allocation:**
   $$\text{UnitCost}_k = \text{TotalCarcassCost} \times \frac{w_k \cdot P_{\text{market}, k}}{\sum_{j=1}^{m} w_j \cdot P_{\text{market}, j}} \div w_k$$
6. **Geothermal Plate Heat-Exchanger ($\text{PHE}$) Fouling Resistance ($R_f$):**
   $$R_f(t) = \frac{1}{U_{\text{actual}}(t)} - \frac{1}{U_{\text{clean}}} = \frac{A \cdot \Delta T_{\text{LMTD}}(t)}{\dot{Q}(t)} - \frac{1}{U_{\text{clean}}}, \quad \Delta T_{\text{LMTD}} = \frac{\Delta T_1 - \Delta T_2}{\ln(\Delta T_1 / \Delta T_2)}$$
7. **Turkish KMK Art. 20 *Aidat* Late Penalty with Statutory Principal Cap (`P2-F03`):**
   $$\text{Penalty}(t) = \min\left(\text{Principal}_{\text{unpaid}}, \; \text{Principal}_{\text{unpaid}} \times 0.05 \times \frac{\text{DaysLate}(t)}{30}\right)$$
8. **KMK Art. 31 Annual General Assembly Proxy Cap:**
   $$\text{MaxVotes}_{\text{Proxy}}(p) = \begin{cases} \min\left(\lfloor 0.05 \times N_{\text{TotalShares}} \rfloor, \; V_{\text{delegated}}(p)\right) & \text{if } N_{\text{TotalShares}} > 40 \\ \min\left(\lfloor 0.40 \times N_{\text{UnitShares}} \rfloor, \; V_{\text{delegated}}(p)\right) & \text{for co-owners of a single unit} \end{cases}$$

---

## 21. Phase-2 & Phase-3 Red-Team S0/S1 Verification Matrix (98 Findings Closed)
*Detailed in [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md)*

| Finding ID | Severity | Vulnerability / Edge Case Discovered by Opus 5.5 Red-Team | Architectural Fix Enforced in Panoptesh |
| :--- | :--- | :--- | :--- |
| **`P2-A01`** | **S0** | Lock-off sibling bookings (`2+1` and `1+0` on parent `3+1`) blocked each other in GiST constraint | Added `coexist_key` (`'DIRECT'` vs `'CHILD_SHADOW'`) with `WITH <>` in PostgreSQL GiST exclusion constraint; verified on PG 17.11. |
| **`P2-A02`** | **S0** | Unassigned category reservations (`physical_unit_id IS NULL`) bypassed GiST unit overlap check | Added atomic `inv_category_day_ledger` with `CHECK (sold_count + held_count <= physical_capacity + overbook_allowance)`. |
| **`P2-C01`** | **S0** | Offline POS wristband spending could exceed family limit if two terminals were offline simultaneously | Divided family credit between Online Ledger and bounded DESFire EV3 cryptographically signed offline purse counter (`max 750 TRY`). |
| **`P2-D01`** | **S0** | `DAYS_BETWEEN / 365.2425` miscalculated child age as `6.998` on their exact 7th birthday | Replaced float division with exact integer calendar-month function `fn_age_completed_months(dob, eval_date)`. |
| **`P2-D02`** | **S0** | Re-opening a closed folio window risked altering historical VAT/Konaklama Vergisi declarations | Enforced append-only `fin_folio_postings` (`Rule 3-bis`); adjustments post-invoice require a linked GİB *İade / Fiyat Farkı e-Fatura*. |
| **`P2-F01`** | **S0** | Taking down-payments or *Senet* notes during the 14-day *Cayma Hakkı* period violates TKHK Art. 50 | Added `trg_enforce_6502_cooling_off_zero_payment` blocking any Cash/CC/Senet entry until `contract_date + 14 days` expires. |
| **`P2-F02`** | **S0** | *Emre Yazılı Senet* (order promissory notes) taken from consumers are legally void under TKHK Art. 4/5 | Enforced `is_nama_yazili = TRUE` check constraint and mandatory `"NAMA YAZILIDIR - CİRO EDİLEMEZ"` print watermark. |
| **`P2-F03`** | **S1** | Compounding 5%/month *Aidat* late penalties violated KMK Art. 20 & Supreme Court caps | Enforced simple daily pro-rata calculation strictly capped at 100% of unpaid principal (`cap = principal`). |
| **`P2-H01`** | **S0** | Soft-delete (`Rule 3`) conflicted with GİB VUK 219 financial immutability and KVKK Art. 7 erasure | Split into `Rule 3` (Operational Soft-Delete), `Rule 3-bis` (Financial Append-Only Reversal), and `Rule 3-ter` (KVKK Per-Subject Key Crypto-Shredding). |
| **`P2-I01`** | **S1** | Legacy ElektraWeb guest record (`TCKN 56983838198`) fails official Turkish ID checksum | Added `fn_tckn_is_valid(tckn)` gate; invalid legacy IDs quarantine into `TCKN_INVALID_LEGACY` for receptionist re-scan at check-in. |
| **`P2-I02`** | **S1** | Legacy ElektraWeb guests (`Utku Kapoğlu` & `Uğur Utku Kapoğlu`) share `+905545734846` | Prevented blind phone-based auto-merge; classified shared-phone distinct names/DOBs as `HOUSEHOLD_LINKED`. |
| **`P2-J05`** | **S0** | AI Copilot SQL/tool calls could leak guest PII (TCKN, phone, medical notes) into LLM context | Created isolated `ai_copilot_ro` PostgreSQL role + `security_barrier` views (`ai_ro_*`) + regex/checksum output redaction filter. |

---

## 22. Complete Index of Deep-Dive Specification Files in `llm-notes/`

1. [`llm-notes/handoff.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/handoff.md) — Master Session Handoff, Architecture Guardrails & Progress Ledger
2. [`llm-notes/elektra_guests.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/elektra_guests.md) — Legacy ElektraWeb Sample Guest Records & Migration Edge Cases
3. [`llm-notes/research001.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research001.md) — Executive Vision, Hybrid Hospitality/Timeshare Problem Statement & Initial Architecture
4. [`llm-notes/research002_operations_bi_engine.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research002_operations_bi_engine.md) — L4 AST Rule Engine, Constant Panel, 4-Tier RBAC, Soft-Delete Engine, ISO/DÖF & BI
5. [`llm-notes/research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research003_god_view_collaboration_bi.md) — God View Command Center, Master Identity, Financial Gate Forwarder, Temporal Cushions & KBS
6. [`llm-notes/research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md) — Sales Pricing Proposals, Universal Board Matrix, Consignment Upsell & Multi-Depot WMS/FEFO
7. [`llm-notes/research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md) — Ashvin Medical SPA 4D Solver, *Aile Banyoları* Hydro-Engine, DESFire EV3 Wristbands & POS BOM Depletion
8. [`llm-notes/research006_crs_frontoffice_folio_engine.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_crs_frontoffice_folio_engine.md) — Hybrid Inventory Tensor, Lock-Off DAG, 2-Way OTA CRS, Child-Bracket AST & 8-Window FX Folios
9. [`llm-notes/research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md) — Timeshare Sales Tour CRM, 14-Day *Cayma Hakkı* Vault, *Senet/İcra* Engine, 4857 Workforce & Migration
10. [`llm-notes/research008_opus_redteam_phase2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md) — Claude Opus 5.5 Phase-2 Adversarial Red-Team Report (98 Findings, PG 17.11 Verified Fixes & Chaos Matrix)
11. [`llm-notes/research009_competitor_matrix_turkish_global_pms.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md) — Exhaustive Turkish & Global PMS Teardown (ElektraWeb, Sedna, Opera Cloud, Mews) & 125 Core PMS Reports
12. [`llm-notes/research010_competitor_timeshare_hoa_resale_club.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) — Exhaustive Timeshare, Vacation Club, RCI/II, KMK HOA, Sub-Metering & Secondary Resale Teardown
13. [`llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md) — MICE Divisible Function Space Diary, BEO Versioning, DDP Unbundling & Turkish Tour Operator Contracting
14. [`llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md) — 3-Quote NPV e-Bidding, Blind Receiving, HACCP Gate, Butchery Carcass Yield & Monthly SMM Reconciliation
15. [`llm-notes/research013_guest_experience_crm_iot_bms_concierge.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md) — 8-Stage Omnichannel Guest Journey, Mini Club Dual-RFID Custody, *Macera Parkı*, *Revir* & Smart Room KNX/BMS
16. [`llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md) — AI RMS Open Pricing, FPLOS, Rate Shopper, *Daire Demirbaş*, UHF-RFID Laundry & Leased Shop Clearinghouse
17. [`llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md) — Self-Service Lobby Kiosks, Apple/Google Wallet Keys, FIAS IP-PBX, Call Center CTI & Direct Booking Engine
18. [`llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md) — Complete Medical SPA & Balneotherapy Teardown (TAC, Zenoti, SpaSoft), FTR Body Map, Smart Lockers & 32 Spa Reports
19. [`llm-notes/research017_accounting_finops_treasury_budget_usali.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research017_accounting_finops_treasury_budget_usali.md) — USALI 12th Ed. + Turkish THP Dual-Ledger, Bank POS Valor Reconciliation, Chargeback Dossiers & TGA *Turizm Payı*
20. [`llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md) — NFC Guard Patrols (Man-Down), *6331 İSG* Contractor Gate, CCTV Bookmarking, Buggy Dispatch & GSTC Stage-3 ESG
21. [`llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md) — Global Keyboard Shortcuts, Tape Chart Visual Grammar & Application Screen Catalog
22. [`llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md) — Table-Service POS, Modifier BOM Multipliers, `1/N` Check Split, Backward KDS, E-Ink Buffet Tags & *Kasaba Market*
23. [`llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) — Predictive Housekeeping, 48h DND Welfare, Geothermal SCADA ($R_f$), Pool ORP/pH Interlocks & Turkish Payroll (*Bordro*)
24. [`llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md) — Law No. 5651 TÜBİTAK Time-Stamped WORM Wi-Fi Logs, Smart TV IPTV Credential Wipe & Offline Edge Cluster
25. [`llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md) — Seismic/Fire RFID Mustering, Off-Plan 6502 Pre-Paid Timeshare Insurance, Coinless Arcade & Excursion Bus *Kumanya* Sync
26. [`llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md) — Channel Manager, OTA VCC Dual-Window Isolation, Stacking Firewall, Hurdle Quarantine, Airbnb & Paximum B2B XML
27. [`llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md) — 18-Widget God View Flight-Recorder, 45 Zero-PII Copilot Tools (`T01–T45`), 20 Frontier Models (`M01–M20`) & ClickHouse OLAP
28. [`llm-notes/research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md) — Guest & Timeshare Owner Mobile Super-App (`APP-01..12`), Self-Service Wristband Kiosk (`KIOSK-01..04`) & Smart TV (`IPTV-01..05`)
29. [`llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md) — Multi-Property Holding Consolidation, Inter-Company ClubPoints Clearinghouse, 4 Industry Blueprints, 65 Webhooks & Hardware HAL
30. [`llm-notes/research_erp_fiscal.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_erp_fiscal.md), [`llm-notes/research_timeshare.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_timeshare.md) & [`llm-notes/research_redteam_critique.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_redteam_critique.md) — Foundational Turkish Fiscal ERP, Deeded Timeshare & Phase-1 Red-Team Studies


---

## 23. Complete End-to-End Operational State Machines & Edge-Case Playbooks (35 Core Workflows)

### 23.1 Front Office, Hybrid Inventory & Folio Edge-Case Workflows (`WF-01` to `WF-10`)
1. **`WF-01` Lock-Off Parent-Child Dynamic Split & Re-Merge (`3+1 <-> 2+1 + 1+0`):**
   * **Trigger:** Guest books `2+1 Apartment` when standalone `2+1` units are 100% sold out, but a Lock-Off `3+1 Parent Villa` is vacant.
   * **State Machine:**
     1. CRS evaluates `LockOffSplitScore`: verifies `Rate(2+1) + E[Prob(1+0 sells) × Rate(1+0)] - SplitHousekeepingCost >= ShadowPrice(3+1)`.
     2. Inserts `DIRECT` allocation on Child `2+1` and `CHILD_SHADOW` (`coexist_key = 'CHILD_SHADOW'`) on Parent `3+1` (`P2-A01`).
     3. Automatically spawns a **Housekeeping & Bellboy Inter-Connecting Door Lock Task** (`DEADBOLT_ENGAGED_AND_SEALED` with dual-sensor magnetic contact verification) before check-in.
     4. Splits KNX/M-Bus HVAC and utility sub-meters so `2+1` and `1+0` circuits are metered and controlled independently.
     5. Upon departure of both child units, once both children reach `INSPECTED` status and inter-connecting door is unlocked, Parent `3+1` automatically returns to whole-unit sellable inventory.
2. **`WF-02` Companion Staggered Check-In / Early Partial Departure (`Split-Stay Family`):**
   * **Trigger:** Father checks in on Friday `15:00`, left on Monday `08:00` for work in Ankara, returns Thursday `20:00`, while Mother + 2 Children stay Friday-to-Friday.
   * **State Machine:**
     1. Each occupant row in `pms_reservation_companions` carries independent `actual_checkin_at`, `actual_checkout_at`, and `kbs_status`.
     2. When Father departs Monday `08:00`, Front Desk clicks `[Partial Check-Out Companion]` on Father's row $\rightarrow$ transmits immediate **KBS Departure XML** for Father's TCKN only, deactivates Father's wristband until Thursday, and recalculates Tuesday–Wednesday Half-Board meal entitlements (`1 Adult + 2 Children` instead of `2 Adults + 2 Children`).
3. **`WF-03` Undeclared Child / Age-Bracket Discrepancy at Check-In (`P2-D01`):**
   * **Trigger:** Reservation booked via OTA as `2 Adults + 1 Child (Age 5 — Free)`, but MRZ/NFC scan of `T.C. Kimlik Kartı` at reception shows `fn_age_completed_months(dob, checkin_date) = 86 months` (`7 years, 2 months` — inside the `7–12 Years 50% Surcharge Bracket`).
   * **State Machine:**
     1. Check-in screen flashes `AGE_BRACKET_MISMATCH_DETECTED` modal comparing booked age (`5y`) vs legal birth date (`7y 2m`).
     2. L4 AST Pricing Engine automatically computes exact daily board + extra-bed delta (`e.g., +1,450 TRY/night × 4 nights = +5,800 TRY`).
     3. Routes the surcharge to `Window 2: Guest Personal Folio` (never touching `Window 1: OTA VCC Master`), prints updated Registration Card, and logs recovered revenue to `RPT-027`.
4. **`WF-04` Inbound OTA Stay-Shortening Hurdle Loophole Quarantine (`Saturday Night Loophole`):**
   * **Trigger:** Guest books Thursday–Sunday (3 nights) on Booking.com to satisfy a 3-night weekend MinLOS hurdle and receive a 15% multi-night discount, then sends an OTA XML modification 24 hours later shortening the stay to Saturday night only (1 night).
   * **State Machine:**
     1. Inbound OTA webhook interceptor evaluates modified stay against original booking date's `FPLOS` hurdle string and discount eligibility.
     2. Detects `HURDLE_BYPASS_SHORTENING`; accepts the inventory release for Thursday/Friday nights so those nights can be resold, but places the reservation rate in `HURDLE_VIOLATION_MODIFICATION_QUEUE` and recalculates the Saturday night rate to Peak Single-Night BAR (or applies the contracted early-cancellation penalty).
5. **`WF-05` Multi-Currency Folio FX Lock & Split-Tender Checkout (`TRY + EUR Cash + Foreign Visa`):**
   * **Trigger:** Guest with a `EUR`-priced room rate + `TRY`-priced spa/restaurant extras pays at checkout with `500 EUR` physical cash + a German Visa card for the remainder.
   * **State Machine:**
     1. Every nightly room charge locks the official TCMB `15:30` *Döviz Satış* rate on the night of posting (`fin_folio_postings.locked_fx_rate`).
     2. At checkout, `500 EUR` cash is recorded in the Cashier Shift EUR Vault and credited against the folio at the current day's reception FX buying rate, generating an automatic `FX Realized Gain/Loss (646/656)` journal line for any delta between nightly posting FX and settlement FX.
     3. Remaining balance is charged via 3DS/EMV terminal and reconciled to `0.00 TRY` before generating the UBL-TR 2.1 *e-Arşiv* invoice.
6. **`WF-06` Post-Invoice Rebate / Allowance on a Closed Folio (`Rule 3-bis`):**
   * **Trigger:** Two days after checkout (after *e-Fatura* has been transmitted to GİB), a corporate client disputes a 3,500 TRY meeting room AV charge.
   * **State Machine:**
     1. Direct mutation or soft-delete of the historical folio posting is **strictly blocked** by PostgreSQL trigger (`ERR_FINANCIAL_LEDGER_IMMUTABLE`).
     2. Finance opens a **Credit Note / Allowance Proposal (`İade / Fiyat Farkı`)** referencing the original folio posting UUID.
     3. Upon L3 approval, the system either tracks the corporate customer's incoming *İade e-Faturası* or issues an outbound GİB credit e-Arşiv voucher, posting an offsetting reversal entry in the current open accounting period (or `SOFT_CLOSE_VOUCHER` delta layer if the prior quarter is soft-closed).
7. **`WF-07` Night Audit 20-Step Zero-Downtime Atomic Rollover (`02:00 AM`):**
   * **Trigger:** Night Auditor initiates `FO-10` after `18:00 / 21:00 / 23:00` AI pre-flight sweeps (`M20`) have cleared anomalies.
   * **State Machine:**
     1. Verifies zero open non-24h POS checks, zero pending arrivals (marking remaining as `NO_SHOW` and firing automated VCC no-show charges), and 100% KBS transmission parity.
     2. Acquires logical business-date transition lock while allowing 24h outlets (Room Service / Lobby Bar) to continue ringing sales tagged with `business_date = D+1`.
     3. Posts idempotent Room + Board + Package + Tax splits (`unique(reservation_id, business_date, charge_type)`), runs the Three-Ledger Conservation assertion (`0.00 TRY` variance), seals the daily SHA-256 Merkle root, and advances `current_business_date`.
8. **`WF-08` Lost Wristband Instant Freeze & Seamless Balance/Key Transfer (`<250ms`):**
   * **Trigger:** Parent taps `[Freeze Child Wristband]` on `APP-03` (or calls Reception) because their 10-year-old dropped their wristband in the wave pool.
   * **State Machine:**
     1. Immediately adds the lost wristband's `desfire_uid` to the Redis + Edge-Terminal Blacklist (`<250ms` propagation to all POS terminals and arcade readers) so anyone finding the band gets `ERR_CARD_BLACKLISTED_LOST` at the market or game center.
     2. When the family stops by Reception or a Lobby Kiosk, a replacement band is encoded with a rotated key version (`key_ver + 1`); all remaining spending allowances, Mini Club guardian links, and Salto/Assa Abloy apartment door permissions transfer atomically to the new band.
9. **`WF-09` Overbooking Prevention & Emergency Guest Relocation (`Walk Protocol`):**
   * **Trigger:** Unexpected emergency plumbing failure forces a `2+1` apartment into `OUT_OF_ORDER (OOO)` on a 100% sold-out Saturday.
   * **State Machine:**
     1. System first attempts a **DAG Lock-Off Split** or **Complimentary Upgrade** to a vacant `3+1` or `Forest Villa`.
     2. If 100% of physical units across the campus are occupied, `FO-09` ranks incoming arrivals to protect Timeshare Owners, VIPs, families with children, and FTR patients from ever being walked, and calculates the statutory relocation package for the selected transient booking.
10. **`WF-10` Automated Chargeback (`Ters İbraz`) Evidence Dossier Compilation:**
    * **Trigger:** Acquiring bank notifies Finance of a `Fraud / Cardholder Not Present` or `Services Not Rendered` dispute on a past stay.
    * **State Machine:**
      1. `FIN-04` queries the immutable audit vault by `reservation_id` and `payment_transaction_id`.
      2. Within 60 seconds, generates a watermarked PDF containing: (a) 3DS / EMV chip cryptogram certificate, (b) NFC/MRZ passport/TCKN scan checksum, (c) Jandarma KBS check-in/out police confirmation receipt, (d) wet-ink/vector signed Registration Card, (e) Salto/Assa Abloy door lock entry timestamps, and (f) itemized e-Arşiv invoice.

---

### 23.2 Deeded Timeshare (*Devremülk*), HOA (*Aidat*), Sales Floor & Legal Workflows (`WF-11` to `WF-20`)
11. **`WF-11` Law No. 6502 Sales Contract & 14-Day *Cayma Hakkı* Zero-Payment Lock (`P2-F01`):**
    * **Trigger:** Prospect family signs a *Devremülk / Devre Tatil* purchase contract at the Narven Sales Center on `Day 0`.
    * **State Machine:**
      1. System prints the statutory 12-pt bold *Ön Bilgilendirme Formu* and captures the buyer's handwritten *"Okudum, bir nüshasını elden teslim aldım"* scan.
      2. Contract enters `COOLING_OFF_14_DAY_LOCK` (`unlock_at = contract_signed_date + 14 calendar days`).
      3. PostgreSQL trigger `trg_enforce_6502_cooling_off_zero_payment` **hard-blocks** Cashiering, POS, Virtual POS, and the *Senet* Vault from recording any down payment, deposit, credit card charge, or promissory note for this contract during Days 0–14 (`ERR_6502_CAYMA_ZERO_PAYMENT_VIOLATION`).
      4. On `Day 15 00:01`, if no withdrawal notice was logged, the contract transitions to `ACTIVE_COLLECTIBLE`, fires the automated 3DS down-payment link, activates the *Nama Yazılı Senet* schedule, and releases the initial 25% sales commission pool.
12. **`WF-12` *Nama Yazılı Senet* Lifecycle, Bank Collection & Notary *Protesto* Escalation (`P2-F02`):**
    * **Trigger:** Monthly promissory note installment approaches maturity date $M$.
    * **State Machine:**
      1. At $M - 15\text{d}$, $M - 3\text{d}$, and $M$, automated İYS-compliant WhatsApp/SMS reminders (`M04`) are sent with a 1-click 3DS/EFT payment link.
      2. When paid, the physical *Senet* barcode is scanned out of the vault (`PAID_RETURNED_TO_BUYER`) and pro-rata sales commissions are unlocked.
      3. If unpaid at $M + 2\text{ business days}$, `TS-07` flags the note for **Notary Non-Payment Protest (*Ödememe Protestosu*)** or transfers the file to `TS-12` Legal *İcra* Workbench, placing an immediate reservation/RCI lock on the deed.
13. **`WF-13` Owner Annual Election & 90-Day Rental Pool / ClubPoints Banking Cutoff:**
    * **Trigger:** 90 days prior to the start of an owner's deeded week (`T - 90d`).
    * **State Machine:**
      1. Owner receives push/WhatsApp notification opening `APP-10` Election Wizard (`Occupy`, `Split-Week 3+4`, `Convert to ClubPoints`, `Consign to Rental Pool`, `Deposit to RCI/II`).
      2. First, the system verifies `aidat_arrears_try == 0.00` and `overdue_senet_count == 0`.
      3. If the owner chooses **Rental Pool Consignment**, the 7 nights are immediately released into the transient Hotel/OTA CRS inventory, and once the week concludes, `Net Payout = Gross Room Rev - OTA Comm - Turnover Cleaning - Narven Split` is credited to the owner's wallet (or offset against next year's *Aidat*).
14. **`WF-14` Stay-Based Utility Sub-Metering (`kWh / m³`) Check-In to Check-Out Delta Billing:**
    * **Trigger:** Timeshare owner checks into Apartment `B4-108` on Friday `16:00` and checks out the following Friday `11:00`.
    * **State Machine:**
      1. Upon check-in wrist-key encoding, `panoptesh-hald` polls the apartment's KNX/M-Bus electricity (`kWh`), cold water (`m³`), hot water (`m³`), and thermal heating (`kcal/MWh`) sub-meters, recording a signed baseline snapshot (`meter_start`).
      2. Upon check-out, a final snapshot (`meter_end`) is captured; the exact delta (`meter_end - meter_start`) is multiplied by the KMK-approved unit cost tariff (with zero illegal reseller markup) and posted to the owner's exit folio alongside check-in/out meter register proof.
15. **`WF-15` KMK Annual General Assembly (*Kat Malikleri Kurulu*) Proxy Cap Validation (`5% / 40%`):**
    * **Trigger:** A proxy representative attempts to upload 450 signed owner powers-of-attorney (*Vekaletname*) out of 7,200 total shares (`6.25%`) at the annual HOA meeting.
    * **State Machine:**
      1. `TS-14` evaluates KMK Art. 31: since total shares $> 40$, a single proxy holder cannot represent more than **5% (`1/20 = 360 shares`)** of total votes (or **40%** when representing co-owners of a single independent unit).
      2. The first 360 valid proxies are accepted (`ACTIVE_VOTING_PROXY`), and proxies `#361–#450` are automatically rejected with `ERR_KMK_ART31_PROXY_CAP_EXCEEDED`, alerting the donor owners via SMS so they can vote digitally in person or designate an alternate proxy.
16. **`WF-16` Secondary Resale (*İkinci El Devir*) & 15-Day Right of First Refusal (`ROFR`):**
    * **Trigger:** An existing owner lists their Red-Season `2+1` Week 28 deed on the Official Narven Resale Marketplace for `420,000 TRY` and a buyer accepts.
    * **State Machine:**
      1. Listing enters a 15-day **Right of First Refusal (`ROFR / Önalım Hakkı`)** review queue (`TS-13`).
      2. L4 AI Valuation Model compares `420,000 TRY` against current primary sales floor price (`780,000 TRY`); since the discount exceeds threshold, it recommends **Exercising ROFR Buyback** so Narven acquires the week for inventory rather than letting low-priced secondary sales cannibalize the sales floor.
      3. If ROFR is waived, escrow settles: unpaid *Aidat* is deducted from seller proceeds, *Tapu* transfer is logged, and future reservations/points transfer atomically to the new owner.

---

### 23.3 Ashvin Medical SPA, FTR Clinic, F&B POS, WMS, Engineering & Safety Workflows (`WF-21` to `WF-35`)
17. **`WF-21` *Aile Banyoları* (Private Family Thermal Suites) Automated Hydro-Turnaround Cycle:**
    * **Trigger:** Family finishes their 90-minute private thermal suite session and taps out at the suite corridor reader (or reaches `T = 90m`).
    * **State Machine:**
      1. `OCCUPIED` $\rightarrow$ `GRACE_15M` (if still inside; past `T+15m`, automatic pro-rata 30-min overstay charge posts to folio) $\rightarrow$ `DRAINING_6M` (PLC opens motorized quick-drain valve).
      2. `SANITIZING_15M` (Attendant receives mobile alert, enters suite, scans inner-tub NFC tag, applies biocide disinfectant, and logs completion).
      3. `FILLING_12M` (PLC mixes $68^\circ\text{C}$ geothermal mineral water + cold spring water to the next family's pre-selected $38.0^\circ\text{C}$ temperature from `APP-05`, verifying level sensor before switching suite to `READY_FOR_GUEST`).
18. **`WF-22` FTR Clinical Contraindication Gate & *Revir* Syncope Thermal Lockout:**
    * **Trigger:** Guest visits the on-site Infirmary (*Revir*) after feeling dizzy in the sauna, or records `BP = 175/105 mmHg` during FTR intake.
    * **State Machine:**
      1. Nurse/Physician logs clinical reading in `GX-04` / `SPA-03`.
      2. System immediately broadcasts `MEDICAL_THERMAL_CONTRAINDICATION_HOLD` to the guest's wristband.
      3. For the next 24 hours (or until Physician clearance), if the guest taps their wristband at the High-Temp Thermal Pool or Sauna turnstile, the gate stays locked (`AMBER_MEDICAL_HOLD: Please visit Spa Physician Desk`), while still allowing access to their apartment, restaurants, and low-temperature relaxation lounges.
19. **`WF-23` POS Allergen Hard-Stop & Nested Recipe BOM FEFO Depletion:**
    * **Trigger:** Waiter rings a *Kuzu İncik* or *Baklava* for `Seat 3` whose wristband carries a `SEVERE_TREE_NUT / GLUTEN` allergy flag.
    * **State Machine:**
      1. Before the order can be sent to KDS, `POS-02` traverses the 4-level nested recipe BOM (`Dish -> Sauce -> Sub-Recipe -> Raw Ingredient SKUs`) and checks all 14 EU/Turkish allergen flags.
      2. Detects `PISTACHIO / WHEAT_GLUTEN` in sub-recipe $\rightarrow$ blocks order submission with a flashing red modal (`CRITICAL ALLERGY CONFLICT: Guest has severe Nut/Gluten allergy`) requiring either dish change or Chef-approved allergen-free prep override.
      3. Upon KDS `FIRE`, exact ingredient quantities (adjusted by `NO=0x / LIGHT=0.5x / EXTRA=1.5x` modifiers) are depleted from the kitchen sub-depot's oldest non-expired lots (`FEFO`).
20. **`WF-24` Blind Receiving (*Kör Mal Kabul*), Cold-Chain HACCP Gate & 3-Way e-Fatura Match:**
    * **Trigger:** Refrigerated meat truck arrives at the Narven Main Receiving Dock at `06:30 AM`.
    * **State Machine:**
      1. Receiving clerk opens `WMS-03` on the rugged tablet: the screen lists *Dana Bonfile* and *Kuzu Pirzola* **with ordered kg quantities masked (`*** kg`)**.
      2. Clerk inserts Bluetooth core temperature probe: if reading is `> 4.0°C` (e.g., `7.8°C`), the system **hard-blocks acceptance (`HACCP_COLD_CHAIN_REJECTED`)**, demands a rejection photo, and auto-generates a Vendor Quality Non-Conformance notice.
      3. If temperature passes (`2.1°C`), the crate is placed on the connected floor scale (`148.40 kg`), printing FEFO lot barcodes; when the supplier's GİB *e-Fatura* arrives, `WMS-08` verifies that `Invoice Qty (148.40 kg) == Scale GRN Qty (148.40 kg)` and `Invoice Price <= PO Contract Price`.
21. **`WF-25` Cuma/Pazar 450-Unit Mass Turnover, Pest-Hold & 48-Hour DND Welfare Protocol:**
    * **Trigger:** Friday `11:00 AM` mass timeshare departure + `16:00 PM` mass arrival across 450 apartments, with 3 apartments treated for pest control and 2 stayover rooms showing continuous DND since Wednesday.
    * **State Machine:**
      1. `M05` AI Dispatcher assigns apartments to maids dynamically as guests tap out at the gate or drop keys, re-sorting queues whenever an incoming family registers early arrival at the Main Gate ANPR camera.
      2. The 3 pest-sprayed apartments are locked in `PEST_CONTROL_VENTILATION_HOLD` (`4h00m` countdown timer); Front Desk cannot check a family in until the timer expires and the inspector logs post-ventilation clearance.
      3. The 2 stayover rooms hitting `48h continuous DND` trigger a mandatory **Dual-Custody Security + Duty Manager Welfare Check (`OPS-03`)** to verify guest safety.
22. **`WF-26` Geothermal Plate Heat-Exchanger ($\text{PHE}$) Fouling ($R_f$) & Automated Acid CIP Scheduling:**
    * **Trigger:** `M06` SCADA telemetry detects $\Delta T_{\text{LMTD}}$ rising and thermal heat-transfer coefficient $U_{\text{actual}}$ dropping across Heat Exchanger `#2`, pushing fouling resistance $R_f$ toward the scaling threshold.
    * **State Machine:**
      1. Before guests ever experience lukewarm tap or pool water, `OPS-06` predicts the exact date $R_f$ will breach threshold (e.g., 9 days out).
      2. Automatically schedules a **Closed-Loop Acid CIP (Clean-in-Place) Descaling Work Order** for Tuesday `02:00–05:00 AM` (lowest campus thermal load), switches thermal load seamlessly to standby Heat Exchanger `#3`, and deducts descaling chemicals from the Technical Store.
23. **`WF-27` Pool Bio-Chemical Interlock (`ORP / pH / Cl`) & *Legionella* Governance:**
    * **Trigger:** Peak Bayram afternoon bather load causes Men's Thermal Pool Free Chlorine to dip to `0.35 ppm` (below the `0.50 ppm` Ministry lower limit) or ORP to drop below `650 mV`.
    * **State Machine:**
      1. Prominent Dulcomarin dosing pump increases shock dosing while `OPS-07` alerts the Pool Technician for an immediate manual photometer verification within 15 minutes.
      2. If chemistry remains out of bounds after 15 minutes (or pH breaches `<6.5` / `>7.8`), `POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK` engages: the pool's RFID entry turnstiles lock to new entrants, IPTV/Super-App status changes to `TEMPORARY_HYGIENE_CYCLE_30M`, and re-opening requires a passed digital + manual photometer dual sign-off.
24. **`WF-28` Seismic / Fire Emergency Campus-Wide RFID Mustering & ADA Priority Extraction:**
    * **Trigger:** Bolu seismic accelerometer or fire alarm panel triggers a Campus Evacuation Alert (`F12`).
    * **State Machine:**
      1. All turnstiles and emergency exit doors immediately drop into **Fail-Safe Free-Egress Open Mode**.
      2. `OPS-12` / `GX-04` instantly generates the **Priority Life-Safety Extraction List**: every in-house wheelchair/ADA guest, high fall-risk senior (`Barthel/Morse`), FTR mobility patient, and infant, ordered by their **exact last-seen RFID zone or smart-room occupancy sensor**.
      3. Security & Emergency Wardens at the 8 outdoor Assembly Points (*Toplanma Alanları*) sweep evacuees with handheld UHF/NFC readers (`or Gate ANPR departures`), providing Fire Command with a real-time countdown of unaccounted-for guests.

---

## 24. Domain 15 & 16: Multi-Property Holding Consolidation, Open API / 65 Webhooks, Universal Hardware HAL, International Health Tourism (`KDV 13/l`), TİTCK Pharma Congresses & Pro Sports Camps
*Detailed in [`research027`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md), [`research028`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md), [`research029`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md)*

### 24.1 Multi-Property Holding Consolidation & Inter-Company ClubPoints Clearinghouse (`research027`)
* **4-Ring Federated Identity Privacy Model:** Shares life-safety/allergies (`Ring 0`) and hospitality preferences (`Ring 1`) across sister resorts while isolating per-legal-entity KVKK/İYS marketing consents (`Ring 2`) and strictly quarantining clinical/FTR health records (`Ring 3`).
* **Arm's-Length Inter-Company ClubPoints & Loyalty Clearinghouse (`KVK Art. 13` Transfer Pricing Safe-Harbor):**
  * When an owner of Property A (Narven Bolu) redeems ClubPoints at Property B (e.g., an urban Ashvin Clinic or coastal partner resort), the system computes:
    $$R_{\text{inter}}(t) = \max\left(C_{\text{floor}}, \; \alpha_{\text{occ}}(t) \times \text{BAR}_t\right)$$
  * Automatically posts mirror `Due-To / Due-From` (`136 / 336`) journal lines and settles net inter-company balances on the last day of each month via automated GİB *e-Fatura*.
* **Zero-Code `< 4-Hour` Property Launchpad & 4 Industry Blueprints:**
  * Pre-configured templates for **`BP-01` Thermal Health Town & Deeded Timeshare Hybrid**, **`BP-02` 5-Star Coastal Ultra All-Inclusive Resort**, **`BP-03` Standalone Medical Wellness & FTR Clinic**, and **`BP-04` Urban Business & MICE Congress Hotel**.
* **OHIP-Grade Open Integration Platform (40 REST/GraphQL Endpoints + 65 `HMAC-SHA256` Signed Webhooks) & Universal Edge Hardware Daemon (`panoptesh-hald`):**
  * Native certified drivers for Salto / Assa Abloy / Dormakaba / Häfele / Özdisan, GİB GMP-3 Fiscal POS (Ingenico, Beko, Hugin, Paygo), Desko / Regula / Thales passport scanners, Siemens KNX / Schneider GRMS / Prominent Pool / Grundfos SCADA, and Bizerba / Digi scales & Pricer 4-color E-Ink buffet tags.

### 24.2 TİTCK Medical/Pharma Congress Firewall, Weddings & Tour Operator Advance Amortization (`research028`)
* **Turkish Ministry of Health *TİTCK* & EFPIA/AİFD Pharmaceutical Congress Compliance Firewall:**
  * Manages PCO congress master blocks split across multiple pharma sponsor sub-blocks (`Pfizer`, `Novartis`, `Abdi İbrahim`, etc.).
  * **Hard-blocks** spouse/child companion charges (`Refakatçi Farkı`), room upgrades, minibar, alcohol, and non-scientific extras from ever posting to the Pharma Sponsor Master Folio (`Window 1`), isolating them onto the physician's personal folio (`Window 2`) so every sponsor *e-Fatura* passes Ministry of Health *TİTCK* audit with zero manual scrubbing.
* **End-to-End Turkish Wedding & Gala Lifecycle:**
  * Includes **Outdoor Lawn + Indoor Ballroom Weather Backup Dual-Hold (`B Planı Gölge Blokaj`)**, **Menu Tasting (*Menü Tadımı*) Recipe Lock**, **Dual-Custody Wedding Gold/Jewelry Safe Protocol (*Çift Anahtarlı Takı Kasası Muhafaza Tutanağı*)**, and *MESAM/MSG* music copyright tracking.
* **Turkish Tour Operator (`ETS / Jolly / Setur`) Winter Early-Booking Advance Amortization Engine (*EB Avans Mahsubu*) & Counter-Signed Stop-Sale Registry:**
  * Tracks multi-million TRY winter pre-payments advanced by tour operators and automatically deducts the contracted recoupment percentage (`e.g., 30%–50%`) from each summer stay invoice until the advance is amortized to `0.00 TRY`.

### 24.3 International Health Tourism (`KDV 13/l` 0% VAT), Ministry *USS / E-Nabız*, Geriatric Rehab & Pro Sports Camps (`research029`)
* **International Health Tourism Tax Exemption Gate (`KDV Kanunu Madde 13/l` 0% VAT & `KVK Madde 10/1-ğ` 80% Corporate Tax Deduction):**
  * Unlocks `0% KDV` (GİB Code `351`) on FTR/clinical packages only when all 4 statutory checks pass: (1) foreign passport/non-resident verification, (2) border entry stamp scan, (3) active Ministry *Uluslararası Sağlık Turizmi Yetki Belgesi*, and (4) strict invoice separation between **0% VAT Clinical Rehabilitation** vs **10% VAT Accommodation/F&B**.
  * Native HL7 FHIR / XML sync with Ministry of Health **USS / E-Nabız**, **SGK Medula FTR (`A/B/C/D` groups)**, and international insurance **`GOP` (Guarantee of Payment)** direct billing.
* **Geriatric Long-Stay Thermal Rehabilitation & Assisted Living:**
  * **Morse Fall Scale & Barthel ADL** room-assignment filter (barrier-free ground/elevator units), **e-MAR** medication & vital-sign pre-bath checks, BLE wristband fall/wander-guard alerts, and clinical diet restrictions (`Low-Sodium Hypertension / Diabetic / Pureed`) synced to KDS.
* **Bolu High-Altitude Pro Football & Basketball Pre-Season Camp Module:**
  * FIFA grass training pitch slot & turf agronomy scheduler (`mowing height 22–26mm`, irrigation, floodlights), **4x/Day Express Kit Laundry by Player Squad Number (`Forma/File #1–#99`)**, Club Nutritionist Custom Macro Buffet, Ice-Bath/Cryo team blocks, and exclusive team-floor elevator/corridor security lockdown.


---

## 25. Domain 17 & 18: Forest Villas, Equestrian & Wildlife Center, *e-Müstahsil* Artisanal Production, Pet Hotel (*Pati Kasabası*), State Grants (*DYS / E-TUYS*) & 7-Authority Inspection Simulator
*Detailed in [`research030`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md) & [`research031`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md)*

### 25.1 VIP Forest Villas, Butler (*Kâhya*) Pods, Fireplace Safety & Dedicated Buggy Fleet (`research030`)
* **Private Villa Thermal Pool & Fireplace (*Şömine*) Governance:**
  * Remote Butler pre-fill (`38.5°C` geothermal mineral fill at `T-3h`) and inter-stay sanitization.
  * **Creosote Chimney-Sweep Counter (`max_burns = 30`):** Tracks firewood bundle deliveries per villa, auto-scheduling a chimney sweep at 30 burns and hard-blocking firewood orders at 35 burns (`ERR_CHIMNEY_SWEEP_OVERDUE_FIRE_HAZARD`), backed by KNX `CO >= 25 ppm` fresh-air damper interlocks.
* **Dedicated Villa Electric Golf Carts:** Keyed strictly to adult (`>=18y`) driver-verified DESFire EV3 wristbands (`blocking child/teen wristbands from energizing the ignition relay!`) with nighttime speed governors (`15 km/h`) and campus geofencing.

### 25.2 Equestrian Center (*Atlı Spor Kulübü*), Wildlife Park & Equine Welfare Gatekeeper (`research030`)
* **Biological Asset Registry (`TMS 41 Canlı Varlıklar` — Horses, Ponies, Bolu Red Deer, Roe Deer):**
  * Tracks ISO microchips, temperament tiers, farrier/shoeing cycles (`42 days`), and veterinary vaccinations.
  * **Hard Equine Welfare Interlocks:** Blocks scheduling any horse/pony for `> 4 hours/day` or `> 2 continuous hours` without a mandatory **60-minute unsaddled rest block** (`ERR_EQUINE_WELFARE_REST_REQUIRED`), enforces rider-to-horse weight limits ($\le 20\%$ of body weight), and tracks daily oats/alfalfa feed rations + RFID guest carrot/apple feeding cup dispensers.

### 25.3 Farm-to-Table Villager Sourcing (*GİB e-Müstahsil Makbuzu*), Artisanal Workshops & Hobby Gardens (`research030`)
* **Native GİB *e-Müstahsil Makbuzu* Issuance at the Receiving Dock (`WMS-03`):**
  * Allows direct purchase of wild *Kanlıca* mushrooms, pinecones, buffalo milk, walnuts, and village eggs from non-VAT-registered Bolu villagers, automatically computing `2% / 4%` statutory *Gelir Vergisi Stopajı* (50% discounted if *Borsa Tescilli*), transmitting signed XML to GİB, and generating **Story QR Codes** for artisanal jars (*Kozalak Şurubu, Tarhana, Keş, Taş Fırın Ekmeği*) sold at *Kasaba Market*.
* **Timeshare Owner Hobby Gardens (*Üye Hobi Bahçeleri*):** Manages seasonal $15\text{ m}^2$ organic plot leases with monthly growth photos and courier harvest delivery.

### 25.4 On-Campus Pet Hotel (*Pati Kasabası*) & Pet-Friendly Villa Ozone Quarantine (`research030`)
* **Digital Veterinary Vaccination Gate:** Hard-blocks Pet Hotel check-in unless `rabies_vaccine_expiry >= checkout_date`, *Bordetella*, and internal/external parasite treatments are verified; provides live kennel webcam streaming in the Panoptesh Super-App (`APP-08`).
* **Strict Apartment Allergy Firewall:** Confines in-unit pets exclusively to designated ground-floor Pet-Friendly Villas and enforces a mandatory post-checkout **`PET_DANDER_OZONE_DEEP_CLEAN_HOLD`**.

### 25.5 Ministry of Trade Export Grants (*DYS / Karar 5448*), *E-TUYS Yatırım Teşvik* & 7-Authority Inspection Radar (`research031`)
* **Automated Ministry of Trade *DYS* Grant Dossier Harvester (`50%–70% Cash Grant Reimbursement`):**
  * Captures foreign digital ad spend, international trade fair booths, foreign health-tourism flight subsidies, and *GSTC/ISO* certification expenses, automatically linking invoices + bank SWIFT *Dekont* + foreign passport check-ins into a 1-click *KEP/DYS* submission package.
* **Ministry of Industry *E-TUYS Yatırım Teşvik Belgesi* (`KDV 13/d` Zero-VAT & `KVK 32/A` Reduced Corporate Tax):**
  * Links capital equipment POs directly to *E-TUYS Global Liste* quotas (`0% VAT`), enforces the statutory **5-Year Non-Disposal Asset Lock (*5 Yıl Satılamaz Şerhi*)**, and tracks *Yatırıma Katkı Tutarı* tax shields.
* **24/7 Continuous 7-Authority Ministry Inspection Readiness Simulator (*Denetim Hazırlık Radarı*):**
  * Continuously audits 65 statutory compliance indicators across the Ministries of Tourism, Health, Agriculture, Labor, Interior (Jandarma KBS/5651), Trade (6502), and Finance (GİB), generating a 1-click **"Inspector at the Gate"** signed PDF binder in `< 15 seconds`.

---

## 26. Role-by-Role Daily Operational Playbooks & Shift Checklists (20 Key Resort Roles)

| Role | Shift Start / Core Screen | Mandatory Daily Workflow & System Guardrails |
| :--- | :--- | :--- |
| **1. General Manager (`L3 GM`)** | `08:30` / `EXEC-01` God View | Reviews Manager Flash (`RPT-001`), scrubs God View Flight Recorder across last night's peak, approves pending Maker-Checker proposals (`EXEC-04`), reviews AI Frontier recommendations (`EXEC-05`), and checks 7-Authority Inspection Readiness (`EXEC-06`). |
| **2. Front Office Agent** | `07:00 / 15:00` / `FO-01, FO-03` | Processes pre-checked mobile arrivals, scans MRZ/NFC `T.C. Kimlik Kartı` (`fn_tckn_is_valid`), resolves any Child-Age discrepancy (`WF-03`), encodes DESFire EV3 family wristbands with child spend caps (`F7`), and monitors live KBS XML delivery (`FO-04`). |
| **3. Night Auditor** | `23:30` / `FO-10` | Reviews `23:00` AI pre-flight anomaly sweep (`M20`), resolves any open POS checks or pending no-shows, runs the 20-step atomic Night Audit rollover at `02:00`, verifies `0.00 TRY` Three-Ledger balance, and seals the daily Merkle root. |
| **4. Revenue & Distribution Mgr** | `09:00` / `CRS-01, CRS-06` | Reviews AI Open-Pricing & FPLOS hurdle recommendations, checks Thermal Competitor Rate Shopper (`CRS-07`), processes quarantined OTA stay-shortening modifications (`CRS-03`), and runs the `08:00` OTA VCC batch charger (`FO-07`). |
| **5. Timeshare Sales Closer (`TO`)** | `10:00` / `TS-02, TS-03` | Receives AI-matched family tour (`M09`), builds deed + *Nama Yazılı Senet* proposal within Constant Panel floor bounds, and hands signed contract to Contract Officer for mandatory 14-day *Cayma Hakkı* zero-payment vaulting (`TS-04`). |
| **6. Member Relations Specialist** | `09:00` / `TS-05, TS-08` | Conducts Day 2 & Day 7 welcome calls prioritized by AI Remorse Radar (`M03`), processes owner annual usage elections (`Use / Split 3+4 / ClubPoints / Rental Pool / RCI`), and verifies zero *Aidat* arrears. |
| **7. HOA / *Site Yönetimi* Mgr** | `09:00` / `TS-11, TS-14` | Monitors *Aidat* and stay-based `kWh / m³` utility sub-meter collections, manages KMK Art. 20 late-fee notices, and prepares KMK Annual General Assembly proxy verification (`5% / 40%` cap). |
| **8. Ashvin Spa & FTR Physician** | `08:30` / `SPA-02, SPA-03` | Conducts clinical intake & 2D/3D body-map pain scoring (`VAS/ROM`), checks vital-sign contraindications (`BP < 160/100`), prescribes 7/14/21-day *Termal Kür* protocols, and signs off International Health Tourism (`KDV 13/l`) medical dossiers. |
| **9. *Aile Banyosu* Attendant** | `08:00` / `SPA-04, SPA-10` | Monitors the 28 private family suites, enters immediately upon `DRAINING_6M` completion, taps inner-tub NFC tag, completes 15-min biocide sanitization, and verifies PLC thermal fill (`38°C`) for the next family. |
| **10. Executive Chef** | `06:30` / `WMS-05, POS-04, POS-14` | Reviews `M01` AI cover & buffet pan prep forecast, checks FEFO 7-day expiring lots (`RPT-172`), oversees *Kasaphane* carcass yield tests (`WMS-06`), and verifies 100% 72-hour *Şahit Numune* barcode logging (`POS-14`). |
| **11. Receiving & Cost Controller** | `06:00` / `WMS-03, WMS-08` | Executes Blind Receiving (*Kör Mal Kabul*) on dock scales with Bluetooth HACCP probe gates (`<=4°C / <=-18°C`), issues GİB *e-Müstahsil Makbuzu* for local villagers, and runs 3-way PO-GRN-eFatura matching. |
| **12. Restaurant Waiter / Hostess** | `07:00 / 18:00` / `POS-01..05` | Verifies board entitlements via wristband tap at buffet turnstile (`POS-05`), takes à-la-carte orders with forced modifiers and automatic wristband allergen cross-check (`POS-02`), and processes `1/N` split checks. |
| **13. Executive Housekeeper** | `08:00` / `OPS-01..05` | Orchestrates Cuma/Pazar 450-unit mass turnovers with `M05` dynamic maid dispatch, audits `14:00` DND proof photos and `48h` welfare escalations, oversees *Daire Demirbaş* checks, and monitors UHF-RFID laundry portal counts. |
| **14. Chief Engineer & SCADA Lead** | `08:00` / `OPS-06..09` | Monitors Geothermal wellhead extraction/reinjection mass balance (*Law 5686*), checks Plate Heat-Exchanger fouling resistance $R_f$ (`M06`), verifies 3x/day pool ORP/pH/Cl cross-checks, and manages winter snowplow zones. |
| **15. HR & Payroll Manager** | `08:30` / `OPS-10, OPS-11` | Audits biometric PDKS attendance against 4857 shift rules, monitors 60/30/15-day certificate & foreign permit expiry radar, and runs monthly *Bordro* with BES, *Maaş Haczi* FIFO queues, and Article 51 tip points. |
| **16. CFO & Chief Accountant** | `09:00` / `FIN-01..08` | Reviews Dual-Ledger USALI + Turkish THP daily journal postings, reconciles bank POS valor settlements (`FIN-03`), manages GİB e-Fatura/e-Defter queues, and prepares TGA *Turizm Payı* & *DYS / E-TUYS* incentive filings. |
| **17. MICE & Congress Manager** | `09:00` / `POS-11, POS-12` | Manages divisible ballroom diaries, enforces *TİTCK* pharmaceutical congress folio isolation (`Window 1 Sponsor` vs `Window 2 Doctor Personal`), and locks outdoor wedding indoor backup spaces (`B Planı`). |
| **18. Mini Club & *Macera* Lead** | `09:00` / `GX-02, GX-03` | Enforces dual-RFID Guardian + Child custody taps at Mini Club gates and verifies digital liability waivers + connected scale weight interlocks + PPE usage-hour caps at the Zipline/Adventure Park. |
| **19. Campus Security Chief** | `00:00 / 08:00` / `OPS-12, OPS-13` | Monitors 450-ha NFC guard tour patrols and Man-Down alarms, enforces *6331 İSG* contractor gate permits, manages Main Gate ANPR barriers, and leads Seismic/Fire RFID emergency mustering drills (`F12`). |
| **20. Villa Butler (*Kâhya*)** | `08:00` / `GX-01, APP-Pod` | Pre-heats assigned Forest Villas and private thermal plunge pools, manages firewood deliveries within the 30-burn chimney-sweep interlock, and responds to dedicated Villa Pod WhatsApp requests in `< 3 minutes`. |

---

## 27. Executive Master Capability Comparison: Panoptesh vs Turkish & Global Competitors

| Domain / Capability Cluster | ElektraWeb / Sedna | Oracle Opera Cloud | Mews / Apaleo | SPI / Viewpoint | TAC / Zenoti | Panoptesh Enterprise |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Hybrid Hotel + 4D Deeded *Devremülk* (`Blok×Daire×52W`) in Single DB** | Partial / Add-on | Via OVC Module | No | Timeshare Only | No | **Native Core (`GiST` + `coexist_key`)** |
| **2. Recursive DAG Lock-Off (`3+1 <-> 2+1 + 1+0`) + Sub-Meter Split** | Basic Virtual | Connecting Rooms | Virtual Space | Fixed Lock-Off | No | **Native DAG + KNX/M-Bus Split** |
| **3. Law 6502 14-Day *Cayma Hakkı* Zero-Payment Trigger & *Nama Yazılı Senet*** | Manual | No | No | US Escrow Only | No | **Hard DB Trigger (`P2-F01 / P2-F02`)** |
| **4. KMK Art. 20 *Aidat* Cap, Art. 31 `5%/40%` Proxy Vote & Stay `kWh/m³` Billing** | Basic Aidat | No | No | US HOA Only | No | **Native Turkish KMK + M-Bus Engine** |
| **5. 4D Medical SPA + FTR Body Map + *Aile Banyosu* PLC Hydro-Cycle** | Basic Spa | No | No | No | Strong Spa/EMR | **Native 4D Solver + PLC + *USS/Medula*** |
| **6. Offline/Online DESFire EV3 Family Wristband + Child Spend Sliders** | Basic RFID | Via Interface | No | No | Basic RFID | **Diversified AES-128 + `<250ms` Freeze** |
| **7. Table/Buffet POS + Modifier BOM + `1/N` Split + *Kasaba Market* Scales** | Basic POS | Simphony Separate | POS Basic | No | No | **Native POS + E-Ink + FEFO Depletion** |
| **8. 3-Quote NPV Bidding + Blind Receiving + HACCP Probe + *Kasaphane* Yield** | Standard Stock | Materials Ctrl | No | No | No | **Native Blind Dock + Probe + *e-Müstahsil*** |
| **9. Geothermal Wellfield SCADA ($R_f$ Fouling) + Pool ORP/pH Turnstile Lock** | No | No | No | No | No | **Native Modbus SCADA + Safety Lock** |
| **10. Turkish 4857 PDKS + Cert Gate + *Bordro* (*BES + Maaş Haczi FIFO*)** | Basic HR | No | No | No | Basic Comm | **Native 4857 + Cert Lock + *Bordro*** |
| **11. USALI 12th Ed. + Turkish THP Dual-Ledger + Bank Valor + *DYS/E-TUYS* Grants** | Turkish Accounting | USALI Back-Office | Basic Export | US GL Only | No | **Native Dual-Ledger + Valor + Grants** |
| **12. 18-Widget God View Flight-Recorder + 45 Zero-PII AI Tools + 20 AI Models** | Basic Dashboards | Basic BI | Basic BI | No | Analytics | **Native ClickHouse Time-Machine + AI** |


---

## 28. Domain 19 & 20: Workforce Lojman, Commuter Shuttles & *Zimmet* Gate, *Kapalı Sokaklar* Commercial Town Leasing (`VUK` Double-VAT Firewall) & Winter Ski Room (`ISO 11088 DIN` & Kartalkaya Roll-Call)
*Detailed in [`research034`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md), [`research035`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md), [`research036`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md)*

### 28.1 Employee Dormitories (*Personel Lojmanı*), Shift-Synced Shuttles & 6-Point *Zimmet* Exit Gate (`research034`)
* **Anti-Sleep-Clash Lojman Bed Solver (`SHIFT_SLEEP_CLASH_GUARD`):**
  * Manages 250+ staff dormitory beds across gender/executive/foreign-therapist wings, **hard-blocking** room assignments that mix `NIGHT_23_07` staff with `MORNING_07_15` staff in the same sleeping room, and automatically transmitting Law 1774 KBS employee housing notifications.
* **Shift-Synced Commuter Shuttle Optimizer (*Personel Servisi*):**
  * Compiles next-day bus passenger manifests at `14:00` directly from `OPS-10` shift rosters, right-sizing buses (`16 / 27 / 45 seats`), providing live bus GPS ETA on the Employee App during `-10°C` Bolu winters, logging boarding taps (`alerting Dept Heads at T-30m if a cook or receptionist missed the bus`), and reconciling monthly transport contractor *Hakediş* invoices against GPS-verified trips.
* **UHF-RFID Uniform Wardrobe & Mandatory 6-Point Termination Clearance Gate (*İşten Çıkış Zimmet Kapısı*):**
  * Tracks 1-for-1 soiled-for-clean uniform exchange via UHF-RFID chutes and **hard-blocks final severance/payroll release** until all 6 gates (`Wardrobe`, `IT/DESFire Badge`, `Salto Master Key`, `Lojman Bed`, `Cash Advance`, `HR Legal`) turn `GREEN`.

### 28.2 *Kapalı Sokaklar* Commercial Town Leasing, Concessionaires & VUK Double-VAT Firewall (`research035`)
* **Dual Settlement Architecture Preventing VUK Double-Taxation:**
  * **Model A (`Pass-Through Payment Clearing / Tahsilata Aracılık` for Independent Tenant VKNs):** When a guest taps their Narven wristband at a leased boutique or hairdresser inside *Kapalı Sokaklar*, the shop's own GMP-3 fiscal POS prints the tax receipt under the **Tenant's VKN**, while the guest's Narven Folio records a **`0% KDV` Pass-Through Clearing Line (`GL 329.90 Emanet Tahsilat`)**—ensuring VAT is never double-invoiced at hotel checkout!
  * **Model B (`Principal Revenue-Share / Hakediş` for Activity Concessionaires):** Narven invoices the guest (`20% KDV`) and generates a monthly reverse-charge *Hakediş* statement (`Gross Sales - Narven Share % - Staff Meals - Lojman Beds - Sub-Meter Utilities`).
* **Automated 5th-of-Month *Ciro Kirası* (Turnover Rent) Netting:**
  * Evaluates $\text{Rent}_m = \max(\text{BaseRent}_{\text{TÜFE}}, \sum \text{TierRate} \times \text{VerifiedTurnover}) + \text{CAM} + \text{ModbusSubMeters}$ and nets the invoice automatically against collected wristband clearing funds (`GL 329.90`).

### 28.3 Winter Ski & Snowboard Rental Room (*Kayak Odası*), ISO 11088 DIN Torque Calculator & Kartalkaya Shuttle Roll-Call (`research036`)
* **Deterministic ISO 11088 Skier Code (`A–P`) & DIN Binding Release ($Z$-Value) Solver:**
  * Intersects connected-scale **Weight (`kg`)**, **Height (`cm`)**, **Exact Age (`<=9y` or `>=50y` automatic 1-row step-down)**, **Skier Type (`I/II/III`)**, and **Boot Sole Length (`mm`)** to output the exact toe/heel DIN release torque (`0.75–12.0+`), requiring technician torque-test sign-off + digital indemnity waiver before printing the rental ticket, and **hard-blocking hotel Express Check-Out** if serialized ski gear remains unreturned (`ERR_UNRETURNED_SKI_EQUIPMENT_HOLD`).
* **Kartalkaya Mountain Ski Coach Outbound vs Return Safety Roll-Call (*Dağ Dönüş Yoklaması*) & *Après-Ski* Sync:**
  * Compares morning outbound bus wristband taps against `16:30 / 17:00` mountain return taps, flashing a red **`MISSING SKIER ON MOUNTAIN`** alert before the coach departs Kartalkaya; when the coach crosses the `T-20m` return GPS geofence, boosts apartment heating by `+1.5°C` and alerts the Lobby *Sahlep* & *Aile Banyosu* teams.

---

## 29. Complete Enterprise Constant Panel Parameter Catalog (80 Core Tunable Constants with Default Values & Hard Bounds)

All parameters below live in `gov_constant_panel_parameters` (`EXEC-02`), require L3/L4 Maker-Checker approval to modify, and never require code deployments:

| Constant Key | Domain | Default Value (Narven Bolu) | Hard Bounds (`Min .. Max`) | Statutory / Operational Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `TAX_VAT_ACCOMMODATION_PCT` | Fiscal | `10.00%` | `0.00% .. 25.00%` | Turkish VAT rate on room & board accommodation |
| `TAX_KONAKLAMA_VERGISI_PCT` | Fiscal | `2.00%` | `0.00% .. 10.00%` | Municipal Accommodation Tax (computed on ex-VAT base) |
| `TAX_VAT_FNB_STANDARD_PCT` | Fiscal | `10.00%` | `0.00% .. 25.00%` | Standard food & non-alcoholic beverage VAT |
| `TAX_VAT_ALCOHOL_RETAIL_SPA_PCT` | Fiscal | `20.00%` | `0.00% .. 30.00%` | Standard VAT for massage, retail, AV, and general services |
| `TAX_VAT_HEALTH_TOURISM_13L_PCT` | Fiscal | `0.00%` | `0.00% .. 0.00%` | KDV Art. 13/l exemption (`Code 351`) for qualified foreign FTR patients |
| `TAX_TGA_TURIZM_PAYI_PER_MILLE` | Fiscal | `7.50‰` (`0.0075`) | `0.00‰ .. 15.00‰` | TGA Tourism Share declaration rate on net operating turnover |
| `TAX_MUSTAHSIL_STOPAJ_PLANT_PCT` | Fiscal | `2.00%` (`1.00%` Borsa) | `0.00% .. 10.00%` | Income tax withholding on villager plant produce purchases |
| `TAX_MUSTAHSIL_STOPAJ_ANIMAL_PCT` | Fiscal | `4.00%` (`2.00%` Borsa) | `0.00% .. 10.00%` | Income tax withholding on villager milk/egg/animal purchases |
| `GIB_EFATURA_TICARI_REJECT_DAYS` | Fiscal | `8 days` | `7 .. 8 days` | Statutory TTK commercial e-Fatura rejection window |
| `FX_TCMB_MAX_SPREAD_TOLERANCE_PCT` | Treasury | `3.50%` | `0.50% .. 10.00%` | Max allowed deviation from TCMB daily FX rate at Front Desk |
| `FOLIO_HIGH_BALANCE_ALERT_TRY` | Front Office | `25,000 TRY` | `5,000 .. 250,000 TRY` | Triggers `RPT-008` high-balance credit review |
| `FOLIO_PREAUTH_COVERAGE_MIN_PCT` | Front Office | `110.00%` | `100.00% .. 150.00%` | Required CC pre-authorization coverage over projected folio |
| `CHILD_BRACKET_INFANT_MAX_MONTHS` | CRS / Pricing | `23 months` (`0–1.99y`) | `11 .. 35 months` | Infant free bracket evaluated via `fn_age_completed_months` |
| `CHILD_BRACKET_FREE_FIRST_MAX_MOS` | CRS / Pricing | `83 months` (`0–6.99y`) | `36 .. 143 months` | First child 100% free board/bed cutoff |
| `CHILD_BRACKET_HALF_MAX_MONTHS` | CRS / Pricing | `155 months` (`7–12.99y`) | `84 .. 191 months` | Junior child 50% discount bracket cutoff |
| `WRISTBAND_OFFLINE_PURSE_MAX_TRY` | Hardware/POS | `750 TRY` | `0 .. 2,500 TRY` | Max offline spending counter on DESFire EV3 before online sync (`P2-C01`) |
| `WRISTBAND_CHILD_DEFAULT_CAP_TRY` | Hardware/POS | `500 TRY / day` | `0 .. 5,000 TRY` | Default daily arcade/market cap for minor wristbands |
| `KBS_MAX_TRANSMISSION_DELAY_MIN` | Compliance | `15 minutes` | `1 .. 60 minutes` | Escalates red alert on `FO-04` if Jandarma KBS XML is unconfirmed |
| `TS_6502_CAYMA_COOLING_OFF_DAYS` | Timeshare | `14 days` | `14 .. 30 days` | Statutory Law 6502 cooling-off period (`0.00 TRY` collection lock `P2-F01`) |
| `TS_PRECON_MAX_DELIVERY_MONTHS` | Timeshare | `36 months` | `12 .. 36 months` | Statutory TKHK Art. 51 off-plan construction completion limit |
| `TS_SENET_PROTESTO_BUSINESS_DAYS` | Timeshare | `2 business days` | `2 .. 2 business days` | TTK statutory notary non-payment protest deadline after maturity |
| `TS_AIDAT_LATE_PENALTY_MONTHLY_PCT`| Timeshare/HOA | `5.00% / month` | `1.00% .. 5.00%` | Statutory KMK Art. 20 simple monthly late fee |
| `TS_AIDAT_LATE_PENALTY_MAX_CAP_PCT`| Timeshare/HOA | `100.00% of Principal` | `50.00% .. 100.00%` | Statutory principal cap on accrued *Aidat* late penalties (`P2-F03`) |
| `TS_KMK_PROXY_SINGLE_HOLDER_CAP` | Timeshare/HOA | `5.00%` (`1/20`) | `5.00% .. 5.00%` | Statutory KMK Art. 31 proxy cap when total shares `> 40` |
| `TS_ROFR_DECISION_WINDOW_DAYS` | Timeshare | `15 days` | `7 .. 30 days` | Developer Right of First Refusal window on secondary resales |
| `TS_BANKING_CUTOFF_DAYS_PRIOR` | Timeshare | `90 days` | `30 .. 180 days` | Deadline to convert fixed week to ClubPoints or Rental Pool |
| `SPA_AILE_BANYOSU_DRAIN_MINUTES` | Ashvin Spa | `6 minutes` | `4 .. 15 minutes` | PLC motorized drain duration for private family thermal suites |
| `SPA_AILE_BANYOSU_SANITIZE_MINS` | Ashvin Spa | `15 minutes` | `10 .. 30 minutes` | Mandatory attendant NFC biocide scrubbing window between families |
| `SPA_AILE_BANYOSU_FILL_MINUTES` | Ashvin Spa | `12 minutes` | `8 .. 20 minutes` | PLC geothermal + cold spring mixing fill duration |
| `SPA_AILE_BANYOSU_GRACE_MINUTES` | Ashvin Spa | `15 minutes` | `5 .. 30 minutes` | Grace period before automatic 30-min overstay charge posts |
| `SPA_CONTRAINDICATION_MAX_SBP` | Ashvin Spa | `160 mmHg` | `140 .. 180 mmHg` | Systolic BP threshold triggering high-temp thermal turnstile lock |
| `SPA_GENDER_SEPARATION_MAX_AGE_MOS`| Ashvin Spa | `72 months` (`6.00y`) | `60 .. 84 months` | Maximum child age permitted inside opposite-gender thermal wing |
| `POS_KDS_TICKET_AMBER_SLA_MINS` | F&B / KDS | `12 minutes` | `5 .. 25 minutes` | KDS ticket timer transition from Green to Amber |
| `POS_KDS_TICKET_RED_SLA_MINS` | F&B / KDS | `18 minutes` | `10 .. 35 minutes` | KDS ticket timer transition to Flashing Red + Expo alert |
| `POS_IRD_TRAY_RETRIEVAL_SLA_MINS` | F&B / IRD | `90 minutes` | `45 .. 180 minutes` | Timer to retrieve soiled room-service trays from apartment corridors |
| `WMS_HACCP_CHILLED_MAX_TEMP_C` | WMS / Food | `+4.0°C` | `+2.0°C .. +5.0°C` | Hard dock rejection ceiling for chilled meat/dairy deliveries |
| `WMS_HACCP_FROZEN_MAX_TEMP_C` | WMS / Food | `-18.0°C` | `-22.0°C .. -15.0°C` | Hard dock rejection ceiling for frozen deliveries |
| `WMS_BLAST_CHILL_MAX_DURATION_MIN` | Kitchen | `120 minutes` | `90 .. 120 minutes` | ISO 22000 time limit to chill cooked batches from `+65°C` to `<=+10°C` |
| `WMS_WITNESS_SAMPLE_RETENTION_HRS` | Kitchen | `72 hours` (`150g`) | `72 .. 168 hours` | Mandatory Ministry of Agriculture *Şahit Numune* retention period |
| `WMS_3WAY_MATCH_TOLERANCE_PCT` | Procurement | `±1.50%` | `0.00% .. 5.00%` | Allowed weight/price tolerance between PO, Blind GRN, and e-Fatura |
| `HK_DND_PHOTO_PROOF_DEADLINE` | Housekeeping | `14:00` | `12:00 .. 16:00` | Time by which attendants must log timestamped DND door photo |
| `HK_DND_WELFARE_CHECK_MAX_HOURS` | Housekeeping | `48 hours` (`24h` senior)| `24 .. 72 hours` | Continuous DND threshold triggering mandatory L2 Security welfare check |
| `HK_PEST_CONTROL_HOLD_HOURS` | Housekeeping | `4.0 hours` | `2.0 .. 24.0 hours` | Hard check-in lockout duration after biocide spraying |
| `HK_LINEN_RFID_MAX_WASH_CYCLES` | Laundry | `120 washes` | `80 .. 200 washes` | UHF-RFID linen retirement threshold |
| `SCADA_GEOTHERMAL_MIN_PRESS_BAR` | Engineering | `3.0 bar` | `2.2 .. 5.0 bar` | Anti-flashing $\text{CO}_2$ bubble-point pressure floor on extraction line |
| `SCADA_POOL_FREE_CL_MIN_MAX_PPM` | Engineering | `1.0 .. 3.0 ppm` (`0.5–1.5` thermal)| Statutory bounds | Triggers `POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK` if breached |
| `SCADA_POOL_PH_MIN_MAX` | Engineering | `6.50 .. 7.80` | `6.50 .. 7.80` | Ministry of Health pool pH bounds |
| `GRMS_VACANT_WINTER_SETBACK_TEMP_C`| Smart Room | `14.0°C` | `10.0°C .. 17.0°C` | Vacant apartment anti-freeze eco-mode temperature |
| `GRMS_PREHEAT_TARGET_TEMP_C` | Smart Room | `22.5°C` (`T-90m`) | `20.0°C .. 25.0°C` | Arrival pre-heating comfort target |
| `HR_4857_MIN_INTERSHIFT_REST_HRS` | HR / PDKS | `11.0 hours` | `11.0 .. 12.0 hours` | Mandatory uninterrupted rest between shifts |
| `HR_4857_MAX_ANNUAL_OVERTIME_HRS` | HR / PDKS | `270.0 hours` | `200.0 .. 270.0 hours` | Statutory Turkish Labor Law annual overtime ceiling |
| `VILLA_CHIMNEY_MAX_BURNS_SWEEP` | Forest Villas | `30 burns` (`lock at 35`)| `20 .. 50 burns` | Creosote fire-prevention chimney-sweep lockout counter |
| `EQUINE_MAX_DAILY_WORK_MINUTES` | Equestrian | `240 mins` (`120m` cont.)| `120 .. 240 mins` | Hard horse/pony welfare daily riding limit |


---

## 30. Domain 21: Call Center (`CRO`), Outbound Telemarketing, 3-Tier WhatsApp Quote Cards, PCI Pay-By-Link & *İYS* Firewall
*Detailed in [`research037`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md)*

* **`< 200ms` 5-Cohort SIP/WebRTC CTI Screen-Pop & Sticky Agent Routing:**
  * Resolves incoming caller ID before the first ring into: (1) `IN_HOUSE_GUEST` $\rightarrow$ Guest Relations Desk, (2) `TIMESHARE_OWNER` $\rightarrow$ *Üye İlişkileri* Desk (`TS-08`), (3) `ACTIVE_QUOTE_LEAD` $\rightarrow$ Sticky return to the exact CRO agent who built their quote, (4) `MEDICAL_FTR_LEAD` $\rightarrow$ Ashvin Patient Coordinator, or (5) `NEW_PROSPECT` $\rightarrow$ highest-RPC sales agent.
* **1-Click "Good / Better / Best" 3-Option Interactive WhatsApp Quote Card (*Teklif Kartı*) & Time-Bounded Option Holds (*Opsiyonlu Blokaj*):**
  * Sends a rich WhatsApp/Email quote card while still on the call displaying 3 room/board/thermal options, Turkish bank `3 / 6 / 9 Taksit` installment tables, a `4h / 24h / 48h` auto-expiring inventory hold (`with T-2h automated WhatsApp expiry reminder`), and a 1-tap **`[Pay Securely with 3D-Secure]`** button.
* **Zero-Voice-PAN PCI-DSS Level 1 Payment Capture (`3DS Link` + `DTMF IVR Tone Masking`):**
  * Prohibits agents from ever hearing or typing a guest's 16-digit PAN or CVV; supports live-monitored WhatsApp/SMS 3DS links or DTMF keypad entry (`masked as **** on audio recordings`).
* **Real-Time Turkish *İYS (İleti Yönetim Sistemi)* Outbound Dialer Firewall & Post-Call AI Rubric Coaching:**
  * Hard-blocks outbound campaign calls if `iys_voice_consent != 'ONAY'` or outside `09:00–20:00`, and scores local call transcripts against a 10-point sales rubric (child birth-date verification, board upsell, *Aile Banyosu* pitch, WhatsApp quote sent).

---

## 31. Domain 22: Conservative Family & Halal-Conscious Thermal Resort Engine (`TS OIC/SMIIC 9`, Sightline Airlocks & Ramadan *İftar/Sahur* Wave Solver)
*Detailed in [`research039`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md)*

* **Gender-Privacy Hardware Interlocks & Double-Door Sightline Airlocks (*Çift Kapılı Görüş Korumalı Giriş*):**
  * Women's Thermal Pool, Hammam, and Relaxation Wing entrances utilize PLC-interlocked double doors (`D1` and `D2`) where `D2` cannot unlock until `D1` is 100% closed, eliminating corridor sightline exposure (with fail-safe fire-alarm override).
  * **Women's Wing Male-Staff Lockout & Emergency Escort Protocol:** Turnstiles hard-block male staff badges during operating hours (`08:00–22:00`); daytime emergency maintenance requires triggering `WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL` (verifying `0` female guests via RFID zone count + mandatory Female Supervisor escort).
  * **Gender-Aware Apartment Housekeeping & Maintenance Dispatch:** Automatically assigns female room attendants and pre-scheduled maintenance windows when a reservation or owner profile carries `prefer_female_housekeeper = TRUE` or solo-female occupancy.
* **Ramadan (*Ramazan Ayı*) Astronomical *İmsakiye* Sync, 1,800-Cover Simultaneous *İftar* Wave Solver & Pre-Dawn *Sahur* Logistics:**
  * Syncs daily with the Diyanet Astronomical Prayer-Time API for Bolu (`Lat 40.73, Lon 31.60`) to shift meal periods and KDS backward-prep clocks minute-by-minute.
  * Solves the **Simultaneous 1,800-Cover *İftar* Zero-Minute Tolerance Problem** via pre-allocated family table maps (`T-4h`), cold *İftariyelik* platter staging (`T-30m`), heated zone soup-cart dispatch (`T-8m`), and staggered main-course KDS waves (`T+12m`), plus `03:15 AM` silent door-box *Sahur Kahvaltı Paketi* delivery and `İmsak - 75m` Sahur wake-up calls.
* ***TS OIC/SMIIC 1* Halal Food Supply Chain Gatekeeper & HalalBooking.com Attribute Sync:**
  * Enforces accredited Halal certificate expiry gates at `WMS-03` Blind Receiving and syncs privacy ratings directly to HalalBooking.com and GCC B2B channels.

---

## 32. Domain 23: Smart Campus IoT/BMS 8-State Thermodynamic Machine, 7-VLAN Network Segmentation, Per-Room `PPSK` Chromecast Isolation & Blizzard Edge DR
*Detailed in [`research022`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md) & [`research038`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md)*

* **8-State Smart Apartment GRMS (`KNX / BACnet / M-Bus`) Thermodynamic & Water Automation:**
  1. `WINTER_VACANT_ANTIFREEZE` (`14.0°C`, motorized domestic cold/hot water valves closed to prevent burst pipes in Bolu winter),
  2. `PRE_ARRIVAL_T90M_PREHEAT` (`M08` thermal inertia ramp to hit `22.5°C` at guest ETA),
  3. `MAIN_GATE_ANPR_ARRIVAL_BOOST` (opens water valves, triggers welcome lighting, heats to `22.5°C`),
  4. `IN_ROOM_OCCUPIED_COMFORT` (`19.0°C–25.0°C` guest control, DND inhibits outside corridor bell),
  5. `TEMPORARY_AWAY_AT_POOL_OR_BUFFET` (triggered when all family wristbands tap into Spa or Main Buffet $\rightarrow$ mild `-1.5°C` eco-setback),
  6. `BALCONY_WINDOW_OPEN_HOLD` (reed switch open `>120s` drops HVAC valve to `10.0°C` freeze guard),
  7. `FLOOD_LEAK_EMERGENCY_SHUTOFF` (moisture sensor shuts motorized water valves in `<2s` and alerts Engineering),
  8. `CHECKED_OUT_HK_VENTILATION_TO_VACANT`.
* **7-VLAN Network Segmentation, Per-Apartment `PPSK` mDNS Casting Isolation & Check-Out IPTV Credential Wipe:**
  * Segregates Guest, Congress, IPTV, POS/Fiscal PCI, SCADA/BMS OT, CCTV, and Staff VLANs; binds each apartment's Wi-Fi `PPSK` to its own Smart TV so `Room B3-204` can never see or cast to `Room B3-205`'s TV; and automatically wipes Netflix/YouTube credentials upon folio check-out.
* **Active-Passive Local Edge Cluster (`Patroni PG 17 + NATS + SQLite CRDT POS`) & 15-Minute Rolling "Blizzard Clipboard" Pack:**
  * Sustains 100% of campus operations at `<10ms` LAN latency during external fiber cuts, while pushing encrypted 15-minute rolling snapshots (In-House Manifest, Arrivals, Folio Balances, ADA Evacuation List) to UPS-backed reception tablets/printers.

---

## 33. Deep Field-by-Field & Button-by-Button Breakdown of the Top 12 Mission-Critical Screens

### 33.1 `FO-02` Unified Reservation Super-Screen
* **Header Bar:** `Booking Ref (#PNR)`, `Channel Badge (Direct / Booking.com / ETS / Timeshare Owner / RCI)`, `Reservation Status Pill (Option Hold / Definite / Waitlist / Checked-In / No-Show)`, `[Send 3-Tier WhatsApp Quote]`, `[Push 3DS Pay-By-Link]`, `[Audit Trail]`.
* **Panel 1 — Stay & Hybrid Inventory Selector:** `Check-In Date`, `Check-Out Date`, `Nights`, `Unit Category (Hotel Room / 1+1 / 2+1 / 3+1 Lock-Off / Forest Villa)`, `Specific Unit Assignment (or Category-Day Ledger Shield)`, `[Check Lock-Off Split Score]`, `DO_NOT_MOVE Lock Toggle + Mandatory Reason`.
* **Panel 2 — Occupant & Child-Bracket Matrix:** Dynamic rows for `Primary Guest` + `Companions 1..8`; columns: `Full Name`, `Relation`, `Birth Date (DOB)`, `Computed Age (fn_age_completed_months — e.g., 86 mos / 7y 2m)`, `Bracket Badge (Infant Free / 1st Child Free / Junior 50% / Adult)`, `TCKN/Passport (`fn_tckn_is_valid` indicator)`, `Individual Check-In/Out Dates (Split-Stay support)`, `Severe Allergen / Medical Flags`.
* **Panel 3 — Board, Package & Rate Breakdown Grid:** Night-by-night rate table showing `Gross Rate`, `Applied Discounts (EB1/EB2, Free-Night 7=6, Loyalty)`, `Unbundled Components (Room Base, Breakfast, Dinner, Thermal Pass)`, `VAT (10% / 0% KDV 13/l)`, `Konaklama Vergisi (2%)`, and `Hard Floor Guard Status`.
* **Panel 4 — Deposit,OTA VCC & Routing Rules:** Pre-configured folio window routing (`Window 1: Master/VCC/Agency`, `Window 2: Guest Incidentals`), deposit schedule, and KVKK/İYS consent badges.

### 33.2 `FO-03` Express Check-In, MRZ/NFC Scanner & Wristband Encoder Workbench
* **Step 1 — Identity Scan (`F6`):** `[Scan MRZ / NFC Chip]` button reading Desko/Regula optical + NFC passport/TCKN; displays live checkmark for `fn_tckn_is_valid`, compares scanned DOB against booked child age (`triggering WF-03 Surcharge Modal if mismatched`), and queues instant **Jandarma KBS XML**.
* **Step 2 — Digital Registration Card (*Konaklama Belgesi*):** Renders legal contract on counter tablet with separate checkboxes for `KVKK Illumination Ack`, `Health/Thermal Data Consent (Art. 6)`, and `İYS Commercial Messaging`; captures vector stylus signature.
* **Step 3 — MIFARE DESFire EV3 Family Wristband Encoding (`F7`):** Lists each family member with a `[Tap & Encode Wristband]` button; sets `Adult (Blue/Black)` vs `Child (Yellow/Green)` band type, configures daily TRY spending sliders (`0–5,000 TRY`), enables Salto/Assa Abloy door lock access, and prints/sends apartment map + Wi-Fi QR.
* **Step 4 — Timeshare Sub-Meter Baseline Snapshot (if Owner/RCI Stay):** Automatically polls KNX/M-Bus `kWh` and `m³` sub-meters and attaches baseline reading to `Window 2`.

### 33.3 `FO-06` 8-Window Split-Folio Cashiering & GİB e-Fatura/e-Arşiv Workbench
* **Top Summary Ribbon:** `Total Debits`, `Total Credits`, `Net Balance Due (TRY + EUR/USD equivalent)`, `Active Pre-Auth Coverage %`, `Checkout Readiness Gates (Ski Gear Cleared / Spa Robes Cleared / Sub-Meters Read / VCC Charged)`.
* **8 Interactive Folio Windows (`Drag-and-Drop Line Items`):**
  * `Window 1 (Confidential Master / OTA VCC / Tour Op / Pharma Sponsor TİTCK)` — Masks confidential net rates from guest bills; enforces `ERR_VCC_INCIDENTAL_CHARGE_PROHIBITED` and `ERR_TITCK_NON_SCIENTIFIC_CHARGE_BLOCKED`.
  * `Window 2 (Guest Personal Incidentals & Kapalı Sokaklar Pass-Through Clearing)` —Separates Narven taxable extras (`10%/20% KDV`) from `Model A` leased-shop pass-through lines (`0% KDV GL 329.90`).
  * `Window 3 (Medical FTR 0% KDV 13/l Isolated Clinical Folio)` — Enforces 4-point International Health Tourism documentary gate before unlocking GİB Exemption Code `351`.
  * `Windows 4–8 (Split Family Members / Co-Share Roommates)`.
* **Action Bar:** `[Post Charge]`, `[Split Line by % / Amount / 1/N]`, `[Transfer to Room / City Ledger]`, `[Request Rebate/Allowance Proposal (L2/L3)]`, `[Collect Cash / 3DS / EMV POS / Wristband]`, `[Generate UBL-TR 2.1 e-Fatura / e-Arşiv]`.

### 33.4 `TS-04` Law No. 6502 Timeshare Contract & 14-Day *Cayma Hakkı* Zero-Payment Vault
* **Contract Configuration Panel:** `4D Unit Tensor (Block × Apartment × Week 1..52 × Season)`, `Deed Type (Full Annual / Biennial Odd-Even / Split-WeekEligible)`, `Contract Price (TRY)`, `Payment Plan (Down Payment Date >= Day 15 + Nama Yazılı Senet Count 1..36)`.
* **Statutory 6502 Compliance Gate:**
  * `[Print 12-pt Bold Ön Bilgilendirme Formu]` $\rightarrow$ `[Upload Wet-Ink Handwritten Ack Scan]` $\rightarrow$ `[Activate 14-Day Cooling-Off Vault]`.
  * Displays a prominent red countdown banner: **`STATUTORY 14-DAY CAYMA HAKKI LOCK ACTIVE — ZERO CASH / CARD / SENET COLLECTION PERMITTED UNTIL [DATE + 14 DAYS] (TKHK Art. 50 / P2-F01)`**.

### 33.5 `SPA-01` & `SPA-04` 4D Ashvin Medical Spa Gantt & *Aile Banyoları* Hydro-Board
* **4D Scheduler (`SPA-01`):** Simultaneous resource columns for `Therapist (with Gender & Cert filter)`, `Treatment Cabin`, `Medical Equipment`, and `Guest Contraindication Status`; auto-inserts a locked 15-minute `CABIN_SANITIZATION_BUFFER` after every appointment.
* ***Aile Banyoları* Hydro-Control Grid (`SPA-04`):** 28 cards representing each private family thermal suite; displays real-time PLC water temperature (`38.2°C`), water level (`100%`), session countdown (`42:18 remaining`), and 1-click `[Start Drain (6m)]` $\rightarrow$ `[NFC Sanitize Sign-Off (15m)]` $\rightarrow$ `[Auto-Fill Next Family Temp (12m)]`.

### 33.6 `POS-01..04` Waiter Table Terminal, Allergen Hard-Stop & Backward-Paced KDS
* **Order Entry & Seat Matrix (`POS-01`):** Visual table map $\rightarrow$ seat selector (`S1–S12`) $\rightarrow$ course grouping (`Course 1: Soup/Meze`, `Course 2: Warm Starter`, `Course 3: Main`, `Course 4: Dessert/Tea`).
* **Modifier & Allergen Modal (`POS-02`):** Buttons for `[NO (0.0x)]`, `[LIGHT (0.5x)]`, `[EXTRA (1.5x)]`, `[ON SIDE]`; automatic real-time cross-check against the guest's wristband allergen profile (`flashing red hard-stop if dish BOM contains guest allergen`).
* **Backward-Paced KDS (`POS-04`):** Displays ticket age, table/seat numbers, allergen alerts, and backward fire countdowns (`holding 6-min Salad ticket until 18-min Grill item reaches T-6m so all plates hit the Expo window together`).

### 33.7 `WMS-03` Blind Receiving (*Kör Mal Kabul*), HACCP Probe Gate & *e-Müstahsil* Terminal
* **Blind PO Item List:** Shows `SKU Name`, `Quality Spec`, `Unit (kg/L/adet)`, and `Ordered Qty: [HIDDEN - BLIND MODE]`.
* **Connected Hardware Inputs:** Live weight feed from RS-232/TCP floor scale (`e.g., 148.40 kg`) + live temperature feed from Bluetooth HACCP core probe (`e.g., +2.1°C`).
* **Hard Compliance Gates:**
  1. If `probe_temp_c > +4.0°C` (chilled) or `> -18.0°C` (frozen) $\rightarrow$ disables `[Accept Delivery]` button and opens `[Log Mandatory HACCP Rejection + Photo]`.
  2. If item requires Halal certification $\rightarrow$ verifies `vendor_halal_cert_expiry > CURRENT_DATE`.
  3. If local villager delivery $\rightarrow$ `[Issue GİB e-Müstahsil Makbuzu (2%/4% Stopaj)]`; if commercial vendor $\rightarrow$ prints FEFO lot barcode labels (`LOT-YYYYMMDD-SEQ`) and forwards to `WMS-08` 3-Way e-Fatura Matcher.


### 33.8 `OPS-01` Cuma/Pazar 450-Unit Mass Turnover Command Center & AI Maid Dispatch (`M05`)
* **Live Turnover Velocity Gauge:** `Total Friday/Sunday Departures (e.g., 412 units)`, `Departed & Dirty`, `In Progress`, `Clean Waiting Inspection`, `Inspected & Ready`, `Pest-Control Quarantine Hold (4h)`, `Early-Arrived Gate Waiting Families (Priority Red)`.
* **Block-by-Block Attendant Matrix (`Blocks A1..H8`):** Displays each Room Attendant's current unit, elapsed timer vs `M05` predicted minutes, accumulated credit points (`Max 16.0 pts/shift`), and 1-click `[Re-Route Next to Early-Arrival Unit]`.
* **DND & *Demirbaş* Exception Rail:** Live stream of uploaded `14:00` DND proof photos, `>=48h` continuous DND welfare alerts (`OPS-03`), and reported missing/broken apartment kitchen inventory (`*Daire Demirbaş*` items with `[Post to Guest Folio]` vs `[Wear & Tear Write-Off]`).

### 33.9 `OPS-06` & `OPS-07` Geothermal Wellfield SCADA ($R_f$ Fouling) & Pool Chemistry Interlock Console
* **Geothermal Extraction & Reinjection Schematic (`OPS-06`):** Live Modbus gauges for Extraction Wellhead Pressure (`bar` — flashing red if `<3.0 bar` $\text{CO}_2$ flashing floor), Temperature (`°C`), Flow Rate (`m³/h`), Plate Heat-Exchanger $\Delta T_{\text{LMTD}}$, real-time **Fouling Resistance $R_f(t)$** with `[Schedule Automated Tuesday 02:00 Acid CIP]`, and Reinjection Well mass-balance ratio (`>=99.5%` Law 5686 compliance).
* **Pool Water Chemistry & *Legionella* Board (`OPS-07`):** Side-by-side cards for all 8 Thermal & Recreational Pools showing live Prominent controller `ORP (mV)`, `pH (6.5–7.8)`, `Free Cl (ppm)`, `Combined Cl (ppm)`, and `Water Temp (°C)` alongside the mandatory `07:30 / 13:30 / 19:30` manual photometer cross-check input fields and automatic `POOL_BIO_CHEMICAL_CLOSURE_INTERLOCK` status.

### 33.10 `OPS-10` & `OPS-11` 4857 Labor Law Shift Roster, Certification Gate & Turkish Payroll (*Bordro*)
* **Weekly Shift Grid (`OPS-10`):** Drag-and-drop shift assignment across departments; real-time validator blocks saving any shift that violates: (1) `< 11.0h` inter-shift rest (`Clopening Block`), (2) `> 11.0h` daily work, (3) `> 7.5h` night work (where applicable), (4) `> 270h` annual overtime, or (5) expired *SGK İşe Giriş / Hijyen / Cankurtaran / Çalışma İzni* certificates.
* **Payroll & Garnishment Workbench (`OPS-11`):** Monthly *Bordro* table showing `Gross Base`, `Overtime (150%)`, `UBGT Holiday (200%)`, `Article 51 Tip Points`, `SGK Worker (14%)`, `Unemployment (1%)`, `Cumulative Income Tax Bracket (15%–40% minus Min-Wage Tax Exemption)`, `BES (3%)`, `FIFO Wage Garnishments (*Maaş Haczi* — Alimony Tier 1 + 1/4 Net Cap)`, and `Net Bank FAST Payout`.

### 33.11 `POS-11` & `POS-12` MICE Ballroom Diary, BEO Redline Controller & *TİTCK* Pharma Firewall
* **Composite Function Space Diary (`POS-11`):** Visual timeline of `Grand Ballroom` and its child partitions (`Salon A`, `Salon B`, `Salon C`) + outdoor lawn + automatic **`WEATHER_SHADOW_HOLD` (`B Planı`)** indoor backup locks.
* **BEO Redline & *TİTCK* Congress Split Console (`POS-12`):** Displays version-to-version diffs (`v1 -> v2 -> v3`) in green/red for Kitchen/AV/Banquet teams, unbundles Inclusive Day-Delegate Packages (`DDP`) into exact USALI + VAT buckets, and enforces the **Pharma Sponsor (`Window 1`) vs Physician Personal (`Window 2`) *TİTCK* Compliance Firewall**.

### 33.12 `APP-01..12` Guest & *Devremülk* Owner Mobile Super-App & `KIOSK-01..04` Self-Service Lobby Kiosk
* **Unified 3-Persona Switcher (`Hotel Guest` | `Devremülk Owner` | `Ashvin FTR Patient`):**
  * **Guest Mode:** Pre-arrival `T-90m` KNX room pre-heating slider (`19°C–25°C`), camera MRZ + NFC `T.C. Kimlik Kartı` scan, Gate ANPR QR pass, Family Wristband Wallet with child spend sliders & `<250ms` **1-Tap Freeze**, live pool crowd-density gauges, *Aile Banyosu* booking, *Kasaba Market* 30-min grocery delivery, and Uber-style Electric Buggy hail.
  * **Owner Mode:** Digital *Tapu* & Contract Vault, 5-year rolling 52-week calendar, **1-Click Annual Election Wizard (`Use / Split 3+4 / ClubPoints / Rental Pool Simulator / RCI`)**, transparent *Aidat* + stay `kWh/m³` meter photo bill & *Senet* payment hub, and encrypted **KMK Art. 31 (`5%/40%` proxy cap) General Assembly Voting**.
  * **Patient Mode:** Prescribed 14-day *Termal Kür Takvimi* timeline, pre-bath vital-signs status, hydration/rest timers, and clinical discharge summary (*Epikriz*).

---

## 34. Complete Catalog of All 45 Zero-PII AI Copilot Tools (`T01–T45`) & 65 Signed Webhook Events (`WH-01–WH-65`)
*Detailed in [`research025`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md) & [`research027`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md)*

### 34.1 The 45 Zero-PII AI Copilot Tools (`ai_copilot_ro` Sandbox + Maker-Checker Proposal Gate)
* **Front Office & CRS (`T01–T07`):**
  * `T01_query_live_unit_availability` (`READ_ONLY`) — Queries physical + Lock-Off DAG availability by date/category.
  * `T02_simulate_rate_and_child_brackets` (`READ_ONLY`) — Runs L4 AST rate + `fn_age_completed_months` calculation.
  * `T03_find_optimal_room_assignment` (`READ_ONLY`) — Scores vacant units by view, elevator proximity, and HK state.
  * `T04_propose_midstay_room_move` (`PROPOSAL`) — Drafts a room move + HK/Bellboy task for receptionist confirmation.
  * `T05_check_kbs_and_vcc_exceptions` (`READ_ONLY`) — Lists pending KBS XML retries or uncharged OTA VCCs.
  * `T06_propose_folio_rebate_allowance` (`PROPOSAL`) — Drafts a Maker-Checker rebate proposal (`Rule 3-bis`).
  * `T07_run_night_audit_preflight_check` (`READ_ONLY`) — Executes `M20` pre-flight blocker sweep.
* **Housekeeping, Laundry & *Demirbaş* (`T08–T14`):**
  * `T08_get_turnover_velocity_by_block` (`READ_ONLY`) — Summarizes Cuma/Pazar 450-unit cleaning progress.
  * `T09_propose_maid_queue_rebalance` (`PROPOSAL`) — Re-routes room attendants toward early-arrived gate guests.
  * `T10_list_dnd_welfare_escalations` (`READ_ONLY`) — Lists rooms approaching `24h / 48h` continuous DND.
  * `T11_check_pest_control_quarantine_timers` (`READ_ONLY`) — Shows active 4-hour biocide ventilation holds.
  * `T12_query_uhf_rfid_laundry_circulation` (`READ_ONLY`) — Audits linen wash-cycle aging and vendor balances.
  * `T13_create_voice_maintenance_or_hk_ticket` (`PROPOSAL`) — Parses Turkish voice memos into structured CMMS/HK tickets.
  * `T14_audit_apartment_demirbas_discrepancies` (`READ_ONLY`) — Lists missing/damaged apartment inventory by checkout.
* **Ashvin Medical SPA, FTR & *Aile Banyoları* (`T15–T20`):**
  * `T15_find_4d_spa_appointment_slots` (`READ_ONLY`) — Solves `Therapist × Room × Equipment` open slots.
  * `T16_get_aile_banyosu_hydro_board_status` (`READ_ONLY`) — Returns live state of all 28 private family thermal suites.
  * `T17_propose_thermal_cure_schedule` (`PROPOSAL`) — Drafts a 7/14-day *Termal Kür* timetable respecting 45m rest gaps.
  * `T18_check_thermal_wing_bather_density` (`READ_ONLY`) — Queries live Men's/Women's thermal turnstile headcount.
  * `T19_audit_spa_backbar_fefo_consumption` (`READ_ONLY`) — Compares cabin back-bar BOM vs physical lot scans.
  * `T20_verify_health_tourism_13l_gate` (`READ_ONLY`) — Checks the 4 statutory prerequisites for `0% KDV` (`Code 351`).
* **F&B POS, Kitchen KDS, WMS & Cost Control (`T21–T27`):**
  * `T21_get_meal_period_cover_forecast` (`READ_ONLY`) — Returns `M01` adult/child cover & dish prep forecast.
  * `T22_query_fefo_expiring_lots` (`READ_ONLY`) — Lists warehouse/kitchen lots expiring within `7 / 14 / 30` days.
  * `T23_check_recipe_allergen_and_margin_drift` (`READ_ONLY`) — Audits nested BOM allergens and `M10` live food-cost %.
  * `T24_propose_purchase_requisition_from_par` (`PROPOSAL`) — Drafts purchase requisitions from 7-day forecast + par levels.
  * `T25_compare_3quote_rfq_npv` (`READ_ONLY`) — Computes NPV-normalized supplier quote rankings.
  * `T26_analyze_butchery_and_buffet_yield_variance` (`READ_ONLY`) — Summarizes *Kasaphane* carcass yield & buffet waste.
  * `T27_audit_pos_voids_and_drawer_anomalies` (`READ_ONLY`) — Queries `M16` POS void / `NO_SALE` forensic flags.
* **Deeded Timeshare (*Devremülk*), ClubPoints & HOA (`T28–T33`):**
  * `T28_query_4d_timeshare_week_tensor` (`READ_ONLY`) — Inspects `Block × Unit × Week 1..52` deed/election state.
  * `T29_simulate_owner_rental_pool_payout` (`READ_ONLY`) — Estimates net owner consignment payout & *Aidat* offset.
  * `T30_list_cayma_hakki_remorse_risk_contracts` (`READ_ONLY`) — Returns `M03` Day 1–14 cooling-off retention queue.
  * `T31_audit_senet_maturity_and_protesto_deadlines` (`READ_ONLY`) — Lists promissory notes approaching `Maturity + 2d`.
  * `T32_check_aidat_delinquency_and_submeters` (`READ_ONLY`) — Summarizes HOA arrears and stay `kWh/m³` utility bills.
  * `T33_validate_kmk_assembly_proxy_quorum` (`READ_ONLY`) — Audits KMK Art. 31 `5% / 40%` proxy voting compliance.
* **Engineering SCADA, Energy, HR/PDKS & Security (`T34–T39`):**
  * `T34_get_geothermal_scada_and_phe_fouling` (`READ_ONLY`) — Reads wellhead pressure/temp, reinjection %, and $R_f$.
  * `T35_check_pool_chemistry_and_legionella_logs` (`READ_ONLY`) — Audits ORP/pH/Cl telemetry vs 3x/day manual checks.
  * `T36_propose_preventive_maintenance_or_cip` (`PROPOSAL`) — Schedules Acid CIP or CMMS work order in low-load window.
  * `T37_validate_4857_shift_roster_compliance` (`READ_ONLY`) — Checks 11h rest, 45h/wk, 270h OT, and staff cert expiry.
  * `T38_check_lojman_and_shuttle_manifest` (`READ_ONLY`) — Audits dormitory sleep-clash and next-day bus seat counts.
  * `T39_get_campus_mustering_and_ada_extraction_list` (`READ_ONLY`) — Returns live emergency zone roll-call (`F12`).
* **Finance, USALI/THP, GİB & Ministry Inspection Readiness (`T40–T45`):**
  * `T40_query_usali_and_thp_trial_balance` (`READ_ONLY`) — Drills into USALI Schedules 1–14 and Turkish THP `100–799`.
  * `T41_check_gib_einvoice_and_edefter_health` (`READ_ONLY`) — Audits `TICARI` 8-day timers and *e-Defter* validation.
  * `T42_reconcile_bank_pos_valor_and_commissions` (`READ_ONLY`) — Flags bank POS valor delays or commission over-deductions.
  * `T43_compile_chargeback_defense_dossier` (`PROPOSAL`) — Assembles 3DS + MRZ/NFC + KBS + Door-Lock PDF bundle.
  * `T44_audit_dys_and_etuys_grant_eligibility` (`READ_ONLY`) — Checks unclaimed Ministry of Trade / E-TUYS incentives.
  * `T45_run_7authority_ministry_inspection_simulator` (`READ_ONLY`) — Executes the 65-point statutory inspection radar.

### 34.2 The 65 Cryptographically Signed Outbound Webhook Events (`HMAC-SHA256` + `Idempotency-Key`)
* **Reservations & CRS (`WH-01..12`):** `reservation.created`, `reservation.modified`, `reservation.cancelled`, `reservation.option_hold_expiring`, `reservation.waitlist_promoted`, `reservation.no_show_marked`, `crs.ari_delta_pushed`, `crs.stop_sale_triggered`, `crs.ota_modification_quarantined`, `crs.vcc_charged`, `crs.vcc_declined`, `crs.parity_undercut_detected`.
* **Front Office, KBS & Wristbands (`WH-13..22`):** `guest.prechecked_in`, `guest.checked_in`, `guest.companion_partial_checkin`, `guest.companion_partial_checkout`, `guest.room_moved`, `guest.checked_out`, `kbs.xml_confirmed`, `kbs.xml_failed`, `wristband.encoded`, `wristband.frozen_lost`.
* **Folios, Cashiering, GİB & FinOps (`WH-23..32`):** `folio.charge_posted`, `folio.payment_captured`, `folio.high_balance_breached`, `gib.efatura_accepted`, `gib.efatura_rejected`, `gib.earsive_issued`, `gib.egider_pusulasi_signed`, `gib.emustahsil_issued`, `night_audit.completed_merkle_sealed`, `chargeback.dossier_compiled`.
* **Timeshare (*Devremülk*), HOA & Legal (`WH-33..42`):** `timeshare.tour_checked_in`, `timeshare.contract_signed_cayma_locked`, `timeshare.cayma_14d_unlocked`, `timeshare.contract_rescinded`, `timeshare.senet_paid`, `timeshare.senet_protesto_due`, `timeshare.owner_election_submitted`, `timeshare.rental_pool_settled`, `timeshare.aidat_delinquent_locked`, `timeshare.rofr_listing_created`.
* **Ashvin Spa, FTR, POS & WMS (`WH-43..54`):** `spa.appointment_booked`, `spa.contraindication_hold_set`, `spa.aile_banyosu_state_changed`, `med.uss_enabiz_transmitted`, `pos.check_opened`, `pos.allergen_conflict_blocked`, `pos.kds_ticket_sla_breached`, `pos.check_closed_fiscal`, `wms.blind_grn_completed`, `wms.haccp_delivery_rejected`, `wms.blast_chill_curve_verified`, `wms.fefo_lot_expiring_soon`.
* **Housekeeping, SCADA, GRMS, Security & Safety (`WH-55..65`):** `hk.unit_status_changed`, `hk.dnd_48h_welfare_triggered`, `hk.pest_hold_activated`, `scada.geothermal_phe_fouling_alert`, `scada.pool_chemistry_interlock_tripped`, `grms.unit_occupancy_state_changed`, `grms.flood_leak_valve_shutoff`, `security.guard_mandown_alarm`, `security.emergency_mustering_activated`, `ski.missing_skier_mountain_alert`, `dof.capa_escalated`.


---

## 35. Domain 24: Multi-Phase Construction CAPEX, Subcontractor *Hakediş*, GVK Art. 42 & `4/10` VAT Tevkifat, SGK *Asgari İşçilik* Gate & 120-Point Unit Commissioning
*Detailed in [`research041`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md)*

* **Subcontractor Progress Billing (*Taşeron Hakediş & Yeşil Defter*) Engine:**
  * Computes cumulative verified BoQ quantities (`Metraj Cetveli`), automatically deducting advance amortization (*Avans Kesintisi*), `5%–10%` performance cash retention (*Nakit Teminat*), owner-supplied *E-TUYS* material over-usage (*İhzarat Kesintisi*), site cafeteria/utility deductions, **GVK Art. 42 `5%` Multi-Year Construction Withholding (*Yıllara Sari İnşaat Stopajı*)**, and **GİB `4/10` VAT Reverse-Charge Withholding (*KDV2 Tevkifatı — Code 601*)**.
* **Mandatory SGK *Borcu Yoktur* & Minimum Labor Ratio (*Asgari İşçilik*) Gate:**
  * Protects Narven from joint liability under Law No. 5510 Art. 12 by **hard-blocking** monthly *Hakediş* EFT release without a current-month SGK *Borcu Yoktur* certificate (`chk_hakedis_sgk_gate`), and **hard-blocking** final retention release (*Kesin Kabul*) until the official **SGK *İlişiksizlik Belgesi*** is uploaded.
* **120-Point Digital Apartment Snagging (*Geçici Kabul Punch List*) & Automatic Fixed-Asset Capitalization (`GL 258 -> 252 / 253 / 255`):**
  * Pin-on-floorplan defect tracking across Engineering, Housekeeping, and Timeshare Quality; upon sign-off, transfers accumulated construction costs from `258 Yapılmakta Olan Yatırımlar` to `252 Binalar`, `253 Tesis/Makine`, and `255 Demirbaşlar` with serialized QR tags and **24-Month Vendor Warranty Guards (`flagging UNDER_VENDOR_WARRANTY on CMMS tickets`)**.

---

## 36. Domain 25: Omnichannel Reputation (`Şikayetvar.com`), Deterministic Root-Cause Attribution, LQA Stealth Mystery Shopper & Ankara–Istanbul State Protocol (`INCOGNITO_ALIAS`)
*Detailed in [`research042`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md)*

* **Native *Şikayetvar.com* Corporate API & 120-Minute Response SLA Engine:**
  * Matches incoming *Şikayetvar*, Google, TripAdvisor, Booking.com, and ETS/Jolly reviews to `iam_master_identities`, assembling the guest/owner's complete stay, folio, POS, spa, or *Devremülk* *Senet* dossier and tracking resolution to maximize the resort's **Şikayetvar A+ Brand Score**.
* **Deterministic Multi-Module Root-Cause Attribution Graph:**
  * Joins review sentiment directly to the exact `physical_unit_id`, plumbing/HVAC riser (`auto-spawning a CMMS Odor/Noise ticket if >=2 guests in the same riser complain within 14 days`), Room Attendant/Inspector, POS Check, KDS Station/Line Cook, Spa Therapist, or Timeshare Sales Closer.
* **LQA 800-Point Luxury Audit & Stealth Mystery Shopper (*Gizli Müşteri*) Mode:**
  * `is_lqa_mystery_shopper = TRUE` is visible strictly to L4 Board (`invisible to GM and staff during the stay`), followed by automated cross-verification comparing the auditor's observed wait times against SIP PBX ring logs, KDS-to-door RFID timestamps, and check-in durations.
* **Ankara–Istanbul Corridor State Protocol (*Devlet Protokolü*) & Celebrity `INCOGNITO_ALIAS` Mode:**
  * Replaces a Minister's, Ambassador's, or Celebrity's real name with a system-generated pseudonym across all staff screens (`FO`, `HK`, `POS`, `KDS`) while still transmitting the true encrypted TCKN/Passport strictly to Jandarma KBS via an L3/Security Chief isolated channel; manages close-protection (*Koruma Ekibi*) adjacent unit pairing, duty weapon-safe custody, and official banquet protocol seating precedence.

---

## 37. Domain 26: AI Total-RMS (`GOPPAR` Bid-Price `FPLOS` Hurdles, Midweek Thermal Cure Orphan-Night Solver & Group *BlockBuster* Displacement)
*Detailed in [`research014`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md) & [`research043`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md)*

* **Unconstrained Demand Reconstruction (`EM + Regrets`) & Stochastic Bid-Price `FPLOS` String Generator:**
  * Logs web booking-engine regrets, unbooked CRO `cro_quote_cards`, and waitlist denials to compute the marginal shadow value $\pi_{c, t}$ per unit category/night and output 14-bit **Full-Pattern Length-of-Stay (`FPLOS`)** binary accept/reject strings (`01111111111111`) optimizing **Total Net Contribution Margin (`GOPPAR` = Net Room + Expected F&B/Spa/Market Margin - Variable Turnover Cost)**.
* **Midweek Orphan-Night & Thermal Cure Yield Solver (`Mon–Thu Trough Filler`):**
  * Automatically pairs Monday–Thursday orphan nights (created when Timeshare Owners split their weeks and use Friday–Sunday) into dynamically priced **4-Night Midweek Thermal & FTR Cure Packages**, **Retiree Hydrotherapy Escapes**, and **Forest Workation Bundles** without discounting peak weekend BAR.
* **MICE, Congress & Sports Camp *BlockBuster* Total-GOP Displacement Analyzer:**
  * Computes exact displaced transient room + thermal ancillary + F&B margin vs proposed group room + DDP banquet + AV contribution margin to output the **Minimum Break-Even Group Rate**.


---

## 38. Phase-3 Cross-Domain Red-Team S0/S1 Verification Matrix (`P3-01` to `P3-20`)
*Detailed in [`research040_opus_redteam_phase3.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research040_opus_redteam_phase3.md)*

| Finding ID | Severity | Cross-Domain Vulnerability / Statutory Trap | Architectural Fix Enforced in Panoptesh |
| :--- | :---: | :--- | :--- |
| **`P3-01`** | **S0** | *Kapalı Sokaklar* `Model A` Pass-Through (`GL 329.90`) unbacked credit & chargeback exposure | Requires `available_preauth_or_deposit >= purchase_try`, blocks `Window 1` routing, and retains a rolling 60-day `5%` chargeback reserve on tenant payouts. |
| **`P3-02`** | **S0** | Bundling room/meals inside `0% KDV` (`KDV 13/l`) Health Tourism cure packages | `trg_unbundle_health_tourism_package` splits `0% KDV` FTR procedures (`Window 3`) from `10% KDV + 2% Konaklama Vergisi` room/board (`Window 1/2`). |
| **`P3-03`** | **S0** | Splitting `DBL` rate 50/50 or leaking spouse name on *TİTCK* Pharma Sponsor e-Fatura | Bills exact contracted `SGL` rate to Pharma Sponsor (`Window 1`), bills `DBL - SGL` (`Refakatçi Farkı`) to Doctor (`Window 2`), and strips non-HCP names from UBL-TR XML. |
| **`P3-04`** | **S0** | Tour Operator EUR advance amortization (`GL 340`) without *Kur Farkı* FX adjustment | Tracks dual-currency tranches (`original_fx_rate` vs `invoice_fx_rate`) and posts statutory *Avans Kur Farkı* lines under KDV Art. 24/c. |
| **`P3-05`** | **S0** | Minors (`< 18y / < 216 mos`) signing Zipline, Ski Room, or Equestrian waivers (`TMK Art. 16`) | `fn_enforce_minor_guardian_waiver()` hard-blocks tablet signature pad for `<216 mos` unless co-signed via Parent Wristband NFC tap or Super-App biometric OTP. |
| **`P3-06`** | **S0** | Missing Stamp Tax (*488 Sayılı Damga Vergisi — 9.48‰ / 1.89‰*) on B2B, Lease & *Taşeron* contracts | Added sequential `fin_stamp_tax_register` (*Elektronik Damga Vergisi Defteri*) computing base + surety (*Kefalet*) rates up to statutory per-paper ceilings. |
| **`P3-07`** | **S0** | Timeshare Rental Pool (*Kiralama Havuzu*) *GMSİ 20% Stopaj* vs *Aracılık Komisyonu* mismatch | Supports both `MODE_1_AGENCY_COMMISSION` (`20% KDV` commission invoice) and `MODE_2_SUBLEASE_GIDER_PUSULASI` (`20% GVK 94/5 Stopaj`) via Constant Panel. |
| **`P3-08`** | **S0** | Offline DESFire EV3 wristband purse spend during lost-band freeze window | Broadcasts `<50ms` LAN UDP/MQTT multicast blacklists + monotonic AES-128 CMAC `Application Transaction Counter (ATC)` verification. |
| **`P3-09`** | **S1** | Lock-Off shared utility meter (`2+1 Owner` + `1+0 Transient Hotel Guest`) | Applies heated floor-area (`m²`) $\times$ occupied-hour pro-rata split capped at KMK daily utility ceiling when child units share a riser meter. |
| **`P3-10`** | **S1** | Women's Thermal Wing maintenance vs unbadged guest resting in Hammam/Steam Room | Requires Female Supervisor to tap **3 sequential wall NFC terminals (`SWEEP-1..3`)** from innermost cabin to door within 4m before unlocking for escorted technician. |
| **`P3-11`** | **S1** | Pro Sports Camp laundry washing player vests with Lithium-Ion GPS pods inside | Blocks washer start until all **Catapult/STATSports GPS pods** are scanned into the **Team Charging Dock Matrix (`sports_gps_pod_dock`)**. |
| **`P3-12`** | **S1** | Smart-Room `TEMPORARY_AWAY` HVAC setback while grandparent/infant remains in room | Triggers `-1.5°C` setback only when `checked_in_companions == active_external_zone_wristbands` **AND** room mmWave/PIR sensor is clear for `>15m`. |
| **`P3-13`** | **S1** | Check-out Smart TV credential wipe failure if TV was unplugged by guest | Places mandatory `TV_FACTORY_RESET_VERIFY` step on Room Attendant turnover checklist (`OPS-02`) if `ACK_WIPED` is not received within 60s. |
| **`P3-14`** | **S1** | Ramadan *Sahur* `03:15 AM` delivery ringing apartment doorbell & waking children | Forces `SILENT_THERMAL_BOX_DROP + APP_PUSH_ONLY` and hardware-inhibits KNX doorbell chimes between `01:00–06:00 AM`. |
| **`P3-15`** | **S1** | Guest checking out early with unreturned `45,000 TRY` rental skis in car trunk | Hard-blocks `FO-06` and `IPTV-05` check-out (`ERR_UNRETURNED_SKI_EQUIPMENT_HOLD`), holds deposit, and alerts Main Gate ANPR barrier. |
| **`P3-16`** | **S1** | Construction subcontractor workers eating at staff cafeteria without billing | Contractor cafeteria taps (`OPS-13`) auto-accumulate into `capex_subcontractor_hakedis.material_and_utility_deduction_try`. |
| **`P3-17`** | **S1** | Scrapping or selling an *E-TUYS* `0% VAT` (`KDV 13/d`) asset within 5 years | `disposal_lock_until` hard-blocks asset write-off, sale, or transfer for 5 years from acquisition date. |
| **`P3-18`** | **S1** | Purchasing wild foraged mushrooms (*Kanlıca*) via *e-Müstahsil* without inspection | Hard-blocks `FOREST_FORAGED` dock acceptance without certified food engineer / mycologist species sign-off + photo (`ISO 22000`). |
| **`P3-19`** | **S1** | State Protocol `INCOGNITO_ALIAS` guest calling `112/999` or entering *Revir* | `Ring 0` Life-Safety Override immediately reveals true medical profile, blood type, and allergies to authorized clinical/emergency responders. |
| **`P3-20`** | **S1** | Secondary resale closing date falling mid-stay while seller is checked in | Blocks `devir_tarihi` during an active/checked-in stay, scheduling atomic deed cutover for `checkout_date + 1`. |

---

## 39. Complete Supplement of Deep-Dive Specification Files (`research028` to `research043`)

31. [`llm-notes/research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md) — TİTCK Pharma Congress Firewall, PCO Sub-Blocks, Turkish Weddings (*Takı Kasası* & Weather Backup Hold) & Tour Operator EB Advance Amortization
32. [`llm-notes/research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md) — International Health Tourism (`KDV 13/l` 0% VAT & `KVK 10/1-ğ`), MoH *USS / E-Nabız*, SGK *Medula*, Geriatric Fall-Risk Rehab & Pro Sports High-Altitude Camps
33. [`llm-notes/research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md) — VIP Forest Villas (30-Burn Chimney Lock & Butler Pods), Equestrian Welfare Gate, *GİB e-Müstahsil* Villager Sourcing & Pet Hotel (*Pati Kasabası*)
34. [`llm-notes/research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md) — Ministry of Trade *DYS / Karar 5448* Grants, *E-TUYS Yatırım Teşvik* (`KDV 13/d` & `KVK 32/A`) & 7-Authority Ministry Inspection Readiness Simulator
35. [`llm-notes/research032_procurement_wms_costcontrol_butchery_central_kitchen_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research032_procurement_wms_costcontrol_butchery_central_kitchen_deep_dive.md) — Central Commissary Kitchen, ISO 22000 `Cook-Chill` Printer Lock, Butchery/Fishery Yield Math, 3s BLE Bar Bottle Weighing & Stewarding CGS Breakage
36. [`llm-notes/research033_accounting_finops_usali_thp_e_transformation_treasury_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research033_accounting_finops_usali_thp_e_transformation_treasury_deep_dive.md) — USALI 12th Ed. (`Schedules 1–14`) <-> Turkish THP (`100–799`), `741/761/771` Reflections, *e-Gider Pusulası*, *e-Defter Berat* & *VUK 298-Ç / TMS 29* Inflation Accounting
37. [`llm-notes/research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md) — Employee Dormitories (*Lojman* Anti-Sleep-Clash), Shift-Synced Commuter Shuttles (*Personel Servisi*), UHF-RFID Uniforms & 6-Point *Zimmet* Clearance Gate
38. [`llm-notes/research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md) — *Kapalı Sokaklar* Commercial Town Leasing, VUK Double-VAT Firewall (`Model A Pass-Through` vs `Model B Hakediş`) & 5th-of-Month *Ciro Kirası* Netting
39. [`llm-notes/research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md) — Winter Ski Room, Deterministic ISO 11088 DIN Binding Torque Calculator, Kartalkaya Mountain Bus Roll-Call & GPS *Après-Ski* Thermal Sync
40. [`llm-notes/research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md) — `444/0850` CRO Call Center, `<200ms` 5-Cohort CTI Screen-Pop, 3-Tier WhatsApp Quote Cards, Zero-Voice-PAN 3DS/DTMF & Turkish *İYS* Pre-Dial Firewall
41. [`llm-notes/research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md) — 8-State Smart Apartment GRMS (`KNX/M-Bus`), 7-VLAN Segmentation, Per-Room `PPSK` Casting Isolation, IPTV Wipe, 5651 TÜBİTAK WORM & Blizzard Edge DR
42. [`llm-notes/research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md) — *TS OIC/SMIIC 9* Family Privacy, Double-Door Sightline Airlocks, Women's Wing Escort Protocol, Ramadan 1,800-Cover *İftar* Wave Solver & *Sahur* Logistics
43. [`llm-notes/research040_opus_redteam_phase3.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research040_opus_redteam_phase3.md) — Phase-3 Cross-Domain Adversarial Red-Team Audit (`P3-01` to `P3-20` Findings, Statutory Citations & Production SQL Guardrails)
44. [`llm-notes/research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md) — Multi-Phase Construction CAPEX, Subcontractor *Hakediş*, `4/10` VAT Tevkifat, GVK Art. 42 `5%` Stopaj, SGK *Asgari İşçilik* Gate & Unit Commissioning (`258 -> 252/255`)
45. [`llm-notes/research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md) — *Şikayetvar.com* 120m SLA Engine, Multi-Module Root-Cause Attribution, LQA Stealth Mystery Shopper & Ankara–Istanbul State Protocol (`INCOGNITO_ALIAS`)
46. [`llm-notes/research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md) — AI Total-RMS, EM Unconstrained Demand, Bid-Price `FPLOS` 14-Bit Hurdles, Midweek Thermal Cure Orphan-Night Solver & *BlockBuster* GOP Displacement


---

## 40. Domain 27 & 28: Municipal-Scale Water/Wastewater (`AAT`), *Sıfır Atık / MoTAT* Medical Waste (`18 01 03*`), 45-Vehicle Fleet (`UTTS` & Bolu Winter Tire Gate) & 4-Tier Kids/Teen Ecosystem (`Smiling Babies`, Kiln Tracker & `PEGI` Gaming)
*Detailed in [`research044`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md) & [`research045`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md)*

### 40.1 8-Stream *Sıfır Atık*, *ECBS / MoTAT* Medical/Hazardous Waste & `AAT` Wastewater SCADA (`research044`)
* **Bluetooth Scale Weighing & *ECBS / MoTAT* Manifests:**
  * Tracks **Infectious Medical Waste (`EWC 18 01 03*` from *Revir* & Ashvin FTR Clinic)** in locked $+4^\circ\text{C}$ biohazard storage (`max 48h`), **Waste Cooking Oil (`EWC 20 01 25` — verifying $\ge 65\%$ recovery vs fresh fryer oil issued + 14-day grease-trap *Yağ Tutucu* pump-outs)**, **Hazardous Chemical/Battery/Lube Drums (`EWC 15 01 10* / 13 02 08*`)**, **$+4^\circ\text{C}$ Refrigerated Wet Organic Garbage Rooms**, and 4 recyclable streams for **GSTC Stage-3 Landfill Diversion**.
* **Potable Water, Wastewater Treatment (`AAT`) & 450-Ha Forest Fire-Hydrant Ring (`>= 6.0 bar`):**
  * Logs daily `COD (KOİ)`, `BOD5 (BOİ5)`, `AKM`, `pH`, and UV-treated greywater irrigation reuse, while monitoring the outdoor pine-forest fire-hydrant ring for pressure drops or diesel fire-pump trips (`P0 Fire Command Alert`).
* **45-Vehicle Campus Fleet, GİB `UTTS` Fuel Theft Radar & Bolu Winter Tire Gate (`Nov 15 – Apr 15`):**
  * Manages 24 Electric Buggies, VIP Mercedes Vitos, Snowplow Tractors, Forest Fire/Ambulance Pickups, and Safari ATVs; **hard-blocks off-campus dispatch between Nov 15 and Apr 15 if winter tires (`>=4.0mm tread`) and snow chains are not mounted (`ERR_WINTER_TIRE_MANDATE_VIOLATION`)**, and reconciles `UTTS` fuel dispensing against odometer/engine-hour baselines.

### 40.2 4-Tier Kids & Teen Ecosystem (*Smiling Babies 0–3y, Mini 4–7y, Junior 8–12y, Teen 13–17y*) (`research045`)
* **Cryptographic Dual-RFID Guardian Custody & Spa Cabin Parent Alert (`GX-02`):**
  * Exit turnstile stays magnetically locked unless the child's wristband is tapped simultaneously with an authorized guardian's wristband (`chk_valid_pickup_guardian`); 1-tap `[Summon Parent]` notifies both the parent's phone and the **Ashvin Spa Cabin Therapist Tablet** if the parent is in a massage room.
* ***Smiling Babies (`0–36 Months`)* Pre-Arrival Kit, 24/7 *Mamahane* Puree KDS & 1-on-1 Certified Babysitting:**
  * Auto-assigns crib, sterilizer, bottle warmer, and baby bathtub to `OPS-02` room setup; routes custom `IDDSI Level 3/4` salt-free baby puree orders to the *Mamahane* KDS; and requires 30-minute heartbeat welfare logs from pedagogically certified babysitters.
* **Ceramic Kiln & Craft Workshop Artifact Tracker (*Atölye Eseri Teslim Takibi*):**
  * Tags children's painted pottery/crafts with heat-resistant kiln numbers (`gx_kids_workshop_artifacts`), notifying parents on `APP-08` when kiln firing finishes and alerting Front Desk if an uncollected craft remains on departure morning.
* **`PEGI` Age-Gated & Parent Screen-Time-Bounded E-Sports / PS5 / VR Lounge (`Teen Club`):**
  * Reads exact player age (`fn_age_completed_months`) upon wristband tap to filter out `PEGI 12/16/18` games (`chk_pegi_age_compliance`) and enforces the parent's daily gaming duration cap (`default: 90m/day`).


---

## 41. Domain 29: 365-Day Synthetic Digital Twin Simulator (`Panoptesh-Sim`), Hardware-in-the-Loop (`Panoptesh-HIL`) & Thursday `03:00 AM` Atomic Cutover
*Detailed in [`research046`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md)*

* **`Panoptesh-Sim` (365-Day Discrete-Event Digital Twin & 12-Invariant Property Checker):**
  * Replays a full year of Narven Bolu operations (`3,200 Timeshare Owner families`, `45,000 Transient/OTA/Tour Op bookings`, `52 Cuma/Pazar 450-unit mass turnovers`, `18,000 Spa/Aile Banyosu sessions`, and `1.1M POS/Market taps`) in `< 45 minutes`, asserting **12 Nightly Mathematical & Statutory Invariants (`INV-01` to `INV-12`)** to `0.00 TRY` / `0 unit` variance after every simulated day.
* **`Panoptesh-HIL` (Hardware-in-the-Loop Protocol & Fault-Injection Emulator):**
  * Emulates MIFARE DESFire EV3 card tearing/double-spend, GİB GMP-3 fiscal paper-out/3DS timeouts, Salto door lock deadbolt alarms, KNX/M-Bus `-12°C` balcony freeze overrides, and Geothermal/Pool Modbus trips automatically in CI/CD.
* **14-Day Parallel Shadow Run & Wednesday/Thursday `03:00 AM` Atomic Cutover Playbook:**
  * Executes a 14-day one-way shadow sync from legacy ElektraWeb reconciling Trial Balances to `0.00 TRY`, followed by a 60-minute atomic cutover on **Thursday `03:00 AM`** (avoiding Friday/Sunday mass turnover peaks) sealed with a cryptographic `GENESIS_CUTOVER_SEAL`.

### Additional Deep-Dive Specification Files (`research044` to `research046`)
47. [`llm-notes/research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md) — 8-Stream *Sıfır Atık*, *ECBS / MoTAT* Medical (`18 01 03*`) & Cooking Oil (`20 01 25`) Manifests, `AAT` Wastewater SCADA & 45-Vehicle Fleet (`UTTS` & Bolu Winter Tire Gate)
48. [`llm-notes/research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md) — 4-Tier Kids & Teen Ecosystem (*Smiling Babies 0–3y*, Dual-RFID Custody, Ceramic Kiln Artifact Tracker & `PEGI` Age-Gated E-Sports Lounge)
49. [`llm-notes/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md) — `Panoptesh-Sim` 365-Day Digital Twin (`INV-01..12`), `Panoptesh-HIL` Hardware Fault Emulator & 14-Day ElektraWeb Shadow Cutover


---

## 42. Extended Phase-3 Cross-Domain Red-Team Matrix (`P3-21` to `P3-60`) & The 40-Scenario Chaos Verification Matrix (`T-01` to `T-40`)
*Detailed in [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md) & [`research040_opus_redteam_phase3.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research040_opus_redteam_phase3.md)*

### 42.1 Extended Phase-3 S0/S1 Cross-Domain Remediations (`P3-21` to `P3-60`)

| Finding ID | Severity | Cross-Domain Edge Case / Statutory Trap | Production Fix Enforced in Panoptesh |
| :--- | :---: | :--- | :--- |
| **`P3-21`** | **S0** | OTA VCC guest extending stay by 2 direct-paid nights mid-stay (`VCC ceiling exhaustion`) | `pms_reservation_stay_segments` + `fn_extend_ota_or_voucher_stay()` locks `Segment 1` to `Window 1 (OTA VCC)` and routes `Segment 2` nights to `Window 2 (Guest Direct)`. |
| **`P3-22`** | **S0** | Tour Operator XML rooming-list primary guest name-swap speculation on `EB1` 45%-off rooms | `trg_guard_eb_name_swap_speculation` blocks primary guest identity replacement after EB cutoff (`allowing typo edits <=2 Levenshtein distance`), re-pricing speculative swaps to current BAR. |
| **`P3-23`** | **S1** | Airbnb/Vrbo post-checkout Resolution Center clawback after Timeshare Rental Pool payout | Holds a 14-day post-checkout dispute escrow before releasing Rental Pool payouts and issues an automated GİB adjustment voucher on clawback. |
| **`P3-24`** | **S1** | AI Total-RMS discounting transient rates below Timeshare Owner RCI/Rental Pool floor | Enforces `rate >= max(MVC_Floor, Owner_Parity_Floor)` unless L3 GM activates distress inventory mode. |
| **`P3-25`** | **S1** | Lock-Off `3+1` where `2+1` checks in and `1+0` no-shows (tempting staff to unlock connecting door) | Inter-connecting door deadbolt remains hardware-sealed (`DEADBOLT_ENGAGED_AND_SEALED`) unless the guest purchases the paid `Upgrade to 3+1` delta. |
| **`P3-26`** | **S1** | Tax-inclusive gross package rate rounding drift (`10% VAT + 2% Konaklama Vergisi`) | Applies deterministic `Net = ROUND(Gross / 1.12, 2)` reverse-calculation absorbing sub-cent remainders into the base room line so gross total never drifts by `0.01 TRY`. |
| **`P3-27`** | **S1** | Free operational upgrade into a Timeshare Rental Pool villa diluting owner pool ADR | Credits the owner pool at the villa's imputed shadow rate (`charging the difference to Hotel Front-Office Promotional Expense GL 760`). |
| **`P3-28`** | **S1** | Tour group late bus departure (`17:00`) after `11:00` apartment check-out | Transitions wristband from `ROOM_KEY_ACTIVE` to `PUBLIC_LOUNGE_PREPAID_ONLY` upon `11:00` folio checkout so departing guests can still buy lunch/coffee via prepaid balance. |
| **`P3-29`** | **S0** | Deceased Timeshare Owner (*Vefat*) with multiple heirs in deadlock (**TMK Art. 640** *Elbirliği Mülkiyeti*) | `fn_enforce_tmk640_heir_unanimity()` locks unilateral points conversion or resale until all heirs listed on the *Veraset İlamı* co-sign in `APP-12` or appoint an estate representative (*Tereke Temsilcisi*). |
| **`P3-30`** | **S0** | Family Court divorce interim injunction (*İhtiyati Tedbir Şerhi*) on a *Devremülk* deed | Places an atomic `COURT_INJUNCTION_FREEZE` across `TS-08` (Points Conversion) and `TS-13` (Secondary Resale) while allowing court-designated occupancy. |
| **`P3-31`** | **S0** | Buyer wiring *Senet* payment to Narven IBAN at `16:45` while physical note is at Bank for collection | `fn_senet_direct_wire_bank_recall_interlock()` fires an instant API/KEP **Bank Protest Recall Notice (*Protesto Durdurma Talimatı*)** under **TTK Art. 714** to prevent wrongful notary protest! |
| **`P3-32`** | **S1** | Mid-year KMK Art. 37 supplementary *Ek İşletme Projesi* emergency heating assessment | Generates a separate `SUPPLEMENTARY_AIDAT_TRANCHE` with its own 30-day notice clock before KMK Art. 20 late penalties begin. |
| **`P3-33`** | **S1** | Floating-week owners repeatedly losing peak *Sömestr / Temmuz* weeks in lottery | Uses a **Fairness-Weighted Priority Score** incrementing each owner's priority weight every year their #1 request is not granted. |
| **`P3-34`** | **S1** | Inbound RCI/II exchange guest `kWh/m³` utility sub-meter billing | Routes check-in/out utility delta directly to the inbound RCI guest's `Window 2` folio (secured by check-in card pre-auth), never billing the depositing owner. |
| **`P3-35`** | **S0** | Deducting bank POS commissions or admin fees from a 14-day *Cayma Hakkı* rescission | Enforces **100% Zero-Deduction Return** of any voided document under **TKHK Art. 50/6** (absorbing any cost into `GL 760`). |
| **`P3-36`** | **S1** | Biennial (`Tek/Çift Yıl`) deed owner attempting to book in off-year | Enforces `MOD(calendar_year, 2) == deed_parity_bit` unless converted to ClubPoints. |
| **`P3-37`** | **S0** | Emergency red pull-cord triggered inside a locked *Aile Banyosu* private suite | PLC hardware override immediately retracts the electronic door deadbolt for Nurse/Security entry, opens the rapid tub drain valve (anti-drowning), and activates 100% fresh-air exhaust. |
| **`P3-38`** | **S0** | Foreign FTR patient on `0% KDV` (`Code 351`) package pausing cure mid-stay due to fever | `fn_reconcile_ftr_completed_sessions_before_invoice()` bills `0% KDV` strictly for completed *USS/E-Nabız*-logged sessions and converts unused medical balance into a medical credit note. |
| **`P3-39`** | **S1** | Bolu grid power dip tripping geothermal well pump (`Water Hammer & Calcite Flashing`) | SCADA VFD executes a 90-second soft-ramp restart while holding the wellhead back-pressure sustaining valve at `>=3.5 bar`. |
| **`P3-40`** | **S1** | Wet cupping (*Hacamat*) / acupuncture sharps & biohazard waste mass balance | Requires scanning a serialized `UN-3291` sharps/biohazard container barcode in `SPA-06` reconciled against weighed `EWC 18 01 03*` *MoTAT* manifests (`research044`). |
| **`P3-41`** | **S1** | Performing high-risk FTR traction/electrotherapy when Responsible Physician is off-campus | Interlocks high-risk FTR equipment release with the Responsible Physician's active on-campus biometric PDKS status (`or designated backup MD`). |
| **`P3-42`** | **S1** | Kids thermal pool chlorine/pH drift (`stricter pediatric Ministry bounds`) | Enforces tight pediatric bounds (`Free Cl 1.0–1.5 ppm`, `pH 7.0–7.4`, `Temp <=33.0°C`) with instant turnstile lock. |
| **`P3-43`** | **S1** | Couples massage room booked with mismatched therapist gender preferences | Evaluates `therapist_gender_pref` independently per companion (`Husband -> Male/Any`, `Wife -> Female Only`) inside the 4D solver. |
| **`P3-44`** | **S1** | Using uncertified or expired thermal mud (*Peloid*) batch in treatment cabins | Blocks cabin barcode scan if `peloid_batch.ministry_lab_cert_valid == FALSE`. |
| **`P3-45`** | **S0** | *Kasaba Market* variable-weight butcher delivery (`+15%` pre-auth vs actual scale weight) | `fn_settle_catch_weight_market_order()` executes an atomic single-reference partial capture for `min(actual_scale_try, preauth_try)` and immediately releases the unused hold. |
| **`P3-46`** | **S1** | Non-fasting international guests or young children dining 45m before Ramadan *İftar* | Operates a dedicated screened **Daytime / Kids Dining Zone** while keeping the main 1,800-cover *İftar* hall staged for *Akşam Ezanı*. |
| **`P3-47`** | **S1** | Villager *e-Müstahsil* cumulative purchases exceeding **GVK Art. 54** commercial farmer size | Tracks cumulative annual purchases per villager TCKN and alerts Accounting if statutory small-farmer thresholds are approached. |
| **`P3-48`** | **S1** | Anaphylactic guest at Open Buffet where cross-contamination risk exists on tongs | Guest taps wristband at Buffet Info Kiosk to highlight green safe dishes and can request a **Sealed Back-Kitchen Allergen-Safe Plate** directly to their table. |
| **`P3-49`** | **S1** | Supplier substituting a sub-ingredient batch whose Halal certificate expired | Validates `GTIN + Lot Expiry + Halal Cert Expiry` at `WMS-03` dock scan. |
| **`P3-50`** | **S1** | Carcass breakdown where total weight matches (`0% loss`) but *Bonfile* is missing (`swapped with mince`) | Enforces per-cut anatomical yield tolerance bands (`e.g., Tenderloin must be 1.6%–2.2% of carcass weight`), flagging any sub-cut anomaly to Cost Control. |
| **`P3-51`** | **S1** | Returnable 19L polycarbonate water carboys (*Damacana*), beer kegs & gas cylinders | Tracks returnable container deposits (`Depozitolu Kap / Palet Defteri GL 126/326`) across vendors and apartments. |
| **`P3-52`** | **S1** | MICE Banquet where 520 guests walk in on a 500-pax guarantee (`5% buffer clause`) | Enforces contracted `5% Kitchen Preparation Buffer` (`525 plates staged`) and captures organizer tablet signature on the spot for `Pax > 500` overage billing. |
| **`P3-53`** | **S0** | Employee with multiple concurrent wage garnishments (**İİK Art. 83** Priority Waterfall) | `fn_calculate_iik83_garnishment_waterfall()` deducts: (1) **Ongoing Monthly Alimony (*Nafaka*) 100% first**, (2) **25% (`1/4`) of remaining post-alimony net pay** to the oldest FIFO *İcra* file, and (3) voluntary advances from the unencumbered remainder. |
| **`P3-54`** | **S0** | Guest moving from Apartment `B3-204` to Villa `V-08` mid-stay while connected to 5651 Wi-Fi | Fires an automated **RFC 5176 RADIUS `CoA-Request` (Change of Authorization)** re-binding the active MAC/IP session to the new room and re-pairing the new Villa's Smart TV `mDNS` cast group! |
| **`P3-55`** | **S1** | Assigning night shifts (`> 7.5 hours` between `20:00–06:00`) without written tourism worker consent | Enforces **Law No. 4857 Art. 69** (Tourism/Security/Health exception requires signed `night_work_over_7_5h_consent = TRUE` in `hr_employees`). |
| **`P3-56`** | **S1** | Terminated employee locked out of *Lojman* dormitory before packing personal belongings | Revokes ERP/POS/Back-of-House access immediately (`<1s`) while granting a **4-Hour Supervised Lojman Packing Window** accompanied by Lojman Supervisor. |
| **`P3-57`** | **S1** | Construction subcontractor unpaid worker wages (**4857 Art. 36** *Ücret Garanti*) | Requires subcontractor bank payroll *Dekont* match for all site-turnstile workers before releasing monthly *Hakediş*. |
| **`P3-58`** | **S1** | Ministry of Trade *DYS* grant rejection due to missing bank SWIFT currency code | Validates 4-way match (`Contract <-> Invoice <-> Bank SWIFT DAB <-> Target Country Ad Proof`) before marking a claim `READY_FOR_DYS`. |
| **`P3-59`** | **S1** | Guest requesting KVKK Art. 11 erasure 2 months after checkout while VUK requires 5–10y tax retention | Destroys marketing/preference keys immediately while moving statutory invoice/KBS fields into the **Access-Locked Statutory Cold Vault (`ROLE_TAX_AUDITOR_ONLY`)** until the VUK/1774 retention period expires. |
| **`P3-60`** | **S0** | Using fingerprint/face biometric scanners for staff PDKS attendance (`KVKK Art. 6 Proportional Data Principle`) | Following **KVKK Board Precedent Decisions**, staff PDKS turnstiles use **Cryptographic MIFARE DESFire EV3 Badges + Anti-Passback + Random Camera Audit Snapshot** (`zero raw biometric template storage!`). |

---

### 42.2 Summary of the 40-Scenario End-to-End Chaos Verification Matrix (`T-01` to `T-40`)
* **`T-01` to `T-15` (Phase-2 Core Chaos Scenarios — `research008`):** Concurrent Lock-Off parent/child booking race, unassigned category over-allocation, mid-stay KDV rate change from 10% to 12%, father/son shared-phone ElektraWeb import, invalid TCKN checksum at check-in, 14-day *Cayma Hakkı* premature payment attempt, offline wristband double-spend, 48h continuous DND escalation, and Night Audit crash recovery.
* **`T-16` to `T-40` (Phase-3 Cross-Domain Chaos Scenarios — `research040`):**
  * `T-16`: OTA VCC stay extension + minibar charge attempt on Window 1.
  * `T-17`: Tour Operator `EB1` guest name-swap 48h before August arrival.
  * `T-18`: *Kapalı Sokaklar* `Model A` boutique purchase exceeding guest's pre-authorization.
  * `T-19`: Foreign FTR patient `KDV 13/l` (`0% VAT`) all-inclusive package unbundling + mid-stay fever pause.
  * `T-20`: *TİTCK* Pharma Congress physician checking in with spouse + child (`DBL - SGL` split + UBL XML sanitization).
  * `T-21`: 15-year-old attempting to sign Zipline / Ski Room DIN waiver without parent wristband tap (`TMK Art. 16`).
  * `T-22`: Deceased Timeshare Owner's 3 heirs attempting conflicting elections on Week 28 (`TMK Art. 640`).
  * `T-23`: Buyer wiring *Senet* payment at `16:45` on maturity date while note is at Bank for collection (`TTK Art. 714` protest recall).
  * `T-24`: Proxy holder uploading 400 proxies (`> 5%` cap) at KMK Annual General Assembly (`KMK Art. 31`).
  * `T-25`: Emergency pull-cord triggered inside a deadbolted *Aile Banyosu* private thermal suite.
  * `T-26`: Women's Thermal Wing daytime pipe burst requiring male plumber entry (`3-Point NFC Sweep + Escort`).
  * `T-27`: Pro football camp kit bag entering laundry with an unremoved Lithium-Ion Catapult GPS pod.
  * `T-28`: *Kasaba Market* `2.00 kg` meat order pre-authorized at `+15%`, weighed at `1.84 kg` on Digi scale.
  * `T-29`: Ramadan 1,800-cover simultaneous *İftar* wave + `03:15 AM` silent *Sahur* delivery to DND apartment.
  * `T-30`: Villager delivering wild foraged *Kanlıca* mushrooms via *e-Müstahsil* without mycologist sign-off.
  * `T-31`: Kartalkaya `17:00` return ski coach missing 1 morning passenger (`Mountain Stranding Alert`).
  * `T-32`: Guest attempting Express Check-Out on room TV while rented skis are still in their locker.
  * `T-33`: Smart-Room `TEMPORARY_AWAY` setback when parents tap into Spa while Grandmother stays in apartment with baby.
  * `T-34`: Guest moving from Apartment `B3-204` to Villa `V-08` while streaming on 5651 Wi-Fi (`RADIUS CoA`).
  * `T-35`: State Protocol Minister checking in under `INCOGNITO_ALIAS` and visiting *Revir* for medical care (`Ring 0`).
  * `T-36`: Subcontractor requesting monthly *Hakediş* EFT with expired SGK *Borcu Yoktur* certificate (`Law 5510`).
  * `T-37`: Accounting attempting to write off an *E-TUYS* `0% VAT` chiller in Year 3 (`5-Year Disposal Lock`).
  * `T-38`: Employee payroll run with simultaneous Alimony (`Nafaka`), 2 *İcra* files, and a salary advance (`İİK Art. 83`).
  * `T-39`: Off-campus VIP transfer van dispatch on November 20th with summer tires still mounted (`Bolu Winter Tire Gate`).
  * `T-40`: 24-hour Bolu blizzard severing external fiber trunk during Friday 450-unit mass turnover (`Patroni Local Edge Survival`).


---

## 43. Ministry of Transport `U-ETDS` Highway Manifest Gate, TÜRSAB Law No. 1618 & Coinless Arcade `e-Ticket` Prize WMS
*Detailed in [`research023`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md)*

* **Zero-Touch Ministry of Transport `U-ETDS` (*Ulaştırma Elektronik Takip ve Denetim Sistemi*) & TÜRSAB Law No. 1618 Gate (`GX-07` & `OPS-12`):**
  * Whenever any resort vehicle carrying guests (Airport VIP Mercedes Vito, Kartalkaya Ski Coach, Abant/Yedigöller Excursion Bus, or Pro Sports Team Bus) exits the campus onto public highways, Panoptesh automatically compiles the verified passenger manifest (`TCKN/Passport, Full Name, Seat No, Driver TCKN, TÜRSAB Voucher, Guide Kokart No`) and transmits it via SOAP/REST to **`servis.turkiye.gov.tr` (`U-ETDS`)** at `T - 30m`.
  * **Main Gate ANPR Barrier Interlock (`chk_uetds_gate_release`):** The Main Gate exit barrier **refuses to open** for an excursion/transfer bus until `uetds_sefer_referans_no IS NOT NULL` is received and the QR road manifest prints at the gatehouse—eliminating roadside Jandarma/Ministry traffic fines.
* **Coinless RFID Arcade Redemption `e-Ticket` Pooling & Prize Shop WMS Depletion:**
  * Skill-game tickets won on arcade machines accumulate digitally on the child's MIFARE DESFire EV3 wristband (`wristband_eticket_balance`), allow sibling ticket pooling at the Prize Counter, and atomically deplete barcoded plush/gift SKUs from the Game Center Retail Sub-Depot (`WMS-04`).


---

## 44. Nightly 32-Invariant Verification Engine (`INV-01`..`INV-32`), 18-Protocol `HIL` Virtual Campus Emulator & 30-Day Shadow Cutover
*Detailed in [`research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md)*

### 44.1 The 32 Nightly Mathematical & Statutory Invariants (`gov_nightly_invariant_audit_runs`)
Every Night Audit run (`03:00 AM`) executes `fn_run_nightly_32_invariants()` across the entire database and seals the result with a SHA-256 Merkle Root (`chk_zero_invariant_failures`):
* **Financial & Tax Integrity (`INV-01`..`INV-08`):**
  * `INV-01`: 3-Ledger Trial Balance (`Guest + City + Deposit == GL Control 108.01 + 120.01 - 380.01`, variance $\equiv 0.00\text{ TRY}$).
  * `INV-02`: Double-Entry Journal Symmetry ($\sum \text{Debit} \equiv \sum \text{Credit}$ per voucher).
  * `INV-03`: USALI 12th Ed. Departmental P&L $\equiv$ Turkish `THP Class 6/7` Statutory Income Statement (`0.00 TRY` variance).
  * `INV-04`: `10% KDV` (`Room/F&B`) + `2% Konaklama Vergisi` (`GL 360.04`) computed on independent net bases (never taxed-on-tax).
  * `INV-05`: `KDV 13/l` (`0% VAT Code 351`) clinical FTR lines strictly require Foreign Passport + Ministry Certificate + `ICD-10` plan (`P3-02`).
  * `INV-06`: *TİTCK* Pharma Congress `Window 1` UBL-TR XML contains `0` companion PII strings (`P3-03`).
  * `INV-07`: Wristband ledger balance $\equiv$ Opening + Top-Ups $-$ Captures $-$ Refunds (`0` negative balances).
  * `INV-08`: *Kapalı Sokaklar* `Model A` third-party shop charges never exceed verified pre-auth or escrow balance (`P3-01`).
* **PMS, Lock-Off & Statutory Identity (`INV-09`..`INV-13`):**
  * `INV-09`: Zero overlapping `CHECKED_IN` stays on the same physical unit (`EXCLUDE USING gist`).
  * `INV-10`: Mutual exclusion between Lock-Off Parent (`3+1`) and Child (`2+1` + `1+0`) inventory.
  * `INV-11`: `100%` of in-house companions (`including infants`) have `kbs_status = 'TRANSMITTED'` within 60s of check-in (`Law 1774`).
  * `INV-12`: All child pricing & PEGI ratings evaluated via `fn_age_completed_months(birth_date, check_in_date)`.
  * `INV-13`: Women-only thermal zones & female *Lojman* blocks have `0` unescorted male staff entries during active hours (`P3-26`).
* **Timeshare, KMK HOA & Legal Lifecycle (`INV-14`..`INV-18`):**
  * `INV-14`: Sum of active + reserved *Tapu* fractions per unit $\le 1.000000$ (`26/26` or `50/50`).
  * `INV-15`: `100%` of post-*Cayma* proceeds (`Day 0–14`) remain locked in `GL 380.09 Escrow` (`TKHK Art. 50`).
  * `INV-16`: KMK *Aidat* late-fee accrual strictly follows Simple Monthly `5%` Interest on unpaid principal (`KMK Art. 20`, `0` compound interest).
  * `INV-17`: Deceased owner deeds (`TMK Art. 640`) have `0` unilateral transfers without `100%` heir unanimity (`P3-29`).
  * `INV-18`: Lock-Off shared utility meter billing never exceeds `KMK_Daily_Climate_Ceiling × Stayed_Days` (`P3-09`).
* **Medical Spa, Geothermal SCADA, WMS, Ski Room & HR/CAPEX (`INV-19`..`INV-32`):**
  * `INV-19`..`INV-22`: Ashvin 4D Spa zero resource overlap + `15m` sanitization; *Aile Banyosu* `NFC_SANITIZE_TAP` between drain & fill; Geothermal `Wellhead >= 3.0 bar` & `Reinjection >= 99.5%`; Pool turnstile locked whenever `Free_Cl` or `pH` out of band.
  * `INV-23`..`INV-25`: Kitchen `Cook-Chill` ZPL print blocked unless `+65°C -> <=+10°C` in `<=120m`; Butchery sub-cut cost sum $\equiv$ carcass invoice (`0.00 TRY` loss); Bar full-for-empty bottle QR match.
  * `INV-26`..`INV-32`: Minor waiver parental tap (`<216m`, `P3-05`); Ski Room checkout hold on unreturned gear; Payroll `İİK Art. 83` waterfall (`P3-53`); Subcontractor *Hakediş* SGK clearance (`Law 5510`); Sequential Stamp Tax register (`P3-06`); *MoTAT* waste oil `>=65%` mass-balance & medical waste `<=48h`; Bolu winter tire mandate (`Nov 15 – Apr 15`, `T-39`).

### 44.2 18-Protocol Hardware-in-the-Loop (`HIL-01`..`HIL-18`) Virtual Campus Emulator & 30-Day Shadow Cutover
* **18 Emulated Hardware & Statutory Buses (`sim_campus_hil_cluster`):** Deterministically emulates Mifare DESFire EV3 turnstiles/SALTO locks (`HIL-01`), Beko 300 TR GMP3 ØKC POS (`HIL-02`), KNX thermostats (`HIL-03`), M-Bus heat/water meters (`HIL-04`), Geothermal Wellhead SCADA (`HIL-05`), Pool ORP/Cl/pH analyzers (`HIL-06`), 46 *Aile Banyosu* PLC valves (`HIL-07`), Bolu ANPR cameras & weighbridge (`HIL-08`), Wintersteiger `ISO 11088` binding testers (`HIL-09`), BLE/RS-232 scales (`HIL-10`), Zebra ZPL printers (`HIL-11`), Jandarma `KBS` (`HIL-12`), GİB `UBL-TR` (`HIL-13`), SGK `MEDULA V3` (`HIL-14`), Ministry of Transport `U-ETDS` (`HIL-15`), `İYS` / WhatsApp BSP (`HIL-16`), TCMB / 6-Bank Host-to-Host (`HIL-17`), and Toxiproxy 48-hour fiber-cut fault injection (`HIL-18`).

---

## 45. 7-Authority Turkish Government Inspection Readiness Simulator (`65 Statutory Audit Assertions`) & *KVK 32/A Tevsi Yatırım* Tax Engine
*Detailed in [`research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md)*

* **65 Automated Daily Statutory Assertions Across 7 Inspecting Ministries (`EXEC-06`):**
  1. **Ministry of Culture & Tourism (`INSP-TUR-01..09`):** *2634 Sayılı Kanun*, GSTC Stage-3 Carbon/Water KPIs, price-tariff board parity, and fire-door integrity.
  2. **Ministry of Health & Provincial Health Directorate (`INSP-HLT-01..11`):** *Kaplıcalar Yönetmeliği* wellhead/pool chemistry, *Legionella* quarterly cultures, `SKAT` green-flag ambulances, and Ashvin FTR physician licenses.
  3. **Ministry of Agriculture & Forestry (`INSP-AGR-01..10`):** *5996 Sayılı Kanun* `72-hour` witness sample (*Şahit Numune*) QR retention, cold-room continuous probes, and *Cook-Chill* logs.
  4. **Ministry of Labor & SGK (`INSP-LAB-01..10`):** *4857 & 6331 Sayılı Kanun* `11h` rest / `7.5h` night cap, `İSG-KATİP` high-hazard construction/boiler certificates, and subcontractor *Borcu Yoktur* letters.
  5. **Jandarma, Police (`KBS`) & BTK (`5651`) (`INSP-JAN-01..07`):** `100%` in-house guest + staff *Lojman* `KBS` match and RFC 3161 signed `5651` Wi-Fi DHCP logs.
  6. **Ministry of Trade (`INSP-TRD-01..09`):** *6502 TKHK Art. 50* 14-day *Cayma Hakkı* escrow lock (`100%`), 16-pt bold handwritten date/signature OCR check, and *Bina Tamamlama Sigortası* match.
  7. **Ministry of Treasury & Finance — *GİB / VDK* (`INSP-FIN-01..09`):** *VUK / KDV / KVK* `e-Fatura/e-Arşiv` sequence continuity, `2% Konaklama Vergisi`, `9/10` VAT withholding, and *E-TUYS* 5-year asset disposal lock.
* **1-Click `120-Second` Gatehouse Digital Inspection Binder (`fn_generate_inspector_gate_binder`):** When ministry inspectors present credentials at the Main Gate, the GM/Compliance Officer selects the authority in `EXEC-06` and generates a cryptographically signed ZIP/PDF binder in `< 120 seconds`.

---

## 46. Construction Subcontractor Progress Billing (*Taşeron Hakediş*) THP Journal Engine & 120-Point Unit Commissioning (*Geçici Kabul*)
*Detailed in [`research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md)*

* **Automated Monthly *Taşeron Hakediş* Waterfall (`FIN-06`):**
  * Computes laser-verified BoQ *Yeşil Defter / Metraj* gross progress + TÜİK escalation $-$ `15%` Advance Amortization (`GL 179`) $-$ `10%` Cash Performance Retention (`GL 326`) $-$ Owner-Supplied *E-TUYS* Rebar/Concrete Over-Wastage Penalty $-$ Subcontractor Worker Cafeteria Turnstile Meals (`P3-16`) & Site Sub-Meter Electricity $-$ Multi-Year Construction `5% GVK Art. 42 Stopaj` (`GL 360.01`) $-$ `4/10 KDV Tevkifatı (KDV2 Code 601)` (`GL 360.02`) $-$ `9.48‰` Stamp Tax (`P3-06`), with hard EFT release block until SGK *Borcu Yoktur* + Minimum Labor Ratio (`6.75% Asgari İşçilik`) are verified.
* **120-Point New Apartment/Villa Commissioning Checklist (*Geçici Kabul*) & Automatic Capitalization (`fn_commission_and_capitalize_unit`):**
  * Enforces 120 granular checks across **MEP (001–030)**, **Smart Building KNX/M-Bus/Wi-Fi 6/5651 (031–060)**, **Acoustic/Thermal Envelope (061–090)**, and **Housekeeping Deep-Clean + 68-Piece *Daire Demirbaş* (091–120)** before flipping the unit to `RENTABLE_IN_PMS` and transferring costs from `GL 258 Yapılmakta Olan Yatırımlar` to `GL 252 Binalar / 253 Tesis, Makine ve Cihazlar / 255 Demirbaşlar`.

---

## 47. Master Retrospective Index of All 52 Specification Documents (`llm-notes/`) & Architectural Reasoning Trail

All deep-dive competitor teardowns, mathematical proofs, statutory analyses, ASCII wireframes, and PostgreSQL 17.11 / ClickHouse schemas are version-controlled in `/Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/`:

| File Name in `llm-notes/` | Domain & Retrospective Architectural Purpose |
| :--- | :--- |
| [`handoff.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/handoff.md) | Master architectural handoff, guardrails, and retrospective evolution log. |
| [`elektra_guests.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/elektra_guests.md) | Legacy ElektraWeb guest schema sample & messy phone/TCKN baseline. |
| [`research001.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research001.md) | Phase-1 Core PMS, Ledger & Narven Campus Baseline Architecture. |
| [`research002_guests_folios_pos_fnb.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research002_guests_folios_pos_fnb.md) | Guest Identity Graph, Multi-Window Folios & F&B POS Foundations. |
| [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research003_god_view_collaboration_bi.md) | Executive God-View, Constant Panel, Task Collaboration & BI Foundations. |
| [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md) | Proposals, Dynamic Upsell Engine & Multi-Depot Warehouse Foundations. |
| [`research005_spa_activities_iot_channels.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_spa_activities_iot_channels.md) | Medical Spa, Activities, Smart Campus IoT & Channel Manager Foundations. |
| [`research006_ai_copilot_analytics_fiscal_nightaudit.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research006_ai_copilot_analytics_fiscal_nightaudit.md) | Zero-PII AI Copilot, Analytics, Turkish Fiscal E-Docs & Online Night Audit. |
| [`research007_workforce_crm_legal_lifecycle.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research007_workforce_crm_legal_lifecycle.md) | Workforce Management, Omnichannel CRM & Legal Contract Lifecycle. |
| [`research008_opus_redteam_phase2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research008_opus_redteam_phase2.md) | Phase-2 Adversarial Red-Team Report (98 Findings Closed + PG 17.11 Verified). |
| [`research009_competitor_matrix_turkish_global_pms.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research009_competitor_matrix_turkish_global_pms.md) | Exhaustive PMS Competitor Teardown (ElektraWeb, Opera, Sedna, Modhotel) & 125 PMS Reports. |
| [`research010_competitor_timeshare_hoa_resale_club.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research010_competitor_timeshare_hoa_resale_club.md) | Deeded Timeshare (*Devremülk*), ClubPoints, RCI/II, KMK HOA, Sub-Meters & ROFR Resale. |
| [`research011_mice_banquet_groups_b2b_tour_operators.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research011_mice_banquet_groups_b2b_tour_operators.md) | MICE, Banquet BEOs, Group Rooming Lists & B2B Tour Operator Contracts. |
| [`research012_procurement_costcontrol_fnb_kitchen_ops.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research012_procurement_costcontrol_fnb_kitchen_ops.md) | Procurement, Cost Control, Butchery Yield & Central Kitchen Operations. |
| [`research013_guest_experience_crm_iot_bms_concierge.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research013_guest_experience_crm_iot_bms_concierge.md) | Guest Experience, Omnichannel Concierge, Smart Room IoT & BMS. |
| [`research014_rms_yield_fixed_assets_quality_reputation.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research014_rms_yield_fixed_assets_quality_reputation.md) | AI Total-RMS, Yield Optimization, Fixed Assets, Quality (DÖF) & Reputation. |
| [`research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research015_pbx_callcenter_omnibooking_kiosk_digitalkey.md) | SIP PBX (`800` Ext.), Call Center, Booking Engine, Lobby Kiosk & BLE/NFC Key. |
| [`research016_competitor_spa_wellness_balneotherapy_clinic.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research016_competitor_spa_wellness_balneotherapy_clinic.md) | Ashvin Health & Thermal SPA, FTR Clinic, *Aile Banyoları* & Pool SCADA. |
| [`research017_accounting_finops_treasury_budget_usali.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research017_accounting_finops_treasury_budget_usali.md) | Turkish THP Accounting, USALI 12th Ed., Treasury & Rolling Budgets. |
| [`research018_security_guard_patrol_fleet_sustainability_esg.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research018_security_guard_patrol_fleet_sustainability_esg.md) | Campus ANPR Gate, Guard Patrol, Wooden-Villa Hot-Work Permits & ESG. |
| [`research019_ui_screen_catalog_shortcuts_role_views.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research019_ui_screen_catalog_shortcuts_role_views.md) | 115-Screen UI Architecture, Keyboard Shortcuts & 20-Role RBAC/Maker-Checker Matrix. |
| [`research020_fnb_pos_kds_banquet_table_service_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research020_fnb_pos_kds_banquet_table_service_deep_dive.md) | Multi-Concept F&B POS, KDS, *Kasaba Market*, BLE Liquor & Buffet Waste AI. |
| [`research021_housekeeping_engineering_hr_payroll_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research021_housekeeping_engineering_hr_payroll_deep_dive.md) | Housekeeping 68-Item Checklists, UHF Laundry, CMMS & Turkish Payroll/PUANTAJ. |
| [`research022_it_cybersecurity_5651_dr_offline_edge_architecture.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research022_it_cybersecurity_5651_dr_offline_edge_architecture.md) | Law No. 5651 Logger, Zero-Trust VLANs & 48-Hour Offline Edge DR Architecture. |
| [`research023_animation_arcade_excursions_seismic_mustering_preconstruction.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research023_animation_arcade_excursions_seismic_mustering_preconstruction.md) | Coinless Arcade `e-Ticket`, Excursions (`U-ETDS`), AFAD Seismic Mustering & Off-Plan Escrow. |
| [`research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research024_channel_manager_ota_gds_metasearch_b2b_api_deep_dive.md) | Native 2-Way Channel Manager, GDS, Metasearch Bidding & VCC Auto-Charge. |
| [`research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research025_ai_copilot_frontier_delta_godview_analytics_deep_dive.md) | Zero-PII AI Copilot (`T01`–`T45`), 20 Frontier AI Models (`M01`–`M20`) & God-View BI. |
| [`research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research026_guest_owner_superapp_pwa_kiosk_ux_deep_dive.md) | Guest & Deeded Owner Super-App (`APP-01`–`APP-07`), Kiosk (`KSK-01`) & IPTV (`TV-01`). |
| [`research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research027_multi_property_holding_consolidation_franchise_api_webhook_marketplace.md) | Multi-Property Holding Consolidation, Inter-Company Clearing & 65 Webhooks (`WH-01`–`WH-65`). |
| [`research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research028_mice_weddings_congress_tour_operator_contracting_deep_dive.md) | Pharma Congress (*TİTCK*), Weddings, Sports Camps & European/CIS Tour Operator Contracts. |
| [`research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research029_international_health_tourism_sgk_medula_geriatric_rehab_deep_dive.md) | International Health Tourism (`KDV 13/l`), SGK `MEDULA V3` FTR (`A/B/C`) & Geriatric Rehab. |
| [`research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research030_forest_villas_glamping_equestrian_agriculture_pet_hotel_deep_dive.md) | Forest Villas, Firewood Packages, Adventure Park, Equestrian FEI, *e-Müstahsil* & Pet Hotel. |
| [`research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research031_government_incentives_turquality_yatirim_tesvik_inspection_readiness_deep_dive.md) | State Grants (*DYS / E-TUYS / KVK 32/A / İŞKUR*) & 7-Authority 65-Point Inspection Simulator. |
| [`research032_procurement_wms_costcontrol_butchery_central_kitchen_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research032_procurement_wms_costcontrol_butchery_central_kitchen_deep_dive.md) | 68-Depot WMS, Weighbridge, Butchery Carcass Yield, *Cook-Chill* HACCP & Menu Engineering. |
| [`research033_accounting_finops_usali_thp_e_transformation_treasury_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research033_accounting_finops_usali_thp_e_transformation_treasury_deep_dive.md) | Turkish THP <-> USALI Dual-Mapping, GİB E-Transformation, *Tevkifat* & *TMS 29* Inflation. |
| [`research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research034_employee_housing_lojman_shuttle_servis_uniform_zimmet_deep_dive.md) | Staff *Lojman* Matrix, Bolu Commuter *Servis* Optimizer, UHF Uniforms & 6-Point *İlişik Kesme*. |
| [`research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research035_retail_leasing_kapali_sokaklar_concessionaires_ciro_kirasi_deep_dive.md) | *Kapalı Sokaklar* Commercial Leasing, *Ciro Kirası* (`MAG vs. %`), Wristband Split & Consignment. |
| [`research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research036_winter_ski_room_iso11088_din_kartalkaya_shuttle_apresski_deep_dive.md) | Winter Ski Room (`ISO 11088 DIN`), Heated Boot Lockers & Kartalkaya Shuttle Anti-Stranding. |
| [`research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research037_callcenter_cro_telemarketing_whatsapp_iys_paybylink_deep_dive.md) | 40-Seat Hospitality `CRO`, *Devremülk* Telemarketing, `İYS` Gate & WhatsApp 3DS `Pay-by-Link`. |
| [`research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research038_iot_bms_smart_campus_5651_cybersecurity_offline_mesh_dr_deep_dive.md) | Smart Campus KNX/BACnet (`-18°C` Frost Guard), M-Bus Leak Cut, 12-VLAN & Patroni Edge DR. |
| [`research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research039_halal_family_tourism_ramadan_bayram_smiic_privacy_deep_dive.md) | Conservative Family & Halal Tourism (`OIC/SMIIC 9`), Female-Wing Interlocks & Ramadan *İftar/Sahur*. |
| [`research040_opus_redteam_phase3.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research040_opus_redteam_phase3.md) | Phase-3 Cross-Domain Adversarial Red-Team Audit (`P3-01`..`P3-60` Closed + Chaos `T-16`..`T-40`). |
| [`research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research041_fixed_assets_capex_subcontractor_hakedis_unit_commissioning_deep_dive.md) | CAPEX Construction *Taşeron Hakediş*, `GL 258` Capitalization & 120-Point *Geçici Kabul* Engine. |
| [`research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research042_reputation_sikayetvar_lqa_mystery_shopper_state_protocol_deep_dive.md) | Reputation (*Şikayetvar* `15m` SLA), In-Stay Recovery, LQA 850-Point Audits & State Protocol VIPs. |
| [`research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research043_rms_open_pricing_fplos_goppar_yield_midweek_solver_deep_dive.md) | AI Total-RMS (`TRevPAR`/`GOPPAR`), `FPLOS` Matrix, Thermal Mid-Week Solver & Dynamic Comp-Set. |
| [`research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research044_water_treatment_aat_motat_medical_waste_campus_fleet_utts_deep_dive.md) | Wastewater (`AAT`) SCADA, *MoTAT* Medical/Hazardous Waste & 45-Vehicle Fleet (`UTTS`/Snowplow). |
| [`research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research045_kids_club_smiling_babies_teen_esports_pegi_workshops_deep_dive.md) | 4-Tier Kids Club (*Smiling Babies / Mamahane*, Dual-RFID Custody, Kiln Tracker & `PEGI` E-Sports). |
| [`research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research046_synthetic_digital_twin_hil_emulator_shadow_cutover_deep_dive.md) | 365-Day Synthetic Campus Simulator, 18-Protocol `HIL` Emulator, 32 Invariants & 30-Day Shadow Run. |
| [`research047_complete_255_report_columns_formulas_filter_encyclopedia.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research047_complete_255_report_columns_formulas_filter_encyclopedia.md) | Complete Column-Level & Formula Encyclopedia for All 255 Reports (`RPT-001`–`RPT-255`). |
| [`research048_complete_150_table_erd_foreign_key_index_dictionary.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research048_complete_150_table_erd_foreign_key_index_dictionary.md) | Master Data Dictionary, Mermaid ERDs, Foreign Keys & Index Catalog Across 150+ Tables. |
| [`research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md) | Complete 115-Screen UI Wireframe, Button-Action, Keyboard Shortcut & API Binding Encyclopedia. |
| [`research050_legacy_migration_elektraweb_netsis_riser_data_cleansing_playbook.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research050_legacy_migration_elektraweb_netsis_riser_data_cleansing_playbook.md) | Legacy Migration (`ElektraWeb + Netsis + Riser`), 15-Anomaly Cleansing & Shadow Cutover Playbook. |
| [`research_erp_fiscal.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_erp_fiscal.md) | Turkish Statutory Tax, GİB UBL-TR, e-Ledger (`e-Defter`), *Konaklama Vergisi* & ERP Baseline. |
| [`research_timeshare.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_timeshare.md) | Turkish *Devremülk* (`KMK Art. 57–65` & `TKHK Art. 50`) Legal & Operational Baseline. |
| [`research_redteam_critique.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research_redteam_critique.md) | Phase-1 Initial Red-Team Structural Critique & Remediation Notes. |


---

## 48. 15 Mission-Critical Reconciliation Materialized Views (`MV-01`..`MV-15`), Zero-PII Tokenization Boundary & Legacy Cutover Matrix
*Detailed in [`research047`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research047_complete_255_report_columns_formulas_filter_encyclopedia.md), [`research048`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research048_complete_150_table_erd_foreign_key_index_dictionary.md), [`research049`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research049_complete_115_screen_wireframes_buttons_shortcuts_api_bindings.md), and [`research050`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research050_legacy_migration_elektraweb_netsis_riser_data_cleansing_playbook.md)*

### 48.1 The 15 Real-Time Reconciliation Materialized Views (`MV-01` to `MV-15`)
| MV ID | Materialized View Name | Engine | Primary Reconciliation & Statutory Guarantee |
| :--- | :--- | :--- | :--- |
| **`MV-01`** | `mv_three_ledger_gl_control_recon` | PostgreSQL 17.11 | Asserts `Guest + City + Deposit == GL 108.01 + 120.01 - 380.01` (`0.00 TRY` variance). |
| **`MV-02`** | `mv_kbs_inhouse_mismatch_matrix` | PostgreSQL 17.11 | Diffs physical in-house beds/cribs (`pms_reservation_companions`) against active `KBS` police records. |
| **`MV-03`** | `mv_kmk_aidat_arrears_simple_interest` | PostgreSQL 17.11 | Computes `KMK Art. 20` simple `5%/month` late penalty capped at `100%` of principal (`zero compound interest`). |
| **`MV-04`** | `mv_fnb_avt_recipe_cost_variance` | ClickHouse 24.8 | Compares theoretical POS recipe BOM depletion against physical blind-inventory + weighbridge (`WMS`). |
| **`MV-05`** | `mv_clubpoints_ifrs15_liability_roll` | PostgreSQL 17.11 | Tracks deferred revenue (`GL 380.05`) per point-issuance cohort, redemption, and breakage recognition. |
| **`MV-06`** | `mv_medula_health_tourism_claim_aging` | PostgreSQL 17.11 | Reconciles `SGK MEDULA V3` `Grup A/B/C` sessions (`SÜDGE` vein-verified) and `KDV 13/l` (`0% VAT`) dossiers. |
| **`MV-07`** | `mv_kapali_sokaklar_ciro_kirasi_recon` | PostgreSQL 17.11 | Computes `MAX(MAG_Rent, α · Net_Turnover)` and separates `Model A` pass-through vs. `Model B` consignment VAT. |
| **`MV-08`** | `mv_cayma_14day_escrow_compliance` | PostgreSQL 17.11 | Verifies `100%` of funds collected within 14 days of deed signing remain frozen in `GL 380.09 Escrow`. |
| **`MV-09`** | `mv_titck_pharma_congress_firewall` | PostgreSQL 17.11 | Audits *TİTCK* Congress folios (`SGL` to Sponsor `W1`, `DBL-SGL` to Physician `W2`, zero companion PII in XML). |
| **`MV-10`** | `mv_turizm_payi_konaklama_vergisi_ws` | PostgreSQL 17.11 | Prepares monthly `2% Konaklama Vergisi` (`GL 360.04`) and `7.5‰ / 3.75‰ TGA Turizm Payı` tax bases. |
| **`MV-11`** | `mv_bank_pos_valor_mdr_arbitrage` | PostgreSQL 17.11 | Audits slip-by-slip bank POS valor release dates (`+1..+38d`), MDR commissions, and early-unblock spreads. |
| **`MV-12`** | `mv_rental_pool_owner_withholding_net` | PostgreSQL 17.11 | Computes owner Rental Pool payout waterfall (`Gross - OTA - HK - 25% Mgmt Fee - 20% GVK Art. 70 Stopaj`). |
| **`MV-13`** | `mv_taseron_hakedis_sgk_retention_gate` | PostgreSQL 17.11 | Tracks construction *Hakediş* progress, `15%` advance amortization, `10%` retention, `4/10` KDV2, and SGK clearance. |
| **`MV-14`** | `mv_godview_flash_usali_live_1m` | ClickHouse 24.8 | Sub-second 1-minute rollup of Occupancy, `ADR`, `RevPAR`, `TRevPAR`, `GOPPAR`, and departmental labor cost %. |
| **`MV-15`** | `mv_geothermal_phe_fouling_mass_balance` | ClickHouse 24.8 | Tracks wellhead extraction vs. reinjection mass balance (`>=99.5%`) and heat-exchanger fouling resistance $R_f(t)$. |

### 48.2 Zero-PII Tokenization Boundary (`pii_vault.*` vs. Operational Schema) & 15-Anomaly Legacy Cleansing
* **Strict Cryptographic PII Isolation (`Rule 13` & `Rule 3-ter`):**
  * All direct personal identifiers (`TCKN`, `Passport No`, `Full Legal Name`, `Phone`, `Email`, `Address`, `Clinical Anamnesis Notes`, `Biometric Hash`) reside **exclusively** inside the isolated `pii_vault.*` schema encrypted with per-subject AES-256-GCM keys (`pii_vault.pii_subject_keys`).
  * All 135+ operational tables (`public.*`) and all 15 ClickHouse OLAP tables reference only opaque **`guest_token_uuid`** / **`employee_token_uuid`** tokens and non-identifying demographic buckets (`age_months`, `country_iso2`, `vip_tier`), guaranteeing that AI Copilot tools (`T01`–`T45`) and BI analysts never touch raw PII.
* **15-Anomaly Legacy Cleansing Pipeline (`ElektraWeb + Netsis + Riser -> Panoptesh`, `research050`):**
  * Quarantines and resolves duplicate guest profiles, over-issued historical *Tapu* fractions (`>26/27`), unlinked *Senet* notes, compound-interest *Aidat* errors, orphaned OTA advances (`GL 380`), negative warehouse stock, unclosed POS checks, undated ClubPoints, missing `İYS` timestamps, legacy paper vouchers, *Kıdem* date drifts, fixed-asset depreciation drifts, open *Taşeron* retentions, active mid-stay FTR cure plans, and silent DESFire EV3 wristband re-keying during the **30-Day Parallel Shadow Run**.
