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
2. **Real-Time Credit Authorization:** The Boutique's Panoptes-connected terminal verifies the guest's wristband PIN/spending limit in `<150ms`.
3. **Tenant Fiscal Receipt Generation:** The Boutique's own GMP-3 fiscal device prints the official tax receipt (`Fiş #0841`, `20% KDV`) under the **Boutique's own VKN**.
4. **Folio Pass-Through Posting (`Non-VAT Clearing Line`):**
   * On the guest's Narven Folio (`Window 2: Incidentals`), the `2,500 TRY` posts with transaction code **`TENANT_PASS_THROUGH_CLEARING` (`GL 329.90 Kiracı Emanet Tahsilatları`)**.
   * **Crucial VUK Rule:** When the guest checks out of Narven, Narven's *e-Arşiv / e-Fatura* invoices **only Narven's own accommodation/F&B/spa services**, while listing the `2,500 TRY` in the UBL-TR `PayableAmount / Tahsilata Aracılık Edilen Tutar` section (referencing Boutique VKN & Receipt `#0841`) so VAT is **never** double-counted!

### 2.2 Model B — Principal Revenue-Share / Concessionaire *Hakediş* (`Gelir Paylaşımı Modeli`)
Used for integrated resort services (e.g., Adventure Park Photography, Ski Lessons, External Aesthetics, Shisha):
1. **Point-of-Sale Tap:** Guest purchases a `1,800 TRY` family photo package via wristband.
2. **Narven Fiscal Invoice:** The charge posts as standard taxable revenue (`GL 600.45 Concession Revenue`, `20% KDV`) on the guest's Narven Folio and is invoiced by Narven at check-out.
3. **Month-End Concessionaire *Hakediş* Statement:** On the 1st of the following month, Panoptes calculates the concessionaire's net share (`e.g., 65% of Net ex-VAT Revenue`), deducts any staff cafeteria meals, staff dormitory (*Lojman*) beds, and sub-metered utilities used by the concessionaire's team, and prompts the concessionaire to upload their matching GİB *e-Fatura* for release of payment.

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
Instead of chasing tenants for rent and utility bills, Panoptes automatically nets the tenant's rent, CAM, and sub-meter utility e-Fatura against the **Wristband Clearing Funds (`GL 329.90`)** collected by Narven on the tenant's behalf:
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
