# Research 033: Hospitality Financial Accounting, USALI 12th Revised Edition, Turkish THP (`100–799`), GİB Full e-Transformation, Inflation Accounting (`VUK 298-Ç` / `TMS 29`) & Rolling Treasury FinOps Architecture

**Target Deployment:** Panoptesh Enterprise Hospitality, Timeshare (*Devremülk*), Thermal Medical Spa & Multi-Depot ERP Platform (Flagship: **Narven Termal Kasaba, Bolu, Turkey** — 450,000 m² integrated thermal resort, 1,200+ accommodation units, 29,000+ fractional timeshare owners, 18 F&B outlets, thermal clinic, retail markets, laundry & bakery production plants).

---

## 1. Hospitality Accounting & Turkish Fiscal ERP Competitor Matrix (52 Enterprise Capabilities)

Hospitality financial operations in Turkey suffer from a severe **"Split-Brain Ledger Problem"**: global hospitality accounting systems (**M3**, **Infor SunSystems**, **Oracle Opera + SAP**) understand **USALI 12th Revised Edition** departmental P&Ls and statistical ratios (POR — *Per Occupied Room*, PAR — *Per Available Room*), but fail at Turkish statutory compliance (**Tekdüzen Hesap Planı `100–799`**, **7/A Cost Reflection `740->741->622`**, **GİB e-Defter Schematron validation**, **e-Gider Pusulası**, and **VUK Mükerrer 298-Ç Inflation Accounting**). Conversely, domestic Turkish ERPs (**Logo Tiger 3 / Netsis**, **Mikro Fly**, **Dia**, **ElektraWeb Accounting**) handle Turkish tax mechanics but cannot natively produce real-time USALI 12th Ed. Departmental Schedules (`Schedules 1–14`), timeshare deferred revenue recognition (`TFRS 15`), or driver-based rolling hospitality budgets without fragile Excel exports.

| # | Capability / Architectural Dimension | M3 Hospitality Accounting | Infor SunSystems Hospitality | SAP S/4HANA + Opera Connector | Logo Tiger 3 Enterprise / Netsis | Mikro Fly / Dia ERP | ElektraWeb ERP Accounting | **Panoptesh Native Dual-Ledger FinOps Engine** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A.** | **Core Ledger & Dual-Chart Architecture** | | | | | | | |
| 1 | Native Single-Transaction Dual Posting (USALI 12th Ed. + Turkish THP `100–799`) | USALI Only (No Turkish THP) | Via T-Codes / Manual Mapping | Custom FI/CO Bridge Required | THP Only (Custom Aux Codes for USALI) | THP Only | THP + Basic Dept Centers | **Native Bi-Directional Dual-Ledger (`USALI 12` <-> `THP 100–799` + Cost Center + Statistical Driver in 1 atomic journal)** |
| 2 | Multi-Entity / Multi-Tax-ID Consolidation (Hotel Co. + Timeshare Sales Co. + HOA/Site Mgmt Co.) | Strong (Multi-Property) | Strong | Strong (Intercompany FI) | Separate DBs per Company (`Firma Dönem`) | Separate DBs per Company | Multi-Branch Limited | **Single-Tenant Multi-Company Ledger with Automated Intercompany Elimination (`Due To / Due From 136/336`)** |
| 3 | Real-Time Operational Statistical Ledger (`900–999 Nazım` / Statistical Units: Occupied Rooms, Covers, Guests, kWh, m³) | Daily Import from PMS | Manual/Batch Statistical JVs | SAP CO Statistical Key Figures | Not Native (Requires Custom Module) | Manual Entry | PMS Room/Guest Stats Only | **Real-Time Event-Driven Statistical Ledger (`Occupied Rooms, RCI Nights, Covers, Spa Treatments, Thermal m³, Laundry kg`)** |
| 4 | Multi-Currency Functional & Reporting Ledger (`TRY` Statutory + `EUR`/`USD` Management/TFRS) | USD/Local Basic | Strong (4 Currencies per Line) | Strong (3 Parallel Currencies) | Reporting Currency (`Raporlama Döviz`) | Basic Forex | Basic Forex | **Quad-Currency Atomic Journal Line (`TRY` VUK, `EUR` Functional, `USD` Corp, `Transaction Currency` + Auto CBRT Revaluation)** |
| 5 | Immutable Cryptographic Audit Trail & Folio-to-GL Drill-Down | Summary Batch Only | Summary Batch Only | Summary IDoc Posting | Voucher Level Only | Voucher Level Only | Good (Same DB as PMS) | **Zero-Loss Drill-Down: `e-Defter Kebir Line` -> `GL Journal` -> `Night Audit Batch` -> `Guest Folio / POS Check / Tapu Contract`** |
| **B.** | **USALI 12th Revised Edition Departmental Schedules (`Schedules 1–14`)** | | | | | | | |
| 6 | Schedule 1: Rooms (Transient, Group, Contract, Other + Segmented Labor & Commissions) | Native (USALI 11/12) | Native | Custom Report Painter | None | None | Partial Dept Report | **Native USALI 12th Ed. Schedule 1 with OTA Net/Gross Commission Separation & Segmented ADR/RevPAR** |
| 7 | Schedule 2: Food & Beverage (Venue-Level P&L, Banquet Audio/Visual, Cost of Food vs Beverage) | Native | Native | Custom CO-PA | None | None | Basic Recipe Costing | **Native USALI 12th Ed. Schedule 2 per Venue (`18 Outlets`) + Central Kitchen/Bakery Internal Transfer Pricing** |
| 8 | Schedule 3: Other Operated Depts — Health Club / Thermal Medical Spa & Fizik Tedavi Clinic | Generic Other Dept | Generic Other Dept | Custom Cost Center | None | None | Basic Spa Revenue | **Native USALI 12th Ed. Sub-Schedule 3-A: Thermal Spa, Balneotherapy & SGK/Private Medical Clinic P&L** |
| 9 | Schedule 3-B (Custom Resort Extension): Timeshare (*Devremülk*), RCI Exchange & HOA (*Aidat*) | None | None | None | None | None | Basic Devremülk | **Native Schedule 3-B: *Devremülk* Deed Recognition, Annual *Aidat* Pool, Rental Pool & Utility Co-Pay Accounting** |
| 10 | Schedule 4: Miscellaneous Income (Attrition, Cancellation Fees, Space Rental, Retail Concessions) | Native | Native | Custom Mapping | None | None | None | **Native Schedule 4 with Automated Attrition/No-Show Fee vs VAT Classification** |
| 11 | Schedule 5: Administrative & General (Credit Card Commissions, Bad Debt, Legal, Audit, Executive) | Native | Native | Native CO | Mapped via `770` | Mapped via `770` | Mapped via `770` | **Native Schedule 5 Auto-Splitting `770 Genel Yönetim` into A&G vs IT vs HR Sub-Schedules** |
| 12 | Schedule 6: Information & Telecommunications Systems (USALI 12 SaaS/Cloud vs Telecom Split) | Native | Native | Custom | None (Buried in `770`) | None (Buried in `770`) | None | **Native USALI 12th Ed. Schedule 6 Tracking PMS/POS SaaS, Guest Wi-Fi, PBX & Cybersecurity Costs** |
| 13 | Schedule 7: Sales & Marketing (Digital Ads, Loyalty Costs, Familiarization Trips, Timeshare Tour Promo) | Native | Native | Native | Mapped via `760` | Mapped via `760` | Mapped via `760` | **Native Schedule 7 + Timeshare Customer Acquisition Cost (`CAC`) & Tour Gift/Hospitality Tracking** |
| 14 | Schedule 8: Property Operation & Maintenance (`POM` — Preventive vs Reactive, Grounds, Pools) | Native | Native | SAP PM -> CO | Buried in `740/770` | Buried in `740/770` | Basic Tech Service | **Native Schedule 8 Linked to CMMS Work Orders, Spare Parts (`150`) & Geothermal Scaling Maintenance** |
| 15 | Schedule 9: Utilities (Electricity, Gas, Geothermal Water Royalty, Cold Water, Waste, Carbon Metrics) | Native | Native | Native | Buried in `740/770` | Buried in `740/770` | Basic Meter Entry | **Native Schedule 9 with IoT Sub-Meter Ingestion (`MWh, m³, Calories`) & Per-Occupied-Room Energy KPIs** |
| 16 | Schedule 10 & 11: Management Fees, Non-Operating Income/Expense, Rent, Property Taxes (`Emlak Vergisi`), Insurance | Native | Native | Native | Manual | Manual | Manual | **Native Schedules 10–11 with Automated Franchise/Management Base+Incentive Fee & `180/280` Insurance Amortization** |
| 17 | Schedule 14: Payroll & Related Expenses (Salaries, Overtime, `SGK İşveren`, Severance `Kıdem`, Staff Dining/Housing) | US Payroll Focus | Global Generic | SAP HCM | Strong Turkish Payroll | Strong Turkish Payroll | Turkish Payroll | **Native Schedule 14 Reconciling Turkish `SGK Muhtasar`, `Kıdem/İhbar` Provisions (`372/472`) & Staff Cafeteria Allocations** |
| **C.** | **Turkish Uniform Chart of Accounts (`THP`) & Automated Month-End Closing (*Ay Sonu Yansıtma*)** | | | | | | | |
| 18 | Automated `7/A` Cost Reflection (`740->741->622`, `760->761->631`, `770->771->632`, `780->781->660`) | None | None | Custom ABAP Batch | Built-in Batch (`Yansıtma`) | Built-in Batch | Built-in Batch | **1-Click Zero-Error Reflection Engine with Pre-Close Imbalance Guard (`740 != 741` Blocker) & Cost-Center Preservation** |
| 19 | Production & Support Plant Cost Allocation (Central Kitchen, Bakery, Laundry -> Outlets & Rooms) | None | Manual Allocator | SAP CO Assessment Cycles | Manual Distribution Keys | Limited | Basic | **Automated Step-Down Activity Allocation (Laundry kg -> Rooms/Spa/F&B; Bakery Units -> Outlets/Retail)** |
| 20 | Deferred Revenue Auto-Amortization (`380/480 Gelecek Aylara/Yıllara Ait Gelirler` -> `600`) | Basic | Good | SAP RAR Module | Manual / Macro | Manual | Night Audit Room Only | **Daily Night-Audit & Deed-Delivery Accrual Engine across Hotel Packages, Thermal Cures, HOA *Aidat* & *Devremülk*** |
| 21 | Prepaid Expense Amortization (`180/280 Gelecek Aylara/Yıllara Ait Giderler` -> `740/760/770`) | Basic | Good | SAP FI Accrual Engine | Built-in Table | Basic | Basic | **Automated Daily/Monthly Amortization Schedule for Insurance, Annual Software Licenses, OТА Overrides & Taxes** |
| 22 | Turkish Fixed Asset Register (`250–257`), Pro-Rata (`Kıst`) Depreciation & Revaluation (`Yeniden Değerleme`) | US MACRS Only | Fixed Asset Module | SAP FI-AA | Strong (Logo Fixed Assets) | Strong | Basic Fixed Assets | **Full VUK 315 Lifespan Catalog + `Kıst Amortisman` + `VUK Geçici 32 / 298-Ç` Revaluation & Componentization** |
| 23 | Night Audit Trial Balance to General Ledger Zero-Discrepancy Lock (`City Ledger 120` = `GL 120`) | Manual Reconcile | Batch Interface | IDoc Reconcile Errors Common | Frequent Sync Drift | Sync Drift | Good (Unified DB) | **ACID Transactional Shared Sub-Ledger: Guest Ledger (`108/120`), City Ledger (`120`), Advance (`340`) ARE the GL Control Accounts** |
| **D.** | **GİB Complete e-Transformation (`e-Dönüşüm`) & Statutory Tax Compliance** | | | | | | | |
| 24 | `e-Fatura` (Temel, Ticari, Kamu, İhracat, Konaklama Vergisi Matrah Özel Kodlu) | None | Local Partner Add-on | Sovos/Foriba Add-on | Native (e-Logo) | Native (e-Mikro) | Native | **Native UBL-TR 1.2.1 Generator with `0059 Konaklama Vergisi` (`2%`), Multi-Rate VAT (`1%, 10%, 20%`) & Auto-Retry** |
| 25 | `e-Arşiv Fatura` (B2C Guest Checkout, OTA Virtual Card vs Agency Routing, 5,000 TRY Mandatory Gate) | None | Local Partner Add-on | Sovos/Foriba Add-on | Native | Native | Native | **Native e-Arşiv Engine with OTA Billing Routing Matrix (Expedia Collect vs Hotel Collect + Tourist Passport Exemptions)** |
| 26 | `e-Adisyon` (Electronic Restaurant/Spa Check Mandate before POS Invoice) | None | None | None | Partial POS Link | Partial POS Link | Native | **Real-Time GİB `e-Adisyon` UUID Generation at Table/Treatment Open with Instant Link to Closing `e-Fatura/e-Arşiv`** |
| 27 | `e-İrsaliye` (Inter-Depot Dispatch, Laundry Off-Site Transport, Supplier Goods Receipt Response) | None | Local Partner Add-on | Sovos/Foriba Add-on | Native | Native | Basic | **Native `e-İrsaliye` with QR Code Gate Verification, Plate/Driver Binding & 7-Day Invoice Conversion Enforcer** |
| 28 | `e-Gider Pusulası` (Consumer Refunds, Timeshare Rental Pool Payouts, *Devremülk* Buybacks, Damaged Laundry) | None | None | Custom Add-on | Basic Module | Basic Module | Manual | **Automated Hospitality & Timeshare `e-Gider Pusulası` with SMS OTP Guest Signature & Tiered Stopaj (`0%, 10%, 20%`)** |
| 29 | `e-Müstahsil Makbuzu` (Direct Local Farmer Procurement for Bolu Dairy, Honey, Produce, Meat) | None | None | Custom Add-on | Native | Native | Basic | **Native `e-Müstahsil` with Commodity Exchange (`Borsa Tescil`) Reduced Stopaj (`1%`/`2%`) & Farmer IBAN Payout** |
| 30 | `e-Defter` (`Yevmiye` & `Defter-i Kebir`) Pre-Flight Schematron Validator & GİB `Berat` Archiver | None | Local Add-on | Sovos Add-on | Native (e-Logo) | Native | Native | **Continuous Real-Time VUK 219 / XSD / Schematron Pre-Validator + Automated 5-Day Pre-Deadline Lock & Secondary Signing** |
| 31 | `KDV 1`, `KDV 2` (Reverse ChargeTevkifat), `Konaklama Vergisi` & `Muhtasar Prim Hizmet` Auto-Declaration XML | None | None | Third-Party | Native (`BDP` XML) | Native (`BDP` XML) | Partial | **Direct GİB e-Beyanname XML Export (`KDV1, KDV2, Konaklama Vergisi, Muhtasar, Damga, BA/BS Audit`)** |
| 32 | VAT Withholding (`KDV Tevkifatı`: Security `9/10`, Cleaning `9/10`, Catering `5/10`, Construction `4/10`, Audit `9/10`) | None | None | Custom Tax Codes | Native | Native | Native | **Automated Supplier Invoice Line `KDV Tevkifat` Splitter (`191 İndirilecek KDV` vs `360 Sorumlu Sıfatıyla Ödenecek KDV 2`)** |
| **E.** | **Turkish Inflation Accounting (`VUK Mükerrer 298-Ç` & `TMS 29 Enflasyon Muhasebesi`)** | | | | | | | |
| 33 | Automated Monetary vs Non-Monetary (`Parasal / Parasal Olmayan`) Account Classification | None | Generic IAS 29 | SAP T-Code `FJA1` (Complex) | Native Inflation Module | Native Inflation Module | Basic / External | **Built-in Hospitality & Timeshare Monetary/Non-Monetary Classifier (Handling `340/440` Deferred Deeds & `150` Inventories)** |
| 34 | TÜİK `Yİ-ÜFE` Monthly Index Table & Exact Acquisition-Date Coefficient Engine ($K = \text{Yİ-ÜFE}_{\text{End}} / \text{Yİ-ÜFE}_{\text{Acq}}$) | None | Manual Index | Manual Table Upload | Native | Native | Basic | **Automated TÜİK `Yİ-ÜFE` API Sync + Lot-Level Fixed Asset (`250–257`) & Equity (`500–549`) Coefficient Calculation** |
| 35 | Inventory Simplified Moving Average (`Basit Ortalama Yöntemi`) vs Real Lot Method (`Gerçek Yöntem`) | None | None | Custom | Native | Native | Basic | **Dual-Method Optimizer: Simulates Both `Basit Ortalama` and `Gerçek Yöntem` per Inventory Group (`150/153`) to Minimize Tax Load** |
| 36 | Non-Monetary Deferred Timeshare Advance (`340/440 Alınan Sipariş Avansları`) Inflation Adjustment & Reversal at Deed (`Tapu`) | None | None | None | Manual Workaround | Manual Workaround | None | **Native Timeshare Advance Inflation Engine: Tracks `340.99 Enflasyon Farkı` per Contract & Reverses Cleanly Upon `Tapu` Delivery** |
| 37 | Real Financing Cost Deduction (`Reel Olmayan Finansman Maliyeti — ROFM` Separation on Loans & Credit Purchases) | None | None | Custom | Semi-Automated | Semi-Automated | None | **Automated `ROFM` Extractor for Resort Construction Loans & Deferred Supplier Purchases (`VUK 298-Ç/3-b`)** |
| 38 | Dual Inflation Ledger: Statutory `VUK 298-Ç` (`Yİ-ÜFE` -> `698/648/658`) vs Investor `TMS 29` (`TÜFE` -> Purchasing Power Gain/Loss) | None | IAS 29 Only | Parallel Ledger | VUK 298-Ç Focus | VUK 298-Ç Focus | VUK 298-Ç Focus | **Simultaneous `VUK 298-Ç` (`Yİ-ÜFE` Tax Ledger) and `TMS 29` (`TÜFE` IFRS Consolidated Purchasing Power Statement)** |
| **F.** | **Hospitality Treasury, Pos Settlement, Timeshare Promissory Notes (`Senet`) & Driver-Based Budgeting** | | | | | | | |
| 39 | Turkish Bank Credit Card POS Settlement (`108 Hazır Değerler`), Installment (`Taksit`) Maturity & Blocked Value-Date (`Valör`) Tracking | US Merchant Only | Basic | Add-on Required | Good (`Kredi Kartı Fişleri`) | Good | Good | **Automated Multi-Bank Virtual/Physical POS Reconciler (`Garanti, İş, YapıKredi, Akbank, Ziraat`) with `Valör` Discount vs Commission Split** |
| 40 | Timeshare Promissory Note (`121 Alacak Senetleri`) Lifecycle: Portfolio, Bank Collection (`Tahsile Verilen`), Protesto & Rediscount (`Reeskont 122/322`) | None | None | SAP Bills of Exchange | Strong (`Çek/Senet Bordrosu`) | Strong | Basic | **Full `Çek/Senet` State Machine (`Portföy -> Tahsil -> Teminat -> Ciro -> Protesto -> İcra`) + Automated VUK/TFRS `Reeskont` (`647/657`)** |
| 41 | Zero-Based / Driver-Based Rolling 18-Month Hospitality Budget (`Occupied Rooms × POR`, `Covers × Food Cost %`, `HDD × Thermal MWh`) | Good (M3 Budgets) | Infor d/EPM Required | SAP SAC Required | Static Account Budget | Static Account Budget | Basic Monthly Target | **Native USALI 12 Driver-Based Rolling Forecast Engine Recalculating Labor, Linen, Food & Utilities from Live PMS On-The-Books Pace** |
| 42 | Daily Flash P&L (`Günlük Tahmini USALI Gelir/Gider Tablosu`) by 06:00 AM after Night Audit | Revenue Flash Only | Revenue + Payroll Est. | Revenue Only | None | None | Revenue Flash Only | **Full Daily USALI Flash GOP (`Gross Operating Profit`) Combining Exact Night Audit Revenue, Recipe Depletion, Timeclock Payroll & IoT Energy** |

