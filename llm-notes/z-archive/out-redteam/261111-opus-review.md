# Red-Team Review: `FINAL_PRODUCT_OUTLINE.md` (Step 1 Master Catalog)

**Reviewer:** Opus (architecture & product red team) · **Date:** 2026-11-11
**Scope:** Only `FINAL_PRODUCT_OUTLINE.md` (779 lines). I did not read any other drafts or archives.
**Strategy assumed (from brief):** Panoptes fully replaces ElektraWeb (tested in Alpha, full takeover in Beta at Narven Thermal Resort & Residence). Statutory accounting and official payroll stay in Logo / Mikro / Netsis. Every operational lock is an Admin Policy Toggle. IoT/hardware is scoped with the client.

---

## 0. Verdict (TL;DR)

**Approve the catalog with conditions. It is not yet a buildable Beta scope.**

| Dimension | Grade | One-line reason |
| :--- | :---: | :--- |
| Catalog integrity (counts) | **A-** | Every row count reconciles exactly. The deductions are for structure: the ID namespace drifts from department ownership, some aliases are undefined, the 32 report families are claimed but never listed, and a few surfaces are classified wrongly. |
| Domain coverage (resort ops) | **A** | Coverage of Turkish resort operations is exceptional: *Fiyat Kontrol*, EB advances, *Aile Banyoları*, *Devremülk* TKHK/KMK, *Şahit Numune*, *Lojman*. |
| ElektraWeb replacement readiness | **C+** | Several basics needed to match ElektraWeb are missing or implicit: FX rate management, agency batch invoicing, day-use, offline/downtime mode, cutover mechanics, and a report inventory. |
| Scope discipline (Alpha/Beta) | **C** | There is no release tiering. About 25–30 screens are nice-to-have for a thermal + residence anchor, or outside its domain entirely (ski, beach, GDS, chain, AI copilot). |
| Finance/HR ↔ Logo/Mikro boundary | **C+** | The principle is right. The mechanics are undefined: system of record per object, e-document issuer, inbound e-Fatura inbox, the "2-way sync" claim, stock valuation, and the employee master split. |
| Policy-toggle model | **B-** | The concept is strong, but it currently lets admins disable statutory guards (TKHK cooling-off, KBS, KVKK, minor co-sign). That is a liability hole. |

**The three changes that matter most before Step 2:**
1. Add a **System-of-Record & Integration Boundary Matrix** (§4.2) and pin the exact Logo/Mikro product that Narven runs.
2. Add a **Release Tier column** (Alpha / Beta-cutover / Post-Beta / Optional) to every screen, driven by Narven's real ElektraWeb module licences and report usage.
3. Split **Operational Policy Toggles** from **Statutory Guards**, which must not be disableable. Also add **non-functional principles**: offline/edge, downtime reports, PCI DSS, KVKK hosting, and the cutover/shadow-compare harness.

---

## 1. Catalog Integrity & Count Verification

### 1.1 Mechanical recount (row-level parse of every Section 3 table)

