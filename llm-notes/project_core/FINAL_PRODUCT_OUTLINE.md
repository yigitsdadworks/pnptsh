# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 1: Master Catalog of Departments, Positions, Competitor Mapping, Operational Tools & Screens

---

## 1. Purpose, Scope & Core Architectural Principles

Before detailing screen wireframes, user flows, or database schemas in subsequent steps, this document establishes the **complete big-picture operational inventory** of the Panoptesh platform across **20 Hospitality, Resort & Enterprise Departments**.

### 1.1 Rollout & System Boundary Principles
1. **Complete `ElektraWeb` Replacement (Alpha Validation $\rightarrow$ Beta Full Cutover):**
   * Panoptesh is designed as a **full-scope replacement and functional upgrade for `ElektraWeb`** (covering Core PMS, CRS, Tour Operator Contracting & Price-Check, Native 2-Way Channel Manager for global OTAs & core Turkish B2B/OTA channels, RMS, Front Office, Cashiering, Night Audit, Housekeeping, Technical Services/CMMS, Multi-Concept POS, Kitchen KDS, Thermal Spa & *Aile Banyoları*, Kids Club & Recreation, Purchasing/Warehouse/Cost Control, Guest/Owner App, and Deeded Timeshare / *Devremülk* & *Site Yönetimi*).
   * Rather than running side-by-side with `ElektraWeb` in production, Panoptesh will be validated during **Alpha testing** with our anchor resort partner (**Narven Thermal Resort & Residence**)—using shadow transaction replay and dry-run migration rehearsals (`EXEC-10`) to prove 100% penny parity—and will **take over completely from `ElektraWeb` in Beta** (including seamless overnight transfer of mid-stay `IN-HOUSE` open folios and active `KBS` arrival states).
2. **Statutory Accounting & Payroll Boundary (`Logo / Mikro` Integration Contract):**
   * Statutory tax accounting (`Tekdüzen Hesap Planı / Resmi Muhasebe`, `e-Defter`, monthly tax declarations, AP payment execution) and official statutory payroll filing remain in **`Logo / Mikro / Netsis`**.
   * Panoptesh owns 100% of **operational sub-ledgers and management reporting** (Guest Folios, City Ledger `AR`, Tour Operator Reconciliation, Purchasing & Physical Stock/Lot Sub-Ledger, Recipe/F&B Costing, USALI 12th Ed. Departmental P&Ls, Time & Attendance *Puantaj*, Staff Salary Advances, and Tip/Commission Pools) under five strict integration rules:
     1. **2-Way `Logo REST API` Integration (Operational Voucher Push + Reverse Cost/Bank/Payroll Pull):** Panoptesh pushes balanced operational vouchers one-way to `Logo` (with idempotent external reference keys; corrections are made via reversal vouchers in Panoptesh respecting `Logo` `e-Defter` period locks) and pulls back summarized `Logo`-only overhead expenses, statutory payroll totals (`Bordro Tahakkuk` + per-employee salary advance ceilings, without raw salary PII), and **bank wire collections (`Cari Banka Tahsilatları` matched in `Logo`)** so Panoptesh computes accurate `GOP / GOPPAR` and updates AR/Owner ledgers automatically.
     2. **Single E-Document Issuer (`ETTN` Lock & Gapless Fiscal Series Registry):** Operational sales e-documents (`e-Fatura, e-Arşiv, e-Adisyon, e-İrsaliye`) issued by Panoptesh use dedicated gapless series prefixes per `VKN` (`separate from Logo and offline Edge series`) and carry a locked GİB `ETTN` when exported to `Logo` so `Logo` records the accounting entry without ever re-sending a duplicate document to GİB.
     3. **Clean `Cari` Master Boundary:** Transient B2C guests post to consolidated *Muhtelif Müşteriler* accounts in `Logo`, while 1:1 `Cari` cards are synced only for B2B Agencies, Corporates, Suppliers, Commercial Tenants, and *Devremülk* Owners.
     4. **Stock Sub-Ledger Boundary:** Panoptesh (`WMS-04`) is the sole physical SKU/lot sub-ledger (`using FEFO for physical picking and Weighted-Average / FIFO consistent with Logo for costing`) and exports GL-summarized purchase (`150`) and monthly consumption (`740`) vouchers to `Logo` (preventing unit-conversion rounding drift in `e-Defter`).
     5. **Multi-VKN Inter-Company Clearing & Month-End Straddle Accruals:** Binds `1 Folio Window = 1 Seller VKN`, supports automatic inter-company clearing vouchers (`136 <-> 336`) when a guest charges another VKN's outlet to their room folio, and posts month-end straddle-stay revenue accruals with Day-1 auto-reversal (*Ters Kayıt*).
3. **Two-Tier Policy Toggles (Operational Toggles vs. Protected Statutory Guards):**
   * **Operational Policy Toggles:** Every operational lock or validation gate (check-in child-age mismatches, POS severe allergy alerts, blind receiving dock, housekeeping *Demirbaş* room checks, credit-limit blocks, blind cash drops, and approval thresholds) is freely configurable by the Administrator (`Strict Block`, `Supervisor PIN Override`, `Warning + Audit Queue`, or `Disabled`).
   * **Protected Statutory Compliance Guards:** Mandatory government and consumer-protection laws (`KBS` police/jandarma reporting, `634 KMK Art. 59` $\ge 15$-day deed minimum, `6502 TKHK Art. 50` dynamic 14-day timeshare cooling-off lock, `TKHK Art. 4(5)` *Nama Yazılı Senet* & `Art. 19` acceleration rules, `KVKK` masking, and `<216m` minor guardian co-signature) default to strictly active in a separate **Statutory Compliance** tab and require a high-level Super-Admin / Legal warning confirmation to modify, preventing accidental non-compliance.
4. **Pragmatic Hardware (`Kale Kilit` Smart Locks), IoT & Offline Survival Posture:**
   * All core workflows operate 100% with standard desk, tablet, mobile, barcode, and keyboard entry. Standard hotel peripherals—including **Kale brand smart hotel locks and lock cards (`Kale Kilit`)**, passport scanners, fiscal `YN ÖKC / EFT-POS` terminals (`GMP-3`), and receipt printers—connect via modular adapters (`EXEC-06B`), while any physical IoT/telemetry integrations are scoped directly with the client based on actual on-site hardware.
   * **Offline / Internet-Outage Resilience:** Tier-0 operational stations (Front Desk Check-In & Key Encoding `PMS-03/04`, Touch POS `FNB-01`, Mobile Housekeeping `OPS-02`, Main Gate `SEC-03`, and Emergency Evacuation Muster `SEC-05`) maintain local offline/edge survival queues and auto-cached **Printable Downtime Report Packs** (`In-House List, Arrivals, Folio Balances, Allergies, Kids Club Roster, Muster List`) so resort operations never halt during WAN outages.
5. **UI Surface Classification & Staff Access Modes:**
   * **`Workspace`:** A primary navigable screen, standalone mobile app, or partner web portal.
   * **`Drawer / Mode`:** A contextual slide-over panel, sub-tab, or view mode embedded inside a declared parent Workspace so staff menus stay clean.
   * **`Report Pack`:** Standard operational print, PDF, and Excel reports rendered inside the Operational Report Center (`EXEC-08`, enumerated across **32 Departmental Report Families** in Section 4.1).
   * **Access Modes:** `Named Desk Seat` (individual management/back-office login), `Shared Shift Terminal` (front-desk, POS, KDS, or gate station with fast staff PIN/badge switching), and `Mobile Field Device` (smartphones/tablets for Housekeeping, Bell/Valet, Technical, Waiters, Recreation, and Security).

---

## 2. High-Level Competitor Ecosystem Map

Why hotels and multi-facility resorts currently end up buying 6 to 10 disconnected software systems—and how Panoptesh unifies them while connecting to `Logo / Mikro`:

| Operational Domain | Global Competitors | Turkish Market Competitors | What Competitors Provide vs. What Panoptesh Unifies |
| :--- | :--- | :--- | :--- |
| **Core PMS & Front Office** | Oracle Opera Cloud, Mews, Protel, Cloudbeds, Infor HMS | ElektraWeb, Sedna, ModHotel, Sistem Otel, RMOS | Provide Room Rack, Check-In/Out, and Folios. Struggle with multi-level Lock-Off suites, multi-scope family wristbands, peak turnover wave coordination, and multi-facility resort scheduling. |
| **CRS, TO Vouchers & Channel Mgr** | SiteMinder, SynXis, Amadeus iHotelier, Revinate | ElektraWeb, HotelRunner, Paximum, Sejour, Reseliva | Separate portals for OTA sync, Tour Operator voucher entry, and call-center quotes; agents must switch between phones, WhatsApp, payment links, and manual contract price-checking (*Fiyat Kontrol*). |
| **Revenue Management (`RMS`)** | IDeaS G3, Duetto, Atomize, Pace | ElektraWeb RMS (basic rules) | Standalone room-only `RevPAR` tools blind to total resort spend (`TRevPAR`), package allowance splits, and exact completed-month child age brackets. |
| **F&B POS & Kitchen (`KDS`)** | Oracle Simphony, Lightspeed, Toast, InfoGenesis | Adisyo, SambaPOS, Protel Simphony, Elektra POS | Touchscreen order grids and kitchen printers; often disconnected from PMS guest allergy profiles, live meal-plan/package allowances, course firing schedules, and real-time recipe stock. |
| **Spa, Thermal & Clinic** | Book4Time, TAC Reservation Assistant, Zenoti | ElektraWeb Spa, Meddata / Bizmed (`HBYS`) | 2D appointment calendars without simultaneous multi-resource locking (`Cabin × Multi-Therapist × Equipment × Buffer`), Private Family Bath (*Aile Banyoları*) turnaround boards, or Health Tourism `KDV` exemption unbundling. |
| **Recreation, Kids & Rentals** | Rentrax, Roller, KidCheck, Smartwaiver | Paper clipboards, standalone Excel sheets | Largely unserved by hotel PMS vendors; resorts rely on paper waivers, paper Mini Club sign-in sheets, and disconnected equipment rental tools. |
| **Procurement, Stock & Cost (`WMS`)** | Oracle Materials Control (`MC`), BirchStreet, Fourth | ElektraWeb Stock, Logo Malzeme, Netsis | Often expose PO quantities at the receiving dock, lack sub-cut butchery yield costing, and omit buffet/staff meals from Actual vs. Theoretical (`AvT`) variance. |
| **Timeshare (*Devremülk*) & HOA** | Riser, SPI Software, Emphasys | Custom SQL/Excel trackers, Apsiyon (urban HOA) | Disconnected from the live hotel PMS Room Rack, OTA Rental Pool (*Kiralama Havuzu*), utility sub-meters, `TKHK` consumer cooling-off/installment rules, and `634 KMK` General Assembly voting caps. |
| **Finance (`ERP`) & HR / Payroll** | SAP S/4HANA, SunSystems, Workday, UKG | Logo Tiger/Netsis, Mikro, Dia, Luca, Kolay İK | Statutory accounting and payroll systems (`Logo / Mikro`) remain the system of record for tax filings and `e-Defter`, while Panoptesh automates all operational hotel sub-ledgers, USALI departmental P&Ls, and `Logo / Mikro` voucher sync. |

---

## 3. Department-by-Department Catalog of Positions, Tools & Screens (`Depts 01–20`)

---

### Department 01: Executive Management, Platform Administration & Governance
*Scope: Core Foundation — Multi-property oversight, USALI business intelligence, operational reporting, Maker-Checker approvals, Admin Policy Toggles, Composable Sub-Facility configuration, RBAC, ElektraWeb migration tools, `Logo / Mikro` sync monitoring, and `KVKK` privacy.*

#### 1.1 Positions & Roles (`11 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Board Member / Ownership Representative** | Reviews consolidated multi-property `GOPPAR`, cash flow, CAPEX progress, and owner yields. | `Named Desk / Mobile Seat` |
| **Asset Manager (Owner-Side)** | Audits management contract KPIs, base/incentive fees, reserve fund (*FF&E*) spend, and property benchmarks. | `Named Desk Seat` |
| **General Manager (`GM`)** | Oversees daily property performance, morning flash reports, VIP escalations, and high-value approvals. | `Named Desk / Mobile Seat` |
| **Resident Manager / Hotel Manager (`Otel Müdürü`)** | Directs day-to-day resort operations across rooms, F&B, thermal/spa, and recreation sub-facilities. | `Named Desk / Mobile Seat` |
| **Rooms Division Director (`Odalar Bölümü Direktörü`)** | Oversees Front Office, Housekeeping, Guest Relations, Bell/Valet, and reservation conversion performance. | `Named Desk / Mobile Seat` |
| **Executive Assistant Manager (`EAM`)** | Coordinates cross-departmental special projects, peak turnover readiness, and executive duty coverage. | `Named Desk / Mobile Seat` |
| **Quality & Brand Standards Manager (`Kalite Müdürü`)** | Manages service recovery SLAs, quality checklists, ISO/TSE audits, and guest satisfaction trends. | `Named Desk / Tablet Seat` |
| **Sustainability & Environmental Officer (`ESG / Sürdürülebilirlik Uzmanı`)** | Tracks per-occupied-room energy/water/waste metrics and Ministry Sustainable Tourism certification. | `Named Desk Seat` |
| **Platform / System Administrator** | Configures tenant sub-facilities, `RBAC` roles, Admin Policy Toggles, seat/terminal licenses, and master codes. | `Named Desk Seat` |
| **Legal, Privacy & Compliance Officer (`KVKK / GDPR Uzmanı`)** | Governs the Legal Rule Registry, `VERBİS / KVKK` retention schedules, DSAR requests, and consent ledgers. | `Named Desk Seat` |
| **Internal Auditor / Revenue Protection Officer** | Investigates rebates, voids, manual rate overrides, break-glass events, and ledger reconciliation exceptions. | `Named Desk Seat` |

#### 1.2 Operational Tools & Utilities
* **Composable Sub-Facility Studio:** Configures any venue (`Spa, Private Baths, Clinic, Kids Club, Adventure Park, Equipment Rental, Restaurant, Minimarket, Leased Shop`) by attaching modular capabilities (`Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry`).
* **Admin Policy Toggle & Maker-Checker Governance Engine:** Central matrix where administrators configure whether operational rules act as `Strict Blocks`, `Supervisor PIN Overrides`, `Warnings with Audit Tasks`, or `Off`, plus Maker-Checker dual-control and automatic Night Manager delegation (configurable window, default `23:00–07:00`).
* **USALI 12th Ed. Semantic BI & Operational Report Center:** Provides both interactive drag-and-drop management pivots (`Hotel + Devremülk + Spa + F&B + Stock`) and ~200 standard printable/scheduled hotel operational reports.
* **ElektraWeb Migration Studio & `Logo / Mikro` Connector Hub:** Imports legacy `ElektraWeb` profiles, reservations, contracts, and balances for Alpha/Beta cutover, and monitors ongoing accounting/e-document synchronization with `Logo / Mikro`.

#### 1.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`EXEC-01A`** | `Workspace` | **Executive Morning Flash & Daily Comparison Dashboard** | Opera *Manager Flash* / ElektraWeb *Yönetim Özeti* | GM, Board, Resident Mgr, CFO | Web / Mobile / Scheduled PDF | Yesterday Actual vs. Budget vs. STLY (`Occupancy, ADR, RevPAR, TRevPAR, GOPPAR`), department revenue breakdown, and automated morning email/WhatsApp distribution. |
| **`EXEC-01B`** | `Workspace` | **Live Campus Command Wall & Bottleneck Radar** | Custom NOC dashboards | GM, Resident Mgr, Rooms Div Dir, EAM | Web / Wall Screen | Real-time arrival/departure wave progress, live outlet cover flow, spa/private-bath occupancy, gate queue, and active SLA alerts. |
| **`EXEC-02`** | `Workspace` | **USALI Business Intelligence Studio & AI Query Copilot** | PowerBI / Duetto Analytics | GM, CFO, Asset Mgr, Revenue Dir | Web Full-Canvas | Drag-and-drop cross-module pivots (`Hotel + Devremülk + Spa + F&B + WMS`) and guardrailed natural-language metric queries with source-voucher drill-down. |
| **`EXEC-03`** | `Workspace` | **Maker-Checker Governance & Approval Inbox** | SAP *Workflow Inbox* | GM, CFO, Duty Mgr, Dept Heads | Web + Mobile | Pending high-risk mutations (`rebates, rate overrides, contract cancellations`) with `Before vs. After` diffs and 2FA approval/rejection controls. |
| **`EXEC-04A`** | `Workspace` | **Tenant Seat, Shift-Terminal & Subscription Console** | Opera *OIM* / Mews *Subscriptions* | Platform Admin, GM | Web Full-Canvas | Named User Seats vs. Shared Shift Terminals, staff PIN/badge fast-switch binding, and module pack toggles. |
| **`EXEC-04B`** | `Workspace` | **Composable Sub-Facility Studio** | Opera *Property Config* | Platform Admin, Resident Mgr, CFO | Web Split-Wizard | Visual property topology tree and 6-step capability composer (`Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry`). |
| **`EXEC-04C`** | `Workspace` | **Admin Policy Toggles & Statutory Parameter Registry** | ElektraWeb *Sistem Parametreleri* | Platform Admin, CFO, GM, Legal | Web Data Grid | **Two-Tier Policy Governance** (`Tab 1: Operational Toggles` vs. `Tab 2: Protected Statutory Compliance Guards`), Daily `TCMB` FX Rate Rules, effective-dated tax rates (`KDV, Konaklama Vergisi, TGA`), child age rules, and HOA penalty rates. |
| **`EXEC-05`** | `Workspace` | **Immutable Audit Trail & Override Explorer** | Opera *User Activity Log* / ElektraWeb *Loglar* | Internal Auditor, Compliance, Platform Admin | Web Grid + Drawer | Filterable log of every create/update/void/override action across all modules with field-level JSON payload diffs. |
| **`EXEC-06A`** | `Workspace` | **Integration Hub (`Logo / Mikro`, E-Documents, `KBS`, OTAs)** | Opera *OXI / OHIP* / ElektraWeb *Entegrasyonlar* | Platform Admin, IT Manager | Web Full-Canvas | Live sync status, retry queues, and error logs for `Logo / Mikro` 1-way voucher push / reverse cost summary pull, Special Integrators (`e-Fatura / e-Arşiv` with locked `ETTN`), `KBS`, OTAs, and payment gateways. |
| **`EXEC-06B`** | `Drawer / Mode` | **Peripheral & Hardware Adapter Monitor** | Device managers | Platform Admin, IT Manager | Web Tab in `EXEC-06A` | Connection status for `EFT-POS` terminals, passport scanners, keycard/wristband encoders, turnstiles, and optional on-site meters/sensors. |
| **`EXEC-07`** | `Workspace` | **RBAC Role, Field-Masking & Auditor Access Designer** | Opera *Role Manager* / ElektraWeb *Yetkiler* | Platform Admin, Compliance, CFO | Web Full-Canvas | Role permission matrix, PII field masking (`TCKN, health, VIP folios`), outlet scoping, and **Time-Boxed Read-Only Sworn CPA (`YMM`) / Auditor Role**. |
| **`EXEC-08`** | `Workspace` | **Operational Report Center, Scheduler & Offline Downtime Pack** | Opera *Reports* / ElektraWeb *Raporlar* | All Dept Heads, Auditors, Front Desk | Web Full-Canvas | Central library of **32 Departmental Report Families (~200 standard reports, listed in Section 4.1)** with filter presets, PDF/Excel/CSV export, scheduled email/printer jobs, and **Auto-Cached Offline Downtime Report Packs**. |
| **`EXEC-09`** | `Workspace` | **Multi-Language Document, Reg-Card & Messaging Template Studio** | Opera *Confirmation Letters* | Platform Admin, Marketing, Legal | Web Visual Editor | Designs confirmation letters, digital reg cards, folio/invoice layouts, waivers, BEOs, and WhatsApp/SMS/email templates (`TR, EN, DE, RU, AR-RTL`). |
| **`EXEC-10`** | `Workspace` | **Legacy Data Import, Alpha Shadow-Replay & Beta Cutover Studio** | Vendor migration tools | Platform Admin, Implementation Lead | Web Full-Canvas | Imports `ElektraWeb` profiles, future reservations, contracts, room codes, AR balances, and stock lots; runs **Alpha Shadow-Replay Parity Verification** and **Mid-Stay (`IN-HOUSE`) Open Folio / Active `KBS` Beta Cutover Transfer**. |
| **`EXEC-11`** | `Workspace` | **`KVKK / GDPR` Privacy, `VERBİS`, Consent & Retention Console** | Standalone privacy tools | Legal & Compliance Officer | Web Full-Canvas | `VERBİS` data inventory, DSAR lookup, marketing consent (`İYS`) audit, and retention schedules. |
| **`EXEC-12`** | `Workspace` | **Multi-Property Chain Template & Config Inheritance Studio** | Opera Cloud *Enterprise Templates* | Chain HQ Admin, Platform Admin | Web Full-Canvas | Publishes chart-of-accounts mappings, master codes, rate structures, and SOP templates across sister properties with controlled local overrides. |
| **`EXEC-13`** | `Drawer / Mode` | **Alert Routing, SLA Escalation & Night Delegation Matrix** | HotSOS *Escalation Rules* | Platform Admin, GM, Rooms Div Dir | Web Tab in `EXEC-03/07` | Configures P1/P2 escalation paths and **time-of-day Maker-Checker delegation** (routing overnight operational approvals to the Duty/Night Manager). |
| **`EXEC-14`** | `Workspace` | **Master Code & Reason-Code Tables Studio** | Opera *Config* / ElektraWeb *Tanımlar* | Platform Admin, CFO, Revenue Dir | Web Data Grid | Central dictionary for Market Segments, Source Codes, Transaction (`Trx`) Codes, Payment Methods, and mandatory **Reason Codes** (`Void, Rebate, Comp, Room Move, OOO, Cancel`). |
| **`OPS-00`** | `Workspace` | **Cross-Department Digital Shift Logbook (*Nöbet Defteri*)** | Opera *Logbook* / Alice | Duty Mgr, FOM, Exec HK, Chief Eng, Security Mgr | Web + Mobile | Structured shift-handover log linking notes directly to rooms, guest profiles, VIP arrivals, and open incidents with incoming-shift read acknowledgment. |

