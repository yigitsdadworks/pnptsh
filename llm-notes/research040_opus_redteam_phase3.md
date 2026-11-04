# Research 040: Phase-3 Cross-Domain Adversarial Red-Team Audit & Statutory/Architectural Remediation Matrix (`P3-01` to `P3-20`)
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey)  
**Scope Audited**: Master Outline (`FINAL_PRODUCT_OUTLINE.md`) + Waves 1–8 Deep-Dive Specifications (`research009` through `research043`)  
**Methodology**: Cross-Domain Failure-Mode Analysis, Turkish Statutory Compliance Audit (`VUK, KDV, GVK, Damga Vergisi, TKHK 6502, KMK 634, TMK/TBK, 4857, 5510, TİTCK, Kaplıcalar Yönetmeliği`), and Hardware/Folio Race-Condition Verification

---

## 1. Executive Summary of Phase-3 Red-Team Audit

Following the Phase-1 (`research_redteam_critique.md`) and Phase-2 (`research008_opus_redteam_phase2.md` — 98 findings closed) architectural audits, this **Phase-3 Red-Team Audit** stress-tests the newly expanded 26-domain functional superset (`research009`–`research043`) specifically looking for **inter-module collisions** where a feature in one domain (e.g., *Kapalı Sokaklar* wristband pass-through clearing, *KDV 13/l* health tourism, *TİTCK* pharma congresses, Lock-Off sub-meters, or Minor adventure waivers) creates a legal, tax, or financial vulnerability in another domain.

We identified **20 Cross-Domain Findings (8 `S0` Critical Blockers, 9 `S1` High-Severity Edge Cases, 3 `S2` Operational Refinements)** and engineered deterministic PostgreSQL 17 and state-machine remediations for every single one.

---

## 2. Detailed Phase-3 S0 & S1 Findings and Production Remediations

### `P3-01` [S0 CRITICAL] *Kapalı Sokaklar* `Model A` Pass-Through Clearing (`GL 329.90`) vs Credit Card Chargeback & Unbacked House-Credit Liability
* **Cross-Domain Collision (`research035` × `research006` × `research017`):**
  * Under `Model A (Tahsilata Aracılık)`, when a guest buys a `15,000 TRY` item at a leased shop in *Kapalı Sokaklar* using their Narven wristband, the shop prints its own fiscal receipt (`Tenant VKN`) and Narven credits `GL 329.90 Emanet Tahsilat` to wire to the tenant on the 5th of next month.
  * **Attack / Failure Vector:** What if a walk-in or hotel guest has an unbacked postpaid wristband limit, spends `15,000 TRY` at the leased jewelry/leather boutique, and leaves without paying (or files a credit card chargeback 45 days later after Narven has already paid the tenant)? Or what if the receptionist accidentally routes a `Model A` pass-through charge onto an OTA Virtual Credit Card (`Window 1`)?
* **Architectural Fix Enforced:**
  1. **Hard Backed-Funds Interlock for `Model A` Tenants:** Wristband spending at `Model A` third-party VKN terminals requires `available_preauth_or_cash_deposit_try >= transaction_amount_try` (unbacked post-paid credit is strictly disabled for third-party merchants).
  2. **Hard Window Isolation:** `GL 329.90` pass-through postings are hard-blocked from `Window 1 (OTA VCC / Corporate / TİTCK Master)`.
  3. **Rolling 60-Day `5%` Chargeback Escrow & Clawback Clause:** `fin_tenant_monthly_settlements` retains a rolling 5% chargeback reserve and automatically offsets any bank-disputed guest transaction against the merchant's next monthly payout.

---

