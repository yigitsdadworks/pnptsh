# Research 026: Guest & Timeshare Owner Mobile Super-App (PWA + Native), Self-Service Check-In/Wristband Kiosk & In-Room Smart TV UX Deep-Dive (`Panoptesh Campus Experience Layer`)

**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — 450,000 m² Forest & Thermal Resort Campus, 1,200+ Residential Apartments/Villas, 48,000+ Fractional Deed Owners, 3,500+ Peak Daily Campus Population)  
**Architectural Scope**: Unified Multi-Persona Mobile Super-App (`Guest Mode`, `Devremülk Owner Mode`, `Thermal FTR Patient Mode`), Lobby Self-Service Kiosk (`KIOSK-01..04` with MRZ/NFC ID Scanner + DESFire EV3 Wristband Dispenser), and In-Room Smart TV / Villa Tablet UX (`IPTV-01..05`).

---

## 1. Guest Experience, Digital Key & Timeshare Owner App Competitor Matrix (54 Capabilities)

No single off-the-shelf hospitality guest app, digital check-in wrapper, or timeshare portal handles the convergence of **high-density family resort operations**, **closed-loop NFC wristband wallets with child guardrails**, **450-hectare electric buggy hailing**, **variable-weight campus supermarket delivery**, **medical balneotherapy (`Termal Kür`) scheduling**, and **Turkish Condominium Law (`KMK 634`) fractional deed & sub-metered utility management**.

| # | Capability / Feature Domain | Disney My Disney Experience (MagicBand+) | Canary / Duve / Akia | Marriott Bonvoy / Hilton Honors | MVC / DVC Owner Portals | ElektraWeb Guest App | **Panoptesh Super-App, Kiosk & IPTV** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **A** | **IDENTITY, PRE-ARRIVAL & ACCESS** | | | | | | |
| 1 | Multi-Persona Context Switcher (`Hotel Guest` ↔ `Devremülk Owner` ↔ `Thermal Patient`) | ❌ | ❌ | ⚠️ Basic | ⚠️ Web-only | ❌ | ✅ **Native 1-Tap Persona Switcher + Unified Family Graph** |
| 2 | ICAO 9303 MRZ Camera OCR + NFC e-Passport / Turkish `TCKN` Chip Reader (`BAC/PACE`) | ❌ | ⚠️ OCR Only | ❌ | ❌ | ⚠️ OCR Only | ✅ **Full Camera MRZ + NFC Chip Cryptographic Read (`fn_tckn_is_valid`)** |
| 3 | Whole-Family Companion Pre-Registration (Mandatory under Turkish `1774 KBS` for *all* occupants) | ✅ Party Link | ⚠️ Primary Guest | ❌ Primary Only | ❌ | ⚠️ Manual Form | ✅ **Batch Family Vault (Save Spouse/Kids IDs across annual stays)** |
| 4 | Automatic Child-Bracket Age Verification (`0-1.99 Infant`, `2-5.99 Toddler`, `6-11.99 Jr`, `12+ Adult`) | ✅ | ❌ | ❌ | ❌ | ⚠️ Basic | ✅ **Cryptographic DOB Lock against Rate Plan & Free-Child Quota** |
| 5 | Smart ETA Selector (`T-90m`) Triggering KNX Room Pre-Heating (`19.0°C–25.0°C`) | ❌ | ⚠️ Text ETA | ⚠️ Static ETA | ❌ | ❌ | ✅ **Geofence + ETA Slider directly commands KNX HVAC Valve** |
| 6 | Main Security Gate ANPR License Plate Registration & Temporary QR Barrier Pass | ⚠️ Parking Pass | ❌ | ❌ | ❌ | ❌ | ✅ **Real-Time ANPR Plate Whitelist + Encrypted Rotating Gate QR** |
| 7 | Dynamic Pre-Arrival Hardware Requests (Baby Crib, High-Chair, Bed Rail, Hypoallergenic Pillow) | ❌ | ⚠️ Unbound Text | ⚠️ Unbound | ❌ | ⚠️ Basic Note | ✅ **Inventory-Backed Reservation against HSK Linen/Asset Depot** |
| 8 | Pre-Arrival Curated Upsell Engine (Villa Upgrade, Early Check-In, Bolu *Kozhelva & Çikolata* Box) | ⚠️ Basic | ✅ Strong | ⚠️ Basic | ❌ | ⚠️ Static | ✅ **Dynamic Yield Pricing + Automated Kitchen/HSK Work-Order** |
| 9 | Granular `KVKK` Explicit Consent vs `İYS` Commercial Opt-In with Cryptographic Audit Hash | ❌ | ❌ | ❌ | ❌ | ⚠️ Checkbox | ✅ **Separate Medical/Biometric KVKK + Real-Time İYS API Sync** |
| 10 | Digital Registration Card (*Konaklama Belgesi*) Canvas Signature with Biometric Timestamp | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ **Vector Stroke Capture + SHA-256 PDF Seal for Tax/KBS Audit** |
| **B** | **WRISTBAND WALLET & FAMILY GUARDRAILS** | | | | | | |
| 11 | MIFARE DESFire EV3 Wristband Pairing & Real-Time Balance/Folio Ledger | ✅ MagicBand+ | ❌ | ❌ | ❌ | ⚠️ Read-Only | ✅ **Live Bi-Directional Sync with Campus Closed-Loop Ledger** |
| 12 | Per-Child Daily & Stay Spending Limit Sliders (`0 – 5,000 TRY` in `50 TRY` steps) | ❌ All-or-Nothing | ❌ | ❌ | ❌ | ❌ | ✅ **Granular Per-Child Daily / Total Cap enforced at POS & Arcade** |
| 13 | Per-Outlet Category Blocking (`Arcade Allowed`, `Kasaba Market Allowed`, `Spa/Cafe Blocked`) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **MCC-Style Campus Outlet Category Matrix per Family Member** |
| 14 | 1-Tap Instant Wristband Freeze / Unfreeze (Child drops wristband in thermal pool) | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ **Sub-Second Redis Blacklist Push to all POS, Turnstiles & Locks** |
| 15 | Offline Door Lock + Turnstile Entitlement Sync (BLE Mobile Key + NFC Wristband Dual-Mode) | ✅ | ❌ | ✅ BLE Key | ❌ | ❌ | ✅ **Dual BLE Smartphone Key + DESFire EV3 Offline Sector Credential** |
| 16 | Instant Push Notification on Every Child Wristband Tap (`"Emir spent 120 TRY at VR Arcade"`) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Real-Time WebSocket / APNs / FCM Spend Alert with Dispute CTA** |
| **C** | **450-HA CAMPUS WAYFINDING, BUGGY HAIL & CROWD DENSITY** | | | | | | |
| 17 | Interactive 3D/2D Vector Campus Map (Apartment Blocks, Thermal Domes, Lakes, Forest Trails) | ✅ | ❌ | ❌ | ⚠️ Static PDF | ❌ | ✅ **Mapbox GL Custom 3D Campus Tiles with Indoor Floor Switcher** |
| 18 | Accessibility / Stroller-Friendly Route Toggle (Avoids steep Bolu forest stairs/inclines) | ⚠️ Basic | ❌ | ❌ | ❌ | ❌ | ✅ **Slope-Aware Pedestrian Routing (`Stroller/Wheelchair Safe` vs `Scenic`)** |
| 19 | Live Turnstile-Driven Crowd-Density Radar (`Green <50%`, `Amber 50-80%`, `Red >80%`) | ✅ Wait Times | ❌ | ❌ | ❌ | ❌ | ✅ **Real-Time Turnstile Delta Count for Men's/Women's/Mixed Pools & Buffet** |
| 20 | Uber-Style On-Demand Electric Buggy Hail (Pin Pickup, Passenger Count, Luggage/Stroller Toggle) | ⚠️ Minnie Van | ❌ | ❌ | ❌ | ❌ | ✅ **Native Campus Buggy Dispatch Engine with Live GPS Buggy Tracking** |
| 21 | Valet Vehicle Summon (`T-15m` Countdown: `Requested → Driver Dispatched → Ready at Gate`) | ❌ | ⚠️ SMS Only | ❌ | ❌ | ❌ | ✅ **Direct Integration with Valet Key-Hook Rack & Porte-Cochère Screen** |
| **D** | **THERMAL SPA, AİLE BANYOSU & FTR MEDICAL BALNEOTHERAPY** | | | | | | |
| 22 | *Aile Banyosu* (Private Family Thermal Suite) Live Slot Picker with Clean/Fill Readiness Timer | ❌ | ❌ | ❌ | ❌ | ⚠️ Basic Spa | ✅ **Shows Valve Fill + UV/Ozone Sanitization Countdown (`Ready in 14m`)** |
| 23 | Custom Hydro-Temperature Pre-Selection (`36.0°C – 40.0°C`) for Private Thermal Suites | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Commands PLC Mixing Valve 20 Mins Prior to Guest Slot** |
| 24 | Mandatory Contraindication Pre-Check (Hypertension, Pregnancy, Open Wounds, Cardiac Pacemaker) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Clinical Rule Engine Blocks High-Temp/Radon Bookings or Flags MD** |
| 25 | Patient 14-Day *Termal Kür Takvimi* (Prescribed Balneotherapy, Mud Wrap, Hydro-Kinesiotherapy) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Doctor-Prescribed Daily Timeline + Post-Bath 30m Rest Timer** |
| 26 | Balneotherapy Hydration & Orthostatic Hypotension Safety Alerts | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Automated Push 15m Before & Immediately After Thermal Immersion** |
| **E** | **KASABA MARKET GROCERY DELIVERY, BBQ & IN-ROOM DINING** | | | | | | |
| 27 | *Kasaba Market* 2,500+ SKU Supermarket Catalog with 30-Min Apartment Door Delivery | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Live ERP Depot Stock Sync + Picker Barcode App + Buggy Courier** |
| 28 | Variable-Weight Butcher/Deli Ordering (Pre-Auth +15% Tolerance → Exact Digi Scale Settlement) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Supports `kg` / `250g` Slices with Automatic Scale Barcode Adjustment** |
| 29 | Villa Terrace BBQ Party Kit Configurator (Marinated Meats, Charcoal, *Semaver* Tea, Grill Setup) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Bundled BOM Explosion (Butcher + Market + Stewarding Setup Crew)** |
| 30 | In-Room Dining with Family Allergen Profile Auto-Filter (Celiac, Peanut, Dairy, Halal/Kosher) | ✅ Strong | ⚠️ Notes | ⚠️ Notes | ❌ | ⚠️ Basic | ✅ **Hard Ingredient-Level Filter Linked to Kitchen Recipe BOMs** |
| 31 | Live KDS Stage Tracker (`Order Received → Cooking → Plated → On Buggy → Delivered`) | ✅ Mobile Order | ❌ | ❌ | ❌ | ❌ | ✅ **Real-Time KDS Bump-Bar & Courier GPS Telemetry** |
| 32 | 1-Tap *"Clear My Corridor Tray"* Button (Dispatches Runner / Stewarding Crew) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Creates Geo-Tagged Stewarding Micro-Task with 15-Min SLA** |
| **F** | **MINI CLUB CUSTODY & FAMILY COORDINATION** | | | | | | |
| 33 | Mini Club Live Custody Status (`Checked In at 10:14 by Animator Selin` + Secure Pickup PIN) | ⚠️ Cruise Only | ❌ | ❌ | ❌ | ❌ | ✅ **Dual-Tap Parent/Child Wristband Custody Handshake + Rotating PIN** |
| 34 | Activity Photo Feed & Instant Bathroom / Fever / Craving Parent Alert Push | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **1-Tap Staff Alert Templates (`Needs Parent`, `Snack Approved`, `Completed Craft`)** |
| **G** | **DEVREMÜLK (TIMESHARE OWNER) WEALTH, USAGE & GOVERNANCE** | | | | | | |
| 35 | Digital Deed Vault (*Tapu Senedi*, Notarized Contract, Floorplan, RCI/ClubPoints Valuation) | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ **Cryptographically Verifiable Deed Portfolio (`1+1`, `2+1`, `Villa` Weeks)** |
| 36 | 5-Year Rolling 52-Week Period Calendar (Exact Friday-to-Friday / Sunday-to-Sunday mapping) | ❌ | ❌ | ❌ | ✅ | ⚠️ 1-Year | ✅ **Handles Leap-Weeks (Week 53), Season Shifts & Split-Week Windows** |
| 37 | 1-Click Annual Election Wizard (`Occupy`, `Split 3+4`, `Convert to Points`, `Rental Pool`, `RCI`) | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ **Real-Time Cutoff Enforcement & Instant Inventory Re-Allocation** |
| 38 | Interactive Rental Pool (*Kiralama Havuzu*) Net Payout & *Aidat* Offset Simulator | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Live Historical ADR Curve + Commission/Cleaning Deduction Calculator** |
| 39 | Guest Certificate (*Misafir Sertifikası*) Issuance with Family/Friend Pre-Check-In Link | ❌ | ❌ | ❌ | ✅ | ❌ | ✅ **Generates Scoped Guest Invitation Link & Deducts Owner Usage Quota** |
| 40 | Transparent *Aidat* (HOA Dues) + Stay Utility Sub-Metering (`kWh` Elec, `m³` Gas/Hot Water) | ❌ | ❌ | ❌ | ⚠️ Flat Dues | ⚠️ Flat Dues | ✅ **Shows Check-In/Out Meter Values + OCR Photo Proof & Exact Tariff** |
| 41 | Promissory Note (*Nama Yazılı Senet*) Schedule, 3DS Multi-Bank Installment & e-Arşiv Receipt | ❌ | ❌ | ❌ | ⚠️ US ACH/CC | ⚠️ Basic | ✅ **Turkish Bank Virtual POS (`Taksit`), FX Lock & GİB e-Arşiv PDF** |
| 42 | Digital General Assembly (*Kat Malikleri Kurulu*) Live Stream, Proxy Delegation & Encrypted Vote | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Enforces `KMK Art. 31` 5% / 40% Proxy Cap with Auditable Ballot Hash** |
| 43 | Official Secondary Resale Marketplace with Transparent Developer ROFR (*Önalım*) Countdown | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Escrow-Backed Listing Board with 30-Day ROFR Status Tracker** |
| **H** | **SELF-SERVICE KIOSK & IN-ROOM SMART TV (IPTV)** | | | | | | |
| 44 | Self-Service Lobby Kiosk with MRZ/NFC Scanner + Dual-Hopper DESFire EV3 Wristband Encoder | ❌ | ⚠️ Keycard | ⚠️ Keycard | ❌ | ❌ | ✅ **Dispenses Adult & Child Color-Coded Silicone NFC Wristbands in <90s** |
| 45 | In-Room Smart TV Personalized Welcome, Live Crowd Radar, Folio Inspection & Express Check-Out | ⚠️ Basic | ❌ | ✅ | ⚠️ Basic | ❌ | ✅ **QR-Paired Zero-Password TV Session with Privacy Blur for Spend Details** |
| 46 | Smart TV Check-Out Utility Meter Final Reading Preview & 1-Click Saved Card Settlement | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ **Pulls Final Automated `MBus/Modbus` Meter Read onto TV Screen** |

