# Research 034: Employee Dormitory (*Personel Lojmanı*), Shift-Synced Commuter Shuttle Routing (*Personel Servisi*), UHF-RFID Uniform Wardrobe & *Zimmet* Clearance Gate
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — 650+ Staff Workforce Operations)  
**Benchmarked Competitors**: Infinium / Fourth Hospitality Workforce, SAP SuccessFactors + Fleet, Jarrison Time, ElektraWeb HR/Lojman, Custom 5-Star Turkish Resort Lojman Systems

---

## 1. Executive Rationale: The Hidden Operational Backbone of a 650-Employee Forest Resort

In a forest resort located outside city-center public transit lines (such as Narven Termal Kasaba in Bolu's mountain forest belt), workforce logistics represent a major operating cost and employee retention driver:
1. **Staff Housing (*Personel Lojmanı*):** Over 250 employees (executive chefs, seasonal staff, engineering technicians, and foreign Balinese/Thai Ashvin Spa therapists) live in resort-managed dormitories and staff apartments. Placing a `23:00–07:00` night-shift worker in the same bedroom as a `07:00–15:00` morning-shift worker causes chronic sleep deprivation and high staff turnover.
2. **Shift-Driven Commuter Shuttles (*Personel Servisi*):** Over 400 local staff commute from Bolu Merkez, Karacasu, Kalıcı Konutlar, and surrounding districts across 4 daily shift waves (`07:00`, `08:30`, `15:00`, `23:00`). Static bus contracts pay for half-empty 45-seat buses on low-occupancy midweeks while overflowing on Friday/Sunday turnover peaks.
3. **Uniforms, Tools & *Zimmet* (Asset Custody) Leakage:** Resorts lose hundreds of thousands of TRY annually to unreturned chef knives, walkie-talkies, master keys, UHF-RFID uniforms, and dormitory damage when seasonal employees depart without a unified clearance gate.

---

## 2. Employee Dormitory & Staff Apartment Management (*Personel Lojmanı*)

### 2.1 Shift-Compatible & Demographic Bed Allocation Engine (`Lojman Planlama`)
* **Bed-Level Inventory Hierarchy (`Building -> Floor -> Gender Wing -> Room -> Bed A/B/C/D`):**
  * Enforces hard gender-wing segregation (`Erkek Lojmanı` / `Kadın Lojmanı` / `Aile & Yönetici Lojmanı` / `Yabancı Terapist Lojmanı`).
* **Anti-Sleep-Clash Shift Compatibility Solver (`SHIFT_SLEEP_CLASH_GUARD`):**
  * Links directly to the `OPS-10` Shift Roster engine: when assigning a bed in a shared 2-bed or 4-bed dormitory room, the system checks the primary shift band of existing roommates (`MORNING_07_15`, `MID_09_17`, `EVENING_15_23`, `NIGHT_23_07`).
  * **Hard Warning / Block:** Prevents mixing `NIGHT_23_07` staff with `MORNING_07_15` staff in the same sleeping room so roommates enter and wake at synchronized hours.
* **Lojman KBS (*Çalışan Kimlik Bildirimi*) & Utility Quota Tracking:**
  * Automatically reports dormitory check-ins and terminations to Jandarma/EGM KBS under Law No. 1774, tracks room inspection scores, and monitors per-room electricity/hot-water sub-meters against free staff allowances.

---

## 3. Shift-Synced Commuter Shuttle Optimizer (*Personel Servis & Hakediş Motoru*)

### 3.1 Dynamic Daily Route & Vehicle-Size Dispatch (`T - 18 Hours`)
* **Home Stop Geocoding (`hr_employee_shuttle_stops`):**
  * Every commuting employee's profile stores their designated Bolu pickup/drop-off stop (`e.g., Kalıcı Konutlar Meydan, İzzet Baysal Cad., Beşkavaklar, Karacasu Kavşağı`).
* **Automatic Shift-to-Bus Manifest Compilation:**
  * Every day at `14:00` (once next-day shift rosters and approved leaves are locked in `OPS-10`), Panoptes aggregates exact passenger counts per stop for each shift wave (`07:00 Arrival`, `15:00 Arrival / 15:15 Departure`, `23:00 Arrival / 23:15 Departure`).
  * Recommends optimal vehicle sizing (`16-Pax Minibus` vs `27-Pax Midibus` vs `45-Pax Coach`) and sends the route manifest to shuttle drivers' mobile tablets.
* **Employee Live Bus Tracker & Boarding Tap (`PDKS Servis Biniş`):**
  * Staff view live shuttle GPS ETA on the Employee Portal so they don't wait outdoors in `-10°C` Bolu winter snow.
  * Tapping their staff card upon boarding logs `SHUTTLE_BOARDED`, giving Department Heads an automatic `T - 30m` heads-up if a scheduled cook or receptionist missed the shuttle bus!
* **Automated Shuttle Contractor Invoice Reconciliation (*Servis Hakediş Mutabakatı*):**
  * Reconciles the transport vendor's monthly e-Fatura against GPS-verified completed trips, vehicle capacity tiers, and fuel-index (*Akaryakıt Fiyat Farkı*) escalation clauses.

---

## 4. UHF-RFID Staff Uniform Wardrobe, Walkie-Talkie & *Zimmet* (Custody) Clearance Gate

### 4.1 UHF-RFID Uniform Lifecycle & Automated Laundry Exchange
* **Serialized Uniform Tagging:** Every uniform piece (receptionist suit, chef jacket, butcher chainmail glove, spa tunic, housekeeper dress) carries a washable UHF-RFID tag linked to `employee_id`.
* **1-for-1 Clean-for-Soiled Exchange:** Staff drop soiled uniforms into the UHF-RFID laundry chute (`OPS-05`), which automatically credits their clean-uniform entitlement at the Wardrobe Dispenser (`Üniforma Odası`) and flags uniforms exceeding `100 washes` for tailoring or replacement.

### 4.2 Mandatory 6-Point Exit Clearance Gate (*İşten Çıkış & Zimmet İbra Kapısı*)
When an employee resigns or is terminated, HR cannot finalize the **Severance / Final Settlement Payment (*Kıdem / İhbar & Son Maaş Ödemesi*)** until all 6 digital clearance gates turn `GREEN`:
1. **Wardrobe Gate:** All UHF-RFID uniforms and protective PPE (*6331 İSG KKD*) returned or deducted at depreciated cost.
2. **IT & Access Gate:** Staff DESFire badge, walkie-talkie/earpiece, tablet, and Active Directory/Panoptes login revoked (`<1s` propagation).
3. **Key & Master Card Gate:** Salto/Assa Abloy departmental master keycards and mechanical keys returned to Security Vault.
4. **Lojman Gate (if resident):** Dormitory bed inspected, locker padlock cleared, and KBS dormitory departure transmitted.
5. **Finance Gate:** Zero open staff cash-advance (*İş Avansı / Maaş Avansı*) or staff-account balance.
6. **HR Legal Gate:** Signed *Zimmet Teslim Tutanağı* and *SGK İşten Ayrılış Bildirgesi* filed.

---

## 5. Production PostgreSQL 17 DDL for Lojman, Shuttle & *Zimmet* Operations

```sql
-- 1. Staff Dormitory (Personel Lojmanı) Rooms & Shift-Compatible Bed Allocations
CREATE TABLE hr_lojman_beds (
    bed_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    building_code VARCHAR(16) NOT NULL,
    room_no VARCHAR(16) NOT NULL,
    bed_code VARCHAR(8) NOT NULL,
    gender_wing VARCHAR(16) NOT NULL CHECK (gender_wing IN ('MALE', 'FEMALE', 'FAMILY_APT', 'EXECUTIVE')),
    preferred_shift_band VARCHAR(24) NOT NULL CHECK (preferred_shift_band IN ('MORNING_07_15', 'MID_09_17', 'EVENING_15_23', 'NIGHT_23_07', 'ANY_SINGLE')),
    assigned_employee_id UUID UNIQUE,
    checkin_date DATE,
    kbs_lojman_registered BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')),
    UNIQUE (building_code, room_no, bed_code)
);

-- 2. Shift-Synced Commuter Shuttle Routes & Contractor Hakediş Trips
CREATE TABLE hr_shuttle_trips (
    trip_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_date DATE NOT NULL,
    shift_wave VARCHAR(24) NOT NULL CHECK (shift_wave IN ('0700_IN', '0830_IN', '1500_SWAP', '1730_OUT', '2300_SWAP')),
    route_code VARCHAR(32) NOT NULL,
    vehicle_plate VARCHAR(16) NOT NULL,
    vehicle_capacity_tier INTEGER NOT NULL CHECK (vehicle_capacity_tier IN (16, 27, 45)),
    rostered_pax_count INTEGER NOT NULL DEFAULT 0,
    actual_boarded_pax_count INTEGER NOT NULL DEFAULT 0,
    gps_verified_completion BOOLEAN NOT NULL DEFAULT FALSE,
    contract_trip_rate_try NUMERIC(10,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Employee Asset Custody (Zimmet) & 6-Point Exit Clearance Gate
CREATE TABLE hr_employee_zimmet_items (
    zimmet_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID NOT NULL,
    item_category VARCHAR(32) NOT NULL CHECK (item_category IN ('RFID_UNIFORM', 'MASTER_KEYCARD', 'WALKIE_TALKIE', 'IT_DEVICE', 'LOJMAN_KEY', 'PPE_SAFETY_GEAR', 'CULINARY_KNIFE_SET')),
    serial_or_epc_code VARCHAR(64) NOT NULL,
    item_description VARCHAR(160) NOT NULL,
    replacement_value_try NUMERIC(10,2) NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    returned_at TIMESTAMPTZ,
    return_condition VARCHAR(24) CHECK (return_condition IN ('GOOD', 'DAMAGED_DEDUCT', 'LOST_DEDUCT')),
    status VARCHAR(24) NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'RETURNED', 'DEDUCTED_FROM_FINAL_PAY'))
);
```
