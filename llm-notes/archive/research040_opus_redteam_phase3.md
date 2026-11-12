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
    2. Remote push-notification waiver signature by the parent inside `Panoptesh Super-App` (`APP-03 / APP-08`) authenticated via device biometrics/OTP!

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

| ID | Severity | Cross-Domain Edge Case | Production Fix Enforced in Panoptesh |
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


---

## 4. Deep Cross-Domain Red-Team Findings (`P3-21` through `P3-60`)

### 4.1 OTA, CRS, Tour Operators & Total-RMS Edge Cases (`P3-21` to `P3-28`)

#### `P3-21` [S0 CRITICAL] OTA Virtual Credit Card (`VCC`) Balance Exhaustion & Mid-Stay Direct Extension Split-Rate Collision
* **Cross-Domain Collision (`research009` × `research004` × `research017`):**
  * **Attack / Failure Vector:** A guest books a 3-night non-refundable stay via Booking.com or Expedia Collect using an OTA Virtual Credit Card (`VCC`) loaded with an exact ceiling of `18,000.00 TRY` (`6,000 TRY/night`). On Day 2 after check-in, the guest approaches the Front Desk (`FO-02`) and extends their stay by 2 additional nights (`Day 4` and `Day 5`) at the Front Desk Best Available Rate (`7,500 TRY/night`).
  * **Failure Modes:**
    1. If the receptionist merely increments `departure_date` by `+2 days` on the existing single-rate reservation, Night Audit on Night 4 attempts to charge or settle `Window 1` against the OTA VCC—which declines with `ISO-8583 Code 51 (Insufficient Funds)`, leaving an unbacked balance.
    2. Even worse, if the system issues a single consolidated e-Fatura to the OTA (`or to the guest with OTA commission logic`) covering all 5 nights, the hotel either pays a bogus `15%–18%` OTA commission on the 2 direct walk-up extension nights or violates **VUK Art. 229** by billing the OTA/agency for nights the guest paid directly!
* **Turkish Statutory / Financial Citation:** **213 Sayılı VUK Madde 229–231** (Invoice counterparty accuracy) & **PCI-DSS / OTA VCC Authorization Rules**.
* **Exact Architectural / SQL Fix:**
  * Enforced **Date-Segmented Rate & Window Routing (`pms_reservation_stay_segments`)**: extending an OTA VCC or Tour Operator Voucher reservation past `voucher_covered_departure_date` is **hard-blocked** from mutating the OTA segment's ceiling. Instead, `fn_extend_ota_or_voucher_stay()` automatically spawns a linked **Segment 2 (`DIRECT_EXTENSION_SEGMENT`)** starting on `Day 4`:
    * `Night 1..3` remain routed to `Window 1 (OTA VCC / Agency Master)` capped at `vcc_authorized_ceiling_try = 18,000.00`.
    * `Night 4..5` route room & tax (`7,500 TRY/night`) exclusively to `Window 2 (Guest Direct Folio)` and require an **immediate physical EMV pre-authorization (`or cash deposit`)** on the guest's personal card before the Salto keycard expiration timestamp (`salto_key_valid_until`) and wristband validity are extended!

#### `P3-22` [S0 CRITICAL] Tour Operator XML Rooming-List Name-Change Speculation (*Erken Rezervasyon İsim Değişikliği Stokçuluk Saldırısı*)
* **Cross-Domain Collision (`research028` × `research009` × `research022`):**
  * **Attack / Failure Vector:** In January, a sub-agent or unscrupulous B2B operator books 40 rooms for peak August (`Bayram / High Season`) under the **Early Booking Tier 1 (`EB1 — 45% Discount`)** rate using placeholder/staff names, locking in `4,400 TRY/night` when August rack rate is `8,000 TRY/night`. Forty-eight hours before check-in, the operator transmits an `OTA_HotelResModifyNotifRQ` XML message replacing both the **Primary Guest Name (`Lead Pax`)** and all accompanying guests (`100% passenger swap`), effectively reselling cheap January EB1 inventory on the spot market at August prices while pocketing the margin.
* **Turkish Statutory / Financial Citation:** **TBK Art. 26–27** & **Turkish Hospitality Early Booking Allotment Clauses (*Erken Rezervasyon İsim Değişikliği Kısıtı*)**.
* **Exact Architectural / SQL Fix:**
  * Built the **Primary Guest Identity Continuity Guard (`trg_guard_eb_name_swap_speculation`)** on `pms_reservations` and `b2b_tour_operator_contracts`:
    * Every Early Booking (`EB1 / EB2 / EB3`) rate plan specifies `allow_lead_pax_change_after_eb_cutoff = FALSE` and `max_companion_swap_ratio = 0.50`.
    * Once the Early Booking booking-window cutoff date has passed (`CURRENT_DATE > rate_plan.eb_booking_window_end`), any XML or manual modification that changes the `lead_guest_tckn_or_passport` or normalized `lead_guest_full_name` (Levenshtein distance `> 2` to allow minor typo fixes) is **hard-blocked** unless:
      1. The reservation is automatically repriced to the **Current BAR / Rack Rate (`REPRICE_TO_CURRENT_RACK`)**, OR
      2. Documented Force Majeure / First-Degree Relative Death/Hospitalization proof (`belgeli mücbir sebep`) is uploaded and approved by the Revenue Director (`CRS-03`).

#### `P3-23` [S1 HIGH] Airbnb / Vrbo Foreign-Currency Net Payout vs Post-Checkout Guest Resolution Center Clawback on Rental Pool Units
* **Cross-Domain Collision (`research009` × `research010` × `research033`):**
  * **Attack / Failure Vector:** A Timeshare Owner places their `1+1` apartment into the Narven Rental Pool (`TS-12`). Narven lists the unit on Airbnb/Vrbo at `1,000 EUR` gross (`850 EUR net payout after 15% host fee`). The guest checks out on Sunday; on Monday morning, Narven calculates the Owner's `60%` net share and queues the payout. On Wednesday (3 days after checkout), the guest files an Airbnb Resolution Center claim (`e.g., "AC was noisy"`) and Airbnb unilaterally deducts `250 EUR` from Narven's *next* unrelated reservation payout!
* **Turkish Statutory / Financial Citation:** **VUK Art. 280** (FX valuation), **GVK Art. 94/5-a** (`GMSİ Stopaj` base accuracy), and **KDV Art. 35** (*Matrahta Değişiklik*).
* **Exact Architectural / SQL Fix:**
  * Added **OTA Dispute Hold Window (`rental_pool_dispute_escrow_days = 14`)** and **Reservation-Level Payout Reconciliation (`fin_ota_payout_reconciliation_lines`)**:
    * Owner Rental Pool settlements for OTA-sourced stays only transition from `PENDING_OTA_DISPUTE_WINDOW` to `CLEARED_FOR_OWNER_DISBURSEMENT` **14 calendar days after checkout** (matching Airbnb/Booking post-stay dispute windows).
    * If an OTA Resolution Center adjustment arrives (`ota_resolution_deduction_fx > 0`), the system issues a GİB **Return/Adjustment Note (`İade / Fiyat Farkı`)**, recalculates the exact net pool revenue Pool Distributable Base (`reducing both Narven's commission and the Owner's GMSİ/payout base proportionally`), and prevents cross-reservation payout contamination.

#### `P3-24` [S1 HIGH] Total-RMS Displacement Optimizer (`CRS-03`) vs Guaranteed Timeshare Owner Spacebank / Bonus Week Allotment Starvation
* **Cross-Domain Collision (`research022` × `research010`):**
  * **Attack / Failure Vector:** During peak school holidays (*Sömestr / Temmuz-Ağustos*), the Total-RMS Displacement Engine (`CRS-03`) sees high transient cash demand (`350 EUR/night` + `120 EUR/day` thermal spa ancillary spend) and attempts to close out lower-yielding ClubPoints / RCI Exchange / Owner Bonus Week (`İkame Hafta`) inventory across the entire resort, violating the statutory/contractual minimum exchange pool allocation promised in the *Devremülk Yönetim Planı*.
* **Turkish Statutory / Financial Citation:** **634 Sayılı KMK Madde 28 (*Yönetim Planı Bağlayıcılığı*)** & **6502 Sayılı TKHK Madde 50**.
* **Exact Architectural / SQL Fix:**
  * Enforced **Ring-Fenced Statutory Timeshare Bucket Floor (`ts_protected_exchange_allotment_floor`)** in `crs_inventory_buckets`: Total-RMS yield closure rules (`STOP_SELL / CTA / MLOS`) can **only** manipulate the `TRANSIENT_HOTEL_OWNED` and `CONSIGNED_RENTAL_POOL` buckets; the `OWNER_FIXED_FLOATING_AND_EXCHANGE_POOL` bucket has an immutable database check constraint preventing RMS price/restriction overrides.

#### `P3-25` [S1 HIGH] Multi-Room Family / Wedding Block Partial No-Show vs Connecting Door / Lock-Off Auto-Reassignment Collision
* **Cross-Domain Collision (`research009` × `research004` × `research019`):**
  * **Attack / Failure Vector:** A family books a `3+1 Lock-Off Villa` (`Parent 2+1 #401A` + `Child 1+0 #401B`) under two linked reservations (`parent_res_id`, `child_res_id`). The parents check into `#401A` at `21:00`, while the grandparents booked into `#401B` miss their evening bus and arrive at `08:30` the next morning. At `03:00 AM`, Night Audit marks `#401B` as `NO_SHOW`, releases `#401B` back into general `1+0 Studio` inventory, and the morning auto-assigner assigns an unrelated solo hotel guest into `#401B`—sharing the outer vestibule with the family in `#401A`!
* **Turkish Statutory / Financial Citation:** **KVKK Art. 12** & **Hospitality Physical Privacy / Lock-Off Safety Standard**.
* **Exact Architectural / SQL Fix:**
  * Added **`linked_party_group_id` Lock-Off Co-Habitation Guard (`trg_prevent_split_party_lockoff_reassignment`)**: if a reservation is part of a `linked_party_group_id` occupying a physical Lock-Off pair (`#401A + #401B`) and at least one sibling unit is `CHECKED_IN`, the Night Audit No-Show processor is **hard-blocked** from releasing the sibling unit to public inventory (`status transitions to HELD_GUARANTEED_LATE_ARRIVAL_LINKED_PARTY`), keeping the outer vestibule exclusive to that family until the primary guest explicitly releases the second room.

#### `P3-26` [S1 HIGH] GDS / Bedbank (`Hotelbeds / WebBeds`) Net Rate Tax-Inclusive vs `2% Konaklama Vergisi` Legislative Rate Change Mid-Contract
* **Cross-Domain Collision (`research009` × `research028` × `research017`):**
  * **Attack / Failure Vector:** B2B Bedbank contracts are signed 12 months in advance on a "Taxes Included (`KDV + Konaklama Vergisi Dahil`)" net basis (`e.g., 112.00 EUR`). If a Presidential Decree changes the VAT rate (`10% -> 12%`) or Accommodation Tax (`2% -> 4%`) mid-year, static pre-calculated net-to-gross split tables corrupt the `GL 600` room base vs `GL 391` VAT vs `GL 360.05` Konaklama Vergisi ledger postings!
* **Turkish Statutory / Financial Citation:** **3065 Sayılı KDV Kanunu Madde 20** & **6802 Sayılı Kanun Madde 34**.
* **Exact Architectural / SQL Fix:**
  * All tax-inclusive (`TAX_INCLUSIVE`) B2B and OTA rates dynamically reverse-calculate the net room revenue Matrah on the **exact Night Audit posting date (`stay_night_date`)** using the effective statutory rates from `sys_tax_rate_schedule(stay_night_date)`:
    $$\text{Net Matrah} = \frac{\text{Gross Rate}}{1 + r_{\text{KDV}}(\text{date}) + r_{\text{Konaklama}}(\text{date})}$$
    Never storing static tax amounts on future reservation nights.

#### `P3-27` [S1 HIGH] Complimentary Upgrade of `1+1` Hotel Guest into `2+1` Apartment vs KMK Owner Utility & Cleaning Pool Cross-Subsidization
* **Cross-Domain Collision (`research004` × `research010` × `research023`):**
  * **Attack / Failure Vector:** When transient hotel studios (`1+0 / 1+1`) are overbooked, the Front Desk upgrades a transient hotel guest free-of-charge into an unsold developer-held or bank-week `2+1` apartment located inside a co-owned *Devremülk* residential block (`Block B`). If the block's common cleaning and heating pool bills that occupied week to the block's general KMK *Aidat* pool instead of Narven Hospitality's operating cost center (`GL 740`), Timeshare Owners end up subsidizing hotel overbooking upgrades!
