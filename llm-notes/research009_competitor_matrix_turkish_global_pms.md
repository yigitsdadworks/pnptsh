# Research 009: Exhaustive Competitor Matrix (Turkish & Global PMS), Front Office, Cashiering, Night Audit & 120+ Reporting Encyclopedia

**Project:** Panoptes Hotel & Timeshare Enterprise Platform (`panoptes-hotel`)  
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
   - **Product Rationale & Lesson for Panoptes:** ElektraWeb proves that Turkish thermal/timeshare resorts refuse to buy fragmented best-of-breed SaaS tools that require fragile third-party connectors for GİB e-Fatura, KBS, and Aidat collection. Panoptes must match ElektraWeb's all-in-one Turkish statutory and timeshare breadth while surpassing its UI ergonomics and sub-ledger financial rigor.
2. **Sedna PMS (Veboni / Kod Yazılım):**
   - **Architecture:** Hybrid Enterprise (On-Premise SQL Server + Sedna Cloud / Mobile extensions).
   - **Core Strengths:** Heavyweight standard in large Antalya/Aegean 5-star All-Inclusive resorts. Deep Tour Operator contract & complex EB (Early Booking), long-stay, child-tier age matrix, and allotment/release period calculation engine. Strong integration with RFID wristbands, turnstiles, POS, Cost Control, and HR/Payroll.
   - **Product Rationale & Lesson for Panoptes:** Sedna's contract calculation engine handles overlapping early-booking discounts, free-child age brackets (e.g., 1st child 0–11.99 free, 2nd child 2–5.99 50%), and Tour Operator spoofing. Panoptes must embed this exact contract solver for agency wholesale blocks.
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
   - **Product Rationale & Lesson for Panoptes:** Eliminating sync lag between Front Office folios and General Ledger accounting prevents end-of-month reconciliation nightmares. Panoptes must emit double-entry GL journal lines natively from every folio transaction.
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
   - **Product Rationale & Lesson for Panoptes:** Any experienced Front Office Manager or Financial Controller hired by Narven or a 5-star chain will judge Panoptes against Opera's cashiering, routing, sharewith, and trial-balance mechanics. Panoptes adopts Opera's exact 4-ledger accounting model and 8-window folio semantics while replacing Opera's complex legacy screen navigation with a modern keyboard-first + touch-friendly UI.
2. **Mews:**
   - **Architecture:** Cloud-native, mobile-first SaaS with Open API & 1,000+ Marketplace integrations.
   - **Core Strengths:** Eliminates traditional "Night Audit" system lockouts via continuous real-time accounting; pioneered **Mews Spaces** (selling inventory by the hour, day, or month—beds, rooms, coworking desks, parking spots, thermal cabanas), native embedded PCI-DSS P2PE **Mews Payments** (auto-tokenization, automated pre-auth and no-show charging), and Atomize AI Revenue Management.
   - **Product Rationale & Lesson for Panoptes:** Mews Spaces is the ideal blueprint for Narven's **Thermal Day-Use Rooms, Private Family Baths (*Aile Banyoları*), and VIP Cabanas** where spaces are booked in hourly or half-day time slots alongside overnight stays.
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
    - **Product Rationale & Lesson for Panoptes:** RMS Cloud's utility metering (charging electricity/heating/hot thermal water consumption by meter reading directly to long-stay or timeshare owner folios) is directly applicable to Narven's fractional/timeshare villas during winter peak heating months in Bolu.

---

### 1.2 Exhaustive 65-Capability Competitor Matrix

**Legend:**
- `★★★` = **Native Deep Enterprise Capability** (Best-in-class, full edge-case support, zero external middleware required)
- `★★☆` = **Native Standard Capability** (Covers core operational flows; limited complex edge cases)
- `★☆☆` = **Basic / Partial / Add-on** (Minimal implementation or requires paid internal module)
- `🔌` = **3rd-Party Integration Only** (Supported via Marketplace / OHIP / XML API bridge)
- `❌` = **Not Supported**

#### Table 1A: Turkish PMS Systems (9 Platforms) vs. Panoptes Target

| # | Functional Capability | ElektraWeb | Sedna PMS | Amonra | RMOS | Mod Otel | Asyasoft | Dia Otel | HMS | HotelRunner | **Panoptes** |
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

#### Table 1B: Global PMS Systems (11 Platforms) vs. Panoptes Target

| # | Functional Capability | Opera Cloud | Mews | Cloudbeds | Apaleo | Protel / Planet | Infor HMS | Stayntouch | Agilysys | Maestro | Clock PMS+ | RMS Cloud | **Panoptes** |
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

| # | Advanced Enterprise Capability | ElektraWeb | Sedna PMS | Opera Cloud | Mews | Apaleo | Maestro | RMS Cloud | **Panoptes** |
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

This section defines the concrete screens, data structures, UI buttons, state machines, edge-case toggles, and retrospective architectural rationale required for Panoptes to serve as a complete superset of Oracle Opera Cloud, Mews, and ElektraWeb.

---

### 2.1 Individual, Multi-Room & Multi-Rate Reservations

#### A. Reservation Hierarchy (`BookingMaster` → `ReservationStay` → `DailyRateSlice`)
To support both individual guests and extended families booking multiple rooms under one confirmation, Panoptes enforces a 3-tier reservation data model:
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
  - In many Turkish hotels, receptionists hide VIPs by typing fake names directly into the `FirstName`/`LastName` fields, which then causes KBS Police transmission errors or prints an invalid name on the GİB e-Arşiv invoice. By storing `LegalIdentity` and `DisplayAlias` as separate columns on `ReservationStay`, Panoptes guarantees 100% legal/fiscal compliance in the background while masking operational screens and printed housekeeping sheets.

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
  - Legacy PMS architectures index room inventory strictly by `Date` (`YYYY-MM-DD`), making it mathematically impossible to book a room from 10:00–16:00 and again at 18:00 on the same date without creating fake room numbers (`101-DAY`). By indexing inventory reservations on `tstzrange(CheckInTimestamp, CheckOutTimestamp + CleaningBufferMinutes)` in PostgreSQL with an exclusion constraint (`EXCLUDE USING gist (physical_room_id WITH =, stay_ts_range WITH &&)`), Panoptes natively prevents overlapping sub-daily bookings on the same physical unit while allowing multi-turn daily utilization.

---

### 2.8 Room Move Workflow (*Oda Değişimi*)

When an in-house guest changes rooms mid-stay (due to AC malfunction, noise complaint, or paid upsell):

```mermaid
sequenceDiagram
    participant FD as Front Desk Agent
    participant PMS as Panoptes Core Engine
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
  3. `NO_ANSWER / BUSY (CRITICAL ALERT)` → After 3 failed ring attempts (spaced 3 minutes apart), the PBX sends a `WAKEUP_FAILED` event back to Panoptes.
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
