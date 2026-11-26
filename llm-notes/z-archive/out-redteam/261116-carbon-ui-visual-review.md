# PANOPTES HOSPITALITY ERP & RESORT OS — FORENSIC VISUAL & ARCHITECTURAL UI/UX AUDIT REPORT

**Audit Date:** 2026-11-16  
**Auditor Role:** Principal Enterprise Hospitality UI/UX Architect & Visual Design Auditor (Carbon Medium)  
**Benchmarks Applied:** ElektraWeb PMS (*Blokaj*, *Oda Rack*, *Folyo*, *Gece Sonu*), Oracle Hospitality OPERA Cloud, Micros Simphony Touch POS/KDS, Four Seasons / Aman Guest Digital Concierge  
**Scope Inspected:**
- **Visual Evidence:** All 33 high-resolution flagship PNG captures in `screenshots/01-flagship-screens/` (`01` through `33`) + catalogue captures across `screenshots/02-all-192-catalogue-screens/` (`001` through `192`).
- **Source Code Audited (Read-Only):**
  - `packages/ui/src/hospitality-design-system-css.ts` (2,244 lines)
  - `packages/ui/src/hospitality-client-runtime.ts` (1,172 lines)
  - `packages/ui/src/components/EnterpriseShell.tsx` (559 lines)
  - `apps/web-enterprise/src/portal-server.tsx` (4,439 lines)
  - `apps/web-enterprise/src/drawer-overlay-engine.tsx` (585 lines)
  - `apps/web-enterprise/src/live-workbench-hydrator.tsx` (1,544 lines)
  - `apps/web-enterprise/src/screens/*.tsx` (`PMSScreens.tsx`, `ExecutiveAndDeptScreens.tsx`, `FinanceAndStatutoryScreens.tsx`, `CommercialAndCrmScreens.tsx`, `MedicalAndRecreationScreens.tsx`, `EngineeringSecurityAndGovernanceScreens.tsx`, `Depts01To04CompleteScreens.tsx` .. `Depts17To20CompleteScreens.tsx`)
  - `apps/pos-kds-terminal/src/pos-kds-server.tsx` & `screens/PosAndKdsScreens.tsx`
  - `apps/staff-mobile-pwa/src/staff-pwa-server.tsx` & `screens/StaffMobileScreens.tsx`
  - `apps/guest-owner-superapp/src/guest-superapp-server.tsx` & `screens/GuestSuperAppScreens.tsx`

---

## EXECUTIVE VERDICT

**Overall Visual & Ergonomic Readiness Verdict: REJECTED FOR PRODUCTION (`3.1 / 10`) — SEVERE "AI RAINBOW PARADISE" SYNDROME, BROKEN CSS SELECTORS, AND TEST-HARNESS POLLUTION**

The stakeholder's verdict—*"The ones you just revised are too colourful and doesn't have any logic behind them in terms of consistency. We will also use navy blue and dark navy blue for base colors so it won't be such an ai rainbow colours paradise but a more reputable UI"*—is **100% accurate and understated**.

While the underlying domain engines (Multi-VKN isolation, 8-step Turkish Hospitality Tax Waterfall, Law 634 KMK governance, HLC offline sync) are architecturally sophisticated, **the presentation layer currently looks like an AI-generated neon cyberpunk dashboard stitched onto raw test-assertion dumps**:

1. **Zero Chromatic Discipline ("Skittles KPI Syndrome"):** Almost every screen cycles arbitrarily through **7 to 9 competing neon Tailwind hues** (`emerald`, `sky`, `indigo`, `purple`, `amber`, `teal`, `cyan`, `pink`, `rose`) across adjacent KPI cards, table cells, badges, and primary CTA buttons—completely detaching color from operational meaning. When every healthy metric glows in a different neon hue, genuine warnings and statutory breaches become invisible.
2. **Severe Unstyled HTML & Broken CSS Bugs Caught on Camera:** Multiple flagship screenshots expose missing CSS rules in `hospitality-design-system-css.ts`—resulting in **illegible white-on-white OS buttons** (`01-PMS-01-tape-chart.png`), **completely unstyled plain-text widget dumps** (`07-EXEC-01-god-view-wall.png`, `08-EXEC-02-bi-copilot.png`, `23-SPA-01-dept-hubs.png`), **jammed/concatenated text without spaces** (`30`–`33` Guest SuperApp, `26-POS-4101`), **contextual slide-over drawers pinned over the LEFT sidebar due to an `inset: 0` CSS collision** (`25-DRAWER-OVERLAY-PMS-DRW-01.png`, `022-PMS-12-RTE-WORKSPACE.jpg`), and **Turkish locale `text-transform: uppercase` corrupting English headers with dotted capital `İ`** (`ASSİGNED UNİT`, `ACTİVE ANAPHYLAXİS`, `EQUİTY`, `AUDİT STATUS`).
3. **Automated-Test-Driven UI Pollution:** Roughly 40% of above-the-fold real estate across 170+ enterprise screens (`09-EXEC-04C`, `14-RMS-01` through `24-EXEC-01A`, and `001`–`192` catalogue screens) is hijacked by a copy-pasted 9-color `Live Domain State & Telemetry Stream` debug dump showing unrelated hotel-wide entities (even printing literal `undefined | Channel: LOGO_REST_GL` on executive screens), while `:4103` Guest SuperApp leaks internal PostgreSQL 17 telemetry and other co-owners' deed records to hotel guests.

---

## 1. FORENSIC VISUAL CRITIQUE OF THE SCREENSHOTS ("AI Rainbow Paradise" & Inconsistency Diagnosis)

### 1.1 The "Skittles / Slot-Machine" Rainbow KPI & Telemetry Box Anti-Pattern
In an institutional hospitality ERP (ElektraWeb, OPERA Cloud, SAP FI), **all neutral and healthy numerical KPIs share one calm typographic color (crisp white/ivory on dark navy, or charcoal on light)**, while color is strictly rationed for **variance deltas** or **threshold violations**. Across Panoptes, the exact opposite was coded: every `grid-cols-4` or `grid-cols-5` KPI strip assigns a different Tailwind color family to each column purely for decoration:

| Screenshot | Rainbow Collision Observed on Screen | Root Source File & Cause | Why It Destroys Operational Logic |
| :--- | :--- | :--- | :--- |
| `24-DEPT-TEMPLATE-EXEC-01A.png` | 5 KPI boxes in a row: **Occupancy `84.2%`** (Emerald `#34d399`), **ADR `4850.00 TRY`** (Sky `#38bdf8`), **RevPAR `4083.70 TRY`** (Indigo `#818cf8`), **TRevPAR `7420.00 TRY`** (Purple `#c084fc`), **GOPPAR `3580.00 TRY`** (Teal `#2dd4bf`). | `Depts01To04CompleteScreens.tsx` | All 5 metrics beat budget and STLY, yet each wears a different neon color. Why is TRevPAR violet while ADR is cyan? Zero logic. |
| `12-FIN-01-multi-vkn-gib.png` | 4 KPI cards with 4 colored borders + colored titles: Card 1 Indigo border/label, Card 2 Emerald border/label/value, Card 3 **Purple border + `3 Envelopes Staged` in neon purple**, Card 4 **Amber border + `403,150,000.00 TRY` in neon amber**. Below it, inside each company card (`NARVEN TERMAL A.Ş.`), **Assets = Green, Liabilities = Amber, Equity = Sky Blue, Net Revenue = Purple**! | `FinanceAndStatutoryScreens.tsx:268-310` | In accounting UIs, coloring `403M TRY Consolidated Equity` in warning-amber and `Net Revenue` in purple makes healthy balance sheets look like warning alerts. |
| `160-HR-03A-WORKSPACE.jpg` | Bottom KPI row: `November 2026` (Sky Blue), `14,720 h / 186 h` (Emerald), **`164,200.00 TRY` Tip-Pool (Warning Amber)**, **`180,900.00 TRY` Advances & Garnishments (Error Rose/Red `#fb7185`)**. | `Depts17To20CompleteScreens.tsx` | Standard payroll deductions are rendered in alarm-crimson (`text-rose-400`), training HR clerks to ignore red numbers. |
| `09-EXEC-04C`, `14-RMS-01` .. `22-SEC-01` | Every screen embeds a 9-column counter strip (`CommercialLiveTelemetryStrip` / `EngineeringLiveTelemetryStrip`) coloring 9 adjacent numbers in **9 distinct hues**: `indigo-300`, `slate-100`, `emerald-300`, `amber-300`, `teal-300`, `cyan-300`, `purple-300`, `pink-300`, `rose-300`, followed by 12 log lines with purple, indigo, yellow, teal, cyan, and pink row IDs! | `CommercialAndCrmScreens.tsx:177-250`, `EngineeringSecurityAndGovernanceScreens.tsx:177-250` | Creates a chaotic neon matrix at the top of *every* department page. Worse: row 2 literally renders **`EVT-SUPERAPP-MWIWD30U-2  undefined | Channel: LOGO_REST_GL`** in bright purple on 10+ flagship screenshots! |
| `01-PMS-01-tape-chart.png` | Tape chart reservation bars are full-saturation pill gradients: Neon Emerald (`#059669→#10b981`), Neon Sky (`#0284c7→#38bdf8`), Electric Indigo (`#3730a3→#6366f1`), Blinding Orange (`#b45309→#f59e0b`), and Electric Violet (`#6d28d9→#8b5cf6`). | `hospitality-design-system-css.ts:964-988` | Looks like a consumer Gantt startup tool (Monday.com). High-luminance full-width bars cause severe eye fatigue during an 8-hour reception shift. |
| `29-STAFF-4102-valet-pool-plant.png` | 5 Pool Sensor cards: `1.45 ppm` (Emerald), `0.18 ppm` (Sky), `7.35` (Cyan), `740 mV` (Amber), `38.5 °C` (Rose/Red)—even though *all 5* have green/blue "Safe / Optimal / Thermal" pills underneath! | `StaffMobileScreens.tsx` | Coloring a compliant `38.5 °C` thermal pool reading in alarm-red (`text-rose-400`) directly contradicts the `Thermal (38–40 °C)` safe badge right below it! |

### 1.2 Primary CTA Button Chameleon Chaos (7 Different Primary Action Colors)
A reputable enterprise platform has **one** unmistakable primary action color across the entire suite so muscle memory is instantaneous. Across these screenshots, the primary CTA button mutates arbitrarily from screen to screen:
1. **Cyan-to-Royal Gradient (`#0284c7 → #2563eb` with `#38bdf8` neon border):** `PMS-03`, `PMS-05`, `PMS-10`, `FIN-04`, `RMS-01`, `HR-01`, `ENG-01`, `OPS-04`.
2. **Electric Indigo (`#4f46e5`):** `24-DEPT-TEMPLATE-EXEC-01A` (`Execute Dept 01 Governance RPC`, `Recalculate Flow-Through`), `060-GX-01`, `160-HR-03A`, `19-FNB-09` (`Post Retail Utility Chargeback`).
3. **Screaming Neon Purple / Magenta (`#9333ea`):** `15-MICE-01-banquet-mice.png` (`Publish BEO to Floor & Kitchen Tablets`) and `10-EXEC-08-report-studio.png` (`Manager Morning Flash` active tab alongside a Royal Blue `RPT-01` active family card!).
4. **Teal (`#0d9488`) + Sky (`#0284c7`) Mixed on the Same Page:** `021-PMS-12-WORKSPACE.jpg` uses Sky Blue for `Publish RMS Rate` in the middle card and Teal for `Apply Matrix Mutation` in the bottom card!
5. **Bright Emerald Green (`#059669 → #10b981`):** `11-EXEC-10` (`Approve Overnight Cutover`), `17-MED-01` (`Approve KDVK 13/l`), `22-SEC-01` (`Open Barrier Gate`), `26-POS-4101` (`Settle to Room Folio`), `30-SUPERAPP-4103` (`Book Slot`, `1-Click Express Checkout`).
6. **Blinding Amber / Orange (`#d97706 → #f59e0b` with dark text):** `18-REC-01` (`Verify Custodian Release`), `26-POS-4101` (`Fire Next Course`, `Fire Course 1/2`), `28-STAFF-4102` (`Call Inspector`), `30-SUPERAPP-4103` (`Unlock Room Door`), `160-HR-03A` (`Lock November Puantaj`).
7. **Crimson Fill (`#be123c`):** `20-ENG-01` (`Trigger Thermal Auto-Flush Cycle`).

### 1.3 Gradient Card Soup, Neon Accent Stripes & Consumer Glows
- **Mandatory 4px Cyan Left Stripes & 3px Top Stripes Everywhere:** `hospitality-design-system-css.ts:760` forces `border-left: 4px solid #38bdf8` onto *every* `.screen-header`; lines `1231` and `1950` force `border-top: 3px solid #38bdf8` onto *every* folio window, POS check card, KDS ticket card, turnover card, valet card, and pool card; line `1709` forces `border-top: 3px solid #f59e0b` onto *every* co-owner card and deed card. When every card on screen has a thick neon stripe, visual hierarchy flattens to zero.
- **Disco Radial Gradients & Gold Glow Shadows (`:4103` SuperApp):** `hospitality-design-system-css.ts:1514-1530` layers dual teal + orange radial gradients over `#0b1120` AND applies `box-shadow: 0 0 20px rgba(245, 158, 11, 0.25)` (`--shadow-glow-gold`) to `.superapp-hero` and `.key-icon`, creating an unmistakable "AI luxury prompt" aesthetic instead of quiet, high-net-worth hospitality restraint.

