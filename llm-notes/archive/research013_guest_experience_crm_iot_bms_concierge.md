# Strategic Functional & Technical Specification: Omnichannel Guest Experience, CRM, Loyalty, Concierge, Kids Club, Adventure Park, Infirmary & Smart Room IoT/BMS

**Document Reference:** `SPEC-PANOPTESH-GX-IOT-013`  
**Classification:** Core Functional, Guest Journey & IoT/Campus Operations Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — 450+ Residential/Hotel Units, *Mini Club*, *Macera Parkı* (Zipline, Ropes, ATV, Bikes), *Revir* (On-Site Clinic), *Kapalı Sokaklar*, EV Charging & Smart Heating/Thermal BMS  
**Competitive Benchmarks:** ALICE by Actabl, Duve, Canary Technologies, Amadeus HotSOS, ElektraWeb CRM & Sadakat, Interel / Assa Abloy VingCard GRMS (KNX/BACnet/Modbus)

---

## 1. Executive Overview & Retrospective Architectural Reasoning

A 450,000 $m^2$ forest-and-thermal town like **Narven Termal Kasaba** is not merely a building with bedrooms—it is a self-contained town (*Kasaba*) where families spend 7 to 14 days interacting with dozens of physical touchpoints:
* **Why Standard PMS Guest Modules Fail at Resort Scale:**
  1. **Child Safety in a 450,000 $m^2$ Forest Campus:** Families bring thousands of children to the *Mini Club*, indoor pools, and *Macera Parkı*. Checking a child into the Kids Club on a paper clipboard is a massive liability; if an unauthorized person or non-custodial relative picks up a child, it is catastrophic. Panoptesh implements **Cryptographic Guardian-Child Dual-Wristband Handshake** at Mini Club gates.
  2. **High-Risk Outdoor Adventure Operations (*Macera Parkı*):** Operating ziplines, high-rope courses, climbing walls, and forest ATV/UTV safaris requires binding **Digital Risk Waivers (*Sorumluluk Reddi ve Güvenlik Beyannamesi*)**, mandatory **Min/Max Weight & Height Interlocks**, and **Equipment Usage-Hour Safety Counters** (automatically locking out a climbing harness, carabiner, or ATV after $N$ hours of use until a certified technician signs off an inspection).
  3. **Bolu Winter Heating Costs & Empty-Unit Energy Waste:** In Bolu winters ($-10^\circ\text{C}$ to $-15^\circ\text{C}$), heating 400+ apartments and villas represents one of Narven's largest operating expenses. Leaving empty units at $24^\circ\text{C}$ burns millions of TRY in natural gas/geothermal energy; conversely, letting a guest walk into a freezing $12^\circ\text{C}$ villa ruins the arrival experience. Connecting the PMS reservation state machine directly to the **BMS / GRMS (KNX/Modbus thermostats & smart meters)** automatically pre-heats the unit $T-90$ minutes before arrival (or upon ANPR gate entry) and drops it to an anti-freeze setback ($15^\circ\text{C}$) 15 minutes after check-out.

