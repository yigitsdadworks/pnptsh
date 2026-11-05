# PANOPTES ARCHITECTURAL, UX/SCREEN & BACKEND RED-TEAM AUDIT (v4.0)
## Senior Hospitality Product Architect, UX Specialist & Backend Red-Team Review
**Target Artifact**: `/Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md` (Version 4.0)  
**Auditor**: Senior Hospitality Product Architect, UX/Screen Specialist & Backend Red-Team Auditor (Flash 3.8)  
**Date**: November 2026  
**Status**: COMPLETE / ACTIONABLE FOR v5.0

---

## Executive Summary: The Verdict on v4.0

The `v4.0` specification represents a dramatic, laudable improvement over previous drafts. It successfully eliminates dangerous low-level sensor obsessions (water valve percentages, fireplace burn counters) and resolves major legal, fiscal, and architectural pitfalls identified in the multi-model reviews (`CRITICAL-01` through `CRITICAL-06`, `RT-01` through `RT-13`). In particular, the strict 14-day zero-collection cooling-off gate for timeshares, the 3-layer physical life-safety control boundary, the partitioned sub-ledger bucketing for high-concurrency cashiering, and the DAG-based GiST lock-off inventory exclusion are world-class architectural designs.

**However, from a Top-Down Hospitality Product, Screen Delivery, and Backend Engineering perspective, v4.0 is still an architectural skeleton rather than an executable product specification.**

Specifically, this audit uncovers four critical architectural deficiencies that will stall engineering and fail hotel operational testing:
1. **The "Ghost Screen" & Summary Epidemic:** While v4.0 introduces standardized screen IDs (`PMS-01` through `PMS-15`, `SPA-01` through `SPA-10`, `FNB-01` through `FNB-10`, etc.), more than **35% of the claimed screens are completely missing from the text**, and another 40% are summarized in 2–3 prose sentences lacking exact layout zones, data grid columns, row actions, keyboard shortcuts, or RBAC permission keys.
2. **Missing Everyday Operational Flows (Competitor Reality Check):** v4.0 handles esoteric edge cases (e.g., deceased timeshare heir consignment or foreign patient 0% VAT audits) brilliantly, but completely overlooks the daily bread-and-butter mechanics that Front Desk, Night Audit, F&B, Housekeeping, and Accounting use 5,000 times a day in **Oracle Opera Cloud, ElektraWeb, and Mews**:
   * *Routing Instructions & Codes* (directing room/tax vs. incidentals vs. packages automatically).
   * *Package Allowance Consumption & Breakage* (Half-Board F&B tracking, breakfast entitlement, voucher breakage).
   * *Sharer & Staggered Split Stays* (multiple guests in one room with differing arrival/departure dates).
   * *Paid Room Upsells & Operational Upgrades* (rate differentials, front desk upsell incentives).
   * *Early Departure & Late Checkout Fee Rules* (half-day BAR, late checkout housekeeping shifts).
   * *Statutory Invoice Void/Refund Realities* (the legal impossibility of deleting an `e-Fatura`; mandatory `e-İade Faturası` and `Gider Pusulası` flows).
   * *Sleep / Skip Discrepancies* (front desk vs. housekeeping occupancy mismatches).
   * *Automated Bank Reconciliation & City Ledger Aging* (MT940 statements, agency bulk wire matching).
3. **The Dogmatic "Single-Drawer UI" Fallacy:** Chapter 2.2 claims *"Zero Stacked Modals (Single-Drawer Inspection)"*. Trying to cram complex, multi-entity enterprise operations—such as a **4-Window Folio Split**, a **Tour Operator Allotment Matrix**, or a **Multi-Level Recipe BOM**—into a narrow 450px right slide-over drawer is an ergonomic disaster. Furthermore, eliminating all modal dialogues breaks transient hardware handshakes (e.g., waiting for card tap on a GMP3 EFT-POS terminal or entering an emergency supervisor PIN).
4. **Missing Backend Engineering Contracts:** The document lists table names as flat comma-separated lists and summarizes backend rules in bullet points, but provides **zero REST/GraphQL endpoint definitions, zero JSON payload schemas, zero synchronous vs. asynchronous boundary specifications, and zero database schema column-level definitions**. Backend developers cannot write a single migration or API route from v4.0 without making blind assumptions.

Below is the comprehensive, ruthless analysis across all five requested audit domains, followed by exact, structural specifications to elevate Panoptes to **Version 5.0**.

---

# AREA 1: SCREEN-BY-SCREEN DELIVERY DEPTH VS. HIGH-LEVEL SUMMARIES

### 1.1 The "Ghost Screen" Inventory
In several modules, the section headers promise a comprehensive suite of screens (e.g., `SPA-01 to SPA-10`, `FNB-01 to FNB-10`, `WMS-01 to WMS-09`), but the actual markdown completely skips entire screen IDs. A developer reading v4.0 has no idea what these screens look like, what data they display, or what user actions they support:

| Module | Claimed Screen Scope in Header | Actually Specified Screens | **Completely Missing / Unwritten ("Ghost") Screens** |
| :--- | :--- | :--- | :--- |
| **Module 3: CRS & Sales** | `PMS-02, 08, 11, 13, 14, 15` | `PMS-02/15, PMS-11, PMS-08/13/14` | Missing: Channel Manager Mapping UI (`PMS-11B`), Direct Booking Engine Config (`PMS-16`). |
| **Module 4: Front Office** | `PMS-01, 03, 04, 07, 09, GX-01, 10` | `PMS-01, PMS-03/04, PMS-07, GX-01/10` | Missing: **`PMS-09`** (Cashier Shift Close & Blind Drop) is completely omitted from the text! |
| **Module 6: Housekeeping** | `OPS-01, 02, 03, 04, 05` | `OPS-01, OPS-02, OPS-04, OPS-05` | Missing: **`OPS-03`** (Lost & Found / *Buluntu Eşya* Registry) is omitted! |
| **Module 7: Spa & Wellness** | `SPA-01 to SPA-10, GX-04` | `SPA-01, SPA-05, SPA-02, SPA-03, SPA-04` | Missing: **`SPA-06`** (Thermal Pool & Hammam Capacity Gate), **`SPA-07`** (Therapist Commission & Roster), **`SPA-08`** (Wellness Retail & Consumable Stock), **`SPA-09`** (Cure Package Voucher Ledger), **`SPA-10`** (Locker & Towel Credential Desk), **`GX-04`** (Digital Health Intake & Consent). |
| **Module 8: Recreation** | `GX-02, GX-03, GX-05 to GX-09` | `GX-02, GX-03, GX-09, GX-07` | Missing: **`GX-05`** (Activity Booking & Slot Roster), **`GX-06`** (Sports Facility & Court Scheduler), **`GX-08`** (Private Event / Cabana Rental). |
| **Module 9: F&B POS** | `FNB-01 to FNB-10` | `FNB-01, FNB-02, FNB-03, FNB-04` | Missing: **`FNB-05`** (Floor Hostess & Table Reservation Diary), **`FNB-06`** (Bar Bottle Inventory & Optics Audit), **`FNB-07`** (F&B Cashier Shift Reconciliation & Blind Cash Drop), **`FNB-08`** (Menu Engineering & Modifier Configurator), **`FNB-09`** (Room Service Delivery & Tray Tracking), **`FNB-10`** (Poolside / Beach Mobile Waiter Ordering). |
| **Module 10: WMS & ERP** | `WMS-01 to WMS-09` | `WMS-01, WMS-02, WMS-04, 05, 06, 07, 08` | Missing: **`WMS-03`** (Direct Supplier Return & Credit Note / *İade İrsaliyesi*), **`WMS-09`** (Inter-Depot Stock Requisition & Transfer Dispatch). |
| **Module 11: Timeshare/HOA** | `TS-01 to TS-12` | `TS-01, 02, 03, 04, 05, 06, 07, 10, 08, 09, 12` | Missing: **`TS-11`** (Timeshare Secondary Resale, Transfer & Legal Foreclosure / *İcra Takip* Desk). |
| **Module 12: Finance & HR** | `FIN-01 to FIN-11, HR-01 to HR-08` | `FIN-01, 02, 03, 04, 06, HR-01, 03, 08` | Missing: **`FIN-05`** (Accounts Receivable / City Ledger Aging & Statement), **`FIN-07`** (Bank Statement MT940 Auto-Reconciliation), **`FIN-08`** (Fixed Asset & Depreciation / *Amortisman*), **`FIN-09`** (Accounts Payable / Supplier 3-Way Match & Payment Schedule), **`FIN-10`** (Cashier Vault & Safe Audit), **`FIN-11`** (USALI 12th Ed. Monthly Management Reporting Pack). Missing: **`HR-02`** (Employee Profile, Legal Dossier & SGK Status), **`HR-04`** (Staff Housing / *Lojman* Bed Allocation Matrix), **`HR-05`** (Staff Cafeteria / Turnstile Meal Accounting), **`HR-06`** (Leave Management & Sick Leave / *İstirahat Raporu*), **`HR-07`** (Disciplinary Log & Performance Reviews). |
| **Module 13: Digital Channels**| `APP-01..06, KSK-01, TV-01` | High-level 1-line bullet points | Missing: All screen layout anatomies, guest UX flows, error recovery states, and self-service terminal flows. |

