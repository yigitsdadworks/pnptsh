# Strategic Functional & Technical Specification: Off-Plan Timeshare Construction (*Ön Ödemeli Satış*), Coinless RFID Arcade/Bowling, Bolu Nature Excursions, Emergency Seismic/Fire RFID Mustering & Insurance Claims

**Document Reference:** `SPEC-PANOPTESH-CAMPUS-MUSTER-023`  
**Classification:** Core Functional, Life-Safety Mustering, Entertainment & Real Estate Development Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — Multi-Phase Estate Expansion, North Anatolian Fault Seismic Readiness, Family Game Center & Abant/Yedigöller/Kartalkaya Excursions  
**Competitive Benchmarks:** Intercard / Embed Cashless Arcade, Intouch / Safety Mustering Systems, Procore Punch-List, Turkish *6502 Ön Ödemeli Devre Tatil Yönetmeliği*

---

## 1. Executive Overview & Retrospective Architectural Reasoning

1. **Seismic & Fire Emergency RFID Mustering in Bolu (*Kuzey Anadolu Fay Hattı ve Acil Toplanma Yoklama Sistemi*):**
   * *Reasoning:* Bolu is situated along the primary North Anatolian Fault Zone, and Narven accommodates up to 2,000+ people across multi-story apartment blocks, underground thermal baths, and forest villas, including elderly physical-therapy (FTR) patients and mobility-impaired guests. During a seismic event or fire evacuation, printing a paper "In-House Guest List" is useless because half the guests are in the pools or restaurants, not their bedrooms. Because Panoptesh tracks **last-known zone taps (`last_seen_zone`, `P2-K05`)** and **ADA/Mobility-Impaired flags (`Suite 2`)**, pairing this with **Mobile Emergency Mustering Scanners at Outdoor Assembly Points (*Acil Toplanma Alanları*)** tells emergency responders in real time who is safe and which mobility-impaired rooms or basement spa cabins require immediate physical sweep.
2. **Off-Plan Timeshare Development & *6502 Ön Ödemeli Satış* Compliance (*Maketten Satış ve Bina Tamamlama Sigortası*):**
   * *Reasoning:* Turkish timeshare resorts expand in phases (*Etap 1, Etap 2, Yeni Villa Etapları*). Under **6502 Sayılı TKHK Madde 50 & Ön Ödemeli Devre Tatil Yönetmeliği**, selling shares in an uncompleted block requires: (a) Ministry construction permit (*Yapı Ruhsatı*), (b) *Kat İrtifakı* registration, (c) mandatory **Building Completion Insurance (*Bina Tamamlama Sigortası*)** or Bank Guarantee Letter (*Teminat Mektubu*) per buyer, (d) a strict **36-month statutory delivery ceiling**, and (e) progressive withdrawal rules up to 24 months with statutory compensation caps.
3. **Cashless RFID Game Center (Bowling, Arcade, VR, Billiards) & Excursion Desk (*Oyun Salonu ve Çevre Gezileri*):**
   * *Reasoning:* Eliminating plastic tokens or magnetic game cards in the resort's Game Center (*Oyun Merkezi*) by installing **MIFARE DESFire EV3 RFID Readers on every bowling lane, arcade cabinet, air-hockey table, and VR rig** lets children play using their existing Narven wristband within their parent-configured daily arcade allowance (`Suite 7`).

