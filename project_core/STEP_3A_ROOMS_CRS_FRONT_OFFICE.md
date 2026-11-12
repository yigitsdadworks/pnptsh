# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3A: Detailed Functional, Workflow & Screen Specification — Rooms, Revenue (`RMS`), Native Channel Manager, CRS, Tour Operator Contracting, MICE & Front Office (`Depts 02–06`)

> **Scope of Step 3A (`47 Cataloged Screens across 5 Core Hospitality Departments`):**
> * **Department 02:** Revenue Management (`RMS`), Pricing & Distribution Strategy (`10 Screens: 5 Workspaces + 5 Drawers/Modes`)
> * **Department 03:** Central Reservations (`CRS`), Tour Operator Voucher Ops & Call Center (`CRO`) (`6 Screens: 4 Workspaces + 2 Drawers/Modes`)
> * **Department 04:** Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets (`10 Screens: 5 Workspaces + 5 Drawers/Modes`)
> * **Department 05:** Front Office, Reception, Cashiering & Night Audit (`13 Screens: 9 Workspaces + 4 Drawers/Modes`)
> * **Department 06:** Concierge, Guest Relations (`CRM`), Bell Desk, Valet & Transport (`8 Screens: 6 Workspaces + 2 Drawers/Modes`)

---

## 1. Cross-Cluster Domain Rules & State Machines (`Depts 02–06`)

### 1.1 Physical Unit & Lock-Off `DAG` Availability Mathematics
Composite resort units (connecting villas, multi-bedroom family residences, and lock-off apartments) are modeled as a **Directed Acyclic Graph (`DAG`)** where a composite `Parent` unit is composed of $k \ge 2$ physical `Child` units:
$$\text{Parent } U_P = \{U_{C1}, U_{C2}, \dots, U_{Ck}\}$$
1. **Downward Lock Propagation:** When $U_P$ is reserved, checked-in, or placed `OOO` for date $d$, every constituent child $U_{Ci}$ is immediately marked `LOCKED_BY_PARENT(U_P)` for date $d$, decrementing child category sellable inventory across `PMS-01`, `PMS-02`, `PMS-11`, and `WEB-01`.
2. **Upward Lock Propagation:** When any child $U_{Ci}$ is reserved, checked-in, or placed `OOO` for date $d$, $U_P$ is immediately marked `LOCKED_BY_CHILD(U_{Ci})` for date $d$, while sibling children $U_{Cj} \ (j \ne i)$ remain independently sellable.
3. **Bipartite Max-Flow Composite Feasibility Solver (Unassigned Category Bookings):** Because unassigned category bookings (`Parent Suite` vs. `Child Room A` vs. `Child Room B`) can deadlock if evaluated only by aggregate counts (e.g., when free children belong to different partially-occupied parent suites or cannot remain contiguous across a multi-night stay), every quote, hold, and OTA/IBE availability check runs a **Bipartite Matching / Max-Flow Feasibility Check** over the physical Lock-Off `DAG` for each night $d$ in the requested stay window:
   $$\text{Sellable}(C_P, [d_1, d_2)) = \max \text{ coupled parent paths } U_P \text{ where } \forall U_{Ci} \in U_P \text{ are simultaneously free across } [d_1, d_2)$$
   Whenever unassigned `Child` bookings reduce the remaining coupled `Parent` pairs, `PMS-01` auto-soft-assigns unassigned `Child` reservations onto already-split parent pairs first (`Best-Fit Packing`) to preserve whole composite suites for family bookings.
4. **Connecting Door & Housekeeping Interlock:** Splitting a previously combined `Parent` unit into separate `Child` arrivals automatically spawns a **Mandatory Connecting-Door Double-Bolt Verification Task** in `OPS-01 / OPS-02` before either child room can transition to `VACANT_INSPECTED`.

### 1.2 Contiguous Completed-Month Child-Age Pricing (`0..215 Months`) & Contract Age Rules
To eliminate the classic Turkish resort dispute between "0–6 / 7–12" integer years vs. birthdates, all Panoptesh pricing engines (`PMS-12-AGE`, `PMS-02`, `PMS-14-INB`, `WEB-01`) evaluate each child's age in **completed calendar months** relative to the rate plan's or tour operator contract's reference date $d_{\text{ref}}$, with **month-end / leap-day clamping** ($d_{\text{dob,eff}} = \min(d_{\text{dob}}, \text{days\_in\_month}(Y_{\text{ref}}, m_{\text{ref}}))$ so a child born on Jan 31 or Feb 29 completes a full month on Feb 28/29):
$$M_{\text{child}}(d_{\text{ref}}) = 12 \times (Y_{\text{ref}} - Y_{\text{dob}}) + (m_{\text{ref}} - m_{\text{dob}}) - \mathbb{I}(d_{\text{ref}} < d_{\text{dob,eff}})$$
* **Contiguous Coverage (`[0, 215]` Months):** Every rate plan's child table is validated on save to ensure contiguous, non-overlapping coverage across $[0, 215]$ completed months (`0 months` through `17 years 11 months`; $\ge 216$ months is strictly `Adult`).
* **Contract-Configurable Age Reference & Child Ordering (`PMS-12-AGE` & `PMS-14A`):**
  * `age_reference_rule`: `ARRIVAL_DATE` (default for BAR/Direct and most Turkish contracts), `BOOKING_DATE`, or `EACH_STAY_NIGHT` (automatically handling mid-stay 2nd/6th/12th birthday transitions without false `PMS-14-INB` discrepancies).
  * `child_ordering_rule`: `OLDEST_FIRST` (default) or `YOUNGEST_FIRST` when assigning multiple children across `1st Child`, `2nd Child`, and `3rd+ Child` brackets, plus **Single-Parent Occupancy (`1 Adult + 1 Child = Single Supplement`, `1 Adult + 2 Children = Double Rate + 2nd Child Bracket`)**.
* **OTA Integer-Year / Unknown-Day Fallback (`dob_precision`):** When an inbound OTA or Tour Operator XML payload (`Booking.com / Expedia / SAN TSG`) transmits only an integer child age (`e.g., age = 6`) rather than a full `YYYY-MM-DD` birthdate, Panoptesh records `dob_precision = YEAR_ONLY`, prices the reservation provisionally at $12 \times \text{age}$ completed months, and flags the reservation for exact optical `TCKK / Passport` birthdate scan at `PMS-03` check-in (`triggering the Policy-Toggled Child-Age Discrepancy Check`).

### 1.3 Orthogonal Reservation, Front Office Occupancy & Housekeeping Condition State Machines
* **Reservation States:** `INQUIRY / QUOTE` $\rightarrow$ `OPTION_HOLD (with expiry timer)` $\rightarrow$ `CONFIRMED (Deposit / Voucher / Guarantee)` $\rightarrow$ `WAITLISTED` $\rightarrow$ `CHECKED_IN (IN_HOUSE)` $\rightarrow$ `CHECKED_OUT` | `CANCELLED` | `NO_SHOW`.
* **Day-Use (*Günübirlik*) State:** Same-day arrival and departure (`arrival_date == departure_date`, e.g., `10:00–18:00`) using `PMS-12-RTE` Day-Use rate plans, allocating room/thermal access without incrementing overnight room-night (`RN`) statistics unless converted to an overnight stay.
* **Orthogonal Physical Unit State Axes (`PMS-01 <-> OPS-01`):** To prevent mid-stay engineering repairs or turn-down touch-ups from corrupting occupancy status, each physical unit tracks two orthogonal state dimensions:
  1. **`fo_occupancy_status` (Front Office Occupancy):** `VACANT` | `OCCUPIED` | `DUE_OUT` | `DAY_USE_OCCUPIED`.
  2. **`hk_condition_status` (Housekeeping & Technical Condition):** `DIRTY` $\rightarrow$ `CLEANING_IN_PROGRESS` $\rightarrow$ `CLEAN` $\rightarrow$ `INSPECTED` | `OOO (Out of Order — deducts sellable channel inventory)` | `OOS (Out of Service — temporary minor hold)`.
  * **High-Occupancy `OOS` Guard:** Placing a room into `OOS` does not deduct channel inventory while `CategorySellable - Count(OOS) >= OverbookingBuffer`; if `Count(OOS)` would reduce physically assignable rooms below tonight's expected arrivals, `PMS-01` automatically blocks `OOS` or converts it to an inventory-deducting `OOO` hold.

