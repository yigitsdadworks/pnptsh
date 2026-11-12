# Research 029: International Health Tourism (*USHAŞ / Ministry of Health USS*), SGK *Medula* FTR, Geriatric Long-Stay Rehabilitation & Bolu High-Altitude Professional Sports Team Camp Architecture

**Target Platform**: Panoptesh Enterprise Hospitality, Timeshare (`Devremülk`), Thermal Medical Spa & Multi-Depot ERP (**Ashvin Clinical, Health Tourism & Pro Sports Suite**)  
**Flagship Deployment**: **Narven Termal Kasaba (Bolu, Turkey)** — 450,000 m² Mixed-Use Thermal Resort, Physical Therapy & Rehabilitation (*Fizik Tedavi ve Rehabilitasyon — FTR*) Medical Center, Geriatric Assisted-Living Villas, and High-Altitude (`850m–1,400m`) FIFA-Standard Pro Sports Camp Complex.  
**Regulatory & Technical Scope**:
1. **International Health Tourism (*Uluslararası Sağlık Turizmi Yetki Belgesi*)**: Turkish VAT Exemption (`KDV Kanunu Madde 13/l` — `0% KDV` via GİB Exemption Code `351`), 80% Corporate Tax Deduction (`KVK Madde 10/1-ğ`), `P2-D02` Strict Medical vs. Hospitality Folio Split, and USHAŞ (*Uluslararası Sağlık Hizmetleri A.Ş.*) patient tracking.
2. **Ministry of Health *USS (Ulusal Sağlık Sistemi) / E-Nabız* & SGK *Medula* FTR**: Real-time HL7 FHIR / SKRS XML clinical encounter transmission (`Muayene`, `FTR Seans`, `Epikriz`), SUT (*Sağlık Uygulama Tebliği*) A/B/C/D session group validation, and biometric/OTP session verification.
3. **Private & International Medical Insurance Direct Billing**: Guarantee of Payment (`GOP`) orchestration, pre-authorization (`Provizyon`), and automated claims routing for Allianz, Bupa Acıbadem, AXA, Eureko, and SOS International.
4. **Geriatric Long-Stay Thermal Rehabilitation & Assisted Living**: `Morse Fall Scale` & `Barthel ADL Index` automated barrier-free room assignment, `e-MAR` (*Electronic Medication Administration Record*), pre-balneotherapy vital sign gating, BLE fall-detection/wander-guard geofencing around Bolu forest/lake perimeters, and clinical dietary texture/sodium matrices synced to KDS/POS.
5. **Bolu High-Altitude Pro Sports Team Camp Module**: FIFA grass pitch slot scheduling & agronomy telemetry (`22mm–26mm` cut, soil moisture, floodlights), `4x/day` squad-number mesh-bag express kit laundry (`Squad #1–#99`), club nutritionist macro buffet displays, post-training ice-bath/cryotherapy blocks, and exclusive team-wing RFID/elevator security lockdowns.

---

## 1. Medical Resort, Health Tourism & Sports Camp Competitor Matrix (48 Capabilities)

Existing software forces a hybrid destination like Narven Termal Kasaba to stitch together **five disconnected silos**: a generic clinic CRM (**Pabau**), an aesthetic spa manager (**Zenoti**), a European thermal scheduler (**TAC**), a monolithic Turkish hospital system (**Sisoft / Fonet / Mia-Med HBYS**), and an elite sports team platform (**Teamworks / Smartabase**). None of these natively link to the hotel PMS folio, Turkish GİB e-Invoice (`351 İstisna`), housekeeping laundry hardware, or kitchen KDS terminals.

