# Research 035: *Kapalı Sokaklar* Commercial Town Leasing, Third-Party Concessionaire Wristband Clearinghouse, VUK Double-VAT Prevention & *Ciro Kirası* (Turnover Rent) Engine
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — *Kapalı Sokaklar* Indoor Town Streets & Concessionaire Ecosystem)  
**Benchmarked Competitors**: Yardi Voyager Retail / Mall Management, SAP RE-FX (Flexible Real Estate), Oracle Simphony Concessionaire Module, Disney Springs / Center Parcs Village Retail Clearing

---

## 1. Executive Rationale: Running a "Town Within a Resort" (*Kasaba Modeli*) Without VUK Tax Collisions

Unlike a conventional hotel with a single gift shop, **Narven Termal Kasaba** is architected as a self-contained town featuring **Kapalı Sokaklar (Heated Indoor Town Streets)** and outdoor village squares. Within this ecosystem operate two distinct classes of commercial third parties:
1. **Leased Retail Stores (*Kiracı Mağazalar*):** Hairdressers/Barbers (*Kuaför*), Bolu Chocolate & Turkish Delight Boutiques, Souvenir & Textile Shops, Optical/Dermocosmetic Corners, and Cafes operating under their own Tax ID (`VKN`).
2. **Activity & Service Concessionaires (*Hakediş / Gelir Paylaşımlı İşletmeler*):** Resort Photographers (*Fotoğraf & Drone Çekimi*), Kartalkaya Ski Equipment & Lesson Desk, VIP Airport Transfer Fleet, Hookah (*Nargile*) Concession, and Specialist Medical/Aesthetic Practitioners.

Guests expect a **100% cashless resort experience**—paying everywhere with a single tap of their **MIFARE DESFire EV3 wristband**. However, routing third-party merchant sales onto a hotel room folio creates a notorious **Turkish Tax Procedure Law (`VUK`) Double-VAT Trap** unless the PMS/ERP cleanly separates **Model A (Pass-Through Payment Clearing)** from **Model B (Principal Revenue-Share Hakediş)**.

---

## 2. Solving the Turkish VUK Double-VAT Trap: Dual Settlement Architecture

### 2.1 Model A — Independent Tenant VKN + Pass-Through Wristband Clearing (`Tahsilata Aracılık Modeli`)
Used for independent retail shops (*Butik, Kuaför, Hediyelik Eşya*) operating their own GİB-registered YN ÖKC fiscal devices:
1. **Point-of-Sale Tap:** Guest taps their Narven wristband for a `2,500 TRY` purchase at the *Kapalı Sokaklar* Boutique.
2. **Real-Time Credit Authorization:** The Boutique's Panoptesh-connected terminal verifies the guest's wristband PIN/spending limit in `<150ms`.
3. **Tenant Fiscal Receipt Generation:** The Boutique's own GMP-3 fiscal device prints the official tax receipt (`Fiş #0841`, `20% KDV`) under the **Boutique's own VKN**.
4. **Folio Pass-Through Posting (`Non-VAT Clearing Line`):**
   * On the guest's Narven Folio (`Window 2: Incidentals`), the `2,500 TRY` posts with transaction code **`TENANT_PASS_THROUGH_CLEARING` (`GL 329.90 Kiracı Emanet Tahsilatları`)**.
   * **Crucial VUK Rule:** When the guest checks out of Narven, Narven's *e-Arşiv / e-Fatura* invoices **only Narven's own accommodation/F&B/spa services**, while listing the `2,500 TRY` in the UBL-TR `PayableAmount / Tahsilata Aracılık Edilen Tutar` section (referencing Boutique VKN & Receipt `#0841`) so VAT is **never** double-counted!

### 2.2 Model B — Principal Revenue-Share / Concessionaire *Hakediş* (`Gelir Paylaşımı Modeli`)
Used for integrated resort services (e.g., Adventure Park Photography, Ski Lessons, External Aesthetics, Shisha):
1. **Point-of-Sale Tap:** Guest purchases a `1,800 TRY` family photo package via wristband.
2. **Narven Fiscal Invoice:** The charge posts as standard taxable revenue (`GL 600.45 Concession Revenue`, `20% KDV`) on the guest's Narven Folio and is invoiced by Narven at check-out.
3. **Month-End Concessionaire *Hakediş* Statement:** On the 1st of the following month, Panoptesh calculates the concessionaire's net share (`e.g., 65% of Net ex-VAT Revenue`), deducts any staff cafeteria meals, staff dormitory (*Lojman*) beds, and sub-metered utilities used by the concessionaire's team, and prompts the concessionaire to upload their matching GİB *e-Fatura* for release of payment.

---

## 3. *Ciro Kirası* (Turnover Rent) + Minimum Base Rent + Utility Sub-Meter Auto-Offset Engine

### 3.1 Hybrid Retail Lease Formula (*Sabit Kira vs Ciro Kirası*)
For every store in *Kapalı Sokaklar*, the monthly rent for period $m$ is evaluated via the Constant Panel / Lease AST formula:
$$\text{Rent}_{\text{Net}, m} = \max\left(\text{BaseRent}_{\text{Indexed}, m}, \; \sum_{b=1}^{B} \text{TierRate}_b \times \text{NetTurnover}_{b, m}\right) + \text{CAM}_{\text{CommonArea}, m} + \text{Utilities}_{\text{SubMeter}, m}$$
where:
* $\text{BaseRent}_{\text{Indexed}, m}$: Minimum guaranteed monthly rent indexed annually by the statutory **12-Month Average TÜFE cap (*TBK Art. 344*)**.
* $\text{NetTurnover}_{b, m}$: Verified total tenant sales (combining `Narven Wristband Clearing` + `Tenant Direct Cash/CC Z-Report uploads`).
* $\text{CAM}_{\text{CommonArea}, m}$: Common area heating, security, and *Kapalı Sokaklar* cleaning share (*Ortak Alan Gider Payı*).
* $\text{Utilities}_{\text{SubMeter}, m}$: Exact shop electricity (`kWh`), cold/hot water (`m³`), and geothermal heating (`MWh`) read automatically via Modbus/M-Bus on the last night of the month.