---

## 2. Mode A — Pre-Arrival, Mobile Check-In, Family Companion Onboarding & Gate ANPR Pass

 Mode A activates automatically via deep-link SMS/WhatsApp (`https://app.narven.com.tr/stay/{ulid}`) **72 hours before check-in** (or immediately upon booking for last-minute arrivals) and works seamlessly as an installable **PWA** (zero App Store friction for transient hotel guests) or inside the native **iOS/Android Panoptesh Super-App** (preferred by returning *Devremülk* owners).

### 2.1 Screen `APP-01`: Pre-Arrival Countdown & Smart Arrival Planner

```
+-------------------------------------------------------------------------+
| [Narven Logo]      Bolu: 14°C 🌲 Çam Kokulu Açık Hava     [TR | EN | DE] |
|-------------------------------------------------------------------------|
| MERHABA YİĞİT BEY, TATİLİNİZE:  01 GÜN : 14 SAAT : 22 DAKİKA            |
| Konaklama: B-Blok Daire 304 (2+1 Göl Manzaralı) | 14 Kas - 21 Kas 2026  |
| Statü: [DEVREMÜLK ÖZ MALİK KULLANIMI - HAFTA 46]                        |
|-------------------------------------------------------------------------|
| 1. AKILLI VARIŞ SAATİ & ODA İKLİMLENDİRME (KNX PRE-HEAT)                |
| Tahmini Varış Saatiniz: [ 14:30 v ]  (Check-in: 15:00)                  |
| Oda Karşılama Sıcaklığı: (—●————) 23.0°C  (Aralık: 19.0°C – 25.0°C)     |
| [i] Siz varmadan 90 dk önce dairenizin yerden ısıtması 23°C'ye ayarlanır|
|-------------------------------------------------------------------------|
| 2. ANA KAPI PLAKA TANIMA (ANPR) & OTOPARK KAYDI                         |
| Araç 1 Plaka: [ 34 ABC 123 ] [x] Elektrikli Araç (AC 22kW Şarj Rezerve) |
| [+ İkinci Araç Ekle (Maks. 2 Araç / Daire)]                             |
|-------------------------------------------------------------------------|
| 3. ÜCRETSİZ DAİRE EKİPMAN TALEPLERİ (Stoktan Anında Bloke Edilir)       |
| [x] Bebek Park Yatağı (0-3 Yaş)   [x] Mama Sandalyesi                   |
| [ ] Yatak Koruma Bariyeri         [x] Antialerjik Kaz Tüyü Yastık (2 Ad)|
|-------------------------------------------------------------------------|
| 4. SİZE ÖZEL VARuŞ ÖNCESİ AYRICALIKLAR (1-Tıkla Folyoya Ekle)           |
| +----------------------------------+ +--------------------------------+ |
| | 🍫 Bolu Kozhelva & Fındıklı      | | 🛁 Özel Aile Banyosu (Varış    | |
| |    Çikolata Karşılama Sepeti     | |    Günü 17:00 - 18:30 Seansı)  | |
| |    450 TRY  [+ Odaya Ekle]       | |    1,250 TRY [+ Rezerve Et]    | |
| +----------------------------------+ +--------------------------------+ |
|                                                                         |
|         [ ADIM 2: AİLE KİMLİK KAYDI & HIZLI GİRİŞ KARTI -> ]            |
+-------------------------------------------------------------------------+
```

#### Field-Level Validation Rules & Edge Cases (`APP-01`)
1. **Smart Arrival Planner & KNX Pre-Heat Trigger**:
   - **Fields**: `estimated_arrival_time` (`TIME`, 15-min increments from `08:00` to `23:45`), `target_hvac_temp_c` (`NUMERIC(3,1)`, step `0.5°C`, clamped strictly to `19.0°C .. 25.0°C`).
   - **Automation Rule**: A background job evaluates `MIN(estimated_arrival_time - INTERVAL '90 minutes', actual_geofence_25km_crossing)`. If the room's housekeeping status in `pms_rooms` is `INSPECTED` or `CLEAN`, Panoptesh publishes an MQTT command to `panoptesh/knx/{block}/{unit}/hvac/setpoint` switching the room from `ECO_STANDBY (16.0°C)` to `COMFORT_PREHEAT (target_hvac_temp_c)`.
   - **Edge Case — Early Arrival (`< 15:00`)**: If the user selects an ETA prior to `14:00`, an inline banner warns: *"Standart daire teslim saatimiz 15:00'tir. Daireniz erken hazır olursa cep telefonunuza bildirim gönderilecektir. Bu sürede tesis havuzlarımızı ve sosyal alanlarımızı Dijital Giriş Kartınız ile hemen kullanabilirsiniz."*
2. **Main Gate ANPR License Plate Registration**:
   - **Normalization & Validation**: Input strips whitespace and uppercases characters (`34 abc 123` → `34ABC123`). Validates against Turkish standard format (`^(0[1-9]|[1-7][0-9]|8[01])[A-Z]{1,3}[0-9]{2,4}$`) OR toggles a `Foreign Plate (Yabancı Plaka)` checkbox allowing `^[A-Z0-9-]{4,12}$`.
   - **Quota Enforcement**: Standard `1+1` and `2+1` apartments allow up to **2 active plates** in the ANPR barrier whitelist; `3+1` and `Villas` allow **3 plates**. Additional vehicles are routed to the South Visitor Parking Lot (`Güney Misafir Otoparkı`).
