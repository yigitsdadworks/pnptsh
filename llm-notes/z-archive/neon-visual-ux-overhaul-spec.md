# Panoptesh Resort OS — Brutal Visual Audit & Neon Design System Overhaul Specification

Audited across all 24 screenshots (`1440×900` Desktop and `390×844` Mobile) for **Web Enterprise ERP (`:4100`)**, **Touch POS & KDS (`:4101`)**, **Staff Mobile PWA (`:4102`)**, and **Guest & Owner SuperApp (`:4103`)**.

---

## PART 1: BRUTAL VISUAL DIAGNOSIS (FROM PIXELS ALONE)

### Why Everything Looks "Dull, Flat, Messy, and Like Excessive Code Junk"
1. **Monochromatic Navy Box-in-Box Soup**: Every surface uses the exact same dark blue-slate hue (`#0A1221` → `#0F1A2E` → `#13223B`) with heavy uniform `1px` bright slate-blue outlines (`#233554`). Cards sit inside bordered containers inside bordered panes inside bordered frames (4–6 nested borders deep). Because canvas, card, and control share the same blue hue, there is **zero tonal depth** and **zero focal hierarchy**—every element screams with equal visual weight.
2. **Dated "Grafana 2018" Top-Stripe Cards**: `PMS-01` (`desktop-01`) and `Guest SuperApp` (`desktop-12`) use thick 2px glowing top-edge stripes (green/amber/cyan/purple/orange) on rounded dark rectangles, paired with low-value placeholder metrics (`0.00 TRY`, `1 / 3`).
3. **Production UI Leaking Raw Code, Schemas & Test Artifacts**:
   - **Raw PostgreSQL & JS Symbols**: `public.reservation_master`, `public.folio_ledger_entry`, `public.physical_unit`, `public.hk_room_cleaning_task`, `public.spa_appointment_booking`, `public.ts_period_calendar_master`, `public.pay_by_link_intent`, `reservationCrs.createReservationBooking`, `spaFiveDGrid.bookSpaTreatment`, `liveState.devremulkContracts (0) & liveState.reservations (4)`, `Double-entry contra leg for Sprint 4 Reconciliation Test`.
   - **Unrendered Markdown Syntax**: Literal asterisks and backticks render verbatim to staff (`Benchmark: Opera *Manager Flash* / ElektraWeb *Yönetim Özeti*`, `(*Dönem Takvimi*)`, `(*Devremülk*)`, `(*Site Yönetimi*)`, `(\`CRS\`)`, `(\`CRO\`)`, `(\`Room Rack\`)`).
   - **Raw 36-Char UUIDs & System Enums**: Full UUIDs displayed in guest/ops tables (`efca7af3-ef1c-5731-ad47-7d5c17071b9d`, `ecabcc7a-4f1a-5392-af45-e51fc1405104`, `776430b0-9a8d-595f-a23b-d3fcf8b820f6`), `D01_PLATFORM_SYSTEM_ADMINISTRATOR`, `DEPARTMENT_ALL`, `NAMA_YAZILI`, `VACANT × INSPECTED`, `OCCUPIED_STAYOVER × INSPECTED`, `CLEAN_STARTED`, `STRIP_DONE`, `CLEAN_DONE`, `PENDING_FRONT_DESK_ENCODER`, `PERIOD-5 (DEED-S2-TEST)`.
   - **Broken Empty Tokens & Stray Dots**: Every empty tape-chart cell in `desktop-01`, every `EXEC-01B` widget header in `desktop-06`, and **every KPI card + BLE card** in `desktop-12` / `mobile-12` renders literal stray `.` characters (`•` / `.` above and below values). `desktop-11` / `mobile-11` literally renders `Staff ()` with empty parentheses.
   - **Engineering Infrastructure Chrome**: `WAN ONLINE (SYNCHRONIZED)`, `LIVE SSE BUS: SYNCHRONIZED`, `WAN Lease: LEASE_HOLDER_EDGE | Campus Edge Autonomy (0m remaining)`, `Revision #1`, `LIVE SQL · ZERO MOCK KPIs`, `[OK] POSTGRESQL LIVE SYNC ACTIVE`, `2026-12-03T19:59:40.211Z`, `Port :4102`, `HLC SYNC ONLINE`, `GMP3 ÖKC ONLINE · TLS 1.3`, and the bottom `Developer RPC Inspector` bar (`desktop-08`).

---

### Per-App Diagnosis