### 3.2 Automated 5th-of-Month Netting & Settlement (*Mahsup & Net Ödeme*)
Instead of chasing tenants for rent and utility bills, Panoptesh automatically nets the tenant's rent, CAM, and sub-meter utility e-Fatura against the **Wristband Clearing Funds (`GL 329.90`)** collected by Narven on the tenant's behalf:
$$\text{NetPayoutToTenant}_m = \text{WristbandCollections}_m - \text{WristbandClearingFee (e.g., 2.5\%)} - \text{TotalRentAndUtilitiesInvoice}_m$$
* Generates the automated **Mutual Offset Protocol (*Cari Hesap Mahsup Protokolü*)** and wires the net positive balance via bank EFT on the 5th business day of the month!

---

## 4. Production PostgreSQL 17 DDL for *Kapalı Sokaklar* Commercial Leasing & Clearing

```sql
-- 1. Kapalı Sokaklar Commercial Storefront Leases & Concession Contracts
CREATE TABLE fin_kapali_sokaklar_leases (
    lease_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_unit_code VARCHAR(24) UNIQUE NOT NULL, -- e.g., 'KS-SOKAK1-04'
    tenant_legal_name VARCHAR(160) NOT NULL,
    tenant_vkn VARCHAR(11) NOT NULL,
    operating_model VARCHAR(24) NOT NULL CHECK (operating_model IN ('MODEL_A_PASS_THROUGH_CLEARING', 'MODEL_B_REVENUE_SHARE_HAKEDIS')),
    area_sqm NUMERIC(8,2) NOT NULL,
    minimum_base_rent_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    turnover_rent_pct NUMERIC(5,2) NOT NULL,         -- e.g., 12.00% Ciro Kirası or 35.00% Narven Share
    wristband_clearing_fee_pct NUMERIC(5,2) NOT NULL DEFAULT 2.50,
    common_area_cam_per_sqm_try NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    elec_submeter_id VARCHAR(32),
    water_submeter_id VARCHAR(32),
    heat_submeter_id VARCHAR(32),
    contract_start_date DATE NOT NULL,
    contract_end_date DATE NOT NULL,
    tufe_indexation_month INTEGER NOT NULL CHECK (tufe_indexation_month BETWEEN 1 AND 12),
    status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'TERMINATED'))
);

-- 2. Monthly Tenant & Concessionaire Clearing & Net Settlement Statement
CREATE TABLE fin_tenant_monthly_settlements (
    settlement_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lease_id UUID NOT NULL REFERENCES fin_kapali_sokaklar_leases(lease_id),
    period_year_month CHAR(7) NOT NULL, -- '2026-11'
    wristband_gross_collections_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    external_zreport_sales_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    total_verified_turnover_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    calculated_base_rent_try NUMERIC(14,2) NOT NULL,
    calculated_turnover_rent_try NUMERIC(14,2) NOT NULL,
    effective_rent_charged_try NUMERIC(14,2) NOT NULL, -- GREATEST(base, turnover)
    cam_charge_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    submeter_utilities_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    staff_meals_lojman_deduction_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    wristband_clearing_fee_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    vat_on_narven_invoices_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    net_payable_to_tenant_try NUMERIC(14,2) NOT NULL,
    mahsup_protocol_signed BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'INVOICED', 'OFFSET_SETTLED', 'DISPUTED')),
    UNIQUE (lease_id, period_year_month)
);
```


---

## 5. 35-Capability Commercial Town Leasing & Resort Concessionaire Competitor Matrix

The matrix below benchmarks **Panoptesh *Kapalı Sokaklar* Commercial Town & Clearinghouse Engine** against four industry benchmarks: **Yardi Voyager Retail / Mall Management**, **SAP RE-FX (Flexible Real Estate Management)**, **Oracle Simphony Concessionaire Module**, and **ElektraWeb POS / Hotel Retail**.