### 1.4 Juvenile Emoji Proliferation in Enterprise Headers, Tabs & Controls
Over **45 distinct color Unicode emojis** are hardcoded into enterprise navigation, buttons, and statutory banners:
- **Global Portal Shell (`portal-server.tsx:681-833`, `939`):** `⚡`, `🏢`, `🍽️`, `📱`, `✨`, `📅`, `🛎️`, `🧾`, `🌙`, `🛰️`, `🏛️`, `🔍`, `🛠️`. Every single item in the Suite Switcher and Quick-Launch Ribbon begins with a multicolor Apple Color Emoji!
- **Modals & Operational Controls:** `02-PMS-01-room-modal-open.png` (`🔑`, `🧹`, `💳`, `📂`), `04-PMS-03` (`📷`, `🏷️`), `05-PMS-05` (`🏛️`), `06-PMS-10` (`⚖️`), `07-EXEC-01` (`🛡️`), `20-ENG-01` (`🔒`, `♨️`), `21-OPS-04` (`🧺`), `22-SEC-01` (`🛑`), `26-POS-4101` (`🔥`, `🏨`, `📶`, `💳`, `🧾`), `28`–`29` Staff PWA (`🌿`, `🧹`, `🚗`, `🔧`, `👩‍💼`, `⏳`, `⚠️`, `🧪`), `30`–`33` SuperApp (`♨️`, `🏨`, `🗝️`, `📜`, `🌍`, `🗳️`, `🌡️`, `👥`, `🏛️`, `⚖️`).
- **Why This Fails Institutional Standards:** Multicolor OS emojis inject random yellow, red, orange, and blue cartoon pictograms into serious financial, medical, and statutory interfaces. Neither ElektraWeb, OPERA Cloud, nor Micros Simphony uses a single emoji in application chrome; all iconography must use 1.5px-stroke monochrome SVG icons (`currentColor`) or clean typographic badges.

### 1.5 Broken CSS, Unstyled Raw HTML & Locale Bugs Caught in the Screenshots
Visual inspection of the PNGs uncovered **six severe rendering defects** where TSX classes have no matching CSS or collide with global selectors:

1. **Illegible White-on-White Default OS Buttons (`01-PMS-01-tape-chart.png`):**
   - In `PMSScreens.tsx:530-542`, `.tape-kpi-strip`, `.kpi-pill`, `.tape-block-filters`, and `.filter-pill` have **zero CSS definitions** in `hospitality-design-system-css.ts`.
   - Because line `91` sets `button { color: inherit; }` (`#f8fafc` white) *without* resetting `background: transparent` or `border`, Chrome renders the 4 `<button class="filter-pill">` elements with the **native macOS/Chromium light-gray/white button background and `#f8fafc` white text**—producing **4 solid white illegible rectangles** directly above the Tape Chart! Meanwhile, the KPI text above them (`Total Units: 18 (512 Campus Cap)Occupied In-House: 3Due-In Arrivals: 3Inspected Ready: 7ADR: 4,850.00 TRY`) collapses into an unspaced run-on string.
2. **Contextual Slide-Over Drawer Pinned Over the LEFT Sidebar (`25-DRAWER-OVERLAY-PMS-DRW-01.png` & `022-PMS-12-RTE-WORKSPACE.jpg`):**
   - `hospitality-design-system-css.ts:2075` groups `.portal-contextual-drawer-overlay` with centered modals: `position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px;`.
   - `portal-server.tsx:1892` then defines `.portal-contextual-drawer-overlay { position: fixed; top: 48px; right: 0; width: 480px; ... }` **without setting `left: auto;`**. Because `inset: 0` already set `left: 0`, LTR CSS resolves the over-constrained `left: 0` + `right: 0` + `width: 480px` by **anchoring the drawer to `left: 0` on top of the Left Sidebar**! And because `justify-content: center` is inherited from line `2083`, `PMS-DRW-01` floats awkwardly in the vertical middle of a dark-black column!
   - Even worse, in `022-PMS-12-RTE-WORKSPACE.jpg`, opening drawer `PMS-12-RTE` renders the **entire full-page workspace template** both as the background page AND squeezed inside the 480px left-anchored overlay on top of itself!
3. **Completely Unstyled Plain-Text Widget Dumps (`07-EXEC-01-god-view-wall.png`, `08-EXEC-02-bi-copilot.png`, `23-SPA-01-dept-hubs.png`):**
   - **`07-EXEC-01-god-view-wall.png`:** Classes `.widgets-grid-18`, `.godview-widget-card`, `.widget-card-header`, `.time-machine-scrubber-bar`, and `.speed-pill` (`ExecutiveAndDeptScreens.tsx:138-183`) **do not exist** in `hospitality-design-system-css.ts`! All 18 telemetry widgets collapse into a single unstyled vertical text list (`W01Dept #2`, `MODE: LIVE2026-11-12T14:30:00.000Z`, `Playback Speed:1x5x10x60x`) with zero cards, zero borders, and zero grid columns.
   - **`08-EXEC-02-bi-copilot.png`:** Classes `.usali-waterfall-card`, `.three-margin-columns`, `.margin-column`, `.six-variances-bar`, `.maker-checker-card`, `.proposal-item-box`, and `.frontier-inspector-card` (`ExecutiveAndDeptScreens.tsx:318-470`) **do not exist** in CSS! The entire screen renders as raw unformatted text with smashed strings (`Material: -4,200.00 TRYYield: -2,100.00 TRYLabour: -3,500.00 TRY`, `VerifiedGate 2:`, `CleanGate 3:`) and an unstyled white `<input>` box at the bottom.
   - **`23-SPA-01-dept-hubs.png`:** Unstyled vertical dump with smashed inline spans (`11:30 - 12:00Guest: Dr. Erdem Çelik`, `201 (Cleaned)202 (Cleaned)203 (In Progress)`).
4. **Concatenated Text & Missing Layout Rules in `:4103` Guest SuperApp (`30`–`33`) and `:4101` POS (`26`):**
   - In `GuestSuperAppScreens.tsx:387-508`, classes `.hero-top-row`, `.hero-main-row`, `.hero-metrics-grid`, `.hero-metric-box`, `.superapp-tab-btn`, `.smart-keycard-visual`, and `.key-badges-row` have **no CSS rules** in `hospitality-design-system-css.ts` or `guest-superapp-server.tsx`. Adjacent `<span>` elements render inline with zero whitespace:
     - `ASSIGNED SUITE / VILLAThermal Suite 402Kale Kilit BLE v5.2 Active`
     - `LIVE FOLIO NET PAYABLE4050.00 TRY2% KV & 10% KDV Verified`
     - `Token: BLE-KALE-ThermalSuite402-62EF5256Door Lock: Armed & In Range (0.4m)`
     - `Unit: Thermal Suite 402Res: RES-88219-IREMBLE: BLE-KALE-402-SEED-9A1F`
     - `Owner: OWNER-AYDIN-01Gross: 70000.00 TRYStopaj (20%): -14000.00 TRY`
   - In `26-POS-4101-touch-workstation.png`, `.pos-live-check-card` metadata jams `[OUTLET_FNB_BAR_01]VKN_HOTEL_OPCO_01TRY` without spaces.
5. **Turkish `<html lang="tr">` Uppercase `İ` Corruption Across English Headers:**
   - `portal-server.tsx:1073` sets `<html lang="tr">` while the UI text is 90% English and CSS applies `text-transform: uppercase` to `th`, `.uppercase`, and section `h3`s. In Turkish casing rules, lowercase ASCII `i` uppercases to dotted **`İ` (`U+0130`)**, producing jarring broken English across `04`, `05`, `06`, `10`, `12`, `13`, `14`, `15`, `16`, `17`, `18`, `19`, `20`, `21`, `22`:
     - `USB-HID OPTİCAL MRZ / TURKİSH TCKK` (`04-PMS-03`)
     - `SEQUENTİAL ZERO-DOWNTİME PİPELİNE EXECUTİON` (`06-PMS-10`)
     - `CONSOLİDATED MULTİ-VKN REVENUE`, `EQUİTY`, `AUDİT STATUS`, `RECİPİENT TİTLE` (`12-FIN-01`)
     - `CRİTİCAL MEDİCAL ALERT: ACTİVE ANAPHYLAXİS & SEVERE EPİPEN ROSTER (2 CHİLDREN)` (`18-REC-01`)