#### 1. Web Enterprise ERP (`:4100`) — `desktop-01`..`09` & `mobile-01`..`09`
- **Desktop (`1440×900`)**:
  - **~180px Triple-Stack Header Overhead + Giant Hero Cards**: Top app-switcher + role/tabs (`Row 1`), WAN/Search/8-Hotkey pill bar/SSE status (`Row 2`), Breadcrumb bar (`Row 3`), and a massive boxed Workspace Hero Card (`Row 4`) displaying internal `Dept`, `Benchmark`, and `Roles` metadata. On `PMS-01`, >60% of the 900px screen is burned before the first room row appears.
  - **`PMS-01` Tape Chart (`desktop-01`)**: Shows only 3 units (`#101`, `#U-D086558ECA94`, `#Thermal S-C4B926`), zero reservation Gantt bars, `.` placeholders in every day cell, `0%` on every day header, a mismatched date (`Business Date: 2026-11-25` vs `Dec 03 – Dec 12` columns), and a full-width blue `WAN Lease` banner splitting KPIs from the grid.
  - **`PMS-02` Reservations (`desktop-02`)**: Opens with a giant right-side `DRAWER PMS-02-RES` permanently covering 38% of the screen, slicing the Status column (`Penalty waived by repr...`, `PERCENT_TOTAL 50 -> 55...`), stuffed with internal RPC bindings and schema forms.
  - **`PMS-05` Folio (`desktop-03`)**: Side-by-side raw forms with **no visible labels** (placeholder-only inputs vanish on focus), `+ Post Charge to Postgres` / `+ Settle Payment in Postgres` buttons, sprint-test copy (`Sprint 4 Reconciliation Test`), and wrapped 2-line `Void / Reverse` buttons per row.
  - **`PMS-15` Tickets (`desktop-04`)**: Permanently expands 6 KPI boxes AND an **11-field ticket creation wall** above the live queue (`Inbound Channel *`, `RBAC Visibility Gatekeeper *`, `false (Internal Staff Only)`), burying the actual tickets.
  - **`EXEC-01A` Flash (`desktop-05`)**: Repeats identical giant orange `Approve Proposal` + bordered `Download Executive Audit PDF` buttons in the section header AND stacked on every single row (10 giant buttons for 4 rows), plus raw 36-char room UUIDs.
  - **`EXEC-01B` GodView (`desktop-06`)**: Claims "18 Telemetry Widgets" yet renders **zero charts, maps, gauges, or sparklines**—just 18 identical blue text cards describing what charts would show, plus 3 stacked telemetry/replay bars with ISO timestamps.
  - **`OPS-01` Housekeeping (`desktop-07`)**: Renders two redundant room boards stacked on top of each other showing the same 3 rooms, displays UUIDs in parentheses next to room numbers, and puts active `Mark Room Inspected (Queue Ready)` buttons on rooms already marked `INSPECTED`.
  - **`SPA-01` Thermal (`desktop-08`) & `TS-01` Devremülk (`desktop-09`)**: Claim "5D Gantt" and "4D Period Calendar Matrix", yet deliver zero visual calendars/timelines—only raw PostgreSQL CRUD forms (`gg.aa.yyyy`, `false` dropdowns), raw UUID rows, `Delete` buttons, unrendered `*...*` markdown, and repeated orange `Cayma` buttons on every row.
- **Mobile (`390×844`) — `mobile-01`..`09`**:
  - **Broken Responsive Shell**: The `~60px` desktop left icon rail remains permanently pinned on mobile, squeezing the entire ERP into `~320px`.
  - **Severe Horizontal Clipping**: Top nav (`Web Enterprise | POS & KDS | Sta...`), search bar (`Search 192 screens, 32`), `PMS-01` date stepper (`Today (Dec 03 - Dec 12) N...`), `PMS-02` drawer 2-column header (`Bound E...`, `Referen...`), `PMS-05` / `OPS-01` / `TS-01` tables, and `EXEC-01B` telemetry pills (`Rese... 8`) all overflow and clip at the right viewport edge.
  - **Zero Above-the-Fold Utility**: On `PMS-15`, `EXEC-01A`, `SPA-01`, and `TS-01`, the entire 844px height is consumed by stacked badges, descriptions, and form fields before a single operational record is actionable.

#### 2. Touch POS & KDS (`:4101`) — `desktop-10` & `mobile-10`
- **Desktop (`1440×900`)**:
  - **75% Empty Black Void**: A single skinny `~300px` check card sits pinned to the far left while ~1,050px of the screen is completely blank. There is no category/menu grid, no modifier pad, no floor map, no payment/split-check panel, and no sticky total/fire footer.
  - **Header & Line-Item Clutter**: `GMP3 ÖKC ONLINE · TLS 1.3` appears twice in stacked headers alongside `ÖKC GMP-3: READY`; `Table 14 (Pine Terrace)` appears 4 times. Inside the check, `2x Bolu Keşli Cevizli Erişte & Kuzu İncik · 850.00` repeats **18 times** as identical outlined boxes without item grouping or course dividers.
- **Mobile (`390×844`) — `mobile-10`**:
  - **Horizontal Overflow**: Every item pill (`2x Bolu Keşli Cevizli Erişte & Kuzu İncik · 85...`) overflows its parent card and clips off the right screen edge.
  - Half the screen is consumed by 6 stacked terminal/fiscal pills (`F12 Fast Waiter Switch (<200ms)` makes zero sense on a phone).

#### 3. Staff Mobile PWA (`:4102`) — `desktop-11` & `mobile-11`
- **Desktop (`1440×900`)**:
  - Renders a single `~440px` mobile column centered inside a massive empty `1440px` dark void (`~500px` blank margins on both sides) instead of an adaptive supervisor/tablet split view.
- **Desktop & Mobile (`390×844`)**:
  - **Broken Strings & Dev Jargon**: Displays `Staff ()`, `Port :4102`, `HLC SYNC ONLINE`, `HLC Offline Sync Ready`, `Offline Outbox: 0 queued`, `OPS-02 · Mobile Housekeeping & Corridor Telemetry`, raw tokens (`CLEAN_STARTED`, `STRIP_DONE`, `CLEAN_DONE`), a stray `-` line in every room card, and an invisible 2px progress bar.
  - **Illogical Actions & Pushdown**: Room `101` is already `INSPECTED` yet its primary CTA still says `Mark INSPECTED`. Above the room cards sit 4 nav buttons + 4 status pills + 3 large corridor buttons, pushing actual room cards to the bottom edge of `mobile-11`.

