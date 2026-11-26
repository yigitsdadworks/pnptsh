# Research 009: Exhaustive Competitor Matrix (Turkish & Global PMS), Front Office, Cashiering, Night Audit & 120+ Reporting Encyclopedia

**Project:** Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`)  
**Flagship Deployment Target:** Narven Termal Kasaba (Bolu, Türkiye) — Hybrid Resort Hotel, Thermal Day-Use Wellness Complex & Fractional/Timeshare (*Devremülk / Devre Tatil*) Village  
**Document Type:** Principal Hospitality Product Specification, Retrospective Architectural Rationale & Functional Superset Encyclopedia  
**Scope:** Complete functional benchmarking of 9 Turkish PMS platforms and 11 Global PMS platforms; screen-level & button-level Front Office/Reservation specifications with architectural reasoning; 4-Ledger Cashiering, City Ledger (AR), Credit Card Pre-Auth & 20-Step Night Audit specifications; and the Master 125-Report Hospitality Catalog.

---

## Section 1: Exhaustive Competitor Feature Matrix (Turkish & Global PMS)

### 1.1 Architectural & Market Positioning Profiles of Benchmarked Systems

#### A. Turkish PMS & Hospitality Ecosystem (9 Platforms)
1. **ElektraWeb (Talya Bilişim):**
   - **Architecture:** 100% Cloud-native SaaS (HTML5/Web + Mobile Apps) with optional local hardware bridge for keycard encoders, passport scanners (*Kimlikokur*), fiscal printers, and PBX.
   - **Core Strengths:** Market leader in Turkish thermal resorts and timeshare (*devremülk*) hybrids (e.g., Akrones Termal, Sandıklı Termal). Includes native *Devremülk & Devre Tatil* module (period/week definitions, maintenance fee/aidat tracking, sales rep commission tiers, rental pool split), Thermal/Spa cure session & turnstile management, full General Ledger (*Genel Muhasebe*), Stock/Cost Control (*Stok/Maliyet*), Purchasing, Fixed Assets (*Demirbaş*), and native Turkish statutory compliance (KBS Police/Jandarma, GİB e-Fatura, e-Arşiv, e-Adisyon, e-İrsaliye, e-Defter, 2% Konaklama Vergisi, TÜİK/Bakanlık reports).
   - **Product Rationale & Lesson for Panoptesh:** ElektraWeb proves that Turkish thermal/timeshare resorts refuse to buy fragmented best-of-breed SaaS tools that require fragile third-party connectors for GİB e-Fatura, KBS, and Aidat collection. Panoptesh must match ElektraWeb's all-in-one Turkish statutory and timeshare breadth while surpassing its UI ergonomics and sub-ledger financial rigor.
2. **Sedna PMS (Veboni / Kod Yazılım):**
   - **Architecture:** Hybrid Enterprise (On-Premise SQL Server + Sedna Cloud / Mobile extensions).
   - **Core Strengths:** Heavyweight standard in large Antalya/Aegean 5-star All-Inclusive resorts. Deep Tour Operator contract & complex EB (Early Booking), long-stay, child-tier age matrix, and allotment/release period calculation engine. Strong integration with RFID wristbands, turnstiles, POS, Cost Control, and HR/Payroll.
   - **Product Rationale & Lesson for Panoptesh:** Sedna's contract calculation engine handles overlapping early-booking discounts, free-child age brackets (e.g., 1st child 0–11.99 free, 2nd child 2–5.99 50%), and Tour Operator spoofing. Panoptesh must embed this exact contract solver for agency wholesale blocks.
3. **Amonra PMS:**
   - **Architecture:** Enterprise On-Premise / Private Cloud relational architecture.
   - **Core Strengths:** Built for high-volume resort chains and multi-property cost centers. Excels in multi-currency Tour Operator invoicing, complex agency re-invoicing rules, F&B recipe & yield cost accounting, and granular financial audit trails.
4. **RMOS (RMOS Otel Yönetim Sistemleri):**
   - **Architecture:** Hybrid Desktop/SQL & Cloud Web modules.
   - **Core Strengths:** Deeply entrenched in Turkish coastal and thermal resorts; tightly couples Front Office, POS, Stock/Inventory, Purchasing, Fixed Assets, and Official Turkish Uniform Chart of Accounts (*Tek Düzen Hesap Planı* - TDHP) with automated nightly journal vouchers (*mahsup fişi*).
5. **Mod Otel:**
   - **Architecture:** Windows/Hybrid SQL with web reservation extensions.
   - **Core Strengths:** Streamlined, rapid-deployment UI for small-to-midsize city and boutique hotels. Fast visual Room Rack, one-click KBS submission, basic cashiering, and low training overhead.
6. **Asyasoft:**
   - **Architecture:** Hybrid On-Premise & Cloud Web suite.
   - **Core Strengths:** Rich operational sub-modules including built-in Guest Relations (CRM), automated birthday/anniversary triggers, survey/feedback scoring, Lost & Found (*Kayıp Eşya*), Kiosk self-check-in, Banquet/Conference management, and detailed Tour Operator contract simulation.
7. **Dia Otel (DİA Kurumsal Yönetim Sistemi):**
   - **Architecture:** 100% Cloud-native ERP + PMS on a unified database.
   - **Core Strengths:** Unlike standalone PMS tools that require XML/API bridges to external accounting software (Logo, Mikro, Netsis), Dia Otel runs Front Office, POS, e-Fatura/e-Arşiv, Warehouse/Inventory, HR/Payroll, and Official Accounting inside the exact same ERP ledger in real time.
   - **Product Rationale & Lesson for Panoptesh:** Eliminating sync lag between Front Office folios and General Ledger accounting prevents end-of-month reconciliation nightmares. Panoptesh must emit double-entry GL journal lines natively from every folio transaction.
8. **HMS Otel Programı:**
   - **Architecture:** Cloud-native SaaS designed for SMB, boutique, and aparthotels.
   - **Core Strengths:** Built-in Channel Manager and Commission-Free Booking Engine, responsive mobile/tablet UI, automated KBS, and rapid onboarding without local servers.
9. **HotelRunner:**
   - **Architecture:** Cloud-native B2B Distribution, Channel Manager, Booking Engine & lightweight PMS.
   - **Core Strengths:** Industry-leading OTA connectivity (300+ channels, direct Turkish OTA integrations like ETS, Jolly, Tatilbudur, Setur), metasearch management, rate parity rules, and unified inbox/CRM.

#### B. Global PMS & Hospitality Platforms (11 Platforms)
1. **Oracle Hospitality OPERA Cloud (and OPERA 5):**
   - **Architecture:** Enterprise Cloud SaaS (built on Oracle Cloud Infrastructure) with OHIP (Oracle Hospitality Integration Platform) REST APIs.
   - **Core Strengths:** The undisputed global enterprise benchmark. Defines the industry standard for 4-Ledger accounting (Guest, Deposit, AR/City Ledger, Package Wrapper Ledger), 8-Window Folio routing, complex Sharewiths (Entire, Full, Split), Package Profit/Loss write-offs, multi-property Central Reservation System (CRS), and 300+ configurable reports.
   - **Product Rationale & Lesson for Panoptesh:** Any experienced Front Office Manager or Financial Controller hired by Narven or a 5-star chain will judge Panoptesh against Opera's cashiering, routing, sharewith, and trial-balance mechanics. Panoptesh adopts Opera's exact 4-ledger accounting model and 8-window folio semantics while replacing Opera's complex legacy screen navigation with a modern keyboard-first + touch-friendly UI.
2. **Mews:**
   - **Architecture:** Cloud-native, mobile-first SaaS with Open API & 1,000+ Marketplace integrations.
   - **Core Strengths:** Eliminates traditional "Night Audit" system lockouts via continuous real-time accounting; pioneered **Mews Spaces** (selling inventory by the hour, day, or month—beds, rooms, coworking desks, parking spots, thermal cabanas), native embedded PCI-DSS P2PE **Mews Payments** (auto-tokenization, automated pre-auth and no-show charging), and Atomize AI Revenue Management.
   - **Product Rationale & Lesson for Panoptesh:** Mews Spaces is the ideal blueprint for Narven's **Thermal Day-Use Rooms, Private Family Baths (*Aile Banyoları*), and VIP Cabanas** where spaces are booked in hourly or half-day time slots alongside overnight stays.
3. **Cloudbeds:**
   - **Architecture:** Unified all-in-one Cloud SaaS for independent properties and groups.
   - **Core Strengths:** Combines PMS, native 300+ OTA Channel Manager, Booking Engine, **PIE (Pricing Intelligence Engine)**, Cloudbeds Payments, and **Whistle** guest engagement/messaging in a single UI.
4. **Apaleo:**
   - **Architecture:** API-first, headless/MACH-architecture Cloud PMS ("The Open Hospitality Platform").
   - **Core Strengths:** Every single PMS function is exposed via sub-100ms REST APIs and webhooks. Separates sub-ledger financial accounting cleanly from operational workflows, making it ideal for custom guest apps, aparthotels, and multi-brand portfolios.
5. **Protel / Planet:**
   - **Architecture:** Enterprise Cloud (Protel Air) & Hybrid On-Premise (Protel MPE/SPE) coupled with Planet Payment gateway.
   - **Core Strengths:** Deep DACH/European and Turkish 5-star chain presence (distributed by Protel Turkey); comprehensive Conference & Banqueting, multi-property central profiles, and unified POS+PMS payment reconciliation via Planet Pay.
6. **Infor HMS:**
   - **Architecture:** Multi-tenant AWS Cloud enterprise PMS built on Infor OS.
   - **Core Strengths:** Built for mega-resorts, casinos, and global chains; pairs deep gaming/resort player profiling with Infor EAM (Enterprise Asset Management) for heavy engineering/preventive maintenance and Infor Birst BI analytics.
7. **Stayntouch:**
   - **Architecture:** Touch-optimized, tablet-native Cloud PMS.
   - **Core Strengths:** Designed to eliminate the physical front desk podium; roving iPad check-in, native ID scanning, **Zest** mobile web check-in/out with automated upsell tiers, smart room assignment scoring, and mobile housekeeping.
8. **Agilysys (Versa / Stay + InfoGenesis POS):**
   - **Architecture:** Enterprise Cloud-native resort suite.
   - **Core Strengths:** **Single Guest Itinerary** across rooms, Spa (`rGuest Spa`), Golf, Activities, and F&B (`InfoGenesis POS` with resilient offline terminal mode). Deep condo-hotel and resort owner accounting.
9. **Maestro PMS:**
   - **Architecture:** All-in-one Cloud / On-Premise single-vendor resort suite.
   - **Core Strengths:** Single-database integration of Front Office, Condo/Timeshare Owner Management, Spa & Activities Scheduling, Sales & Catering, Club Membership, and Retail POS without third-party middleware sync issues.
10. **Clock PMS+:**
    - **Architecture:** Cloud-native all-in-one PMS + POS + Channel Manager + Guest App.
    - **Core Strengths:** App-free Self-Service Portal (digital reg card, online payment, room selection, mobile key), built-in F&B POS, yield management rules, and automated folio issuance.
11. **RMS Cloud:**
    - **Architecture:** Cloud-native multi-vertical accommodation platform.
    - **Core Strengths:** Unmatched flexibility for mixed-inventory resorts, holiday villages, glamping, and long-stay units; includes a **Dynamic Tariff Engine**, metered utility billing (electricity/water/gas reading onto guest/owner folios), and Owner Portal accounting.
    - **Product Rationale & Lesson for Panoptesh:** RMS Cloud's utility metering (charging electricity/heating/hot thermal water consumption by meter reading directly to long-stay or timeshare owner folios) is directly applicable to Narven's fractional/timeshare villas during winter peak heating months in Bolu.

---

### 1.2 Exhaustive 65-Capability Competitor Matrix

**Legend:**
- `★★★` = **Native Deep Enterprise Capability** (Best-in-class, full edge-case support, zero external middleware required)
- `★★☆` = **Native Standard Capability** (Covers core operational flows; limited complex edge cases)
- `★☆☆` = **Basic / Partial / Add-on** (Minimal implementation or requires paid internal module)
- `🔌` = **3rd-Party Integration Only** (Supported via Marketplace / OHIP / XML API bridge)
- `❌` = **Not Supported**

#### Table 1A: Turkish PMS Systems (9 Platforms) vs. Panoptesh Target

| # | Functional Capability | ElektraWeb | Sedna PMS | Amonra | RMOS | Mod Otel | Asyasoft | Dia Otel | HMS | HotelRunner | **Panoptesh** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A** | **RESERVATIONS & INVENTORY ENGINE** | | | | | | | | | | |
| 1 | Multi-Room / Multi-Segment Single PNR Reservation | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | **★★★** |
| 2 | Daily Rate Grid / Mid-Stay Rate Code Switching | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★☆ | ★★☆ | ★★☆ | **★★★** |
| 3 | Sharewiths (Multiple Folios/Dates in 1 Physical Room) | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 4 | Accompanying / Non-Folio Guest Identity Tracking | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★☆☆ | **★★★** |
| 5 | Sub-Daily / Hourly / Thermal Day-Use Inventory Buckets | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ★☆☆ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | **★★★** |
| 6 | Component / Virtual Suites (Connecting Room Combos) | ★★☆ | ★★☆ | ★★☆ | ★★☆ | ❌ | ★☆☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 7 | Waitlist Queue with Auto-Availability Offer Engine | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | ★☆☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 8 | Overbooking Guardrails by Room Type vs House Level | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★☆☆ | ★★☆ | **★★★** |
| 9 | Complex Tour Operator Contracts (EB, Child Age Matrix, Spoofing) | ★★★ | ★★★ | ★★★ | ★★★ | ❌ | ★★★ | ★★☆ | ❌ | ❌ | **★★★** |
| 10 | Group Blocks (Elastic/Shoulder Dates, Wash Schedule, Rooming List) | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| **B** | **FRONT OFFICE & GUEST JOURNEY** | | | | | | | | | | |
| 11 | Visual Drag-and-Drop Tape Chart (Room Rack) with Lock Pin | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 12 | AI / Rule-Based Auto-Room Assignment (Floor/Wing/Wear-Balance) | ★★☆ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ★☆☆ | ❌ | ❌ | ❌ | **★★★** |
| 13 | Incognito / Confidential / VIP Masking across PBX & Reports | ★★★ | ★★★ | ★★☆ | ★★☆ | ❌ | ★★☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 14 | Walk / Relocation Workflow (Partner Hotel, Cost Absorption) | ★★☆ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ★☆☆ | ❌ | ❌ | ❌ | **★★★** |
| 15 | Room Move Workflow (Reason Code, Rate Keep vs Upgrade, HK Alert) | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | **★★★** |
| 16 | Inter-Department Traces & Automated Action Reminders | ★★★ | ★★★ | ★★☆ | ★★☆ | ★☆☆ | ★★★ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 17 | Wake-Up Call Automation (PBX Integration + Escalation Log) | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 18 | Pre-Arrival Web Check-In, Digital Reg Card & E-Signature | ★★★ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ★★☆ | ★☆☆ | ★☆☆ | ★☆☆ | **★★★** |
| 19 | Self-Service Kiosk Check-In/Out (ID OCR + Key Encoder + POS) | ★★★ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ★★☆ | ❌ | ❌ | ❌ | **★★★** |
| 20 | Mobile Digital Key (BLE / NFC / Apple & Google Wallet) | ★★★ | 🔌 | 🔌 | 🔌 | ❌ | 🔌 | ❌ | ❌ | ❌ | **★★★** |
| **C** | **CASHIERING, FOLIOS, AR & NIGHT AUDIT** | | | | | | | | | | |
| 21 | Multi-Window Folio (8+ Windows per Guest) & Drag-Drop Split | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★☆☆ | **★★★** |
| 22 | Automated Charge Routing Rules (By Trx Code, %, Limit, Window) | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 23 | 4-Ledger Architecture (Guest, Deposit, City/AR, Package Wrapper) | ★★☆ | ★★☆ | ★★☆ | ★★☆ | ❌ | ★★☆ | ★★☆ | ❌ | ❌ | **★★★** |
| 24 | Package Allowance Wrapper (Consumed vs Unconsumed Profit/Loss) | ★★☆ | ★★★ | ★★★ | ★★☆ | ❌ | ★★☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 25 | Credit Card Pre-Auth & Nightly Incremental Top-Up Engine | ★★☆ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ★☆☆ | ❌ | ❌ | ❌ | **★★★** |
| 26 | Dynamic Currency Conversion (DCC) & Multi-Currency Cash Drawer | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 27 | Deposit Schedules (1st Night / % / Fixed) & Auto-Cancel Rules | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | ★★☆ | ★★☆ | ★★☆ | ★★☆ | **★★★** |
| 28 | City Ledger (AR) Credit Limits, Aging, Dunning & Statement Merge | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★★ | ★☆☆ | ❌ | **★★★** |
| 29 | Comp & House Use Approval Workflow + Deemed VAT Calculation | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 30 | Blind Cashier Shift Drop & Over/Short Variance Posting | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 31 | Zero-Downtime / Automated 20-Step Night Audit Engine | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| **D** | **HOUSEKEEPING, MAINTENANCE & FACILITY OPERATIONS** | | | | | | | | | | |
| 32 | Real-Time Mobile Housekeeping App (Clean/Dirty/Inspected, Minibar) | ★★★ | ★★★ | ★★☆ | ★★☆ | ★☆☆ | ★★★ | ★★☆ | ★★☆ | ★★☆ | **★★★** |
| 33 | Attendant Credit/Points Workload Balancing & Section Auto-Split | ★★★ | ★★☆ | ★★☆ | ★★☆ | ❌ | ★★☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 34 | Room vs Sleep/Skip Discrepancy Detection Matrix | ★★★ | ★★★ | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ★☆☆ | ❌ | **★★★** |
| 35 | Out of Order (OOO) vs Out of Service (OOS) Inventory Deduction | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★☆ | ★★☆ | ★☆☆ | **★★★** |
| 36 | Preventive Maintenance Work Orders & Asset Lifecycle Tracking | ★★★ | ★★★ | ★★☆ | ★★★ | ❌ | ★★☆ | ★★☆ | ❌ | ❌ | **★★★** |
| **E** | **TIMESHARE (DEVREMÜLK), THERMAL SPA & RESORT VERTICALS** | | | | | | | | | | |
| 37 | Timeshare (*Devremülk*) Deed/Contract & Period/Week Calendar | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ❌ | ★☆☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 38 | Annual Maintenance Fee (*Aidat*), Penalty & Utility Meter Billing | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ❌ | ★☆☆ | ★★☆ | ❌ | ❌ | **★★★** |
| 39 | Owner Rental Pool (*Kiralama Havuzu*) Revenue Split & Statements | ★★★ | ★★☆ | ★☆☆ | ★☆☆ | ❌ | ❌ | ❌ | ❌ | ❌ | **★★★** |
| 40 | Timeshare Field Sales CRM, Promissory Notes (*Senet*) & Commissions | ★★★ | ★☆☆ | ❌ | ★☆☆ | ❌ | ❌ | ★★☆ | ❌ | ❌ | **★★★** |
| 41 | Thermal Spa, Family Bath (*Aile Banyosu*) & Cure Appointment Grid | ★★★ | ★★★ | ★★☆ | ★★☆ | ❌ | ★★☆ | ★☆☆ | ❌ | ❌ | **★★★** |
| 42 | RFID Wristband / Turnstile Access Control & Cashless Wallet | ★★★ | ★★★ | ★★☆ | ★★☆ | ❌ | ★★☆ | ❌ | ❌ | ❌ | **★★★** |
| 43 | Native F&B POS, Recipe Costing & Stock/Warehouse ERP | ★★★ | ★★★ | ★★★ | ★★★ | ❌ | ★★☆ | ★★★ | ★☆☆ | ❌ | **★★★** |
| **F** | **TURKISH STATUTORY, FISCAL & ENTERPRISE COMPLIANCE** | | | | | | | | | | |
| 44 | Live KBS (Emniyet & Jandarma XML/SOAP Web Service + Auto-Out) | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| 45 | GİB e-Fatura, e-Arşiv, e-Adisyon & e-Defter Direct Integration | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| 46 | Turkish 2% Accommodation Tax (*Konaklama Vergisi* Code 0059) | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| 47 | TCMB Daily Forex Auto-Fetch & Exchange Rate Difference Invoices | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 48 | TÜİK & Ministry of Culture/Tourism Monthly Nationality XML/Excel | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★☆ | ★★☆ | ❌ | **★★★** |
| 49 | Law No. 5651 Guest Wi-Fi Hotspot Captive Portal & IP/MAC Logging | ★★★ | ★★★ | ★★☆ | ★★☆ | 🔌 | ★★☆ | 🔌 | 🔌 | ❌ | **★★★** |
| 50 | KVKK / GDPR Explicit Consent (*Açık Rıza*), IYS & Anonymization | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★☆☆ | ★★☆ | ★★★ | ★☆☆ | ★★☆ | **★★★** |

---

#### Table 1B: Global PMS Systems (11 Platforms) vs. Panoptesh Target

| # | Functional Capability | Opera Cloud | Mews | Cloudbeds | Apaleo | Protel / Planet | Infor HMS | Stayntouch | Agilysys | Maestro | Clock PMS+ | RMS Cloud | **Panoptesh** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A** | **RESERVATIONS & INVENTORY ENGINE** | | | | | | | | | | | | |
| 1 | Multi-Room / Multi-Segment Single PNR | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 2 | Daily Rate Grid / Mid-Stay Rate Switch | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 3 | Sharewiths (Entire / Full / Split / Per-Bed) | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 4 | Accompanying / Non-Folio Guests | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 5 | Sub-Daily / Hourly / Day-Use Inventory | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★★ | **★★★** |
| 6 | Component / Virtual Suites (Connecting) | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 7 | Waitlist Priority & Auto-Offer Engine | ★★★ | ★☆☆ | ❌ | 🔌 | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★★ | ★☆☆ | ★★☆ | **★★★** |
| 8 | Overbooking Guardrails (Room Type & House) | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 9 | Complex European Tour Operator Contracts | ★★★ | ★☆☆ | ★☆☆ | 🔌 | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ★★☆ | ★★☆ | ★★☆ | **★★★** |
| 10 | Group Blocks (Wash, Elastic, Sub-Allocations) | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| **B** | **FRONT OFFICE & GUEST JOURNEY** | | | | | | | | | | | | |
| 11 | Interactive Tape Chart with Do-Not-Move Lock | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 12 | AI / Rule-Based Smart Room Assignment | ★★★ | ★★★ | ★☆☆ | 🔌 | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | **★★★** |
| 13 | Incognito / Confidential / VIP Masking | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 14 | Walk / Relocation Cost & Return-Stay Engine | ★★★ | ★☆☆ | ❌ | ❌ | ★★☆ | ★★★ | ★☆☆ | ★★☆ | ★★☆ | ❌ | ★☆☆ | **★★★** |
| 15 | Room Move Workflow (Rate Keep vs Upgrade) | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 16 | Inter-Department Traces & Action Alerts | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 17 | Wake-Up Call Automation (PBX / IVR / App) | ★★★ | 🔌 | 🔌 | 🔌 | ★★★ | ★★★ | 🔌 | ★★★ | ★★★ | 🔌 | ★★☆ | **★★★** |
| 18 | Pre-Arrival Web Check-In & Digital Reg Card | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 19 | Kiosk Self-Check-In/Out (ID + Key + Pay) | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| 20 | Digital Key (BLE / NFC / Apple Wallet) | ★★★ | ★★★ | 🔌 | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| **C** | **CASHIERING, FOLIOS, AR & NIGHT AUDIT** | | | | | | | | | | | | |
| 21 | 8-Window Folio & Granular Line-Item Split | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 22 | Automated Charge Routing (By Code/Limit/%) | ★★★ | ★★★ | ★☆☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 23 | 4-Ledger Accounting (Guest/Dep/AR/Package) | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 24 | Package Allowance Wrapper (Profit/Loss) | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 25 | Credit Card Pre-Auth & Nightly Incremental | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 26 | Dynamic Currency Conversion (DCC) & FX | ★★★ | ★★★ | ★☆☆ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★☆ | ★★☆ | ★★☆ | **★★★** |
| 27 | Deposit Schedules & Auto-Cancel Deadlines | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 28 | City Ledger (AR) Credit Limit, Aging, Dunning | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 29 | Comp & House Use Authorizer + Tax Rules | ★★★ | ★★☆ | ★☆☆ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 30 | Blind Cashier Shift Drop & Over/Short | ★★★ | ★★☆ | ★★☆ | ★☆☆ | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★☆ | ★★★ | **★★★** |
| 31 | Night Audit (20-Step or Continuous Ledger) | ★★★ | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| **D** | **HOUSEKEEPING, MAINTENANCE & VERTICALS** | | | | | | | | | | | | |
| 32 | Mobile Housekeeping App + Minibar Posting | ★★★ | ★★★ | ★★★ | 🔌 | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 33 | Attendant Credit/Points Workload Balancing | ★★★ | ★★☆ | ★★☆ | 🔌 | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 34 | Sleep / Skip Discrepancy Resolution Engine | ★★★ | ★★☆ | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | **★★★** |
| 35 | OOO vs OOS Inventory Deduction Toggle | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 36 | Native Timeshare / Condo Owner Accounting | ★★★ | ❌ | ❌ | ❌ | ★☆☆ | ★★☆ | ❌ | ★★★ | ★★★ | ❌ | ★★★ | **★★★** |
| 37 | Metered Utility Billing (Electric/Water/Gas) | ★☆☆ | ❌ | ❌ | ❌ | ❌ | ★☆☆ | ❌ | ★☆☆ | ★★☆ | ❌ | ★★★ | **★★★** |
| 38 | Native Spa, Thermal & Activity Scheduling | 🔌 | 🔌 | 🔌 | 🔌 | 🔌 | ★★☆ | 🔌 | ★★★ | ★★★ | ★☆☆ | ★☆☆ | **★★★** |
| 39 | Native F&B POS + Offline Terminal Resilience | ★★★ | ★★★ | 🔌 | 🔌 | ★★★ | ★★★ | 🔌 | ★★★ | ★★★ | ★★★ | ★★☆ | **★★★** |
| 40 | Native Turkish KBS / GİB e-Fatura / TÜİK | 🔌 | 🔌 | 🔌 | 🔌 | ★★★ | 🔌 | ❌ | ❌ | ❌ | 🔌 | ❌ | **★★★** |

#### Table 1C: Additional Deep Enterprise & Resort Capabilities (Capabilities 51–65 Across Top Benchmark Leaders)

| # | Advanced Enterprise Capability | ElektraWeb | Sedna PMS | Opera Cloud | Mews | Apaleo | Maestro | RMS Cloud | **Panoptesh** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 51 | **Multi-Property Central Reservation System (CRS)** with cross-selling | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 52 | **Centralized Single Guest Profile** across Hotel, Timeshare & Day-Spa | ★★★ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 53 | **Split-Inventory Physical Room** (Lock-off Villa = 1×2BR or 1×1BR + 1×Studio) | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★★ | ★★★ | **★★★** |
| 54 | **Travel Agent Commission Calculation** (Net vs Gross, Bank File Export) | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★★ | **★★★** |
| 55 | **OTA Virtual Credit Card (VCC)** Auto-Activation Date & Exact-Balance Charge | ★★☆ | ★☆☆ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | **★★★** |
| 56 | **Dynamic Attribute-Based Selling (ABS)** (Pay +₺250 for High Floor / Forest View) | ★☆☆ | ❌ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 57 | **All-Inclusive Meal Plan Entitlement Matrix** (Arrival Lunch vs Departure Lunch) | ★★★ | ★★★ | ★★★ | ★☆☆ | ★☆☆ | ★★☆ | ★★☆ | **★★★** |
| 58 | **Timeshare Exchange / Point Banking Engine** (Internal Week Swap & RCI Export) | ★★★ | ★☆☆ | ★★★ | ❌ | ❌ | ★★★ | ★★☆ | **★★★** |
| 59 | **Banquet & Event Order (BEO)** Function Diary with F&B Resource Locking | ★★★ | ★★☆ | ★★★ | 🔌 | 🔌 | ★★★ | ★★☆ | **★★★** |
| 60 | **Lost & Found Custody Workflow** (Photo, Storage Bin, Claim/Disposal Timer) | ★★★ | ★★☆ | ★★★ | 🔌 | 🔌 | ★★☆ | ★★☆ | **★★★** |
| 61 | **Guest Blacklist / Watchlist Enforcement** (Hard Block vs GM Override PIN) | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | ★★★ | ★★★ | **★★★** |
| 62 | **PBX Call Accounting** (Per-pulse tariffs, wake-up status, room status dial codes) | ★★★ | ★★★ | ★★★ | 🔌 | 🔌 | ★★★ | ★★★ | **★★★** |
| 63 | **Building Management System (BMS) / Smart Thermostat** Check-in/Out Trigger | ★★☆ | ★★☆ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★☆ | **★★★** |
| 64 | **Open Webhook & REST API Event Bus** (Sub-second push on state transitions) | ★★☆ | ★☆☆ | ★★★ | ★★★ | ★★★ | ★★☆ | ★★★ | **★★★** |
| 65 | **Offline Edge Continuity Mode** (Local key encoding & emergency room rack PDF) | ★★☆ | ★★★ | ★★★ | ★★☆ | ★☆☆ | ★★★ | ★★☆ | **★★★** |

---

## Section 2: Complete Reservation & Front Office Functional Encyclopedia

This section defines the concrete screens, data structures, UI buttons, state machines, edge-case toggles, and retrospective architectural rationale required for Panoptesh to serve as a complete superset of Oracle Opera Cloud, Mews, and ElektraWeb.

---

### 2.1 Individual, Multi-Room & Multi-Rate Reservations

#### A. Reservation Hierarchy (`BookingMaster` → `ReservationStay` → `DailyRateSlice`)
To support both individual guests and extended families booking multiple rooms under one confirmation, Panoptesh enforces a 3-tier reservation data model:
1. **`BookingMaster` (Super-PNR / Master Folder):**
   - Holds `MasterConfirmationNo` (e.g., `NRV-2026-884120`), Booker Profile (`BookerProfileId`), Agency/Company Profile, Source Code, Market Segment, Master Deposit Ledger balance, and Master Routing rules.
2. **`ReservationStay` (Sub-Reservation per Physical Room Allocation):**
   - Each room in a multi-room booking gets its own `ResStayId` (e.g., `884120-1`, `884120-2`), independent `ArrivalDate`, `DepartureDate`, `RoomTypeBooked`, `RoomTypeCharged` (*RTC* — crucial when upgrading a guest physically to a Suite while charging the Standard rate), `PhysicalRoomId`, `AdultCount`, `ChildCount`, `ChildAges[]` (e.g., `[4, 11]`), and `StayStatus` (`RESERVED`, `WAITLISTED`, `IN_HOUSE`, `CHECKED_OUT`, `NO_SHOW`, `CANCELLED`).
3. **`DailyRateSlice` (Nightly Rate & Package Breakdown Grid):**
   - Every night of a `ReservationStay` has a row in the **Daily Details Grid**, storing: `BusinessDate`, `RateCode`, `Currency`, `GrossAmount`, `NetAmount`, `TaxBreakdownJSON`, `PackageCodes[]`, `DiscountReasonCode`, `ManualOverrideFlag`, and `ApproverUserId`.

#### B. Multi-Rate / Mid-Stay Rate Switching ("Daily Details" Modal)
- **Operational Use Case:** A guest stays 5 nights at Narven: Wednesday–Thursday on `CORP-BB` (Corporate Bed & Breakfast at 3,500 TRY/night), Friday–Saturday on `WKND-THERMAL-HB` (Weekend Half-Board Thermal Package at 6,200 TRY/night), and Sunday on `COMP-LOYALTY` (0 TRY Free Night Voucher).
- **Screen Controls & Buttons:**
  - `[Daily Details / Fiyat Detayı]` button on the Reservation Screen opens a date-indexed spreadsheet grid.
  - `[Split Date Range / Tarih Aralığı Böl]` button allows selecting nights 3–4 and applying a different `RateCode`, `RoomTypeCharged (RTC)`, or `Adult/Child` count mid-stay without checking the guest out and back in.
  - `[Fixed Rate / Fiyat Sabitle]` checkbox: Locks the manually typed nightly rate so that subsequent modifications to arrival/departure dates or adult count do not trigger a rate recalculation from the tariff engine. Requires `Discount/Override Reason Code` dropdown (e.g., `GM_AUTH`, `SERVICE_RECOVERY`, `PRICE_MATCH`).
- **Architectural & Product Rationale:**
  - *Why decouple `RoomTypeBooked`, `RoomTypeCharged (RTC)`, and `PhysicalRoomId`?* In legacy PMS tools without RTC, if a receptionist assigns Room 401 (a Deluxe Villa) to a guest who booked a Standard Room because Standard Rooms are overbooked, any subsequent modification to the reservation (e.g., extending the stay by 1 night) accidentally recalculates the entire stay at the Deluxe Villa rate, causing heated disputes at check-out. Storing `RTC = STD` independently of `PhysicalRoomId = 401 (DLX)` guarantees pricing immutability during complimentary upgrades.

---

### 2.2 Sharewiths (Multiple Folios, Check-In Dates & Rate Splitting in One Physical Room)

A **Sharewith** occurs when two or more distinct `ReservationStay` records occupy the **exact same physical room** over fully or partially overlapping dates, each maintaining its own Guest Profile, Registration Card, KBS Police notification, and independent 8-window Folio.

```mermaid
flowchart TD
    Room["Physical Room 1402 (2BR Thermal Villa)"]
    Room --> ResA["Res #101: Ahmet Yılmaz (In: Mon, Out: Fri)"]
    Room --> ResB["Res #102: Mehmet Demir (In: Tue, Out: Fri)"]
    Room --> ResC["Res #103: Can Kaya (In: Wed, Out: Thu)"]
    
    Mode{"Share Rate Calculation Mode"}
    ResA & ResB & ResC --> Mode
    Mode -->|1. ENTIRE| Entire["Res #101 pays 100% (4,000 TRY)\nRes #102 & #103 pay 0.00 TRY"]
    Mode -->|2. SPLIT EVEN / CUSTOM| Split["Active Sharers on Night N divide 4,000 TRY\nMon: A=4000 | Tue: A=2000, B=2000 | Wed: A=1333.34, B=1333.33, C=1333.33"]
    Mode -->|3. FULL / PER-PERSON| Full["Each Sharer charged own Contract/Per-Bed Rate\nA=2,500 TRY, B=2,500 TRY, C=2,200 TRY"]