```mermaid
graph TB
    subgraph Omnichannel_CRM["1. Omnichannel Guest Journey, CRM & Loyalty (Duve / Canary / ElektraWeb)"]
        Journey[Automated Lifecycle Messaging<br/>WhatsApp, SMS, Email, PWA Push]
        Loyalty[Multi-Tier Loyalty, Points & Gift Cards<br/>Earn/Burn Across Rooms, Spa, POS, Adventure]
        VIPAuto[40+ Profile Preferences & VIP Setup Engine<br/>Allergies, Pillow, Birthday/Anniversary Tasks]
        CTI[PBX / Call Center CTI Popup<br/>Instant Caller Identity, Folio & History]
    end

    subgraph Concierge_Bell_Valet["2. Concierge, Valet, EV & Lost-and-Found (ALICE by Actabl Superset)"]
        ValetEV[Valet Ticket, Car Retrieval & EV Charger kWh Billing]
        LostFound[Photo-Logged Lost & Found<br/>Profile Match, Shipping & 90-Day Custody]
        DigitalTip[Cashless Staff Tipping & Service SLA Tracker]
    end

    subgraph Campus_Safety_Activities["3. Mini Club, Adventure Park & Infirmary (Narven Campus)"]
        MiniClub[Mini Club Guardian-Child Dual-RFID Gate<br/>Custody Handshake & Allergy Badges]
        AdvPark[Macera Parkı: Zipline, Ropes & ATV<br/>Digital Waiver, Weight Gate & Gear Hour Lockout]
        Revir[On-Site Infirmary / Revir EMR<br/>Incident Log, Ambulance & Automatic Safety DÖF]
    end

    subgraph SmartRoom_BMS["4. Smart Room GRMS, IoT & Utility Sub-Metering (KNX / Modbus)"]
        Thermostat[PMS-Driven HVAC Pre-Heat & Setback<br/>Check-in / ANPR Trigger vs Vacant Eco Mode]
        LeakSensor[Thermal Flood & Balcony Door Sensors<br/>Auto Motorized Valve Cutoff]
        SubMeter[Timeshare Stay Utility Sub-Metering<br/>Check-In vs Check-Out kWh / m³ Auto-Folio Post]
    end

    Journey --> VIPAuto
    Loyalty --> Journey
    CTI --> Concierge_Bell_Valet
    MiniClub --> Revir
    AdvPark --> Revir
    Thermostat --> SubMeter
    LeakSensor --> SubMeter
```

---

## 2. Omnichannel Guest Experience, CRM & Multi-Tier Loyalty Suite

### 2.1 8-Stage Automated Guest & Owner Lifecycle Journey
All outbound marketing messages strictly verify **İYS (*İleti Yönetim Sistemi*)** opt-in status (`P2-G04`), whereas transactional/operational notifications use exempt service templates:
1. **Stage 1: Post-Booking / Pre-Arrival ($T-30\text{d}$ to $T-7\text{d}$):** Confirmation voucher, timeshare consignment vs. occupancy prompt (Rule 11), earlybird discounted open-buffet and *Aile Banyosu* upsell links.
2. **Stage 2: Express Online Check-In ($T-24\text{h}$):** Mobile link to scan family passports/TCKKs, sign KVKK illumination/consent forms, register vehicle license plate for ANPR gate barrier entry, and select expected arrival hour (driving housekeeping Gantt prioritization and BMS pre-heating!).
3. **Stage 3: Arrival Day & Room Readiness Push ($T-0$):** If the family arrives at `11:00` before their apartment is ready (`P2-K08`), they receive active wristbands for thermal/cafe access and a live WhatsApp/PWA notification the second the Housekeeping Supervisor marks their unit `INSPECTED_READY`.
4. **Stage 4: In-Stay Pulse Check ($T+4\text{h}$ after Check-In):** Automated 1-tap satisfaction pulse (*"How is your apartment and room temperature? Rate 1–5"*). Any score $\le 3$ immediately opens a high-priority Front Office / Housekeeping recovery ticket before a bad review festers!
5. **Stage 5: In-Stay Contextual Nudge:** Weather-aware and occupancy-aware nudges (e.g., if raining/snowing in Bolu and Ashvin SPA has empty afternoon massage slots, push a 20% off last-minute thermal massage offer to in-house guests).
6. **Stage 6: Express Mobile Check-Out ($T-2\text{h}$ before Departure):** Live folio review on smartphone, 3D Secure 2.0 balance settlement, 1-tap bellboy luggage pickup request, and valet car retrieval request.
7. **Stage 7: Post-Stay Survey & Review Routing ($T+24\text{h}$ after Check-Out):** Internal multi-department CSAT/NPS survey; happy guests (NPS 9–10) are prompted with deep links to Google Maps, TripAdvisor, and Otelpuan, while detractors route to the ISO 10002 Guest Relations recovery queue.
8. **Stage 8: Win-Back, Anniversary & Birthday Automation:** Automated special offers on wedding anniversaries, birthdays, and historical stay dates.

