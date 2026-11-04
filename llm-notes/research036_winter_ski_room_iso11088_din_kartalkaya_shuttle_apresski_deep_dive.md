# Research 036: Winter Ski & Snowboard Rental Room (*Kayak Odası*), ISO 11088 DIN Binding Torque Calculator, Kartalkaya Mountain Shuttle Roll-Call & *Après-Ski* Thermal Recovery Sync
**Target Deployment**: Narven Termal Kasaba (Bolu — Kartalkaya / Arkut Mountain Winter Corridor)  
**Benchmarked Competitors**: Wintersteiger Easyrent, Skidata, RTP|One (Active Network / Vail Resorts), RentSki, ElektraWeb Ski Room Module

---

## 1. Executive Rationale: The "Ski by Day, Thermal by Night" (*Gündüz Kayak, Akşam Termal*) Bolu Winter Engine

Between December and late March (peaking during the 16-day Turkish **Sömestr / Yarıyıl Tatili** school break), Bolu's hospitality economy revolves around the synergy between **Kartalkaya Alpine Skiing (`2,200m`)** and **Karacasu Geothermal Balneotherapy**.
Operating a high-volume **Ski & Winter Sports Equipment Center (*Kayak ve Kış Sporları Odası*)** and daily mountain transfers introduces two high-stakes operational risks:
1. **Orthopedic Liability (Knee/ACL Injury from Improper Binding Release):** Handing out rental skis without computing and testing the **ISO 11088 Skier Code & DIN Release Value ($Z$-Value)** exposes the resort to severe personal-injury lawsuits.
2. **Mountain Stranding Risk (*Dağda Misafir Kalma Riski*) & Unreturned Gear Leakage:** Sending 6 coaches (`250+ skiers`) up to Kartalkaya in blizzard conditions requires a cryptographic **Outbound vs Return Bus Headcount Roll-Call**, while preventing guests from checking out of the hotel with `45,000 TRY` Carbon Skis still in their car trunk.

---

## 2. Ski & Snowboard Rental Room (*Kayak Odası*) & ISO 11088 DIN Calculator

### 2.1 Self-Service Pre-Registration (`APP-05`) & Connected Scale Check-In (`SKI-01`)
1. **Pre-Arrival / Evening-Before Sizing:** Guests enter their shoe size (EU/Mondopoint), height, weight, and skier ability (`Type I: Beginner/Cautious`, `Type II: Intermediate`, `Type III: Fast/Aggressive`), and stance (`Regular` vs `Goofy` for snowboards) on the Super-App or Lobby Kiosk so technicians pre-stage equipment overnight.
2. **Connected Floor Scale Verification:** At the Ski Room counter, the guest steps onto the connected floor scale (with ski jacket/boots tare adjustment) to capture verified physical weight.

### 2.2 Deterministic ISO 11088 Skier Code (`A–P`) & DIN Torque ($Z$-Value) Solver
Panoptes implements the official **ISO 11088** lookup matrix inside the database and edge terminal:
1. **Step 1 — Base Skier Code (`A` through `M`) from Weight & Height:**
   * Determines the weight-based row and height-based row; if they differ, selects the **higher letter closer to the top of the table (lower release torque)** to protect the tibia and knee ligaments.
2. **Step 2 — Skier Type & Age Step-Up / Step-Down Adjustment:**
   * `Type I (Cautious)`: Base Code
   * `Type II (Moderate)`: Move **down 1 row** (`Code + 1`)
   * `Type III (Aggressive)`: Move **down 2 rows** (`Code + 2`)
   * **Age Adjustment (`fn_age_completed_months`):** If `Age <= 9 years` OR `Age >= 50 years`, move **up 1 row** (`Code - 1`, reducing release torque for pediatric/senior bone safety!).
3. **Step 3 — Boot Sole Length (`mm`) Intersection $\rightarrow$ Exact DIN Setting ($Z$):**
   * Intersects the adjusted Skier Code with the Ski Boot Sole Length (`<=230mm`, `231–250mm`, `251–270mm`, `271–290mm`, `291–310mm`, `311–330mm`, `331–350mm`, `>350mm`) stamped on the boot heel to output the exact **Toe & Heel DIN Setting (`0.75` to `12.0+`)** and forward pressure check.
4. **Digital Liability Waiver & Technician Calibration Sign-Off:**
   * The Ski Room printer refuses to print the Rental Pick-Up Ticket until the technician records the toe/heel DIN values and the guest (or parent guardian for minors) signs the digital binding release indemnity waiver.

### 2.3 Heated Ski Locker (*Isıtmalı Kayak Dolabı*) & Checkout Gear Interlock
* **Serialized UHF-RFID / Barcode Gear Sets:** Every pair of skis, snowboard, boots, poles, helmet, goggles, and snowsuit is scanned out to the guest's `reservation_companion_id`.
* **Heated Boot Dryer Locker Sync:** Assigns a heated ozone-drying ski locker keyed to the guest's DESFire EV3 wristband.
* **Hard Checkout Interlock (`FO-06`):** Front Desk and Smart TV Express Check-Out are **hard-blocked** (`ERR_UNRETURNED_SKI_EQUIPMENT_HOLD`) until all rented winter gear is scanned back into the Ski Room (`or marked Damaged/Lost with automatic replacement fee posting`).

