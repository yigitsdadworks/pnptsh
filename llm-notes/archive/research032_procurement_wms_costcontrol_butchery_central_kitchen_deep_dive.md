# Panoptesh Enterprise Hospitality ERP — Research 032: Materials Management, Multi-Depot WMS, Central Commissary Kitchen (`Cook-Chill`), Butchery/Fishery Yield Matrices, Bluetooth Bar Control & USALI Actual-vs-Theoretical (`AvT`) Cost Control Architecture

**Target Flagship Deployment**: **Narven Termal Kasaba (Bolu, Turkey)** — 450,000 m² mixed-use thermal resort, 1,200+ accommodation units (Hotel, Timeshare/`Devremülk` Villas, Apartments), 12+ F&B outlets, 3,500+ daily banquet/buffet covers, Central Commissary Kitchen (*Merkezi Hazırlık Mutfağı*), In-House Butchery (*Kasaphane*), Fishery (*Balıkhane*), Patisserie (*Pastane*), and 25+ physical & virtual storage sub-depots.

---

## Section 1: Hospitality Materials Management, Culinary Production & Cost Control Competitor Matrix (55 Capabilities)

Hospitality inventory and food cost control in a mega-resort differs fundamentally from retail or manufacturing ERP. A single raw material (e.g., a 240 kg whole beef carcass or 1,000 kg of Bolu potatoes) undergoes **multi-stage physical transformation**, **by-product co-generation**, **thermal cooking shrinkage**, **buffet batch-to-display transfers**, and **post-buffet culinary repurposing** before a single kuruş of revenue is recorded on a POS check or included in a Half-Board (*Yarım Pansiyon*) / Timeshare package allocation.

The table below evaluates **Oracle Hospitality Materials Control (Fidelio MC)**, **BirchStreet Systems**, **CrunchTime!**, **Fourth Inventory (Adaco)**, **MarketMan / Apicbase**, and **Logo Tiger 3 + ElektraWeb Stock** against the **Panoptesh WMS, Culinary Production & Cost Control Engine** across **55 enterprise capabilities**.

| # | Capability / Architectural Dimension | Oracle Fidelio MC | BirchStreet Systems | CrunchTime! | Fourth (Adaco) | MarketMan / Apicbase | Logo Tiger 3 + ElektraWeb | **Panoptesh WMS & Cost Engine** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1.1** | **Multi-Depot Topology & Cold-Chain WMS** | | | | | | | |
| 1 | 30+ Hierarchical Depot & Sub-Depot Tree (`Ana Depo` → `Merkezi Mutfak` → `A La Carte` → `İstasyon`) | Full | Full | Full | Full | Partial (Flat outlets) | Full (Logo Warehouses) | **Full (Unlimited DAG Depot Graph + Station Bins)** |
| 2 | Dual-Unit Catch-Weight Inventory (`Adet/Koli` + Exact `kg/g` Scale Weight per Lot) | Partial | Partial | Partial | Partial | Weak | Custom Logo Add-on | **Native Dual-UOM Catch-Weight Ledger (`catch_weight_kg` + `piece_count`)** |
| 3 | FEFO (First-Expired, First-Out) Strict Barcode Enforcement at Picking | Weak (FIFO Costing only) | Partial | Partial | Partial | Weak | Partial (Logo Mobile) | **Hard Mobile Scanner Gatekeeper (Blocks Newer Lot Scan without Override)** |
| 4 | Goods Receiving Dock Cold-Chain Core Temp Interlock (`<= +4°C` Chilled, `<= -18°C` Frozen) | Manual Note | Module Add-on | Manual | Manual | Manual Photo | None | **Bluetooth Probe Hardware Interlock (Blocks Waybill `İrsaliye` Posting)** |
| 5 | GİB `e-İrsaliye` & `e-Fatura` Direct Line-Item 3-Way Match (`PO` vs `Scale Receipt` vs `e-Fatura`) | Requires Local Integrator | Requires Local Integrator | None | None | None | Native (Logo) | **Native Turkish GİB UBL-TR 2.1 XML Parser + Price/Weight Tolerance Gate** |
| 6 | Supplier Quality Scorecard (Temp Rejects, Short-Weight Variance, Late Delivery) | Basic | Strong | Strong | Moderate | Basic | Basic | **Automated Real-Time Vendor SLA & Yield-Adjusted Cost Scoring** |
| 7 | Allergen & Halal/Cross-Contamination Zone Segregation in Putaway | None | Basic Tags | Basic Tags | Basic Tags | Strong (Apicbase) | None | **Zone-Level Storage Rules (Blocks Allergen/Non-Halal Co-Location)** |
| 8 | Automated Par-Level Replenishment Driven by PMS Occupancy & Banquet BEO Forecast | Manual/Historical | Historical | Forecast-Driven | Historical | Sales-Driven | Manual | **Direct PMS + BEO + `Devremülk` Check-In Curve MRP Engine** |
| 9 | Blind Mobile Cycle Counting with Variance Re-Count Trigger | Yes | Yes | Yes | Yes | Yes | Yes | **Dynamic ABC Velocity Cycle Count + Instant Scale Tare Verification** |
| 10 | Consignment Stock (*Konsinye*) & Returnable Packaging (`Fıçı`, `Kasa`, `Damacana`, `Palet`) Ledger | Basic | Yes | Yes | Yes | Weak | Yes (Logo `Depozito`) | **Automated Deposit & Container Custody Ledger per Supplier** |
| **1.2** | **Central Commissary Kitchen (*Merkezi Hazırlık Mutfağı*) & `Cook-Chill`** | | | | | | | |
| 11 | Multi-Level Sub-Recipe BOMs (5+ Nested Levels of Prep) | Yes | Yes | Yes | Yes | Yes | Limited (3 Levels) | **Unlimited Recursive DAG BOM with Dynamic Yield Inheritance** |
| 12 | Batch Production Work Orders (`İş Emri`) with Real-Time Ingredient Backflushing or Lot Scanning | Batch Entry | Yes | Yes | Yes | Yes | Manufacturing Module | **Step-by-Step Kitchen Tablet KDS Work Orders + Mandatory Lot Scanning** |
| 13 | **ISO 22000 Blast Chiller (`Cook-Chill`) Time-Temperature Curve Hardware Gatekeeper** | None | None | None | None | None | None | **Native Modbus/BLE Core Probe Curve Validator (`+65°C` to `<=+10°C` in 120m)** |
| 14 | Automated Shelf-Life Barcode Label Printing Locked Behind Cooling Curve Pass | None | None | None | None | Basic Prep Labels | None | **ZPL Thermal Label Locked Until Blast-Chill Cycle Passes ISO 22000 Gate** |
| 15 | 72-Hour Chilled / 30-Day Frozen Sub-Recipe Expiry Lock at Satellite Kitchen Issue | None | None | Partial | None | None | None | **Hard POS/Transfer Block on Expired Sub-Recipe Lot Barcodes** |
| 16 | Central Patisserie (*Pastane*) & Bakery Tray/Portion Multi-Output Yield Splitting | Manual | Basic | Moderate | Moderate | Basic | Manual | **Multi-Output Batch Split (Whole Cake vs Buffet Mini-Portion vs Trim)** |
| 17 | Internal Requisition Consolidation Across 12+ Outlets into Single Commissary Prep Run | Basic | Strong | Strong | Strong | Moderate | Manual | **Automated Nightly Prep MRP Aggregator (Consolidates 12 Outlet Requisitions)** |
| 18 | In-Transit Cold Cart (`Termobox`) Custody & Delivery Receipt Confirmation by Satellite Sous-Chef | None | Basic | Basic | Basic | None | None | **Dual-Signoff QR Handshake (`Commissary Dispatch` → `Outlet Temp Check`)** |
| **1.3** | **Butchery (*Kasaphane*), Fishery (*Balıkhane*) & Produce Yield Matrices** | | | | | | | |
| 19 | Whole Carcass / Primal Deconstruction (`Butchery Test`) into Multiple Prime & Secondary Cuts | Basic | Moderate | Moderate | Moderate | Weak | Custom Production | **Dedicated Butchery Deconstruction Workbench with Live Floor Scale Feed** |
| 20 | **Market-Value Coefficient Relative Cost Allocation Across Cuts (`Bonfile` vs `Kıyma` vs `Kemik`)** | Manual % | Fixed % | Fixed % | Manual % | None | Manual | **Dynamic Market-Index Coefficient Costing (Prevents Underpricing Prime Cuts)** |
| 21 | By-Product Co-Generation Crediting (`Kemik` → Broth, `Yağ/Deri` → Rendering/Staff Meal) | Manual | Partial | Partial | Partial | None | Manual | **Automatic Co-Product Stock Creation & Negative Cost Credit to Prime Cuts** |
| 22 | Whole Fish Scaling, Gutting & Filleting Yield Matrix (`Fileto`, `Çorbalık Baş/Kılçık`, `Fire`) | Manual | Basic | Basic | Basic | None | Manual | **Species-Specific Fishery Matrix with Season/Size Grade Yield Tolerances** |
| 23 | Seasonal Produce Dynamic `AP` (As Purchased) to `EP` (Edible Portion) Trim Tables | Static % | Static % | Static % | Static % | Static % | Static % | **Season- & Supplier-Calibrated Dynamic `AP→EP` Trim Matrix** |
| 24 | Multi-Stage Thermal Cooking Shrinkage (`Raw EP` → `Cooked EP` by Method: Grill, Boil, Braise) | Single Yield % | Single Yield % | Two-Stage | Single Yield % | Two-Stage | Single Yield % | **3-Stage Yield Chain (`AP Weight` → `Trimmed Raw EP` → `Cooked Plated EP`)** |
| 25 | Butcher / Fishmonger Operator Efficiency & Trim Variance Leaderboard | None | None | None | None | None | None | **Per-Operator Yield Benchmark & Excess Trim Alerting (`Tutanak` Trigger)** |
| 26 | Dry-Aging Cabinet (*Dry-Age Dolabı*) Moisture Loss & Crust Trim Cost Escalation Tracker | None | None | None | None | None | None | **Daily Weight-Loss Accrual & Automatic Unit-Cost Appreciation per Rib Sub-Lot** |
| **1.4** | **Buffet Management, Banquet BEO Production & Leftover Transformation** | | | | | | | |
| 27 | Open Buffet (*Açık Büfe*) Batch Pan Issuance by Weight (`GN 1/1 Küvet` Gross - Tare) | Manual Transfer | Manual | Manual | Manual | None | Manual | **Live Buffet Runner Scale Station (Scans GN Pan QR + Captures Net kg)** |
| 28 | Post-Service Safe Chilled Buffet Return & Re-Weighing (`Büfe İade Tartımı`) | Manual | Manual | Manual | None | None | Manual | **HACCP-Gated Return Scale (Allows Return Only if Surface Temp `<= +8°C`)** |
| 29 | **2nd-Life Culinary Transformation Costing (Roast Beef → Cold Cuts/Soup; Fruit → Jam)** | None | None | None | None | None | None | **Transformation Work Order (Revalues Returned Batch at Markdown % into New SKU)** |
| 30 | True Net Cost per Buffet Cover (`Açık Büfe Kişi Başı Maliyet`) by Meal Period & Guest Segment | End-of-Month | Daily Estimate | Daily | End-of-Month | None | Manual Excel | **Real-Time Per-Service (`Kahvaltı/Öğle/Akşam`) Cost per Adult-Equivalent Cover** |
| 31 | Child / Infant / Thermal Day-Pass Weighted Cover Normalization (`0.0 / 0.5 / 1.0 Katsayı`) | Manual | Manual | Basic | Manual | None | Manual | **Automated PMS Turnstile + Age-Bracket Weighted Cover Denominator** |
| 32 | Biogas / Animal Feed / Municipal Organic Waste (`Organik Atık`) Tare-Scale Disposal Logging | None | None | None | None | Basic | None | **Smart Waste Scale Integration (Categorizes Prep Waste, Buffet Spoilage, Plate Waste)** |
| **1.5** | **Bar & Beverage Control (Bluetooth Scales, TAPDK Bandrol & Draft Flow)** | | | | | | | |
| 33 | **Bluetooth Gram-Scale Open Bottle Inventory (`(Gross - Tare) / Specific Gravity`)** | 1/10th Visual Tenths | 3rd-Party Integration | 3rd-Party (Bevager) | 3rd-Party | Partial | Visual Tenths | **Native 3-Second BLE Gram Scale + Pre-Seeded 2,500+ Bottle Tare & Density DB** |
| 34 | **Turkish GİB / TAPDK Bandrol & Serialized QR Neck Stamp per Issued Bottle** | None | None | None | None | None | None | **Mandatory Serialized QR Neck Label at Store Issue + TAPDK Bandrol Audit** |
| 35 | **Full-for-Empty (`Birebir Boş Şişe Değişimi`) Bar Crush-Bin QR Scan Interlock** | Policy Only | Policy Only | Policy Only | Policy Only | None | Policy Only | **System Blocks New Bottle Issue Until Empty Bottle QR is Scanned into Crush Bin** |
| 36 | Draft Beer / Wine / Post-Mix Syrup Inline Flow Meter Telemetry vs POS Pours | 3rd-Party | 3rd-Party | 3rd-Party | 3rd-Party | None | None | **Native Modbus/Pulse Flow-Meter Ingestion (Flags Unbilled Foam/Tap Pours Live)** |
| 37 | Cocktail Recipe Modifier & Jigger Over-Pour Tolerance Accounting (`±2 ml`) | Basic | Basic | Yes | Yes | Yes | Basic | **Dynamic Modifier BOMs (`Double`, `Neat`, `Rocks`) + Bartender Shift Variance** |
| 38 | Banquet Portable Bar (`Mobil Bar`) Pre-Event Weight Out vs Post-Event Weight In | Manual | Manual | Moderate | Moderate | None | Manual | **Event-Specific Mobile Bar Cart Custody & Automatic BEO Beverage Margin Calc** |
| 39 | Espresso Bean Hopper & Grinder Dose Telemetry vs POS Coffee Sales (`Gram/Shot`) | None | None | None | None | None | None | **IoT Grinder Counter / Bean Weight Reconciliation (Stops Unrecorded Staff/Comp Coffee)** |
| **1.6** | **Stewarding (`Meydancılık`) China, Glassware, Silverware (`CGS`) & Linen Par Control** | | | | | | | |
| 40 | Operating Equipment (`OE` / `Züccaciye`) Par-Level Tracking per Outlet & Banquet Hall | Basic | Yes | Basic | Yes | None | Basic Stock | **Outlet Par Ledger with Circulating, Reserve Store & In-Repair/Polishing States** |
| 41 | Breakage Attribution Ledger (`Kırık-Çatlak Tutanağı`: Dishpit vs Service vs Kitchen vs Guest) | Manual | Basic | Basic | Basic | None | Manual | **QR Photo Tutanak by Cause Code + Breakage Cost per 1,000 Covers KPI** |
| 42 | Banquet External Rental & Client Loss/Breakage Chargeback to Master Folio | None | Manual | None | Manual | None | Manual | **Post-Event Stewarding Count Variance Auto-Posted to Banquet Master Folio** |
| 43 | Dishwashing Chemical Titration & Rinse-Aid Per-Rack Consumption Monitoring | None | None | None | None | None | None | **Dosing Pump Telemetry vs Dishmachine Rack Counter (`ml per washed rack`)** |
| 44 | Magnetic Silverware Trap (`Çatal-Bıçak Mıknatıs Çöp Kovanı`) Recovery & Shrinkage Audit | None | None | None | None | None | None | **Weekly Silverware Depletion Velocity & Dishpit Trap Audit Workflow** |
| **1.7** | **USALI 12th Edition Cost Control & Monthly `AvT` Reconciliation Waterfall** | | | | | | | |
| 45 | Real-Time Theoretical Cost (`Reçete Maliyeti`) Depletion on Every POS Check Close | End-of-Day Batch | Batch | Near Real-Time | End-of-Day | Real-Time | End-of-Day | **Sub-Second Event-Driven BOM Depletion on POS Check Close** |
| 46 | Automated Staff Dining (`Personel Yemeği`) Cost Extraction & USALI Dept Headcount Allocation | Manual JV | Manual JV | Automated | Automated | None | Manual JV | **Turnstile-Driven Staff Meal Cost Pool Auto-Journaled to USALI Departments** |
| 47 | Officer Checks (`Yönetici İkramı`), Entertainment (`Temsil Ağırlama`) & VIP Welcome Amenities Credit | Basic | Yes | Yes | Yes | Basic | Manual | **Automatic Transfer from Food Cost to Marketing / G&A / Rooms Expense at Cost** |
| 48 | Inter-Outlet & Kitchen-to-Bar Transfer Pricing (`Limon, Nane, Süt, Meyve Püresi`) | Yes | Yes | Yes | Yes | Basic | Yes | **Instant QR Quick-Transfer between Kitchen and Bar (Separates Food vs Bev Cost)** |
| 49 | Spoilage / Waste Write-Off (`Zayi Tutanağı`) Dual-Approval Workflow (Sous Chef + Cost Controller) | Basic | Yes | Yes | Yes | Basic | Basic | **Tiered Threshold Approval + Mandatory Photo/Scale Weight & Root-Cause Tag** |
| 50 | Moving Weighted Average (`Hareketli Ağırlıklı Ortalama`) vs Specific Lot Costing (`FIFO/FEFO`) | Weighted Avg | Weighted Avg / FIFO | Weighted Avg / FIFO | Weighted Avg | Weighted Avg | Both (Logo) | **Dual Valuation Engine (Specific Catch-Weight Lot Cost + Turkish VUK Moving Avg)** |
| 51 | High-Inflation Replacement Cost (`Cari/Son Alış Fiyatı`) vs Historical Accounting Cost Sim | None | None | None | None | None | Logo Inflation Module | **Live Dual-Margin View: VUK Accounting Cost vs Today's Replacement Cost (`Son Alış`)** |
| 52 | Menu Engineering Matrix (`Kasavana-Smith`: Stars, Plowhorses, Puzzles, Dogs) | Static Report | Static Report | Dynamic | Static Report | Dynamic | Basic Report | **Live Inflation-Adjusted Menu Engineering + Instant Recipe Price-Shock Alerts** |
| 53 | Monthly Physical Count Freeze, Cut-Off (`Dönem Sonu Kesiti`) & Blind Variance Audit Trail | Yes | Yes | Yes | Yes | Basic | Yes | **Zero-Downtime Snapshot Cut-Off (Allows 24/7 Outlet Sales During Count via Timestamp)** |
| 54 | Complete USALI Actual-vs-Theoretical (`AvT`) Reconciliation Waterfall by Ingredient Category | Summary Level | Yes | Strong | Yes | Basic | Partial | **Line-Item & Category-Level AvT Waterfall Isolating Price, Yield, Waste & Unexplained Theft** |
| 55 | Turkish Uniform Chart of Accounts (`Tek Düzen Hesap Planı` — `150/151/152/620/621/740`) Auto-Posting | Custom Interface | Custom Interface | None | None | None | Native (Logo) | **Native Dual-Ledger Posting: USALI 12th Ed. Departmental P&L + Turkish VUK `TDHP`** |