6. **Inconsistent Border Radii, Padding & Typography Scales:**
   - Border radii oscillate randomly between `3px`, `4px`, `6px`, `8px`, `10px`, `12px`, `14px`, `16px`, and `9999px` (Tape Chart reservation bars use `9999px` stadium pills next to `10px` room cards; buttons mix `4px`, `6px`, `8px`, and `9999px`).
   - Font sizes use 11 competing steps (`9px`, `10px`, `10.5px`, `11px`, `11.5px`, `12px`, `12.5px`, `13px`, `13.5px`, `15px`, `17px`, `18px`), and KPI labels arbitrarily switch between `font-mono` (`FIN-01`) and `font-sans` (`EXEC-01A`).

---

## 2. OPERATIONAL & WORKFLOW LOGIC CRITIQUE (Why It Still Fails ElektraWeb / Amadeus Standards)

### 2.1 `:4100` Enterprise Portal Shell (`portal-server.tsx`)
1. **Six Stacked Horizontal Chrome Bars Consuming ~300px Before Row 1 of Data:**
   - **Row 1 (`50px`):** Brand + 4-App Suite Switcher (`Web Enterprise | POS & KDS | Staff Mobile | Guest SuperApp`) + 6 Quick-Launch Pills + Operator Pill. *Operational flaw:* Why does a Front Office or Accounting ERP workstation have top-level navigation tabs into a Guest Consumer Smartphone App (`Guest SuperApp`) and a Kitchen Line Display (`POS & KDS`)? Role-scoped enterprise shells never mix B2C guest views into B2E back-office chrome.
   - **Row 2 (`34px`):** Global `WAN ONLINE (SYNCHRONIZED)` strip—which hardcodes `Partition Duration: 42 min` and `Lease: 138 min remaining` (`portal-server.tsx:783-784`) even when `isWanPartitioned === false`! Displaying a 42-minute outage duration while simultaneously claiming `WAN ONLINE (SYNCHRONIZED)` destroys operator trust. Worse, `PMS-01` renders a *second* WAN banner 80px lower claiming `718m remaining`!
   - **Row 3 (`45px`):** Dedicated full-width Omnibox bar (`Search 192 screens...`). In OPERA Cloud and ElektraWeb, the `Cmd+K` command jumper sits inside the 48px top header bar (`width: 280px`), saving an entire vertical row.
   - **Row 4 (`32px`):** `HOTKEYS: F1..F12` strip—duplicating the exact same 6 screens (`TapeChart`, `CheckIn`, `Folio`, `NightAudit`, `GodView`) already linked 70px above in Row 1's Quick-Launch Ribbon! Right-hand pill shows `LIVE SSE BUS: RECONNECTING` on every screenshot.
   - **Row 5 (`28px`):** Breadcrumb strip (`WEB-ENTERPRISE / PMS-01`).
   - **Row 6 (`~100px`):** Verbose `.screen-header` box with redundant `Revision #8` and `Business Date` pills.
2. **Dual Developer / Debug Workbenches Bookending Every Screen:**
   - Almost every department screen renders `PrimaryLiveDomainGrid` / `CommercialLiveTelemetryStrip` **at the top** AND `Developer RPC Inspector, Context Drawers & Live State Workbench` (`portal-server.tsx:932-992`) **expanded by default (`data-workbench-state="expanded"`) at the bottom**. Developer RPC payload inspectors belong behind a `?debug=1` query flag or collapsed developer drawer—never in front of hotel receptionists, nurses, or accountants.

### 2.2 `:4100` Core PMS Workstations (`PMS-01`, `PMS-03`, `PMS-05`, `PMS-10` & Modals)
1. **`PMS-01` Lock-Off Tape Chart & Room Rack (`01-PMS-01-tape-chart.png`, `02-PMS-01-room-modal-open.png`):**
   - **Information Density Failure:** Each room row in `PMS-01` is `~92px` tall because the sticky unit cell stacks `#101Block A1` (missing space), full room type name, and `DUE_IN × INSPECTED` vertically with oversized padding. Only **8 rooms fit on a desktop screen**, whereas ElektraWeb *Blokaj* and OPERA *Room Diary* use **28px–32px compact rows** to display **24–30 rooms** above the fold, with coupled Lock-Off parent/child units (`101` + `102`) visually connected by an inline tree connector in column 1 rather than a separate card section hidden below the fold.
   - **Wasted Reservation Bar Text:** Every reservation bar repeats the 39-character instructional string `"1-Click Check-In / Folio / Room Control"` instead of displaying operational data: Pax (`2A 1C`), Board (`TERMAL FB+`), Balance (`4,050 TRY`), and Channel (`TUI` / `DIRECT` / `TAPU`).
   - **Room Action Modal Duplication (`02-PMS-01-room-modal-open.png`):** Contains two identical primary CTA buttons (`🔑 Check-In & Kale Kart Kodla` inside the grid AND `Check-In & Anahtar Kodla` in the footer), prints `(RES-NRV-ARRIVAL-01)` twice instead of the guest's real name, and omits Arrival/Departure dates, Rate Plan, Balance, and Special Requests.
2. **`PMS-03` Express `<45s` Check-In Console (`04-PMS-03-express-checkin.png`):**
   - **Not an Editable Form:** MRZ fields (`Document ID`, `Guest Name`, `Nationality`, `Birth Date`) are static `<span>` boxes rather than editable `<input>` controls for correcting OCR misreads or adding **Accompanying Room Occupants** (mandatory under Turkish Law 1774 KBS—every person sleeping in Room 204 must be transmitted to EGM/Jandarma, not only the lead guest!).
   - **Missing Payment & Reg-Card Gates:** No Credit Card Pre-Authorization / Deposit status, no Digital Registration Card signature trigger, and the bottom "Live Synchronized Arrivals & Active Stays" grid mixes `RESERVED` arrivals with `CHECKED_IN` in-house rooms without a search bar or a `Check-In` row button.
3. **`PMS-05` Multi-VKN 4-Window Split Folio (`05-PMS-05-4window-folio.png`):**
   - **Broken Mental Model:** In OPERA Cloud and ElektraWeb, a 4-Window Folio screen shows **one active guest stay** at the top, and the **4 Windows ARE the 4 itemized ledger columns**, each displaying its Seller VKN, individual charge lines, tax breakdown, window subtotal, and per-window `Settle / Issue e-Fatura` button.
   - In `05-PMS-05-4window-folio.png`, the 4 top Window cards contain **zero postings and zero balances**—they are static VKN description cards! Below them is a hotel-wide dump of multiple unrelated folios (`FOL-001`, `FOLIO-NRV-101`, `FOLIO-NRV-201`, plus malformed `Win # (): 0.00 TRY []` rows on `FOLIO-1001-W1`), followed by duplicated charge cards and a detached static waterfall table.
