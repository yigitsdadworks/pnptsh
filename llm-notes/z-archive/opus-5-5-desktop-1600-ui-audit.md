The capture set has a major problem: the 192 ERP files contain only **6 unique images** (byte-identical MD5 clusters of 32 each). I'll look at all 17 unique images.
Now the 11 sister-app captures.
I've now seen all 17 unique images. Next I'll build an exact mapping from each file to the screen it actually shows, grouped by department, so the coverage section is accurate.
# Panoptes / Narven: UI fix report for wide desktop (1600×900)

**What I looked at:** all 203 PNG files in `desktop-1600/`. I did not look at any source code.
**How:** I listed every file, compared the files by checksum to find exact duplicates, and then viewed every distinct image.

---

## 0. Read this first: 186 of the 192 ERP screenshots are copies

Before any design finding, there is a problem with the screenshots themselves.

**The 192 `:4100` files contain only 6 distinct images.** Each image appears in exactly 32 files, byte for byte identical. Every one of the 6 is an EXEC (Executive) screen. So the PMS, OPS, FNB, SPA, TS, FIN, WMS, HR, SEC, MED, MKT, GX, APP, CMS, KSK, WEB and SLS screens were **never actually captured**. Their files show EXEC pages. For example, `4100-082-FNB-01.png` and `4100-046-PMS-01.png` both show *"EXEC-04A Tenant Seat, Shift-Terminal & Subscription Console"*, and the sidebar still highlights the EXEC icon. **CRM has no file at all.**

| Cluster | What the image actually shows | Files (32 each) |
|---|---|---|
| **A** | EXEC-01A, Executive Morning Flash | 001 EXEC-01A, 011 EXEC-07, 017 EXEC-13, 023 PMS-12-POL, 029 PMS-11, 035 PMS-02-WL, 041 PMS-14-CORP, 047 PMS-03, 053 PMS-06-CLS, 060 GX-01, 066 OPS-03B, 072 OPS-08, 078 OPS-05-PTW, 084 FNB-03, 090 FNB-13, 096 WMS-07, 102 SPA-08, 108 GX-04, 114 GX-03, 120 GX-16, 126 WMS-08, 132 TS-01, 138 TS-05, 144 TS-11, 150 FIN-12A, 156 FIN-17, 162 HR-09, 168 HR-12, 174 APP-05, 180 SEC-02, 186 WEB-01, 192 MKT-04 |
| **B** | Campus Pulse & Resort Overview (EXEC-01B) | 002 EXEC-01B, 012 EXEC-08, 018 EXEC-14, 024 PMS-12-CAL, 030 PMS-02, 036 SLS-01, 042 PMS-08, 048 PMS-03-OUT, 054 PMS-07, 059 PMS-09, 065 OPS-03A, 071 OPS-07, 077 OPS-05-NRG, 083 FNB-10, 089 FNB-12, 095 WMS-06, 101 SPA-07, 107 SPA-13, 113 GX-02, 119 GX-15, 125 WMS-04, 131 WMS-13, 137 TS-14, 143 TS-10, 149 FIN-05, 155 FIN-16, 161 HR-03B, 167 HR-07, 173 APP-04, 179 SEC-01, 185 MED-01, 191 MKT-03 |
| **C** | EXEC-02, USALI BI Studio | 003 EXEC-02, 008 EXEC-05, 014 EXEC-10, 020 PMS-01-CFG, 026 PMS-12-GRP, 032 PMS-14-INB, 038 PMS-14B, 044 PMS-13B, 050 PMS-05, 056 PMS-10-IA, 062 GX-11, 068 OPS-02, 074 OPS-05, 080 OPS-05-GRD, 086 FNB-07, 092 WMS-10, 098 SPA-01, 104 SPA-10, 110 SPA-03, 116 GX-06, 122 WMS-01B, 128 WMS-09B, 134 TS-02, 140 TS-07, 146 FIN-01, 152 FIN-13, 158 HR-01, 164 HR-11, 170 APP-01, 176 APP-08, 182 SEC-04, 188 WEB-03 |
| **D** | EXEC-03, Maker-Checker Governance | 004 EXEC-03, 009 EXEC-06A, 015 EXEC-11, 021 PMS-12, 027 PMS-12-PKG, 033 PMS-02-RES, 039 PMS-14C, 045 SLS-02, 051 PMS-05-HIST, 057 PMS-16, 063 GX-12, 069 OPS-04, 075 OPS-05-PM, 081 TS-09, 087 FNB-09, 093 FNB-05, 099 SPA-05, 105 SPA-11, 111 SPA-04, 117 GX-07, 123 WMS-02, 129 WMS-11, 135 TS-03, 141 TS-08A, 147 FIN-02, 153 FIN-15, 159 HR-02, 165 HR-04, 171 APP-02, 177 CMS-01, 183 SEC-05, 189 MKT-01 |
| **E** | EXEC-04A, Tenant Seat / Shift-Terminal | 005 EXEC-04A, 010 EXEC-06B, 016 EXEC-12, 022 PMS-12-RTE, 028 PMS-12-AGE, 034 PMS-02-DEP, 040 PMS-14-SPO, 046 PMS-01, 052 PMS-06, 058 PMS-17, 064 GX-13, 070 OPS-06, 076 OPS-05-LEG, 082 FNB-01, 088 FNB-11, 094 WMS-05, 100 SPA-06, 106 SPA-12, 112 SPA-04B, 118 GX-09, 124 WMS-03, 130 WMS-12, 136 TS-04, 142 TS-08B, 148 FIN-12, 154 FIN-09, 160 HR-03A, 166 HR-05, 172 APP-03, 178 KSK-01, 184 SEC-06, 190 MKT-02 |
| **F** | EXEC-04B, Composable Sub-Facility Studio | 006 EXEC-04B, 007 EXEC-04C, 013 EXEC-09, 019 OPS-00, 025 PMS-12-FC, 031 PMS-15, 037 PMS-14A, 043 PMS-13A, 049 PMS-04, 055 PMS-10, 061 GX-10, 067 OPS-01, 073 OPS-09, 079 OPS-05-FLT, 085 FNB-06, 091 FNB-02, 097 FNB-14, 103 SPA-09, 109 SPA-02, 115 GX-05, 121 WMS-01A, 127 WMS-09A, 133 TS-13, 139 TS-06, 145 TS-12, 151 FIN-04, 157 FIN-03, 163 HR-10, 169 HR-08, 175 APP-06, 181 SEC-03, 187 WEB-02 |

**Why this probably happened:** after file 006 the clusters repeat every 6 files (F, C, D, E, A, B, …). That fits a capture script with 6 browser tabs, where each tab kept showing its first page and later route changes never rendered before the screenshot was taken.

**Of the 11 sister-app files, 3 are raw JSON 404 pages** (`4102-thermal`, `4103-rci`, `4103-genel-kurul`).

**What I could actually audit: 6 ERP screens and 8 working sister-app screens (14 real screens).**

The rest of this report covers those 14 screens in depth. Where a department was never captured, I say so and do not invent findings. For those departments I list:
- the shell and boilerplate defects they will very likely inherit, and
- department-related evidence that does appear in the Campus Pulse tiles and the sister apps.

**Capture checks to add before re-running (P0):**
1. Use a fresh browser context (or a hard `page.goto`) for each route.
2. Wait until the page's screen-code chip text equals the code in the filename (for example `FNB-01`) before taking the screenshot.
3. Fail the run if any two PNGs have the same checksum.
4. Fail the run if the page body is JSON, or if the active sidebar department does not match the filename prefix.

---

## 1. What is visibly wrong at 1600×900

The UI feels **cramped and empty at the same time** for six reasons.

