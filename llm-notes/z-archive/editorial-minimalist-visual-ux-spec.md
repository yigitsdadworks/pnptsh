# Editorial Minimalist Hospitality Visual Critique & Alternative Design Blueprint
**Perspective:** Editorial Minimalist Luxury Hospitality UX (Aman / Mews / Stripe / Linear)  
**Scope Audited:** 24 screenshots (12 Desktop `1440×900` + 12 Mobile `390×844`) across all 4 applications (*Web Enterprise ERP*, *Touch POS & KDS*, *Staff Mobile PWA*, *Guest & Owner SuperApp*).

---

## Executive Summary

Across all 24 screenshots, the platform currently reads and behaves like an **internal PostgreSQL observability console / Swagger API debugger** rather than a serene, high-trust luxury thermal resort suite. 

Six systemic problems undermine every application:
1. **Cyberpunk Telemetry Aesthetic vs. Thermal Resort Calm:** Deep cold navy (`#0B1120`-range) surfaces paired with glowing neon cyan, amber, emerald, and orange card top-borders create visual agitation and glare—especially jarring for guests and spa receptionists.
2. **Exposed Engineering & Database Plumbing:** Raw table names (`public.reservation_master`, `public.folio_ledger_entry`, `public.spa_appointment_booking`), SQL/infra boasts (`LIVE SQL · ZERO MOCK KPIs`, `Strict PostgreSQL 17.11 Forced Actor/Department RLS`, `Edge RPC Binding`, `GIST Overlap Lock Active`, `HLC Offline Sync Ready`, `Port :4102`), and buttons reading `+ Post Charge to Postgres` appear directly in front-line hospitality workflows.
3. **Broken/Unpolished Template Artifacts Visible in Production Views:** Literal markdown asterisks (`*Reservation*`, `*Dönem Takvimi*`, `*HK Mgmt*`), stray dots (`.`) inside empty tape-chart cells and between every line of Guest SuperApp KPI cards, empty `Staff ()`, orphan `-` characters, raw UUIDs (`efca7af3-ef1c-...`) in room/guest tables, mixed Turkish date placeholders (`gg.aa.yyyy`) in English screens, and test tags (`DEED-S2-TEST`, `Sprint 4 Reconciliation Test`) exposed to guests and executives.
4. **CRUD Forms Replacing Visual Hospitality Tools:** Screens whose titles promise visual scheduling (*500+ Unit Tape Chart*, *5D Thermal Spa Gantt*, *18-Widget Executive Command Wall*, *Touch POS Floor Plan*) instead render generic database insert forms, unvisualized descriptive cards, or empty black space.
5. **Russian-Doll Border Nesting & Action Bloat:** 3–4 nested dark-bordered boxes wrap dense monospace-heavy text, while identical oversized primary CTAs (`Approve Proposal`, `Process TKHK Art. 50 Cayma`, `Mark Room Inspected`) repeat identically in headers and every table row.
6. **Severe 390px Mobile Breakage:** On ERP mobile views (`mobile-01`–`mobile-09`), the desktop left icon rail remains pinned (~60px wide), squeezing content into a narrow ~280px column while top tabs, search bars, date pickers, drawers, badge strips, and data tables violently clip or overflow off the right edge of the viewport.

---

## Part I — Screen-by-Screen Visual Critique (Desktop & Mobile)

### 1. Web Enterprise ERP (`01`–`09` Desktop & Mobile)

#### Global Shell Chrome (Desktop & Mobile)
* **Desktop (`desktop-01`–`09`):** ~130px of stacked top chrome precedes any workspace content: Row 1 (`PANOPTESH`, 4-app switcher, 3 quick tabs where `4-Window Folio (PMS-05)` already clips before `superadmin [D01_PLATFORM_SYSTEM_ADMINISTRATOR]`), Row 2 (`WAN ONLINE` + global search + 8 `F1–F8` hotkey pills + `LIVE SSE BUS`), plus a `WEB-ENTERPRISE / ...` breadcrumb bar, plus a narrow left rail of ~14 unlabelled color-coded square icons that staff must memorize blindly.
* **Mobile (`mobile-01`–`09`):**
  * The left icon rail **never collapses** on `390px`—permanently eating ~16% of horizontal width.
  * Top app switcher clips at `Web Enterprise | POS & KDS | Sta...` and Row 2 clips at `Search 192 screens, 32 ⌘`.
  * Massive workspace metadata blocks (`PMS-15`, `EXEC-01A`, `OPS-01`, `TS-01` badges + `Benchmark:` + `Roles:` + H1 + long technical subtitle) consume almost the entire `844px` first fold before any operational table or queue appears.

