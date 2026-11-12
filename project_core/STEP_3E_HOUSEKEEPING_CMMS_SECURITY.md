# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3E: Detailed Functional, Workflow & Screen Specification — Housekeeping (`HK`), *Demirbaş* Audits, Industrial Laundry, Technical Services (`CMMS`), Utilities, Security, Gate & Infirmary (`Depts 07, 08 & 19`)

> **Scope of Step 3E (`22 Cataloged Screens across 3 Resort Operations, Engineering & Safety Departments`):**
> * **Department 07:** Housekeeping (`HK`), Room Inventory (*Demirbaş*), Public Areas & Industrial Laundry (`7 Screens: 3 Workspaces + 4 Drawers/Modes`)
> * **Department 08:** Technical Services (`CMMS`), Engineering, Utilities & Grounds (`8 Screens: 4 Workspaces + 4 Drawers/Modes`)
> * **Department 19:** Security, Life Safety, Gate Control & Resort Infirmary (*Güvenlik & Revir*) (`7 Screens: 4 Workspaces + 3 Drawers/Modes`)

---

## 1. Cross-Cluster Operational Rules & Inter-Department Handshakes

### 1.1 Route-Stable Effort-Credit Housekeeping Dispatch (`OPS-01`)
In a multi-block resort combining compact hotel rooms (`28 m²`), `2+1` *Devremülk* apartments (`95 m²`), and `3+1` forest villas (`180 m²`), assigning attendants a flat "14 rooms per shift" is operationally broken.
1. **Weighted Effort-Credit Normalization:** Every unit category (`PMS-01-CFG`) and service type carries a weighted effort-credit score $c(u, \text{type})$:
   * `Hotel Standard Stayover = 0.5 cr` | `Hotel Standard Departure = 1.0 cr`
   * `1+1 Residence Departure = 1.8 cr` | `2+1 Residence Departure = 2.6 cr` | `3+1 Forest Villa Departure = 4.0 cr`
   * `Lock-Off Split / Combine Re-Setup = +0.5 cr`
2. **Route-Stable Priority Queue (`Current + Next 1 Room` Lock) & `HR-01` Shift-Window Guard:**
   * Each attendant's shift is balanced to a target credit cap (`e.g., 14.0 credits/shift`) grouped strictly within the same building/floor section to minimize cart-pushing transit time, and **constrained by the attendant's live `HR-01 / HR-02` shift end-time and mandatory `Law 4857 Art. 68` meal/rest break window** (`never assigning a 4.0-credit villa departure at 14:30 to an attendant whose shift ends at 15:00`).
   * When Front Office (`PMS-07`) triggers a priority queue-room bump for a waiting arrival, `OPS-01` **never interrupts the attendant's `CURRENT_IN_PROGRESS` room or their `NEXT_1_LOCKED` room**; it inserts the priority unit at position `#3` (or dispatches a floating Turnaround Runner), preventing corridor thrashing.

### 1.2 Orthogonal `CMMS <-> Housekeeping <-> Front Office` State Handshake
1. **Fault Discovery $\rightarrow$ `OOO / OOS` Hold with High-Occupancy Buffer Guard:** When a Room Attendant (`OPS-02`) or Guest (`GX-01`) reports a room defect (`e.g., leaking shower valve in Unit B-204`), the Shift Maintenance Supervisor (`OPS-05`) classifies it as:
   * `IN_PLACE_REPAIR` (minor fix; room status unchanged),
   * `OOS (Out of Service)` (temporary same-day hold; permitted without deducting channel inventory only while `CategorySellable - Count(OOS) >= OverbookingBuffer`, otherwise prompted as `OOO`), or
   * `OOO (Out of Order)` (multi-day major repair; deducts sellable inventory across `PMS-01 / PMS-11`).