---

### Department 02: Revenue Management (`RMS`), Pricing & Distribution Strategy
*Scope: Unit/Lock-Off topology, rate hierarchy, cancellation/deposit policies, package wrappers, completed-month child pricing, pickup/pace analytics, and yield management.*

#### 2.1 Positions & Roles (`4 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Director of Revenue Management (`Gelirler Direktörü`)** | Sets pricing strategy, seasonal BAR levels, overbooking/wash buffers, and group displacement hurdles. | `Named Desk Seat` |
| **Revenue Analyst** | Monitors daily pickup/pace vs. STLY, competitor rate shopping, OTA parity, and stay-pattern restrictions (`CTA, CTD, MinLOS`). | `Named Desk Seat` |
| **Contracting Manager (`Kontrat Müdürü`)** | Structures seasonal B2B tour operator tariffs, Early Booking (`EB`) tiers, cumulative `SPO` rules, and allotment allocations. | `Named Desk Seat` |
| **Distribution & Rate Loading Specialist** | Loads rate plans, package wrappers, child age matrices, and channel mappings across direct, OTA, GDS, and bedbank channels. | `Named Desk Seat` |

#### 2.2 Operational Tools & Utilities
* **Lock-Off Directed Acyclic Graph (`DAG`) Composer:** Models composite suites (`3+1 Parent = 2+1 Child A + 1+0 Child B`) with automatic mutual exclusion so booking a parent or child immediately updates effective availability across all channels.
* **Contiguous Completed-Month Child-Age Pricing Engine:** Validates gap-free child pricing brackets from `0` to `215 completed months` (`0–17.99 years`) across `1st, 2nd, 3rd+ Child` and single-adult vs. double-adult occupancy rules.
* **Cross-Facility Package Wrapper & USALI Allowance Splitter:** Decomposes bundled packages (`Half-Board, All-Inclusive, Thermal Cure, Family Adventure Bundle`) into departmental revenue allowances (`Rooms, F&B, Spa, Recreation`) at their statutory `KDV` rates with daily or stay-level breakage rules.
* **Pickup/Pace Forecaster & Hurdle Engine:** Tracks On-The-Books (`OTB`) pace vs. Same-Time-Last-Year (`STLY`) and recommends rate tiers and stay restrictions (`MinLOS, CTA, CTD`).

#### 2.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-01-CFG`** | `Workspace` | **Physical Unit & Lock-Off Topology Builder** | Opera *Component Rooms* / ElektraWeb *Oda Tanımları* | Platform Admin, Revenue Dir, FOM | Web Visual Graph | Building/Floor/Unit hierarchy, Lock-Off Parent-Child composer, bed/accessibility attributes, HK effort credits, and *Demirbaş* template binding. |
| **`PMS-12`** | `Workspace` | **Revenue Management (`RMS`) Rate, Restriction & Hurdle Matrix** | IDeaS *G3* / Duetto / ElektraWeb *Fiyat Matrisi* | Revenue Dir, Revenue Analyst | Web Full-Canvas | 365-day grid with **4 View Modes** (`Rates`, `Restrictions [CTA/CTD/MinLOS]`, `Hurdles`, `Effective Lock-Off Availability`) and comp-set rate ribbon. |
| **`PMS-12-RTE`** | `Drawer / Mode` | **Rate Plan, Derived-Rate, Day-Use & Hierarchy Configurator** | Opera *Rate Codes* / ElektraWeb *Fiyat Kodları* | Revenue Analyst, Rate Loader | Web Mode in `PMS-12` | Configures base BAR rates, derived `% / ± amount` rate plans (`Non-Refundable, Corporate, Long-Stay`), **Day-Use (*Günübirlik*)** rate plans, meal-plan inclusions, and channel sell limits. |
| **`PMS-12-POL`** | `Drawer / Mode` | **Cancellation, Deposit & No-Show Policy Studio** | Opera *Deposit / Cancel Rules* | Revenue Dir, Contracting Mgr | Web Mode in `PMS-12` | Defines seasonal/channel deposit schedules (`e.g., 30% at booking, 70% before arrival`) and tiered cancellation/early-departure penalty formulas. |
| **`PMS-12-CAL`** | `Drawer / Mode` | **Season, Holiday, School-Break & Demand Event Calendar** | Duetto *Events Calendar* | Revenue Analyst, Contracting Mgr | Web Mode in `PMS-12` | Maps domestic/international school holidays, *Bayram* periods, congresses, and peak demand weights used by forecasting and timeshare season bands. |
| **`PMS-12-FC`** | `Workspace` | **Demand Forecast, Pickup/Pace & `STLY` Segment Analyzer** | IDeaS / Duetto *Pickup & Pace* | Revenue Dir, GM, DOSM | Web Full-Canvas | Day-by-day OTB rooms/revenue, `1d / 7d / 30d` pickup curves vs. `STLY` and budget, wash/cancellation curves, and segment mix. |
| **`PMS-12-GRP`** | `Drawer / Mode` | **Group & Allotment Displacement Evaluator** | IDeaS *Group Evaluation* | Revenue Dir, MICE Sales Mgr | Web Drawer in `PMS-12/08` | Compares proposed group/tour block net profit (`Rooms + Banquet F&B + Spa`) against displaced transient demand to calculate Minimum Acceptable Rate (`MAR`). |
| **`PMS-12-PKG`** | `Workspace` | **Cross-Facility Package Wrapper & Allowance Studio** | Opera *Package Codes* / ElektraWeb *Paket Tanımları* | Revenue Dir, CFO, Rate Loader | Web Full-Canvas | Configures bundled packages (`BB, HB, AI, Thermal Cure`), departmental allowance splits, statutory `KDV` rates, rollover vs. daily breakage, and upsell routing. |
| **`PMS-12-AGE`** | `Drawer / Mode` | **Contiguous Child-Age Bracket & Family Supplement Builder** | ElektraWeb *Çocuk Yaş İndirim Tablosu* | Revenue Dir, Contracting Mgr | Web Mode in `PMS-12` | Visual contiguous timeline (`0..215 completed months`) preventing age gaps or overlaps; sets free-child quotas and single-parent (`Single + Child`) pricing rules. |
| **`PMS-11`** | `Workspace` | **Native 2-Way Channel Manager (`Global Switches & Turkish Channels`)** | SiteMinder / HotelRunner / ElektraWeb *Kanal Yöneticisi* | Distribution Spec, Revenue Analyst | Web Full-Canvas | Native 2-way availability/rate/restriction & booking sync across core global OTA/bedbank switches (`Booking.com, Expedia, Airbnb, Hotelbeds, GDS, Metasearch`) and major Turkish domestic channels (`ETS, Jolly, Setur, Tatilbudur, Sejour, Paximum, HalalBooking`), VCC rules, and **Overbooking Resolution Queue**. |

---

### Department 03: Central Reservations (`CRS`), Tour Operator Voucher Ops & Call Center (`CRO`)
*Scope: Tour operator XML/voucher ingestion, automated contract price-checking (*Fiyat Kontrol*), direct voice/WhatsApp/web inquiries, family quotes, `3D Secure Pay-by-Link`, and deposit follow-up.*

#### 3.1 Positions & Roles (`6 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Reservations Manager (`Rezervasyon Müdürü`)** | Oversees all direct, OTA, and B2B tour-operator booking pipelines, inventory accuracy, and pre-arrival deposit compliance. | `Named Desk Seat` |
| **Call Center (`CRO`) Manager** | Manages inbound/outbound sales conversion, agent commission attribution, and abandoned-quote recovery campaigns. | `Named Desk Seat` |
| **Call Center (`CRO`) Team Leader** | Monitors live call/chat queues, coaches agents, and approves repeat-guest courtesy discounts. | `Named Desk Seat` |
| **Call Center Reservations Sales Agent** | Handles phone/WhatsApp inquiries, builds completed-month family quotes, sends hosted quote links & `3DS Pay-by-Link`, and confirms stays. | `Named Desk Seat` |
| **Tour Operator (`TO`) Voucher & Price-Check Specialist** | Processes incoming agency XML/EDI/email vouchers, audits contract/`EB`/`SPO` pricing discrepancies (*Fiyat Kontrol*), and handles amendments. | `Named Desk Seat` |
| **Reservations Modification & Deposit Specialist** | Tracks advance deposit due dates, matches pre-arrival bank wires, manages waitlists, and resolves cross-channel duplicate bookings. | `Named Desk Seat` |

#### 3.2 Operational Tools & Utilities
* **Tour Operator (`TO`) Voucher Inbox & Automated Contract Price-Check Engine (*Fiyat Kontrol*):** Ingests B2B agency bookings (`via Sejour/Paximum/Juniper XML or voucher import`) and automatically recalculates the expected net price against the loaded contract (`PMS-14A`), `EB` window, `SPO` stacking rules, `7=6` free nights, and child completed-month ages, flagging any under-priced agency voucher before arrival.
* **CTI Caller Screen-Pop, Hosted 3-Option Quote & `3DS Pay-by-Link` Tracker:** Connects via CTI webhook (`3CX, Alotech, Bulutfon, Karel`) to pop the caller's Golden Profile (`PMS-09`), dispatches a hosted 3-tier (`Good / Better / Best`) quote link over WhatsApp/SMS/Email, and tracks bank `3D Secure` payment link completion (`Link Opened -> Paid`).

#### 3.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-02`** | `Workspace` | **Unified Fast-Quote & Family Availability Workbench** | Opera *Look to Book* / ElektraWeb *Hızlı Rezervasyon* | CRO Agent, Res Spec, Receptionist | Web 3-Column Full-Canvas | Flexible date matrix (`±3d`), child birthdate completed-month calculator, Lock-Off & category comparison, itemized package/tax breakdown, and CTI screen-pop bar. |
| **`PMS-15`** | `Workspace` | **Call Center (`CRO`) Quote-to-Close & `Pay-by-Link` Console** | Revinate *Reservation Sales* / ElektraWeb *Çağrı Merkezi* | CRO Agent, CRO Team Lead, CRO Mgr | Web Full-Canvas | Hosted 3-option (`Good/Better/Best`) quote sender, **`3D Secure Pay-by-Link` installment tracker**, abandoned-quote callback queue, and agent commission ticker. |
| **`PMS-14-INB`** | `Workspace` | **Tour Operator (`TO`) Voucher Inbox & Contract Price-Check Queue (*Fiyat Kontrol*)** | ElektraWeb *Acenta Fiyat Kontrol* / Sejour Bridge | TO Voucher Spec, Res Mgr, Income Auditor | Web Full-Canvas | Ingests TO bookings/amendments, runs **automated Contract + `EB` + `SPO` + Child Age price recalculation**, flags rate discrepancies, and generates 1-click agency discrepancy notices. |
| **`PMS-02-RES`** | `Workspace` | **Reservation Master Workspace (Stay, Sharer, Concept Upgrade & Routing)** | Opera *Reservation* / ElektraWeb *Rezervasyon Kartı* | Res Spec, CRO Agent, Receptionist | Web Workspace + Drawers | Manages stay dates, staggered companion sub-stays (`Sharers`), **Mid-Stay Meal-Plan / Concept Upgrades (`BB -> HB -> AI` with pro-rata allowance update)**, and modular drawers for **Automated Folio Routing Rules**, **Traces**, and **Cancellation Penalties**. |
| **`PMS-02-DEP`** | `Drawer / Mode` | **Advance Deposit Due-Date & Wire-Match Queue** | Opera *Deposit Ledger* | Res Deposit Spec, AR Accountant | Web Mode in `PMS-02/15` | Tracks pending pre-arrival deposits, triggers automated `Pay-by-Link` reminders before option expiry, and matches incoming reservation bank wires. |
| **`PMS-02-WL`** | `Drawer / Mode` | **Waitlist, Option-Hold & Duplicate-Booking Resolver** | Opera *Waitlist Screen* | Res Spec, CRO Agent | Web Mode in `PMS-02/15` | Prioritized waitlist queue with automatic inventory-release matching and cross-channel fuzzy duplicate reservation detector. |

---

### Department 04: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
*Scope: B2B sales CRM, tour operator contracts, `SPO` & stop-sale broadcasting, `EB` advance cash ledgers, group rooming lists, regulated medical congresses (`TİTCK`), function space diary, and banquet operations.*

#### 4.1 Positions & Roles (`10 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Director of Sales & Marketing (`DOSM`)** | Leads annual B2B tour-operator negotiations, corporate RFP targets, MICE strategy, and commercial revenue goals. | `Named Desk Seat` |
| **B2B Tour Operator & Wholesale Manager** | Manages agency contracts, seasonal allotments, release calendars, Early Booking (`EB`) advances, and stop-sales. | `Named Desk Seat` |
| **Corporate & Government Accounts Manager** | Manages company negotiated rates (`LRA / NLRA`), corporate credit limits, and room-night production commitments. | `Named Desk Seat` |
| **MICE & Congress Sales Manager** | Quotes residential conferences, pharmaceutical/medical congresses (`TİTCK / EFPIA`), and incentive groups. | `Named Desk Seat` |
| **Wedding & Social Events Sales Manager** | Sells and coordinates resort weddings, gala dinners, menu tastings, and ceremony space blocks. | `Named Desk / Tablet Seat` |
| **Sales & Contracting Coordinator** | Enters approved B2B contracts/SPOs, tracks group pickup blocks, and supports PCO/agency rooming-list imports. | `Named Desk Seat` |
| **Conference & Banquet Event Coordinator** | Drafts Banquet Event Orders (`BEO`), manages Day Delegate Rate (`DDR`) packages, and coordinates event changes. | `Named Desk / Tablet Seat` |
| **Banquet Operations Manager (`Banket Müdürü`)** | Oversees all ballroom setups, banquet food/beverage service, casual labor staffing, and guaranteed-vs-actual cover billing. | `Named Desk / Tablet Seat` |
| **Banquet Captain (`Banket Şefi`)** | Runs the banquet floor during events, receives live redline `BEO` updates on tablet, and captures organizer sign-off on the Banquet Check. | `Mobile Tablet Device` |
| **Audio-Visual (`AV`) & Stage Technician** | Sets up ballroom projectors, LED walls, Simultaneous Interpretation booths, and stage lighting per the `BEO`. | `Mobile Field Device` |

#### 4.2 Operational Tools & Utilities
* **B2B Tour Operator Contract, `SPO` & `EB` Advance Burn-Down Engine:** Separates contract rate loading (`PMS-14A`), live allotment/release monitoring (`PMS-14B`), and pre-season `EB1/EB2/EB3` cash advance deduction ledgers (`PMS-14C`, including configurable post-cutoff name-swap rules and **Tour Driver / Guide [*Şoför / Rehber*] & Group Free-Pax [`20+1`] rules**).
* **Group Rooming List & Congress Routing Templates (`PMS-08`):** Imports group/PCO rooming lists, creates a **Virtual `PM` Group Master Folio**, applies group free-pax (`20+1`) and driver/guide rules, and applies standard `PMS-05` Folio Routing Templates (including single-occupancy sponsor vs. companion split routing for regulated medical congresses).
* **Divisible Ballroom Gantt & Live Redline `BEO` Broadcaster:** Schedules combinable function spaces (`Grand Ballroom = Hall A + Hall B + Hall C`) with setup/teardown buffers and broadcasts live redline cover/menu/AV modifications to Kitchen KDS (`FNB-02`) and Banquet Captain tablets (`SLS-02`).

#### 4.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SLS-01`** | `Workspace` | **B2B, Corporate & MICE Sales `CRM` Pipeline** | Amadeus *Delphi* / Opera *S&C Accounts* | DOSM, Corporate/MICE/Wedding Sales Mgrs | Web + Mobile | Account/agency hierarchy, contact log, site-inspection calendar, RFP opportunity pipeline, lost-business reason tracker, and annual contract targets. |
| **`PMS-14A`** | `Workspace` | **B2B Tour Operator Contract & Tariff Studio** | ElektraWeb *Acenta Kontrat* | Contracting Mgr, B2B Mgr, Sales Coord | Web Full-Canvas | Seasonal rate grids, meal-plan/child supplements, free-night (`7=6, 14=12`) rules, **Tour Driver/Guide (*Şoför/Rehber*) & Group Free-Pax (`20+1`) rules**, and configurable **Anti-Name-Swap Cutoff Guard**. |
| **`PMS-14B`** | `Drawer / Mode` | **Tour Operator Allotment, Release Period & Pickup Monitor** | Opera *Allotment Grid* / ElektraWeb *Kontenjan* | B2B Mgr, Revenue Analyst | Web Mode in `PMS-14A` | Tracks guaranteed vs. release-period (`T-14d / T-7d`) agency blocks, utilization %, and unsold allotment auto-release. |
| **`PMS-14C`** | `Drawer / Mode` | **Early Booking (`EB`) Advance Cash Burn-Down Ledger** | ElektraWeb *EB Avans Takibi* | B2B Mgr, AR Accountant, CFO | Web Mode in `PMS-14A` | Tracks pre-season tour operator cash/guarantee advances against per-stay deduction ratios and remaining advance balances. |
| **`PMS-14-SPO`** | `Drawer / Mode` | **Special Promotion Offer (`SPO`), Stop-Sale & Release Broadcaster** | Sejour / HotelRunner *Stop-Sale Push* | B2B Mgr, Contracting Mgr, Revenue Dir | Web Mode in `PMS-14A` | Creates date-bounded `SPO` discounts (`combinable vs. non-combinable rules`) and broadcasts 1-click Stop-Sale / Open-Sale notices to connected agencies. |
| **`PMS-14-CORP`** | `Drawer / Mode` | **Corporate Negotiated Rates (`LRA/NLRA`) & Production Tracker** | Opera *Company Negotiated Rates* | Corporate Sales Mgr, DOSM | Web Mode in `SLS-01` | Links corporate rate codes to company profiles, tracks room-night production vs. volume commitments, and monitors City Ledger credit status. |
| **`PMS-08`** | `Workspace` | **Group Block, Rooming List & Master Folio Routing Workbench** | Opera *Group Rooming List* / ElektraWeb *Grup Rezervasyon* | MICE Sales Mgr, Sales Coord, FOM | Web Spreadsheet Canvas | Bulk Excel/portal import, auto room assignment, Virtual `PM` Master Folio routing templates (`including congress sponsor vs. companion split`), **Driver/Guide & `20+1` Free-Pax allocator**, and bulk wristband/key pre-encoding. |
| **`PMS-13A`** | `Workspace` | **MICE Function Space Diary & Day-Delegate (`DDR`) Quote Studio** | Opera *Function Diary* / Delphi | MICE/Wedding Sales Mgr, Event Coord | Web Gantt Canvas | Interactive timeline for divisible ballrooms/meeting rooms (preventing parent/child double-booking), setup/teardown buffers, and per-person `DDR` package calculator. |
| **`PMS-13B`** | `Workspace` | **Banquet Event Order (`BEO`) Studio & Live Redline Broadcaster** | Delphi *BEO* / ElektraWeb *Banket* | Event Coord, Exec Chef, Banquet Mgr | Web + Tablet | Detailed `BEO` composer (`seating diagram, timed courses, AV, flower/cake specs`) that highlights post-publication **Redline Diffs** on Kitchen and Banquet tablets. |
| **`SLS-02`** | `Drawer / Mode` | **Banquet Floor Operations, Casual Staffing & Banquet Check** | Simphony *Banquet Check* / Delphi Ops | Banquet Mgr, Banquet Captain, AV Tech | Tablet Mode in `PMS-13B` | Room-turn setup checklist, casual/extra server shift roster, **Guaranteed vs. Actual Cover** counter, and digital organizer signature on the final Banquet Folio Check. |

---

### Department 05: Front Office, Reception, Cashiering & Night Audit
*Scope: Interactive room rack, express check-in/out, `KBS` police/jandarma reporting, multi-scope wristband/key encoding, mid-stay room moves/upsells, configurable `N`-window folios, fiscal cashiering (`e-Fatura / e-Arşiv / ÖKC`), cashier shift drops, online night audit, and morning income audit.*

#### 5.1 Positions & Roles (`9 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Front Office Manager (`FOM` / *Önbüro Müdürü*)** | Directs reception, cashiering, mass turnover wave execution, room upgrades, and billing dispute resolution. | `Named Desk / Tablet Seat` |
| **Assistant FOM / Duty Manager (`Nöbetçi Müdür`)** | Handles VIP greetings, Sleep/Skip occupancy discrepancies, and daytime/evening supervisor overrides. | `Named Desk / Mobile Seat` |
| **Night Manager (`Gece Müdürü`)** | Commands the property overnight (`23:00–07:00`), exercises delegated night approval authority, and oversees security/audit escalations. | `Named Desk / Mobile Seat` |
| **Front Desk Shift Leader (`Resepsiyon Vardiya Şefi`)** | Balances lobby desk queues, manages queue-rooms for early arrivals, and approves standard late-checkout tiers. | `Shared Shift Terminal` |
| **Receptionist / Front Desk Agent (`Resepsiyonist`)** | Executes check-ins/check-outs, scans IDs/Passports, transmits `KBS`, encodes wristbands/keys, and processes room moves. | `Shared Shift Terminal` |
| **Front Office Cashier (`Önbüro Kasiyeri`)** | Manages multi-window folios, processes split tenders (`EFT-POS`, FX cash, VCC, AR), issues `e-Fatura / e-Arşiv`, and closes shift blind drops. | `Shared Shift Terminal` |
| **Night Auditor (`Gece Denetçisi`)** | Resolves end-of-day exceptions (`no-shows, unsettled departures, rate variances`), runs online business-date rollover, and checks trial balance parity. | `Shared Shift Terminal` |
| **Guest Service Agent (`Boutique All-in-One Role`)** | Streamlined combined role (`Reception + Cashier + Concierge + Night Rollover`) used by smaller boutique/urban hotels. | `Shared Shift Terminal` |
| **Lobby Greeter / Queue Host (`Karşılama Görevlisi`)** | Triages arriving families during peak check-in waves, pre-scans IDs on mobile tablet, and escorts VIP/Timeshare owners to lounge seating. | `Mobile Tablet Device` |

