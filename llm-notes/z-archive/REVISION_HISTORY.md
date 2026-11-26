# PANOPTESH PRODUCT OUTLINE — REVISION & RED-TEAM HISTORY LEDGER

> **Rule:** Never place version changelogs, red-team citations (`CRITICAL-xx`, `RT-xx`), or model attribution inside `/Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md`. Keep `FINAL_PRODUCT_OUTLINE.md` strictly as a clean product specification. All historical iterations and red-team audits are tracked here.

## Draft Archive Index
1. **Early Draft (`v1.0`):** [`llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/EARLY_DRAFT_FINAL_PRODUCT_OUTLINE.md) — Initial multi-agent research compilation (`4,904 lines`).
2. **Draft 1 (`v2.0`):** [`llm-notes/archive/NARVEN_SPECIFIC_DRAFT_FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/NARVEN_SPECIFIC_DRAFT_FINAL_PRODUCT_OUTLINE.md) — Reorganized by 9 departmental pillars, prior to multi-tenant SaaS generalization.
3. **Draft 2 (`v3.0`):** [`llm-notes/archive/draft-2.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/draft-2.md) — Generalized multi-tenant SaaS & composable sub-facility draft (`2,487 lines`), still heavy on physical/sensor details.
4. **Draft 3 (`v4.0 / v5.0`):** [`llm-notes/archive/draft-3.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/llm-notes/archive/draft-3.md) — Top-down architecture, 3-Tier viewport shell, full screen & backend execution spec, which previously mixed red-team remediation tags (`CRITICAL-01`, `RT-01`, `Argon`, `Flash`) into the main document text.

## Red-Team Audit Files (`out-redteam/`)
* [`out-redteam/gpt.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/gpt.txt)
* [`out-redteam/argon-cleancontext.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/argon-cleancontext.txt)
* [`out-redteam/sonnet.txt`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/sonnet.txt)
* [`out-redteam/argon-v4-architect-redteam.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/argon-v4-architect-redteam.md)
* [`out-redteam/flash-v4-architect-redteam.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/flash-v4-architect-redteam.md)
* [`out-redteam/261108-opus_redteam.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261108-opus_redteam.md)
* [`out-redteam/261108-argonreview.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261108-argonreview.md)
* [`out-redteam/261111-opus-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-opus-review.md) — Claude Opus 5.5 (`claude-opus-5-5-high`) audit of the reconciled Step 1 Master Catalog.
* [`out-redteam/261111-carbon-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-carbon-review.md) — Gemini 4 Carbon (`gemini-4-carbon-high`) audit of the reconciled Step 1 Master Catalog.
* [`out-redteam/261111-opus-step3-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-opus-step3-review.md) — Claude Opus 5.5 (`claude-opus-5-5-high`) deep-dive audit of `STEP_2_CORE_BACKBONE.md` and `STEP_3A` through `STEP_3F` (`589 lines`).
* [`out-redteam/261111-carbon-all14-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-carbon-all14-review.md) — Gemini 4 Carbon (`gemini-4-carbon-high`, `--effort high`) full-system audit across all 14 core specification files in `project_core/` (`377 lines`; all 26 technical findings `CRIT-01..07`, `HIGH-01..09`, `MED-01..06`, `LOW-01..04` + `BIZ-01..06` policy hooks and `/Desktop/Panoptes/app-alpha` stack standardization applied).

## Current Active Approach (`FINAL_PRODUCT_OUTLINE.md`)
* **Step-by-Step Guided Product Specification (Big Picture First $\rightarrow$ Details in Subsequent Steps):**
  * **Step 1 (Completed, Red-Teamed & Signed Off):** Clean Master Catalog of **20 Departments, 157 Staff Positions + 8 External Personas, Competitor Ecosystem Mapping, Operational Tools, 192 Cataloged Screen Entries (`129 Primary Workspaces + 63 Contextual Drawers/Modes`), and 32 Departmental Report Families (`~200 standard reports in EXEC-08`)**.
  * **Core Founder Decisions Applied to Step 1:**
    1. **Alpha Test $\rightarrow$ Beta Full `ElektraWeb` Takeover:** Panoptesh is a complete `ElektraWeb` replacement and functional upgrade (validated via shadow-replay in Alpha at Narven, full cutover in Beta including mid-stay `IN-HOUSE` open folios & active `KBS` states).
    2. **Native 2-Way Channel Manager (`PMS-11`) in Alpha/Beta:** Covers the core global OTA/bedbank switches (`Booking.com, Expedia, Airbnb, Hotelbeds, GDS, Metasearch`) and major Turkish domestic channels (`ETS, Jolly, Setur, Tatilbudur, Sejour, Paximum, HalalBooking`).
    3. **`Logo / Mikro` Accounting & Tax Boundary:** Statutory accounting (`THP`, `e-Defter`, tax filings) and official statutory payroll remain in `Logo / Mikro / Netsis`; Panoptesh owns all operational hotel/resort sub-ledgers under the 5 integration rules (1-way voucher push + reverse overhead/payroll summary pull, locked GİB `ETTN`, consolidated B2C *Muhtelif Müşteriler* vs. 1:1 B2B/Owner `Cari`, `150/740` stock summary vouchers, and `136<->336` multi-VKN clearing + month-end straddle accruals).
    4. **Two-Tier Admin Policy Toggles (`EXEC-04C`):** Operational locks/guards are freely configurable Admin Policy Toggles (`Strict Block`, `Supervisor PIN Override`, `Warning + Audit Queue`, or `Disabled`), while mandatory laws (`KBS`, `TKHK` 14-day cooling-off, *Nama Yazılı Senet*, minor co-signature) sit in a protected Statutory Compliance tab.
    5. **Zero Invented IoT/Hardware Bloat & Removed Ski Niche:** Removed invented hardware/sensor mandates (`Coravin timers`, `Bluetooth scale math`, `Nature Quests`, `Shuttle route solvers`, and `Ski DIN / Lift-Pass` screens); Law No. `5651` integrates via check-in auth hook into the resort's existing hotspot appliance.
    6. **Real-World *Devremülk* & `ElektraWeb` Operational Completeness:** Added *Dönem Takvimi* (maintenance weeks, 53rd week, staggered `Fri/Sat/Sun` block changeover), *Misafir Kullandırım* & Day-Use (*Günübirlik*), Rental Pool $\rightarrow$ *Aidat Mahsup*, Pre-Paid Wristband Cashless Wallet (`Top-Up & Refund`), Daily `TCMB` FX Rate Manager, Batch Agency Invoicing (*Toplu Acenta Faturası*), Internal Consumption (*İç Tüketim / İkram*) chargebacks, Mid-Stay Meal-Plan Upgrades, Driver/Guide & `20+1` Free-Pax rules, Guest Blacklist flags, and Tourism 4–6 Month *Denkleştirme* & Salary Advances.
  * **Next Phases:** Step 2+ module-by-module drill-down on Antigravity Standalone.
