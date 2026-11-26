# Strategic Architecture & Competitive Benchmark: Next-Generation PMS & Timeshare Platform for Narven

---

## 1. Executive Summary & Vision

The objective is to engineer a **ground-up, enterprise-grade Property Management System (PMS) and Vacation Ownership / Timeshare (Devremülk) Platform**. 

**Narven Termal Kasaba** serves as the primary flagship and beta testing environment. Narven represents one of Turkey’s most complex hospitality footprints:
1. **Dual-Core Operations:** High-turnover boutique/resort hotel operations running concurrently with an extensive **deeded timeshare (*tapulu hisseli gayrimenkul*)** ecosystem (1+1, 2+1, 3+1 apartments, luxury villas, thousands of share owners, 52-week rotation cycles).
2. **Thermal & Wellness Infrastructure:** Thermal springs, semi-olympic pools, private family baths (*aile banyoları*), physical therapy, and medical SPA facilities requiring precise slot/time-based capacity management.
3. **Cashless Micro-Economy:** RFID/NFC smart wristbands (*akıllı bileklik*) powering access control (turnstiles, thermal zone gender segregation, door locks) and frictionless POS charging.
4. **Turkish Fiscal & Regulatory Matrix:** Mandatory real-time **KBS (Emniyet/Jandarma Kimlik Bildirme Sistemi)**, **%2 Konaklama Vergisi**, **KVKK biometric/ID OCR**, and two-way integration with **Logo (Go/Tiger)** and **Mikro (Fly/Run/v16)** ERPs.

### Core Architectural Pillars
* **Single-Tenant per Deployment (Zero Shared Multi-Tenancy Risk):** Each client gets an isolated **Vercel edge instance + private Neon PostgreSQL database**. Cross-tenant data leaks and noisy neighbor problems are physically eliminated. Licensing and versioning are managed via a lightweight heartbeat and single-table registry.
* **Hybrid Two-Tier AI Intelligence:**
  * **Tier 1 (Local LLM - Operational Copilot):** Runs locally/on-premises (e.g., quantized Llama-3/Gemma-2 via Ollama/vLLM). Handles natural language guest lookups, operational rule queries, housekeeping routing, and instant reception tasks with **zero external PII leakage**.
  * **Tier 2 (Frontier LLM - Strategic Analytics):** A scheduled batch pipeline (nightly/weekly) that strips all PII, encodes anonymized transactional deltas, and transmits aggregated vectors to frontier models (Gemini/Claude) for yield management, aidat delinquency risk scoring, sentiment clustering, and predictive maintenance.

```mermaid
graph TD
    subgraph Client Tenant Boundary (Private Vercel + Private Neon DB)
        FE[Next.js Modern Web Interface<br/>Front Desk, POS, Spa, Owner Portal, Booking Engine]
        API[API / Business Logic Layer<br/>Node.js / tRPC / Server Actions]
        DB[(Private Neon PostgreSQL<br/>100% Isolated Data)]
        LocalLLM[Local LLM Copilot<br/>On-Prem / Edge Node<br/>Fast Ops, Concierge, Strict PII Boundary]
        
        FE --> API
        API --> DB
        API --> LocalLLM
    end

    subgraph Internal Integrations
        MikroLogo[Logo / Mikro ERP<br/>REST / SQL Object Bridge<br/>Accounting, Invoices, General Ledger]
        KBS[EGM / Jandarma KBS<br/>Mandatory AKBS Web Service]
        VPOS[Bank Virtual POS<br/>Nestpay / Payten / Direct Gate<br/>3D Secure 2.0 & Installments]
        Hardware[Hardware Hub<br/>RFID Wristband / Door Locks / Turnstiles]
        
        API <--> MikroLogo
        API --> KBS
        API <--> VPOS
        API <--> Hardware
    end

    subgraph Scheduled Delta Pipeline (Nightly / Weekly)
        DeltaEngine[PII Stripper & Delta Encoder<br/>Aggregated Metrics & Anonymized Vectors]
        FrontierLLM[Frontier LLM Cloud<br/>Gemini Pro / Claude 3.5<br/>Yield Mgmt, Delinquency Risk, Sentiment Analysis]
        
        DB --> DeltaEngine
        DeltaEngine --> FrontierLLM
        FrontierLLM --> DB
    end
```