2. **Occupancy-Preserving Post-Repair Housekeeping Sanitization Interlock:**
   * Closing an engineering work order in `OPS-05` **never** sets a room directly to `INSPECTED` (because maintenance work leaves dust/footprints), and **never** alters the Front Office occupancy axis (`fo_occupancy_status`):
     * If `fo_occupancy_status == OCCUPIED` (`in-house guest room repair`): transitions `hk_condition_status` to **`OCCUPIED + DIRTY (Post-Engineering Touch-Up Clean)`** and dispatches a priority `15-minute Touch-Up Sanitization Task` in `OPS-01 / OPS-02`.
     * If `fo_occupancy_status == VACANT` (`vacant/OOO room repair`): transitions `hk_condition_status` to **`VACANT + DIRTY (Post-Engineering Full Clean)`** and spawns a full turnover cleaning & supervisor inspection task in `OPS-01 / OPS-02`.

### 1.3 Offline LAN, `Kale Kilit` Smart Locks & Emergency Muster Resilience
* `OPS-01`, `OPS-02`, `OPS-05`, `SEC-03` (Main Gate), `SEC-04` (`Kale Kilit` Master Key & Access Audit), and `SEC-05` (Emergency Muster) run directly against the on-site **Panoptesh Facility Edge Server (`Active/Passive HA Pair, <2ms LAN`)** and queue offline mutations in browser `IndexedDB` when staff walk through basement plant rooms or forest villa dead zones.

---

## 2. Department 07: Housekeeping (`HK`), *Demirbaş* & Industrial Laundry (`7 Screens`)

### `OPS-01` — Housekeeping Supervisor Dispatch & Effort-Credit Gantt (`Workspace`)
* **Purpose & Users:** Live dispatch command board for the Executive Housekeeper, Assistant Executive Housekeeper, and Floor Supervisors.
* **UI Layout & Key Functions:**
  1. **Top Turnover Wave Progress Ribbon:** Live counters for `Total Departures`, `Remaining Due-Outs`, `Vacant Dirty`, `Cleaning In Progress`, `Vacant Clean (Awaiting Supervisor Inspection)`, `Vacant Inspected`, and `Waiting Queue-Room Arrivals (linked to PMS-07)`.
  2. **Center Attendant Effort-Credit Load Board:** Horizontal timeline/bar per Room Attendant and Houseman showing assigned rooms, accumulated effort credits (`e.g., 12.8 / 14.0 cr`), active room timer, and locked `Current + Next 1` pills.
  3. **Front Office vs. HK `SLEEP / SKIP` Discrepancy Resolver:**
     * If Front Office (`PMS-01`) shows a room as `VACANT` but the attendant marks it `PHYSICALLY_OCCUPIED` (**`SLEEP`**), or Front Office shows `OCCUPIED` but the attendant finds luggage gone and key on the table (**`SKIP`**), `OPS-01` flashes an immediate discrepancy alert on both `OPS-01` and `PMS-01` for Duty Manager & Floor Supervisor sign-off.