### 1.4 Facility Edge Server vs. Cloud Authority & Inventory Lease Protocol in Cluster 3A
* **Local Facility Edge Server (`Active/Passive HA Pair, <2ms LAN`):** Owns physical room assignments (`PMS-01`), check-in/out execution (`PMS-03 / PMS-03-OUT`), `Kale Kilit` smart lock card/wristband encoding & cashless wallet top-up/refund (`PMS-04 / PMS-06`), live folio postings (`PMS-05`), cashier shift drops (`PMS-06-CLS`), and Night Audit rollover (`PMS-10`).
* **WAN Partition Inventory Lease Quota (`Engine 1`):** During normal WAN connectivity, Cloud CRS/Channel Manager (`PMS-11 / WEB-01`) and Facility Edge share real-time availability. If the external WAN drops, each room category splits into a pre-allocated **Edge Lease Quota** (default `20%` or $\ge 2$ units per category reserved exclusively for local walk-ins, stay extensions, and Day-Use-to-Overnight conversions on `PMS-01 / PMS-03`) and a **Cloud Lease Quota** (remaining sellable inventory with an automatic safety buffer applied on `PMS-11` and `WEB-01`), preventing split-brain double-bookings while offline. Outbound `KBS` police/jandarma XMLs and Special Integrator `e-Fatura / e-Arşiv` packets queue in the Edge Outbox (`EXEC-06A`) and transmit automatically with original timestamps when internet returns.

---

## 2. Department 02: Revenue Management (`RMS`), Pricing & Distribution Strategy (`10 Screens`)

### `PMS-01-CFG` — Physical Unit & Lock-Off Topology Builder (`Workspace`)
* **Purpose & Users:** Visual graph configurator where Platform Admins, Revenue Directors, and FOMs define buildings, floors, physical units, Lock-Off `DAG` relationships, and unit attributes.
* **UI Layout & Key Components:**
  1. **Left Hierarchy Tree:** `Campus -> Building/Block -> Floor -> Unit Number` with filter chips (`Hotel Block, Thermal Residence Block, Forest Villas`).
  2. **Center Visual Lock-Off Graph Canvas:** Drag-and-drop node editor linking `Parent Composite Suite` nodes to `Child Physical Unit` nodes, specifying the physical connecting-door ID, default lock state, and combined vs. split category codes.
  3. **Right Attribute Inspector:** Configures bed configuration (`King, Twin, Bunk, Sofa Bed`), max occupancy (`Max Adults, Max Children, Max Infants`), accessibility features (`Wheelchair Accessible, Visual/Hearing Alarm` — feeds `SEC-05` Emergency Muster), Housekeeping effort credits (`Departure Cr, Stayover Cr` — feeds `OPS-01`), and bound *Demirbaş* inventory template (`feeds OPS-02`).
* **Operational Rules & Validation:**
  * Circular Lock-Off dependencies are blocked at save time.
  * Modifying a unit's Lock-Off topology checks for any future assigned reservations (`PMS-01`) or deeded *Devremülk* weeks (`TS-01`) and prompts for reassignment before committing.

### `PMS-12` — Revenue Management (`RMS`) Rate, Restriction & Hurdle Matrix (`Workspace`)
* **Purpose & Users:** 365-day yield control cockpit for the Director of Revenue Management and Revenue Analysts.
* **UI Layout & 4 View Modes:**
  * **Top Ribbon:** Date-range jumper, Season/Event strip (`from PMS-12-CAL`), Comp-Set rate comparison bar, and **4 Mode Switcher Tabs**:
    1. **`Mode 1: Rates`:** Editable grid of daily BAR tiers and rate plans by room category with bulk `± % / ± Amount` range applier.
    2. **`Mode 2: Restrictions`:** Toggle matrix for `Closed to Arrival (CTA)`, `Closed to Departure (CTD)`, `Stop-Sell`, `MinLOS`, `MaxLOS`, and `Min Advance Booking Days`.
    3. **`Mode 3: Hurdles & Overbooking Buffers`:** Displays system-recommended displacement hurdle rates (`Bid Price`) and category-level overbooking/wash buffers (preventing overbooking on specialized villas while allowing controlled category overbooking on standard rooms).
    4. **`Mode 4: Effective Lock-Off Availability`:** Live drill-down showing `Physical Count`, `Locked by Parent/Child`, `OOO`, `Allotment Hold`, and `Net Sellable` per category.
* **Operational Rules & Edge/Cloud Sync:**
  * Saving rate or restriction changes triggers an immediate delta push to `PMS-11` (Native Channel Manager) and `WEB-01` (Direct IBE).
  * Rate reductions below the configured seasonal floor trigger a Maker-Checker approval request (`EXEC-03`) if enabled in `EXEC-04C`.

### `PMS-12-RTE` — Rate Plan, Derived-Rate, Day-Use & Hierarchy Configurator (`Drawer / Mode in PMS-12`)
* **Purpose:** Defines base and derived rate plans (`BAR, Non-Refundable [-10%], Early Booking, Corporate, Government, Long-Stay, and Day-Use [Günübirlik]`).
* **Key Functions:**
  * **Derived Rate Formula Builder:** Links child rates dynamically to a parent rate (`e.g., BAR_BB + 35 EUR per Adult = BAR_HB`), with rounding rules (`nearest 1, 5, 10, or .90`).
  * **Day-Use (*Günübirlik*) Mode:** Configures same-day check-in/out window (`e.g., 09:00–19:00`), included thermal/pool turnstile scopes (`PMS-04`), and automatic late-departure conversion to full overnight rate after cutoff hour.

### `PMS-12-POL` — Cancellation, Deposit & No-Show Policy Studio (`Drawer / Mode in PMS-12`)
* **Purpose:** Configures time-tiered deposit collection schedules and cancellation/no-show penalty rules attached to rate plans.
* **Key Functions:**
  * Multi-step deposit milestones (`e.g., 30% at booking via 3DS Pay-by-Link, 70% at T-14 days`).
  * Tiered penalty rules (`Free cancel until T-7d; 1st Night Penalty T-7d..T-1d; 100% Stay Penalty on No-Show`), feeding automated penalty posting in `PMS-02-RES` and `PMS-10`.

### `PMS-12-CAL` — Season, Holiday, School-Break & Demand Event Calendar (`Drawer / Mode in PMS-12`)
* **Purpose:** Central calendar tagging *Ramazan/Kurban Bayramı*, Turkish & European school semester breaks (`Ara Tatil / Sömestr`), local congresses, and high/mid/low season bands.
* **Key Functions:** Syncs demand weights to `PMS-12-FC` (Forecasting) and season band definitions (`Red / White / Blue`) to `TS-01 / TS-07` (*Devremülk* & `ClubPoints`).

### `PMS-12-FC` — Demand Forecast, Pickup/Pace & `STLY` Segment Analyzer (`Workspace`)
* **Purpose:** Analytical workbench comparing On-The-Books (`OTB`) rooms, ADR, and revenue against Same-Time-Last-Year (`STLY`) and Budget.
* **UI Layout:** Top KPI cards (`OTB Occupancy, Net Pickup 1d/7d/30d, Wash Forecast, Projected TRevPAR`), middle interactive pace chart (`Actual OTB vs. STLY OTB as-of-same-lead-day`), and bottom segment breakdown grid (`Direct Web, Call Center, OTA, B2B Tour Operator, Corporate, MICE, Devremülk Owner, Rental Pool`).