---

## Section 2: Central Commissary Kitchen (*Merkezi Hazırlık Mutfağı*), Cook-Chill (`Blast Chiller`) ISO 22000 Traceability & Internal Requisitions

At **Narven Termal Kasaba**, operating 12 independent kitchens from raw agricultural inputs would cause massive labor duplication, inconsistent taste, unmonitored trim waste, and severe cross-contamination risks. Instead, Panoptesh enforces a **Hub-and-Spoke Central Commissary Architecture**:

1. **Tier 0 — Central Receiving & Main Stores (`Ana Depolar`)**: Dry Store (`Kuru Gıda`), Cold Store +2°C (`Soğuk Hava`), Freezer -18°C (`Donuk Depo`), Root Cellar (`Sebze/Meyve Ön Soğutma`), Beverage Store (`İçecek Ana Depo`), Chemical/Stewarding Store (`Kimyasal ve Züccaciye Depo`).
2. **Tier 1 — Central Commissary Prep Shops (`Merkezi Hazırlık Üniteleri`)**:
   - **Butchery (`Kasaphane`)**: Carcass aging, primal breakdown, portioned steaks, ground meat (`Kıyma`), marinated `Döner` cones.
   - **Fishery (`Balıkhane`)**: Whole fish scaling, gutting, filleting, vacuum-packing, fish stock bones.
   - **Vegetable Wash & Sanitization (`Sebze Yıkama ve Doğrama Ünitesi`)**: Soil removal, chlorinated/ozonated wash (`50–100 ppm` free chlorine / peracetic acid), peeling, cutting.
   - **Hot Commissary & Sauce/Stock Kitchen (`Merkezi Sıcak Hazırlık`)**: 500L steam-jacketed kettles (*Kaynatma Kazanları*) for Bone Broth (`Kemik Suyu`), Demi-Glace, Tomato Mother Sauce, braised meats, soups.
   - **Central Patisserie & Bakery (`Merkezi Pastane ve Fırın`)**: Milk desserts (`Sütlaç`, `Kazandibi`), cakes, baklava, sourdough bread, breakfast pastries (`Poğaça`, `Açma`).
3. **Tier 2 — Satellite Outlet & Banquet Finishing Kitchens (`Uydu Mutfaklar`)**: Main Buffet Kitchen, Thermal Spa Healthy Cafe, A La Carte Steakhouse, Pide/Kebap House, Grand Ballroom Banquet Kitchen, Staff Cafeteria (`Personel Mutfağı`).