#### 4. Guest & Owner SuperApp (`:4103`) — `desktop-12` & `mobile-12`
- **Aesthetic Mismatch**: A luxury thermal spa & villa resort guest is greeted by a dark navy sysadmin console with a bright orange 2px top stripe, `[PNT]` monospace square, and bilingual `Sign Out / Çıkış`.
- **Hostile Technical Copy**: Exposes `Law 634 KMK Devremülk Co-Owner Concierge · Balneotherapy & Private-Banking Tapu Statement`, `BLE Status: READY`, `2% KV & 10% KDV Verified`, `PERIOD-5 (DEED-S2-TEST) (Week 5)`, `Kale Kilit 433MHz / BLE 5.2 Direct Proximity · AES-128 Encrypted Sector`, `Token: PENDING_FRONT_DESK_ENCODER` in monospace, and `Door Lock: Armed & In Range (0.4m)`.
- **Broken Stray Dots & Redundant Nav**: Every KPI box and the BLE key card renders literal `.` lines above and below the main value. Two separate 5-tab navigation bars appear on the same screen (`Resort SuperApp ... Genel Kurul Voting` AND `All Concierge & Owner Views ... Devremülk Co-Owner Portal`).
- **Mobile (`390×844`) — `mobile-12`**: Stacked header + 6 nav buttons + welcome card + stray-dot KPIs push the hero **Digital Room Key (`Unlock Room Door`)** completely below the 844px fold.

---

## PART 2: NEON VISUAL DESIGN SYSTEM & LAYOUT OVERHAUL SPECIFICATION

### Core Direction
Eliminate the muddy dark-navy border-soup (`#0B1324` + `#233554` everywhere). Split into two crisp, high-contrast surfaces within one unified token architecture:
1. **Obsidian Precision Dark (Default for ERP `:4100`, POS `:4101`, Staff Ops `:4102`)**: Neutral obsidian charcoal canvas (`#090B0F`) with layered graphite surfaces (`#11141B` → `#171B24` → `#1E2430`), subtle `rgba(255,255,255,0.07)` hairlines (only on outer/meaningful containers), inner 1px top specular highlights, and razor-sharp luminous accents (Thermal Teal `#2DD4BF`, Precision Cobalt `#3B82F6`, Solar Amber `#F59E0B`, Coral Red `#F43F5E`) reserved strictly for active states, primary CTAs, and semantic status.
2. **Warm Travertine Hospitality Light (Default for Guest & Owner SuperApp `:4103`, optional Daylight mode for `:4100`/`:4102`)**: Warm limestone canvas (`#F7F5F0`), crisp porcelain cards (`#FFFFFF`), muted sand recesses (`#EFECE5`), warm charcoal ink (`#14181F`), deep thermal teal (`#0F766E`), and burnished copper (`#B45309`).

---

### 1. Exact CSS Custom Property Palette