### `PMS-12-GRP` — Group & Allotment Displacement Evaluator (`Drawer / Mode in PMS-12 & PMS-08`)
* **Purpose:** Calculates whether accepting a proposed MICE group or Tour Operator allotment block is more profitable than holding the rooms for transient demand.
* **Formula:** Compares **Group Total Net Contribution** (`Net Room Revenue + Banquet F&B Margin [from PMS-13A] + Spa/Ancillary Spend - Commission`) against **Displaced Transient Net Contribution** (`Displaced Rooms × Forecasted BAR × Expected Ancillary Margin`) to output the **Minimum Acceptable Rate (`MAR`)**.

### `PMS-12-PKG` — Cross-Facility Package Wrapper & Allowance Studio (`Workspace`)
* **Purpose:** Configures bundled resort concepts (`Bed & Breakfast [BB], Half-Board [HB], Full-Board [FB], All-Inclusive [AI], Thermal Cure Package, Family Adventure Bundle`) and their statutory tax/USALI splits.
* **Core Rules:**
  * **Statutory Multi-Rate `KDV` & Effective-Dated `Konaklama Vergisi` Decomposition:** Splits a single guest-facing package price (`hidden on guest folio`) into exact internal USALI department credits (`e.g., Room Accommodation @ 10% KDV + Non-Alcoholic F&B Allowance @ 10% KDV + All-Inclusive Alcoholic Beverage Allowance Bucket @ 20% KDV + Spa/Wellness Allowance @ 20% KDV`).
  * **Effective-Dated `6802 Art. 34` *Konaklama Vergisi* Base:** Under the *Konaklama Vergisi Uygulama Genel Tebliği*, when F&B, thermal, or entertainment services are sold **bundled inside the accommodation concept**, the entire bundled package price (`excluding KDV`) constitutes the *Konaklama Vergisi* tax base, evaluated dynamically from the `EXEC-04C` effective-dated tax registry (**`1%` until `31 December 2026` per Presidential Decision No. 11263**, and **`2%` effective `1 January 2027`**, without hard-coding a single rate). Separately priced extra services (`e.g., standalone Clinical Health Tourism treatments in SPA-04 or extra à-la-carte checks`) are invoiced outside the accommodation bundle and do not incur *Konaklama Vergisi*.
  * **Allowance Consumption Rules:** Configurable per package as `DAILY_USE_OR_LOSE` (unspent daily allowance sweeps to `Package Breakage Revenue` during `PMS-10` Night Audit) or `STAY_ROLLOVER` (accumulates across nights until checkout).

### `PMS-12-AGE` — Contiguous Child-Age Bracket & Family Supplement Builder (`Drawer / Mode in PMS-12`)
* **Purpose:** Visual timeline editor (`0 to 215 completed months`) for configuring child discounts and family room multipliers.
* **Core Rules:** Blocks saving if any month in `0..215` is left unassigned or overlapping; defines `Infant (0–23m: 100% Free)`, `Child Bracket A (24–71m)`, `Child Bracket B (72–143m)`, `Junior Bracket C (144–215m)`, Single-Adult + Child override tables, and per-rate-plan `age_reference_rule (ARRIVAL_DATE | BOOKING_DATE | EACH_STAY_NIGHT)` and `child_ordering_rule (OLDEST_FIRST | YOUNGEST_FIRST)`.

### `PMS-11` — Native 2-Way Channel Manager (`Global Switches & Turkish Channels`) (`Workspace`)
* **Purpose & Users:** Zero-middleman native 2-way distribution console for the Distribution Specialist and Revenue Analyst.
* **Connected Channel Architecture (Direct Zero-Middleman Certified Connectors):**
  * **Global Switches & Bedbanks:** `Booking.com Connectivity XML/JSON`, `Expedia EQC`, `Airbnb API`, `Hotelbeds APItude / WebBeds`, `Google Hotel Center` (with optional corporate `GDS` switch connector enabled only if requested by urban/corporate properties).
  * **Turkish Domestic & Regional Switches:** `SAN TSG (Sejour / Paximum)`, `ETS Tur / Odamax`, `Jolly Tur`, `Setur`, `Tatilbudur`, `HalalBooking`.
* **UI Layout & Key Functions:**
  1. **Channel Health, Monotonic `inventory_seq_no` & Sync Latency Matrix:** Real-time heartbeat status, average push latency (`ms`), queued delta count, and last reservation pull timestamp per channel. Every outbound ARI push (`Availability, Rates, Restrictions`) carries a strictly increasing per-category/date **`inventory_seq_no`** (`plus nightly full-horizon reconciliation sweeps`) so out-of-order HTTP responses can never overwrite newer availability on an OTA.
  2. **Room & Rate Mapping Grid:** Maps internal Panoptesh categories (`including composite Lock-Off Parent/Child SKUs evaluated by the Bipartite Max-Flow Solver`) and rate plans (`PMS-12-RTE`) to channel-specific IDs with per-channel markup/commission rules.
  3. **Self-Hosted Isolated PCI-DSS Tokenization Vault & `VCC` Rule Engine:** Incoming OTA Virtual Credit Cards (`VCC`) and guest guarantee cards terminate at Panoptesh' **Self-Hosted Isolated PCI-DSS Tokenization Vault** (`zero third-party card-proxy percentage fees`), storing only a non-sensitive vault token (`tok_vcc_...`), the exact `VCC Activation Date`, `Expiration Date`, and `Maximum Chargeable Amount`, and routing `VCC` settlement automatically to Folio Window 1 (`PMS-05`).
  4. **Overbooking & Unmapped Modification Queue:** Catches last-second simultaneous OTA race-condition bookings or unmapped room modifications for 1-click resolution (`Upgrade to Lock-Off Parent / Reallocate Allotment`).

---

## 3. Department 03: Central Reservations (`CRS`), Tour Operator Voucher Ops & Call Center (`CRO`) (`6 Screens`)

### `PMS-02` — Unified Fast-Quote & Family Availability Workbench (`Workspace`)
* **Purpose & Users:** High-speed 3-column reservation lookup and quote builder for Call Center (`CRO`) Agents, Reservations Specialists, and Front Desk Receptionists.
* **UI Layout:**
  * **Top CTI & Guest Recognition Bar:** Incoming phone/WhatsApp webhook (`3CX / Karel / Alotech / Bulutfon`) auto-matches caller phone number against `PMS-09` Golden Profile, displaying repeat-guest badge, past stay notes, *Devremülk* ownership status, and severe allergies.
  * **Left Column (Search & Family Party Input):** Check-in/out dates (`±3d flexible toggle`), Adult count, and **Child Birthdate / Completed-Month Pickers** (automatically computing exact completed months at check-in).
  * **Center Column (Live Category & Package Matrix):** Side-by-side comparison of available Room/Villa categories (including Lock-Off composite options and consigned *Devremülk* Rental Pool units) across `BB / HB / AI / Thermal Cure` packages, showing itemized Adult + Child 1 + Child 2 pricing and remaining inventory count.
  * **Right Column (Quote Cart & Instant Actions):** Summarizes taxes (`KDV + Konaklama Vergisi`), deposit due date (`from PMS-12-POL`), and offers 3 primary actions: **`[1. Confirm & Book Now]`**, **`[2. Hold Option & Send 3DS Pay-by-Link (PMS-15)]`**, or **`[3. Send 3-Option WhatsApp/Email Quote]`**.

