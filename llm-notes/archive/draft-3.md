# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Top-Down System Architecture, Competitor Screen Mechanics, UI Delivery & Backend Execution Specification (v5.0 — Post-Architect & Red-Team Validated Edition)

**Document Lineage & Red-Team Audit Trail:**
* **Chronological Early Draft (`v1.0`):** [`llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md)
* **Departmental Hardware/Edge-Case Draft (`v3.0`):** [`draft-2.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/draft-2.md)
* **Round 1 Multi-Model Red-Team Audits:** [`out-redteam/gpt.txt`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/gpt.txt), [`out-redteam/argon-cleancontext.txt`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/argon-cleancontext.txt), [`out-redteam/sonnet.txt`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/sonnet.txt)
* **Round 2 System Architect & Hospitality UX/Backend Red-Team Audits (`v4.0 -> v5.0`):**
  * **Principal System Architect Red-Team (`Argon`):** [`out-redteam/argon-v4-architect-redteam.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/argon-v4-architect-redteam.md)
  * **Hospitality Screen & Backend Red-Team (`Flash 3.8`):** [`out-redteam/flash-v4-architect-redteam.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/flash-v4-architect-redteam.md)

---

## Executive Purpose of This Document (`v5.0`)

Earlier iterations (`v1.0–v3.0`) over-indexed on physical/sensor minutiae (water temperatures, valve percentages, hardware chip internals), while `v4.0` established the clean top-down product structure but left several **UI shell bottlenecks, omitted screen IDs, missing everyday hotel operational workflows, and under-specified backend API/database contracts** uncovered by our `Argon` and `Flash 3.8` System Architect Red-Team audits.

This **`v5.0` Definitive Engineering & Product Specification** resolves every gap identified across both red-team rounds from **top to bottom**:
1. **Macro System Structure, Typed Capability Contracts & Service Boundaries (Part I, Ch. 1):** Defines the 5 commercial product layers, the **6 Typed Domain Capability TypeScript Interfaces**, the **Synchronous RPC vs. Asynchronous NATS JetStream Inter-Service Matrix**, and the **Dual-Mode Seat & Shift-Terminal Fast-Switch (`<150ms PIN/NFC`) Licensing Engine**.
2. **Competitor Screen Mechanics & The 3-Tier Contextual Viewport Shell (Part I, Ch. 2):** Benchmarks how **Oracle Opera Cloud, ElektraWeb, Mews, Protel, Oracle Simphony POS, Book4Time/TAC Spa, Riser Timeshare, and Logo/SAP** operate on screen, and replaces `v4.0`'s overly rigid "single 450px drawer for everything" rule with a **3-Tier Contextual Viewport Architecture** (`Tier 1 Slide-Over Inspector`, `Tier 2 Full-Canvas Dedicated Workspace`, and `Tier 3 Hardware/Security HUD Modal`).
3. **Complete Screen-by-Screen Delivery & Everyday Hotel Operations (Part II, Modules 1–13):** Fulfilling **100% of referenced screen IDs (zero "ghost screens")** using a rigorous **8-Point Screen Anatomy** (`Viewport Tier, Layout Zones, Data Grid Columns, Interactive Controls, Validation Rules, API Calls, State Transitions, Real-Time WebSocket Events`) and explicitly specifying **all everyday hospitality workflows**—including **Package Wrapper & Allowance Accounting (`USALI` departmental splits + breakage)**, **Automated Folio Routing Codes**, **Sharers & Staggered Split Stays**, **Mid-Stay Room Moves & Paid Upsells**, **Sleep/Skip Discrepancy Resolution**, **Statutory GİB `e-İade` / `Gider Pusulası` & Advance Deposit Mahsup**, **24/7 Outlet Business-Date Rollover**, **POS Pre-Fire vs. Post-Fire Waste**, **Couples/Multi-Therapist Spa Bookings**, and **City Ledger (`AR`) `MT940` Auto-Reconciliation**.
4. **Formal Backend State Machines, REST API Contracts & Column-Level Database Schemas (Part II & Part III):** Provides all **7 Core Mermaid State Machines**, exact **REST API Endpoints + Request/Response Contracts**, and **Column-Level PostgreSQL 17.11 Schemas (PKs, FKs, GiST Exclusion Constraints, and RLS Policies)**.

---

# PART I: TOP-DOWN SYSTEM STRUCTURE, PRODUCT LAYERS & GLOBAL UI/UX SHELL

## Chapter 1: Macro System Architecture, Typed Capabilities & Service Contracts

### 1.1 Core Architectural Thesis: A Property as a Composable Graph of Capabilities
Standard hotel PMS platforms (*Mews, Cloudbeds, standard Opera*) assume a hotel is simply a list of **Rooms** and **Reservations**, forcing properties to bolt on 5–8 disconnected third-party databases for POS, Spa, Kids Club, Timeshare/HOA, Warehouse, and Accounting.