### `OPS-02` — Maid & Runner Mobile Room Execution App (`Workspace`)
* **Purpose:** Icon-first, multilingual smartphone PWA used by Room Attendants, Housemen, Minibar/Demirbaş Runners, and Floor Supervisors.
* **4-Tab Room Execution Card:**
  1. **`Tab 1 — Cleaning, Setup & Allergy/Baby Kit Verification`:**
     * Displays big visual badges for the next arriving family (`e.g., "2 Adults + 1 Child (4 yrs) + 1 Infant (8 mos) -> Place 1 Baby Crib + 1 Sofa Bed Setup"`).
     * **Severe Allergy Protocol Badge:** If the incoming guest has a severe feather/dust/chemical allergy (`PMS-09`), displays a red **`HYPOALLERGENIC PILLOW / DUVET PROTOCOL`** check that the Floor Supervisor must verify before marking `VACANT_INSPECTED`.
     * Includes `DND (Do Not Disturb)` timestamped door-photo button (`protecting attendants from "my room wasn't cleaned" complaints`).
  2. **`Tab 2 — Minibar Replenishment (Priced vs. All-Inclusive Mode)`:**
     * *Priced Mode:* Attendant taps consumed items (`posting immediately to Guest Folio Window 2 in PMS-05 and depleting the Floor Pantry Depot in WMS-04`).
     * *All-Inclusive Complimentary Mode:* Attendant logs replenished quantities at `0.00` guest charge (`depleting WMS-04 into FNB-13 AI Cost-Per-Guest`).
  3. **`Tab 3 — Policy-Toggled Residence Demirbaş (Fixture) Checkout Audit`:**
     * Governed by `EXEC-04C` Admin Policy Toggle (`e.g., Mandatory on Devremülk & Residence Villa checkouts; Disabled or 10% Random Sample on standard transient hotel rooms`).
     * Displays the unit's visual *Demirbaş* checklist (`Small Appliances, Cutlery/Cookware Count, TV/Remotes, Hairdryer, Balcony Furniture, Bathrobes`). If an item is missing or broken, the inspector snaps a photo and routes a **Damage / Missing Item Claim** to Front Office (`PMS-03-OUT`) / Owner Services (`TS-06`) according to property policy.
  4. **`Tab 4 — 1-Tap Engineering Fault Report (feeds OPS-05)`:**
     * Visual icon grid (`AC/Heating, Plumbing, Electrical, TV/Wi-Fi, Door Lock, Furniture`) + camera photo capture creating an instant `OPS-05` ticket tied to the room.

### `OPS-04` — Industrial Laundry, Par-Level & Linen Lifespan Tracker (`Workspace`)
* **Purpose:** Controls on-premise industrial washing/ironing operations as well as outsourced commercial laundry reconciliations.
* **Key Functions:**
  * **Soiled-to-Clean Weight & Piece Pipeline:** Logs soiled linen cart weights/counts collected by block (`Sheets, Duvet Covers, Pillowcases, Bath Towels, Thermal Pool Towels, Bathrobes, F&B Tablecloths`), washer/extractor cycle programs, clean output deliveries to Floor Pantries (`3-Par / 4-Par tracking`), and tailor mend (`Terzi`) vs. rag discard write-offs (`WMS-09A`).
  * **Outsourced Laundry Reconciliation:** For items sent to an external laundry plant, tracks `Outbound Soiled Delivery Note Weight/Count` vs. `Inbound Clean Return` to prevent vendor short-returns before `WMS-03` invoice approval.

### `OPS-06` — Guest Laundry, Pressing & Valet Dry-Cleaning Console (`Drawer / Mode in OPS-04`)
* **Purpose:** Manages chargeable in-house guest laundry, pressing, and dry-cleaning orders.
* **Key Functions:** Itemized garment entry (`Shirt, Suit, Evening Dress, Child Garment`), service tier (`Standard Next-Day vs. 4-Hour Express +50% Surcharge`), heat-seal / barcode garment tag printer, automatic charge posting to `PMS-05` Guest Folio, and room delivery confirmation (`OPS-02`).

### `OPS-07` — Deep-Clean Rotation, Mattress-Turn & Turndown Planner (`Drawer / Mode in OPS-01`)
* **Purpose:** Schedules periodic preventive housekeeping across all rooms and *Devremülk* blocks.
* **Key Functions:**
  * Tracks quarterly/semi-annual room deep-cleaning tasks (`curtain washing, carpet/upholstery extraction, mattress flip/rotation, AC filter wash`).
  * Automatically binds comprehensive annual deep-clean checklists to **Timeshare Annual Maintenance Weeks (*Bakım Haftası* from `TS-01`)** and generates evening VIP/Villa Turndown routes.

### `OPS-08` — Guest Loan-Item & Baby Equipment Custody Tracker (`Drawer / Mode in OPS-01`)
* **Purpose:** Tracks barcoded loan items delivered to guest rooms (`Baby Cribs, Strollers, Bottle Warmers, Baby Bathtubs, Wheelchairs, Extra Heaters, Irons, Prayer Rugs, Power Adapters`).
* **Key Functions:** Logs delivery room and timestamp (`from GX-01 or PMS-03`), shows real-time available pool vs. in-use items, and automatically spawns a **Checkout Retrieval Task** for the Houseman when the room checks out (`PMS-03-OUT`).

