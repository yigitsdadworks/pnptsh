# Research 039: Conservative Family Hospitality, TS OIC/SMIIC 9 Compliance, Gender-Privacy Hardware Interlocks & Ramadan/Bayram Mass Operations

**Target Deployment:** Narven Termal Kasaba (Bolu, Turkey) — 450,000 m² Forest Resort, 1,200+ Apartments/Villas/Hotel Rooms, 7,500+ m² Gender-Segregated Thermal & Medical Spa Complex  
**Standards Baseline:** TS OIC/SMIIC 9:2019 (Halal Tourism Services), TS OIC/SMIIC 1:2019 (General Requirements for Halal Food), HalalBooking.com Partner Extranet Schema v4.2, CrescentRating 7-Star Halal Friendly Standard, Diyanet İşleri Başkanlığı Astronomical Prayer Time Calculation Engine (`Bolu: 40.7395° N, 31.6116° E`)  
**Subsystem Couplings:** `OPS-01` (Housekeeping & Technical Dispatch), `SPA-02` (RFID Turnstiles, Mantrap PLC & Occupancy Counting), `FNB-04` (Mass Banquet KDS & Pre-Dawn Sahur Delivery), `WMS-03`/`WMS-05` (Halal Certificate Receiving Gatekeeper & E-Code Additive Firewall), `CRS-08` (HalalBooking & GCC B2B Attribute Sync)

---

## 1. Family-Concept & Halal-Conscious Resort Competitor Matrix (48 Capabilities)