```css
/* ==========================================================================
   NEON HOSPITALITY DESIGN SYSTEM — SURFACE & SEMANTIC TOKENS
   ========================================================================== */

:root,
[data-theme="obsidian"] {
  /* 1. Neutral Canvas & Elevation Surfaces (NO saturated navy-blue soup) */
  --bg-canvas:         #090B0F;  /* App backdrop / outer shell */
  --surface-1:         #11141B;  /* Primary cards, panels, sidebar, topbar */
  --surface-2:         #171B24;  /* Nested sections, table headers, input wells */
  --surface-3:         #1E2430;  /* Hover rows, active pills, elevated popovers */
  --surface-overlay:   #151922;  /* Modals, drawers, command palette */

  /* 2. Hairline Borders & Specular Highlights (Kill thick #233554 boxes) */
  --border-hairline:   rgba(255, 255, 255, 0.065);
  --border-subtle:     rgba(255, 255, 255, 0.11);
  --border-strong:     rgba(255, 255, 255, 0.18);
  --highlight-top:     inset 0 1px 0 rgba(255, 255, 255, 0.045);

  /* 3. Elevation Shadows */
  --shadow-card:       0 1px 2px rgba(0, 0, 0, 0.35), var(--highlight-top);
  --shadow-elevated:   0 12px 32px -8px rgba(0, 0, 0, 0.65), 0 0 0 1px var(--border-subtle), var(--highlight-top);
  --shadow-focus-ring: 0 0 0 2px #090B0F, 0 0 0 4px rgba(45, 212, 191, 0.55);

  /* 4. Typography Colors */
  --text-primary:      #F3F5F8;
  --text-secondary:    #9CA5B4;
  --text-muted:        #687385;
  --text-inverse:      #090B0F;

  /* 5. Brand & Luminous Operational Accents */
  --accent-primary:    #2DD4BF;  /* Thermal Mineral Teal (primary operational CTA) */
  --accent-primary-hv: #14B8A6;
  --accent-primary-bg: rgba(45, 212, 191, 0.12);
  --accent-primary-bd: rgba(45, 212, 191, 0.28);
  --accent-glow:       0 0 20px rgba(45, 212, 191, 0.22);

  --accent-cobalt:     #3B82F6;  /* Selection / active route / booking block */
  --accent-cobalt-bg:  rgba(59, 130, 246, 0.14);

  /* 6. Semantic Status Colors (Reserved ONLY for real state indicators) */
  --status-ok:         #22C55E;  /* Inspected / Settled / Checked-in */
  --status-ok-bg:      rgba(34, 197, 94, 0.12);
  --status-warn:       #F59E0B;  /* Cleaning / Pending / Cooling-Off */
  --status-warn-bg:    rgba(245, 158, 11, 0.12);
  --status-danger:     #F43F5E;  /* Dirty / OOO / Overdue / Balance Due */
  --status-danger-bg:  rgba(244, 63, 94, 0.12);
  --status-info:       #38BDF8;  /* Reserved / Arrival Due */
  --status-info-bg:    rgba(56, 189, 248, 0.12);
}

/* Guest SuperApp Default & Optional Resort Daylight Theme */
[data-theme="travertine"] {
  --bg-canvas:         #F6F4EF;  /* Warm limestone backdrop */
  --surface-1:         #FFFFFF;  /* Crisp hospitality card surface */
  --surface-2:         #EFECE4;  /* Soft sand inset containers / input wells */
  --surface-3:         #E6E1D6;  /* Hover / pressed state */
  --surface-overlay:   #FFFFFF;

  --border-hairline:   rgba(20, 24, 31, 0.07);
  --border-subtle:     rgba(20, 24, 31, 0.12);
  --border-strong:     rgba(20, 24, 31, 0.22);
  --highlight-top:     inset 0 1px 0 rgba(255, 255, 255, 0.8);

  --shadow-card:       0 1px 3px rgba(20, 24, 31, 0.05), 0 4px 14px -4px rgba(20, 24, 31, 0.04);
  --shadow-elevated:   0 18px 40px -12px rgba(20, 24, 31, 0.16), 0 0 0 1px var(--border-hairline);
  --shadow-focus-ring: 0 0 0 2px #FFFFFF, 0 0 0 4px rgba(15, 118, 110, 0.4);

  --text-primary:      #14181F;
  --text-secondary:    #525B68;
  --text-muted:        #7C8594;
  --text-inverse:      #FFFFFF;

  --accent-primary:    #0F766E;  /* Deep Thermal Emerald */
  --accent-primary-hv: #0D5E58;
  --accent-primary-bg: rgba(15, 118, 110, 0.09);
  --accent-primary-bd: rgba(15, 118, 110, 0.24);
  --accent-glow:       0 8px 20px -6px rgba(15, 118, 110, 0.28);

  --accent-cobalt:     #B45309;  /* Burnished Thermal Copper/Gold for VIP & Tapu */
  --accent-cobalt-bg:  rgba(180, 83, 9, 0.09);

  --status-ok:         #15803D;
  --status-ok-bg:      rgba(21, 128, 61, 0.10);
  --status-warn:       #B45309;
  --status-warn-bg:    rgba(180, 83, 9, 0.10);
  --status-danger:     #BE123C;
  --status-danger-bg:  rgba(190, 18, 60, 0.09);
  --status-info:       #0369A1;
  --status-info-bg:    rgba(3, 105, 161, 0.09);
}
```

---

### 2. Typography, Hierarchy & Spacing Tokens

```css
:root {
  /* Font Families */
  --font-sans:    'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  --font-display: 'Plus Jakarta Sans', 'Inter', sans-serif; /* Used on Guest SuperApp & KPI figures */
  --font-mono:    'JetBrains Mono', 'SF Mono', ui-monospace, monospace; /* ONLY for PNRs, Room #, Currency, Tax Refs */

  /* Type Scale (Kill giant marketing hero blocks inside ERP) */
  --text-kpi:      clamp(1.375rem, 1.8vw, 1.75rem); /* 22–28px, weight 600, tracking -0.025em */
  --text-h1:       1.25rem;   /* 20px, weight 600, line-height 1.25 (ERP page title) */
  --text-h2:       0.9375rem; /* 15px, weight 600, line-height 1.35 (Section header) */
  --text-body:     0.875rem;  /* 14px, weight 400, line-height 1.5 */
  --text-ui:       0.8125rem; /* 13px, weight 500, line-height 1.35 (Tables, inputs, buttons) */
  --text-label:    0.75rem;   /* 12px, weight 500, Sentence case (KILL ALL-CAPS SPAM) */
  --text-micro:    0.6875rem; /* 11px, weight 500, secondary table sub-meta */

  /* Spacing & Density Rhythm */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;

  /* Border Radii (Consistent nesting: outer >= inner + padding) */
  --radius-sm:   6px;   /* Pills, inputs, compact buttons */
  --radius-md:   10px;  /* KPI cards, table panels, drawers */
  --radius-lg:   14px;  /* Guest SuperApp hero cards, modals */
  --radius-full: 9999px;

  /* Target Ergonomics */
  --touch-min:   44px;  /* Mandatory on POS :4101, Staff :4102, Guest :4103, and mobile :4100 */
  --erp-row-h:   40px;  /* Desktop ERP dense row height */
}
```

