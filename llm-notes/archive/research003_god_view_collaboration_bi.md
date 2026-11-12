# Strategic Technical Specification: God View, Embedded Collaboration, Continuous AI Auditing & Data Hygiene

**Document Reference:** `SPEC-PANOPTESH-GODVIEW-003`  
**Classification:** Core System Architecture & Operational Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey)  
**Workspace Master Copy:** [`research003_god_view_collaboration_bi.md`](file:///Users/yigithurulas__PROTECTED_DESKTOP_PANOPTESH_HOTEL__/research003_god_view_collaboration_bi.md)

---

## 1. Executive Summary & The "God View" Paradigm

Legacy hospitality and timeshare software (PMS/ERP) operate as static, rigid transaction recorders: they store what happened in the past but capture **zero operational context** about *how* or *why* decisions were made. The "crumbs" between departments—unstructured meeting discussions, shift-handover arguments, maintenance delays, guest complaint subtext—are lost in disconnected chat apps, paper notes, or verbal remarks.

Panoptesh is engineered as an **Omniscient Operational & Continuous Evolutionary System**:
1. **The "God View":** A comprehensive, real-time operational canvas aggregating live room inventory, timeshare week statuses, thermal spa slots, staff workloads, financial streams, and in-flight communication threads.
2. **Built-in Collaboration Ecosystem (Slack + Confluence inside the PMS):** Screen-embedded discussion threads, `@mentions`, work delegation, team-based and personal Kanban boards ("Panom"), and interactive Gantt scheduling.
3. **Continuous AI Micro-Optimization Engine:** Because all operational crumbs and discussions are retained inside the application boundary, frontier models (Gemini Pro, Claude Sonnet) can analyze the entire organizational corpus during scheduled runs. This discovers hidden friction points, labor inefficiencies, and operational lags, consistently unlocking **5% to 10% bottom-line performance gains**.
4. **Resilient Data Foundations:**
   * **Quarterly Soft Closures & Yearly Hard Closures:** Historical data is frozen into pre-calculated analytical cushions. Year-over-Year (YoY) charts and executive dashboards query materialized snapshots without recalculating millions of past folio rows.
   * **Internal Master ID System:** Deduplication algorithms warn operators of existing accounts before creating duplicates, while tracking and scrubbing outdated phone numbers and emails for high-conversion marketing campaigns.
   * **Logo/Mikro Gate Data Forwarder:** The PMS does not generate legal tax invoices (*e-Fatura*); it captures payments, dispatches branded digital receipts via SMS/Email, and transmits verified transactional payloads to Logo/Mikro.
   * **Maker-Checker Rate Escalation:** Contract-dependent aidat and tariff adjustments follow a strict 3-step governance workflow: **L2 Proposes -> L3 Approves -> L4 Executes**.

```mermaid
graph TD
    subgraph Operational Execution Layer
        FrontDesk[Front Desk & Folios]
        Timeshare[Timeshare Week Rotation]
        Thermal[Thermal & SPA Scheduling]
        Housekeeping[Housekeeping Turnaround]
        Maintenance[Facility Maintenance]
        Collab[Embedded Comments & Tasks]
    end

    subgraph Data Governance & Cushioning
        MasterID[Master Synthetic ID & Data Hygiene]
        SoftClose[(Quarterly Soft Closures)]
        HardClose[(Yearly Hard Closures)]
        GateForwarder[Logo / Mikro Gate Forwarder]
    end

    subgraph The God View & AI Optimization Loop
        GodView[Omniscient Executive Dashboard<br/>Real-Time Multi-Department Canvas]
        Gantt[Interactive Gantt Schedules]
        Kanban[Personal & Team Kanban Boards]
        CrumbsStore[(Operational Crumbs Repository<br/>Comments, Timestamps, Chat, Notes)]
        FrontierAuditor[Frontier LLM Continuous Auditor<br/>Nightly & Weekly Scans]
        OptimizationAlerts[Actionable Micro-Gain Insights<br/>5-10% Efficiency Discovery]
    end

    FrontDesk --> Collab
    Timeshare --> Collab
    Thermal --> Collab
    Housekeeping --> Collab
    Maintenance --> Collab

    FrontDesk --> MasterID
    FrontDesk --> GateForwarder
    FrontDesk --> SoftClose

    SoftClose --> HardClose
    HardClose --> GodView

    Collab --> CrumbsStore
    FrontDesk --> GodView
    Housekeeping --> Gantt
    Maintenance --> Kanban

    CrumbsStore --> FrontierAuditor
    GodView --> FrontierAuditor
    FrontierAuditor --> OptimizationAlerts
    OptimizationAlerts --> GodView
```

---

## 2. Master Guest & Owner Identity Engine (Clean Data & Deduplication)

### 2.1 Synthetic Master Account ID (`master_account_id`)
To prevent over-reliance on external identity keys (which can be mistyped, withheld during pre-booking, or formatted inconsistently), every guest, timeshare owner, and corporate entity is assigned an internal deterministic identifier:
* **Format:** `ACC-[TYPE]-[TIMESTAMP_HEX]-[MURMUR3_HASH]` (e.g., `ACC-OWN-6705D1A2-8F9B2C4E`).
* **Field Classification:**
  * **Strong Identifiers:** TC Kimlik No, Passport Number + Nationality.
  * **Contact Identifiers:** Normalized Mobile Phone (E.164 standard, e.g., `+905321234567`), Verified Email Address.
  * **Secondary Indicators:** First Name, Last Name, Birth Date, Vehicle License Plate.

### 2.2 Pre-Save Duplicate Warning & Fuzzy Match Matrix
When an operator (front desk, reservations, timeshare sales) creates a record, the system triggers an asynchronous match check:
* **Exact Collision Check:** If TCKN or Passport exists, the system halts and renders the existing profile:
  > **Operator Warning:** *"An existing profile (ACC-OWN-6705D1A2, 'Ahmet Yılmaz', Share: Block B / Daire 204) matches this TCKN. Would you like to merge, assign to this existing profile, or verify identity?"*
* **Fuzzy Contact Match:** If names match (using Jaro-Winkler distance $> 0.88$) and mobile phone numbers match, an alert prompts the receptionist to avoid creating a duplicate.

### 2.3 Stale Contact Tracking & Marketing Data Hygiene
* **Phone & Email Health State Machine:**
  * `ACTIVE_VERIFIED`: Confirmed via SMS OTP or email verification link within the last 180 days.
  * `UNVERIFIED`: Entered by staff, not yet validated.
  * `STALE_SUSPECT`: SMS delivery returned `UNDELIVERED` / `EXPIRED`, or an email bounced (hard bounce / mailbox full).
  * `OBSOLETE`: Replaced by owner via the Owner Portal or corrected during check-in.
* **Front-Desk Check-in Prompt:** When a guest with `STALE_SUSPECT` arrives, the check-in screen highlights in amber:
  > *"Notice: Mobile phone (+90532***1234) failed recent SMS delivery. Please verify guest's active phone number."*
* **Marketing Audience Cleansing:** Marketing campaigns (SMS/Email for holiday packages or timeshare rental options) dynamically filter out unverified or stale contacts, driving 99%+ deliverability, reducing per-message carrier costs, and protecting sender domain reputation.

---

## 3. Financial Gate Forwarder & The Historical Closure Cushion

### 3.1 Separation of Accounting Duties: The Gate Forwarder Model
* **Core Principle:** The Panoptesh PMS **does not** issue legal e-Faturas or e-Arşiv documents. Official fiscal invoicing, tax accounting, and E-Defter compliance remain strictly inside **Logo (Go/Tiger)** or **Mikro (Fly/Run/v16)**.
* **PMS Responsibilities:**
  1. **Payment Capture:** Front-desk credit card, virtual POS, wire transfer/EFT, or cash collection.
  2. **Digital Transaction Receipt:** Generates a branded digital receipt / confirmation voucher (*Tahsilat Makbuzu / Rezervasyon Bilgi Fişi*) dispatched automatically to the guest's verified email and via SMS link.
  3. **Gate Data Transmission:** Structures the folio transactions into a normalized, immutable accounting payload and transmits it across the bridge to Logo/Mikro.
  4. **The Reversal Door (*İptal / İade Kapısı*):** Closed bills cannot be edited in place. If an error occurs, an L2/L3 user initiates a formal Cancellation/Correction workflow. The PMS creates an equal and opposite reversal payload (*İade/Düzeltme Hareketi*) forwarded to Logo/Mikro, maintaining full audit parity with GİB requirements.

### 3.2 Temporal Data Cushions: Quarterly Soft Closures & Yearly Hard Closures
To prevent Year-over-Year (YoY) charts, executive revenue tables, and audit screens from recalculating millions of past individual folio lines, the platform implements a two-tier **Financial Cushion**:

```
+---------------------------------------------------------------------------------------------------+
|                                 TEMPORAL DATA CUSHION TIMELINE                                    |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|  [ DAILY TRANSACTIONS ]  --> Fast Write, Transient State, Real-time Folios                       |
|           |                                                                                       |
|           v                                                                                       |
|  [ QUARTERLY SOFT CLOSURE ] (End of Q1, Q2, Q3, Q4)                                               |
|  - Aggregates all revenue centers, tax lines, occupancy days, RevPAR into an immutable snapshot. |
|  - Allows L3 CFO/Director adjustments only with formal Audit Voucher tag.                         |
|           |                                                                                       |
|           v                                                                                       |
|  [ YEARLY HARD CLOSURE ] (Fiscal Year End - Dec 31 / Jan 15)                                      |
|  - Cryptographically sealed (SHA-256 Merkle root of all year-end ledger balances).               |
|  - Locked against ANY modification. Only L4 Super Admin can authorize a retroactive recalculation|
|    through a multi-signature override procedure.                                                 |
|           |                                                                                       |
|           v                                                                                       |
|  [ EXECUTIVE BI & YoY CHARTS ]                                                                    |
|  - Queries ONLY the materialized closed snapshots for past years/quarters.                       |
|  - Sub-second dashboard loads across 10-year historical datasets with zero computational drag.    |
+---------------------------------------------------------------------------------------------------+
```

### 3.3 Maker-Checker Governance for Aidat & Tariff Adjustments
Because timeshare maintenance fee (aidat) increases are strictly **contract-dependent** and can legally diverge from national indices (TÜFE/ÜFE) based on the resort's operational budget (*İşletme Projesi*), the platform enforces **zero hardcoded rate formulas**:

```mermaid
sequenceDiagram
    autonumber
    actor L2 as L2: Department Chief / Finance Manager
    actor L3 as L3: Financial Director / GM / C-Suite
    actor L4 as L4: Super Admin / Platform Owner
    participant Sys as Constant & Formula Registry
    participant Log as Governance Audit Trail

    Note over L2,Sys: Step 1: Proposal Stage
    L2->>Sys: Submit Proposed Aidat Matrix for Next Year<br/>(e.g., 1+1: 18,500 TRY, 2+1: 26,000 TRY, Villa: 42,000 TRY)
    Sys->>Log: Record PROPOSAL_PENDING (Timestamp, User, Rationale)

    Note over L3,Sys: Step 2: Executive Review Stage
    Sys-->>L3: Notify Pending Aidat Adjustment
    alt Revision Requested
        L3->>Sys: Request Revision (Comment: "Adjust Villa rate to 39,500 TRY")
        Sys-->>L2: Routed back for recalculation
    else Approval Granted
        L3->>Sys: Approve Proposal (Digital Signature / Password Verification)
        Sys->>Log: Record EXECUTIVE_APPROVED
    end

    Note over L4,Sys: Step 3: Execution Stage
    Sys-->>L4: Notify L3-Approved Tariff Ready for Constant Panel Activation
    L4->>Sys: Commit to Active Constant Registry<br/>(Sets effective_from: 2027-01-01)
    Sys->>Log: Record TARIFF_ACTIVATED (Lockdown Implemented)
```

---

## 4. Built-in Collaboration, Task Delegation & Visual Workspaces

Traditional PMS interfaces force employees to switch to external tools (WhatsApp, Slack, Excel, Trello) to coordinate daily work. This fractures institutional memory. Panoptesh integrates communication directly into the operational canvas.

### 4.1 Screen-Embedded Contextual Commenting Threads
* **Contextual Anchoring:** Every core record—Folio, Reservation, Timeshare Share, Maintenance Ticket, DÖF Item, Guest Profile—contains an integrated sliding discussion drawer.
* **Capabilities:**
  * Threaded discussions with staff `@mentions` (e.g., `@resepsiyon_sefi`, `@teknik_servis`).
  * File and photo attachments (e.g., photo of a broken valve in Villa 12, scanned notary deed).
  * Status markers: `Discussion Open`, `Pending Action`, `Resolved`.
  * Private internal notes vs. department-visible notes.

### 4.2 Interactive Gantt Scheduling Engine
Gantt visualizations provide timeline control over operations that cannot be managed with simple list views:
1. **Mass Turnover Dispatcher Gantt (Cuma / Pazar):**
   * Shows 400+ units on the Y-axis and hours (10:00 to 14:00) on the X-axis.
   * Visualizes: Check-out -> Maid Assigned -> Thermal Bath Drainage -> Cleaning & Descaling -> Thermal Refill -> Supervisor Inspection -> Clean/Ready for Check-in.
   * Real-time drag-and-drop reassignment of maid teams if Block A turnover falls behind schedule.
2. **Thermal & Spa Facility Maintenance Gantt:**
   * Annual shutdown schedules for deep descaling of thermal heat exchangers, pool basin grouting, and pipeline flushing.
3. **Institutional Audit & Renewal Gantt:**
   * Visualizes timelines for ISO 9001 audits, fire department inspections, elevator green tag reviews, and trademark renewal deadlines.

### 4.3 Dual Kanban Subsystem: Team-Based & Personal ("Panom")
* **Team-Based Kanban Boards:**
  * **Housekeeping Board:** Backlog -> In Cleaning -> Pending Inspection -> Completed -> Linen Restocked.
  * **Facility & Maintenance Board:** Open Work Orders -> Assigned to Technician -> Parts Ordered -> In Repair -> Testing -> Signed Off.
  * **Timeshare Aftersales Board:** Period Swap Requests -> Awaiting Member Match -> Legal Verification -> Contract Issued -> Closed.
  * **ISO & DÖF Board:** Non-Conformity Identified -> Root Cause Analyzed -> Action Assigned -> Implementation Verified -> Closed.
* **Personal Kanban ("Panom"):**
  * A dedicated dashboard for each employee and director.
  * Automatically aggregates items assigned to the individual:
    * Assigned maintenance tasks.
    * Approvals waiting for L2/L3 sign-off.
    * Meeting reminders and follow-up flags.
    * Personal to-do cards with drag-and-drop organization (`To Do`, `In Progress`, `Done`).

---

## 5. Official KBS (Kimlik Bildirme Sistemi) End-to-End Implementation Blueprint

Because the user noted that **KBS is the only subsystem they have not implemented before**, this section provides a definitive, end-to-end blueprint of the Turkish Police (*Emniyet*) and Gendarmerie (*Jandarma*) Kimlik Bildirme Sistemi.

### 5.1 Regulatory Legal Foundation (1774 Sayılı Kanun)
* Under Law No. 1774, all accommodation facilities (hotels, thermal resorts, timeshare facilities renting to guests) **must** report all staying individuals to the local law enforcement authority (Emniyet if inside city limits; Jandarma if rural, like many thermal complexes).
* **Deadlines:** Reports must be submitted **immediately upon check-in** (or at the latest by midnight of arrival day).
* **Penalties:** Late or missing reporting triggers severe administrative fines per unregistered person, escalating to temporary facility closure on repeated violations.

### 5.2 Technical Architecture & Protocol
Law enforcement operates two parallel systems:
1. **AKBS (Anlık Kimlik Bildirim Sistemi - EGM):** Web service / SOAP XML API.
2. **J-KBS (Jandarma Kimlik Bildirim Sistemi):** Web service / XML gateway requiring a facility-specific client certificate or static IP authorization.

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest / Owner
    participant UI as Front Desk Check-in Screen
    participant DB as Neon Database (Transactional)
    participant Outbox as KBS Outbox Queue (Reliable Engine)
    participant Worker as Background KBS Dispatcher
    participant Gov as EGM / Jandarma KBS Gateway

    G->>UI: Present ID Card (TCKN / Passport)
    UI->>DB: Save Check-in (Status: CHECKED_IN)
    DB->>Outbox: Insert Pending Dispatch Payload (Transactional Outbox)
    UI-->>G: Check-in Complete (Keys / Wristband Issued)

    Note over Worker,Gov: Asynchronous Queue Execution (Decoupled)
    Worker->>Outbox: Poll Pending Messages (FOR UPDATE SKIP LOCKED)
    Worker->>Gov: Send Encrypted SOAP/XML (Facility Code, User, ID, Time)
    
    alt Success (200 OK / Reference Code)
        Gov-->>Worker: XML Response: Status=OK, RefNumber="KBS-2026-98741"
        Worker->>Outbox: Mark DISPATCHED, Save Reference Number
    else Gov Server Timeout / Maintenance
        Gov-->>Worker: HTTP 500 / Network Timeout
        Worker->>Outbox: Increment Retry Count, Schedule Exponential Backoff
        Note over Worker,UI: Alert rendered on Reception Dashboard: "KBS Queued (Offline)"
    end
```

### 5.3 Mandatory Data Payload Schema
Every guest transmission requires the following verified fields:
1. **Tesis Kodu:** Facility identification number issued by law enforcement.
2. **Oda / Daire No:** Room or apartment number where the guest resides.
3. **Giriş Tarihi ve Saati:** Exact timestamp of arrival.
4. **Çıkış Tarihi ve Saati:** Null upon check-in; populated upon check-out dispatch.
5. **Vatandaşlık Tipi:** `TC` (Turkish Citizen) or `YABANCI` (Foreign National).
6. **Kimlik Detayları (For Turkish Citizens):**
   * T.C. Kimlik Numarası (Validated via 11-digit algorithmic checksum).
   * Adı, Soyadı.
   * Anne Adı, Baba Adı.
   * Doğum Yeri ve Doğum Tarihi (DD.MM.YYYY).
   * Nüfusa Kayıtlı Olduğu İl / İlçe / Cilt / Aile Sıra No (pulled automatically if using KPS integration).
7. **Kimlik Detayları (For Foreign Nationals):**
   * Pasaport No veya Yabancı Kimlik No (99 ile başlayan).
   * Uyruk (ISO Country Code).
   * Adı, Soyadı, Doğum Tarihi, Cinsiyet.
8. **Araç Plakası:** Vehicle license plate (optional but required if entering resort parking).

### 5.4 The "Zero-Penalty" Fault-Tolerant Outbox Pattern
* **The Trap:** Never call the government KBS API synchronously in the reception check-in request thread. If the government server is down or slow (frequent on holiday eves), the reception screen freezes, guests wait in line, and failed requests get lost.
* **The Solution:**
  1. The check-in transaction commits to the local database and inserts an event into `kbs_dispatch_outbox` in the **same atomic SQL transaction**.
  2. A dedicated background worker polls the outbox and dispatches requests.
  3. If the government service is unreachable, it retries with exponential backoff while displaying an amber status icon: *"KBS: 4 Bildirim Gönderilmeyi Bekliyor (Jandarma Servisi Yanıt Vermiyor)"*.
  4. Once the service recovers, the queue clears automatically, and the reference receipt number (*Onay Kodu*) is written back to the guest stay record.

---

## 6. Continuous AI Auditing & The Micro-Gain Engine (5–10% Optimization)

```
+---------------------------------------------------------------------------------------------------+
|                                CONTINUOUS AI OPTIMIZATION PIPELINE                                |
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|  [ IN-APP DATA REPOSITORY ]                                                                       |
|  - All folios, check-in lag times, housekeeping timestamps, maintenance turnarounds.              |
|  - All embedded discussion threads, meeting notes, guest complaints, and DÖF action logs.        |
|                                                                                                   |
|  [ SCHEDULED BATCH HARNESS ] (Nightly & Weekly Runs)                                              |
|  - ETL extracts operational delta matrices and sanitizes all personal identities (TCKN, Names).   |
|  - Packages structured analytical payloads for Frontier Model API (Gemini Pro / Claude Sonnet).   |
|                                                                                                   |
|  [ FRONTIER MODEL DISCOVERY OF "OPERATIONAL CRUMBS" ]                                             |
|                                                                                                   |
|   Discovery 1: Housekeeping Lag Pattern                                                           |
|   * LLM detects maids waiting 22 minutes on average for clean linen delivery in Block C.          |
|   * Actionable Nudge: Pre-stage linen carts in Block C service elevators at 09:30 AM.             |
|   * Net Gain: 18% faster turnaround on mass checkout days.                                        |
|                                                                                                   |
|   Discovery 2: Thermal Energy & Heating Mismatch                                                  |
|   * LLM correlates guest room climate complaints with thermal valve pressure fluctuations.        |
|   * Actionable Nudge: Service heat exchanger pump #3 before weekend full-capacity arrival.        |
|   * Net Gain: Prevents guest dissatisfaction; saves ~8% in auxiliary boiler gas fuel.              |
|                                                                                                   |
|   Discovery 3: Aidat Collection Risk Correlation                                                  |
|   * LLM analyzes comments: Owners asking for period exchanges who also exhibit 30+ day payment     |
|     delays are 74% more likely to default on annual aidat.                                        |
|   * Actionable Nudge: Route exchange approvals through accounts receivable verification.          |
|   * Net Gain: Recovers millions in delinquent timeshare maintenance fees.                         |
|                                                                                                   |
|  [ GOD VIEW RECOMMENDATION FEED ]                                                                 |
|  - Generates ranked, quantifiable improvement proposals directly on L3/L4 Executive Dashboards.   |
+---------------------------------------------------------------------------------------------------+
```

---

## 7. Alpha Simulation Testing & Phased Roadmap

To realize the "God View" and ensure operational resilience before touching live operations at Narven, the project follows a disciplined three-stage rollout:

### Stage 1: Alpha Simulation Environment (Synthetic Digital Twin)
* Build automated simulation harnesses that generate synthetic scenarios:
  * 1,000 reservations created across 52 weeks (mix of hotel bookings and timeshare periods).
  * Simulated Friday mass turnaround: 350 check-outs and 350 check-ins within a simulated 4-hour window.
  * Virtual POS payment transactions, installment breakdowns, and Logo/Mikro accounting gate dispatches.
  * Simulated KBS network outages to verify outbox queue resilience.
  * Injection of operational comments and maintenance tickets to validate Frontier AI audit discovery.

### Stage 2: Beta Pilot at Narven Termal Kasaba
* Deploy the single-tenant Vercel + Neon instance for Narven.
* Run parallel operations alongside existing systems for 30 days.
* Connect physical RFID door locks and turnstiles via the hardware adapter layer.
* Live two-way sync with Narven's Logo/Mikro accounting system.

### Stage 3: Packaging & Multi-Facility Commercialization
* Productize deployment templates for subsequent luxury resorts and timeshare complexes.
* Central licensing dashboard monitoring client tenant heartbeats.