---

## 3. Kartalkaya Ski Coach Dispatch, Blizzard Roll-Call & *Après-Ski* Thermal Sync

### 3.1 Cryptographic Outbound vs Return Mountain Roll-Call (*Dağ Dönüş Yoklaması*)
* **Morning Boarding (`08:00 / 09:00`):** Guests tap their wristbands on the Ski Coach driver's handheld NFC terminal when boarding at Narven (`BOARDED_OUTBOUND_TO_KARTALKAYA = TRUE`) and receive their bundled Kartalkaya Skipass card.
* **Afternoon Return Roll-Call (`16:30 / 17:00` at Kartalkaya Parking Lot):**
  * As skiers board the return coach on the mountain, they tap their wristbands again (`BOARDED_RETURN_FROM_KARTALKAYA = TRUE`).
  * **Hard Safety Gate:** The driver's tablet displays a flashing red **`MISSING SKIER ON MOUNTAIN`** alert for any guest who boarded in the morning (`OUTBOUND = TRUE`) but has not tapped onto a return bus (`and has not logged "Returning by Private Car / Early Return"`). The system immediately provides the guest's mobile number, last-known ski slope partner, and emergency contact so nobody is ever stranded on the mountain at dusk!

### 3.2 GPS Geofence *Après-Ski* Thermal & Sahlep Readiness Trigger
* When the returning Ski Coach crosses the `T - 20 minute` GPS geofence on the Kartalkaya-Bolu mountain descent:
  1. **Smart-Room HVAC Boost:** The apartments of all guests on the bus automatically boost floor/radiator heating by `+1.5°C` so their rooms are warm when they walk in with cold ski gear.
  2. **Lobby *Après-Ski* Station Alert:** Kitchen KDS receives a `20-MINUTE ETA: 85 SKIERS ARRIVING` prompt to stage hot *Bolu Sahlebi*, herbal mountain tea (*Adaçayı / Ihlamur*), and hot soup at the Ski Room entrance.
  3. **Thermal & *Aile Banyosu* Pre-Fill:** Any pre-booked `18:00` *Aile Banyosu* or sport-recovery massage suites begin their thermal fill cycle on time.

---

## 4. Production PostgreSQL 17 DDL for Ski Room DIN Calibration & Mountain Shuttle Roll-Call

```sql
-- 1. Ski & Snowboard Equipment Rental & ISO 11088 DIN Binding Calculation Ledger
CREATE TABLE ski_equipment_rentals (
    rental_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    companion_id UUID NOT NULL,
    sport_type VARCHAR(16) NOT NULL CHECK (sport_type IN ('ALPINE_SKI', 'SNOWBOARD', 'SLED_TOBOGGAN', 'SNOWSHOE')),
    skier_weight_kg NUMERIC(5,2) NOT NULL,
    skier_height_cm NUMERIC(5,1) NOT NULL,
    skier_age_years INTEGER NOT NULL,
    skier_type_iso VARCHAR(8) NOT NULL CHECK (skier_type_iso IN ('TYPE_I', 'TYPE_II', 'TYPE_III')),
    boot_sole_length_mm INTEGER,
    iso11088_skier_code CHAR(1),
    calculated_din_z_value NUMERIC(4,2),
    technician_verified_din NUMERIC(4,2),
    technician_staff_id UUID NOT NULL,
    ski_or_board_barcode VARCHAR(48) NOT NULL,
    boot_barcode VARCHAR(48),
    helmet_barcode VARCHAR(48),
    heated_locker_no VARCHAR(16),
    waiver_signature_hash CHAR(64) NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    returned_at TIMESTAMPTZ,
    return_condition VARCHAR(24) CHECK (return_condition IN ('OK', 'EDGE_BASE_DAMAGE', 'LOST_UNRETURNED')),
    status VARCHAR(24) NOT NULL DEFAULT 'OUT_ON_SLOPE' CHECK (status IN ('RESERVED', 'OUT_ON_SLOPE', 'RETURNED_CLEARED', 'BILLED_LOST'))
);

-- 2. Kartalkaya Mountain Ski Shuttle Outbound vs Return Safety Roll-Call
CREATE TABLE ski_mountain_shuttle_manifest (
    manifest_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shuttle_date DATE NOT NULL,
    bus_code VARCHAR(16) NOT NULL,
    companion_id UUID NOT NULL,
    wristband_uid VARCHAR(32) NOT NULL,
    skipass_card_serial VARCHAR(32),
    outbound_boarded_at TIMESTAMPTZ,
    return_boarded_at TIMESTAMPTZ,
    self_return_exception_logged BOOLEAN NOT NULL DEFAULT FALSE,
    self_return_verified_by_staff UUID,
    status VARCHAR(24) NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'ON_MOUNTAIN', 'SAFELY_RETURNED', 'SELF_RETURN_VERIFIED', 'MISSING_ALERT_ACTIVE')),
    UNIQUE (shuttle_date, companion_id)
);
```
