# Panoptesh Hospitality Suite: UI/UX and Visual Consistency Red-Team Review

**Reviewer role:** Principal Enterprise Hospitality Product Designer / UI Red-Team
**Date:** 2026-11-16
**Scope:** :4100 Enterprise PMS/ERP · :4101 Touch POS/KDS · :4102 Staff Mobile PWA · :4103 Guest & Devremülk Co-Owner SuperApp
**Evidence base:** 33 flagship PNGs (`screenshots/01-flagship-screens/`), a sample of the 192-screen catalogue (`screenshots/02-all-192-catalogue-screens/`), and a static audit of `packages/ui/src/hospitality-design-system-css.ts`, `apps/web-enterprise/src/portal-server.tsx`, `apps/web-enterprise/src/screens/*.tsx`, and the server and screen files of the three satellite apps.
**Constraint honoured:** No source files were changed. This document is the only artifact.

---

## 0. Verdict

The user's critique is correct, and it understates the problem. The suite does not have a color problem. It has **no design system**. What it has is a utility-class free-for-all that happens to share a dark background.

- Each screen picks hues by mood ("this KPI feels purple") instead of by meaning. The same hue means opposite things on different screens. For example, amber is *VIP guest* on the tape chart, *liabilities* on FIN-01, *warning SLA* on KDS, *Effort Credit* on Housekeeping, and *page title* on the SuperApp.
- The four apps run **four separate `<style>` blocks** and four visual identities: Slate+Sky (PMS), Slate+Orange/Green (POS), Slate+Teal (Staff), and Obsidian+Gold+Teal (SuperApp).
- Developer telemetry ("Revision #8", "Live Domain State & Telemetry Stream", "LIVE POSTGRESQL + CROSS-APP BRIDGE ACTIVE", "Raw RPC Test Harness", "Tenant: default-tenant") is shown to receptionists, waiters, housekeepers, **and hotel guests**.
- Several screens render visibly broken because classes are referenced in TSX but **never defined in any CSS**. The God-View wall, the tape-chart KPI legend, the tape-chart block filters and the Department Hub all collapse into unstyled text.

A serious buyer (a GM or CFO coming from ElektraWeb or Opera Cloud) will judge this as a demo, not a system of record, within about five seconds. The fix is not "tone down the colors". The fix is: **one token set, one shell, one component grammar, and a hard color budget enforced by lint.**

---

## 1. Quantified Evidence (static audit)

Measured across the DS file, the portal shell, all 11 enterprise screen files and the 3 satellite apps (server and screens).

| Metric | Measured | Target after remediation |
|---|---:|---:|
| Chromatic Tailwind utility uses (`bg/text/border/from/to/ring-<hue>-<n>`) | **3,061** | < 60, all inside primitives |
| Distinct chromatic utility classes | **216** | 0 in screen files |
| Hue families in use | **13** (emerald 1,066 · indigo 574 · amber 500 · rose 223 · sky 203 · purple 198 · blue 93 · teal 86 · cyan 84 · pink 17 · orange 7 · red 6 · yellow 4) | 1 brand family (navy) + 3 semantic |
| Tinted "-900/-950" backgrounds (`bg-emerald-950`, `bg-indigo-900/60`, `bg-purple-950`…) | **~330 uses across 25+ variants** | 0 |
| Unique hex literals | **135** | ~24 (token file only) |
| `rgba()` literals | **154** | token-only |
| Gradients (`linear-/radial-gradient`, `bg-gradient-to-*`) | **52** | 0 (1 allowed: guest hero image scrim) |
| Coloured left/top accent borders (`border-l-2`, `border-left:4px <hue>`, `border-top:3px <hue>`) | **~70** | 0 decorative; semantic state strip on KDS only |
| Emoji glyphs in UI strings | **149** (worst: Depts17To20 25, SuperApp 20, portal shell 15, Staff 15) | 0. Use a single 16px line-icon set |
| `font-mono` / `monospace` uses | **1,493** | Codes and IDs only (~150) |
| `uppercase` uses | **450** | Column headers and eyebrows only |
| Distinct font sizes | **≥ 20** (9, 10, 11, 12, 12.5, 13, 13.5, 14, 15, 16, 18px + 8 rem variants + xs…2xl) | 6 |
| Distinct border radii | **≥ 14** (2, 3, 4, 6, 8, 10, 12, 14, 16px, 50%, 9999px, rounded, -md, -lg) | 3 (4px, 6px, pill) |
| `var(--token)` uses in app code | **16** | Every color comes from a token |
| CSS custom properties in DS | 37, of which **14 are accent hues + 3 glow shadows** | Accent tokens reduced to semantic roles |

Per-file chromatic class density (top offenders): `Depts09To12` 449 · `Depts17To20` 412 · `Depts01To04` 394 · `Depts13To16` 379 · `Depts05To08` 263 · `EngineeringSecurityAndGovernance` 257 · `MedicalAndRecreation` 229 · **DS file itself 205** · `FinanceAndStatutory` 193 · `CommercialAndCrm` 133.

> [!IMPORTANT]
> The design-system file is itself a rainbow source. `:root` declares `--accent-sky/indigo/emerald/teal/gold/rose/violet` (each with a `-bright` twin) as first-class tokens, plus `--shadow-glow-gold/teal/emerald`. Its header comment names the target aesthetic as *"Obsidian + Warm Gold + Geothermal Teal Luxury"*. The system was designed to be colorful. Screens only amplified it.

### 1.1 Orphaned classes: visibly broken rendering

These classes are used in TSX but defined nowhere in `packages/*/src` or `apps/*/src`:

| Class | Where used | Visible symptom |
|---|---|---|
| `kpi-pill`, `tape-kpi-strip` | PMS-01 tape chart toolbar | "Total Units: 18 (512 Campus Cap)Occupied In-House: 3Due-In Arrivals: 3…" runs together as one colored string, with no spacing (screenshot 01) |
| `filter-pill` | PMS-01 block filters | Four unreadable white browser-default buttons under the KPI line (screenshot 01) |
| `spec-badge` | PMS-03 orthogonal readiness | Badge renders as a raw bar of tinted text |
| `widgets-grid-18`, `godview-widget-card` (+ `widget-*` children) | EXEC-01B God-View | The "18-widget command wall" renders as a **plain vertical text list** ("W01Dept #2 … ●STREAMING ACTIVE") (screenshot 07) |
| Dept-hub section classes | SPA-01 Department Hub (catalogue 098) | Raw run-on text: "Suite AB-01: Aile Banyosu (Termal)10:00 - 11:30 \| Drain & Clean…" |

The flagship executive screen being unstyled is the single most damaging credibility issue in the set.

### 1.2 Shell CSS fights the design system

`portal-server.tsx` injects the DS and then **re-declares the base reset** right after it, with a different font stack (no Inter), a different body color (`#f1f5f9` vs DS `#f8fafc`), and a different line-height (1.4 vs 1.45). POS, Staff and SuperApp each ship their own `<style>` block with private hex values. There is no single source of truth.

### 1.3 Turkish-locale uppercase bug (visible everywhere)

