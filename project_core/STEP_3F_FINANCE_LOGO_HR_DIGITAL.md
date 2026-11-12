# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3F: Detailed Functional, Workflow & Screen Specification — Executive Governance, Operational Finance (`Logo REST API` Bridge), Workforce / *Puantaj*, Guest & Owner Digital Channels & Direct Commerce (`Depts 01, 16, 17, 18 & 20`)

> **Scope of Step 3F (`59 Cataloged Screens across 5 Enterprise, Financial, Workforce & Digital Departments`):**
> * **Department 01:** Executive Management, Platform Administration & Governance (`19 Screens: 17 Workspaces + 2 Drawers/Modes`)
> * **Department 16:** Operational Finance, City Ledger (`AR`), Cost Allocation & `Logo REST API` Accounting Bridge (`12 Screens: 8 Workspaces + 4 Drawers/Modes`)
> * **Department 17:** Human Resources (`HR`), Workforce Planning, Timekeeping (*Puantaj*) & Staff Housing (*Lojman*) (`12 Screens: 7 Workspaces + 5 Drawers/Modes`)
> * **Department 18:** Guest, Member & Property Owner Self-Service Digital Channels (`9 Screens: 7 Workspaces + 2 Drawers/Modes`)
> * **Department 20:** Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations (`7 Screens: 5 Workspaces + 2 Drawers/Modes`)

---

## 1. Cross-Cluster Architectural Rules (`Logo REST API`, Multi-VKN & Cutover Physics)

### 1.1 The 5 Ironclad `Panoptesh <-> Logo REST API` 2-Way Integration Laws
Because statutory Turkish tax accounting (`Tekdüzen Hesap Planı / Resmi Muhasebe`, `e-Defter`, official bank statement reconciliation, monthly tax declarations) and official statutory payroll remain in **`Logo`** indefinitely, `FIN-01`, `FIN-02`, `FIN-05`, `FIN-12A`, `WMS-03/08`, and `HR-03A` communicate with `Logo` automatically over the **2-Way `Logo REST API`** (`zero manual XML/Excel file shuffling`) under five strict invariants:
1. **Idempotent Operational Voucher Push + 2-Way `Logo` Bank-Wire, Overhead & Advance-Ceiling Pull:**
   * Every outbound Panoptesh accounting voucher (`Mahsup Fişi`), invoice, or `Cari` mutation carries a deterministic **`panoptesh_ext_ref_uid`** idempotency key (`using Query-Before-Retry if an HTTP timeout occurs so network retries never create duplicate vouchers in Logo`).
   * Before pushing any adjustment voucher, `FIN-01` queries `Logo`'s **`e-Defter` Closed-Period Lock Timestamp (`e_defter_locked_until_date`)**; if the original transaction date falls inside a locked `e-Defter` month, Panoptesh automatically posts the adjustment into the earliest open accounting period as a statutory Prior-Period Adjustment Voucher.
   * **2-Way Pull from `Logo REST API`:** Because `Logo` owns official bank accounts (`102 Bankalar`) and bank statement (`MT940 / CAMT.053`) reconciliation, Panoptesh **pulls verified incoming bank wire collections (`Cari Banka Havale / EFT Tahsilatları`) directly from `Logo REST API`** into `FIN-05` (City Ledger), `PMS-02-DEP` (Reservation Deposits), `TS-05` (*Senet* Early Wire Recall), and `TS-08B` (HOA *Aidat*), alongside summarized `Logo`-only overhead expenses, monthly `Bordro Tahakkuk` departmental payroll totals, and employee `max_advance_limit_try` ceilings (`for HR-03A`).
2. **Single E-Document Issuer (`ETTN` Lock & Gapless 3-Character Fiscal Series Partitioning):**
   * Operational sales documents (`e-Fatura, e-Arşiv, e-Adisyon, e-İrsaliye`) issued by Panoptesh at Front Desk (`PMS-06`), POS (`FNB-01`), or City Ledger (`FIN-05`) are formalized once with GİB/Special Integrator using **dedicated 3-character GİB fiscal series prefixes per channel and VKN** (`e.g., EFO2026... for Facility Edge Front Desk, WEB2026... for Online Direct IBE, LGO2026... reserved exclusively for Logo-issued back-office invoices`) so series numbers never collide.
   * Every formalized document is pushed to `Logo REST API` carrying its locked 36-character **`GİB ETTN UUID`** and `ALREADY_SENT_TO_GIB = TRUE` flag so `Logo` posts the accounting voucher without ever re-transmitting a duplicate invoice to GİB.
3. **Clean `Cari` Master Boundary:**
   * Transient B2C hotel guests and Day-Pass visitors never bloat `Logo` with hundreds of thousands of one-time `120` cards; they map to consolidated *Muhtelif Müşteriler* accounts (`by currency/segment`).
   * `1:1 Cari` master cards are synchronized via `Logo REST API` strictly for **B2B Tour Operators/Agencies, Global OTAs, Corporate Accounts, Approved Suppliers, Commercial Retail Tenants, and Deeded *Devremülk* Owners**.
4. **Multi-VKN Inter-Company Clearing (`136 <-> 336`) & `1 Folio Window = 1 Seller VKN`:**
   * Every folio window in `PMS-05` is strictly bound to a single `seller_vkn_id`. When a guest staying in `VKN-1 (Hotel OpCo)` charges a treatment or purchase at `VKN-2 (Medical Clinic, HOA Entity, or Independent Shop)` to their room, `FIN-02` issues the fiscal document under `VKN-2` and automatically generates balanced inter-company receivable/payable clearing vouchers (`136 Diğer Çeşitli Alacaklar <-> 336 Diğer Çeşitli Borçlar`) across both `Logo` company databases.
5. **Payroll Bridge with Tourism *Denkleştirme* & Earning-Code-Only (`GROSS vs. NET_TO_GROSS`) Export:**
   * `HR-03A` pushes validated monthly *Puantaj* hours, **Tourism 4–6 Month Working-Time Balancing (*Denkleştirme*)** ledgers, **Mid-Month Salary Advances (*Maaş Avansı*)**, and consolidated tips/commissions (`HR-07`, exported as `Employee TCKN + Earning Code + Amount + GROSS | NET_TO_GROSS flag`) into `Logo Bordro` via API, leaving progressive income-tax bracket and `SGK` ceiling calculations strictly to `Logo Bordro`.

---

## 2. Department 01: Executive Management, Platform Admin & Governance (`19 Screens`)

### `EXEC-01A` — Executive Morning Flash & Daily Comparison Dashboard (`Workspace`)
* **Purpose & Users:** Mobile-first and web morning briefing for the GM, Board Members, Resident Manager, and CFO (`auto-dispatched at 07:00 via Email/WhatsApp PDF`).
* **Key Metrics:** Yesterday Actual vs. Budget vs. `STLY`, Month-to-Date (`MTD`), and Year-to-Date (`YTD`) across `Occupancy %`, `ADR`, `RevPAR`, `TRevPAR (Rooms + F&B + Thermal Spa + Aile Banyoları + Recreation + Devremülk)`, `GOPPAR`, Cash Collected vs. AR Billed, and 14-day forward pickup.

### `EXEC-01B` — Live Campus Command Wall & Bottleneck Radar (`Workspace`)
* **Purpose:** Real-time operational radar for the GM, Resident Manager, Rooms Division Director, and EAM.
* **Key Panels:** Live weekend turnover wave progress (`PMS-07`), restaurant/buffet cover flow (`FNB-10`), Private Family Bath (*Aile Banyoları*) utilization & wait time (`SPA-05`), Main Gate arrival queue (`SEC-03`), active P1 engineering/guest-recovery SLAs (`OPS-05 / GX-01`), and Facility Edge Server / WAN connectivity health.

