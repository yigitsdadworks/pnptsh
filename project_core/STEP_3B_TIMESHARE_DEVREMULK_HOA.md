# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3B: Detailed Functional, Workflow & Screen Specification — Deeded Timeshare (*Devremülk*), Vacation Club Sales, Rental Pool & `634 KMK` Condominium / HOA (`Dept 15 + Cross-Links`)

> **Scope of Step 3B (`14 Cataloged Screens in Department 15 + TS-09 & APP-04 Cross-Links`):**
> * **Department 15:** Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*) (`14 Screens: 9 Workspaces + 5 Drawers/Modes`)
> * **Direct Cross-Links Detailed Here:** `TS-09` (Apartment & Retail Utility Sub-Meter Billing Console, shared with Dept 08) and `APP-04` (Timeshare & Residence Owner Self-Service Portal, shared with Dept 18).

---

## 1. Cross-Cluster Domain Rules, Legal Guards & Calendar Physics

### 1.1 Annual Period Calendar (*Dönem Takvimi*), Maintenance Weeks & Staggered Changeover Physics
Unlike urban apartments or standard hotel rooms, a Turkish thermal *Devremülk* resort (`such as Narven`) operates on an **Annual Period Calendar (*Dönem Takvimi*)** mapped onto physical residence blocks:
1. **Staggered Block Changeover Days (`Friday / Saturday / Sunday Blocks`):**
   * To prevent 1,000+ families from checking out and checking in on the exact same hour, physical blocks are assigned staggered weekly changeover days (`e.g., Blocks A–C: Friday-to-Friday`, `Blocks D–F: Saturday-to-Saturday`, `Blocks G–J: Sunday-to-Sunday`).
   * `TS-01` generates each block's annual period start/end dates from its assigned changeover day and feeds expected turnover waves directly into `PMS-07` (Mass Turnover Wave Controller) and `OPS-01` (Housekeeping Dispatch).
2. **`634 KMK Art. 59` Minimum 15-Day Deeded Period vs. Annual Usage Split:**
   * Under **`634 Sayılı KMK Art. 59`**, a deeded *Devremülk* easement (*Devremülk İrtifakı*) registered on the Land Registry (*Tapu*) **cannot be shorter than 15 days per year** (`standardly 22 to 24 fifteen-day periods per year`, plus `1 to 2` designated **Annual Maintenance Periods [*Bakım Dönemi*]** in shoulder/low season).
   * Where a resort offers 7-day weekly stays (`or 3-Night Weekend + 4-Night Midweek split stays`), `TS-01` and `TS-03` enforce the distinction between:
     1. **`KMK_DEED` Instrument (`>= 15 Days/Year` on *Tapu*):** Stored as a $\ge 15$-day deeded period (or undivided co-ownership share coupled with an annual usage regulation allowing the owner to exercise their 15 days across two 7-day stays or `ClubPoints` in `TS-06`), and
     2. **`TKHK_RIGHT_TO_USE` Instrument (`6502 TKHK Art. 50` *Devre Tatil* Contract):** Contractual right-to-use / vacation club membership supporting 7-day (`1/52`), 10-day, or points-based periods without a `KMK Art. 59` deed constraint.
   * During a unit's designated *Bakım Dönemi*, `TS-01` automatically locks the unit on `PMS-01` as `OOO_ANNUAL_MAINTENANCE` and spawns a mandatory **Annual Deep-Clean & Preventive Engineering Checklist** in `OPS-07` and `OPS-05-PM`.
   * In calendar years containing a **53rd week / leap remainder days**, `TS-01` assigns the remainder period according to the resort's deed covenant (`Maintenance Reserve / HOA Revenue Pool / Floating ClubPoints Pool`) without shifting subsequent years' period numbers.
3. **Exact Integer Rational Share Conservation Invariant (`Zero Floating-Point Drift`):**
   * Every contract stores both its **Single-Period Co-Ownership Share** (`period_co_owner_num / period_co_owner_den`, e.g., `1 / 1` for sole period owner or `1 / 2` for 50% period co-owners) and its **Physical Unit Annual *Tapu* Fraction** (`tapu_unit_share_num / tapu_unit_share_den`, e.g., `1 / 24` for a 15-day deed or `1 / 52` for a weekly club share), enforcing two simultaneous exact integer rational bounds:
     $$\sum_{c \in \text{ActiveContracts}(u,p)} \frac{\text{period\_co\_owner\_num}(c)}{\text{period\_co\_owner\_den}(c)} \le 1 \quad (\text{Per-Period Cap}) \qquad \text{and} \qquad \sum_{p} \sum_{c \in \text{ActiveContracts}(u,p)} \frac{\text{tapu\_unit\_share\_num}(c)}{\text{tapu\_unit\_share\_den}(u)} \le 1 \quad (\text{Whole-Unit Tapu Cap})$$