---

## 2. Competitive Benchmarking: Feature Breakdown of Existing Solutions

To construct a platform superior to legacy options, we analyze the strengths, limitations, and architectural gaps of leading market solutions:

| Feature Dimension | **Elektraweb** (Turkey Market Leader) | **HotelRunner** (Sales & Channel Hub) | **Oracle Opera Cloud** (Global Legacy Standard) | **Mews / Cloudbeds** (Modern Cloud PMS) | **Dedicated Timeshare (RDP / SPI Software)** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Architecture** | Cloud (Multi-tenant multi-tier), ASP.NET / Angular | Cloud Multi-tenant (Ruby/Java/Node), API Hub | Cloud / Hosted SaaS (Enterprise Java/Oracle DB) | Cloud Native, API-First, Microservices | Hybrid On-Premise & Cloud SaaS, SQL Server |
| **Timeshare / Devremülk** | Basic contract tracking, promissory notes, simple owner portal | **None** (Hotel room inventory only) | Timeshare extension available via Opera Vacation Club (extremely costly) | **None** (Only standard hotel & hostel inventory) | **Deep:** Fractional weeks, deeded points, banking/borrowing, rental pool splits, aidat ledgers |
| **Channel Management** | Built-in two-way OTA sync | **World-Class:** 150+ OTA connections, rate parity, metasearch | Connects via third-party CRS/OXI | Excellent native channel manager & Open API | Requires external channel bridge (SynXis/SiteMinder) |
| **Front Desk & Folio** | Heavy, dense Turkish-style grid, multiple split folios | Lightweight, modern, but lacks complex split-billing | Heavy, exhaustive cashiering, currency conversions, master billing | Highly visual, card-based, timeline/space management | Member-vs-Guest folios, maintenance fee deductions |
| **SPA & Thermal Slots** | Dedicated calendar, staff booking, basic package sales | Partner integration or basic add-on | Opera Spa & Activities module (heavy) | Modern appointments add-on / third-party API | Resource scheduling, day pass vs owner allotment |
| **Turkish Accounting (Logo/Mikro)** | Direct native adapters (via Talya Bilişim ecosystem) | Relies on third-party integrators (BizimHesap, Paraşüt, Logo bridges) | Custom enterprise middleware required (high cost) | Webhook/API export; requires custom local integrator | Custom integration required |
| **Regulatory Compliance (KBS, GİB)** | Built-in auto-KBS (Police & Gendarme), e-Fatura, e-Arşiv, %2 Konaklama | Basic KBS bridge via partners; limited native GİB automation | Third-party fiscal middleware required | Requires regional fiscal partner apps | None for Turkey |
| **Hardware & Cashless Wristband** | Integrates with ASSA ABLOY, Häfele, Tesa, RFID wristband POS | Third-party POS integrations | Extensive hardware catalog, high licensing cost | Modern cloud key encoders, digital keys | Heavy RFID wristband & gate turnstile focus |
| **AI Integration** | Basic rule-based chatbots / WhatsApp automation | Automated rate suggestions (Rate Intelligence) | Oracle AI for Hospitality (Enterprise cloud) | Mews AI assistant (front-desk automation) | Minimal to none (legacy tech stack) |
| **Deployment Model** | Shared Multi-Tenant Cloud | Shared Multi-Tenant Cloud | Shared / Dedicated Cloud | Shared Multi-Tenant Cloud | Mostly On-Premise / Hosted Virtual Machines |

