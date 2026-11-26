# Research 030: Forest Villas, Butler Ops, Equestrian & Wildlife Center, Farm-to-Table *Müstahsil* Production & Pet Hotel (*Pati Kasabası*) Deep-Dive
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — 450-Hectare Forest Eco-Thermal Town)  
**Benchmarked Competitors**: Center Parcs (Europe), Six Senses (Kaplankaya / Global Earth Lab), Gleneagles (Scotland — Equestrian & Country Pursuits), Bürgenstock Resort, Longosphere Glamping, Gazelle Resort Bolu

---

## 1. Executive Rationale: Why a 450-Hectare Eco-Thermal Town Requires Country-Estate & Agro-Tourism ERP Modules

Standard urban hotel PMS platforms treat every square meter outside the hotel building as "non-revenue landscaping." In a 450-hectare forest town like **Narven Termal Kasaba**, the outdoor estate is a primary revenue and brand differentiator:
1. **VIP Forest & Lakeside Villas (*Gölet & Orman Villaları*):** Feature wood-burning fireplaces (*Şömine*), private thermal plunge pools, dedicated electric buggies, and personal Butler (*Kâhya*) pods.
2. **Equestrian & Forest Wildlife Center (*Binicilik Kulübü & Hayvanat Bahçesi*):** Houses riding horses, Shetland ponies, Bolu red deer (*Kızıl Geyik*), roe deer (*Karaca*), peacocks, and waterfowl—requiring biological asset accounting (*TMS 41 Canlı Varlıklar*), veterinary vaccination gates, daily feed BOM depletion, and horse welfare work-hour caps.
3. **Artisanal Bolu Village Production & Farm-to-Table (*Müstahsil Makbuzu* & Stone Bakery):** Purchases raw milk, wild mushrooms (*Kanlıca Mantarı*), pinecones (*Çam Kozalağı*), walnuts, and rosehips directly from non-VAT-registered local Bolu villagers via **GİB *e-Müstahsil Makbuzu***, transforming them in artisanal workshops into retail jars (*Kozalak Şurubu, Köy Tarhanası, Ekşi Mayalı Taş Fırın Ekmeği, Keş*) sold at *Kasaba Market*.
4. **On-Campus Pet Hotel (*Pati Kasabası*) & Pet-Friendly Villa Quarantine:** Captures the rapidly growing pet-owning family market without compromising clinical FTR hygiene or causing pet-dander allergies in standard timeshare apartments.

---

## 2. VIP Forest Villas, Private Butler (*Kâhya*) Pods, Fireplace Safety & Dedicated Buggy Fleet

### 2.1 Private Villa Thermal Pool & Wood-Burning Fireplace (*Şömine*) Governance
* **Remote Villa Thermal Plunge Pool Hydro-Control:**
  * When a VIP Villa reservation enters `T - 3 hours` before ETA, the Villa Butler triggers the private outdoor/indoor thermal pool fill cycle (`38.5°C` geothermal mineral fill), automatically draining and sanitizing between stays.
* **Wood-Burning Fireplace (*Şömine*) Delivery, Chimney-Sweep Lockout & CO Safety Interlock:**
  * Guests order kiln-dried oak firewood bundles + pine kindling (`Şömine Keyif Paketi` with roasted chestnuts *Kestane* & clay pot *Güveç* set) via the Super-App (`APP-06`).
  * **Creosote Chimney-Sweep Counter (`max_burns_before_sweep = 30`):** Every firewood package delivered increments the villa's `chimney_burn_counter`. At `30 burns`, the system automatically spawns a mandatory Engineering Chimney-Sweep Work Order and blocks further firewood orders if `chimney_burn_counter >= 35` (`ERR_CHIMNEY_SWEEP_OVERDUE_FIRE_HAZARD`).
  * **KNX Carbon Monoxide (`CO`) & Smoke Sensor Interlock:** Every fireplace villa is wired to a dual-sensor `CO + Smoke` KNX detector; if `CO >= 25 ppm`, an immediate high-priority alert fires to the Butler, Security Command (`OPS-12`), and Engineering, while opening motorized fresh-air dampers.

### 2.2 Dedicated Villa Buggy Lease & Butler (*Kâhya*) Pod Routing
* **Villa-Assigned Electric Golf Carts:**
  * Guests staying in Forest Villas can be assigned a dedicated 4-seater electric golf cart (`Buggy #V-01..#V-20`) keyed to the parents' adult MIFARE DESFire EV3 wristbands (**hard-blocking teen/child wristbands `< 18 years` or guests without a verified driver's license scan from energizing the buggy ignition relay!**).
  * Nighttime speed governor (`max 15 km/h` on campus paths) and geofenced perimeter cut-off prevent driving onto steep forest trails or main highways.
* **Villa Butler (*Kâhya*) Dedicated WhatsApp/In-App Pod:**
  * Messages from Villa guests bypass the general call center queue and route directly to the on-duty Villa Butler tablet with a `< 3-minute` response SLA, supporting in-villa private chef BBQ (*Villa Bahçesinde Özel Aşçı*), private *Aile Banyosu* pre-booking, and luggage unpacking/packing.

---

## 3. Equestrian Center (*Atlı Spor Kulübü*), Wildlife Park & Veterinary Asset Engine

### 3.1 Horse & Pony Welfare Scheduler (Hard Work-Hour & Weight Interlocks)
* **Biological Asset Registry (`eq_animals_registry`):**
  * Tracks every horse, pony, deer, and farm animal by microchip ID (`ISO 11784/11785`), breed, age, temperament tier (`Beginner Safe`, `Intermediate`, `Advanced Trail Only`), maximum rider weight (`max_rider_weight_kg`), farrier/shoeing cycle (`every 42 days`), and veterinary vaccination calendar.