### `PMS-15` — Call Center (`CRO`) Quote-to-Close & `Pay-by-Link` Console (`Workspace`)
* **Purpose:** Sales conversion pipeline for CRO Agents, Team Leaders, and CRO Managers.
* **Key Functions:**
  * **Hosted 3-Option Quote Builder (`Good / Better / Best`):** Dispatches an interactive mobile-friendly quote link (`e.g., Standard Room vs. Family Suite vs. Thermal Villa`) via WhatsApp/SMS/Email where the guest can review the statutory **Distance Sales Pre-Information & Service Agreement (*Mesafeli Hizmet Satış Ön Bilgilendirme Formu*)**, select their preferred option, and pay their deposit immediately.
  * **Idempotent `3D Secure Pay-by-Link` & Post-Expiry Hold Guard:** Generates Turkish bank virtual POS payment links (supporting multi-bank credit card installments *Taksit* via `Payten / İyzico / Garanti / İş Bankası / Akbank`), bound to a single-use **`payment_intent_id`** and **`hold_generation_token`**:
    * Tracks live webhook states: `LINK_SENT` $\rightarrow$ `LINK_OPENED_BY_GUEST` $\rightarrow$ `3DS_IN_PROGRESS` (`automatically extending the option-hold timer by +15 minutes while the guest is actively on the bank 3DS challenge screen`) $\rightarrow$ `PAID_AND_DEPOSIT_POSTED` or `CARD_DECLINED`.
    * **Late Webhook / Expired-Hold Protection:** If an option hold expires before `3DS` starts, the payment link is automatically revoked at the VPOS gateway; if an asynchronous bank settlement webhook arrives after hold expiry and the room category is still available, Panoptesh re-confirms the reservation automatically—or, if the last unit was sold in the interim, triggers an immediate **`LATE_PAYMENT_OVERBOOK_OR_REFUND_ALERT`** for 1-click complimentary upgrade or instant VPOS void/refund.
  * **Abandoned Quote & Option-Expiry Callback Queue:** Prioritized outbound call list sorted by option expiry countdown and quote value, plus live agent conversion % and commission ticker.

### `PMS-14-INB` — Tour Operator (`TO`) Voucher Inbox & Contract Price-Check Queue (*Fiyat Kontrol*) (`Workspace`)
* **Purpose:** Eliminates manual highlighter checking of B2B agency bookings (`ElektraWeb Acenta Fiyat Kontrol` upgrade).
* **UI Layout & Workflow:**
  1. **Inbound Queue:** Receives new bookings, modifications, and cancellations automatically via `SAN TSG (Sejour / Paximum)` XML, B2B Extranet (`WEB-02`), or structured OCR/Excel voucher import.
  2. **Automated 7-Layer Contract Price-Check Engine (*Fiyat Kontrol*):** For every voucher, Panoptesh independently computes the expected net contract amount from `PMS-14A`:
     $$\text{Expected Net} = \text{Contract Base}(d, \text{Cat}, \text{Board}) - \text{EB Tier}(d_{\text{sale}}) - \text{SPO}(d_{\text{stay}}, d_{\text{sale}}) - \text{LongStay}(7=6) + \text{ChildSupp}(M_{\text{child}})$$
  3. **Side-by-Side Discrepancy Inspector:**
     * `GREEN (Exact Match ±0.50 TRY/EUR):` Auto-approves and locks expected AR value on Folio Window 1.
     * `AMBER / RED (Discrepancy Detected):` Highlights the exact cause (`e.g., "Voucher claims EB1 25% discount, but booking timestamp 14 May is after EB1 cutoff 30 April"` or `"Child born 2013-06-10 is 161 months [13.4 yrs] at check-in, exceeding free child bracket 0–143m"`).
     * **1-Click Action:** **`[Send Discrepancy Claim to Agency]`**, **`[Accept Agency Price with Manager Approval (EXEC-03)]`**, or **`[Hold Voucher Pending Revised Voucher]`**.

### `PMS-02-RES` — Reservation Master Workspace (Stay, Sharer, Concept Upgrade & Routing) (`Workspace`)
* **Purpose:** Complete single-screen reservation record with modular slide-over drawers.
* **Core Capabilities:**
  * **Staggered Companion (`Sharer`) Sub-Stays & Per-Stay Financial Binding:** Allows different family members or roommates in the same physical unit to have independent arrival/departure dates (`e.g., Father checks out Sunday; Mother & Children stay until Wednesday`). Every occupant's wristband/keycard is bound to their specific **`stay_id` and `folio_window_id`** (`never merely the room number`), recalculating nightly adult/child rates and `KBS` schedules per night automatically and deactivating a departing sharer's `Scope 1 (Door)` and `Scope 2 (POS Charging)` permissions the moment they check out without disrupting remaining family members.
  * **Mid-Stay Meal-Plan / Concept Upgrade (`BB -> HB -> AI`):** Allows upgrading a guest's board concept for selected dates or the remainder of the stay (`e.g., Day 3 to Day 7`), automatically updating `FNB-01 / FNB-10` meal-plan entitlements and posting the pro-rata package upgrade charge.
  * **Embedded Drawers:** Automated Folio Routing Rule Editor (`routing Room+Tax to Window 1 [Agency/Company] and Extras to Window 2 [Guest]`), Inter-Department Traces (`feeding PMS-17`), and Cancellation/No-Show Penalty Processor.

### `PMS-02-DEP` — Advance Deposit Due-Date & `Logo REST API` Bank-Wire Sync Queue (`Drawer / Mode in PMS-02 / PMS-15`)
* **Purpose:** Tracks upcoming pre-arrival deposit milestones, triggers automated WhatsApp/SMS `Pay-by-Link` reminders at `T-48h` and `T-12h` before option expiry, and **pulls incoming reservation bank wire collections (`Cari Banka Havale / EFT Tahsilatları`) directly from `Logo REST API`** (`matching the Logo bank voucher description / PNR code to the guest's Advance Deposit ledger without requiring duplicate bank statement parsing inside Panoptesh`).

### `PMS-02-WL` — Waitlist, Option-Hold & Duplicate-Booking Resolver (`Drawer / Mode in PMS-02 / PMS-15`)
* **Purpose:** Prioritizes waitlisted inquiries (`auto-alerting agents the second a matching cancellation or allotment release occurs`) and detects cross-channel duplicate bookings (`same guest name + overlapping dates across Booking.com and Direct Call Center`).

---

## 4. Department 04: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets (`10 Screens`)

### `SLS-01` — B2B, Corporate & MICE Sales `CRM` Pipeline (`Workspace`)
* **Purpose:** Commercial account management and opportunity pipeline for the DOSM, B2B Managers, Corporate Sales, and MICE/Wedding Managers.
* **Key Functions:** Hierarchical Account cards (`Tour Operator HQ -> Regional Branches`, `Corporate Parent -> Subsidiaries`, `PCO Agencies`), contact activity timeline, site-inspection scheduler, Kanban RFP opportunity board (`Lead -> Proposal -> Tentative Block -> Contract Signed -> Lost with Mandatory Reason`), and annual production vs. target scorecards.

### `PMS-14A` — B2B Tour Operator Contract & Tariff Studio (`Workspace`)
* **Purpose:** Full-canvas contract builder replacing `ElektraWeb Acenta Kontrat` with complete support for Turkish & international tour operator rules.
* **Core Contract Rules Configured:**
  1. **Markets, Currencies & Season Grids:** Multi-currency tariffs (`EUR, USD, GBP, TRY`), nationality market restrictions, and seasonal period rate tables by room category and board basis.
  2. **Early Booking (`EB1 / EB2 / EB3`) Tiers:** Booking-window + stay-window discount tiers, with configurable **Anti-Name-Swap Cutoff Guard** (`Operational Policy Toggle: blocks or flags agency guest name changes after the EB cutoff date so agencies cannot hold dummy names to keep EB1 discounts`).
  3. **Long-Stay & Free-Pax Rules:** Rolling free nights (`7=6, 10=8, 14=12` applied to lowest-rate, first, or last nights) plus **Tour Driver / Guide (*Şoför / Rehber*) Free Accommodation Rules** and **Group Free-Pax (`e.g., 20 Paying Pax = +1 Free Pax, max 2 per bus`)**.

### `PMS-14B` — Tour Operator Allotment, Release Period & Pickup Monitor (`Drawer / Mode in PMS-14A`)
* **Purpose:** Manages guaranteed (`Committed`) vs. non-guaranteed (`Allotment with Release Days, e.g., T-14d / T-7d`) room blocks per tour operator, displaying daily sold vs. remaining allotment and auto-releasing unsold non-guaranteed inventory back to general sale at cutoff.

