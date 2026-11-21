# Panoptesh Hospitality ERP — E2E Scenario Coverage Analysis & 20-Department Alternate-Scenario Advisory

**Date:** 2026-11-18  
**Purpose:** Honest engineering assessment of what the existing Playwright E2E test suites cover today, where they rely on happy-path or `page.evaluate(fetch(...))` shortcuts, and how to structure a true **20-Department Alternate-Scenario DOM E2E Suite** once core remediation reaches production readiness.

---

## 1. What the Current E2E Suites Actually Cover (`tests/e2e_4_app_cluster_playwright.test.ts`)

The primary Playwright E2E suite runs **8 tests** against the 4 running servers (`:4100` Enterprise Portal, `:4101` POS/KDS Terminal, `:4102` Staff Mobile PWA, `:4103` Guest & Co-Owner SuperApp):

1. **Test 1, Test 5 & Test 6 (UI/DOM, Computed CSS & Layout Smoke Tests — ~35% of the suite):**
   - Verifies that pages load without HTTP 500 errors, PWA service workers (`/sw.js`) and manifests exist, CSS colors match the Maritime Navy (`#0A1628` / `#0F2342`) palette, and right-docked drawers open/close.
   - **Limitation:** Pure visual/DOM smoke check; does not test multi-step department business logic.
2. **Test 2 (Single Happy-Path Cross-App Chain):**
   - Runs one linear sequence: Guest SuperApp mobile check-in -> Staff PWA marks room clean + logs pool chlorine -> POS opens 1 table check, fires 1 course, bumps KDS, posts to room folio -> Portal verifies the event arrived.
   - **Limitation:** Legitimate hotel flow, **but only 1 happy path** touching **4 departments** (Front Office, Housekeeping, F&B POS, Technical Pool).
3. **Test 3 (Hardware Simulators & ElektraWeb Cutover):**
   - Triggers an API call to the HIL simulator endpoint (`MRZ` passport scan + `DESFire` encoder + `GMP-3` fiscal receipt) and runs the 3-phase ElektraWeb migration rehearsal API.
   - **Limitation:** Tests the migration/simulator endpoints via `page.evaluate(fetch(...))`, not a multi-department staff UI workflow.
4. **Test 4 (PostgreSQL Write-Through & Crash Recovery):**
   - Mutates one room status, flushes to PostgreSQL `panoptesh_runtime`, wipes in-memory state, restores from PostgreSQL, and verifies the room status survived.
   - **Limitation:** Infrastructure persistence test, not a department workflow test.
5. **Test 7 & Test 8 (Point-Verification of Remediated Features):**
   - **Front Office (`Dept 05`):** Drag-and-drop room move on `PMS-01` (verifies `409` on dirty/occupied room vs `200` on clean room), Look-to-Book quote, Group Rooming JSON import, Sharer/Accompanying guest add (`KBS` flag), Night Audit (`PMS-10`) discrepancy resolve + no-show + EOD rollover.
   - **Cashiering / Finance (`Dept 16`):** `PMS-05` folio line transfer between Window 1 and Window 2, settling Window 2 via `CREDIT_CARD_EFT_POS`, void/rebate with reason code, multi-page PDF `xref` download, and Outbox dispatch (`RSA-SHA256` XAdES signature check).
   - **POS (`Dept 09`):** 3-way split check (`100.00 TRY` -> `33.34 / 33.33 / 33.33`), manager PIN void (`401` on bad PIN, `200` on valid PIN), Adisyon PDF download.
   - **Staff PWA (`Dept 07 & 08`):** Creates 1 CMMS defect ticket and logs 1 preventive maintenance spare-part deduction.
   - **SuperApp (`Dept 11 & 15`):** Books 1 thermal family bath slot (and verifies `409` when double-booking the same slot) + triggers 1-Click Express Checkout.

---

## 2. Where the Current E2E Tests Fall Short (The Honest Gaps)