* **Equine Welfare & Fatigue Prevention Gatekeeper:**
  * **Hard Daily & Consecutive Hour Caps:** No horse or pony can be scheduled for more than **4 riding hours per day** or **2 consecutive hours** without a mandatory **60-minute unsaddled rest & hydration block** (`ERR_EQUINE_WELFARE_REST_REQUIRED`).
  * **Rider Weight & Helmet Safety Check:** At the Equestrian Desk (`GX-03`), the rider's weight is checked against `horse.max_rider_weight_kg` (typically $\le 20\%$ of the horse's body weight, e.g., `85 kg` max for a `450 kg` horse; `35 kg` max for Shetland ponies), and helmet barcode issuance is logged before the arena turnstile opens.
  * **Farrier (*Nalbant*) & Veterinary Hold:** If a horse is overdue for shoeing (`> 42 days`), has an active lameness note, or has a pending vaccination, its status locks to `VET_MEDICAL_HOLD` and it disappears from the booking grid.

### 3.2 Animal Feed Warehouse BOM & Guest Feeding Cup RFID Dispensers
* **Daily Ration Depletion:** Each morning and evening, the Equestrian & Wildlife sub-depot automatically depletes standard feed rations (`Oats, Barley, Alfalfa Hay, Salt Lick, Deer Pellet`) per head count, reconciling against agricultural purchases.
* **Cashless RFID Animal Feeding Stations:** Guests tap their wristbands at outdoor carrot/apple cup dispensers next to the Pony Paddock and Deer Park (`e.g., 75 TRY / cup`), posting directly to the room folio while capping total daily treats dispensed per animal zone to prevent overfeeding!

---

## 4. Farm-to-Table Villager Sourcing (*GİB e-Müstahsil Makbuzu*), Hobby Gardens & Artisanal Production

### 4.1 GİB *e-Müstahsil Makbuzu* (Producer Receipt) for Local Bolu Villager & Cooperative Purchases
* **Why Standard Purchase Orders Fail in Rural Bolu:**
  * Local villagers bringing fresh wild *Kanlıca* mushrooms, village eggs, raw buffalo milk (*Manda Sütü* for *Kaymak*), rosehips (*Kuşburnu*), pinecones, and walnuts are **exempt from VAT registration (`Esnaf Muaflığı / Çiftçi`)** and cannot issue an *e-Fatura*.
* **Native *e-Müstahsil Makbuzu* Dock Issuance (`WMS-03`):**
  * Receiving clerk scans the villager's `T.C. Kimlik Kartı`, weighs the produce on the dock scale, passes the HACCP quality check, and clicks `[Issue GİB e-Müstahsil Makbuzu]`.
  * System automatically calculates statutory **Income Tax Withholding (*Gelir Vergisi Stopajı* — 2% for plant products, 4% for animal products; reduced by 50% if registered on *Borsa Tescil Beyannamesi*)**, transmits the signed XML to GİB, pays the villager via instant FAST IBAN transfer, and creates a traceable **Bolu Local Origin FEFO Lot**.

### 4.2 Artisanal Production Workshop (*Yöresel Ürün Atölyesi & Taş Fırın*)
* **Production Work Orders (`Raw Produce -> Jarred Retail SKU`):**
  * Tracks batch cooking of *Çam Kozalağı Reçeli* (Pinecone Jam), *Kızılcık Tarhanası*, *Bolu Keşi*, *Ev Eriştesi*, and *Taş Fırın Ekşi Mayalı Köy Ekmeği*.
  * Computes exact batch unit cost (`Raw Müstahsil Produce + Sugar/Salt + Glass Jar & Lid + Label + Kitchen Energy Allocation`), assigns a batch expiration date, and prints a retail EAN-13 barcode + **"Story QR Code"** (showing which Bolu village the ingredients came from and the date of production) for sale at *Kasaba Market* and the Online Gift Shop.

### 4.3 Timeshare Owner Hobby Gardens (*Üye Hobi Bahçeleri*)
* **Seasonal Plot Allocation & Automated Drip-Irrigation Care:**
  * Long-stay or deeded owners can lease a $15\text{ m}^2$ raised organic garden plot (`Plot #G-01..#G-120`).
  * When the owner is away in Istanbul/Ankara, Narven's agricultural team maintains and harvests the plot, sending monthly plant-growth photos to the owner's Super-App (`APP-09`) or shipping harvested organic vegetables via refrigerated courier!

---

## 5. On-Campus Pet Hotel (*Pati Kasabası*) & Pet-Friendly Villa Quarantine Protocol

### 5.1 Digital Veterinary Vaccination Gate & Live Kennel Webcam (`Pati Kasabası`)
* **Pre-Arrival & Check-In Veterinary Gate:**
  * Guests bringing a dog or cat upload their pet's **Veterinary Passport (*Aşı Karnesi*)** in `APP-01`.
  * Check-in into the Pet Hotel (`Suite K-01..K-30`) is **hard-blocked** unless `rabies_vaccine_valid_until > checkout_date`, `bordetella_valid = TRUE`, and `parasite_treatment_date >= checkin_date - 30 days`.
* **In-Stay Pet Care & Live App Stream:**
  * Pet owners view a live HD webcam of their pet's climate-controlled suite inside the Panoptesh Super-App, receive push notifications whenever the attendant logs a feeding or forest-walk session, and pay via their room folio.

### 5.2 Pet-Friendly Villa Inventory Isolation & Mandatory Deep-Clean Quarantine
* **Strict Apartment Allergy Firewall:**
  * Standard hotel rooms and shared timeshare apartments are strictly `NO_PETS_ALLOWED` to protect asthma/allergy and clinical FTR guests.
  * Only designated ground-floor **Pet-Friendly Villas (`is_pet_friendly_unit = TRUE`)** accept in-unit pets.
  * Upon check-out of a pet reservation, the unit automatically locks into **`PET_DANDER_OZONE_DEEP_CLEAN_HOLD`**, requiring a HEPA + Ozone sanitization cycle and specialized upholstery steaming before the next guest can check in.

