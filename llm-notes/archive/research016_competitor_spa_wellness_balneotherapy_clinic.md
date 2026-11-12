# Research 016: Competitor Spa, Thermal Balneotherapy, Smart Locker, FTR Clinic & Wellness Suite Specification

**Document ID**: `RES-016-SPA-BALNEO-EMR`  
**Target Platform**: Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`)  
**Flagship Deployment**: Narven Termal Kasaba & Ashvin Wellness & SPA (Bolu, Türkiye — 450+ Residential/Timeshare Units, 12,000 m² Thermal & Wet-Zone Complex, Licensed FTR & Balneotherapy Center)  
**Benchmark Systems Analyzed**:
1. **TAC (The Assistant Company)** — *Reservation Assistant*, *Club Assistant*, *Entry Assistant*, *TAC|Wrist*, *TAC|Sense* (Integrated with Gantner GAT NET.Lock / GT7 Ecosystem)
2. **Zenoti** — Enterprise Med-Spa, Multi-Center Package/Credit Ledger, Chair-Side Mobile POS & AI Clinical Scribe
3. **Core by Premier (Premier Software)** — UK/EU Destination Spa, Thermal Journey Multi-Resource Scheduling & Direct Debit Health Club Management
4. **Springer-Miller SpaSoft** — Luxury Hospitality PMS Integration, Multi-Day Retreat Itinerary Engine, Dynamic Yield Management & Back-Bar Depletion
5. **Booker / Mindbody** — Group Class & Reformer Slot Booking, Waitlist Automation, Personal Trainer Tiered Commission & Dynamic Pricing
6. **Pabau Clinic EMR** — Clinical Medical Spa EMR, Anatomical 2D/3D Injection & Pain Mapping, Consent Workflows, ICD-10 Coding & Recall Automation
7. **ElektraWeb SPA & Wellness Modülü** — Turkish Hospitality Cloud PMS Native Folio Posting, PDKS/Turnstile Integration, Local Membership Freezing (*Üyelik Dondurma*), and Thermal Cure (*Termal Kür*) Package Tracking

---

## Section 1: Global & Turkish Thermal/Spa Competitor Feature Matrix (55 Capabilities)

### 1.1 Architectural Paradigm & Market Gap Analysis

Thermal resorts and medical wellness destinations in Türkiye—exemplified by **Narven Termal Kasaba (Bolu)**, **Afyonkarahisar Thermal Resorts**, and **Bursa/Yalova Balneotherapy Centers**—operate at the intersection of four distinct operational domains that no single legacy vendor unifies natively:
1. **High-Throughput Wet-Zone & Smart Locker Access Control** (1,500+ concurrent guests passing through gender-segregated and family thermal pools, requiring anti-clustering locker assignment and waterproof MIFARE Desfire EV3 RFID wristbands).
2. **Ministry of Health Regulated Balneotherapy & FTR Clinic EMR** (governed by the Turkish *Sağlık Bakanlığı Kaplıcalar Yönetmeliği* and *SGK Sağlık Uygulama Tebliği - SUT*, requiring specialist physician intake, multi-day peloid/mineral bath prescriptions, vital sign gates, and automated contraindication enforcement at thermal pool turnstiles).
3. **Luxury Resort Spa & Traditional Turkish Hammam Scheduling** (requiring simultaneous multi-resource locking across therapists, *Kese-Köpük* attendants, heated marble *Göbek Taşı* slots, private family baths *Aile Banyoları*, and back-bar cabin BOM deduction).
4. **Timeshare Owner, Hotel Guest, Day-Pass Visitor & Local Resident Club Convergence** (four distinct guest segments sharing the same physical wellness infrastructure with radically different entitlement rules, pricing matrices, and settlement folios).

**Retrospective Reasoning on Competitor Shortfalls**:
* **TAC Reservation Assistant + Entry Assistant** is the global gold standard for European thermal baths (e.g., Therme Erding, Aqua Dome) and Gantner smart locker integration, but lacks Turkish *Kaplıcalar Yönetmeliği* clinical FTR documentation, ICD-10 medical charting, and Turkish e-Fatura/SGK compliance.
* **Springer-Miller SpaSoft** and **Core by Premier** excel at multi-resource luxury spa scheduling and yield management, yet treat medical contraindications as passive text pop-ups at the reception desk rather than hardware-enforced RFID turnstile blocks at 42°C thermal pools.
* **Pabau Clinic EMR** and **Zenoti** provide world-class anatomical body charting and clinical consent workflows, but have zero native capability for Gantner locker bank load balancing, wet-table *Göbek Taşı* concurrent throughput, or hotel/timeshare RCI/interval entitlement ledgers.
* **ElektraWeb SPA** offers strong Turkish localization, native room folio posting, and basic membership/turnstile hooks, but lacks algorithmic anti-clustering locker allocation, automated back-bar BOM gram/milliliter depletion per cabin session, and clinical FTR range-of-motion (ROM) / vital-sign safety interlocks.

---

### 1.2 Comprehensive 55-Capability Competitor Benchmark Matrix

Legend: `✅ Native / Best-in-Class` | `⚠️ Partial / Add-on / Manual Workaround` | `❌ Unsupported` | `🚀 Panoptesh Unified Target`

| # | Capability Domain & Feature | TAC (RA / Entry / Club) | Zenoti | Core by Premier | SMS SpaSoft | Booker / Mindbody | Pabau EMR | ElektraWeb SPA | Panoptesh (`panoptesh-hotel`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A** | **Multi-Resource & Thermal Scheduling** | | | | | | | | |
| 1 | Simultaneous 4-Way Resource Lock (Therapist + Cabin + Equipment + Prep Buffer) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ⚠️ | 🚀 **Native Atomic Lock** |
| 2 | Multi-Day Retreat & Cure Itinerary Auto-Scheduler (14-Day Sequencing) | ✅ | ⚠️ | ✅ | ✅ | ❌ | ❌ | ⚠️ | 🚀 **Constraint Solver** |
| 3 | Couple's & Family Suite Synchronized Multi-Therapist Booking | ✅ | ✅ | ✅ | ✅ | ⚠️ | ❌ | ✅ | 🚀 **Native Sync** |
| 4 | Traditional Hammam Wet-Table (*Göbek Taşı*) Concurrent Slot Matrix | ⚠️ | ❌ | ❌ | ⚠️ | ❌ | ❌ | ⚠️ | 🚀 **Dedicated Grid** |
| 5 | Private Family Thermal Bath (*Özel Aile Banyosu*) Turnaround & UV/Fill Timer | ✅ | ❌ | ⚠️ | ⚠️ | ❌ | ❌ | ⚠️ | 🚀 **BMS Valve Sync** |
| 6 | Automated Cleanup & Cabin Sanitization Buffer Injection (Dynamic by Service) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🚀 **Native** |
| 7 | Gender-Strict Therapist & Zone Routing (*Bay/Bayan Ayrı Termal & Kabin*) | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | 🚀 **Hard Constraint** |
| 8 | Mobile Therapist Schedule & Cabin Readiness App (*TAC\|Sense* equivalent) | ✅ | ✅ | ⚠️ | ⚠️ | ✅ | ✅ | ✅ | 🚀 **PWA + Push** |
| **B** | **Clinical Balneotherapy, Hydrotherapy & FTR EMR** | | | | | | | | |
| 9 | Turkish *Kaplıcalar Yönetmeliği* Compliant Cure Prescription (*Kür Reçetesi*) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | 🚀 **Full Statutory** |
| 10 | Interactive 3D/2D Anatomical Body Map (Pain VAS, Spasm, Scar, Dermatological) | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | 🚀 **Vector SVG/WebGL** |
| 11 | Goniometric Joint Range-of-Motion (ROM) Pre/Post Cure Delta Charting | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | ❌ | 🚀 **Structured Clinical** |
| 12 | ICD-10 Diagnosis Coding & Medical History Intake Questionnaire | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | ⚠️ | 🚀 **ICD-10-TR Sync** |
| 13 | Pre/Post-Session Vital Signs Gate (BP, HR, SpO2, Temp) Before Thermal Entry | ❌ | ⚠️ | ❌ | ❌ | ❌ | ✅ | ❌ | 🚀 **Turnstile Interlock** |
| 14 | Dynamic Contraindication-to-RFID Wristband Turnstile Blocking (40°C+ Pools) | ⚠️ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Hardware Enforced** |
| 15 | Peloid (Thermal Mud) Temperature, Batch Lot & Application Zone Logging | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Regulatory Ledger** |
| 16 | Cure Completion Medical Summary Report (*Kür Sonu Epikriz Raporu*) PDF | ❌ | ⚠️ | ❌ | ❌ | ❌ | ✅ | ❌ | 🚀 **E-Imza Ready PDF** |
| 17 | Emergency Wet-Zone Pull-Cord / Fall Alert Integration with Clinical Crash Cart | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Real-Time Alert** |
| **C** | **Smart Lockers, Access Control & Day-Pass Ticketing** | | | | | | | | |
| 18 | Gantner / RFID Networked Locker Integration (GAT NET.Lock / MIFARE Desfire) | ✅ | ❌ | ✅ | ⚠️ | ❌ | ❌ | ✅ | 🚀 **Native TCP/MQTT** |
| 19 | Anti-Clustering Smart Locker Allocation (Spatial-Temporal Dispersion Window) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Weighted Graph Algo** |
| 20 | Accessibility (ADA/Disabled) & VIP/XXL Locker Pinning by Guest Profile | ✅ | ❌ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | 🚀 **Profile-Driven** |
| 21 | "Forgot My Locker Number" Info Terminal (*Dolap No Öğrenme Totemi*) | ✅ | ❌ | ⚠️ | ❌ | ❌ | ❌ | ✅ | 🚀 **Sub-100ms Kiosk UI** |
| 22 | Self-Service RFID Wristband Dispenser & Collector Drop-Tower (*TAC\|Wrist*) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Kiosk Hardware API** |
| 23 | Day-Pass Dynamic Tier Pricing (Weekday, Weekend, Public/School Holiday) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | 🚀 **Rule Engine** |
| 24 | Family & Group Bundle Ticketing (2A+2C, Multi-Gen) with Linked Wristbands | ✅ | ⚠️ | ✅ | ⚠️ | ❌ | ❌ | ✅ | 🚀 **Master-Child Wallet** |
| 25 | Time-Zone Overstay Auto-Surcharge (e.g., 3-Hour Thermal Pass +15 Min Grace) | ✅ | ❌ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | 🚀 **Turnstile Calc** |
| 26 | Wristband Cashless Prepaid Wallet, Spending Limit & Deposit Refund Engine | ✅ | ⚠️ | ✅ | ⚠️ | ❌ | ❌ | ✅ | 🚀 **Unified Folio/Wallet** |
| **D** | **Local Club Memberships, Cabanas & Lounger Rentals** | | | | | | | | |
| 27 | Local Resident Annual/6-Month Membership Contracts (*Yıllık/6 Aylık Üyelik*) | ✅ | ✅ | ✅ | ⚠️ | ✅ | ❌ | ✅ | 🚀 **Full Lifecycle** |
| 28 | Contract Freeze Engine (*Üyelik Dondurma*: Min/Max Days, Medical/Military Waiver) | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | 🚀 **Automated Proration** |
| 29 | Companion Guest Pass Quota Ledger (*Misafir Giriş Hakkı* per Contract Year) | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ✅ | 🚀 **QR/Wristband Voucher** |
| 30 | Recurring Installment Auto-Billing (Turkish 3D-Secure / Tokenized Card / SEPA) | ✅ | ✅ | ✅ | ❌ | ✅ | ⚠️ | ⚠️ | 🚀 **Iyzico/PayTR/Bank** |
| 31 | Heated Stone Lounger (*Sıcak Taş Yatak*) Hourly/Half-Day RFID Access Lock | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Reader + LED Status** |
| 32 | Private Relaxation Suite & Poolside Cabana Map Booking with F&B Call Button | ✅ | ❌ | ⚠️ | ✅ | ❌ | ❌ | ⚠️ | 🚀 **Interactive Floorplan** |
| **E** | **Spa Retail, Back-Bar BOM, Commissions & Yield Management** | | | | | | | | |
| 33 | Automated Back-Bar BOM Depletion per Treatment (ml Oil, g Peloid, Pouches) | ⚠️ | ✅ | ✅ | ✅ | ❌ | ✅ | ⚠️ | 🚀 **Recipe BOM Engine** |
| 34 | Cabin Satellite Depot vs Retail Boutique Dual-Ledger Inventory Segregation | ⚠️ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | 🚀 **Strict Multi-Depot** |
| 35 | Technician Dispenser Pump / Scale Variance Audit (Theoretical vs Actual Usage) | ❌ | ⚠️ | ❌ | ⚠️ | ❌ | ❌ | ❌ | 🚀 **Variance Analytics** |
| 36 | 5-Tier Progressive Therapist Commission Engine (Base + Weight + Util + Req + Retail) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | 🚀 **Configurable Formula** |
| 37 | Requested vs Non-Requested Therapist Surcharge & Split (*İsme Özel Terapist*) | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ⚠️ | 🚀 **Automated Split** |
| 38 | Dynamic Spa Yield Management (Off-Peak Morning Discount vs Peak 16:00–19:00 Surge) | ⚠️ | ✅ | ⚠️ | ✅ | ✅ | ❌ | ❌ | 🚀 **Occupancy-Driven** |
| 39 | Chair-Side / Relaxation Lounge Tablet Upsell & Retail Home-Care Recommendation | ✅ | ✅ | ⚠️ | ❌ | ⚠️ | ✅ | ⚠️ | 🚀 **Therapist App** |
| **F** | **Fitness, Reformer Studios, Sports Courts & Analytics** | | | | | | | | |
| 40 | InBody / Tanita Body Composition Analyzer Serial/Cloud API Import & Trend Graph | ❌ | ❌ | ⚠️ | ❌ | ⚠️ | ❌ | ✅ | 🚀 **HL7/JSON/CSV Parser** |
| 41 | Reformer Pilates / Spinning Specific Machine Slot Map Selection (Machine #1–#12) | ⚠️ | ✅ | ⚠️ | ❌ | ✅ | ❌ | ❌ | 🚀 **Visual Apparatus Map** |
| 42 | Group Class Waitlist Auto-Promotion with Expiring SMS/WhatsApp Claim Window | ✅ | ✅ | ✅ | ⚠️ | ✅ | ❌ | ⚠️ | 🚀 **Timed Escalation** |
| 43 | Personal Training (PT) Multi-Session Package Depletion & Trainer No-Show Rules | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | 🚀 **QR Session Sign-Off** |
| 44 | Outdoor Tennis/Football/Basketball Court Booking with Automated BMS Floodlight Relay | ✅ | ❌ | ⚠️ | ❌ | ❌ | ❌ | ⚠️ | 🚀 **BACnet/Modbus Relay** |
| 45 | Equipment Rental & Ball/Racket Deposit Tracking at Sports Desk | ✅ | ❌ | ✅ | ⚠️ | ❌ | ❌ | ✅ | 🚀 **Wristband Scan** |
| 46 | Timeshare Owner RCI/Points & Annual Thermal Cure Entitlement Integration | ❌ | ❌ | ❌ | ⚠️ | ❌ | ❌ | ⚠️ | 🚀 **Native Panoptesh Core** |
| 47 | Revenue per Available Treatment Hour (RevPATH) & Cabin Utilization Heatmaps | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | 🚀 **Real-Time BI** |
| 48 | Thermal Pool Water Chemistry & Ministry of Health Chlorine/pH/Temp Hourly Log | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **IoT + Manual Log** |
| 49 | Therapist Fatigue Points / Daily Maximum Physical Load Cap Enforcement | ✅ | ⚠️ | ✅ | ✅ | ❌ | ❌ | ❌ | 🚀 **Ergonomic Point Cap** |
| 50 | Multi-Folio Split Routing (SGK/Insurance + Hotel Room Folio + Guest Wristband) | ⚠️ | ❌ | ❌ | ⚠️ | ❌ | ⚠️ | ⚠️ | 🚀 **3-Way Split Engine** |
| 51 | Automated Post-Treatment NPS Survey & Google/TripAdvisor Review Trigger | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | 🚀 **WhatsApp/App Flow** |
| 52 | Prepaid Gift Voucher & Corporate Wellness Bulk Code Generator | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🚀 **Multi-Channel** |
| 53 | Wet-Zone Towel / Robe RFID UHF Tracking & Unreturned Deposit Charge | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ⚠️ | 🚀 **UHF Chute Reader** |
| 54 | Laundry Chute Weight & Soiled Linen Turnover Forecasting from Spa Bookings | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 🚀 **Predictive Housekeeping** |
| 55 | Cross-Property Central Guest Health & Preference Profile (Allergies, Pressure, Music) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🚀 **Unified Golden Record** |

---

## Section 2: Clinical Balneotherapy, Hydrotherapy & Physical Therapy (FTR) EMR Suite

### 2.1 Regulatory Compliance Framework: *T.C. Sağlık Bakanlığı Kaplıcalar Yönetmeliği*

Under the Turkish Ministry of Health **Kaplıcalar Yönetmeliği** (Official Gazette No. 24472 and subsequent amendments) and **SGK Sağlık Uygulama Tebliği (SUT)**, any facility operating as a licensed thermal health center (*Kaplıca Tesisi / Peloidoterapi Merkezi*) must maintain strict separation between recreational wellness usage and medical balneotherapy:
1. **Physico-Chemical Water & Peloid Certification**: The system stores the official Ministry of Health hydro-chemical analysis certificate of the thermal spring (e.g., Bolu Narven/Karacasu thermomineral water: total mineralization mg/L, bicarbonate $\text{HCO}_3^-$, sulfate $\text{SO}_4^{2-}$, calcium $\text{Ca}^{2+}$, magnesium $\text{Mg}^{2+}$, dissolved $\text{CO}_2$, sulfur $\text{H}_2\text{S}$, radon activity, pH, and natural emergence temperature) alongside approved medical indications (osteoarthritis, fibromyalgia, ankylosing spondylitis, post-orthopedic rehabilitation, chronic lumbar/cervical discopathy, psoriasis).
2. **Mandatory Specialist Physician Evaluation**: Medical balneotherapy and peloidotherapy prescriptions (*Kür Reçetesi*) can only be authored and digitally signed by a licensed **Physical Medicine and Rehabilitation Specialist (*FTR Uzmanı*)** or **Medical Ecology and Hydroclimatology Specialist (*Tıbbi Ekoloji ve Hidroklimatoloji Uzmanı*)**.
3. **Thermal Crisis (*Termal Kriz / Banyo Reaksiyonu*) Monitoring**: Between Days 4 and 7 of a classic 14-to-21-day thermal cure, patients frequently experience transient malaise, low-grade fever, increased joint ache, or blood pressure fluctuations (*Kaplıca Reaksiyonu*). The EMR must track daily pre-session vital signs and allow the physician to pause or downgrade thermal exposure immediately.

---

### 2.2 Screen & Sub-Function Specification: Physician & Physiotherapist Consultation Intake (`EMR-SCR-01`)

#### A. Patient Clinical Intake & Triage Header
* **Identity & Stay Context**: Links directly to the Panoptesh Guest Golden Record (`guest_id`, Turkish ID `TCKN` or Passport, age, biological sex, blood type, room/timeshare villa number, length of stay, and active RFID wristband UID).
* **Systemic Comorbidity & Red-Flag Checklist**: Structured boolean + severity toggles with mandatory physician review:
  * *Cardiovascular*: Uncontrolled hypertension ($\text{SBP} \ge 160\text{ mmHg}$ or $\text{DBP} \ge 100\text{ mmHg}$), decompensated heart failure (NYHA Class III/IV), recent myocardial infarction ($< 6\text{ months}$), unstable angina, severe venous insufficiency / active deep vein thrombosis (DVT).
  * *Neurological*: Uncontrolled epilepsy, recent cerebrovascular accident (CVA) with hemodynamic instability.
  * *Dermatological & Infectious*: Open exudative wounds, active fungal/bacterial skin infections, contagious dermatoses, febrile acute infections.
  * *Oncological / Metabolic / Obstetric*: Active malignancy undergoing chemotherapy/radiotherapy, brittle diabetes with severe neuropathy, high-risk pregnancy.
* **ICD-10-TR Diagnosis Selector**: Searchable autocomplete bound to the Turkish Ministry of Health ICD-10-TR dictionary (e.g., `M17.0` Bilateral Primary Gonarthrosis, `M51.1` Lumbar Disc Disorder with Radiculopathy, `M79.7` Fibromyalgia, `M45` Ankylosing Spondylitis, `L40.0` Psoriasis Vulgaris).

#### B. Interactive 3D/2D Anatomical Body Map & Goniometric ROM Charting (`EMR-SCR-02`)
Inspired by **Pabau Clinic EMR** and **Zenoti Med-Spa**, adapted specifically for orthopedic FTR, balneotherapy, and medical dermatology:
* **Dual-View Vector & WebGL Canvas**: Anterior, Posterior, Lateral Left/Right, plus zoomed regional views (Cervical/Lumbar Spine, Hands/Wrists, Knees/Ankles).
* **Multi-Layer Clinical Pinning Tools**:
  1. **Pain Zone Brush & VAS Pin (`0–10`)**: Color-coded heatmap overlay (`1–3` Mild Yellow, `4–6` Moderate Orange, `7–10` Severe Red) with pain character tags (*Radicular/Shooting*, *Dull/Aching*, *Burning/Neuropathic*, *Morning Stiffness > 30 min*).
  2. **Myofascial Trigger Point & Muscle Spasm Marker**: Marks paravertebral, trapezius, or piriformis hypertonicity grades (`Grade 0–4` Modified Ashworth Scale for spasticity).
  3. **Goniometric Joint Range-of-Motion (ROM) Widget**: Clicking any major joint (Shoulder, Elbow, Wrist, Hip, Knee, Cervical/Lumbar Spine) opens a structured angular input table recording **Baseline (Day 1)** vs **Mid-Cure (Day 7)** vs **Discharge (Day 14)** Active & Passive ROM in degrees (e.g., Right Knee Flexion: Day 1 `95°` $\rightarrow$ Day 14 `122°`, Extension Deficit: `-10°` $\rightarrow$ `0°`).
  4. **Dermatological Lesion & Surgical Scar Layer**: Crucially blocks peloid mud or sulfur pool contact over unhealed surgical incisions, varicose ulcers, or fragile skin grafts; alternatively marks psoriatic plaques (PASI score tracking) for targeted balneotherapy.

---

### 2.3 Multi-Day Thermal Cure Prescription Builder (*14 Günlük Kaplıca Kür Reçetesi*) (`EMR-SCR-03`)

When the FTR physician prescribes a structured thermal cure (typically **7, 10, 14, or 21 days**), the **Cure Prescription Builder** generates an individualized daily therapeutic matrix and hands it off to the **Multi-Resource Auto-Scheduler**:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│  14-DAY THERMAL CURE PRESCRIPTION MATRIX (KÜR REÇETESİ) — Patient: Ahmet Yılmaz (64M, ICD: M17.0)  │
│  Attending Physician: Dr. Selin Kaya (FTR Uzmanı, Dip. No: 48291) | Risk Tier: MODERATE (HTN)     │
├──────────────┬─────────────────────────┬──────────────────────────┬────────────────────────────────┤
│ Modality     │ Parameters & Zone       │ Progression Schedule     │ Hardware / Cabin Constraint    │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 1. Thermal   │ 36.5°C–37.5°C Max!      │ Days 1–3: 10 min/day     │ Block >38°C Pools on RFID!     │
│ Mineral Bath │ Half-body (Bel altı)    │ Days 4–14: 15 min/day    │ Private Therapeutic Tub #1–#8  │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 2. Peloid    │ 42°C Local Mud Pack     │ 12 Sessions (Excl. Sun)  │ Deduct 1,200g Peloid/session   │
│ Mud Therapy  │ Bilateral Knees & L1-S1 │ 20 min pack + 15 min rest│ Peloid Cabin #1–#6 (Washdown)  │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 3. Underwater│ 36°C Tub, 1.5–2.0 Bar   │ Alternate Days (7 Sess.) │ Hubbard Tank / Jet Tub #1–#3   │
│ Jet Massage  │ Lower Extremity & Back  │ 15 min per session       │ Hydrotherapist Certification   │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 4. FTR       │ TENS (80Hz, 20mA) +     │ Daily Days 1–12          │ FTR Electrotherapy Box #1–#10  │
│ Electro/Heat │ Ultrasound (1MHz, 1.5W) │ 20 min TENS + 8 min US   │ Physiotherapist Supervision    │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 5. Paraffin  │ 52°C Dip-and-Wrap       │ 10 Sessions              │ Paraffin Station A/B           │
│ Bath         │ Bilateral Hands         │ 20 min wrap              │ Deduct 150g Paraffin Wax Loss  │
├──────────────┼─────────────────────────┼──────────────────────────┼────────────────────────────────┤
│ 6. Inhalation│ Thermal Mineral Aerosol │ Daily Days 1–14          │ Individual Nebulizer Booth     │
│ Therapy      │ 5 micron particle size  │ 10 min nasal/oral        │ Single-use Mask BOM Deduction  │
└──────────────┴─────────────────────────┴──────────────────────────┴────────────────────────────────┘
```