### 2.1 End-to-End Batch Production Work Order (`Sub-Recipe Batching`) & FEFO Barcode Lifecycle

```mermaid
flowchart TD
    A["12 Satellite Outlets Submit<br/>Internal Requisitions (by 21:00)"] --> B["Panoptesh Nightly MRP Engine<br/>Aggregates Demand + Checks Par"]
    B --> C["Generates Commissary Work Orders<br/>e.g. WO-2026-0891: 500L Bone Broth<br/>WO-2026-0892: 1,000x Sütlaç"]
    C --> D["Raw Material Pick from Main Store<br/>Mandatory FEFO Lot Barcode Scan"]
    D --> E["Cooking Phase in Central Kitchen<br/>Pasteurization Core Temp >= +75°C Logged"]
    E --> F["Blast Chiller / Shock Freezer Load<br/>Core Probe Inserted in Thickest GN Pan"]
    F --> G{"ISO 22000 Cooling Curve Gate:<br/>+65°C to <= +10°C in <= 120 min?<br/>Final Temp <= +4°C (Chill) or <= -18°C (Freeze)?"}
    G -- "FAIL (e.g. 142 min or +13°C)" --> H["PRINTER LOCKED!<br/>Triggers Quality Hold & Re-Boil / Zayi Tutanak"]
    G -- "PASS (e.g. 98 min, Final +2.8°C)" --> I["Zebra ZPL Printer Unlocks:<br/>Prints Waterproof GS1-128 Sub-Recipe Lot Labels<br/>Chilled: +72h Expiry | Frozen: +30d Expiry"]
    I --> J["Putaway into Commissary Ready Cold Room<br/>Inventory Valuation: Raw BOM + Yield Conversion"]
    J --> K["Morning Dispatch via Termobox Carts<br/>Outlet Sous-Chef Scans Lot + Verifies Receiving Temp <= +4°C"]
```

#### Concrete Batch Production Examples

1. **Batch Example A — 500 Liters of Concentrated Beef Bone Broth (`Kemik Suyu`)**:
   - **Inputs (Scanned by Lot)**: `220.00 kg` Roasted Beef Marrow & Knuckle Bones (transferred from in-house Butchery at co-product cost of `45.00 TRY/kg` = `9,900.00 TRY`), `35.00 kg` Mirepoix Trim (`Kereviz Sapı, Havuç, Soğan` from Vegetable Prep), `4.00 kg` Tomato Paste, `620 Liters` Filtered Water, spices/herbs (`1,350.00 TRY` total veg/spice).
   - **Total Batch Input Cost**: `11,250.00 TRY`.
   - **Evaporation & Straining Yield**: Simmered 16 hours in steam kettle; strained liquid yield = `485.00 Liters` (`97.0%` of target 500L, well within the `475L–515L` acceptable yield corridor).
   - **Actual Unit Cost of Output Lot**: $\frac{11,250.00\text{ TRY}}{485.00\text{ L}} = \mathbf{23.1959\text{ TRY/Liter}}$.
   - **Packaging**: Filled into `24 x 20L` food-grade heat-sealed bags + `1 x 5L` bag, blast-chilled, and labeled with serialized lot `LOT-KS-20261104-01` through `25`.
2. **Batch Example B — 200 kg of Marinated `Köfte Harcı` (Butchery/Commissary Hybrid)**:
   - **Inputs**: `168.00 kg` Beef/Lamb 80/20 Trim (`380.00 TRY/kg` = `63,840.00 TRY`), `18.00 kg` Grated Onion (squeezed), `10.00 kg` Stale Sourdough Crumb (recovered from Bakery), `4.00 kg` Cumin/Black Pepper/Salt/Garlic (`1,960.00 TRY` non-meat).
   - **Total Batch Cost**: `65,800.00 TRY`.
   - **Output**: Portioned by automatic forming machine into `4,000 pieces x 50g` (`200.00 kg` net) inside `20 x 10 kg` modified-atmosphere (`MAP`) Gastronorm trays. Cost = `329.00 TRY/kg` (`16.45 TRY` per 50g patty).
3. **Batch Example C — 1,000 Portions of Oven-Baked *Fırın Sütlaç* (`Merkezi Pastane`)**:
   - **Inputs**: `180 Liters` Bolu Whole Jersey Milk (`28.00 TRY/L`), `16.00 kg` Osmancık Rice, `32.00 kg` Beet Sugar, `3.50 kg` Wheat Starch, `60` Egg Yolks, `1,000` Returnable Clay Casseroles (`Güveç Kase` tracked as non-consumable Stewarding Par).
   - **Thermal & Spillage Loss**: 1,000 filled bowls go into deck ovens; `8` bowls crack or scorch during broiling (`0.8%` production scrap logged immediately).
   - **Net Good Output**: `992 portions` absorbed the total batch ingredient cost (`8,432.00 TRY`), yielding `8.50 TRY/portion`.

---

### 2.2 ISO 22000 Cook-Chill (`Blast Chiller`) Time-Temperature Curve Gatekeeper

Under **ISO 22000:2018**, **Turkish Ministry of Agriculture Food Hygiene Regulation (*Gıda Hijyeni Yönetmeliği*)**, and **HACCP Critical Control Point (CCP-4)** rules, cooked food passes through the spore-germination danger zone (`+60°C` down to `+10°C`, especially *Clostridium perfringens* and *Bacillus cereus*) during cooling.

Panoptesh integrates directly with smart Blast Chillers (`İnoksan`, `Electrolux Professional SkyLine ChillS`, `Rational`, or retrofit RS-485 Modbus / BLE multi-point core probes) to enforce a **hard cryptographic printing lock**:

#### Mandatory Cooling Rules Enforced in Code
1. **Pasteurization Entry Verification**: Core temperature at batch cooking completion must have reached $\ge +75.0^\circ\text{C}$ for at least 2 minutes.
2. **Chill-Start Window**: The blast-chill cycle must commence within $\le 30\text{ minutes}$ of cooking termination, or before core temperature drops below $+65.0^\circ\text{C}$.
3. **Two-Hour Critical Cooling Curve (`CCP-4A`)**:
   $$\Delta t\left(T_{\text{core}} = +65.0^\circ\text{C} \longrightarrow T_{\text{core}} \le +10.0^\circ\text{C}\right) \le 120\text{ minutes}$$
4. **Final Holding Target (`CCP-4B`)**:
   - **Cook-Chill (`Soğutulmuş Hazır Yemek`)**: Core temperature must reach $\le +4.0^\circ\text{C}$ within a total elapsed time of $\le 240\text{ minutes}$. Maximum shelf-life granted: **72 hours** (`+3 days` from chill completion timestamp).
   - **Cook-Freeze (`Şoklanmış Donuk Yemek`)**: Core temperature must reach $\le -18.0^\circ\text{C}$ within a total elapsed time of $\le 240\text{ minutes}$, with thermal arrest through the maximum ice-crystallization zone (`-1°C` to `-5°C`) completed in $< 35\text{ minutes}$ to preserve cellular texture. Maximum shelf-life granted: **30 to 90 days** depending on SKU class.

#### Gatekeeper State Machine & Failure Protocol
- The Zebra ZT231 / ZD621 stainless-steel kitchen label printer receives **zero print jobs** directly from client tablets; the print payload is signed by the Panoptesh Backend `CookChillGatekeeperService` only when the time-series telemetry array satisfies:
  $$\forall \text{ batch } b: \quad \left(t_{T \le 10^\circ\text{C}} - t_{T \le 65^\circ\text{C}} \le 7200\text{ sec}\right) \land \left(T_{\text{final}} \le T_{\text{target}}\right) \land \left(\text{ProbeDisconnectSeconds} < 60\right)$$
- **If the curve fails** (e.g., an overloaded blast chiller takes 155 minutes to drop from $+65^\circ\text{C}$ to $+10^\circ\text{C}$):
  1. The printer stays locked; the KDS screen flashes red (`CCP-4 COOLING VIOLATION`).
  2. If $120 < \Delta t \le 180\text{ min}$ and $T_{\text{core}}$ never lingered between $+20^\circ\text{C}$ and $+45^\circ\text{C}$ for $> 90\text{ min}$, the Food Safety Engineer (*Gıda Mühendisi*) can authorize a **One-Time Immediate Re-Thermalization Override** ($\ge +75^\circ\text{C}$ for 5 min) for **immediate same-shift hot service only** (shelf-life capped at **2 hours**, zero cold storage permitted).
  3. If $\Delta t > 180\text{ min}$ or power failure occurred, the batch is automatically quarantined and routed to a mandatory **Quarantine Destruction Report (`Zayi Tutanağı`)**.

---

## Section 3: Butchery (*Kasaphane*), Fishery (*Balıkhane*) & Seasonal Produce Yield Matrices

### 3.1 Why Weight-Only Costing Fails in Hospitality Butchery
If Narven purchases a **250.00 kg Chilled Beef Carcass (`Karkas Dana Eti`)** at `360.00 TRY/kg` (Total Invoice = `90,000.00 TRY`) and simply divides `90,000 TRY` by the `190.00 kg` of usable meat after removing `60.00 kg` of bone and fat, every kilogram of meat would carry a flat cost of `473.68 TRY/kg`.
- **The Fatal Flaw**: That flat average prices **Tenderloin (`Bonfile`)** and **Ground Beef (`Kıyma`)** at the exact same `473.68 TRY/kg`!
- In Menu Engineering, the Steakhouse Chef sees `Bonfile` at `473.68 TRY/kg` (when its external market price is `1,350.00 TRY/kg`) and drastically underprices the Filet Mignon on the A La Carte menu, while the Buffet Chef is penalized with `473.68 TRY/kg` for `Kıyma` (external market value `390.00 TRY/kg`) used in staff meals and `Pide`.

### 3.2 Market-Value Coefficient Relative Cost Allocation Model

Panoptesh solves this using the **Market-Value Coefficient Method (*Piyasa Değeri Katsayılı Maliyet Dağıtımı*)**:

Let:
- $W_{\text{AP}}$ = Total As-Purchased Carcass Weight ($\text{kg}$)
- $C_{\text{invoice}}$ = Total Purchase Invoice Cost ($\text{TRY}$)
- $w_i$ = Actual Yield Weight of Primary/Secondary Cut $i$ ($\text{kg}$)
- $m_i$ = Current External Market Purchase Price per $\text{kg}$ of Cut $i$ ($\text{TRY/kg}$, updated weekly from supplier benchmark catalogs)
- $V_{\text{market}} = \sum_{i=1}^{n} (w_i \times m_i)$ = Total Hypothetical Market Value if all cuts were bought pre-portioned

Then for each cut $i$:
1. **Market Value Share ($\alpha_i$)**:
   $$\alpha_i = \frac{w_i \times m_i}{\sum_{j=1}^{n} (w_j \times m_j)}$$
2. **Allocated Total Cost ($C_i$)**:
   $$C_i = C_{\text{invoice}} \times \alpha_i$$