| Dept | Positions (declared / counted) | Screens counted | Workspace | Drawer/Mode | §4 claims |
| :--- | :---: | :---: | :---: | :---: | :---: |
| 01 Exec / Platform | 11 / 11 | 19 | 17 | 2 | 19 ✅ |
| 02 Revenue | 4 / 4 | 10 | 5 | 5 | 10 ✅ |
| 03 CRS / CRO | 6 / 6 | 6 | 4 | 2 | 6 ✅ |
| 04 Sales / MICE | 10 / 10 | 10 | 5 | 5 | 10 ✅ |
| 05 Front Office | 9 / 9 | 13 | 9 | 4 | 13 ✅ |
| 06 Concierge / GR | 9 / 9 | 8 | 6 | 2 | 8 ✅ |
| 07 Housekeeping | 10 / 10 | 7 | 3 | 4 | 7 ✅ |
| 08 Technical | 10 / 10 | 8 | 4 | 4 | 8 ✅ |
| 09 F&B Service | 11 / 11 | 9 | 8 | 1 | 9 ✅ |
| 10 Culinary | 11 / 11 | 7 | 7 | 0 | 7 ✅ |
| 11 Spa / Thermal | 9 / 9 | 11 | 6 | 5 | 11 ✅ |
| 12 Medical / FTR | 5 / 5 | 4 | 2 | 2 | 4 ✅ |
| 13 Recreation | 9 / 9 | 9 | 6 | 3 | 9 ✅ |
| 14 Procurement / WMS | 6 / 6 | 11 | 7 | 4 | 11 ✅ |
| 15 Devremülk / HOA | 9 / 9 | 14 | 9 | 5 | 14 ✅ |
| 16 Finance | 8 / 8 | 12 | 8 | 4 | 12 ✅ |
| 17 HR | 8 / 8 | 12 | 7 | 5 | 12 ✅ |
| 18 Digital (personas) | 8 / 8 | 9 | 7 | 2 | 9 ✅ |
| 19 Security | 6 / 6 | 7 | 4 | 3 | 7 ✅ |
| 20 Marketing / IT | 6 / 6 | 7 | 5 | 2 | 7 ✅ |
| **Total** | **157 staff + 8 personas** ✅ | **193** ✅ | **129** ✅ | **64** ✅ | ✅ |

No duplicate screen IDs. The arithmetic in §4 is correct.

### 1.2 Integrity defects (structural, not arithmetic)

| # | Defect | Evidence | Fix |
| :--- | :--- | :--- | :--- |
| I-1 | **The 32 report families (~200 reports) are claimed but never listed.** `Report Pack` is defined as a UI surface type in §1.5 but used in zero rows. | §1.5, `EXEC-08`, §4 | Add a Report Family catalog (name, owner dept, source screens, ElektraWeb equivalent). For an ElektraWeb replacement, **reports are the acceptance test**, so this cannot wait until a later step. |
| I-2 | **§4 phrasing implies 129 + 64 + 32 = 193.** The arithmetic only works if the report families are excluded. | §4 last row | Reword: "193 UI surfaces (129 WS + 64 D/M); *plus* 32 report families (not counted)". |
| I-3 | **USALI schedule numbering is internally inconsistent and incomplete.** `FIN-01` tool says "Schedules 1–15"; the `FIN-01` row says "Schedules 1–14". USALI 12th Rev. Ed. (effective 1 Jan 2026) runs to **Schedule 16** (Mandatory Brand & Operator Costs), renames Schedule 9 to **Energy, Water & Waste**, and adds an **All-Inclusive Hotel Reporting** section. | L618, L625 | Align to the HFTP 12th text: Sch. 1–16 + AI section. Map `OPS-05-NRG` → Sch. 9 EWW, `FNB-13` → AI reporting, `HR-03B` → Sch. 15 (correct), `FIN-16` → Sch. 10/16. |
| I-4 | **ID prefixes do not match the owning department.** `PMS-*` IDs live in Depts 02, 03, 04 and 06. `WMS-05/06/07/10` live in Culinary (10). `SPA-02/03/04` live in Medical (12). `GX-04` lives in Spa. `OPS-00` lives in Exec. `TS-09` lives in Technical. | throughout | Choose one convention: either (a) IDs are **module/bounded-context** codes, with an explicit `Owner Dept` + `Module` column, or (b) renumber. Option (a) is better because modules ≠ departments. |
| I-5 | **Undefined or alias IDs are referenced.** `APP-07` (in `MKT-04`), `SLS-03` (= `WEB-02`), `TV-01` (in `KSK-01`). | L705, L762, L767 | Add an alias/retired-ID registry. |
| I-6 | **Numbering gaps suggest silently retired screens:** `FNB-04`, `FNB-08`, `GX-08`, `HR-06`, `FIN-06/07/08/10/11/14`, `APP-07`. | — | List them as retired or merged, with where they went. Otherwise Step 2 authors will reinvent them. |
| I-7 | **Some surfaces are misclassified.** Separate apps and portals are counted as "Drawer / Mode": `WEB-02` / `WEB-03` (partner portals with separate auth), `HR-12` (staff app), `WMS-12` (offline handheld app), `SEC-02` (guard mobile app), `KSK-01` (kiosk/TV skin). | — | Add surface classes `External Portal` and `Standalone App`. This changes the build estimate: there are about **11 distinct front-end shells** (back-office web, touch POS, KDS, HK mobile, staff ESS, guest PWA, owner portal, TO extranet, PCO portal, IBE, kiosk/TV). |
| I-8 | **Personas named in Target Positions do not exist in the position catalog:** `Implementation Lead` (EXEC-10), `Chain HQ Admin` (EXEC-12), `Legal Counsel` (TS-12), `AP Accountant` (vs `AP Specialist`), `Guest App` (GX-06). | — | Normalize names to catalog titles, or add the roles. |
| I-9 | **Positions overlap.** Lifeguard appears in Dept 11 *and* Dept 19. Workplace Physician appears in Dept 17 *and* Dept 19. ESG Officer (01) overlaps the Energy & Sustainability Mgr (08). | L433, L652, L718, L720 | Keep one canonical role. Reference it from the other department. |
| I-10 | **"157 distinct positions" counts row bundles, not jobs.** Many rows merge 2–3 jobs ("Head Bartender & Bartender & Barista", "Therapist & *Tellak/Natır*"). | — | State explicitly: **positions = RBAC role templates**, not HR job codes. HR job codes live in HR-10. |
| I-11 | **Multi-parent drawers have no primary host:** `GX-15` (GX-05 / SPA-01), `FIN-13` (FIN-01 / WMS-03), `PMS-12-GRP` (PMS-12 / 08), `SPA-04` (SPA-02 / PMS-05). | — | Name one primary host per drawer. Treat the others as deep links. |

