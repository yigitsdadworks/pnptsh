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

Panoptes embeds both an **Automated State Grant & Tax-Incentive Harvester** and a **24/7 Continuous Ministry Inspection Readiness Radar**.

---

## 2. Ministry of Trade Service-Export & Health-Tourism Grant Harvester (*DYS / Karar No: 5448*)

### 2.1 Eligible Grant Categories (50%–70% Cash Reimbursement)
* **Foreign Digital Marketing & OTA/Metasearch Ad Spend:** Google Ads, Meta, YouTube, TikTok, and geo-targeted OTA visibility campaigns targeting foreign source markets (Europe, GCC, CIS).
* **International Trade Fairs & Roadshows:** Booth rental, construction, and flight costs for *ITB Berlin*, *WTM London*, *ATM Dubai*, and medical tourism summits.
* **International Health Tourism Patient Acquisition & Flight Subsidies:** Compliantly invoiced foreign patient referral commissions and inbound flight support for clinical FTR/thermal patients.
* **International Certifications & Localization:** *GSTC Sustainable Tourism*, *ISO 9001/14001/22000/50001*, *JCI / Temos*, and multi-language Super-App localization.

### 2.2 Automated *DYS (Destek Yönetim Sistemi)* Audit Dossier Builder
Whenever Marketing or Finance posts an eligible expense invoice (`is_dys_grant_eligible = TRUE`), Panoptes automatically enforces and collects the 5 mandatory DYS audit proofs:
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

| Authority | Statutory Law / Regulation | Live Automated Compliance Check in Panoptes |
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