### 1.2 Dual Statutory Regime (`634 KMK` vs. `6502 TKHK`) & Protected Compliance Guards
Turkish timeshare & vacation club operations are governed by two overlapping laws enforced by Panoptesh' **Protected Statutory Compliance Guards (`Engine 7 — Tier 2`)**:
1. **`634 Sayılı Kat Mülkiyeti Kanunu (KMK Art. 57–65)` — Deeded *Devremülk* Right:**
   * Grants a co-ownership title deed (*Tapu Payı*) registered with an easement (*Devremülk İrtifakı*, minimum 15 days/year under `KMK Art. 59`) and governed by statutory HOA (*Site Yönetimi*) budget, *Aidat*, and General Assembly rules (`KMK Art. 20, Art. 31 & Art. 37`).
2. **`6502 Sayılı Tüketicinin Korunması Hakkında Kanun (TKHK Art. 50)` & *Devre Tatil ve Uzun Süreli Tatil Hizmeti Sözleşmeleri Yönetmeliği*:**
   * **Mandatory Pre-Information Form (*Ön Bilgilendirme Formu*):** Must be delivered and signed at least 1 day / prior to contract execution (`TS-03`), alongside the statutory Withdrawal Notice Form (*Cayma Formu*).
   * **Pre-Paid Under-Construction Building Permit & Insurance Gate (`TKHK Art. 50(8)`):** For pre-paid sales of units still under construction, `TS-03` blocks contract activation unless the building's `construction_permit_status == ISSUED` (*Yapı Ruhsatı*) and mandatory completion insurance / bank guarantee (*Bina Tamamlama Sigortası / Banka Teminatı*) metadata are verified in `EXEC-04C`.
   * **Strict 14-Day Unconditional Cooling-Off Lock (*14 Günlük Cayma Hakkı*, `TS-03 / TS-04`):** During `Calendar Days 1..14` following contract signature and complete delivery of all 3 statutory documents (`Pre-Information Form + Signed Contract + Withdrawal Notice Form`), it is **strictly prohibited by law** to demand or collect any down payment, cash, credit card charge, check, or promissory note (*Senet*) from the buyer. If proof of delivery of any of the 3 statutory documents is missing, the cooling-off period dynamically extends (`up to 1 year + 14 days` until cured).
3. **`6502 TKHK Art. 4(5)` (*Nama Yazılı Senet* Rule) & `TKHK Art. 19` (Installment Default Acceleration Rules):**
   * Under **`6502 TKHK Art. 4(5)`**, promissory notes taken from consumers in installment sales **MUST be issued strictly *Nama Yazılı* (registered to name — never *Emre Yazılı* / to order)** and **separately for each individual installment date** (`never a single lumped blanket note`); otherwise the notes are legally void as against the consumer.
   * Under **`6502 TKHK Art. 19`**, the seller cannot accelerate remaining installments upon a single missed note unless: (a) the contract contains an explicit acceleration clause, (b) the consumer defaults on **at least 2 consecutive installments totaling at least `10%` (`1/10`) of the total contract price** (or 1 installment $\ge 25\%$), and (c) the seller serves a **written maturity warning (*Muacceliyet İhtarı*) granting at least `30 calendar days`** to cure.

---

## 2. Department 15: Deeded Timeshare (*Devremülk*), Vacation Club Sales & HOA (`14 Screens`)

### `TS-01` — 4D Fractional Deed Inventory & Period Calendar (*Dönem Takvimi*) Matrix (`Workspace`)
* **Purpose & Users:** Master inventory visual matrix for the Timeshare Sales Director, Contract Officer, and Owner Services team.
* **UI Layout & Key Components:**
  1. **Top Period Calendar (*Dönem Takvimi*) & Block Changeover Bar:** Selects year (`2026..2035`), displays block changeover day badges (`Fri / Sat / Sun`), highlights *Bayram* / school-holiday shifts (`from PMS-12-CAL`), and shows designated **Annual Maintenance Periods (*Bakım Dönemi*)** and **53rd Week / Remainder** assignments.
  2. **Center 4D Heatmap Grid (`Block -> Physical Unit × Period`):**
     * Color-coded cells: `GREEN (Available for Sale)`, `AMBER (15-Minute Sales Tour Hold in TS-02)`, `BLUE (Sold — In 14-Day Cooling-Off)`, `NAVY (Deeded Owner Active)`, `PURPLE (Consigned to Rental Pool TS-10)`, `GREY (Annual Maintenance Period)`.
     * Enforces `period_nights >= 15` on `KMK_DEED` products (`e.g., 1/24 fifteen-day deeds`) while supporting `1/52` (`7-day`) and fractional shares on `TKHK_RIGHT_TO_USE` club products, validating integer rational share conservation ($\sum \text{share\_numerator} \le \text{share\_denominator}$) in real time.
  3. **Right *Tapu* & Unit Inspector:** Displays official Land Registry metadata (*İl, İlçe, Mahalle, Ada, Parsel, Blok, Bağımsız Bölüm No, Arsa Payı, Cilt/Sayfa No*), building permit (*Yapı Ruhsatı*) reference, current owner(s), and encumbrance/lien flags (`TS-11`).