#### Individual ERP Screens
* **Tape Chart (`desktop-01` / `mobile-01`):**
  * Empty date columns display single literal `.` dots and `0%` headers with no occupancy/rate visual encoding.
  * Heavy jargon (`Orthogonal FO × HK Live`, `Coupled Lock-Off DAG Hierarchy Brackets`, `VACANT × INSPECTED`, `#U-D086558ECA94`, `WAN Lease: LEASE_HOLDER_EDGE` banner taking prime real estate above the chart).
  * `mobile-01`: The `◀ Prev 7d Today (Dec 03 - Dec 12) Next 7d ▶` date control overflows and clips off the right border of its card.
* **Reservations (`desktop-02` / `mobile-02`):**
  * The right-hand drawer (`PMS-02-RES`) looks like an OpenAPI schema tester (`Edge RPC Binding: reservationCrs.createReservationBooking`, `Domain Schema Controls`, `Parent Workspace`, `Bound Entity Context`, raw `*Reservation*` asterisks) and obscures truncated table columns (`Penalty waived by repr...`, `PERCENT_TOTAL 50 -> 55...`).
  * `mobile-02`: Inside the drawer, the right metadata column (`Bound E... Context`, `Referenc... Benchma... Opera *Reserv...`) is brutally sliced off the right edge while the desktop icon rail peeks out on the left.
* **Guest Folio (`desktop-03` / `mobile-03`):**
  * Front-desk accounting buttons read `+ Post Charge to Postgres` and `+ Settle Payment in Postgres`; ledger rows expose `S4-CHK_OFFSET Double-entry contra leg for Sprint 4 Reconciliation Test`.
  * `mobile-03`: The `ROOM_CHARGE (10% KDV + 2% K...` select label truncates, and the folio table slices off `Credits`, `Open Balance`, and `Statement` (`Print Statement` / `Issue E-Arşiv`), rendering checkout settlement unusable on mobile.
* **Call Center & Tickets (`desktop-04` / `mobile-04`):**
  * Exposes `RBAC + RLS`, `Strict PostgreSQL 17.11 Forced Actor/Department RLS`, raw enum labels in selects (`CALL_CENTER (CRO Telephony)`, `CRITICAL_VIP (5m FRT / 30m SLA)`, `DEPARTMENT_ALL`, `false (Internal Staff Only)`), and `public.pay_by_link_intent`.
  * Stacking 6 KPI cards + a 10-field creation form permanently above the 3-row ticket queue buries active guest issues—especially on `mobile-04`, where zero tickets fit above the fold.
* **GM Morning Flash (`desktop-05` / `mobile-05`):**
  * Displays raw room UUIDs (`Room: efca7af3-ef1c-5731-ad47-7d5c17071b9d`), inconsistent demo metrics (`ADR: 0.00 TRY` alongside `Total Posted Revenue: 11100.00 TRY` all in F&B), and repeats two giant buttons (`Approve Proposal` + `Download Executive Audit PDF`) in the section header AND on every single table row.
  * `mobile-05`: Nested cards squeeze KPI values so `11100.00 TRY` wraps awkwardly onto two lines, and the `EXEC-01A` pill splits across lines (`EXEC-` / `01A`).
* **GodView (`desktop-06` / `mobile-06`):**
  * `LIVE FLIGHT RECORDER`, `2026-12-03T19:59:40.211Z`, `Playback Speed: 1x · 5x · 10x · 60x`, followed by 18 visually identical text-only spec cards (`W01..W12`) that render **zero actual charts, maps, gauges, or sparklines**—only descriptive paragraphs and a `PG LIVE` footer pill.
  * `mobile-06`: The `Live Executive Telemetry Stream` badges (`Revision #1`, `BizDate`, `Open Folios: 3`, `Rese... 8`) burst straight outside the card border and off the right edge of the phone.