3. **Inventory-Backed Amenity Requests**:
   - Unlike legacy apps that send free-text emails to reception, toggling `Bebek Park Yatağı` executes an atomic soft-hold against `hsk_loanable_asset_stock` for the stay date range. If campus stock is exhausted (`available_qty = 0`), the checkbox renders as `[Waitlist / Yedek Liste]` and alerts Housekeeping Supervisors to pull buffer stock from the secondary depot.

---

### 2.2 Screen `APP-02`: Mobile Check-In, MRZ/NFC Identity Scanner & Gate QR Pass

Under **Turkish Identity Notification Law No. 1774 (*Kimlik Bildirme Kanunu*)**, every single occupant—including infants and accompanying grandparents—must have their identity verified and transmitted to the **Gendarmerie (`Jandarma KBS`)** or **Police (`Polis EGM KBS`)** upon physical entry.

```
+-------------------------------------------------------------------------+
| < Geri        AİLE KİMLİK DOĞRULAMA & KAPI QR KARTI          Adım 2 / 2 |
|-------------------------------------------------------------------------|
| Odadaki Kişi Sayısı: 2 Yetişkin, 2 Çocuk (4/4 Tamamlandı)               |
|                                                                         |
| [✓] 1. Yiğit Hürulaş (34 Yaş - Asıl Malik / Misafir)                    |
|     TCKN: 123******82 | Doğrulama: [NFC ÇİP İMZALI ✓]                   |
| [✓] 2. Zeynep Hürulaş (32 Yaş - Eş)   [Aile Kasasından Aktarıldı ✓]     |
|     TCKN: 456******14 | Doğrulama: [MRZ + NVİ DOĞRULANDI ✓]             |
| [✓] 3. Emir Hürulaş (9 Yaş - Çocuk 1: 6-11.99 Yaş Dilimi)               |
|     TCKN: 789******06 | Doğrulama: [MRZ OKUNDU ✓]                       |
| [!] 4. Defne Hürulaş (4 Yaş - Çocuk 2: 2-5.99 Yaş Ücretsiz Dilim)       |
|     [ 📷 Kimlik / Pasaport Tara (Kamera MRZ veya NFC) ]                 |
|-------------------------------------------------------------------------|
| HUKUKİ ONAYLAR & KONAKLAMA BELGESİ İMZASI                               |
| [x] 1774 Sayılı Kanun ve KVKK Aydınlatma Metni kapsamında kimlik        |
|     bilgilerimin işlenmesini okudum, anladım. (Zorunlu Bilgilendirme)   |
| [x] Termal & Fizik Tedavi sağlık verilerimin (Özel Nitelikli KVKK)      |
|     yalnızca tesis sağlık ekibince işlenmesine açık rıza veriyorum.     |
| [ ] Narven kampanya ve duyuruları için İYS (Ticari İleti) izni veriyorum|
|                                                                         |
| Dijital İmza Alanı (Parmağınızla İmzayalınız):                          |
| +---------------------------------------------------------------------+ |
| |                     ~~~ Yiğit Hürulaş ~~~                           | |
| |                                                        [Temizle]    | |
| +---------------------------------------------------------------------+ |
|                                                                         |
|     [ ✅ CHECK-IN TAMAMLA & KAPI GEÇİŞ QR KARTINI OLUŞTUR ]             |
+-------------------------------------------------------------------------+
```

#### Deep Technical & Legal Mechanics (`APP-02`)
1. **Camera MRZ OCR + NFC (`ISO/IEC 14443`) Chip Verification**:
   - **Step 1 (Optical MRZ)**: On-device WebAssembly/CoreML vision pipeline reads the 3-line TD1 (Turkish ID card) or 2-line TD3 (Passport) Machine Readable Zone in `<400ms`, extracting `document_number`, `date_of_birth`, and `expiry_date` to derive the cryptographic **BAC/PACE access key**.
   - **Step 2 (NFC Read on Native iOS/Android)**: Prompts user to hold their Turkish ID Card (*T.C. Kimlik Kartı*) or e-Passport to the back of the phone, reading `DG1` (biographic data) and `DG2` (high-res facial photo) and verifying the **Passive Authentication (`SOD`)** digital signature issued by the Republic of Turkey (`CSCA`).
   - **Step 3 (Mathematical & Registry Check)**: Executes `fn_tckn_is_valid(tckn)` (10th digit `((odd_sum * 7) - even_sum) % 10`, 11th digit `sum(first_10) % 10`, non-zero first digit) and caches verified companions in the encrypted **Family Identity Vault** (`app_family_companion_vault`) so returning *Devremülk* owners never have to re-scan their children's IDs on subsequent visits.
2. **Automatic Child-Bracket Age Verification & Anti-Leakage Guardrail**:
   - Upon scanning a child's ID, Panoptesh computes exact age as of `check_in_date`:
     $$\text{Age}_{\text{exact}} = \text{floor\_months}(\text{check\_in\_date} - \text{birth\_date}) / 12$$
   - If a booking was made claiming `2 Adults + 1 Infant (0-1.99 Free) + 1 Child (6-11.99 Free)`, and the scanned ID reveals the second child is actually **13.2 years old** (`Adult Rate Bracket`), the app **does not hard-crash check-in**. Instead, it presents a transparent **Rate Delta Resolution Modal**:
     - *"Taranan kimlik bilgisine göre Emir Hürulaş konaklama tarihinde 13 yaşındadır (Yetişkin Dilimi). Günlük 850 TRY yarım pansiyon farkı (Toplam: 3,400 TRY) oda folyonuza yansıtılarak işleminiz tamamlanacaktır."*
3. **Instant Gate QR Pass & Kiosk Fast-Track Token**:
   - Completing `APP-02` generates an Apple Wallet (`.pkpass`) / Google Wallet pass containing an **HMAC-SHA256 rotating QR token** (refreshes every 60 seconds).
   - **Important KBS Compliance Rule**: Scanning the Gate QR or triggering the ANPR camera at the **Main Security Gatehouse (`Nizamiye`)** logs `campus_entry_at` and opens the vehicle barrier, **but does NOT transmit `Jandarma KBS` check-in yet** unless the room is already assigned and ready, OR the guest taps at the Lobby Kiosk / Front Desk to pick up their physical wristbands (guaranteeing zero premature KBS filings for no-shows or gate turn-arounds).

---

## 3. Mode B — In-Stay 450-Ha Campus Super-App (Wristband Wallet, Thermal Live Density, Buggy Hail, Kids Custody, Market & Dining)

Once the vehicle passes the Main Gate or the guest encodes their wristbands at the Lobby Kiosk, the Super-App transitions into **Mode B (Live Campus Companion)**.

### 3.1 Screen `APP-03`: Digital Wristband Family Wallet & Child Spending Guardrails

Every occupant wears a waterproof silicone **MIFARE DESFire EV3** wristband. Parents manage the entire family's closed-loop permissions in real time from `APP-03`:

```
+-------------------------------------------------------------------------+
| B-304 AİLE BİLEKLİK CÜZDANI             Açık Provizyon Limiti: 25,000 ₺ |
| Güncel Folyo Harcaması: 4,820.00 ₺      Kalan Harcama Limiti: 20,180 ₺  |
|-------------------------------------------------------------------------|
| 👨‍💼 YİĞİT HÜRULAŞ (Bileklik #04A1 - Lacivert)            [AKTİF ●]       |
| Yetki: Sınırsız Folyo Yetkisi + Daire Kapısı + Tüm Termal Turnikeler    |
|-------------------------------------------------------------------------|
| 👩‍💼 ZEYNEP HÜRULAŞ (Bileklik #04A2 - Beyaz)              [AKTİF ●]       |
| Yetki: Sınırsız Folyo Yetkisi + Daire Kapısı + Kadınlar & Karma Termal  |
|-------------------------------------------------------------------------|
| 👦 EMİR HÜRULAŞ (9 Yaş | Bileklik #09C4 - Turuncu Çocuk) [AKTİF ●]      |
| [ ❄️ BİLEKLİĞİ ANINDA DONDUR (Havuzda Kaybolduysa Tıklayın) ]            |
| Günlük Harcama Limiti: (————●————) 750 ₺ / Gün (Bugün Harcanan: 320 ₺)  |
| Konaklama Boyu Limit : (——————●——) 3,000 ₺ Toplam                       |
| Harcama Noktası İzinleri (Kategori Bazlı Kısıtlama):                    |
| [x] Oyun Salonu & VR Arcade    [x] Kasaba Market & Dondurma Köşesi      |
| [x] Havuz Vitamin Bar          [ ] Restoran Alakart & Spa Satış (Kapalı)|
|-------------------------------------------------------------------------|
| 👧 DEFNE HÜRULAŞ (4 Yaş | Bileklik #09C5 - Sarı Mini)    [HARCAMA KAPALI]|
| Yetki: Yalnızca Mini Club Gözetim Eşleşmesi & Kimlik Künyesi            |
|-------------------------------------------------------------------------|
| SON HARCAMA HAREKETLERİ (Canlı Bildirim Açık 🔔)                        |
| • 15:42 - Emir H. | Oyun Salonu (VR Simülatör)             -150.00 ₺    |
| • 15:10 - Zeynep H.| Kasaba Market (Meyve & Su)            -285.00 ₺    |
| • 13:20 - Yiğit H. | Gökpınar Alakart Restoran           -1,450.00 ₺    |
+-------------------------------------------------------------------------+
```

#### Wristband Wallet Architecture & Security Guarantees (`APP-03`)
- **Sub-Second Freeze / Unfreeze (`❄️ BİLEKLİĞİ ANINDA DONDUR`)**:
  - Tapping **Freeze** invokes `PATCH /api/v1/wristbands/{wristband_uid}/status` (`FROZEN_BY_PARENT`), which writes immediately to PostgreSQL and broadcasts a high-priority Redis Pub/Sub invalidation event (`wristband:blacklist:{uid}`) to all Simpra/Panoptesh POS terminals, Arcade readers, and Turnstile controllers across the campus in `<250ms`.
  - **Door Lock Safety Rule**: Freezing a child's wristband immediately blocks **all monetary spending** (`POS`, `Arcade`, `Vending`, `Market`), **but preserves `Apartment Door Entry` and `Mini Club Custody Identification`** unless the parent explicitly selects *"Kalıcı Kayıp - Kapı Yetkisini de İptal Et"* (so a child who temporarily misplaced and found their wristband isn't locked out in the corridor in a bathrobe).