English labels are passed through `text-transform: uppercase` while the document locale is Turkish. The result is dotted capital İ inside English words: **"UNİT / TYPE", "ASSİGNED UNİT READİNESS", "NATİONALİTY", "BİRTH DATE", "SEQUENTİAL ZERO-DOWNTİME PİPELİNE", "CONSOLİDATED MULTİ-VKN REVENUE", "GEOTHERMAL WELLHEAD", "STATUTORY SLA COUNTDOWN"**. To a Turkish reader this looks like a cheap localisation error. Either set `lang="en"` on English-labelled nodes, or (preferred) stop using CSS uppercase and write labels in sentence case.

---

## 2. Screen-by-Screen Visual and Color Critique

Notation: **🔴 Rainbow** = decorative color with no semantic meaning · **🟠 Structure** = grammar or layout failure · **⚫ Noise** = developer telemetry or marketing copy shown to operators.
*(These three markers are the only emoji in this document. They are review annotations, not UI.)*

### 2.1 :4100 Enterprise PMS / ERP

#### Global shell (every :4100 screen)
- 🟠 **Five stacked horizontal bars (~200px) before any content:** (1) brand plus app switcher, (2) quick-launch ribbon of 6 emoji tabs, (3) WAN/lease/partition/outbox pills, (4) global search, (5) F1–F12 hotkey strip plus "LIVE SSE BUS: RECONNECTING". Opera Cloud uses a 48px header. ElektraWeb uses a single menu bar plus a toolbar.
- ⚫ "WAN ONLINE (SYNCHRONIZED)", "Lease: 138 min remaining", "Partition Duration: 42 min", "Pending Outbox: 0 tx queued", "NORMAL" are infrastructure diagnostics. A receptionist cannot act on them. They belong in a status popover.
- ⚫ "LIVE SSE BUS: RECONNECTING" is permanently shown in green. A *reconnecting* state rendered in success-green is a semantic lie.
- 🔴 Emoji on every quick-launch tab (📅 🛎 📄 🌙 🛰 🏛) and on app switcher tabs (🖥 🍽 📱 ✨).
- 🔴 The F12 chip is indigo-filled with ⚡ and the other hotkeys are slate. The F12 chip competes with the page's primary action.
- 🟠 The sidebar mixes three code styles (D01 chips in sky, PMS-01 sub-items in sky mono, "RPT" in amber) and truncates every label ("Executive Management, Platform…"). A blue sky-colored code column beside every label doubles the visual weight of navigation.
- 🟠 The breadcrumb "WEB-ENTERPRISE / PMS-01" is green mono. The breadcrumb should be the quietest element on the page.

#### PMS-01 Tape Chart / Room Rack (01, 25)
- 🔴 **Five gradient reservation-bar colors with five unrelated meanings:** emerald (`status-checked-in`), sky (`confirmed`), indigo (`b2b`), amber (`vip`), violet (`devremulk`). That mixes *stay status* (checked-in/confirmed) with *guest segment* (VIP/B2B/owner) on one channel. A VIP who is checked in can only be one color, so one fact is always lost.
- 🔴 Bars are 9999px pill shapes with `linear-gradient`, white text, drop-shadow, and a hover `scale(1.01)`. That reads as consumer-app candy, not a blokaj grid.
- 🟠 Every bar repeats "1-Click Check-In / Folio / Room Control". That is 12× identical noise that pushes the guest name into truncation.
- 🟠 The room column concatenates without separators ("#101Block A1"). The FO×HK state ("OCCUPIED_STAYOVER × CLEAN") is printed in raw enum casing at the same weight as the room number.
- 🟠 Date columns have irregular widths (JUL 14 narrow, JUL 15–18 about 2× wide). The grid is not a grid.
- 🟠 The KPI legend and filters are broken (§1.1).
- ⚫ The header carries a "Revision #8" indigo chip, a "Business Date" emerald chip, and a full-width green "WAN Lease: LEASE_HOLDER_EDGE | Campus Edge Autonomy Active (718m remaining)" banner. The title is "500+ Unit Virtualized Lock-Off Tape Chart & Room Rack" with subtitle "Orthogonal FO x HK State Engine". These are engineering claims, not a page title.
- Drawer PMS-DRW-01 (25): no scrim, so the chart bleeds through. The content is a stub ("Canonical Hospitality Surface"). Refresh/Export/Audit Log buttons float outside the card.

#### PMS-01 Room Modal and F12 Badge Modal (02, 03)
- These are the **closest to the target**. The structure is clean: a single primary button, a neutral secondary, a calm surface.
- 🔴 Emoji inside buttons (🔑 🧹 💳 📂). Green "DUE_IN × INSPECTED" tag. Sky-mono subtitle "PMS-01 / PMS-03 / PMS-04 Orthogonal Room & Keycard Controller".
- 🟠 Language mixing: the modal is Turkish ("Oda & Rezervasyon Hızlı İşlem Merkezi") inside an English shell. "Guest (RES-NRV-ARRIVAL-01) (RES-NRV-ARRIVAL-01)" duplicates the PNR in place of a guest name. "8-Pencere Folyo Aç (PMS-05)" says 8 windows, but the folio screen has 4.
- ⚫ "(<200ms)" in the badge-modal title, plus "mTLS BOUND • SGK PRE-SHIFT VERIFIED". These are SLA and security claims inside a UI label.

#### PMS-03 Express Check-In (04)
- 🔴 Amber-outlined KBS banner + emerald "EGM Polis" chip + green "VACANT × INSPECTED" fill + emerald mono "Offline Escrow Signed" + sky section titles + amber reservation IDs on every arrival card + indigo PNR + emerald amounts in the cohort table + sky cohort names. That is **six hues on one form**.
- 🟠 Arrivals and in-house stays are shown as a 2-column wall of bordered cards (12+ cards). Each card has three lines, and one of them ("Source: Live CRS Reservation | EGM_POLIS") is identical on every card. An arrivals list is a **table**: Name · Room · Type · ETA · Pax · Status.
- 🟠 The check-in flow has no step logic (scan → verify → assign → pay → key). Three primary-blue buttons ("Encode Kale Kilit Smart Card", "Complete Check-In & Encode Kale Keycard", "Trigger Queue-Room Ready SMS") compete side by side.
- 🟠 "CHILD COHORT: ADULT (456 completed months)" is engine output shown as UI copy.