| # | Capability / Architectural Feature | Yardi Voyager | SAP RE-FX | Oracle Simphony | ElektraWeb POS | **Panoptesh (`Kapalı Sokaklar`)** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **A.** | **VUK-Compliant Dual Wristband Clearinghouse Architecture** | | | | | |
| 1 | `<150ms` MIFARE DESFire EV3 Wristband Tap Authorization at Independent Tenant Shops | ❌ | ❌ | ✅ | Partial | **Native Edge NFC + Room Limit Check** |
| 2 | Model A (`Tahsilata Aracılık`): Posts to `GL 329.90` Emanet Liability without Double-VAT | ❌ | ❌ | ❌ | ❌ | **Native VUK Double-VAT Firewall** |
| 3 | Model A: Tenant's Own GMP-3 Fiscal Cash Register (*YN ÖKC*) Prints Receipt under Tenant VKN | ❌ | ❌ | Partial | ❌ | **Native GİB GMP-3 Terminal Bridge** |
| 4 | Model A: UBL-TR `PayableAmount` Pass-Through Line on Guest's Hotel Checkout *e-Fatura* | ❌ | ❌ | ❌ | ❌ | **Native UBL-TR 1.2 Extension** |
| 5 | Model B (`Hakediş / Gelir Paylaşımı`): Posts to `GL 600.45` Principal Revenue with Narven VAT | ❌ | ❌ | ✅ | ✅ | **Native Concessionaire Ledger** |
| 6 | Child/Teen Wristband Per-Category & Daily Spending Limit Enforcement at 3rd-Party Shops | ❌ | ❌ | Partial | Partial | **Native Family Hierarchy Rules** |
| 7 | Offline Edge Tolerance (Signed Cryptographic Counter on DESFire EV3 if Shop Wi-Fi Blips) | ❌ | ❌ | Partial | ❌ | **Native Offline Risk Floor (`max 500 TRY`)** |
| **B.** | **Retail Lease Management, *Ciro Kirası* & TBK Art. 344 Indexation** | | | | | |
| 8 | Hybrid Lease Engine: `GREATEST(Minimum Base Rent, Tiered Turnover Rent %)` | ✅ | ✅ | ❌ | ❌ | **Native Constant Panel AST Formula** |
| 9 | Multi-Tier Progressive *Ciro Kirası* Brackets (e.g., `10%` up to `500k TRY`, `14%` above) | ✅ | ✅ | ❌ | ❌ | **Native Progressive Bracket Solver** |
| 10 | Statutory Turkish **TBK Art. 344** 12-Month Average TÜFE Rent Escalation Cap | ❌ | Partial | ❌ | ❌ | **Native TÜİK API Auto-Indexation** |
| 11 | Seasonal Occupancy-Adjusted Minimum Base Rent (Low Season vs *Sömestr* / Summer Peak) | Partial | ✅ | ❌ | ❌ | **Native Resort Seasonality Curve** |
| 12 | Automated Common Area Maintenance (*Ortak Alan Gider Payı — CAM*) Allocation by $\text{m}^2$ | ✅ | ✅ | ❌ | ❌ | **Native Heated Street CAM Proration** |
| 13 | Marketing & Town Festival Contribution Fund Levy (`e.g., 1.5% of Monthly Turnover`) | ✅ | ✅ | ❌ | ❌ | **Native *Kasaba Etkinlik Fonu* Rule** |
| 14 | Bank Letter of Guarantee (*Kesin Teminat Mektubu*) Expiry & Coverage Ratio Watchdog | ✅ | ✅ | ❌ | ❌ | **Native `T - 45d` Treasury Alert** |
| 15 | Tenant Fit-Out (*Dekorasyon Muafiyet Süresi*) Rent-Free Grace Period & Penalty Clock | ✅ | ✅ | ❌ | ❌ | **Native Milestone Tracker** |
| **C.** | **Verified Turnover Auditing, Sub-Metering & Chargeback Reserve (`P3-01`)** | | | | | |
| 16 | Automatic Aggregation of Narven Wristband Sales + Tenant External Cash/CC Z-Reports | ❌ | ❌ | Partial | ❌ | **Native Unified Turnover Ledger** |
| 17 | Daily GİB YN ÖKC Z-Report XML / OCR Ingestion & Missing-Day Penalty Escalation | ❌ | ❌ | ❌ | ❌ | **Native Audit Reconciliation Gate** |
| 18 | Footfall / Shop-Door People Counter vs Reported Cash Sales Conversion Anomaly Detector | Partial | ❌ | ❌ | ❌ | **Native Under-Reporting Fraud Alert** |
| 19 | Automated Month-End Modbus/M-Bus Sub-Meter Reading (Electricity `kWh`, Water `m³`, Heat `MWh`) | Partial | Partial | ❌ | ❌ | **Native BMS-to-ERP Utility Billing** |
| 20 | Concessionaire Staff Cafeteria (*Personel Yemekhanesi*) Wristband Tap Deduction | ❌ | ❌ | ❌ | Partial | **Native Per-Meal Payroll/Hakediş Offset** |
| 21 | Concessionaire Staff Dormitory (*Lojman*) Bed & Laundry Monthly Deduction | ❌ | ❌ | ❌ | ❌ | **Native HR/Lojman Cross-Charge** |
| 22 | **`P3-01` Rolling 5% Chargeback & Folio Dispute Holdback Reserve (`30-Day Rolling Release`)** | ❌ | ❌ | ❌ | ❌ | **Native (`GL 329.95` Escrow Guard)** |
| 23 | Automated Split of Guest Refund / Defective Merchandise Return back to Tenant Clearing Account | ❌ | ❌ | Partial | ❌ | **Native Reverse-Clearing Workflow** |
| 24 | Automated 5th-of-Month Mutual Offset Protocol (*Cari Hesap Mahsup Protokolü*) Generation | Partial | ✅ | ❌ | ❌ | **Native 1-Click Legal PDF + e-Sign** |
| 25 | Automated Net Payout Release Gate (Requires Tenant's Matching GİB *e-Fatura* for Model B) | ❌ | ✅ | ❌ | ❌ | **Native 3-Way *Hakediş* Match Gate** |
| **D.** | **Operational Governance, Hygiene, Price Parity & Tenant Portal** | | | | | |
| 26 | Campus Price-Cap & Anti-Gouging Governance (Caps Water/Basic Item Prices across Shops) | ❌ | ❌ | ❌ | ❌ | **Native SKU Price-Ceiling Guard** |
| 27 | Tenant Staff Background Check, SGK Active Employment Verification & Gate Turnstile Pass | ❌ | ❌ | ❌ | ❌ | **Native Monthly SGK XML Gatekeeper** |
| 28 | Tenant F&B Shop Hygiene & HACCP Audit Score Linkage to Lease Compliance | ❌ | ❌ | ❌ | ❌ | **Native Quality Audit Ledger** |
| 29 | Mystery Shopper (*Gizli Müşteri*) Unannounced Fiscal Receipt Compliance Audit Log | ❌ | ❌ | ❌ | ❌ | **Native VUK Anti-Evasion Audit Tool** |
| 30 | Pop-Up Kiosk & Weekend Artisanal Stand Short-Term Daily Leasing (*Yöresel Pazar Standı*) | ✅ | Partial | ❌ | ❌ | **Native Micro-Stand Per-Day Billing** |
| 31 | Tenant Self-Service Portal (Live Wristband Clearing Balance, Utility Sub-Meters, Settlement PDF) | ✅ | ✅ | ❌ | ❌ | **Native Tenant Web/App Portal** |
| 32 | Multi-Currency Lease Support with TCMB Conversion Cap Compliance (**Presidential Decree 85**) | ❌ | ✅ | ❌ | ❌ | **Native TRY-Mandatory Legal Guard** |
| 33 | Late-Opening / Early-Closing Shop Shutter Sensor & Contractual Fine Automation | Partial | ❌ | ❌ | ❌ | **Native KNX Shutter Contact Monitor** |
| 34 | Shared Delivery Dock Slot Scheduling & *Kapalı Sokaklar* Electric Pallet-Jack Window | ❌ | ❌ | ❌ | ❌ | **Native (`06:00–09:00` Quiet Restock)** |
| 35 | IFRS 16 / TFRS 16 & TMS 40 Investment Property Valuation & Yield Analytics per $\text{m}^2$ | ✅ | ✅ | ❌ | ❌ | **Native Commercial Town BI Cube** |

---

## 6. Complete Worked End-of-Month *Ciro Kirası* + Sub-Meter + `P3-01` 5% Chargeback Reserve Netting Walkthrough

Below is the complete, penny-exact **30 November 2026** month-end settlement calculation and **Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı — THP*)** journal entry walkthrough for two representative commercial operators inside **Narven Termal Kasaba**:
1. **Case A (Model A — Independent Retail Tenant):** *"Bolu Çikolata & Yöresel Butik A.Ş."* (`Shop Unit: KS-SOKAK1-04`, $60\text{ m}^2$ storefront in *Kapalı Sokaklar*).
2. **Case B (Model B — Principal Revenue-Share Concessionaire):** *"Kartalkaya & Macera Park Fotoğrafçılık Ltd. Şti."* (`Concession Unit: CONC-PHOTO-01`, Adventure Park, Zipline & Pony Photo/Drone Studio).