### 2.2 40+ Attribute Guest Preference Matrix & VIP Celebration Automation
* **Structured Preference Taxonomy:**
  * **Room & Sleep:** Orthopedic/feather/hypoallergenic pillow, baby crib (*bebek yatağı*), bed guard rail, extra prayer rug (*seccade*), high floor vs. ground floor, elevator proximity, quiet forest view.
  * **Dietary & Medical:** Celiac/Gluten-free, lactose intolerance, nut allergy, diabetic, hypertension (linked to thermal gate!).
  * **VIP & Occasion Triggers:** When a reservation includes a guest whose birth date (`MM-DD`) or wedding anniversary falls within `stay_daterange`, the system automatically generates three linked department tasks:
    1. **Patisserie Task:** Prepare complimentary birthday/anniversary cake for delivery at `16:00`.
    2. **Housekeeping Task:** Room swan/floral setup.
    3. **Restaurant Hostess Alert:** Flag table at *Nar/Kızılcık Restoran* upon evening wristband tap.

### 2.3 Multi-Tier Loyalty Program, Gift Cards & Cashless Staff Tipping
* **Loyalty Tiers & Point Ledger (`Rule 3-bis` Append-Only):**
  * Configurable tiers (e.g., `Pine -> Cedar -> Oak -> Narven Elite / Deeded VIP`).
  * Earn points via L4 AST formulas on direct room bookings, thermal spa treatments, and F&B spend; burn points for room upgrades, *Aile Banyoları*, or *Macera Parkı* passes.
* **Gift Cards & Corporate Vouchers (*Hediye Çeki & Kurumsal Kupon*):**
  * Supports monetary value gift cards (tracked as unearned liability until redeemed) and experience vouchers (e.g., *"2-Night Thermal Weekend + Couple Massage Gift Certificate"*).
* **Digital Staff Tipping (*Dijital Bahşiş*):**
  * Guests can scan a QR code or tap their phone after housekeeping, bellboy, valet, or spa service to leave a credit-card tip, tracked in a dedicated pass-through tip liability ledger for transparent payroll distribution (`P2-H05`).

---

## 3. Concierge, Valet, EV Charging & Lost-and-Found Suite (ALICE Superset)

### 3.1 Valet, Parking Zones, Shuttle Bus & EV Charging Station Management
* **Digital Valet Ticketing & Car Retrieval:**
  * Upon arrival, Valet scans the vehicle license plate + logs four-corner walkaround photos (preventing false vehicle damage claims!), records key hook slot number (`Key Box B-14`) and parking zone (`Outdoor Lot 3 / Covered Garage A`), and links the vehicle to the guest's wristband.
  * When checking out or heading to Bolu city center, the guest taps **"Request My Car"** in the PWA; the Valet dashboard flashes with a 7-minute SLA countdown and texts the guest when the car is idling at the lobby door.
* **EV Charging Station Integration (OCPP 1.6J / 2.0.1):**
  * Integrates with on-campus electric vehicle chargers via Open Charge Point Protocol (OCPP).
  * Guests tap their RFID wristband at the EV pedestal to start charging; consumed `kWh` and idle-parking fees are automatically posted to their room folio (`EV_CHARGING_CC`)!

### 3.2 Photo-Logged Lost & Found Custody Lifecycle (*Kayıp Eşya Yönetimi*)
1. **Item Discovery & Registration:** Staff member photographs the found item, selects category (`HIGH_VALUE_JEWELRY_ELECTRONICS`, `DOCUMENTS_ID`, `CLOTHING`, `TOYS`, `PERISHABLE`), and logs the exact room/zone and timestamp. High-value items require dual-custody L2 Safe Deposit Vault sign-off.
2. **Automated Profile Match:** If found in `Room 204` after check-out, the system automatically links the item to the last departed reservation's `master_account_id` and offers a 1-click WhatsApp/SMS inquiry (*"Did you leave a black charger in Apartment 204?"*).
3. **Return, Cargo Shipping or 90-Day Statutory Disposition:**
   * **In-Person Pickup:** Captures recipient ID and tablet signature.
   * **Domestic Cargo Dispatch (*Karşı Ödemeli / Otel Ödemeli Kargo*):** Generates shipping label (Yurtiçi/Aras/MNG Kargo) and tracks waybill number.
   * **Unclaimed Custody Expiry:** After L4-configured retention days (`lost_found.custody_days`, e.g., 90 days), prompts L2/L3 committee forcharity donation, finder award, or disposal protocol (*Tutanak*).