### `EXEC-02` — USALI Business Intelligence Studio & AI Query Copilot (`Workspace`)
* **Purpose:** Cross-module drag-and-drop pivot builder and read-only natural-language analytics copilot.
* **Key Functions:** Allows executives to slice revenue, costs, and margins across `Hotel + Devremülk + Spa + F&B + WMS` with 1-click drill-down to the underlying folio or voucher, while the AI Copilot translates natural-language questions into guardrailed read-only queries against the semantic layer.

### `EXEC-03` — Maker-Checker Governance & Approval Inbox (`Workspace`)
* **Purpose:** Mobile and web dual-control approval queue for high-risk mutations (`rebates above threshold, manual rate overrides below floor, B2B contract sign-off, sole-source POs, post-cutoff name swaps`).
* **Key Functions:** Displays side-by-side `Before vs. After` JSON field diffs, initiator reason code, financial impact, and 2FA `Approve / Reject` buttons (`respecting EXEC-13 overnight Night Manager delegation`).

### `EXEC-04A` — Tenant Seat, Shift-Terminal & Subscription Console (`Workspace`)
* **Purpose:** Manages Named Desk User Seats vs. Shared Shift Terminals (`Reception, POS, KDS, Gate`), rapid PIN / MIFARE staff badge terminal switching, and active module subscriptions.

### `EXEC-04B` — Composable Sub-Facility Studio (`Workspace`)
* **Purpose:** 6-step visual wizard allowing Platform Admins to configure any new resort venue (`e.g., adding a new Forest Archery Range, Ice Rink, Bowling Alley, or Detox Clinic`) without custom code by attaching modular capabilities: `1. Profit Center & VKN` $\rightarrow$ `2. Bookable Resource (2D/5D)` $\rightarrow$ `3. POS Catalog` $\rightarrow$ `4. Turnstile/Wristband Access Rule` $\rightarrow$ `5. Housekeeping/CMMS Checklist` $\rightarrow$ `6. Optional Telemetry`.

### `EXEC-04C` — Admin Policy Toggles & Statutory Parameter Registry (`Workspace`)
* **Purpose:** Central governance console implementing **Engine 7 (Two-Tier Policy Toggles)** plus effective-dated tax/financial parameters.
* **UI Layout (`3 Strictly Separated Tabs`):**
  1. **`Tab 1 — Operational Policy Toggles (Admin Configurable)`:**
     * Per-rule selector (`STRICT_BLOCK` | `SUPERVISOR_PIN_OVERRIDE` | `WARNING_WITH_AUDIT_TASK` | `DISABLED`) for:
       * Check-In Child-Age Discrepancy Gate (`PMS-03`)
       * Tour Operator Post-Cutoff Anti-Name-Swap Guard (`PMS-14A`)
       * Guest Do-Not-Rent / Blacklist Behavior (`PMS-09`)
       * POS Severe Allergy Order Lock (`FNB-01`)
       * Blind Receiving Dock Quantity Masking (`WMS-02`)
       * Procurement 3-Quote Requirement (`WMS-01B`)
       * Checkout Residence *Demirbaş* Inspection Gate (`OPS-02 / PMS-03-OUT`)
       * Unreturned Bathrobe (`SPA-07`) & Walk-In *Aile Banyosu* ID Verification (`SPA-05`)
       * Cashier Shift Blind Physical Cash Count (`PMS-06-CLS / FNB-07`)
       * HOA *Aidat* Arrears Prompt at Owner Check-In (`TS-08B / PMS-03`) & **Dual HOA Fiscal Mode Selector (`Mode 1: Non-KDV 634 KMK Aidat Makbuzu` vs. `Mode 2: Commercial Mgmt Co KDV e-Fatura`)**
       * Staff Dormitory (*Lojman*) Day/Night Roommate Clash Guard (`HR-04`)
  2. **`Tab 2 — Protected Statutory Compliance Guards (Super-Admin + Legal 2FA Required)`:**
     * Defaults to strictly active (`LOCKED_ON`) for mandatory Turkish laws: `KBS` arrival/departure reporting (`Law 1774`), `634 KMK Art. 59 >= 15-day` deeded period minimum (`TS-01`), `TKHK Art. 50` 14-day *Devremülk* cooling-off payment lock (`TS-03/04`), `TKHK Art. 4(5)` 1-note-per-installment *Nama Yazılı Senet* & `TKHK Art. 19` default acceleration enforcement (`TS-05`), `Law 4250` Minimarket `22:00–06:00` retail alcohol lock (`FNB-03`), `< 216 completed months` minor activity guardian co-signature (`GX-03`), and `KVKK` PII masking (`EXEC-07`).
  3. **`Tab 3 — Effective-Dated Tax, `TCMB` FX, `e-Adisyon` & Valuation Parameters`:**
     * Effective-dated `KDV` rates (`10%, 20%, 0%`) and official numeric GİB exemption codes (`e.g., Code 325 for KDVK 13/l Health Tourism`), effective-dated **`Konaklama Vergisi` (`1%` until `31 Dec 2026` per Presidential Decision 11263; `2%` effective `1 Jan 2027`)**, `TGA Turizm Payı`, `KMK Art. 20` simple monthly delay compensation rate (`5%/mo`), per-outlet `e-Adisyon` obligation toggle, inventory cost valuation method (`Moving Weighted Average Cost vs. FIFO` matching `Logo`), `WMS-01B` monthly cost-of-capital discount rate, and `TCMB` automatic daily `15:30` FX pull rules.

### `EXEC-05` — Immutable Audit Trail & Override Explorer (`Workspace`)
* **Purpose:** Append-only forensic log of every create, update, void, rebate, policy toggle change, and supervisor PIN override across all 20 departments.
* **Crypto-Shredding Envelope Encryption (`KVKK` Compliant Immutability):** Personal PII fields inside `EXEC-05` audit entries are encrypted with a **per-subject envelope key (`subject_pii_key_id`)** while the tamper-evident hash chain signs the ciphertext; when a `KVKK` right-to-erasure / anonymization request is executed in `EXEC-11`, destroying the subject's envelope key permanently anonymizes their PII across all historical audit logs without ever mutating or breaking the cryptographic audit hash chain.

### `EXEC-06A` — Integration Hub (`Logo REST API`, E-Documents, `KBS`, OTAs) (`Workspace`)
* **Purpose:** Real-time health monitor, dead-letter retry queue, and payload inspector for 2-way `Logo REST API`, Special Integrators (`e-Fatura / e-Arşiv / e-Adisyon / e-İrsaliye`), `EGM Polis / Jandarma KBS`, `PMS-11` Native Channel Manager connectors, and Virtual POS gateways.

### `EXEC-06B` — Peripheral & Hardware Adapter Monitor (`Drawer / Mode in EXEC-06A`)
* **Purpose:** Monitors local LAN/USB peripherals connected via the Active/Passive Facility Edge Server (`Narven Kale Kilit Smart Hotel Lock & Card Encoders [plus VingCard/Salto/Dormakaba adapters], MIFARE DESFire Wristband Encoders, Passport/TCKK Scanners, GMP-3 TCP/IP YN ÖKC EFT-POS Terminals, ESC/POS Printers, Turnstiles, ANPR Cameras, and M-Bus Utility Sub-Meters`).