---

### 6.1 Case A Walkthrough: Model A Retail Tenant (*Bolu Çikolata & Yöresel Butik A.Ş.*)

#### 1. Contractual Parameters (`fin_kapali_sokaklar_leases`)
* **Operating Model:** `MODEL_A_PASS_THROUGH_CLEARING` (*Tahsilata Aracılık* — Tenant prints its own fiscal receipt on its own GMP-3 YN ÖKC under VKN `1780492811`).
* **Store Area:** $60.00\text{ m}^2$.
* **Indexed Minimum Base Rent (*Asgari Sabit Kira*):** `65,000.00 TRY / month` (+ `20% KDV`).
* **Turnover Rent Rate (*Ciro Kirası Oranı*):** `12.00%` of Total Verified Net (ex-VAT) Monthly Turnover.
* **Common Area Maintenance (*CAM / Ortak Alan Gider Payı*):** `150.00 TRY / m²` = `9,000.00 TRY / month` (+ `20% KDV`).
* **Wristband Clearing Service Fee (*Bileklik Tahsilat Komisyonu*):** `2.50%` (+ `20% KDV`) on gross wristband collections.
* **`P3-01` Chargeback & Folio Dispute Rolling Reserve:** **`5.00%` of current month's gross wristband collections** held in `GL 329.95` for 30 days, while **releasing the prior month's (October 2026) cleared reserve** (`14,000.00 TRY`).

#### 2. November 2026 Sales, Sub-Meter & Reserve Calculation
1. **Gross Wristband Collections in November 2026 (`GL 329.90`):**
   * Guests tapped their Narven wristbands for **`330,000.00 TRY` gross** (incl. `10%` food/chocolate VAT = `300,000.00 TRY` net ex-VAT).
2. **External Direct Cash / Credit Card Sales (from verified daily YN ÖKC Z-Reports):**
   * Guests/visitors paid directly at the shop's POS for **`220,000.00 TRY` gross** (`200,000.00 TRY` net ex-VAT).
3. **Total Verified Net (ex-VAT) Store Turnover:**
   $$\text{NetTurnover}_{\text{Nov}} = 300,000.00 + 200,000.00 = \mathbf{500,000.00\text{ TRY}}$$
4. **Effective Rent Evaluation (`Sabit Kira vs Ciro Kirası`):**
   $$\text{TurnoverRent}_{12\%} = 500,000.00\text{ TRY} \times 0.12 = 60,000.00\text{ TRY}$$
   $$\text{EffectiveRent}_{\text{Nov}} = \max\left(\underbrace{65,000.00}_{\text{Base Rent}}, \; \underbrace{60,000.00}_{\text{12\% Ciro}}\right) = \mathbf{65,000.00\text{ TRY (ex-VAT)}}$$
   *(Note: During January Sömestr when net turnover hits `900,000 TRY`, the `12%` turnover rent equals `108,000 TRY`, automatically superseding the `65,000 TRY` base rent!)*