### `OPS-09` — Housekeeping Sections, Effort-Credits & Checklist Configurator (`Drawer / Mode in OPS-01`)
* **Purpose:** Setup screen where the Executive Housekeeper defines building floor sections, per-category stayover/departure effort credits, room setup kit rules, and *Demirbaş* checklist templates (`bound to PMS-01-CFG`).

---

## 3. Department 08: Technical Services (`CMMS`), Engineering, Utilities & Grounds (`8 Screens`)

### `OPS-05` — Technical Services (`CMMS`) Work-Order, Asset & `OOO/OOS` Console (`Workspace`)
* **Purpose & Users:** Web dispatch board for the Chief Engineer / Shift Supervisor and mobile PWA for Maintenance Technicians (`HVAC, Plumbing, Electrical, Weak-Current/Locks, Carpentry`).
* **Core Capabilities:**
  1. **SLA-Prioritized Work-Order Kanban & Grid:** Triages tickets (`P1 Guest-In-Room Emergency [15m response SLA]`, `P2 Queue-Room Turnover Blocker`, `P3 Routine Vacant Room Fix`, `P4 Plant/Common Area`) and assigns to on-shift technicians by trade skill.
  2. **Asset QR History & Warranty Guard:** Scanning the QR plate on any boiler, chiller, kitchen oven, elevator, or room AC displays its full repair history, wiring/manual PDF, **Active Manufacturer Warranty Banner** (`preventing voiding vendor warranties`), and required spare parts.
  3. **Direct Spare-Part Drawdown (`WMS-04`) & `PMS-01` `OOO/OOS` Sync:** Technicians scan spare parts drawn from the Technical Store (`depleting WMS-04 and costing the asset/department`), toggle `OOS / OOO` room status (`with Reason Code`), and upon repair verification trigger the automatic post-repair Housekeeping cleaning task (`OPS-01`).

### `OPS-05-PM` — Preventive Maintenance (`PM`) & Statutory Inspection Calendar (`Workspace`)
* **Purpose:** 52-week preventive engineering planner and Turkish statutory inspection compliance tracker.
* **Key Functions:**
  * Generates recurring `PM` work orders by calendar interval (`Monthly, Quarterly, Annual, or TS-01 Maintenance Week`) or equipment runtime hours.
  * **Statutory Inspection Expiry Tracker (*Periyodik Muayene Takvimi*):** Tracks accredited inspection certificates and renewal deadlines for **Elevators (*Asansör Kırmızı/Mavi/Yeşil Etiket*)**, **Steam/Hot-Water Boilers & Pressure Vessels (*Basınçlı Kaplar*)**, **Electrical Grounding & Lightning Rods (*Topraklama & Paratoner*)**, **Fire Pumps & Suppression Hoods**, and **Generators**, alerting the Chief Engineer and `İSG` Specialist (`HR-05`) at `T-30d` and `T-7d`.

### `OPS-05-LEG` — Legionella, Geothermal & Thermal Water Safety Log (`Drawer / Mode in OPS-05-PM`)
* **Purpose:** Statutory Ministry of Health *Legionella pneumophila* prevention (*Lejyoner Hastalığı Kontrol Usul ve Esasları Hakkında Yönetmelik*) and geothermal/thermal loop monitoring register.
* **Loop-Specific Temperature & Disinfection Regimes:**
  1. **`Loop A — Domestic Sanitary Hot & Cold Water Loop`:** Logs daily domestic boiler storage (`>= 60°C`), hot-water return loop (`>= 55°C`), and domestic cold-water supply (`< 20°C`), plus periodic thermal shock (`70°C`) or biocide dosing records.
  2. **`Loop B — Natural Geothermal / Balneotherapy Mineral Supply Loop`:** Because natural thermal spring water arrives and is used at `38°C–44°C` without heavy chlorination that would precipitate therapeutic minerals, tracks **source wellhead temperature, plate heat-exchanger pasteurization logs, continuous flow-through turnover rate (`m³/h`), mechanical pipe/header biofilm descaling, and accredited laboratory *Legionella* culture results (`CFU/L`)**.
  * Generates weekly **Vacant Room Dead-Leg Flushing Tasks** (`for any room vacant > 7 days on PMS-01`) and quarterly shower-head descaling checklists.