3. **Effective Allocated Unit Cost per kg ($c_i$)**:
   $$c_i = \frac{C_i}{w_i} = m_i \times \left(\frac{C_{\text{invoice}}}{V_{\text{market}}}\right)$$
4. **Carcass Cost Ratio ($\kappa$, the "In-House Butchery Efficiency Factor")**:
   $$\kappa = \frac{C_{\text{invoice}}}{V_{\text{market}}}$$
   When $\kappa < 1.00$ (typically `0.78–0.86` at Narven), the hotel saves $(1 - \kappa) \times 100\%$ by operating an in-house *Kasaphane* rather than buying boxed primal cuts, and every cut's internal unit cost $c_i$ is strictly proportional to its true market value $m_i$ scaled by $\kappa$.

#### Worked Numerical Example 1: 250.00 kg Whole Beef Carcass (`Bolu Besi Dana Karkas`) Breakdown
- **Purchase Input**: $W_{\text{AP}} = 250.00\text{ kg}$, Unit Price = `360.00 TRY/kg`, Total Invoice $C_{\text{invoice}} = \mathbf{90,000.00\text{ TRY}}$.
- **In-House Butchery Breakdown & Cost Allocation**:

| Cut Code | Turkish Cut Name | Culinary Grade / Usage | Actual Yield Weight ($w_i$) | Yield % of Carcass | External Market Price ($m_i$, TRY/kg) | Hypothetical Market Value ($w_i \times m_i$, TRY) | Value Share ($\alpha_i$, %) | Allocated Total Cost ($C_i$, TRY) | **Allocated Unit Cost ($c_i$, TRY/kg)** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CUT-BF-01` | **Bonfile** (Tenderloin, Peeled) | Prime A La Carte Steak | `4.50 kg` | `1.80%` | `1,350.00` | `6,075.00` | `5.570%` | `5,013.02` | **`1,114.00 TRY/kg`** |
| `CUT-BF-02` | **Antrikot** (Ribeye, Boneless) | Prime A La Carte / Grill | `13.50 kg` | `5.40%` | `980.00` | `13,230.00` | `12.130%` | `10,917.27` | **`808.69 TRY/kg`** |
| `CUT-BF-03` | **Kontrfile** (Striploin, Boneless) | Prime A La Carte / Roast | `16.00 kg` | `6.40%` | `920.00` | `14,720.00` | `13.497%` | `12,146.80` | **`759.18 TRY/kg`** |
| `CUT-BF-04` | **Tranç / Sokum / Yumurta** (Top/Bottom Round) | Rosto / Tas Kebabı / Sote | `42.50 kg` | `17.00%` | `620.00` | `26,350.00` | `24.160%` | `21,743.76` | **`511.62 TRY/kg`** |
| `CUT-BF-05` | **Kuşbaşı (1. Sınıf Dana Kuşbaşı)** | Buffet Guvec / Stew | `38.00 kg` | `15.20%` | `560.00` | `21,280.00` | `19.511%` | `17,560.05` | **`462.11 TRY/kg`** |
| `CUT-BF-06` | **Kıyma / Döş / Kavurmalık** (80/20 Trim) | Köfte / Pide / Bolognese | `68.50 kg` | `27.40%` | `390.00` | `26,715.00` | `24.495%` | `22,044.97` | **`321.82 TRY/kg`** |
| `CUT-BF-07` | **İlikli Kemik & Çorbalık Kemik** (Usable Bones) | Co-Product → Bone Broth | `42.00 kg` | `16.80%` | `15.00` | `630.00` | `0.578%` | `519.87` | **`12.38 TRY/kg`** |
| `CUT-BF-08` | **Kavram Yağı / İç Yağı** (Renderable Tallow) | Co-Product → Döner Tallow | `6.50 kg` | `2.60%` | `10.00` | `65.00` | `0.060%` | `53.64` | **`8.25 TRY/kg`** |
| `LOSS-BF-99` | **Sinir, Zar, Kan & Kesim Firesi** (Unusable Trim/Evap) | Inedible Waste (`Fire`) | `18.50 kg` | `7.40%` | `0.00` | `0.00` | `0.000%` | `0.00` | **`0.00 TRY/kg`** |
| **TOTAL** | **Complete Carcass Reconciliation** | **73.2% Pure Meat + 19.4% Co-Product** | **`250.00 kg`** | **`100.00%`** | — | **`109,065.00 TRY`** | **`100.000%`** | **`90,000.00 TRY`** | $\kappa = \mathbf{0.8252}$ |

> [!IMPORTANT]
> **Key Architectural Insight**: Because $\kappa = \frac{90,000}{109,065} = 0.8252$, every single cut enters the inventory ledger at **17.48% below its external market price**, while preserving the exact relative price hierarchy (`Bonfile` at `1,114.00 TRY/kg` vs `Kıyma` at `321.82 TRY/kg`). Meanwhile, the `18.50 kg` (`7.40%`) of inedible sinew and evaporation loss is automatically absorbed across the salable cuts without manual journal entries. If an operator's unusable waste exceeds the standard tolerance (`> 8.50%`), Panoptesh flags a **Butchery Yield Variance Alert** before the work order can be closed.

---

#### Worked Numerical Example 2: Fishery (*Balıkhane*) — 100.00 kg Whole Fresh Sea Bass (`Bütün Deniz Levreği, 400–600g Kalibre`)
- **Purchase Input**: $W_{\text{AP}} = 100.00\text{ kg}$ (200 whole fish), Unit Price = `290.00 TRY/kg`, Total Invoice $C_{\text{invoice}} = \mathbf{29,000.00\text{ TRY}}$.
- **Deconstruction into Skin-On Pin-Bone-Out Fillets (`Kılçıksız Derili Fileto`) & Fish Stock Frame (`Balık Çorbası Kafa/Kılçık`)**:

| Cut Code | Turkish Output Name | Actual Weight ($w_i$) | Yield % | Market Benchmark ($m_i$, TRY/kg) | Hypothetical Market Value (TRY) | Value Share ($\alpha_i$, %) | Allocated Cost ($C_i$, TRY) | **Allocated Unit Cost ($c_i$, TRY/kg)** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CUT-FS-01` | **Levrek Fileto** (Skin-On, Pin-Bone Out, 2x115g/fish) | `46.00 kg` | `46.00%` | `680.00` | `31,280.00` | `97.964%` | `28,409.65` | **`617.60 TRY/kg`** |
| `CUT-FS-02` | **Levrek Yanak & Karın Parçası** (Fish Cakes / Paella Trim) | `3.50 kg` | `3.50%` | `140.00` | `490.00` | `1.535%` | `445.05` | **`127.16 TRY/kg`** |
| `CUT-FS-03` | **Temizlenmiş Balık Kafa & Kılçık** (Solungacı Alınmış, Fumet Stock) | `20.00 kg` | `20.00%` | `8.00` | `160.00` | `0.501%` | `145.30` | **`7.27 TRY/kg`** |
| `LOSS-FS-99` | **İç Organ, Solungaç, Pul & Yıkama Firesi** (Inedible Offal/Scales) | `30.50 kg` | `30.50%` | `0.00` | `0.00` | `0.000%` | `0.00` | **`0.00 TRY/kg`** |
| **TOTAL** | **Whole Sea Bass Batch Reconciliation** | **`100.00 kg`** | **`100.00%`** | — | **`31,930.00 TRY`** | **`100.000%`** | **`29,000.00 TRY`** | $\kappa = \mathbf{0.9082}$ |

---

### 3.3 Multi-Stage Seasonal Produce Trim & Thermal Cooking Shrinkage Tables (`AP → Raw EP → Cooked EP`)

A recipe's true cost is governed by the **Cumulative Yield Factor ($\eta_{\text{total}}$)**:
$$\eta_{\text{total}} = \eta_{\text{trim}} \times \eta_{\text{cook}} = \left(\frac{W_{\text{Raw EP}}}{W_{\text{AP}}}\right) \times \left(\frac{W_{\text{Cooked EP}}}{W_{\text{Raw EP}}}\right) \implies C_{\text{Cooked EP per kg}} = \frac{C_{\text{AP per kg}}}{\eta_{\text{total}}}$$

Moreover, agricultural produce in Turkey exhibits sharp **seasonal trim variations** (e.g., Bolu winter storage potatoes have thicker skins and sprouting eyes vs fresh early-summer harvest; winter greenhouse tomatoes vs August field tomatoes). Panoptesh maintains a **Season-Indexed 3-Stage Yield Matrix**:

| Ingredient (Turkish / English) | Season Window | `AP` Unit Cost (TRY/kg) | Raw Prep Trim Loss (`Fire %`) | **Stage 1: Raw `EP` Yield ($\eta_{\text{trim}}$)** | Thermal Cooking Method | Thermal Moisture Loss (`Pişirme Firesi %`) | **Stage 2: Cooking Yield ($\eta_{\text{cook}}$)** | **Cumulative Plated Yield ($\eta_{\text{total}}$)** | **Effective Cost per Plated kg (TRY/kg)** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Bolu Patatesi** (Potatoes, Peeling & Cutting) | Jul–Nov (Fresh Harvest) | `18.00` | `14.0%` (Thin peel) | `86.0%` | Deep Fry (`Kızartma`) | `32.0%` (Moisture loss) | `68.0%` | **`58.48%`** | **`30.78 TRY/kg`** |
| **Bolu Patatesi** (Old Storage / Sprouted) | Feb–May (Cold Storage) | `22.00` | `24.0%` (Thick peel/eyes) | `76.0%` | Boiled Purée (`Haşlama`) | `-4.0%` (Water absorption) | `104.0%` | **`79.04%`** | **`27.83 TRY/kg`** |
| **Kuru Soğan** (Dry Yellow Onion) | Jun–Oct (Cured Dry) | `16.00` | `11.0%` (Root/papery skin) | `89.0%` | Caramelized Sauté (`Sote`) | `45.0%` (High evaporation) | `55.0%` | **`48.95%`** | **`32.69 TRY/kg`** |
| **Kuru Soğan** (Late Winter Storage) | Jan–Apr | `24.00` | `19.0%` (Outer soft rings) | `81.0%` | Raw Salad (`Piyazlık`) | `0.0%` (Raw service) | `100.0%` | **`81.00%`** | **`29.63 TRY/kg`** |
| **Ispanak** (Fresh Leaf Spinach, Muddy Root) | Nov–Mar (Winter Field) | `35.00` | `34.0%` (Roots, mud, yellow leaves) | `66.0%` | Blanch & Squeeze (`Haşlama`) | `42.0%` (Cell water expel) | `58.0%` | **`38.28%`** | **`91.43 TRY/kg`** |
| **Enginar** (Whole Fresh Artichoke vs Heart) | Apr–Jun (Aegean Season) | `120.00` | `58.0%` (Leaves, choke, stem) | `42.0%` | Olive Oil Braise (`Zeytinyağlı`) | `12.0%` (Gentle braise) | `88.0%` | **`36.96%`** | **`324.68 TRY/kg`** |
| **Kemer Patlıcan** (Eggplant) | Jul–Sep (Summer) | `28.00` | `12.0%` (Calyx + Zebra peel) | `88.0%` | Charcoal Roast (`Közleme`) | `48.0%` (Charred skin + drip) | `52.0%` | **`45.76%`** | **`61.19 TRY/kg`** |
| **Dana Antrikot** (Ribeye Steak, Trimmed) | Year-Round | `808.69` | `4.0%` (Silver skin / tail trim) | `96.0%` | Charcoal Grill Medium (`Izgara`) | `22.0%` (Myoglobin/fat drip) | `78.0%` | **`74.88%`** | **`1,080.00 TRY/kg`** |
| **Dana Tranç/Sokum** (Beef Round Roast) | Year-Round | `511.62` | `5.0%` (Surface fascia) | `95.0%` | Combi-Oven Steam Braise (`Buharlı Fırın`) | `28.0%` (Collagen/water) | `72.0%` | **`68.40%`** | **`747.98 TRY/kg`** |
| **Somon Fileto** (Norwegian Salmon Fillet) | Year-Round | `740.00` | `6.0%` (Belly fat strip/pin bones) | `94.0%` | Pan-Sear (`Tava/Fırın`) | `16.0%` (Protein coagulation) | `84.0%` | **`78.96%`** | **`937.18 TRY/kg`** |