* **Housekeeping (`desktop-07` / `mobile-07`):**
  * Three stacked tables/forms repeat the same 3 rooms; `Unit / Room` shows raw UUIDs (`101 (efca7af3-...)`); every row in the top board displays `Mark Room Inspected (Queue Ready)` even for rooms already `INSPECTED`.
  * `mobile-07`: Table columns (`Live HK Stage`, `Assigned Maid ID`, `Turnover Queue Action`) overflow and clip off the right side; UUID strings break mid-token inside squeezed columns.
* **Thermal Spa (`desktop-08` / `mobile-08`):**
  * Subtitle promises a *5D multi-venue cabin, therapist & private thermal bath Gantt*, yet renders a raw CRUD table (`public.spa_appointment_booking`) listing raw UUIDs for both `Spa Cabin` (`ecabcc7a-...`) and `Guest Profile` (`776430b0-...`), `GIST Overlap Lock Active` badge, raw `false`/`true` dropdowns/cells, `gg.aa.yyyy` date placeholders, and a permanent `Developer RPC Inspector` bar pinned to the bottom.
* **Devremülk (`desktop-09` / `mobile-09`):**
  * Renders unparsed markdown asterisks directly in the H1 (`*Dönem Takvimi*`) and subtitle, exposes `Hydrated from liveState.devremulkContracts`, repeats huge orange `Process TKHK Art. 50 Cayma` CTAs on the header and every row, and clips `Contract Value`, `Cooling-Off`, and `Actions` completely off-screen on `mobile-09`.

---

### 2. Touch POS & KDS (`desktop-10` & `mobile-10`)
* **Desktop (`desktop-10`):** Critical layout failure—on a `1440×900` touch terminal, a single skinny left column (~25% width) holds one open check while **75% of the screen to the right is empty black void**. There is no visual floor plan, no touch category/menu item grid, no modifier pad, and no course-fire / split / settle action dock. Inside the check, `2x Bolu Keşli Cevizli Erişte & Kuzu İncik · 850.00` is duplicated ~20 times as ungrouped pills running off the bottom of the viewport, while fiscal jargon (`GMP3 ÖKC ONLINE • TLS 1.3`, `F12 Fast Waiter Switch (<200ms)`) dominates the top.
* **Mobile (`mobile-10`):** Six stacked status pills consume the top half of the screen, and the check item pills horizontally overflow past both the card border and the `390px` viewport edge (clipping `850.00`).

---

### 3. Staff Mobile PWA (`desktop-11` & `mobile-11`)
* **Desktop (`desktop-11`):** Renders as a narrow ~460px column stranded in empty dark canvas, while the header leaks infrastructure details (`Port :4102`, `HLC SYNC ONLINE`, `HLC Offline Sync Ready`).
* **Mobile (`mobile-11`):** Drops the ERP left rail (fitting horizontally), yet fails on clarity and floor ergonomics:
  * Displays an empty `Staff ()` badge, an orphan `-` line above room action buttons, and dense developer state enums (`CLEAN_STARTED`, `STRIP_DONE`, `CLEAN_DONE`).
  * Already-`INSPECTED` rooms (`101`) still display a full-width primary CTA reading `Mark INSPECTED`, inviting accidental taps.
  * Too much top-card telemetry (`Effort Credit: 0.0`, `2.5x Lock-Off Villa Turnover Multiplier`, `Offline Outbox: 0 queued`) pushes actual room cards down toward the bottom fold.

---