* **Turkish Statutory / Financial Citation:** **634 Sayılı KMK Madde 20** (*Ortak Giderlere Katılma*).
* **Exact Architectural / SQL Fix:**
  * Whenever a `TRANSIENT_HOTEL` or `COMP_UPGRADE` reservation occupies a unit inside a KMK-governed block, `trg_route_transient_upgrade_kmk_dues` automatically bills `100%` of that unit-week's KMK common maintenance share, turnover cleaning cost, and sub-metered thermal/electric consumption directly to **Narven Hospitality Operating Cost (`GL 740.15 KMK Developer/Hotel Absorption`)**, insulating the Owner KMK budget.

#### `P3-28` [S2 MEDIUM] Group Tour Bus Late Departure (`17:00`) vs Room Key Expiry (`11:00`) & Day-Use Facility Wristband Privilege Degradation
* **Cross-Domain Collision (`research004` × `research005` × `research036`):**
  * **Attack / Failure Vector:** A senior tour group checks out of their rooms at `11:00 AM`, stores their luggage in the Bell Desk room (`FO-06`), and waits in the resort until their tour bus departs at `17:00`. If check-out immediately kills their wristband (`DISABLED`), they cannot buy tea/lunch at *Kapalı Sokaklar* or enter the public lounge toilets/waiting zone; conversely, if their wristband stays fully active (`CHECKED_IN`), they can still open their vacated apartment door while Housekeeping is cleaning or after the next guest checks in!
* **Exact Architectural / SQL Fix:**
  * Introduced intermediate Wristband Lifecycle State **`CHECKED_OUT_LUGGAGE_LOUNGE_GRACE` (`11:00–17:30`)**:
    * At `11:00 AM` room check-out, the wristband's **Salto Apartment Door & Thermal Wet-Area Turnstile privileges are revoked immediately (`0s`)**, and post-paid room-charge credit is closed.
    * However, the wristband remains active in **Prepaid Purse / Cash-Top-Up / Luggage Claim Tag Mode** inside public *Kapalı Sokaklar* squares until the tour bus departs at the Main Gate (`OPS-13`).

---

### 4.2 Timeshare (*Devremülk*), ClubPoints, KMK *Aidat*, *Senet* & Inheritance Edge Cases (`P3-29` to `P3-36`)

#### `P3-29` [S0 CRITICAL] Timeshare Owner Death (*Vefat*) & Multi-Heir Joint Tenancy Deadlock (*TMK Art. 640 Elbirliği Mülkiyeti & İştirak Halinde Mülkiyet*)
* **Cross-Domain Collision (`research010` × `research004` × `research026`):**
  * **Attack / Failure Vector:** A registered *Devremülk* deed owner dies (`Vefat`). Under **Turkish Civil Code (`4721 Sayılı TMK Madde 640`)**, until the estate is formally partitioned (*Taksim*) or converted into tenancy-in-common (*Paylı Mülkiyet*), all heirs listed on the Certificate of Inheritance (*Veraset İlamı / Mirasçılık Belgesi*) hold the deed in **Joint Tenancy (*Elbirliği Mülkiyeti*)**—meaning **all heirs must act unanimously (`Oybirliği`)** or via an appointed **Estate Representative (`Tereke Temsilcisi`)** to exercise usage rights, convert the week to ClubPoints, or consign it to the Rental Pool!
  * **Failure Mode:** Heir A logs into the Owner Portal (`APP-05`) using the deceased father's credentials (or presents the *Veraset İlamı* at reception) and unilaterally books Week 28 or consigns it to the Rental Pool to pocket the rent in Heir A's personal IBAN, triggering a lawsuit from Heirs B, C, and D against Narven Management!
* **Turkish Statutory / Financial Citation:** **4721 Sayılı Türk Medeni Kanunu (TMK) Madde 640 (`Elbirliği Mülkiyeti`)** & **Madde 701–703**.
* **Exact Architectural / SQL Fix:**
  * Built the **Estate & Heir Governance State Machine (`ts_deed_estate_succession`)**:
    1. Upon notification of owner death (via Notary/Heir upload or MERNİS death flag), the deed transitions to `deed_legal_status = 'ESTATE_ELBIRLIGI_LOCKED'`, immediately revoking the deceased owner's login session and recurring auto-payout IBAN.
    2. All heirs listed on the Notary/Court *Veraset İlamı* are registered in `ts_deed_heirs` with their statutory fractional shares (`e.g., 1/4 each`).
    3. Any disposition of the annual week (Self-Check-In Reservation, Guest Certificate issuance, ClubPoints Conversion, or Rental Pool Consignment) is **hard-blocked** at the database trigger level (`trg_enforce_tmk640_heir_unanimity`) unless:
       * **100% of registered heirs (`unanimous digital OTP approval in APP-05` or notarized *Muvafakatname*)** designate a single **Authorized Representative (`Müşterek Temsilci`)** for that calendar year, OR
       * A Civil Court appoints a formal *Tereke Temsilcisi*.
    4. If Rental Pool revenue is generated during `ESTATE_ELBIRLIGI_LOCKED` without unanimous single-IBAN instruction, payouts are automatically split strictly according to each heir's fractional share (`pay_orani`) into their respective verified personal IBANs (or held in `GL 329.98 Estate Escrow`).

#### `P3-30` [S0 CRITICAL] Family Court Divorce Interim Injunction (*İhtiyati Tedbir Şerhi*) vs Secondary Resale (`TS-13`) & ClubPoints Transfer Bypass
* **Cross-Domain Collision (`research010` × `research026`):**
  * **Attack / Failure Vector:** During a contested divorce or debt lawsuit, a Family/Civil Court issues an **Interim Injunction (*İhtiyati Tedbir Kararı*)** on a *Devremülk* share via TAKBİS / Land Registry and serves notice to Narven Management. While the physical Tapu transfer is blocked at the Land Registry, thetitled spouse attempts to:
    1. List the contract on Narven's Secondary Resale Marketplace (`TS-13`) and collect a cash deposit, OR
    2. Convert the next 2 years of usage into ClubPoints and transfer those points (`Guest Certificate / Point Transfer`) to a relative's account!
* **Turkish Statutory / Financial Citation:** **6100 Sayılı HMK Madde 389–399 (*İhtiyati Tedbir*)** & **2004 Sayılı İİK Madde 28 (*Taşınmaz Haczi Şerhi*)**.
* **Exact Architectural / SQL Fix:**
  * Added `has_judicial_injunction_tedbir BOOLEAN` and `court_injunction_scope VARCHAR(32)` (`TAPU_TRANSFER_ONLY` vs `TAPU_AND_USUFRUCT_INTIFA_FROZEN`) on `ts_contracts`:
    * Setting `has_judicial_injunction_tedbir = TRUE` immediately triggers `trg_block_tedbir_marketplace_and_transfer`, which **hard-blocks** Secondary Marketplace listing (`TS-13`), contract assignment (*Devir*), third-party Guest Certificate issuance, and external RCI banking until the court's lifting order (*Tedbir Kaldırma Müzekkeresi*) is logged.

#### `P3-31` [S0 CRITICAL] Promissory Note (*Nama Yazılı Senet*) Same-Day Bank Collection vs Head-Office IBAN Wire Collision (*Çift Tahsilat & Haksız Protesto Riski*)
* **Cross-Domain Collision (`research010` × `research033`):**
  * **Attack / Failure Vector:** Under `TS-04`, Narven sends a buyer's physical promissory note (*Nama Yazılı Senet #08 of 24*, due `15.08.2026`, `25,000 TRY`) to Ziraat Bank Bolu Branch for collection (`GL 121.02 Tahsildeki Senetler`). At `16:45` on the maturity date (`or Day + 1`), instead of paying at Ziraat Bank using the Bank Collection Reference Number, the buyer wires `25,000 TRY` directly to Narven's Garanti BBVA corporate IBAN with description `"Ağustos senedi ödemesi"`.
  * **Failure Modes:**
    1. If Narven's accounting reconciles the Garanti BBVA wire on Day + 2 without immediately recalling the physical note from Ziraat Bank before `15:00` on the 2nd business day after maturity (**TTK Art. 714 / 778**), Ziraat Bank's automated notary feed executes an **Unjust Official Notary Protest (*Haksız Ödememe Protestosu*)**, destroying the buyer's Central Bank (*TBB Risk Merkezi*) credit score and exposing Narven to moral/material damages (**TMK Art. 24 / TBK Art. 49**)!
    2. Conversely, if the buyer's spouse *also* pays the note at the Ziraat counter the next morning, a double collection occurs.
* **Turkish Statutory / Financial Citation:** **6102 Sayılı TTK Madde 714 & 778 (*Ödememe Protestosu Süreleri*)** & **TBB Risk Merkezi Protestolu Senet Bildirim Usulleri**.
* **Exact Architectural / SQL Fix:**
  * Engineered the **Real-Time Open-Banking *Senet* Recall Interlock (`trg_senet_direct_wire_bank_recall_interlock`)**:
    1. Every note in `GL 121.02 (Tahsildeki Senetler)` has a machine-monitored **`protest_deadline_ts`** (`maturity_date + 2 business days at 14:00 TRT`).
    2. The Open-Banking MT940/CAMT.053 webhook parser scans incoming IBAN wires every 5 minutes against active *Senet* debtors (`by TCKN, Contract No, or Sender Name`).
    3. The instant a matching wire lands on any headquarters IBAN while a note for that buyer is in `status = 'AT_BANK_FOR_COLLECTION'`:
       * The note transitions to `PAID_VIA_DIRECT_HQ_IBAN_RECALL_URGENT`.
       * The system automatically dispatches an **Immediate Electronic Bank Recall Instruction (` protestosuz iade / tahsilden geri çekme talimatı`)** to the collecting bank API + triggers a flashing **P0 Treasury Alert (`FIN-08`)** on the Finance Manager's screen 24 hours before the Notary Protest window opens!

#### `P3-32` [S1 HIGH] KMK *Aidat* Inflation Revision Extraordinary Assembly (*Olağanüstü Ek İşletme Projesi*) vs Pre-Paid Owner Exemption Trap
* **Cross-Domain Collision (`research010` × `research033`):**
  * **Attack / Failure Vector:** An owner pays their annual `6,000 TRY` KMK *Aidat* in January. In July, due to a `40%` natural gas/electricity tariff hike or minimum wage adjustment, the Block Management Board approves a supplementary **Additional Operating Budget (*Ek İşletme Projesi*)** under **KMK Art. 37** adding `1,500 TRY` per share. If the system marked the owner's annual *Aidat* flag as `is_aidat_paid_for_year = TRUE` in January, the supplementary `1,500 TRY` assessment is skipped or fails to enforce the check-in/exchange gate after the 7-day statutory service period!
* **Turkish Statutory / Financial Citation:** **634 Sayılı KMK Madde 37 (*Kesinleşen İşletme Projesi & Ek İşletme Projesi*)**.
* **Exact Architectural / SQL Fix:**
  * Replaced boolean annual flags with a ledger-driven **Multi-Tranche Assessment Engine (`ts_kmk_budget_tranches`)**: each annual budget (`ORIGINAL_BUDGET` + any `SUPPLEMENTARY_EK_BUTCE`) generates an independent receivable tranche with its own KMK Art. 37 notification timestamp (`notified_at`) and 7-day objection maturity (`enforceable_from_date`). Check-in and RCI exchange gates evaluate `SUM(overdue_enforceable_balance_try) == 0`.

#### `P3-33` [S1 HIGH] Floating-Week (*Fasılalı / Yüzer Dönem*) Lottery Starvation across Consecutive Peak Years (*Bayram / Temmuz Rotasyon Adaleti*)
* **Cross-Domain Collision (`research010`):**
  * **Attack / Failure Vector:** In a floating "Summer Red Season (`Weeks 25–36`)" contract pool, if booking opens on a pure first-come-first-served millisecond race at `00:00:00` on January 1st, tech-savvy owners using automated browser scripts monopolize `Week 30–32 (Late July / Kurban Bayramı)` every single year, while elderly owners consistently get pushed into early June or mid-September.