---

### 3.4 Open Buffet (*Açık Büfe*) Pan Weighing & 2nd-Life Culinary Transformation Ledger

In Turkish Resort & Thermal Hotel operations, the **Open Buffet** accounts for 65–80% of total food cost. Without pan-level weighing and transformation tracking, the buffet becomes an opaque black hole. Panoptesh implements a **3-Point Buffet Scale Loop**:

1. **Dispatch Weighing (`Büfe Çıkış Tartımı`)**: Every hot or cold Gastronorm pan (`GN 1/1`, `GN 1/2`, `Chafing Dish`) has a laser-etched QR code with its exact stainless-steel tare weight (`e.g., GN 1/1 100mm = 1,840g`). Before going to the buffet line, the runner places it on the kitchen dispatch scale:
   $$W_{\text{net issued}} = W_{\text{gross}} - W_{\text{GN tare}}$$
2. **Post-Service Return & HACCP Screening (`Büfe İade ve Sıcaklık Kontrolü`)**:
   - Items that sat on a heated chafing dish above $+63^\circ\text{C}$ for $> 2\text{ hours}$ **cannot** be returned to cold storage for re-service; they are weighed on the **Buffet Spoilage Scale (`Büfe Zayi Tartısı`)** and logged under `BUFFET_DISPLAY_LOSS`.
   - Unopened backup GN pans held in the pass-through refrigerator (`<= +4°C`) or whole uncut items (cheeses, cold cuts, whole fruits, packaged butter/honey) are scanned back into the sub-depot at **100% original cost**.
3. **2nd-Life Culinary Transformation (`İkincil Üretim / Dönüşüm İş Emri`)**:
   - When an item is culinarily safe (verified by the Food Safety Engineer) to be transformed into a secondary dish—for example, `6.00 kg` of untouched Cold Poached Chicken Breast (`original cost 210 TRY/kg = 1,260 TRY`) transformed into *Chicken Caesar Salad* or *Staff Meal Chicken Soup*—Panoptesh executes a **Transformation Work Order**:
     - **Credit to Evening Buffet**: `6.00 kg × 210 TRY/kg × 0.70 (70% Recovery Valuation Factor) = 882.00 TRY` credited back from Evening Buffet Cost.
     - **Markdown Loss (`Değer Düşüklüğü`)**: `30% (378.00 TRY)` remains charged to Evening Buffet as presentation markdown cost.
     - **Debit to Target Outlet (e.g., Next-Day Cold Kitchen or Staff Dining)**: Receives `6.00 kg` of `Transformed Cooked Chicken (LOT-TRN-...)` at `147.00 TRY/kg` (`882.00 TRY`), with a strict **24-hour hard expiry lock** (`re-transformation prohibited`: `transformation_generation = 1`, max allowed = `1`).

---

## Section 4: Bar & Beverage Control (Bluetooth Bottle Weighing, QR Bandrol Seals & Flow Meters) + Stewarding China/Glass/Silver (`CGS`) Par & Breakage Accounting

High-value spirits, liqueurs, wines, and draft beverages are the #1 target for bartender free-pouring, unrecorded cash sales, counterfeit bottle substitution (*Sahte/Kaçak İçki Riski*), and undocumented comps. Legacy "visual tenths" (`0.3 bottle`, `0.7 bottle`) estimation introduces a $\pm 15\%$ human error margin (`±105 ml` on a 700 ml bottle—more than two full shots!).

### 4.1 3-Second Bluetooth Gram-Scale Open Bottle Inventory & Specific Gravity Physics

Panoptesh replaces visual guessing with a **3-Second Bluetooth Low Energy (BLE) Precision Gram Scale Workflow** (`0.1g` resolution, e.g., Acaia / Ohaus / Decent / custom HID BLE scale) paired with the Panoptesh Mobile Inventory App.

#### Exact Gravimetric-to-Volumetric Conversion Formula
Because ethyl alcohol ($\rho_{\text{ethanol}} = 0.7893\text{ g/ml}$ at $20^\circ\text{C}$) is lighter than water ($\rho_{\text{water}} = 0.9982\text{ g/ml}$) while sugar syrups and cream liqueurs are significantly heavier than water ($\rho = 1.040\text{–}1.320\text{ g/ml}$), 1 gram of liquid does **not** equal 1 milliliter!

For any open bottle $b$ with SKU specific gravity $\rho_{\text{spirit}}$ ($\text{g/ml}$ at $20^\circ\text{C}$) and empty glass tare weight $W_{\text{tare}}$ ($\text{g}$, calibrated with the cap/pour-spout either removed or normalized via `pour_spout_weight_g = 14.5g`):

$$\text{Volume}_{\text{remaining (ml)}} = \text{clamp}\left(0,\; V_{\text{nominal (ml)}},\; \frac{W_{\text{gross (g)}} - W_{\text{tare empty bottle (g)}} - W_{\text{spout (g)}}}{\rho_{\text{spirit (g/ml)}}}\right)$$

Where Specific Gravity $\rho_{\text{spirit}}$ is calculated from **ABV % (Alcohol by Volume)** and **Dissolved Sugar ($\text{g/L}$, Brix)** or looked up from the Panoptesh Pre-Seeded 2,500+ Spirit Master Database:

| Beverage Category / Representative Brand | Nominal Bottle ($V_{\text{nominal}}$) | ABV (%) | Residual Sugar ($\text{g/L}$) | Specific Gravity ($\rho$, $\text{g/ml}$) | Empty Glass Tare ($W_{\text{tare}}$, $\text{g}$) | Full Unopened Gross Weight ($\text{g}$) | Observed Scale Gross ($W_{\text{gross}}$, $\text{g}$) | **Exact Remaining Volume ($\text{ml}$)** | **Remaining Standard 40ml Shots** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Yeni Rakı Yeni Seri** | `700 ml` | `45.0%` | `4 g/L` | **`0.9412 g/ml`** | `485.0 g` | `1,143.8 g` | `805.0 g` | **`340.0 ml`** | `8.50 duble (40ml)` |
| **Tekirdağ Rakısı Altın Seri** | `1,000 ml` | `45.0%` | `6 g/L` | **`0.9420 g/ml`** | `640.0 g` | `1,582.0 g` | `1,054.5 g` | **`440.0 ml`** | `11.00 duble (40ml)` |
| **Chivas Regal 12 YO Scotch** | `700 ml` | `40.0%` | `0 g/L` | **`0.9485 g/ml`** | `512.0 g` | `1,176.0 g` | `739.6 g` | **`240.0 ml`** | `6.00 shots (40ml)` |
| **Absolut Vodka / Ketel One** | `700 ml` | `40.0%` | `0 g/L` | **`0.9480 g/ml`** | `490.0 g` | `1,153.6 g` | `660.6 g` | **`180.0 ml`** | `4.50 shots (40ml)` |
| **Tanqueray London Dry Gin** | `700 ml` | `43.1%` | `0 g/L` | **`0.9428 g/ml`** | `535.0 g` | `1,195.0 g` | `912.1 g` | **`400.0 ml`** | `10.00 shots (40ml)` |
| **Baileys Original Irish Cream** | `700 ml` | `17.0%` | `200 g/L` | **`1.0580 g/ml`** | `520.0 g` | `1,260.6 g` | `858.6 g` | **`320.0 ml`** | `8.00 shots (40ml)` |
| **Kahlúa Coffee Liqueur** | `700 ml` | `16.0%` | `390 g/L` | **`1.1420 g/ml`** | `495.0 g` | `1,294.4 g` | `780.5 g` | **`250.0 ml`** | `6.25 shots (40ml)` |
| **Monin Grenadine / Caramel Syrup** | `700 ml` | `0.0%` | `800 g/L` | **`1.3150 g/ml`** | `460.0 g` | `1,380.5 g` | `986.0 g` | **`400.0 ml`** | `26.67 doses (15ml)` |

#### Shift-Level POS Pour vs Scale Depletion Reconciliation
At the end of every bar shift (or weekly audit):
$$\text{Expected Depletion (ml)} = \sum_{k \in \text{POS Sold Checks}} \left(\text{Qty}_k \times \text{Recipe\_ml}_k\right) + \text{Approved\_Spillage\_Tutanak\_ml}$$
$$\text{Actual Scale Depletion (ml)} = V_{\text{opening (ml)}} + V_{\text{issued full bottles (ml)}} - V_{\text{closing scale (ml)}}$$
$$\text{Pour Variance (ml)} = \text{Actual Scale Depletion (ml)} - \text{Expected Depletion (ml)}$$
- **Jigger Tolerance Corridor (`±1.5%`)**: Because liquid adheres to glass jiggers (`wetting loss ~0.4 ml/pour`), Panoptesh allows a configurable `±1.5%` technical variance corridor. Any bottle exceeding `2.0%` unexplained depletion (> `14 ml` per 700 ml bottle) triggers an immediate **Bartender Shift Over-Pour / Missing Shot Flag**.

---

### 4.2 Turkish *GİB / TAPDK Bandrol* Verification & Full-for-Empty (`Birebir Boş Şişe Değişimi`) QR Custody Loop

In Turkey, under Law No. 4733 and **GİB Ürün İzleme Sistemi (ÜİS / BÜİS)** regulations, possessing a single bottle of untaxed, counterfeit, or externally brought-in alcohol on licensed hotel premises can result in immediate license revocation and criminal prosecution. Furthermore, dishonest staff may bring an outside retail bottle into the bar, sell shots for cash, and leave the hotel's inventory untouched.

