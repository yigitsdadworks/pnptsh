# Research 020: F&B Point of Sale (POS), Kitchen Display Systems (KDS), Course Pacing, Table-Service Operations & Resort Grocery/IRD Deep Dive

**Target System**: Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`)  
**Flagship Deployment**: Narven Termal Kasaba (Bolu, Turkey — 450 Apartments/Villas, 7+ F&B Outlets: *Meşe Kafe*, *Lotus Kafe*, *Çam Restoran* Open Buffet, *Nazende A La Carte*, Pool/Thermal Vitamin Bars, *Kasaba Patisserie*, and *Kasaba Market*)  
**Cross-References**: `research004_fnb_pos_erp.md` (Core Fiscal/Payment & Sub-Folio Posting), `research012_kitchen_recipe_costing_wms_procurement_deep_dive.md` (Multi-Level BOM, Yield/Butchery, Daily Buffet Production Sheet, Central WMS).

---

## Section 1: Global & Turkish F&B POS Competitor Matrix (55 Capabilities)

To engineer a unified hospitality F&B and retail platform that eliminates third-party POS silos while outperforming both global hotel POS giants and agile Turkish restaurant systems, we benchmark seven industry leaders:
1. **Oracle MICROS Simphony** (Global Hotel & Enterprise F&B Standard)
2. **Toast POS** (Global Cloud Restaurant & KDS Pacing Benchmark)
3. **SambaPOS** (Turkish/Global Rule-Engine & Custom Automation Leader)
4. **NarPOS** (Turkish Cloud/Hybrid POS, *NarApp* Waiter Handheld & *NarCOST*)
5. **Adisyon (Adisyo)** (Turkish Cloud POS & Multi-Courier/QR Ecosystem)
6. **Arkhe POS (Denge Konuk Ağırlama)** (Turkish Enterprise Hotel/Chain Restaurant POS)
7. **ElektraWeb POS & Restoran Modülü** (Turkish Cloud PMS-Native POS)

### 1.1 Exhaustive 55-Capability Benchmark Matrix

| # | Capability / Feature Domain | Oracle Simphony | Toast POS | SambaPOS | NarPOS | Adisyon | Arkhe POS | ElektraWeb POS | **Panoptesh F&B Engine (Target)** |
| :- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **A** | **Floor Plan, Table & Seat Management** | | | | | | | | |
| 1 | Multi-Zone / Multi-Floor Interactive SVG Canvas | Full | Full | Custom | Full | Basic | Full | Full | **Full (Live Drag, Pinch-Zoom, Thermal Heatmaps)** |
| 2 | Seat-Level Order Assignment (`Seat 1..N` + Child/Highchair) | Native | Native | Scripted | Native | Limited | Native | Native | **Native (`Seat 1..N` + Infant/Allergy Badges)** |
| 3 | Graphical Table Merge (*Masa Birleştirme*) with Auto-Unmerge on Close | Native | Native | Rule-Based | Native | Native | Native | Native | **Native (Virtual Composite Table + Audit Log)** |
| 4 | Table Move (*Masa Taşıma*) Across Zones/Revenue Centers | Native | Native | Native | Native | Native | Native | Native | **Native (Cross-Outlet Transfer + KDS Re-Alert)** |
| 5 | Partial Seat/Guest Transfer to Another Table (*Kişi Aktarma*) | Native | Native | Native | Native | Limited | Native | Native | **Native (Drag Seat Avatar Between Tables)** |
| 6 | Waiter Shift Handover (*Garson Masa Devri* - Bulk & Per-Table) | Native | Native | Rule-Based | Native | Basic | Native | Native | **Native (PIN/NFC Sign-off + Tip Split Ledger)** |
| 7 | Auto Cover Charge (*Otomatik Kuver*) by Pax Count & Outlet Rule | Native | Add-on | Rule-Based | Native | Native | Native | Native | **Native (Pax-Driven + Adult/Child Exempt Rules)** |
| 8 | Live Table State Aging Timer (Seated, Ordered, Main Fired, Check Printed) | Native | Native | Custom | Native | Native | Native | Native | **Native (Color-Coded SLA Ring per Table)** |
| **B** | **Modifiers, Combos, Courses & Check Manipulation** | | | | | | | | |
| 9 | Forced vs. Optional Cascading Modifier Trees (Min/Max Selection) | Native | Native | Order Tags | Native | Native | Native | Native | **Native (Multi-Depth DAG with Conditional Rules)** |
| 10 | Action Prefixes (`NO`, `EXTRA`, `SUB`, `ON THE SIDE`, `LIGHT`) | Native | Native | Order Tags | Basic | Basic | Native | Basic | **Native (Color-Coded KDS Badges + BOM Math)** |
| 11 | Dynamic BOM Gram Multiplier on Modifiers (`EXTRA` = 1.5x WMS Deduction) | EMC Setup | Partial | Custom | NarCOST | No | Native | Partial | **Native (Exact Recipe Multiplier + Upcharge)** |
| 12 | Half-and-Half / Multi-Flavor Item Builder (e.g., 1/2 Pide A + 1/2 Pide B) | Native | Native | Order Tags | Native | Limited | Native | Limited | **Native (Highest/Average Price Rule + Split BOM)** |
| 13 | Course Grouping (`Course 1..4`) with Manual Handheld "Fire Course" (*Marş*) | Native | Native | Scripted | Native | Basic | Native | Native | **Native (1-Tap *Marş Ver* + Rush/Hold Controls)** |
| 14 | Automatic Course Pacing (KDS Holds Short-Prep Items Until Sync Fire Time) | Native | Native | No | No | No | Partial | No | **Native (Cook-Time Backward Scheduling Engine)** |
| 15 | Smart Combo Auto-Bundling (*Otomatik Menü Algılama*) | Native | Promo | Rule-Based | Native | No | Native | Limited | **Native (Cart Graph Matcher Suggests/Applies Combo)** |
| 16 | Check Split by Seat (*Kişi Bazlı Hesap Bölme*) | Native | Native | Native | Native | Basic | Native | Native | **Native (1-Tap Split All Seats to Sub-Checks)** |
| 17 | Check Split by Item Drag-and-Drop (*Ürün Seçerek Bölme*) | Native | Native | Native | Native | Native | Native | Native | **Native (Multi-Column Touch Drag-and-Drop)** |
| 18 | Check Split by Equal Shares (*Eşit Tutar Bölme* `1/N`) | Native | Native | Native | Native | Native | Native | Native | **Native (Auto-Rounding Remainder to Last Share)** |
| 19 | **Fractional Item Split** (1 Kunefe or Wine Bottle Split `1/3` Across 3 Checks) | Native | Native | Scripted | Partial | No | Native | Partial | **Native (`1/N` Quantity & Price Split, Single BOM)** |
| 20 | Time-Based Price Lists (Happy Hour, Late Night, Owner Tier, Poolside Tier) | Native | Native | Rule-Based | Native | Native | Native | Native | **Native (Cron + Outlet + Guest Segment Matrix)** |
| 21 | Void vs. Waste vs. Return Reason Routing (Stock Return vs. Spoilage Ledger) | Native | Native | Rule-Based | Native | Basic | Native | Native | **Native (Pre-Fire vs. Post-Fire WMS State Machine)** |
| 22 | Executive Comp / Entertainment (*İkram*) with Cost-Center Attribution | Native | Native | Rule-Based | Native | Basic | Native | Native | **Native (Charges COGS to Dept Marketing Budget)** |
| **C** | **Kitchen Display System (KDS) & Buffet Hardware** | | | | | | | | |
| 23 | Multi-Station Prep Routing (Grill, Hot Line, Cold/Meze, Pastry, Bar) | Native | Native | Native | Native | Basic | Native | Native | **Native (Item + Modifier Station Fan-Out)** |
| 24 | Master Expediter (Expo) Screen with Sub-Ticket Completion Tracking | Native | Native | Custom | Partial | No | Native | Partial | **Native (Cross-Station Sync + Runner Dispatch)** |
| 25 | KDS All-Day Production Counter (*Toplam Üretim Özeti*) | Native | Native | Custom | Basic | No | Native | Basic | **Native (Floating Drawer: Base + Modifier Counts)** |
| 26 | KDS Allergen & VIP Red-Flash Banner + Mandatory Prep Sanitization Ack | Partial | Partial | Custom | No | No | Partial | No | **Native (PMS Profile Sync + Purple/Red Flash Ack)** |
| 27 | KDS Bump Bar Hardware Support + Touch Recall / Un-Bump | Native | Native | Native | Native | Touch | Native | Touch | **Native (USB/IP Bump Bar + 20-Ticket Recall History)** |
| 28 | Chef "86 Item" / Live Countdown Portion Depletion from KDS Screen | Native | Native | Rule-Based | Native | Basic | Native | Native | **Native (Instant Waiter Handheld Lockout on 0 Qty)** |
| 29 | **Wireless E-Ink Open-Buffet Smart Labels (*Dijital Büfe İsimlikleri*)** | 3rd Party | No | No | No | No | No | No | **Native (ESL Gateway Sync from Daily Buffet Sheet)** |
| **D** | **Resort PMS, Timeshare, Retail Market & IRD Operations** | | | | | | | | |
| 30 | Real-Time Room/Villa Charge with Sub-Folio & Spending Limit Validation | Native | PMS Int. | PMS Int. | PMS Int. | No | Native | Native | **Native (Zero-Latency Shared DB Transaction)** |
| 31 | Timeshare Owner (*Devremülk*) Discount & Meal-Plan Allowance Auto-Zeroing | Native | No | Custom | No | No | Native | Native | **Native (Contract Entitlement Engine Integration)** |
| 32 | NFC Wristband (*Bileklik*) Tap-to-Pay with Child Daily Spend Cap | Native | No | Custom | Partial | No | Native | Native | **Native (Offline-Resilient DESFire EV3 + Parent Cap)** |
| 33 | Apartment Grocery Ordering (*Kasaba Market*) via Guest PWA + Buggy Routing | No | No | Custom | Market | Market | No | Partial | **Native (Picker Handheld + Buggy Cold-Chain Dispatch)** |
| 34 | Weight-Embedded Barcode Parsing (`27xxxxxWWWWWC` / `29xxxxxPPPPPC`) | Retail | Retail | Native | Native | Basic | Native | Native | **Native (Auto-Extract Gram/Price + Batch Trace)** |
| 35 | Returnable Demijohn (*Damacana*) & BBQ Crate Deposit/Container Tracking | No | No | Custom | Partial | No | No | No | **Native (Unit Ledger per Apartment + Auto-Refund)** |
| 36 | Villa Raw/Marinated BBQ Package (*Mangal Paketi*) Pre-Order & Prep Split | No | No | Custom | No | No | No | No | **Native (Butcher KDS + Market Charcoal/Ice Bundle)** |
| 37 | In-Room Dining (IRD) Delivery + **Corridor Dirty Tray Retrieval Tracker** | 3rd Party | No | No | No | No | Partial | No | **Native (NFC Door-Frame Tap + Runner SLA Escalation)** |
| 38 | Patisserie Custom Cake Configurator (Tier, Sponge, Inscription, Deposit) | No | Partial | Custom | Partial | No | Partial | No | **Native (Visual Builder + Pastry Work Order + Deposit)** |
| 39 | Staff Cafeteria (*Personel Yemekhanesi*) Turnstile Meal Quota & Payroll Deduction | 3rd Party | No | Custom | No | No | Native | Native | **Native (PDKS Shift Validation + Guest-Pass Billing)** |
| 40 | Offline Edge Resiliency (Local IndexedDB/SQLite Queue During Wi-Fi Drop) | Native | Native | Local DB | Hybrid | Limited | Native | Limited | **Native (CRDT Local Queue + Fiscal Printer Fallback)** |
| **E** | **Turkish Fiscal, Payment & Regulatory Compliance** | | | | | | | | |
| 41 | VUK 507 / GMU Yeni Nesil ÖKC (Ingenico, Beko, Profilo, Hugin, Vera) | Partner | No | Native | Native | Native | Native | Native | **Native (GMP3 / Ethernet / Cloud TSM Driver Layer)** |
| 42 | GİB e-Fatura / e-Arşiv Automatic Routing on Check Close | Partner | No | Native | Native | Native | Native | Native | **Native (Tax ID Lookup + Instant PDF/SMS Dispatch)** |
| 43 | Turkish Meal Cards (*Yemek Kartları*: Multinet, Sodexo/Pluxee, Ticket, Setcard, Metropol) | Partner | No | Native | Native | Native | Native | Native | **Native (Single QR/POS Terminal Aggregation)** |
| 44 | Multi-Currency Settlement (TRY, EUR, USD, GBP) with Live TCMB Rate | Native | No | Native | Native | Basic | Native | Native | **Native (TCMB Auto-Sync + Change in TRY Calculation)** |
| 45 | Service Charge (*Servis Ücreti*) vs. Voluntary Tip Pool (*Bahşiş Havuzu*) Tax Split | Native | Native | Native | Native | Basic | Native | Native | **Native (Payroll Integration + Points-Based Tip Distribution)** |
| **F** | **Analytics, Security & Loss Prevention** | | | | | | | | |
| 46 | Menu Engineering Matrix (Kasavana & Smith: Stars, Plowhorses, Puzzles, Dogs) | Simphony BI | Native | Add-on | NarCOST | No | Native | Native | **Native (Live Recipe Cost vs. Popularity Quadrant)** |
| 47 | Waiter "Zero-Beverage Check" & "Long-Open Check" Fraud Anomaly Detector | Simphony BI | Partial | Rule-Based | Native | No | Native | Basic | **Native (Real-Time Fraud Score + CCTV Timestamp Link)** |
| 48 | Reprint / Re-open Closed Check Audit Trail | Native | Native | Native | Native | Basic | Native | Native | **Native (Supervisor PIN + Mandatory Reason + Alert)** |
| 49 | Theoretical vs. Actual Food Cost Variance per Outlet & Shift | Simphony BI | xtraCHEF | SambaMetrix| NarCOST | No | Native | Native | **Native (Direct Link to `research012` WMS Ledger)** |
| 50 | Kitchen Station Speed-of-Service Percentile Analytics (P50, P90, P99) | Native | Native | Custom | Basic | No | Native | Basic | **Native (Per-Cook, Per-Station, Per-Daypart Telemetry)** |
| 51 | Table Turn Time & RevPASH (Revenue Per Available Seat Hour) | Native | Native | Custom | Native | No | Native | Basic | **Native (Hourly RevPASH Heatmap by Floor Zone)** |
| 52 | Banquet Event Order (BEO) Live POS Over-Consumption Delta Billing | Simphony | Partial | No | No | No | Native | Native | **Native (Guaranteed Pax vs. Actual Clicker/POS Sync)** |
| 53 | QR Table Ordering (*Masadan QR Sipariş*) with Geofence / Dynamic Token | Add-on | Native | GoTablet | Native | Native | Native | Native | **Native (Rotating Ephemeral QR + Waiter Approval Gate)** |
| 54 | Caller-ID / Apartment Extension Auto-Popup on Phone Ring | Add-on | Partial | Native | Native | Native | Native | Native | **Native (SIP PBX Asterisk/3CX Hook -> Guest History)** |
| 55 | Multi-Printer Failover (Auto-Reroute Hot Kitchen to Cold Printer on Paper Out) | Native | Native | Native | Native | Basic | Native | Native | **Native (ESC/POS Status Polling + Redundant Failover)** |

### 1.2 Architectural Synthesis & Competitive Gaps

- **Why Oracle Simphony & Arkhe Win in Hotels but Fail in Resort Agility**: Simphony and Arkhe excel at enterprise fiscal rules, multi-revenue-center reporting, and PMS room-charge posting. However, Simphony's legacy EMC (Enterprise Management Console) requires complex database deployments for simple modifier price changes, lacks native apartment grocery/demijohn logistics, and relies on costly third-party integrations for E-Ink buffet labels and recipe/WMS sync.
- **Why Toast & SambaPOS Win on Speed & Customization**: Toast's KDS meal pacing, modifier prefix color-coding, and handheld ergonomics set the usability benchmark. SambaPOS's rule/action engine (`Order Tagged`, `Ticket State Updated`) proves how powerful state-driven POS workflows are in Turkish hospitality.
- **Why NarPOS, Adisyon & ElektraWeb Are Strong Local Baselines**: NarPOS and Adisyon offer fast waiter handheld UX (*NarApp*) and Turkish meal-card/ÖKC integrations, while ElektraWeb ties POS directly to hotel folios and recipes. Yet none of them natively unify **fine-dining course pacing + fractional item splitting + KDS cook-time synchronization + wireless E-Ink buffet labels + apartment grocery scale-barcode picking + corridor IRD tray retrieval**. Panoptesh bridges every single one of these gaps in one cohesive platform.

---

## Section 2: Advanced Table-Service POS, Modifiers, Course Firing & Check Splitting

### 2.1 Visual Multi-Floor Table Maps & Live Telemetry Canvas

At Narven Termal Kasaba, F&B venues span sprawling indoor/outdoor footprints—for example, *Meşe Kafe* (Indoor Fireplace Lounge, Outdoor Pine Terrace, Upper Mezzanine), *Lotus Kafe*, *Nazende A La Carte*, and the Thermal Pool Bars.

1. **Vector Floor Canvas & Zone Tabs**:
   - Sub-second tab switching across zones (`[Salon]`, `[Teras]`, `[Bahçe - Çamlık]`, `[Asma Kat]`, `[VIP Locular]`).
   - Tables are rendered as accurate shapes (4-top square, 6-top rectangle, 8-top round, L-shaped booth, sunbed/cabana pair) with seat nodes arranged radially around the table perimeter.
2. **Real-Time Table Tile HUD (Heads-Up Display)**:
   - Every table tile displays 5 live indicators without opening the check:
     - **Table Code & Pax**: `T-14 (4/6 Pax)`
     - **Assigned Waiter Badge**: `Ahmet K.`
     - **State Color & Elapsed SLA Ring**:
       - `GREY` (Vacant / Clean)
       - `BLUE` (Seated — cover count entered, no order within 4 min triggers yellow pulse!)
       - `GREEN` (Order Active — courses in progress)
       - `AMBER` (Main Course Fired > 22 min ago, awaiting Expo bump)
       - `PURPLE` (Dessert / Tea stage)
       - `RED STRIPE` (Check Printed / Awaiting Payment — tracks time from bill print to settlement)
       - `BROWN DOTTED` (Bussing / Dirty Table — triggers busboy notification)
     - **Running Balance**: `₺3,450.00`
     - **VIP / Owner / Allergy Icons**: Crown icon (Timeshare Platinum Owner), Peanut/Gluten warning shield.

### 2.2 Seat-Number Assignment (`Seat 1..N`) & Pivot Ordering

In fine-dining (*Nazende A La Carte*) and family table service, "auctioning food" at the table (*"Kim az pişmiş antrikot istemişti?"*) destroys hospitality standards.
- **Clockwise Seat Convention**: By hospitality standard, Seat 1 is the seat closest to the kitchen/entrance on the server's left, proceeding clockwise (`Seat 1`, `Seat 2`, `Seat 3`, `Seat 4`).
- **Handheld Seat Bar**: At the top of the waiter's handheld order screen is a persistent horizontal pill bar: `[Shared / Ortaya (S0)]` `[Seat 1]` `[Seat 2]` `[Seat 3]` `[Seat 4]` `[+ Add Seat]`.
- **Workflow**: Waiter taps `[Seat 1]`, taps `Dana Antrikot`, selects `Orta Pişmiş (Medium)`. Taps `[Seat 2]`, taps `Kuzu Külbastı`. Taps `[Shared (S0)]`, taps `Gavurdağı Salatası` and `Büyük Su`.
- When runners pick up plates at the Expo pass, the KDS runner ticket prints the exact seat map so the runner places every plate directly in front of the right guest without asking a single question.

### 2.3 Forced vs. Optional Modifier Trees & Dynamic BOM Gram Multipliers

Menu items are linked to **Modifier Groups (`modifier_group`)** with strict cardinality rules (`min_selections`, `max_selections`, `free_selections_included`) and **Action Prefixes**.

1. **Forced Modifiers (`min_selections >= 1`)**:
   - When a waiter taps `Dana Bonfile (220g)`, the POS **blocks** adding the item to the check until the mandatory **Cooking Temperature** modal is satisfied (`min: 1, max: 1`: `[Blue]`, `[Az Pişmiş / Rare]`, `[Orta-Az / Med-Rare]`, `[Orta / Medium]`, `[Orta-İyi / Med-Well]`, `[İyi Pişmiş / Well Done]`) AND the mandatory **Side Selection** modal is satisfied (`min: 2, max: 2`: `[Fırın Patates]`, `[Izgara Sebze]`, `[Trüflü Püre]`, `[Pilav]`).
2. **Optional Modifiers & Action Prefixes (`NO`, `EXTRA`, `ON THE SIDE`, `LIGHT`, `SUB`)**:
   - Above the modifier grid sits an **Action Prefix Toggle Bar**:
     - `[SADE / NO (-)]` (Red badge on KDS)
     - `[AZ / LIGHT (0.5x)]` (Cyan badge on KDS)
     - `[EKSTRA / EXTRA (1.5x or 2x)]` (Green badge on KDS)
     - `[YANDA / ON THE SIDE]` (Yellow badge on KDS)
     - `[DEĞİŞTİR / SUB]` (Orange badge on KDS)
3. **Dynamic BOM Gram Multiplier & Pricing Engine (Integration with `research012`)**:
   - In standard POS systems, modifiers are dumb text strings (`"Ekstra Kaşar"`), causing huge inventory variances in cheese, meat, and alcohol.
   - In Panoptesh, every modifier option links to a `recipe_bom_line_id` or `inventory_item_id` with a mathematical **Prefix Multiplier Matrix**:

| Prefix Code | KDS Display Tag | Price Rule (`upcharge_try`) | WMS BOM Deduction Multiplier (`bom_multiplier`) | Packaging Side Effect |
| :--- | :--- | :--- | :--- | :--- |
| *(Default / Selected)* | `Kaşar Peyniri` | Base (`+₺0` or configured `+₺30`) | `1.00x` (e.g., `40g` Kars Kaşarı) | None |
| `NO` (`Çıkar / Sade`) | `🚫 SOĞANSIZ` | `+₺0.00` (No negative discount by default) | `0.00x` (`0g` deducted from WMS!) | None |
| `LIGHT` (`Az`) | `📉 AZ SOSLU` | `+₺0.00` | `0.50x` (`20g` deducted from WMS) | None |
| `EXTRA` (`Ekstra`) | `➕ EKSTRA KAŞAR` | `+₺45.00` (1.5x modifier upcharge) | `1.50x` (Base `40g` + Extra `20g` = `60g` total deducted!) | None |
| `DOUBLE` (`Duble`) | `➕➕ DUBLE ET` | `+₺140.00` | `2.00x` (`2.0x` patty/spirit deducted) | None |
| `ON_SIDE` (`Yanda`) | `🥣 SOSU YANDA` | `+₺0.00` | `1.00x` (`40g` sauce) | **+1x `50ml Dip Cup` (`PCK-DIP-50`)** on Takeaway/IRD! |

### 2.4 Course Management & Waiter Handheld Firing (*Marş Sistemi*)

Multi-course dining is governed by a 4-tier default course structure (configurable per outlet):
- **Course 0 (`IMMEDIATE / Hemen`)**: Beverages, bread basket, soup ordered for immediate delivery.
- **Course 1 (`COLD_STARTER / Soğuk Başlangıç & Salata`)**: Mezes, cold appetizers, salads.
- **Course 2 (`WARM_STARTER / Ara Sıcak`)**: Paçanga böreği, içli köfte, grilled halloumi.
- **Course 3 (`MAIN / Ana Yemek`)**: Steaks, kebabs, fish, pasta.
- **Course 4 (`DESSERT_TEA / Tatlı & Çay-Kahve`)**: Künefe, baklava, Turkish coffee.

**Waiter Handheld Workflow ("Hold & Fire / Marş Ver")**:
1. The waiter enters the entire 4-course order at the table in one sitting so the guest doesn't have to be interrupted repeatedly.
2. When the waiter taps `[Send Order / Siparişi Gönder]`:
   - **Course 0 & Course 1** transition immediately to `FIRED` state and illuminate as active prep tickets on the Bar and Cold Kitchen KDS.
   - **Course 2, Course 3, and Course 4** are transmitted to the KDS in `HELD (BEKLEMEDE - MARŞ BEKLİYOR)` state—visible in a dimmed top-right preview lane on the Grill/Hot Kitchen KDS so chefs can see incoming meat counts (`"2x Antrikot Beklemede"`) and temper steaks, **without starting active cook timers**.
3. **Firing the Next Course (*"Ana Yemek Yürü / Marş Ver"*)**:
   - As the guests finish their starters, the waiter walks past the table, opens table `T-14` on their handheld, and taps the prominent orange button: **`[🔥 FIRE COURSE 3: ANA YEMEK YÜRÜ (4 Ürün)]`**.
   - Alternatively, if the guest asks to hurry, the waiter taps **`[⚡ RUSH / ACİL MARŞ]`** which flags the KDS ticket with a high-priority amber border.
   - The exact second `FIRE COURSE 3` is tapped, `fired_at` and `fired_by_waiter_id` are logged, and the KDS Cook-Time Pacing Engine (detailed in Section 3.2) takes over.

### 2.5 Check Splitting Engine (Seat, Item, Equal Shares & Fractional `1/N` Split)

Turkish group dining frequently involves complex payment requests at the register or table: *"Herkes kendi yediğini ödesin, ortaya söylediğimiz künefeyi ve 2 şişe suyu da 3'e bölelim."*

Panoptesh supports four combinable split modes in a unified **Split Check Studio (`Hesap Bölme Ekranı`)**:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│  TABLE T-14 SPLIT STUDIO                                [Undo All]  [Merge Back]       │
├──────────────────────────┬──────────────────────────┬──────────────────────────────────┤
│  SUB-CHECK A (Seat 1)    │  SUB-CHECK B (Seat 2)    │  SUB-CHECK C (Seat 3)            │
│  Guest: Emre B.          │  Guest: Selin K.         │  Guest: Murat D. (Room 2104)     │
├──────────────────────────┼──────────────────────────┼──────────────────────────────────┤
│  1x Dana Antrikot  ₺680  │  1x Somon Izgara   ₺620  │  1x Kuzu İncik             ₺650  │
│  1x Ayran           ₺60  │  1x Taze Portakal  ₺110  │  1x Şalgam                  ₺60  │
│  1/3 Hatay Künefe  ₺110  │  1/3 Hatay Künefe  ₺110  │  1/3 Hatay Künefe          ₺110  │
│  1/3 Büyük Su       ₺25  │  1/3 Büyük Su       ₺25  │  1/3 Büyük Su               ₺25  │
├──────────────────────────┼──────────────────────────┼──────────────────────────────────┤
│  Total:         ₺875.00  │  Total:         ₺865.00  │  Total:                 ₺845.00  │
│  [Pay Card]  [Pay Cash]  │  [Pay Multinet]          │  [Charge to Room 2104]           │
└──────────────────────────┴──────────────────────────┴──────────────────────────────────┘
```

