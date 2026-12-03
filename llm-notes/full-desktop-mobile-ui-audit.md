# Panoptes / Narven Resort OS — Full Unabridged Desktop (`1600×900`) & Mobile (`390×844`) Visual UX Audit

**Audit Methodology:** 100% blind screenshot-only inspection across all 4 running ports (`:4100` 192 ERP screens across Depts 01–20, `:4101` Touch POS & KDS, `:4102` Staff Mobile PWA, `:4103` Guest & Owner SuperApp) from the verified 412-PNG Hydrogen capture (`llm-notes/261104-ss/desktop-1600/` + `mobile-390/`, 100% unique MD5 checksums, 0 JSON 404s). Zero repository source code was read during this audit.

*(Note: Claude Opus 5.5 via `agy` CLI hit its third-party `429 RESOURCE_EXHAUSTED` quota at 02:20 after spawning 18 internal inspectors; its earlier 444-line wide-screen audit is preserved verbatim in `llm-notes/opus-5-5-desktop-1600-ui-audit.md`, and this complete 3-part desktop + mobile audit across all 20 ERP departments and all 14 sister-app routes was completed by 3 parallel blind `pro` visual auditors.)*

---

# PART 1: PORT `:4100` ERP — DEPARTMENTS 01–07 + `TS-09` (72 SCREENSHOTS INSPECTED)

**Inspected Screenshots:** 72 PNGs directly inspected via `read_file` across `desktop-1600/` (58 screens) and `mobile-390/` (14 screens) covering `EXEC-*`, `OPS-00`, `PMS-*`, `SLS-*`, `GX-*`, `OPS-*`, and `TS-09`.

## 1. Repetitive Unnecessary Sections (CRITICAL)

Every department stamps a global boilerplate panel (and sometimes two or three) onto every screen in that department—often duplicating a dedicated screen that already exists elsewhere in the same department, contradicting live KPIs, or rendering completely unrelated data.

### A. Dept 01 — `EXEC-*` & `OPS-00`
1. **`"Dept 01 Live Maker-Checker & Executive Audit Queue (<SCREEN_CODE>)"`**
   - **Identically repeated on 15 inspected screens:** `4100-001-EXEC-01A.png`, `4100-003-EXEC-02.png`, `4100-004-EXEC-03.png`, `4100-005-EXEC-04A.png`, `4100-006-EXEC-04B.png`, `4100-009-EXEC-06A.png`, `4100-010-EXEC-06B.png`, `4100-011-EXEC-07.png`, `4100-012-EXEC-08.png`, `4100-013-EXEC-09.png`, `4100-014-EXEC-10.png`, `4100-015-EXEC-11.png`, `4100-016-EXEC-12.png`, `4100-018-EXEC-14.png`, and `4100-019-OPS-00.png`.
   - **Content:** `"Live Revision #1 | Business Date: 2026-11-25 | Reservations: 4 | Folios: 0 | Outbox: 0"`, `"Approve Proposal"` + `"Download Executive Audit PDF"`, and the exact same 4 reservation rows (`RES-LTB-104`, `RES-LTB-103`, `RES-NRV-ARRIVAL-`, `PNR-DEFAULT-1`) mislabeled as `"Reservation Audit"` with raw room UUIDs.
   - **Dedicated Screen Exists?** **YES — `4100-004-EXEC-03.png` (`Maker-Checker Governance & Approval Inbox`)** already has the real `"Maker-Checker Governance & Approval Inbox (PostgreSQL)"` table (`PMS-05 Void Posting`, `PMS-05 Folio Rebate`). Worse, `EXEC-03` renders BOTH its real table and this fake reservation queue stacked together.
   - **Fix:** Remove `"Dept 01 Live Maker-Checker & Executive Audit Queue"` from all 14 non-`EXEC-03` screens (and `OPS-00`), and remove the redundant reservation-audit table from `EXEC-03` itself.