---

## 2. Overengineered (relative to an Alpha/Beta at a thermal + residence anchor)

> [!IMPORTANT]
> "Overengineered" here means *scheduled too early*, not *wrong*. Keep these in the catalog, but tag them **Post-Beta** or **Optional** so they do not consume Alpha/Beta capacity. I inferred Narven's profile from its name and positioning, so validate each item against the property's actual facilities.

| Item | Why it is premature | Recommendation |
| :--- | :--- | :--- |
| **`PMS-11` native 2-way OTA + GDS + Metasearch** | Direct OTA connectivity needs per-OTA certification (Booking/Expedia connectivity programs). GDS needs a switch (SynXis/Pegasus/etc.). Neither can be done credibly by Beta. | Beta: integrate with Narven's existing channel manager (or HotelRunner/SiteMinder) behind a channel adapter interface. Go native later. |
| **Logo *and* Mikro *and* Netsis connectors at Beta** | Three ERPs with different APIs and voucher models. | Build a **canonical voucher layer + one adapter** (whichever ERP Narven runs). Add the others post-Beta. |
| **`EXEC-02` AI Query Copilot** | It needs a stable semantic layer first. | Post-Beta. Ship the pivot BI and a fixed report pack first. |
| **`EXEC-12` Chain template inheritance; `FIN-16` mgmt-contract fees; Board / Asset Manager roles** | There is only one property at Beta, and these only matter if there is an operator/owner split. | Keep the tenant model multi-property-ready. Defer the UI. |
| **"~200 standard reports"** | It is an arbitrary target. | Replace with "parity with the reports Narven actually runs in ElektraWeb" (pull the usage logs), then expand. |
| **`GX-09` DIN tables / `GX-14` ski school + lift pass** | Not a ski property, as far as the positioning suggests. | Optional pack. |
| **`GX-06` beach sunbed / dynamic cabana pricing; `GX-07` coach seat-map** | Domain mismatch, or overbuilt for low volume. | Simple bookable-resource config in `EXEC-04B`. |
| **`PMS-08` TİTCK/EFPIA congress splitter as a named feature** | This is a special case of folio routing rules. | Implement as a routing template in `PMS-05`, not as dedicated logic. |
| **`SPA-04` / `SPA-04B` Health-tourism KDV exemption & GOP** | Only relevant if Narven has a *licensed* health facility with foreign patients. | Optional, gated on facility licence. Hold the legal logic in a Legal Rule Registry, validated by the YMM. |
| **`WMS-06` butchery carcass yield; `FNB-06` bottle weighing / draft meters** | High effort, low Alpha value. | Use standard recipe yield % first. Keep `FNB-06` count-based only. |
| **`TS-07` RCI/Interval exchange** | External exchange membership is unconfirmed. | Optional. |
| **Law 5651 signed-log adapter built in-house** | Certified hotspot vendors already do this. Building it adds legal liability. | Integrate with the existing hotspot vendor. Panoptes supplies identity only. |
| **`EXEC-01B` Command Wall, `PMS-07` Wave Controller as separate workspaces** | They overlap heavily with `PMS-01` + `OPS-01`. | Make them views/modes of the existing workspaces. That saves 2 sidebar entries. |
| **4 policy modes × "every lock"** | Combinatorial QA burden. | Use an enumerated Policy Registry. Each key declares its allowed modes (§3.1). |
| **4D spa solver including mobile equipment** | Equipment locking is rarely the constraint. | MVP: Cabin × Therapist(s) × Buffer. Add equipment later. |