### What Competitors Lack (Our Competitive Moat):
1. **No unified system natively bridges Turkish Deeded Timeshare (*Tapulu Devremülk*) with modern, fast boutique hotel operations.** Elektraweb's timeshare module is dated and UI-heavy; HotelRunner and Mews have zero timeshare support; SPI/RDP are US-centric and lack Turkish legal/fiscal compliance.
2. **True Database Isolation:** Competitors force all hotels onto shared database clusters, creating compliance, data sovereignty, and performance isolation concerns. Our model grants each property a private Neon DB and private Vercel environment.
3. **Local Privacy-Preserving AI:** No current system employs a local zero-PII copilot alongside a secure, anonymized delta-fed frontier reasoning engine.

---

## 3. Comprehensive Feature Matrix Across All Hospitality Categories

The planned platform incorporates every mission-critical module identified across the analyzed systems:

### Module 1: Front Office & Reservations (PMS Core)
* **Interactive Tape Chart (Timeline):** Drag-and-drop room allocation, multi-room group blocking, split reservations, dynamic status color codes (Clean, Dirty, Inspected, Out of Order, Out of Service).
* **Reservation Lifecycle:** Tentative, Confirmed, Guaranteed, Checked-In, Due-Out, Checked-Out, No-Show, Cancelled.
* **Complex Folio Management:**
  * Multi-window folios (Room, Extras, Company/Agency, Owner Aidat).
  * Auto-routing rules (e.g., Room charges to Agency, F&B to Guest personal folio, Thermal treatments to Owner voucher).
  * Split-billing, folio merging, partial payments, foreign currency ledger (EUR, USD, GBP, TRY) with TCMB central bank daily rate auto-pull.
* **Night Audit Automation:**
  * Auto room rate posting, tax accruals (%2 Accommodation Tax, KDV), package breakdown posting.
  * System balancing, automated report generation and dispatch to management via email/Telegram.
  * Auto-generation of daily accounting slips (*Muhasebe Fişi*).

### Module 2: Dedicated Devremülk & Timeshare (Vacation Ownership)
* **Contract & Deeded Share Registry (*Tapu & Hisse Takibi*):**
  * Block, Floor, Apartment Number, Share Ratio (e.g., 1/26, 1/52), Deeded Week code.
  * Multi-owner support per unit, title deed numbers, notary registry data.
* **Period Matrix Engine:**
  * Fixed Weeks (e.g., Week 28, Week 29) vs. Floating Periods (Kırmızı, Beyaz, Mavi dönemler).
  * Annual calendar rotation generator adjusting for leap years and Gregorian calendar shifts.
* **Yıldat / Aidat & Dues Management:**
  * Automatic annual fee generation by unit type (1+1, 2+1, 3+1, Villa).
  * Due date tracking, automated legal late fee interest calculation (*gecikme zammı/faizi*).
  * Automated payment plans, credit card installment plans, and virtual POS recurring payments.
  * **Delinquency Lockout:** Automatic reservation restriction or check-in warning for owners with overdue aidat.
* **Rental Pool Management (*Kiralama Havuzu*):**
  * Owners can deposit their unused period into the hotel pool with one click via the Owner Portal.
  * Revenue split algorithms (e.g., 70% Owner / 30% Management fee minus cleaning fee).
  * Owner payout ledger, statement generation, and automatic credit to aidat debt.
* **Period Exchange & Banking (*Dönem Takası & Erteleme*):**
  * Internal member-to-member period swapping.
  * Banking unused weeks to next year (with configurable expiration rules) or borrowing from upcoming year.
* **Mass Turnover Management (Cuma / Pazar Turn-around):**
  * High-volume turnover workflows for mass check-ins/outs on fixed transition days.
  * Dynamic room allocation algorithms minimizing turnaround deadlocks.

### Module 3: Owner Self-Service Portal & PWA (Web / Mobile)
* **Biometric & OTP Login:** Secure owner authentication using Turkish Phone OTP / TC Kimlik validation.
* **Stay Confirmation & Guest Delegation:**
  * Owner indicates whether they will stay personally or assign the period to a designated guest/relative (*Misafir / Vekalet Atama*).
  * Pre-arrival online check-in and digital identity collection for fast-track arrival.