4. **`PMS-10` Night Audit (`06-PMS-10-night-audit.png`):**
   - **Contradictory Pipeline State:** Header reads `Open Folios: 3 | Completed Cycles: 0` with an active `Run Night Audit (13-Stage Pipeline)` button, yet all 13 stages below are already badged `COMPLETED` in green—including Stage 8 (`Rollover from 2026-11-12 to 2026-11-13 atomic swap complete`) while the header still says `Business Date: 2026-11-12`! Stages must reflect `PENDING` / `READY` / `RUNNING` / `BLOCKED` / `COMPLETED` accurately, preceded by a **Pre-Audit Pending Arrivals / Unclosed POS Checks Blocker Table**.

### 2.3 `:4100` Executive, Finance, Medical, Kids Club & 20-Department Screens (`07`–`24` & Catalogue `001`–`192`)
- **Safety-Critical Information Pushed Below Debug Telemetry (`18-REC-01-kids-club.png`, `20-ENG-01-cmms-utility-plant.png`):** On `REC-01` (Kids Club), a **300px hotel-wide telemetry dump** pushes `CRITICAL MEDICAL ALERT: ACTIVE ANAPHYLAXIS & SEVERE EPIPEN ROSTER` down to the bottom half of the viewport! On `ENG-01`, the same irrelevant Spa/Folio/POS telemetry sits above the `Legionella < 50°C Auto-Flush` safety alert!
- **Slide-Over Drawer Architecture (`25-DRAWER-OVERLAY`, `022-PMS-12-RTE`):** All 63 catalogued `DRAWER` screens currently render full workspace templates inside a broken left-aligned overlay (`portal-server.tsx:1023-1027` calls `resolveDedicatedScreenVNode`, which mounts the full department header, `PrimaryLiveDomainGrid`, and nested drawer links inside the drawer!). A contextual drawer in ElektraWeb/OPERA must be a **focused `480px–560px` right-hand form sheet** (`right: 0; left: auto; top: 0; height: 100vh`) containing *only* the entity summary header, focused form fields for that drawer's task, and sticky `Cancel / Save` footer actions.

### 2.4 `:4101` Touch POS & Course-Paced KDS (`26-POS-4101`, `27-KDS-4101`)
1. **Touch POS (`26-POS-4101-touch-workstation.png`):**
   - **Scrolling Desktop Page Instead of Fixed `100vh` Touch Terminal:** Placing `Floor Table Plan & Live Active Checks` as a huge horizontal card row *above* the menu grid forces vertical scrolling on 1024×768 POS touchscreens. Table selection belongs in a separate `Floor Plan` tab/modal or compact top selector, leaving **100% of the viewport** to a fixed 2-column split: **Left (62%) = Category Bar + High-Density 4×4 Touch PLU Grid + Course Bar**, **Right (38%) = Active Check Lines + Qty `+/-` / Seat / Void Keypad + Settlement Footer**.
   - **Visual Clutter Inside PLU Tiles:** Every PLU button renders two brightly colored pills (`COURSE 1` + `10% KDV`) and internal `PLU-101` SKU codes, crowding out dish names and touch targets. Waiters don't need KDV statutory percentages repeated on every pide button!
2. **Course-Paced KDS (`27-KDS-4101-expediter-wall.png`):**
   - **Two Redundant KDS Boards + Buffet Widget on One Screen:** Renders `Table 14 / Table 04 / Table CAB-02` at the top, then renders a *second* `Live KDS Tickets` grid (`#TKT-101`, `#TKT-102`) in the middle, plus `Open-Buffet Pan Depletion` at the bottom. Line cooks cannot parse two competing ticket queues! Merge into **one unified KDS Ticket Grid**, fix the hardcoded `SLA: 08:30` timer across all 3 SLA states, and color ONLY the ticket header bar by SLA (`Navy` = On-Time, `Amber` = >8m Warning, `Crimson` = >12m Breached).

### 2.5 `:4102` Staff Mobile PWA (`28-STAFF-4102`, `29-STAFF-4102`)
1. **Desktop Width & Duplicate Cards (`28-STAFF-4102-hk-turnover-minibar.png`):** Rendered in a `1400px` desktop container instead of a mobile/handheld viewport (`max-width: 540px` centered on desktop with sticky bottom thumb bar). Renders Room 304 and Room 305 twice on the same screen (once in "Assigned Villa & Suite Turnover Queue" and again in "Live Maid Room Turnovers" at the bottom with conflicting buttons).
2. **Cross-Department Role Mixing & Clipped Layout (`29-STAFF-4102-valet-pool-plant.png`):** Combines **Front-Door Bellboy/Valet Car Retrieval (`PMS-08`)** and **Engineering Thermal Pool Chemical Plant (`OPS-05`)** on one single page (`/valet` and `/pool-plant` both render `ValetAndPoolPlantScreen`!). Split them into separate role-pure views (`Valet Custody` vs. `Pool Plant Telemetry`), and fix the clipped `MOH COMPLIANT` badge and crushed 3-column sensor boxes inside `.pool-card`.

### 2.6 `:4103` Guest & Devremülk Co-Owner SuperApp (`30`–`33`)
1. **Double Navigation Bars & Non-Functional Route Differentiation:** Stacks two 5-item navigation bars within 100px of each other, AND routes `/owner-portal`, `/rci-exchange`, and `/general-assembly` (`32` and `33`) to the **exact same `OWNER_PORTAL` screen**—meaning clicking `Genel Kurul Voting` (`33-SUPERAPP-4103-general-assembly.png`) doesn't even open a dedicated General Assembly voting screen!
2. **Severe B2C Privacy & Abstraction Leak:** Exposes `LIVE POSTGRESQL + CROSS-APP BRIDGE ACTIVE`, `Tenant: default-tenant • Rev #2`, internal ERP catalogue codes (`APP-02`, `APP-03`, `APP-05`, `APP-06..08`), `GiST Zero-Overlap`, raw developer RPC forms, and a bottom `Live Workstation Telemetry` dump showing *other owners'* deeds (`OWNER-AYDIN-01`, `OWNER-NRV-301`) to a guest logged in as `Prof. Dr. İrem Çelik`! Remove 100% of ERP codes, DB telemetry, and cross-owner records from `:4103`.

---

## 3. REPUTABLE NAVY BLUE & DARK NAVY BLUE DESIGN SYSTEM SPECIFICATION

To eliminate the *"AI rainbow colours paradise"* permanently and establish an **institutional-grade, authoritative hospitality UI** on par with **Amadeus OPERA Cloud, ElektraWeb Pro, and Bloomberg/Swiss Institutional Terminals**, all 4 applications must standardize on the **Panoptes Maritime Navy Design System**.

### 3.1 Authoritative Navy Blue & Dark Navy Blue Color Token Palette

#### A. Base Canvas & Layered Navy Surface Hierarchy (Zero Pure-Black, Zero Gray Soup)
Depth is communicated through **five calibrated steps of true Navy & Dark Navy** plus crisp `1px` navy-steel hairlines—never via linear gradients or neon drop-shadows:

| CSS Variable | Hex Code | Role & Exact Usage | Replaces Current Token(s) |
| :--- | :--- | :--- | :--- |
| `--navy-950` | `#060d1a` | **Deepest Dark Navy Chrome:** Top app header (`44px`), left department explorer rail, sticky `<thead>` background, recessed `<input>`/`<select>` wells. | `#020617`, `#070b14`, `#090d16`, `bg-slate-950` |
| `--navy-900` | `#0a1628` | **Primary Dark Navy Canvas:** Main viewport background (`body`, `.portal-viewport`, POS/KDS/Staff canvas). Unmistakably deep maritime navy. | `#090d16`, `#0b1120`, radial gradient backgrounds |
| `--navy-850` | `#0f2038` | **Standard Navy Panel Surface:** Section containers, data table bodies, folio ledger panes, modal headers/footers. | `#0d1526`, `#0f172a`, `#111827`, `bg-slate-900` |
| `--navy-800` | `#152a47` | **Elevated Navy Card Surface:** All KPI cards, Room Rack unit cells, POS PLU touch tiles, KDS ticket bodies, Slide-Over Drawer surface. | Linear-gradient cards, `bg-indigo-950`, `bg-slate-800` |
| `--navy-750` | `#1c3558` | **Interactive Hover & Active Row Navy:** Table `tr:hover`, secondary button fill, active sidebar nav item, selected filter tab. | `bg-slate-700`, `bg-indigo-900/50`, `#111e38` |
| `--navy-700` | `#24426b` | **Pressed / Selected Control Surface:** Active toggle button, secondary button `:hover`. | `#334155`, `#475569` |

#### B. Structural Navy-Steel Borders (100% Uniform Across All Cards & KPIs)
| CSS Variable | Hex Code | Role & Exact Usage | Strict Rule |
| :--- | :--- | :--- | :--- |
| `--border-subtle` | `#182d4a` | Internal table row dividers (`td`), subtle card header dividers. | `1px solid` only. |
| `--border-default` | `#213b5e` | **Universal Card, KPI Box, Panel & Table Outer Border.** | **100% of KPI boxes and cards MUST use `--border-default`.** Colored card borders (`border-purple-*`, `border-emerald-*`, `border-amber-*`, `border-indigo-*`) and `4px` neon stripes are **FORBIDDEN**. |
| `--border-strong` | `#2e4f7a` | Form `<input>` / `<select>` border, secondary button border, modal dialog border. | Clean `1px solid`, zero glow. |
| `--border-focus` | `#3b82f6` | Keyboard `:focus-visible` outline & active input border. | Paired with `box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.22)`. |

#### C. Typography Hierarchy (Crisp Tabular Readability)
| CSS Variable | Hex Code | Contrast on `#0a1628` | Exact Usage |
| :--- | :--- | :--- | :--- |
| `--text-primary` | `#f0f4f8` | `16.4 : 1` (AAA) | Page titles, **100% of KPI headline values**, monetary amounts, room numbers, guest names. **Rule:** Never color a KPI headline value purple, cyan, amber, or pink! |
| `--text-secondary` | `#b4c4d8` | `10.1 : 1` (AAA) | Standard table cell values, subtitles, secondary descriptions, inactive nav tabs. |
| `--text-muted` | `#7d93af` | `5.6 : 1` (AA) | Uppercase KPI labels, `<th>` column headers, form `<label>`s, timestamps, unit types. |
| `--text-dim` | `#526985` | `3.3 : 1` | Placeholder text, disabled controls, subtle reference IDs. |

#### D. Single Institutional Primary Brand Accent (Zero Chameleon Buttons)
| CSS Variable | Hex Code | Exact Usage |
| :--- | :--- | :--- |
| `--accent-primary` | `#1d5bbf` | **THE ONLY Primary CTA Button Background** across `:4100` ERP, `:4101` POS/KDS, and `:4102` Staff PWA (`border: 1px solid #2e6fd8`, text `#ffffff`, solid flat fill—no cyan gradient). |
| `--accent-primary-hover` | `#2569d4` | Primary CTA hover state. |
| `--accent-tint` | `rgba(29, 91, 191, 0.20)` | Active navigation pill / selected filter pill fill (paired with `#7cb3ff` text and `1px solid #2b6cb0`). |
| `--luxury-brass` *(`:4103` Only)* | `#b8975a` | **Guest & Owner SuperApp (`:4103`) Exclusive Accent:** Deep Dark Navy (`#060d1a` / `#0f2038`) paired with restrained, flat Brushed Brass (`#b8975a` primary button / key accent, `#dfc490` subtle eyebrow text). Zero glowing shadows, zero teal/orange gradients. |

#### E. Strictly Rationed Semantic Status System (`< 8%` Pixel Budget Rule)
Semantic colors are **strictly reserved for true operational state** (status badges, variance +/- percentages, and critical interlock banners) and **NEVER** used for decorative KPI cycling or department theming:

| Semantic Token | Text / Dot Hex | Subtle Navy-Tinted Pill Fill | Subtle Border | Permitted Hospitality Meanings ONLY |
| :--- | :--- | :--- | :--- | :--- |
| **Positive / Ready** | `#4ade80` | `rgba(22, 101, 52, 0.28)` | `rgba(74, 222, 128, 0.30)` | `INSPECTED` room ready, `0.00 TRY` balanced audit, positive YoY/Budget delta (`+6.2%`), `ONLINE` fiscal/WAN status, `SETTLED`. |
| **Info / In-House** | `#60a5fa` | `rgba(30, 64, 175, 0.28)` | `rgba(96, 165, 250, 0.30)` | `OCCUPIED_STAYOVER`, `CLEAN` (awaiting inspection), `IN_PROGRESS`, active stay/check. |
| **Warning / Action Due** | `#eab308` | `rgba(133, 77, 14, 0.28)` | `rgba(234, 179, 8, 0.32)` | `DIRTY` turnover, `DUE_IN` / `DUE_OUT` pending action, `WAN PARTITION` autonomous lease, KDS SLA `>8m` warning, `PENDING_APPROVAL`. |
| **Critical / Blocked** | `#f87171` | `rgba(153, 27, 27, 0.30)` | `rgba(248, 113, 113, 0.35)` | `OUT_OF_ORDER` (OOO), `ANAPHYLAXIS` medical alert, `LEGIONELLA <50°C` / `BACKWASH` interlock, KDS SLA `BREACHED`, `FAILED` GİB/KBS tx, negative variance (`-14,000 TRY`). |
| **Neutral / Muted** | `#94a3b8` | `#152a47` | `#213b5e` | `VACANT`, `DISABLED`, `HOLD`, `SCHEDULED`, `HOME_RESORT`, record counts, revision numbers, business dates. |

> **BANNED TAILWIND / CSS CLASSES REQUIRING GLOBAL REMOVAL:**  
> Purge all occurrences of `purple-*`, `violet-*`, `fuchsia-*`, `pink-*`, `indigo-*`, `cyan-*`, `teal-*` (on KPIs/buttons), `bg-gradient-to-*`, `--shadow-glow-*`, and `rounded-full` (on buttons, reservation bars, and rectangular badges—use `border-radius: 4px` for badges/inputs, `6px` for buttons/cards, `8px` for modals).

---

### 3.2 Drop-In CSS Foundation & Critical Bug-Fix Rules (`packages/ui/src/hospitality-design-system-css.ts`)