#### PMS-05 4-Window Folio (05)
- 🔴 The selected window gets an emerald top border and emerald glow. The other three get sky top borders. Seller VKN codes are amber mono. "Rule: 1 Window = 1 Seller VKN Strict Separation" is a green-tinted bar repeated four times. Folio IDs are indigo. Balances are emerald. Every waterfall charge amount is amber.
- 🟠 A folio is a ledger. ElektraWeb and Opera show **one table per window** (Date · Code · Description · Ref · Debit · Credit · Balance), with the window as tabs. Here, charges appear as 2-column bordered cards and are **duplicated** (#1/#5 and #2/#6 are identical lines). Empty windows render as "Win # (): 0.00 TRY []".
- ⚫ Section title "N-Window Folio Live Mutated Postings & Statutory Ledgers", plus "Live Revision #8 | Business Date" in green mono.

#### PMS-10 Night Audit (06)
- Structurally the most coherent screen: a sequential list with a status per step.
- 🔴 13 green circular step numbers + 13 green left borders + a full-width green "TRIAL BALANCE" banner. A finished audit becomes a solid green wall, so the one thing that matters (a failed step) would have nowhere to stand out.
- 🟠 Each row's right side is a sentence-length mono string ("Root hash: e3b0c44298fc1c149…"). Opera's End-of-Day shows Step · Status · Started · Duration · Records · Action, and nothing more. The hash belongs in a details expander.
- ⚫ Title: "13-Stage Zero-Downtime Night Audit & FIN-02 Trial Balance Console". Just call it "Night Audit".

#### EXEC-01A Executive Morning Flash (24)
- 🔴 **Textbook AI-rainbow KPI row:** Occupancy emerald · ADR sky · RevPAR indigo · TRevPAR purple · GOPPAR teal. Five metrics in five hues, and none of the colors carries meaning (all five are above budget, so all five should look the same).
- 🔴 Above the KPIs is a "Primary Live Domain State Grid" developer dump: outbox queue, mutated reservations, units, folios and HK tasks in mono, with amber/emerald/sky/indigo IDs. This is a debug console on a GM's landing page.
- 🔴 The governance bar has an indigo solid "⚡ Execute Dept 01 Governance RPC" button, amber and sky drawer chips, and an indigo "Recalculate Flow-Through" button. Indigo, sky and blue are all used as "primary".
- 🟠 The Revenue breakdown table is the right idea, but its amounts are not right-aligned, there are no thousands separators ("2041850.00 TRY"), and variance is green-only with no ▲/▼ glyph.

#### EXEC-01B God-View Wall (07)
- 🟠 **Broken** (§1.1). A raw list of 18 "W0x Dept #n … ●STREAMING ACTIVE" items.
- ⚫ "Omniscient Executive Command Wall (18 Telemetry Widgets)", "LIVE FLIGHT RECORDER", "18 / 18 ClickHouse Feeds", "Playback Speed: 1x5x10x60x" (unseparated). The marketing vocabulary is maxed out while the actual content is missing.

#### FIN-01 Multi-VKN / GİB Bridge (12)
- 🔴 Entity cards color accounting categories: **Assets = emerald, Liabilities = amber, Equity = sky, Net Revenue = purple.** Amber on liabilities tells a CFO "warning", which is wrong. Liabilities are not an alert. Financial statements are monochrome, and only variances get color.
- 🔴 Four KPI cards with four colored eyebrow labels (sky, emerald, purple, amber). Telemetry chip row: indigo Revision, emerald BizDate, amber Open Folios, purple Outbox Queue. **Every chip is a different color for the same chip type.**
- 🔴 The e-Document table puts purple "e-Fatura"/"e-Arşiv" chips, an **orange solid "Retry" and a red solid "Void" on every row**, and emerald amounts in one row. Destructive actions are rendered at maximum salience on every line.
- 🟠 The outbox table puts "FAILED_RETRY" in the same plain style as "QUEUED". Here the one real alarm gets *no* color, while decorative items get lots of it. That is inverted semantics.
- 🟠 The elimination table is the right format, but status chips ("ELIMINATED_BALANCED", green, ×3) shout a non-event.

#### ENG-01 CMMS / Utility Plant (20)
- ⚫ The 9-tile "Live Domain State & Telemetry Stream" and a 20-row raw entity dump (outbox, reservations, folios, POS checks, units, HK tasks, spa) are **unrelated to engineering**. The same dump is pasted on RMS-01, HR-01, TS-05 and the other dept screens (it appears in 8 screen files).
- 🔴 A full-width amber OOO banner, then a full-width red Legionella banner, then four KPI cards with four eyebrow colors (rose, sky, amber, rose). Two simultaneous full-bleed banners leave the actual Work Order table in third place.
- 🟢 The work-order table itself is close to correct: priority chips Critical/High/Medium/Low are semantic. Keep it, but make status chips neutral (IN_REPAIR indigo and VERIFIED green are decoration).

#### RMS-01 Channel / RMS (14), HR-01 PDKS/KVKK (158), TS-05 Senet Vault (138)
- The same template failure each time: debug dump → full-width green "everything is fine" banner ("Overbooking Shield: ACTIVE", "SGK Active Verified: Gate Clear", "GATE PASS: UNLOCKED") → 4 KPI cards in 4 colors → finally the business table.
- RMS-01: every channel price is emerald, and "CONNECTED_LIVE" is green ×4.
- HR-01: clock-in times are green, and "PENDING" is amber bold in a time column.
- TS-05: "1850000.00 TRY" indigo, "ENFORCED" emerald, "1 Note Recalled" amber, all in one row.
- 🟠 **Success-state banners are anti-patterns.** In ERP software, normal is silent and only exceptions earn space.

#### SPA-01 Department Hub (098 / 23)
- 🟠 Broken: raw run-on text, no panels, a mono "LOT:" line, inline emerald and amber fragments. It looks like a template with its CSS stripped.

### 2.2 :4101 Touch POS and KDS

#### POS Touch Workstation (26)
- 🔴 **Every check card carries an orange "🔥 Fire Next Course" button and a green "🏨 Settle to Room Folio" button.** Three cards give 6 saturated CTAs. Plus three orange "Fire Course" buttons at the bottom. Plus green "Charge to Room Folio" and green "Print ÖKC Fiscal Slip".
- 🔴 Table chips use green (TBL-12), amber (TBL-04), sky (CAB-02) and indigo ("3 checks active"). The colors encode nothing a waiter can learn.
- 🔴 PLU tiles: sky "COURSE n" chip + green/amber "KDV" chip + emerald price on every tile. **Tax rate is not a waiter-facing attribute.** It belongs in the back office.
- 🔴 🟢 emoji in "GMP3 ÖKC ONLINE • TLS 1.3" appears twice. "TLS 1.3" is not POS information.
- 🟠 Layout: the menu grid shows 8 items, and there is a large dead area below it and below the check panel. Micros Simphony and Toast use **fixed regions**: category rail (left), item grid (center, fills height), check (right, fills height), and a function-key row (bottom). Nothing scrolls on a POS.
- ⚫ The "POS / KDS Raw RPC Test Harness & Payload Inspector" footer must never ship to a terminal.

#### KDS Expediter Wall (27)
- 🟢 SLA pills (on-time / warning / breached) are the **one place where color-as-primary-signal is correct.**
- 🔴 But they sit beside sky course chips, sky "#KT-201" codes, green "FIRED" chips, an amber HOLD, blue gradient "BUMP TICKET" buttons, an amber and a red 86'd alert, plus an amber and a sky buffet pill. The SLA signal gets lost.
- 🟠 **Tickets are duplicated** in two sections with different ID schemes (#KT-201 vs #TKT-101) and different table assignments. An expediter cannot trust either.
- 🟠 Ticket headers wrap the table name across 3–4 lines ("Table / CAB-02 / (VIP / Cabana)"). The KDS standard is: Table + elapsed timer large on one line, items in large type, modifiers indented, and one bump target.

### 2.3 :4102 Staff Mobile PWA

#### HK Turnover and Minibar (28)
- 🟠 **This is not mobile.** It is rendered at desktop width with 3–6 column grids. A housekeeper holds a 6" phone in one hand. The layout must be a single column, use 56px touch targets, and pin a bottom action bar.
- 🔴 Room cards have sky / rose / teal left borders and tinted backgrounds. The chips are amber "CLEANING_IN_PROGRESS", sky "DUE_IN", amber "+2.5 Cr", amber "VIP PLATINUM", amber "DEVREMÜLK OWNER". The CTAs are a green gradient, then emerald, then a teal outline.
- 🔴 The header chips are amber "Effort Credit", green "Multiplier" and indigo "Offline Outbox". The progress bar runs as a green→amber gradient (so the color changes with position rather than with status).
- 🔴 The minibar grid gives each tile an indigo SKU chip, an amber "Logged: n" chip, an emerald price, and a blue gradient "+1 Tap Add (35.00 TRY)" button. That is 6 identical rainbow tiles.
- 🔴 "Set CLEAN" grey / "✓ INSPECTED" green solid / "Mark DIRTY" rose outline sit together as three different button styles for one state machine.
- 🟠 A full-width rose "⚠ Report Missing / Damaged Demirbaş Fixture" bar at maximum salience, for a rare action.
- ⚫ "HLC Offline Sync Ready • Sub-Corridor Timestamps Active", "Zero-Float Kuruş Ledger", "Port :4102" in the header, and the RPC harness footer.

#### Valet and Pool Plant (29)
- 🔴 **Semantic violation:** geothermal temp 38.5 °C is shown in **rose** (alarm color) while its own range chip says "Thermal (38–40 °C)", so the value is in range. ORP 740 mV is amber while marked "Optimal". Five readings use five hues (emerald, emerald, teal, amber, rose) though **all five are compliant**.
- 🔴 Plate chips are indigo, room chips are large teal pills, PARKED is sky, RETRIEVING amber, REQUESTED amber. "Retrieve to Curb" is blue solid and "Hand Keys" green solid.
- 🟠 Pool cards are squeezed to the point of wrapping one word per line ("Indoor / Semi- / Olympic / Heated / Pool"). "MOH COMPLI" is clipped. Mini-tables have 3 columns at ~40px each.
- 🟠 The Backwash interlock banner is correctly salient. It is the only red thing that should exist on this screen, but it competes with everything else.

### 2.4 :4103 Guest and Devremülk Co-Owner SuperApp

#### Resort Home / Guest Key / Spa (30, 31)
- 🔴 A completely different brand: radial teal-glow background, **gold borders on every panel**, a gold "Hoş Geldiniz" title, a teal pill, an amber "Unlock Room Door" button, green "Book Slot" buttons ×3, a gold icon tile with 🔑, ♨️ 🧖 📜 🏛 emoji in nav, and a teal→sky gradient active tab.
- 🟠 **Layout bugs:** label/value pairs are concatenated without spacing ("ASSIGNED SUITE / VILLAThermal Suite 402Kale Kilit BLE v5.2 Active", "LIVE FOLIO NET PAYABLE4050.00 TRY2% KV…", "STATUTORY LAND SHARE1/10800 Arsa PayıTKGM"). The BLE token appears as an indigo highlighted block that **looks like accidental text selection**.
- ⚫ **Guest-facing developer telemetry:** "LIVE POSTGRESQL + CROSS-APP BRIDGE ACTIVE", "Tenant: default-tenant • Rev #2", "AES-128 Encrypted Sector", "Token: BLE-KALE-ThermalSuite402-62EF5256", "GiST Zero-Overlap". A luxury guest must never see a database name or a tenant ID.
- 🟠 It is rendered as a desktop dashboard. A guest SuperApp is a phone-first, single-column app with a bottom tab bar.

#### Devremülk Owner Portal / General Assembly (32, 33)
- 🔴 Four cards with gold top borders, gold titles, and green/amber status chips. Statutory citations are used as card headers ("LAW 634 KMK ART. 20 HOA LEDGER", "GVK ART. 94 STOPAJ & VUK 234").
- 🟠 "Live Workstation Telemetry & Statutory Records" in an owner portal. Deed cards concatenate fields ("Owner: OWNER-AYDIN-01Unit: VILLA-303Period: #10…"). Owner IDs like "OWNER-IREM-402" are shown instead of names. Screen 33 (General Assembly) **renders the same content as 32**. The voting tab shows no voting UI in the capture.
- 🟠 Co-owners are financial stakeholders. Their portal should feel like a private-banking statement (calm, tabular, legally precise), not a gold-trimmed game HUD.

---

## 3. Structural and Consistency Logic Failures

### 3.1 No shared design grammar across the four apps

| Concern | :4100 PMS | :4101 POS/KDS | :4102 Staff | :4103 SuperApp |
|---|---|---|---|---|
| Stylesheet | DS + shell override | Private `<style>` | Private `<style>` | Private `<style>` + gradients |
| Brand accent | Sky `#0284c7` + indigo | Orange + green | Teal + sky | Gold `#f59e0b` + teal |
| Primary button | Sky solid / indigo solid / blue solid | Orange solid **and** green solid | Blue gradient / green gradient / teal | Amber / green / teal→sky gradient |
| Card treatment | Slate + sky/colored left rail | Slate + sky top rail | Slate + sky/rose/teal left rail | Navy + gold rim + glow |
| Header | 5 stacked bars | 1 bar + context strip | 1 bar | Framed hero + tab bar |
| Status chip | 9+ tinted variants | 6 tinted variants | 8 tinted variants | 5 tinted variants |
| Dev telemetry | Everywhere | Footer harness | Footer harness + header | Header (to guests) |

A user who moves from the PMS to the POS to the staff phone has to relearn what "green" means three times.

### 3.2 Color carries no stable meaning

Same hue, different meanings:

| Hue | Means… |
|---|---|
| Emerald | checked-in · assets · business date · clock-in time · "FIRED" · KDV 10% · prices · Settle button · "ELIMINATED" · "CONNECTED" · reconnecting(!) |
| Amber | VIP · liabilities · warning SLA · reservation IDs · Effort Credit · Fire button · page title (guest) · ORP "optimal" |
| Indigo | B2B group · revision number · PNR · plate number · SKU · primary RPC button · outbox count |
| Rose | Legionella alarm · in-range temperature · "Mark DIRTY" · KVKK eyebrow · spa IDs |

The rule must be inverted. **A hue is a word. It has exactly one meaning, suite-wide.**

### 3.3 Developer telemetry mixed with operator workflows

Present on most screens: `Revision #n` (32 occurrences), `BizDate:` chips (11), the "Live Domain State & Telemetry Stream" dump (8 screen files, all dept screens), the RPC Test Harness (POS, Staff), WAN lease/partition/outbox pills (shell), "LIVE SSE BUS", "LIVE POSTGRESQL", "ClickHouse", "HMAC-SHA256", "Merkle root", "mTLS", "<200ms", "Tenant: default-tenant".
**Rule:** operator UI shows *business state*. System state goes behind a single health indicator in the top bar (dot + popover) and an admin-only diagnostics route.

### 3.4 Titles are marketing, not navigation

Examples: "500+ Unit Virtualized Lock-Off Tape Chart & Room Rack", "Omniscient Executive Command Wall", "13-Stage Zero-Downtime Night Audit", "Front Desk < 45s Express Check-In Console", "N-Window Folio Live Mutated Postings & Statutory Ledgers".
ElektraWeb and Opera use nouns: **Room Rack, Arrivals, Folio, Night Audit, Manager Flash.** Screen codes (PMS-01) belong in a muted meta line or a tooltip, not in the H1.

### 3.5 Card-itis instead of tabular restraint

Lists of homogeneous records (arrivals, folio charges, minibar items, deeds, check-ins, outbox items, POS checks) are rendered as grids of bordered cards with colored rails. Enterprise hospitality software is **table-first**: a dense, zebra-free, hairline-ruled, right-aligned-numeric table with a sticky header and a row action menu. Cards are for *heterogeneous summaries* (≤ 4 per row, one dashboard row), not for records.

### 3.6 Numeric and typographic hygiene

- No thousands separators ("2041850.00 TRY", "1850000.00 TRY"). Turkish convention is `2.041.850,00 ₺` (or `TRY`). Pick one locale format and apply it suite-wide.
- Amounts are colored green just for being amounts. Money is neutral. Only *variance* and *negative balance* get color.
- 1,493 mono uses: mono is applied to labels, sentences, titles and status chips. Mono is for **identifiers only** (PNR, VKN, ETTN, room no. in grids, SKU).
- 450 uppercase uses plus the Turkish-İ bug (§1.3).
- ≥ 20 font sizes, 14 radii, and no spacing scale discipline.

### 3.7 Action hierarchy collapse

Most screens have 3–8 solid-filled buttons in 3+ hues. There is no visible primary action. ElektraWeb's rule (and Opera's) is **one primary action per region**. Everything else is secondary (outlined) or tertiary (text). Destructive actions are never solid outside a confirmation dialog.

### 3.8 Platform-form-factor mismatch

The Staff PWA and Guest SuperApp are rendered as desktop dashboards. The POS does not use fixed touch regions. The KDS duplicates ticket sources. Each app needs a layout built for its device, but they should all draw from **the same tokens and primitives**.

---

## 4. Authoritative Navy and Dark Navy Design System ("Panoptesh Navy")

### 4.1 Principles (non-negotiable)

1. **90 / 8 / 2 color budget.** About 90% of pixels are navy neutrals (surfaces, lines, text). About 8% are the brand navy accent (primary buttons, selected nav, focus, links). About 2% at most are semantic color (status dots, variance text, alarm strips).
2. **One hue = one meaning, suite-wide.** Green = OK / completed / in-range. Amber = attention / pending / approaching limit. Red = failure / breach / blocking. Navy-blue = informational / selected / interactive. Nothing else gets color.
3. **Normal is silent.** Successful, nominal, synced and compliant states use neutral text or a small dot, never banners.
4. **Color never alone.** Every semantic color is paired with a glyph or a word (▲ ▼ ● ✕ ⚠ + label). This covers colour-blind users and the monochrome receipt printer.
5. **No gradients, no glows, no emoji, no colored card rails.** Elevation comes from surface steps and hairlines only.
6. **Tables before cards.** Records go in tables. Summaries go in at most 4 KPI tiles.

### 4.2 Color tokens

#### Surfaces: Dark Navy scale (canvas → raised)

| Token | Hex | Use |
|---|---|---|
| `--nv-canvas` | `#060D1A` | Shell chrome: top bar, sidebar, POS frame, mobile status area |
| `--nv-bg` | `#0A1628` | Page background (content area) |
| `--nv-surface` | `#0F1E35` | Panels, cards, tables, modals |
| `--nv-raised` | `#14263F` | Table header row, panel header strip, inputs, segmented-control track |
| `--nv-hover` | `#1A2F4D` | Row hover, nav item hover, ghost-button hover |
| `--nv-selected` | `#1D3659` | Selected row, active nav item, selected tape-chart cell |
| `--nv-overlay` | `rgba(4, 9, 18, 0.72)` | Modal and drawer scrim (mandatory) |

#### Lines

| Token | Hex | Use |
|---|---|---|
| `--ln-subtle` | `#18293F` | Table row rules, inner dividers |
| `--ln-default` | `#223A5A` | Panel borders, input borders, chip outlines |
| `--ln-strong` | `#33507A` | Secondary-button border, focused-panel border |
| `--ln-focus` | `#5B8BD0` | 2px focus ring (offset 2px) |

#### Brand navy (the only "accent")

| Token | Hex | Use |
|---|---|---|
| `--navy-700` | `#173F73` | Primary button pressed |
| `--navy-600` | `#1F4E8C` | **Primary button**, active segmented tab, selected-nav left indicator (2px) |
| `--navy-500` | `#2A60A8` | Primary button hover |
| `--navy-400` | `#5B8BD0` | Links, focus ring, info dot, tape-chart "today" line |
| `--navy-300` | `#8FB0DE` | Tertiary/text buttons, active icon |
| `--navy-100` | `#D6E2F3` | Primary-button text alternative on light print views only |

#### Text

| Token | Hex | Contrast on `--nv-bg` | Use |
|---|---|---|---|
| `--tx-1` | `#E6EDF7` | 15.4:1 | Primary text, numbers, titles |
| `--tx-2` | `#B4C2D6` | 10.0:1 | Body, table cells, chip text |
| `--tx-3` | `#7F92AD` | 5.7:1 | Labels, column headers, meta, timestamps |
| `--tx-4` | `#56698A` | 3.3:1 | Disabled, placeholders (never for information) |
| `--tx-on-primary` | `#FFFFFF` | 8.3:1 on navy-600 | Text on `--navy-600` |

#### Semantic (desaturated for navy harmony; usage strictly limited)

| Role | Solid (dot / strip / icon) | Text (on navy) | Tint (12% alpha fill, blocking states only) |
|---|---|---|---|
| Success | `#3E9C76` | `#6DC4A0` | `rgba(62,156,118,0.12)` |
| Warning | `#C2953A` | `#E0B964` | `rgba(194,149,58,0.12)` |
| Danger | `#C25050` | `#E68A8A` | `rgba(194,80,80,0.12)` |
| Info | `#5B8BD0` (= navy-400) | `#8FB0DE` | `rgba(91,139,208,0.12)` |
| Neutral | `#7F92AD` | `#B4C2D6` | none |

> [!WARNING]
> **Deleted tokens:** `--accent-indigo*`, `--accent-violet*`, `--accent-teal*`, `--accent-sky*`, `--accent-gold*`, `--accent-emerald-bright`, `--accent-rose-bright`, `--shadow-glow-*`, `--bg-glass`. **Banned in screen code:** any Tailwind chromatic class (`(bg|text|border|ring|from|to|via)-(emerald|indigo|amber|rose|sky|purple|blue|teal|cyan|pink|orange|red|yellow|violet|fuchsia|lime|green)-*`). Color is only reachable through primitives (`<StatusDot>`, `<StatusChip>`, `<Variance>`, `<AlertStrip>`).

#### Optional variant: "Navy chrome, paper content" (decision for product owner)

For finance and back-office modules (FIN, HR, Report Studio), Opera Cloud and ElektraWeb use a **light content area inside a navy shell**, which reads as more "institutional". If adopted: content `--pp-bg #F4F6FA`, surface `#FFFFFF`, lines `#DCE3EC`, text `#0E1B2E / #3D4E66 / #6B7A90`. The shell, sidebar and primary button stay navy. The semantic palette is the same. All tokens are swappable through `[data-theme="paper"]`.

### 4.3 Typography

| Token | Size / Line | Weight | Use |
|---|---|---|---|
| `--fs-display` | 20 / 28 | 600 | Page title (one per page) |
| `--fs-title` | 16 / 24 | 600 | Panel / modal title |
| `--fs-body` | 13 / 20 | 400 | Default UI, table cells (enterprise) |
| `--fs-body-strong` | 13 / 20 | 500 | Row primary column (guest name, room) |
| `--fs-label` | 12 / 16 | 500 | Form labels, meta, chips |
| `--fs-caption` | 11 / 16 | 500, letter-spacing 0.04em | Column headers and section eyebrows only. Sentence case preferred. If uppercase, set `lang="en"` |
| `--fs-kpi` | 24 / 32 | 600, tabular | KPI tile value (enterprise); 28 on executive wall |

- **Family:** `Inter, -apple-system, "Segoe UI", Roboto, sans-serif`. Use one font family per suite. Turn on `font-variant-numeric: tabular-nums` globally.
- **Mono** (`"JetBrains Mono", ui-monospace`) is **only** for identifiers: PNR, VKN/TCKN (masked), ETTN, SKU, plate, room code in grids. Never for amounts, labels, or sentences.
- **Weights:** 400 / 500 / 600. No 700/800.
- **Numbers:** right-aligned, with locale thousands separators and a fixed 2-decimal scale for currency. The currency code goes in the column header, not in every cell.
- **Device scale:** POS/KDS multiply by 1.25 (body 16, item 18, KDS item 22, KDS timer 28). Staff/Guest mobile body is 15/22 with titles at 18.

### 4.4 Shape, spacing, elevation

- **Spacing:** 4px base. Allowed steps: 4, 8, 12, 16, 24, 32. Panel padding is 16. Page gutter is 24 (desktop) or 16 (mobile).
- **Radius:** `--r-sm 4px` (chips, inputs, table), `--r-md 6px` (buttons, panels, modals), `--r-pill 999px` (status dots and counters only). Nothing else.
- **Borders:** 1px `--ln-default` on panels. Hairline `--ln-subtle` row rules. **No colored side or top rails**, except the KDS ticket aging strip and the `AlertStrip` (4px left, semantic, used for blocking alerts only).
- **Elevation:** no shadows on in-page panels. Modals and drawers get `0 16px 48px rgba(0,0,0,0.5)` plus the scrim. No glows anywhere.

### 4.5 Component grammar

| Primitive | Spec |
|---|---|
| **App bar** (all apps) | 48px, `--nv-canvas`, bottom 1px `--ln-subtle`. Left: wordmark (monochrome) + property name. Center: global search (enterprise only). Right: business date · user/role · **one** system-health dot (green/amber/red) opening a popover with WAN, lease, outbox, SSE. App switcher as a 9-dot menu, not 4 colored tabs. |
| **Page header** | 56px, inside content. Breadcrumb (`--tx-3`, 12px) above the title (`--fs-display`). Right side: max 1 primary + 2 secondary buttons + overflow "⋯". Screen code (PMS-01) in a `--tx-4` meta tooltip. |
| **Status bar** (enterprise, optional) | 24px footer, `--nv-canvas`, `--tx-3` 11px: station · operator · business date · sync state. This is the Opera/ElektraWeb convention and the only home for telemetry. |
| **Panel** | `--nv-surface`, 1px `--ln-default`, `--r-md`. Header strip 40px with `--fs-title` left and actions right. No eyebrow + title + subtitle stacks. |
| **Data table** | Header row `--nv-raised`, `--fs-caption` `--tx-3`. Rows 36px (compact 32px), hairline rules, hover `--nv-hover`, selection `--nv-selected` + 2px `--navy-600` left inset. Numeric right-aligned. Row actions in a kebab menu. Sticky header and first column. |
| **KPI tile** | Label `--fs-label --tx-3` / value `--fs-kpi --tx-1` / comparison line `--fs-label --tx-3` with a `<Variance>` (▲ +8.3% `--success-text`, ▼ −2.1% `--danger-text`). **All tiles identical. Value is never colored.** Max 4–6 per row. |
| **StatusDot** | 8px circle in a semantic solid + label in `--tx-2`. The default way to show state in tables. |
| **StatusChip** | 20px high, transparent fill, 1px `--ln-default`, dot + `--tx-2` label. A tint fill (12%) is allowed **only** for danger/warning states that block work (e.g., "OOO", "KBS overdue", "Failed"). Labels in sentence case ("Inspected", not "INSPECTED" or "VACANT × INSPECTED"). |
| **Buttons** | Primary: `--navy-600` fill, white text, 32px (enterprise) / 48px (touch). Secondary: transparent, 1px `--ln-strong`, `--tx-1`. Tertiary: text `--navy-300`. Destructive: secondary style with `--danger-text`, solid `--danger` **only** inside a confirm dialog. Icon: 16px line icon (Lucide/Phosphor, 1.5px stroke) in `--tx-2`. **One primary per region.** |
| **AlertStrip** | Only for actionable exceptions. `--nv-surface` + 4px semantic left bar + icon + one-line message + one action. Success alerts are **not allowed** (use a toast that auto-dismisses after 4s). |
| **Tabs / Segmented** | Underline tabs: `--tx-3` default, `--tx-1` + 2px `--navy-400` underline when active. Segmented: `--nv-raised` track, `--nv-selected` thumb. |
| **Modal / Drawer** | `--nv-surface`, `--r-md`, scrim mandatory, header 56px, footer right-aligned (secondary then primary). Drawer width 480/640, full height. |
| **Inputs** | `--nv-raised` fill, 1px `--ln-default`, focus ring `--ln-focus`. Label above in `--fs-label --tx-3`. |

### 4.6 Domain-specific color rules (the only places color "leads")

| Domain | Rule |
|---|---|
| **Tape chart bars** | **Fill encodes one dimension: stay status.** Tentative = 1px dashed `--ln-strong` outline, no fill. Confirmed = `#1B3A63`. In-house = `--navy-600 #1F4E8C`. Due-out today = `--navy-600` with a 6px `--warning` right cap. Checked-out = `#14263F` with `--tx-3` text. OOO/OOS = `#2A1E24` with diagonal hatch + `--danger` 3px left cap. **Segment (VIP, Owner/Devremülk, Group/B2B, Allotment) is a 16px monochrome letter tag** (V, O, G, A) inside the bar's left edge, plus a filter, never a fill. Bars are `--r-sm` rectangles, 24px high, no gradient, no hover scale. Today's column gets a 1px `--navy-400` vertical line. |
| **Room rack (HK)** | Neutral tiles. A 6px corner dot shows HK status: Clean = success, Dirty = warning, Inspected = success with ✓ glyph, OOO = danger. FO status is text. |
| **KDS** | Ticket header gets a 4px top strip: neutral → `--warning` at 80% of SLA → `--danger` at breach, with the elapsed timer in the same color. Everything else on the ticket is neutral. One bump button (secondary style, 48px). |
| **Night audit** | Neutral step list. Completed = `--success` ✓ glyph (no circle fill, no left rail). Running = navy spinner. Failed = `--danger` ✕ + AlertStrip + "Retry step". |
| **Financials** | Monochrome statements. Color only for variance vs budget/STLY and negative balances (minus sign + `--danger-text`). Assets, liabilities, equity and revenue are **never** colored. |
| **Compliance telemetry (pool, Legionella)** | Readings in `--tx-1`. A dot shows range status. Only out-of-range values get `--danger-text`. An in-range 38.5 °C is white, not rose. |
| **Guest SuperApp** | Same navy tokens. The **only** warm element permitted is the resort's logo and hero photograph (a property brand asset, not UI chrome). Primary CTA is `--navy-600`. No gold rims. |

### 4.7 Enforcement (so it cannot regress)

1. **Single stylesheet:** `packages/ui` exports `tokens.css` + `components.css`. Delete the private `<style>` blocks in all four servers and the duplicate reset in `portal-server.tsx`.
2. **Lint gate (CI):** an ESLint/regex rule fails the build on chromatic Tailwind classes, hex literals, `linear-gradient`, `radial-gradient` or emoji ranges in `apps/**`. Only `packages/ui/src/primitives/**` may reference semantic tokens.
3. **Orphan-class check:** a test that extracts every `className` token from TSX and asserts it exists in the compiled CSS. This would have caught `kpi-pill`, `widgets-grid-18` and the others.
4. **Pixel color budget test:** in the existing screenshot pipeline, compute the share of pixels with HSL saturation > 35%. Fail if more than 4% on enterprise screens or more than 6% on POS/KDS.
5. **Production flag:** `Revision #`, telemetry dumps, and RPC harness components render only when `PANOPTESH_DIAGNOSTICS=1` and role = `SYSTEM_ADMIN`.

---

## 5. Remediation Plan

### 5.1 Phasing

```mermaid
flowchart LR
  P0["P0 Token freeze and lint gate"] --> P1["P1 Unified shell (all 4 apps)"]
  P1 --> P2["P2 Primitives: Table, KPI, StatusChip, Button, Panel, AlertStrip"]
  P2 --> P3["P3 Flagship screens (PMS-01/03/05/10, EXEC-01A/B, FIN-01)"]
  P3 --> P4["P4 Satellite apps (POS, KDS, Staff, SuperApp)"]
  P4 --> P5["P5 Catalogue sweep (192 screens via shared templates)"]
```

| Phase | Deliverable | Exit criterion |
|---|---|---|
| **P0** | `tokens.css` (§4.2–4.4), delete accent/glow tokens, CI lint + orphan-class test | Lint fails on current code (baseline count recorded) |
| **P1** | 48px app bar, page header, status bar, scrimmed drawer. Remove quick-launch ribbon, WAN pill row and hotkey strip (move hotkeys to a `?` overlay and tooltips) | Header ≤ 48px + page header 56px on every :4100 screen. No telemetry outside the health popover |
| **P2** | 8 primitives in `packages/ui`, with a Storybook-like static catalogue page | All primitives use tokens only. 0 chromatic classes |
| **P3** | 7 flagship screens rebuilt (checklist below) | Pixel color budget ≤ 4%. 1 primary per region. 0 emoji |
| **P4** | POS fixed-region layout, KDS single ticket source, Staff single-column mobile, Guest phone-first | Device-appropriate layouts. Same tokens |
| **P5** | Replace the generic dept-screen template (debug dump → banner → 4 rainbow KPIs → table) with: Page header → ≤4 neutral KPI tiles → primary table → secondary panels | Chromatic class count < 60 suite-wide |

### 5.2 Global checklist (applies to every screen)

- [ ] Remove "Live Domain State & Telemetry Stream" / "Primary Live Domain State Grid" from all 8 dept screen files.
- [ ] Remove every `Revision #n` and `BizDate:` chip. The business date lives once, in the app bar.
- [ ] Remove "Raw RPC Test Harness & Payload Inspector" from POS and Staff (gate behind the diagnostics flag).
- [ ] Replace all success banners ("…ACTIVE", "…VERIFIED", "GATE CLEAR", "ZERO VARIANCE") with nothing, or with a neutral meta line.
- [ ] Rewrite H1s as plain nouns. Move screen codes, law citations, and SLA claims into meta or tooltips.
- [ ] Convert every homogeneous card list into a `DataTable`.
- [ ] Make all KPI tiles identical and neutral. Add a `<Variance>` for deltas only.
- [ ] Demote all buttons to one primary per region. Destructive actions become secondary-danger.
- [ ] Replace all emoji with line icons (or nothing).
- [ ] Use `font-mono` for identifiers only. Remove CSS uppercase or fix it with `lang`.
- [ ] Apply locale number formatting with separators. Put the currency in the column header.
- [ ] Choose one UI language per session (TR or EN) through i18n keys. No mixed-language modals.
- [ ] Fix label/value concatenation (SuperApp, God-View, Dept Hub, tape room column).

### 5.3 Screen-by-screen checklist

#### :4100 Enterprise

| Screen | Remediation |
|---|---|
| **Shell** | One app bar (§4.5). Sidebar: drop the colored D-codes, show full department names in `--tx-2`, put the count in `--tx-4`, show the active item as `--nv-selected` + 2px `--navy-600` left indicator. Breadcrumb in `--tx-3` sans. Show "SSE reconnecting" as an amber health dot, not a green pill. |
| **PMS-01 Tape Chart** | Rebuild bars per §4.6 (status = fill, segment = letter tag). Delete the "1-Click Check-In / Folio / Room Control" text from bars, since clicking the bar opens the modal. Room column becomes three aligned sub-columns: Room · Type · FO/HK (dot + short code). Fixed equal-width date columns with day-occupancy % in `--tx-3`. Toolbar: date picker, block filter (segmented), segment filter, legend popover. Define or replace the orphaned `kpi-pill`, `filter-pill` and `tape-kpi-strip`. Remove the WAN lease banner. |
| **PMS-01 Room Modal** | Keep the structure. Remove emoji. Status chip becomes "Due in · Inspected" with neutral chip + dot. Show the guest name, not a duplicated PNR. Fix "8-Pencere" to the real window count. One language. |
| **F12 Badge Modal** | Keep. Remove "(<200ms)", "mTLS BOUND", "SGK PRE-SHIFT VERIFIED" from the title area. Role tiles in `--tx-1` names with `--tx-3` badge codes. Selected tile `--nv-selected` + `--navy-400` border. |
| **PMS-DRW-01 Drawer** | Mandatory scrim. Header with title + close. Actions in the drawer footer. Replace the placeholder content with real reservation details. |
| **PMS-03 Express Check-In** | A 4-step horizontal stepper (Scan ID → Verify → Room & Key → Payment). Left: document panel (form grid, neutral). Right: room readiness + key encode. One primary per step ("Encode key" at step 3, "Complete check-in" at step 4). KBS status as a single StatusChip in the page header (warning only if overdue). Arrivals list as a table (Guest · Res# · Room · Type · ETA · Pax · Status · ⋯). Cohort tariff table monochrome, amounts right-aligned. |
| **PMS-05 Folio** | Window tabs ("1 · Accommodation — Narven Otelcilik A.Ş."). Under each tab, one ledger table (Date · Code · Description · Ref · Debit · Credit). Footer totals plus a balance line. Seller VKN as mono `--tx-2` in the tab subtitle. Remove the 4× "Rule:" bars. Remove duplicate postings and empty "Win # ()" rows. Tax waterfall in a collapsible panel. Primary action: "Post charge". Secondary: "Route / split", "Print". |
| **PMS-10 Night Audit** | A compact table: # · Step · Status (✓/spinner/✕) · Started · Duration · Records · ⋯. The detail string and hash go in an expandable row. Show the trial-balance result as one neutral line. Raise an AlertStrip only on imbalance. Primary: "Run night audit" (disabled with reason when preconditions fail). |
| **EXEC-01A Manager Flash** | Delete the domain state grid and the governance RPC bar (move it to EXEC-03 admin). 6 identical KPI tiles (Occ, ADR, RevPAR, TRevPAR, GOPPAR, Revenue) with Budget/STLY variance. Department revenue table with separators, right-aligned values, and ▲/▼ variance. Scenario modeler in a secondary panel with one primary "Recalculate". |
| **EXEC-01B God-View** | Fix the orphaned grid. Build a 4-column grid of uniform widget panels (title, one primary metric, sparkline in `--navy-400`, exception count). Remove "Omniscient", "Flight Recorder" and "STREAMING ACTIVE". Live state is one dot in the panel header. |
| **EXEC-02/04C/08/10** | Apply the dept template. Policy toggles as a settings table. Report Studio uses a neutral parameter form plus a preview table. Cutover/HIL is a migration checklist table. |
| **FIN-01 Multi-VKN / GİB** | Entity summary table (Entity · VKN · Assets · Liabilities · Equity · Net revenue), monochrome. Elimination table: status column becomes a ✓ dot. Show the variance column only if ≠ 0. e-Document outbox table: Type as plain text, Status as StatusChip (Queued neutral, Failed danger-tint). Row actions in ⋯ (Retry, Void → confirm). Outbox "FAILED_RETRY" gets the danger chip. 4 neutral KPI tiles. |
| **FIN-04 Bank POS** | Settlement table plus a variance column. Bank logos monochrome at 16px. |
| **RMS-01 Channel** | Remove the shield banner. Channel connection list as a table (Channel · Protocol · Latency · Last push · Status dot). Rate grid prices in `--tx-1`. Highlight only parity breaks (warning text). |
| **MICE-01 / HR-01 / MED-01 / REC-01 / FNB-09 / ENG-01 / OPS-04 / SEC-01 / SPA-01** | Dept template (P5). ENG-01: keep the WO table, make status chips neutral, and merge the OOO and Legionella alerts into one AlertStrip stack in the page header (danger first). HR-01: show clock-in times in `--tx-1` and flag only late arrivals. SPA-01 Dept Hub: fix the missing styles and render it as a panel per sub-domain with a mini table each. |
| **24 Dept Template (EXEC-01A pattern ×192)** | Replace the shared template: `PageHeader` → `KpiRow` (≤4 neutral) → `DataTable` (primary entity) → `Panel`s (secondary). Slide-over drawer links move into the page-header overflow menu. |

#### :4101 POS / KDS

| Screen | Remediation |
|---|---|
| **POS Workstation** | Fixed 4-region layout at 1366×768 or larger: category rail (left, 160px), item grid (center, 4×N 96px tiles, name + price in `--tx-1`, no KDV or course chips), check panel (right, 360px, full height, totals pinned), function bar (bottom, 64px: Fire · Hold · Split · Discount · Pay · Room charge). One primary (`Pay`) and the rest secondary. Open checks become a **table-map / list toggle** in an overlay, not inline cards with buttons. Fiscal device state is one health dot in the app bar (TLS removed). 18+ items get a small warning "18+" text chip. Remove the RPC harness. |
| **KDS Expediter** | A single ticket source (remove the duplicate "Live KDS Tickets & Expediter Telemetry" section). Ticket: header = table + server + elapsed timer (large) + 4px aging strip (§4.6). Body = items 22px with course dividers (text, not chips) and station in `--tx-3`. Footer = one 48px Bump. 86'd items in a top AlertStrip (danger only when 0 remaining). Buffet depletion moves to its own tab. |

#### :4102 Staff Mobile PWA

| Screen | Remediation |
|---|---|
| **HK Turnover** | Single column, max-width 480. Sticky top: attendant name + credits progress (`--navy-400` solid bar, no gradient). Room list rows: Room · Type · Status dot · ETA, tap → detail. Detail page: a status segmented control (Dirty → Cleaning → Clean → Inspected) and **one** primary "Advance to …" in a pinned bottom bar. VIP/Owner shown as letter tags. Minibar becomes a stepper list (item · price · − n +) with one "Post to folio" button. "Report fixture issue" moves to the overflow menu. |
| **Valet / Pool Plant** | Valet: list of tickets (Plate mono · Guest · Room · Bay · Status). Detail view with "Retrieve" (primary) and "Hand over keys" (secondary). Pool: one card per pool with a vertical reading list (Free Cl 1.45 ppm ● ok). Color only for out-of-range values. Interlock AlertStrip at the top as the sole danger element. "Log sample" is the primary action per pool detail. |

#### :4103 Guest and Co-Owner SuperApp

| Screen | Remediation |
|---|---|
| **Global** | Phone-first single column + bottom tab bar (Home · Key · Spa · Folio · Owner). Remove the teal radial background, gold rims, gold title, and emoji tabs. Same navy tokens. A hero photograph with a 40% `--nv-canvas` scrim is the only decorative surface. **Remove every system string** (PostgreSQL, tenant, Rev, AES, token value, GiST). |
| **Home / Key** | Greeting in `--tx-1` 20/28. Stay card: Room · Dates · Folio balance as label/value rows (fix the concatenation). Key screen: one large circular "Unlock" button in `--navy-600` with a proximity status line. The token is never displayed. |
| **Spa / Cabana booking** | List of slots (name, time, capacity, price) as rows. Feature bullets in `--tx-3`. One "Book" per selected slot in a bottom sheet. |
| **Folio / Checkout** | Statement table. Tax notes in a footnote. One primary "Check out". |
| **Owner Portal** | A private-banking statement layout. Header: owner name, unit, period, share (1/24, 1/10800). Sections as panels with tables: Deed · Dues (assessed / paid / remaining) · Rental pool (gross → withholding → net) · Exchange (RCI). Law citations go in an "i" footnote. Owner names replace OWNER-xxx IDs. Remove "Workstation Telemetry". |
| **General Assembly** | Fix the duplicate render. Agenda items as a list. Vote with a 3-option segmented control (For / Against / Abstain) + a confirm dialog. Quorum progress as a neutral bar with the number. Result chips only after closing. |

### 5.4 Acceptance metrics (re-run the static audit after each phase)

| Metric | Today | P3 target | P5 target |
|---|---:|---:|---:|
| Chromatic utility classes in `apps/**` | 3,061 | < 800 | 0 |
| Hex literals outside `tokens.css` | ~135 | < 30 | 0 |
| Gradients | 52 | 1 | 1 (guest hero scrim) |
| Emoji in UI strings | 149 | 0 (flagships) | 0 |
| Orphaned className tokens | ≥ 6 families | 0 | 0 |
| Header stack height (:4100) | ~200px | 104px | 104px |
| Saturated-pixel share (screenshot test) | est. 15–25% | ≤ 4% | ≤ 4% (POS ≤ 6%) |
| Solid buttons per viewport (median) | 5–8 | ≤ 2 | ≤ 2 |
| Developer telemetry visible to non-admin roles | Yes | No | No |

---

## 6. Open Decisions for the Product Owner

1. **Dark-only vs "navy chrome, paper content"** for FIN / HR / Reports (§4.2 variant). Recommendation: dark navy everywhere for v1, with the paper theme added as a user preference in v1.1.
2. **UI language policy:** per-user TR/EN switch through i18n (recommended), or Turkish-first with English technical terms.
3. **Guest SuperApp brand warmth:** a pure navy suite (recommended for coherence) or one resort-brand accent restricted to the logo and hero image.
4. **Telemetry home:** status bar footer (Opera/ElektraWeb convention, recommended) or a health-dot popover only.

---

*End of review.*