### `EXEC-07` — RBAC Role, Field-Masking & Auditor Access Designer (`Workspace`)
* **Purpose:** Configures role permissions across all 157 staff positions, field-level PII masking (`TCKN, phone, clinical notes, VIP folios`), VKN/outlet scoping, and the **Time-Boxed Read-Only Sworn CPA (`YMM`) / Independent Auditor Role**.

### `EXEC-08` — Operational Report Center, Scheduler & Offline Downtime Pack (`Workspace`)
* **Purpose:** Central reporting hub housing the **32 Departmental Report Families (~200 standard reports listed in Step 1 Section 4.1)** with saved filter presets, PDF/Excel/CSV export, automated morning email/WhatsApp scheduling, and **15-Minute Auto-Cached Offline Downtime Report Packs** stored locally on the Facility Edge Server.

### `EXEC-09` — Multi-Language Document, Reg-Card & Messaging Template Studio (`Workspace`)
* **Purpose:** Visual WYSIWYG template designer for Registration Cards, Folios, `e-Fatura / e-Arşiv` layouts, *Devremülk* Pre-Information & Contracts (`TS-03`), Activity Waivers (`GX-03`), `BEO` sheets (`PMS-13B`), and WhatsApp/SMS/Email notifications across `TR, EN, DE, RU, and AR (RTL)`.

### `EXEC-10` — Legacy Data Import, Alpha Shadow-Replay & Beta Cutover Studio (`Workspace`)
* **Purpose:** Orchestrates the risk-free transition from `ElektraWeb` to Panoptesh at **Narven** (and future hotel clients).
* **3-Phase Cutover Engine:**
  1. **`Phase 1 — Master Crosswalk & Historical Import`:** Imports `ElektraWeb` room/category codes, rate plans, B2B Tour Operator contracts, Golden Guest & *Devremülk* Owner profiles, future OTB reservations, open City Ledger (`AR`) invoices, and warehouse stock lots; maps GL accounts to `Logo REST API`.
  2. **`Phase 2 — Alpha Shadow-Replay Parity Verifier`:** Replays historical/daily `ElektraWeb` reservations, TO vouchers (`Fiyat Kontrol`), package splits, and Night Audit runs inside Panoptesh, outputting an automated **Penny-by-Penny Parity Diff Report** until discrepancy $= 0.00$.
  3. **`Phase 3 — Overnight Beta Cutover & Mid-Stay (IN-HOUSE) Folio Transfer`:**
     * On Beta Cutover Night (`immediately after the final ElektraWeb Night Audit`), ingests all currently checked-in **`IN-HOUSE` Reservations**:
     * Transfers accumulated pre-cutover folio charges as a verified `Brought-Forward Opening Balance Line` per window (`preserving prior ÖKC / deposit references`), adopts active `KBS` arrival states (`so checkout on Day+2 sends a valid KBS departure notice without re-sending arrival`), and reconciles the **Cutover Trial Balance (`ElektraWeb Closing Guest + City + Deposit Ledger == Panoptesh Opening Ledger`)**.