---

## 2. Complete USALI 12th Revised Edition (`Schedules 1–14`) <-> Turkish THP (`100–799`) Dual-Mapping & Automated Month-End Closing (*Yansıtma & Kapanış Fişleri*)

### 2.1 Architectural Principle: The Single-Entry Dual-Coordinate Ledger

In Turkish statutory accounting (**Tekdüzen Hesap Planı — THP**, governed by MSUGT and VUK), operating expenses in service enterprises must be recorded under the **7/A Option (`7/A Seçeneği`)** by functional class (`740 Hizmet Üretim Maliyeti`, `760 Pazarlama Satış ve Dağıtım Giderleri`, `770 Genel Yönetim Giderleri`, `780 Finansman Giderleri`), whereas revenues are recorded under `600 Yurt İçi Satışlar`, `601 Yurt Dışı Satışlar`, and `602 Diğer Gelirler`.

In contrast, the **Uniform System of Accounts for the Lodging Industry (USALI 12th Revised Edition, effective 2026)** organizes the P&L strictly by **Operated Departments (`Schedules 1–4`)**, **Undistributed Operating Departments (`Schedules 5–9`)**, **Management Fees (`Schedule 10`)**, and **Non-Operating Income & Expenses (`Schedule 11`)**.

Panoptesh resolves this structural conflict without duplicate journal entries by enforcing a **4-Tuple Ledger Coordinate** on every general ledger posting line:
1. **`thp_account_code`**: Exact Turkish Uniform Chart of Accounts code (`e.g., 740.01.004`).
2. **`usali_schedule_code` & `usali_line_code`**: Exact USALI 12th Ed. Schedule and Line (`e.g., SCH01.EXP.LAUNDRY`).
3. **`cost_center_id`**: Physical operational profit/cost center (`e.g., CC-ROOMS-HOTEL`, `CC-ROOMS-THERMAL-TOWERS`, `CC-FNB-MAIN-REST`, `CC-SPA-BALNEO`).
4. **`expense_nature_code` (`Gider Çeşidi 0–7`)**: Mandatory Turkish 7/A sub-classification (`0: İlk Madde ve Malzeme`, `1: İşçi Ücret ve Giderleri`, `2: Memur Ücret ve Giderleri`, `3: Dışarıdan Sağlanan Fayda ve Hizmetler`, `4: Çeşitli Giderler`, `5: Vergi, Resim ve Harçlar`, `6: Amortismanlar ve Tükenme Payları`, `7: Finansman Giderleri`).

### 2.2 Master USALI 12th Revised Edition <-> Turkish THP (`100–799`) Mapping Matrix