Panoptesh eliminates both risks through a **Closed-Loop Serialized Bottle Custody Protocol**:

```mermaid
sequenceDiagram
    participant Sup as Beverage Supplier
    participant Rcv as Goods Receiving Dock
    participant Store as Main Beverage Store
    participant Bar as Lobby / Pool Bar
    participant Crush as Smart Bottle Crush Bin

    Sup->>Rcv: Delivers Spirit Case with GİB/TAPDK Bandrol
    Rcv->>Rcv: Scans GİB Bandrol DataMatrix via BÜİS Validator App
    Rcv->>Store: Prints & Applies Tamper-Evident Waterproof Panoptesh QR Neck Seal (BTL-2026-009481)
    Note over Store: Bottle Status = IN_MAIN_STORE (Sealed, 700ml)
    Bar->>Store: Requisitions 6x Yeni Rakı 700ml
    Store->>Store: Checks Bar Empty-Bottle Quota (Full-for-Empty Gate!)
    alt Bar Has Unreturned Empty Bottles Beyond Par
        Store-->>Bar: BLOCKED! Must Scan Empty Bottles into Crush Bin First
    else Quota Valid (All Empties Accounted For)
        Store->>Bar: Scans 6 Serialized QR Neck Seals -> Status = ACTIVE_AT_BAR
    end
    Bar->>Bar: Bartender Pours Shots + Weighs Open Bottle on BLE Scale
    Bar->>Crush: Bottle Finishes -> Bartender Scans QR Neck Seal at Crush Bin Reader
    Crush->>Crush: Weighs Empty Bottle (Confirms <= Tare + 15g) & Drops into One-Way Glass Crusher
    Note over Store,Crush: Bottle Status = CRUSHED_RETIRED (Unlocks +1 Par Replenishment Slot)
```

1. **Serialized Waterproof QR Neck Stamp (`BTL-YYYY-NNNNNN`)**: Printed on destructive vinyl (`kırılgan etiket` — tears into pieces if peeled) and wrapped around the bottle neck adjacent to the official **GİB/TAPDK Bandrol** during Goods Receiving or Main Beverage Store issue.
2. **Full-for-Empty Interlock (`Birebir Değişim Kuralı`)**:
   - If the Lobby Bar has a par level of `12 bottles` of *Chivas Regal 12 YO*, and currently holds `10 full/open bottles` on the backbar + `2 finished bottles`, the Main Beverage Store system **physically blocks** issuing 2 new bottles until the 2 empty bottles have their unique QR codes (`BTL-2026-004112`, `BTL-2026-004119`) scanned at the **Empty Bottle Return / Crush Station** and verified as empty ($\text{Gross Weight} \le W_{\text{tare}} + 15\text{g}$).
3. **Spot Audit Mode (`Barkodlu Denetim`)**: The Cost Controller walks into any bar unannounced and scans 10 random bottles on the speed rail with a phone camera. If any bottle lacks an active `ACTIVE_AT_BAR` Panoptesh QR seal assigned to *that specific bar*, an immediate **Class-1 Security & Fraud Incident** is dispatched to the General Manager and CFO.

---

### 4.3 Stewarding (*Meydancılık*) China, Glassware, Silverware (`CGS / Züccaciye`) Par-Level & Breakage Ledger

In a 1,200-unit resort serving 3,500+ covers/day, **Operating Equipment (`OE`: Porcelain Plates, Crystal Stemware, 18/10 Stainless Cutlery, Chafing Dishes, Clay `Güveç` Bowls)** represents millions of TRY in circulating capital. Under **USALI 12th Edition**, CGS purchases and breakage write-offs are charged to `China, Glassware, Silverware, and Linen` under the F&B Department P&L.

Panoptesh tracks Stewarding CGS across **4 Custody Pools** and enforces a quantitative **Breakage Attribution & Par Replenishment Engine**:

1. **4 Custody States per SKU (`e.g., Bonna 28cm Banquet Flat Plate`)**:
   - `RESERVE_MAIN_STORE` (Unopened cartons in Central Stewarding Warehouse — valued at Moving Average Cost)
   - `CIRCULATING_OUTLET_PAR` (Issued to Main Buffet, Steakhouse, Thermal Spa Cafe, or Banquet Hall Par)
   - `LOANED_IN_TRANSIT` (Temporarily loaned from Banquet Par to Poolside Gala Dinner via Inter-Outlet OE Loan Slip)
   - `QUARANTINE_CHIPPED_REPAIR` (Chipped porcelain pulled from circulation or silverware sent for professional buffing/polishing)
2. **Breakage Attribution Matrix (`Kırık-Çatlak ve Kayıp Tutanağı`)**:
   Every broken or lost piece is logged at the Stewarding Breakage Bin (`Kırık Kutusu`) with a mandatory **Root-Cause & Responsibility Code**:
   - `BRK-DISHPIT`: Dishwashing machine conveyor jam, improper rack loading, or thermal shock (`Stewarding KPI`).
   - `BRK-SERVICE`: Waitstaff tray drop, bussing collision, or table clearing (`F&B Service KPI`).
   - `BRK-KITCHEN`: Pass-lamp overheating, kitchen plating drop, or pan abuse (`Culinary KPI`).
   - `BRK-GUEST-COMP`: Accidental guest drop in restaurant (`Normal Operating Loss`).
   - `BRK-GUEST-BILLED`: Intentional damage, villa/timeshare inventory shortage at check-out, or external BEO banquet loss (`Auto-Posted to Guest / Master Folio` with markup + VAT).
   - `BRK-TRASH-MAGNET`: Cutlery recovered vs lost in food waste bins (monitored via weekly Dishpit Magnetic Trash Chute audits).
3. **Normalized Breakage KPI per 1,000 Covers (`1.000 Kuver Başına Kırık Maliyeti`)**:
   $$\text{Breakage Rate}_{\text{per 1,000 covers}} = \frac{\text{Total Broken/Lost Units in Period}}{\text{Total Food + Beverage Covers Served}} \times 1,000$$
   $$\text{Breakage Cost per Cover (TRY)} = \frac{\sum_{i} \left(\text{Broken Qty}_i \times \text{Replacement Unit Cost}_i\right)}{\text{Total Covers Served}}$$
   *Narven Target Benchmarks*: Porcelain $\le 1.8\text{ pieces / 1,000 covers}$; Stemware/Glass $\le 4.2\text{ pieces / 1,000 covers}$; Cutlery loss $\le 0.6\text{ pieces / 1,000 covers}$.

---

## Section 5: End-of-Month USALI Actual-vs-Theoretical (`AvT`) Reconciliation Waterfall & 8 Production PostgreSQL Tables

### 5.1 Complete USALI 12th Edition Monthly Food & Beverage Reconciliation Waterfall

At month-end, simply computing `Opening + Purchases - Closing = Cost of Sales` is completely inadequate because raw food inventory was also consumed by **Staff Cafeteria (`Personel Yemeği`)**, **Executive/Officer Checks (`Yönetici İkramı`)**, **Sales & Marketing Entertainment (`Temsil ve Ağırlama`)**, **Rooms VIP Fruit Baskets (`Oda VIP İkramları`)**, and **Complementary Thermal Spa Tea/Detox Water**. Under **USALI 12th Edition**, all non-revenue-generating internal consumptions must be **credited out of Gross Food Cost at exact recipe/transfer cost** and debited to the benefiting department before comparing **Net Actual Food Cost** against **Theoretical POS BOM Cost**.

Below is a complete, worked end-of-month numerical reconciliation waterfall for **Narven Termal Kasaba (November 2026 — 92,000 Total F&B Covers)**:

| Line | Reconciliation Component (USALI 12th Ed. + Turkish `TDHP` Code) | Formula / Accounting Rule | Amount (`TRY`) | % of F&B Food Revenue (`48,500,000 TRY`) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Opening Food Inventory (`Dönem Başı Mevcudu` — `150/151/152`)** | Physical Count at `2026-10-31 23:59:59` (Main Stores + Kitchens + WIP) | `8,420,000.00` | `17.36%` |
| **2** | **`(+)` Net Food Purchases (`Dönem İçi Net Alımlar` — `150.01`)** | Verified `e-Fatura` Goods Receipts minus Supplier Returns (`Alış İadeleri`) | `+ 18,950,000.00` | `39.07%` |
| **3** | **Total Food Available for Consumption (`Kullanılabilir Toplam Stok`)** | $\text{Line 1} + \text{Line 2}$ | **`27,370,000.00`** | **`56.43%`** |
| **4** | **`(-)` Closing Food Inventory (`Dönem Sonu Sayım Mevcudu`)** | Physical Count at `2026-11-30 23:59:59` (Raw + Commissary `Cook-Chill` + Outlet WIP) | `- 9,110,000.00` | `- 18.78%` |
| **5** | **`(=)` Gross Food Consumed (`Brüt Tüketilen Gıda Maliyeti`)** | $\text{Line 3} - \text{Line 4}$ | **`18,260,000.00`** | **`37.65%`** |
| **6** | **`(-)` Credit: Bar Transfers (`Mutfaktan Bara Transferler` — Citrus, Mint, Milk)** | Transferred out of Food Cost (`621.01`) into Beverage Cost (`621.02`) | `- 315,000.00` | `- 0.65%` |
| **7** | **`(+)` Debit: Beverage-to-Kitchen Culinary Transfers (`Cooking Wine/Beer`)** | Transferred from Beverage Store into Culinary Production recipes | `+ 42,000.00` | `+ 0.09%` |
| **8** | **`(-)` Credit: Staff Dining Meals (`Personel Yemeği Maliyeti` → `740/770` Depts)** | `28,400` Turnstile Swipes $\times$ `54.50 TRY/meal` allocated by Dept Headcount | `- 1,547,800.00` | `- 3.19%` |
| **9** | **`(-)` Credit: Rooms Division VIP Amenities & Thermal Lounge Fruit/Herbal Tea** | Charged at BOM cost to Rooms Division (`Oda İkram`) & Spa Department (`Spa İkram`) | `- 412,000.00` | `- 0.85%` |
| **10** | **`(-)` Credit: Officer Checks (`Yönetici İkramı`) & S&M Entertainment (`Temsil Ağırlama`)** | POS Comp Checks stripped of retail price and credited at exact BOM cost (`28.4%`) | `- 268,200.00` | `- 0.55%` |
| **11** | **`(=)` NET ACTUAL FOOD COST (`Net Gerçekleşen Satılan Yemek Maliyeti`)** | $\text{Line 5} - \text{Line 6} + \text{Line 7} - \text{Line 8} - \text{Line 9} - \text{Line 10}$ | **`15,759,000.00`** | **`32.49%`** |
| **12** | **Theoretical Food Cost (`Teorik Reçete ve Büfe Standart Maliyeti`)** | Sum of POS Sold Item BOMs + Standard Buffet Cover Allowance | **`14,680,000.00`** | **`30.27%`** |
| **13** | **Total Actual-vs-Theoretical (`AvT`) Variance (`Toplam Maliyet Sapması`)** | $\text{Line 11 (Net Actual)} - \text{Line 12 (Theoretical)}$ | **`+ 1,079,000.00`** | **`+ 2.22%` of Rev (`+7.35%` of Theo)** |
| **14** | ↳ *Explained Variance A*: Documented Spoilage & Quarantine (`Onaylı Zayi Tutanakları`) | Power/Chiller rejects, broken eggs, expired dairy (`Signed Tutanak`) | `284,000.00` | `0.59%` |
| **15** | ↳ *Explained Variance B*: Buffet Display Over-Production (`Açık Büfe Teşhir Firesi`) | Weighed post-service buffet hot pan waste minus 2nd-life transformation credits | `418,500.00` | `0.86%` |
| **16** | ↳ *Explained Variance C*: Butchery/Fishery/Produce Yield Variance (`Verim Sapması`) | Actual carcass/produce trim loss exceeding standard BOM yield factor $\eta$ | `162,000.00` | `0.33%` |
| **17** | **↳ UNEXPLAINED VARIANCE (`Açıklanamayan Fark`: Over-Portioning, Unrung Sales, Pilferage)** | $\text{Line 13} - (\text{Line 14} + \text{Line 15} + \text{Line 16})$ | **`214,500.00`** | **`0.44%` of Rev (`1.46%` of Theo)** |