### `PMS-14C` — Early Booking (`EB`) Advance Cash Burn-Down Ledger (`Drawer / Mode in PMS-14A`)
* **Purpose:** Tracks pre-season cash/guarantee advances received from Tour Operators (`e.g., 500,000 EUR paid in January in exchange for a 30% deduction per realized stay Invoice`).
* **Logic:** Automatically calculates the per-voucher `EB Advance Offset` (`Mahsup`) vs. remaining collectible net cash on every stay in `FIN-12A`, alerting Finance when the advance pool reaches `85%` and `100%` depletion.

### `PMS-14-SPO` — Special Promotion Offer (`SPO`), Stop-Sale & Release Broadcaster (`Drawer / Mode in PMS-14A`)
* **Purpose:** Creates tactical date-bounded `SPO` promotions (`% discount, flat rate reduction, free child upgrade, or free board upgrade`) with explicit **Combinability Rules Matrix** (`Combinable with EB? Combinable with 7=6?`) and broadcasts 1-click **Stop-Sale / Open-Sale** notices across `PMS-11`, `WEB-02`, and agency distribution lists.

### `PMS-14-CORP` — Corporate Negotiated Rates (`LRA/NLRA`) & Production Tracker (`Drawer / Mode in SLS-01`)
* **Purpose:** Configures company negotiated rates (`Last Room Availability [LRA]` vs. `Non-Last Room Availability [NLRA]`), dynamic `% off BAR` tiers, corporate City Ledger credit limits, and room-night volume review alerts.

### `PMS-08` — Group Block, Rooming List & Master Folio Routing Workbench (`Workspace`)
* **Purpose:** High-density spreadsheet workbench for MICE groups, tour series, sports teams, and medical congresses.
* **Key Functions:**
  * **Bulk Rooming List Import (`Excel / PCO Portal WEB-03`):** Validates guest names, birthdates, sharer pairings, and arrival/departure dates in bulk; auto-assigns contiguous floors/blocks on `PMS-01` and pre-queues batch wristband/key encoding (`PMS-04`).
  * **Virtual `PM` Group Master Folio & Standard Routing Templates:** Creates a Group Master (`PM`) folio and applies standard `PMS-05` **Folio Routing Templates**—including the **Congress Sponsor vs. Companion Split Template** (`automatically routing the Single-Occupancy base room rate + DDR package to the Sponsor/Master Folio while isolating any Double-Occupancy companion supplement and personal extras onto the attendee's personal folio window`).
  * **Driver / Guide & `20+1` Free-Pax Allocator:** Automatically applies contracted free driver/guide rooms and `20+1` group free-pax credits across the group block.

### `PMS-13A` — MICE Function Space Diary & Day-Delegate (`DDR`) Quote Studio (`Workspace`)
* **Purpose:** Visual Gantt scheduler for convention halls, divisible ballrooms, boardrooms, and outdoor wedding lawns.
* **Core Logic:**
  * **Divisible Ballroom `DAG` (`Grand Ballroom = Hall A + Hall B + Hall C`):** Enforces mutual exclusion identical to Lock-Off suites, plus mandatory **Setup Buffer** (`e.g., 120m to convert Classroom -> Gala Banquet`) and **Teardown Buffer** tails.
  * **Day-Delegate Rate (`DDR`) Calculator:** Builds per-person conference quotes (`Hall Rental + Morning/Afternoon Coffee Breaks + Working Lunch Buffet + AV Package`) with instant margin preview.

### `PMS-13B` — Banquet Event Order (`BEO`) Studio & Live Redline Broadcaster (`Workspace`)
* **Purpose:** Composes the master `BEO` contract and operational run-sheet for Kitchen, Banquet Service, AV, and Housekeeping.
* **Live Redline Diff Broadcaster:** Any modification made after a `BEO` is published (`e.g., Guaranteed covers increased from 220 -> 250 at T-4h, or Main Course changed for 12 Vegetarian guests`) highlights in flashing **Redline Diff Badges** on Kitchen KDS (`FNB-02`), Production Planner (`WMS-10`), and Banquet Captain tablets (`SLS-02`) requiring acknowledgment.

### `SLS-02` — Banquet Floor Operations, Casual Staffing & Banquet Check (`Drawer / Mode in PMS-13B`)
* **Purpose:** Tablet execution mode for the Banquet Manager and Banquet Captain during the event.
* **Key Functions:** Setup verification checklist, casual/extra waiter shift assignment (`syncs to HR-02`), **Guaranteed vs. Actual Plate/Cover Counter** (`billing the higher of Guaranteed vs. Actual covers`), beverage consumption tracker, and digital organizer signature on the **Banquet Check** (`posting immediately to the Group Master PM Folio in PMS-05`).

---

## 5. Department 05: Front Office, Reception, Cashiering & Night Audit (`13 Screens`)

### `PMS-01` — Interactive Hybrid & Lock-Off Tape Chart (`Room Rack`) (`Workspace`)
* **Purpose & Users:** The central visual command canvas for Receptionists, Shift Leaders, FOM, Duty Managers, and Night Managers.
* **UI Layout & Key Features:**
  1. **Left Hierarchical Room Column:** Grouped by `Building -> Floor -> Unit`, displaying composite Lock-Off `Parent` rows immediately above their indented `Child A / Child B` rows, with live Housekeeping status pills (`VD, VC, VI, OD, OC, OOO, OOS`), connecting-door lock icon, and *Devremülk* deeded/Rental-Pool badge.
  2. **Center Interactive Timeline Canvas (`7 / 14 / 30-Day Zoom`):**
     * Color-coded reservation bars (`Confirmed, Checked-In, Due-Out, Day-Use [Günübirlik], Devremülk Owner Stay, VIP, Back-to-Back Turnover`) with grey shaded Lock-Off exclusion bars on blocked parent/child rows.
     * Drag-and-drop room assignment with automatic category/accessibility/floor validation.
  3. **Top `SLEEP / SKIP` Discrepancy Alert Bar:** Highlights any mismatch between Front Office status and Housekeeping physical inspection (`OPS-01`) for immediate Duty Manager resolution.
  4. **Integrated 4-Step Mid-Stay Room Move & Upsell Drawer:**
     * Step 1: Select target room & choose **`Paid Upsell`** (`posts daily upsell supplement to Folio + credits receptionist incentive to HR-07`) vs. **`Complimentary Upgrade`** (`requires Reason Code + Policy-Toggled Supervisor PIN`).
     * Step 2: Re-encode keys/wristbands (`PMS-04`).
     * Step 3: Auto-dispatch Bellboy luggage transfer (`OPS-03A`).
     * Step 4: Mark vacated room `VACANT_DIRTY` in `OPS-01` and update `KBS` room number notice.

### `PMS-03` — Express Family, Staggered-Sharer & Day-Use (*Günübirlik*) Check-In Console (`Workspace`)
* **Purpose:** High-speed reception check-in screen built to clear a family of 4–6 in under 60 seconds during peak resort arrival waves.
* **UI Layout & Operational Rules:**
  1. **Single-Grid Family & Sharer Roster:** Displays all adults, children, staggered sharers, and **Day-Use (*Günübirlik*)** guests on one unified table (`no pop-up modal per family member`).
  2. **Optical Passport / `TCKK` Scanner & Mobile OCR Feed:** Populates `TCKN / Passport #, Name, Birthdate, Nationality` in 1 second per ID card, with full keyboard fallback.
  3. **Policy-Toggled Child-Age Discrepancy Check (`Engine 7`):**
     * Compares scanned birthdate completed months ($M_{\text{child}}$) against booked child bracket.
     * Default Resort Policy (`WARNING_WITH_AUDIT_TASK`): **Does NOT block check-in or hold up the lobby queue.** Checks the family in immediately and creates a **Child Age Discrepancy Task** in Morning Income Audit (`PMS-10-IA`) and `PMS-14-INB` (to bill the Tour Operator or post a rate supplement according to contract rules). Can also be toggled to `STRICT_BLOCK` or `SUPERVISOR_PIN_OVERRIDE` in `EXEC-04C`.
  4. **Asynchronous `KBS` Outbox (`EGM Polis / Jandarma`):** Fires individual arrival `KBS` payloads per scanned occupant via the resilient background queue (`showing live Green/Amber status pills`) and supports individual early-sharer `KBS` exit when one family member departs early.

