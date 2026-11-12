# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 3C: Detailed Functional, Workflow & Screen Specification — Food & Beverage (`F&B`) Service, POS, Culinary, Kitchen (`KDS`), Butchery, Procurement (`WMS`) & Cost Control (`Depts 09, 10 & 14`)

> **Scope of Step 3C (`27 Cataloged Screens across 3 Integrated F&B, Culinary & Supply-Chain Departments`):**
> * **Department 09:** Food & Beverage (`F&B`) Service, Bars, Banquets, Room Service & Markets (`9 Screens: 8 Workspaces + 1 Drawer/Mode`)
> * **Department 10:** Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding (`7 Screens: 7 Workspaces`)
> * **Department 14:** Procurement, Central Warehouse (`WMS`), Receiving & Cost Control (`11 Screens: 7 Workspaces + 4 Drawers/Modes`)

---

## 1. Cross-Cluster Domain Rules, Costing Formulas & Ledger Boundaries

### 1.1 Closed-Loop Recipe, Stock & `AvT` Cost Equation
Unlike standalone POS systems (`Adisyo, SambaPOS`) that remain disconnected from warehouse lots, buffet pans, and staff cafeteria meals, Panoptesh connects `Dept 09 (POS)` + `Dept 10 (Kitchen & Butchery)` + `Dept 14 (WMS)` in a single closed loop:
$$\text{Theoretical Consumption}(s) = \underbrace{\sum_{p} Q_{\text{sold}}(p) \cdot \text{BOM}(p,s)}_{\text{POS & Room Service}} + \underbrace{\sum_{b} Q_{\text{pan}}(b) \cdot \text{BOM}(b,s)}_{\text{Buffet & Banquets (FNB-05/BEO)}} + \underbrace{Q_{\text{staff}}(s)}_{\text{Staff Meals}} + \underbrace{Q_{\text{ikram}}(s)}_{\text{Officer & OPC Gifts}} + \underbrace{Q_{\text{waste}}(s)}_{\text{Post-Fire & Spoilage}}$$
* **Actual Consumption ($A_s$):**
  $$A_s = \text{OpeningInventory}(s) + \text{NetPurchases}(s) \pm \text{InterDepotTransfers}(s) - \text{ClosingPhysicalCount}(s)$$
* **Unexplained Shrinkage / Variance ($\Delta_s$ in `WMS-08`):**
  $$\Delta_s = A_s - \text{Theoretical Consumption}(s)$$

### 1.2 Pre-Fire vs. Post-Fire Void & Internal Consumption (*İç Tüketim / İkram*) Accounting
1. **`PRE_FIRE_VOID` (`Before Kitchen Prep Starts`):** Cancels the line item before station preparation; `0` stock depletion, `0` cost impact.
2. **`POST_FIRE_VOID_WASTE` (`After Kitchen Prep Starts`):** Requires Captain/Outlet Manager PIN (`governed by EXEC-04C Policy Toggle`) and mandatory reason code (`Guest Changed Mind, Overcooked, Dropped, Wrong Modifier`). Reverses the guest bill to `0.00` while **depleting the dish's nested Recipe BOM (`WMS-05`) into the `Kitchen Waste Ledger`**.
3. **Internal Departmental Consumption & Marketing *İkram* Chargebacks (`FNB-12 / TS-13`):**
   * When an executive hosts a guest (*Müdüriyet İkram*), a department orders internal refreshments (*İç Tüketim*), or a Timeshare prospect redeems an OPC Tour Gift Voucher (`TS-13`), the POS check closes to an **`INTERNAL_CONSUMPTION / IKRAM`** tender code.
   * **Accounting Impact:** Does **NOT** inflate guest F&B sales revenue; instead, it credits F&B Inventory (`150`) and debits the **receiving department's USALI promotional/representation expense account (`740 / 760 / 770`) at actual accounting recipe cost (`Weighted Average / FIFO`)** (`tracking promotional KDV rules per EXEC-04C`).