5. **Modbus/M-Bus Sub-Metered Utilities (`30 Nov 23:59` Automated Read):**
   * Electricity (`820 kWh @ 4.50 TRY`) = `3,690.00 TRY`
   * Geothermal Heating (`4.2 MWh @ 950.00 TRY`) = `3,990.00 TRY`
   * Cold/Hot Water (`16 m³ @ 51.25 TRY`) = `820.00 TRY`
   * **Total Sub-Metered Utilities (ex-VAT):** **`8,500.00 TRY`** (+ `20% KDV`).
6. **Wristband Clearing Service Fee (`2.50%` of `330,000.00 TRY`):**
   $$\text{ClearingFee}_{\text{Nov}} = 330,000.00 \times 0.025 = \mathbf{8,250.00\text{ TRY (ex-VAT)}}$$
7. **Total Narven Invoice to Tenant (`Rent + CAM + Utilities + Clearing Fee`):**
   * **Subtotal (ex-VAT):** $65,000.00 + 9,000.00 + 8,500.00 + 8,250.00 = \mathbf{90,750.00\text{ TRY}}$
   * **VAT (`20% KDV`):** $90,750.00 \times 0.20 = \mathbf{18,150.00\text{ TRY}}$
   * **Grand Total Invoiced by Narven (`GL 120.05`):** **`108,900.00 TRY (incl. VAT)`**
8. **`P3-01` 5% Chargeback Reserve Holdback & Prior-Month Release:**
   * **New November 5% Reserve Withheld:** $330,000.00 \times 0.05 = \mathbf{-16,500.00\text{ TRY}}$ (transferred from `329.90` to `329.95`).
   * **October 5% Reserve Released (0 disputes):** **`+14,000.00 TRY`** (released from `329.95` to payout).
9. **Final Net Bank EFT Payout to Tenant on 5 December 2026 (*Cari Mahsup Sonrası Net Ödeme*):**
   $$\text{NetPayout}_{\text{Case A}} = \underbrace{330,000.00}_{\text{Nov Wristband}} - \underbrace{108,900.00}_{\text{Narven Invoice (incl. VAT)}} - \underbrace{16,500.00}_{\text{Nov 5\% Holdback}} + \underbrace{14,000.00}_{\text{Oct Reserve Release}} = \mathbf{218,600.00\text{ TRY}}$$

#### 3. Case A — Turkish THP Accounting Journal Entries
```text
-- STEP A1 (Throughout Nov): Guest Taps Wristband at Boutique (330,000 TRY Total across Month)
-- Zero VAT recorded on Narven's books! Boutique already issued its own GMP-3 fiscal receipts.
108.01.002  Misafir Folyo Alacakları (Window 2: Incidentals)     330,000.00 TRY (Debit)
    329.90.004  Kiracı Emanet Tahsilatları: Bolu Çikolata Butik                330,000.00 TRY (Credit)

-- STEP A2 (30 Nov): Narven Issues Monthly Rent, CAM, Utility & Clearing Fee e-Fatura (#NAR2026000091820)
120.05.004  Alıcılar (Kiracı Cari): Bolu Çikolata Butik A.Ş.     108,900.00 TRY (Debit)
    600.08.001  Kapalı Sokaklar Mağaza Kira Gelirleri                           65,000.00 TRY (Credit)
    600.08.002  Ortak Alan (CAM) Katılım Gelirleri                               9,000.00 TRY (Credit)
    600.08.003  Alt Sayaç Elektrik/Su/Jeotermal Yansıtma Gelirleri               8,500.00 TRY (Credit)
    600.08.004  Bileklik Tahsilat Aracılık Komisyon Gelirleri (%2.5)             8,250.00 TRY (Credit)
    391.01.020  Hesaplanan KDV (%20)                                            18,150.00 TRY (Credit)

-- STEP A3 (05 Dec): Mutual Offset (Mahsup), P3-01 5% Reserve Roll & Net Bank EFT Payout
329.90.004  Kiracı Emanet Tahsilatları (Nov Gross Cleared)       330,000.00 TRY (Debit)
329.95.004  P3-01 Chargeback İhtiyat Karşılığı (Oct Release)      14,000.00 TRY (Debit)
    120.05.004  Alıcılar (Kiracı Cari Mahsubu — Kira/Enerji/Komisyon)          108,900.00 TRY (Credit)
    329.95.004  P3-01 Chargeback İhtiyat Karşılığı (Nov %5 Holdback)            16,500.00 TRY (Credit)
    102.01.001  Bankalar (Ziraat/İş Bankası EFT to Tenant IBAN)                218,600.00 TRY (Credit)
```

---

### 6.2 Case B Walkthrough: Model B Revenue-Share Concessionaire (*Macera Park Fotoğrafçılık Ltd. Şti.*)

#### 1. Contractual Parameters (`fin_kapali_sokaklar_leases`)
* **Operating Model:** `MODEL_B_REVENUE_SHARE_HAKEDIS` (Narven acts as commercial principal on the guest folio, invoices the guest with `20% KDV`, and pays the concessionaire a monthly *Hakediş* upon receipt of the concessionaire's *e-Fatura*).
* **Revenue-Share Split:** **`65.00%` to Concessionaire** / **`35.00%` retained by Narven** (calculated on Net ex-VAT revenue after deducting refunded/disputed packages).
* **Concessionaire Staff Deductions:**
  * 3 photographers consumed `90 staff meals` at *Personel Yemekhanesi* (`@ 80.00 TRY ex-VAT / meal` = `7,200.00 TRY`).
  * Photo kiosk electricity sub-meter = `1,800.00 TRY ex-VAT`.
* **`P3-01` 5% Chargeback & Quality Dispute Holdback Reserve:** `5.00%` of the concessionaire's gross *Hakediş* payable is held in `GL 329.96` for 30 days (with prior month's `6,900.00 TRY` reserve released).

