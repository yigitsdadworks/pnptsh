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
  * Every day at `14:00` (once next-day shift rosters and approved leaves are locked in `OPS-10`), Panoptesh aggregates exact passenger counts per stop for each shift wave (`07:00 Arrival`, `15:00 Arrival / 15:15 Departure`, `23:00 Arrival / 23:15 Departure`).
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
2. **IT & Access Gate:** Staff DESFire badge, walkie-talkie/earpiece, tablet, and Active Directory/Panoptesh login revoked (`<1s` propagation).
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


---

## 6. Workforce Logistics, Lojman & Uniform Management Competitor Matrix (35+ Capabilities)

| Capability / Feature | Infinium / Fourth Workforce | SAP SuccessFactors + RE | Jarrison Time / Kronos | ElektraWeb HR & Lojman | Panoptesh Workforce, Lojman & *Zimmet* Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Bed-Level Staff Dormitory (*Lojman*) Hierarchy** | No | Building Only | No | Basic Room List | **Native (`Building -> Wing -> Room -> Bed A..D`)** |
| **2. Anti-Sleep-Clash Shift Compatibility Solver (`SHIFT_SLEEP_CLASH_GUARD`)** | No | No | No | No | **Native (`Blocks Night 23–07 + Morning 07–15 Mix`)** |
| **3. Law No. 1774 Employee Dormitory KBS XML Auto-Sync** | No | No | No | Partial | **Native (`Auto-Reports Lojman Check-In & Exit`)** |
| **4. KVKK Art. 6 Non-Biometric DESFire EV3 PDKS (`P3-60`)** | Biometric / Card | Card | Biometric | Biometric | **Native (`Zero Biometric Storage + Random Audit Cam`)** |
| **5. Shift-Synced Next-Day Commuter Bus (`Servis`) Seat Optimizer** | No | No | No | No | **Native (`14:00 Roster Lock -> 16/27/45-Pax Bus Sizing`)** |
| **6. Live Winter Shuttle Bus GPS ETA & Boarding Tap Alert (`T-30m`)** | No | No | No | No | **Native (`Alerts Dept Head if Cook Misses 06:15 Bus`)** |
| **7. Monthly Shuttle Contractor *Hakediş* GPS Reconciliation** | No | Manual | No | No | **Native (`GPS Trips × Capacity Tier + Fuel Index`)** |
| **8. UHF-RFID Garment Conveyor & 1-for-1 Soiled/Clean Exchange** | No | Via 3P | No | Manual Card | **Native (`ISO 18000-6C Chute Read -> Dispenser Unlock`)** |
| **9. 6-Point Termination Clearance Gate (*Zimmet İbra Kapısı*)** | Basic Checklist | Workflow | No | Manual | **Hard Payroll Severance Lock Until 6 Gates `GREEN`** |
| **10. Terminated Staff 4-Hour Supervised Lojman Packing Window (`P3-56`)**| No | No | No | No | **Native (`Revokes ERP/POS in <1s; 4h Escorted Lojman Pass`)** |

---

## 7. Worked End-to-End Walkthrough: Cuma/Pazar Shift Wave to Commuter Shuttle Sizing & Contractor *Hakediş*

### 7.1 Daily `14:00` Shift-to-Shuttle Optimization Example (Bolu Merkez & Karacasu Routes)
Suppose on **Tuesday (Midweek — 52% Occupancy)** vs **Friday (`Cuma` Mass Turnover — 96% Occupancy)**, `OPS-10` locks the next day's `07:00 AM` morning shift across Housekeeping, Kitchen, Front Office, and Spa:

| Route Code & Neighborhood Stops | Tuesday `07:00` Rostered Staff | Tuesday Optimal Vehicle Dispatched | Friday `Cuma 07:00` Rostered Staff | Friday Optimal Vehicle Dispatched | Fuel & Rental Cost Saved on Tuesday |
| :--- | :---: | :--- | :---: | :--- | :---: |
| **`RT-01` Kalıcı Konutlar -> İzzet Baysal** | 14 Pax | `1 × 16-Seat Sprinter` (`1,850 TRY`) | 41 Pax | `1 × 45-Seat Coach` (`3,900 TRY`) | **`2,050 TRY / trip`** |
| **`RT-02` Bahçelievler -> Beşkavaklar** | 23 Pax | `1 × 27-Seat Midibus` (`2,600 TRY`) | 52 Pax | `2 × 27-Seat Midibuses` (`5,200 TRY`) | **`2,600 TRY / trip`** |
| **`RT-03` Karacasu -> Gölyüzü -> Narven** | 11 Pax | `1 × 16-Seat Sprinter` (`1,400 TRY`) | 25 Pax | `1 × 27-Seat Midibus` (`2,200 TRY`) | **`800 TRY / trip`** |

* **Annualized Savings:** Right-sizing commuter buses dynamically from `OPS-10` shift rosters saves **`1.8M – 2.4M TRY / year`** in transport contractor billings while guaranteeing zero standing passengers on peak Friday/Sunday turnovers.

### 7.2 `T - 30 Minute` Missed-Shuttle Operational Early Warning
1. At `06:22 AM`, the `RT-01` shuttle departs the `İzzet Baysal Cad.` stop.
2. Scheduled Breakfast Egg Chef `Ahmet Y.` (`rostered for 07:00 Main Buffet Omelette Station`) did not tap his DESFire EV3 staff badge on the `RT-01` bus reader (`and has not tapped into the Main Gate turnstile`).
3. At `06:25 AM` (`35 minutes before shift start!`), Panoptesh sends an automated alert to the Sous Chef's tablet:
   * **`[ATTENDANCE EARLY WARNING]: Ahmet Y. (Breakfast Hot Line) missed the 06:22 RT-01 shuttle. Tap [Call Employee] or [Reassign Standby Lojman Cook]`.**
4. Because the Sous Chef knows 35 minutes early (instead of discovering at `07:15 AM` when guests are waiting for omelettes!), a resident *Lojman* cook is called in immediately.

---

## 8. Additional PostgreSQL 17 Triggers for Anti-Sleep-Clash & 6-Point *Zimmet* Severance Gate

```sql
-- 1. Trigger Preventing Night-Shift (23:00-07:00) & Morning-Shift (07:00-15:00) Sleep Clash in Shared Lojman Rooms
CREATE OR REPLACE FUNCTION fn_prevent_lojman_shift_sleep_clash()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_conflicting_roommate_count INTEGER;
BEGIN
    IF NEW.assigned_employee_id IS NOT NULL THEN
        SELECT COUNT(*)
          INTO v_conflicting_roommate_count
          FROM hr_lojman_beds b
         WHERE b.building_code = NEW.building_code
           AND b.room_no = NEW.room_no
           AND b.bed_id <> NEW.bed_id
           AND b.assigned_employee_id IS NOT NULL
           AND (
               (NEW.preferred_shift_band = 'NIGHT_23_07' AND b.preferred_shift_band = 'MORNING_07_15')
               OR
               (NEW.preferred_shift_band = 'MORNING_07_15' AND b.preferred_shift_band = 'NIGHT_23_07')
           );

        IF v_conflicting_roommate_count > 0 THEN
            RAISE EXCEPTION 'ERR_LOJMAN_SLEEP_CLASH: Cannot assign Night-Shift (23:00-07:00) and Morning-Shift (07:00-15:00) employees to the same shared dormitory room (% - %).',
                NEW.building_code, NEW.room_no;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

-- 2. Trigger Blocking Final Severance / Termination Payout Until All Zimmet Items Are Cleared
CREATE OR REPLACE FUNCTION fn_enforce_zimmet_clearance_before_final_payout()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_open_zimmet_count INTEGER;
BEGIN
    IF NEW.payout_type = 'FINAL_TERMINATION_SETTLEMENT' AND NEW.status = 'RELEASED_TO_BANK' THEN
        SELECT COUNT(*)
          INTO v_open_zimmet_count
          FROM hr_employee_zimmet_items z
         WHERE z.employee_id = NEW.employee_id
           AND z.status = 'ISSUED';

        IF v_open_zimmet_count > 0 THEN
            RAISE EXCEPTION 'ERR_ZIMMET_NOT_CLEARED: Employee has % unreturned custody items (Uniforms, Keys, Devices, or Lojman). Return items or mark DEDUCTED_FROM_FINAL_PAY before releasing bank wire.',
                v_open_zimmet_count;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
```