- **Outlet Category Guardrails**:
  - Every revenue center in Panoptesh is tagged with a `campus_spend_category` (`ARCADE_GAMES`, `KASABA_MARKET`, `VITAMIN_CAFE`, `FINE_DINING`, `MEDICAL_SPA`, `EQUIPMENT_RENTAL`). When a child taps their wristband at an Arcade reader or POS terminal, the pre-authorization stored procedure checks:
    1. `wristband.status = 'ACTIVE'`
    2. `outlet.campus_spend_category = ANY(wristband.allowed_categories)`
    3. `wristband.spent_today_try + tx_amount <= wristband.daily_limit_try`
    4. `wristband.spent_stay_try + tx_amount <= wristband.stay_limit_try`

---

### 3.2 Screen `APP-04`: Interactive 3D/2D Campus Wayfinder & Live Crowd-Density Radar

Across a 450,000 m² hillside forest campus, guests frequently ask two questions: *"Which thermal pool or restaurant is least crowded right now?"* and *"How do I push a baby stroller from Block G to the Lake Restaurant without hitting stairs?"*

```
+-------------------------------------------------------------------------+
| 🗺️ KAMPÜS HARİTASI & CANLI YOĞUNLUK RADARI          [3B Harita | Liste] |
|-------------------------------------------------------------------------|
| CANLI TESİS DOLULUK DURUMU (Turnike & Sensör Verisi - Şimdi)            |
| 🟢 Erkekler Termal Havuz & Hamam : %38 Sakin   (68 / 180 Kişi)          |
| 🟡 Kadınlar Termal Havuz & Hamam : %64 Orta    (115 / 180 Kişi)         |
| 🟢 Karma Kapalı Yüzme Havuzu     : %42 Sakin   (50 / 120 Kişi)          |
| 🔴 Çamlık Ana Açık Büfe Restoran : %86 Yoğun   (Tahmini Masa: 8 dk)     |
|    └─> 💡 Öneri: 19:45'ten sonra yoğunluk %45 seviyesine düşmektedir.   |
|-------------------------------------------------------------------------|
| [ 🧭 ROTA OLUŞTUR: B-Blok Daire 304  --->  Kadınlar Termal Spa ]        |
| Rota Tercihi: (●) Bebek Arabası / Engelsiz (Merdivensiz Eğim <%5)       |
|               ( ) En Kısa Orman Patikası (48 Basamak İçerir)            |
|               ( ) Elektrikli Buggy Çağır (Tahmini Varış: 3 dk)          |
|-------------------------------------------------------------------------|
| [ İnteraktif Harita Görünümü:                                           |
|   B-Blok ──(Asansör Zemin)──> Çamlı Yürüyüş Yolu ──> Spa Ana Giriş      |
|   Mesafe: 340m | Yürüyüş: 4 dk | Hava: 14°C (Üst Geçit Kapalı Tüp Mevcut)|
+-------------------------------------------------------------------------+
```

#### Crowd-Density Calculation Engine (`APP-04`)
- **Turnstile + Locker Bi-Directional Telemetry**: Every entrance to the Men's Thermal Zone, Women's Thermal Zone, Mixed Pool, and Fitness Center is governed by Gantner/dormakaba NFC turnstiles and smart locker banks.
- **Occupancy Formula**:
  $$\text{ActiveOccupancy}(z, t) = \text{COUNT}(\text{ActiveLockerSessions}_z) + \text{TurnstileEntries}_{z,[t-180\text{m}, t]} - \text{TurnstileExits}_{z,[t-180\text{m}, t]}$$
- **Color Thresholds**:
  - `GREEN (< 50% capacity)`: *"Sakin — İdeal Kullanım Zamanı"*
  - `AMBER (50% – 80% capacity)`: *"Orta Yoğunluk — Şezlong/Kese Sırası Olabilir"*
  - `RED (> 80% capacity)`: *"Yoğun — Alternatif Saat veya Havuz Önerilir"* (Once `>= 98%`, turnstiles enter `One-Out-One-In` safety hold).
- **Covered Skybridge (*Isıtmalı Tüp Geçit*) Routing**: During winter snow/rain (`outside_temp_c < 8°C` or precipitation active), the routing engine automatically prioritizes indoor heated skybridges connecting residential blocks A–D to the Thermal Spa complex so guests can walk in bathrobes without going outdoors.

---

### 3.3 Screen `APP-05`: *Aile Banyosu* (Private Family Thermal Suite) & Medical Spa Booking + Contraindication Pre-Check

*Aile Banyoları* (Private Family Thermal Suites with private marble thermal pools, *kurna* relaxation beds, and forest views) are Narven's highest-margin ancillary revenue stream.

```
+-------------------------------------------------------------------------+
| 🛁 ÖZEL AİLE BANYOSU & TERMAL SPA REZERVASYONU                          |
|-------------------------------------------------------------------------|
| Tarih: [ Bugün, 15 Kas 2026 ]   Kişi Sayısı: [ 2 Yetişkin, 2 Çocuk ]    |
|                                                                         |
| MÜSAİT SÜİTLER & CANLI HAZIRLIK DURUMU (90 Dakikalık Özel Seans)        |
| +---------------------------------------------------------------------+ |
| | SÜİT 04 - "Abant VIP Aile Hamamı" (Jakuzili Termal Havuz + Dinlenme)| |
| | [14:00 Dolu]  [16:00 ⏳ Yıkanıyor/Doluyor]  [18:00 ● MÜSAİT - 1,450₺]| |
| |                                             [20:00 ● MÜSAİT - 1,450₺]| |
| +---------------------------------------------------------------------+ |
|                                                                         |
| TERMAL SU SICAKLIK TERCİHİNİZ (PLC Vana Otomasyonu ile Hazırlanır):     |
| ( ) 36.5°C (Ilık - Çocuklu Aileler İçin Önerilen)                       |
| (●) 38.0°C (İdeal Termal Kas Gevşetici Sıcaklık)                        |
| ( ) 39.5°C (Yüksek Sıcaklık - 15 dk'dan Uzun Kalınmamalıdır)            |
|-------------------------------------------------------------------------|
| ⚕️ ZORUNLU SAĞLIK & KONTRENDİKASYON ÖN KONTROLÜ                         |
| Ailenizde aşağıdaki durumlardan herhangi biri mevcut mu?                |
| [x] Yok, hiçbir sağlık engelimiz bulunmuyor.                            |
| [ ] Kontrolsüz Yüksek Tansiyon / Kalp Yetmezliği / Kalp Pili            |
| [ ] Gebelik (Özellikle 1. ve 3. Trimester)                              |
| [ ] Açık Yara, Aktif Enfeksiyon veya Ateşli Hastalık                    |
|-------------------------------------------------------------------------|
| ⚠️ Tıbbi Güvenlik Notu: 6 yaş altı çocukların 38°C üzeri termal havuzda |
| 10 dakikadan fazla kalmaması önerilir. Süit içi acil çağrı ipi aktiftir.|
|                                                                         |
|      [ 1,450.00 ₺ ODA FOLYOSUNA EKLE & SÜİTİ REZERVE ET ]               |
+-------------------------------------------------------------------------+
```

#### Operational & Safety Automation (`APP-05`)
1. **PLC Thermal Mixing Valve & Sanitization State Machine**:
   - Each *Aile Banyosu* goes through a strict 5-stage lifecycle: `OCCUPIED (90m)` → `DRAINING (8m)` → `HSK_UV_OZONE_SANITIZATION (12m)` → `THERMAL_FILLING_AT_TARGET_TEMP (10m)` → `READY_INSPECTED`.
   - When the guest selects `38.0°C` for the `18:00` slot, at `17:45` (once Housekeeping taps their NFC card inside the suite to confirm sanitization is complete), the BMS PLC opens the 72°C geothermal spring supply valve and 14°C cold spring valve in exact proportion to fill the marble pool to `38.0°C ± 0.3°C`.
2. **Hard Medical Contraindication Guardrail**:
   - If the guest checks `Kontrolsüz Yüksek Tansiyon / Kalp Yetmezliği` or `Gebelik`, the app **blocks `39.5°C` high-temperature selection**, caps thermal pool temperature at `36.5°C`, and offers a **Free 5-Minute Balneotherapy Nurse Consultation** at the Spa Desk prior to entry.
   - If `Açık Yara / Aktif Enfeksiyon` is checked, thermal pool and mud-wrap bookings are blocked per Ministry of Health (*Sağlık Bakanlığı Kaplıcalar Yönetmeliği*) hygiene regulations.

---

### 3.4 Screen `APP-06`: *Kasaba Market* 30-Min Apartment Grocery Delivery, Villa BBQ Kit Configurator & In-Room Dining

Because Narven apartments and villas have full kitchens and dining tables, *Kasaba Market* (on-campus supermarket + butcher + bakery) and In-Room Dining coexist in a unified commerce tab:

```
+-------------------------------------------------------------------------+
| 🛒 KASABA MARKET (30 Dk Teslimat)   |   🍽️ ODA SERVİSİ & VİLLA BARBEKÜ  |
|-------------------------------------------------------------------------|
| Teslimat Adresi: B-Blok Daire 304   | Teslimat: [ Hemen (25-35 dk) v ]  |
| [ Kapıya Bırak (Zili Çalma - Bebek Uyuyor) ]  [x] Poşet İstemiyorum (Bez)|
|-------------------------------------------------------------------------|
| 🔥 VİLLA & TERAS BARBEKÜ PAKETLERİ (Şef Hazırlıklı - Kömür/Semaver Dahil)|
| +---------------------------------------------------------------------+ |
| | 🥩 4 Kişilik Bolu Dağ Barbekü Paketi (Kuzu Pirzola, Köfte, Sucuk,   | |
| |    Közlenmiş Sebze, Odun Ateşi Semaver Çay Kurulumu)     2,400.00 ₺ | |
| |    Kurulum Saati: [ 18:30 v ]                  [ + Sepete Ekle ]    | |
| +---------------------------------------------------------------------+ |
|-------------------------------------------------------------------------|
| ⚖️ KASAP & ŞARKÜTERİ (Tartılı Ürünler - Hassas Terazi Farkı İade Edilir)|
| • Bolu Köy Sucuğu (Kasap Kesim)   [ 500 gr v ]   Tahmini:    380.00 ₺   |
| • Ezine Eski Kaşar Peyniri        [ 250 gr v ]   Tahmini:    165.00 ₺   |
|   [i] Tartılı ürünlerde +%10 provizyon alınır; market terazisindeki     |
|       net gramaj (örn. 488 gr) üzerinden kuruşu kuruşuna ücretlendirilir|
|-------------------------------------------------------------------------|
| 🍽️ AKTİF SİPARİŞ TAKİBİ (#ORD-8841 - Gökpınar Oda Servisi)              |
| [✓ Sipariş Alındı] ──> [✓ Mutfakta Pişiyor] ──> [● Buggy Kuryede (2dk)] |
|                                                                         |
| [ 🧹 Koridordaki Boş Tepsimi / Bulaşıklarımı Alın (1-Tık Steward Çağrı) ]|
+-------------------------------------------------------------------------+
```