1. **The width is capped, not designed.** The ERP content card stops at about x=1500 and leaves a **dead strip about 100px wide** of beige on the right. The Staff PWA and Guest app sit in a centered column about 1130px wide, leaving **about 230px of empty gutter on each side** (only about 70% of the width is used). Inside those columns, panels hold one small card (Minibar card about 213px wide in a 1106px panel; valet card about 361px), so about 70–80% of each panel is empty. Meanwhile tables squeeze their useful columns, so dates and statuses wrap onto two lines.

2. **About half of each ERP page is the same panel.** Five of the six real ERP screens end with an identical *"Dept 01 Live Maker-Checker & Executive Audit Queue"* panel: 4 identical reservation rows, raw room UUIDs, and the same two buttons. On EXEC-02, EXEC-04A and EXEC-04B it is at least 50% of the visible content. The page's real content is one CRUD table with 1–2 rows.

3. **Cards sit inside cards inside cards.** Page background (beige), then a white page card, then white section cards, then beige tiles inside those, then pills inside the tiles. That is 3–4 levels of borders on a page holding very little data. Each layer adds about 20px of padding, so the screen looks busy while showing almost nothing.

4. **There are three page-header styles in six screens:**
   - Code chip + serif title + inline department subtitle inside a white card (EXEC-01A, 03, 04A, 04B).
   - The same, but with no white card, flush to the left edge, and an offset content grid (EXEC-02).
   - No code chip, serif title, sans subtitle, and tiles that spill out of the white card (Campus Pulse).