---

## 4. Narven Campus Specialties: Mini Club, *Macera Parkı* & *Revir* (Infirmary)

### 4.1 Mini Club (Kids Club) Dual-RFID Custody Gate
* **Cryptographic Guardian-Child Pairing:**
  * At Front Desk check-in, every minor's wristband (`child_band_id`) is explicitly bound to authorized adult guardian wristbands (`authorized_guardian_band_ids[]`) within the family reservation.
  * **Drop-Off:** Both child and parent tap at the Mini Club tablet; staff review mandatory allergy/medical badges, toilet-training notes, and emergency contact phone.
  * **Pick-Up Interlock:** A child **cannot** be checked out of the Mini Club unless an authorized guardian taps their matching wristband (or presents physical ID verified by L2 Security if a wristband was lost). Attempting pick-up with an unlinked adult wristband fires a red security alert on the terminal!

### 4.2 Forest Adventure Park (*Macera Parkı*) Safety, Waivers & Gear Lifecycle
Narven's *Macera Parkı* (Zipline, High Ropes, Climbing Wall, Giant Swing, ATV/UTV Safari, Mountain Bikes) carries physical safety requirements:
1. **Mandatory Digital Liability Waiver (*Dijital Sorumluluk ve Güvenlik Beyannamesi*):**
   * Before the Adventure Park turnstile unlocks for a wristband, the system verifies a signed digital waiver on file for that stay (signed by an adult guardian for participants under 18).
2. **Biometric / Physical Safety Bounds Gate:**
   * Each activity defines `min_age_months`, `min_height_cm`, `max_height_cm`, `min_weight_kg`, and `max_weight_kg` (e.g., Zipline requires `35 kg <= weight <= 110 kg`). Connected scale at the harness station validates weight before issuing a harness tag!
3. **PPE & Vehicle Maintenance Hour Lockout (*Ekipman Ömür ve Bakım Sayacı*):**
   * Every Petzl harness, helmet, carabiner, steel pulley, mountain bike, and ATV has a barcode/UHF-RFID tag tracking **cumulative usage cycles / operating hours** and **manufactureretirement date**.
   * If an ATV reaches `50 operating hours` since its last brake/oil inspection, or a harness reaches its statutory retirement date, the dispatch scanner **hard-locks** the equipment (`SAFETY_LOCKOUT_MAINTENANCE_DUE`) and opens a Technical Maintenance ticket.
4. **Weather & Wind-Speed Auto-Suspension:**
   * Local anemometer/weather feed (or L2 Safety Officer toggle) suspends high-ropes and zipline bookings during high winds, lightning, or heavy icing, automatically refunding or rescheduling pre-booked slots.

### 4.3 On-Site Infirmary (*Revir*) & Emergency Incident Management
* **Clinical Incident Log (`T0` Turkey-Resident Encrypted Store):**
  * Nurse/doctor on duty logs guest or staff visits (vital signs, chief complaint, thermal heat exhaustion, pool slip, bee sting, food intolerance, first-aid consumables used).
  * **Cross-Module Safety Triggers:**
    * If a guest presents with **thermal hypotension/syncope**, the infirmary can temporarily suspend high-temp sauna/thermal turnstile access on their wristband for 24 hours (`MEDICAL_HOLD_24H`).
    * If 2+ guests report gastrointestinal symptoms within 12 hours, the system immediately fires an **ISO 22000 Critical Food Safety Alert** to the GM and Executive Chef, freezing the implicated buffet batch sample (*Şahit Numune*) for lab testing!
    * If a slip-and-fall occurs in a pool zone, an automatic **Facility Safety DÖF + Maintenance Inspection** ticket is created with location coordinates.