#### 5.2 Operational Tools & Utilities
* **Interactive Hybrid & Lock-Off Tape Chart (`PMS-01`):** Displays composite Lock-Off parent suites and child units on adjacent lines with real-time Housekeeping badges and `SLEEP / SKIP` discrepancy indicators.
* **Express Check-In & Async `KBS` Outbox (`PMS-03`):** Scans family Passports/IDs (with manual keyboard fallback). Child-age bracket mismatches follow the property's **Admin Policy Toggle** (defaulting to a non-blocking warning that checks the family in and routes a **Rate Supplement / TO Discrepancy Task** to Morning Income Audit `PMS-10-IA`). Transmits `KBS` arrival/departure notices to Police (`EGM`) or Gendarmerie (`Jandarma`) via a resilient asynchronous queue.
* **Configurable `N`-Window Split Folio & Automated Tax/Routing Engine (`PMS-05`):** Supports **Segment Purpose Templates** (`Resort 4-Window: 1-Voucher/VCC, 2-Personal Extras, 3-Health/Clinical, 4-Sponsor/HOA Utilities` or `City Business 4–8 Window: Guest, Company, Travel Agency, Group Master PM`), automated routing rules, advance deposit deduction, prior `ÖKC` fiscal receipt deduction (*mahsup*), and statutory `Gider Pusulası` / buyer `e-İade` refund workflows.
* **Morning Income Audit Workbench (`PMS-10-IA`):** Reconciles daily room/package postings against POS Z-reports, audits all rebates, voids, comps, and manual rate overrides, and signs off daily revenue before exporting journals to `Logo / Mikro`.

#### 5.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-01`** | `Workspace` | **Interactive Hybrid & Lock-Off Tape Chart (`Room Rack`)** | Opera *Room Plan* / Mews *Timeline* / ElektraWeb *Oda Rack* | Receptionist, FOM, Duty Mgr, Night Mgr | Web Full-Canvas | Hierarchical Block/Floor/Lock-Off timeline, drag-and-drop room assignment, live HK status pills, `SLEEP/SKIP` discrepancy bar, and 4-step **Mid-Stay Room Move & Paid Upsell vs. Comp Upgrade Drawer**. |
| **`PMS-03`** | `Workspace` | **Express Family, Staggered-Sharer & Day-Use (*Günübirlik*) Check-In Console** | Opera *Arrivals* / ElektraWeb *Check-In* | Receptionist, Shift Leader, Lobby Greeter | Web Split-View | Single-grid family, staggered-sharer & **Day-Use (*Günübirlik*)** check-in, Passport/ID scan, **policy-toggled child-age discrepancy check**, async per-person `KBS` transmission, and individual early sharer checkout. |
| **`PMS-03-OUT`** | `Workspace` | **Departure Console: Express, Mass & Group Check-Out** | Opera *Departures / Quick Check-Out* | Receptionist, Cashier, Shift Leader | Web Full-Canvas | Due-out queue filterable by balance (`0.00 Express Ready`, `VCC Pending`, `Open Extras`), 1-click batch group checkout, async `KBS` exit dispatch, and key/wristband deactivation. |
| **`PMS-04`** | `Drawer / Mode` | **Multi-Scope Wristband, Cashless Top-Up & Key Encoder** | SALTO *Space* / Opera *Cut Keys* | Receptionist, Shift Leader | Web Drawer in `PMS-01/03/08` | Configures 4 independent scopes per person (`1. Door/Turnstile Access`, `2. POS Spend Cap & Pre-Paid Cashless Wallet Top-Up`, `3. Kids Club Guardian Custody`, `4. Wellness Tier`) with lost-band balance transfer and manual room+ID fallback. |
| **`PMS-05`** | `Workspace` | **Configurable `N`-Window Split Folio & Routing Studio** | Opera *Billing (8-Window Folio)* / ElektraWeb *Folyo* | Cashier, Receptionist, Duty Mgr | Web Full-Canvas | Side-by-side folio windows driven by **Purpose Templates** (`Resort 4W` vs. `City Corporate`), automated routing rule editor, line split/transfer, pre-auth tracker, and `e-Fatura / e-Arşiv` preview. |
| **`PMS-05-HIST`** | `Drawer / Mode` | **Folio History, Invoice Reprint & Statutory Refund Drawer** | Opera *Folio History* / ElektraWeb *Fatura İptal* | Cashier, Income Auditor, AR Spec | Web Mode in `PMS-05` | Search closed folios, reprint invoices, execute same-day `e-Arşiv` cancel, issue B2C signed **`Gider Pusulası`**, or match B2B buyer **`e-İade Faturası`** for post-checkout rebates. |
| **`PMS-06`** | `Drawer / Mode` | **Fiscal Cashiering, Split-Tender, Wristband Refund & `TCMB` FX Drawer** | Opera *Cashier Payment* / ElektraWeb *Tahsilat & Döviz* | Cashier, Receptionist | Web Drawer in `PMS-05/03-OUT` | Multi-tender settlement (`EFT-POS`, FX Cash via **Daily `TCMB` Exchange Rate Board**, OTA VCC, City Ledger AR), **Pre-Paid Wristband Unused Balance Refund**, Advance Deposit & prior `ÖKC` receipt deduction (*mahsup*), and `e-Fatura / e-Arşiv` issuance. |
| **`PMS-06-CLS`** | `Workspace` | **Front Office Cashier Shift Open/Close, Float & Blind Drop** | Opera *Cashier Closure* / ElektraWeb *Kasa Kapanış* | FO Cashier, Shift Leader, Night Auditor | Web Full-Canvas | Tracks cashier house float, foreign currency cash drawer, `EFT-POS` Z-batch totals, and policy-toggled **Blind Physical Cash Count** dropped to the General Cashier (`FIN-12`). |
| **`PMS-07`** | `Workspace` | **Mass Turnover Wave Controller (Peak Friday/Sunday Orchestrator)** | *Manual walkie-talkie coordination* | FOM, Exec Housekeeper, Bell Captain | Web Full-Canvas | Real-time command view coordinating Due-Out Departures $\rightarrow$ Priority Housekeeping Queue (`OPS-01`) $\rightarrow$ Waiting Arrivals (`auto-activating held keys + sending WhatsApp when room is inspected`). |
| **`PMS-10`** | `Workspace` | **Zero-Downtime Online Night Audit & Rollover Workbench** | Opera *End of Day* / ElektraWeb *Gün Sonu* | Night Auditor, Night Mgr | Web Full-Canvas | Readiness checklist, inline No-Show/Stay-Extension/Rate-Variance resolution, **24/7 outlet cutoff timestamp partitioning**, Package Allowance & Breakage sweep, and Trial Balance proof. |
| **`PMS-10-IA`** | `Workspace` | **Morning Income Audit & Revenue Protection Workbench** | ElektraWeb *Gelirler Kontrol* / Manual Excel | Income Auditor, Financial Controller | Web Full-Canvas | Reconciles PMS room/package postings vs. POS Z-reports, audits all rebates/voids/comps/child-age exceptions, and signs off daily revenue before `Logo / Mikro` journal export. |
| **`PMS-16`** | `Drawer / Mode` | **Digital Registration Card Pad & Queue-Room Manager** | Canary *Digital Reg Card* / Opera *Queue Rooms* | Receptionist, Lobby Greeter | Tablet Pad + Drawer in `PMS-03` | Tablet e-signature capture on statutory registration card (`including KVKK & pre-auth notices`) and live tracker for early-arrival guests waiting in **Queue Rooms**. |
| **`PMS-17`** | `Workspace` | **Wake-Up Calls, Guest Messages, Traces & Locator Console** | Opera *Traces & Wake-Up* / PBX Console | Receptionist, PBX Operator, Concierge | Web + PBX Bridge | Automated PBX/App wake-up call scheduler, inter-department reservation traces, and in-house guest facility locator. |

---

### Department 06: Concierge, Guest Relations (`CRM`), Bell Desk, Valet & Transport
*Scope: 360° Guest & Owner Golden Profile, omnichannel messaging, service-recovery SLAs, reputation hub, bell luggage custody, valet key-safe, airport transfers/flight tracking, and lost & found.*

#### 6.1 Positions & Roles (`9 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Guest Relations Manager (`GRM` / *Misafir İlişkileri Müdürü*)** | Oversees VIP/Repeat/Owner recognition, severe allergy/medical protocols, service recovery SLAs, and post-stay review trends. | `Named Desk / Tablet Seat` |
| **Guest Relations Officer (`GRO`) & Multilingual Desk Host (`EN/DE/RU/AR`)** | Greets arriving families, conducts post-check-in comfort checks, and resolves in-stay complaints. | `Shared Tablet / Mobile Seat` |
| **Chief Concierge / Guest Services Agent** | Arranges restaurant/spa bookings, special occasion/honeymoon room setups, and local guest requests. | `Shared Shift Terminal` |
| **PBX / Guest Contact Center Operator (`Santral Operatörü`)** | Answers internal/external calls and WhatsApp/App chats, dispatching tasks to HK, Engineering, Bell Desk, or Room Service. | `Shared Shift Terminal` |
| **Airport Transfer & Fleet Dispatch Coordinator** | Schedules VIP/group airport transfers, monitors flight arrival delays, and coordinates resort shuttle timetables. | `Named Desk / Tablet Seat` |
| **Bell Captain (`Bellboy Şefi`)** | Coordinates curb luggage tagging, held-room baggage storage, auto-dispatch on room ready, and departure luggage sweeps. | `Shared Terminal / Mobile PWA` |
| **Bellboy / Luggage Porter** | Scans barcode luggage tags, delivers bags to inspected units, and executes mid-stay room-move luggage transfers. | `Mobile Field Device` |
| **Valet Parking Attendant (`Vale Görevlisi`)** | Logs vehicle arrival walk-around photos, parks cars, records Key Safe hook numbers, and retrieves app-summoned vehicles. | `Mobile Field Device` |
| **Chauffeur / VIP Transfer & Shuttle Driver** | Executes airport pickups and off-property guest shuttle runs using mobile manifest and flight-status tablet. | `Mobile Field Device` |

#### 6.2 Operational Tools & Utilities
* **Guest & Owner 360° Golden Profile & Fuzzy Merge (`PMS-09`):** Unifies guest and *Devremülk* owner records across hotel stays, timeshare contracts, and spa visits, storing household/guardian graphs, synced allergy/accessibility flags, and `KVKK / İYS` consents.
* **Separated Bell Luggage Custody (`OPS-03A`) vs. Valet Key-Safe (`OPS-03B`):** Links curb-tagged luggage to waiting arrivals and **auto-dispatches the bellman the second `OPS-02` marks the unit `VACANT_INSPECTED`**, while Valet manages vehicle walk-around photos, Key Safe hooks, and Guest App `"Summon My Car"` requests.

#### 6.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-09`** | `Workspace` | **Guest & Owner 360° Golden Profile, Blacklist & Merge Workbench** | Opera *Profile* / ElektraWeb *Misafir Kartı & Kara Liste* | GRM, CRO Agent, FOM, Sales, Owner Svcs | Web Full-Canvas | Golden profile card, lifetime stay/spend history, household & authorized guardian graph, **synced severe allergy & accessibility flags**, **policy-toggled Do-Not-Rent / Blacklist Flag (with mandatory reason code)**, `KVKK/İYS` consent switches, and duplicate profile merge. |
| **`GX-01`** | `Workspace` | **Unified Concierge & Omnichannel Guest Request Inbox** | Kipsu / Revinate *Ivy* / Alice | GRO, Concierge, PBX Operator | Web + Tablet Split-View | Live WhatsApp/App/Room-QR request stream with configurable **SLA countdown timers** and 1-click task dispatch to Housekeeping (`OPS-01`), CMMS (`OPS-05`), Bell (`OPS-03A`), or Room Service (`FNB-09`). |
| **`GX-10`** | `Workspace` | **In-Stay Comfort Pulse, Service Recovery & Reputation Hub** | TrustYou / ReviewPro / ElektraWeb *CRM Anket* | GRM, Quality Mgr, GM | Web Full-Canvas | Post-check-in internal comfort check (`triggers recovery ticket on issue`), post-stay survey invitations, and external review feed connector. |
| **`GX-11`** | `Workspace` | **Airport Transfer, Flight Tracker & Shuttle Scheduler** | Alice *Transfers* / ElektraWeb *Transfer* | Transfer Coord, Concierge, Chauffeur | Web + Driver Mobile | Links guest flight numbers, assigns transfer vehicles/drivers, posts transfer charges to folio, and publishes resort shuttle timetables. |
| **`GX-12`** | `Drawer / Mode` | **Lost & Found Chain-of-Custody & Shipping Register** | Chargerback / Boomerang / ElektraWeb *Kayıp Eşya* | Concierge, GRO, Exec HK, Security | Web Mode in `GX-01` | Photo intake of found items, room/location tag, storage bin custody, guest match notification, and unclaimed-item disposal log. |
| **`GX-13`** | `Drawer / Mode` | **VIP, Honeymoon, Birthday & Amenity Setup Order Board** | Opera *Traces* / Alice *Amenities* | GRO, Concierge, Room Service, HK | Web Mode in `GX-01` | Generates coordinated cross-department setup tasks (`Pastry cake + HK room setup + F&B fruit/wine tray`) triggered on VIP arrival or in-stay birthday/anniversary. |
| **`OPS-03A`** | `Workspace` | **Bell Desk & Luggage Custody Auto-Dispatch Console** | HotSOS *Bell Desk* | Bell Captain, Bellboy | Web + Mobile PWA | 4-stage barcode luggage tag tracker (`Curb Holding -> Auto-Dispatched on Room Inspected -> In Transit -> Delivered in Room / Departure Storage`) and mid-stay room-move bag transfers. |
| **`OPS-03B`** | `Workspace` | **Valet Parking, Vehicle Walk-Around Photo & Key-Safe Console** | ServiceOptimizer / SMS Valet | Valet Attendant, Bell Captain | Mobile PWA + Desk | Vehicle arrival walk-around damage photo capture, **Key Safe Hook #** assignment, EV charger bay timer, and Guest App **`[Summon My Car]`** retrieval queue. |

---

### Department 07: Housekeeping (`HK`), Room Inventory (*Demirbaş*), Public Areas & Industrial Laundry
*Scope: Effort-credit shift balancing, mobile room cleaning, configurable residence fixture (*Demirbaş*) audits, minibar replenishment, guest laundry/dry-cleaning, deep-clean rotation, loan items, and industrial laundry.*

#### 7.1 Positions & Roles (`10 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Executive Housekeeper (`HK Müdürü`)** | Plans daily staffing, configures section effort credits, manages linen par levels, and co-leads weekend turnover waves. | `Named Desk / Tablet Seat` |
| **Assistant Executive Housekeeper** | Manages floor supervisor assignments, deep-clean schedules, outsourced laundry reconciliations, and amenity stock. | `Named Desk / Tablet Seat` |
| **Floor Supervisor (`Kat Şefi`)** | Inspects cleaned units (`VACANT_CLEAN -> VACANT_INSPECTED`), verifies VIP/allergy setups, and resolves `SLEEP/SKIP` discrepancies. | `Mobile Tablet Device` |
| **Room Attendant (`Kat Görevlisi / Maid`)** | Cleans stayover and departure units, verifies required baby/allergy setup kits, and updates room status on mobile app. | `Mobile Field Device` |
| **Houseman / Corridor Runner (`Holcu / Meydancı`)** | Strips departed rooms, delivers cribs/extra beds/loan items, transports heavy linen carts, and restocks floor pantries. | `Mobile Field Device` |
| **Minibar & Residence *Demirbaş* Inspector** | Restocks minibars (`priced mode or All-Inclusive complimentary mode`) and executes residence fixture (*Daire Demirbaş*) checkout audits. | `Mobile Field Device` |
| **Evening Turndown & Public Area Attendant** | Performs evening VIP turndown service and cleans lobbies, thermal common zones, and restrooms via QR checkpoints. | `Mobile Field Device` |
| **Laundry Manager (`Çamaşırhane Şefi`)** | Oversees industrial washing/drying batches, block par distribution, linen retirement ratios, and external laundry invoices. | `Shared Terminal / Tablet` |
| **Linen Sorter & Guest Laundry / Dry-Cleaning Attendant** | Processes itemized guest laundry/valet dry-cleaning orders, sorts soiled/clean carts, and issues staff uniforms. | `Shared Terminal / Tablet` |
| **Tailor / Seamstress & Upholsterer (`Terzi`)** | Repairs damaged linens, curtains, bathrobes, and staff uniforms logged during laundry or room inspections. | `Shared Tablet` |

#### 7.2 Operational Tools & Utilities
* **Route-Stable Effort-Credit Dispatch Engine (`OPS-01`):** Balances dirty units across attendants by unit effort credits (`Studio = 1.0 cr` vs. `3+1 Villa = 4.0 cr`), locking each attendant's `Current + Next 1` room so priority bumps never disrupt a maid mid-corridor.
* **Policy-Configurable Residence *Demirbaş* Audit (`OPS-02`):** Tab 3 (*Demirbaş* checklist) is governed by an **Admin Policy Toggle** (e.g., mandatory on *Devremülk* / residence villa checkouts, sampled or disabled on standard transient hotel rooms). Missing/damaged items are photographed and routed to Front Office / Owner Services according to property policy.

#### 7.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`OPS-01`** | `Workspace` | **Housekeeping Supervisor Dispatch & Effort-Credit Gantt** | Opera *HK Mgmt* / Optii / ElektraWeb *Housekeeping* | Exec Housekeeper, Asst Exec HK, Floor Sup | Web / Tablet Full-Canvas | Live departure/dirty/clean/inspected counters, attendant effort-credit bars, route-stable priority bump (`locks Current + Next 1 room`), and `SLEEP/SKIP` discrepancy handshake. |
| **`OPS-02`** | `Workspace` | **Maid & Runner Mobile Room Execution App** | Mews *HK App* / ElektraWeb *Mobil HK* | Room Attendant, Houseman, Minibar/Demirbaş Runner, Floor Sup | Mobile Touch PWA | Prioritized room queue + 4-tab card (`1. Cleaning & Allergy/Baby Kit Check`, `2. Minibar [Priced or AI Free Mode]`, `3. Policy-Configurable Unit Demirbaş Checklist + Photo`, `4. 1-Tap CMMS Fault Report`). |
| **`OPS-04`** | `Workspace` | **Industrial Laundry, Par-Level & Linen Lifespan Tracker** | Infor *Laundry* / ElektraWeb *Çamaşırhane* | Laundry Mgr, Linen Attendant, Tailor | Web + Tablet Shell | Soiled-to-clean batch weight/count pipeline, block-by-block clean par distribution, outsourced laundry weight reconciliation, mend/discard log, and staff uniform issue tracker. |
| **`OPS-06`** | `Drawer / Mode` | **Guest Laundry, Pressing & Valet Dry-Cleaning Console** | Opera *Valet Laundry* | Guest Laundry Attendant, Floor Sup | Web/Tablet Mode in `OPS-04` | Itemized guest laundry slip entry (`regular vs. express surcharge`), garment tag tracking, automated charge posting to Guest Folio, and room delivery confirmation. |
| **`OPS-07`** | `Drawer / Mode` | **Deep-Clean Rotation, Mattress-Turn & Turndown Planner** | Optii *Preventive HK* | Asst Exec HK, Floor Sup, Turndown Attendant | Web Mode in `OPS-01` | Tracks quarterly room deep-cleaning cycles (`curtain wash, carpet extraction, mattress flip, filter change`) and evening VIP/residence turndown routes. |
| **`OPS-08`** | `Drawer / Mode` | **Guest Loan-Item & Baby Equipment Custody Tracker** | Alice *Loan Items* | Houseman, Floor Sup, Concierge | Mobile/Web Mode in `OPS-01` | Tracks barcoded loan items (`baby cribs, bottle warmers, strollers, wheelchairs, irons, adapters`) from delivery to automatic checkout retrieval task. |
| **`OPS-09`** | `Drawer / Mode` | **Housekeeping Sections, Effort-Credits & Checklist Configurator** | Optii / Flexkeeping *Setup* | Exec Housekeeper, Platform Admin | Web Mode in `OPS-01` | Configures building sections, per-category departure/stayover effort credits, *Demirbaş* templates, and inspection sampling rules. |

---

### Department 08: Technical Services (`CMMS`), Engineering, Utilities & Grounds
*Scope: Reactive room/facility repairs, preventive maintenance (`PM`), `OOO/OOS` room holds, spare parts drawdown, water/Legionella safety logs, utility sub-meter billing, fleet maintenance, and grounds/pest control.*

