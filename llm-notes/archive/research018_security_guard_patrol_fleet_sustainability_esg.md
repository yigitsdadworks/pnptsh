# Strategic Functional & Technical Specification: Campus Security, NFC Guard Patrols, CCTV Event Bookmarking, Electric Buggy Dispatch, Vehicle Fleet & Mandatory GSTC Stage-3 Sustainability (ESG) Engine

**Document Reference:** `SPEC-PANOPTESH-SEC-FLEET-ESG-018`  
**Classification:** Core Functional, Physical Security, Campus Mobility & Environmental Compliance Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — 450,000 $m^2$ Forest Perimeter, Electric Club-Car/Buggy Fleet, VIP Transfer Vans, Snowplow Equipment & TGA/GSTC Stage-3 Sustainable Tourism Certification  
**Competitive Benchmarks:** Guardso / TrackTik Guard Tour, ONVIF Profile S/G VMS Bookmarking, GSTC Hotel Criteria (Türkiye Sürdürülebilir Turizm Programı), Çevre Bakanlığı MoTAT / Sıfır Atık

---

## 1. Executive Overview & Retrospective Architectural Reasoning

1. **Securing a 450,000 $m^2$ Forest & Thermal Campus (*Bekçi Tur, Taşeron İSG ve CCTV İşaretleme*):**
   * *Reasoning:* Narven sits inside a vast pine forest with remote geothermal pump stations, boiler houses, villa blocks, and perimeter gates. Night security guards must patrol critical checkpoints in $-10^\circ\text{C}$ winter weather; if a guard slips on ice or skips a remote thermal well house, management must know immediately. Furthermore, external maintenance contractors entering the site to service elevators or high-pressure steam boilers pose severe **6331 Sayılı İş Sağlığı ve Güvenliği (İSG)** liability if allowed into technical zones without verified SGK entry, OHS training certificates, and Work Permits (*İş İzin Belgesi*).
2. **Campus Mobility: The Electric Buggy / Club-Car Dispatch Problem (*Kampüs İçi Ring ve Buggy Çağrı Sistemi*):**
   * *Reasoning:* Because Narven restricts internal road traffic to preserve a pedestrian-friendly, quiet forest town environment (*Kapalı Sokaklar* & forest paths), guests checking into distant Apartment Blocks or Villas with 6 suitcases, elderly thermal cure patients, and VIPs depend on a fleet of **Electric Club-Cars / Buggies**. Relying on walkie-talkie shouting (*"Buggy 4, go to Villa 12!"*) results in 25-minute guest waits and dead buggy batteries during Friday mass turnovers. Panoptesh implements an **Uber-Style Campus Buggy Dispatch & Battery Rotation Engine**.