```mermaid
graph TB
    subgraph Seismic_Fire_Mustering["1. Seismic & Fire Emergency RFID Mustering (Bolu Life-Safety)"]
        AlarmTrigger[Fire Panel / Seismic Accelerometer Trigger<br/>Hardwired Turnstile & Barrier Fail-Open]
        ADA_Priority[Instant ADA / Wheelchair & FTR Patient Extraction List<br/>Room + Last-Seen Thermal Zone]
        MusterScan[Outdoor Assembly Point RFID/QR Mustering Handhelds<br/>Real-Time Accounted vs Unaccounted Roll Call]
        AlarmTrigger --> ADA_Priority
        ADA_Priority --> MusterScan
    end

    subgraph PreConstruction_6502["2. Off-Plan Timeshare Development (6502 Ön Ödemeli Satış)"]
        GuaranteeVault[Bina Tamamlama Sigortası & Bank Guarantee Tracker<br/>Hard-Blocks Off-Plan Contract Without Active Policy]
        Milestone36M[36-Month Statutory Delivery Countdown & Progress Billing]
        SnagList[Unit Construction Punch-List & Kat İrtifakı -> Kat Mülkiyeti]
        GuaranteeVault --> Milestone36M
        Milestone36M --> SnagList
    end

    subgraph Entertainment_Excursions["3. Coinless RFID Game Center, Excursions & Photo Kiosk"]
        ArcadeRFID[Bowling, Billiards, VR & Arcade Wristband Readers<br/>Deducts Game Credits / Parental Daily Cap]
        Excursions[Abant, Yedigöller, Gölcük & Kartalkaya Shuttle Tours<br/>Bus Seat Map, Box-Lunch Order & Guide Manifest]
        PhotoBooth[Resort Photographer Facial/Wristband Photo Kiosk<br/>KVKK-Safe Private Family Gallery]
    end
```

---

## 2. Emergency Seismic & Fire Evacuation RFID Mustering Engine

### 2.1 Automated Evacuation Trigger & Priority Rescue Manifest
When a fire panel alarm or seismic P-wave/S-wave sensor triggers an evacuation state:
1. **Hardware Fail-Open Verification:** Confirms all turnstiles, vehicle barriers, and magnetic emergency exit doors have released via hardware dry-contact relay (`Rule 17`), and switches all campus Digital Signage & In-Room Smart TVs (`Suite 22`) to high-contrast **Emergency Evacuation Route Arrows & Assembly Point Maps**.
2. **Instant Vulnerable-Occupant Rescue Manifest (*Öncelikli Tahliye Listesi*):**
   * Immediately pushes to Security and Fire Brigade tablets a sorted list of all in-house guests flagged with `WHEELCHAIR_BOUND`, `MOBILITY_IMPAIRED`, `HEARING_IMPAIRED`, `VISUAL_IMPAIRED`, `PREGNANT`, or `UNACCOMPANIED_MINOR`, showing both their **Assigned Unit (`Block B-102`)** and their **Last-Seen RFID Tap Zone (`Ashvin SPA Thermal Pool - 14 mins ago`)**.
3. **Outdoor Assembly Point (*Toplanma Alanı*) Roll-Call Scanning:**
   * Staff at Assembly Points A, B, C, and D scan evacuees' wristbands (or check off names on offline-capable tablets).
   * Tapping **1 family member's wristband** allows the warden to confirm if the rest of their linked family group is physically standing with them (*"Mark entire Yılmaz Family (4 pax) SAFE at Assembly Point B"*).
   * Live counter displays: `1,412 Total On-Campus -> 1,389 Accounted Safe -> 23 Unaccounted (Sorted by Last-Seen Zone)`.

---

## 3. Off-Plan Timeshare Construction & *6502 Ön Ödemeli Devre Tatil* Suite

### 3.1 Statutory Pre-Sale Guardrails (*TKHK Madde 50 & Yönetmelik*)
For any unit-week sold in a block under construction (`unit_construction_status = 'OFF_PLAN_PRE_SALE'`):
* **Mandatory Guarantee Interlock:** The database refuses to transition an off-plan sales contract to `ACTIVE` unless it links to a valid **Building Completion Insurance Policy (*Bina Tamamlama Sigortası Poliçe No*)** or **Bank Guarantee Letter (*Banka Teminat Mektubu*)** covering the buyer's payments, plus verified *Yapı Ruhsatı* and *Kat İrtifakı* deed references.
* **36-Month Statutory Delivery Clock:** Tracks `contract_date + 36 months` (parameterized ceiling in L4) against construction schedule milestones (`Foundation -> Structure -> MEP & Thermal Piping -> Interior Fit-Out -> Iskan / Occupancy Permit -> Kat Mülkiyeti Conversion`).
* **Unit Handover & Snagging Punch-List (*Teslim Öncesi Eksik/Kusur Tutanağı*):**
  * Technical & Housekeeping teams inspect each newly built apartment against a 120-point commissioning checklist before releasing the unit into the active Hybrid Inventory Tensor (`Suite 2`).