---

## 5. Smart Room IoT / GRMS, BMS Energy Automation & Timeshare Sub-Metering

### 5.1 Event-Driven HVAC & Lighting Automation (KNX / BACnet / Modbus Bridge)
The Local Edge Broker bridges Panoptesh room states to each apartment/villa's room controller:

| Room / Reservation Event | Target HVAC Mode | Setpoint (Winter / Summer) | Lighting & Water Valve Action |
| :--- | :--- | :--- | :--- |
| **`VACANT_UNASSIGNED` (>24h)** | Deep Eco / Anti-Freeze | $14^\circ\text{C}$ / $28^\circ\text{C}$ | Master power off (fridge circuit kept live); domestic hot/thermal water motorized valve **CLOSED**. |
| **`PRE_ARRIVAL_T_MINUS_90M` or `ANPR_GATE_ARRIVAL`** | Comfort Pre-Conditioning | $22.5^\circ\text{C}$ / $23^\circ\text{C}$ | Welcome corridor scene ready; motorized water valve **OPENED**. |
| **`OCCUPIED_GUEST_IN_ROOM`** | Guest Control (Clamped to L4 bounds) | $19^\circ\text{C}$–$25^\circ\text{C}$ | Full guest control. If balcony door open $> 120\text{s}$, HVAC pauses automatically. |
| **`OCCUPIED_GUEST_AT_SPA_OR_BUFFET`** *(Detected via Turnstile Tap)* | Mild Eco Setback | $-1.5^\circ\text{C}$ setback | Saves 12–18% heating energy while family is at dinner or thermal pools! |
| **`CHECKED_OUT_DIRTY`** | Ventilation / Cleaning Mode | $18^\circ\text{C}$ | Housekeeping lighting scene active; resets to Deep Eco once inspected if no same-day arrival. |
| **`FLOOD_SENSOR_TRIPPED`** | Emergency Alert | Unchanged | Immediately closes apartment cold + thermal water motorized supply valves and pages on-duty plumber! |

### 5.2 Automated Timeshare Utility Sub-Metering (*Devremülk Sayaç Okuma ve Yansıtma*)
For timeshare contracts or long-stay rentals where electricity, heating calories (*kalorimetre*), or water are billed by actual consumption (or include a free quota of e.g. `100 kWh/week` with overage billing):
* At exact **Check-In** and **Check-Out** timestamps, the Edge Broker reads the apartment's M-Bus / Modbus smart meters (`elec_kwh`, `heating_mwh`, `cold_water_m3`, `thermal_water_m3`)—or prompts housekeeping to snap a photo of the meter with OCR verification.
* The L4 AST Engine subtracts any contractually included free quota and posts exact utility overage charges (`(\text{CheckOutReading} - \text{CheckInReading} - \text{Quota}) \times \text{UnitTariff}`) to **Folio Window W3 (Owner Utility Ledger)** prior to departure!

---

## 6. Production PostgreSQL DDL Schema (GX, Campus Safety, Adventure Park & IoT/BMS)