### `P3-02` [S0 CRITICAL] International Health Tourism `0% KDV` (`KDV Art. 13/l`) vs Municipal Accommodation Tax (`2% Konaklama Vergisi`) & All-Inclusive Cure Package Unbundling
* **Cross-Domain Collision (`research029` × `research017` × `research004`):**
  * Foreign non-resident FTR patients qualify for `0% VAT` under `KDV Kanunu Madde 13/l` (`GİB Exemption Code 351`).
  * **Statutory Trap:** Under **KDV Genel Uygulama Tebliği (II/B-11)** and **6802 Sayılı Gider Vergileri Kanunu Madde 34**, the `0% KDV` exemption applies **exclusively** to Ministry of Health-licensed clinical diagnosis, physiotherapy, and rehabilitation procedures. Accommodation, F&B meals, and airport transfers **never** qualify for `KDV 13/l` and remain subject to `10% KDV + 2% Konaklama Vergisi` (`or 20% KDV` for transfers). Posting a bundled "14-Day All-Inclusive Thermal FTR Cure (`3,500 EUR`)" as a single `0% KDV` line invalidates the tax exemption upon audit!
* **Architectural Fix Enforced:**
  * Added mandatory **Health Tourism Package Unbundling Rule (`trg_unbundle_health_tourism_package`)**: every inclusive medical cure rate is atomically decomposed during Night Audit into:
    * `Window 3 (Clinical FTR Procedures — GL 601.80)`: `0% KDV (Code 351)` + `0% Konaklama Vergisi` (backed by *USS / E-Nabız* procedure codes), and
    * `Window 1/2 (Accommodation & Board — GL 600.01)`: `10% KDV` + `2% Konaklama Vergisi`.

---