> [!TIP]
> **Executive Actionability**: Instead of arguing at month-end over why Food Cost was `32.49%` vs a budget of `30.27%`, Panoptesh decomposes the `1,079,000 TRY` gap into `418,500 TRY` of weighed Evening Buffet over-production on specific dishes, `284,000 TRY` of documented spoilage, `162,000 TRY` of winter potato/carcass trim drift, and isolates the exact `214,500 TRY` (`0.44%`) of unexplained portioning/pilferage down to individual items (e.g., `18.4 kg` of missing `Dana Bonfile` in Steakhouse and `112 liters` of missing Extra Virgin Olive Oil in Hot Kitchen).

---

### 5.2 Eight Production PostgreSQL Tables (DDL Specification)

The following 8 production PostgreSQL tables implement the complete Multi-Depot WMS, Catch-Weight Lot Ledger, Cook-Chill ISO 22000 Gatekeeper, Butchery/Fishery Yield Deconstruction, Bluetooth Bar Bottle Custody, Stewarding CGS Breakage, and Monthly USALI AvT Waterfall.

```sql
-- =============================================================================
-- 1. HIERARCHICAL DEPOTS, CENTRAL COMMISSARY ZONES & SUB-DEPOT TOPOLOGY
-- =============================================================================
CREATE TABLE wms_depots (
    depot_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    parent_depot_id         UUID REFERENCES wms_depots(depot_id),
    depot_code              VARCHAR(32) NOT NULL,          -- e.g., 'DEP-MAIN-COLD', 'DEP-KASAPHANE', 'DEP-BAR-LOBBY'
    depot_name              VARCHAR(120) NOT NULL,
    depot_type              VARCHAR(32) NOT NULL CHECK (depot_type IN (
                                'MAIN_DRY', 'MAIN_CHILLED', 'MAIN_FROZEN', 'MAIN_BEVERAGE', 'MAIN_STEWARDING',
                                'COMMISSARY_BUTCHERY', 'COMMISSARY_FISHERY', 'COMMISSARY_HOT', 'COMMISSARY_PATISSERIE',
                                'OUTLET_KITCHEN', 'OUTLET_BAR', 'BANQUET_PANTRY', 'STAFF_CAFETERIA'
                            )),
    usali_department_code   VARCHAR(24) NOT NULL,          -- e.g., 'FB_FOOD', 'FB_BEV', 'STEWARDING', 'SPA'
    tdhp_inventory_account  VARCHAR(24) NOT NULL,          -- e.g., '150.01.001', '151.02.001', '152.01.001'
    min_temp_celsius        NUMERIC(5,2),                  -- e.g., -22.00 for Freezer, 0.00 for Chilled
    max_temp_celsius        NUMERIC(5,2),                  -- e.g., -18.00 for Freezer, +4.00 for Chilled
    enforce_fefo_scan       BOOLEAN NOT NULL DEFAULT TRUE,
    enforce_bottle_qr_swap  BOOLEAN NOT NULL DEFAULT FALSE,-- TRUE for Bars ('Birebir Boş Şişe Değişimi')
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, depot_code)
);

-- =============================================================================
-- 2. CATCH-WEIGHT & FEFO LOT INVENTORY LEDGER (RAW, SUB-RECIPE & TRANSFORMED)
-- =============================================================================
CREATE TABLE wms_inventory_lots (
    lot_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    depot_id                UUID NOT NULL REFERENCES wms_depots(depot_id),
    sku_id                  UUID NOT NULL,
    lot_barcode             VARCHAR(64) NOT NULL UNIQUE,   -- GS1-128 or internal 'LOT-KS-20261104-01'
    lot_origin_type         VARCHAR(24) NOT NULL CHECK (lot_origin_type IN (
                                'SUPPLIER_RECEIPT', 'COMMISSARY_BATCH', 'BUTCHERY_CUT',
                                'FISHERY_CUT', 'BUFFET_RETURN_TRANSFORM'
                            )),
    source_work_order_id    UUID,                          -- Links to Commissary or Butchery Work Order
    transformation_gen      SMALLINT NOT NULL DEFAULT 0 CHECK (transformation_gen <= 1), -- Max 1 buffet transformation
    base_uom                VARCHAR(16) NOT NULL,          -- 'KG', 'LITER', 'PORTION', 'PIECE'
    qty_on_hand             NUMERIC(14,4) NOT NULL CHECK (qty_on_hand >= 0),
    catch_weight_kg         NUMERIC(14,4),                 -- Exact scale weight for dual-UOM meat/fish/cheese
    piece_count             INTEGER,                       -- e.g., 20 fillets or 1 carcass
    unit_cost_try           NUMERIC(14,4) NOT NULL,        -- Specific lot cost or Market-Value Allocated cost
    replacement_cost_try    NUMERIC(14,4),                 -- Latest purchase benchmark ('Son Alış Cari Fiyatı')
    production_or_rcvd_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expiry_timestamp        TIMESTAMPTZ NOT NULL,          -- Enforced by FEFO scanner & 72h Cook-Chill lock
    receiving_core_temp_c   NUMERIC(5,2),
    quality_status          VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (quality_status IN (
                                'AVAILABLE', 'HOLD_QA', 'EXPIRED_LOCKED', 'QUARANTINE_ZAYI', 'DEPLETED'
                            )),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_wms_lots_fefo ON wms_inventory_lots (depot_id, sku_id, quality_status, expiry_timestamp ASC);

-- =============================================================================
-- 3. CENTRAL COMMISSARY WORK ORDERS & ISO 22000 BLAST-CHILL GATEKEEPER
-- =============================================================================
CREATE TABLE culinary_commissary_work_orders (
    work_order_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    commissary_depot_id     UUID NOT NULL REFERENCES wms_depots(depot_id),
    work_order_number       VARCHAR(32) NOT NULL UNIQUE,   -- e.g., 'WO-2026-0891'
    sub_recipe_sku_id       UUID NOT NULL,
    storage_regime          VARCHAR(16) NOT NULL CHECK (storage_regime IN ('HOT_IMMEDIATE', 'COOK_CHILL_72H', 'COOK_FREEZE_30D')),
    planned_yield_qty       NUMERIC(12,3) NOT NULL,
    actual_yield_qty        NUMERIC(12,3),
    yield_uom               VARCHAR(16) NOT NULL,
    total_raw_input_cost_try NUMERIC(14,2) NOT NULL DEFAULT 0,
    actual_unit_cost_try    NUMERIC(14,4),
    -- ISO 22000 CCP-4 Cook-Chill Telemetry Gatekeeper Fields
    cook_end_timestamp      TIMESTAMPTZ,
    cook_pasteurization_c   NUMERIC(5,2),                  -- Must be >= +75.0 C
    chill_probe_device_id   VARCHAR(64),                   -- Modbus/BLE Probe ID
    chill_start_timestamp   TIMESTAMPTZ,
    chill_start_temp_c      NUMERIC(5,2),                  -- Typically >= +65.0 C
    temp_10c_reached_at     TIMESTAMPTZ,                   -- Must be <= chill_start + 120 minutes
    chill_end_timestamp     TIMESTAMPTZ,
    chill_final_temp_c      NUMERIC(5,2),                  -- Must be <= +4.0 C (Chill) or <= -18.0 C (Freeze)
    cooling_duration_mins   INTEGER GENERATED ALWAYS AS (
                                EXTRACT(EPOCH FROM (temp_10c_reached_at - chill_start_timestamp)) / 60
                            ) STORED,
    iso22000_curve_passed   BOOLEAN NOT NULL DEFAULT FALSE,
    label_print_unlocked    BOOLEAN NOT NULL DEFAULT FALSE,-- Zebra ZPL printer checks this boolean before printing!
    qa_override_by_user_id  UUID,
    qa_override_reason      TEXT,
    status                  VARCHAR(24) NOT NULL DEFAULT 'PLANNED' CHECK (status IN (
                                'PLANNED', 'IN_PREP', 'COOKING', 'BLAST_CHILLING',
                                'PASSED_LABELED', 'FAILED_CCP_QUARANTINE', 'CLOSED'
                            )),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 4. BUTCHERY (KASAPHANE) & FISHERY (BALIKHANE) YIELD DECONSTRUCTION BATCHES
-- =============================================================================
CREATE TABLE culinary_butchery_deconstructions (
    deconstruction_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    depot_id                UUID NOT NULL REFERENCES wms_depots(depot_id),
    batch_number            VARCHAR(32) NOT NULL UNIQUE,   -- e.g., 'KASAP-2026-0312'
    source_lot_id           UUID NOT NULL REFERENCES wms_inventory_lots(lot_id),
    primary_sku_id          UUID NOT NULL,                 -- Whole Dana Carcass or Whole Sea Bass
    operator_user_id        UUID NOT NULL,                 -- Butcher / Fishmonger ID for Yield Leaderboard
    input_weight_ap_kg      NUMERIC(12,3) NOT NULL CHECK (input_weight_ap_kg > 0),
    input_total_cost_try    NUMERIC(14,2) NOT NULL CHECK (input_total_cost_try >= 0),
    total_salable_meat_kg   NUMERIC(12,3) NOT NULL DEFAULT 0,
    total_coproduct_kg      NUMERIC(12,3) NOT NULL DEFAULT 0, -- Bones, renderable tallow, fish stock frames
    unusable_waste_fire_kg  NUMERIC(12,3) NOT NULL DEFAULT 0, -- Sinew, offal, scales, blood drip
    hypothetical_mkt_val_try NUMERIC(14,2) NOT NULL DEFAULT 0,-- Sum(w_i * m_i)
    carcass_cost_ratio_kappa NUMERIC(8,5),                 -- C_invoice / V_market (e.g., 0.82520)
    standard_waste_max_pct  NUMERIC(5,2) NOT NULL DEFAULT 8.50,
    actual_waste_pct        NUMERIC(5,2) GENERATED ALWAYS AS (
                                ROUND((unusable_waste_fire_kg / input_weight_ap_kg) * 100.0, 2)
                            ) STORED,
    status                  VARCHAR(20) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN (
                                'IN_PROGRESS', 'VARIANCE_REVIEW', 'COMPLETED'
                            )),
    completed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 5. BUTCHERY & FISHERY CUT OUTPUT LINES (MARKET-VALUE COEFFICIENT ALLOCATION)
-- =============================================================================
CREATE TABLE culinary_butchery_output_cuts (
    cut_line_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deconstruction_id       UUID NOT NULL REFERENCES culinary_butchery_deconstructions(deconstruction_id) ON DELETE CASCADE,
    output_cut_sku_id       UUID NOT NULL,                 -- e.g., 'CUT-BF-01' (Bonfile) or 'CUT-FS-01' (Levrek Fileto)
    output_category         VARCHAR(20) NOT NULL CHECK (output_category IN ('PRIME_CUT', 'SECONDARY_CUT', 'CO_PRODUCT_STOCK', 'INEDIBLE_FIRE')),
    actual_weight_kg        NUMERIC(12,3) NOT NULL CHECK (actual_weight_kg >= 0),
    piece_count             INTEGER,
    yield_pct_of_input      NUMERIC(6,3) NOT NULL,         -- (w_i / W_AP) * 100
    external_mkt_price_try  NUMERIC(12,2) NOT NULL,        -- m_i (TRY/kg)
    hypothetical_value_try  NUMERIC(14,2) GENERATED ALWAYS AS (ROUND(actual_weight_kg * external_mkt_price_try, 2)) STORED,
    value_share_alpha       NUMERIC(8,6) NOT NULL,         -- alpha_i = (w_i * m_i) / Sum(w_j * m_j)
    allocated_total_cost_try NUMERIC(14,2) NOT NULL,       -- C_i = C_invoice * alpha_i
    allocated_unit_cost_try NUMERIC(14,4) NOT NULL,        -- c_i = C_i / w_i
    generated_lot_id        UUID REFERENCES wms_inventory_lots(lot_id)
);

-- =============================================================================
-- 6. BAR SERIALIZED BOTTLE QR CUSTODY, TAPDK BANDROL & BLE GRAM-SCALE WEIGHING
-- =============================================================================
CREATE TABLE bar_serialized_bottles (
    bottle_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    sku_id                  UUID NOT NULL,
    panoptesh_qr_seal_code   VARCHAR(48) NOT NULL UNIQUE,   -- 'BTL-2026-009481' (Tamper-evident neck label)
    gib_tapdk_bandrol_code  VARCHAR(64) NOT NULL,          -- Official Turkish GİB ÜİS/BÜİS Bandrol serial
    current_depot_id        UUID NOT NULL REFERENCES wms_depots(depot_id),
    nominal_volume_ml       NUMERIC(8,2) NOT NULL,         -- e.g., 700.00 or 1000.00
    empty_tare_weight_g     NUMERIC(8,2) NOT NULL,         -- e.g., 485.00g
    pour_spout_weight_g     NUMERIC(6,2) NOT NULL DEFAULT 0.00,
    specific_gravity_g_ml   NUMERIC(6,4) NOT NULL,         -- e.g., 0.9412 for Yeni Rakı, 1.0580 for Baileys
    last_gross_weight_g     NUMERIC(8,2),                  -- Captured via 3-second BLE scale
    remaining_volume_ml     NUMERIC(8,2) GENERATED ALWAYS AS (
                                GREATEST(0.00, ROUND((last_gross_weight_g - empty_tare_weight_g - pour_spout_weight_g) / specific_gravity_g_ml, 2))
                            ) STORED,
    pos_depleted_since_weigh_ml NUMERIC(8,2) NOT NULL DEFAULT 0.00,
    custody_status          VARCHAR(24) NOT NULL DEFAULT 'IN_MAIN_STORE' CHECK (custody_status IN (
                                'IN_MAIN_STORE', 'ACTIVE_AT_BAR', 'EMPTY_PENDING_CRUSH',
                                'CRUSHED_RETIRED', 'BROKEN_TUTANAK', 'MISSING_ALERT'
                            )),
    issued_to_bar_at        TIMESTAMPTZ,
    last_weighed_at         TIMESTAMPTZ,
    crushed_at              TIMESTAMPTZ,
    crushed_by_user_id      UUID,
    crush_bin_final_weight_g NUMERIC(8,2)                  -- Verified <= empty_tare_weight_g + 15g
);
CREATE INDEX idx_bar_bottles_depot_status ON bar_serialized_bottles (current_depot_id, custody_status);

-- =============================================================================
-- 7. STEWARDING CHINA, GLASSWARE, SILVERWARE (CGS / ZÜCCACİYE) PAR & BREAKAGE
-- =============================================================================
CREATE TABLE stewarding_cgs_par_and_breakage (
    record_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    outlet_depot_id         UUID NOT NULL REFERENCES wms_depots(depot_id),
    cgs_sku_id              UUID NOT NULL,                 -- Porcelain, Crystal Glass, 18/10 Cutlery, Güveç
    cgs_category            VARCHAR(20) NOT NULL CHECK (cgs_category IN ('CHINA_PORCELAIN', 'GLASSWARE', 'SILVERWARE_CUTLERY', 'BANQUET_HOLLOWARE')),
    target_par_qty          INTEGER NOT NULL,
    circulating_counted_qty INTEGER NOT NULL,
    broken_or_lost_qty      INTEGER NOT NULL CHECK (broken_or_lost_qty >= 0),
    unit_replacement_cost_try NUMERIC(12,2) NOT NULL,
    total_breakage_cost_try NUMERIC(14,2) GENERATED ALWAYS AS (broken_or_lost_qty * unit_replacement_cost_try) STORED,
    breakage_cause_code     VARCHAR(24) CHECK (breakage_cause_code IN (
                                'BRK_DISHPIT', 'BRK_SERVICE', 'BRK_KITCHEN',
                                'BRK_GUEST_COMP', 'BRK_GUEST_BILLED', 'BRK_TRASH_MAGNET', 'CYCLE_COUNT_MISSING'
                            )),
    period_covers_served    INTEGER NOT NULL DEFAULT 1,    -- Used to calculate Breakage per 1,000 Covers
    charged_guest_folio_id  UUID,                          -- Populated if BRK_GUEST_BILLED (Banquet or Villa checkout)
    evidence_photo_url      TEXT,
    logged_by_user_id       UUID NOT NULL,
    approved_by_user_id     UUID,
    recorded_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 8. USALI MONTHLY ACTUAL-VS-THEORETICAL (AvT) RECONCILIATION WATERFALL LEDGER
-- =============================================================================
CREATE TABLE cost_control_monthly_avt_waterfall (
    waterfall_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    accounting_period       CHAR(7) NOT NULL,              -- e.g., '2026-11'
    depot_or_outlet_id      UUID REFERENCES wms_depots(depot_id), -- NULL = Property-Wide Consolidated Rollup
    cost_pool               VARCHAR(16) NOT NULL CHECK (cost_pool IN ('FOOD', 'BEVERAGE')),
    category_code           VARCHAR(32) NOT NULL,          -- e.g., 'MEAT_BEEF', 'SEAFOOD', 'DAIRY', 'SPIRITS_RAKI'
    opening_inventory_try   NUMERIC(15,2) NOT NULL DEFAULT 0,
    net_purchases_try       NUMERIC(15,2) NOT NULL DEFAULT 0,
    transfers_in_try        NUMERIC(15,2) NOT NULL DEFAULT 0,
    transfers_out_try       NUMERIC(15,2) NOT NULL DEFAULT 0,
    closing_inventory_try   NUMERIC(15,2) NOT NULL DEFAULT 0,
    gross_consumed_try      NUMERIC(15,2) GENERATED ALWAYS AS (
                                opening_inventory_try + net_purchases_try + transfers_in_try - transfers_out_try - closing_inventory_try
                            ) STORED,
    -- Mandatory USALI Non-Revenue Credits (Removed at Cost before AvT Comparison)
    credit_staff_meals_try  NUMERIC(15,2) NOT NULL DEFAULT 0,
    credit_vip_rooms_spa_try NUMERIC(15,2) NOT NULL DEFAULT 0,
    credit_officer_ent_try  NUMERIC(15,2) NOT NULL DEFAULT 0,
    credit_bar_kitchen_xfr_try NUMERIC(15,2) NOT NULL DEFAULT 0,
    net_actual_cost_try     NUMERIC(15,2) GENERATED ALWAYS AS (
                                (opening_inventory_try + net_purchases_try + transfers_in_try - transfers_out_try - closing_inventory_try)
                                - (credit_staff_meals_try + credit_vip_rooms_spa_try + credit_officer_ent_try + credit_bar_kitchen_xfr_try)
                            ) STORED,
    theoretical_pos_bom_try NUMERIC(15,2) NOT NULL DEFAULT 0,
    total_avt_variance_try  NUMERIC(15,2) GENERATED ALWAYS AS (
                                ((opening_inventory_try + net_purchases_try + transfers_in_try - transfers_out_try - closing_inventory_try)
                                - (credit_staff_meals_try + credit_vip_rooms_spa_try + credit_officer_ent_try + credit_bar_kitchen_xfr_try))
                                - theoretical_pos_bom_try
                            ) STORED,
    explained_spoilage_try  NUMERIC(15,2) NOT NULL DEFAULT 0, -- Signed Zayi Tutanakları
    explained_buffet_loss_try NUMERIC(15,2) NOT NULL DEFAULT 0,-- Weighed post-buffet display waste net of 2nd-life credit
    explained_yield_drift_try NUMERIC(15,2) NOT NULL DEFAULT 0,-- Carcass/Produce trim variance vs standard BOM
    unexplained_pilferage_try NUMERIC(15,2) GENERATED ALWAYS AS (
                                (((opening_inventory_try + net_purchases_try + transfers_in_try - transfers_out_try - closing_inventory_try)
                                - (credit_staff_meals_try + credit_vip_rooms_spa_try + credit_officer_ent_try + credit_bar_kitchen_xfr_try))
                                - theoretical_pos_bom_try)
                                - (explained_spoilage_try + explained_buffet_loss_try + explained_yield_drift_try)
                            ) STORED,
    period_segment_revenue_try NUMERIC(15,2) NOT NULL DEFAULT 0,
    closed_by_user_id       UUID,
    closed_at               TIMESTAMPTZ,
    UNIQUE (property_id, accounting_period, depot_or_outlet_id, cost_pool, category_code)
);
```