### `TS-13` — OPC Lead Qualification, Tour Invitation & Gift Voucher Desk (`Drawer / Mode in TS-02`)
* **Purpose:** Manages Off-Premise Contact (`OPC`) and In-House resort marketing booths that invite qualified families to attend a 90-minute *Devremülk* presentation tour.
* **Key Functions:**
  * **Prospect Qualification & Tour Slot Booker:** Checks demographic/income qualification criteria, prevents re-inviting prospects who toured within the last 6 months, and books a timed tour slot in `TS-02`.
  * **Tour Attendance Gift Voucher & Marketing *İkram* Chargeback:** Issues a barcoded/QR gift voucher (`e.g., Complimentary Private Family Bath Session [SPA-05], À-la-Carte Dinner [FNB-01], or Adventure Park Pass [GX-03]`) unlocked only after the Sales Host logs **`[Tour Completed]`** in `TS-02`.
  * **Automated USALI Cost-Center Chargeback:** When the prospect redeems their gift voucher in `FNB-01` or `SPA-01`, the internal cost is **automatically charged back to the Timeshare Sales & Marketing *İkram* Cost Center (`Dept 15`)** via `FNB-12 / FIN-01` so hotel F&B and Spa margins are never distorted.

### `TS-02` — Sales Tour Reception, Prospect Check-In & Rep Rotation (*Çark*) Lounge (`Workspace`)
* **Purpose:** Reception tablet and wallboard for the Sales Lounge Host, Sales Director, and Take-Over (`T.O.`) Closing Managers.
* **Core Capabilities:**
  * **Fair Rep Rotation Wheel (*Çark*):** Maintains a transparent, tamper-proof queue of on-shift Sales Representatives (`A-Line, B-Line, Multilingual Specialists`). Assigning a rep out of rotation requires a Sales Director PIN and logs an audit reason (`EXEC-05`).
  * **Live Sales Floor Table Map & Timer:** Tracks active tour tables (`0–45m Warm-Up`, `45–75m Campus Tour & Show-Unit Visit`, `75–90m Pricing Desk`), with a 1-tap **`[Summon T.O. Closing Manager]`** button on the rep's tablet.
  * **15-Minute Inventory Hold:** Allows a rep/T.O. manager to place a soft 15-minute hold on up to 2 unit-period cells in `TS-01` while presenting pricing, auto-releasing if not converted to `TS-03`.

### `TS-03` — Statutory Contract & Pre-Information Generator (`KMK` vs. `TKHK`) (`Workspace`)
* **Purpose:** Generates legally compliant Turkish *Devremülk* and Vacation Club contracts with zero manual Word/Excel editing errors.
* **Step-by-Step Guided Workflow:**
  1. **Instrument, Official Execution Form, Permit & Currency Guard Selector:** Links to `PMS-09` Golden Profile (scanning `TCKK / Passport`), selects legal regime (`634 KMK Deeded Devremülk [period_nights >= 15]` vs. `6502 TKHK Right-to-Use Club`), verifies `construction_permit_status == ISSUED` for pre-paid projects, and enforces **Decree No. 32 on the Protection of the Value of the Turkish Currency** (`Turkish-resident buyers must contract and issue notes strictly in TRY; FX contract denominations are unlocked only for verified non-resident foreign buyers`). For `KMK_634_DEED_MIN_15D` real-property transfers/promises (`TMK Art. 706 / TBK Art. 237 / TKHK Art. 50(5)`), `TS-03` generates the official **Notary (*Noter Düzenleme Şeklinde*) / *WebTapu* Execution Pack** and records `notary_yevmiye_no` and `tapu_tescil_no` (whereas `TKHK_6502_RIGHT_TO_USE` club memberships execute via ordinary written contract).
  2. **Pricing & Post-Cooling-Off Payment Plan Builder:** Validates price against `TS-01` floor price (or routes discount below floor to `EXEC-03` Maker-Checker), and structures the down-payment and installment schedule **scheduled strictly on or after `Day 15` (`T_sign + 14 calendar days`)**.
  3. **Statutory 3-Document Delivery Evidence & Handwritten Clause Capture:** Renders the statutory `12-point font` Pre-Information Form (*Ön Bilgilendirme Formu*), Withdrawal Right Notice (*Cayma Hakkı Formu*), and main contract; captures tablet biometric/wet-signature scan and verifies the buyer's handwritten *"Okudum, bir nüshasını elden teslim aldım"* acknowledgment across all 3 documents.
  4. **Dynamic 14-Day Cooling-Off Lock Activation:** Immediately places the contract into `COOLING_OFF_LOCKED` in `TS-04` (computing `cayma_end = T_doc_delivery + 14 calendar days`, or `T_sign + 1 year + 14 days` until all 3 signed document scans are attached) and blocks `TS-05` from collecting funds or printing *Senet* notes until maturation.