#### Automated Sequencing & Physiological Recovery Rules
The Panoptesh Cure Auto-Scheduler enforces strict physiological ordering rules during daily slot generation:
1. **Thermoregulatory Ordering**: Peloid Mud Pack or Thermal Mineral Bath must be followed by a mandatory **20–30 minute Dry Blanket Rest (*Kuru Sarma / Dinlenme Odası*)** before any active exercise or electrotherapy can be scheduled.
2. **Cardiovascular Daily Load Cap**: Never schedule Peloid Mud Bath and Underwater Jet Massage within the same 3-hour window for patients aged $> 65$ or in Risk Tier `MODERATE/HIGH`.
3. **Acclimatization Ramp-Up**: Days 1 and 2 automatically cap thermal bath duration at `10 minutes` and temperature at `37°C` before stepping up to `15–20 minutes` on Day 3+.

---

### 2.4 Pre/Post-Session Vital Signs Check & Dynamic RFID Contraindication Matrix

#### A. Vital Signs Gate (`EMR-SCR-04`)
Before a patient on a medical cure enters the Peloid Cabin, Therapeutic Tub corridor, or FTR Gym, the nurse/physiotherapist records vitals via a Bluetooth-connected blood pressure cuff / pulse oximeter into the tablet app (`Panoptesh Clinical Sense`):
* **Hard Safety Cutoffs (Configurable by Medical Director)**:
  * **Systolic BP** $\ge 165\text{ mmHg}$ or $\le 90\text{ mmHg}$ $\rightarrow$ **AUTO-HOLD SESSION** (Red Alert on Therapist Tablet; notifies FTR Nurse/Physician).
  * **Diastolic BP** $\ge 105\text{ mmHg}$ $\rightarrow$ **AUTO-HOLD SESSION**.
  * **Resting Heart Rate** $\ge 110\text{ bpm}$ or $< 50\text{ bpm}$ (non-athlete) $\rightarrow$ **AUTO-HOLD SESSION**.
  * **$\text{SpO}_2$** $< 92\%$ or **Tympanic Temp** $\ge 37.8^\circ\text{C}$ $\rightarrow$ **AUTO-HOLD SESSION**.