#### Variable-Weight Settlement & Corridor Tray Clearance (`APP-06`)
1. **Variable-Weight Butcher/Deli Mathematical Flow**:
   - When a guest orders `0.500 kg` of *Bolu Köy Sucuğu* at `760 TRY/kg` (`380.00 TRY`), Panoptesh places a **folio pre-authorization hold** for `380.00 * 1.15 = 437.00 TRY`.
   - The Market Picker weighs the sliced package on the Bizerba/Digi network scale, printing a **GS1-128 weight-embedded barcode (`28iiiiiiwwwwc`)** for `0.486 kg`.
   - Scanning the barcode into the Picker Handheld App automatically releases the `437.00 TRY` hold and posts the exact fiscal charge (`0.486 * 760 = 369.36 TRY`) to the room folio and GİB e-Arşiv invoice.
2. **Allergen Auto-Filter & 1-Tap *"Clear My Corridor Tray"***:
   - Any allergen saved in `APP-02` (`Gluten/Celiac`, `Tree Nuts`, `Lactose`) highlights non-compliant dishes in red and disables 1-tap add unless explicitly overridden.
   - Tapping **`[ 🧹 Koridordaki Boş Tepsimi Alın ]`** creates a geo-tagged `STEWARD_TRAY_PICKUP` task in the Housekeeping/Runner app for `B-Blok Floor 3, Door 304` with a 15-minute SLA, preventing unsightly trays in apartment corridors.

---

### 3.5 Screen `APP-07`: Uber-Style Electric Buggy Hail & Valet Vehicle Summon

```
+-------------------------------------------------------------------------+
| 🛺 KAMPÜS İÇİ ELEKTRİKLİ BUGGY ÇAĞIR   |   🚗 VALEDEN ARACIMI HAZIRLA    |
|-------------------------------------------------------------------------|
| 📍 Alış Noktası : [ B-Blok Ana Giriş Kapısı (Konumunuzdan Algılandı) ]  |
| 🏁 Varış Noktası: [ Gökpınar Göl Restoranı                           ]  |
| 👥 Yolcu Sayısı : [ 4 Kişi ]   [x] Katlanır Bebek Arabası / Bavul Var   |
|-------------------------------------------------------------------------|
| 🛺 BUGGY #07 (6 Kişilik ClubCar) YOLA ÇIKTI!                            |
| Sürücü: Mehmet Yılmaz  |  Tahmini Varış: 2 Dakika (180 metre uzakta)    |
| [ Haritada Canlı İzle: Ana Meydan ──> A-Blok Kavşağı ──> B-Blok ]       |
|=========================================================================|
| 🚗 VALE ARAÇ ÇAĞIRMA (34 ABC 123 - Siyah Volvo XC60 - Otopark P2-B14)   |
| Aracınız ne zaman Ana Nizamiye / Lobi önünde hazır olsun?               |
| [ Şimdi (Tahmini 12 dk) ]   [ 15 Dakika Sonra ]   [ Saat Seç: 11:30 ]   |
| Canlı Durum: [✓ Talep Alındı] -> [● Vale Sürücüsü Otoparkta] -> [ Hazır ]|
+-------------------------------------------------------------------------+
```

#### Dispatch Optimization Rules (`APP-07`)
- **Buggy Fleet Capacity & Stroller Allocation**: Campus buggies are classified as `4_SEATER_STANDARD`, `6_SEATER_REAR_CARGO` (required when `has_stroller_or_luggage = true`), or `WHEELCHAIR_RAMP_BUGGY`. Selecting `[x] Bebek Arabası / Bavul Var` filters dispatch strictly to `6_SEATER_REAR_CARGO` vehicles.
- **Anti-Spam Cooldown**: Maximum 1 active buggy hail per apartment folio at a time; if a guest fails to board within **4 minutes** of buggy arrival at the pickup pin (`status = 'ARRIVED_WAITING'`), the driver can mark `GUEST_NO_SHOW_RELEASE` to serve the next family in queue.

---

### 3.6 Screen `APP-08`: Mini Club Live Custody Feed & Patient *Kür Takvimi* (Balneotherapy Daily Schedule)

```
+-------------------------------------------------------------------------+
| 🧸 MİNİ CLUB CANLI GÖZETİM (2 Çocuk)  |  ⚕️ TERMAL KÜR TAKVİMİM (FTR)   |
|-------------------------------------------------------------------------|
| 👦 EMİR & 👧 DEFNE — DURUM: [ 🟢 MİNİ CLUB GÜVENLİ ALANDA (10:15'ten beri)]
| Teslim Alan Eğitmen: Selin Kaya (Çocuk Gelişimi Uzmanı)                 |
| 🔑 Çocuk Teslim Alma Güvenlik Kodu (Sadece Sizin Telefonunuzda): [ 8492 ]|
|    [i] Çocuğunuzu sizden başkası teslim alamaz; çıkışta bileklik + PIN  |
|-------------------------------------------------------------------------|
| 📸 BUGÜNKÜ ETKİNLİK AKIŞI & ANLIK BİLDİRİMLER                           |
| • 11:05 - 🎨 "Çam Kozalağı Boyama Atölyesi tamamlandı." [Fotoğrafı Gör] |
| • 10:40 - 🍎 Ara Öğün: Organik Elma & Su verildi (Alerji Kontrolü: OK)  |
| [ 💬 Eğitmene Hızlı Not Gönder: "Saat 12:30'da almaya geleceğiz" ]      |
|=========================================================================|
| ⚕️ DR. AHMET DEMİR REÇETELİ 14 GÜNLÜK TERMAL KÜR TAKVİMİ (Gün 4 / 14)   |
| • 09:30 [✓] Peloid (Termal Çamur) Sargı - Kabin 3 (42°C, 20 dk)         |
| • 10:00 [✓] Radyoaktif Termal Havuz İmmersiyonu (38°C, 15 dk)           |
| • 10:15 [●] ⏳ ZORUNLU DİNLENME & TERLEME FAZI (Kalan: 18 dk 40 sn)      |
|             💧 Lütfen şimdi 2 bardak (400 ml) oda sıcaklığında su içiniz|
| • 14:30 [ ] 수중 Hidro-Kinezyoterapi (Fizyoterapist Eşliğinde - Havuz B)|
+-------------------------------------------------------------------------+
```
*(Continues in Chunk 2: Section 4 Mode C Devremülk Owner Portal, Section 5 Self-Service Kiosk & Smart TV Flows, and 8 Production PostgreSQL Tables.)*


---

## 4. Mode C — Year-Round Timeshare Owner (*Devremülk Üyesi*) Wealth & Usage Portal

Unlike hotel guests whose digital journey ends at check-out, **48,000+ Narven *Devremülk* owners** use the Super-App year-round to manage their fractional real-estate deeds (*Kat Mülkiyeti Tapusu*), plan 5-year rolling calendar elections, rent out unused weeks, audit utility sub-meters, pay *Aidat* / promissory notes (*Senet*), and vote in the annual General Assembly (*Kat Malikleri Kurulu*).

### 4.1 Screen `APP-09`: Deed Vault (*Tapu & Sözleşme Cüzdanı*) & 5-Year Rolling 52-Week Calendar

```
+-------------------------------------------------------------------------+
| 🏛️ DEVREMÜLK TAPU CÜZDANIM & 5 YILLIK DÖNEM TAKVİMİ                     |
|-------------------------------------------------------------------------|
| AKTİF PORTFÖYÜM (2 Adet Kat Mülkiyeti Tapulu Dönem)                     |
| [● TAPU 1: B-Blok Daire 304 (2+1 Göl) | Hafta 46 | Kırmızı Dönem ]      |
| [  TAPU 2: G-Blok Villa 12  (3+1 Orman)| Hafta 28 | Yüksek Yaz Dönemi ] |
|-------------------------------------------------------------------------|
| 📄 TAPU & RESMİ BELGE KASASI (Bolu Tapu Müdürlüğü Kayıtlı)              |
| • Ada / Parsel: 1428 Ada, 12 Parsel | Arsa Payı: 1 / 26,400             |
| • Sözleşme No : NRV-2021-08412 | Yıllık Kulüp Puan Karşılığı: 42,500 P  |
| [ 📥 Resmi Tapu Senedi PDF ]  [ 📐 2+1 Daire Kat Planı ]  [ 🧾 Sözleşme ]|
|-------------------------------------------------------------------------|
| 📅 HAFTA 46 — 5 YILLIK KESİN GİRİŞ / ÇIKIŞ TAKVİMİ (Cuma -> Cuma)       |
| +------+-------------------+-------------------+----------------------+ |
| | Yıl  | Giriş (Cuma 15:00)| Çıkış (Cuma 11:00)| Dönem Seçim Durumu   | |
| +------+-------------------+-------------------+----------------------+ |
| | 2026 | 13 Kasım 2026     | 20 Kasım 2026     | 🟢 ÖZ MALİK KULLANIM | |
| | 2027 | 12 Kasım 2027     | 19 Kasım 2027     | 🟡 SEÇİM BEKLİYOR    | |
| | 2028 | 10 Kasım 2028     | 17 Kasım 2028     | ⚪ Henüz Açılmadı     | |
| | 2029 | 09 Kasım 2029     | 16 Kasım 2029     | ⚪ Henüz Açılmadı     | |
| | 2030 | 08 Kasım 2030     | 15 Kasım 2030     | ⚪ Henüz Açılmadı     | |
| +------+-------------------+-------------------+----------------------+ |
| [ ⚙️ 2027 YILI DÖNEM KULLANIM SEÇİMİNİ YAP (Son Gün: 12 Ağustos 2027) ] |
+-------------------------------------------------------------------------+
```