### 1.3 Physical `FEFO` Picking vs. Accounting Cost Valuation (`Weighted Average / FIFO`) & `Logo REST API` Boundary (`Rule 4`)
* **Strict Separation of Physical Shelf Picking (`FEFO`) from Financial Cost Valuation (`VUK Art. 274`):**
  * **Physical Picking Order (`FEFO`):** In `WMS-04`, warehouse pickers and kitchen stores always issue the physical lot with the **earliest expiration date (`SKT`) first (`First-Expired, First-Out`)** to prevent food spoilage.
  * **Accounting Cost Valuation (`Weighted Average Cost [Hareketli Ağırlıklı Ortalama]` or `FIFO`):** For financial costing (`WMS-05` recipe cost, `WMS-08` `AvT`, and `Logo` GL exports), inventory depletion is valued using the resort's statutory valuation method configured in `EXEC-04C` (**default: Moving Weighted Average Cost [*Hareketli Ağırlıklı Ortalama Maliyet*] or `FIFO`**, matching `Logo`'s statutory setting).
* **Sub-Ledger Boundary with `Logo REST API`:** Panoptesh `WMS-04` is the sole physical SKU/lot/expiry sub-ledger (`handling Case -> Kg -> Liter -> Gram -> Portion conversions`). To prevent unit-conversion rounding errors inside `Logo e-Defter`, Panoptesh pushes **3-Way Matched Purchase Invoices (`WMS-03`)** mapped to `Logo` `150` main/sub-group GL accounts and exports **Monthly Consumption & Cost-of-Sales (`150 -> 740`) Summary Vouchers (`from WMS-08`)** via `Logo REST API`.

---

## 2. Department 09: Food & Beverage (`F&B`) Service, Bars, Room Service & Markets (`9 Screens`)

### `FNB-01` — Multi-Concept Touch Table & Counter POS (`Workspace`)
* **Purpose & Users:** High-speed touch terminal and handheld waiter PWA for Table-Service Restaurants, À-la-Carte Venues, Pool/Beach Bars, Cafes, and Fast-Counter Outlets (`running at <2ms on the Local Facility Edge Server`).
* **UI Layout & Core Operational Rules:**
  1. **Interactive Floorplan & Table State Map:** Color-coded tables showing seated duration, active course (`Course 1 Appetizer Fired, Course 2 Main Holding`), VIP/Owner badge, and bill printed state.
  2. **Wristband / Room Tap & Atomic Edge Wallet Authorization:**
     * Tapping a guest's MIFARE `DESFire EV3` wristband (`PMS-04`) immediately queries the **Local Facility Edge Server (`single atomic source of truth for spend balances`)** and loads:
       * Guest Name, Room #, `stay_id`, Photo, Age in Completed Months ($M < 216$ triggers a hard-block on alcoholic beverage PLUs), and **Active Board/Package Entitlement (`BB, HB, FB, AI, Day-Pass, Devremülk Owner Discount Tier`)**.
       * **Wallet Mode:** Shows either available `Post-Paid Room Credit / Parental Child Spend Cap` or `Pre-Paid Cashless Wristband Wallet Balance` (with an encrypted offline MIFARE pocket cap for remote forest kiosks if Wi-Fi drops).
       * **Pre-Paid Wristband Fiscal Point:** While top-up at `PMS-04 / SPA-01` is recorded as a non-KDV `340/380` stored-value liability (`Avans`), spending the wristband balance at `FNB-01` triggers the **statutory fiscal sale and `KDV` recognition (`10% Food vs. 20% Alcohol`)** under the outlet's `seller_vkn_id`.
  3. **Policy-Toggled Severe Allergy Guard (`Engine 7`):**
     * If any seated guest at the table has a severe food allergy on their `PMS-09` profile (`e.g., Peanut, Shellfish, Celiac Gluten, Dairy`) and the waiter taps a PLU whose nested Recipe BOM (`WMS-05`) or active received vendor lot (`WMS-02`) contains that allergen:
     * **Default Policy (`SUPERVISOR_PIN_OVERRIDE` or `WARNING_WITH_CLEAN_TICKET`):** Flashes a high-contrast red allergen alert (`"WARNING: Guest in Room 302 has SEVERE PEANUT ALLERGY"`). If ordered for a non-allergic table companion, the waiter taps **`[Companion Order — Route to Clean-Station KDS]`**, which prints/displays a flashing red **`ALLERGY TABLE — CLEAN UTENSILS`** banner on `FNB-02`.
  4. **Course Pacing, Seat Splitting, `GMP-3 YN ÖKC` Pairing & Effective-Dated `e-Adisyon`:**
     * Groups items by `Seat 1..N` and `Course 1 / 2 / 3 / Beverage`, supporting `Hold / Fire Course 2`, `Table Transfer`, `Waiter Transfer`, and `Split Check (by Seat, by Item, or Equal 1/N)`.
     * **Fiscal Hardware & `e-Adisyon` Compliance:** Fixed cashier terminals pair over wired LAN via **`GMP-3` protocol** with the table's fiscal `YN ÖKC` (`or certified VUK 507 e-Belge POS`), while handheld waiter PWAs fire orders to `FNB-02` and route check settlement to the station's paired `YN ÖKC / EFT-POS`. Where an outlet meets the GİB turnover threshold (`configured via effective-dated toggle in EXEC-04C`), opening a table check automatically generates the statutory **GİB `e-Adisyon` (`ETTN`)** linked to the final `YN ÖKC` receipt or `e-Fatura / e-Arşiv`.

