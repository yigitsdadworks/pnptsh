# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 2: Shared Core Architecture & The 7 Cross-Department Backbone Engines

> **Document Role in the Multi-File Specification:**
> * **Step 1 — [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/FINAL_PRODUCT_OUTLINE.md):** Master Catalog of the **20 Departments, 157 Staff Positions + 8 External Personas, Competitor Mapping, 192 Screens, and 32 Report Families** (*What exists and who uses it*).
> * **Step 2 — [`STEP_2_CORE_BACKBONE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_2_CORE_BACKBONE.md) (This Document):** The shared architectural logic, deployment topology, integration contracts, and the **7 Cross-Department Backbone Engines** that power all 20 departments (*How the system works as one unified organism*).
> * **Step 3 — Departmental Cluster Specifications (`STEP_3A` to `STEP_3F`):** Detailed screen-by-screen workflows, business rules, edge cases, and data models for each departmental cluster.

---

## 1. Core Infrastructure & Integration Decisions

Before detailing the 7 internal engines, the platform's physical deployment, external connectivity, and hardware posture are governed by five foundational architecture rules:

### 1.1 Hybrid Cloud + On-Site Facility Edge Server (`Active/Passive HA + Inventory Lease Architecture`)
Hospitality and forest/thermal resort properties cannot afford operational paralysis when external fiber/internet connections drop—nor can they rely on a single un-redundant local PC.
* **Topology & High Availability (`HA`):**
  * Panoptesh runs a **Turkish-Region Cloud Control Plane** (`satisfying Law No. 7499 KVKK data-residency and VUK e-document archival rules`) paired with an **On-Site Facility Edge Server (`Active/Passive HA Pair` with synchronous local replication and UPS/generator backup)** installed on the resort's `LAN`, plus a **Secondary 4G/5G Cellular WAN Failover** reserved for statutory (`KBS / e-Fatura`) and payment traffic.
  * If both local Edge nodes ever suffer a simultaneous hardware catastrophe while internet is up, terminals can switch to a **Cloud-Direct Degraded Mode** via an authority-handover token (`RPO = 0, RTO <= 5 minutes`).
* **Day-to-Day Operation (`<2ms` LAN Speed):** All on-property staff terminals, Touch POS stations, Kitchen KDS screens, Gate tablets, and Turnstiles talk directly to the local Facility Edge Server over the resort LAN, while the Edge Server continuously replicates transactions to the Panoptesh Cloud in real time using **Hybrid Logical Clocks (`HLC`)** and server-side statutory timestamps.
* **WAN Outage Survival & Inventory Lease Protocol (`Zero Split-Brain Overbooking`):**
  * **Continues 100% Uninterrupted on LAN:** Room Rack (`PMS-01`), Check-In/Out (`PMS-03`), `Kale Kilit` Card & Wristband Encoding (`PMS-04`), Folio Billing (`PMS-05`), All Restaurant/Bar Touch POS (`FNB-01`), Kitchen KDS (`FNB-02`), Housekeeping Mobile (`OPS-02`), Spa & *Aile Banyoları* (`SPA-01/05`), Kids Club Custody (`GX-02`), Main Gate (`SEC-03`), Emergency Muster (`SEC-05`), and locally cached Downtime Report Packs (`EXEC-08`, mirrored onto $\ge 2$ battery-backed reception/security laptops/tablets with local key escrow).
  * **Inventory Lease (Escrow) Split During WAN Partitions (`Connected Lock-Off Root-Tree Partitioning`):** When a WAN partition is detected, remaining sellable inventory per `Date × Category` is automatically split into an **`Edge Lease`** (consumed by Front Desk walk-ins, stay extensions, and day-use-to-overnight conversions, default `20%`) and a **`Cloud Lease`** (consumed by incoming OTA / Direct Web bookings, default `80%`), partitioned along **disjoint connected root trees of the Lock-Off `DAG` (`physical_unit.wan_partition_lease_owner ∈ {'EDGE', 'CLOUD'}`)** so Edge and Cloud never allocate overlapping parent/child halves of the same composite villa. Neither side can consume the other side's leased unit trees without an explicit `SUPERVISOR_PIN_OVERRIDE`, eliminating split-brain double-selling.
  * **4G/5G Statutory Failover Routing & Edge Queueing (`EXEC-06A`):** When primary fiber drops while the secondary 4G/5G cellular WAN interface is healthy, policy-based routing immediately steers `EXEC-06A` statutory traffic (`Jandarma KBS / EGM Polis KBS` arrival/departure notifications and `GİB e-Fatura / e-Arşiv` transmissions) over the 4G/5G link. If both fiber and cellular WAN are down, outbound `KBS`, Special Integrator e-documents (using pre-allocated **Edge-Prefix Gapless Fiscal Series** and locally generated `ETTN` UUIDs), OTA availability pushes (`PMS-11`), and `Logo REST API` voucher pushes (`FIN-01`) queue durably on the Edge Server; any checked-in `stay_id` remaining `QUEUED_OFFLINE` for `> 2 hours` raises a `P1` statutory alert on `EXEC-01B`.

### 1.2 Zero-Middleman Native 2-Way Channel Manager & Self-Hosted PCI Vault (`PMS-11`)
To eliminate recurring third-party channel-manager and payment-proxy percentage fees, Panoptesh builds **100% direct, native 2-way XML/REST connectors** in `PMS-11`:
* **Core Global OTA & Bedbank Connectors (`Tier-1 Global Switches`):**
  1. **Booking.com Connectivity API (`OTA XML / JSON`)** — Sequence-numbered ARI (`Availability, Rates, Restrictions`) deltas, Reservations, Modifications, Cancellations, and Virtual Credit Card (`VCC`) metadata.
  2. **Expedia Group Lodging Supply API (`EQC / AR & Booking Retrieval`)**.
  3. **Airbnb Homes & Boutique/Resort API** — Critical for multi-bedroom villas, Lock-Off residences, and *Devremülk* Rental Pool (`TS-10`) inventory.
  4. **Hotelbeds (`APItude`) & WebBeds** — Core global B2B wholesale bedbank switches that hundreds of downstream global travel agencies pull from.
  5. **Google Hotel Center (Direct Rates & Free Booking Links)** — Feeds direct booking rates directly into Google Search/Maps into `WEB-01`.
* **Core Turkish Domestic OTA & B2B Tour Operator Switches (`Tier-1 Local Market`):**
  1. **SAN TSG (`Sejour / Paximum / Hotel2Sejour`)** — The primary B2B tour operator switch in Turkey connecting hundreds of inbound/domestic tour operators directly into `PMS-14-INB` and `PMS-11`.
  2. **ETS Tur / Odamax Extranet & XML API**.
  3. **Jolly Tur / Setur / Tatilbudur B2B Connectors**.
  4. **HalalBooking API** — Key international/regional feeder channel for conservative family & thermal resorts (`Narven`).
* **Self-Hosted Isolated PCI-DSS Tokenization Vault (Zero Percentage Proxy Fees):**
  * Panoptesh includes a dedicated, network-isolated **Self-Hosted PCI-DSS Tokenization Vault Microservice** (`storing raw OTA guest card / VCC PANs in an isolated encrypted vault and returning only a non-sensitive token + activation/max-amount metadata to the main PMS database`).
  * Vendor certification paperwork (`3–6 month track`) runs in parallel with Alpha development so Beta launches with zero middleman fees.

### 1.3 Bidirectional Automated `Logo REST API` Integration (`Single Bank & Tax Authority`)
All accounting, bank-collection, and payroll data exchange between Panoptesh and `Logo` runs automatically over the **2-Way `Logo REST API`** (with deterministic external reference keys `panoptesh_ext_ref_uid` and **Query-Before-Retry** idempotency in `EXEC-06A`):
* **Panoptesh $\rightarrow$ `Logo REST API` (Automated Outbound Push):**
  * Daily Night Audit Revenue & Cash/POS Journals (`Mahsup Fişleri` after `PMS-10-IA` Income Audit sign-off, respecting `Logo` `e-Defter` period-lock status).
  * Pre-formalized Sales Invoices (`e-Fatura / e-Arşiv` carrying their **locked GİB `ETTN`** and mapped to `Logo`'s pre-formalized e-document status fields so `Logo` records the ledger entry without re-transmitting to GİB).
  * 3-Way Matched Supplier Purchase Invoices (`from WMS-03`), Foreign-OTA Commission Reverse-Charge (`KDV-2`) vouchers (`from FIN-12A`), and summarized `150` Stock Receipt / `740` Monthly Cost-of-Sales consumption vouchers (`from WMS-08`).
  * Validated 1:1 B2B/Corporate/Supplier/Tenant/Owner `Cari` master cards (while keeping transient B2C guests consolidated under *Muhtelif Müşteriler* with attached daily e-Arşiv/ÖKC summary evidence lists).
  * Monthly Payroll Input Batches (`regular/overtime hours, Denkleştirme balances, mid-month salary advances, and earning-code-tagged tip/commission items` into `Logo Bordro`).
* **`Logo REST API` $\rightarrow$ Panoptesh (Automated Inbound Pull — `Logo` Owns Bank Statements & Payroll Calculation):**
  * **Inbound Bank Wire & `Cari` Settlements (`Banka Tahsilatları`):** `Logo` is the single system of record for bank accounts (`102 Bankalar`) and `MT940` bank statement imports. Whenever an agency, corporate client, reservation guest, or *Devremülk* owner sends a bank wire (`HAVALE / EFT`), `Logo REST API` pushes/syncs the cleared `Cari Tahsilat` into Panoptesh (`FIN-05`, `PMS-02-DEP`, `TS-05`, `TS-08B`), automatically updating City Ledger aging, triggering *Kur Farkı* calculations, and firing **Urgent *Senet* Bank-Recall Alerts (`TS-05`)**.
  * **Inbound Overhead & Statutory Payroll Summaries (`Bordro Tahakkuk` + `Advance Ceilings`):** Pulls summarized `Logo`-only overhead expenses, monthly departmental `Bordro Tahakkuk` labor cost totals (`for real-time USALI GOP/GOPPAR in FIN-01`), and a pre-calculated per-employee **`advance_ceiling_amount`** (`so HR-03A enforces mid-month salary advance caps without storing individual staff salary PII in Panoptesh`).
  * **Inbound `e-Defter` Period-Lock Status:** Pulls active fiscal period lock states per `VKN / Firm` so post-lock adjustments automatically post to the current open accounting period.

### 1.4 Hardware Adapter Architecture (`Kale Kilit` Smart Locks & Resort Peripherals)
Panoptesh connects to on-site hotel peripherals via a two-tier hardware bridge (`EXEC-06B`): **(a) `station-usb-bridge`** running on each `VLAN 20` shift terminal for locally attached USB peripherals (`tabletop Kale Kilit encoders, USB MIFARE readers, and USB-HID Passport/TCKK OCR scanners`) and **(b) `edge-lan-hardware-service`** running active/active behind the Patroni Virtual IP (`10.10.0.10`) across both Edge Node A and Node B for all networked TCP/IP peripherals (`GMP-3 YN ÖKC terminals, turnstiles, ESC/POS kitchen printers, and ANPR cameras`):
1. **`Kale Kilit` Smart Hotel Locks & MIFARE Wristbands (`PMS-04`):**
   * Native integration with **Narven's `Kale` brand smart hotel locks and lock cards (`Kale Kilit` Hotel Lock Encoder SDK / USB & LAN encoders)** alongside waterproof MIFARE wristbands (`13.56 MHz`).
   * **Offline Lock vs. Wall-Updater Awareness:** Supports both standalone offline data-on-card `Kale` locks (using card validity windows, turnstile/lobby wall-updater re-tap activation for Queue-Rooms `PMS-07`, and reception re-encoding) and online wireless locks where installed.
2. **Passport & Turkish ID (`TCKK`) Scanners (`PMS-03`):** Standard USB-HID optical MRZ + OCR document readers (plus mobile camera OCR fallback).
3. **Fiscal `YN ÖKC / EFT-POS` Terminals (`PMS-06 / FNB-01`):** Bank-certified Turkish new-generation fiscal POS terminals (`Paygo, Beko, Ingenico, Hugin`) paired per terminal over **`GMP-3` / TCP-IP**.
4. **POS & Kitchen Printers (`FNB-01 / FNB-02`):** Standard Ethernet (`LAN ESC/POS`) thermal printers alongside touch Kitchen Display (`KDS`) screens.
5. **Pluggable Multi-Vendor Lock Adapter (`EXEC-06B`):** Modular interface supporting `Kale Kilit` out-of-the-box for Narven and adaptable to `SALTO`, `Assa Abloy VingCard`, or `Dormakaba` for future hotel clients.

---

## 2. The 7 Shared Cross-Department Backbone Engines

Every screen across all 20 departments is built on top of **7 shared core engines** so business rules are never duplicated or contradicted between modules:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                     PANOPTESH SHARED CORE BACKBONE (STEP 2 ENGINES)                     │
├───────────────────────────────────────────┬────────────────────────────────────────────┤
│ ENGINE 1: Hybrid Cloud + Facility Edge    │ ENGINE 2: 360° Identity, Household &       │
│           HA, Lease & Offline Survival    │           Multi-Persona Profile Graph      │
├───────────────────────────────────────────┼────────────────────────────────────────────┤
│ ENGINE 3: Composable Inventory, Lock-Off  │ ENGINE 4: Zero-Middleman Channel Manager   │
│           Max-Flow & 5D Time-Slot Solver  │           & TO Contract Price-Check Engine │
├───────────────────────────────────────────┼────────────────────────────────────────────┤
│ ENGINE 5: Universal Folio, Wristband      │ ENGINE 6: Bidirectional Logo REST API      │
│           Wallet & Multi-VKN Tax Router   │           Accounting, Bank & Payroll Bridge│
├───────────────────────────────────────────┴────────────────────────────────────────────┤
│ ENGINE 7: Two-Tier Policy Toggle, Maker-Checker & Immutable Audit Governance Engine    │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Engine 1: Hybrid Cloud + Facility Edge HA, Lease & Offline Survival Bus
* **What It Does:** Keeps the on-site `Panoptesh Facility Edge Server (Active/Passive HA)` and the `Panoptesh Cloud` synchronized while guaranteeing conflict-free local resort operation during internet outages.
* **Core Logic:**
  1. **Local-First Command Execution & `HLC` Ordering:** All on-premise stations connect to the local Facility Edge Server (`<2ms` LAN latency). Device-level offline queues (`IndexedDB` on HK/Security/WMS mobile devices) replay as **state-machine-validated commands** (never blind last-write-wins overwrite) ordered by Hybrid Logical Clocks (`HLC`), while all financial and statutory timestamps (`Business Date Rollover, e-Arşiv Date, Day-15 Cayma Unlock`) are strictly enforced by the NTP-locked Edge/Cloud server clock.
  2. **Inventory Lease Protocol (Preventing Partition Overbookings):** During a WAN outage, remaining sellable inventory per `Date × Category` is partitioned into an `Edge Lease` (for local walk-ins, stay extensions, and day-use conversions) and a `Cloud Lease` (for OTA/Web bookings). Upon reconnection, leases merge deterministically and push a fresh ARI delta to `PMS-11`.
  3. **Rolling 15-Minute Emergency Downtime Pack (`EXEC-08`):** Every 15 minutes, the Edge Server pushes encrypted PDF/HTML snapshots of the 6 critical emergency packs (`In-House Guest List, Arrivals/Departures, Open Folio Balances, Severe Allergy Roster, Kids Club Custody List, Building Emergency Evacuation Muster List`) to $\ge 2$ designated battery-backed reception and security laptops/tablets with local decryption key escrow.

---

### Engine 2: 360° Identity, Household & Multi-Persona Profile Graph (`PMS-09`)
* **What It Does:** Unifies a person's identity across Hotel Stays, *Devremülk* Deeds, Spa Day-Passes, Restaurant Visits, and B2B Contacts with strict `KVKK` data classification.
* **Core Logic:**
  1. **Single Golden Profile (`person_id`):** Keyed by verified `TCKN` (Turkish citizens), **`YKN` (`99...` Foreign Resident ID in Turkey — critical for Health Tourism `KDV` eligibility checks in `SPA-04`)**, or `Passport + Nationality + Birthdate + dob_precision (DAY | MONTH | YEAR)` (handling partial `XX/00` birthdates on certain foreign passports), plus an identity-document history table for passport renewals.
  2. **Multi-Persona Badges on One Identity:** Holds `Transient Guest Profile` (with policy-toggled **Do-Not-Rent / Blacklist flag**), `Deeded Timeshare / HOA Owner Profile`, and `Household & Guardian Graph` (spouse, children, and authorized Kids Club pickup guardians, plus court-ordered custody restriction flags).
  3. **Privacy-Safe Medical, Allergy & Safety Propagation (`KVKK` Compliant):** Severe food allergies propagate to `FNB-01/02/10` and `GX-02`; mobility/evacuation assistance needs propagate to `SEC-05`; and clinical thermal contraindications (`from SPA-02`) surface at `SPA-01 / GX-04` turnstiles as a generic **`MEDICAL_SAFETY_HOLD`** badge without exposing raw clinical diagnoses to non-medical staff.

---

### Engine 3: Composable Inventory, Lock-Off Max-Flow & 5D Time-Slot Solver
* **What It Does:** Unifies overnight accommodation inventory, composite Lock-Off suites, annual *Devremülk* deeded calendars, divisible convention halls, and sub-facility appointments under one conflict-free mathematical solver.
* **Core Logic:**
  1. **Lock-Off `DAG` & Bipartite Max-Flow Feasibility Solver (`PMS-01-CFG / PMS-12`):**
     * Because composite Parent availability (`P1 = {A1, B1}, P2 = {A2, B2}`) is not a simple `min(Category A, Category B)` count (`if A1 and B2 are sold, 0 Parents are available even though 1 A and 1 B remain`), Panoptesh evaluates per-date composite availability using a **Bipartite Matching / Max-Flow Feasibility Check** over physical unit-nights.
     * Accepting a category-level booking on `PMS-11 / WEB-01` requires that a valid physical unit-night matching remains feasible across all nights of the stay.
  2. **Timeshare (*Devremülk*) Legal Regime & Period Calendar (*Dönem Takvimi*) Overlay (`TS-01`):**
     * Enforces **`634 KMK Art. 59`** (`deeded Devremülk periods must be >= 15 days/year`) vs. **`6502 TKHK Art. 50`** (`right-to-use club periods`), stores fractional shares as exact integer numerators over fixed denominators (`e.g., n / 24 or n / 52`, eliminating floating-point drift), and manages **staggered block changeover days (`Fri / Sat / Sun`)**, **Annual Maintenance Weeks (*Bakım Haftası*)**, and 53rd-week rules.
  3. **5D Sub-Facility Resource & Utility-Capacity Solver (`SPA-01 / SPA-05 / GX-06 / GX-15 / PMS-13A`):**
     * Simultaneously locks **`[1. Physical Cabin/Suite/Court] × [2. 1..N Qualified/Gender-Matched Staff] × [3. Shared Mobile Equipment] × [4. Post-Session Drain/Clean/Turnaround Buffer] × [5. Shared Thermal Water / Utility Refill Capacity Pool]`** (`ensuring 30 Private Family Baths do not exceed geothermal hot-water refill flow simultaneously`).

---

### Engine 4: Zero-Middleman Channel Manager & Tour Operator Contract Price-Check Engine
* **What It Does:** Synchronizes sequence-numbered ARI deltas across direct OTA/Turkish switches (`PMS-11`) and audits incoming B2B Tour Operator vouchers against complex Turkish resort contracts (`PMS-14A / PMS-14-INB`).
* **Core Logic:**
  1. **Sequence-Numbered ARI Delta Push (`PMS-11`):** Pushes availability (computed by Engine 3's Lock-Off feasibility solver), rates, and changeover/MinLOS restrictions directly to Global Switches (`Booking, Expedia, Airbnb, Hotelbeds, Google`) and Turkish Switches (`Sejour/Paximum, ETS, Jolly, Setur, Tatilbudur, HalalBooking`).
  2. **Clamped Completed-Month Family Pricing (`0..215 Months`, `PMS-12-AGE`):** Evaluates child age in completed months with month-end/leap-year day clamping (`d_dob_eff = min(d_dob, days_in_month(d_ref))`) and configurable per-contract **`age_reference (ARRIVAL_DATE | BOOKING_DATE | EACH_NIGHT)`** and **`child_ordering (OLDEST_FIRST | YOUNGEST_FIRST)`**.
  3. **Automated Tour Operator Contract Price-Check (*Fiyat Kontrol*, `PMS-14-INB`):** Recalculates expected contract price in the contract's currency (`with configurable per-night vs. per-stay rounding and Decree 32 resident FX checks`), flagging any discrepancy before arrival and tracking a formal AR state machine (`EXPECTED -> VERIFIED_LOCKED -> REOPENED_AMENDED -> REBILLED`).

---

### Engine 5: Universal Folio, Wristband Wallet, Fiscal Series & Multi-VKN Tax Router
* **What It Does:** Governs every financial charge, stored-value wristband tap, package split, and fiscal document across the resort.
* **Core Logic:**
  1. **`1 Folio Window = 1 Seller VKN` & Gapless Fiscal Series Registry (`PMS-05 / FIN-02`):**
     * Every Folio Window (`W1..W8`) is bound to a single `seller_vkn`.
     * `FIN-02` maintains a **Gapless Fiscal Series Registry (`VKN × DocumentType × IssuingSystem [Cloud | EdgeOffline | Logo] × Year`)** with distinct 3-letter series prefixes so Edge offline checkouts, Cloud online invoices, and `Logo` invoices never collide in numbering.
  2. **Wristband Stored-Value Wallet Fiscal Point & Concurrency (`PMS-04 / FNB-01`):**
     * **Fiscal Point:** Loading money onto a Pre-Paid Wristband (`PMS-04 / SPA-01`) or Gift Card (`MKT-03`) records a **Stored-Value Liability (`340 / 380`)** with a non-fiscal top-up receipt; **the fiscal sale (`YN ÖKC Receipt / e-Arşiv`) and `KDV` are triggered at each outlet spend** under that outlet's `VKN` (preventing double taxation).
     * **Concurrency:** The Local Facility Edge Server is the single atomic authorizer for wristband balance & parental spend-cap reservations (`with an offline floor limit and hot-list push for handhelds`).
  3. **Effective-Dated Package & Tax Decomposition (`PMS-12-PKG / EXEC-04C`):**
     * All tax rates and bases are read from the **Effective-Dated Statutory Parameter Registry (`EXEC-04C`)**—never hard-coded (`e.g., Konaklama Vergisi = 1% from 1 May to 31 Dec 2026 under Presidential Decision 11263, reverting to 2% afterward, calculated on the full stay package base excluding KDV; All-Inclusive packages split Room 10% KDV + Food/Soft-Drink 10% KDV + Alcohol 20% KDV + Spa 20% KDV per YMM-approved ratios`).
     * Clinical Health Tourism services (`SPA-04`, `0% KDV` under `3065 KDVK Art. 13/l`) are never bundled inside hotel accommodation packages and are invoiced strictly on the Clinic VKN's dedicated Folio Window.

---

### Engine 6: Bidirectional `Logo REST API` Accounting, Bank & Payroll Bridge (`FIN-01 / HR-03A`)
* **What It Does:** Enforces the 5 strict boundary rules between Panoptesh and `Logo` over the 2-way `Logo REST API`:
  1. **Idempotent Operational Voucher Push + Period-Lock Guard:** Every outbound voucher/invoice carries a deterministic `panoptesh_ext_ref_uid`. On network timeout, `EXEC-06A` runs **Query-Before-Retry** against `Logo REST API` (`preventing duplicate vouchers`) and checks `Logo`'s `e-Defter` period-lock status (`posting prior-period reversals into the current open period if the prior month's e-Defter berat is already sealed`).
  2. **`Logo` Owns Bank Statements (`MT940`) $\rightarrow$ Syncs `Cari Tahsilat` to Panoptesh:** `Logo` is the single owner of `102 Bankalar` and `MT940` bank statement imports. Cleared bank wire collections (`from agencies, corporates, guests, and Devremülk owners`) are pulled from `Logo REST API` into Panoptesh (`FIN-05, PMS-02-DEP, TS-05, TS-08B`), triggering pro-rata *Kur Farkı* calculations (`matching the underlying invoice's KDV rate`) and *Senet* bank-recall alerts.
  3. **Single E-Document Issuer (`Locked GİB ETTN`) & `VUK 231/5` 7-Day Batch Guard:** Sales e-documents formalized by Panoptesh sync to `Logo` with their locked `ETTN` and pre-formalized status flags. Batch Agency Invoices (`FIN-05`) enforce the statutory **`VUK Art. 231/5` 7-day post-checkout invoicing deadline**.
  4. **Dual-Mode HOA (`Site Yönetimi`) & Tri-Party *Aidat Mahsup* Mandate:** Supports both **Mode 1: Non-KDV `634 KMK Site Yönetimi` (`issuing Aidat Tahsilat Makbuzu`)** and **Mode 2: Commercial Management Company VKN (`issuing KDV e-Fatura`)**, and executes Rental Pool $\rightarrow$ *Aidat Mahsup* (`TS-10`) under a signed **Tri-Party Assignment / Collection Mandate** captured in `APP-04 / TS-06`.
  5. **Zero-Salary-PII Payroll Bridge (`HR-03A / HR-07`):** `Logo Bordro` pushes each employee's pre-calculated `advance_ceiling_amount` to Panoptesh (`so Panoptesh never stores individual salary PII`), while Panoptesh pushes validated *Puantaj* hours, *Denkleştirme* balances, advances, and earning-code-tagged tip/commission distributions (`TIP_POOL, SERVICE_CHARGE_ART51, COMMISSION, INCENTIVE_NET_PROMISE`) to `Logo Bordro`.

---

### Engine 7: Two-Tier Policy Toggle, Maker-Checker & Immutable Audit Engine (`EXEC-03 / EXEC-04C / EXEC-05`)
* **What It Does:** Gives hotel management full operational flexibility while hard-guarding Turkish statutory compliance.
* **Core Logic:**
  1. **Tier 1 — Operational Policy Toggles (`Admin Configurable`):**
     * Modeled as `mode ∈ {STRICT_BLOCK, SUPERVISOR_PIN_OVERRIDE, WARNING_WITH_AUDIT_TASK, DISABLED}` + a rule-specific `action_payload JSON` (`e.g., route_to_clean_station_kds, post_folio_charge, offer_aidat_offset`).
  2. **Tier 2 — Protected Statutory Compliance Guards (`Super-Admin + Legal/YMM 2FA Tab`):**
     * Versioned, immutable-in-place statutory rules requiring Super-Admin 2FA + named Legal/YMM sign-off: `KBS` arrival/departure reporting (`Law 1774`), `634 KMK Art. 59` $\ge 15$-day deed minimum, `6502 TKHK Art. 50` dynamic 14-day cooling-off lock (`TS-03/04`), `TKHK Art. 4(5)` *Nama Yazılı Senet* & `Art. 19` acceleration rules (`TS-05`), `< 216 completed months` minor guardian co-signature (`GX-03`), `Law 4250` retail alcohol hours (`22:00–06:00`) & `<18` age guard (`FNB-03`), mandatory `SGK İşe Giriş` pre-shift gate across **all** rosters (`HR-01, SLS-02, SPA-10, GX-05`), unified outbound **`İYS` Commercial Message Gateway** (`MKT-01/04, GX-10/13`), and `KVKK` field-level encryption (`with crypto-shredding support for DSAR anonymization in EXEC-05/11`).
  3. **Configurable Time-of-Day Maker-Checker Delegation (`EXEC-13`):**
     * Routes high-risk approvals to daytime executives (`GM / CFO / FOM`) and delegates overnight operational approvals to the on-duty **Night Manager (`configurable window, default 23:00–07:00`)**.

---

## 3. Step 3 Execution Plan: The 6 Departmental Specification Clusters

| Step 3 File | Cluster Name | Covered Departments & All Cataloged Screen IDs |
| :--- | :--- | :--- |
| **[`STEP_3A_ROOMS_CRS_FRONT_OFFICE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md)** | **Cluster 3A: Rooms, Revenue, Channel Mgr, TO Contracting & Front Office (`47 Screens`)** | **Depts 02, 03, 04, 05, 06:** `PMS-01-CFG`, `PMS-12`, `PMS-12-RTE/POL/CAL/FC/GRP/PKG/AGE`, `PMS-11`, `PMS-02`, `PMS-15`, `PMS-14-INB`, `PMS-02-RES/DEP/WL`, `SLS-01`, `PMS-14A/B/C/SPO/CORP`, `PMS-08`, `PMS-13A/B`, `SLS-02`, `PMS-01`, `PMS-03`, `PMS-03-OUT`, `PMS-04`, `PMS-05`, `PMS-05-HIST`, `PMS-06`, `PMS-06-CLS`, `PMS-07`, `PMS-10`, `PMS-10-IA`, `PMS-16`, `PMS-17`, `PMS-09`, `GX-01`, `GX-10..13`, `OPS-03A/B` |
| **[`STEP_3B_TIMESHARE_DEVREMULK_HOA.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3B_TIMESHARE_DEVREMULK_HOA.md)** | **Cluster 3B: Deeded Timeshare (*Devremülk*), Rental Pool & `634 KMK` HOA (`14 Screens + Cross-Links`)** | **Dept 15 (`+ TS-09 & APP-04`):** `TS-01`, `TS-13`, `TS-02`, `TS-03`, `TS-04`, `TS-14`, `TS-05`, `TS-06`, `TS-07`, `TS-08A`, `TS-08B`, `TS-10`, `TS-11`, `TS-12` (`+ detailed cross-specs for TS-09 and APP-04`) |
| **[`STEP_3C_FNB_POS_KITCHEN_WMS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3C_FNB_POS_KITCHEN_WMS.md)** | **Cluster 3C: F&B POS, Kitchen KDS, Culinary, Procurement (`WMS`) & Cost Control (`27 Screens`)** | **Depts 09, 10, 14:** `FNB-01`, `FNB-10`, `FNB-03`, `FNB-06`, `FNB-07`, `FNB-09`, `FNB-11`, `FNB-12`, `FNB-13`, `FNB-02`, `WMS-10`, `FNB-05`, `WMS-05`, `WMS-06`, `WMS-07`, `FNB-14`, `WMS-01A/B`, `WMS-02`, `WMS-03`, `WMS-04`, `WMS-08`, `WMS-09A/B`, `WMS-11`, `WMS-12`, `WMS-13` |
| **[`STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md)** | **Cluster 3D: Thermal Spa, *Aile Banyoları*, Medical/FTR Clinic & Recreation / Kids (`23 Screens`)** | **Depts 11, 12, 13:** `SPA-01`, `SPA-05..13`, `GX-04`, `SPA-02`, `SPA-03`, `SPA-04`, `SPA-04B`, `GX-02`, `GX-03`, `GX-05`, `GX-06`, `GX-07`, `GX-09`, `GX-15`, `GX-16` |
| **[`STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md)** | **Cluster 3E: Housekeeping, *Demirbaş*, Technical (`CMMS`), Utilities & Security / Gate (`22 Screens`)** | **Depts 07, 08, 19:** `OPS-01`, `OPS-02`, `OPS-04`, `OPS-06..09`, `OPS-05`, `OPS-05-PM/LEG/NRG/PTW/FLT/GRD`, `TS-09`, `SEC-01..06`, `MED-01` |
| **[`STEP_3F_FINANCE_LOGO_HR_DIGITAL.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md)** | **Cluster 3F: Executive Governance, Operational Finance (`Logo REST API`), HR / *Puantaj*, Guest App & Direct Commerce (`59 Screens`)** | **Depts 01, 16, 17, 18, 20:** `EXEC-01A/B`, `EXEC-02..14`, `OPS-00`, `FIN-01..05`, `FIN-09`, `FIN-12`, `FIN-12A`, `FIN-13`, `FIN-15..17`, `HR-01..05`, `HR-07..12`, `APP-01..06`, `APP-08`, `CMS-01`, `KSK-01`, `WEB-01..03`, `MKT-01..04` |