#### Typography Rules
- **Enforce `font-variant-numeric: tabular-nums`** on all currencies (`TRY`), room numbers, dates, occupancy `%`, balances, and POS totals, with right alignment on financial columns.
- **Kill ALL-CAPS Badge Spam**: Replace `ALL-CAPS` tracked labels (`READY LOCK-OFF UNITS`, `WEB-ENTERPRISE / PMS-01`, `D01_PLATFORM_SYSTEM_ADMINISTRATOR`, `CLEAN_STARTED`, `PAY_AT_HOTEL`) with clean **Sentence Case** (`Ready Units`, `Pay at Hotel`, `Cleaning`). Reserve uppercase strictly for 2–4 char codes (`TRY`, `VAT`, `VIP`, `PNR`, `POS`).
- **Kill Decorative Colored Top Stripes**: Remove the 2px neon/orange top borders on KPI cards and `Guest SuperApp` container (`desktop-01`, `desktop-12`). Use surface elevation (`--surface-1` on `--bg-canvas`) + subtle hairline (`--border-hairline`) instead.

---

### 3. Chrome & Navigation Cleanup

#### ERP (`:4100`) — Collapse 4 Stacked Bars (~185px) into 1 Unified 52px Command Header
- **Delete Row 2 (`WAN ONLINE`, `HOTKEYS: F1..F8`, `LIVE SSE BUS`) and Row 3 (`WEB-ENTERPRISE / PMS-01` box)**.
- **Keep ONE slim `52px` top bar**:
  - Left: Brand mark + Property selector (`Narven Resort`) + App Switcher dropdown/segmented control (`ERP`, `POS`, `Staff`, `Guest`).
  - Center: Full `⌘K` Command Search (`Search rooms, guests, PNRs, screens... ⌘K`) — opens hotkey cheat-sheet (`?`) and the `192 screens` command launcher inside a modal instead of dumping 8 hotkey pills onto every page.
  - Right: Compact single-dot live sync indicator (green dot with hover tooltip for WAN Lease / SSE status—hidden from visual chrome unless degraded/offline!) + Avatar + human role pill (`Superadmin` instead of `D01_PLATFORM_SYSTEM_ADMINISTRATOR`).
- **Delete Workspace Hero Metadata Cards (`desktop-02/04/05/07/08/09`)**:
  - Remove the giant boxed hero cards containing `WORKSPACE`, `Dept 3`, `Benchmark: Opera *...*`, `Roles: ...`, and 3-line textbook descriptions.
  - Replace with a **single 44px Page Header Strip**: Screen Title on the left (e.g. `Room Rack & Tape Chart`, `Reservations`, `Guest Folio`, `Thermal Spa`) + primary action buttons on the right (`+ New Reservation`, `Date Range`, `Filters`). That immediately reclaims **~240px–300px of above-the-fold vertical space** on every ERP screen.

#### POS (`:4101`), Staff PWA (`:4102`), Guest SuperApp (`:4103`) Chrome Cleanup
- **POS (`:4101`)**: Merge the 2 redundant header bars into **one 52px terminal strip**: Outlet name + active Waiter chip (tappable) + Fiscal Printer single compact dot (`ÖKC Ready`) + mode toggle (`POS` | `KDS`). Remove `F12 Fast Waiter Switch (<200ms)` badge and duplicate `GMP3 ÖKC ONLINE · TLS 1.3`.
- **Staff PWA (`:4102`)**: Remove `Port :4102`, `HLC SYNC ONLINE`, `HLC Offline Sync Ready`, `Offline Outbox: 0 queued`, and `OPS-02 · Mobile Housekeeping & Corridor Telemetry`. Show a single subtle green cloud/sync dot (`Synced`) that only expands into a yellow banner if `outbox > 0` or offline. Fix `Staff ()` by showing real logged-in staff name + avatar initials (fallback `Attendant` if unassigned).
- **Guest SuperApp (`:4103`)**:
  - Eliminate the **second redundant 5-tab bar**. Use ONE navigation structure:
    - Desktop: Single clean top bar (`Resort Home`, `Key & Spa`, `Ownership & Tapu`, `Account`) + `Sign Out` (respecting active language, never `Sign Out / Çıkış`).
    - Mobile: Slim 52px top header (`PANOPTESH` + Suite badge `Suite 101`) + persistent **4-item Bottom Tab Bar** (`Home`, `Digital Key`, `Thermal Spa`, `Folio & Tapu`).

---

### 4. Exact Decluttering & Progressive-Disclosure Rules ("Code Junk" Purge)

