# Strategic Functional & Technical Specification: Enterprise Hospitality Procurement, e-Bidding, Butchery Yield, Buffet Production & F&B Cost Control (SMM)

**Document Reference:** `SPEC-PANOPTESH-PROC-COST-012`  
**Classification:** Core Functional, Cost Accounting & Operational Reasoning Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — *Nar Restoran*, *Kızılcık Restoran*, *Meşe Kafe*, *Lotus Kafe*, Patisserie, Banquet Kitchens, 350-Seat Staff Dining Hall & Multi-Depot Warehouses  
**Competitive Benchmarks:** Oracle Hospitality Materials Control (MC), Crunchtime, MarketMan, ElektraWeb Satınalma / Stok / Maliyet Analizi, Oracle Simphony POS

---

## 1. Executive Overview & Retrospective Architectural Reasoning

### 1.1 Why Standard Inventory (WMS) Is Not Enough for Resort F&B
In [`research004_proposals_upsell_warehouse.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research004_proposals_upsell_warehouse.md) and [`research005_thermal_pos_wristband_hardware.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/llm-notes/research005_thermal_pos_wristband_hardware.md), we defined multi-depot warehousing, FEFO/SKT lot tracking, and POS recipe (BOM) depletion. However, our Phase-2 Red-Team Audit (`P2-E01` through `P2-E10`) and competitive teardown against **Oracle Materials Control (MC)**, **Crunchtime**, and **ElektraWeb Maliyet** revealed four massive operational gaps that cause F&B cost control to fail in real Turkish resorts:

1. **The Open-Buffet Depletion Paradox (*Açık Büfe Sarfiyat Çıkmazı*):**
   * *Reasoning:* In A La Carte cafes (*Meşe Kafe*, *Lotus Kafe*), firing "1x Cheeseburger" on the POS can deduct 1 bun, 180g beef patty, and 20g cheddar via BOM explosion. **In an Open Buffet (*Nar Restoran* & *Kızılcık Restoran* serving 1,200 guests), guests do not order individual dishes at a POS!** They tap their wristband at the turnstile and eat freely from 80 chafing dishes. Therefore, open-buffet inventory cannot be depleted by POS sales; it must be depleted via **Daily Kitchen Batch Production Sheets (*Mutfak Üretim Fişleri*)** coupled with **Post-Service Buffet Leftover & Transformation Logs (*Büfe İade / Dönüşüm ve İmha Fişleri*)**.
2. **The Carcass & Butchery Yield Problem (*Kasaphane Et Parçalama ve Verim Testi*):**
   * *Reasoning:* Narven buys whole lamb carcasses, beef hindquarters (*dana but/kol*), or whole fresh Bolu trout/salmon in kilograms at a single invoice price (e.g., `480 TRY/kg`). Once the resort's butchery (*Kasaphane*) breaks down a 100 kg beef lot into *Bonfile* (Tenderloin), *Antrikot* (Ribeye), *Kontrfile* (Striploin), *Kıyma* (Mince), *Sote* (Stew cubes), *Kemik* (Soup bones), and *Sinir/Fire* (Unusable trim loss), assigning `480 TRY/kg` equally to tenderloin and soup bones distorts A La Carte vs. Staff Dining Hall food cost! We need a **Market-Value Coefficient Butchery Yield Engine**.
3. **Procurement Kickbacks & Receiving Shrinkage (*Satınalma Suistimali ve Mal Kabul Açıkları*):**
   * *Reasoning:* Hospitality purchasing is notoriously vulnerable to single-vendor favoritism, price creep above contracted quotes, and dock clerks clicking "Accept All" without weighing crates. We need **3-Quote e-Bidding (*Teklif Mukayese Cetveli*)**, **Price-Variance Tolerances**, and **Blind Receiving (*Kör Mal Kabul*)** where the receiving clerk's tablet hides the ordered quantity and forces physical scale integration.