#### 8.1 Positions & Roles (`10 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Chief Engineer / Technical Director (`Teknik Müdür`)** | Oversees property engineering, preventive maintenance schedules, energy/utility budgets, and `OOO` inventory impact. | `Named Desk / Tablet Seat` |
| **Shift Maintenance Supervisor (`Teknik Vardiya Şefi`)** | Triages incoming work orders, assigns technicians by trade, and verifies repair completion before releasing `OOO` rooms. | `Shared Terminal / Mobile` |
| **Energy & Sustainability Manager (`Enerji Yöneticisi`)** | Monitors heating/cooling loops, electricity/water consumption per occupied unit, and utility sub-meter billing. | `Named Desk Seat` |
| **Maintenance Technician (`HVAC, Plumbing, Electrical, Carpentry`)** | Executes room/plant repairs on mobile app, scans asset QR codes, draws spare parts from technical store, and logs root cause. | `Mobile Field Device` |
| **Electronics, Weak-Current & Lock Technician (`Zayıf Akım Teknisyeni`)** | Maintains electronic door locks, turnstiles, Wi-Fi access points, TVs, and fire alarm panels. | `Mobile Field Device` |
| **Pool, Geothermal & Plant Operator (`Havuz & Kazan Operatörü`)** | Monitors boiler/chiller/geothermal loops, logs mandatory pool/thermal water tests, and records utility sub-meter readings. | `Mobile / Tablet Device` |
| **Resort Fleet & Buggy Mechanic (`Araç Bakım Sorumlusu`)** | Maintains guest shuttles, electric golf buggies, utility trucks, and generators. | `Mobile Field Device` |
| **Landscape & Grounds Supervisor (`Bahçe & Peyzaj Şefi`)** | Manages forest/garden maintenance, irrigation schedules, snow clearing, and outdoor pathways. | `Mobile Field Device` |
| **Gardener & Groundskeeper (`Bahçıvan`)** | Executes daily landscaping, tree care, and outdoor grounds upkeep. | `Mobile Field Device` |
| **Pest Control & Environmental Hygiene Coordinator** | Schedules and logs statutory pest-control spraying, bait station checks, and waste management handoffs. | `Shared Tablet` |

#### 8.2 Operational Tools & Utilities
* **PMS-Integrated Work-Order & `OOO / OOS` Room Hold Engine (`OPS-05`):** Links maintenance tickets directly to `PMS-01` (`Out of Order` deducts sellable inventory; `Out of Service` holds room temporarily) and automatically spawns a Housekeeping post-repair cleaning task (`OPS-01`) when closed.
* **Legionella, Geothermal & Pool Water Safety Log (`OPS-05-LEG`):** Tracks statutory hot/cold water outlet temperature checks, dead-leg flushing, shower-head descaling, and microbiological lab test results across thermal basins and hotel blocks.
* **Apartment & Commercial Utility Sub-Meter Billing Console (`TS-09`):** Calculates check-in vs. check-out heating (`kWh`), cooling, and hot/cold water (`m³`) sub-meter deltas for *Devremülk* / residence stays and commercial tenants (supporting both automated meter imports and manual photo-verified readings).

#### 8.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`OPS-05`** | `Workspace` | **Technical Services (`CMMS`) Work-Order, Asset & `OOO/OOS` Console** | HotSOS / MaintainX / ElektraWeb *Teknik Servis* | Chief Engineer, Shift Sup, Technician | Web Kanban/Grid + Mobile PWA | Work-order dispatch board (`Reported -> Assigned -> Spare Part Reserved -> In Repair -> Verified`), direct `PMS-01` `OOO/OOS` hold toggle, asset QR history, and spare-part stock drawdown (`WMS-04`). |
| **`OPS-05-PM`** | `Workspace` | **Preventive Maintenance (`PM`) & Statutory Inspection Calendar** | Fiix / UpKeep / ElektraWeb *Periyodik Bakım* | Chief Engineer, Shift Sup | Web Full-Canvas | Annual/quarterly room & plant PM calendar, elevator/boiler/pressure-vessel/fire statutory inspection tracker, and vendor service certificates. |
| **`OPS-05-LEG`** | `Drawer / Mode` | **Legionella, Geothermal & Thermal Water Safety Log** | Standalone hygiene binders | Chief Engineer, Pool/Plant Operator | Web/Tablet Mode in `OPS-05-PM` | Logs hot-water return loop temps, room tap temperature sampling, shower descaling rotations, and monthly accredited lab test uploads. |
| **`OPS-05-NRG`** | `Workspace` | **Energy, Water, Waste & Plant Telemetry Dashboard** | EMS dashboards / PMI Energy | Energy Mgr, Chief Engineer, ESG Officer | Web Full-Canvas | Tracks daily electricity, gas, geothermal, and water consumption (`total and Per-Occupied-Room`), waste sorting logs, and optional BMS/sensor alerts. |
| **`OPS-05-PTW`** | `Drawer / Mode` | **Permit-to-Work (`PTW`) & Subcontractor Safety Gate** | Industrial EHS tools | Chief Engineer, Shift Sup, İSG Spec | Web Mode in `OPS-05` | Issues safety permits for high-risk maintenance (`hot work, roof/height work, electrical isolation, confined space`) linked to contractor `İSG` docs. |
| **`OPS-05-FLT`** | `Drawer / Mode` | **Resort Vehicle, Shuttle & Electric Buggy Fleet Maintenance** | Fleetio / Excel logs | Fleet Mechanic, Chief Engineer, Transfer Coord | Web/Mobile Mode in `OPS-05` | Tracks resort shuttles, VIP vans, and golf buggies (`mileage, fuel/charging logs, tire/brake service, inspection & insurance expiry`). |
| **`OPS-05-GRD`** | `Drawer / Mode` | **Grounds, Forest, Irrigation & Pest-Control Planner** | Paper checklists | Landscape Sup, Pest Control Coord | Web/Mobile Mode in `OPS-05-PM` | Schedules seasonal landscaping, snow/leaf clearing, and statutory pest-control bait-station maps with chemical MSDS records. |
| **`TS-09`** | `Workspace` | **Apartment & Retail Utility Sub-Meter Billing Console** | Standalone meter software + Excel | Plant Operator, FO Cashier, HOA Accountant | Web + Mobile App | Captures check-in vs. check-out utility readings (`automated meter read or manual photo entry`), applies tariff multipliers, and posts charges to Owner/Guest Folio or Tenant Invoice. |

---

### Department 09: Food & Beverage (`F&B`) Service, Bars, Banquets, Room Service & Markets
*Scope: Table-service restaurants, buffets, bars, cafes, room service, pool/cabana ordering, and on-campus minimarkets/delis.*

#### 9.1 Positions & Roles (`11 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Food & Beverage Director (`Yiyecek & İçecek Müdürü`)** | Oversees all dining outlets, bar margins, menu engineering, banquet execution, and F&B USALI Schedule 2 P&L. | `Named Desk / Tablet Seat` |
| **Assistant F&B Manager (`Yiyecek & İçecek Müdür Yardımcısı`)** | Coordinates daily outlet staffing, buffet/à-la-carte standards, and inter-outlet stock requisitions. | `Named Desk / Tablet Seat` |
| **Restaurant / Outlet Manager (`Restoran Müdürü`)** | Manages floor table turns, VIP seating, allergy protocols, post-fire void approvals, and shift cash/batch drops. | `Shared POS / Tablet` |
| **Bar & Beverage Manager (`Barlar Şefi`)** | Oversees all resort bars, beverage cost %, open-bottle stock audits, and signature cocktail recipes. | `Named Desk / Tablet Seat` |
| **Restaurant Host / Hostess** | Manages table reservations, walk-in waitlist pacing, guest wristband meal-plan greeting, and dietary/VIP pre-briefing. | `Shared Host Tablet` |
| **Head Waiter / Captain (`Kaptan Garson`)** | Takes table/seat orders by course, manages section waiters, handles bill splits, and executes table transfers. | `Shared Touch POS / Handheld` |
| **Server / Waiter (`Garson`) & Runner (`Komi`)** | Takes guest orders on handheld POS, taps guest wristbands, delivers courses, and clears tables. | `Shared Touch POS / Handheld` |
| **Head Bartender & Bartender (`Barmen`) & Barista** | Rings quick bar/cafe orders, tracks open bottles and draft pours, and reconciles shift beverage stock. | `Shared Touch POS` |
| **Outlet Cashier (`Restoran / Outlet Kasiyeri`)** | Settles dine-in checks, processes room-charges, `EFT-POS` payments, `e-Adisyon`, and closes outlet shift cash drawers. | `Shared Touch POS` |
| **Room Service (`In-Room Dining`) Coordinator & Runner** | Takes phone/app room-service orders, tracks delivery trolleys, delivers to rooms, and sweeps corridor trays. | `Shared POS + Runner Mobile` |
| **Minimarket / Deli Cashier (`Market Kasiyeri`)** | Scans retail barcodes and weighed deli/butcher labels, charging guest rooms/wristbands or `EFT-POS`. | `Shared Retail POS Terminal` |

#### 9.2 Operational Tools & Utilities
* **PMS-Native Touch POS with Package Allowance & Policy-Toggled Allergy Guard (`FNB-01`):** Tapping a guest's wristband or entering their room number immediately displays their **Severe Allergies** (governed by Admin Policy Toggle: e.g., full-screen red alert with Captain/Manager override for companion orders + flashing red Clean-Station KDS ticket) and draws down their **Daily Meal-Plan / Package Allowance**, charging only extra/upsell items.
* **Course Hold/Fire, Table Transfer & Pre-Fire vs. Post-Fire Void Controller:** Supports seat/course ordering, table transfers, `PRE_FIRE_VOID` (`0` stock impact), and Supervisor-PIN `POST_FIRE_VOID_WASTE` (`depleting recipe ingredients into Kitchen Waste`).
* **All-Inclusive / Buffet EntitleCheck & À-la-Carte Quota Tracker (`FNB-10 / FNB-13`):** Validates guest meal plans (`BB, HB, FB, AI`) at restaurant entrances, enforces à-la-carte stay quotas (`e.g., 1 free visit per 7 nights`), and logs zero-priced AI consumption for accurate cost-per-guest analytics.

#### 9.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`FNB-01`** | `Workspace` | **Multi-Concept Touch Table & Counter POS** | Oracle *Simphony* / Adisyo / ElektraWeb *POS* | Captain, Waiter, Bartender, Outlet Cashier | Touch POS + Handheld | Interactive floorplan map, touch PLU grid (with live portion countdowns), Course 1/2/3 grouping, Package Allowance drawdown, Policy-Toggled Allergy Guard, split check (`by seat/item/1-N`), and `ÖKC` + `e-Adisyon` settlement. |
| **`FNB-10`** | `Workspace` | **Restaurant Host Reservation, Meal-Plan Check & À-la-Carte Quota Console** | SevenRooms / ElektraWeb *Restoran Rezervasyon* | Host / Hostess, Outlet Mgr | Touch Tablet Shell | 15-minute turn-time pacing grid, wristband tap **Meal-Plan (`BB/HB/AI`) entitlement check**, **À-la-Carte free-visit quota validator**, VIP/Allergy banner from `PMS-09`, and walk-in waitlist notifier. |
| **`FNB-03`** | `Workspace` | **Minimarket, Deli & Weighed-Item Retail POS** | NCR / Ingenico Retail POS / Logo Perakende | Minimarket Cashier | Touch POS + Barcode Scanner | High-speed `EAN-13` barcode & weighed-item label scanner, wristband room-charge, and fiscal receipt printer. |
| **`FNB-06`** | `Workspace` | **Bar Stock, Open-Bottle & Pour Variance Console** | Sculpture Hospitality / ElektraWeb *Bar Kontrol* | Bar Mgr, Head Bartender, Cost Controller | Tablet / Web | Shift-handover bottle count / weight audit, open-bottle & by-the-glass wine tracker, draft meter log, and bar pour-variance scorecard (comparing actual usage against POS sold recipes). |
| **`FNB-07`** | `Workspace` | **Waiter / Cashier Shift Close, Tip Pool & Cash Drop Console** | Simphony *Server Banking* / ElektraWeb *Garson Kapanış* | Waiter, Outlet Cashier, Outlet Mgr | Touch POS | Open-table transfer gate, policy-toggled **Blind Cash Count** (`skippable for 100% cashless outlets`), `EFT-POS` Z-batch matcher, tip pool splitter, and General Cashier drop slip. |
| **`FNB-09`** | `Workspace` | **In-Room Dining (`Room Service`) Delivery & Tray-Pickup Tracker** | HotSOS *Tray Tracker* / Simphony Room Service | Room Service Coord, Runner | Web + Runner Mobile | Order prep-to-delivery timer, trolley/tray tracking, guest `"Clear My Tray"` app notification receiver, and floor corridor sweep alert. |
| **`FNB-11`** | `Workspace` | **POS Menu, PLU, Modifier, Happy-Hour & KDS Routing Configurator** | Simphony *EMC* / ElektraWeb *POS Tanımları* | F&B Dir, Cost Controller, Platform Admin | Web Full-Canvas | Central setup for outlet menus, PLU pricing tiers (`Standard, Happy Hour, AI Included, Owner Discount`), cooking modifiers, printer/KDS station routing, and tax mappings. |
| **`FNB-12`** | `Drawer / Mode` | **Outlet End-of-Day (`Z-Report`), Void/Comp & Internal Consumption Console** | Simphony / Adisyo *Gün Sonu & İç Tüketim* | Outlet Mgr, Income Auditor, F&B Dir | Web Mode in `FNB-01/11` | Reconciles daily outlet sales by payment method, meal-plan allowance, waiter, PLU category, **Internal Departmental Consumption / Officer Checks (*İç Tüketim / Müdüriyet İkram* & OPC Sales Tour Gift chargebacks)**, and pre/post-fire voids. |
| **`FNB-13`** | `Workspace` | **All-Inclusive (`AI`) & Buffet Cost-Per-Guest Consumption Monitor** | Manual cost controller spreadsheets | F&B Dir, Cost Controller, Exec Chef | Web Full-Canvas | Combines buffet/bar zero-priced consumption, kitchen pan issues (`FNB-05`), and dining headcount to calculate daily food & beverage cost per occupied guest/nationality segment. |

---

### Department 10: Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding
*Scope: Kitchen display routing, production planning, recipe standardization, allergen control, buffet replenishment, butchery yield costing, food safety (`HACCP`), and porcelain/silverware stewarding.*

#### 10.1 Positions & Roles (`11 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Executive Chef (`Aşçıbaşı`)** | Designs menus, approves nested Recipe BOMs, monitors food cost %, and oversees kitchen hygiene & menu engineering. | `Named Desk / Tablet Seat` |
| **Executive Sous Chef (`Baş Aşçı Yardımcısı`)** | Manages daily kitchen production schedules, approves prep lists, and oversees specialty & banquet kitchens. | `Named Desk / Kitchen Tablet` |
| **Outlet Sous Chef & Pass Expo (`Kısım / Pass Şefi`)** | Runs the hot pass (`Expo`), manages KDS ticket pacing, approves post-fire remakes, and checks plate presentation. | `Shared Kitchen KDS / Tablet` |
| **Chef de Partie / Station Line Cook (`Alakart Kısım Şefi`)** | Prepares dishes at Grill, Fish, Cold Larder, or Hot stations following KDS fire cues. | `Shared Kitchen KDS Touch` |
| **Pastry Chef (`Pastane Şefi`) & Baker (`Fırıncı`)** | Produces desserts, breakfast pastries, breads, and custom VIP/celebration cakes (`linked to GX-13`). | `Shared Kitchen Tablet` |
| **Buffet Chef (`Büfe Şefi`) & Buffet Runner** | Monitors main buffet presentation, triggers pan refills from the hot kitchen, and logs leftover/waste weights. | `Shared Buffet Tablet` |
| **Master Butcher (`Kasap Şefi`)** | Receives whole/half carcasses and primal cuts, breaks down sub-cuts (`Bonfile, Antrikot, Kıyma`), and tags portioned packs. | `Shared Butchery Terminal` |
| **Commissary / Production Chef & Staff Cafeteria Cook (`Personel Aşçısı`)** | Produces bulk sauces, soups, banquet batches, and daily staff cafeteria meals (*Personel Yemeği*). | `Shared Kitchen Tablet` |
| **Commis Chef / Kitchen Prep Helper (`Komi Aşçı`)** | Executes daily vegetable, meat, and cold prep tasks from the generated kitchen prep sheet. | `Shared Kitchen Tablet` |
| **Dietitian & Food Safety (`HACCP`) Officer (`Gıda Mühendisi / Diyetisyen`)** | Audits ingredient allergen flags, verifies clean-station allergy preparation, and checks `72h` witness samples (*Şahit Numune*). | `Named Desk / Tablet Seat` |
| **Chief Steward (`Stewarding Şefi`) & Kitchen Steward (`Bulaşıkçı`)** | Manages dishwashing operations, chemical dosing, banquet equipment counts, and porcelain/glassware breakage logs. | `Shared Tablet` |

#### 10.2 Operational Tools & Utilities
* **Course-Paced Multi-Station Kitchen Display System (`KDS`, `FNB-02`):** Holds fast-cooking dishes while firing slow items on the same table first so all plates reach the Pass Expo together, and highlights severe allergy orders with flashing red **`ALLERGY CLEAN-STATION`** banners.
* **Nested Recipe BOM, Allergen Rollup & Menu Engineering Studio (`WMS-05`):** Builds multi-tier recipes (`Ingredient -> Sub-Recipe -> Plated Dish`), computes live `FEFO` food cost, plots **Menu Engineering (`Stars, Plowhorses, Puzzles, Dogs`)**, prints legally required buffet allergen cards, and propagates allergen locks to `FNB-01`.
* **Butchery Yield & Sub-Cut Cost Allocator (`WMS-06`):** Breaks carcass or primal meat lots into weighed sub-cuts (`Bonfile, Antrikot, Kıyma, Trim`) and allocates cost by relative market value so prime steaks and ground meat reflect true cost in kitchen recipes and deli retail.

#### 10.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`FNB-02`** | `Workspace` | **Multi-Station Kitchen Display (`KDS`) & Pass Expo** | Oracle *Simphony KDS* / Toast *KDS* | Outlet Sous Chef, Line Cook, Expo, Pastry Chef | Touch / Bump-Bar Wall Screen | Station prep cards (`Grill, Fish, Cold, Pastry, Expo`), course hold/fire timers, recipe photo pop-up, and flashing red **`ALLERGY CLEAN-STATION`** protocol tickets. |
| **`WMS-10`** | `Workspace` | **Forecast-Driven Kitchen Production & Daily Prep-List Planner** | CrunchTime / Apicbase *Production* | Exec Chef, Exec Sous Chef, Commissary Chef | Web + Kitchen Tablet | Translates tomorrow's PMS occupancy, meal-plan mix (`BB/HB/AI`), and confirmed Banquet `BEO` covers into station-by-station prep quantities and warehouse pull requisitions. |
| **`FNB-05`** | `Workspace` | **Buffet Replenishment, Pan Counter & Diner Flow Monitor** | *Manual kitchen runners* | Buffet Chef, Buffet Runner | Kitchen / Buffet Tablet | Live restaurant headcount (`from FNB-10 entrance checks`), arrival wave forecast, 1-tap `GN 1/1` pan refill requests, and post-service buffet waste/leftover log (`feeds WMS-08 AvT`). |
| **`WMS-05`** | `Workspace` | **Nested Recipe BOM, Allergen Matrix & Menu Engineering Studio** | Materials Control *Recipe* / ElektraWeb *Reçete* | Exec Chef, Cost Controller, Dietitian | Web Full-Canvas | Multi-level recipe tree, prep/cooking yield loss %, automatic 14-allergen inheritance, printable buffet allergen labels, live food cost %, and Menu Engineering profitability matrix. |
| **`WMS-06`** | `Workspace` | **Butchery Carcass Yield & Sub-Cut Cost Allocation Console** | Custom ERP spreadsheets | Master Butcher, Cost Controller | Touch Terminal | Carcass/primal lot selector, sub-cut weight entry (`scale or manual`), relative market-value unit cost allocator, and portion barcode label printer. |
| **`WMS-07`** | `Workspace` | **Daily Food Safety (`HACCP`), Cold-Room & `72h` Witness Sample (*Şahit Numune*) Suite** | Testo *Saveris* / Paper HACCP binders | Dietitian / Food Safety Officer, Exec Sous Chef | Kitchen Tablet + Web | Daily fridge/freezer temperature checklists, cooking/reheating & frying-oil logs, blast-chiller curves, sanitation schedules, and mandatory `72h` *Şahit Numune* QR jar registry. |
| **`FNB-14`** | `Workspace` | **Stewarding Operating-Equipment (`OE`) Par, Breakage & Chemical Log** | Materials Control *OE* / Paper logs | Chief Steward, Cost Controller | Web + Tablet | Tracks porcelain, glassware, silverware, and chafing-dish par counts across outlets, logs shift breakage/loss, and records dishwasher temperature & chemical dosing checks. |

---

### Department 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites (*Aile Banyoları*)
*Scope: Day spa treatments, Couples/4-Hand rituals, Turkish Hammam, Private Family Thermal Suites (*Aile Banyoları*), locker/towel custody, local memberships, and gender-segregated/mixed zone scheduling.*

#### 11.1 Positions & Roles (`9 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Spa & Wellness Director (`Spa Müdürü`)** | Manages spa revenue, treatment menus, therapist fatigue caps, commission tiers, and private suite occupancy. | `Named Desk / Tablet Seat` |
| **Spa Supervisor / Duty Manager (`Spa Şefi`)** | Oversees daily floor operations, approves schedule overrides, and signs off gender-transition hall sweeps. | `Named Desk / Tablet Seat` |
| **Head Therapist / Trainer (`Baş Terapist`)** | Audits treatment quality, certifies therapist skill matrices, and manages back-bar cabin oil/product pars. | `Shared Tablet` |
| **Spa Receptionist & Booking Coordinator** | Books 4D appointments (`Cabin × Therapist(s) × Equipment`), checks in resident and walk-in Day-Pass guests, and assigns lockers. | `Shared Shift Terminal` |
| **Spa Retail & Membership Consultant** | Recommends post-treatment skincare products, closes retail sales, and manages local health-club memberships. | `Shared Terminal / Tablet` |
| **Massage / Aesthetics Therapist & Hammam Attendant (*Tellak / Natır*)** | Views personal daily schedule, checks guest health intake notes, executes sessions, and logs retail recommendations. | `Shared Staff Tablet` |
| **Fitness, Yoga & Pilates Instructor** | Conducts personal training and group wellness classes; tracks gym member assessments. | `Shared Staff Tablet` |
| **Private Family Bath Suite (*Aile Banyosu*) Attendant** | Sanitizes private thermal suites between families and updates tub drain/clean/refill turnaround states. | `Waterproof Mobile Tablet` |
| **Locker Room, Towel Desk Attendant & Lifeguard** | Issues/receives towels and bathrobes, monitors locker availability, executes gender-transition sweeps, and logs pool safety checks. | `Shared Kiosk / Poolside Tablet` |