| Screen / Element | Remove / Hide Immediately | Replace With / Progressive Disclosure |
|---|---|---|
| **Markdown leaks** (`*Manager Flash*`, `\`CRS\``, `(*Dönem Takvimi*)`) | Strip all literal `*` and `` ` `` characters from every title, badge, and label; strip `Benchmark:` badges entirely from production UI. | Plain human titles: `Morning Flash`, `Reservations`, `Timeshare Calendar`. |
| **Raw PostgreSQL / JS identifiers** (`public.reservation_master`, `spaFiveDGrid.bookSpaTreatment`, `liveState.devremulkContracts`, `Developer RPC Inspector`) | Hide 100% of table names, RPC method names, `LIVE SQL · ZERO MOCK KPIs`, `+ Post Charge to Postgres`, and the bottom `Developer RPC Inspector` bar by default. | Gate a slim developer diagnostics drawer behind `?dev=1` or an Admin Settings toggle. Rename buttons to `+ Post Charge` and `+ Record Payment`. |
| **Raw 36-char UUIDs** (`efca7af3-ef1c-...`, `ecabcc7a-4f1a-...`, `776430b0-9a8d-...`) | Never render raw UUID strings in tables (`EXEC-01A`, `OPS-01`, `SPA-01`). | Resolve human display names (`Suite 101`, `Thermal Cabin A1`, `Prof. Dr. İrem Çelik`) and store UUIDs in `data-*` / tooltips. |
| **Stray `.` dot bugs** (`PMS-01` grid cells, `EXEC-01B` headers, `Guest SuperApp` KPIs & BLE card) | Purge all literal `.` placeholder text nodes. | Empty tape-chart cells stay clean negative space (`1px` subtle gridline); cards render clean vertical spacing. |
| **Test & internal enum tokens** (`DEED-S2-TEST`, `Sprint 4 Reconciliation Test`, `CLEAN_STARTED`, `STRIP_DONE`, `PENDING_FRONT_DESK_ENCODER`, `NAMA_YAZILI`, `PAY_AT_HOTEL`, `false`/`true`) | Remove `TEST` copy and raw `SNAKE_CASE` enums from visible UI. | Map to human labels + status chips: `Period 5 · Week 5`, `Cleaning Started`, `Linen Stripped`, `Key Issued at Check-in`, `Pay at Hotel`, `Yes / No` checkmarks. |
| **Always-open CRUD walls** (`PMS-02` auto-open drawer, `PMS-15` 11-field intake form, `SPA-01` 8-field form, `TS-01` bottom form, `PMS-05` dual forms) | Collapse inline create/edit forms off the main canvas so tables/charts/calendars are visible first. | Put `+ New Reservation`, `+ New Ticket`, `+ Book Spa Slot`, `+ Post Charge`, and `+ Add Period` inside clean **modal dialogs or on-demand slide-over drawers** triggered by the primary header button. |
| **Repeated row CTA bloat** (`EXEC-01A` `Approve Proposal` + `Download PDF` on every row & header; `TS-01` `Process TKHK Art. 50 Cayma` + `Download Notary Pack` on every row & header) | Remove giant duplicated primary orange buttons from every row. | Put primary bulk/selected actions in a single contextual toolbar; keep per-row actions as compact `32px` ghost icon buttons (`✓ Approve`, `↓ PDF`, `••• Menu`). |
| **Fake `EXEC-01B` telemetry cards & `WAN Lease` banner** | Delete `WAN Lease: LEASE_HOLDER_EDGE` banner from `PMS-01`. Replace the 18 text-only paragraph cards on `EXEC-01B`. | Show **real data-viz widgets** (Occupancy sparklines, Thermal Loop gauge `52.4°C`, Turnover progress bar, SLA countdown rings) or a clean 6-widget summary grid until telemetry visualizations are wired. |
| **`OPS-01` duplicate room boards & illogical CTAs** | Merge `HK Turnover Board` and `1. Live Housekeeping & OOO Board` into **one unified Room Operations Table**. | Disable or swap `Mark Room Inspected` when status is already `Inspected` (show `Inspected ✓` pill + overflow menu to set `Dirty` / `OOO`). |
| **Guest SuperApp sysadmin copy** | Remove `433MHz / BLE 5.2 · AES-128 Encrypted Sector`, `Armed & In Range (0.4m)`, `Token: PENDING...`, `2% KV & 10% KDV Verified`, `Law 634 KMK ... Private-Banking Tapu Statement`. | Warm luxury copy: `Suite 101 · Ready for Arrival`, `Tap to Unlock Your Suite Door` (Bluetooth badge subtle), `Taxes & municipal fees included`, `Co-Owner Ownership & Periods (1/24 Share)`. |

---

### 5. Layout & Responsiveness Fixes — Desktop (`1440×900`) & Mobile (`390×844`)

#### App 1: Web Enterprise ERP (`:4100`)
- **Desktop (`1440×900`)**:
  - **KPI Strip**: Max 4 compact single-row stat tiles (`68px` height max, no top colored stripe, label + large `tabular-nums` metric + subtle delta pill).
  - **`PMS-01` Tape Chart**: Sticky left Unit column (`220px` wide showing `Room 101 · Std`, clean occupancy/HK dot) + horizontal day grid filling 100% remaining width (`~1120px`), rendering actual colored reservation span bars (`2px` radius, guest name + balance indicator) and an optional **right-edge inspector drawer closed by default** (opens only when clicking a room/booking). Hide `Coupled Lock-Off DAG` behind a collapsible tab or toggle when 0 lock-offs exist.
  - **`PMS-05` Guest Folio**: Replace top placeholder-only dual forms with a clean **Folio Header Summary** (Guest, Stay Dates, Balance Due) + `+ Post Charge` / `+ Settle Payment` action buttons opening sleek modals, giving 80% of the viewport to the Ledger Table (`W1 | W2 | W3` window filter tabs). Put proper visible `<label>` tags above every input inside modals!
  - **`PMS-15` Call Center / Tickets**: Compact 4-metric SLA bar (`60px`) + filter chip row (`All`, `Open`, `Escalated`, `Mine`) + Ticket Queue table taking 75% of the screen. `+ New Ticket` opens a clean 2-column modal; `Pay-by-Link` moves to a dedicated tab or slide-over.
  - **`SPA-01` & `TS-01`**: Replace the raw CRUD table with an actual **Time-Slot Resource Grid (Cabins/Therapists × Hours)** on `SPA-01` and a **Visual Annual Period Matrix (Weeks 1–52 by Season Band)** on `TS-01`, with `+ Book Spa` / `+ Add Period` buttons opening labeled modal forms (using custom clean date pickers instead of `gg.aa.yyyy` if possible, or clear `DD.MM.YYYY` labels).
- **Mobile (`390×844`) — CRITICAL FIXES**:
  - **Kill the Permanent 60px Left Rail on `< 1024px`**: Move the sidebar into a **slide-over drawer** triggered by a `☰` hamburger button in the 52px mobile header, reclaiming **100% of the 390px width** (`358px` usable content with `16px` gutters)!
  - **Zero Horizontal Clipping**:
    - Mobile top bar: `[☰]` + `Narven ERP` + `[🔍]` icon + User avatar (no overflowing app pills or search text).
    - Wrap all KPI grids cleanly (`grid-template-columns: repeat(2, minmax(0, 1fr))` with `gap: 8px`).
    - On `PMS-01`: Stack a compact horizontal scrolling date pill bar (`Dec 3` `Dec 4` `Dec 5`...) above **tap-friendly Room Status Cards** (`Room 101 · Vacant · Inspected · [Assign / Book]`) rather than a crushed desktop timeline.
    - On `PMS-02`, `PMS-05`, `PMS-15`, `OPS-01`, `SPA-01`, `TS-01`: Transform horizontal tables below `768px` into **structured Mobile List Cards** (2 lines + status pill + `•••` action sheet) so zero columns ever slice off the right edge!
    - On `PMS-02` drawer: Render as a **full-screen sheet (`100vw × 100dvh`)** stacked in 1 column (`grid-template-columns: 1fr`), never a 2-column grid overflowing right.
    - On `EXEC-01B`: Make telemetry stream chips horizontally scrollable (`overflow-x: auto; scrollbar-width: none`) or wrap cleanly inside `minmax(0, 1fr)` grids.

#### App 2: Touch POS & KDS (`:4101`)
- **Desktop (`1440×900`) — Eliminate the 75% Blank Void**:
  - Adopt a true **2-Pane Touch POS Split Grid (`grid-template-columns: 1fr 400px`)**:
    - **Left Pane (`~1000px`)**: Category Tab Strip (`Mains`, `Grill`, `Thermal Café`, `Beverages`, `Desserts`) + **4-Column Touch Tile Grid** (`min-height: 96px` menu tiles with item name, stock dot, and right-aligned price) OR toggleable **Visual Floor Plan Grid** (Tables 1–24 with cover count & open balance).
    - **Right Pane (`400px` sticky Ticket Cart)**: Table header (`Table 14 · Pine Terrace · 4 Covers`), **grouped line items** (`18× Bolu Keşli Cevizli Erişte` with `+ / −` stepper or `×18 · 15,300 TRY` instead of 18 duplicate pills!), pinned Subtotal/Tax/Total footer, and oversized `48px–56px` bottom action bar (`Fire Course`, `Split`, `Settle / Room Charge`).
- **Mobile (`390×844`) — Waiter Handheld Layout**:
  - Replace stacked status pills with a single 48px bar (`Table 14 (4p)` | `16,400 TRY` | `ÖKC Ready` dot).
  - Switch between **Menu Grid (2-col touch tiles)** and **Active Check** via a sticky bottom bar (`View Check (19 items · 16,400 TRY)` → `Fire / Pay`).
  - Fix line-item clipping (`mobile-10`): Use flex row `justify-content: space-between; gap: 8px; min-width: 0` with `truncate` / 2-line wrap on item title and `shrink-0` on qty + price so nothing ever bleeds outside the card.

#### App 3: Staff Mobile PWA (`:4102`)
- **Desktop (`1440×900`) — Fix the Narrow 440px Floating Column**:
  - Expand to a proper responsive **Supervisor / Tablet Grid (`max-width: 1200px`, 2-column layout)**: Left column = Attendant Shift Quota & Quick Corridor Filter (`All`, `Dirty`, `In Progress`, `Clean`, `Inspected`); Right column = **2-column grid of Room Action Cards** (`grid-template-columns: repeat(auto-fill, minmax(320px, 1fr))`).
- **Mobile (`390×844`)**:
  - Move the 4 module tabs (`Housekeeping`, `Valet & Spa`, `Thermal`, `Maintenance`) into a **4-item Bottom App Bar** (`56px`), freeing the top of the screen!
  - Compact Shift Progress Card (`92px` max): Attendant Name + Quota `0.0 / 16.0 Credits` with a crisp `6px` height teal progress bar.
  - **Put Room Cards First**: Put the room queue right below the compact quota bar. Remove the redundant building name inside every chip and delete the stray `-` line.
  - Only show **one contextually valid primary CTA per card**: if `Dirty` → `Start Cleaning`; if `In Progress` → `Mark Clean`; if `Clean` → `Request Inspection`; if `Inspected` → show `✓ Ready for Guest` badge (no active `Mark INSPECTED` button!). Keep the `44px–48px` tap targets for gloved/wet-hand use.

#### App 4: Guest & Owner SuperApp (`:4103`)
- **Theme Switch**: Default `:4103` to **`[data-theme="travertine"]`** (warm limestone `#F6F4EF` + crisp white cards `#FFFFFF` + Deep Thermal Emerald `#0F766E` + Copper `#B45309`). Immediate transformation from "cold server console" to "5-star thermal wellness resort".
- **Desktop (`1440×900`)**:
  - Single 64px top hospitality bar (Logo + `My Stay`, `Spa & Baths`, `Co-Ownership`, `Folio` + Guest Name + `Sign Out`).
  - **2-Column Bento Above the Fold**:
    - Left (7 cols): **Hero Digital Key Card** (`Suite 101 · Thermal Block`, crisp tactile **Tap to Unlock Room Door** primary button with subtle lock pulse, Check-in/out dates) + Quick Concierge shortcuts (`Book Thermal Bath`, `Room Service`, `Request Housekeeping`).
    - Right (5 cols): **Stay Balance (`0.00 TRY`)** + **Co-Owner Deed Summary (`1/24 Share · Period 5`)** without stray `.` dots or `TEST` labels.