### `P3-03` [S0 CRITICAL] *TİTCK* Pharmaceutical Congress Split-Billing (`SGL` vs `DBL`) & UBL-TR 2.1 XML Companion Leak
* **Cross-Domain Collision (`research028` × `research006` × `research_erp_fiscal`):**
  * When a physician attends a pharmaceutical congress sponsored by a Pharma company (`Window 1`) and brings their spouse/child in the same room (`Window 2`):
  * **Statutory Trap:** Splitting a Double Room (`DBL`) rate 50/50 violates **TİTCK Bilimsel Toplantı ve Ürün Tanıtım İlkeleri**. The Pharma Sponsor (`Window 1`) must be billed the **exact contracted Single Scientific Rate (`SGL`)**, while the physician (`Window 2`) pays the incremental **`DBL - SGL` Companion Supplement (`Refakatçi Farkı`)**. Furthermore, if the PMS's standard UBL-TR 2.1 e-Fatura generator populates the `<cac:AdditionalDocumentReference>` / `Occupancy Guest List` note on `Window 1`'s e-Fatura with all occupants of Room `#204` (including the spouse/child's name!), the Pharma company's compliance audit rejects the invoice!
* **Architectural Fix Enforced:**
  * `Window 1 (TİTCK Sponsor Master)` strictly prices at `Contracted_SGL_Scientific_Rate` and executes `fn_sanitize_titck_ubl_xml()` to strip all non-HCP companion names from the sponsor's e-Fatura XML while still reporting all physical occupants to Jandarma KBS (`FO-04`).

---

### `P3-04` [S0 CRITICAL] Tour Operator Winter Early-Booking Advance Amortization (`GL 340`) vs Foreign-Currency `Kur Farkı` VAT Timing
* **Cross-Domain Collision (`research028` × `research033`):**
  * When ETS/Jolly advances `500,000 EUR` (recorded in TRY at January's TCMB rate in `GL 340 Alınan Sipariş Avansları`) and deducts `35%` from August stay invoices: if the EUR/TRY exchange rate appreciates by 18% between January and August, deducting `35%` in EUR without accounting for the TRY book-value delta leaves an un-amortized phantom debit/credit in `GL 340` and violates **KDV Kanunu Art. 24/c (*Kur Farkları*)**.
* **Architectural Fix Enforced:**
  * `b2b_agency_advance_amortization` tracks dual-currency tranches (`original_fx_rate` vs `invoice_date_fx_rate`) and automatically generates the statutory **Advance FX Valuation Adjustment Line (*Avans Kur Farkı Mahsubu*)** on every summer deduction voucher.

---

### `P3-05` [S0 CRITICAL] Invalid Minor Liability Waivers (`< 18 Years`) at *Macera Parkı* Zipline, Ski Room & Equestrian Center under Turkish Civil Code (`TMK Art. 16`)
* **Cross-Domain Collision (`research013` × `research030` × `research036`):**
  * Under **Turkish Civil Code (`4721 Sayılı TMK Madde 16`)**, a person under 18 years old (`< 216 completed calendar months`) lacks full legal capacity (*Tam Fiil Ehliyeti*) to sign a binding liability release or equipment damage indemnity agreement without their parent/legal guardian (*Veli / Vasi*). Allowing a 13-year-old or 16-year-old with an independent wristband to sign the tablet waiver at the Zipline, ATV track, Pony/Horse paddock, or Ski Room renders the waiver legally unenforceable.
* **Architectural Fix Enforced:**
  * Hard database & terminal check: whenever `fn_age_completed_months(companion_dob, CURRENT_DATE) < 216`, the local tablet signature pad locks (`ERR_MINOR_REQUIRES_GUARDIAN_WAIVER_SIGNATURE`) and requires either:
    1. Simultaneous physical NFC tap of the linked **Parent/Guardian DESFire EV3 Wristband** + parent signature at the desk, OR
    2. Remote push-notification waiver signature by the parent inside `Panoptes Super-App` (`APP-03 / APP-08`) authenticated via device biometrics/OTP!

---

### `P3-06` [S0 CRITICAL] Statutory Stamp Tax (*488 Sayılı Damga Vergisi Kanunu — Binde 9.48*) Engine for Commercial B2B, Lease & Subcontractor Contracts
* **Cross-Domain Collision (`research010` × `research028` × `research035` × `research041`):**
  * While consumer *Devre Tatil* contracts signed under TKHK Art. 50 are exempt from Stamp Tax on the consumer copy (**Damga Vergisi Kanunu Tablo II, IV/42**), commercial contracts signed by Narven—including **B2B Tour Operator Contracts (`9.48‰`), Corporate MICE Contracts (`9.48‰`), *Kapalı Sokaklar* Commercial Shop Leases (`1.89‰` base + `9.48‰` if third-party guarantor *Kefil* is signed!), and Construction Subcontractor *Taşeron* Contracts (`9.48‰`)**—are strictly subject to Turkish Stamp Tax and sequential **Damga Vergisi Defteri** logging (`Continuous Taxpayer / Sürekli Mükellefiyet`).
* **Architectural Fix Enforced:**
  * Added `fin_stamp_tax_register` (*Elektronik Damga Vergisi Defteri*) that automatically computes exact Stamp Tax on every commercial contract (`respecting the annual statutory per-paper ceiling / Azami Haddi` and surety multipliers) and feeds the monthly *Damga Vergisi Beyannamesi*.

---

### `P3-07` [S0 CRITICAL] Timeshare Rental Pool (*Kiralama Havuzu*) Dual Tax-Structure Support (`GMSİ 20% Stopaj` vs `Aracılık Hizmet Komisyonu`)
* **Cross-Domain Collision (`research010` × `research033`):**
  * When an individual non-merchant *Devremülk* owner places their week into the Narven Rental Pool, Turkish tax practice requires strict consistency between the consignment contract and the GİB document chain:
    * **Structure A (`Tahsilata Aracılık & Komisyon Modeli`):** Narven acts as the booking/collection intermediary (`GL 329.95 Owner Consignment Clearing`) and issues a `20% KDV` **Rental Management & Marketing Commission e-Arşiv Invoice** + **Turnover Cleaning e-Arşiv Invoice** to the owner, remitting the net balance to the owner's IBAN.
    * **Structure B (`Alt Kiralama / GMSİ Modeli`):** Narven leases the week from the owner via GİB **e-Gider Pusulası**, withholding **20% Income Tax Stopaj (`GVK Art. 94/5-a`)** for declaration on Narven's *Muhtasar Beyanname*.
* **Architectural Fix Enforced:**
  * Both structures are natively supported and governed by `TS_RENTAL_POOL_FISCAL_MODE` in the Constant Panel with full journal and e-Document automation.

---

### `P3-08` [S0 CRITICAL] Offline DESFire EV3 Wristband Purse Synchronization vs Lost-Band Freeze Race Condition (`Double-Spend Window`)
* **Cross-Domain Collision (`research005` × `research026` × `research038`):**
  * In `research005` (`P2-C01`), each wristband carries a bounded offline purse (`max 750 TRY`) for edge resiliency. In `research026`, a parent can tap `[1-Tap Freeze Lost Wristband]` on `APP-03`.
  * **Attack / Failure Vector:** What if a lost wristband is tapped at an temporarily offline outdoor food kiosk during the window before the edge terminal syncs the blacklist, or what if a parent freezes the band right after an offline tap occurred?
* **Architectural Fix Enforced:**
  1. Every POS/Arcade/Vending reader subscribes to a **High-Priority UDP/MQTT Multicast Blacklist Broadcast** on the local LAN (`<50ms` propagation even if the core cloud internet is down).
  2. Every DESFire EV3 transaction increments a monotonic hardware **`Application Transaction Counter (ATC)`** signed by the card's AES-128 key (`CMAC`), distinguishing legitimate pre-freeze offline taps (`timestamp < freeze_requested_at`) from post-freeze attempts.

---

### `P3-09` through `P3-20` [S1 HIGH-SEVERITY] Cross-Domain Operational & Hardware Remediations

| ID | Severity | Cross-Domain Edge Case | Production Fix Enforced in Panoptes |
| :--- | :---: | :--- | :--- |
| **`P3-09`** | **S1** | **Lock-Off Shared Utility Meter (`2+1 Owner` + `1+0 Transient Hotel Guest`)** | If `has_independent_child_submeters = FALSE`, applies heated floor-area (`m²`) $\times$ occupied-hour pro-rata formula capped at KMK daily utility ceiling so owners never pay for hotel guests' usage. |
| **`P3-10`** | **S1** | **Women's Thermal Wing Maintenance vs Unbadged Guest Inside Hammam** | Requires Female Supervisor to tap **3 sequential wall NFC terminals (`SWEEP-1 -> SWEEP-2 -> SWEEP-3`)** from farthest cabin to entrance within 4 minutes before the service door unlocks for an escorted technician. |
| **`P3-11`** | **S1** | **Pro Sports Camp Laundry vs Lithium-Ion GPS Pod Thermal Explosion** | Blocks `OPS-05` washer-extractor start on team kit bags until all player **Catapult/STATSports GPS pods** are scanned into the **Team Charging Dock Matrix (`sports_gps_pod_dock`)**. |
| **`P3-12`** | **S1** | **Smart-Room `TEMPORARY_AWAY` Setback When Grandma/Infant Remains in Apartment** | `TEMPORARY_AWAY_AT_POOL_OR_BUFFET` (`-1.5°C` setback) triggers **only** when `checked_in_companion_count == active_external_zone_wristband_count` **AND** room millimeter-wave/PIR occupancy sensor is clear for `>15m`. |
| **`P3-13`** | **S1** | **Check-Out Smart TV Credential Wipe Failure When TV Is Unplugged/Standby** | If `net_iptv_credential_wipes` does not receive an `ACK_WIPED` callback within 60s of check-out, places a mandatory `TV_FACTORY_RESET_VERIFY` step on the Room Attendant's mobile turnover checklist (`OPS-02`). |
| **`P3-14`** | **S1** | **Ramadan *Sahur* Pre-Dawn Delivery vs `DND` Doorbell Waking Sleeping Babies** | `fnb_sahur_apartment_orders` forces corridor delivery mode to **`SILENT_THERMAL_BOX_DROP + APP_PUSH_ONLY`**, hardware-inhibiting the apartment's KNX doorbell chime between `01:00–06:00 AM`. |
| **`P3-15`** | **S1** | **Ski Room Unreturned Equipment vs Auto-Checkout / Late Bus Return** | Links `ski_equipment_rentals` directly to `FO-06` and `IPTV-05` Express Check-Out; if a guest departs early without returning skis, holds the pre-authorized equipment deposit and alerts Main Gate ANPR security. |
| **`P3-16`** | **S1** | **Subcontractor Workers Eating at Staff Cafeteria Without Cost Deduction** | Contractor turnstile/cafeteria badge taps (`OPS-13`) automatically accumulate per-meal debits in `capex_subcontractor_hakedis.material_and_utility_deduction_try` for automatic month-end *Hakediş* deduction. |
| **`P3-17`** | **S1** | **E-TUYS `0% VAT` Incentivized Asset Scrapped/Transferred Within 5 Years** | `fin_etuys_global_list_items.disposal_lock_until` hard-blocks fixed-asset write-off, sale, or inter-company transfer for `5 years` from acquisition (`KDV Kanunu Art. 13/d` compliance). |
| **`P3-18`** | **S1** | **Villager *e-Müstahsil* Wild Mushroom Purchase Poisoning / Mycologist Sign-Off** | Hard-blocks `WMS-03` acceptance of `FOREST_FORAGED` wild mushrooms (*Kanlıca Mantarı*) unless certified food engineer / mycologist species verification + photo is logged (`ISO 22000 Wild Foraging Gate`). |
| **`P3-19`** | **S1** | **State Protocol `INCOGNITO_ALIAS` Guest Calling `112/999` or Visiting *Revir*** | Life-Safety Override (`Ring 0`): if an incognito guest triggers an emergency call or *Revir* clinical intake, authorized medical/security responders immediately see true blood type, allergies, and identity. |
| **`P3-20`** | **S1** | **Timeshare Owner Selling Deed on Secondary Resale While In-House on a Stay** | `ts_secondary_resale_listings` blocks deed closing transfer date (`devir_tarihi`) from falling inside an active or checked-in usage week, scheduling atomic cutover for `checkout_date + 1`. |

---

## 3. Production PostgreSQL 17 DDL for Phase-3 Statutory & Cross-Domain Guardrails

```sql
-- 1. Statutory Stamp Tax Register (Elektronik Damga Vergisi Defteri — P3-06)
CREATE TABLE fin_stamp_tax_register (
    stamp_tax_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sequential_book_no BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    contract_date DATE NOT NULL,
    contract_domain VARCHAR(32) NOT NULL CHECK (contract_domain IN ('B2B_TOUR_OPERATOR', 'MICE_CORPORATE', 'KAPALI_SOKAKLAR_LEASE', 'CAPEX_SUBCONTRACTOR', 'PROCUREMENT_FRAMEWORK')),
    contract_reference_id UUID NOT NULL,
    counterparty_name VARCHAR(160) NOT NULL,
    counterparty_vkn VARCHAR(11) NOT NULL,
    contract_base_amount_try NUMERIC(16,2) NOT NULL,
    has_ordinary_surety_kefil BOOLEAN NOT NULL DEFAULT FALSE,
    has_joint_surety_muteselsil BOOLEAN NOT NULL DEFAULT FALSE,
    base_tax_rate_per_mille NUMERIC(6,2) NOT NULL,   -- e.g., 9.48 or 1.89
    surety_tax_rate_per_mille NUMERIC(6,2) NOT NULL DEFAULT 0.00, -- e.g., 9.48
    statutory_max_cap_try NUMERIC(16,2) NOT NULL,    -- Annual Damga Vergisi Azami Haddi
    calculated_stamp_tax_try NUMERIC(14,2) NOT NULL,
    declaration_period_ym CHAR(7) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Minor Liability Waiver Parent/Guardian Cryptographic Co-Sign Gate (TMK Art. 16 — P3-05)
CREATE OR REPLACE FUNCTION fn_enforce_minor_guardian_waiver()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_age_months INTEGER;
BEGIN
    SELECT fn_age_completed_months(c.birth_date, CURRENT_DATE)
      INTO v_age_months
      FROM pms_reservation_companions c
     WHERE c.companion_id = NEW.companion_id;

    IF v_age_months < 216 AND (NEW.parent_guardian_companion_id IS NULL OR NEW.guardian_signature_verified = FALSE) THEN
        RAISE EXCEPTION 'ERR_TMK_ART16_MINOR_WAIVER_INVALID: Participant is under 18 years old (% months). A verified Parent/Guardian wristband tap or Super-App biometric signature is legally mandatory.', v_age_months;
    END IF;
    RETURN NEW;
END;
$$;
```