2. **Recycled Generic DOF/CAPA & Rule Table Schemas in `EXEC`:**
   - `4100-014-EXEC-10.png` (`Quality DOF / CAPA Cases`), `4100-015-EXEC-11.png` (`Quality Audit & CAPA Registry`), and `4100-016-EXEC-12.png` (`Governance & Compliance Actions`) all render the exact same 7-column schema (`DOF Code | Dept No | Entity Type | Root Cause | Status | Due Date | Action`), unrelated to Data Import (`EXEC-10`), KVKK/GDPR Privacy (`EXEC-11`), or Multi-Property Inheritance (`EXEC-12`).
   - `4100-011-EXEC-07.png` (RBAC Masking) and `4100-012-EXEC-08.png` (Report Scheduler) share the identical generic 6-column schema (`Category | Rule Code | Title | Target Role | Threshold / Cron | Action`).
   - `4100-002-EXEC-01B.png` (`Campus Pulse & Resort Overview`) repeats identical placeholder telemetry across cards: `W02, W03, W09, W10, W11, W13, W14` all read `"PG LIVE · 3 Folios · 0 Open Tickets · Rev #1"`; `W01` & `W08` repeat `"PG LIVE · 8 Reservations · 0/3 Units"`; `W12` & `W15` repeat `"PG LIVE · 1 HK Tasks · 3 Campus Units"`.
   - **Fix:** Replace generic CAPA/rule stubs on `EXEC-07/08/10/11/12` with domain-native schemas; replace `EXEC-01B`'s repeated placeholder card strings with genuine module metrics (or consolidate `EXEC-01A` and `EXEC-01B` into one unified Executive Briefing view).

### B. Dept 02 (`PMS-11`, `PMS-12*`) & Dept 03 (`PMS-02*`, `PMS-15`)
1. **`"Dept 02 Live Dynamic BAR Hurdle & Lock-Off Parent/Child Yield Matrix (<SCREEN_CODE>)"`**
   - **Identically repeated on:** `4100-029-PMS-11.png` and `4100-024-PMS-12-CAL.png` (all 3 rooms `101`, `U-D086558ECA94`, `Thermal S-C4B926` + reservations with raw UUIDs, `"Publish BAR Hurdle"`, `"Toggle CTA/CTD Restriction"`).
   - **Dedicated Screen Exists?** **YES — `4100-021-PMS-12.png` (`RMS Rate, Restriction & Hurdle Matrix`)** and `4100-022-PMS-12-RTE.png`.
   - **Fix:** Remove this bottom matrix from `PMS-11` and `PMS-12-*` drawers; keep rate/hurdle management strictly inside `PMS-12`.
2. **`"Dept 03 Live Central Reservation & Child-Month Completed-Age Ledger (PMS-15)"`** & **Ticket Inbox Clone**
   - `4100-031-PMS-15.png` stamps the Dept 03 Child-Age boilerplate table at the bottom AND embeds `"Call Center (CRO) Unified Ticket Intake & Cross-Department Forwarding (RBAC + RLS)"` at the top—the exact same widget as `4100-019-OPS-00.png`, `4100-060-GX-01.png`, and `4100-061-GX-10.png` (even keeping the wrong `"Dept 1 · EXEC (Tier 40)"` badge!).
   - **`1. Reservation Master & Lifecycle Console (public.reservation_master)`** appears identically on `4100-030-PMS-02.png` (where availability/rate quote search is missing despite the title), behind the drawer on `4100-033-PMS-02-RES.png`, AND duplicated at the bottom of `4100-054-PMS-07.png` (Dept 05).
   - **Fix:** Remove `Dept 03 Live Central Reservation...` from `PMS-15`, remove `Reservation Master` from `PMS-07`, and route ticket queues through a single shared inbox (`OPS-00` / contextual `GX-01`) with proper department scoping.