### `PMS-03-OUT` — Departure Console: Express, Mass & Group Check-Out (`Workspace`)
* **Purpose:** Streamlined departure workbench handling individual checkouts, 1-click group departures, and peak Sunday turnover waves.
* **Key Functions:**
  * **Smart Balance Filters:** `0.00 Express Ready`, `OTA VCC Pending Settlement`, `Open Personal Extras`, `Unreturned Rental Gear (GX-09) / Bathrobe (SPA-07) Alert`, and `Pending Residence Demirbaş Inspection (OPS-02, governed by Admin Policy Toggle)`.
  * **1-Click Batch Checkout & `KBS` Exit:** Settles zero-balance folios in bulk, deactivates room keys/wristbands, marks rooms `VACANT_DIRTY` in `OPS-01`, and dispatches `KBS` departure notices.

### `PMS-04` — Multi-Scope Wristband, Cashless Top-Up & `Kale Kilit` Key Encoder (`Drawer / Mode in PMS-01, PMS-03 & PMS-08`)
* **Purpose:** Encodes MIFARE `DESFire EV3` waterproof wristbands, **`Kale Kilit` (`Kale Hotel Lock Encoder SDK`) smart lock cards**, and optional BLE mobile keys (`APP-03`), binding each credential to the specific occupant's `stay_id` and `folio_window_id`.
* **`Kale Kilit` Offline (`Data-on-Card`) vs. Online Lock Architecture:**
  * Supports Narven's **`Kale` brand smart hotel locks and lock cards** (`plus adapter profiles for Assa Abloy VingCard, Salto, and Dormakaba`):
    * **Offline (`Data-on-Card`) `Kale` Locks:** Writes encrypted room number, Lock-Off connecting door authorization, valid check-in/out window, and key sequence counter directly onto the MIFARE sector via the USB/TCP `Kale` tabletop encoder (`plus automatic re-write whenever the guest taps an online thermal/lobby turnstile or wall-mounted card updater`).
    * **Online Networked Locks:** Pushes real-time door access activation and revocation directly to the door controller over the local LAN.
* **4 Independent Permission Scopes per Occupant:**
  1. **`Scope 1 — Physical Door & Turnstile Access`:** `Kale Kilit` room door(s), Lock-Off connecting doors, building entrances, and time/gender-scheduled thermal zones (`GX-04`).
  2. **`Scope 2 — Financial Mode (Post-Paid Room Charge vs. Pre-Paid Cashless Wallet)`:**
     * *Post-Paid Mode:* Sets per-person (`stay_id`) daily/stay POS spending cap (`e.g., Adults = Unlimited, Child = 500 TRY/day; adjustable live by parents in APP-03`).
     * *Pre-Paid Cashless Wallet Mode:* Allows Day-Pass visitors (*Günübirlik*), cash guests, or kids to **Top-Up (`Nakit / EFT-POS`)** a stored-value wallet balance (`recorded as an unearned 340/380 wallet liability until spent at an outlet`) directly onto their wristband, transfer balance to a replacement band if lost, and refund unused balance at exit (`PMS-06`). **Offline Forest Kiosk Pocket Guard:** If remote offline kiosks are enabled (`offline_kiosk_pocket_cap_try = 250 TRY`), `"Lost Band"` replacement places up to `250 TRY` into a 24-hour `OFFLINE_SYNC_ESCROW` hold until all disconnected kiosks sync their offline chip counters and receive the hotlist revocation.
  3. **`Scope 3 — Kids Club Guardian Custody`:** Encodes authorized pickup guardian link for `GX-02`.
  4. **`Scope 4 — Meal-Plan & Wellness Entitlement Tier`:** Encodes `BB / HB / FB / AI / Day-Pass / Owner` entitlement read by restaurant hosts (`FNB-10`) and spa reception (`SPA-01`).

### `PMS-05` — Configurable `N`-Window Split Folio & Routing Studio (`Workspace`)
* **Purpose:** Visual multi-window billing workbench for Front Office Cashiers, Receptionists, and Duty Managers.
* **UI Layout & Core Capabilities:**
  * **Strict `1 Folio Window = 1 Seller VKN` Invariant:** Every folio window (`W1..W8`) is bound to a single `seller_vkn_id` (`Hotel Operating VKN`, `Clinic/Medical VKN`, `Timeshare Developer VKN`, or `HOA Entity VKN`). Cross-VKN routing rules (`e.g., routing a Clinic VKN treatment from SPA-04 or an HOA utility charge from TS-09`) automatically target or spawn a dedicated window for that `seller_vkn_id`, and `PMS-05` hard-blocks dragging a posting into a window belonging to a different `seller_vkn_id` so every window produces a legally valid single-issuer `e-Fatura / e-Arşiv` (`or HOA Aidat Makbuzu`).
  * **Dynamic Purpose Templates (`2 to 8 Side-by-Side Windows`):**
    * *Resort Default (`4 Windows`):* `W1: Accommodation / Agency Voucher / VCC (Hotel VKN)`, `W2: Guest Personal Extras (Hotel VKN)`, `W3: Medical / Health Tourism Clinical Services (Clinic VKN, SPA-04)`, `W4: Sponsor / HOA Utility Sub-Meters (HOA/Hotel VKN, TS-09)`.
    * *Corporate / Congress Default (`4–8 Windows`):* `W1: Guest`, `W2: Company`, `W3: Travel Agency`, `W4: Group Master PM`, `W5..W8: Custom Split`.
  * **Drag-and-Drop Line Transfer & Proportional Split:** Drag individual or multi-selected postings (`within the same seller_vkn_id`) across windows, or split a charge by `%`, `Equal 1/N`, or `Exact Amount`.
  * **Post-Checkout `LATE_CHARGE` Queue:** Once a folio window is settled and its fiscal `e-Fatura / e-Arşiv` is issued, that window is permanently locked (`CLOSED_INVOICED`). Any late posting arriving after checkout (`e.g., minibar check from OPS-02 or unreturned rental gear from GX-09`) routes automatically to a separate **`LATE_CHARGE` Supplemental Window / Queue** for independent settlement or write-off approval (`EXEC-03`).
  * **Live Package Unbundling & Tax Inspector:** Shows guest-facing bundled price alongside internal USALI department & `KDV / Konaklama Vergisi` breakdown and live `e-Fatura / e-Arşiv` preview.

### `PMS-05-HIST` — Folio History, Invoice Reprint & Statutory Refund Drawer (`Drawer / Mode in PMS-05`)
* **Purpose:** Post-checkout invoice lookup and legally compliant Turkish fiscal cancellation/refund processor.
* **Statutory Turkish Refund Decision Tree (`Parameterized via EXEC-04C`):**
  1. **Same-Day Pre-Departure Clerical Cancellation (`B2C Consumer — business_date == today` or within `EXEC-04C` YMM-approved GİB `e-Arşiv` window prior to `e-Defter` Lock):** Executes Special Integrator `e-Arşiv İptal` (with mandatory guest notification & reason code) and voids/refunds payment, or issues a linked partial adjustment where only a single line item is refunded.
  2. **Post-Checkout / Post-Window `e-Arşiv` Refund (`B2C Consumer — VUK Art. 234`):** Blocks unilateral retroactive B2C invoice deletion after guest departure; automatically generates a statutory **Expense Voucher (`Gider Pusulası`)** for guest digital/wet signature and links it to the original `ETTN`.
  3. **Commercial `e-Fatura` (`B2B Agency / Corporate`):** Within 8 days (`Ticari e-Fatura`), triggers GİB `Red` workflow; after 8 days or for `Temel e-Fatura`, enters `AWAITING_BUYER_E_IADE` state and matches the buyer's incoming Return Invoice (`e-İade Faturası` from `FIN-02`) before releasing the credit/refund.