#### Calendar & Check-In Day Shift Engine (`APP-09`)
- **Check-In Day Turnover Staggering**: To prevent 1,200 apartments from checking in simultaneously on the same day, Narven staggers turnover days by residential block:
  - **Blocks A, B, C**: `FRIDAY -> FRIDAY` (`Check-in 15:00`, `Check-out 11:00`)
  - **Blocks D, E, F**: `SATURDAY -> SATURDAY`
  - **Blocks G & Villas**: `SUNDAY -> SUNDAY`
- **Week 53 (*Artık Hafta*) Handling**: In ISO calendar years containing 53 turnover Fridays/Saturdays/Sundays, `APP-09` explicitly displays how the Maintenance Reserve Week (`Bakım Haftası`) shifts by 7 days so owners never book non-matching flight tickets.

---

### 4.2 Screen `APP-10`: 1-Click Annual Election Wizard & Rental Pool Net Payout Simulator

Before the annual cutoff window (`T-90 days` prior to the deeded week for Rental Pool / Points conversion), the owner chooses one of **5 mutually exclusive usage paths** in `APP-10`:

```
+-------------------------------------------------------------------------+
| 🧭 2027 HAFTA 46 (12-19 KASIM 2027) KULLANIM TERCİH SİHİRBAZI           |
|-------------------------------------------------------------------------|
| Lütfen 2027 yılı dönem hakkınızı nasıl değerlendirmek istediğinizi seçin|
|                                                                         |
| ( ) 1. KENDİM KULLANACAĞIM (7 Gece Tam Hafta: 12 Kas - 19 Kas 2027)     |
| ( ) 2. MİSAFİR GÖNDERECEĞİM (Aile/Arkadaş Adına Misafir Sertifikası)    |
| ( ) 3. HAFTAYI BÖLECEĞİM (Split-Week: 3 Gece Hafta Sonu + 4 Gece H.İçi) |
| ( ) 4. ESNEK KULÜP PUANINA ÇEVİR (42,500 Narven ClubPuan -> Başka Tarih)|
| (●) 5. KİRALAMA HAVUZUNA VER (Narven Otel Havuzunda Kiraya Verilsin)    |
| ( ) 6. ULUSLARARASI DEĞİŞİM (RCI / Interval International'a Yatır)      |
|-------------------------------------------------------------------------|
| 📊 CANLI KİRALAMA HAVUZU (RENTAL POOL) GELİR & AİDAT MAHSUP SİMÜLATÖRÜ  |
| 2+1 Göl Manzaralı Daire - Kasım (Kırmızı Dönem) Geçmiş 3 Yıl Verisi:    |
| • Tahmini Gecelik Satış Fiyatı (ADR) :   7,200 ₺ / Gece                 |
| • Beklenen Doluluk Senaryosu Seçin   : ( 4 Gece ) (● 6 Gece) ( 7 Gece ) |
| ----------------------------------------------------------------------- |
|   Brüt Konaklama Geliri (6 Gece)     :  43,200.00 ₺                     |
|   (-) OTA / Acenta & Pazarlama (%15) :  -6,480.00 ₺                     |
|   (-) Çıkış Derin Temizlik & Tekstil :  -2,220.00 ₺                     |
|   (=) Dağıtılabilir Net Havuz Geliri :  34,500.00 ₺                     |
|   --------------------------------------------------------------------- |
|   ✨ SİZİN NET PAYINIZ (%65 Malik)   :  22,425.00 ₺ (Tahmini)           |
|                                                                         |
| Gelir Aktarım Tercihi:                                                  |
| (●) Önce 2027 Yıllık Aidatımdan Mahsup Et (6,800 ₺), Kalanı IBAN'a Yatır|
|     └─> TR12 0006 2000 **** **** 4491 (Garanti BBVA - Yiğit Hürulaş)    |
| ( ) Tamamını (%5 Ek Bonus ile = 23,546 ₺) Tesis İçi Harcama Cüzdanıma Yükle|
|                                                                         |
|    [ ✍️ 2027 KİRALAMA HAVUZU YETKİ SÖZLEŞMESİNİ ONAYLA & KİLİTLE ]      |
+-------------------------------------------------------------------------+
```

#### Election Cutoff & Anti-Double-Dip Guardrails (`APP-10`)
1. **Atomic Inventory Re-Allocation**:
   - The instant the owner signs option `5. KİRALAMA HAVUZUNA VER`, an atomic database transaction transitions `owner_period_entitlements.election_type` from `OWNER_DEFAULT_HOLD` to `CONSIGNED_TO_RENTAL_POOL`, increments transient hotel sellable inventory (`pms_room_type_availability`) for Nov 12–19, 2027 by `+1`, and locks the owner's right to occupy that week unless the unit remains unsold inside the pool and the owner executes a recall prior to `T-14 days`.
2. **Outstanding *Aidat* Lien Guardrail (`KMK Art. 20`)**:
   - If the owner has an overdue unpaid *Aidat* balance from a prior fiscal year, options `2 (Guest Certificate)`, `4 (ClubPoints)`, and `6 (RCI Deposit)` are locked until the arrears are settled—**except** option `5 (Consign to Rental Pool with Mandatory Aidat Offset)` which is explicitly allowed so cash-constrained owners can pay off their *Aidat* using their week's rental proceeds.

---

### 4.3 Screen `APP-11`: *Aidat*, Stay Utility Sub-Metering (`kWh / m³`) & *Nama Yazılı Senet* Payment Hub

```
+-------------------------------------------------------------------------+
| 💳 AİDAT, SAYAÇ TÜKETİMİ (ELEKTRİK/SU/ISI) & SENET ÖDEME MERKEZİ        |
|-------------------------------------------------------------------------|
| 1. 2026 YILLIK İŞLETME AİDATI (B-Blok 304 - Hafta 46)   [ÖDENDİ ✓]      |
| • Ortak Alan Bakım, Güvenlik, Peyzaj & Havuz Payı : 5,400.00 ₺          |
| • Demirbaş Yenileme Fonu Payı (KMK Ek Bütçe)      : 1,400.00 ₺          |
|   Toplam 2026 Yıllık Sabit Aidat                  : 6,800.00 ₺ [Fatura] |
|-------------------------------------------------------------------------|
| 2. KONAKLAMA DÖNEMİ DAİRE SAYAÇ TÜKETİM DETAYI (14 Kas - 21 Kas 2026)   |
| (Şeffaf Uzaktan MBus Sayaç Okuma — Giriş ve Çıkış Endeks Fotoğraflı)    |
| +-------------+--------------+--------------+---------+---------------+ |
| | Sayaç Türü  | Giriş Endeks | Güncel/Çıkış | Tüketim | Tutar (Birim) | |
| +-------------+--------------+--------------+---------+---------------+ |
| | ⚡ Elektrik  | 14,210.4 kWh | 14,298.9 kWh | 88.5kWh | 424.80 ₺ [📷] | |
| | 🔥 Isı/Kalor.|  3,104.2 kWh |  3,264.2 kWh | 160 kWh | 352.00 ₺ [📷] | |
| | 💧 Soğuk Su  |    412.1 m³  |    415.6 m³  |  3.5 m³ |  98.00 ₺ [📷] | |
| +-------------+--------------+--------------+---------+---------------+ |
|   Güncel Konaklama Sayaç Toplamı                  :   874.80 ₺          |
|-------------------------------------------------------------------------|
| 3. NAMA YAZILI SENET TAKVİMİ (G-Blok Villa 12 - Taksit 18 / 24)         |
| • Senet #18 | Vade: 15.12.2026 | Tutar: 650.00 EUR (Güncel: 24,180.00 ₺)|
|   [x] Otomatik Ödeme Talimatı Aktif (Kayıtlı Kart: **** 4829 Bonus)     |
|                                                                         |
|   [ 💳 SEÇİLİ BORÇLARI 3D SECURE İLE ÖDE (Taksit Seçeneklerini Gör) ]   |
+-------------------------------------------------------------------------+
```

---

### 4.4 Screen `APP-12`: KMK Digital General Assembly (*Kat Malikleri Kurulu*) & Secondary Resale Marketplace

```
+-------------------------------------------------------------------------+
| ⚖️ KMK GENEL KURUL OYLAMA  |  🏠 RESMİ 2. EL DEVREMÜLK PAZARYERİ (ROFR) |
|-------------------------------------------------------------------------|
| 📢 2026 OLAĞAN KAT MALİKLERİ GENEL KURULU (Canlı Yayın & E-Oylama)      |
| Vekalet Durumu: [ Kendim Katılıyorum (2 Oy Hakkı) ]  [Vekalet Ver ->]   |
| [i] KMK Md. 31 Gereği: Bir vekil toplam oyların en fazla %5'ini (veya   |
|     40 bağımsız bölümü) temsil edebilir. Sistem kotayı otomatik denetler|
|                                                                         |
| GÜNDEM MADDESİ #4: "C-Blok Çatı Güneş Enerjisi (GES) Yatırımı Onayı"    |
| (●) KABUL EDİYORUM    ( ) RED EDİYORUM (Şerh Yaz)    ( ) ÇEKİMSER       |
| [ 🔒 E-DEVLET / SMS OTP İLE OYUMU KRİPTOGRAFİK İMZALA VE GÖNDER ]       |
|=========================================================================|
| 🏠 NARVEN GÜVENCELİ 2. EL DEVİR PAZARYERİ (Tapu & Önalım / ROFR Takibi) |
| • İlanım: Yok   [ + Dönemimi Satışa Çıkar (Ekspertiz & Taban Fiyat Gör)]|
| • Aktif Alım Tekliflerim / ROFR Süreci:                                 |
|   B-Blok 304 (Hafta 47 - Bitişik Hafta Fırsatı!) | Fiyat: 485,000 ₺     |
|   Durum: [⏳ YÖNETİM ÖNALIM (ROFR) İNCELEMESİNDE - Kalan: 11 Gün ]       |
+-------------------------------------------------------------------------+
```