* **Vital Check Freshness Rule**: For patients flagged `requires_daily_vitals = TRUE`, the thermal pool and treatment corridor turnstiles check whether a valid `PASS` vital sign reading has been logged within the last **180 minutes**. If expired or missing, the turnstile displays on its LCD screen: *"Lütfen Hemşire Bankosunda Tansiyon Ölçümünüzü Yaptırınız / Please Complete Vital Signs Check at Nurse Station"*.

#### B. Contraindication Matrix Dynamically Programming the RFID Wristband
Unlike legacy spa software where health notes sit unread in a PDF, Panoptesh compiles the patient's ICD-10 diagnoses, intake flags, and physician orders into an **Active Hardware Access Policy (`wristband_thermal_policy`)** evaluated in real time ($< 30\text{ ms}$) whenever the guest taps their RFID wristband at a zone turnstile or smart door reader:

| Clinical Condition / Contraindication Flag | Main Recreational Pool (28°C–30°C) | Warm Thermal Pool (35°C–37°C) | High-Temp Thermal Pool (40°C–42°C) | Finnish Sauna (85°C–95°C) & Steam Room | Peloid Full-Body Bath (42°C–45°C) | Cold Plunge / Shock Pool (12°C–15°C) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Uncontrolled Hypertension / Recent MI / Heart Failure** | ✅ Allow | ⚠️ Nurse Vitals Gate + 15m Timer | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** (Local Knee/Hand Only) | 🛑 **HARD BLOCK** (Coronary Spasm Risk) |
| **Severe Lower-Limb Varicose Veins / Post-Phlebitis** | ✅ Allow | ⚠️ Allow (Max 36°C) | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | ⚠️ Upper Body Only | ✅ Allow (Walking Path) |
| **Pregnancy (Trimester 1–3)** | ✅ Allow | ⚠️ Doctor Override Only | 🛑 **HARD BLOCK** (Hyperthermia Risk) | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** |
| **Open Wound / Active Dermatophytosis / Incontinence** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | ⚠️ Local Non-Immersion | 🛑 **HARD BLOCK** |
| **Pediatric Guest (Age < 6 Years)** | ✅ Allow (Kids Zone) | ⚠️ Parent Linked | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** | 🛑 **HARD BLOCK** |

---