1. **Replace `:root` & Remap Legacy Rainbow Utility Classes to Disciplined Navy Tokens:**
```css
:root {
  /* Layered Navy & Dark Navy Architecture */
  --navy-950: #060d1a;
  --navy-900: #0a1628;
  --navy-850: #0f2038;
  --navy-800: #152a47;
  --navy-750: #1c3558;
  --navy-700: #24426b;

  /* Backward-compatible variable aliases mapped to Navy */
  --bg-obsidian: var(--navy-950);
  --bg-primary: var(--navy-900);
  --bg-surface: var(--navy-850);
  --bg-card: var(--navy-800);
  --bg-elevated: var(--navy-800);
  --bg-card-hover: var(--navy-750);

  /* Navy-Steel Structural Borders */
  --border-subtle: #182d4a;
  --border-default: #213b5e;
  --border-strong: #2e4f7a;
  --border-focus: #3b82f6;

  /* Institutional Typography */
  --text-primary: #f0f4f8;
  --text-secondary: #b4c4d8;
  --text-muted: #7d93af;
  --text-dim: #526985;

  /* Single Primary Accent + Restrained Semantic States */
  --accent-primary: #1d5bbf;
  --accent-primary-hover: #2569d4;
  --status-ok-fg: #4ade80;
  --status-ok-bg: rgba(22, 101, 52, 0.28);
  --status-info-fg: #60a5fa;
  --status-info-bg: rgba(30, 64, 175, 0.28);
  --status-warn-fg: #eab308;
  --status-warn-bg: rgba(133, 77, 14, 0.28);
  --status-crit-fg: #f87171;
  --status-crit-bg: rgba(153, 27, 27, 0.30);

  /* Radius Scale (Strict 3-Tier Institutional Geometry) */
  --radius-sm: 4px; /* Badges, status tags, inputs, tape-chart bars */
  --radius-md: 6px; /* Buttons, KPI boxes, unit cards, PLU tiles */
  --radius-lg: 8px; /* Panels, tables, modals */
}

/* Fix #1: Prevent unstyled white-on-white <button> and <input> elements globally */
button {
  background-color: var(--navy-800);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  padding: 6px 12px;
  cursor: pointer;
}
input, select, textarea {
  background-color: var(--navy-950);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  padding: 6px 10px;
}
```

2. **Fix All 5 Broken Layout & Selector Bugs Caught in the Screenshots:**
   - **Fix Slide-Over Drawer Left-Pinning (`hospitality-design-system-css.ts:2075` & `portal-server.tsx:1892`):** Remove `.portal-contextual-drawer-overlay` from the centered modal rule on line `2075`! Define `.portal-contextual-drawer-overlay` exclusively as a right-docked drawer (`position: fixed; top: 44px; right: 0; bottom: 0; left: auto; width: 520px; background: var(--navy-850); border-left: 1px solid var(--border-strong); z-index: 9990;`).
   - **Fix `PMS-01` White-on-White Filter Pills & KPI Strip (`PMSScreens.tsx:529-543`):** Define `.tape-kpi-filter-toolbar` (`display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px; flex-wrap: wrap;`), `.tape-kpi-strip` (`display: flex; gap: 8px; flex-wrap: wrap;`), `.kpi-pill` (`background: var(--navy-800); border: 1px solid var(--border-default); padding: 4px 10px; border-radius: 4px; font-size: 11.5px; color: var(--text-secondary);`), and `.filter-pill` (`background: var(--navy-850); border: 1px solid var(--border-default); color: var(--text-secondary); padding: 5px 10px; border-radius: 4px; font-size: 11.5px;` with `.filter-pill.active { background: rgba(29, 91, 191, 0.22); border-color: #3b82f6; color: #f0f4f8; }`).
   - **Fix `EXEC-01B` God-View & `EXEC-02` BI Studio Missing Grid/Card CSS:** Define `.widgets-grid-18` (`display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px;`), `.godview-widget-card` (`background: var(--navy-800); border: 1px solid var(--border-default); border-radius: 6px; padding: 12px; display: flex; flex-direction: column; gap: 6px;`), `.time-machine-scrubber-bar`, `.three-margin-columns` (`display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;`), `.margin-column`, `.six-variances-bar`, `.maker-checker-card`, and `.frontier-inspector-card`.
   - **Fix `:4103` Guest SuperApp Concatenated Text (`GuestSuperAppScreens.tsx`):** Define `.hero-top-row`, `.hero-main-row`, `.hero-metrics-grid` (`display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px;`), `.hero-metric-box` (`display: flex; flex-direction: column; gap: 3px; background: var(--navy-850); border: 1px solid var(--border-default); padding: 10px 12px; border-radius: 6px;`), `.superapp-tab-btn`, `.smart-keycard-visual`, and add spaces/flex gaps inside live deed/mahsup cards.
   - **Fix `<html lang="tr">` English Dotted-`İ` Uppercase Bug (`portal-server.tsx:1073`):** Set `<html lang="en">` on English-copy shells (or set `:lang(tr) th, .uppercase { font-feature-settings: "locl" 0; }` / explicit `lang="en"` on uppercase English headers) while preserving full UTF-8 rendering of Turkish guest/company names (`Ç, Ğ, İ, Ö, Ş, Ü`).

---

### 3.3 Screen-Family TSX & Workflow Refactoring Rules Across All 4 Apps

#### 1. `:4100` Enterprise Portal Shell (`portal-server.tsx`)
- **Collapse 6 Top Bars into ONE 44px Navy Command Header (`--navy-950`) + Optional Alert Banner:**
  - **Left:** Clean geometric SVG wordmark `PANOPTES ERP` + Property Selector (`Narven Thermal Campus`) + Business Date pill (`2026-11-12` in neutral `--navy-800`).
  - **Center:** Integrated compact `Cmd+K` Omnibox input (`width: 320px`, height `30px`) + Primary Front-Office Quick Tabs (`Tape Chart F2`, `Check-In F3`, `Folio F4`, `Housekeeping F6`, `Night Audit F9`, `God-View F11`)—eliminating both the separate Omnibox row and the duplicate Hotkeys row!
  - **Right:** Subtle WAN/Sync health dot (`6px` green dot + `Synced`, expanding into an amber banner **only when `isWanPartitioned === true`**) + Operator Role & `F12 Switch` button. Remove B2C `Guest SuperApp` from back-office ERP tabs, and remove all 13 emojis from the shell.
- **Hide Developer RPC Workbenches by Default:** Collapse `portal-workbench-drawer` (`data-workbench-state="collapsed"`) and remove the top `PrimaryLiveDomainGrid` / `CommercialLiveTelemetryStrip` / `EngineeringLiveTelemetryStrip` debug boxes from primary operational screens (or move them inside the collapsed bottom `Developer Telemetry` drawer so automated DOM tests still find their `data-testid`s without polluting the human UI!).

#### 2. `:4100` PMS Core Family (`PMSScreens.tsx`)
- **`PMS-01` Tape Chart:**
  - Reduce row height from `92px` to **`32px`** so **22+ rooms** appear above the fold. Format Column 1 on a single tight line: **`101`** (`font-mono font-bold text-primary`) · `2+1 Master` (`text-muted`) · compact `FO×HK` status tag (`4px` radius).
  - Replace `9999px` neon-gradient reservation pills with **`4px`-radius architectural Navy bars** (`height: 24px`):
    - *In-House (`OCCUPIED`):* Fill `#163256`, `border-left: 3px solid #3b82f6`, text `#f0f4f8`.
    - *Arrival (`DUE_IN`):* Fill `#13312a`, `border-left: 3px solid #4ade80`, text `#f0f4f8`.
    - *Departure (`DUE_OUT`):* Fill `#2b2516`, `border-left: 3px solid #eab308`, text `#f0f4f8`.
    - *DAG Coupled / OOO:* Subtle hatched `#111d30`, `border-left: 3px solid #64748b` (or `#f87171` for OOO).
    - *VIP / Devremülk / B2B tags:* Render as crisp `10px` monospace badges (`[VIP]`, `[TAPU]`, `[TUI]`) + Guest Name + Balance inside the bar—delete the repeated `"1-Click Check-In / Folio / Room Control"` filler text.