---

## 5. Mode D — Self-Service Lobby Kiosk (`KIOSK-01..04`) & In-Room Smart TV (`IPTV-01..05`) Complete Screen Flows + 8 Production PostgreSQL Tables

### 5.1 Self-Service Check-In & Wristband Dispenser Kiosk (`KIOSK-01..04`)

Located in the Narven Main Reception Lobby (`4 Dual-Screen 32" Portrait Touch Kiosks` equipped with **Desko Penta MRZ/NFC Passport/TCKN Scanner**, **3D Structured-Light Face Camera**, **Ingenico PAX EFT-POS**, and a **Dual-Hopper MIFARE DESFire EV3 Silicone Wristband Encoder/Dispenser** for Adult & Child sizes):

| Screen ID | Screen Title & SLA Target | Step-by-Step UX & Hardware Interaction | Edge Cases & Fallback Escalation |
| :--- | :--- | :--- | :--- |
| **`KIOSK-01`** | **Fast-Track QR Scan or Reservation Lookup** (`< 10s`) | 1. Guest scans **Mobile Check-In Gate QR** (`APP-02`) OR taps `TCKN / Pasaport / Rezervasyon No ile Bul`.<br>2. Language auto-switches (`TR`, `EN`, `DE`, `RU`, `AR`) based on booking nationality. | If room is `DIRTY/CLEANING` before 15:00, Kiosk still issues **Active Campus Wristbands** (so family can enter pools/buffet immediately) and enables SMS push when door lock activates! |
| **`KIOSK-02`** | **Companion ID Verification & KBS Compliance Check** (`< 30s`) | 1. Displays pre-verified family members from `APP-02` with green checkmarks.<br>2. Any unverified occupant places their *T.C. Kimlik Kartı* or Passport on the **Desko MRZ/NFC glass**.<br>3. Validates `fn_tckn_is_valid` and checks child age bracket. | If a guest forgot a child's physical ID card, Kiosk offers `[e-Devlet Nüfus Kayıt Barkodu Okut]` or summons the **Kiosk Concierge Host** within 20 seconds via LED tower beacon (`Amber`). |
| **`KIOSK-03`** | **Folio Pre-Authorization / *Aidat* Check & Digital Signature** (`< 25s`) | 1. Prompts for credit card tap/insert on EFT-POS for optional **Open-Loop Wristband Spending Provision** (`e.g., 10,000 TRY`) or confirms zero-balance mode.<br>2. Captures fingertip signature on capacitive glass for *Konaklama Belgesi*. | If *Devremülk* owner has unpaid *Aidat*, Kiosk presents 1-tap settlement with installment options before encoding wristbands. |
| **`KIOSK-04`** | **Automated DESFire EV3 Wristband Encoding & Dispensing** (`< 20s`) | 1. Kiosk encodes cryptographic sector keys (`App 0x01 Salto/Assa Abloy Door`, `App 0x02 Gantner Turnstile/Locker`, `App 0x03 Closed-Loop POS Wallet`).<br>2. Dispenses **Adult Navy/White** wristbands from Hopper A and **Child Orange/Yellow** wristbands from Hopper B, printing each family member's initials on the thermal clasp tag.<br>3. Transmits `Jandarma/Polis KBS` check-in packet immediately upon wristband pickup. | If Hopper A or B reports `< 15 wristbands remaining` or a mechanical jam, Kiosk seamlessly prints a backup RFID Keycard + QR slip and dispatches an instant alert to Front Office IT. |

---

### 5.2 In-Room Smart TV & Villa Tablet UX (`IPTV-01..05`)

Every apartment living room features a **55" Samsung/LG Hospitality Smart TV** running the Panoptesh WebOS/Tizen HTML5 Client:

| Screen ID | Screen Title | Core Functional Capabilities & Privacy Guardrails |
| :--- | :--- | :--- |
| **`IPTV-01`** | **Personalized Forest Welcome & QR Mobile Pairing** | Greets *"Hoş Geldiniz Hürulaş Ailesi — B-Blok Daire 304"*, displays live Bolu forest weather, Wi-Fi auto-connect QR code (`EAP-PEAP / Captive Portal Zero-Typing`), and a 3-minute mandatory **Thermal Safety & Campus Orientation Video**. |
| **`IPTV-02`** | **Live Thermal Pool & Buffet Crowd-Density Dashboard** | Full-screen 10-foot UI showing real-time occupancy bars (`Green/Amber/Red`) for Men's Thermal, Women's Thermal, Mixed Pool, and Main Buffet Restaurant so the family can decide on the sofa when to head down in their bathrobes. |
| **`IPTV-03`** | **Remote-Control *Kasaba Market* & Room Service Ordering** | Browse daily specials, order 19L carboy water (*Damacana Su*), firewood for Villa fireplaces, or fresh *Bolu Gözleme* using the TV remote; requires entering the **4-Digit Parent Wristband PIN** to prevent children from ordering via the TV remote. |
| **`IPTV-04`** | **Live Folio, Child Wristband Spend & Sub-Meter Monitor** | Displays real-time itemized folio charges and live apartment **Electricity (`kWh`), Heating (`kWh`), and Water (`m³`)** consumption gauges so *Devremülk* owners have zero bill shock at check-out. Sensitive line items (`Medical Spa`) are masked until Parent PIN is entered. |
| **`IPTV-05`** | **1-Click Express Check-Out + Automatic Utility Settlement + Valet/Bellboy Summon** | On departure morning: 1) Pulls final automated `MBus` utility meter reading onto the TV screen, 2) Settles folio + utility balance to the saved 3DS card (and emails GİB e-Arşiv PDF), 3)Simultaneously dispatches a **Bellboy + 6-Seater Luggage Buggy** to the apartment door and summons the **Valet Vehicle** to the Main Lobby! |

---

### 5.3 Production PostgreSQL DDL (8 Core Super-App, Kiosk & Owner Portal Tables)