---

## 3. Underengineered / Missing (vs ElektraWeb parity and real resort operations)

### 3.1 Architectural principles missing from §1 (Step-1 level, not detail)

| # | Gap | Why it blocks Beta |
| :--- | :--- | :--- |
| P-1 | **Statutory Guards vs Policy Toggles.** §1.3 says *every* lock is toggleable, so TKHK 14-day *Cayma* (`TS-03/04`), the *Nama Yazılı Senet* rule (`TS-05`), KBS transmission, e-document issuance, KVKK masking, and the minor guardian co-sign (`GX-03`) can all be turned off. | Disabling a statutory guard creates legal exposure for the vendor. Define a class of **Statutory Guards**: not disableable, changed only through the effective-dated Legal Rule Registry with Legal/YMM sign-off. Operational locks (allergy, blind receiving, child-age mismatch, credit limits, Demirbaş) stay fully toggleable, consistent with the brief. |
| P-2 | **Offline / edge resilience.** Only `WMS-12` mentions offline. POS + ÖKC, KDS, key encoding, gate, and Kids Club custody all fail during a WAN outage. | ElektraWeb sites already live with outages. A resort cannot stop selling or encoding keys. Define an edge/offline posture per surface, plus **downtime report packs** (in-house list, arrivals, balances, allergy list, Kids Club roster, muster list) auto-printed or cached. |
| P-3 | **Cutover & validation mechanics.** The doc says there is no side-by-side production run, but gives no method to *prove* parity in Alpha. | Add a **shadow-compare harness**: replay ElektraWeb daily transactions into Panoptes and diff night-audit totals, folio balances, AR, and stock. Use **wave cutover** (e.g., HK/CMMS/Spa → POS/KDS → PMS core + Finance last, at a low-occupancy date). Define the migration object list (§3.3). |
| P-4 | **PCI DSS & card data.** VCC handling, pre-auths, saved cards for `APP-08`, Pay-by-Link. | Mandate tokenization through the payment provider, with no PAN storage, to keep PCI scope small. State it as a principle. |
| P-5 | **KVKK hosting / cross-border transfer and special-category data.** Health intake (`SPA-12`), vitals (`SPA-03`), allergy flags, ANPR plates, child photos. | Decide hosting location (TR vs abroad, plus the transfer mechanism). Add a consent and minimization rule for special-category data. Clinical records stay in HBYS (`SPA-02` should only reference them). |
| P-6 | **Integration/adapter catalog.** Adapters are scattered across the text: KBS (EGM/Jandarma), Special Integrator, YN ÖKC/EFT-POS (GMP-3 vendors), virtual POS/3DS, door locks, PBX/CTI, TO XML (Sejour/Paximum/Juniper), HBYS, PDKS, turnstiles, ANPR, TV, hotspot, channel manager, Logo/Mikro. | Each is a long-lead item (certification, vendor cooperation, Narven credentials). List them in one table now with an owner and a lead time. |
| P-7 | **FX / multi-currency policy.** EUR TO contracts, TL invoicing, TCMB rate types, rate-date rules, *Kur Farkı*. Only fragments appear (`PMS-06`, `FIN-05`). | This is core to ElektraWeb parity. Add an **FX Rate & Currency Policy** screen (daily TCMB fetch, rate type per transaction class, contract vs invoice currency). |