### `EXEC-11` — `KVKK / GDPR` Privacy, `VERBİS`, Crypto-Shredding & Retention Console (`Workspace`)
* **Purpose:** Manages `VERBİS` data-processing inventories, Turkish-region data residency compliance (`KVKK Art. 9`), Data Subject Access / Anonymization Requests (`DSAR`, destroying the subject's `EXEC-05` envelope encryption key to crypto-shred personal PII while preserving immutable statutory tax/KBS records for their `VUK 5-year / TTK 10-year` retention period), and `İYS` consent synchronization.

### `EXEC-12` — Multi-Property Chain Template & Config Inheritance Studio (`Workspace`)
* **Purpose:** Allows resort groups operating multiple properties to publish standardized USALI/GL mappings, master codes, and SOP templates with controlled property-level overrides.

### `EXEC-13` — Alert Routing, SLA Escalation & Night Delegation Matrix (`Drawer / Mode in EXEC-03 & EXEC-07`)
* **Purpose:** Configures P1/P2 operational alert escalation trees and automatic **Overnight Maker-Checker Authority Delegation (`23:00–07:00`)** to the on-duty Night Manager.

### `EXEC-14` — Master Code & Reason-Code Tables Studio (`Workspace`)
* **Purpose:** Central dictionary for Market Segments, Source Codes, Transaction (`Trx`) Codes, Payment Methods, and mandatory **Reason Codes** (`Void, Rebate, Comp Upgrade, Room Move, OOO, Blacklist, Price Override`).

### `OPS-00` — Cross-Department Digital Shift Logbook (*Nöbet Defteri*) (`Workspace`)
* **Purpose:** Structured shift-handover log linking notes directly to `Room #`, `Guest Profile (PMS-09)`, `VIP Arrival`, or `Incident (SEC-01)` with mandatory **`[Read & Acknowledged]`** sign-off by incoming shift leaders.

---

## 3. Department 16: Operational Finance, City Ledger (`AR`) & `Logo REST API` Bridge (`12 Screens`)

### `FIN-01` — USALI 12th Ed. Departmental P&L, `TCMB` FX & `Logo REST API` Sync Hub (`Workspace`)
* **Purpose & Users:** Financial command center for the CFO, Financial Controller, and Chief Accountant.
* **Core Capabilities:**
  1. **Live USALI 12th Revised Edition P&L (`Schedules 1–16 + All-Inclusive Metrics`):**
     * Displays real-time departmental revenue, direct payroll (`from HR-03B + Logo pull`), cost of sales (`from WMS-08`), controllable expenses, and Undistributed Operating Expenses (`A&G, IT, Sales & Marketing, Property Ops & Maintenance, Utilities`) down to **`GOP` and `GOPPAR`**, with 1-click drill-down to source folios/vouchers.
  2. **Daily `TCMB` FX Rate Manager:** Automatically fetches Central Bank (`TCMB`) daily exchange rates at `15:30` (`applying the prior business day's 15:30 TCMB buying rate for current-day statutory invoicing`), maintains historical FX tables for *Kur Farkı* calculations, and pushes approved daily rates to `PMS-06`.
  3. **Automated 2-Way `Logo REST API` Sync Monitor:**
     * **Outbound Push Queue (`Idempotent via panoptesh_ext_ref_uid & e-Defter Lock Verified`):** Daily Night Audit revenue/collection vouchers (`post PMS-10-IA sign-off`), **Month-End Straddle-Stay Revenue Accruals** (`accruing earned nights up to Month-End 23:59:59 with automatic Day-1 Ters Kayıt reversal`), and `150/740` stock summary vouchers.
     * **Inbound 2-Way Pull from `Logo REST API`:** Pulls verified **`Cari` Bank Wire Collections (`102 Banka Havale / EFT Tahsilatları`)**, `Logo`-only overhead expenses, monthly `Bordro Tahakkuk` statutory payroll totals per department cost center, and employee `max_advance_limit_try` ceilings.

### `FIN-02` — E-Document (`e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon`) & Multi-VKN Routing Hub (`Workspace`)
* **Purpose:** Central fiscal document router and Special Integrator monitor (`Sovos, Uyumsoft, Logo e-Logo, QNB eFinans, EDM`).
* **Core Capabilities:**
  * **Multi-VKN Routing & Gapless Fiscal Series Matrix:** Maps each resort profit center/outlet to its owning legal entity tax ID (`Hotel OpCo VKN, Devremülk Co VKN, 634 KMK Site Yönetimi / Mgmt Co, Clinic VKN, Commercial Tenant VKN`), enforces distinct 3-character GİB series prefixes (`Edge vs. Cloud vs. Logo Direct`), and automatically generates **`136 <-> 336` Inter-Company Clearing Vouchers** whenever a guest charges another VKN's outlet to a dedicate folio window.
  * **Locked GİB `ETTN` Export to `Logo REST API`:** Every outbound `e-Fatura / e-Arşiv` formalized by Panoptesh is pushed to `Logo REST API` with its locked GİB `ETTN` so `Logo` posts the ledger entry without duplicate GİB transmission.
  * **Inbound Commercial `e-Fatura` 8-Day & `e-İrsaliye Yanıtı` 7-Day Workbench:** Lists incoming vendor/corporate `Ticari e-Fatura` and `e-İrsaliye` documents (`routing supplier invoices to WMS-03 for 3-Way Match, dock delivery notes to WMS-02 for e-İrsaliye Yanıtı, and buyer return e-İade invoices to PMS-05-HIST`), with countdown alerts before the statutory GİB auto-acceptance window expires.

### `FIN-12` — General Cashier (*Ana Kasa*): House Floats, Shift Drop Verification & Bank Deposit (`Workspace`)
* **Purpose:** Daily cash vault and drop reconciliation workbench for the General Cashier (`Ana Kasa Sorumlusu`).
* **Key Functions:** Counts physical cash and foreign currency envelopes dropped into the drop-safe by Front Office (`PMS-06-CLS`) and F&B (`FNB-07`) cashiers, records `Counted Cash vs. Blind-Drop Declared Cash vs. System Expected Cash` (`routing any Cashier Over/Short variance to 197/397`), audits receptionist/waiter house floats (*Avans Kasa*), and generates the daily **Bank Cash Deposit Voucher** pushed to `Logo REST API`.

### `FIN-05` — City Ledger (`AR`) Aging, Batch Agency Billing & *Kur Farkı* Console (`Workspace`)
* **Purpose:** Accounts Receivable (`120 Cari`) management workbench (`2-way synced with Logo REST API`).
* **Core Capabilities:**
  1. **Folio-to-City-Ledger Batch Agency Invoicing (*Toplu Acenta Faturası*) with `VUK 231/5` 7-Day & Month-End Guard:**
     * When Tour Operator or Corporate guests check out (`PMS-03-OUT`) on an accommodation voucher, allows grouping checked-out stays for the same agency into a consolidated **Batch Agency `e-Fatura` (*Toplu Acenta Faturası*)** with an itemized stay/voucher breakdown attachment (`or issuing 1:1 per-voucher e-Faturas`).
     * **Statutory `VUK Art. 231/5` 7-Day & Month-End Guard:** Tracks a live countdown on every unbilled checkout transfer so a batch agency invoice **never exceeds `7 calendar days` from the earliest constituent stay's checkout date and never crosses a calendar month-end (`auto-prompting batch issuance on the last day of the month`)**.
  2. **Clean `Cari` Sync (`B2C Muhtelif vs. 1:1 B2B`):** Syncs 1:1 `Cari` accounts to `Logo REST API` for B2B Agencies, Global OTAs, Corporates, Suppliers, Tenants, and *Devremülk* Owners while posting B2C folios to consolidated *Muhtelif Müşteriler* accounts.
  3. **Inbound `Logo REST API` Bank Wire Pull & Pro-Rata *Kur Farkı* `e-Fatura` Engine (`3065 KDVK Art. 24/c`):**
     * **Pulls verified incoming EUR/USD/GBP/TRY bank wire collections (`Cari Banka Tahsilatları`) directly from `Logo REST API`** (`where Logo matches official bank statements`) and allocates them against open foreign-currency agency/corporate invoices using FIFO or specific voucher allocation.
     * Automatically computes the realized **Turkish Exchange Rate Difference (*Kur Farkı*)** between invoice date $T_{\text{inv}}$ and payment date $T_{\text{pay}}$.
     * **Statutory Underlying-Supply `KDV` Rate Apportionment (`KDVK Art. 24/c`):** Rather than applying a flat 20% VAT, `FIN-05` calculates the internal `KDV` of the *Kur Farkı* invoice using the **exact `KDV` rate(s) of the underlying original invoice (`e.g., 10% for room/food, 20% for alcohol/spa, 0% for KDVK 13/l exempt health tourism, or exact pro-rata tax-bucket weights for mixed invoices`)**, generating the outbound Positive *Kur Farkı* `e-Fatura` or matching the agency's inbound Negative *Kur Farkı* `e-Fatura` before pushing the settlement to `Logo REST API`.

### `FIN-12A` — Tour Operator & Global OTA / `VCC` Reconciliation (*Acenta & OTA Mutabakat*) & `KDV-2` Desk (`Workspace`)
* **Purpose:** Solves the monthly headache of reconciling both **B2B Tour Operator statements** (`ETS, Jolly, Setur, Sejour/Paximum, TUI, Coral, Anex`) and **Global OTA / Bedbank commission & `VCC` statements** (`Booking.com, Expedia, Airbnb, Hotelbeds`) against hotel records.
* **Key Functions:**
  * **Line-by-Line Stay & *Fiyat Kontrol* Matcher:** Imports the Tour Operator's or OTA's monthly statement (`Excel/CSV/XML`), auto-matches line-by-line against `PMS-01` realized stays (`handling modifications, no-shows, early departures, and currency conversions`), applies `PMS-14C` Early Booking (`EB`) advance deductions, and highlights any disputed child-age or `SPO` rows.
  * **Domestic Agency vs. Foreign Non-Resident OTA Commission & `KDV-2` Reverse-Charge Engine:**
    * *Domestic Agency / OTA (`Turkish VKN`):* Matches the agency's incoming commercial commission `e-Fatura` (`+ 20% KDV`) in `FIN-02`.
    * *Foreign Non-Resident OTA (`Booking.com BV, Expedia, Airbnb`):* Automatically computes the statutory **Reverse-Charge VAT (`Sorumlu Sıfatıyla KDV-2 @ 20%`)** (and applicable cross-border withholding flags configured in `EXEC-04C`) on the foreign OTA's commission invoice and pushes the ready-to-file **`KDV-2` Accounting Voucher (`760 Pazarlama Komisyon Gideri + 191 İndirilecek KDV <-> 360.02 Sorumlu Sıfatıyla Ödenecek KDV-2 + 320 OTA Cari`)** directly to `Logo REST API`.

### `FIN-04` — Bank POS *Valör* Settlement Calendar & Chargeback Defense Studio (`Workspace`)
* **Purpose:** Reconciles credit card collections against actual bank account settlements and defends chargebacks.
* **Key Functions:**
  * **Bank POS *Valör* & MDR Commission Calendar:** Tracks every `EFT-POS` and Virtual POS (`3DS Pay-by-Link`) transaction across Turkish bank settlement schedules (`Next-Day + MDR Commission %` vs. `28–40 Day Zero-Commission Valör`), reconciling bank POS settlement batches (`108 Hazır Değerler -> 102 Bankalar`) with `Logo REST API`.
  * **1-Click `KVKK`-Compliant Chargeback Defense Dossier Generator:** When a bank notifies a credit card chargeback, compiles a single timestamped PDF evidence bundle in 5 seconds: **`Verified Optical Passport/TCKK Scan (PMS-03) + Signed Digital Reg Card (PMS-16) + Kale Kilit Room Door Keycard Read Log (PMS-04) + 3DS Cryptogram + Itemized Signed Folio (PMS-05)`** (`strictly excluding Law 1774 law-enforcement KBS transmission receipts from third-party commercial bank bundles`).

### `FIN-13` — Operational `AP` Invoice Queue & `Logo REST API` Export Console (`Drawer / Mode in FIN-01 & WMS-03`)
* **Purpose:** Final review queue for 3-Way Matched supplier invoices (`WMS-03`), utility bills, and subcontractor progress certificates (*Hakediş*), pushing approved AP vouchers directly into `Logo REST API` (`320 Satıcılar`).

### `FIN-15` — Property Petty Cash (*İş Avansı*) & Staff Expense Claim Console (`Drawer / Mode in FIN-12`)
* **Purpose:** Tracks cash advances issued to drivers, buyers, or department heads (`195 İş Avansları`), captures mobile receipt photos (`e-Arşiv / ÖKC Fişi`), and pushes approved expense closure vouchers to `Logo REST API`.

### `FIN-09` — USALI Departmental Budget, Rolling Forecast & `POR / PAR` Studio (`Workspace`)
* **Purpose:** Annual budget builder and rolling 90-day re-forecasting matrix calculating every departmental expense on both a fixed basis and a variable **Per-Occupied-Room (`POR`) / Per-Available-Room (`PAR`)** basis.

### `FIN-16` — Management Contract Fee (`Base / Incentive`) & Owner Reporting Pack (`Drawer / Mode in FIN-01 & FIN-09`)
* **Purpose:** Automates monthly hotel management company fee calculations (`Base Fee = X% of Total Operating Revenue; Incentive Fee = Y% of GOP / AGOP above hurdle`) and FF&E Reserve contributions (`3–4% of TRev`).

### `FIN-17` — Commercial Retail Tenant Leasing (`Models A / B / C`) & Clearing Console (`Workspace`)
* **Purpose:** Manages third-party shops, hair salons, photo studios, markets, and boutiques operating along the resort's retail arcade (*Kapalı Sokaklar / Çarşı*):
  * **`Model A (Independent Tenant VKN + Room-Charge Clearing)`:** Guest taps their hotel wristband at a third-party shop; the shop issues its own fiscal receipt under its own VKN while Panoptesh records the guest folio entry strictly as a non-fiscal financial collection pass-through (`is_non_fiscal_passthrough = TRUE`, `window_purpose = 'TENANT_VKN_PASS_THROUGH'`, `0% KDV` so `Hotel OpCo` never double-taxes revenue) and settles with the tenant (`minus a configured clearing/handling fee %`) via `136 / 336`.
  * **`Model B (Resort VKN Consignment / Concession)`:** Resort rings the sale under the Resort VKN and credits the operator their revenue-share % upon incoming commission invoice.
  * **`Model C (Base Minimum Rent vs. % Turnover Rent + TS-09 Utilities)`:** Bills monthly fixed lease rent (`CPI/TÜFE indexed`), compares against declared/POS turnover % rent, appends `TS-09` electricity/water/heating sub-meter charges (`via utility_sub_meter_reading.lease_id`), and pushes the tenant `e-Fatura` to `Logo REST API`.

### `FIN-03` — Operational Tax & Tourism Levy Summary Worksheet (`Konaklama Vergisi & TGA`) (`Drawer / Mode in FIN-01`)
* **Purpose:** Prepares reconciled monthly operational revenue schedules (`1% vs. 10% vs. 20% vs. 0% Health Tourism KDV`, effective-dated `Konaklama Vergisi [read from statutory_tax_rate_schedule: 1% or 2% per active Resmi Gazete decree]` accommodation base net of diplomatic/student exemptions, and effective-dated **`0.50%` (*binde beş* = `0.005` under Law No. 7183 Art. 6 as amended by Law No. 7491) `TGA Turizm Payı`** net tourism operating revenue base excluding passive non-tourism commercial real-estate lease rents) for the Chief Accountant and Sworn CPA (`YMM`) filing in `Logo`.

---

## 4. Department 17: Human Resources (`HR`), Workforce, *Puantaj* & *Lojman* (`12 Screens`)

### `HR-01` — Demand-Driven Shift Roster & Tourism *Denkleştirme* Guard (`Workspace`)
* **Purpose & Users:** Weekly shift scheduling workbench for Department Heads and the HR Roster Specialist.
* **Core Capabilities:**
  1. **Occupancy & Cover Driven Staffing Bar:** Displays next week's forecasted room departures (`for HK OPS-01`), restaurant covers (`for F&B`), and spa bookings (`for SPA-10`), recommending optimal shift headcount per role.
  2. **Policy-Toggled Turkish Labor Law (`Law No. 4857`) & Tourism *Denkleştirme* Guard:**
     * Rather than flagging a naive `>45h` weekly overtime alert during peak summer/Bayram weeks, `HR-01` natively implements **Turkish Tourism Working-Time Balancing (*Denkleştirme Esası*, `Law No. 4857 Art. 63`)** over a **4-month balancing window** (`or unlocking the 6-month Tourism balancing window strictly when a Collective Bargaining Agreement [Toplu İş Sözleşmesi / TİS_active == TRUE] is configured in EXEC-04C`), tracking each employee's cumulative `+ / -` hour bank so peak weeks are balanced by compensatory rest days (*Serbest Zaman / Denkleştirme İzni*) in shoulder weeks without unnecessary overtime leakage.
     * **Complete Statutory Working-Time Guards:**
       * **`11-Hour` Daily Working Cap (`Law 4857 Art. 63`):** Hard-blocks scheduling any shift $> 11.0$ net working hours on a single day even during *Denkleştirme* weeks.
       * **`270-Hour` Annual Overtime Cap (`Law 4857 Art. 41`):** Tracks cumulative year-to-date overtime hours per employee (`alerting at 220h and hard-blocking at 270h/year`).
       * **Under-18 Intern (`Stajyer`) Protection (`Law 4857 Art. 73 & Law 3308`):** Hard-blocks assigning any employee/intern under 18 years old ($M < 216$ months) to night shifts (`20:00–06:00`), overtime, or $> 7.5\text{h/day}$.
       * Also checks `< 11h daily rest between shifts`, `> 7.5h night shift` (`Tourism written-consent exception toggleable in EXEC-04C`), weekly `24h` uninterrupted rest day (*Hafta Tatili*), mandatory **`SGK İşe Giriş Bildirgesi` verification (`from HR-09`)**, and **Active `İSG` Safety Certificate validity (`from HR-05`)**.

### `HR-02` — Time & Attendance (*PDKS Puantaj*) & Overtime Approval Console (`Workspace`)
* **Purpose:** Daily reconciliation grid comparing scheduled shifts (`HR-01`) against physical turnstile clock-in/out punches (`PDKS`).
* **Key Functions:**
  * **`KVKK`-Compliant MIFARE `DESFire` Badge + PIN Default (`Biometric Opt-In`):** In compliance with Turkish `KVKK` Board decisions on workplace proportionality, the default `PDKS` timekeeping method uses **encrypted Staff MIFARE `DESFire` Badges + PIN / Turnstile Tap**, while biometric fingerprint/face readers are supported strictly as an **optional opt-in adapter requiring separate, non-coerced `KVKK` explicit consent (`EXEC-11`)**.
  * Flags late arrivals, early departures, missed punches, and unapproved post-shift stays; routes overtime requests to the Department Head for explicit sign-off (`Carry to Denkleştirme Hour Bank` vs. `Approve Paid Overtime`), and feeds live on-property staff presence to **`SEC-05` Emergency Evacuation Muster**.

### `HR-03A` — Monthly Payroll Input, Salary Advance (*Avans*) & `Logo Bordro` Export (`Workspace`)
* **Purpose:** Month-end payroll preparation console bridging Panoptesh operational HR with **`Logo Bordro Plus / Mikro`** via `Logo REST API`.
* **Core Capabilities:**
  * Consolidates locked monthly *Puantaj* (`Normal Days, Weekend Working, Public/Bayram Holiday Working, Approved Overtime Hours, Paid/Unpaid Leaves, and SGK Sick-Leave e-Rapor deductions`).
  * **Zero-Salary-PII Mid-Month Advance (*Maaş Avansı*) Ceiling Pulled from `Logo REST API`:** To keep individual employee base salaries strictly inside `Logo Bordro`, `HR-03A` **pulls only the pre-computed `max_advance_limit_try` ceiling per employee (`e.g., 50% of earned-to-date net pay net of statutory İcra garnishments`) from `Logo REST API`**, allowing employees to request advances (`via HR-12 ESS App`) and disbursing approved advances via bank/cash (`FIN-12`).
  * Merges validated Tip/Upsell/Spa Commission earning codes from `HR-07` and pushes the complete monthly payroll batch to **`Logo REST API`**.

### `HR-03B` — USALI 12th Ed. Schedule 15 Departmental `FTE` & Labor Cost Analyzer (`Drawer / Mode in HR-01 & HR-03A`)
* **Purpose:** Combines worked hours (`HR-02`, including outsourced/casual labor from `SLS-02`) with summarized `Bordro Tahakkuk` labor costs pulled back from `Logo REST API` to generate **USALI 12th Ed. Schedule 15 Full-Time Equivalent (`FTE`)**, Labor Cost %, and Labor Hours Per Occupied Room across all 20 departments.

### `HR-09` — Seasonal Recruitment, Re-Hire Pool & Pre-Day-1 Onboarding Console (`Workspace`)
* **Purpose:** Manages high-volume seasonal hiring and returning staff re-activation.
* **Key Functions:** Searchable database of past-season employees with supervisor re-hire ratings (`Eligible for Instant Re-Hire` vs. `Do Not Re-Hire`), mobile document upload link (`ID, Criminal Record, Residence, Diploma`), and a **Mandatory Pre-Shift `SGK İşe Giriş Bildirgesi` Verification Gate** (`enforced across HR-01, HR-02, and SLS-02 Casual Banquet Staffing so no permanent, seasonal, or daily extra worker can be assigned a shift or clocked in without a verified SGK entry registration number`).

### `HR-10` — Digital Personnel File (*Özlük Dosyası*), Uniform *Zimmet* & Work Permits (`Drawer / Mode in HR-09`)
* **Purpose:** Central employee record storing statutory *Özlük* documents, foreign staff work-permit expiry alerts (`e.g., Balinese spa therapists, international animators — alerting at T-60d`), and barcoded uniform, locker, tablet, and radio custody (*Zimmet Fişi*).

### `HR-11` — Annual Leave, Shift-Off & Sick Leave (`e-Rapor`) Tracker (`Drawer / Mode in HR-01 & HR-02`)
* **Purpose:** Tracks statutory annual paid leave tiers (`14 / 20 / 26 days by tenure under Law 4857 Art. 53`), compensatory *Bayram* / *Denkleştirme* rest days, and `SGK e-Vizite / e-Rapor` medical leave certificates.

### `HR-04` — Staff Dormitory (*Lojman*) Bed Matrix & Shift Shuttle Counter (`Workspace`)
* **Purpose:** Manages on-site or off-site employee housing (*Personel Lojmanı*) and commuter bus (*Personel Servisi*) capacity.
* **Core Operational Logic:**
  * **Policy-Toggled Day/Night Shift Roommate Clash Guard:** Visual `Building -> Apartment -> Room -> Bed` matrix connected to `HR-01`. If the Lojman Coordinator assigns a Night-Shift worker (`23:00–07:00`) and a Morning-Shift worker (`07:00–15:00`) to the same shared bedroom, `HR-04` triggers a clash warning/block (`preventing daytime sleep disruption and staff turnover`).
  * **Shift-Change Commuter Shuttle (*Servis*) Counter:** Summarizes exact staff headcounts finishing/starting at `07:00`, `15:00`, and `23:00` by town route (`e.g., Bolu Merkez Route 1, Route 2`) so transport dispatches the right bus sizes.

### `HR-05` — Occupational Health & Safety (`İSG` Law 6331) & Certificate Tracker (`Workspace`)
* **Purpose:** Tracks mandatory safety certifications (`Hygiene Certificate, Lifeguard Bronze/Silver, Working at Height [Zipline/Roof], High-Voltage Electrical, Boiler Operator, First Aid`) and periodic workplace physician exams. Automatically blocks `HR-01` from scheduling a staff member into a safety-critical post if their certificate has expired.

### `HR-07` — Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution Console (`Workspace`)
* **Purpose:** Transparently calculates variable staff compensation across all revenue departments and feeds `HR-03A` / `Logo Bordro`.
* **Core Logic & Earning-Code-Only (`GROSS vs. NET_TO_GROSS`) Export to `Logo Bordro`:**
  * Consolidates:
    1. **Front Desk Paid Room-Upsell Incentives (`from PMS-01`)**
    2. **Call Center (`CRO`) Conversion Commissions (`from PMS-15`)**
    3. **Spa Therapist Treatment & Retail Commissions (`from SPA-06`)**
    4. **Timeshare Sales Rep & OPC Commissions (`from TS-14`)**
    5. **F&B Outlet Tip-Pool Point Distributions (`from FNB-07` — funded from the non-KDV `TIP_LIABILITY` clearing account and distributed by role point weights: Captain, Waiter, Komi, Kitchen, Steward)**
  * **Clean Boundary with `Logo Bordro` (`Zero Tax-Bracket Duplication`):** Panoptesh never computes progressive Turkish income-tax brackets (`15%..40%`), cumulative tax bases, or Stamp Tax inside `HR-07`; instead, `HR-07` exports each employee's validated variable pay as a structured **`(Employee TCKN, Logo Earning Code, Amount, Basis = GROSS | NET_TO_GROSS)`** line via `Logo REST API` so `Logo Bordro` executes all statutory gross-up (*Netten Brüte*), `SGK`, and `Muhtasar` calculations.

### `HR-12` — Employee Self-Service (`ESS`) & Micro-Training (`LMS`) Mobile App (`Drawer / Mode in HR-01 & HR-10`)
* **Purpose:** Smartphone PWA for all resort staff to view their weekly shift schedule (`HR-01`), shuttle bus times (`HR-04`), *Denkleştirme* & annual leave balances (`HR-11`), transparent tip/commission statements (`HR-07`), submit mid-month Salary Advance requests (`HR-03A`), and complete 3-minute video SOP onboarding quizzes.

### `HR-08` — Employee Exit, Access Revocation & Asset Clearance Console (`Drawer / Mode in HR-10`)
* **Purpose:** Decouples immediate operational security/asset clearance from statutory severance calculation in `Logo Bordro`.
* **1-Click Parallel Exit Workflow:**
  1. **Instant Access Kill-Switch:** Immediately revokes Panoptesh login (`EXEC-07`), POS PIN (`FNB-01`), and staff MIFARE door/turnstile/`Kale Kilit` badge (`SEC-04`).
  2. **Departmental Clearance Checklist:** Verifies return of physical Master Keys (`SEC-04`), Uniforms (`OPS-04`), Staff Tablet/Radio (`HR-10`), and *Lojman* Room Key & Bed Inspection (`HR-04`).
  3. **`Logo Bordro` Final Settlement Handoff:** Pushes final worked hours, unused annual leave balance, and unreturned asset deductions to `Logo REST API` for statutory *Kıdem / İhbar Tazminatı* and *İbraname* calculation.

---

## 5. Department 18: Guest, Member & Property Owner Self-Service Digital Channels (`9 Screens`)

### `APP-01` — White-Label Resort Home, Interactive Campus Map & Valet Summon (`Workspace`)
* **Purpose & Users:** Unified Guest & Owner SuperApp (`Zero-Install QR PWA + Native iOS / Android`) dynamically adapting its home screen to the user's persona (`In-House Hotel Guest, Arriving Guest, Deeded Devremülk Owner, or Day-Pass Visitor`).
* **Key Functions:** Interactive 2D/3D illustrated campus map (`highlighting currently open restaurants, pools, and gender-schedule status from GX-04`), live entertainment feed (`GX-05`), 1-tap WhatsApp/In-App Concierge Chat (`GX-01`), and **1-Tap `[Summon My Valet Car]` (`OPS-03B`)** with live countdown.

### `APP-02` — Mobile Express Pre-Check-In, ID Scan & Vehicle Plate Entry (`Workspace`)
* **Purpose:** Lets arriving families complete check-in paperwork on their phone before reaching the resort so lobby reception only hands them pre-encoded wristbands (`PMS-04`).
* **Key Functions:** Smartphone camera OCR scan of family Passports / Turkish ID cards (`TCKK`), severe allergy & baby-crib request confirmation (`syncing to PMS-09 & OPS-02`), **Vehicle License Plate Registration (`syncing to Main Gate SEC-03 ANPR`)**, and digital registration signature (`PMS-16`).

### `APP-03` — Digital Key, Live Multi-Window Folio & Parental Spend Controls (`Workspace`)
* **Purpose:** In-stay room control and transparent wallet management for parents.
* **Key Functions:**
  * Optional BLE Mobile Key (`where BLE locks are installed`), real-time itemized Folio viewer (`PMS-05`), and **Pre-Paid Wristband Wallet Top-Up (`via 3D Secure Card`)**.
  * **Live Parental Wristband Spend Controls:** Parents can view each child's wristband spending in real time, adjust daily TRY spending sliders (`e.g., 500 TRY/day`), toggle ice-cream/arcade permissions, or **1-tap freeze a lost wristband (`syncing immediately to PMS-04 on the Facility Edge Server`)**.

### `APP-04` — Timeshare (*Devremülk*) & Residence Owner Self-Service Portal (`Workspace`)
* **Purpose:** Dedicated owner portal for annual elections (`Stay, Split-Period/Week, Misafir Kullandırım Guest Authorization QR with Named Guest ID, Owner Day-Use, ClubPoints, Rental Pool Consignment & Tri-Party Aidat Mahsup Mandate`), transparent Rental Pool & *Aidat Mahsup* statements (`TS-10`), photo-verified utility sub-meters (`TS-09`), and online *Aidat* / *Senet* payments (`TS-08B / TS-05`). *(Detailed in Step 3B Section 3).*

### `APP-05` — Sub-Facility Slot Booking (`Spa, Private Baths, Kids Club, Cabanas, Activities`) (`Workspace`)
* **Purpose:** Unified mobile booking engine letting guests and owners reserve **Spa Treatments (`SPA-01`)**, **Private Family Bath Suites (*Aile Banyoları*, `SPA-05`)**, **VIP Cabanas (`GX-06`)**, **Sports Courts (`GX-15`)**, **Specialty À-la-Carte Dining (`FNB-10`)**, and pre-sign **Kids Club (`GX-02`)** & **Adventure Park (`GX-03`)** parent consent forms from their sunbed or villa.

### `APP-06` — In-Room Dining, Cabana QR Ordering & Minimarket Delivery (`Workspace`)
* **Purpose:** Mobile F&B and grocery ordering storefront (`feeding FNB-01, FNB-03, and FNB-09`).
* **Key Functions:**
  * **Personalized Allergen-Aware Menu:** Automatically highlights or filters out dishes whose `WMS-05` Recipe BOM contains any severe allergen listed on the guest's `PMS-09` household profile.
  * Supports Villa/Apartment **Minimarket & Butcher Grocery Delivery** (`ordering fresh meat, breakfast items, and beverages from FNB-03 directly to a residence kitchen`), Cabana QR table delivery, and a 1-tap **`[Clear My Room-Service Tray]`** button (`notifying FNB-09`).

### `APP-08` — Mobile Express Check-Out, Invoice Download & Post-Stay Survey (`Drawer / Mode in APP-03`)
* **Purpose:** Zero-queue departure workflow allowing guests to review their final folio on checkout morning, settle any remaining extras via `3D Secure`, download their official `e-Arşiv / e-Fatura` PDF (`FIN-02`), summon their luggage (`OPS-03A`) & valet car (`OPS-03B`), and submit their post-stay feedback (`GX-10`).

### `CMS-01` — Multilingual Guest App, QR Menu & Signage Content Studio (`TR/EN/DE/RU/AR-RTL`) (`Workspace`)
* **Purpose:** Headless CMS where Marketing, Guest Relations, and F&B manage photos, translations, dress codes, opening hours, campus map pins, and lobby/elevator digital signage playlists across all 5 languages (`including full Right-to-Left [RTL] Arabic layout support`).

### `KSK-01` — Self-Service Check-In Kiosk & Hospitality Smart TV (`TV-01`) API Adapter (`Drawer / Mode in CMS-01 & EXEC-06B`)
* **Purpose:** Open REST/Webhook adapter providing self-service lobby kiosk flows (`ID scan + payment + keycard/wristband dispensing`) and in-room Hospitality Smart TV (`LG Pro:Centric / Samsung LYNK`) welcome screens, live folio views, and **automated checkout privacy/session wipe** upon `PMS-03-OUT` departure.

---

## 6. Department 20: Commercial Marketing, Loyalty, Direct Commerce & Property IT (`7 Screens`)

### `WEB-01` — Direct Internet Booking Engine (`IBE`) & Corporate Booking Portal (`Workspace`)
* **Purpose & Users:** High-conversion direct web booking storefront eliminating OTA commission leakage.
* **Core Capabilities:**
  * **Exact Completed-Month Family Child Pricing (`PMS-12-AGE`):** Guests enter children's birthdates (`never confusing age brackets`), and `WEB-01` computes exact family package rates across hotel rooms, Lock-Off suites, and consigned *Devremülk* Rental Pool apartments (`TS-10`).
  * **Flexible Date Matrix & Split-Stay Suggestions:** If a category is sold out on 1 night of a 7-night search, offers ±3 day calendar alternatives or a seamless 2-room split-stay rather than returning `"No Availability"`.
  * **Multi-Bank Turkish Credit Card Installment (`Taksit`) & Statutory Distance-Sales Checkout:** Native `3D Secure` virtual POS checkout displaying bank installment grids (`3, 6, 9, 12 Taksit`), promo/corporate rate code unlock, add-on cart (`Airport Transfer, Private Family Bath, Spa Cure`), and mandatory **`6502 TKHK Art. 48` Distance-Sales Pre-Information & Service Contract (*Mesafeli Hizmet Satış Ön Bilgilendirme Formu ve Sözleşmesi*)** acceptance (`noting the statutory Art. 15/g fixed-date accommodation cancellation policy rules`).

### `WEB-02` — B2B Tour Operator & Travel Agency Extranet Portal (`= SLS-03`) (`Drawer / Mode in PMS-14A & WEB-01`)
* **Purpose:** Self-service partner portal for domestic/regional travel agencies not connected via automated XML.
* **Key Functions:** Lets authenticated agencies view their contracted allotment (`PMS-14B`), active `SPO` and Stop-Sale notices (`PMS-14-SPO`), enter bookings at pre-validated contract rates (`feeding PMS-14-INB`), and download monthly *Acenta Mutabakat* statements (`FIN-12A`).

### `WEB-03` — PCO Congress & Wedding Organizer Rooming-List Portal (`Drawer / Mode in PMS-08 & WEB-01`)
* **Purpose:** Self-service portal for Professional Congress Organizers (`PCOs`), corporate travel planners, and wedding hosts to upload/edit group rooming lists (`feeding PMS-08`), monitor real-time block pickup against release dates, and review published `BEO` event schedules (`PMS-13B`).

### `MKT-01` — Guest & Owner Segmentation & `İYS`-Compliant Campaign Studio (`Workspace`)
* **Purpose:** Hospitality CRM campaign builder with a **Unified Outbound `İYS` (*İleti Yönetim Sistemi*) Messaging Gateway** (`Law No. 6563`).
* **Core Logic:**
  * Builds multi-dimensional audience segments across `PMS-09` (`e.g., "Families with children aged 4–10 who stayed during School Break last year, spent > 10,000 TRY on Private Family Baths, and have not yet booked this year"`).
  * **Unified Outbound Messaging Gateway (`STRICT_TRANSACTIONAL vs. COMMERCIAL_PROMOTIONAL`):** Every outbound SMS, Email, or WhatsApp template across `MKT-01`, `MKT-04` (Pre-Arrival Upsell), `GX-10` (Surveys), and `GX-13` (Birthday/VIP Greetings) is tagged as either:
    1. **`STRICT_TRANSACTIONAL`:** Booking confirmation, `3DS Pay-by-Link` deposit request, `"Your Room #204 is Ready!"` notice, or emergency security alert (`sent without promotional content`).
    2. **`COMMERCIAL_PROMOTIONAL`:** Any message containing a paid upgrade offer (`MKT-04`), discount promo, or marketing call-to-action (`automatically enforcing real-time İYS opt-in verification per channel before dispatch and processing İYS opt-out webhooks`).

### `MKT-02` — Repeat-Guest Loyalty, Tier Recognition & Benefits Engine (`Workspace`)
* **Purpose:** Manages transient repeat-guest recognition tiers (`Classic, Silver, Gold, Platinum` — kept strictly separate from deeded *Devremülk* `ClubPoints` in `TS-07`).
* **Key Functions:** Automates tier progression by stayed nights or total spend, triggers automatic arrival perks (`VIP Welcome Amenity in GX-13, Priority Late Checkout in PMS-03-OUT, Spa/F&B Discount % on Wristband PMS-04`), and manages reward redemptions.

### `MKT-03` — Gift Card, Spa/Dining Voucher & Stored-Value Ledger (`Workspace`)
* **Purpose:** Sells and tracks monetary gift cards and experience vouchers (`e.g., "Narven Thermal Day-Spa & Private Family Bath Gift Certificate for Two"`).
* **Accounting & Liability Logic:** Records initial sale as a **Deferred Stored-Value Liability (`380 / 340`)**, generates a unique QR/barcode voucher, recognizes departmental USALI revenue only when redeemed at `PMS-06 / SPA-01 / FNB-01`, and syncs liability/redemption journals to `Logo REST API`.

### `MKT-04` — Pre-Arrival Upsell & Ancillary Merchandising Engine (`+ APP-07`) (`Workspace`)
* **Purpose:** Automated ancillary revenue generator triggered at `T-10d`, `T-3d`, and `T-1d` before arrival (`routed through the MKT-01 Unified İYS Commercial Consent Gateway, or rendered natively inside the transactional APP-02 Pre-Check-In web flow`).
* **Key Functions:** Sends personalized 1-tap web/WhatsApp offers (`APP-07`) for **Paid Room/Villa Category Upgrades (`checking live Lock-Off availability on PMS-01`)**, **Early Check-In / Late Check-Out**, **Private Family Bath Suite (*Aile Banyosu*) Pre-Booking (`SPA-05`)**, **VIP Cabanas (`GX-06`)**, and **Airport Transfers (`GX-11`)**, routing accepted requests directly into the respective operational queues.

### Property IT Operations & Law No. `5651` Check-In Auth Webhook (`Integrated in EXEC-06A/B`)
* **Clean Boundary:** Rather than reinventing a standalone cryptographic network firewall, Panoptesh provides a real-time **Check-In / Checkout Authentication Webhook & Captive Portal Bridge** into the resort's existing **Law No. `5651` Hotspot Appliance (`Ruijie / FortiGate / Mikrotik / GlassWire / Coslat`)**, authenticating guests seamlessly via `Room Number + Birthdate/Passport` or `Day-Pass QR` and immediately revoking Wi-Fi sessions upon `PMS-03-OUT` checkout.

---

## 7. Complete Step 3 Master Verification Summary (`STEP_3A` through `STEP_3F`)

Every single one of the **192 Cataloged Screen Entries (`129 Primary Workspaces + 63 Contextual Drawers/Modes`)** across all **20 Departments** in [`FINAL_PRODUCT_OUTLINE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/FINAL_PRODUCT_OUTLINE.md) is now specified in full operational detail across the 6 modular Step 3 files:

| Specification File | Covered Departments | Total Screens Detailed |
| :--- | :--- | :--- |
| **[`STEP_3A_ROOMS_CRS_FRONT_OFFICE.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3A_ROOMS_CRS_FRONT_OFFICE.md)** | `Depts 02, 03, 04, 05, 06` | **`47 Screens`** (`10 + 6 + 10 + 13 + 8`) |
| **[`STEP_3B_TIMESHARE_DEVREMULK_HOA.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3B_TIMESHARE_DEVREMULK_HOA.md)** | `Dept 15` (`+ TS-09 & APP-04 Cross-Links`) | **`14 Screens`** (`Dept 15`) |
| **[`STEP_3C_FNB_POS_KITCHEN_WMS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3C_FNB_POS_KITCHEN_WMS.md)** | `Depts 09, 10, 14` | **`27 Screens`** (`9 + 7 + 11`) |
| **[`STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md)** | `Depts 11, 12, 13` | **`23 Screens`** (`11 + 4 + 8`) |
| **[`STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3E_HOUSEKEEPING_CMMS_SECURITY.md)** | `Depts 07, 08, 19` | **`22 Screens`** (`7 + 8 + 7`) |
| **[`STEP_3F_FINANCE_LOGO_HR_DIGITAL.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3F_FINANCE_LOGO_HR_DIGITAL.md)** | `Depts 01, 16, 17, 18, 20` | **`59 Screens`** (`19 + 12 + 12 + 9 + 7`) |
| **TOTAL ACROSS STEP 3 (`3A–3F`)** | **All 20 Departments (`Depts 01–20`)** | **`192 / 192 Cataloged Screens` (`100% Coverage`)** |