* **Online Aidat Payment:**
  * Real-time ledger view (dues, interest, payment history, official invoice download).
  * Direct 3D Secure credit card payment with installment support.
* **Rental Pool Opt-In & Earnings Tracker:** Real-time visibility into rental status, occupancy, and net earnings.

### Module 4: Thermal, SPA & Activity Management
* **Time-Slot Scheduling Engine:** Capacity-controlled slot booking for private thermal family baths (*aile banyoları*), salt rooms, and mud baths.
* **Therapist & Room Assignment:** Smart scheduling preventing therapist double-booking and tracking commission tiers.
* **Membership & Package Sales:** 10-session massage packages, monthly thermal club passes, automated voucher depletion tracking.
* **Turnstile Access Control Sync:** Direct integration with pool/SPA turnstiles; restricts entry based on gender schedules (Women-only, Men-only, Mixed hours) and active session validity.

### Module 5: POS & Cashless Wristband Ecosystem (F&B / Outlets)
* **Touch POS Engine:** High-speed order entry for restaurants, thermal cafeterias, vitamin bars, bakery, and markets.
* **Akıllı Bileklik (RFID/NFC) Engine:**
  * **Option A (Folio Post):** Tap wristband at POS -> instant verification of room number and guest photo -> charge posted directly to room/apartment folio.
  * **Option B (Prepaid Digital Wallet):** Cashless top-up at reception/kiosks; balances tracked per wristband with instant refund capability at checkout.
* **Table & Tab Management:** Open tabs, table layout visualizer, kitchen display system (KDS) routing, ingredient recipe deduction (*reçete ve zayi takibi*).

### Module 6: Housekeeping & Facility Maintenance
* **Real-time Mobile Housekeeper View:** Room cleaning status updates (Dirty -> In Progress -> Clean -> Inspected) updated via mobile web.
* **Maid Assignment Optimization:** Automated cleaning queue balancing for mass Friday/Sunday turnovers.
* **Technical Maintenance Ticketing:** Front desk or maids flag maintenance issues (e.g., "Thermal water valve leak", "AC failure"); auto-dispatches SMS/Push notifications to on-duty technicians with SLA timers.
* **Minibar & Linen Consumption:** Mobile posting of minibar usage directly to guest folio upon room inspection.

### Module 7: Channel Management & Central Reservation System (CRS)
* **Two-Way OTA API Sync:** Native real-time synchronization with Booking.com, Expedia, Otelz, ETS Tur, Agoda, and Airbnb.
* **Inventory Pooling:** Shared pool logic between standard hotel rooms and available timeshare rental pool inventory.
* **Rate Parity & Restriction Engine:** Minimum length of stay (MLOS), Closed to Arrival (CTA), Closed to Departure (CTD), Stop-Sell controls per channel.
* **Direct Booking Engine (Online Reservation Panel):**
  * Modern, mobile-responsive booking widget embeddable into any website.
  * Multi-currency, multi-language (Turkish, English, Arabic, German, Russian).
  * Add-on upsells (Private thermal bath session, VIP fruit basket, airport transfer).

---

## 4. Turkish Fiscal, Legal & ERP Integrations

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest / Owner
    participant PMS as Narven PMS (Neon DB)
    participant KBS as EGM / Jandarma AKBS
    participant VPOS as Bank Virtual POS
    participant ERP as Logo / Mikro Bridge
    participant GIB as GİB Portal (e-Fatura)

    Note over G,PMS: Check-in & ID Registration
    G->>PMS: Submit TC Kimlik / Passport
    PMS->>KBS: Send Encrypted XML Payload (Instant)
    KBS-->>PMS: 200 OK / Approved Reference

    Note over G,PMS: Online Booking / Aidat Payment
    G->>PMS: Confirm Booking / Pay Dues
    PMS->>VPOS: Initiate 3D Secure 2.0 Auth
    VPOS-->>G: SMS OTP Verification
    G->>VPOS: Enter OTP
    VPOS-->>PMS: Payment Success (Auth Code & Installment Data)

    Note over PMS,ERP: Night Audit & Billing
    PMS->>ERP: Sync Revenue Centers, Guest Folios, Aidat Entries
    ERP->>GIB: Issue e-Fatura / e-Arşiv with 2% Konaklama Vergisi
    GIB-->>ERP: GİB UUID Generated
    ERP-->>PMS: Invoice Number & Tax Sync Completed