### 1.2 Anatomy Deficiency: Prose Summaries vs. Production Screen Specs
In software engineering, a screen is not specified by describing what it does in prose. A screen is specified by defining its **exact anatomical components**:
1. **Layout Zones & Hierarchy:** Canvas split ratios, toolbar positions, responsive break points.
2. **Filter & Control Bars:** Input components, default ranges, quick-filter chips, search debounce behavior.
3. **Data Grid Columns:** Field keys, column headers, data types, formatting rules, alignment, default widths, and visual badge indicators.
4. **Row Actions & Batch Operations:** Per-row action menus (`Edit, View, Split, Void, Print`) and multi-select batch action bars.
5. **Contextual Inspector Tabs:** Exact sub-tab definitions inside side-drawers or docked panels.
6. **Modal Overlays & HUDs:** Focused transient dialogues, confirmation steps, and hardware communication indicators.
7. **Keyboard Accelerators:** Hotkeys for mouse-free power users (`F1–F12`, `Tab`, `Enter`, `Esc`).
8. **RBAC Permissions:** Granular security keys required to view, edit, or override on the screen.

**Example of the Deficiency in v4.0:**  
In v4.0, Screen `PMS-05` (4-Window Folio) is described in 4 paragraphs of prose. It mentions "4-Column Side-by-Side Folio Board" and names the windows. But it completely fails to define:
- What are the columns inside each of the 4 window tables? (Posting Date, Time, Room, Trx Code, Description, Quantity, Unit Net Price, KDV Rate, KDV Amount, KV Amount, Gross Total, Currency, Cashier User, Document/Invoice UUID, Actions).
- How does the cashier select a line? Can they multi-select 5 lines and drag them together?
- What are the row action buttons? (`[Transfer to Window]`, `[Split Transaction]`, `[Adjust / Post Rebate]`, `[Void Contra-Entry]`, `[View Tax Audit]`).
- What does the Folio Header Summary look like? (Total Debits, Total Credits, Outstanding Balance per Window, Credit Limit, Authorized Pre-Auth Hold).
- What are the exact permissions? (`folio:read`, `folio:post_charge`, `folio:split`, `folio:rebate:propose`, `folio:rebate:approve_l2`, `folio:close_window`).

Without this anatomical rigor, front-end developers will design 13 completely disjointed UI patterns.

---

# AREA 2: EVERYDAY HOTEL & RESORT OPERATIONAL FLOWS (COMPETITOR REALITY CHECK)

v4.0 excels at high-level regulatory architecture (Turkish consumer protection laws, KMK voting caps, KDV 13/l clinical rules), but completely ignores the day-to-day operational reality that hoteliers live through 24/7. When evaluated against **Oracle Opera Cloud**, **ElektraWeb**, and **Mews**, v4.0 is missing critical hospitality mechanics:

### 2.1 Front Desk & Reservations: Everyday Gaps

#### 1. Routing Instructions & Routing Codes (The Backbone of Hotel Cashiering)
* **The Competitor Reality (Opera & ElektraWeb):** In Opera Cloud, no corporate or agency reservation exists without **Routing Instructions**. When a corporate guest stays at a hotel:
  * Room & Tax automatically routes to `Window 1` (billed to Corporate City Ledger AR).
  * F&B charges up to 500 TRY/day automatically route to `Window 1` (Company pays dinner allowance).
  * F&B charges exceeding 500 TRY/day automatically spill over to `Window 2` (Guest personal folio).
  * Spa, Minibar, and Phone automatically route to `Window 2` (Guest pays with credit card).
* **The v4.0 Deficiency:** v4.0 describes the 4 windows as static buckets. It has **no rule-based Transaction Routing Engine**. If 150 conference attendees have lunch, does the cashier manually drag 150 transactions from Window 1 to Window 2? Hoteliers will reject the software on Day 1 without automated routing rules based on:
  * Transaction Codes (`1000..1999 Lodging`, `2000..2999 F&B`, `3000..3999 Spa`, `4000..4999 Retail`).
  * Routing Target: Window 1–4 of the same reservation, OR Master Folio of a Company Profile, OR Tour Operator Group Master.
  * Limit Types: `Unlimited`, `Daily Fixed Amount (e.g. 750 TRY/day)`, `Total Stay Amount (e.g. 3,000 TRY)`, or `Percentage Split (e.g. 50/50)`.

#### 2. Package Allowances, Breakage & F&B Entitlements
* **The Competitor Reality (Opera Packages & Mews Services):** When a guest books a "Half-Board Thermal Cure Package" for 12,000 TRY:
  * Lodging revenue is 8,000 TRY (Room Dept, USALI Sched 1).
  * Breakfast allowance is 1,000 TRY (F&B Dept, USALI Sched 2).
  * Dinner allowance is 2,000 TRY (F&B Dept, USALI Sched 2).
  * Thermal Bath treatment is 1,000 TRY (Spa Dept, USALI Sched 3A).
  * When the guest arrives at the Main Restaurant for dinner, the POS reads their wristband and sees **Active Dinner Allowance: 2,000 TRY**. If the guest orders 2,400 TRY of food, the POS automatically deducts 2,000 TRY against the allowance package and posts only 400 TRY to `Window 2`.
  * **Package Breakage:** If the guest skips dinner, the Night Audit must execute **Breakage Accounting**—recognizing the unused 2,000 TRY as package revenue (or breakage liability) without posting fictitious food consumption.