### `OPS-05-NRG` — Energy, Water, Waste & Plant Telemetry Dashboard (`Workspace`)
* **Purpose:** Tracks daily utility consumption and environmental sustainability metrics for the Energy Manager, Chief Engineer, and ESG Officer (`supporting Türkiye Tourism Promotion and Development Agency [TGA] / GSTC Sustainable Tourism Certification`).
* **Key Functions:**
  * Records daily main-meter & block-level consumption of **Electricity (`kWh`), Natural Gas (`Sm³`), Geothermal Thermal Intake (`MWh / m³`), Domestic Cold Water (`m³`), and Sorted Waste (`kg` by Packaging, Glass, Organic, Hazardous Oil/Battery)**.
  * Automatically normalizes consumption against daily `PMS-01` occupancy to output **`kWh` and Liters Per Occupied Room (`POR`)** and Per Guest Night, while displaying optional BMS/plant alerts if connected on site.

### `OPS-05-PTW` — Permit-to-Work (`PTW`) & Subcontractor Safety Gate (`Drawer / Mode in OPS-05`)
* **Purpose:** Controls high-risk maintenance work performed by internal staff or external subcontractors.
* **Key Functions:** Issues time-bounded digital **Permits-to-Work (`Hot Work / Welding, Working at Height / Roof, Confined Space / Tank Entry, High-Voltage Lockout/Tagout [LOTO]`)**, verifies that external subcontractor personnel hold valid `SGK` & `İSG` safety certificates (`synced with HR-05`), and pushes active contractor entry authorization to the Main Gate (`SEC-03`).

### `OPS-05-FLT` — Resort Vehicle, Shuttle & Electric Buggy Fleet Maintenance (`Drawer / Mode in OPS-05`)
* **Purpose:** Manages the resort's internal fleet (`Electric Golf Buggies, Guest Shuttles, VIP Airport Vans, Security 4x4s, Tractors/Snowplows, Ambulances`).
* **Key Functions:** Driver daily pre-shift inspection checklist, battery charging / fuel log, mileage-triggered tire/brake servicing, and statutory vehicle inspection (*TÜVTÜRK Muayene*) & traffic insurance (*Kasko / Trafik Sigortası*) expiry alerts.

### `OPS-05-GRD` — Grounds, Forest, Irrigation & Pest-Control Planner (`Drawer / Mode in OPS-05-PM`)
* **Purpose:** Manages outdoor resort grounds, forest firebreaks, seasonal snow/leaf clearing, and statutory pest control.
* **Key Functions:** Campus zone landscaping schedule, winter pathway de-icing log, and **Interactive Campus Pest-Control Bait-Station Map** (`logging licensed pest-control vendor visits, rodent/insect station inspections, and Ministry-approved biocidal product MSDS sheets`).

### `TS-09` — Apartment & Retail Utility Sub-Meter Billing Console (`Workspace — Shared with Dept 15`)
* **Purpose:** Captures check-in vs. check-out heating, electricity, and water sub-meter indices (`via automated M-Bus import or mobile photo-verified manual entry`) and calculates `EPDK`-compliant **Cost-Reflection (*Birebir Gider Yansıtma*)** or `KMK Art. 20` common plant expense recoveries routed to the matching `seller_vkn_id` Folio Window (`PMS-05`) or Commercial Retail Tenant Invoice (`FIN-17`). *(Full workflow detailed in Step 3B Section 3).*

---

## 4. Department 19: Security, Life Safety, Gate Control & Resort Infirmary (`7 Screens`)