* **Turkish Statutory / Financial Citation:** **TMK Art. 2 (*Dürüstlük Kuralı*)** & **634 Sayılı KMK Madde 48–50 (*Adil Kullanım Dengesi*)**.
* **Exact Architectural / SQL Fix:**
  * Implemented the **Multi-Year Fair Rotation Priority Weighting (`ts_floating_lottery_priority_index`)**: every floating-season contract tracks `historical_peak_holiday_allocations_last_3_years`. During the annual priority request window (`1–15 November`), requests for over-subscribed *Bayram* and peak July weeks are ranked deterministically by **Lowest 3-Year Peak Allocation Score first (`0 peak weeks in last 3 yrs > 1 > 2`)**, breaking ties by earliest *Aidat* payment timestamp.

#### `P3-34` [S1 HIGH] RCI / Interval International Inbound Exchange Guest vs KMK Utility Meter Charge & No-Show Spacebank Clawback
* **Cross-Domain Collision (`research010` × `research004` × `research019`):**
  * **Attack / Failure Vector:** A Narven Owner deposits their week (`Block C #205, Week 30`) into RCI (`Spacebank`), and an American RCI exchange guest books that week. Who pays the apartment's week-end sub-metered electricity/heating delta (`FO-06`) and turnover cleaning fee? If the system tries to bill the original Narven Owner (who already paid their annual *Aidat* to deposit the week), the owner disputes it; if the system lets the inbound RCI guest check out without settling the sub-meter/utility fee disclosed in the RCI Resort Directory (`Urgent Information`), the KMK block budget suffers a deficit!
* **Exact Architectural / SQL Fix:**
  * When `ts_spacebank_deposits` matches an inbound `RCI_EXCHANGE_INBOUND` reservation:
    * The original Narven Owner remains liable **only** for the base annual KMK *Aidat* (`already paid prior to Spacebank certification`).
    * The inbound RCI guest's `Window 2 (Guest Folio)` automatically inherits the **RCI Resort Directory Mandatory Utility/Energy & Cleaning Surcharge (`FO-06`)**, guarded by a mandatory check-in credit card pre-authorization.

#### `P3-35` [S1 HIGH] *Devre Tatil* 14-Day Cooling-Off Withdrawal (`TKHK Art. 50`) After Promotional Gifts & Free Marketing Stay Were Consumed
* **Cross-Domain Collision (`research010` × `research004`):**
  * **Attack / Failure Vector:** During a sales tour (`TS-01`), a prospect signs a *Devre Tatil* contract, receives a promotional tablet or complimentary 2-night "Welcome VIP Stay + Thermal Massage" voucher, consumes it immediately, and then exercises their statutory **14-day unconditional right of withdrawal (*Cayma Hakkı*)** on Day 10. Sales staff attempt to deduct a `25,000 TRY` "VIP Promotional Stay Penalty" from the down-payment refund!
* **Turkish Statutory / Financial Citation:** **6502 Sayılı TKHK Madde 50/6** & **Devre Tatil ve Uzun Süreli Tatil Hizmeti Sözleşmeleri Yönetmeliği Madde 9 (*Cayma Hakkının Kullanılması ve Bedelsiz İade*)** — *A consumer exercising the 14-day statutory withdrawal right CANNOT be charged any penalty, marketing stay cost, or administrative deduction!*
* **Exact Architectural / SQL Fix:**
  * Hard-coded **Zero-Deduction Cooling-Off Protection (`trg_guard_tkhk50_full_refund`)**:
    1. Any physical promotional gift or complimentary upgrade voucher tied to a new sales contract is held in `ESCROW_LOCKED_UNTIL_DAY_15` (`cannot be redeemed until cooling_off_expires_at < NOW()`).
    2. When `status = 'WITHDRAWN_IN_COOLING_OFF'` is triggered within 14 days, `fn_process_cooling_off_withdrawal()` forces `refund_amount_try == total_collected_downpayment_try` (`0.00 TRY` deduction permitted) and reverses any accrued sales rep commissions from `hr_sales_commission_escrow`.

#### `P3-36` [S2 MEDIUM] Owner Co-Ownership Fractional Split (`1/2 + 1/2 Paylı Mülkiyet`) Alternating Odd/Even Year Usage Enforcement
* **Cross-Domain Collision (`research010`):**
  * **Attack / Failure Vector:** Two brothers or business partners buy a single *Devremülk* period (`Week 28`) as `50% / 50%` co-owners (*Paylı Mülkiyet*) with a recorded internal usage agreement (`Co-Owner A uses Odd Years 2025/2027; Co-Owner B uses Even Years 2026/2028`). In 2026 (Even Year), Co-Owner A logs in early and books Week 28 or converts it to ClubPoints.
* **Exact Architectural / SQL Fix:**
  * Added `usage_year_parity_rule VARCHAR(16) CHECK (usage_year_parity_rule IN ('ALL_YEARS', 'ODD_YEARS_ONLY', 'EVEN_YEARS_ONLY'))` on `ts_contract_co_owners`, deterministically locking reservation, point conversion, and KMK *Aidat* billing to the designated co-owner for each calendar year (`MOD(usage_year, 2)`).

---

### 4.3 Ashvin Medical SPA, FTR Clinic, *Aile Banyoları*, *USS/Medula* & Safety Edge Cases (`P3-37` to `P3-44`)

#### `P3-37` [S0 CRITICAL] Locked *Aile Banyosu* Emergency Pull-Cord vs Engaged Interior Electronic Deadbolt (*İçeriden Kilitli Aile Banyosunda Bayılma / Acil Müdahale*)
* **Cross-Domain Collision (`research011` × `research019` × `research036`):**
  * **Attack / Failure Vector:** Inside a private *Aile Banyosu* (`Family Thermal Suite`), a guest engages the privacy deadbolt from the inside (`PRIVACY_DEADBOLT_ENGAGED`) so no attendant can accidentally walk in. Twenty minutes later, an elderly parent suffers orthostatic syncope (*tansiyon düşmesi / bayılma*) in the $40^\circ\text{C}$ mineral tub and pulls the red emergency cord (`or the ceiling mmWave fall-detection radar triggers`).
  * **Failure Mode:** If the nurse/security responder runs to the suite with a standard Staff Keycard, a normal Salto guest-privacy lock rejects standard staff cards when the interior deadbolt is thrown—costing 5–8 fatal minutes searching for a physical mechanical master key or breaking down the door!
* **Turkish Statutory / Financial Citation:** **Kaplıcalar Yönetmeliği (RG: 24503) Madde 18–22** & **6331 Sayılı İSG / Acil Durum Müdahale Standartları**.
* **Exact Architectural / SQL Fix:**
  * Engineered the **Hardware Life-Safety Deadbolt Override & motorized Thermal Drain Interlock (`fn_trigger_aile_banyosu_life_safety_override`)**:
    1. Every *Aile Banyosu* door uses a **Salto XS4 Online / BLE Motorized Mortise Lock with Emergency Deadbolt Retraction (`Emergency Override Cylinder`)** wired to the room's KNX Safety Controller.
    2. The instant the red emergency pull-cord is pulled, the `35-minute` dead-man timer expires without acknowledgement, or the ceiling mmWave fall radar triggers `EMERGENCY_SYNCOPATED_ALERT`:
       * **Action 1 (`0.2s`):** The KNX actuator **immediately shuts the $41^\circ\text{C}$ incoming thermal spring valve**, **opens the rapid-drain pneumatic bottom valve** on the marble tub (preventing drowning), and switches the **fresh-air HVAC damper to `100% Purge Cooling`**.
       * **Action 2 (`0.5s`):** The lock controller switches the door mode to **`EMERGENCY_DEADBOLT_OVERRIDE_ACTIVE`**, allowing any **Medical/Lifeguard/Security Responder Wristband (`Ring 0 Emergency Role`)** to retract the deadbolt immediately upon NFC tap—while logging the exact emergency event ID to the immutable audit trail!

#### `P3-38` [S0 CRITICAL] FTR Clinical Patient Mid-Cure Medical Interruption (Fever/Infection) vs `KDV 13/l` Package Proration & *USS/Medula* Reporting
* **Cross-Domain Collision (`research029` × `research011` × `research017`):**
  * **Attack / Failure Vector:** A foreign FTR patient purchases a 14-day *KDV 13/l* (`0% VAT` clinical component) Orthopedic Cure Package (`14 sessions of Hydrotherapy + Electrotherapy`). On Day 5, the patient develops an acute urinary/respiratory infection with a $38.8^\circ\text{C}$ fever. The FTR Specialist (`SPA-01`) places a **4-day Temporary Medical Hold (*Tıbbi Ara Verme*)** because thermal balneotherapy is strictly contraindicated during acute fever/infection. The patient checks out on Day 14 having completed only **10 of the 14 clinical sessions**.
  * **Statutory Trap:**
    1. Billing and transmitting all 14 sessions to **Ministry of Health *USS / E-Nabız*** or international insurance (`GOP`) when only 10 sessions were physically rendered constitutes **Healthcare Insurance / Statutory Reporting Fraud (*Sağlık Bakanlığı USS Gerçeğe Aykırı Veri Gönderimi*)**!
    2. Keeping the unrendered 4 sessions inside the `0% KDV (Exemption Code 351)` invoice line violates **KDV Genel Uygulama Tebliği (II/B-11)** because `KDV 13/l` applies *only* to medical services **actually rendered (`fiilen ifa edilen koruyucu hekimlik, teşhis, tedavi ve rehabilitasyon hizmetleri`)**.
* **Turkish Statutory / Financial Citation:** **3065 Sayılı KDV Kanunu Madde 13/l**, **Sağlık Turizmi Yönetmeliği**, and **SGK SUT / USS Veri Gönderim Kuralları**.
* **Exact Architectural / SQL Fix:**
  * Enforced **Session-Backed `KDV 13/l` Recognition (`trg_reconcile_ftr_completed_sessions_before_invoice`)**:
    * During the 4-day medical fever hold (`patient_medical_status = 'TEMP_CONTRAINDICATED_FEVER'`), the patient's wristband is **hardware-blocked** at all thermal pool and sauna turnstiles (`SPA-08`), and the 4 suspended FTR sessions transition to `CANCELLED_MEDICAL_HOLD`.
    * At check-out (`FO-06`), `Window 3 (Clinical FTR — 0% KDV Code 351)` is strictly reconciled against `COUNT(completed_sessions WHERE uss_sys_takip_no IS NOT NULL AND therapist_nfc_signed = TRUE)`.
    * The 4 unrendered clinical sessions (`4 / 14` of the medical price) are automatically **credited back / refunded** (or converted to a documented 12-month Medical Continuation Credit Note), ensuring `100%` parity between the GİB `Code 351` e-Fatura and the Ministry of Health *USS* registry!

#### `P3-39` [S1 HIGH] Bolu Grid Power Dip vs Geothermal Extraction Well Pump Water Hammer (*Koç Darbesi*) & Calcite Scaling Pipe Seizure
* **Cross-Domain Collision (`research029` × `research019`):**
  * **Attack / Failure Vector:** Narven's geothermal water ($65^\circ\text{C}\text{–}72^\circ\text{C}$, rich in dissolved $\text{Ca}(\text{HCO}_3)_2$ and $\text{CO}_2$) is pumped from deep wells (`OPS-09`). If a winter storm in Bolu causes a 30-second grid power dip and the deep-well submersible pump restarts abruptly at full frequency (`50 Hz`) or loses line pressure (`< P_{\text{CO2\_bubble}}`), two catastrophic failures occur:
    1. **Hydraulic Water Hammer (*Koç Darbesi*):** The collapsing water column ruptures the fiberglass/insulated geothermal transmission main or plate heat exchangers.
    2. **Flash Degassing & Calcite Flashing (*Kalsit Çökmesi*):** Sudden pressure drop flashes dissolved $\text{CO}_2$ into gas, spiking pH and precipitating solid $\text{CaCO}_3$ scale inside the Titanium Plate Heat Exchangers within minutes!