### 3.2 Missing or implicit functional surfaces (ElektraWeb parity & resort reality)

| Gap | Where it should live | Priority |
| :--- | :--- | :---: |
| **Folio → City Ledger transfer & agency batch invoicing** (*toplu acenta faturası*, per-voucher vs monthly) | New drawer in `FIN-05` / `FIN-12A` | **P0** |
| **FX Rate Manager** (see P-7) | `EXEC-04C` mode or new `FIN-xx` | **P0** |
| **Day-use / hourly room products** (*günübirlik*) — common at thermal resorts | `PMS-12-RTE` + `PMS-03` | **P0** |
| **Downtime / BCP reports** (see P-2) | `EXEC-08` pack + edge cache | **P0** |
| **Concept / board upgrade mid-stay** (HB→AI, wristband re-scope, allowance re-split) | `PMS-02-RES` / `PMS-04` | P1 |
| **Owner-authorized guest stays** (owner gives their week to friends/family; *misafir yetki belgesi*) and owner HK fees | `TS-06` | P1 |
| **Residence long-stay / lease contracts** (monthly rentals have different KDV/Konaklama Vergisi/stopaj treatment than hotel stays) — likely relevant given "& Residence" | New `TS-xx` or `FIN-17` model | P1 (validate) |
| **OTA payout reconciliation** (Booking Payments / Expedia Collect / VCC settlement vs reservations, commission invoices) | `FIN-12A` sibling | P1 |
| **Inter-company clearing between VKNs** (Hotel OpCo ↔ Devremülk Co ↔ Site Yönetimi ↔ Clinic) | `FIN-02` mode | P1 |
| **Guest blacklist / do-not-rent flag** with KVKK-compliant reason codes | `PMS-09` | P1 |
| **Guaranteed-allotment billing** for unused guaranteed TO rooms | `PMS-14B` | P2 |
| **Ministry / provincial accommodation statistics** forms (verify current filing channel) | `EXEC-08` pack | P2 |
| **IBE distance-sales compliance** (Mesafeli Satış pre-information, terms, KVKK notice) | `WEB-01` | P1 |
| **Transient demand denials/regrets** (for RMS) | `PMS-02` → `PMS-12-FC` | P2 |
| **USALI All-Inclusive reporting section** | `FNB-13` / `FIN-01` | P2 |
| **HR-01 labor rules are wrong for tourism.** A flat ">45h weekly" flag ignores **denkleştirme** (balancing period): 4 months in tourism, up to 6 by collective agreement, with an 11h daily cap and a 270h annual overtime cap. | `HR-01` / `HR-02` | **P0** (false alarms would kill adoption) |

### 3.3 Migration object list (should be enumerated in `EXEC-10` at Step 1)
Guest profiles plus consents · future reservations & deposits · **in-house guests with open folios at the cutover moment** · TO contracts/SPOs/allotments · **EB advance remaining balances** · City Ledger open items (per cari, per currency) · gift card/voucher liabilities · *Devremülk* deeds, ownership shares, installment schedules, **Senet portfolio & custody state** · HOA arrears & delay-compensation state · Rental Pool accruals · stock opening balances (per depot/lot, at the agreed valuation) · OE pars · employee operational master, leave balances, Lojman assignments · CMMS asset register and open work orders · room/unit topology & code crosswalk · historical stats for STLY (at least 2 years).

