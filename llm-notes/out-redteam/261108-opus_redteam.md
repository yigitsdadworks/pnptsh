# PANOPTES — Red-Team Review of Step 1 (Master Catalog of Departments, Positions, Tools & Screens)

| Field | Value |
| :--- | :--- |
| **Document under review** | `FINAL_PRODUCT_OUTLINE.md` (Step 1 — Master Catalog) |
| **Reviewer role** | Principal Hospitality Enterprise Architect & Red-Team Reviewer |
| **Review date** | 2026-11-08 |
| **Scope constraint** | Only `FINAL_PRODUCT_OUTLINE.md` was read. No other drafts, archives or folders were consulted. Every finding below comes from that file plus general knowledge of the industry and of Turkish regulation. |
| **Review posture** | Adversarial. The goal is to find what breaks the catalog before Step 2 (flows, wireframes, schemas) locks it in. |

---

## 0. TL;DR — The Ten Things That Matter Most

1. **The catalog's own numbers are wrong.** The summary claims **77 screens** and **88 positions**. Its own per-prefix breakdown adds up to **106**. Counting the actual screen rows gives **113**. Counting position rows gives **99** (about 115–125 distinct titles once compound rows like "Head Bartender & Bartender" are split). Correct this before anyone outside the team sees the document.
2. **Strong on Turkish compliance, weak on vertical focus.** The catalog natively covers PMS, CRS, RMS, Channel Manager, S&C, POS, KDS, Spa, Clinic EMR, Recreation, WMS, a full statutory ERP, Payroll, Timeshare, HOA, a Guest App, a Kiosk and IPTV. That is roughly **ten product categories**. Oracle, Mews and Elektra each needed 10–25 years for a subset of this. **Step 2 cannot proceed without per-screen layering (L0–L4).**
3. **The Turkish resort reservation office is modeled as a call center.** In a coastal all-inclusive, most reservation work is tour-operator voucher processing (XML/EDI/e-mail import, contract **price-check**, SPOs, stop-sale/release broadcasts, agency reconciliation). The catalog has no screen for any of it. **This is the biggest domestic blind spot.**
4. **Platform plumbing is close to absent.** There is no RBAC role/permission designer, no operational Report Center, no template/letter designer, no data-migration studio, no KVKK DSAR/retention console, no master code tables, no chain template inheritance, and no shift logbook. Every competitor has these, and without them nobody can go live.
5. **There is no Security / Safety / Risk department.** A resort with 3,000 guests, beaches, pools, ziplines and kids clubs has no incident/accident reporting, guard tour, visitor/contractor control, master-key control or evacuation muster roster.
6. **Direct revenue tools are missing.** There is no Internet Booking Engine, no GDS/metasearch, no pre-arrival upsell, no loyalty program, no gift cards/vouchers and no health-club memberships. This is fatal for the **boutique and city** segments the catalog says it serves.
7. **The scope traps are native statutory payroll, native statutory ERP/e-Defter, native clinic EMR, and native IPTV/kiosk firmware-level UX.** Each one is a regulatory treadmill or a hardware-vendor dependency. Integrate, then decide later whether to own them.
8. **Several hard-coded "guards" are legally or operationally fragile.** Examples: post-checkout contingent card holds, the minor waiver treated as a liability shield, the ISO 11088 DIN calculator, Wi-Fi presence auto-clearing of excursion roll-calls, a hotel-side U-ETDS push, and `Code 351` cited as a health-tourism exemption. Each needs legal sign-off, or should change from **hard block** to **advisory**.
9. **Screen granularity is uneven.** Some IDs combine 3–4 distinct jobs with different users, devices and approvers (`OPS-03`, `GX-01`, `WMS-01`, `WMS-09`, `PMS-13`, `PMS-14`, `EXEC-01`). Meanwhile entire daily workflows have no screen at all: checkout, FO cashier close, income audit, general cashier, AP payment run, guest laundry, wake-up calls.
10. **The genuine wedges are real and defensible.** These are: the cross-module data joins (allergy → POS → KDS → menu; CMMS → OOO → HK; HK ↔ FO turnover wave), Turkish fiscal/statutory depth, child age in completed months, package allowance splitting by VAT and USALI, the Lock-Off DAG, thermal-specific workflows (Aile Banyoları, gender schedules), blind receiving with a 3-way GİB match, and Maker-Checker with an audit hash-chain. **Protect these and cut around them.**

---

## 1. EXECUTIVE VERDICT & MACRO ASSESSMENT

### 1.1 Verdict

| Dimension | Grade | Comment |
| :--- | :---: | :--- |
| **Vision & domain depth** | **A-** | Unusually deep domestic regulatory and operational knowledge (KBS, GMP3 ØKC, e-Adisyon, Gider Pusulası, Senet, TKHK cooling-off, KMK voting, TİTCK congress splits, Kur Farkı). It reads like it was written by people who have worked a Friday turnover in Antalya. |
| **Structural consistency** | **B-** | Every department follows the same Department → Positions → Tools → Screens → Competitor template, which is excellent. However, screen ID prefixes don't match owning departments, numbering has gaps, many screens reference roles that are never defined, and the headline counts are wrong. |
| **Completeness (operational coverage)** | **C+** | Strong on the exotic, weak on the mundane. It covers butchery market-value allocation and Coravin oxidation timers, but has no checkout screen, no wake-up calls, no guest laundry, no report center, no security department and no booking engine. |
| **Scope discipline / deliverability** | **D** | No per-screen prioritization. Ten product categories are treated as one release horizon. "Composable" is used to justify breadth rather than to sequence it. |
| **Segment fit claim ("boutique → mega-resort")** | **C** | Excellent for Turkish AI, thermal and timeshare mega-resorts. Under-served for boutique and city-business hotels (see 1.4). |
| **Step-2 readiness** | **C** | Usable as a north-star inventory. Not yet usable as a specification baseline until the integrity fixes and layering in Section 5 are applied. |

**Overall: B- as a vision catalog. C as a Step-2 baseline.** Fix integrity, add a platform layer, add the missing mundane screens, tier everything, and move four domains from "build" to "integrate first". After that it becomes a credible blueprint.

### 1.2 Catalog Integrity Audit (Counts Do Not Reconcile)

| Prefix family | Claimed in §4 | Actually listed | Screen IDs found |
| :--- | :---: | :---: | :--- |
| `EXEC` | 8 | **8** | EXEC-01, 02, 03, 04A, 04B, 04C, 05, 06 |
| `PMS` (incl. CRS/RMS) | 16 | **21** | PMS-01-CFG, 12, 12-PKG, 12-AGE, 11 · 02, 15, 02-RES, 02-WL · 14, 08, 13, 14-CORP · 01, 03, 04, 05, 06, 07, 10 · 09 |
| `OPS` | 6 | **6** | OPS-01, 02, 03, 04, 05, 05-PM |
| `FNB` | 10 | **10** | FNB-01…10 |
| `SPA` | 10 | **10** | SPA-01…10 |
| `GX` | 9 | **10** | GX-01…10 |
| `WMS` | 9 | **9** | WMS-01…09 |
| `TS` | 11 | **12** | TS-01…12 (TS-09 sits in Dept 08) |
| `FIN` | 11 | **11** | FIN-01…11 |
| `HR` | 8 | **8** | HR-01…08 |
| `APP / KSK / TV` | 8 | **8** | APP-01…06, KSK-01, TV-01 |
| **Total** | **"77"** (breakdown sums to **106**) | **113** | No ID appears twice, so the "shared screens counted once" footnote does not explain the gap. |

| Positions | Claimed | Actual |
| :--- | :---: | :---: |
| Position rows across Depts 01–17 | 88 | **99** (6+3+4+5+6+8+6+4+9+7+7+4+6+4+7+7+6) |
| Distinct titles if compound rows are split | — | **~115–125** |
| External / guest personas | 3 | 3 (plus 2 external-reader roles in Dept 01/16: Board Member, Sworn CPA) |

**Other integrity defects:**
- **Prefix ≠ owning department.** `PMS-01-CFG` sits in Dept 02. `OPS-03` sits in Dept 06. `TS-09` sits in Dept 08. `WMS-05/06/07` sit in Dept 10. `GX-04` sits in Dept 11. `FNB-04` (tenant leasing, which is really a finance/real-estate function) sits in F&B. This is fine **if** prefix means "bounded context / module" and department means "primary consumer", but the document never says so. Step-2 engineers will read it as ownership.
- **Numbering gaps and drift.** PMS runs 01…15 with suffixes scattered across five departments. TS-09 is displaced. EXEC-04 is split A/B/C while other composite screens are not.
- **Screens reference roles that are never defined in any Positions table:** *Banquet Captain, Buffet Chef, Buffet Runner, Expo, Quality Manager, Spa Supervisor, Head Therapist, Locker Supervisor, Pool Tech, Hydrotherapy Tech, Animator, Rental Shop Manager, Binding Tech, Shuttle Driver (partially), Security (generic), B2B Finance, Treasury (as a role), Kiosk (as a role)*. Since RBAC will be generated from these tables, **every referenced role must be defined or the permission model will have holes.**
- **Typos and formatting.** "Laundry Manager &RFID/Linen Operator". Inconsistent F-key assignments: F3–F9 are used, but F1, F2 and F10+ are unassigned and there are no global hotkeys for search, POS or room status.

### 1.3 Macro Strengths vs. Macro Weaknesses