### `PMS-06` — Fiscal Cashiering, Split-Tender, Wristband Refund & `TCMB` FX Drawer (`Drawer / Mode in PMS-05 & PMS-03-OUT`)
* **Purpose:** Unified payment, foreign exchange, and fiscal document issuance drawer.
* **Core Capabilities:**
  * **Multi-Tender Settlement:** Combines `TCP/IP YN ÖKC / EFT-POS` (sending exact amount to the physical terminal and capturing `Bank Batch / Auth / RRN`), `TRY Cash`, `Foreign Currency Cash (EUR/USD/GBP/SAR)`, `OTA Virtual Credit Card (VCC)`, `3DS Pay-by-Link`, and `City Ledger (AR) Transfer` (`checking credit limit in FIN-05`).
  * **Daily `TCMB` FX Exchange Rate Board:** Automatically pulls the prior business day's **`15:30 TCMB` indicative/effective buying rates** (`applicable for all invoices and settlements on the current day, synced with FIN-01`), supports configurable hotel buying spread % for physical foreign-banknote exchange, and prints statutory currency exchange slips where licensed.
  * **Pre-Paid Wristband Unused Balance Refund (`with Chip Offline Counter Read`):** Reads the departing guest's or Day-Pass visitor's `DESFire EV3` wristband on the USB reader (`PMS-04`), deducts any unsynced offline forest-kiosk pocket spends recorded on the chip counter, displays the net refundable cashless balance, and executes instant cash or card refund while zeroing the `340/380` wristband wallet liability.
  * **Advance Deposit & Prior `ÖKC` Receipt Deduction (*Mahsup*):** Automatically references pre-arrival deposits (`PMS-02-DEP`, which remain unearned `340 Alınan Sipariş Avansları` liabilities until the stay service is rendered) and prior fiscal `ÖKC` receipts on the final `e-Fatura / e-Arşiv` (`marking the invoice as ÖKC Bilgi Fişli / Mahsuplu`) so revenue and `KDV` are never double-counted.

### `PMS-06-CLS` — Front Office Cashier Shift Open/Close, Float & Blind Drop (`Workspace`)
* **Purpose:** End-of-shift cashier balancing screen.
* **Key Functions:** Tracks opening house float (*Avans Kasa*), reconciles `EFT-POS` Z-batch totals by bank terminal, lists foreign currency banknotes collected, and executes a **Policy-Toggled Blind Physical Cash Drop** (`Cashier enters counted bills/coins by denomination without seeing expected system cash; variances above threshold require Shift Leader/Auditor reason code before dropping envelope to General Cashier FIN-12`).

### `PMS-07` — Mass Turnover Wave Controller (Peak Friday/Sunday Orchestrator) (`Workspace`)
* **Purpose:** Real-time war-room screen for peak changeover days when 300–500 *Devremülk* and hotel families check out in the morning and 300–500 new families arrive between `12:00` and `16:00`.
* **3-Stage Live Pipeline:**
  1. **`Column 1 — Due-Out Wave`:** Tracks remaining occupied due-outs by block (`Fri / Sat / Sun changeover blocks from TS-01`), auto-prioritizing early departures into `OPS-01`.
  2. **`Column 2 — Priority Turnover Cleaning & Demirbaş Queue`:** Live progress bar of `VACANT + DIRTY -> CLEANING -> INSPECTED` units, highlighting units where an arriving family is already waiting in the lobby (`Queue Room`).
  3. **`Column 3 — Waiting Arrivals (`Queue Rooms`) Auto-Activation (`Online vs. Offline Kale Kilit Support`)`:** When an arriving family checks in early (`PMS-03`), their wristbands work immediately at pools/restaurants while room door access stays `HELD_UNTIL_READY`. The second `OPS-02` marks the unit `VACANT + INSPECTED`, `PMS-07` **dispatches the Bellboy with their held luggage (`OPS-03A`), sends an automated WhatsApp/App `"Your Room #204 is Ready!"` message, and activates door access**:
     * *For Online Locks:* Pushes room door activation immediately over LAN.
     * *For Offline (`Data-on-Card`) `Kale Kilit` Locks:* Encodes the assigned room credentials onto the guest's card/wristband automatically the next time they tap any **online facility turnstile / wall-mounted `Kale` updater kiosk (`at Lobby, Elevator, or Thermal Entrance`)**, or via a 1-second tap at the Express Key Pickup reader.

### `PMS-10` — Zero-Downtime Online Night Audit & Rollover Workbench (`Workspace`)
* **Purpose:** Runs end-of-day business date rollover in under 90 seconds without freezing Front Desk, 24/7 Lobby Bars, or Night Spa terminals.
* **5-Step Guided Pipeline:**
  1. **Pre-Flight Readiness Check:** Lists unresolved Due-Outs, Pending Arrivals (`1-click No-Show / Wait / Extend`), and unclosed cashier shifts.
  2. **24/7 Outlet Cutoff Timestamp Partition & Dual-Date Stamp (`business_date` vs. `fiscal_document_timestamp`):** Slices open POS/Spa checks at exact rollover timestamp $T_{\text{rollover}}$ (`postings before cutoff belong to Business Date D; postings after belong to D+1` — zero terminal downtime). Every transaction records both the hotel **`business_date` ($D$)** for USALI nightly revenue reporting and the exact wall-clock **`fiscal_document_timestamp`** (`so a checkout or e-Arşiv invoice issued at 01:30 AM before Night Audit runs carries the true calendar date for GİB VUK compliance`).
  3. **Automated Room, Package Allowance & Breakage Run:** Posts nightly room rates, splits package allowances (`PMS-12-PKG`), sweeps expired daily allowances to breakage, and posts `KDV + Effective-Dated Konaklama Vergisi`.
  4. **Trial Balance Proof (`Debit == Credit`):** Verifies `Guest Ledger + City Ledger + Deposit Ledger` balance to the penny.
  5. **Rollover & Snapshot:** Advances Business Date to $D+1$, refreshes `EXEC-08` Offline Downtime Report Packs, and hands off the audit pack to `PMS-10-IA`.

### `PMS-10-IA` — Morning Income Audit & Revenue Protection Workbench (`Workspace`)
* **Purpose:** Morning verification cockpit for the Income Auditor (`Gelirler Kontrolörü`) before accounting vouchers are pushed to `Logo REST API`.
* **Key Functions:**
  * Reconciles PMS Night Audit revenue against all POS Z-reports (`FNB-12`) and Spa closures.
  * Displays the **Exception Audit Queue:** Every manual rate override, rebate, post-fire void, officer check (*İç Tüketim*), complimentary room, and **check-in Child-Age Discrepancy Task (`from PMS-03`)**.
  * **1-Click Sign-Off & `Logo REST API` Release:** Once verified, the Income Auditor clicks **`[Approve Daily Revenue & Push Journal to Logo]`** (`feeding FIN-01`).

### `PMS-16` — Digital Registration Card Pad & Queue-Room Manager (`Drawer / Mode in PMS-03`)
* **Purpose:** Customer-facing tablet mode capturing digital signature on the statutory Hotel Registration Card (*Konaklama Belgesi*), `KVKK` illumination notice, and `İYS` opt-in checkboxes, plus managing the live `Queue Room` waiting list.

### `PMS-17` — Wake-Up Calls, Guest Messages, Traces & Locator Console (`Workspace`)
* **Purpose:** Central operator board for scheduling automated PBX / Guest App wake-up calls (with unanswered call escalation to Front Desk/Security), managing inter-department reservation `Traces` (`date/time triggered tasks`), and viewing where an in-house guest last tapped their wristband (`Spa, Kids Club, Restaurant`) when family or emergency calls arrive.

---

## 6. Department 06: Concierge, Guest Relations (`CRM`), Bell Desk, Valet & Transport (`8 Screens`)