3. **Mandatory Turkish GSTC Stage-3 Sustainable Tourism Certification (*Türkiye Sürdürülebilir Turizm Belgesi Zorunluluğu*):**
   * *Reasoning:* The Ministry of Culture and Tourism and TGA require all 4–5 star resorts and holiday villages to maintain **Stage-3 GSTC Sustainable Tourism Certification** as a condition of their Tourism Operating License (*Turizm İşletme Belgesi*). Auditors require auditable, per-occupied-room and per-guest-night logs of **Scope 1 & 2 Carbon Emissions ($\text{kg CO}_2\text{e}$)**, **Water Intensity ($\text{Liters / Guest-Night}$)**, **Geothermal Reinjection Ratios**, **Food Waste per Cover** (linked from Suite 8's Buffet Waste scale!), and **Zero-Waste (*Sıfır Atık*) / MoTAT Hazardous Waste Manifests**.

```mermaid
graph TB
    subgraph Security_Suite["1. Campus Security, NFC Guard Patrols, OHS Gate & CCTV"]
        GuardTour[NFC / BLE Guard Tour Checkpoints<br/>Perimeter, Boiler & Well Patrols + Man-Down Alert]
        ContractorGate[Contractor & Visitor Gate Control<br/>6331 İSG Docs, Hot-Work Permits & Temp RFID]
        CCTVBook[ONVIF / RTSP CCTV Event Bookmarker<br/>Auto-Tags POS Voids, Vault Opens & Gate Overrides]
    end

    subgraph Buggy_And_Fleet["2. Campus Electric Buggy Dispatch & Off-Campus Fleet"]
        BuggyApp[Uber-Style Buggy Request & Routing<br/>Guest PWA / Bell Desk -> Driver Tablet + SoC Battery Lock]
        FleetMaint[Transfer Vans, Staff Shuttles & Snowplows<br/>Fuel, KM, TÜVTÜRK, Insurance & GPS Telemetry]
    end

    subgraph GSTC_ESG_Engine["3. Mandatory GSTC Stage-3 & Sıfır Atık ESG Hub"]
        CarbonCalc[Scope 1/2/3 Carbon Footprint Calculator<br/>kg CO2e per Occupied Room-Night]
        WaterGeo[Water Intensity & Geothermal Reinjection Ledger<br/>Liters/Guest-Night & Well Extraction vs Reinjection]
        WasteMoTAT[Sıfır Atık & MoTAT Hazardous Waste Tracker<br/>Packaging, Organic, Waste Oil, Medical & Battery]
    end

    GuardTour --> CCTVBook
    ContractorGate --> CCTVBook
    BuggyApp --> FleetMaint
    WaterGeo --> CarbonCalc
    WasteMoTAT --> CarbonCalc
```

---

## 2. Campus Security, NFC Guard Tour Patrols, Contractor OHS Gate & CCTV Bookmarking

### 2.1 NFC / BLE Guard Tour Patrols (*Bekçi Tur Kontrol ve Hareketsizlik Alarmı*)
* **Physical NFC Checkpoints:** Weatherproof NFC tags mounted at 60+ strategic locations (Forest Perimeter Fence Posts, Geothermal Well Heads, Main Boiler Room, LPG/LNG Tank Yard, Villa Zones, Cash Vault Corridor).
* **Randomized & Scheduled Patrol Routes:**
  * Prevents predictable guard routines by generating a dynamic checkpoint sequence with `[min_arrival_offset, max_arrival_offset]` windows.
  * **Man-Down / Missed Checkpoint Escalation:** If a night guard's rugged phone detects 180 seconds of zero accelerometer motion (`MAN_DOWN_IMMOBILE`) or misses a checkpoint window by $> 10$ minutes, the Security Control Room console sounds an audible alarm with the guard's last scanned zone and GPS coordinates.

### 2.2 External Contractor OHS (*6331 Sayılı İSG*) & Work Permit Gatekeeper
Before Security can print a temporary contractor badge or open the service barrier for an external technician:
1. **Digital OHS Document Verification:** Checks that the contractor's profile has non-expired: (a) *SGK İşe Giriş Bildirgesi*, (b) *İSG Temel Eğitim Sertifikası*, (c) *Mesleki Yeterlilik Belgesi* (e.g., high-voltage or pressure-vessel certification), and (d) *Ağır ve Tehlikeli İşler Sağlık Raporu*.
2. **Digital Work Permit (*İş İzin Formu*):** High-risk tasks (`HOT_WORK_WELDING` / *Sıcak Çalışma*, `CONFINED_SPACE` / *Kapalı Alan*, `WORK_AT_HEIGHT` / *Yüksekte Çalışma*, `ELECTRICAL_LOCKOUT_TAGOUT` / *EKED*) require digital sign-off from the Technical Chief (`L2`) and OHS Specialist (*İSG Uzmanı*) on tablet before zone access is enabled on the contractor's RFID badge.

### 2.3 ONVIF / RTSP CCTV Audit-Log Video Bookmarking
* Panoptesh integrates with the resort's Network Video Recorders (NVRs) via **ONVIF Profile S / Profile G** metadata streams.
* Whenever a sensitive event occurs:
  * Cashier opens physical cash drawer via `NO_SALE` or performs a `POST_FIRE_VOID`,
  * Security overrides an ANPR barrier manually (`GATE_MANUAL_OPEN`),
  * Staff opens the High-Value Lost & Found or Promissory Note (*Senet*) Vault,
  * Mini Club executes a `SECURITY_OVERRIDE_RELEASE`,
* Panoptesh writes an immutable **NVR Bookmark (`camera_id`, `event_timestamp - 15s`, `event_timestamp + 30s`)** directly into the audit log row so L3/L4 auditors can replay the exact 45-second video clip with 1 click inside the God View!

---

## 3. Electric Buggy / Club-Car Dispatch & Off-Campus Vehicle Fleet Management

### 3.1 Uber-Style Campus Buggy Dispatch (*Kampüs İçi Ring / Buggy Çağrı Motoru*)
* **Request Channels:**
  * Guest taps **"Call Buggy to My Villa/Block"** on the Narven PWA (rate-limited to prevent spam, prioritized for Check-In/Check-Out luggage moves, VIPs, elderly/FTR patients, and rainy/snowy weather).
  * Front Desk / Bellboy Desk dispatches a luggage transfer run.
* **Intelligent Dispatch & Battery SoC Rotation:**
  * Assigns the nearest available buggy with sufficient passenger + luggage capacity (`4-Seater Utility`, `6-Seater VIP`, `8-Seater Shuttle`).
  * Tracks battery State of Charge (`battery_soc_pct`): when a buggy drops below `20% SoC`, it is automatically taken offline into `CHARGING_ROTATION` until it reaches `85% SoC`, preventing mid-hill stalls in winter cold!

### 3.2 Off-Campus Vehicle Fleet & Winter Equipment Management
* Tracks all resort-owned and leased vehicles (VIP Airport Transfer Vans, Staff Shuttle Buses, Garbage/Supply Trucks, Ambulance, and **Winter Snowplows / Salt Spreaders**):
  * Trip logbook (Driver, Odometer Start/End, Fuel Liters filled, Cost per km).
  * Mandatory renewal alarms (`Rule 4`): *TÜVTÜRK Araç Muayene*, *Zorunlu Trafik Sigortası*, *Kasko*, *Egzoz Emisyon*, and winter tire swap deadlines (mandatory in Bolu by November 15 / December 1).

---

## 4. Mandatory GSTC Stage-3 Sustainable Tourism & *Sıfır Atık* (ESG) Engine

### 4.1 Automated Carbon & Water Intensity Accounting (ISO 14064 / GHG Protocol + GSTC)
* **Daily Ecological Intensity Metrics (Computed automatically at Night Audit):**
  * **Energy Intensity:** $\text{kWh per Occupied Unit-Night}$ and $\text{kWh per Guest-Night}$ (pulling live BMS meter totals from Suite 13).
  * **Scope 1 & Scope 2 Carbon Footprint:** Multiplies consumed Natural Gas ($m^3$), Diesel/Fleet Fuel (Liters), Refrigerant top-ups (kg), and Grid Electricity (kWh) by L4-parameterized national emission factors (`esg.turkey_grid_ef_kgco2_per_kwh`) to output **$\text{kg CO}_2\text{e per Guest-Night}$**.
  * **Water & Geothermal Sustainability:** Tracks fresh water $\text{Liters / Guest-Night}$, greywater recovery volume, and **Geothermal Extraction vs. Reinjection Flow Ratio** (critical for Bolu thermal aquifer preservation and Ministry of Energy/Health inspections!).

### 4.2 *Sıfır Atık* (Zero Waste) & MoTAT Hazardous Waste Ledger
* **Source-Separated Waste Weighing:**
  * Tracks daily weighed kg across 8 waste streams: `PAPER_CARDBOARD`, `PLASTIC`, `GLASS`, `METAL`, `ORGANIC_COMPOST`, `BUFFET_FOOD_WASTE` (auto-fed from Suite 12!), `USED_VEGETABLE_OIL` (*Bitkisel Atık Yağ — Code 20 01 25*), and `MEDICAL_INFIRMARY_WASTE` (*Tıbbi Atık — from Revir & FTR Clinic*).
* **Licensed Collector & MoTAT Manifest Verification:**
  * Blocks disposal sign-off for hazardous or vegetable oil waste unless the receiving recycling firm's **Ministry of Environment License Number**, vehicle plate, and **MoTAT / Ulusal Atık Taşıma Formu (UATF)** reference number are recorded.

---

## 5. Production PostgreSQL DDL Schema (Security Patrols, Buggy Dispatch & GSTC ESG)

```sql
-- =============================================================================
-- 1. NFC GUARD TOUR PATROLS & ONVIF CCTV AUDIT BOOKMARKS
-- =============================================================================
CREATE TABLE sec_guard_patrol_scans (
    scan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patrol_run_id UUID NOT NULL,
    guard_staff_id UUID NOT NULL,
    checkpoint_code VARCHAR(32) NOT NULL,
    nfc_uid_scanned VARCHAR(64) NOT NULL,
    expected_window TSTZRANGE NOT NULL,
    scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_on_time BOOLEAN NOT NULL,
    incident_note TEXT,
    photo_uri TEXT
);

CREATE TABLE sec_cctv_audit_bookmarks (
    bookmark_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_audit_event_id UUID NOT NULL,
    event_category VARCHAR(32) NOT NULL CHECK (event_category IN (
        'POS_NO_SALE_DRAWER','POS_POST_FIRE_VOID','VAULT_OPEN','ANPR_MANUAL_OVERRIDE',
        'MINICLUB_OVERRIDE_RELEASE','TURNSTILE_TAILGATE_ALARM'
    )),
    nvr_channel_id VARCHAR(64) NOT NULL,
    clip_start_at TIMESTAMPTZ NOT NULL,
    clip_end_at TIMESTAMPTZ NOT NULL,
    rtsp_playback_uri TEXT NOT NULL,
    legal_hold_locked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. CAMPUS ELECTRIC BUGGY DISPATCH & BATTERY ROTATION
-- =============================================================================
CREATE TABLE flt_campus_buggies (
    buggy_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buggy_code VARCHAR(16) NOT NULL UNIQUE,
    passenger_capacity INTEGER NOT NULL DEFAULT 6,
    has_luggage_rack BOOLEAN NOT NULL DEFAULT TRUE,
    battery_soc_pct INTEGER NOT NULL DEFAULT 100 CHECK (battery_soc_pct BETWEEN 0 AND 100),
    current_zone_code VARCHAR(32),
    operational_status VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE' CHECK (operational_status IN (
        'AVAILABLE','EN_ROUTE_PICKUP','IN_TRANSIT_WITH_GUEST','CHARGING_LOCKOUT','MAINTENANCE_OOO'
    )),
    assigned_driver_id UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 3. MANDATORY GSTC STAGE-3 & SIFIR ATIK DAILY ESG LEDGER
-- =============================================================================
CREATE TABLE esg_daily_sustainability_metrics (
    metric_date DATE PRIMARY KEY,
    occupied_unit_nights INTEGER NOT NULL,
    total_guest_nights INTEGER NOT NULL,
    grid_electricity_kwh NUMERIC(14,2) NOT NULL,
    natural_gas_m3 NUMERIC(14,2) NOT NULL,
    fleet_fuel_liters NUMERIC(14,2) NOT NULL,
    fresh_water_m3 NUMERIC(14,2) NOT NULL,
    geothermal_extracted_m3 NUMERIC(14,2) NOT NULL,
    geothermal_reinjected_m3 NUMERIC(14,2) NOT NULL,
    recyclable_packaging_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
    food_waste_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
    waste_vegetable_oil_liters NUMERIC(12,2) NOT NULL DEFAULT 0,
    medical_waste_kg NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_scope1_2_co2e_kg NUMERIC(14,2) NOT NULL,
    co2e_per_guest_night_kg NUMERIC(10,4) NOT NULL,
    liters_water_per_guest_night NUMERIC(10,2) NOT NULL
);
```



---

## 6. Campus Security, Contractor *6331 İSG*, Buggy Fleet & GSTC Stage-3 ESG Competitor Matrix (35+ Capabilities)

| Capability / Feature | TrackTik / GuardTek | Samsara / Uber Fleet | GreenView / EarthCheck | ElektraWeb | Panoptesh Security, *6331 İSG* & GSTC ESG Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. 450-Ha Forest/Perimeter NFC Guard Tour Checkpoint Tracking** | Yes | No | No | No | **Native (`Weatherproof NFC + Randomized Route Order`)** |
| **2. 90-Second Accelerometer "Man-Down" Guard Immobility Alarm** | Premium Add-on | No | No | No | **Native (`Auto-Alerts Security Command + Last GPS/NFC`)** |
| **3. Contractor *6331 İSG* Turnstile Gate (`SGK + İSG Cert + Medical`)** | Basic Visitor | No | No | No | **Hard Turnstile Lock if Any Contractor Doc Expired** |
| **4. Time-Bounded Hot-Work (*Sıcak İş*) & Fire-Watch Permit Interlock** | Manual Form | No | No | No | **Native (`Requires Fire-Watch Post-Work +60m NFC Check`)**|
| **5. ONVIF CCTV Cryptographic Audit-Log Video Bookmarking** | No | Dashcam Only | No | Basic | **Native (`Links POS Void / Safe Open / Takı Kasası to RTSP`)**|
| **6. Uber-Style Guest & Bellboy Electric Buggy Dispatch (`CVRPTW-E`)** | No | External | No | No | **Native (`<20% SoC Auto-Rotation to Charging Bay`)** |
| **7. GSTC Stage-3 Daily `kg CO2e` & `Liters Water` per Guest-Night** | Monthly Manual | No | Monthly Manual | No | **Native (`Real-Time Automated M-Bus/SCADA Rollup`)** |
| **8. Geothermal Extraction-to-Reinjection Mass Balance (*Law 5686*)** | No | No | No | No | **Native (`>=99.5% Closed-Loop Reinjection Proof`)** |

---

## 7. Complete Hot-Work (*Sıcak İş İzni*) Fire-Safety State Machine for a Wooden-Clad Forest Resort

In a pine-forest resort like Narven Termal Kasaba with timber roof trusses and wooden villa facades, unauthorized welding, grinding, or torch roofing (*İzolasyon Şaloma İşi*) is the #1 catastrophic fire risk:
1. **`STEP 1 — Digital Permit Request (`OPS-13`)`:** Engineering or Subcontractor requests a `HOT_WORK_PERMIT` specifying exact building/roof zone, tool type (`Welder / Grinder / Torch`), start/end window (`max 4 hours`), and assigned **Fire Watcher (*Yangın Gözcüsü*)**.
2. **`STEP 2 — Smoke-Detector Zone Isolation (Not Global Disable!)`:** Rather than turning off the building's fire alarm panel, `OPS-13` switches **only the specific room/zone's optical smoke head** to `THERMAL_RATE_OF_RISE_ONLY` for the 4-hour window, with an automatic hard restore timer when the permit expires!
3. **`STEP 3 — Mandatory `T + 60 Minute` Post-Work Smolder NFC Check:** After welding concludes, the permit **cannot** be closed until the Fire Watcher physically returns to the work site at `T + 30m` and `T + 60m`, taps the zone's NFC tag, and uploads a thermal/visual clear photo to verify zero smoldering embers!