- **`PMS-03` Express Check-In:** Convert MRZ fields to real `<input>` controls, add an `+ Add Room Occupant (KBS)` table row and Credit Card Pre-Auth status bar, and turn the bottom Arrivals list into a proper compact `<table>` with an `Open Check-In` action button per arrival.
- **`PMS-05` 4-Window Split Folio:** Anchor the screen to **one Guest Stay Context Bar** at the top, and place the itemized charge tables + window subtotals + `Issue e-Fatura (VKN)` buttons **directly inside each of the 4 Window Columns** side-by-side.
- **`PMS-10` Night Audit:** Show accurate stage states (`COMPLETED` for preflight checks, `READY` for active gate, `PENDING` for downstream rollover stages) and add a compact **Pre-Audit Exceptions Counter** (`3 Open Folios`, `0 Unbalanced Cashiers`, `2 Pending Arrivals`).
- **63 Slide-Over Drawers (`drawer-overlay-engine.tsx` & `portal-server.tsx`):** Render right-docked (`right: 0; left: auto; width: 520px`) with a dedicated compact Drawer Form body—never recursively rendering the parent workspace inside the drawer!

#### 3. `:4100` Finance, Executive, RMS, MICE, HR, Medical, Kids Club & Engineering (`screens/*.tsx`)
- **Uniform Navy KPI Cards Rule:** Every KPI strip across all 192 screens MUST use identical styling: `background: var(--navy-800); border: 1px solid var(--border-default); border-radius: 6px; padding: 12px 14px;` with uppercase `--text-muted` (`11px` sans) label, `--text-primary` (`18px` `font-mono` bold `#f0f4f8`) value, and semantic green/red **only on the small delta sub-label** (e.g., `+8.2% vs Budget`).
- **Safety-First Ordering:** On `REC-01` (Kids Club), `MED-01` (FTR Clinic), `ENG-01` (Legionella), and `SEC-01` (Gate/Muster), place critical medical/life-safety banners at **row 1 above KPIs and tables**, using `--status-crit-bg` with `--status-crit-fg` border.
- **Single Primary Button Class:** Replace every `bg-purple-600`, `bg-indigo-600`, `bg-teal-600`, `bg-emerald-600`, and `bg-amber-600` primary screen button with `.btn-primary` (`background: #1d5bbf; border-color: #2e6fd8; color: #ffffff;`).

#### 4. `:4101` Touch POS & Course-Paced KDS (`PosAndKdsScreens.tsx`)
- **Touch POS (`FNB-01`):** Lock viewport to `height: calc(100vh - 48px); overflow: hidden;` 2-pane split. Move Floor Table Plan into a toggleable tab/drawer, strip `COURSE` and `% KDV` rainbow pills off PLU touch tiles (use a clean `2px` left category indicator + bold dish name + tabular price on `--navy-800` tiles), and standardize primary settlement CTA on `--accent-primary` (`#1d5bbf`) with secondary actions on `--navy-750`.
- **Expediter KDS (`FNB-02`):** Eliminate the duplicate second ticket board and move Buffet GN Pan telemetry to its own `FNB-04 Buffet Line` tab. Use `--navy-800` ticket cards where **only the `32px` ticket header bar** changes color by elapsed SLA (`#1c3558` On-Time, `#854d0e` Warning, `#991b1b` Breached) with real incrementing elapsed timers (`04:12`, `09:45`, `14:20`).

#### 5. `:4102` Staff Mobile PWA (`StaffMobileScreens.tsx`)
- **Separate Role Views:** Split `/hk` (Housekeeping Turnover + Minibar), `/valet` (Bellboy/Valet Custody), and `/pool-plant` (Engineering Pool Plant) into three clean, single-purpose mobile screens (`max-width: 520px` card stack with `44px` minimum touch targets), deleting the duplicate bottom room cards on `/hk` and fixing the crushed 3-column sensor layout on `/pool-plant`.

#### 6. `:4103` Luxury Guest & Devremülk Co-Owner SuperApp (`GuestSuperAppScreens.tsx`)
- **Quiet Luxury Maritime Navy & Brushed Brass Aesthetic:** Replace the teal+orange radial disco background and glowing neon amber shadows with **Deep Midnight Navy (`#060d1a`)**, **Elevated Navy Cards (`#0f2038` / `#152a47` with `1px solid #213b5e`)**, and **Muted Champagne Brass (`#b8975a`)** reserved strictly for the primary `Unlock Room Door` / `1-Click Checkout` CTAs and VIP room badge.
- **Route Purity & Guest Privacy:** Merge the two redundant nav bars into **one clean 5-tab bar** where each route renders *only* its own view (`/guest` -> Digital Key & Spa, `/owner-portal` -> Tapu & Aidat, `/rci-exchange` -> RCI Spacebank, `/general-assembly` -> Law 634 KMK Ballot & Resolution Table), and strip out 100% of internal `APP-02` codes, PostgreSQL bridge pills, and cross-owner telemetry dumps.

---

## 4. PRIORITIZED REMEDIATION SEQUENCE (ZERO-REGRESSION EXECUTION PLAN)

1. **P0 — Token & CSS Repair in `packages/ui/src/hospitality-design-system-css.ts`:**
   - Swap `:root` tokens to the 5-tier Navy (`#060d1a` → `#1c3558`) + `--border-default: #213b5e` + `--accent-primary: #1d5bbf` specification.
   - Remap rainbow utility classes used on KPIs/headers and fix the 5 broken/missing CSS class blocks (`.filter-pill`, `.portal-contextual-drawer-overlay` `left: auto`, `.widgets-grid-18`, `.usali-waterfall-card`, `.hero-metrics-grid`).
   - Fix `<html lang="en">` / uppercase Turkish `İ` rule and default `<button>`/`<input>` styling.
2. **P1 — Shell De-Cluttering & Emoji Purge (`portal-server.tsx`, `EnterpriseShell.tsx`, `drawer-overlay-engine.tsx`):**
   - Consolidate the 6 top chrome bars into a single `44px` Navy Command Bar; fix the contradictory WAN banner; collapse the bottom RPC workbench by default; move `LiveTelemetryStrip` dumps out of primary above-the-fold viewports while keeping `data-testid` hooks intact; fix right-hand contextual drawer rendering.
3. **P2 — Flagship PMS, POS/KDS, Staff Mobile & Guest SuperApp Workflow Polish:**
   - Compact `PMS-01` Tape Chart rows to `32px` with Navy status bars; convert `PMS-03` to editable inputs; place ledger lines inside the 4 VKN Windows in `PMS-05`; fix `PMS-10` stage statuses; deduplicate `KDS` and `Staff Mobile` boards; split `:4103` SuperApp routes and strip internal ERP telemetry.
