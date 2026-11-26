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
Panoptesh implements the official **ISO 11088** lookup matrix inside the database and edge terminal:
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


---

## 5. Complete ISO 11088 Lookup Table (`Skier Codes A–M × Boot Sole Length 210mm–360mm` $\rightarrow$ Exact DIN $Z$-Value) & Worked Pediatric/Senior Edge Cases

To eliminate human lookup errors at the **Narven Ski Room (*Kayak Odası*)** during high-volume morning dispatches (`07:30–09:00`), Panoptesh embeds the complete **ISO 11088 Alpine Ski-Binding-Boot (S-B-B) Release Torque Table** directly in PostgreSQL (`ski_iso11088_lookup_matrix`) and the offline-capable Ski Technician Tablet (`SKI-01`).

### 5.1 Complete ISO 11088 Reference Matrix (Skier Codes `A` through `M`)

#### Step 1 Lookup Rules (Determining Base Skier Code):
1. Locate the guest's **verified physical weight (`kg`)** in Column 2 and **height (`cm`)** in Column 3.
2. **Critical ISO 11088 Conservative Selection Rule:** If weight and height point to *different* rows, the algorithm **always selects the row closer to the top of the table** (i.e., the *earlier* alphabetical letter `MIN(Code_Weight, Code_Height)`), because a tall-but-light skier's tibia tolerance is governed by lower mass, whereas a heavy-but-short skier's leverage is governed by shorter stature.
3. Apply **Skier Type (`I = +0`, `II = +1 row down`, `III = +2 rows down`)** and **Age Adjustment (`Age <= 9` or `Age >= 50` $\rightarrow$ `-1 row up`)**.

| Skier Code | Skier Weight Range (`kg`) | Skier Height Range (`cm`) | Col 1: $\le 230\text{ mm}$ | Col 2: $231\text{–}250\text{ mm}$ | Col 3: $251\text{–}270\text{ mm}$ | Col 4: $271\text{–}290\text{ mm}$ | Col 5: $291\text{–}310\text{ mm}$ | Col 6: $311\text{–}330\text{ mm}$ | Col 7: $331\text{–}350\text{ mm}$ | Col 8: $\ge 351\text{ mm}$ |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`A`** | `10 – 13 kg` | *(Any height)* | **`0.75`** | **`0.75`** | `0.75` * | — | — | — | — | — |
| **`B`** | `14 – 17 kg` | *(Any height)* | **`1.00`** | **`0.75`** | **`0.75`** | `0.75` * | — | — | — | — |
| **`C`** | `18 – 21 kg` | *(Any height)* | **`1.50`** | **`1.25`** | **`1.25`** | **`1.00`** | — | — | — | — |
| **`D`** | `22 – 25 kg` | *(Any height)* | **`2.00`** | **`1.75`** | **`1.50`** | **`1.50`** | **`1.25`** | — | — | — |
| **`E`** | `26 – 30 kg` | *(Any height)* | **`2.50`** | **`2.25`** | **`2.00`** | **`1.75`** | **`1.50`** | **`1.50`** | — | — |
| **`F`** | `31 – 35 kg` | *(Any height)* | **`3.00`** | **`2.75`** | **`2.50`** | **`2.25`** | **`2.00`** | **`1.75`** | **`1.75`** | — |
| **`G`** | `36 – 41 kg` | *(Any height)* | `3.50` * | **`3.50`** | **`3.00`** | **`2.75`** | **`2.50`** | **`2.25`** | **`2.00`** | — |
| **`H`** | `42 – 48 kg` | $\le 148\text{ cm}$ | — | **`4.50`** | **`4.00`** | **`3.50`** | **`3.00`** | **`3.00`** | **`2.75`** | **`2.50`** |
| **`I`** | `49 – 57 kg` | `149 – 157 cm` | — | **`5.50`** | **`5.00`** | **`4.50`** | **`4.00`** | **`3.50`** | **`3.50`** | **`3.00`** |
| **`J`** | `58 – 66 kg` | `158 – 166 cm` | — | **`6.50`** | **`6.00`** | **`5.50`** | **`5.00`** | **`4.50`** | **`4.00`** | **`3.50`** |
| **`K`** | `67 – 78 kg` | `167 – 178 cm` | — | **`7.50`** | **`7.00`** | **`6.50`** | **`6.00`** | **`5.50`** | **`5.00`** | **`4.50`** |
| **`L`** | `79 – 94 kg` | `179 – 194 cm` | — | — | **`8.50`** | **`8.00`** | **`7.00`** | **`6.50`** | **`6.00`** | **`5.50`** |
| **`M`** | $\ge 95\text{ kg}$ | $\ge 195\text{ cm}$ | — | — | **`10.00`** | **`9.50`** | **`8.50`** | **`8.00`** | **`7.50`** | **`7.00`** |
| **`N`** *(+1)* | *(Extended Step-Down)* | *(Aggressive II/III)* | — | — | **`11.50`** | **`11.00`** | **`10.00`** | **`9.50`** | **`9.00`** | **`8.50`** |
| **`O`** *(+2)* | *(Extended Step-Down)* | *(Aggressive III)* | — | — | — | **`12.00`** | **`11.50`** | **`11.00`** | **`10.50`** | **`10.00`** |