4. **Sub-Recipes, Unit-of-Measure (UOM) Conversions & Nested Prep Costing (*Yarı Mamul Reçeteleri*):**
   * *Reasoning:* Kitchens buy flour in `50 kg Sacks`, olive oil in `18 L Tins`, and spices in `kg`, but recipes consume `grams`, `milliliters`, `pinches`, or pre-batched **Sub-Recipes (*Yarı Mamuller*)** like *Demi-Glace Sauce*, *Béchamel*, *Baklava Yufkası*, or *Poğaça Hamuru* produced 2 days earlier.

```mermaid
graph TB
    subgraph Procurement_Suite["1. e-Procurement & Vendor Bidding (ElektraWeb / MarketMan Superset)"]
        PR[Department Purchase Request<br/>Satınalma Talebi & Par-Level Trigger]
        RFQ[3-Vendor e-Bidding Portal<br/>Teklif Toplama & Mukayese Cetveli]
        PO[Approved Purchase Order<br/>Sipariş Formu & Contract Price Lock]
        MarketList[Daily Fresh Produce Market List<br/>Günlük Pazar / Hal Listesi]
    end

    subgraph Receiving_Dock["2. Blind Receiving & Cold-Chain Gate (Mal Kabul)"]
        BlindRec[Blind Receiving Tablet + Bluetooth Scale<br/>Kör Mal Kabul: Ordered Qty Hidden]
        HACCPGate[ISO 22000 HACCP Temp & Hygiene Gate<br/>Vehicle & Core Temp Probe + Photo]
        Match3Way[3-Way Invoice Match Engine<br/>PO vs Physical Receipt vs Logo/Mikro e-Irsaliye/e-Fatura]
    end

    subgraph Kitchen_Production["3. Butchery, Prep & Buffet Production (Oracle MC Superset)"]
        Butchery[Butchery Yield & Carcass Breakdown<br/>Kasaphane Parçalama & Katsayılı Maliyet]
        SubRecipe[Sub-Recipe Batch Prep<br/>Yarı Mamul Üretim & Lot/SKT Tagging]
        BuffetBatch[Open-Buffet Production Order<br/>Nar/Kızılcık Büfe Üretim Fişi]
        BuffetReturn[Post-Buffet Leftover & Transformation<br/>Soğuk İade, Personel Yemeği Dönüşüm, Fire]
    end

    subgraph Cost_Control["4. Beverage & Monthly Cost Accounting (SMM)"]
        BarControl[Beverage Flowmeter & Bottle Weight Audit<br/>Bira/Alkol/Meşrubat Zayi Kontrolü]
        SMMEngine[Theoretical vs Actual Cost Engine<br/>Satılan Malın Maliyeti & Pax Cost Analysis]
    end

    PR --> RFQ
    RFQ --> PO
    MarketList --> PO
    PO --> BlindRec
    BlindRec --> HACCPGate
    HACCPGate --> Match3Way
    Match3Way --> Butchery
    Match3Way --> SubRecipe
    Butchery --> BuffetBatch
    SubRecipe --> BuffetBatch
    BuffetBatch --> BuffetReturn
    BuffetReturn --> SMMEngine
    BarControl --> SMMEngine
```

---

## 2. End-to-End Procurement, e-Bidding & Supplier Portal (*Satınalma ve İhale Yönetimi*)

### 2.1 Purchase Requisitions (*Satınalma Talep Fişi*) & Auto-Replenishment
1. **Trigger Sources:**
   * **Par-Level Auto-Generation:** When Central Warehouse stock for an item drops below `min_safety_stock + lead_time_demand` (factoring in upcoming 14-day occupancy and confirmed BEO banquet pax!), the system drafts a suggested Purchase Requisition.
   * **Department Manual Request:** Executive Chef, Technical Chief, or Executive Housekeeper creates an ad-hoc request (e.g., specialized conference floral decor, replacement boiler valve).
   * **Daily Fresh Market List (*Günlük Pazar / Hal Listesi*):** A dedicated rapid-entry grid for perishables (vegetables, fruits, fresh fish, daily dairy) submitted by the Executive Chef by `16:00` every afternoon for next-morning `06:30` delivery.
