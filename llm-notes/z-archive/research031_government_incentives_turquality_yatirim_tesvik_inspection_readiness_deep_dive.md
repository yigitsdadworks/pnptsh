# Research 031: Turkish Tourism & Health Export Grants (*DYS / Turquality*), Investment Incentives (*E-TUYS Yatırım Teşvik*), Ministry Inspection Readiness Simulator & Insurance Risk Engine
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey)  
**Regulatory Frameworks**: Presidential Decision No. 5448 (*Döviz Kazandırıcı Hizmet Sektörleri Markalaşma ve Turquality Destekleri*), KDV Kanunu Art. 13/d (*Yatırım Teşvik Belgesi — E-TUYS*), KVK Art. 32/A (*İndirimli Kurumlar Vergisi*), Law No. 2634 (*Turizmi Teşvik Kanunu*), MARKA (*Doğu Marmara Kalkınma Ajansı*)

---

## 1. Executive Rationale: Capturing Millions of TRY in Unclaimed State Subsidies & Eliminating Regulatory Fines

In Turkey, large thermal resorts, health tourism centers, and multi-phase hospitality developments qualify for substantial state cash grants and tax exemptions—yet hotels routinely lose 35–60% of eligible subsidies because their PMS, Accounting, and Procurement systems do not tag transactions with the documentary metadata required by **Ministry of Trade (`DYS`)** and **Ministry of Industry (`E-TUYS`)** auditors.

At the same time, a 450-hectare thermal town is subject to unannounced inspections by **7 distinct Turkish government authorities**:
1. **Ministry of Culture & Tourism (*Kültür ve Turizm Bakanlığı Kontrolörleri*) & TGA**
2. **Ministry of Health (*Sağlık Bakanlığı — Kaplıca Yönetmeliği, Havuz Suyu & FTR Denetimi*)**
3. **Ministry of Agriculture & Forestry (*Tarım ve Orman Bakanlığı — ISO 22000 Gıda & Şahit Numune Denetimi*)**
4. **Ministry of Labor & Social Security (*Çalışma ve Sosyal Güvenlik Bakanlığı — 4857 İş Müfettişleri & 6331 İSG*)**
5. **Jandarma / EGM (*1774 Kimlik Bildirme Kanunu & 5651 İnternet Log Denetimi*)**
6. **Ministry of Trade (*Ticaret Bakanlığı — 6502 Devre Tatil & Ön Ödemeli Konut Müfettişleri*)**
7. **Ministry of Treasury & Finance (*Vergi Müfettişleri — VUK, e-Fatura, e-Adisyon, Konaklama Vergisi & Turizm Payı*)**

Panoptesh embeds both an **Automated State Grant & Tax-Incentive Harvester** and a **24/7 Continuous Ministry Inspection Readiness Radar**.

---

## 2. Ministry of Trade Service-Export & Health-Tourism Grant Harvester (*DYS / Karar No: 5448*)

### 2.1 Eligible Grant Categories (50%–70% Cash Reimbursement)
* **Foreign Digital Marketing & OTA/Metasearch Ad Spend:** Google Ads, Meta, YouTube, TikTok, and geo-targeted OTA visibility campaigns targeting foreign source markets (Europe, GCC, CIS).
* **International Trade Fairs & Roadshows:** Booth rental, construction, and flight costs for *ITB Berlin*, *WTM London*, *ATM Dubai*, and medical tourism summits.
* **International Health Tourism Patient Acquisition & Flight Subsidies:** Compliantly invoiced foreign patient referral commissions and inbound flight support for clinical FTR/thermal patients.
* **International Certifications & Localization:** *GSTC Sustainable Tourism*, *ISO 9001/14001/22000/50001*, *JCI / Temos*, and multi-language Super-App localization.

### 2.2 Automated *DYS (Destek Yönetim Sistemi)* Audit Dossier Builder
Whenever Marketing or Finance posts an eligible expense invoice (`is_dys_grant_eligible = TRUE`), Panoptesh automatically enforces and collects the 5 mandatory DYS audit proofs:
1. **Contract & Pre-Approval Check:** Verifies foreign vendor contract and country-target screenshot proof.
2. **Invoice & Banking SWIFT/Transfer Match:** Links the supplier invoice to the exact bank swift/EFT receipt (`Dekont`) and withholding tax (*Stopaj / KDV2 Sorumlu Sıfatıyla KDV*) declaration.
3. **Foreign-Currency Revenue Attribution (`DAB / Foreign Guest Match`):** Links health-tourism patient grants directly to the patient's foreign passport scan, border entry stamp, *USS/E-Nabız* encounter ID (`research029`), and foreign card/swift payment receipt.
4. **1-Click Registered Electronic Mail (`KEP`) / DYS Package Export:** Compiles the indexed PDF/XML claim bundle before the statutory 6-month submission deadline so zero grant claims expire due to missing paperwork.

---

## 3. Investment Incentive Certificate (*Yatırım Teşvik Belgesi — E-TUYS*) & *KDV 13/d* / *KVK 32/A* Engine

### 3.1 *E-TUYS Global Liste* Procurement & *KDV 13/d* Zero-VAT Matching
* **Line-Item *Global Liste* Control in Procurement (`WMS-01` / `WMS-02`):**
  * When Narven purchases capital equipment for new thermal suites, villas, kitchen expansions, or solar/geothermal plants (e.g., chillers, heat exchangers, commercial ovens, smart locks, elevators), the Purchase Order links directly to the active **E-TUYS *Yatırım Teşvik Belgesi* Global List Item Number (`Sıra No`)** and remaining quota (`Miktar / Tutar Kotası`).
  * Automatically attaches the electronic **KDV İstisna Yazısı (`KDV Kanunu Madde 13/d`)** so the domestic vendor issues a `0% VAT` e-Fatura (saving immediate 20% VAT cash outflow!).
  * Upon dock delivery (`WMS-03`), automatically logs fixed-asset serial numbers into the **5-Year Non-Disposal Lock Register (*5 Yıl Satılamaz / Devredilemez Şerhi*)** so nobody accidentally sells or scraps an incentive-backed asset before the statutory 5-year hold expires.

### 3.2 Reduced Corporate Income Tax (*İndirimli Kurumlar Vergisi — KVK Madde 32/A*) Tracker
* Tracks cumulative eligible investment CAPEX (*Gerçekleşen Yatırım Harcaması*), calculates the **Investment Contribution Amount (*Yatırıma Katkı Tutarı* = CAPEX $\times$ Regional Contribution Rate, e.g., 30%–50%)**, and computes annual **Tevsi Yatırım (Expansion Investment) Ratio** to apply the reduced corporate tax rate accurately during quarterly *Geçici Vergi* and annual *Kurumlar Vergisi* filings.

---

## 4. The 7-Authority Ministry Inspection Readiness Simulator (*7/24 Denetim Hazırlık Radarı*)

Accessible from `EXEC-06` and the God View (`W06 / W07`), the Inspection Readiness Engine runs 65 automated compliance checks every hour across all 7 regulatory authorities:

| Authority | Statutory Law / Regulation | Live Automated Compliance Check in Panoptesh |
| :--- | :--- | :--- |
| **1. Ministry of Culture & Tourism / TGA** | *Law No. 2634* & *Turizm Tesisleri Yönetmeliği* | Verifies current year certified Rack Rate tariff (*Onaylı Fiyat Tarifesi*), GSTC Stage-3 certificate validity, and TGA *Turizm Payı* (`Binde 7.5`) declaration parity. |
| **2. Ministry of Health (*Sağlık Bakanlığı*)** | *Kaplıcalar Yönetmeliği* & *Yüzme Havuzları Yönetmeliği* | Verifies that every pool has 3x/day manual + digital ORP/pH/Cl logs (`07:30, 13:30, 19:30`), monthly accredited lab *Legionella/Microbiological* passes, active FTR Physician/Nurse licenses, and *Revir* emergency drug/defibrillator expiry dates. |
| **3. Ministry of Agriculture (*Tarım Bakanlığı*)** | *Law No. 5996* & *ISO 22000 HACCP* | Verifies that 100% of today's buffet & banquet dishes have a barcoded 150g **72-Hour Witness Sample (*Şahit Numune*)** in the dedicated sample fridge, cold-room temps are `<4°C`, and zero expired FEFO lots exist in any kitchen sub-depot. |
| **4. Ministry of Labor (*ÇSGB İş Teftiş*)** | *Law No. 4857* & *Law No. 6331 İSG* | Verifies zero active shifts violating the 11h daily max / 11h inter-shift rest, 100% valid *Hijyen / Cankurtaran / Kazan Ateşçisi* certificates, active *SGK İşe Giriş* for all staff & contractors on campus, and valid foreign *Çalışma İzni*. |
| **5. Jandarma / EGM (Police)** | *Law No. 1774 (KBS)* & *Law No. 5651* | Verifies `0` discrepancy between physical in-house guests and KBS XML confirmations, and verifies last night's **TÜBİTAK RFC 3161 Time-Stamped 5651 Wi-Fi Log** signature. |
| **6. Ministry of Trade (*Ticaret Bakanlığı*)** | *Law No. 6502 (TKHK Art. 50 & 51)* | Verifies `0.00 TRY` collected on any timeshare contract inside the 14-day *Cayma Hakkı* cooling-off window (`P2-F01`), `100% Nama Yazılı` promissory notes (`P2-F02`), and active *Bina Tamamlama Sigortası* for off-plan phases. |
| **7. Ministry of Finance (*GİB / Vergi Denetimi*)** | *VUK 219 / 509*, *KDV*, *Konaklama Vergisi* | Verifies Three-Ledger balance (`0.00 TRY` variance), zero overdue `TICARI` e-Fatura responses (`<8 days`), 100% POS-to-GMP-3 / e-Adisyon fiscal parity, and monthly *e-Defter Berat* seals. |

* **1-Click "Inspector at the Gate" Dossier Print (`[Denetim Dosyası Üret]`):**
  * When an inspector arrives at the Main Gate, the GM or Department Head selects the authority (`e.g., Sağlık Bakanlığı Havuz & Kaplıca Denetimi` or `Ticaret Bakanlığı 6502 Devre Tatil Denetimi`) and exports the complete, time-stamped, cryptographically signed statutory inspection binder in `< 15 seconds`.

---

## 5. Enterprise Insurance Policy, Claim & Incident Risk Ledger

* **Policy Portfolio Matrix:** Tracks *Otel Paket / All-Risk Sigortası*, *3. Şahıs Mali Mesuliyet (Third-Party Liability)*, *İşveren Mali Mesuliyet*, *Makine Kırılması (Geothermal Pumps / Chillers)*, *Elektronik Cihaz*, *Siber Güvenlik*, and *6502 Bina Tamamlama Sigortası*.
* **Automated Incident-to-Claim Dossier Builder:**
  * Links any *Revir* guest injury (`GX-04`), Engineering equipment failure (`OPS-08`), or security incident (`OPS-12`) to the applicable insurance policy, checks whether the estimated loss exceeds the policy deductible (*Muafiyet*), locks ONVIF CCTV footage + maintenance logs + photos into an immutable claim vault, and tracks insurer loss-adjuster (*Eksper*) site visits and indemnification payouts.

---

## 6. Production PostgreSQL 17 DDL for Grants, Investment Incentives & Inspection Readiness

```sql
-- 1. Ministry of Industry E-TUYS Investment Incentive Certificates & Global List Quotas
CREATE TABLE fin_etuys_incentive_certificates (
    certificate_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_no VARCHAR(32) UNIQUE NOT NULL,
    region_tier INTEGER NOT NULL CHECK (region_tier BETWEEN 1 AND 6),
    investment_contribution_rate_pct NUMERIC(5,2) NOT NULL, -- Yatırıma Katkı Oranı (e.g., 40.00%)
    corporate_tax_reduction_pct NUMERIC(5,2) NOT NULL,      -- Vergi İndirim Oranı (e.g., 80.00%)
    total_approved_capex_try NUMERIC(16,2) NOT NULL,
    realized_capex_try NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    valid_from DATE NOT NULL,
    valid_until DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETION_VISA_PENDING', 'CLOSED_COMPLETED'))
);

CREATE TABLE fin_etuys_global_list_items (
    global_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    certificate_id UUID NOT NULL REFERENCES fin_etuys_incentive_certificates(certificate_id),
    etuys_line_no INTEGER NOT NULL,
    machinery_description VARCHAR(255) NOT NULL,
    origin_type VARCHAR(16) NOT NULL CHECK (origin_type IN ('DOMESTIC', 'IMPORTED')),
    approved_qty NUMERIC(12,2) NOT NULL,
    purchased_qty NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    approved_amount_try NUMERIC(16,2) NOT NULL,
    realized_amount_try NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    vat_exemption_code VARCHAR(16) NOT NULL DEFAULT '308_13D', -- KDV 13/d
    disposal_lock_until DATE, -- 5-Year Non-Disposal Lock (5 Yıl Satılamaz Şerhi)
    UNIQUE (certificate_id, etuys_line_no)
);

-- 2. Ministry of Trade DYS Service-Export & Health-Tourism Grant Claims
CREATE TABLE fin_dys_export_grant_claims (
    claim_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_code VARCHAR(32) NOT NULL CHECK (program_code IN ('DECISION_5448_HEALTH', 'DECISION_5448_TOURISM', 'TURQUALITY_BRAND', 'MARKA_REGIONAL')),
    expense_category VARCHAR(48) NOT NULL CHECK (expense_category IN ('FOREIGN_DIGITAL_ADS', 'INTL_TRADE_FAIR', 'PATIENT_FLIGHT_SUBSIDY', 'INTL_CERTIFICATION', 'FOREIGN_AGENCY_COMM')),
    target_country_iso CHAR(2) NOT NULL,
    supplier_invoice_id UUID NOT NULL,
    bank_swift_dekont_ref VARCHAR(64) NOT NULL,
    gross_expense_try NUMERIC(14,2) NOT NULL,
    grant_reimbursement_rate_pct NUMERIC(5,2) NOT NULL,
    expected_grant_try NUMERIC(14,2) NOT NULL,
    submission_deadline_date DATE NOT NULL,
    kep_transmission_ref VARCHAR(64),
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT_DOSSIER' CHECK (status IN ('DRAFT_DOSSIER', 'READY_FOR_DYS', 'SUBMITTED_TO_MINISTRY', 'REVISION_REQUESTED', 'APPROVED_PAID', 'REJECTED'))
);
```


---

## 7. Worked Numerical Walkthrough of *KVK Madde 32/A İndirimli Kurumlar Vergisi* (Expansion Investment / *Tevsi Yatırım* Ratio Calculation) & *KDV 13/d E-TUYS Global Liste* Purchase Flow

### 7.1 End-to-End *KDV 13/d E-TUYS Global Liste* Domestic & Imported Machinery Procurement Walkthrough