### Gap A — 12 out of 20 Departments Have Zero Dedicated End-to-End Scenario Coverage in Playwright
In `Test 8`, `Depts 01–20` are only checked by fetching `/?screen=EXEC-01A` and verifying `indexOf('dept01-live-governance-grid') < indexOf('dept-reference-spec-drawer')`. There are **no multi-step E2E scenarios** for:
- **Dept 01 (Governance & Board):** Dual-custody approval threshold vs. rejection when single-actor limit is exceeded.
- **Dept 02 (Revenue Management & Pricing):** BAR tier override, stop-sell restriction, or seasonal child age-bucket recalculation flowing into a live reservation quote.
- **Dept 03 (Central Reservations & Group Blocks):** Allotment release deadline expiry, waitlisted booking auto-promotion, or wash-factor contraction.
- **Dept 04 (B2B Tour Operator & Fiyat Kontrol):** Early Bird (EB) Spoilage / Contract vs. Folio rate discrepancy dispute & credit-note adjustment.
- **Dept 06 (Concierge, Bell & Valet):** VIP arrival luggage tag -> valet vehicle summon -> guest damage/lost-and-found claim.
- **Dept 10 (Banquet, MICE & Catering):** BEO (Banquet Event Order) creation -> kitchen prep sheet deduction -> master corporate folio posting.
- **Dept 12 (Medical FTR & Balneotherapy Clinic):** Physician contraindicates high-temperature thermal pool for a hypertension patient -> blocks thermal gate turnstile & modifies cure prescription -> bills Window 3 under KDVK Art. 13/l (0% VAT exemption with 8-point dossier vs. rejected exemption when passport/referral is missing).
- **Dept 13 (Recreation, Kids Club & Aquapark):** Guardian wristband pairing -> unauthorized pickup rejection vs. authorized PIN release.
- **Dept 14 (Materials, Purchasing & FEFO Warehouse):** Purchase Order -> 3-way invoice match variance -> FEFO recipe stock depletion when POS sells dishes -> expired batch quarantine block.
- **Dept 15 (Devremülk / Timeshare Co-Owner Operations):** Co-Owner arrives with unpaid HOA Aidat arrears (check-in blocked until Window 4 Aidat is settled or installment Senet is restructured) vs. RCI points exchange vs. utility kWh meter checkout billing.
- **Dept 17 (HR, SGK & PDKS Workforce):** Unlicensed/unverified staff blocked from high-risk action vs. shift overtime / tip pool distribution.
- **Dept 18 (General Assembly & Proxy Voting):** KMK Art. 59 co-owner quorum check & proxy limit rejection.
- **Dept 19 (Physical Security, ANPR & Emergency Muster):** ANPR barrier plate match vs. blacklisted plate alert + fire alarm muster roll-call reconciliation against active KBS in-house list.
- **Dept 20 (CRM, Loyalty & Reputation):** KVKK consent withdrawal blocking marketing campaign dispatch + post-stay complaint service recovery voucher.

### Gap B — `page.evaluate(fetch(...))` vs. Real User DOM Interaction
Roughly **70% of `Test 7` and `Test 8`** calls `page.evaluate(() => fetch('/api/...'))` inside the browser context rather than clicking UI buttons, filling modal inputs, submitting forms, and verifying that the **rendered screen table rows update in the DOM**. Calling `fetch()` inside `page.evaluate` tests the HTTP server endpoints, but can miss broken UI button bindings, broken modal selectors, or screens that fail to re-render after an API mutation.

### Gap C — Lack of True Alternate / Exception Branching ("What if X goes wrong?")
Real hospitality ERP validation requires testing **paired alternate outcomes** for every department:
- **Scenario A (Normal Path):** Authorized operator executes workflow via DOM clicks/modals -> downstream department ledger updates -> PostgreSQL row persists.
- **Scenario B (Exception / Conflict / Statutory Rejection & Recovery Path):** Invalid state, missing statutory prerequisite, credit/quorum limit breach, or hardware/housekeeping conflict blocks the action (`401`/`403`/`409`/`422`) -> operator resolves the exception via the recovery workflow -> audit trail records both the rejection and resolution.

---

## 3. Recommended Roadmap for True 20-Department Alternate-Scenario E2E Suite

1. **Gate 1 — Independent Blind Carbon Completeness & Anti-Fake Audit:**
   - Compare before-and-after completion percentages across the 9 architectural/functional categories to confirm whether core backend/UI remediation is genuinely complete or if another targeted remediation round is required first.
2. **Gate 2 — 20-Department Alternate-Scenario Playwright E2E Suite (`Depts 01–20`):**
   - Build 20 dedicated department E2E scenario pairs (40 scenarios total: 20 Primary DOM Flows + 20 Alternate/Exception/Recovery DOM Flows) driven by real Playwright `.click()`, `.fill()`, and modal submissions with zero raw `page.evaluate(fetch(...))` shortcuts.