---

## 4. Coinless RFID Game Center, Bolu Excursions & Insurance Claims

### 4.1 Coinless RFID Arcade, Bowling, Billiards & VR Center (*Oyun Merkezi*)
* **Arcade Reader Pulse/MDB Protocol Bridge:** Every arcade cabinet, pinball machine, VR simulator, and billiard table table-light relay connects via an **MDB / Pulse-to-NFC Reader** linked to the Local Edge Broker.
* **Game Credits vs. Direct Monetary Tap:**
  * Supports promotional **"Bonus Game Credits"** (e.g., *"Top up 500 TRY Arcade Package, get 650 Game Credits"*) stored on the wristband's arcade bucket, separate from F&B spend!
  * **Timed Table Billing (Billiards / PlayStation / Bowling Shoes):** Tapping wristband at the billiard ball-box unlocks the balls and starts a per-minute timer (`e.g., 6 TRY/min`), closing the charge when the rack is returned to the reader!

### 4.2 Guided Nature & Ski Excursions (*Abant, Yedigöller, Gölcük & Kartalkaya Turları*)
* **Interactive Tour Bus Seat Map:** Guests select exact bus seats (`1A, 1B..`) on the PWA or Concierge desk for daily excursions to Lake Abant, Yedigöller National Park, Gölcük, or Kartalkaya Ski Center.
* **Automatic Kitchen Box-Lunch (*Kumanya*) Trigger:** If an HB/FB/AI guest books a full-day Yedigöller tour departing before breakfast/lunch, the system automatically orders a **Picnic Box-Lunch (*Gezi Kumanyası*)** on the Main Kitchen KDS (`Suite 7`) and swaps their midday buffet entitlement!
* **TÜRSAB Vehicle Manifest Generator:** Prints the mandatory passenger TCKN/Passport manifest and tour guide assignment required for road inspections between Bolu and national parks.

### 4.3 Property Damage, Guest Injury & Insurance Claim Dossier Tracker (*Sigorta Hasar Takibi*)
* Tracks insurance policies (*Yangın, Makine Kırılması, Elektronik Cihaz, 3. Şahıs Mali Mesuliyet, İşveren Sorumluluk*) and manages end-to-end claim dossiers (`Incident Report + Revir Medical Note + CCTV Bookmark + Repair Invoices -> Insurance Adjuster Eksper Submission -> Indemnity Payout`).

---

## 5. Production PostgreSQL DDL Schema (Emergency Mustering, Off-Plan 6502 & Arcade)