1. **Split by Seat (`Kişi No'ya Göre Böl`)**: Single tap generates `N` sub-checks (`T-14/1`, `T-14/2`, `T-14/3`), automatically routing every seat-tagged item to its respective sub-check.
2. **Split by Item Drag-and-Drop (`Ürün Seçerek Böl`)**: Waiter/cashier taps items from the master check and taps the target sub-check column.
3. **Fractional Item Split (`Ürünü Kişilere Böl — 1/N`)**:
   - Cashier selects `1x Hatay Künefe (₺330.00)` (or a shared bottle of wine / large appetizer) in `Seat 0 (Shared)`, taps **`[➗ Split Item / Ürünü Böl]`**, and selects target checks (`Sub-Check A, B, C` — 3 ways).
   - **Database & Fiscal Mechanics**:
     - The original `pos_check_item` row (`qty = 1.000`, `price = 330.00`) is replaced by 3 linked child rows with `parent_split_item_id`, each having `quantity = 0.3333`, `display_fraction = '1/3'`, and `line_total_try = 110.00`.
     - **Penny-Rounding Rule**: If `₺100.00` is split 3 ways (`1/3`), Check A gets `₺33.33`, Check B gets `₺33.33`, and Check C absorbs the remainder `₺33.34` so `SUM(sub_checks) == 100.00` to the exact kuruş!
     - **Single BOM Deduction Guard**: Because the item was already fired to the kitchen before splitting, splitting the check row **never** re-fires KDS tickets or double-deducts ingredients from WMS.
