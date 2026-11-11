# Red-Team Review — Step 2 (Core Backbone) & Step 3A–3F (Departmental Specifications)

**Platform:** Panoptes Hospitality & Resort Enterprise Platform
**Anchor client:** Narven Thermal Resort & Residence (Bolu) — full `ElektraWeb` replacement, `Logo REST API`, Hybrid Cloud + On-Site Facility Edge Server
**Reviewer:** Claude Opus (red-team pass) · **Date:** 2026-11-11
**Inputs reviewed (read in full):**
[`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md) (826 lines) ·
[`STEP_2_CORE_BACKBONE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md) (191) ·
[`STEP_3A`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md) (358) ·
[`STEP_3B`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md) (176) ·
[`STEP_3C`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3C_FNB_POS_KITCHEN_WMS.md) (211) ·
[`STEP_3D`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md) (181) ·
[`STEP_3E`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md) (179) ·
[`STEP_3F`](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md) (344)

**Method**
1. **Scripted catalog parse.** I extracted every bold screen ID from the Outline tables (192). I matched them against every `### \`ID\`` spec heading in 3A–3F and every ID reference in Step 2/3.
2. **Line-by-line read** of all eight documents, looking for contradictions, missing invariants, and cross-module races.
3. **Carry-over check** against the Step-1 red-team ([`261111-opus-review.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261111-opus-review.md)) to find findings that are still open.
4. **Targeted web verification** of the highest-impact Turkish statutory facts. Every legal claim carries a confidence tag:
   * **✔ verified** — checked against current public sources during this review (still confirm the primary text in the Resmî Gazete).
   * **◐ high-confidence** — established practice or statute known to the reviewer; counsel/YMM should confirm.
   * **◯ verify** — a plausible risk where the exact rule must be confirmed by counsel or the YMM before encoding.

> [!IMPORTANT]
> This is an engineering red-team, not legal advice. Every statutory item below should become a **row in the effective-dated Legal Parameter Registry (`EXEC-04C` Tab 2/3)**, with a named Legal/YMM approver. It should not be a hard-coded constant in Step 4.

**Severity legend:** 🔴 **P0** = fix before the Step 4 ERD/API freeze (it changes entities, keys, or state machines) · 🟠 **P1** = settle during Step 4 design · 🟡 **P2** = refinement or backlog.

---

## 0. Executive Verdict (TL;DR)

Step 3 is a **serious, domain-literate specification**. Catalog integrity is perfect: 192/192 screens are specified, the 129 + 63 split reconciles, and all 157 positions reconcile. The spec covers resort-specific realities that generic PMS vendors miss: Lock-Off DAGs, completed-month child pricing, *Aile Banyoları* turnaround, *Devremülk* cooling-off gates, *Fiyat Kontrol*, and a Logo boundary with one-way vouchers.

However, the documents are still **descriptive (what the screen shows), not contractual (what must always be true)**. Step 4 will turn prose into tables, keys, and APIs. Four classes of defect will harden into the schema unless they are fixed first:

1. **Hard-coded statutory constants that are already wrong or incomplete.** Examples: Konaklama Vergisi is 2% in five places, but the rate is **1% from 1 May to 31 Dec 2026** ✔. *Kur Farkı* KDV is hard-coded at 20%. Deeded *Devremülk* is sold in 1/52 weekly shares, but KMK requires a **≥15-day** minimum ✔. The *Nama Yazılı* rule is cited as TKHK Art. 18, but it is **Art. 4(5)** ✔. The VUK 7-day invoicing rule is ignored by monthly batch agency invoicing.
2. **The Edge/Cloud authority split stops at the happy path.** Walk-ins, stay extensions, and day-use conversions are inventory decisions made *at the Edge* while the Cloud keeps selling. Lock-Off composite availability is **not count-decomposable**, so a category-level "Pending Edge Allocation" can be physically unassignable. The Edge itself is a single point of failure.
3. **The fiscal-document model is under-specified.** The spec has no invoice-number/series registry per VKN × system (Cloud / Edge offline block / Logo). It says "formalizing ETTN upon reconnection", but the issuer generates the ETTN; GİB does not assign it. The fiscal point for wristband wallets is undefined. Folio windows are not bound to seller VKNs. The *634 KMK Site Yönetimi* is still treated as an e-document-issuing VKN.
4. **The Logo integration contract is not idempotent by construction.** Ownership of bank-wire matching is contradictory (Step 2 pulls MT940 clearing from Logo, while FIN-05 matches MT940 in Panoptes). HR-03A needs individual wage data that Step 2 says Panoptes will never hold.

### Readiness by cluster

| Cluster | Functional depth | Statutory accuracy | Cross-module contract clarity | Step-4 ready? |
| :--- | :---: | :---: | :---: | :---: |
| **3A** Rooms / CRS / FO | High | Medium (KV rate & base, refund tree, VUK 231/5, TCMB date) | Medium-Low (Edge inventory, composite feasibility, late charges) | **Conditional** |
| **3B** *Devremülk* / HOA | High | **Low-Medium** (15-day minimum, Art. 4(5), 1-year cayma extension, Site Yönetimi, cross-entity *Mahsup*) | Medium | **Not yet** |
| **3C** F&B / Kitchen / WMS | High | Medium (FEFO ≠ valuation, free-gift KDV, e-Adisyon scope, alcohol retail ban) | Medium (wallet & offline double-spend) | **Conditional** |
| **3D** Spa / Clinic / Recreation | High | Medium (13/l conditions & code, KV on packages, TÜRSAB/transport licences) | Medium (thermal water supply, turnstile fail-safe) | **Conditional** |
| **3E** HK / CMMS / Security | Medium-High | Medium (EPDK resale, heating allocation, outbreak notification) | Medium (post-repair state bug, offline locks) | **Conditional** |
| **3F** Exec / Finance / HR / Digital | High | **Low-Medium** (*Kur Farkı* KDV, batch 7-day, tips, PDKS biometrics, İYS on upsell) | **Low-Medium** (Logo idempotency, numbering, bank ownership, salary PII) | **Not yet** |

### Top 15 P0 items (details in §1–§5)

| # | P0 Item | Section |
| :---: | :--- | :--- |
| 1 | Replace every hard-coded tax constant (KV 2%, *Kur Farkı* 20%, KDV splits) with effective-dated registry lookups. Konaklama Vergisi = **1% until 31 Dec 2026**, then 2% unless extended; the base is the **whole package excl. KDV**. | §4.1 T-01/T-02 |
| 2 | Add a **regime-dependent minimum period length** to TS-01 (deeded KMK ≥ 15 nights; weekly only for TKHK club products). | §3.2 B-01 |
| 3 | Make the cayma maturity date **dynamic** (14 days → 1 year + 14 days if any statutory artefact is missing; restart on cure). Add a **post-unlock cayma reversal** path. | §3.2 B-02/B-03 |
| 4 | Fix the statutory citations (TKHK **Art. 4(5)** nama-yazılı; **Art. 19** acceleration with 30-day notice). Rename the `ENDORSED_TO_BANK_COLLECTION` state. | §1.2 C-08, §3.2 B-06/B-07 |
| 5 | Add an **Edge inventory lease/escrow** for partitions, plus **max-flow feasibility** for Lock-Off composite availability. | §3.0 R-01/R-02 |
| 6 | Specify **Edge HA** (active/passive) and a "Cloud-direct" degraded mode. Define RPO/RTO. | §3.0 R-03 |
| 7 | Create a **Fiscal Document Numbering & Series Registry** (VKN × doc type × issuing system × year, gapless). Correct the ETTN semantics. | §3.6 F-05 |
| 8 | Bind **1 folio window = 1 seller VKN = 1 invoice stream**. Remove Site Yönetimi from the e-document issuers unless counsel confirms it issues them. | §1.2 C-14/C-15 |
| 9 | Decide the **wallet / stored-value fiscal point** (top-up = liability; spend = fiscal sale per outlet VKN; breakage policy). | §3.3 C-01 |
| 10 | Make Logo integration **idempotent**: an external-reference dedupe key, query-before-retry, and an `AMBIGUOUS` state. Pull period-lock / e-Defter berat status. | §3.6 F-01/F-02 |
| 11 | Name a **single owner for bank-wire / MT940 matching** per account and transaction class. | §1.2 C-06 |
| 12 | *Kur Farkı* KDV must follow the **underlying supply's rate**. Batch agency invoicing must respect the **VUK 231/5 7-day** window. | §3.6 F-03/F-04 |
| 13 | **Cross-entity *Aidat Mahsup*** needs a tri-party mandate/assignment. Statutory set-off requires mutual debts. | §3.2 B-13 |
| 14 | Fix the **HR wage-cap vs. salary-PII** contradiction. Add the 11 h daily cap, the 270 h annual overtime cap, the TİS gate on 6-month *denkleştirme*, and under-18 rules. | §3.6 F-10/F-11 |
| 15 | Treat **offline door locks** as a hardware prerequisite. Queue-room auto-activation, instant badge revocation, and lost-band freeze all assume online locks/updaters. | §3.1 A-06, §3.5 E-02 |

---

## 1. Completeness & Consistency Audit

### 1.1 Mechanical recount (scripted)

| File | Departments | Workspaces | Drawers / Modes | Total | Matches Outline §4? |
| :--- | :--- | :---: | :---: | :---: | :---: |
| 3A | 02 (5+5), 03 (4+2), 04 (5+5), 05 (9+4), 06 (6+2) | 29 | 18 | **47** | ✔ |
| 3B | 15 (9+5) | 9 | 5 | **14** | ✔ |
| 3C | 09 (8+1), 10 (7+0), 14 (7+4) | 22 | 5 | **27** | ✔ |
| 3D | 11 (6+5), 12 (2+2), 13 (6+2) | 14 | 9 | **23** | ✔ |
| 3E | 07 (3+4), 08 (4+4), 19 (4+3) | 11 | 11 | **22** | ✔ |
| 3F | 01 (17+2), 16 (8+4), 17 (7+5), 18 (7+2), 20 (5+2) | 44 | 15 | **59** | ✔ |
| **Total** | **20** | **129** | **63** | **192** | ✔ |

* **Every one of the 192 cataloged IDs has a spec heading.** Two IDs have two headings, and both are intentional cross-details. **`TS-09`** has its full spec in 3B and a stub in 3E (counted once, in Dept 08). **`APP-04`** has its full spec in 3B and a stub in 3F (counted in Dept 18). For Step 4, give each one **owning bounded context** so that permission keys and API routes are not duplicated.
* **Positions:** the per-department sum is 157, plus 8 external personas. ✔
* **Uncataloged identifiers used in Step 3:**
  * `APP-07` appears in [3F L323](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L323) (the MKT-04 guest web).
  * `SLS-03` is used as an alias of WEB-02.
  * `TV-01` is used as an alias inside KSK-01.
  * "Property IT & 5651 webhook" ([3F L327](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L327)) has no screen ID.

  🟡 Register each of these as an ID or explicitly as a non-screen capability.
* **ID gaps** (not errors, but reserve them in an ID registry so routes and RBAC keys never collide later): `FNB-04`, `FNB-08`, `GX-08`, `GX-14`, `HR-06`, `FIN-06/07/08/10/11/14`, and a bare `PMS-13` (only 13A/B exist).
* **The Step 2 cluster table** ([S2 L184-191](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L184)) has two drift issues:
  * It omits `CMS-01`, `KSK-01`, and `OPS-00` from the 3F scope.
  * It lists `GX-02..09` for 3D, although `GX-08` does not exist and `GX-04` lives in Dept 11. 🟡

### 1.2 Cross-document contradictions

| ID | Sev | Contradiction | Location A | Location B | Resolution |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **C-01** | 🟠 | Night Manager delegation window | Outline Dept 01 tools: **00:00–07:00** ([L78](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md#L78)) | Step 2 ([L176](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L176)), 3F EXEC-13, Outline Night Manager row: **23:00–07:00** | Make this a configurable `delegation_window` per property (default 23:00–07:00). |
| **C-02** | 🟡 | GX-04 transition notice | Outline: **T-10m** ([L461](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md#L461)) | 3D: **T-15m** ([L25](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md#L25), L93) | Make it a parameter per zone. |
| **C-03** | 🟡 | MKT-04 cadence | Outline: **T-7d / T-2d** ([L773](file:///Users/yigithurulas/Desktop/panoptes-hotel/FINAL_PRODUCT_OUTLINE.md#L773)) | 3F: **T-10d / T-3d / T-1d** ([L324](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L324)) | Make it a configurable journey. |
| **C-04** | 🔴 | ERP target | Outline: "`Logo / Mikro / Netsis`" throughout (L14-21, Dept 16/17 titles) | Step 2/3: "`Logo REST API`" only. 3F HR-03A: "`Logo Bordro Plus / Mikro` via `Logo REST API`" ([L203](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L203)) | Mikro is a different vendor with no Logo REST API. Pin the **exact Logo product line and version** (see §4.4). Model the ERP as an adapter interface so Mikro/Netsis can be added later. |
| **C-05** | 🟠 | E-document lock flag name | `ALREADY_FORMALIZED = TRUE` ([S2 L155](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L155)) | `ALREADY_SENT_TO_GIB = TRUE` ([3F L22](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L22)) | Neither is a native Logo field. Map to Logo's actual e-document status fields in the adapter, and keep one canonical name in the Panoptes model. |
| **C-06** | 🔴 | Who matches bank wires / MT940? | Step 2: Logo → Panoptes **inbound pull** of "MT940 / Bank Wire settlements recorded in Logo that clear open Cari balances" ([L50](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L50)) | 3F FIN-05: Panoptes **MT940/CAMT.053 matcher** ([L151-153](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L151)). FIN-04 reconciles 108 → 102 "via Logo REST API" (L162). | This is the double-posting risk from Step-1 finding **B-5**, still open. Decide per bank account × transaction class (AR receipts, card settlements, AP payments, payroll, tax) which system posts it. Tag every Panoptes-originated bank line with an external ID. |
| **C-07** | 🟠 | Policy-mode enumeration drift | Engine 7 defines 4 modes ([S2 L168-172](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L168)) | 3C uses `WARNING_WITH_CLEAN_TICKET` ([L46](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3C_FNB_POS_KITCHEN_WMS.md#L46)). 3D SPA-07 uses `Disabled / Reminder Only / Folio Charge` (L62). 3B TS-08B uses "prompt … or auto-offset". | Model this as `mode ∈ {STRICT_BLOCK, SUPERVISOR_PIN_OVERRIDE, WARNING_WITH_AUDIT_TASK, DISABLED}` **plus** a rule-specific `action_payload` (e.g., `route_to_clean_station`, `post_charge(trx_code)`, `offer_offset`). |
| **C-08** | 🔴 | Statutory citation | "`TKHK Art. 18` *Nama Yazılı Senet*" ([S2 L174](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L174), [3B L32](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L32), 3F L74, Outline) | **6502 TKHK Art. 4(5)** ✔: "*sadece nama yazılı ve her bir taksit ödemesi için ayrı ayrı*". Non-compliant notes are void for the consumer. **Art. 19** governs acceleration. | Correct the legal basis in the registry, UI, and templates. A wrong citation on a printed consumer note or contract is a litigation gift. |
| **C-09** | 🔴 | Konaklama Vergisi rate | Hard-coded **2%**: [3A L90](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L90), [3D L28](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md#L28), 3D L121, [3F L76](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L76), 3F L184 | The statutory rate is 2% (GVK 6802 Art. 34), but a Presidential Decision (no. 11263) sets **1% for 1 May – 31 Dec 2026** ✔. EXEC-04C itself promises "effective-dated" parameters. | Use effective-dated lookups only. Add a test for stays straddling **30 Apr/1 May 2026** and **31 Dec 2026/1 Jan 2027**. |
| **C-10** | 🔴 | Deeded period granularity | 3B "48–50 weekly periods" ([L18](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L18)) and "`1/52` (1-Week)" (L45); Outline L564/L580 | The same 3B file at [L28](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L28) states a "minimum 15 days/year". **KMK Art. 59: a devre mülk period may not be shorter than 15 days** ✔. | Add a regime-specific constraint (§3.2 B-01). |
| **C-11** | 🔴 | Salary PII boundary | "without individual staff salary PII" ([S2 L49](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L49), 3F L20) | HR-03A: advances "subject to earned-to-date wage cap" ([3F L206](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L206)). The cap needs the individual wage. | Logo should compute and push a per-employee `advance_ceiling_amount` (not the salary), or approval should be delegated to Logo (Step-1 finding **H-1**). |
| **C-12** | 🔴 | Post-repair housekeeping state | 3E: WO completion → **always** `VACANT_DIRTY` ([L30](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md#L30)) | An occupied room repaired in place (`IN_PLACE_REPAIR`, 3E L25) would flip an in-house room to vacant. That corrupts FO/HK state and the SLEEP/SKIP logic. | Use `OCCUPIED_* → OCCUPIED_DIRTY (touch-up)` and `VACANT_* → VACANT_DIRTY`, and never change FO occupancy from CMMS. |
| **C-13** | 🟠 | Stock valuation vs. FEFO | 3C: chargeback "at actual `FEFO` recipe cost" ([L26](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3C_FNB_POS_KITCHEN_WMS.md#L26)); "cost per portion from `WMS-04` `FEFO` lot prices" (L119) | FEFO is a **picking** rule, not a valuation method (Step-1 finding **B-7**, still open). | Declare the valuation method (weighted average vs. FIFO) consistent with the tax policy in Logo. Keep FEFO for picking only. |
| **C-14** | 🔴 | Folio window vs. seller VKN | 3A W3 = "Medical / Clinical" window ([L248](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L248)); SPA-04 pushes an "ETTN-locked e-Fatura" (3D L122) | Under Engine 5, the clinic is a **separate VKN**. A window is a UI construct, while an invoice must be issued by the seller's own series. | Add an invariant: **every folio window carries exactly one `seller_vkn`**, and invoices are generated per (window, seller_vkn). Cross-VKN collection goes through 136/336. |
| **C-15** | 🔴 | *Site Yönetimi* as an e-document issuer | Step 2 lists "`634 KMK Site Yönetimi`" among outlet VKNs firing `EFT-POS` + `e-Fatura / e-Arşiv` series ([L147-148](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L147)); 3F L137 | A kat malikleri management body is generally **not a KDV taxpayer**. *Aidat* is documented by receipts, not sales invoices ◐. This is Step-1 finding **B-9**, still open. | Model the HOA as a **non-invoicing ledger entity** with its own bank account and withholding duties, unless counsel confirms a professional management company invoices the fees. |
| **C-16** | 🟡 | Commission "clawback" during cooling-off | TS-14 releases the first tranche only after Day 15 + down payment ([3B L82](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L82)) | TS-04 triggers a "commission cancel/clawback" on cayma (L74). Outline L594 says the same. | Use distinct states: `ACCRUED_UNPAID → CANCELLED` (during cooling-off) vs. `PAID → CLAWBACK_RECEIVABLE` (after a default). |
| **C-17** | 🔴 | Partition inventory semantics | "Pending Edge Allocation … holding inventory category-level" ([S2 L22](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L22)); Cloud "decrements category-level availability (with … safety buffer)" (L91) | Edge-originated consumption is never mentioned: walk-ins, extensions, day-use→overnight conversions, and cross-category room moves. | See §3.0 R-01. |
| **C-18** | 🟡 | 4D solver scope | Step 2 Engine 3 lists `PMS-13A` under the 4D solver ([L118](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_2_CORE_BACKBONE.md#L118)) | 3A PMS-13A uses a DAG with setup/teardown buffers ([L189](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L189)) | Unify: function space = DAG resource + time-range exclusion. That is the same primitive as 4D, minus staff. |
| **C-19** | 🟠 | OOS semantics | "OOS … does not deduct channel inventory" ([3A L31](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L31), [3E L26](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md#L26)) | If the OOS unit is the **last sellable unit** of its category tonight, channels will oversell. PMS-12 Mode 4 "Net Sellable" only nets out OOO. | Add a rule: OOS reduces *assignable-today* capacity. When `sellable − OOS < buffer`, auto-convert to a temporary stop-sell or require Duty Manager acknowledgement. |
| **C-20** | 🟡 | HK state chain | `OCCUPIED_DIRTY → OCCUPIED_CLEAN → DUE_OUT → VACANT_DIRTY …` ([3A L31](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L31)) | `DUE_OUT` is a **reservation** attribute, not a physical HK state. | Use two orthogonal state machines: `fo_occupancy` (vacant / occupied / due-out / day-use) × `hk_condition` (dirty / cleaning / clean / inspected / OOO / OOS). |

### 1.3 Functional coverage gaps (no owning screen or rule)

| Gap | Why it matters at Narven | Proposed owner | Sev |
| :--- | :--- | :--- | :---: |
| **OTA payout & commission reconciliation** (Booking.com Payments, Expedia Collect, Airbnb payouts, VCC settlements; foreign-OTA commission invoices) | FIN-12A covers tour operators only. Commissions from foreign OTAs also trigger **reverse-charge KDV** (see §4.1 T-09). | New mode in `FIN-12A` (`FIN-12B`) | 🟠 |
| **Late charges after checkout** (open POS checks, OPS-02 minibar/*Demirbaş* damage, TS-09 meter readings posted after the folio is invoiced; VCC maximum exceeded) | The e-Arşiv is already issued and the folio is closed. A second invoice and an auth-on-file charge are needed. | `PMS-05-HIST` + `PMS-06` "Late Charge" workflow | 🔴 |
| **Refund rails** (deposit refunds on cancellation, partial virtual-POS refunds, *havale* refunds with IBAN capture, wallet refund to card) | `PMS-12-POL` defines penalties, but no screen executes money-out. | `PMS-02-DEP` + `FIN-04` | 🟠 |
| **No-show / cancellation penalty tax treatment** (KDV rate; KV applicability when no night is consumed) | It is posted automatically by `PMS-10`. A wrong tax code repeats every night. | Legal Registry row + `PMS-12-POL` | 🟠 |
| **Meal-plan entitlement calendar** (first meal on arrival day, last meal on departure day, AI cut-off at check-out time, late-checkout AI extension) | `FNB-10` EntitleCheck and the wristband Scope 4 need it. It is a constant source of disputes at Turkish resorts. | `PMS-12-PKG` | 🟠 |
| **MICE attrition / cut-off and guaranteed-allotment billing** | `PMS-08` and `PMS-14B` have no attrition clause engine. Unused guaranteed TO rooms are not billed (Step-1 finding). | `PMS-14B`, `PMS-08` | 🟠 |
| **Distance-sales compliance** (*Mesafeli Sözleşmeler Yönetmeliği* pre-information and contract for `WEB-01`, phone sales via `PMS-15`) | Date-specific accommodation is exempt from the distance-sales right of withdrawal ◐, but the pre-information duties still apply. | `WEB-01`, `PMS-15`, `EXEC-09` templates | 🟠 |
| **Ministry / provincial accommodation statistics** | Statutory reporting channel — ◯ verify the current channel. | `EXEC-08` report family | 🟡 |
| **Quality / brand audits** (the Quality & Brand Standards Manager has no screen) and **fire-equipment inspection rounds** (the Fire & Life-Safety Officer is only partly covered by `OPS-05-PM`) | Two positions are cataloged without a working surface. | `OPS-00` checklists or new modes | 🟡 |
| **Lost & Found statutory handover** ("statutory unclaimed-item disposal" is not defined) | Align with the Turkish Civil Code *buluntu* rules and police handover practice ◯. | `GX-12` | 🟡 |
| **Fiscal numbering / series registry and e-document failure states** (rejected by integrator, GİB error, cancelled, superseded) | Without it, Edge offline issuance and Logo coexistence collide. | `FIN-02` | 🔴 |
| **E-document archival** (10-year retention, storage location) | Cloud region selection — see §4.3 L-02. | `EXEC-11` | 🟠 |
| **Owner turnover / cleaning fee** for owner stays and *Misafir Kullandırım* guests | Common HOA/operator revenue that no screen covers. | `TS-06` | 🟡 |
| **HOA treasury segregation** (separate bank accounts; no commingling with OpCo) | This is a prerequisite for the TS-10 *Mahsup* legality (§3.2 B-13). | `TS-08B` | 🟠 |

### 1.4 Step-1 red-team findings that remain open

| Step-1 ID | Topic | Status after Step 2/3 | Evidence |
| :--- | :--- | :--- | :--- |
| B-3 | Ownership of the inbound e-Fatura/e-İrsaliye inbox | **Partial.** FIN-02 owns accept/reject, but nothing says whether Logo also consumes the same integrator alias. | 3F L139 |
| B-5 | Bank/cash double posting | **Open, and now contradictory** (C-06) | S2 L50 vs. 3F L151 |
| B-7 | FEFO vs. valuation | **Open** (C-13) | 3C L26, L119 |
| B-8 | *Senet* portfolio tracked twice (TS-05 vs. Logo Çek/Senet) | **Open.** "synced with Logo REST API" is undefined. | 3B L85 |
| B-9 | *Site Yönetimi* is not a KDV taxpayer | **Open** (C-15) | S2 L147 |
| B-10 | Per-payee withholding detail for Rental Pool payouts | **Open** | 3B L133 |
| B-12 | Refund instruments hard-coded | **Open.** The decision tree is still hard-coded, and the e-Arşiv cancel window is "same-day" only (see §4.1 T-05). | 3A L256-258 |
| H-1 | Salary data stays in Logo | **Contradicted** (C-11) | 3F L206 |
| H-4 | Working-time rules | **Partial.** 11 h *rest* is covered; the 11 h daily *work* cap, the 270 h annual overtime cap, and the TİS gate for 6 months are missing. | 3F L195-196 |
| H-6 | *Puantaj* period lock | **Open** (no lock or next-period adjustment rule) | 3F L205 |
| P-6 | Integration/adapter catalog with lead times | **Open** (GMP-3 ÖKC pairing, OTA certification, lock vendor, KBS credentials, HBYS, integrator) | — |
| P-7 | FX rate-type policy per transaction class | **Partial.** A TCMB manager exists, but rate type and date rules are missing (§4.1 T-08). | 3F L129 |

---

## 2. What Is Strong / Well-Engineered

1. **Two-tier policy model (Engine 7).** Operational toggles are separated from protected statutory guards, which need Super-Admin 2FA plus a liability acknowledgement. This directly fixes the Step-1 finding P-1. It is the right abstraction for selling to many hotels with different risk appetites.
2. **Completed-month child pricing with save-time contiguity validation over [0, 215].** This removes a real, expensive, recurring Turkish TO dispute ("0–6.99 vs. 7–12"). Applying it identically across WEB-01, PMS-02, and PMS-14-INB is exactly right.
3. **Automated *Fiyat Kontrol* with explainable discrepancies.** The example "Voucher claims EB1 but booking timestamp after cutoff" is precisely the ElektraWeb workflow, done better.
4. **Lock-Off DAG with bidirectional propagation** and a **connecting-door double-bolt interlock** before VI. This is a safety detail most vendors miss.
5. **Non-blocking check-in defaults** (`WARNING_WITH_AUDIT_TASK` routed to Income Audit). These keep peak lobby queues moving while still producing an audit trail. It is an operationally mature choice.
6. **Queue-Room → HK → Bell → WhatsApp orchestration (PMS-07 / OPS-03A)**, and **route-stable HK dispatch** ("never interrupt Current + Next 1"). These come from genuine floor experience.
7. ***Devremülk* statutory spine.** It has a Day-15 payment lock, one note per installment, a bank-recall alert for early wires (preventing wrongful protest), and a 4-gate Tapu transfer validator. It also has KMK Art. 31 caps and a conflict-of-interest abstention filter on *İbra* votes. No Turkish competitor ties these to the live PMS.
8. **Logo boundary rules.** One-way vouchers, reversal-only corrections, *Muhtelif Müşteriler* for B2C, 150/740 summary stock vouchers, and a reverse pull of Bordro Tahakkuk for GOP. This is the correct statutory/operational split.
9. **Cutover design (EXEC-10).** Shadow-replay with penny-parity diff, brought-forward folio lines that keep ÖKC/deposit references, and adoption of KBS arrival states. This shows a credible migration mind-set.
10. **Pre-fire vs. post-fire void, *İç Tüketim* chargebacks, staff-meal separation, butchery relative-value allocation.** The allocation formula `Cost_i = C·m_i / Σ w_j m_j` is dimensionally correct: Σ w_i·Cost_i = C. Together these produce a truthful AvT.
11. **Health Tourism 13/l gate.** It has a documentary checklist, strict unbundling, and dual sign-off. The legal basis **KDVK 13/l exists** ✔. The refinements needed are in §3.4.
12. **Payment-term NPV normalisation in WMS-01B.** This is the right call for a high-inflation economy.
13. **Life-safety aggregation (SEC-05).** It combines mobility flags, Kids Club custody, PDKS presence, and last tap zone. The 15-minute offline packs and GI-cluster outbreak alerts (MED-01 → WMS-07) are thoughtful cross-module safety nets.
14. **Gender-transition sweep state machine** (never a raw clock flip). It is privacy-first and culturally correct for Narven's market.
15. **Clean Hardware Reference Kit** (WebHID/WebUSB/Local Edge REST, DESFire EV3, plus an adapter layer for SALTO/VingCard/dormakaba). It is a pragmatic greenfield posture with a future-client escape hatch.

---

## 3. Edge Cases, Workflow Gaps & Cross-Module Race Conditions

### 3.0 Cross-cutting: Engine 1 (Edge/Cloud partition) and concurrency

| ID | Sev | Scenario | Failure mode | Required rule / contract |
| :--- | :---: | :--- | :--- | :--- |
| **R-01** | 🔴 | **The WAN drops at 14:00 on a Saturday changeover.** The Edge accepts walk-ins, extends 6 stays, converts 2 day-use bookings to overnight, and moves a family to another category. Meanwhile the Cloud keeps selling the same categories to OTAs (minus a "safety buffer"). | Both sides consume the same `date × category` pool. On reconnect, physical overbooking cannot be fixed by the "Pending Edge Allocation" buffer, because the Edge consumed inventory too. | **Inventory lease (escrow) protocol.** At partition detection, freeze the remaining sellable count per `date × category` for the next *N* days. Split it into an `edge_lease` and a `cloud_lease` (a configurable % per category; villas default 100% Edge). Each side decrements only its own lease. Edge actions beyond the lease need `SUPERVISOR_PIN_OVERRIDE` and are flagged `OVERBOOK_RISK`. On heal, merge deterministically and push ARI. The lease is also required so that the Cloud never sells rooms that the Edge has put OOO during the outage. |
| **R-02** | 🔴 | **Lock-Off composite availability.** P1 = {A1, B1} and P2 = {A2, B2}. A1 and B2 are sold. Category counts show "1 Child-A free, 1 Child-B free". A naive parent availability of min(A, B) = 1 is published. | Parent inventory is **not count-decomposable**. A Parent sold on Airbnb or WEB-01 cannot be assigned. The same applies to Cloud-held "Pending Edge Allocation" bookings made at category level. | Compute per-date availability with a **feasibility solver**: bipartite matching / max-flow over unit-nights. Parent availability = the number of parents whose every child is free on every night. A category-level booking is accepted only if the matching stays feasible after adding it. Precompute and cache per date for ARI. The same solver is reused by the PMS-12 Mode 4 "Net Sellable". |
| **R-03** | 🔴 | **The Edge server fails** (disk, PSU, ransomware) while the WAN is fine. | Step 2 makes the Edge "the single authoritative writer". Every Tier-0 station stops, and the outage plan only covers WAN loss. | Use an **active/passive Edge pair** with synchronous replication and a witness. Add UPS and generator circuits. Provide a documented **Cloud-direct degraded mode** (stations fail over to the cloud over 4G/WAN when the Edge is down and the WAN is up) with an authority handover token. Publish **RPO = 0 and RTO ≤ 5 min** for Tier-0 functions. Add an Edge backup/restore drill to EXEC-10 runbooks. |
| **R-04** | 🟠 | **Device-level offline writers.** OPS-01/02/05, SEC-02/03/05, and WMS-12 queue mutations in IndexedDB (3E L33). An attendant marks B-204 clean offline while the supervisor marks it inspected online, or a guard logs a hazard twice. | Phones become **extra writers** beyond the Edge. Last-write-wins silently corrupts state (e.g., VI before cleaning finished). | Replay offline mutations as **commands**, re-validated against current aggregate state. On conflict, produce a resolution task instead of overwriting. Use per-aggregate merge policies (counters = CRDT; status = state-machine validated; notes = append). Use **Hybrid Logical Clock** timestamps. |
| **R-05** | 🟠 | **Clock integrity.** Offline timestamps decide the PMS-10 business-date partition, KBS "original timestamps" (3A L35), e-Arşiv dates, and the cayma Day-15 `00:00:01` unlock. | A device with a wrong clock can post into a closed business date, or unlock TS-05 early. | The Edge runs NTP (GPS/stratum-1 optional). Statutory and financial clocks are **server-side only**. Reject or flag device events with skew > *N* s. Store both `occurred_at (device)` and `recorded_at (edge)`. |
| **R-06** | 🟠 | **A long outage blocks statutory traffic.** KBS and e-Arşiv are queued "until WAN restores" (Step 2 L21). | Queueing is not compliance. A 10-hour outage on a peak day means late KBS reports for hundreds of guests. | Add a **secondary WAN** (4G/5G failover) reserved for statutory and payment traffic. Add an outage-duration escalation in EXEC-06A. Write a manual KBS fallback runbook. Never treat "transmit with original timestamps" as a cure. |
| **R-07** | 🔴 | **Pay-by-Link vs. option expiry.** The option expires at 18:00:00, the inventory is released and resold on Booking.com, and the 3DS success webhook arrives at 18:00:04. Duplicate webhooks are also possible. | Money is captured with no room, or the deposit is posted twice. | Bind each **payment intent** to a `hold_token`. Make webhooks idempotent on the provider transaction ID. A late success re-validates the hold; if inventory is gone, it auto-refunds and alerts the agent. Use a **grace extension** while 3DS is `IN_PROGRESS`. |
| **R-08** | 🟠 | **Night audit no-show vs. stuck OTA cancellation.** The guest cancels on Booking.com at 23:40 while the Edge is partitioned. PMS-10 posts a no-show penalty at 02:00. | A wrong penalty, a VCC charge, and a chargeback follow. | Add a `channel_sync_fresh` precondition before any no-show or penalty posting for channel bookings. Auto-reverse when the late cancellation arrives with an earlier `channel_timestamp`. |
| **R-09** | 🟠 | **Downtime packs "even if power/switches fail"** (Step 2 L92). They are encrypted and stored on the Edge. | If the Edge or LAN is down, nobody can open them. Who holds the decryption key offline? | Push packs to **≥2 battery-backed endpoints** (reception laptop, security tablet). Use local key escrow in sealed envelopes or hardware tokens. Packs contain health data (allergy roster), so KVKK requires encryption at rest and access logging. |
| **R-10** | 🟠 | **Multi-VKN 136/336 clearing** spans two Logo company databases. One push succeeds and the other fails. | Inter-company balances stop matching, and month-end consolidation breaks. | Run the clearing as a **saga** with compensation, plus a daily inter-company reconciliation report (`Σ136(VKN-A→B) = Σ336(VKN-B←A)`). |

```mermaid
sequenceDiagram
    participant E as Facility Edge
    participant C as Cloud CRS / PMS-11
    participant O as OTAs
    Note over E,C: WAN partition detected
    E->>E: Freeze remaining inventory per date x category
    E->>E: edge_lease = X% (walk-ins, extensions, conversions)
    C->>C: cloud_lease = remainder (minus safety buffer)
    C->>O: Publish ARI limited to cloud_lease
    E->>E: Walk-in / extension decrements edge_lease only
    Note over E,C: WAN restored
    E->>C: Replay events (HLC ordered)
    C->>C: Merge leases, run Lock-Off feasibility (max-flow)
    C->>O: Push corrected ARI delta
    C-->>E: Pending allocations to arrival queue
```

### 3.1 Cluster 3A — Rooms, CRS, Channel Manager, TO Contracting, Front Office

| ID | Sev | Edge case / race | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **A-01** | 🔴 | **The completed-month formula fails at month-end, on leap days, and with unknown birth dates.** A child born 31 Jan arriving 28 Feb gets *M* = 0 under [3A L24](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L24). A 29 Feb birthday in a non-leap year is similar. Some passports print `XX` or `00` for the unknown day/month (common for some MENA nationalities, an important market via HalalBooking). | The formula has no clamp rule and no DOB precision field. | Clamp the DOB day to the last day of the arrival month (`d_dob_eff = min(d_dob, days_in_month(arr))`). Store `dob_precision ∈ {DAY, MONTH, YEAR}`. For partial DOBs, apply a policy-toggled conservative assumption plus an audit task. |
| **A-02** | 🟠 | **Age reference date and child ordering differ by contract.** Some TO contracts price on age *at booking*, others *at arrival*, others "during stay". Staggered sharers have different arrival dates. An infant can turn 24 months mid-stay. Contracts also differ on which child counts as "1st child" (oldest-first, youngest-first, or input order). | The spec assumes age at reservation check-in only, with an implicit ordering. | Add `age_reference ∈ {BOOKING_DATE, ARRIVAL_DATE, EACH_NIGHT}` and `child_ordering ∈ {OLDEST_FIRST, YOUNGEST_FIRST, AS_ENTERED}` **per contract or rate plan**. Use sharer-level arrival dates for age. |
| **A-03** | 🟠 | **The *Fiyat Kontrol* tolerance is currency-agnostic** ("±0.50 TRY/EUR", [L134](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L134)). Per-night vs. per-stay rounding produces systematic AMBER results. | No rounding contract. | Use tolerance per currency and per contract. Make rounding mode and granularity (`per night / per pax / per stay`) contract attributes. Compare in the **contract currency**. |
| **A-04** | 🔴 | **Retro-amendments.** A TO amends a voucher after checkout, or after the batch agency invoice (FIN-05) has been issued. A check-in child-age task also reopens a GREEN-locked AR. The EB advance offset (PMS-14C) then has to be recomputed. | AR lock and reopen semantics are undefined. | Use an AR state machine: `EXPECTED → VERIFIED_LOCKED → REOPENED → REBILLED`. Post-invoice changes generate an **additional invoice or a buyer return invoice** (never an edit). Recompute EB offsets with a versioned history. |
| **A-05** | 🟡 | **The anti-name-swap guard blocks legitimate corrections** (transliteration: Ö/O, Ş/S; passport vs. booking spelling). | False positives flood EXEC-03. | Use a fuzzy-distance threshold plus a DOB match. Only a *different person* triggers the guard. |
| **A-06** | 🔴 | **Queue-room door auto-activation** ([L277](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L277)): the wristband was already encoded with door access `HELD_UNTIL_READY` and is "activated" remotely on VI. | With standard **offline (data-on-card) DESFire locks**, an issued credential cannot be activated remotely. That needs **online locks, BLE, or wall updaters**. Activation must also verify that the previous occupant has checked out and their keys are revoked, and that the Lock-Off double-bolt task is closed. | Make "online-capable locks or update-point re-tap" an explicit hardware prerequisite in §1.4 of Step 2. Fallback: SMS "tap your band at the lobby updater". Gate activation on `prev_stay.checked_out ∧ keys_revoked ∧ no_open_interlock_tasks`. |
| **A-07** | 🟠 | **A room move while POS checks are open or routing is active.** A staggered sharer (the father) checks out but his wristband still has room-charge rights. | POS posts by room number and so hits the wrong folio. | Post charges by `stay_id / folio_window_id`, never by room number. On sharer checkout, deactivate that person's Scope 2 and Scope 1 immediately and send the per-person KBS exit. |
| **A-08** | 🔴 | **Late charges after checkout** (§1.3). | No workflow. | Add a `LATE_CHARGE` queue: auto-charge the card on file within the policy limit, issue a separate e-Arşiv, and route anything above the VCC maximum to guest collection. |
| **A-09** | 🟠 | **Day-use → overnight auto-conversion** (PMS-12-RTE). | It silently triggers KBS (now an overnight stay), KV liability, and room-night stats, and may collide with an arriving reservation on that unit. | Conversion is a **command** with an inventory check. Emit `KBS_ARRIVAL_REQUIRED`, re-tax, and reassign if there is a conflict. Confirm separately whether day-use is in the KV base (see §4.1 T-02). |
| **A-10** | 🟠 | **OOS consumes the last room** (C-19). | Oversell. | See C-19. |
| **A-11** | 🔴 | **Business date ≠ calendar date.** The audit rolls over at 02:30. Checks after midnight belong to business date *D*, but **e-Arşiv invoice dates must be the calendar date of issuance**. DAILY_USE_OR_LOSE allowances on a lobby-bar check spanning midnight are ambiguous. | The two date concepts are conflated. | Store `business_date` and `fiscal_document_date` separately. Allowance consumption follows `order_time` mapped to the allowance day by the **meal-plan calendar** (A-14). |
| **A-12** | 🟠 | **The trial balance proof is single-entity** ("Guest + City + Deposit Ledger", L285). | With multiple VKNs and currencies, one global TB can balance while individual VKNs do not. | Prove the TB **per seller VKN × currency** and add an inter-company tie-out. |
| **A-13** | 🟠 | **A mid-stay concept upgrade with retroactive effect** (BB → HB from Day 3, entered on Day 4). | The walk-in buffet charge from Day 3 is already posted. The wristband Scope 4 on offline readers is stale. | Auto-credit the conflicting postings inside the effective window. Re-encode or hot-list the wristband scope, and push entitlement deltas to the FNB-10 cache. |
| **A-14** | 🟠 | **Meal-plan entitlement calendar** (§1.3). | Missing. | Add per package: `arrival_day_first_meal`, `departure_day_last_meal`, `ai_cutoff_time`, and `late_checkout_ai_extension_price`. |
| **A-15** | 🔴 | **Package tax decomposition.** The PMS-12-PKG example ([L90](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L90)) lists Room 10% + F&B 10% + Spa 20% + KV 2%. | It has no **alcoholic-beverage bucket at 20%** for AI packages. **KV is computed on the whole package excl. KDV**, not only the room component ✔ (food, drink, activities, pool, thermal, and spa sold with the stay are in the base). | Order of computation: package price → KV base = all components sold with the stay (excl. KDV) → per-component KDV. Unbundling ratios must be YMM-approved and stored as an effective-dated parameter set. |
| **A-16** | 🟡 | **The blacklist hit is on a TO voucher** (PMS-14-INB). | Refusing an allotment guest may breach the TO contract. Blacklist reason codes are personal data under KVKK. | Route the hit to the B2B manager with a contractual-notice template. Set a retention period for blacklist entries and keep reason-code free text out of exports. |
| **A-17** | 🟡 | **20+1 free-pax and mid-stay cancellations** push the group below the threshold. | The free-pax credit stays applied. | Re-evaluate the free-pax rules nightly against actual in-house pax, under the contract's evaluation rule (booked vs. realized). |
| **A-18** | 🟡 | **PMS-17 locator shows wristband tap history.** | Purpose limitation under KVKK. | Restrict it to an emergency/locator role, log every lookup, and show the last zone only (no trail). |
| **A-19** | 🟠 | **TCMB rate date** (L264, "daily 15:30 TCMB"). | The rate announced at 15:30 on *D* is normally the one applied to transactions on *D+1* ◐. Invoice FX conversion (VUK) and the hotel's cash buying rate (*Döviz Alım Belgesi*) are different rate types. | Use an FX table keyed by `(currency, rate_type, publication_date, applicable_date)` with explicit rules per transaction class (§4.1 T-08). |
| **A-20** | 🟠 | **"GDS" is listed in PMS-11** ([L100](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md#L100)). | GDS connectivity needs a switch or aggregator (Sabre SynXis / Pegasus / similar), which contradicts "zero-middleman". | Either drop GDS from Alpha/Beta scope or declare it an explicit intermediated exception. |
| **A-21** | 🟠 | **Regulated medical congress routing** (the Outline Dept 04 scope mentions TİTCK). | The PMS-08 sponsor/companion template does not enforce TİTCK rules: no companion costs on the sponsor, no leisure/spa on the sponsor, and sponsored nights limited to the event window ◯ (verify the exact ± day allowance). | Add a `regulated_sponsor` flag that restricts routable transaction codes and dates to the sponsor window, plus a compliance export. |
| **A-22** | 🟡 | **Occupancy changes after a staggered-sharer departure** (single supplement from Day 4). | This changes the TO-expected amount. | Re-run *Fiyat Kontrol* on every occupancy change and route the delta to PMS-14-INB. |
| **A-23** | 🟡 | **A child turns 216 months (adult) mid-stay**, or a child moves Kids Club tier. | Pricing, KBS (minor vs. adult), and GX-03 waiver status change. | Recompute per night for pricing, and per event (activity date) for waivers and tiers. |

### 3.2 Cluster 3B — *Devremülk*, Rental Pool & 634 KMK HOA

| ID | Sev | Edge case / legal nuance | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **B-01** | 🔴 | **Minimum period length.** KMK Art. 59: a deeded *devre mülk* period must be **≥ 15 days** ✔. | TS-01 sells `1/52` weekly deeded shares and "48–50 weekly periods" ([3B L18](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L18), L45). The Fri/Sat/Sun "Friday-to-Friday" changeover implies 7-night deeds. | Add `legal_regime ∈ {KMK_DEED, TKHK_RIGHT_TO_USE}` on every product. Under `KMK_DEED`, enforce `period_nights ≥ 15` at TS-01 save. Weekly or 3N+4N patterns are allowed only as **usage elections** within a ≥15-day deed (TS-06) or for TKHK club products. Recompute the 53rd-week and leap-drift logic for 15-day periods. |
| **B-02** | 🔴 | **The cayma period extends** to **1 year after the 14 days** if the pre-information form, the contract copy, or the withdrawal form was not delivered. When cured, a fresh 14 days start ✔. Pre-information must be given **at least one day before** the contract ✔ (3B L30 is correct). | TS-04 hard-codes `T_sign + 14d` and unlocks at Day 15 `00:00:01` ([L31](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L31), L76). | Compute `cayma_end` dynamically from **document-delivery evidence events** (`PREINFO_DELIVERED_AT`, `CONTRACT_COPY_DELIVERED_AT`, `WITHDRAWAL_FORM_DELIVERED_AT`). The Day-15 gate stays locked if any artefact is missing. Show the countdown per artefact. |
| **B-03** | 🔴 | **The withdrawal notice is sent on Day 14 but arrives on Day 16**, after TS-05 unlocked, the down payment was taken, and notes were signed. | There is no reversal path. Under Turkish consumer law the timely **dispatch** generally counts ◐. | Add a `CAYMA_AFTER_UNLOCK` workflow: refund within the statutory period, void and physically return the *senetler* (custody state `RETURNED_TO_BUYER`), cancel commissions, release the TS-01 share, and produce a Logo reversal voucher. Record evidence of the dispatch channel (KEP, notary, registered mail, e-mail). |
| **B-04** | 🟠 | **Any money received during the cooling-off period must be returned immediately** ✔. Covers the "unsolicited early wire" case. | TS-04 says "return or escrow-hold per counsel" (L75). Escrow-holding is risky. | Default to an automatic refund task with an SLA. Escrow only with an explicit counsel override recorded in EXEC-05. |
| **B-05** | 🔴 | **Pre-paid devre tatil sales are banned for projects without a building permit** (post-2022 rule) ✔. | No project or permit attribute in TS-01 or TS-03. | Add `construction_permit_status` and `iskan_status` per block. TS-03 blocks sales or changes the instrument when no permit exists. |
| **B-06** | 🔴 | **Nama-yazılı custody semantics.** Nama-yazılı notes are not transferred by ordinary endorsement (*ciro*). Transfer and collection mechanics differ (assignment/*temlik*, collection mandate) ◐. | The state `ENDORSED_TO_BANK_COLLECTION (Tahsilata Verildi)` ([L92](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3B_TIMESHARE_DEVREMULK_HOA.md#L92)) implies *ciro*. The *senet* cites the wrong article (C-08). | Rename the state to `DEPOSITED_FOR_COLLECTION` and have counsel confirm the bank collection instrument. The printed legal basis must be **TKHK Art. 4(5)**. |
| **B-07** | 🔴 | **Acceleration (muacceliyet) — TKHK Art. 19** ✔. The whole remaining debt can be demanded only if the seller has fully performed, the consumer has defaulted on **≥ 2 consecutive installments totalling ≥ 10% of the remaining debt** (or one installment ≥ 25%), and a **≥ 30-day written warning** has been given. | `OVERDUE_LEGAL_FOLLOWUP` is a single terminal state. | Add a sub-state machine: `OVERDUE → ACCELERATION_ELIGIBLE (computed) → WARNING_SENT (T+30) → ACCELERATED → LEGAL`. Block acceleration until the computed conditions are met. Add an **early-payment rebate** calculator if installments carry a maturity premium (*vade farkı*). |
| **B-08** | 🟠 | **Early, partial, or over-payment when a note is at the bank** (TS-05 bank recall). | Only the full early-wire case is handled. | Allocate payments per installment. For partial payments, the default is to recall the note and collect the balance by wire. Whether a replacement nama-yazılı note may be issued is a counsel decision. Overpayments go to a refundable credit, never a silent offset. |
| **B-09** | 🔴 | **FX-denominated contracts between residents** are restricted (Decree 32 / TPKK framework, 2018) ◐. This covers real-estate sales, leases, and many service contracts between Turkish residents. | TS-03 pricing, TS-08B *Aidat*, FIN-17 leases, and PMS-14A "EUR/USD/GBP/TRY" tariffs for **domestic** TOs have no residency guard. | Add `counterparty_residency` on contracts. Block FX denomination for resident–resident instruments unless an exception rule from the registry applies. |
| **B-10** | 🟠 | **Rental-pool consignment race.** The owner revokes a consignment or switches to "Confirm My Stay" in APP-04 while an OTA sells the same nights. | No consignment lock or irrevocability rule. | Add a `consignment_lock_date` (e.g., T-60). Sold nights are irrevocable. A revocation after sales leaves only the unsold remainder. Split-week releases go through the R-01/R-02 feasibility check. |
| **B-11** | 🟠 | **Owner stays and *Misafir Kullandırım* guests still need KBS**, the guest identity, and fraud control (an authorization QR resold on social media). | TS-06 creates `OWNER_GUEST` reservations but does not state the KBS or identity binding. | Bind the voucher to a named TCKN/passport, make it single-use with a transfer limit, require ID at check-in, and send per-person KBS. Check KV on any check-in fee (it is accommodation-related). |
| **B-12** | 🔴 | **Rental Pool tax and regulatory branch** (L132-134). | It has no per-payee withholding detail (Step-1 **B-10**). The GVK 94 rent stopaj rate is not effective-dated. The structure decision (rent vs. agency/commission vs. revenue share) drives KDV and KV. Short-term-rental law (Law 7464, 2024) applicability is not checked ◯. | Store per-payee `TCKN`, gross, stopaj, and net, for the Logo muhtasar. Add a YMM-approved `pool_structure` parameter that drives the tax lines. Confirm with counsel whether units under the resort's tourism operating certificate are exempt from the 7464 permit. |
| **B-13** | 🔴 | **Cross-entity *Aidat Mahsup*.** The OpCo owes the owner a payout, while the owner owes the **HOA** (a different legal person or ledger) *Aidat*. A statutory set-off (*takas*) needs mutual debts between the **same** parties ◐. | TS-10 "automatically offsets" HOA debt against the OpCo payout (L129-131). | Capture a signed **tri-party mandate / assignment** at consignment (APP-04 digital signature). With the mandate, TS-10 pays the HOA on the owner's behalf. Without it, the offset is limited to OpCo-owned receivables (e.g., utilities billed by the OpCo). |
| **B-14** | 🟠 | **KMK Art. 20 delay compensation is 5% per month** ◐. | The "strictly capped by principal balance" cap (L120) is not in the statute as far as the reviewer knows. Compounding is not specified. | Simple (non-compounding) monthly delay compensation, rate from the registry, and remove the invented cap unless counsel supplies a basis. |
| **B-15** | 🟠 | **KMK quorum, proxy, and representation semantics.** The proxy cap counts **owners represented** (2 owners; in large sites, 5%), and the threshold is "40" ◯ (the boundary wording, *kırk ve daha az* vs. *kırktan fazla*, must be verified). Art. 30 allows a **second meeting** with a different quorum. How devre mülk co-owners of one independent unit are represented and vote must be confirmed ◯. | TS-12 implements only the first-meeting dual quorum and caps "votes" (L148-150). | Encode the rules as parameterised predicates with counsel-signed text. Model the voting unit as `(bağımsız_bölüm, period_share)` with a configurable aggregation rule. Add the second-meeting workflow. |
| **B-16** | 🟠 | **İşletme projesi finality (KMK Art. 37).** An operating budget becomes final if no owner objects within **7 days** of notification, which makes it enforceable ◐. | TS-08A only "tracks notifications". | Track `NOTIFIED_AT` per owner → `OBJECTION_WINDOW` → `FINAL (kesinleşmiş)`. TS-08B enforcement actions require `FINAL`. |
| **B-17** | 🟡 | **Statutory lien on unpaid *Aidat*** (KMK, *kanuni ipotek*) ◐. | TS-11 Gate 3 covers the *Borcu Yoktur* clearance (good). | Add a lien-registration status per unit/share and a link to legal follow-up. |
| **B-18** | 🟠 | **Fractional conservation uses decimals** (Σ share ≤ 1.0000). | Floating-point drift with 1/26, 1/24, or custom fractions. | Store shares as an **integer numerator over a fixed denominator** per unit (e.g., 24 or 52 units). Enforce with a DB check constraint. |
| **B-19** | 🟠 | **ClubPoints top-ups, exchange (RCI/II), and secondary resale brokerage (TS-11)** may fall under the Devre Tatil Yönetmeliği (long-term holiday / resale / exchange) ◯. Withdrawal rights and advance-payment bans may then apply. | They are treated as plain transactions. | Have counsel classify each instrument. Make the classification drive cooling-off and advance-payment guards through the same Tier-2 engine. |
| **B-20** | 🟠 | **Deed sale taxes.** KDV on the deed sale (housing rate by net area/value vs. general rate) and *tapu harcı* ◐. | TS-03 pricing has no tax engine. | Add tax lines in TS-03 driven by unit attributes (net m², arsa payı value) from the registry. |
| **B-21** | 🟡 | **The 15-minute TS-02 hold vs. existing hotel bookings** on the same unit-period this year (developer inventory currently rented). | It is unclear when the buyer can first use the unit. | Add a `first_usage_year` rule and show encumbered current-year nights on TS-01. |
| **B-22** | 🟡 | **The Bakım Haftası is generated after OTA bookings exist** (calendar regeneration). | The OOO block may collide with sold rental-pool nights. | Calendar generation runs a conflict check and leaves the maintenance week unconfirmed until it is resolved. |

### 3.3 Cluster 3C — F&B POS, Kitchen KDS, Culinary, WMS

| ID | Sev | Edge case / race | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **C-01** | 🔴 | **Wristband wallet fiscal point.** Is a fiscal document issued at **top-up** or at **each spend**? Spend can happen at outlets owned by **another VKN** (clinic, tenant Model A). Unrefunded balances (breakage) also need handling. | Not defined. There is a risk of double fiscalisation (an ÖKC receipt at top-up plus another at spend) or none at all. | Top-up = **liability** (`340/380`-style stored value) with a non-fiscal receipt or a YMM-approved document. Spend = fiscal sale by the **outlet's VKN**, with an inter-company transfer of the liability. Refund at exit reverses the liability. Breakage recognition date and its KDV treatment come from the registry. The same model serves MKT-03 gift cards. |
| **C-02** | 🔴 | **Double spend in the offline wallet and on spending caps.** Handheld POS devices queue offline (IndexedDB). Two outlets tap the same child band at the same time. A parent freezes a lost band in APP-03 while handhelds are offline. | Server-authoritative balances cannot be checked offline, and card-authoritative balances need a shadow ledger. | Pick one model. (a) Edge-authoritative with an **offline floor limit** per tap and a hot-list push. (b) DESFire value-file with transaction MAC plus server shadow reconciliation. Atomic cap reservation on the Edge. Liability cut-off = freeze timestamp. |
| **C-03** | 🟠 | **e-Adisyon scope.** e-Adisyon is **not universal**. It applies by GİB notification or schedule to table-service businesses, and adisyon software must pair with the YN ÖKC over **GMP-3** ✔. | FNB-01 "triggers e-Adisyon where applicable" with no rule source. | Add `e_adisyon_obligated` per outlet VKN (effective-dated). Track **GMP-3 pairing per terminal and its certification lead time** in the integration catalog. Each e-Adisyon must reference its closing document (ÖKC receipt or e-Arşiv ETTN). |
| **C-04** | 🟠 | **Fiscal treatment of room-charged and AI checks.** Room-charged checks get no ÖKC receipt (invoiced at checkout). AI zero-priced checks have no sale. A cash or card payer at the same table creates a mixed tender. | Tender-to-document mapping is not specified. | Add a matrix: tender type → document (ÖKC receipt / e-Arşiv / folio posting / none). Split checks may produce mixed documents. Use ÖKC "information slip" rules when an invoice replaces the receipt ◐. |
| **C-05** | 🟠 | **Post-fire void after the receipt is fiscalised.** ÖKC receipts can only be cancelled under device rules (typically within the same open receipt). | The void flow assumes the bill can always be zeroed. | Post-fiscal voids become **returns** (a return document / gider pusulası per YMM) and are never deletions. The KDS waste depletion is unchanged. |
| **C-06** | 🟠 | **Free promotional services** (OPC tour gifts TS-13, *Müdüriyet İkram*) may be **KDV-taxable as free supplies at fair value**, and may be non-deductible ◯. | Only cost-center chargebacks are specified. | A YMM row decides the KDV on free supplies and the deductibility per *ikram* type. FNB-12 produces the tax lines as well as the cost chargeback. |
| **C-07** | 🟠 | **Allergen integrity at the SKU-lot level.** A chef substitutes a supplier product with a different allergen profile. "May contain" traces. Buffet cross-contact. | Allergens are tagged on raw ingredients in WMS-11 (the master record), not on supplier SKUs or lots. | Add allergen flags at **vendor SKU** level. A supplier or lot change triggers BOM re-certification by the Dietitian (WMS-07). Add a "may contain" flag. A severe-allergy KDS ticket shows the lot-level declaration. |
| **C-08** | 🟠 | **The retail alcohol hours ban (22:00–06:00) and under-18 ban** apply to minimarket retail sales ◐ (the Law 4250 framework). Tobacco has an under-18 ban. | FNB-03 has no time-of-day or age guard. | Add a Tier-2 statutory guard on PLU class `ALCOHOL_RETAIL` / `TOBACCO`: a time window plus age verification from the wristband DOB. Check the TAPDK sales certificate per outlet. |
| **C-09** | 🟡 | **Weighed barcode prefixes** "20–29" are hard-coded. Turkish scale vendors use varied layouts (prefix, PLU length, weight vs. price). | Brittle parsing. | Configure the layout per scale profile (prefix, item digits, value type, decimals). |
| **C-10** | 🟠 | **e-İrsaliye receipt response.** The buyer's receipt advice (*e-İrsaliye Yanıtı*) carries accepted and rejected quantities ◐. | WMS-02/03 ends at Red or e-İade. | WMS-02 blind-count results generate the **e-İrsaliye Yanıtı**. Rejections create the RTV link automatically. |
| **C-11** | 🟡 | **Price-difference handling.** The buyer can Red a commercial e-Fatura within 8 days ✔. Price corrections after acceptance follow specific document practices (return invoice vs. price-difference invoice) ◐. | "Fiyat Farkı / İade e-Faturası" is a single 1-click option. | Make the decision tree YMM-defined. Block "Red" after 8 days or on Temel scenarios. |
| **C-12** | 🟡 | **Tips paid by card** pass through the hotel's acquiring. | Tips risk being fiscalised as sales, or misclassified in Logo. | Add tender line `TIP_LIABILITY` (no KDV, not revenue) that flows to the HR-07 pool. The payroll tax treatment is defined in Logo (F-12). |
| **C-13** | 🟡 | **À-la-carte quota race.** An APP-05 booking and a podium walk-in both consume the "1 free visit per 7 nights" quota. Family-level vs. room-level quota. | No atomic quota ledger. | Add an `entitlement_ledger` with atomic decrement, keyed per stay or per person as configured. |
| **C-14** | 🟡 | **AvT period close vs. late receipts/transfers** dated in the prior month after the count. | Variance spikes. | Add a period-lock with a cutoff timestamp. Late documents post to the next period with an adjustment line. |

### 3.4 Cluster 3D — Thermal Spa, *Aile Banyoları*, Medical/FTR, Recreation

| ID | Sev | Edge case / legal nuance | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **D-01** | 🔴 | **KDVK 13/l conditions** ✔. The patient must be a **non-citizen** foreign national who is **not resident in Turkey** (in Turkey **< 6 months**, shown by the entry stamp). The services are preventive, diagnostic, curative, or rehabilitation, **rendered exclusively within** the licensed health facility. **Purely aesthetic** procedures are excluded. The invoice must carry the patient's name, nationality, and passport number, plus the exemption basis. | SPA-04 blocks only "dual-citizens residing in Turkey" ([3D L118](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md#L118)). **Any TR citizen is excluded**, regardless of residence. The 6-month test is missing. The location-of-service test is missing, although the 4D solver can place FTR sessions in hotel spa cabins. "GİB Exemption Code 3065-13/l" is not the GİB code format. | Add 5 → 8 gate checks: `citizenship ≠ TR`, `days_in_turkey < 180` (entry date), `resource.licensed_health_premises = TRUE` for every session, `service_class ≠ AESTHETIC`, and required invoice fields. Map to the **official numeric exemption code** from the current GİB code list, stored in the registry. Holders of a YKN (foreign resident ID) are blocked automatically. |
| **D-02** | 🟠 | **Konaklama Vergisi on "Thermal Cure Packages".** KV applies to services *sold together with the stay* within the facility (food, activity, pool, thermal, spa) ✔. | If the hotel sells a cure package containing clinical services, those may enter the KV base and break the 13/l unbundling. | Clinical items must be **sold by the clinic VKN on its own document**, even when marketed as one package. PMS-12-PKG forbids clinical components inside hotel packages. |
| **D-03** | 🟠 | **Thermal water supply as a constrained resource.** 15–50+ *Aile Banyoları* drain and refill at the same time. Well yield (m³/h), hot-water storage, and drain capacity are finite. The T-10 "paid 30-min extension" (L49) consumes the buffer. | The 4D solver ignores the shared supply. Refill times are assumed constant. | Add a **5th dimension**: `shared_utility_capacity` (concurrent refills ≤ *k*; refill duration = volume / available flow). An extension is allowed only if the next slot, the refill buffer, and the supply window all remain feasible. |
| **D-04** | 🟠 | ***Aile Banyosu* safety.** High-heat basins, cardiac risk, children, and alcohol. | No max session/temperature rule, no in-suite emergency call, no occupancy/child-alone rule. CCTV is (correctly) impossible inside suites. | Add a configurable maximum session duration per water temperature, a mandatory emergency pull-cord check in the attendant checklist, a T+X no-response escalation to MED-01, and a minor-accompaniment rule. |
| **D-05** | 🟡 | **KBS for walk-in *Aile Banyosu* couples** (3D L48). | KBS covers accommodation. A day-use private bath is not overnight. The ID check is a local police practice, not KBS ◐. | Rename the step to "Walk-in ID verification (local policy)". Do not send KBS payloads for non-accommodation use. Minimise the ID image retention. |
| **D-06** | 🔴 | **Turnstile life-safety fail-safe.** GX-04 locks turnstiles in `TRANSITION_SWEEP_LOCKED`, and SPA-02 thermal flags can block entry. | Egress must **never** be blocked. Fire alarm or SEC-05 activation must drive every turnstile to **fail-open egress**. A sweep that is never confirmed (staff shortage) locks a zone indefinitely. | Add hardware and software interlocks: `FIRE_ALARM → ALL_EGRESS_OPEN`. Add a sweep-timeout escalation to the Spa Supervisor. Limit remote override to the egress direction plus CCTV-free verification by a same-gender attendant. |
| **D-07** | 🟠 | **Gender-zone exceptions.** Young children accompanying a parent of the opposite gender (e.g., boys under *N* years in the women's zone), carers for disabled guests, and staff of the opposite gender in technical emergencies. | The state machine is binary. | Add `zone_access_rule(gender, age_months_max, accompanied_by)` plus emergency-staff override logging. |
| **D-08** | 🟠 | **Health flag at turnstiles** (SPA-02 L106). It exposes special-category data to lifeguards and turnstiles. | KVKK minimisation. | Show a generic `MEDICAL_HOLD` (no diagnosis) and take explicit consent at intake (SPA-12). Restrict physician-level details to the clinic/HBYS. |
| **D-09** | 🟡 | **Therapist reflow** after a sick call or late arrival. Couples need the same start time. Package allowances are date-bound. | No re-optimisation flow. | Add a "reflow" command: re-solve the affected bookings by priority (in-house package > paid > comp), notify guests, and keep the allowance. |
| **D-10** | 🟠 | **Pool/thermal water regime.** Natural thermal mineral water is often **not chlorinated**. Chlorine/pH regimes apply to conventional pools, and thermal basins need microbiological and temperature regimes ◐ (Ministry pool health rules; spa/kaplıca regulations). | SPA-08 logs "Free Cl, pH" for every basin. | Use a test template per `basin_type ∈ {CHLORINATED_POOL, THERMAL_FLOW_THROUGH, THERMAL_RECIRCULATING, CHILD_SPLASH}` with the parameter sets and frequencies from the registry. |
| **D-11** | 🟠 | **Kids Club custody edge cases.** Court-ordered custody restrictions (*velayet*). Evacuation: custody transfers at assembly points while offline. A child ages out of a tier mid-stay. Photo consent for child and guardian images. | The guardian gallery is a policy toggle only. | Add a `custody_restriction` with a document upload (legal restriction, Tier-2). Log custody handover in an **offline-first** way in SEC-05 mode. Re-evaluate tier per day. Capture photo consent under KVKK. |
| **D-12** | 🟡 | **The GX-03 risk form is not a liability waiver.** Exclusion of liability for gross negligence is void under TBK Art. 115 ◐. | The UI copy may imply a "waiver". | Label it "Risk Acknowledgement & Consent". Link it to insurance (SEC-01) and to the instructor certification check (HR-05). |
| **D-13** | 🟠 | **Excursions and transfers.** Operating tours *directly* generally needs a **travel agency licence** (Law 1618 / TÜRSAB) ◐. Charging guests for transfers with the resort's own vehicles may need a road-transport authorization ◯. | GX-07 "operated either directly or via licensed TÜRSAB partner". GX-11 posts transfer charges to the folio. | Add `operating_model ∈ {LICENSED_AGENCY_PARTNER, OWN_AGENCY_LICENCE}` with a mandatory licence-number field. `OWN_AGENCY_LICENCE` is selectable only when a valid licence number is on file. Offer paid transfers only under a valid authorization reference. |
| **D-14** | 🟡 | **SPA-11 memberships are consumer subscriptions.** Consumer subscription rules (termination rights, renewal notices) may apply ◯. | The freeze is covered, but termination/renewal is not. | Add consumer-subscription templates and renewal notices via the İYS-exempt transactional channel. |
| **D-15** | 🟡 | **ATV rentals** (GX-09): driving-licence and road-use rules; minors. | Only the waiver is checked. | Add `licence_required` per gear class and an age-minimum predicate. |

### 3.5 Cluster 3E — Housekeeping, CMMS, Utilities, Security, Infirmary

| ID | Sev | Edge case / legal nuance | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **E-01** | 🔴 | **The post-repair state bug** (C-12). | — | Use state-aware transitions. |
| **E-02** | 🔴 | **Offline locks and instant revocation.** SEC-04 promises "the second HR triggers an exit … revokes door, turnstile and POS credentials campus-wide" (3E L156). APP-03 freezes a lost band. PMS-07 activates doors remotely. | With data-on-card offline locks, revocation spreads only through **updaters or online locks** (blacklists propagate on the next updater tap or card exchange). | Make the hardware choice an explicit Step-4 dependency: **online or updater-network locks are required** for these promises. Otherwise publish the realistic propagation latency and use short credential validity (e.g., daily expiry for staff badges). |
| **E-03** | 🟠 | **Legionella regime vs. thermal loops.** Thermal water circuits often run at 35–45 °C, inside the Legionella growth band, and cannot simply be heated to 60 °C. | OPS-05-LEG applies domestic hot-water rules (≥55/60 °C) uniformly. | Use a regime per loop type (domestic hot water, cold water, thermal, cooling tower) with the matching control strategy (flushing, disinfection, sampling frequency) from the registry. Lab results gate basin reopening. |
| **E-04** | 🟠 | **Utility re-billing legality.** Re-selling electricity with a markup (the "common-area loss multiplier", 3B L162) to **commercial tenants** may amount to unlicensed electricity sale ◯ (EPDK). **Central-heating cost allocation** in multi-unit buildings follows a specific allocation regulation (common share vs. metered share) ◯. | TS-09 multiplies Δindex × tariff × loss factor. | Model utility charges as **cost reflection** (*gider yansıtma*) at cost, with documented allocation keys. Use a heating allocation formula configurable to the regulation. Have counsel confirm before tenant (FIN-17 Model C) billing. |
| **E-05** | 🟠 | **EV charging fees** (OPS-03B "posts charging kWh / session fees to the folio"). Paid EV charging services are licence-regulated ◯ (EPDK charging-service regulation). | It is treated as a plain folio charge. | Operate under a licensed charging network operator, or offer it complimentary or as a flat "parking + charging" service per counsel. Make it a registry flag. |
| **E-06** | 🟠 | **Effort-credit caps vs. labour law.** The HK credit target (14 cr) does not consider daily working-hour caps or *denkleştirme* balances (HR-01). | Dispatch can schedule an attendant past their legal hours on a wave day. | OPS-01 reads the HR-01 remaining legal hours per attendant as a hard constraint. |
| **E-07** | 🟠 | **Muster freshness and reconciliation.** The 15-minute pack can be stale (moves, check-ins). Kids custody transfers happen at assembly points. After an earthquake, re-entry is needed. | No reconciliation loop or re-entry gate. | Use live-first with pack fallback, plus an "unaccounted delta" view. Add a **building re-entry clearance** state (structural check) before guests return. Log custody handovers. |
| **E-08** | 🟠 | **Outbreak notification.** A GI cluster (MED-01) may require notification to the **provincial health directorate** ◐. Infirmary records are health data. | Internal alert only. | Add a notification task with a template. Segregate MED-01 storage (KVKK special category; access by medical role only). |
| **E-09** | 🟡 | **PTW/subcontractor checks** verify "valid SGK & İSG certificates". | The SGK status of subcontractor staff is the subcontractor's duty. The hotel's joint liability as principal employer (*asıl işveren*) still needs evidence retention. | Store evidence snapshots per entry (SGK hizmet dökümü or e-Bildirge proof) with an expiry. |
| **E-10** | 🟡 | **Gate visitor ID scans and ANPR.** | Retention exists. The legal-basis text and the purpose separation (security vs. marketing) are missing. | Set a purpose tag per capture. ANPR data must never feed MKT segmentation. |
| **E-11** | 🟡 | **Safe-deposit liability.** Innkeeper liability for guest valuables is limited unless items are deposited ◐ (TBK innkeeper provisions). | SEC-06 has a custody register but no liability notice. | Add a liability notice on the reg card (PMS-16) and a deposit receipt template. |

### 3.6 Cluster 3F — Executive Governance, Finance / Logo, HR, Digital Channels

| ID | Sev | Edge case / legal nuance | Gap in spec | Recommendation |
| :--- | :---: | :--- | :--- | :--- |
| **F-01** | 🔴 | **Logo push idempotency.** A REST call times out after Logo committed the voucher, and the retry creates a duplicate. Logo's REST surface has no idempotency-key header to rely on ◐. | Step 2 says "idempotent retry queues" but gives no mechanism. | Write a deterministic **external reference** into a Logo document field (document number / special code / GUID field, chosen per object type in the adapter). **Query-before-retry** on that reference. Outbox state machine: `PENDING → SENT → CONFIRMED / AMBIGUOUS → RECONCILED`. Run a nightly two-way count-and-sum reconciliation per voucher type. |
| **F-02** | 🔴 | **Logo period locks and e-Defter berat.** Once a month's e-Defter berat is generated and uploaded, prior-period entries cannot change ◐. | Reversal vouchers may target a closed period. | Pull `period_lock_status` per Logo company. Corrections for locked periods post to the **current open period** with a reference to the original. The reversal date policy comes from the registry. |
| **F-03** | 🔴 | ***Kur Farkı* KDV rate.** FX-difference invoices carry KDV at the **rate of the underlying supply** ◐ (accommodation 10%; mixed invoices split pro-rata). | FIN-05 hard-codes 20% (`Δ − Δ/1.20`, [3F L153](file:///Users/yigithurulas/Desktop/panoptes-hotel/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md#L153)). | Allocate Δ by the original invoice's tax-rate mix. Add a registry rule for KV on FX differences (◯ verify). Avoid **double recognition** with Logo month-end FX revaluation of the 120 balances: decide which system books unrealised vs. realised differences. |
| **F-04** | 🔴 | **VUK 231/5 seven-day invoicing.** The invoice must be issued within 7 days of service completion ◐. | FIN-05 groups "10–200 checked-out stays for the same agency/period" (L149). Monthly batches breach the rule for early-month checkouts. | Batch cadence ≤ 7 days from each stay's checkout (or invoice per stay). The system blocks adding a stay older than 7 days to a draft batch without a YMM override. Use the FX rate per invoice date. |
| **F-05** | 🔴 | **Numbering and ETTN semantics.** The ETTN is a **UUID generated by the issuer or integrator**. What needs connectivity is integrator signing and transmission, plus allocation of a **gapless, series-sequenced invoice number** ◐. | Step 2 L21: "formalizing ETTN upon reconnection". There is no series registry. Cloud, Edge (offline), and Logo (overhead sales) can collide in one VKN's numbering. | Add a **Fiscal Series Registry**: `(vkn, doc_type, series_prefix, issuing_system, year) → next_seq`. Give the Edge its **own prefix** with pre-reserved blocks. Logo gets a distinct prefix. Draft folios at checkout during an outage are pro-formas; the legal invoice follows within the statutory window. |
| **F-06** | 🟠 | **The e-Arşiv cancellation window is wrong in PMS-05-HIST.** Current practice allows cancellation within a short window (reported as **8 days** in recent guidance; some sources still say 7) ✔, not "same-day" only. Commercial e-Fatura objection/Red is within **8 days** (TTK 21/2) ✔. | 3A L256-258 hard-codes "same-day". | Use an effective-dated `cancel_window_days` per doc type and scenario. Show the remaining window in the UI. The *Gider Pusulası* path stays as the post-window B2C instrument, if the YMM approves. |
| **F-07** | 🟠 | **Internet-sales e-Arşiv fields.** IBE, Pay-by-Link, and app payments require the e-Arşiv "internet sale" flags and fields (payment method, date, platform) ◐. | Not mentioned. | Add a flag on the payment channel that propagates to the invoice builder. |
| **F-08** | 🔴 | **Foreign OTA and bedbank commissions.** Commission invoices from foreign entities (Booking.com B.V., Expedia, Airbnb Ireland, Hotelbeds) are services received from abroad, so **reverse-charge KDV** (declared on the No. 2 KDV return) applies ◐. | There is no OTA payout/commission screen at all (§1.3). | Add `FIN-12B` for OTA payout and commission reconciliation that generates the reverse-charge tax lines for Logo. |
| **F-09** | 🟠 | **B2C summary vouchers and e-Defter evidence.** e-Defter journal lines carry document references. YMMs differ on how daily B2C revenue summaries should reference the underlying e-Arşiv/ÖKC documents ◯. | "Muhtelif Müşteriler" consolidation is right, but the evidence model is unspecified. | Summary voucher per `(business_date, seller_vkn, revenue_type, kdv_rate)` with an attached e-Arşiv/ÖKC/Z list. Have the YMM sign off on the document-reference convention. |
| **F-10** | 🔴 | **Salary PII contradiction** (C-11). | — | Logo pushes a per-employee `advance_ceiling`. Panoptes stores no salary. |
| **F-11** | 🔴 | ***Denkleştirme* and working-time guards.** Tourism balancing is **4 months by default and up to 6 months only via a collective agreement (TİS)** ◐. The rules also include a daily working cap of **11 h**, an annual overtime cap of **270 h**, and night work ≤ 7.5 h with the tourism exception requiring **written employee consent** ◐. Staff **under 18** (tourism-school interns) cannot work at night and have stricter daily limits and leave entitlements ◐. Minimum annual leave rules differ for ≤ 18 and ≥ 50 years old ◐. | HR-01 has a "configurable 4-to-6 month window" and a "7.5h night (omnibus exception toggle)". Under-18 and age-based leave rules are absent. | Add `tis_in_force` and `tis_balancing_months`. Add hard guards for the 11 h/day and 270 h/year caps. Store the night-work consent document. Add an `is_minor` roster guard. Add age-based leave accrual in HR-11. |
| **F-12** | 🟠 | **Tips and service charges.** Employer-collected and distributed tips are generally treated as **wage income subject to withholding and SGK** in current practice ✔ (no special exemption found in Law 7491). The area is contested and changes often. A *yüzde usulü* service charge (Labour Law Art. 51) must be distributed in full. | HR-07 presumes that Panoptes decides `GROSS` vs. `NET_TO_GROSS` ("credit-card tips distributed under statutory service/tip rules"). | Panoptes emits **earning codes** only (`TIP_POOL`, `SERVICE_CHARGE_ART51`, `COMMISSION`, `INCENTIVE_NET_PROMISE`). Logo Bordro owns the tax and SGK treatment, mapped by an effective-dated table. Add a `service_charge_full_distribution` invariant (Σ distributed = Σ collected per period). |
| **F-13** | 🟠 | **Biometric PDKS.** Fingerprint or face punches are **special-category biometric data**. KVKK Board practice expects explicit consent and a **non-biometric alternative** ◐. | HR-02 uses "biometric/MIFARE" by default. | Make MIFARE the default. Biometric is opt-in with consent capture and an alternative path. |
| **F-14** | 🟠 | **SGK gate bypass.** SLS-02 casual banquet staff "syncs to HR-02". The HR-09 SGK *İşe Giriş* gate guards HR-01 only. | Casuals can work without the entry declaration. | Apply the gate to **every** labour-assignment path (HR-01, SLS-02, SPA-10, GX-05 animator rosters). Make it a Tier-2 statutory guard. |
| **F-15** | 🟡 | ***İbraname* timing.** A release (*ibraname*) is valid only if signed **≥ 1 month after** contract termination, with payment through a bank ◐ (TBK 420). | HR-08 hands off "*İbraname* calculation" at exit. | HR-08 sends the final data only. The ibraname workflow lives in Logo/HR with a date guard. |
| **F-16** | 🟠 | **İYS coverage beyond MKT-01.** MKT-04 pre-arrival upsells, GX-13 birthday offers, and GX-10 messages that contain offers are **commercial electronic messages** that need İYS consent ◐. Purely transactional messages (booking confirmation, room-ready) are exempt. | Only MKT-01 has the İYS pre-send filter. | Route **all outbound messaging through one gateway** that classifies `TRANSACTIONAL / COMMERCIAL` and enforces İYS on commercial messages. |
| **F-17** | 🔴 | **KVKK cross-border transfers and special-category data.** Hosting location (Cloud region), the EXEC-02 **AI Copilot** (LLM provider), and messaging vendors may move personal and **health** data abroad. KVKK Art. 6 and Art. 9 were amended by **Law 7499 (2024)** ◐: transfers abroad now rely on adequacy, appropriate safeguards (standard contracts notified to the Authority), or narrow exceptions. | No hosting decision. Allergy and medical flags propagate campus-wide. | Decide on a **TR-region primary hosting** (also eases VUK e-document archive expectations ◯). The AI Copilot gets aggregated, PII-free semantic queries only, or an on-shore model. Field-level classification `PII / SPECIAL_HEALTH / BIOMETRIC / CHILD` drives masking. |
| **F-18** | 🟠 | **Chargeback dossier includes the "Official KBS Police/Jandarma Confirmation"** (FIN-04). | KBS data is collected for law-enforcement purposes. Re-using it as bank evidence is a purpose-limitation problem under KVKK ◯. | Use the reg card, ID scan (with consent), key-read log, folio, and 3DS proof. Exclude KBS receipts unless counsel approves. |
| **F-19** | 🟠 | **FIN-17 Model C leases.** Rent increases for commercial leases are capped by the CPI 12-month average (TBK 344) ◐. FX-denominated leases between residents are restricted (B-09). Utility markup is a problem (E-04). | It indexes by "CPI/TÜFE" without the cap. | Use an indexation engine with a statutory cap and residency/currency guard. Utilities are billed as cost reflection. |
| **F-20** | 🟠 | **FIN-17 Model A** is collection on behalf of a tenant. | The hotel must not include tenant sales in its own invoice or KDV base. | The tenant's sale is documented under the tenant VKN. The folio shows a non-revenue "collected on behalf" line. Settle via 136/336 or a 3rd-party payable, with handling-fee invoices from the hotel to the tenant. |
| **F-21** | 🟠 | **EXEC-10 cutover continuity.** The e-Arşiv series/number continuity changes when the issuing software changes. Do the KBS facility credentials transfer to the new vendor? ElektraWeb's prior ÖKC receipts need to be offset (*mahsup*) on Panoptes invoices. | Brought-forward lines are covered. Document numbering and credentials are not. | Add cutover checklist items: series prefix switch date, integrator alias move, KBS facility code/credential re-binding (◯ verify with EGM/Jandarma procedures), and an ÖKC receipt reference import. |
| **F-22** | 🟡 | **DSAR anonymisation vs. immutable audit** (EXEC-05/11). | An append-only log retains PII. | **Crypto-shredding**: per-subject encryption keys for PII fields in events. The audit stores pseudonymous IDs. Statutory records (tax, KBS) stay under their own retention. |
| **F-23** | 🟡 | **5651 hotspot webhook** passes `Room + Birthdate/Passport` to a third-party appliance. | This is excessive identity disclosure. | Pass an opaque session token plus room. The appliance logs what 5651 requires, under its own role. |
| **F-24** | 🟡 | **WEB-01 split-stay suggestions** create two reservations. | Deposits, cancellation policy, and KBS work on two records, and price parity must be checked across them. | Model a **multi-leg itinerary** with a combined policy and one payment intent. |
| **F-25** | 🟡 | **MKT-03 gift cards** record "380 / 340" liabilities. | The expiry and breakage rules, and the consumer-law limits on expiry, are not specified ◯. | Use the same stored-value model as C-01. Expiry rules come from the registry. |

---

## 4. Turkish Legal / Tax / Logo / OTA / *Devremülk* Nuances — Consolidated Register

This section is a **seed list for the Step-4 Legal Parameter Registry**. Each row should become an effective-dated, versioned record with `legal_basis`, `value`, `valid_from/to`, `approved_by (Legal/YMM)`, and `evidence_url`. The `§` column points to the detailed finding above.

### 4.1 Tax & fiscal documents

| # | Topic | Spec today | Reality / risk | Registry rule | Conf. | § |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| T-01 | Konaklama Vergisi **rate** | 2% hard-coded | 2% statutory. **1% from 1 May to 31 Dec 2026** (Presidential Decision 11263). Watch for extension or reversion on 1 Jan 2027. | `KV_RATE` effective-dated. Test the tax point for straddling stays. | ✔ | C-09 |
| T-02 | Konaklama Vergisi **base** | Listed beside the room component | Base = **all services sold with the stay** within the facility (F&B, activities, pool, thermal, spa, AI), **excluding KDV**. It is shown separately on the invoice. Day-use, no-shows, and owner stays need explicit YMM rulings. | `KV_BASE_COMPONENTS`, `KV_APPLIES_TO {DAY_USE, NO_SHOW, OWNER_FEE}` | ✔ / ◯ | A-15, A-09 |
| T-03 | KDV package decomposition | Room 10, F&B 10, Spa 20 | An AI package needs an **alcohol 20%** bucket. Unbundling ratios must be YMM-approved and stable. | `PKG_TAX_SPLIT_SET` versioned | ◐ | A-15 |
| T-04 | *Kur Farkı* KDV | 20% fixed | Follows the **underlying supply's rate** (pro-rata for mixed invoices). | `FX_DIFF_TAX_RULE` | ◐ | F-03 |
| T-05 | 7-day invoicing (VUK 231/5) | Monthly batch agency invoices | The invoice is due ≤ 7 days after the service is completed. | `INVOICE_DEADLINE_DAYS = 7` with a batch guard | ◐ | F-04 |
| T-06 | e-Arşiv cancel window | "Same-day" | A short window (8 days per recent guidance; older sources say 7). E-Fatura Red/objection within 8 days. | `CANCEL_WINDOW_DAYS[doc_type, scenario]` | ✔ | F-06 |
| T-07 | ETTN and numbering | "ETTN formalized on reconnection" | The issuer generates the ETTN. A gapless series per VKN is the real constraint. | Fiscal Series Registry | ◐ | F-05 |
| T-08 | FX rate types and dates | "TCMB 15:30" | Separate rate types: invoice conversion, cash purchase (*Döviz Alım*), and month-end revaluation. A 15:30 publication applies to the next day's transactions in practice. | `FX_RATE_POLICY[txn_class] = (type, date_rule)` | ◐ | A-19 |
| T-09 | Foreign OTA commissions | Not modelled | **Reverse-charge KDV** on services from foreign OTAs and bedbanks. | `REVERSE_CHARGE_SUPPLIERS` | ◐ | F-08 |
| T-10 | Health tourism (KDVK 13/l) | 5-point gate | Non-citizen and not resident (< 6 months). Service **inside** the licensed facility. Not aesthetic. Invoice fields required. Use the official GİB exemption code. | `EXEMPTION_13L_PREDICATES`, `GIB_EXEMPTION_CODE` | ✔ | D-01 |
| T-11 | Free promotional supplies (OPC gifts, *ikram*) | Cost chargeback only | May be KDV-taxable at fair value and partially non-deductible. | `FREE_SUPPLY_TAX_RULE[ikram_type]` | ◯ | C-06 |
| T-12 | Stored value (wallet, gift cards) | Undefined fiscal point | Top-up = liability. Spend = fiscal sale by the outlet VKN. Breakage rule. | `STORED_VALUE_POLICY` | ◐ | C-01 |
| T-13 | YN ÖKC / GMP-3 / e-Adisyon | "where applicable" | GMP-3 pairing per terminal. e-Adisyon only when the VKN is obligated (GİB schedule or notification). | `E_ADISYON_OBLIGATED[vkn]`, `OKC_PAIRING[terminal]` | ✔ | C-03 |
| T-14 | Internet-sales e-Arşiv | Not modelled | Extra fields for online payments. | `INTERNET_SALE_FIELDS` | ◐ | F-07 |
| T-15 | Rental Pool withholding | "Stopaj vs. KDV invoice" | Per-payee withholding detail for the muhtasar. The structure (rent / agency / revenue share) drives the treatment. | `POOL_STRUCTURE`, `STOPAJ_RATE` per payee | ◐ | B-12 |
| T-16 | Deed sale taxes | Absent | KDV on the deed sale (housing rate bands) and *tapu harcı*. | `DEED_SALE_TAX_TABLE` | ◐ | B-20 |
| T-17 | TGA Turizm Payı | 0.075% of net revenue (FIN-03) | The rate and base must stay in the registry. The base covers all net sales of the certified facility. | `TGA_RATE`, `TGA_BASE` | ◐ | — |
| T-18 | KV "diplomatic/student" exemptions | Listed in FIN-03 | The statutory exemptions target specific facility types and diplomatic reciprocity. "Student" relates to dormitory-type facilities, not student guests. | `KV_EXEMPTIONS` (YMM-defined) | ◯ | — |
| T-19 | No-show / cancellation penalties | Auto-posted | The KDV rate and KV applicability need a YMM ruling. | `PENALTY_TAX_RULE` | ◯ | §1.3 |

### 4.2 *Devremülk* / consumer / condominium law

| # | Topic | Spec today | Reality | Registry rule | Conf. | § |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| L-D1 | Deeded minimum period | Weekly 1/52 | **≥ 15 days** (KMK Art. 59) | `KMK_MIN_PERIOD_DAYS = 15` | ✔ | B-01 |
| L-D2 | Cooling-off | 14 days fixed | 14 days. **+1 year** if pre-information, contract copy, or withdrawal form is missing; restarts on cure. Pre-information ≥ 1 day before signing. Any money received must be returned immediately. | `CAYMA_RULES` | ✔ | B-02/B-04 |
| L-D3 | Post-unlock withdrawal | Absent | Timely dispatch counts, so a reversal workflow is needed. | `CAYMA_DISPATCH_RULE` | ◐ | B-03 |
| L-D4 | Unpermitted projects | Absent | Pre-paid sales banned without a building permit (post-2022). | `PREPAID_SALE_REQUIRES_PERMIT` | ✔ | B-05 |
| L-D5 | Promissory notes | "TKHK Art. 18" | **Art. 4(5)**: nama-yazılı, one note per installment. Non-compliant notes are void for the consumer. | `NOTE_RULES`, legal basis text | ✔ | C-08 |
| L-D6 | Acceleration | Single overdue state | **Art. 19**: ≥ 2 consecutive installments ≥ 10% of the remaining debt (or one ≥ 25%), seller fully performed, **30-day** warning. | `ACCELERATION_PREDICATE` | ✔ | B-07 |
| L-D7 | FX denomination | Free | Resident–resident FX contracts restricted (Decree 32 framework). | `FX_CONTRACT_GUARD` | ◐ | B-09 |
| L-D8 | KMK delay compensation | 5%/month, "capped by principal" | 5%/month. The cap is not in the statute (verify). Simple interest. | `KMK_DELAY_RATE` | ◐ | B-14 |
| L-D9 | KMK quorum and proxies | 1st meeting only; caps on "votes" | The proxy cap counts owners represented. 40-unit boundary wording. Second meeting rules. Devremülk representation per unit. | `KMK_ASSEMBLY_RULESET` | ◯ | B-15 |
| L-D10 | İşletme projesi finality | Notification tracking | 7-day objection window → final/enforceable. | `ISLETME_PROJESI_OBJECTION_DAYS = 7` | ◐ | B-16 |
| L-D11 | Cross-entity *Mahsup* | Automatic | Requires a tri-party mandate (debts are not mutual). | `MAHSUP_REQUIRES_MANDATE` | ◐ | B-13 |
| L-D12 | Short-term rental law (7464) | Absent | Check the exemption for units under the tourism operating certificate. | `STR_PERMIT_REQUIRED[block]` | ◯ | B-12 |
| L-D13 | Points, resale, exchange | Plain transactions | May fall under the devre tatil regulation. | `INSTRUMENT_CLASSIFICATION` | ◯ | B-19 |

### 4.3 Operational statutes (KBS, KVKK, İYS, labour, licences)

| # | Topic | Spec today | Reality / risk | Recommendation | Conf. | § |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| L-01 | KBS during outages | Queue and replay | Reporting is expected promptly. Queueing during long outages is a compliance risk. | Secondary WAN plus a manual fallback runbook. | ◐ | R-06 |
| L-02 | KVKK hosting and cross-border (Law 7499 amendments) | Undecided | Transfers abroad need adequacy, safeguards, or an exception. Health and biometric data are special categories. | TR-region primary hosting; field classification; AI Copilot guardrails. | ◐ | F-17 |
| L-03 | KVKK biometric PDKS | Biometric default | Explicit consent plus a non-biometric alternative. | MIFARE default. | ◐ | F-13 |
| L-04 | İYS | MKT-01 only | All commercial messages (upsell, birthday offers). | Single messaging gateway. | ◐ | F-16 |
| L-05 | Labour (Law 4857 + working-time regulation) | Partial | 4 vs. 6 months (TİS), 11 h/day, 270 h/year, night consent, under-18 rules, age-based leave. | HR-01/HR-11 guards. | ◐ | F-11 |
| L-06 | Tips / service charge | Panoptes tags tax nature | Wage income in current practice. Art. 51 service charge distributed in full. | Earning codes only; Logo owns the tax. | ✔ / ◐ | F-12 |
| L-07 | *İbraname* | At exit | ≥ 1 month after termination; bank payment. | Date guard in Logo/HR. | ◐ | F-15 |
| L-08 | SGK İşe Giriş | HR-01 only | Every labour-assignment path. | Tier-2 guard on all rosters. | ◐ | F-14 |
| L-09 | Retail alcohol / tobacco | Absent | Hours ban 22:00–06:00 for retail; age bans. | FNB-03 statutory guard. | ◐ | C-08 |
| L-10 | Travel agency licence / transport authorization | "directly or via TÜRSAB" | Own tour operation needs a licence; paid transfers may need an authorization. | Licence fields gate GX-07/GX-11 sales. | ◐ / ◯ | D-13 |
| L-11 | EPDK (EV charging, utility resale) | Folio posting with markup | Licence-regulated; use cost reflection. | Registry flags. | ◯ | E-04/E-05 |
| L-12 | TİTCK-regulated congresses | Split template only | Sponsor limits (no companions, no leisure, date window). | `regulated_sponsor` routing guard. | ◯ | A-21 |
| L-13 | Distance sales (WEB-01 / PMS-15) | Absent | Pre-information and contract duties; accommodation exemption from withdrawal. | Templates plus acceptance logging. | ◐ | §1.3 |
| L-14 | Outbreak notification | Internal alert | Provincial health directorate notification may be required. | MED-01 notification task. | ◐ | E-08 |
| L-15 | Liability waivers | "Waiver" language | Gross-negligence exclusion is void (TBK 115). | "Risk Acknowledgement" wording. | ◐ | D-12 |

### 4.4 Logo REST API realities

1. **Pin the product line before Step 4** 🔴. Tiger 3 / Tiger 3 Enterprise, Tiger Wings, j-Platform, Netsis, and GO 3 differ in **REST availability, object coverage, and licensing** ◐. Payroll is the thinnest REST surface (Logo Bordro Plus vs. Tiger HR vs. j-HR). The "zero XML/Excel" promise for *Puantaj* import must be validated against Narven's **actual payroll product and version**, with Excel/XML templates kept as a sanctioned fallback.
2. **Licensing and sessions.** REST sessions typically consume Logo user licences and have limited throughput. **Summarise** B2C revenue (§3.6 F-09) instead of pushing each e-Arşiv as a Logo invoice record. Push 1:1 invoice records only for B2B, agency, and owner documents.
3. **Multi-firm mapping.** Each VKN maps to a Logo **firm (company) number and period**. The adapter keeps `vkn → (firm_no, period_no)` with fiscal-year rollover and period-lock status (F-02).
4. **Master-data codes.** Cari codes, GL accounts, cost centers, and (where used) item/service cards must be **Panoptes-owned masters mirrored to Logo**, with a code crosswalk table. A rename inside Logo must never break historical mappings.
5. **E-document fields.** Map the "already issued" concept to Logo's real invoice e-document status, type, and GUID fields. Confirm with the Logo partner that Logo's own e-Logo or integrator module will **not** pick up and resend these documents. That configuration is a go-live checklist item (§1.2 C-05).
6. **FX alignment.** Logo keeps its own daily rate table. Either Panoptes pushes the rates it used, or vouchers carry explicit FX rates and TRY amounts. Never let Logo recompute them.
7. **Çek/Senet module.** Decide whether TS-05 notes appear in Logo's portfolio module or only as GL vouchers (Step-1 **B-8**). Do not run both.
8. **Reconciliation API.** Nightly pull of voucher counts and sums by external reference and type. Mismatch → EXEC-06A alert.

### 4.5 OTA / channel-manager realities

1. **Certification is a gate, not a paperwork track** 🔴.
   * Booking.com's Connectivity Partner programme has periodically restricted new partner intake ◐.
   * Expedia's legacy EQC is being superseded by newer Lodging Supply APIs ◯.
   * Airbnb API access is invitation-only for software partners ◐.
   * Google free booking links and ARI require partner approval or a direct integration ◐.

   The "3–6 month" window is optimistic for a new single-property vendor. **Plan B for Beta:** a certified intermediary for Tier-1 global OTAs (time-boxed, with migration to native once certified). Native connections stay in scope for SAN TSG (Sejour/Paximum), ETS, Jolly, Setur, Tatilbudur, and HalalBooking, where partnerships are realistic.
2. **PCI scope.** A self-built "Isolated PCI Tokenization Proxy Vault" that stores PANs **is itself in PCI-DSS scope** and typically needs its own assessment, plus an AOC for OTA partners ◐. A third-party vault keeps Panoptes out of scope. Decide this before the ERD so that PAN-adjacent fields never appear in the schema.
3. **ARI correctness.** Deltas must be **sequence-numbered and acknowledged** per channel. Full-sync recovery after partitions (R-01) is needed. Use per-channel restriction semantics: arrival-day restrictions from the TS-01 changeover days, and MinLOS for rental-pool weeks.
4. **Lock-Off on OTAs.** Map parent and child units as separate room types whose availability comes from the R-02 solver. Never map them independently.
5. **VCC.** Use activation date, maximum amount, and currency. Partial charges and multi-charge rules differ by OTA. Overstay or extras above the VCC maximum go to the guest (A-08).
6. **Domestic TO contracts in FX** — see B-09/L-D7. Foreign TOs (e.g., EUR contracts with non-resident operators) are a different case.

---

## 5. Step 4 (Database ERD & API Contracts) — Readiness Prescriptions

### 5.1 Authority-tagged canonical aggregates

Every table and aggregate must declare a single **write authority** (`EDGE`, `CLOUD`, `LOGO`, or `DEVICE_OFFLINE→EDGE`) and a **lease rule** for partitions.

| Aggregate | Authority | Notes |
| :--- | :--- | :--- |
| `person` (Golden Profile) + `persona_badge` + `household_edge` | CLOUD (Edge read-replica; offline creates a provisional ID) | Key on TCKN, **YKN** (foreign resident ID — missing from Engine 2), or passport + nationality + DOB with `dob_precision`. Passport renewals → identity-document history table. |
| `reservation`, `stay`, `sharer_segment` | CLOUD for channel/direct; EDGE for walk-in, extension, conversion **within lease** | R-01. |
| `unit_night_occupancy` | EDGE | Exclusion constraint over (unit, night) including DAG closure. |
| `inventory_lease` | CLOUD issues, EDGE consumes | New entity. |
| `folio`, `folio_window(seller_vkn)`, `posting` | EDGE | 1 window = 1 seller VKN (C-14). |
| `fiscal_document`, `fiscal_series` | EDGE/CLOUD per series prefix | F-05. |
| `payment_intent`, `hold_token` | CLOUD (Pay-by-Link), EDGE (terminal) | R-07. |
| `stored_value_account`, `stored_value_txn` | EDGE | C-01/C-02. |
| `ar_item`, `agency_invoice_batch` | CLOUD | F-04 batch guard. |
| `devre_product(legal_regime)`, `unit_period_share(int units)`, `contract`, `cayma_evidence`, `installment`, `promissory_note(custody_state)` | CLOUD | B-01…B-07. |
| `hoa_entity` (non-invoicing ledger), `aidat_charge`, `mandate` | CLOUD | C-15, B-13. |
| `resource`, `resource_booking (tstzrange)`, `shared_capacity_pool` | EDGE | 4D + 5th dimension (D-03). |
| `entitlement_ledger` (meal plan, à-la-carte quota, spa allowance) | EDGE | A-14, C-13. |
| `stock_lot`, `stock_move`, `valuation_layer` | EDGE (physical) / CLOUD (valuation close) | C-13. |
| `erp_outbox`, `erp_crosswalk`, `erp_period_lock` | CLOUD | F-01/F-02. |
| `policy_rule`, `legal_parameter` | CLOUD (signed, versioned) | §5.5. |
| `audit_event` (append-only, crypto-shredded PII) | Both (merged) | F-22. |

### 5.2 Invariants to enforce in the database (not only in services)

1. **Unit-night exclusivity, including the Lock-Off closure.** Booking any node locks its ancestors and descendants for that night. Use an exclusion constraint on a materialised `(physical_unit, night)` lock table populated transactionally.
2. **4D/5D resource exclusivity.** Postgres-style `EXCLUDE USING gist (resource_id WITH =, during WITH &&)` per resource row (cabin, therapist, equipment, buffer). Use capacity counters for shared pools.
3. **Fractional shares:** `Σ share_units ≤ denominator` per (unit, period). For `legal_regime = KMK_DEED`, `period_nights ≥ 15`.
4. **The Day-15 gate as data.** An `installment` or `promissory_note` cannot be inserted while `contract.cayma_end > now()` or any `cayma_evidence` is missing.
5. **Fiscal series** unique on `(vkn, series, year, seq)`, gapless per allocation block, never reused.
6. **Folio windows** carry a non-null `seller_vkn`. A posting's `trx_code.vkn` must equal its window's `seller_vkn`, or it is a `collected_on_behalf` line.
7. **Every e-document state transition** is legal per state machine (draft → signed → sent → accepted / rejected / cancelled → superseded).
8. **Trial balance per** `(business_date, seller_vkn, currency)` = 0.
9. **Service-charge distribution:** Σ distributed = Σ collected per period (Art. 51).
10. **A statutory guard row** cannot be updated without a `legal_approval_id` (Tier-2).

### 5.3 Event envelope (Edge ↔ Cloud ↔ Devices)

`event_id (UUIDv7)`, `aggregate_type`, `aggregate_id`, `aggregate_version`, `origin_node (edge-01 / cloud / device-xyz)`, `authority`, `hlc_timestamp`, `occurred_at_device`, `recorded_at_edge`, `business_date`, `causation_id`, `correlation_id`, `idempotency_key`, `schema_version`, `pii_class[]`, `lease_id?`.
Replay is **command-validated** (R-04), and consumers dedupe on `idempotency_key`.

### 5.4 Integration contracts to specify as APIs

| Contract | Must define |
| :--- | :--- |
| **ERP (Logo) adapter** | Object mappings per Logo product, external-reference field per object, query-before-retry, `AMBIGUOUS` reconciliation, period locks, firm/period mapping, FX handling, error taxonomy. |
| **Special integrator** | Series allocation, signing, send/receive, receipt advice (e-İrsaliye Yanıtı), Red/objection, cancellation windows, inbound inbox ownership (B-3). |
| **KBS** | Per-person arrival/departure/room-change, sharer-level events, owner and owner-guest stays, outage SLA, credential binding at cutover. |
| **Channel (per OTA)** | ARI delta with sequence and ack, full resync, booking ack/confirmation numbers, modification/cancellation semantics with channel timestamps, VCC metadata (vault token only). |
| **Payments** | Intent ↔ hold binding, idempotent webhooks, refunds/partial refunds, installment metadata, chargeback evidence pull. |
| **Locks / wristbands** | Encode, update, revoke latency class (online vs. updater vs. offline), scopes 1–4, hot-list push, offline floor limits. |
| **ÖKC (GMP-3)** | Pairing, receipt/invoice-info slip, Z-report pull, cancel rules. |
| **HBYS** | Reference-only clinical IDs; no diagnosis in Panoptes beyond the generic flags. |

### 5.5 Policy and legal registries (Engine 7 made concrete)

* `policy_rule(rule_key, scope{property, outlet, segment, unit_type}, mode{4 enums}, action_payload JSON, valid_from/to, changed_by, reason)`.
* `legal_parameter(param_key, value JSON, legal_basis_text, jurisdiction, valid_from/to, approved_by_legal, approved_by_ymm, evidence_ref, tier=STATUTORY)`. Tier-2 rows can only be superseded by a new version, never edited in place.
* **Golden test suite per parameter** (e.g., KV rate change at 1 May 2026, a straddle stay at 31 Dec 2026, a 31 Jan → 28 Feb child age, a cayma dispatched on Day 14 and received on Day 16).

### 5.6 State machines to formalise before the ERD

Reservation; stay/sharer; `fo_occupancy` × `hk_condition` (C-20); folio window; fiscal document; payment intent; stored value; AR item (A-04); TO voucher price-check; *devre* contract (incl. cayma evidence, B-02/B-03); installment and note custody (B-06/B-07); rental-pool consignment (B-10); HOA işletme projesi (B-16); work order with room-state side-effects (C-12); spa/private-bath suite (incl. supply capacity); gender zone (incl. fire fail-open); Kids Club custody (incl. evacuation); ERP outbox; inventory lease; HR roster assignment (with SGK and legal-hours guards).

---

## 6. Prioritised Action Plan

| Priority | Action | Owner | Effort (indicative) |
| :---: | :--- | :--- | :--- |
| 🔴 P0 | Replace hard-coded tax and statutory constants with registry references across Step 2/3 (C-09, F-03, A-15, D-01 code, C-08 citations). | Product + YMM | 1–2 days of editing, plus YMM sessions |
| 🔴 P0 | 3B legal-regime rewrite: ≥15-day deeds, dynamic cayma, post-unlock reversal, permit gate, Art. 4(5)/19, custody-state rename, FX guard, mandate-based *Mahsup*. | Product + Legal | 2–3 days |
| 🔴 P0 | Engine 1 addendum: inventory lease, Lock-Off feasibility solver, Edge HA / Cloud-direct mode, HLC, secondary WAN, downtime-pack key custody. | Architecture | 2–3 days |
| 🔴 P0 | Fiscal model addendum: series registry, ETTN semantics, window ↔ seller VKN, wallet/stored-value fiscal point, late charges, 7-day batch guard. | Architecture + YMM | 2 days |
| 🔴 P0 | Logo contract: pin product and version, idempotency design, period locks, bank-ownership matrix (C-06), Çek/Senet decision, payroll fallback. | Architecture + Narven Finance/IT + Logo partner | 1 discovery workshop + 2 days |
| 🔴 P0 | HR fixes: salary-free advance ceiling, working-time guards (11 h/270 h/TİS/minors/night consent), SGK gate on all rosters, biometric opt-in. | Product + Labour counsel | 1 day |
| 🔴 P0 | Hardware decision: online/updater-capable locks (A-06, E-02); turnstile fire fail-open (D-06). | Narven IT + Product | Vendor workshop |
| 🟠 P1 | Fix contradictions C-01…C-20 in the source documents (one editing pass). | Product | 0.5 day |
| 🟠 P1 | Add the missing surfaces: FIN-12B OTA payout/commission + reverse charge, refund rails, meal-plan calendar, attrition/guaranteed billing, distance-sales templates, single messaging gateway with İYS. | Product | 2–3 days |
| 🟠 P1 | KVKK pack: hosting region, field classification, AI Copilot guardrails, crypto-shredding, PDKS/biometric, KBS reuse ban, health-data minimisation at POS and turnstiles. | Legal + Architecture | 1–2 days |
| 🟠 P1 | OTA Plan B (certified intermediary for Tier-1 global during Beta) and the PCI vault decision. | Product + Commercial | Decision memo |
| 🟡 P2 | Licences and edge statutes: TÜRSAB, transport authorization, EPDK, alcohol hours, TİTCK, outbreak notification, Lost & Found handover. | Legal | Registry rows |
| 🟡 P2 | ID registry hygiene (APP-07, SLS-03, TV-01, gaps); Step 2 cluster table drift. | Product | 1 hour |

---

## 7. Open Questions for Narven, Counsel & YMM (answer before ERD freeze)

1. **Legal-entity map.** Which VKNs exist (Hotel OpCo, Devremülk Co, Clinic, tenants)? Is the HOA a kat malikleri body or a professional management company? Who holds each bank account?
2. **Deed structure.** Are existing Narven deeds 15-day KMK *devre mülk* shares, TKHK right-to-use contracts, or both? What are the period lengths and changeover days per block?
3. **Lock hardware.** Lock brand and model; online, updater, or offline; BLE availability. This decides A-06, E-02, and the C-02 wallet model.
4. **Logo.** Exact product, version, and hosting; payroll product; whether e-Logo is the integrator; who uses Logo's Çek/Senet module today; whether statutory books currently live inside ElektraWeb.
5. **Integrator.** Current special integrator and alias. Will Logo stop consuming the inbox once Panoptes owns it?
6. **ÖKC fleet.** Brands and GMP-3 versions; which outlets are e-Adisyon-obligated.
7. **Clinic.** Ministry licence scope (international health tourism authorization?). Are FTR rooms inside the licensed premises? Is the HBYS vendor confirmed?
8. **Rental-pool structure.** Rent vs. agency vs. revenue share; individual vs. corporate owners; tourism-certificate coverage of the residence blocks (7464).
9. **Collective agreement (TİS).** Is one in force? It decides whether *denkleştirme* can run beyond 4 months.
10. **Hosting.** Is a TR-region cloud acceptable or required? Policy for the AI Copilot data flow?
11. **OTA strategy.** Which channels must be live at Beta? Will Narven accept a temporary certified intermediary?
12. **Tax rulings needed from the YMM:** package split ratios, KV base for day-use/no-show/owner fees, free-supply KDV, *Kur Farkı* KV, stored-value breakage, B2C summary voucher evidence for e-Defter, e-Arşiv cancel window policy.

---

## Appendix A — Verification Log

| Check | Method | Result |
| :--- | :--- | :--- |
| Catalog IDs in Outline tables | Regex extraction of bold `**\`ID\`**` cells | **192 unique** |
| Spec headings in 3A–3F | Regex on `### \`ID\`` | **192 unique**; duplicates APP-04 and TS-09 (intentional) |
| Cataloged but unspecified | Set difference | **0** |
| Referenced but uncataloged | Set difference over Step 2/3 text | APP-07, SLS-03, TV-01 (plus range artefacts EXEC-01, WMS-01) |
| Workspace / drawer split | Manual tally per department | 129 / 63 ✔ |
| Positions | Sum of department counts | 157 + 8 personas ✔ |
| Konaklama Vergisi 2026 rate and base | Web search (GVK 6802 Art. 34; Presidential Decision 11263) | ✔ 1% from 1 May to 31 Dec 2026; base includes package services, excludes KDV |
| KDVK 13/l health tourism | Web search | ✔ Exists; non-citizen, < 6 months, licensed facility, not aesthetic, invoice fields |
| Devre tatil cooling-off extension | Web search (Devre Tatil Yönetmeliği) | ✔ 14 days; +1 year if documents are missing; pre-information ≥ 1 day; post-2022 permit rule |
| KMK minimum period / proxy | Web search | ✔ ≥ 15 days (Art. 59); proxy threshold wording ◯ verify |
| TKHK note rule / acceleration | Web search | ✔ Art. 4(5) nama-yazılı per installment; Art. 19 acceleration with 30-day warning |
| e-Arşiv cancel / e-Fatura objection | Web search | ✔ Short window (8 days per recent guidance); TTK 21/2 8-day objection |
| e-Adisyon scope / GMP-3 | Web search | ✔ Not universal; GMP-3 ÖKC integration required |
| Tips tax treatment | Web search | ✔ Employer-distributed tips treated as wage (no Law 7491 exemption found); treat as volatile |

## Appendix B — Confidence Legend Recap

* **✔ verified:** confirmed against current public sources during this review. Still cite the primary text (Resmî Gazete / GİB) in the registry.
* **◐ high-confidence:** established statute or practice. Confirm with counsel/YMM before encoding as a Tier-2 guard.
* **◯ verify:** a plausible risk. Counsel must determine the exact rule and boundaries.

*End of review.*