### `FNB-10` — Restaurant Host Reservation, Meal-Plan Check & À-la-Carte Quota Console (`Workspace`)
* **Purpose:** Entrance podium tablet for Restaurant Hosts/Hostesses at Main Buffet and Specialty À-la-Carte restaurants.
* **Key Functions:**
  * **Main Buffet Wristband EntitleCheck:** Fast tap-to-enter podium screen showing whether the arriving guest's wristband includes the current meal period (`Breakfast / Lunch / Dinner`). If a `BB` guest enters for Dinner, offers 1-tap **`[Charge Walk-In Buffet Price to Room / Wristband]`** or **`[Upgrade Stay to HB (PMS-02-RES)]`**.
  * **À-la-Carte Free-Visit Quota Validator:** Enforces resort stay rules (`e.g., All-Inclusive guests staying >= 7 nights receive 1 complimentary Specialty À-la-Carte reservation; additional visits carry a 15 EUR cover charge`), manages 15-minute seating pacing, and pre-alerts the kitchen to arriving VIPs and severe allergies.

### `FNB-03` — Minimarket, Deli & Weighed-Item Retail POS (`Workspace`)
* **Purpose:** Barcode-driven retail checkout terminal for on-campus resort supermarkets, delis, bakeries, and butcher counters (`a signature revenue center at residence/Devremülk resorts like Narven`).
* **Key Functions:**
  * **Configurable `EAN-13` & Scale Barcode Parser Profiles (`Prefix 20–29`):** Scans standard retail barcodes plus **configurable deli/butcher scale barcode templates (`Prefix 20–29: 2+5+5+1 Weight-Embedded, 2+6+4+1 Weight-Embedded, or Price-Embedded Check-DigitVerified`)**, automatically extracting the exact SKU code and gram weight/price.
  * **Statutory `Law No. 4250` Retail Alcohol Hours (`22:00–06:00`) & `< 18` Age Guard:** While licensed table-service bars (`FNB-01`) operate under tourism restaurant licensing, `FNB-03` (`Minimarket / Packaged Retail`) enforces a **Protected Statutory Guard (`Engine 7 — Tier 2`)** that **hard-blocks scanning packaged alcoholic beverages between `22:00 and 06:00`** (`per Law No. 4250 Art. 6`) and blocks any alcohol/tobacco sale to a wristband/guest with completed months $M < 216$ (`under 18 years old`).
  * Applies *Devremülk* Owner loyalty discount tiers (`if configured in FNB-11`), settles via Wristband Room Charge, Pre-Paid Wristband Wallet, or `GMP-3 YN ÖKC`, and depletes the Minimarket retail depot in `WMS-04`.

### `FNB-06` — Bar Stock, Open-Bottle & Pour Variance Console (`Workspace`)
* **Purpose:** Pragmatic beverage cost control console for the Bar Manager, Head Bartender, and Cost Controller (`100% operable with standard visual 10th-of-bottle / barcode / manual weight entry — zero invented sensor/Coravin lock-in`).
* **Key Functions:**
  * **Shift-Handover Par & Open-Bottle Count:** Bartenders record opening/closing full bottle counts and open-bottle tenths (`0.1 to 0.9` or standard gram weight if a counter scale is used) on tablet in under 3 minutes.
  * **Pour Variance Scorecard:** Compares actual shift liquor/wine/beer depletion (`Opening + Store Transfers - Closing`) against theoretical POS cocktail/drink recipes sold (`FNB-01`), ranking variance by spirit category and shift.