---

## 4. Finance/HR ↔ Logo/Mikro Boundary Audit

### 4.1 What is right
- Statutory books (Tekdüzen, e-Defter, declarations, fixed-asset tax depreciation, statutory payroll and SGK) stay in Logo/Mikro. This is correct.
- Operational sub-ledgers (folios, City Ledger, TO reconciliation, stock, recipe costing, USALI, Puantaj, tip pools) sit in Panoptes. This is correct, and it is where ElektraWeb is weakest.
- `HR-08` cleanly separates the statutory exit (Logo) from operational asset clearance (Panoptes).

### 4.2 What is undefined (must be decided before Step 2 schemas)

| # | Issue | Evidence in doc | Recommended decision |
| :--- | :--- | :--- | :--- |
| B-1 | **"2-way voucher/invoice synchronization"** (`FIN-01`) | L625 | **One-way push of accounting vouchers.** Read-back only for the chart of accounts, cari codes, posting status, and document numbers. Exported vouchers become immutable in Panoptes; corrections are made by reversal vouchers in Panoptes, never by edits in Logo. Align period locks between the two systems. |
| B-2 | **Who issues sales e-documents?** The doc says both "Special Integrators" (EXEC-06A) and "approval lock for Logo/Mikro e-Fatura export" (SPA-04), and "*Kur Farkı* e-Fatura drafts for Logo" (FIN-05). | L86, L480, L620 | **Panoptes is the single issuer** (through the Special Integrator API) for every operationally originated document: folio e-Arşiv/e-Fatura, e-Adisyon, *Kur Farkı*, e-İade, outbound return e-İrsaliye, Rental Pool and HOA. Logo receives them as **already-issued** records and never reissues them. Panoptes owns the series/prefix per VKN. Logo keeps only non-operational issuance (e.g., asset sales). |
| B-3 | **Inbound e-Fatura/e-İrsaliye inbox.** A VKN's GİB inbox is bound to its integrator alias. Commercial invoices have a time-limited accept/reject window. The doc puts Accept/Reject in `FIN-02` and matching in `WMS-03`. | L546, L626 | Pick **one** inbox owner. Recommended: Panoptes pulls from the shared integrator, runs the 3-way match and the accept/reject decision, then pushes the approved AP voucher to Logo. Narven's integrator must expose an API for both systems, or Logo stops consuming the inbox directly. **This needs the client's IT decision now.** |
| B-4 | **Counterparty (cari) granularity.** | — | B2B counterparties (agencies, corporates, suppliers, owners, tenants) go to Logo **per cari with VKN/TCKN**, as needed for counterparty-level statutory reporting. B2C guest revenue goes in summarized daily per revenue type × KDV rate × VKN, with e-Arşiv references. Panoptes owns the cari master; Logo mirrors it. |
| B-5 | **Bank and cash double-posting risk.** Panoptes does MT940 wire matching (`FIN-05`), *Valör* (`FIN-04`), and *Ana Kasa* (`FIN-12`). Logo also reconciles banks. | L620, L627–630 | Define the owner per bank account and per transaction class. Recommended: Panoptes posts AR receipts, card settlements, and cash deposits as vouchers. Logo owns supplier payments, payroll payments, taxes, and the overall bank reconciliation. Tag every Panoptes-originated bank line with an external ID to prevent duplicate posting. |
| B-6 | **AP lifecycle.** The doc exports AP invoices (`FIN-13`) but is silent on supplier payment execution and payment status. | L631 | **Logo owns AP open items and payments.** Panoptes reads back paid status for vendor scorecards and payment-term analytics (`WMS-01B`). |
| B-7 | **Stock valuation is conflated with FEFO.** "Live FEFO food cost" (`WMS-05`). FEFO is a *picking* rule, not a valuation method. | L403, L412 | Declare the valuation method (weighted average or FIFO) and keep it consistent with the Logo/tax policy. Panoptes is the stock sub-ledger. Period-end consumption vouchers go by cost center to the 7/A or 7/B cost accounts (confirm with Narven's accountant). Logo stock cards: either summary-level or not maintained at all. Decide which. |
| B-8 | **Senet portfolio is double-tracked** (`TS-05` vs Logo *Çek/Senet*). | L589 | Panoptes owns the schedule and custody state. It pushes portfolio movement vouchers (entry, sent to bank, collected, returned, protested) to Logo. Logo's Çek/Senet module is not used for these notes. |
| B-9 | **Site Yönetimi (634 KMK) entity.** It is treated as a Multi-VKN routing target that exports to Logo. | L619 | A KMK management body is typically **not a KDV taxpayer** and may not run Logo at all. Its HOA ledger may need to live natively in Panoptes, with its own withholding obligations. Confirm Narven's actual structure. |
| B-10 | **Withholding detail.** Rental Pool stopaj to individual owners (`TS-10`) and to tenants. | L594 | The export must carry **per-payee (TCKN) withholding detail** so that the monthly withholding declaration in Logo can be produced. A summary voucher alone is not enough. |
| B-11 | **Gift cards / stored value / EB advances / deposits.** The timing of KDV and revenue recognition (issuance vs redemption; advances in 340) is not stated. | `MKT-03`, `PMS-14C`, `PMS-02-DEP` | Add a liability accounting note per instrument, validated by the YMM. |
| B-12 | **Statutory refund instruments.** *Gider Pusulası* for B2C post-checkout rebates and "same-day e-Arşiv cancel" are hardcoded in the doc. | L230 | Move them into the Legal Rule Registry as effective-dated rules, YMM-validated. GİB cancellation and return rules change. |

### 4.3 HR / payroll boundary

| # | Issue | Recommended decision |
| :--- | :--- | :--- |
| H-1 | **Employee master split** is not stated. | Panoptes owns the *operational* master (dept, position/RBAC, roster group, badge, Lojman, certifications, Zimmet). Logo owns *compensation & statutory* data (salary, IBAN, SGK, tax status). **Do not store salaries in Panoptes.** `HR-03B` imports **department-level** cost aggregates from Logo (KVKK minimization). |
| H-2 | **Who files SGK İşe Giriş / Çıkış?** `HR-09` has a "verification gate" and `HR-10` says the Personnel Spec "manages SGK notices". | Filing happens in Logo or e-Bildirge. Panoptes only **imports the filed confirmation** and uses it as a gate before activating badge, roster, and POS login. This gate is a Statutory Guard (P-1). |
| H-3 | **Tips, service charge, commissions** (`HR-07`). | Export each as a **distinct earning code**. The tax and SGK treatment of tips has changed recently, and the calculation belongs to Logo Bordro. Panoptes computes allocations only, never tax. |
| H-4 | **Working-time rules** (`HR-01`). | Implement denkleştirme (4 months in tourism, up to 6 via collective agreement), the 11h daily cap, the 7.5h night cap, and the 270h annual overtime cap. Weekly 45h is an average, not a weekly hard flag. |
| H-5 | **Leave & sick leave** (`HR-11`, "e-Rapor"). | Panoptes owns leave requests and approvals and the ESS balance display. Logo owns pay effects. SGK Vizite confirmation stays in Logo or the SGK portal unless credentials and delegation are explicitly granted. |
| H-6 | **Puantaj period lock.** | Lock monthly Puantaj in `HR-03A` and export once. Later corrections go in as next-period adjustments, never as re-exports of a closed period. |

---

## 5. Actionable Next Steps (ordered)

### Before starting Step 2 (flows/schemas). Est. 3–5 working days.
1. **Discovery with Narven (1 session + data pull):**
   - ElektraWeb modules licensed, and report usage logs (top 60 reports).
   - Interfaces in use (lock vendor, PBX, ÖKC/EFT-POS brand, channel manager, TO XML partners, hotspot, PDKS).
   - **Exact ERP:** Logo Tiger / GO / Netsis / Mikro, version, hosting.
   - Special Integrator.
   - Legal-entity (VKN) map: OpCo / Devremülk Co / Site Yönetimi / clinic / tenants.
   - Facilities actually present: health facility licence, residence rentals, day-use, ski/beach none?
   - **Confirm whether Narven's statutory books currently sit inside ElektraWeb's own accounting.** If they do, Beta silently includes a Logo/Mikro implementation project that is outside Panoptes' scope but on its critical path.
2. **Add to the outline (Step-1 level only):**
   - §1.6 Statutory Guards vs Policy Toggles (P-1).
   - §1.7 Non-functional principles: offline/edge, downtime packs, PCI tokenization, KVKK hosting and special-category data (P-2, P-4, P-5).
   - §1.8 Cutover strategy: shadow-compare harness, wave plan, migration object list (P-3, §3.3).
   - §5 System-of-Record & Boundary Matrix (§4.2 / §4.3 decisions B-1 … H-6).
   - §6 Integration/Adapter catalog with lead times (P-6).
   - §7 Report Family catalog: 32 families named, mapped to ElektraWeb (I-1).
3. **Add three columns to every screen table:** `Module` (fixes I-4), `Release Tier` (Alpha / Beta-Cutover / Post-Beta / Optional), and `ElektraWeb Parity` (Replaces / Upgrades / Net-New).
4. **Fix the integrity defects** I-2, I-3, I-5–I-9 (≈1 hour of editing).
5. **Add the P0 missing surfaces:** FX Rate Manager, CL transfer & agency batch invoicing, day-use products, downtime packs, and the HR-01 denkleştirme fix.

### Suggested release tiering (first cut, validate with discovery)

| Tier | Contents |
| :--- | :--- |
| **Alpha (prove parity, shadow mode)** | PMS core (`PMS-01..06`, `-10`, `-10-IA`), `PMS-12` rates/packages/child-age, `PMS-14A/B/C` + `PMS-14-INB` *Fiyat Kontrol*, HK (`OPS-01/02`), CMMS (`OPS-05`), Spa + *Aile Banyoları* (`SPA-01/05`), POS/KDS (`FNB-01/02/07/11/12`), the WMS core (`WMS-01A..04`, `-08`, `-11`), `TS-01/03/04/05/06/08A/08B`, `FIN-01/02/05/12/12A`, `HR-01/02/03A`, EXEC governance/RBAC/audit/import, the Logo adapter (single ERP), and the channel-manager adapter. |
| **Beta (full cutover)** | Everything required for ElektraWeb report parity, plus `TS-10`, `TS-09` (manual readings), `GX-01/02/03`, `APP-01..05`, `WEB-01`, `SEC-03/05`, `MED-01`, `HR-04/07/09/10/11`, and the remaining FIN drawers. |
| **Post-Beta / Optional packs** | `EXEC-02` AI copilot, `EXEC-12`, `FIN-16`, native OTA/GDS, `GX-09/14`, `GX-06` dynamic pricing, `SPA-04/04B`, `WMS-06`, `TS-07` RCI, `MKT-02` loyalty, `KSK-01`, `PMS-07`/`EXEC-01B` as standalone workspaces, Mikro/Netsis adapters. |

---

## 6. Closing assessment

As a **domain map**, this document is unusually strong. It encodes Turkish resort realities (TO price-check, EB burn-down, *Aile Banyoları*, TKHK/KMK timeshare law, *Şahit Numune*, *Lojman*) that most global PMS vendors miss, and that is a real differentiator against ElektraWeb. Its weaknesses are typical for a Step-1 catalog that grew by accretion:
- It does not separate *what exists in the domain* from *what ships at Beta*.
- It states the right ERP boundary as a slogan rather than a contract.
- It treats the hardest parts of a replacement (cutover proof, offline operation, reports, e-document ownership) as implicit.

Fix those structural items and the catalog becomes a safe foundation for Step 2.