---

## 6. Production PostgreSQL 17 DDL for Villa, Equestrian, *e-Müstahsil* & Pet Hotel Operations

```sql
-- 1. Biological Assets & Equine Welfare Registry
CREATE TABLE eq_animals_registry (
    animal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    microchip_iso_no VARCHAR(32) UNIQUE NOT NULL,
    animal_name VARCHAR(80) NOT NULL,
    species VARCHAR(32) NOT NULL CHECK (species IN ('HORSE', 'PONY', 'RED_DEER', 'ROE_DEER', 'PEACOCK', 'ALPACA')),
    temperament_tier VARCHAR(24) CHECK (temperament_tier IN ('BEGINNER_SAFE', 'INTERMEDIATE', 'ADVANCED_ONLY', 'DISPLAY_ONLY')),
    body_weight_kg NUMERIC(6,2) NOT NULL,
    max_rider_weight_kg NUMERIC(5,2),
    max_daily_work_minutes INTEGER NOT NULL DEFAULT 240,
    max_continuous_work_minutes INTEGER NOT NULL DEFAULT 120,
    mandatory_rest_minutes INTEGER NOT NULL DEFAULT 60,
    last_farrier_shoeing_date DATE,
    farrier_interval_days INTEGER NOT NULL DEFAULT 42,
    rabies_tetanus_valid_until DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'RESTING', 'VET_MEDICAL_HOLD', 'FARRIER_DUE_HOLD'))
);

-- 2. GİB e-Müstahsil Makbuzu (Villager Producer Receipts)
CREATE TABLE wms_gib_emustahsil_receipts (
    mustahsil_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gib_uuid UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    document_no VARCHAR(16) UNIQUE NOT NULL,
    villager_tckn CHAR(11) NOT NULL,
    villager_full_name VARCHAR(120) NOT NULL,
    village_origin VARCHAR(120) NOT NULL,
    product_category VARCHAR(24) NOT NULL CHECK (product_category IN ('PLANT_PRODUCE', 'ANIMAL_PRODUCE', 'FOREST_FORAGED')),
    gross_amount_try NUMERIC(14,2) NOT NULL,
    borsa_registered BOOLEAN NOT NULL DEFAULT FALSE,
    stopaj_rate_pct NUMERIC(5,2) NOT NULL,
    stopaj_withheld_try NUMERIC(14,2) NOT NULL,
    net_payable_try NUMERIC(14,2) NOT NULL,
    haccp_receiving_temp_c NUMERIC(4,1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_mustahsil_math CHECK (net_payable_try = gross_amount_try - stopaj_withheld_try)
);

-- 3. Pet Hotel (Pati Kasabası) Boarding & Vet Vaccination Gate
CREATE TABLE gx_pet_hotel_bookings (
    pet_booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_reservation_id UUID NOT NULL,
    kennel_unit_code VARCHAR(16) NOT NULL,
    pet_name VARCHAR(64) NOT NULL,
    pet_species VARCHAR(16) NOT NULL CHECK (pet_species IN ('DOG', 'CAT', 'BIRD')),
    microchip_no VARCHAR(32) NOT NULL,
    rabies_vaccine_expiry DATE NOT NULL,
    bordetella_vaccine_expiry DATE NOT NULL,
    parasite_treatment_date DATE NOT NULL,
    checkin_date DATE NOT NULL,
    checkout_date DATE NOT NULL,
    feeding_schedule_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    webcam_stream_token UUID NOT NULL DEFAULT gen_random_uuid(),
    CONSTRAINT chk_pet_rabies_valid CHECK (rabies_vaccine_expiry >= checkout_date)
);
```


---

## 7. 40-Capability Country-Estate, Equestrian, Agro-Tourism & Pet Hotel Competitor Matrix

The matrix below benchmarks **Panoptesh Eco-Estate & Agro-Tourism ERP** against five global and regional benchmarks: **Center Parcs Europe** (Village & Forest Operations), **Gleneagles Scotland** (Equestrian & Country Pursuits), **Six Senses Earth Lab** (Sustainability & Artisanal Alchemy), **Longosphere Glamping** (Igneada Forest Glamping), and **Gazelle Resort Bolu** (Regional Luxury Forest Hotel).