```

#### A. Four Sharewith Rate Calculation Modes (Opera Cloud + Mews Superset)
On the **Share Confirmation Screen** (`[Combine / Share Room]` button), the agent selects one of 4 calculation buttons:
1. **`[Entire Rate]` (Primary Payer / Zero-Rate Sharers):**
   - Primary Sharer (`Res #101`) is assigned 100% of the room rate. Secondary Sharers (`Res #102`, `Res #103`) have their `DailyRateSlice` automatically set to `0.00` for room & tax, while retaining their own active folio for minibar, spa, and restaurant incidentals.
2. **`[Split Rate]` (Equal or Custom Ratio Division):**
   - Divides the total room rate dynamically per night among all sharers whose stay dates cover that specific night (or who are checked in on that night).
   - **Rounding Remainder Rule:** When dividing 4,000 TRY by 3 sharers (`1,333.33 × 3 = 3,999.99`), the `0.01 TRY` rounding remainder is deterministically assigned to the Primary Sharer on Night 1 (or rotated nightly) so the sum always equals `4,000.00 TRY` to the exact kuruş.
   - Supports **Custom Percentage/Fixed Split** (e.g., Sharer A pays 70%, Sharer B pays 30%).
3. **`[Full Rate]` (Independent Rate per Sharer / Per-Bed Hostel & Camp Mode):**
   - Each sharer is charged their own independent rate code (e.g., Corporate Delegate A from Company X pays 3,000 TRY under Contract X; Delegate B from Company Y pays 3,200 TRY under Contract Y; or Thermal Cure Retreat guests booked per-bed in a 4-bed villa).
4. **`[Main Guest + Extra Bed Supplement]`:**
   - Primary sharer pays the Single/Double base rate; joining sharer's folio is charged only the Extra Adult Supplement (*İlave Yatak Farkı*) on the overlapping nights.

#### B. Staggered Arrival/Departure & No-Show Edge Cases in Sharewiths
- **Physical Inventory Deduction:** Whether a room has 1 guest or 4 Sharewith reservations, physical room inventory (`Rooms Occupied`) is deducted by **1**, while `Guests In-House (Pax)` sums the headcount across all active sharers.
- **Auto-Rebalance on Early Checkout or No-Show:**
  - If `Split Rate` is active between Sharer A and Sharer B (2,000 TRY each for a 4,000 TRY room), and Sharer B is marked `NO_SHOW` or checks out 2 days early, a system parameter (`RECALC_SHARE_RATE_ON_DEPARTURE`) prompts the Front Desk Agent:
    - *Option 1 (Auto-Absorb):* Reallocate 100% of the remaining nights' 4,000 TRY rate to Sharer A's Daily Rate Grid.
    - *Option 2 (Freeze Split):* Keep Sharer A at 2,000 TRY and post the uncollected 2,000 TRY to Sharer B's No-Show/Early Departure penalty folio.
- **Keycard Encoding for Staggered Sharers:** When Sharer B checks in on Tuesday into a room already occupied by Sharer A since Monday, the key encoder prompt defaults to **`[Duplicate / Add Key (Copy)]`** rather than **`[New Key (Overwrite)]`**, preventing Sharer B's new key from invalidating Sharer A's existing door keycard.
- **Architectural & Product Rationale:**
  - *Why is Sharewith critical for Narven?* At Narven Termal Kasaba, two couples or three corporate conference attendees frequently share a 2-Bedroom or 3-Bedroom Thermal Villa, arrive on different days, and each demand an official **GİB e-Fatura** issued to their own separate company tax number (*Vergi Kimlik Numarası*) for their exact share of nights. Without native Sharewiths, receptionists create "dummy rooms" (e.g., Room 9001), which corrupts occupancy statistics, breaks KBS room numbers, and causes housekeeping discrepancies.

---

### 2.3 Accompanying / Non-Paying Guests (*Beraberindeki Misafirler*)

- **Distinction from Sharewiths:** When a family (husband, wife, two children) stays together on a single bill and arrives/departs on the same dates, creating 4 separate Sharewith reservations is unnecessary overhead. Instead, one `ReservationStay` holds the primary guest and attaches **Accompanying Guests** (*Refakatçi / Beraberindeki Kişiler*).
- **Screen & Workflow:**
  - Inside the Reservation screen, the **`[Accompanying Guests (F4)]`** panel lists every occupant in the room.
  - **Mandatory Fields per Occupant (for Turkish KBS Law No. 1774):** `FirstName`, `LastName`, `TCKimlikNo` (11-digit checksum validated) or `PassportNo`, `Nationality`, `BirthDate`, `FatherName`, `MotherName`, `Gender`, `RelationshipToPrimary` (`SPOUSE`, `CHILD`, `PARENT`, `COMPANION`, `CAREGIVER`), and `WristbandRFIDTag`.
  - **Folio Toggle:** Accompanying guests do **not** have their own independent reservation number, OR they can optionally be mapped to a dedicated Folio Window (e.g., Window 3) and given a **POS Charging Limit** (e.g., Teenager wristband allowed max 500 TRY/day at the snack bar, auto-blocked at POS when exceeded).
  - **Individual KBS Check-In/Out:** If the husband leaves Narven on Wednesday for business in Ankara and returns Friday while his family remains in the room, the receptionist clicks **`[KBS Partial Check-Out / Kısmi Çıkış]`** solely on his row in the Accompanying Guest grid without checking out the room.
- **Architectural & Product Rationale:**
  - Turkish Jandarma/Emniyet KBS inspections fine hotels heavily if every single person sleeping in the room (including infants and spouses arriving 4 hours after the primary guest) is not transmitted to KBS in real time. Separating `AccompanyingGuest` lifecycle state (`EXPECTED`, `KBS_CHECKED_IN`, `KBS_CHECKED_OUT`) from the room's financial `ReservationStay` state enables partial family arrivals/departures with zero folio disruption.

---

### 2.4 Incognito / VIP / Confidential Guest Masking

High-profile politicians, celebrities, judicial officials, or guests requesting domestic privacy require strict identity masking across physical and digital touchpoints.

- **Three Privacy Tiers (`PrivacyLevel` Enum):**
  1. **`STANDARD`:** Normal display on all screens, PBX, POS, and reports.
  2. **`DO_NOT_DISTURB_DIRECTORY` (Silent In-House):** Guest appears normally to Front Desk staff, but PBX operators and external callers receive an automated *"No guest registered under that name"* banner. Doorbell and room phone external transfers are hard-blocked.
  3. **`INCOGNITO / PSEUDONYM` (Full Alias Masking):**
     - Clicking **`[Enable Incognito]`** opens two fields: `AliasFirstName` and `AliasLastName` (e.g., *"Bay Kaya"*).
     - Across Housekeeping boards, Restaurant POS guest lookup, Spa appointment screens, and printed Arrivals/In-House reports, only the **Alias Name** is displayed.
     - Viewing the real legal name and ID requires the `VIEW_INCOGNITO_IDENTITY` RBAC permission (restricted to GM, Front Office Manager, and Night Manager), and every view event is written to the immutable `SecurityAuditLog`.
     - **Statutory Exception (KBS & e-Fatura):** Even when `INCOGNITO` is active internally, the background KBS Police/Jandarma XML transmission sends the guest's **verified legal identity** directly to law enforcement.