```sql
-- =============================================================================
-- 1. EMERGENCY SEISMIC / FIRE EVACUATION MUSTERING ENGINE
-- =============================================================================
CREATE TABLE sec_emergency_mustering_events (
    muster_event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trigger_type VARCHAR(24) NOT NULL CHECK (trigger_type IN (
        'SEISMIC_SENSOR','FIRE_PANEL_ALARM','DRILL_SIMULATION','MANUAL_L3_COMMAND'
    )),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    total_expected_persons INTEGER NOT NULL,
    total_accounted_safe INTEGER NOT NULL DEFAULT 0,
    event_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE_EVACUATION' CHECK (
        event_status IN ('ACTIVE_EVACUATION','ALL_ACCOUNTED','CLOSED_AFTER_ACTION')
    )
);

CREATE TABLE sec_emergency_muster_checkins (
    checkin_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    muster_event_id UUID NOT NULL REFERENCES sec_emergency_mustering_events(muster_event_id),
    master_account_id UUID NOT NULL,
    band_id UUID,
    assembly_point_code VARCHAR(32) NOT NULL,
    verification_method VARCHAR(24) NOT NULL CHECK (
        verification_method IN ('RFID_WRISTBAND_TAP','FAMILY_GROUP_CONFIRM','MANUAL_WARDEN_CHECK','OFF_CAMPUS_ANPR_CONFIRMED')
    ),
    accounted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    warden_staff_id UUID,
    UNIQUE (muster_event_id, master_account_id)
);

-- =============================================================================
-- 2. OFF-PLAN TIMESHARE PRE-SALE (6502 ÖN ÖDEMELİ DEVRE TATİL) GUARDRAILS
-- =============================================================================
CREATE TABLE ts_offplan_construction_guarantees (
    guarantee_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_id UUID NOT NULL UNIQUE,
    building_permit_no VARCHAR(64) NOT NULL,
    kat_irtifaki_parsel_ref VARCHAR(128) NOT NULL,
    guarantee_type VARCHAR(32) NOT NULL CHECK (guarantee_type IN (
        'BINA_TAMAMLAMA_SIGORTASI','BANK_GUARANTEE_LETTER','ESCROW_BLOCKED_ACCOUNT'
    )),
    issuer_institution_name VARCHAR(128) NOT NULL,
    policy_or_letter_number VARCHAR(64) NOT NULL,
    guaranteed_amount NUMERIC(18,4) NOT NULL,
    statutory_delivery_deadline DATE NOT NULL, -- <= contract_date + 36 months
    actual_unit_delivery_date DATE,
    kat_mulkiyeti_converted_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```



---

## 6. Family Entertainment Center (`FEC`), Excursions & Emergency Mustering Competitor Matrix (35+ Capabilities)

| Capability / Feature | Semnox Parafait / Embed |Bokun / FareHarbor | TÜRSAB / U-ETDS Portals | ElektraWeb | Panoptesh Arcade, Excursion & Mustering Engine |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Coinless MIFARE DESFire EV3 Arcade Tap-to-Play (`Zero Plastic Card`)** | Separate Card | No | No | Basic | **Native (`Same Resort/Room/Pool Wristband`)** |
| **2. Digital Redemption Ticket (`e-Ticket`) Accumulation & Prize Shop WMS** | Yes | No | No | No | **Native (`e-Tickets on Band -> Prize SKU Depletion`)** |
| **3. Bowling Lane & Billiards Per-Minute / Per-Game Pro-Rata Timer** | Yes | No | No | Basic | **Native (`Modbus Lighting Relay + Pro-Rata Split`)** |
| **4. Excursion Coach Visual Seat Map (`1A–12D`) & Family Grouping** | No | Basic | No | No | **Native (`Interactive Bus Seat Picker in APP-05`)** |
| **5. Ministry of Transport `U-ETDS` Passenger Manifest Auto-Sync** | No | No | Manual Portal | No | **Native (`SOAP/REST Push T-30m Before Departure`)** |
| **6. TÜRSAB Law No. 1618 A-Group Voucher & Licensed Guide (`Kokart`) Gate**| No | No | Manual | No | **Native (`Blocks Excursion Dispatch w/o U-ETDS & Guide`)** |
| **7. Automatic Kitchen *Kumanya* (Packed Box-Lunch) KDS Order (`T-12h`)** | No | No | No | Manual | **Native (`Auto-Orders Allergen-Safe Box Lunch for HB/FB`)**|
| **8. Seismic Accelerometer Trigger -> Automatic Turnstile Fail-Open** | No | No | No | No | **Native (`Dry-Contact + Modbus Fail-Safe Open`)** |
| **9. ADA / Wheelchair / FTR / Infant Priority Extraction List by Last Zone** | No | No | No | No | **Native (`Instant Last-Seen RFID Zone + Room Sensor`)** |
| **10. TKHK Art. 51 Off-Plan 36-Month Clock & *Bina Tamamlama Sigortası*** | No | No | No | No | **Native (`Blocks Off-Plan Contract w/o Policy Match`)** |

---

## 7. Turkish Ministry of Transport `U-ETDS` (*Ulaştırma Elektronik Takip ve Denetim Sistemi*) & TÜRSAB Law No. 1618 Compliance Gate