### `FNB-07` — Waiter / Cashier Shift Close, Tip Pool & Cash Drop Console (`Workspace`)
* **Purpose:** End-of-shift server and outlet cashier checkout screen.
* **Key Functions:**
  * **Open-Table Handover Gate:** Prevents a waiter from closing their shift until all open tables are settled or formally transferred to an oncoming waiter's PIN.
  * **Policy-Toggled Blind Cash Count & Non-KDV `TIP_LIABILITY` Separation:** For cash-accepting outlets, cashier enters physical cash by denomination (skipped automatically in 1 click for 100% cashless wristband outlets), reconciles `EFT-POS` Z-slips, and isolates voluntary credit-card/folio tips into a dedicated **Non-KDV `335/360 TIP_LIABILITY` Clearing Account** (`feeding HR-07 without inflating 600 F&B revenue or 391 KDV`), generating the General Cashier (`FIN-12`) drop slip.

### `FNB-09` — In-Room Dining (`Room Service`) Delivery & Tray-Pickup Tracker (`Workspace`)
* **Purpose:** Coordinates phone and `APP-06` room-service orders from kitchen prep to corridor tray retrieval.
* **Key Functions:** Displays prep-to-delivery SLA countdown (`e.g., 35 mins for hotel rooms, 45 mins for forest villas`), assigns barcoded trolleys/warming boxes to runners, logs delivery timestamp at room door, and receives **1-tap Guest App `[Clear My Tray]` notifications (`APP-06`)** or triggers automatic 2-hour corridor sweep tasks.

### `FNB-11` — POS Menu, PLU, Modifier, Happy-Hour & KDS Routing Configurator (`Workspace`)
* **Purpose:** Central enterprise menu configurator (`Simphony EMC` / `ElektraWeb POS Tanımları` equivalent).
* **Key Functions:**
  * Manages PLU items, multi-language names/descriptions (`pushed to APP-06 & QR menus via CMS-01`), forced/optional cooking modifiers (`Rare/Med/Well, No Onion, Extra Side`), and KDS station routing (`Grill, Cold, Pastry, Bar`).
  * **Dynamic Price Tier Matrix:** Configures time-scheduled `Happy Hour` prices, `All-Inclusive Included (0.00)` vs. `Extra Premium` tags, `*Devremülk* Owner Discount %`, and statutory `KDV` rates (`10% Food/Soft Drink vs. 20% Alcoholic Beverage`).

### `FNB-12` — Outlet End-of-Day (`Z-Report`), Void/Comp & Internal Consumption Console (`Drawer / Mode in FNB-01 & FNB-11`)
* **Purpose:** Reconciles daily outlet operations for the Outlet Manager and Morning Income Auditor (`PMS-10-IA`).
* **Key Functions:** Summarizes gross/net sales by meal period, payment method, meal-plan allowance drawdown, waiter, and PLU family; lists all `PRE_FIRE` and `POST_FIRE_VOID_WASTE` events; and generates the **Internal Departmental Consumption & Marketing *İkram* Chargeback Journal** (`allocating Officer Checks, Dept Refreshments, and TS-13 OPC Tour Gifts to their respective USALI cost centers at recipe cost`).

### `FNB-13` — All-Inclusive (`AI`) & Buffet Cost-Per-Guest Consumption Monitor (`Workspace`)
* **Purpose:** Gives the F&B Director, Executive Chef, and Cost Controller complete visibility into open-buffet and All-Inclusive F&B cost where items are not rung at individual prices.
* **Logic:** Combines `FNB-10` buffet diner headcounts, `FNB-05` kitchen pan replenishments (`less weighed leftovers`), and zero-priced AI bar pours (`FNB-01`) to compute **Daily Food & Beverage Cost Per Occupied Guest (`CPG`)** by meal period and guest nationality/segment mix.

---

## 3. Department 10: Culinary, Main Kitchen, Butchery, Pastry & Stewarding (`7 Screens`)