- **Architectural & Product Rationale:**
  - In many Turkish hotels, receptionists hide VIPs by typing fake names directly into the `FirstName`/`LastName` fields, which then causes KBS Police transmission errors or prints an invalid name on the GİB e-Arşiv invoice. By storing `LegalIdentity` and `DisplayAlias` as separate columns on `ReservationStay`, Panoptesh guarantees 100% legal/fiscal compliance in the background while masking operational screens and printed housekeeping sheets.

---

### 2.5 Waitlist Priority & Auto-Offer Engine

When a desired room type, thermal villa, or timeshare period is sold out, the agent clicks **`[Move to Waitlist]`** instead of turning the guest away.

- **Waitlist Data Fields:**
  - `WaitlistReasonCode` (`SOLD_OUT_ROOM_TYPE`, `SOLD_OUT_HOUSE`, `RATE_CLOSED`, `SPECIFIC_VILLA_REQUEST`), `PriorityScore` (0–100, auto-calculated from VIP Tier + Timeshare Owner Status + Length of Stay + Total Est. Revenue), `ExpirationTimestamp` (when the guest no longer needs the room), and `AutoOfferChannel` (`SMS + WhatsApp + Email`).
- **Event-Driven Auto-Offer Workflow:**
  1. When an existing reservation cancels, shortens its stay, or is moved to another room type, the **Inventory Release Listener** checks the Waitlist Queue for overlapping dates.
  2. Candidates are ranked by `PriorityScore DESC, CreatedAt ASC`.
  3. **Mode A (Manual Desk Alert):** Pops up a persistent toast on the Reservations screen: *"Room Type 2BR-VILLA became available for 14–17 Nov. 3 Waitlisted Guests match. Top match: VIP Gold Ali Veli (Score: 92)."*
  4. **Mode B (Autonomous Hold & Offer Link):** System places a temporary **2-Hour Inventory Hold** on the released room (so OTAs cannot snatch it before the waitlisted VIP responds!) and sends a WhatsApp/SMS payment link to the #1 waitlisted guest. If paid within 120 minutes, the reservation transitions `WAITLISTED → RESERVED`; if expired, the hold automatically cascades to Candidate #2.
- **Architectural & Product Rationale:**
  - When a cancellation occurs in a standard PMS with 2-way OTA Channel Manager sync, the released room is immediately pushed to Booking.com/Expedia (at 15–18% commission) before the reservation agent even notices a direct VIP was on the waitlist. Placing an automatic 2-hour Channel Manager hold while messaging the waitlisted direct guest captures high-margin, zero-commission revenue.

---

### 2.6 Overbooking Walk / Relocation Management

When house or room-type overbooking results in a physical room shortage at check-in, the guest must be relocated ("Walked") to a comparable partner hotel (e.g., Gazelle Resort or Karpalas in Bolu).

- **Screen & Workflow (`[Walk / Relocate Guest]` Button on Arrival Row):**
  1. **Select Partner Hotel:** Dropdown of pre-configured partner hotels (`PartnerHotelId`, contact person, contracted walk rate, distance).
  2. **Reservation Status Transition:** Sets status to `WALKED` (distinct from `NO_SHOW` and `CANCELLED` so occupancy statistics, OTA commission exemptions, and Walk Reports remain accurate).
  3. **Automated Financial & Operational Package:**
     - Generates a **Relocation Authorization Voucher** (PDF/WhatsApp) addressed to the partner hotel specifying what Narven is paying for (e.g., 1 Night Room & Tax + Breakfast + Round-trip VIP Transfer).
     - Creates an automatic expense accrual / AP Payable or City Ledger offset entry under Transaction Code `9150 - Walked Guest Expense`.
     - **Multi-Night Return-Stay Priority ("Bounce-Back"):** If the guest booked 4 nights and is only walked for Night 1:
       - The system automatically splits the reservation: Night 1 = `WALKED`, Nights 2–4 = `RESERVED (PRIORITY_RETURN)`.
       - Places a **Hard Lock** on the best upgraded room or villa for Day 2 morning, schedules a morning Housekeeping priority clean (`09:00 AM`), creates a Concierge Trace to pick up the guest and their luggage from the partner hotel at `11:00 AM`, and places an automated GM Welcome Amenity (`VIP-WALK-RECOVERY`) in the room.
- **Architectural & Product Rationale:**
  - Walking a guest is the highest-friction moment in hospitality. If the receptionist marks the guest as `CANCELLED` or `NO_SHOW`, the system either tries to charge the guest a No-Show penalty (infuriating an already walked guest) or loses track of their Day 2 return stay. Dedicated `WALKED` state management automates both the accounting liability and the Day 2 VIP recovery workflow.

---

### 2.7 Day-Use / Hourly Room & Thermal Cabana Inventory (*Günübirlik / Saatlik Kullanım*)

For **Narven Termal Kasaba**, Day-Use is a primary revenue pillar: guests rent hotel rooms for 09:00–18:00 thermal day use, or book **Private Family Thermal Baths (*Özel Aile Banyoları*)** in 90-minute or 2-hour slots with a 30-minute housekeeping sanitization buffer.

- **Dual Inventory Time-Slot Engine (Mews Spaces + ElektraWeb Thermal Model):**
  - Every bookable unit has a `TimeUnitConfig`: `NIGHTLY`, `DAY_USE_WINDOW` (e.g., `10:00–18:00`), or `HOURLY_SLOTS` (e.g., `09:00–11:00`, `11:30–13:30`, `14:00–16:00`, `16:30–18:30`, `19:00–21:00`).
  - **Zero-Night Stay (`Nights = 0`):** Arrival Date == Departure Date (`2026-11-04` to `2026-11-04`).
  - **Same-Day Turnover Coupled with Overnight Stay:**
    - A physical room departing at `10:00 AM` can be sold as a `DAY_USE` room from `11:00 AM – 16:00 PM`, cleaned between `16:00 – 17:00 PM`, and checked in as an `OVERNIGHT` arrival at `17:00 PM`—generating **2.0x room yield** on a single physical key!
    - **Housekeeping Turnover State Machine:** When a `DAY_USE` reservation checks out at `16:00`, the room immediately transitions to `DIRTY (RUSH_TURNOVER)` and triggers a high-priority push notification to the floor attendant's mobile app.
  - **Statistical Treatment Toggle (USALI Compliance):** Day-Use rooms are tracked separately in `DayUseRoomsSold` and `DayUseRevenue`. On the Manager Flash Report, a configurable USALI 11th Revised Edition toggle determines whether Day-Use revenue is included in ADR/RevPAR numerator while excluding Day-Use rooms from the overnight `Available Rooms` denominator, or reported on a dedicated *Day-Use & Thermal Cabin KPI* line.
- **Architectural & Product Rationale:**
  - Legacy PMS architectures index room inventory strictly by `Date` (`YYYY-MM-DD`), making it mathematically impossible to book a room from 10:00–16:00 and again at 18:00 on the same date without creating fake room numbers (`101-DAY`). By indexing inventory reservations on `tstzrange(CheckInTimestamp, CheckOutTimestamp + CleaningBufferMinutes)` in PostgreSQL with an exclusion constraint (`EXCLUDE USING gist (physical_room_id WITH =, stay_ts_range WITH &&)`), Panoptesh natively prevents overlapping sub-daily bookings on the same physical unit while allowing multi-turn daily utilization.

---

### 2.8 Room Move Workflow (*Oda Değişimi*)

When an in-house guest changes rooms mid-stay (due to AC malfunction, noise complaint, or paid upsell):

```mermaid
sequenceDiagram
    participant FD as Front Desk Agent
    participant PMS as Panoptesh Core Engine
    participant Key as Keycard / BLE Lock API
    participant HK as Housekeeping & Minibar App
    participant PBX as PBX / IPTV / Hotspot
    
    FD->>PMS: Click [Room Move] on Room 101 -> Select Room 205
    PMS->>FD: Prompt: 1) Move Reason Code 2) Rate Keep (RTC) vs New Room Rate? 3) Old Room Status?
    FD->>PMS: Confirm (Reason: AC_FAULT, Rate: KEEP_ORIGINAL_RTC, Old Room: DIRTY/OOO)
    PMS->>Key: Invalidate Room 101 keys & Encode Room 205 keys (or push OTA update to Mobile Key)
    PMS->>HK: Alert Bellboy (Luggage Transfer 101->205) + Alert Minibar (Final Check 101)
    PMS->>PBX: Migrate DND, Wake-up Calls, Voice Mail & 5651 Wi-Fi Session to Room 205
```

- **Mandatory Dialog Prompts on `[Execute Room Move]`:**
  1. **Move Reason Code (Mandatory):** `MAINTENANCE_ISSUE`, `NOISE_COMPLAINT`, `FREE_UPGRADE_VIP`, `PAID_UPSELL`, `GUEST_PREFERENCE`, `HOTEL_OPERATIONAL_NEED`.
  2. **Rate & RTC Decision Radio Button:**
     - `(o) Keep Original Rate & RTC (Free Upgrade / Operational Move):` Updates `PhysicalRoomId = 205` (`SUITE`), keeps `RoomTypeCharged (RTC) = STD` and preserves the existing nightly rate.
     - `( ) Apply Target Room Type Rate (Paid Upsell):` Recalculates remaining nights in `DailyRateSlice` using Room 205's rate tier (or posts a fixed daily `UPSELL_SUPPLEMENT` transaction code).
  3. **Vacated Room Housekeeping Status Prompt:**
     - If guest was checked in `< 15 minutes` ago ("Key Given, Guest Didn't Like View"), agent can select `INSPECTED / CLEAN` (if bellboy verifies untouched) or `PICKUP / TOUCH-UP`.
     - If guest occupied the room overnight, system forces `VACANT_DIRTY` (or automatically opens an `OUT_OF_ORDER` maintenance ticket if `MoveReasonCode == MAINTENANCE_ISSUE`).
  4. **KBS Notification Sync:** Automatically transmits a **KBS Oda Değişikliği (Room Change)** packet to Emniyet/Jandarma so law enforcement records reflect Room 205 immediately.

---

### 2.9 Connecting, Adjoining & Virtual Suite Room Linking

- **Definitions in Master Room Catalog:**
  - **Connecting Rooms (*Bağlantılı Odalar*):** Two physical rooms (`101` and `102`) with an internal physical door between them.
  - **Adjoining Rooms (*Bitişik / Yan Yana Odalar*):** Side-by-side or across-the-corridor rooms without an internal door.
  - **Virtual / Component Suite (*Kombinasyon Oda / Kilitlenebilir Villa*):** Room `101` (King Bedroom) + Room `102` (Twin Bedroom) sold together under a virtual Room Type code `FAM-CONN-SUITE` (`101+102`).
- **Bidirectional Inventory Deduction Logic:**
  - If `FAM-CONN-SUITE` (`101+102`) is booked, the availability engine immediately decrements `1` from `FAM-CONN-SUITE`, `1` from `KING`, and `1` from `TWIN`.
  - Conversely, if all individual `KING` rooms are sold out except `101`, selling `101` automatically sets `FAM-CONN-SUITE` availability to `0` for those dates—eliminating double-booking of component rooms across OTAs!
- **Tape Chart Visual Link:** Linked rooms display a visual chain-link icon (`🔗`) and bracket spanning both rows on the Room Rack; dragging one room to a different floor warns the agent if the target room lacks a connecting counterpart.

---

### 2.10 Trace & Inter-Department Reminder System

A **Trace** is a date-and-time-triggered operational task attached to a Reservation, Guest Profile, Group Block, or Room, routed to a specific department.

- **Data Fields:** `TraceId`, `ReservationStayId`, `TargetDepartment` (`FRONT_DESK`, `HOUSEKEEPING`, `CONCIERGE`, `F&B_ROOM_SERVICE`, `THERMAL_SPA`, `GUEST_RELATIONS`, `ACCOUNTING`, `SECURITY`), `TriggerDate`, `TriggerTime`, `TraceType` (`CHECK_IN_BLOCKING`, `CHECK_OUT_BLOCKING`, `BACKGROUND_TASK`), `Status` (`PENDING`, `IN_PROGRESS`, `RESOLVED`), `ResolvedByUserId`, `ResolutionTimestamp`, `ResolutionNotes`.
- **Blocking vs Non-Blocking Traces:**
  - If a Trace is flagged `CHECK_IN_BLOCKING` (e.g., *"Verify corporate credit card authorization letter before handing keys"*), clicking `[Check-In]` pops a hard modal that cannot be bypassed until the agent clicks `[Resolve Trace]` and logs a note.
  - If flagged `CHECK_OUT_BLOCKING` (e.g., *"Return rented thermal bathrobe / child stroller / wheelchair to Spa Reception"*), `[Check-Out]` is blocked until resolved.
- **Auto-Generated Rule Traces:** Configurable triggers automatically create traces when specific rate codes, packages, or VIP codes are booked (e.g., `VIP1` auto-creates a `GUEST_RELATIONS` trace for *Fruit Basket + Cezerye + GM Welcome Letter* on `ArrivalDate` at `12:00`, and a `HOUSEKEEPING` trace for *Turndown Service* nightly at `18:30`).

---

### 2.11 Wake-Up Call Automation (PBX / IVR / Mobile App)