- **Mobile (`390×844`)**:
  - Slim 52px header (`PANOPTESH` + `Suite 101`), followed **IMMEDIATELY** at the top of the screen by the **Welcome + Interactive Digital Room Key Card (`Tap to Unlock Suite 101`)** so guests can open their hotel door in 1 tap without scrolling!
  - Below the key card: 2×2 clean metric tiles (`Balance: 0.00 TRY`, `Next Spa: None`, `Share: 1/24`, `Period: Week 5`) with zero stray `.` dots.
  - Anchor the 4 primary tabs (`Home`, `Door Key`, `Thermal`, `Ownership`) to a **sticky Bottom Tab Bar (`60px` + safe-area)**, eliminating the bulky 6-button mobile header grid.

---

## PART 3: TOP 10 HIGHEST-IMPACT VISUAL CHANGES (RANKED BY IMMEDIATE TRANSFORMATION)

1. **Swap Navy Box-Soup for Neutral Obsidian + Travertine Surface Hierarchy**: Replace `#0B1324` + `#233554` nested boxes across all 4 apps with `--bg-canvas: #090B0F` / `--surface-1: #11141B` / `rgba(255,255,255,0.065)` hairlines for ERP/POS/Staff, and **Warm Travertine Light (`#F6F4EF` / `#FFFFFF`)** for the Guest SuperApp (`:4103`). Kill all 2px colored top card stripes.
2. **Purge 100% of "Code Junk" & Broken Characters**: Remove raw `public.*` table names, RPC method names, unrendered `*...*` / `` `...` `` markdown, 36-char UUIDs, `TEST` strings, `Port :4102`, `Staff ()`, `Developer RPC Inspector`, `LIVE SQL · ZERO MOCK KPIs`, `Sprint 4 Reconciliation Test`, raw `SNAKE_CASE` enums, and every stray `.` placeholder line.
3. **Fix Mobile (`390×844`) Shell & Overflow Crisis**: Hide the 60px ERP sidebar behind a `☰` mobile drawer on `<1024px`, convert desktop tables to mobile cards, force `min-width: 0` + flex-wrap/truncation on POS line items and `EXEC-01B` chips, and make `PMS-02` drawer a single-column full-screen sheet.
4. **Collapse the 185px ERP Header + Workspace Hero Cards into a Single 52px Command Bar + 44px Page Strip**: Move `F1–F8` hotkeys into `⌘K` and `WAN/SSE` into a tiny status dot, reclaiming `~280px` of above-the-fold real estate on every ERP view.
5. **Build the Missing Right-Side Menu/Floor-Plan Grid & Grouped Check Cart in Touch POS (`:4101`)**: Eliminate the 75% blank dark void on desktop and group the 18 duplicate `Bolu Keşli Cevizli Erişte` pills into crisp quantity-grouped receipt rows with a sticky `Pay / Fire Course` footer.
6. **Elevate the Guest Digital Key Above the Fold on Guest SuperApp (`:4103`)**: Remove the redundant second navbar and mobile 6-button header grid; place a clean, warm `Unlock Suite 101` card right at the top of `mobile-12` and `desktop-12`.
7. **Collapse Always-Open CRUD Walls & Auto-Open Drawers into On-Demand Modals/Drawers**: Close `PMS-02`'s drawer by default; move `PMS-15`'s 11-input intake form, `PMS-05`'s dual ledger forms, `SPA-01`'s booking form, and `TS-01`'s period form behind clean `+ Create / + Book` triggers so real operational data takes center stage—and add visible `<label>` tags to every input.
8. **Deduplicate Row Action Spam & Duplicate Boards**: Remove repeated giant `Approve Proposal` / `Download PDF` / `Cayma` buttons from every row in `EXEC-01A` and `TS-01`; merge the two duplicate room boards in `OPS-01` and show `✓ Inspected` instead of an active `Mark Inspected` button on already-inspected rooms.
9. **Kill `ALL-CAPS` Badge Spam & Enforce Tabular Numerals**: Switch micro-labels, nav chips, and status pills to crisp Sentence Case (`12px` weight `500`), apply `font-variant-numeric: tabular-nums` + right alignment to every currency and numeric column, and restrict `JetBrains Mono` strictly to PNRs, room IDs, and currency amounts.
10. **Replace Text-Only `EXEC-01B` Cards & Adapt Staff PWA (`:4102`) for Desktop**: Turn `Staff PWA` desktop from a lonely 440px strip into a 2-column supervisor grid with a bottom mobile tab bar on phones; replace `EXEC-01B`'s 18 text-only description boxes and `PMS-01`'s empty dot grid with real visual telemetry gauges/sparklines and real Gantt booking bars.