| Macro strengths | Macro weaknesses |
| :--- | :--- |
| Consistent per-department template, so it can be machine-converted into an RBAC matrix and a screen registry. | Mixes abstraction levels: GL account numbers, millisecond SLAs, ClickHouse and specific legal articles sit inside screen names. A catalog should name capabilities. Statute numbers belong in the parameter registry and SLAs in the NFR doc. |
| The access-mode taxonomy (Named Seat / Shared Shift Terminal / Mobile Field Device) is a licensing and UX insight most competitors lack. | No layering, MVP or pack marker **per screen**. Pack tags exist only per department. |
| Cross-module joins are designed in from day one, which is the real anti-fragmentation thesis. | Operational ("happy-path workspace") bias. Setup, master data, reporting and integration screens are systematically missing. |
| Turkish statutory depth is a true moat versus Mews, Opera and Cloudbeds. | Turkish resort archetype bias. Boutique and city business are claimed but under-modeled. |
| Competitor mapping on every screen supports sales positioning. | Competitor claims are sometimes strawmen (see 1.5 #9) and will be rebutted in live sales by GMs who know ElektraWeb and Sedna well. |

### 1.4 Segment-Fit Matrix (Does the catalog serve the segments it claims?)

| Segment | Fit | What breaks |
| :--- | :---: | :--- |
| **Boutique / small independent (15–80 rooms)** | 🔴 **Poor** | No IBE, no simple channel-manager-lite path, no PBX/wake-up, no "one-person front desk" mode (reception, cashier, night audit and concierge are the same human), no setup wizard sized for a 2-hour onboarding. 113 screens is cognitive overload. Needs a **Lite persona bundle** of about 15 screens. |
| **City business / MICE (150–500 rooms)** | 🟠 **Medium** | Missing GDS (Sabre/Amadeus/Travelport), TMC/corporate booking tools, Day Delegate Rate (DDR) meeting packages, sales CRM pipeline, loyalty, PBX/call accounting, wake-up calls, IATA commission settlement, health-club memberships. |
| **Coastal all-inclusive mega-resort (Antalya/Bodrum/Side)** | 🟢 **Strong, with critical gaps** | Missing TO voucher import & price-check, SPO management, agency reconciliation/invoicing, AI consumption costing, à-la-carte quota rules, animation team operations, airport transfers, aquapark/beach ops, resort infirmary. |
| **Thermal / wellness (Afyon, Kızılcahamam, Pamukkale, Yalova)** | 🟢 **Strongest wedge** | Missing Legionella/thermal water safety logs, SGK-contracted thermal cure billing *(verify: MEDULA/SGK kaplıca contracts)*, spa intake forms, memberships. |
| **Ski (Uludağ, Palandöken, Kartalkaya, Sarıkamış)** | 🟠 **Medium** | Has rental and DIN. Missing lift-pass sales/integration (Skidata/Axess), ski school group/private lesson scheduling, instructor roster, ski-room/boot-dryer locker ops beyond a widget. |
| **Timeshare / residence / condo-hotel** | 🟢 **Deep but legally fragile** | Missing OPC/tour generation, sales QA/verification, rep commission & clawback on cancellation, exchange-network integration (RCI/Interval), TKHK Art. 18 *nama yazılı* per-instalment Senet rule. |
| **Multi-property chain / management company** | 🟠 **Medium** | No config template inheritance, no cross-property guest/central reservations screen, no management-fee/owner reporting, no central purchasing consolidation. |

### 1.5 Top Structural Risks

| # | Risk | Severity | Why it matters |
| :---: | :--- | :---: | :--- |
| 1 | **No per-screen layering.** | 🔴 Critical | Step 2 will wireframe 113+ screens at the same depth, so the team spends 70% of design effort on the bottom 30% of value. |
| 2 | **"Build everything native" across ERP, payroll, EMR and IPTV.** | 🔴 Critical | Each is a regulated, frequently changing domain. Turkish payroll parameters change at least twice a year (minimum wage, SGK caps, incentives, BES). e-Defter/e-document schemas change, and health information systems need MoH alignment. |
| 3 | **Platform plumbing is missing** (RBAC designer, reports, templates, migration, KVKK). | 🔴 Critical | Without these no hotel can go live, and no competitor deal can be won because data migration is the first question asked. |
| 4 | **TO reservation pipeline is missing.** | 🔴 Critical (Turkey) | It is the daily core of coastal-resort reservation offices. ElektraWeb and Sedna win on it today. |
| 5 | **No Security/Safety/Risk domain.** | 🟠 High | Duty-of-care, insurance and liability exposure. Also a selling point for chains with brand-standard audits. |
| 6 | **Hard-block guards on frontline flows** (allergy, child age, guardian tap, gender sweep, maker-checker). | 🟠 High | Correct intent, but a hard block with bad data at peak means a 40-family queue at reception or a stalled restaurant line. Each guard needs a fast, audited override path. |
| 7 | **Legal citations hard-coded in UI and logic.** | 🟠 High | If one is wrong or amended, the screen name, logic and training are all wrong. Some appear incorrect today (Appendix A). |
| 8 | **Fixed-semantics 4-window folio.** | 🟠 High | Window 3 = clinical tax-exempt and Window 4 = sponsor/HOA is resort-specific. City hotels need N flexible windows (company/guest/PM/agency), and Opera supports 8. Make windows configurable, with *purpose templates*. |
| 9 | **Competitive strawmen.** | 🟡 Medium | Book4Time and TAC support equipment resources and cleanup buffers. Opera Cloud natively supports component (lock-off) rooms and package allowances/breakage. ElektraWeb already has child-age tables, KBS, AI wristbands, stock and spa. Overclaiming costs credibility in Turkish sales cycles. |
| 10 | **Undefined roles and module-ownership ambiguity.** | 🟡 Medium | This will surface as RBAC holes and team-boundary disputes in Step 2. |

---

## 2. WHERE WE ARE THIN (BLIND SPOTS, MISSING POSITIONS, TOOLS & SCREENS)

### 2.1 Cross-Departmental Blind Spots (affect every department)

#### 2.1.1 Platform & Configuration Layer (the "invisible 30%")
The catalog is almost entirely *operational workspaces*. Real PMS/POS/ERP products spend 30–40% of their screens on configuration, master data, and administration. None of the following exists:

| Missing capability | What competitors have | Proposed ID | Why it's non-negotiable |
| :--- | :--- | :--- | :--- |
| **RBAC Role & Permission Designer** (role templates, field-level masking, property/outlet scoping, delegation, time-bound grants) | Opera *Role Manager*, Mews *Permissions*, Elektra *Yetki Grupları* | `EXEC-07` | EXEC-04A covers seats/terminals, not *what a role can do*. Maker-Checker thresholds and break-glass also need a permission model. |
| **Operational Report Center & Scheduler** (library of 150–300 standard reports, parameterized, PDF/Excel, scheduled email distribution) | Opera *Reports*, Elektra *Raporlar* | `EXEC-08` | EXEC-02 BI is analytical. Hotels also run on **printed lists**: arrivals, in-house, departures, police list, cashier report, manager report, HK status, high balance, trace report, VIP list, birthday list, allergy list for kitchen. |
| **Template & Communication Designer** (confirmation letters, pre-arrival, reg card, folio/invoice layouts, BEO print, WhatsApp/SMS/email templates, multi-language including RTL Arabic) | Opera *Confirmation Letters*, Mews *Email templates* | `EXEC-09` | Every outbound document and message in the catalog depends on it. |
| **Data Migration & Bulk Import Studio** (Opera / Elektra / Sedna / Protel profile, reservation, AR, stock, and history import with mapping & validation) | Vendor PS tooling | `EXEC-10` | The first question in every competitive sale is "how do we migrate?" |
| **KVKK / GDPR Privacy Console** (DSAR intake, erasure/anonymization, retention schedules, VERBİS data inventory, consent ledger, cross-border transfer register under amended KVKK Art. 9) | Mostly absent, a wedge if built | `EXEC-11` | The Legal & Compliance Officer is a defined position with **no screen**. Special-category health data (Dept 12) and biometrics/ANPR raise the stakes. |
| **Master Code Tables** (market segments, source/channel codes, reason codes for void/rebate/cancel/room move, transaction codes, payment methods, titles/nationalities, room features) | Opera *Configuration*, Elektra *Tanımlar* | `EXEC-14` | RMS, USALI, reporting, and audit all hinge on clean codes. |
| **Chain / Multi-Property Template & Config Inheritance** (golden config, property overrides, push/compare/diff) | Opera Cloud *Templates* | `EXEC-12` | Multi-tenant claim is hollow without it. |
| **Alert, Notification & Escalation Rules Matrix** (who gets which P1/P2, quiet hours, on-call duty manager) | HotSOS escalation | `EXEC-13` | 15-min SLAs, Maker-Checker, BMS alerts, and allergy alerts all need routing. |
| **Cross-Department Shift Logbook / Handover (Nöbet Defteri)** | Opera *Logbook*, Alice, Flexkeeping | `OPS-00` | The most-used paper artifact in every hotel. Duty manager, FO, HK, Engineering, and Security handovers. |
| **Global Search & Command Palette** (guest, room, reservation, folio, PO, asset, staff) | Mews, Opera Cloud search | Platform feature | 113 screens without global navigation means frontline staff get lost. |
| **Integration Marketplace / API & Webhook Console** (keys, scopes, sandbox property, partner apps) | Mews *Marketplace*, Opera *OHIP* | `EXEC-06B` (split from EXEC-06) | Required if you adopt the "integrate first" recommendations in §3. |
| **Tenant Exit / Data Portability Export** | Rarely offered | Platform feature | KVKK, enterprise procurement, and trust. |

#### 2.1.2 Missing Department: **Security, Safety & Risk** (recommend Dept 19)
Only the "Main Gate Security & ANPR Officer" exists, and it sits inside Concierge.

| Missing positions | Missing tools | Missing screens (proposed) |
| :--- | :--- | :--- |
| Security Manager (*Güvenlik Müdürü*; 5188 private security law), Security Supervisor, Patrol Guard, CCTV/Control-Room Operator, Fire Safety & Emergency Officer, Beach/Pool Safety Lead (could be shared with Dept 11), Loss-Prevention Officer | Guard-tour NFC checkpoints; incident/accident capture with photos & witnesses; master/grand-master key issue log; visitor/contractor/delivery passes; emergency headcount by building, including guests needing evacuation assistance; CCTV/alarm event read-only adapter | `SEC-01` Incident, Accident & Insurance Claim Register · `SEC-02` Guard Tour & Patrol Compliance · `SEC-03` Visitor, Contractor & Delivery Access · `SEC-04` Key & Badge Control (master keys, staff badges, kill-switch link to HR-08) · `SEC-05` Emergency Evacuation & Muster Roster · `SEC-06` Safe Deposit Box Register (could live in FO) |

Also missing: **Resort Infirmary / Hotel Doctor (*Revir*)**, which is distinct from the Dept 12 health-tourism clinic. Almost every AI resort has a nurse and on-call doctor, often outsourced to a private hospital. It needs first-aid logs, doctor-visit charges to folio or third-party billing, and medical incident linking to `SEC-01`. Proposed: `MED-01`.

#### 2.1.3 Missing Domain: **IT & Infrastructure Operations**
"IT / Platform Administrator" is the only IT role, and the following classic PMS interfaces are absent:
- **PBX / Call Accounting interface**: call charges to folio, room DND, message-waiting lamp, room-status-by-phone codes for HK, wake-up calls. Still standard in city hotels.
- **Wi-Fi / HSIA captive portal & 5651 logging**: Turkish Law No. 5651 requires public-hotspot providers (hotels) to keep internet access logs. This is a classic domestic compliance item not mentioned anywhere.
- **IPTV/PMS interface, energy-management room-controller (GRMS) interface, minibar interface**: these should be modeled as interfaces in EXEC-06 rather than as native screens.
- **IT helpdesk / asset inventory** for staff devices, terminals, and printers. Can reuse CMMS asset model.
- Missing positions: IT Manager, IT Support Technician.

#### 2.1.4 Missing Domain: **Marketing, Loyalty & Direct Commerce**
The DOSM is the only marketing-adjacent role. Missing:
- **Positions:** Marketing Manager, CRM/Loyalty Manager, Digital Marketing & Social Media Specialist, PR/Communications, Sales Coordinator, Wedding Sales Manager.
- **Screens:** `MKT-01` Segmentation & Campaign Manager (İYS-compliant), `MKT-02` Loyalty / Repeat-Guest Program (points, tiers, recognition benefits, separate from timeshare ClubPoints), `MKT-03` Gift Card & Voucher Ledger (spa/dining/stay vouchers; liability accounting; cross-property), `MKT-04` Pre-Arrival Upsell & Merchandising Engine (room upgrades, early check-in, transfers, spa, à-la-carte; the Oaky/UpgradeSuite category and one of the highest-ROI modules in hospitality).

#### 2.1.5 Missing Cross-Cutting Concepts
| Concept | Gap |
| :--- | :--- |
| **Reason codes everywhere** | Voids, rebates, room moves, cancellations, comps, OOO, and complaints all need coded reasons for audit and analytics. Mentioned implicitly, never cataloged. |
| **Comp / Allowance / Rebate management** | There is no "house use / complimentary / F&B comp authority" matrix screen. This is a classic revenue-leak area that the Internal Auditor role would need. |
| **Accessibility** | No guest accessibility needs on profiles (mobility, hearing), accessible-room inventory attributes, or evacuation-assistance list. |
| **Multi-language guest content** | Turkish resort guest mix is DE/RU/EN/AR/PL/UK/NL. App, TV, kiosk, and menus need a **content CMS** (`CMS-01`) with RTL support. |
| **Offline / degraded-mode procedures** | The 7-day offline license lease is mentioned, but there are no **degraded-mode screens**: offline POS queue, KBS retry queue, e-Arşiv backlog, key-encoding fallback, paper-backup print of in-house list. |
| **Sustainability / ESG reporting** | Energy, water, waste per occupied room. Green Key / Yeşil Yıldız. Türkiye's Ministry-led sustainable tourism certification program *(verify current mandatory timeline for accommodation establishments)*. Chain ESG disclosure. Absent. |
| **Quality & Brand Standards** | No Quality Manager role (referenced in GX-10 but undefined), no LQA/brand audit checklists, no ISO/TSE audit trail, no mystery-shopper tracking. |
| **Owner / Management Company reporting** | The Board Member persona sees "owner yields", but there is no management contract fee engine (base fee % of revenue, incentive fee % of GOP/AGOP) and no owner reporting pack. |

---

### 2.2 Department-by-Department Gap Analysis

> Legend: **P** = missing position · **T** = missing tool/utility · **S** = missing screen · **G** = granularity problem

#### Dept 01 — Executive Management, Platform Administration & Governance
- **P:** **Rooms Division Director**, **Resident Manager / Hotel Manager (*Otel Müdürü*)**, **Executive Assistant Manager**, **Quality Manager (*Kalite Müdürü*)**, **Sustainability / Environmental Officer**, **Asset Manager (owner-side)**. These are standard org-chart positions in Turkish 5-star resorts and chains.
- **T:** Delegation-of-authority matrix (who approves what, when the GM is asleep). Night-time Maker-Checker routing to Duty Manager with lower thresholds. Data-privacy tooling.
- **S:** `EXEC-07` RBAC designer, `EXEC-08` Report Center, `EXEC-09` Templates, `EXEC-10` Migration, `EXEC-11` KVKK Console, `EXEC-12` Chain Templates, `EXEC-13` Alerts, `EXEC-14` Master Codes, `FIN-16` Management Fee & Owner Pack.
- **G:** `EXEC-01` combines a **morning flash** (static, yesterday-actual, printable, emailed at 07:00) with a **live command center** (real-time, wall screen). Different cadence, audience, and caching model, so split into `EXEC-01A Flash` and `EXEC-01B Live Ops Wall`. `EXEC-06` mixes business-integration monitoring (OTA, e-Fatura, KBS) with device/edge fleet health, so split into `EXEC-06A Integration Hub` and `EXEC-06B Device & Edge Fleet`.

#### Dept 02 — Revenue Management, Pricing & Distribution
- **P:** **Contracting Manager (*Kontrat Müdürü*)** (in the Turkish resort market, contracting is often a distinct function from revenue). **Pricing / Rate Loader**.
- **T:** Demand forecast (by segment/room type/LOS). Pickup & pace with STLY comparison. Group displacement evaluator (named in the position text, no tool). Overbooking/wash model. Rate-shopping configuration (comp set definition). Promotion and promo-code engine. Stop-sale/release broadcaster to TOs.
- **S (configuration gaps):**
  - `PMS-12-RTE` **Rate Plan, Derived-Rate & Rate-Hierarchy Setup** (BAR-linked derivations, member/corporate/package derivations, rate validity, sell limits). PMS-12 is a grid, not the place to define rate plans.
  - `PMS-12-POL` **Cancellation, Deposit & Guarantee Policy Studio** (policy sets per rate/season/channel). Referenced in PMS-02-RES, never configured anywhere.
  - `PMS-12-CAL` **Season, Event & Demand Calendar**.
  - `PMS-12-FC` **Forecast, Pickup/Pace & Segmentation Analytics**.
  - `PMS-12-GRP` **Group Displacement & Group Pricing Evaluator**.
  - `WEB-01` **Direct Booking Engine (IBE)** with promo codes, member rates, package/add-on cart, 3DS, multilingual. **Its absence is the single largest gap for non-resort segments.**
  - `PMS-11` should explicitly include **GDS** and **metasearch** (Google Hotel Ads/Free Booking Links, Trivago) connectivity, or these should be separate integrations.
- **G:** `PMS-12` combines rate editing, restriction toggles, bid-price hurdles, comp-set display, and Lock-Off availability. That is acceptable as a power-user grid, but define **view modes** (Rates / Restrictions / Hurdles / Availability) to keep it usable. `PMS-01-CFG` (topology) should move to Dept 01 configuration or Dept 05. Revenue doesn't own building topology.

#### Dept 03 — Central Reservations, Call Center & Individual Sales
**Core critique: this department is modeled for a chain call center, not for the Turkish resort reservation office.**
- **P:** **Reservation Operations / TO Voucher Clerk (*Rezervasyon Operasyon Sorumlusu*)**, **Reservations Manager** (distinct from CRO manager in non-chain hotels), **Group Reservations Coordinator**.
- **T:**
  - **TO / Wholesaler Reservation Inbox:** XML/EDI ingestion from tour operators and bedbanks (e.g., via Juniper/Sejour/Paximum-type connectors), plus e-mail/PDF voucher parsing.
  - **Contract Price-Check Engine (*Fiyat Kontrol*):** recomputes each incoming voucher against the loaded contract, EB tier, SPO, child policy and free-night rules, then flags under-/over-priced vouchers before arrival. **This is the #1 revenue-leak control in Turkish resorts.**
  - **Name-change / amendment diffing** for TO amendments.
  - **Advance deposit due-date follow-up** for direct bookings.
  - **Duplicate reservation detection** across channels.
- **S:** `PMS-14-INB` **TO Reservation Inbox, Price-Check & Discrepancy Queue** · `PMS-02-DEP` **Advance Deposit Ledger & Due Follow-Up** · `PMS-02-GRP-PU` **Group Pickup vs. Block Monitor** (may sit inside PMS-08).
- **G:** `PMS-15` (CRO workbench) is overbuilt for most tenants. The softphone, WhatsApp carousel, payment telemetry and commission ticker are four products. For most hotels, CTI screen-pop plus pay-by-link inside `PMS-02` is enough. Keep PMS-15 as an L2 add-on for CRO-heavy chains.

#### Dept 04 — Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
- **P:** **Banquet Manager**, **Banquet Captain** (referenced, undefined), **Banquet Server / Casual Labor (*Ekstra Personel*)**, **Banquet Houseman / Setup Crew**, **AV Technician**, **Wedding Sales Manager**, **Sales Coordinator**, **Contracting Manager** (if not in Dept 02).
- **T:**
  - **Sales CRM** (accounts, contacts, activities, sales calls, site inspections, pipeline stages, lost-business tracking).
  - **SPO (Special Promotion Offer) management** for tour operators.
  - **Agency invoicing & reconciliation (*Acenta Mutabakat*)**.
  - **Day Delegate Rate (DDR) / meeting package** builder.
  - **Banquet check / event folio**, guaranteed vs. actual covers billing.
  - **Casual labor scheduling** for events.
  - **Function-space yield** (revenue per available space-time).
- **S:** `SLS-01` **Sales CRM: Accounts, Activities & Pipeline** · `PMS-14-SPO` **SPO, Stop-Sale & Release Broadcaster** · `SLS-02` **Banquet Operations: Setup Sheets, Staffing & Banquet Check** · `SLS-03` **B2B Agency Extranet & Rooming-List Portal** (removes the "messy Excel" problem at the source) · `FIN-12A` **Agency Statement, Reconciliation & Commission Settlement**.
- **G:** `PMS-14` combines contract entry, allotment/release monitoring, EB cash ledger and name-swap guard, which are three different users and cadences. Split into `PMS-14A Contract Loading`, `PMS-14B Allotment & Release Monitor` and `PMS-14C EB Advance Ledger`. `PMS-13` combines the space diary, BEO editor and menu builder, so split the diary (sales) from the BEO editor/broadcast (ops).

#### Dept 05 — Front Office, Reception, Cashiering & Night Audit
Mostly right-sized at the core, but several daily screens are missing.
- **P:** **Night Manager** (distinct from auditor in larger hotels), **Doorman / Greeter**, **Guest Service Agent (combined FO/concierge for boutique)**, **Reservations-at-Desk agent** for small hotels.
- **T:** Electronic registration card with e-signature at the desk (signature pad/tablet). Queue-room management (arrived, room not ready). Day-use / late-checkout pricing. Credit-limit / high-balance monitor. Pre-auth expiry tracker. Walk-in flow. Invoice correction/cancellation workflow (e-Arşiv cancellation windows, iade faturası).
- **S:**
  - `PMS-03-OUT` **Departure Console: Express, Mass & Group Checkout**. Checkout is currently smeared across PMS-05/06/TV-01 with no owner screen.
  - `PMS-06-CLS` **FO Cashier Shift Open/Close, Float & Blind Drop**. FNB-07 covers waiters, but nothing covers FO cashiers, who handle the most cash and FX.
  - `PMS-10-IA` **Income Audit Workbench (morning after Night Audit)**: PMS vs. POS Z-reports, rebate/comp review, rate-check, package-allowance verification. The Income Auditor exists as a role but has no home screen.
  - `PMS-17` **Wake-up Calls, Guest Messages, Traces & Guest Locator**.
  - `PMS-18` **Arrivals / In-House / Departures Operational Lists** (filterable, printable). Could be satisfied by `EXEC-08` plus saved views.
  - `SEC-06` **Safe Deposit Box Register** (or FO-owned).
  - `PMS-05-HIST` **Folio History, Invoice Reprint & Correction**.
- **G:** `PMS-05` 4-window folio with **fixed semantics** should become **N configurable windows with purpose templates** (resort template = current 4; city template = Guest / Company / PM / Agency). `PMS-03` should not *block* check-in on a child-age discrepancy at peak. Route it to a post-check-in correction queue with automatic rate re-pricing.

#### Dept 06 — Concierge, Guest Relations, Bell Desk, Valet & Transport
- **P:** **Transfer / Transport Coordinator**, **Driver / Chauffeur**, **Doorman**, **Language-specific Guest Relations (RU/DE/AR desks)**, **Lost & Found Custodian** (often HK or Security).
- **T:** Airport transfer scheduling with flight-number tracking (delay alerts that auto-adjust pickup and room-readiness priority). Shuttle timetable. VIP amenity ordering (cross-dept with F&B and HK). Birthday/anniversary/honeymoon setups. Complaint categorization taxonomy.
- **S:** `GX-11` **Airport Transfer, Flight Tracker & Shuttle Scheduler** (the department title says "Transport" but has no transport screen) · `GX-12` **Lost & Found Register** (split from GX-01; needs chain-of-custody, retention period, disposal, shipping to guest) · `GX-13` **VIP, Amenity & Special-Occasion Setup Orders** · `OPS-05-FLT` (see Dept 08) for vehicles.
- **G (critical):** `OPS-03` combines **four roles, three device types and three domains**: luggage custody, valet, gate/ANPR security and key safe. Split into `OPS-03A Bell & Luggage`, `OPS-03B Valet & Key Safe` and `SEC-03 Gate, Visitor & ANPR` (move to Security). `GX-01` combines concierge bookings, PBX dispatching, messaging inbox and lost & found. Split Lost & Found out, and move PBX telephony functions to `PMS-17`.

#### Dept 07 — Housekeeping, Room Inventory, Public Areas & Laundry
- **P:** **Assistant Executive Housekeeper**, **Houseman / Corridor Attendant (*Holcu*)**, **Turndown Attendant**, **Linen Room Attendant**, **Tailor / Seamstress (*Terzi*)**, **Florist**, **Guest Laundry / Valet Attendant**.
- **T:** Guest laundry & dry-cleaning (itemized lists, pickup/delivery, folio posting). Deep-clean rotation program. Turndown program. Guest loan items (cribs, adapters, irons, humidifiers). Amenity par & consumption. Minibar configuration (priced vs. free AI minibar replenishment-only mode). Outsourced linen vendor weight-invoice reconciliation. Room inspection checklist designer. Risk-based (sampled) demirbaş audits instead of auditing every checkout.
- **S:** `OPS-06` **Guest Laundry & Valet Dry-Cleaning** (a revenue line in USALI "Other Operated Departments" / minor ops) · `OPS-07` **Deep-Clean Rotation, Turndown & Project Cleaning Planner** · `OPS-08` **Guest Loan-Item Register** · `OPS-09` **HK Configuration: Sections, Credits, Task Sheets & Inspection Checklists**.
- **G:** `OPS-02` four-tab card is right. Make the demirbaş tab **conditional** (residence units or sampled audits) so it doesn't slow every departure clean.

#### Dept 08 — Technical Services, Engineering, Utilities & Grounds
- **P:** **Energy Manager**, **Gardener / Landscape Supervisor (*Bahçıvan*)**: the department title includes "Grounds" but there are no grounds positions. Also **Pest Control Coordinator**, **Pool Technician** (referenced in SPA-08, undefined), **Electronics / Low-Voltage Technician**, **Painter**, **Locksmith**, **Fleet Mechanic**.
- **T:** **Legionella & water-safety program** (hot/cold outlet temperature logging, dead-leg flushing, shower-head descaling, risk assessment). **This is critical for thermal resorts with 40–60°C geothermal water and cooling towers**, and it is entirely absent. Also: permit-to-work (hot work, working at height, confined space), contractor/vendor management in CMMS, energy & water per occupied room, fleet maintenance (shuttles, buggies, golf carts, boats), pest-control visit log, landscaping/irrigation schedules, beach cleaning.
- **S:** `OPS-05-LEG` **Legionella & Water-Safety Log** · `OPS-05-NRG` **Energy, Water, Waste & ESG Dashboard** · `OPS-05-FLT` **Fleet & Vehicle Maintenance & Fuel** · `OPS-05-PTW` **Permit-to-Work & Contractor Register** · `OPS-05-GRD` **Grounds, Landscaping & Pest-Control Planner**.
- **G:** `OPS-05-PM` mixes the PM calendar with live telemetry. Split them, because telemetry belongs with BMS/energy (`OPS-05-NRG`). `TS-09` M-Bus billing is misplaced here and is a niche residence feature (see §3).

#### Dept 09 — F&B Service, Bars, Banquets, Room Service & Retail
- **P:** **Assistant F&B Manager**, **Bar Manager**, **Banquet Manager / Captain / Servers** (the title says Banquets, but no banquet staff exist here or in Dept 04), **Food Runner / Busser (*Komi*)**, **Barista**, **Outlet Cashier**, **Room-Service Order Taker** (partially covered).
- **T:**
  - **POS master data:** menu/PLU, modifiers/condiments, combos, price levels by outlet/time (happy hour), tax mapping, printer/KDS routing.
  - **All-Inclusive consumption logging & cost-per-AI-guest** (zero-priced tickets with recipe depletion). This is fundamental for AI cost control and only implied.
  - **Meal-plan entry validation** at buffet restaurants (HB/FB/AI rights by wristband).
  - **À-la-carte quota rules** (e.g., "1 free à-la-carte per 7 nights, supplement thereafter").
  - **Outlet end-of-day / Z-report and sales-mix reports**.
  - **Comps and officer checks** (staff/management meals at outlets).
- **S:** `FNB-11` **Menu, PLU, Modifier, Price-Level & Routing Configurator** · `FNB-12` **Outlet End-of-Day, Z-Report & Sales-Mix** · `FNB-13` **All-Inclusive Consumption & Cost-per-Guest Monitor** · extend `FNB-10` with **meal-plan entry check** and **à-la-carte quota manager** modes.
- **G:** `FNB-01` is correctly broad (POS is always broad). `FNB-04` tenant leasing belongs in Finance/Real-Estate, not F&B.

#### Dept 10 — Culinary, Kitchens, Butchery, Pastry & Stewarding
- **P:** **Pastry Chef (*Pastane Şefi*)** (title mentions Pastry, but there is only a station), **Commis / Kitchen Helper (*Komi Aşçı*)**, **Kitchen Steward / Dishwasher (*Bulaşıkçı*)**, **Buffet Chef** and **Buffet Runner** (referenced, undefined), **Staff Cafeteria Cook**, **Baker**.
- **T:** **Forecast-driven production planning & prep lists** (from occupancy, meal-plan mix, BEOs and nationality mix; the core daily tool of an AI resort kitchen). Broader **HACCP daily logs** (fridge/freezer temps, cooking/reheating temps, cleaning schedules, frying-oil quality, pest log, supplier approval). Prep/day-dot label printing. Legally required allergen matrix printout for buffet display. Operating-equipment par counts (china/glass/silver) for stewarding.
- **S:** `WMS-10` **Production Planning & Prep-List Generator** · broaden `WMS-07` into **HACCP Daily Log Suite** (cook-chill and witness samples become tabs) · `FNB-14` **Stewarding Operating-Equipment Par & Chemical Log** (Chief Steward currently has no home screen) · allergen matrix print in `WMS-05`.

#### Dept 11 — Wellness, Thermal Spa, Hammam & Private Family Baths
- **P:** **Spa Supervisor / Spa Manager** (referenced), **Head Therapist** (referenced), **Fitness Instructor / Personal Trainer**, **Yoga/Pilates Instructor**, **Beautician / Hairdresser** (or leased), **Pool Technician** (referenced).
- **T:** **Health-club memberships** with recurring billing, freeze and access rules (city hotels often earn more from local members than from guests). Gift cards/vouchers. Spa intake/consultation health questionnaire (non-clinical contraindications: pregnancy, BP). Treatment BOM / back-bar product consumption. No-show & late-cancel fee policy. Spa service-menu configuration (durations, resource requirements, buffers, gender rules).
- **S:** `SPA-11` **Membership & Recurring Billing** · `SPA-12` **Spa Intake & Consent Forms** · `SPA-13` **Service Menu & Resource-Requirement Configurator** · gift cards via `MKT-03`.
- **G:** `SPA-08` (water quality + lifeguard) is fine. Consider making the lifeguard log a shared component reused by aquapark/beach in Dept 13.

#### Dept 12 — Medical Spa, Physical Therapy & Health Tourism Clinic
- **P:** **Medical Secretary / Patient Registrar**, **Clinical Dietitian**, **Medical Interpreter** (scheduled, but no role), **Balneotherapy Technician**.
- **T:** Integration with a **certified Health Information System (HBYS)** and the national health data exchange (e-Nabız/USS) where the clinic is a licensed facility *(verify licensing scope)*. Health-tourism authorization documents. Insurance/assistance company billing for foreign patients. SGK-contracted thermal cure billing *(verify MEDULA applicability)*.
- **S:** Gaps are minor because the bigger issue is *overshoot* (§3). Add `SPA-04B` **Foreign Patient Insurance & Guarantee-of-Payment Tracker**.

#### Dept 13 — Recreation, Kids Club, Adventure, Sports, Rentals & Entertainment
- **P:** **Animators / Show Team (*Animatör*)** (referenced, undefined), **DJ / Sound & Light Technician**, **Beach Attendant (*Plaj Görevlisi*: sunbeds/towels)**, **Beach Lifeguard**, **Ski Instructor / Ski School Manager**, **Water-Sports / Diving Instructor**, **Babysitter**, **Teen Club Leader**, **Tennis/Golf Pro**.
- **T:** Ski school (group/private lessons, instructor roster, level progression). Lift-pass sales/integration. Babysitting booking (vetted staff, billable, minimum hours). Court/tee-time booking (should reuse the 4D resource engine). Aquapark slide safety inspections & lifeguard rotation. Beach towel desk (reuse SPA-07 pattern). Animation team roster, rehearsal and show production. Excursions modeled as a **licensed agency concession** with commission settlement (see §3).
- **S:** `GX-14` **Ski School & Lift-Pass Desk** · `GX-15` **Generic Court / Tee-Time / Class Booking** (a thin skin over SPA-01's engine) · `GX-16` **Babysitting Service Booking** · extend `GX-05` with **Animation Team Roster & Show Production** · extend `GX-06` with **Beach/Sunbed & Towel Ops**.
- **G:** `GX-03` mixes zipline, ATV, climbing **and tennis**. Tennis is a court booking, not a waiver-gated activity, so move it to `GX-15`.

#### Dept 14 — Procurement, Central Warehouse, Receiving & Cost Control
- **P:** **Purchasing Clerk / Assistant**, **Warehouse Assistant / Picker**, **Receiving Supervisor** (maker-checker on dock), **Supplier Quality Auditor** (HACCP supplier approval).
- **T:** **Item master** with UoM conversions (case → kg → portion), pack sizes, and VAT/GL mapping. **Vendor master** with documents (tax plate, food-safety certificates, insurance), price contracts and validity. **Mobile cycle count / stock-take app.** Market-list / daily fresh order (*günlük pazar listesi*) for perishables. Consignment stock. Approved-supplier list.
- **S:** `WMS-11` **Item, UoM & Vendor Master with Price Contracts** · `WMS-12` **Mobile Stock-Take & Cycle-Count App** (WMS-08 entry sheet is desk-only) · `WMS-13` **Daily Market List & Perishables Order**.
- **G:** `WMS-01` mixes department **requisitions** (frequent, used by every department head) with the **RFQ/NPV bid matrix** (buyer-only). Split into `WMS-01A Requisition` and `WMS-01B Sourcing & PO`. `WMS-09` mixes spoilage, breakage, RTV and staff meals, which have four different approvers and GL treatments, so split into at least `WMS-09A Write-offs & Breakage` and `WMS-09B RTV`, and fold staff meals into `WMS-08`.

#### Dept 15 — Timeshare, Vacation Club & HOA
- **P:** **OPC / In-House Marketing & Tour Generation** (the engine of every timeshare operation), **Sales QA / Verification Officer** (post-sale verification call; consumer-protection evidence), **Exchange Coordinator** (RCI/Interval), **Owner Communications**.
- **T:** Tour generation and lead qualification. Gift/incentive tracking for tours. Rep commission with **clawback on cancellation**. Exchange-network deposit/confirmation integration. Resale listing marketplace. Owner arrears collections workflow (legal follow-up). **TKHK Art. 18 rule:** in consumer instalment sales, bills of exchange must be issued **separately per instalment and only as *nama yazılı***, otherwise they are void against the consumer. The Senet vault must enforce this.
- **S:** `TS-13` **OPC Tour Generation & Lead Desk** · `TS-14` **Sales Verification, Commission & Clawback** · renumber `TS-09`.

#### Dept 16 — Finance, Dual-Ledger Accounting, Treasury & Legal
- **P:** **General Cashier (*Ana Kasa / Genel Kasiyer*)** (receives FNB-07/PMS-06 drops, manages house banks/floats, prepares bank deposits; a critical cash-control role, absent), **Credit Manager**, **Purchasing/AP Clerk**, **Payroll Accountant** (if payroll stays native).
- **T:** AP vendor ledger, aging and **payment proposal/run**. General bank reconciliation for all accounts (MT940 is only applied to AR). Petty cash. Employee expense claims. Management-fee and owner reporting. IATA/TMC commission payables. Cost-center allocations beyond inter-company.
- **S:** `FIN-12` **General Cashier: House Banks, Drop Verification & Bank Deposit** · `FIN-13` **AP Vendor Ledger, Aging & Payment Run** · `FIN-14` **Bank Reconciliation (all accounts)** · `FIN-15` **Petty Cash & Expense Claims** · `FIN-16` **Management Fee & Owner Reporting Pack** · `FIN-12A` **Agency Statement & Commission Settlement**.

#### Dept 17 — Human Resources, Workforce, Lojman & Academy
- **P:** **Recruiter / Talent Acquisition** (seasonal hiring of hundreds of staff each spring), **HR Officer / Personnel Chief (*Personel Şefi*)**, **Intern Coordinator** (tourism-school interns are structurally important in Turkey and have specific SGK treatment), **Employee Relations Specialist**.
- **T:** Applicant tracking & seasonal re-hire pool. Onboarding with **SGK işe giriş bildirgesi before day one**, document checklist and **foreign staff work permits** (animation and spa teams are often foreign). Personnel file (*özlük dosyası*). **Leave & absence** (annual leave entitlements per Labor Law, e-Rapor sick-leave ingestion). Shift-swap marketplace. Employee self-service (payslip, leave request, roster, announcements). Performance and disciplinary records. Outsourced/subcontracted labor tracking (*taşeron*). Headcount budget vs. actual.
- **S:** `HR-09` **Recruitment & Seasonal Onboarding** · `HR-10` **Personnel File, Org & Position Management** · `HR-11` **Leave & Absence** · `HR-12` **Employee Self-Service Mobile App** · `HR-13` **Interns & Outsourced Labor Register**.

#### Dept 18 — Guest, Member & Owner Self-Service Channels
- **Personas missing:** **Corporate Booker / TMC**, **Tour Operator / Travel Agent**, **PCO / Event Organizer**, **Local Health-Club Member**, **Restaurant/Spa External Visitor (non-staying diner)**.
- **S:** `WEB-01` **Direct Booking Engine** · `WEB-02` **B2B Agency Extranet** (= `SLS-03`) · `WEB-03` **PCO / Group Rooming-List Portal** · `APP-07` **Pre-Arrival Upsell Storefront** (front-end of `MKT-04`) · `APP-08` **Mobile Checkout, Invoice Download & Post-Stay Survey** · `CMS-01` **Guest Content CMS** (menus, outlet hours, map, events, multilingual/RTL).
- **G:** `APP-03` combines door key, live folio and parental spend control, which is fine as tabs. `APP-01` combines home, map and valet, also fine. The real gap is the **pre-stay commerce** layer, not in-stay screens.

---

### 2.3 Screens That Are Too Coarse — Recommended Splits

| Current ID | Problem | Recommended split |
| :--- | :--- | :--- |
| `EXEC-01` | Static morning flash vs. live command wall | `EXEC-01A` Morning Flash (printable/email) · `EXEC-01B` Live Ops Wall |
| `EXEC-06` | Business integrations vs. device/edge fleet | `EXEC-06A` Integration & Interface Hub · `EXEC-06B` Device, Terminal & Edge Fleet |
| `PMS-12` | Rates + restrictions + hurdles + availability + comp set | Keep one grid with **view modes**; move setup to `PMS-12-RTE`, `PMS-12-POL` |
| `PMS-14` | Contract loading + allotment + EB ledger + name-swap | `PMS-14A` Contract & SPO Loading · `PMS-14B` Allotment/Release Monitor · `PMS-14C` EB Advance Ledger |
| `PMS-13` | Sales diary + BEO ops + menu builder | `PMS-13A` Function Space Diary (sales) · `PMS-13B` BEO Editor & Redline Broadcast (ops) |
| `PMS-02-RES` | Reservation + sharers + routing + guarantees + traces + penalties | Keep as master workspace, but define **drawers** (Routing, Deposit, Traces, Policies) as separately permissioned components |
| `PMS-15` | Softphone + WhatsApp quotes + payment telemetry + commissions | Keep CTI pop + pay-by-link in `PMS-02`; `PMS-15` becomes L2 CRO add-on |
| `GX-01` | Concierge + PBX + messaging + lost & found | `GX-01` Guest Request Inbox · `GX-12` Lost & Found · `PMS-17` Wake-up/Messages |
| `OPS-03` | Bell + valet + gate/ANPR + key safe | `OPS-03A` Bell & Luggage · `OPS-03B` Valet & Key Safe · `SEC-03` Gate/Visitor/ANPR |
| `OPS-05-PM` | PM calendar + live telemetry | `OPS-05-PM` PM & Statutory Inspections · telemetry → `OPS-05-NRG` |
| `GX-03` | Waiver-gated activities + tennis courts | `GX-03` Waiver Activities · `GX-15` Court/Tee-Time Booking |
| `WMS-01` | Requisitions (all depts) + sourcing (buyers) | `WMS-01A` Requisition · `WMS-01B` Sourcing, NPV & PO |
| `WMS-09` | Spoilage + breakage + RTV + staff meals | `WMS-09A` Write-off & Breakage · `WMS-09B` RTV · staff meals → `WMS-08` |
| `TS-08` | Budget + billing + arrears + FO prompt | `TS-08A` HOA Budget & Apportionment · `TS-08B` Aidat Billing & Arrears |
| `HR-03` | Payroll engine + SGK + FTE report | `HR-03A` Payroll Export/Engine · `HR-03B` USALI Sched. 15 FTE & Labor Analytics |

### 2.4 Missing Setup / Configuration / Reporting / Integration Screens (Consolidated)

| Category | Missing screens |
| :--- | :--- |
| **Setup & master data** | RBAC roles (`EXEC-07`), master codes (`EXEC-14`), rate plans (`PMS-12-RTE`), policies (`PMS-12-POL`), seasons (`PMS-12-CAL`), POS menu/PLU/routing (`FNB-11`), HK sections/credits (`OPS-09`), spa service menu (`SPA-13`), item/UoM/vendor master (`WMS-11`), CMMS asset registry setup (implied in `OPS-05`, make explicit), chart-of-accounts & dual-ledger mapping rules (implied in `FIN-01`, make explicit), templates (`EXEC-09`), guest content (`CMS-01`), chain templates (`EXEC-12`) |
| **Reporting** | Report center (`EXEC-08`), outlet Z/sales-mix (`FNB-12`), forecast/pace (`PMS-12-FC`), income audit (`PMS-10-IA`), owner pack (`FIN-16`), ESG (`OPS-05-NRG`), Ministry/TÜİK statistical returns *(verify current obligations)*, USALI Schedule pack export |
| **Integration** | PBX/call accounting, Wi-Fi/5651, IPTV, GRMS/energy, minibar, GDS, metasearch, TO XML/EDI, exchange networks (RCI/Interval), HBYS/e-Nabız, ERP export (Logo/Netsis/SAP), payroll export, CTI (local providers / 3CX / Twilio), review platforms, lift-pass systems |
| **Operational lists** | Arrivals / in-house / departures, VIP list, allergy list for kitchen, birthday list, police list reprint, high-balance list, queue rooms, OOO forecast |

---

## 3. WHERE WE ARE OVERSHOOTING (OVER-ENGINEERING, FEATURE BLOAT & SCOPE TRAPS)

### 3.1 Strategic Scope Traps (domain-level)

| # | Domain | Screens affected | The trap | Recommendation |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Native statutory ERP** (Turkish *Mizan*, e-Defter, tax declarations, fixed assets VUK/IFRS, CAPEX Hakediş, treasury, inter-company) | `FIN-01` (statutory side), `FIN-03`, `FIN-06`, `FIN-07`, `FIN-08`, `FIN-10` | Turkish hotels already run Logo/Netsis/Mikro/SAP with a YMM relationship built around them. Replacing the statutory ledger is a multi-year trust and certification exercise, and it is the slowest-moving part of any sales cycle. e-Defter and declaration XML schemas change regularly. | **L1:** Build the *operational sub-ledger + USALI management ledger* natively (that is the wedge) and **post summarized statutory journals to the existing ERP** via certified adapters. **L3+:** Offer the native statutory ledger only to greenfield or design-partner tenants. Defer `FIN-06/07/08/10` entirely. |
| 2 | **Native Turkish payroll** | `HR-03` | Gross-to-net, SGK incentives (multiple laws), minimum-wage/tax-bracket changes, BES auto-enrolment, severance and seasonal contracts make this a regulatory treadmill with zero hotel differentiation. | Keep roster, T&A, tip-pool/commission consolidation and **Schedule 15 FTE reporting** native. **Export** to Logo Bordro / Kolay İK / Mikro etc. Native payroll is L4 or never. |
| 3 | **Native clinic EMR** (ICD-10 assessment, body chart, vitals, ROM notes) | `SPA-02`, `SPA-03` | Licensed health facilities have regulator-facing information-system obligations (national health data exchange, retention, special-category data under KVKK). Building an EMR inside a PMS raises liability and certification exposure for a small market slice. | Keep **cure-plan → 4D scheduling**, **contraindication flag (non-clinical summary only)**, **Window 3 billing** and the **KDV compliance gate (`SPA-04`)**. **Integrate** a certified HBYS for clinical records. |
| 4 | **Native IPTV portal & kiosk hardware UX** | `TV-01`, `KSK-01` | Firmware/OS fragmentation (LG Pro:Centric, Samsung LYNK, Android TV), certified dispenser hardware and field service. The catalog lists them as screens, but they are really hardware products. | Expose **guest APIs and a thin web skin**, and partner with IPTV and kiosk vendors. Build native only when a chain contract funds it. |
| 5 | **Timeshare/HOA as a full 12-screen suite** | `TS-01…12`, `APP-04` | Deep, statute-heavy and reputationally sensitive vertical with a small domestic market and heavy consumer-protection scrutiny. Every encoded legal rule is a liability if wrong. | Make it a **design-partner-gated pack**. **L2:** inventory matrix, contract + cooling-off gate, owner election, rental pool. **L3:** Senet vault, Tapu desk, GA calculator. **Defer:** `TS-07` ClubPoints (integrate exchange networks first). |
| 6 | **Native call-center softphone** | `PMS-15` | Telephony (SIP trunks, recording, IVR, compliance recording retention) is a separate industry with strong local players. | **CTI integration** (screen-pop, click-to-dial, call logging). Do not build a softphone. |
| 7 | **Native reputation analytics** | `GX-10` (sentiment part) | TrustYou, ReviewPro and Medallia have years of NLP and source connectors. | Keep in-stay pulse and service recovery native. **Integrate** review aggregation and sentiment. |
| 8 | **AI Copilot / NL-BI** | `EXEC-02` | Expensive, hallucination risk with financials, low frontline value early. | L3. Ship curated dashboards and the Report Center first. |

### 3.2 Niche / Bespoke Tools & Screens

| Item | Why it's overshooting | Recommendation |
| :--- | :--- | :--- |
| `FNB-08` **Sommelier cellar, vintage bin & Coravin oxidation timers** | Serves a tiny share of Turkish resorts. Bin location is a WMS attribute and by-the-glass open-bottle tracking is a bar function. | **Cut as a screen.** Add a *bin location* field in `WMS-04` and an *open-bottle* list in `FNB-06`. |
| `FNB-06` **Bluetooth bottle-scale workflow + specific-gravity converter** | Hardware coupling, and partners (Sculpture/BevSpot-style) already do this. Most Turkish AI bars measure variance by bottle count, not weight. | **L3, adapter only.** Keep *pour variance* as an `AvT` report in `WMS-08`. |
| `WMS-06` **Butchery market-value carcass allocator** | Elegant, but only large central-kitchen resorts break carcasses in-house. Many buy portioned. | **L3 tab** of `WMS-02` / `WMS-05`. |
| `GX-08` **Family Nature Quests & gamified badges** | Marketing gimmick with no operational pain behind it. | **Cut.** Revisit as a marketplace partner app. |
| `FNB-04` **Commercial tenant leasing (Model A/B/C, MAG vs. % rent)** | Mall/real-estate ERP functionality. Valuable to a handful of mega-resorts only. | **L3, move to Finance.** Model A (room-charge clearing for independent merchants) is the only part needed early, and it is a *posting rule*, not a screen. |
| `TS-09` **M-Bus apartment/retail utility sub-meter billing** | Residence/long-stay niche plus hardware integration. | **L3, residence pack.** Manual meter-reading entry covers 90% of the need. |
| `HR-04` **Shuttle route/seat optimizer** | Optimization engine for a problem solved by a spreadsheet and two bus contracts. | Keep **Lojman bed matrix + shift-clash guard**. **Cut** the optimizer to a simple headcount-per-shift report. |
| `PMS-07` **Mass Turnover Wave Controller** | A genuine wedge (keep), but it overlaps `OPS-01` + `PMS-01`. Risk of three screens showing the same room states. | **Keep as L2**, built strictly as a *view* over OPS-01/PMS-01 data, with no separate state. |
| **ANPR → HK priority bump** (OPS-01, OPS-03) | Brittle chain (camera → plate → reservation match → re-sort maid queues) with privacy implications. Constantly re-sorting maid queues frustrates staff. | **L3.** Allow manual "guest waiting" bump first. Limit automatic re-sorts to the *next* room, not the whole queue. |
| `EXEC-05` **cryptographic hash-chain audit** | Fine as an engineering property, but it does not need its own screen concept at L0. | Keep the immutable audit log. Hash-chain verification UI is L3. |
| `FIN-11` **Auditor data room as a separate portal** | Can be delivered as a **scoped read-only role** across existing screens. | Fold into `EXEC-07` RBAC (time-boxed auditor role). |
| `TS-12` **General Assembly ballot tablets** | Electronic voting validity in KMK general assemblies is legally uncertain. Tallying aid is fine, binding e-vote is not. | Keep as **quorum/proxy calculator + tally aid**. No binding e-ballot claims. |
| `SPA-07` / `OPS-04` **UHF-RFID towel & linen portals** | Hardware-vendor territory (Polytex, Datamars). | Keep **counts, pars and "unreturned item" posting** native. RFID is an optional adapter. |
| **3-Tier WhatsApp interactive carousel** (PMS-15) | Nice, but WhatsApp template/interactive message rules and per-conversation pricing change often. | L2. A plain quote link with a hosted comparison page is channel-agnostic. |
| **Kids Club "dual-guardian" + photo verification on every pickup** | Correct in principle, but during the 18:30–19:30 pickup wave it creates queues. | Keep the wristband guardian tap as mandatory. Make photo verification **mandatory only for non-primary guardians or on mismatch**. |

### 3.3 Legally or Operationally Fragile Mechanics (need legal sign-off or redesign)

| Mechanic | Fragility | Fix |
| :--- | :--- | :--- |
| **24-hour post-checkout "Contingent Pre-Auth Hold"** for demirbaş, robes and ski gear | Charging after departure without explicit consent is a classic chargeback loser. Card-scheme rules on delayed/amended lodging charges are narrow (loss/damage is especially contentious), and unfair-terms risk applies under consumer law. | Capture **explicit consent in the reg card / T&Cs** at check-in. Keep the original pre-auth open rather than re-authorizing. Attach photo evidence plus a timestamped notice to the guest. Default to **notify and invoice**, with capture only within scheme rules. Have a payments lawyer review. |
| **Minor-safe digital waiver** treated as a safety and liability gate | Under Turkish Code of Obligations (TBK Art. 115), advance exclusion of liability for gross negligence or for personal injury caused by the operator is generally void. A waiver is **evidence of informed risk acknowledgement**, not a shield. | Rename to **"Informed Risk Acknowledgement & Eligibility Check"**. Keep guardian co-sign. Do not market it as liability transfer. |
| **ISO 11088 DIN binding calculator** | An incorrect release value can cause injury. Rental software in this space is typically validated, and technicians are trained and certified. | **Integrate** a validated calculator or ship it with technician sign-off, an audit trail, and a lookup table locked to the standard version. Never let the software be the sole authority. |
| **Smart Return Roll-Call auto-clearing guests detected via Wi-Fi/wristband on property** | A false positive (spouse wearing the wrong band, phone left at the hotel) means **a guest left behind on an excursion**. Wi-Fi presence is also location tracking of personal data under KVKK. | **Advisory only:** "likely back on property — confirm". The driver must still confirm the headcount. Make Wi-Fi presence opt-in. |
| **Hotel-side U-ETDS manifest push** (`GX-07`) | U-ETDS reporting is generally the **licensed carrier's** obligation. Excursion sales usually require a licensed travel agency (TÜRSAB), so many hotels run the desk as an agency concession. | Model excursions as a **partner/concession** with commission settlement. U-ETDS becomes an *integration hand-off to the carrier*, not a hotel duty. |
| **`KDV Art. 13/l, Code 351`** as the health-tourism 0% basis | To our knowledge, **351 in the GİB e-document exemption code list is the generic "İstisna Olmayan Diğer"** code, not a health-tourism exemption code. The Article/sub-paragraph citation also needs verification. | Remove statute codes from screen names. Put them in `EXEC-04C`. Get a tax adviser opinion before encoding any 0% VAT unlock. |
| **`20% GVK Art. 70 Stopaj`** | Article 70 defines real-estate income. The **withholding obligation** is generally under **GVK Art. 94** (rate set by Presidential decision), and it depends on whether the owner is an individual, a company, or a non-resident. | Parameterize by owner type and residency, and cite correctly in the registry. |
| **Hard-blocking anaphylactic dishes at POS** | Correct intent, but stale or incorrect profile data at a busy pass leads to service failure or guest conflict. | **Hard warning + manager PIN override + guest confirmation capture**, with a full audit trail. Never silent. |
| **Hard-blocking check-in on child-age discrepancy** | At peak, one family blocks a queue of 40. | Warn, check in, and **auto-create a re-pricing task** for the duty manager or income audit. |
| **Gender-transition sweep gating turnstiles** | If the attendant is late, a crowd queues at the turnstile at the hour boundary. | Keep the sweep sign-off, but add a supervisor remote sign-off and SLA alerts 10 minutes before transition. |
| **Maker-Checker on high-risk mutations** | At 02:00 the GM is asleep, so a rebate or rate override stalls night operations. | Use **time-of-day delegation to the Duty Manager** with lower thresholds and post-hoc GM review (`EXEC-13`). |
| **Instant per-person KBS and e-Arşiv at check-in/checkout** | KBS and integrator outages do happen. A synchronous dependency blocks the desk. | Run them **asynchronously with a retry queue** and degraded-mode banner. Escalate only if unsent after N minutes. |
| **ANPR plate capture & CCTV-adjacent data** | Personal data under KVKK, requiring notice, retention limits and purpose limitation. | Register in `EXEC-11`, set retention timers, show signage notice text in templates. |

### 3.4 Frontline Speed Risks (things that will slow staff down)
1. **Too many screens per role.** A receptionist appears in at least 8 screens (PMS-01/02/02-RES/03/04/05/06/09). Step 2 must define a **role home** plus **drawers**, not separate navigation destinations.
2. **Hardware HUDs on every desk action** (Desko, GMP3, encoder) need **graceful fallback** (manual MRZ entry, manual key cut, offline card authorization).
3. **Demirbaş checklist on every departure** slows turnover. Make it risk-based (sampled audits, high-value units only).
4. **Effort-credit auto-rebalancing mid-shift** reshuffles maids' routes. Lock the current room plus the next two.
5. **Blind cash count for every waiter** is right for cash outlets, but cashless AI bars should skip it via outlet configuration.
6. **Wristband tap required for everything** (POS, kids, spa, gates). Band failures are common, so every scope needs a manual room-number plus ID fallback with audit.

### 3.5 Document-Level Over-Engineering
- **Millisecond SLAs in a catalog** (`<150ms`, `<200ms`, `<100ms`, `<1.5s`): move to an NFR register with measurement conditions.
- **GL account numbers in screen names** (`GL 380.09.FNB`, `336.01`, `397`): move to the dual-ledger mapping configuration. Hotels' charts vary.
- **Statute rates in screen names** (`2% Konaklama`, `7.5‰ TGA`, `5%/month`): rates change, screen names shouldn't.
- **Tech stack mentions** (ClickHouse, mTLS): belong in architecture docs.

---

## 4. WHERE WE SEEM RIGHT (STRENGTHS & COMPETITIVE WEDGES)

### 4.1 Structural Strengths
1. **Department → Position → Access Mode → Tool → Screen → Competitor** is the right backbone. It can be compiled directly into an RBAC matrix, a licensing model, a screen registry and a sales battle card.
2. **The three-way access-mode taxonomy** (Named Desk Seat / Shared Shift Terminal / Mobile Field Device) with PIN/NFC fast-switch matches how hotels actually work: shared terminals with many hands. It enables a **pricing wedge** against per-user SaaS models that penalize 24/7 shared stations.
3. **The Composable Sub-Facility Builder** (`EXEC-04B`) with typed capabilities (Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry) is the correct abstraction for a multi-tenant platform spanning city hotels and mega-resorts. **It is the architectural crown jewel.** Everything in Depts 11/13 should be *instances* of it, not bespoke screens.
4. **Versioned, effective-dated parameter registry** (`EXEC-04C`) is the right way to survive Turkish regulatory churn, provided statutes actually live there and not in screen names.
5. **Maker-Checker + immutable audit + break-glass** is a governance layer that most PMSs lack, and auditors and owners value it.
6. **Read-only BMS with life-safety on independent PLCs.** A mature safety boundary that many "smart hotel" vendors get wrong.

### 4.2 Operational Strengths (real pain, correctly identified)
| Strength | Why it's right |
| :--- | :--- |
| **Child age in completed months** (`PMS-12-AGE`, `PMS-03`, waivers, Kids Club) | Child-age disputes against TO contracts are a daily revenue and argument source in Turkish resorts. A single age function across pricing, check-in, kids zones and waivers is elegant. |
| **Package allowance splitting by department and VAT rate, with breakage** (`PMS-12-PKG`) | HB/AI packages sit across 10% and 20% VAT lines and USALI departments. Doing it correctly at posting time is high-value and audit-relevant. |
| **Lock-Off DAG** | Essential for residences, villas and timeshare. The mutual-exclusion modeling is correct. |
| **Zero-downtime night audit** | 24/7 AI bars and reception make "everyone log out" EOD painful. This is a real differentiator against legacy EOD. |
| **Turnover wave + HK ↔ FO handshakes + held-key activation + WhatsApp on room-ready** | Friday/Sunday turnover is the most stressful moment in resort operations. The cross-department view is a genuine wedge. |
| **CMMS → OOO/OOS → HK post-repair clean** | Closes the loop most hotels run by phone. Correct OOO vs. OOS distinction. |
| **Allergy shield chain** (`PMS-09` → `FNB-01` → `FNB-02` red ticket → `APP-06` menu filter → `WMS-05` allergen inheritance) | A powerful, safety-relevant, demo-able cross-module story that point solutions can't match. |
| **Blind receiving + 3-way match against GİB e-İrsaliye/e-Fatura** | Real fraud control, with genuinely local e-document data used as the third leg. |
| **FEFO + AvT including buffet, BEO, waste and staff meals in the theoretical side** | Most AvT implementations ignore buffet and staff meals, which is why their variances are meaningless. |
| **Aile Banyoları turnaround board + gender-schedule turnstile control + 4D spa solver** | Distinctive to the Turkish thermal and halal-friendly market. Global vendors don't model it. |
| **TİTCK congress single/double sponsor splitter** | Pharma-sponsored congress compliance is a real constraint in Istanbul and Antalya congress hotels. |
| **Chargeback Defense Pack** (ID scan + KBS + lock audit + 3DS) | Cheap to build because the evidence already exists in the platform, and it is high-value for finance. |
| **Decoupled exit clearance** (wages never held hostage by unreturned uniforms) | Labor-law correct and ethically right. |
| **Compliant, non-gated review solicitation** | Avoids review-gating practices that platforms and regulators penalize. |
| **14-day zero-collection lock for timeshare** | The right posture toward a heavily scrutinized sales model: compliance by construction. |
| **Day/night-shift Lojman roommate clash guard** | Small, humane and specific. Exactly the kind of detail that wins operator hearts. |

### 4.3 Competitive Wedges to Protect (do not cut these)
1. **One profile, one wristband, many scopes** across room, POS, kids, spa and gates.
2. **USALI-native dual-ledger posting** at the operational level (even if statutory posting is exported in L1).
3. **Turkish statutory depth** (KBS, GMP3/ØKC, e-Adisyon, e-document hub, İYS, Kur Farkı, Gider Pusulası, Konaklama Vergisi/TGA parameters).
4. **Thermal & wellness 4D scheduling** (cabin × therapist(s) × equipment × buffer) with package drawdown.
5. **Cross-department turnover orchestration** (FO ↔ HK ↔ Bell ↔ Guest messaging).
6. **Governance stack** (Maker-Checker, break-glass, immutable audit).

---

## 5. ACTIONABLE DEPARTMENT-BY-DEPARTMENT SCORECARD & RECOMMENDATIONS FOR STEP 2

### 5.1 Scorecard

| # | Department | Rating | Key additions | Key cuts / defers | Key splits / moves |
| :---: | :--- | :---: | :--- | :--- | :--- |
| 01 | Executive, Platform & Governance | 🔴 **Thin** (platform plumbing) | `EXEC-07` RBAC, `EXEC-08` Report Center, `EXEC-09` Templates, `EXEC-10` Migration, `EXEC-11` KVKK Console, `EXEC-12` Chain Templates, `EXEC-13` Alerts/Delegation, `EXEC-14` Master Codes, `OPS-00` Shift Logbook. Positions: Rooms Division Dir, Resident Mgr, Quality Mgr, Sustainability Officer | `EXEC-02` AI Copilot → L3; hash-chain UI → L3; `FIN-11` → RBAC role | `EXEC-01` → 01A Flash / 01B Live Wall; `EXEC-06` → 06A Integrations / 06B Devices |
| 02 | Revenue, Pricing & Distribution | 🔴 **Thin** | `PMS-12-RTE` rate plans, `PMS-12-POL` policies, `PMS-12-CAL` seasons, `PMS-12-FC` forecast/pace, `PMS-12-GRP` displacement, `WEB-01` IBE, GDS + metasearch in `PMS-11`, `MKT-04` upsell. Position: Contracting Mgr | Bid-price solver → L3 (start with rule-based hurdles) | Move `PMS-01-CFG` to Dept 01/05 config; `PMS-12` view modes |
| 03 | CRS, Call Center & Individual Sales | 🟠 **Thin & mis-weighted** | `PMS-14-INB` TO Inbox + Price-Check, `PMS-02-DEP` Deposit Ledger, duplicate detection. Position: TO Reservation Ops Clerk, Reservations Mgr | `PMS-15` → L2 add-on; no native softphone (CTI integration); WhatsApp carousel → L2 | CTI pop + pay-by-link folded into `PMS-02` |
| 04 | Corporate, B2B, Groups & MICE | 🔴 **Thin** | `SLS-01` Sales CRM, `PMS-14-SPO`, `SLS-02` Banquet Ops & Banquet Check, `SLS-03` Agency Extranet / Rooming Portal, DDR packages, `FIN-12A` agency reconciliation. Positions: Banquet Mgr/Captain/Servers, AV Tech, Wedding Sales, Sales Coordinator | — | `PMS-14` → 14A/14B/14C; `PMS-13` → 13A Diary / 13B BEO |
| 05 | Front Office, Cashiering & Night Audit | 🟢 **Right-sized core / 🟠 thin edges** | `PMS-03-OUT` Checkout, `PMS-06-CLS` FO Cashier Close, `PMS-10-IA` Income Audit, `PMS-17` Wake-up/Messages, `PMS-05-HIST` Invoice correction, e-reg-card, queue rooms. Positions: Night Manager, Doorman, Guest Service Agent (boutique) | Hard blocks → warnings with override | `PMS-05` → N configurable windows with purpose templates |
| 06 | Concierge, GR, Bell, Valet & Transport | 🟠 **Thin & too coarse** | `GX-11` Transfers & Flight Tracker, `GX-12` Lost & Found, `GX-13` VIP/Amenity Orders. Positions: Transfer Coordinator, Driver, language GRs | `GX-10` sentiment → integrate; ANPR auto-bump → L3 | `OPS-03` → 03A Bell / 03B Valet / `SEC-03` Gate; `GX-01` PBX → `PMS-17` |
| 07 | Housekeeping, Inventory & Laundry | 🟢 **Right-sized core / 🟠 thin edges** | `OPS-06` Guest Laundry, `OPS-07` Deep-Clean & Turndown, `OPS-08` Loan Items, `OPS-09` HK Config, AI-minibar mode. Positions: Asst Exec HK, Houseman, Turndown, Tailor, Florist | UHF-RFID → optional adapter | Demirbaş tab conditional / sampled |
| 08 | Engineering, Utilities & Grounds | 🔴 **Thin** | `OPS-05-LEG` Legionella, `OPS-05-NRG` Energy/ESG, `OPS-05-FLT` Fleet, `OPS-05-PTW` Permit-to-Work, `OPS-05-GRD` Grounds/Pest. Positions: Energy Mgr, Gardener, Pool Tech, Fleet Mechanic, Low-voltage Tech | `TS-09` M-Bus → L3 residence pack | Telemetry out of `OPS-05-PM` into `OPS-05-NRG` |
| 09 | F&B Service, Bars & Retail | 🟡 **Mixed: overshooting niche / thin core config** | `FNB-11` Menu/PLU/Routing Config, `FNB-12` Z/Sales-Mix, `FNB-13` AI Consumption & Cost, meal-plan entry check + à-la-carte quotas in `FNB-10`. Positions: Asst F&B Mgr, Bar Mgr, Komi, Barista, Banquet staff | **Cut** `FNB-08` Sommelier; `FNB-06` scale → L3 adapter; `FNB-04` → L3, move to Finance | — |
| 10 | Culinary, Kitchens & Stewarding | 🟢 **Right-sized, minor overshoot** | `WMS-10` Production Planning & Prep Lists, HACCP Daily Log Suite (broaden `WMS-07`), `FNB-14` Stewarding Par & Chemicals, allergen matrix print. Positions: Pastry Chef, Commis, Steward/Dishwasher, Buffet Chef/Runner | `WMS-06` Butchery → L3 tab | — |
| 11 | Wellness, Thermal Spa & Family Baths | 🟢 **Right-sized (strong wedge)** | `SPA-11` Memberships, `SPA-12` Intake Forms, `SPA-13` Service Config, gift cards via `MKT-03`. Positions: Spa Supervisor, Head Therapist, Fitness/Yoga Instructor | `SPA-07` RFID → adapter | Lifeguard log as shared component |
| 12 | Medical Spa, FTR & Health Tourism | 🔴 **Overshooting** | `SPA-04B` foreign patient insurance/guarantee tracker; HBYS integration. Positions: Medical Secretary, Interpreter | **Native EMR (`SPA-02` clinical parts, `SPA-03`) → integrate certified HBYS** | Keep cure-plan scheduling + `SPA-04` gate; legal review of KDV basis |
| 13 | Recreation, Kids, Adventure & Rentals | 🟡 **Mixed** | `GX-14` Ski School & Lift Pass, `GX-15` Courts/Tee-Times, `GX-16` Babysitting, animation roster in `GX-05`, beach ops in `GX-06`. Positions: Animators, DJ/Tech, Beach Attendant, Ski Instructor, Babysitter | **Cut** `GX-08`; DIN calc → validated/integrated; Wi-Fi roll-call → advisory; U-ETDS → carrier hand-off | Tennis out of `GX-03`; excursions as concession |
| 14 | Procurement, WMS & Cost Control | 🟢 **Right-sized / 🟠 missing masters** | `WMS-11` Item/UoM/Vendor Master, `WMS-12` Mobile Stock-Take, `WMS-13` Daily Market List. Positions: Purchasing Clerk, Receiving Supervisor | NPV/TLREF matrix → keep simple (cheap); supplier RFQ portal → L2 | `WMS-01` → 01A/01B; `WMS-09` → 09A/09B |
| 15 | Timeshare, Vacation Club & HOA | 🔴 **Overshooting (relative to market) but deep** | `TS-13` OPC Tour Generation, `TS-14` Verification & Clawback, TKHK Art. 18 *nama yazılı* Senet rule, exchange-network integration. Positions: OPC Mgr, QA Verification Officer | `TS-07` ClubPoints → defer; `TS-11` / `TS-12` → L3; whole pack design-partner-gated | `TS-08` → 08A/08B; renumber `TS-09` |
| 16 | Finance, Dual-Ledger, Treasury & Legal | 🟡 **Overshooting on ERP / thin on cash & AP** | `FIN-12` General Cashier, `FIN-13` AP & Payment Run, `FIN-14` Bank Rec, `FIN-15` Petty Cash, `FIN-16` Mgmt Fee/Owner Pack, `FIN-12A` Agency Settlement. Positions: General Cashier, Credit Mgr | Statutory ledger/e-Defter → **ERP export** in L1; `FIN-06/07/08/10` → L3+; `FIN-03` → worksheet export only | — |
| 17 | HR, Workforce, Lojman & Academy | 🟡 **Overshooting on payroll / thin on lifecycle** | `HR-09` Recruitment & Seasonal Onboarding, `HR-10` Personnel File & Org, `HR-11` Leave & Absence, `HR-12` Employee Self-Service, `HR-13` Interns & Outsourced Labor. Positions: Recruiter, Personnel Chief, Intern Coordinator | `HR-03` payroll engine → **export**; `HR-04` shuttle optimizer → cut; `HR-06` LMS → L3 or integrate | `HR-03` → 03A Export / 03B FTE Analytics |
| 18 | Guest, Member & Owner Digital | 🟠 **Thin pre-stay / overshooting hardware** | `WEB-01` IBE, `WEB-02` B2B Extranet, `WEB-03` PCO Portal, `APP-07` Upsell Storefront, `APP-08` Mobile Checkout, `CMS-01` Guest Content. Personas: Corporate Booker, Travel Agent, PCO, Club Member, Non-staying diner | `TV-01` & `KSK-01` → partner/API-first | — |
| 19 | **NEW — Security, Safety & Risk** | 🔴 **Missing entirely** | `SEC-01` Incidents/Accidents, `SEC-02` Guard Tour, `SEC-03` Visitor/Contractor/Gate, `SEC-04` Key & Badge Control, `SEC-05` Evacuation Muster, `SEC-06` Safe Deposit, `MED-01` Infirmary. Positions: Security Mgr/Supervisor/Guard, CCTV Operator, Fire Safety Officer, Hotel Nurse/Doctor | — | Absorb gate officer from Dept 06 |
| 20 | **NEW (or fold into 01) — IT & Marketing** | 🔴 **Missing** | PBX/call-accounting, Wi-Fi + 5651 logging, IPTV/GRMS interfaces; `MKT-01` Campaigns, `MKT-02` Loyalty, `MKT-03` Gift Cards. Positions: IT Mgr, IT Support, Marketing Mgr, CRM/Loyalty Mgr, Digital/Social | — | — |

**Tally:** 🔴 Thin/Missing: 01, 02, 04, 08, 19, 20 · 🟠 Thin-edged: 03, 06, 18 · 🟢 Right-sized: 05, 07, 10, 11, 14 · 🟡 Mixed: 09, 13, 16, 17 · 🔴 Overshooting: 12, 15.

### 5.2 Mandatory Pre-Step-2 Actions (ordered)

| # | Action | Owner | Exit criterion |
| :---: | :--- | :--- | :--- |
| 1 | **Fix catalog integrity:** recount screens and positions, reconcile §4, define every referenced role, document the ID convention (prefix = module, department = primary consumer), renumber gaps. | Product Ops | One machine-readable `screen_registry` + `role_registry` (CSV/YAML) that regenerates the counts automatically. |
| 2 | **Introduce a 3-level UI taxonomy:** **Workspace** (navigable destination) / **Panel-Drawer-Mode** (embedded component) / **Report Definition** (rendered by `EXEC-08`). Re-classify every row. | UX Lead | Expect ~60–70 true Workspaces. The rest become panels or report definitions, which prevents bloat when additions land. |
| 3 | **Tag every screen with a delivery Layer:** **L0** go-live minimum (single property, FO/HK/POS/KBS/e-docs/config/reports) · **L1** resort operations core · **L2** wedges & add-on packs · **L3** advanced/niche · **L4** opportunistic/partner. | Product + Eng | No Step-2 wireframe work on L3/L4 until L0/L1 are specified. |
| 4 | **Add the Platform Layer** (`EXEC-07…14`, `OPS-00`, global search, degraded-mode screens). | Platform PM | Every operational screen references the config/permission/template objects it depends on. |
| 5 | **Add the Turkish resort reservation pipeline** (`PMS-14-INB`, `PMS-14-SPO`, `FIN-12A`, `SLS-03`). | PMS PM | A TO voucher can be imported, price-checked, amended, invoiced and reconciled end-to-end on paper. |
| 6 | **Add Dept 19 Security/Safety and the mundane daily screens** (checkout, FO cashier close, income audit, general cashier, AP run, guest laundry, wake-up, lost & found, transfers). | Ops PM | A "day in the life" walkthrough of every position finds no screen-less task. |
| 7 | **Decide Build vs. Integrate** for ERP-statutory, payroll, clinic EMR, IPTV, kiosk, softphone, reputation, RFID, lift passes, exchange networks. Record each decision as an ADR. | CTO + CPO | Each "integrate" domain has a named adapter in `EXEC-06A` and at least two candidate partners. |
| 8 | **Strip statutes, GL codes and SLAs out of screen names** into `EXEC-04C`, the ledger mapping config, and the NFR register. | Product Ops | No screen name contains a percentage, article number, GL code or millisecond value. |
| 9 | **Legal validation sprint** on every hard-coded rule (Appendix A). Convert unverified hard blocks to **warnings with audited override**. | Legal + Compliance | Each rule has a citation, a reviewer, an effective date and a parameter key. |
| 10 | **Define persona bundles** (Boutique Lite · City Business · Coastal AI · Thermal · Ski · Residence/Timeshare · Chain HQ) as screen subsets with role homes. | Product + Sales | A boutique hotel sees ≤ 20 workspaces after onboarding. |
| 11 | **Validate competitor claims** against current Opera Cloud, Mews, ElektraWeb, Sedna, Book4Time and Materials Control capabilities, and soften or remove strawmen. | PMM | Each "competitor gap" cell has a dated source or a demo note. |
| 12 | **Run day-in-the-life simulations** for 10 peak scenarios: Saturday turnover (800 checkouts/800 arrivals), New Year gala BEO, 300-pax congress check-in, kids-club 19:00 pickup, power/KBS/integrator outage, POS offline, food-poisoning incident, guest injury at zipline, owner GA meeting, month-end close. | Ops SMEs | Each scenario traced across screens. Gaps logged back into the registry. |

### 5.3 Suggested L0 "Go-Live Minimum" (to anchor Step 2)
For a single 150-room city or resort hotel to go live and replace a legacy PMS:

`EXEC-04A` Seats/Terminals · `EXEC-07` RBAC · `EXEC-14` Master Codes · `EXEC-04C` Parameters · `EXEC-08` Report Center · `EXEC-09` Templates · `EXEC-10` Migration · `EXEC-06A` Integrations · `PMS-01-CFG` Topology · `PMS-12-RTE` Rate Plans · `PMS-12-POL` Policies · `PMS-12` Rate Grid · `PMS-11` Channel (or certified CM integration) · `WEB-01` IBE (or integration) · `PMS-02` Availability/Quote · `PMS-02-RES` Reservation · `PMS-01` Room Rack · `PMS-03` Check-In (+KBS) · `PMS-03-OUT` Checkout · `PMS-04` Keys (lock integration) · `PMS-05` Folio · `PMS-06` Cashiering (+GMP3, e-Arşiv/e-Fatura) · `PMS-06-CLS` Cashier Close · `PMS-10` Night Audit · `PMS-17` Wake-up/Messages · `PMS-09` Profiles · `OPS-01` / `OPS-02` Housekeeping · `OPS-05` Work Orders/OOO · `FIN-02` e-Document Hub · `FIN-05` City Ledger · ERP posting export.

That is **about 30 workspaces**. Everything else is L1+. If L0 isn't solid, nothing else in the catalog gets sold.

### 5.4 Net Effect on the Catalog (estimate)

| Metric | Today (actual) | After recommendations |
| :--- | :---: | :---: |
| Departments | 18 | **19–20** (+Security/Safety; IT & Marketing either as Dept 20 or folded into 01/04) |
| Position rows | 99 | **~140** (adding missing standard roles; split compounds) |
| Screen rows | 113 | **~165 registry entries**, of which **~70 Workspaces**, ~60 Panels/Modes and ~35 Report Definitions |
| Native "build" domains | ~14 | **~10** (ERP-statutory, payroll, EMR, IPTV/kiosk, softphone, reputation move to integrate-first) |
| L0 workspaces | undefined | **~30** |

> The catalog should **grow in registry entries but shrink in navigable workspaces and native build scope**. That is the core message of this review.

---

## APPENDIX A — Legal & Regulatory Citations Requiring Verification Before Encoding

| Citation in catalog | Concern | Action |
| :--- | :--- | :--- |
| `KDV Art. 13/l (Code 351)` health-tourism 0% VAT | 351 is understood to be the generic "İstisna Olmayan Diğer" e-document code. The article/paragraph basis needs confirmation. | Tax adviser opinion; parameterize. |
| `20% GVK Art. 70 Stopaj` (rental pool) | Withholding obligation is generally under GVK Art. 94. Rate and applicability depend on owner type and residency. | Re-cite; parameterize by owner profile. |
| `TKHK Art. 50` 14-day cooling-off, `Art. 50(6)`, `Art. 50(8)` | Sub-clause references and the off-plan prohibition scope need confirmation against current text and the timeshare regulation. | Legal review. |
| TKHK Art. 18 (not cited) | Instalment-sale bills of exchange must be per-instalment and *nama yazılı*. | **Add** to the Senet vault rules. |
| `634 KMK Art. 20` 5%/month delay compensation | Consistent with the commonly cited text, but confirm applicability to devremülk vs. management-plan provisions. | Legal review. |
| `634 KMK Art. 31` voting/proxy caps | Confirm thresholds and their application to devremülk general assemblies. | Legal review; tally-aid only. |
| `2% Konaklama Vergisi`, `7.5‰ TGA` | Rates are subject to legislative change. | Move to `EXEC-04C`; remove from screen names. |
| `U-ETDS` push by hotel | Generally the carrier's obligation. | Model as a carrier hand-off. |
| `TİTCK / EFPIA` congress rules | Confirm current promotional-activity regulation for HCP companion costs. | Compliance review. |
| `KVKK` (cross-border transfer, special-category data, ANPR/biometrics) | Not covered by any screen. | `EXEC-11` + DPIA per module. |
| Law 5651 (not cited) | Hotspot access-log retention obligation. | **Add** Wi-Fi integration requirement. |
| Law 5188 (not cited) | Private security personnel/licensing. | Inform Dept 19 positions. |
| Law 6331 İSG | Cited correctly in `HR-05`. | Keep. |
| TBK Art. 115 (not cited) | Limits enforceability of liability waivers. | Reframe waiver feature. |
| Card-scheme delayed/amended charge rules | Constrain post-checkout contingent captures. | Payments counsel review. |
| Health-facility licensing / health data exchange | Applies if the clinic is a licensed facility. | Integrate certified HBYS. |
| SGK-contracted thermal cure billing (not cited) | Potentially significant for domestic thermal market. | Market research + feasibility. |
| Sustainable tourism certification (not cited) | Ministry-driven program for accommodation establishments. | Verify timeline; feed `OPS-05-NRG`. |

## APPENDIX B — Proposed New Registry Entries (Quick Reference)

| Domain | New IDs |
| :--- | :--- |
| Platform | `EXEC-01A/01B`, `EXEC-06A/06B`, `EXEC-07` RBAC, `EXEC-08` Reports, `EXEC-09` Templates, `EXEC-10` Migration, `EXEC-11` KVKK, `EXEC-12` Chain Templates, `EXEC-13` Alerts & Delegation, `EXEC-14` Master Codes, `OPS-00` Shift Logbook, `CMS-01` Guest Content |
| Revenue & Distribution | `PMS-12-RTE`, `PMS-12-POL`, `PMS-12-CAL`, `PMS-12-FC`, `PMS-12-GRP`, `WEB-01` IBE, `MKT-04` / `APP-07` Upsell |
| Reservations & Sales | `PMS-14-INB`, `PMS-14-SPO`, `PMS-14A/B/C`, `PMS-02-DEP`, `PMS-13A/B`, `SLS-01` CRM, `SLS-02` Banquet Ops, `SLS-03` / `WEB-02` Extranet, `WEB-03` PCO Portal |
| Front Office | `PMS-03-OUT`, `PMS-06-CLS`, `PMS-10-IA`, `PMS-17`, `PMS-05-HIST` |
| Guest Services & Transport | `GX-11` Transfers, `GX-12` Lost & Found, `GX-13` VIP/Amenities, `OPS-03A/03B` |
| Security & Medical | `SEC-01…06`, `MED-01` |
| Housekeeping | `OPS-06` Guest Laundry, `OPS-07` Deep Clean/Turndown, `OPS-08` Loan Items, `OPS-09` HK Config |
| Engineering | `OPS-05-LEG`, `OPS-05-NRG`, `OPS-05-FLT`, `OPS-05-PTW`, `OPS-05-GRD` |
| F&B & Kitchen | `FNB-11` Menu Config, `FNB-12` Z/Sales-Mix, `FNB-13` AI Consumption, `FNB-14` Stewarding, `WMS-10` Production Planning |
| Spa & Clinic | `SPA-11` Memberships, `SPA-12` Intake, `SPA-13` Service Config, `SPA-04B` Patient Guarantees |
| Recreation | `GX-14` Ski School/Lift, `GX-15` Courts/Tee-Times, `GX-16` Babysitting |
| WMS | `WMS-01A/01B`, `WMS-09A/09B`, `WMS-11` Masters, `WMS-12` Mobile Count, `WMS-13` Market List |
| Timeshare | `TS-08A/08B`, `TS-13` OPC, `TS-14` Verification & Clawback |
| Finance | `FIN-12` General Cashier, `FIN-12A` Agency Settlement, `FIN-13` AP Run, `FIN-14` Bank Rec, `FIN-15` Petty Cash, `FIN-16` Mgmt Fee/Owner Pack |
| HR | `HR-03A/03B`, `HR-09` Recruitment, `HR-10` Personnel/Org, `HR-11` Leave, `HR-12` ESS App, `HR-13` Interns/Outsourced |
| Marketing | `MKT-01` Campaigns, `MKT-02` Loyalty, `MKT-03` Gift Cards |
| Digital | `APP-08` Mobile Checkout & Survey |

## APPENDIX C — Recommended Cuts / Defers (Quick Reference)

| Action | Items |
| :--- | :--- |
| **Cut** | `GX-08` Nature Quests · `FNB-08` Sommelier/Coravin (fold into attributes) · `HR-04` shuttle optimizer · `FIN-11` as standalone portal (→ RBAC role) |
| **Integrate-first** | Statutory ERP/e-Defter (`FIN-01` statutory, `FIN-03`) · Payroll (`HR-03`) · Clinic EMR (`SPA-02/03` clinical) · IPTV (`TV-01`) · Kiosk hardware (`KSK-01`) · Softphone (`PMS-15`) · Review sentiment (`GX-10`) · RFID portals (`SPA-07`, `OPS-04`) · Bottle scales (`FNB-06`) · DIN calc (`GX-09`) · Exchange networks (`TS-07`) |
| **Defer to L3+** | `EXEC-02` AI Copilot · hash-chain UI · `WMS-06` Butchery · `FNB-04` Tenant Leasing · `TS-09` M-Bus · `FIN-06` Hakediş · `FIN-07` Treasury · `FIN-08` Fixed Assets · `FIN-10` Inter-company · `TS-11` Tapu Desk · `TS-12` GA Calculator · ANPR auto-priority · bid-price solver |
| **Convert hard-block → warning + audited override** | Allergy POS block · child-age check-in block · gender-sweep turnstile lock · Wi-Fi roll-call auto-clear (advisory only) · post-checkout contingent capture (consent-gated) |

---

*End of Red-Team Review.*