2. **Multi-Stage Approval Workflow (Rule 2 Maker-Checker):**
   * Requisition $\rightarrow$ Warehouse Stock Check (verifies item isn't already sitting in another depot) $\rightarrow$ Purchasing Manager (`L2`) $\rightarrow$ Cost Control Manager Review $\rightarrow$ Financial Director / GM (`L3`) approval if total exceeds L4-configured budget thresholds.

### 2.2 Supplier e-Bidding & Quote Comparison Matrix (*Teklif Toplama ve Mukayese Cetveli*)
* **Automated RFQ Dispatch:** Purchasing selects 3 to 10 approved vendors (*Onaylı Tedarikçi Listesi*) and dispatches a tokenized magic-link **Supplier Bidding Portal** invite via Email/WhatsApp/SMS.
* **Vendor Self-Service Bid Entry:** Vendors input unit price, KDV rate, brand/specification, payment term (*Vade Gün Sayısı*: e.g., 30 days, 60 days, 90 days), delivery lead time, and minimum order quantity.
* **NPV-Adjusted Comparison Matrix (*Vade Farkı Arındırılmış Mukayese Cetveli*):**
  * *Reasoning:* In high-inflation Turkish markets, a vendor quoting `100 TRY` with **cash on delivery (0 days)** is often more expensive in real financial terms than a vendor quoting `106 TRY` with **60-day payment terms**!
  * Panoptesh evaluates quotes using the L4 Constant Panel's monthly cost-of-capital discount rate (`procurement.monthly_discount_rate_pct`) to display both **Nominal Price** and **Net Present Value (NPV) Adjusted Price**, highlighting the true lowest-cost bid per line item.
* **Split-Award & Justification Enforcement:**
  * Purchasing can award line-by-line to the best vendor or award the entire bundle.
  * If a buyer selects a vendor that is **not** the lowest NPV bid (e.g., due to superior quality or faster delivery), the system requires a mandatory `higher_bid_selection_reason` code (`QUALITY_SPEC`, `URGENT_DELIVERY`, `SINGLE_SOURCE_BRAND`) and routes the PO to `L3` for explicit exception sign-off.

### 2.3 Blanket Contracts (*Çerçeve Sözleşmeler*) & Price-Creep Guardrails
* For recurring staples (fuel, bulk flour, pool chlorine, laundry detergents, meat contracts), L3 locks a **Blanket Purchase Contract** with fixed prices or index-linked formulas (`TCMB FX` or `TÜİK Food Index`) and volume caps.
* Any PO or supplier e-İrsaliye/e-Fatura exceeding the contracted unit price by more than `procurement.price_tolerance_pct` (e.g., `0.5%`) is hard-blocked at the 3-Way Match gate.

---

## 3. Blind Receiving (*Kör Mal Kabul*), Cold-Chain HACCP Gate & 3-Way Match

### 3.1 Blind Receiving Mode (*Kör Mal Kabul*)
* **The Operational Problem:** When a supplier delivers 40 crates of tomatoes alongside a Purchase Order showing `1,000 kg`, lazy or colluding dock staff simply type `1,000 kg` without weighing every crate.
* **The Panoptesh Solution:**
  * When `procurement.blind_receiving_enabled = TRUE` (configurable per item category), the Receiving Clerk's rugged tablet displays the **item name, brand specification, and required unit of measure**, but **masks the ordered quantity (`??? kg`)**.
  * The clerk must place the pallet/crates on the RS-232/Bluetooth industrial dock scale (or manually enter the physical count after tare weight *Dara* deduction).
  * If the weighed quantity deviates from the PO beyond the L4 tolerance (`procurement.qty_over_delivery_max_pct` / `qty_short_delivery_alert_pct`), the tablet alerts the Purchasing Manager:
    * **Short Delivery (*Eksik Teslimat*):** Accepts actual weight, keeps PO partially open for backorder or closes short.
    * **Over Delivery (*Fazla Teslimat*):** Blocks acceptance above tolerance unless L2 Purchasing authorizes an override.

### 3.2 ISO 22000 HACCP Cold-Chain & Quality Inspection Gate
For every perishable F&B delivery (`MEAT_FROZEN`, `POULTRY_CHILLED`, `SEAFOOD`, `DAIRY`, `PRODUCE`):
1. **Mandatory Temperature Probe Capture:**
   * Vehicle ambient refrigerator temperature (`vehicle_temp_celsius`).
   * Product core temperature (`product_core_temp_celsius` via Bluetooth IR/probe thermometer or manual input).
   * Evaluated against L4 HACCP bounds (e.g., Frozen Meat must be $\le -18^\circ\text{C}$; Chilled Poultry $\le +4^\circ\text{C}$).
2. **Organoleptic & Packaging Checklist:** Packaging intact, no ice-crystal thaw/refreeze signs, halal/veterinary health certificate (*Veteriner Sağlık Raporu*) attached, mandatory `lot_number` and `expiry_date` (*SKT*) at least X% of total shelf-life remaining (`wms.min_remaining_shelf_life_pct`, e.g., 75%).
3. **Non-Conformity Rejection (*Mal Kabul Red Tutanak Fişi*):**
   * If temperature fails (e.g., Chilled Chicken arrives at $+9.5^\circ\text{C}$), the system blocks warehouse entry, generates a digital **Goods Rejection Protocol (*Mal Kabul Red Tutanağı*)** with tablet photo evidence and driver signature, notifies the supplier automatically, and logs an ISO 22000 vendor quality demerit score.

### 3.3 Automated 3-Way Match (`PO` $\leftrightarrow$ `Goods Receipt` $\leftrightarrow$ `Logo/Mikro e-Fatura`)
* Compares line-by-line:
  1. **Approved Purchase Order (`PO`)**: Authorized unit price, payment terms, KDV.
  2. **Physical Goods Receipt (`Ambar Giriş / Mal Kabul Fişi`)**: Actual accepted net weight/quantity after tare and quality rejections.
  3. **Supplier e-Fatura / e-İrsaliye (via Logo/Mikro Bridge)**: Billed quantity and unit price.
* Only 100% matched (or L3-resolved variance) receipts are released to the Logo/Mikro Gate Forwarder for payable posting.

---

## 4. Multi-Unit Conversions, Sub-Recipes & The Butchery Yield Engine (*Kasaphane*)

### 4.1 Multi-Dimensional Unit of Measure (UOM) Graph
Every inventory SKU supports a 3-tier UOM hierarchy with item-specific density/tare factors:
* **Purchasing UOM (*Satınalma Birimi*):** e.g., `Sack (50 kg)`, `Tin (18 L)`, `Case (24 x 330ml)`.
* **Storage / Stock-Counting UOM (*Stok / Sayım Birimi*):** e.g., `kg`, `Liter`, `Bottle`.
* **Recipe / Consumption UOM (*Reçete Sarf Birimi*):** e.g., `gram`, `milliliter`, `piece`, `cl` (centiliter for spirits).

### 4.2 Nested Sub-Recipes (*Yarı Mamul Reçeteleri*) & Allergen Inheritance
* Supports up to **5 levels of nested sub-recipes** (loop-protected via DAG validation, Rule 1):
  * `Raw Materials (Flour, Butter, Milk, Nutmeg)` $\rightarrow$ `Level 1 Sub-Recipe: Béchamel Sauce (Batch 20L)` $\rightarrow$ `Level 2 Dish: Hünkar Beğendi / Moussaka`.
* **Batch Prep Execution (*Yarı Mamul Üretim Fişi*):** When the prep kitchen produces 40 kg of *Baklava* or 50 L of *Bone Broth*, raw ingredients are depleted via FEFO from the Main Kitchen Depot, and a new internal lot (`PREP-LOT-20261104-01`) with a strict internal shelf-life (*İç SKT*, e.g., 48 hours at $+4^\circ\text{C}$) is created in inventory.
* **Automatic Allergen & Nutritional Roll-Up:** Any allergen (`GLUTEN`, `DAIRY`, `PEANUT`, `TREE_NUT`, `SESAME`, `EGG`, `FISH`, `SHELLFISH`, `SOY`, `CELERY`, `MUSTARD`, `SULFITES`) tagged on a raw ingredient automatically propagates up through every sub-recipe and final dish, printing directly onto digital buffet signage cards (*Büfe İsimlik Kartları*) and QR menus!

### 4.3 The Butchery & Fish Yield Engine (*Kasaphane Parçalama ve Maliyet Dağıtım Motoru*)
When the Butchery (*Kasaphane*) withdraws `100 kg` of `Raw Beef Hindquarter (Dana But - Karkas)` at `500 TRY/kg` (`Total Input Cost = 50,000 TRY`), it executes a **Butchery Breakdown Slip (*Et Parçalama Fişi*)**:

| Output Cut (*Çıkan Ürün*) | Actual Weight ($W_i$) | Yield % | Market Value Coefficient ($K_i$) | Weighted Value ($W_i \times K_i$) | Allocated Total Cost | **Allocated Unit Cost (TRY/kg)** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dana Bonfile (Tenderloin)** | 6.0 kg | 6.0% | `3.20` | 19.20 | 8,727.27 TRY | **1,454.55 TRY/kg** |
| **Dana Antrikot / Kontrfile** | 18.0 kg | 18.0% | `2.10` | 37.80 | 17,181.82 TRY | **954.55 TRY/kg** |
| **Dana Sote / Kuşbaşı** | 32.0 kg | 32.0% | `1.25` | 40.00 | 18,181.82 TRY | **568.18 TRY/kg** |
| **Dana Kıyma (Mince)** | 24.0 kg | 24.0% | `0.90` | 21.60 | 9,818.18 TRY | **409.09 TRY/kg** |
| **Çorbalık Kemik (Soup Bones)** | 14.0 kg | 14.0% | `0.10` | 1.40 | 636.36 TRY | **45.45 TRY/kg** |
| **Sinir / Zayi Fire (Trim Loss)** | 6.0 kg | 6.0% | `0.00` | 0.00 | 0.00 TRY (Absorbed) | **0.00 TRY/kg** |
| **TOTAL** | **100.0 kg** | **100%** | — | **110.00** | **50,000.00 TRY** (*Exact!*) | — |

*(Note: In the table above, let $\sum W_i K_i = 19.2 + 37.8 + 40.0 + 21.6 + 1.4 = 120.0$. Each cut receives $\text{Cost}_i = \text{TotalInputCost} \times \frac{W_i K_i}{\sum W_j K_j}$, guaranteeing to 4 decimal places that $\sum \text{Cost}_i \equiv \text{TotalInputCost}$ while absorbing trim loss proportionally across usable cuts!)*
* **Variance vs. Standard Yield Test:** If the butcher's actual *Bonfile* yield is `4.2%` against a standard test profile of `6.0%`, or trim loss exceeds `7.5%`, the system triggers an immediate Cost Control variance alert!

---

## 5. Open-Buffet Batch Production, Leftover Transformation & Beverage Control

### 5.1 Open-Buffet Production & Leftover Lifecycle (*Açık Büfe Üretim, Dönüşüm ve Fire*)
For *Nar Restoran*, *Kızılcık Restoran*, and *Personel Yemekhanesi*:
1. **Pre-Service Production Plan (*Büfe Üretim Planı*):**
   * Pulling live evening HB/FB/AI expected headcount by adult/child bracket from Suite 2 (e.g., `620 Adults + 140 Children = 690 Adult-Equivalent Meal Units`), the system calculates suggested batch quantities per dish based on historical consumption gram-per-pax curves.
2. **Batch Production Depletion (*Büfe Üretim Fişi*):**
   * Kitchen produces e.g. `45 kg Tas Kebabı`, `30 kg Rice Pilaf`, `60 Trays Baklava`. Raw and sub-recipe ingredients are depleted from the Main Kitchen Depot into `BUFFET_WIP_COST`.
3. **Post-Service Reconciliation (*Büfe Kapanış ve Dönüşüm Fişi*):**
   At `22:00` when the buffet closes, the Sous Chef records remaining unserved trays into three buckets:
   * **Bucket A: Safe Cold/Pastry Return to Chiller (*Soğuk Hava İade*):** Unopened cold mezes, whole desserts, packaged cheeses that never left the cold chain return to kitchen stock with a 24h priority FEFO tag.
   * **Bucket B: Culinary Transformation / Staff Cafeteria Transfer (*Dönüşüm / Personel Yemekhanesi Transferi*):** Safe unserved hot trays or proteins transferred to the **Staff Dining Hall Cost Center (`STAFF_DINING_CC`)** or re-purposed into secondary prep items, crediting `MAIN_RESTAURANT_CC` food cost and debiting `STAFF_DINING_CC` at L4-configured transfer valuation!
   * **Bucket C: Chafing Dish Spoilage / Buffet Waste (*Büfe Teşhir Zayisi*):** Weighed on the kitchen waste scale; logged to `BUFFET_DISPLAY_WASTE` to calculate **Net Consumed Gram/Pax** vs. **Display Overproduction Waste %**.

### 5.2 Beverage Control, Draft Flowmeters & Partial Bottle Weighing
* **Draft Beverage / Post-Mix Telemetry (*Fıçı ve Post-Mix Sayaç Kontrolü*):** Compares flowmeter liters dispensed at Vitamin Bars / Cafes against POS-rung glasses (accounting for L4-parameterized foam/line-cleaning allowance).
* **Open Bottle Scale Inventory (*Açık Şişe Tartım Sayımı*):** During end-of-month bar inventory, bartenders place open syrup/beverage bottles on a Bluetooth scale; the system subtracts `empty_bottle_tare_grams` and divides by `liquid_specific_gravity` to compute exact remaining milliliters to 1% accuracy.

### 5.3 Daily & Monthly Food Cost Reconciliation (*SMM - Satılan Malın Maliyeti & Kuver Maliyeti*)
Calculates daily and monthly KPIs per outlet and board regime:
* **Theoretical Food Cost %** vs. **Actual Food Cost %** ($\text{Opening} + \text{Purchases} + \text{Transfers In} - \text{Transfers Out} - \text{Staff Meal Credit} - \text{Closing}$).
* **Cost Per Meal Cover (*Kişi Başı Kuver Maliyeti*):** Exact TL cost per Breakfast cover, Dinner Buffet cover, Coffee Break cover, and Staff Meal cover.

---

## 6. Production PostgreSQL DDL Schema (Procurement, Butchery & Buffet Production)

```sql
-- =============================================================================
-- 1. PURCHASE REQUISITIONS, 3-QUOTE e-BIDDING & BLIND RECEIVING
-- =============================================================================
CREATE TABLE proc_rfq_tenders (
    rfq_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_number VARCHAR(32) NOT NULL,
    title VARCHAR(255) NOT NULL,
    status VARCHAR(24) NOT NULL CHECK (status IN (
        'OPEN_FOR_BIDS','EVALUATION','L2_AWARD_PROPOSED','L3_APPROVED','CANCELLED'
    )),
    bidding_deadline TIMESTAMPTZ NOT NULL,
    monthly_discount_rate_pct NUMERIC(8,4) NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE proc_vendor_bids (
    bid_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rfq_id UUID NOT NULL REFERENCES proc_rfq_tenders(rfq_id),
    vendor_account_id UUID NOT NULL,
    sku_id UUID NOT NULL,
    quoted_qty NUMERIC(18,4) NOT NULL,
    nominal_unit_price NUMERIC(18,4) NOT NULL,
    payment_term_days INTEGER NOT NULL DEFAULT 0,
    npv_adjusted_unit_price NUMERIC(18,4) NOT NULL,
    is_awarded BOOLEAN NOT NULL DEFAULT FALSE,
    higher_bid_selection_reason VARCHAR(64),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE TABLE wms_goods_receipt_inspections (
    inspection_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_order_id UUID NOT NULL,
    sku_id UUID NOT NULL,
    blind_mode_active BOOLEAN NOT NULL DEFAULT TRUE,
    gross_scale_weight NUMERIC(18,4) NOT NULL,
    tare_weight NUMERIC(18,4) NOT NULL DEFAULT 0,
    accepted_net_qty NUMERIC(18,4) NOT NULL,
    rejected_qty NUMERIC(18,4) NOT NULL DEFAULT 0,
    vehicle_temp_c NUMERIC(5,2),
    product_core_temp_c NUMERIC(5,2),
    haccp_passed BOOLEAN NOT NULL DEFAULT TRUE,
    rejection_reason_code VARCHAR(64),
    evidence_photo_uri TEXT,
    lot_number VARCHAR(64) NOT NULL,
    expiry_date DATE NOT NULL,
    inspected_by UUID NOT NULL,
    inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. BUTCHERY YIELD BREAKDOWN & OPEN-BUFFET BATCH PRODUCTION (APPEND-ONLY)
-- =============================================================================
CREATE TABLE fnb_butchery_yield_slips (
    butchery_slip_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slip_number VARCHAR(32) NOT NULL UNIQUE,
    source_depot_id UUID NOT NULL,
    input_sku_id UUID NOT NULL,
    input_lot_number VARCHAR(64) NOT NULL,
    input_weight_kg NUMERIC(18,4) NOT NULL CHECK (input_weight_kg > 0),
    input_total_cost NUMERIC(18,4) NOT NULL CHECK (input_total_cost >= 0),
    trim_waste_weight_kg NUMERIC(18,4) NOT NULL DEFAULT 0,
    standard_yield_variance_pct NUMERIC(8,4) NOT NULL DEFAULT 0,
    executed_by UUID NOT NULL,
    approved_by_chef UUID,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE fnb_butchery_yield_outputs (
    output_line_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    butchery_slip_id UUID NOT NULL REFERENCES fnb_butchery_yield_slips(butchery_slip_id),
    output_sku_id UUID NOT NULL,
    output_lot_number VARCHAR(64) NOT NULL,
    output_weight_kg NUMERIC(18,4) NOT NULL CHECK (output_weight_kg > 0),
    market_value_coefficient NUMERIC(10,4) NOT NULL CHECK (market_value_coefficient >= 0),
    allocated_total_cost NUMERIC(18,4) NOT NULL,
    allocated_unit_cost_per_kg NUMERIC(18,4) NOT NULL
);

CREATE TABLE fnb_buffet_production_runs (
    production_run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outlet_id UUID NOT NULL,
    service_date DATE NOT NULL,
    meal_period VARCHAR(24) NOT NULL CHECK (meal_period IN ('BREAKFAST','LUNCH','DINNER','IFTAR','SAHUR','STAFF_MEAL')),
    forecast_adult_covers INTEGER NOT NULL,
    forecast_child_covers INTEGER NOT NULL,
    actual_turnstile_covers INTEGER,
    gross_production_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
    cold_return_credit NUMERIC(18,4) NOT NULL DEFAULT 0,
    staff_cafeteria_transfer_credit NUMERIC(18,4) NOT NULL DEFAULT 0,
    display_waste_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
    net_consumed_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
    closed_by UUID,
    closed_at TIMESTAMPTZ
);
```

