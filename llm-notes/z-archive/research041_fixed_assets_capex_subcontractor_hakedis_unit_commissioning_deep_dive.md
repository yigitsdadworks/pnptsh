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
From $\text{CurrentPeriodGross}_{c, n}$, Panoptesh automatically computes and deducts:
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
* Upon signed *Geçici Kabul*, Panoptesh automatically generates the capitalization voucher transferring accumulated construction costs from **`258 Yapılmakta Olan Yatırımlar`** into:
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


---

## 5. Complete Worked Numerical Example of a Monthly Construction Subcontractor Progress Billing (*Taşeron Hakediş #4*)

To demonstrate how Panoptesh eliminates construction cost leakage, statutory tax withholding errors, and joint SGK liability (`5510 s. Kanun Art. 12`), consider **Progress Billing #4 (*4 No'lu Hakediş — Ekim 2026*)** for **Bolu Göknur Yapı İnşaat Taahhüt Ltd. Şti. (`VKN: 3890441209`)**, the reinforced-concrete & MEP subcontractor for **Narven Phase-3 Lakeside Residence Block C (24 Luxury Thermal Apartments)**:

### 5.1 Contract & Regulatory Parameters (`capex_subcontractor_contracts`)
* **Contract Scope:** *C-Blok Kaba Yapı, İnce İşler ve Mekanik Tesisat Yapım İşi* (`Contract Start: 2026-06-15`, `Scheduled Completion: 2027-04-30`).
* **Multi-Year Tax Status (*GVK Madde 42 Yıllara Sari İnşaat ve Onarım İşi*):** Because the contract starts in `2026` and finishes in `2027` (spanning across calendar years), **`is_yillara_sari_insaat = TRUE`**. Every progress payment and advance payment is subject to **5% Income/Corporate Tax Withholding (`GVK Madde 94/3 — %5 Stopaj`)** on the net progress base!
* **VAT Reverse-Charge Withholding (*KDV Genel Uygulama Tebliği I/C-2.1.3.2.1 — Yapım İşleri*):** Subject to **`4/10` VAT Partial Withholding (`KDV Tevkifat Kodu: 601`)** — out of the 20% VAT, `12%` (`6/10`) is paid to the subcontractor and `8%` (`4/10`) is withheld and remitted by Narven to GİB on the monthly **KDV-2 Declaration**.
* **Contract Financial Terms:**
  * **Total Contract Value:** `45,000,000.00 TRY` (Excl. VAT)
  * **Initial Mobilization Advance Paid (`GL 179 Verilen Avanslar`):** `6,750,000.00 TRY` (`15%` advance rate $\implies$ amortized at $\alpha_{\text{adv}} = \mathbf{15.00\%}$ of each period's gross work).
  * **Performance Cash Retention (*Nakit Teminat Kesintisi*):** **`10.00%`** of current period gross work, held in `GL 326 Alınan Depozito ve Teminatlar` until the 12-month *Kesin Kabul* & **SGK *İlişiksizlik Belgesi*** clearance.
  * **Stamp Tax on Progress Payment (*Damga Vergisi — 488 s. Kanun `P3-06`*):** Official *Hakediş* payment deduction at **`9.48‰` (`Binde 9.48 = 0.00948`)** on the gross progress base (when applicable by contract clause).

---

### 5.2 Step 1 — Quantity Survey (*Yeşil Defter / Metraj Cetveli*) & Cumulative Gross Work (`Hakediş #4`)

| BoQ Pos No (*Poz No*) | Work Item Description (*İş Kalemi Tanımı*) | Unit | Verified Cumul. Qty ($Q_{n}$) | Prior Cumul. Qty ($Q_{n-1}$) | Period #4 Qty ($\Delta Q_4$) | Unit Price (TRY) | Period #4 Gross Amount (TRY) |
| :--- | :--- | :---: | ---: | ---: | ---: | ---: | ---: |
| **`NV-01.104`** | *C30/37 Hazır Beton Dökümü ve İşçiliği* | $\text{m}^3$ | `3,400.00` | `2,600.00` | **`800.00`** | `1,150.00` | `920,000.00` |
| **`NV-01.208`** | *B420C Nervürlü Betonarme Demiri İşçiliği* | $\text{Ton}$ | `410.00` | `310.00` | **`100.00`** | `14,800.00` | `1,480,000.00` |
| **`NV-02.312`** | *Gazbeton Duvar & Akustik Taşyünü Bölme* | $\text{m}^2$ | `6,800.00` | `4,300.00` | **`2,500.00`** | `520.00` | `1,300,000.00` |
| **`NV-04.510`** | *Jeotermal Yerden Isıtma PEX-a Borulama* | $\text{m}^2$ | `3,200.00` | `1,200.00` | **`2,000.00`** | `475.00` | `950,000.00` |
| **`FF-2026.10`** | *TÜİK İnşaat Maliyet Endeksi Fiyat Farkı (Price Escalation)* | $\text{Lump}$ | — | — | `1.00` | `350,000.00` | `350,000.00` |
| **TOTAL** | **Current Period #4 Gross Work (*Bu Hakediş Brüt İmalat Tutarı*)** | | `18,400,000.00` | `13,400,000.00` | — | — | **`5,000,000.00`** |

---

### 5.3 Step 2 — Owner-Supplied Material Over-Usage (*İhzarat / Malzeme Kesintisi*) & Cafeteria Meal Chargeback (`P3-16`)

During October 2026, Narven issued E-TUYS rebar from its central construction yard (`WMS-04`) to *Göknur Yapı*, and *Göknur Yapı*'s 42 site workers ate lunch at the Narven Staff Cafeteria using their contractor RFID badges (`OPS-13`):

1. **Narven-Supplied Rebar Over-Wastage Penalty (*Demir Zayiat Aşımı Kesintisi*):**
   * Verified Rebar Installed in Period #4 (*Yeşil Defter*): `100.00 Tons`
   * Contractual Allowed Cutting Wastage Tolerance (*Sözleşme Zayiat Payı*): `3.00%` $\implies$ Maximum Authorized Issuance = **`103.00 Tons`**.
   * Actual Rebar Issued from Narven Yard (`WMS-04` Weighbridge Tickets): **`106.50 Tons`**.
   * **Unexcused Over-Consumption (*Aşılan Zayiat*):** $106.50 - 103.00 = \mathbf{3.50\text{ Tons}}$ at `28,000.00 TRY/Ton` = **`98,000.00 TRY`** (Net) + `20% KDV` (`19,600.00 TRY`) = **`117,600.00 TRY` Gross Chargeback Invoice**.
2. **Subcontractor Worker Cafeteria Meals & Site Electricity (`P3-16` Chargeback):**
   * **Cafeteria Turnstile Swipes (`OPS-13`):** `1,050 Meals` $\times$ `120.00 TRY/Meal` = **`126,000.00 TRY`** (Net) + `10% Food KDV` (`12,600.00 TRY`) = **`138,600.00 TRY` Gross**.
   * **Construction Crane & Site Sub-Meter Electricity (`iot_submeters`):** `6,500 kWh` $\times$ `4.00 TRY/kWh` = **`26,000.00 TRY`** (Net) + `20% Electricity KDV` (`5,200.00 TRY`) = **`31,200.00 TRY` Gross**.
   * **Total Counter-Invoiced Chargebacks (*Narven'in Taşerona Düzenlediği Yansıtma Faturaları Toplamı — KDV Dahil*):**
     $$\text{Chargeback}_{\text{total}} = 117,600.00 + 138,600.00 + 31,200.00 = \mathbf{287,400.00\text{ TRY}}$$
     *(Note: Under Turkish VUK, Narven issues an official e-Fatura to Göknur Yapı for `250,000.00 TRY Net + 37,400.00 TRY KDV = 287,400.00 TRY` and offsets it directly against Göknur Yapı's `GL 320` account in the Hakediş settlement sheet!)*

---

### 5.4 Step 3 — Complete *Hakediş #4* Cover Sheet (*Hakediş İcmal ve Kesinti Tablosu*)

| Line | *Hakediş* Calculation Line (*Hakediş İcmal Kalemi*) | Formula / Statutory Reference | Amount (TRY) |
| :---: | :--- | :--- | ---: |
| **A** | **Cumulative Gross Work Done (*Kümülatif Toplam İmalat*)** | `Yeşil Defter Cumulative` | `18,400,000.00` |
| **B** | **Less: Prior Cumulative Gross Work (*Önceki Hakedişler Toplamı — Hakediş #1..#3*)** | `Prior Approved Hakediş #3` | `(13,400,000.00)` |
| **C** | **Current Period #4 Gross Work (*Bu Hakediş Tutarı — KDV Hariç Matrah*)** | $A - B$ | **`5,000,000.00`** |
| **D** | **Less: 15% Advance Amortization (*Avans Mahsubu — GL 179*)** | $15.00\% \times 5,000,000.00$ | `(750,000.00)` |
| **E** | **Subject Base After Advance Amortization (*Avans Sonrası Net Hakediş*)** | $C - D$ | `4,250,000.00` |
| **F** | **Plus: Total Calculated VAT (`20% Hesaplanan KDV`)** | $20.00\% \times 5,000,000.00\text{ (on Line C)}$ | `1,000,000.00` |
| **G** | **Less: `4/10` VAT Partial Withholding (*4/10 KDV Tevkifatı — KDV2 Code 601*)** | $4/10 \times 1,000,000.00$ (`8% of Line C`) | `(400,000.00)` |
| **H** | **Net VAT Payable to Subcontractor (`6/10` = `12%` of Line C)** | $F - G$ | `600,000.00` |
| **I** | **Gross Invoice Payable Before Statutory & Contractual Deductions** | $E + H$ | `4,850,000.00` |
| **J** | **Less: `GVK Art. 42` Multi-Year Construction Withholding (`5% Stopaj`)** | $5.00\% \times 4,250,000.00$ *(on post-advance base, since 5% was already withheld when the initial advance was paid!)* | `(212,500.00)` |
| **K** | **Less: Contractual Stamp Tax Deduction (*Damga Vergisi `9.48‰` — `P3-06`*)** | $0.00948 \times 4,250,000.00$ | `(40,290.00)` |
| **L** | **Less: `10%` Performance Cash Retention (*Nakit Teminat Kesintisi — GL 326*)** | $10.00\% \times 5,000,000.00$ | `(500,000.00)` |
| **M** | **Less: Owner-Supplied Rebar Over-Usage + Cafeteria Meals + Electricity (`P3-16`)** | `Offset of Narven Chargeback e-Fatura (Gross)` | `(287,400.00)` |
| **N** | **NET BANK EFT PAYABLE TO SUBCONTRACTOR (*Taşerona Ödenecek Net Tutar*)** | $I - J - K - L - M$ | **`3,809,810.00`** |

---

### 5.5 Step 4 — Automated Turkish *Tekdüzen Hesap Planı (THP)* Double-Entry Accounting Journal (`FIN-01`)

When L3 Finance Director approves *Hakediş #4* (after verifying `sgk_borcu_yoktur_verified = TRUE` and matching the 42 workers on the subcontractor's *SGK Hizmet Listesi* against `OPS-13` turnstile logs), Panoptesh posts the balanced THP voucher (`Yevmiye Maddesi`):

| THP Account Code | Account Name (*Tekdüzen Hesap Planı*) | Debit (TRY) | Credit (TRY) | Statutory / Sub-Ledger Reference |
| :--- | :--- | ---: | ---: | :--- |
| **`258.03.001`** | *Yapılmakta Olan Yatırımlar — C Blok İnşaat Hakedişleri* | `5,000,000.00` | `0.00` | Hakediş #4 Gross Work (`Line C`) |
| **`191.01.020`** | *İndirilecek KDV (%20 — Tevkifatlı İnşaat Hakediş KDV)* | `1,000,000.00` | `0.00` | Full `20%` VAT (`600k` on e-Fatura + `400k` via KDV2) |
| **`179.01.004`** | *Taşeronlara Verilen Avanslar — Göknur Yapı (`15% Mahsup`)* | `0.00` | `750,000.00` | Amortizes advance balance (`Line D`) |
| **`360.02.601`** | *Ödenecek KDV2 — Sorumlu Sıfatıyla `4/10` Yapım İşleri Tevkifatı* | `0.00` | `400,000.00` | Declared on GİB **KDV-2 Return** (`Line G`) |
| **`360.01.042`** | *Ödenecek Gelir/Kurumlar Vergisi Stopajı — GVK Madde 42 (`%5`)* | `0.00` | `212,500.00` | Declared on **Muhtasar/MPH Return Code `031`** (`Line J`) |
| **`360.03.001`** | *Ödenecek Damga Vergisi — Hakediş Kesintisi (`9.48‰ P3-06`)* | `0.00` | `40,290.00` | Stamp Tax Register (`Line K`) |
| **`326.01.004`** | *Alınan Depozito ve Teminatlar — Göknur Yapı `%10` Nakit Teminat* | `0.00` | `500,000.00` | Locked until **SGK *İlişiksizlik Belgesi*** (`Line L`) |
| **`120.09.004`** | *Alıcılar (Yansıtma Cari Mahsubu) — Demir Zayiat, Yemek & Elektrik* | `0.00` | `287,400.00` | Offsets Narven Chargeback e-Fatura (`Line M`) |
| **`320.02.004`** | *Satıcılar / Taşeronlar — Bolu Göknur Yapı İnşaat Ltd. Şti.* | `0.00` | `3,809,810.00` | Net EFT Payable after SGK Gate (`Line N`) |
| **TOTAL** | **Balanced Double-Entry Voucher (`Borç == Alacak`)** | **`6,000,000.00`** | **`6,000,000.00`** | **Variance: `0.00 TRY`** |

---

## 6. Complete 120-Point New Apartment/Villa Handover Checklist (*Geçici Kabul Punch List*) across MEP, KNX/M-Bus, Acoustic/Thermal Insulation, and Housekeeping *Demirbaş*

Before any newly built apartment or villa in Narven Phase-3 can be capitalized (`GL 258 -> GL 252/253/255`), handed over to Timeshare Owners (`TS-08`), or opened to transient hotel bookings (`FO-01`), Engineering, IT/BMS, Quality, and Housekeeping must complete the **120-Point Digital Handover Inspection (*Geçici Kabul & Daire Teslim Tutanağı*)** on tablet (`OPS-09`). Any failure creates a pin-on-floorplan snag in `capex_unit_handover_snags` and blocks `PMS_SELLABLE` activation.

### 6.1 Domain A: Mechanical, Electrical, Plumbing & Thermal Water (`MEP — Items 001 to 030`)

| Item # | Inspection Point (*Kontrol Noktası*) | Target Engineering Acceptance Criterion |
| :--- | :--- | :--- |
| **`001–005`** | **Underfloor Heating Manifold (*Yerden Isıtma Kollektörü*)** | `001` 6-bar 24h hydrostatic pressure test pass; `002` Flow-meter (`Debimetre`) balanced per room loop; `003` Motorized 24V thermal actuator valves opening/closing; `004` Automatic air-vent bleeders dry; `005` Manifold cabinet labeled with loop map. |
| **`006–010`** | **Domestic Cold/Hot Water & Recirculation (`PPR-C`)** | `006` Cold water static pressure `3.5–4.5 bar` (PRV calibrated); `007` Hot water reaches $50^\circ\text{C}$ at tap within `< 8 seconds` (recirculation line active); `008` Anti-scald thermostatic mixing valve set to $\le 55^\circ\text{C}$; `009` Isolation ball valves accessible; `010` Pipe insulation intact. |
| **`011–015`** | **Private Thermal Bath (*Daire İçi Termal Küvet / Jakuzi*)** | `011` Dedicated geothermal mineral water feed line delivers $\ge 42^\circ\text{C}$ at inlet; `012` High-flow fill valve fills tub in `< 12 minutes`; `013` Rapid drain empties tub in `< 6 minutes` with zero backflow; `014` Non-corrosive AISI 316L stainless/brass fittings installed; `015` Bathroom mechanical exhaust fan achieves $\ge 8\text{ ACH}$ humidity extraction. |
| **`016–020`** | **Sanitary Drainage, Floor Drains & Waterproofing** | `016` 48-hour wet-area flood test (*Su Tutma Testi*) on bathroom & balcony passed with `0%` ceiling moisture below; `017` Floor drain (*Süzgeç*) slope $\ge 1.5\%$ toward drain (`marble ball roll test`); `018` Odor-blocking dry/wet siphon traps installed; `019` Concealed cistern (*Gömme Rezervuar*) zero trickle leak; `020` Kitchen grease/sink siphon leak-free. |
| **`021–025`** | **Electrical Distribution Board (*Daire Tali Panosu*)** | `021` `30mA` Residual Current Device (**Kaçak Akım Rölesi**) trips in `< 30ms` under calibrated tester; `022` Wet-zone & jacuzzi circuits on dedicated `10mA` RCD; `023` Thermal-imaging camera scan under full appliance load shows `< 45°C` on all breakers; `024` Grounding impedance $< 2\,\Omega$; `025` Single-line diagram laminated inside panel door. |
| **`026–030`** | **Fire Detection, Gas Safety & Emergency Lighting** | `026` Addressable optical smoke detectors in bedrooms/living room verified on main Fire Panel; `027` Heat detector in kitchen tested; `028` Fire sprinkler heads unobstructed (protective paint caps removed!); `029` Emergency exit luminaire stays lit $\ge 180\text{ min}$ on battery cut; `030` Balcony/fireplace CO detector tested. |

### 6.2 Domain B: Smart Building KNX Automation, M-Bus Sub-Meters, RFID Lock & Wi-Fi 6 (`BMS/IT — Items 031 to 060`)

| Item # | Inspection Point (*Kontrol Noktası*) | Target BMS / IT Acceptance Criterion |
| :--- | :--- | :--- |
| **`031–035`** | **M-Bus Utility Sub-Meters (*Kalorimetre, Su & Elektrik*)** | `031` Ultrasonic heating **Kalorimetre** (`MWh`) reporting live to `iot_submeters`; `032` Cold water M-Bus pulse/digital meter reporting; `033` Hot/Thermal water M-Bus meter reporting; `034` MID-certified kWh electricity sub-meter reporting; `035` Zero consumption drift during 1-hour all-valves-closed baseline test. |
| **`036–040`** | **KNX Room Controller & HVAC Setback Integration** | `036` Check-In/Check-Out MQTT payload transitions room between `ECO_SETBACK (16°C)` and `COMFORT (22°C)`; `037` Balcony/terrace magnetic reed contacts cut HVAC valve within `60 sec` of door opening; `038` Master "All-Off" bedside & entrance scene button works; `039` Dimmable DALI/KNX lighting scenes (`Relax / Bright / Night`) verified; `040` Curtain/blind relays calibrated. |
| **`041–045`** | **BLE/NFC Smart Door Lock & Energy Saver Slot** | `041` Door lock paired with PMS `room_id` and accepts guest NFC Wristband & Mobile Key BLE; `042` Master Housekeeping & Emergency Security override keys tested; `043` Door-ajar alarm fires after `120 sec`; `044` Lock battery level $\ge 95\%$; `045` Smart energy-saver slot distinguishes guest card vs. business card (`ISO 14443 UID check`). |
| **`046–050`** | **In-Wall Wi-Fi 6 Access Point & Law No. 5651 Captive Portal** | `046` PoE+ In-Wall Wi-Fi 6 AP online with `> -62 dBm` RSSI in every corner including balcony; `047` Throughput test $\ge 150\text{ Mbps}$ symmetrical; `048` Guest VLAN isolated from BMS/POS VLANs; `049` Captive portal authenticates against PMS Room + Surname and logs to **5651 RFC 3161** vault; `050` RJ45 IPTV & VoIP ports live. |
| **`051–055`** | **Hospitality Smart IPTV & Super-App Casting** | `051` Living room `55" 4K` & Bedroom `43" 4K` Hospitality TVs boot to personalized Narven Welcome screen; `052` Live folio view, *Aidat* summary & Spa booking widget functional on TV; `053` Isolated room-scoped Chromecast/AirPlay QR pairing works; `054` Auto-wipe of Netflix/YouTube credentials triggered on PMS Check-Out; `055` Volume hardware-capped at `75%` to prevent neighbor noise. |
| **`056–060`** | **Emergency SOS Pull-Cord (`Aile Banyosu / Engelsiz`) & Intercom** | `056` Bathroom red SOS pull-cord reaches `10 cm` from floor; `057` Pulling cord triggers instant audible/visual alert at *Revir* (`GX-04`) and Front Desk with exact `room_id`; `058` Wall reset button functions (cannot be silenced remotely without physical room visit!); `059` SIP IP telephone dials `0` Reception & `112/Revir`; `060` Doorbell "Do Not Disturb (`DND`)" LED interlocks chime. |

### 6.3 Domain C: Architectural Finishes, Acoustic & Thermal Envelope (`Civil/Arch — Items 061 to 090`)

| Item # | Inspection Point (*Kontrol Noktası*) | Target Architectural & Envelope Acceptance Criterion |
| :--- | :--- | :--- |
| **`061–065`** | **Thermal Envelope & Infrared Camera Inspection (*Termal Kamera*)** | `061` FLIR thermal imaging scan of exterior walls & window perimeters at $\Delta T \ge 15^\circ\text{C}$ shows zero cold bridges (*Isı Köprüsü*); `062` Triple-glazed Low-E argon window seals pass smoke/anemometer draft test; `063` Balcony door EPDM gaskets compress uniformly; `064` Roof/terrace XPS insulation verified; `065` Entrance door drop-down acoustic/draft seal active. |
| **`066–070`** | **Acoustic Isolation (*Binaların Gürültüye Karşı Korunması Yön.*)** | `066` Inter-apartment party wall airborne sound insulation $D_{nT,w} \ge \mathbf{52\text{ dB}}$ verified by pink-noise meter; `067` Floor impact sound pressure level $L'_{nT,w} \le \mathbf{50\text{ dB}}$; `068` Corridor fire-rated entrance door achieves $\ge 37\text{ dB}$ attenuation; `069` Wastewater vertical shafts wrapped in acoustic elastomeric foam (`< 28 dBA` flush noise); `070` HVAC manifold whisper-quiet (`< 25 dBA`). |
| **`071–075`** | **Flooring, Parquet, Ceramic Tiles & Grout** | `071` Zero hollow-sounding ceramic tiles under mallet tap test (*Tokmak Testi*); `072` Wet-area floor tiles certified **R11 Anti-Slip**; `073` Laminated/engineered oak parquet moisture content `7–9%`, zero squeaks or edge lippage (`> 0.5mm`); `074` Epoxy anti-fungal grout in thermal tub surround; `075` Skirting boards (*Süpürgelik*) silicone-sealed gap-free. |
| **`076–080`** | **Joinery, Lock-Off Connecting Doors & Cabinetry** | `076` **Lock-Off Double Connecting Door** (for `3+1 -> 2+1 + 1+0` split units) dual electronic strikes & acoustic perimeter seals verified (`>= 50 dB` when locked off); `077` Kitchen cabinets soft-close hinges aligned; `078` Cimstone/Quartz countertop stain & level check; `079` Wardrobe sliding doors & internal LED micro-switches working; `080` Window child safety locks (*Çocuk Emniyet Kilidi*) limited to `10 cm` opening. |
| **`081–085`** | **Balcony, Railing Safety, Fireplace & Exterior** | `081` Balcony tempered laminated glass/wrought-iron balustrade height $\ge 110\text{ cm}$ and passes horizontal load test; `082` Gap between vertical railing bars `< 10 cm` (child head entrapment prevention); `083` Chimney draft & spark arrestor tested on wood/gas fireplace; `084` Exterior frost-proof faucet & weatherproof IP65 socket working; `085` Paint/plaster checked under grazing raking light (`0` defects). |
| **`086–090`** | **Statutory Signage, Locks & Keying** | `086` Back-of-door photoluminescent **Emergency Evacuation Plan (*Acil Çıkış Planı*)** mounted at eye level; `087` Ministry Certified Rack Rate frame mounted; `088` Thermal tub medical safety & maximum `15-minute` bathing warning plaque mounted in TR/EN/DE/RU/AR; `089` Internal deadbolt & privacy latch working; `090` Rubber door-stops installed on all doors. |

### 6.4 Domain D: Housekeeping Deep-Clean, White Goods Warranties & 68-Item *Daire Demirbaş* Inventory (`HK — Items 091 to 120`)

| Item # | Inspection Point (*Kontrol Noktası*) | Target Housekeeping & *Demirbaş* Acceptance Criterion |
| :--- | :--- | :--- |
| **`091–095`** | **Major Kitchen White Goods & QR Warranty Registration (`GL 255`)** | `091` Built-in Refrigerator/Freezer cools to $+4^\circ\text{C} / -18^\circ\text{C}$, QR Asset Tag + 3-Year Warranty logged; `092` Dishwasher (`Bulaşık Makinesi`) completes 65°C cycle leak-free, QR logged; `093` 4-Zone Induction Hob (`Ocak`) & Child Lock tested; `094` Built-in Oven & Microwave tested; `095` Range hood (*Davlumbaz*) suction & carbon filter verified. |
| **`096–100`** | **Small Domestic Appliances & In-Room Safe** | `096` Washer-Dryer (`Çamaşır/Kurutma Makinesi` in 2+1/3+1 units) spin-tested & water inlet hose locked; `097` Auto-shutoff Kettle, Turkish Coffee Machine (*Türk Kahvesi Makinesi*) & Tea Maker tested; `098` Hairdryer (`1800W+`) & bathroom shaver socket tested; `099` Laptop-sized **Electronic Safe (*Kasa*)** bolted to wardrobe structure (`pull test > 200 kgf`) and master reset code verified; `100` Steam iron & ironing board placed. |
| **`101–105`** | **Beds, Mattresses, Sofa-Beds & Blackout Drapes** | `101` Orthopedic pocket-spring mattresses fitted with waterproof breathable protectors (*alez*); `102` Living room convertible Sofa-Bed (*Açılır Kanepe*) mechanism opens smoothly with zero metal pinch hazard; `103` `100% Blackout` curtains overlap center by $\ge 10\text{ cm}$ (`0 lux` light leak test); `104` Dining table & chairs stable (`6/8 seats` matching max occupancy); `105` Balcony rattan table & chairs placed. |
| **`106–110`** | **Complete 68-Piece Kitchen *Daire Demirbaş* Count (`TS-08` Standard)** | `106` Dinnerware set (`8x flat plates, 8x soup bowls, 8x dessert plates, 8x mugs, 6x Turkish tea glasses + saucers`) verified `100%` chip-free; `107` Cutlery set (`8x forks, knives, tablespoons, teaspoons + serving ladle/tongs`) counted; `108` Cookware set (`3x stainless steel pots + 2x non-stick pans + cezve + teapot`) Induction-compatible; `109` Glassware (`8x water glasses, 6x soft-drink glasses, pitcher`) counted; `110` Cutting board, colander, grater, corkscrew & knife block complete. |
| **`111–115`** | **RFID Textile, Linen & Thermal Bathrobe Par Placement (`HK-03`)** | `111` UHF RFID-chipped duvet covers, sheets & 2 pillowcases per bed scanned into room par; `112` Extra hypoallergenic microfiber + goose-down pillows & extra blankets sealed in wardrobe; `113` Color-coded **Bath Towels, Hand Towels & Pool/Thermal Towels** match occupant capacity; `114` Adult & Child **Waffle/Terry Thermal Bathrobes (*Bornoz*)** & non-slip slippers placed; `115` Prayer rug (*Seccade*), *Kıble* compass arrow & Quran placed in drawer. |
| **`116–120`** | **Post-Construction Deep Clean, ATP Swab & QR Digital Inventory Sign-Off** | `116` Post-construction fine cement/gypsum dust removed from inside all HVAC ducts, cabinets & window tracks (`HEPA vacuum pass`); `117` Bioluminescence **ATP Surface Hygiene Swab (`< 30 RLU`)** passed on toilet seat, thermal tub, and kitchen counter; `118` Indoor VOC / paint odor cleared (`< 0.3 ppm TVOC`); `119` Framed **QR Code Digital *Daire Demirbaş* Manifest** mounted inside kitchen pantry door; `120` **3-Signature Digital Seal (`Chief Engineer + Executive Housekeeper + Timeshare QA Director`)** recorded in `capex_unit_handover_snags`, unlocking `GL 258 -> 252/255` capitalization! |


---

### 6.5 Detailed Item-by-Item Telemetry & Pass/Fail Threshold Specification for the 120-Point *Geçici Kabul* Tablet App (`OPS-09`)

To ensure field engineers and housekeepers cannot "rubber-stamp" a newly built apartment without physical verification, the `OPS-09` tablet app enforces **mandatory sensor/photo/barcode evidence** for each of the 120 check items before unlocking unit capitalization:

| Check Group | Point Range | Mandatory Tablet Evidence Type | Automated System Gate in Panoptesh |
| :--- | :---: | :--- | :--- |
| **Underfloor Heating & Manifold** | `001–005` | Digital manometer photo (`>= 6.0 bar`) + Loop L/min log | Blocks MEP sign-off if pressure drop `> 0.1 bar` over 24h |
| **Domestic Cold/Hot/Recirculation** | `006–010` | PT1000 temperature probe reading (`>= 50°C` in `<8s`) | Verifies anti-scald valve caps outlet at `<= 55.0°C` |
| **Private Thermal Tub (*Termal Küvet*)** | `011–015` | Fill/drain stopwatch timer + AISI 316L stamp photo | Requires exhaust fan anemometer flow `>= 8 ACH` |
| **Wet-Area Flood & Drainage** | `016–020` | 48h flood test sign-off + lower ceiling moisture `< 12%` | Auto-creates `BLOCKER_NO_CHECKIN` snag if moisture `>= 12%` |
| **Electrical Panel & RCD Safety** | `021–025` | Fluke RCD trip time (`< 30ms` / `< 10ms`) + FLIR image | Rejects panel if any breaker exceeds `45.0°C` under load |
| **Fire Detection & CO Safety** | `026–030` | Main Fire Panel loop address ACK + battery cut test | Queries addressable fire panel BACnet/Modbus ACK |
| **M-Bus Utility Sub-Meters** | `031–035` | Live M-Bus telegram (`Kalorimetre + Cold/Hot + kWh`) | Automated SQL check on `iot_submeters.last_seen_at` |
| **KNX Room Controller & Setback** | `036–040` | Automated MQTT ping (`ECO <-> COMFORT` + Reed switch) | Automated BMS loop test executed from `OPS-09` |
| **BLE/NFC Smart Door Lock** | `041–045` | Test tap with Guest Wristband, HK Master & Security key | Verifies lock firmware, battery `>= 95%`, and ISO 14443 saver |
| **Wi-Fi 6 AP & 5651 Portal** | `046–050` | Built-in tablet Wi-Fi heatmap (`> -62 dBm`) + iPerf3 | Verifies RFC 3161 5651 test session log creation |
| **Hospitality IPTV & Casting** | `051–055` | QR Cast pairing test + PMS Check-Out credential wipe | Verifies TV volume cap (`<= 75%`) and folio API binding |
| **SOS Pull-Cord & SIP Intercom** | `056–060` | Physical pull of red SOS cord $\rightarrow$ *Revir* ACK | Requires live ACK from *Revir* (`GX-04`) nurse station |
| **Thermal Envelope (FLIR Scan)** | `061–065` | Uploaded FLIR radiometric `.jpg` of all 4 exterior walls | Flags any window/wall bridge with $\Delta T > 4.5^\circ\text{C}$ |
| **Acoustic Isolation ($D_{nT,w}$)** | `066–070` | Class-1 decibel meter log (`Party wall >= 52 dB`) | Ensures zero party-wall flanking transmission |
| **Ceramic, R11 Slip & Parquet** | `071–075` | Mallet tap grid map + wood hygrometer (`7%–9%`) | Routes hollow tile coordinates on 2D vector floorplan |
| **Lock-Off Door & Joinery** | `076–080` | Dual-strike lock-off test + window `10cm` child lock | Ensures `3+1` can sell cleanly as `2+1` + `1+0` |
| **Balcony Railing & Fireplace** | `081–085` | Caliper bar-gap check (`< 10cm`) + draft smoke test | Hard child-safety gate before family occupancy |
| **Evacuation Map & Rack Tariff** | `086–090` | Photo of mounted photoluminescent map & tariff frame | Satisfies `INSP-TUR-07` Ministry of Tourism check |
| **Major Kitchen White Goods** | `091–095` | Barcode/QR scan of serial numbers into `fin_fixed_assets` | Populates `warranty_expires_at` (`+24/+36 months`) |
| **Small Appliances & Safe** | `096–100` | Electronic safe bolt pull-test + master code reset | Binds serialized appliances to apartment QR manifest |
| **Mattresses, Sofa-Bed & Blackout** | `101–105` | Luxmeter reading at noon (`0 lux` with curtains drawn) | Verifies sofa-bed mechanism and waterproof *alez* |
| **68-Piece Kitchen *Demirbaş*** | `106–110` | Digital count checklist signed by HK Supervisor | Sets baseline par for `TS-08` checkout breakage audit |
| **UHF RFID Linen & Bathrobes** | `111–115` | Handheld UHF RFID wand sweep of entire apartment | Confirms exact sheet, towel, and bathrobe par in room |
| **ATP Hygiene Swab & 3-Way Seal** | `116–120` | Luminometer ATP reading (`< 30 RLU`) + 3 Digital Sigs | Triggers `fn_commission_and_capitalize_unit()` |

---

### 6.6 Worked Walkthrough: SGK Minimum Labor Ratio (*Asgari İşçilik Oranı*) Clearance Gate & Final Retention Release (*Kesin Kabul*)

Under **Social Insurance and General Health Insurance Law No. 5510 (Article 85 & Article 12)** and the **SGK Minimum Labor Ratios Communiqué (*Asgari İşçilik Oranları Tebliği*)**, Narven is legally prohibited from releasing the subcontractor's **10% Performance Cash Retention (`GL 326`)** or Performance Bond Letter (*Kesin Teminat Mektubu*) at project completion until the subcontractor delivers an official **SGK Clearance Certificate (*İlişiksizlik Belgesi*)**.

Panoptesh continuously calculates the subcontractor's live **SGK Minimum Labor Compliance Deficit (*Eksik İşçilik Matrahı*)** across every monthly *Hakediş* so there are zero surprises at *Kesin Kabul*:

#### Mathematical Formula for SGK *Asgari İşçilik* Verification (`capex_sgk_labor_audit`)

1. **Statutory Minimum Labor Ratio ($r_{\text{statutory}}$):**
   * For Class IV-A Reinforced Concrete & Resort Residential Construction (*Bina İnşaatı — Betonarme Karkas ve İnce İşler*), the statutory minimum labor ratio published by SGK is $r_{\text{statutory}} = \mathbf{9.00\%}$.
   * When audited via certified invoices without an external Sworn CPA (*YMM*) report, SGK applies a **`25%` statutory reduction (*%25 İndirimli Oran*)**:
     $$r_{\text{effective}} = 9.00\% \times (1 - 0.25) = \mathbf{6.75\%}$$

2. **Required Cumulative SGK Premium Base (*Bildirilmesi Gereken Asgari Sigorta Primine Esas Kazanç — SPEK*):**
   * On *Göknur Yapı*'s total completed contract value of $\text{TotalHakediş} = \mathbf{45,000,000.00\text{ TRY}}$ (Excl. VAT):
     $$\text{SPEK}_{\text{required}} = 45,000,000.00\text{ TRY} \times 0.0675 = \mathbf{3,037,500.00\text{ TRY}}$$

3. **Actual Reported SGK Payroll Base + Labor-Included Sub-Invoice Credits:**
   * Cumulative Gross Wages reported by *Göknur Yapı* on monthly *Muhtasar ve Prim Hizmet Beyannamesi (MPHB)* under Narven's Sub-Workplace Registration Number (*Alt İşveren Dosya No*):
     $$\text{SPEK}_{\text{reported}} = \mathbf{3,180,000.00\text{ TRY}}$$
   * **Compliance Check:**
     $$\text{SPEK}_{\text{reported}} \,(3,180,000.00\text{ TRY}) \ge \text{SPEK}_{\text{required}} \,(3,037,500.00\text{ TRY}) \implies \mathbf{\text{SURPLUS: }+142,500.00\text{ TRY (PASS)}}$$
   * *(If $\text{SPEK}_{\text{reported}} < \text{SPEK}_{\text{required}}$, Panoptesh automatically freezes `GL 326` retention equal to $\text{Deficit} \times 37.75\%$ Employer+Employee SGK Premium Rate + Late Penalties!)*

---

### 6.7 Automated Unit Commissioning & Fixed-Asset Capitalization Voucher (`GL 258 -> GL 252 / 253 / 255`)

Once all 24 apartments in **Lakeside Residence Block C** pass their 120-Point *Geçici Kabul* (`0` open `BLOCKER` or `MAJOR` snags), the Chief Financial Officer clicks **`[Aktifleştir — Capitalize Block C (`GL 258 -> 252/253/255`)]`** on `FIN-07`.

Panoptesh executes `fn_commission_and_capitalize_unit()`, splitting the accumulated `72,000,000.00 TRY` in `258 Yapılmakta Olan Yatırımlar` into VUK-compliant depreciable asset classes (`VUK Tebliğ No: 333 / 339 / 365 Amortisman Oranları`) and activating the 24 apartments in the PMS and Timeshare Deed Inventory:

| THP Account Code | Account Name (*Tekdüzen Hesap Planı*) | VUK Useful Life / Depr. Rate | Debit (TRY) | Credit (TRY) | Asset Register / PMS Side-Effect |
| :--- | :--- | :---: | ---: | ---: | :--- |
| **`252.01.003`** | *Binalar — C Blok Betonarme ve Mimari Yapı* | `50 Years` (`2.00% / yr`) | `54,000,000.00` | `0.00` | Creates Building Asset `#FA-BLD-C` (`2,250,000 TRY / apt`) |
| **`253.02.003`** | *Tesis, Makine ve Cihazlar — C Blok Jeotermal, KNX & Asansör* | `10 Years` (`10.00% / yr`) | `10,800,000.00` | `0.00` | Registers 24x Kalorimetre, KNX panels, Heat Exchanger & 2 Elevators |
| **`255.04.003`** | *Demirbaşlar — C Blok 24 Daire Mobilya, Beyaz Eşya & Tekstil* | `5 Years` (`20.00% / yr`) | `7,200,000.00` | `0.00` | Registers `24 x 68 = 1,632` QR-tagged appliances/furniture w/ Warranties |
| **`258.03.001`** | *Yapılmakta Olan Yatırımlar — C Blok İnşaat Hakedişleri* | *Cleared to `0.00`* | `0.00` | `58,800,000.00` | Closes civil/MEP construction-in-progress sub-account |
| **`258.03.014`** | *Yapılmakta Olan Yatırımlar — C Blok E-TUYS Makine & Mobilya* | *Cleared to `0.00`* | `0.00` | `13,200,000.00` | Preserves `disposal_lock_until` (`5-Year E-TUYS Lock`) on `253/255` cards! |
| **TOTAL** | **C-Block Commissioning & Capitalization Voucher** | | **`72,000,000.00`** | **`72,000,000.00`** | **24 Units Transitioned to `PMS_SELLABLE_INVENTORY`** |

```sql
-- 3. Automated Unit Commissioning, Warranty Activation & GL 258 -> 252/253/255 Capitalization Trigger
CREATE OR REPLACE FUNCTION fn_commission_and_capitalize_unit(
    p_physical_unit_id UUID,
    p_approved_by_cfo_id UUID
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_open_snags INTEGER;
    v_passed_checks INTEGER;
    v_voucher_id UUID := gen_random_uuid();
BEGIN
    -- 1. Enforce Zero Open Blocker/Major Snags Gate
    SELECT COUNT(*) INTO v_open_snags
    FROM capex_unit_handover_snags
    WHERE physical_unit_id = p_physical_unit_id
      AND severity IN ('BLOCKER_NO_CHECKIN', 'MAJOR')
      AND status != 'VERIFIED_CLOSED';

    IF v_open_snags > 0 THEN
        RAISE EXCEPTION 'ERR_COMMISSIONING_BLOCKED_BY_OPEN_SNAGS: Unit % has % unverified BLOCKER/MAJOR snags!',
            p_physical_unit_id, v_open_snags;
    END IF;

    -- 2. Enforce 120/120 Completed Geçici Kabul Checklist Items
    SELECT COUNT(*) INTO v_passed_checks
    FROM capex_unit_120pt_verifications
    WHERE physical_unit_id = p_physical_unit_id
      AND pass_status = TRUE;

    IF v_passed_checks < 120 THEN
        RAISE EXCEPTION 'ERR_120PT_CHECKLIST_INCOMPLETE: Only % of 120 mandatory handover checks passed for unit %!',
            v_passed_checks, p_physical_unit_id;
    END IF;

    -- 3. Activate Vendor Warranty Clocks on All Serialized Room Appliances (GL 255) & Unlock PMS Inventory
    UPDATE fin_fixed_assets
       SET asset_status = 'ACTIVE_IN_SERVICE',
           capitalization_date = CURRENT_DATE,
           capitalization_voucher_id = v_voucher_id
     WHERE assigned_unit_id = p_physical_unit_id;

    UPDATE pms_rooms
       SET inventory_lifecycle_status = 'SELLABLE_ACTIVE',
           commissioned_at = NOW()
     WHERE physical_unit_id = p_physical_unit_id;

    RETURN v_voucher_id;
END;
$$;
```


---

### 6.8 Standardized *Daire Demirbaş* & UHF RFID Linen Par Master Manifest (`1+1`, `2+1`, and `3+1 Lock-Off` Units)

When `fn_commission_and_capitalize_unit()` completes, it seeds the apartment's baseline **Room Asset & *Demirbaş* Par Table (`hk_unit_demirbas_pars`)**, which is printed as a framed QR code inside the kitchen pantry door and used by Housekeeping (`HK-02` / `TS-08`) at every Timeshare Owner or Transient Guest check-out to detect missing/broken items or trigger warranty service calls:

| Category | Item Code | Standardized *Daire Demirbaş* Description | `1+1` (`4 Pax`) Par | `2+1` (`6 Pax`) Par | `3+1 Villa` (`8 Pax`) Par | Warranty / Replacement Rule |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **White Goods (`GL 255`)** | `DMB-WG-01` | *Ankastre No-Frost Buzdolabı (`A+++`)* | `1` | `1` | `1` (+1 Mini in `1+0`) | 36-Month Vendor Warranty (`QR Serialized`) |
| **White Goods (`GL 255`)** | `DMB-WG-02` | *Ankastre 6 Programlı Bulaşık Makinesi* | `1` | `1` | `1` | 36-Month Vendor Warranty (`QR Serialized`) |
| **White Goods (`GL 255`)** | `DMB-WG-03` | *4 Gözlü İndüksiyon Ocak + Ankastre Fırın + Davlumbaz* | `1 Set` | `1 Set` | `1 Set` | 36-Month Vendor Warranty (`QR Serialized`) |
| **White Goods (`GL 255`)** | `DMB-WG-04` | *8 kg Çamaşır / Kurutma Makinesi* | `0` | `1` | `1` | 36-Month Vendor Warranty (`QR Serialized`) |
| **Electronics (`GL 255`)** | `DMB-EL-01` | *55" 4K Smart Hospitality IPTV (Salon)* | `1` | `1` | `1` | 24-Month Commercial Panel Warranty |
| **Electronics (`GL 255`)** | `DMB-EL-02` | *43" 4K Smart Hospitality IPTV (Yatak Odası)* | `1` | `2` | `3` | 24-Month Commercial Panel Warranty |
| **Electronics (`GL 255`)** | `DMB-EL-03` | *Türk Kahvesi Makinesi + Çaycı + Su Isıtıcı Seti* | `1 Set` | `1 Set` | `2 Sets` | 24-Month Small Appliance Warranty |
| **Electronics (`GL 255`)** | `DMB-EL-04` | *Laptop Boy Elektronik Şifreli Çelik Kasa* | `1` | `1` | `2` (`2+1` & `1+0`) | 60-Month Mechanical/Electronic Warranty |
| **Cookware (`Demirbaş`)** | `DMB-CW-01` | *18/10 Çelik Tencere Seti (3 Boy) + 2 Yanmaz Tava + Cezve* | `6 Pcs` | `6 Pcs` | `8 Pcs` | Checked at every `TS-08` Owner Check-Out |
| **Tableware (`Demirbaş`)** | `DMB-TW-01` | *Porselen Yemek, Çorba, Tatlı Tabağı & Kupa Takımı* | `24 Pcs` | `36 Pcs` | `48 Pcs` | First 2 broken glasses/plates per stay waived |
| **Glassware (`Demirbaş`)** | `DMB-GW-01` | *Su Bardağı, Meşrubat Bardağı, Çay Bardağı & Sürahi* | `25 Pcs` | `37 Pcs` | `49 Pcs` | Auto-replenished from Floor Pantry (`HK-03`) |
| **Cutlery (`Demirbaş`)** | `DMB-CT-01` | *Çatal, Bıçak, Yemek/Tatlı/Çay Kaşığı & Servis Seti* | `29 Pcs` | `41 Pcs` | `53 Pcs` | Checked via drawer silhouette organizer tray |
| **RFID Linen (`HK-03`)** | `DMB-LN-01` | *UHF RFID Nevresim, Çarşaf, Yastık Kılıfı & Alez Seti* | `4 Pax` | `6 Pax` | `8 Pax` | Tracked via Laundry Chute & Exit Gate UHF Antennas |
| **RFID Terry (`HK-03`)** | `DMB-TR-01` | *UHF RFID Banyo Havlusu, El Havlusu, Termal Havlu & Bornoz* | `16 Pcs` | `24 Pcs` | `32 Pcs` | Missing UHF tags alerted at Check-Out (`FO-06`) |
| **Balcony & Safety** | `DMB-SF-01` | *Balkon Oturma Grubu, Çamaşır Kurutmalık, Yangın Battaniyesi* | `1 Set` | `1 Set` | `2 Sets` | Inspected during seasonal preventive maintenance |


```sql
-- 4. 120-Point Unit Handover Verification Matrix & Room Demirbaş Par Registry
CREATE TABLE capex_unit_120pt_verifications (
    verification_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    physical_unit_id UUID NOT NULL,
    check_point_no INTEGER NOT NULL CHECK (check_point_no BETWEEN 1 AND 120),
    domain_code VARCHAR(16) NOT NULL CHECK (domain_code IN ('MEP', 'BMS_IT', 'CIVIL_ARCH', 'HK_DEMIRBAS')),
    measured_value_text VARCHAR(128),
    evidence_media_uri TEXT NOT NULL,
    pass_status BOOLEAN NOT NULL DEFAULT FALSE,
    inspected_by_user_id UUID NOT NULL,
    inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (physical_unit_id, check_point_no)
);

CREATE TABLE hk_unit_demirbas_pars (
    unit_demirbas_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    physical_unit_id UUID NOT NULL,
    item_code VARCHAR(24) NOT NULL,
    fixed_asset_id UUID, -- Links to fin_fixed_assets for GL 255 serialized white goods / TVs
    baseline_par_qty INTEGER NOT NULL,
    current_verified_qty INTEGER NOT NULL,
    vendor_warranty_expires_at DATE,
    last_checkout_audit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (physical_unit_id, item_code)
);
```