### 2.5 Cure Completion Medical Summary Report (*Kür Sonu Tıbbi Epikriz Raporu*)
Upon completion of the cure (e.g., Day 14 check-out exam), the FTR Physician completes the final assessment. Panoptesh generates a bilingual (Turkish/English), digitally signed (`e-İmza` PKCS#11 compatible) **Cure Completion Medical Summary PDF** containing:
1. Facility Ministry of Health License Number and Thermomineral Water Composition Table.
2. Patient Demographics, Admission ICD-10 Diagnoses, and Baseline vs Discharge Vital Signs.
3. Exact Session Attendance Ledger (e.g., *12/12 Peloid Mud Packs completed, 14/14 Thermal Baths completed, 12/12 FTR Electrotherapy sessions completed*).
4. **Visual Before/After Goniometric ROM & VAS Pain Chart**: Side-by-side table and sparkline showing functional improvement (e.g., VAS Pain dropped from `8/10` to `2/10`; Lumbar Schober Test increased from `10+2 cm` to `10+4.5 cm`).
5. Post-Cure Home Exercise Program (QR code linking to video demonstrations) and 6-month recall recommendation.

---

## Section 3: Smart Locker Allocation (*Akıllı Dolap Dağıtım Algoritması*), Day-Pass Guests, Local Memberships & Cabana Rentals

### 3.1 Dynamic Smart Locker Allocation (*Akıllı Dolap Dağıtım Algoritması*)

#### A. The Operational Problem in High-Volume Thermal Resorts
In a facility with 1,200 male lockers and 1,200 female lockers arranged in narrow corridors (Banks `A` through `H`, 150 lockers per bank, 3 tiers high: Upper, Middle, Lower), sequential allocation (`101, 102, 103, 104...`) causes a severe ergonomic catastrophe:
* If a tour bus or 20 guests check in within a 5-minute window, sequential allocation places all 20 guests right next to and on top of each other in Bank `A`, Lockers `101–120`. Guests collide while undressing, wet floors become congested in a single aisle, while Banks `B` through `H` sit 100% empty.
* Conversely, pure random allocation ignores physical accessibility, VIP bench proximity, and tier ergonomics (assigning awkward bottom-tier lockers when eye-level middle-tier lockers are free).

#### B. Panoptesh Spatial-Temporal Anti-Clustering Algorithm
When a guest checks in at the Spa Reception, Self-Service Kiosk, or taps their wristband at a **Central Locker Assignment Terminal (Gantner GT7 equivalent)**, the engine executes `allocate_optimal_locker(guest_profile, gender_zone, current_timestamp)` using a **Multi-Factor Penalty Cost Function** across all candidate `AVAILABLE` and `ONLINE` lockers $L_i$:

$$\text{Score}(L_i) = w_1 \cdot P_{\text{temporal}}(L_i) + w_2 \cdot P_{\text{spatial}}(L_i) + w_3 \cdot P_{\text{tier}}(L_i) - w_4 \cdot B_{\text{affinity}}(L_i, \text{Guest})$$

Where the system selects $\arg\min_{L_i} \text{Score}(L_i)$ subject to hard eligibility filters:

1. **Temporal Anti-Clustering Penalty $P_{\text{temporal}}(L_i)$ (10-Minute Arrival Window)**:
   * For any locker $L_j$ in the same corridor/bank that was assigned or unlocked within the last $\Delta t = 10\text{ minutes}$ (`600 seconds`), if the horizontal column distance $|col(L_i) - col(L_j)| \le 4$:
   $$P_{\text{temporal}}(L_i) = \sum_{L_j \in \text{Recent}(10\text{m})} \frac{1000}{(|col(L_i) - col(L_j)| + 1)^2} \cdot \left(1 - \frac{t_{\text{now}} - t_{\text{assigned}}(L_j)}{600}\right)$$
   * **Effect**: Two guests arriving within seconds of each other are deterministically routed to completely different locker banks or opposite ends of the locker room (`Bank A Col 2` $\rightarrow$ `Bank E Col 14` $\rightarrow$ `Bank C Col 8` $\rightarrow$ `Bank G Col 20`), guaranteeing zero elbow-to-elbow crowding!
2. **Spatial Corridor Load-Balancing Penalty $P_{\text{spatial}}(L_i)$**:
   * Penalizes banks with higher active occupancy ratios $\frac{\text{Occupied}(Bank_k)}{\text{Total}(Bank_k)}$ and penalizes lockers immediately adjacent ($|col(L_i) - col(L_occ)| \le 1$) to any currently occupied locker, even if occupied $>10\text{ minutes}$ ago.
3. **Ergonomic Vertical Tier Preference $P_{\text{tier}}(L_i)$**:
   * Lockers are physically stacked in 3 vertical tiers (`MIDDLE` = eye/chest level, `UPPER` = overhead, `LOWER` = knee/floor level).
   * `MIDDLE` tier has $P_{\text{tier}} = 0$, `UPPER` has $P_{\text{tier}} = 25$, `LOWER` has $P_{\text{tier}} = 60$. Thus, eye-level lockers across all banks fill evenly with wide horizontal spacing before upper or lower lockers are assigned.
4. **Hard Eligibility & Affinity Rules $B_{\text{affinity}}(L_i, \text{Guest})$**:
   * **ADA / Wheelchair / Elderly / FTR Mobility-Impaired Pinning**: Guests with `mobility_impaired = TRUE` or age $\ge 70$ or active FTR lower-extremity cure are strictly filtered to **Accessible Lockers** (`is_ada_accessible = TRUE`: wider door, `MIDDLE/LOWER` reach height $70\text{–}110\text{ cm}$, adjacent to wide seating benches and closest to the pool entrance).
   * **VIP / Timeshare Platinum / Suite Guest Zone**: Routed to the **VIP Changing Lounge** (wider oak lockers with built-in USB-C charging, pre-stocked bathrobe/slippers, and hairdryer vanity).
   * **Family / Parent-with-Child Group**: When a parent checks in with same-gender children on a family pass, the algorithm overrides anti-clustering *within* the family group and assigns **horizontally adjacent lockers** (`e.g., A-104` and `A-105`) while still keeping that family cluster $\ge 4$ columns away from unrelated recent arrivals.

#### C. "Forgot My Locker Number" Info Terminal (*Dolap No Öğrenme Totemi*)
Mounted at every locker room entrance and wet-zone corridor junction are waterproof 10-inch NFC/RFID touchscreen totems (Gantner GT7 / Panoptesh Kiosk):
* **Workflow**: Guest taps their silicone RFID wristband $\rightarrow$ Screen wakes in $<100\text{ ms}$ in the guest's profile language (TR/EN/DE/RU/AR) and displays:
  * **Large Locker Number & Corridor Map**: e.g., **"DOLAP NO: C-142 (C Koridoru, Orta Sıra)"** with a blinking arrow showing the walking path from the current totem.
  * **Remaining Pass Time & Cashless Balance**: e.g., *"Kalan Süre: Sınırsız (Otel Misafiri) | Harcama Limiti: 4.500,00 TL"*.
  * **Upcoming Spa / FTR Appointments**: e.g., *"Saat 14:30 — Peloid Çamur Banyosu (Kabin P-04) — Kalan: 22 dk"*.
  * **Auto-Clear Privacy Timer**: Screen clears immediately when the wristband is removed or after `5 seconds` of inactivity.

---

### 3.2 Day-Pass Guests (*Günübirlik Giriş*), Dynamic Pricing & Wristband Wallet Engine

Narven and large Turkish thermal complexes generate substantial non-room revenue from day-pass visitors (*Günübirlik Misafirler*), subject to facility capacity caps so in-house hotel and timeshare owners are never crowded out:

1. **Dynamic Capacity Quota & Blackout Gate**:
   * Real-time wet-zone occupancy is tracked via entry/exit turnstile counters (`current_wetzone_headcount`).
   * When total occupancy exceeds `75%` (or on peak religious holidays *Bayram* / semester breaks *Sömestr*), Day-Pass sales automatically switch to **Surge Tier Pricing** or **Reservation-Only / Sold Out** while guaranteeing unrestricted entry for in-house Hotel Guests, Timeshare Owners (*Devremülk Sahipleri*), and Annual Club Members.
2. **Multi-Dimensional Day-Pass Tariff Matrix**:
   * **Day Type Tiers**: `WEEKDAY` (Mon–Thu) vs `WEEKEND` (Fri–Sun) vs `PUBLIC_HOLIDAY` (*Resmi Tatil / Bayram*).
   * **Time-Window Tiers**: `FULL_DAY` (09:00–22:00), `MORNING_OFFPEak` (09:00–13:00, $-25\%$), `TWILIGHT_EVENING` (17:30–22:00, $-30\%$), or `TIMED_3H` (3-Hour Thermal Pass with automatic per-15-minute overstay calculation at the exit turnstile).
   * **Demographic & Family Bundle Rules**: Adult (`12+`), Child (`6–11.99`, $50\%$), Infant (`0–5.99`, Free), plus **Family Bundles** (e.g., *Aile Paketi 2 Yetişkin + 2 Çocuk* at a bundled flat rate, or *Anne-Çocuk Günü* weekday promo).
3. **RFID Wristband Deposit & Cashless Prepaid Wallet (*Bileklik Harcama Cüzdanı*)**:
   * Day-pass guests pay an optional or mandatory **Wristband Security Deposit (*Bileklik Depozitosu*, e.g., 250 TL)** or pre-load a **Cashless Wallet Balance (e.g., 2,000 TL)** via Cash/Credit Card at check-in or self-service kiosk.
   * Parent wristbands serve as the **Master Wallet**; child wristbands can be configured by the parent at reception with a daily spending cap (e.g., `Max 300 TL` at Vitamin Bar / Pool Snack Bar) or `Zero Spend`.
   * **Exit Drop-Tower & Settlement**: At departure, the guest inserts their wristband into the motorized **Wristband Collector Drop-Tower (*Bileklik Yutucu Turnike*)**:
     * If `unpaid_folio_balance == 0` and all rented towels/robes were scanned into the UHF laundry chute $\rightarrow$ Turnstile swallows the wristband, releases the locker into `DIRTY/AVAILABLE` state, refunds any unused prepaid wallet balance to the credit card/cash desk, and opens the exit gate.
     * If `unpaid_folio_balance > 0` (e.g., Vitamin Bar smoothies, 30-min overstay fee, or unreturned bathrobe) $\rightarrow$ Turnstile LCD prompts instant Contactless NFC Credit Card tap right on the turnstile terminal or directs the guest to the cashier desk.

---

### 3.3 Local Bolu Resident Wellness Memberships (*Yıllık / 6 Aylık Kulüp Üyeliği*)

Modeled after **TAC Club Assistant**, **Core by Premier**, and **ElektraWeb Üyelik Modülü**, tailored to local Bolu/Düzce/Ankara residents:

1. **Membership Tier & Access Matrix**:
   * **Gold Full Thermal & Fitness (Annual / 6-Month)**: Unlimited 7-day access to thermal pools, saunas, hammam, and fitness center + 10% discount on spa treatments and F&B.
   * **Off-Peak / Weekday Daylight Membership (*Hafta İçi Gündüz Üyeliği*)**: Valid Monday–Friday `08:00–17:00` only (excluding public holidays). Turnstiles automatically reject entry at `17:01` or on Saturdays unless the member pays a single-day upgrade differential.
   * **Family Membership (*Aile Üyeliği*)**: Primary member + Spouse + Children under 18, sharing a unified contract billing schedule and family guest-pass pool.
2. **Contract Freeze Engine (*Üyelik Dondurma Kuralları*)**:
   * Each membership tier defines hard statutory parameters:
     * `max_freeze_days_per_contract`: e.g., `45 days` for Annual, `15 days` for 6-Month.
     * `max_freeze_requests_count`: e.g., maximum `3 separate freeze splits` per year.
     * `min_freeze_duration_days`: e.g., minimum `7 consecutive days` per request (prevents members from freezing every Mon–Thu and unfreezing every weekend!).
   * **Medical / Pregnancy / Military Exception Override**: Uploading a physician report (*Heyet/İstirahat Raporu*) allows the Spa Director to execute an **Administrative Medical Freeze** outside standard quota limits.
   * **Automated Contract End-Date Extension**: When a member freezes from `2026-07-01` to `2026-07-20` (`20 days`), the system automatically shifts `contract_end_date` forward by `+20 days`, suspends RFID turnstile access during the freeze window (or immediately auto-unfreezes and recalculates if the member shows up early and confirms early reactivation at the kiosk), and optionally shifts recurring billing dates.
3. **Companion Guest Pass Allowance (*Misafir Giriş Hakkı*) & Installment Billing**:
   * Annual contracts include a digital ledger of complimentary **Companion Guest Passes** (e.g., `10 Weekday Guest Passes + 4 Weekend Guest Passes`). Members generate a one-time QR code in the Panoptesh Mobile App for their visiting friend, which converts into a linked day-pass wristband at reception upon TCKN registration.
   * **Recurring Auto-Billing**: Supports upfront lump-sum payment (with Turkish bank credit card 6–9 installment *Taksit* integration) or monthly tokenized recurring auto-charge with automated dunning (`Day +1` SMS reminder, `Day +5` Turnstile Soft-Warning, `Day +7` Turnstile Access Suspension until arrears are cleared).

---

### 3.4 Heated Stone Loungers (*Sıcak Taş Yatak*), Relaxation Suites & Poolside Cabana Rentals

1. **Heated Stone Loungers (*Termal Sıcak Taş Yataklar / Tepidarium Loungers*)**:
   * Numbered heated marble ergonomic loungers (`Lounger #T-01` to `#T-24`) around the thermal relaxation atrium can be reserved in **Hourly** or **Half-Day (4-Hour)** blocks.
   * Each lounger features an integrated **Low-Power NFC Tap Pad & RGB Status LED Halo**:
     * `Green LED`: Available for instant tap-and-rent via wristband (`150 TL / hour` auto-charged to folio).
     * `Amber LED`: Reserved for an upcoming guest within 15 minutes.
     * `Blue LED`: Actively occupied by assigned guest wristband; integrated low-voltage heating relay boosts surface temperature from standby `32°C` to therapeutic `39°C`.
2. **Private Family Thermal Suites (*Özel Aile Banyoları*) & Poolside Cabanas**:
   * Visual interactive SVG floorplan booking (` Half-Day Morning 09:00–13:30`, `Half-Day Afternoon 14:30–19:00`, `Full Day`, or `2-Hour Private Family Thermal Suite`).
   * **IoT & F&B Service Integration**:
     * Upon check-in to a Private Family Thermal Bath, Panoptesh triggers the BMS motorized valve to fill the marble tub with fresh `39°C` virgin thermal spring water and starts a countdown timer; 15 minutes before slot expiration, a gentle chime and wall display notify the family.
     * Each Cabana and Family Suite includes a **Physical Waterproof F&B Call Button + QR Menu** linked directly to the Vitamin Bar POS (`Cabana #C-04 Calling`), routing detox juices, herbal teas, or fruit platters directly to the guest's wristband folio.

---

## Section 4: Spa Retail, Back-Bar Cabin Consumption (*Kabin Ürün Sarfiyatı*), Progressive Therapist Commissions & Yield Management

### 4.1 Back-Bar Cabin BOM Deduction (*Kabin Ürün Sarfiyatı*) vs Retail Boutique Inventory

A chronic source of financial leakage in hotel spas and thermal centers is uncontrolled consumption—or pilferage—of expensive massage oils, aromatherapy essences, clinical facial serums, and natural peloid muds. Benchmarking **Springer-Miller SpaSoft**, **Zenoti**, and **Core by Premier**, Panoptesh implements a strict **Dual-Ledger Multi-Depot Inventory Architecture**:

#### A. Multi-Depot Topology
1. **Main Hotel Central Store (`MAIN_STORE`)**: Bulk barrels of peloid mud (50 kg drums), 5-liter professional cabin oils, and wholesale cases of retail cosmetics.
2. **Spa Retail Boutique (`SPA_RETAIL_BOUTIQUE`)**: Barcode-scanned consumer-packaged items (`50 ml`, `100 ml`, `200 ml` boxed bottles, natural thermal soaps, home peloid masks, branded bathrobes) sold at POS with `20% KDV` and eligible for therapist retail upsell commission.
3. **Spa Back-Bar Satellite Depots (`CABIN_CLUSTER_A_DEPOT`, `HAMMAM_DEPOT`, `PELOID_CLINIC_DEPOT`)**: Internal consumption stock measured in base fractional units (`milliliters [ml]`, `grams [g]`, `single-use pieces [pcs]`).

#### B. Treatment Recipe Bill of Materials (BOM) Auto-Depletion Engine
Every spa treatment, hammam ritual, and clinical balneotherapy modality is linked to a mandatory **Standard Treatment BOM (`spa_service_bom`)** with optional guest customization modifiers:

| Treatment / Service Name | Duration | Standard Back-Bar BOM Components | Unit Depletion | Dynamic Modifier / Choice Hook |
| :--- | :---: | :--- | :---: | :--- |
| **Signature Aromatherapy Massage** | 60 min | • Sweet Almond Carrier Oil<br>• Essential Oil Blend (Guest Choice)<br>• Disposable Face Cradle Cover & Slippers | `45 ml`<br>`3 ml`<br>`1 set` | Therapist selects *Lavender*, *Eucalyptus*, or *Bergamot* on Cabin Tablet $\rightarrow$ deducts specific SKU |
| ** Sultan's Traditional Hammam (*Kese-Köpük*)** | 45 min | • Traditional Raw Silk *Kese* Mitt (Single-Use)<br>• Natural Olive Oil Laurel Soap Flakes<br>• Disposable Wet-Zone Peshtemal Liner | `1 pc`<br>`85 g`<br>`1 pc` | If upgraded to *Coffee/Sea-Salt Scrub*, swaps BOM to deduct `120 g` Arabica Scrub |
| **Clinical Peloid Mud Full Pack** | 30 min | • Certified Bolu Thermal Peloid Mud<br>• Biodegradable Paraffin-PE Thermal Wrap Sheet | `2,500 g`<br>`1 sheet` | Local Knee/Lumbar Pack deducts `1,200 g` instead of `2,500 g` |
| **Anti-Aging Collagen Facial** | 75 min | • Micellar Cleanser (`5 ml`) + Enzyme Peel (`8 g`)<br>• Pure Collagen Ampoule (`1 vial`) + Hydro-Mask (`1 pc`) | Multi-SKU | Scans Lot/Expiry barcode of Collagen Ampoule into guest chart |

#### C. Theoretical vs Actual Dispenser Scale Audit (*Zayi ve Sarfiyat Fark Analizi*)
At the end of each week or month, the Spa Supervisor weighs open back-bar cabin bottles on a Bluetooth digital gram scale (converting net weight via product specific gravity $\rho$, e.g., almond oil $\rho = 0.915\text{ g/ml}$) and records physical counts:
* **Theoretical Depletion**: $\sum (\text{Completed Sessions of Modality } m \times \text{BOM Quantity}_{m,i})$
* **Actual Depletion**: $\text{Opening Stock}_i + \text{Transfers In}_i - \text{Closing Weighed Stock}_i$
* **Variance Flag**: Any variance $> \pm 8\%$ automatically flags the specific Cabin Cluster and Therapist Shift for overuse/spillage review and posts an approved Cost-of-Goods-Sold (COGS) adjustment journal to the USALI Spa Department P&L.

---

### 4.2 5-Tier Progressive Therapist Commission, Fatigue Load & Gratuity Engine

Unlike simple flat-percentage commission tools, luxury thermal resorts employ a diverse clinical and wellness workforce (FTR Physiotherapists, Balinese/Thai Master Therapists, Traditional Hammam *Tellak / Natır* Attendants, Aesthetician Specialists). Panoptesh implements a **5-Tier Progressive Commission & Payroll Formula**:

$$\text{Total Earnings}_T = \text{Base Salary}_T + \sum_{s \in \text{Sessions}} \left( C_{\text{modality}}(s) \cdot M_{\text{tier}}(\text{Util}_T) + B_{\text{requested}}(s) \right) + C_{\text{retail}}(T) + G_{\text{pool}}(T)$$

1. **Tier 1 — Base Hourly / Monthly Statutory Salary + Ergonomic Fatigue Point Cap**:
   * Every treatment is assigned an **Ergonomic Fatigue Weight (`1.0` to `3.5` points)**:
     * Facial / Paraffin / Pressotherapy = `1.0 pt`
     * Swedish / Aromatherapy 60m = `2.0 pts`
     * Deep Tissue / Sports Massage 90m = `3.5 pts`
     * Hammam *Kese-Köpük* on hot humid marble = `2.5 pts`
   * The scheduler enforces a hard daily physiological cap (e.g., `Max 14.0 Fatigue Points / Shift`) and mandatory `15-minute hydration cooldown` after `5.0 consecutive points` in the 40°C Hammam zone.
2. **Tier 2 — Modality Difficulty & Skill Matrix Base Commission $C_{\text{modality}}(s)$**:
   * Each service defines either a **Fixed Monetary Bounty** (e.g., `180 TL` per Hammam Kese-Köpük) or a **Net Service Revenue Percentage** (e.g., `8%` for standard massage, `12%` for specialized Thai/Shiatsu/Osteopathic manual therapy).
   * *Important Discount Protection Rule*: When a hotel guest uses a `20% Early-Bird Voucher` or a Timeshare Owner uses a bundled package credit, the therapist's commission base is calculated on the **Standard Benchmark Tariff (`commissionable_base_price`)**, ensuring therapists never treat discounted or timeshare-owner guests as "second-class" appointments!
3. **Tier 3 — Monthly Utilization & Revenue Bracket Multiplier $M_{\text{tier}}(\text{Util}_T)$**:
   * Rewards high monthly productivity without sacrificing quality (gated by a minimum Guest Rating $\ge 4.6 / 5.0$):
     * **Bracket Bronze** ($< 55\%$ Booked Utilization or $< 150,000\text{ TL}$ Monthly Service Revenue): $1.00\times$ Base Commission.
     * **Bracket Silver** ($55\%\text{–}74.9\%$ Utilization): $1.15\times$ Retroactive or Marginal Multiplier.
     * **Bracket Gold** ($\ge 75\%$ Utilization and Zero Unexcused Late Starts): $1.30\times$ Multiplier.
4. **Tier 4 — Requested / Preferred Therapist Premium (*"İsme Özel Terapist Farkı"*) $B_{\text{requested}}(s)$**:
   * When a repeat guest or club member explicitly requests a specific therapist by name (*"Bana mutlaka Wayan Hanım veya Hasan Usta gelsin"*):
     * Booking is tagged `selection_type = 'REQUESTED_BY_NAME'` (as opposed to `'GENDER_PREFERENCE_ONLY'` or `'AUTO_ASSIGNED'`).
     * The system optionally applies a **Preferred Therapist Surcharge** (e.g., `+250 TL` on the guest bill) or splits an internal request bonus (`70%` directly to the therapist, `30%` to house revenue), incentivizing therapists to build loyal repeat clientele.
5. **Tier 5 — Chair-Side / Lounge Retail Upsell Commission $C_{\text{retail}}(T)$**:
   * During post-treatment tea service in the relaxation lounge, the therapist uses the **Panoptesh Sense Tablet** to build a personalized **Home-Care Prescription Cart** (e.g., *Bolu Peloid Home Joint Cream + Lavender Pillow Mist*).
   * When the guest taps their wristband to approve or buys the recommended items at the boutique within **72 hours** (even via the mobile app before hotel check-out!), the recommending therapist receives a progressive **10%–15% Retail Commission**.

---

### 4.3 Dynamic Spa Yield Pricing & Turkish Hammam (*Göbek Taşı*) Multi-Attendant Scheduler

#### A. Dynamic Spa Yield Management Engine
In thermal resort hotels, spa demand follows a rigid U-shaped or late-afternoon spike: between `10:00 and 13:30`, cabins sit at `25%` occupancy while guests are at breakfast or walking in the pine forest; between `16:00 and 19:30` (after returning from outdoor excursions or pools), cabin demand exceeds `110%`.
* **Automated Time-of-Day & Cabin Occupancy Yield Matrix**:
  * **Morning Vitality Window (`09:00–12:30`)**: Automatically prices treatments at **$-20\%$ Off-Peak Yield Rate** (*Sabah İndirimi*) on the guest mobile app and in-room TV portal to shift price-sensitive guests into morning slots.
  * **Shoulder Window (`12:30–15:30`)**: Standard Base Rack Tariff (`100%`).
  * **Peak Sunset Window (`15:30–19:30`)**: When real-time cabin utilization for a given hour crosses `75%`, dynamic yield rules automatically deactivate promotional coupons/discounts and apply a **$+10\%$ to $+15\%$ Peak Demand Tariff** for last-minute bookings.

#### B. Traditional Turkish Hammam (*Göbek Taşı*) Multi-Attendant Throughput Scheduler
Standard spa schedulers treat a treatment room as a `1-to-1` exclusive lock (`1 Room = 1 Guest`). A traditional Turkish Hammam operates on a **Shared Heated Octagonal Marble Platform (*Göbek Taşı*) + Perimeter Marble Wash Basins (*Kurna*)** topology:
* **Multi-Capacity Sub-Zone Modeling**:
  * The Men's Hammam (*Erkekler Hamamı*) and Women's Hammam (*Bayanlar Hamamı*) each model their central *Göbek Taşı* as a **Multi-Slot Resource Pool** (e.g., `6 Concurrent Scrub Slots: GT-M1 through GT-M6`) plus `2 Private VIP Pasha/Sultan Halvet Rooms`.
* **3-Phase Pipelined Hammam Workflow**:
  1. **Phase 1 — Perspiration & Softening (*Terleme*, `15 min`)**: Guest enters the warm room and rests on the heated marble; requires *Göbek Taşı* ambient capacity (`Max 15 guests`), **0 minutes of Attendant (*Tellak/Natır*) labor**.
  2. **Phase 2 — Exfoliation & Foam Massage (*Kese ve Köpük*, `25 min`)**: Locks `1 Attendant` + `1 Dedicated Göbek Taşı Scrub Slot (GT-M1)` + `1 Kurna Wash Basin`.
  3. **Phase 3 — Rinse & Camekan Cooling (*Durulama ve Soğukluk Dinlenme*, `15 min`)**: Releases the Attendant and Scrub Slot immediately at minute 40 so the attendant can rinse the marble (`3-min buffer`) and start the next guest on `GT-M1` at minute 43, while the first guest relaxes in the *Camekan* lounge with complimentary *Şerbet / Ayran*!
* **Throughput Impact**: Pipelining Phase 1 and Phase 3 outside the Attendant's active lock increases *Tellak/Natır* daily session throughput from `7 sessions/day` to `12–13 sessions/day` without rushing the guest's 55-minute total hammam experience.

---

## Section 5: Fitness Center, Reformer Pilates/Yoga Studios, Sports Courts, 30+ Reports & PostgreSQL Schemas

### 5.1 Fitness Center, InBody/Tanita Integration & Personal Training (PT)

1. **InBody (270/570/770/970) & Tanita (MC-780MA/MC-980) Biometric Analyzer Integration**:
   * Connects via RS-232/USB-to-REST Bridge or LookinBody Cloud Webhook directly to the guest/member profile.
   * **Captured Biometric Parameters**: Total Weight ($\text{kg}$), Skeletal Muscle Mass ($\text{SMM kg}$), Body Fat Mass ($\text{BFM kg}$), Percent Body Fat ($\text{PBF }\%$), Visceral Fat Level (`1–20`), Total Body Water ($\text{TBW}$), Extracellular Water Ratio ($\text{ECW/TBW}$ edema index—critical for FTR lymphedema and thermal hydrotherapy monitoring!), Basal Metabolic Rate ($\text{BMR kcal}$), and **5-Segmental Lean & Fat Analysis** (Right Arm, Left Arm, Trunk, Right Leg, Left Leg).
   * **Longitudinal Trend Chart**: Renders multi-visit progress graphs in the Panoptesh Guest App and prints a branded Turkish/English Body Composition Assessment Sheet.
2. **Reformer Pilates, Aerial Yoga & Group Studio Visual Slot Map**:
   * Unlike generic headcount classes, Reformer Pilates Studios (`8 to 12 Reformer Carriages`) and Indoor Cycling Studios allow members to pick their **Exact Apparatus Position on a Visual Studio Floorplan** (e.g., *Reformer #R-03 — Front Row by Mirror*, or *#R-08 — Near Window*), recording carriage spring tension preferences (`Red/Blue/Yellow springs`) and headrest height on the instructor's tablet.
   * **Automated Waitlist Escalation**: When a full class has a cancellation $> 2\text{ hours}$ before start, the system sends a priority WhatsApp/Push claim link to Waitlist #1 (`15-minute exclusive claim window`) before cascading to Waitlist #2.
3. **Outdoor Tennis, Mini-Football, Basketball & Padel Court Reservations with Automated BMS Floodlight Relay**:
   * Guests and members book outdoor courts in `60-minute` or `90-minute` slots via mobile app or sports desk, including optional racket/ball rental and floodlight fee (*Aydınlatma Ücreti*).
   * **Zero-Waste BMS Floodlight Automation (BACnet/IP & Modbus TCP)**:
     * Panoptesh calculates local Bolu civil twilight/sunset times daily via astronomical formula (or reads outdoor lux sensor $< 150\text{ lux}$).
     * When a paid court booking is active after dusk **AND** the guest checks in by tapping their RFID wristband at the court gate turnstile:
       * `T - 5 min` (or upon gate tap): Energizes Modbus Relay for that specific court's LED floodlights (`100% Match Lux`).
       * `T_end + 5 min`: Dims floodlights to `20% Safety Exit Lux` so players can gather their belongings safely.
       * `T_end + 10 min`: Cuts relay to `0% OFF` (unless a back-to-back booking is checked in), eliminating the #1 energy waste in resort sports facilities (staff forgetting 12 kW stadium floodlights turned on all night).

---

### 5.2 Comprehensive Catalog of 32 Spa, Balneotherapy & Wellness Operational Reports

| Report ID | Report Name (TR / EN) | Primary Audience | Key Metrics, Dimensions & Operational Purpose |
| :--- | :--- | :--- | :--- |
| `SPA-REP-01` | **Daily Master Therapist & Cabin Schedule Matrix** (*Günlük Terapist ve Kabin Çizelgesi*) | Spa Reception / Shift Lead | 15-min Gantt grid, cabin assignments, prep buffers, VIP flags, therapist fatigue points. |
| `SPA-REP-02` | **RevPATH & Cabin Utilization Heatmap** (*Kabin Doluluk ve Saatlik Gelir Isı Haritası*) | Spa Director / GM | Revenue per Available Treatment Hour (RevPATH) by hour of day (`09:00–22:00`) and cabin type. |
| `SPA-REP-03` | **Therapist 5-Tier Commission & Gratuity Payroll Register** (*Terapist Prim Hakediş Raporu*) | HR / Payroll / Finance | Base sessions, modality difficulty weights, utilization tier multiplier, requested bonuses, retail commission. |
| `SPA-REP-04` | **Requested vs Auto-Assigned Therapist Ratio** (*İsme Özel Terapist Tercih Analizi*) | Spa Director | % of bookings where therapist was requested by name vs auto-routed; repeat guest retention rate. |
| `SPA-REP-05` | **Back-Bar Theoretical BOM vs Physical Weigh-Out Variance** (*Kabin Sarfiyat ve Zayi Fark Raporu*) | Cost Control / Purchasing | Expected ml/g consumed per BOM vs actual scale weigh-out; flags high-variance cabins/SKUs. |
| `SPA-REP-06` | **Retail-to-Service Conversion & Chair-Side Upsell Ratio** (*Terapist Ürün Satış Dönüşüm Raporu*) | Spa Director / Boutique | Retail TL sold per treatment guest (`Retail % of Total Spa Revenue`) per therapist. |
| `SPA-REP-07` | **Ministry of Health Balneotherapy Cure Registry** (*Sağlık Bakanlığı Kaplıca Kür Kayıt Defteri*) | Chief FTR Physician / Gov | Statutory log of all prescribed cures, attending physician, ICD-10 codes, and completed sessions. |
| `SPA-REP-08` | **Daily Pre-Session Vital Signs Hold & Adverse Reaction Log** (*Tansiyon Red ve Termal Kriz Kaydı*) | Medical Director / Nursing | Patients blocked at nurse station due to BP/HR out-of-range; thermal bath reactions logged. |
| `SPA-REP-09` | **Contraindication RFID Turnstile Block Audit Trail** (*Kontrendikasyon Turnike Engelleme Kaydı*) | Medical Director / Risk | Real-time log of high-risk patients who attempted to tap into prohibited $>40^\circ\text{C}$ pools or saunas. |
| `SPA-REP-10` | **Peloid Mud Batch, Temperature & Daily Consumption Ledger** (*Peloid Çamur Parti ve Tonaj Raporu*) | Balneotherapy Supervisor | Tracks peloid batch certificates, heating vat temperatures ($42\text{–}45^\circ\text{C}$), and daily kg consumed. |
| `SPA-REP-11` | **FTR Clinical Outcome & ROM Improvement Aggregate Report** (*FTR Tedavi Başarı ve EHA Kazanım*) | Chief FTR Physician | Average VAS pain reduction and joint ROM degree gains by ICD-10 group across 14-day cures. |
| `SPA-REP-12` | **Smart Locker Anti-Clustering & Bank Utilization Telemetry** (*Akıllı Dolap Dağılım ve Yoğunluk*) | Facility Ops / IT | Verifies spatial dispersion across locker banks `A–H`, peak occupancy %, and offline/faulty locks. |
| `SPA-REP-13` | **Overnight Unclaimed / Forced-Open Locker Security Audit** (*Gece Açık Kalan / Müdahale Edilen Dolaplar*) | Security / Duty Manager | Lockers still occupied at `23:00` closing plus master-key override audit trail with witness signatures. |
| `SPA-REP-14` | **Day-Pass Revenue, Segment Mix & Overstay Surcharge Report** (*Günübirlik Giriş ve Süre Aşımı*) | Revenue Manager / FO | Weekday/Weekend/Holiday day-pass volume, family bundles, average wallet spend, overstay fees. |
| `SPA-REP-15` | **Real-Time Wet-Zone Headcount & Pool Capacity Compliance** (*Islak Alan Anlık Kişi Sayısı*) | Lifeguard Lead / Ops | Live in/out turnstile delta per gender zone vs maximum safe bather load. |
| `SPA-REP-16` | **Local Club Membership Active, Expiring & Churn Forecast** (*Kulüp Üyelik Yenileme ve Kayıp Analizi*) | Membership Sales | Active local members, contracts expiring in 30/60/90 days, renewal conversion, visit frequency. |
| `SPA-REP-17` | **Membership Freeze (*Üyelik Dondurma*) & Liability Extension Ledger** | Finance / Membership | Active frozen memberships, remaining freeze quota days, deferred revenue shift across fiscal months. |
| `SPA-REP-18` | **Member Companion Guest Pass Redemption Audit** (*Üye Misafir Hak Kullanım Raporu*) | Membership / Security | Tracks free guest passes redeemed, guest TCKN identities, and upsell conversion to full memberships. |
| `SPA-REP-19` | **Recurring Membership Installment Arrears & Turnstile Block List** (*Geciken Aidat ve Blokaj*) | Accounting | Failed credit card auto-charges, dunning stage, and members suspended at turnstile. |
| `SPA-REP-20` | **Turkish Hammam *Göbek Taşı* Throughput & *Tellak/Natır* Turnaround** (*Hamam Kese-Köpük Verimlilik*) | Hammam Master | Concurrent marble slot occupancy, average scrub duration, idle gaps between consecutive guests. |
| `SPA-REP-21` | **Private Family Thermal Suite (*Özel Aile Banyosu*) Occupancy & F&B Spend** | Spa Manager / F&B | Utilization of private thermal suites, turnaround sanitation compliance, and suite F&B check average. |
| `SPA-REP-22` | **Heated Stone Lounger & Poolside Cabana Rental Yield** (*Sıcak Taş Yatak ve Locası Gelir Raporu*) | Pool & Spa Ops | Hourly/half-day rental revenue per lounger/cabana, NFC tap-to-rent usage, F&B call button response time. |
| `SPA-REP-23` | **Dynamic Yield Pricing Performance & Off-Peak Shift Analysis** (*Dinamik Fiyatlandırma Etki Analizi*) | Revenue Manager | Morning off-peak discount uptake vs afternoon peak surge premium captured. |
| `SPA-REP-24` | **Therapist Ergonomic Fatigue Load & Overtime Safety Compliance** (*Terapist Fiziksel Yük Raporu*) | HR / Occupational Safety | Daily/weekly fatigue point totals per therapist to prevent repetitive strain injury (RSI) and burnout. |
| `SPA-REP-25` | **Group Studio & Reformer Pilates Class Fill Rate & Waitlist Drop-Off** | Fitness Manager | Class occupancy %, apparatus utilization, waitlist-to-booked conversion, late-cancel penalty revenue. |
| `SPA-REP-26` | **Personal Training (PT) Package Liability & Session Depletion Ledger** (*PT Paket Bakiyeleri*) | Fitness / Finance | Sold vs redeemed PT sessions, unearned deferred revenue balance, expiring session alerts. |
| `SPA-REP-27` | **Sports Court Utilization & BMS Floodlight kWh Savings Report** (*Spor Sahaları ve Aydınlatma*) | Chief Engineer / Sports | Court booking hours, evening floodlight relay activation minutes vs manual baseline kWh saved. |
| `SPA-REP-28` | **Thermal Pool & Mikveh/Tub Water Chemistry Regulatory Log** (*Havuz Suyu Klor/pH/Sıcaklık Kaydı*) | Chief Engineer / EHS | Hourly automated/manual readings of Free Chlorine, Combined Chlorine, pH, ORP, and Water Temp. |
| `SPA-REP-29` | **UHF RFID Towel, Pestemal & Bathrobe Loss / Unreturned Deposit Report** (*Havlu ve Bornoz Kayıp*) | Housekeeping / Laundry | Issued vs chute-returned textiles per guest wristband; automatic unreturned item charges posted. |
| `SPA-REP-30` | **Predictive Spa Linen & Wet-Zone Towel Demand Forecast (Next 72 Hours)** | Laundry Manager | Projects exact count of large sheets, face cradle covers, bathrobes, and towels needed by hour. |
| `SPA-REP-31` | **Timeshare Owner (*Devremülk*) vs Hotel Guest vs Day-Pass Spa Cross-Spend** | Executive Committee | Compares per-capita spa/FTR capture rate and wallet share across all 4 property guest segments. |
| `SPA-REP-32` | **3-Way Split Folio Settlement & SGK/Insurance Claim Reconciliation** | Finance / Medical Billing | Reconciles invoices split across SGK/Private Health Insurance, Room Folio, and Wristband Wallet. |

---

### 5.3 Enterprise PostgreSQL DDL Schema (`panoptesh_spa_balneo_emr`)

Below is the production-grade PostgreSQL schema powering the Clinical Balneotherapy EMR, Smart Locker Anti-Clustering Engine, Multi-Resource Spa/Hammam Scheduler, Back-Bar BOM Inventory, and 5-Tier Commission Suite:

```sql
-- =====================================================================================
-- PANOPTESH HOTEL & TIMESHARE PLATFORM: SPA, BALNEOTHERAPY EMR & SMART LOCKER SCHEMA
-- Target DBMS: PostgreSQL 16+ (with btree_gist for exclusion constraints)
-- =====================================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- -------------------------------------------------------------------------------------
-- 1. CLINICAL BALNEOTHERAPY & FTR EMR TABLES (Kaplıcalar Yönetmeliği Compliant)
-- -------------------------------------------------------------------------------------

CREATE TABLE spa_clinical_encounters (
    encounter_id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    guest_id                UUID NOT NULL,
    stay_folio_id           UUID,
    wristband_uid           VARCHAR(64),
    attending_physician_id  UUID NOT NULL, -- Must hold FTR or Hydroclimatology license
    encounter_type          VARCHAR(32) NOT NULL CHECK (encounter_type IN ('INITIAL_INTAKE', 'MID_CURE_REVIEW', 'THERMAL_CRISIS_EVAL', 'DISCHARGE_SUMMARY')),
    icd10_primary_code      VARCHAR(16) NOT NULL, -- e.g., 'M17.0', 'M51.1', 'M79.7'
    icd10_secondary_codes   TEXT[] DEFAULT '{}',
    cardiovascular_risk     VARCHAR(16) NOT NULL DEFAULT 'LOW' CHECK (cardiovascular_risk IN ('LOW', 'MODERATE', 'HIGH', 'CONTRAINDICATED')),
    contraindication_flags  JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Example: {"uncontrolled_htn": false, "open_wound": false, "pregnancy": false, "varicose_severe": true}
    max_allowed_water_temp_c NUMERIC(4,1) NOT NULL DEFAULT 42.0,
    max_bath_duration_min   INT NOT NULL DEFAULT 20,
    requires_daily_vitals   BOOLEAN NOT NULL DEFAULT TRUE,
    sauna_steam_allowed     BOOLEAN NOT NULL DEFAULT TRUE,
    cold_plunge_allowed     BOOLEAN NOT NULL DEFAULT TRUE,
    clinical_notes          TEXT,
    digital_signature_hash  VARCHAR(256),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE spa_anatomical_body_annotations (
    annotation_id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    encounter_id            UUID NOT NULL REFERENCES spa_clinical_encounters(encounter_id) ON DELETE CASCADE,
    body_view               VARCHAR(24) NOT NULL CHECK (body_view IN ('ANTERIOR', 'POSTERIOR', 'LATERAL_LEFT', 'LATERAL_RIGHT', 'SPINE_DETAIL', 'HANDS_FEET')),
    anatomical_region_code  VARCHAR(64) NOT NULL, -- e.g., 'KNEE_RIGHT', 'LUMBAR_L4_L5', 'CERVICAL_C5_C6'
    annotation_type         VARCHAR(32) NOT NULL CHECK (annotation_type IN ('PAIN_ZONE', 'TRIGGER_POINT', 'MUSCLE_SPASM', 'JOINT_ROM', 'SURGICAL_SCAR', 'DERM_LESION')),
    svg_Normalized_coords   JSONB NOT NULL, -- {"x": 0.442, "y": 0.718, "radius": 0.035}
    pain_vas_score          INT CHECK (pain_vas_score BETWEEN 0 AND 10),
    spasm_ashworth_grade    INT CHECK (spasm_ashworth_grade BETWEEN 0 AND 4),
    rom_movement_name       VARCHAR(64), -- e.g., 'FLEXION', 'EXTENSION', 'ABDUCTION'
    rom_active_deg_day1     NUMERIC(5,1),
    rom_passive_deg_day1    NUMERIC(5,1),
    rom_active_deg_discharge NUMERIC(5,1),
    rom_passive_deg_discharge NUMERIC(5,1),
    block_peloid_contact    BOOLEAN NOT NULL DEFAULT FALSE,
    notes                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE spa_thermal_cure_prescriptions (
    prescription_id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    encounter_id            UUID NOT NULL REFERENCES spa_clinical_encounters(encounter_id),
    guest_id                UUID NOT NULL,
    cure_name               VARCHAR(120) NOT NULL, -- e.g., '14 Günlük Gonartroz Peloid ve Balneoterapi Kürü'
    start_date              DATE NOT NULL,
    end_date                DATE NOT NULL,
    total_cure_days         INT NOT NULL CHECK (total_cure_days BETWEEN 3 AND 30),
    prescription_status     VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (prescription_status IN ('DRAFT', 'ACTIVE', 'PAUSED_THERMAL_REACTION', 'COMPLETED', 'CANCELLED')),
    sgk_report_reference_no VARCHAR(64),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE spa_cure_prescription_items (
    item_id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    prescription_id         UUID NOT NULL REFERENCES spa_thermal_cure_prescriptions(prescription_id) ON DELETE CASCADE,
    service_id              UUID NOT NULL, -- Links to Peloid, Mineral Tub, Underwater Jet, Electrotherapy
    target_anatomical_zones TEXT[] NOT NULL,
    prescribed_temp_c       NUMERIC(4,1),
    day_1_to_3_duration_min INT NOT NULL DEFAULT 10,
    day_4_plus_duration_min INT NOT NULL DEFAULT 15,
    total_sessions_ordered  INT NOT NULL,
    sessions_completed      INT NOT NULL DEFAULT 0,
    frequency_pattern       VARCHAR(32) NOT NULL DEFAULT 'DAILY_EXCEPT_SUNDAY',
    mandatory_rest_after_min INT NOT NULL DEFAULT 20,
    special_parameters_json JSONB DEFAULT '{}'::jsonb -- e.g., {"tens_hz": 80, "jet_pressure_bar": 1.5}
);

CREATE TABLE spa_patient_vital_checks (
    vital_check_id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guest_id                UUID NOT NULL,
    encounter_id            UUID REFERENCES spa_clinical_encounters(encounter_id),
    recorded_by_staff_id    UUID NOT NULL,
    check_stage             VARCHAR(16) NOT NULL CHECK (check_stage IN ('PRE_SESSION', 'POST_SESSION', 'EMERGENCY')),
    systolic_bp_mmhg        INT NOT NULL,
    diastolic_bp_mmhg       INT NOT NULL,
    heart_rate_bpm          INT NOT NULL,
    spo2_percent            NUMERIC(4,1),
    body_temp_c             NUMERIC(4,1),
    clearance_status        VARCHAR(24) NOT NULL CHECK (clearance_status IN ('PASSED', 'HELD_HYPERTENSION', 'HELD_HYPOTENSION', 'HELD_Tachycardia', 'HELD_FEVER', 'PHYSICIAN_OVERRIDE')),
    valid_until_ts          TIMESTAMPTZ NOT NULL, -- Typically recorded_at + INTERVAL '180 minutes'
    recorded_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------------------------------
-- 2. SMART LOCKER ANTI-CLUSTERING & RFID WRISTBAND ACCESS CONTROL TABLES
-- -------------------------------------------------------------------------------------

CREATE TABLE spa_smart_lockers (
    locker_id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    gender_zone             VARCHAR(16) NOT NULL CHECK (gender_zone IN ('MALE', 'FEMALE', 'FAMILY_VIP', 'KIDS')),
    corridor_bank_code      VARCHAR(16) NOT NULL, -- e.g., 'BANK_A', 'BANK_B' ... 'BANK_H'
    locker_display_number   VARCHAR(24) NOT NULL, -- e.g., 'C-142'
    horizontal_col_index    INT NOT NULL,         -- 1..50 within bank for spatial distance calc
    vertical_tier           VARCHAR(12) NOT NULL CHECK (vertical_tier IN ('UPPER', 'MIDDLE', 'LOWER')),
    is_ada_accessible       BOOLEAN NOT NULL DEFAULT FALSE,
    is_vip_xl               BOOLEAN NOT NULL DEFAULT FALSE,
    hardware_controller_ip  INET,
    gantner_lock_address    VARCHAR(64) NOT NULL,
    operational_status      VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (operational_status IN ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_ORDER', 'CLEANING')),
    current_wristband_uid   VARCHAR(64),
    last_assigned_at        TIMESTAMPTZ,
    last_unlocked_at        TIMESTAMPTZ,
    UNIQUE (property_id, locker_display_number)
);

CREATE INDEX idx_smart_lockers_alloc ON spa_smart_lockers (property_id, gender_zone, operational_status, corridor_bank_code, horizontal_col_index);

CREATE TABLE spa_wristband_sessions (
    wristband_session_id    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    wristband_uid           VARCHAR(64) NOT NULL,
    guest_id                UUID,
    guest_segment           VARCHAR(24) NOT NULL CHECK (guest_segment IN ('HOTEL_GUEST', 'TIMESHARE_OWNER', 'CLUB_MEMBER', 'DAY_PASS', 'MEDICAL_CURE_OUTPATIENT')),
    master_wallet_session_id UUID REFERENCES spa_wristband_sessions(wristband_session_id),
    assigned_locker_id      UUID REFERENCES spa_smart_lockers(locker_id),
    pass_tariff_code        VARCHAR(32),
    entry_turnstile_ts      TIMESTAMPTZ,
    expected_exit_ts        TIMESTAMPTZ, -- For 3-hour timed passes
    actual_exit_ts          TIMESTAMPTZ,
    deposit_collected_try   NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    prepaid_wallet_balance  NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    spending_limit_try      NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    thermal_access_policy   JSONB NOT NULL DEFAULT '{"allow_40c_pool": true, "allow_sauna": true, "requires_fresh_vitals": false}'::jsonb,
    session_state           VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (session_state IN ('ACTIVE', 'EXITED_SETTLED', 'LOST_REPORTED', 'FORCED_LOCK'))
);

-- -------------------------------------------------------------------------------------
-- 3. LOCAL CLUB MEMBERSHIPS & CONTRACT FREEZE (ÜYELİK DONDURMA) LEDGER
-- -------------------------------------------------------------------------------------

CREATE TABLE spa_club_memberships (
    membership_id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    primary_guest_id        UUID NOT NULL,
    membership_tier_code    VARCHAR(32) NOT NULL, -- 'ANNUAL_GOLD', 'SIX_MONTH_FULL', 'WEEKDAY_DAYLIGHT', 'FAMILY_ANNUAL'
    contract_start_date     DATE NOT NULL,
    original_end_date       DATE NOT NULL,
    effective_end_date      DATE NOT NULL,        -- Dynamically extended by approved freezes
    allowed_days_mask       CHAR(7) NOT NULL DEFAULT '1111111', -- Mon..Sun bitmask
    allowed_time_start      TIME NOT NULL DEFAULT '07:00',
    allowed_time_end        TIME NOT NULL DEFAULT '22:30',
    max_freeze_days_quota   INT NOT NULL DEFAULT 45,
    used_freeze_days        INT NOT NULL DEFAULT 0,
    max_freeze_splits       INT NOT NULL DEFAULT 3,
    used_freeze_splits      INT NOT NULL DEFAULT 0,
    companion_passes_total  INT NOT NULL DEFAULT 10,
    companion_passes_used   INT NOT NULL DEFAULT 0,
    auto_billing_token_id   VARCHAR(128),
    membership_status       VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (membership_status IN ('ACTIVE', 'FROZEN', 'ARREARS_SUSPENDED', 'EXPIRED', 'TERMINATED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE spa_membership_freezes (
    freeze_id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    membership_id           UUID NOT NULL REFERENCES spa_club_memberships(membership_id) ON DELETE CASCADE,
    freeze_reason           VARCHAR(32) NOT NULL CHECK (freeze_reason IN ('STANDARD_VACATION', 'MEDICAL_REPORT', 'PREGNANCY', 'MILITARY_SERVICE')),
    counts_against_quota    BOOLEAN NOT NULL DEFAULT TRUE,
    freeze_start_date       DATE NOT NULL,
    freeze_end_date         DATE NOT NULL,
    days_frozen             INT GENERATED ALWAYS AS (freeze_end_date - freeze_start_date + 1) STORED,
    medical_doc_url         TEXT,
    approved_by_user_id     UUID,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (freeze_end_date >= freeze_start_date)
);

-- -------------------------------------------------------------------------------------
-- 4. MULTI-RESOURCE SCHEDULING, BACK-BAR BOM & 5-TIER THERAPIST COMMISSIONS
-- -------------------------------------------------------------------------------------

CREATE TABLE spa_services_catalog (
    service_id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    service_code            VARCHAR(32) NOT NULL UNIQUE,
    service_name_tr         VARCHAR(150) NOT NULL,
    service_name_en         VARCHAR(150) NOT NULL,
    category                VARCHAR(32) NOT NULL CHECK (category IN ('MASSAGE', 'HAMMAM_SCRUB', 'FACIAL', 'BALNEOTHERAPY', 'PELOIDOTHERAPY', 'FTR_MODALITIES', 'CABANA_LOUNGER', 'PRIVATE_FAMILY_BATH')),
    treatment_duration_min  INT NOT NULL,
    cleanup_buffer_min      INT NOT NULL DEFAULT 15,
    base_price_try          NUMERIC(12,2) NOT NULL,
    commission_base_try     NUMERIC(12,2) NOT NULL, -- Protected benchmark value for therapist commission
    therapist_base_comm_pct NUMERIC(5,2) NOT NULL DEFAULT 8.00,
    therapist_fixed_bounty  NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    ergonomic_fatigue_pts   NUMERIC(4,2) NOT NULL DEFAULT 1.50,
    requires_md_prescription BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE spa_service_bom_items (
    bom_item_id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    service_id              UUID NOT NULL REFERENCES spa_services_catalog(service_id) ON DELETE CASCADE,
    inventory_sku_id        UUID NOT NULL,
    sku_name                VARCHAR(120) NOT NULL,
    source_depot_code       VARCHAR(32) NOT NULL, -- e.g., 'CABIN_CLUSTER_A_DEPOT', 'PELOID_CLINIC_DEPOT'
    standard_qty            NUMERIC(10,3) NOT NULL,
    uom                     VARCHAR(12) NOT NULL CHECK (uom IN ('ml', 'g', 'pcs', 'vial')),
    is_guest_choice_group   BOOLEAN NOT NULL DEFAULT FALSE,
    choice_group_name       VARCHAR(64) -- e.g., 'AROMA_ESSENTIAL_OIL'
);

CREATE TABLE spa_appointments (
    appointment_id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    guest_id                UUID NOT NULL,
    prescription_item_id    UUID REFERENCES spa_cure_prescription_items(item_id),
    service_id              UUID NOT NULL REFERENCES spa_services_catalog(service_id),
    therapist_staff_id      UUID,
    cabin_or_slot_id        UUID NOT NULL, -- Cabin, Hammam Göbek Taşı Slot #1..6, or Reformer #1..12
    secondary_equipment_id  UUID,
    therapist_selection_mode VARCHAR(24) NOT NULL DEFAULT 'AUTO_ASSIGNED'
                            CHECK (therapist_selection_mode IN ('AUTO_ASSIGNED', 'GENDER_ONLY', 'REQUESTED_BY_NAME')),
    requested_surcharge_try NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    yield_multiplier_applied NUMERIC(5,3) NOT NULL DEFAULT 1.000, -- e.g., 0.800 off-peak, 1.150 peak
    final_charged_try       NUMERIC(12,2) NOT NULL,
    treatment_window        TSTZRANGE NOT NULL,
    cabin_lock_window       TSTZRANGE NOT NULL, -- Includes post-session cleanup/UV sanitization buffer
    appointment_status      VARCHAR(24) NOT NULL DEFAULT 'BOOKED'
                            CHECK (appointment_status IN ('BOOKED', 'VITALS_CLEARED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'HOLD_MEDICAL')),
    bom_deducted            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Prevent double-booking the same cabin/slot or the same therapist simultaneously:
    EXCLUDE USING gist (cabin_or_slot_id WITH =, cabin_lock_window WITH &&) WHERE (appointment_status NOT IN ('HOLD_MEDICAL', 'NO_SHOW')),
    EXCLUDE USING gist (therapist_staff_id WITH =, treatment_window WITH &&) WHERE (therapist_staff_id IS NOT NULL AND appointment_status NOT IN ('HOLD_MEDICAL', 'NO_SHOW'))
);

CREATE TABLE spa_therapist_commission_ledger (
    ledger_id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    therapist_staff_id      UUID NOT NULL,
    appointment_id          UUID REFERENCES spa_appointments(appointment_id),
    retail_pos_check_id     UUID,
    earning_type            VARCHAR(32) NOT NULL CHECK (earning_type IN ('MODALITY_BASE', 'UTILIZATION_TIER_BONUS', 'REQUESTED_THERAPIST_FEE', 'RETAIL_UPSELL_COMM', 'GRATUITY_SHARE')),
    commissionable_base_try NUMERIC(12,2) NOT NULL,
    applied_rate_or_mult    NUMERIC(6,3) NOT NULL,
    earned_amount_try       NUMERIC(12,2) NOT NULL,
    fatigue_points_logged   NUMERIC(4,2) NOT NULL DEFAULT 0.00,
    payroll_period_ym       CHAR(7) NOT NULL, -- e.g., '2026-11'
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------------------------------
-- 5. INBODY BIOMETRICS & SPORTS COURT BMS FLOODLIGHT AUTOMATION
-- -------------------------------------------------------------------------------------

CREATE TABLE spa_inbody_assessments (
    assessment_id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    guest_id                UUID NOT NULL,
    analyzer_model          VARCHAR(32) NOT NULL DEFAULT 'INBODY_770',
    measured_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    height_cm               NUMERIC(5,1) NOT NULL,
    weight_kg               NUMERIC(5,2) NOT NULL,
    skeletal_muscle_mass_kg NUMERIC(5,2) NOT NULL,
    body_fat_mass_kg        NUMERIC(5,2) NOT NULL,
    body_fat_pct            NUMERIC(5,2) NOT NULL,
    visceral_fat_level      INT,
    total_body_water_l      NUMERIC(5,2),
    ecw_tbw_edema_ratio     NUMERIC(5,3), -- Normal ~0.360-0.390; critical for lymphedema/FTR tracking
    bmr_kcal                INT,
    segmental_lean_json     JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_hl7_or_json_payload JSONB
);

CREATE TABLE spa_sports_court_bookings (
    court_booking_id        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id             UUID NOT NULL,
    court_code              VARCHAR(32) NOT NULL, -- 'TENNIS_COURT_1', 'MINI_FOOTBALL_1', 'BASKETBALL_1'
    guest_id                UUID NOT NULL,
    booking_window          TSTZRANGE NOT NULL,
    requires_floodlights    BOOLEAN NOT NULL DEFAULT FALSE,
    floodlight_fee_try      NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    bms_modbus_coil_addr    VARCHAR(64) NOT NULL,
    bms_relay_state         VARCHAR(20) NOT NULL DEFAULT 'OFF' CHECK (bms_relay_state IN ('OFF', 'PRE_WARM', 'ON_100_PCT', 'COOLDOWN_20_PCT')),
    gate_wristband_tapped_at TIMESTAMPTZ,
    EXCLUDE USING gist (court_code WITH =, booking_window WITH &&)
);
```

---

### 5.4 Retrospective Architectural Synthesis: Why Panoptesh Outperforms Standalone Spa & Clinic Systems

1. **Closed-Loop Clinical Safety from Physician Desk to Pool Turnstile**: Neither **TAC**, **SpaSoft**, **Pabau**, nor **ElektraWeb** bridges the gap between an FTR Physician's clinical consultation and wet-zone hardware access control. In Panoptesh, diagnosing a 68-year-old guest with *Uncontrolled Stage 2 Hypertension* or *Post-Surgical Knee Incision* (`spa_clinical_encounters`) instantaneously programs their MIFARE Desfire wristband policy (`thermal_access_policy`), blocking entry to the `41°C` thermal pool and `90°C` sauna while requiring a fresh `<180-minute` nurse blood pressure check (`spa_patient_vital_checks`) before the Peloid Cabin door unlocks.
2. **Zero-Congestion Changing Rooms via Spatial-Temporal Locker Math**: By replacing naive sequential or random locker assignment with the **4-Factor Spatial-Temporal Penalty Function**, Panoptesh guarantees that simultaneous check-ins within a 10-minute window are distributed across separate locker corridors (`Bank A` $\rightarrow$ `Bank E` $\rightarrow$ `Bank C`), while automatically pinning mobility-impaired FTR patients and VIP suite guests to ergonomic eye-level lockers near wide benches.
3. **True Cost Accounting & Therapist Fairness**: By separating `commission_base_try` from discounted promotional rates, enforcing daily **Ergonomic Fatigue Point Caps**, pipelining **Turkish Hammam *Göbek Taşı* 3-phase slots**, and auditing **Back-Bar BOM gram/ml depletion** against Bluetooth scale weigh-outs, Panoptesh protects both employee well-being and departmental gross operating profit (GOP).