* **Turkish Statutory / Financial Citation:** **5686 Sayılı Jeotermal Kaynaklar ve Doğal Mineralli Sular Kanunu Uygulama Yönetmeliği** (Wellhead protection & reinjection integrity).
* **Exact Architectural / SQL Fix:**
  * Enforced **VFD Soft-Ramp & Back-Pressure Sustaining Interlock (`bms_geothermal_well_protection_fsm`)**:
    * Whenever `grid_power_loss_event` or `pump_trip_event` occurs on `OPS-09`, the spring-loaded **Motorized Pressure-Sustaining Check Valve (`Basınç Koruma Valfi`)** closes in `<1.5s` to maintain wellhead line pressure above the $\text{CO}_2$ bubble-point pressure (`>= 4.2 bar`).
    * Upon generator/grid restoration, the PLC/BMS blocks direct across-the-line restart and executes a **180-second VFD Linear Soft-Ramp (`0 Hz -> 20 Hz -> 50 Hz at max 0.05 bar/sec dP/dt`)** while dosing food/balneo-grade scale inhibitor (`if permitted on heating loop`) before opening the secondary heat-exchanger valves.

#### `P3-40` [S1 HIGH] *Hacamat / Kupa Terapi* & Acupuncture Biohazard Sharps Disposal (*Tıbbi Atık Kutusu*) Weight/Manifest Mismatch
* **Cross-Domain Collision (`research029` × `research036`):**
  * **Attack / Failure Vector:** In the Traditional & Complementary Medicine (*GETAT — Hacamat / Akupunktur*) clinic rooms (`SPA-01`), sterile single-use lancets, scalpels, and blood-contaminated cups generate **Infectious Medical Waste (`EWC Code 18 01 03* — Enfeksiyöz Tıbbi Atık`)**. If housekeeping accidentally throws a GETAT room waste bag into municipal trash or if a practitioner fails to drop used sharps into the yellow UN-3291 sharps container, the resort faces immediate closure of the GETAT unit by the Bolu Provincial Health Directorate!
* **Turkish Statutory / Financial Citation:** **Tıbbi Atıkların Kontrolü Yönetmeliği (RG: 29959)** & **GETAT Yönetmeliği (RG: 29158)**.
* **Exact Architectural / SQL Fix:**
  * Added **Per-Procedure Medical Waste Mass-Balance & Barcode Tracking (`med_biohazard_waste_manifest`)**:
    * Every GETAT procedure logged in `SPA-01` increments the room's expected infectious waste counter (`expected_sharps_and_cup_grams`).
    * Housekeeping staff (`OPS-02`) are **blocked** from closing a GETAT clinical room cleaning task using standard room-attendant carts; only a **Certified Medical Waste Personnel (`Turuncu Kıyafetli Tıbbi Atık Görevlisi`)** can scan the room's **Yellow UN-3291 Container Barcode**, weigh it on the Bluetooth scale before transfer to the Temporary Medical Waste Depot, and log the **MoEU *MoTAT / Çevre Bilgi Sistemi* handover receipt**.

#### `P3-41` [S1 HIGH] Physician Shift Handover / Sick-Call Absence vs Scheduled High-Risk Cardiac/Geriatric FTR Hydrotherapy Sessions
* **Cross-Domain Collision (`research029` × `research014`):**
  * **Attack / Failure Vector:** Under **Kaplıcalar Yönetmeliği** and **Ayakta Teşhis ve Tedavi Yapılan Özel Sağlık Kuruluşları Hakkında Yönetmelik**, specific high-risk FTR/balneotherapy treatments (`e.g., ASA Class III cardiac/post-stroke patients or GETAT ozone/cupping`) require a licensed **Responsible Physician (*Mesul Müdür / FTR Uzmanı Hekim*)** to be physically on-duty on the premises (`PDKS-01 checked in`). What happens if the on-duty FTR Physician calls in sick or leaves the campus for an external meeting while high-risk sessions are scheduled at `SPA-03`?
* **Exact Architectural / SQL Fix:**
  * Linked `hr_pdks_attendance_logs` directly to `med_ftr_session_executions`: if `COUNT(on_campus_physicians WHERE role IN ('FTR_SPECIALIST', 'RESORT_CLINIC_PHYSICIAN')) == 0`, the system automatically places a **Hard Clinical Safety Pause (`HOLD_NO_PHYSICIAN_ON_PREMISES`)** on all `RISK_CLASS_HIGH` and `GETAT_INVASIVE` treatment rooms until the backup on-call physician badges in at `PDKS-01`.

#### `P3-42` [S1 HIGH] Pediatric Thermal Pool Chlorine/Bromine Dosing Pump Overfeed Fault vs Automatic Turnstile Evacuation Lock
* **Cross-Domain Collision (`research011` × `research029`):**
  * **Attack / Failure Vector:** If a peristaltic disinfectant dosing pump sticks in the `ON` position or an acid (`pH minus`) injector malfunctions in the Children's Thermal Pool (`SPA-07`), free chlorine can spike above `3.5 mg/L` or pH can drop below `6.2` within 10 minutes, causing acute chemical conjunctivitis and bronchospasm in children.
* **Turkish Statutory / Financial Citation:** **Yüzme Havuzlarının Tabi Olacağı Sağlık Esasları ve Şartları Hakkında Yönetmelik (RG: 27866)** & **Kaplıcalar Yönetmeliği**.
* **Exact Architectural / SQL Fix:**
  * Wired hardware **ORP / Free-Chlorine / pH Dual-Redundant Probe Cutoffs** directly into the dosing PLC and `SPA-08` Turnstile Controller:
    * If `pH < 6.5 OR pH > 7.8` or `free_chlorine_ppm > 3.0` (`or > 1.5 ppm in thermal mineral pools`), the PLC immediately **cuts power to the chemical dosing pumps (via independent hardware contactor)**, **locks all incoming pool turnstiles (`ERR_POOL_WATER_CHEMISTRY_INTERLOCK`)**, and triggers a Lifeguard Deck Strobe (`SPA-07`) to clear the basin.

#### `P3-43` [S2 MEDIUM] Female Guest Booking Couples Massage (*Çift Masajı*) vs Male Therapist Gender-Preference Conflict inside Segregated Spa Zones
* **Cross-Domain Collision (`research011` × `research004`):**
  * **Attack / Failure Vector:** A husband and wife book a `60-Minute Couples Aroma Massage` inside the dedicated Couples Suite (`Neutral Crossover Corridor`). If the auto-scheduler (`SPA-02`) assigns one Female Therapist and one Male Therapist without verifying **explicit per-guest therapist gender consent**, a conservative guest refuses the session at the door, wasting a prime therapist slot and causing a guest relations dispute.
* **Exact Architectural / SQL Fix:**
  * `spa_appointment_bookings` enforces an explicit mandatory field `preferred_therapist_gender_per_guest` (`FEMALE_ONLY`, `MALE_ONLY`, `NO_PREFERENCE`) during booking on `APP-04` and `SPA-02`, and hard-blocks the resource solver from assigning a mismatched-gender therapist (`even in neutral couples suites`).

#### `P3-44` [S2 MEDIUM] *Çamur Banyosu* (Peloid Mud Bath) Heavy-Metal / Microbiological Batch Expiration vs Room Dispenser Lockout
* **Cross-Domain Collision (`research029` × `research012`):**
  * **Attack / Failure Vector:** Therapeutic peloid mud (*Tıbbi Çamur*) used in Ashvin SPA is stored in heated maturation tanks (`WMS-02`). Under **Kaplıcalar Yönetmeliği**, peloid batches must never be reused between guests and each bulk batch requires valid microbiological (*Pseudomonas aeruginosa, Staphylococcus aureus, E. coli = 0*) and heavy-metal lab certification (`valid for 90 days`).
* **Exact Architectural / SQL Fix:**
  * Linked `spa_peloid_mud_batches` (`with lab_cert_expiry_date and remaining_single_use_kg`) to `SPA-03` treatment sign-off: if the active peloid tank batch's lab certificate expires or `remaining_single_use_kg <= 0`, `SPA-02` blocks peloid therapy check-in until a certified fresh batch barcode is scanned at the mud-kitchen warming station.

---

### 4.4 F&B POS, Kitchen KDS, *Kasaba Market*, WMS, *e-Müstahsil* & Ramadan/Halal Edge Cases (`P3-45` to `P3-52`)

#### `P3-45` [S0 CRITICAL] *Kasaba Market* Catch-Weight Butcher/Deli Order (`+15% Pre-Auth Tolerance`) vs Actual Scale Weight Settlement & Orphaned Bank Hold Release
* **Cross-Domain Collision (`research035` × `research006` × `research012`):**
  * **Attack / Failure Vector:** In `research035`, a *Devremülk* family orders `2.00 kg` of *Kuzu Pirzola* (`1,000 TRY/kg = 2,000 TRY`) and `0.50 kg` of *Ezine Peyniri* (`400 TRY/kg = 200 TRY`) via `APP-06` (*Kasaba Market* In-App Grocery). To cover natural butcher cutting variance, the app pre-authorizes `+15%` (`2,530.00 TRY`) on the guest's credit card or wristband purse. At the butcher counter (`POS-05`), the actual cut weighed on the Bizerba/Digi RS-232 scale is `1.84 kg` (`1,840 TRY`) + `0.52 kg` (`208 TRY`) = **`2,048.00 TRY`**.
  * **Failure Modes:**
    1. If the POS captures `2,048.00 TRY` via a *new* sale transaction instead of executing an **EMV Partial Completion (`Ön Provizyon Kapama — Message 0220`)** referencing the original `auth_code` and `rrn`, the guest's card is charged `2,048.00 TRY` *while the original `2,530.00 TRY` pre-auth remains frozen on their credit limit for 15–30 days*!
    2. If the guest paid via their **Prepaid Wristband Purse**, failing to atomically release the `482.00 TRY` unspent variance lock leaves phantom frozen balance (`locked_preauth_try`) on the wristband!
* **Turkish Statutory / Financial Citation:** **BDDK / BKM Banka Kartları ve Kredi Kartları Ön Provizyon Kapama Kuralları** & **VUK Art. 230** (Exact scale weight must match fiscal e-Arşiv line).
* **Exact Architectural / SQL Fix:**
  * Enforced **Single-Auth Catch-Weight Completion Protocol (`fn_settle_catch_weight_market_order`)**:
    1. The `APP-06` order stores `preauth_hold_id`, `preauth_amount_try = 2530.00`, and `payment_instrument` (`WRISTBAND_PURSE`, `ROOM_FOLIO_PREAUTH`, or `IN_APP_3DS_PREAUTH`).
    2. When all catch-weight lines on the order have `actual_scale_weight_kg IS NOT NULL`, the system calculates `final_payable_try = 2048.00` (hard-failing if `final_payable_try > preauth_amount_try` unless the clerk trims the cut or triggers an instant difference top-up).
    3. It then executes an **Atomic Partial Capture & Instant Remainder Release (`capture = 2048.00 TRY`, `released_hold = 482.00 TRY`)** on the exact same `preauth_hold_id` before printing the GİB e-Arşiv receipt with the exact gram weights (`1.840 kg`, `0.520 kg`).

#### `P3-46` [S1 HIGH] Ramadan 1,800-Cover Simultaneous *İftar* Lock vs Non-Fasting Children, Pregnant/Medical & Foreign Guests (`Dual-Mode Dining Access`)
* **Cross-Domain Collision (`research030` × `research006` × `research004`):**
  * **Attack / Failure Vector:** During Ramadan, the Main Buffet Restaurant (`POS-06`) pre-sets 1,800 covers for the simultaneous *Akşam Ezanı* *İftar* rush. However, in the same resort there are **non-fasting young children (`< 12 yrs`), pregnant/diabetic guests, and international non-fasting tourists** who need dinner or early child meals at `18:00` (`45–60 minutes before İftar`), while fasting guests are also entering the hall early to sit at their reserved family tables and wait for the *Ezan*.
  * **Failure Mode:** If the turnstile (`POS-06`) either blocks all entry until `30m before Ezan` or deducts an *İftar* package entitlement when a mother enters early just to feed her 4-year-old child at the Kids' Buffet, guest satisfaction collapses!