Turkish conservative family resorts (*Muhafazakâr Aile Otelleri* & *Termal Kasabalar*) face physical, operational, and religious-compliance challenges that standard Western PMS/ERP platforms (Opera Cloud, Protel, Mews) and local Turkish PMS tools (ElektraWeb, Sedna) treat as manual workarounds. Below is an exhaustive 48-capability teardown comparing **HalalBooking.com Partner Extranet**, **Turkish Coastal Family Leaders (Wome Deluxe, Adenya, Angel's Marmaris)**, **Afyon Thermal Leaders (Akrones, Korel, İkbal)**, and **ElektraWeb** against the **Panoptesh Family-Privacy, SMIIC-9 & Ramadan/Bayram Engine**.

| # | Capability / Architectural Dimension | HalalBooking.com Extranet | Coastal Family Leaders (Wome / Adenya) | Afyon Thermal Resorts (Akrones / Korel) | ElektraWeb PMS + POS | Panoptesh Enterprise (Narven Flagship) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1.1** | **Gender-Privacy Hardware & Sightline Engineering** | | | | | |
| 1 | Double-Door Mantrap Sightline PLC (`D1`/`D2` magnetic interlock at Women's Pool/Hammam) | Static badge ("100% Privacy") | Physical curtain or manual vestibule | Uninterlocked double doors (risk of simultaneous open) | No hardware awareness | **Native Modbus/TCP Mantrap PLC interlock (`D2` locked until `D1` reed switch = CLOSED; fire override)** |
| 2 | Women's Wing Male-Staff Badge Hard-Block (`08:00–22:00` turnstile/service door lockout) | N/A | Manual security guard at entrance | Partial RFID group rules, bypassed by master keys | Basic door group ACL | **Hard cryptographic block on Male Staff UIDs (`Security, Eng, IT`) during Women's Wing hours** |
| 3 | Emergency Male-Technician Evacuation & Escort State Machine (`WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL`) | N/A | Verbal PA announcement + clipboard check | Ad-hoc radio call | No workflow | **Automated PA broadcast, entry turnstile lock, `0` female guest RFID zone verification, Female Supervisor dual-badge unlock** |
| 4 | Camera-Free Zone Hardware Power-Cutoff Verification (`Women's Pool/Hammam CCTV Prohibition`) | Audited on-site | Physical absence of cameras inside wet zones | Physical absence of cameras | N/A | **PoE switch port hardware disablement & tamper audit log on perimeter-only cameras facing away from doors** |
| 5 | Mobile Phone / Recording Device Check-In Locker Interlock at Women's Spa Reception | Listed as policy | Manual phone pouch / locker handover | Honor system / security warning | No locker binding | **RFID wristband blocks Women's Wet Zone turnstile until guest's phone pouch RFID tag is locked in depository** |
| 6 | Drone / Aerial Sightline Geofence & Roof Louver Actuation for Open-Air Women's Sun Terraces | Rated ("Modesty Guarantee") | Fixed architectural canopies / shade sails | Fixed frosted glass / high walls | N/A | **Automated motorized pergola louver closure upon hillside sightline angle or weather/drone sensor alert** |
| 7 | Private Family Thermal Suite (`Aile Banyosu`) Turnaround Sanitization & UV-C/Ozone Valve Cycle | Bookable add-on | N/A (Beach cabanas instead) | High-demand manual sheet/walkie-talkie scheduling | Simple Spa room booking | **PLC-controlled tub drain (`18m`), automated hot-chlorine flush, refill (`22m`), and housekeeping sign-off before next PIN activates** |
| 8 | Marriage / Family Kinship Verification Gate for Private Family Thermal Suites (*Aile Banyosu*) | N/A | Front-desk ID check | Receptionist visual check | Manual note | **PMS profile relationship graph check (Spouses / Parents+Children) before self-service kiosk sells `Aile Banyosu` slot** |
| 9 | Transition / Crossover Pool Mode (`Gündüz Kadınlar / Akşam Aile veya Erkekler` Switchover Protocol) | Time-segmented privacy tags | Fixed gender pools | Used in smaller thermal wings | Static resource hours | **Zero-guest RFID sweep + Curtain/Divider motor actuation + Staff gender swap checklist before reopening** |
| 10 | Private Secluded Villa Pool Heating & Sightline Curtain Status Sensor (`M01` Integration) | Top revenue filter | Manual curtain check by bellboy | Manual valve & fence check | N/A | **Reed sensors on villa privacy screens; pre-arrival automated thermal water heat-up (`38°C`) & privacy audit** |
| **1.2** | **Gender-Aware Housekeeping, Maintenance & In-Room Service** | | | | |
| 11 | `prefer_female_housekeeper` Profile & Reservation Flag Routing (`OPS-01`) | Guest request text | Manual supervisor sheet assignment | Manual floor assignment | Text remark on HK report | **Constraint solver assigns only female room attendants or female-led pairs to flagged apartments** |
| 12 | Solo-Female / Mother-with-Children Automated Gender-Safe Dispatch Rule | N/A | Manual reception note | Manual note | No automated logic | **Auto-elevates apartment to `STRICT_FEMALE_STAFF_ONLY` when adult occupancy = 100% female** |
| 13 | Pre-Entry WhatsApp 30-Minute Consent Handshake for Male Technical Maintenance | N/A | Phone call from guest relations | Knock on door | N/A | **Automated WhatsApp interactive prompt: *"Technicians need 20m for AC repair. Approve entry now or schedule while you are at dinner?"*** |
| 14 | Smart Doorbell Modesty Delay (`Tesettür Hazırlık Süresi` — 45s Chime Lockout) | N/A | Verbal knock + wait | Standard hotel doorbell | N/A | **Pressing "Wait 1 Min (`Bekleyiniz`)" panel inside apartment flashes amber LED outside and locks staff e-cylinder for 60s** |
| 15 | Female-Only Room Service / Bellhop Corridor Handoff (`Kapı Önü Servis Tepsisi` Option) | N/A | Request via phone | Standard room service | Remark only | **Order flag routes female runner OR places thermal box in vestibule cabinet with WhatsApp unlock code** |
| 16 | In-Apartment Prayer Kit (`Seccade, Tesbih, Kur'an-ı Kerim, Kıble Pusulası`) Inventory Audit | Standard amenity tag | Inspected manually | Inspected manually | Standard minibar item | **Mandatory HK digital checklist item with Qibla laser decal integrity verification (`148.6° SSE` in Bolu)** |
| 17 | Alcohol-Free Minibar & Family-Safe IPTV Channel Bouquet Enforcement | 100% Alcohol-Free filter | Enforced property-wide | Mixed or alcohol-free | Standard minibar | **SKU-level hard block on alcoholic items; IPTV middleware locks adult/gambling channels at firmware level** |
| **1.3** | **Ramadan (*Ramazan Ayı*) Astronomical *İmsakiye* & Simultaneous *İftar* Logistics** | | | | |
| 18 | Diyanet Astronomical Prayer-Time API Sync (`İmsak, Güneş, Öğle, İkindi, Akşam, Yatsı`) | N/A | Printed paper *İmsakiye* at lobby | Printed paper + lobby TV | No astronomical clock | **Daily automated API sync (`Bolu 40.73°N, 31.60°E`) dynamically shifting meal periods, KDS timers, and PA Ezan** |
| 19 | Dynamic Meal-Period Shift Engine (Breakfast/Lunch → *Sahur*/*İftar* + Children's Daytime Restaurant) | Meal plan labels (`Ramadan HB`) | Manual POS price-list switch | Manual buffet hours change | Manual POS period edit | **Auto-switches adult board to `Sahur + İftar` while keeping dedicated `07:00–19:00` Kids & Non-Fasting Medical Restaurant open** |
| 20 | 1,800-Cover Simultaneous *İftar* Table Reservation & Family Grouping Solver (`T - 4h`) | N/A | Excel map + maître d' podium | Paper reservation cards on tables | Basic table map | **Pre-assigns every fasting apartment to a specific table/zone 4h before *Akşam*, displaying table QR on guest mobile app** |
| 21 | `T - 30m` Cold *İftariyelik* Platter (`Medine Hurması, Zeytin, Ezine Peyniri, Bal-Kaymak`) Staging Audit | N/A | Visual supervisor check | Visual check | N/A | **Zone captains scan table blocks on mobile app at `Akşam - 30m` confirming cold platters & sealed water are staged** |
| 22 | `T - 8m` Hot Soup (*Çorba*) Heated Banquet Cart / Tureen Zone Dispatch | N/A | Waiters rushing from kitchen | Buffet soup queues (20m wait!) | Standard KDS | **Calculates exact soup liters per zone, dispatches heated carts (`82°C`) to 18 dining sub-stations 8m before *Ezan*** |
| 23 | `T + 12m` Staggered Main Course Wave KDS Release (Preventing Kitchen Collapse after Prayer) | N/A | Mass buffet queue or chaotic a-la-carte | Mass buffet queue | FIFO ticket dump | **Splits 1,800 covers into 4 staggered waves (`T+8m`, `T+14m`, `T+20m`, `T+26m`), accounting for guests pausing for *Akşam Namazı*** |
| 24 | Dining-Hall *Akşam Namazı* (*Maghrib*) Congregation Surge & Ablution (*Abdesthane*) Capacity Pacing | N/A | Crowded lobby restrooms | Crowded masjid | N/A | **Opens overflow gender-segregated convention halls as *Mescit* 15m before *İftar*; tracks hot-water boiler recovery for 600 simultaneous ablutions** |
| 25 | *Teravih Namazı* (`Yatsı`) Masjid HVAC Pre-Cooling & Ottoman *Şerbet / Osmanlı Macunu* Street Staging | N/A | Scheduled by animation team | Lobby tea service | N/A | **Auto-pre-cools Main Masjid to `20°C` at `Yatsı - 30m` for 800 worshippers; triggers post-Teravih *Ramazan Sokağı* POS carts** |
| **1.4** | **Pre-Dawn *Sahur* (`02:30–04:30 AM`) Wake-Up, Buffet & In-Apartment Delivery** | | | | |
| 26 | `İmsak - 75m` Precision Wake-Up Orchestrator (IP Phone + WhatsApp + Automated Room Light Ramp) | N/A | Manual switchboard wake-up calls | PBX batch alarm (fixed time) | PBX fixed wake-up | **Dynamic `İmsak - 75m` (or guest custom offset) PBX + mobile push alarm that shifts 1–2 minutes earlier every single day** |
| 27 | Opt-In Traditional Ramadan Drummer (*Ramazan Davulcusu* & *Mani*) vs. Quiet Baby-Safe Zone Routing | N/A | Drummer walks whole resort (wakes babies) | Lobby/courtyard drummer | N/A | **Blocks physical drummer route from `QUIET_BABY_SLEEP_ZONE` buildings; triggers acoustic parade only in opt-in town squares** |
| 28 | Pre-Dawn In-Apartment *Sahur Kahvaltı Tepsisi* Thermal Box Silent Delivery (`02:15–03:15 AM`) | N/A | Standard room service (delays at 3 AM) | Buffet only | Standard POS order | **Pre-ordered by `21:00`; packed in insulated boxes and silently placed in apartment corridor lockers by `03:15 AM` with silent WhatsApp alert** |
| 29 | Live *İmsak* Countdown Clock & Water/Food Cutoff Chime Across Dining Halls & IPTV | N/A | Verbal announcement by waiters | Wall clock | N/A | **Synchronized digital countdown (`Son 15 dk`, `Son 5 dk`, `İmsak Vakti — Ezan`) across all restaurant screens and apartment IPTVs** |
| 30 | Night-Shift Culinary & Housekeeping Labor Law Compliance (`Gece Çalışma Postası` Split Scheduling) | N/A | Overtime spreadsheets | Manual shift roster | Basic HR module | **Turkish Labor Law Art. 69 compliant split-shift solver for `23:00–05:30` Sahur brigades & post-İmsak cleaning crews** |
| **1.5** | **TS OIC/SMIIC 1 & SMIIC 9 Halal Supply Chain, Kitchen & Masjid Compliance** | | | | |
| 31 | Receiving Dock Halal Certificate Validity Gatekeeper (`TSE / GİMDES / HAK` Expiry Hard-Block) | Self-declared Halal food | Paper folder in purchasing office | Paper certificates | Attachment field only | **`WMS-03` hard-blocks GRN (`Mal Kabul`) of meat/poultry/dairy/fats if lot lacks active accredited Halal Certificate (`expiry > today`)** |
| 32 | E-Code Additive & Haram Ingredient Firewall (`E120 Carmine, E441 Gelatin, E542, L-Cysteine, Alcohol`) | Policy requirement | Chef visual label inspection | Quality assurance spot-check | Free-text ingredients | **`WMS-05` SKU master parser blocks creation or PO of any ingredient containing banned E-codes or non-Halal enzymes/rennet** |
| 33 | Slaughterhouse Batch-to-Plate Traceability QR (`Kesimhane Helal Parti No` on Buffet Digital Signage) | N/A | Verbal assurance at reception | Certificate framed on wall | N/A | **Digital buffet labels display live TSE/GİMDES Cert # and slaughter batch date sourced directly from `WMS-03` lot depletion** |
| 34 | Masjid (*Mescit*) & *Abdesthane* (Ablution) Water Temperature (`28°C–32°C`) & Foot-Dryer/Towel Telemetry | Facility checkbox | Manual cleaning check | Manual check | N/A | **IoT mixing valve monitor ensures warm ablution water in Bolu `-10°C` winters; triggers HK task every 60 door openings** |
| 35 | Qibla (`Kıble`) Architectural Verification & Prayer Time Digital Signage in All Public Zones | Required by SMIIC 9 | Physical signs | Physical signs | N/A | **Central CMS drives lobby, spa, and restaurant displays with real-time prayer countdowns and masjid directional routing** |
| **1.6** | **Ramazan Bayramı & Kurban Bayramı Peak Surge (`100% Occupancy, 5,500+ Guests`)** | | | | |
| 36 | *Bayram Namazı* (Eid Prayer `~06:15 AM`) Mass Congregation & Post-Prayer *Bayramlaşma* Banquet | N/A | Organized by GM & animation | Organized in ballroom | N/A | **Dedicated *Bayram Sabahı* operational timeline: `05:30` Abdesthane boost, `06:15` Grand Masjid/Lawn prayer, `07:00` *Bayramlaşma* & traditional *Kavurma/Baklava* breakfast** |
| 37 | *Kurban Bayramı* Qurbani (`Vekâletle Kurban` / Cold-Storage Meat Custody for Timeshare Owners) | N/A | N/A | Guests bring raw meat in coolers! | No tracking | **Dedicated sanitized `0°C` Owner Qurbani Custody Vault (`Kurban Eti Emanet Dolabı`) with barcode tagging so raw meat never enters apartment fridges** |
| 38 | Multi-Generational Extended Family Adjacency Solver (`Dedeler + Çocuklar + Torunlar` Same-Floor Cluster) | Multi-room search | Manual reservationist blocking | Manual room assignment | Basic group block | **Graph-based room allocator locks adjacent/connecting apartments on the same floor for 3-generation *Bayram* bookings** |
| 39 | *Bayram* Day-1 Check-In Tsunami Absorber (`450 Apartments Turning Over Simultaneously`) | N/A | 2-hour lobby queues | Long reception queues | Standard check-in | **Pre-arrival KPS/Kimlik OCR via WhatsApp + Express QR Key-Dispenser Kiosks + Thermal Spa pre-check-in access wristband** |
| 40 | HalalBooking.com Dynamic Privacy Attribute & Modesty Swimwear Rule Sync (`CRS-08`) | Native extranet manual UI | Manual extranet updates | Manual extranet updates | Basic rate/avail push | **Two-way API sync of pool privacy scores, *Haşema* (modest swimwear) rules, and age-cutoff policy for boys in Women's Wing (`Max 5.99 yrs`)** |
| 41 | Boy-in-Women's-Wing Age-Cutoff Hard Enforcement (`< 6.00 Years Old` KPS Birthdate Gate) | Displayed on listing (`Boys ≤ 5/6`) | Visual guess by spa receptionist (frequent disputes!) | Visual guess / argument at desk | No age-gate on turnstile | **Turnstile queries KPS-verified birthdate on child's RFID wristband; auto-blocks boys aged `≥ 6.00 years` (`2,190 days`) from Women's Wing** |
| 42 | Girl-in-Men's-Wing Age-Cutoff Hard Enforcement (`< 6.00 Years Old` KPS Birthdate Gate) | Displayed on listing | Visual guess | Visual guess | No age-gate | **Symmetrical KPS birthdate turnstile hard-block for girls aged `≥ 6.00 years` attempting entry with father into Men's Wing** |
| 43 | Modest Swimwear (*Haşema / Tesettür Mayo*) Retail & Rental Vending Integration at Spa Desk | Listed policy | Sold in spa boutique | Sold in boutique | Standard POS | **POS + RFID rental tracking for Lycra-certified hygienic swimwear (blocking cotton street clothes in thermal pools)** |
| 44 | Non-Fasting Guest & Pediatric Daytime Discreet Dining Routing During Ramadan | N/A | Screened restaurant section | Lobby café | Standard POS | **Dedicated visually screened daytime restaurant + zero-delivery-fee apartment meal service for children, pregnant, elderly, and medical guests** |
| 45 | *Sahur* / *İftar* Diabetic & Thermal Balneotherapy Hydration Clinical Alert (`MED-01` Sync) | N/A | N/A | Verbal doctor advice | N/A | **Cross-checks fasting status in `MED-01`; blocks `40°C+` high-temperature balneotherapy slots for fasting guests in the last 3 hours before *İftar* to prevent syncope** |
| 46 | *Kadir Gecesi* (Night of Power — 27th Night of Ramadan) 24-Hour Masjid & *Sahur* Surge Mode | N/A | Special program | Special program | N/A | **Activates all-night tea/soup/dessert stations, doubles masjid ventilation & security, and extends *Sahur* buffet to `01:30–04:15 AM`** |
| 47 | Women-Only Evening Entertainment / *Kına Gecesi* / Matinee Hall Acoustic & Visual Lockdown | Feature tag | Ballroom curtains taped shut | Ballroom event | Banquet booking | **Activates `WOMEN_MATINEE_LOCKDOWN` on ballroom doors, disables interior service corridor badges for male waiters, routes female banquet crew** |
| 48 | TS OIC/SMIIC 9 Audit Evidence Pack Generator (One-Click TSE Inspector Dossier) | CrescentRating audit form | Manual binder preparation | Manual binder | N/A | **Generates timestamped PDF dossier of Halal GRN certificates, water tests, mantrap logs, and staff training records for TSE auditors** |

---

## 2. Gender-Privacy Hardware Interlocks, Sightline Protection & Gender-Aware Staff Dispatch

In conservative family hospitality (regulated under **TS OIC/SMIIC 9:2019 Clause 5.3 — Privacy in Recreational and Wellness Facilities** and audited by **HalalBooking.com**), a single privacy breach—such as both doors of a vestibule opening simultaneously so a male passerby in the main corridor sees into the Women's Thermal Pool, or an unannounced male plumber walking into the Women's Hammam—causes catastrophic brand damage, immediate guest check-outs, and loss of HalalBooking "100% Privacy" certification. Panoptesh enforces privacy through deterministic **hardware PLC interlocks** rather than human vigilance.

### 2.1 Double-Door Airlock Sightline Interlock (*Çift Kapılı Görüş Korumalı Giriş — Mantrap PLC*)

At every entrance to the **Women's Thermal Pool Complex**, **Women's Turkish Hammam**, **Women's Sauna/Steam Suites**, and **Open-Air Women's Sun Terrace**, physical architectural chickanes (*şaşırtmalı koridor*) are reinforced by a **Two-Door Magnetic Airlock (`Mantrap PLC`)**:

```mermaid
stateDiagram-v2
    [*] --> IDLE_BOTH_CLOSED: D1=CLOSED, D2=CLOSED (Maglocks Engaged)
    
    IDLE_BOTH_CLOSED --> OUTER_ENTRY_OPEN: Female Guest scans RFID at D1 (Age/Gender Verified)
    OUTER_ENTRY_OPEN --> VESTIBULE_OCCUPIED: Guest steps into Vestibule & D1 Reed Switch = CLOSED
    note right of OUTER_ENTRY_OPEN
        HARD INTERLOCK:
        While D1 is OPEN (Reed != CLOSED),
        D2 Maglock is hardware-locked in PLC ladder logic.
        Inner button at D2 flashes RED ("Dış Kapı Açık - Bekleyiniz").
    end note
    
    VESTIBULE_OCCUPIED --> INNER_ENTRY_OPEN: PLC verifies D1=CLOSED + 500ms settle -> Unlocks D2
    INNER_ENTRY_OPEN --> IDLE_BOTH_CLOSED: Guest enters Women's Pool & D2 Reed Switch = CLOSED
    
    IDLE_BOTH_CLOSED --> INNER_EXIT_OPEN: Guest presses Exit Touchless Sensor at D2
    INNER_EXIT_OPEN --> VESTIBULE_EXIT_OCCUPIED: D2 closes (D2 Reed = CLOSED)
    VESTIBULE_EXIT_OCCUPIED --> OUTER_EXIT_OPEN: PLC unlocks D1 for Corridor Exit
    OUTER_EXIT_OPEN --> IDLE_BOTH_CLOSED: D1 closes
    
    IDLE_BOTH_CLOSED --> FIRE_EMERGENCY_FREE_EGRESS: Fire Panel Dry-Contact / Break-Glass Triggered
    OUTER_ENTRY_OPEN --> FIRE_EMERGENCY_FREE_EGRESS: Fire Panel Dry-Contact Triggered
    INNER_ENTRY_OPEN --> FIRE_EMERGENCY_FREE_EGRESS: Fire Panel Dry-Contact Triggered
    note left of FIRE_EMERGENCY_FREE_EGRESS
        LIFE-SAFETY OVERRIDE (EN 13637):
        24V DC power drops on both Maglocks;
        Opaque weighted fire-curtain drops on corridor side;
        Siren + Red Strobe activates inside Women's Pool.
    end note
```

1. **Hardware Topology**:
   - **Outer Door (`D1` — Public Corridor Side)** and **Inner Door (`D2` — Women's Wet Zone Side)** are separated by a `3.2m` L-shaped vestibule with zero line-of-sight geometry.
   - Each door is equipped with dual **600-lb fail-safe electromagnetic locks (`Maglock`)**, dual high-precision **magnetic reed contact sensors (`door_closed_status`)**, an **overhead optical presence sensor** inside the vestibule, and an **EN 13637 compliant emergency break-glass / fire-alarm dry-contact drop relay**.
2. **Deterministic PLC Ladder Rule**:
   - `UNLOCK_D2 = (D1_REED_CLOSED == TRUE) AND (D1_MAGLOCK_ENGAGED == TRUE) AND (SETTLE_TIMER >= 500ms) AND (GUEST_RFID_GENDER == 'FEMALE' OR CHILD_MALE_AGE_DAYS < 2190)`.
   - `UNLOCK_D1 = (D2_REED_CLOSED == TRUE) AND (D2_MAGLOCK_ENGAGED == TRUE) AND (SETTLE_TIMER >= 500ms)`.
   - If a door is propped open for `> 12 seconds`, the vestibule ceiling speaker announces: *"Mahremiyet güvenliği için lütfen kapıyı kapatınız"* (Please close the door for privacy security), and after `20 seconds` alerts the Female Spa Reception desk console.

### 2.2 KPS-Verified Child Age-Cutoff Turnstile Enforcement (`Boys < 6.00 Years`)

A major friction point in Turkish conservative resorts is mothers bringing 7-to-9-year-old sons into the Women's Thermal Pool or Hammam, causing distress and complaints from other female guests. Verbal enforcement by young female spa receptionists leads to heated lobby arguments.
- **Automated KPS Birthdate Gate**: Because Turkish law (*Kimlik Bildirme Kanunu No. 1774*) mandates scanning every child's Turkish ID (`TC Kimlik`) or Passport at check-in, Panoptesh knows the exact date of birth of every child to the day.
- When a child's RFID wristband is tapped at the Women's Wing turnstile:
  $$\text{Age in Days} = (\text{Current Date} - \text{KPS Birthdate})$$
  - If `child.gender == 'MALE'` and $\text{Age in Days} \ge 2190$ (`6.00 years`), the turnstile **hard-blocks entry**, illuminates an amber indicator, and displays on the screen: *"Tesis mahremiyet kuralları gereği 6 yaş ve üzeri erkek misafirlerimiz Kadınlar Kompleksine giriş yapamamaktadır. Aile Banyolarımızı veya Erkekler Kompleksini kullanabilirsiniz."* (Per resort privacy rules, male guests aged 6 and above cannot enter the Women's Complex).
  - Symmetrically, girls aged $\ge 6.00\text{ years}$ are hard-blocked at the Men's Thermal Complex turnstiles.

### 2.3 Women-Only Wing Female-Staff-Only Turnstile & Emergency Maintenance Lockout (`WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL`)

During operating hours (`08:00–22:00`, or up to `23:30` during Ramadan/Bayram), no male employee—including **Engineering, IT, Security, Pool Chemical Technicians, or Executive Management**—can badge into the Women's Thermal Wing. Their Mifare DESFire EV3 staff badges return `ACCESS_DENIED_GENDER_PRIVACY_LOCK` at all perimeter doors.

When an urgent daytime failure occurs inside the Women's Wing (e.g., a burst thermal pipe, tripped sauna heater breaker, or clogged hammam drain that a female technical assistant cannot resolve), the system executes a strict 6-step **`WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL`**:

```mermaid
sequenceDiagram
    autonumber
    participant Tech as Male Technician (OPS-01)
    participant EngMgr as Chief Engineer / Spa Mgr
    participant PLC as Turnstile & Mantrap PLC (SPA-02)
    participant PA as Women's Wing PA & Digital Signage
    participant Sup as Female Spa Supervisor (Inside)

    Tech->>EngMgr: Requests Emergency Entry to Women's Wing (Work Order #WO-9942)
    EngMgr->>PLC: Initiates WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL(wing_id='WOMEN_THERMAL')
    PLC->>PLC: 1. Hard-Locks Entry Turnstiles (Exit remains open)
    PLC->>PA: 2. Triggers Voice Announcement (TR/AR/EN): "Acil teknik bakım nedeniyle 15 dk tahliye..."
    loop Every 10 Seconds until Zone Count == 0
        PLC->>PLC: 3. Reads RFID Exit Turnstile Decrements & Locker Status
    end
    Sup->>Sup: 4. Physical Walk-Through of Pool, Hammam, Saunas & Changing Rooms
    Sup->>PLC: 5. Taps Supervisor Badge at Inner Clearance Terminal + Enters PIN ("ZONE_CLEAR_VERIFIED")
    PLC->>PLC: 6. Switches Wing State to MAINTENANCE_LOCKOUT_MALE_STAFF_INSIDE
    PLC->>PA: Illuminates Flashing Amber Strobe at Outer Entrance ("ERKEK TEKNİK PERSONEL İÇERİDE - GİRİŞ KAPALI")
    Tech->>PLC: Taps Badge + Supervisor Escort Dual-Tap at Service Door
    PLC-->>Tech: Unlocks Service Door & Starts 30-Minute Escorted Timer
    Tech->>PLC: Completes Repair & Badges Out at Service Door
    Sup->>PLC: Confirms All Male Staff Exited + Re-Sweeps Wing -> Restores NORMAL_WOMEN_ONLY_OPERATION
```

1. **Zero-Bypass Hardware Guarantee**: Even the Chief Engineer's badge cannot open the Women's Wing service door until:
   - Entry turnstiles are locked (`entry_locked = TRUE`),
   - The real-time RFID zone occupancy counter reaches `0` (`active_female_guest_count == 0`), **AND**
   - The on-duty **Female Spa Supervisor** physically taps her badge at the **Innermost Hammam Clearance Terminal** (proving she walked to the back of the facility to verify no guest remains inside) and co-taps at the entrance door alongside the male technician.
2. **External Warning Beacon**: While `wing_state == 'MAINTENANCE_LOCKOUT_MALE_STAFF_INSIDE'`, an external overhead LED matrix outside the Women's Wing flashes: **`DİKKAT: İÇERİDE ERKEK TEKNİK PERSONEL ÇALIŞMASI VARDIR — GİRİŞLER GEÇİCİ OLARAK KAPALIDIR`** (Warning: Male technical staff working inside — Entry temporarily closed), and all guest wristbands are rejected at the outer turnstiles.

### 2.4 Apartment Gender-Aware Housekeeping & Maintenance Dispatch (`FAMILY_PRIVACY_PREFERENCE`)

In Narven's 1,200+ timeshare apartments (`1+1`, `2+1`, `3+1`) and secluded villas, conservative families require strict domestic privacy (*Mesken Mahremiyeti*):
1. **Profile & Occupancy Auto-Classification**:
   - A reservation or `Devremülk` shareholder profile carries `privacy_tier` (`STANDARD`, `CONSERVATIVE_FAMILY`, `STRICT_FEMALE_ONLY`).
   - Additionally, if the check-in KPS manifest contains **only adult females** (with or without children under 12) and zero adult males, `OPS-01` automatically sets `effective_privacy_tier = 'STRICT_FEMALE_ONLY'`.
2. **Housekeeping Solver (`OPS-01` / `M05`)**:
   - Apartments with `CONSERVATIVE_FAMILY` or `STRICT_FEMALE_ONLY` are hard-constrained in the daily OR-Tools CP-SAT housekeeping assignment solver so that `assigned_attendant.gender == 'FEMALE'`.
   - Male housemen (*Meydancı / Ağır Temizlik*) delivering heavy linen cages or extra beds are restricted to **corridor threshold drop-off (`Kapı Önü Teslim`)** while the apartment is occupied; they may only enter the apartment during `VACANT_DIRTY` check-out turnovers.
3. **Preventive & Reactive Maintenance WhatsApp Consent Flow**:
   - Non-emergency maintenance work orders (e.g., IPTV troubleshooting, dishwasher check, balcony door adjustment) in occupied conservative apartments cannot be dispatched immediately without guest consent.
   - `OPS-01` first checks **Thermal Spa / Restaurant RFID telemetry**: if all registered apartment occupants have badged into the Thermal Spa or Main Restaurant, the system messages the family head via WhatsApp: *"Dairenizdeki teknik talebiniz için ekibimiz şu an müsait. Siz tesisteyken işlem yapmamızı onaylıyor musunuz? [Evet, Girilebilir] [Hayır, Dairedeyken Gelinsin]"*.
   - If the family is inside the apartment, `OPS-01` sends a **30-minute advance WhatsApp arrival notice** naming the technician, and when the technician presses the corridor doorbell, the apartment's interior smart switch allows a **one-tap 60-second Modesty Hold (`"1 Dakika Bekleyiniz — Hazırlanıyoruz"`)** that illuminates an amber wait indicator on the corridor panel.

---

## 3. Ramadan (*Ramazan Ayı*) Astronomical *İmsakiye* Sync, 1,800-Cover Simultaneous *İftar* KDS & Pre-Dawn *Sahur* Logistics

Operating a 5,000-bed thermal resort during Ramadan turns standard hotel food-and-beverage engineering upside down. In a normal resort, 1,800 dinner covers arrive across a 210-minute window (`18:30–22:00`), averaging ~8.5 covers/minute. During Ramadan, **100% of the 1,800 fasting guests sit down before *Akşam Ezanı* and break their fast simultaneously at the exact second of the Ezan (`1,800 covers in 1 minute`)**. Furthermore, prayer times shift by 1–2 minutes every single day across the 29/30 days of Ramadan.

### 3.1 Diyanet Astronomical Prayer-Time API Sync (`Bolu: 40.7395° N, 31.6116° E`)

Panoptesh maintains an offline-resilient **Diyanet İşleri Başkanlığı *İmsakiye* Table** (`fnb_ramadan_imsakiye_schedules`) for Bolu (`District ID: 9315`), synchronized daily via NTP with the resort's master clock:
- **Dynamic Anchor Variables**:
  - $T_{\text{imsak}}(d)$: Exact minute of *İmsak* (pre-dawn fasting start / *Sahur* cutoff) on date $d$.
  - $T_{\text{aksam}}(d)$: Exact minute of *Akşam* (*İftar* fast-breaking moment) on date $d$.
  - $T_{\text{yatsi}}(d)$: Exact minute of *Yatsı* (*Teravih* congregational prayer start) on date $d$.
- **Relative Operational Schedules**: Rather than hardcoding POS/KDS/HVAC rules to static wall-clock times (which drift by 45+ minutes over a 30-day Ramadan!), all Ramadan workflows are programmed in **relative offsets** ($\Delta t$) from $T_{\text{imsak}}(d)$ and $T_{\text{aksam}}(d)$.

### 3.2 The Simultaneous 1,800-Cover *İftar* Wave Solver (`FNB-04`)

To serve 1,800 guests simultaneously across Narven's Main Banquet Hall, A-la-Carte Restaurants, and Ballroom Overflow without cold soup, empty buffets, or kitchen gridlock, Panoptesh orchestrates a **4-Phase Relative Countdown Engine** anchored to $T_{\text{aksam}}$:

```mermaid
flowchart LR
    subgraph P1["Phase 1: T_aksam - 240m (Table Lock)"]
        A1["Auto-assign Fasting Apartments to Dining Zones (Z01..Z18)"]
        A2["Push Table # + Floor Map QR to Guest WhatsApp / App"]
    end
    subgraph P2["Phase 2: T_aksam - 30m (Cold İftariyelik)"]
        B1["Stage Medine Hurması, Zeytin, Ezine, Bal-Kaymak, Pide Basket"]
        B2["Zone Captain scans Table Block QR -> Verified Ready"]
    end
    subgraph P3["Phase 3: T_aksam - 8m (Hot Soup Surge)"]
        C1["18 Heated Banquet Soup Carts (85°C) roll to Zone Stations"]
        C2["Pour Hot Soup into Pre-Warmed Porcelain Tureens at Tables"]
    end
    subgraph P4["Phase 4: T_aksam + 0m to +26m (Ezan & Staggered Mains)"]
        D1["T=0m: Live Ezan Broadcast -> 1,800 Guests break fast immediately"]
        D2["Guests taking Maghrib Prayer Pause vs Continuous Diners"]
        D3["4-Wave Main Course KDS Release (W1:+8m, W2:+14m, W3:+20m, W4:+26m)"]
    end
    P1 --> P2 --> P3 --> P4
```

1. **`T_aksam - 240m` (Pre-Allocated Family Table Map)**:
   - Unlike normal open-seating buffets where guests wander looking for tables at `18:45`, every in-house apartment on the `RAMADAN_HALF_BOARD` or `IFTAR_INCLUDED` plan is **automatically assigned a fixed family table** (`Table #`, `Dining Hall`, `Zone Z01–Z18`) by `14:30`.
   - Highchairs (*Bebek Mama Sandalyesi*) are pre-staged at tables based on KPS infant counts (`age < 3`).
2. **`T_aksam - 30m` (Cold *İftariyelik* Platter Table Staging Checklist)**:
   - Cold fast-breaking platters (*Medine Hurması, Gemlik Zeytini, Ezine Peyniri, Tereyağı, Karakovan Balı, Ceviz, Domates-Salatalık, kapalı su ve demleme çay/şerbet*) are placed directly on every reserved table so guests have **zero buffet queue at the moment of *Ezan***.
   - Each Zone Captain (`Z01–Z18`, ~100 covers per zone) must scan the zone completion barcode on their handheld terminal by $T_{\text{aksam}} - 25\text{m}$. Any unverified zone flashes red on the F&B Director's master dashboard.
3. **`T_aksam - 8m` (Hot Soup Tureen & *Ramazan Pidesi* Dispatch)**:
   - If 1,800 guests stand up to ladle soup from 6 buffet kettles, the last guest waits 28 minutes. Instead, Panoptesh calculates exact cover counts per table and dispatches **18 mobile heated soup carts (`85°C` holding) + hot brick-oven *Susuz/Yumurtalı Ramazan Pidesi* runners** to the 18 dining sub-zones at $T_{\text{aksam}} - 10\text{m}$.
   - For families of 4+, porcelain soup tureens (*ปorselen Çorba Kâsesi / Servis Tenceresi*) are placed directly on the table at $T_{\text{aksam}} - 5\text{m}$ so the family serves steaming soup (`> 72°C`) the instant the *Ezan* sounds.
4. **`T_aksam + 8m` to `+ 26m` (4-Wave Staggered Main Course KDS & Prayer-Pause Synchronization)**:
   - During table check-in or on the mobile app, families indicate their dining cadence:
     - **`PRAYER_FIRST_THEN_MAIN` (*Çorba Sonrası Akşam Namazı Molası*)**: ~35% of guests drink their soup and dates, step out to the adjacent Masjid for a 12-minute *Akşam Namazı* congregation, and return for hot main courses at $T_{\text{aksam}} + 22\text{m}$.
     - **`CONTINUOUS_DINING` (*Kesintisiz Ana Yemek*)**: ~65% of guests proceed directly to main courses after soup, distributed across **Wave 1 (`+8m`)**, **Wave 2 (`+14m`)**, and **Wave 3 (`+20m`)** by zone.
   - This prevents the kitchen hot-line and carving stations (*Kuzu Tandır, İskender, Hünkârbeğendi*) from collapsing under a 1,800-plate simultaneous spike and ensures guests who pray *Akşam Namazı* return to piping-hot mains (**Wave 4 at `+24m`**) rather than lukewarm food sitting on their table!

### 3.3 Pre-Dawn *Sahur* (`02:30–04:30 AM`) Wake-Up, Buffet & In-Apartment *Sahur Tepsisi* Engine

In a family resort with apartments spread across a forested town (*Termal Kasaba*), many families with young children or elderly grandparents prefer not to dress up and walk 400 meters in cold Bolu night air (`2°C` in spring/winter Ramadans) to the restaurant at `03:00 AM`. Panoptesh offers a dual **Restaurant *Sahur* Buffet + Silent In-Apartment *Sahur Kahvaltı Paketi*** architecture:

1. **Precision Astronomical Wake-Up & Drummer (*Ramazan Davulcusu*) Zoning**:
   - Guests configure their *Sahur* preferences on the in-room IPTV or WhatsApp concierge before `22:00`:
     - **Wake-Up Offset**: Default `T_imsak - 75m` (or `-60m` / `-90m`), executed via simultaneous PBX room phone ring + mobile push notification.
     - **Traditional *Ramazan Davulcusu* Opt-In**: Town squares and apartment blocks are zoned. Blocks with infants/non-fasting guests who select `QUIET_ZONE` are excluded from the physical *Davulcu* street parade; families desiring traditional *Ramazan Davulu & Mani* receive it in the central *Kasaba Meydanı* courtyard between `T_imsak - 90m` and `T_imsak - 60m`.
2. **Silent In-Apartment *Sahur Tepsisi* Logistics (`fnb_sahur_apartment_orders`)**:
   - Families pre-order their *Sahur* tray by `21:00` (choosing hot items like *Menemen, Sucuklu Yumurta, Gözleme, Çorba*, high-protein cold breakfast items, and a 1.5L vacuum thermos of brewed Turkish tea).
   - Between `T_imsak - 105m` and `T_imsak - 60m` (`~02:30–03:15 AM`), night-shift runners using electric quiet buggies deliver thermal-insulated *Sahur* boxes to each apartment's **insulated exterior corridor locker (`Kapı Önü Termal Dolap`)** or knock gently per the guest's `delivery_mode` (`SILENT_LOCKER_DROP_WHATSAPP` vs. `GENTLE_DOOR_KNOCK`).
   - At `T_imsak - 15m` and `T_imsak - 5m`, the IPTV screen and restaurant displays show a live astronomical countdown (`İmsak Vaktine Son 5 Dakika`) so guests finish drinking water before the *Sabah Ezanı* sounds.
3. **Medical Balneotherapy & Fasting Safety Interlock (`MED-01` Sync)**:
   - Immersion in `39°C–42°C` hyperthermal water causes peripheral vasodilation and sweating. For a guest who has been fasting for 12+ hours since *İmsak*, late-afternoon high-temperature thermal bathing (`T_aksam - 180m` to `T_aksam`) carries a significant clinical risk of orthostatic hypotension and syncope.
   - When `guest.is_fasting_ramadan == TRUE`, `MED-01` and `SPA-02` automatically restrict `> 38°C` sauna/steam/hot-pool therapy bookings during the final 3 hours before *İftar*, recommending **Post-İftar Evening Thermal Sessions (`T_aksam + 90m` to `23:30`)** instead, and extending Women's and Men's Thermal Wing operating hours until `24:00` throughout Ramadan.

---

## 4. *TS OIC/SMIIC 1* Halal Food Supply Chain Gatekeeper, HalalBooking.com Channel Mapping & *Bayram* Surge Engine

Under **TS OIC/SMIIC 9:2019 (Halal Tourism Services)** and **TS OIC/SMIIC 1:2019 (General Requirements for Halal Food)**, a resort claiming Halal-compliant kitchens cannot rely on verbal vendor promises or expired PDF certificates sitting in a purchasing manager's email inbox. Every single lot of meat, poultry, animal fat, cheese rennet, gelatin, and food additive entering the central warehouse (`WMS-03`) must pass a cryptographic/expiry gate before a Goods Receipt Note (`GRN / Mal Kabul Fişi`) can be posted.

### 4.1 WMS Halal Certification & E-Code Additive Firewall (`WMS-03` / `WMS-05`)

```mermaid
flowchart TD
    V["Vendor Truck Arrives at Central Receiving Dock (WMS-03)"] --> S["Receiving Clerk Scans PO & SKU Barcode"]
    S --> C1{"Is SKU Category in\nHALAL_CRITICAL_CLASSES?\n(Meat, Poultry, Dairy/Rennet,\nGelatin, Pastry Fats, Sauces)"}
    C1 -- "No (e.g., Fresh Produce, Salt)" --> E1{"Contains Banned Haram\nSKU / E-Code Flag?"}
    C1 -- "Yes" --> C2{"Active Accredited Halal Cert\n(TSE / GİMDES / HAK)\nLinked to Vendor + Brand?"}
    C2 -- "Missing or Expired\n(expiry_date <= CURRENT_DATE)" --> REJ1["HARD BLOCK GRN: Quarantine Lot\n& Alert Quality/Food Engineer"]
    C2 -- "Valid Certificate" --> C3{"Slaughter / Production Date\nWithin Cert Validity Window\n& Vet Health Report Attached?"}
    C3 -- "No" --> REJ1
    C3 -- "Yes" --> E1
    E1 -- "Contains E120 (Carmine),\nE441 (Pork Gelatin), E542,\nL-Cysteine (E920), or Ethanol > 0.0%" --> REJ2["HARD BLOCK SKU: Haram Additive\nFirewall Violation (SMIIC-1)"]
    E1 -- "Clean" --> ACC["Generate Halal-Verified Lot Barcode\n& Push Cert # to Buffet Digital Labels"]
```

1. **Accredited Certification Bodies Only**:
   - The gatekeeper table `wms_halal_certificates_gate` only accepts certificates issued by **SMIIC / HAK (Helal Akreditasyon Kurumu)**, **TSE (Türk Standardları Enstitüsü — TS OIC/SMIIC 1)**, **GİMDES**, or mutually recognized OIC bodies (`JAKIM Malaysia`, `MUIS Singapore`, `ESMA UAE`, `SFDA Saudi Arabia`).
   - Unaccredited "self-declarations" by suppliers are flagged `UNACCREDITED_REJECT` for all `MEAT_RED`, `POULTRY`, `CHARCUTERIE_SUCUK_SOSIS`, `GELATIN_PECTIN`, and `CHEESE_RENNET` SKU classes.
2. **Batch-Level Date Validation**:
   - At receiving (`Mal Kabul`), the clerk inputs the lot's **Production / Slaughter Date (`Üretim / Kesim Tarihi`)** and **Slaughterhouse Batch Number (`Kesimhane Parti No`)**.
   - The system verifies:
     $$\text{cert.valid\_from} \le \text{lot.production\_date} \le \text{cert.valid\_until} \quad \text{AND} \quad \text{CURRENT\_DATE} < \text{cert.valid\_until}$$
   - If a vendor's Halal certificate expired yesterday (`valid_until < CURRENT_DATE`) or has been suspended (`cert_status == 'SUSPENDED'`), the handheld terminal locks the GRN screen and blocks stock entry into the cold room.
3. **E-Code Additive & Alcohol Firewall (`WMS-05`)**:
   - In an alcohol-free conservative property (`alcohol_free_property = TRUE`), the ERP item master blocks any SKU under UNSPSC alcohol segments, culinary wine/liqueur extracts, vanilla extract with ethanol carrier (`> 0.05%`), and **Haram/Doubtful (*Şüpheli*) E-Codes**:
     - `E120` (Cochineal / Carmine insect dye in red pastries/yogurts),
     - `E441` (Unverified or porcine gelatin in mousses/cheesecakes/marshmallows),
     - `E542` (Edible bone phosphate),
     - `E904` (Shellac),
     - `E920` (L-Cysteine derived from human hair/hog bristles or non-halal poultry feathers in bakery dough improvers),
     - Microbial/calf rennet (`Peynir Mayası`) lacking a valid Halal enzyme certificate.
4. **Farm-to-Buffet Transparency QR**:
   - When the Main Kitchen issues `Dana Kuşbaşı` or `Piliç Bonfile` from `WMS-03` to a banquet production order (`FNB-04`), the specific `halal_cert_number`, `certifying_body` (`TSE` / `GİMDES`), and `slaughter_batch_no` propagate directly to the **E-Ink / LCD Digital Buffet Nameplates** above the chafing dishes, allowing any guest to scan a QR code and view the official PDF Halal certificate of the meat they are eating that evening.

### 4.2 HalalBooking.com & GCC B2B Privacy Attribute Synchronization (`CRS-08`)

**HalalBooking.com** is the #1 high-ADR global OTA for European Turkish diaspora (`Almanya, Fransa, Hollanda, İngiltere gurbetçi aileler`), GCC families, and domestic conservative travelers. Unlike Booking.com or Expedia (which only model generic amenities like "Indoor Pool" or "Spa"), HalalBooking ranks and filters properties by **granular geometric privacy attributes** (`100% Privacy`, `Secluded`, `Modest Swimwear Policy`, `Boys/Girls Age Cutoffs`).

`CRS-08` maintains a real-time structured attribute mapping (`crs_halalbooking_privacy_attributes`) pushed via API to HalalBooking.com and GCC B2B wholesalers:
- **Pool & Wellness Facility Privacy Granularity**:
  - `gender_segregation_mode`: `WOMEN_ONLY` | `MEN_ONLY` | `MIXED_MODEST_SWIMWEAR_MANDATORY` | `PRIVATE_FAMILY_HIRE_ONLY`.
  - `sightline_seclusion_rating`: `100_PERCENT_SECLUDED_INDOOR` | `100_PERCENT_SECLUDED_OPEN_AIR_HIGH_WALLS` | `PARTIAL_SCREENING`.
  - `staff_gender_guarantee`: `100_PERCENT_FEMALE_STAFF_IN_FACILITY` (automatically linked to `SPA-02` turnstile enforcement status).
  - `child_opposite_gender_max_age`: `5` (`< 6.00 years`, dynamically synced with turnstile KPS enforcement).
- **Private Villa & Apartment Pool Attributes**:
  - For Narven's luxury villas and private-pool residences, `CRS-08` publishes exact pool dimensions, thermal heating temperature (`36°C–38°C`), and **Architectural Sightline Guarantee** (`100% Not Overlooked from Neighboring Buildings, Roads, or Hills — Verified by Laser Sightline Audit`).
  - If a villa's motorized retractable roof or privacy screen enters maintenance (`OPS-01` work order), `CRS-08` automatically pauses the `"100% Secluded Private Pool"` badge on that specific unit to prevent mis-selling liability!

### 4.3 *Ramazan Bayramı* & *Kurban Bayramı* Peak Surge Management (`100% Occupancy`)

During the 4-day **Ramazan Bayramı** and 5-day **Kurban Bayramı** national holidays, Narven hits **100% physical bed capacity (`5,500+ in-house guests` across timeshare owners and hotel guests)**:
1. **Multi-Generational Extended Family Cluster Solver (`3-Generation Adjacency`)**:
   - *Bayram* bookings frequently consist of 3 linked reservations: Grandparents (`1+1`), Son's Family (`2+1`), and Daughter's Family (`2+1`).
   - When linked by a `family_group_cluster_id`, the room-assignment solver (`CRS-02`) optimizes for **Same-Building, Same-Floor Corridor Adjacency** (`Horizontal Distance < 25m`) while respecting immovable `Devremülk` tapu-deed fixed unit assignments.
2. **The *Bayram Sabahı* (`Eid Morning`) Operational Timeline**:
   - On Day 1 of *Bayram*, ~1,200 male guests wake up at `05:30 AM` to perform ablution (*Abdest*) and attend **Bayram Namazı** (`~06:10–06:35 AM` depending on season).
   - **Boiler & Booster Pump Pre-Charge (`OPS-03`)**: At `04:45 AM`, the BMS boosts domestic hot water (`DHW`) accumulation tanks to `65°C` and sets circulation pumps to 100% duty cycle to absorb the `05:20–06:00 AM` simultaneous shower/ablution spike without pressure drops on top floors.
   - **Post-Prayer *Bayramlaşma* & Traditional Breakfast**: Immediately following the *Bayram Hutbesi* (`~06:45 AM`), the town square (*Kasaba Meydanı*) opens with traditional *Bayramlaşma* hospitality (Turkish coffee, *Kolonya*, *Bayram Şekeri*, handmade *Baklava*, and during *Kurban Bayramı*, early-morning *Kurban Kavurması* & pilaf stations).
3. ***Kurban Bayramı* Raw Meat Cold-Storage Custody Vault (`Kurban Eti Emanet Sistemi`)**:
   - A unique operational hazard in Turkish timeshare resorts during *Kurban Bayramı* is owners slaughtering their sacrificial animal (*Kurban*) in Bolu or bringing 15–25 kg of fresh *Kurban* meat in car coolers and stuffing it into their apartment's small domestic refrigerator—causing blood drips in elevators, overloaded domestic freezers, raw-meat odors in apartments, and severe HACCP cross-contamination risks.
   - **Panoptesh Solution**: At the resort entrance gate and bell-desk, any guest or `Devremülk` owner arriving with *Kurban* meat is issued a tamper-evident **HACCP Food-Grade Insulated Crate + Thermal Barcode Label** (`owner_id`, `apartment_no`, `weight_kg`, `intake_temp_c`).
   - The crate is stored in a dedicated **`0°C` / `-18°C` Commercial Kurban Custody Cold Room (`Kurban Eti Emanet Soğuk Hava Deposu`)** outside the main kitchen's HACCP perimeter (so uncertified outside meat never crosses paths with hotel kitchen inventory, preserving **TS OIC/SMIIC 1** separation!). Owners can request portion retrieval for the outdoor picnic barbecue parks (*Mesire Alanı Mangal Üniteleri*) or take their frozen/chilled crates home at check-out.

---

## 5. Production PostgreSQL DDL (7 Core Tables) & Retrospective Architectural Reasoning

### 5.1 Complete SQL Schema (`PostgreSQL 16+`)

```sql
-- =============================================================================
-- RESEARCH 039: CONSERVATIVE FAMILY HOSPITALITY, TS OIC/SMIIC 9 COMPLIANCE,
-- GENDER-PRIVACY INTERLOCKS & RAMADAN / BAYRAM MASS OPERATIONS SCHEMA
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- -----------------------------------------------------------------------------
-- 1. ops_gender_privacy_wing_locks
-- Hardware state machine for Women-Only & Men-Only Thermal Wings, Double-Door
-- Mantrap Sightline Airlocks (D1/D2), and KPS Child Age-Cutoff Turnstiles.
-- -----------------------------------------------------------------------------
CREATE TABLE ops_gender_privacy_wing_locks (
    wing_id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id                 UUID NOT NULL,
    wing_code                   VARCHAR(40) NOT NULL UNIQUE, -- e.g., 'WOMEN_THERMAL_SPA', 'WOMEN_HAMMAM', 'MEN_THERMAL_SPA'
    wing_name_tr                VARCHAR(120) NOT NULL,
    designated_gender           VARCHAR(16) NOT NULL CHECK (designated_gender IN ('FEMALE_ONLY', 'MALE_ONLY', 'PRIVATE_FAMILY_SUITE', 'CROSSOVER_SCHEDULED')),
    current_active_gender       VARCHAR(16) NOT NULL CHECK (current_active_gender IN ('FEMALE_ONLY', 'MALE_ONLY', 'FAMILY_PRIVATE', 'MAINTENANCE_LOCKOUT')),
    operational_state           VARCHAR(40) NOT NULL DEFAULT 'NORMAL_OPERATION'
                                CHECK (operational_state IN (
                                    'NORMAL_OPERATION',
                                    'EVACUATING_FOR_MAINTENANCE',
                                    'MAINTENANCE_LOCKOUT_OPPOSITE_GENDER_STAFF',
                                    'CROSSOVER_SWEEP_IN_PROGRESS',
                                    'CLOSED_AFTER_HOURS',
                                    'FIRE_EMERGENCY_FREE_EGRESS'
                                )),
    -- Child opposite-gender age cutoff (in days) enforced via KPS birthdate at turnstile
    opposite_gender_child_max_days INTEGER NOT NULL DEFAULT 2189 CHECK (opposite_gender_child_max_days BETWEEN 0 AND 2555), -- 2189 days = < 6.00 years
    -- Double-door mantrap sightline PLC telemetry
    mantrap_plc_ip              INET NOT NULL,
    outer_door_d1_closed        BOOLEAN NOT NULL DEFAULT TRUE,
    inner_door_d2_closed        BOOLEAN NOT NULL DEFAULT TRUE,
    mantrap_interlock_healthy   BOOLEAN NOT NULL DEFAULT TRUE,
    phone_locker_interlock_req  BOOLEAN NOT NULL DEFAULT FALSE, -- True for Women's Wet Zone if phone pouch deposit is enforced
    -- Real-time RFID occupancy counter inside the wing
    active_guest_rfid_count     INTEGER NOT NULL DEFAULT 0 CHECK (active_guest_rfid_count >= 0),
    active_female_staff_count   INTEGER NOT NULL DEFAULT 0 CHECK (active_female_staff_count >= 0),
    active_male_staff_count     INTEGER NOT NULL DEFAULT 0 CHECK (active_male_staff_count >= 0),
    -- Hard constraint: In FEMALE_ONLY normal operation, male staff count inside MUST be 0
    CONSTRAINT chk_zero_male_staff_in_female_wing CHECK (
        NOT (current_active_gender = 'FEMALE_ONLY' AND operational_state = 'NORMAL_OPERATION' AND active_male_staff_count > 0)
    ),
    -- Hard constraint: Both mantrap doors cannot be simultaneously open unless in FIRE_EMERGENCY_FREE_EGRESS
    CONSTRAINT chk_mantrap_sightline_protection CHECK (
        operational_state = 'FIRE_EMERGENCY_FREE_EGRESS'
        OR NOT (outer_door_d1_closed = FALSE AND inner_door_d2_closed = FALSE)
    ),
    last_plc_heartbeat_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_privacy_wing_state ON ops_gender_privacy_wing_locks(property_id, operational_state);

-- -----------------------------------------------------------------------------
-- 2. ops_women_wing_maintenance_escorts
-- Audit log & state-machine enforcement for WOMEN_WING_PRIVACY_MAINTENANCE_PROTOCOL
-- whenever a male technician must enter a Women-Only facility during daytime hours.
-- -----------------------------------------------------------------------------
CREATE TABLE ops_women_wing_maintenance_escorts (
    escort_session_id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wing_id                     UUID NOT NULL REFERENCES ops_gender_privacy_wing_locks(wing_id),
    work_order_id               UUID NOT NULL,
    urgency_reason              TEXT NOT NULL,
    male_technician_staff_id    UUID NOT NULL,
    authorizing_manager_id      UUID NOT NULL,
    escorting_female_sup_id     UUID NOT NULL,
    -- Step-by-step protocol timestamps
    protocol_initiated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    entry_turnstiles_locked_at  TIMESTAMPTZ,
    pa_evacuation_announced_at  TIMESTAMPTZ,
    rfid_zero_guest_verified_at TIMESTAMPTZ,
    guest_count_at_verification INTEGER CHECK (guest_count_at_verification = 0),
    inner_terminal_sup_tap_at   TIMESTAMPTZ, -- Proves Female Supervisor physically swept back of Hammam/Pool
    inner_terminal_device_id    VARCHAR(64),
    service_door_unlocked_at    TIMESTAMPTZ,
    technician_exited_at        TIMESTAMPTZ,
    wing_reopened_at            TIMESTAMPTZ,
    session_status              VARCHAR(32) NOT NULL DEFAULT 'EVACUATING'
                                CHECK (session_status IN ('EVACUATING', 'CLEARED_READY_FOR_ENTRY', 'TECHNICIAN_INSIDE_ESCORTED', 'COMPLETED_REOPENED', 'ABORTED')),
    -- Hard hardware rule: Service door cannot unlock before 0-guest RFID verification AND inner terminal supervisor tap
    CONSTRAINT chk_strict_evacuation_before_unlock CHECK (
        service_door_unlocked_at IS NULL OR (
            entry_turnstiles_locked_at IS NOT NULL AND
            rfid_zero_guest_verified_at IS NOT NULL AND
            guest_count_at_verification = 0 AND
            inner_terminal_sup_tap_at IS NOT NULL AND
            service_door_unlocked_at >= inner_terminal_sup_tap_at
        )
    )
);

CREATE INDEX idx_women_wing_escorts_active ON ops_women_wing_maintenance_escorts(wing_id, session_status);

-- -----------------------------------------------------------------------------
-- 3. fnb_ramadan_imsakiye_schedules
-- Diyanet İşleri Başkanlığı astronomical prayer times (Bolu: 40.7395N, 31.6116E)
-- driving dynamic Sahur cutoffs, İftar KDS countdowns, and Teravih HVAC pre-cooling.
-- -----------------------------------------------------------------------------
CREATE TABLE fnb_ramadan_imsakiye_schedules (
    imsakiye_date               DATE NOT NULL,
    property_id                 UUID NOT NULL,
    hijri_year                  SMALLINT NOT NULL, -- e.g., 1448
    ramadan_day_number          SMALLINT NOT NULL CHECK (ramadan_day_number BETWEEN 1 AND 30),
    is_kadir_gecesi             BOOLEAN NOT NULL DEFAULT FALSE,
    is_arefe_gunu               BOOLEAN NOT NULL DEFAULT FALSE,
    diyanet_district_id         INTEGER NOT NULL DEFAULT 9315, -- Bolu Merkez
    -- Astronomical timestamps (Europe/Istanbul +03:00)
    imsak_sahur_cutoff_at       TIMESTAMPTZ NOT NULL, -- Fast begins / Sahur ends
    gunes_sunrise_at            TIMESTAMPTZ NOT NULL,
    ogle_dhuhr_at               TIMESTAMPTZ NOT NULL,
    ikindi_asr_at               TIMESTAMPTZ NOT NULL,
    aksam_iftar_ezan_at         TIMESTAMPTZ NOT NULL, -- Exact moment of İftar
    yatsi_teravih_at            TIMESTAMPTZ NOT NULL, -- Teravih congregation start
    -- Computed operational trigger timestamps
    sahur_wakeup_default_at     TIMESTAMPTZ GENERATED ALWAYS AS (imsak_sahur_cutoff_at - INTERVAL '75 minutes') STORED,
    sahur_apartment_deliv_by    TIMESTAMPTZ GENERATED ALWAYS AS (imsak_sahur_cutoff_at - INTERVAL '60 minutes') STORED,
    iftar_table_lock_at         TIMESTAMPTZ GENERATED ALWAYS AS (aksam_iftar_ezan_at - INTERVAL '240 minutes') STORED,
    iftar_cold_platter_stage_at TIMESTAMPTZ GENERATED ALWAYS AS (aksam_iftar_ezan_at - INTERVAL '30 minutes') STORED,
    iftar_hot_soup_cart_roll_at TIMESTAMPTZ GENERATED ALWAYS AS (aksam_iftar_ezan_at - INTERVAL '8 minutes') STORED,
    balneo_fasting_cutoff_at    TIMESTAMPTZ GENERATED ALWAYS AS (aksam_iftar_ezan_at - INTERVAL '180 minutes') STORED,
    PRIMARY KEY (property_id, imsakiye_date),
    CONSTRAINT chk_astronomical_order CHECK (
        imsak_sahur_cutoff_at < gunes_sunrise_at AND
        gunes_sunrise_at < ogle_dhuhr_at AND
        ogle_dhuhr_at < ikindi_asr_at AND
        ikindi_asr_at < aksam_iftar_ezan_at AND
        aksam_iftar_ezan_at < yatsi_teravih_at
    )
);

-- -----------------------------------------------------------------------------
-- 4. fnb_iftar_table_wave_allocations
-- Solves the 1,800-cover simultaneous İftar problem via pre-assigned tables,
-- T-30m cold platter staging audits, T-8m soup tureens, and 4 staggered main waves.
-- -----------------------------------------------------------------------------
CREATE TABLE fnb_iftar_table_wave_allocations (
    allocation_id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id                 UUID NOT NULL,
    imsakiye_date               DATE NOT NULL,
    reservation_id              UUID NOT NULL,
    apartment_unit_id           UUID NOT NULL,
    dining_hall_code            VARCHAR(32) NOT NULL, -- 'MAIN_RESTAURANT', 'BALLROOM_IFTAR', 'GOCMEN_ALACARTE'
    dining_zone_code            VARCHAR(16) NOT NULL, -- 'Z01' .. 'Z18'
    table_number                VARCHAR(16) NOT NULL,
    adult_covers                SMALLINT NOT NULL CHECK (adult_covers > 0),
    child_covers                SMALLINT NOT NULL DEFAULT 0 CHECK (child_covers >= 0),
    highchair_count             SMALLINT NOT NULL DEFAULT 0 CHECK (highchair_count >= 0),
    -- Guest cadence preference (Continuous dining vs Prayer pause after soup)
    dining_cadence_mode         VARCHAR(32) NOT NULL DEFAULT 'CONTINUOUS_DINING'
                                CHECK (dining_cadence_mode IN ('CONTINUOUS_DINING', 'PRAYER_PAUSE_AFTER_SOUP')),
    main_course_kds_wave        SMALLINT NOT NULL CHECK (main_course_kds_wave BETWEEN 1 AND 4),
    main_course_offset_mins     SMALLINT NOT NULL CHECK (main_course_offset_mins IN (8, 14, 20, 26)),
    -- Staging & Service execution telemetry
    cold_iftariyelik_staged_at  TIMESTAMPTZ,
    cold_staged_by_staff_id     UUID,
    hot_soup_tureen_placed_at   TIMESTAMPTZ,
    soup_temp_celsius           NUMERIC(4,1) CHECK (soup_temp_celsius IS NULL OR soup_temp_celsius >= 68.0),
    main_course_fired_kds_at    TIMESTAMPTZ,
    main_course_served_at       TIMESTAMPTZ,
    FOREIGN KEY (property_id, imsakiye_date) REFERENCES fnb_ramadan_imsakiye_schedules(property_id, imsakiye_date),
    UNIQUE (property_id, imsakiye_date, dining_hall_code, table_number)
);

CREATE INDEX idx_iftar_wave_zone ON fnb_iftar_table_wave_allocations(property_id, imsakiye_date, dining_zone_code, main_course_kds_wave);

-- -----------------------------------------------------------------------------
-- 5. fnb_sahur_apartment_orders
-- Pre-dawn (02:30-04:15 AM) wake-up orchestration, Davulcu opt-in, and silent
-- thermal-box In-Apartment Sahur Kahvaltı Paketi delivery tracking.
-- -----------------------------------------------------------------------------
CREATE TABLE fnb_sahur_apartment_orders (
    sahur_order_id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id                 UUID NOT NULL,
    imsakiye_date               DATE NOT NULL,
    apartment_unit_id           UUID NOT NULL,
    reservation_id              UUID NOT NULL,
    service_channel             VARCHAR(32) NOT NULL DEFAULT 'IN_APARTMENT_THERMAL_BOX'
                                CHECK (service_channel IN ('IN_APARTMENT_THERMAL_BOX', 'RESTAURANT_SAHUR_BUFFET', 'WAKEUP_ALARM_ONLY')),
    portion_count               SMALLINT NOT NULL DEFAULT 2 CHECK (portion_count BETWEEN 0 AND 12),
    hot_item_selection          VARCHAR(48) DEFAULT 'MENEMEN_AND_GÖZLEME',
    tea_thermos_liters          NUMERIC(3,1) NOT NULL DEFAULT 1.5,
    -- Wake-up & acoustic privacy controls
    wakeup_offset_before_imsak  SMALLINT NOT NULL DEFAULT 75 CHECK (wakeup_offset_before_imsak BETWEEN 30 AND 150),
    wakeup_channels             VARCHAR(64) NOT NULL DEFAULT 'PBX_PHONE_AND_WHATSAPP',
    opt_in_ramadan_drummer      BOOLEAN NOT NULL DEFAULT FALSE,
    baby_quiet_door_delivery    BOOLEAN NOT NULL DEFAULT TRUE, -- True = Drop in corridor thermal locker + WhatsApp ping (NO doorbell knock!)
    -- Execution timestamps
    thermal_box_barcode         VARCHAR(64),
    dispatched_from_kitchen_at  TIMESTAMPTZ,
    delivered_to_corridor_at    TIMESTAMPTZ,
    corridor_locker_pin         CHAR(4),
    wakeup_call_triggered_at    TIMESTAMPTZ,
    guest_acknowledged_at       TIMESTAMPTZ,
    order_status                VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED'
                                CHECK (order_status IN ('SCHEDULED', 'PACKING', 'IN_TRANSIT', 'DELIVERED_SILENT', 'COMPLETED', 'CANCELLED')),
    FOREIGN KEY (property_id, imsakiye_date) REFERENCES fnb_ramadan_imsakiye_schedules(property_id, imsakiye_date),
    UNIQUE (property_id, imsakiye_date, apartment_unit_id)
);

-- -----------------------------------------------------------------------------
-- 6. wms_halal_certificates_gate
-- TS OIC/SMIIC 1 Receiving Dock Gatekeeper & E-Code Additive Firewall.
-- Hard-blocks GRN posting if vendor/manufacturer Halal certificate is expired/invalid.
-- -----------------------------------------------------------------------------
CREATE TABLE wms_halal_certificates_gate (
    halal_cert_id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vendor_id                   UUID NOT NULL,
    manufacturer_brand_name     VARCHAR(160) NOT NULL,
    sku_category_scope          VARCHAR(48) NOT NULL
                                CHECK (sku_category_scope IN (
                                    'RED_MEAT_CARCASS_BONELESS',
                                    'POULTRY_WHOLE_CUTS',
                                    'CHARCUTERIE_SUCUK_PASTIRMA',
                                    'DAIRY_CHEESE_RENNET_BUTTER',
                                    'GELATIN_PECTIN_PASTRY_AGENTS',
                                    'OILS_FATS_MARGARINE',
                                    'SAUCES_BROTHS_FLAVORINGS'
                                )),
    accreditation_body          VARCHAR(32) NOT NULL
                                CHECK (accreditation_body IN ('HAK_SMIIC', 'TSE_OIC_SMIIC_1', 'GIMDES', 'JAKIM', 'MUIS', 'SFDA', 'ESMA')),
    certificate_number          VARCHAR(80) NOT NULL UNIQUE,
    standard_reference          VARCHAR(40) NOT NULL DEFAULT 'TS OIC/SMIIC 1:2019',
    slaughter_method_verified   VARCHAR(32) CHECK (slaughter_method_verified IN ('HAND_SLAUGHTER_NON_STUNNED', 'SMIIC_1_COMPLIANT_REVERSIBLE', 'NOT_APPLICABLE_DAIRY_PLANT')),
    valid_from                  DATE NOT NULL,
    valid_until                 DATE NOT NULL,
    cert_status                 VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                                CHECK (cert_status IN ('ACTIVE', 'EXPIRED', 'SUSPENDED_BY_BODY', 'REVOKED')),
    banned_ecode_screen_passed  BOOLEAN NOT NULL DEFAULT TRUE CHECK (banned_ecode_screen_passed = TRUE), -- Must screen clean for E120, E441, E542, E920, Ethanol
    certificate_pdf_url         TEXT NOT NULL,
    public_qr_display_enabled   BOOLEAN NOT NULL DEFAULT TRUE, -- Shown on Buffet E-Ink signage
    verified_by_food_eng_id     UUID NOT NULL,
    last_registry_sync_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cert_validity_window CHECK (valid_until > valid_from)
);

CREATE INDEX idx_wms_halal_cert_lookup ON wms_halal_certificates_gate(vendor_id, sku_category_scope, cert_status, valid_until);

-- -----------------------------------------------------------------------------
-- 7. crs_halalbooking_privacy_attributes
-- Synchronizes facility & villa privacy guarantees, modest swimwear rules,
-- and KPS child age cutoffs directly with HalalBooking.com Extranet API & GCC OTAs.
-- -----------------------------------------------------------------------------
CREATE TABLE crs_halalbooking_privacy_attributes (
    attribute_map_id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id                 UUID NOT NULL,
    facility_or_unit_type_code  VARCHAR(64) NOT NULL, -- e.g., 'WOMEN_THERMAL_COMPLEX', 'VILLA_VIP_THERMAL_POOL', 'AILE_BANYOSU_SUITE'
    entity_scope                VARCHAR(24) NOT NULL CHECK (entity_scope IN ('WELLNESS_FACILITY', 'POOL_COMPLEX', 'ACCOMMODATION_UNIT_TYPE', 'DINING_VENUE')),
    halalbooking_facility_id    VARCHAR(64) NOT NULL,
    gender_access_policy        VARCHAR(32) NOT NULL
                                CHECK (gender_access_policy IN ('WOMEN_ONLY', 'MEN_ONLY', 'PRIVATE_FAMILY_EXCLUSIVE', 'MIXED_MODEST_SWIMWEAR_REQUIRED')),
    sightline_privacy_level     VARCHAR(40) NOT NULL
                                CHECK (sightline_privacy_level IN (
                                    '100_PERCENT_SECLUDED_INDOOR_MANTRAP',
                                    '100_PERCENT_SECLUDED_OUTDOOR_WALLS_LOUVERS',
                                    'PRIVATE_IN_UNIT_THERMAL_TUB'
                                )),
    modest_swimwear_mandatory   BOOLEAN NOT NULL DEFAULT TRUE, -- Haşema / Burkini rule
    all_female_staff_guaranteed BOOLEAN NOT NULL DEFAULT TRUE,
    camera_free_recording_ban   BOOLEAN NOT NULL DEFAULT TRUE,
    opposite_gender_child_max_age SMALLINT NOT NULL DEFAULT 5 CHECK (opposite_gender_child_max_age BETWEEN 0 AND 6),
    alcohol_free_zone           BOOLEAN NOT NULL DEFAULT TRUE,
    linked_privacy_wing_id      UUID REFERENCES ops_gender_privacy_wing_locks(wing_id),
    auto_pause_on_maint_lockout BOOLEAN NOT NULL DEFAULT TRUE,
    last_pushed_to_channel_at   TIMESTAMPTZ,
    UNIQUE (property_id, facility_or_unit_type_code)
);
```

---

### 5.2 Retrospective Architectural Reasoning & Edge-Case Analysis

1. **Why Hardware PLC Interlocks (`ops_gender_privacy_wing_locks`) Outperform Architectural Curtains Alone**:
   - In legacy Turkish thermal hotels, the entrance to the Women's Pool typically uses a heavy velvet curtain inside a double doorway. During peak check-in or *Bayram* surges, mothers pushing strollers or carrying swim bags inevitably hold both the outer door and inner curtain open simultaneously for 5–10 seconds, creating a direct sightline from the public mixed corridor into the wet zone.
   - By placing `D1` and `D2` under a **Modbus/TCP Mantrap PLC** with `chk_mantrap_sightline_protection` (`NOT (outer_door_d1_closed = FALSE AND inner_door_d2_closed = FALSE)`), physical sightline exposure is mathematically impossible during normal operation, while the **EN 13637 fire-panel dry-contact drop** guarantees instant life-safety free egress (+ automated opaque corridor fire-curtain drop) during an emergency.

2. **Why `ops_women_wing_maintenance_escorts` Requires an Inner-Terminal Physical Tap**:
   - If a pipe bursts inside the Women's Hammam at `14:00`, relying solely on the RFID turnstile counter (`active_guest_rfid_count == 0`) to let a male plumber inside is unsafe—a guest could have entered earlier with a faulty read or a child could still be inside a changing cubicle.
   - Requiring the **Female Spa Supervisor** to physically walk to the **Innermost Hammam Clearance Terminal** (`inner_terminal_sup_tap_at`) after the turnstiles are locked forces a physical human sweep of the entire wet zone *before* the PLC permits the service door to unlock for the escorted male technician.

3. **Why Relative Astronomical Offsets (`fnb_ramadan_imsakiye_schedules`) Are Mandatory for Multi-Year Operations**:
   - Because the Islamic Hijri calendar is lunar (`354/355 days`), Ramadan moves 11 days earlier every Gregorian year, and within a single 30-day Ramadan in Bolu (`40.73°N`), *İmsak* shifts by ~48 minutes and *Akşam* shifts by ~32 minutes.
   - Using PostgreSQL `GENERATED ALWAYS AS` relative offset columns (`aksam_iftar_ezan_at - INTERVAL '30 minutes'`, `imsak_sahur_cutoff_at - INTERVAL '75 minutes'`) eliminates manual daily schedule edits across KDS, PBX wake-up calls, and Balneotherapy safety cutoffs.

4. **Why the 4-Wave *İftar* Solver (`fnb_iftar_table_wave_allocations`) Splits Guests by *Akşam Namazı* Cadence**:
   - In every conservative resort, roughly one-third of fasting families break their fast with dates, water, and soup (`T + 0m` to `T + 10m`), then immediately leave the dining table to pray *Akşam Namazı* in the Masjid for 12–15 minutes before eating their main course.
   - Standard banquet operations plate or buffet-stage all 1,800 main courses at `T + 5m`, meaning guests returning from prayer find congealed lamb and cold rice. By capturing `dining_cadence_mode = 'PRAYER_PAUSE_AFTER_SOUP'` and assigning those tables to **Wave 4 (`T + 26m`)**, the kitchen cuts its peak `T + 8m` load by 35% and serves piping-hot mains to worshippers the moment they sit back down.