```sql
-- =============================================================================
-- PANOPTESH SUPER-APP, KIOSK & OWNER PORTAL SCHEMA (PostgreSQL 16+)
-- =============================================================================

-- 1. Unified App Sessions & Multi-Persona Context Switcher
CREATE TABLE app_user_sessions (
    session_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    guest_profile_id        UUID NOT NULL,
    owner_account_id        UUID NULL,              -- Populated if user holds a Devremülk deed
    active_stay_id          UUID NULL,              -- Populated during T-72h to Check-Out
    active_persona           VARCHAR(24) NOT NULL DEFAULT 'HOTEL_GUEST'
                            CHECK (active_persona IN ('HOTEL_GUEST', 'DEVREMULK_OWNER', 'THERMAL_PATIENT')),
    channel_type            VARCHAR(20) NOT NULL
                            CHECK (channel_type IN ('IOS_NATIVE', 'ANDROID_NATIVE', 'PWA_MOBILE', 'LOBBY_KIOSK', 'SMART_TV_IPTV')),
    device_fingerprint_hash VARCHAR(128) NOT NULL,
    push_token_fcm_apns     TEXT NULL,
    kvkk_general_ack_at     TIMESTAMPTZ NOT NULL,
    kvkk_medical_consent_at TIMESTAMPTZ NULL,       -- Explicit consent for FTR / Balneotherapy data
    iys_commercial_opt_in   BOOLEAN NOT NULL DEFAULT FALSE,
    last_active_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at              TIMESTAMPTZ NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_app_sessions_guest_stay ON app_user_sessions (tenant_id, guest_profile_id, active_stay_id);

-- 2. Pre-Arrival Smart Planner, ANPR Plate Whitelist & KNX Pre-Heat Triggers
CREATE TABLE app_prearrival_checkins (
    prearrival_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    stay_id                 UUID NOT NULL UNIQUE,
    primary_guest_id        UUID NOT NULL,
    estimated_arrival_at    TIMESTAMPTZ NOT NULL,
    target_hvac_temp_c      NUMERIC(3,1) NOT NULL DEFAULT 22.5
                            CHECK (target_hvac_temp_c BETWEEN 19.0 AND 25.0),
    knx_preheat_triggered_at TIMESTAMPTZ NULL,
    anpr_plate_primary      VARCHAR(16) NULL,
    anpr_plate_secondary    VARCHAR(16) NULL,
    ev_charger_requested    BOOLEAN NOT NULL DEFAULT FALSE,
    requested_amenities_json JSONB NOT NULL DEFAULT '[]'::jsonb, -- Inventory-backed crib, high-chair, pillows
    all_companions_verified BOOLEAN NOT NULL DEFAULT FALSE,
    reg_card_signature_svg  TEXT NULL,
    reg_card_sha256_seal    CHAR(64) NULL,
    gate_qr_secret_seed     VARCHAR(64) NOT NULL,
    gate_entry_logged_at    TIMESTAMPTZ NULL,       -- Main gate ANPR/QR pass timestamp (pre-KBS)
    kbs_transmitted_at      TIMESTAMPTZ NULL,       -- Actual physical occupancy KBS transmission
    status                  VARCHAR(24) NOT NULL DEFAULT 'DRAFT'
                            CHECK (status IN ('DRAFT', 'ID_VERIFIED', 'GATE_CLEARED', 'WRISTBAND_ISSUED', 'CANCELLED')),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_prearrival_anpr_plates ON app_prearrival_checkins (tenant_id, anpr_plate_primary, anpr_plate_secondary)
    WHERE status IN ('ID_VERIFIED', 'GATE_CLEARED', 'WRISTBAND_ISSUED');

-- 3. Family Wristband Wallet & Child Spending Guardrails (MIFARE DESFire EV3)
CREATE TABLE app_family_wristband_controls (
    wristband_control_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    stay_id                 UUID NOT NULL,
    folio_id                UUID NOT NULL,
    holder_guest_id         UUID NOT NULL,
    parent_controller_id    UUID NOT NULL,
    desfire_uid_hex         VARCHAR(32) NOT NULL,
    wristband_color_tier    VARCHAR(24) NOT NULL
                            CHECK (wristband_color_tier IN ('ADULT_NAVY', 'ADULT_WHITE', 'CHILD_ORANGE', 'TODDLER_YELLOW', 'VIP_GOLD')),
    age_bracket_code        VARCHAR(16) NOT NULL
                            CHECK (age_bracket_code IN ('INFANT_0_1', 'TODDLER_2_5', 'JUNIOR_6_11', 'ADULT_12_PLUS')),
    wallet_status           VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                            CHECK (wallet_status IN ('ACTIVE', 'FROZEN_BY_PARENT', 'LOST_PERMANENT_BLOCK', 'CHECKED_OUT')),
    allow_door_unlock       BOOLEAN NOT NULL DEFAULT TRUE,
    allow_pos_charging      BOOLEAN NOT NULL DEFAULT FALSE,
    daily_spend_limit_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (daily_spend_limit_try >= 0),
    stay_spend_limit_try    NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (stay_spend_limit_try >= 0),
    spent_today_try         NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    spent_stay_try          NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    allowed_outlet_cats     VARCHAR(32)[] NOT NULL DEFAULT ARRAY['KASABA_MARKET', 'VITAMIN_CAFE']::VARCHAR(32)[],
    miniclub_pickup_pin_hash VARCHAR(128) NULL,
    frozen_at               TIMESTAMPTZ NULL,
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, desfire_uid_hex, stay_id)
);
CREATE INDEX idx_wristband_active_uid ON app_family_wristband_controls (tenant_id, desfire_uid_hex)
    WHERE wallet_status = 'ACTIVE';

-- 4. Uber-Style Electric Buggy Hail & Dispatch Queue
CREATE TABLE app_buggy_hail_requests (
    hail_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    stay_id                 UUID NOT NULL,
    requester_guest_id      UUID NOT NULL,
    pickup_node_code        VARCHAR(32) NOT NULL,   -- e.g. 'BLK_B_MAIN_DOOR', 'THERMAL_SPA_NORTH'
    pickup_lat              NUMERIC(9,6) NOT NULL,
    pickup_lng              NUMERIC(9,6) NOT NULL,
    dropoff_node_code       VARCHAR(32) NOT NULL,
    passenger_count         SMALLINT NOT NULL CHECK (passenger_count BETWEEN 1 AND 6),
    has_stroller_or_luggage BOOLEAN NOT NULL DEFAULT FALSE,
    requires_wheelchair_ramp BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_buggy_id       UUID NULL,
    assigned_driver_id      UUID NULL,
    hail_status             VARCHAR(24) NOT NULL DEFAULT 'REQUESTED'
                            CHECK (hail_status IN ('REQUESTED', 'DISPATCHED', 'ARRIVED_WAITING', 'IN_TRANSIT', 'COMPLETED', 'GUEST_NO_SHOW', 'CANCELLED')),
    estimated_pickup_at     TIMESTAMPTZ NULL,
    dispatched_at           TIMESTAMPTZ NULL,
    arrived_at              TIMESTAMPTZ NULL,
    completed_at            TIMESTAMPTZ NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_buggy_active_hails ON app_buggy_hail_requests (tenant_id, hail_status, created_at)
    WHERE hail_status IN ('REQUESTED', 'DISPATCHED', 'ARRIVED_WAITING', 'IN_TRANSIT');

-- 5. Valet Vehicle Summon & Porte-Cochère staging
CREATE TABLE app_valet_summon_requests (
    summon_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    stay_id                 UUID NOT NULL,
    valet_ticket_id         UUID NOT NULL,
    license_plate           VARCHAR(16) NOT NULL,
    parking_zone_slot       VARCHAR(24) NOT NULL,   -- e.g. 'P2-B14'
    requested_ready_at      TIMESTAMPTZ NOT NULL,
    pickup_gate_code        VARCHAR(24) NOT NULL DEFAULT 'MAIN_LOBBY_PORTE_COCHERE',
    assigned_valet_staff_id UUID NULL,
    summon_status           VARCHAR(24) NOT NULL DEFAULT 'REQUESTED'
                            CHECK (summon_status IN ('REQUESTED', 'DRIVER_EN_ROUTE', 'STAGED_AT_DOOR', 'HANDED_OVER', 'CANCELLED')),
    staged_at               TIMESTAMPTZ NULL,
    handed_over_at          TIMESTAMPTZ NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Kasaba Market Variable-Weight Grocery & Corridor Tray Pickup Orders
CREATE TABLE app_campus_delivery_orders (
    delivery_order_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    stay_id                 UUID NOT NULL,
    folio_id                UUID NOT NULL,
    order_source_type       VARCHAR(24) NOT NULL
                            CHECK (order_source_type IN ('KASABA_MARKET', 'IN_ROOM_DINING', 'VILLA_BBQ_KIT', 'TRAY_CLEARANCE_ONLY')),
    target_block_unit       VARCHAR(24) NOT NULL,
    leave_at_door_silent    BOOLEAN NOT NULL DEFAULT FALSE,
    preauth_hold_amount_try NUMERIC(12,2) NOT NULL DEFAULT 0.00, -- Includes +15% buffer for variable-weight butcher items
    final_settled_amount_try NUMERIC(12,2) NULL,                 -- Exact scale-weighed amount
    kds_delivery_stage      VARCHAR(24) NOT NULL DEFAULT 'RECEIVED'
                            CHECK (kds_delivery_stage IN ('RECEIVED', 'PICKING_OR_COOKING', 'WEIGHED_PACKED', 'ON_BUGGY_COURIER', 'DELIVERED', 'TRAY_CLEARED')),
    courier_staff_id        UUID NULL,
    delivered_at            TIMESTAMPTZ NULL,
    tray_clearance_req_at   TIMESTAMPTZ NULL,
    tray_cleared_at         TIMESTAMPTZ NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Devremülk Owner Annual Usage Elections & Rental Pool Consignments
CREATE TABLE app_owner_annual_elections (
    election_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    owner_account_id        UUID NOT NULL,
    deed_contract_id        UUID NOT NULL,
    calendar_year           SMALLINT NOT NULL CHECK (calendar_year BETWEEN 2024 AND 2100),
    week_number             SMALLINT NOT NULL CHECK (week_number BETWEEN 1 AND 53),
    period_start_date       DATE NOT NULL,
    period_end_date         DATE NOT NULL,
    election_option         VARCHAR(32) NOT NULL
                            CHECK (election_option IN (
                                'OWNER_OCCUPY_FULL',
                                'GUEST_CERTIFICATE',
                                'SPLIT_WEEK_3_PLUS_4',
                                'CONVERT_CLUB_POINTS',
                                'CONSIGN_RENTAL_POOL',
                                'EXTERNAL_EXCHANGE_RCI'
                            )),
    projected_gross_adr_try NUMERIC(12,2) NULL,
    owner_revenue_share_pct NUMERIC(5,2) NOT NULL DEFAULT 65.00,
    payout_routing_mode     VARCHAR(24) NOT NULL DEFAULT 'OFFSET_AIDAT_FIRST'
                            CHECK (payout_routing_mode IN ('OFFSET_AIDAT_FIRST', 'DIRECT_IBAN', 'CAMPUS_WALLET_BONUS')),
    payout_iban             VARCHAR(34) NULL,
    digital_signature_hash  CHAR(64) NOT NULL,
    elected_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, deed_contract_id, calendar_year, week_number)
);

-- 8. Multi-Channel Push Notification & Safety Alert Delivery Log
CREATE TABLE app_notification_delivery_logs (
    notification_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    recipient_guest_id      UUID NOT NULL,
    stay_id                 UUID NULL,
    notification_category   VARCHAR(32) NOT NULL
                            CHECK (notification_category IN (
                                'CHILD_WRISTBAND_SPEND',
                                'MINICLUB_CUSTODY_ALERT',
                                'THERMAL_HYDRATION_SAFETY',
                                'ROOM_READY_KNX_PREHEAT',
                                'BUGGY_VALET_ARRIVAL',
                                'KMK_ASSEMBLY_VOTE_OTP'
                            )),
    channel_dispatched      VARCHAR(16) NOT NULL CHECK (channel_dispatched IN ('APNS', 'FCM', 'WEB_PUSH', 'WHATSAPP', 'SMS', 'SMART_TV_TOAST')),
    title_tr                VARCHAR(160) NOT NULL,
    body_tr                 TEXT NOT NULL,
    deep_link_uri           VARCHAR(255) NULL,
    delivered_at            TIMESTAMPTZ NULL,
    acknowledged_at         TIMESTAMPTZ NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notif_guest_recent ON app_notification_delivery_logs (tenant_id, recipient_guest_id, created_at DESC);
```

---

## 6. Retrospective Architectural Reasoning & Design Trade-Offs

1. **Why a Hybrid PWA + Native Super-App Instead of Native-Only or Web-Only?**
   - Transient hotel guests staying 2 nights refuse to download a 180 MB App Store binary at the highway gatehouse (`Nizamiye`); for them, an instant zero-install **PWA** launched from a WhatsApp deep-link provides immediate Camera MRZ scanning, ANPR plate registration, Gate QR generation, and Buggy Hailing.
   - Conversely, **48,000+ *Devremülk* owners** return every year for decades: they benefit from the **Native iOS/Android shell** (`CoreNFC` for cryptographic reading of Turkish ID card chips, `Apple/Google Wallet` passes, BLE background door unlock, and rich persistent push notifications for *Aidat* and KMK General Assembly voting). Both targets share 96% of their UI/state codebase.
2. **Why Decouple Main Gate ANPR/QR Entry (`gate_entry_logged_at`) from `Jandarma KBS` Transmission (`kbs_transmitted_at`)?**
   - On a 450-hectare campus, families frequently arrive at 11:00 AM, pass the Main Security Gate via ANPR to eat breakfast or swim, and only take possession of their apartment at 15:00. Separating **Campus Perimeter Access** from **KBS Occupancy Registration** prevents false/premature police notifications if a companion leaves before room check-in, while Kiosk wristband dispensing (`KIOSK-04`) acts as the deterministic physical trigger for `1774 Sayılı Kanun` KBS transmission.
3. **Why Preserve Door Unlock When Freezing a Child's Wristband (`APP-03`)?**
   - In family thermal resorts, children frequently misplace wristbands near pool loungers or exceed their arcade budget. Separating `allow_pos_charging` from `allow_door_unlock` in `app_family_wristband_controls` allows parents to freeze spending in `<250ms` with 1 tap without stranding a wet child outside the apartment door, while still offering a hard `LOST_PERMANENT_BLOCK` mode that revokes both wallet and door sectors when a wristband is confirmed lost.