Panoptesh models any hospitality property—from a **50-room boutique city hotel** to a **1,500-unit thermal, ski, or timeshare resort (*Beta Validation Tenant #1: Narven*)**—as a **unified graph of Typed Composable Capabilities** sharing one identity layer, one financial sub-ledger, and one real-time event bus:

```mermaid
flowchart TB
    subgraph ClientLayer["1. Client & Screen Delivery Layer (Web / Tablet / POS / Kiosk / Mobile PWA)"]
        WebApp["Unified Staff Web App (React / Next.js)\n3-Tier Viewport Shell: PMS • CRS • RMS • Finance • WMS • HOA"]
        TouchPOS["Touch POS & KDS Shell\nRestaurants • Bars • Minimarket • Spa Desk (Sub-150ms PIN/NFC Switch)"]
        MobileOps["Staff Mobile PWA\nHousekeeping • Bell Desk • CMMS Tech • Activity Gate"]
        GuestWhiteLabel["White-Label Guest & Owner Portal\niOS/Android PWA • Lobby Kiosk • Smart TV"]
    end

    subgraph APIGateway["2. API Gateway, Auth & Tenant Isolation Layer"]
        Gateway["REST / GraphQL / WebSocket Gateway\nJWT Session + Named/Terminal License Check + RLS Tenant Binding"]
    end

    subgraph CoreServices["3. Modular Backend Domain Services (Go / TypeScript / Python Workers)"]
        IdentitySvc["Identity, RBAC, Terminal Switch & Pseudonymous Vault Service"]
        FacilitySvc["Tenant & Composable Sub-Facility Capability Engine"]
        InvRateSvc["Inventory, Lock-Off DAG, Package Wrapper & RMS Service"]
        ResFrontSvc["Reservation, CRS, Sharer/Routing & Front Office Service"]
        FolioFinSvc["4-Window Folio, Allowance Sub-Ledger & Dual-Ledger Service"]
        POSSvc["F&B POS, KDS & Retail Tenant Clearinghouse Service"]
        SchedSvc["4D Resource Scheduler (Spa, Suites, Activities, Rentals)"]
        TimeshareHOASvc["Timeshare Contracts, ClubPoints & HOA/Aidat Service"]
        WMSSvc["Procurement, Multi-Depot WMS & Recipe BOM Service"]
        HRSvc["Workforce Roster, Attendance & Payroll Bridge Service"]
    end

    subgraph DataLayer["4. Data, Ledger & Event Persistence Layer"]
        PG["PostgreSQL 17.11 OLTP\nRow-Level Security (RLS) + GiST Constraints + Append-Only Sub-Ledgers"]
        PIIVault["Isolated PII Vault Schema\nPer-Subject Encryption + Statutory Retention Guards"]
        NATS["NATS JetStream Event Bus & Transactional Outbox"]
        CH["ClickHouse OLAP Analytics & Reporting Cubes"]
    end

    subgraph IntegrationEdge["5. Adapter Hub & On-Premise Hardware Bridge (Panoptesh Bridge)"]
        CloudIntegrations["Cloud Integrators\nOTA Channel Mgr • E-Invoice (Özel Entegratör) • KBS/U-ETDS • Payment Gateway"]
        EdgeBridge["Local Property Bridge Daemon\nDoor Locks (SALTO) • Fiscal EFT-POS (GMP3) • MRZ Scanners • Turnstiles • BMS Read-Only/Intent"]
    end

    ClientLayer --> APIGateway --> CoreServices
    CoreServices --> DataLayer
    CoreServices <--> NATS
    NATS <--> IntegrationEdge
```

### 1.2 The 5 Successive Product & Commercial Layers
Panoptesh is architected and commercially packaged in **5 decoupled product layers** so that a 50-room hotel never sees timeshare or commissary complexity, and engineering delivery progresses cleanly from a rock-solid core to specialist extensions:

| Product Layer | Commercial Package | Included Functional Modules | Target Customer |
| :--- | :--- | :--- | :--- |
| **Layer 1: Panoptesh Foundation** | `CORE-PLATFORM` *(Mandatory)* | Multi-tenant organization/property management, Named-Seat & Shift-Terminal licensing engine, Role-Based Access Control (`RBAC`), Composable Sub-Facility Registry, Audit Trail, Maker-Checker Approval Engine, and Integration Adapter Framework. | All Tenants |
| **Layer 2: Hospitality PMS Core** | `PACK-PMS-CORE` *(Core MVP)* | Room/Unit & Lock-Off Inventory, Rate/Package Wrapper & Allowance Engine, Reservations, Group Rooming Lists, Tape Chart, Check-In/Out, Sharers, Routing Codes, `KBS` Police Reporting, 4-Window Folio & Fiscal Cashiering, Housekeeping & CMMS Task Board, and Core Financial Sub-Ledger (`USALI + Local GAAP/THP`). | Boutique Hotels, City Hotels, Standard Resorts |
| **Layer 3: Resort, POS & Guest Experience** | `PACK-RESORT-OPS` *(Add-On)* | Multi-Concept F&B Touch POS & KDS, 4D Spa/Hammam & Private Bath Suite Scheduling, Multi-Scope Wristband/Card Credentialing, Kids Club & Activity Booking, and White-Label Guest App/Kiosk. | All-Inclusive, Thermal, Beach & Mountain Resorts |
| **Layer 4: Enterprise & Specialist Extensions** | `PACK-TIMESHARE-HOA` `PACK-WMS-ERP` `PACK-CLINIC` | Deeded Timeshare (*Devremülk*) & Vacation Club, KMK HOA (*Aidat*, Sub-Meters & Owner Rental Pool), Multi-Depot Warehouse (`WMS`) & Recipe Cost Control, Retail Tenant Leasing, Workforce Rostering, and Medical/FTR Clinic Billing. | Timeshare Villages, Mixed-Use Mega-Resorts, Medical Spa Hotels |
| **Layer 5: Intelligence, Hybrid Edge & Telemetry** | `PACK-AI-EDGE` *(Advanced)* | Open-Pricing RMS Solver, Pseudonymous AI Copilot & BI Studio, On-Premise Offline Edge Sync Node, and BMS/Plant Telemetry Dashboards. | Enterprise Chains & Remote Mega-Campuses |

### 1.3 Typed Composable Sub-Facility Contracts (Executable TypeScript & JSON-Schema Interfaces)
Per the **Argon System Architect Red-Team (`Dimension 1.1`)**, the 6 Composable Sub-Facility Capabilities are not loose JSON flags; they are strictly validated **Typed Domain Capability Contracts** stored in `sub_facility_capabilities` and compiled into runtime policy evaluators by `FacilityAndGovernanceService`:

```typescript
// 1. ProfitCenterCapability — Binds venue to USALI 12th Ed., Statutory THP GL & Tax Rules
export interface ProfitCenterCapability {
  capabilityType: 'PROFIT_CENTER';
  usaliScheduleCode: 'SCH_1_ROOMS' | 'SCH_2_FNB' | 'SCH_3A_SPA' | 'SCH_3B_GOLF_REC' | 'SCH_3C_HEALTH_CLINIC' | 'SCH_4_MISC_RENTALS';
  statutoryGlRevenueAccount: string;   // e.g., "600.03.001" (Spa Domestic Sales)
  statutoryGlCostAccount: string;      // e.g., "740.03.001" (Cost of Services)
  statutoryGlAllowanceContra: string;  // e.g., "610.03.001" (Sales Discounts / Package Allowance Transfer)
  defaultVatRatePct: 0 | 1 | 10 | 20;
  vatExemptionRuleCode?: 'NONE' | 'KDV_13L_CODE_351_HEALTH_TOURISM' | 'DIPLOMATIC_EXEMPT';
  subjectToOccupancyTax2Pct: boolean;  // True for overnight accommodation & bundled room packages
  defaultFolioWindow: 1 | 2 | 3 | 4;
  commercialModel: 'HOTEL_OWNED' | 'MODEL_A_AGENCY_PASS_THROUGH' | 'MODEL_B_CONSIGNMENT_REVSHARE' | 'MODEL_C_FIXED_OR_TURNOVER_LEASE';
}

// 2. BookableResourceCapability — Governs how the venue's capacity is scheduled
export interface BookableResourceCapability {
  capabilityType: 'BOOKABLE_RESOURCE';
  schedulingMode: 'NIGHTLY_UNIT_DAG' | '4D_APPOINTMENT_GANTT' | 'AGE_TIER_CAPACITY_BUCKET' | 'SERIALIZED_GEAR_POOL' | 'SEAT_MANIFEST';
  requiredDimensions: Array<'CABIN_OR_SUITE' | 'QUALIFIED_STAFF' | 'MOBILE_EQUIPMENT' | 'GENDER_SCHEDULE_BLOCK'>;
  minSlotMinutes: number;              // e.g., 15, 30, 60
  turnaroundSanitizeBufferMinutes: number; // e.g., 15m auto-appended to occupied_tstzrange
  allowMultiStaffPerSlot: boolean;     // True for Couples Massage (1 Cabin x 2 Therapists)
  allowWalkInNonResident: boolean;     // True for Day-Pass Spa / Adventure guests
  cancellationCutoffHours: number;
}

// 3. POSCatalogCapability — Attaches menu, barcode/scale rules, KDS stations & WMS stock depot
export interface POSCatalogCapability {
  capabilityType: 'POS_CATALOG';
  catalogMode: 'TABLE_COURSED_DINING' | 'QUICK_COUNTER_BAR' | 'EAN13_AND_WEIGHT_SCALE_RETAIL' | 'SERVICE_TREATMENT_BILLING';
  linkedWmsDepotId: string;            // UUID of wms_depots for real-time FEFO recipe depletion
  kdsStations: Array<{ stationCode: string; name: string; backwardScheduleEnabled: boolean }>;
  acceptsPackageAllowances: boolean;   // Can draw down from pms_package_allowance_ledgers
  enforcesAnaphylacticAllergyBlock: boolean;
  offlineCredentialFloorLimitTry: number; // e.g., 500.00 TRY micro-floor for portable terminals
}

// 4. AccessControlCapability — Evaluates turnstile/door entry rules at <50ms LAN latency
export interface AccessControlCapability {
  capabilityType: 'ACCESS_CONTROL';
  requireActiveStayOrDayPass: boolean;
  requiredEntitlementCodes: string[];  // e.g., ["THERMAL_POOL_ACCESS", "KIDS_CLUB_ENROLLED"]
  ageInMonthsMin?: number;             // Evaluated via fn_age_completed_months()
  ageInMonthsMax?: number;
  genderScheduleRules?: Array<{ dayOfWeek: number[]; startTime: string; endTime: string; allowedGender: 'FEMALE_ONLY' | 'MALE_ONLY' | 'MIXED' }>;
  requireSignedWaiverTemplateId?: string; // Blocks gate unless valid adult/guardian waiver exists
  requireDualGuardianTapOut: boolean;  // True for Kids Club custody release
  blockOnMedicalContraindicationFlags?: string[]; // e.g., ["HIGH_TEMP_CARDIO_RISK"]
}

// 5. TaskWorkflowCapability — Automates cross-department state transitions
export interface TaskWorkflowCapability {
  capabilityType: 'TASK_WORKFLOW';
  lifecycleHooks: Array<{
    onTriggerEvent: 'SESSION_ENDED' | 'GUEST_CHECKED_OUT' | 'PRE_ARRIVAL_ANPR_SEEN' | 'EQUIPMENT_FAULT_REPORTED';
    spawnTaskDepartment: 'HOUSEKEEPING' | 'SPA_ATTENDANT' | 'CMMS_ENGINEERING' | 'BELL_DESK';
    taskTemplateCode: string;
    effortCredits: number;
    slaMinutes: number;
    allowSupervisorBreakGlassOverride: boolean;
  }>;
}

// 6. TelemetryAdapterCapability — Binds read-only BMS/Meter feeds with advisory thresholds
export interface TelemetryAdapterCapability {
  capabilityType: 'TELEMETRY_ADAPTER';
  protocol: 'MODBUS_TCP' | 'BACNET_IP' | 'MBUS_UTILITY_METER' | 'MQTT_SENSOR';
  datapoints: Array<{
    metricCode: 'HEATING_KWH' | 'WATER_M3' | 'POOL_FREE_CL_PPM' | 'POOL_PH' | 'COLD_ROOM_TEMP_C';
    unit: string;
    billableToFolioWindow4: boolean;
    advisoryAlertMin?: number;
    advisoryAlertMax?: number;
    autoSpawnCmmsTicketOnBreach: boolean;
  }>;
}
```

### 1.4 Inter-Service Communication Matrix (Synchronous RPC vs. Asynchronous NATS JetStream)
Per **Argon Red-Team (`Dimension 1.2`)**, cross-module calls never guess between synchronous blocking calls and asynchronous events. Every cross-service interaction follows this strict contract:

| Source $\rightarrow$ Target Flow | Protocol & Pattern | Latency SLA | Failure / Fallback Behavior & Compensation |
| :--- | :--- | :--- | :--- |
| **`POSSvc` $\rightarrow$ `ResFrontSvc` / `FolioFinSvc`**<br>*(Wristband tap: check guest allergy, package allowance & Room Charge pre-auth limit)* | **Synchronous gRPC / Internal REST** *(Read + Atomic Folio Post)* | `< 80ms P99` | If `FolioFinSvc` rejects due to `INSUFFICIENT_CREDIT_LIMIT`, POS prompts immediate `GMP3 EFT-POS` card/cash settlement on the spot. During portable Wi-Fi drop, falls back to local signed terminal cache up to `offlineCredentialFloorLimitTry (500 TRY)`. |
| **`POSSvc` $\rightarrow$ `WMSSvc`**<br>*(Deplete FEFO ingredient lots when KDS fires or check settles)* | **Async NATS JetStream (`pos.check.item_fired`, `pos.check.settled`)** via Transactional Outbox | `< 2s` eventual | **Never blocks waiter from closing a check.** `WMSSvc` consumes idempotently (`idempotency_key = check_line_id + action`). If a lot reaches `0`, triggers `wms.stock.low_alert` back to POS menu availability cache. |
| **`ResFrontSvc` $\rightarrow$ `TimeshareHOASvc`**<br>*(Verify Timeshare Owner *Aidat* balance & week entitlement at Check-In)* | **Synchronous gRPC** during Check-In preview (`PMS-03`) | `< 100ms P99` | If overdue *Aidat* exists, returns `AIDAT_ARREARS_WARNING` and injects the balance onto `Folio Window 4` for collection (or supervisor override). |
| **`TimeshareHOASvc` $\rightarrow$ `InvRateSvc`**<br>*(Owner elects Stay, Split-Week, or Rental Pool Consignment)* | **Synchronous Two-Phase Saga / Single DB Transaction** | `< 250ms P99` | Atomically updates `ts_owner_elections` and writes/releases `inv_unit_allocations` so an owner week and an OTA guest can never collide. |
| **`HousekeepingSvc` $\rightarrow$ `ResFrontSvc`**<br>*(Maid marks room `VACANT_INSPECTED` or reports `Demirbaş` damage)* | **Async NATS JetStream (`hk.room.state_changed`, `hk.demirbas.discrepancy`)** $\rightarrow$ WebSocket Push | `< 300ms` to UI | Updates Tape Chart (`PMS-01`) badge immediately and unlocks held room keys (`PMS-07`). Damage notices attach a **24h Contingent Hold Notice** without blocking checkout. |
| **`FolioFinSvc` $\rightarrow$ `CloudIntegrations` (`GİB Özel Entegratör / KBS`)** | **Async Durable Outbox (`fin_edoc_outbox` / `kbs_transmission_log`)** | `< 3s` online; queued offline | Retries with exponential backoff + jitter. Fiscal invoice row receives an immutable local sequence/UUID immediately; external GİB acknowledgment updates status `QUEUED -> GIB_ACCEPTED`. |

### 1.5 Dual-Mode Seat & Shift-Terminal Fast-Switch Licensing Architecture
Per **Argon Red-Team (`Dimension 1.3`)**, hospitality properties have two distinct staff patterns: back-office knowledge workers (`Accountants, Sales, Revenue Managers`) and high-turnover shared shift terminals (`Waiters, Bartenders, Maids, Reception Terminals`). Panoptesh supports both without friction:
1. **`NamedUserSeat` (`Back-Office / Management`):** Bound to an individual employee identity (`JWT + WebAuthn/SSO`) with concurrent session limits (`max 2 active browser tabs/devices per user`).
2. **`SharedTerminalSeat` (`Front-Desk / POS / KDS / HK / Gate Devices`):** Bound to a registered hardware terminal via an `mTLS Client Certificate / Device Enrollment Token`.
   * **Sub-150ms Staff Fast-Switch:** Multiple waiters or receptionists do **not** run full OAuth login/logout cycles between orders. Tapping an employee NFC badge or entering a 4-digit PIN on a registered `SharedTerminalSeat` swaps the active `operator_user_id` context in `< 150ms` using a locally cached, cryptographically signed **Shift Roster Credential Map**, stamping every POS line or folio posting with the exact individual's `user_id`.
   * **7-Day Cryptographic Offline License Lease (`JWT`):** The cloud license server issues a rolling **7-day RS256-signed License Lease Token** to the property's Edge Node and registered terminals. A WAN outage or cloud licensing blip can **never** lock out a hotel's reception desk or restaurant POS during service.

---

## Chapter 2: Competitor Screen Benchmark & Panoptesh 3-Tier Viewport Shell

### 2.1 How Our Competitors Function on Their Screens (And Why Users Struggle)

| Competitor Platform | How Their Screens & Navigation Function | Key UX & Backend Pain Points Panoptesh Solves |
| :--- | :--- | :--- |
| **Oracle Opera Cloud** | **Search-First Modal Maze:** Users navigate a deep top mega-menu (`Bookings -> Reservations -> Look to Book` or `Front Desk -> Arrivals`). Opening a guest profile, routing rules, fixed charges, or traces opens **4 to 6 stacked modal popups** on top of each other. | • **Context Loss:** Receptionists lose sight of the Tape Chart while buried 5 modals deep.<br>• **Lock-Off Blindness:** Connecting suites (`Parent/Child`) rely on fragile background component-room batch jobs.<br>• **Weak Local Compliance:** Needs third-party middleware bridges for Turkish `e-Fatura`, `KBS`, `GMP3 ØKC`, and `USALI <-> THP` dual accounting. |
| **ElektraWeb (Turkish Market Leader)** | **Dense ERP-Style Ribbon + Multi-Tab Data Grids:** Uses a collapsible left tree menu and dense top icon ribbons (`Add, Edit, Delete, Print, Excel, Actions`). Almost every screen is a multi-column DevExpress/Ag-Grid table with 20+ filter fields at the top and a 12-tab popup dialog for editing a reservation or folio. | • **Fragmented Silos:** Hotel PMS, Restaurant POS, Spa, and ERP/Accounting behave like separate sub-apps with inconsistent grids; **no native *Devremülk / KMK Aidat / Rental Pool* or multi-facility capability graph**.<br>• **Manual Folio Splits:** Splitting `KDV 13/l` medical lines, *TİTCK* congress companion differences, or OTA Virtual Credit Cards requires error-prone manual line dragging by cashiers. |
| **Mews PMS** | **Modern Consumer-Grade Timeline & Slide-Over Drawers:** Clean left navigation bar, smooth horizontal timeline (`Spaces`), and a right-hand slide-over drawer for reservation details and automated Stripe (`Mews Payments`) charging. | • **Built for Simple Urban/Boutique Hotels:** Lacks deep multi-facility resort operations—cannot natively run a multi-depot warehouse/butchery, a 4D medical/thermal spa with private bath turnaround cycles, complex B2B tour operator `EB1/EB2` advance contracts, or deeded timeshare/HOA ledgers. |
| **Oracle Simphony / Protel POS** | **Fixed-Button Grid Terminals:** Separate back-office configuration (`EMC`) and front-line touchscreen grids with hardcoded PLU buttons. | • **Disconnected Stock & Allergens:** Waiters cannot see live guest allergies from the PMS reservation, automated Half-Board package allowance drawdowns, or real-time FEFO recipe BOM stock depletion. |
| **Riser / SPI / Legacy Timeshare CRMs** | **Standalone Contract & Installment Tables:** Built like a basic real-estate installment tracker (`Customer -> Contract -> Senet List -> Aidat Table`). | • **Disconnected from Live Hotel PMS:** When a timeshare owner elects a Split-Week, banks to Points, or consigns their week to the Rental Pool, staff must manually re-key reservations into the hotel PMS, causing physical room collisions and *Aidat* arrears leakage at reception. |

### 2.2 Panoptesh 3-Tier Contextual Viewport Architecture (Fixing the "Single-Drawer" Fallacy)
Per the **Flash 3.8 UX Red-Team (`Area 3`)**, `v4.0`'s claim that *every* inspection happens inside a single 450px right-hand drawer was a critical UI flaw: cramming a **4-Window Split Folio (`PMS-05`)**, a **Tour Operator Contract Matrix (`PMS-14`)**, or a **3-Way Match Receiving Worksheet (`WMS-02`)** into a 450px drawer gives each column `< 115px` of width (unusable on a `1920x1080` monitor), while banning all modals breaks blocking hardware handshakes (`GMP3 EFT-POS` card tap wait).

Panoptesh replaces that with the **3-Tier Contextual Viewport Architecture** inside a persistent **Application Shell (`Top Context Bar + Collapsible Left Role Navigation`)**:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [Panoptesh] [Property: Narven Resort ▾] [Venue: All ▾] [Breadcrumbs: Front Desk > Tape Chart] [🔍 Cmd+K] [👤PIN]│ <- TOP SHELL BAR
├──────────────┬─────────────────────────────────────────────────────────────────────┬───────────────────────────┤
│ LEFT NAV     │ TIER 2: PRIMARY FULL-CANVAS WORKSPACE (1080px–1720px Fluid Grid)    │ TIER 1: CONTEXTUAL        │
│ (200px/56px) │ • Used for Tape Chart (PMS-01), 4-Window Split Folio (PMS-05),      │ INSPECTOR DRAWER          │
│              │   4D Spa Gantt (SPA-01), Tour Contracts (PMS-14), Dual-Ledger (FIN) │ (480px–560px Slide-Over)  │
│ ▾ Front Desk │                                                                     │ • Quick Res Summary       │
│   • TapeChart│  ┌──────────────┬────────────┬────────────┬────────────┬──────────┐ │ • Fast Check-In / KBS     │
│   • Arrivals │  │ Unit / Node  │ Fri 06 Nov │ Sat 07 Nov │ Sun 08 Nov │ Mon 09   │ │ • Key/Band Encoder        │
│   • In-House │  ├──────────────┼────────────┴────────────┼────────────┴──────────┤ │ • Trace / Task Quick-Add  │
│   • 4W Folio │  │ ▾ V-100 (3+1)│ [LOCKED BY CHILD A]     │ [Avail - 14,200 ₺]    │ │                           │
│ ▸ CRS & Sales│  │  ├ V-100A 2+1│ [██ Kaya Family (2A+2C) ██]                     │ │ [F6 Expand to Full-Canvas │
│ ▸ RMS & Rates│  │  └ V-100B 1+0│ [██ Owner: Demir █████]                         │ │     4-Window Folio ⤢]     │
│ ▸ HK & CMMS  │  └──────────────┴─────────────────────────────────────────────────┘ │                           │
│ ▸ Spa & Rec  │              ┌──────────────────────────────────────────────────────┴───────┐                   │
│ ▸ F&B & POS  │              │ TIER 3: HARDWARE / SECURITY HUD MODAL (Centered Non-Stacking)│                   │
│ ▸ Timeshare  │              │ • Strictly for Blocking Hardware Handshakes (GMP3 EFT-POS    │                   │
│ ▸ WMS & ERP  │              │   Card Tap Wait, Desko Scan) & Supervisor 2FA/PIN Challenges │                   │
└──────────────┴──────────────┴──────────────────────────────────────────────────────────────┴───────────────────┘
```

#### Exact Rules of the 3 Viewport Tiers:
1. **`Tier 1: Contextual Slide-Over Inspector Drawer (480px–560px Right Drawer)`:**
   * Opens over the right edge of the primary canvas when clicking a reservation bar on `PMS-01`, an appointment on `SPA-01`, or a room card on `OPS-01`.
   * Used for **single-entity quick actions**: viewing guest summary, scanning IDs for `KBS` (`PMS-03`), encoding wristbands (`PMS-04`), adding a note/trace, or viewing folio balance summary.
   * **Zero Drawer Stacking:** Clicking a deep action (`e.g., [F6 Open 4-Window Folio]` or `[Edit Group Contract]`) smoothly expands into **`Tier 2: Full-Canvas Workspace`** while preserving the exact prior canvas state in the top **Breadcrumb Context Stack** (`press Esc to return in < 50ms`).
2. **`Tier 2: Dedicated Full-Canvas Multi-Pane Workspace (100% of Main Viewport — 1,660px+ with collapsed nav)`:**
   * Automatically collapses the Left Sidebar (`Zone 2`) to a `56px` icon rail so complex multi-column operational screens get full horizontal real estate:
   * **Mandatory Tier 2 Screens:** `PMS-01` (Tape Chart), `PMS-02/15` (3-Column CRO Quote Workbench), `PMS-05` (4-Window Split Folio — giving each window `400px+` width!), `PMS-10` (Night Audit Workbench), `PMS-12` (RMS Matrix), `PMS-14` (Tour Operator Contracts), `SPA-01` (4D Spa Gantt), `FNB-01` (Touch POS), `WMS-02/05/08` (Receiving, Recipe BOM, AvT Matrix), `TS-01/12` (Deed Matrix & KMK Voting Calculator), and `FIN-01/05` (Dual-Ledger & AR Reconciliation).
3. **`Tier 3: Focused Hardware & Security HUD Overlay (Single Non-Stacking Center Modal)`:**
   * Used **exclusively** for state-blocking physical hardware handshakes (`Waiting for Guest Card Tap / PIN on GMP3 Terminal #2`, `Place Passport on Optical Reader`, `Tap Wristband on Encoder`) and **High-Security Supervisor Break-Glass / 2FA Challenges**. Never stacks a modal on top of another modal.

#### Standardized 8-Point Screen Anatomy Used Across Part II:
To ensure every screen in Modules 1–13 is unambiguous and engineering-ready, every screen specification defines:
1. **Viewport Tier & Navigation Path** (`Tier 1 Drawer`, `Tier 2 Full-Canvas`, `Tier 3 HUD`, or `Mobile/POS/Kiosk Shell`)
2. **Screen Layout Zones & Visual Hierarchy**
3. **Exact Data Grid Columns, Badges & Visual Indicators**
4. **Interactive Controls, Keyboard Shortcuts & Bulk Actions**
5. **Client & Server Validation Rules (Hard Blocks vs. Soft Warnings vs. Break-Glass)**
6. **Backend API Endpoints Invoked**
7. **Database Tables & State Machine Transitions Triggered**
8. **Real-Time WebSocket / NATS Events Published & Subscribed**

---

# PART II: MODULE-BY-MODULE SCREEN DELIVERY, OPERATIONAL WORKFLOWS & BACKEND EXECUTION

---

## Module 1: Tenant Administration, Seat Licensing, Legal Rule Registry & Composable Sub-Facility Studio

### 1.1 Competitor Comparison
* **Opera Cloud / Protel:** Adding a new outlet, spa, or revenue center requires dozens of cryptic transaction codes (`Trx Codes`), package wrappers, and specialist consultant configuration across legacy setup tables.
* **ElektraWeb:** Configuration is spread across flat parameter tables; legal/tax changes require manual updates across hundreds of rate definitions.
* **Panoptesh Approach:** A guided **Sub-Facility Studio (`EXEC-04B`)** that instantiates the 6 Typed Domain Capabilities (`ProfitCenter + BookableResource + POSCatalog + AccessControl + TaskWorkflow + TelemetryAdapter`) in one wizard, backed by a versioned **Legal & Parameter Rule Registry (`EXEC-04C`)** and **Maker-Checker Inbox (`EXEC-03`)**.

### 1.2 Screen-by-Screen Delivery (`EXEC-03`, `EXEC-04A`, `EXEC-04B`, `EXEC-04C`, `EXEC-05`)

#### 1. Screen `EXEC-04A` — Tenant Seat & Shift-Terminal Licensing Console (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top KPI Ribbon (`Named Seats Used/Licensed`, `Shift Terminals Active/Licensed`, `Enabled Commercial Packs`, `7-Day Offline Lease Expiry Countdown`) + Left Tab (`Named Staff Seats` | `Registered Shift Terminals` | `Module Subscriptions`) + Main Ag-Grid Table + Right `Tier 1` Device/User Inspector.
* **Grid Columns:** `User / Terminal Name`, `License Type (NAMED_USER vs. SHIFT_TERMINAL_MTLS)`, `Assigned Property / Sub-Facility`, `Role Set`, `Fast-Switch PIN/NFC Enabled`, `Last Heartbeat / IP`, `Offline Lease Valid Until`, `Status (ACTIVE, REVOKED, LEASE_EXPIRED)`.
* **Interactive Controls:** `[+ Provision Named Seat]`, `[+ Enroll Shift Terminal (Generate mTLS QR)]`, `[Rotate Staff Fast-Switch PIN/Badge]`, `[Force Renew 7-Day Offline Lease]`.
* **API & Events:** `POST /api/v1/admin/licenses/terminals/enroll`, `POST /api/v1/auth/terminal-fast-switch` (`<150ms`), publishes `lic.seat.updated`.

#### 2. Screen `EXEC-04B` — Composable Sub-Facility Studio (`Tier 2 Full-Canvas Split-Wizard`)
* **Layout Zones:** Left Property Topology Tree (`Property Root -> Accommodation Wings -> Wellness Venues -> Recreation Venues -> F&B Outlets -> Retail/Leased -> Utility Nodes`) + Center 6-Step Capability Composer + Right Live JSON-Schema & USALI/THP GL Preview.
* **Interactive Controls:** Select Archetype preset (`Day Spa`, `Medical FTR Clinic`, `Private Family Bath Suites`, `Kids Club`, `Adventure Park`, `Ski Rental`, `Restaurant`, `Minimarket`, `Leased Shop Model A/B/C`) $\rightarrow$ configure the 6 Typed Capability forms (`Section 1.3`) $\rightarrow$ `[Validate & Activate Sub-Facility]`.
* **Validation Rules:** Hard-blocks activation if `ProfitCenterCapability` lacks a valid balanced `USALI <-> THP GL` mapping or if `MODEL_A_AGENCY_PASS_THROUGH` lacks a Clearing Payable GL (`336.01`).
* **API & Events:** `POST /api/v1/facilities/sub-facilities`, `PUT /api/v1/facilities/sub-facilities/{id}/capabilities`, publishes `facility.topology.changed`.

#### 3. Screen `EXEC-04C` — Versioned Parameter & Legal Rule Registry (`Tier 2 Full-Canvas`)
* **Grid Columns:** `Rule Code (e.g., TR_KDV_ROOMS, TR_KONAKLAMA_VERGISI, TKHK_ART50_COOLING_DAYS, KMK_ART20_MONTHLY_PENALTY_PCT)`, `Current Value / Formula`, `Source Classification (STATUTORY_LAW | CONTRACT_TERM | PROPERTY_POLICY)`, `Statutory Citation`, `Effective From`, `Effective To`, `Snapshot Version Hash`, `Approved By`.
* **Validation Rules:** Changing any `STATUTORY_LAW` rule requires dual sign-off (`CFO + Legal Counsel Role`) via `EXEC-03` and creates a new immutable `gov_parameter_snapshots` row so historical night-audit runs and active contracts remain pinned to their lawful snapshot.

#### 4. Screen `EXEC-03` — Maker-Checker Governance & Approval Inbox (`Tier 2 Full-Canvas Split-View`)
* **Layout Zones:** Left Filterable Queue (`Pending My Approval`, ` Rebates > Limit`, `Rate Floor Overrides`, `HOA Budgets`, `Timeshare Deed Cancellations`) + Right Side-by-Side State Diff (`Proposed Mutation vs. Current Live Entity Version`) + Bottom Action Bar (`[Approve with WebAuthn/2FA]`, `[Reject with Reason]`).
* **Optimistic Concurrency Validation (`HIGH-07`):** Clicking `[Approve]` calls `POST /api/v1/governance/proposals/{id}/execute`, which verifies `current_entity.version == proposal.target_entity_version` inside a `SERIALIZABLE` transaction; if mutated in the meantime, returns `409 ERR_STALE_PROPOSAL_STATE` and highlights the conflicting fields.

#### 5. Screen `EXEC-05` — Immutable Audit Trail & Security Forensic Explorer (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top Query Builder (`Actor User/Terminal`, `Tenant/Sub-Facility`, `Entity Type/ID`, `Action Type`, `Break-Glass Only Toggle`, `Date/Time Range`) + Main Append-Only Event Grid + Right `Tier 1` JSON Payload Diff & Cryptographic Hash-Chain Verifier (`SHA-256 prev_hash -> curr_hash`).

### 1.3 Backend Database Schema (`Module 1 Core DDL`)
```sql
CREATE TABLE tenants (
    tenant_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    legal_name TEXT NOT NULL,
    tax_office TEXT NOT NULL,
    tax_id_vkn VARCHAR(11) NOT NULL UNIQUE,
    base_currency CHAR(3) NOT NULL DEFAULT 'TRY',
    functional_currency CHAR(3) NOT NULL DEFAULT 'EUR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE properties (
    property_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_code VARCHAR(20) NOT NULL,
    name TEXT NOT NULL,
    current_business_date DATE NOT NULL,
    total_deeded_units INTEGER NOT NULL DEFAULT 0, -- Used for KMK Art. 31 <=40 vs >40 rule
    timezone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
    UNIQUE (tenant_id, property_code)
);

CREATE TABLE tenant_sub_facilities (
    sub_facility_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    facility_code VARCHAR(32) NOT NULL,
    display_name TEXT NOT NULL,
    archetype VARCHAR(40) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (property_id, facility_code)
);

CREATE TABLE sub_facility_capabilities (
    capability_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    sub_facility_id UUID NOT NULL REFERENCES tenant_sub_facilities(sub_facility_id) ON DELETE CASCADE,
    capability_type VARCHAR(32) NOT NULL CHECK (capability_type IN (
        'PROFIT_CENTER','BOOKABLE_RESOURCE','POS_CATALOG','ACCESS_CONTROL','TASK_WORKFLOW','TELEMETRY_ADAPTER'
    )),
    schema_version INTEGER NOT NULL DEFAULT 1,
    config_payload JSONB NOT NULL, -- Validated against TypeScript/JSON-Schema contracts in Sec 1.3
    UNIQUE (sub_facility_id, capability_type)
);

CREATE TABLE gov_maker_checker_proposals (
    proposal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    proposal_type VARCHAR(50) NOT NULL,
    target_table TEXT NOT NULL,
    target_entity_id UUID NOT NULL,
    target_entity_version BIGINT NOT NULL, -- Optimistic concurrency lock (HIGH-07)
    parameter_snapshot_id UUID NOT NULL,
    before_state JSONB NOT NULL,
    proposed_mutation JSONB NOT NULL,
    maker_user_id UUID NOT NULL,
    checker_user_id UUID,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED_EXECUTED','REJECTED','EXPIRED_STALE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    decided_at TIMESTAMPTZ
);
```

---

## Module 2: Inventory Topology, Lock-Off Engine, Package Wrappers & Revenue Management (`RMS`)

### 2.1 Competitor Comparison
* **Opera Cloud (`Component Rooms` vs. `Packages`):** Opera's component-room availability batch lags under high concurrency, and while Opera has strong Package Codes (`Allowance / Profit / Loss`), configuring them requires dozens of arcane transaction codes.
* **ElektraWeb:** Connecting rooms rely on manual linked blocks, and package rates (`Half-Board`, `Thermal Cure`) often dump 100% of revenue into Rooms (`GL 600.01`) while discounting restaurant POS checks to `0.00`, distorting departmental USALI P&Ls and misapplying `10% KDV` to `20% KDV` spa services.
* **Panoptesh Approach:** Database-enforced **Lock-Off Directed Acyclic Graph (`DAG`)** + **Opera-Grade Package Wrapper & Internal Allowance Sub-Ledger (`GL 380.09`)** + **Total-Profit Open-Pricing RMS (`PMS-12`)**.

### 2.2 Operational Deep-Dive: Cross-Facility Package Wrapper & USALI Allowance Engine (`Argon Dim 4.2` & `Flash 2.1.2 Fix`)
When a guest books a bundled package—such as **`Half-Board (HB)`**, **`All-Inclusive (AI)`**, or a **`5-Night Thermal & Spa Cure Package`**—Panoptesh **never** simply "discounts POS or Spa items to `0.00`" on the folio. Instead, it executes deterministic **Package Wrapper & Allowance Accounting**:
1. **Rate Decomposition Formula on the Package Code (`rms_package_wrappers`):**
   Every package rate (`e.g., 10,000 TRY/night Gross`) is decomposed by a versioned formula into:
   * **Core Accommodation Component (`SCH_1_ROOMS`, `10% KDV + 2% Konaklama Vergisi`)**
   * **Departmental Package Allowance Components** (`e.g., Dinner Allowance: 1,650 TRY Gross [1,500 Net + 10% KDV] -> SCH_2_FNB`; `Daily Spa Thermal Cure Allowance: 1,200 TRY Gross [1,000 Net + 20% KDV] -> SCH_3A_SPA`).
2. **Nightly Allowance Accrual (`GL 380.09 Package Allowance Liability Sub-Ledger`):**
   During Night Audit (`PMS-10`), the guest's `Window 1` Folio shows the single contractual `"Package Rate: 10,000.00 TRY"` line so the guest/agency invoice stays clean, while the internal sub-ledger credits:
   * `GL 600.01 Room Revenue` for the net room portion;
   * `GL 380.09.FNB` and `GL 380.09.SPA` (`pms_package_allowance_ledgers`) for the exact daily F&B and Spa allowance entitlements at their respective statutory VAT rates (`10%` vs. `20%`).
3. **Real-Time Drawdown on POS (`FNB-01`) & Spa (`SPA-01`):**
   * When the guest dines at the restaurant and orders `1,850 TRY` of food (where their daily HB allowance is `1,650 TRY`), `POSSvc` draws down `1,650 TRY` from `pms_package_allowance_ledgers` (`debiting GL 380.09.FNB -> crediting GL 600.02 F&B Revenue`) and posts **only the `200 TRY` upsell overage** as a payable charge on the guest's `Window 2 (Extras)` folio!
4. **Unconsumed Allowance ("Breakage / Profit") Resolution at Night Audit / Checkout:**
   * Each package element specifies its breakage rule (`DAILY_USE_OR_LOSE` vs. `CUMULATIVE_STAY_ROLLOVER`). Unconsumed expired allowances are swept by Night Audit from `GL 380.09` into **`GL 600.09 Package Breakage Revenue`** (mapped to Rooms or Allocated Department per tenant USALI policy) with exact VAT preservation.

### 2.3 Screen-by-Screen Delivery (`PMS-01-CFG`, `PMS-12`, `PMS-12-PKG`)

#### 1. Screen `PMS-01-CFG` — Physical Unit & Lock-Off DAG Topology Builder (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Building/Floor Tree + Center Interactive Node Graph (`Parent Virtual Suite <-> Child Physical Leaf Units`) + Right `Tier 1` Unit Attribute Inspector (`Bed Config, SQM, Effort Credits, M-Bus Meter IDs, Demirbaş Template`).
* **Interactive Controls:** Drag leaf units (`V-100A 2+1`, `V-100B 1+0`) into composite parent (`V-100 3+1 Grand Villa`), configure `coexist_key` inheritance, and set housekeeping connecting-door rules.

#### 2. Screen `PMS-12` — Revenue Management (`RMS`) Rate, Hurdle & Stay-Pattern Matrix (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top Date/Segment/Snapshot Ribbon + Upper Property Pickup & Forecast Strip + Main Category-by-Day Multi-Row Matrix + Right `Tier 1` Drawer (`Child-Age Contiguous Timeline [0..215 Months]` & `Open-Pricing Hurdle Inspector`).
* **Grid Rows per Category:** `Physical Remaining`, `Lock-Off Effective Remaining`, `OTB Occupancy %`, `Published BAR (TRY/EUR)`, `Total-GOP Bid Price Hurdle`, `MinLOS / MaxLOS`, `CTA / CTD Toggles`, `14-Bit FPLOS Mask`.
* **Validation Rules:** Attempting to save a rate below the category's `Hard Cost Floor` triggers a `Maker-Checker Proposal (EXEC-03)`. Child age brackets are validated by `trg_validate_contiguous_child_brackets` (`0..215 completed months` with zero gaps/overlaps).

#### 3. Screen `PMS-12-PKG` — Cross-Facility Package Wrapper & Allowance Studio (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Package List (`BB, HB, FB, AI, 5D Thermal Cure, Ski Pass Bundle`) + Center Allowance Split Table (`Target Sub-Facility, Daily/Stay Allowance Amount, Included SKU/Treatment Group, KDV Rate 10%/20%, Rollover vs. Daily Breakage Rule, Upsell Overage Routing Window`) + Right Margin & Tax Simulator (`shows exact Net Room, Net F&B, Net Spa, KDV 10%, KDV 20%, and 2% Konaklama Vergisi split for any test rate`).

### 2.4 Backend API & Database Schema (`Module 2 Core DDL`)
* **Key Endpoints:**
  * `GET /api/v1/inventory/availability?from=2026-11-06&to=2026-11-15&adults=2&child_birthdates=2020-08-10,2025-05-01`
  * `POST /api/v1/rms/rates/publish` • `POST /api/v1/rms/packages`
```sql
CREATE TABLE inv_physical_units (
    unit_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    unit_number VARCHAR(20) NOT NULL,
    category_id UUID NOT NULL,
    is_virtual_composite BOOLEAN NOT NULL DEFAULT FALSE,
    leaf_coexist_keys TEXT[] NOT NULL, -- For leaf: ['V100A']; For parent V100: ['V100A','V100B']
    hk_effort_credits NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    demirbas_template_id UUID,
    UNIQUE (property_id, unit_number)
);

-- Atomic Lock-Off Leaf Allocation Table (Enforces zero Parent/Child double-booking at DB level)
CREATE TABLE inv_unit_leaf_allocations (
    allocation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    reservation_id UUID NOT NULL,
    booked_unit_id UUID NOT NULL REFERENCES inv_physical_units(unit_id),
    leaf_coexist_key VARCHAR(32) NOT NULL,
    stay_daterange DATERANGE NOT NULL,
    allocation_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (allocation_status IN ('ACTIVE','RELEASED')),
    EXCLUDE USING gist (
        property_id WITH =,
        leaf_coexist_key WITH =,
        stay_daterange WITH &&
    ) WHERE (allocation_status = 'ACTIVE')
);

CREATE TABLE rms_package_wrappers (
    package_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    package_code VARCHAR(24) NOT NULL,
    name TEXT NOT NULL,
    posting_rhythm VARCHAR(24) NOT NULL CHECK (posting_rhythm IN ('EVERY_NIGHT','ARRIVAL_DAY','CUSTOM_DAY_OFFSET')),
    allowance_rules JSONB NOT NULL, -- Array of {sub_facility_id, amount, vat_pct, rollover_policy, gl_380_09_subaccount}
    UNIQUE (property_id, package_code)
);

CREATE TABLE pms_package_allowance_ledgers (
    allowance_ledger_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    reservation_id UUID NOT NULL,
    business_date DATE NOT NULL,
    target_sub_facility_id UUID NOT NULL REFERENCES tenant_sub_facilities(sub_facility_id),
    accrued_gross_amount NUMERIC(12,2) NOT NULL,
    consumed_gross_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    breakage_swept_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    vat_rate_pct NUMERIC(5,2) NOT NULL,
    rollover_policy VARCHAR(24) NOT NULL CHECK (rollover_policy IN ('DAILY_EXPIRE','STAY_CUMULATIVE')),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','FULLY_CONSUMED','EXPIRED_BREAKAGE_SWEPT'))
);
```

---

## Module 3: Central Reservations (`CRS`), Call Center (`CRO`), Channel Manager & B2B/MICE Groups

### 3.1 Competitor Comparison
* **ElektraWeb / Opera Cloud:** Reservation agents fill out a 40-field form while talking to the caller on the phone; quotes require slow PDFs; external OTA race conditions either drop webhooks or silently overbook without a structured resolution workflow.
* **Panoptesh Approach:** A **3-Column Call Center (`CRO`) Quote-to-Close Workbench (`PMS-02 / PMS-15`)** with `<200ms` SIP CTI screen-pop, 1-click **WhatsApp Interactive Quote Carousels**, live **3D Secure `Pay-by-Link` telemetry**, **Automated Group Master & Contract Routing**, and an **Accept-Then-Resolve** Channel Manager (`PMS-11`).

### 3.2 Screen-by-Screen Delivery (`PMS-02`, `PMS-08`, `PMS-11`, `PMS-13`, `PMS-14`, `PMS-15`)

#### 1. Screen `PMS-02` & `PMS-15` — Unified Fast-Quote & Call Center (`CRO`) Workbench (`Tier 2 Full-Canvas 3-Column`)
* **Layout Zones:**
  * **Top SIP CTI Call Bar:** Pops on inbound call (`<200ms`) with Caller Name, Golden Profile Tier (`Repeat Guest / Timeshare Owner`), Last Stay Summary, Children's Saved Birthdates, and `İYS / GDPR` Consent badge.
  * **Left Column (`Search & Family Builder — 320px`):** Dates (`±3d Flexible Toggle`), Adult count, Child Birthdate pickers (auto-computing completed months via `fn_age_completed_months`), Package Wrapper selector (`RO, BB, HB, AI, Thermal Cure`), Promo/Corporate code.
  * **Center Column (`Live Availability & 3-Option Quote Matrix — 880px`):** Displays categories, physical/Lock-Off availability, itemized price breakdown (`Net Room + Child Brackets + Package Allowances + 10% KDV + 2% KV`), and checkboxes to pick up to 3 options (`Good / Better / Best`).
  * **Right Column (`Live Quote Telemetry & Conversion Tracker — 460px`):** Tracks sent WhatsApp/Email quotes in real time (`SENT -> OPENED -> OPTION_SELECTED -> 3DS_OTP_ACTIVE -> PAID_CONFIRMED`) + Agent Commission Attribution ledger.
* **Interactive Controls:** `[F2 Send 3-Tier WhatsApp Quote]`, `[Send 3DS Pay-by-Link]`, `[Place 24h Tentative Option Hold]`, `[Convert to Confirmed Reservation]`.

#### 2. Screen `PMS-11` — 2-Way OTA Channel Manager & External Conflict Resolution Queue (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top Channel Health Strip (`Booking.com, Expedia, Airbnb, ETSTur, Jolly, Setur, HalalBooking, Paximum`) + Tab 1 (`ARI Sync Matrix & Parity Monitor`) + Tab 2 (`External Overbooking Resolution Queue — HIGH-01 Fix`) + Tab 3 (`OTA Virtual Credit Card [VCC] Activation Schedule`).
* **External Conflict Resolution Workflow:** When two OTAs sell the last room simultaneously before the close-out webhook lands, the second reservation is **never rejected (`HTTP 200 OK`)**; it lands in `Tab 2` with status `CONFIRMED_PENDING_ASSIGNMENT` and 1-click resolution buttons: `[Auto-Resolve via Lock-Off Parent Split]`, `[Complimentary Upgrade to Next Category]`, or `[Allocate House Buffer Unit]`.

#### 3. Screen `PMS-14` — B2B Tour Operator Allotment, `EB` Advance Burn-Down & Routing Studio (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Agency/Tour Operator Tree + Center 5-Tab Contract Workspace (`1. Season & Rate Grids`, `2. Allotment & Release Calendar`, `3. EB1/EB2/EB3 Advance Cash Burn-Down Ledger [GL 380.02]`, `4. Anti-Name-Swap Cutoff Guard`, `5. Automatic Folio Routing Rules`).
* **Validation Rules:** If an agency submits a rooming list modification that changes the primary guest name on an Early Booking (`EB1 35% discount`) reservation after the contract's `EB Cutoff Date`, `PMS-14` blocks silent name replacement and automatically reprices the booking to the current season contract rate (unless overridden via `EXEC-03`).

#### 4. Screen `PMS-13` — MICE Function Space Diary & Live Redline BEO Workbench (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Combinable Space Tree (`Grand Ballroom = Hall A + Hall B + Hall C`, `Foyer`, `Boardrooms`) + Center Interactive Event Gantt (`Setup -> Event -> Teardown` with GiST exclusion across parent/sub-halls) + Right Banquet Event Order (`BEO`) Editor with **Live Redline Diffs** (`pushes real-time cover/menu/AV changes to Kitchen KDS and Banquet Captain tablets`).

#### 5. Screen `PMS-08` — Group Rooming List & Regulated Medical Congress (`TİTCK / EFPIA`) Splitter (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top Group Master Summary (`Linked Virtual PM Master Folio #9001`) + Main Spreadsheet-Style Rooming List Grid (`Drag-and-drop Excel import, inline companion editing, bulk room auto-assignment, bulk key pre-encoding`) + Right `TİTCK` Compliance Rule Inspector.
* **Automated Group & Congress Routing:** Automatically routes single-occupancy base room + breakfast to the **Group Master Folio (`Virtual PM Room`)** or `Window 1 (Pharma Sponsor)` while routing any companion rate delta ($\text{Rate}_{\text{DBL}} - \text{Rate}_{\text{SGL}}$) and personal extras to `Window 2 (Guest Personal)`—guaranteeing zero companion PII or entertainment charges ever appear on the sponsor's `e-Fatura`.

### 3.3 Backend API & Formal Reservation State Machine (`Module 3`)
* **Key Endpoints:** `POST /api/v1/crs/quotes`, `POST /api/v1/crs/reservations`, `POST /api/v1/crs/webhooks/{ota_provider}` (`HMAC + integration_inbox_events idempotency`), `POST /api/v1/crs/groups/{group_id}/rooming-list/import`.

```mermaid
stateDiagram-v2
    [*] --> INQUIRY_QUOTE : Quote Created (PMS-02/15)
    INQUIRY_QUOTE --> TENTATIVE_HOLD : Option Hold (TTL Timer)
    TENTATIVE_HOLD --> EXPIRED_RELEASED : Hold TTL Expired
    INQUIRY_QUOTE --> CONFIRMED : 3DS Deposit / VCC / B2B Voucher
    TENTATIVE_HOLD --> CONFIRMED : Payment Confirmed
    [*] --> CONFIRMED_PENDING_ASSIGNMENT : Simultaneous OTA Webhook on Last Unit (HIGH-01)
    CONFIRMED_PENDING_ASSIGNMENT --> CONFIRMED : Lock-Off Split / Upgrade Assigned (PMS-11)
    CONFIRMED --> WAITLISTED : Guest Requests Sold-Out Dates
    WAITLISTED --> CONFIRMED : Inventory Released & Offer Accepted
    CONFIRMED --> CANCELLED : Guest/OTA Cancellation (Applies Penalty Rule)
    CONFIRMED --> NO_SHOW : Night Audit Rollover Without Check-In (PMS-10)
    NO_SHOW --> CONFIRMED_REINSTATED : Late Arrival Reinstatement (Same Business Date)
    CONFIRMED --> CHECKED_IN : Front Desk / Kiosk Check-In + KBS Sent (PMS-03)
    CHECKED_IN --> IN_HOUSE_ROOM_MOVED : Mid-Stay Room Move / Upsell Executed
    IN_HOUSE_ROOM_MOVED --> CHECKED_IN : New Unit Active + Old Unit -> VACANT_DIRTY
    CHECKED_IN --> CHECKED_OUT : Folio Settled (0.00 Balance) + Keys Revoked (PMS-06)
    CHECKED_OUT --> FOLIO_REOPENED_POST_STAY : Same-Day Late Charge / Adjustment
    FOLIO_REOPENED_POST_STAY --> CHECKED_OUT : Post-Stay Settlement Completed
```

---

## Module 4: Front Office, Interactive Tape Chart, Sharers, Room Moves, Express Check-In (`KBS`), Multi-Scope Wristbands & Guest Relations

### 4.1 Competitor Comparison
* **Opera Cloud / Protel:** Check-in for a family of 4 requires opening each sharer profile one by one, scanning passports in a popup, clicking "Send to Police (`KBS`)", and encoding keycards individually. Mid-stay room moves, staggered sharer arrivals, or Sleep/Skip discrepancies require navigating 5 different menus.
* **ElektraWeb:** Good visual Room Rack and `KBS` integration, but Lock-Off parent/child visibility on the Tape Chart is clunky, and wristband/keycard encoding is not separated into independent server-evaluated scopes (`Access vs. Payment vs. Custody`).
* **Panoptesh Approach:** **Interactive Lock-Off Tape Chart (`PMS-01`)** + **Single-Screen Family & Staggered-Sharer Check-In (`PMS-03`)** + **4-Scope Credential Encoder (`PMS-04`)** + **Guided Mid-Stay Room Move & Upsell Drawer** + **Unified Guest Golden Profile (`PMS-09`)**.

### 4.2 Everyday Front-Office Operational Workflows (`Argon Dim 2.2–2.4` & `Flash Area 2.1.3–2.1.6`)

1. **Sharers & Staggered Split-Stay Companion Engine (`pms_reservation_companions`):**
   * In real hotels, companions in the same room frequently arrive or depart on different dates (`e.g., Husband checks in Friday–Sunday; Wife and Child stay Friday–Tuesday`).
   * Every companion row in `PMS-03` has its own `companion_check_in_date`, `companion_check_out_date`, `kbs_status`, and `credential_id`.
   * **Automated Rate & Legal Execution:**
     * When a staggered sharer checks in on Day 2, the receptionist scans their ID on `PMS-03` $\rightarrow$ transmits their individual `KBS` arrival record $\rightarrow$ encodes their wristband for `[Day 2 .. Departure]` $\rightarrow$ and `ResFrontSvc` automatically adjusts the nightly occupancy rate tier (`e.g., SGL -> DBL` for the overlapping nights) per the booked rate plan.
     * When a companion departs early on Day 3 while the primary guest stays until Day 5, clicking `[Check Out Companion Only]` on `PMS-03` settles their personal sub-folio lines (if any), revokes **only that companion's wristband**, and transmits their individual **Police/Jandarma `KBS` Checkout (`Çıkış`)** without checking out the room!

2. **Mid-Stay Room Move, Paid Upsells vs. Operational Upgrades & Early/Late Checkout Workflow:**
   * Dragging an `IN_HOUSE` bar vertically on the Tape Chart (`PMS-01`) or clicking `[Room Move / Upgrade]` in the `Tier 1` Inspector opens the **4-Step Room Move & Upgrade Flow**:
     * **Step 1 (Target Unit & Category Selection):** Displays clean, inspected units (`VACANT_INSPECTED`) in the same or higher category, checking Lock-Off DAG compatibility.
     * **Step 2 (Financial Classification — Upsell vs. Free Upgrade):**
       * **`PAID_UPSELL`:** Calculates the nightly rate delta (`e.g., +2,500 TRY/night`), posts the upsell to `Window 1` or `Window 2`, and credits the front-desk agent's **Upsell Incentive Ledger**.
       * **`COMP_OPERATIONAL_UPGRADE`:** Keeps the original rate (`0.00 delta`) and requires selecting a mandatory audit reason (`ROOM_DEFECT_HVAC`, `VIP_LOYALTY_GESTURE`, `LOCKOFF_INVENTORY_BALANCING`).
     * **Step 3 (Vacated Room Housekeeping State):** Prompts receptionist: *"Did the guest already occupy/use the old room (`> 15 mins`)?"* $\rightarrow$ Sets old unit to `VACANT_DIRTY` (or `QUICK_INSPECT_NEEDED` if under 15 minutes), spawns a **Bell Desk Luggage Transfer Task (`OPS-03`)**, and—for Timeshare/HOA stays—records the **Mid-Stay M-Bus Sub-Meter Split Reading** on old vs. new units!
     * **Step 4 (Credential Re-Keying):** Immediately updates server-side SALTO Mobile Keys/online doors and prompts `[Tap Wristbands/Cards to Re-Encode Door Access]` while keeping POS/Custody scopes intact.
   * **Early Departure & Tiered Late Checkout Engine:**
     * **Late Checkout Request:** Selecting a late checkout time on `PMS-03 / PMS-05` evaluates the property's tiered rule (`e.g., until 14:00 Free for VIP/Owner; 14:00–18:00 = 50% Daily Rate; >18:00 = 100% Full Night Charge`), checks that no incoming arrival is blocked on `PMS-01`, extends key expiration to the exact hour, and posts the late checkout fee.
     * **Early Departure (Shortened Stay):** Checks the rate plan's `Early Departure Penalty Policy` (`Free modification vs. 1-Night Penalty vs. Non-Refundable`), releases remaining nights back to `inv_unit_leaf_allocations`, and recalculates any minimum-stay (`MinLOS`) discount clawback.

3. **Sleep / Skip Occupancy Discrepancy Resolution (`PMS-01` $\leftrightarrow$ `OPS-01`):**
   * Whenever a Housekeeping attendant marks a room's physical occupancy status on their tablet (`OPS-02`) as different from the Front Office status:
     * **`SLEEP` Discrepancy (`PMS = VACANT`, `HK = OCCUPIED / Beds Used`):** Flashes a red `⚠️ SLEEP DISCREPANCY` alert banner on both `PMS-01` and `OPS-01`, locks the room from being assigned to a new arrival, and opens an urgent Front Office investigation task (to check for an unrecorded room move or unposted walk-in).
     * **`SKIP` Discrepancy (`PMS = OCCUPIED`, `HK = VACANT / Luggage Gone`):** Flags the reservation on `PMS-01 / PMS-05`: if the folio balance is `0.00` (or covered by pre-auth/VCC), allows 1-click `[Process Skip Checkout & Transmit KBS Exit]`; if an unpaid balance remains, triggers pre-auth capture or flags Security/AR.

### 4.3 Screen-by-Screen Delivery (`PMS-01`, `PMS-03`, `PMS-04`, `PMS-07`, `PMS-09`, `GX-01`, `GX-10`)

#### 1. Screen `PMS-01` — Interactive Hybrid & Lock-Off Tape Chart (`Tier 2 Full-Canvas`, Shortcut `F3`)
* **Layout Zones:** Top Filter & Discrepancy Alert Bar (`Block, Category, HK Status, Lock-Off Mode, ⚠️ Sleep/Skip Discrepancies [0]`) + Left Hierarchical Unit Tree (`V-100 Parent [3+1]` with indented `V-100A [2+1]` and `V-100B [1+0]`) + Center Virtualized 60-FPS Horizontal Timeline + Right `Tier 1` Reservation Inspector Drawer + Bottom Bulk Action Bar.
* **Visual Badges on Bars:** `KBS Status (🟢/🔴)`, `Folio Credit Utilization % Bar`, `VIP/Owner Star`, `Staggered Sharer Icon`, `ANPR Arrived at Gate Pulse`.
* **API & Events:** `GET /api/v1/pms/tape-chart`, `POST /api/v1/pms/reservations/{id}/room-move`, subscribes to `ws://.../pms.tapechart.delta`.

#### 2. Screen `PMS-03` — Express Family & Staggered-Sharer Check-In Console (`Tier 1 Drawer` or `Tier 2 Split-View`, Shortcut `F4`)
* **Layout Zones:** Top Reservation & Package Allowance Header + Center Editable Companion Grid (`1 row per adult/child`) + Bottom Pre-Auth & Key Action Bar.
* **Companion Grid Columns:** `Primary/Sharer Role`, `Full Name`, `TCKN / Passport No`, `Birthdate & Completed Months (fn_age_completed_months)`, `Arrival Date -> Departure Date (Supports Staggered Dates!)`, `Scan Status (Desko MRZ/NFC)`, `KBS Police Status (SENT_ACK / CHECKED_OUT)`, `Row Actions ([Scan ID], [KBS Send], [Early Companion Checkout])`.
* **Validation Rules:** If scanned ID birthdate shifts a child into a higher age bracket (`e.g., booked as 70m Free, actual ID is 75m 50% Child`), `PMS-03` highlights the row in amber with `[Auto-Adjust Package Supplement (+1,200 TRY)]` or `[Request Supervisor Waiver]`.

#### 3. Screen `PMS-04` — Multi-Scope Wristband & Keycard Encoder (`Tier 1 Drawer` + `Tier 3 Hardware Tap HUD`, Shortcut `F5`)
* **Grid Columns per Companion:** `Person Name & Age`, `Credential Media (DESFire EV3 Band / Card / Mobile BLE)`, `Scope 1: Door/Turnstile Valid Until`, `Scope 2: POS Charging Mode (LINKED_PREAUTH | DAILY_CAP_TRY | CASH_ONLY_BLOCKED)`, `Scope 3: Kids Club Authorized Guardian For [Child Names]`, `Scope 4: Wellness/Pool Tier`, `[Encode / Replace Lost Band]`.

#### 4. Screen `PMS-07` — Mass Turnover Wave Controller (`Tier 2 Full-Canvas`)
* **Layout Zones:** 3-Column Live Turnover Pipeline (`Col 1: Due-Out & Recent Checkouts` $\rightarrow$ `Col 2: Active Housekeeping Cleaning Queue [Auto-Prioritized by Gate ANPR / Lobby Check-In]` $\rightarrow$ `Col 3: Checked-In Guests Waiting for Room Ready [Held Keys]`).
* **Automated Execution:** The second `OPS-02` flips a waiting family's unit to `VACANT_INSPECTED`, `PMS-07` automatically activates their encoded wristbands/mobile keys and dispatches an automated WhatsApp/SMS: *"Your Residence B3-204 is inspected and ready! Your wristbands are now active."*

#### 5. Screen `PMS-09` — Guest & Owner 360° Golden Profile & MDM Merge Workbench (`Tier 2 Full-Canvas`, Shortcut `F8`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:**
  * **Left Profile Card (`340px`):** Guest Photo (optional), Golden Record UUID, VIP/Loyalty/Timeshare Owner Badges, Verified Identity Vault Status (`TCKN/Passport masked, statutory retention lock badge`), Severe Medical/Food Allergies (`Synced to FNB-01 & SPA-01`), Room/Pillow/Floor Preferences, and `KVKK / GDPR / İYS` Marketing Consent switches.
  * **Center 5-Tab History Workspace (`920px`):** `Tab 1: Stay & Folio History (Lifetime Spend, ADR, No-Show/Cancel Ratio)`, `Tab 2: Family & Household Graph (Spouse, Children with Birthdates, Authorized Guardians)`, `Tab 3: Sub-Facility Preferences (Spa Therapist Gender, Ski DIN Settings, Favorite Restaurant Table)`, `Tab 4: Timeshare Deeds & Aidat Summary`, `Tab 5: Service Recovery & Sentiment History`.
  * **Right MDM Deduplication & Merge Panel (`400px`):** Lists suspected duplicate profiles (`matched by fuzzy name + birthdate + phone/email/TCKN hash`) with side-by-side field conflict resolution and `[Execute Atomic Profile Merge]` (re-pointing reservations, folios, and loyalty history without breaking immutable fiscal `e-Fatura` snapshots).

#### 6. Screen `GX-01` & `GX-10` — Unified Guest Relations Concierge Inbox & Compliant Reputation Hub (`Tier 2 Full-Canvas`)
* **`GX-01` Layout:** Omni-channel guest message stream (`WhatsApp Business API, In-App Chat, Room QR Requests, Call Center Notes`) + SLA countdown timer (`15m target`) + 1-click task dispatch to Housekeeping (`OPS-01`), Bell Desk (`OPS-03`), or Engineering (`OPS-05`).
* **`GX-10` Compliant Pulse & Review Workflow (`CRITICAL-02`):** Sends an internal in-stay check (`30m after check-in`) to trigger immediate service recovery if needed, while sending **neutral, un-gated post-stay review invitations to 100% of checked-out guests**.

---

## Module 5: 4-Window Split Folio, Automated Routing Engine, Fiscal Cashiering (`GMP3 ØKC`), Statutory Refunds & Online Night Audit

### 5.1 Competitor Comparison
* **Opera Cloud:** Strong multi-window folios (`Windows 1–8`) and routing codes, but lacks native Turkish **GİB `e-Fatura / e-Arşiv` UBL-TR tax exemption codes (`KDV 13/l Code 351`)**, ***TİTCK* pharmaceutical congress sanitization**, **mid-stay `GMP3 ØKC` fiscal receipt deduction (*ÖKC Bilgi Fişi mahsubu*)**, and statutory **`e-İade Faturası` / `Gider Pusulası`** post-invoice refund workflows.
* **ElektraWeb:** Supports Turkish `e-Fatura`, `KBS`, and `ØKC`, but splitting a complex resort stay across an OTA Virtual Credit Card (`Window 1`), Personal Extras (`Window 2`), Foreign Medical Exemption (`Window 3`), and Corporate Sponsor / HOA Sub-Meters (`Window 4`) requires manual line dragging where cashiers frequently mix tax bases.
* **Panoptesh Approach:** **Full-Canvas 4-Window Split Folio (`PMS-05`)** + **Automated Rule-Driven Transaction Routing (`Routing Codes`)** + **Incremental Pre-Auth Credit Guard** + **Statutory VUK/GİB Invoice & Refund Engine**.

### 5.2 Everyday Cashiering & Accounting Workflows (`Argon Dim 2.1, 2.5, 2.6` & `Flash Area 2.1.1, 2.1.4, 2.1.5`)

1. **Automated Transaction Routing Engine (`pms_folio_routing_rules`):**
   * Cashiers do **not** manually drag every charge between windows at checkout. Every reservation inherits **Automated Routing Instructions** from its Corporate Profile, Tour Operator Contract (`PMS-14`), Group Master (`PMS-08`), or Check-In setup:
     * **Transaction Code Routing:** Routes specific `Trx Codes` or Sub-Facilities automatically (`e.g., Room + Tax -> Window 1 [Agency Voucher]; F&B + Minibar -> Window 2 [Guest Personal]; Medical FTR -> Window 3 [KDV 13/l]; Utility Sub-Meters -> Window 4`).
     * **Monetary Cap & Spillover Routing:** Supports daily or stay caps (`e.g., "Corporate Sponsor covers up to 1,000 TRY/day of F&B on Window 4; any overage automatically splits and routes to Window 2 Guest Personal"`).
     * **Cross-Reservation / Group Master (`Virtual PM Room`) Routing:** Routes designated charges from individual guest rooms directly to a Group Master Folio (`Virtual PM #9001`) or a travel companion's master room in real time.

2. **Incidental Credit Limit & Incremental Pre-Auth Top-Up Engine:**
   * At check-in (`PMS-03`), the guest's payment card is pre-authorized for $\text{Unpaid Stay Balance} + \text{Daily Incidental Buffer} \times \text{Nights}$ (or assigned a house credit limit).
   * Whenever a POS (`FNB-01`) or Spa (`SPA-01`) charge brings `Window 2` utilization to **`>= 85%` of the active pre-auth/credit limit**:
     1. `FolioFinSvc` triggers an **automated incremental pre-auth top-up (`MIT Incremental Auth`)** on the tokenized card on file;
     2. If the incremental top-up declines (or no card is on file), the guest's wristband `POS Charging Scope` automatically flips to **`CREDIT_LIMIT_REACHED_PAY_AT_OUTLET`** and sends a courtesy notification to the Guest App / Reception Desk—preventing uncollectible walkouts without embarrassing the guest.

3. **Statutory Turkish Tax (`VUK / GİB`) Invoice Void, Refund & Advance Deposit Deduction Reality:**
   * **Internal Folio Void vs. Issued GİB E-Document Refund (`Argon Dim 2.5 Fix`):**
     * *Before* an official `e-Fatura` or `e-Arşiv` is transmitted to GİB, a posting error on an open folio is corrected via an append-only internal contra-entry (`*Ters Kayıt*`) with reason code (and Maker-Checker approval if above threshold).
     * *After* an `e-Fatura` or `e-Arşiv` has received a GİB UUID (`ETTN`), Turkish Tax Procedure Law (`VUK`) **strictly prohibits deleting or unilaterally cancelling a final invoice via internal database adjustments alone**. `PMS-05` and `FIN-02` enforce the exact statutory path:
       1. **B2C `e-Arşiv` Post-Invoice Refund / Rebate:** If not cancelled within the same-day GİB technical window, the system generates a statutory **`Gider Pusulası` (Expense / Refund Voucher)** signed by the guest (or e-Gider Pusulası), linking its UUID to the original `e-Arşiv` ETTN before releasing the card/cash refund.
       2. **B2B `e-Fatura` Post-Invoice Refund / Rebate:** For `TICARI_FATURA` within 8 days, supports GİB Commercial Rejection (`Red Yanıtı`). After 8 days (or for `TEMEL_FATURA`), the system opens an **`AWAITING_BUYER_E_IADE_FATURASI` (Buyer Return Invoice)** reconciliation slot—ingesting the corporate buyer's incoming `e-İade Faturası` from the Special Integrator inbox before posting the credit note to `GL 610 Satıştan İadeler` and `GL 120 AR`.
   * **Advance Deposit Accounting (`GL 380.01 -> GL 108.01`) & Mid-Stay `GMP3 ØKC` Receipt Deduction (*Mahsup*):**
     * Pre-arrival 3DS payments or bank wires are recorded in **`GL 380.01 Alınan Sipariş Avansları` (Advance Deposits Liability)** (and converted at the locked receipt FX rate). At Check-In / Night Audit, the deposit transfers from `GL 380.01` to `GL 108.01 Guest Ledger`.
     * If a guest paid for a mid-stay charge or partial deposit on a fiscal **`GMP3 ØKC` cash register receipt (*ÖKC Fişi*)**, when generating the final checkout `e-Fatura / e-Arşiv`, `PMS-06` automatically populates the UBL-TR **`AdditionalDocumentReference (ÖKC Bilgi Fişi Mahsubu)`** nodes so revenue and VAT are **never double-counted** in GİB declarations!

4. **24/7 Outlet Business-Date Partitioning During Online Night Audit (`PMS-10`, `Argon Dim 2.6 Fix`):**
   * Resorts run 24-hour Lobby Bars, Room Service, and Night Spas while Night Audit executes around `02:00–03:30 AM`.
   * Panoptesh decouples **`outlet_shift_business_date`** from the instantaneous wall clock:
     * When the Night Auditor clicks `[Start Business-Date Rollover (D -> D+1)]` on `PMS-10`, any POS check already open at `02:30 AM` (or any outlet shift not yet closed) is deterministically stamped with either `Business Date D (Pre-Cutoff Batch)` or `Business Date D+1 (Post-Cutoff Batch)` at the moment of the atomic rollover marker (`rollover_cutoff_timestamptz`), **never locking POS terminals and never leaving orphan checks between dates**.

### 5.3 Screen-by-Screen Delivery (`PMS-05`, `PMS-06`, `PMS-10`)

#### 1. Screen `PMS-05` — Full-Canvas 4-Window Split Folio & Automated Routing Studio (`Tier 2 Full-Canvas`, Shortcut `F6`)
* **Viewport Allocation:** Uses **`Tier 2 Full-Canvas` (`1,660px+` width)** so all 4 Folio Windows render side-by-side at `~400px` each (`never cramped inside a 450px drawer!`):
  * **`Window 1` (Primary Stay / OTA VCC / Tour Voucher):** Shows package rate lines (`with collapsible internal USALI Allowance breakdown badge`), locked against incidentals when backed by an OTA VCC.
  * **`Window 2` (Guest Personal Extras):** Shows F&B upsell overages, Minibar, Spa treatments, and Model A retail pass-throughs, plus live **Pre-Auth Utilization Bar (`e.g., 6,200 / 10,000 TRY [62%]`)**.
  * **`Window 3` (Tax-Exempt / Clinical — `KDV Art. 13/l Code 351`):** Collects verified foreign patient clinical treatments (`displays green 5-Point Dossier Approved badge or amber Incomplete Gate lock`).
  * **`Window 4` (Corporate Sponsor / Group Master / HOA *Aidat* & Sub-Meters):** Collects *TİTCK*-sanitized single-room sponsor lines or owner utility sub-meter deltas.
* **Top Action Bar:** `[Configure Auto-Routing Rules]`, `[Split Selected Line (% / Amount)]`, `[Transfer to Another Room / Group Master]`, `[Propose Rebate / Contra-Entry (Maker-Checker)]`, `[Issue Statutory Refund (Gider Pusulası / e-İade Match)]`, `[Preview UBL-TR XML]`, `[F7 Settle Window(s)]`.

#### 2. Screen `PMS-06` — Fiscal Cashiering, Split-Tender, Advance Mahsup & FX Settlement (`Tier 2 Workspace` + `Tier 3 GMP3 Hardware HUD`, Shortcut `F7`)
* **Layout Zones:** Left Selected Window Summary (`Net, KDV 10%, KDV 20%, KV 2%, Deducted Advance Deposits [GL 380.01], Deducted Prior ØKC Receipts, Net Payable`) + Center Multi-Tender Split Calculator (`Card GMP3 EFT-POS, Cash TRY/EUR/USD/GBP at locked TCMB rate, VCC Auto-Charge, City Ledger AR Transfer [Requires Approved AR Credit Limit]`) + Right Live Fiscal Receipt & `e-Fatura / e-Arşiv` Issuance Preview.
* **`Tier 3` Hardware Handshake Overlay:** When charging a physical card on `GMP3 EFT-POS`, displays live step progress (`1. Amount Sent to Terminal -> 2. Waiting for Tap/Chip & PIN -> 3. Bank Auth RRN #99281 -> 4. ØKC Fiscal Receipt #0042 Bound to Folio`).

#### 3. Screen `PMS-10` — Zero-Downtime Online Night Audit & Exception Resolution Workbench (`Tier 2 Full-Canvas`)
* **Layout Zones:**
  * **Left 8-Step Readiness Pipeline:** `1. Pending Arrivals (No-Show / Reinstate)` • `2. Unsettled Departures (Extend / Skip Checkout)` • `3. Sleep/Skip Discrepancies` • `4. Rate Variance Audit (Booked vs. Rack/Contract Floor)` • `5. Open POS Outlet Cutoffs` • `6. KBS Police Completeness (100% Required)` • `7. TCMB Exchange Rate Snapshot` • `8. 32 Ledger Invariants Pre-Check`.
  * **Center Inline Exception Resolver:** Auditors resolve exceptions **directly inside `PMS-10` without leaving the screen** (`e.g., select 4 pending arrivals -> click [Mark No-Show & Charge 1-Night Penalty to VCC/Deposit]`).
  * **Right Execution & Trial Balance Monitor:** Shows live progress of Room/Package Allowance postings (`GL 600.01 + GL 380.09`), Breakage Sweeps (`GL 600.09`), and the **Three-Ledger Trial Balance (`Guest 108.01 + City 120.01 + Deposit 380.01 == Net GL Control`)**.

### 5.4 Formal Folio & Statutory E-Document State Machine (`Module 5`)
```mermaid
stateDiagram-v2
    [*] --> FOLIO_WINDOW_OPEN : Reservation Created / Checked In
    FOLIO_WINDOW_OPEN --> FOLIO_POSTING_ACTIVE : Nightly Room, Package Allowance, or POS Charge Posted
    FOLIO_POSTING_ACTIVE --> FOLIO_POSTING_ACTIVE : Internal Contra-Entry (*Ters Kayıt*) Before Invoice
    FOLIO_POSTING_ACTIVE --> PRE_CHECKOUT_AUDIT : Balance == 0.00 + Tax/KDV13l Gates Verified
    PRE_CHECKOUT_AUDIT --> EDOC_QUEUED_OUTBOX : Cashier Settles Window (GMP3 / VCC / AR) + Locks Window
    EDOC_QUEUED_OUTBOX --> GIB_ACCEPTED_FINAL : Özel Entegratör Returns Official ETTN UUID
    EDOC_QUEUED_OUTBOX --> GIB_REJECTED_RETRY : Schema/Network Error -> Auto-Retry / Fix Tax Profile
    GIB_REJECTED_RETRY --> EDOC_QUEUED_OUTBOX : Re-Queued with Same Idempotency Key
    GIB_ACCEPTED_FINAL --> REFUND_GIDER_PUSULASI_ISSUED : B2C e-Arşiv Post-Stay Rebate (Signed Expense Voucher)
    GIB_ACCEPTED_FINAL --> REFUND_AWAITING_BUYER_EIADE : B2B e-Fatura Post-Stay Rebate (Awaits Buyer e-İade)
    REFUND_AWAITING_BUYER_EIADE --> REFUND_RECONCILED_CLOSED : Buyer e-İade Ingested & Matched
```

### 5.5 Backend Database Schema (`Module 5 Core DDL`)
```sql
CREATE TABLE pms_folios (
    folio_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    reservation_id UUID REFERENCES pms_reservations(reservation_id), -- Nullable for Walk-In Day-Pass / Group PM
    is_group_master_pm BOOLEAN NOT NULL DEFAULT FALSE,
    incidental_credit_limit NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    active_preauth_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pms_folio_routing_rules (
    routing_rule_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    source_folio_id UUID NOT NULL REFERENCES pms_folios(folio_id),
    trx_category_filter TEXT[] NOT NULL, -- e.g., ['ACCOMMODATION'] or ['FNB','MINIBAR']
    target_folio_id UUID NOT NULL REFERENCES pms_folios(folio_id), -- Same folio or Group Master PM folio
    target_window_number SMALLINT NOT NULL CHECK (target_window_number BETWEEN 1 AND 4),
    daily_cap_amount NUMERIC(12,2), -- Spillover above cap routes to Window 2
    stay_cap_amount NUMERIC(12,2),
    priority_order SMALLINT NOT NULL DEFAULT 10
);

-- Strictly Append-Only Folio Postings Table (Protected by trg_block_folio_mutation)
CREATE TABLE pms_folio_postings (
    posting_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    folio_id UUID NOT NULL REFERENCES pms_folios(folio_id),
    window_number SMALLINT NOT NULL CHECK (window_number BETWEEN 1 AND 4),
    business_date DATE NOT NULL,
    trx_code VARCHAR(32) NOT NULL,
    entry_type VARCHAR(24) NOT NULL CHECK (entry_type IN ('CHARGE','PAYMENT','ADVANCE_MAHSUP','ALLOWANCE_CONTRA','VOID_CONTRA')),
    reverses_posting_id UUID REFERENCES pms_folio_postings(posting_id),
    net_amount NUMERIC(12,2) NOT NULL,
    vat_rate_pct NUMERIC(5,2) NOT NULL,
    vat_amount NUMERIC(12,2) NOT NULL,
    occupancy_tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    gross_amount NUMERIC(12,2) NOT NULL,
    gmp3_fiscal_receipt_no VARCHAR(64), -- Used for ÖKC Bilgi Fişi Mahsubu on final e-Fatura
    parameter_snapshot_id UUID NOT NULL,
    created_by_user_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_gross_math CHECK (gross_amount = net_amount + vat_amount + occupancy_tax_amount)
);
```

---

## Module 6: Housekeeping (`HK`), Configurable Unit Inventory (*Demirbaş*), Bell Desk (`OPS-03`), Laundry & Technical Maintenance (`CMMS`)

### 6.1 Competitor Comparison
* **Opera Cloud / ElektraWeb:** Paper-oriented morning room lists that go stale by mid-morning; no native Bell Desk luggage custody scan (`OPS-03`), no configurable 68-item residence fixture checklist (*Daire Demirbaş*), and no automated Sleep/Skip discrepancy handshake.
* **Panoptesh Approach:** **Live Effort-Credit HK Dispatch (`OPS-01`)** + **Maid Mobile Tablet (`OPS-02`)** + **Bell Desk, Valet & Luggage Tagging Console (`OPS-03`)** + **RFID/Batch Laundry (`OPS-04`)** + **CMMS Engineering (`OPS-05`)**.

### 6.2 Screen-by-Screen Delivery (`OPS-01`, `OPS-02`, `OPS-03`, `OPS-04`, `OPS-05`)

#### 1. Screen `OPS-01` — Housekeeping Supervisor Dispatch & Mass-Turnover Gantt (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top KPI & Discrepancy Ribbon (`Departures, Vacant Dirty, In Progress, Clean Waiting Inspection, Inspected Ready, ⚠️ Sleep/Skip Discrepancies`) + Left Attendant Effort-Credit Load Bar (`e.g., 14.0 / 16.0 Credits`) + Center Floor/Unit Visual Matrix + Right `Tier 1` Room & Task Inspector.
* **Interactive Controls:** `[Auto-Balance Shift Effort Credits]`, `[Bump Priority for Gate ANPR Arrival]`, `[Resolve Sleep/Skip Discrepancy with Front Desk]`, `[Approve VIP Inspection]`.

#### 2. Screen `OPS-02` — Maid & Runner Mobile Tablet Interface (`Mobile PWA Touch Shell`)
* **Layout Zones:** Prioritized Room Queue (`#1 Priority: B3-204 — Guest Waiting in Lobby!`) $\rightarrow$ 4-Tab Room Execution Card:
  * **Tab 1 (`Cleaning & Special Kits`):** Checklist + mandatory QR scan for `Baby Crib / Hypoallergenic HEPA` kits + Physical Occupancy confirmation (`triggers SLEEP or SKIP alert if mismatched with PMS`).
  * **Tab 2 (`Minibar & Welcome Amenities`):** 1-tap `+ / -` consumption buttons posting directly to `Window 2`.
  * **Tab 3 (`Configurable Unit Demirbaş / Fixture Audit`):** Visual checklist of unit appliances/robes/inventory; tapping `[Damaged / Missing]` snaps a photo and attaches a **24h Contingent Deposit Notice (`RT-11 — never blocks guest checkout`)**.
  * **Tab 4 (`Report Maintenance Fault`):** 1-tap photo + fault category (`HVAC, Plumbing, Lock, Bulb`) spawning an immediate `OPS-05` CMMS ticket.

#### 3. Screen `OPS-03` — Bell Desk, Valet Parking, ANPR Gate & Luggage Custody Console (`Tier 2` + `Mobile PWA`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:**
  * **Left Column (`Live Gate ANPR & Pre-Arrival Feed`):** Streams license plates detected at the Main Gate ANPR camera (`matched against pre-arrival reservations or Timeshare owners`), firing an instant `"VIP / Family Arriving at Gate"` toast to Reception (`PMS-01`), Bell Desk (`OPS-03`), and Housekeeping (`OPS-01`).
  * **Center Column (`Luggage Custody & Room-Delivery Board`):** Tracks barcode/NFC luggage tags across 4 states: `TAGGED_AT_CURB_HOLDING` (`when room is not ready yet`) $\rightarrow$ `AUTO_DISPATCHED_ON_ROOM_READY` (`triggered automatically the second OPS-02 marks the room VACANT_INSPECTED!`) $\rightarrow$ `IN_TRANSIT_BELLMAN` $\rightarrow$ `DELIVERED_IN_ROOM` (or `DEPARTURE_LUGGAGE_STORAGE`).
  * **Right Column (`Valet Vehicle & Key Safe Matrix`):** Records vehicle damage walk-around photos on arrival, assigns physical/electronic **Key Safe Hook #**, tracks EV Charger bay occupancy, and supports **Guest App 1-Tap `"Summon My Car"` (`APP-01`)** with live countdown ETA at the lobby porte-cochère.

#### 4. Screen `OPS-04` — Industrial Laundry & UHF-RFID / Batch Linen Tracker (`Tier 2 Full-Canvas`)
* **Layout Zones:** Top Par-Level & Loss KPI Strip + Center Soil-to-Clean Pipeline (`Floor Chute / Cart Count -> Wash/Dry Batch -> Clean Par Distribution by Block`) + Right Linen Lifespan & Discard Ledger.

#### 5. Screen `OPS-05` — Technical Services (`CMMS`) Work-Order, Spare Parts & Preventive Maintenance Console (`Tier 2` + `Technician Mobile PWA`)
* **Layout Zones:** Left Asset & Plant Hierarchy (`Rooms, Elevators, Boilers, Pool Pumps, Kitchen Equipment`) + Center Kanban/Grid (`Reported -> Assigned -> Awaiting Spare Part [WMS-04] -> In Repair -> Verified Closed`) + Right `OOO / OOS` Inventory Hold Toggle & Read-Only BMS Telemetry Inspector.

### 6.3 Formal Room Operational & Discrepancy State Machine (`Module 6`)
```mermaid
stateDiagram-v2
    OCCUPIED_CLEAN --> OCCUPIED_DIRTY : Night Audit Rollover (03:00 AM)
    OCCUPIED_DIRTY --> OCCUPIED_CLEAN : Daily Stayover Service Completed
    OCCUPIED_CLEAN --> VACANT_DIRTY : Guest Check-Out (PMS-06 / TV-01 / KSK-01)
    OCCUPIED_DIRTY --> VACANT_DIRTY : Guest Check-Out
    OCCUPIED_DIRTY --> SKIP_DISCREPANCY_REVIEW : Maid Reports Room Empty & Luggage Gone (OPS-02)
    SKIP_DISCREPANCY_REVIEW --> VACANT_DIRTY : Front Desk Processes Skip Checkout (PMS-01)
    VACANT_DIRTY --> CLEANING_IN_PROGRESS : Maid Starts Task (OPS-02)
    CLEANING_IN_PROGRESS --> VACANT_CLEAN : Maid Completes Cleaning + Demirbaş Check
    VACANT_CLEAN --> VACANT_INSPECTED : Supervisor Approves (Unlocks Check-In & Dispatches Luggage OPS-03!)
    VACANT_INSPECTED --> SLEEP_DISCREPANCY_LOCKED : Maid Finds Unregistered Guest/Used Bed in Vacant Room!
    SLEEP_DISCREPANCY_LOCKED --> OCCUPIED_DIRTY : Front Desk Resolves Room Move / Walk-In Posting
    VACANT_INSPECTED --> OCCUPIED_CLEAN : Next Guest Checks In (PMS-03)
    VACANT_DIRTY --> OUT_OF_ORDER : Engineering CMMS Hold (Deducts Sellable Inventory)
    OUT_OF_ORDER --> VACANT_DIRTY : CMMS Repair Completed -> Triggers Cleaning
```

---

## Module 7: Composable Spa, Wellness, Private Bath Suites & Optional Medical/FTR Clinic (`PACK-SPA-WELLNESS` / `PACK-CLINIC`)

### 7.1 Competitor Comparison
* **TAC Reservation Assistant / Book4Time:** Schedule **Therapist** and **Room** in separate 2D views without simultaneous 4D equipment/buffer locking; struggle with **Couples Massages (`1 Cabin × 2 Therapists`)**; and lack native Turkish `KDV Art. 13/l` health-tourism compliance dossiers or private thermal suite turnaround boards.
* **Panoptesh Approach:** **Unified 4D Resource Gantt (`SPA-01`) supporting Multi-Therapist/Couples & Walk-In Day-Pass bookings** + **Private Family Bath Turnaround Board (`SPA-05`)** + **Complete `SPA-01..10` & `GX-04` Operational Suite**.

### 7.2 Everyday Spa Operational Workflows (`Argon Dim 4.1` & `Flash Area 1.1, 2.3.1 Fix`)
1. **Multi-Therapist / Couples Appointments (`1 Cabin × 2+ Therapists`):**
   * Instead of a single `therapist_id` column on the appointment header, Panoptesh models therapist assignments via a `1-to-N` junction table **`spa_appointment_therapists`** where each therapist row carries its own PostgreSQL `EXCLUDE USING gist (therapist_id WITH =, occupied_tstzrange WITH &&)` constraint!
   * When booking a **Couples Massage** (`or 4-Hand Sultan Hamam Ritual`) on `SPA-01`, the 4D solver atomically locks `1 Double Cabin` + `Therapist A` + `Therapist B` + `Clean Buffer` in a single transaction, and splits therapist commission attribution (`50% / 50%` or role-weighted) automatically on `SPA-06`.
2. **Non-Resident Walk-In / Day-Pass Guests (`reservation_id = NULL`):**
   * Local day visitors who are not staying overnight in the hotel are checked in via `SPA-01` or `SPA-07` using a **Walk-In Day-Pass Folio (`pms_folios.reservation_id IS NULL`)**, issued a temporary Day-Pass Wristband (`valid until 22:00 today`), and settled directly on the Spa Desk `GMP3 EFT-POS` terminal (`PMS-06`).

### 7.3 Complete Screen-by-Screen Delivery (`SPA-01` to `SPA-10`, `GX-04` — Zero Omitted Screens)

#### 1. Screen `SPA-01` — 4D Multi-Venue Spa & Clinic Scheduling Gantt (`Tier 2 Full-Canvas`, Shortcut `F9`)
* **Layout Zones:** Top Sub-Facility Switcher (`Main Thermal Spa, Ladies' Hammam, FTR Clinic, Private Suites`) & Dimension Pivot (`View by Cabin | View by Therapist | View by Equipment`) + Center Interactive Gantt (`shows Treatment Block + shaded Turnaround Sanitize Tail`) + Right `Tier 1` Appointment, Couples & Day-Pass Booking Drawer.
* **Interactive Controls:** Drag-and-drop rescheduling with live 4D green/red slot highlighting (`checks Therapist Skill + Gender Rule + Cabin + Mobile Equipment simultaneously`), `[+ Book Single Treatment]`, `[+ Book Couples / Multi-Therapist Ritual]`, `[+ Issue Non-Resident Day Pass]`, `[Apply Package Cure Allowance (GL 380.09.SPA)]`.

#### 2. Screen `SPA-02` — Physician Clinical Assessment, `ICD-10` & Cure Planner (`Tier 2 Full-Canvas`, `PACK-CLINIC`)
* **Layout Zones:** Left Patient Vital-Sign & Contraindication Header (`auto-sets soft turnstile block on >40°C thermal zones if cardiovascular risk is flagged`) + Center Interactive Body Chart & `ICD-10` Diagnosis Selector + Right Multi-Day FTR/Hydrotherapy Prescription Generator (`auto-schedules 5–14 day recurring slots on SPA-01`).

#### 3. Screen `SPA-03` — Physiotherapist & Hydrotherapy Session Execution Tablet (`Tablet Touch Shell`, `PACK-CLINIC`)
* **Layout Zones:** Today's Patient Queue + Pre/Post Session Vital-Sign Log + Range-of-Motion (`ROM`) Progress Notes + Digital Patient Signature capture confirming session completion (`required before posting clinical line to Folio Window 3`).

#### 4. Screen `SPA-04` — Health Tourism `0% VAT (KDV Art. 13/l Code 351)` 5-Point Compliance Gate (`Tier 2 Full-Canvas`)
* **5-Point Mandatory Audit Dossier Checklist (`CRITICAL-06 Fix`):** Hard-blocks generating a `0% KDV (Code 351)` invoice on `Window 3` until all 5 evidence items are green and signed off by Medical Administration / Accounting: (1) Non-resident foreign passport + entry stamp scan, (2) Active Ministry of Health *International Health Tourism Certificate*, (3) Qualifying physician `ICD-10` & clinical procedure code, (4) Service performed inside the licensed clinic sub-facility, and (5) Strict separation of non-exempt hotel accommodation/F&B/cosmetic spa items onto `Windows 1 & 2`.

#### 5. Screen `SPA-05` — Private Family Bath Suites (*Aile Banyoları* / VIP Cabanas) Turnaround Board (`Tier 2 Full-Canvas`)
* **Layout Zones:** Visual Card Grid for 1..50+ Private Suites showing live state & countdown (`🟢 READY` $\rightarrow$ `🔵 IN SESSION` $\rightarrow$ `🟠 DRAINING / AWAITING CLEANING` $\rightarrow$ `🟣 CLEANING IN PROGRESS` $\rightarrow$ `💧 REFILLING` $\rightarrow$ `🟢 READY`) + **`[Supervisor Break-Glass Override]`** button (`RT-03 Fix: bypasses faulty NFC/valve sensor with Supervisor PIN + manual checklist + auto-CMMS ticket`).

#### 6. Screen `SPA-06` — Spa Retail Upsell, Home-Care Prescription & Therapist Commission Console (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:** Left Completed Session Queue + Center Retail Product Barcode/Touch Grid (`skincare, thermal mud, aromatics depleted from WMS Spa Depot`) + Right Therapist Commission & Incentive Ledger (`tracks service tier commissions, Couples split commissions, and 5–10% retail upsell bonuses, exporting directly to HR-03 Payroll`).

#### 7. Screen `SPA-07` — Smart Locker, Towel & Robe RFID Custody Kiosk/Desk Console (`Touch / Kiosk Shell`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Wristband Tap Zone + Zone/Gender Locker Availability Map + Towel/Bathrobe UHF-RFID Dispenser & Return Chute Counter (`links issued robes/towels to guest wristband; unreturned robes at hotel checkout trigger a soft 24h Contingent Hold Notice rather than blocking checkout`).

#### 8. Screen `SPA-08` — Thermal & Pool Water Quality (`pH / Free Cl`) Compliance & Lifeguard Log (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Top Pool/Basin Cards (`Indoor Thermal Pool, Outdoor Infinity Pool, Kids Splash Pool, Hammam Plunge`) showing read-only BMS sensor feeds (`Temp °C, Free Chlorine ppm, pH, ORP`) + Center Statutory Manual Photometer Cross-Check Log (`Ministry of Health 4-hour manual test entry by pool technician`) + Right Lifeguard Shift Rotation & Incident Log.

#### 9. Screen `SPA-09` — Multi-Day Cure & Wellness Package Utilization Tracker (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Tracks every in-house guest on a multi-day Spa/FTR package (`e.g., "Session 3 of 10 Completed"`), flags guests with unbooked remaining package sessions (`so Spa Reception can proactively invite them before departure`), and shows live `GL 380.09.SPA` allowance drawdown vs. unconsumed breakage.

#### 10. Screen `SPA-10` — Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Left Therapist List with Certified Skills (`Thai, Deep Tissue, Hammam Kese, Lymphatic, FTR Physio`) and **Fatigue-Point Cap per Shift (`e.g., max 6.0 heavy-effort points/day so a therapist cannot be booked for 8 consecutive deep-tissue massages`)** + Center Weekly Shift & Break Grid (`auto-synced withSPA-01 availability and HR-01`).

#### 11. Screen `GX-04` — Gender-Segregated / Mixed Facility Schedule & Turnstile Policy Controller (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Visual weekly timetable for shared thermal pools/hammams (`e.g., 08:00–13:30 Women-Only • 13:30–14:00 Transition Sweep • 14:00–19:30 Men-Only • 19:30–22:00 Family Mixed`). Automatically updates turnstile access rules (`AccessControlCapability`) and requires a signed **`[Attendant Transition Sweep Completed]`** confirmation before unlocking opposite-gender turnstiles.

### 7.4 Formal 4D Spa Appointment & Private Suite State Machine (`Module 7`)
```mermaid
stateDiagram-v2
    [*] --> SLOT_HELD_DRAFT : Receptionist / Guest App Selects 4D Slot (3m TTL)
    SLOT_HELD_DRAFT --> BOOKED_CONFIRMED : Cabin + Therapist(s) + Equipment Locked via GiST
    BOOKED_CONFIRMED --> CANCELLED_PENALTY_EVAL : Cancelled (< Cutoff = Charge / > Cutoff = Free)
    BOOKED_CONFIRMED --> NO_SHOW_POSTED : Guest 20m Late Without Notice
    BOOKED_CONFIRMED --> GUEST_ARRIVED_CHECKED_IN : Wristband Tapped at Spa Desk / Locker Assigned (SPA-07)
    GUEST_ARRIVED_CHECKED_IN --> IN_TREATMENT_SESSION : Therapist Starts Session (SPA-01 / SPA-05)
    IN_TREATMENT_SESSION --> TREATMENT_COMPLETED_POSTED : Session Ends -> Draws Allowance (380.09) or Posts W2/W3
    TREATMENT_COMPLETED_POSTED --> SUITE_DRAINING_SANITIZING : Turnaround Buffer Active (15m) + Attendant Task Spawned
    SUITE_DRAINING_SANITIZING --> CABIN_READY_AVAILABLE : Attendant NFC/Tablet Check OR Supervisor Break-Glass (SPA-05)
```

### 7.5 Backend Database Schema (`Module 7 Core DDL — Multi-Therapist 4D GiST`)
```sql
CREATE TABLE spa_4d_appointments (
    appointment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    sub_facility_id UUID NOT NULL REFERENCES tenant_sub_facilities(sub_facility_id),
    folio_id UUID NOT NULL REFERENCES pms_folios(folio_id), -- Supports Resident OR Walk-In Day-Pass folio
    guest_profile_id UUID NOT NULL,
    service_code VARCHAR(32) NOT NULL,
    cabin_id UUID NOT NULL,
    equipment_id UUID, -- Optional shared mobile equipment (e.g., Hydro-Jet, Ultrasound)
    treatment_tstzrange TSTZRANGE NOT NULL,
    occupied_tstzrange TSTZRANGE NOT NULL, -- Includes post-session turnaround sanitize buffer!
    status VARCHAR(28) NOT NULL DEFAULT 'BOOKED_CONFIRMED',
    -- 1. Cabin Non-Overlapping GiST Constraint
    EXCLUDE USING gist (property_id WITH =, cabin_id WITH =, occupied_tstzrange WITH &&)
        WHERE (status NOT IN ('CANCELLED_PENALTY_EVAL', 'NO_SHOW_POSTED')),
    -- 2. Mobile Equipment Non-Overlapping GiST Constraint
    EXCLUDE USING gist (property_id WITH =, equipment_id WITH =, occupied_tstzrange WITH &&)
        WHERE (equipment_id IS NOT NULL AND status NOT IN ('CANCELLED_PENALTY_EVAL', 'NO_SHOW_POSTED'))
);

-- 1-to-N Therapist Junction Table (Enables Couples / 4-Hand Massages with Per-Therapist GiST Locking!)
CREATE TABLE spa_appointment_therapists (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(tenant_id),
    property_id UUID NOT NULL REFERENCES properties(property_id),
    appointment_id UUID NOT NULL REFERENCES spa_4d_appointments(appointment_id) ON DELETE CASCADE,
    therapist_id UUID NOT NULL,
    role_in_session VARCHAR(24) NOT NULL DEFAULT 'PRIMARY' CHECK (role_in_session IN ('PRIMARY','CO_THERAPIST_COUPLES','ASSISTANT')),
    commission_share_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    occupied_tstzrange TSTZRANGE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    -- 3. Per-Therapist Non-Overlapping GiST Constraint
    EXCLUDE USING gist (property_id WITH =, therapist_id WITH =, occupied_tstzrange WITH &&)
        WHERE (is_active = TRUE)
);
```

---

## Module 8: Composable Recreation, Kids Club, Equipment Rental, Cabanas & Excursions (`PACK-RECREATION`)

### 8.1 Competitor Comparison
* **Opera / ElektraWeb / Mews:** Have zero native screens for Kids Club dual-guardian custody, Adventure Park minor waivers, Ski/Bike serialized rentals, Cabana maps, or `U-ETDS` excursion bus manifests.
* **Panoptesh Approach:** Complete **`GX-02`, `GX-03`, `GX-05` to `GX-09`** recreation suite plugged directly into the guest's wristband and folio.

### 8.2 Complete Screen-by-Screen Delivery (`GX-02`, `GX-03`, `GX-05`, `GX-06`, `GX-07`, `GX-08`, `GX-09` — Zero Omitted Screens)

#### 1. Screen `GX-02` — Multi-Tier Kids Club Custody & Educator Ratio Console (`Tier 2` + `Tablet Shell`)
* **Layout Zones:** Top Age-Bracket Ratio Bar (`Toddlers 0–35m [1:3], Mini 36–83m [1:8], Junior 84–143m [1:12]`) + Left Active Checked-In Children Grid (`with flashing red Severe Allergy & EPIPEN badges`) + Right Dual-Guardian Wristband Tap Drop-Off / Pick-Up Verification Panel (`blocks release if an adult not in gx_authorized_guardians taps`).

#### 2. Screen `GX-03` — Adventure Park, Watersports & Minor-Safe Digital Waiver Tablet (`Tablet Shell`)
* **Layout Zones:** Slot Capacity Grid (`Zipline, ATV, Climbing Wall, Archery, Watersports`) + Biometric/Touch Waiver Pad (`automatically enforces Parent/Guardian Co-Signature when fn_age_completed_months(birthdate) < 216`).

#### 3. Screen `GX-05` — Daily Entertainment Schedule, Amphitheater & Tournament Scoreboard Console (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:** Left Daily Activity Calendar (`Yoga, Aqua Gym, Archery Tournament, Evening Show`) published live to Guest App (`APP-01`) & Smart TVs (`TV-01`) + Center Tournament Bracket & Live Scoreboard Generator + Right Animator Staffing & Equipment Checklist.

#### 4. Screen `GX-06` — Interactive VIP Cabana, Pavilion & Beach/Pool Sunbed Map (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Interactive 2D SVG Map of Pool/Beach/Thermal Lounge Cabanas (`Color-coded: Available, Reserved, Occupied, Included in Villa Tier`) + Right `Tier 1` Booking & F&B Call-Button Inspector (`links Cabana QR service button directly to Pool Bar POS FNB-01`).

#### 5. Screen `GX-07` — Excursion Bus Seat-Map, *Kumanya* & Highway Manifest (`U-ETDS`) Console (`Tier 2` + `Driver Tablet`)
* **Layout Zones:** Interactive Coach Seat Map (`19 / 27 / 45 seats`) + Kitchen Box-Lunch (*Kumanya*) Trigger + 1-Click **Ministry of Transport `U-ETDS` API Submission** + **Smart Return Roll-Call (`RT-12 Fix: auto-clears passengers whose wristband/keycard or Wi-Fi is already detected back on hotel property`)**.

#### 6. Screen `GX-08` — Family Nature Quests & Gamified Resort Badge Studio (`Tier 2 Admin` + `APP-05 Guest View`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Configures QR/NFC exploration checkpoints across the resort (`Forest Trail, Bird Sanctuary, Thermal Spring`) where kids/families collect digital badges and redeem non-cash reward perks (`e.g., Free Ice Cream token on wristband`).

#### 7. Screen `GX-09` — Ski, Bike & Serialized Equipment Rental Console (`Tier 2 Full-Canvas`)
* **Layout Zones:** Wristband Scan $\rightarrow$ Height/Weight/Level `ISO 11088 DIN` Calculator $\rightarrow$ Barcode Scan (`Skis, Boots, Poles, Helmet, E-Bike`) $\rightarrow$ Heated Locker Assignment. Unreturned gear at hotel checkout places a **24h Contingent Pre-Auth Hold (`RT-11 Fix`)** without blocking airport departures.

---

## Module 9: F&B Touch POS, Multi-Station KDS, Bar Control, Waiter Shifts & Commercial Tenant Leasing

### 9.1 Competitor Comparison
* **Oracle Simphony / Protel POS / Adisyo:** Waiters cannot see live PMS guest allergies or automated Half-Board allowance drawdowns; KDS fires fast and slow dishes simultaneously; and Pre-Fire vs. Post-Fire voids aren't distinguished in real-time FEFO stock depletion.
* **Panoptesh Approach:** Complete **`FNB-01` to `FNB-10`** suite with **Package Allowance Drawdown (`GL 380.09.FNB`)**, **Hard Anaphylactic Allergy Shield**, **Pre-Fire vs. Post-Fire Waste Accounting (`GL 689`)**, and **Waiter Blind Cash Drop (`FNB-07`)**.

### 9.2 Everyday POS Operational Workflows (`Flash Area 1.1, 2.2.1, 2.2.2 Fix`)
1. **Course Management, Hold/Fire, Table Transfer & Check Merge (`FNB-01`):**
   * Waiters ring items grouped into `Course 1 (Starters/Soup)`, `Course 2 (Mains)`, and `Course 3 (Dessert)`, plus `Seat 1..N`.
   * Tapping `[Fire Course 1]` sends Course 1 to `FNB-02` KDS while holding Course 2 in `COURSE_HELD` until the waiter taps `[Fire Course 2]` (or an auto-timer triggers).
   * Moving a party from `Table 12 (Terrace)` to `Table 04 (Indoor)` or merging two tables executes an atomic `POST /api/v1/pos/checks/{id}/transfer-or-merge`, broadcasting live table updates to `FNB-02` KDS and runner tablets so dishes never go to the old table.
2. **Pre-Fire Void vs. Post-Fire Kitchen Waste (`WMS` Depletion Rule):**
   * **`PRE_FIRE_VOID` (`status = DRAFT_UNFIRED`):** Waiter fixes a typo before tapping `[Send to Kitchen]`. Zero kitchen ticket printed; zero `WMS` stock depleted.
   * **`POST_FIRE_VOID_WASTE` (`status = FIRED_PREPARING` or `PLATED`):** Guest changes mind or kitchen drops/burns a plate after preparation started. Requires **Supervisor Fast-Switch PIN/NFC (`<150ms` on `FNB-01`)** + mandatory reason code (`GUEST_CHANGED_MIND`, `KITCHEN_BURN_DROP`, `QUALITY_RETURN`) + choice of `[Re-Fire Replacement Now]` vs. `[Remove from Check]`. Crucially, a `POST_FIRE_VOID_WASTE` event **still depletes the `WMS` FEFO recipe ingredients** and posts their cost to **`GL 689 / USALI Kitchen Waste & Spoilage`** so `WMS-08` Actual-vs-Theoretical (`AvT`) stock counts remain 100% accurate!

### 9.3 Complete Screen-by-Screen Delivery (`FNB-01` to `FNB-10` — Zero Omitted Screens)

#### 1. Screen `FNB-01` — Multi-Concept Touch Table & Counter POS (`Touch POS Shell`)
* **Layout Zones:** Left Interactive Table/Floor Map + Center Touch Category/PLU Grid (`with live remaining WMS portion counter`) + Right Live Check, Course Grouping (`C1/C2/C3`), **PMS Package Allowance Drawdown Preview (`draws GL 380.09.FNB, charges only upsell overage to Window 2`)**, & **Anaphylactic Allergy Shield (`HIGH-09`)** + Bottom Settlement Bar (`Split by Seat/Item/1-N, Room Charge W2, Wristband Tap, GMP3 ØKC + e-Adisyon`).

#### 2. Screen `FNB-02` — Backward-Scheduled Multi-Station Kitchen Display System (`KDS Touch/Bump Shell`)
* **Layout Zones:** Station Filter (`Grill, Fish, Cold Larder, Pastry, Pass Expo`) + Color-Coded Ticket Cards (`shows Course #, Seat #, Countdown Timer, SCHEDULED_HOLD vs. FIRE_NOW synchronization, and flashing red ALLERGY CLEAN-STATION protocol banner`).

#### 3. Screen `FNB-03` — Minimarket / Deli Barcode & Variable-Weight Scale POS (`Touch POS Shell`)
* **Layout Zones:** High-speed `EAN-13` + `Prefix 27/29` weight/price-embedded barcode scanner grid + Room/Owner Folio Charge (`Window 2`) or `GMP3 ØKC` fiscal checkout.

#### 4. Screen `FNB-04` — Commercial Tenant Leasing (`Model A / B / C`) & Clearinghouse Console (`Tier 2 Full-Canvas`)
* **Layout Zones:** Manages `Model A` (Independent Merchant VKN pass-through via `GL 336.01 Tenant Clearing Payable` with zero hotel revenue/VAT contamination), `Model B` (Consignment rev-share), and `Model C` (`MAG` vs. `% Turnover Rent` + M-Bus utility billing).

#### 5. Screen `FNB-05` — All-Inclusive / Half-Board Buffet Replenishment & Live Headcount Monitor (`Tablet / Kitchen Shell`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:** Links restaurant entrance wristband tap counter (`Live Diners Inside: 312 / 450, Predicted Next 30m Arrival Wave: +85`) with Buffet Runner 1-tap trays (`[gn 1/1 Beef Stroganoff Low -> Request 20 Portions from Hot Kitchen]`), logging every buffet pan sent out against `WMS-07` batch costs to compute exact **Buffet Cost per Cover**.

#### 6. Screen `FNB-06` — Bar Control, Bluetooth Digital Scale & Pour Variance Console (`Tier 2` + `Mobile Scale App`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Connects to a Bluetooth digital scale during shift handover: bartender places open spirit bottles on the scale (`reads gross gram weight -> subtracts bottle tare weight -> converts liquid grams by specific gravity to remaining ml`) and compares **Actual Poured ml** against **POS Sold Cocktail Recipes (`FNB-01`)**, flagging over-pouring or unbilled shots per bar station.

#### 7. Screen `FNB-07` — Waiter / Bartender Shift Close, Tip Pool & Blind Cash Drop Console (`Touch POS / Kiosk Shell`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 & 2.2.1 Fix`):**
* **Layout Zones:**
  * **Step 1 (Open Check Gate):** Blocks shift close until all open tables assigned to the waiter are either settled or formally transferred (`with accepting waiter's NFC/PIN confirmation`).
  * **Step 2 (Blind Cash & Foreign Currency Count):** Waiter enters counted physical cash denominations (`TRY, EUR, USD`) **without seeing the system's expected cash total (`Blind Drop`)**.
  * **Step 3 (GMP3 EFT-POS Batch & Tip Reconciliation):** Reconciles `GMP3` terminal `Z-Report` totals, Room Charges (`Window 2`), and credit card / cash tips (`allocating tip pool shares between Front-of-House and Kitchen/Bar`), logging any cash over/short variance to `GL 197 / 397 Cashier Discrepancy`.

#### 8. Screen `FNB-08` — Sommelier Wine Cellar, Vintage Bin & Coravin By-the-Glass Tracker (`Tablet Shell`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Interactive Cellar Rack/Bin Map + Vintage & Tasting Note Guest iPad Menu + **Coravin / Open-Bottle Oxidation Timer** (`tracks open 750ml bottles sold by the 150ml glass and alerts the sommelier before a bottle exceeds its 48h/5-day freshness window`).

#### 9. Screen `FNB-09` — In-Room Dining (`Room Service`) Delivery & Tray-Pickup Tracker (`Tier 2` + `Runner Mobile`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Tracks Room Service orders from `Kitchen Prep -> Trolley Loaded (with NFC/QR Trolley Tag) -> Delivered to Room -> Guest "Clear My Tray" App Tap or 90-Minute Corridor Sweep Alert` so dirty room-service trays never sit in resort hallways overnight.

#### 10. Screen `FNB-10` — Restaurant Host Table Reservation, Pacing & Walk-In Waitlist Console (`Tablet Shell`)
* **Previously Omitted Screen Now Fully Specified:**
* **Layout Zones:** Interactive Seating Timeline & Turn-Time Pacing Grid (`caps reservations per 15-minute window so the kitchen isn't slammed by 40 tables arriving at 19:30 simultaneously`) + Guest Allergy/VIP Pre-Brief + SMS/WhatsApp Walk-In Waitlist Queue (`[Notify Guest: Your Table is Ready]`).

### 9.4 Formal POS Check & KDS Lifecycle State Machine (`Module 9`)
```mermaid
stateDiagram-v2
    [*] --> CHECK_OPEN_DRAFT : Table Seated / Wristband Tapped (FNB-01)
    CHECK_OPEN_DRAFT --> COURSE_FIRED_TO_KDS : Waiter Fires Course 1 (Pre-Fire Voids Allowed Before This)
    COURSE_FIRED_TO_KDS --> KDS_SCHEDULED_HOLD : Fast Item Held by Backward Scheduler (FNB-02)
    KDS_SCHEDULED_HOLD --> KDS_COOKING_ACTIVE : Slow Item Timer Triggers Fast Item Fire
    COURSE_FIRED_TO_KDS --> KDS_COOKING_ACTIVE : Immediate Prep Item
    KDS_COOKING_ACTIVE --> POST_FIRE_VOID_WASTE : Supervisor PIN Void -> Depletes WMS FEFO + Logs GL 689 Waste!
    KDS_COOKING_ACTIVE --> EXPO_PLATED_SERVED : Chef Bumps Ticket -> Depletes WMS FEFO Recipe Lots
    EXPO_PLATED_SERVED --> CHECK_PRINTED_E_ADISYON : GİB e-Adisyon Synchronized
    CHECK_PRINTED_E_ADISYON --> SETTLED_CLOSED : Package Allowance (380.09) + Folio W2 / GMP3 ØKC Settled
    SETTLED_CLOSED --> REOPENED_SAME_SHIFT : Supervisor Same-Shift Tender Correction (Before Night Audit)
    REOPENED_SAME_SHIFT --> SETTLED_CLOSED : Adjusted & Re-Closed
```

---

## Module 10: Procurement, Multi-Depot Warehouse (`WMS`), Recipe BOMs & Cost Control (`PACK-WMS-ERP`)

### 10.1 Competitor Comparison
* **Oracle Materials Control (`MC`) / ElektraWeb Stock:** Receiving clerks see PO quantities on screen (inviting rubber-stamp receiving fraud); carcass breakdown divides cost equally per kg or leaves rounding remainders; and GİB `e-İrsaliye / e-Fatura` 3-way matching is manual.
* **Panoptesh Approach:** Complete **`WMS-01` to `WMS-09`** suite with **Blind Dock Receiving (`WMS-02`)**, **Automated 3-Way Match (`WMS-03`)**, **Relative Market-Value Butchery Allocation (`WMS-06`)**, and **Live FEFO Recipe BOM Depletion**.

### 10.2 Complete Screen-by-Screen Delivery (`WMS-01` to `WMS-09` — Zero Omitted Screens)

#### 1. Screen `WMS-01` — Requisition, 3-Quote `NPV` Bid Matrix & Purchase Order Studio (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Departmental Requisition Queue + Center Side-by-Side Vendor Bid Matrix (`compares Nominal Quote vs. Discounted Net Present Value [NPV] adjusted for 0/30/60/90-day credit terms at current TLREF rate`) + Right Approved PO Generator.

#### 2. Screen `WMS-02` — Blind Receiving Dock & Cold-Chain Tablet Console (`Tablet Shell` + `Tier 2`)
* **Layout Zones:** Displays expected supplier truck & SKU list **with `ordered_qty` strictly hidden (`Blind Receiving`)** + RS-232 Dock Scale live weight capture + Mandatory Core Temperature Probe entry (`Frozen <= -18°C, Chilled <= +4°C`) + Lot Expiration Date (`SKT`) barcode printer.

#### 3. Screen `WMS-03` — Automated 3-Way Match (`PO <-> Blind Receiving <-> GİB e-İrsaliye / e-Fatura`) Workbench (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:** Side-by-side 3-column comparison grid matching **(Col 1) Approved Purchase Order (`WMS-01`)**, **(Col 2) Physical Blind Dock Weight/Count (`WMS-02`)**, and **(Col 3) Supplier's Incoming GİB `e-İrsaliye` & `e-Fatura` XML**.
* **Validation & Execution:** If `|Invoice_Qty - Blind_Received_Qty| == 0` and `Price <= PO_Price`, automatically approves the voucher into `GL 150 Inventory / GL 320 AP`. If a short-weight or price overcharge is detected, blocks AP posting and generates a 1-click **GİB Commercial Invoice Rejection (`Ticari e-Fatura Red`)** or **Supplier Return/Price-Difference Claim (`Fiyat Farkı / İade Faturası`)**.

#### 4. Screen `WMS-04` — Multi-Depot FEFO Stock Ledger & Inter-Depot Transfer Console (`Tier 2 Full-Canvas`)
* **Layout Zones:** Tracks `1..N` warehouses (`Main Dry Store, Cold Rooms, Main Kitchen, Pool Bar, Spa Store, HK Store`) with strict **First-Expired, First-Out (`FEFO`)** lot enforcement (`blocks transferring a newer lot while an older non-expired lot sits on the shelf`).

#### 5. Screen `WMS-05` — Nested Recipe BOM, Allergen Inheritance & Menu Engineering Studio (`Tier 2 Full-Canvas`)
* **Layout Zones:** Left Multi-Level Recipe Tree (`Raw Ingredient -> Sub-Recipe Sauce -> Plated Dish -> POS PLU`) + Center Yield/Waste & Automatic Allergen Rollup (`if any sub-ingredient contains Peanuts/Gluten, the POS dish automatically inherits the hard allergy lock on FNB-01!`) + Right **Kasavana & Smith Menu Engineering Scatter Plot (`Stars, Plowhorses, Puzzles, Dogs`)**.

#### 6. Screen `WMS-06` — Butchery Carcass Yield & Relative Market-Value Cost Allocator (`Tier 2 Full-Canvas`)
* **Layout Zones:** Input Carcass Weight & Invoice Cost (`e.g., 240 kg = 91,200.00 TRY`) + Weighed Sub-Cuts (`Bonfile, Antrikot, Kuşbaşı, Kıyma, Trim/Bone`) $\rightarrow$ allocates cost weighted by relative market value with exact `0.00` penny conservation.

#### 7. Screen `WMS-07` — Commissary *Cook-Chill* Batch & `72h` Witness Sample (*Şahit Numune*) Tracker (`Tablet / Tier 2`)
* **Layout Zones:** Blast-Chiller Time/Temp Curve Logger (`+65°C -> +3°C within 90m`, with **`[Sous Chef Break-Glass Manual Probe Override]`** per `RT-03`) + Mandatory `72-Hour` Witness Sample QR Jar Label Printer.

#### 8. Screen `WMS-08` — Monthly Actual vs. Theoretical (`AvT`) Cost Variance Workbench (`Tier 2 Full-Canvas`)
* **Layout Zones:** Compares Blind Physical End-of-Month Count (`Actual`) against `POS Sold Recipes + Buffet Pans (FNB-05) + Banquet BEOs + Post-Fire Waste (FNB-01) + Staff Meals (WMS-09)` (`Theoretical`), ranking top shrinkage ingredients by TRY and %.

#### 9. Screen `WMS-09` — Spoilage, Breakage, Return-to-Vendor (`RTV`) & Staff Meal Cost Console (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:** Logs expired/spoiled lot write-offs (`with photo + Chef/Cost Controller sign-off -> GL 689`), porcelain/glassware breakage (`GL 740`), Return-to-Vendor (`RTV` `e-İrsaliye` + `e-İade Faturası`), and **Staff Cafeteria (*Personel Yemeği*) Recipe Issues** (transferring food cost from `USALI Sch 2 F&B` to departmental `Employee Benefits` schedules).

### 10.3 Formal Procurement & 3-Way Match State Machine (`Module 10`)
```mermaid
stateDiagram-v2
    [*] --> PR_DRAFTED : Dept Head Creates Stock Requisition (WMS-01)
    PR_DRAFTED --> RFQ_3QUOTE_NPV_BIDDING : Purchasing Sends RFQ to Vendors
    RFQ_3QUOTE_NPV_BIDDING --> PO_APPROVED_ISSUED : NPV Winner Selected & Approved
    PO_APPROVED_ISSUED --> TRUCK_AT_DOCK_BLIND_COUNT : Delivery Arrives -> Clerk Weighs Blind (WMS-02)
    TRUCK_AT_DOCK_BLIND_COUNT --> REJECTED_COLD_CHAIN_BREACH : Core Temp > Limit -> Refused at Dock
    TRUCK_AT_DOCK_BLIND_COUNT --> RECEIVED_AWAITING_3WAY_MATCH : FEFO Lots Created in Quarantine
    RECEIVED_AWAITING_3WAY_MATCH --> MATCHED_POSTED_TO_AP_GL320 : PO == Blind Count == GİB e-Fatura (WMS-03)
    RECEIVED_AWAITING_3WAY_MATCH --> DISCREPANCY_HOLD_CLAIM : Short-Weight or Price Variance -> e-İade / Rejection
    DISCREPANCY_HOLD_CLAIM --> MATCHED_POSTED_TO_AP_GL320 : Credit Note / e-İade Reconciled
```

---

## Module 11: Deeded Timeshare (*Devremülk*), Vacation Club & Condominium/HOA Management (`PACK-TIMESHARE-HOA`)

### 11.1 Competitor Comparison & Statutory Compliance (`CRITICAL-01`, `CRITICAL-05`, `RT-08..10`)
* **Riser / SPI / Legacy Timeshare CRMs:** Disconnected from the live hotel PMS (causing manual re-entry collisions on Split-Weeks and Rental Pool consignments) and frequently violate *Law No. 6502 Art. 50(6)* by collecting down payments or issuing *Senet* notes inside the 14-day withdrawal period.
* **Panoptesh Approach:** Complete **`TS-01` to `TS-12`** suite integrated directly into `inv_unit_leaf_allocations` and enforcing the **strict 14-Day Zero-Collection & Zero-*Senet* Cooling-Off Gate (`SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED`)**.

### 11.2 Complete Screen-by-Screen Delivery (`TS-01` to `TS-12` — Zero Omitted Screens)

#### 1. Screen `TS-01` & `TS-02` — 4D Fractional Deed Matrix & Sales Tour Rotation Lounge (`Tier 2 Full-Canvas`)
* **`TS-01` Layout:** `Block -> Unit -> 52 Weekly Period / Season Slots` showing deeded fraction ($\sum \text{shares} \le 1.000000$), owner name, title deed (*Tapu*) volume/page, and encumbrance badges.
* **`TS-02` Layout:** Sales Rep Fair Rotation Wheel (*Çark*), Prospect Check-In, Tour Timer, and `T.O.` (Take-Over Manager) Desk Assignment.

#### 2. Screen `TS-03` & `TS-04` — Statutory Contract Studio & 14-Day Zero-Payment Cooling-Off Tracker (`Tier 2 Full-Canvas`)
* **Layout Zones:** Selects approved legal mode (`Mode A: KMK Art. 57–65 Deeded Devremülk` vs. `Mode B: TKHK Art. 50 Club Membership`; pre-paid off-plan sales prohibited under `Art. 50(8)` are hard-blocked) + captures buyer handwritten acknowledgment (`with Compliance Officer manual review fallback per RT-07`) + starts the **14-Day Zero-Payment Cooling-Off Clock (`hard-blocking down payments and Senet printing until Day 15 per TKHK Art. 50(6)`)**.

#### 3. Screen `TS-05` — Post-Cooling-Off Payment Schedule, Promissory Note (*Senet*) Vault & Bank Wire Suspense (`Tier 2 Full-Canvas`)
* **Layout Zones:** Unlocks on `Day 15` (`status = ACTIVE_POST_COOLING_OFF`) to print barcoded *Senet* notes and track vault custody (`IN_SAFE` $\leftrightarrow$ `AT_BANK_COLLECTION`). Direct owner IBAN wires are ingested into **`GL 397 Bank Wire Suspense`** with an automatic `T-24h` bank recall alert (`RT-08 Fix`).

#### 4. Screen `TS-06`, `TS-07` & `TS-10` — Owner Annual Elections, `ClubPoints` & Rental Pool (*Kiralama Havuzu*) (`Tier 2 Full-Canvas`)
* **Layout Zones:** Owners elect **(1) Deeded Stay**, **(2) Split-Week (`3N + 4N`)**, **(3) Convert to `ClubPoints` (`TS-07`)**, or **(4) Consign to Hotel Rental Pool (`TS-10`)**—atomically updating `inv_unit_leaf_allocations` and calculating net owner payouts (`after 20% GVK Art. 70 Stopaj`). Supports **Deceased Owner Estate Escrow (`GL 336.09`, `RT-10 Fix`)**.

#### 5. Screen `TS-08`, `TS-09` & `TS-12` — KMK HOA *Aidat* Billing, Sub-Meters & General Assembly Voting (`Tier 2 Full-Canvas`)
* **`TS-08` (*Aidat*):** Bills annual HOA fees per share with *634 KMK Art. 20* simple `5%/month` delay compensation (`zero compounding`).
* **`TS-09` (Sub-Meters):** Reads check-in vs. check-out M-Bus heating (`kWh`) and water (`m³`) deltas onto `Folio Window 4`.
* **`TS-12` (General Assembly Voting Calculator):** Enforces all three *KMK Art. 31* caps (`33.33%` direct multi-unit owner cap; `max 2 proxies` if property $\le 40$ units; `max 5% of total votes` by proxy if $> 40$ units).

#### 6. Screen `TS-11` — Title Deed Transfer (*Tapu Devri*), Secondary Resale & Encumbrance Workbench (`Tier 2 Full-Canvas`)
* **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
* **Layout Zones:**
  * **Left Pipeline (`Tapu & Resale Queue`):** Tracks contracts ready for Land Registry (*Tapu Müdürlüğü / WebTapu*) transfer, secondary owner-to-buyer resales, and family inheritance transfers.
  * **Center 4-Gate Transfer Readiness Checklist:** Verifies (1) Contract is past the 14-day cooling-off window and paid in full (or secured by mortgage/encumbrance per contract), (2) `0.00 TRY` overdue *KMK Aidat* balance on `TS-08`, (3) No active future reservation or unpaid Rental Pool advance on the current year's week, and (4) Uploaded *Tapu Senet / WebTapu Application Number*.
  * **Right Ownership Handover Execution:** Atomically transfers the `ts_deeded_fractions` share from Seller Profile to Buyer Profile, archives historical folios under the seller's statutory vault record, and initializes the buyer's Owner Portal (`APP-04`) entitlements.

### 11.3 Formal Timeshare Contract & Statutory Cooling-Off State Machine (`Module 11`)
```mermaid
stateDiagram-v2
    [*] --> TOUR_IN_PROGRESS : Prospect Checked In at Sales Lounge (TS-02)
    TOUR_IN_PROGRESS --> CONTRACT_DRAFTED : Legal Mode Selected (KMK Devremülk vs TKHK Club) (TS-03)
    CONTRACT_DRAFTED --> SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED : Signed + Handoff Verified -> 14-Day Clock Starts (TKHK 50/6)
    SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED --> WITHDRAWN_CANCELLED_ZERO_PENALTY : Buyer Exercises 14-Day Cayma Right (TS-04)
    SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED --> ACTIVE_PAYMENT_UNLOCKED_DAY15 : 14 Calendar Days Elapsed Without Withdrawal
    ACTIVE_PAYMENT_UNLOCKED_DAY15 --> INSTALLMENT_SENET_ACTIVE : Down Payment + Senet Schedule Issued (TS-05)
    INSTALLMENT_SENET_ACTIVE --> DEFAULT_CURE_NOTICE_SENT : 2 Consecutive Unpaid Notes -> 30-Day Cure Notice
    INSTALLMENT_SENET_ACTIVE --> PAID_IN_FULL_READY_FOR_TAPU : All Installments Settled
    PAID_IN_FULL_READY_FOR_TAPU --> DEED_TRANSFERRED_OWNER_ACTIVE : WebTapu / Title Deed Registered (TS-11)
    DEED_TRANSFERRED_OWNER_ACTIVE --> SECONDARY_RESALE_IN_PROGRESS : Owner Initiates Resale / Estate Transfer (TS-11)
    SECONDARY_RESALE_IN_PROGRESS --> DEED_TRANSFERRED_OWNER_ACTIVE : New Buyer Registered + Aidat Cleared
```

---

## Module 12: Back-Office ERP: Dual-Ledger Finance (`USALI + Local GAAP`), City Ledger (`AR`), E-Transformation, HR Roster & Payroll (`PACK-WMS-ERP`)

### 12.1 Competitor Comparison
* **Logo Netsis / Tiger / SAP / Mikro:** Pure general-purpose accounting systems that require manual month-end Excel mapping to produce **USALI 12th Revised Edition** hotel P&Ls, and struggle with automated tour-operator bank wire reconciliation (`MT940`) and foreign-currency *Kur Farkı* (FX Difference) `e-Fatura` calculation.
* **Panoptesh Approach:** Complete **`FIN-01` to `FIN-11`** and **`HR-01` to `HR-08`** back-office ERP suite built natively on the same database as the PMS, POS, Spa, WMS, and Timeshare modules.

### 12.2 Everyday Finance & AR Operational Workflows (`Flash Area 1.1 & 2.4.1 Fix`)
* **City Ledger (`AR`) Aging, `MT940 / CAMT.053` Bank Auto-Reconciliation & *Kur Farkı* `e-Fatura` (`FIN-05`):**
  1. When a B2B Tour Operator (`e.g., ETS, Jolly, TUI`) or Corporate account checks out on `City Ledger (AR)` credit, `PMS-06` posts the invoice to **`GL 120.01 Alıcılar (City Ledger Sub-Ledger)`** tagged with the contract currency (`EUR / USD / TRY`), original invoice TCMB exchange rate, and payment due date (`e.g., Net 30`).
  2. When the agency sends a bulk bank wire covering 45 guest stays, `FIN-05` ingests the bank's **`MT940 / CAMT.053` statement feed**, auto-matches invoice numbers/vouchers, and computes any **Foreign Exchange Rate Difference (*Kur Farkı*)** between the invoice-date TCMB rate and the payment-date TCMB rate:
     $$\Delta_{\text{FX}} = \text{Amount}_{\text{EUR}} \times (\text{Rate}_{\text{PaymentDate}} - \text{Rate}_{\text{InvoiceDate}})$$
  3. With 1 click (`[Generate Statutory Kur Farkı e-Fatura]`), `FIN-05` calculates the internal VAT (`İç Yüzde KDV`) on positive FX gains (`or matches incoming buyer Kur Farkı e-Fatura on FX losses`), transmits the UBL-TR `e-Fatura` via `FIN-02`, and closes the open `GL 120` items to `0.00`!

### 12.3 Complete Screen-by-Screen Delivery (`FIN-01` to `FIN-11` & `HR-01` to `HR-08` — Zero Omitted Screens)

#### Finance & Accounting Screens (`FIN-01` to `FIN-11`):
1. **Screen `FIN-01` — Simultaneous Dual-Ledger (`THP 100–799 <-> USALI 12th Ed.`) Journal & Trial Balance (`Tier 2 Full-Canvas`):**
   * Instant toggle between **Statutory Turkish Tax Trial Balance (*Mizan*)** and **USALI 12th Ed. Departmental P&L Schedules (`Schedules 1–14`)** + 1-click month-end **`740 -> 741 -> 622` Reflection Voucher (*Yansıtma Fişi*)**.
2. **Screen `FIN-02` — Fiscal E-Document Outbox & Inbox (`Özel Entegratör Bridge`) (`Tier 2 Full-Canvas`):**
   * Manages outbound and inbound `e-Fatura`, `e-Arşiv`, `e-İrsaliye`, `e-Adisyon`, `e-Müstahsil`, `e-Gider Pusulası`, and monthly `e-Defter (berat)` batches, plus buyer `e-İade` matching.
3. **Screen `FIN-03` — Statutory Tax Declaration Workbench (`KDV-1, KDV-2, 2% Konaklama Vergisi, 7.5‰ TGA Turizm Payı, Muhtasar`) (`Tier 2 Full-Canvas`):**
   * Compiles monthly declaration XMLs directly from validated sub-ledgers with drill-down to every source folio and invoice.
4. **Screen `FIN-04` — Bank POS *Valör* Calendar, Commission Audit & Chargeback Defense Studio (`Tier 2 Full-Canvas`):**
   * Tracks bank POS settlement release dates (`+1..+38 days`), audits bank MDR commission deductions against contract rates, and compiles 1-click **Chargeback Defense Dossiers** (`Desko ID scan + KBS receipt + SALTO lock read + 3DS proof`).
5. **Screen `FIN-05` — City Ledger (`AR`) Credit Control, Aging, `MT940` Auto-Match & *Kur Farkı* `e-Fatura` Workbench (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 & 2.4.1 Fix`):**
   * **Layout Zones:** Top Aging Buckets (`Current, 1–30d, 31–60d, 61–90d, >90d Overdue`) + Left B2B Agency / Corporate Account List (`with Live Credit Limit Utilization & Auto-Block Toggle`) + Center Split Matching Workspace (`Left: Open GL 120 Invoices` $\leftrightarrow$ `Right: Ingested MT940/Open-Banking Wire Lines`) + Bottom **`[Auto-Calculate FX Delta & Issue Kur Farkı e-Fatura]`** bar.
6. **Screen `FIN-06` — CAPEX Construction / Renovation Subcontractor Billing (*Hakediş*) Console (`Tier 2 Full-Canvas`):**
   * Tracks contractor progress certificates, retention guarantees (*Teminat Kesintisi*), and mandatory `SGK Borcu Yoktur` clearance checks before releasing wire payments.
7. **Screen `FIN-07` — Multi-Bank Treasury, Cash-Flow Forecast & FX Desk (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Consolidates live bank IBAN balances, upcoming `WMS-03` AP payables, `FIN-04` POS *Valör* inflows, `TS-05` *Senet* maturities, and payroll runs into a rolling **13-Week Cash-Flow Forecast**.
8. **Screen `FIN-08` — Fixed Assets (*Sabit Kıymet*), VUK/IFRS Depreciation & Capex-to-Asset Capitalization (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Tracks property furniture, machinery, and vehicles (`GL 253–255`), running simultaneous **Statutory VUK Useful-Life Depreciation** and **IFRS Component Depreciation**, linked with `OPS-05` CMMS asset tags.
9. **Screen `FIN-09` — USALI 12th Ed. Departmental Budget, Rolling Forecast & Variance Studio (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Multi-column budget builder (`Actual vs. Budget vs. Prior Year vs. Per-Occupied-Room [POR]`) across all USALI schedules.
10. **Screen `FIN-10` — Multi-Property / Related-Party Inter-Company Clearing & Shared-Service Allocator (`Tier 2 Full-Canvas`):**
    * **Previously Omitted Screen Now Fully Specified:**
    * Automates shared central call-center (`CRO`), central laundry, or holding-company management fee allocations across multiple properties or HOA/Hotel entities with arm's-length transfer-pricing documentation.
11. **Screen `FIN-11` — External Auditor, Sworn CPA (*YMM*) & Tax Inspector Read-Only Data Room (`Tier 2 Full-Canvas`):**
    * **Previously Omitted Screen Now Fully Specified:**
    * Time-boxed, read-only audit portal allowing external CPAs (*YMM*) to trace any Trial Balance line (`FIN-01`) down to the exact `e-Fatura` XML, blind dock ticket (`WMS-02`), and Maker-Checker approval hash without write access.

#### Human Resources & Workforce Screens (`HR-01` to `HR-08` — Zero Omitted Screens):
1. **Screen `HR-01` — Demand-Driven Departmental Shift Roster & Labor Law Guard (`Tier 2 Full-Canvas`):**
   * Weekly drag-and-drop roster driven by `PMS-12` occupancy forecasts; automatically flags **Turkish Labor Law No. 4857** rules (`min 11h daily rest between shifts, max 45h regular weekly hours, 7.5h night-shift cap, mandatory weekly rest day`).
2. **Screen `HR-02` — Biometric/NFC Time & Attendance, Exception & Overtime Approval Console (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified (`Flash Area 1.1 Fix`):**
   * Reconciles planned shifts (`HR-01`) against actual staff gate/turnstile clock-ins, highlighting late arrivals, missed punches, and overtime requests requiring department-head sign-off before feeding `HR-03` Payroll.
3. **Screen `HR-03` — Statutory Turkish Payroll (*Bordro*), `SGK Muhtasar` & USALI Schedule 15 FTE Engine (`Tier 2 Full-Canvas`):**
   * Computes gross-to-net wages, progressive income tax brackets, `SGK` employer/employee premiums, severance/notice accruals (*Kıdem/İhbar*), and USALI Schedule 15 FTE metrics.
4. **Screen `HR-04` — Staff Dormitory (*Lojman*) Bed Matrix & Commuter Shuttle (*Servis*) Optimizer (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Manages resort staff housing rooms/beds (**enforcing a Shift-Compatibility Guard so a Night-Auditor sleeping 09:00–17:00 is never assigned to the same dorm room as a Day-Shift attendant!**) and sizes staff commuter shuttle buses based on `HR-01` shift change headcounts.
5. **Screen `HR-05` — Occupational Health & Safety (`İSG` Law No. 6331) & Mandatory Certificate Tracker (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Tracks mandatory staff certifications (`Hygiene Certificate, Lifeguard License, High-Altitude Zipline Harness Cert, Boiler Operator License`)—**automatically blocking `HR-01` from scheduling an employee onto a safety-critical post if their statutory certificate has expired!**
6. **Screen `HR-06` — Hospitality Academy LMS & Cross-Training Skill Matrix (`Tier 2` + `Staff Mobile`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Hosts 3-minute mobile SOP micro-courses (`Allergy Protocol, VIP Check-In, Chemical Safety`) that unlock skill tags in `HR-01` and `SPA-10`.
7. **Screen `HR-07` — Departmental Tip-Pool, Front-Desk Upsell & Spa Commission Distribution Engine (`Tier 2 Full-Canvas`):**
   * **Previously Omitted Screen Now Fully Specified:**
   * Consolidates `PMS-01/03` paid room-upsell incentives, `SPA-06` therapist treatment/retail commissions, and `FNB-07` restaurant tip-pool points into transparent monthly staff statements exported to `HR-03`.
8. **Screen `HR-08` — Compliant Employee Exit & Asset Clearance Console (`CRITICAL-04 Fix`, `Tier 2 Full-Canvas`):**
   * Strictly decouples **(Track A) Statutory Final Wage & Severance Payout (`HR-03` — never blocked by unreturned items)** from **(Track B) IT, Security Badge, Lojman Key & Uniform Return Checklist**.

---

## Module 13: White-Label Guest & Owner Digital Channels (`APP-01..06`, `KSK-01`, `TV-01`)

### 13.1 Complete Screen-by-Screen Delivery (`Zero Omitted Screens`)
1. **Screen `APP-01` — White-Label Guest & Resort Home, Live Map & Valet Summon (`Mobile PWA / Native Shell`):**
   * Renders tenant branding, pre-arrival countdown, interactive 2D/3D campus map (`showing live pool/restaurant crowd levels`), daily entertainment schedule (`from GX-05`), and 1-tap **`[Summon My Valet Car]` (`synced with OPS-03`)**.
2. **Screen `APP-02` — Mobile Express Pre-Check-In, Camera MRZ Scan & ANPR Plate Registration (`Mobile Shell`):**
   * Scans family passports/IDs via smartphone camera (`pre-validating completed-month child ages`), captures digital registration signature, and registers the family's vehicle license plate for automatic gate entry (`OPS-03`).
3. **Screen `APP-03` — Digital Room Key (`BLE/NFC`), Live 4-Window Folio Viewer & Family Spend Controls (`Mobile Shell`):**
   * Unlocks SALTO doors via BLE, shows real-time itemized `Window 1–4` charges (`with zero checkout bill shock`), and gives parents live sliders to cap or freeze each child's wristband POS spending (`updating pms_credential_scopes in <100ms`).
4. **Screen `APP-04` — Timeshare & Residence Owner Self-Service Portal (`Mobile / Web Shell — Active if PACK-TIMESHARE-HOA enabled`):**
   * Allows deeded owners to execute annual usage elections (`Stay, Split-Week, ClubPoints, or Rental Pool Consignment synced with TS-06/10`), view live M-Bus apartment utility meters (`TS-09`), pay annual *KMK Aidat* (`TS-08`), and cast verified General Assembly proxy/ballot votes (`TS-12`).
5. **Screen `APP-05` — Sub-Facility Slot Booking (`Spa, Private Baths, Kids Club, Cabanas & Activities`) (`Mobile Shell`):**
   * Queries live 4D availability (`SPA-01`, `GX-02`, `GX-06`) and books treatments/cabanas/activities directly against the guest's Package Allowance (`GL 380.09`) or `Window 2` folio.
6. **Screen `APP-06` — In-Room Dining, Cabana QR Ordering & Minimarket Delivery (`Mobile Shell`):**
   * Displays allergen-filtered menus (`blocking anaphylactic allergens from the guest's PMS-09 profile`), tracks kitchen/runner ETA (`FNB-09`), and includes a 1-tap **`[Clear My Room-Service Tray]`** button.
7. **Screen `KSK-01` — Lobby Self-Service Check-In, `KBS` & Wristband/Keycard Dispenser Kiosk (`Touch Kiosk Hardware Shell`):**
   * 4-step guided flow (`Scan QR -> Place IDs on Desko Optical/NFC Glass [Auto-Sends KBS] -> Tap Card on GMP3 EFT-POS for Pre-Auth/Payment -> Dispense Encoded Adult & Child Wristbands/Keycards`). Falls back to a live Reception Assist Call button if an ID scan or age-bracket discrepancy requires human review.
8. **Screen `TV-01` — In-Room Smart TV Hospitality Portal, Live Folio & Express Check-Out (`TV 10-Foot UI Shell`):**
   * Displays welcome message, resort activity guide, live Folio viewer, 1-click Express Check-Out (`if balance == 0.00 or covered by card on file`), and executes an **automated checkout privacy wipe (`clearing Netflix/YouTube/cast tokens within 3 seconds of PMS-06 checkout`)**.

---

# PART III: CLOUD/EDGE OFFLINE AUTHORITY, CORE API CONTRACTS & FULL RED-TEAM REMEDIATION MATRIX

## Chapter 3: Cloud vs. Edge Offline Authority Matrix & Split-Brain Prevention (`HIGH-02` & `RT-01`)

| Operational Domain | Write Authority During WAN Outage | Exact System Behavior During Outage & Reconnection |
| :--- | :--- | :--- |
| **In-House Room Keys, Turnstiles, Shift Fast-Switch & Local POS/KDS** | **Local Edge Node (`100% Local`)** | Executes at LAN speed (`< 10ms`) against the local Edge PostgreSQL cluster, cached 7-day License Lease JWT, and local SALTO/turnstile controllers. |
| **In-House Guest Folios & Local Cashiering (`GMP3`)** | **Local Edge Node (`Primary for Checked-In Folios`)** | Checked-in folios are owned by the Edge node. Local POS charges and LAN EFT-POS payments post locally into partitioned `fin_subledger_buckets` and replicate to Cloud upon WAN restoration. |
| **New Reservations & Lock-Off Inventory (`RT-01 Split-Brain Fix`)** | **Partitioned via `Offline Contingency Lease Pool`** | • While `WAN == ONLINE`, Cloud CRS holds master inventory authority.<br>• The instant Edge heartbeat is lost for `> 60 seconds`, **Cloud CRS automatically freezes Lock-Off parent/child splits and holds back a configurable `Offline Safety Buffer` (e.g., 5% of each category)** from OTAs.<br>• During the outage, the Front Desk on the **Edge Node assigns walk-ins or emergency stayover extensions strictly from its pre-allocated `OFFLINE_CONTINGENCY_POOL`**, mathematically guaranteeing zero GiST double-booking collisions when WAN reconnects! |
| **External OTA Sync & Cloud 3DS Links** | **Cloud Queue (`Deferred`)** | Outbound ARI updates and inbound OTA modifications queue in `nats_jetstream_outbox` with sequence versions; any external race condition on reconnect enters the deterministic `CONFIRMED_PENDING_ASSIGNMENT` resolution queue (`PMS-11`). |
| **Government Endpoints (`KBS, GİB e-Fatura, U-ETDS`)** | **Local Outbox Queue (`Deferred with Statutory Exception Log`)** | Check-in scans and fiscal documents are signed/stamped locally into `it_offline_sync_outbox` and transmitted in chronological order with idempotency keys as soon as WAN connectivity resumes. |
| **Physical Plant, Pool & Fire Life-Safety** | **Independent Local Hardware PLCs (`Always Local`)** | Fire/seismic egress release and pool dosing safety cutoffs run on hardwired local controllers—never dependent on Cloud or Edge database availability. |

---

## Chapter 4: Core REST API Endpoint & Payload Reference (`Engineering Contract`)

Every mutating endpoint requires `Authorization: Bearer <JWT>`, `X-Panoptesh-Terminal-Cert` (for shift terminals), and `Idempotency-Key: <UUIDv7>`. Tenant context (`tenant_id, property_id`) is extracted strictly from the verified token claims.

| Domain | HTTP Method & Endpoint Path | Primary Request Payload | Deterministic Backend Execution & Response |
| :--- | :--- | :--- | :--- |
| **Auth / Fast-Switch** | `POST /api/v1/auth/terminal-fast-switch` | `{ "terminalId": "uuid", "staffBadgeUidOrPin": "..." }` | Verifies signed local shift roster cache in `<150ms`, returns short-lived operator context token stamping all subsequent POS/Folio actions. |
| **Availability & Quote** | `POST /api/v1/crs/quotes/calculate` | `{ "checkIn": "2026-11-10", "checkOut": "2026-11-15", "adults": 2, "childBirthdates": ["2020-06-15"], "packageCode": "HB_THERMAL" }` | Evaluates `fn_age_completed_months()`, checks `inv_unit_leaf_allocations` DAG availability, decomposes `rms_package_wrappers` allowances, and returns itemized quote. |
| **Check-In & Sharers** | `POST /api/v1/pms/reservations/{id}/check-in` | `{ "companions": [{ "companionId": "uuid", "checkInDate": "...", "checkOutDate": "...", "mrzScanPayload": "...", "scopes": {...} }] }` | Validates TCKN/Passport, checks child age bracket match, dispatches `KBS` outbox event, writes `pms_credential_scopes`, and transitions room `VACANT_INSPECTED -> OCCUPIED_CLEAN`. |
| **Mid-Stay Room Move** | `POST /api/v1/pms/reservations/{id}/room-move` | `{ "targetUnitId": "uuid", "moveMode": "PAID_UPSELL", "upsellNightlyDelta": 2500.00, "vacatedRoomUsed": true }` | Atomically updates `inv_unit_leaf_allocations` for remaining nights, flips old room to `VACANT_DIRTY`, spawns Bell Desk task (`OPS-03`), logs M-Bus meter split, and re-keys credentials. |
| **Folio & Routing** | `POST /api/v1/folios/{id}/settle-window` | `{ "windowNumber": 1, "tenders": [{ "type": "GMP3_CARD", "amount": 14500.00, "terminalId": "POS-02" }], "deductAdvanceIds": ["..."], "deductOkcReceipts": ["..."] }` | Orchestrates `Tier 3` GMP3 hardware handshake, transfers `GL 380.01 -> 108.01`, embeds UBL-TR `ÖKC Bilgi Fişi Mahsubu`, posts `fin_subledger_buckets`, and queues `fin_edoc_outbox`. |
| **4D Spa Booking** | `POST /api/v1/spa/appointments` | `{ "subFacilityId": "uuid", "folioId": "uuid", "serviceCode": "COUPLES_MASSAGE_60", "cabinId": "uuid", "therapistIds": ["uuid1", "uuid2"], "equipmentId": null, "startAt": "..." }` | Inserts `spa_4d_appointments` + 2 rows in `spa_appointment_therapists` (`protected by 3 simultaneous PostgreSQL GiST exclusion constraints`), drawing down `GL 380.09.SPA` if package-eligible. |
| **POS Order & Waste** | `POST /api/v1/pos/checks/{id}/void-line` | `{ "checkLineId": "uuid", "voidType": "POST_FIRE_VOID_WASTE", "supervisorPinToken": "...", "reasonCode": "KITCHEN_BURN_DROP", "refireReplacement": true }` | Requires valid Supervisor token; because status is post-fire, publishes `pos.line.post_fire_waste` to `WMSSvc` to deplete FEFO recipe lots into `GL 689 Kitchen Waste`. |
| **Timeshare Contract** | `POST /api/v1/timeshare/contracts/{id}/collect-payment` | `{ "amount": 50000.00, "instrument": "SENET_OR_CARD" }` | Checks `ts_contracts.status`: if `SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED` (`Day 1..14`), **hard-rejects with `422 ERR_TKHK_ART50_6_COOLING_OFF_PROHIBITION`**. Unlocks strictly on `Day 15+`. |

---

## Chapter 5: Complete Red-Team Remediation Matrix (Round 1 + Round 2 Architect & UX Audits)

### 5.1 Round 1 Remediation Summary (`gpt.txt`, `argon-cleancontext.txt`, `sonnet.txt` $\rightarrow$ Preserved in `v5.0`)
| Red-Team ID | Vulnerability / Critique Summary | Architectural Fix Enforced in `v5.0` | Target Location |
| :--- | :--- | :--- | :--- |
| **`CRITICAL-01`** | *Timeshare 14-day escrow conflicted with Law 6502 Art. 50(6) (which prohibits taking payment/Senet during withdrawal) & Art. 50(8) (pre-paid ban).* | Enforces a **strict 14-Day Zero-Collection & Zero-*Senet* Gate (`SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED`)** and separates deeded *KMK Devremülk* from *TKHK Devre Tatil*. | **Module 11 (`TS-03/04`)** |
| **`CRITICAL-02`** | *In-stay sentiment pulse selectively blocked $\le 3$-star guests from public review links (prohibited review-gating).* | Decoupled internal 15m service recovery from external review solicitation; **post-stay review invitations are sent neutrally to 100% of guests**. | **Module 4 (`GX-10`)** |
| **`CRITICAL-03` & `RT-03`** | *Life-safety and physical hardware (valves, chillers, turnstiles) were tightly coupled to brittle software hard-blocks.* | Life-safety remains on independent local PLCs/relays, and every operational hardware gate includes a **Role-Authorized Break-Glass Supervisor Override** + auto-CMMS ticket. | **Ch. 1.3, Modules 7, 10** |
| **`CRITICAL-04`** | *HR 6-department exit clearance held final statutory wages/severance hostage to unreturned uniforms/assets.* | **Decoupled Statutory Payroll Settlement (`HR-03`) from Asset/Access Exit Clearance (`HR-08`)**. | **Module 12 (`HR-08`)** |
| **`CRITICAL-05` & `RT-09`** | *KMK Art. 31 voting missed the `<=40 unit` 2-proxy rule and conflated the `1/3` (`33.3%`) direct-owner cap with the `5%` proxy cap.* | Enforces all three *KMK Art. 31* rules (`33.3%` direct owner cap, `2-proxy` cap for $\le 40$ units, `5%` proxy cap for $>40$ units) and simple `5%/month` *KMK Art. 20* penalty. | **Module 11 (`TS-08/12`)** |
| **`CRITICAL-06`** | *`KDV Art. 13/l` (`0% VAT`) health-tourism exemption relied on a simple passport check.* | Enforces a **5-Point Statutory Evidence & Accountant/Medical Director Sign-Off Gate (`SPA-04`)**. | **Module 7 (`SPA-04`)** |
| **`HIGH-01` & `RT-01`** | *External OTA race conditions & offline edge split-brain.* | Added the **Offline Contingency Lease Pool** between Cloud CRS and Edge + **External Conflict Resolution Queue (`PMS-11`)**. | **Module 3 & Ch. 3** |
| **`RT-02` & `HIGH-06`** | *Synchronous central GL row locks during 450-room checkout waves.* | Replaced central-row locking with **Partitioned Sub-Ledger Buckets (`fin_subledger_buckets`)**. | **Module 5 (`PMS-05/06`)** |
| **`RT-06` & `HIGH-04`** | *KVKK Crypto-Shredding could destroy fiscal/clinical identities under 5/10/20-year statutory retention.* | Added `trg_guard_statutory_retention_before_shred` protecting fiscal/clinical snapshots until `max(VUK_5y, TTK_10y, MoH_20y)` expires. | **Module 4 & Vault** |
| **`HIGH-08` & `RT-04`** | *Single wristband combined access, custody, waivers, and offline wallet into a single point of failure.* | Split wristband into **4 Independent Server-Evaluated Scopes (`Access, Payment, Guardian Custody, Wellness`)**. | **Module 4 (`PMS-04`)** |
| **`HIGH-09`** | *Severe anaphylactic food allergy could be bypassed on POS via a generic manager override.* | Removed generic allergy override; POS blocks the allergen dish and triggers a **Red `ALLERGY CLEAN-STATION` KDS protocol**. | **Module 9 (`FNB-01`)** |
| **`RT-11` & `RT-12`** | *Unreturned ski/room gear blocked airport checkouts; independent guest return blocked mountain ski shuttles.* | Replaced hard checkout blocks with a **24h Contingent Pre-Auth Hold**, and linked shuttle roll-calls to **Live Campus Presence**. | **Module 8 (`GX-07/09`)** |

### 5.2 Round 2 System Architect (`Argon`) & Hospitality UX/Backend (`Flash 3.8`) Remediation Matrix (`v4.0 -> v5.0`)
Every finding from [`out-redteam/argon-v4-architect-redteam.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/argon-v4-architect-redteam.md) and [`out-redteam/flash-v4-architect-redteam.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/out-redteam/flash-v4-architect-redteam.md) has been resolved in this `v5.0` specification:

| Round 2 Finding ID | Critique Summary (`Argon` & `Flash 3.8` Red-Team Audits of `v4.0`) | Exact Architectural & Screen Resolution in `v5.0` | Target Section |
| :--- | :--- | :--- | :--- |
| **`FLASH-AREA-3` (`UI Shell Fallacy`)** | *Mandating a single 450px right slide-over drawer (`Zone 4`) with "zero modals" for all inspections makes a 4-Window Folio (`115px/col`) unusable and breaks blocking hardware handshakes.* | Replaced with the **3-Tier Contextual Viewport Architecture**: `Tier 1 Slide-Over Inspector (480–560px)` for quick lookups, `Tier 2 Full-Canvas Dedicated Workspace (1,660px+)` for `PMS-05` 4-Window Folio / `SPA-01` / `PMS-14`, and `Tier 3 Focused HUD Overlay` strictly for blocking `GMP3 EFT-POS` hardware handshakes & 2FA challenges. | **Ch. 2.2 & Module 5 (`PMS-05`)** |
| **`ARGON-DIM-4.2` & `FLASH-2.1.2` (`Package Wrapper & USALI Distortion`)** | *Discounting Half-Board/Package F&B items to `0.00` on POS overstates Rooms revenue, starves F&B/Spa P&Ls (`0.00` revenue vs. `100%` food/labor cost), and misapplies `10% KDV` to `20% KDV` spa services.* | Added the **Cross-Facility Package Wrapper & USALI Allowance Engine (`rms_package_wrappers` + `pms_package_allowance_ledgers`, `GL 380.09`)** decomposing bundled rates at their exact statutory VAT rates, drawing down `GL 380.09 -> GL 600.02/03` on POS/Spa consumption, charging only upsell overages to `Window 2`, and sweeping expired allowances to **Breakage (`GL 600.09`)**. | **Module 2.2, 2.4 & Module 9 (`FNB-01`)** |
| **`ARGON-DIM-1.1..1.3` (`Capabilities, RPC/Async & Fast-Switch`)** | *The 6 capabilities lacked concrete interfaces; sync vs. async service boundaries were implicit; shared POS/FD terminals lacked sub-second user switching and offline license leases.* | Defined the **6 TypeScript Capability Interfaces (`Sec 1.3`)**, the **Sync gRPC vs. Async NATS JetStream Matrix (`Sec 1.4`)**, and **`SharedTerminalSeat` `<150ms` PIN/NFC Fast-Switch + 7-Day RS256 Offline License Lease (`Sec 1.5`)**. | **Ch. 1.3, 1.4, 1.5** |
| **`ARGON-DIM-2.1..2.4` & `FLASH-2.1` (`Missing Everyday Hotel Flows`)** | *Missing automated Folio Routing Codes, Staggered Sharers, Mid-Stay Room Moves/Upsells, Late/Early Checkout fees, Sleep/Skip Discrepancies, and Incremental Pre-Auth Top-Ups.* | Added **Automated Routing Rules (`pms_folio_routing_rules` + Virtual PM Master)**, **Staggered Companion Sub-Stays (`check_in/out` per sharer + individual `KBS` exit)**, **4-Step Mid-Stay Room Move & Paid Upsell vs. Comp Upgrade flow**, **Sleep/Skip Discrepancy resolution (`PMS-01 <-> OPS-01`)**, and **`85%` Incremental Pre-Auth Top-Up**. | **Modules 4.2 & 5.2** |
| **`ARGON-DIM-2.5..2.6` (`Statutory GİB Refunds & 24/7 Night Audit`)** | *Once a GİB `e-Fatura / e-Arşiv` has a UUID, it cannot be voided via internal contra-entry alone; checkout invoices must deduct prior `GMP3 ØKC` receipts; 24/7 bars need business-date partitioning.* | Enforced **B2C `Gider Pusulası`** vs. **B2B Buyer `e-İade Faturası` ingestion** for post-invoice refunds, automated **`GL 380.01 -> 108.01` Advance Deposit transfer** and **UBL-TR `ÖKC Bilgi Fişi Mahsubu`**, and added **`rollover_cutoff_timestamptz` 24/7 outlet business-date partitioning** + inline Night Audit exception actions on `PMS-10`. | **Module 5.2, 5.3, 5.4** |
| **`ARGON-DIM-4.1` & `FLASH-2.3.1` (`Couples Massage & Walk-In Spa`)** | *Single `therapist_id` on `spa_4d_appointments` broke Couples/4-Hand massages (`1 Cabin x 2 Therapists`), and non-resident walk-in spa guests had no folio path.* | Added the `1-to-N` **`spa_appointment_therapists`** junction table with per-therapist GiST exclusion constraints and enabled **Non-Resident Walk-In Day-Pass Folios (`reservation_id IS NULL`)**. | **Module 7.2 & 7.5** |
| **`FLASH-2.2` & `2.4` (`POS Pre/Post-Fire Waste, Waiter Drop & AR MT940`)** | *Missing Pre-Fire vs. Post-Fire void stock rules, Waiter Blind Cash Drop, and City Ledger (`AR`) `MT940` reconciliation + `Kur Farkı` `e-Fatura`.* | Distinguished **`PRE_FIRE_VOID` (`0` stock depletion)** from **`POST_FIRE_VOID_WASTE` (Supervisor PIN + depletes FEFO lots to `GL 689 Waste`)**, specified **`FNB-07` Waiter Blind Cash Drop**, and specified **`FIN-05` City Ledger `MT940` Auto-Match + 1-Click *Kur Farkı* `e-Fatura` generator**. | **Modules 9.2, 9.3 & 12.2, 12.3** |
| **`ARGON-DIM-3` & `FLASH-AREA-1` (`24 Omitted "Ghost" Screen IDs & Missing State Machines/Schemas`)** | *`v4.0` referenced screen ranges (`SPA-06..10, FNB-05..10, WMS-03/09, TS-11, FIN-05/07..11, HR-02/04..07, OPS-03, PMS-09`) without specifying each screen, and only included 2 of 7 state machines.* | Fully specified **100% of all screens across all 13 modules (`zero ghost screens`)**, added all **7 Formal Mermaid State Machines** (`Reservation, Room/Discrepancy, Folio/GİB e-Doc, 4D Spa/Suite, POS/KDS, Procurement 3-Way Match, Timeshare Cooling-Off`), and added **REST API Contracts + Column-Level PostgreSQL DDL**. | **Modules 1–13 & Ch. 4** |