### 4. Guest & Owner SuperApp (`desktop-12` & `mobile-12`)
* **Visual Tone:** Feels like a fintech/dev dashboard (`#0B1120` dark navy + glowing neon orange top accent bar) instead of a tranquil five-star thermal sanctuary.
* **Broken & Exposed Details:**
  * Every single summary KPI card (`ASSIGNED SUITE / VILLA`, `LIVE FOLIO NET PAYABLE`, `DEVREMÜLK TAPU PERIOD`, `STATUTORY LAND SHARE`) contains two stray `.` lines above and below the main value.
  * Exposes internal test/hardware artifacts directly to resort guests: `PERIOD-5 (DEED-S2-TEST) (Week 5)`, `Token: PENDING_FRONT_DESK_ENCODER`, `Kale Kilit 433MHz / BLE 5.2 Direct Proximity · AES-128 Encrypted Sector`.
  * Impersonal `Welcome, Guest` with `101` stranded as a lone left pill inside a giant empty rectangle.
  * Statutory legalese (`Law 634 KMK Devremülk Co-Owner Concierge · Balneotherapy & Private-Banking Tapu Statement`) leads the arrival experience instead of warmth and hospitality.
  * **Redundant Dual Navigation:** Top header (`Resort SuperApp`, `Guest Key & Spa`, `Devremülk Portal`, `RCI Spacebank`, `Genel Kurul Voting`, `Sign Out`) duplicates the mid-page tab bar (`All Concierge & Owner Views`, `BLE Digital Key`, `Thermal Aile Banyosu`, `Live Folio & Checkout`, `Devremülk Co-Owner Portal`).
* **Mobile (`mobile-12`):** The top header + 6-button grid consumes ~270px (nearly one-third of the viewport) before the guest even reaches the welcome card, forcing deep vertical scrolling just to tap **Unlock Room Door**.

---

## Part II — Alternative Design System: "Thermal Atelier" (Editorial Minimalist Luxury)

If you want a calm, tactile, timeless alternative to a high-contrast dark/neon tech aesthetic, the **"Thermal Atelier"** system draws from **Aman Resorts, Mews, Stripe, and Linear**: warm stone daylight surfaces, editorial serif warmth paired with crisp tabular UI sans, hairline structure without box-nesting, and strict progressive disclosure.

### 1. Color Palette & Surface Hierarchy

#### Primary Theme: Warm Travertine Daylight *(Default for Guest SuperApp, GM Flash, Reservations, Spa, Devremülk, Housekeeping)*
| Role | Token | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas** | `--bg-canvas` | `#F7F5F0` | Warm limestone/travertine page backdrop |
| **Surface Primary** | `--bg-surface` | `#FFFFFF` | Cards, ledger sheets, room timelines (1px border, zero neon glow) |
| **Surface Recessed** | `--bg-subtle` | `#EFECE5` | Table headers, well backgrounds, segmented tracks |
| **Hairline Border** | `--border-hairline` | `#E6E0D5` | Quiet structural separation (`1px solid`), replacing nested boxes |
| **Ink Primary** | `--text-primary` | `#1C1A17` | Deep warm charcoal for headings and figures |
| **Ink Secondary** | `--text-secondary` | `#635D53` | Subtitles, metadata, table labels |
| **Ink Muted** | `--text-muted` | `#91897D` | Helper hints, placeholders, inactive icons |
| **Accent Mineral** | `--accent-cypress` | `#1E4D45` | Deep thermal cypress green for primary actions & active nav |
| **Accent Warmth** | `--accent-bronze` | `#9A6B3B` | Brushed bronze for VIP tiers, Devremülk deeds, and executive cues |
| **Status: Ready / OK** | `--status-ready` | `#E6F0EC` bg / `#1B5E43` text | Inspected, Confirmed, Open/Available, Synced |
| **Status: Active / Progress** | `--status-warm` | `#FBF3E4` bg / `#8A5A19` text | Cleaning, Sanitization Buffer, Cooling-Off, Pending |
| **Status: Attention / Urgent** | `--status-alert` | `#FAEAE8` bg / `#9E332B` text | Dirty, Overdue SLA, Unsettled Balance |

#### Secondary Theme: Dusk Charcoal *(Optional for Dimly Lit Restaurant POS Terminals & Night-Audit Desk)*
* **Canvas:** `#161513` (Warm matte obsidian, never cold `#0B1120` blue) | **Elevated Card:** `#1F1D1A` | **Border:** `#2F2B25` | **Primary Ink:** `#F3EFE7` | **Accent:** `#5DA38E` (Muted sage-jade). Zero top-border neon strips.

---