- **Screen & Controls (`Front Desk > Wake-Up Calls` or Inside Reservation):**
  - Supports **Single Call**, **Daily Recurring Call** (date range), **Group Block Mass Wake-Up** (e.g., setting a `06:30 AM` wake-up for all 45 rooms in a Tour Group with a 1-minute staggered PBX dial queue so the switchboard trunk doesn't overload), and **Follow-Up Snooze Call** (auto-redial 10 minutes later).
- **3-State Verification Machine:**
  1. `SCHEDULED` → Sent to PBX / SIP Asterisk / Teams / In-Room Tablet / Guest Mobile App via bi-directional interface.
  2. `ANSWERED` → Guest picked up receiver or tapped *"I'm Awake"* on app; timestamp logged.
  3. `NO_ANSWER / BUSY (CRITICAL ALERT)` → After 3 failed ring attempts (spaced 3 minutes apart), the PBX sends a `WAKEUP_FAILED` event back to Panoptesh.
     - **Liability Protection Workflow:** A flashing red alarm banner appears on the Front Desk and Security consoles: *"URGENT: Room 312 (Ahmet Yılmaz) did not answer 06:00 Wake-Up Call (3 attempts)."* A Runner/Bellboy is dispatched to knock physically on the door, and the staff member's badge/name and knock time are logged in the immutable `WakeUpAuditLog` (protecting the hotel against missed-flight lawsuits).

---

### 2.12 Guest Profile Preferences, Allergies & Blacklist/Watchlist Flags

- **Structured Preference Taxonomy (`GuestProfilePreferences`):**
  - **Room Features:** `HIGH_FLOOR`, `LOW_FLOOR`, `NEAR_ELEVATOR`, `AWAY_FROM_ELEVATOR`, `QUIET_SIDE`, `FOREST_VIEW`, `CONNECTING_DOOR`, `ACCESSIBLE_BATHROOM`.
  - **Bedding & Pillow Menu:** `ORTHOPEDIC_PILLOW`, `GOOSE_DOWN_PILLOW`, `HYPOALLERGENIC_PILLOW`, `EXTRA_BLANKET`, `BABY_CRIB`, `BED_GUARD_RAIL`.
  - **Minibar & F&B:** `ALCOHOL_FREE_MINIBAR` (critical for conservative/family thermal guests—triggers automatic Housekeeping trace to remove alcohol before arrival), `DIABETIC_SNACKS`, `GLUTEN_FREE_CELIAC`, `NUT_ALLERGY_SEVERE`, `LACTOSE_FREE`.
  - **Thermal & Spa Medical Alerts:** `HYPERTENSION_WARNING`, `PREGNANCY_TRIMESTER`, `PACEMAKER_NO_MAGNETIC_THERAPY`, `MALE_THERAPIST_ONLY`, `FEMALE_THERAPIST_ONLY`.
- **Cross-Module Propagation:**
  - When a guest with `NUT_ALLERGY_SEVERE` checks into a table at the Narven Restaurant POS or books a package, a high-contrast red allergy badge flashes on the waiter's POS screen and prints in bold red on the kitchen printer kot (*mutfak fişi*).
- **Blacklist / Watchlist Flagging (`RestrictionStatus`):**
  - `NONE` | `WATCHLIST_WARNING` (Yellow banner: e.g., chronic complainer or past late payer—requires FOM review) | `HARD_BLACKLIST` (Red lock: e.g., property damage, violence, fraud, unpaid skip).
  - **Auto-Detection on Booking & Check-In:** Matches against `TCKimlikNo`, `PassportNo`, `Phone`, `Email`, or fuzzy `Name + BirthDate`. If `HARD_BLACKLIST`, reservation creation is blocked unless a user with `GM_BLACKLIST_OVERRIDE` enters a 2FA PIN and reason.

---

### 2.13 Pre-Arrival Registration, Kiosk Self-Check-In/Out & Digital Key

#### A. Pre-Arrival Online Check-In & Digital Registration Card (*E-Kayıt Kartı*)
- **T-24h Automated Trigger:** Sends personalized WhatsApp/SMS/Email link to guest.
- **Step-by-Step Mobile Web Flow (No App Download Required):**
  1. **Identity OCR Scan:** Guest snaps photo of Turkish ID Card (*TC Kimlik Kartı*) or Passport MRZ; OCR auto-fills all KBS fields for primary and accompanying guests.
  2. **Dynamic Upsell Offer Carousel:** Offers paid room upgrade (+450 TRY/night for Thermal Jacuzzi Suite), Early Check-In (+300 TRY), Late Check-Out (+350 TRY), or Private Family Bath slot reservation.
  3. **KVKK & Accommodation Contract E-Signature:** Guest checks separate checkboxes for (a) Mandatory Hotel Rules & Registration Contract, and (b) Optional KVKK Commercial Marketing Consent (*İYS / Açık Rıza*), then signs on-screen with finger/stylus. The vector signature, IP address, and timestamp are cryptographically hashed into a tamper-evident PDF stored on the reservation.
  4. **Pre-Auth / Payment Collection:** Collects remaining balance + incidental pre-authorization via 3D Secure / Apple Pay / Google Pay.

#### B. Lobby Self-Service Kiosk Workflow
- **Hardware Integration Profile:** Touchscreen terminal + Passport/ID MRZ & NFC reader (*Kimlikokur*) + Ingenico/Verifone/Payten ECR-POS terminal + Assa Abloy (VingCard) / Dormakaba / Salto physical keycard dispenser + Thermal receipt printer.
- **Kiosk Check-In Guardrails:**
  - Guest scans QR code or types Confirmation Number / Last Name.
  - Kiosk scans physical ID, verifies face/MRZ match, checks that `RoomStatus == INSPECTED` (if room is still `DIRTY`, Kiosk offers an instant swap to an identical `INSPECTED` room of the same type and view score!), processes Credit Card Pre-Auth on the pinpad, encodes and dispenses 2 physical RFID keycards (or activates RFID wristbands), and fires the live KBS check-in packet.
- **Kiosk Express Check-Out:** Guest inserts keycard into Kiosk return slot; Kiosk displays itemized Folio, processes final settlement on card on file, triggers e-Arşiv/e-Fatura generation to email/WhatsApp, and switches room status to `VACANT_DIRTY`.

#### C. Mobile Digital Key (BLE / NFC / Apple & Google Wallet)
- Integrates via standard lock middleware (Assa Abloy Visionline/Vostio, Salto KS/Space, Dormakaba Ambiance).
- **Provisioning Rule:** Digital Key remains in `PENDING_ROOM_READY` state on the guest's phone until BOTH conditions are met: (1) `PreCheckInVerified == true` (ID + Payment complete) AND (2) Housekeeping marks assigned room `INSPECTED`. The instant the supervisor marks the room `INSPECTED`, the cryptographic key token is pushed to the guest's phone and room number is revealed.
- **Auto-Revocation:** Automatically revoked on Check-Out, Room Move, or at `DepartureDate + CheckoutCutoffTime` (e.g., `12:00 PM`) unless a Late Check-Out flag is active.


---

## 3. Complete Cashiering, City Ledger (AR), Credit Card & Night Audit Functional Encyclopedia

Every financial event inside `panoptesh-hotel` is governed by a strict **3-Ledger Triangulation Engine** (**Deposit Ledger** $\rightarrow$ **Guest Ledger** $\rightarrow$ **City Ledger**) where `Total Debits == Total Credits` across every daily business date (*İş Günü*). No balance can vanish between reservation creation, check-in, in-house charging, check-out, and corporate collection.

---

### 3.1 Credit Card Lifecycle & Payment Terminal Orchestration

#### A. Check-In Initial Pre-Authorization (*Giriş Ön Provizyon*)
- **Automated Authorization Formula:**
  $$\text{InitialPreAuthAmount} = \underbrace{\sum_{d=1}^{N} (\text{RoomRate}_d + \text{Kdv}_d + \text{KonaklamaVergisi}_d)}_{\text{Unpaid Room & Tax (if Guest Pays)}} + \left(\text{DailyIncidentalBuffer} \times N\right) - \text{ClearedDeposits}$$
  - If the room is routed (`ROUTED_TO_COMPANY_WINDOW_2` or `PREPAID_OTA_VCC`), $\text{Room \& Tax} = 0$ for the guest's personal card, and the terminal requests only $\text{DailyIncidentalBuffer} \times N$ (e.g., `1,500 TRY × Nights` for minibar/spa extras).
- **ECR-POS Hardware Handshake:** Panoptesh sends an ISO-8583 / GMP3 / Payten / Ingenico JSON command (`TRAN_TYPE: PREAUTH`) directly to the physical countertop pinpad. The cashier cannot manually type a fake approval code unless using the controlled Offline Auth workflow below.
- **Stored Token & Reference:** Saves `MaskedPAN` (`4543 **** **** 1234`), `CardBrand`, `AcquirerBankCode` (e.g., Garanti BBVA, İş Bankası, Yapı Kredi, Akbank), `TerminalID`, `StanNo`, `AuthCode` (*Onay Kodu*), `BankReferenceNo` (`RRN`), `AuthorizedAmount`, `Currency`, and `TokenID`.

#### B. Nightly Automated Incremental Authorization (*Otomatik Ek Provizyon / Top-Up*)
- **The Problem Solved:** Guests at Narven spend heavily at thermal spas, à la carte restaurants, and markets using their RFID wristbands charged to the room. By Day 3, their folio balance (`42,000 TRY`) can easily exceed their Day 1 pre-authorization (`15,000 TRY`), creating walk-out / card-decline risk at check-out.
- **Nightly Batch & Real-Time Threshold Trigger:**
  - Whenever `CurrentWindowUnsettledBalance > (TotalActivePreAuth - LowHeadroomThreshold)` (or during Step 11 of Night Audit):
  - System calculates required top-up:
    $$\Delta\text{Auth} = (\text{CurrentWindowBalance} - \text{TotalActivePreAuth}) + (\text{RemainingNights} \times \text{DailyIncidentalBuffer})$$
  - Fires a card-on-file token `INCREMENTAL_AUTH` (or additional `PREAUTH` if the Turkish acquirer bank does not support EMV incremental adjustments on the same `RRN`).
  - **Failure Escalation (`AUTH_DECLINED_ALERT`):** If the incremental authorization declines (`INSUFFICIENT_FUNDS` / `CARD_BLOCKED`), Panoptesh automatically:
    1. Sets `PosChargingStatus = SUSPENDED_PENDING_PAYMENT` on the guest's RFID wristbands (`RoomChargeLimit = 0`).
    2. Creates a `HIGH_PRIORITY` Front Desk Cashier & Duty Manager Trace (*"Room 1408 Incremental Auth Declined for 8,500 TRY — Contact guest politely to provide alternate payment method"*).

#### C. Pre-Auth Completion (*Provizyon Kapama*) vs Pre-Auth Release (*Provizyon İptali / Çözme*)
- **Case 1: Final Settlement on Same Card (`PREAUTH_COMPLETION` / *Provizyon Kapama*):**
  - If `FinalSettlementAmount <= AuthorizedAmount`, Panoptesh sends `PREAUTH_COMPLETE` for the exact `FinalSettlementAmount`, immediately releasing the unused portion of the hold on compatible Turkish bank switches.
  - If `FinalSettlementAmount > AuthorizedAmount`, Panoptesh sends `INCREMENTAL_AUTH` + `PREAUTH_COMPLETE` (or completes the existing auth and runs an additional `SALE` transaction for the difference).
- **Case 2: Settled by Alternate Method (`PREAUTH_VOID_RELEASE` / *Provizyon Çözme*):**
  - **Crucial Turkish Hospitality Edge Case:** A guest provides a credit card at check-in for a `10,000 TRY` pre-auth, but at check-out decides to pay in physical Cash (`NAKİT`) or with a different corporate credit card.
  - If the PMS fails to explicitly void the original pre-auth, the guest's `10,000 TRY` bank limit stays frozen for 15–30 days (*Açık Provizyon Blokajı*), resulting in angry phone calls to the hotel accounting office.
  - **Mandatory Guardrail:** The moment a Folio Window with an active `PREAUTH` is settled using Cash, Bank Wire, or a different Card PAN, Panoptesh automatically triggers an immediate `PREAUTH_VOID` command to the POS terminal/gateway for the unused `AuthCode` and prints a **"Provizyon İptal / Çözme Bilgi Fişi"** for the guest's peace of mind.

#### D. Offline / Manual Voice Authorization (*Manuel / Telefon Provizyonu*)
- Restricted to users with `L3_FINANCE_MANAGER` or `FOM_DUTY_MANAGER` permission when bank lines are down or a corporate card is authorized via bank call center.
- Requires mandatory entry of: `VoiceAuthCode` (6 chars), `BankOperatorRef`, `AcquirerBank`, `MaskedPAN`, `ExpiryMMYY`, and uploaded scan of the signed Mail Order / Pre-Auth form. Flagged in bright amber on the Daily Credit Card Reconciliation Report.

#### E. Dynamic Currency Conversion (DCC) & Multi-Currency POS
- For foreign-issued Visa/Mastercard cards (EUR, USD, GBP, SAR, KWD, AED):
  - Terminal detects foreign BIN and presents side-by-side comparison on the pinpad screen: **Pay in Local Currency (`TRY`)** vs **Pay in Home Currency (`EUR/USD`)** displaying the exact exchange rate, markup percentage, and ECB/TCMB reference spread.
  - **Accounting Integrity Rule:** Even when settled via DCC in `EUR` on the POS terminal, the hotel's legal Turkish e-Fatura/e-Arşiv and Guest Ledger record the base `TRY` amount alongside the informational foreign currency total, while the bank settlement receivable records the agreed acquirer payout plus the hotel's DCC rebate commission share.

---

### 3.2 Deposit & Prepayment Rules Engine (*Kapora ve Ön Ödeme Motoru*)

#### A. Rule-Based Deposit Schedules (`DepositRuleEngine`)
- Policies are attached dynamically by `RateCode`, `SeasonCode`, `ChannelCode`, or `GroupContract`:
  - **Single-Stage Rules:** `100%_AT_BOOKING` (Non-Refundable), `FIRST_NIGHT_AT_BOOKING`, `FIXED_AMOUNT_PER_ROOM` (e.g., `5,000 TRY` flat thermal holiday deposit), `50%_WITHIN_48_HOURS_OF_BOOKING`.
  - **Multi-Stage Tiered Schedules (Common for Peak Thermal Holidays, Ramadan/Kurban Bayramı & Group Blocks):**
    - *Installment 1:* `30%` due within `24 hours` of reservation creation (`OPTION_DATE_1`).
    - *Installment 2:* `40%` due at `ArrivalDate - 14 Days` (`OPTION_DATE_2`).
    - *Installment 3:* `30%` due at `ArrivalDate - 3 Days` or at `Check-In`.

#### B. Automated Payment-Link Reminders & Option Date Queue
- Each unpaid deposit installment generates a tracked `DepositScheduleItem` with state: `PENDING` $\rightarrow$ `LINK_SENT` $\rightarrow$ `PARTIALLY_PAID` $\rightarrow$ `PAID` | `OVERDUE` | `WAIVED`.
- **Automated Omni-Channel Pay-by-Link:**
  - At `DueTimestamp - 24h` and `DueTimestamp - 2h`, Panoptesh dispatches a secure, PCI-DSS compliant 3D Secure payment link (`pay.narven.com.tr/d/{token}`) via SMS, WhatsApp Business API, and Email (supporting Turkish bank installment plans / *Taksitli Ödeme* via Payten/İyzico/Garanti Virtual POS).
- **Expired Option Queue (`Opsiyonu Dolan Rezervasyonlar`):**
  - When `NOW() > DueTimestamp + GracePeriodHours`, the reservation enters the `EXPIRED_DEPOSIT_QUEUE`.
  - For high-occupancy dates (`Occupancy > 85%`), optional auto-cancellation cancels the reservation, releases the inventory back to the availability matrix, and logs `CancelReason = DEPOSIT_EXPIRED_AUTO`. For VIPs or Groups, it alerts the Reservations Supervisor for one-click extension or cancellation.

#### C. Advance Deposit Ledger Accounting (*Alınan Sipariş Avansları Muhasebesi*)
- **Strict Separation of Advance Deposits vs In-House Revenue:**
  - When a deposit is collected *prior* to check-in (e.g., 30 days before arrival), the guest is **not yet in-house**, and no accommodation service has been rendered yet.
  - **At Deposit Collection (`T - 30d`):**
    - **Debit:** `102 Bankalar / 108 Hazır Değerler (Kredi Kartı Slips)` = `15,000 TRY`
    - **Credit:** `340 Alınan Sipariş Avansları — Advance Deposit Ledger` = `15,000 TRY` *(Liability account; Guest Ledger is untouched!)*.
    - If an advance payment receipt (*Avans Makbuzu*) or prepayment invoice is required, it is tracked against the Deposit Ledger.
  - **At Check-In (`T = 0` Arrival Moment):**
    - The Check-In atomic transaction automatically executes a **Ledger Transfer (`DEPOSIT_TO_GUEST_LEDGER_TRANSFER`)**:
    - **Debit:** `340 Advance Deposit Ledger` = `15,000 TRY` (zeros out the advance deposit liability for this reservation).
    - **Credit:** `120.01 Guest Ledger (Konuk Cari Hesabı - Window 1)` = `15,000 TRY` (appears immediately as an opening credit balance on the guest's active folio window, against which nightly room & tax charges will debit during Night Audit!).
  - **On No-Show or Late Cancellation Forfeiture:**
    - Transfers forfeited deposit from `340 Advance Deposit Ledger` to `600.99 No-Show / Cancellation Penalty Revenue` + applicable KDV/Konaklama Vergisi according to Turkish tax rulings, and triggers an official e-Fatura/e-Arşiv.

---

### 3.3 City Ledger / Accounts Receivable (`AR Direct Bill` / *Cari Hesap ve Acenta/Şirket Muhasebesi*)

#### A. AR Account Setup & Credit Limit Gatekeeping
- **AR Account Types:** `OTA_AGENCY` (ETS Tur, Jolly Tur, Setur, Tatilbudur, Booking.com, Expedia), `CORPORATE_COMPANY` (Koç Holding, ASELSAN, Turkcell), `GOVERNMENT_INSTITUTION` (Ministries, Municipalities, Sports Federations), `EVENT_ORGANIZER`, `TIMESHARE_MANAGEMENT_ENTITY`.
- **Mandatory Check-Out Gatekeeper:**
  - A Front Desk cashier **cannot** settle any folio window to `DIRECT_BILL (CREDITED TO CITY LEDGER)` unless:
    1. The reservation is linked to an `ArAccount` with `Status == ACTIVE` and `DirectBillApproved == true`.
    2. A valid `VoucherNo` / `PurchaseOrderNo` (*Acenta Voucher / Şirket Talimat Yazısı*) is attached to the routing instruction.
    3. $\text{CurrentArBalance} + \text{FolioTransferAmount} \le \text{ApprovedCreditLimit}$ (plus any active Bank Guarantee Letter / *Teminat Mektubu* limit).
  - If the transfer would breach the agency's credit limit (`CREDIT_LIMIT_EXCEEDED`), check-out to City Ledger is hard-blocked until the Finance Manager (`L3_FINANCE_MANAGER`) enters an override or records an incoming wire transfer.

#### B. Guest Ledger $\rightarrow$ City Ledger Transfer Mechanics
- At Check-Out of Window 2 (Company/Agency Window):
  - **Credit:** `Guest Ledger (Window 2)` $\rightarrow$ Window 2 balance becomes `0.00 TRY`.
  - **Debit:** `City Ledger (120 Alıcılar - AR Sub-Ledger for Agency/Company)` $\rightarrow$ Creates an open `ArInvoiceReceivable` item containing the locked e-Fatura UUID (`ETTN`), guest stay summary, voucher number, and contractual payment terms (e.g., `NET_15`, `NET_30`, `END_OF_MONTH_PLUS_15`).

#### C. Statement Generation, Automated Aging & Dunning Workflow
- **6-Bucket Automated Aging Engine (*Yaşlandırma Raporu*):**
  - Continuously classifies every open or partially paid AR invoice by `DaysPastDue = CurrentBusinessDate - InvoiceDueDate` (and optionally by `DaysSinceInvoiceDate`):
    1. `CURRENT (Not Yet Due)`
    2. `1–30 DAYS PAST DUE`
    3. `31–60 DAYS PAST DUE`
    4. `61–90 DAYS PAST DUE`
    5. `91–120 DAYS PAST DUE`
    6. `120+ DAYS PAST DUE (Doubtful Receivable / Şüpheli Alacak Adayı)`
- **3-Level Automated Dunning Letter Engine (*İhtar ve Mutabakat Mektupları*):**
  - **Level 1 (`DueDate + 7 Days` — Friendly Reminder & BA/BS Reconciliation Statement):** Automated polite email with PDF statement (*Cari Hesap Ekstresi*) and attached ZIP of e-Fatura PDFs.
  - **Level 2 (`DueDate + 21 Days` — Formal Overdue Notice):** Escalated notice cc'ing the Agency Finance Director and Hotel Credit Manager; places account on `WATCHLIST_WARNING` and calculates contractual late interest (*Vade Farkı*).
  - **Level 3 (`DueDate + 45 Days` — Credit Freeze & Legal Notice Prep):** Automatically switches AR Account to `CREDIT_FROZEN` (blocks new `DIRECT_BILL` reservations and check-ins across CRS/PMS) and generates a legal export package for formal notary notice (*Noter İhtarnamesi*).

#### D. Unapplied Payments, Credit Memos & FIFO/Voucher Allocation
- When a tour operator (e.g., ETS Tur) sends a bulk bank wire (`500,000 TRY`) covering 38 different guest stays minus a disputed rate difference on 2 rooms:
  - Finance records the `500,000 TRY` wire into the **AR Unapplied Cash Buffer** for ETS Tur.
  - Using the **Interactive Voucher Matching Grid** (supports Excel/CSV remittance import by `VoucherNo`, `GuestName`, or `eFaturaNo`), the AR accountant checks off the 36 exact-match invoices (`482,000 TRY`), partially applies `12,000 TRY` to the 2 disputed invoices (leaving `2,500 TRY` open in dispute status `DISPUTED_RATE_VARIANCE`), and leaves `6,000 TRY` as `UNAPPLIED_PAYMENT_ON_ACCOUNT` for future stays.
  - Supports **Credit Memo / Return Invoice (*İade / Fiyat Farkı Faturası*)** matching against open debit invoices.

#### E. Travel Agent Commission Engine (IATA / TÜRSAB Compliance)
- Supports both global and Turkish agency commission models per contract:
  1. **Net-of-Commission Billing (*Net Fiyat / Komisyon Düşülmüş Fatura*):** Agency is invoiced at the contracted net rate (or Gross minus deducted commission on the invoice face).
  2. **Gross Billing with Commission Payout (*Brüt Tahsilat / Komisyon Faturası Karşılığı Ödeme*):** Guest or agency pays Gross Rate (`10,000 TRY`); Panoptesh accrues `12%` commission (`1,200 TRY`) in the **Travel Agent Commission Payable Ledger (`320 Satıcılar / Acenta Komisyon Tahakkukları`)**. When the travel agency sends their official e-Fatura for commission, the accountant matches it against the accrued stay lines and schedules bank payout via EFT/IBAN export.
  - Tracks **TÜRSAB Belge No** (for domestic Turkish agencies) and **IATA Number** (for international agencies).

---

### 3.4 Package Allowance / Wrapper Accounting (*Paket Kredisi ve Harcama Limiti Muhasebesi*)

A signature offering at Narven Termal Kasaba is an inclusive wellness package with a daily monetary allowance—for example: **"Thermal Wellness Escape (`12,000 TRY/night`) — Includes Accommodation, Half-Board Dining, and up to `1,500 TRY/day` Spa & Thermal Therapy Credit."**

#### A. The Accounting Challenge
- You **cannot** change the guest's contracted `12,000 TRY` package price on their folio based on whether they used `800 TRY` or `1,500 TRY` of their Spa credit—the guest must see a clean `12,000 TRY` Package Rate on Window 1, plus only any **Overage** above `1,500 TRY`.
- Simultaneously, the Spa Department must receive revenue credit only for what was actually consumed, and Finance must accurately track unused allowance (`Package Profit`) vs excess package cost (`Package Loss`).

#### B. The Shadow Allowance Wrapper Ledger (`PackageAllowanceWrapper`)
1. **Nightly Allowance Posting (Creation of Allowance Bucket):**
   - When the reservation checks in (or at Night Audit depending on `PostingRhythm: POST_ON_ARRIVAL | POST_NIGHTLY`), Panoptesh posts `12,000 TRY` to the Guest Folio (`Window 1`), while internally allocating:
     - `Room Allocation`: `8,500 TRY`
     - `F&B Half-Board Allocation`: `2,000 TRY`
     - `Spa Allowance Wrapper Liability (Shadow Bucket)`: `1,500 TRY` (`AllowanceRemaining = 1,500 TRY`).
2. **Real-Time POS Consumption Intercept:**
   - **Scenario A (Within Allowance):** Guest receives a `1,100 TRY` Aromatherapy Massage at the Spa POS and charges it to Room 204.
     - Panoptesh intercepts the `SPA_MASSAGE` transaction code (which is in the package's `AllowedTransactionCodes` list).
     - Because `1,100 TRY <= AllowanceRemaining (1,500 TRY)`, **zero (`0.00 TRY`)** is added to the guest's payable balance on Window 1! Instead, the charge is absorbed into the **Package Wrapper Ledger**, reducing `AllowanceRemaining` to `400 TRY` (`1,500 - 1,100`), and crediting `1,100 TRY` to Spa Department Revenue.
   - **Scenario B (Allowance Overage / *Paket Aşımı*):** Later that afternoon, the same guest buys a `900 TRY` Mud Wrap at the Spa POS.
     - Panoptesh automatically splits the single POS check into two atomic postings:
       1. **First `400 TRY`** is absorbed by the remaining Package Wrapper (`AllowanceRemaining` becomes `0.00 TRY`).
       2. **Overage `500 TRY`** (`900 - 400`) posts directly to the Guest's live Window 1 Folio as *"Spa Mud Wrap (Package Allowance Overage)"* for the guest to pay at check-out!
3. **End-of-Day / End-of-Stay Allowance Write-Off (`Package Profit` / `Package Loss`):**
   - If the rule is `CARRY_FORWARD: FALSE (Use-It-Or-Lose-It Daily)` and the guest only spent `1,100 TRY` out of their `1,500 TRY` allowance:
     - During Night Audit, the unconsumed `400 TRY` inside the Shadow Wrapper is swept to `PACKAGE_PROFIT_REVENUE` (or reallocated back to `Rooms Revenue`) with exact KDV alignment, ensuring the wrapper liability clears to `0.00 TRY` while the guest's folio total remains untouched at `12,000 TRY`.

---

### 3.5 Comp, House Use & Officer Checks (*Ödenmez / İkram / Temsil Ağırlama*)

Turkish hotels face strict scrutiny from both internal owners and Ministry of Finance tax inspectors (*Vergi Müfettişleri*) regarding complimentary stays and F&B checks.

#### A. 3-Tier Classification & Role-Based Limits
| Category | Turkish Term | Typical Use Case | Required Authorizer & Daily Limit | Accounting & Tax Treatment |
| :--- | :--- | :--- | :--- | :--- |
| **1. Complimentary Room (`COMP`)** | *Ücretsiz / İkram Konaklama* | Tour operator fam trip, influencer, service recovery, timeshare sales prospect | `L2_FOM` (up to 1 night) / `L3_GM` (unlimited) + Mandatory `CompReasonCode` | Room rate `0.00 TRY` on guest folio; tracked in `CompStatistics` (included in Occupancy %, excluded from Paid ADR or tracked in Total ADR vs Paid ADR). |
| **2. House Use (`HOUSE_USE`)** | *Otel İçi Kullanım (Personel / Yönetim)* | GM duty room, night auditor snowed-in room, technical engineer stay, board member | `L3_GM` or `HR_DIRECTOR` | Excluded from commercial Occupancy & ADR calculations (`House Use Rooms` bucket) so operational KPIs are not artificially diluted. |
| **3. Officer / Entertainment Check (`ENT_CHECK` / `ÖDENMEZ`)** | *Temsil ve Ağırlama / Ödenmez Adisyon* | Manager dining tests, hosting government officials, agency directors, complimentary birthday cake | Per-user monthly allowance wallet (e.g., Sales Dir: `15,000 TRY/mo`, F&B Mgr: `7,500 TRY/mo`) | Charged to internal `DepartmentCostCenter` (`770 Genel Yönetim` / `760 Pazarlama Satış`). |

#### B. Turkish Tax Law (VUK / KDV) Compliance on Promotional & Comp Items
- Configurable per property tax profile:
  - When a POS check or room stay is closed to `ÖDENMEZ / İKRAM`, Panoptesh automatically links the transaction to the **Inventory Recipe / Cost-of-Goods-Sold (COGS) Engine** (*Maliyet Muhasebesi Entegrasyonu*) so the food/beverage cost is expensed to the authorizing department's budget (`DepartmentChargeback`), and where required by Turkish tax regulations (*Emsal Bedel / Promosyon KDV*), calculates any non-deductible VAT or promotional expense classification for the ERP export (`Logo Tiger` / `Mikro` / `SAP` / `Netsis`).

---

### 3.6 Cashier Shift, Multi-Currency Drawer & Blind Safe Drop Management

#### A. Cashier Shift Lifecycle (`Kasa Vardiya Yönetimi`)
1. **Shift Sign-On & Opening Float (*Kasa Açılış Avansı*):**
   - Each cashier (`CashierID`) is assigned a personal or terminal drawer float (e.g., `10,000 TRY` + `500 EUR` + `500 USD`).
   - At shift start (e.g., `07:00 Morning`, `15:00 Afternoon`, `23:00 Night`), the cashier verifies and signs off on the opening float count on screen.
2. **In-Shift Multi-Currency Cash & Foreign Exchange (*Döviz Bozdurma*):**
   - Every cash payment (`TRY`, `EUR`, `USD`, `GBP`, `SAR`), Paid-Out (*Misafir Adına Nakit Ödeme* — e.g., taxi/pharmacy cash advance), and Foreign Currency Exchange receipt (*Döviz Alım Belgesi*) updates the drawer's **System Expected Cash Balance** by exact currency denomination.
   - Exchange rates auto-sync daily at `15:30` from **TCMB (Central Bank of the Republic of Turkey)** (`Döviz Alış` / `Efektif Alış`) with a configurable hotel buy/sell spread (e.g., `-2.5%` on foreign banknote buy), locking the historical rate onto every transaction row.

#### B. Blind Cash Drop Workflow (*Kör Kasa Teslimi* — Anti-Fraud Standard)
- **Why Blind Drop is Mandatory:** In legacy PMS software where the screen displays *"Expected Cash in Drawer: 48,350 TRY"* before the cashier closes their shift, dishonest cashiers pocket unrecorded cash overages or manipulate petty vouchers to match the displayed number.
- **The Panoptesh Blind Drop Screen:**
  1. When the cashier clicks `[Close Shift & Drop Cash]`, **the system hides all expected cash totals**.
  2. The cashier is presented with a **Denomination Counting Calculator** (*Kupür Sayım Ekranı*):
     - Enters physical counts of `200 TL`, `100 TL`, `50 TL`, `20 TL`, `10 TL`, `5 TL`, coins, plus physical `EUR`, `USD`, `GBP` banknotes and physical signed POS slips / Paid-Out vouchers.
  3. The cashier clicks `[Lock & Submit Blind Count]` and drops the sealed tamper-evident envelope (`DropEnvelopeBarcode`) into the smart drop safe (*Emanet/Merkez Kasa*).
  4. **Variance Calculation (`Kasa Farkı: Fazla / Noksan`):**
     - Only *after* the count is cryptographically locked does Panoptesh compare `CountedCash` vs `SystemExpectedCash`:
       - If $\text{Variance} = 0$: Shift closes cleanly (`BALANCED`).
       - If $\text{Variance} \ne 0$: System allows **1 Recount Attempt**. If variance persists, Panoptesh automatically generates an immutable **Cashier Over/Short Entry** (`197 Sayım ve Tesellüm Noksanları` for shortages charged to cashier accountability, or `397 Sayım ve Tesellüm Fazlaları` for overages) and alerts the Income Auditor (*Gelirler Kontrolörü*).

#### C. Safe Deposit Box (*Emanet Kasa*) Rental & Key Tracking
- For VIP jewelry, high-value cash, or passports stored in physical vault boxes at Reception (`SafeBox #01–#50`):
  - Tracks `BoxNo`, `BoxStatus` (`AVAILABLE`, `OCCUPIED`, `BROKEN_DRILL_REQUIRED`), linked `ReservationID`, `DualKeyIssuedTimestamp`, `DepositDeclarationValue`, and blocks guest `CHECK_OUT` until the physical safe box key is returned and marked `RELEASED`.

---

### 3.7 The Complete 20-Step Night Audit Checklist & State Machine (*Gün Sonu Devir Motoru*)

At Narven Termal Kasaba, 24/7 operations (late-night arrivals, 24-hour thermal emergency desk, overnight bakery/room service) cannot freeze for 45 minutes while Night Audit runs. Panoptesh executes a **Zero-Downtime Non-Blocking Audit Pipeline** controlled by an explicit 20-step state machine (`NightAuditRunID`):

| Step | State Code | Operational Check / Automated Action | Hard Blocker vs Soft Warning | Auto-Remediation / Auditor Resolution |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `PRECHECK_POS_OPEN_CHECKS` | Queries all F&B, Spa, Market, and Thermal POS outlets for open tables/checks (`Status == OPEN`). | **HARD BLOCKER** | Auditor views open checks directly on screen; can send message to outlet cashier, force-transfer long-stay bar tabs to Room Folio, or close abandoned zero-value tables. |
| **2** | `PRECHECK_CASHIER_SHIFTS` | Checks if any Front Desk or Outlet Cashier shifts from the day remain `OPEN`. | **SOFT WARNING** (Configurable Hard) | Auditor can trigger remote `FORCE_SHIFT_SUSPEND` or require daytime cashiers to complete Blind Drop. |
| **3** | `PRECHECK_UNASSIGNED_ARRIVALS` | Identifies all remaining `DUE_IN` reservations for `CurrentBusinessDate`. | **HARD BLOCKER** | Auditor must process each remaining arrival as either: (a) **Late Check-In**, (b) **Mark No-Show** (`NO_SHOW`), or (c) **Roll Arrival Date to Tomorrow** (for confirmed post-03:00 AM flight delays). |
| **4** | `PRECHECK_PENDING_DEPARTURES` | Identifies all `IN_HOUSE` rooms whose `DepartureDate == CurrentBusinessDate` that have not checked out yet. | **HARD BLOCKER** | Auditor must either: (a) **Extend Stay** (+1 night with rate check), or (b) **Process Check-Out** (if room was physically vacated earlier). |
| **5** | `PRECHECK_UNBALANCED_CHECKOUTS` | Scans any reservation checked out today with a non-zero folio window balance (`Balance != 0.00`). | **HARD BLOCKER** | Forces settlement or transfer to `AR_DISPUTE_HOLD` before date roll. |
| **6** | `PRECHECK_KBS_SYNC_VERIFICATION` | Cross-checks `IN_HOUSE` guest count and identities against Police/Jandarma **KBS** transmission status (`KBS_SENT`). | **HARD BLOCKER (Legal)** | Displays any guest checked in today whose KBS packet is still `PENDING` or `FAILED_RETRY`. Auditor clicks `[Transmit Missing KBS Now]` before midnight cutoff. |
| **7** | `PROCESS_NO_SHOWS_AND_FEES` | Transitions remaining `DUE_IN` reservations to `NO_SHOW`, releases room locks, and posts automated **No-Show Penalty Charges** against guaranteed credit cards or deposits. | Automated | Logs all No-Show postings to `NoShowAuditReport`. |
| **8** | `VERIFY_RATE_VARIANCE` | Runs automated **Rate Variance Check** comparing `ContractedRate` vs `ActualRoomRate` on all `IN_HOUSE` rooms (`Complimentary`, `House Use`, `Zero-Rate`, `>20% Discount`). | **MANDATORY SIGN-OFF** | Night Auditor reviews the Rate Variance screen and clicks `[Verify & Sign Off Rate Variances]`. |
| **9** | `POST_ROOM_AND_TAX` | Iterates atomically through all `IN_HOUSE` reservations (`PostStatus != POSTED_FOR_DATE`): posts **Room Charge**, **10% KDV**, and **2% Konaklama Vergisi** according to window routing rules. | Automated (Idempotent) | Guaranteed idempotent via unique constraint `(ReservationID, BusinessDate, ChargeType='ROOM_AND_TAX')`—can never double-post if interrupted! |
| **10** | `POST_FIXED_CHARGES_AND_PACKAGES` | Posts recurring daily add-ons (`Extra Bed`, `Baby Crib`, `VIP Cabana`, `Thermal Wristband Package`) and executes **Package Allowance Wrapper** daily resets & profit/loss sweeps. | Automated | Sweeps expired daily allowances to `PackageProfit`/`PackageLoss` ledger. |
| **11** | `POST_TIMESHARE_ACCRUALS` | For occupied **Narven Devremülk / Timeshare** units: deducts nightly period/point usage, posts daily utility/cleaning accrual or RCI exchange fee, and validates maintenance fee (*Aidat*) standing. | Automated | Updates `TimeshareUsageLedger`. |
| **12** | `RUN_INCREMENTAL_PREAUTHS` | Evaluates all `IN_HOUSE` guest credit card authorizations against updated post-audit folio balances and fires batch `INCREMENTAL_AUTH` requests. | Automated | Flags declined cards into morning Front Desk Action Queue. |
| **13** | `RECONCILE_POS_AND_EFT_TOTALS` | Compares PMS Posted POS Revenue vs Native POS Z-Reports, and PMS Credit Card Totals vs Physical/Virtual POS Bank Batch Totals (*Banka Gün Sonu Z Raporu*). | Automated Check | Highlights any terminal variance (`POS_VS_PMS_MISMATCH`) for Income Auditor review at 08:00 AM. |
| **14** | `GENERATE_PENDING_EFATURA` | Queues or validates any statutory **GİB e-Fatura / e-Arşiv** documents required for No-Show penalties, Prepayments, or uninvoiced check-outs. | Automated | Ensures 100% tax numbering continuity for the closing business date. |
| **15** | `SYNC_TCMB_EXCHANGE_RATES` | Locks closing foreign exchange valuations and activates the next business day's official **TCMB Exchange Rates**. | Automated | Archives historical rate table for `CurrentBusinessDate`. |
| **16** | `TRIAL_BALANCE_VERIFICATION` | Executes the **3-Ledger Mathematical Invariant Check**: verifies that $\Delta\text{LedgerBalance} = \text{TodayCharges} - \text{TodayPayments}$ across Deposit, Guest, and City Ledgers to `0.00 TRY` tolerance. | **HARD MATHEMATICAL GATE** | If even `0.01 TRY` out of balance, roll-over halts and isolates the offending `TransactionID`. |
| **17** | `HOUSEKEEPING_STATUS_TRANSITION` | Transitions all `OCCUPIED_CLEAN` and `OCCUPIED_INSPECTED` rooms to `OCCUPIED_DIRTY` for morning housekeeping scheduling, and calculates morning linen/turndown credits. | Automated | Generates morning Maid Assignment Sheets by building/floor/wing. |
| **18** | `LOCK_DAILY_FINANCIAL_SNAPSHOT` | Writes immutable cryptographic snapshot of Manager Flash, Trial Balance, Segment Production, and Tax Ledgers into `DailyFinancialCloseSnapshot` (SHA-256 signed). | Automated | Prevents any backdated modification to closed business dates. |
| **19** | `ROLL_BUSINESS_DATE` | Advances system `CurrentBusinessDate` from $D$ to $D+1$ (`e.g., 2026-11-04` $\rightarrow$ `2026-11-05`) with zero downtime to live web/POS sessions. | Atomic Commit | Broadcasts `BUSINESS_DATE_ROLLED` event via WebSockets to all open terminals. |
| **20** | `DISPATCH_NIGHT_AUDIT_PACK` | Renders and distributes the **Executive Night Audit Pack** (PDF/Excel bundle + WhatsApp/Email KPI summary card to General Manager, CFO, and Owners). | Automated | Logs delivery confirmation timestamps. |

---

## 4. The Master Hospitality Reporting Catalog (125 Standard Reports)

To ensure `panoptesh-hotel` matches and surpasses **Oracle Opera Cloud**, **ElektraWeb**, **Sedna**, and **Mews** across both international chain governance and Turkish statutory/resort operations, the platform ships with **125 standardized, exportable (PDF, XLSX, CSV, JSON API) reports** organized into 7 core domains.

### Category 1: Front Office, Arrivals, Departures & Guest Operations (Reports 001–022)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **001** | `FO-001` **Detailed Arrivals List** (*Detaylı Gelecekler Listesi*) | Conf#, Guest Name, VIP, Room#, Room Type, Rate Code, Board (`BB/HB/FB`), Pax (`Ad/Ch/Inf`), ETA, Pre-Auth Status, Traces, Special Requests, Group/Agency | Date Range, VIP Only, Pre-Checked-In, Assigned/Unassigned, Building/Wing | Primary morning briefing sheet for Reception, Bell Desk, and Guest Relations to prepare keycards and welcome amenities. |
| **002** | `FO-002` **Expected Departures & Express Check-Out** (*Beklenen Çıkışlar Listesi*) | Room#, Guest Name, VIP, Pax, Arrival Date, ETD, Folio Balance (W1/W2/W3), Payment Method, Safe Box Status, Late C/O Flag | Date, Open Balance Only, Group, Late Check-Out, VIP | Identifies departing rooms, flags unsettled balances before morning rush, and tracks afternoon room turnover. |
| **003** | `FO-003` **In-House Guests Master List** (*İçerideki Misafirler Listesi*) | Room#, Guest Name, Accompanying Guests, Nationality, VIP, Arr/Dep Dates, Room Type, Board, Rate Code, Company/Agency, Car Plate | Building/Block, Floor, Nationality, Board Type, Rate Code | Complete live census of all occupied rooms for Front Desk, Security, and Duty Manager reference. |
| **004** | `FO-004` **VIP Arrival, In-House & Departure Report** (*VIP Misafir Takip Raporu*) | VIP Code (`VIP1–VIP5`), Room#, Guest Name, Title/Company, Arr/Dep, Assigned Amenity Code, Amenity Delivery Status, Preferences, Loyalty Tier | Date Range, VIP Level, Arrival/In-House/Departure | Used by General Manager, Guest Relations (*CRM*), and F&B to orchestrate executive greetings and room setups. |
| **005** | `FO-005` **Room Move & Upgrade Audit Log** (*Oda Değişim ve Upgrade Raporu*) | Timestamp, Guest Name, From Room (Type), To Room (Type), Upgrade Type (`FREE_COMP` / `PAID_UPSELL` / `MAINT_SWAP`), Rate Delta, Reason Code, User ID | Date Range, User, Reason Code, Free vs Paid Upsell | Audits unauthorized complimentary upgrades by receptionists and measures paid front-desk upsell commission. |
| **006** | `FO-006` **No-Show & Late Cancellation Report** (*No-Show ve Geç İptal Raporu*) | Conf#, Guest Name, Agency/Channel, Room Type, Nights, Guaranteed Type, Deposit Held, Penalty Charged, Reason, User ID | Date Range, Channel, Penalty Charged (`Yes/No`) | Reconciles lost room inventory against collected No-Show fees and OTA commission waiver claims (Booking.com/Expedia No-Show reporting). |
| **007** | `FO-007` **Walk-In & Same-Day Booking Report** (*Walk-In ve Gün İçi Rezervasyon Raporu*) | Conf#, Check-In Time, Guest Name, Room#, Rate Charged, Rack Rate Variance, ID Scan Status, Payment Method, Receptionist ID | Date Range, User ID | High-priority internal audit report to ensure walk-in cash guests are properly registered and priced at or above floor BAR. |
| **008** | `FO-008` **Early Check-In & Late Check-Out Log** (*Erken Giriş / Geç Çıkış Raporu*) | Room#, Guest Name, Actual Check-In/Out Time, Standard Cutoff Delta, Fee Charged, Waiver Authorizer, Housekeeping Impact | Date Range, Paid vs Waived, Authorizer | Tracks incremental ancillary revenue from early/late stays and prevents unapproved late check-outs that delay afternoon check-ins. |
| **009** | `FO-009` **Accompanying Guests & Sharer Report** (*Beraberindeki Misafirler ve Share Raporu*) | Room#, Primary Guest, Sharer/Companion Name, Relation, Age/Child Bucket,TC/Passport#, Arr/Dep Date, Wristband UID | Date, Missing ID Only, Children Only | Ensures every person sleeping in the room is registered for safety, meal headcount, and KBS compliance. |
| **010** | `FO-010` **Credit Limit / High Balance Alert Report** (*Yüksek Bakiye ve Kredi Limiti Aşım Raporu*) | Room#, Guest Name, Arr/Dep, Current Folio Balance, Active Pre-Auth Amount, Net Uncovered Exposure, POS Charge Status | Threshold Amount, Uncovered Only | Protects the hotel against walk-outs by listing in-house guests whose spending exceeds their credit card authorization. |
| **011** | `FO-011` **Daily Traces & Inter-Departmental Tasks** (*Günlük Departman Notları ve Görev Raporu*) | Trace ID, Target Dept, Due Date/Time, Room#, Guest Name, Trace Text, Blocking Type, Status (`OPEN/RESOLVED`), Resolved By | Department, Date, Status, Blocking Only | Operational checklist for Front Desk, Concierge, Housekeeping, Spa, and Technical Service. |
| **012** | `FO-012` **Wake-Up Call Execution & Exception Log** (*Uyandırma Servisi Denetim Raporu*) | Call Date, Scheduled Time, Room#, Guest Name, Attempt 1/2/3 Timestamps, Final Status (`ANSWERED/NO_ANSWER`), Physical Knock Staff ID | Date, Failed Calls Only | Legal and service audit proof of wake-up call delivery and physical runner dispatch for unanswered calls. |
| **013** | `FO-013` **Guest Vehicles & Valet Parking List** (*Misafir Araç Plaka ve Vale Raporu*) | License Plate, Vehicle Make/Color, Room#, Guest Name, Phone, Check-In/Out Date, Parking Zone / EV Charger Slot, Valet Ticket# | In-House, Arrival Today, EV Charging | Used by Gate Security (*Kapı Güvenlik*) and Valet teams at Narven's forest campus entrances. |
| **014** | `FO-014` **Digital Key & RFID Wristband Status Report** (*Kart ve RFID Bileklik Durum Raporu*) | Room#, Guest Name, Key Type (`CARD/WRISTBAND/MOBILE`), UID, Issued At, Charge Limit, Pos Status (`ACTIVE/BLOCKED`), Returned Flag | Unreturned At Check-Out, Active In-House | Tracks active and unreturned RFID thermal wristbands and enforces charging limits for children/companions. |
| **015** | `FO-015` **Safe Deposit Box Occupancy Report** (*Emanet Kasa Kullanım Raporu*) | Safe Box#, Status, Room#, Guest Name, Assigned Date, Expected Departure, Key Deposit Collected | Occupied, Overdue Departure | Prevents guests from departing with physical safe deposit box keys. |
| **016** | `FO-016` **Complimentary & House Use Rooms Report** (*Ücretsiz (Comp) ve House Use Odalar Raporu*) | Room#, Guest Name, Comp/HU Category, Market Segment, Nights, Equivalent BAR Value, Authorizer ID, Justification Note | Date Range, Comp vs House Use, Authorizer | Mandatory daily sign-off report for the General Manager and Financial Controller. |
| **017** | `FO-017` **Day-Use Rooms Report** (*Günübirlik Oda Kullanım Raporu*) | Room#, Guest Name, Check-In Time, Check-Out Time, Hours Used, Rate Charged, Housekeeping Turn Status, Receptionist ID | Date Range, User | Monitors short-stay thermal/spa day-use rooms (0 nights) to ensure proper billing and prevents unrecorded room usage. |
| **018** | `FO-018` **Connecting & Adjoining Rooms Assignment Report** (*Bağlantılı Oda Eşleştirme Raporu*) | Suite Pair (`101+102`), Res# A, Res# B, Family/Group Name, Door Unlock Trace Status, Arr/Dep Dates | Date Range, Unmatched Pairs | Ensures Housekeeping unlocks interior connecting doors before family arrival and locks them immediately on departure. |
| **019** | `FO-019` **Waitlist & Overbooking Recovery Queue** (*Yedek Liste ve Overbooking Takip Raporu*) | Waitlist#, Guest Name, Requested Dates, Room Type, Priority Score, Current Availability, Offer Sent Status, Conversion Status | Date Range, Room Type, Priority | Helps Reservations convert waitlisted demand the moment a cancellation occurs. |
| **020** | `FO-020` **Group Rooming List & Pick-Up Status** (*Grup Rooming List ve Kontenjan Kullanım Raporu*) | Group Code, Group Name, Master Room#, Contracted Block, Picked Up, Remaining Cutoff Date, Checked-In Count, Tour Leader | Group Code, Arrival Date, Cutoff Approaching | Tracks group block utilization, missing guest names/TC IDs, and cutoff release dates. |
| **021** | `FO-021` **Guest Birthday, Anniversary & Repeat Stay Report** (*Özel Günler ve Tekrar Gelen Misafir Raporu*) | Room#, Guest Name, Event Type (`BIRTHDAY/ANNIVERSARY`), Stay Count (`e.g., 8th Stay`), Last Stay Date, Assigned Celebration Trace | Date Range, Event Type, Repeat Tier | Drives personalized hospitality (automatic birthday cake order to Pastry Kitchen and GM card). |
| **022** | `FO-022` **Pre-Arrival Online Check-In & Kiosk Funnel** (*Online Check-In ve Kiosk Kullanım Raporu*) | Arr Date, Total Arrivals, Link Sent, ID Scanned Online, Upsell Purchased, E-Signed, Kiosk Keys Dispensed, Lobby Wait Time | Date Range, Channel | Measures digital self-service adoption and pre-arrival upsell conversion. |

---

### Category 2: Cashiering, Folios, Credit Cards, AR & Night Audit (Reports 023–046)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **023** | `FIN-023` **Daily Trial Balance (3-Ledger)** (*Günlük Mizan ve 3-Ledger Mutabakat Raporu*) | Ledger Name (`Deposit`, `Guest`, `City`), Opening Balance, Today Debits, Today Credits, Net Change, Closing Balance, Variance (`0.00`) | Business Date | Core accounting proof that Deposit Ledger, Guest Ledger, and City Ledger are 100% balanced. |
| **024** | `FIN-024` **Guest Ledger Balance Report (In-House & Checked-Out)** (*Konuk Cari Mizanı*) | Room#, Res#, Guest Name, Status, Window#, Opening Bal, Room/Tax, F&B, Spa, Payments, Closing Bal | Business Date, Open Balance on Checked-Out Only | Detailed sub-ledger breakdown backing the Guest Ledger line on the Trial Balance. |
| **025** | `FIN-025` **Deposit Ledger Activity & Balance Report** (*Alınan Sipariş Avansları Raporu*) | Conf#, Guest/Group Name, Arrival Date, Opening Deposit, New Deposits Collected, Transferred to Guest Ledger, Refunded/Forfeited, Closing Balance | Business Date, Arrival Month | Reconciles unearned advance deposits (`340 Hesap`) for future arrivals. |
| **026** | `FIN-026` **Cashier Shift Closure & Blind Drop Audit** (*Kasa Vardiya Kapama ve Kör Kasa Fark Raporu*) | Shift ID, Cashier Name, Open/Close Time, Currency, Opening Float, System Expected Cash, Blind Counted Cash, Over/Short Variance, Envelope# | Date, Cashier, Variance != 0 | Audits every physical cash drawer drop and highlights any cashier shortages or overages. |
| **027** | `FIN-027` **Daily Credit Card Settlement & Bank Batch Report** (*Kredi Kartı Slips ve Banka Gün Sonu Mutabakatı*) | Terminal ID, Acquirer Bank, Card Brand, Stan/RRN, Auth Code, Room#, Guest Name, Tx Type (`SALE/PREAUTH_COMP/REFUND`), Amount, Installments | Date, Acquirer Bank, Terminal ID | Matches PMS credit card postings line-by-line against physical POS terminal Z-batches and bank merchant portals. |
| **028** | `FIN-028` **Open Credit Card Pre-Authorizations Report** (*Açık Ön Provizyonlar Raporu*) | Room#, Guest Name, Status (`IN_HOUSE/CHECKED_OUT`), Card Masked PAN, Auth Code, Auth Date, Auth Amount, Days Open, Release Status | Checked-Out with Open Auth (Critical), Age > 7 Days | Identifies orphaned pre-authorizations on checked-out reservations so they can be released immediately. |
| **029** | `FIN-029` **Journal by Transaction Code (Detailed Postings)** (*İşlem Koduna Göre Detaylı Hareket Jurnal Raporu*) | Tx ID, Timestamp, Business Date, Tx Code, Description, Room#, Guest Name, Window#, Net, KDV%, KDV Amt, Konaklama Tax, Gross, User ID | Date Range, Tx Code, Department, User ID | Complete line-item general journal of every charge and payment posted across the property. |
| **030** | `FIN-030` **Rebate, Void, Allowance & Adjustment Audit Log** (*İptal, İade, İndirim ve Düzeltme Denetim Raporu*) | Tx ID, Timestamp, Room#, Guest Name, Original Tx, Adjustment Amount, Reason Code, Cashier ID, Approving Manager ID, Supervisor 2FA Flag | Date Range, User ID, Reason Code, Amount > X | Primary fraud-detection report reviewed daily by the Income Auditor (*Gelirler Kontrolörü*). |
| **031** | `FIN-031` **Folio Transfer & Split Audit Log** (*Folyo Aktarım ve Bölme Denetim Raporu*) | Timestamp, Source Room/Window, Target Room/Window/PM Account, Tx Code, Amount, Reason, User ID | Date Range, Transfers to PM Accounts Only | Detects suspicious transfers of guest charges to House/PM accounts before check-out. |
| **032** | `FIN-032` **Rate Variance Report (Contracted vs Charged)** (*Fiyat Farklılıkları / Rate Variance Raporu*) | Room#, Guest Name, Room Type, Rate Code, System Rate, Actual Posted Rate, Variance Amt, Variance %, Override Reason, User ID | Business Date, Variance != 0, Negative Variance Only | Ensures no room is undercharged or discounted without documented authorization. |
| **033** | `FIN-033` **Package Allowance Profit & Loss Report** (*Paket Kredisi Kullanım ve Kâr/Zarar Raporu*) | Room#, Guest Name, Package Code, Allowance Wrapper Total, Actual Consumed (Spa/F&B), Overage Billed to Guest, Unconsumed Package Profit / Loss | Date Range, Package Code | Tracks profitability of inclusive wellness/thermal packages and departmental revenue splits. |
| **034** | `FIN-034` **Foreign Currency Exchange Log** (*Döviz Bozdurma ve Kur Farkı Raporu*) | Receipt#, Timestamp, Room#, Guest Name, Passport#, Foreign Currency, Foreign Amt, TCMB Rate, Applied Hotel Rate, TRY Paid Out, Cashier ID | Date Range, Currency, Cashier | Audits physical foreign currency banknotes collected at the front desk. |
| **035** | `FIN-035` **Paid-Out & Guest Cash Advance Report** (*Misafir Adına Nakit Ödeme / Paid-Out Raporu*) | Voucher#, Timestamp, Room#, Guest Name, Paid-Out Category (`TAXI/PHARMACY/COURIER`), Cash Disbursed, Receipt Attached Flag, Cashier ID | Date Range, Missing Receipt Scan | Prevents abuse of cash drawer Paid-Outs by verifying signed guest vouchers. |
| **036** | `FIN-036` **City Ledger (AR) Aging Summary & Detail** (*Cari Hesap Yaşlandırma Raporu — 6 Vade Dilimi*) | AR Account#, Agency/Company Name, Credit Limit, Current, 1–30d, 31–60d, 61–90d, 91–120d, 120+d, Unapplied Cash, Net Balance | Account Type, Overdue > 30d, Credit Limit Exceeded | Master Accounts Receivable collection tool for Finance and Credit Management. |
| **037** | `FIN-037` **Daily Transfers to City Ledger (Direct Bill)** (*Günlük Cari Hesaba (Krediye) Kaldırılan Folyolar*) | Invoice/e-Fatura#, Room#, Guest Name, Arr/Dep, AR Account Name, Voucher#, Amount Transferred, Cashier ID, Voucher Scan Attached | Business Date, Missing Physical Voucher | Verifies every folio closed to Direct Bill has a valid signed agency voucher or corporate PO attached. |
| **038** | `FIN-038` **AR Unapplied Payments & Disputed Invoices** (*Eşleşmemiş Tahsilatlar ve İhtilaflı Faturalar Raporu*) | AR Account, Wire Date, Wire Ref, Unapplied Amount, Disputed Invoice#, Dispute Amount, Dispute Reason (`RATE_DIFF/NO_SHOW`), Assigned Owner | AR Account, Dispute Reason, Age | Keeps agency reconciliation clean by tracking partial wire payments and rate disputes. |
| **039** | `FIN-039` **Travel Agent Commission Accrual & Payout Report** (*Acenta Komisyon Tahakkuk ve Ödeme Raporu*) | Agency Name, TÜRSAB/IATA#, Conf#, Guest Name, Dep Date, Commissionable Revenue, Comm %, Accrued Comm, Agency Invoice#, Payment Status | Date Range, Agency, Unpaid Accrued Only | Reconciles travel agent commission liabilities against incoming agency commission invoices. |
| **040** | `FIN-040` **PM (Posting Master) & House Accounts Activity** (*Sanal Odalar / PM Hesapları Hareket Raporu*) | PM Room# (`9000–9999`), Account Purpose, Opening Balance, Today Charges, Today Settlements, Closing Balance, Days Open | Open Balance != 0, Age > 3 Days | Prevents PM accounts from becoming dumping grounds for unresolved disputed charges. |
| **041** | `FIN-041` **Officer, Entertainment & Ödenmez Check Report** (*Temsil Ağırlama ve Ödenmez Adisyon Raporu*) | Check#, Outlet, Date/Time, Authorizing Manager, Monthly Limit Remaining, Guest/Purpose Note, Retail Value, Cost Basis (COGS), Department Charged | Date Range, Manager, Outlet, Department | Controls executive F&B/Spa privileges and maps food/service cost to departmental budgets. |
| **042** | `FIN-042` **Night Audit Execution & Exception Log** (*Gece Devri (Night Audit) Çalışma ve Hata Günlüğü*) | Audit Run ID, Business Date, Start/End Time, Duration (sec), Auditor User ID, Step 1–20 Statuses, Overrides Used, Trial Balance Check | Date Range | Provides technical and financial audit trail of every nightly close. |
| **043** | `FIN-043` **POS vs PMS Revenue Reconciliation Matrix** (*POS Z-Raporu ve PMS Gelir Mutabakat Matrisi*) | Outlet Name, Revenue Category (`Food/Bev/Spa/Retail`), Payment Type (`Room Charge/Cash/CC`), Native POS Total, PMS Posted Total, Variance | Business Date, Variance != 0 | Guarantees zero lost checks or failed interface postings between restaurant/spa POS and PMS. |
| **044** | `FIN-044` **Deferred Revenue & Prepaid Package Liability** (*Gelecek Aylara Ait Gelirler ve Paket Tahakkuk Raporu*) | Res#, Guest Name, Arr/Dep, Total Prepaid Package, Consumed to Date, Remaining Deferred Revenue (`380 Hesap`), Daily Recognition Rate | As-of Date | Essential for IFRS / Turkish Uniform Chart of Accounts (*Tekdüzen Hesap Planı*) period-end close. |
| **045** | `FIN-045` **Refunds & Credit Card Chargeback Tracker** (*İade Ödemeler ve Chargeback Takip Raporu*) | Refund/Case ID, Res#, Guest Name, Original Payment Ref, Refund Amount, Method (`CC_REFUND/IBAN_EFT`), IBAN, Approval Chain (`L2+L3`), Status | Date Range, Pending Approval, Chargebacks | Enforces dual-control approval on all cash/bank/card refunds and tracks bank chargeback evidence packages. |
| **046** | `FIN-046` **General Ledger (GL) ERP Export Preview Report** (*Muhasebe (Logo/SAP/Mikro) Mahsup Fişi Önizleme Raporu*) | Voucher#, GL Account Code (`100/102/120/340/391/600`), Account Name, Cost Center, Debit TRY, Credit TRY, Tax Code, Document Count | Business Date, Export Status | Pre-validates the daily accounting journal before pushing to ERP. |

---

### Category 3: Executive Management, Revenue, Pickup & Forecasting (Reports 047–068)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **047** | `REV-047` **Executive Manager Flash Report** (*Yönetici Günlük Flash Raporu — Gün / Ay / Yıl*) | Metric (`Rooms Sold, Occ%, ADR, RevPAR, TRevPAR, Room Rev, F&B Rev, Spa Rev, Total Rev`), Today Actual, Budget, Variance%, Same Day Last Year (STLY), MTD, YTD | Business Date, Include/Exclude Comp & House Use | The #1 morning report read by the General Manager, CFO, and Board of Directors at 07:00 AM. |
| **048** | `REV-048` **History & Forecast (365-Day Rolling Horizon)** (*Geçmiş ve Gelecek Doluluk / Gelir Tahmin Raporu*) | Date, Day of Week, Physical Rooms, OOO, Sellable, Definite Sold, Tentative Group, Available, Occ%, Pax, Room Rev, ADR, RevPAR, Total Rev | Date Range, Include Tentative (`Yes/No`), Building | Core planning report for Revenue Management, Staffing, and F&B Purchasing. |
| **049** | `REV-049` **Daily & Multi-Day Pickup Report (`PACE`)** (*Rezervasyon Pickup ve Pace Analiz Raporu*) | Stay Date, Current OTB Rooms/ADR/Rev, Net Pickup vs Yesterday (`T-1`), vs 7 Days Ago (`T-7`), vs 30 Days Ago (`T-30`), Variance vs STLY Pace | Stay Date Range, Pickup Window (`1d/7d/14d/30d`), Segment | Shows exact dates gaining or losing booking momentum so Revenue Managers can raise or lower BAR tiers. |
| **050** | `REV-050` **Market Segment Production Report** (*Pazar Segmenti Üretim Raporu*) | Market Segment (`BAR_RETAIL`, `OTA`, `TOUR_OP`, `CORP`, `GOVT`, `GROUP`, `TIMESHARE`), Room Nights, Pax, Occ Share%, Room Rev, F&B Rev, Spa Rev, ADR, TRevPAR | Date Range (Actual or OTB), Compare to Budget/STLY | Evaluates revenue mix and total spend contribution of each market segment. |
| **051** | `REV-051` **Channel & Source of Business Production** (*Satış Kanalı ve Kaynak Üretim Raporu*) | Channel (`Direct Web, Call Center, Walk-In, Booking.com, Expedia, ETS, Jolly, GDS`), Bookings, Cancellations, Cancel%, Room Nights, Gross Rev, Channel Comm, Net ADR | Date Range, Stay vs Booking Date | Compares **Gross ADR vs Net ADR (after OTA commission)** to drive direct booking shift. |
| **052** | `REV-052` **Rate Code & Package Performance Report** (*Fiyat Kodu ve Paket Performans Raporu*) | Rate Code, Package Name, Room Nights, Pax, Room Rev, Package F&B/Spa Rev, Total Rev, ADR, Average Length of Stay (`ALOS`), Lead Time | Date Range, Active Rate Codes | Identifies top-performing seasonal promotions and wellness packages. |
| **053** | `REV-053` **Room Type Utilization & True Demand vs Sold** (*Oda Tipi Doluluk ve Upgrade Kayma Matrisi*) | Room Type (`STD`, `SUP`, `TERRACE`, `VILLA`), Physical Inventory, Booked Original Type, Occupied Actual Type, Free Upgrades Given, Paid Upsells, True ADR | Date Range | Reveals where standard rooms are overbooked and given away as free upgrades into premium suites. |
| **054** | `REV-054` **Travel Agency & Corporate Account Top Producers** (*Acenta ve Şirket Top 50 Üretim Raporu*) | Account Name, Account Type, Sales Manager Owner, Room Nights (MTD/YTD), Room Rev, Banquet/F&B Rev, Total Rev, YoY Growth %, Contract Target % | Date Range, Account Type, Sales Rep | Measures B2B sales representative quotas and informs annual agency contract renegotiations. |
| **055** | `REV-055` **Geographic & Nationality Feeder Market Report** (*Ülke, Şehir ve Uyruk Dağılım Raporu*) | Country / Turkish Province (`İstanbul, Ankara, Bolu, Kocaeli, Germany, Saudi Arabia, UAE`), Arrivals, Room Nights, Bed Nights (`Geceleme`), Share%, ADR, ALOS | Date Range, Domestic Provincial vs International | Guides regional digital marketing ad spend (e.g., targeting Istanbul vs Ankara weekend thermal traffic). |
| **056** | `REV-056` **Length of Stay (LOS) & Lead Time Matrix** (*Konaklama Süresi ve Erken Rezervasyon Analizi*) | Lead Time Bucket (`0d, 1-3d, 4-7d, 8-14d, 15-30d, 31-60d, 60+d`), LOS Bucket (`1N, 2N, 3-4N, 5-7N, 7+N`), Bookings, Cancel%, ADR, Rev Share | Date Range, Segment | Optimizes Early Bird (*Erken Rezervasyon*) discount tiers and weekend `MinLOS=2` restrictions. |
| **057** | `REV-057` **Cancellation & Lost Business Analysis** (*İptal ve Kaybedilen İş (Turnaway/Regret) Analizi*) | Cancel/Lost Reason (`PRICE_TOO_HIGH`, `NO_AVAILABILITY`, `COMPETITOR`, `VISA_ISSUE`, `ILLNESS`), Channel, Room Nights Lost, Revenue Lost, Lead Days Before Arrival | Date Range, Reason, Channel | Quantifies unconstrained demand lost due to price resistance or closed availability. |
| **058** | `REV-058` **Call Center Agent Conversion & Upsell Leaderboard** (*Çağrı Merkezi Temsilci Satış ve Dönüşüm Raporu*) | Agent Name, Calls Handled, Quotes Sent, Confirmed Bookings, Conversion %, Room Nights, Total Revenue, Add-On Upsell Rev, Avg Call Handle Time | Date Range, Team/Shift | Calculates monthly sales commissions for the in-house Reservation Call Center team. |
| **059** | `REV-059` **Front Desk Upsell & Commission Report** (*Resepsiyon Upgrade ve Ek Satış Prim Raporu*) | Receptionist Name, Check-Ins Handled, Paid Room Upgrades, Early C/I & Late C/O Sold, Thermal/Spa Add-Ons Sold, Incremental Revenue, Staff Commission (`%`) | Date Range, Staff Member | Incentivizes front-desk agents to monetize vacant suites and thermal cabanas at check-in. |
| **060** | `REV-060` **14-Day Meal Plan & Headcount Forecast (`Pansiyon Tahmini`)** (*14 Günlük Kahvaltı / Yarım Pansiyon / Tam Pansiyon Kişi Sayısı Raporu*) | Date, Total Pax (`Adult/Child/Infant`), `RO` Pax, `BB` Breakfast Pax, `HB` Dinner Pax, `FB/AI` Lunch+Dinner Pax, Group Banquet Pax, VIP Count | 14-Day Horizon, Building/Restaurant | Critical daily report for the Executive Chef and F&B Manager to plan buffet production and eliminate food waste. |
| **061** | `REV-061` **STR / Competitive Set Benchmark Export** (*STR Global Rakip Kıyaslama Raporu*) | Date, Physical Rooms, Sold Rooms (Excl Comp), Room Revenue (Net of Tax/F&B), Occupancy Index (`MPI`), ADR Index (`ARI`), RevPAR Index (`RGI`) | Date Range | Standardized export and comparison against regional thermal/resort competitor set. |
| **062** | `REV-062` **Group Block Wash & Pickup Velocity Report** (*Grup Blokaj Erime (Wash) ve Gerçekleşme Raporu*) | Group Name, Arrival Date, Original Block, Current Block, Picked Up, Historical Wash % for Segment, Projected Final Pickup, Revenue Risk | Upcoming 90 Days, Group Type | Predicts how many group rooms will actually materialize vs wash before cutoff date. |
| **063** | `REV-063` **Day-of-Week (DOW) Seasonality & Yield Heatmap** (*Haftanın Günleri (Hafta İçi / Hafta Sonu) Verimlilik Raporu*) | Day (`Mon–Sun`), Avg Occ%, Avg ADR, Avg RevPAR, Avg Spa/Thermal Spend per Guest, Optimal BAR Tier | Season, Month, Year | Balances Narven's intense Friday–Saturday weekend peak against Sunday–Thursday mid-week shoulder capacity. |
| **064** | `REV-064` **Promo Code, Corporate Code & Campaign ROI** (*Promosyon Kodu ve Kampanya Dönüşüm Raporu*) | Promo/Corp Code, Campaign Name, Impressions/Quotes, Bookings, Room Nights, Discount Given, Net Revenue Generated, ROAS | Date Range, Campaign | Measures exact revenue return on SMS/WhatsApp/Instagram marketing promo codes. |
| **065** | `REV-065` **Total Guest Value (`TRevPEC` / Spend per Guest)** (*Misafir Başına Toplam Harcama Analizi*) | Segment / Rate Type, Room Spend/Pax, Restaurant Spend/Pax, Spa & Thermal Spend/Pax, Retail Market Spend/Pax, Total Spend per Guest Night | Date Range, Segment | Reveals when a lower room rate (e.g., Timeshare Guest or Mid-Week Promo) generates higher total ancillary resort profit. |
| **066** | `REV-066` **Budget vs Actual vs Forecast Variance Report** (*Bütçe, Tahmin ve Gerçekleşen Sapma Raporu*) | Department / Revenue Line, Monthly Actual, Monthly Forecast, Approved Budget, Variance to Budget (`TRY & %`), STLY Actual, YoY % | Month, Quarter, Full Year | Board-level financial control report for monthly P&L review meetings. |
| **067** | `REV-067` **Overbooking & Walked Guests Liability Report** (*Overbooking ve Dış Otele Kaydırılan (Walk) Misafir Raporu*) | Date, Room Type, Overbooked Count, Walked Guest Name, Partner Hotel Used, Relocation Cost (Room + Taxi + Comp Future Stay), Root Cause | Date Range | Tracks any guest relocation events and enforces zero-walk accountability. |
| **068** | `REV-068` **Rate Parity & Channel Discrepancy Monitor** (*Kanal Fiyat Eşitliği (Rate Parity) Denetim Raporu*) | Stay Date, Room Type, Direct Web BAR, Booking.com Rate, Expedia Rate, ETS Rate, Parity Status (`WIN/PARITY/UNDERCUT`), Undercut % | Next 60 Days, Undercut Only | Alerts Revenue Management immediately if an OTA or wholesaler undercuts direct web pricing. |

---

### Category 4: Housekeeping, Technical Maintenance & Room Inventory (Reports 069–084)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **069** | `HK-069` **Housekeeping Room Status & Discrepancy Report** (*Kat Hizmetleri Oda Durum ve Uyuşmazlık Raporu*) | Room#, Room Type, FO Status (`OCC/VAC`), HK Status (`CLEAN/DIRTY/INSPECTED`), Discrepancy Type (`SLEEP_OUT`, `SKIP`), Pax, Arr/Dep Time | Building/Floor, Discrepancies Only | Reconciles Front Desk occupancy vs physical Housekeeping inspection to catch unpaid skips or unrecorded check-outs. |
| **070** | `HK-070` **Daily Room Attendant (Maid) Assignment Sheet** (*Kat Görevlisi Günlük Oda Dağılım ve Puan Listesi*) | Attendant Name, Section/Floor, Room#, Cleaning Type (`CHECKOUT_DEEP`, `STAYOVER`, `LINEN_CHANGE`, `TURNDOWN`), Credit Points, VIP/ETA, Baby Crib/Extra Bed | Date, Shift, Building, Attendant | Printed or pushed to mobile HK tablets every morning; balances cleaning workload by point credits (`1.0` stayover vs `2.5` villa check-out). |
| **071** | `HK-071` **Housekeeping Productivity & Cleaning Time Benchmark** (*Kat Hizmetleri Performans ve Oda Temizleme Süresi Raporu*) | Attendant Name, Rooms Assigned, Rooms Cleaned, Total Credits, Avg Minutes per Check-Out Clean, Avg Minutes per Stayover, Supervisor Re-Clean Rejects | Date Range, Attendant, Room Type | Tracks attendant speed and quality inspection pass rates across hotel blocks and thermal villas. |
| **072** | `HK-072` **Out-of-Order (OOO) & Out-of-Service (OOS) Report** (*Arızalı (OOO) ve Bakımdaki (OOS) Odalar Raporu*) | Room#, Room Type, Status (`OOO/OOS`), Start Date, Est Return Date, Days Offline, Reason (`PLUMBING/HVAC/RENOVATION`), WorkOrder#, Lost Revenue Opportunity | Date Range, OOO vs OOS, Building | Quantifies sellable inventory lost to technical issues and pressures Engineering to return high-value rooms to service. |
| **073** | `HK-073` **Linen, Towel & Robe Par Change Schedule** (*Çarşaf, Havlu ve Termal Bornoz Değişim Takip Raporu*) | Room#, Stay Day#, Linen Change Due Today (`Every 3rd Day` or `Eco-Opt-Out`), Thermal Robe Count, Laundry Batch Out/In Count | Date, Building, Due Today Only | Optimizes laundry load and tracks expensive thermal bathrobes assigned per room. |
| **074** | `HK-074` **Extra Bed, Baby Crib & Rollaway Inventory Tracker** (*Ek Yatak, Bebek Beşiği ve Ekipman Takip Raporu*) | Item Type (`BABY_CRIB`, `EXTRA_BED`, `WHEELCHAIR`, `STROLLER`), Total Stock, In-Use Room#s, Arriving Today Needed, Departing Today Returning, Net Available | Date, Item Type | Prevents front-desk over-promising of baby cribs or rollaway beds during peak school holidays. |
| **075** | `HK-075` **Minibar Consumption, Expiry & Restock Report** (*Minibar Tüketim, Dolum ve SKT Raporu*) | Room#, Guest Status, Item Consumed, Qty, Posted to Folio Flag, Dispute/Write-Off, Alcohol-Free Setup Flag, Attendant ID | Date Range, Unbilled Consumption, Alcohol-Free Rooms | Ensures minibar items consumed prior to check-out are posted before guest departs and enforces `ALCOHOL_FREE_MINIBAR` requests. |
| **076** | `HK-076` **Lost & Found Register & Custody Log** (*Kayıp Eşya Kayıt ve Teslim Tutanak Raporu*) | Item ID, Found Date, Location/Room#, Finder Staff ID, Item Description, Photo, Matched Guest Name, Storage Locker#, Status (`STORED/SHIPPED/DONATED`) | Date Range, Category, Status | Full chain-of-custody tracking for forgotten jewelry, electronics, and garments. |
| **077** | `HK-077` **Technical Maintenance Work Orders & SLA Report** (*Teknik Servis Arıza İş Emirleri ve Çözüm Süresi Raporu*) | Ticket#, Room#/Zone, Category (`HVAC/ELECTRICAL/THERMAL_PIPE/LOCK`), Priority (`URGENT_GUEST_IN_ROOM`), Reported At, Assigned Tech, Resolved At, SLA Met% | Date Range, Category, Technician, SLA Breached | Tracks engineering responsiveness, especially when an in-house guest reports a heating or hot thermal water issue. |
| **078** | `HK-078` **Preventive Maintenance & Room Deep-Clean Matrix** (*Periyodik Bakım ve Derin Temizlik Takvimi*) | Room#, Last Deep Clean Date, Last HVAC Filter Change, Last Mattress Flip, Last Thermal Tub Descaling, Next Due Date, Overdue Days | Building, Overdue Only | Protects long-term asset quality across 400+ hotel rooms and timeshare residences. |
| **079** | `HK-079` **Turndown Service Execution Report** (*Akşam Turndown Servisi Raporu*) | Room#, Guest Name, VIP Tier, Turndown Status (`COMPLETED/DND_SKIPPED/REFUSED`), Time Logged, Amenity Placed, Attendant ID | Date, VIP Only | Tracks evening service completion and logs `DO_NOT_DISTURB` rooms with timestamped photo/note. |
| **080** | `HK-080` **Prolonged Do-Not-Disturb (DND) Welfare Alert Report** (*Uzun Süreli DND Güvenlik ve Sağlık Kontrol Raporu*) | Room#, Guest Name, Age, Solo Guest Flag, Consecutive DND Hours (`>24h / >48h`), Last Wristband/Key Tap, Welfare Check Status | Active > 24 Hours | Essential safety report for thermal resorts with elderly guests—triggers Duty Manager wellness check after 24 hours of uninterrupted DND. |
| **081** | `HK-081` **Room Energy, BMS & Smart Thermostat Savings Report** (*Oda Enerji ve Akıllı Termostat Tasarruf Raporu*) | Room#, FO Status (`VACANT/OCCUPIED`), Window Contact State, Current Temp, HVAC Mode (`ECO_SETBACK` vs `COMFORT`), kWh / Geothermal MWh Saved | Date Range, Building, Vacant with High Temp Alert | Identifies rooms where windows are left open with heating on high during Bolu winters. |
| **082** | `HK-082` **Room Attribute & Defect Score Audit** (*Oda Özellikleri ve Kusur Puanı Raporu*) | Room#, Room Type, View, Floor, Defect Flags (`NEAR_ELEVATOR`, `LOW_CEILING`), Last 90d Guest Satisfaction Score for Room#, Complaint Count | Room Type, Lowest Rated Rooms | Isolates specific physical rooms that repeatedly generate guest complaints or room-move requests. |
| **083** | `HK-083` **Laundry & Dry Cleaning Guest Valet Report** (*Misafir Çamaşırhane ve Kuru Temizleme Raporu*) | Order#, Room#, Guest Name, Express/Normal, Pieces Count, Pick-Up Time, Promised Delivery Time, Delivered By, Folio Charge Posted | Date, Pending Delivery | Tracks guest laundry bags from pickup to room return and folio billing. |
| **084** | `HK-084` **Room Damage, Breakage & Smoking Penalty Report** (*Oda Hasar, Kırık/Zayi ve Sigara Cezası Raporu*) | Incident#, Room#, Guest Name, Damage Description, Evidence Photos, Repair/Deep-Clean Cost, Charged to Folio Amount, Collected Status | Date Range, Uncollected Only | Documents evidence photos for room damage or unauthorized indoor smoking charges. |

---

### Category 5: Turkish Statutory, Legal, Tax & Official Compliance (Reports 085–098)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **085** | `TR-085` **KBS (Polis / Jandarma) Daily Transmission & Reconciliation Log** (*KBS Anlık Kimlik Bildirim ve Mutabakat Raporu*) | Room#, Guest & Companion Names, TC Kimlik / Passport#, Nationality, Birth Date, Check-In Time, KBS Tx Status (`SENT/ACK/ERROR`), KBS Ref#, Check-Out Sent | Date, Discrepancies Only (`In-House in PMS != In-House in KBS`) | **Zero-Tolerance Legal Report:** Prevents heavy administrative fines under Law No. 1774 by ensuring 100% parity between physical sleepers and Police/Jandarma KBS records. |
| **086** | `TR-086` **Konaklama Vergisi (2% Accommodation Tax) Statutory Declaration** (*%2 Konaklama Vergisi Beyanname Hazırlık Raporu*) | Stay Date, Invoice/e-Fatura#, Guest/Agency Name, Exempt Status (`Diplomatic/Student`), Taxable Base Matrah (TRY), 2% Konaklama Tax (TRY) | Tax Month/Year, Exempt vs Taxable | Directly feeds the monthly *Konaklama Vergisi Beyannamesi* filed with the Turkish Revenue Administration (*GİB*) by the 26th of the following month. |
| **087** | `TR-087` **KDV (VAT) Multi-Rate Breakdown Report (1%, 10%, 20%)** (*KDV Oranlarına Göre Matrah ve Vergi Dağılım Raporu*) | Department / Tx Group, Net Taxable Base (`1%`, `10% Accommodation/F&B`, `20% Alcohol/Spa/Retail`), KDV Collected (`391 Hesap`), Return/Cancel Adjustments | Date Range, Tax Month, Invoice Type | Reconciles all hotel revenue streams against Turkish VAT rates for the monthly *KDV1 Beyannamesi*. |
| **088** | `TR-088` **GİB e-Fatura & e-Arşiv Issued Register & Status Log** (*Kesilen e-Fatura ve e-Arşiv Fatura Listesi*) | Official Invoice# (`NRV2026...`), ETTN (UUID), Issue Date, Scenario (`TEMEL/TİCARİ/EARSIV`), Recipient VKN/TCKN, Matrah, KDV, Konaklama Tax, Grand Total, GİB Status | Date Range, Scenario, GİB Error/Rejected Only | Tracks every electronic invoice transmitted to GİB via integrator (Foriba/Logo/Uyumsoft/QNB) and flags any rejected/queued envelopes before the 7-day statutory limit. |
| **089** | `TR-089` **Uninvoiced Checked-Out Folios Alert (`Faturası Kesilmemiş Çıkışlar`)** (*Çıkışı Yapılmış Faturası Kesilmemiş Folyolar Raporu*) | Res#, Room#, Guest/Agency Name, Check-Out Timestamp, Folio Total, Payment Method, Hours Elapsed Since Check-Out, Responsible Cashier | All Pending (Must be 0 at Night Audit) | Ensures no guest checks out without an official e-Fatura or e-Arşiv invoice being issued within statutory deadlines. |
| **090** | `TR-090` **Ministry of Culture & Tourism Monthly Statistics (`AKTOB / Bakanlık Formu`)** (*Kültür ve Turizm Bakanlığı Aylık Konaklama İstatistik Raporu*) | Nationality Country Code, Domestic vs Foreign, Arrivals (`Tesise Geliş`), Night Stays (`Geceleme`), Average Length of Stay, Occupied Rooms | Month/Year | Generates the exact tabular and XML/Excel format required by the Ministry of Culture & Tourism and TÜİK (Turkish Statistical Institute). |
| **091** | `TR-091` **TCMB Daily Exchange Rate Valuation & Kur Farkı Report** (*TCMB Günlük Kur ve Kambiyo Kâr/Zarar Raporu*) | Currency (`EUR/USD/GBP`), Invoice Date Rate, Collection Date Rate, Foreign Currency Amount, Realized FX Gain (`646 Kambiyo Kârları`), Realized FX Loss (`656 Kambiyo Zararları`) | Date Range, AR Account, Currency | Calculates statutory foreign exchange rate difference invoices (*Kur Farkı Faturası*) required under Turkish tax law when foreign-currency-indexed agency contracts are settled in TRY. |
| **092** | `TR-092` **KVKK & İYS Commercial Consent Audit Register** (*KVKK Açık Rıza ve İYS İzin Denetim Raporu*) | Guest ID, Name, Phone/Email, Accommodation Contract Signed Flag, KVKK Marketing Consent (`APPROVED/REJECTED/WITHDRAWN`), İYS Sync ID & Timestamp, Channel (`KIOSK/WEB/TABLET`) | Date Range, Unsynced to İYS | Proves legal compliance with Turkey's Personal Data Protection Law (*KVKK*) and Commercial Electronic Message Management System (*İYS*). |
| **093** | `TR-093` **GİB Yeni Nesil ÖKC / ECR-POS Fiscal Receipt Reconciliation** (*Yeni Nesil ÖKC Bilgi Fişleri ve Fatura Eşleştirme Raporu*) | Terminal Fiscal ID (`ÖKC Sicil No`), Z-No, Receipt/Slip#, Payment Type, Amount, Linked e-Fatura/e-Arşiv# | Date, Terminal, Unlinked Fiscal Receipts | Reconciles countertop fiscal POS information slips (*Bilgi Fişi*) with their final consolidated e-Fatura/e-Arşiv documents. |
| **094** | `TR-094` **Official Stamp Tax (`Damga Vergisi`) Contract Register** (*Grup, Banket ve Devremülk Sözleşmeleri Damga Vergisi Raporu*) | Contract#, Contract Type (`GROUP/MICE/TIMESHARE/CORP`), Counterparty VKN, Contract Gross Value, Stamp Tax Rate (`0.948%`), Stamp Tax Accrual | Month/Year, Contract Type | Tracks statutory Stamp Tax liabilities on signed B2B group, wedding, and timeshare sales contracts. |
| **095** | `TR-095` **BA/BS Counterparty Monthly Reconciliation Report** (*Cari Hesap Mutabakat Mektubu ve Aylık Fatura Özeti*) | Counterparty Name, VKN/TCKN, Document Count, Total Net Purchases/Sales (Excl VAT), Email Status (`SENT/CONFIRMED/DISPUTED`) | Month/Year, Amount Threshold | Automates monthly B2B accounting reconciliation with travel agencies and suppliers. |
| **096** | `TR-096` **SGK Staff Shift & Overtime Compliance Report** (*Personel Vardiya, Puantaj ve Fazla Mesai Denetim Raporu*) | Department, Staff Name, Scheduled Shift, Biometric Clock-In/Out, Regular Hours, Overtime Hours, Night Shift Legal Limit Check, Rest Window Check (`>=11h`) | Date Range, Department, Violations Only | Ensures Housekeeping, Front Office, and F&B rosters comply with Turkish Labor Law (*4857 Sayılı İş Kanunu*). |
| **097** | `TR-097` **Ministry of Health Thermal & Pool Water Quality Log** (*Sağlık Bakanlığı Termal Havuz Su Analiz ve Klor/pH Kayıt Raporu*) | Pool/Unit ID, Sample Timestamp, Water Temp (°C), pH Level, Free Chlorine / Mineral Index, Lab Microbiological Status, Responsible Chemist Signature | Date Range, Pool Zone, Out-of-Spec Alerts | Mandatory regulatory logbook for Turkish licensed thermal health & wellness resorts (*Kaplıca Yönetmeliği*). |
| **098** | `TR-098` **5651 Hotspot Guest Internet Access Log Metadata** (*5651 Sayılı Kanun Misafir Wi-Fi Log İmza Durum Raporu*) | Date, Active Wi-Fi Sessions, Auth Method (`ROOM_TCKN / SMS_OTP`), DHCP Lease Count, RFC-3161 Time-Stamp Authority (`TÜBİTAK Zaman Damgası`) Status, Archive Hash | Date Range, Failed Timestamp Alerts | Verifies daily cryptographic time-stamping of guest hotspot logs required under Turkish Law No. 5651 without exposing private browsing content to unauthorized staff. |

---

### Category 6: Thermal, Spa, F&B Outlets, Banqueting & Wristband POS (Reports 099–112)

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **099** | `POS-099` **Thermal & Spa Therapist Utilization & Commission Report** (*Spa Terapist Doluluk, Performans ve Prim Raporu*) | Therapist Name, Shift Hours, Treatment Hours Booked, Utilization %, Treatments Count (`Massage/Mud/Skin`), Retail Product Upsell, Gross Rev, Therapist Commission | Date Range, Therapist, Treatment Category | Calculates monthly therapist commissions and identifies peak bottlenecks in treatment rooms. |
| **100** | `POS-100` **Private Family Thermal Bath (*Aile Banyosu*) & Cabana Yield Report** (*Özel Aile Banyoları ve Kabana Doluluk / Gelir Raporu*) | Unit Name (`Family Bath #1–#20`), Total Daily Slots, Booked Slots, Slot Occ %, Clean Turnaround Avg Time, Slot Revenue, Add-On F&B Platter Revenue | Date Range, Unit Type | Optimizes pricing and housekeeping turnaround time for Narven's high-margin private hourly family thermal suites. |
| **101** | `POS-101` **Turnstile Capacity & Live Zone Heatmap Report** (*Termal Havuz, Aquapark ve Spa Turnike Geçiş Yoğunluk Raporu*) | Zone (`Men Thermal`, `Women Thermal`, `Mixed Pool`, `Kids Aqua`, `Fitness`), Hourly Entries, Hourly Exits, Peak Concurrent Pax, Max Safe Capacity %, Denied Scans | Date, Hour-by-Hour, Zone, Gender | Monitors real-time and historical crowd density across segregated and mixed thermal zones. |
| **102** | `POS-102` **Day-Pass (*Günübirlik Ziyaretçi*) Admission & Spend Report** (*Günübirlik Termal / Spa Giriş ve Harcama Raporu*) | Date, Day-Pass Category (`Adult/Child/Local Member`), Tickets Sold, Admission Revenue, Wristband Top-Up Loaded, F&B/Spa Spend, Unspent Refunded Balance | Date Range, Ticket Type | Separates non-resident day-visitor economics from overnight hotel guests. |
| **103** | `POS-103` **F&B Outlet Meal Period & Cover Analysis** (*Restoran Öğün, Kuver (Cover) ve Ortalama Çek Raporu*) | Outlet Name, Meal Period (`Breakfast/Lunch/Dinner/Late Night`), Covers Served, Food Rev, Beverage Rev, Total Rev, Avg Spend per Cover (`APC`), Table Turn Time | Date Range, Outlet, Meal Period | Measures restaurant performance and average check size across Narven's à la carte and buffet venues. |
| **104** | `POS-104` **Buffet Half-Board / Full-Board Turnstile Entitlement Audit** (*Açık Büfe Pansiyon Hak Ediş ve Kaçak Geçiş Denetim Raporu*) | Meal Date/Period, Entitled In-House Pax (`BB/HB/FB`), Actual Turnstile/Hostess Scans, Paid Walk-In Covers, Second-Entry Alerts, Unentitled `RO` Attempts Blocked | Date, Meal Period, Restaurant | Prevents `Room Only (RO)` guests from walking into the Half-Board dinner buffet without paying. |
| **105** | `POS-105` **Menu Engineering (`Stars / Plowhorses / Puzzles / Dogs`) Matrix** (*Menü Mühendisliği — Satış Adedi ve Reçete Kârlılık Matrisi*) | Menu Item, Category, Qty Sold, Menu Mix %, Recipe Food Cost (COGS), Selling Price, Unit Contribution Margin, Total Gross Profit, Matrix Quadrant | Date Range, Outlet, Category | Guides Executive Chef and F&B Director on which menu items to promote, reprice, or remove. |
| **106** | `POS-106` **POS Void, Cancelled Kitchen Kot & Discount Audit** (*POS İptal, İkram ve Mutfak Fişi (Kot) Silme Denetim Raporu*) | Outlet, Check#, Table#, Waiter Name, Item Voided, Printed to Kitchen Before Void Flag (`YES = Food Already Cooked!`), Void Reason, Approving Manager | Date Range, Post-Kitchen Voids Only, Waiter | Catches waiter/cashier collusion where food is served after a kot is printed, then voided before payment. |
| **107** | `POS-107` **Banquet & MICE Event Function Sheet (`BEO`) & Profitability Report** (*Banket, Düğün ve Toplantı BEO Maliyet ve Kârlılık Raporu*) | Event ID, Client/Group, Hall Name, Event Date, Guaranteed Pax, Actual Pax, Hall Rental Rev, F&B Rev, AV Equipment Rev, Direct Food/Labor Cost, Net Event Margin % | Date Range, Event Type (`Conference/Wedding/Gala`), Sales Manager | Evaluates profitability of every corporate seminar, wedding, and gala hosted at the resort. |
| **108** | `POS-108` **Prepaid RFID Wristband Wallet Liability & Breakage Report** (*Ön Ödemeli RFID Bileklik Bakiye ve İade Raporu*) | Wristband UID, Guest/Visitor Name, Opening Loaded Balance, Top-Ups (`Cash/CC`), POS Spend, Cash-Out Refunded, Expired Unclaimed Balance (`Breakage`) | Date Range, Active vs Expired | Reconciles cash held on prepaid non-room wristbands (for kids, day visitors, and RCI guests without credit cards). |
| **109** | `POS-109` **Theoretical vs Actual F&B Inventory Variance (`Zayi / Maliyet Farkı`)** (*Teorik Reçete Tüketimi ve Sayım Farkı Raporu*) | Cost Center / Kitchen, Stock Item (`Meat/Cheese/Coffee/Olive Oil`), Opening + Purchases - Closing (`Actual Usage`), POS Recipe Depletion (`Theoretical`), Variance Qty & TRY | Month/Week, High-Value Items Only | Identifies kitchen waste, over-portioning, or pilferage by comparing POS sales recipes against physical storeroom counts. |
| **110** | `POS-110` **Room Service Delivery SLA & Tray Retrieval Report** (*Oda Servisi Teslimat Süresi ve Tepsi Toplama Raporu*) | Order#, Room#, Order Time, Kitchen Ready Time, Runner Dispatched, Delivered Time (`SLA <= 35 min`), Corridor Tray Collected Timestamp | Date Range, SLA Breached (`>40 min`), Uncollected Trays | Keeps Room Service fast and ensures dirty trays do not sit in hallways overnight. |
| **111** | `POS-111` **Spa Retail & Town Market (`Kasaba Market`) Stock & Margin Report** (*Spa Ürün ve Kasaba Market Satış / Stok Devir Raporu*) | SKU/Barcode, Product Name, Supplier, Units Sold, Gross Revenue, COGS, Gross Margin %, Current Stock on Hand, Reorder Point Alert, Expiry Date (<30d) | Date Range, Outlet, Low Stock / Near Expiry | Manages retail operations for Narven's on-site grocery market, bakery, and organic Bolu local products shop. |
| **112** | `POS-112` **Kids Club (`Çocuk Kulübü`) Check-In/Out Custody & Allergy Roster** (*Mini Club Çocuk Teslim Alma/Verme ve Alerji Güvenlik Listesi*) | Child Name, Age, Room#, Parent Name & Phone, Parent Wristband UID Pair, Allergies/Medical Notes, Check-In Time, Authorized Pick-Up Person, Check-Out Signature | Date, Currently Signed In, Allergy Flag | Strict child-safety custody log ensuring a child can only be checked out by the parent whose RFID wristband matches the check-in pair. |

---

### Category 7: Timeshare (`Devremülk / Tatil Hakkı`), RCI, Fractional & Owner Operations (Reports 113–125)

Because **Narven Termal Kasaba** is Turkey's premier hybrid thermal hotel and fractional timeshare town (*Devremülk & Termal Kasaba*), `panoptesh-hotel` natively integrates the 13 specialized owner and contract reports that pure hotel PMS products lack:

| # | Report Code & Name (EN / TR) | Key Columns | Primary Filters | Business & Operational Purpose |
| :---: | :--- | :--- | :--- | :--- |
| **113** | `TS-113` **Timeshare Owner Occupancy vs Commercial Hotel Mix Report** (*Devremülk Sahibi Konaklama ve Otel Ticari Doluluk Dağılım Raporu*) | Stay Date, Period# (`Dönem 1–52`), Unit Type (`1+1, 2+1, 3+1, Villa`), Owner Occupied Units, RCI Exchange Occupied, Rental Pool Commercial Sold, Unoccupied Owner Units | Date Range, Period#, Building Block | Gives executive visibility into the daily balance between timeshare owners on site and commercial hotel guests. |
| **114** | `TS-114` **Annual Maintenance Fee (`Yıllık Aidat / İşletme Gideri`) Collection & Delinquency Report** (*Devremülk Yıllık Aidat Tahakkuk, Tahsilat ve Borçlu Sahipler Raporu*) | Contract/Tapu#, Owner Name, Unit/Period, Annual Aidat Billed, Paid Amount, Late Penalty Interest (`Gecikme Zammı`), Outstanding Balance, Check-In Block Status | Year, Period#, Unpaid Upcoming Arrivals (Critical) | Enforces the rule that owners with unpaid annual maintenance fees (*Aidat Borcu*) are flagged/blocked from check-in or RCI banking until settled. |
| **115** | `TS-115` **Owner Rental Pool (`Kiralama Havuzu`) Revenue Share & Payout Statement** (*Kiralama Havuzuna Bırakılan Dönemler Gelir Paylaşım ve Hakediş Raporu*) | Owner Name, Contract#, Unit/Period Placed in Pool, Nights Rented to Hotel Guests, Gross Room Revenue, Deduction (`Marketing/HK/Platform Commission`), Net Owner Payout (`TRY`) | Period#, Settlement Status (`ACCRUED/PAID/CREDITED_TO_AIDAT`) | Automates transparent accounting when an owner delegates their week to Narven to rent out commercially (crediting proceeds against their next year's Aidat or paying out via IBAN). |
| **116** | `TS-116` **Period Swap, Split-Week & Points Balance Ledger** (*Dönem Değişim (İç Değişim), Puan ve Hak Kullanım Ekstresi*) | Owner#, Contract#, Season Tier (`Red/White/Blue`), Entitled Days/Points, Used Days, Internal Swap Fee Paid, Rolled Over / Expired Days, Remaining Balance | Season Tier, Expiring Entitlements | Tracks flexible internal exchanges when an owner swaps their contracted week for a different season or splits a 7-night week into two stays. |
| **117** | `TS-117` **RCI / Interval International Inbound & Outbound Exchange Report** (*RCI / Uluslararası Değişim Gelen ve Giden Misafir Raporu*) | Exchange Ref#, Direction (`OUTBOUND_BANKED` vs `INBOUND_GUEST`), Owner/Guest Name, Home Resort, Period#, Utility/Exchange Fee Collected, VIP Status | Date Range, Direction | Reconciles Narven weeks deposited into RCI by owners against inbound international RCI exchange guests staying at Narven. |
| **118** | `TS-118` **Owner Utility (Electricity, Geothermal Heating, Water) Meter Billing Report** (*Devremülk Elektrik, Jeotermal Isınma ve Su Sayaç Okuma / Tahakkuk Raporu*) | Room/Residence#, Owner Res#, Check-In Meter Reading, Check-Out Meter Reading, Consumed kWh / m³, Unit Tariff, Total Utility Charge Posted to Folio | Date Range, Building, Missing Meter Read Alert | Automates check-in/check-out smart sub-meter readings (or per-day utility flat fees) for timeshare stays. |
| **119** | `TS-119` **Timeshare Sales Tour & Promotional Stay (`Tanıtım Konaklaması`) Conversion Report** (*Devremülk Tanıtım Turları, Misafir Ağırlama Maliyeti ve Satışa Dönüşüm Raporu*) | Tour Date, Prospect Guest Name, Sales Rep, Comp/Discounted Room Cost, F&B Voucher Cost, Tour Status (`COMPLETED/NO_SHOW`), Contract Sold Flag, Contract Value | Date Range, Sales Team, Lead Source | Tracks the exact customer acquisition cost (CAC) of promotional preview stays hosted by the Timeshare Sales Office. |
| **120** | `TS-120` **Timeshare Contract Installment & Promissory Note (`Senet / Taksit`) Aging Report** (*Devremülk Satış Sözleşmeleri Taksit ve Senet Vade Takip Raporu*) | Contract#, Buyer Name, Total Sale Price, Down Payment, Installment#, Due Date, Installment Amount, Collection Method (`CC_AUTO/SENET/BANK`), Overdue Days | Due Month, Overdue (`1-30d, 31-90d, 90+d`), Legal Follow-Up | Manages long-term installment plans (24–48 months) on fractional real estate sales. |
| **121** | `TS-121` **Statutory 14-Day Right of Withdrawal (`Cayma Hakkı`) & Cancellation Tracker** (*6502 Sayılı Kanun 14 Günlük Cayma Hakkı ve İptal Takip Raporu*) | Contract#, Buyer Name, Sign Date, 14-Day Cooling-Off Deadline, Tapu Status, Withdrawal Notice Received Date, Refund Amount, Sales Commission Clawback | Signed in Last 30 Days, Withdrawn Contracts | Ensures strict compliance with Turkey's *Devre Tatil ve Uzun Süreli Tatil Hizmeti Sözleşmeleri Yönetmeliği* (14-day statutory cooling-off period). |
| **122** | `TS-122` **Title Deed (`Tapu Devir`) Readiness & Registration Status Report** (*Tapu Devrine Hazır Sözleşmeler ve Tescil Takip Raporu*) | Contract#, Buyer Name, Block/Parcel/Independent Unit#, Period#, Total Paid %, Mortgage/Lien Status, Tapu Transfer Scheduled Date, Deed Issued Ref# | Ready for Tapu (`100% Paid`), Pending Transfer | Tracks which owners have completed their payments and are ready for official *Tapu* (title deed) conveyance. |
| **123** | `TS-123` **Owner Guest Authorization (`Misafir / Yakın Kullanım Yetki`) Audit Report** (*Devremülk Sahibinin Misafiri (3. Kişi) Kullanım Yetki ve Doğrulama Raporu*) | Stay Date, Unit/Period, Legal Owner Name, Authorized Guest Name, Relation, Owner Digital OTP Approval Timestamp, Guest Check-In Fee Charged | Date Range, Missing Owner OTP | Prevents unauthorized occupancy of an owner's period by requiring cryptographic SMS/App authorization from the deed holder before a friend or relative checks in. |
| **124** | `TS-124` **Period Changeover (`Dönem Devir Günü`) Mega-Turnaround Operations Report** (*Dönem Geçiş Günü Toplu Çıkış / Giriş Operasyon Raporu*) | Changeover Date, Departing Owner Units (`e.g., 280 Units`), Arriving Owner Units (`280 Units`), Same-Day Turnaround Units, HK Team Allocation, Luggage Storage Tags | Changeover Day, Building/Zone | Orchestrates Narven's massive period-changeover days when hundreds of apartments check out at `11:00` and hundreds check in at `15:00` simultaneously. |
| **125** | `TS-125` **System Security, Role Override & 2FA Audit Log (`SOX / ISO-27001`)** (*Sistem Güvenlik, Yetki Aşımı (Override) ve Kritik İşlem Denetim Günlüğü*) | Event ID, Timestamp, Actor User ID, Approver User ID, IP/Terminal, Action (`RATE_OVERRIDE`, `BLACKLIST_BYPASS`, `FOLIO_VOID`, `CREDIT_LIMIT_OVERRIDE`), Old/New Value | Date Range, Action Type, User ID | Immutable security audit log for internal audit, board governance, and ISO-27001 compliance. |

---

## 5. Retrospective Architectural & Product Reasoning Notes

This section documents **why** the subsystems in Sections 1–4 were architected with these exact state machines, mathematical invariants, and Turkish statutory hooks—and what real-world operational failures they prevent at **Narven Termal Kasaba**.

### 5.1 Why Dual-Level Inventory Allocation (Room-Type Virtual Pool + Physical Room Assignment) is Non-Negotiable
- **The Failure Mode in Legacy PMS:** Systems that force a physical room number (`Room 304`) to be locked at the moment an OTA reservation is created suffer from severe **Calendar Fragmentation (Tetris Lock)**. Four 2-night bookings placed inefficiently across four different rooms of the same type can block a high-value 7-night family booking, even though total room-type capacity exists. Conversely, pure room-type systems fail when a Timeshare Owner legally owns **Physical Apartment B3-204 in Period 14** or a VIP demands **Villa 12**.
- **The Panoptesh Design Decision:** By separating `RoomTypeAvailabilityLedger` (sellable virtual pool) from `PhysicalRoomAssignment` (optional until check-in, with `ASSIGNMENT_LOCK: NONE | SOFT | HARD_PAID | TIMESHARE_DEED_LOCK`), the **Auto-Defragmentation Solver** can slide soft-assigned reservations horizontally within the same room type to open contiguous 7-night lanes, while never touching deed-locked timeshare apartments or paid room-number selections.

### 5.2 Why Multi-Window Folio Routing Must Support Item-Level Splitting and Package Wrappers
- **The Failure Mode at Turkish Thermal Resorts:** Corporate and Ministry groups frequently pay for `Room + Half-Board + 1 Thermal Entry`, while the guest pays personally for `Minibar + Extra Spa Massages + Companion Upgrade`. If the PMS only supports a single folio or crude post-stay manual splitting, check-out turns into a 20-minute calculator argument at the reception desk while 40 guests wait in line behind them—and worse, when the cashier manually edits an invoice line, KDV (`10%` vs `20%`) and *Konaklama Vergisi* (`2%`) get miscalculated and rejected by GİB e-Fatura validation.
- **The Panoptesh Design Decision:** Every reservation initializes with up to 8 virtual folio windows (`W1–W8`) driven by declarative **Routing Rules** evaluated at the moment of posting, plus a **Shadow Package Allowance Wrapper** that absorbs daily spa/dining allowances up to the package cap and automatically spills only the overage onto Window 1. At check-out, Window 1 (Guest) and Window 2 (Company/Agency) are already 100% separated, tax-validated, and ready for instant one-click e-Arşiv / e-Fatura issuance.

### 5.3 Why the 3-Ledger Triangulation Engine (Deposit $\rightarrow$ Guest $\rightarrow$ City) Enforces Strict Accounting Separation
- **The Failure Mode in Naive PMS Designs:** Many modern cloud PMS platforms treat a reservation as a single "shopping cart" where advance payments collected 60 days before arrival are mixed into the same ledger as in-house guest balances and post-checkout corporate receivables. In Turkey, this breaks **Tekdüzen Hesap Planı (Uniform Chart of Accounts)** integration (`340 Alınan Sipariş Avansları` vs `120 Alıcılar` vs `600 Yurtiçi Satışlar`) and makes monthly accounting reconciliation a nightmare for the CFO.
- **The Panoptesh Design Decision:**
  1. Money collected before check-in lives strictly in the **Advance Deposit Ledger (`340`)**.
  2. The atomic `CHECK_IN` event transfers that credit into the **Guest Ledger**, where nightly `POST_ROOM_AND_TAX` debits draw it down day by day.
  3. The atomic `CHECK_OUT` to `DIRECT_BILL` transfers the verified invoice balance into the **City Ledger (AR)** with hard credit-limit and voucher enforcement.
  4. Step 16 of Night Audit mathematically enforces $\Delta\text{TotalLedgers} = \text{Debits} - \text{Credits}$ to `0.00 TRY` every single night.

### 5.4 Why KBS (Polis/Jandarma) Must Be Event-Driven at Check-In/Room-Move PLUS Audited at Night Audit
- **The Failure Mode:** In Turkey, under **Law No. 1774 (*Kimlik Bildirme Kanunu*)**, failing to report a guest's identity to the Police or Jandarma KBS web service—or leaving a departed guest marked as "In-House" in KBS—triggers immediate, automatic administrative fines per guest during surprise inspections. Receptionists under rush-hour pressure often forget to register the second adult or child sharing a room, or swap a guest's physical room without updating KBS.
- **The Panoptesh Design Decision:**
  1. Check-in is **hard-blocked** until every adult and child in the room `PaxCount` has a validated `TCKimlikNo` or `PassportNo` scanned or entered.
  2. Check-in, Room Move, and Check-Out fire real-time asynchronous jobs to the KBS gateway with automatic retry queues.
  3. **Step 6 of Night Audit (`PRECHECK_KBS_SYNC_VERIFICATION`)** acts as the final legal safety net before midnight: it diffs the PMS in-house roster against the KBS acknowledged roster and forces the Night Auditor to resolve any unsent record before the business date can roll.

### 5.5 Why Pre-Authorization Lifecycle & Blind Cash Drop Are Built as Hardware-Enforced Guardrails
- **The Failure Mode:**
  1. **Unreleased Pre-Auths:** When a guest checks in with a credit card pre-authorization (`15,000 TRY`) and settles in cash at check-out, legacy systems close the folio locally without sending a `PREAUTH_VOID` to the bank terminal—freezing the guest's card limit for 30 days and damaging brand trust.
  2. **Exposed Expected Cash Totals:** Showing cashiers their "System Expected Cash" before they count their drawer invites skimming of cash overages and cover-ups of shortages.
- **The Panoptesh Design Decision:**
  - Settling a window with an alternate payment method automatically fires `PREAUTH_VOID` to the POS pinpad and prints a release confirmation slip.
  - Nightly batch **Incremental Authorization (`Ek Provizyon`)** automatically tops up card holds when RFID wristband spending rises, suspending room-charge privileges immediately if a card declines.
  - **Blind Cash Drop (`Kör Kasa Teslimi`)** hides expected drawer balances until the cashier locks their physical banknote denomination count.

### 5.6 Why Unified Hotel + Timeshare (`Devremülk`) Engine Beat Separate Siloed Systems
- **The Failure Mode at Hybrid Resorts:** Running one software for Timeshare owners (tracking *Tapu*, *Aidat*, and Period calendars) and a separate PMS for Hotel guests forces staff to manually block and release hundreds of rooms via spreadsheets every week. Inevitably, a delinquent timeshare owner checks in without paying their *Aidat*, or a room placed into the **Owner Rental Pool (`Kiralama Havuzu`)** is double-booked by both an OTA guest and the owner's cousin.
- **The Panoptesh Design Decision:** By unifying Commercial Hotel PMS and Fractional Timeshare Management onto a single inventory, folio, wristband, and housekeeping core—backed by Reports `TS-113` through `TS-125`—Narven gains real-time single-truth inventory, automated *Aidat* check-in gatekeeping, transparent Rental Pool revenue-share accounting, and seamless changeover-day turnaround orchestration.