### `FNB-02` — Multi-Station Kitchen Display (`KDS`) & Pass Expo (`Workspace`)
* **Purpose & Users:** Wall-mounted touch/bump-bar screens at Grill, Fish, Hot, Cold Larder, Pastry, Banquet, and Pass Expo stations.
* **Core Operational Logic:**
  1. **Course-Paced Target Prep Delay Firing:**
     * When a table orders a `20-minute Ribeye Steak` and an `8-minute Grilled Sea Bass` on Course 2, `FNB-02` immediately fires the Ribeye on the `Grill KDS` while holding the Sea Bass on the `Fish KDS` in `HOLD_SYNC (Fire in 12:00)` so both plates finish at the exact same minute for the Pass Expo.
  2. **Flashing Red `ALLERGY CLEAN-STATION` Protocol Tickets:**
     * Any order flagged by `FNB-01` or `APP-06` with a guest severe allergy renders with a high-contrast crimson border, audible chime, and explicit allergen exclusion checklist (`"NO PEANUT / CLEAN PAN & TONGS REQUIRED"`), requiring Sous Chef / Expo tap verification before bump.
  3. **1-Tap `86 Item` / Portion Countdown:** Allows the Expo or Sous Chef to set live remaining portion counts (`e.g., 14 portions of Lamb Shank left`), updating all waiter `FNB-01` terminals and `APP-06` menus in real time.

### `WMS-10` — Forecast-Driven Kitchen Production & Daily Prep-List Planner (`Workspace`)
* **Purpose:** Eliminates over-production and buffet food waste by translating hotel occupancy into exact station prep quantities.
* **Formula:** Pulls tomorrow's expected PMS Adult + Child headcount by meal plan (`BB, HB, FB, AI` from `PMS-01`), historical buffet consumption ratios per guest (`from FNB-13`), and confirmed Banquet `BEO` covers (`from PMS-13B`), automatically generating:
  1. **Station-by-Station Daily Prep Sheets** (`Cold Kitchen, Hot Kitchen, Butchery, Bakery/Pastry`).
  2. **1-Click Central Warehouse Store Pull Requisition (`feeding WMS-01A / WMS-04`)** net of current kitchen cold-room on-hand stock.

### `FNB-05` — Buffet Replenishment, Pan Counter & Diner Flow Monitor (`Workspace`)
* **Purpose:** Tablet interface linking the Buffet Runner on the restaurant floor with the Hot/Cold Kitchen during service.
* **Key Functions:** Displays live diner entrance flow (`from FNB-10`), allows 1-tap **`[Request Refill: GN 1/1 Beef Stroganoff — 25% Left]`** to the Kitchen KDS, counts total `GN` pans issued to the buffet line, and records **End-of-Service Usable Chiller Return vs. Spoilage/Waste Weight** (`feeding WMS-08 AvT and FNB-13`).

### `WMS-05` — Nested Recipe BOM, Allergen Matrix & Menu Engineering Studio (`Workspace`)
* **Purpose:** Central culinary engineering and food-costing studio for the Executive Chef, Cost Controller, and Dietitian.
* **Core Capabilities:**
  * **Multi-Tier Nested BOM Tree:** `Raw SKU (WMS-11) -> Prep Sub-Recipe (e.g., Demi-Glace Sauce, Burger Brioche Bun) -> Final Plated Dish or Buffet GN Pan`, incorporating both **Butchery/Trim Yield %** and **Cooking Shrinkage %** to compute live cost per portion from `WMS-04` accounting valuation (`Weighted Average Cost / FIFO`).
  * **Automatic 14-Major-Allergen Rollup (with Vendor-Brand / Lot Override) & Buffet Label Printer:** Tagging an allergen (`Gluten, Crustaceans, Eggs, Fish, Peanuts, Soy, Milk, Tree Nuts, Celery, Mustard, Sesame, Sulphites, Lupin, Molluscs`) on any raw ingredient in `WMS-11` or on a **specific vendor-brand / received dock lot in `WMS-02`** (`including Precautionary Allergen Labeling / "May Contain Traces" flags`) automatically takes the **strict union** across active lots and propagates up through every sub-recipe and final dish, syncing to `FNB-01`, `APP-06`, and printing **bilingual (`TR/EN/DE/RU/AR`) Buffet Dish Allergen Tent Cards**.
  * **Kasavana-Smith Menu Engineering Matrix:** Plots every menu item across `Popularity (Volume Sold)` vs. `Contribution Margin (Sale Price - Recipe Cost)` into **`Stars`, `Plowhorses`, `Puzzles`, and `Dogs`**.