### `PMS-09` — Guest & Owner 360° Golden Profile, Blacklist & Merge Workbench (`Workspace`)
* **Purpose:** Master identity record unifying transient guests, *Devremülk* deed owners, Day-Pass visitors, and corporate travelers (`Engine 2`).
* **UI Layout & Key Capabilities:**
  1. **Left Identity & Compliance Summary:** Verified `TCKN / Passport`, contact channels, `KVKK` data-retention status, `İYS` marketing consent switches (`SMS / Email / WhatsApp`), VIP tier (`MKT-02`), and *Devremülk* deeded owner badge (`linking to TS-01 / TS-06`).
  2. **Center 360° History & Household Graph:** Visual family/household tree (`Spouse, Children with exact birthdates, Authorized Kids Club Pickup Guardians`), lifetime stay & spend metrics (`Rooms + F&B + Spa + Rentals`), room/pillow/temperature preferences, and past complaints (`GX-10`).
  3. **Right Safety, Medical & Blacklist Guard Panel:**
     * **Synced Severe Allergies & Dietary Flags:** Propagates instantly to `FNB-01`, `FNB-02`, `FNB-10`, `GX-02`, and `APP-06`.
     * **Mobility / Evacuation Assistance & Clinical Thermal Flags:** Propagates to `SEC-05` (Emergency Muster) and `SPA-01/02`.
     * **Policy-Toggled Do-Not-Rent / Blacklist Flag (*Kara Liste*):** Allows authorized managers to flag a profile as `BLACKLISTED / DO_NOT_RENT` or `WATCHLIST_VIP_CARE` with a **mandatory reason code and incident link (`SEC-01`)**. When a blacklisted profile attempts to book or check in (`PMS-02 / PMS-03 / PMS-14-INB`), Panoptesh triggers the configured Policy Toggle (`Strict Block` or `GM/FOM Override Required`).
  4. **Side-by-Side Fuzzy Duplicate Merge Drawer:** Compares suspected duplicate profiles and merges stay history, folios, loyalty points, and consents without data loss.

### `GX-01` — Unified Concierge & Omnichannel Guest Request Inbox (`Workspace`)
* **Purpose:** Single-screen messaging and task dispatch hub combining Guest App chats (`APP-01`), WhatsApp Business messages, in-room QR requests, and PBX operator calls.
* **Key Functions:** Auto-translates guest messages (`TR/EN/DE/RU/AR`), converts any chat request (`e.g., "Need 2 extra pillows and AC is noisy in Room 412"`) in 1 click into linked Housekeeping (`OPS-01`) and Engineering (`OPS-05`) work orders, and tracks **SLA Escalation Timers** (`e.g., 15m Warning -> 30m Duty Manager Alert`).

### `GX-10` — In-Stay Comfort Pulse, Service Recovery & Reputation Hub (`Workspace`)
* **Purpose:** Proactive Guest Relations (`GRM`) workbench designed to catch and resolve dissatisfaction *before* the guest checks out and posts a negative online review.
* **Key Functions:**
  * **Automated Day-1 In-Stay Pulse:** Sends a 1-tap comfort check via WhatsApp / `APP-01` 4 hours after check-in (`"How is your room and thermal check-in experience? 😍 / 😐 / 🙁"`). Any `😐 / 🙁` response immediately opens a **Priority Service Recovery Ticket** on the GRM's tablet.
  * **Service Recovery Comp/Apology Matrix:** Allows the GRM to log root cause, dispatch a recovery amenity (`GX-13`), or apply a policy-toggled recovery credit, tracking resolution before departure.
  * **Post-Stay Survey & Public Review Connector:** Aggregates post-stay surveys (`APP-08`) and external review links (`Google, Booking, TripAdvisor, Şikayetvar`) tied back to the exact rooms and staff shifts stayed.

### `GX-11` — Airport Transfer, Flight Tracker & Shuttle Scheduler (`Workspace`)
* **Purpose:** Manages private VIP airport transfers, group tour buses, and scheduled resort shuttle timetables.
* **Key Functions:** Live flight number delay tracker (`auto-adjusting driver pickup time if flight TK-1234 is delayed`), vehicle/chauffeur assignment (`linked to OPS-05-FLT`), automatic transfer charge posting to `PMS-05`, and driver mobile manifest.

### `GX-12` — Lost & Found Chain-of-Custody & Shipping Register (`Drawer / Mode in GX-01`)
* **Purpose:** End-to-end custody ledger for items found in rooms (`OPS-02`), spa lockers (`SPA-07`), or restaurants.
* **Key Functions:** Mandatory photo capture at intake, storage bin barcode tag, automated guest match lookup (`who occupied Room 305 prior to discovery`), guest claim signature or courier shipping tracker, and statutory unclaimed-item disposal/donation log after retention period.

### `GX-13` — VIP, Honeymoon, Birthday & Amenity Setup Order Board (`Drawer / Mode in GX-01`)
* **Purpose:** Cross-departmental orchestration board for VIP welcomes, honeymoons, birthdays, and repeat-owner greetings.
* **Key Functions:** Automatically detects in-stay birthdays/anniversaries from `PMS-09` and spawns synchronized sub-tasks: **`[1. Pastry Kitchen (FNB-02): Prepare Celebration Cake]`** + **`[2. Housekeeping (OPS-02): Bed/Room Decoration]`** + **`[3. Room Service (FNB-09): Deliver Fruit/Wine Setup 1 hour before arrival]`**.

### `OPS-03A` — Bell Desk & Luggage Custody Auto-Dispatch Console (`Workspace`)
* **Purpose:** Mobile PWA and Bell Desk screen managing arrival, room-move, and departure baggage custody.
* **4-Stage Barcode Custody Flow:**
  1. **`CURB_TAGGED_HOLDING`:** Bellboy scans bag tags at the lobby entrance and records storage rack slot (`e.g., Rack B-4`) for early arrivals waiting for their room.
  2. **`AUTO_DISPATCHED_ON_ROOM_READY`:** The instant Housekeeping marks the assigned room `VACANT_INSPECTED` (`OPS-02 / PMS-07`), the Bellboy's mobile device chimes with **`Deliver 4 Bags from Rack B-4 -> Room 204`**.
  3. **`IN_TRANSIT` $\rightarrow$ `DELIVERED_IN_ROOM`:** Bellboy scans the room door tag or takes a placement photo to close the loop.
  4. **`DEPARTURE_PICKUP & STORAGE`:** Schedules checkout luggage collection from the room and holds bags at the Bell Desk until the family's car (`OPS-03B`) or transfer (`GX-11`) is at the curb.

### `OPS-03B` — Valet Parking, Vehicle Walk-Around Photo & Key-Safe Console (`Workspace`)
* **Purpose:** Protects the resort against false vehicle damage claims and eliminates lobby car-retrieval queues.
* **Key Functions:**
  * **Arrival Walk-Around Photo & Plate Link:** Scans license plate (`linked to Main Gate SEC-03 and Guest Profile PMS-09`), captures 4-angle walk-around photos marking any pre-existing scratches/dents, and assigns a physical **Parking Zone/Bay** and **Key-Safe Hook Number**.
  * **EV Charging Bay Tracker:** Tracks electric vehicles plugged into resort EV chargers and posts charging `kWh` / session fees to the guest folio.
  * **1-Tap Guest App Retrieval (`[Summon My Car]` from `APP-01`):** When a guest taps `Summon My Car` in the app or at the Cashier desk (`PMS-06`), the Valet Runner's mobile device receives a live countdown ticket (`Vehicle Plate -> Key Hook #14 -> Bay C-12 -> Deliver to Main Porch in 7 mins`).

---

## 7. Step 3A Verification Summary
* **Total Screens Specified in Step 3A:** **47 / 47 Screens** (`Dept 02: 10`, `Dept 03: 6`, `Dept 04: 10`, `Dept 05: 13`, `Dept 06: 8`).
* **Next File in Sequence:** [`STEP_3B_TIMESHARE_DEVREMULK_HOA.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3B_TIMESHARE_DEVREMULK_HOA.md) (Deeded Timeshare / *Devremülk*, *Dönem Takvimi*, `TKHK` 14-Day Cooling-Off, *Nama Yazılı Senet* Vault, Rental Pool & *Aidat Mahsup*, and `634 KMK` HOA).