#### 2. November 2026 *Hakediş*, Offset & Reserve Calculation
1. **Gross Guest Wristband Photo Sales (invoiced on Narven Guest Folios):**
   * **`240,000.00 TRY` gross** (incl. `20% KDV`) = **`200,000.00 TRY` net ex-VAT revenue** (`GL 600.45`) + `40,000.00 TRY` VAT (`GL 391.01`).
2. **Concessionaire's `65%` Base *Hakediş* (ex-VAT):**
   $$\text{Hakediş}_{\text{Net}} = 200,000.00\text{ TRY} \times 0.65 = \mathbf{130,000.00\text{ TRY (ex-VAT)}}$$
   * Concessionaire issues GİB *e-Fatura* `#MPF2026000000412` to Narven for `130,000.00 TRY` + `26,000.00 TRY (20% KDV)` = **`156,000.00 TRY` gross payable**.
3. **Narven Counter-Invoice for Staff Meals & Sub-Meter Electricity:**
   * **Subtotal (ex-VAT):** $7,200.00\text{ (Meals)} + 1,800.00\text{ (Electricity)} = \mathbf{9,000.00\text{ TRY}}$
   * **VAT (`20% KDV`):** `1,800.00 TRY` $\rightarrow$ **Total Counter-Invoice (`GL 120.06`):** **`10,800.00 TRY (incl. VAT)`**.
4. **`P3-01` 5% Chargeback Reserve Holdback & Prior-Month Release:**
   * **New November 5% Reserve Withheld:** $156,000.00 \times 0.05 = \mathbf{-7,800.00\text{ TRY}}$
   * **October 5% Reserve Released:** **`+6,900.00 TRY`**
5. **Final Net Bank EFT Payout to Concessionaire on 5 December 2026:**
   $$\text{NetPayout}_{\text{Case B}} = \underbrace{156,000.00}_{\text{Hakediş e-Fatura}} - \underbrace{10,800.00}_{\text{Meals & Power Offset}} - \underbrace{7,800.00}_{\text{Nov 5\% Holdback}} + \underbrace{6,900.00}_{\text{Oct Reserve Release}} = \mathbf{144,300.00\text{ TRY}}$$

#### 3. Case B — Turkish THP Accounting Journal Entries
```text
-- STEP B1 (Throughout Nov): Guest Folio Photo Sales Invoiced by Narven (240,000 TRY incl. 20% KDV)
108.01.002  Misafir Folyo Alacakları (Window 2: Incidentals)     240,000.00 TRY (Debit)
    600.45.010  İmtiyaz / Konsesyon Fotoğraf Gelirleri                         200,000.00 TRY (Credit)
    391.01.020  Hesaplanan KDV (%20)                                            40,000.00 TRY (Credit)

-- STEP B2 (02 Dec): Concessionaire Uploads Hakediş e-Fatura (65% of Net = 130,000 TRY + 20% KDV)
740.09.010  Hizmet Üretim: Konsesyon Fotoğraf Hakediş Gideri     130,000.00 TRY (Debit)
191.01.020  İndirilecek KDV (%20)                                 26,000.00 TRY (Debit)
    320.06.010  Satıcılar (Konsesyon Cari): Macera Park Fotoğrafçılık          156,000.00 TRY (Credit)

-- STEP B3 (02 Dec): Narven Issues Counter-Invoice for Staff Cafeteria Meals & Kiosk Electricity
120.06.010  Alıcılar: Macera Park Fotoğrafçılık (Yemek/Enerji)    10,800.00 TRY (Debit)
    602.04.001  Personel Yemekhanesi & Alt Sayaç Yansıtma Gelirleri              9,000.00 TRY (Credit)
    391.01.020  Hesaplanan KDV (%20)                                             1,800.00 TRY (Credit)

-- STEP B4 (05 Dec): Mutual Offset, P3-01 5% Reserve Roll & Net Bank EFT Payout
320.06.010  Satıcılar (Konsesyon Cari: Macera Park Fotoğrafçılık) 156,000.00 TRY (Debit)
329.96.010  P3-01 Konsesyon İhtiyat Karşılığı (Oct Release)         6,900.00 TRY (Debit)
    120.06.010  Alıcılar (Yemekhane & Elektrik Faturası Mahsubu)                10,800.00 TRY (Credit)
    329.96.010  P3-01 Konsesyon İhtiyat Karşılığı (Nov %5 Holdback)              7,800.00 TRY (Credit)
    102.01.001  Bankalar (Ziraat/İş Bankası EFT to Concessionaire IBAN)        144,300.00 TRY (Credit)
```

---

### 6.3 Summary Reconciliation Table (November 2026 *Kapalı Sokaklar* Clearinghouse)

| Metric / Accounting Line | Case A: Retail Boutique (`Model A`) | Case B: Photo Studio (`Model B`) | Combined Town Impact |
| :--- | :---: | :---: | :---: |
| **Gross Guest Wristband Taps** | `330,000.00 TRY` | `240,000.00 TRY` | **`570,000.00 TRY`** |
| **External Direct Z-Report Sales** | `220,000.00 TRY` | `0.00 TRY` | **`220,000.00 TRY`** |
| **Narven Net Retained Revenue (ex-VAT)** | `90,750.00 TRY` *(Rent+CAM+Util+2.5%)* | `79,000.00 TRY` *(35% Share+Meals+Power)* | **`169,750.00 TRY`** |
| **Double-VAT Collision Risk** | **`0.00 TRY` (Eliminated via `GL 329.90`)** | **`0.00 TRY` (Matched via *Hakediş* Input VAT)** | **100% VUK Compliant** |
| **Net `P3-01` 5% Reserve Change** | `-2,500.00 TRY` *(+14k / -16.5k)* | `-900.00 TRY` *(+6.9k / -7.8k)* | **`-3,400.00 TRY` Protected** |
| **Net Cash Wired on 5th of Month** | **`218,600.00 TRY`** | **`144,300.00 TRY`** | **`362,900.00 TRY`** |