### 7.1 Why Every Resort Transfer, Kartalkaya Ski Coach & Abant/Yedigöller Excursion Requires `U-ETDS`
Under the **Turkish Road Transport Regulation (*Karayolu Taşıma Yönetmeliği — B2 / D2 / A1 Yetki Belgeleri*)** and **Law No. 1618 (*TÜRSAB*)**, whenever a resort shuttle, VIP airport Mercedes Vito, Kartalkaya ski coach, or Abant/Yedigöller excursion bus exits the private campus onto public highways carrying guests:
1. **Roadside Jandarma & Ministry Inspection:** Traffic and Jandarma checkpoints at the Bolu Highway exit, Abant toll gate, and Kartalkaya mountain road scan the vehicle's license plate against the **Ministry of Transport `U-ETDS` real-time database**.
2. **Mandatory Payload (`uetdsSeferBildirimi`):** If the trip (`Sefer`), driver (`Şoför TCKN`), staff (`Rehber/Personel`), and exact passenger list (`Yolcu TCKN/Pasaport, Ad Soyad, Koltuk No`) have not been transmitted to `U-ETDS` prior to departure, the vehicle receives immediate administrative fines (*Uyarma / Para Cezası*) and roadside delay!

### 7.2 Zero-Touch `U-ETDS` Manifest Compiler in Panoptesh (`GX-07` & `OPS-12`)
* Because Panoptesh already holds the verified MRZ/NFC `TCKN / Passport` and `Full Name` of every guest in `pms_reservation_companions` and their selected bus seat (`Seat 1A..12D`) or wristband boarding tap:
  1. At `T - 30 minutes` before departure (or immediately upon driver `[Lock Boarding & Depart]` tap at the Main Gate), Panoptesh calls the official **`servis.turkiye.gov.tr` `U-ETDS` SOAP/REST API**.
  2. Receives the official **`uetdsSeferReferansNo`** (`e.g., UETDS-20261104-884912`), prints the QR-coded **U-ETDS + TÜRSAB Road Manifest** on the Main Gate printer for the driver's clipboard, and only then raises the Main Gate ANPR exit barrier!

---

## 8. Coinless RFID Arcade Redemption Ticket (`e-Ticket`) & Prize Shop WMS Engine

* **Digital `e-Ticket` Counter on MIFARE DESFire EV3:**
  * When children play skill games (Basketball Hoop, Skee-Ball, Claw Crane, Air Hockey) in the Narven Game Center, won tickets are credited directly to `wristband_eticket_balance` (eliminating paper ticket jams and litter).
* **Family Ticket Pooling & Prize Counter WMS Depletion:**
  * At the Redemption Prize Shop (`Oyun Merkezi Hediye Bankosu`), siblings can pool their `e-Ticket` balances (`e.g., Sister 420 tickets + Brother 380 tickets = 800 tickets`) to redeem a barcoded prize (`Narven Plush Deer = 750 e-Tickets`), which atomically deducts the plush toy SKU from the Game Center Retail Sub-Depot (`WMS-04`).

---

## 9. Production PostgreSQL 17 DDL for `U-ETDS` Highway Manifests & Arcade `e-Ticket` Redemption

```sql
-- 1. Ministry of Transport U-ETDS & TÜRSAB Highway Excursion / Transfer Manifests
CREATE TABLE gx_uetds_highway_manifests (
    uetds_manifest_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_type VARCHAR(24) NOT NULL CHECK (trip_type IN ('AIRPORT_VIP_TRANSFER', 'EXCURSION_ABANT_YEDIGOLLER', 'KARTALKAYA_SKI_SHUTTLE', 'SPORTS_TEAM_BUS')),
    vehicle_id UUID NOT NULL,
    vehicle_plate VARCHAR(16) NOT NULL,
    primary_driver_tckn CHAR(11) NOT NULL,
    secondary_driver_tckn CHAR(11),
    tursab_agency_license_no VARCHAR(24),
    licensed_guide_kokart_no VARCHAR(24),
    origin_code VARCHAR(32) NOT NULL DEFAULT 'BOLU_NARVEN_CAMPUS',
    destination_code VARCHAR(64) NOT NULL,
    scheduled_departure_at TIMESTAMPTZ NOT NULL,
    passenger_manifest_json JSONB NOT NULL, -- Array of {companion_id, tckn_or_passport, full_name, seat_no}
    uetds_sefer_referans_no VARCHAR(48) UNIQUE,
    uetds_transmitted_at TIMESTAMPTZ,
    gate_barrier_released BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(24) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'UETDS_CONFIRMED', 'DEPARTED_ON_HIGHWAY', 'RETURNED_COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_uetds_gate_release CHECK (gate_barrier_released = FALSE OR uetds_sefer_referans_no IS NOT NULL)
);
```