### 2. Typography & Numeric Discipline
* **Editorial Display Serif (`Newsreader` or `Instrument Serif`):** Reserved exclusively for welcoming hospitality headlines (*Guest SuperApp greeting*, *GM Morning Briefing header*, *Owner Deed summary* — e.g., `28px–34px`, weight `400`, tight `-0.02em` tracking). Signals serenity and five-star stature immediately.
* **Operational UI Sans (`Inter` or `Plus Jakarta Sans`):** Used across all ERP controls, POS menus, Staff PWA, and Guest cards (`13px`–`15px` body, `12px` minimum for labels; eliminate `9–10px` dense monospace blocks).
* **Tabular Figures (`font-variant-numeric: tabular-nums` in UI Sans):** Apply to all prices (`₺5,550.00`), RevPAR, room numbers, and timestamps so columns align cleanly like a Stripe invoice without looking like raw code.
* **Strict Monospace Rule:** Use `JetBrains Mono` *only* for short reference codes (`PNR-LTB-105`, `TKT-000002`), never for sentences, currency, status pills, or badges.

---

### 3. Layout Rhythm, Restraint & Progressive Disclosure
1. **Collapse the 130px Top Chrome to One 56px Editorial Bar:**
   * Left: Resort wordmark + quiet **App Switcher** pill dropdown (*Enterprise PMS*, *Restaurant POS*, *Staff Floor*, *Guest Portal*).
   * Center: Clean `⌘K` Command Palette (`Search guest, suite, PNR, or screen...`).
   * Right: Single quiet status dot (`● Live` — clicking reveals a popover with WAN/Outbox/SSE/Fiscal health) + Human profile pill (`Y. Demir · General Manager`). *Zero pinned `F1–F8` hotkey bars or raw role keys.*
2. **Replace the 14-Icon Blind Rail:**
   * **Desktop:** Collapsible `216px` sidebar organized into 4 clear hospitality domains (**Front Desk**, **Guest & Thermal Spa**, **Operations & Villa Care**, **Finance & Executive**) with crisp 18px outline icons + text labels.
   * **Mobile (`390px`):** Remove the left sidebar rail completely. Use a top 48px title bar (with hamburger drawer trigger) + a thumb-friendly 4-item **Bottom Tab Bar** for the current app's core jobs.
3. **Zero "Russian Doll" Card Nesting:**
   * Max 1 elevation layer (`Canvas #F7F5F0` → `White Card #FFFFFF` with `24px` padding). Inside cards, separate sections with generous whitespace and `1px solid #E6E0D5` hairlines—never wrap cards inside 3 nested bordered containers.
4. **Total Ban on Developer/DB Jargon in Front-Line Views:**
   * Scrub all `PostgreSQL`, `public.*`, `RPC`, `GIST`, `DAG`, `HLC`, `RLS`, `AES-128`, `Port :4102`, `Sprint`, `*markdown*`, raw UUIDs, and `BENCHMARK:` tags from the UI.
   * Move diagnostic tools (`System Health`, `Sync Queue`, `Developer RPC Inspector`) behind an admin-only drawer under the user avatar menu.
5. **Single Primary CTA Rule:**
   * One clear `#1E4D45` Primary CTA per screen/row; secondary actions (`Export PDF`, `Print Statement`, `Cayma Pack`, `Void/Reverse`) sit cleanly inside a quiet `⋯` action menu or unified contextual drawer.

---

### 4. Concrete Redesign Blueprint Across All 4 Apps

#### A. Web Enterprise ERP (`Desktop` & `Mobile`)
* **Tape Chart (`PMS-01`):**
  * Render a real interactive **Horizontal Room Rack Timeline**: left column shows Suite Name + Tier + clean single Housekeeping dot (`101 · Main Thermal Suite · ● Inspected`); date columns show subtle occupancy % pill + soft `#1E4D45` / `#9A6B3B` rounded stay bars spanning dates (completely blank warm cells when vacant—no `.` dots!). Show lock-off pairs (`101-A / 101-B`) via gentle vertical bracket indentation rather than "DAG Hierarchy".
  * Clicking `+ New Booking` or any stay opens a clean `400px` right **Stay Sheet** (full-screen bottom sheet on mobile) with natural hospitality inputs—not RPC schema labels.