---

## 9. Employee Housing (*Lojman*), Commuter Shuttle (*Servis*) & UHF Uniform/Asset *Zimmet* Competitor Matrix

| Capability / Feature | Generic HRIS (Logo Bordro / Kolay İK) | Standalone Shuttle App (Volt Lines) | UHF Laundry Cabinet (InvoTech / Polytex) | ElektraWeb HR Module | Panoptesh Workforce Life-Support Engine |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. Bed-Level *Lojman* Matrix with Anti-Sleep-Clash (`NIGHT` vs. `MORNING`)** | No | No | No | Basic Room Note | **Native (`fn_prevent_lojman_shift_sleep_clash` Hard Block)** |
| **2. *Lojman* M-Bus Sub-Meter Quota & *4857 Art. 32* Written-Consent Gate** | Manual Entry | No | No | No | **Native (`Free 120 kWh Quota + Signed Consent Gate P3-17`)** |
| **3. Roster-Driven `T-18h` Dynamic Shuttle Sizing (`19p` vs. `27p` vs. `45p`)** | No | Fixed Routes | No | No | **Native (`Auto-Right-Sizes Bus Fleet from OPS-10 Roster`)** |
| **4. `T-30 Minute` Missed-Shuttle Boarding Alert -> Department Head Tablet** | No | Passenger Only | No | No | **Native (`Alerts Sous Chef / HK Exec 30m Before Shift Start`)** |
| **5. Automated Contractor *Servis Hakediş* Penalty (`Late >10m`, `Missing GPS`)** | Manual Excel | Partial | No | No | **Native (`Auto-Calculates Monthly Hakediş & SLA Penalties`)** |
| **6. UHF RFID Automated Uniform Dispenser (`1 Dirty In = 1 Clean Out`)** | No | No | Yes (Hardware) | No | **Native (`Tracks Wash Cycles, Alteration & Soil-Drop Credits`)** |
| **7. *Kıstelyevm* Pro-Rata Depreciation on Lost Uniforms/Tools (`P3-17`)** | No | No | Replacement Cost | No | **Native (`Depreciates by Wash-Count / Months Used per 4857`)** |
| **8. 6-Department Cryptographic Exit Clearance (*İlişik Kesme*) Severance Gate**| Checklist Only| No | Uniform Only | No | **Native (`Blocks Final Bank Wire & Revokes SALTO/AD/VPN`)** |

---

## 10. Mathematical Formulations for Statutory *Zimmet* Depreciation (`P3-17`) & *Lojman* Sub-Meter Proration

### 10.1 Turkish Labor Law (*4857 Art. 32*) *Kıstelyevm* Asset Depreciation Formula (`P3-17`)
Under Yargıtay 9. Hukuk Dairesi precedent, an employer cannot deduct the full "brand-new replacement price" of an unreturned uniform or tool from a departing employee's final pay; deductions require:
1. A verified **Written Deduction Consent (`kesinti_muvafakatnamesi_signed = TRUE`)** on file; and
2. Strict **Pro-Rata Residual Value (*Kıstelyevm*)** calculation:
   $$\text{DeductibleResidualValue}_i = \text{OriginalPurchaseCost}_i \times \max\left(0.10,\; 1 - \min\left(\frac{\text{MonthsElapsed}_i}{\text{UsefulLifeMonths}_i},\; \frac{\text{WashCyclesLogged}_i}{\text{MaxRatedWashCycles}_i}\right)\right)$$
   * **Concrete Example:** A housekeeping tunic costs `1,800 TRY` new (`Rated for 150 industrial washes or 18 months`). If an employee loses it after `100 washes` (`66.7% consumed`), Panoptesh caps the lawful deduction at **`1,800 × (1 - 100/150) = 600.00 TRY`** and blocks any manual payroll override above `600.00 TRY`!