### `WMS-06` — Butchery Carcass Yield & Sub-Cut Cost Allocation Console (`Workspace`)
* **Purpose:** Solves the meat/fish breakdown costing problem where a resort buys whole/half carcasses or primal cuts (`e.g., 120 kg Beef Hindquarter @ 450 TRY/kg`) and breaks them down into Tenderloin (*Bonfile*), Ribeye (*Antrikot*), Striploin (*Kontrfile*), Ground Beef (*Kıyma*), Bones, and Unusable Fat Trim.
* **Relative Market-Value Cost Allocation Formula:**
  * Rather than assigning the same flat `450 TRY/kg` average cost to both prime *Bonfile* and *Kıyma* (which distorts steakhouse vs. staff-meal food cost), `WMS-06` weighs each yielded sub-cut ($w_i$) and allocates the parent lot's total purchase cost ($C_{\text{total}}$) proportionally to each sub-cut's reference market value multiplier ($m_i$):
    $$\text{Allocated Unit Cost}(i) = \frac{C_{\text{total}} \cdot m_i}{\sum_{j} w_j \cdot m_j}$$
  * Depletes the parent carcass lot in `WMS-04`, creates barcoded `FEFO` sub-cut lots in the Butchery Cold Room, and tracks butcher yield variance against standard carcass benchmarks.

### `WMS-07` — Daily Food Safety (`HACCP`), Cold-Room & `72h` Witness Sample (*Şahit Numune*) Suite (`Workspace`)
* **Purpose:** Digital food-safety compliance workbench for the Food Engineer / Dietitian and Executive Sous Chef.
* **Key Functions:**
  * **Mandatory `72-Hour` Witness Sample (*Şahit Numune*) Registry:** Generates timestamped QR labels for sterilized sample jars taken from every buffet/banquet dish (`logging Dish Name, Meal Period, Chef, Storage Fridge, and automatic 72-hour retention countdown before disposal unlock`).
  * **Cold-Room, Cooking, Blast-Chiller & Frying-Oil Logs:** Scheduled manual thermometer/polar-compound entry checklists (with optional Bluetooth/BMS probe import if installed on site) and corrective-action workflows.

### `FNB-14` — Stewarding Operating-Equipment (`OE`) Par, Breakage & Chemical Log (`Workspace`)
* **Purpose:** Controls non-food operating equipment (`Porcelain plates, Crystal glassware, Silverware, Chafing dishes`) and dishwashing hygiene.
* **Key Functions:** Tracks outlet par counts, logs shift breakage/loss by cause (`Waiter Drop, Dish Room, Banquet Loss`), monitors dishwasher rinse-temperature & chemical dosing checks, and generates reorder requisitions (`WMS-01A`).

---

## 4. Department 14: Procurement, Central Warehouse (`WMS`), Receiving & Cost Control (`11 Screens`)

### `WMS-01A` — Departmental Purchase Requisition & Store Pull Request Console (`Workspace`)
* **Purpose:** Unified internal ordering screen used by all 20 departments to request goods.
* **Dual Request Routing:**
  1. **`Store Pull / Inter-Depot Requisition (*Ambar Çıkış Talebi*)`:** Requests stock already on hand in the Central Warehouse (`Main Store -> Main Kitchen / Bar / Housekeeping / Technical`).
  2. **`External Purchase Requisition (*Satınalma Talebi*)`:** Requests purchasing items not in stock or below par, checking departmental monthly budget (`FIN-09`) and routing through configured approval tiers (`EXEC-03`) to `WMS-01B`.

### `WMS-01B` — Purchasing RFQ, 3-Quote Bid Matrix & Purchase Order (`PO`) Studio (`Workspace`)
* **Purpose:** Commercial procurement workbench for the Purchasing Director and Category Buyers.
* **Core Capabilities:**
  * **1-Click Supplier RFQ Dispatch:** Bundles approved requisitions by category (`Meat, Produce, Dry Goods, Beverages, HK Chemicals, Technical Spares`) and dispatches secure web quote links (`via Email/WhatsApp`) to approved vendors (`WMS-11`).
  * **Payment-Term Normalized 3-Quote Comparison Matrix:**
    * In high-inflation/interest environments, a `100 TRY Cash` quote is not directly comparable to a `108 TRY 60-Day Credit` quote.
    * `WMS-01B` normalizes all vendor bids to **Net Present Cash-Equivalent Cost (`NPV`)** using the resort's monthly cost-of-capital rate (`configured in EXEC-04C`):
      $$\text{NPV Unit Cost} = \frac{\text{Quoted Price}}{(1 + r_{\text{daily}})^{\text{CreditDays}}}$$
    * Highlights the true lowest-NPV bidder per line item, enforces the policy-toggled **3-Quote Rule** (`or requires Reason Code + Maker-Checker approval in EXEC-03 for sole-source selection`), and issues the formal Purchase Order (`PO`).