* **Reservations (`PMS-02`):**
  * Clean searchable table with horizontal pill filters (`All`, `Arriving Today`, `In-House`, `Cancelled`) and readable columns (*Guest*, *Suite*, *Dates & Board*, *Channel*, *Balance/Status*). Slide-over drawer displays guest preferences, sharers, and one-tap **Check In** / **Assign Suite**.
* **Guest Folio (`PMS-05`):**
  * Model directly on **Stripe Invoices**: Top summary strip (*Guest · Suite 101 · Stay Dates · Total Balance `₺5,550.00`*), segmented Folio Window tabs (`W1 Personal · W2 Company · W3 Extras`), clean itemized ledger with human descriptions, and a sticky right-hand **Post Charge / Settle Payment** card (`+ Post Charge` / `Record Payment`). On mobile, show summary balance sticky bar + stacked ledger cards (`Date · Description · Amount`) instead of a truncated 7-column table.
* **Call Center & Concierge Desk (`PMS-15`):**
  * Replace the stacked 10-field intake form with a **Linear-style Split Queue**: left list of active requests with guest name, suite/table, priority dot, and SLA countdown; right detail thread + forward/resolve controls. Put `+ Log Request` and `+ Send Payment Link` into slide-over modals.
* **Executive Morning Briefing (`EXEC-01A`) & Campus Pulse (`EXEC-01B`):**
  * `EXEC-01A`: Editorial Morning Brief—4 crisp KPI cards (`Occupancy`, `ADR`, `RevPAR`, `Total Revenue`) with clean vs-Budget / vs-STLY trend deltas (`+4.2%`), a simple horizontal **Departmental Revenue Bar** (Rooms / F&B / Thermal Spa / Villa), and an uncluttered **Approvals Waiting** queue showing real room numbers (`Suite 101`) and one-line `Review` actions.
  * `EXEC-01B`: Replace 18 text-only spec boxes with **6–8 genuine visual tiles**: Resort Block Heatmap, Housekeeping 16:00 Readiness Progress Curve, Geothermal Spring Loop (`52.4°C` sparkline), Arrival Wave Timeline, and Live Revenue Pacing. Tuck replay controls into a single discreet header popover.
* **Housekeeping (`OPS-01`):**
  * Unify the 3 redundant tables into **One Floor Operations Board** with tabs (`All Rooms | Attendant Routes | Out of Order`). Each room appears once with real status (`Dirty`, `In Progress`, `Clean`, `Inspected`), assigned attendant dropdown, effort bar, and **contextual next-step action only** (an `Inspected` room offers `Mark Dirty` / `Set OOO`, never `Mark Inspected`).
* **Thermal Spa & Aile Banyosu (`SPA-01`):**
  * Build the actual **Visual Cabin & Bath Timeline**: Y-axis = Venues (*Aile Banyosu 1–6*, *Sultan Thermal Suite*, *Therapy Cabin A–D*); X-axis = 09:00–22:00. Each appointment block displays **Guest Name + Treatment (`75m Thermal Bath`)** followed automatically by a soft cross-hatched `25m Sanitization & Refill` buffer tail. Clicking an empty slot opens a calm booking sheet with real cabin/guest pickers (`YYYY-MM-DD` / localized format, zero UUIDs, zero GiST badges).
* **Devremülk & Deed Registry (`TS-01`):**
  * Visual **Annual Period Matrix** (`Weeks 1–52` tinted by Platinum / Gold / Silver bands across Blocks/Villas) above a clean **Contracts Ledger** (*Contract*, *Co-Owner*, *Share `1/24`*, *Value*, *Cooling-Off Status*, `⋯` actions for Notary/Cayma PDF).