4. **Split by Equal Monetary Shares (`Tutarı Eşit Böl`)**: Keeps a single fiscal item list or generates equal payment tenders (`₺2,585.00 / 3 = ₺861.67 + ₺861.67 + ₺861.66`) across multiple credit cards/room charges.

### 2.6 Table Merge, Table Move & Waiter Shift Handover (*Garson Masa Devri*)

- **Table Merge (*Masa Birleştirme*)**:
  - When a party of 10 pulls tables `T-14`, `T-15`, and `T-16` together, the waiter long-presses `T-14` -> `[Merge Tables / Masa Birleştir]` -> taps `T-15` and `T-16`.
  - `T-14` becomes the **Primary Table** (`T-14 [15,16]`), visually joined by a bounding box on the floor map. If `T-15` already had an open check, its items and seats are appended (`Seat 5..8`) into `T-14`'s master check.
  - **Auto-Unmerge on Final Settlement**: The moment `T-14` is paid and closed, `T-15` and `T-16` automatically detach back into independent tables!
- **Table Move (*Masa Taşıma*)**:
  - When guests move from Indoor `S-04` to Terrace `T-09` because the sun came out, the waiter taps `[Move Table / Masa Taşı]`.
  - A **KDS Location Change Banner (`🔄 MASA TAŞINDI: S-04 ➡️ T-09`)** flashes on all active KDS stations and prints a short routing slip at the Expo pass so food runners do not carry plates to the empty indoor table.
- **Waiter Shift Handover (*Garson Masa Devri*)**:
  - At 16:00 shift change, outgoing waiter `Ahmet` still has 6 open tables.
  - Ahmet taps `[Shift Handover / Vardiya Masa Devri]`, selects incoming waiter `Mehmet` (or distributes specific tables across 2 waiters).
  - **Dual-Verification Requirement**: Mehmet must tap his NFC staff badge or enter his 4-digit PIN on the terminal to accept responsibility for the open checks.
  - **Revenue & Tip Attribution**: The system snapshots `items_ordered_before_handover` vs. `items_ordered_after_handover` so sales commission and tip points can be split proportionally (e.g., 60% to the waiter who took the main order, 40% to the waiter who served dessert and closed the check).

### 2.7 Smart Combo Auto-Bundling & Happy Hour Time-Based Price Lists

- **Combo Auto-Bundling (*Otomatik Menü Algılama*)**:
  - If a guest orders `1x Kasaba Burger (₺380)`, `1x Baharatlı Patates (₺110)`, and `1x Kutu İçecek (₺70)` individually (`Total = ₺560`), the POS Cart Graph Matcher detects that these 3 items satisfy `Burger Menü (₺460)`.
  - A glowing green banner prompts the waiter/cashier: **`[✨ Burger Menüye Dönüştür (-₺100 Avantaj)]`** (or auto-applies based on outlet config), grouping the 3 items under a combo header while preserving their individual KDS station routing (Burger -> Grill, Fries -> Fryer, Drink -> Bar) and proportionally discounting each line's fiscal VAT base!
- **Happy Hour & Dynamic Price Matrix (`price_tier_schedule`)**:
  - Prices are resolved via a deterministic priority hierarchy:
    1. `Active Promotional Schedule` (e.g., Pool Bar Happy Hour `16:00–18:00` Mon–Fri: 25% off Mocktails & Ice Cream)
    2. `Guest Segment Tier` (e.g., Timeshare Owner Card `-15%`, Staff Off-Duty `-30%`)
    3. `Outlet Price List` (e.g., `Çay` is `₺35` at *Meşe Kafe*, `₺50` at *Nazende A La Carte*, `₺65` on *In-Room Dining*)
    4. `Base Master Catalog Price`

### 2.8 Void / Waste / Return State Machine & WMS Inventory Routing

The single most critical loss-prevention boundary in restaurant POS is distinguishing **Pre-Fire Cancellation** from **Post-Fire Physical Waste**.

```
                      ┌──────────────────────────────────────┐
                      │  Waiter Taps [Cancel / Void Item]    │
                      └──────────────────┬───────────────────┘
                                         │
                   ┌─────────────────────┴─────────────────────┐
                   ▼                                           ▼
     [State = DRAFT (Not Sent to KDS)]          [State = FIRED / IN_PREP / SERVED]
                   │                                           │
     No Manager PIN Required                    Requires Supervisor PIN / NFC Card
     Logged as `DRAFT_SCRATCH`                  Mandatory Reason Code + Physical Fate:
     0 WMS Impact                                              │
                                         ┌─────────────────────┴─────────────────────┐
                                         ▼                                           ▼
                           [Fate A: RETURN_TO_STOCK]                   [Fate B: PHYSICAL_WASTE (ZAYİ)]
                           (Unopened bottle, canned drink,             (Cooked steak, poured drink,
                            pre-packaged patisserie item)               dropped plate, cold food)
                                         │                                           │
                           • Reverses WMS BOM deduction!               • Keeps WMS BOM deduction!
                           • Posts `POS_RETURN_IN` to                  • Moves COGS from `Sales COGS`
                             Bar/Outlet Sub-Store                        to `689 / Kitchen Spoilage`
                           • Prints RED `İPTAL - HAZIRLAMA`            • Prompt: "Re-fire replacement?"
                             banner on KDS                               (`[🔥 Yeniden Hazırla]` or `[İptal]`)
```