| USALI 12th Ed. Schedule & Line Item | USALI Code | Revenue / Cost Type | Turkish THP Primary Account (`Hesap Kodu`) | Month-End Reflection (`Yansıtma`) & Income Statement Target (`6xx`) | Cost Center (`Masraf Yeri`) & Statistical Driver (`Nazım Ölçü`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SCHEDULE 1: ROOMS (`Konaklama Bölümü`)** | | | | | |
| Transient Rooms Revenue (BAR, Retail, Walk-in, Direct Web) | `SCH01.REV.TRN` | Dept Revenue | `600.01.001` (Domestic) / `601.01.001` (Foreign Tourist FX) | Closes via `690 Dönem Kârı/Zararı` | `CC-ROOMS-*` / Driver: `STAT.RN.TRANSIENT` |
|Transient Wholesale & OTA Gross Revenue | `SCH01.REV.OTA` | Dept Revenue | `600.01.002` / `601.01.002` | Closes via `690` | `CC-ROOMS-*` / Driver: `STAT.RN.OTA` |
| Group Rooms Revenue (Corporate, Association, SMERF, Incentive) | `SCH01.REV.GRP` | Dept Revenue | `600.01.003` | Closes via `690` | `CC-ROOMS-*` / Driver: `STAT.RN.GROUP` |
| Contract Rooms Revenue (Airline Crew, Long-Term Medical Cure) | `SCH01.REV.CNT` | Dept Revenue | `600.01.004` | Closes via `690` | `CC-ROOMS-*` / Driver: `STAT.RN.CONTRACT` |
| Other Rooms Revenue (Early Check-in, Late Checkout, Rollaway, No-Show) | `SCH01.REV.OTH` | Dept Revenue | `600.01.009` | Closes via `690` | `CC-ROOMS-*` |
| Less: Rooms Allowances & Guest Service Rebates | `SCH01.REV.ALW` | Contra-Revenue | `610.01.001 Satıştan İadeler` / `611.01.001 Satış İskontoları` | Closes via `690` | `CC-ROOMS-*` |
| Rooms Labor — Salaries, Wages, Overtime, `SGK İşveren`, `Kıdem` | `SCH01.EXP.LAB` | Dept Payroll | `740.01.101` – `740.01.109` (`Gider Çeşidi: 1/2`) | `740.01.1xx -> 741.01 -> 622.01 Satılan Hizmet Maliyeti` | `CC-FO`, `CC-HK`, `CC-CONCIERGE` / Driver: `Hours / Occ Room` |
| Rooms — Cleaning Supplies & Guest Amenities (Soap, Slippers, Minibar Comp) | `SCH01.EXP.SUP` | Dept Expense | `740.01.001` (`Gider Çeşidi: 0` — Pulled from `150.03`) | `740.01.0xx -> 741.01 -> 622.01` | `CC-HK` / Driver: `TRY POR (Per Occupied Room)` |
| Rooms — Commissions & OTA Distribution Fees (Booking.com, Expedia, Agencies) | `SCH01.EXP.COM` | Dept Expense | `740.01.301` (or `760.01.301` in statutory view, mapped to `SCH01` in USALI) | `740.01.301 -> 741.01 -> 622.01` | `CC-ROOMS-DIST` / Driver: `% of OTA Revenue` |
| Rooms — Internal Laundry Allocation & Linen Replacement (`Mefruşat Zayi`) | `SCH01.EXP.LND` | Dept Allocation | `740.01.305` (Allocated from `740.80 Central Laundry`) | `740.01.305 -> 741.01 -> 622.01` | `CC-HK` / Driver: `Laundry kg per Occupied Room` |
| **SCHEDULE 2: FOOD & BEVERAGE (`Yiyecek & İçecek Bölümü`)** | | | | | |
| Venue Food Revenue (À la Carte, Half-Board Package Allocation, Room Service) | `SCH02.REV.FOD` | Dept Revenue | `600.02.001` – `600.02.018` (Per Outlet) | Closes via `690` | `CC-FNB-OUTLET-01..18` / Driver: `STAT.COVERS.FOOD` |
| Venue Beverage Revenue (Non-Alcoholic Thermal Drinks, Coffee, Packaged) | `SCH02.REV.BEV` | Dept Revenue | `600.02.101` – `600.02.118` | Closes via `690` | `CC-FNB-OUTLET-01..18` / Driver: `STAT.COVERS.BEV` |
| Banquet / Conference Meeting Room Rental & Audio-Visual Revenue | `SCH02.REV.BNQ` | Dept Revenue | `600.02.201` | Closes via `690` | `CC-FNB-BANQUET` |
| Cost of Food Consumed (Net of Staff Cafeteria Meals transferred to `Sch 14`) | `SCH02.COS.FOD` | Cost of Sales | `740.02.001` (`Gider Çeşidi: 0` — Issued from `150.01 Food`) | `740.02.001 -> 741.02 -> 622.02` | `CC-KITCHEN-*` / Driver: `Food Cost %` |
| Cost of Beverage Consumed (`150.02` Raw / `153.01` Bottled Retail Merchandise) | `SCH02.COS.BEV` | Cost of Sales | `740.02.002` / `621.02 Satılan Ticari Mallar Maliyeti` | `740.02.002 -> 741.02 -> 622.02` (or direct `621.02`) | `CC-BAR-*` / Driver: `Beverage Cost %` |
| F&B Labor — Culinary, Stewarding, Service, Banquet Staff | `SCH02.EXP.LAB` | Dept Payroll | `740.02.101` – `740.02.109` (`Gider Çeşidi: 1/2`) | `740.02.1xx -> 741.02 -> 622.02` | `CC-FNB-*` / Driver: `Covers per Labor Hour` |
| F&B — China, Glassware, Silverware, Paper Supplies & Kitchen Fuel (LPG/Steam) | `SCH02.EXP.SUP` | Dept Expense | `740.02.010` – `740.02.310` | `740.02.xxx -> 741.02 -> 622.02` | `CC-FNB-*` |
| **SCHEDULE 3-A: THERMAL MEDICAL SPA, HEALTH CLUB & CLINIC (`Termal & Sağlık`)** | | | | | |
| Massage, Hammam, Mud Bath, Skin Care & Day-Use Thermal Ticket Revenue | `SCH03A.REV.SPA` | Dept Revenue | `600.03.001` (`20% VAT`) | Closes via `690` | `CC-SPA-WELLNESS` / Driver: `STAT.SPA.TREATMENTS` |
| Physical Therapy (`Fizik Tedavi`), Hydrotherapy & Physician Clinic Revenue | `SCH03A.REV.MED` | Dept Revenue | `600.03.010` (`10% Medical VAT` / SGK Co-Pay) | Closes via `690` | `CC-SPA-CLINIC` / Driver: `STAT.CLINIC.SESSIONS` |
| Spa & Clinic Labor (Physiotherapists, Doctors, Masseurs, Lifeguards) | `SCH03A.EXP.LAB` | Dept Payroll | `740.03.101` – `740.03.109` | `740.03.1xx -> 741.03 -> 622.03` | `CC-SPA-*` |
| Oils, Peloid Mud, Medical Consumables, Pool Chemicals (Chlorine, pH, Flocculant) | `SCH03A.EXP.SUP` | Dept Expense | `740.03.001` – `740.03.005` (`150.04` Depletion) | `740.03.0xx -> 741.03 -> 622.03` | `CC-SPA-*` |
| **SCHEDULE 3-B: TIMESHARE (`DEVREMÜLK`), HOA (`AİDAT`) & RENTAL POOL (`Kiralama Havuzu`)** | | | | | |
| *Devremülk* Deed (`Tapu`) Sales Revenue Recognized upon Construction & Title Delivery | `SCH03B.REV.DEED` | Real Estate / Timeshare Rev | `600.04.001 Devremülk Tapu Teslim Satışları` (Transferred from `340/440` or `380/480`) | Closes via `690` | `CC-DEVREMULK-SALES` / Driver: `Deeds Delivered` |
| Cost of *Devremülk* Unit Sold (`Satılan Devremülk İnşaat/Arsa Maliyeti`) | `SCH03B.COS.DEED` | Cost of Goods Sold | `620.04 Satılan Mamuller Maliyeti` (Transferred from `152 Mamuller` / `258`) | Direct `620.04 -> 690` | `CC-DEVREMULK-CONST` / Driver: `m² × Period Fraction` |
| Annual Maintenance Fee (*Yıllık Aidat*) Revenue Recognized Upon Owner Stay / Accrual | `SCH03B.REV.HOA` | Dept Revenue | `600.04.010 Devremülk Aidat ve İşletme Gelirleri` (From `380.04`) | Closes via `690` | `CC-HOA-OPS` / Driver: `Active Timeshare Weeks` |
| Owner Check-in Utility & Linen Co-Pay (`Giriş Enerji/Çamaşır Katkı Payı`) | `SCH03B.REV.COPAY` | Dept Revenue | `600.04.011` | Closes via `690` | `CC-HOA-OPS` |
| Rental Pool (`Kiralama Havuzu`) Gross Guest Revenue & Owner Payout Share | `SCH03B.EXP.RPOOL` | Dept Revenue / Payout | `600.04.020` (Gross) vs `740.04.320` (Owner Payout via `e-Gider Pusulası`) | `740.04.320 -> 741.04 -> 622.04` | `CC-RENTAL-POOL` |
| **SCHEDULE 4: OTHER OPERATED DEPARTMENTS & MISCELLANEOUS INCOME** | | | | | |
| Resort Supermarket, Bakery Retail, Butchery & Souvenir Shop Sales | `SCH04.REV.RET` | Retail Revenue | `600.05.001 Market ve Perakende Satışlar` | Closes via `690` | `CC-RETAIL-MARKET` |
| Cost of Retail Merchandise Sold (`Market Ticari Mal Maliyeti`) | `SCH04.COS.RET` | Cost of Merchandise | `621.05 Satılan Ticari Mallar Maliyeti` (From `153 Ticari Mallar`) | Direct `621.05 -> 690` | `CC-RETAIL-MARKET` |
| ATV Safari, Zipline, Adventure Park, Kids Club & Arcade Revenue | `SCH04.REV.REC` | Dept Revenue | `600.05.020` | Closes via `690` | `CC-ADVENTURE-PARK` |
| Attrition, Late Cancellation Penalties, Commercial Lease & Concession Income | `SCH04.REV.MSC` | Misc Income | `602.01 Diğer Gelirler` / `649.01 Diğer Olağan Gelir ve Kârlar` | Closes via `690` | `CC-GENERAL` |
| **SCHEDULE 5: ADMINISTRATIVE & GENERAL (`İdari ve Genel Yönetim — A&G`)** | | | | | |
| Executive Office, Accounting, Finance, HR, Legal & Security Labor | `SCH05.EXP.LAB` | Undistributed Payroll | `770.05.101` – `770.05.109` (`Gider Çeşidi: 1/2`) | `770.05.1xx -> 771.05 -> 632 Genel Yönetim Giderleri` | `CC-ADMIN`, `CC-FIN`, `CC-HR`, `CC-SEC` |
| Bank Credit Card POS Merchant Commissions (`POS Komisyon Giderleri`) | `SCH05.EXP.CCR` | Undistributed Expense | `770.05.401` (or `780.01` per company policy; mapped to `SCH05` in USALI 12) | `770.05.401 -> 771.05 -> 632` | `CC-FIN-TREASURY` |
| Statutory Audit (`Bağımsız Denetim`), Tax Advisory (`YMM`), Legal & Notary Fees | `SCH05.EXP.PRF` | Undistributed Expense | `770.05.301` (`Gider Çeşidi: 3`) | `770.05.301 -> 771.05 -> 632` | `CC-ADMIN` |
| Provision for Doubtful Receivables (`Şüpheli Ticari Alacak Karşılığı`) | `SCH05.EXP.BDD` | Undistributed Expense | `654.01 Karşılık Giderleri` (Offset: `129 Şüpheli Ticari Alacaklar Karşılığı`) | Direct `654.01 -> 690` (Mapped to `SCH05` in USALI) | `CC-FIN-AR` |
| **SCHEDULE 6: INFORMATION & TELECOMMUNICATIONS SYSTEMS (`IT & Telekom`)** | | | | | |
| IT Staff Payroll, Network Administration & KVKK Data Security | `SCH06.EXP.LAB` | Undistributed Payroll | `770.06.101` | `770.06.101 -> 771.06 -> 632` | `CC-IT` |
| Cloud SaaS Subscriptions (PMS, ERP, Channel Manager, BI), Fiber Internet & PBX | `SCH06.EXP.SAS` | Undistributed Expense | `770.06.301` (Amortized monthly from `180.06` if billed annually) | `770.06.301 -> 771.06 -> 632` | `CC-IT` |
| **SCHEDULE 7: SALES & MARKETING (`Pazarlama ve Satış Bölümü`)** | | | | | |
| Hotel & Timeshare Sales Staff Salaries, Commissions (`Satış Primi`) & Call Center | `SCH07.EXP.LAB` | Undistributed Payroll | `760.07.101` – `760.07.109` | `760.07.1xx -> 761.07 -> 631 Pazarlama Satış ve Dağıtım Giderleri` | `CC-SALES-HOTEL`, `CC-SALES-TIMESHARE` |
| Digital Media (Meta/Google Ads), PR, Trade Fairs (EMITT/ITB), Loyalty Points | `SCH07.EXP.ADV` | Undistributed Expense | `760.07.301` – `760.07.405` | `760.07.xxx -> 761.07 -> 631` | `CC-MARKETING` |
| Timeshare Tour Bus Transport, Free Meal Vouchers & Promotional Gifts | `SCH07.EXP.PRM` | Undistributed Expense | `760.07.410 Tanıtım ve Ağırlama Giderleri` | `760.07.410 -> 761.07 -> 631` | `CC-SALES-TIMESHARE` / Driver: `Cost per Tour Family` |
| **SCHEDULE 8: PROPERTY OPERATION & MAINTENANCE (`Teknik Servis & Bakım — POM`)** | | | | | |
| Engineering, HVAC, Geothermal Pipeline, Carpentry, Gardening & Pool Technicians | `SCH08.EXP.LAB` | Undistributed Payroll | `740.08.101` (Production portion) / `770.08.101` (Common facility) | `740.08 -> 741 -> 622` & `770.08 -> 771 -> 632` | `CC-POM-TECH`, `CC-POM-LANDSCAPE` |
| Spare Parts (`150.05 Teknik Malzeme`), Elevator Contracts, Geothermal Anti-Scalants | `SCH08.EXP.MNT` | Undistributed Expense | `740.08.001` / `740.08.301` | `740.08.xxx -> 741.08 -> 622` | `CC-POM-TECH` / Driver: `Work Orders Completed` |
| **SCHEDULE 9: UTILITIES (`Enerji ve Su Giderleri`)** | | | | | |
| Grid Electricity (`TEDAŞ/EPİAŞ`), Natural Gas / LNG, Diesel Generators | `SCH09.EXP.ELC` | Undistributed Expense | `740.09.301 Elektrik` / `740.09.302 Doğalgaz` | `740.09.3xx -> 741.09 -> 622` | `CC-UTILITIES` / Driver: `kWh / Occupied Room` |
| Geothermal Well Extraction Royalty (`İl Özel İdaresi Jeotermal Su Kullanım Payı`), Water & Wastewater | `SCH09.EXP.GEO` | Undistributed Expense | `740.09.303 Jeotermal & Su` / `740.09.501` | `740.09.xxx -> 741.09 -> 622` | `CC-UTILITIES-GEO` / Driver: `Thermal m³ Extracted` |
| **SCHEDULES 10 & 11: MANAGEMENT FEES, TAXES, INSURANCE, DEPRECIATION & FINANCING** | | | | | |
| Property Taxes (`Belediye Emlak Vergisi`), Environmental Tax (`ÇTV`), Tourism Development Levy (`TGA Payı 0.5%`) | `SCH11.EXP.TAX` | Non-Operating Expense | `770.11.501` (`Emlak Vergisi`) / `760.11.501` (`TGA Turizm Payı`) | `770 -> 771 -> 632` / `760 -> 761 -> 631` | `CC-CORP-FIXED` |
| Property All-Risk, Fire, Earthquake (`DASK`) & Liability Insurance | `SCH11.EXP.INS` | Non-Operating Expense | `770.11.401` / `740.11.401` (Amortized monthly from `180.11`) | `770/740 -> 771/741 -> 632/622` | `CC-CORP-FIXED` |
| Statutory Depreciation & Amortization (excluded from USALI GOP/EBITDA, below line) | `SCH11.EXP.DEP` | Below-EBITDA | `740.11.601` (Resort Ops Assets) / `760.11.601` / `770.11.601` (Offset: `257` / `268`) | `740/760/770 -> 741/761/771 -> 622/631/632` | `CC-CORP-DEP` |
| Bank Loan Interest, Leasing Interest & Net FX Losses (`Kur Farkı Giderleri`) | `SCH11.EXP.FIN` | Below-EBITDA | `780.01 Kısa Vadeli Borçlanma Giderleri` / `656 Kambiyo Zararları` | `780 -> 781 -> 660` & `656 -> 690` | `CC-TREASURY` |
| Turkish Accommodation Tax (`Konaklama Vergisi 2%` — Statutory Pass-Through) | `STAT.TAX.ACC` | Excluded from Net Rev | `360.02 Ödenecek Konaklama Vergisi` (Collected on Folio alongside `391 KDV`) | Balance Sheet Liability (Paid 26th of following month) | Excluded from USALI Revenue (Like VAT) |

---

### 2.3 Automated 1-Click Month-End Closing & Cost Reflection Pipeline (*Ay Sonu Yansıtma ve Kapanış Otomasyonu*)

In Turkish hospitality accounting, closing a monthly period requires a deterministic **10-Step Pre-Flight & Reflection Sequence** before the *e-Defter* can be generated and the USALI P&L locked:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│             PANOPTESH 10-STEP AUTOMATED MONTH-END CLOSING & REFLECTION ENGINE                    │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│  Step 1: Sub-Ledger Reconciliation Guard (Guest Ledger 108/120 == GL, Inventory 150/153 == GL)  │
│  Step 2: Support Plant Step-Down Allocation (Central Laundry 740.80 & Bakery 740.85 -> Depts)   │
│  Step 3: Deferred Revenue Recognition (380/480 -> 600: Packages, Aidat, Delivered Tapu Deeds)   │
│  Step 4: Prepaid Expense Amortization (180/280 -> 740/760/770: Insurance, SaaS, Emlak Vergisi)  │
│  Step 5: Fixed Asset Depreciation Run (VUK 315 Normal/Kıst -> 740.6/760.6/770.6 vs 257/268)     │
│  Step 6: Central Bank (TCMB) FX Revaluation & Senet Reeskont (100/102/120/320 -> 646/656)       │
│  Step 7: 7/A Cost Reflection Voucher (740->741->622, 760->761->631, 770->771->632, 780->781->660)│
│  Step 8: Inflation Accounting Run (Quarterly/Annual VUK 298-Ç: Non-Monetary -> 698 -> 648/658)  │
│  Step 9: Period-End Revenue/Expense Transfer to 690 Dönem Kârı/Zararı -> 691/692 (Year-End)     │
│  Step 10: Closing of 7xx Class (741 vs 740, 761 vs 760, 771 vs 770, 781 vs 780 -> Zero Balance) │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

#### Concrete Double-Entry Journal Illustration: Month-End Cost Reflection (`Ay Sonu Yansıtma Fişleri` — E.g., November 30, 2026)

Suppose during November 2026 at Narven Termal Kasaba, operating departments accumulated the following balances in Class `7` accounts:
- **`740 Hizmet Üretim Maliyeti`** (Rooms `740.01`, F&B `740.02`, Thermal Spa `740.03`, HOA/Timeshare Ops `740.04`, POM `740.08`, Utilities `740.09`, Ops Depreciation `740.11`): **42,850,000.00 TRY**
- **`760 Pazarlama, Satış ve Dağıtım Giderleri`** (Sales Payroll, Digital Ads, Timeshare Tour Promo, TGA `0.5%` Tourism Levy): **6,420,000.00 TRY**
- **`770 Genel Yönetim Giderleri`** (A&G Payroll, POS Commissions, IT/SaaS, Property Tax, Admin Depreciation): **5,180,000.00 TRY**
- **`780 Finansman Giderleri`** (Short/Long-Term Bank Loan Interest): **1,950,000.00 TRY**

Panoptesh automatically generates **Journal Voucher #1 (`Yansıtma Fişi — 7xx -> 7x1 -> 6xx`)** preserving every sub-account and USALI cost center:

| Line | THP Account Code | THP Account Name (`Hesap Adı`) | Cost Center | USALI Schedule | Debit (`Borç TRY`) | Credit (`Alacak TRY`) |
| :--- | :--- | :--- | :--- | :--- | ---: | ---: |
| 1 | `622.01.001` | Satılan Hizmet Maliyeti — Konaklama (Rooms) | `CC-ROOMS` | `SCH01` | 14,200,000.00 | 0.00 |
| 2 | `622.02.001` | Satılan Hizmet Maliyeti — Yiyecek & İçecek (F&B) | `CC-FNB` | `SCH02` | 15,600,000.00 | 0.00 |
| 3 | `622.03.001` | Satılan Hizmet Maliyeti — Termal & Spa | `CC-SPA` | `SCH03A` | 3,850,000.00 | 0.00 |
| 4 | `622.04.001` | Satılan Hizmet Maliyeti — Devremülk İşletme & Havuz | `CC-HOA-OPS` | `SCH03B` | 2,400,000.00 | 0.00 |
| 5 | `622.08.001` | Satılan Hizmet Maliyeti — Teknik Bakım (`POM`) | `CC-POM` | `SCH08` | 2,700,000.00 | 0.00 |
| 6 | `622.09.001` | Satılan Hizmet Maliyeti — Enerji & Jeotermal Su | `CC-UTILITIES` | `SCH09` | 4,100,000.00 | 0.00 |
| 7 | `741.01` – `741.09` | **Hizmet Üretim Maliyeti Yansıtma Hesabı** | `CC-MULTI` | `SCH01–09` | 0.00 | **42,850,000.00** |
| 8 | `631.07.001` | Pazarlama, Satış ve Dağıtım Giderleri | `CC-SALES-MKT` | `SCH07` | 6,420,000.00 | 0.00 |
| 9 | `761.07.001` | **Pazarlama Satış ve Dağıtım Giderleri Yansıtma Hs.** | `CC-SALES-MKT` | `SCH07` | 0.00 | **6,420,000.00** |
| 10 | `632.05.001` | Genel Yönetim Giderleri (A&G + IT + Fixed Charges) | `CC-ADMIN-IT` | `SCH05/06/11` | 5,180,000.00 | 0.00 |
| 11 | `771.05.001` | **Genel Yönetim Giderleri Yansıtma Hesabı** | `CC-ADMIN-IT` | `SCH05/06/11` | 0.00 | **5,180,000.00** |
| 12 | `660.01.001` | Kısa Vadeli Borçlanma Giderleri | `CC-TREASURY` | `SCH11` | 1,950,000.00 | 0.00 |
| 13 | `781.01.001` | **Finansman Giderleri Yansıtma Hesabı** | `CC-TREASURY` | `SCH11` | 0.00 | **1,950,000.00** |

Immediately following (or at period/year-end close), **Journal Voucher #2 (`7xx Kapatma Fişi`)** debits `741`, `761`, `771`, `781` and credits `740`, `760`, `770`, `780` line-by-line, bringing all Class `7` accounts to **0.00 TRY** while **Journal Voucher #3 (`Gelir Tablosu Devir Fişi`)** transfers `600/601/602/64x` (Revenues) and `610/611/620/621/622/631/632/65x/660` (Costs & Expenses) into **`690 Dönem Kârı veya Zararı`**.

---

## 3. Complete GİB e-Transformation Suite (`e-Fatura, e-Arşiv, e-Adisyon, e-İrsaliye, e-Gider Pusulası, e-Müstahsil, e-Defter`)

### 3.1 Unified GİB e-Document Orchestration Matrix for Integrated Resorts & Timeshare

| GİB Document Type | Statutory Basis & UBL-TR Schema | Hospitality & *Devremülk* Trigger Scenarios at Narven | Mandatory Tax / Document Rules Enforced by Panoptesh |
| :--- | :--- | :--- | :--- |
| **`e-Fatura`** (`Temel / Ticari / Kamu / İhracat`) | VUK 509, UBL-TR 1.2.1 (`efatura.gov.tr`) | B2B Corporate Group stays, Travel Agency (`TÜRSAB`) allotments, Corporate MICE/Banquet billing, RCI Corporate settlement, Commercial tenant rent. | Real-time GİB `Mükellef Listesi` lookup via VKN/TCKN; automatic separation of `0059 Konaklama Vergisi (2%)` from `10%` Accommodation VAT and `20%` Spa/F&B VAT; 8-day commercial rejection window tracker. |
| **`e-Arşiv Fatura`** | VUK 509 (`earsiv`) | B2C Transient Guest checkouts, OTA Hotel-Collect guests, Individual *Devremülk* `Tapu` deed delivery invoices, Annual *Aidat* invoices, Online direct bookings (`mesafeli satış`). | Mandatory `11111111111` Masking for foreign passport holders (`Yabancı Turist`); `İnternet Satışı` node (`Web URL, Ödeme Şekli, Ödeme Tarihi`) for web bookings; instant PDF + QR + SMS/Email delivery. |
| **`e-Adisyon`** (`Elektronik Adisyon`) | VUK 509 (GİB e-Adisyon Kılavuzu) | Every dine-in table opened in the 18 F&B outlets and every billed treatment in the Thermal Spa. | Generates a GİB-compliant `UUID (ETTN)` the millisecond a POS check is opened; links the `e-Adisyon ETTN` directly into the closing `e-Fatura` / `e-Arşiv` or GMP3 Fiscal POS (`ÖKC`) receipt. |
| **`e-İrsaliye`** (`Sevk İrsaliyesi`) | VUK 509, UBL-TR DespatchAdvice | Inter-depot transfers across public roads (e.g., Central Warehouse to off-site laundry or forest villas), incoming supplier deliveries (`İrsaliye Yanıtı`). | Mandatory vehicle plate (`Plaka`), driver TCKN/Name (`Şoför Bilgisi`), QR code for security gate scan, and strict **7-day maximum conversion timer** (`VUK 231` 7-day rule without crossing month-end). |
| **`e-Gider Pusulası`** (`Electronic Expense Compass`) | VUK 234 & VUK 509 | **(1)** Post-checkout `e-Arşiv` guest refund/cancellation; **(2)** Individual Timeshare Owner Rental Pool (`Kiralama Havuzu`) payout; **(3)** *Devremülk* contract rescission/buyback (`Cayma/Geri Alım`); **(4)** Guest lost/damaged laundry compensation. | Requires verified consumer identity (`TCKN/Passport`), **SMS OTP / Biometric Guest Signature Proof**, exact original invoice reference (`İlgili Fatura ETTN`), and automated `GVK 94` Withholding Tax (`Stopaj`). |
| **`e-Müstahsil Makbuzu`** | VUK 235 & VUK 509 | Direct farm-to-table purchasing of Bolu regional butter, clotted cream (`kaymak`), pine honey, mushrooms, and livestock from non-VAT-registered local farmers (`Çiftçi`). | Calculates `GVK 94/11` Agricultural Withholding (`Stopaj`: `1%` Livestock / `2%` Produce if registered on `Ticaret Borsası`, else `2%` / `4%`) + `Mera Fonu` / `SGK Bağ-Kur` deduction check. |
| **`e-Defter` & `Berat`** (`Yevmiye & Kebir`) | VUK 1 Sıra No.lu Elektronik Defter Genel Tebliği (`XBRL-GL`) | Monthly statutory submission of General Journal (`Yevmiye`) and General Ledger (`Defter-i Kebir`) XML + cryptographic GİB `Berat` files. | Enforces strict sequential entry numbering, mandatory `odemeYontemi`, valid `belgeTuru`, maximum 1-document-per-voucher rule, and dual upload to GİB + Secondary Storage (`İkincil Saklama`). |

---

### 3.2 Deep Dive: GİB *e-Gider Pusulası* (Electronic Expense Compass) Engine

Under **Turkish Tax Procedure Law (VUK Art. 234)** and **GİB VUK 509**, whenever a hospitality or timeshare enterprise makes a payment or refund to a natural person who is **not a registered taxpayer (`Vergi Mükellefi Olmayan Nihai Tüketici`)**, the consumer cannot issue a return `e-Fatura`. Consequently, the hotel/resort **must issue an `e-Gider Pusulası`** to legally reverse the VAT (`191 İndirilecek KDV`) or document the deductible expense (`740/770`).

#### The 4 Core Hospitality & Timeshare `e-Gider Pusulası` Workflows

```
┌───────────────────────────────────────────────────────────────────────────────────────────────────┐
│                      PANOPTESH AUTOMATED e-GİDER PUSULASI WORKFLOW ENGINE                          │
└─────────────────────────────────────────────────┬─────────────────────────────────────────────────┘
                                                  │
        ┌─────────────────────────┬───────────────┴───────────────┬─────────────────────────┐
        ▼                         ▼                               ▼                         ▼
┌───────────────────┐   ┌───────────────────────┐   ┌───────────────────────────┐   ┌───────────────────┐
│ Scenario A:       │   │ Scenario B:           │   │ Scenario C:               │   │ Scenario D:       │
│ Post-Checkout     │   │ Timeshare Owner       │   │ Devremülk Right-of-       │   │ Guest Property /  │
│ e-Arşiv Refund /  │   │ Rental Pool Payout    │   │ Withdrawal (14-Day Cayma) │   │ Laundry Damage    │
│ Price Adjustment  │   │ (Kiralama Havuzu)     │   │ or Secondary Buyback      │   │ Compensation      │
├───────────────────┤   ├───────────────────────┤   ├───────────────────────────┤   ├───────────────────┤
│ • Ref: Original   │   │ • Owner is non-VKN    │   │ • Consumer Protection     │   │ • Compensatory    │
│   e-Arşiv ETTN    │   │   individual          │   │   Law No. 6502 Art. 50    │   │   indemnity       │
│ • Reverses 10%    │   │ • GVK Art. 70 & 94/5  │   │ • If Invoice/Tapu was     │   │   (Tazminat)      │
│   KDV & 2%        │   │   Real Estate Rental  │   │   already issued:         │   │ • 0% VAT,         │
│   Konaklama Verg. │   │   Withholding:        │   │   Reverses 600 -> 610     │   │   0% Stopaj       │
│ • Stopaj: 0%      │   │   20% Stopaj (360.01) │   │   and 391 -> 191          │   │ • Posts to        │
│ • Posts: 610 +    │   │ • 0% VAT (Non-comm.)  │   │ • Stopaj: 0%              │   │   740.01.409 /    │
│   191.02 + 360.02 │   │ • Posts: 740.04.320   │   │ • Cancels Senet (121)     │   │   689             │
└─────────┬─────────┘   └───────────┬───────────┘   └─────────────┬─────────────┘   └─────────┬─────────┘
          └─────────────────────────┴──────────────┬──────────────┴───────────────────────────┘
                                                   ▼
            ┌───────────────────────────────────────────────────────────────────────────┐
            │  1. Generate Draft e-Gider Pusulası XML (GİB UBL-TR CreditNote/SelfBill)  │
            │  2. Send SMS OTP / Link to Consumer Mobile -> Capture Signed Verification │
            │  3. Sign with Resort Mali Mühür (HSM) -> Transmit to GİB Connector        │
            │  4. Auto-Post THP GL Voucher & Trigger Bank IBAN / POS Refund Payout      │
            └───────────────────────────────────────────────────────────────────────────┘
```

#### Accounting & Withholding (`Stopaj`) Rules per Scenario
1. **Scenario A — Post-Checkout `e-Arşiv` Guest Refund (`Konaklama İadesi`)**:
   - Suppose a guest checked out and received `e-Arşiv` Invoice `NAR2026000014820` for **11,200 TRY** (`10,000 TRY` Room Base + `1,000 TRY` 10% VAT + `200 TRY` 2% Accommodation Tax), then shortened their stay or won a dispute for 1 night (**2,800 TRY** gross: `2,500 TRY` base + `250 TRY` VAT + `50 TRY` Accommodation Tax).
   - Panoptesh generates an `e-Gider Pusulası` referencing `NAR2026000014820`:
     - **Debit `610.01.001 Satıştan İadeler`**: `2,500.00 TRY` (`USALI SCH01.REV.ALW`)
     - **Debit `191.02 Satış İadeleri İndirilecek KDV`**: `250.00 TRY`
     - **Debit `360.02 Ödenecek Konaklama Vergisi`** (or `740` adjustment if period closed): `50.00 TRY`
     - **Credit `108.01 / 102.01 / 336.01` (Guest Credit Card Refund / IBAN)**: `2,800.00 TRY`
2. **Scenario B — Individual Timeshare Owner Rental Pool Payout (`Devremülk Kiralama Havuzu Ödemesi`)**:
   - When an individual timeshare owner places their 2-week RCI/Narven period into the resort's **Rental Pool (`Kiralama Havuzu`)**, the resort rents the unit to transient guests (`600.04.020`) and pays the owner their net share (e.g., **25,000.00 TRY** gross share).
   - Under **Income Tax Law (`GVK Art. 70 & Art. 94/5-a`)**, payments to individuals for leasing real estate/timeshare rights (`Gayrimenkul Sermaye İradı`) are subject to **20% Income Tax Withholding (`Gelir Vergisi Stopajı`)**:
     - **Debit `740.04.320 Kiralama Havuzu Malik Payı Gideri`**: `25,000.00 TRY` (`USALI SCH03B.EXP.RPOOL`)
     - **Credit `360.01.050 Ödenecek Kira/Havuz Stopajı (Muhtasar Kod 041)`**: `5,000.00 TRY` (`20%`)
     - **Credit `336.04 / 102.01 Malik Banka Hesabı (Net Ödeme)`**: `20,000.00 TRY`

---

### 3.3 Monthly *e-Defter* (`Yevmiye Defteri` & `Defter-i Kebir`) Pre-Flight XSD/Schematron Validator & GİB *Berat* Archiver

Turkish `e-Defter` regulations (**VUK 219 & Elektronik Defter Genel Tebliği**) impose draconian technical rules: once a monthly `Berat` is signed and uploaded to GİB, **no journal entry in that month can ever be edited**, and any Schematron violation rejects the entire company's ledger upload.

Panoptesh embeds a **Continuous Real-Time `e-Defter` Pre-Flight Validator** that evaluates every GL voucher at creation time and executes a full **T-5 Day Pre-Flight Simulation** on the 5th day prior to the statutory GİB upload deadline (e.g., the 10th/14th of the 3rd following month, or quarterly provisional tax deadline):

1. **Strict Single-Source-Document Per Journal Entry Rule (`Her Belgeye Ayrı Yevmiye Maddesi`)**:
   - GİB Schematron forbids combining multiple invoices, checks, or bank receipts with different document numbers (`belgeNo`) inside a single `<gl-cor:entryHeader>` (`Yevmiye Maddesi`). Panoptesh automatically splits multi-invoice batch runs (such as Night Audit or Supplier AP batches) into individual `<entryHeader>` blocks while linking them via a shared `batch_run_id`.
2. **Mandatory `belgeTuru` (Document Type) & `belgeNo` / `belgeTarihi` Enforcement**:
   - Every `<entryHeader>` must carry one of GİB's exact enumerated `<gl-bus:documentType>` tags:
     - `fatura` (for `e-Fatura`, `e-Arşiv`, paper invoices — requires exact 16-char GİB Invoice No + Date)
     - `fis` (for Z-Reports / ÖKC fiscal receipts)
     - `cek` / `senet` (for checks and timeshare promissory notes — requires serial number)
     - `makbuz` (for bank receipts `Dekont`, cash receipts `Tahsil/Tediye Makbuzu`, `e-Gider Pusulası`, `e-Müstahsil`)
     - `navlun` (for freight bills)
     - `other` (`diğer` — strictly restricted; requires mandatory `<gl-bus:documentTypeDescription>`, e.g., `" Bordro Tahakkuku"`, `"Ay Sonu Yansıtma Fişi"`, `"Amortisman Listesi"`). Only pure internal closing/reflection entries (`Yansıtma`, `Açılış`, `Kapanış`, `Enflasyon Düzeltmesi`) may omit `belgeTuru`.
3. **Mandatory `odemeYontemi` (Payment Method) Tagging**:
   - Whenever an entry touches cash (`100`), banks (`102`), credit card POS (`108`), checks (`101/103`), promissory notes (`121/321`), or invoices settled immediately, Panoptesh enforces a valid GİB `<odemeYontemi>` (`Nakit`, `Banka / EFT / Havale`, `Kredi Kartı`, `Çek`, `Senet`, `Açık Hesap / Vadeli`) and blocks cash payments above the **VUK `Tevsik Zorunluluğu` threshold (30,000 TRY)** without a bank/POS instrument.
4. **Gapless Chronological Sequencing (`Yevmiye Madde No` & `Satır No`) & 200 MB Chunk Splitting**:
   - At period lock, Panoptesh assigns gapless, strictly non-decreasing `entryNumberCounter` (`1..N`) and `lineNumberCounter` (`1..M`) ordered by `enteredDate`, splits XML files cleanly at GİB's size boundary without breaking an `<entryHeader>`, signs the `Yevmiye`, `Kebir`, `Yevmiye Berat`, and `Kebir Berat` via PKCS#11 Hardware Security Module (`Mali Mühür` / `NES`), uploads to GİB, polls for the counter-signed **`GİB Onaylı Berat`**, and replicates the encrypted `.zip` bundle to **GİB Secondary Storage (`İkincil Saklama`)** and immutable WORM S3 storage for 10 years (VUK 253).

---

## 4. Turkish Inflation Accounting (*VUK Mükerrer 298-Ç & TMS 29 Enflasyon Muhasebesi*) & Driver-Based Rolling Forecast

### 4.1 Statutory (`VUK Mükerrer 298-Ç`) vs. IFRS (`TMS 29`) Inflation Accounting Engine

For capital-intensive thermal resorts and *Devremülk* developers like Narven Termal Kasaba—carrying billions of TRY in land (`250`), resort buildings (`252`), geothermal wells & pipelines (`253`), room furniture (`255`), ongoing construction (`258`), and **multi-year deferred timeshare advances (`340/440`)**—inflation accounting is the single largest determinant of corporate income tax (`Kurumlar Vergisi`).

#### Monetary vs. Non-Monetary Classification (*Parasal / Parasal Olmayan Kıymetler*) in Hospitality & Timeshare

| THP Code | Account Name (`Hesap Adı`) | Classification | Coefficient Formula ($K$) | Offset Account & Tax Impact |
| :--- | :--- | :--- | :--- | :--- |
| `100, 102, 108, 120, 121` | Cash, Banks, POS Receivables, City Ledger, Timeshare Promissory Notes (`Senet`) | **Monetary (`Parasal`)** | $K = 1.00000$ (No adjustment; purchasing power loss is implicit) | None under VUK 298-Ç (Tracked in `TMS 29` Net Monetary Position). |
| `150, 152, 153` | F&B Raw Materials, Housekeeping/Tech Supplies, Retail Market Goods, Unsold *Devremülk* Inventory | **Non-Monetary (`Parasal Olmayan`)** | **Simplified Moving Average (`Basit Ortalama`)**: $K_{\text{avg}} = \frac{\text{Yİ-ÜFE}_{\text{End}}}{(\text{Yİ-ÜFE}_{\text{End}} + \text{Yİ-ÜFE}_{\text{PrevClose}}) / 2}$ or **Real Lot Method (`Gerçek Yöntem`)** | Debit `150.99 / 153.99 Enflasyon Farkı` / Credit `698 Enflasyon Düzeltme Hesabı`. Increases subsequent COGS (`620/621/740`), reducing future taxable profit! |
| `180, 280` | Prepaid Insurance, Annual Software Licenses, Deferred Expenses | **Non-Monetary** | $K = \frac{\text{Yİ-ÜFE}_{\text{Period End}}}{\text{Yİ-ÜFE}_{\text{Invoice Registration Month}}}$ | Debit `180.99` / Credit `698`. |
| `250, 252, 253, 255, 258` | Resort Land, Thermal Hotel Buildings, Geothermal Wells/Pipes, Room *Demirbaş*, Construction in Progress | **Non-Monetary** (After stripping `ROFM` — *Reel Olmayan Finansman Maliyeti*) | $K = \frac{\text{Yİ-ÜFE}_{\text{Period End}}}{\text{Yİ-ÜFE}_{\text{Capitalization / Purchase Month}}}$ | Debit `252.99 Enflasyon Farkı` / Credit `698`. **Crucial Benefit:** Future statutory depreciation (`740.11.601`) is calculated on the **inflation-adjusted value**, creating a massive tax shield. |
| `257, 268` | Accumulated Depreciation (`Birikmiş Amortismanlar`) | **Non-Monetary** | Adjusted by the **exact same % increment** applied to its parent asset (`252/253/255`) | Debit `698` / Credit `257.99`. |
| `340, 440` | **Advances Received for *Devremülk* Deeds (`Alınan Sipariş Avansları`)** & Non-Refundable Fixed-Price Package Advances | **Non-Monetary** *(When advance locks in a fixed physical unit/deed price without FX/inflation re-pricing)* | $K = \frac{\text{Yİ-ÜFE}_{\text{Period End}}}{\text{Yİ-ÜFE}_{\text{Collection Month}}}$ | Debit `698 Enflasyon Düzeltme Hesabı` / Credit `340.99 Avans Enflasyon Farkı`. **Tax Impact during Construction:** Generates an immediate `658 Enflasyon Düzeltmesi Zararı` (Tax Deductible Expense!). |
| `500, 520, 540, 542` | Paid-in Capital (`Sermaye`), Share Premiums, Legal & Extraordinary Reserves | **Non-Monetary Equity** | $K = \frac{\text{Yİ-ÜFE}_{\text{Period End}}}{\text{Yİ-ÜFE}_{\text{Payment / Registration Month}}}$ | Debit `698` / Credit `502 Sermaye Düzeltmesi Olumlu Farkları` / `540.99`. Generates deductible `658` expense balancing Fixed Asset gains. |

#### Deep Dive: Lifecycle of Non-Monetary Deferred Timeshare Advances (`340/440 Alınan Sipariş Avansları`)

When Narven sells an off-plan *Devremülk* unit for **500,000 TRY** before construction completion and `Tapu` (title deed) transfer, the cash/senet collected cannot be booked to `600` under VUK or `TFRS 15`; it is recorded in **`340.01 / 440.01 Devremülk Alınan Sipariş Avansları`**. Because the buyer's contract price is fixed in TRY for a specific physical fractional deed, this advance is a **Non-Monetary Liability (`Parasal Olmayan Pasif Kıymet`)**:

1. **At Quarter-End Inflation Adjustment (while still in `340`)**:
   - Suppose `Yİ-ÜFE` rose by **18%** ($K = 1.18000$) since collection.
   - Panoptesh posts:
     - **Debit `698 Enflasyon Düzeltme Hesabı`**: `90,000.00 TRY`
     - **Credit `340.99 Alınan Sipariş Avansları Enflasyon Farkları`**: `90,000.00 TRY`
   - At period close, the debit in `698` flows into **`658 Enflasyon Düzeltmesi Zararları`**, shielding the resort from paying fictional inflation taxes on its uncompleted buildings (`258`).
2. **At Deed Delivery (`Tapu Teslimi` & Revenue Recognition)**:
   - When the unit is completed and the `Tapu` is delivered + `e-Arşiv/e-Fatura` issued for the contractual **500,000 TRY**, the principal advance (`340.01`) closes to `600.04.001` (`500,000 TRY`), while per **VUK Inflation Communiqué No. 555 Art. 53**, the accumulated inflation difference (`340.99 = 90,000 TRY`) is transferred to **`649.99 / 648 Enflasyon Düzeltmesi Kârları`** (matching the inflation-adjusted construction cost `152 -> 620.04` in the exact period of delivery!).

---

### 4.2 Driver-Based Hospitality Budgeting & 18-Month Rolling Forecast (`USALI Zero-Based Budget`)

Static annual budgets become obsolete in Turkey within 60 days due to wage adjustments (`Asgari Ücret`), energy tariff shifts, and FX volatility. Panoptesh implements a **Live Driver-Based Rolling 18-Month Forecast Engine** where every USALI 12th Ed. line item is defined by an explicit mathematical formula binding **Operational Volume Drivers ($V$)**, **Physical Consumption Standards ($Q$)**, and **Macro-Economic Price Indices ($P$)**:

$$\text{Budget}_{d, a, m} = V_{d, m} \times Q_{d, a} \times P_{a, m} \times \left(1 + \pi_{\text{sector}, m}\right)$$

| USALI Dept & Expense Line | Primary Operational Volume Driver ($V_{d,m}$) | Physical Efficiency Standard ($Q_{d,a}$) | Unit Cost & Macro Escalator ($P_{a,m}$) |
| :--- | :--- | :--- | :--- |
| **Sch 1: Rooms — Housekeeping Attendant Payroll** | Forecast Occupied Rooms by Unit Type (`Studio: 0.45 hr`, `1+1 Villa: 0.75 hr`, `2+1 Thermal Suite: 1.10 hr`) + Checkout Turnover Weight | $\text{FTE} = \frac{\sum (\text{OccRooms}_u \times \text{CleanHours}_u)}{195 \text{ Monthly Hours} \times 0.88 \text{ Productivity}}$ | Base Gross Wage × `SGK İşveren (22.75%)` × Semi-Annual Minimum Wage Step Index + `Kıdem` Accrual |
| **Sch 1: Rooms — Guest Amenities & Linen Washing** | Forecast Occupied Room Nights (`RN`) & Guest Nights (`GN = RN × Double Occ Factor 2.85`) | `1.40 Amenity Kits / Check-in` + `4.20 kg Laundry / Occupied Room Night` | Amenity Contract Cost (`TRY/Kit`) + Internal Laundry Transfer Rate (`TRY/kg` driven by Steam + Detergent) |
| **Sch 2: F&B — Cost of Food Consumed (`740.02.001`)** | Meal Plan Guest Nights (`Breakfast, HB Dinner`) + Forecast À la Carte Covers | Target Recipe Weight per Cover (`0.68 kg Raw Food / Buffet Cover`) or Target Food Cost % (`28.5%`) | Weighted Food Basket Inflation Index (`TÜİK Food & Meat Producer Index`) |
| **Sch 3-A: Thermal Spa — Pool Chemicals & Peloid Mud** | Active Thermal Pool Volume (`4,800 m³`) + Daily Bather Load (`STAT.SPA.GUESTS`) | Baseline Dose (`kg Chlorine/m³/day`) + Variable Bather Load Dose (`0.015 kg/Bather`) | Chemical Supplier EUR-Indexed Unit Price × Forward `EUR/TRY` Curve |
| **Sch 9: Utilities — Heating & Geothermal Energy** | Bolu Meteorological **Heating Degree Days** ($\text{HDD}_m = \sum \max(0, 18^\circ\text{C} - T_{\text{avg}, t})$) + Occupied Floor Area ($\text{m}^2$) | Base Thermal Loss ($\text{MWh Fixed}$) + $\alpha \cdot \text{HDD}_m + \beta \cdot \text{GuestNights}_m$ | `EPİAŞ` Electricity Tariff (`TRY/MWh`) + `BOTAŞ` Gas Tariff + Geothermal Well Pump kWh |

---

## 5. Production PostgreSQL DDL Schema (8 Core FinOps, Tax & Treasury Tables) & Retrospective Reasoning

```sql
-- =========================================================================================
-- PANOPTESH ENTERPRISE HOSPITALITY & TIMESHARE FINOPS ENGINE (POSTGRESQL 16+ DDL)
-- =========================================================================================

-- 1. MASTER DUAL-CHART MAPPING: USALI 12TH REVISED EDITION <-> TURKISH THP (100-799)
CREATE TABLE fin_usali_thp_chart_mapping (
    mapping_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL, -- e.g., 'NARVEN_OTEL', 'NARVEN_GYO', 'NARVEN_YONETIM'
    thp_account_code        VARCHAR(24) NOT NULL, -- e.g., '740.01.101', '600.01.001', '340.01.001'
    thp_account_name_tr     VARCHAR(180) NOT NULL,
    thp_account_class       CHAR(3) NOT NULL,     -- '100'..'799'
    thp_expense_nature_code SMALLINT CHECK (thp_expense_nature_code BETWEEN 0 AND 7), -- 7/A Gider Çeşidi (0..7)
    thp_reflection_acct     VARCHAR(24),          -- e.g., '741.01.101' (Yansıtma Hesabı)
    thp_income_stmt_acct    VARCHAR(24),          -- e.g., '622.01.001', '631.07.001', '632.05.001'
    usali_edition           VARCHAR(16) NOT NULL DEFAULT 'USALI_12_2026',
    usali_schedule_code     VARCHAR(16) NOT NULL, -- 'SCH01'..'SCH14', 'SCH03A', 'SCH03B', 'BS'
    usali_line_code         VARCHAR(32) NOT NULL, -- e.g., 'SCH01.REV.TRN', 'SCH01.EXP.LAB.HK'
    usali_line_name_en      VARCHAR(180) NOT NULL,
    usali_section_type      VARCHAR(24) NOT NULL CHECK (usali_section_type IN (
                                'DEPT_REVENUE', 'CONTRA_REVENUE', 'COST_OF_SALES', 'DEPT_PAYROLL',
                                'DEPT_EXPENSE', 'UNDIST_PAYROLL', 'UNDIST_EXPENSE', 'MGMT_FEE',
                                'NON_OP_INCOME', 'NON_OP_EXPENSE', 'BELOW_EBITDA', 'BALANCE_SHEET')),
    default_cost_center_id  VARCHAR(32) NOT NULL, -- e.g., 'CC-ROOMS-HK', 'CC-FNB-MAIN', 'CC-SPA-BALNEO'
    stat_driver_code        VARCHAR(32),          -- e.g., 'STAT.RN.OCC', 'STAT.COVERS.FOD', 'STAT.THERMAL.M3'
    inflation_class         VARCHAR(16) NOT NULL CHECK (inflation_class IN (
                                'MONETARY', 'NON_MONETARY_ASSET', 'NON_MONETARY_ADVANCE', 'NON_MONETARY_EQUITY')),
    rofm_applicable         BOOLEAN NOT NULL DEFAULT FALSE, -- Reel Olmayan Finansman Maliyeti flag
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, company_code, thp_account_code, default_cost_center_id)
);

CREATE INDEX idx_usali_thp_schedule ON fin_usali_thp_chart_mapping (tenant_id, usali_schedule_code, usali_line_code);

-- 2. AUTOMATED MONTH-END CLOSING & 7/A COST REFLECTION RUNS (AY SONU YANSITMA VE KAPANIŞ)
CREATE TABLE fin_month_end_reflection_runs (
    reflection_run_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    fiscal_year             SMALLINT NOT NULL,
    fiscal_month            SMALLINT NOT NULL CHECK (fiscal_month BETWEEN 1 AND 12),
    run_status              VARCHAR(24) NOT NULL CHECK (run_status IN (
                                'PRECHECK_RUNNING', 'PRECHECK_FAILED', 'READY_TO_REFLECT',
                                'REFLECTED_POSTED', 'LOCKED_FOR_EDEFTER', 'REVERSED')),
    subledger_reconciled    BOOLEAN NOT NULL DEFAULT FALSE, -- 108/120/150/340 == GL Control check
    step_down_alloc_voucher UUID,                           -- Laundry/Bakery -> Outlets allocation JV
    deferred_rev_voucher    UUID,                           -- 380/480 -> 600 Accrual JV
    prepaid_exp_voucher     UUID,                           -- 180/280 -> 740/760/770 Amortization JV
    depreciation_voucher    UUID,                           -- VUK 315 Depreciation 740/770 vs 257 JV
    fx_reval_voucher        UUID,                           -- TCMB Kur Farkı & Reeskont JV
    reflection_7a_voucher   UUID,                           -- 740->741->622, 760->761->631, 770->771->632 JV
    closing_7xx_voucher     UUID,                           -- 741 vs 740 zeroing JV
    closing_690_voucher     UUID,                           -- 6xx -> 690 Dönem Kârı/Zararı JV
    total_740_reflected_try NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_760_reflected_try NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_770_reflected_try NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_780_reflected_try NUMERIC(18,2) NOT NULL DEFAULT 0,
    usali_gop_try           NUMERIC(18,2) NOT NULL DEFAULT 0,
    usali_ebitda_try        NUMERIC(18,2) NOT NULL DEFAULT 0,
    diagnostics_json        JSONB NOT NULL DEFAULT '{}'::JSONB,
    executed_by             UUID NOT NULL,
    executed_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, company_code, fiscal_year, fiscal_month)
);

-- 3. GİB e-GİDER PUSULASI (ELECTRONIC EXPENSE COMPASS) ENGINE
CREATE TABLE fin_gib_egider_pusulasi (
    egider_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    gib_ettn                UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    gib_document_no         CHAR(16) NOT NULL UNIQUE, -- e.g., 'NGP2026000000412'
    issue_timestamp         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pusula_scenario         VARCHAR(32) NOT NULL CHECK (pusula_scenario IN (
                                'POST_CHECKOUT_REFUND', 'TIMESHARE_RENTAL_POOL_PAYOUT',
                                'DEVREMULK_RESCISSION_BUYBACK', 'GUEST_DAMAGE_COMPENSATION',
                                'SECOND_HAND_GOODS_PURCHASE')),
    consumer_tckn_or_pass   VARCHAR(20) NOT NULL,
    consumer_full_name      VARCHAR(160) NOT NULL,
    consumer_country_code   CHAR(2) NOT NULL DEFAULT 'TR',
    consumer_phone          VARCHAR(24) NOT NULL,
    consumer_iban           VARCHAR(34),
    ref_original_ettn       UUID,                     -- Required for e-Arşiv/e-Fatura refunds
    ref_original_doc_no     VARCHAR(32),
    ref_folio_or_contract   UUID,                     -- Links to PMS Guest Folio or Devremülk Contract
    gross_amount_try        NUMERIC(18,2) NOT NULL,
    stopaj_rate_pct         NUMERIC(5,2) NOT NULL DEFAULT 0.00, -- e.g., 20.00 for GVK 94/5 Rental Pool
    stopaj_tax_code         VARCHAR(16),              -- e.g., '041' (Gayrimenkul Sermaye İradı)
    stopaj_amount_try       NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    vat_reversed_rate_pct   NUMERIC(5,2) NOT NULL DEFAULT 0.00, -- 10.00 or 20.00 on consumer refunds
    vat_reversed_try        NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    accomm_tax_reversed_try NUMERIC(18,2) NOT NULL DEFAULT 0.00, -- 0059 Konaklama Vergisi (2%) reversal
    net_payable_to_consumer NUMERIC(18,2) NOT NULL,
    sms_otp_verification_id UUID,                     -- Cryptographic proof of consumer acceptance
    sms_otp_signed_at       TIMESTAMPTZ,
    gib_status              VARCHAR(24) NOT NULL CHECK (gib_status IN (
                                'DRAFT', 'AWAITING_CONSUMER_OTP', 'SIGNED_QUEUED',
                                'GIB_ACCEPTED', 'GIB_REJECTED', 'CANCELLED')),
    gl_voucher_id           UUID,
    ubl_xml_hash_sha256     CHAR(64),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. MONTHLY e-DEFTER (YEVMİYE & KEBİR) SCHEMATRON PRE-FLIGHT & BERAT ARCHIVE
CREATE TABLE fin_edefter_berat_archives (
    edefter_archive_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    fiscal_year             SMALLINT NOT NULL,
    fiscal_month            SMALLINT NOT NULL CHECK (fiscal_month BETWEEN 1 AND 12),
    part_number             SMALLINT NOT NULL DEFAULT 1, -- 200MB chunk index (Parça Numarası)
    start_yevmiye_no        BIGINT NOT NULL,
    end_yevmiye_no          BIGINT NOT NULL,
    total_debit_try         NUMERIC(20,2) NOT NULL,
    total_credit_try        NUMERIC(20,2) NOT NULL,
    schematron_precheck_ok  BOOLEAN NOT NULL DEFAULT FALSE,
    schematron_violations   JSONB NOT NULL DEFAULT '[]'::JSONB, -- VUK 219 / belgeTuru / odemeYontemi errors
    hsm_signed_at           TIMESTAMPTZ,
    yevmiye_xml_s3_uri      TEXT,
    kebir_xml_s3_uri        TEXT,
    gib_yevmiye_berat_uuid  UUID,
    gib_kebir_berat_uuid    UUID,
    gib_submission_status   VARCHAR(24) NOT NULL CHECK (gib_submission_status IN (
                                'PREFLIGHT_VALIDATING', 'PREFLIGHT_ERROR', 'HSM_SIGNED',
                                'UPLOADED_TO_GIB', 'GIB_BERAT_APPROVED', 'SECONDARY_ARCHIVED')),
    gib_approved_at         TIMESTAMPTZ,
    secondary_storage_ack   VARCHAR(128), -- GİB İkincil Saklama cryptographic receipt
    statutory_deadline_date DATE NOT NULL,
    UNIQUE (tenant_id, company_code, fiscal_year, fiscal_month, part_number)
);

-- 5. TURKISH INFLATION ACCOUNTING (VUK MÜKERRER 298-Ç & TMS 29) ADJUSTMENT LEDGER
CREATE TABLE fin_inflation_accounting_adjustments (
    inflation_adj_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    accounting_standard     VARCHAR(16) NOT NULL CHECK (accounting_standard IN ('VUK_298C_YI_UFE', 'TMS_29_TUFE')),
    valuation_period_end    DATE NOT NULL,            -- e.g., '2026-03-31', '2026-12-31'
    thp_source_account      VARCHAR(24) NOT NULL,     -- e.g., '252.01', '253.02', '150.01', '340.01', '500.01'
    thp_inflation_subacct   VARCHAR(24) NOT NULL,     -- e.g., '252.99', '340.99', '502.01'
    source_subledger_id     UUID,                     -- Asset ID (252), Timeshare Contract ID (340), or Inventory Group
    orig_acquisition_date   DATE NOT NULL,            -- Esas Alınacak Tarih (Purchase, Registration, or Collection Date)
    historical_cost_try     NUMERIC(18,2) NOT NULL,
    rofm_deducted_try       NUMERIC(18,2) NOT NULL DEFAULT 0.00, -- Reel Olmayan Finansman Maliyeti
    prior_adjusted_base_try NUMERIC(18,2) NOT NULL,   -- Düzeltmeye Esas Tutar
    index_at_origin         NUMERIC(12,5) NOT NULL,   -- Yİ-ÜFE at acquisition/previous close
    index_at_period_end     NUMERIC(12,5) NOT NULL,   -- Yİ-ÜFE at valuation_period_end
    adjustment_coefficient  NUMERIC(12,5) NOT NULL,   -- K = index_end / index_origin (5 decimal places per VUK 555)
    calc_method             VARCHAR(24) NOT NULL CHECK (calc_method IN (
                                'REAL_DATE_COEFFICIENT', 'MOVING_AVG_INVENTORY', 'EQUITY_REGISTRATION')),
    adjusted_value_try      NUMERIC(18,2) NOT NULL,   -- Prior Base * K
    current_period_diff_try NUMERIC(18,2) NOT NULL,   -- Posted to 698 Enflasyon Düzeltme Hesabı
    offset_698_direction    CHAR(6) NOT NULL CHECK (offset_698_direction IN ('DEBIT', 'CREDIT')),
    gl_voucher_id           UUID,
    reversed_on_tapu_id     UUID,                     -- Populated when 340.99 closes to 648/649 upon Deed delivery
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inflation_acct_period ON fin_inflation_accounting_adjustments (tenant_id, company_code, valuation_period_end, thp_source_account);

-- 6. DRIVER-BASED ROLLING 18-MONTH HOSPITALITY BUDGET & ZERO-BASED FORECAST
CREATE TABLE fin_driver_based_budgets (
    budget_line_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    forecast_version_code   VARCHAR(32) NOT NULL,     -- e.g., '2027_ZBB_V1', 'ROLLING_18M_2026_11'
    target_year_month       CHAR(7) NOT NULL,         -- e.g., '2026-12'
    cost_center_id          VARCHAR(32) NOT NULL,
    usali_schedule_code     VARCHAR(16) NOT NULL,
    usali_line_code         VARCHAR(32) NOT NULL,
    thp_account_code        VARCHAR(24) NOT NULL,
    driver_code             VARCHAR(32) NOT NULL,     -- 'OCC_ROOM_NIGHTS', 'FNB_COVERS', 'SPA_TREATMENTS', 'BOLU_HDD'
    driver_forecast_volume  NUMERIC(14,2) NOT NULL,   -- e.g., 28,400 Occupied Room Nights
    physical_std_per_unit   NUMERIC(12,4) NOT NULL,   -- e.g., 4.2000 kg laundry / RN or 0.5500 Labor Hours / RN
    unit_price_try          NUMERIC(14,4) NOT NULL,   -- Base price per physical unit
    macro_escalation_factor NUMERIC(8,5) NOT NULL DEFAULT 1.00000, -- Wage/CPI/Energy tariff index multiplier
    fixed_base_amount_try   NUMERIC(18,2) NOT NULL DEFAULT 0.00,   -- Fixed component independent of occupancy
    calculated_budget_try   NUMERIC(18,2) GENERATED ALWAYS AS (
                                ROUND(fixed_base_amount_try + (driver_forecast_volume * physical_std_per_unit * unit_price_try * macro_escalation_factor), 2)
                            ) STORED,
    actual_posted_try       NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    flex_budget_try         NUMERIC(18,2) NOT NULL DEFAULT 0.00,   -- Recalculated at month-end using ACTUAL driver volume
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, company_code, forecast_version_code, target_year_month, cost_center_id, usali_line_code, thp_account_code)
);

-- 7. TURKISH MULTI-BANK CREDIT CARD POS VALOR & COMMISSION SETTLEMENT LEDGER (108 HAZIR DEĞERLER)
CREATE TABLE fin_pos_valor_settlements (
    pos_settlement_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    bank_code               VARCHAR(16) NOT NULL,     -- 'GARANTI', 'ISBANK', 'YAPIKREDI', 'ZIRAAT', 'AKBANK'
    terminal_or_vpos_id     VARCHAR(32) NOT NULL,
    thp_108_subaccount      VARCHAR(24) NOT NULL,     -- e.g., '108.01.001'
    thp_102_bank_account    VARCHAR(24) NOT NULL,     -- e.g., '102.01.001'
    transaction_Timestamp   TIMESTAMPTZ NOT NULL,
    installment_index       SMALLINT NOT NULL DEFAULT 1,
    total_installments      SMALLINT NOT NULL DEFAULT 1,
    gross_installment_try   NUMERIC(18,2) NOT NULL,
    contract_valor_days     SMALLINT NOT NULL DEFAULT 1, -- e.g., 1 day (ertesi gün komisyonlu) or 28 days (bloke valör)
    expected_maturity_date  DATE NOT NULL,
    commission_rate_pct     NUMERIC(6,4) NOT NULL DEFAULT 0.0000,
    bsmv_included_comm_try  NUMERIC(18,2) NOT NULL DEFAULT 0.00, -- Recorded to 770.05.401 (USALI SCH05.EXP.CCR)
    early_settlement_fee    NUMERIC(18,2) NOT NULL DEFAULT 0.00, -- Recorded to 780.01 if discounted before valör
    net_settled_to_102_try  NUMERIC(18,2) NOT NULL,
    reconciliation_status   VARCHAR(24) NOT NULL CHECK (reconciliation_status IN (
                                'PENDING_VALOR', 'MATCHED_SETTLED', 'CHARGEBACK_HOLD', 'DISCREPANCY')),
    gl_settlement_voucher   UUID
);

-- 8. TIMESHARE PROMISSORY NOTES (121 ALACAK SENETLERİ) & VUK/TFRS REESKONT LEDGER
CREATE TABLE fin_timeshare_senet_portfolio (
    senet_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    company_code            VARCHAR(16) NOT NULL,
    senet_serial_no         VARCHAR(32) NOT NULL UNIQUE,
    devremulk_contract_id   UUID NOT NULL,
    debtor_tckn_or_vkn      VARCHAR(20) NOT NULL,
    debtor_full_name        VARCHAR(160) NOT NULL,
    issue_date              DATE NOT NULL,
    maturity_date           DATE NOT NULL,
    nominal_amount          NUMERIC(18,2) NOT NULL,
    currency_code           CHAR(3) NOT NULL DEFAULT 'TRY',
    portfolio_status        VARCHAR(24) NOT NULL CHECK (portfolio_status IN (
                                'IN_PORTFOLIO_121_01', 'AT_BANK_COLLECTION_121_02',
                                'AT_BANK_COLLATERAL_121_03', 'COLLECTED', 'PROTESTED_121_09',
                                'LEGAL_EXECUTION_128', 'CANCELLED_RESCISSION')),
    tcmb_reeskont_rate_pct  NUMERIC(6,2),             -- Central Bank (TCMB) Avans/Reeskont interest rate
    latest_reeskont_try     NUMERIC(18,2) NOT NULL DEFAULT 0.00, -- Posted to 122 Alacak Senetleri Reeskontu / 657
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

---

### 5.2 Retrospective Architectural Reasoning: Why This Dual-Ledger Architecture Eliminates the Turkish Hospitality FinOps Bottleneck

1. **Zero Reconciliation Drift Between USALI 12th Ed. and Turkish THP (`100–799`)**:
   In legacy setups (e.g., Opera + Logo Tiger or ElektraWeb + Excel), finance teams spend 8 to 12 days after month-end exporting `740/760/770` trial balances (`Mizan`) into spreadsheets to reconstruct USALI Departmental P&Ls for hotel owners and banks. By embedding `fin_usali_thp_chart_mapping` directly into the atomic journal posting pipeline—and coupling it with an automated 10-step `fin_month_end_reflection_runs` engine—Panoptesh produces **both** an auditable Turkish Statutory Trial Balance (`740->741->622`) and a real-time **USALI 12th Revised Edition Schedule 1–14 GOP/EBITDA Statement** by 06:00 AM every morning.
2. **Audit-Proof Consumer Refunds & Timeshare Payouts via Native `e-Gider Pusulası`**:
   Large thermal resorts and *Devremülk* operators face frequent tax audit penalties (`Vergi Ziyaı Cezası`) when refunding post-checkout guests or paying individual timeshare owners from the Rental Pool without a valid consumer-signed `e-Gider Pusulası`. By automating SMS OTP consumer verification, `0059 Konaklama Vergisi` (`2%`) reversal, and `GVK 94/5` (`20%`) Rental Pool withholding inside `fin_gib_egider_pusulasi`, Panoptesh turns a high-risk manual bottleneck into a 30-second self-service digital flow.
3. **First-Class Inflation Accounting (`VUK 298-Ç`) for Timeshare Deferred Advances (`340/440`)**:
   Generic ERPs treat `340 Alınan Sipariş Avansları` as purely monetary or fail to link the accumulated `340.99 Enflasyon Farkı` back to the specific *Devremülk* unit contract when the `Tapu` is delivered years later. `fin_inflation_accounting_adjustments` tracks the exact acquisition/collection `Yİ-ÜFE` index per contract (`source_subledger_id`) and cleanly reverses `340.99` upon deed transfer.
4. **Flex-Budgeting Variance Isolation (`Volume Variance` vs. `Efficiency/Price Variance`)**:
   Because `fin_driver_based_budgets` stores both `driver_forecast_volume` and `physical_std_per_unit`, Panoptesh automatically calculates a **Flex Budget (`flex_budget_try`)** at month-end using *actual* occupied rooms, covers, and Bolu heating degree-days—allowing the General Manager and CFO to immediately distinguish whether a utility or housekeeping overrun was caused by higher guest occupancy (`Volume Variance`), excessive linen/kWh usage per room (`Efficiency Variance`), or supplier inflation (`Rate Variance`).