#### B. Touch POS & KDS (`POS-01`)
* **Desktop (`1440×900`) — 3-Pane Hospitality Terminal (Zero Empty Space):**
  * **Left (24%):** Visual Floor Plan / Table Grid (*Pine Terrace 1–16*, *Pool Bar*) with color-coded status dots (`Open · 4p`, `Available`, `Check Printed`).
  * **Center (46%):** Tactile Menu Grid with large category tabs (*Hot Starters, Thermal Classics, Anatolian Grill, Desserts, Drinks*) and 88px+ touch tiles showing dish name & price.
  * **Right (30%):** Active Check Receipt (`Table 14 · Pine Terrace · 4 Covers`). **Group identical items** with stepper controls (`− 2 +` *Bolu Keşli Cevizli Erişte* `₺1,700.00`), course dividers (`Course 1 · Fired`), and thumb-sized bottom buttons: `Fire Next Course` + `Settle / Post to Room`.
* **Mobile (`390×844`):** Clean 3-tab switcher (`Tables | Menu | Check (20)`), full-width consolidated item rows (wrapping dish name cleanly with right-aligned price—zero horizontal overflow!), and a sticky bottom total bar (`₺16,400.00 · Settle`).

#### C. Staff Mobile PWA (`Staff Mobile`)
* **Designed for One-Handed Corridor Speed:**
  * Compact top bar (`Ayşe K. · Floor 3` + subtle green `Synced` dot + daily ring `4 / 12 cleaned`). No `Port :4102`, no `Staff ()`, no `HLC` jargon.
  * Persistent 4-tab bottom bar: `Rooms`, `Thermal Pool`, `Maintenance`, `Settings`.
  * Clean Room Cards (`101 · Main Block` | `Departure Clean` | `Arrival 15:00`) with **one large 52px contextual button** (`Start Cleaning` → `Complete Cleaning` → `Ready for Inspection`) and a subtle secondary icon for minibar/maintenance notes.

#### D. Guest & Owner SuperApp (`Guest SuperApp`)
* **Luxury Resort Companion in Warm Travertine + Deep Cypress + Brushed Bronze:**
  * **Single Quiet Navigation:** Top minimal bar on desktop (`My Stay`, `Key & Spa`, `Folio`, `Owner Portal`); clean 4-tab bottom navigation on mobile. Eliminate redundant double tab bars and 6-button header walls.
  * **Hero Above the Fold:** Editorial serif greeting (*"Welcome back, İrem"*), `Suite 101 · Pine Thermal Wing · Nov 25 – Nov 28`, and an **Apple-Wallet-style Digital Key Card** right on screen 1: clean `Tap to Unlock Suite 101` button with serene proximity status (*"Near your door · Ready"*—no `433MHz`, `AES-128`, or `PENDING_FRONT_DESK_ENCODER`).
  * **4-Tile Concierge Grid:** *Book Aile Banyosu* (next available time), *Dining & Room Service*, *Live Stay Folio (`₺0.00`)*, *My Villa Ownership (`Week 5 · 1/24 Share`)*.
  * **Progressive Disclosure for Co-Owners:** Tuck `Tapu Registry`, `RCI Spacebank`, and `Genel Kurul Voting` calmly inside the `Owner Portal` tab so staying guests enjoy an effortless resort retreat free of `Law 634 KMK` legalese and `DEED-S2-TEST` strings.

---

## Comparison Summary: Neon Direction vs. "Thermal Atelier" (Editorial Minimalist)

| Dimension | Dark Telemetry / Neon Direction | "Thermal Atelier" (Editorial Minimalist) |
| :--- | :--- | :--- |
| **Emotional Tone** | High-tech command center / mission control | Calm luxury thermal sanctuary (Aman / Mews) |
| **Palette & Light** | Dark slate + glowing cyan/amber/orange edges | Warm travertine `#F7F5F0` + white linen + cypress `#1E4D45` + bronze `#9A6B3B` |
| **Daylight Readability** | Prone to screen glare in sunlit lobbies & poolside mobile use | Crisp daylight contrast for reception desks, mobile maids & poolside guests |
| **Typography** | Monospace-heavy, uppercase technical badges | Editorial serif greetings + clean tabular sans (`Inter`) |
| **Information Strategy** | All system metrics, DB statuses & fields visible upfront | Progressive disclosure: front-line task first, diagnostics tucked away |
| **Best Fit** | Server/NOC ops aesthetic | Five-star thermal resort, spa hospitality & private villa co-owners |