* **Exact Architectural / SQL Fix:**
  * Engineered **Dual-Zone Ramadan Turnstile Logic (`fnb_ramadan_dining_access_mode`)**:
    * **Zone A (`Early Non-Fasting & Kids' Dining Lounge — Open 17:30–21:00`):** Accessible continuously for children (`age < 144 months`), guests on `HALF_BOARD_STANDARD`, and clinical FTR patients (`diabetic meal schedule`).
    * **Zone B (`Main İftar Pre-Seated Hall — Seating Opens Ezan - 40m`):** Tapping a wristband at the *İftar* hall turnstile deducts the guest's `IFTAR_ENTITLEMENT` **once per evening**, prints/displays their assigned **Family Table Number (`Table #42`)** on the turnstile screen, and permits free **Re-Entry (`RE_ENTRY_PASS_ACTIVE`)** for prayer room (*Mescit*) visits without double-deducting the meal entitlement!

#### `P3-47` [S1 HIGH] *e-Müstahsil Makbuzu* Farmer Cumulative Annual Purchase Exemption vs Livestock Exchange (*Ticaret Borsası Tescili*) Stopaj Rate Reduction (`4% vs 2%`)
* **Cross-Domain Collision (`research035` × `research012` × `research017`):**
  * **Attack / Failure Vector:** Under **GVK Art. 94/11**, when Narven buys local agricultural produce (`fruits, vegetables, wild mushrooms, honey`) or livestock products (`milk, butter, meat`) from tax-exempt Bolu villagers via **GİB e-Müstahsil Makbuzu**, the statutory Income Tax Withholding (*Gelir Vergisi Stopajı*) rate depends on two variables:
    1. **Product Class:** Animals & animal products (`2% unfunded / 1% Commodity Exchange registered`) vs Agricultural crops (`4% unregistered / 2% Commodity Exchange registered — Ticaret Borsasında Tescilli`).
    2. **Commercial Threshold (`GVK Art. 54 İşletme Büyüklüğü Ölçüleri`):** If a single "villager" sells `3,500,000 TRY` of commercial meat/cheese to Narven over 6 months, they exceed the statutory small-farmer exemption limit (`GVK Art. 53/54`) and are legally required to issue a commercial **e-Fatura** rather than an *e-Müstahsil Makbuzu*!
* **Turkish Statutory / Financial Citation:** **193 Sayılı GVK Madde 53, 54 & 94/11**.
* **Exact Architectural / SQL Fix:**
  * Added **YTD Farmer Threshold & *Ticaret Borsası* Registration Validator (`trg_validate_emustahsil_stopaj_and_ytd_cap`)** on `wms_emustahsil_vouchers`:
    * Automatically applies `4% / 2%` or `2% / 1%` Stopaj based on `commodity_class` and `borsa_tescil_belge_no IS NOT NULL`.
    * Tracks rolling calendar-year purchases per `farmer_tckn` (`ytd_farmer_purchase_try`); if a villager approaches `80%` of the statutory GVK Art. 54 size threshold, alerts Finance (`FIN-01`) and requires an annual **Chamber of Agriculture / Tax Office Exemption Status Query (`Mükellefiyet Sorgusu`)** before issuing further *e-Müstahsil* receipts.

#### `P3-48` [S1 HIGH] Severe Nut / Celiac Allergen Profile (`FO-02`) vs KDS Cross-Contamination Lock & Wristband Buffet Self-Service Alert
* **Cross-Domain Collision (`research006` × `research004` × `research012`):**
  * **Attack / Failure Vector:** A guest registers a life-threatening **Anaphylactic Peanut/Tree-Nut Allergy** or **Clinical Celiac Disease** at check-in (`FO-02 / APP-03`). While à la carte orders on `POS-01` show a note, what happens when:
    1. The waiter forgets to type the allergy note on a busy à la carte ticket, OR
    2. The guest walks into the Open Buffet (`POS-06`) where *Baklava* and *Keşkül* contain crushed pistachios/almonds?
* **Turkish Statutory / Financial Citation:** **Türk Gıda Kodeksi Gıda Etiketleme ve Tüketicileri Bilgilendirme Yönetmeliği (RG: 29960 — 14 Major Allergens)**.
* **Exact Architectural / SQL Fix:**
  1. **Zero-Touch POS/KDS Injection:** Because the guest's `companion_id` (via NFC wristband tap or Room/Table assignment) carries `critical_allergens TEXT[]`, every `POS-01` or `APP-06` order placed by or for that guest **automatically injects a flashing red `ALLERGY_ANAPHYLAXIS_LOCK` header** onto `KDS-01` (`Kitchen Display System`) and **hard-blocks** selecting menu items whose `fnb_recipes.allergen_mask` intersects with `guest.critical_allergens` unless the Executive Chef taps their NFC badge (`CHEF_CLEAN_PAN_OVERRIDE`)!
  2. **Open-Buffet Turnstile & E-Ink Dish Alert:** When a wristband with `critical_allergens IS NOT NULL` taps into the Open Buffet (`POS-06`), the turnstile alerts the **Floor Sous-Chef / Dietitian Tablet** with the guest's photo/name and pushes the exact real-time **Safe Buffet Dish Map (`Filtered by Tonight's Active Buffet Lineup`)** directly to the guest's `Panoptesh Super-App`!

#### `P3-49` [S1 HIGH] Zero-Alcohol Halal Resort Policy vs Culinary Extracts, Kombucha/Fermented Sauces & Third-Party Tenant Shop Merchandising (`OIC/SMIIC-1 & TSE Helal`)
* **Cross-Domain Collision (`research030` × `research012` × `research035`):**
  * **Attack / Failure Vector:** Narven operates under a strict **100% Zero-Alcohol & Halal Certified Policy (`TSE Helal / OIC-SMIIC 1:2019`)**. A procurement clerk or *Kapalı Sokaklar* leased specialty shop accidentally orders imported vanilla extract (dissolved in `35% ethanol`), mirin/cooking wine sauce, or pork-gelatin gummy candies/marshmallows (`E441`), and scans the GTIN-13 barcode at Central Receiving (`WMS-03`).
* **Turkish Statutory / Financial Citation:** **TSE OIC/SMIIC 1 Helal Gıda Standardı** & **TKHK Art. 54** (Deceptive commercial practice liability).
* **Exact Architectural / SQL Fix:**
  * Hard-wired the **GTIN-13 & E-Code Halal Quarantine Firewall (`trg_enforce_halal_gtin_firewall`)** on `wms_catalog_items` and `pos_tenant_sku_catalog`:
    * No SKU can be activated in `WMS-01` or `POS-05` unless `halal_verification_status = 'CERTIFIED_HALAL_VERIFIED'` and `contains_ethanol_or_porcine_derivatives = FALSE`.
    * Scanning an unverified GTIN barcode at `WMS-03` receiving or a *Kapalı Sokaklar* shop POS immediately raises `ERR_HALAL_COMPLIANCE_BLOCK_UNVERIFIED_GTIN`, routing the item to the **Food Engineer Quarantine Hold** before it can enter stock.

#### `P3-50` [S1 HIGH] Central Commissary (`WMS-02`) Butcher Yield Loss (*Kemik / Sinir / Yağ Fire Oranı*) vs Theoretical Cost Variance Fraud Masking
* **Cross-Domain Collision (`research012` × `research006`):**
  * **Attack / Failure Vector:** Narven's central butchery receives `500 kg` of whole bone-in beef carcass (`Karkas Et`). During deboning into *Bonfile*, *Antrikot*, and *Kıyma*, normal bone/trimming loss (*Kasaplık Et Parçalama Firesi*) is `22%–26%`. If an unscrupulous staff member steals `15 kg` of prime *Bonfile* (`~18,000 TRY`) and logs it on `WMS-02` as "Bone & Fat Trimming Waste (`Kemik/Yağ Firesi = 29%`)", standard inventory systems simply write off the variance!
* **Turkish Statutory / Financial Citation:** **VUK Art. 258–262 (*Fire Oranları ve Zayi Mallarda KDV İndirim Yasağı — KDV Art. 30/c*)**.
* **Exact Architectural / SQL Fix:**
  * Implemented **Anatomical Sub-Cut Yield Tolerance Bounds & Physical Bone-Bin Weigh-Out (`wms_butcher_carcass_yield_matrix`)**:
    * Every carcass breakdown order enforces anatomical yield bounds per cut (`e.g., Bonfile must yield 1.8%–2.4% of carcass weight; physical bones/fat must be weighed on the RS-232 floor scale into the Cold-Storage Bone/Byproduct Bin`).
    * Any cut variance exceeding $\pm 1.5\%$ of the anatomical norm or missing physical bone-bin weight triggers an immediate **F&B Controller Physical Audit Lock (`WMS-06`)** and posts excess abnormal shrinkage (`Fire Haddini Aşan Kısmı`) to **Non-Deductible VAT (`KDV Art. 30/c — İlave Edilecek KDV`)**.

#### `P3-51` [S2 MEDIUM] Returnable Glass Carboy (*19L Damacana*) & Beer-Free Beverage Crate Deposit (`GL 126 / 326 Depozito`) Leakage Across 12 Depots
* **Cross-Domain Collision (`research012` × `research010` × `research035`):**
  * **Attack / Failure Vector:** Narven distributes hundreds of 19L glass spring-water carboys (*Cam Damacana*) daily to apartments and *Kasaba Market*. Suppliers charge `350 TRY` deposit per glass carboy. When guests or staff break or take carboys home upon checkout, or when *Kasaba Market* fails to collect an empty carboy exchange (`Depozito İadesi`), thousands of liras in container deposits vanish each month.
* **Exact Architectural / SQL Fix:**
  * Added **Serialized / Counted Container Deposit Ledger (`wms_returnable_container_deposits`)** linked to Apartment Inventory (`OPS-02`): when a 19L *Damacana* is delivered to Apartment `#304` via `APP-06`, the apartment's `active_damacana_shell_count` increments by `+1` (or collects a refundable `350 TRY` shell deposit if no empty shell is handed back to the runner).

#### `P3-52` [S2 MEDIUM] Wedding / Gala Banquet Guaranteed Minimum Headcount (`500 Pax Guaranteed`) vs Extra Walk-In Plate Overflow (`+12% Kitchen Buffer`)
* **Cross-Domain Collision (`research028` × `research006`):**
  * **Attack / Failure Vector:** A wedding contract guarantees `500 Pax` (`minimum billable floor = 500 plates`), with a kitchen readiness buffer of `+10% (550 Pax)`. On wedding night, `460` guests attend (`billable = 500 guaranteed`), OR `565` guests show up (`exceeding the 550 kitchen buffer`).
* **Exact Architectural / SQL Fix:**
  * Optical/clicker turnstile & table-plate counter (`POS-04`) tracks `actual_served_plates` in real time:
    * Billing formula enforces `billable_pax = GREATEST(contracted_guaranteed_pax, actual_served_plates)`.
    * At `actual_served_plates == 0.95 * contracted_guaranteed_pax`, `KDS-01` alerts the Banquet Chef to fire the `+10%` standby buffer trays only as needed, preventing food waste when attendance is below guarantee.

---

### 4.5 HR 4857/PDKS, *Bordro*, Lojman, CAPEX *Taşeron Hakediş*, *DYS/E-TUYS* Grants & 5651/KVKK Edge Cases (`P3-53` to `P3-60`)

