# Research 041: Multi-Phase Resort Construction CAPEX, Subcontractor Progress Billing (*Taşeron Hakediş*), GVK Art. 42 & `4/10` VAT Tevkifat, SGK *Asgari İşçilik* Gate & Unit Commissioning (`258 -> 252/255`)
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — Multi-Phase 450-Ha Town Development & Ongoing Resort CAPEX)  
**Benchmarked Competitors**: Oracle Primavera Unifier / Procore, SAP S/4HANA PS & RE-FX, Logo Tiger 3 + İnşaat/Hakediş, DİA / Mikro İnşaat Yönetimi

---

## 1. Executive Rationale: Why a Multi-Phase Thermal Town & Timeshare Developer Needs Native CAPEX & *Taşeron Hakediş* Control

Unlike a static city hotel built once 20 years ago, **Narven Termal Kasaba** is a living, multi-phase 450-hectare development continuously constructing new apartment blocks, lakeside forest villas, thermal wellness wings, and commercial streets—often financed alongside **TKHK Art. 51 Off-Plan Pre-Paid Timeshare Sales (*Ön Ödemeli Devre Tatil*)** and **E-TUYS Investment Incentive Certificates (*Yatırım Teşvik Belgesi*)**.

Running construction subcontractor payments (*Taşeron Hakedişleri*) on external spreadsheets disconnected from the core ERP creates 4 severe financial and legal exposures:
1. **Joint Liability for Subcontractor Unpaid SGK Premiums (*5510 Sayılı Kanun Madde 12 Alt İşveren Sorumluluğu*):** Under Turkish law, the resort owner is jointly and severally liable for a construction subcontractor's unpaid SGK premiums and employee severance unless the ERP enforces a hard **SGK *Borcu Yoktur* & *Asgari İşçilik (Minimum Labor Ratio)* Gate** before releasing monthly *Hakediş* and retention!
2. **Tax Withholding Errors (`4/10 KDV Tevkifatı` & `GVK Art. 42 %5 Yıllara Sari İnşaat Stopajı`):** When a construction contract spans across calendar years (`Yıllara Yaygın İnşaat ve Onarım İşi`), every progress payment must withhold **5% Income/Corporate Tax Stopaj**, and construction invoices require **4/10 VAT Reverse-Charge Withholding (*KDV2 Beyannamesi*)**.
3. **Owner-Supplied Material Leakage (*Malzeme Kesintisi / İhzarat*):** When Narven buys rebar, concrete, KNX controllers, or heat exchangers directly under its `0% VAT` *E-TUYS Yatırım Teşvik Belgesi* and issues them to a subcontractor, failing to deduct over-consumed materials from the subcontractor's *Hakediş* inflates CAPEX by 10%–18%.
4. **Ghost / Premature Unit Handover:** Handing over a newly built apartment block to Housekeeping and Timeshare Owners without a room-by-room **Digital Snag List (*Geçici Kabul Eksik/Kusur Tutanağı*)** and warranty registry floods Engineering with post-opening repairs.

---

## 2. Subcontractor Progress Billing (*Taşeron Hakediş & Yeşil Defter*) Engine

### 2.1 Quantity Survey (*Metraj Cetveli*), *Yeşil Defter* & Cumulative *Hakediş* Formula
For subcontractor contract $c$ in progress billing period $n$:
$$\text{GrossWork}_{c, n} = \sum_{i \in \text{BoQ}} Q_{\text{verified}, i, n} \times P_{\text{unit}, i} + \text{PriceEscalation}_{\text{FiyatFarkı}, n}$$
$$\text{CurrentPeriodGross}_{c, n} = \text{GrossWork}_{c, n} - \text{GrossWork}_{c, n-1}$$
From $\text{CurrentPeriodGross}_{c, n}$, Panoptes automatically computes and deducts:
1. **Advance Payment Amortization (*Avans Kesintisi*):** $\alpha_{\text{adv}} \times \text{CurrentPeriodGross}_{c, n}$ (until `advance_balance_try == 0.00`).
2. **Performance Cash Retention (*Nakit Teminat Kesintisi* — e.g., `5%` or `10%`):** Held in `GL 326 / 426 Alınan Depozito ve Teminatlar` until the **12-Month Defects Liability Period (*Kesin Kabul*)** expires.
3. **Owner-Supplied Material Over-Usage & Site Utilities (*Malzeme, Elektrik, Su, Yemek & Lojman Kesintisi*):** Deducts any Narven-supplied materials exceeding the BoQ wastage tolerance plus subcontractor worker meals at the staff cafeteria and site sub-meter kWh.
4. **Statutory Tax Withholdings:**
   * **GVK Art. 42 Multi-Year Construction Withholding (`5% Stopaj`):** Automatically triggered if `contract_end_date` is in a subsequent calendar year (`is_yillara_sari_insaat = TRUE`).
   * **GİB VAT Partial Withholding (`4/10 KDV Tevkifatı — Code 601`):** Splits the 20% VAT into `12% Paid to Subcontractor` and `8% Declared on Narven's KDV2 Return`.