| # | Capability / Architectural Dimension | Pabau Clinic CRM | Zenoti Medical | TAC Reservation Assistant | Sisoft / Fonet / Mia-Med (Turkish HBYS) | Teamworks / Smartabase (Pro Sports Ops) | **Panoptesh Ashvin Clinical, Health Tourism & Sports Suite** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **A** | **International Health Tourism & Turkish Tax Compliance** | | | | | | |
| 1 | `KDV Md. 13/l` (`0% VAT`) Foreign Patient Eligibility Gate Engine | ❌ None | ❌ None | ❌ None | ⚠️ Manual Flag | ❌ None | ✅ **Hard Document & Residency Gate (`>6m` abroad + Entry Stamp)** |
| 2 | GİB `351 İstisna` e-Fatura / e-Arşiv XML Generation for Clinical Services | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Native UBL-TR 1.2 (`TaxExemptionReasonCode=351`)** |
| 3 | `P2-D02` Strict Dual-Folio Split (`0%` Medical vs `10%/20%` Hotel/F&B) | ❌ No Hotel PMS | ❌ No Hotel PMS | ⚠️ Basic Split | ❌ No Hotel PMS | ❌ None | ✅ **Automated Sub-Folio Routing (`CLINICAL_0_VAT` vs `ACCOM_10_VAT`)** |
| 4 | `KVK Md. 10/1-ğ` (`80%` Corporate Tax Deduction) Ledger Segregation | ❌ None | ❌ None | ❌ None | ⚠️ Partial GL | ❌ None | ✅ **Dedicated `601.80` Health Tourism Export Revenue Sub-Ledger** |
| 5 | Passport MRZ OCR + Border Police Entry Date Verification | ⚠️ Basic OCR | ❌ None | ❌ None | ⚠️ KBS Manual | ❌ None | ✅ **MRZ Scan + Entry Stamp Verification + KBS Sync** |
| 6 | *Uluslararası Sağlık Turizmi Yetki Belgesi* License Validity Watchdog | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Hard Block on `0% KDV` if Facility/Physician License Expired** |
| 7 | Multi-Currency Medical Package Bundling (`EUR/USD/GBP/SAR` + TCMB FX Lock) | ⚠️ Basic FX | ⚠️ Basic FX | ✅ Strong | ❌ TRY-Centric | ❌ None | ✅ **Contract FX Lock + Hedged Medical vs Hospitality Split** |
| 8 | Airport VIP Transfer + Multilingual Interpreter (*Tercüman*) Dispatch | ⚠️ Add-on | ❌ None | ❌ None | ⚠️ External Module | ⚠️ Travel Only | ✅ **Native Flight-Tracked Transfer + Language-Matched Escort** |
| **B** | **Ministry of Health *USS / E-Nabız* & SGK *Medula* FTR** | | | | | | |
| 9 | Ministry of Health *USS / E-Nabız* HL7 FHIR / SKRS XML Outbox | ❌ UK/EU Only | ❌ US/Global | ❌ DACH Only | ✅ Native | ❌ None | ✅ **Idempotent Outbox for `101 Muayene`, `FTR`, `Epikriz`, `268 Yabancı Hasta`** |
| 10 | SKRS (*Sağlık Kodlama Referans Sunucusu*) Live Code-Set Sync | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Automated Nightly SKRS3 & ICD-10-TR Delta Sync** |
| 11 | SGK *Medula* V3 Web Service Integration (`Takip No` & `E-Rapor`) | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Native SOAP/XML Medula FTR `A, B, C, D Grubu` Engine** |
| 12 | SUT FTR Daily/Annual Session Quota Enforcement (`30/60 Seans` Rules) | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Real-Time Quota Counter + Physician Co-Sign Gate** |
| 13 | SGK Biometric / SMS OTP Patient Session Attendance Verification | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Tablet SMS OTP / Turnstile Biometric Proof-of-Presence** |
| 14 | Hydrotherapy / Balneotherapy Peloid (Mud) & Radon/Sulfur Pool Rx | ❌ None | ❌ None | ✅ Native | ❌ Weak Spa Logic | ❌ None | ✅ **Combined SUT FTR + Thermal Balneotherapy Prescription Matrix** |
| **C** | **Private & International Insurance Direct Billing (`GOP`)** | | | | | | |
| 15 | Domestic Private Insurance Portal Sync (Allianz, Bupa Acıbadem, AXA) | ❌ None | ❌ None | ❌ None | ✅ Native | ❌ None | ✅ **Real-Time Provizyon API + Co-Pay (`Katılım Payı`) Split** |
| 16 | International Assistance `GOP` (SOS Int'l, Cigna, Allianz Care, ADAC) | ⚠️ Manual | ❌ None | ⚠️ Manual | ⚠️ Manual | ❌ None | ✅ **Structured GOP Pipeline (Cap Tracking, Exclusion Matrix, EDI)** |
| 17 | Automated Medical Necessity Dossier Packager (ICD-10 + Rehab Notes) | ⚠️ Basic PDF | ❌ None | ❌ None | ✅ Hospital Form | ❌ None | ✅ **One-Click Signed PDF + DICOM/FHIR Claim Bundle Generator** |
| 18 | Real-Time GOP Ceiling Alert & Auto-Overflow to Guest Personal Folio | ❌ None | ❌ None | ❌ None | ❌ No Hotel Folio | ❌ None | ✅ **Instant Split at Exact Monetary/Day Cap to Guest Credit Card** |
| **D** | **Geriatric Thermal Rehab & Long-Stay Assisted Living** | | | | | | |
| 19 | `Morse Fall Scale` & `Barthel ADL Index` Clinical Scoring Engine | ⚠️ Custom Form | ❌ None | ❌ None | ✅ Nursing Module | ❌ None | ✅ **Native Scoring + Dynamic Room & Turnstile Policy Trigger** |
| 20 | Barrier-Free Room Assignment Filter (Ground Floor, Grab-Bars, Roll-In) | ❌ No PMS | ❌ No PMS | ❌ Room Agnostic | ❌ Hospital Beds | ❌ None | ✅ **Hard PMS Room Allocator Constraint Based on Morse/Barthel Score** |
| 21 | Electronic Medication Administration Record (`e-MAR`) with Barcode Scan | ⚠️ Basic Rx | ❌ None | ❌ None | ✅ Inpatient Only | ❌ None | ✅ **Resort-Wide Mobile `e-MAR` (In-Villa, Dining Room, Clinic)** |
| 22 | Pre-Thermal Bath Vital-Signs Gate (`BP < 160/100`, `SpO2 > 92%`) | ❌ None | ❌ None | ⚠️ Manual Note | ❌ None | ❌ None | ✅ **BLE Vitals Cuff Sync -> Automatic Thermal Turnstile Lock/Unlock** |
| 23 | Waterproof BLE Wristband SOS Fall Detection & Floor/Zone Triangulation | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Accelerometer Drop Alert + Bolu Forest/Lake Geofence Breach** |
| 24 | Wander-Guard Perimeter Geofencing (Dementia / Cognitive Impairment) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **BLE Gate Beacons at Resort Exits & Lake Trails -> Security Dispatch** |
| 25 | Caregiver / Companion (*Refakatçi*) Shift Handover & Bed/Meal Entitlement | ❌ None | ❌ None | ❌ None | ⚠️ Basic Flag | ❌ None | ✅ **Dedicated Companion Roster + Free/Discounted KDS Meal Entitlement** |
| 26 | Clinical Dietary Texture & Sodium Matrix (`Low-Na`, `Diabetic`, `Pureed`) | ❌ None | ❌ None | ❌ None | ⚠️ Hospital Tray | ❌ None | ✅ **Direct Sync to Restaurant POS, IRD & Main Buffet Smart Labels** |
| 27 | Post-Op Orthopedic/Neurological Rehab Milestone & Goniometry Tracking | ⚠️ Basic | ❌ None | ⚠️ Basic | ⚠️ Text Notes | ✅ Athlete Only | ✅ **Structured ROM (Range of Motion) + 6-Minute Walk Test Graphs** |
| **E** | **Bolu High-Altitude Pro Sports Team Pre-Season Camp Ops** | | | | | | |
| 28 | FIFA Standard Natural Grass Pitch Slot Scheduler (Double Sessions/Day) | ❌ None | ❌ None | ❌ None | ❌ None | ✅ Calendar Only | ✅ **Conflict-Free Multi-Pitch Scheduler + Weather/Recovery Buffer** |
| 29 | Turf Agronomy Telemetry Log (Mowing `22–26mm`, Moisture, Hardness) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Greenkeeper IoT/Manual Log (Clegg Hammer, Cut Height, Pre-Wet)** |
| 30 | Pitch Floodlight LUX Metering & Utility Cost Allocation to Club Folio | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Smart Meter kWh Capture per Evening Session -> Club Master Folio** |
| 31 | `4x/Day` Express Kit Laundry by Player Squad Number (`#1–#99` Mesh Bags) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **UHF-RFID / Barcode Mesh Bag Scan + 2-Hour SLA Countdown** |
| 32 | Missing Kit Piece / GPS Vest Alert (`Catapult / STATSports` Pouch Check) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Itemized Piece Verification (Jersey, Shorts, 2x Socks, Base, Vest)** |
| 33 | Club Nutritionist Custom Macro Buffet & Allergen/Ban Enforcement | ❌ None | ❌ None | ❌ None | ❌ None | ⚠️ App Only | ✅ **Dynamic E-Ink Buffet Macro Tags + Strict POS Sugar/Alcohol/Fried Block** |
| 34 | Post-Training Recovery Block (Ice-Bath `8°C–10°C`, Cryo, Hyperbaric) | ❌ None | ⚠️ Individual | ⚠️ Individual | ❌ None | ⚠️ Schedule Only | ✅ **28-Player Simultaneous Wave Scheduler + Chiller Temp Telemetry** |
| 35 | Exclusive Team Wing RFID Elevator & Corridor Lockdown (Anti-Scout/Media) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Salto/Assa Abloy Zone Lockdown + Drone/Press Security Protocol** |
| 36 | Tactical Video Analysis Room (`HDMI/SDI Matrix`, Flipcharts, Espresso) | ❌ None | ❌ None | ❌ None | ❌ None | ❌ None | ✅ **Dedicated BEO Template with Pre-Set AV & Nutrition Stations** |
| 37 | Friendly Match (*Hazırlık Maçı*) Broadcast, Referee & Ambulance Ops | ❌ None | ❌ None | ❌ None | ❌ None | ⚠️ Schedule Only | ✅ **Matchday Checklist: TFF Referee Room, Paramedic Rig, Scout Passes** |
| 38 | High-Altitude Acclimatization Biometrics (`HRV`, `SpO2`, `CK`, `Urea`) | ❌ None | ❌ None | ❌ None | ⚠️ Lab Only | ✅ Native | ✅ **Morning Wellness + Capillary Blood Lab Sync at `850m–1,400m`** |

---

## 2. International Health Tourism (*Uluslararası Sağlık Turizmi*), Tax Exemptions & Ministry of Health *USS / E-Nabız* Sync

Turkey actively incentivizes accredited medical facilities and thermal rehabilitation centers holding an **International Health Tourism Authorization Certificate (*Uluslararası Sağlık Turizmi Yetki Belgesi*)** through two powerful fiscal mechanisms:
1. **Value Added Tax Exemption (`3065 sayılı KDV Kanunu Madde 13/l`)**: **0% VAT** (*Tam İstisna* — full exemption with input VAT refund right) on preventive, diagnostic, curative, and rehabilitative clinical health services provided exclusively to non-resident foreign nationals inside Ministry of Health-authorized facilities.
2. **Corporate Income Tax Deduction (`5520 sayılı Kurumlar Vergisi Kanunu Madde 10/1-ğ`)**: **80% deduction** on net corporate earnings derived from medical services rendered to non-resident patients in Turkey (subject to repatriation/FX rules and separate accounting).

However, the Turkish Revenue Administration (*Gelir İdaresi Başkanlığı — GİB*) and Tax Inspection Board (*Vergi Denetim Kurulu*) enforce **strict statutory boundaries**: accommodation, food & beverage, airport transfers, and recreational spa usages are **explicitly excluded** from `KDV Md. 13/l` and `KVK Md. 10/1-ğ` even when sold as an all-inclusive health tourism package.

### 2.1 `KDV Kanunu Madde 13/l` (`0% VAT` / GİB Code `351`) & `P2-D02` Compliance Engine

Before the Panoptesh Folio Engine permits any charge line item to be billed at **`0% KDV` under GİB Exemption Code `351` (*İstisna Olmayan Diğer / Yabancılara Verilen Sağlık Hizmetleri*)**, the **Health Tourism Compliance Gate** executes a deterministic **4-Point Verification Pipeline**:

```mermaid
flowchart TD
    A[Foreign Patient Check-In / Rehab Intake] --> B{Gate 1: Nationality & Non-Residency}
    B -->|Turkish Citizen OR >6 Months in TR in last 12m| Z[REJECT 0% VAT -> Apply Standard 10% KDV]
    B -->|Foreign Passport & Non-Resident Verified| C{Gate 2: Border Entry Verification}
    C -->|Missing Entry Stamp / Invalid Visa-Free Window| Z
    C -->|Valid Police Entry Stamp / E-Visa / KBS Match| D{Gate 3: Facility & Physician License}
    D -->|USHAŞ / MoH Yetki Belgesi Expired or Suspended| Z
    D -->|Active Yetki Belgesi # Verified| E{Gate 4: Service Revenue Category}
    E -->|Accommodation / F&B / Transfer / Recreational Spa| F[Route to Sub-Folio B: 10% / 20% KDV]
    E -->|Physician Exam / SUT FTR / Medical Balneotherapy| G[Route to Sub-Folio A: 0% KDV - GİB Code 351]
    G --> H[Transmit Encounter 268 to MoH USS / E-Nabız]
    H --> I[Post Revenue to GL 601.80 for KVK Md. 10/1-ğ 80% Deduction]
```

#### The 4 Mandatory Statutory Gates (`P2-D02` Invariant)
1. **Gate 1 — Foreign Nationality & Non-Resident Status (`Yabancı Uyruklu ve Türkiye'de Yerleşik Olmama`)**:
   - The patient must hold a non-Turkish passport (`passport_country_iso3 != 'TUR'`). Dual citizens holding a Turkish Republic ID (`TCKN`) or Blue Card (*Mavi Kart*) holders residing in Turkey are ineligible.
   - Per the Income Tax Law (*Gelir Vergisi Kanunu Madde 4*), any individual who stays in Turkey continuously for **more than 6 months (`183 days`) within a calendar year** is deemed resident in Turkey (*Türkiye'de yerleşmiş sayılır*) unless present solely for temporary medical treatment or detention. Panoptesh calculates cumulative stay days from passport entry/exit stamps and blocks `0% KDV` if non-medical residency exceeds 183 days.
2. **Gate 2 — Passport Border Entry Verification (`Pasaport Giriş Kaşesi / Emniyet KBS Kaydı`)**:
   - A high-resolution scan of the passport biographical page **and** the Turkish Directorate General of Migration Management (*Göç İdaresi / Emniyet*) **border entry stamp (`Giriş Kaşesi`)** (or bilateral National ID entry slip `*Giriş-Çıkış Formu*` for eligible countries like Germany/Georgia) must be attached to `med_health_tourism_dossiers` with a SHA-256 document hash.
   - The system cross-checks `entry_date <= treatment_start_date` and ensures the entry timestamp matches the automated Police Identity Notification System (*KBS — Kimlik Bildirim Sistemi*) transmission.
3. **Gate 3 — Active Ministry of Health *Uluslararası Sağlık Turizmi Yetki Belgesi* Check**:
   - The operating entity (e.g., *Narven Fizik Tedavi ve Rehabilitasyon Merkezi*) must hold an active `Yetki Belgesi` license number (`USHAS-YB-XXXX`) stored in the tenant configuration table. If `license_expiry_date < CURRENT_DATE` or `license_status != 'ACTIVE'`, the folio engine hard-blocks GİB Code `351` across all terminals.
4. **Gate 4 — Mandatory Invoice Separation (`P2-D02`: Clinical `0% VAT` vs. Hospitality `10%/20% VAT`)**:
   - When a foreign patient purchases a **14-Night All-Inclusive Post-Stroke Thermal Rehabilitation Package (`€4,200 EUR`)**, Panoptesh **never** issues a single lump-sum `0% KDV` invoice.
   - Instead, the package engine decomposes the contract at booking into two strictly isolated sub-folios:
     - **Sub-Folio A (`CLINICAL_REHAB_351` — `0% KDV` / GİB Code `351`)**: Physical Medicine & Rehabilitation (*FTR*) specialist consultations, electrotherapy, robotic gait training, kinesiotherapy, physician-prescribed medical peloid/balneotherapy sessions, diagnostic lab/imaging, and inpatient nursing care. Recorded in General Ledger account **`601.80.001 — Uluslararası Sağlık Turizmi Klinik Hizmet İhracatı`** (eligible for **80% Corporate Tax Deduction** under `KVK Md. 10/1-ğ`).
     - **Sub-Folio B (`HOSPITALITY_STD` — `10%` or `20% KDV`)**: Thermal resort accommodation (`10% KDV` + `2% Konaklama Vergisi`), three daily clinical diet meals (`10% KDV`), companion (*Refakatçi*) room/board (`10% KDV`), and Istanbul/Ankara airport VIP transfer (`20% KDV`). Recorded in standard hospitality domestic revenue accounts (`600.01.*`), **excluded** from `KVK Md. 10/1-ğ`.

---

### 2.2 Ministry of Health *USS (Ulusal Sağlık Sistemi) / E-Nabız* HL7 FHIR & SKRS XML Transmission

Every licensed health facility in Turkey is legally mandated to transmit clinical encounter data to the Ministry of Health **USS (*Ulusal Sağlık Sistemi*) / *E-Nabız*** central repository using **SKRS (*Sağlık Kodlama Referans Sunucusu*)** code sets. For foreign health tourists, failure to register the patient in USS invalidates both USHAŞ compliance and tax audit defensibility for `KDV Md. 13/l` and `KVK Md. 10/1-ğ`.

Panoptesh implements an **Idempotent Clinical Outbox (`med_uss_enabiz_outbox`)** supporting the mandatory USS data packages (*Veri Paketleri*):
- **Package `101` — Hasta Kayıt & Muayene Veri Paketi**: Transmits patient demographics (using `Pasaport No` or temporary `99-prefix Yabancı Kimlik No`), attending physician `ÇKYS / Doktor Tescil No`, clinic SKRS code (`118 — Fiziksel Tıp ve Rehabilitasyon`), primary/secondary **ICD-10** diagnoses (e.g., `M51.1 — Lumbar and other intervertebral disc disorders with radiculopathy`, `I69.3 — Sequelae of cerebral infarction`), and vital signs.
- **Package `268` — Uluslararası Sağlık Turizmi Veri Paketi**: Mandatory specialized payload linking the foreign patient's passport country (`SKRS Ülke Kodu`), arrival channel (`Aracı Kurum / Doğrudan Başvuru`), interpreter language, and treatment category (`Rehabilitasyon / Termal Tedavi`).
- **Package `203 / FTR` — Fizik Tedavi ve Rehabilitasyon İşlem Paketi**: Logs every executed SUT procedure code (e.g., `P915030`, `P915031`, `P915032`, `P915033`), modality list (TENS, ultrasound, hot pack, therapeutic exercise, hydrotherapy), session start/end timestamps, and physiotherapist ID.
- **Package `105` — Epikriz (Discharge Summary) Veri Paketi**: Generates a multilingual (Turkish + English/German/Russian/Arabic) clinical discharge summary upon check-out, transmitting functional gain metrics (`Admission Barthel Index` vs. `Discharge Barthel Index`) to USS and obtains a permanent **`SysTakipNo`** stored on the invoice audit trail.

---

### 2.3 SGK *Medula* FTR Session Groups (`A, B, C, D Grubu`) & Private Insurance Direct Billing (`Provizyon & GOP`)

#### 1. SGK *Medula* V3 FTR Integration (Domestic Social Security Patients)
For Turkish citizens covered by the Social Security Institution (*Sosyal Güvenlik Kurumu — SGK*), physical therapy reimbursement under the Health Implementation Communiqué (**SUT — *Sağlık Uygulama Tebliği***) is governed by strict session groups and medical board report (*E-Rapor*) rules:

| SUT FTR Group | SUT Code | Clinical Pathology Scope (Examples) | Required Report & Physician Rule | Daily / Annual Session Quota |
| :--- | :--- | :--- | :--- | :--- |
| **A Grubu** | `P915033` | Hemiplegia (Stroke), Paraplegia, Tetraplegia, Cerebral Palsy, Traumatic Brain Injury, Parkinson's, Multiple Sclerosis | 3-Physician Health Board E-Rapor (*Sağlık Kurulu Raporu* incl. FTR Specialist); >= 60 min/day direct one-on-one neuro-rehab | Max 1 session/day; up to **30 sessions** per report (extendable to 60+ for acute neurological recovery) |
| **B Grubu** | `P915032` | Post-Op Total Knee/Hip Arthroplasty, Rotator Cuff Repair, ACL Reconstruction, Ankylosing Spondylitis, Rheumatoid Arthritis | Single FTR Specialist E-Rapor (up to 30 sessions); >= 60 min/day combined modalities + active exercise | Max 1 session/day; max **30 sessions/year** per anatomical region |
| **C Grubu** | `P915031` | Cervical/Lumbar Disc Herniation (Radiculopathy), Frozen Shoulder, Severe Osteoarthritis (Kellgren-Lawrence III-IV) | FTR Specialist E-Rapor; >= 30–45 min/day electrotherapy + superficial/deep heat + therapeutic exercise | Max 1 session/day; max **30 sessions/year** per region (max 2 regions/year = 60 total) |
| **D Grubu** | `P915030` | Localized Myofascial Pain, Tendinitis, Epicondylitis, Mild Mechanical Low Back Pain | Outpatient FTR Prescription | Max 1 session/day; max **15–20 sessions/year** |

**Panoptesh Medula Enforcement Mechanics**:
- **Pre-Check**: Queries Medula Web Services (`HastaKabul`, `RaporBilgisiKaydet`, `HizmetKaydet`) using the patient's `TCKN` to verify active health coverage (`Müstehaklık`), retrieve existing `E-Rapor` numbers, and inspect remaining annual session quotas across other hospitals in Turkey.
- **60-Minute Modality Timer & Physiotherapist Concurrency Lock**: Medula prohibits billing `A Grubu` or `B Grubu` sessions if the assigned physiotherapist exceeds the statutory concurrent patient ceiling or if the treatment duration is under 60 minutes. Panoptesh locks the therapist's slot and stamps exact check-in/check-out via **biometric palm/fingerprint vein reader or SGK SMS OTP verification**.

#### 2. Private & International Insurance Direct Billing (`Provizyon & GOP — Guarantee of Payment`)
Narven contracts with both **Turkish Private Health Insurers** (*Özel Sağlık Sigortası / Tamamlayıcı Sağlık Sigortası — TSS*: Allianz Türkiye, Bupa Acıbadem, AXA Sigorta, Türkiye Sigorta, Anadolu Sigorta) and **International Assistance / Expat Insurers** (SOS International, Allianz Partners, Cigna Global, ADAC, Bupa Global).
- **Automated Provizyon & GOP Workflow (`med_insurance_gop_claims`)**:
  1. **Pre-Authorization Request**: Transmits policy number, ICD-10 codes, physician treatment plan, and requested session count/duration via insurer API (or structured EDI/portal).
  2. **GOP Cap & Exclusion Matrix**: Stores the approved `gop_reference_number`, monetary cap (`approved_amount_cap`), covered session count (`approved_sessions`), covered room category ceiling (`max_room_rate_per_diem`), co-payment percentage (`patient_copay_pct`, e.g., `20%`), and explicit exclusions (e.g., minibar, companion meals, cosmetic spa treatments).
  3. **Real-Time Folio Split & Cap Watchdog**: As daily FTR sessions and room nights post, Panoptesh routes the insurer's share (`80%`) to the **Corporate Insurance AR Master Folio** and the co-pay (`20%`) + excluded items to the **Guest Personal Folio**. The moment cumulative insurer charges reach `100%` of `approved_amount_cap` or `effective_end_date`, the folio engine automatically overflows subsequent charges to the guest folio and triggers a **GOP Extension Request (`Ek Provizyon`)** alert to the Medical Billing Desk.

---

## 3. Geriatric Thermal Rehabilitation, Long-Stay Assisted Living & Post-Op Recovery Protocol

Bolu's pine forest microclimate and Narven's bicarbonate-calcium-sulfate thermal waters make it a premier destination for **14-to-90-day geriatric rehabilitation, post-orthopedic surgery recovery (total hip/knee replacement), and neurological convalescence**. Managing elderly guests safely inside a sprawling 450,000 m² resort requires hospital-grade clinical safeguards seamlessly embedded into hotel operations.

### 3.1 Fall-Risk & Mobility Assessment (`Morse Fall Scale` & `Barthel ADL Index`) -> Hard PMS Room Assignment Filter

Upon pre-arrival tele-triage or clinical intake, the nursing team completes two standardized geriatric instruments in `med_geriatric_fall_assessments`:
1. **Morse Fall Scale (`0–125 points`)**: Evaluates 6 risk factors:
   - History of falling within 3 months (`0` or `25` pts)
   - Secondary medical diagnosis (`0` or `15` pts)
   - Ambulatory aid (`0` = none/bedrest/nurse assist, `15` = crutches/cane/walker, `30` = clutches furniture)
   - Intravenous therapy / heparin lock (`0` or `20` pts)
   - Gait / transferring (`0` = normal, `10` = weak, `20` = impaired/stooped)
   - Mental status (`0` = oriented to own ability, `15` = overestimates/forgets limitations)
   - **Risk Stratification**: Low Risk (`0–24`), Moderate Risk (`25–44`), **High Fall Risk (`>= 45`)**.
2. **Barthel Index of Activities of Daily Living (`ADL: 0–100 points`)**: Evaluates 10 functional domains (Feeding, Bathing, Grooming, Dressing, Bowels, Bladder, Toilet Use, Transfers Bed-to-Chair, Mobility on Level Surfaces, Stairs).
   - **Dependency Tiers**: Independent (`80–100`), Minimally Dependent (`60–79`), Moderately Dependent (`40–59`), **Severely/Totally Dependent (`0–39`)**.

#### Deterministic PMS Room Assignment Enforcement
When `morse_total_score >= 45` OR `barthel_total_score <= 60`, Panoptesh injects a **Hard Room Allocation Constraint** into the PMS Room Assigner:
- **Blocked Inventory**: Automatically hides all duplex villas, upper-floor apartments lacking stretcher-capable elevators, rooms with step-over bathtubs, and hillside blocks with steep outdoor gradients.
- **Permitted Inventory (`ADA / Barrier-Free Geriatric Spec`)**: Restricts room assignment strictly to units tagged with:
  - `floor_level = 0` (Ground Floor) OR `distance_to_elevator_meters <= 25`,
  - `roll_in_shower = true` with fold-down shower seat and thermostatic anti-scald valve (`<= 38°C` hard stop),
  - `grab_bars_installed = true` (bilateral toilet & shower grab rails),
  - `emergency_pull_cord_active = true` linked to the 24/7 Nursing Station,
  - Housekeeping Work Order automatically generated prior to check-in: *"Remove all loose decorative area rugs, install high-contrast nightlights, place non-slip silicone bath mats, and set bed height to low position."*

---

### 3.2 Medication Administration Record (`e-MAR`), Pre-Thermal Vitals Gate & BLE Fall/Wander Geofencing

1. **Resort-Wide Electronic Medication Administration Record (`e-MAR`)**:
   - Elderly long-stay patients often take 6–12 daily medications (anticoagulants, antihypertensives, insulin, anti-Parkinsonian drugs).
   - Nurses carry mobile Panoptesh Clinical Tablets. Before administering any scheduled dose (whether in the guest's villa, at the clinical center, or before breakfast), the nurse scans the patient's **BLE/RFID wristband** and the **medication blister barcode** (`Five Rights of Medication Administration`: Right Patient, Right Drug, Right Dose, Right Route, Right Time).
   - Drug-Thermal Interaction Alerts: If a patient takes vasodilators/nitrates or potent antihypertensives within 90 minutes of a scheduled hot thermal bath (`38°C–40°C`), the system flags **Orthostatic Hypotension / Syncope Risk**.

2. **Pre-Thermal Bath Vital-Signs Tele-Monitoring & Turnstile Gate**:
   - Immersion in hyperthermal mineral water (`38°C–40°C`) causes peripheral vasodilation, increased cardiac output, and blood pressure fluctuations.
   - Before entering the Medical Thermal Pool zone, geriatric and cardiac rehab patients complete a **60-second kiosk or nurse-assisted check** (BLE blood pressure cuff, pulse oximeter, thermometer, and capillary blood glucose for diabetics).
   - **Automated Turnstile Lockout Thresholds**:
     - Systolic BP **`>= 160 mmHg`** or **`< 95 mmHg`** (or Diastolic **`>= 100 mmHg`**) -> **BLOCK thermal pool turnstile**; route guest to resting lounge and alert duty physician.
     - Resting Heart Rate **`> 110 bpm`** or **`< 50 bpm`** -> **BLOCK**.
     - `SpO2 < 92%` -> **BLOCK**.
     - Blood Glucose **`< 70 mg/dL`** (hypoglycemia risk in warm water) or **`> 250 mg/dL`** -> **BLOCK**.
     - Furthermore, inside the thermal pool, overhead digital timers and wrist vibrations enforce a strict **15-minute maximum immersion limit** for geriatric guests.

3. **Waterproof BLE Wristband SOS Fall Detection & Bolu Forest/Lake Wander-Guard Geofencing**:
   - Every geriatric rehab and cognitive-care guest wears a waterproof (`IP68`) **BLE 5.3 + Tri-Axial Accelerometer + PPG Heart Rate Wristband**.
   - **Instant Fall Detection**: If the wrist wearable detects a high-G impact followed by horizontal non-movement for 10 seconds (or manual SOS button press), it triangulates the exact room, bathroom, or forest footpath via ceiling/lamp-post BLE gateways and dispatches a **Code Blue / Fall Response Alert** to the closest nurse and paramedic cart with live GPS/indoor floor coordinates.
   - **Wander-Guard Perimeter Geofencing**: For guests with mild cognitive impairment, Alzheimer's, or post-stroke disorientation (`wander_risk_flag = true`), virtual geofence polygons surround the **resort highway gates, Bolu forest boundary trails, and the artificial lake shoreline**. Approaching within 15 meters of an unescorted perimeter gateway triggers an immediate silent alert on Security and Caregiver mobile devices.

---

### 3.3 Caregiver / Companion (*Refakatçi*) Shift & Clinical Dietary Texture/Sodium Matrix

- **Caregiver / Companion (*Refakatçi*) Management**:
  - Tracks whether the companion is a **Family Member (*Aile Refakatçisi*)**, a **Private Hired Caregiver (*Özel Bakıcı*)**, or a **Narven Clinical Care Assistant (*Kurum Bakım Personeli*)** rotating on 8-hour shifts (`08:00–16:00`, `16:00–24:00`, `24:00–08:00`).
  - Enforces shift handover checklists (skin integrity/pressure ulcer check, fluid intake/output balance, bowel movement log, mood score) and links companion meal entitlements (`Refakatçi Yemek Hakkı`) directly to the dining room turnstile.
- **Clinical Dietary Texture & Sodium/Glycemic Matrix (`IDDSI` & Medical Nutrition Sync)**:
  - Dietitians configure each geriatric patient's mandatory nutritional profile using the **International Dysphagia Diet Standardisation Initiative (`IDDSI Levels 0–7`)** and metabolic constraints:
    - **Sodium Restriction**: `Strict Low-Sodium Hypertension Diet (< 1,500 mg Na/day)` or `Moderate (< 2,000 mg Na/day)`.
    - **Glycemic Control**: `Diabetic Carbohydrate-Counted Diet (No Refined Sugars, Low-GI)`.
    - **Renal / Anticoagulant**: `Low-Potassium / Low-Phosphorus` or `Consistent Vitamin K (Warfarin Interaction Gate)`.
    - **Swallowing / Texture (`IDDSI`)**: `Level 4 Pureed (*Püre Diyet*)`, `Level 5 Minced & Moist (*Kıyılmış*)`, `Level 6 Soft & Bite-Sized (*Yumuşak Parçalı*)`, plus Liquid Viscosity (`Thin`, `Slightly Thick`, `Moderately Thick` for post-stroke dysphagia).
  - **POS, In-Room Dining (IRD) & Main Buffet KDS Enforcement**:
    - When a waiter enters the guest's room/wristband on a restaurant POS or IRD terminal, any dish violating the guest's sodium ceiling, sugar ban, drug-food interaction (e.g., grapefruit with statins, high Vitamin K spinach with Warfarin), or dysphagia texture level triggers a **Hard Clinical Override Prompt** and automatically routes modified preparation instructions (`TUZSUZ PİŞİRİLECEK`, `PÜRE KIVAMI - IDDSI 4`) to the Kitchen Display System (`KDS`).


---

## 4. Bolu High-Altitude Professional Sports Club Camp Module (*Profesyonel Futbol & Basketbol Takım Kampı Yönetimi*)

Every summer (`June–August`) and winter break (`January`), **Turkish Süper Lig, TFF 1. Lig, EuroLeague basketball, and Gulf/European professional clubs** hold 14-to-21-day high-altitude pre-season conditioning camps in Bolu (`850m–1,400m` elevation across Karacasu, Abant, and Gerede plateaus). High-altitude hypoxia stimulates erythropoietin (`EPO`) and red blood cell mass while cool mountain evenings (`16°C–22°C`) allow intense double-a-day training sessions impossible in coastal heat.

A professional sports delegation (`55–75 pax`: 28–32 first-team players, head coach, 8 assistant/fitness coaches, 3 team doctors/physiotherapists, 2 nutritionists/chefs, 3 kit managers `*Malzemeci*`, media crew, and club executives) operates under **zero-tolerance military precision**: a 10-minute delay in training kits, a poorly mowed pitch, an uncalibrated ice bath, or a leaked tactical drill can trigger immediate contract cancellation and reputational damage.

### 4.1 Training Pitch (*Antrenman Sahası*) Slot Scheduler & Turf Agronomy Log

Narven's sports complex manages multiple **FIFA Quality Pro natural grass pitches (`105m x 68m`, Kentucky Bluegrass *Poa pratensis* & Perennial Ryegrass *Lolium perenne* blend)** alongside hybrid turf warm-up areas and goalkeeper pits.

```mermaid
flowchart LR
    A[Club Sporting Director / Head Coach] -->|Requests Double Session 09:30 & 17:30| B[Sports Pitch Slot Scheduler]
    B --> C{Anti-Clash & Anti-Espionage Check}
    C -->|Rival Süper Lig Club on Adjacent Pitch?| D[Enforce Visual Curtain Screen & Staggered Arrival]
    C -->|Pitch Recovery Buffer >= 90 min?| E[Lock Pitch Slot & Generate Agronomy Work Order]
    E --> F[Head Greenkeeper Telemetry Check]
    F -->|Mowing 22mm-26mm + Clegg Hardness 65-85g + Pre-Kickoff 3mm Irrigation| G[Greenlight Session & Arm Floodlight kWh Meter]
```

1. **Double-Session Conflict-Free Slot Scheduler & Rival Visual Isolation**:
   - Clubs train twice daily: **Morning Conditioning (`09:30–11:30`)** and **Evening Tactical/Ball Session (`17:30–19:30`)**.
   - **Exclusivity & Anti-Spying Rules**: When a marquee club reserves `Pitch #1` under an `EXCLUSIVE_CAMP` contract, no other club may touch `Pitch #1` for the entire 14-day block. For shared pitches (`Pitch #2–#4`), Panoptesh enforces a mandatory **90-minute turf rest & divot-repair buffer** between sessions and prevents two rival clubs in the same league division from training concurrently on adjacent pitches without deploying motorized **`6-meter privacy windscreens`** and **anti-drone security patrols**.
2. **Turf Agronomy & Surface Biomechanics Telemetry (`sports_pitch_bookings`)**:
   - Before every session, the Head Greenkeeper logs mandatory surface metrics requested by the club's Head of Performance:
     - **Grass Mowing Height (`Çim Kesim Yüksekliği`)**: Custom cut between **`22.0 mm` and `26.0 mm`** (e.g., pass-heavy teams demand a fast `22 mm` cut; rainy recovery days use `26 mm`).
     - **Pre-Session Pop-Up Irrigation (`Maç/Antrenman Öncesi Sulama`)**: Automated sprinkler cycle (`3–5 minutes` at `T-30 min` before team arrival, plus halftime watering during friendly matches) to reduce surface friction and increase ball speed.
     - **Surface Hardness & Traction (ACL Injury Prevention)**: Measured via **Clegg Impact Soil Tester (`target: 65–85 gravities`)**, **Volumetric Soil Moisture (`TDR target: 22%–28%`)**, and rotational traction torque (`Nm`). Hard or overly dry turf spikes non-contact ACL/ankle injury risk and triggers an alert to the club doctor.
3. **Floodlight LUX Metering & Utility Cost Allocation**:
   - Evening sessions or televised summer friendly matches require **`800–1,200 LUX`** floodlight illumination. Panoptesh reads the pitch's smart electrical sub-meter (`floodlight_kwh_consumed`) from switch-on to switch-off and posts the exact floodlight hourly surcharge (or deducts from the contract allowance) on the **Club Master Folio**.

---

### 4.2 `4x/Day` Express Kit Laundry by Player Squad Number (`Antrenman Ekipmanı File & Forma No Takibi`)

During high-altitude pre-season camps, players sweat through **up to 4 distinct kit sets per day**:
1. **07:30 Morning Activation / Forest Run Set**
2. **10:00 Morning Pitch Session Set**
3. **17:30 Evening Tactical Session Set**
4. **Post-Training Gym / Travel / Coaching Staff Set**

In a traditional hotel laundry, mixing 30 players' socks, compression shorts, jerseys, and expensive GPS vests (`Catapult Vector / STATSports Apex` neoprene harnesses) into bulk machines causes lost items and chaos for the club's Kit Manager (*Kulüp Malzemecisi*). Panoptesh implements a dedicated **Squad-Number Express Mesh Bag Pipeline (`sports_player_kit_laundry`)**:

- **Squad-Numbered Washable Mesh Bags (`Antrenman Filesi #1 – #99` + Staff `#S1–#S20`)**:
  - Every player is assigned two heat-resistant, UHF-RFID and waterproof-barcode tagged laundry mesh bags stamped with their **Club Code + Squad Number** (e.g., `BJK-09`, `GS-10`, `FB-07`, `TS-01`).
  - Immediately after the `11:30` morning session ends, each player drops their sweaty training kit inside their personal mesh bag (`Jersey`, `Shorts`, `2x Training Socks`, `Compression Base Layer`, `Towel`, `GPS Vest Pouch`) and seals the zipper lock.
- **2-Hour Express Turnaround SLA (`12:00 Intake -> 14:00 Delivery to Kit Room`)**:
  - **Step 1 — Intake Scan & Piece Count (`11:45–12:00`)**: The Kit Manager and Resort Laundry Supervisor scan the batch of 35 mesh bags at the locker room chute. The tablet records `intake_timestamp`, expected piece count per bag, and checks that **electronic GPS pods have been removed from the neoprene vests** prior to washing (`gps_pod_removed_verified = true` — preventing €2,500 sensor destruction).
  - **Step 2 — Technical Sport Wash Program (`30°C–40°C`, Zero Fabric Softener)**: Elastane/polyester performance fabrics and heat-pressed club sponsor logos degrade if washed above `40°C` or exposed to **fabric softener (`Yumuşatıcı Yasak`)**, which clogs moisture-wicking microfibers. Panoptesh locks the industrial washer PLC to the **`SPORTS_TECH_35C_NO_SOFTENER`** cycle with ozone sanitization.
  - **Step 3 — Low-Temp Tumble / Hang-Dry & Cubby Delivery (`13:45–14:00`)**: Bags are scanned out of the dryer, verified for zero missing items (`missing_item_flag = false`), and delivered directly to the Club Kit Room's numbered cubbies at least **2.5 hours before the `17:30` afternoon session**. If any bag is not scanned `DELIVERED` by `T-150 minutes` before the next training slot, an **Urgent SLA Breach Alert** fires to the Executive Housekeeper and Camp Liaison Officer.

---

### 4.3 Club Nutritionist Custom Macro Buffet, Post-Training Ice-Bath / Cryo Block & Exclusive Team Wing Lockdown

1. **Club Nutritionist Custom Macro Buffet & Strict POS Contraband Block**:
   - The visiting club's Performance Nutritionist uploads the 14-day periodized menu matrix (`High-Carb Loading Days` before double sessions/friendlies vs. `Low-Carb Recovery Days`).
   - **Smart Buffet E-Ink Macro Cards**: Every chafing dish in the **Exclusive Team Dining Room** displays live nutritional macros per 100g (`kcal`, `Protein g`, `Carbohydrate g`, `Fat g`, `Sodium mg`), glycemic index badge (`Low / Med / High GI`), and allergen icons synced from the Panoptesh Recipe Engine.
   - **Individualized Player Supplement & Shake Station**: Pre- and post-training shakes (`Whey Isolate`, `Tart Cherry Concentrate` for sleep/inflammation, `Creatine`, `Beetroot Nitrate Shot` for altitude SpO2, `Electrolyte Mix`) are prepared in squad-numbered shakers (`#1–#99`) and staged at pitchside or locker room exits at the exact minute training ends.
   - **POS Contraband Lockdown**: If any player attempts to order carbonated sugary drinks, alcohol, fried fast food, shisha, or late-night pastries via In-Room Dining, the Lobby Café, or Minibar, the player's wristband/room number triggers a **Hard Club Dietary Block** on the POS terminal (configurable to either outright reject the order or silently notify the Club Head Nutritionist).

2. **Post-Training Recovery Block (Simultaneous Ice-Bath Wave, Cryotherapy & Massage Grid)**:
   - When 28 players walk off the pitch at `19:30`, they cannot queue one-by-one for a single spa plunge pool.
   - Panoptesh schedules the **Team Recovery Zone** as a synchronized 60-minute wave:
     - **Cold Water Immersion (`CWI` / Ice Baths)**: IoT chiller telemetry maintains the team plunge pools and mobile ice tubs at exactly **`8.0°C–10.0°C`** (verified 30 minutes prior to session end; automatic ice-flaker dump if water exceeds `11.5°C`).
     - **Contrast Hydrotherapy**: Alternates `9°C` cold plunge (`2 min`) with `38°C` Bolu thermal mineral pool (`2 min`) across 3 cycles under physiotherapist timer cues.
     - **Physiotherapy & Sports Massage Table Grid**: Reserves 6–8 adjacent treatment tables for club and resort therapists between `20:30` and `23:00` ( post-dinner window), tracking per-player soft-tissue treatment logs.

3. **Exclusive Team Wing Media, Fan & Rival Scout Lockdown (`Security & Access Control`)**:
   - High-profile clubs require complete isolation from fans, sports journalists, autograph hunters, and rival scouts.
   - **RFID Elevator & Corridor Zoning (`sports_camp_blocks`)**: Panoptesh integrates with the resort's **Salto / Assa Abloy access control system** to place the entire assigned accommodation block (e.g., *Bolu Pine Wing Floors 2 & 3*) into **`TEAM_LOCKDOWN_MODE`**:
     - Elevators require a verified **`TEAM_DELEGATION`** wristband to stop on Floors 2 and 3.
     - Housekeeping, maintenance, and room-service staff are restricted to a **pre-vetted, NDA-signed dedicated crew (`vetted_staff_ids[]`)** who may only enter the wing during approved windows when players are on the training pitch (`09:45–11:30` and `17:45–19:30`).
     - **DND / Sleep Protection (`14:00–16:00` Siesta & `23:00–08:00` Night)**: All corridor service doors, housekeeping carts, and room phones are electronically muted during mandatory afternoon nap and night sleep windows to maximize altitude HGH/melatonin recovery.

---

## 5. Production PostgreSQL DDL (8 Core Tables) & Retrospective Architectural Reasoning

### 5.1 Complete PostgreSQL DDL Schema

```sql
-- ============================================================================
-- MIGRATION: 20261104_029_health_tourism_uss_medula_geriatric_sports_camp.sql
-- SCOPE: International Health Tourism (KDV 13/l Code 351 & KVK 10/1-g),
--        MoH USS / E-Nabiz Outbox, SGK Medula & Insurance GOP Claims,
--        Geriatric Fall/Barthel & e-MAR/Vitals, Bolu Pro Sports Team Camps
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. med_health_tourism_dossiers
-- Enforces the 4-Point Statutory Gate for 0% VAT (KDV Kanunu Md. 13/l - Code 351)
-- and 80% Corporate Tax Deduction (KVK Md. 10/1-g) + P2-D02 Dual-Folio Split.
-- ----------------------------------------------------------------------------
CREATE TABLE med_health_tourism_dossiers (
    dossier_id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    reservation_id                  UUID NOT NULL,
    guest_profile_id                UUID NOT NULL,
    -- Gate 1: Foreign Passport & Non-Residency (>6 months abroad check)
    passport_number                 VARCHAR(40) NOT NULL,
    passport_country_iso3           CHAR(3) NOT NULL CHECK (passport_country_iso3 <> 'TUR'),
    foreign_id_number_99            VARCHAR(11), -- Temporary 99-prefix Yabanci Kimlik No if issued
    is_non_resident_verified        BOOLEAN NOT NULL DEFAULT FALSE,
    days_in_turkey_last_365d        INT NOT NULL DEFAULT 0 CHECK (days_in_turkey_last_365d < 183),
    -- Gate 2: Border Police Entry Verification
    border_entry_date               DATE NOT NULL,
    border_entry_gate_name          VARCHAR(120) NOT NULL, -- e.g., 'Istanbul Airport (IST)'
    passport_biographic_scan_uri    TEXT NOT NULL,
    passport_entry_stamp_scan_uri   TEXT NOT NULL,
    entry_docs_sha256               CHAR(64) NOT NULL,
    kbs_notification_ref            VARCHAR(80),
    -- Gate 3: Ministry of Health Uluslararasi Saglik Turizmi Yetki Belgesi
    moh_authorization_cert_no       VARCHAR(64) NOT NULL, -- e.g., 'ST-0014-BOLU-2025'
    moh_cert_valid_until            DATE NOT NULL,
    ushas_patient_registration_no   VARCHAR(64),
    attending_ftr_physician_id      UUID NOT NULL,
    primary_icd10_code              VARCHAR(16) NOT NULL,
    treatment_plan_summary          TEXT NOT NULL,
    -- Gate 4: Strict P2-D02 Dual-Folio Separation (0% Medical vs 10%/20% Hospitality)
    clinical_sub_folio_id           UUID NOT NULL, -- 0% KDV (GIB Code 351) -> GL 601.80
    hospitality_sub_folio_id        UUID NOT NULL, -- 10% KDV Accom/F&B, 20% Transfer -> GL 600.01
    contract_currency_code          CHAR(3) NOT NULL DEFAULT 'EUR',
    tcmb_fx_rate_locked             NUMERIC(12,6) NOT NULL,
    total_package_amount_fx         NUMERIC(14,2) NOT NULL,
    clinical_allocation_amount_fx   NUMERIC(14,2) NOT NULL,
    hospitality_allocation_amt_fx   NUMERIC(14,2) NOT NULL,
    -- Calculated Eligibility Flag
    vat_exemption_351_unlocked      BOOLEAN GENERATED ALWAYS AS (
        passport_country_iso3 <> 'TUR'
        AND is_non_resident_verified = TRUE
        AND days_in_turkey_last_365d < 183
        AND passport_biographic_scan_uri IS NOT NULL
        AND passport_entry_stamp_scan_uri IS NOT NULL
    ) STORED,
    kvk_10_1_g_deduction_eligible   BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by_user_id             UUID,
    verified_at                     TIMESTAMPTZ,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_package_split_sum CHECK (
        total_package_amount_fx = clinical_allocation_amount_fx + hospitality_allocation_amt_fx
    )
);

CREATE INDEX idx_ht_dossiers_res ON med_health_tourism_dossiers(tenant_id, reservation_id);
CREATE INDEX idx_ht_dossiers_passport ON med_health_tourism_dossiers(passport_country_iso3, passport_number);

-- ----------------------------------------------------------------------------
-- 2. med_uss_enabiz_outbox
-- Transactional outbox for Ministry of Health USS / E-Nabiz HL7 FHIR / SKRS XML
-- packages (101 Muayene, 203 FTR Seans, 105 Epikriz, 268 Yabanci Hasta).
-- ----------------------------------------------------------------------------
CREATE TABLE med_uss_enabiz_outbox (
    transmission_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    dossier_id                      UUID REFERENCES med_health_tourism_dossiers(dossier_id),
    guest_profile_id                UUID NOT NULL,
    clinical_encounter_id           UUID NOT NULL,
    -- USS / SKRS Identifiers
    uss_package_code                VARCHAR(16) NOT NULL CHECK (
        uss_package_code IN ('101_MUAYENE', '203_FTR_SEANS', '105_EPIKRIZ', '268_SAGLIK_TURIZMI', '409_YATAN_HASTA')
    ),
    skrs_clinic_code                VARCHAR(16) NOT NULL DEFAULT '118', -- 118: Fiziksel Tip ve Rehabilitasyon
    physician_ckys_tescil_no        VARCHAR(32) NOT NULL,
    primary_icd10_code              VARCHAR(16) NOT NULL,
    secondary_icd10_codes           VARCHAR(16)[] DEFAULT '{}',
    sut_procedure_codes             VARCHAR(24)[] DEFAULT '{}', -- e.g., {'P915033', 'P915032'}
    -- Payload & State Machine
    payload_format                  VARCHAR(16) NOT NULL DEFAULT 'HL7_FHIR_JSON' CHECK (
        payload_format IN ('HL7_FHIR_JSON', 'USS_SKRS_XML')
    ),
    request_payload                 JSONB NOT NULL,
    uss_sys_takip_no                VARCHAR(64), -- Returned by MoH on first 101 registration
    transmission_status             VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (
        transmission_status IN ('PENDING', 'IN_FLIGHT', 'ACK_SUCCESS', 'REJECTED_SKRS_ERR', 'DEAD_LETTER')
    ),
    http_status_code                INT,
    response_body                   JSONB,
    skrs_error_code                 VARCHAR(32),
    skrs_error_message              TEXT,
    retry_count                     INT NOT NULL DEFAULT 0,
    next_retry_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    transmitted_at                  TIMESTAMPTZ,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_uss_outbox_pending ON med_uss_enabiz_outbox(transmission_status, next_retry_at)
    WHERE transmission_status IN ('PENDING', 'REJECTED_SKRS_ERR');
CREATE INDEX idx_uss_outbox_systakip ON med_uss_enabiz_outbox(uss_sys_takip_no);

-- ----------------------------------------------------------------------------
-- 3. med_insurance_gop_claims
-- Manages SGK Medula FTR (A/B/C/D Grubu) E-Rapor / Takip No AND Private /
-- International Insurance (Allianz, Bupa Acibadem, AXA, SOS Int'l) Direct Billing GOP.
-- ----------------------------------------------------------------------------
CREATE TABLE med_insurance_gop_claims (
    claim_id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    reservation_id                  UUID NOT NULL,
    guest_profile_id                UUID NOT NULL,
    payer_category                  VARCHAR(24) NOT NULL CHECK (
        payer_category IN ('SGK_MEDULA', 'DOMESTIC_PRIVATE_INS', 'DOMESTIC_TSS', 'INTL_ASSISTANCE_GOP')
    ),
    payer_institution_code          VARCHAR(40) NOT NULL, -- 'SGK', 'ALLIANZ_TR', 'BUPA_ACIBADEM', 'AXA_TR', 'SOS_INTL'
    policy_or_tckn_number           VARCHAR(64) NOT NULL,
    -- SGK Medula FTR Specific Fields
    sgk_medula_takip_no             VARCHAR(40),
    sgk_erapor_no                   VARCHAR(40),
    sut_ftr_session_group           CHAR(1) CHECK (sut_ftr_session_group IN ('A', 'B', 'C', 'D')),
    sut_anatomical_region_code      VARCHAR(16),
    biometric_or_otp_verified       BOOLEAN NOT NULL DEFAULT FALSE,
    -- Private / International GOP Authorization & Cap Tracking
    gop_reference_number            VARCHAR(64) NOT NULL,
    authorization_status            VARCHAR(24) NOT NULL DEFAULT 'REQUESTED' CHECK (
        authorization_status IN ('REQUESTED', 'APPROVED', 'PARTIAL_APPROVED', 'DENIED', 'CAP_EXHAUSTED', 'SETTLED')
    ),
    approved_sessions_cap           INT NOT NULL DEFAULT 0,
    consumed_sessions_count         INT NOT NULL DEFAULT 0,
    currency_code                   CHAR(3) NOT NULL DEFAULT 'TRY',
    approved_monetary_cap           NUMERIC(14,2) NOT NULL,
    consumed_insurer_amount         NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    patient_copay_percentage        NUMERIC(5,2) NOT NULL DEFAULT 0.00, -- e.g. 20.00%
    daily_room_rate_cap             NUMERIC(12,2),
    excluded_service_categories     VARCHAR(40)[] DEFAULT '{MINIBAR,SPA_COSMETIC,COMPANION_FNB}',
    insurer_master_folio_id         UUID NOT NULL,
    guest_overflow_folio_id         UUID NOT NULL,
    effective_from_date             DATE NOT NULL,
    effective_until_date            DATE NOT NULL,
    medical_necessity_dossier_uri   TEXT,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_gop_sessions_bound CHECK (consumed_sessions_count <= approved_sessions_cap)
);

CREATE INDEX idx_gop_claims_res ON med_insurance_gop_claims(tenant_id, reservation_id);
CREATE INDEX idx_gop_claims_payer ON med_insurance_gop_claims(payer_institution_code, authorization_status);

-- ----------------------------------------------------------------------------
-- 4. med_geriatric_fall_assessments
-- Stores Morse Fall Scale (0-125), Barthel ADL Index (0-100), Dietary Texture/Sodium
-- Matrix, and enforces hard PMS Barrier-Free Room Assignment + Wander-Guard Rules.
-- ----------------------------------------------------------------------------
CREATE TABLE med_geriatric_fall_assessments (
    assessment_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    reservation_id                  UUID NOT NULL,
    guest_profile_id                UUID NOT NULL,
    assessed_by_nurse_id            UUID NOT NULL,
    -- Morse Fall Scale (6 items: 0 to 125 pts)
    morse_history_of_falling        SMALLINT NOT NULL CHECK (morse_history_of_falling IN (0, 25)),
    morse_secondary_diagnosis       SMALLINT NOT NULL CHECK (morse_secondary_diagnosis IN (0, 15)),
    morse_ambulatory_aid            SMALLINT NOT NULL CHECK (morse_ambulatory_aid IN (0, 15, 30)),
    morse_iv_heparin_lock           SMALLINT NOT NULL CHECK (morse_iv_heparin_lock IN (0, 20)),
    morse_gait_transferring         SMALLINT NOT NULL CHECK (morse_gait_transferring IN (0, 10, 20)),
    morse_mental_status             SMALLINT NOT NULL CHECK (morse_mental_status IN (0, 15)),
    morse_total_score               SMALLINT GENERATED ALWAYS AS (
        morse_history_of_falling + morse_secondary_diagnosis + morse_ambulatory_aid +
        morse_iv_heparin_lock + morse_gait_transferring + morse_mental_status
    ) STORED,
    fall_risk_tier                  VARCHAR(16) GENERATED ALWAYS AS (
        CASE
            WHEN (morse_history_of_falling + morse_secondary_diagnosis + morse_ambulatory_aid +
                  morse_iv_heparin_lock + morse_gait_transferring + morse_mental_status) >= 45 THEN 'HIGH_RISK'
            WHEN (morse_history_of_falling + morse_secondary_diagnosis + morse_ambulatory_aid +
                  morse_iv_heparin_lock + morse_gait_transferring + morse_mental_status) >= 25 THEN 'MODERATE_RISK'
            ELSE 'LOW_RISK'
        END
    ) STORED,
    -- Barthel ADL Index (0 to 100 pts across 10 functional domains)
    barthel_total_score             SMALLINT NOT NULL CHECK (barthel_total_score BETWEEN 0 AND 100),
    barthel_breakdown_json          JSONB NOT NULL, -- {feeding:10, bathing:5, transfers:10, mobility:10, stairs:0...}
    -- Automated PMS Room Assignment & Safety Hardware Enforcement
    require_barrier_free_ground_rm  BOOLEAN GENERATED ALWAYS AS (
        (morse_history_of_falling + morse_secondary_diagnosis + morse_ambulatory_aid +
         morse_iv_heparin_lock + morse_gait_transferring + morse_mental_status) >= 45
        OR barthel_total_score <= 60
    ) STORED,
    ble_fall_wristband_mac          VARCHAR(24),
    wander_guard_geofence_active    BOOLEAN NOT NULL DEFAULT FALSE,
    -- Caregiver (Refakatci) & Clinical Dietary Matrix (Synced to POS/KDS)
    companion_caregiver_type        VARCHAR(24) NOT NULL DEFAULT 'NONE' CHECK (
        companion_caregiver_type IN ('NONE', 'FAMILY_COMPANION', 'PRIVATE_CAREGIVER', 'RESORT_NURSING_AIDE')
    ),
    companion_profile_id            UUID,
    dietary_regimen_code            VARCHAR(32) NOT NULL DEFAULT 'STANDARD' CHECK (
        dietary_regimen_code IN ('STANDARD', 'LOW_SODIUM_HTN', 'DIABETIC_LOW_GI', 'HTN_AND_DIABETIC', 'RENAL_LOW_K')
    ),
    iddsi_food_texture_level        SMALLINT NOT NULL DEFAULT 7 CHECK (iddsi_food_texture_level BETWEEN 3 AND 7),
    iddsi_liquid_viscosity_level    SMALLINT NOT NULL DEFAULT 0 CHECK (iddsi_liquid_viscosity_level BETWEEN 0 AND 4),
    max_sodium_mg_per_day           INT NOT NULL DEFAULT 2300,
    assessed_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_geriatric_fall_res ON med_geriatric_fall_assessments(tenant_id, reservation_id);

-- ----------------------------------------------------------------------------
-- 5. med_geriatric_emar_vitals_logs
-- Electronic Medication Administration Record (e-MAR) & Pre-Thermal Bath
-- Vital Signs Turnstile Gate (Blocks thermal entry on unsafe BP/SpO2/Glucose).
-- ----------------------------------------------------------------------------
CREATE TABLE med_geriatric_emar_vitals_logs (
    log_id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    guest_profile_id                UUID NOT NULL,
    assessment_id                   UUID REFERENCES med_geriatric_fall_assessments(assessment_id),
    log_type                        VARCHAR(24) NOT NULL CHECK (
        log_type IN ('PRE_THERMAL_VITALS', 'EMAR_MED_ADMIN', 'SOS_FALL_EVENT', 'GEOFENCE_BREACH')
    ),
    -- Vital Signs Telemetry
    systolic_bp_mmhg                SMALLINT,
    diastolic_bp_mmhg               SMALLINT,
    heart_rate_bpm                  SMALLINT,
    spo2_percentage                 NUMERIC(4,1),
    body_temp_celsius               NUMERIC(4,1),
    blood_glucose_mg_dl             SMALLINT,
    -- Automated Pre-Thermal Bath Safety Gate
    thermal_pool_entry_cleared      BOOLEAN GENERATED ALWAYS AS (
        CASE
            WHEN systolic_bp_mmhg IS NULL THEN FALSE
            WHEN systolic_bp_mmhg BETWEEN 95 AND 159
                 AND diastolic_bp_mmhg BETWEEN 55 AND 99
                 AND heart_rate_bpm BETWEEN 50 AND 110
                 AND spo2_percentage >= 92.0
                 AND COALESCE(blood_glucose_mg_dl, 110) BETWEEN 70 AND 250
            THEN TRUE
            ELSE FALSE
        END
    ) STORED,
    -- e-MAR Medication Fields
    medication_atc_code             VARCHAR(20),
    medication_name_dosage          VARCHAR(160),
    wristband_barcode_scanned       BOOLEAN DEFAULT FALSE,
    vasodilator_thermal_lock_until  TIMESTAMPTZ,
    recorded_by_staff_id            UUID,
    recorded_at                     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_emar_vitals_guest ON med_geriatric_emar_vitals_logs(guest_profile_id, recorded_at DESC);

-- ----------------------------------------------------------------------------
-- 6. sports_camp_blocks
-- Master contract & wing security lockdown configuration for Pro Football /
-- Basketball High-Altitude Pre-Season Camps in Bolu (850m-1,400m).
-- ----------------------------------------------------------------------------
CREATE TABLE sports_camp_blocks (
    camp_block_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    group_master_folio_id           UUID NOT NULL,
    club_official_name              VARCHAR(120) NOT NULL, -- e.g., 'Besiktas JK', 'Fenerbahce SK'
    sport_discipline                VARCHAR(24) NOT NULL CHECK (
        sport_discipline IN ('FOOTBALL_PRO', 'BASKETBALL_PRO', 'VOLLEYBALL_PRO', 'NATIONAL_TEAM', 'ATHLETICS')
    ),
    competition_league_tier         VARCHAR(40) NOT NULL, -- e.g., 'TR_SUPER_LIG', 'EUROLEAGUE'
    arrival_date                    DATE NOT NULL,
    departure_date                  DATE NOT NULL,
    delegation_players_count        SMALLINT NOT NULL DEFAULT 28,
    delegation_staff_count          SMALLINT NOT NULL DEFAULT 22,
    -- Wing Isolation & RFID Security Lockdown
    exclusive_building_wing_code    VARCHAR(32) NOT NULL,
    locked_floor_numbers            SMALLINT[] NOT NULL,
    rfid_elevator_lockdown_active   BOOLEAN NOT NULL DEFAULT TRUE,
    anti_drone_and_scout_patrol     BOOLEAN NOT NULL DEFAULT TRUE,
    vetted_housekeeping_staff_ids   UUID[] NOT NULL DEFAULT '{}',
    siesta_dnd_window                VARCHAR(32) NOT NULL DEFAULT '14:00-16:00',
    night_curfew_dnd_window         VARCHAR(32) NOT NULL DEFAULT '23:00-08:00',
    -- Custom Club Nutrition & Recovery Rules
    exclusive_dining_hall_code      VARCHAR(32) NOT NULL,
    pos_block_sugar_alcohol_fried   BOOLEAN NOT NULL DEFAULT TRUE,
    custom_macro_menu_json          JSONB NOT NULL DEFAULT '{}',
    ice_bath_target_temp_celsius    NUMERIC(3,1) NOT NULL DEFAULT 9.0 CHECK (ice_bath_target_temp_celsius BETWEEN 6.0 AND 14.0),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_camp_dates CHECK (departure_date > arrival_date)
);

CREATE INDEX idx_sports_camps_dates ON sports_camp_blocks(property_id, arrival_date, departure_date);

-- ----------------------------------------------------------------------------
-- 7. sports_pitch_bookings
-- Schedules morning/evening training sessions on FIFA grass pitches and logs
-- turf agronomy telemetry (22mm-26mm mowing height, Clegg hardness, irrigation).
-- ----------------------------------------------------------------------------
CREATE TABLE sports_pitch_bookings (
    pitch_booking_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    camp_block_id                   UUID NOT NULL REFERENCES sports_camp_blocks(camp_block_id),
    pitch_resource_code             VARCHAR(32) NOT NULL, -- e.g., 'FIFA_PITCH_1_MAIN', 'FIFA_PITCH_2_FOREST'
    session_date                    DATE NOT NULL,
    session_slot_type               VARCHAR(24) NOT NULL CHECK (
        session_slot_type IN ('MORNING_TRAINING', 'EVENING_TRAINING', 'FRIENDLY_MATCH', 'GK_SPECIFIC')
    ),
    slot_start_at                   TIMESTAMPTZ NOT NULL,
    slot_end_at                     TIMESTAMPTZ NOT NULL,
    privacy_curtain_deployed        BOOLEAN NOT NULL DEFAULT TRUE,
    -- Turf Agronomy & Biomechanics Log (Greenkeeper Verification)
    requested_mowing_height_mm      NUMERIC(4,1) NOT NULL DEFAULT 24.0 CHECK (requested_mowing_height_mm BETWEEN 18.0 AND 32.0),
    actual_mowing_height_mm         NUMERIC(4,1) CHECK (actual_mowing_height_mm BETWEEN 18.0 AND 32.0),
    pre_session_irrigation_mins     SMALLINT NOT NULL DEFAULT 4,
    soil_moisture_tdr_pct           NUMERIC(4,1), -- Ideal: 22.0% to 28.0%
    clegg_impact_hardness_g         SMALLINT,     -- Ideal FIFA range: 65 to 85 gravities
    turf_signed_off_by_user_id      UUID,
    -- Floodlight Metering & Recovery Wave Link
    floodlights_used                BOOLEAN NOT NULL DEFAULT FALSE,
    floodlight_lux_level            SMALLINT DEFAULT 0,
    floodlight_kwh_consumed         NUMERIC(8,2) NOT NULL DEFAULT 0.00,
    post_session_ice_bath_wave_at   TIMESTAMPTZ,
    actual_ice_bath_temp_celsius    NUMERIC(3,1),
    booking_status                  VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED' CHECK (
        booking_status IN ('CONFIRMED', 'TURF_READY', 'IN_SESSION', 'COMPLETED', 'WEATHER_ABORTED')
    ),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_pitch_slot_order CHECK (slot_end_at > slot_start_at)
);

CREATE INDEX idx_pitch_bookings_slot ON sports_pitch_bookings(pitch_resource_code, slot_start_at, slot_end_at);

-- ----------------------------------------------------------------------------
-- 8. sports_player_kit_laundry
-- Tracks 4x/day Express Kit Laundry by Player Squad Number (#1-#99 Mesh Bags)
-- through 2-hour turnaround cycles with GPS vest pod safety & zero-loss checks.
-- ----------------------------------------------------------------------------
CREATE TABLE sports_player_kit_laundry (
    kit_laundry_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL,
    property_id                     UUID NOT NULL,
    camp_block_id                   UUID NOT NULL REFERENCES sports_camp_blocks(camp_block_id),
    pitch_booking_id                UUID REFERENCES sports_pitch_bookings(pitch_booking_id),
    service_date                    DATE NOT NULL,
    daily_cycle_number              SMALLINT NOT NULL CHECK (daily_cycle_number BETWEEN 1 AND 4),
    -- Player Squad Number & RFID Mesh Bag Identity
    player_squad_number             VARCHAR(8) NOT NULL, -- '1'..'99' or 'S1'..'S20' for Coaching Staff
    player_display_name             VARCHAR(80) NOT NULL,
    mesh_bag_rfid_epc               VARCHAR(64) NOT NULL,
    -- Itemized Kit Inventory Inside Mesh Bag
    jerseys_count                   SMALLINT NOT NULL DEFAULT 1,
    shorts_count                    SMALLINT NOT NULL DEFAULT 1,
    socks_pairs_count               SMALLINT NOT NULL DEFAULT 1, -- 2 individual socks = 1 pair
    base_layer_count                SMALLINT NOT NULL DEFAULT 1,
    gps_vest_harness_included       BOOLEAN NOT NULL DEFAULT TRUE,
    gps_electronic_pod_removed      BOOLEAN NOT NULL DEFAULT TRUE CHECK (gps_electronic_pod_removed = TRUE),
    -- Technical Wash Program & 2-Hour Express SLA State Machine
    wash_recipe_code                VARCHAR(32) NOT NULL DEFAULT 'SPORTS_TECH_35C_NO_SOFTENER',
    softener_lockout_verified       BOOLEAN NOT NULL DEFAULT TRUE CHECK (softener_lockout_verified = TRUE),
    bag_intake_scanned_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sla_due_in_kit_room_at          TIMESTAMPTZ NOT NULL, -- Intake + 120 minutes
    washer_loaded_at                TIMESTAMPTZ,
    dryer_unloaded_at               TIMESTAMPTZ,
    delivered_to_kit_room_at        TIMESTAMPTZ,
    -- Verification & Discrepancy Handling
    outbound_pieces_verified        BOOLEAN NOT NULL DEFAULT FALSE,
    missing_item_flag               BOOLEAN NOT NULL DEFAULT FALSE,
    missing_item_notes              TEXT,
    kit_manager_signoff_by           VARCHAR(80),
    laundry_status                  VARCHAR(24) NOT NULL DEFAULT 'INTAKE_SCANNED' CHECK (
        laundry_status IN ('INTAKE_SCANNED', 'WASHING_35C', 'DRYING_LOW', 'DELIVERED_CUBBY', 'MISSING_PIECE_ALERT')
    )
);

CREATE INDEX idx_kit_laundry_camp_cycle ON sports_player_kit_laundry(camp_block_id, service_date, daily_cycle_number);
CREATE INDEX idx_kit_laundry_sla_watch ON sports_player_kit_laundry(laundry_status, sla_due_in_kit_room_at)
    WHERE laundry_status NOT IN ('DELIVERED_CUBBY');
```

---

### 5.2 Retrospective Architectural Reasoning

1. **Why Enforce a Generated Column Gate (`vat_exemption_351_unlocked`) and Dual Sub-Folios on `med_health_tourism_dossiers`?**
   - In Turkish tax audits (*Vergi İncelemesi*), the single largest financial penalty levied against health tourism resorts is the **retroactive cancellation of `0% KDV` (`KDV Md. 13/l`) and `80% Corporate Tax Deduction` (`KVK Md. 10/1-ğ`)** when front-desk cashiers apply GİB Exemption Code `351` to an entire bundled package (mixing hotel room nights and meals with physical therapy) or fail to archive the patient's border entry stamp. By embedding `vat_exemption_351_unlocked` as a PostgreSQL `GENERATED ALWAYS AS` stored column and structurally mandating two distinct foreign-key sub-folios (`clinical_sub_folio_id` mapped to GL `601.80` vs. `hospitality_sub_folio_id` mapped to GL `600.01`) with a `CHECK` constraint enforcing `total = clinical + hospitality`, it becomes mathematically impossible for a cashier to issue a non-compliant `0% KDV` invoice.

2. **Why Decouple Ministry of Health *USS / E-Nabız* Reporting into an Idempotent Transactional Outbox (`med_uss_enabiz_outbox`)?**
   - The Ministry of Health's central *USS / E-Nabız* endpoints periodically experience latency spikes or SKRS validation rejections (e.g., mismatched ICD-10 and SUT procedure pairings). Coupling clinical session sign-off or folio checkout synchronously to live MoH SOAP/FHIR responses would freeze rehabilitation reception desks. The transactional outbox pattern captures the immutable clinical encounter inside the local ACID transaction, tracks `uss_sys_takip_no`, and retries asynchronously with exponential backoff while still providing auditors a cryptographic link between every `351 İstisna` invoice and its corresponding `268_SAGLIK_TURIZMI` and `203_FTR_SEANS` USS transmissions.

3. **Why Combine `Morse Fall Scale`, `Barthel ADL`, and `Pre-Thermal Vitals` directly with Hardware Access & PMS Room Assignment?**
   - In legacy hospital systems (Sisoft, Fonet), fall risk scores and vital signs live as passive nursing PDFs that the hotel front desk and thermal spa turnstiles never see. At a 450,000 m² resort like Narven, assigning a guest with `morse_total_score = 55` to a second-floor duplex villa or allowing a patient with `BP = 175/105 mmHg` through the `40°C` thermal pool turnstile can result in a fatal syncope or hip fracture. Making `require_barrier_free_ground_rm` and `thermal_pool_entry_cleared` deterministic generated database columns allows the PMS Room Allocator and the thermal turnstile edge controller to enforce clinical safety in sub-millisecond hardware checks without human oversight failure.

4. **Why Track Pro Sports Laundry at the Individual Squad-Number Mesh-Bag Level (`sports_player_kit_laundry`) with Hardware Check Constraints?**
   - During a Süper Lig high-altitude camp in Bolu, losing a single compression sock, cooking elastane jerseys with fabric softener, or leaving a €2,500 `Catapult` GPS telemetry pod inside a washing drum is an operational catastrophe. By modeling each player's mesh bag (`#1–#99`) per daily cycle (`1..4`) with hard database `CHECK` constraints (`gps_electronic_pod_removed = TRUE` and `softener_lockout_verified = TRUE`) and a 120-minute `sla_due_in_kit_room_at` index, Panoptesh transforms hotel laundry from a bulk kilogram utility into a deterministic, club-grade kit room logistics engine.