```

### 1. Police & Gendarme KBS Entegrasyonu (AKBS)
* **1774 Sayılı Kimlik Bildirme Kanunu:** Real-time reporting of all staying individuals (guests, owners, visiting relatives) to Police (*Emniyet*) or Gendarmerie (*Jandarma*).
* **Automated Web Service Bridge:** Encrypted SOAP/REST requests generated upon check-in; real-time validation prevents check-in completion without a valid TC Kimlik No or Passport/Nationality payload.
* **Auto Check-Out Dispatch:** Instant notification to the state system upon check-out, eliminating manual receptionist overhead and statutory penalty risks.

### 2. GİB e-Belge & %2 Konaklama Vergisi Engine
* **Konaklama Vergisi (%2):** Automated calculation on nightly room rates; isolated from non-taxable services (e.g., pure spa treatments or medical therapies) as mandated by Turkish Tax Law.
* **e-Fatura & e-Arşiv Generation:** Seamless generation of compliant XML/UBL invoices with required tax breakdowns (KDV %10/%20, Konaklama Vergisi %2, Tevkifat if applicable).

### 3. Logo (Go / Tiger) & Mikro (Fly / Run / v16) Accounting Bridge
* **Revenue Center Mapping (Gelir Merkezleri):**
  * PMS charges mapped directly to ERP General Ledger accounts (*Hesap Planı*):
    * `600.01.001` - Oda Gelirleri (Hotel Room Revenue)
    * `600.02.001` - Devremülk Yıldat Gelirleri (Timeshare Maintenance Fees)
    * `600.03.001` - Yiyecek & İçecek Gelirleri (F&B Outlets)
    * `600.04.001` - Termal & SPA Gelirleri (Wellness & Spa)
    * `600.05.001` - Gecikme Zammı Gelirleri (Late Fee Penalties)
* **Cari Hesap (Accounts Receivable) Sync:**
  * Automatic synchronization of timeshare owners as individual debt accounts (*Cari Kart*).
  * Travel agencies and corporate client ledger management.
* **Daily Night Audit Journal Voucher (*Mahsup Fişi*):**
  * Automated batch posting at 04:00 AM summarizing daily revenues, collections (Nakit, Kredi Kartı, Sanal POS, Havale), and tax allocations.
* **Bi-directional Debt Check:** PMS queries ERP in real-time during reservation or check-in to verify whether the owner has open legal balances or pending enforcement records (*icra/hukuk takibi*).

### 4. Bank Virtual POS (Sanal POS) & Payment Routing
* **Direct Bank Gateway:** Native integration with Turkish bank payment switches (Garanti BBVA, Akbank, Yapı Kredi, Türkiye İş Bankası via Nestpay/Asseco, Payten, or Estpos) and aggregator fallbacks (PayTR / iyzico).
* **Installment Matrix (Taksit Altyapısı):** BIN detection identifies credit card family (Bonus, Maximum, World, Axess, CardFinans, Paraf) and renders bank-specific installment configurations with dynamic surcharge or discount rates.
* **3D Secure 2.0 Compliance:** Native redirect flow ensuring full liability shift to issuing bank and adherence to Turkish Central Bank (TCMB) regulations.

---

## 5. Dual AI Architecture: Local Edge Copilot + Frontier Analytics

```
+--------------------------------------------------------------------------------------------------+
|                                    NARVEN PMS AI SUBSYSTEM                                       |
+--------------------------------------------------------------------------------------------------+
                                                 |
         +---------------------------------------+---------------------------------------+
         |                                                                               |
         v                                                                               v