### `WMS-02` — Blind Receiving Dock, Cold-Chain, `e-İrsaliye Yanıtı` & Lot Barcode Console (`Workspace`)
* **Purpose:** Rugged tablet interface at the resort receiving dock (`Tesellüm`).
* **Core Operational Controls:**
  1. **Policy-Toggled Blind Receiving Mode (`Engine 7`):**
     * When a supplier truck arrives (`dispatched from Main Gate SEC-03`), the Receiving Clerk sees the approved PO's **SKU list and Units of Measure, while Ordered Quantities and Prices are masked (`BLIND`)**.
     * This forces the clerk to physically weigh/count every crate rather than rubber-stamping the supplier's delivery note.
  2. **Mandatory Cold-Chain, Hygiene & Vendor-Brand Allergen Label Gate:**
     * For chilled (`+0°C..+4°C`) and frozen (`\le -18°C`) SKUs, requires entering truck and core product temperature + expiry date (`SKT`). If a substitute brand/lot arrives, prompts the clerk to confirm or update the vendor-brand's 14-allergen / trace-allergen tags (`immediately propagating to WMS-05 and FNB-01`). Out-of-range temperatures trigger an immediate Rejection / `RTV` workflow (`WMS-09B`) or Dietitian (`WMS-07`) override.
  3. **Automated GİB `e-İrsaliye Yanıtı` (Electronic Delivery Note Receipt Advice):**
     * Upon dock acceptance or partial rejection, generates and transmits the statutory **GİB `e-İrsaliye Yanıtı` (`Full Acceptance / Partial Acceptance with Accepted vs. Rejected Quantities / Full Rejection` within the statutory 7-day window)** via `FIN-02` before any return `e-İrsaliye` is required.
  4. **`FEFO` Lot Barcode Label Printer:** Prints waterproof lot/expiry labels (`SKU + Lot ID + Received Date + Expiry Date [SKT]`) as goods move into Central Warehouse racks.

### `WMS-03` — Automated 3-Way Match (`PO <-> Receiving <-> e-İrsaliye / e-Fatura`) (`Workspace`)
* **Purpose:** 3-column financial control workbench for the Cost Controller and AP Accountant before payables are pushed to `Logo REST API`.
* **3-Column Comparison Engine:**
  * **`Column 1: Approved Purchase Order (WMS-01B)`** (`Ordered Qty × Contracted/PO Unit Price × Payment Terms`)
  * **`Column 2: Physical Dock Receiving Slip & e-İrsaliye Yanıtı (WMS-02)`** (`Actual Accepted Weight/Count`)
  * **`Column 3: Supplier Inbound e-İrsaliye & e-Fatura (FIN-02)`** (`Billed Qty × Billed Unit Price × KDV`)
* **Automated Resolution:**
  * Within configured tolerance (`e.g., ±1% weight variance on fresh produce, 0.00% price variance`): Marks `3-WAY_MATCH_VERIFIED` for 1-click export to **`Logo REST API` (`FIN-13`)**.
  * Price or quantity overcharge: Blocks payment voucher export and opens a 1-click **Commercial `e-Fatura Red` (`within 8 days`), `e-İrsaliye Yanıtı` partial rejection, or Price-Difference Return Invoice (`Fiyat Farkı / İade e-Faturası` in `WMS-09B`)**.