### `TS-04` — 14-Day Statutory Cooling-Off (*Cayma*) & Cancellation Tracker (`Workspace`)
* **Purpose:** Compliance monitoring grid for the Contract & Compliance Officer.
* **Key Functions:**
  * **Live 14-Day Countdown & Document Completeness Grid:** Shows all contracts currently in cooling-off, displaying exact hours remaining until maturation and highlighting any contract missing one of the 3 mandatory statutory document scans.
  * **1-Click Zero-Penalty Withdrawal (*Cayma*):** If a buyer exercises their statutory right to withdraw within the cooling-off period, processes immediate zero-penalty cancellation, releases the `TS-01` unit-period share back to `AVAILABLE`, and triggers an automatic commission cancel/clawback in `TS-14`.
  * **Unsolicited Early Wire Immediate Refund Alert:** Because retaining any payment during the 14-day cooling-off period violates `6502 TKHK Art. 50(6)`, if `Logo REST API` syncs an unsolicited incoming bank wire (`HAVALE / EFT`) from a buyer while `ContractStatus == COOLING_OFF_LOCKED`, `TS-04` and `FIN-05` fire a **Mandatory Immediate Return Wire Alert (*Cayma Süresi İçi Tahsilat İade Emri*)** to return the funds immediately.
  * **Day-15 Maturation Unlock & Late-Arriving Notice (`CAYMA_AFTER_UNLOCK`) Reversal:** At `00:00:01` on Day 15 (provided all 3 statutory documents and `TS-14` QA verification are complete), transitions the contract to `ACTIVE_MATURED` and unlocks `TS-05`. Because a buyer's withdrawal notice is legally timely if **dispatched (`Noter / Kayıtlı Posta / KEP`) on or before Day 14** even if delivered to the resort on Day 16–18, `TS-04` provides a **`CAYMA_AFTER_UNLOCK` Statutory Reversal Workflow** that verifies the postmark/notary dispatch timestamp ($\le \text{Day 14}$), voids/recalls any *Senet* notes printed in `TS-05`, refunds any Day-15 down payment in full within the statutory 14-day refund window, and restores the `TS-01` share to `AVAILABLE`.

### `TS-14` — Post-Sale QA Verification Call, Rep Commission & Clawback Console (`Drawer / Mode in TS-03 & TS-04`)
* **Purpose:** Protects the resort against verbal sales misrepresentations and manages tiered sales commissions.
* **Key Functions:**
  * **Recorded QA Verification Call Checklist:** Before a contract matures, the QA Officer walks the buyer through a 10-point verification script (`confirming period dates, annual KMK Aidat obligations, maintenance week rules, and no unauthorized rental return promises`).
  * **Tiered Commission & Clawback Engine:** Calculates `OPC + Sales Rep + T.O. Manager + Sales Director` commissions, releasing the initial tranche only **after Day 15 maturation + down-payment clearance**, and automatically clawing back unearned advances if a contract cancels or defaults (`feeding HR-07 / HR-03A`).