+------------------------------------+                         +-----------------------------------+
|     TIER 1: LOCAL LLM COPILOT      |                         |    TIER 2: FRONTIER LLM LAYER     |
|   (On-Premises / Edge Instance)    |                         |  (Scheduled Delta Cloud Pipeline) |
+------------------------------------+                         +-----------------------------------+
| Model: Quantized Llama-3 / Gemma-2 |                         | Model: Gemini 1.5 Pro / Claude 3.5|
| Latency: < 250ms (Real-time)       |                         | Frequency: Nightly / Weekly Batch |
| Scope: Live Front-Desk Operations  |                         | Scope: Deep Reasoning & Prediction|
+------------------------------------+                         +-----------------------------------+
|  [Operational Workflows]           |                         |  [Privacy & Sanitization Gate]    |
|  * "Show unassigned 2+1 arrivals"  |                         |  * PII Sanitizer (Strips TC/Name) |
|  * Fast owner entitlement checks   |                         |  * Tokenizer / Delta Aggregator   |
|  * Auto-draft guest WhatsApp/SMS   |                         |                                   |
|  * Housekeeping route balancing    |                         |  [Deep Strategic Analytics]       |
|                                    |                         |  * Dynamic Yield & Rate Elasticity|
|  [ZERO PII LEAKAGE GUARANTEE]      |                         |  * Aidat Default Risk Scoring     |
|  * Data never leaves private node  |                         |  * Sentiment & Bottleneck Clusters|
+------------------------------------+                         |  * Predictive Facility Maintenance|
                                                               +-----------------------------------+
```

### Tier 1: Local LLM System (Operational Copilot)
* **Deployment:** Hosted on an on-premise edge appliance or dedicated isolated GPU compute instance inside the tenant's private VPC.
* **Engine:** Quantized high-efficiency open models (Llama-3-8B-Instruct or Gemma-2-9B via vLLM / llama.cpp).
* **Core Responsibilities:**
  1. **Instant Front-Desk Natural Language Querying:** "Daire 304'ün dönem sahibi aidatını ödedi mi?", "Cuma günü boş olan 2+1'leri listele."
  2. **Rule Interpretation:** Translates complex timeshare contract clauses into clear reception guidance (e.g., checking if guest delegation requires a notarized power of attorney).
  3. **Auto-Response Drafting:** Pre-populates contextual SMS, WhatsApp, and email messages for guest arrivals, lost items, or payment reminders.
  4. **Strict Data Boundary:** Handles raw guest names, room assignments, and phone numbers exclusively within local memory. **Zero customer PII ever traverses external networks.**

### Tier 2: Frontier LLM Layer (Encrypted Delta Engine)
* **Trigger:** Automated cron jobs scheduled during low-traffic periods (Nightly at 03:30 AM; Weekly on Mondays at 05:00 AM).
* **PII Sanitizer & Delta Encoder:**
  * Replaces all guest identifiers with deterministic cryptographic hashes.
  * Encodes raw operational logs into anonymized behavioral delta matrices:
    $$\Delta_{\text{batch}} = \{ \Delta_{\text{occupancy}}, \Delta_{\text{revpar}}, \Delta_{\text{aidat\_aging}}, \Delta_{\text{turnaround\_durations}}, \mathbf{v}_{\text{sentiment\_vectors}} \}$$
* **Frontier Cloud Processing (Gemini Pro / Claude):**
  1. **Yield & Revenue Optimization:** Analyzes booking pace against historical trends to provide optimal room pricing recommendations for the hotel inventory.
  2. **Timeshare Aidat Delinquency Prediction:** Identifies owner accounts exhibiting high default risk profiles (based on usage frequency, payment lag, and portal login trends) to trigger proactive retention campaigns.
  3. **Operational Bottleneck Clustering:** Groups housekeeping logs, technical tickets, and guest feedback into root-cause clusters (e.g., identifying recurrent thermal pump pressure drops in Block B).
  4. **Predictive Maintenance:** Recommends asset servicing windows before critical failures impact guest satisfaction.

---

## 6. Single-Tenant Architecture & Commercialization Strategy

### 1. Isolated Deployment Model (No Shared Multi-Tenancy)
Unlike standard SaaS applications that store all customer data within a shared multi-tenant database using `tenant_id` columns, our architecture provisions **dedicated instances**:

```
+---------------------------------------------------------------------------------------+
|                              TENANT 1: NARVEN TERMAL KASABA                           |
|  - Private Vercel Production Deployment: narven-pms.internal.narven.com.tr             |
|  - Dedicated Neon Serverless Postgres DB: neon.tech/narven-production-db-instance     |
|  - Dedicated Storage Bucket (S3/R2): narven-hotel-assets                              |
+---------------------------------------------------------------------------------------+