#### 11.2 Operational Tools & Utilities
* **4D Multi-Resource Appointment Solver (`Cabin × 1..N Therapists × Mobile Equipment × Clean Buffer`):** Simultaneously locks the treatment cabin, one or multiple qualified/gender-matched therapists (for **Couples Massages** and 4-Hand rituals), shared mobile equipment, and post-session sanitization buffer—supporting both in-house guests (with **Package Spa Allowance drawdown**) and **Non-Resident Walk-In Day-Pass visitors**.
* **Private Family Bath Suite (*Aile Banyoları*) Turnaround Board (`SPA-05`):** Tracks 1..50+ private thermal suites across `READY -> IN SESSION -> DRAINING -> CLEANING -> REFILLING -> READY` with attendant checklist verification and supervisor override controls.
* **Therapist Skill Matrix & Daily Fatigue-Point Guard (`SPA-10`):** Prevents burnout by capping daily heavy-effort massage points per therapist alongside skill and gender-matching rules.
* **Gender-Schedule Turnstile Policy Switcher (`GX-04`):** Manages shared thermal pools/hammams that alternate between `Women-Only`, `Men-Only`, and `Mixed Family` hours, with configurable transition sweep verification and supervisor remote sign-off.

#### 11.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SPA-01`** | `Workspace` | **4D Multi-Venue Spa & Treatment Scheduling Gantt** | Book4Time / TAC / ElektraWeb *Spa* | Spa Receptionist, Spa Dir, Concierge | Web Full-Canvas | Pivotable Gantt (`by Cabin, Therapist, or Equipment`), shaded turnaround buffer tails, **Couples / Multi-Therapist booking**, **Walk-In Day-Pass folio & Pre-Paid Wristband Top-Up/Refund**, and Package Allowance drawdown. |
| **`SPA-05`** | `Workspace` | **Private Family Bath Suites (*Aile Banyoları*) Turnaround Board** | *Manual timers / walkie-talkies* | Spa Receptionist, Suite Attendant, Spa Sup | Web + Waterproof Tablet | Live card grid for private thermal suites with session countdowns, **policy-toggled walk-in guest ID / `KBS` check**, drain/clean/refill state progression, attendant cleaning checklist, and supervisor override. |
| **`SPA-06`** | `Workspace` | **Spa Retail Upsell, Home-Care & Therapist Commission Console** | Book4Time *POS* / Zenoti | Spa Receptionist, Retail Consultant, Spa Dir | Web / Touch POS | Therapist post-session product recommendation queue, barcode retail checkout (`depleting Spa WMS Depot`), tiered treatment/Couples split commission calculator, and retail bonus ledger (`feeds HR-07`). |
| **`SPA-07`** | `Workspace` | **Locker, Towel & Bathrobe Custody Console** | Gantner / Polytex Towel Manager | Locker/Towel Attendant | Touch Desk / Tablet | Wristband tap locker assignment, towel/bathrobe issue & return counter, and policy-toggled unreturned robe notification at hotel checkout. |
| **`SPA-08`** | `Drawer / Mode` | **Pool & Thermal Basin Water Quality (`pH / Cl`) & Lifeguard Log** | Paper pool logs | Lifeguard, Pool Operator, Spa Sup | Tablet Mode in `SPA-01/05` | Statutory 4-hour manual photometer water test entry form (`Temp, Free Cl, pH`), optional sensor feed view, and lifeguard rotation/incident log. |
| **`SPA-09`** | `Drawer / Mode` | **Multi-Day Wellness & Cure Package Progress Tracker** | TAC *Package Series Tracker* | Spa Receptionist, Guest Relations | Web Mode in `SPA-01` | Lists in-house package guests, tracks completed vs. remaining unbooked sessions (`so reception can schedule remaining slots before departure`), and monitors allowance utilization. |
| **`SPA-10`** | `Workspace` | **Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster** | Zenoti / Book4Time *Staff Scheduling* | Spa Director, Head Therapist, Spa Sup | Web Full-Canvas | Therapist certification tags, gender-match rules, daily **Fatigue-Point Cap**, and weekly shift/break grid synced with `HR-01`. |
| **`SPA-11`** | `Drawer / Mode` | **Local Health-Club & Thermal Membership Console** | Mindbody / Zenoti *Memberships* | Retail Consultant, Spa Dir | Web Mode in `SPA-01` | Manages monthly/annual local resident gym & thermal spa memberships, recurring billing, membership freeze rules, and turnstile access validity. |
| **`SPA-12`** | `Drawer / Mode` | **Digital Spa Health Intake & Contraindication Consent Pad** | Book4Time *Digital Intake* | Spa Receptionist, Therapist, Guest | Tablet Pad Mode in `SPA-01/03` | Captures pre-treatment guest health questionnaire (`pregnancy, blood pressure, skin allergies, pressure preference`) and digital signature before session start. |
| **`SPA-13`** | `Drawer / Mode` | **Spa Service Menu, Resource Requirement & Buffer Configurator** | Book4Time / TAC *Setup* | Spa Director, Platform Admin | Web Mode in `SPA-01` | Configures treatments, duration tiers, required cabin types, therapist skill/count requirements, mobile equipment locks, cleanup buffers, and back-bar product BOMs. |
| **`GX-04`** | `Workspace` | **Gender-Segregated / Mixed Facility Schedule & Turnstile Controller** | Manual turnstile switches | Spa Sup, Locker Attendant, Security | Web + Tablet | Weekly timetable (`Women-Only / Transition Sweep / Men-Only / Mixed`), automated turnstile access rule push, `T-10m` alert, and attendant/supervisor **`[Transition Sweep Completed]`** sign-off. |

---

### Department 12: Medical Spa, Physical Therapy (`FTR`) & Health Tourism Coordination
*Scope: Physician/physiotherapist cure planning, multi-day physical therapy / hydrotherapy session tracking, thermal safety flags, external `HBYS` hospital software bridge, and Turkish International Health Tourism `KDV` exemption unbundling.*

#### 12.1 Positions & Roles (`5 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Medical Director / Chief Physician (`Başhekim`)** | Oversees clinical protocols, approves Health Tourism `KDV` exemption dossiers, and manages Ministry of Health compliance. | `Named Desk Seat` |
| **Specialist Physician (`FTR` / Balneology)** | Examines patients, sets thermal safety flags, and prescribes multi-day physical therapy / hydrotherapy cure schedules. | `Named Desk / Tablet Seat` |
| **Physiotherapist (`Fizyoterapist`) & Hydrotherapy Technician** | Logs pre/post-session vitals, executes FTR/electrotherapy/mud sessions, and captures patient completion signatures. | `Shared Clinical Tablet` |
| **International Patient & Health Tourism Coordinator** | Verifies foreign passport/non-residency proofs, manages interpreter schedules, and completes `KDV` exemption & insurance dossiers. | `Named Desk Seat` |
| **Medical Secretary & Interpreter (`Tıbbi Sekreter / Tercüman`)** | Registers clinic patients, coordinates external `HBYS` records, and assists international patients during consultations. | `Named Desk / Tablet Seat` |

#### 12.2 Operational Tools & Utilities
* **Cure Prescription $\rightarrow$ 4D Spa Slot Generator (`SPA-02`) & External `HBYS` Adapter:** Translates a multi-day FTR/balneotherapy cure plan (`e.g., 10× Underwater Traction + 10× Mud Wrap + 10× Electrotherapy`) into conflict-free daily appointments on `SPA-01`, while bridging statutory medical charts to certified hospital `HBYS` software (`Meddata / Bizmed`) where required.
* **Vital-Sign Safety Flag:** Allows clinicians to flag patients with hypertension or cardiac risk, displaying a warning or policy-toggled restriction on high-temperature (`>40°C`) thermal turnstiles.
* **Health Tourism `KDV` Exemption & Folio Unbundling Gate (`SPA-04`):** Enforces the documentary checklist (`Foreign Passport + Non-Residency, MoH Health Tourism Authorization, Qualifying Clinical Service, Separation of Accommodation/F&B onto standard KDV Folio Windows`) before unlocking tax-exempt medical invoicing on the clinical folio window for `Logo / Mikro` export.

#### 12.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SPA-02`** | `Workspace` | **Cure Plan Scheduler, Thermal Safety Flag & `HBYS` Bridge** | Hospital `HBYS` (*Meddata / Bizmed*) | Physician, Medical Sec, Physiotherapist | Web / Tablet Full-Canvas | Multi-day recurring FTR/hydrotherapy session generator (`pushed to SPA-01`), high-temp thermal contraindication flag, and two-way patient sync with external certified `HBYS`. |
| **`SPA-03`** | `Workspace` | **Physiotherapy & Hydrotherapy Session Execution Tablet** | Standalone clinic tablets | Physiotherapist, Hydrotherapy Tech | Touch Tablet Shell | Daily patient queue, pre/post session vital-sign check (`BP, HR`), session completion sign-off, and automatic charge routing to the guest's Clinical Folio Window. |
| **`SPA-04`** | `Drawer / Mode` | **International Health Tourism `KDV` Exemption & Unbundling Gate** | Manual accounting folders | Health Tourism Coord, Medical Dir, Accountant | Web Mode in `SPA-02 / PMS-05` | 8-point documentary checklist (`KDVK Art. 13/l`, GİB Code `325`), passport/entry-stamp upload, strict unbundling validator (`keeping room/F&B on standard KDV windows`), and approval lock for `Logo / Mikro` e-Fatura export. |
| **`SPA-04B`** | `Drawer / Mode` | **Foreign Patient Insurance, Assistance & Guarantee-of-Payment (`GOP`) Tracker** | Manual Excel trackers | Health Tourism Coord, Medical Sec, AR Spec | Web Mode in `SPA-02` | Tracks international insurance/assistance company guarantees (`GOP`), pre-approvals, and co-pay splits. |

---

### Department 13: Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment
*Scope: Multi-tier Kids Club custody, adventure park risk acknowledgements, bike/ATV/sports equipment rental, sports courts, babysitting, VIP cabanas, excursion manifests, and daily resort entertainment.*

#### 13.1 Positions & Roles (`9 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Entertainment & Recreation Director (`Animasyon & Rekreasyon Müdürü`)** | Plans weekly entertainment programs, kids club staffing ratios, adventure park safety, and excursion revenue. | `Named Desk / Tablet Seat` |
| **Kids Club Manager & Age-Tier Educator (`Mini Club Eğitmeni`)** | Checks children in/out via authorized guardian wristband/PIN, monitors allergy banners, and maintains educator-to-child ratios. | `Shared Kids Club Tablet` |
| **Babysitting & Private Childcare Coordinator** | Schedules vetted private in-room or after-hours babysitting requests and posts hourly charges to guest folios. | `Shared Tablet` |
| **Adventure Park / Zipline Safety Master & Activity Instructor** | Verifies participant age/weight limits, captures adult or parent-guardian risk acknowledgement forms, and logs harness checks. | `Rugged Outdoor Tablet` |
| **Sports, Tennis, Golf & Water-Sports Instructor** | Manages court/field bookings, conducts private/group sports lessons, and issues sports gear. | `Shared Tablet` |
| **Bike, ATV & Sports Equipment Rental Shop Manager / Technician** | Fits guests, scans barcoded rental gear (`Bikes, E-Bikes, ATVs, Helmets, Rackets`), links waivers, and inspects returns. | `Shared Rental Terminal` |
| **Cabana, Beach & Pool Club Supervisor / Attendant** | Manages daily VIP cabana/pavilion rentals, sunbed maps, towel service, and cabana F&B call-button requests. | `Shared Tablet` |
| **Entertainment Animator & Show Sound/Light (`DJ / AV`) Technician** | Runs daytime games, tournaments, evening amphitheater shows, and resort trail activities. | `Mobile Field Device` |
| **Excursion & Tour Desk Coordinator** | Books off-site tours (`direct or licensed agency concession`), orders kitchen lunch boxes (*Kumanya*), and coordinates tour buses. | `Web Desk + Tablet` |

#### 13.2 Operational Tools & Utilities
* **Kids Club Guardian Custody & Ratio Guard (`GX-02`):** Enforces age-in-months zone brackets (`Toddlers, Mini, Junior, Teens`), displays flashing allergy badges, and verifies **Authorized Guardian Wristband / Photo ID** at pick-up (governed by Admin Policy Toggles for primary vs. secondary guardians).
* **Minor-Safe Digital Risk Acknowledgement & Guardian Consent Pad (`GX-03`):** Automatically checks participant completed months (`< 216 months / 18 years`); blocks minor self-signing and requires a linked Parent / Legal Guardian co-signature.
* **Barcoded Bike, ATV & Sports Equipment Rental Desk (`GX-09`):** Tracks serialized gear checkouts (`Bikes, E-Bikes, ATVs, Helmets, Sports Gear`), links digital waivers (`GX-03`), and flags unreturned gear prior to guest checkout.

#### 13.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`GX-02`** | `Workspace` | **Multi-Tier Kids Club Custody, Allergy & Educator Ratio Console** | KidCheck / ElektraWeb *Mini Club* | Kids Club Mgr, Educator | Tablet + Wristband Reader | Live age-tier headcount vs. staff ratio bar, child photo & severe allergy banner, authorized guardian gallery, and policy-toggled Guardian Wristband / Photo pick-up verification. |
| **`GX-03`** | `Workspace` | **Adventure Park & Activity Risk Acknowledgement Console** | Smartwaiver / Roller | Adventure Safety Master, Instructor | Rugged Tablet Shell | Activity slot capacity grid (`Zipline, ATV, Climbing, Archery`), participant weight/age check, and digital signature pad with automatic `< 216 months` Parent/Guardian Co-Signature gate. |
| **`GX-05`** | `Workspace` | **Daily Entertainment Schedule, Tournaments & Campus Trails Console** | Resort digital signage / paper boards | Entertainment Dir, Animator, DJ/Tech | Web + Tablet | Daily activity/show publisher (`pushes live to Guest App APP-01 & Smart TVs`), animator shift roster, tournament bracket generator, and optional QR campus nature trail setup. |
| **`GX-06`** | `Workspace` | **Interactive VIP Cabana, Pavilion & Beach Sunbed Booking Map** | SevenRooms *Cabana* / Poolside maps | Cabana Supervisor, Concierge, Guest App | Web / Tablet 2D Map | Interactive map of pool/beach/thermal cabanas, dynamic day-rate pricing, villa complimentary inclusion matcher, and live Cabana F&B waiter call-button feed. |
| **`GX-07`** | `Workspace` | **Excursion Bus Seat-Map, *Kumanya* & Tour Concession Console** | Standalone tour agency sheets | Excursion Coord, Concierge | Web + Tablet | Coach seat picker (`19/27/45 seats`), automated kitchen box-lunch (*Kumanya*) order trigger, licensed `TÜRSAB` tour agency commission/manifest handoff, and driver return roll-call checklist. |
| **`GX-09`** | `Workspace` | **Bike, ATV & Sports Equipment Rental Shop Console** | Rentrax / Resort Rental POS | Rental Shop Mgr, Equipment Tech | Web + Barcode Terminal | Guest wristband scan, serialized barcode checkout (`Bikes, E-Bikes, ATVs, Helmets, Sports Gear`), waiver verification link (`GX-03`), locker assignment, and checkout return alert. |
| **`GX-15`** | `Drawer / Mode` | **Sports Court, Tee-Time & Group Class Booking Grid** | Mindbody / Club booking tools | Sports Instructor, Concierge, Receptionist | Web Mode in `GX-05 / SPA-01` | Books tennis/padel/basketball courts, football pitches, and group fitness classes using the shared multi-resource scheduling engine. |
| **`GX-16`** | `Drawer / Mode` | **Vetted Babysitting & Private Childcare Booking Console** | Alice / Concierge logs | Babysitting Coord, Kids Club Mgr, Concierge | Web Mode in `GX-02` | Matches vetted educators/babysitters to in-room childcare requests, enforces age/sibling limits, logs parent contact instructions, and posts hourly charges to the guest folio. |

---

### Department 14: Procurement, Central Warehouse (`WMS`), Receiving & Cost Control
*Scope: Departmental requisitions, vendor RFQs & Purchase Orders (`PO`), blind receiving dock, 3-way `e-İrsaliye / e-Fatura` matching, multi-depot `FEFO` stock, and monthly `Actual vs. Theoretical (AvT)` variance audits.*

#### 14.1 Positions & Roles (`6 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Purchasing Director (`Satınalma Müdürü`)** | Oversees procurement strategy, vendor contracts, payment-term negotiations, and high-value PO approvals. | `Named Desk Seat` |
| **Category Buyer & Purchasing Specialist (`Satınalma Uzmanı`)** | Consolidates departmental requisitions, runs supplier RFQs, compares bids across credit terms, and issues Purchase Orders. | `Named Desk Seat` |
| **Receiving Supervisor & Dock Clerk (`Tesellüm Sorumlusu / Memuru`)** | Counts/weighs incoming supplier deliveries at the receiving dock, logs cold-chain temperatures, and prints `FEFO` lot labels. | `Rugged Dock Tablet` |
| **Central Warehouse Keeper & Picker (`Ana Depo Sorumlusu`)** | Manages `FEFO` shelf storage, executes inter-depot transfers to kitchens/bars/housekeeping, and tracks expiry alerts. | `Shared Terminal / Handheld Scanner` |
| **F&B & Materials Cost Controller (`Maliyet Kontrol Müdürü`)** | Audits 3-Way Match discrepancies, monitors recipe margins, reviews bar/butchery yields, and runs monthly `AvT` stock variance. | `Named Desk Seat` |
| **Supplier Quality & Hygiene Auditor** | Verifies supplier food-safety certificates, cold-truck hygiene, and rejected delivery returns (`RTV`). | `Shared Tablet` |

#### 14.2 Operational Tools & Utilities
* **3-Quote Payment-Term Bid Comparison (`WMS-01B`):** Compares vendor quotes side-by-side across different payment terms (`Cash vs. 30/60/90 Days`) so buyers select the true lowest-cost offer.
* **Policy-Toggled Blind Receiving Dock & Cold-Chain Check (`WMS-02`):** Hides PO ordered quantities on the receiving tablet (configurable via Admin Policy Toggle) so incoming goods are counted/weighed accurately and temperature-checked (`Frozen <= -18°C, Chilled <= +4°C`).
* **Automated 3-Way Match (`PO <-> Dock Receiving <-> e-İrsaliye / e-Fatura`, `WMS-03`):** Matches the approved PO against the dock receiving count and the supplier's incoming electronic delivery note/invoice, flagging quantity or price discrepancies before exporting the approved payable voucher to `Logo / Mikro`.
* **Multi-Depot `FEFO` Stock & Monthly `AvT` Engine (`WMS-04 / WMS-08`):** Tracks lot expiration dates across `1..N` depots and compares monthly physical stock counts (`Actual`) against `POS Sold Recipes + Buffet + Banquets + Post-Fire Waste + Staff Meals` (`Theoretical`).

#### 14.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`WMS-01A`** | `Workspace` | **Departmental Purchase Requisition & Store Pull Request Console** | Materials Control / ElektraWeb *Talep Fişi* | All Dept Heads, Exec Chef, Housekeeper, Chief Eng | Web + Mobile | Allows departments to request stock from the Central Warehouse (`Store Transfer`) or request external purchasing (`Purchase Requisition`) against budget pars. |
| **`WMS-01B`** | `Workspace` | **Purchasing RFQ, 3-Quote Bid Matrix & Purchase Order (`PO`) Studio** | Materials Control / BirchStreet / ElektraWeb *Satınalma* | Purchasing Dir, Category Buyer | Web Full-Canvas | Consolidates approved requisitions, collects supplier bids, normalizes cash vs. credit payment terms, and issues approved Purchase Orders. |
| **`WMS-02`** | `Workspace` | **Blind Receiving Dock, Cold-Chain & Lot Barcode Console** | Materials Control *Receiving* / ElektraWeb *Tesellüm* | Receiving Clerk, Receiving Sup | Rugged Tablet | Supplier delivery queue, **policy-toggled Blind SKU list (`PO quantities hidden`)**, weight/count entry (`scale or manual`), core temperature log, and `FEFO` expiry (`SKT`) barcode printer. |
| **`WMS-03`** | `Workspace` | **Automated 3-Way Match (`PO <-> Receiving <-> e-İrsaliye / e-Fatura`)** | SAP *MIRO* / Logo *Fatura Eşleştirme* | Cost Controller, AP Accountant, Purchasing | Web 3-Column Full-Canvas | Side-by-side comparison of PO Price/Qty, Dock Count/Weight, and Supplier `e-İrsaliye / e-Fatura`; 1-click approval for **`Logo / Mikro` AP voucher export** or discrepancy claim (`e-İade / Red`). |
| **`WMS-04`** | `Workspace` | **Multi-Depot `FEFO` Stock Ledger, Wine Bin & Inter-Depot Transfers** | Materials Control *Stores* / ElektraWeb *Stok & Ambar* | Warehouse Keeper, Cost Controller | Web + Handheld Scanner | Multi-depot inventory matrix (`Main Store, Cold Rooms, Wine Cellar Bins, Kitchens, Bars, HK, Spa, Technical`), `FEFO` lot picking, par-level alerts, and inter-depot transfer slips. |
| **`WMS-08`** | `Workspace` | **Monthly Actual vs. Theoretical (`AvT`) Cost Variance & Staff Meal Workbench** | Materials Control *AvT* / CrunchTime | Cost Controller, Exec Chef, F&B Dir | Web Full-Canvas | Physical stock-take comparison against Theoretical usage (`POS + Buffet + BEO + Waste + Staff Cafeteria Meals`), unexplained shrinkage ranking by SKU/outlet, and period close export to `Logo / Mikro`. |
| **`WMS-09A`** | `Drawer / Mode` | **Spoilage, Expiration & Equipment Breakage Write-Off Console** | Manual write-off forms | Cost Controller, Warehouse Keeper, Chief Steward | Web/Tablet Mode in `WMS-04` | Logs expired/spoiled food lots and broken operating equipment with photo evidence and supervisor sign-off. |
| **`WMS-09B`** | `Drawer / Mode` | **Return-to-Vendor (`RTV`) & Outbound `e-İrsaliye` Console** | Logo *Satınalma İade* | Receiving Sup, Warehouse Keeper, AP Spec | Web Mode in `WMS-02/03` | Processes damaged/rejected supplier goods, generates outbound Return `e-İrsaliye` / `e-İade Faturası` drafts, and deducts vendor balances. |
| **`WMS-11`** | `Workspace` | **Item Master, UoM Conversions, Approved Vendors & Price Contracts** | Materials Control *Master Data* / Logo *Malzeme Kartları* | Cost Controller, Category Buyer, Platform Admin | Web Full-Canvas | Manages SKU cards, multi-tier Unit-of-Measure conversions (`Case -> Kg -> Portion`), `Logo / Mikro` GL account mappings, vendor hygiene docs, and contracted price lists. |
| **`WMS-12`** | `Drawer / Mode` | **Mobile Handheld Stock-Take & Cycle-Count App** | Handheld inventory apps | Warehouse Keeper, Cost Controller, Bar Mgr | Mobile / Barcode Scanner | Offline-capable shelf barcode scanner and blind count entry app feeding directly into `WMS-08` month-end and mid-month cycle counts. |
| **`WMS-13`** | `Drawer / Mode` | **Daily Fresh Perishables Market List (*Günlük Pazar Listesi*)** | Hotel Excel market lists | Exec Chef, Category Buyer | Web Mode in `WMS-01B` | Rapid daily ordering & 3-supplier quote sheet for fresh produce, fish, dairy, and bakery items with next-morning dock routing. |