```sql
-- 3. P3-01 Rolling 5% Chargeback & Folio Dispute Escrow Ledger
CREATE TABLE fin_tenant_chargeback_reserves (
    reserve_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    settlement_id UUID NOT NULL REFERENCES fin_tenant_monthly_settlements(settlement_id),
    lease_id UUID NOT NULL REFERENCES fin_kapali_sokaklar_leases(lease_id),
    holdback_month CHAR(7) NOT NULL,                 -- e.g., '2026-11'
    scheduled_release_month CHAR(7) NOT NULL,        -- e.g., '2026-12'
    gross_clearing_basis_try NUMERIC(14,2) NOT NULL,
    reserve_rate_pct NUMERIC(5,2) NOT NULL DEFAULT 5.00,
    withheld_amount_try NUMERIC(14,2) NOT NULL,
    disputed_chargebacks_deducted_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    net_released_amount_try NUMERIC(14,2),
    status VARCHAR(24) NOT NULL DEFAULT 'HELD_IN_ESCROW' CHECK (status IN ('HELD_IN_ESCROW', 'RELEASED_TO_PAYOUT', 'FORFEITED_TO_DISPUTES')),
    CONSTRAINT chk_reserve_five_pct CHECK (withheld_amount_try = ROUND(gross_clearing_basis_try * (reserve_rate_pct / 100.0), 2))
);
```


---

### 6.4 Worked Guest Merchandise Return, Folio Chargeback Dispute (`P3-01`) & UBL-TR Pass-Through XML

#### 1. Mid-Stay or Post-Checkout Guest Dispute / Defective Merchandise Return
What happens when a guest purchases a `4,400.00 TRY` leather handbag at the *Kapalı Sokaklar* Boutique via wristband on **28 November**, checks out on **29 November**, and files a defective-zipper / folio dispute on **03 December** (before the 5 December payout)?
1. **Before 5th-of-Month Settlement (`status = 'DRAFT'`):**
   * Front Office / Finance logs a `TENANT_DISPUTE_DEBIT_MEMO` (`4,400.00 TRY`) linked to the original wristband transaction and Boutique receipt `#0912`.
   * The Boutique accepts the return on its Tenant Portal and issues a GİB Return Expense Voucher (*Gider Pusulası / İade Faturası*).
   * `GL 329.90.004` is debited for `4,400.00 TRY`, immediately reducing the November gross clearing payout pool.