### `TS-05` — Installment Schedule, `TKHK Art. 4(5)` *Nama Yazılı Senet* Vault & Bank Recall Console (`Workspace`)
* **Purpose:** Post-cooling-off collections, promissory note printing, and physical vault/bank custody ledger (`2-way synced with Logo REST API`).
* **Core Statutory & Operational Controls:**
  1. **Protected Day-15 Gate:** Screen actions remain locked in read-only preview while `ContractStatus == COOLING_OFF_LOCKED`.
  2. **`6502 TKHK Art. 4(5)` Compliant *Nama Yazılı Senet* Generator:**
     * Prints barcoded promissory notes strictly formatted as **`NAMA YAZILI ( Ciro Edilemez / Not to Order )`** with explicit reference to the underlying contract number and installment sequence (`e.g., Installment 04 of 24 — Due 15/09/2027`).
     * Hard-blocks printing a single lumped note for multiple installments or printing *Emre Yazılı* notes for consumer contracts.
  3. **Physical Custody Lifecycle (`Safe <-> Bank Collection Mandate`):**
     * Because *Nama Yazılı* notes cannot be transferred via commercial endorsement, notes sent to a bank for collection are handed over under a **Bank Collection Agency Mandate (*Tahsil Vekaleti / Tahsilata Verme Bordrosu*)** rather than endorsement.
     * Tracks every barcoded *Senet* across states: `PRINTED_AWAITING_SIGNATURE` $\rightarrow$ `IN_PROPERTY_SAFE` $\rightarrow$ `DEPOSITED_FOR_COLLECTION (Bankaya Tahsilata Verildi)` $\rightarrow$ `COLLECTED_PAID` $\rightarrow$ `RETURNED_TO_BUYER` | `OVERDUE_1` | `OVERDUE_2_CONSECUTIVE_ELIGIBLE_FOR_WARNING` | `WARNING_SENT_30D_WAIT` | `ACCELERATED_LEGAL_FOLLOWUP`.
  4. **`6502 TKHK Art. 19` Installment Default Acceleration Guard:**
     * Blocks transferring remaining unmatured installments to legal acceleration unless the buyer has defaulted on **$\ge 2$ consecutive installments totaling $\ge 10\%$ of the total contract price** AND the 30-day written cure period (`WARNING_SENT_30D_WAIT`) has expired without payment.
  5. **`Logo REST API` Early Wire Sync $\rightarrow$ Urgent Bank Recall Alert:**
     * When `Logo REST API` pulls an incoming bank wire collection (`Cari Banka Tahsilatı`) or the owner pays via `APP-04` while the physical *Senet* is sitting at a bank branch (`DEPOSITED_FOR_COLLECTION`), `TS-05` fires a **High-Priority Bank Recall Alert (*Bankadan Senet Geri Çekme Emri*)** so Finance recalls the physical note before the bank automatically protests the owner (`preventing wrongful Central Bank protest records`).

### `TS-06` — Owner Annual Usage Election, Split-Week & Guest Authorization Desk (`Workspace`)
* **Purpose:** Central owner reservation and entitlement desk (`bidirectionally synced with PMS-01 Room Rack and APP-04 Owner Portal`).
* **6 Annual Usage Election Paths per Deeded Period:**
  1. **`1. Full-Period Owner Stay`:** Confirms the owner's arrival/departure on `PMS-01` for their deeded unit and period (`0.00 room charge; tracks check-in/out utility sub-meters via TS-09 and HK Demirbaş via OPS-02`).
  2. **`2. Split-Period / Split-Week Election (e.g., Two 7-Night Weeks or 3N Weekend + 4N Midweek)`:** Allows the owner (subject to season/notice policy toggles) to split their period into separate stays, automatically releasing any unused nights into sellable hotel inventory.
  3. **`3. Owner Guest Authorization (Misafir Kullandırım) with Named Identity & KBS Binding`:** Allows the owner to issue a verified **Guest Authorization Voucher / QR Code** (`via APP-04 or Owner Services`) permitting a named relative or friend (`recording full Name, TCKN / Passport #, and Birthdate prior to arrival`) to occupy the owner's week. Creates a linked `OWNER_GUEST` reservation on `PMS-01` that enforces mandatory optical `TCKK / Passport` verification and live `EGM / Jandarma KBS` registration at `PMS-03` check-in (`preventing anonymous voucher handoffs`).
  4. **`4. Owner Day-Use Rights (Günübirlik Tesis Kullanımı)`:** Grants deeded owners (when not staying overnight) configurable day-use access (`PMS-03 / PMS-04`) to thermal pools, spa, and restaurants with owner discount tiers (`FNB-11`).
  5. **`5. Convert to Internal Vacation ClubPoints (TS-07)`:** Surrenders the current year's physical period into the hotel/club inventory pool in exchange for `ClubPoints` usable across other seasons or unit types.
  6. **`6. Consign to Rental Pool (Kiralama Havuzu, TS-10)`:** Captures the owner's digital signature on both the **Rental Pool Consignment Mandate** and the **Tri-Party *Aidat Mahsup* Assignment / Offset Mandate (*Alacak Temliki ve Aidat Mahsup Talimatı*)**, handing the period over to the hotel to market and sell via `PMS-11 / WEB-01 / CRO`.