---

### Department 15: Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*)
*Scope: Fractional deeded inventory (`1/26`, `1/52`), OPC lead generation, sales tour rotation (*Çark*), statutory `TKHK Art. 50` 14-day cooling-off compliance, promissory note (*Senet*) vault, annual owner elections, internal `ClubPoints`, Rental Pool (*Kiralama Havuzu*), title-deed (*Tapu*) transfers, and `634 KMK` HOA *Aidat* & General Assembly voting.*

#### 15.1 Positions & Roles (`9 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Timeshare Sales Director & Take-Over (`T.O.`) Manager** | Oversees tour conversion, sales rep rotation, pricing floors, and closing desk approvals. | `Named Desk / Tablet Seat` |
| **OPC / In-House Marketing & Tour Generation Manager** | Manages campus/field marketing booths, qualifies guest tour invitations, and tracks tour gift/voucher incentives. | `Named Desk / Tablet Seat` |
| **Sales Lounge Host & Rotation (*Çark*) Coordinator** | Greets invited tour families, assigns sales reps via fair rotation wheel (*Çark*), and tracks tour duration. | `Shared Reception Tablet` |
| **Timeshare Sales Representative** | Conducts property tours and presents available fractional deeded weeks (`TS-01`) on tablet. | `Mobile Tablet Seat` |
| **Contract, Compliance & *Tapu* Transfer Officer** | Generates statutory contracts, monitors the 14-day cooling-off period, and manages *Tapu* title-deed transfers & resales. | `Named Desk Seat` |
| **Sales QA Verification & Commission Officer** | Conducts post-sale compliance verification calls with buyers and calculates rep commissions & cancellation clawbacks. | `Named Desk Seat` |
| **Member Collections & Promissory Note (*Senet*) Vault Officer** | Manages post-cooling-off down payments, barcoded *Senet* physical vault/bank custody, and bank wire matching. | `Named Desk Seat` |
| **Owner Services, `ClubPoints` & Rental Pool Coordinator** | Assists owners with annual usage elections (`Stay, Split-Week, Points, or Rental Pool Consignment`) and exchange requests. | `Named Desk Seat` |
| **Condominium / HOA (*Site*) Manager & *Aidat* Accountant** | Prepares annual HOA budgets, bills *KMK Aidat* maintenance fees, tracks arrears, and runs General Assembly quorum/voting tallies. | `Named Desk Seat` |

#### 15.2 Operational Tools & Utilities
* **4D Fractional Deed Inventory & Annual Period Calendar (*Dönem Takvimi*) Matrix (`TS-01`):** Tracks every apartment/villa across annual periods (`enforcing >= 15-day minimum periods for 634 KMK Art. 59 deeded Devremülk while supporting 7-day / split usage elections and TKHK club periods, plus annual Maintenance Weeks [*Bakım Haftası*] and 53rd-week handling`) and **staggered block changeover days (`Fri / Sat / Sun by block`)**, syncing owner stays directly with `PMS-01`.
* **Statutory Contract Generator & Dynamic 14-Day Cooling-Off Gate (`TS-03 / TS-04`):** Distinguishes title-deed transfers (*634 KMK Art. 59 Devremülk*, gated on building permit status) from consumer club contracts (*6502 TKHK Art. 50*) and enforces the **dynamic 14-day withdrawal (*Cayma*) cooling-off period** (tied to delivery of the 3 statutory documents, with post-unlock reversal support for timely Day-14 dispatched withdrawals).
* **Compliant Promissory Note (*Senet*) Custody Vault (`TS-05`):** Enforces **`6502 TKHK Art. 4(5)`** consumer protection rules by printing **separate *Nama Yazılı* (registered-to-name) notes for each individual installment** and **`TKHK Art. 19`** default acceleration guards (`>= 2 consecutive installments >= 10% + 30-day notice`), tracks physical custody (`In Property Safe <-> Deposited at Bank for Collection`), and alerts finance to recall notes from the bank when `Logo REST API` syncs an early bank wire payment.
* **Owner Annual Election, Guest Authorization (*Misafir Kullandırım*), Day-Use & Rental Pool (*Kiralama Havuzu*) Engine (`TS-06 / TS-07 / TS-10`):** Lets owners elect Deeded Stay, Split-Week (`3N + 4N`), **Guest Authorization (*Misafir Kullandırım* voucher/QR with `KBS` check-in)**, **Owner Day-Use Rights (*Günübirlik Tesis Kullanımı*)**, internal `ClubPoints`, or Rental Pool consignment (`automatically releasing the unit to CRS/OTA inventory, deducting unpaid HOA Aidat / utility arrears [*Aidat Mahsup* via tri-party mandate], and exporting net owner payouts to Logo`).
* **Dual-Mode `634 KMK` HOA *Aidat* & General Assembly Quorum/Proxy Calculator (`TS-08 / TS-12`):** Supports both **Non-KDV *Site Yönetimi* (`Aidat Tahsilat Makbuzu`)** and **Commercial Management Company (`KDV e-Fatura`)** modes, apportions annual HOA budgets (`with 7-day İşletme Projesi finality tracking`), calculates statutory `KMK Art. 20` delay compensation, and verifies General Assembly quorum and proxy caps (`1/3 [33.33%]` single-owner cap and `5%` / `2-owner` representation caps under `KMK Art. 31`).

#### 15.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`TS-01`** | `Workspace` | **4D Fractional Deed Inventory & Period Calendar (*Dönem Takvimi*) Matrix** | Riser / SPI *Timeshare Inventory* | Sales Dir, Contract Officer, Owner Services | Web + Tablet Full-Canvas | Visual `Block -> Unit -> Annual Periods` matrix, **Annual Period Calendar (*Dönem Takvimi*) with `KMK Art. 59 >= 15-day` deed validation, Maintenance Weeks (*Bakım Haftası*), 53rd-week rules & staggered `Fri/Sat/Sun` changeover days**, integer-fraction share validator ($\sum \le 1.0$), and *Tapu* parcel/permit registry. |
| **`TS-13`** | `Drawer / Mode` | **OPC Lead Qualification, Tour Invitation & Gift Voucher Desk** | SPI *Marketing / OPC* | OPC Mgr, Sales Host | Web/Tablet Mode in `TS-02` | Logs in-house/local tour prospects, schedules tour slots, issues tour attendance gift vouchers (`Spa/Dining` with **Marketing *İkram* cost-center & tax chargeback**), and tracks lead-to-tour conversion. |
| **`TS-02`** | `Workspace` | **Sales Tour Reception, Prospect Check-In & Rep Rotation (*Çark*) Lounge** | SPI *Tour Reception* | Sales Host, Sales Director, `T.O.` Mgr | Web + Lounge Tablet | Prospect arrival check-in, automated fair rep rotation wheel (*Çark*), live table timer, and `T.O.` closing manager call button. |
| **`TS-03`** | `Workspace` | **Statutory Contract & Pre-Information Generator (`KMK` vs. `TKHK`)** | Custom Word/PDF templates | Contract Officer, Compliance | Web + Signature Tablet | Legal instrument selector (`with building permit & Decree 32 FX residency check`), automated Pre-Information Form (*Ön Bilgilendirme*), acknowledgment capture, and **Dynamic 14-Day Cooling-Off Lock initialization**. |
| **`TS-04`** | `Workspace` | **14-Day Statutory Cooling-Off (*Cayma*) & Cancellation Tracker** | Manual Excel tracking | Compliance Officer, Contract Officer | Web Data Grid | Dynamic 14-day countdown queue (`gated on 3 statutory document delivery proofs`), 1-click zero-penalty withdrawal (`including post-unlock Day-14 dispatch reversal`), early wire refund trigger, and `Day 15` payment unlock. |
| **`TS-14`** | `Drawer / Mode` | **Post-Sale QA Verification Call, Rep Commission & Clawback Console** | SPI *Commissions* / Excel | QA Verification Officer, Sales Dir, HR/Finance | Web Mode in `TS-03/04` | Post-signing buyer verification checklist, tiered sales rep/T.O. commission calculator (`Accrued Unpaid -> Released post-Day-15`), and automatic commission cancel/clawback on withdrawal or default. |
| **`TS-05`** | `Workspace` | **Installment Schedule, *Nama Yazılı Senet* Vault & Bank Recall Console** | Logo *Çek/Senet* / Riser *Loan Servicing* | Collections Officer, Finance | Web Full-Canvas | Unlocks on `Day 15+`: down-payment collection, **`TKHK Art. 4(5)` 1-note-per-installment *Nama Yazılı Senet* printer**, `TKHK Art. 19` acceleration guard, `In Safe <-> Deposited at Bank` custody tracker, and pre-protest bank recall alert when `Logo REST API` syncs a wire payment. |
| **`TS-06`** | `Workspace` | **Owner Annual Usage Election, Split-Week & Guest Authorization Desk** | SPI *Owner Reservations* | Owner Services Agent, Receptionist | Web Full-Canvas (`Synced with PMS-01`) | Annual election selector (`Full Stay`, `3N+4N Split-Week`, **`Misafir Kullandırım` Guest Authorization with `KBS`**, **Owner Day-Use [*Günübirlik*]**, `ClubPoints`, `Rental Pool`), Lock-Off assignment, and estate escrow hold. |
| **`TS-07`** | `Drawer / Mode` | **Vacation Club Points (`ClubPoints`), Season Multipliers & Exchange Desk** | Hilton Grand Vacations / RCI Bridge | Owner Services Agent | Web Mode in `TS-06` | Internal season/unit point valuation matrix, point banking/borrowing rules, cross-season reservation conversion, and external exchange (`RCI / Interval`) tracking. |
| **`TS-08A`** | `Workspace` | **`634 KMK` HOA Annual Operating Budget & Share Apportionment Studio** | Apsiyon *İşletme Projesi* | HOA Manager, CFO, Board | Web Full-Canvas | Builds annual site operating & reserve budgets, apportions dues by deeded fraction and land share (*Arsa Payı*), and tracks 7-day *İşletme Projesi* notification & finality (*Kesinleşme*). |
| **`TS-08B`** | `Workspace` | **HOA *Aidat* Billing, Delay Compensation & Arrears Collection Ledger** | Apsiyon *Aidat Takip* | HOA Accountant, Owner Services, FO Cashier | Web Full-Canvas | Dual-mode HOA billing (`Non-KDV Aidat Makbuzu` vs. `Mgmt Co KDV e-Fatura`), statutory *KMK Art. 20* simple delay compensation calculator, `Logo REST API` bank collection sync, and policy-toggled check-in arrears prompt. |
| **`TS-10`** | `Workspace` | **Owner Rental Pool (*Kiralama Havuzu*), *Aidat Mahsup* & Payout Console** | Manual accounting spreadsheets | Rental Pool Coord, HOA Accountant | Web Full-Canvas | Releases consigned owner weeks (`with lock-date guard`) into `PMS-11 / CRS`, deducts OTA commission + HK fee + management share + **mandate-authorized HOA *Aidat* / utility arrears (*Aidat Mahsup*)** + per-payee tax (`Stopaj Detail vs. KDV Invoice`), and exports payouts to `Logo`. |
| **`TS-11`** | `Drawer / Mode` | **Title Deed Transfer (*Tapu Devri*), Secondary Resale & Encumbrance Desk** | Manual legal dossiers | Contract & *Tapu* Specialist, Legal | Web Mode in `TS-01/03` | 4-gate transfer readiness checklist (`Cooling-off passed, Installments cleared, 0.00 Aidat arrears, No stay conflict`), *WebTapu* deed registration log, and Seller $\rightarrow$ Buyer share handover. |
| **`TS-12`** | `Drawer / Mode` | **`634 KMK Art. 31` General Assembly Quorum, Proxy & Voting Tally Console** | Paper proxy binders + Excel | HOA Manager, Legal Counsel | Web Mode in `TS-08A` | Attendance & proxy verifier enforcing statutory *KMK Art. 31* voting caps (`1/3 [33.33%]` single-owner cap; `max 2 proxies` if $\le 40$ units; `max 5%` proxy cap if $> 40$ units) and paper-ballot resolution tallying. |

---

### Department 16: Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo / Mikro` Accounting Bridge
*Scope: Operational hotel/resort sub-ledgers, USALI 12th Ed. departmental P&L reporting, General Cashier (*Ana Kasa*), City Ledger (`AR`), Tour Operator reconciliation (*Acenta Mutabakat*), Special Integrator e-documents (`e-Fatura / e-Arşiv / e-İrsaliye / e-Adisyon`), commercial tenant leasing, multi-VKN routing, and seamless synchronization with `Logo / Mikro / Netsis`.*

> **Architectural Boundary:** Official statutory tax ledgers (`Tekdüzen Hesap Planı` *Resmi Mizan*), `e-Defter`, fixed-asset tax depreciation, and monthly tax declarations remain in **`Logo / Mikro / Netsis`**. Department 16 manages all daily hotel/resort operational finance and pushes verified, balanced vouchers and invoices directly into `Logo / Mikro`.

#### 16.1 Positions & Roles (`8 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Chief Financial Officer (`CFO`)** | Oversees consolidated resort P&Ls, cash flow, rolling budgets, owner reporting, and high-value Maker-Checker approvals. | `Named Desk Seat` |
| **Financial Controller (`Mali İşler / Bütçe Kontrol Müdürü`)** | Manages USALI 12th Ed. departmental P&Ls, variance analysis, management fee calculations, and month-end operational close. | `Named Desk Seat` |
| **Chief Accountant (`Muhasebe Müdürü`) & Accounting Specialist** | Oversees the `Logo / Mikro` integration bridge, verifies account mappings, and manages statutory accounting & tax filings in `Logo / Mikro`. | `Named Desk Seat` |
| **Income Auditor (`Gelirler Kontrolörü`)** | Audits the morning Night Audit package (`PMS-10-IA`), verifies fiscal Z-reports, checks rebates/voids, and validates Health Tourism dossiers. | `Named Desk Seat` |
| **General Cashier (`Genel Kasiyer / Ana Kasa Sorumlusu`)** | Counts Front Office and POS blind cash drops, manages house floats, tracks foreign exchange cash, and prepares bank deposits. | `Named Desk Seat` |
| **Accounts Receivable (`AR` / City Ledger) & B2B Mutabakat Specialist** | Reconciles Tour Operator vouchers/statements (*Acenta Mutabakat*), monitors credit limits, matches bank wires, and computes *Kur Farkı* invoices. | `Named Desk Seat` |
| **Accounts Payable (`AP`) Specialist** | Reviews 3-Way Matched supplier invoices (`WMS-03`), tracks subcontractor progress bills, and exports approved payables to `Logo / Mikro`. | `Named Desk Seat` |
| **Commercial Leasing & Treasury Specialist** | Reconciles bank POS settlement (*Valör*) calendars, defends credit card chargebacks, and bills on-property commercial retail tenants. | `Named Desk Seat` |

#### 16.2 Operational Tools & Utilities
* **USALI 12th Ed. Operational P&L, Daily `TCMB` FX Sync & `Logo / Mikro` Voucher Bridge (`FIN-01`):** Maps every operational posting (Rooms, F&B, Spa, Recreation, *Devremülk*, HOA, Stock) to **USALI 12th Revised Edition (`Schedules 1–16 + All-Inclusive Metrics`)**, syncs daily **`TCMB` FX exchange rates (`15:30` feed + manual override)**, pushes balanced operational journals (`Mahsup Fişleri`, month-end straddle accruals with Day-1 *Ters Kayıt*, and GL-summarized stock `150/740` vouchers) one-way to **`Logo / Mikro`**, and pulls back summarized `Logo` overhead and statutory payroll cost totals (`Bordro Tahakkuk`) so Panoptesh computes true `GOP / GOPPAR`.
* **Multi-Legal-Entity (`Multi-VKN`) Fiscal Routing & `ETTN`-Locked E-Document Matrix (`FIN-02`):** Routes folios, `EFT-POS` payments, and e-documents across multiple legal entities (`Hotel OpCo, Devremülk Co, 634 KMK HOA, Clinic, Leased Shops`), exports pre-formalized sales invoices to `Logo / Mikro` with a **locked GİB `ETTN`** (preventing duplicate GİB transmission), and generates automatic inter-company clearing vouchers (`136 <-> 336`) for cross-VKN room charges.
* **Tour Operator & OTA Reconciliation (*Acenta & OTA Mutabakat*), `VUK 231/5` Batch Invoicing & City Ledger `Kur Farkı` Engine (`FIN-05 / FIN-12A`):** Converts checked-out agency vouchers into **Batch Agency `e-Fatura` (*Toplu Acenta Faturası* within the statutory `VUK 231/5` 7-day window)**, posts transient B2C guests to consolidated *Muhtelif Müşteriler* accounts while syncing 1:1 `Cari` cards for B2B/Suppliers/Owners, **pulls bank wire collections (`Cari Banka Tahsilatları`) directly from `Logo REST API`**, reconciles foreign OTA commission invoices (`with Reverse-Charge KDV-2`), and calculates FX Difference (*Kur Farkı*) `e-Fatura` drafts at the underlying supply's tax rate for `Logo`.

#### 16.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`FIN-01`** | `Workspace` | **USALI 12th Ed. Departmental P&L, `TCMB` FX & `Logo REST API` Sync Hub** | SunSystems / PMI + ElektraWeb *Muhasebe Entegrasyonu* | CFO, Controller, Chief Accountant | Web Full-Canvas | Live **USALI 12th Ed. P&L (`Schedules 1–16 + All-Inclusive`)** with source-folio drill-down, **Daily `TCMB` FX Rate Manager**, GL mapping table, **idempotent operational voucher push** (`respecting Logo e-Defter period locks`), and **reverse `Logo` overhead/payroll/bank-collection pull**. |
| **`FIN-02`** | `Workspace` | **E-Document (`e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon`), Series & Multi-VKN Hub** | Sovos / Logo / Uyumsoft / QNB eFinans Bridge | Chief Accountant, Income Auditor, AR/AP | Web Full-Canvas | **Gapless Fiscal Series Registry (`per VKN × Edge/Cloud/Logo`)**, Multi-VKN routing & `136 <-> 336` clearing, outbound/inbound e-document queue (`exported to Logo with locked GİB ETTN`), commercial 8-day `Accept/Reject` controls, and buyer `e-İade` matching. |
| **`FIN-12`** | `Workspace` | **General Cashier (*Ana Kasa*): House Floats, Shift Drop Verification & Bank Deposit** | Opera *General Cashier* / ElektraWeb *Ana Kasa* | General Cashier, Controller | Web Full-Canvas | Reconciles daily blind cash/FX drops from Front Office (`PMS-06-CLS`) and F&B (`FNB-07`) against counted physical cash, tracks house floats, and generates daily bank deposit vouchers for `Logo`. |
| **`FIN-05`** | `Workspace` | **City Ledger (`AR`) Aging, Batch Agency Billing & *Kur Farkı* Console** | Opera *AR* + ElektraWeb *Cari & Toplu Fatura* | AR Specialist, Chief Accountant | Web Split Full-Canvas | Agency/corporate credit-limit & aging buckets, **`VUK 231/5` 7-Day Batch Agency Invoicing (*Toplu Acenta Faturası*)**, consolidated B2C *Muhtelif Müşteriler* vs. 1:1 B2B `Cari` sync, **inbound `Logo REST API` bank-wire settlement sync**, and **pro-rata tax FX Difference (*Kur Farkı*) `e-Fatura` calculator**. |
| **`FIN-12A`** | `Workspace` | **Tour Operator & OTA Reconciliation (*Acenta & OTA Mutabakat*) & Commission Desk** | ElektraWeb *Acenta Mutabakat* / Excel | AR & B2B Finance Spec, Res Mgr | Web Full-Canvas | Reconciles stayed reservations and `EB` advance deductions (`PMS-14C`) against Tour Operator monthly statements and **Global OTA / VCC Commission statements (`including Foreign OTA Reverse-Charge KDV-2 calculation for Logo`)**. |
| **`FIN-04`** | `Workspace` | **Bank POS *Valör* Settlement Calendar & Chargeback Defense Studio** | Payten / Bank POS Portals | Treasury Spec, Income Auditor | Web Full-Canvas | Tracks bank POS settlement release dates (`Valör`), audits bank MDR commission deductions, and generates 1-click **Chargeback Defense Evidence PDFs** (`ID scan + KBS + lock read + 3DS proof`). |
| **`FIN-13`** | `Drawer / Mode` | **Operational `AP` Invoice Queue & `Logo / Mikro` Export Console** | Logo *Satınalma Faturaları* | AP Specialist, Cost Controller | Web Mode in `FIN-01 / WMS-03` | Queues verified 3-Way Matched supplier invoices (`WMS-03`), utility bills, and subcontractor progress certificates for approval and clean export into `Logo / Mikro` AP ledgers. |
| **`FIN-15`** | `Drawer / Mode` | **Property Petty Cash (*İş Avansı*) & Staff Expense Claim Console** | Standalone expense tools | General Cashier, AP Spec, Dept Heads | Web/Mobile Mode in `FIN-12` | Tracks departmental petty-cash floats, receipt photo uploads, supervisor approvals, and expense voucher exports to `Logo / Mikro`. |
| **`FIN-09`** | `Workspace` | **USALI Departmental Budget, Rolling Forecast & `POR / PAR` Studio** | PMI (d2o) / Fairmas / Otelier | Financial Controller, CFO, GM, Dept Heads | Web Full-Canvas | Departmental budget vs. actual vs. prior year matrix with automatic Per-Occupied-Room (`POR`) and Per-Available-Room (`PAR`) KPI ratios. |
| **`FIN-16`** | `Drawer / Mode` | **Management Contract Fee (`Base / Incentive`) & Owner Reporting Pack** | Custom asset-manager spreadsheets | Financial Controller, Asset Mgr, CFO | Web Mode in `FIN-01/09` | Calculates hotel operator Base Fees (`% of TRev`), Incentive Fees (`% of GOP/AGOP`), and *FF&E* Reserve contributions; generates monthly ownership board packs. |
| **`FIN-17`** | `Workspace` | **Commercial Retail Tenant Leasing (`Models A / B / C`) & Clearing Console** | Mall/Retail leasing modules | Commercial Leasing Spec, Controller | Web Full-Canvas | Manages on-campus third-party shops/concessions: `Model A` (Independent VKN room-charge pass-through clearing), `Model B` (Consignment rev-share), and `Model C` (`Minimum Guaranteed vs. % Turnover Rent` + `TS-09` utility billing). |
| **`FIN-03`** | `Drawer / Mode` | **Operational Tax & Tourism Levy Summary Worksheet (`Konaklama Vergisi & TGA`)** | ElektraWeb *Konaklama Vergisi Raporu* | Chief Accountant, Sworn CPA (`YMM`) | Web Mode in `FIN-01` | Reconciles monthly operational revenue bases for `KDV`, `Konaklama Vergisi`, `TGA Turizm Payı`, and Rental Pool withholding to assist the accountant's filings in `Logo / Mikro`. |