Consider **Narven Termal Kasaba Phase-3 Expansion (*Bolu — 3. Bölge / Turizm Yatırım Teşvik Belgesi #E-TUYS-2026-884120*)**, where Narven is constructing a new 120-unit thermal suite block and upgrading the central geothermal heating plant.

#### Step 1: E-TUYS Certificate Parameters & Global List Line Definition
* **Certificate Metadata:**
  * `document_no`: `E-TUYS-2026-884120` (Bolu — Region 3, Priority Tourism & Thermal Health Investment / *Öncelikli Yatırım Konusu — 5. Bölge Destekleri Uygulanan Turizm Yatırımı*)
  * `investment_contribution_rate_pct` (*Yatırıma Katkı Oranı*): **`40.00%`**
  * `corporate_tax_reduction_pct` (*Vergi İndirim Oranı*): **`80.00%`** (Standard Corporate Tax Rate $25\% \rightarrow$ Reduced Effective Rate on Eligible Investment Income: $25\% \times (1 - 0.80) = \mathbf{5.00\%}$)
  * `investment_period_cap_pct` (*Yatırım Döneminde Kullanılabilecek Katkı Oranı*): **`80.00%`** of total earned *Yatırıma Katkı Tutarı* can be utilized against income from *other operational activities* (*Diğer Faaliyetlerden Elde Edilen Kazançlar*) while construction is still in progress (`KVK Art. 32/A-2-c`).
* **E-TUYS Global List Item #14 (`fin_etuys_global_list_items.etuys_line_no = 14`):**
  * **Description:** *Titanyum Plakalı Jeotermal Isı Eşanjörü (1,800 kW Kapasiteli)*
  * **Origin:** `DOMESTIC` (*Yerli Makine ve Teçhizat*)
  * **Approved Quota:** `4.00 Adet` | Approved Budget: `6,400,000.00 TRY`
  * **Prior Realized:** `1.00 Adet` (`1,550,000.00 TRY`) $\rightarrow$ **Remaining Quota:** `3.00 Adet` (`4,850,000.00 TRY`).

#### Step 2: Purchase Requisition (`WMS-01`) & Automated E-TUYS Quota Guardrail
1. Chief Engineer creates a CAPEX Purchase Order (`PO-2026-09412`) for **2 units** of Titanium Plate Geothermal Heat Exchangers at `1,600,000.00 TRY / unit` = **`3,200,000.00 TRY`** from vendor *Alfa Laval Termo Makine San. A.Ş. (VKN: 1234567890)*.
2. In `WMS-02`, the buyer tags `etuys_global_item_id = 'Line #14'`. Panoptesh executes a real-time pre-commit check:
   * $\text{Requested Qty } (2.00) \le \text{Remaining Qty } (3.00)$ — **PASS**.
   * $\text{Requested Amount } (3,200,000.00\text{ TRY}) \le \text{Remaining Quota } (4,850,000.00\text{ TRY})$ — **PASS** (if unit price inflation exceeds the E-TUYS line budget beyond the Ministry's automatic FX/inflation tolerance, Panoptesh raises `WARN_ETUYS_REVIZE_REQUIRED` before PO release).
3. Panoptesh automatically attaches:
   * The GİB electronic **KDV Madde 13/d İstisna Belgesi (`Belge No: 2026-13D-140092`)**,
   * The E-TUYS **Makine ve Teçhizat Alım Bildirim Kodu (`ETUYS-MCH-884120-014`)**.

#### Step 3: Vendor `ISTISNA` e-Fatura Validation & Cash-Flow Savings
1. *Alfa Laval* issues a GİB `ISTISNA` e-Fatura (`EF2026000048912`):
   * **Net Line Total:** `3,200,000.00 TRY`
   * **GİB Tax Exemption Code (`Vergi İstisna Muafiyet Kodu`):** **`308 — 3065 s. KDV Kanunu 13/d Teşvikli Yatırım Mallarının Teslimi`**
   * **Calculated VAT (`0%`):** `0.00 TRY` (**Immediate Cash-Flow Saving: `640,000.00 TRY`** that would otherwise be tied up in `191 İndirilecek KDV / Devreden KDV` for years!).
2. Panoptesh's e-Fatura ingestion gateway verifies that `TaxExemptionReasonCode == '308'` and that the invoice line note contains `E-TUYS-2026-884120 / Sıra No: 14`. If a vendor mistakenly sends a `20% VAT` invoice for an E-TUYS item, Panoptesh **automatically triggers a `TICARI` e-Fatura `RED` (Rejection) XML** instructing the vendor to re-issue with Code `308`.

#### Step 4: Dock Receipt (`WMS-03`), Accounting Voucher (`GL 258`) & 5-Year Non-Disposal Lock
Upon physical delivery and engineering commissioning sign-off:

| THP Account Code | Account Name (*Tekdüzen Hesap Planı*) | Debit (TRY) | Credit (TRY) | E-TUYS / Sub-Ledger Metadata |
| :--- | :--- | ---: | ---: | :--- |
| **`258.03.014`** | *Yapılmakta Olan Yatırımlar — E-TUYS #884120 Makine/Teçhizat* | `3,200,000.00` | `0.00` | `etuys_line_no = 14`, Eligible for `KVK 32/A` (`+1,280,000 TRY` Katkı) |
| **`320.01.088`** | *Satıcılar — Alfa Laval Termo Makine San. A.Ş.* | `0.00` | `3,200,000.00` | e-Fatura `EF2026000048912` (`KDV 308 — 0%`) |
| **`950.01.32A`** | *Nazım Hesap — Hak Edilen Yatırıma Katkı Tutarı (Bakiye)* | `1,280,000.00` | `0.00` | $3,200,000 \times 40\% = 1,280,000\text{ TRY}$ tax shield earned |
| **`951.01.32A`** | *Nazım Hesap — Yatırıma Katkı Tutarı Alacaklı Hesabı* | `0.00` | `1,280,000.00` | Tracked for Quarterly *Geçici Vergi* offset |

* **Mandatory 5-Year Non-Disposal Lock (`3065 s. KDV Art. 13/d & 2012/3305 s. Karar Madde 24`):**
  * Panoptesh creates two serialized fixed asset records (`FA-GEO-2026-001` and `FA-GEO-2026-002`) with `disposal_lock_until = '2031-11-04'` (`+5 years` from invoice date).
  * If any user attempts to generate an asset sale invoice, scrap write-off, or external transfer for these serial numbers prior to `2031-11-04`, PostgreSQL raises `ERR_ETUYS_5YR_DISPOSAL_LOCK_ACTIVE: Selling this asset before 2031-11-04 triggers retroactive KDV 13/d + Vergi Ziyaı Cezası + Gecikme Faizi! Ministry permission required.`

---

### 7.2 Worked Numerical Example: *KVK Madde 32/A İndirimli Kurumlar Vergisi* & Expansion Investment (*Tevsi Yatırım Oranlama*) Calculation

In a multi-phase resort like Narven, Phases 1 and 2 are already operational, while Phase 3 is an **Expansion Investment (*Tevsi Yatırım*)** sharing the same central kitchen, thermal pools, utilities, and corporate legal entity. Under **KVK General Communiqué Serial No. 1 (Section 32.2.5)**, when a *Tevsi Yatırım* cannot be tracked in completely isolated P&L books because revenues/utilities are shared, the income attributable to the expansion investment is determined by the **Expansion Investment Ratio (*Tevsi Yatırım Oranı*)**:

$$\text{Tevsi Yatırım Oranı } (\rho_{\text{tevsi}}) = \frac{\text{Realized Cumulative Expansion CAPEX } (\text{Gerçekleşen Tevsi Yatırım Tutarı})}{\text{Total Gross Fixed Assets at Period-End } (\text{Dönem Sonu Toplam Sabit Kıymet Brüt Değeri: GL } 250\text{–}258)}$$

#### Step-by-Step FY-2026 Annual Corporate Tax (*Kurumlar Vergisi*) Computation in Panoptesh (`FIN-08`)

1. **Balance Sheet & E-TUYS Inputs at `2026-12-31`:**
   * **Realized Cumulative Phase-3 CAPEX under `E-TUYS-2026-884120`:** $\text{CAPEX}_{\text{etuys}} = \mathbf{150,000,000.00\text{ TRY}}$
   * **Investment Contribution Rate (*Yatırıma Katkı Oranı*):** $40.00\%$
   * **Total Earned Investment Contribution Shield (*Toplam Hak Edilen Yatırıma Katkı Tutarı*):**
     $$K_{\text{total}} = 150,000,000.00 \times 0.40 = \mathbf{60,000,000.00\text{ TRY}}$$
   * **Prior-Period Utilized Contribution Shield:** $K_{\text{used, prior}} = 12,000,000.00\text{ TRY}$
   * **Remaining Available Contribution Shield (`GL 950`):** $K_{\text{rem}} = 60,000,000.00 - 12,000,000.00 = \mathbf{48,000,000.00\text{ TRY}}$
   * **Total Gross Fixed Assets of Narven A.Ş. at `2026-12-31` (`GL 250 + 251 + 252 + 253 + 254 + 255 + 258` before accumulated depreciation `257`):**
     $$\text{GrossFixedAssets}_{\text{total}} = \mathbf{600,000,000.00\text{ TRY}}$$

2. **Compute the *Tevsi Yatırım* Allocation Ratio ($\rho_{\text{tevsi}}$):**
   $$\rho_{\text{tevsi}} = \frac{150,000,000.00\text{ TRY}}{600,000,000.00\text{ TRY}} = \mathbf{0.2500\text{ (25.00\%)}}$$

3. **Split Fiscal Year Taxable Corporate Profit (*Ticari Bilanço Karı $\rightarrow$ Mali Kar / Kurumlar Vergisi Matrahı*):**
   * **Total FY-2026 Corporate Tax Base (*Kurumlar Vergisi Matrahı* after adding KKEG and deducting prior exemptions):**
     $$M_{\text{total}} = \mathbf{120,000,000.00\text{ TRY}}$$
   * **Portion Attributable to the Phase-3 Expansion Investment (*Tevsi Yatırımdan Elde Edilen Kazanç*):**
     $$M_{\text{tevsi}} = 120,000,000.00 \times 0.2500 = \mathbf{30,000,000.00\text{ TRY}}$$
   * **Portion Attributable to Other Existing Operations (*Diğer Faaliyetlerden Elde Edilen Kazanç*):**
     $$M_{\text{other}} = 120,000,000.00 - 30,000,000.00 = \mathbf{90,000,000.00\text{ TRY}}$$

4. **Apply `80%` Tax Reduction (`25% -> 5%` Effective Tax Rate) & Compute Tax Savings (*Faydalanılan Yatırıma Katkı Tutarı*):**
   * **Standard Corporate Tax Rate ($t_{\text{std}}$):** `25.00%`
   * **Certificate Tax Reduction Rate:** `80.00%` $\implies$ **Foregone Tax Rate (*Katkı Vergi Oranı*):** $25\% \times 80\% = \mathbf{20.00\%}$; **Reduced Payable Tax Rate ($t_{\text{red}}$):** $25\% - 20\% = \mathbf{5.00\%}$.
   * **Case A — Investment Completed (*İşletme Dönemi*):** Reduced rate applies to $M_{\text{tevsi}}$ (`30,000,000.00 TRY`):
     * Tax Shield Utilized on $M_{\text{tevsi}}$: $30,000,000.00 \times 20\% = \mathbf{6,000,000.00\text{ TRY}}$
     * Tax Payable on $M_{\text{tevsi}}$: $30,000,000.00 \times 5\% = \mathbf{1,500,000.00\text{ TRY}}$
   * **Case B — Investment Still Ongoing During Construction (*Yatırım Dönemi — KVK Art. 32/A-2-c*):** Because Phase-3 is still under active construction in 2026, Narven can ALSO apply the reduced 5% rate to its existing Phase-1/2 resort & timeshare profits ($M_{\text{other}} = 90,000,000.00\text{ TRY}$), capped by both the remaining investment period contribution ceiling ($60,000,000 \times 80\% - 12,000,000 = 36,000,000\text{ TRY}$) and realized CAPEX:
     * Tax Shield Utilized on $M_{\text{other}}$: $90,000,000.00 \times 20\% = \mathbf{18,000,000.00\text{ TRY}}$ (within the `36,000,000 TRY` ceiling!)
     * Tax Payable on $M_{\text{other}}$: $90,000,000.00 \times 5\% = \mathbf{4,500,000.00\text{ TRY}}$

5. **Final FY-2026 Corporate Tax Summary Table (Generated for GİB e-Beyanname *Ek: İndirimli Kurumlar Vergisi Tablosu*):**

| Line Item | Without E-TUYS / KVK 32/A (Standard 25%) | With Panoptesh KVK 32/A Engine (Effective 5%) | Net Cash Tax Saved in FY-2026 |
| :--- | ---: | ---: | ---: |
| **Total Taxable Base ($M_{\text{total}}$)** | `120,000,000.00 TRY` | `120,000,000.00 TRY` | — |
| **Calculated Corporate Tax (*Hesaplanan KV*)** | `30,000,000.00 TRY` | **`6,000,000.00 TRY`** | **`24,000,000.00 TRY`** |
| **Remaining Carry-Forward Shield to FY-2027 (`GL 950`)** | `0.00 TRY` | **`24,000,000.00 TRY`** ($48\text{M} - 24\text{M}$) | Indexed by *Yeniden Değerleme Oranı* at year-end! |

---

## 8. Complete 65-Point Checklist of the 7-Authority Ministry Inspection Readiness Simulator

The **7-Authority Ministry Inspection Readiness Simulator (`EXEC-06`)** executes the following **65 deterministic SQL / system assertions** every 60 minutes (and on-demand when an inspector arrives at the gate). Any failure immediately raises an alert in the God View (`W06 / W07`) and creates a priority remediation task.

### 8.1 Authority 1: Ministry of Culture & Tourism (*Kültür ve Turizm Bakanlığı Kontrolörleri & TGA*) — 9 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-TUR-01`** | *Law No. 2634 Art. 10* | Certified annual room & board Rack Rate tariff (*Onaylı Fiyat Tarifesi*) uploaded and active. | `SELECT COUNT(*) = 1 FROM reg_tourism_tariffs WHERE fiscal_year = EXTRACT(YEAR FROM CURRENT_DATE) AND ministry_approval_pdf_uri IS NOT NULL;` |
| **`INSP-TUR-02`** | *Law No. 2634 Art. 11* | Zero guest folios charged above the Ministry-certified Rack Rate ceiling for that room type/season. | `SELECT COUNT(*) = 0 FROM fin_folio_lines WHERE post_date = CURRENT_DATE AND line_type = 'ROOM_RATE' AND gross_amount_try > certified_rack_ceiling_try;` |
| **`INSP-TUR-03`** | *Law No. 7183 (TGA)* | Monthly *Turizm Payı Beyannamesi* (`0.75% / Binde 7.5` of net operational turnover) reconciled & filed. | `SELECT COUNT(*) = 0 FROM fin_tga_tourism_levy_returns WHERE period_month = LAST_MONTH AND (status != 'GIB_APPROVED' OR variance_try != 0.00);` |
| **`INSP-TUR-04`** | *Turizm Tesisleri Yön.* | Active *Turizm İşletme Belgesi* & capacity plaque match physical sellable keys in `pms_rooms`. | `SELECT (SELECT COUNT(*) FROM pms_rooms WHERE is_licensed_tourism_key = TRUE) = licensed_bed_and_room_quota FROM reg_tourism_certificates;` |
| **`INSP-TUR-05`** | *TR-I / GSTC Stage-3* | Mandatory *Sürdürülebilir Turizm Sertifikası (3. Aşama)* valid with $>30\text{ days}$ to expiry. | `SELECT valid_until > CURRENT_DATE + 30 FROM reg_sustainability_certificates WHERE standard_code = 'GSTC_TR_STAGE3';` |
| **`INSP-TUR-06`** | *TR-I Energy/Carbon* | Daily water ($\text{m}^3$/guest-night) and electricity ($\text{kWh}$/guest-night) telemetry logged without gap. | `SELECT COUNT(*) = 0 FROM esg_daily_intensity_metrics WHERE metric_date >= CURRENT_DATE - 30 AND (water_m3 IS NULL OR electricity_kwh IS NULL);` |
| **`INSP-TUR-07`** | *Turizm Tesisleri Yön.* | Multilingual emergency evacuation maps & Rack Rate cards verified in 100% of inspected rooms. | `SELECT COUNT(*) = 0 FROM hk_room_inspections WHERE inspected_at >= NOW() - INTERVAL '30 days' AND door_evac_map_present = FALSE;` |
| **`INSP-TUR-08`** | *Accessibility (Engelsiz)* | Minimum 1% accessible rooms (*Bedensel Engelli Odası*) operational, unobstructed, and emergency pull-cord tested. | `SELECT COUNT(*) = 0 FROM pms_rooms WHERE is_accessible_room = TRUE AND (emergency_cord_test_age_days > 7 OR status = 'USED_AS_STORAGE');` |
| **`INSP-TUR-09`** | *Guest Complaint Log* | All official guest complaints responded to within 48 hours with documented root-cause closure. | `SELECT COUNT(*) = 0 FROM crm_guest_complaints WHERE created_at <= NOW() - INTERVAL '48 hours' AND first_response_at IS NULL;` |

### 8.2 Authority 2: Ministry of Health (*Sağlık Bakanlığı — Kaplıcalar, Yüzme Havuzları & FTR*) — 11 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-HLT-01`** | *Kaplıcalar Yön. Art. 14* | Active *Kaplıca İşletme İzni* and certified balneological mineral analysis report on file. | `SELECT valid_until > CURRENT_DATE FROM reg_health_permits WHERE permit_type = 'KAPLICA_ISLETME_IZNI';` |
| **`INSP-HLT-02`** | *Yüzme Havuzları Yön.* | 3x daily (`07:30, 13:30, 19:30`) manual + IoT pool Free Chlorine, pH, ORP & Temp logs for all pools. | `SELECT COUNT(*) = 0 FROM ops_pool_water_logs WHERE scheduled_slot <= NOW() AND logged_at IS NULL AND log_date = CURRENT_DATE;` |
| **`INSP-HLT-03`** | *Yüzme Havuzları Yön.* | Zero open pools operating outside statutory chemical bounds ($\text{pH } 6.5\text{–}7.8$, Free Cl $1.0\text{–}3.0\text{ ppm}$ indoor / $1.0\text{–}1.5\text{ ppm}$ thermal). | `SELECT COUNT(*) = 0 FROM ops_pools WHERE pool_status = 'OPEN_TO_GUESTS' AND (last_ph NOT BETWEEN 6.5 AND 7.8 OR last_free_cl_ppm < min_cl_ppm);` |
| **`INSP-HLT-04`** | *Legionella Rehberi* | Monthly accredited laboratory *Legionella pneumophila* (`0 CFU/100ml`) & microbiological results uploaded for all pools/cooling towers. | `SELECT COUNT(*) = 0 FROM ops_pool_lab_tests WHERE sample_age_days > 30 OR legionella_cfu > 0 OR e_coli_cfu > 0;` |
| **`INSP-HLT-05`** | *Kaplıcalar Yön.* | Wellhead geothermal flow meter (`m³/h`), source temperature, and reinjection balance logged hourly. | `SELECT MAX(NOW() - reading_at) < INTERVAL '65 minutes' FROM iot_geothermal_well_telemetry;` |
| **`INSP-HLT-06`** | *Aile Banyosu Safety* | 100% of private family thermal baths (*Aile Banyoları*) drained, disinfected between sessions, and emergency SOS cord tested. | `SELECT COUNT(*) = 0 FROM spa_aile_banyosu_sessions WHERE status = 'OCCUPIED' AND prior_drain_disinfect_verified = FALSE;` |
| **`INSP-HLT-07`** | *Sağlık Meslek Mensupları* | Active Ministry license (*Çalışma Belgesi*) for responsible FTR Specialist Physician, Physiotherapists & Nurses on duty. | `SELECT COUNT(*) = 0 FROM hr_clinical_staff_rosters WHERE shift_date = CURRENT_DATE AND license_expiry_date <= CURRENT_DATE;` |
| **`INSP-HLT-08`** | *USS / E-Nabız Entegrasyonu* | 100% of clinical thermal/FTR encounters transmitted to Ministry *Sağlık.NET / USS* within 24 hours. | `SELECT COUNT(*) = 0 FROM emr_clinical_encounters WHERE closed_at <= NOW() - INTERVAL '24 hours' AND uss_transmission_ack IS NULL;` |
| **`INSP-HLT-09`** | *Acil Yardım / Revir* | Zero expired emergency medications, oxygen cylinders, or AED defibrillator pads in the Resort *Revir* & Poolside First-Aid stations. | `SELECT COUNT(*) = 0 FROM emr_revir_inventory WHERE expiry_date <= CURRENT_DATE OR stock_qty < statutory_min_qty;` |
| **`INSP-HLT-10`** | *Tıbbi Atık Kontrolü Yön.* | Medical waste (*Tıbbi Atık*) weigh-bills and licensed municipal collection receipts (`MoTAT`) reconciled weekly. | `SELECT MAX(CURRENT_DATE - handover_date) <= 7 FROM ops_medical_waste_manifests;` |
| **`INSP-HLT-11`** | *Uluslararası Sağlık Turizmi* | Active *Uluslararası Sağlık Turizmi Yetki Belgesi* & 24/7 foreign-language patient coordinator on roster. | `SELECT valid_until > CURRENT_DATE FROM reg_health_permits WHERE permit_type = 'HEALTH_TOURISM_AUTH_CERT';` |

### 8.3 Authority 3: Ministry of Agriculture & Forestry (*Tarım ve Orman Bakanlığı — 5996 Gıda & HACCP*) — 10 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-AGR-01`** | *Law No. 5996 Art. 30* | Active *İşletme Kayıt Belgesi* for all restaurants, patisseries, and catering kitchens on campus. | `SELECT COUNT(*) = 0 FROM fnb_outlets WHERE is_food_production = TRUE AND agriculture_reg_no IS NULL;` |
| **`INSP-AGR-02`** | *Gıda Hijyeni Yön.* | **72-Hour Witness Sample (*Şahit Numune*):** 100% of today's buffet/banquet items have a barcoded $\ge 150\text{g}$ sample stored at $+2^\circ\text{C}$ to $+4^\circ\text{C}$. | `SELECT COUNT(*) = 0 FROM fnb_daily_buffet_items WHERE service_date = CURRENT_DATE AND witness_sample_barcode_id IS NULL;` |
| **`INSP-AGR-03`** | *Gıda Hijyeni Yön.* | Witness samples retained for full 72 hours before disposal scan. | `SELECT COUNT(*) = 0 FROM fnb_witness_samples WHERE disposed_at < collected_at + INTERVAL '72 hours';` |
| **`INSP-AGR-04`** | *ISO 22000 Cold Chain* | All walk-in chillers (`0°C to +4°C`) and freezers (`<-18°C`) within HACCP bounds (`no >30 min excursion`). | `SELECT COUNT(*) = 0 FROM iot_cold_room_sensors WHERE current_temp_c > max_allowed_temp_c AND excursion_duration_min > 30;` |
| **`INSP-AGR-05`** | *Law No. 5996 FEFO* | Zero expired food/beverage lots (`expiry_date < CURRENT_DATE`) in any main or kitchen sub-depot. | `SELECT COUNT(*) = 0 FROM wms_lot_balances WHERE qty_on_hand > 0 AND expiry_date < CURRENT_DATE AND quarantine_status = FALSE;` |
| **`INSP-AGR-06`** | *Gıda Kodeksi Etiketleme* | 14 EU/Turkish Mandatory Allergens (*Alerjen Bildirimi*) displayed on all digital buffet labels and QR menus. | `SELECT COUNT(*) = 0 FROM fnb_menu_items WHERE is_active = TRUE AND allergen_mask_verified = FALSE;` |
| **`INSP-AGR-07`** | *Kızartma Yağı Kontrolü* | Deep-fryer oil Total Polar Material (**TPM %**) logged daily and `< 25%` across all kitchens; waste oil handed to licensed biodisel collector. | `SELECT COUNT(*) = 0 FROM fnb_fryer_oil_logs WHERE log_date = CURRENT_DATE AND tpm_pct >= 25.0 AND oil_changed = FALSE;` |
| **`INSP-AGR-08`** | *Canlı Hayvan / Et Kabul* | 100% of red meat & poultry dock receipts have veterinary health report (*Veteriner Sağlık Raporu*) and vehicle core temp $\le +4^\circ\text{C}$. | `SELECT COUNT(*) = 0 FROM wms_goods_receipts WHERE category = 'MEAT_POULTRY' AND (vet_report_no IS NULL OR delivery_temp_c > 4.0);` |
| **`INSP-AGR-09`** | *Biyosidal / Haşere Kontrol* | Monthly licensed pest-control service reports and MSDS sheets for all kitchen/laundry chemicals up to date. | `SELECT MAX(CURRENT_DATE - service_date) <= 30 FROM ops_pest_control_visits;` |
| **`INSP-AGR-10`** | *İçme ve Kullanma Suyu* | Quarterly accredited lab potable water analysis for kitchen ice machines and tap water passes *İnsani Tüketim Amaçlı Sular Yönetmeliği*. | `SELECT MAX(CURRENT_DATE - test_date) <= 90 FROM ops_potable_water_lab_tests WHERE status = 'PASS';` |

### 8.4 Authority 4: Ministry of Labor & Social Security (*ÇSGB İş Müfettişleri & 6331 İSG*) — 10 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-LAB-01`** | *Law No. 5510 Art. 8* | 100% of employees & subcontractor workers who tapped into campus turnstiles today have an active prior-day *SGK İşe Giriş Bildirgesi*. | `SELECT COUNT(*) = 0 FROM hr_turnstile_entries WHERE entry_date = CURRENT_DATE AND sgk_ise_giris_ref IS NULL;` |
| **`INSP-LAB-02`** | *Law No. 4857 Art. 63* | Zero shifts violating the statutory **11-hour daily work ceiling** or **7.5-hour night shift ceiling** (for non-tourism/hazardous roles). | `SELECT COUNT(*) = 0 FROM hr_shift_assignments WHERE shift_date = CURRENT_DATE AND net_work_hours > 11.0;` |
| **`INSP-LAB-03`** | *Postalar Halinde Çalışma* | Zero employees scheduled with `< 11.0 hours` uninterrupted rest between consecutive shifts. | `SELECT COUNT(*) = 0 FROM hr_shift_assignments WHERE rest_hours_since_prev_shift < 11.0;` |
| **`INSP-LAB-04`** | *Law No. 4857 Art. 41* | Annual overtime per employee $\le 270\text{ hours}$ and signed annual overtime consent (*Fazla Mesai Muvafakatnamesi*) on file. | `SELECT COUNT(*) = 0 FROM hr_employee_ytd_overtime WHERE ytd_ot_hours > 270.0 OR annual_ot_consent_signed = FALSE;` |
| **`INSP-LAB-05`** | *Law No. 4857 Art. 30* | Statutory **3% Disabled (*Engelli*)** quota satisfied across Bolu provincial headcount. | `SELECT disabled_headcount >= CEIL(total_headcount * 0.03) FROM hr_statutory_quota_summary;` |
| **`INSP-LAB-06`** | *Hijyen Eğitimi Yön.* | 100% of F&B, Housekeeping, and Spa staff hold a valid *MEB Hijyen Eğitimi Belgesi*. | `SELECT COUNT(*) = 0 FROM hr_employees WHERE dept IN ('FNB','HK','SPA') AND status = 'ACTIVE' AND meb_hygiene_cert_no IS NULL;` |
| **`INSP-LAB-07`** | *Law No. 6331 İSG* | 100% of active Pool Lifeguards hold valid *TSSF Cankurtaran* badges and Boiler Technicians hold *Kazan Ateşçisi* certificates. | `SELECT COUNT(*) = 0 FROM hr_shift_assignments WHERE role_code IN ('LIFEGUARD','BOILER_TECH') AND vocational_cert_valid = FALSE;` |
| **`INSP-LAB-08`** | *Law No. 6735 (Yabancı)* | 100% of foreign national staff (e.g., Balinese spa therapists) have an active *Çalışma İzni* matching their assigned position/location. | `SELECT COUNT(*) = 0 FROM hr_employees WHERE is_foreign_national = TRUE AND (work_permit_expiry <= CURRENT_DATE + 15);` |
| **`INSP-LAB-09`** | *İş Ekipmanları İSG Yön.* | Annual accredited mechanical inspection (*Periyodik Muayene*) valid for all elevators, pressure vessels, boilers, and Adventure Park zip-lines. | `SELECT COUNT(*) = 0 FROM ops_statutory_equipment_inspections WHERE next_due_date <= CURRENT_DATE;` |
| **`INSP-LAB-10`** | *Law No. 5510 Art. 12* | Subcontractor (*Taşeron*) monthly SGK *Borcu Yoktur* & employee payroll bank payment receipts verified. | `SELECT COUNT(*) = 0 FROM capex_subcontractor_hakedis WHERE status = 'READY_FOR_PAYMENT' AND sgk_borcu_yoktur_verified = FALSE;` |

### 8.5 Authority 5: Jandarma / EGM Police (*1774 KBS Kimlik Bildirme & 5651 İnternet Log*) — 7 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-JAN-01`** | *Law No. 1774 Art. 6* | **Zero (`0`) discrepancy** between physical checked-in occupants (Adults + Children + Infants) and active Jandarma/EGM KBS records. | `SELECT COUNT(*) = 0 FROM pms_room_occupants WHERE status = 'IN_HOUSE' AND kbs_transmission_status != 'ACK_CONFIRMED';` |
| **`INSP-JAN-02`** | *Law No. 1774* | Zero check-outs remaining open in KBS $> 15\text{ minutes}$ after PMS folio departure. | `SELECT COUNT(*) = 0 FROM pms_room_occupants WHERE status = 'CHECKED_OUT' AND departed_at < NOW() - INTERVAL '15 min' AND kbs_checkout_ack IS NULL;` |
| **`INSP-JAN-03`** | *Law No. 1774 Art. 2* | 100% of on-campus staff dormitory (*Personel Lojmanı*) residents registered in the KBS Staff Dormitory ledger. | `SELECT COUNT(*) = 0 FROM hr_dormitory_occupants WHERE move_in_date <= CURRENT_DATE AND kbs_lojman_registered = FALSE;` |
| **`INSP-JAN-04`** | *Law No. 5651 Art. 2* | Last night's Guest & Staff Wi-Fi DHCP/NAT session logs cryptographically signed with a **TÜBİTAK Kamu SM RFC 3161 Time-Stamp (`.zd`)**. | `SELECT COUNT(*) = 1 FROM net_5651_log_archives WHERE log_date = CURRENT_DATE - 1 AND tubitak_rfc3161_token_valid = TRUE;` |
| **`INSP-JAN-05`** | *Law No. 5651* | 2-year (`730-day`) immutable retention of `.log` + `.zd` archives verified with zero hash tampering. | `SELECT COUNT(*) = 0 FROM net_5651_log_archives WHERE log_date >= CURRENT_DATE - 730 AND sha256_integrity_ok = FALSE;` |
| **`INSP-JAN-06`** | *Law No. 5188 (ÖGG)* | 100% of Private Security Officers (*Özel Güvenlik Görevlisi*) on shift hold valid EGM *ÖGG Kimlik Kartı* reported on ÖGNET. | `SELECT COUNT(*) = 0 FROM hr_shift_assignments WHERE role_code = 'SECURITY_GUARD' AND ogg_license_expiry <= CURRENT_DATE;` |
| **`INSP-JAN-07`** | *Karayolları / Valilik* | Gate ANPR vehicle log and daily visitor badge registry (*Günübirlik Ziyaretçi Kaydı*) active and synced. | `SELECT COUNT(*) = 0 FROM sec_visitor_passes WHERE visit_date = CURRENT_DATE AND tckn_or_passport_verified = FALSE;` |

### 8.6 Authority 6: Ministry of Trade (*Ticaret Bakanlığı — 6502 Devre Tatil & Tüketici Denetimi*) — 9 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-TRD-01`** | *Law No. 6502 Art. 50/6* | **`0.00 TRY` collected** (cash, card, EFT, or promissory note) on any timeshare contract inside the 14-day *Cayma Hakkı* cooling-off window (`P2-F01`). | `SELECT COUNT(*) = 0 FROM ts_contracts c JOIN fin_collections p ON c.id = p.contract_id WHERE p.collected_at < c.cooling_off_expires_at;` |
| **`INSP-TRD-02`** | *Devre Tatil Yön. Art. 7* | 100% of signed contracts have a scanned **handwritten *Ön Bilgilendirme Formu* acknowledgment** dated at least 1 day prior to contract signature. | `SELECT COUNT(*) = 0 FROM ts_contracts WHERE status != 'CANCELLED' AND pre_info_handwritten_scan_uri IS NULL;` |
| **`INSP-TRD-03`** | *TKHK Art. 4/5 (`P2-F02`)* | **100% of consumer promissory notes are *Nama Yazılı* (`is_emre_yazili = FALSE`)** — zero illegal *Emre Yazılı* bills exist. | `SELECT COUNT(*) = 0 FROM fin_promissory_notes WHERE is_consumer_6502 = TRUE AND note_type != 'NAMA_YAZILI';` |
| **`INSP-TRD-04`** | *TKHK Art. 50/7-8* | 100% of exercised 14-day withdrawals (*Cayma Bildirimi*) refunded & *Senet* returned within $\le 14\text{ days}$ with `0.00 TRY` penalty deducted. | `SELECT COUNT(*) = 0 FROM ts_contract_withdrawals WHERE notice_date <= CURRENT_DATE - 14 AND full_refund_completed = FALSE;` |
| **`INSP-TRD-05`** | *TKHK Art. 51 (Off-Plan)* | Active **Bina Tamamlama Sigortası** (or Bank Guarantee Letter) covering 100% of off-plan pre-paid sales (*Ön Ödemeli Devre Tatil*). | `SELECT insured_coverage_try >= total_offplan_sales_try FROM reg_building_completion_insurance WHERE status = 'ACTIVE';` |
| **`INSP-TRD-06`** | *Fiyat Etiketi Yön.* | 100% of F&B menus, Spa tariffs, and retail items display VAT-inclusive TRY prices with zero unannounced cover/service charges. | `SELECT COUNT(*) = 0 FROM pos_price_lists WHERE is_vat_inclusive_displayed = FALSE OR currency_code != 'TRY';` |
| **`INSP-TRD-07`** | *KMK Art. 20 / Devre Mülk* | Annual *Aidat* budget linked to a signed General Assembly resolution (*Kat Malikleri Kurulu Kararı*) and audited actuals. | `SELECT COUNT(*) = 1 FROM ts_aidat_budgets WHERE fiscal_year = EXTRACT(YEAR FROM CURRENT_DATE) AND assembly_resolution_uri IS NOT NULL;` |
| **`INSP-TRD-08`** | *6563 İYS Kanunu* | Zero outbound marketing calls or SMS/WhatsApp campaigns sent to recipients without an active İYS `ONAY` timestamp. | `SELECT COUNT(*) = 0 FROM cro_interactions WHERE channel_type = 'SIP_OUTBOUND' AND iys_consent_verified = FALSE;` |
| **`INSP-TRD-09`** | *6698 KVKK VERBİS* | Active VERBİS data controller registration and 30-day SLA compliance on all data subject (`İlgili Kişi`) requests. | `SELECT COUNT(*) = 0 FROM iam_kvkk_dsar_requests WHERE due_date <= CURRENT_DATE AND status != 'COMPLETED';` |

### 8.7 Authority 7: Ministry of Treasury & Finance (*GİB & Vergi Müfettişleri*) — 9 Checks

| ID | Statutory Basis | Compliance Requirement | Live Automated Panoptesh SQL / System Assertion |
| :--- | :--- | :--- | :--- |
| **`INSP-FIN-01`** | *VUK Art. 219 & THP* | **Three-Ledger Invariant:** Sub-Ledger Folios == Operational Trial Balance == THP Official General Ledger (`0.00 TRY` variance). | `SELECT ABS(folio_sum_try - gl_sum_try) = 0.00 FROM v_fin_three_ledger_reconciliation;` |
| **`INSP-FIN-02`** | *GİB e-Fatura (`P3-02`)* | Zero incoming `TICARI` e-Faturas older than 7 days awaiting `KABUL` or `RED` response (`8-day statutory window`). | `SELECT COUNT(*) = 0 FROM fin_incoming_efaturas WHERE profile_id = 'TICARIFATURA' AND age_days >= 7 AND response_status = 'PENDING';` |
| **`INSP-FIN-03`** | *VUK 509 e-Adisyon / ÖKC* | 100% of closed F&B table checks paired with a GİB `e-Adisyon` UUID and GMP-3 fiscal receipt or e-Fatura/e-Arşiv. | `SELECT COUNT(*) = 0 FROM pos_checks WHERE status = 'CLOSED' AND closed_at >= CURRENT_DATE - 1 AND fiscal_receipt_uuid IS NULL;` |
| **`INSP-FIN-04`** | *6802 s. Kanun Art. 34* | **2% Accommodation Tax (*Konaklama Vergisi*)** calculated on 100% of taxable overnight stays (`excluding KDV, including exempt diplomats only with MFA card`). | `SELECT COUNT(*) = 0 FROM fin_folio_lines WHERE line_type = 'ROOM_NIGHT' AND konaklama_tax_2pct_try = 0 AND diplomat_exemption_doc_uri IS NULL;` |
| **`INSP-FIN-05`** | *KDV Kanunu Art. 28* | Correct split-VAT calculation across multi-component packages (`10% Lodging + 20% Spa/Adventure Park`), zero blended-rate errors. | `SELECT COUNT(*) = 0 FROM fin_folio_lines WHERE line_type = 'SPA_MASSAGE' AND applied_vat_rate_pct != 20.00 AND kdv_13l_exemption_id IS NULL;` |
| **`INSP-FIN-06`** | *VUK 328 / E-TUYS 13/d* | Zero unauthorized disposals of fixed assets under the **5-Year E-TUYS Non-Disposal Lock (`5 Yıl Satılamaz Şerhi`)**. | `SELECT COUNT(*) = 0 FROM fin_fixed_assets WHERE disposal_lock_until > CURRENT_DATE AND asset_status IN ('SOLD','SCRAPPED');` |
| **`INSP-FIN-07`** | *GİB e-Defter Tebliği* | Monthly *Yevmiye* and *Defter-i Kebir* e-Defter Berat XML files cryptographically signed and GİB-approved before statutory deadline. | `SELECT COUNT(*) = 0 FROM fin_edefter_berats WHERE due_date <= CURRENT_DATE + 5 AND gib_berat_status != 'APPROVED';` |
| **`INSP-FIN-08`** | *VUK 459 (Tevsik Zorunluluğu)* | Zero cash collections $\ge 7,000\text{ TRY}$ (or current statutory *Tevsik* threshold) accepted without bank/card/ÖKC intermediation. | `SELECT COUNT(*) = 0 FROM fin_cash_receipts WHERE cumulative_party_cash_try >= statutory_cash_limit_try;` |
| **`INSP-FIN-09`** | *GVK Art. 42 & KDV2* | 100% of construction subcontractor *Hakediş* payments have `5% GVK 42 Stopaj` (if multi-year) and `4/10 KDV Tevkifatı` withheld and declared. | `SELECT COUNT(*) = 0 FROM capex_subcontractor_hakedis WHERE status = 'PAID_EFT' AND vat_tevkifat_4_10_try = 0;` |


### 8.8 Automated Inspection Readiness Runner (`PL/pgSQL`), Weighted Penalty-Exposure Scoring & 1-Click Inspector Binder Export

To ensure that `EXEC-06` and the God View (`W06 / W07`) never show stale compliance indicators, Panoptesh runs `fn_run_65_point_ministry_inspection()` continuously and calculates a **Statutory Fine Exposure Index (*Muhtemel İdari Para Cezası Riski TRY*)** alongside a `0–100%` Readiness Score for each of the 7 Ministries:

$$\text{ReadinessScore}_m = 100 \times \left(1 - \frac{\sum_{k \in \mathcal{C}_m} w_k \cdot \mathbb{I}(\text{Check}_k = \text{FAIL})}{\sum_{k \in \mathcal{C}_m} w_k}\right), \quad \text{FineExposureTRY}_m = \sum_{k \in \mathcal{C}_m} \mathbb{I}(\text{Check}_k = \text{FAIL}) \times \text{StatutoryPenalty}_{k, 2026} \times N_{\text{violations}, k}$$

```sql
-- 3. 65-Point Ministry Inspection Readiness Registry & Hourly Execution Log
CREATE TABLE reg_inspection_check_definitions (
    check_code VARCHAR(16) PRIMARY KEY, -- e.g. 'INSP-TUR-01' .. 'INSP-FIN-09' (65 rows)
    authority_code VARCHAR(16) NOT NULL CHECK (authority_code IN (
        'MIN_TOURISM', 'MIN_HEALTH', 'MIN_AGRICULTURE', 'MIN_LABOR',
        'JANDARMA_EGM', 'MIN_TRADE', 'MIN_FINANCE_GIB'
    )),
    statutory_law_ref VARCHAR(128) NOT NULL,
    check_title_tr VARCHAR(255) NOT NULL,
    assertion_sql TEXT NOT NULL,
    severity_weight INTEGER NOT NULL CHECK (severity_weight BETWEEN 1 AND 100),
    unit_statutory_fine_try NUMERIC(14,2) NOT NULL DEFAULT 0.00, -- 2026 Yeniden Değerleme Indexed Fine
    remediation_owner_role VARCHAR(48) NOT NULL,
    remediation_sla_minutes INTEGER NOT NULL DEFAULT 60
);

CREATE TABLE reg_inspection_execution_runs (
    run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    triggered_by VARCHAR(32) NOT NULL CHECK (triggered_by IN ('HOURLY_CRON', 'INSPECTOR_AT_GATE', 'GM_DRILL')),
    total_checks_run INTEGER NOT NULL DEFAULT 65,
    passed_checks_count INTEGER NOT NULL,
    failed_checks_count INTEGER NOT NULL,
    overall_readiness_pct NUMERIC(5,2) NOT NULL,
    estimated_fine_exposure_try NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    failed_check_details_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    signed_binder_pdf_uri TEXT
);

-- 4. Automated "Inspector at the Gate" Binder Manifest Generator
CREATE OR REPLACE FUNCTION fn_generate_inspector_gate_binder(
    p_authority_code VARCHAR(16),
    p_requested_by_user_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_binder_payload JSONB;
BEGIN
    SELECT jsonb_build_object(
        'binder_id', gen_random_uuid(),
        'authority_code', p_authority_code,
        'generated_at_utc', NOW(),
        'facility_title', 'Narven Termal Kasaba — Bolu (Turizm İşletme Belgesi & Kaplıca İzni)',
        'live_check_results', (
            SELECT jsonb_agg(jsonb_build_object(
                'check_code', d.check_code,
                'statutory_law_ref', d.statutory_law_ref,
                'check_title_tr', d.check_title_tr,
                'unit_statutory_fine_try', d.unit_statutory_fine_try,
                'remediation_owner_role', d.remediation_owner_role
            ) ORDER BY d.check_code)
            FROM reg_inspection_check_definitions d
            WHERE d.authority_code = p_authority_code
        ),
        'attached_statutory_certificates', (
            SELECT jsonb_agg(jsonb_build_object(
                'permit_type', p.permit_type,
                'document_no', p.document_no,
                'valid_until', p.valid_until,
                'signed_pdf_uri', p.signed_pdf_uri
            ))
            FROM reg_health_permits p
            WHERE p.is_active = TRUE
        )
    ) INTO v_binder_payload;

    RETURN v_binder_payload;
END;
$$;
```

#### Summary of the 7-Authority Binder Exhibits Automatically Compiled in `< 15 Seconds`:
1. **`MIN_TOURISM` Binder:** Ministry-Approved Rack Rate Tariff PDF, TGA *Turizm Payı* GİB Accrual Receipts (`Tahakkuk Fişleri`), GSTC Stage-3 Certificate, Accessibility Room Checklist, and 30-day ESG Water/Energy/Waste ledger.
2. **`MIN_HEALTH` Binder:** *Kaplıca İşletme İzni*, last 90 days of `3x/day` Pool & Thermal Water ORP/pH/Free Chlorine logs, Monthly Accredited *Legionella* Lab Reports, FTR Physician/Nurse Ministry Licenses, and *Revir* Narcotic/Emergency Drug Expiry Audit.
3. **`MIN_AGRICULTURE` Binder:** *İşletme Kayıt Belgeleri*, Active **72-Hour Witness Sample (*Şahit Numune*)** Barcode Manifest for the past 3 days, Walk-in Cold Room Continuous Temperature Charts, Fryer Oil TPM Logs, and Meat Veterinary Health Certificates.
4. **`MIN_LABOR` Binder:** Today's Campus Turnstile vs. *SGK İşe Giriş Bildirgesi* 100% Parity Report, Shift Rest-Window Audit (`>=11h`), MEB Hygiene / TSSF Lifeguard / Boiler Operator Certificates, Foreign *Çalışma İzni* Roster, and Subcontractor SGK *Borcu Yoktur* letters.
5. **`JANDARMA_EGM` Binder:** Live In-House Guest & Staff Dormitory KBS XML Parity Certificate (`0` un-transmitted occupants), last 730 days of **TÜBİTAK RFC 3161 `.zd` Time-Stamped 5651 Wi-Fi Logs**, and Private Security (*5188 ÖGG*) shift roster.
6. **`MIN_TRADE` Binder:** Active Timeshare Contract Ledger proving `0.00 TRY` collected during the 14-day *Cayma* window, scanned handwritten *Ön Bilgilendirme Formu* archive, `100% Nama Yazılı` Promissory Note audit, *Bina Tamamlama Sigortası* policy, and İYS Consent Audit log.
7. **`MIN_FINANCE_GIB` Binder:** Live Three-Ledger Trial Balance Reconciliation (`0.00 TRY` variance), *Konaklama Vergisi* (`2%`) & Split-VAT (`10%/20%`) Matrix, *e-Defter Berat* Certificates, E-TUYS 5-Year Asset Lock Register, and Subcontractor `4/10 KDV Tevkifatı` + `GVK Art. 42` Withholding ledger.