### `WMS-04` — Multi-Depot `FEFO` Physical Stock Ledger, Wine Bin & Inter-Depot Transfers (`Workspace`)
* **Purpose:** Real-time multi-warehouse inventory matrix (`Main Dry Store, Cold Rooms, Freezer, Butchery, Wine Cellar Bins, Main Kitchen, Specialty Kitchens, Bars 1..N, Minimarket, Housekeeping Store, Spa Store, Technical Spare Parts Store`).
* **Core Logic:**
  * **Strict `FEFO` (First-Expired, First-Out) Physical Picking + Moving Weighted Average / `FIFO` Accounting Valuation:** When picking store requisitions (`WMS-01A`), directs the warehouse picker to the physical lot with the earliest expiration date (`SKT`) first and alerts on lots approaching expiry (`T-15d / T-7d`) so the Executive Chef can incorporate them into daily menus (`WMS-10`), while maintaining the statutory `Weighted Average Cost / FIFO` unit valuation for `WMS-08` and `Logo`.

### `WMS-08` — Monthly Actual vs. Theoretical (`AvT`) Cost Variance & Staff Meal Workbench (`Workspace`)
* **Purpose:** Month-end and mid-month cost control reconciliation studio for the Cost Controller, F&B Director, and CFO.
* **Key Functions:**
  * Compares physical count sheets (`from WMS-12`) against Theoretical Usage (`POS Sold Recipes + Buffet Net Pans + Banquet BEOs + Staff Cafeteria Meals + Officer/OPC İkram + Logged Waste`) valued at the resort's configured accounting cost method (`Weighted Average Cost / FIFO`).
  * Separates **Staff Cafeteria Cost (*Personel Yemeği Maliyeti*)** cleanly from Guest F&B Cost so guest food cost % is never distorted by employee meals.
  * Generates the verified **Monthly Cost-of-Sales (`150 -> 740`) Summary Accounting Voucher** and pushes it via `Logo REST API` (`FIN-01`).

### `WMS-09A` — Spoilage, Expiration & Equipment Breakage Write-Off Console (`Drawer / Mode in WMS-04`)
* **Purpose:** Formal write-off console (*Zayi / Fire Tutanak Ekranı*) capturing photo evidence, lot number, reason code, and Cost Controller / Chef dual sign-off for spoiled or expired goods.

### `WMS-09B` — Return-to-Vendor (`RTV`) & Outbound `e-İrsaliye` Console (`Drawer / Mode in WMS-02 & WMS-03`)
* **Purpose:** Processes dock rejections and post-receiving quality returns, generating the outbound **Return `e-İrsaliye`** and **`e-İade Faturası`** (`synced via FIN-02 and Logo REST API`).

### `WMS-11` — Item Master, UoM Conversions, Vendor-Brand Allergens & Price Contracts (`Workspace`)
* **Purpose:** Master SKU catalog managing 3-tier Unit of Measure (`UoM`) chains (`Purchasing UoM [Case/Sack] <-> Stocking UoM [Kg/Liter/Bottle] <-> Recipe UoM [Gram/cl/Portion]`), base & per-vendor-brand 14-allergen/trace flags, par levels, `Logo` GL account codes (`150.xx / 740.xx`), and contracted supplier price lists (`automatically feeding WMS-01B`).

### `WMS-12` — Mobile Handheld Stock-Take & Cycle-Count App (`Drawer / Mode in WMS-04 & WMS-08`)
* **Purpose:** Offline-capable mobile barcode/QR shelf counting app organized in **Shelf-to-Sheet Physical Rack Sequence** (`so staff walk a storage room from left to right rather than searching an alphabetical list`), with blind-count mode and instant recount flags on high-value variances.

### `WMS-13` — Daily Fresh Perishables Market List (*Günlük Pazar Listesi*) (`Drawer / Mode in WMS-01B`)
* **Purpose:** Rapid daily ordering matrix where the Executive Chef enters tomorrow's fresh fruit, vegetable, fish, and dairy requirements, compares 3 pre-qualified fresh market suppliers side-by-side, and dispatches next-morning dock delivery orders in 1 click.

---

## 5. Step 3C Verification Summary
* **Total Screens Specified in Step 3C:** **27 / 27 Screens** (`Dept 09: 9`, `Dept 10: 7`, `Dept 14: 11`).
* **Next File in Sequence:** [`STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/project_core/STEP_3D_SPA_THERMAL_CLINIC_RECREATION.md) (Thermal Spa, *Aile Banyoları* Turnaround Board, Gender-Segregated Turnstiles, Medical/FTR Cure Clinic, Health Tourism `KDV` Exemption Unbundling, Kids Club Custody, Waivers & Bike/ATV/Sports Rentals).