### 2.2 Mandatory SGK *Borcu Yoktur* & Minimum Labor Ratio (*Asgari İşçilik*) Gate
* **Monthly *Hakediş* Release Gate:** Accounting cannot wire the net *Hakediş* EFT unless the subcontractor's current-month **SGK *Hizmet Listesi*** (matching the workers who tapped into the construction site turnstile `OPS-13`) and a valid **SGK *Borcu Yoktur* Certificate** (`dated within 15 days`) are uploaded.
* **Final Retention Release Gate (*Kesin Kabul & Teminat İadesi*):** Hard-blocked until the subcontractor provides the official **SGK *İlişiksizlik Belgesi* (Clearance Certificate)** proving they satisfied the statutory minimum labor ratio (*Asgari İşçilik Oranı*, e.g., `6.75%–13.5%` of contract value).

---

## 3. Unit Snagging (*Geçici Kabul Punch List*), Warranty Vault & Capitalization (`258 -> 252/255`)

### 3.1 120-Point Digital Apartment Handover & Snag List (*Geçici Kabul*)
Before a newly constructed apartment or villa transitions from `CONSTRUCTION_SITE` to `PMS_SELLABLE_INVENTORY`:
1. **3-Department Digital Walk-Through:** Engineering (`MEP, KNX, M-Bus sub-meters, window seals`), Housekeeping (`deep clean, furniture, 68-item Daire Demirbaş manifest`), and Timeshare Quality inspect the unit on tablets.
2. **Pin-on-Floorplan Snagging:** Any defect (e.g., *scratched parquet in bedroom, leaking balcony drain, uncalibrated thermostat*) is pinned on the apartment's 2D vector floorplan with photo proof and routed directly to the responsible subcontractor's mobile portal with a **7-day rectification timer** (locking the subcontractor's *Geçici Kabul* sign-off until fixed!).

### 3.2 Automatic Fixed-Asset Capitalization (`GL 258 -> GL 252 / 253 / 255`) & Warranty Tracker
* Upon signed *Geçici Kabul*, Panoptes automatically generates the capitalization voucher transferring accumulated construction costs from **`258 Yapılmakta Olan Yatırımlar`** into:
  * **`252 Binalar`** (Building shell & civil works, `50-year / 2%` VUK depreciation),
  * **`253 Tesis, Makine ve Cihazlar`** (Geothermal heat exchangers, elevators, generators, `10-year / 10%` VUK depreciation),
  * **`255 Demirbaşlar`** (Apartment appliances, TVs, beds, furniture with serialized QR tags and **Vendor Warranty Expiry Dates** — so if a newly installed fridge or boiler fails within 24 months, `OPS-08` flags **`UNDER_VENDOR_WARRANTY — DO NOT BUY SPARE PART, CALL VENDOR SERVICE`**!).

---

## 4. Production PostgreSQL 17 DDL for Subcontractor *Hakediş*, Snag Lists & Fixed-Asset Warranties

```sql
-- 1. Construction Subcontractor Contracts & Monthly Progress Billing (Taşeron Hakediş)
CREATE TABLE capex_subcontractor_hakedis (
    hakedis_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL,
    subcontractor_vkn VARCHAR(11) NOT NULL,
    hakedis_no INTEGER NOT NULL,
    period_end_date DATE NOT NULL,
    is_yillara_sari_insaat BOOLEAN NOT NULL DEFAULT FALSE,
    cumulative_gross_work_try NUMERIC(16,2) NOT NULL,
    previous_cumulative_gross_try NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    current_period_gross_try NUMERIC(16,2) NOT NULL,
    advance_deduction_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cash_retention_teminat_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    material_and_utility_deduction_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    gvk42_stopaj_5pct_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    vat_total_20pct_try NUMERIC(14,2) NOT NULL,
    vat_tevkifat_4_10_try NUMERIC(14,2) NOT NULL, -- Declared on KDV2
    net_payable_to_subcontractor_try NUMERIC(16,2) NOT NULL,
    sgk_borcu_yoktur_verified BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT_METRAJ' CHECK (status IN ('DRAFT_METRAJ', 'ENGINEER_APPROVED', 'L3_FINANCE_APPROVED', 'PAID_EFT')),
    CONSTRAINT chk_hakedis_sgk_gate CHECK (status != 'PAID_EFT' OR sgk_borcu_yoktur_verified = TRUE)
);

-- 2. New Unit Handover Snag List (Geçici Kabul Punch List) & Fixed Asset Warranty Registry
CREATE TABLE capex_unit_handover_snags (
    snag_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    physical_unit_id UUID NOT NULL,
    subcontractor_contract_id UUID NOT NULL,
    room_zone VARCHAR(32) NOT NULL,
    defect_description TEXT NOT NULL,
    photo_evidence_uri TEXT NOT NULL,
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('BLOCKER_NO_CHECKIN', 'MAJOR', 'COSMETIC')),
    rectified_at TIMESTAMPTZ,
    verified_by_engineer_id UUID,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FIXED_PENDING_CHECK', 'VERIFIED_CLOSED'))
);
```