* **Estate / Co-Heir Escrow Hold (*Veraset / İhtilaf Kilidi*):** If a deeded owner passes away or co-heirs have a legal dispute, allows Legal/Owner Services to place an `ESTATE_ESCROW_HOLD` requiring joint notarized authorization (`Muvafakatname`) from all registered heirs (`PMS-09`) before booking or payout release.

### `TS-07` — Vacation Club Points (`ClubPoints`), Season Multipliers & Exchange Desk (`Drawer / Mode in TS-06`)
* **Purpose:** Manages internal flexible point conversions and external exchange network (`RCI / Interval International`) deposits.
* **Key Functions:** Configurable `Season Band (Red Peak / White High / Blue Shoulder) × Unit Category` point valuation chart, 1-year point banking/carryover expiration rules, point top-up purchase calculator, and external exchange voucher deposit log.

### `TS-08A` — `634 KMK` HOA Annual Operating Budget & Share Apportionment Studio (`Workspace`)
* **Purpose:** Builds the statutory Condominium Operating Project (*İşletme Projesi*) for the HOA (*Site Yönetimi*) Manager and CFO.
* **Core Statutory Apportionment & Finality Rules (`KMK Art. 20 & Art. 37`):**
  * Separates **Equal Per-Unit/Period Expenses** (`Security, Concierge, Site Management Staff` — apportioned equally per period share) from **Land-Share (*Arsa Payı* / $m^2$) Proportional Expenses** (`Structural Insurance, Roof/Facade Reserve, Common Plant Maintenance` — apportioned by deeded *Arsa Payı* × integer period share fraction).
  * **Statutory `KMK Art. 37` Notification & 7-Day Objection Finality Tracker:** Tracks official service of the *İşletme Projesi* to owners (`Registered Mail / KEP / Verified Electronic Signature`), logs any owner objection submitted within the statutory **7-day objection window** for Board/General Assembly resolution, and transitions unobjected budgets to `FINALIZED_ENFORCEABLE_DEBT (Kesinleşmiş İşletme Projesi — İİK Art. 68 Belgesi)` before locking annual *Aidat* schedules into `TS-08B`.

### `TS-08B` — HOA *Aidat* Billing, Dual Fiscal Mode, Delay Compensation & Arrears Ledger (`Workspace`)
* **Purpose:** Manages *Aidat* accruals, statutory late-payment penalties, bulk collections, and check-in arrears prompts (`2-way synced with Logo REST API`, pulling bank wire collections from `Logo`).
* **Core Statutory & Fiscal Logic:**
  * **Dual HOA Fiscal Regime (`Configured per Entity in EXEC-04C`):**
    1. **`Mode 1 — Non-KDV 634 KMK Site / Devremülk Yönetimi`:** Issues statutory **HOA Maintenance Fee Receipts (*Aidat Tahsilat Makbuzu*)** without `KDV` and posts to the HOA `Logo` company ledger.
    2. **`Mode 2 — Commercial Management Company VKN (*Yönetim A.Ş.*)`:** Issues commercial **`e-Fatura / e-Arşiv`** with applicable `KDV` (separating pure common-expense pass-throughs from management service fees) under the Management Company's `VKN`.
  * **Statutory `634 KMK Art. 20` Simple Delay Compensation (*Gecikme Tazminatı*):** Automatically computes statutory **simple (non-compounding) monthly delay compensation** (`default 5% per month on unpaid principal Aidat, prorated daily from the exact due date, never charging interest-on-interest, and capped by statutory rules`).
  * **Policy-Toggled Check-In & Election Arrears Gate:** Governed by `EXEC-04C` Admin Policy Toggle (`e.g., if an owner has overdue Aidat > X TRY, prompt the owner at APP-04 / TS-06 / PMS-03 check-in to settle via 3DS Pay-by-Link or auto-offset via TS-10 Rental Pool Mahsup`).