---

### Department 17: Human Resources (`HR`), Workforce Planning, Timekeeping (*Puantaj*) & Staff Housing (*Lojman*)
*Scope: Demand-driven shift rostering, biometric/turnstile attendance (*Puantaj*), USALI Schedule 15 FTE reporting, tip/commission consolidation, `Logo / Mikro` payroll export, seasonal recruitment, digital personnel files (*Özlük*), leave tracking, staff dormitory (*Lojman*), occupational safety (`İSG`), and exit clearance.*

#### 17.1 Positions & Roles (`8 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Human Resources Director (`İK Müdürü`)** | Oversees workforce planning, labor cost %, USALI Schedule 15 FTE metrics, and employee relations. | `Named Desk Seat` |
| **Personnel & Payroll Specialist (`Personel ve Tahakkuk Şefi`)** | Manages digital personnel files (*Özlük*), `SGK` entry/exit notices, leave balances, and monthly payroll exports to `Logo / Mikro`. | `Named Desk Seat` |
| **Workforce Roster & Timekeeper (`Puantaj`) Specialist** | Audits department shift rosters, reconciles turnstile attendance punches (`PDKS`), and tracks overtime approvals. | `Named Desk Seat` |
| **Talent Acquisition & Seasonal Recruitment Specialist** | Manages spring/winter seasonal hiring campaigns, returning-staff re-hire pools, and pre-day-1 onboarding checklists. | `Named Desk Seat` |
| **Internship & Outsourced Labor (`Stajyer & Taşeron`) Coordinator** | Tracks tourism high-school/university interns, vocational subsidies, and third-party security/housekeeping subcontractor staff. | `Named Desk Seat` |
| **Staff Dormitory (*Lojman*) & Commuter Shuttle (*Servis*) Coordinator** | Assigns staff housing beds (preventing day/night shift roommate sleep clashes) and tracks shift commuter bus headcounts. | `Named Desk / Tablet Seat` |
| **Occupational Health & Safety (`İSG`) Specialist & Workplace Physician** | Tracks mandatory safety/hygiene/lifeguard certificates and periodic workplace medical examinations (`Law No. 6331`). | `Named Desk Seat` |
| **Training & Quality (`LMS`) Coordinator** | Assigns mobile SOP onboarding quizzes and tracks cross-departmental skill certifications. | `Named Desk Seat` |

#### 17.2 Operational Tools & Utilities
* **Occupancy-Driven Shift Roster & Tourism Working-Time Balancing (*Denkleştirme*) Guard (`HR-01`):** Recommends daily departmental headcount from PMS occupancy/cover forecasts and flags configurable Labor Law (`Law No. 4857`) rules—including **4-to-6 Month Tourism Working-Time Balancing (*Denkleştirme Esası*, `Art. 63`)**, `<11h` daily rest between shifts, `>7.5h` night shift, or expired `İSG` safety certificates.
* **Staff Dormitory (*Lojman*) Shift-Compatibility Guard (`HR-04`):** Warns or blocks assigning a Night-Shift employee and a Day-Shift employee to the same shared dormitory room, and summarizes shift-change headcounts for commuter shuttles (*Servis*).
* **Timekeeping (*Puantaj*), Salary Advances (*Maaş Avansı*), Tip/Commission Consolidator & `Logo / Mikro` Payroll Bridge (`HR-02 / HR-03A / HR-07`):** Reconciles turnstile clock-ins (`PDKS`) with approved overtime and *Denkleştirme* balances, tracks **Mid-Month Salary Advances (*Maaş Avansı*) & Payroll Deductions (*İcra / Kesinti*)**, consolidates front-desk upsell bonuses (`PMS-01`), spa commissions (`SPA-06`), and F&B tip pools (`FNB-07`) with explicit **`GROSS` vs. `NET_TO_GROSS` (*Netten Brüte*)** earning tags, and exports monthly payroll files to **`Logo Bordro / Mikro`** while generating **USALI Schedule 15 Departmental FTE Reports (`HR-03B`)**.
* **Decoupled Employee Exit & Asset Clearance (`HR-08`):** Separates statutory final wage/severance settlement in `Logo / Mikro` from parallel operational asset recovery (`IT account revocation, staff badge deactivation, Lojman key return, uniform handback`).

#### 17.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`HR-01`** | `Workspace` | **Demand-Driven Shift Roster & Tourism *Denkleştirme* Guard** | UKG / Fourth / Kolay İK *Vardiya* | Dept Heads, HR Roster Spec | Web Full-Canvas | Weekly drag-and-drop shift planner, occupancy-based staffing demand bar, policy-toggled **`4–6 Month Tourism Denkleştirme` (`Law 4857 Art. 63`) / `11h rest` / `7.5h night`** alerts, and expired `İSG` certificate guard. |
| **`HR-02`** | `Workspace` | **Time & Attendance (*PDKS Puantaj*) & Overtime Approval Console** | Meyer / Polimek *PDKS* | Timekeeper (`Puantaj`), Dept Heads | Web Data Grid | Planned shift (`HR-01`) vs. actual turnstile clock-in/out comparison, late/absent exception queue, *Denkleştirme* hour bank ledger, and department-head overtime sign-off workflow. |
| **`HR-03A`** | `Workspace` | **Monthly Payroll Input, Salary Advance (*Avans*) & `Logo / Mikro Bordro` Export** | Logo *Bordro Plus* / Luca Bridge | Personnel & Payroll Spec, HR Dir | Web Full-Canvas | Locks monthly *Puantaj* regular/overtime/holiday hours, paid leaves, **Mid-Month Salary Advances (*Maaş Avansı*) & Payroll Deductions (*Kesinti*)**, and consolidated tips/commissions (`HR-07`); exports validated payroll batches into `Logo / Mikro`. |
| **`HR-03B`** | `Drawer / Mode` | **USALI 12th Ed. Schedule 15 Departmental `FTE` & Labor Cost Analyzer** | PMI Labor / Fairmas | HR Dir, Financial Controller, GM | Web Mode in `HR-01/03A` | Converts worked hours and imported `Logo / Mikro` payroll cost summaries into **USALI Schedule 15 Full-Time Equivalent (`FTE`)** and Labor Cost Per Occupied Room metrics across all departments. |
| **`HR-09`** | `Workspace` | **Seasonal Recruitment, Re-Hire Pool & Pre-Day-1 Onboarding Console** | Kolay İK / BambooHR | Recruiter, Personnel Spec, Dept Heads | Web Full-Canvas | Tracks seasonal applicants, past-season returning staff ratings, document collection, and mandatory pre-shift `SGK İşe Giriş` verification gate. |
| **`HR-10`** | `Drawer / Mode` | **Digital Personnel File (*Özlük Dosyası*), Uniform *Zimmet* & Work Permits** | Logo *İK* / Kolay İK *Özlük* | Personnel Spec | Web Mode in `HR-09` | Stores employee contracts, criminal/health records, foreign animator/therapist work-permit expiry alerts, and issued uniform/equipment custody (*Zimmet*). |
| **`HR-11`** | `Drawer / Mode` | **Annual Leave, Shift-Off & Sick Leave (`e-Rapor`) Tracker** | Kolay İK *İzin* | Personnel Spec, Dept Heads | Web Mode in `HR-01/02` | Tracks statutory annual leave accruals, public holiday credits, sick-leave reports, and department-head leave approvals. |
| **`HR-04`** | `Workspace` | **Staff Dormitory (*Lojman*) Bed Matrix & Shift Shuttle Counter** | Manual Excel sheets | Lojman Coordinator, HR Spec | Web Full-Canvas | Building/Room/Bed map with **Day/Night Shift Roommate Clash Guard**, room inspection log, and shift-change commuter bus (*Servis*) headcount summary. |
| **`HR-05`** | `Workspace` | **Occupational Health & Safety (`İSG` Law 6331) & Certificate Tracker** | Standalone OSGB portals | `İSG` Specialist, Workplace Physician, HR | Web Full-Canvas | Tracks mandatory certificates (`Hygiene, Lifeguard, High-Work/Zipline, Boiler, First Aid`), periodic health exams, and links to `HR-01` scheduling guards. |
| **`HR-07`** | `Workspace` | **Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution Console** | Excel spreadsheets | Personnel/Payroll Spec, FOM, F&B Dir, Spa Dir | Web Full-Canvas | Consolidates `PMS-01` paid upsell bonuses, `SPA-06` treatment/retail commissions, and `FNB-07` tip-pool points with **`GROSS` vs. `NET_TO_GROSS` (*Netten Brüte*)** earning tags for `HR-03A` and `Logo / Mikro Bordro`. |
| **`HR-12`** | `Drawer / Mode` | **Employee Self-Service (`ESS`) & Micro-Training (`LMS`) Mobile App** | Kolay İK App / TalentLMS | All Resort Staff | Staff Smartphone App | Lets staff view weekly shifts (`HR-01`), shuttle times, leave balances, tip/commission statements, and short mobile SOP onboarding videos. |
| **`HR-08`** | `Drawer / Mode` | **Employee Exit, Access Revocation & Asset Clearance Console** | Paper clearance forms | Personnel Spec, IT, Security, HK, Lojman | Web Mode in `HR-10` | Parallel exit checklist: revokes IT/POS logins, deactivates staff door/turnstile badges (`SEC-04`), clears *Lojman* bed/keys, checks uniform returns, and notifies `Logo / Mikro` payroll. |

---

### Department 18: Guest, Member & Property Owner Self-Service Digital Channels
*Scope: White-label mobile app (`iOS / Android / Zero-Install PWA`), Timeshare/Residence Owner Portal, multilingual guest content `CMS`, and optional Kiosk / Smart TV interfaces.*

#### 18.1 External & Self-Service Personas (`8 Personas`)
| Persona | How They Use the Self-Service Channels | Primary Device |
| :--- | :--- | :--- |
| **Transient Hotel Guest / Family Parent** | Pre-checks in online, registers vehicle plate for gate entry, views live folio, sets kids' wristband spending caps, and books spa/cabanas/activities. | `Guest Smartphone (PWA / iOS / Android)` |
| **Deeded Timeshare / Residence Owner (*Devremülk Sahibi*)** | Elects annual week / Split-Week / `ClubPoints`, consigns unused weeks to the Rental Pool, views utility sub-meters, pays *KMK Aidat*, and views HOA notices. | `Owner Smartphone / Web Portal` |
| **Non-Resident Day-Pass Visitor** | Purchases Spa, Thermal Pool, or Adventure Park day pass, signs digital risk acknowledgement, and loads wristband balance. | `Visitor Smartphone / Reception Tablet` |
| **Local Health-Club / Thermal Member** | Books gym/fitness classes, tracks membership renewal, and accesses thermal/wellness turnstiles. | `Member Smartphone` |
| **B2B Tour Operator / Travel Agent** | Enters bookings/rooming lists, checks allotment availability, and views stop-sale/SPO notices (`via WEB-02`). | `Web Portal` |
| **PCO / Corporate Event & Wedding Organizer** | Uploads group rooming lists, monitors block pickup, and reviews live `BEO` event schedules (`via WEB-03`). | `Web Portal` |
| **Corporate Travel Booker** | Books negotiated company (`LRA / NLRA`) stays and downloads corporate `e-Fatura` copies (`via WEB-01`). | `Web Portal` |
| **External Sworn CPA (`YMM`) / Independent Auditor** | Reviews read-only operational ledgers, tax worksheets, and audit logs under a time-boxed RBAC role (`EXEC-07`). | `Web Portal` |

#### 18.2 Screens, Apps & Touchpoints
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Users | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`APP-01`** | `Workspace` | **White-Label Resort Home, Interactive Campus Map & Valet Summon** | Duve / Canary / ElektraWeb *Misafir Uygulaması* | All Guests & Owners | Mobile PWA / iOS / Android | Pre-arrival countdown, interactive campus map, daily entertainment schedule (`from GX-05`), WhatsApp/Chat concierge link (`GX-01`), and 1-tap **`[Summon My Valet Car]` (`OPS-03B`)**. |
| **`APP-02`** | `Workspace` | **Mobile Express Pre-Check-In, ID Scan & Vehicle Plate Entry** | Mews *Online Check-In* / Duve | Arriving Guests & Families | Mobile Smartphone | Smartphone camera passport/ID scan, family companion details, digital registration signature, and vehicle license-plate entry for Main Gate (`SEC-03`) arrival recognition. |
| **`APP-03`** | `Workspace` | **Digital Key, Live Multi-Window Folio & Parental Spend Controls** | SALTO *JustIN* + Mews *Guest Portal* | In-House Guests & Parents | Mobile Smartphone | Optional BLE room key, real-time itemized folio viewer, and **Parent Control Sliders** to set or freeze children's wristband POS spending caps. |
| **`APP-04`** | `Workspace` | **Timeshare (*Devremülk*) & Residence Owner Self-Service Portal** | Custom owner portals | Deeded Timeshare / HOA Owners | Mobile + Web Portal | Annual election wizard (`Stay, Split-Week, Misafir Kullandırım Guest Authorization, Owner Day-Use, ClubPoints, Rental Pool Consignment`), live Rental Pool & *Aidat Mahsup* statement (`TS-10`), utility meter view (`TS-09`), and online *Aidat* payment (`TS-08B`). |
| **`APP-05`** | `Workspace` | **Sub-Facility Slot Booking (`Spa, Private Baths, Kids Club, Cabanas, Activities`)** | Mindbody / Book4Time *Guest Web* | Guests, Owners, Day-Pass Visitors | Mobile Smartphone | Live slot picker for Spa/Hammam (`SPA-01`), Private Family Baths (`SPA-05`), Kids Club pre-registration (`GX-02`), Cabana map selection (`GX-06`), Courts (`GX-15`), and digital activity consent (`GX-03`). |
| **`APP-06`** | `Workspace` | **In-Room Dining, Cabana QR Ordering & Minimarket Delivery** | Toast *Order & Pay* / Hotel QR menus | In-House Guests | Mobile Smartphone | Allergen-aware interactive menus (`flagging dishes matching guest's PMS-09 severe allergies`), order tracker (`FNB-09`), and 1-tap **`[Clear My Room-Service Tray]`**. |
| **`APP-08`** | `Drawer / Mode` | **Mobile Express Check-Out, Invoice Download & Post-Stay Survey** | Mews / Canary *Mobile Checkout* | Departing Guests | Mobile Mode in `APP-03` | 1-tap folio settlement (`via saved card / 3DS`), `e-Arşiv / e-Fatura` PDF download, and post-stay feedback form (`feeds GX-10`). |
| **`CMS-01`** | `Workspace` | **Multilingual Guest App, QR Menu & Signage Content Studio (`TR/EN/DE/RU/AR-RTL`)** | Hotel app CMS portals | Marketing, Guest Relations, F&B Dir | Web Full-Canvas | Manages translations, photos, outlet opening hours, dress codes, campus map pins, and announcements across the Guest App, QR menus, and digital signage. |
| **`KSK-01`** | `Drawer / Mode` | **Self-Service Check-In Kiosk & Hospitality Smart TV (`TV-01`) API Adapter** | Ariane *Kiosk* / LG *Pro:Centric* | IT Admin, Arriving/In-Room Guests | Open API / Kiosk & TV Skin | Provides open self-service APIs and web views for lobby check-in/wristband kiosks and in-room Smart TV welcome/folio screens (with automated checkout privacy wipe). |

---

### Department 19: Security, Life Safety, Gate Control & Resort Infirmary (*Güvenlik & Revir*)
*Scope: Perimeter gate vehicle/visitor control, security incident & insurance claim logging, guard patrol checkpoints, master-key custody, emergency evacuation mustering, safe-deposit boxes, and on-site resort infirmary (*Revir*).*

