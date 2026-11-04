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
  * Pet owners view a live HD webcam of their pet's climate-controlled suite inside the Panoptes Super-App, receive push notifications whenever the attendant logs a feeding or forest-walk session, and pay via their room folio.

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