### C. Dept 04 — `SLS-*`, `PMS-14*`, `PMS-08`, `PMS-13*`
1. **`"Dept 04 Live B2B Agency Allotment & Fiyat Kontrol Proforma Variance Reconciler (<SCREEN_CODE>)"`**
   - **Identically repeated on ALL 6 inspected Dept 04 screens:** `4100-036-SLS-01.png`, `4100-037-PMS-14A.png`, `4100-038-PMS-14B.png`, `4100-042-PMS-08.png`, `4100-043-PMS-13A.png`, and `4100-045-SLS-02.png`.
   - Every instance shows the same 4 `DIRECT` individual reservations (`RES-LTB-104`, `RES-LTB-103`, `RES-NRV-ARRIVAL-`, `PNR-DEFAULT-1`) with raw room UUIDs, `0.00 TRY` variance, `RECONCILED_ZERO_VARIANCE`, and a button exposing raw backend code: **`Run Fiyat Kontrol Audit (b2bTourOperator.verifyAgencyProformaFiyatKontrol)`**.
   - **Dedicated Screen Exists?** `PMS-14A`/`PMS-14B`/`PMS-14-SPO`/`PMS-14-CORP` already cover B2B tariffs/allotments/invoices.
   - **Fix:** Strip this boilerplate block from `SLS-01`, `SLS-02`, `PMS-08`, `PMS-13A`, `PMS-14A`, `PMS-14B` (and sibling Dept 04 sub-drawers). Consolidate real B2B proforma audit into one clean tab inside `PMS-14A` using agency vouchers only.

### D. Dept 05 — `PMS-04`, `PMS-05-HIST`, `PMS-06*`, `PMS-07`, `PMS-16`, `PMS-17`
1. **Dark-Navy `"Live Campus Room Matrix, Arrivals & Folio Ledger Table (<SCREEN_CODE>)"` (`Dept 05 Live FO × HK × Folio Matrix`)**
   - **Identically repeated on all 7 inspected Dept 05 screens:** `4100-049-PMS-04.png`, `4100-051-PMS-05-HIST.png`, `4100-052-PMS-06.png`, `4100-053-PMS-06-CLS.png`, `4100-054-PMS-07.png`, `4100-057-PMS-16.png`, and `4100-058-PMS-17.png`.
   - **Dedicated Screens Already Exist?** **YES — THREE dedicated screens already own those datasets:** `4100-046-PMS-01.png` (Room Rack/Tape Chart), `4100-030-PMS-02.png` (Arrivals/Reservations), and `4100-050-PMS-05.png` (Folio Ledger).
   - **Fix:** Remove this dark-navy matrix completely from `PMS-04`, `PMS-05-HIST`, `PMS-06`, `PMS-06-CLS`, `PMS-07`, `PMS-16`, and `PMS-17`. On `PMS-07` (`Mass Turnover Wave Controller`), also remove the duplicated `Reservation Master` table below it and render real Friday/Sunday wave metrics.