#### 19.1 Positions & Roles (`6 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Security Manager (`Güvenlik Müdürü` — *Law No. 5188*)** | Oversees campus perimeter security, guard rosters, incident investigations, law-enforcement liaison, and emergency evacuation drills. | `Named Desk / Mobile Seat` |
| **Security Shift Supervisor (`Güvenlik Vardiya Amiri`)** | Supervises gate and patrol officers, reviews CCTV/alarm events, and verifies physical master-key sign-outs. | `Shared Terminal / Mobile` |
| **Main Gate & ANPR Access Officer (`Kapı Güvenlik Görevlisi`)** | Verifies arriving guest vehicles, issues visitor/contractor/supplier passes, and logs delivery truck seals. | `Shared Gate Terminal / Tablet` |
| **Perimeter Patrol Guard & Lifeguard Safety Officer** | Walks scheduled NFC/QR campus patrol routes, checks perimeter doors/thermal zones after hours, and logs safety hazards. | `Mobile Field Device` |
| **Fire & Life-Safety Officer (`Yangın ve Acil Durum Sorumlusu`)** | Audits fire extinguishers, emergency exits, alarm panels, and building evacuation muster lists. | `Mobile Tablet Device` |
| **Resort Infirmary Nurse & On-Call Doctor (`Revir Hemşiresi / İşyeri & Otel Hekimi`)** | Provides acute first-aid and medical care to guests and staff (distinct from Dept 12's elective FTR clinic), logs medical incidents, and coordinates ambulance transfers. | `Shared Infirmary Tablet / Desk` |

#### 19.2 Operational Tools & Utilities
* **Main Gate Vehicle/ANPR, Visitor, Contractor & Delivery Access Console (`SEC-03`):** Matches arriving license plates against expected arrivals (`PMS-03 / APP-02`) and active *Devremülk* owners (`PMS-09`) to alert the Bell Desk (`OPS-03A`), while issuing time-bounded passes for visitors, contractors (`linked to OPS-05-PTW`), and supplier trucks (`linked to WMS-02`).
* **Incident, Accident & Insurance Claim Register (`SEC-01`) + Infirmary (`MED-01`) Link:** Documents any guest or staff accident (`pool slip, adventure park incident, food complaint, property damage`) with timestamped photos, witness statements, and linked Infirmary (*Revir*) first-aid records for insurance and legal defense.
* **Live Emergency Building Evacuation & Muster Roster (`SEC-05`):** Combines live in-house guest occupancy (`PMS-01`), Kids Club checked-in children (`GX-02`), staff turnstile presence (`HR-02`), and guest mobility/accessibility assistance flags (`PMS-09`) into an instant building-by-building emergency roll-call list.

#### 19.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`SEC-01`** | `Workspace` | **Security Incident, Accident, Witness & Insurance Claim Register** | Industrial EHS / Incident tools | Security Mgr, Shift Sup, Duty Mgr, GM | Web + Mobile | Structured incident intake (`Time, Location, Persons Involved, Photos, Witness Statements, CCTV Clip Ref, Corrective Action`) with restricted legal access. |
| **`SEC-02`** | `Drawer / Mode` | **NFC/QR Guard Tour & Night Patrol Checkpoint Console** | Guard tour apps | Patrol Guard, Security Shift Sup | Mobile App + Web Mode in `SEC-01` | Guides guards through timed night patrol checkpoints across villa blocks, forest trails, thermal plant rooms, and perimeter fences; flags missed checkpoints. |
| **`SEC-03`** | `Workspace` | **Main Gate Vehicle/ANPR, Visitor, Contractor & Supplier Access Console** | Gate access software | Gate Security Officer, Shift Sup, Bell Captain | Gate Touch Terminal + Tablet | Live arrival/owner plate lookup (`with KVKK retention timer`), visitor ID registration, contractor work-permit check (`OPS-05-PTW`), and delivery truck dock dispatch (`WMS-02`). |
| **`SEC-04`** | `Drawer / Mode` | **Physical Master-Key Custody & Staff Badge Access Audit** | Keywatcher / SALTO *Space* | Security Shift Sup, Chief Engineer, HR | Web Mode in `SEC-01` | Logs sign-out/return of physical grand-master keys, alerts on overdue keys, and executes instant staff badge revocation on employee exit (`HR-08`). |
| **`SEC-05`** | `Workspace` | **Emergency Building Evacuation & Accessibility Muster Roster** | Standalone safety lists | Security Mgr, Fire Safety Officer, Duty Mgr | Mobile Tablet + Web | 1-click live emergency muster list by Building/Floor showing checked-in guests, **guests requiring mobility/evacuation assistance**, Kids Club custody lists, and on-shift staff. |
| **`SEC-06`** | `Drawer / Mode` | **Guest Safe-Deposit Box Custody Register** | Opera *Safe Deposit* | Receptionist, Duty Mgr, Security Sup | Web Mode in `PMS-01 / SEC-01` | Tracks front-office safe-deposit box assignments, dual-key access logs, and checkout key return verification. |
| **`MED-01`** | `Workspace` | **Resort Infirmary (*Revir*) First-Aid, Doctor Visit & Ambulance Log** | Standalone infirmary logs | Infirmary Nurse, On-Call Doctor, Duty Mgr | Web + Tablet | Logs acute guest/staff first-aid visits, medical consumables, ambulance/hospital referrals, linked safety incidents (`SEC-01`), and doctor-visit folio/insurance billing. |

---

### Department 20: Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations
*Scope: Direct Internet Booking Engine (`IBE`), B2B Agency & PCO Extranets, `İYS`-compliant CRM campaigns, repeat-guest loyalty, gift cards/vouchers, pre-arrival upsell merchandising, and hotel IT infrastructure (`Law No. 5651` hotspot compliance & PBX).*

#### 20.1 Positions & Roles (`6 Positions`)
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Marketing & Brand Communications Manager (`Pazarlama Müdürü`)** | Oversees brand campaigns, seasonal promotions, digital content (`CMS-01`), and agency co-marketing. | `Named Desk Seat` |
| **CRM, Loyalty & Guest Retention Manager** | Manages guest segmentation, repeat-guest tier benefits, `İYS`-compliant email/WhatsApp/SMS campaigns, and gift card programs. | `Named Desk Seat` |
| **Digital Commerce & E-Commerce Specialist** | Optimizes Direct Booking Engine (`WEB-01`) conversion, promo codes, metasearch campaigns, and pre-arrival upsells (`MKT-04`). | `Named Desk Seat` |
| **Public Relations (`PR`) & Corporate Communications Specialist** | Manages press/influencer stays, event publicity, and crisis communications. | `Named Desk Seat` |
| **Property IT Manager (`Bilgi İşlem / IT Müdürü`)** | Manages campus networks, Wi-Fi (`Law No. 5651`), PBX telephony, server/terminal security, and peripheral uptime. | `Named Desk Seat` |
| **IT Support & Pos/Terminal Technician (`IT Destek Uzmanı`)** | Troubleshoots front-desk terminals, POS printers, handhelds, key encoders, and guest Wi-Fi issues. | `Named Desk / Mobile Seat` |

#### 20.2 Operational Tools & Utilities
* **Direct Internet Booking Engine (`IBE`, `WEB-01`) & Pre-Arrival Upsell Storefront (`MKT-04`):** Provides a direct web booking funnel with exact **completed-month family child pricing (`PMS-12-AGE`)**, Lock-Off suite selection, promo codes, `3D Secure` multi-bank installment payment, and automated pre-arrival upsell offers (`room upgrades, early check-in, airport transfers, private family baths, VIP cabanas`).
* **B2B Tour Operator Extranet (`WEB-02`) & PCO Group Rooming Portal (`WEB-03`):** Self-service web portals allowing partner agencies and congress organizers to enter bookings, upload rooming lists, and view live allotment/SPO status without emailing spreadsheets.
* **Law No. `5651` Guest Wi-Fi Captive Portal & Check-In Authentication Hook:** Provides real-time `PMS-01` Room / Passport / Day-Pass authentication webhooks into the property's existing Law No. `5651` hotspot log appliance so checked-in guests and owners authenticate seamlessly while statutory cryptographic log signing remains with the dedicated firewall/hotspot provider.

#### 20.3 Screens, Drawers & Report Packs
| Screen ID | UI Surface | Panoptesh Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Operational Rules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`WEB-01`** | `Workspace` | **Direct Internet Booking Engine (`IBE`) & Corporate Booking Portal** | SynXis / HotelRunner / ElektraWeb *Online Rezervasyon* | Direct Guests, Corporate Bookers, E-Com Spec | Responsive Web Storefront | Family completed-month child age calculator, Lock-Off & package comparison, promo/corporate rate code unlock, add-on cart (`Spa, Transfers`), and `3D Secure` bank installment checkout. |
| **`WEB-02`** | `Drawer / Mode` | **B2B Tour Operator & Travel Agency Extranet Portal (`= SLS-03`)** | Sejour / Paximum B2B Portal | Partner Travel Agents, B2B Mgr | Partner Web Portal | Lets contracted agencies book against their allotment (`PMS-14B`), view active `SPO` & Stop-Sale notices (`PMS-14-SPO`), and download reconciled proforma statements (`FIN-12A`). |
| **`WEB-03`** | `Drawer / Mode` | **PCO Congress & Wedding Organizer Rooming-List Portal** | Passkey / Opera *Group Web* | PCO Organizers, MICE Sales Mgr | Partner Web Portal | Self-service portal for event organizers to upload/edit group rooming lists (`feeding PMS-08`), track block pickup, and review `BEO` event schedules (`PMS-13B`). |
| **`MKT-01`** | `Workspace` | **Guest & Owner Segmentation & `İYS`-Compliant Campaign Studio** | Revinate *Marketing* / Salesforce | CRM Mgr, Marketing Mgr | Web Full-Canvas | Builds audience segments (`by stay history, child ages, thermal/spa interest, Devremülk ownership`), verifies Turkish **`İYS` (İleti Yönetim Sistemi)** opt-in consent, and sends WhatsApp/Email/SMS campaigns with direct attribution tracking. |
| **`MKT-02`** | `Workspace` | **Repeat-Guest Loyalty, Tier Recognition & Benefits Engine** | Zinrelo / Opera *Loyalty* | CRM Mgr, GRM, Receptionist | Web Full-Canvas | Configures transient repeat-guest tiers (`Silver, Gold, Platinum` — separate from deeded `ClubPoints`), automatic recognition perks (`late checkout, room upgrade, spa credit`), and point redemption rules. |
| **`MKT-03`** | `Workspace` | **Gift Card, Spa/Dining Voucher & Stored-Value Ledger** | Givex / Book4Time *Gift Cards* | Marketing Mgr, Spa/F&B Reception, Finance | Web Full-Canvas | Issues digital/physical gift cards and experience vouchers (`Spa Day, Romantic Dinner, Weekend Stay`), tracks expiration & liability balances, and syncs redemptions to `Logo / Mikro`. |
| **`MKT-04`** | `Workspace` | **Pre-Arrival Upsell & Ancillary Merchandising Engine (`+ APP-07`)** | Oaky / Nor1 / Canary *Upsells* | E-Com Spec, Revenue Dir, FOM | Web Admin + Guest Web (`APP-07`) | Automatically sends pre-arrival (`T-7d / T-2d`) personalized offers for paid room upgrades, early check-in, airport transfers (`GX-11`), Private Family Baths (`SPA-05`), and VIP Cabanas (`GX-06`). |

---

## 4. Master Summary Count of the Panoptesh Step 1 Inventory

All counts below are 100% reconciled against the tables in Section 3:

| Metric | Total Count in Master Catalog | Breakdown |
| :--- | :--- | :--- |
| **Operational, Resort & Enterprise Departments** | **20 Departments** | `Depts 01–10` (Core Hotel, F&B, Culinary, HK & Engineering) • `Depts 11–13` (Thermal Spa, *Aile Banyoları*, Medical/FTR & Recreation/Kids) • `Dept 14` (Procurement, `WMS` & Cost Control) • `Dept 15` (Deeded Timeshare / *Devremülk* & `634 KMK` HOA) • `Depts 16–17` (Operational Finance / `Logo` Bridge & Workforce / *Puantaj* / *Lojman*) • `Dept 18` (Guest & Owner Digital Channels) • `Dept 19` (Security, Gate & *Revir*) • `Dept 20` (Marketing, Direct Commerce & Property IT) |
| **Distinct Staff & Management Positions** | **157 Staff Positions** + **8 External Personas** | `Dept 01: 11` • `Dept 02: 4` • `Dept 03: 6` • `Dept 04: 10` • `Dept 05: 9` • `Dept 06: 9` • `Dept 07: 10` • `Dept 08: 10` • `Dept 09: 11` • `Dept 10: 11` • `Dept 11: 9` • `Dept 12: 5` • `Dept 13: 9` • `Dept 14: 6` • `Dept 15: 9` • `Dept 16: 8` • `Dept 17: 8` • `Dept 19: 6` • `Dept 20: 6` (`+ 8 External/Self-Service Personas in Dept 18`) |
| **Total Cataloged UI Surfaces (`Workspaces + Drawers/Modes`)** | **192 Cataloged Screen Entries** | **`129 Primary Workspaces`** + **`63 Contextual Drawers / Modes`** + **`32 Departmental Report Families (~200 standard reports in EXEC-08)`** (`Dept 01: 19` • `Dept 02: 10` • `Dept 03: 6` • `Dept 04: 10` • `Dept 05: 13` • `Dept 06: 8` • `Dept 07: 7` • `Dept 08: 8` • `Dept 09: 9` • `Dept 10: 7` • `Dept 11: 11` • `Dept 12: 4` • `Dept 13: 8` • `Dept 14: 11` • `Dept 15: 14` • `Dept 16: 12` • `Dept 17: 12` • `Dept 18: 9` • `Dept 19: 7` • `Dept 20: 7`, with `TS-09` cross-referenced between Depts 08 & 15) |

---

### 4.1 Catalog of the 32 Departmental Report Families (`EXEC-08` Operational Report Center)

To guarantee complete day-one reporting parity with `ElektraWeb` and global enterprise PMS suites, `EXEC-08` organizes ~200 standard printable, PDF/Excel-exportable, and email-schedulable reports across **32 Departmental Report Families** (including **Offline Downtime Report Packs** auto-cached every 15 minutes at Tier-0 stations):

| # | Report Family Code | Report Family Name | Primary Department | Core Included Standard Reports |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `RPT-EXEC-FLASH` | **Daily Manager Flash & History/Forecast** | Dept 01 (Executive) | Manager Morning Flash (*Yönetim Özeti*), 30-Day History & 90-Day Forecast, Segment/Channel Mix, Comp & House-Use Summary |
| **02** | `RPT-EXEC-AUDIT` | **Overrides, Policy Toggles & Security Audit** | Dept 01 (Governance) | Manual Rate Override Log, Policy Toggle Exception Queue, Rebate/Void/Comp Audit, Statutory Compliance Guard Change Log |
| **03** | `RPT-RMS-PACE` | **Pickup, Pace, `STLY` & Channel Production** | Dept 02 (`RMS`) | Daily Pickup vs. `STLY`, OTB Pace by Market Segment, OTA vs. Direct Net Contribution, Lock-Off Utilization & Split Yield |
| **04** | `RPT-RMS-PKG` | **Package Allowance, Breakage & Tax Split** | Dept 02 (`RMS`) | Package Departmental Split (`Rooms / F&B / Spa`), Daily vs. Stay Rollover Breakage, Completed-Month Child Bracket Distribution |
| **05** | `RPT-CRS-CRO` | **Call Center (`CRO`) Conversion & Deposit Aging** | Dept 03 (`CRS / CRO`) | Agent Quote-to-Close Conversion, `3DS Pay-by-Link` Pending/Expired Queue, Pre-Arrival Deposit Due List, Waitlist & Cancellation Log |
| **06** | `RPT-CRS-TO` | **Tour Operator Voucher & *Fiyat Kontrol* Exceptions** | Dept 03 (`CRS / TO`) | Agency Voucher vs. Contract Price-Check (*Fiyat Kontrol*) Discrepancy Report, Unconfirmed XML Queue, Post-Cutoff Name-Swap Alert |
| **07** | `RPT-SLS-B2B` | **Tour Operator Production, Allotment & `EB` Burn-Down** | Dept 04 (Sales) | Tour Operator Room-Night & Revenue Ranking, Allotment Utilization & Auto-Release Log, `EB` Advance Cash Burn-Down Statement |
| **08** | `RPT-SLS-MICE` | **Group Rooming, Free-Pax (`20+1`) & Banquet `BEO`** | Dept 04 (MICE) | Group Pickup & Master Folio Summary, Driver/Guide & `20+1` Free-Pax Audit, Daily/Weekly `BEO` Distribution Pack, Guaranteed vs. Actual Covers |
| **09** | `RPT-FO-ARRDEP` | **Arrivals, Departures, In-House & `KBS` Police/Jandarma** | Dept 05 (Front Office) | Expected Arrivals/Departures, VIP & Owner Arrival Manifest, In-House Guest Ledger, Day-Use (*Günübirlik*) List, `KBS` Transmission & Mismatch Log *(Offline Cached)* |
| **10** | `RPT-FO-CASH` | **Cashier Shift Closure, `TCMB` FX & High-Balance** | Dept 05 (Cashiering) | Cashier Shift Closure & Blind Drop Slip, Foreign Exchange (`TCMB`) Purchase Bordro, High-Balance / Credit-Limit Alert, Pre-Paid Wristband Liability *(Offline Cached)* |
| **11** | `RPT-FO-NA` | **Night Audit Trial Balance & Morning Income Audit** | Dept 05 (Night Audit) | Night Audit Trial Balance, Room Rate Variance Report, No-Show & Late-Checkout Report, Morning Income Audit Sign-Off Pack |
| **12** | `RPT-CRM-GUEST` | **VIP, Allergy, Repeat Guest & Service Recovery SLA** | Dept 06 (`CRM` / Guest Rel.) | Daily Severe Allergy & Special Diet Roster *(Offline Cached)*, VIP/Honeymoon/Birthday Amenity Sheet, Complaint & SLA Recovery Log, Do-Not-Rent Blacklist Audit |
| **13** | `RPT-OPS-BELL` | **Bell Luggage Custody, Valet & Airport Transfer Manifest** | Dept 06 (Bell / Transport) | Held Luggage & Turnover Delivery Log, Valet Key-Safe Inventory, Daily Airport Transfer & Flight-Delay Driver Manifest |
| **14** | `RPT-HK-DISPATCH` | **Housekeeping Status, Effort Credits & `SLEEP/SKIP`** | Dept 07 (Housekeeping) | Section Attendant Worksheet, Effort-Credit Productivity Report, Front-Office vs. HK `SLEEP/SKIP` Discrepancy Report, Minibar Consumption Log |
| **15** | `RPT-HK-DEMIRBAS` | **Residence *Demirbaş*, Laundry Par & Loan Items** | Dept 07 (HK / Laundry) | Checkout *Demirbaş* Missing/Damage Report, Industrial Laundry Batch & Linen Loss Ratio, Unreturned Guest Loan-Item List |
| **16** | `RPT-ENG-CMMS` | **`CMMS` Work Orders, `OOO/OOS` Impact & Preventive Maint.** | Dept 08 (Engineering) | Open/Overdue Work Orders, `OOO/OOS` Room Revenue Impact Report, Statutory Elevator/Boiler/Fire PM Compliance Log |
| **17** | `RPT-ENG-UTIL` | **Energy/Water per Occupied Room, Sub-Meters & Legionella** | Dept 08 (Utilities) | Daily Electricity/Water/Geothermal `POR` Report, Apartment & Tenant Sub-Meter Billing Sheet (`TS-09`), Statutory Legionella & Pool Water Log |
| **18** | `RPT-FNB-POS` | **Outlet `Z-Report`, Sales Mix & Payment Reconciliation** | Dept 09 (`F&B` POS) | Outlet Daily `Z-Report` Summary, PLU Sales Mix & Menu Popularity, Waiter Tip & Shift Banking Report, Meal-Plan Allowance vs. Upsell Revenue |
| **19** | `RPT-FNB-COMP` | **Voids, Officer Checks (*İç Tüketim*) & `AI` Cost-per-Guest** | Dept 09 (`F&B` Control) | Pre-Fire vs. Post-Fire Void & Waste Report, **Internal Departmental Consumption (*İç Tüketim / Müdüriyet & OPC Satış İkram*) Chargeback Report**, All-Inclusive Cost per Guest |
| **20** | `RPT-CUL-KITCHEN` | **Kitchen Prep Forecast, Butchery Yield & `HACCP`** | Dept 10 (Culinary) | Tomorrow's Forecasted Prep & Pull Sheet, Buffet Leftover/Waste Weight Log, Butchery Carcass Yield & Cost Allocation Report, `72h` *Şahit Numune* & Cold-Room Log |
| **21** | `RPT-SPA-OPS` | **Spa Utilization, *Aile Banyoları* Turns & Commissions** | Dept 11 (Thermal & Spa) | Cabin & Therapist Utilization %, Private Family Bath (*Aile Banyoları*) Turnaround & Revenue Report, Therapist Treatment & Retail Commission Statement |
| **22** | `RPT-MED-CLINIC` | **FTR Cure Completion & Health Tourism `KDV` Dossiers** | Dept 12 (Medical / FTR) | In-House Cure Session Completion Tracker, International Health Tourism `KDV` Exemption Audit Dossier, Foreign Insurance `GOP` Aging |
| **23** | `RPT-REC-KIDS` | **Kids Club Custody, Waivers, Rentals & Excursions** | Dept 13 (Recreation) | Kids Club Active Custody & Allergy Roster *(Offline Cached)*, Signed Activity Waiver Register, Unreturned Rental Gear Alert, Excursion Bus & *Kumanya* Manifest |
| **24** | `RPT-WMS-PROC` | **Open Purchase Orders, Blind Receiving & 3-Way Match** | Dept 14 (`WMS` / Purchasing) | Requisition-to-PO Status, Supplier Price Variance & Bid Comparison, Blind Receiving vs. PO Discrepancy Log, 3-Way Match Exception Queue |
| **25** | `RPT-WMS-AVT` | **Multi-Depot Stock Valuation, `FEFO` Expiry & Monthly `AvT`** | Dept 14 (Cost Control) | Depot Stock Balance & `FEFO` Near-Expiry (`SKT`) Alert, Monthly Actual vs. Theoretical (`AvT`) Food & Beverage Cost Variance, Staff Meal Cost Report, `150/740` GL Summary for `Logo` |
| **26** | `RPT-TS-SALES` | **Timeshare (*Devremülk*) Tour Funnel, Cooling-Off & *Senet* Vault** | Dept 15 (*Devremülk* Sales) | OPC Lead-to-Tour & Rep Rotation (*Çark*) Conversion, Active 14-Day Cooling-Off (*Cayma*) Queue, *Nama Yazılı Senet* Custody (`Safe vs. Bank`) & Maturity Aging |
| **27** | `RPT-TS-HOA` | ***Dönem Takvimi*, Rental Pool, *Aidat Mahsup* & `634 KMK` HOA** | Dept 15 (Owner & HOA) | Annual Period Calendar (*Dönem Takvimi*) & Maintenance Week Occupancy, Owner Guest Authorization (*Misafir Kullandırım*) Log, Rental Pool Payout & *Aidat Mahsup* Statement, *KMK Aidat* Arrears & Assembly Quorum Tally |
| **28** | `RPT-FIN-USALI` | **USALI 12th Ed. Departmental P&Ls & `Logo / Mikro` Sync** | Dept 16 (Finance) | USALI 12th Ed. Summary P&L & Schedules `1–16`, `Logo / Mikro` Voucher Push & Reverse Overhead/Payroll Pull Reconciliation, Month-End Straddle Accrual Worksheet |
| **29** | `RPT-FIN-AR` | **City Ledger (`AR`) Aging, *Acenta Mutabakat* & *Kur Farkı*** | Dept 16 (`AR` / Treasury) | City Ledger Aging (`30/60/90+`), Tour Operator Statement Reconciliation (*Acenta Mutabakat*), Batch Agency Invoice Register, FX Difference (*Kur Farkı*) Calculation Sheet, Bank POS *Valör* Calendar |
| **30** | `RPT-HR-PUANTAJ` | **Attendance (*Puantaj*), *Denkleştirme*, Advances & `Logo Bordro`** | Dept 17 (`HR` & Payroll) | Daily PDKS Attendance & Overtime Exceptions, Tourism 4–6 Month *Denkleştirme* Balance Sheet, Mid-Month Salary Advance (*Avans*) & Tip/Commission Export Summary (`Gross vs. Net-to-Gross`), USALI Schedule 15 `FTE` Report |
| **31** | `RPT-SEC-SAFETY` | **Emergency Muster Roster, Gate Logs & Infirmary (*Revir*)** | Dept 19 (Security & Safety) | Building-by-Building Emergency Evacuation & Accessibility Muster List *(Offline Cached)*, Gate Vehicle/Visitor/Contractor Log, Security Incident & Infirmary (*Revir*) Register |
| **32** | `RPT-MKT-COMM` | **Direct `IBE` Funnel, `İYS` Campaigns, Loyalty & Gift Cards** | Dept 20 (Marketing & IT) | Direct Booking (`WEB-01`) Conversion & Pre-Arrival Upsell Revenue, `İYS` Campaign Attribution, Repeat-Guest Loyalty Tier Roster, Gift Card / Stored-Value Liability Ledger |