5. **Several unrelated typefaces and colour schemes are mixed together.**
   - Fonts: serif display, sans body, and monospace used for buttons, KPIs, currency, meta lines and badges.
   - Colour schemes: the warm Travertine light theme in the ERP, Guest app and Staff PWA headers; a charcoal dark theme in POS/KDS; and **navy blue (#0F1F3A-ish) panels inserted into the light Staff PWA and the dark POS**, which belong to neither theme.

6. **Implementation details and test data show in the UI:**
   - `(PostgreSQL)` in section titles
   - raw UUIDs as room names
   - `{"amt":500}` JSON shown as a "Before State"
   - enums such as `PENDING_FRONT_DESK_ENCODER`, `EQUAL_N_WAYS`, `CLEANING_IN_PROGRESS`
   - random seed suffixes (`QNPLU`, `U-D086558ECA94`, `S-C4B926`)
   - `Rev #1` / `Revision: 1` on dozens of components
   - a simulation speed control (`1x 5x 10x 60x`) on the executive dashboard
   - algorithm names ("Hamilton-Hare Largest-Remainder Kuruş Allocation") on a waiter's POS

The underlying palette (warm stone, deep green, ochre, brick red) is good. The problems are **layout, repeated panels, leaked internals, and two off-palette colour schemes**, not the palette itself.

---

## 2. Wide-screen (1600px) empty space and layout audit

All measurements are approximate, taken from the 1600×900 captures.

### 2.1 ERP shell (:4100), every ERP capture

| Problem | Measured | Fix |
|---|---|---|
| Content card capped and left-aligned | Card x≈60→1500 (≈1440px); **dead beige strip 1500→1600 (100px, 6.25%)** | Remove the max-width below 1760px. Main area: `grid-template-columns: var(--sidebar) minmax(0,1fr)`. Above 1760px, center content with `max-width:1680px; margin-inline:auto`. |
| Content card only as tall as its content | Card ends at y≈630–720 on all 5 CRUD screens; **180–270px of beige below (20–30% of the viewport)** | Remove the outer white card. The travertine background becomes the page. Sections are first-level cards. Main area `min-height: calc(100dvh - 56px)`. |
| Icon rail is 60px wide with no labels | 17+ multi-coloured icons, no text, visible scrollbar in the rail (x≈52–58) because 20 departments overflow 900px | At ≥1440px, use a **labelled 232px sidebar** grouped by department, with a collapsible screen list. At 1024–1439px, a 64px rail with tooltips and a fly-out. Hide the rail scrollbar (`scrollbar-gutter: stable; scrollbar-width: thin`) or move overflow into the department groups. |
| Inner padding is uneven | Header content at x=80; Campus Pulse tiles at x=60 (touching the rail); EXEC-02 at x=60–68 | One padding token: `--page-pad: 32px` horizontal, `24px` vertical, on every page. |
| Usable width with the fix | – | 1600 − 232 (sidebar) − 64 (padding) = **1304px content**: a 12-column grid with 24px gaps, each column ≈87px. |

### 2.2 Per-screen-type layout

| Screen (files) | What happens at 1600 | Exact fix |
|---|---|---|
| **CRUD consoles**: EXEC-02 (cluster C), EXEC-03 (D), EXEC-04A (E), EXEC-04B (F) | One table spread across ≈1390px holding 1–2 rows and 4–9 sparse columns (`—`, `—`, `Yes`, `Yes`). Values float 200–300px apart and their headers are centered over different spots. The add form is hidden behind a full-width "+ Register Terminal … Click to open form" bar. | **Split the 12-column grid into 8 + 4.** Left (8 columns ≈ 856px): the records table with fixed column widths. Right (4 columns ≈ 424px): a sticky inspector panel that is the create/edit form (always visible, no "Click to open form") plus record detail when a row is selected. Remove the full-width disclosure bar. |
| **EXEC-01A** Morning Flash (cluster A) | 4 KPI tiles fill the width (fine). The audit queue below has a Details column ≈520px wide while Reference, Category and Status wrap onto 2 lines. | KPI row: `repeat(4, 1fr)`, tile height 104px. Below: an 8/4 split. Left 8: an exceptions list ("what needs my decision today"). Right 4: departmental pacing vs budget (the EXEC-02 budget data belongs here). Fix table columns per §4.4. |
| **Campus Pulse** EXEC-01B (cluster B) | Header card ends at y≈420. **18+ tiles sit outside the card**, flush with its edges and touching the rail. 5 tiles per row, ≈278px each. Titles wrap to 3 lines. The last row has 3 of 5 slots filled. | Tiles: `grid-template-columns: repeat(auto-fill, minmax(300px, 1fr))`, which gives 4 per row at 1304px. Fixed height 136px. Titles clamped to 2 lines. Group tiles under department headings (Rooms & HK / F&B / Wellness & Thermal / Engineering / Finance & Compliance / Guest) so partial rows end a group instead of leaving holes. Put the tiles inside the page padding, not outside the card. |

### 2.3 Touch POS & KDS (:4101)

| Screen | Measured | Fix |
|---|---|---|
| `4101-pos.png` | Three columns: Floor 30→397 (367px), Menu 415→1071 (656px), Check 1089→1563 (474px). The Floor column holds **one table card (≈162×94px) and is empty from y≈310 to the bottom (≈590px dead)**. The Menu grid holds 4 items (one row of 3, then 1 orphan). The Check column overflows below the fold with stacked Split and NFC panels. | `grid-template-columns: 280px minmax(0,1fr) 440px`, full height. **Left:** a table grid at 2 per row (≈124px squares) showing every table with status colour. **Center:** category tabs (48px tall) above `repeat(auto-fill, minmax(168px,1fr))` item tiles at 112px height (5 per row). **Right:** the check panel `position:sticky; height:calc(100dvh - 52px)`, with line items scrolling and totals plus Pay/Fire **pinned to the bottom**. Move Split-Check and NFC Tap-to-Pay into modal sheets opened from the check footer. Delete the duplicate "Open Floor Checks" card in the center column (see §3). |
| `4101-kds.png` | Content ends at y≈352. **About 61% of the viewport is empty.** Two panels with empty bodies; "No pending tickets…" is plain text. | A KDS should be a horizontal ticket board: `grid-template-columns: repeat(4, minmax(340px,1fr))` with columns **New / In Progress / Ready / Recalled**, each scrolling vertically, full height. The buffet telemetry becomes a 48px status strip at the bottom. The empty state is centered in the board: icon, "All caught up: no tickets for Hot Line", and the time of the last ticket. |

### 2.4 Staff PWA desktop view (:4102)

| Screen | Measured | Fix |
|---|---|---|
| All 3 working screens | Content column x≈228→1366 (≈1138px); **≈228px empty gutter each side** | At ≥1280px use a **two-pane workstation**: `grid-template-columns: 360px minmax(0,1fr)`, `max-width:1520px`. Left pane: attendant/shift card, credit meter, task queue list. Right pane: the active task. On phones, keep the current single column. |
| `4102-hk.png` | The Attendant header (avatar, name, "0.0 / 16.0 Cr") is a small centered cluster in a 1106px card with an empty progress bar. 3 room cards fill one row (fine). **The Minibar Logger has one 213px item card in a 1106px panel (≈80% empty).** | Room cards: `repeat(auto-fill, minmax(300px,1fr))` (3–4 per row). Minibar items: `repeat(auto-fill, minmax(180px,1fr))` grid of compact tiles, or a sticky side drawer for the selected room. Attendant header: left-aligned in the left pane with a full-width credit bar. |
| `4102-valet.png` | Vehicle card 244→605 (≈361px) in a 1106px panel (**≈67% empty**). 5 telemetry tiles use ≈920 of 1106px (≈190px orphan space on the right). 2 basin cards in a 3-column space. | Vehicles: `repeat(auto-fill, minmax(340px,1fr))`. Telemetry: `repeat(5, 1fr)` stretched to full width. Basins: `repeat(auto-fill, minmax(420px,1fr))`. **Move pool telemetry off the Valet screen entirely** (see §3). |
| `4102-maintenance.png` | ≈650px of repeated HK content above the real maintenance form, which starts at y≈740 (below the fold). | Remove the HK content. The defect form goes in the right pane (top of fold). The open work-order queue goes in the left pane. Form fields: 2-column grid `1fr 1fr`, description full width. |

### 2.5 Guest & Owner SuperApp (:4103)

| Screen | Measured | Fix |
|---|---|---|
| All 3 working screens | Column x≈234→1360 (≈1126px). The hero block (≈534px green card plus a 2×2 KPI grid) repeats on every tab and takes y≈80→405 (36% of the viewport) each time. | Container `max-width:1280px` (better proportion than 1126 at 1600). Show the hero **only on My Stay**. Other tabs get a 64px "stay strip" (Room 101 · Ready · Unlock button · balance). |
| `4103-home.png` | One bookable slot ("Private Thermal Hammam 10:00") with a **1048px-wide "Book Slot & Charge to Room" button** | Slots as cards in `repeat(auto-fill, minmax(320px,1fr))`, with the button inside each card (max-width 280px). |
| `4103-guest.png` (Door Key tab) | 3 equal columns: one with key tokens, **two tall empty beige columns** ("Villa Ownership Deeds (0)", "Law 193… Statements (0)") stretching to the bottom of the viewport | Remove the 3-column layout for zero-count groups. Layout `2fr 1fr`: the key credential large on the left; deeds/statements collapsed into compact empty-state cards (≈120px tall) on the right, or hidden on the Door Key tab entirely. |
| `4103-owner-portal.png` | 3 cards in a row, then a **4th orphan card ("Rental Pool Revenue…") alone on a new row (2/3 of the row empty)** | `grid-template-columns: repeat(2, 1fr)` for the 4 statutory cards (a 2×2 grid), or `repeat(4,1fr)` at ≥1440px with a sticky action row. |

---

## 3. Repeated and unnecessary sections

| # | Repeated section | Where it appears (exact files) | Why it is a problem | Replace with |
|---|---|---|---|---|
| **R1** | **"Dept 01 Live Maker-Checker & Executive Audit Queue (EXEC-xx)"**: the "Live Revision #1 \| Business Date … \| Reservations: 4 \| Folios: 0 \| Outbox: 0" line, *Approve Proposal* and *Download Executive Audit PDF* buttons, and the same 4 rows (RES-LTB-104, RES-LTB-103, RES-NRV-ARRIVAL-, PNR-DEFAULT-1) | Every file in clusters **A, C, D, E, F** (160 files; see §0), including `4100-001-EXEC-01A`, `4100-003-EXEC-02`, `4100-004-EXEC-03`, `4100-005-EXEC-04A`, `4100-006-EXEC-04B`. Only the code suffix in the title changes. | Takes 50–60% of each screen. Has nothing to do with budgets, terminals or profit centers. On **EXEC-03 it sits under the page's own Maker-Checker inbox, with a different table layout**, so there are two approval queues on one page. "Approve Proposal" has no selection model (no checkboxes), so it is unclear what it approves. | **Remove it from every screen except EXEC-03.** Replace it with a global header **"Approvals (4)" badge that opens a right-hand drawer** (480px). On EXEC-03, merge both tables into one inbox with Approve/Reject on each row. Department screens may show a single line: "2 pending approvals for this screen →". |
| **R2** | Department subtitle "Executive Management, Platform Administration & Governance" next to each title | `4100-001`, `-003`, `-004`, `-005`, `-006` (all A/C/D/E/F files) | Repeats the department on every page. Pushes the title line to ≈1110px. | A breadcrumb above the title: `Executive › Governance › EXEC-03`. |
| **R3** | `(PostgreSQL)` suffix plus "N record(s)" pill plus "+ Add … / Click to open form" bar | EXEC-02, EXEC-03, EXEC-04A, EXEC-04B (clusters C, D, E, F) | Database names in the UI, plus three rows of chrome before any data. | Section title only ("Shift Terminals"). Count in the tab or title ("Shift Terminals · 1"). A primary "+ Register terminal" button in the section header. Form in the right inspector panel (§2.2). |
| **R4** | Liveness indicators: "● Live" header pill, "Live Operations", "Live Campus Pulse", "Live Telemetry … Live", "PG LIVE ·" on every tile, "Live Revision #1" | All ERP clusters; Campus Pulse (B) shows 20+ of them | Visual noise. "Live" means nothing if every element says it. | One connection-status dot in the global header. Show "stale"/"offline" only when the data is actually stale. |
| **R5** | Campus Pulse tile body **"PG LIVE · 3 Folios · 0 Open Tickets · Rev #1"** under unrelated titles (Geothermal Loop W03, Kitchen KDS W09, Devremülk Funnel W10, KMK Aidat W11, WMS Cold-Chain W13, HK Pantry W14) | Cluster B (32 files, e.g. `4100-002-EXEC-01B`) | Placeholder metric. A Legionella strip that reports "3 Folios" is meaningless. Progress bars have no scale or label. | One real KPI per tile (e.g., W03: "Return temp 61.2 °C ✓ ≥ 50 °C"; W13: "2 lots expire < 72h"), a status colour, and a sparkline. If there is no data: "No feed configured", greyed out. |
| **R6** | "Property Pulse Summary" chip row (Date / Folios / Reservations / Requests) | Cluster B | Repeats the 4 KPI cards directly above it. | Remove. Put the business date in the global header. |
| **R7** | **The housekeeping block** (Attendant header, "Assigned Rooms", "Quick Corridor Actions (Narven Main Thermal Block · 101)", "Minibar Consumption Logger", "Live Turnover & Minibar Sync Ledger") | `4102-hk.png` (where it belongs) **and `4102-maintenance.png` (where it does not)**. On Maintenance it shows "0 Rooms Assigned", an empty "Assigned Rooms" panel, an empty Minibar logger, and the 3-room HK ledger. | This is the HK-block-on-unrelated-screen pattern. It pushes the real maintenance form below the fold. "Quick Corridor Actions" is hardcoded to room 101 on both tabs. | The Maintenance tab shows only: work-order queue, defect form, asset lookup, and the HK reclean interlock status as one chip. |
| **R8** | **Pool-plant telemetry** (Free Cl / Combined Cl / pH / ORP / Geothermal temp tiles, BASIN-MAIN-01 and POOL-THERMAL-MAIN cards) and the "Live Pool Plant Telemetry & Valet Retrieval" combined ledger | `4102-valet.png` | Pool chemistry has no place on the valet workstation. Meanwhile the real Thermal Pool tab is a 404 (`4102-thermal.png`). | Move all pool content to `/thermal` (fix the route). The Valet screen keeps vehicle custody only. |
| **R9** | Valet vehicle shown twice: the ledger row (UUID + plate + PARKED) **and** the vehicle card (plate + PARKED + Bay); the bay shown twice in the card ("Bay BAY-A1 · Hook #7" and "Bay: BAY-A1") | `4102-valet.png` | Duplicate information. | One vehicle card: Plate (large) · Bay A1 / Hook 7 · status chip · actions. |
| **R10** | Status shown twice in HK ledger rows: status chip "INSPECTED" next to a button also labelled "INSPECTED" | `4102-hk.png`, `4102-maintenance.png` | Unclear which is state and which is action. | One status chip plus a segmented action control: `Dirty · Clean · Inspected`, with the current state selected. |
| **R11** | **Guest hero and 4 KPI cards** (Welcome, Guest / Tap to Unlock 101 / Live Stay Folio ₺0.00 / Assigned Suite 101 / Ownership Period 5 · Week 5 / Deed Share 1/24) | `4103-home.png`, `4103-guest.png`, `4103-owner-portal.png`: identical on all three tabs | 36% of the viewport repeats on each tab. "Tap to Unlock" appears on the Ownership tab. | Hero on My Stay only. A 64px stay strip elsewhere (§2.5). |
| **R12** | POS check shown twice: right-hand "Table 14 (Pine Terrace)" check panel **and** center "Open Floor Checks (1) → Table 14" card with the same 2 lines and total | `4101-pos.png` | Two places to fire/settle the same check. Fire actions appear twice ("Fire Course 1 / Fire Course 2 / Fire to Kitchen" and the "Fire Course" button on the check card). | Remove the "Open Floor Checks" card. Open checks are the table tiles on the floor plan. One fire control in the check footer. |
| **R13** | POS table context shown twice at the top: "Table 14 (Pine Terrace) · 4 Covers" **and** "Table 14 (Pine Terrace) (4p)" chips | `4101-pos.png` | Redundant. | One context chip. Make the second slot the guest/room link. |
| **R14** | Empty panels with headers only: KDS "Live KDS Status Ledger" (empty body), "FNB-04 Open-Buffet…" (empty body), Staff "Assigned Rooms" (empty), "Minibar Consumption Logger" (empty) | `4101-kds.png`, `4102-maintenance.png` | Panels with no content and no explanation. | Collapse empty panels into one designed empty state per screen. |

---

## 4. Cross-screen visual inconsistencies

### 4.1 Theme and colour breaks

| Issue | Where | Severity | Fix |
|---|---|---|---|
| **Navy panels in the light Travertine theme** | `4102-hk` and `4102-maintenance` (Turnover Ledger rows, defect form), `4102-valet` (workstation banner, vehicle card, 5 telemetry tiles, 2 basin cards) | **P0** | Replace navy with a Travertine "inset" surface (`#EFEBE3`, 1px `#E2DCD0` border, deep-green ink). For the "active workstation" banner, use a deep-green (`#1F4D45`) bar with cream text, or a 4px left accent on a white card. |
| **Contrast failures on navy** (text effectively invisible) | Ledger room names ("Narven Main Thermal Block · 101") in dark ink on navy (≈1.3:1). Telemetry values ("1.60 ppm ● OK", "7.35", "720 mV", "39.5 °C") in dark green on navy (≈1.5:1). Basin titles ("BASIN-MAIN-01 (THERMAL_POOL)") in brown on navy. Valet card "Bay BAY-A1 · Hook #7". Maintenance form title, field values and placeholders in navy on navy. | **P0 (WCAG 1.4.3 failure)** | Fixed by the surface swap above. Target ≥4.5:1 for body text and ≥3:1 for large numbers. Verify with tokens, not ad-hoc colours. |
| **Navy panel inside the dark charcoal POS** | `4101-pos` "Zero-Residual Split-Check & Seat Modifier Waterfall" (navy fill, bright blue border) | P1 | POS dark theme ("Travertine Night"): surface `#23221F`, raised `#2B2A26`, border `#3A3832`, accent sage `#6FAF98`. No blue anywhere. |
| **POS/KDS fully dark while the rest of the product is Travertine daylight** | `4101-pos`, `4101-kds` | P1 (decide) | A dark theme is acceptable for touch POS and KDS in low-light venues, but it must be a **defined token set derived from Travertine** (warm charcoal, sage, ochre), with the same radii, type scale and chips. Offer a daylight mode toggle for daytime terrace service. |
| **Unstyled native `<select>`** in the dark POS ("2-Way Split (Seats 1-2)") | `4101-pos` | P1 | Use a custom select or segmented control (2 / 3 / 4 / by seat) with 48px targets. |
| **Multi-coloured icon rail**: orange, teal, purple, red, green, amber icons on beige tiles | All ERP files | P1 | Monochrome ink icons (`#5E5B53`). The active item gets a deep-green fill and cream icon. Department colour only as a 3px dot, if at all. |
| **Two KPI card styles**: beige inset tiles with mono values (EXEC-01A) vs white bordered cards with sans values and progress bars (Campus Pulse) | Clusters A vs B | P1 | One `<KpiCard>`: white surface, 12px radius, label 12px muted, value 28px sans semibold with tabular numbers, delta and sparkline row. |
| **Semantic colour misuse**: "Open Guest Ledger (A/R) 10540.00 TRY" in alarm red; "Total Posted Revenue" in ochre; Occupancy and ADR in green regardless of value | EXEC-01A | P2 | Neutral ink for values. Colour only the **delta/threshold** chip (green up, red down vs budget). |
| **Destructive buttons look neutral**: "Delete" is a white outlined button identical to "✓ Approve" and "PDF" | EXEC-02/03/04A/04B | P1 | Delete becomes a ghost-danger button (brick `#A23B2F` text, red tint on hover) behind a ⋯ row menu, with a confirmation dialog. |
| **Pill and chip styles differ**: mono grey pill ("1 record"), green rounded-rect ("Confirmed"), rounded pills ("Cleaning Started"), outlined mono boxes ("Statement Rev #0", "40.0°C Termal"), uppercase enum chips | All ports | P1 | One chip component in 4 tones (neutral/success/warning/danger), 22px tall, 6px radius, 12px sans medium, sentence case. |

### 4.2 Typography

| Issue | Where | Fix |
|---|---|---|
| **Monospace used too widely**: buttons ("Approve Proposal", "Download Executive Audit PDF", "Download Fiscal Adisyon PDF"), KPI values, currency, meta lines, chips, totals | ERP A/C/D/E/F, POS, PWA, Guest | Mono **only** for identifiers (PNR, plate, terminal code, folio number). Everything else in sans with `font-variant-numeric: tabular-nums`. |
| **Serif used at small sizes**: "Assigned Rooms" (≈15px serif bold, PWA), Guest section titles ("Private Family Baths & Thermal Suites", ≈15px serif bold), POS "Table 14 (Pine Terrace)" | PWA, Guest, POS | Serif only for H1 (≥26px) and the guest hero. Section titles in 16px sans semibold. |
| **Buttons mix fonts in one row**: "Approve Proposal" (mono) next to "✓ Approve" (sans) | ERP A/C/D/E/F | All buttons: sans, 14px, medium weight. |
| **Uppercase eyebrow labels only in Guest** ("GUEST FOLIO & CHECKOUT", "CO-OWNER DEED & FINANCIAL STATEMENT", "VERIFIED STAY & STATUTORY…") | `4103-*` | Keep eyebrows (they suit the guest brand) but make them 11px, +0.08em letter-spacing, muted. Do not use them in the ERP. |
| **Title line too long**: chip + 26px serif title + subtitle in one baseline row of ≈1100px | ERP | Breadcrumb row (12px), title row (H1 + actions on the right), optional description (14px muted, max 72ch). |

### 4.3 Navigation, header and shell differences across the 4 ports

| Aspect | :4100 ERP | :4101 POS/KDS | :4102 Staff | :4103 Guest | Fix |
|---|---|---|---|---|---|
| Brand | "● Narven Resort" (serif) | "● Main Restaurant · POS-01" (serif) | "● Narven Staff" (serif) | "● **Panoptesh** Resort" (serif) | One property brand token. "Panoptesh" looks like a typo or stale tenant name; use the tenant name everywhere and the app role as a small secondary label ("Narven · Staff"). |
| App switcher | ERP / POS / Staff / Guest pills | POS / KDS only | none (in-app tabs) | none | Staff-facing apps (ERP, POS, Staff) share a single ⌘-menu "Switch app". The Guest app is never linked from staff UIs except as "Preview guest view". |
| Primary nav | Icon rail on the left, no labels | Top-right toggle | Top-right tabs, filled green active state | Top-center tabs, tinted active state | Two patterns only: **left sidebar** for ERP; **top tabs** for task apps (POS, Staff, Guest). Active state: deep-green filled pill everywhere. |
| Header height | 56px | ≈52px | ≈52px | ≈60px | 56px everywhere. |
| Header right side | "?", "● Live", "SU superadmin · Superadmin" | – | – | "Valued Guest", "Sign Out" | ERP user chip shows name and role, not "superadmin · Superadmin". Guest: show the actual guest name ("Deniz Arslan"), not "Valued Guest". |
| Global search | ✓ center (≈440px) | ✗ | ✗ | ✗ | Fine for the ERP. Widen to 560px at ≥1440px. |
| Scrollbars | Visible scrollbar in the rail and on the page right edge | – | Visible on the right | Visible on the right | Use `scrollbar-gutter: stable` on the root so content does not shift. Use thin scrollbars styled to the theme. |

### 4.4 Table quality (all ERP CRUD and audit tables)

1. **Headers are centered while cells are left- or right-aligned.** For example, "Terminal Code" is centered at x≈228 but its value starts at x≈93. "Daily Budget (TRY)" header is centered at ≈798 but the value ends at ≈962. **Rule:** text columns left-aligned (header and cell); numeric columns right-aligned (header and cell); actions right-aligned.
2. **Mid-token wrapping:** `2026-12-26 → 2026-` / `12-28`, `RES-NRV-` / `ARRIVAL-`, the pill "Checked" / "In" broken across 2 lines with a torn background, "Reservation" / "Audit". **Rule:** `white-space:nowrap` on dates, codes, chips and money. Allow wrapping only in a single "description" column, clamped to 2 lines with a tooltip.
3. **Suggested column widths for an audit/reservation table at 856px (8 columns):** Ref 128 · Guest 200 · Room 72 · Stay 176 (`26–28 Dec`) · Status 120 · Actions 160 (sticky right).
4. **Money formatting is inconsistent:** `₺7586.67`, `11100.00 TRY`, `₺110.00`, `16150.00 TRY`, `180000.00`, `14909.14 TRY`. **Rule:** use `Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'})` everywhere, giving `₺180.000,00`, or `180.000 ₺` in dense tables. Never omit thousands separators.
5. **Row actions don't match state:** "✓ Approve" appears on rows that are already Confirmed or Checked In. EXEC-03's real *Pending* proposals offer only "Delete". Swap this: pending proposals get Approve/Reject; confirmed records get nothing, or a "View" link.
6. Row height ≈49px with 2-line wraps. Target 44px single-line rows, plus a zebra or hover tint (`#FAF8F4`).

### 4.5 Code junk, raw IDs, enums, broken and empty states (complete list)

| Junk | File(s) | Replace with |
|---|---|---|
| `Room: efca7af3-ef1c-5731-ad47-7d5c17071b9d`, `70f5a4c3-72e8-5086-8717-85fe719e3b0d` | All A/C/D/E/F files (audit queue Details) | Room number ("Room 101"); keep the UUID in a copy-on-hover tooltip for admins only |
| `e63bbb4a-5552-4114-ab4f-7836f9bcada9` as the row label | `4102-valet` | Plate + guest name + room |
| `{"amt":500}` → `{"amt":0}`, `{}` → `{}` (Before/After State (JSON)) | Cluster D (`4100-004-EXEC-03` …) | A human diff: "Amount ₺500,00 → ₺0,00". Empty `{}` rows shown as "No field changes (comment only)". |
| Reason codes `Err`, `Void Mgr Err` | Cluster D | A reason-code lookup label ("Posting error", "Manager void – error") |
| `(PostgreSQL)` in titles | Clusters C, D, E, F | Remove |
| Seed suffixes: `TERM-QNPLU`, `SPA Qnplu`, `Thermal Wing QNPLU`, `34TSTQNPLU`, `U-D086558ECA94`, `Thermal S-C4B926` | E, F, `4102-hk`, `4102-maintenance`, `4102-valet`, `4103-guest` | Clean seed data (real room numbers, realistic plates) |
| `RES-NRV-ARRIVAL-` (trailing hyphen), `PNR-DEFAULT-1`, "Misafir Genel" | All A/C/D/E/F | Clean seeds. A blank segment in a generated reference is a data bug. |
| `PENDING_FRONT_DESK_ENCODER`, `BLE_KEY_ISSUED`, `DEPOSITED_RCI` | `4103-guest`, `4103-owner-portal` | "Key being prepared at Front Desk", "Digital key ready", "Deposited to RCI" |
| `CLEANING_IN_PROGRESS`, `INSPECTED`, `UNASSIGNED · RFID: PENDING`, `VACANT · Vacant`, `OCCUPIED · Vacant` | `4102-hk`, `4102-maintenance` | "Cleaning", "Inspected", "No attendant · RFID tag pending"; one occupancy label, and resolve the "Occupied · Vacant" contradiction |
| `THERMAL_POOL`, `BASIN-MAIN-01 (THERMAL_POOL)` | `4102-valet` | "Main Thermal Basin" |
| `EQUAL_N_WAYS`, "Hamilton-Hare Largest-Remainder Kuruş Allocation", "ZERO-RESIDUAL VERIFIED" | `4101-pos` | "Split evenly · 3 checks · totals match ✓" |
| "Real-Time GN 1/1 Load-Cell Telemetry & M03 Shallow GN 1/2 Waste-Reduction Optimizer", "M03: No Live GN Telemetry" | `4101-kds` | "Buffet pans: sensor offline" |
| `Rev #1`, `Revision: 1`, `Live Revision #1`, `Statement Rev #0` | B, all A/C/D/E/F, all 4102, `4103-guest` | Remove from user-facing UI (admin debug overlay only) |
| `1x 5x 10x 60x` simulation speed control | Cluster B | Remove from production. Gate behind a demo/dev flag. |
| `86'D / LOW STOCK ALERT:` with nothing after the colon | `4101-kds` | Hide when empty, or "No 86'd items" |
| `Eligible Deed Contract: – (–)` | `4103-owner-portal` | "No contract on file" plus a link |
| `+1 Cr —` (orphan dash) | `4102-hk` | "+1 credit" (hide the dash) |
| `· ·` empty separators | `4102-hk`/`-maintenance` ledger rows | Skip null segments when joining |
| Empty white chip | `4102-valet` vehicle card (x≈392,y≈454); `4101-pos` NFC header (x≈1540,y≈789) | Remove or fill |
| A 38× quantity of one dish on a 4-cover table (₺16.150) | `4101-pos` | Clean seeds. Add a quantity sanity warning (>10× per cover). |
| "2-Way Split (Seats 1-2)" selected but **3** split checks shown (S1/S2/S3) | `4101-pos` | Fix the state binding. Show the split count in the label. |
| **Raw JSON 404 pages** in the browser ("Okunaklı hale getir" is Chrome's own JSON pretty-print checkbox): `{"error":"Not Found","pathname":"/thermal"}` and `{"ok":false,"error":"Route not found: /rci"}` / `/genel-kurul"}` (**two different error formats**, so two different servers answer deep links) | `4102-thermal`, `4103-rci`, `4103-genel-kurul` | Add an SPA history fallback so deep links serve the app shell. A branded, in-shell 404 with "Back to Rooms" / "Back to My Stay". Add RCI and Genel Kurul to the Guest/Owner nav (they have no tab today). |

### 4.6 Data that contradicts itself across screens

| Contradiction | Files |
|---|---|
| Occupancy **33.3% (1/3)** on EXEC-01A vs "**0 of 3** suites occupied (0%)" on Campus Pulse | A vs B |
| RevPAR **₺7586.67** with ADR **₺0.00** and 0% occupancy. RevPAR cannot exceed ADR × occupancy. EXEC-01A shows RevPAR 0.00. | B vs A |
| Reservations **4** (queue meta) vs **8** (Campus Pulse) | A/C/D/E/F vs B |
| Folios **0** (queue meta) vs **3** open folios (Campus Pulse) vs "Confirmed: 3" | A/C/D/E/F vs B |
| "0 Rooms Assigned" while the "Cleaning Started" chip is active | `4102-maintenance` |
| "Thermal Pool Plant Sensors (0)" right above 5 live sensor tiles | `4102-valet` |
| "101 · Ready for Arrival" next to "Near your door · Activated at Check-In" | `4103-*` |
| "Total Posted Revenue 11100.00, Rooms 0.00" while 1 room is in-house | A |

These matter for UX, not just data quality: an executive who sees two different occupancy figures stops trusting the whole dashboard. Every KPI should come from one shared selector per business date.

### 4.7 Privacy and security issue (P0)

`4103-guest.png` (the Guest app, signed in as "Valued Guest", room 101) lists **"Mobile Check-Ins & BLE Key Tokens (4)"**, showing **other guests' names and reservations**: Deniz Arslan (RES-LTB-104), Deniz Arslan (RES-LTB-103), and Prof. Dr. İrem Çelik (Thermal S-C4B926). A guest-facing app must show only the authenticated guest's own credentials. This needs a server-side fix (scope the query to the guest's own data), not just a UI change.

---

## 5. Fix plan by port and department

### 5.1 Global ERP shell and layout grid (:4100)

- [ ] **Shell grid.** `body{display:grid;grid-template:56px 1fr / var(--sb,232px) minmax(0,1fr)}`. No content max-width below 1760px. Above that, `max-width:1680px` centered.
- [ ] **Remove the outer white page card.** Page background `--bg:#F4F1EA`; sections are cards (`--surface:#FFF`, 1px `--border:#E4DED3`, 12px radius, shadow `0 1px 2px rgba(31,42,39,.04)`). At most **2 levels of nesting**.
- [ ] **Labelled sidebar** at ≥1440px: departments as collapsible groups, screen codes as muted suffixes, monochrome icons, active state deep green. Rail mode at <1440px with tooltips. No visible scrollbar.
- [ ] **One `<PageHeader>`:** breadcrumb, then H1 (serif 28px) with a screen-code chip *after* the title (mono 11px, muted), then actions aligned right. Sticky. Retrofit EXEC-02 and Campus Pulse to it.
- [ ] **One 12-column content grid,** 24px gap, 32px padding. Two layout presets:
  - `Console` = 8/4 (records table + sticky inspector form)
  - `Dashboard` = KPI row of 4 × 3 columns, then 8/4
- [ ] **Remove the Maker-Checker boilerplate (R1)** from every screen. Add the global "Approvals" badge and drawer.
- [ ] **Shared `<DataTable>`:** alignment rules, nowrap tokens, sticky header, sticky action column, row ⋯ menu for Delete, 44px rows, tabular numbers, tr-TR currency, designed empty state ("No terminals registered yet · Register terminal").
- [ ] **Shared `<KpiCard>`, `<Chip>` and `<Button>`** (sans only; primary/secondary/ghost/danger; 36px for desktop, 48px for touch).
- [ ] **Remove leaked internals:** "(PostgreSQL)", Rev counters, UUIDs, enum strings, JSON. Add a lint or test that fails on UUID regexes and `[A-Z_]{6,}` tokens in rendered text.
- [ ] **One "Live" indicator** in the header.
- [ ] **Business date and property** shown in the header ("Narven Resort · 25 Nov 2026"), not repeated in each panel.

### 5.2 Department by department (:4100)

> I could inspect only EXEC directly. For every other department, the "Observed" line states what its files actually contain. Items marked **(inherited)** are shell and boilerplate defects that will very likely appear once the real screens render, because the queue title is templated per screen code. Items marked **(evidence)** come from Campus Pulse tiles or sister apps that show that department's data. **Every department needs a re-capture before its own audit can be done.**

**EXEC: Executive (18 files, 6 unique: 01A, 01B, 02, 03, 04A, 04B; 04C and 05–14 never captured)**
- [ ] **EXEC-01A:** keep the 4 KPI cards and fix their semantics (§4.1). Replace the audit queue with a "Decisions today" exception list. Add budget-vs-actual pacing on the right (4 columns).
- [ ] **EXEC-01B Campus Pulse:** put the tiles inside the page padding; grid `minmax(300px,1fr)`; group by department; one real KPI per tile; remove Property Pulse chips (R6) and the simulation speed control; fix RevPAR/ADR/occupancy consistency.
- [ ] **EXEC-02 USALI BI:** the title promises a "BI Studio & AI Query Copilot", but the page is a 1-row budget table. Build the 8/4 layout: left, a USALI departmental P&L (Rooms/F&B/Spa/Other × Actual/Budget/PY/Var%); right, a Copilot query panel with suggested prompts. Budget CRUD moves to a "Targets" tab. Retrofit the header.
- [ ] **EXEC-03 Maker-Checker:** merge the two tables. Columns: Screen · Action · Target · Reason (label) · Impact (₺, right-aligned) · Change (human diff) · Requested by/at · Status chip · Approve / Reject. Add a 4-column inspector showing the full diff and the audit trail.
- [ ] **EXEC-04A Tenant Seat / Terminals:** the title promises Seats and Subscription, but only Terminals render. Add tabs: Seats · Terminals · Subscription. Terminals table: Code · ÖKC IP · ÖKC Serial · Kale USB · OCR · Last seen · ⋯. Show "Not set" in muted italics instead of "—".
- [ ] **EXEC-04B Composable Sub-Facility:** clean seed names (QNPLU). e-Adisyon "No" becomes a toggle chip. Right-align Dept No including its header.
- [ ] Re-capture EXEC-04C, 05, 06A, 06B, 07–14.

**PMS: Property Management (38 files, 0 unique; all show EXEC clusters A–F)**
- [ ] Re-capture all 38 (PMS-01…17, 12-RTE/POL/CAL/FC/GRP/PKG/AGE, 02-RES/DEP/WL, 14A/B/C/INB/SPO/CORP, 13A/B, 03-OUT, 05-HIST, 06-CLS, 10-IA).
- [ ] (inherited) R1 queue removal, header unification, table rules, tr-TR currency.
- [ ] (evidence) Room identity: never render a room UUID. The audit queue proves room labels are currently UUIDs; the HK cards show `U-D086558ECA94`. PMS must own a canonical `roomLabel` (e.g., "101 · Thermal Suite").
- [ ] (evidence) PMS-08 Valet/Bellboy appears in `4102-valet`: one vehicle card per car, plate in mono, no UUID, bay/hook in one line.
- [ ] Planned layouts once captured: the room rack/tape chart (PMS-02/03) should use **full width** (`grid-template-columns: 180px repeat(14, minmax(80px,1fr))`) with the inspector as an overlay drawer, not a column. Rate and calendar screens (12-CAL/RTE) use full width too.

**SLS: Sales (2 files: SLS-01 → B, SLS-02 → D)**
- [ ] Re-capture. (inherited) shell fixes.

**OPS: Operations / Housekeeping / Engineering (17 files, 0 unique)**
- [ ] Re-capture OPS-00…09 and OPS-05-PM/LEG/NRG/PTW/FLT/GRD.
- [ ] (evidence, `4102-hk`/`-maintenance`) HK statuses as plain labels; the Dirty/Clean/Inspected segmented control; remove contradictory "OCCUPIED · Vacant"; never inject the HK block into Maintenance (R7).
- [ ] (evidence, Campus Pulse W03 "Geothermal Loop, Boiler & Legionella Safety Strip", W14 "Housekeeping Block Pantry Linen Par") replace the "3 Folios · 0 Open Tickets" placeholder with real compliance KPIs (return temp ≥ 50 °C, last flush date, par % per pantry).
- [ ] (evidence, `4102-valet` telemetry) OPS-05-LEG / pool chemistry tiles: Travertine surfaces, readable values, threshold chips.

**FNB: Food & Beverage (12 files, 0 unique)**
- [ ] Re-capture FNB-01, 02, 03, 05, 06, 07, 09–14.
- [ ] (evidence, `4101-pos`/`-kds`) menu item naming and pricing consistent with POS; dish quantity sanity checks; 86'd list UI with a real empty state.
- [ ] (evidence, Campus Pulse W09 "Main Kitchen Course-Paced KDS & Open-Buffet Replenishment") real KPIs: tickets in queue, average ticket time, buffet pans below 25%.

**SPA: Spa & Thermal (14 files, 0 unique)**
- [ ] Re-capture SPA-01…13 and 04B.
- [ ] (evidence, `4103-home` hammam slot, `4102-valet` pool tiles) slot cards with capacity, mineral, temperature and price; the chemistry dashboard belongs here or in OPS-05, not on the Valet tab.
- [ ] (evidence, Campus Pulse W04 "5D Thermal Spa, Pools & Aile Banyoları Turnaround Matrix") turnover matrix as a cabin × time-slot heatmap at full width.

**TS (15 files, 0 unique: TS-01…14, 08A/B)**
- [ ] Re-capture. (inherited) shell fixes.

**GX: Guest Experience (14 files, 0 unique)**
- [ ] Re-capture GX-01…16.
- [ ] (evidence, Campus Pulse W12 "Online Turnstile (GX-04)…" and W15 "In-Stay Pulse (GX-10), Call Center (CRO) & WhatsApp SLA Triage" showing "1 HK Tasks · 3 Campus Units") real SLA KPIs: open requests, breached SLAs, median response time.

**CRM: no files exist.** Add CRM routes to the capture manifest.

**FIN: Finance (12 files, 0 unique)**
- [ ] Re-capture FIN-01…05, 09, 12, 12A, 13, 15–17.
- [ ] (evidence, Campus Pulse W05 "Multi-VKN Cash, Folio & Outlet POS Live Revenue Ticker", W06 "Dual KBS… UBL-TR E-Doc & Logo REST API Outbox Health", W11 "634 KMK Aidat…") one real number per tile (outbox queue depth, failed e-documents, aidat delinquency in ₺).
- [ ] (inherited) tr-TR currency; numbers right-aligned in tables; a human diff for any change log.

**WMS: Warehouse (15 files, 0 unique)**
- [ ] Re-capture WMS-01A/B, 02–13.
- [ ] (evidence, Campus Pulse W13 "WMS Cold-Chain HACCP, 72h Şahit Numune & FEFO Expiry Strip") an expiry strip as a timeline of lots expiring within 72h; a threshold chip on cold-chain temperature.

**HR: Human Resources (12 files, 0 unique)**
- [ ] Re-capture HR-01, 02, 03A/B, 04, 05, 07–12.
- [ ] (evidence, Campus Pulse W06 "2 Staff Accounts", W17 "PDKS Shift Attendance, SGK Gate…") on-shift count vs roster, late check-ins.

**APP / CMS / KSK / WEB (APP 7, CMS 1, KSK 1, WEB 3 files, 0 unique)**
- [ ] Re-capture. KSK (Kiosk) and WEB likely have guest-facing previews; align them to the Guest app tokens (§5.5), not the ERP chrome.

**SEC: Security (6 files, 0 unique)**
- [ ] Re-capture SEC-01…06. (evidence, Campus Pulse W12 "Main Gate ANPR Monitor") plate feed with timestamps; plates in mono.

**MED: Medical (1 file: MED-01 → B)**
- [ ] Re-capture. Treat as a privacy-sensitive surface: mask names by default.

**MKT: Marketing (4 files, 0 unique)**
- [ ] Re-capture MKT-01…04.

### 5.3 Touch POS & KDS (:4101)

**POS (`4101-pos.png`)**
- [ ] Layout `280px | 1fr | 440px`, full height, check panel sticky with the footer pinned (Subtotal, VAT, Total, **[Fire] [Pay]**).
- [ ] Floor: full table grid with status colours (Free / Seated / Ordered / Bill requested). Remove the duplicate top chips (R13) and the "Open Floor Checks" card (R12).
- [ ] Menu: category tabs 48px tall (currently ≈32px, below touch minimums); item tiles 112px tall, 5 per row; price in sans tabular numbers with ₺ prefix, consistent with the check.
- [ ] Check lines: quantity badge, name, modifiers, price; swipe or ⋯ for void/comp (PIN). Move "Seat Modifiers & Manager Void/Comp" there.
- [ ] Split-check becomes a modal sheet. Remove algorithm jargon; segmented control for the split count; resulting checks as cards with a Pay button each; fix the 2-way/3-check mismatch.
- [ ] NFC Tap-to-Pay becomes a step in the Pay sheet. Remove the empty chip.
- [ ] "Unassigned Operator": block ordering until an operator PIN is entered (full-screen PIN pad). Show the operator name in the header.
- [ ] Replace navy with Travertine Night tokens. No mono on buttons.

**KDS (`4101-kds.png`)**
- [ ] Full-height ticket board (4 state columns). Tickets: table, server, elapsed timer (colour turns amber at 8 min and red at 12 min), items with modifiers, a 64px "Bump" button.
- [ ] Resolve "Station: KDS-HOT-LINE" vs the active "All Stations" filter; station tabs 48px tall.
- [ ] 86'd strip shows items or hides. Buffet telemetry becomes a footer strip with a plain-language status.
- [ ] Designed empty state centered in the board.

### 5.4 Staff PWA, desktop view (:4102)

- [ ] **Two-pane layout** at ≥1280px (`360px | 1fr`, max 1520px). Phone layout unchanged.
- [ ] **Remove all navy surfaces** (ledger rows, banners, telemetry, forms). Travertine inset surfaces; contrast ≥4.5:1.
- [ ] **HK (`4102-hk`):** room cards show "101 · Thermal Suite" as the title (no block name repetition, no hash IDs); one occupancy label; segmented status control; the "Ready for Guest" confirmation state styled consistently with the "Mark Clean" primary button. The Minibar logger becomes an item grid opened from the selected room. The Turnover ledger becomes a compact table (Room · Status · Attendant · RFID · Actions), not navy bars.
- [ ] **Maintenance (`4102-maintenance`):** remove HK content (R7). Left pane: work-order queue with severity chips. Right pane: defect form (2 columns, light inputs, visible labels and placeholders); "CMMS ↔ HK Interlock" as an inline info chip.
- [ ] **Valet (`4102-valet`):** vehicle cards only; remove the UUID row, the pool telemetry (R8) and duplicated bay info (R9); actions "Retrieve to curb" (primary) and "Hand keys" (secondary).
- [ ] **Thermal Pool (`4102-thermal`): fix the 404.** SPA fallback so `/thermal` serves the app; move pool telemetry here; branded in-app 404.
- [ ] Header: tab active states consistent; "Synced" chip is fine; add the attendant's name next to the brand.
- [ ] Serif "Attendant"/"Assigned Rooms" becomes sans 16px semibold.

### 5.5 Guest & Owner SuperApp (:4103)

- [ ] **P0 privacy:** the Door Key tab must list only the signed-in guest's credentials (server-side scoping).
- [ ] **Brand:** fix "Panoptesh Resort" to the tenant brand used elsewhere.
- [ ] Container 1280px. **Hero on My Stay only** (R11); 64px stay strip elsewhere.
- [ ] Personalise: "Welcome, Deniz" instead of "Welcome, Guest" / "Valued Guest".
- [ ] Fix the contradictory hero status (Ready for Arrival vs Activated at Check-In).
- [ ] **Spa & Baths:** slot cards in a grid; CTA inside each card (max 280px); filters (date, party size).
- [ ] **Door Key:** a large key credential card (status in plain language, "Unlock" button, "How it works"); deeds and statements removed or compact empty states (§2.5).
- [ ] **Ownership & Tapu:** 2×2 statutory card grid; replace `DEPOSITED_RCI` and "– (–)"; key-value rows in sans with tabular numbers, mono only for the period code.
- [ ] **RCI (`/rci`) and Genel Kurul (`/genel-kurul`) are 404s with JSON bodies.** Implement the routes (or redirect into the Ownership tab sections) and add them to the nav: Ownership ▸ Tapu / Aidat / RCI / Genel Kurul (general assembly: agenda, proxy, voting, minutes).
- [ ] Section titles: 16–18px sans semibold, with the muted uppercase eyebrow kept for guest warmth.

### 5.6 Proposed Warm Travertine tokens (to replace ad-hoc colours)

| Token | Daylight (ERP, Staff, Guest) | Night (POS, KDS) |
|---|---|---|
| `--bg` | `#F4F1EA` | `#1A1917` |
| `--surface` | `#FFFFFF` | `#23221F` |
| `--surface-inset` | `#EFEBE3` | `#2B2A26` |
| `--border` | `#E4DED3` | `#3A3832` |
| `--ink` / `--ink-muted` | `#1F2A27` / `#6B6860` | `#EDE9E1` / `#A39F95` |
| `--primary` / `--on-primary` | `#1F4D45` / `#F7F4EE` | `#6FAF98` / `#13211D` |
| `--accent` (ochre) | `#A0702F` | `#D2A35E` |
| `--danger` | `#A23B2F` | `#E07A6C` |
| `--info` (**replaces navy**) | `#2F5E7A` text on `#E7EEF1` | `#8DB7CF` text on `#26303A` |
| Radius | 12 (cards) / 8 (inputs, buttons) / 6 (chips) | same |
| Fonts | Serif: H1 and hero only · Sans: everything else · Mono: identifiers only | same |

---

## 6. Prioritized remediation roadmap

### P0: blockers (trust, privacy, readability, audit coverage)

| # | Item | Files | Done when |
|---|---|---|---|
| P0-1 | **Fix the capture pipeline and re-capture 186 ERP screens + CRM** | All `4100-*` except the 6 originals | 192+ unique checksums; screen-code chip matches the filename; active sidebar department matches the prefix |
| P0-2 | **Guest app leaks other guests' reservations and key tokens** | `4103-guest` | The guest sees only their own records; server-side test added |
| P0-3 | **Broken routes return raw JSON** | `4102-thermal`, `4103-rci`, `4103-genel-kurul` | Deep links render in the app shell; branded 404; nav entries exist |
| P0-4 | **Navy panels with invisible text** | `4102-hk`, `4102-maintenance`, `4102-valet`, `4101-pos` | No navy surfaces; every text element ≥4.5:1 (large numbers ≥3:1) |
| P0-5 | **Remove the Maker-Checker boilerplate (R1)** | 160 files in clusters A, C, D, E, F | Present only on EXEC-03 (merged) plus the global Approvals drawer |
| P0-6 | **Remove the HK block from Maintenance (R7) and pool telemetry from Valet (R8)** | `4102-maintenance`, `4102-valet` | Each tab shows only its own domain |
| P0-7 | **No UUIDs, JSON or enums in rendered UI** | §4.5 list | Automated rendered-text lint passes |
| P0-8 | **Contradictory KPIs** | Clusters A vs B; `4102-*`; `4103-*` | One selector per business date; RevPAR ≤ ADR; counts match across screens |

### P1: layout geometry and system consistency

| # | Item | Files |
|---|---|---|
| P1-1 | ERP shell: full-width grid, no 100px dead strip, no outer card, page padding token, `min-height` fix | All ERP |
| P1-2 | Labelled sidebar at ≥1440px; monochrome icons; no rail scrollbar | All ERP |
| P1-3 | One `<PageHeader>` (breadcrumb, title, code chip, actions); retrofit EXEC-02 and Campus Pulse | All ERP |
| P1-4 | `Console` 8/4 preset with the inspector form replacing "Click to open form" | Clusters C, D, E, F (and all CRUD departments after re-capture) |
| P1-5 | `<DataTable>` rules: alignment, nowrap, widths, row ⋯ with danger Delete, state-aware actions | All ERP tables |
| P1-6 | tr-TR currency and number formatting everywhere | All ports |
| P1-7 | Typography rules (mono for identifiers only; serif for H1 only; sans buttons) | All ports |
| P1-8 | Campus Pulse tile grid inside padding; real KPIs per tile; grouped; remove R4, R5, R6 and the speed control | Cluster B |
| P1-9 | POS three-column layout with sticky check footer; remove R12/R13; split and NFC as sheets; 48px touch targets; Night tokens | `4101-pos` |
| P1-10 | KDS full-height ticket board; designed empty state | `4101-kds` |
| P1-11 | Staff PWA two-pane desktop layout; card grids with auto-fill | `4102-*` |
| P1-12 | Guest hero only on My Stay; stay strip; 1280px container; Door Key and Owner grids fixed | `4103-*` |
| P1-13 | Designed empty states for every zero-count panel (R14) | `4101-kds`, `4102-maintenance`, `4103-guest` |
| P1-14 | Unified chip, button and KPI card components | All ports |

### P2: polish and brand coherence

| # | Item | Files |
|---|---|---|
| P2-1 | One brand name across ports (fix "Panoptesh"); "Property · App" pattern | All headers |
| P2-2 | Consistent 56px headers, active-tab styling and app switcher behaviour across ports | All ports |
| P2-3 | Single "Live" status dot; remove Rev counters and liveness noise | All ports |
| P2-4 | Rewrite developer jargon in plain hospitality language (split-check, buffet telemetry, CMMS interlock) | `4101-*`, `4102-*` |
| P2-5 | Semantic colour only on deltas and thresholds, not raw KPI values | Cluster A |
| P2-6 | Personalised guest greetings; user chip shows name and role | `4103-*`, ERP header |
| P2-7 | Clean seed data (QNPLU suffixes, `PNR-DEFAULT-1`, `RES-NRV-ARRIVAL-`, 38× dish) so screenshots and demos look like production | All |
| P2-8 | Themed thin scrollbars and `scrollbar-gutter: stable` | All ports |
| P2-9 | Daylight mode toggle for POS for daytime terrace service | `4101-pos` |

---

**Bottom line:** the real ERP screens share one shell problem (capped width, card-in-card nesting, three header styles) and one big repeated panel (the EXEC Maker-Checker queue). The sister apps show the same habits: repeated blocks (HK on Maintenance, pool on Valet, the hero on every guest tab), off-palette navy surfaces with unreadable text, and leaked internal identifiers. Fix the capture pipeline first (P0-1); 17 of the 20 department families couldn't be audited at all. Ship P0-2 to P0-8 before any visual polish. Many department-specific findings are likely to repeat once the real screens are captured, because this set suggests the ERP pages are built from shared templates.