### `TS-10` — Owner Rental Pool (*Kiralama Havuzu*), Tri-Party *Aidat Mahsup* & Payout Console (`Workspace`)
* **Purpose:** End-to-end consignment, revenue tracking, debt offset (*Mahsup*), tax withholding, and owner payout engine.
* **5-Step Automated Rental Pool Pipeline:**
  1. **Inventory Release to Hotel CRS/OTAs:** Once an owner signs the digital Rental Pool Consignment & Tri-Party *Aidat Mahsup* Mandate (`via APP-04 or TS-06`), `TS-10` unlocks the unit-period on `PMS-01` and pushes availability to `PMS-11` (OTAs), `WEB-01`, and `PMS-02`.
  2. **Realized Revenue & Deduction Waterfall:** Aggregates gross room revenue earned during the consigned period (supporting either `Individual Unit Actual Revenue` or `Category Pool Pro-Rata Revenue` per contract) and deducts:
     $$\text{Net Pool Distributable} = R_{\text{gross}} - \text{OTA/Agency Comm} - \text{Turnover HK Fee} - \text{Operator Mgmt Share \%}$$
  3. **Automated Tri-Party *Aidat* & Utility Debt Offset (*Aidat Mahsup*):**
     * Executed under the owner's signed **Tri-Party Assignment & Offset Mandate (*Alacak Temliki ve Mahsup Talimatı* between Owner, Hotel Operator VKN, and HOA Entity)**: before paying cash out to the owner, `TS-10` checks the owner's `TS-08B` (*Aidat* ledger) and `TS-09` (Utility sub-meter ledger).
     * Any unpaid *Aidat* or utility balance is **automatically offset (*Mahsup*)** against the owner's Rental Pool payout, clearing the owner's HOA debt (`issuing the corresponding Aidat Makbuzu or e-Fatura`) and generating the inter-company / inter-ledger clearing voucher (`320/336 Owner Payable -> 329/136 HOA Clearing`) for `Logo REST API`.
  4. **Individual vs. Corporate Owner Tax & Fiscal Document Branch:**
     * *Individual Owner (`Gerçek Kişi`):* Generates a statutory **Expense Voucher (`Gider Pusulası`)** and applies configurable income tax withholding (`GVK Art. 70/94 Stopaj` if structured as real-estate rental, or revenue-share classification per `EXEC-04C` legal parameters).
     * *Corporate Owner (`Tüzel Kişi / Şirket`):* Requires and matches an incoming **Corporate `e-Fatura` (`+ 20% KDV`)** from the owner company in `FIN-02` before releasing bank wire payout.
  5. **Per-Payee `Logo REST API` Export (`Muhtasar` Ready):** Pushes the balanced payout and *Aidat Mahsup* accounting vouchers to `Logo REST API` **with complete per-payee identity breakdown (`Owner Name, TCKN/VKN, Address, Gross Rental Share, GVK Stopaj Rate & Amount, Aidat Mahsup Deducted, Net Bank IBAN Payout`)** so `Logo` can generate the monthly statutory `Muhtasar ve Prim Hizmet Beyannamesi` without manual re-entry.

### `TS-11` — Title Deed Transfer (*Tapu Devri*), Secondary Resale & Encumbrance Desk (`Drawer / Mode in TS-01 & TS-03`)
* **Purpose:** Manages initial developer-to-buyer *Tapu* issuance, owner-to-buyer secondary resales, and inheritance transfers.
* **4-Gate Transfer Readiness Validator:** Blocks transferring a unit-period share from `Seller` to `Buyer` until all 4 gates are green:
  1. **`Gate 1 — Contract Matured`:** Passed 14-day cooling-off (`TS-04`).
  2. **`Gate 2 — Promissory Notes / Purchase Price Cleared`:** `0.00` unpaid notes in `TS-05` (or formal buyer debt assumption approved in `EXEC-03`).
  3. **`Gate 3 — Zero HOA Aidat & Utility Arrears (`Borcu Yoktur Yazısı`)`:** `0.00` overdue balance in `TS-08B` and `TS-09`, automatically generating the signed **HOA Clearance Certificate (*Aidat Borcu Yoktur Belgesi*)**.
  4. **`Gate 4 — Future Reservation / Rental Pool Handover`:** Transfers or resolves any future booked stays (`TS-06`) or active Rental Pool consignments (`TS-10`), logs the *WebTapu* registration number, and links the new owner's `PMS-09` Golden Profile.

### `TS-12` — `634 KMK Art. 31` General Assembly Quorum, Proxy & Voting Tally Console (`Drawer / Mode in TS-08A`)
* **Purpose:** Automates legal quorum verification, proxy (*Vekaletname*) cap math, and resolution voting at annual Condominium / *Devremülk* General Assemblies (*Kat Malikleri Genel Kurulu*).
* **Statutory `634 KMK Art. 31` Mathematical Engine:**
  * **Dual Quorum Tracker (1st Meeting):** Tracks both **Number of Owners (`> 50%`)** and **Land Share (*Arsa Payı* `> 50%`)** present in person or by valid proxy.
  * **1/3 (`33.33%`) Single-Owner Cap:** Regardless of how many unsold or deeded shares a single person or developer company owns, their maximum voting weight is automatically capped at **$\frac{1}{3}$ (`33.33%`) of total votes** (fractions truncated downward per statutory rule).
  * **5% / 2-Proxy Representation Cap:** Automatically blocks any proxy holder (`Vekil`) from representing more than **2 votes** (if total units $\le 40$) or **5% of total votes** (if total units $> 40$).
  * **Conflict-of-Interest Abstention Filter (`KMK Art. 31/son`):** When voting on Management Release (*İbra*) or audit of a specific board member/operator, automatically excludes that party's own shares from the eligible voting tally.