### `SEC-01` — Security Incident, Accident, Witness & Insurance Claim Register (`Workspace`)
* **Purpose & Users:** Legally defensible incident and investigation ledger for the Security Manager (*Law No. 5188*), Shift Supervisors, Duty Manager, and GM.
* **Core Capabilities:**
  * Structured intake for any security, safety, or property incident (`Guest Slip/Fall, Pool Incident, Adventure Park Injury, Vehicle Bump, Theft Report, Noise/Disturbance, Wildlife Sighting`).
  * Captures exact campus GPS/zone pin, involved profiles (`PMS-09` or staff `HR-10`), timestamped photos, signed witness statements, **CCTV Camera ID & Time-Range Bookmark** (`prompting IT/Security to archive the video clip before NVR overwrite`), linked Infirmary treatment record (`MED-01`), and insurance claim dossier status.

### `SEC-02` — NFC/QR Guard Tour & Night Patrol Checkpoint Console (`Drawer / Mode in SEC-01`)
* **Purpose:** Mobile guard patrol app and supervisor monitor ensuring 24/7 physical security coverage across large forest/villa campuses.
* **Key Functions:** Defines randomized or scheduled patrol routes across `30 to 100+` waterproof NFC/QR checkpoints (`Villa Blocks, Perimeter Fence Gates, Thermal Plant Rooms, Cash Offices, Kids Club Perimeter`). Guards tap each checkpoint on their mobile device (`works 100% offline`), log hazards (`e.g., broken pathway light -> 1-tap OPS-05 ticket`), and trigger a supervisor alert if a patrol checkpoint is missed by `> 15 minutes`.

### `SEC-03` — Main Gate Vehicle/ANPR, Visitor, Contractor & Supplier Access Console (`Workspace`)
* **Purpose:** Touch terminal and tablet at the Resort Main Perimeter Gate (`Nizamiye`).
* **4-Lane Access Verification Logic (`Running on Local Facility Edge Server`):**
  1. **`Arriving Hotel Guests & In-House Vehicles`:** Matches license plate (`from APP-02 pre-check-in, PMS-03, or OPS-03B Valet`) via ANPR camera or fast plate keypad entry; displays guest greeting name, VIP tier, and **1-click alerts Bell Desk (`OPS-03A`) that the family has entered the main gate**.
  2. **`Deeded Devremülk Owners & Day-Pass Visitors`:** Verifies active owner plate or Day-Use QR (`TS-06 / APP-04 / SPA-01`).
  3. **`External Visitors & Official Inspectors`:** Scans visitor ID (`logging entry/exit time with automatic KVKK retention purge timer`) and requires host confirmation.
  4. **`Subcontractors & Supplier Delivery Trucks`:** Checks active Contractor Work Permit (`OPS-05-PTW`) or Expected Purchase Order Delivery (`WMS-02`), logs truck license plate & cold-seal number, and directs the driver to the Receiving Dock.

### `SEC-04` — `Kale Kilit` Master-Key Custody & Staff Badge Access Audit (`Drawer / Mode in SEC-01`)
* **Purpose:** Eliminates untracked grand-master keycards and unrevoked ex-employee badges across both online turnstiles/readers and **`Kale Kilit` smart hotel locks**.
* **Key Functions:**
  * **Short-TTL Daily Shift Master Cards:** Staff and Housekeeping master cards (`Kale Kilit` MIFARE cards) are encoded with a **strict single-shift validity window (`e.g., 08:00–17:00 today only`)** requiring daily re-validation at the Security/HK key-cabinet reader, and logs every sign-out/sign-in of physical Emergency / Grand-Master Keys (`firing an immediate alarm if not returned at shift end in HR-02`).
  * **Instant Online + Offline `Kale Kilit` Exit Revocation Hook:** The second HR triggers an employee exit in `HR-08` (or a master card is reported lost), `SEC-04` immediately revokes the badge on all online turnstiles, POS terminals, and wall updaters, and — if the employee held an active offline `Kale Kilit` floor/master card — prompts Security to encode a **`Kale Kilit` Blacklist / Sequence-Bump Cancellation Card** for the affected floor section.