**Mandatory Standardized Reason Codes**:
- `GUEST_CHANGED_MIND` (Misafir Vazgeçti — allowed as `RETURN_TO_STOCK` only if kitchen confirms prep has not started!)
- `WAITSTAFF_ENTRY_ERROR` (Garson Yanlış Girdi — tracked on Waiter Error KPI)
- `KITCHEN_DELAY_WALKOUT` (Mutfak Gecikmesi — links to KDS ticket elapsed time)
- `COLD_OR_UNDERCOOKED` (Soğuk / Pişmemiş Geldi — `PHYSICAL_WASTE`, triggers optional instant Re-Fire)
- `FOREIGN_OBJECT_QUALITY` (Kalite / Yabancı Cisim — `PHYSICAL_WASTE` + instant QA alert to Executive Chef)
- `SPILLAGE_DROPPED_TRAY` (Servis Esnasında Döküldü / Kırıldı — `PHYSICAL_WASTE`)

---

## Section 3: Kitchen Display System (KDS), Expo Routing, Prep Stations & E-Ink Buffet Labels

### 3.1 Multi-Station KDS Topology & Fan-Out Routing

Each kitchen and bar is equipped with industrial IP65 waterproof touchscreens (21.5" 1080p) and tactile 10-key USB bump bars (for wet/gloved hands).
- **Station Definitions**:
  1. `KDS-GRILL` (Izgara / Ocakbaşı — Steaks, Kebabs, Burgers)
  2. `KDS-HOT` (Sıcak Mutfak / Tava & Fritöz — Soups, Pastas, Hot Sides, Fried Items)
  3. `KDS-COLD` (Soğuk Mutfak / Garde Manger — Salads, Mezes, Cold Platters)
  4. `KDS-PASTRY` (Pastane / Tatlı — Künefe, Sütlaç, Waffles, Fruit Platters)
  5. `KDS-BAR` (İçecek Barı — Coffees, Fresh Juices, Mocktails, Soft Drinks)
  6. `KDS-EXPO` (Master Şef / Паss Expediter — Consolidated view of all stations per table/course)

### 3.2 Cook-Time Pacing & Backward-Scheduled Auto-Firing Algorithm

**The Problem**: Table `T-14` orders `Course 3 (Main)`:
- `Seat 1`: `Dana Antrikot (İyi Pişmiş / Well Done)` — Base prep `12 min` + Well-Done modifier `+4 min` = **`16 min` total cook time** (`KDS-GRILL`).
- `Seat 2`: `Ev Yapımı Mantı` — **`8 min` total cook time** (`KDS-HOT`).
- `Seat 3`: `Izgara Tavuklu Sezar Salata` — **`3 min` total prep time** (`KDS-COLD`).

If all three stations start preparing the moment the waiter taps `Fire Course 3`, the Caesar Salad sits wilted on the pass for 13 minutes and the Mantı gets cold for 8 minutes while waiting for the well-done steak!

**The Panoptesh KDS Backward-Scheduling Pacing Formula**:
When `Course c` is fired at timestamp $T_{\text{fire}}$:
1. Calculate the effective prep duration $D_i$ for every item $i$ in Course $c$:
   $$D_i = D_{\text{base}}(i) + \sum_{m \in \text{modifiers}(i)} \Delta D(m)$$
2. Determine the Anchor Duration $D_{\max}$ of the course across all stations:
   $$D_{\max} = \max_{i \in \text{Course } c} (D_i)$$
   *(In our example, $D_{\max} = 16\text{ min}$, making the Well-Done Steak the **Anchor Item**).*
3. Calculate the Target Pass Completion Timestamp $T_{\text{target}}$:
   $$T_{\text{target}} = T_{\text{fire}} + D_{\max}$$
4. Schedule each item $i$'s station activation timestamp $T_{\text{activate}}(i)$:
   $$T_{\text{activate}}(i) = T_{\text{fire}} + (D_{\max} - D_i)$$

**Resulting Station Timeline for Table T-14**:
- **At $t = 0\text{ min}$ ($T_{\text{fire}}$)**:
  - `KDS-GRILL` immediately activates `1x Dana Antrikot (İyi Pişmiş)` with a `16:00` countdown.
  - `KDS-HOT` shows `1x Mantı` in **`PACING HOLD (⏳ 08:00 Sonra Başla)`** (dimmed blue card so the cook knows it's coming, but knows not to drop it in boiling water yet).
  - `KDS-COLD` shows `1x Sezar Salata` in **`PACING HOLD (⏳ 13:00 Sonra Başla)`**.
- **At $t = +8\text{ min}$**: `KDS-HOT` chimes and turns `1x Mantı` into **`ACTIVE PREP (🔥 ŞİMDİ BAŞLA - 08:00)`**.
- **At $t = +13\text{ min}$**: `KDS-COLD` chimes and turns `1x Sezar Salata` into **`ACTIVE PREP (🔥 ŞİMDİ BAŞLA - 03:00)`**.
- **At $t = +16\text{ min}$ ($T_{\text{target}}$)**: All three dishes hit `00:00` simultaneously and arrive hot and crisp at the `KDS-EXPO` pass at the exact same minute!

### 3.3 KDS All-Day Summary Counter, Allergen/VIP Red-Flash & Expo Workflow

1. **All-Day Production Counter (*Toplam Üretim Özeti*)**:
   - Docked on the left rail of every KDS screen is the live **All-Day Panel**, aggregating all active (`ACTIVE_PREP` + `PACING_HOLD`) quantities across all open tickets at that station:
     ```
     ┌─── ALL-DAY: IZGARA (KDS-GRILL) ───┐
     │ 🥩 Dana Antrikot             [ 9 ] │
     │    ├─ Az Pişmiş                2  │
     │    ├─ Orta Pişmiş              5  │
     │    └─ İyi Pişmiş               2  │
     │ 🍔 Kasaba Burger            [ 14 ] │
     │    ├─ Normal                  10  │
     │    └─ 🚫 Soğansız              4  │
     │ 🍗 Kuzu Şiş                  [ 6 ] │
     └───────────────────────────────────┘
     ```
2. **Allergen & VIP High-Visibility Guardrails**:
   - If a guest's PMS profile (linked via Room Number or NFC Wristband) or waiter order note contains a severe allergen (`GLUTEN/CELIAC`, `PEANUT`, `TREE_NUT`, `DAIRY`, `SHELLFISH`), the KDS ticket renders a **pulsing purple/red header (`⚠️ ALERJİ: ÇÖLYAK / GLUTENSİZ - SEAT 2`)**.
   - **Mandatory Sanitization Gate**: When the line cook taps to start or bump an allergen-flagged item, a modal prompts: **`[✅ Temiz Kesme Tahtası, Eldiven ve Maşa Kullanıldı — Onayla]`**, recording the cook's ID in the HACCP compliance log.
3. **Expediter (Expo) Synchronization & Runner Dispatch**:
   - As `KDS-GRILL`, `KDS-HOT`, and `KDS-COLD` bump their individual items, those lines turn **olid green (`✅ HAZIR`)** on the Master `KDS-EXPO` screen.
   - Only when `100%` of items in `Course 3` for `T-14` are green does the Expo ticket border flash **Bright Emerald (`🍽️ MASA T-14 TAMAMLANDI - SERVİSE ÇIKAR`)**.
   - When the Sous Chef / Expediter bumps the master ticket at the pass:
     - A thermal **Runner Pass Slip** prints with the table map and seat numbers (`Seat 1: Antrikot`, `Seat 2: Mantı`, `Seat 3: Sezar`).
     - Waiter `Ahmet`'s smartwatch / handheld vibrates immediately: **`"🔔 Masa T-14 Ana Yemekler Pass'ta Hazır!"`**

### 3.4 Wireless E-Ink Open-Buffet Smart Labels (*Dijital Büfe İsimlikleri*)

At *Çam Restoran* (serving 1,200+ open-buffet breakfast and dinner covers daily), paper tent cards in acrylic holders are a constant operational failure: they get splashed with soup, show yesterday's dish name when trays are swapped, lack accurate allergen icons, and require 45 minutes of manual printing/cutting every afternoon.

**Hardware & Integration Architecture (Synced with `research012` Daily Buffet Production Sheet)**:
1. **Hardware Spec**: 4.2-inch 4-color (`Black / White / Red / Yellow`) Graphic E-Paper / ESL (Electronic Shelf Label) modules (`400 x 300 px`, IP67 washable food-safe casing, 5-year coin-cell battery life, 2.4 GHz BLE / Sub-GHz Zigbee ESL Gateway ceiling-mounted in the buffet hall).
2. **Zero-Touch Sync from Kitchen Production Sheet**:
   - In `research012`, the Executive Chef finalizes the **Daily Buffet Production Sheet (`buffet_session_plan`)** assigning recipes to specific Chafer / Bain-Marie Slots (`Slot H-01` through `Slot H-24`, `Cold C-01` through `C-30`).
   - Clicking **`[📡 Büfe Etiketlerini Güncelle / Push to E-Ink]`** (or automatically at `06:45` for Breakfast and `18:15` for Dinner) transmits the rendered bitmap payload to all 80 buffet labels in `< 12 seconds`.
   - **Instant Tray Swap from KDS**: If `H-04 (Kuzu Tandır)` runs out at `20:15` and the chef replaces the tray with `Dana Rosto`, the chef taps `Slot H-04 -> Swap Recipe -> Dana Rosto` on the Buffet KDS, and the physical E-Ink label in front of the chafer updates over-the-air within 4 seconds!
3. **5-Language & 14-Allergen E-Ink Layout Specification**:
   ```
   ┌──────────────────────────────────────────────────────────────┐
   │ [HALAL ✓]  [ŞEFİN SEÇİMİ ★]                   🔥 340 kcal/p │
   │                                                              │
   │ TR: KEŞLİ VE CEVİZLİ BOLU ERİŞTESİ                           │
   │ EN: Traditional Bolu Egg Noodles with Dry Curd & Walnuts     │
   │ DE: Traditionelle Bolu-Nudeln mit Walnüssen & Trockenquark   │
   │ RU: Домашняя лапша по-болуски с грецким орехом и творогом    │
   │ AR: معكرونة بولو التقليدية بالجوز والجبن المجفف              │
   ├──────────────────────────────────────────────────────────────┤
   │ ⚠️ ALLERGENS: [🌾 GLUTEN] [🥚 EGG] [🥛 DAIRY] [🌰 TREE NUT]  │
   │               (No Pork / Domuz Eti ve Türevi İçermez)        │
   └──────────────────────────────────────────────────────────────┘
   ```
   - Dynamically pulls the exact **14 EU / Turkish Codex Alimentarius Allergens** (Gluten, Crustaceans, Eggs, Fish, Peanuts, Soybeans, Milk/Dairy, Tree Nuts, Celery, Mustard, Sesame, Sulphites, Lupin, Molluscs) rolled up mathematically from the dish's multi-level BOM in `research012`!

---

## Section 4: Apartment Grocery Delivery (*Kasaba Market Siparişi*), In-Room Dining, Villa BBQ Packages & Tray Retrieval

### 4.1 Resort Context: Why Standard Hotel Room-Service Fails at Narven

Unlike a standard 200-room city hotel where guests only order a club sandwich via room service, Narven Termal Kasaba houses **450 apartments and villas with full kitchens, refrigerators, dining tables, and private villa gardens/terraces**, alongside an on-site supermarket (*Kasaba Market*), butcher/delicatessen counter (*Kasap & Şarküteri*), and bakery (*Kasaba Fırın*).

Guests and timeshare owners therefore generate **four distinct residential F&B/Retail fulfillment flows**:
1. **Kasaba Market Grocery & Fresh Bread Delivery**: Families order milk, eggs, Bolu butter, local cheeses, fresh-baked village bread (*Köy Ekmeği*), snacks, and baby diapers via the Guest/Owner PWA for electric buggy delivery to their apartment door (`B1-Blok Daire 204`).
2. **Returnable 19L Demijohn Water (*Damacana Su*) Logistics**: Families order 19L spring water demijohns with physical empty polycarbonate bottle deposit/exchange tracking.
3. **Villa Raw/Marinated BBQ Packages (*Villa Mangal Paketi*)**: Villa guests order complete ready-to-grill butcher packages delivered with charcoal, firelighters, tongs, and cold mezes.
4. **Hot In-Room Dining (IRD) & Corridor Dirty Tray Retrieval (*Kat Boş Tepsi Toplama*)**: Prepared hot meals delivered on porcelain plates with warming domes (`Cloche`) that must be tracked and retrieved from apartment corridors after consumption.

### 4.2 *Kasaba Market* POS, Picker Handhelds & Weight-Embedded EAN-13 Scale Barcode Parsing

When a guest orders variable-weight delicatessen/butcher items (e.g., `"250g Ezine Peyniri"`, `"500g Kasap Sucuk"`, `"600g Kuzu Pirzola"`) either in-person at *Kasaba Market* or via the Guest PWA:

1. **Variable-Weight EAN-13 Scale Barcode Standard (`27` / `28` / `29` Prefixes)**:
   - Counter scales (Bizerba / Digi / CAS) print an EAN-13 label following the Turkish retail standard:
     - **Weight-Embedded (`27` Prefix)**: `27 PPPPP WWWWW C`
       - `27`: Variable-weight item indicator (2 digits)
       - `PPPPP`: 5-digit PLU / Internal SKU code (e.g., `01042` = *Bolu Kasap Sucuk*)
       - `WWWWW`: 5-digit net weight in grams (e.g., `00518` = `518 grams` = `0.518 kg`)
       - `C`: Modulo-10 EAN check digit (1 digit)
     - **Price-Embedded (`29` Prefix)**: `29 PPPPP TTTTT C` (where `TTTTT` is total price in TRY/kuruş).
2. **Algorithmic Barcode Parser & PWA Order Tolerance Reconciliation**:
   - When the market picker scans `2701042005189` on their Android Picker Handheld (or at the Market POS checkout):
     - The POS parser strips prefix `27`, resolves PLU `01042` (`₺680.00 / kg`), extracts `0.518 kg`, and calculates the exact line price: `0.518 * 680.00 = ₺352.24` (while deducting `518g` from the *Kasaba Market* WMS bin!).
   - **Online Order Weight Variance Handling**:
     - When a guest orders `0.500 kg` (`₺340.00` pre-authorized or estimated on Room Charge) via the PWA, it is physically impossible to slice exactly `500.0g` of sucuk or steak.
     - Panoptesh enforces a **$\pm 10\%$ Weight Tolerance Guard (`450g – 550g`)**:
       - When the picker scans the scale label (`518g`), the handheld recalculates the final check line to the actual weight (`₺352.24`), sends a real-time push notification to the guest's PWA (*"Kasap Sucuk tartıldı: 518g (₺352.24)"*), and posts the exact actual amount to the apartment folio!
       - If the cut exceeds $+10\%$ (`> 550g`), the handheld blocks scanning until the butcher trims the portion or gets 1-tap guest approval in the app.

### 4.3 Returnable Demijohn (*19L Damacana Su*) & Crate Deposit Ledger

With 450 apartments, hundreds of 19-liter polycarbonate water demijohns circulate across the resort daily. Without strict container tracking, dozens of demijohns vanish or accumulate in apartment closets at check-out.

- **Container Ledger Per Apartment (`apartment_container_balance`)**:
  - Every apartment starts at check-in with `1x 19L Damacana` pre-installed on the water dispenser (`base_inventory_qty = 1`).
  - When the guest orders a replacement `19L Bolu Dağı Damacana Su (₺95.00)` via PWA or Housekeeping speed-dial:
    - The Buggy Courier's delivery screen displays a mandatory toggle upon door handover:
      - **`[🔄 Boş Damacana Teslim Alındı (1'e 1 Değişim — Depozito: ₺0)]`**
      - **`[➕ Ek Damacana Bırakıldı (Boş Alınmadı — +₺250 Emanet/Depozito Kaydı)]`**
  - **Check-Out PMS Gate**: If `extra_containers_held > 0` when the family arrives at Reception to check out, the PMS Check-Out screen alerts the receptionist or bellboy to verify the extra bottle in the apartment kitchen before releasing the security/folio hold.

### 4.4 Villa BBQ Packages (*Mangal Paketi*) & Dual-Department Fulfillment

Guests staying in Narven's detached villas and ground-floor terrace apartments can order curated **Villa BBQ Packages** via the PWA (e.g., *4 Kişilik Kasaba Mangal Paketi — ₺2,850*):
- **Composite Bundle BOM**:
  - **Butcher Prep Station (`KDS-BUTCHER`)**: `600g Marinated Lamb Chops`, `600g Dry-Aged Beef Entrecôte`, `500g Kasap Köfte`, `400g Bolu Sucuk`, vacuum-sealed in thermo-insulated cold boxes with Lot/Expiry labels.
  - **Cold Kitchen (`KDS-COLD`)**: `Haydari`, `Ezme`, `Gavurdağı Salad Kits (dressing on the side)`, `Sliced Onions with Sumac`, `Lavaș Bread`.
  - **Market Non-Food Kit (`KASABA-MARKET`)**: `3 kg Oak Charcoal (Meşe Kömürü)`, `Natural Pine Firelighters (Çıra)`, `Matches`, `Disposable Bamboo Skewers & Wet Wipes`.
- **Synchronized Buggy Dispatch**:
  - The order splits automatically across `KDS-BUTCHER`, `KDS-COLD`, and `KASABA-MARKET`.
  - The Electric Buggy Driver's handheld does **not** unlock the `[🚚 Yola Çık / Start Delivery]` button until all 3 sub-packages (`[Et Paketi Barkodu]`, `[Meze Paketi Barkodu]`, `[Kömür/Market Paketi]`) are scanned into the buggy's insulated rear compartment.
  - Optional add-on: **`[🔥 Mangal Yakma Hizmeti (+₺350)]`** schedules a groundskeeper task 30 minutes prior to delivery to light the villa's outdoor stone grill so coals are white-hot when the meat arrives!

### 4.5 Hot In-Room Dining (IRD) & Corridor Dirty Tray Retrieval Tracker (*Kat Boş Tepsi Toplama*)

One of the worst visual failures in luxury hotels and resorts is dirty room-service trays with half-eaten food sitting outside apartment doors in the corridor for hours.

**The Panoptesh End-to-End IRD & Tray Lifecycle State Machine**:

```
[1. ORDER FIRED] ──► [2. KDS EXPO BUMP & TRAY QR TAG] ──► [3. RUNNER DISPATCHED]
                                                                     │
   ┌─────────────────────────────────────────────────────────────────┘
   ▼
[4. DELIVERED AT DOOR] (Runner taps Apartment Door NFC Tag / Scans Tray QR)
   │  • Starts 60-Min "Dining Window" Timer
   ▼
[5. TRAY READY FOR PICKUP]
   ├─► Trigger A: Guest taps `[🍽️ Tepsimi Alabilirsiniz / Clear My Tray]` in PWA
   ├─► Trigger B: Housekeeping attendant spots tray in corridor & taps Door NFC
   └─► Trigger C: Automatic 75-Min Post-Delivery Sweep Task generated!
   │
   ▼
[6. TRAY RETRIEVED & CLOSED] (Runner scans Tray QR + Door NFC -> Dishwashing Return)
```

1. **Tray Asset Identification (`IRD-TRAY-001..150`)**:
   - Every IRD wooden tray and heated trolley has a laser-etched stainless QR/NFC tag (`IRD-TRAY-042`), and every apartment door frame has a discreet passive NFC tag (`APT-B1-204`).
2. **Delivery Verification**:
   - When the runner bumps the order at `KDS-EXPO`, they scan `IRD-TRAY-042` to bind the tray—including its exact reusable silverware/cloche count (`2x Cloche, 2x Porcelain Plate, 1x Salt/Pepper Shaker`)—to Check `#90412`.
   - Upon arriving at `B1-204`, the runner taps their phone against the door-frame NFC tag (`APT-B1-204`), logging the exact delivery timestamp to the second (preventing false *"My food never arrived"* disputes).
3. **Corridor Dirty Tray Retrieval Board (*Boş Tepsi Takip Ekranı*)**:
   - On the IRD / Stewarding KDS screen, a dedicated bottom bar shows all active trays currently in apartments:
     - `GREEN (0–60 min)`: Guest dining (`B1-204 — Tray #042 — 34 dk`).
     - `BLUE PULSE`: **Guest clicked `[Tepsimi Toplayın]` on PWA!** Runner gets an immediate push notification with a 15-minute pickup SLA.
     - `AMBER (60–90 min)`: Dining window elapsed — queued for next corridor sweep route.
     - `RED (> 90 min)`: Overdue corridor hazard — escalates to Floor Supervisor & Bell Captain!
   - When the runner collects the tray and scans `IRD-TRAY-042` back at the dishwashing return station (`Stewarding Pass`), the tray state resets to `CLEAN_AVAILABLE` and checks off that no silverware or warming domes were left behind.

---

## Section 5: Patisserie Custom Cake Orders, Staff Dining Turnstiles, 30+ POS Reports & PostgreSQL DDL

### 5.1 *Kasaba Patisserie* Custom Celebration Cake Order Workflow (*Özel Pasta Siparişi*)

At Narven, families celebrate dozens of birthdays, wedding anniversaries, and children's milestones every week. Standard POS items cannot handle made-to-order patisserie workflows requiring advance lead time, custom inscriptions, and split deposits.

1. **Interactive Cake Configurator Modal (POS, Reception Desk & Guest PWA)**:
   - **Step 1 — Size & Tier**: `[4-6 Kişilik (No:0)]`, `[8-10 Kişilik (No:1)]`, `[12-15 Kişilik (No:2)]`, `[2 Katlı Özel Tasarım (20+ Kişilik)]`, or `[Kg Bazlı Tepsi Pasta]`.
   - **Step 2 — Sponge (*Pandispanya*)**: `[Vanilyalı Sade]`, `[Belçika Çikolatalı Kakao]`, `[Red Velvet]`, `[Glutensiz Badem Unlu (+₺220)]`.
   - **Step 3 — Filling Cream & Fruit/Nuts (Pick up to 3)**: `[Pastacı Kreması]`, `[Ganaj Çikolata]`, `[Çilek & Muz]`, `[Frambuaz & Beyaz Çikolata]`, `[Antep Fıstığı Krokan (+₺280)]`, `[Kestane Şekeri (+₺250)]`.
   - **Step 4 — Exterior Coating & Theme**: `[Çikolata Sıvama]`, `[Krem Şanti & Meyve]`, `[Şeker Hamuru Figürlü (Fondant - Requires 24h Lead Time)]`.
   - **Step 5 — Plaque Inscription (*Pasta Üzeri Yazı*) & Candles**: Free-text input (`"İyi ki Doğdun Zeynep - 7 Yaşında!"`), candle count, and fountain sparkler (`Volkan / Maytap`) toggle.
   - **Step 6 — Fulfillment Target & Secret Surprise Mode**:
     - Target: `[Kasaba Patisserie'den Teslim]`, `[Daireye Servis (B1-204)]`, or **`[Nazende A La Carte — Masa T-14'e Ana Yemekten Sonra Sürpriz Getir!]`**.
     - If **Surprise Table Delivery** is selected, when the guest's table `T-14` opens at *Nazende A La Carte* that evening, the waiter's handheld displays a silent **`🎂 GİZLİ SÜRPRİZ PASTA MEVCUT (Dolapta Hazır — Course 4'te Marş Ver)`** alert!
2. **Pastry Work Order & Deposit Accounting**:
   - Enforces a minimum lead-time check (e.g., 6 hours for standard cakes, 24 hours for fondant cakes; overrideable only by Head Pastry Chef approval on `KDS-PASTRY`).
   - Collects a **50% or 100% Advance Deposit** (posted to a deferred revenue liability ledger or room folio hold) and generates a printable **Pastry Production Work Order (`Üretim Fişi`)** on `KDS-PASTRY` with the exact dynamic BOM recipe generated from the chosen sponge, filling, and size!

### 5.2 Staff Cafeteria (*Personel Yemekhanesi*) Turnstile & Quota Integration

Narven employs 450+ staff members across housekeeping, technical maintenance, thermal spa, forestry, and F&B, operating 3 shifts (`08:00–16:00`, `16:00–00:00`, `00:00–08:00`).

1. **Turnstile NFC / Biometric Validation (`staff_meal_turnstile_log`)**:
   - At the entrance of *Personel Yemekhanesi*, staff tap their PDKS Mifare/DESFire ID card on the tripod turnstile reader.
   - The Panoptesh Edge Controller evaluates in `< 80 ms`:
     - **Rule 1 (Active Shift Entitlement)**: Is the employee scheduled on duty today (`hr_shift_roster`), and have they consumed `< 1` meal in the current meal window (`Kahvaltı 07:00-09:00`, `Öğle 11:30-14:30`, `Akşam 17:30-20:30`, `Gece Kumanyası 23:30-01:00`)?
       - If **YES**: Green light, turnstile unlocks, `1x Staff Meal Entitlement` is logged at internal cost (`₺85.00 COGS` transferred from Kitchen WMS to the employee's **Department Cost Center**—e.g., Housekeeping Dept bears the food cost of Housekeeping staff!).
     - **Rule 2 (Double-Tap / Second Meal / Off-Duty)**: If the employee already ate in this window or is off-duty:
       - If `allow_paid_extra_meal = true`: Turnstile screen displays `"2. Geçiş: Maaştan ₺120 Kesinti Onaylıyor musunuz? [Tekrar Okut]"` and logs a payroll deduction (`hr_payroll_deduction`).
     - **Rule 3 (Subcontractor / Contractor Card — *Taşeron Personel*)**:
       - Contractors (e.g., external landscaping or construction crew) tap their contractor badge; each pass accumulates on the subcontractor firm's monthly B2B invoice (`Subcontractor AR Ledger`) so Accounting bills the contractor company automatically at month-end!

### 5.3 Exhaustive Catalog of 34 F&B POS, Kitchen & Loss-Prevention Reports

| # | Report Code & Turkish Title | Category | Core Metrics, Dimensions & Actionable Purpose |
| :- | :--- | :--- | :--- |
| 1 | `RPT-POS-01` **Gün Sonu Z ve ÖKC Mutabakat Raporu** | Fiscal & Cash | Reconciles POS revenue by outlet against physical Yeni Nesil ÖKC Z-reports, EFT-POS slips, e-Fatura/e-Arşiv totals, and Room Charge postings to the exact kuruş. |
| 2 | `RPT-POS-02` **Kasiyer Devir ve Kasa Fark (Açık/Fazla) Raporu** | Fiscal & Cash | Blind cash-drop count vs. expected system cash (`Expected TRY/EUR/USD - Counted = Variance`), tracking cashier over/short history. |
| 3 | `RPT-POS-03` **Gelir Merkezi (Outlet) ve Öğün Bazlı Ciro Özeti** | Revenue | Revenue, Pax (Covers), Average Check per Table, and Average Spend per Cover across Breakfast, Lunch, Afternoon Tea, Dinner, and Late Night. |
| 4 | `RPT-POS-04` **Ödeme Tipi ve Yemek Kartı Dağılım Raporu** | Fiscal & Cash | Breakdown by Cash, Credit Card (by Bank/POS terminal), Room Folio, NFC Wristband, Owner Prepaid Wallet, Multinet, Sodexo/Pluxee, Ticket, Setcard. |
| 5 | `RPT-POS-05` **Saatlik Yoğunluk ve RevPASH Isı Haritası** | Operations | Revenue Per Available Seat Hour (`RevPASH = Outlet Revenue / (Available Seats * Hours)`) by floor zone (Terrace vs. Indoor) and hour of day. |
| 6 | `RPT-POS-06` **Menü Mühendisliği Matrisi (Kasavana & Smith)** | Cost & Menu | Plots every menu item on a 4-quadrant matrix: **Stars** (High Margin, High Volume), **Plowhorses** (Low Margin, High Volume), **Puzzles** (High Margin, Low Volume), **Dogs** (Low Margin, Low Volume). |
| 7 | `RPT-POS-07` **Teorik vs. Fiili Maliyet (Food Cost Variance) Raporu** | Cost & Menu | Compares theoretical BOM consumption from POS sales (including `EXTRA`/`NO` modifier multipliers!) against actual physical inventory depletion in `research012`. |
| 8 | `RPT-POS-08` **Modifikatör (Ekstra/Çıkarılan) Tüketim ve Upcharge Raporu** | Cost & Menu | Tracks frequency of paid extras (`Ekstra Kaşar +₺45`) vs. unpaid modifications and cooking temperature distribution (`Rare` vs. `Well Done`). |
| 9 | `RPT-POS-09` **Otomatik Menü (Combo) Dönüşüm ve Upsell Raporu** | Revenue | Measures how often single burgers/kebabs were upgraded to full Combos and which waiters achieve the highest dessert/beverage attachment rate. |
| 10 | `RPT-POS-10` **Happy Hour ve Dinamik Fiyat Listesi Etki Analizi** | Revenue | Compares unit volume, gross revenue, and net contribution margin during Happy Hour windows vs. regular-priced hours. |
| 11 | `RPT-POS-11` **Garson Performans, Ciro, Kuver ve Upsell Karnesi** | Staff & HR | Per-waiter ranking by total covers served, average spend per cover, beverage-to-food ratio, check turn speed, and guest star ratings. |
| 12 | `RPT-POS-12` **Garson Vardiya Masa Devir (Handover) Denetim Raporu** | Staff & HR | Full audit trail of every table transferred between waiters at shift change, pre/post handover item splits, and PIN acceptance timestamps. |
| 13 | `RPT-POS-13` **Bahşiş Havuzu (Tip Pool) ve Puan Dağılım Cetveli** | Staff & HR | Distributes credit-card tips, room-charge tips, and service charges across FOH (waiters, runners, bussers) and BOH (cooks, dishwashers) by role weight & hours worked. |
| 14 | `RPT-POS-14` **İptal, İade ve Zayi (Void / Waste / Return) Detay Raporu** | Loss Prev. | Lists every voided item, pre-fire vs. post-fire status, supervisor authorizer, reason code (`COLD_FOOD`, `WAITSTAFF_ERROR`), and whether stock returned or went to waste. |
| 15 | `RPT-POS-15` **İkram ve Temsil Ağırlama (Comp / Entertainment) Raporu** | Loss Prev. | Tracks executive comps by authorizing manager, guest/owner recipient, retail value, and actual BOM food cost charged to each department's entertainment budget. |
| 16 | `RPT-POS-16` **Sıfır İçecekli Adisyon (Zero-Beverage Anomaly) Raporu** | Loss Prev. | Flags dining checks where `Pax >= 2` and `Main Courses >= 2` but `Beverages == 0` (classic indicator of a waiter serving drinks off-the-books for cash). |
| 17 | `RPT-POS-17` **Adisyon Yeniden Yazdırma ve Kapalı Hesap Açma Denetimi** | Loss Prev. | Flags checks printed `> 1` time without modification (indicator of handing the same printed bill to two cash-paying tables) or re-opened after settlement. |
| 18 | `RPT-POS-18` **Uzun Süre Açık Kalan / Unutulan Masa Raporu** | Loss Prev. | Lists tables kept open `> 3 hours` without new item activity or left open across shift changes. |
| 19 | `RPT-POS-19` **Masa Taşıma ve Birleştirme (Merge/Move) Hareket Logu** | Loss Prev. | Tracks every cross-table item transfer, seat split, and table merge to prevent "check shuffling" fraud. |
| 20 | `RPT-POS-20` **Mutfak İstasyonu Hazırlama Süresi (KDS Speed of Service)** | Kitchen KDS | P50 (Median), P90, and P99 preparation times per station (`Grill`, `Hot`, `Cold`, `Pastry`, `Bar`), per hour, and per line cook on duty. |
| 21 | `RPT-POS-21` **Course Pacing (Senkron Çıkış) Başarı ve Gecikme Raporu** | Kitchen KDS | Measures the time delta between the first item and last item of the same course arriving at the `KDS-EXPO` pass (`Target Delta < 90 seconds`). |
| 22 | `RPT-POS-22` **Marş Bekleme vs. Pişirme Süresi Analizi** | Kitchen KDS | Separates waiter hold time (`Order Entered -> Course Fired`) from kitchen prep time (`Course Fired -> Expo Bumped`) and runner transit time (`Expo Bumped -> Served`). |
| 23 | `RPT-POS-23` **86 (Tükenen Ürün) ve KDS Porsiyon Kısıt Raporu** | Kitchen KDS | Logs when items ran out during service, how many hours they were unavailable, and estimated lost revenue from stockouts. |
| 24 | `RPT-POS-24` **Alerjen Sipariş ve HACCP Hijyen Onay Kayıt Raporu** | Kitchen KDS | Legal/HACCP audit log of every allergen-flagged order, the exact station cook who acknowledged clean utensils, and prep timestamps. |
| 25 | `RPT-POS-25` **Açık Büfe Dijital Etiket (E-Ink ESL) Senkron ve Değişim Logu**| Kitchen KDS | Tracks daily buffet chafer assignments, mid-service tray swaps, E-Ink battery/signal health, and allergen display history per session. |
| 26 | `RPT-POS-26` **Kasaba Market Tartılı Ürün (Barkod 27) ve Gramaj Fark Raporu**| Market & IRD| Compares guest PWA ordered weights vs. actual butcher/deli scale-scanned weights (`27xxxxxWWWWWC`) and reconciles daily scale totals vs. POS sales. |
| 27 | `RPT-POS-27` **Daire Damacana Su ve Depozitolu Kap Bakiye Raporu** | Market & IRD| Live balance of 19L water demijohns, glass milk bottles, and BBQ crates currently held in each of the 450 apartments vs. warehouse stock. |
| 28 | `RPT-POS-28` **Buggy Kurye Teslimat Süresi ve Soğuk Zincir SLA Raporu** | Market & IRD| Tracks *Kasaba Market* and *Villa BBQ* order picking time, buggy loading scan time, and door-to-door transit duration across resort zones. |
| 29 | `RPT-POS-29` **Oda Servisi (IRD) Koridor Boş Tepsi Toplama SLA Raporu** | Market & IRD| Tracks every IRD tray (`IRD-TRAY-xxx`), time elapsed outside apartment doors, guest pickup requests, and overdue (`> 90 min`) retrieval breaches. |
| 30 | `RPT-POS-30` **Villa Mangal Paketi Ön Sipariş ve Kasap Hazırlık Listesi** | Market & IRD| Aggregated butcher prep forecast for upcoming Villa BBQ packages by delivery hour, marinade type, and charcoal/accessory kit requirements. |
| 31 | `RPT-POS-31` **Pastane Özel Pasta Sipariş, Kapora ve Üretim Takip Raporu** | Patisserie | Tracks custom cake work orders, sponge/filling BOM deductions, collected deposits vs. final settlement, and restaurant surprise delivery schedules. |
| 32 | `RPT-POS-32` **Personel Yemekhanesi Turnike Geçiş ve Departman Maliyet Raporu**| Staff Dining| Allocates staff cafeteria meals by department cost center, tracks missed vs. attended shifts, payroll deductions for extra meals, and contractor B2B billing. |
| 33 | `RPT-POS-33` **Devremülk Sahibi (Owner) vs. Otel Misafiri Harcama Karşılaştırması**| Resort BI | Compares F&B capture rate, average check, and outlet preference (Market self-catering vs. A La Carte dining) between Timeshare Owners and Hotel Guests. |
| 34 | `RPT-POS-34` **Banket / BEO Garanti Edilen vs. Gerçekleşen Kuver Fark Raporu** | Banquet | Reconciles contracted BEO guaranteed pax against actual POS/turnstile/clicker counts and auto-posts over-consumption supplements to the Master Event Folio. |

---

## Section 6: Production-Grade PostgreSQL DDL Schema

The schema below extends `research004` (Core POS Checks & Fiscal Payments) and `research012` (Recipes, Yield & WMS) with full support for visual floor maps, table merges, seat-level ordering, dynamic BOM modifier multipliers, KDS backward-scheduled course pacing, fractional `1/N` item splits, wireless E-Ink buffet labels, *Kasaba Market* scale barcode parsing, IRD corridor tray tracking, custom patisserie cakes, and staff dining turnstiles.

```sql
-- =============================================================================
-- RESEARCH 020: F&B TABLE SERVICE, KDS PACING, E-INK BUFFET, MARKET & IRD DDL
-- Target Engine: PostgreSQL 16+ (Panoptesh Enterprise Hospitality Schema)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. FLOOR PLANS, TABLES, MERGES & WAITER SHIFT HANDOVERS
-- -----------------------------------------------------------------------------
CREATE TABLE pos_floor_zone (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id           UUID NOT NULL, -- References pos_outlet(id)
    zone_code           VARCHAR(32) NOT NULL, -- e.g., 'MESE-SALON', 'MESE-TERAS'
    zone_name_tr        VARCHAR(100) NOT NULL,
    svg_background_url  TEXT,
    canvas_width_px     INT NOT NULL DEFAULT 1920,
    canvas_height_px    INT NOT NULL DEFAULT 1080,
    default_cover_fee_try NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_smoking_allowed  BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order          INT NOT NULL DEFAULT 1,
    UNIQUE (outlet_id, zone_code)
);

CREATE TABLE pos_dining_table (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id             UUID NOT NULL REFERENCES pos_floor_zone(id) ON DELETE CASCADE,
    table_code          VARCHAR(24) NOT NULL, -- e.g., 'T-14', 'LOCA-2'
    shape_type          VARCHAR(24) NOT NULL DEFAULT 'RECTANGLE'
                        CHECK (shape_type IN ('SQUARE', 'RECTANGLE', 'ROUND', 'BOOTH', 'CABANA')),
    default_seats       INT NOT NULL DEFAULT 4,
    max_seats           INT NOT NULL DEFAULT 6,
    pos_x               INT NOT NULL DEFAULT 0,
    pos_y               INT NOT NULL DEFAULT 0,
    width_px            INT NOT NULL DEFAULT 90,
    height_px           INT NOT NULL DEFAULT 90,
    rotation_deg        INT NOT NULL DEFAULT 0,
    live_status         VARCHAR(24) NOT NULL DEFAULT 'VACANT_CLEAN'
                        CHECK (live_status IN (
                            'VACANT_CLEAN', 'SEATED_NO_ORDER', 'ORDER_ACTIVE',
                            'MAIN_FIRED', 'CHECK_PRINTED', 'DIRTY_BUSSING', 'MERGED_CHILD'
                        )),
    merged_into_table_id UUID REFERENCES pos_dining_table(id),
    active_check_id     UUID,
    assigned_waiter_id  UUID,
    status_updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (zone_id, table_code)
);

CREATE TABLE pos_table_merge_log (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id           UUID NOT NULL,
    primary_table_id    UUID NOT NULL REFERENCES pos_dining_table(id),
    secondary_table_id  UUID NOT NULL REFERENCES pos_dining_table(id),
    master_check_id     UUID NOT NULL,
    merged_by_user_id   UUID NOT NULL,
    merged_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unmerged_at         TIMESTAMPTZ,
    unmerge_trigger     VARCHAR(24) CHECK (unmerge_trigger IN ('AUTO_CHECK_CLOSE', 'MANUAL_SPLIT'))
);

CREATE TABLE pos_waiter_shift_handover (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id               UUID NOT NULL,
    check_id                UUID NOT NULL,
    table_id                UUID NOT NULL REFERENCES pos_dining_table(id),
    from_waiter_id          UUID NOT NULL,
    to_waiter_id            UUID NOT NULL,
    pre_handover_subtotal   NUMERIC(12,2) NOT NULL,
    to_waiter_auth_method   VARCHAR(24) NOT NULL CHECK (to_waiter_auth_method IN ('NFC_BADGE', 'PIN_CODE', 'SUPERVISOR_FORCE')),
    handed_over_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. MODIFIER TREES, ACTION PREFIXES & DYNAMIC BOM GRAM MULTIPLIERS
-- -----------------------------------------------------------------------------
CREATE TABLE pos_modifier_group (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code                VARCHAR(40) NOT NULL UNIQUE, -- e.g., 'STEAK_TEMP', 'BURGER_EXTRAS'
    name_tr             VARCHAR(100) NOT NULL,
    name_en             VARCHAR(100) NOT NULL,
    min_selections      INT NOT NULL DEFAULT 0, -- >=1 makes it a FORCED modifier!
    max_selections      INT NOT NULL DEFAULT 1,
    free_included_qty   INT NOT NULL DEFAULT 0,
    allow_prefixes      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE pos_modifier_option (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    modifier_group_id       UUID NOT NULL REFERENCES pos_modifier_group(id) ON DELETE CASCADE,
    name_tr                 VARCHAR(100) NOT NULL, -- e.g., 'İyi Pişmiş', 'Kars Kaşarı'
    name_en                 VARCHAR(100) NOT NULL,
    base_upcharge_try       NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    linked_inventory_sku_id UUID, -- Links directly to WMS ingredient in research012
    base_bom_gram_qty       NUMERIC(12,4) NOT NULL DEFAULT 0.0000, -- e.g., 40.0000g cheese
    prep_time_delta_sec     INT NOT NULL DEFAULT 0, -- e.g., +240 sec (+4 min) for Well Done!
    routed_kds_station_id   UUID, -- Optional override if modifier routes to a secondary station
    sort_order              INT NOT NULL DEFAULT 1
);

CREATE TABLE pos_modifier_prefix_rule (
    prefix_code             VARCHAR(24) PRIMARY KEY
                            CHECK (prefix_code IN ('DEFAULT', 'NO', 'LIGHT', 'EXTRA', 'DOUBLE', 'ON_SIDE', 'SUB')),
    label_tr                VARCHAR(32) NOT NULL, -- 'SADE/ÇIKAR', 'AZ', 'EKSTRA', 'DUBLE', 'YANDA'
    kds_badge_hex           CHAR(7) NOT NULL,     -- '#EF4444' for NO, '#10B981' for EXTRA
    price_multiplier        NUMERIC(6,2) NOT NULL DEFAULT 1.00,
    bom_gram_multiplier     NUMERIC(6,4) NOT NULL DEFAULT 1.0000, -- 0.0 for NO, 1.5 for EXTRA, 2.0 for DOUBLE
    adds_side_cup_sku_id    UUID -- Deducts 1x 50ml dip cup when prefix_code = 'ON_SIDE' on Takeaway/IRD
);

-- -----------------------------------------------------------------------------
-- 3. CHECK ITEMS, COURSES, FRACTIONAL 1/N SPLITS & VOID/WASTE ROUTING
-- -----------------------------------------------------------------------------
CREATE TABLE pos_check_course_fire_log (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    check_id            UUID NOT NULL,
    course_number       SMALLINT NOT NULL CHECK (course_number BETWEEN 0 AND 9),
    course_label        VARCHAR(40) NOT NULL, -- 'COURSE_1_COLD', 'COURSE_2_WARM', 'COURSE_3_MAIN', 'COURSE_4_DESSERT'
    hold_status         VARCHAR(24) NOT NULL DEFAULT 'HELD'
                        CHECK (hold_status IN ('HELD', 'FIRED', 'RUSH_FIRED', 'ALL_BUMPED_AT_EXPO', 'SERVED')),
    anchor_prep_sec     INT NOT NULL DEFAULT 0, -- Max(D_i) across all items in this course
    fired_at            TIMESTAMPTZ,
    fired_by_user_id    UUID,
    target_expo_at      TIMESTAMPTZ, -- fired_at + anchor_prep_sec
    expo_completed_at   TIMESTAMPTZ,
    UNIQUE (check_id, course_number)
);

CREATE TABLE pos_check_item_detail (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    check_id                UUID NOT NULL,
    sub_check_number        SMALLINT NOT NULL DEFAULT 1, -- 1..N for split checks
    seat_number             SMALLINT NOT NULL DEFAULT 0, -- 0 = Shared/Ortaya, 1..N = Specific Seat
    course_number           SMALLINT NOT NULL DEFAULT 1,
    menu_item_id            UUID NOT NULL,
    combo_group_instance_id UUID, -- Non-null if auto-bundled into a Combo Menu
    -- Fractional Split Support (e.g. 1/3 Kunefe)
    parent_split_item_id    UUID REFERENCES pos_check_item_detail(id),
    quantity                NUMERIC(10,4) NOT NULL DEFAULT 1.0000, -- 0.3333 for 1/3 split
    display_fraction_label  VARCHAR(16), -- '1/3', '1/2', '1/4'
    unit_price_try          NUMERIC(12,2) NOT NULL,
    modifiers_upcharge_try  NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_amount_try     NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    line_total_try          NUMERIC(12,2) NOT NULL, -- Penny-rounded so sum(splits) == original
    vat_rate_pct            NUMERIC(5,2) NOT NULL DEFAULT 10.00,
    -- Kitchen & Lifecycle State
    kds_lifecycle_state     VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
                            CHECK (kds_lifecycle_state IN (
                                'DRAFT', 'COURSE_HELD', 'PACING_HOLD', 'ACTIVE_PREP',
                                'STATION_BUMPED', 'EXPO_BUMPED', 'SERVED', 'VOIDED'
                            )),
    effective_prep_sec      INT NOT NULL DEFAULT 300,
    scheduled_prep_start_at TIMESTAMPTZ, -- T_fire + (D_max - D_i)
    actual_prep_started_at  TIMESTAMPTZ,
    station_bumped_at       TIMESTAMPTZ,
    wms_bom_deducted        BOOLEAN NOT NULL DEFAULT FALSE,
    -- Scale Barcode Metadata (Kasaba Market Prefix 27/29)
    scanned_scale_barcode   VARCHAR(32),
    ordered_weight_gram     NUMERIC(10,2),
    actual_weighed_gram     NUMERIC(10,2),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE pos_check_item_modifier (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    check_item_id           UUID NOT NULL REFERENCES pos_check_item_detail(id) ON DELETE CASCADE,
    modifier_option_id      UUID NOT NULL REFERENCES pos_modifier_option(id),
    prefix_code             VARCHAR(24) NOT NULL DEFAULT 'DEFAULT' REFERENCES pos_modifier_prefix_rule(prefix_code),
    applied_upcharge_try    NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    computed_bom_grams      NUMERIC(12,4) NOT NULL DEFAULT 0.0000 -- base_bom_gram_qty * bom_gram_multiplier
);

CREATE TABLE pos_void_waste_return_log (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    check_item_id           UUID NOT NULL REFERENCES pos_check_item_detail(id),
    check_id                UUID NOT NULL,
    item_state_at_void      VARCHAR(24) NOT NULL, -- 'DRAFT' vs 'ACTIVE_PREP' / 'SERVED'
    physical_fate           VARCHAR(24) NOT NULL
                            CHECK (physical_fate IN ('DRAFT_SCRATCH', 'RETURN_TO_STOCK', 'PHYSICAL_WASTE_SPOILAGE')),
    reason_code             VARCHAR(40) NOT NULL
                            CHECK (reason_code IN (
                                'GUEST_CHANGED_MIND', 'WAITSTAFF_ENTRY_ERROR', 'KITCHEN_DELAY_WALKOUT',
                                'COLD_OR_UNDERCOOKED', 'FOREIGN_OBJECT_QUALITY', 'SPILLAGE_DROPPED_TRAY'
                            )),
    reason_notes            TEXT,
    requested_by_user_id    UUID NOT NULL,
    authorized_by_mgr_id    UUID,
    replacement_refired     BOOLEAN NOT NULL DEFAULT FALSE,
    wms_reversal_txn_id     UUID, -- Populated if RETURN_TO_STOCK
    spoilage_ledger_txn_id  UUID, -- Populated if PHYSICAL_WASTE_SPOILAGE
    voided_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. KDS STATIONS, ALLERGEN HACCP ACK & WIRELESS E-INK BUFFET SMART LABELS
-- -----------------------------------------------------------------------------
CREATE TABLE kds_station_ticket (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    check_item_id           UUID NOT NULL REFERENCES pos_check_item_detail(id) ON DELETE CASCADE,
    kds_station_code        VARCHAR(32) NOT NULL, -- 'KDS-GRILL', 'KDS-HOT', 'KDS-COLD', 'KDS-PASTRY', 'KDS-BAR'
    pacing_state            VARCHAR(24) NOT NULL DEFAULT 'COURSE_HELD'
                            CHECK (pacing_state IN ('COURSE_HELD', 'PACING_HOLD', 'ACTIVE_PREP', 'BUMPED', 'RECALLED')),
    has_severe_allergen     BOOLEAN NOT NULL DEFAULT FALSE,
    allergen_codes_csv      VARCHAR(120), -- e.g., 'GLUTEN,PEANUT'
    haccp_sanitized_ack_by  UUID,         -- Line cook who confirmed clean board/tongs
    haccp_sanitized_ack_at  TIMESTAMPTZ,
    activate_at             TIMESTAMPTZ,  -- Calculated by backward-scheduling formula
    bumped_by_user_id       UUID,
    bumped_at               TIMESTAMPTZ
);

CREATE TABLE buffet_eink_smart_label (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    esl_mac_address         VARCHAR(24) NOT NULL UNIQUE, -- e.g., 'A4:C1:38:99:0F:12'
    outlet_id               UUID NOT NULL,
    buffet_zone_code        VARCHAR(32) NOT NULL, -- 'HOT_BAIN_MARIE', 'COLD_MEZE', 'DESSERT_ISLAND'
    chafer_slot_code        VARCHAR(16) NOT NULL, -- 'H-01' .. 'H-24'
    active_recipe_id        UUID,                 -- Synced from research012 Daily Buffet Production Sheet
    title_tr                VARCHAR(120),
    title_en                VARCHAR(120),
    title_de                VARCHAR(120),
    title_ru                VARCHAR(120),
    title_ar                VARCHAR(120),
    kcal_per_portion        INT,
    allergen_flags_jsonb    JSONB NOT NULL DEFAULT '[]'::jsonb, -- 14 EU/Turkish Codex Allergens
    dietary_badges_jsonb    JSONB NOT NULL DEFAULT '["HALAL"]'::jsonb, -- HALAL, VEGAN, GLUTEN_FREE, CHEF_SPECIAL
    battery_mv              INT NOT NULL DEFAULT 3000,
    last_ota_push_at        TIMESTAMPTZ,
    last_ota_status         VARCHAR(24) DEFAULT 'SYNCED',
    UNIQUE (outlet_id, chafer_slot_code)
);

-- -----------------------------------------------------------------------------
-- 5. APARTMENT DEMIJOHN LEDGER, IRD TRAY RETRIEVAL & PATISSERIE CUSTOM CAKES
-- -----------------------------------------------------------------------------
CREATE TABLE apartment_container_ledger (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    apartment_unit_id       UUID NOT NULL,
    reservation_id          UUID,
    container_type          VARCHAR(32) NOT NULL CHECK (container_type IN ('DAMACANA_19L', 'BBQ_THERMO_BOX', 'MILK_GLASS_1L')),
    base_complimentary_qty  INT NOT NULL DEFAULT 1,
    current_held_qty        INT NOT NULL DEFAULT 1,
    deposit_per_extra_try   NUMERIC(12,2) NOT NULL DEFAULT 250.00,
    last_updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (apartment_unit_id, container_type)
);

CREATE TABLE ird_corridor_tray_tracking (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tray_qr_code            VARCHAR(32) NOT NULL, -- 'IRD-TRAY-042'
    check_id                UUID NOT NULL,
    apartment_unit_id       UUID NOT NULL,
    door_nfc_tag_uid        VARCHAR(64) NOT NULL, -- 'APT-B1-204'
    cloche_count            SMALLINT NOT NULL DEFAULT 1,
    delivered_by_runner_id  UUID NOT NULL,
    delivered_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    guest_requested_pickup_at TIMESTAMPTZ, -- Triggered via Guest PWA button
    sweep_due_at            TIMESTAMPTZ NOT NULL, -- delivered_at + INTERVAL '75 minutes'
    retrieved_by_staff_id   UUID,
    retrieved_at            TIMESTAMPTZ,
    stewarding_checked_in_at TIMESTAMPTZ,
    tray_status             VARCHAR(24) NOT NULL DEFAULT 'IN_ROOM_DINING'
                            CHECK (tray_status IN ('IN_ROOM_DINING', 'PICKUP_REQUESTED', 'OVERDUE_CORRIDOR', 'RETRIEVED_CLEAN'))
);

CREATE TABLE patisserie_custom_cake_order (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number            VARCHAR(32) NOT NULL UNIQUE,
    check_id                UUID NOT NULL,
    guest_profile_id        UUID,
    apartment_unit_id       UUID,
    size_tier_code          VARCHAR(32) NOT NULL, -- 'PAX_4_6', 'PAX_8_10', 'PAX_12_15', 'TIER_2_20PLUS'
    sponge_type             VARCHAR(40) NOT NULL,
    filling_selections_json JSONB NOT NULL,
    coating_type            VARCHAR(40) NOT NULL,
    plaque_inscription_text VARCHAR(160),
    candle_count            SMALLINT NOT NULL DEFAULT 0,
    sparkler_count          SMALLINT NOT NULL DEFAULT 0,
    fulfillment_mode        VARCHAR(32) NOT NULL
                            CHECK (fulfillment_mode IN ('PATISSERIE_PICKUP', 'APARTMENT_DELIVERY', 'RESTAURANT_SURPRISE')),
    target_outlet_id        UUID,
    target_table_code       VARCHAR(24),
    scheduled_due_at        TIMESTAMPTZ NOT NULL,
    total_price_try         NUMERIC(12,2) NOT NULL,
    deposit_collected_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    production_status       VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
                            CHECK (production_status IN ('SCHEDULED', 'IN_PASTRY_PREP', 'CHILLING_READY', 'DELIVERED', 'CANCELLED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE staff_cafeteria_turnstile_log (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id             UUID NOT NULL,
    department_cost_center  VARCHAR(32) NOT NULL,
    badge_uid               VARCHAR(64) NOT NULL,
    meal_period             VARCHAR(24) NOT NULL CHECK (meal_period IN ('BREAKFAST', 'LUNCH', 'DINNER', 'NIGHT_SHIFT')),
    pass_classification     VARCHAR(32) NOT NULL
                            CHECK (pass_classification IN ('ENTITLED_FREE', 'EXTRA_PAYROLL_DEDUCT', 'SUBCONTRACTOR_BILLABLE')),
    internal_meal_cost_try  NUMERIC(10,2) NOT NULL DEFAULT 85.00,
    charged_amount_try      NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    passed_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pos_check_item_course_state ON pos_check_item_detail(check_id, course_number, kds_lifecycle_state);
CREATE INDEX idx_kds_ticket_station_pacing ON kds_station_ticket(kds_station_code, pacing_state, activate_at);
CREATE INDEX idx_ird_tray_active_sweep ON ird_corridor_tray_tracking(tray_status, sweep_due_at) WHERE tray_status <> 'RETRIEVED_CLEAN';
```