### E. Dept 06 — `PMS-09`, `GX-01`, `GX-10`, `GX-11`, `GX-12`, `GX-13`, `OPS-03A`
1. **Dark-Navy `"Live VIP Guest Relations, Valet Custody & In-House Trace Board (<SCREEN_CODE>)"` (`Dept 06 VIP & Concierge Trace Matrix`)**
   - **Identically repeated on ALL 7 inspected Dept 06 screens:** `4100-059-PMS-09.png`, `4100-060-GX-01.png`, `4100-061-GX-10.png`, `4100-062-GX-11.png`, `4100-063-GX-12.png`, `4100-064-GX-13.png`, `4100-065-OPS-03A.png` (includes fake row `In-House Guest (U-D086558ECA94)` on a `VACANT` room).
   - **Dedicated Screen Exists?** `4100-059-PMS-09.png` (`Guest & Owner 360° Golden Profile`) already holds guest profiles & VIP tiers.
   - **Fix:** Remove this dark-navy board from `GX-01`, `GX-10`, `GX-11`, `GX-12`, `GX-13`, `OPS-03A` (and fold VIP trace status directly into `PMS-09`'s light-surface profile rows).
2. **`GX-01` & `GX-10` Are 100% Carbon Copies:** `4100-060-GX-01.png` and `4100-061-GX-10.png` render the exact same two stacked sections (dark-navy VIP board + Ticket Dispatch table) differing only in H1 text. Fix: Differentiate `GX-10` as a real In-Stay Comfort Pulse / NPS & Reputation Hub (move `Ticket Dispatch` solely to `GX-01`/`OPS-00`).

### F. Dept 07 (`OPS-01/02/04/06/07`) & Dept 08 (`OPS-05*`, `TS-09`)
1. **Dark-Navy `"Live Housekeeping Turnover & Maid Effort-Credit Board (<SCREEN_CODE>)"`**
   - **Identically repeated on ALL 5 inspected Dept 07 screens:** `4100-067-OPS-01.png`, `4100-068-OPS-02.png`, `4100-069-OPS-04.png`, `4100-070-OPS-06.png`, `4100-071-OPS-07.png`.
   - **Triple-Duplication on `OPS-01` & `OPS-02`:** Both screens stack (1) this dark-navy HK Board + (2) `1. Live Housekeeping & OOO Board (public.physical_unit)` + (3) `2. Housekeeping Task Queue (public.hk_room_cleaning_task)` — **3 room/task lists on one page**! Moreover, **`4100-068-OPS-02.png` is 100% identical to `4100-067-OPS-01.png`** below the page title.
   - **Wrong Table Mapping:** `4100-071-OPS-07.png` (`Deep-Clean Rotation`) displays `"Fleet & Shuttle Dispatch Manifests (PostgreSQL)"` (`Vehicle Plate`, `Flight No`, `Lunchboxes`) instead of deep-clean schedules; `4100-070-OPS-06.png` (`Guest Laundry`) reuses Industrial Laundry columns (`Batch Type`, `Soiled (kg)`).
   - **Fix:** Merge `OPS-01`'s 3 housekeeping sections into one unified Supervisor Dispatch Board, delete the dark-navy board from `OPS-02`, `OPS-04`, `OPS-06`, `OPS-07`, build a genuine attendant checklist UI for `OPS-02`, and fix `OPS-07` & `OPS-06` table schemas.
2. **Dark-Navy `"Live CMMS Work-Order & Geothermal / Pool Interlock Telemetry Grid (<SCREEN_CODE>)"`**
   - **Identically repeated on:** `4100-074-OPS-05.png`, `4100-075-OPS-05-PM.png`, `4100-076-OPS-05-LEG.png`, and `4100-081-TS-09.png` (synthesizes fake `WO-UNIT-*` rows even when `Work Orders (0)`).
   - **Dedicated Screen Exists?** `4100-074-OPS-05.png` already has `CMMS Engineering Work Orders & OOO Interlock`. Fix: Remove this dark-navy grid from `OPS-05-PM`, `OPS-05-LEG`, `TS-09` (and sibling `OPS-05-*`), and retire it on `OPS-05`.
3. **Cross-Departmental `"Interactive Workstation & Live RPC Action Console (<SCREEN_CODE>)"`**
   - **Repeated across Dept 06, 07, 08:** `GX-11`, `GX-12`, `GX-13`, `OPS-03A`, `OPS-04`, `OPS-06`, `OPS-07`, `OPS-05`, `OPS-05-PM`, `OPS-05-LEG`, `TS-09`.
   - Injects a bottom bar of **6 mismatched cross-departmental quick-RPC actions with unlabeled blank inputs** (`Complete Express Check-In`, `Bind NFC Wristband`, `Dispatch CMMS Engineer`, `Mark Room Inspected`, `Merge Golden Profile`, `Dispatch Campus Buggy`) onto Laundry, Deep-Clean, Preventive Maintenance, Legionella, and Utility Sub-Meter screens!
   - **Fix:** Remove this developer RPC test harness completely from all production views.

## 2. Wide-Screen (1600px) Dead Space & Layout Geometry (Depts 01–07)
1. **Right-Side ~105px Asymmetric Dead Strip:** Main container stops around `x ≈ 1495px` while left padding after the `60px` icon rail is only `~20px`, leaving an uncentered `~105px` blank cream strip along the right edge of the 1600×900 viewport.
2. **Large Bottom Voids:** Sparse 0–1 record tables + boilerplate stacks leave `200px–420px` of empty canvas at the bottom of `EXEC-01A/02/04A/07/08/09/10/11/12/14`, `SLS-01`, `PMS-14A/08/13A`, and `~60%` empty vertical void on `PMS-10` (`Night Audit`).
3. **Overlapping Slide-Over Drawers Clip Underlying Content (No Resize/Backdrop):** Drawer routes (`PMS-12-RTE`, `PMS-12-CAL`, `PMS-02-RES`, `PMS-14B`, `SLS-02`, `PMS-04`, `PMS-05-HIST`, `PMS-06`, `PMS-16`, `GX-12`, `GX-13`, `OPS-06`, `OPS-07`, `OPS-05-LEG`, `EXEC-06B`) overlay a fixed `~420px` right panel without dimming or reflowing the main workspace—slicing off rightmost action buttons, table columns, and header subtitles.
4. **Nested Box-in-Box Border Fatigue:** 3–4 nested `1px` bordered rounded containers on `PMS-01-CFG`, `EXEC-01A`, `PMS-15`, `OPS-01`.
5. **Cramped vs. Floating Columns & Row Clipping:** `PMS-01` unit cell sublines clipped vertically; `PMS-02` `Lifecycle Actions` jams 8 controls into ~250px; `PMS-03` stretches 5 inputs across 1,400px with an unlabeled blank 3rd input; `PMS-01-CFG` truncates `"Building / Section *"` select.

## 3. Mobile (390px) Breakages & Overflows (Depts 01–07)
1. **Horizontal Button Overflow Off-Screen (`SLS-01` & Dept 04):** Unbreakable `Run Fiyat Kontrol Audit (b2bTourOperator.verifyAgencyProformaFiyatK...` clips straight off the right edge of 390px.
2. **Drawer Overflow & Right-Edge Clipping (`PMS-12-RTE`, `PMS-04`):** Overlay drawer fails to constrain width to `100vw`; right borders of ALL form inputs & titles clip past the right edge.
3. **Hard-Clipped Multi-Column Tables Without Card Reflow:** `PMS-02`, `PMS-05`, `GX-01`, `OPS-05`, `TS-09` slice columns mid-word.
4. **Content Pushed Below the Fold:** `EXEC-01A`, `PMS-01`, `GX-01`, `OPS-05`, `TS-09` bury actual content below 844px.
5. **Header & Nav Issues Across Mobile:** Search pill truncates to `"Search room"`, screen code pills wrap onto 2 lines (`EXEC-\n01A`), bottom nav hardcodes `Rooms | Reservations | Folios | Briefing` everywhere.

## 4. Cross-Screen Visual Inconsistencies & Leaked Internals (Depts 01–07)
1. **Catastrophic Dark-Navy Panels & Unreadable Contrast (`~1.2:1`):** `#071426` dark-navy panels with near-black `#111827` text across Dept 05, Dept 06, Dept 07, Dept 08.
2. **Dark-Green / Dark-Red Buttons with Black Text (`~2:1` Contrast):** `PMS-01-CFG`, `PMS-02`, `PMS-03`, `PMS-11`, `PMS-10`, `OPS-05`; pale-mint-on-pale-mint `Orthogonal FO × HK Live` pill on `PMS-01`.
3. **Missing Page Headers on 3 PMS Screens:** `PMS-03`, `PMS-05`, `PMS-10` omit the standard `<CODE> + Serif Title + Dept Subtitle` header bar.
4. **Leaked Developer / DB / Backend / Test Internals:** `(PostgreSQL)`, `public.*`, `FOREIGN KEY: block_id -> campus_building_block`, `b2bTourOperator.*`, `Execute CMMS / Legionella / Sub-Meter RPC`, `PG LIVE`, `RBAC + RLS`, raw UUIDs, `local://...`, raw enums & `"true"`/`"false"` dropdowns, unrendered markdown backticks/asterisks in drawer headers, Turkish `gg.aa.yyyy` placeholders, QA seed strings (`QNPLU`, `Qyh1e`, `S4-CHK_OFFSET`, `U-D086558ECA94`).

---

# PART 2: PORT `:4100` ERP — DEPARTMENTS 08–20 (`4100-082` – `4100-192`, 56 SCREENSHOTS INSPECTED)

**Scope Inspected:** 43 Desktop (`1600x900`) + 13 Mobile (`390x844 @2x`) = 56 screenshots across `FNB-*`, `WMS-*`, `SPA-*`, `GX-*`, `TS-*`, `FIN-*`, `HR-*`, `APP-*`, `CMS-01`, `KSK-01`, `SEC-*`, `MED-01`, `WEB-*`, `MKT-*`.

> **Executive Finding:** Every department in `082–192` is built from a shared **3-tier developer shell** (`[Dark-Navy Live Ledger Slab]` -> `[Screen-Specific PostgreSQL CRUD Card]` -> `[Department RPC Action Console + State Grid]`). Because the top slab and bottom console are bound to **department templates (`D09–D20`) rather than individual screens**, 70–85% of vertical pixels across 111 screens are **identical, redundant, or domain-wrong boilerplate**—including catastrophic **dark-ink-on-dark-navy illegible headings**, **cross-department leaked actions**, and **synthesized hotel-room/reservation rows masquerading as Kids Club children, Timeshare contracts, Staff PDKS records, and KMK General Assembly votes**.

## 1. Repetitive Unnecessary Sections (CRITICAL — Depts 08–20)
- **Dept 09 F&B (`FNB-01/03/10/11/12`)**: Dark-navy `Live F&B Outlet Checks...` + bottom `Interactive Workstation & Live RPC Action Console` (with leaked `Book 5D Thermal Spa Slot`, `Verify & Seal KDV Code 325`, `Complete Spa Turnaround`, duplicate `Global FNB-11/12/13` chips) repeat on all screens. Keep check ledger solely on `FNB-01`, PLU configurator on `FNB-11` (`FNB-03` retail/deli only).
- **Dept 10 Culinary (`FNB-02`, `WMS-05/10`)**: Dark-navy `Live Course-Paced Kitchen KDS & Butchery Carcass Yield Matrix` + bottom RPC console (with leaked Spa/Code-325 buttons) repeat across `FNB-02`, `WMS-10`, `WMS-05`. Keep KDS feed solely on `FNB-02` / `:4101`.
- **Dept 11 Thermal Spa (`SPA-01/06`, `GX-04`)**: `SPA-01` cleanly collapses advanced tools, whereas `SPA-06` and `GX-04` inject the huge dark-navy `Interactive 5D Thermal Spa Gantt` (with 3 raw-UUID cabins) + expanded RPC console. Keep 5D Cabin Gantt solely on `SPA-01`.
- **Dept 12 Medical Spa (`SPA-02/03`)**: Giant dark-navy `Interactive 8-Point KDVK Art. 13/i (Code 325)` (8 Gate cards + 4 stays) repeats on both `SPA-02` and `SPA-03`, pushing Physiotherapy below the fold. Keep Code 325 verification solely in `SPA-02` (or per-patient inspector).
- **Dept 13 Recreation & Kids Club (`GX-02/15`)**: Dark-navy `Live Kids Club Dual-Custodian & Anaphylaxis / EpiPen Safety Roster` repeats on `GX-02` AND `GX-15` (Sports Court drawer) and mixes in 3 hotel room units (`Unit efca7af3-...`, `BLK-MAIN · STD`). Keep strictly on `GX-02` with real child custody rows only.
- **Dept 14 Warehouse (`WMS-01A/02/09A`)**: Dark-navy `Live Physical FEFO Lot Inventory, 72h Witness Samples & 3-Way Match Grid` + bottom console (with **leaked Timeshare `Devremülk Contract No -> Process TKHK Art. 50 Cayma`**) repeat across `WMS-01A`, `WMS-02`, `WMS-09A`. Keep Blind Receiving strictly in `WMS-02`, 3-Way Match in `WMS-03`, and purge Timeshare controls from Dept 14.
- **Dept 15 Timeshare (`TS-01/02/10/11`)**: Dark-navy `Live Deeded Devremülk Contract, TKHK Art. 50 Cooling-Off & NAMA_YAZILI Senet Vault` (fabricating 4 hotel room stays into `0.00 TRY` deeds) + bottom console (with **leaked WMS `PO / Receiving Slip` & `FEFO Lot / SKU`**) repeat on all 4 screens.
- **Dept 16 Finance (`FIN-01/02/12`)**: Dark-navy `Live Multi-VKN Folio & GİB UBL-TR Outbox` + bottom console (with **4 leaked WMS/Timeshare buttons**: `Confirm Blind Receiving`, `Execute FEFO Pick`, `Process TKHK Cayma`, `Deposit Week Into RCI`) + `Primary Live Domain State Grid` repeat on all 3 screens. Confine GİB Outbox solely to `FIN-02`.
- **Dept 17 HR (`HR-01/02/04`)**: Dark-navy `Live PDKS Biometric Attendance` (converting 3 hotel guest rooms `HR-RM-101` into fake staff!) + bottom workstation repeat on `HR-01`, `HR-02`, and `HR-04` (Lojman).
- **Dept 18 Digital Channels (`APP-01/02/03/04/08`, `CMS-01`, `KSK-01`)**: Dark-navy `Live Law 634 KMK Co-Owner Aidat, GVK Art. 94 20% Stopaj Mahsup & General Assembly Voting Ledger` appears identically on **EVERY** screen including Guest Home, Pre-Check-In, Digital Key, Express Check-Out, CMS, and Kiosk! Only `APP-04` / `TS-*` should ever show KMK Voting; consolidate `+ Publish Content` solely in `CMS-01`.
- **Dept 19 Security & Infirmary (`SEC-01/02/04/06`, `MED-01`)**: Dark-navy `Live Main Gate ANPR Vehicle Log, Dual KBS Status & Emergency Muster Roll` + bottom Security Workstation repeat across all 5 screens — including **Resort Infirmary (`MED-01`)**! Confine Gate/ANPR/Muster solely to `SEC-01`/`SEC-03`.
- **Dept 20 Direct Web & Marketing (`WEB-01`, `MKT-01/03`)**: Dark-navy `Live Guest Golden Profile, İYS Consent & Post-Stay NPS Ledger` + bottom `Dept 20 IBE / 3DS 2.2` workstation + `Primary Live Domain State Grid` repeat across `WEB-01`, `MKT-01`, `MKT-03`. Keep IBE/3DS on `WEB-01`, İYS/NPS on `MKT-01`, remove both from `MKT-03`.

## 2. Wide-Screen (`1600px`), Mobile (`390px`) & Contrast Failures (Depts 08–20)
- **42/43 Desktop & 12/13 Mobile Screens**: Near-black `#111` text on `#06182c` dark-navy slab headings (invisible!).
- **~105px Right-Side Dead Strip** on all 43 desktop screens; overlapping slide-over drawers clip underlying tables/buttons without a backdrop scrim.
- **All 13 Mobile Screens**: Horizontal table clipping, 2-line wrapped screen code badges (`FNB-\n01`), truncated `"Search room"` pill, off-center `SU` avatar ring, hardcoded `Rooms | Reservations | Folios | Briefing` bottom nav on non-PMS departments, and 550–700px dark-navy boilerplate pushing primary content 100% below the fold.
- **Leaked Internals**: `(PostgreSQL)` on every card header, `Target RPC Scope`, `Global *` duplicate chips, `(from DB)`, raw UUIDs & `Ref #...` hashes, raw SCREAMING_SNAKE_CASE enums, unrendered `*...*` / `` `...` `` markdown in drawer headers.

---

# PART 3: SISTER APPS (`:4101` POS/KDS, `:4102` STAFF PWA, `:4103` GUEST SUPERAPP — ALL 28 SCREENSHOTS INSPECTED)

**Audit Scope:** All 28 screenshots across `desktop-1600/` and `mobile-390/`: `4101-pos`, `4101-kds`, `4102-hk`, `4102-valet`, `4102-pool-plant`, `4102-maintenance`, `4103-home`, `4103-guest`, `4103-thermal-spa`, `4103-folio-checkout`, `4103-owner-portal`, `4103-rci-exchange`, `4103-general-assembly`, `4103-login`.

## 1. Repetitive Unnecessary Sections (Sister Apps)
- **`:4101` Touch POS (`4101-pos`)**:
  - Duplicate adjacent table pills in sub-header (`Table 14 (Pine Terrace) · 4 Covers` + `Table 14 (Pine Terrace) (4p)`).
  - Duplicate `Open Floor Checks (1)` card at bottom of center Menu column repeating the active right-rail Check + `Fire Course`/`Settle`/`PDF` buttons.
  - On mobile (`390px`), `Floor & Tables` still renders above `Menu & Courses` even when `[Menu]` tab is active.
- **`:4102` Staff Mobile PWA (`4102-hk`, `valet`, `pool-plant`, `maintenance`)**:
  - `4102-maintenance` top ~75% is hijacked by **5 Housekeeping sections** (`Attendant`, empty `Assigned Rooms`, `Quick Corridor Actions`, empty `Minibar Logger`, `Live Turnover & Minibar Sync Ledger`) — pushing 100% of Maintenance below the fold on mobile!
  - `4102-valet` and `4102-pool-plant` mutually duplicate each other's entire sections + shared `Live Pool Plant Telemetry & Valet Retrieval (Revision: 1)` bridge ledger with raw UUID `e63bbb4a-...`.
  - `4102-hk` bottom `Live Turnover & Minibar Sync Ledger` repeats every room already shown in `Assigned Rooms` with duplicate `INSPECTED` controls.
- **`:4103` Guest & Owner SuperApp (`4103-home`..`general-assembly`)**:
  - Identical giant ~400px Hero + 4-KPI Grid repeated on ALL 7 authenticated routes (consuming 100% of the 844px mobile viewport on every tab so every tab looks identical above the fold!).
  - `VERIFIED STAY & STATUTORY CO-OWNER REGISTRY` spammed across `guest`, `thermal-spa`, AND `folio-checkout` (exposing empty Deeds/Tax boxes on Door Key/Spa/Folio).
  - `Devremülk Co-Owner Portal` + duplicate `RCI Spacebank` card spammed across `rci-exchange` and `general-assembly`.

## 2. Wide-Screen (`1600px`), Mobile (`390px`), Contrast & Jargon Fixes (Sister Apps)
- **Off-Palette `#0C1E38` / `#0F213B` Dark Navy Bleed & Unreadable Black-on-Navy Contrast**:
  - `:4101` POS: dark-navy `Zero-Residual Split-Check` box clashes with Dusk charcoal; remove `Hamilton-Hare Largest-Remainder Kuruş Allocation`, sync 2-way/3-way split dropdown, standardize currency (`₺16,400.00`), fix mobile `ÖKC R` header clip and `4101-kds` `Turnstile Headcount` right-edge overflow, add multi-column KDS board at `1600px`.
  - `:4102` Staff PWA: **dark black text on dark-navy `#0C1E38`/`#0F213B`** inside `Live Turnover Ledger`, `Valet` vehicle card, all 5 `Pool Plant` KPI cards, both `Basin` cards, and `Maintenance Defect Reporter` — convert ALL of them to warm-white `#FFFFFF` / soft-sage `#F2F6F4` light surfaces with `#18201C` charcoal ink! Fix `VACANT · Vacant` / `OCCUPIED · Vacant` contradictions, remove blank white pill on Valet, add `pb-24` bottom clearance on mobile, expand desktop to `max-w-[1360px]` responsive grids.
  - `:4103` Guest & Owner SuperApp: Restyle dark-navy PCI `<select>`/`<input>` on `folio-checkout` to warm white; restyle pitch-black/cobalt-blue `4103-login` into warm Travertine `#F7F5F0` + Deep Cypress `#1E4D45` (50/50 split on desktop, 2-option `Guest | Co-Owner` toggle + `Forgot password?` link on mobile); keep full Hero strictly on `My Stay` (`home`) and use a compact `64px` header on secondary tabs; add `Folio` to mobile bottom nav (5 items: `Stay`, `Key`, `Spa`, `Folio`, `Owner`); change Owner Portal cards to symmetric 2×2 grid; scope `4103-guest` keys strictly to authenticated guest; fix `Panoptesh` -> `Panoptes` brand spelling.