```sql
-- =============================================================================
-- 1. MINI CLUB GUARDIAN-CHILD CUSTODY & ADVENTURE PARK SAFETY ENGINE
-- =============================================================================
CREATE TABLE gx_miniclub_custody_sessions (
    custody_session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL,
    child_master_id UUID NOT NULL,
    child_band_id UUID NOT NULL,
    authorized_guardian_band_ids UUID[] NOT NULL,
    dropped_off_by_band_id UUID NOT NULL,
    dropped_off_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    allergy_medical_alerts TEXT[],
    picked_up_by_band_id UUID,
    picked_up_at TIMESTAMPTZ,
    staff_ attendant_id UUID NOT NULL,
    session_status VARCHAR(24) NOT NULL DEFAULT 'IN_CLUB' CHECK (
        session_status IN ('IN_CLUB','RELEASED_TO_GUARDIAN','SECURITY_OVERRIDE_RELEASE')
    ),
    CONSTRAINT chk_pickup_guardian_authorized CHECK (
        picked_up_by_band_id IS NULL
        OR picked_up_by_band_id = ANY(authorized_guardian_band_ids)
        OR session_status = 'SECURITY_OVERRIDE_RELEASE'
    )
);

CREATE TABLE adv_equipment_assets (
    equipment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_tag_code VARCHAR(64) NOT NULL,
    equipment_category VARCHAR(32) NOT NULL CHECK (equipment_category IN (
        'HARNESS','HELMET','CARABINER_PULLEY','ATV_UTV','MOUNTAIN_BIKE','CLIMBING_ROPE'
    )),
    serial_number VARCHAR(128),
    manufactured_date DATE NOT NULL,
    statutory_retirement_date DATE NOT NULL,
    cumulative_usage_hours NUMERIC(10,2) NOT NULL DEFAULT 0,
    max_hours_between_inspections NUMERIC(10,2) NOT NULL,
    hours_at_last_inspection NUMERIC(10,2) NOT NULL DEFAULT 0,
    safety_status VARCHAR(32) NOT NULL DEFAULT 'CERTIFIED_READY' CHECK (safety_status IN (
        'CERTIFIED_READY','SAFETY_LOCKOUT_MAINTENANCE_DUE','RETIRED_DESTROYED','QUARANTINED_DAMAGED'
    )),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);

CREATE UNIQUE INDEX uq_adv_asset_tag
    ON adv_equipment_assets (asset_tag_code) WHERE deleted_at IS NULL;

-- =============================================================================
-- 2. SMART ROOM BMS TELEMETRY & TIMESHARE UTILITY SUB-METERING
-- =============================================================================
CREATE TABLE iot_unit_meter_snapshots (
    snapshot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL,
    reservation_id UUID,
    snapshot_event VARCHAR(24) NOT NULL CHECK (snapshot_event IN (
        'CHECK_IN_START','CHECK_OUT_END','NIGHT_AUDIT_POLL','MANUAL_OCR_READ'
    )),
    electricity_kwh NUMERIC(14,4) NOT NULL,
    heating_calorimeter_kwh NUMERIC(14,4) NOT NULL,
    cold_water_m3 NUMERIC(14,4) NOT NULL,
    thermal_water_m3 NUMERIC(14,4) NOT NULL,
    source_mode VARCHAR(16) NOT NULL CHECK (source_mode IN ('MODBUS_AUTO','MBUS_AUTO','MANUAL_PHOTO_OCR')),
    meter_photo_uri TEXT,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 3. PHOTO-LOGGED LOST & FOUND CUSTODY LOGBOOK
-- =============================================================================
CREATE TABLE fo_lost_and_found_items (
    lost_item_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tracking_code VARCHAR(32) NOT NULL,
    found_node_id UUID,
    found_zone_description VARCHAR(255) NOT NULL,
    item_category VARCHAR(32) NOT NULL CHECK (item_category IN (
        'HIGH_VALUE_VAULT','ID_PASSPORT_WALLET','ELECTRONICS','CLOTHING','TOYS_KIDS','OTHER'
    )),
    item_description TEXT NOT NULL,
    item_photo_uris TEXT[] NOT NULL,
    matched_master_account_id UUID,
    vault_bin_location VARCHAR(64) NOT NULL,
    custody_status VARCHAR(32) NOT NULL DEFAULT 'IN_CUSTODY' CHECK (custody_status IN (
        'IN_CUSTODY','CLAIMED_IN_PERSON','SHIPPED_BY_CARGO','DISPOSED_BY_PROTOCOL'
    )),
    cargo_tracking_number VARCHAR(64),
    claim_signature_uri TEXT,
    retention_expires_at DATE NOT NULL,
    found_by_staff_id UUID NOT NULL,
    found_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    deleted_by UUID,
    deletion_reason TEXT,
    deleted_by_tx_id UUID
);
```