| # | Capability / Architectural Feature | Center Parcs | Gleneagles | Six Senses | Longosphere | Gazelle Bolu | **Panoptesh (`Narven Kasaba`)** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **A.** | **VIP Forest Villas, Butler Pods & Fireplace Safety** | | | | | | |
| 1 | Remote Geothermal Plunge Pool Pre-Arrival Auto-Fill (`T - 3h`, `38.5°C`) | Partial | ❌ | ❌ | ❌ | Partial | **Native KNX/BACnet Valve Control** |
| 2 | Wood-Burning Fireplace (*Şömine*) Firewood Package Ordering via Super-App | ✅ | ❌ | ❌ | ✅ | ❌ | **Native (`APP-06` + Butler Dispatch)** |
| 3 | Creosote Chimney-Sweep Counter (`30 burns` soft warn / `35 burns` hard lockout) | Partial | ❌ | ❌ | ❌ | ❌ | **Native (`ERR_CHIMNEY_SWEEP_OVERDUE`)** |
| 4 | KNX Dual `CO >= 25 ppm` + Smoke Damper Auto-Open & Security Escalation | ✅ | ✅ | ✅ | Partial | ✅ | **Native Sub-Second Life-Safety Interlock** |
| 5 | Dedicated Villa Electric Buggy Ignition Relay Keyed to Adult (`>= 18y`) Wristband | ❌ | ❌ | Partial | ❌ | ❌ | **Native MIFARE DESFire EV3 + DL Check** |
| 6 | Campus Buggy GPS Geofence & Nighttime Speed Governor (`max 15 km/h`) | Partial | ✅ | ✅ | ❌ | ❌ | **Native Telemetry & Perimeter Cut-Off** |
| 7 | Dedicated Villa Butler (*Kâhya*) Pod Routing (`< 3 min` SLA + In-Villa Chef BBQ) | ❌ | ✅ | ✅ | ❌ | Partial | **Native (`GX-02` Butler Tablet Queue)** |
| 8 | Glamping Dome Dual-Fuel Pellet Stove Burn-Back & Low-Pellet Hopper Telemetry | ❌ | ❌ | ❌ | Partial | ❌ | **Native IoT Hopper & Flue Temp Guard** |
| **B.** | **Equestrian Center (*Atlı Spor Kulübü*) & Wildlife Welfare** | | | | | | |
| 9 | ISO 11784/11785 Microchip Biological Asset Registry (*TMS 41 Canlı Varlıklar*) | ❌ | ✅ | ❌ | ❌ | Partial | **Native (`eq_animals_registry` + GL)** |
| 10 | Hard Equine Welfare Daily Cap (`max 4h/day`, `max 2h continuous`, `60m rest`) | Partial | ✅ | ❌ | ❌ | ❌ | **Native Hard Booking Gatekeeper** |
| 11 | Dynamic Rider-to-Horse Weight Ratio Gate ($\le 20\%$ body weight / Scale Check) | ❌ | ✅ | ❌ | ❌ | ❌ | **Native (`GX-03` Connected Scale Gate)** |
| 12 | Farrier (*Nalbant*) 42-Day Shoeing Cycle Auto-Hold (`FARRIER_DUE_HOLD`) | ❌ | ✅ | ❌ | ❌ | ❌ | **Native Automated Calendar Lockout** |
| 13 | Veterinary Rabies/Tetanus/Equine Influenza Expiry Hard Scheduling Block | Partial | ✅ | ❌ | ❌ | Partial | **Native (`VET_MEDICAL_HOLD` State)** |
| 14 | Saddle & Tack Serialized Inspection Log (Girth/Stirrup Leather Fatigue Tracking) | ❌ | ✅ | ❌ | ❌ | ❌ | **Native Tack Barcode Safety Ledger** |
| 15 | Morning/Evening Barn Feed Ration Auto-Depletion (`Oats, Hay, Barley, Salt`) | ❌ | Partial | ❌ | ❌ | ❌ | **Native Multi-Depot Agricultural BOM** |
| 16 | Cashless RFID Animal Feeding Cup Dispensers with Daily Per-Zone Calorie Cap | ✅ | ❌ | ❌ | ❌ | ❌ | **Native Wristband Tap + Overfeed Cap** |
| 17 | Forest Trail Safari Convoy GPS Tracker & Guide Panic Button (`OPS-12` Sync) | ❌ | ✅ | ❌ | Partial | ❌ | **Native Trail State Machine (`Section 9`)** |
| 18 | Rider Helmet Barcode Issuance & Digital Risk Acknowledgment Waiver | ✅ | ✅ | ❌ | ✅ | ❌ | **Native Turnstile Release Interlock** |
| **C.** | **GİB *e-Müstahsil* Villager Sourcing & Artisanal Workshops** | | | | | | |
| 19 | Native GİB *e-Müstahsil Makbuzu* XML Generation at Receiving Dock (`WMS-03`) | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Turkish Tax-Compliant Engine** |
| 20 | Automatic Stopaj Calculation (`2%` Plant / `4%` Animal / `50%` *Borsa Tescil* Discount) | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Deterministic Tax Formula** |
| 21 | Mandatory Wild Mushroom Mycologist Sign-Off Gate (`ISO 22000` / `P3-18` Guard) | ❌ | ❌ | ❌ | ❌ | ❌ | **Native (`ERR_MYCOLOGIST_SIGN_OFF_REQ`)** |
| 22 | Instant FAST IBAN Payout to Non-VAT-Registered Bolu Villagers upon Dock Receipt | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Bank API Integration** |
| 23 | Artisanal Workshop Batch Cooking BOM (*Kozalak Şurubu, Tarhana, Keş, Erişte*) | ❌ | ❌ | Partial | ❌ | ❌ | **Native Yield, Waste & Utility Roll-Up** |
| 24 | Batch Unit Costing (`Raw Müstahsil + Sugar + Jar/Lid + Steam/Power Allocation`) | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Moving-Average Lot Costing** |
| 25 | "Story QR Code" Label Printing (Villager Origin Village + Harvest Date + Mycologist) | ❌ | ❌ | ✅ | ❌ | ❌ | **Native Zebra ZPL Barcode + Story QR** |
| 26 | Stone Bakery (*Taş Fırın*) Sourdough Mother Starter & Wood-Fired Batch Schedule | Partial | ❌ | ✅ | ❌ | ✅ | **Native Bakery KDS & Flour Depletion** |
| 27 | Raw Buffalo/Cow Milk (*Manda/İnek Sütü*) Dock Antibiotic & pH/Density Test Gate | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Dairy Lab Quality Hold** |
| 28 | Timeshare Owner Hobby Garden ($15\text{ m}^2$) Lease, Drip Irrigation & Courier Harvest | ❌ | ❌ | Partial | ❌ | ❌ | **Native (`APP-09` Photo Log + Cold Ship)** |
| 29 | Organic Compost & Food-Waste-to-Fertilizer Circular Mass Balance Tracker | ✅ | ✅ | ✅ | Partial | ❌ | **Native ESG & Zero-Waste Ledger** |
| 30 | Forest Foraging Permit & Sustainable Harvest Quota Tracker by Bolu Micro-Zone | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Ecological Quota Guard** |
| **D.** | **On-Campus Pet Hotel (*Pati Kasabası*) & Allergy Isolation** | | | | | | |
| 31 | Pre-Arrival Digital Veterinary Passport (*Aşı Karnesi*) Upload & OCR Verification | ❌ | ✅ | ❌ | ✅ | ❌ | **Native (`APP-01` Vet Gatekeeper)** |
| 32 | Hard Check-In Block on Expired Rabies, Bordetella, or Ectoparasite Treatment | ❌ | ✅ | ❌ | Partial | ❌ | **Native DB Constraint & Desk Lock** |
| 33 | Climate-Controlled Kennel Suite Live HD RTSP/WebRTC Stream in Guest Super-App | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Tokenized (`webcam_stream_token`)** |
| 34 | Custom Pet Feeding Schedule, Medication Log & Forest-Walk GPS Activity Push | ❌ | ✅ | ✅ | ❌ | ❌ | **Native (`Pati Kasabası` Attendant App)** |
| 35 | Strict Apartment/FTR Allergy Firewall (`NO_PETS_ALLOWED` on Non-Designated Units) | ✅ | ✅ | ✅ | ✅ | ✅ | **Native Room Assignment Hard Block** |
| 36 | Automated Post-Checkout `PET_DANDER_OZONE_DEEP_CLEAN_HOLD` & HEPA Verification | Partial | ✅ | ✅ | ❌ | ❌ | **Native HK Ozone Timer & ATP Swab Gate** |
| 37 | Aggressive/Anxious Pet Isolation Pod Assignment & Bark-Decibel Alert Sensor | ❌ | ❌ | ❌ | ❌ | ❌ | **Native Acoustic Kennel Monitoring** |
| 38 | Pet Emergency Veterinary Triage & 24/7 Bolu Vet Clinic Dispatch Protocol | ❌ | ✅ | ❌ | ❌ | ❌ | **Native Escalation State Machine** |
| 39 | Cashless Pet Spa (*Pati Kuaför*), Grooming & Retail Treat Posting to Owner Folio | ❌ | ✅ | ✅ | ❌ | ❌ | **Native Wristband / Folio Integration** |
| 40 | Multi-Species Compatibility Matrix (Separating Cat Wing, Small Dog, Large Breed) | ❌ | ✅ | ❌ | ❌ | ❌ | **Native Kennel Zone Partitioning** |