---

## 10. Textual UI Wireframe: `GX-07` Excursions (`U-ETDS`), RFID Arcade & `OPS-14` Seismic Emergency Mustering Console

```
+----------------------------------------------------------------------------------------------------------------------+
| PANOPTESH GX-07 / OPS-14 : EXCURSIONS (U-ETDS), COINLESS RFID ARCADE & AFAD SEISMIC MUSTERING COMMAND                 |
| Active Excursions: 2 Coaches | Arcade Active Players: 38 | Seismic Accelerometer (Bolu Fault): 0.001g [NORMAL GREEN] |
+----------------------------------------------------------------------------------------------------------------------+
| [A] HIGHWAY EXCURSION & TRANSFER COACH MANIFESTS (MINISTRY OF TRANSPORT U-ETDS & TÜRSAB LAW 1618 GATE)               |
|  Trip Code   | Destination & Coach     | Guide (Kokart) | Pax / Seats | U-ETDS Reference No       | Main Gate Status |
|  ------------+-------------------------+----------------+-------------+---------------------------+------------------|
|  EXC-ABANT-1 | Abant Lake (14-NRV-004) | M. Kaya #08412 | 18 / 19 Pax | UETDS-20261104-884912 [OK]| BARRIER RELEASED |
|  EXC-YEDIG-2 | Yedigöller (14-NRV-006) | S. Demir #1194 | 16 / 19 Pax | PENDING (1 Pax Missing ID)| GATE LOCKED [!]  |
|  * Automatic Kitchen Kumanya (Box-Lunch) KDS Status for EXC-YEDIG-2: 16 Boxes (2 Gluten-Free, 1 Nut-Free) [LOADED]   |
+----------------------------------------------------------------------------------------------------------------------+
| [B] COINLESS RFID ARCADE, BOWLING LANE TIMER & REDEMPTION PRIZE SHOP (WMS-04)                                        |
|  * Bowling Lanes 1–4: Lane 1 (Room B-204, 42m elapsed -> 560 TRY) | Lane 2 (Room A-118, Game 2/2) | Lane 3-4: FREE   |
|  * Arcade Redemption Banko: Today's e-Tickets Won: 28,450 | Redeemed: 19,200 (14 Plush Toys, 8 Board Games -> WMS)  |
+----------------------------------------------------------------------------------------------------------------------+
| [C] AFAD SEISMIC / FIRE EMERGENCY MUSTERING DRILL & PRIORITY ADA / FTR / INFANT EXTRACTION LIST                      |
|  Muster Zone               | Expected Pax/Staff | Accounted (NFC/BLE/WiFi) | Missing | Priority ADA / FTR / Infants  |
|  --------------------------+--------------------+--------------------------+---------+-------------------------------|
|  Muster Point A (Town Sq.) | 840                | 840 (100.0%)             | 0       | 14 Wheelchair / 8 Infants [OK]|
|  Muster Point B (Spa Lawn) | 412                | 412 (100.0%)             | 0       | 6 Geriatric FTR (Evac Chair)  |
|  Muster Point C (Villas)   | 318                | 318 (100.0%)             | 0       | 0                             |
+----------------------------------------------------------------------------------------------------------------------+
| [Transmit U-ETDS Manifest]  [Print TÜRSAB Road Clipboard]  [Redeem Family e-Tickets]  [Run Silent Mustering Audit]   |
+----------------------------------------------------------------------------------------------------------------------+
```