+---------------------------------------------------------------------------------------+
|                              TENANT 2: FUTURE CLIENT RESORT                           |
|  - Private Vercel Production Deployment: resort-b-pms.clientdomain.com                |
|  - Dedicated Neon Serverless Postgres DB: neon.tech/resort-b-production-db-instance   |
|  - Dedicated Storage Bucket (S3/R2): resort-b-assets                                  |
+---------------------------------------------------------------------------------------+
```

#### Why This Model Excels:
* **Total Security & KVKK Immunity:** A compromise or misconfiguration in one customer's environment cannot expose another property's guest or financial records.
* **Dedicated DB Compute & Scaling:** Heavy night audits, mass check-in queries, or high-volume reporting at Narven do not impact response times for other deployed properties.
* **Custom Migration & Backup Schedules:** Narven can execute point-in-time restores (PITR) and database rollbacks independently without system-wide downtime.

### 2. Licensing, Versioning & Telemetry Registry
Each deployed instance includes a single, tamper-protected licensing table within its private Neon database:

```sql
CREATE TABLE sys_app_license (
    license_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_name VARCHAR(128) NOT NULL, -- e.g. "Narven Termal Kasaba"
    license_key VARCHAR(512) NOT NULL,
    app_version VARCHAR(32) NOT NULL,  -- e.g. "v1.4.2"
    issued_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    max_active_rooms INTEGER NOT NULL,
    max_timeshare_units INTEGER NOT NULL,
    modules_enabled JSONB NOT NULL,    -- {"spa": true, "timeshare": true, "pos": true, "kbs": true}
    last_heartbeat TIMESTAMPTZ DEFAULT NOW(),
    signature BYTEA NOT NULL           -- Asymmetric cryptographic signature
);
```

* **Heartbeat Mechanism:** The instance pings a lightweight license validation endpoint once daily with an encrypted payload. If expired or invalid, the system transitions to read-only mode while keeping operational records accessible.
* **Automated CI/CD Updates:** New features developed and validated on Narven are tagged in GitHub and automatically deployed to other tenant instances via independent Vercel deployment webhooks.

---

## 7. Recommended Implementation Phasing

```mermaid
gantt
    title Narven PMS & Timeshare Platform Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Core Foundation
    DB Schema & Single-Tenant Scaffold       :2026-10-15, 21d
    Front Office & Tape Chart UI             :2026-11-05, 30d
    KBS & Turkish ID OCR Integration         :2026-11-20, 20d
    section Phase 2: Timeshare & Finance
    Timeshare Contract & Period Engine       :2026-12-10, 30d
    Yıldat Tahakkuk & VPOS Gateway           :2027-01-10, 25d
    Logo / Mikro Accounting Bridge           :2027-01-25, 30d
    section Phase 3: Outlets & Ecosystem
    RFID Wristband, Door Lock & POS          :2027-02-15, 30d
    Thermal & SPA Appointment Scheduler      :2027-03-01, 25d
    Owner Self-Service Portal & PWA          :2027-03-15, 30d
    section Phase 4: AI & Deployment
    Local LLM Front-Desk Copilot             :2027-04-10, 25d
    Frontier LLM Encrypted Delta Pipeline    :2027-05-01, 25d
    Narven Full Beta Pilot Run               :2027-05-20, 45d
```