*(Note: Cells marked `—` indicate an out-of-proportion boot-sole-to-code combination; if encountered, the solver automatically shifts sideways to the nearest populated cell on the same row and displays a `BOOT_SOLE_PROPORTION_CHECK` prompt to the technician.)*

---

### 5.2 Four Worked Edge-Case Calculations (Pediatric, Discrepant Height/Weight, Senior & Aggressive Skier)

#### Edge Case 1: Pediatric 8-Year-Old Intermediate Skier (`Age <= 9` Step-Up Rule)
* **Guest Profile:** Emir K. (`Age: 8 years 4 months`, `Weight: 28.0 kg`, `Height: 132 cm`, `Skier Type: Type II — Moderate/Intermediate`, `Boot Sole Length: 245 mm` stamped on heel).
* **Step-by-Step ISO 11088 Resolution:**
  1. **Weight Lookup (`28.0 kg`):** Falls into `26–30 kg` $\rightarrow$ **Row `E`**.
  2. **Height Lookup (`132 cm`):** Height column only starts at Row `H` ($\le 148\text{ cm}$); since `E` is above `H`, **Base Skier Code = `E`**.
  3. **Skier Type Adjustment (`Type II`):** Move **down 1 row** (`E` $\rightarrow$ `F`).
  4. **Pediatric Age Adjustment (`Age = 8 <= 9 years`):** Move **up 1 row** (`F` $\rightarrow$ **`E`**). *(The Type II step-down and Pediatric step-up cancel out, protecting the child's growth plates!)*
  5. **Boot Sole Intersection (`Row E` $\times$ `Col 2: 231–250 mm` for `245 mm`):**
     $$\text{Exact Calculated DIN } (Z) = \mathbf{2.25}$$
* **Junior vs Adult Binding Hardware Check:** Because $Z = 2.25$, Panoptesh verifies that the scanned ski barcode carries an **ISO 9462 Junior/Adult binding rated `0.75–4.5 DIN`** (and blocks issuing an adult `4.0–12.0 DIN` race binding whose minimum spring threshold exceeds `2.25`!).

#### Edge Case 2: Pediatric 6-Year-Old Lightweight Beginner at Top of Table (`Row A` Floor Boundary)
* **Guest Profile:** Zeynep A. (`Age: 6 years`, `Weight: 13.0 kg`, `Height: 112 cm`, `Skier Type: Type I — Cautious Beginner`, `Boot Sole Length: 215 mm`).
* **Step-by-Step Resolution:**
  1. **Base Skier Code (`13.0 kg`):** **Row `A`**.
  2. **Skier Type (`Type I`):** `+0 rows` (`Row A`).
  3. **Pediatric Age Adjustment (`Age = 6 <= 9`):** Attempting to move up 1 row from `A` hits the top boundary of the ISO 11088 table $\rightarrow$ clamped at **Row `A`**.
  4. **Boot Sole Intersection (`Row A` $\times$ `Col 1: <= 230 mm` for `215 mm`):**
     $$\text{Exact Calculated DIN } (Z) = \mathbf{0.75}$$

#### Edge Case 3: Senior 64-Year-Old Heavy-but-Short Skier (`Discrepant Weight vs Height + Senior Rule`)
* **Guest Profile:** Mehmet B. (`Age: 64 years`, `Weight: 86.0 kg`, `Height: 164 cm`, `Skier Type: Type I — Cautious`, `Boot Sole Length: 304 mm`).
* **Step-by-Step Resolution:**
  1. **Weight Lookup (`86.0 kg`):** Falls into `79–94 kg` $\rightarrow$ **Row `L`**.
  2. **Height Lookup (`164 cm`):** Falls into `158–166 cm` $\rightarrow$ **Row `J`**.
  3. **Conservative ISO 11088 Selection (`MIN(L, J)`):** Because Row `J` is 2 rows higher (closer to the top of the table) than Row `L`, the solver **must select Base Skier Code = `J`**! *(Using weight alone would dangerously over-tighten the binding for a 164 cm skier's tibial cross-section).*
  4. **Skier Type (`Type I`):** `+0 rows` (`Row J`).
  5. **Senior Age Adjustment (`Age = 64 >= 50 years`):** Move **up 1 row** (`J` $\rightarrow$ **Row `I`**) to account for age-related bone mineral density reduction.
  6. **Boot Sole Intersection (`Row I` $\times$ `Col 5: 291–310 mm` for `304 mm`):**
     $$\text{Exact Calculated DIN } (Z) = \mathbf{4.00}$$

#### Edge Case 4: Adult 32-Year-Old Fast/Aggressive Skier (`Type III Step-Down into Row N`)
* **Guest Profile:** Caner T. (`Age: 32 years`, `Weight: 84.0 kg`, `Height: 183 cm`, `Skier Type: Type III — Fast/Aggressive`, `Boot Sole Length: 318 mm`).
* **Step-by-Step Resolution:**
  1. **Weight (`84.0 kg`) & Height (`183 cm`):** Both point to **Row `L`**.
  2. **Skier Type (`Type III`):** Move **down 2 rows** (`L` $\rightarrow$ `M` $\rightarrow$ **Row `N`**).
  3. **Age Adjustment (`Age = 32`, between `10` and `49`):** `0 row adjustment`.
  4. **Boot Sole Intersection (`Row N` $\times$ `Col 6: 311–330 mm` for `318 mm`):**
     $$\text{Exact Calculated DIN } (Z) = \mathbf{9.50}$$

```sql
-- Deterministic PostgreSQL Function for ISO 11088 Skier Code & DIN Z-Value Calculation
CREATE OR REPLACE FUNCTION fn_calculate_iso11088_din(
    p_weight_kg NUMERIC,
    p_height_cm NUMERIC,
    p_age_years INTEGER,
    p_skier_type VARCHAR, -- 'TYPE_I', 'TYPE_II', 'TYPE_III'
    p_boot_sole_mm INTEGER
) RETURNS TABLE(final_skier_code CHAR(1), din_z_value NUMERIC(4,2), safety_notes TEXT) AS $$
DECLARE
    v_weight_idx INTEGER;
    v_height_idx INTEGER;
    v_base_idx INTEGER;
    v_adj_idx INTEGER;
    v_codes CONSTANT CHAR(1)[] := ARRAY['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O'];
    v_col_idx INTEGER;
    v_din_matrix CONSTANT NUMERIC(4,2)[][] := ARRAY[
        -- <=230, 231-250, 251-270, 271-290, 291-310, 311-330, 331-350, >=351
        ARRAY[0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75], -- A
        ARRAY[1.00, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75], -- B
        ARRAY[1.50, 1.25, 1.25, 1.00, 1.00, 1.00, 1.00, 1.00], -- C
        ARRAY[2.00, 1.75, 1.50, 1.50, 1.25, 1.25, 1.25, 1.25], -- D
        ARRAY[2.50, 2.25, 2.00, 1.75, 1.50, 1.50, 1.50, 1.50], -- E
        ARRAY[3.00, 2.75, 2.50, 2.25, 2.00, 1.75, 1.75, 1.75], -- F
        ARRAY[3.50, 3.50, 3.00, 2.75, 2.50, 2.25, 2.00, 2.00], -- G
        ARRAY[4.50, 4.50, 4.00, 3.50, 3.00, 3.00, 2.75, 2.50], -- H
        ARRAY[5.50, 5.50, 5.00, 4.50, 4.00, 3.50, 3.50, 3.00], -- I
        ARRAY[6.50, 6.50, 6.00, 5.50, 5.00, 4.50, 4.00, 3.50], -- J
        ARRAY[7.50, 7.50, 7.00, 6.50, 6.00, 5.50, 5.00, 4.50], -- K
        ARRAY[8.50, 8.50, 8.50, 8.00, 7.00, 6.50, 6.00, 5.50], -- L
        ARRAY[10.00,10.00,10.00, 9.50, 8.50, 8.00, 7.50, 7.00], -- M
        ARRAY[11.50,11.50,11.50,11.00,10.00, 9.50, 9.00, 8.50], -- N
        ARRAY[12.00,12.00,12.00,12.00,11.50,11.00,10.50,10.00]  -- O
    ];
BEGIN
    v_weight_idx := CASE
        WHEN p_weight_kg <= 13 THEN 1 WHEN p_weight_kg <= 17 THEN 2 WHEN p_weight_kg <= 21 THEN 3
        WHEN p_weight_kg <= 25 THEN 4 WHEN p_weight_kg <= 30 THEN 5 WHEN p_weight_kg <= 35 THEN 6
        WHEN p_weight_kg <= 41 THEN 7 WHEN p_weight_kg <= 48 THEN 8 WHEN p_weight_kg <= 57 THEN 9
        WHEN p_weight_kg <= 66 THEN 10 WHEN p_weight_kg <= 78 THEN 11 WHEN p_weight_kg <= 94 THEN 12
        ELSE 13 END;

    v_height_idx := CASE
        WHEN p_height_cm <= 148 THEN 8 WHEN p_height_cm <= 157 THEN 9 WHEN p_height_cm <= 166 THEN 10
        WHEN p_height_cm <= 178 THEN 11 WHEN p_height_cm <= 194 THEN 12 ELSE 13 END;

    -- Conservative selection: earlier row closer to top of table
    v_base_idx := LEAST(v_weight_idx, v_height_idx);
    v_adj_idx := v_base_idx
        + CASE p_skier_type WHEN 'TYPE_II' THEN 1 WHEN 'TYPE_III' THEN 2 ELSE 0 END
        - CASE WHEN p_age_years <= 9 OR p_age_years >= 50 THEN 1 ELSE 0 END;

    v_adj_idx := GREATEST(1, LEAST(15, v_adj_idx));

    v_col_idx := CASE
        WHEN p_boot_sole_mm <= 230 THEN 1 WHEN p_boot_sole_mm <= 250 THEN 2
        WHEN p_boot_sole_mm <= 270 THEN 3 WHEN p_boot_sole_mm <= 290 THEN 4
        WHEN p_boot_sole_mm <= 310 THEN 5 WHEN p_boot_sole_mm <= 330 THEN 6
        WHEN p_boot_sole_mm <= 350 THEN 7 ELSE 8 END;

    final_skier_code := v_codes[v_adj_idx];
    din_z_value := v_din_matrix[v_adj_idx][v_col_idx];
    safety_notes := FORMAT('BaseIdx=%s, AdjIdx=%s (%s), SoleCol=%s', v_base_idx, v_adj_idx, final_skier_code, v_col_idx);
    RETURN NEXT;
END;
$$ LANGUAGE plpgsql IMMUTABLE;
```

---

## 6. Ski Workshop Waxing/Edge-Tuning Machine Counter (`Every 10 Rental Days`) & Kartalkaya Blizzard Stranded-Skier Rescue Protocol

### 6.1 Automated Ski & Snowboard Workshop Tuning Counter (`every 10 rental days`)
Rental skis and snowboards subjected to icy morning grooming and afternoon slush on Kartalkaya rapidly lose base wax saturation and $88^\circ / 89^\circ$ side-edge sharpness—causing beginners to catch edges or stall on flat traverses.

1. **Cumulative Rental-Day Counter (`rental_days_since_last_tune`):**
   * Every time a serialized pair of skis or a snowboard (`ski_inventory_assets.asset_barcode`) is scanned back in at the end of a rental day (`status = 'RETURNED_CLEARED'`), a database trigger increments `rental_days_since_last_tune` by `+1` and `lifetime_rental_days` by `+1`.
2. **Soft Warning (`9 Days`) & Hard Workshop Lockout (`10 Rental Days`):**
   * At **`rental_days_since_last_tune = 9`**, the return scanner chimes a yellow technician advisory (`TUNE_DUE_AFTER_NEXT_RENTAL`).
   * At **`rental_days_since_last_tune >= 10`** (or immediately if the return condition is logged as `EDGE_BASE_DAMAGE` / core-shot rock gouge), the asset status automatically transitions to **`WORKSHOP_TUNE_HOLD`** and is **hard-blocked from being assigned to a new guest (`ERR_SKI_ASSET_REQUIRES_WAX_AND_EDGE_TUNE`)**!
3. **Wintersteiger Ceramic Disc Edge & Hot-Wax Machine Integration:**
   * The Ski Workshop technician scans the locked ski barcode at the tuning bench (`SKI-02`) and executes the 3-step maintenance cycle:
     1. **P-Tex Base Repair & Stone Grind** (if `base_gouge_detected = TRUE`).
     2. **Ceramic Disc Side/Base Edge Beveling** (`89° side / 0.8° base` for recreational skis).
     3. **Infrared Hot-Wax Roller & Brushing** (applying hydrocarbon temperature-specific wax matching next day's Kartalkaya snow forecast: `Yellow -0°C to -4°C`, `Red -4°C to -12°C`, or `Blue < -12°C`).
   * **Electronic Release Torque Bench Test (*Every 30 Rental Days or Pre-Season*):** At `rental_days_since_binding_test >= 30`, the ski must also pass an **ISO 11088 Electronic Binding Torque Tester** verification (checking that actual mechanical release torque is within $\pm 15\%$ of the indicator scale) before resetting `rental_days_since_last_tune = 0` and returning to `AVAILABLE_READY`.

---

### 6.2 Kartalkaya Blizzard Stranded-Skier Rescue & Escalation Protocol (*Tipide Dağda Misafir Arama-Kurtarma Protokolü*)

Kartalkaya sits at `1,850m–2,200m` elevation in the Köroğlu Mountains, where sudden Black Sea snow squalls (*tipi*), dense fog (*sis*), and `-15°C` windchill regularly drop visibility below `5 meters` around lift-closing time (`16:15–16:45`). To guarantee **zero guests are ever left behind on the mountain**, Panoptesh enforces a **4-Stage Cryptographic Roll-Call & Rescue Protocol**:

```
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │ 16:00 — STAGE 0: PRE-DEPARTURE PUSH & COACH STAGING AT KARTALKAYA PARKING            │
  │ • Panoptesh sends push + SMS to all `ON_MOUNTAIN` skiers:                             │
  │   "Bus #1–#4 boarding at West Drop-Off Zone at 16:15; final departure 16:45."        │
  │ • Guests returning by private car/taxi tap [Log Early/Self-Return] in Super-App      │
  │   (requires GPS verification outside Kartalkaya or Front Desk phone confirmation).   │
  └──────────────────────────────────────────┬───────────────────────────────────────────┘
                                             │
                                             ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │ 16:40 — STAGE 1: T - 5 MIN HEADCOUNT DISCREPANCY LOCK (`ERR_MISSING_SKIER_HOLD`)     │
  │ • Coach drivers' tablets cross-sync via LTE/Starlink mesh across all buses           │
  │   (so a guest who took Bus #1 in the morning can board Bus #3 in the afternoon!).    │
  │ • If ANY guest with `outbound_boarded_at IS NOT NULL` has neither tapped onto ANY    │
  │   return bus nor logged verified self-return, the fleet locks departure and fires    │
  │   a Stage 1 Automated Robocall + WhatsApp Live-Location Request to the missing       │
  │   guest and their traveling companions.                                              │
  └──────────────────────────────────────────┬───────────────────────────────────────────┘
                                             │ [If still unaccounted at 16:50 (T + 5m)]
                                             ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │ 16:50 — STAGE 2: SKIPASS LAST-TURNSTILE QUERY & MOUNTAIN CAFÉ SWEEP                  │
  │ • Panoptesh queries the Kartalkaya Lift Turnstile API for `skipass_card_serial`:      │
  │   identifies exact last chairlift boarded & timestamp (e.g., "Çamçukuru Chairlift    │
  │   at 15:52 — North Bowl Sector").                                                    │
  │ • Narven Mountain Liaison Officer checks Kartalkaya summit/base cafés and ski        │
  │   infirmary while main coaches depart with a dedicated **4x4 Heated Chase Van**      │
  │   remaining behind at the mountain staging point.                                    │
  └──────────────────────────────────────────┬───────────────────────────────────────────┘
                                             │ [If unaccounted at 17:05 (Sunset / Dusk)]
                                             ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │ 17:05 — STAGE 3: JAK (JANDARMA ARAMA KURTARMA) & AFAD SNOWMOBILE ESCALATION          │
  │ • Automatic high-priority alert fires to Narven GM, Security Director (`OPS-12`),    │
  │   and **Kartalkaya Jandarma Arama Kurtarma (JAK) / AFAD** station.                   │
  │ • Transmits digital SAR Packet: Guest photo, clothing/helmet color (logged at        │
  │   Ski Room check-out!), age/medical profile, mobile IMEI/number, last Skipass lift   │
  │   gate, and last Super-App GPS breadcrumb.                                           │
  │ • Upon recovery, the 4x4 Chase Van transports the guest to Narven with pre-staged    │
  │   medical hypothermia check (`FTR-01`) and hot thermal recovery room.                │
  └──────────────────────────────────────────────────────────────────────────────────────┘
```

#### Cross-Bus Boarding Flexibility & Family Group Cohesion Guard
* **Cross-Bus Mesh Sync:** Families often split up on the slopes and board different coaches in the parking lot. All Narven Ski Coaches share a real-time **Cross-Bus Manifest Mesh** (`shuttle_date` scope): when a guest taps onto *any* Narven coach (`Bus #1..#6`), their status flips to `SAFELY_RETURNED` across every driver's tablet simultaneously.
* **Unaccompanied Minor Guard:** If a minor (`age < 18`) taps onto a return bus without at least one adult from the same `reservation_id` aboard (or vice versa), the driver's tablet sounds an immediate `FAMILY_SPLIT_WARNING` to verify where the parent or child is before closing the coach doors.

```sql
-- 3. Ski & Snowboard Inventory Assets & 10-Day Workshop Tuning Counter
CREATE TABLE ski_inventory_assets (
    asset_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_barcode VARCHAR(48) UNIQUE NOT NULL,
    equipment_category VARCHAR(24) NOT NULL CHECK (equipment_category IN ('ALPINE_SKI', 'SNOWBOARD', 'SKI_BOOT', 'SNOWBOARD_BOOT', 'HELMET', 'POLES')),
    brand_model VARCHAR(80) NOT NULL,
    length_cm_or_mondo NUMERIC(5,1) NOT NULL,
    binding_min_din NUMERIC(4,2),
    binding_max_din NUMERIC(4,2),
    rental_days_since_last_tune INTEGER NOT NULL DEFAULT 0,
    max_rental_days_before_tune INTEGER NOT NULL DEFAULT 10,
    rental_days_since_binding_test INTEGER NOT NULL DEFAULT 0,
    lifetime_rental_days INTEGER NOT NULL DEFAULT 0,
    last_wax_edge_tuned_at TIMESTAMPTZ,
    last_electronic_torque_tested_at TIMESTAMPTZ,
    status VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE_READY' CHECK (status IN ('AVAILABLE_READY', 'OUT_ON_SLOPE', 'WORKSHOP_TUNE_HOLD', 'BINDING_TORQUE_TEST_HOLD', 'RETIRED')),
    CONSTRAINT chk_tune_hold_enforced CHECK (
        status != 'AVAILABLE_READY' OR rental_days_since_last_tune < max_rental_days_before_tune
    )
);

-- 4. Ski Workshop Wax, Edge & Electronic Binding Torque Maintenance Log
CREATE TABLE ski_workshop_maintenance_logs (
    maint_log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID NOT NULL REFERENCES ski_inventory_assets(asset_id),
    technician_staff_id UUID NOT NULL,
    service_type VARCHAR(32) NOT NULL CHECK (service_type IN ('ROUTINE_10DAY_WAX_EDGE', 'PTEX_CORE_REPAIR', 'ISO11088_ELECTRONIC_TORQUE_TEST')),
    side_edge_angle_deg NUMERIC(4,1) DEFAULT 89.0,
    base_edge_bevel_deg NUMERIC(3,1) DEFAULT 0.8,
    wax_temp_grade VARCHAR(24) CHECK (wax_temp_grade IN ('YELLOW_WARM', 'RED_UNIVERSAL', 'BLUE_ARCTIC')),
    measured_toe_torque_nm NUMERIC(6,2),
    measured_heel_torque_nm NUMERIC(6,2),
    torque_deviation_pct NUMERIC(5,2),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```


---

### 6.3 Heated Ski Locker Ozone Cycle, Unreturned Gear Checkout Interlock & Replacement Fee Matrix

#### 1. Heated Boot-Dryer Ski Locker (`Isıtmalı & Ozonlu Kayak Dolabı`) Automation
* When a guest rents ski/snowboard equipment (or brings privately owned skis stored in the Ski Room), Panoptesh assigns a dedicated **Heated Ski Locker (`Locker #SL-001..#SL-240`)** bound to the family's MIFARE DESFire EV3 wristbands.
* **Post-Return Drying & Sanitization Cycle (`17:30–21:30`):**
  * As soon as the return shuttle arrives from Kartalkaya and the guest taps their wristband to close their ski locker, the locker PLC automatically triggers a **180-minute `42°C` forced-air boot drying cycle** followed by a **15-minute low-concentration ozone deodorization pulse** so boots and gloves are bone-dry, warm, and odor-free at `07:30` the next morning.

#### 2. Hard Checkout Interlock (`FO-06`) & Automated Damaged/Unreturned Gear Fee Schedule
* If a guest attempts to check out at the Front Desk, Kiosk, or Mobile Express Check-Out while any `ski_equipment_rentals` row for their `reservation_id` is still in `status = 'OUT_ON_SLOPE'`, Panoptesh blocks checkout with **`ERR_UNRETURNED_SKI_EQUIPMENT_HOLD`**, listing the exact unreturned barcodes (`e.g., Alpine Ski #SK-1042, Helmet #HM-088`).
* If gear is returned with severe rock/asphalt abuse (`EDGE_BASE_DAMAGE` requiring core P-Tex weld) or is lost (`LOST_UNRETURNED`), the Ski Room terminal posts the pre-agreed **Contractual Repair / Replacement Tariff** directly to Guest Folio Window 2:

| Equipment Category | Normal Snow Wear (Light Scratches) | Core-Shot / Edge Abuse Repair (`EDGE_BASE_DAMAGE`) | Unreturned / Total Loss Replacement (`LOST_UNRETURNED`) | Turkish THP Revenue / Recovery GL |
| :--- | :---: | :---: | :---: | :---: |
| **Recreational Carve Skis + Bindings** | `0.00 TRY` *(Covered by 10-Day Tune)* | `950.00 TRY` *(P-Tex Weld + Grind)* | `18,500.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |
| **VIP Performance / Carbon Skis** | `0.00 TRY` *(Covered by 10-Day Tune)* | `1,450.00 TRY` | `34,000.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |
| **All-Mountain Snowboard + Bindings** | `0.00 TRY` *(Covered by 10-Day Tune)* | `900.00 TRY` | `16,000.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |
| **Alpine Ski / Snowboard Boots** | `0.00 TRY` *(Ozone Sanitized)* | `600.00 TRY` *(Broken Boa/Buckle)* | `9,500.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |
| **CE EN 1077 Ski Helmet / Goggles** | `0.00 TRY` | `450.00 TRY` *(Cracked Visor)* | `3,800.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |
| **Aluminum / Carbon Ski Poles (Pair)** | `0.00 TRY` | `350.00 TRY` *(Bent Shaft)* | `1,600.00 TRY` | `602.09.001 Hasar/Kayıp Tazminat` |

```sql
-- 5. Trigger: Enforce 10-Rental-Day Workshop Tune Lockout & Hard Checkout Interlock
CREATE OR REPLACE FUNCTION trg_fn_ski_return_and_tune_counter()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'RETURNED_CLEARED' AND OLD.status = 'OUT_ON_SLOPE' THEN
        UPDATE ski_inventory_assets
        SET rental_days_since_last_tune = rental_days_since_last_tune + 1,
            rental_days_since_binding_test = rental_days_since_binding_test + 1,
            lifetime_rental_days = lifetime_rental_days + 1,
            status = CASE
                WHEN NEW.return_condition = 'EDGE_BASE_DAMAGE' THEN 'WORKSHOP_TUNE_HOLD'
                WHEN rental_days_since_binding_test + 1 >= 30 THEN 'BINDING_TORQUE_TEST_HOLD'
                WHEN rental_days_since_last_tune + 1 >= max_rental_days_before_tune THEN 'WORKSHOP_TUNE_HOLD'
                ELSE 'AVAILABLE_READY'
            END
        WHERE asset_barcode = NEW.ski_or_board_barcode;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ski_return_tune_increment
AFTER UPDATE OF status ON ski_equipment_rentals
FOR EACH ROW EXECUTE FUNCTION trg_fn_ski_return_and_tune_counter();
```