### `SEC-05` — Emergency Building Evacuation & Accessibility Muster Roster (`Workspace`)
* **Purpose:** Life-safety roll-call system for earthquakes, fires, or building evacuations (`accessible on mobile tablets and auto-cached every 15 minutes in the Offline Downtime Pack`).
* **Live Multi-Source Life-Safety Aggregation:**
  1. **Priority 1 — Guests Requiring Mobility or Evacuation Assistance:** Pulls every checked-in guest flagged in `PMS-09` or `PMS-01-CFG` with wheelchair use, visual/hearing impairment, elderly mobility assistance, or post-procedure clinical flags (`SPA-02`), sorted by `Building -> Floor -> Room Number` so rescue teams reach them first.
  2. **Priority 2 — Active Kids Club Custody Roster (`from GX-02`):** Lists every child currently signed into the Mini Club so parents and security know which children are safely mustered with Kids Club educators.
  3. **Priority 3 — Building-by-Building Guest & On-Shift Staff Roll Call:** Combines `PMS-01` checked-in occupants and `HR-02` clocked-in staff (`plus last wristband tap zone`), allowing Muster Marshals at Assembly Points `A / B / C` to tap occupants **`[SAFE / ACCOUNTED FOR]`** in real time across synchronized tablets.

### `SEC-06` — Guest Safe-Deposit Box Custody Register (`Drawer / Mode in PMS-01 & SEC-01`)
* **Purpose:** Manages front-office vault safe-deposit boxes (`for high-value jewelry/cash exceeding in-room electronic safe limits`).
* **Key Functions:** Assigns box number, records dual-key custody agreement, logs every vault access timestamp (`Guest + Duty Officer dual signature`), and places a mandatory **Safe-Box Key Return Gate** on `PMS-03-OUT` checkout.

### `MED-01` — Resort Infirmary (*Revir*) First-Aid, Doctor Visit & Ambulance Log (`Workspace`)
* **Purpose:** Operational medical log for the 24/7 Resort Infirmary Nurse and On-Call Doctor (*distinct from Dept 12's elective FTR & Balneotherapy Clinic*).
* **Key Functions:**
  * Logs acute guest and staff medical visits (`fever, allergic reaction, minor cut/burn, blood pressure check, thermal dizziness`), vitals, administered first-aid consumables (`depleting the Infirmary depot in WMS-04`), and chargeable in-room doctor visit fees (`routed to PMS-05 or Travel Insurance SPA-04B`).
  * **1-Click Safety, `HACCP` & Statutory Public-Health Cluster Escalation:** If an infirmary visit involves a physical accident, automatically links to `SEC-01` (and `HR-05` if a staff workplace accident requiring 3-business-day `SGK İş Kazası` notification). If $\ge 2$ guests report acute gastrointestinal symptoms within 24 hours or any suspected waterborne/respiratory cluster occurs, fires an immediate **Confidential Outbreak & Food/Water Safety Alert** to the GM (`EXEC-01B`), Chief Physician (`SPA-02`), and Food Safety Officer (`WMS-07`, locking the 72-hour *Şahit Numune* jars and generating the statutory **Provincial Health Directorate [*İl Sağlık Müdürlüğü*] Notification Checklist**).

---

## 5. Step 3E Verification Summary
* **Total Screens Specified in Step 3E:** **22 / 22 Screens** (`Dept 07: 7`, `Dept 08: 8`, `Dept 19: 7`).
* **Next File in Sequence:** [`STEP_3F_FINANCE_LOGO_HR_DIGITAL.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md) (Executive Governance, Operational Finance, Automated `Logo REST API` Bridge, Multi-VKN E-Documents, HR / *Puantaj* / Tourism *Denkleştirme* / *Lojman*, Guest & Owner Digital Channels, and Direct Commerce & Property IT).