2. **After 5th-of-Month Settlement (Covered by `P3-01` 5% Escrow Holdback `GL 329.95`):**
   * If a bank credit-card chargeback (`Iyzico / Garanti BBVA POS Chargeback`) or post-checkout dispute arrives on **18 December** (after November's net cash has already been wired to the tenant on 5 December), Narven **never absorbs the loss**:
   * Panoptesh automatically deducts the `4,400.00 TRY` directly from the tenant's **`16,500.00 TRY` November 5% Holdback Reserve (`GL 329.95.004`)**, reducing the December reserve release from `16,500.00 TRY` to **`12,100.00 TRY`**!

```text
-- JOURNAL: Deducting a Post-Settlement Guest Chargeback (4,400 TRY) from P3-01 5% Reserve
329.95.004  P3-01 Chargeback İhtiyat Karşılığı: Bolu Butik        4,400.00 TRY (Debit)
    108.09.001  Banka POS Chargeback / Misafir İade Alacakları                   4,400.00 TRY (Credit)
```

#### 2. UBL-TR 1.2 *e-Fatura / e-Arşiv* XML Snippet for Model A Pass-Through (`Tahsilata Aracılık`)
To ensure GİB tax auditors and corporate accounting departments see a crystal-clear separation between **Narven's Taxable Revenue (`TaxExclusiveAmount + TaxAmount`)** and **Model A Tenant Wristband Collections (`PayableAmount` adjustment)** at guest checkout:

```xml
<!-- UBL-TR 1.2 LegalMonetaryTotal on Guest Checkout Invoice (#NAR2026000088412) -->
<cac:LegalMonetaryTotal>
    <!-- 1. Narven's Own Accommodation, Thermal Spa & F&B Net Amount (ex-VAT) -->
    <cbc:LineExtensionAmount currencyID="TRY">25000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">25000.00</cbc:TaxExclusiveAmount>
    <!-- 2. Narven's Own Invoice Total Including 10%/20% VAT (25,000 + 2,800 KDV) -->
    <cbc:TaxInclusiveAmount currencyID="TRY">27800.00</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="TRY">0.00</cbc:AllowanceTotalAmount>
    <!-- 3. Model A Pass-Through Tenant Wristband Collections (GL 329.90 = +2,500.00 TRY) -->
    <!--    Already taxed on Tenant's YN ÖKC Receipt #0841 (VKN: 1780492811) -->
    <cbc:ChargeTotalAmount currencyID="TRY">2500.00</cbc:ChargeTotalAmount>
    <!-- 4. Total Payable by Guest at Checkout (27,800.00 + 2,500.00 = 30,300.00 TRY) -->
    <cbc:PayableAmount currencyID="TRY">30300.00</cbc:PayableAmount>
</cac:LegalMonetaryTotal>

<cbc:Note>
    BİLGİ (VUK Tahsilata Aracılık): İşbu faturanın Ödenecek Tutar (30.300,00 TL) satırına,
    Kapalı Sokaklar kiracısı Bolu Çikolata Butik A.Ş. (VKN: 1780492811) tarafından düzenlenen
    04.11.2026 tarih ve #0841 sayılı YN ÖKC fişine istinaden misafir bilekliği ile tahsilata
    aracılık edilen 2.500,00 TL (KDV'si kiracı tarafından beyan edilmiş emanet tahsilat) dahildir.
</cbc:Note>
```

#### 3. Daily Tenant Z-Report Reconciliation & Footfall Conversion Anomaly SQL
To prevent a *Ciro Kirası* tenant from failing to ring up cash sales on their fiscal register (which would artificially depress Narven's `12%` turnover rent), Panoptesh cross-checks daily Z-Report uploads against optical overhead door-counter sensors (`people_in_count`):

```sql
-- 4. Daily Tenant Z-Report Audit & Footfall-to-Receipt Conversion Anomaly Detector
CREATE TABLE fin_tenant_daily_zreports (
    zreport_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lease_id UUID NOT NULL REFERENCES fin_kapali_sokaklar_leases(lease_id),
    business_date DATE NOT NULL,
    okc_terminal_serial VARCHAR(32) NOT NULL,
    z_report_no INTEGER NOT NULL,
    wristband_sales_gross_try NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    direct_cash_cc_gross_try NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_net_ex_vat_try NUMERIC(12,2) NOT NULL,
    total_receipt_count INTEGER NOT NULL,
    optical_door_footfall_count INTEGER NOT NULL DEFAULT 0,
    conversion_rate_pct NUMERIC(5,2) GENERATED ALWAYS AS (
        CASE WHEN optical_door_footfall_count > 0
             THEN ROUND((total_receipt_count::NUMERIC / optical_door_footfall_count) * 100.0, 2)
             ELSE 0.00 END
    ) STORED,
    audit_flag VARCHAR(32) NOT NULL DEFAULT 'OK' CHECK (
        audit_flag IN ('OK', 'MISSING_ZREPORT_PENALTY', 'LOW_CONVERSION_MYSTERY_SHOPPER_ALERT', 'WRISTBAND_MISMATCH')
    ),
    UNIQUE (lease_id, business_date, okc_terminal_serial)
);
```


#### 4. Automated *Cari Hesap Mahsup Protokolü* (Mutual Offset Protocol) State Machine
Before releasing the 5th-of-month bank EFT, every settlement record transitions through a 4-stage legal sign-off flow:
1. **`DRAFT_GENERATED` (`1st of Month, 06:00`):** Panoptesh aggregates all wristband clearing transactions (`GL 329.90`), daily YN ÖKC Z-Reports, Modbus/M-Bus utility sub-meter deltas, and staff cafeteria deductions, computing the `GREATEST(BaseRent, CiroKirasi)` rent and `5%` `P3-01` reserve holdback.
2. **`INVOICED_AND_SENT_TO_TENANT` (`2nd of Month`):**
   * For **Model A**, Narven issues its GİB *e-Fatura* (`Rent + CAM + Sub-Meter Utilities + 2.5% Clearing Fee`) and publishes the **Mutual Offset Protocol (*Cari Hesap Mahsup Protokolü*)** in the Tenant Portal.
   * For **Model B**, the Concessionaire uploads its matching *Hakediş e-Fatura*, which Panoptesh validates within $\pm 0.01\text{ TRY}$ (`ERR_CONCESSIONAIRE_EFATURA_MISMATCH`) while issuing Narven's counter-invoice for staff meals and utilities.
3. **`MAHSUP_SIGNED_AND_APPROVED` (`3rd–4th of Month`):** Tenant clicks `[Approve & Sign Offset Protocol with e-İmza / OTP]` on the Tenant Portal (or auto-approves after 48 hours per Lease Article 14.3 if undisputed).
4. **`OFFSET_SETTLED_EFT_DISPATCHED` (`5th Business Day`):** Panoptesh posts the final `120 / 320 / 329.90 / 329.95` offset journal entry and transmits the pain.001 ISO 20022 EFT payout instruction to the bank.

| Settlement Stage | Model A (`Tahsilata Aracılık`) Action | Model B (`Hakediş`) Action | System Gate / Blocking Error Code |
| :--- | :--- | :--- | :--- |
| **1. Data Cutoff (`EOM 23:59`)** | Freeze `GL 329.90` + Read Sub-Meters | Freeze `GL 600.45` + Staff Meal Taps | `ERR_MISSING_DAILY_ZREPORT_HOLD` |
| **2. Invoice Exchange (`Day 2`)** | Narven issues Rent/CAM/Util *e-Fatura* | Tenant uploads `65%` *Hakediş e-Fatura* | `ERR_EFATURA_AMOUNT_OR_VKN_MISMATCH` |
| **3. `P3-01` Reserve Roll (`Day 3`)** | Hold `5%` Nov (`329.95`); Release Oct | Hold `5%` Nov (`329.96`); Release Oct | `ERR_ACTIVE_FOLIO_DISPUTE_DEDUCTED` |
| **4. Net Bank EFT (`Day 5`)** | Wire `329.90 - 120.05 - 5% + Prior` | Wire `320.06 - 120.06 - 5% + Prior` | `ERR_MAHSUP_PROTOCOL_UNSIGNED` |