---

## 3. Direct Cross-Linked Screens Detailed with Cluster 3B (`TS-09` & `APP-04`)

### `TS-09` — Apartment & Retail Utility Sub-Meter Billing Console (`Workspace — Cross-Linked with Dept 08`)
* **Purpose & Users:** Calculates exact check-in vs. check-out heating (`Calorimeter kWh`), electricity (`kWh`), and hot/cold water (`m³`) consumption for *Devremülk* owner stays, long-stay residences, and commercial retail tenants (`FIN-17`).
* **Dual Reading Modes (Zero Invented IoT Dependency):**
  1. **Automated M-Bus / Gateway Import Mode:** If the block has networked utility sub-meters (verified with Narven), pulls the meter index automatically upon `PMS-03` check-in and `PMS-03-OUT` checkout.
  2. **Mobile Photo-Verified Manual Mode:** Housekeeping (`OPS-02`) or Technical Runner (`OPS-05`) snaps a photo of the apartment meter display on their smartphone; mobile OCR reads the digits (with manual confirmation) and attaches the timestamped meter photo to the folio charge (`eliminating checkout meter disputes`).
* **Statutory Cost-Reflection (*Gider Yansıtma*) vs. HOA Apportionment (`EPDK` Compliant):** Because unlicensed electricity/utility resale at a commercial markup is restricted under Turkish `EPDK` energy market rules, `TS-09` calculates utility recoveries strictly as **Cost-Reflection (*Birebir Gider Yansıtma*)** at the exact effective distributor invoice unit cost (`or HOA KMK Art. 20 common plant heat/water expense apportionment`), separating common-area maintenance recovery into its own line and routing the charge to the appropriate `seller_vkn_id` Folio Window (`PMS-05`) or monthly tenant invoice (`FIN-17`).

### `APP-04` — Timeshare (*Devremülk*) & Residence Owner Self-Service Portal (`Workspace — Cross-Linked with Dept 18`)
* **Purpose & Users:** Dedicated mobile and web portal for *Devremülk* and Residence Owners (`accessible inside the unified Resort App or via Web Browser`).
* **Key Self-Service Workflows:**
  1. **My Deeds & *Dönem Takvimi* Viewer:** Displays the owner's deeded `Block / Unit / Period` shares and the upcoming 5-year **Period Calendar (*Dönem Takvimi*)** dates (`from TS-01`).
  2. **1-Tap Annual Election & Tri-Party Mandate Wizard:** Lets the owner choose: **`[Confirm My Stay]`**, **`[Request Split-Period / Split-Week]`**, **`[Issue Misafir Kullandırım Guest Authorization QR (with Guest Name & TCKN/Passport)]`**, **`[Book Owner Day-Use (Günübirlik) Visit]`**, **`[Convert to ClubPoints]`**, or **`[Consign Period to Rental Pool & Sign Tri-Party Aidat Mahsup Mandate (TS-10)]`**.
  3. **Transparent Rental Pool & *Aidat Mahsup* Statement:** Live view of consigned period occupancy, gross revenue, itemized deductions, *Aidat Mahsup* offset, and payout status (`TS-10`).
  4. **Online *Aidat*, Promissory Note & Utility Payment:** Displays open HOA *Aidat* bills (`TS-08B`), upcoming *Senet* maturities (`TS-05`), and photo-verified stay utility meter readings (`TS-09`) with instant `3D Secure` credit card or bank wire instructions.

---

## 4. Step 3B Verification Summary
* **Total Dept 15 Screens Specified in Step 3B:** **14 / 14 Screens** (`TS-01..08B`, `TS-10..14`), plus complete operational specifications for cross-linked screens `TS-09` and `APP-04`.
* **Next File in Sequence:** [`STEP_3C_FNB_POS_KITCHEN_WMS.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3C_FNB_POS_KITCHEN_WMS.md) (F&B Service, Multi-Concept Touch POS, Course-Paced Kitchen KDS, Culinary, Butchery Sub-Cut Costing, Procurement `WMS`, Blind Receiving, 3-Way Match & Monthly `AvT`).
