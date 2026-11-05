# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Top-Down System Architecture, Competitor Screen Mechanics, UI Delivery & Backend Execution Specification (v4.0)

**Previous Drafts & Red-Team Reviews:**
* Chronological Early Draft (`v1.0`): [`llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md)
* Departmental Hardware/Edge-Case Draft (`v3.0`): [`draft-2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/draft-2.md)
* Multi-Model Red-Team Audits: [`out-redteam/gpt.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/gpt.txt), [`out-redteam/argon-cleancontext.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/argon-cleancontext.txt), [`out-redteam/sonnet.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/sonnet.txt)

---

## Executive Purpose of This Document

Earlier iterations of this outline over-indexed on low-level physical/sensor edge cases (such as water temperatures, pipe-freeze valve percentages, fireplace burn counters, or hardware chip physics) at the expense of **how hospitality software actually works from top to bottom**.

This document (`v4.0`) establishes the **Top-Down System & Product Architecture** of Panoptes:
1. **Macro System Structure & Layered Boundaries:** How the multi-tenant SaaS cloud, optional local edge node, composable sub-facility engine, and third-party integrations are structured and separated into 5 buildable product layers.
2. **Competitor Screen & Workflow Benchmark:** How industry standards (**Oracle Opera Cloud, ElektraWeb, Mews, Protel, Oracle Simphony POS, Book4Time/TAC Spa, Riser Timeshare, and Logo/SAP**) structure their screens, where their UX and backend architectures break down in complex hotels/resorts, and how Panoptes solves those exact workflows.
3. **Screen-by-Screen UI Delivery:** The exact screen layouts, navigation patterns, data grids, split-screen drawers, action bars, and user flows for every module.
4. **Backend Execution, State Machines & Data Architecture:** How API services, state transitions, database transactions, background workers, and event buses execute behind every screen action—incorporating all critical architectural, legal, and operational fixes identified in the `out-redteam/` reviews.

---

# PART I: TOP-DOWN SYSTEM STRUCTURE, PRODUCT LAYERS & GLOBAL UI/UX SHELL

## Chapter 1: Macro System Architecture & The 5 Successive Product Layers

### 1.1 Core Architectural Thesis: A Property as a Composable Graph of Capabilities
Standard hotel PMS platforms (*Mews, Cloudbeds, standard Opera*) assume a hotel is simply a list of **Rooms** and **Reservations**, forcing properties to bolt on 5–8 disconnected third-party databases for POS, Spa, Kids Club, Timeshare/HOA, Warehouse, and Accounting.

Panoptes models any hospitality property—from a **50-room boutique hotel** to a **1,500-unit thermal, ski, or timeshare resort (*Beta Validation Tenant #1: Narven*)**—as a **unified graph of Typed Composable Capabilities** sharing one identity layer, one financial sub-ledger, and one real-time event bus:

```mermaid
flowchart TB
    subgraph ClientLayer["1. Client & Screen Delivery Layer (Web / Tablet / POS / Kiosk / Mobile PWA)"]
        WebApp["Unified Staff Web App (React / Next.js)\nPMS • CRS • RMS • Finance • WMS • HOA • Admin"]
        TouchPOS["Touch POS & KDS Shell\nRestaurants • Bars • Minimarket • Spa Desk"]
        MobileOps["Staff Mobile PWA\nHousekeeping • Bell Desk • CMMS Tech • Activity Gate"]
        GuestWhiteLabel["White-Label Guest & Owner Portal\niOS/Android PWA • Lobby Kiosk • Smart TV"]
    end

    subgraph APIGateway["2. API Gateway, Auth & Tenant Isolation Layer"]
        Gateway["REST / GraphQL / WebSocket Gateway\nJWT Session + Seat License Check + Tenant Context Binding"]
    end

    subgraph CoreServices["3. Modular Backend Domain Services (Go / TypeScript / Python Workers)"]
        IdentitySvc["Identity, RBAC & Pseudonymous Vault Service"]
        FacilitySvc["Tenant & Composable Sub-Facility Engine"]
        InvRateSvc["Inventory, Lock-Off DAG & Rate/RMS Service"]
        ResFrontSvc["Reservation, CRS, Group/MICE & Front Office Service"]
        FolioFinSvc["4-Window Folio, Cashiering & Dual-Ledger Service"]
        POSSvc["F&B POS, KDS & Retail Clearinghouse Service"]
        SchedSvc["4D Resource Scheduler (Spa, Suites, Activities, Rentals)"]
        TimeshareHOASvc["Timeshare Contracts, ClubPoints & HOA/Aidat Service"]
        WMSSvc["Procurement, Multi-Depot WMS & Recipe BOM Service"]
        HRSvc["Workforce Roster, Attendance & Payroll Bridge Service"]
    end

    subgraph DataLayer["4. Data, Ledger & Event Persistence Layer"]
        PG["PostgreSQL 17.11 OLTP\nRow-Level Security (RLS) + GiST Constraints + Append-Only Ledgers"]
        PIIVault["Isolated PII Vault Schema\nPer-Subject Encryption + Statutory Retention Guards"]
        NATS["NATS JetStream Event Bus & Transactional Outbox"]
        CH["ClickHouse OLAP Analytics & Reporting Cubes"]
    end

    subgraph IntegrationEdge["5. Adapter Hub & On-Premise Hardware Bridge (Panoptes Bridge)"]
        CloudIntegrations["Cloud Integrators\nOTA Channel Mgr • E-Invoice (Özel Entegratör) • KBS/U-ETDS • Payment Gateway"]
        EdgeBridge["Local Property Bridge Daemon\nDoor Locks (SALTO) • Fiscal EFT-POS (GMP3) • MRZ Scanners • Turnstiles • BMS/SCADA Read-Only/Intent"]
    end

    ClientLayer --> APIGateway --> CoreServices
    CoreServices --> DataLayer
    CoreServices <--> NATS
    NATS <--> IntegrationEdge
```

### 1.2 The 5 Successive Product & Commercial Layers (Avoiding "Boiling the Ocean")
Per Red-Team findings (`gpt.txt Section 6` & `argon-cleancontext.txt RT-13`), Panoptes is architected and commercially packaged in **5 clean, decoupled product layers** so that a 50-room hotel never sees timeshare or commissary complexity, and engineering delivery progresses from a rock-solid core to specialist extensions:

| Product Layer | Commercial Package | Included Functional Modules | Target Customer |
| :--- | :--- | :--- | :--- |
| **Layer 1: Panoptes Foundation** | `CORE-PLATFORM` *(Mandatory)* | Multi-tenant organization/property management, Named-Seat & Terminal licensing engine, Role-Based Access Control (`RBAC`), Composable Sub-Facility Registry, Audit Trail, Maker-Checker Approval Engine, and Integration Adapter Framework. | All Tenants |
| **Layer 2: Hospitality PMS Core** | `PACK-PMS-CORE` *(Core MVP)* | Room/Unit & Lock-Off Inventory, Rate/Package Engine, Reservations & Group Rooming Lists, Tape Chart, Front Office Check-In/Out, `KBS` Police Reporting, 4-Window Folio & Fiscal Cashiering, Housekeeping & CMMS Task Board, and Core Financial Sub-Ledger (`USALI + Local GAAP/THP`). | Boutique Hotels, City Hotels, Standard Resorts |
| **Layer 3: Resort, POS & Guest Experience** | `PACK-RESORT-OPS` *(Add-On)* | Multi-Concept F&B Touch POS & KDS, 4D Spa/Hammam & Private Bath Suite Scheduling, Wristband/Card Credentialing, Kids Club & Activity Booking, and White-Label Guest App/Kiosk. | All-Inclusive, Thermal, Beach & Mountain Resorts |
| **Layer 4: Enterprise & Specialist Extensions** | `PACK-TIMESHARE-HOA` `PACK-WMS-ERP` `PACK-CLINIC` | Deeded Timeshare (*Devremülk*) & Vacation Club, KMK HOA (*Aidat*, Sub-Meters & Owner Rental Pool), Multi-Depot Warehouse (`WMS`) & Recipe Cost Control, Retail Tenant Leasing, Workforce Rostering, and Medical/FTR Clinic Billing. | Timeshare Villages, Mixed-Use Mega-Resorts, Medical Spa Hotels |
| **Layer 5: Intelligence, Hybrid Edge & Telemetry** | `PACK-AI-EDGE` *(Advanced)* | Open-Pricing RMS Solver, Pseudonymous AI Copilot & BI Studio, On-PremiseOffline Edge Sync Node, and BMS/Pool/Plant Telemetry Dashboards. | Enterprise Chains & Remote Mega-Campuses |

### 1.3 Typed Composable Sub-Facility Architecture (Replacing Arbitrary JSON Flags)
Instead of hardcoding specific venues (like *"Ashvin Spa"* or *"Macera Parkı"*) or creating an unmaintainable tangle of JSON flags (`gpt.txt Section 3.2`), the **Composable Sub-Facility Engine (`FacilitySvc`)** allows a tenant administrator to create any venue (`Spa, Hammam, Private Bath Suite, FTR Clinic, Kids Club, Zipline Park, Ski Rental Room, Restaurant, Minimarket, or Leased Boutique`) by composing **6 Typed Domain Capabilities**:

1. **`ProfitCenterCapability`:** Binds the sub-facility to a USALI 12th Ed. Schedule (`Rooms, F&B, Minor Operated Dept, Rentals & Other`), a local statutory GL account prefix (`THP 600.xx / 740.xx`), and tax rules (`VAT/KDV rate`, `Occupancy Tax applicability`).
2. **`BookableResourceCapability`:** Defines whether the venue schedules **Inventory Units** (`Nightly Rooms/Cabanas`), **Time-Slot Appointments** (`Therapist × Cabin × Equipment + Clean Buffer`), **Capacity Buckets** (`Kids Club age-tier headcount`, `Excursion bus seats`), or **Serialized Rental Gear** (`Skis, Bikes`).
3. **`POSCatalogCapability`:** Attaches a menu/product grid, modifier groups, barcode/scale rules, kitchen/bar preparation stations (`KDS`), and stock-depletion warehouse (`wms_depot_id`).
4. **`AccessControlCapability`:** Defines turnstile/door entry rules (`Required Entitlement/Ticket`, `Age-in-Months Min/Max`, `Gender Schedule`, `Dual-Guardian Custody Requirement`, `Signed Waiver Requirement`).
5. **`TaskWorkflowCapability`:** Defines automated operational handoffs (`e.g., Session End -> Trigger Housekeeping Sanitize Task -> Mark Ready`).
6. **`TelemetryAdapterCapability`:** Binds read-only BMS/SCADA sensor feeds (`Pool Cl/pH`, `Room Temp`, `Sub-Meter kWh/m³`) and configurable alert thresholds without putting life-safety hardware inside cloud database locks.

### 1.4 The 3-Layer Control & Resilience Boundary (Fixing Hardware & Offline Brittleness)
Directly addressing `gpt.txt (CRITICAL-03, HIGH-02)` and `argon-cleancontext.txt (RT-01, RT-03, RT-11)`:
1. **Business Software Never Acts as a Single Point of Failure for Life Safety:** Fire alarms, emergency egress turnstile free-wheeling, pool chemical dosing, and boiler pressure relief are controlled by **independent local hardware PLCs and hardwired dry-contact safety relays**. Panoptes reads their status and logs alerts, and can place a soft business hold on turnstiles, but physical safety never depends on a database query.
2. **Role-Authorized "Break-Glass" Overrides on All Hardware Gates (`RT-03`):** Whenever a workflow expects a hardware signal (such as a Maid NFC tap in a private bath, a kitchen blast-chiller probe reading, or a ski-binding tester packet), the UI always provides a **`[Break-Glass Supervisor Override]`** (`requires L2/L3 PIN/WebAuthn + reason code + optional photo`). A corroded NFC reader or broken probe wire never halts hotel operations; instead, the override unlocks the workflow immediately while auto-creating a P1 maintenance ticket.
3. **Contingent Deposit Holds Instead of Hard Checkout Blocks (`RT-11`):** If a guest is checking out to catch a flight while a rented item (`ski poles, bathrobe, villa kitchen item`) hasn't been scanned back yet, Panoptes **never blocks checkout**. It completes checkout in seconds and converts the missing item's replacement value into a **24-Hour Contingent Pre-Auth Hold** that automatically releases once staff scan the item.
4. **Explicit Cloud vs. Edge Offline Authority (`RT-01` & `HIGH-02`):** When a resort with an On-Premise Edge Node loses external internet (`WAN Outage`), the system does not claim "magical zero degradation on cloud APIs." Instead:
   * **Local Edge Authority:** Room key encoding, in-house folios, local POS/KDS, and internal room moves continue locally on the Edge cluster.
   * **Split-Brain Prevention (`Offline Contingency Lease Pool`):** When Cloud CRS loses Edge heartbeats for `> 60 seconds`, Cloud CRS automatically withholds a configurable safety buffer (`e.g., last 5% of each category + unsplit Lock-Off parents`) from OTAs, while Edge allocates new walk-in stays strictly from its reserved `OFFLINE_CONTINGENCY_POOL`.
   * **Queued External Sync:** Government reporting (`KBS, e-Fatura, U-ETDS`) and OTA inventory updates queue in the transactional outbox (`nats_jetstream_outbox`) and reconcile deterministically upon reconnection.

---

## Chapter 2: Competitor Screen Benchmark & Panoptes Global UI/UX Shell

### 2.1 How Our Competitors Function on Their Screens (And Why Users Struggle)
Before designing Panoptes's screens, we benchmarked the daily screen mechanics of the leading domestic and global hospitality platforms:

| Competitor Platform | How Their Screens & Navigation Function | Key UX & Backend Pain Points Panoptes Solves |
| :--- | :--- | :--- |
| **Oracle Opera Cloud** | **Search-First Modal Maze:** Users navigate a deep top mega-menu (`Bookings -> Reservations -> Look to Book` or `Front Desk -> Arrivals`). Opening a guest profile, routing rules, fixed charges, or traces opens **4 to 6 stacked modal popups** on top of each other. | • **Context Loss:** Receptionists lose sight of the Tape Chart while buried 5 modals deep.<br>• **Lock-Off Blindness:** Connecting suites (`Parent/Child`) rely on fragile background component-room batch jobs that lag during high-volume check-in.<br>• **Weak Local Compliance:** Needs third-party middleware bridges for Turkish `e-Fatura`, `KBS`, `GMP3 ØKC`, and `USALI <-> THP` dual accounting. |
| **ElektraWeb (Turkish Market Leader)** | **Dense ERP-Style Ribbon + Multi-Tab Data Grids:** Uses a collapsible left tree menu and dense top icon ribbons (`Add, Edit, Delete, Print, Excel, Actions`). Almost every screen is a multi-column DevExpress/Ag-Grid table with 20+ filter fields at the top and a 12-tab popup dialog for editing a reservation or folio. | • **Fragmented Silos:** Hotel PMS, Restaurant POS, Spa, and ERP/Accounting behave like separate sub-apps with inconsistent grids; **no native *Devremülk / KMK Aidat / Rental Pool* or multi-facility capability graph**.<br>• **Manual Folio Splits:** Splitting `KDV 13/l` medical lines, *TİTCK* congress companion differences, or OTA Virtual Credit Cards requires error-prone manual line dragging by cashiers. |
| **Mews PMS** | **Modern Consumer-Grade Timeline & Slide-Over Drawers:** Clean left navigation bar, smooth horizontal timeline (`Spaces`), and a right-hand slide-over drawer for reservation details and automated Stripe (`Mews Payments`) charging. | • **Built for Simple Urban/Boutique Hotels:** Lacks deep multi-facility resort operations—cannot natively run a 68-depot warehouse/butchery, a 4D medical/thermal spa with private bath valve cycles, complex B2B tour operator `EB1/EB2` advance contracts, or deeded timeshare/HOA ledgers. |
| **Oracle Simphony / Protel POS** | **Fixed-Button Grid Terminals:** Separate back-office configuration (`EMC`) and front-line touchscreen grids with hardcoded PLU buttons. | • **Disconnected Stock & Allergens:** Waiters cannot see live guest allergies from the PMS reservation or real-time FEFO recipe BOM stock depletion when ringing an order. |
| **Riser / SPI / Legacy Timeshare CRMs** | **Standalone Contract & Installment Tables:** Built like a basic real-estate installment tracker (`Customer -> Contract -> Senet List -> Aidat Table`). | • **Disconnected from Live Hotel PMS:** When a timeshare owner elects a Split-Week, banks to Points, or consigns their week to the Rental Pool, staff must manually re-key reservations into the hotel PMS, causing constant physical room collisions and *Aidat* arrears leakage at reception! |

### 2.2 Panoptes Unified UI/UX Application Shell (How Every Screen Is Delivered)
Panoptes combines **Mews's clean slide-over speed**, **ElektraWeb's high-density keyboard/grid power**, and **Opera's enterprise financial depth** into a single cohesive **4-Zone Application Shell**:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [Panoptes]  [Property: Narven Resort ▾] [Sub-Facility: All ▾]   [🔍 Cmd+K Global Search / Action]  [🔔 3] [👤] │ <- 1. TOP CONTEXT BAR
├──────────────┬───────────────────────────────────────────────────────────────────┬───────────────────────────┤
│ 2. ROLE NAV  │ 3. PRIMARY WORKSPACE CANVAS (Never Obscured by Stacked Modals)    │ 4. CONTEXTUAL INSPECTOR   │
│              │                                                                   │    DRAWER (Slide-Over)    │
│ ▸ Dashboard  │  [View: Tape Chart | Arrivals (142) | In-House (810) | Departures]│  ┌─────────────────────┐  │
│ ▾ Front Desk │  [Filters: Block ▾ | Unit Type ▾ | Status ▾ | Lock-Off ▾ | Quick] │  │ Res #94812 • CONF   │  │
│   • TapeChart│  ┌──────────────┬───────────┬───────────┬───────────┬───────────┐ │  │ Unit: B3-204 (2+1)  │  │
│   • Arrivals │  │ Unit / Node  │ Fri 06 Nov│ Sat 07 Nov│ Sun 08 Nov│ Mon 09 Nov│ │  ├─────────────────────┤  │
│   • In-House │  ├──────────────┼───────────┴───────────┼───────────┴───────────┤ │  │ [Guests] [Folio(4)] │  │
│   • Cashier  │  │ ▾ V-100 (3+1)│ [LOCKED BY CHILD A]   │ [Available - 14,200₺] │ │  │ [Packages] [Traces] │  │
│ ▸ CRS & Sales│  │  ├ V-100A 2+1│ [██ Kaya Family (2A+2C) ██]                   │ │  ├─────────────────────┤  │
│ ▸ RMS & Rates│  │  └ V-100B 1+0│ [██ Owner: Demir █████]                       │ │  │ • Adult 1: KBS ✅   │  │
│ ▸ HK & CMMS  │  │   B3-204 2+1 │           [██ Yılmaz Family (Check-In Ready) █]│ │  │ • Child 1 (74m): ✅ │  │
│ ▸ Spa & Rec  │  └──────────────┴───────────────────────────────────────────────┘ │  │ • Balance: 0.00 ₺   │  │
│ ▸ F&B & POS  │                                                                   │  │ [F4 Scan ID]        │  │
│ ▸ Timeshare  │  [Bottom Bulk Action Bar: 1 Selected -> Check-In | Encode Band]   │  │ [F5 Encode Band]    │  │
│ ▸ WMS & ERP  │                                                                   │  │ [F6 Open 4W Folio]  │  │
└──────────────┴───────────────────────────────────────────────────────────────────┴───────────────────────────┘
```

#### Core Screen Delivery Rules Across the Entire Platform:
1. **Zero Stacked Modals (`Single-Drawer Inspection`):** Clicking any room on the Tape Chart, any row in a Reservation/Folio/Stock grid, or any slot on the Spa Gantt opens the **Right-Hand Contextual Inspector Drawer (`Zone 4`)** with tabbed sub-views (`Summary, Guests/KBS, 4-Window Folio, Sub-Facility Bookings, Audit Log`). Users never lose sight of their primary workspace (`Zone 3`).
2. **Role-Scoped Left Navigation (`Zone 2`):** The sidebar dynamically renders only the modules enabled for the tenant (`lic_tenant_subscriptions`) and permitted for the logged-in user's role (`RBAC`).
3. **Global Command Palette & Keyboard-First Speed (`Cmd+K` & `F1–F12`):** Every front-desk and back-office action can be executed without touching the mouse:
   * `F1` Global Search / AI Assistant • `F2` New Reservation Quote • `F3` Availability Tape Chart • `F4` Scan Passport/ID & Send `KBS` • `F5` Encode Wristband/Keycard • `F6` 4-Window Folio Split • `F7` Cashier Payment (`GMP3 EFT-POS`) • `F8` Guest/Owner Golden Profile • `F9` Sub-Facility / Spa Slot Booking • `F10` Post Charge / Allowance • `F12` Emergency Roster.
4. **Live WebSocket State Synchronization (`Zero Manual Page Refresh`):** When a maid marks Room `B3-204` clean on her mobile tablet (`OPS-02`), the room badge on the Front Desk Tape Chart (`PMS-01`) flips from `DIRTY (Red)` to `READY (Green)` within `< 300ms` via NATS $\rightarrow$ WebSocket push.

---

# PART II: MODULE-BY-MODULE SCREEN DELIVERY & BACKEND EXECUTION

Each module below is specified from **Top-Down**: (1) **Competitor Screen Comparison**, (2) **Panoptes Screen Layout & User Actions**, and (3) **Backend Service, State Machine & Database Execution**.

---

## Module 1: Tenant Administration, Seat Licensing, Legal Rule Registry & Composable Sub-Facility Studio

### 1.1 Competitor Comparison
* **Opera Cloud / Protel:** Adding a new outlet, spa, or revenue center requires dozens of cryptic transaction codes (`Trx Codes`), package wrappers, and specialist consultant configuration across multiple legacy setup tables.
* **ElektraWeb:** Configuration is spread across dozens of flat parameter tables; legal/tax changes require manual updates across hundreds of rate definitions.
* **Panoptes Approach:** A guided **Sub-Facility Studio** that instantiates typed domain capabilities (`ProfitCenter + BookableResource + POSCatalog + AccessPolicy`) in one wizard, backed by a versioned **Legal & Parameter Rule Registry**.

### 1.2 Screen Delivery (`EXEC-03`, `EXEC-04`, `EXEC-05`)
1. **Screen `EXEC-04A` — Tenant Seat & Module Subscription Console:**
   * **Top KPI Cards:** `Active Named Seats (e.g., 38 / 45 Licensed)`, `Active Terminal Devices (24 / 30 Licensed)`, `Enabled Module Packs (PMS Core, Spa, Timeshare, WMS)`, `Edge Cluster Heartbeat (ONLINE - 12ms)`.
   * **Seat Allocation Grid:** Lists all staff accounts, assigned Role (`Receptionist, Cashier, Spa Coordinator, Accountant, Admin`), Seat Type (`Named User` vs. `Shift-Shared Terminal`), and `[Revoke / Reassign Seat]` actions.
2. **Screen `EXEC-04B` — Composable Sub-Facility Builder (Visual Wizard):**
   * **Left Panel (Property Topology Tree):** `Property Root -> Accommodation Wings -> Wellness & Spa Venues -> Recreation Venues -> F&B Outlets -> Retail & Leased Shops -> Utility Nodes`.
   * **Right Panel (4-Step Creation Wizard when clicking `[+ Add Sub-Facility]`):**
     * **Step 1 (Archetype & Identity):** Pick template (`Day Spa / Hammam`, `Medical FTR Clinic`, `Private Family Bath Suites`, `Kids Club`, `Adventure/Zipline Park`, `Ski/Equipment Rental`, `Restaurant/Bar`, `Minimarket`, `Leased Third-Party Shop`) and enter custom name (`e.g., "Ashvin Thermal Spa"` or `"Forest Zipline Park"`).
     * **Step 2 (Financial & Tax Mapping):** Select USALI Schedule (`e.g., Schedule 3A Spa`), Statutory GL Account (`600.03 / 740.03`), VAT/KDV Rate (`10%`, `20%`, or `0% Exemption Rule`), and Folio Routing default (`Window 2 Extras` or `Window 3 Medical`).
     * **Step 3 (Resource & Scheduling Rules):** Define bookable resources (`Cabins, Suites, Seats, Gear SKUs`), turnaround cleaning buffer (`e.g., 15 mins`), and operating hours (including optional `Women-Only / Men-Only / Mixed` schedule blocks).
     * **Step 4 (Access & Safety Policies):** Toggle turnstile rules (`Require Active Stay/Ticket`, `Age-in-Months Cutoff`, `Require Signed Adult/Minor Waiver`, `Require Guardian Co-Tap`).
3. **Screen `EXEC-04C` — Versioned Parameter & Legal Rule Registry:**
   * Displays all tax rates, child age brackets, HOA penalty rules, and statutory limits with explicit columns: `Rule Code`, `Value / Formula`, `Source Classification (STATUTORY_LAW vs. CONTRACT_TERM vs. PROPERTY_POLICY)`, `Legal Citation (e.g., KDV Art. 13/l, KMK Art. 20)`, `Effective From/To`, and `Approved By (Legal/CFO)`.
4. **Screen `EXEC-03` — Maker-Checker Approval Inbox:**
   * Split-screen view showing pending high-risk actions (`Rebate > Threshold`, `Rate Floor Override`, `Annual HOA Budget Run`, `Contract Cancellation`).
   * **Left:** Queue of pending proposals. **Right:** Snapshot diff (`Before vs. After`), financial impact preview, and `[Approve with 2FA]` / `[Reject]` buttons.

### 1.3 Backend Execution & Data Architecture
* **Service:** `FacilityAndGovernanceService`
* **Core Tables:** `tenants`, `properties`, `lic_tenant_subscriptions`, `lic_seat_assignments`, `tenant_sub_facilities`, `sub_facility_capabilities`, `gov_parameter_snapshots`, `gov_legal_rule_registry`, `gov_maker_checker_proposals`.
* **Backend Execution Rules:**
  * **Tenant Context Binding (`HIGH-03 Fix`):** Every authenticated API request extracts `tenant_id` and `property_id` strictly from the signed JWT/session token (never from client query strings) and executes `SET LOCAL app.current_tenant_id = ...` inside the PostgreSQL transaction, enforced by `FORCE ROW LEVEL SECURITY` on all tables and background workers.
  * **Snapshot Revalidation on Maker-Checker Execution (`HIGH-07 Fix`):** Every `gov_maker_checker_proposals` row stores `target_entity_version` and `parameter_snapshot_hash`. When a manager clicks `[Approve]`, the backend re-verifies inside a serializable transaction that the underlying reservation/folio/contract state has not mutated since the proposal was drafted (`optimistic concurrency check`); if mutated, it rejects execution with `ERR_STALE_PROPOSAL_STATE`.

---

## Module 2: Inventory Topology, Lock-Off Engine, Rate Plans & Revenue Management (`RMS`)

### 2.1 Competitor Comparison
* **Opera Cloud (`Component Rooms`):** Models a 3+1 Lock-Off Villa (`Parent`) made of a 2+1 (`Child A`) and 1+0 (`Child B`) using "Component Room" pseudo-categories. In practice, availability recalculation across component rooms is notorious for out-of-sync race conditions during simultaneous OTA bookings.
* **ElektraWeb:** Treats connecting rooms via manual "Linked Room" blocks or manual OOO blocks, requiring receptionists to manually block the parent room when a sub-room is booked.
* **IDeaS / Duetto RMS:** Powerful standalone pricing engines, but they price **rooms in isolation** (`RevPAR`) without knowing live weekday capacity in the property's Spa/Clinic or the exact completed-month age of children in family packages.
* **Panoptes Approach:** Native **Directed Acyclic Graph (`DAG`) Lock-Off Inventory** enforced at the database constraint level + an integrated **Open-Pricing & Child-Age Matrix Engine**.

### 2.2 Screen Delivery (`PMS-01` Setup, `PMS-02` Rate Grid, `PMS-12` RMS Workbench)
1. **Screen `PMS-01-CFG` — Physical Unit & Lock-Off Topology Builder:**
   * Visual tree/floorplan editor where admins define `Buildings / Blocks -> Floors -> Physical Units`.
   * Drag-and-drop **Lock-Off Composer:** Connect `Unit 101-A (2+1 Master)` + `Unit 101-B (1+0 Studio)` into virtual/physical parent `Unit 101-FULL (3+1 Grand Suite)`, automatically configuring sharedconnecting-door housekeeping tasks and shared M-Bus meter splitting rules.
2. **Screen `PMS-12` — Revenue Management (`RMS`) & Rate/Hurdle Grid:**
   * **Top Control Strip:** Date range selector (`30 / 90 / 365 Days`), Segment filter (`Retail BAR, OTA, B2B Tour Op, Package`), and `[Publish Rate & Hurdle Changes]`.
   * **Main Multi-Row Calendar Grid (inspired by Duetto + Mews Rate Grid):**
     * **Row Group 1 (Property Occupancy & Pickup):** `Total Occupancy %`, `On-The-Books (OTB) Rooms`, `7-Day Pickup Delta`, `Unconstrained Forecast`, `Competitor Rate Range`.
     * **Row Group 2 (Per Unit Category — e.g., `1+1 Residence`, `2+1 Thermal Suite`, `3+1 Lock-Off Villa`):**
       * `Available Physical Units` (dynamically reflecting Lock-Off splits!)
       * `Published BAR Rate (TRY / EUR)` (inline editable with color-coded floor warnings)
       * `Total GOP Hurdle (Bid Price)`
       * `Restrictions Strip:` Clickable pills for `CTA (Closed to Arrival)`, `CTD (Closed to Departure)`, `MinLOS (1..14)`, and `14-Bit FPLOS Stay-Pattern Mask`.
   * **Right Slide-Over Drawer (`Child-Age & Board Package Builder`):**
     * Visual contiguous timeline from `0 Months` to `215 Months (17.99 Years)` showing exact pricing tiers (`e.g., 0–23m Free Infant, 24–71m Free 1st Child, 72–143m 50% Extra Bed, >=144m Adult`)—making gaps or overlaps visually and mathematically impossible.

### 2.3 Backend Execution, State Machines & Data Architecture
* **Service:** `InventoryAndRateService`
* **Core Tables:** `inv_unit_categories`, `inv_physical_units`, `inv_lockoff_dag_edges`, `inv_unit_allocations`, `rms_rate_plans`, `rms_daily_rates_hurdles`, `rms_child_age_brackets`.
* **Backend Execution Rules:**
  * **Lock-Off Mutual Exclusion (`inv_lock_lockoff_family`):** Every physical leaf unit (`101-A`, `101-B`) has a unique `coexist_key`. When a booking is assigned to Parent `101-FULL`, the transaction writes allocation rows for **all constituent leaf `coexist_key`s** inside a single atomic transaction protected by `EXCLUDE USING gist (coexist_key WITH =, stay_daterange WITH &&)`. Thus, booking the Parent immediately blocks both Children, and booking Child A immediately blocks the Parent while leaving Child B sellable!
  * **Contiguous Completed-Month Child Age Function (`fn_age_completed_months`):**
    $$\text{AgeMonths}(b, d_{\text{checkin}}) = 12 \cdot (\text{Year}(d_{\text{checkin}}) - \text{Year}(b)) + (\text{Month}(d_{\text{checkin}}) - \text{Month}(b)) - \mathbb{I}(\text{Day}(d_{\text{checkin}}) < \text{Day}(b))$$
    Database constraint `trg_validate_contiguous_child_brackets` ensures child age brackets partition `[0, 216)` with zero gaps.

---

## Module 3: Central Reservations (`CRS`), Call Center (`CRO`), Channel Manager & B2B/MICE Groups

### 3.1 Competitor Comparison
* **ElektraWeb / Opera Cloud:** Reservation agents fill out a 40-field form (`Arrival, Departure, Room Type, Rate Code, Market, Source, Adults, Children...`) while talking to the caller on the phone. Sending a quote requires generating a slow PDF email; taking a deposit requires reading card numbers over the phone (PCI nightmare) or manually generating a bank link in a separate browser tab.
* **Channel Managers (SiteMinder / HotelRunner):** Operate as external black boxes; when two OTAs book the last unit within seconds, the PMS either drops the webhook or silently double-books without a structured resolution workflow.
* **Panoptes Approach:** A **conversational Call Center (`CRO`) Quote-to-Close Workbench** with `<200ms` SIP CTI screen-pop, 1-click **3-Tier WhatsApp Interactive Quote Carousels**, and live **3D Secure `Pay-by-Link` telemetry**, paired with an **Accept-Then-Resolve** Channel Manager adapter.

### 3.2 Screen Delivery (`PMS-02`, `PMS-08`, `PMS-11`, `PMS-13`, `PMS-14`, `PMS-15`)
1. **Screen `PMS-02` & `PMS-15` — Unified Fast-Quote & Call Center (`CRO`) Workbench:**
   * **Top Incoming Call Banner (SIP CTI Integration):** Pops automatically on inbound ring showing Caller Name, Golden Profile Tier (`Repeat Guest / Timeshare Owner`), Past Stay Count, Children's Birthdates (auto-populated from last stay!), and Marketing Consent (`İYS / GDPR`) status.
   * **Left Pane (Fast Quote Filter):** Check-in/out dates, flexible `±3 Days` toggle, Adults + Children (with exact birthdates/ages), and Package filter (`Room Only, Half-Board, Thermal Cure Package, All-Inclusive`).
   * **Center Pane (Live Comparison Matrix & 3-Option Builder):**
     * Shows live sellable categories, exact total price breakdown (`Base Room + Child Supplements + Package Inclusions + Taxes`), and available physical/Lock-Off counts.
     * Agent checks up to 3 options (`Good / Better / Best`) and clicks **`[Send WhatsApp 3-Tier Quote (F2)]`** or **`[Send 3DS Pay-by-Link]`**.
   * **Right Pane (Live Quote & Payment Tracker):** Shows real-time customer interaction status (`WHATSAPP_DELIVERED` $\rightarrow$ `QUOTE_VIEWED` $\rightarrow$ `OPTION_B_SELECTED` $\rightarrow$ `3DS_BANK_OTP_SENT` $\rightarrow$ `PAYMENT_CAPTURED_CONFIRMED`).
2. **Screen `PMS-11` — 2-Way OTA Channel Manager & External Conflict Resolution Queue:**
   * **Channel Matrix Grid:** Displays live sync status, ARI push latency, rate parity check, and OTA Virtual Credit Card (`VCC`) rules across `Booking.com, Expedia, Airbnb, ETSTur, Jolly, Setur, HalalBooking, Paximum`.
   * **External Conflict Resolution Tab (`HIGH-01 Fix`):** If two external OTAs confirm the final room simultaneously before the ARI close-out reaches them, the second booking is never dropped (`HTTP 200 OK Accepted`); it appears immediately in the **External Overbooking Resolution Queue (`CONFIRMED_PENDING_ASSIGNMENT`)** with 1-click `[Auto-Upgrade via Lock-Off Split]` or `[Assign from House Buffer]` actions.
3. **Screen `PMS-08`, `PMS-13` & `PMS-14` — B2B Tour Operator Contracts, MICE Banquets & Regulated Congresses:**
   * **Tour Operator Contract Studio (`PMS-14`):** Configures allotment blocks, release periods (`14d / 7d`), Early Booking (`EB1 / EB2 / EB3`) advance cash ledger (`GL 380.02`) burn-down rules, and **Anti-Name-Swap Cutoff Guards** (automatically repricing bookings if an agency swaps guest names after the `EB` deadline).
   * **MICE Function Space Diary & Redline BEO (`PMS-13`):** Gantt timeline of combinable ballrooms (`Grand Ballroom = Hall A + B + C`). Editing a published Banquet Event Order (`BEO`) highlights redline diffs (`e.g., Covers 200 -> 240`) directly on Kitchen KDS and Banquet tablets.
   * **Regulated Medical Congress (`TİTCK / EFPIA`) Rooming List (`PMS-08`):** One-click import of PCO Excel rooming lists; automatically splits any accompanying spouse/child rate difference ($\text{Rate}_{\text{DBL}} - \text{Rate}_{\text{SGL}}$) onto `Window 2 (Personal)` while keeping `Window 1 (Pharma Sponsor)` strictly compliant and free of companion PII.

### 3.3 Backend Execution, State Machines & Data Architecture
* **Service:** `ReservationAndDistributionService`
* **Core Tables:** `pms_reservations`, `pms_reservation_companions`, `pms_reservation_daily_rates`, `crs_channel_mappings`, `crs_ota_vcc_cards`, `cro_quotes`, `cro_commission_ledger`, `mice_function_spaces`, `mice_beo_orders`, `b2b_tour_contracts`.
* **Formal Reservation State Machine (`pms_reservations.status`):**
  ```mermaid
  stateDiagram-v2
      [*] --> INQUIRY_QUOTE : Quote Created (PMS-02/15)
      INQUIRY_QUOTE --> TENTATIVE_HOLD : Option Hold (TTL Timer)
      TENTATIVE_HOLD --> EXPIRED_RELEASED : Hold TTL Expired
      INQUIRY_QUOTE --> CONFIRMED : 3DS Deposit / VCC / B2B Voucher
      TENTATIVE_HOLD --> CONFIRMED : Payment Confirmed
      [*] --> CONFIRMED_UNASSIGNED : External OTA Webhook (Category Level)
      CONFIRMED_UNASSIGNED --> CONFIRMED : Room/Lock-Off Assigned
      CONFIRMED --> CANCELLED : Guest/OTA Cancellation (Applies Penalty Rule)
      CONFIRMED --> NO_SHOW : Night Audit Rollover Without Check-In
      CONFIRMED --> CHECKED_IN : Front Desk / Kiosk Check-In + KBS Sent
      CHECKED_IN --> CHECKED_OUT : Folio Settled (0.00 Balance) + Keys Revoked
  ```
* **Backend Execution Rules:**
  * **Idempotent Webhook & Out-of-Order Event Guard (`HIGH-05 Fix`):** Every incoming OTA or payment webhook is validated via HMAC signature + timestamp window (`±300s`) and recorded in `integration_inbox_events (provider, external_event_id, sequence_version)` with a permanent unique index. Out-of-order modification webhooks (`version 2` arriving after `version 3`) are safely ignored, preventing duplicate bookings or overwritten cancellations.

---

## Module 4: Front Office, Interactive Tape Chart, Express Check-In (`KBS`), Wristband/Key Credentialing & Guest Relations

### 4.1 Competitor Comparison
* **Opera Cloud / Protel:** Check-in for a family of 4 requires opening each sharer profile one by one, scanning passports into a third-party scanner pop-up, manually clicking "Send to Police (`KBS`)", and then encoding keycards one at a time. On a Friday afternoon when 300–450 families arrive at a resort, lobby queues stretch to 45+ minutes.
* **ElektraWeb:** Has a good visual Room Rack and `KBS` integration, but Lock-Off parent/child visibility on the Tape Chart is clunky, and wristband/keycard encoding is not separated into distinct security scopes (`Access vs. Payment vs. Custody`).
* **Panoptes Approach:** A **Single-Screen Express Family Check-In Console (`PMS-03`)** + **Interactive Lock-Off Tape Chart (`PMS-01`)** + **Mass Turnover Wave Controller (`PMS-07`)** that completes a 4-person family check-in, `KBS` transmission, and multi-scope wristband/card encoding in under 45 seconds.

### 4.2 Screen Delivery (`PMS-01`, `PMS-03`, `PMS-04`, `PMS-07`, ` PMS-09`, `GX-01`, `GX-10`)
1. **Screen `PMS-01` — Interactive Hybrid & Lock-Off Tape Chart (`F3`):**
   * **Left Y-Axis:** Hierarchical tree of `Blocks -> Floors -> Units`. Expandable rows show Lock-Off Parent (`V-100 3+1`) and its indented Children (`V-100A 2+1`, `V-100B 1+0`) together on adjacent lines, with live Housekeeping status pills (`CLEAN_INSPECTED`, `CLEAN`, `DIRTY`, `OOO`, `DND`).
   * **Main X-Axis Timeline:** Drag-and-drop reservation bars color-coded by status (`Arriving Today, In-House, Departing, VIP, Timeshare Owner, Overdue Aidat Hold`).
   * **Interactive Drag-Move Guard:** Dragging a reservation to a new unit validates in real time (`< 50ms`) whether the target unit is clean, matches bed/allergy requirements, and has no Lock-Off conflict.
2. **Screen `PMS-03` & `PMS-04` — Express Check-In, MRZ/NFC Scanner & Multi-Scope Wristband Encoder (`F4 / F5`):**
   * **Single-View Family Check-In Grid (No Popups):**
     * Lists all companions (`Adult 1, Adult 2, Child 1 [74 mos], Infant [14 mos]`) as rows in a single editable grid.
     * **Action `[Scan All IDs on Desko Reader (F4)]`:** As the receptionist places each ID/Passport on the optical/NFC glass, the row auto-fills (`Name, TCKN/Passport, Birthdate, Nationality`), validates the TCKN checksum, recalculates completed-month child ages (alerting if a child's real ID age differs from the booked age bracket!), and transmits to **Police/Jandarma `KBS`** immediately (`showing green KBS_ACK badge per person`).
     * **Action `[Encode Wristbands / Cards (F5)]`:** Displays independent **Credential Scope Controls** per family member (`HIGH-08 Fix`):
       1. `Door & Turnstile Access Scope` (`Valid until Checkout 12:00`)
       2. `POS Charging Scope` (`Adult: Linked to Folio W2 Pre-Auth` | `Child: Daily Cap 500 TRY or Blocked`)
       3. `Kids Club Guardian Custody Scope` (`Authorized to pick up Child 1: Yes/No`)
       4. `Wellness/Pool Scope` (`Standard` or `Medical High-Temp Restricted`)
3. **Screen `PMS-07` — Mass Turnover Wave Controller (For High-Volume Resort Fridays/Sundays):**
   * Split view coordinating **Departures -> Housekeeping Priority Queue -> Pre-Assigned Arrivals**:
   * Automatically bumps a unit to `#1 Priority` on the Housekeeping tablet the instant the incoming family's license plate is read at the Main Gate ANPR camera (`OPS-12`) or when they check in at the lobby, holding room-key activation until Housekeeping flips the unit to `CLEAN_INSPECTED` (and sending an automated SMS/WhatsApp the second the room is ready).
4. **Screen `GX-01` & `GX-10` — Guest Relations, Neutral In-Stay Pulse & Reputation Hub:**
   * **Unified Concierge Inbox (`GX-01`):** WhatsApp, Mobile App, and room requests in one ticket stream with SLA timers.
   * **Compliant Service-Recovery & Review Workflow (`GX-10`, `CRITICAL-02 Fix`):**
     * **In-Stay Service Check (`30m post-check-in`):** Sends an internal operational question (*"Is everything in your room comfortable?"*). If the guest reports an issue, opens a **15-minute SLA Recovery Ticket** for Guest Relations.
     * **Post-Stay Public Review Invitation (`Zero Review-Gating`):** Compliant with Google/TripAdvisor policies, post-stay review invitations are sent neutrally to checked-out guests **regardless of their internal pulse score**—never selectively filtering or blocking dissatisfied guests from public review links.

### 4.3 Backend Execution, State Machines & Data Architecture
* **Service:** `FrontOfficeAndIdentityService`
* **Core Tables:** `pms_checkin_sessions`, `kbs_transmission_log`, `pms_credentials`, `pms_credential_scopes`, `pii_vault.guest_pii_records`, `pii_vault.pii_subject_keys`, `gx_service_recovery_tickets`.
* **Backend Execution Rules:**
  * **Separated Credential Scopes & Online-First Wallet (`HIGH-08` & `RT-04 Fix`):** The MIFARE DESFire EV3 wristband/card does not store unrestricted authority on the chip. It stores a cryptographic diversified UID + room lock token, while **POS spending, Guardian custody, and Turnstile entitlements** are evaluated **Online-First against `pms_credential_scopes`** (`with a small configurable offline POS floor, e.g., 500 TRY, when a portable terminal briefly loses Wi-Fi`). Revoking a lost wristband immediately invalidates its server-side payment and custody scopes while issuing a new room key Version ID (`re-keying the door lock on first tap of the replacement band`).
  * **Statutory Retention Guard on PII Crypto-Shredding (`RT-06` & `HIGH-04 Fix`):** Guest/Employee PII in `pii_vault.*` is classified into **Mutable Marketing Profile Data** (which can be erased/shredded anytime upon KVKK/GDPR request) and **Statutory Fiscal/Legal Identity Snapshots** (`linked to e-Fatura, KBS, Timeshare Deeds, or Clinical EMR`). Database trigger `trg_guard_statutory_retention_before_shred` blocks destroying `pii_subject_keys` until `now() > max(vuk_5yr_expiry, ttk_10yr_expiry, moh_20yr_expiry)`.

---

## Module 5: 4-Window Split Folio, Fiscal Cashiering (`GMP3 ØKC`), Multi-Currency & Night Audit Engine

### 5.1 Competitor Comparison
* **Opera Cloud:** Supports multi-window folios (`Windows 1–8`), which is one of Opera's strongest features. However, Opera does not natively understand Turkish **GİB `e-Fatura / e-Arşiv` UBL-TR tax exemption codes (`e.g., KDV 13/l Code 351` medical unbundling)**, ***TİTCK* pharmaceutical congress XML sanitization**, or **Beko/Ingenico `GMP3 ØKC` hardware fiscal handshakes** without brittle local interface boxes.
* **ElektraWeb:** Supports Turkish `e-Fatura`, `KBS`, and `ØKC`, but splitting a complex resort stay across an OTA Virtual Credit Card (`Window 1`), Personal Extras (`Window 2`), Foreign Medical Exemption (`Window 3`), and Corporate Sponsor / HOA Sub-Meters (`Window 4`) requires manual folio transfers where cashiers frequently mix tax bases (`2% Konaklama Vergisi` vs. `0% KDV`).
* **Panoptes Approach:** Combines **Opera's 4-Window drag-and-drop folio canvas** with **automated rule-driven tax/routing firewalls** and **partitioned append-only sub-ledgers**.

### 5.2 Screen Delivery (`PMS-05`, `PMS-06`, `PMS-10`)
1. **Screen `PMS-05` — 4-Window Split Folio & Tax Routing Canvas (`F6`):**
   * **4-Column Side-by-Side Folio Board:**
     * **`Window 1` (Primary Accommodation / OTA VCC / Tour Operator Voucher):** Locked against incidental postings if backed by an OTA Virtual Credit Card (`VCC`).
     * **`Window 2` (Guest Personal Extras):** F&B POS charges, Minibar, Spa treatments, Paid Activities, and Leased Retail pass-throughs (`Model A`).
     * **`Window 3` (Tax-Exempt / Clinical Window — e.g., `KDV Art. 13/l Code 351`):** Automatically collects eligible medical/FTR procedures for verified non-resident foreign patients (`CRITICAL-06 Fix: requires completed 5-point Eligibility Checklist & Accountant/Medical Director sign-off badge before zero-VAT invoice generation`).
     * **`Window 4` (Corporate Master / Congress Sponsor / HOA *Aidat* & Utility Sub-Meters):** Collects *TİTCK*-sanitized single-room sponsor charges or owner M-Bus utility deltas.
   * **Interactive Actions:** Drag-and-drop lines between windows (validated by tax/routing rules), `[Split Line by % or Amount]`, `[Post Allowance / Rebate Proposal (Maker-Checker)]`, and `[Preview UBL-TR e-Fatura / e-Arşiv XML]`.
2. **Screen `PMS-06` — Fiscal Cashiering, Split-Tender & FX Settlement Drawer (`F7`):**
   * **Payment Tender Bar:** Supports single or multi-tender settlement across `Credit Card (LAN GMP3 EFT-POS)`, `Cash (TRY / EUR / USD / GBP at locked TCMB rate)`, `Bank Wire Suspense`, `Pre-Auth Capture`, or `City Ledger Transfer (AR)`.
   * **Hardware Handshake Indicator:** When the cashier clicks `[Charge 14,500.00 TRY to GMP3 Terminal #2]`, the screen displays live terminal status (`WAITING_FOR_CARD_TAP` $\rightarrow$ `PIN_ENTERED` $\rightarrow$ `BANK_APPROVED_RRN_849201` $\rightarrow$ `FISCAL_RECEIPT_PRINTED`) and automatically binds the hardware `Z-No / Fiscal Receipt ID` to the folio payment line.
3. **Screen `PMS-10` — Zero-Downtime Online Night Audit Workbench:**
   * **Pre-Audit Readiness Checklist Grid (`8 Automated Pre-Checks`):**
     1. Pending Arrivals (`Convert to No-Show or Extend`)
     2. Due-Out Departures (`Extend or Contingent Checkout`)
     3. Open POS Checks across outlets (`Auto-Close or Transfer`)
     4. Missing `KBS` Police Transmissions (`0 Discrepancies Required`)
     5. Unbalanced Cashier Shifts
     6. Pending Maker-Checker Rebate Approvals
     7. Foreign Exchange (`TCMB`) Rate Snapshot Locked
     8. Nightly Reconciliation Invariants (`INV-01..INV-32`) Status
   * **Action `[Execute Online Business-Date Rollover]`:** Pins `parameter_snapshot_id`, posts nightly room/package/tax accruals in a single batch without locking reception or 24-hour bar POS terminals, and generates the Morning Executive Flash Report.

### 5.3 Backend Execution, State Machines & Data Architecture
* **Service:** `FolioAndLedgerService`
* **Core Tables:** `pms_folios`, `pms_folio_windows`, `pms_folio_postings`, `fin_subledger_buckets`, `fin_journal_vouchers`, `fin_journal_lines`, `fin_gib_edocuments`, `pms_night_audit_runs`.
* **Backend Execution Rules:**
  * **Append-Only Folio & Sub-Ledger Partition Bucketing (`RT-02` & `HIGH-06 Fix`):**
    * `pms_folio_postings` and `fin_journal_lines` are strictly **append-only** (`UPDATE` and `DELETE` are blocked; voids and rebates post signed contra-entries `*Ters Kayıt*`).
    * To prevent row-level lock contention on central GL control accounts (`GL 108.01 Guest Ledger`, `GL 120.01 City Ledger`, `GL 380.01 Deposit Ledger`) during a 450-room checkout wave + restaurant rush (`RT-02`), OLTP transactions **never lock a single central summary row**. Instead, they insert into **partitioned sub-ledger buckets (`fin_subledger_buckets` keyed by `property_id, business_date, terminal_shard_id`)**, while the Three-Ledger Trial Balance (`Guest + City + Deposit == GL Control`) is verified continuously per committed transaction batch via fast indexed aggregation (`MV-01`).
  * **Independent Tax-Base Evaluator (`10% KDV` + `2% Konaklama Vergisi`):**
    $$\text{KDV}_{10\%} = \text{round}(\text{NetRoom} \times 0.10, 2), \quad \text{KonaklamaVergisi}_{2\%} = \text{round}(\text{NetRoom} \times 0.02, 2), \quad \text{Gross} = \text{NetRoom} + \text{KDV} + \text{KV}$$
    Never taxes a tax (`never applies KDV on top of Konaklama Vergisi`), and re-evaluates against the statutory tax-event date (*vergiyi doğuran olay*) if tax rates change mid-stay.

---

## Module 6: Housekeeping (`HK`), Configurable Unit Inventory (*Demirbaş*), Laundry & Technical Maintenance (`CMMS`)

### 6.1 Competitor Comparison
* **Opera Cloud / ElektraWeb:** Housekeeping screens are basic lists of rooms with checkboxes (`Clean / Dirty / Inspected`) that supervisors print onto paper clipboards at 08:00 AM. By 10:30 AM, the paper sheet is obsolete because early checkouts and VIP arrivals have changed the priority order. Neither system handles **68-item residence kitchen/fixture audits (*Daire Demirbaş*)** or coordinates directly with `CMMS` maintenance holds and gate ANPR arrivals.
* **Panoptes Approach:** A **Live Effort-Credit Housekeeping Dispatch Board (`OPS-01`)** + **Maid Mobile Tablet App (`OPS-02`)** synchronized in real time with Front Office arrivals and Technical Services (`CMMS`, `OPS-05`).

### 6.2 Screen Delivery (`OPS-01`, `OPS-02`, `OPS-03`, `OPS-04`, `OPS-05`)
1. **Screen `OPS-01` — Housekeeping Supervisor Dispatch & Mass-Turnover Gantt:**
   * **Top KPI Ribbon:** `Departures Today (e.g., 420)`, `Vacant Dirty (185)`, `In Progress (64)`, `Clean Waiting Inspection (28)`, `Clean Inspected Ready (143)`, `Arrivals Waiting in Lobby (6 - URGENT RED)`.
   * **Left Panel (Attendant / Team Roster):** Shows each Maid / Floor Team with their live **Effort-Credit Load Bar** (`e.g., Ayşe K.: 13.5 / 16.0 Credits assigned`).
   * **Center Matrix (Floor / Block Visual Grid):** Rooms color-coded by HK status, showing active timer (`In Progress: 18 mins`), next arrival ETA (`ANPR Gate Seen 4m ago!`), and special prep badges (`👶 Baby Crib Kit`, `🌿 Hypoallergenic HEPA Purge`, `🐾 Pet Deep-Clean`).
   * **One-Click `[Auto-Balance Shift Credits]`:** Evenly distributes dirty rooms across available attendants by unit size (`Studio 1.0 cr` vs. `3+1 Villa 4.0 cr`) and proximity.
2. **Screen `OPS-02` — Maid & Runner Mobile Tablet Interface:**
   * Large, glove-friendly touch cards showing the attendant's prioritized room queue (`#1 Priority: B3-204 — Guest Arrived at Gate!`).
   * **3-Tab Room Task Execution:**
     * **Tab 1 (`Cleaning & Setup`):** Standard cleaning steps + mandatory QR scan if a `Hypoallergenic / Baby Crib` kit is required.
     * **Tab 2 (`Minibar & Consumables`):** 1-tap `+ / -` buttons for consumed minibar items (posts directly to Guest Folio `Window 2` if still checking out).
     * **Tab 3 (`Unit Demirbaş / Fixture Audit` — Configurable per Unit Category):** Visual checklist (`Kitchen Appliances, Smallwares, Remotes, Bathrobes`). Tapping `[Missing / Broken]` opens the tablet camera, attaches a photo, and flags the item as a **Contingent Deposit Notice** for Front Desk (`without blocking the guest's express checkout, per RT-11 Fix`).
3. **Screen `OPS-04` — Industrial Laundry & UHF-RFID Linen Tracker:**
   * Tracks soiled-to-clean linen carts passing through UHF portals (or manual batch weights for standard hotels), par-level stock per accommodation block, wash-cycle retirement counts, and lost/damaged ratios.
4. **Screen `OPS-05` — Technical Services (`CMMS`) Work-Order & Preventive Maintenance Console:**
   * **Kanban / Grid Board:** `New Requests (Reported by Maid/Guest/BMS)` $\rightarrow$ `Assigned to Technician` $\rightarrow$ `In Progress (Spare Part Reserved)` $\rightarrow$ `Completed & Verified`.
   * **Room Status Sync:** Creating a critical plumbing/HVAC ticket on a vacant room prompts the engineer to place an **`OOO` (Out of Order — deducts from sellable inventory)** or **`OOS` (Out of Service — minor fix, does not deduct inventory)** hold directly on `PMS-01`.

### 6.3 Backend Execution, State Machines & Data Architecture
* **Service:** `HousekeepingAndMaintenanceService`
* **Core Tables:** `ops_hk_room_states`, `ops_hk_tasks`, `ops_hk_demirbas_templates`, `ops_hk_demirbas_audits`, `ops_laundry_batches`, `ops_cmms_assets`, `ops_cmms_work_orders`, `ops_cmms_spare_parts`.
* **Formal Room Operational State Machine (`ops_hk_room_states`):**
  ```mermaid
  stateDiagram-v2
      OCCUPIED_CLEAN --> OCCUPIED_DIRTY : Night Audit Rollover (03:00 AM)
      OCCUPIED_DIRTY --> OCCUPIED_CLEAN : Daily Stayover Service Completed
      OCCUPIED_CLEAN --> VACANT_DIRTY : Guest Check-Out (PMS-06 / TV-01 / KSK-01)
      OCCUPIED_DIRTY --> VACANT_DIRTY : Guest Check-Out
      VACANT_DIRTY --> CLEANING_IN_PROGRESS : Maid Starts Task (OPS-02)
      CLEANING_IN_PROGRESS --> VACANT_CLEAN : Maid Completes Cleaning + Demirbaş Check
      VACANT_CLEAN --> VACANT_INSPECTED : Supervisor Approves (Unlocks Check-In!)
      VACANT_INSPECTED --> OCCUPIED_CLEAN : Next Guest Checks In (PMS-03)
      VACANT_DIRTY --> OUT_OF_ORDER : Engineering CMMS Hold (Deducts Inventory)
      OUT_OF_ORDER --> VACANT_DIRTY : CMMS Repair Completed -> Triggers Cleaning
  ```

---

## Module 7: Composable Spa, Wellness, Private Bath Suites & Optional Medical/FTR Clinic (`PACK-SPA-WELLNESS`)

### 7.1 Competitor Comparison
* **TAC Reservation Assistant / Book4Time (Global Spa Leaders):** Strong appointment grids, but they schedule **Therapist** and **Room** in separate 2-dimensional views. When a treatment also requires a shared piece of mobile equipment (`e.g., Hydro-Jet Tub, Pressotherapy Unit, or Portable Ultrasound`) and a mandatory post-session sanitization window, receptionists constantly create resource collisions. Furthermore, they operate as an external silo with no direct control over locker/turnstile access or Turkish `KDV Art. 13/l` medical tax unbundling.
* **ElektraWeb Spa:** Basic calendar view for massage rooms and therapists; cannot manage automated **Private Family Bath Suite (*Aile Banyosu*) turnarounds (`Booked -> Occupied -> Draining -> Cleaning -> Filling -> Ready`)** or physical therapy (`FTR`) multi-day cure packages.
* **Panoptes Approach:** A **Unified 4D Resource Gantt (`Therapist × Cabin × Equipment × Clean Buffer`)** + a **Private Suite Turnaround Board** + an optional **Clinical Cure & Tax-Exemption Compliance Module**.

### 7.2 Screen Delivery (`SPA-01` to `SPA-10`, `GX-04`)
1. **Screen `SPA-01` — 4D Multi-Venue Spa & Clinic Scheduling Gantt (`F9`):**
   * **Top Venue & View Switcher:** Switch between any tenant-created wellness sub-facility (`e.g., Main Day Spa, Ladies' Hammam, FTR Rehab Wing, Private Family Suites`) and toggle `View by Cabin` $\leftrightarrow$ `View by Therapist` $\leftrightarrow$ `View by Equipment`.
   * **Main Interactive Gantt Canvas:**
     * Each appointment bar displays `Main Treatment Block (60m)` + an attached shaded `Turnaround Sanitize Tail (e.g., 15m)`.
     * **Live 4D Conflict Preview:** When dragging a booking onto `14:00`, the UI highlights in green only those slots where **all 3 dimensions (`Qualified Gender-Matched Therapist + Compatible Cabin + Required Equipment`)** are simultaneously free.
   * **Right Slide-Over Drawer (`Appointment & Cure Builder`):** Books single treatments or multi-day recurring cure packages (`e.g., 5-Day Thermal & Massage Package`), checks guest vital-sign/medical flags, and routes charges to `Window 2 (Wellness)` or `Window 3 (Clinical)`.
2. **Screen `SPA-05` — Private Family Bath Suites (*Aile Banyoları* / VIP Cabanas) Turnaround Board:**
   * Visual card grid for up to 50+ private suites showing live state and countdown timer:
     * `🟢 READY` $\rightarrow$ `🔵 IN SESSION (42m remaining)` $\rightarrow$ `🟠 DRAINING / AWAITING CLEANING` $\rightarrow$ `🟣 CLEANING IN PROGRESS` $\rightarrow$ `💧 REFILLING` $\rightarrow$ `🟢 READY`.
   * **Hardware Integration + Break-Glass Override (`RT-03` & `CRITICAL-03 Fix`):**
     * Normally, the attendant taps their NFC badge inside the suite after cleaning (`or taps [Complete Cleaning Checklist] on their waterproof tablet`) to trigger the refill cycle.
     * If a wall reader or valve sensor malfunctions on a busy Saturday, the Spa Supervisor can click **`[Supervisor Break-Glass Override]`** on `SPA-05` (`logs Supervisor PIN + Checklist Confirmation + auto-spawns a CMMS repair ticket`) so the suite is never deadlocked!
3. **Screen `SPA-02`, `SPA-03` & `SPA-04` — Optional Medical / FTR Clinic & `KDV 13/l` Compliance Workbench (`PACK-CLINIC`):**
   * **Physician Cure Planner (`SPA-02`):** Interactive body diagram, `ICD-10` diagnosis selector, vital-sign intake log (with optional soft turnstile restriction on high-temperature zones if the physician flags cardiovascular risk), and multi-day session generator.
   * **Health Tourism `0% VAT (KDV Art. 13/l Code 351)` Evidence Checklist (`SPA-04`, `CRITICAL-06 Fix`):**
     * Instead of blindly switching VAT to `0%` on any foreign passport, `SPA-04` enforces a **5-Point Audit Dossier Gate** before allowing `Window 3` zero-VAT invoicing:
       1. Verified Non-Resident Status (`Foreign Passport + Entry Stamp / Residency Exception Check`);
       2. Active Ministry of Health *International Health Tourism Authorization Certificate* on file;
       3. Licensed Physician `ICD-10` Diagnosis & Qualifying Preventive/Therapeutic/Rehab Procedure Code;
       4. Confirmed Clinical Service Location (`within the authorized clinic sub-facility`);
       5. Separation of excluded items (`Accommodation, F&B, Airport Transfers, and cosmetic spa massages remain on Window 1/2 at standard VAT`).

### 7.3 Backend Execution, State Machines & Data Architecture
* **Service:** `WellnessAndClinicalSchedulingService`
* **Core Tables:** `spa_sub_facilities`, `spa_cabins`, `spa_therapists`, `spa_equipment_units`, `spa_4d_appointments`, `spa_private_suite_sessions`, `spa_clinical_treatment_plans`, `spa_kdv13l_compliance_dossiers`.
* **Backend Execution Rules:**
  * **Database-Level 4D GiST Exclusion (`INV-19`):** `spa_4d_appointments` stores `occupied_tstzrange = tstzrange(start_at, end_at + clean_buffer)` and enforces non-overlapping PostgreSQL `EXCLUDE USING gist` constraints on `therapist_id`, `cabin_id`, and `equipment_id` (`WHERE status NOT IN ('CANCELLED', 'NO_SHOW')`).

---

## Module 8: Composable Recreation, Kids Club, Equipment Rental & Excursions (`PACK-RECREATION`)

### 8.1 Competitor Comparison
* **Competitor Reality (Opera / ElektraWeb / Mews):** None of these PMS platforms have native operational screens for **Kids Club guardian custody**, **Adventure Park digital waivers**, **Ski/Equipment rental checkouts**, or **Excursion bus seat manifests**. Resorts are forced to use paper clipboards at the Mini Club door, paper liability forms at the zipline/watersports desk, and standalone Excel sheets at the ski room—leading to unbilled rentals and guests checking out with €1,000 of ski/sport gear.
* **Panoptes Approach:** Turnkey **Recreation Sub-Facility Templates** (`Kids Club`, `Adventure/Waiver Activity`, `Serialized Equipment Rental`, `Excursion Bus Manifest`) that plug directly into the guest's reservation, wristband, and checkout folio.

### 8.2 Screen Delivery (`GX-02`, `GX-03`, `GX-05` to `GX-09`)
1. **Screen `GX-02` — Multi-Tier Kids Club Custody & Educator Ratio Console:**
   * **Top Ratio Bar:** Live headcount vs. active educator count per age zone (`e.g., Toddlers 0–35m: 5/6 [2 Staff] • Mini 36–83m: 14/16 [2 Staff] • Junior 84–143m: 18/24 [2 Staff]`).
   * **Check-In / Pick-Up Split Screen:**
     * **Drop-Off:** Scanning the child's wristband pulls up their photo, completed-month age, **Severe Allergies (`flashing red banner`)**, and **Authorized Pick-Up Guardians** (`with photos from PMS check-in`).
     * **Pick-Up Verification:** When a parent arrives to pick up the child, tapping their wristband highlights their photo in green (`AUTHORIZED GUARDIAN`) or blocks release in red if an unauthorized adult attempts pick-up.
2. **Screen `GX-03` — Adventure, Watersports & Digital Waiver Tablet Console:**
   * Slot capacity grid (`Zipline, ATV, Climbing Wall, Tennis, Watersports`) + **Tablet Digital Waiver Pad**.
   * **Minor Age Guard (`< 216 Months / 18.0 Years`):** If the participant's profile age is `< 216 completed months`, the tablet automatically switches the signature block to **`Parent / Legal Guardian Co-Signature Required`** (`verifying the parent's identity from the linked room reservation`).
3. **Screen `GX-09` — Ski, Bike & Equipment Rental Sub-Facility Console:**
   * **Fast Rental Fitting Flow:** Scan guest wristband $\rightarrow$ enter/weigh height, weight, and skier level $\rightarrow$ system calculates recommended `ISO 11088 DIN` setting $\rightarrow$ scan barcode on Skis, Boots, Poles, and Helmet $\rightarrow$ assign heated locker.
   * **Return & Contingent Checkout Hold (`RT-11 Fix`):** Scanning gear back on return marks the rental `RETURNED`. If a guest initiates hotel Express Check-Out while gear is still marked `OUT`, the system **does not block checkout**; it places a **24-Hour Contingent Pre-Auth Hold** for the unreturned gear value and alerts the rental desk to sweep the racks.
4. **Screen `GX-07` — Excursion Bus Seat-Map, Roll-Call & Highway Manifest (`U-ETDS`) Console:**
   * Visual bus seat-map (`19 / 27 / 45 seats`), box-lunch (*Kumanya*) kitchen order trigger, and 1-click **Ministry of Transport `U-ETDS` Passenger Manifest submission**.
   * **Smart Return Roll-Call (`RT-12 Fix`):** On the return trip (`e.g., from ski mountain or tour`), the driver's tablet lists all outbound passengers. If a guest took a private taxi back to the hotel early, the system **automatically checks if their wristband/keycard or Wi-Fi device has already been detected back on the hotel property** and marks them `RETURNED_INDEPENDENTLY` so the bus is never delayed!

### 8.3 Backend Execution, State Machines & Data Architecture
* **Service:** `RecreationAndActivityService`
* **Core Tables:** `gx_kidsclub_sessions`, `gx_authorized_guardians`, `gx_activity_slots`, `gx_signed_waivers`, `gx_equipment_inventory`, `gx_equipment_rentals`, `gx_excursion_manifests`.

---

## Module 9: F&B Touch POS, Multi-Station KDS, Bar Control & Commercial Tenant Leasing

### 9.1 Competitor Comparison
* **Oracle Simphony / Protel POS / Adisyo:**
  * Waiters ring orders on static button grids with no visibility into the guest's **PMS Board Entitlement (`Half-Board vs. All-Inclusive vs. Room-Only`)** or **recorded severe food allergies** until settlement time.
  * Kitchen printers/KDS fire all items on a check at the exact same second—so a 6-minute fish dish sits under a heat lamp for 16 minutes waiting for a 22-minute steak at the same table.
  * When resorts lease shops to third-party boutiques/salons, they either force guests to carry cash/cards or run third-party sales through the hotel's own cash registers (creating double-VAT accounting chaos).
* **Panoptes Approach:** A **PMS-Native Touch POS (`FNB-01`)** + **Backward-Scheduled KDS (`FNB-02`)** + **Minimarket Scale POS (`FNB-03`)** + **Compliant Third-Party Tenant Leasing (`FNB-04`)**.

### 9.2 Screen Delivery (`FNB-01` to `FNB-10`)
1. **Screen `FNB-01` — Multi-Concept Touch Table & Counter POS:**
   * **Left Zone (Interactive Floorplan / Table Map):** Tables color-coded by status (`Vacant, Seated, Course 1 Fired, Main Course Fired, Check Printed`), showing elapsed seating time and waiter name.
   * **Center Zone (Category & Menu Grid):** Ultra-fast touch tiles with modifier pop-overs (`Steak Temp, Side Swap, No-Salt`), live remaining stock badge (`e.g., "Only 4 portions left"` from `WMS`), and seat-number assignment (`Seat 1..N`).
   * **Right Zone (Live Check, Board Entitlement & Allergen Shield):**
     * Tapping a guest's wristband/card at any point loads their **Room Number, Board Plan (`e.g., Half-Board Dinner Included -> Auto-Discounts Eligible Items to 0.00`), and Severe Allergy Profile**.
     * **Strict Anaphylactic Allergy Safeguard (`HIGH-09 Fix`):** If a guest profile has a recorded severe allergy (`e.g., Peanut / Shellfish`), `FNB-01` **never allows a generic waiter/manager override to ring the offending dish**. Instead, it blocks the item, highlights certified allergen-safe alternative dishes, and—if the guest orders a safe dish—prints a **Red `ALLERGY CLEAN-STATION PROTOCOL` Ticket** on the Kitchen KDS requiring separate utensils/pan confirmation!
   * **Bottom Settlement Bar:** `Split by Seat`, `Split by Item`, `1/N Equal Split`, `Charge to Room Folio (Window 2)`, `Tap Wristband Wallet`, or `Fire Fiscal EFT-POS (GMP3 ØKC) + GİB e-Adisyon`.
2. **Screen `FNB-02` — Backward-Scheduled Multi-Station Kitchen Display System (`KDS`):**
   * Station screens (`Grill, Fish, Cold Larder, Pastry, Pass Expo`) display prep cards with countdown timers:
   * Automatically holds fast-cooking items (`6m Sea Bass`) in `SCHEDULED_HOLD` while firing slow items (`22m Ribeye`) immediately, turning the fast item `FIRE_NOW` at `T + 16m` so all plates for the table arrive at the Expo Pass simultaneously.
3. **Screen `FNB-03` — Minimarket / Deli Barcode & Variable-Weight Scale POS:**
   * High-speed retail checkout scanning standard `EAN-13` barcodes and **weight/price-embedded scale labels (`Prefix 27/29`)** from networked deli/butcher scales.
4. **Screen `FNB-04` — Commercial Tenant Leasing (`Model A / B / C`) & Settlement Console (`HIGH-10 Fix`):**
   * Clearly separates the three legal/commercial operating models for on-property shops:
     * **`Model A` (Independent Third-Party Merchant with Own Fiscal POS/PSP):** The tenant is the legal Merchant of Record using their own VKN/EFT-POS or PSP sub-merchant ID; if the property enables room-folio charging via contractual agency collection, `FNB-04` requires a signed **PSP Split-Settlement / Agency Clearing Agreement**, verifies guest pre-auth coverage, posts strictly to `GL 336.01 Tenant Clearing Payable` (`zero hotel revenue/VAT contamination`), and tracks chargeback reserves.
     * **`Model B` (Hotel-Operated Revenue-Share Consignment):** Sold on the hotel's POS; automatically generates monthly supplier consignment purchase accruals (`GL 153 / 320`).
     * **`Model C` (Fixed Base Rent / `MAG` vs. `% Turnover Rent` + Utility Sub-Meters):** Tracks tenant lease contracts, CPI indexation, and monthly M-Bus utility invoices.

### 9.3 Backend Execution, State Machines & Data Architecture
* **Service:** `POSAndRetailService`
* **Core Tables:** `fnb_outlets`, `fnb_menu_items`, `fnb_pos_checks`, `fnb_pos_check_lines`, `fnb_kds_tickets`, `fnb_bar_bottle_audits`, `retail_tenant_contracts`, `retail_tenant_settlements`.

---

## Module 10: Procurement, Multi-Depot Warehouse (`WMS`), Recipe BOMs & Cost Control (`PACK-WMS-ERP`)

### 10.1 Competitor Comparison
* **Materials Control (`MC` by Oracle) / ElektraWeb Stock:**
  * Receiving clerks see the exact Purchase Order (`PO`) quantities on their screen when a supplier truck arrives—so lazy or colluding clerks simply click `"Receive All"` without actually weighing the boxes on the dock scale.
  * When the butchery breaks down a 240 kg beef carcass into `Bonfile, Antrikot, Kuşbaşı, and Kıyma`, legacy systems either divide the cost equally per kg (making ground beef appear as expensive as tenderloin!) or leave rounding remainders in suspense accounts.
* **Panoptes Approach:** **Blind Receiving Dock Screens (`Zero PO Qty Shown`)**, **Relative Market-Value Butchery Cost Allocation**, and **Live FEFO Recipe BOM Depletion**.

### 10.2 Screen Delivery (`WMS-01` to `WMS-09`)
1. **Screen `WMS-01` — Requisition, 3-Quote NPV Bid Matrix & Purchase Order Studio:**
   * Department heads submit stock requisitions $\rightarrow$ Purchasing requests quotes from approved vendors $\rightarrow$ `WMS-01` compares quotes side-by-side showing both **Nominal Price** and **Discounted Net Present Value (`NPV` adjusted for `Cash vs. 30/60/90-day payment terms` at current `TLREF` interest rate)**.
2. **Screen `WMS-02` — Blind Receiving Dock & Cold-Chain Tablet Console:**
   * When a supplier delivery arrives, the dock clerk's tablet displays the **ordered SKU names and units—but hides the ordered quantities (`Blind Receiving`)**.
   * The clerk weighs/counts the goods (via RS-232 dock scale or manual entry) and logs the core temperature (`Frozen <= -18°C, Chilled <= +4°C`).
   * The backend compares the blind count against the PO and the incoming **GİB `e-İrsaliye / e-Fatura`** (`3-Way Match`), flagging any short-weight or price discrepancy before stock is posted.
3. **Screen `WMS-04` & `WMS-05` — Multi-Depot FEFO Stock & Nested Recipe BOM Studio:**
   * **Depot Transfer Matrix (`WMS-04`):** Tracks stock across `1..N` warehouses (`Main Dry Store, Cold Rooms, Main Kitchen, Pool Bar, Housekeeping Store`) with lot-level Expiration Dates (`SKT`) and **First-Expired, First-Out (`FEFO`)** picking rules.
   * **Nested Recipe BOM & Menu Engineering Studio (`WMS-05`):** Builds multi-level recipes (`Sub-Recipe: Demi-Glace Sauce -> Main Recipe: Beef Medallions -> POS Menu Item`), calculating live food cost % from current FEFO lot prices and plotting the **Kasavana & Smith Menu Engineering Matrix (`Stars, Plowhorses, Puzzles, Dogs`)**.
4. **Screen `WMS-06`, `WMS-07` & `WMS-08` — Butchery Yield, Commissary Batch & Monthly `AvT` Cost Variance:**
   * **Butchery Carcass Breakdown (`WMS-06`):** Enter carcass invoice cost (`e.g., 91,200.00 TRY`) and weighed sub-cuts; automatically allocates unit costs weighted by relative market value with **exact `0.00` penny conservation**.
   * **Commissary *Cook-Chill* & `72h` Witness Sample Tracker (`WMS-07`):** Logs blast-chiller cooling curves and `72-hour` witness sample (*Şahit Numune*) QR labels (with **`[Sous Chef Break-Glass Manual Probe Override]`** if an automated chiller sensor fails, per `RT-03 Fix`).
   * **Actual vs. Theoretical (`AvT`) Variance Workbench (`WMS-08`):** Compares monthly blind physical inventory counts (`Actual Usage`) against `POS Sold Recipes + Banquet BEOs + Staff Meals + Logged Waste` (`Theoretical Usage`), pinpointing unexplained shrinkage by ingredient and outlet.

### 10.3 Backend Execution, State Machines & Data Architecture
* **Service:** `WarehouseAndCostControlService`
* **Core Tables:** `wms_depots`, `wms_sku_catalog`, `wms_inventory_lots_fefo`, `wms_purchase_orders`, `wms_blind_receivings`, `wms_recipe_boms`, `wms_butchery_batches`, `wms_monthly_avt_audits`.

---

## Module 11: Deeded Timeshare (*Devremülk*), Vacation Club & Condominium/HOA Management (`PACK-TIMESHARE-HOA`)

### 11.1 Competitor Comparison & Statutory Compliance Redesign (`CRITICAL-01`, `CRITICAL-05`, `RT-08..10`)
* **Riser / SPI / Legacy Timeshare Software:** Disconnected from the hotel PMS, forcing manual re-entry of owner stays and Rental Pool consignments, and often hardcoded around outdated sales practices that violate modern consumer protection laws.
* **Panoptes Compliant Redesign (`Incorporating Red-Team Legal Audits`):**
  1. **Strict Legal Separation of Contract Types (`CRITICAL-01 Fix`):** Under Turkish **Consumer Protection Law No. 6502 (`TKHK Art. 50`)** (as amended in 2022) and **Condominium Law No. 634 (`KMK Art. 57–65`)**, `TS-03` does **not** lump all fractional products into one generic workflow. Instead, the **Legal Rule Registry** requires selecting the exact statutory instrument approved by legal counsel:
     * **Mode A:** Immediate Title-Deed Transfer (*Tapulu Devremülk Devri — KMK Art. 57–65* on completed, commissioned units).
     * **Mode B:** Personal-Right / Club Membership (*Devre Tatil / Puan Kulübü*) subject to `TKHK Art. 50` rules (**pre-paid off-plan timeshare sales prohibited under `TKHK Art. 50(8)` are hard-blocked by default**).
  2. **Strict `TKHK Art. 50(6)` 14-Day Withdrawal Payment & Debt-Instrument Prohibition (`CRITICAL-01 Fix`):**
     * Under *TKHK Art. 50(6)*, a seller **may not request or accept any payment or debt-creating instrument (*Senet*, credit card charge, cash, or wire) from the consumer before the 14-day withdrawal (*Cayma*) period expires**.
     * Therefore, `TS-03` / `TS-04` **physically blocks generating *Senet* notes or charging down payments during the 14-day cooling-off window (`status = SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED`)**! Payment collection and *Senet* issuance unlock strictly on `Day 15` after verified contract/deed handoff. If a consumer unilaterally sends an unsolicited bank wire during the 14-day window, `TS-04` flags it for **Immediate Statutory Return (`IMMEDIATE_ART50_6_REFUND_QUEUE`)**.

### 11.2 Screen Delivery (`TS-01` to `TS-12`)
1. **Screen `TS-01` & `TS-02` — Fractional Deed Inventory Matrix & Sales Tour Lounge:**
   * **4D Inventory Grid (`TS-01`):** `Block -> Unit -> 52 Weeks / Season Bands` showing deeded shares (`1/26` or `1/52`), owner names, and unsold inventory ($\sum \text{fractions} \le 1.000000$).
   * **Sales Tour Reception (`TS-02`):** Fair rotation wheel (*Çark*) for assigning sales reps, tour timer, and `T.O.` (Take-Over manager) table assignment.
2. **Screen `TS-03`, `TS-04` & `TS-05` — Compliant Contract Generator, 14-Day Cooling-Off Tracker & *Senet* Vault:**
   * **Contract & Cooling-Off Tracker (`TS-03 / TS-04`):** Generates the statutory Pre-Information Form (*Ön Bilgilendirme Formu*) and Contract, captures the buyer's handwritten delivery acknowledgment (`with optional Compliance Officer review queue so shaky handwriting never deadlocks the desk, per RT-07 Fix`), and starts the **14-Day Zero-Collection Cooling-Off Clock**.
   * **Post-Cooling-Off Payment & Promissory Note (*Senet*) Vault (`TS-05`):** Once the 14-day window completes without withdrawal, `TS-05` unlocks down-payment collection and barcoded *Senet* printing (`IN_SAFE` $\leftrightarrow$ `AT_BANK_COLLECTION`).
   * **Direct Bank Wire Suspense & `T-24h` Pre-Protest Alert (`RT-08 Fix`):** If an owner wires an installment directly to the property's IBAN while their *Senet* is at a bank for collection, the wire is **immediately ingested into `GL 397 Bank Wire Suspense`** (never blocking the cashier!), while `TS-05` fires a `P0_BANK_SENET_RECALL_INSTRUCTION` alert to Treasury 24 hours before the notary protest window.
3. **Screen `TS-06`, `TS-07` & `TS-10` — Owner Annual Elections, ClubPoints & Rental Pool (*Kiralama Havuzu*):**
   * **Annual Usage Election Desk (`TS-06` & Owner Portal `APP-04`):** Owners choose: (1) **Stay in Deeded Week**, (2) **Split-Week (`3N Weekend + 4N Midweek`)**, (3) **Convert to `ClubPoints` / Exchange (`TS-07`)**, or (4) **Consign to Hotel Rental Pool (`TS-10`)**.
   * **Live PMS Sync:** Confirming an owner stay immediately creates a locked `PMS-01` reservation; consigning to the Rental Pool immediately releases the unit into transient hotel inventory (`PMS-11 / CRS`) and calculates the owner's post-stay payout (`Gross Rent - OTA Comm - HK Fee - Management Share - 20% GVK Art. 70 Stopaj`).
   * **Deceased Owner Estate Preservation Workflow (`RT-10 Fix`):** If an owner is flagged deceased (`TMK Art. 640 Elbirliği Mülkiyeti`), transfers/sales require unanimous heir approval, **but** if heirs fail to agree by `T - 30 days` before the week, any heir (or HOA preservation rule per *TMK Art. 640/4*) can consign the week to the Rental Pool with proceeds held in **`GL 336.09 Estate Escrow`** to prevent the week from sitting empty and accumulating unpaid *Aidat*.
4. **Screen `TS-08`, `TS-09` & `TS-12` — KMK HOA *Aidat* Billing, Sub-Meters & General Assembly Voting:**
   * **Annual *Aidat* & Delay Compensation (`TS-08`, `CRITICAL-05 Fix`):** Bills annual HOA maintenance fees per share and calculates *634 KMK Art. 20* **simple `5%/month` delay compensation** (`zero compound interest`, with a policy toggle for principal-cap rules).
   * **Checkout M-Bus Utility Sub-Meter Billing (`TS-09`):** Reads apartment heating (`kWh`) and water (`m³`) sub-meters at check-in and check-out, posting the exact consumption delta to `Window 4`.
   * **KMK General Assembly Ballot & Proxy Calculator (`TS-12`, `CRITICAL-05` & `RT-09 Fix`):** Accurately enforces all three *KMK Art. 31* statutory voting rules:
     1. **Direct Multi-Unit Owner Cap (`KMK Art. 31/1`):** Any single owner owning multiple units/shares is capped at **`1/3` (`33.33%`) of total property votes** for their own direct shares;
     2. **Proxy Cap for Small Properties (`<= 40 Units`, `KMK Art. 31/4`):** One proxy holder (*Vekil*) may represent **at most 2 owners**;
     3. **Proxy Cap for Large Properties (`> 40 Units`, `KMK Art. 31/4`):** One proxy holder may represent **at most `5%` (`1/20`) of total votes** by proxy.

### 11.3 Backend Execution, State Machines & Data Architecture
* **Service:** `TimeshareAndHOAService`
* **Core Tables:** `ts_deeded_fractions`, `ts_contracts`, `ts_promissory_notes`, `ts_owner_elections`, `ts_clubpoints_ledger`, `ts_kmk_aidat_ledgers`, `ts_rental_pool_consignments`, `ts_general_assembly_votes`.

---

## Module 12: Back-Office ERP: Dual-Ledger Finance (`USALI + Local GAAP`), E-Transformation, HR Roster & Payroll (`PACK-WMS-ERP`)

### 12.1 Competitor Comparison
* **Logo Netsis / Tiger / SAP / Mikro:** Pure general-purpose accounting systems that know nothing about **USALI 12th Revised Edition** hotel schedules (`Schedule 1 Rooms, Schedule 2 F&B, Schedule 3A Spa, Schedule 15 FTEs`). Hotel accountants spend 5 days at the end of every month exporting PMS trial balances to Excel to build management P&L packs.
* **Panoptes Approach:** **Simultaneous Dual-Ledger Posting (`Statutory THP 100–799 <-> USALI 12th Ed.`)** + **Special Integrator API Bridge (`Özel Entegratör`)** + **Labor-Law Rostering**.

### 12.2 Screen Delivery (`FIN-01` to `FIN-11`, `HR-01` to `HR-08`)
1. **Screen `FIN-01` — Simultaneous Dual-Ledger (`THP <-> USALI 12th Ed.`) Journal & Trial Balance:**
   * Toggle between **Statutory Tax View (`Tek Düzen Hesap Planı 100–799 Mizan`)** and **Management P&L View (`USALI 12th Ed. Departmental Schedules 1–14`)**—both driven from the exact same underlying journal lines (`fin_journal_lines`) with `0.00` reconciliation drift.
   * One-click month-end **`740 -> 741 -> 622` Cost-of-Services Reflection Voucher (*Yansıtma Fişi*)** generator.
2. **Screen `FIN-02` & `FIN-03` — Fiscal E-Document Outbox (`Özel Entegratör Bridge`) & Tax Declarations:**
   * Integrates via clean REST/SOAP adapters with certified Special Integrators (*Foriba/Sovos, Logo, Uyumsoft, QNB eFinans*, per `RT-13 Fix`) to issue and track `e-Fatura`, `e-Arşiv`, `e-İrsaliye`, `e-Adisyon`, `e-Müstahsil`, and `e-Defter`, while automatically compiling monthly **`2% Konaklama Vergisi`** and **`7.5‰ TGA Turizm Payı`** declaration worksheets.
3. **Screen `FIN-04` & `FIN-06` — Bank POS *Valör* Treasury & Optional CAPEX Subcontractor Billing (*Hakediş*):**
   * **POS Settlement & Chargeback Console (`FIN-04`):** Tracks bank POS *Valör* release calendars (`+1..+38 days`) across installment plans and compiles 1-click **Chargeback Defense PDFs** (`ID scan + KBS receipt + door lock log + 3DS proof`).
   * **CAPEX Subcontractor *Hakediş* (`FIN-06`):** Tracks construction/renovation progress certificates, retention deductions, and `SGK Borcu Yoktur` clearance checks.
4. **Screen `HR-01` to `HR-08` — Demand-Driven Shift Rostering, Attendance & Compliant Exit Clearance:**
   * **Shift Roster Grid (`HR-01`):** Weekly drag-and-drop schedule flagging statutory rest/overtime rules (`11h rest between shifts, 45h weekly regular hours, 7.5h night shift rules under Law No. 4857`), plus optional **Staff Dormitory (*Lojman*) Bed Matrix** (`preventing night-shift/day-shift roommate sleep clashes`) and **Commuter Shuttle sizing (`HR-04`)**.
   * **Decoupled Statutory Payroll vs. Asset Exit Clearance (`HR-03` & `HR-08`, `CRITICAL-04 Fix`):**
     * In strict compliance with employment law (`CRITICAL-04`), **`HR-08` separates (A) Statutory Final Wage & Severance Settlement from (B) Company Property & Access Revocation Clearance (`IT, Security Badge, Lojman, Uniform`)**.
     * Unreturned equipment or uniform items **never automatically block or hold hostage an employee's statutory wage/termination payout**; they are logged as a separate documented asset-recovery claim (deductible from non-protected balances only where a valid written employee consent and legal basis exist).

### 12.3 Backend Execution, State Machines & Data Architecture
* **Service:** `FinanceAndWorkforceService`
* **Core Tables:** `fin_gl_accounts`, `fin_usali_mappings`, `fin_journal_vouchers`, `fin_journal_lines`, `fin_edoc_outbox`, `fin_pos_valor_schedules`, `hr_employees`, `hr_shift_rosters`, `hr_attendance_logs`, `hr_exit_clearances`.

---

## Module 13: White-Label Guest & Owner Digital Channels (Mobile App PWA, Lobby Kiosk & Smart TV)

### 13.1 Competitor Comparison
* **Competitor Reality:** Hotels buy a separate guest app from one vendor, a lobby kiosk from a second vendor, and an IPTV system from a third vendor—none of which understand Lock-Off rooms, multi-scope family wristbands, or Timeshare Owner annual elections.
* **Panoptes Approach:** Unified **White-Label Guest & Owner Channels (`GX-12` to `GX-19`)** powered directly by the core Panoptes API and dynamically rendering only the sub-facilities enabled for that property.

### 13.2 Screen Delivery (`APP-01..06`, `KSK-01`, `TV-01`)
1. **White-Label Guest & Owner Super-App (`iOS / Android / Zero-Install PWA`):**
   * **`APP-01` Home & Property Map:** Pre-arrival countdown, live weather/facility status, and 2D/3D property map.
   * **`APP-02` Express Pre-Check-In:** Smartphone camera passport/ID MRZ scan, companion details, and vehicle license plate entry (`for automatic ANPR gate opening on arrival`).
   * **`APP-03` Family Wallet & Keys:** Mobile BLE/NFC room key, live folio viewer, and parent sliders to cap or freeze children's wristband POS spending.
   * **`APP-04` Owner Portal *(Shown only if `PACK-TIMESHARE-HOA` active)*:** Annual week/Split-Week/Points election, Rental Pool consignment tracker, live M-Bus sub-meter display, and *Aidat* payment.
   * **`APP-05 & 06` Sub-Facility Booking & Room Ordering:** Book Spa/Private Bath Suites, Kids Club, Activities, or Restaurants, and order Room Service / Minimarket deliveries.
2. **Lobby Self-Service Kiosk (`KSK-01`):**
   * 4-step touch flow: `Scan Booking QR -> Scan IDs on Desko Glass (Auto-Sends KBS) -> Authorize Card on GMP3 EFT-POS -> Dispense Adult & Child Wristbands/Keycards`.
3. **In-Room Smart TV Portal (`TV-01`):**
   * Displays live 4-Window Folio, Express Check-Out button, and executes an **automated checkout privacy wipe** (`clearing Netflix/YouTube credentials within 3 seconds of room checkout`).

---

# PART III: BACKEND DATA ARCHITECTURE, OFFLINE AUTHORITY PROTOCOL & RED-TEAM REMEDIATION MATRIX

## Chapter 3: Cloud vs. Edge Offline Authority Matrix & Split-Brain Prevention (`HIGH-02` & `RT-01 Fix`)

For resorts deployed with the optional **On-Premise Edge Node (`PACK-AI-EDGE`)**, Panoptes enforces an explicit **Write-Authority & Split-Brain Prevention Protocol** during external internet (`WAN`) outages:

| Operational Domain | Write Authority During WAN Outage | Exact System Behavior During Outage & Reconnection |
| :--- | :--- | :--- |
| **In-House Room Keys, Turnstiles & Local POS/KDS** | **Local Edge Node (`100% Local`)** | Executes at LAN speed (`< 10ms`) against the local Edge PostgreSQL cluster and local SALTO/turnstile controllers. |
| **In-House Guest Folios & Local Cashiering (`GMP3`)** | **Local Edge Node (`Primary for Checked-In Folios`)** | Checked-in folios are owned by the Edge node. Local POS charges and LAN EFT-POS payments post locally and replicate to Cloud upon WAN restoration. |
| **New Reservations & Lock-Off Inventory (`RT-01 Split-Brain Fix`)** | **Partitioned via `Offline Contingency Lease Pool`** | • While `WAN == ONLINE`, Cloud CRS holds master inventory authority.<br>• The instant Edge heartbeat is lost for `> 60 seconds`, **Cloud CRS automatically freezes Lock-Off parent/child splits and holds back a configurable `Offline Safety Buffer` (e.g., 5% of each category)** from OTAs.<br>• During the outage, the Front Desk on the **Edge Node can assign walk-ins or emergency stayover extensions strictly from its pre-allocated `OFFLINE_CONTINGENCY_POOL`**, mathematically guaranteeing zero GiST double-booking collisions when WAN reconnects! |
| **External OTA Sync & Cloud 3DS Links** | **Cloud Queue (`Deferred`)** | Outbound ARI updates and inbound OTA modifications queue in `nats_jetstream_outbox` with sequence versions; any external conflict on reconnect enters the deterministic `CONFIRMED_PENDING_ASSIGNMENT` resolution queue (`PMS-11`). |
| **Government Endpoints (`KBS, GİB e-Fatura, U-ETDS`)** | **Local Outbox Queue (`Deferred with Statutory Exception Log`)** | Check-in scans and fiscal documents are signed/stamped locally into `it_offline_sync_outbox` and transmitted in chronological order with idempotency keys as soon as WAN connectivity resumes. |
| **Physical Plant, Pool & Fire Life-Safety** | **Independent Local Hardware PLCs (`Always Local`)** | Fire/seismic egress release and pool dosing safety cutoffs run on hardwired local controllers—never dependent on Cloud or Edge database availability. |

---

## Chapter 4: Consolidated Red-Team Remediation Matrix (`v3.0 -> v4.0`)

Every critical and high-risk finding from [`out-redteam/gpt.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/gpt.txt), [`out-redteam/argon-cleancontext.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/argon-cleancontext.txt), and [`out-redteam/sonnet.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/sonnet.txt) has been resolved in this `v4.0` specification:

| Red-Team ID | Vulnerability / Critique Summary | Architectural Fix Implemented in `v4.0` | Target Module |
| :--- | :--- | :--- | :--- |
| **`CRITICAL-01`** | *Timeshare 14-day escrow conflicted with Law 6502 Art. 50(6) (which prohibits taking payment/Senet during withdrawal) & Art. 50(8) (pre-paid ban).* | Replaced 14-day payment collection with a **strict 14-Day Zero-Collection & Zero-*Senet* Gate (`SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED`)**; separated deeded *KMK Devremülk* from *TKHK Devre Tatil* under legal sign-off rules. | **Module 11 (`TS-03/04`)** |
| **`CRITICAL-02`** | *In-stay sentiment pulse selectively blocked $\le 3$-star guests from public review links (prohibited review-gating).* | Decoupled internal service recovery from external review solicitation: low scores trigger a 15m internal GR recovery ticket, while **post-stay review invitations are sent neutrally to all guests**. | **Module 4 (`GX-10`)** |
| **`CRITICAL-03` & `RT-03`** | *Life-safety and physical hardware (valves, chillers, pool turnstiles) were tightly coupled to brittle software hard-blocks.* | Established the **3-Layer Control Boundary**: life-safety remains on independent local PLCs/relays, and every operational hardware gate includes a **Role-Authorized Break-Glass Supervisor Override** + auto-CMMS ticket. | **Ch. 1.4, Modules 7, 10** |
| **`CRITICAL-04`** | *HR 6-department exit clearance held final statutory wages/severance hostage to unreturned uniforms/assets.* | **Decoupled Statutory Payroll Settlement (`HR-03`) from Asset/Access Exit Clearance (`HR-08`)**; unreturned items generate a separate documented recovery claim without blocking statutory wages. | **Module 12 (`HR-08`)** |
| **`CRITICAL-05` & `RT-09`** | *KMK Art. 31 voting missed the `<=40 unit` 2-proxy rule and conflated the `1/3` (`33.3%`) direct-owner cap with the `5%` proxy cap.* | Implemented all three *KMK Art. 31* rules distinctly (`33.3%` direct owner cap, `2-proxy` cap for $\le 40$ units, `5%` proxy cap for $>40$ units) and made the *KMK Art. 20* penalty cap a configurable policy toggle. | **Module 11 (`TS-08/12`)** |
| **`CRITICAL-06`** | *`KDV Art. 13/l` (`0% VAT`) health-tourism exemption relied on a simple passport check.* | Replaced with a **5-Point Statutory Evidence & Accountant/Medical Director Sign-Off Workflow (`SPA-04`)** verifying non-residency, Ministry clinic authorization, and qualifying clinical codes. | **Module 7 (`SPA-04`)** |
| **`HIGH-01` & `RT-01`** | *Contradiction between "zero overbooking" and external OTA race conditions / 48h offline edge split-brain.* | Added the **Offline Contingency Lease Pool** between Cloud CRS and Edge, and replaced "zero overbooking" claims with atomic internal allocation + a deterministic **External Conflict Resolution Queue (`PMS-11`)**. | **Module 3 & Ch. 3** |
| **`RT-02` & `HIGH-06`** | *Synchronous Three-Ledger Trial Balance checks on central GL control rows would cause severe row-lock contention during 450-room checkouts.* | Replaced synchronous central-row locking with **Partitioned Sub-Ledger Buckets (`fin_subledger_buckets`)** and defined exact per-property/per-book transaction boundaries. | **Module 5 (`PMS-05/06`)** |
| **`RT-06` & `HIGH-04`** | *KVKK Crypto-Shredding (`pii_subject_keys`) could destroy fiscal/clinical identities still under 5/10/20-year statutory retention.* | Renamed AI layer to **Restricted Pseudonymous Processing** and added `trg_guard_statutory_retention_before_shred` protecting fiscal/clinical snapshots until `max(VUK_5y, TTK_10y, MoH_20y)` expires. | **Module 4 & Vault** |
| **`HIGH-08` & `RT-04`** | *Single wristband combined access, custody, waivers, and offline wallet into a single point of failure.* | Split wristband into **4 Independent Server-Evaluated Scopes (`Access, Payment, Guardian Custody, Wellness`)** with Online-First POS authorization and a small capped offline micro-floor. | **Module 4 (`PMS-04`)** |
| **`HIGH-09`** | *Severe anaphylactic food allergy could be bypassed on POS via a generic manager override.* | Removed generic allergy override; POS blocks the allergen dish, offers certified safe alternatives, and triggers a **Red `ALLERGY CLEAN-STATION` KDS protocol**. | **Module 9 (`FNB-01`)** |
| **`RT-11` & `RT-12`** | *Unreturned ski/room gear blocked airport checkouts; independent guest return blocked mountain ski shuttles.* | Replaced hard checkout blocks with a **24h Contingent Pre-Auth Hold**, and linked shuttle roll-calls to **Live Campus Presence (`ANPR/Door/Wi-Fi`)** to auto-clear returned guests. | **Module 8 (`GX-07/09`)** |
| **`RT-13` & `HIGH-07`** | *Scope creep (20 ML models + 18 raw hardware drivers + custom e-Defter HSM built from scratch in v1.0).* | Structured into **5 Successive Product Layers**, isolated hardware behind `Panoptes Bridge`, used Special Integrator APIs (*Özel Entegratör*) for GİB e-docs, and deferred complex ML models to Layer 5 after deterministic rules. | **Ch. 1.2 & Module 12** |