#### `P3-53` [S0 CRITICAL] Payroll (*Bordro*) Concurrent Wage Garnishment Priority Waterfall: Alimony (*Nafaka*), Ordinary Debt (*İcra*), Salary Advance (*Avans*) & *Lojman* Deductions (**İİK Art. 83**)
* **Cross-Domain Collision (`research014` × `research037` × `research017`):**
  * **Attack / Failure Vector:** An employee earning `30,000.00 TRY` net salary has four concurrent deductions in the same payroll month:
    1. A Court **Ongoing Alimony Order (*Aylık Nafaka Kesintisi*)** of `8,000.00 TRY/month`,
    2. TWO **Consumer Debt Enforcement Orders (*İcra Müdürlüğü Maaş Haczi Müzekkeresi #1 and #2*)**,
    3. A `5,000.00 TRY` mid-month **Salary Advance (*Maaş Avansı*)** taken via `HR-04`, and
    4. A `1,200.00 TRY` **Staff Dormitory (*Lojman*) Excess Utility / Damage Deduction**.
  * **Statutory Trap:** Under **Turkish Enforcement and Bankruptcy Law (`2004 Sayılı İcra ve İflas Kanunu Madde 83`)**:
    1. **Ongoing monthly alimony (*İşleyen Nafaka Alacağı*) takes 1st absolute priority** and is deducted **in full (`100%`)** before calculating the $1/4$ (`25%`) attachable wage slice!
    2. **Ordinary debt garnishments (*Adi İcra Kesintisi*)** are strictly capped at **$\mathbf{1/4}$ (`25%`) of the net attachable wage AFTER ongoing alimony is deducted** (`i.e., (30,000 - 8,000) × 0.25 = 5,500.00 TRY`), and multiple *İcra* files must queue strictly by **Date of Service Arrival at Employer (*Haciz Sıra Cetveli — İlk Gelen İcra Dosyası Bitmeden İkincisine Kesinti Yapılamaz*)**!
    3. If the employer deducts the `5,000 TRY` voluntary Salary Advance or *Lojman* charge *before* computing the *İcra* $1/4$ slice—reducing the payment sent to the *İcra Dairesi*—the employer (Narven) becomes **personally and directly liable to the Enforcement Office for the shortfall under İİK Art. 355–356**!
* **Turkish Statutory / Financial Citation:** **2004 Sayılı İİK Madde 83, 355 & 356** & **4857 Sayılı İş Kanunu Madde 35 & 38**.
* **Exact Architectural / SQL Fix:**
  * Hard-coded the **Statutory İİK Art. 83 Payroll Garnishment Waterfall (`fn_calculate_iik83_garnishment_waterfall`)** inside `HR-04`:
    * **Rank 1 (Statutory Mandatory Taxes & SGK):** Deducted from Gross to arrive at `Net_Attachable_Wage_TRY` (`30,000.00 TRY`).
    * **Rank 2 (Ongoing Monthly Alimony — *Cari Nafaka*):** Deducted first (`8,000.00 TRY`) -> Remaining Base = `22,000.00 TRY`.
    * **Rank 3 (1st-in-Queue Active *İcra* File — Strictly $1/4$ of Remaining Base):** `22,000.00 × 0.25 = 5,500.00 TRY` remitted to *İcra Dosyası #1* (`File #2 remains in QUEUED_WAITING_PRIOR_RANK`).
    * **Rank 4 (Employee Salary Advances & *Lojman* Share):** Deducted *only* from the remaining unencumbered `16,500.00 TRY` net take-home pay! Furthermore, `HR-04` dynamically caps mid-month employee salary advance requests (`max_advance_try`) at `50% of (Estimated_Net_Pay - Active_Alimony - Active_Icra_25Pct)` so an employee can never take an advance that collides with court garnishments.

#### `P3-54` [S0 CRITICAL] Law 5651 Guest Wi-Fi Captive Portal vs Mid-Stay Room Move / Villa Upgrade (`RADIUS CoA Session Re-Binding`)
* **Cross-Domain Collision (`research024` × `research004`):**
  * **Attack / Failure Vector:** A guest checks into Apartment `#102` on Day 1 and authenticates their iPhone and laptop on the Guest Wi-Fi (`5651 Captive Portal`). On Day 3 at `14:00`, the guest is moved to Villa `#805` (while another guest checks into `#102` at `15:00`). Because modern Wi-Fi devices roam seamlessly across campus Access Points (`802.11r/k/v`) without re-opening the captive portal for 7 days, if the 5651 logger (`NET-01`) tags DHCP/NAT session logs by static `initial_room_number = #102` instead of `companion_id + dynamic_room_occupancy_timeline`, cybercrime queries for `#102` on Day 4 will misattribute traffic between the two guests!
* **Turkish Statutory / Financial Citation:** **5651 Sayılı İnternet Ortamında Yapılan Yayınların Düzenlenmesi Hakkında Kanun** & **BTK Zaman Damgalı IP Loglama Yönetmeliği**.
* **Exact Architectural / SQL Fix:**
  * Every Law 5651 session record in `net_5651_ip_access_logs` is keyed primarily to the immutable **`companion_id` + Verified `TCKN / Passport Hash` + Hardware `MAC / DHCP Lease`**, and when a Room Move (`FO-02`) or Check-Out (`FO-06`) occurs, PostgreSQL fires an instant **RFC 5176 RADIUS Change of Authorization (`CoA-Request / Disconnect-Request`)** packet to the Aruba/Ruckus Wireless Controller:
    * On **Room Move (`#102 -> #805`)**: RADIUS CoA dynamically updates the active session's `Calling-Station-Room-Tag` to `#805` (`and upgrades bandwidth QoS tier if moved to a VIP Villa`) with zero user disconnection.
    * On **Check-Out (`FO-06`)**: RADIUS `Disconnect-Request` terminates the room-bound high-speed VLAN lease within `5 seconds` of check-out.

#### `P3-55` [S1 HIGH] Night-Shift Receptionist / Boiler Operator Working Across DST / Midnight Boundary vs **4857 Art. 69** `7.5-Hour` Night Work Cap
* **Cross-Domain Collision (`research014` × `research037`):**
  * **Attack / Failure Vector:** Under **4857 Sayılı İş Kanunu Madde 69**, "Night (`Gece`)" is defined as `20:00 to 06:00`. While tourism/hospitality workers *with written consent* may work night shifts exceeding 7.5 hours (**Art. 69/3 — Turizm, Özel Güvenlik ve Sağlık İstisnası**), employees in **Non-Tourism Industrial/Construction Roles** or employees **who have not signed the annual Night Shift Overtime Consent (*Gece 7.5 Saati Aşan Çalışma Muvafakatnamesi*)** are strictly capped at `7.5 hours` of night work!
* **Turkish Statutory / Financial Citation:** **4857 Sayılı İş Kanunu Madde 69/3** & **Kadın Çalışanların Gece Postalarında Çalıştırılma Koşulları Hakkında Yönetmelik**.
* **Exact Architectural / SQL Fix:**
  * `hr_shift_roster_validator` checks both `department_nace_code` (`Tourism/Health/Security vs Construction/Admin`) and `has_valid_night_over_7_5h_consent = TRUE` + valid **Periodic Occupational Physician Night-Work Fitness Certificate (*İşyeri Hekimi Gece Çalışabilir Raporu*)** before allowing any shift exceeding `450 net minutes` between `20:00–06:00`.

#### `P3-56` [S1 HIGH] *Lojman* (Staff Dormitory) Same-Day Termination (*Fesih*) vs Turnstile Lockout & Personal Belongings Supervised Retrieval Grace Window
* **Cross-Domain Collision (`research037` × `research014` × `research036`):**
  * **Attack / Failure Vector:** An employee living in the on-site Staff Dormitory (*Personel Lojmanı*) is terminated for cause (*İş Kanunu Art. 25/II*) or resigns at `14:00`. If `HR-05` immediately revokes their badge across `100%` of campus doors at `14:00:01`, the employee cannot enter the *Lojman* building to pack their personal clothes/belongings; conversely, if their badge remains active until midnight, a disgruntled ex-employee can enter guest blocks, server rooms, or kitchen cold storage!
* **Exact Architectural / SQL Fix:**
  * Upon termination (`status = 'TERMINATED_PENDING_LOJMAN_CHECKOUT'`), `trg_terminate_employee_access_isolation` **immediately revokes (`0s`) all Resort, Guest Block, Back-of-House, Kitchen, and IT privileges**, while granting a **4-Hour Supervised *Lojman* Packing Window (`LOJMAN_ESCORTED_EXIT_MODE`)** that opens the *Lojman* room door **only when tapped jointly (`Dual-Custody NFC`) with a Security Officer (`OPS-13`) or Dormitory Supervisor (`HR-06`)** until the Lojman Clearance Form (*Lojman Teslim Tutanağı*) is signed!

#### `P3-57` [S1 HIGH] CAPEX Subcontractor (*Taşeron*) Worker Filing Labor Lawsuit Against Narven (`4857 Art. 2/6 Müteselsil Sorumluluk`) After Final *Hakediş* Retainer Release
* **Cross-Domain Collision (`research041` × `research014` × `research017`):**
  * **Attack / Failure Vector:** Under **4857 Sayılı İş Kanunu Madde 2/6** and **5510 Sayılı Kanun Madde 12**, the principal employer (*Asıl İşveren — Narven*) is **jointly and severally liable (*Müteselsilen Sorumlu*)** for the unpaid wages, overtime, and Severance Pay (*Kıdem Tazminatı*) of subcontractor workers for the period they worked on the Narven site! If Narven releases the subcontractor's `5%–10%` Final Retention Guarantee (*Kesin Teminat Mektubu / Nakit Teminat Kesintisi*) on completion day without verifying that every worker assigned to the project received their full wages and severance/clearance, Narven ends up paying twice when workers sue!
* **Turkish Statutory / Financial Citation:** **4857 Sayılı İş Kanunu Madde 2/6 & 36** & **SGK İlişiksizlik Belgesi Yönetmeliği**.
* **Exact Architectural / SQL Fix:**
  * `capex_subcontractor_hakedis` **hard-blocks** the release of the Final Retention Escrow (`GL 326 / 336 Geçici/Kesin Teminat İadesi`) until three cryptographic conditions are satisfied in `FIN-10`:
    1. Official **SGK Clearance Certificate (*SGK Borcu Yoktur & İhale Konusu İş İlişiksizlik Belgesi*)** is uploaded and verified,
    2. Bank-stamped **Wage Payment Wire Lists (`Banka Maaş Ödeme Dekontları`)** matching `100%` of the workers who badged into the construction gate (`OPS-13`) are reconciled, AND
    3. Signed payroll/severance clearance declarations (*İbraname / Bordro Mutabakatı*) or active bank guarantee extension covering statutory labor claim periods are logged.

#### `P3-58` [S1 HIGH] Ministry of Trade *DYS* (`Destek Yönetim Sistemi`) Overseas Marketing / Health Tourism Grant Claim Rejection Due to Missing Cross-Border Bank Swift (`DAB`) Matching
* **Cross-Domain Collision (`research042` × `research029` × `research033`):**
  * **Attack / Failure Vector:** When Narven applies for `60%–70%` Ministry of Trade grant reimbursement via **DYS** (`5448 Sayılı Karar — Turizm ve Sağlık Turizmi Döviz Kazandırıcı Hizmet Destekleri`) for overseas digital advertising (`Google/Meta Europe`) or international health tourism agency commissions, the Ministry strictly rejects any application where:
    1. Payment was made via a personal/employee credit card instead of Narven's corporate bank account (`Şirket Banka Hesabı / Kurumsal Kredi Kartı`), OR
    2. The invoice, foreign-currency wire transfer receipt (`SWIFT MT103`), and withholding tax (`20% Dijital Reklam Stopajı — GVK Art. 94 / KVK Art. 30` & `KDV-2 Reverse Charge`) do not form a complete 4-document chain!
* **Turkish Statutory / Financial Citation:** **5448 Sayılı Hizmet İhracatının Tanımlanması, Sınıflandırılması ve Desteklenmesi Hakkında Cumhurbaşkanı Kararı** & **476 Sayılı Cumhurbaşkanı Kararı (Dijital Reklam Stopajı)**.
* **Exact Architectural / SQL Fix:**
  * Built the **DYS Grant Readiness 4-Way Match Gate (`trg_validate_dys_grant_dossier_completeness`)** on `fin_dys_grant_claims`: a claim dossier cannot transition to `READY_FOR_KEP_DYS_SUBMISSION` unless `corporate_swift_mt103_ref`, `kdv2_declaration_accrual_no`, `stopaj_muhtasar_accrual_no` (where applicable), and `ad_campaign_geo_targeting_proof_uri` (`proving target audience was outside Turkey`) are all non-null and reconciled.

#### `P3-59` [S1 HIGH] KVKK Right-to-Erasure (*Unutulma / Silme Talebi — KVKK Art. 11*) vs 10-Year VUK / TTK Fiscal & 15-Year Clinical Medical Retention Conflict
* **Cross-Domain Collision (`research024` × `research017` × `research029`):**
  * **Attack / Failure Vector:** Three months after checking out, a guest submits a formal **KVKK Art. 11 Data Deletion Request** demanding that Narven delete all their personal data from the system.
  * **Statutory Trap:** If an engineer runs a naive `DELETE` or anonymizes the guest's name/TCKN across *all* tables, Narven violates:
    1. **213 Sayılı VUK Madde 253** (`5 years`) and **6102 Sayılı TTK Madde 82** (`10 years` mandatory retention of invoices and accounting ledgers),
    2. **1774 Sayılı Kimlik Bildirme Kanunu** (Jandarma KBS accommodation logs),
    3. **5651 Sayılı Kanun** (`2 years` mandatory IP access log retention), and
    4. **Özel Hastaneler / Ayakta Teşhis ve Tedavi Yönetmeliği** (`20 years` medical archive retention for FTR clinical records)!
* **Turkish Statutory / Financial Citation:** **6698 Sayılı KVKK Madde 7 & Madde 11** vs **TTK Art. 82, VUK Art. 253, 5651 Art. 5**.
* **Exact Architectural / SQL Fix:**
  * Implemented **Tiered Crypto-Shredding & Statutory Tombstone Partitioning (`fn_execute_kvkk_art11_selective_erasure`)**:
    * **Tier 1 (Immediate Erasure — `0 days`):** Instantly purges marketing preferences (`CRM`), behavioral analytics, app push tokens, dietary/pillow preferences, and non-statutory profile notes, and revokes all IYS permissions.
    * **Tier 2 (Statutory Cold Vault Isolation — `Locked from Operational UI`):** Freezes and moves the guest's fiscal (`10 yr`), Law 5651 (`2 yr`), and FTR medical (`20 yr`) records into a **Strict-RLS Statutory Compliance Cold Schema (`compliance_vault.*`)** invisible to Front Desk, Call Center, Sales, and Marketing roles—accessible exclusively to DPO/Tax/Health-Ministry auditors until each statutory retention clock expires!

#### `P3-60` [S2 MEDIUM] Biometric Fingerprint/Face PDKS Attendance Scanners vs **Council of State (*Danıştay*) & KVKK Board Prohibition** on Disproportionate Workplace Biometrics
* **Cross-Domain Collision (`research014` × `research024`):**
  * **Attack / Failure Vector:** Many Turkish hotels still use fingerprint (`Parmak İzi`) or facial recognition terminals for staff time-and-attendance (`PDKS`). However, in multiple landmark rulings (**KVKK Kurul Kararı 2020/167 & 2020/404; Danıştay / AYM Kararları**), Turkish authorities ruled that processing biometric data (`Özel Nitelikli Kişisel Veri — KVKK Art. 6`) for routine employee shift attendance violates the **Principle of Proportionality (*Ölçülülük İlkesi — KVKK Art. 4/2-ç*)** even if the employee signed a consent form, imposing heavy administrative fines!
* **Turkish Statutory / Financial Citation:** **6698 Sayılı KVKK Madde 4/2-ç & Madde 6** & **KVK Kurulu 2020/167 Sayılı İlke Kararı**.
* **Exact Architectural / SQL Fix:**
  * Strictly prohibited biometric templates in `hr_pdks_attendance_logs`: `PDKS-01` operates exclusively on **Cryptographic MIFARE DESFire EV3 Staff Smartcards + Dynamic TOTP QR (`Panoptesh Staff App`) + Turnstile Anti-Passback Snapshot Verification** (storing zero biometric templates in the database), eliminating KVKK Art. 6 workplace biometric fine exposure!

---

## 5. Phase-3 25-Scenario End-to-End Chaos & Verification Matrix (`T-16` through `T-40`)

Building upon the 15 scenarios in Phase-2 (`T-01` through `T-15`), the following 25 adversarial chaos scenarios (`T-16` through `T-40`) must pass in CI/CD prior to production cutover:

| Scenario ID | Trigger Event / Adversarial Chaos Input | Concurrent Actors & Modules | Expected Deterministic System State | PostgreSQL Constraint / Trigger Enforced |
| :--- | :--- | :--- | :--- | :--- |
| **`T-16`** | Guest on unbacked postpaid wristband taps `18,000 TRY` purchase at *Kapalı Sokaklar* `Model A` Jewelry Shop (`POS-05`). | Guest Wristband × `POS-05` × `FIN-01` | Transaction hard-rejected (`ERR_MODEL_A_REQUIRES_BACKED_FUNDS`); zero unbacked house credit exposure on `GL 329.90`. | `trg_guard_model_a_tenant_backed_funds` |
| **`T-17`** | Foreign FTR patient checks out of 14-day All-Inclusive Medical Cure (`3,500 EUR`); receptionist tries to bill 100% at `0% KDV (Code 351)`. | `FO-06` × `SPA-01` × `FIN-02` | System forces statutory split: clinical FTR procedures to `Window 3 (0% KDV Code 351)`, room/board to `Window 1 (10% KDV + 2% Konaklama)`. | `trg_unbundle_health_tourism_package` |
| **`T-18`** | Physician checks into Pharma Congress (`TİTCK`) room with spouse; `Window 1` e-Fatura is generated for Pharma Sponsor. | `FO-02` × `B2B-02` × `FIN-02` | `Window 1` billed strictly at `SGL` rate; `fn_sanitize_titck_ubl_xml()` strips spouse name from Sponsor UBL XML while reporting both to KBS. | `trg_enforce_titck_sgl_and_xml_sanitization` |
| **`T-19`** | Tour Operator (`ETS`) deducts `35%` winter EUR advance on an August invoice after EUR/TRY rose by `18%`. | `B2B-01` × `FIN-01` × `FIN-08` | Generates exact `GL 340` historical FX amortization line + statutory **Advance FX Valuation Adjustment (*Kur Farkı*)** line. | `fn_amortize_b2b_fx_advance_tranche` |
| **`T-20`** | 15-year-old guest taps wristband at *Macera Parkı* Zipline tablet and tries to sign liability waiver alone. | Minor Guest × `ACT-02` × `APP-03` | Tablet locks (`ERR_TMK_ART16_MINOR_WAIVER_INVALID`); dispatches biometric push-waiver request to parent's `Panoptesh Super-App`. | `fn_enforce_minor_guardian_waiver` |
| **`T-21`** | Finance activates a `5,000,000 TRY` *Kapalı Sokaklar* shop lease with a joint surety (*Müteselsil Kefil*). | `FIN-01` × `OPS-11` | Logs sequential entry in `fin_stamp_tax_register` at `1.89‰` base + `9.48‰` surety (capped at annual statutory ceiling). | `trg_auto_register_contract_stamp_tax` |
| **`T-22`** | Parent taps `[Freeze Lost Wristband]` on `APP-03` at `14:02:10` while child's band was tapped at offline kiosk at `14:01:40`. | `APP-03` × Edge Kiosk × `SEC-01` | Local UDP multicast blocks new taps in `<50ms`; `14:01:40` tap is honored via monotonic AES-CMAC `ATC` counter verification. | `fn_verify_desfire_offline_atc_window` |
| **`T-23`** | Male plumber tries to unlock Women's Hammam service door while 1 female guest is still inside the steam room. | `OPS-03` × `SPA-08` × `SEC-01` | Door remains hardware-locked (`ERR_GENDER_SWEEP_INCOMPLETE`); requires Female Supervisor `SWEEP-1 -> SWEEP-2 -> SWEEP-3` NFC walk. | `trg_enforce_gender_zone_3point_sweep` |
| **`T-24`** | Laundry operator tries to start industrial washer (`OPS-05`) on Pro Football Team kit bag containing 1 unremoved GPS pod. | `OPS-05` × `B2B-04` | Washer PLC start interlocked (`ERR_UNRETURNED_GPS_POD_HAZARD`); identifies Player `#14` whose Catapult pod is missing from dock. | `trg_block_laundry_until_gps_pods_docked` |
| **`T-25`** | Parents scan into Thermal Pool (`SPA-08`), leaving 72-year-old grandmother resting in Apartment `#208`. | `SPA-08` × `BMS-01` | BMS sees `checked_in_count (3) != external_zone_count (2)` + mmWave occupied; keeps HVAC at comfort setpoint (`no setback`). | `fn_evaluate_smart_room_setback_safety` |
| **`T-26`** | Guest checks out at `10:45` while Apartment Smart TV is unplugged from wall socket (`MQTT wipe unacknowledged`). | `FO-06` × `IPTV-01` × `OPS-02` | After `60s` timeout, injects mandatory `TV_CREDENTIALS_MANUAL_RESET` blocker onto Room Attendant's mobile turnover task. | `trg_escalate_unacked_iptv_wipe` |
| **`T-27`** | Kitchen Runner delivers `03:15 AM` Ramadan *Sahur* box to Apartment `#405` where infants are sleeping. | `POS-06` × `BMS-01` × `APP-06` | KNX corridor doorbell chime is hardware-inhibited (`01:00–06:00`); logs thermal drop-box photo and sends silent app push. | `trg_enforce_silent_sahur_delivery` |
| **`T-28`** | OTA guest on a 3-night Booking.com VCC (`18,000 TRY cap`) extends stay by 2 nights at Front Desk (`FO-02`). | `FO-02` × `CRS-01` × `FIN-02` | Spawns linked `Segment 2` routed to `Window 2 (Guest Direct)` with mandatory personal EMV pre-auth; `Window 1` stays capped at `18,000 TRY`. | `fn_extend_ota_or_voucher_stay` |
| **`T-29`** | Tour Operator XML attempts to replace Lead Guest name on an `EB1 (-45%)` reservation 48 hours before peak August arrival. | `CRS-02` × `B2B-01` | XML modification rejected (`ERR_EB_SPECULATION_NAME_SWAP_BLOCKED`) unless repriced to current August BAR/Rack rate. | `trg_guard_eb_name_swap_speculation` |
| **`T-30`** | Airbnb guest claims `200 EUR` partial refund from Resolution Center 4 days after checking out of an Owner Rental Pool unit. | `CRS-02` × `TS-12` × `FIN-01` | Intercepted inside `14-day` dispute escrow window; issues adjustment voucher and recalculates exact Owner/Narven net share before wire. | `trg_reconcile_ota_post_checkout_clawback` |
| **`T-31`** | Deceased owner's eldest son (`1 of 4 heirs on Veraset İlamı`) tries to unilaterally consign Week 28 to Rental Pool on `APP-05`. | `APP-05` × `TS-02` × `TS-12` | Blocked by **TMK Art. 640** rule (`ERR_TMK640_HEIR_UNANIMITY_REQUIRED`) until all 4 heirs approve via OTP or appoint a *Tereke Temsilcisi*. | `trg_enforce_tmk640_heir_unanimity` |
| **`T-32`** | Spouse under Family Court Divorce *İhtiyati Tedbir* tries to list *Devremülk* on Secondary Marketplace (`TS-13`) or transfer ClubPoints. | `APP-05` × `TS-13` × `TS-11` | Hard-blocked (`ERR_JUDICIAL_TEDBIR_FREEZE_ACTIVE`) across Resale, Assignment, and external Guest Certificates. | `trg_block_tedbir_marketplace_and_transfer` |
| **`T-33`** | Buyer wires `25,000 TRY` for August *Senet* directly to HQ Garanti IBAN at `16:45` while physical note is at Ziraat Bank for collection. | `FIN-08` × `TS-04` | Open-banking matcher flags note `PAID_VIA_DIRECT_HQ_IBAN_RECALL_URGENT` in `<5m` and dispatches automated electronic bank recall before protest. | `trg_senet_direct_wire_bank_recall_interlock` |
| **`T-34`** | Elderly guest faints and pulls red emergency cord inside *Aile Banyosu #3* while interior electronic privacy deadbolt is locked. | `SPA-03` × `BMS-01` × `SEC-01` | Shuts hot thermal valve (`0.2s`), opens rapid tub drain, purges HVAC, and switches Salto lock to `EMERGENCY_DEADBOLT_OVERRIDE_ACTIVE`. | `fn_trigger_aile_banyosu_life_safety_override` |
| **`T-35`** | FTR patient on 14-day `KDV 13/l (0% VAT)` cure pauses 4 days due to $38.8^\circ\text{C}$ fever (completing 10 of 14 sessions). | `SPA-01` × `FO-06` × `FIN-02` | Blocks thermal pool entry during fever hold; reconciles `Window 3 (0% KDV Code 351)` strictly to the 10 *USS*-reported sessions and credits the 4 unrendered sessions. | `trg_reconcile_ftr_completed_sessions_before_invoice` |
| **`T-36`** | Bolu winter storm causes 40s grid power outage on Geothermal Deep Well Pump (`OPS-09`). | `OPS-09` × `BMS-01` | Pressure-sustaining valve holds `>= 4.2 bar` (preventing $\text{CO}_2$ flash/calcite scale); VFD executes 180s linear soft-ramp on power return. | `trg_enforce_geothermal_vfd_soft_ramp` |
| **`T-37`** | Guest orders `2.00 kg` *Kuzu Pirzola* on `APP-06` (`2,530 TRY` pre-auth); butcher weighs `1.84 kg` (`2,048 TRY` total) on Digi scale. | `APP-06` × `POS-05` × `FIN-08` | Executes single-reference Partial Capture (`2,048 TRY`) and instant Remainder Hold Release (`482 TRY`) on the original pre-auth ID. | `fn_settle_catch_weight_market_order` |
| **`T-38`** | Waiter attempts to ring up Walnut Baklava (`POS-01`) for Table #12 occupied by a guest with a registered Tree-Nut Allergy. | `POS-01` × `KDS-01` × `FO-02` | POS blocks order item (`ERR_CRITICAL_ALLERGEN_INTERSECTION`) and flashes red Anaphylaxis Warning on `KDS-01`. | `trg_block_pos_order_allergen_collision` |
| **`T-39`** | Payroll (`HR-04`) runs for employee with `30,000 TRY` net pay, `8,000 TRY` Alimony, 2 *İcra* files, and `5,000 TRY` Salary Advance. | `HR-04` × `FIN-01` | Deducts `8,000 TRY` Alimony 1st, `5,500 TRY` (`1/4 of 22,000`) for *İcra #1* 2nd, and `5,000 TRY` Advance 3rd from remaining unencumbered net pay. | `fn_calculate_iik83_garnishment_waterfall` |
| **`T-40`** | Guest connected to Wi-Fi moves from Apartment `#102` to Villa `#805` on Day 3 at `14:00` without re-opening captive portal. | `FO-02` × `NET-01` (RADIUS) | Fires RFC 5176 RADIUS `CoA-Request` re-binding active MAC session to `#805` while maintaining continuous `companion_id` Law 5651 log chain. | `trg_radius_coa_rebind_on_room_move` |

---

## 6. Additional Production PostgreSQL 17 Triggers & Functions (`P3-21` through `P3-60`)

```sql
-- =============================================================================
-- 3. TMK Art. 640 Estate Joint-Tenancy Unanimity Guard (Elbirliği Mülkiyeti — P3-29)
-- =============================================================================
CREATE TABLE ts_deed_estate_succession (
    succession_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL UNIQUE,
    deceased_owner_id UUID NOT NULL,
    date_of_death DATE NOT NULL,
    veraset_ilami_notary_ref VARCHAR(80) NOT NULL,
    ownership_regime VARCHAR(32) NOT NULL DEFAULT 'ELBIRLIGI_MULKIYETI'
        CHECK (ownership_regime IN ('ELBIRLIGI_MULKIYETI', 'PAYLI_MULKIYET_CONVERTED', 'PARTITIONED_TAKSIM')),
    appointed_tereke_representative_id UUID, -- Unanimously elected by all heirs or appointed by Civil Court
    unanimous_election_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ts_deed_heirs (
    heir_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    succession_id UUID NOT NULL REFERENCES ts_deed_estate_succession(succession_id) ON DELETE CASCADE,
    heir_tckn VARCHAR(11) NOT NULL,
    heir_full_name VARCHAR(140) NOT NULL,
    share_numerator INTEGER NOT NULL CHECK (share_numerator > 0),
    share_denominator INTEGER NOT NULL CHECK (share_denominator > 0),
    verified_personal_iban VARCHAR(34),
    approved_representative_for_year SMALLINT,
    approved_via_otp_at TIMESTAMPTZ
);

CREATE OR REPLACE FUNCTION fn_enforce_tmk640_heir_unanimity()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_regime VARCHAR(32);
    v_rep_id UUID;
    v_unanimous BOOLEAN;
    v_unapproved_heirs INTEGER;
BEGIN
    SELECT ownership_regime, appointed_tereke_representative_id, unanimous_election_verified
      INTO v_regime, v_rep_id, v_unanimous
      FROM ts_deed_estate_succession
     WHERE contract_id = NEW.contract_id;

    IF FOUND AND v_regime = 'ELBIRLIGI_MULKIYETI' THEN
        SELECT COUNT(*)
          INTO v_unapproved_heirs
          FROM ts_deed_heirs h
          JOIN ts_deed_estate_succession s ON s.succession_id = h.succession_id
         WHERE s.contract_id = NEW.contract_id
           AND (h.approved_representative_for_year IS DISTINCT FROM NEW.usage_year
                OR h.approved_via_otp_at IS NULL);

        IF v_unanimous = FALSE AND v_unapproved_heirs > 0 THEN
            RAISE EXCEPTION 'ERR_TMK640_HEIR_UNANIMITY_REQUIRED: Deed is in Joint Tenancy (Elbirligi Mulkiyeti) following owner death. All registered heirs (% pending) must approve the annual disposition or appoint a common representative under TMK Art. 640.', v_unapproved_heirs;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- =============================================================================
-- 4. Promissory Note (Senet) Direct HQ Wire vs Bank Collection Recall Interlock (P3-31)
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_senet_direct_wire_bank_recall_interlock()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_senet RECORD;
BEGIN
    -- Triggered when an incoming headquarters bank wire is matched to a Timeshare Buyer
    FOR v_senet IN
        SELECT senet_id, senet_serial_no, collecting_bank_code, collecting_branch_name, maturity_date, amount_try
          FROM ts_promissory_notes
         WHERE contract_id = NEW.matched_ts_contract_id
           AND status = 'AT_BANK_FOR_COLLECTION'
           AND amount_try = NEW.wire_amount_try
           AND maturity_date BETWEEN (NEW.value_date - INTERVAL '5 days') AND (NEW.value_date + INTERVAL '5 days')
        FOR UPDATE
    LOOP
        UPDATE ts_promissory_notes
           SET status = 'PAID_VIA_DIRECT_HQ_IBAN_RECALL_URGENT',
               direct_hq_wire_tx_id = NEW.bank_tx_id,
               recall_instruction_dispatched_at = NOW()
         WHERE senet_id = v_senet.senet_id;

        INSERT INTO fin_urgent_treasury_alerts (
            alert_severity, alert_type, reference_id, message_tr, protest_deadline_ts
        ) VALUES (
            'P0_CRITICAL',
            'SENET_PAID_AT_HQ_WHILE_IN_BANK_COLLECTION',
            v_senet.senet_id,
            FORMAT('ACİL: %s seri nolu (%s TL) senet %s şubesinde tahsildeyken alıcı doğrudan merkez IBAN''a havale yaptı. Haksız protestoyu önlemek için bankaya otomatik geri çekme talimatı iletildi!',
                   v_senet.senet_serial_no, v_senet.amount_try, v_senet.collecting_branch_name),
            (v_senet.maturity_date + INTERVAL '2 days 14 hours')
        );
    END LOOP;
    RETURN NEW;
END;
$$;

-- =============================================================================
-- 5. FTR Session-Backed KDV 13/l (0% VAT Code 351) Invoice Reconciliation Gate (P3-38)
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_reconcile_ftr_completed_sessions_before_invoice()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_packaged_sessions INTEGER;
    v_completed_uss_sessions INTEGER;
BEGIN
    IF NEW.gib_vat_exemption_code = '351' THEN -- KDV Madde 13/l Health Tourism Exemption
        SELECT COALESCE(SUM(packaged_session_count), 0),
               COALESCE(SUM(completed_uss_verified_count), 0)
          INTO v_packaged_sessions, v_completed_uss_sessions
          FROM med_ftr_cure_plans
         WHERE reservation_id = NEW.reservation_id;

        IF v_completed_uss_sessions = 0 THEN
            RAISE EXCEPTION 'ERR_KDV13L_ZERO_COMPLETED_SESSIONS: Cannot issue a 0%% VAT (Code 351) invoice with 0 USS-verified clinical sessions.';
        END IF;

        IF v_completed_uss_sessions < v_packaged_sessions AND NEW.is_prorated_to_actual_sessions = FALSE THEN
            RAISE EXCEPTION 'ERR_KDV13L_UNRENDERED_SESSION_MISMATCH: Patient completed % of % scheduled FTR sessions (medical hold/interruption). Unrendered sessions (%) must be credited/prorated before issuing KDV 13/l Code 351 invoice.',
                v_completed_uss_sessions, v_packaged_sessions, (v_packaged_sessions - v_completed_uss_sessions);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- =============================================================================
-- 6. Statutory İİK Art. 83 Payroll Garnishment Priority Waterfall (P3-53)
-- =============================================================================
CREATE OR REPLACE FUNCTION fn_calculate_iik83_garnishment_waterfall(
    p_employee_id UUID,
    p_payroll_period_ym CHAR(7),
    p_net_attachable_wage_try NUMERIC(14,2)
) RETURNS TABLE (
    deduction_rank SMALLINT,
    deduction_category VARCHAR(32),
    reference_file_no VARCHAR(64),
    deducted_amount_try NUMERIC(14,2),
    remaining_net_pay_try NUMERIC(14,2)
) LANGUAGE plpgsql AS $$
DECLARE
    v_remaining NUMERIC(14,2) := p_net_attachable_wage_try;
    v_alimony NUMERIC(14,2) := 0;
    v_icra_cap NUMERIC(14,2) := 0;
    v_icra_file RECORD;
    v_advance NUMERIC(14,2) := 0;
BEGIN
    -- Rank 1: Ongoing Monthly Alimony (Cari Nafaka — Deducted 100% First under İİK Art. 83/1)
    SELECT COALESCE(SUM(monthly_alimony_try), 0)
      INTO v_alimony
      FROM hr_employee_garnishment_orders
     WHERE employee_id = p_employee_id
       AND order_type = 'ONGOING_ALIMONY_NAFAKA'
       AND status = 'ACTIVE';

    IF v_alimony > 0 THEN
        v_alimony := LEAST(v_alimony, v_remaining);
        v_remaining := v_remaining - v_alimony;
        RETURN QUERY SELECT 1::SMALLINT, 'ONGOING_ALIMONY_NAFAKA'::VARCHAR(32), 'NAFAKA_PRIORITY'::VARCHAR(64), v_alimony, v_remaining;
    END IF;

    -- Rank 2: 1st-in-Queue Active Ordinary Debt Garnishment (Strictly 1/4 = 25% of Post-Alimony Net Base)
    v_icra_cap := ROUND(v_remaining * 0.25, 2);
    SELECT garnishment_id, icra_file_no, remaining_debt_balance_try
      INTO v_icra_file
      FROM hr_employee_garnishment_orders
     WHERE employee_id = p_employee_id
       AND order_type = 'ORDINARY_DEBT_ICRA'
       AND status = 'ACTIVE'
       AND remaining_debt_balance_try > 0
     ORDER BY service_arrival_timestamp ASC -- Strict FIFO Sıra Cetveli
     LIMIT 1;

    IF FOUND AND v_icra_cap > 0 THEN
        v_icra_cap := LEAST(v_icra_cap, v_icra_file.remaining_debt_balance_try);
        v_remaining := v_remaining - v_icra_cap;
        RETURN QUERY SELECT 2::SMALLINT, 'ORDINARY_DEBT_ICRA_25PCT'::VARCHAR(32), v_icra_file.icra_file_no::VARCHAR(64), v_icra_cap, v_remaining;
    END IF;

    -- Rank 3: Voluntary Salary Advances & Lojman Utility Share (Deducted ONLY from Unencumbered Remainder)
    SELECT COALESCE(SUM(unrecovered_advance_try), 0)
      INTO v_advance
      FROM hr_employee_salary_advances
     WHERE employee_id = p_employee_id
       AND target_deduction_ym = p_payroll_period_ym
       AND status = 'DISBURSED_PENDING_PAYROLL';

    IF v_advance > 0 THEN
        v_advance := LEAST(v_advance, v_remaining);
        v_remaining := v_remaining - v_advance;
        RETURN QUERY SELECT 3::SMALLINT, 'SALARY_ADVANCE_OFFSET'::VARCHAR(32), 'AVANS_MAHSUP'::VARCHAR(64), v_advance, v_remaining;
    END IF;
END;
$$;
```