---

## 8. Worked Numerical Example: GİB *e-Müstahsil Makbuzu* + Mycologist Gate (`P3-18`) + Artisanal *Kozalak Şurubu* BOM Transformation

To demonstrate end-to-end agricultural procurement, tax compliance (**GVK Art. 94/11**), food safety (**ISO 22000 `P3-18`**), and manufacturing accounting (**TMS 2 Stoklar**), consider the following real-world morning transaction at **Narven Receiving Dock (`WMS-03`)** on **04 November 2026**.

### 8.1 Step 1 — Dock Receipt of Foraged Forest Produce from Two Bolu Villagers
Two non-VAT-registered local villagers (*Esnaf Muaflığından Yararlanan Çiftçi*) arrive from **Seben** and **Kıbrıscık** villages:

1. **Receipt #1 (`EMM-2026-000841`) — Wild *Kanlıca Mantarı* (*Lactarius deliciosus*) for Fine-Dining & *Kasaba Market*:**
   * **Supplier:** Hüseyin Yılmaz (`TCKN: 28491038472`, Seben / Bolu).
   * **Delivered Quantity:** `200.00 kg` gross weight on dock scale; `0.00 kg` reject after sorting = **`200.00 kg` net accepted**.
   * **Contracted Unit Gross Price:** `350.00 TRY / kg`.
   * **Gross Producer Amount (*Brüt Tutar*):**
     $$\text{Gross}_{\text{Kanlıca}} = 200.00\text{ kg} \times 350.00\text{ TRY/kg} = 70,000.00\text{ TRY}$$
   * **Borsa Registration Status:** Registered on **Bolu Ticaret Borsası** (*Borsa Tescil Beyannamesi* uploaded) $\rightarrow$ statutory plant/forest produce withholding rate of `2.00%` is reduced by `50%` to **`1.00%` (*İndirimli Gelir Vergisi Stopajı*)**:
     $$\text{Stopaj}_{1\%} = 70,000.00\text{ TRY} \times 0.01 = 700.00\text{ TRY}$$
     $$\text{Net Payable to Villager #1} = 70,000.00 - 700.00 = 69,300.00\text{ TRY (paid via FAST IBAN)}$$
   * **Mandatory Mycologist / Food Engineer Sign-Off Gate (`P3-18` Wild Mushroom Quarantine):**
     * Upon weighing, Lot `LOT-MUSH-20261104-01` enters `QUARANTINE_MYCOLOGY_HOLD` (`is_available_for_kds = FALSE`).
     * Certified Agricultural/Food Engineer (`staff_id: 'ENG-MYCO-04'`, Diploma `#ZMO-48219`) inspects each crate under UV/macroscopic spore/gill verification to guarantee zero toxic look-alikes (*Lactarius torminosus* or *Amanita* cross-contamination), logs `receiving_temp_c = 6.2°C`, uploads a high-resolution crate macro photo, and signs with a hardware FIDO2 key to transition the lot to `RELEASED_SAFE`.

2. **Receipt #2 (`EMM-2026-000842`) — Fresh Green Baby Pinecones (*Bebek Çam Kozalağı — Pinus nigra*) for Artisanal Syrup Workshop:**
   * **Supplier:** Fatma Demir (`TCKN: 41920384710`, Kıbrıscık / Bolu).
   * **Delivered Quantity:** **`500.00 kg` net accepted** green pinecones.
   * **Contracted Unit Gross Price:** `90.00 TRY / kg`.
   * **Gross Producer Amount (*Brüt Tutar*):**
     $$\text{Gross}_{\text{Kozalak}} = 500.00\text{ kg} \times 90.00\text{ TRY/kg} = 45,000.00\text{ TRY}$$
   * **Borsa Registration Status:** Direct dock purchase **without** Commodity Exchange registration (`borsa_registered = FALSE`) $\rightarrow$ standard statutory plant withholding rate of **`2.00%` Stopaj** applies:
     $$\text{Stopaj}_{2\%} = 45,000.00\text{ TRY} \times 0.02 = 900.00\text{ TRY}$$
     $$\text{Net Payable to Villager #2} = 45,000.00 - 900.00 = 44,100.00\text{ TRY (paid via FAST IBAN)}$$

> **Crucial Accounting Rule:** Under Turkish Tax Law, the `1.00%` (`700 TRY`) and `2.00%` (`900 TRY`) income tax withholdings are withheld *from the villager's gross proceeds* and remitted by Narven on the monthly *Muhtasar ve Prim Hizmet Beyannamesi* (`GL 360.01`). Therefore, Narven's **inventory acquisition cost (`GL 150 İlk Madde ve Malzeme`)** equals the full **Gross Amount (`70,000.00 TRY` and `45,000.00 TRY`)**, with `0% KDV`!

### 8.2 Step 2 — Artisanal Workshop BOM Transformation (`500 kg` Pinecones $\rightarrow$ `1,200 Jars` of *Kozalak Şurubu*)
On the same afternoon, the **Yöresel Ürün Atölyesi** executes Production Work Order `PWO-2026-1104-KZ` to cook **`1,200 retail jars` (`350g net / jar`, total finished mass `420 kg`)** of **Narven Bolu Çam Kozalağı Şurubu**.

| Cost Component | Turkish THP Account | Quantity Consumed | Unit Cost (ex-VAT) | Total Batch Cost (TRY) |
| :--- | :---: | :---: | :---: | :---: |
| **1. Raw Baby Pinecones (*e-Müstahsil* Lot)** | `150.01.042` | `500.00 kg` | `90.00 TRY / kg` | **`45,000.00 TRY`** |
| **2. Refined Beet Sugar (*Kristal Pancar Şekeri*)** | `150.02.010` | `280.00 kg` | `38.50 TRY / kg` | **`10,780.00 TRY`** |
| **3. Fresh Lemon Juice & Filtered Karacasu Spring Water** | `150.02.019` | `15.00 L` + `450 L` | `68.00 TRY / L` (lemon) | **`1,020.00 TRY`** |
| **4. Sterilized 350g Hexagonal Glass Jars + Twist-Off Lids** | `150.03.105` | `1,212 pcs` *(incl. 1% breakage)* | `11.50 TRY / set` | **`13,938.00 TRY`** |
| **5. Tamper-Evident Shrink Bands + Thermal Story QR Labels** | `150.03.108` | `1,200 sets` | `1.85 TRY / set` | **`2,220.00 TRY`** |
| **6. Direct Artisanal Kitchen Labor (*Üretim İşçiliği*)** | `720.01.001` | `24.0 man-hours` | `275.00 TRY / hr` | **`6,600.00 TRY`** |
| **7. Sub-Metered Steam Kettle Energy & Sterilization Overhead** | `730.04.012` | `310.0 kWh-eq` | `6.00 TRY / kWh-eq` | **`1,860.00 TRY`** |
| **TOTAL BATCH MANUFACTURING COST (`1,200 Jars`)** | **`152.01.088`** | **`1,200 Jars` (`350g`)** | **`67.8483 TRY / Jar`** | **`81,418.00 TRY`** |

* **Exact Unit Manufacturing Cost:**
  $$\text{UnitCost}_{\text{Jar}} = \frac{81,418.00\text{ TRY}}{1,200\text{ jars}} = \mathbf{67.85\text{ TRY / jar}} \quad (\text{exact: } 67.848333\text{ TRY})$$
* **Retail Pricing at *Kasaba Market* & Online Store:**
  * Retail Selling Price (incl. `1%` Basic Food VAT / or `10%` Processed Food VAT per GTİP): **`275.00 TRY / jar`** (`250.00 TRY` net ex-VAT at `10% KDV`).
  * **Gross Margin per Jar:** $250.00 - 67.85 = \mathbf{182.15\text{ TRY / jar}}$ (**`72.86%` gross margin!**).

### 8.3 Step 3 — Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı*) Journal Entries
```text
-- JOURNAL 1: Dock Receipt of Kanlıca Mantarı (70,000 TRY) & Çam Kozalağı (45,000 TRY) via e-Müstahsil Makbuzu
150.01.041  İlk Madde: Kanlıca Mantarı (Seben Lot)               70,000.00 TRY (Debit)
150.01.042  İlk Madde: Bebek Çam Kozalağı (Kıbrıscık Lot)        45,000.00 TRY (Debit)
    360.01.011  Ödenecek Gelir Vergisi Stopajı (%1 Borsa Tescilli)                  700.00 TRY (Credit)
    360.01.012  Ödenecek Gelir Vergisi Stopajı (%2 Borsa Tescilsiz)                 900.00 TRY (Credit)
    320.09.841  Müstahsil Cari: Hüseyin Yılmaz (FAST Ödeme)                      69,300.00 TRY (Credit)
    320.09.842  Müstahsil Cari: Fatma Demir (FAST Ödeme)                         44,100.00 TRY (Credit)

-- JOURNAL 2: Artisanal Workshop BOM Consumption & Finished Goods Receipt (1,200 Jars Kozalak Şurubu)
152.01.088  Mamuller: Narven Bolu Çam Kozalağı Şurubu (350g x 1,200)  81,418.00 TRY (Debit)
    150.01.042  İlk Madde: Bebek Çam Kozalağı (500 kg)                           45,000.00 TRY (Credit)
    150.02.010  Yardımcı Madde: Pancar Şekeri & Limon (280 kg + 15L)             11,800.00 TRY (Credit)
    150.03.105  Ambalaj: 350g Cam Kavanoz, Kapak ve Story QR Etiket              16,158.00 TRY (Credit)
    721.01.001  Direkt İşçilik Giderleri Yansıtma Hesabı                          6,600.00 TRY (Credit)
    731.04.012  Genel Üretim (Buhar/Enerji) Giderleri Yansıtma Hesabı             1,860.00 TRY (Credit)
```

### 8.4 Step 4 — "Story QR Code" Payload Printed on Every Jar (`EAN-13` + Dynamic JSON)
When a guest scans the jar's QR code at *Kasaba Market*, the Panoptesh Consumer Provenance Portal renders:
```json
{
  "sku": "NRV-KZL-350G",
  "product_name": "Narven Geleneksel Bolu Çam Kozalağı Şurubu (350g)",
  "batch_lot_no": "PWO-2026-1104-KZ",
  "gib_emustahsil_ref": "EMM-2026-000842",
  "foraged_origin": {
    "village": "Kıbrıscık / Bolu (Köroğlu Mountains, 1,450m Altitude)",
    "producer_display": "Fatma D. (Bolu Yerel Üretici Kooperatifi / Müstahsil)",
    "harvest_date": "2026-11-04"
  },
  "food_safety_verification": {
    "standard": "ISO 22000:2018 & HACCP Gate P3-18",
    "verified_by_engineer": "Ziraat/Gıda Müh. Ayşe Kaya (Dip. #ZMO-48219)",
    "brix_refractometer_reading": "68.4°Bx",
    "heavy_metal_pesticide_screen": "PASS_CLEAN_FOREST_ZONE"
  },
  "production_timestamp": "2026-11-04T17:40:00+03:00",
  "best_before_date": "2028-11-04"
}
```

---

## 9. Equestrian Arena & Forest Safari Trail State Machine + Pet Hotel (*Pati Kasabası*) Emergency Veterinary Escalation Protocol

### 9.1 Equestrian Arena & Forest Trail Safari Lifecycle State Machine
Every horse (`animal_id`) and scheduled ride (`eq_ride_session_id`) transitions through a deterministic 8-state machine enforced by PostgreSQL triggers and the Equestrian Tablet (`GX-03`):

```
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │                       STABLE_IDLE_READY (Horse in Stall)                             │
  │  Pre-Conditions: status = 'ACTIVE', farrier_days <= 42, vaccines_valid = TRUE,       │
  │  daily_work_minutes < 240, continuous_work_minutes < 120                             │
  └──────────────────────────────────────────┬───────────────────────────────────────────┘
                                             │ [1. Booking Matched & Rider Scale Weigh-In]
                                             │ Guard: rider_weight_kg <= horse.max_rider_weight_kg
                                             ▼
  ┌──────────────────────────────────────────────────────────────────────────────────────┐
  │                 TACKING_AND_PRE_RIDE_CHECK (Grooming & Saddle Bay)                   │
  │  Groom scans Saddle + Bridle + Rider Helmet barcode; checks girth & hoof pick.       │
  │  Guest signs Digital Equine Risk Waiver on GX-03 terminal.                           │
  └──────────────────────┬────────────────────────────────────────┬──────────────────────┘
                         │ [2a. Indoor/Outdoor Paddock]           │ [2b. Forest Safari Convoy]
                         ▼                                        ▼
  ┌─────────────────────────────────────────────┐  ┌─────────────────────────────────────┐
  │        IN_ARENA_LESSON_ACTIVE               │  │    ON_FOREST_TRAIL_SAFARI           │
  │  Turnstile unlocks; timer starts.           │  │  Lead Guide GPS tracker paired;     │
  │  Instructor tablet monitors session.        │  │  5-min LoRaWAN/LTE heartbeat to     │
  └──────────────────────┬──────────────────────┘  │  Security Command (OPS-12).         │
                         │                         └──────────────┬──────────────────────┘
                         │ [3. Normal Ride Completion]            │ [3b. Trail SOS / Deviation]
                         ▼                                        ▼
  ┌─────────────────────────────────────────────┐  ┌─────────────────────────────────────┐
  │      UNSADDLING_AND_COOLDOWN_WALK           │  │   TRAIL_EMERGENCY_INTERVENTION      │
  │  Groom logs post-ride hoof/gait check;      │  │  Alerts OPS-12 + On-Campus Paramedic│
  │  accumulates work_minutes on horse ledger.  │  │  + Vet; dispatches 4x4 Rescue UTV.  │
  └──────────────────────┬──────────────────────┘  └──────────────┬──────────────────────┘
                         │ [4. If continuous_work >= 120m         │ [Post-Incident Vet Exam]
                         │     OR daily_work >= 240m]             ▼
                         ▼                         ┌─────────────────────────────────────┐
  ┌─────────────────────────────────────────────┐  │         VET_MEDICAL_HOLD            │
  │       MANDATORY_REST_HYDRATION_LOCK         │  │  Hard-blocks all future bookings    │
  │  60-min hard cooldown lock (if 2h cont.)    │  │  until Resort Veterinarian signs    │
  │  or overnight lock (if 4h daily cap hit).   │  │  digital clearance certificate.     │
  └─────────────────────────────────────────────┘  └─────────────────────────────────────┘
```

#### Forest Safari Trail Safety Interlocks (`ON_FOREST_TRAIL_SAFARI`)
1. **Weather & Lightning Lockout:** If the Bolu MGM / campus weather station records wind gusts `> 45 km/h`, active lightning within `15 km`, or heavy black-ice warnings on forest paths, all `ON_FOREST_TRAIL_SAFARI` dispatches are automatically blocked (`ERR_TRAIL_WEATHER_UNSAFE`), offering instant re-accommodation in the covered indoor riding arena (*Kapalı manej*).
2. **Convoy Telemetry & "Man-Down / Horse-Halt" Detection:** The Lead Trail Guide carries a LoRaWAN + GPS beacon. If the convoy remains stationary outside a designated scenic rest point for `> 6 minutes` or deviates `> 100 meters` from the approved Bolu forest trail polygon, `OPS-12` Security Command receives an automatic yellow warning; pressing the SOS button triggers immediate 4x4 UTV extraction to exact GPS coordinates.

---

### 9.2 Pet Hotel (*Pati Kasabası*) Emergency Veterinary Escalation & Quarantine Protocol
When a boarded dog or cat in *Pati Kasabası* (or a registered pet staying in a Pet-Friendly Villa) exhibits acute clinical distress, Panoptesh executes a legally auditable **4-Tier Veterinary Escalation Protocol**:

#### Tier 1: Automated Bio-Behavioral & Environmental Anomaly Detection (`T = 0 min`)
* Each kennel suite (`K-01..K-30`) is monitored by ambient temperature/humidity sensors (`target 20°C–22°C, 45%–55% RH`), acoustic bark/distress analytics, and attendant meal/water intake logs:
  * **Refusal of 2 consecutive meals** or **zero water intake over 8 hours** spawns a `YELLOW_VET_CHECK_TASK`.
  * **Acute GI symptoms (vomiting/diarrhea), respiratory distress, lethargy, seizure, or injury** logged by the attendant immediately triggers a **`RED_PET_MEDICAL_EMERGENCY`** workflow.

#### Tier 2: Immediate Quarantine Isolation & Guest Live-Stream Notification (`T + 2 min`)
1. **Infectious Contagion Firewall:** If the symptom involves coughing, nasal discharge, or acute GI distress, the pet is transferred within `< 3 minutes` to the **Negative-Pressure Veterinary Isolation Suite (`K-ISO-01`)** with independent HEPA exhaust so airborne pathogens (*Canine Parvovirus, Bordetella, Feline Calicivirus*) cannot spread to other boarded pets.
2. **Instant Owner Multi-Channel Alert:**
   * Panoptesh fires a high-priority push notification + WhatsApp message + direct phone call to the pet owner's cell and room extension (and pauses public spa/F&B Do-Not-Disturb flags!).
   * If the owner is inside the Thermal Spa or *Aile Banyosu* without their phone, the **Spa Reception Desk (`SPA-01`)** tablet flashes an urgent runner message (`RUNNER_TO_THERMAL_ZONE: Pet Owner Medical Consent Required`).

#### Tier 3: Pre-Authorized Emergency Care Limit & 24/7 Bolu Veterinary Clinic Dispatch (`T + 10 min`)
* **Pre-Authorized Medical Intervention Clause:** At Pet Hotel check-in, the owner signs a digital consent form specifying an **Emergency Unreachable Veterinary Treatment Limit** (default `15,000 TRY` or `UNLIMITED_LIFE_SAVING_CARE`).
* If the owner cannot be reached within `10 minutes` during a life-threatening emergency (e.g., gastric dilatation-volvulus / bloat, heatstroke, anaphylaxis):
  1. The on-call Veterinarian and Certified Pet Attendant stabilize the animal and transport it in the climate-controlled **Narven Pet Ambulance Van** to the contracted **24/7 Bolu Veterinary Hospital / BAİBÜ Veterinary Faculty Clinic**.
  2. Every vital sign, administered medication, timestamp, and veterinary invoice is logged to `gx_pet_medical_incidents` with body-cam/photo verification, eliminating liability disputes while prioritizing animal survival.

```sql
-- 4. Wild Mushroom Mycologist Sign-Off & Pet Emergency Veterinary Incident Ledger
CREATE TABLE wms_mycologist_quarantine_releases (
    release_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mustahsil_id UUID NOT NULL REFERENCES wms_gib_emustahsil_receipts(mustahsil_id),
    lot_code VARCHAR(40) UNIQUE NOT NULL,
    species_latin_name VARCHAR(80) NOT NULL, -- e.g., 'Lactarius deliciosus'
    mycologist_staff_id UUID NOT NULL,
    diploma_license_no VARCHAR(32) NOT NULL,
    macro_spore_inspection_passed BOOLEAN NOT NULL,
    uv_fluorescence_check_passed BOOLEAN NOT NULL,
    crate_photo_uri TEXT NOT NULL,
    fido2_signature_hash CHAR(64) NOT NULL,
    released_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_myco_all_passed CHECK (macro_spore_inspection_passed = TRUE AND uv_fluorescence_check_passed = TRUE)
);

CREATE TABLE gx_pet_medical_incidents (
    incident_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_booking_id UUID NOT NULL REFERENCES gx_pet_hotel_bookings(pet_booking_id),
    severity_tier VARCHAR(16) NOT NULL CHECK (severity_tier IN ('YELLOW_OBSERVATION', 'ORANGE_CLINIC_CONSULT', 'RED_LIFE_THREATENING')),
    isolated_to_unit VARCHAR(16), -- e.g., 'K-ISO-01'
    symptoms_logged TEXT NOT NULL,
    owner_notified_at TIMESTAMPTZ,
    owner_consent_mode VARCHAR(32) NOT NULL CHECK (owner_consent_mode IN ('LIVE_OWNER_APPROVED', 'PRE_AUTH_EMERGENCY_CLAUSE')),
    attending_vet_name VARCHAR(120) NOT NULL,
    external_hospital_dispatched BOOLEAN NOT NULL DEFAULT FALSE,
    treatment_cost_try NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