### 10.2 Shared *Lojman* Room M-Bus Utility Overage Proration (`Bed-Days Occupied`)
When 4 employees share *Lojman* Room `L-B-204` (`Total Free Quota = 4 × 120 kWh = 480 kWh/month`), and one roommate joined mid-month (`occupied 15 of 30 days`):
$$\text{EmployeeOverageShare}_e = \max\left(0,\; \text{RoomTotal\_kWh} - \text{RoomQuota\_kWh}\right) \times \frac{\text{BedDaysOccupied}_e}{\sum_{k \in \text{Room}} \text{BedDaysOccupied}_k} \times \text{TEDAŞ\_UnitRate}$$

---

## 11. Textual UI Wireframe: `HR-04` *Lojman* Dormitory, Commuter *Servis* & UHF Uniform *Zimmet* Console

```
+----------------------------------------------------------------------------------------------------------------------+
| PANOPTESH HR-04 : EMPLOYEE HOUSING (LOJMAN), BOLU COMMUTER SHUTTLE (SERVİS) & UHF UNIFORM / ZİMMET CONSOLE            |
| Lojman Beds: 228 / 240 Occupied (95.0%) | Active Shuttles: 8 Routes (98.4% On-Time) | Uniform UHF Cabinet: ONLINE    |
+----------------------------------------------------------------------------------------------------------------------+
| [A] LOJMAN DORMITORY BED MATRIX, SHIFT-SLEEP-CLASH GUARD & M-BUS SUB-METER QUOTA                                     |
|  Room      | Block         | Capacity | Occupants & Shift Band           | MTD Electricity (Quota) | Status          |
|  ----------+---------------+----------+----------------------------------+-------------------------+-----------------|
|  L-A-101   | Block A (Men) | 4 / 4    | 4x MORNING_07_15 (Kitchen/F&B)   | 412 / 480 kWh (0 TRY)   | GREEN (Quiet)   |
|  L-A-108   | Block A (Men) | 3 / 4    | 3x NIGHT_23_07 (Security/Audit)  | 390 / 480 kWh (0 TRY)   | 1 NIGHT BED FREE|
|  L-B-202   | Block B (Wom) | 2 / 2    | 2x SPA_09_19 (Ashvin Therapists) | 285 / 240 kWh (+45 kWh) | +112.50 TRY/ea  |
+----------------------------------------------------------------------------------------------------------------------+
| [B] BOLU COMMUTER SHUTTLE (SERVİS) LIVE TELEMETRY & T-30M MISSED-BOARDING EARLY WARNINGS                             |
|  Route     | Vehicle Assigned (T-18h) | Rostered | Boarded NFC | Missed Boarding Alerts (Sent to Dept Head @ 06:25)  |
|  ----------+--------------------------+----------+-------------+-----------------------------------------------------|
|  RT-01     | 14-S-0104 (27-Seat Midi) | 24 Staff | 23 Tapped   | [!] Ahmet Y. (Breakfast Chef) -> Standby Lojman Set |
|  RT-02     | 14-S-0112 (45-Seat Coach)| 41 Staff | 41 Tapped   | 0 Missed (ETA Main Gate: 06:44 AM - On Time)        |
|  RT-04     | 14-S-0119 (19-Seat Spr.) | 16 Staff | 16 Tapped   | 0 Missed (Karacasu Route - Cleared Gate 06:41 AM)   |
+----------------------------------------------------------------------------------------------------------------------+
| [C] UHF RFID UNIFORM DISPENSER & 6-POINT EXIT CLEARANCE (İLİŞİK KESME) QUEUE                                         |
|  * UHF Cabinet #1: 612 Clean Tunics/Trousers Loaded | Soil Bin: 148 Dirty | 4 Items Flagged (>140 Washes -> Retire)  |
|  * Exit Clearance #EX-88 (Burak K. - Bellboy): [x] Uniform [x] Lojman [!] Missing Zebra Terminal (#ZEB-14 -> HOLD)   |
+----------------------------------------------------------------------------------------------------------------------+
| [Assign Lojman Bed]  [Publish Tomorrow T-18h Shuttle Fleet Plan]  [Audit Contractor Hakediş]  [Run Exit Clearance]   |
+----------------------------------------------------------------------------------------------------------------------+
```