* **The v4.0 Deficiency:** v4.0 mentions board plans in Module 9, but provides no Package Allowance Ledger, no real-time consumption check against package balances, and no Night Audit package breakage engine.

#### 3. Sharers, Accompanying Guests & Staggered Split Stays
* **The Competitor Reality:** Two business colleagues share a 2+1 unit. Guest A checks in on Wednesday for 5 nights. Guest B arrives on Friday for 2 nights.
  * Guest A's rate for Wed–Thu is Single Occupancy.
  * Fri–Sat becomes Double Occupancy (rate adjusts or Guest B pays an extra-bed supplement).
  * Guest B checks out on Sunday morning (requires settlement of Guest B's personal extras and partial room share, while Guest A remains in-house until Monday).
  * Guest B's keycard must deactivate Sunday at 12:00, while Guest A's keycard remains active until Monday 12:00.
  * Police `KBS` must report Guest B's arrival on Friday and checkout on Sunday, while Guest A's stay remains uninterrupted.
* **The v4.0 Deficiency:** v4.0 assumes all companions in a reservation check in and check out on the exact same dates (`stay_daterange`). There is no data structure for **Companion Sub-Stays**, independent credential lifecycles for sharers, or partial companion checkout.

#### 4. Room Upgrades & Paid Upsells (Revenue Generation at Reception)
* **The Competitor Reality:** Receptionists generate substantial hotel profit through check-in upsells (e.g., offering a guest booked in a Standard 1+1 an upgrade to a 2+1 Thermal Suite for an extra 1,500 TRY/night).
  * Opera Cloud and ElektraWeb have dedicated **Upsell Screens** that calculate the price differential, prompt the guest's approval, update the daily rate structure, and track the receptionist's sales commission.
  * Conversely, an **Operational / Complimentary Upgrade** changes the physical room category without altering the booked rate plan or revenue ledger, tagging the reason code (`e.g., OOO Maintenance Move, VIP Management Courtesy, Overbooking Relocation`).
* **The v4.0 Deficiency:** v4.0 only allows drag-and-drop on the Tape Chart, with no formal distinction between Paid Upsell (recalculates rate, updates folio, credits staff commission) and Operational Upgrade (retains rate, logs reason code).

#### 5. Early Departure & Late Checkout Fee Rules
* **The Competitor Reality:**
  * **Late Checkout:** A guest requests checkout at 16:00 instead of 11:00. The PMS applies property late-checkout rules: `Until 13:00 Free (VIP)` $\rightarrow$ `13:00–16:00 50% of Daily BAR` $\rightarrow$ `After 18:00 Full Night Charge`. The PMS automatically extends the room lock token on the door and pushes an alert to Housekeeping to reschedule the cleaning turn.
  * **Early Departure:** A guest booked for 7 nights decides to leave on Day 3. The PMS must evaluate the rate plan's cancellation penalty (e.g., "Non-refundable: forfeit remaining 4 nights" vs. "Flexible: refund unused nights minus 1-night early departure fee"), adjust the room block on the Tape Chart immediately, and release the remaining nights to OTAs.
* **The v4.0 Deficiency:** Completely absent in v4.0.

#### 6. Incidental Pre-Authorizations & Incremental Top-Ups
* **The Competitor Reality:** At check-in, the hotel pre-authorizes the guest's credit card for Room & Tax + an Incidental Deposit (e.g., 2,000 TRY/night).
  * As the guest posts spa treatments, dinners, and excursions to their room, the PMS monitors **Folio Balance vs. Pre-Auth Amount**.
  * When the folio reaches 85% of the hold, the PMS triggers an **Automated Incremental Pre-Auth** for an additional 2,000 TRY. If the card is declined, the Front Desk Tape Chart and POS terminals flag the room as **"Credit Limit Exceeded / Cash Only"**.
  * At checkout, the PMS captures the exact final balance against the pre-auth and releases the remaining hold instantaneously.
* **The v4.0 Deficiency:** v4.0 mentions pre-auth in Module 4/5, but provides no engine for credit limit tracking, incremental re-authorization thresholds, or automatic pre-auth release at checkout.

---

### 2.2 Night Audit, Accounting & Back-Office: Everyday Gaps

#### 1. The Statutory Reality of Invoice Voids & Refunds (`e-Fatura / e-Arşiv`)
* **The Competitor Reality (Turkish Tax Law / VUK):** In v4.0, Section 5.3 states: *"pms_folio_postings and fin_journal_lines are strictly append-only... voids and rebates post signed contra-entries (Ters Kayıt)."*  
  While correct for an internal ledger, **this is completely illegal and unworkable once an official Turkish e-Invoice has been generated!**
  * Once an `e-Fatura` or `e-Arşiv` invoice is signed with a GİB UUID and delivered to the Revenue Administration, **the hotel CANNOT void or cancel it unilaterally!**
  * **If B2B (`e-Fatura` to a Corporate Taxpayer):** The corporate buyer must formally reject it within 8 days via the GİB portal, OR issue a statutory **`e-İade Faturası` (Commercial Return Invoice)** back to the hotel. The hotel accountant cannot post a refund until that return invoice is received!
  * **If B2C (`e-Arşiv` to an Individual Consumer):** Under VUK, the hotel must generate an official **`Gider Pusulası` (Expense / Refund Voucher)** signed by the consumer (or digitally acknowledged) detailing the returned service and VAT reversal, and issue payment strictly via the original payment method.
* **The v4.0 Deficiency:** v4.0 assumes a cashier can simply click "Void" to reverse an invoice. It fails to specify the statutory **Return Invoice Ingestion (`e-İade Faturası`)** and **Expense Voucher (`Gider Pusulası`)** screen workflows.

#### 2. Night Audit: 24/7 Outlets & Late-Night Business Date Posting
* **The Competitor Reality:** A luxury resort has a 24-hour Lobby Bar, Room Service, and late-night thermal baths. At 03:00 AM, the Night Auditor rolls the property business date from November 5 to November 6.
  * A guest orders drinks at the bar at 03:15 AM while the audit is calculating room revenue.
  * To which business date does that drink belong? If attributed to Nov 5, it corrupts the finalized daily revenue report. If attributed to Nov 6, but the guest checks out at 07:00 AM, the cashier needs clarity.
  * **Competitor Solution (Opera / Protel):** Outlets operate with an explicit **Outlet Business Date** that rolls independently during cashier shift close, OR transactions after the audit rollover automatically stamp `transaction_timestamp` (real time) while binding to `business_date = 2026-11-06`.
* **The v4.0 Deficiency:** v4.0 claims "zero-downtime online night audit without locking POS terminals," but fails to define how late-night transactions are partitioned across the business date boundary.

#### 3. Room Status Discrepancies: Sleep & Skip
* **The Competitor Reality:** The ultimate test of PMS-to-Housekeeping communication:
  * **Sleep:** PMS shows Room 204 is **Occupied**, but the Maid enters and finds the bed untouched and no luggage. (Guest may have walked out, stayed in another room, or never arrived).
  * **Skip:** PMS shows Room 305 is **Vacant**, but the Maid finds personal belongings and an unmade bed. (Squatter, unauthorized room change by reception, or failure to check in a guest).
  * Front Office and Housekeeping must have a dedicated **Discrepancy Resolution Screen** where Front Desk Managers and HK Supervisors investigate, reassign rooms, or alert Security.
* **The v4.0 Deficiency:** Completely missing in v4.0.

#### 4. Automated Bank Statement Reconciliation (MT940 / CAMT.053) & City Ledger Aging
* **The Competitor Reality:** Tour operators (Booking.com, Expedia, ETSTur) pay hotels via bulk bank wires (e.g., a single 850,000 TRY wire covering 42 separate group bookings minus commission and withholding).
  * In ElektraWeb and Logo/SAP, accountants spend hours matching wires.
  * A modern platform ingests **MT940 / CAMT.053 electronic bank statements**, uses an AI/rule-based matching engine to read description fields (booking voucher numbers, invoice numbers), automatically matches payments against outstanding **City Ledger (AR)** balances, posts exchange difference (*Kur Farkı*) entries, and flags partial-payment discrepancies.
* **The v4.0 Deficiency:** v4.0 lists City Ledger and bank wires, but provides no screen or backend engine for MT940 statement ingestion, bulk voucher payment reconciliation, or AR aging analysis (`Current, 30, 60, 90, 120+ days`).

---

# AREA 3: UI/UX SHELL & SINGLE-DRAWER STRESS TEST

### 3.1 The Failure of Dogmatic "Single-Drawer Inspection" (`Zone 4`)
In Chapter 2.2, v4.0 dictates:
> *"Zero Stacked Modals (Single-Drawer Inspection): Clicking any room on the Tape Chart, any row in a Reservation/Folio/Stock grid, or any slot on the Spa Gantt opens the Right-Hand Contextual Inspector Drawer (Zone 4)... Users never lose sight of their primary workspace (Zone 3)."*

While eliminating nested popup mazes (Opera's 5-modal pileup) is a noble UX goal, **dogmatically forcing every complex workflow into a single right slide-over drawer creates catastrophic usability failures.**

#### Stress-Testing the 4-Window Folio in a Slide-Over Drawer:
Consider a cashier at checkout:
1. Standard desktop monitor resolution in hotel front desks is 1920×1080 (1080p).
2. The left navigation (`Zone 2`) takes 220px.
3. A right slide-over drawer (`Zone 4`) typically occupies 450px to 520px (about 25% of the screen).
4. Inside this 480px drawer, v4.0 attempts to render:
   * Folio Header (Guest details, company details, balance summary).
   * **4 Independent Transaction Windows Side-by-Side!**  
     That gives **115 pixels per window**!
   * In 115 pixels, how can a user read: Posting Date, Time, Trx Code, Description, Net, Tax %, Tax Amount, Gross, Currency, Cashier, and Action buttons?  
     **It is physically impossible.** Columns will be clipped, horizontal scrollbars will proliferate, and dragging a line between Window 1 and Window 4 will require scrolling back and forth across a microscopic drawer.
5. Meanwhile, what is in `Zone 3` (Primary Workspace)? The Tape Chart!  
   * Why does a cashier settling a 4-window fiscal invoice need to keep 70% of their screen displaying empty Tape Chart room bars?! They don't! At the moment of checkout, **the Folio IS the primary workspace.**

#### Stress-Testing the "No Modals" Rule on Hardware EFT-POS Payments:
When a cashier clicks `[Charge 14,500 TRY on GMP3 EFT-POS Terminal #2]`:
* The cashier MUST NOT click other buttons, switch tabs, or drag folio lines while the external bank terminal is waiting for a PIN or NFC card tap. The transaction is **strictly state-blocking**.
* If the terminal flow is rendered inside a drawer tab, and the user accidentally clicks on another room on the Tape Chart, what happens? Does the drawer switch rooms while the physical credit card terminal is in mid-authorization? That will cause orphaned payment captures and terminal desynchronization!
* **The UX Reality:** Transient, blocking operations (EFT-POS card authorization, 2FA supervisor PIN overrides, destructive voids) **REQUIRE a modal or focused Heads-Up Display (HUD)** that disables background clicks until the hardware/security handshake resolves.

### 3.2 The Solution: The Panoptes 3-Tier Viewport Architecture
To solve this, Panoptes must replace the dogmatic "Single-Drawer Everywhere" rule with a **3-Tier Contextual Viewport Architecture**:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ TIER 1: CONTEXTUAL INSPECTOR DRAWER (Slide-Over • 440px - 560px)                            │
│ Used for: Quick lookups, guest profile preview, housekeeping status toggle, room notes,     │
│ trace creation, rapid wristband encoding. Primary canvas remains visible & interactive.     │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│ TIER 2: FULL-CANVAS DEDICATED WORKSPACE (Takes over Zone 3 + Zone 4 • 100% Canvas)          │
│ Used for: Complex, dense, multi-entity operations that require extensive screen real estate:│
│ • 4-Window Split Folio & Cashiering Canvas (`PMS-05/06`)                                    │
│ • Tour Operator Contract & Allotment Matrix (`PMS-14`)                                      │
│ • Multi-Depot Blind Receiving & 3-Way Match (`WMS-02`)                                      │
│ • Nested Recipe BOM Studio (`WMS-05`)                                                       │
│ • 4D Spa Scheduling Master Gantt (`SPA-01`)                                                 │
│ • General Assembly Voting & Proxy Calculator (`TS-12`)                                      │
│ • Dual-Ledger Journal & Trial Balance (`FIN-01`)                                            │
│ Architecture: Features top breadcrumb bar (`← Back to Tape Chart [Esc]`), deep URL routing  │
│ (`/pms/folios/94812`), and persists background canvas state so returning is instant.        │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│ TIER 3: FOCUSED HEADS-UP MODAL / HUD OVERLAYS (Centered, Non-Stacking)                      │
│ Used strictly for: Transient, blocking, state-critical handshakes:                          │
│ • External Hardware Waiting Overlay (GMP3 EFT-POS card tap / PIN entry countdown)           │
│ • Role-Authorized Supervisor Break-Glass PIN / 2FA Challenge                                │
│ • Destructive Action Confirmations (Statutory Invoice Contra-Entry / Contract Cancellation) │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

# AREA 4: BACKEND API, EVENT & DATABASE CONTRACT GAPS

In v4.0, backend execution is described through brief text paragraphs and comma-separated lists of table names. For backend engineers building in Go, TypeScript, or Python, this is completely unbuildable.

Below is an audit of the exact API endpoints, payloads, synchronous/asynchronous boundaries, and database contracts missing across the platform:

### 4.1 Missing API Contracts (Examples across Core Modules)

#### 1. Module 4: Front Office & Express Family Check-In (`PMS-03/04`)
* **Endpoint:** `POST /api/v1/pms/checkin/family-batch`
* **Execution Boundary:** Synchronous DB transaction + Asynchronous NATS event.
* **Payload Specification Needed:**
```json
{
  "reservation_id": "res_01J8X9A7K...",
  "unit_id": "unit_b3_204",
  "companions": [
    {
      "companion_id": "comp_01J8...",
      "document_type": "TCKN",
      "document_number": "12345678901",
      "first_name": "Ahmet",
      "last_name": "Yılmaz",
      "birthdate": "1984-05-12",
      "gender": "M",
      "nationality": "TUR",
      "is_primary": true,
      "credential_uid": "04A2B3C4D5E6F7",
      "scopes": {
        "door_access": true,
        "pos_spending_enabled": true,
        "pos_daily_cap_try": null,
        "guardian_custody": true,
        "wellness_access": true
      }
    },
    {
      "companion_id": "comp_02J9...",
      "document_type": "TCKN",
      "document_number": "98765432109",
      "first_name": "Can",
      "last_name": "Yılmaz",
      "birthdate": "2020-09-15",
      "gender": "M",
      "nationality": "TUR",
      "is_primary": false,
      "credential_uid": "04B3C4D5E6F7A8",
      "scopes": {
        "door_access": true,
        "pos_spending_enabled": true,
        "pos_daily_cap_try": 500.00,
        "guardian_custody": false,
        "wellness_access": false
      }
    }
  ]
}
```
* **Synchronous Operations:**
  1. Verify unit `unit_b3_204` is in `VACANT_INSPECTED` status.
  2. Verify age calculation against booked rate plan brackets (completed-month math).
  3. Update `pms_reservations.status = 'CHECKED_IN'`.
  4. Insert companion records into `pms_reservation_companions`.
  5. Issue cryptographic credential records in `pms_credentials` and `pms_credential_scopes`.
* **Asynchronous Operations (NATS JetStream):**
  1. `hotel.pms.checkin.completed` $\rightarrow$ Triggers Salto lock key activation.
  2. `hotel.gov.kbs.transmission_queue` $\rightarrow$ Signs and transmits TCKN/Passport records to Jandarma/Police KBS gateway.
  3. `hotel.gx.welcome.notification` $\rightarrow$ Sends welcome WhatsApp / WiFi credentials to guest phone.

#### 2. Module 5: 4-Window Folio Split & Fiscal Cashiering (`PMS-05/06`)
* **Endpoint:** `POST /api/v1/folios/{folio_id}/windows/{source_window_id}/transfer-lines`
* **Payload:**
```json
{
  "target_window_id": "win_04_sponsor",
  "posting_ids": ["post_01J8...", "post_02J8..."],
  "split_rule": {
    "type": "PERCENTAGE",
    "percentage": 50.0
  },
  "reason_code": "CONGRESS_SPONSOR_SPLIT"
}
```
* **Synchronous DB Transaction:**
  1. Acquires row lock on `pms_folio_windows` for both source and target.
  2. Validates tax-routing compatibility (ensures tax-exempt clinical procedure cannot be transferred to a corporate accommodation window without authorization).
  3. Appends contra-entry lines to source window and corresponding credit lines to target window.
  4. Inserts balanced journal voucher lines into `fin_journal_lines`.

#### 3. Module 9: F&B Table POS Order Fire (`FNB-01/02`)
* **Endpoint:** `POST /api/v1/pos/checks/{check_id}/fire-course`
* **Payload:**
```json
{
  "course_number": 2,
  "items": [
    {
      "menu_item_id": "item_ribeye_steak",
      "seat_number": 1,
      "prep_time_minutes": 22,
      "modifiers": ["TEMP_MEDIUM_RARE", "NO_SALT"],
      "guest_allergy_acknowledged": false
    },
    {
      "menu_item_id": "item_sea_bass",
      "seat_number": 2,
      "prep_time_minutes": 6,
      "modifiers": ["SIDE_ASPARAGUS"],
      "guest_allergy_acknowledged": false
    }
  ]
}
```
* **Backend KDS Backward Scheduling:**
  1. Longest prep time = 22 mins (Target Serve Time = `now() + 22m`).
  2. Ribeye Ticket status = `FIRE_NOW` (Grill Station KDS).
  3. Sea Bass Ticket status = `SCHEDULED_HOLD` (Fish Station KDS) with release timer scheduled for `now() + 16m`.

---

# AREA 5: CONCRETE RECOMMENDATIONS FOR v5.0

To elevate `FINAL_PRODUCT_OUTLINE.md` into the definitive, unassailable enterprise architecture for Panoptes, the following concrete structural expansions must be executed in Version 5.0:

### Recommendation 1: Adopt the Standardized 8-Point Screen Anatomy Template
Every single screen in Part II must be rewritten from loose prose into a structured, engineer-ready 8-part anatomy:
1. **Screen ID & Title** (e.g., `PMS-05: 4-Window Split Folio & Tax Routing Canvas`)
2. **User Roles & Permissions** (e.g., `Roles: Front Desk Agent, Cashier, Night Auditor` | `Permissions: folio:read, folio:post_charge, folio:transfer, folio:rebate_propose`)
3. **Viewport Mode** (`Inspector Drawer` vs. `Full-Canvas Dedicated Workspace` vs. `Focused HUD Modal`)
4. **Layout Zones & Split Panes** (Exact canvas division, header summary ribbon, column layout)
5. **Filter & Action Toolbar** (Filter fields, quick-action buttons, search inputs)
6. **Data Grid / Viewport Specification** (Exact columns, data types, sorting, visual badges, row-level actions)
7. **Modal, Override & Hardware Handshake Flows** (Terminal waiting prompts, supervisor PIN challenges, error recovery)
8. **Keyboard Accelerator Map** (`F1–F12`, `Cmd+K`, `Enter`, `Esc`, `Tab`)

### Recommendation 2: Fulfill and Write All 24 "Ghost Screens"
Eliminate all missing screen references. Provide complete specifications for:
* **Front Office & Cashiering:** `PMS-09` (Cashier Shift Close & Blind Drop Console).
* **Housekeeping & CMMS:** `OPS-03` (Lost & Found / *Buluntu Eşya* Registry).
* **Spa & Wellness:** `SPA-06` (Thermal Pool & Hammam Capacity Gate), `SPA-07` (Therapist Commission & Roster), `SPA-08` (Wellness Retail & Consumables), `SPA-09` (Cure Package Voucher Ledger), `SPA-10` (Locker & Towel Desk), `GX-04` (Digital Health Intake & Medical Consent).
* **Recreation & Activities:** `GX-05` (Activity Roster), `GX-06` (Sports Court Scheduler), `GX-08` (Private Cabana Rental).
* **F&B POS & KDS:** `FNB-05` (Table Reservation Diary & Hostess Desk), `FNB-06` (Bar Bottle Inventory & Optics Audit), `FNB-07` (F&B Cashier Blind Drop), `FNB-08` (Menu Engineering & Modifiers), `FNB-09` (Room Service Delivery), `FNB-10` (Poolside Mobile Waiter POS).
* **WMS & Procurement:** `WMS-03` (Supplier Return & Credit Note / *İade İrsaliyesi*), `WMS-09` (Inter-Depot Stock Requisition & Transfer Dispatch).
* **Timeshare & HOA:** `TS-11` (Timeshare Resale, Transfer & Legal Foreclosure / *İcra Takip* Desk).
* **Finance & HR:** `FIN-05` (AR City Ledger Aging & Statement), `FIN-07` (MT940 Bank Auto-Reconciliation), `FIN-08` (Fixed Asset Depreciation), `FIN-09` (AP Supplier 3-Way Match), `FIN-10` (Cashier Vault & Safe Audit), `FIN-11` (USALI 12th Ed. Monthly Reporting Pack), `HR-02` (Employee Legal Dossier & SGK Status), `HR-04` (Staff Dormitory / *Lojman* Matrix), `HR-05` (Staff Cafeteria Meal Accounting), `HR-06` (Leave Management), `HR-07` (Disciplinary Log).
* **Guest & Owner Digital Channels:** Expand `APP-01..06`, `KSK-01`, and `TV-01` from 1-line summaries into complete screen flow diagrams.

### Recommendation 3: Formally Define the 3-Tier Viewport Architecture in Chapter 2.2
Replace the "Single-Drawer Everywhere" mandate with the **3-Tier Contextual Viewport Architecture** (`Tier 1: Inspector Drawer`, `Tier 2: Full-Canvas Workspace`, `Tier 3: Focused HUD Modal`). Clearly classify which screens belong to which tier, eliminating cramped drawers and enabling enterprise workflows.

### Recommendation 4: Incorporate Missing Everyday Operational Flows
Add dedicated sub-sections across Modules 3, 4, 5, 6, 9, and 12 detailing:
1. **Rule-Based Transaction Routing Engine** (Routing Codes, transaction classes, daily limits, corporate master routing).
2. **Package Allowance Consumption & Breakage Engine** (Real-time POS package balance deduction, night audit breakage posting).
3. **Sharer & Staggered Companion Stays** (Independent arrival/departure dates, separate door keys, independent KBS transmissions, partial checkout).
4. **Paid Room Upsells vs. Operational Upgrades** (Differential pricing, upsell commissions, upgrade reason codes).
5. **Early Departure & Late Checkout Fee Rules** (Tiered late fees, automated key extension, housekeeping shift alert).
6. **Statutory Invoice Void & Return Workflows** (`e-İade Faturası` ingestion for B2B; `Gider Pusulası` generation for B2C; strict prohibition of direct deletion).
7. **Sleep & Skip Discrepancy Resolution** (Front Desk vs. Housekeeping occupancy audit).
8. **Automated Bank Reconciliation & City Ledger Aging** (MT940 statement parsing, bulk agency wire reconciliation, AR aging buckets).

### Recommendation 5: Document Backend Engineering Contracts for All 13 Modules
At the end of each module, provide:
1. **Core REST / GraphQL API Endpoint Matrix** (Path, Method, Auth Role, Sync vs. Async).
2. **Key JSON Payloads** (Request and Response structures for primary transactions).
3. **Database Schema Highlights** (Primary keys, foreign keys, partition keys, GiST constraints, and concurrency versioning fields).
4. **NATS JetStream Event Topics** (Topic names, message schemas, and subscriber service responsibilities).

---

## Conclusion

With these structural expansions, Panoptes `v5.0` will transition from a high-level conceptual framework into a **battle-tested, production-grade enterprise master specification** capable of guiding engineering execution, winning RFP benchmarks against Oracle Opera Cloud and ElektraWeb, and operating flawless hotel and resort properties from day one.
