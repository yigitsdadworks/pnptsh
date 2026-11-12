# Panoptesh Enterprise Hospitality ERP — Research 028: MICE, Medical/Pharma Congress (TİTCK), Turkish Wedding & B2B Tour Operator Contracting Deep Dive

> **Document ID**: `RESEARCH-028`  
> **Domain**: MICE Sales & Catering, Pharmaceutical & Medical Society Congress Compliance (*TİTCK / AİFD / EFPIA*), Turkish Social Galas & Weddings (*Düğün, Kına, Sünnet*), and B2B Domestic/Global Tour Operator Contracting (*ETS, Jolly, Setur, Tatilbudur, Coral/ODEON, TUI, Jet2, Anex*)  
> **Flagship Deployment Context**: **Narven Termal Kasaba (Bolu, Turkey)** — 1,350+ mixed keys (Hotel Rooms, Thermal Villas, Timeshare/`Devremülk` Fractional Resorts), Congress & Convention Center, Lakeside/Forest Outdoor Wedding Lawns + Indoor Ballrooms, and High-Volume Domestic & International Tour Operator Allotment Network.  
> **Target Audience**: Enterprise Hospitality ERP Architects, MICE & Banquet Directors, PCOs (Professional Congress Organizers), Revenue & Contracting Directors, and Financial Controllers.

---

## Section 1: MICE, Congress & Tour Operator Contracting Competitor Matrix (55 Capabilities)

Enterprise resorts operating in Turkey face a dual operational reality that neither Western-only MICE platforms (Amadeus Delphi.fdc, Cvent, Tripleseat) nor pure B2B Tour Operator back-office systems (SAN TSG Sejour / Paximum) solve natively in a single unified ledger:

1. **The MICE & Pharmaceutical Congress Side**: Must handle multi-sponsor PCO (Professional Congress Organizer) room blocks, strict **Turkish Ministry of Health TİTCK (*Türkiye İlaç ve Tıbbi Cihaz Kurumu*)** hospitality caps and non-eligible companion/alcohol/spa split billing, multi-version BEO (*Banquet Event Order*) recipe cost locks, and complex Turkish wedding ceremonies (*Çift Anahtarlı Takı Kasası*, outdoor-to-indoor weather backup holds, *MESAM/MSG* music copyright clearances).
2. **The B2B Tour Operator Contracting Side**: Must handle Turkish domestic operator **Winter Early-Booking Cash/Check Advance Recoupment Ledgers (*Erken Rezervasyon Avans ve Mahsup Motoru*)** for `ETS Tur`, `Jolly Tur`, `Setur`, and `Tatilbudur`, complex multi-tier stacked discounts (`EB1 + Long Stay + Family Child Free + Honeymoon`), hard-audited **Stop-Sale Counter-Signature Mutabakat**, and automated `Rehber & Kaptan Odası` (Tour Guide & Bus Driver) zero-rate/house-use tax exemptions.

### 1.1 Exhaustive 55-Capability Competitor Matrix

**Legend**:
- **Delphi.fdc**: Amadeus Delphi (Sales & Catering on Salesforce)
- **Opera S&C**: Oracle Opera Cloud Sales & Catering + Opera PMS Block Management
- **Cvent**: Cvent Event Management, Passkey & Venue Sourcing Suite
- **Tripleseat**: Tripleseat Restaurant & Boutique Hotel Event Management
- **SAN Sejour**: SAN TSG Sejour / Hotel2Sejour / Paximum B2B Tour Operator Suite
- **ElektraWeb**: ElektraWeb PMS Banquet, Pos & Agency Contract Module
- **Panoptesh**: Panoptesh Unified MICE, TİTCK Congress, Wedding & B2B Tour Operator Engine

| # | Capability / Feature Domain | Delphi.fdc | Opera S&C | Cvent | Tripleseat | SAN Sejour | ElektraWeb | **Panoptesh Engine** |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **A.** | **MICE Space, Function Diary & BEO Management** | | | | | | | |
| 1 | Divisible Ballroom Airwall Combinatorics (`Salon A + B + C = Grand Ballroom`) | Full | Full | Partial | Partial | None | Basic | **Native Graph DAG (Airwall + Foyer Acoustic Lock)** |
| 2 | Setup/Teardown Turnaround Time Buffer Enforcement (`Classroom -> Gala Dinner 120m`) | Full | Full | None | Basic | None | Basic | **Hard Conflict Engine + Housekeeping/AV Crew Dispatch** |
| 3 | Live BEO Version Diffing (`v1 -> v2 -> v3`) with Kitchen/AV Delta Redlining | Basic | Basic | None | Basic | None | None | **Cryptographic BEO Diff + Kitchen KDS Push Alert** |
| 4 | Multi-Depot Recipe & Raw Ingredient Cost Lock on BEO Signature | None | None | None | None | None | Basic | **Direct Multi-Depot BOM Cost Lock & Margin Alert** |
| 5 | Daily Delegate Rate (DDR) & 24-Hour Delegate Rate Package Tax Unbundling | Partial | Full | Basic | Basic | None | Partial | **Automated Accommodation/F&B/Hall VAT Split (10%/20%)** |
| 6 | Sub-Metered Congress Exhibition Booth Electricity, Rigging & Compressed Air Billing | None | None | Partial | None | None | None | **IoT Sub-Meter + Per-Booth Exhibitor Folio Routing** |
| 7 | Audio-Visual (AV) In-House vs. 3rd-Party Cross-Rental Serialized Inventory Lock | Basic | Basic | None | None | None | Basic | **Serialized AV Asset Lock + Sub-Rental Margin Tracker** |
| 8 | Digital Signage Outside Meeting Rooms Synced Live from Function Diary | Add-on | Add-on | Full | None | None | Basic | **Native WebSocket Room-Door e-Paper & LED Signage Sync** |
| 9 | Real-Time Headcount Guarantee Escalation (`Contracted -> 72h Guaranteed -> Actual Set -> Plate Count`) | Full | Full | None | Full | None | Basic | **4-Tier Guarantee Ledger + Optical/Turnstile Headcount** |
| **B.** | **Pharmaceutical & Medical Society Congresses (TİTCK / AİFD / EFPIA)** | | | | | | | |
| 10 | **TİTCK Statutory Daily Hospitality Ceiling Validator** (Ministry of Health Limits) | None | None | None | None | None | None | **Native TİTCK Rule Engine + Hard Billing Cap Guard** |
| 11 | **Hard Companion/Spouse Supplement Firewall** (`Refakatçi Farkı` Blocked from Pharma Folio) | None | Manual | None | None | None | Manual | **Deterministic Dual-Window TİTCK Split Routing** |
| 12 | **Hard Minibar, Alcohol, Room Upgrade & Paid Spa Firewall** on Pharma Master Folios | None | Manual | None | None | None | Basic | **SKU-Level Pos/PMS Charge Code TİTCK Blacklist** |
| 13 | **PCO Master Block -> 15+ Pharma Sub-Block Hierarchy** (`Pfizer`, `Novartis`, `Abdi İbrahim`) | Partial | Partial | Full (Passkey) | None | None | Basic | **Multi-Tier PCO Tree with Independent Attrition & Cutoffs** |
| 14 | Automated TİTCK Pre-Notification (*Ön Bildirim*) & Post-Event Audit Export XML/CSV | None | None | Partial (US Sunshine) | None | None | None | **Native TİTCK / AİFD / EFPIA Transparency Report Generator** |
| 15 | Congress Registration Badge QR Sync with Dining Turnstiles (DDR Meal Entitlement) | None | None | Full | None | None | Partial | **Sub-Second Badge QR Turnstile Entitlement Check** |
| 16 | Medical Faculty, Speaker & Session Chair Honorarium / Transfer / Slide-Room Tracker | None | None | Full | None | None | None | **Integrated Speaker Logistics + Slide Preview Readiness** |
| 17 | Satellite Symposium (*Uydu Sempozyumu*) Hall & Lunch Box Sponsor Cost Segregation | None | Basic | Partial | None | None | None | **Time-Slotted Sub-Event Cost Center & e-Fatura Split** |
| 18 | Scrubbed GIB e-Fatura Line-Item Description Enforcement (No Non-Scientific Text) | None | None | None | None | None | Partial | **GİB UBL-TR 2.1 Scientific Nomenclature Validator** |
| **C.** | **Turkish Wedding, Kına, Sünnet & Social Gala Lifecycle** | | | | | | | |
| 19 | **Outdoor Lawn + Indoor Ballroom Weather Backup Dual-Hold (*B Planı Gölge Blokaj*)** | Manual | Manual | None | Manual | None | Manual | **Linked Shadow Hold (`0.00 TRY`) with `T-24h` Auto-Switch** |
| 20 | **Menu Tasting (*Menü Tadımı*) Scorecard, Plate Photo & Gram-Weight Recipe Lock** | None | None | None | Basic | None | None | **Structured Tasting Scorecard + BOM Gram Lock to BEO** |
| 21 | **Dual-Custody Wedding Jewelry & Gold Safe Protocol (*Çift Anahtarlı Takı Kasası*)** | None | None | None | None | None | None | **Tamper-Bag Barcode + Dual Biometric/PIN + ONVIF Bookmark** |
| 22 | **External Event Vendor Gatekeeper** (Orchestra, Florist, Photographer Insurance/SGK) | None | None | None | Basic | None | None | **Vendor SGK İşe Giriş + Crew Meal + Load-In Dock Permit** |
| 23 | **Music Copyright (*MESAM / MSG / MÜ-YAP*) License Proof & Playlist Clearance** | None | None | None | None | None | None | **Pre-Event Copyright Certificate Gatekeeper & Archive** |
| 24 | Bride/Groom Prep Villa (*Gelin/Damat Hazırlık Odası*) + Family Day-Use Room Routing | Manual | Basic | None | None | None | Basic | **Auto-Bundled Day-Use Villa + VIP Amenities Dispatch** |
| 25 | Interactive 2D/3D Banquet Table Seating Planner with Family Conflict Avoidance | None | None | Full | None | None | None | **Drag-and-Drop Round/Banquet Table + Dietary Seat Map** |
| 26 | Corkage Fee (*Tirbuşon Ücreti*) & Client-Supplied Premium Alcohol Bottle Serial Tracking | None | Basic | None | Basic | None | Basic | **Bottle Bandrol/Barcode Intake & Empty-Bottle Return Log** |
| 27 | Multi-Installment Wedding Payment Schedule with Gold/FX Indexation Option | None | None | None | Basic | None | Partial | **Milestone Schedule + TCMB FX / Gram Gold Escalator** |
| 28 | Post-Midnight Overtime Extension (`Uzatma Saati`) Live Banquet Captain Tablet Sign-Off | None | None | None | None | None | None | **In-Event Tablet Addendum + Instant Overtime Pos Posting** |
| **D.** | **Turkish & International B2B Tour Operator Contracting (`ETS, Jolly, Setur, TUI`)** | | | | | | | |
| 29 | **Winter Early-Booking Cash/Check Advance Offset Ledger (*Erken Rezervasyon Mahsup*)** | None | None | None | None | Partial | Partial | **Automated Per-Invoice % Recoupment + Interest/FX Ledger** |
| 30 | **Bank Guarantee Letter (*Teminat Mektubu*) & Post-Dated Check (*Çek*) Collateral Gate** | None | None | None | None | Basic | Basic | **Real-Time Credit Exposure vs. Collateral Maturity Gate** |
| 31 | **Stop-Sale / Open-Sale Broadcast with Mandatory Agency Counter-Signature Audit** | None | None | None | None | Partial | Partial | **API Push + Portal Digital Signature + Post-Cutoff Flag** |
| 32 | **Multi-Tier Early Booking (`EB1 -> EB2 -> EB3`) Retroactive Reservation Price Protection** | None | Basic | None | None | Full | Full | **Booking-Date Cohort Lock (Modification Keeps EB Tier)** |
| 33 | **Complex Turkish Child Age Matrix** (`1st Child 0-12.99 Free, 2nd Child 0-5.99 Free, 6-12.99 50%`) | None | Basic | None | None | Full | Full | **Exact Check-In Date Age Validator + Passport Birthdate Check** |
| 34 | **Single-Parent (`1 Adult + 1/2 Children`) Single-Supplement Waiver vs. Multiplier Matrix** | None | Basic | None | None | Full | Full | **Dedicated `SGL+1CHD` / `SGL+2CHD` Pricing Curve** |
| 35 | **Stacked Spoil/Offer Combinability Matrix** (`EB + Long Stay 7=6 + Honeymoon + Repeat Guest`) | None | Partial | None | None | Full | Full | **Order-of-Operations Compounding vs. Additive Rule Engine** |
| 36 | **Allotment Release Period Rolling Calendar** (`14-Day, 7-Day, 3-Day Cutoffs by Season`) | Basic | Full | None | None | Full | Full | **Dynamic Release Calendar + Auto-Recall Unsold Inventory** |
| 37 | **Guaranteed Commitment (*Garantili Kontenjan*) Dead-Bed Liquidated Damages Engine** | None | Basic | None | None | Full | Partial | **Daily Shortfall Accrual + End-of-Season Offset Invoice** |
| 38 | **Tour Leader & Bus Driver (`Rehber & Kaptan Odası`) Quota & Tax Exemption Handling** | None | Manual | None | None | Partial | Full | **1-per-20 Pax Quota + KBS Kaptan Log + 2% Tax Exemption** |
| 39 | **B2B Voucher vs. PMS Folio Automated 3-Way Reconciliation (*Acenta Mutabakat*)** | None | None | None | None | Full | Partial | **OCR/XML Voucher Match + Discrepancy Dispute Workflow** |
| 40 | **SAN TSG Sejour / Paximum & HotelRunner / TravelgateX Native Contract Push** | None | None | None | None | Native | Full | **Bi-Directional Sejour/Paximum/TUI/Jet2 XML Contract Sync** |
| **E.** | **Cross-Domain Enterprise ERP, Tax & Revenue Controls** | | | | | | | |
| 41 | Turkish `Konaklama Vergisi` (2% Accommodation Tax) Unbundling on All-Inclusive MICE/B2B | None | Partial | None | None | Partial | Full | **Statutory Tax Split Engine (`10% VAT + 2% Acc Tax` vs `20% VAT`)** |
| 42 | GİB e-Fatura (`Tevkifatlı Fatura`) Withholding VAT Support for Congress/Agency Services | None | None | None | None | None | Full | **Native GİB UBL-TR Withholding & Exemption Code Engine** |
| 43 | Timeshare (`Devremülk`) Unsold/Owner-Released Inventory Pooling into MICE/Agency Blocks | None | None | None | None | None | Partial | **Dynamic Devremülk-to-MICE Inventory Borrow & Revenue Share** |
| 44 | Thermal Medical Spa Group Treatment Block Scheduling (Corporate Retreats) | None | None | None | None | None | Basic | **Bulk Thermal Mud/Pool Slot Locking from MICE Master** |
| 45 | Total Group Displacement Analysis (Rooms + F&B + Spa + Casino/Thermal vs. Transient BAR) | Basic | Partial | None | None | None | None | **Net GOPPAR Displacement Calculator Before Quote Approval** |
| 46 | Banquet Casual Labor (*Ekstra Garson / Komi*) Shift Calculation from BEO Service Style | None | None | None | None | None | None | **Auto-Calculated Waiter/Steward Ratios + Daily Puantaj** |
| 47 | Halal / Kosher / Allergen Individual Delegate Plate Tracking via RFID/QR Place Card | None | None | Partial | None | None | None | **Table-Waiter Handheld Dietary Alert per Seat** |
| 48 | Congress Carbon Footprint & Food Waste Measurement per Event (ISO 20121 / GSTC) | Basic | None | Partial | None | None | None | **KDS Prep-vs-Plate Waste Weighing + GSTC Certificate** |
| 49 | Multi-Currency Contract & Dual-Currency Folio (`EUR Contract -> TRY TCMB Efektif Döviz`) | Partial | Full | Partial | None | Full | Full | **Contracted FX Rate Freeze vs. Check-In TCMB Rate Rule** |
| 50 | Automated B2B Kickback / Volume Override Incentive Rebate Accrual (*Ciro Primi*) | None | None | None | None | Partial | Basic | **Tiered Annual Production Rebate Accrual (`3% -> 5% -> 7%`)** |
| 51 | Fam Trip (*Acenta İnfo Grubu*) & Site Inspection Complimentary Cost Center Tracking | Basic | Basic | None | None | None | Basic | **Dedicated Sales Acquisition Cost Attribution per Agency** |
| 52 | Charter Flight Delay / Cancellation Mass Arrival Shift (`200 Pax Shifted +18 Hours`) | None | None | None | None | Partial | Basic | **1-Click Flight-Linked Block Shift + Housekeeping Re-Queue** |
| 53 | Banquet & Congress Leftover Unopened Beverage Return to Central Depot (`İade Ambarı`) | None | None | None | None | None | Basic | **Barcode Scan Return from Ballroom Bar to Main Depot** |
| 54 | Cryptographic Audit Trail on All Contract Rate Edits, Stop-Sales & BEO Changes | Partial | Partial | Partial | Basic | Basic | Basic | **Immutable Hash-Chained Event & Contract Ledger** |
| 55 | Offline Resilience for Ballroom Check-In, Takı Safe & Banquet POS During WAN Outage | None | None | Partial | None | None | None | **Local Edge Node Execution with CRDT Sync** |

---

## Section 2: Pharmaceutical & Medical Congress Management (*TİTCK Compliance*, PCO Sub-Blocks & Multi-Sponsor Split Billing)

In Turkey, medical society congresses (*Ulusal Kardiyoloji Kongresi*, *Pediatri Kongresi*, *Onkoloji Sempozyumu*) and pharmaceutical company standalone meetings are strictly regulated by:
1. **TİTCK (*Türkiye İlaç ve Tıbbi Cihaz Kurumu*)**: Operating under the *Beşeri Tıbbi Ürünlerin Tanıtım Faaliyetleri Hakkında Yönetmelik* (Regulation on Promotional Activities of Human Medicinal Products) and its official implementation guidelines (*Bilimsel Toplantı ve Ürün Tanıtım Toplantıları Başvuru Kılavuzu*).
2. **AİFD (*Araştırmacı İlaç Firmaları Derneği*) & EFPIA**: The ethical code of research-based pharmaceutical companies operating in Turkey.
3. **İEİS (*İlaç Endüstrisi İşverenler Sendikası*) & TİSD**: Domestic pharmaceutical industry ethical frameworks.

If a hotel or Professional Congress Organizer (PCO — e.g., *Figür Kongre*, *Flaptour*, *Kenes*, *Serenas*, *Dekom*) allows a spouse's extra bed charge, a bottle of wine, a room upgrade to a thermal suite, or a paid Thai massage to appear on a pharmaceutical sponsor's invoice (or be disguised inside a bundled "Congress Accommodation" line item), both the pharmaceutical company and the healthcare professional (*Hekim / Eczacı*) face severe administrative fines, promotion bans, and ethical disciplinary action.

### 2.1 The TİTCK & EFPIA/AİFD Statutory Compliance Firewall

```
====================================================================================================
                  PANOPTESH TİTCK / EFPIA / AİFD COMPLIANCE FIREWALL ARCHITECTURE
====================================================================================================

  [INCOMING CHARGES: PMS Night Audit / Banquet POS / Minibar / Thermal Spa / Room Upgrade]
                                              │
                                              ▼
                     ┌────────────────────────────────────────────────┐
                     │  TİTCK DETERMINISTIC ROUTING & CAP EVALUATOR   │
                     │  (Evaluates Charge SKU, Pax Role, Room Type,   │
                     │   Companion Presence, and Statutory Ceiling)   │
                     └────────────────────────┬───────────────────────┘
                                              │
                 ┌────────────────────────────┴────────────────────────────┐
                 │                                                         │
                 ▼ (ELIGIBLE SCIENTIFIC HOSPITALITY)                       ▼ (HARD-BLOCKED PERSONAL / NON-ELIGIBLE)
  ┌──────────────────────────────────────────┐              ┌──────────────────────────────────────────┐
  │ WINDOW 1: PHARMA SPONSOR / PCO MASTER    │              │ WINDOW 2: DOCTOR PERSONAL FOLIO          │
  │ (Billed to PCO or Pharma Sponsor e-Fatura│              │ (Billed Directly to Doctor e-Arşiv/CC)   │
  ├──────────────────────────────────────────┤              ├──────────────────────────────────────────┤
  │ ✔ Single Standard Room Base Rate         │              │ ✖ Spouse / Child Companion Supplement    │
  │   (Capped at Contracted Congress Rate)   │              │   (Refakatçi Farkı: Double - Single)     │
  │ ✔ Scientific DDR Meals (Buffet Breakfast,│              │ ✖ Room Category Upgrade Delta            │
  │   Working Lunch, Coffee Breaks, Gala Cap)│              │   (Standard -> Thermal Villa Upgrade)    │
  │ ✔ Pre/Post-Congress Check-In/Out         │              │ ✖ Pre/Post-Congress Leisure Extension    │
  │   (Strictly max 1 night before Congress  │              │   (Nights outside official Congress dates│
  │   start & morning after Congress close)  │              │   unless Speaker/Faculty duty requires)  │
  │ ✔ Statutory 2% Konaklama Vergisi & VAT   │              │ ✖ Minibar, Alcoholic Beverages, Tobacco  │
  │    strictly on the Single Base Rate       │              │ ✖ Paid Thermal Spa, Massage, Laundry     │
  └──────────────────────────────────────────┘              └──────────────────────────────────────────┘
```

#### Exact TİTCK Mathematical Split-Billing Rules

Let a Healthcare Professional (HCP — *Hekim*) attend a 3-night National Medical Congress sponsored by **Pharma Sponsor A** (via a PCO sub-block), bringing their spouse and upgrading from a Standard Congress Room to a Corner Thermal Suite:

1. **Companion Supplement Segregation (`Refakatçi Farkı`)**:
   - Contracted Congress Single Standard Full-Board Plus (FBP) Rate: $R_{\text{SGL}} = 6,000\text{ TRY/night}$.
   - Contracted Congress Double Standard FBP Rate (Doctor + Spouse): $R_{\text{DBL}} = 8,400\text{ TRY/night}$.
   - Room Category Upgrade Supplement (Standard to Corner Thermal Suite): $\Delta_{\text{UPG}} = 2,500\text{ TRY/night}$.
   - Total Nightly Room & Board Price: $10,900\text{ TRY/night}$.
   - **Panoptesh Night Audit Split Posting**:
     - **Window 1 (Pharma Sponsor / PCO Master Folio)**: Posts **exact $R_{\text{SGL}} = 6,000\text{ TRY}$** (broken down into Single Accommodation + Scientific DDR Meal Component + 10% VAT + 2% Accommodation Tax).
     - **Window 2 (Doctor Personal Folio)**: Automatically posts:
       - `REFAKATCI_KONAKLAMA_FARKI`: $R_{\text{DBL}} - R_{\text{SGL}} = 2,400\text{ TRY/night}$
       - `ODA_UPGRADE_FARKI`: $\Delta_{\text{UPG}} = 2,500\text{ TRY/night}$
   - **Hard Database Trigger Constraint**: Any attempt by a Front Desk agent or Night Auditor to manually drag-and-drop or transfer (`Folio Transfer`) a charge with `titck_eligible = FALSE` onto a Folio Window linked to a `PHARMA_SPONSOR` or `PCO_SCIENTIFIC_MASTER` account raises PostgreSQL exception `P0091: TITCK_COMPLIANCE_VIOLATION_NON_ELIGIBLE_CHARGE` and logs the attempt in the compliance audit table.

2. **Date-Boundary Firewall (No Leisure Extensions on Sponsor Bill)**:
   - Under TİTCK regulations, a sponsor may only cover accommodation starting at most **1 day prior to the official congress opening date** and ending on the **official congress closing date** (subject to flights/transport availability).
   - If the Congress runs **Thursday 09:00 – Sunday 14:00**, and the Doctor stays **Tuesday to Tuesday (7 nights)**:
     - Nights of **Thu, Fri, Sat** (3 nights) route `R_SGL` to **Window 1 (Pharma Sponsor)**.
     - Nights of **Tue, Wed, Sun, Mon** (4 nights) automatically route `100%` of the room rate to **Window 2 (Doctor Personal Folio)** unless an authorized PCO compliance officer uploads a signed `TİTCK Zorunlu Ulaşım / Fakülte Görev Beyanı` (e.g., Speaker arriving Wednesday evening for Thursday 08:00 session).

3. **Hospitality Meal Ceiling & Alcohol Blacklist**:
   - EFPIA/AİFD and TİTCK set strict maximum per-meal hospitality monetary ceilings per HCP.
   - In all hotel POS outlets (A la Carte Restaurants, Lobby Bar, Thermal Cafe, Room Service), when a waiter scans a Doctor's Congress Badge or Room Key:
     - Included Congress Buffet meals validate against the **DDR Turnstile Entitlement** (`0.00 TRY` extra charge).
     - Any extra order containing an SKU with `product_category IN ('ALCOHOL', 'TOBACCO', 'MINIBAR', 'SPA_TREATMENT', 'SOUVENIR')` is **hard-locked** to **Window 2 (Doctor Personal Folio)** or requires immediate credit card settlement at the POS terminal.

4. **GİB e-Fatura Nomenclature Enforcement**:
   - Pharmaceutical tax and compliance auditors reject invoices containing vague lines like `"Muhtelif Otel Harcaması"` (Miscellaneous Hotel Expense) or `"Paket Konaklama"`.
   - Panoptesh automatically formats the UBL-TR 2.1 XML invoice line items for Window 1 with explicit TİTCK metadata:
     - `"TİTCK Bildirim No: [2026-KNG-99412] | Dr. [Ad Soyad] (T.C./ÜTS ID) | [Check-in] - [Check-out] (3 Gece) | Tek Kişilik Standart Bilimsel Kongre Konaklama Bedeli"`.

---

### 2.2 PCO Multi-Sponsor Sub-Block Allocation Architecture

When a major medical society (e.g., *Türk Kardiyoloji Derneği*) contracts Narven Termal Kasaba through a PCO for a 400-room congress, the inventory is never managed as a single flat block. Instead, the PCO sells room sub-allocations to 10–20 pharmaceutical sponsors, while holding a faculty block and an unallocated PCO reserve pool.

```
                         ┌───────────────────────────────────────────────────┐
                         │ MASTER CONGRESS CONTRACT: 2026 CARDIOLOGY SUMMIT  │
                         │ Total Physical Lock: 350 Rooms / Night (4 Nights) │
                         │ Master PCO: Figür Kongre | TİTCK ID: 2026-TK-881  │
                         └─────────────────────────┬─────────────────────────┘
                                                   │
       ┌──────────────────────┬────────────────────┴───┬──────────────────────┬──────────────────────┐
       ▼                      ▼                        ▼                      ▼                      ▼
┌──────────────┐       ┌──────────────┐         ┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│ SUB-BLOCK 01 │       │ SUB-BLOCK 02 │         │ SUB-BLOCK 03 │       │ SUB-BLOCK 04 │       │ SUB-BLOCK 05 │
│ Pfizer TR    │       │ Novartis TR  │         │ Abdi İbrahim │       │ Society/Fac. │       │ PCO Unsold   │
│ 80 Rooms/N   │       │ 65 Rooms/N   │         │ 90 Rooms/N   │       │ 45 Rooms/N   │       │ Pool: 70 R/N │
├──────────────┤       ├──────────────┤         ├──────────────┤       ├──────────────┤       ├──────────────┤
│ Cutoff: T-30d│       │ Cutoff: T-21d│         │ Cutoff: T-14d│       │ Cutoff: T-3d │       │ Elastic Pool │
│ Attrition:15%│       │ Attrition:10%│         │ Attrition:20%│       │ Attrition: 0%│       │ Recalls to   │
│ Billing:     │       │ Billing:     │         │ Billing:     │       │ Billing:     │       │ Hotel BAR at │
│ Pfizer Master│       │ PCO Sub-Folio│         │ Direct e-Fat.│       │ Assoc. Master│       │ T-14d Cutoff │
└──────────────┘       └──────────────┘         └──────────────┘       └──────────────┘       └──────────────┘
```

#### Key PCO Sub-Block Mechanics in Panoptesh

1. **Elastic Sub-Block Borrowing & Return Rules (`Kaskad Kontenjan Havuzu`)**:
   - Each sub-block has an configured `release_destination`:
     - **`RETURN_TO_PCO_POOL`**: When `Sub-Block 01 (Pfizer)` hits its `T-30d` cutoff or releases 10 unused rooms within its 15% free-attrition allowance, those 10 rooms do **not** drop back to the hotel's general public inventory (`BAR`); they cascade back into `Sub-Block 05 (PCO Unsold Pool)` so the PCO can resell them to `Abdi İbrahim`!
     - **`RETURN_TO_HOTEL_INVENTORY`**: When the Master PCO contract hits its global cutoff (`T-14d`), any rooms still unpicked in the PCO Unsold Pool return to the hotel's transient inventory.
2. **Independent Billing Modes per Sub-Block**:
   - **Mode A (PCO Back-to-Back Invoicing)**: The hotel issues a separate per-sponsor summary e-Fatura to the PCO (`"Figür Kongre - Pfizer Alt Grup Konaklama Faturası"`), allowing the PCO to attach the exact hotel invoice to their TİTCK reconciliation with Pfizer.
   - **Mode B (Direct Sponsor Tripartite Invoicing)**: Under a tripartite contract (*Üçlü Sözleşme*), the hotel bills the pharmaceutical company's tax ID (`VKN`) directly for their sub-block's Window 1 charges.
3. **Rooming List Bulk Import & TİTCK Cross-Check**:
   - PCOs upload Excel/CSV or Cvent/Passkey XML rooming lists containing `Doctor Name, TC Kimlik No, Specialty, Sponsor Sub-Block Code, Check-In, Check-Out, Companion Name, Flight No`.
   - Panoptesh validates in real time:
     - Duplicate HCP detection across multiple sponsors (prevents a doctor from being double-booked by both Pfizer and Novartis for the same night — a major TİTCK audit red flag!).
     - Instant companion detection: if `Companion Name IS NOT NULL`, the reservation is automatically configured with `Room Occupancy = 2 Adults` and the `Refakatçi Farkı` split rule is armed on Window 2.

---

### 2.3 Speaker, Faculty & VIP Logistics Matrix (*Konuşmacı & Oturum Başkanı Operasyonu*)

Medical congress success depends on flawless execution for the 40–80 scientific speakers (*Konuşmacılar*), session chairs (*Oturum Başkanları*), and society board members (*Dernek Yönetim Kurulu*). Panoptesh provides a dedicated **Faculty & VIP Command Matrix**:

| Logistics Stage | Operational Requirement | Panoptesh Automated Execution |
| :--- | :--- | :--- |
| **1. Airport Transfer Clustering** | Faculty arriving at Esenboğa (ESB) or Sabiha Gökçen (SAW) for transport to Bolu (Narven) must be grouped by flight arrival window (`±30 min`) or assigned VIP Vito vans. | Flight API (`FlightAware / OAG`) tracks live landing times; automatically re-clusters shuttle manifests if a flight is delayed `>45 min` and alerts the Transfer Coordinator. |
| **2. Express Curbside Check-In** | Speakers arriving 45 minutes before their session cannot wait in a 100-person reception queue. | Mobile Curbside Check-In tablet pre-encodes keycards inside a `VIP Speaker Welcome Envelope` + prints Congress Faculty Badge; luggage is tagged directly to room or stored in the **Speaker Lounge Cloakroom**. |
| **3. Speaker Slide-Preview Room (*Sunum Kontrol Odası*)** | Every speaker must upload and test their PowerPoint/Keynote presentation (with embedded clinical videos) at least `2 hours` before their session. | Live integration between Congress Session Schedule and the Slide-Preview Room server: displays a Red/Amber/Green dashboard in the PCO office showing which speakers for the next session have **not yet uploaded/verified** their deck (`T-90m` SMS reminder sent automatically). |
| **4. Podium & Stage Rider Checklist** | Specific speakers require macOS HDMI adapters, laser pointers, lapel vs. handheld mics, room-temperature glass bottled water, or diabetic snacks in the green room. | Speaker Profile stores reusable `Stage & AV Rider Preferences`; generates a per-session `AV Tech & Banquet Runner Checklist` 30 minutes before each panel turn. |
| **5. Faculty Honorarium & Per-Diem Ledger** | Society or Pharma Sponsor pays a statutory speaking fee (*Telif / Konuşmacı Ücreti*) subject to income tax withholding (*Stopaj*). | Tracks signed Speaker Agreement status, session completion timestamp, and exports the withholding tax calculation to the PCO/Society finance batch. |

---

## Section 3: End-to-End Turkish Wedding, Gala & Outdoor Event Lifecycle (*Düğün, Kına, Sünnet & Balo*)

At a destination resort like **Narven Termal Kasaba** (surrounded by Bolu pine forests and lakes, where mountain micro-climates can bring sudden rain or evening temperature drops even in July), managing Turkish weddings (*Kır Düğünü*, *Balo Salonu Düğünü*, *Kına Gecesi*, *Sünnet Düğünü*) requires specialized physical, financial, and legal safeguards.

### 3.1 Outdoor Lawn + Indoor Ballroom Weather Backup Dual-Hold (*B Planı Kapalı Salon Gölge Blokajı*)

A couple books the **Lakeside Pine Lawn (*Göl Kenarı Kır Düğünü Alanı*)** for 450 guests on Saturday, August 15. Because Bolu weather can turn rainy within 24 hours, the contract guarantees an indoor backup (**Grand Thermal Ballroom A+B**).

In legacy systems, sales managers either:
- Forget to block the indoor ballroom (leading to catastrophic double-selling when another corporate group books the ballroom and it rains on the wedding day), OR
- Block the indoor ballroom as a second standard event, artificially inflating revenue forecasts by `200%` and confusing the kitchen/banquet staff.

#### Panoptesh Weather Backup Dual-Hold State Machine

```
                     ┌──────────────────────────────────────────────────────────┐
                     │ PRIMARY EVENT SPACE: LAKESIDE PINE LAWN (OUTDOOR)        │
                     │ Status: DEFINITE | Contracted Revenue: 950,000 TRY       │
                     │ Active BEO Layout: Outdoor Round Tables + Gazebo Stage   │
                     └────────────────────────────┬─────────────────────────────┘
                                                  │
                              Linked 1:1 via `weather_backup_group_id`
                                                  │
                     ┌────────────────────────────▼─────────────────────────────┐
                     │ SHADOW BACKUP SPACE: GRAND BALLROOM A+B (INDOOR)         │
                     │ Status: WEATHER_SHADOW_HOLD | Forecast Revenue: 0.00 TRY │
                     │ Inventory Lock: HARD_BLOCKED (Cannot be sold to MICE)    │
                     │ Pre-Built Backup BEO: Indoor Table Map + Rigging Plan    │
                     └────────────────────────────┬─────────────────────────────┘
                                                  │
                                                  ▼
               ┌──────────────────────────────────────────────────────────────────┐
               │ T-24 HOURS WEATHER DECISION GATE (e.g., Friday 14:00 for Sat)    │
               │ Inputs: MGM (Meteoroloji) Bolu Radar + Couple + Banquet Director │
               └───────────────┬──────────────────────────────────┬───────────────┘
                               │                                  │
        [DECISION A: CLEAR SKY -> KEEP OUTDOOR]    [DECISION B: RAIN/WIND -> ACTIVATE PLAN B]
                               │                                  │
                               ▼                                  ▼
        ┌──────────────────────────────────────┐   ┌──────────────────────────────────────┐
        │ • Indoor Ballroom auto-released for  │   │ • Atomic Space Swap: Grand Ballroom  │
        │   last-minute congress/internal use  │   │   becomes PRIMARY (950,000 TRY)      │
        │ • Outdoor BEO Layout confirmed to    │   │ • Indoor Floor Plan & AV Rigging BEO │
        │   Banquet Setup & Kitchen            │   │   pushed to Banquet & AV Teams       │
        │ • Couple signs Digital Weather       │   │ • Outdoor Lawn moved to CANCELLED    │
        │   Waiver (Liability cutoff if rain   │   │ • Guest SMS/WhatsApp Location Pin    │
        │   occurs after T-12h setup)          │   │   updated to Indoor Ballroom Entrance│
        └──────────────────────────────────────┘   └──────────────────────────────────────┘
```

1. **Zero Forecast Distortion**: Events in `WEATHER_SHADOW_HOLD` status lock the physical space in the Function Diary (`Hard Conflict` against any other definite or tentative booking) while contributing **`0.00 TRY` and `0 Pax`** to revenue, food purchase, and casual labor forecasts.
2. **Pre-Engineered Dual Floor Plans**: Both the Outdoor Lawn layout (e.g., 45 tables of 10 around a grass dance floor) and the Indoor Ballroom layout (e.g., 45 tables of 10 around the central chandelier with pillar sightline avoidance) are mapped in advance so the Banquet Captain never improvises table numbering on wedding morning.
3. **`T-24h` Statutory Cutoff & Force Majeure Waiver**: If the couple insists on keeping the Outdoor Lawn despite a `>60%` precipitation forecast at `T-24h`, Panoptesh requires the couple's digital signature on the **Outdoor Weather Liability Addendum**, specifying the exact emergency teardown/relocation surcharge if the setup crew must move 450 chairs, linens, and sound arrays twice on event day.

---

### 3.2 Menu Tasting (*Menü Tadımı*) Scorecard & Recipe Cost Lock

Turkish weddings typically contract 6 to 10 months in advance, with a formal **Menu Tasting Session (*Düğün Menü Tadımı*)** held 30–60 days before the wedding for 4–6 family members (Bride, Groom, and both sets of parents).

1. **Tasting Matrix Execution**:
   - The Chef prepares 2–3 variations of each course:
     - *Ordövr Tabağı* (Meze Platter: 7 items vs. 9 items, Ezine cheese, stuffed vine leaves, smoked beef)
     - *Ara Sıcak* (Warm Appetizer: *Paçanga Böreği* vs. *Avcı Böreği* vs. *Krep Sarma*)
     - *Ana Yemek* (Main Course: *Dana Antrikot 220g* vs. *Kuzu İncik 250g* vs. *Çupra Fileto*)
     - *Düğün Pastası* (Wedding Cake flavor, fondant vs. naked cake, ceremonial dummy cake vs. kitchen sheet cake)
2. **Granular Gram-Weight & Plate Photo Lock**:
   - During the tasting, the Banquet Sales Manager records the family's exact feedback on an iPad:
     - E.g., *"Swap regular pilaf for almond inner pilaf (`Bademli İç Pilav`), reduce garlic in Haydari, keep Dana Antrikot at 220g cooked weight, sauce served on the side."*
   - High-resolution photos of the approved plates are captured and embedded directly into the **Master BEO Recipe Card**.
3. **Multi-Depot BOM (Bill of Materials) Cost & Upcharge Calculation**:
   - Each swap (e.g., replacing standard rice pilaf with pine-nut/almond pilaf) queries the **Panoptesh Multi-Depot Recipe Engine** in real time:
     - Calculates exact raw ingredient delta per plate (`+85.00 TRY/pax` cost, `+160.00 TRY/pax` sell price).
     - Generates an immediate **Tasting Upcharge Addendum** signed on the tablet by the couple before leaving the tasting table.
     - Locks the final BOM quantities into the Central Kitchen's procurement schedule for `T-5 days`.

---

### 3.3 Dual-Custody Wedding Jewelry & Gold Safe Protocol (*Çift Anahtarlı Takı Kasası Muhafaza Tutanağı*)

In Turkish wedding culture, the **Takı Merasimi** (pinning of gold coins — *Çeyrek, Yarım, Tam, Cumhuriyet Altını*, 22k gold bracelets *Bilezik*, and cash envelopes in TRY/EUR/USD) frequently accumulates **2,000,000 TRY to 15,000,000+ TRY** in liquid physical bearer assets inside the ballroom within a 45-minute window.

Disputes, misplaced bags, or internal/external theft around the wedding gold bag (*Takı Kesesi / Takı Sandığı*) are the single highest-severity operational risk in Turkish hotel banqueting. Panoptesh enforces a strict **Zero-Trust Dual-Custody Gold Safe Protocol**:

```
====================================================================================================
           PANOPTESH DUAL-CUSTODY WEDDING JEWELRY & GOLD SAFE PROTOCOL (TAKI KASASI)
====================================================================================================

 [STEP 1: PRE-EVENT TRUSTEE NOMINATION (T-24h)]
  • Couple designates 1 or 2 authorized Family Trustees ("Takı Sorumlusu" — e.g., Groom's Uncle)
  • System captures Trustee's T.C. Kimlik No, Mobile Phone (for OTP), and Portrait Photo.
          │
          ▼
 [STEP 2: BALLROOM SEALING AT END OF TAKI CEREMONY]
  • Under Ballroom CCTV camera, Family Trustee + Hotel Duty Manager ("Nöbetçi Müdür") place the
    cloth Takı pouches inside a Heavy-Duty Tamper-Evident Security Bag ("Seri Numaralı Mühürlü Poşet").
  • NOTE: The hotel NEVER counts individual gold coins or cash inside the bag (Strict "Sealed
    Container Custody / Kapalı Zarf ve Mühürlü Çanta Muhafazası" legal status).
  • Security Bag Barcode (e.g., ` SEAL-TR-2026-008941 `) + Gross Weight on Digital Scale (e.g., `4,185g`)
    + Macro Photo of intact seal strip are recorded in Panoptesh Mobile App.
          │
          ▼
 [STEP 3: ARMED ESCORT & DUAL-KEY VAULT DEPOSIT]
  • ONVIF VMS integration automatically creates a permanent bookmark on the Back-of-House Corridor
    and Vault Room CCTV feeds.
  • Vault Safe requires Dual Authentication:
      - Key/PIN 1: Hotel Duty Manager Biometric / Master Key
      - Key/PIN 2: Family Trustee Physical Key + SMS OTP Code (`6-digit code sent to Trustee phone`)
  • Digital Custody Receipt ("Çift Anahtarlı Takı Kasası Teslim Tutanağı") is signed on glass and
    sent via PDF/SMS to Bride, Groom, and Trustee.
          │
          ▼
 [STEP 4: CHECK-OUT / NEXT-MORNING RELEASE]
  • Bag can ONLY be released when BOTH the designated Family Trustee (verified via ID + OTP) AND
    Duty Manager co-authenticate at the vault.
  • Before opening, bag barcode `SEAL-TR-2026-008941` and gross weight (`4,185g`) are re-verified
    on camera to prove zero tampering during custody.
```

---

### 3.4 External Event Vendor Gatekeeper & Music Copyright (*MESAM / MSG / MÜ-YAP*) Compliance Tracker

Weddings and galas routinely bring 15–40 external personnel onto the resort property: *Organizasyon Firması* (decor/florist), *Düğün Fotoğrafçısı / Dron Ekibi*, *Orkestra / DJ*, and *Ses-Işık Teknik Ekibi*.

1. **External Vendor Gatekeeper (*Dış Tedarikçi Giriş & İSG Kontrolü*)**:
   - No external vendor truck may pass the Narven Security Gate without an approved `Vendor Load-In Permit` linked to the Event ID.
   - Mandatory document checklist enforced at `T-48h`:
     - **SGK İşe Giriş Bildirgesi** (Social Security registration for every crew member entering the hotel — critical under Turkish labor/workplace safety law *6331 Sayılı İSG Kanunu* in case a rigger falls from a truss).
     - **3rd-Party Liability Insurance & Electrical Load Spec** (total kW draw of brought-in lighting/LED screens).
     - **Crew Meal (*Ekip Yemeği*) Count**: Tracks exact number of vendor meals (`Kumanya / Personel Yemeği` vs. discounted BEO crew menu) billed to the couple's folio so external photographers and band members do not raid the main wedding buffet.
2. **Music Copyright (*MESAM / MSG / MÜ-YAP / Müyorbir*) Compliance Tracker**:
   - Under Turkish Law No. 5846 (*Fikir ve Sanat Eserleri Kanunu*), venues and event organizers face police/municipal raids and criminal/civil penalties for unlicensed public performance of copyrighted music.
   - Panoptesh tracks both the **Venue Annual Blanket License** and any **External Orchestra/DJ Performance Clearance Certificate (*Telif Muvafakatnamesi*)**, holding event final check-in approval until the certificate or contract indemnity clause is archived.

---

## Section 4: Deep-Dive Turkish & International Tour Operator Contracting (`ETS / Jolly / Setur / Tatilbudur / Coral / TUI / Jet2 / Anex`)

In the Turkish hospitality market (both Mediterranean/Aegean coastal resorts and thermal/mountain flagship resorts like **Narven Termal Kasaba**), B2B Tour Operator contracting is fundamentally different from standard OTA dynamic rate distribution (`Booking.com / Expedia`).

Major domestic operators (**ETS Tur, Jolly Tur, Setur, Tatilbudur, Touristica, Gezinomi**) and international operators (**TUI, Jet2holidays, Coral Travel / ODEON Tours, Anex Tour, Pegas Touristik, Bentour**) operate on **Static/Semi-Dynamic Seasonal Allotment Contracts** backed by **Winter Early-Booking Pre-Payment Advances (*Erken Rezervasyon Avansı*)**, complex **Multi-Child Age Matrices**, **Stacked Combinable Spoilers/Discounts (*Aksiyonlar*)**, and **Stop-Sale Counter-Signature Protocols**.

---

### 4.1 Winter Early-Booking Cash Advance Offset Ledger (*Erken Rezervasyon Avans ve Mahsup Motoru*)

Between **November and February**, Turkish resorts require working capital for winter renovations, thermal maintenance, payroll, and bulk food/energy procurement. Simultaneously, domestic and international tour operators want deep **Early Booking (`Erken Rezervasyon`)** discounts (`EB1: 35%`, `EB2: 25%`, `EB3: 15%`) and guaranteed peak-season room allotments.

#### How the Turkish Early-Booking Advance & Recoupment Cycle Works

1. **Contracting & Advance Disbursement (Nov – Feb)**:
   - Suppose **ETS Tur** signs an annual allotment contract with Narven Termal Kasaba for a projected `60,000,000 TRY` annual production.
   - ETS disburses a **`15,000,000 TRY` Advance Package** in December, structured across mixed financial instruments:
     - `6,000,000 TRY` Wire Transfer (`Nakit Havale/EFT`) on Dec 15.
     - `5,000,000 TRY` Post-Dated Corporate Check Series (`Vadeli Çek`: Jan 30, Feb 28, Mar 30).
     - `4,000,000 TRY` Bank Guarantee Letter (`Kesin Teminat Mektubu`) backing credit exposure.
2. **Stayed Invoice Deduction / Amortization (*Mahsup Oranı*) Across High Season (May – Oct)**:
   - The operator does **not** simply wait until the `15,000,000 TRY` cash/check advance is 100% consumed before paying cash again (which would starve the hotel of cash flow in June and July!).
   - Instead, the contract stipulates a **Proportional Recoupment Rate (*Fatura Mahsup Oranı*, $\alpha$)** — typically **`30%`, `40%`, or `50%`** of each stayed fortnightly/monthly accommodation invoice, while the remaining **`(1 - \alpha)` (`70%`, `60%`, or `50%`)** is paid in fresh cash within `15 days` of invoice issuance!

#### Exact Mathematical Recoupment & FX Indexation Formula

Let:
- $A_0$ = Total Verified Realized Advance Pool (Cash received + Cleared Checks; Uncleared post-dated checks are held in `PENDING_MATURITY_POOL` and cannot be offset until cleared, or are offset against check maturity schedule).
- $B_{t-1}$ = Remaining Unamortized Advance Balance at the start of billing period $t$ (where $B_0 = A_0$).
- $I_t$ = Gross Approved Stayed Invoice Amount (including VAT & 2% Konaklama Vergisi) for period $t$ after 3-way voucher reconciliation (*Mutabakat*).
- $\alpha \in [0, 1]$ = Contracted Invoice Recoupment Percentage (e.g., $\alpha = 0.35$ for 35% deduction).
- $M_{\min}(t)$ = Cumulative Minimum Guaranteed Recoupment Floor by date $t$ (prevents the operator from ending the season with unrecouped advance if production falls short).

For each stayed invoice $I_t$:

$$\text{Proposed Offset } D_t = \min\left( B_{t-1}, \; I_t \times \alpha \right)$$

$$\text{Net Cash Payable by Operator } C_t = I_t - D_t$$

$$\text{New Remaining Advance Balance } B_t = B_{t-1} - D_t$$

**Special Clause — FX-Indexed Advance (`Dövize Endeksli Avans Mahsubu`)**:
When an international operator (e.g., **TUI** or **Coral Travel**) or a domestic operator indexing in EUR advances `300,000 EUR` paid in TRY on December 15 at `1 EUR = 38.00 TRY` (`11,400,000 TRY`), the contract specifies one of two statutory accounting treatments:
- **Mode 1 (`FIXED_TRY_HISTORICAL_RATE`)**: Invoices are priced in TRY; the `11,400,000 TRY` pool amortizes nominal TRY 1:1 with zero FX revaluation.
- **Mode 2 (`EUR_PEG_WITH_KUR_FARKI_INVOICE`)**: The advance balance is tracked in `EUR` (`300,000 EUR`). When a July invoice of `100,000 EUR` is issued at the July TCMB Effective Buying Rate (`1 EUR = 41.50 TRY`), the `35%` offset deducts `35,000 EUR` from the advance ledger and automatically calculates the statutory **GİB FX Valuation Difference Invoice (*Kur Farkı Faturası*)** for the `(41.50 - 38.00) × 35,000 EUR` delta, complete with internal VAT extraction!

```
====================================================================================================
      WINTER EARLY-BOOKING ADVANCE & STAYED INVOICE AMORTIZATION LEDGER (MAHSUP TABLOSU)
====================================================================================================
 Agency: ETS TUR | Season: 2026 | Total Realized Advance (A_0): 11,000,000 TRY | Offset Rate (α): 35%
----------------------------------------------------------------------------------------------------
 Period      | Stayed Invoice (I_t) | 35% Advance Offset (D_t) | 65% Fresh Cash Due (C_t) | Rem. Advance (B_t)
-------------|----------------------|--------------------------|--------------------------|-------------------
 Opening Bal |            0.00 TRY  |                0.00 TRY  |                0.00 TRY  |  11,000,000.00 TRY
 May 01-15   |    2,000,000.00 TRY  |          700,000.00 TRY  |        1,300,000.00 TRY  |  10,300,000.00 TRY
 May 16-31   |    3,400,000.00 TRY  |        1,190,000.00 TRY  |        2,210,000.00 TRY  |   9,110,000.00 TRY
 Jun 01-15   |    6,000,000.00 TRY  |        2,100,000.00 TRY  |        3,900,000.00 TRY  |   7,010,000.00 TRY
 Jun 16-30   |    8,200,000.00 TRY  |        2,870,000.00 TRY  |        5,330,000.00 TRY  |   4,140,000.00 TRY
 Jul 01-15   |    9,500,000.00 TRY  |        3,325,000.00 TRY  |        6,175,000.00 TRY  |     815,000.00 TRY
 Jul 16-31   |    9,000,000.00 TRY  |          815,000.00 TRY* |        8,185,000.00 TRY  |           0.00 TRY
 Aug 01-15   |   10,200,000.00 TRY  |                0.00 TRY  |       10,200,000.00 TRY  |           0.00 TRY
====================================================================================================
 *Note: In Jul 16-31, 35% of 9,000,000 TRY is 3,150,000 TRY, capped at remaining B_{t-1} = 815,000 TRY.
```

---

### 4.2 Stop-Sale / Open-Sale Broadcast & Agency Counter-Signature Audit Trail (*Stop-Sale Mutabakat Takibi*)

The most frequent B2B operational dispute in Turkish hospitality occurs during high-demand periods (*Kurban Bayramı*, *Ramazan Bayramı*, *Sömestr Tatili*, or summer peak weekends):
1. The hotel's Revenue Manager sends a **Stop-Sale** notice at `11:00 AM` on Tuesday closing `Standard Thermal Room` for Friday–Sunday.
2. On Thursday, the tour operator pushes 8 new reservations for that exact room type and date range, claiming: *"Your Stop-Sale email went to spam / Our contracting specialist was on leave / According to our contract, Stop-Sales take effect 24 hours after written acknowledgement, and we never acknowledged it!"*
3. The hotel is now 8 rooms overbooked and forced to "walk" guests or upgrade them for free to VIP villas.

#### Panoptesh Cryptographic Stop-Sale Broadcast & Grace-Window Engine

Panoptesh eliminates Stop-Sale disputes through a **4-Channel Deterministic Broadcast & Counter-Signature State Machine**:

```
  [REVENUE MANAGER ISSUES STOP-SALE: Standard Room | Aug 14-17 | Target: ETS, Jolly, Setur, TUI]
                                                │
       ┌────────────────────────────────────────┼────────────────────────────────────────┐
       ▼                                        ▼                                        ▼
 [CHANNEL 1: DIRECT XML/API PUSH]     [CHANNEL 2: B2B PORTAL MAGIC LINK]     [CHANNEL 3: ESCALATION WATCHDOG]
 • Instant API Push to SAN Sejour,    • Signed Email + WhatsApp/SMS with     • If Agency has NOT clicked
   Paximum, ETS Extranet, TUI Connect   1-Click Cryptographic Acknowledge      Acknowledge within `T + 60 min`,
 • Captures remote HTTP 200 payload     Link (`Onaylıyorum / Mutabıkız`)       system triggers automated voice/
   hash & remote transaction ID       • Records IP, User-Agent, Timestamp      SMS alert to Agency Contracting
                                        and Contracting Officer Name           Manager + Hotel Sales Director
                                                │
                                                ▼
               ┌──────────────────────────────────────────────────────────────────┐
               │ CONTRACTUAL GRACE PERIOD EVALUATOR (`stop_sale_grace_hours`)     │
               │ • e.g., Contract states: "Stop-Sale effective 4 hours after      │
               │   dispatch, with max 2 buffer bookings allowed during grace"     │
               └────────────────────────────────┬─────────────────────────────────┘
                                                │
          ┌─────────────────────────────────────┴─────────────────────────────────────┐
          ▼ (Booked BEFORE `effective_at` & within Buffer)                            ▼ (Booked AFTER `effective_at`)
  ┌──────────────────────────────────────────────┐            ┌──────────────────────────────────────────────┐
  │ STATUS: `ACCEPTED_IN_GRACE_WINDOW`           │            │ STATUS: `QUARANTINED_POST_STOPSALE_VIOLATION`│
  │ • Reservation accepted into PMS              │            │ • Blocked from auto-consuming inventory      │
  │ •Tagged with `grace_window_audit_id`         │            │ • Generates instant Dispute Dossier PDF with │
  └──────────────────────────────────────────────┘            │   API Receipt Hash + Ack Timestamp Proof     │
                                                              └──────────────────────────────────────────────┘
```

1. **Per-Contract Grace Window & Buffer Cap**: Each tour operator contract specifies `stop_sale_grace_hours` (e.g., `0 hours` for direct API-connected operators, `4 hours` or `12 hours` for manual extranet operators) and `grace_window_max_rooms` (e.g., max `2 rooms` during grace window to prevent an agency from dumping 30 fake bookings the moment they receive a Stop-Sale alert!).
2. **Retroactive Modification Guard**: If an agency takes a reservation booked *before* the Stop-Sale and attempts to change the guest name (`Name Change / İsim Değişikliği`) or extend the stay dates *after* the Stop-Sale effective timestamp, Panoptesh detects the `original_guest_name_hash` mismatch and rejects the disguised new booking!

---

### 4.3 Tour Leader, Bus Driver (`Rehber & Kaptan Odası`), Free-Child Matrix & Spoil Combinability

#### 1. Tour Leader (`Kokartlı Rehber`) & Bus Driver (`Kaptan Odası`) Quota Engine
Cultural tours, thermal cure buses, and senior group tours arriving at Narven in 45-seater Mercedes Travego/Tourismo coaches require specific statutory and contractual handling for the **Bus Driver (*Kaptan*)** and **Licensed Tour Guide (*Rehber*)**:
- **Quota Calculation**:
  - E.g., `"For every 20 paying adult guests, 1 Single Driver Room (Kaptan Odası) is 100% Free of Charge (FOC); for 35+ paying adults, 1 Single Driver + 1 Single Guide Room are FOC."`
  - If the group drops to 16 paying adults at check-in, Panoptesh automatically downgrades the Driver Room from `100% FOC` to the contracted `50% Discounted Crew Tariff` and posts the difference to the Agency Master or Tour Leader folio.
- **Dedicated Crew Wing Assignment**: Automatically assigns `Kaptan Odası` from quiet ground/lower-floor crew rooms (`Kaptan Katı`) away from noisy wedding ballrooms so the driver gets legally mandated highway rest hours, while still registering the driver in the **Turkish National Police KBS (*Kimlik Bildirim Sistemi*)** as a staying guest.
- **Statutory Tax Handling (`Konaklama Vergisi` & Self-Consumption VAT)**: Correctly flags whether the FOC crew room is bundled inside the commercial group package cost base (no separate invoice line) or treated as `Bedelsiz Hizmet`.

#### 2. High-Precision Turkish Child Age & Single-Parent Matrix
Turkish domestic operators price family rooms using fractional age brackets evaluated **strictly on the exact date of check-in** (verified against the child's T.C. Kimlik / Passport birth date at reception):
- `Baby (Bebek)`: `0.00 – 1.99 years` -> `100% Free` (Crib auto-dispatched to Housekeeping).
- `1st Child (1. Çocuk)`: `2.00 – 12.99 years` -> `100% Free` when sharing with 2 paying adults.
- `2nd Child (2. Çocuk)`: `2.00 – 5.99 years` -> `100% Free`; `6.00 – 12.99 years` -> `50% of Per-Person Adult Rate`.
- **Age Misrepresentation Catch at Check-In (*Yaş Farkı Yakalama*)**: If an agency books a child as `11 years old` (Free), and at check-in the KBS ID scan reveals the child turned `13 years old` two months ago, Panoptesh immediately calculates the **Child-to-Adult Rate Supplement (`Çocuk Yaş Farkı Faturası`)** and prompts the Front Desk agent to collect the difference from the guest or generate an instant Agency Debit Memo (`ADM`).

#### 3. Stacked Spoil/Offer Combinability Matrix (*Aksiyon Birleştirme Matrisi*)
A single reservation might qualify for:
- `EB1`: 30% Early Booking Discount
- `Long Stay (Uzun Konaklama)`: Stay 7 Nights, Pay 6 Nights (`7=6`)
- `Thermal Repeat Guest`: 5% Loyalty Discount

If applied naively as additive (`30% + 14.28% + 5% = 49.28%`), the hotel loses massive margin. Panoptesh enforces an explicit **Combinability & Compounding DAG**:
- **Mutually Exclusive vs. Combinable Matrix**: Defines pairwise compatibility (`EB1` is combinable with `7=6`, but `7=6` is NOT combinable with `Senior Citizen 10%`).
- **Sequential Compounding Formula**: Discounts apply multiplicatively in priority sequence after deducting the free night(s) from the lowest-rated season night:
  $$P_{\text{net}} = \left(\sum_{d \notin \text{FreeNights}} R_d\right) \times (1 - d_{\text{EB}}) \times (1 - d_{\text{Loyalty}})$$

---

## Section 5: 8 Production PostgreSQL Tables & Retrospective Architectural Reasoning

Below is the complete, production-grade PostgreSQL DDL powering the Panoptesh MICE, TİTCK Medical Congress, Turkish Wedding, and B2B Tour Operator Contracting engine.

```sql
-- =============================================================================
-- PANOPTESH ENTERPRISE ERP: MICE, TİTCK CONGRESS, WEDDING & B2B CONTRACTING DDL
-- Target Engine: PostgreSQL 16+ (Strict Multi-Property & Audit-Compliant Schema)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- -----------------------------------------------------------------------------
-- 1. mice_congress_subblocks
-- Manages Master PCO Congress Blocks and multi-sponsor Pharma Sub-Blocks
-- (Pfizer, Novartis, Abdi İbrahim, Society Faculty, PCO Elastic Pool)
-- -----------------------------------------------------------------------------
CREATE TABLE mice_congress_subblocks (
    subblock_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    master_event_id             UUID NOT NULL,
    parent_subblock_id          UUID REFERENCES mice_congress_subblocks(subblock_id),
    subblock_code               VARCHAR(40) NOT NULL,
    subblock_name               VARCHAR(160) NOT NULL,
    block_role                  VARCHAR(32) NOT NULL CHECK (block_role IN (
                                    'PCO_MASTER_POOL', 'PHARMA_SPONSOR', 'MEDICAL_SOCIETY_FACULTY',
                                    'EXHIBITOR_CREW', 'PRESS_VIP'
                                )),
    sponsor_company_name        VARCHAR(200),
    sponsor_tax_vkn             VARCHAR(20),
    pco_agency_id               UUID NOT NULL,
    titck_notification_no       VARCHAR(64),
    billing_routing_mode        VARCHAR(32) NOT NULL CHECK (billing_routing_mode IN (
                                    'PCO_SUB_FOLIO_SEPARATE_EFATURA',
                                    'DIRECT_SPONSOR_TRIPARTITE_EFATURA',
                                    'SOCIETY_MASTER_FOLIO'
                                )),
    official_congress_start     DATE NOT NULL,
    official_congress_end       DATE NOT NULL,
    contracted_rooms_per_night  INTEGER NOT NULL CHECK (contracted_rooms_per_night >= 0),
    current_allocated_rooms     INTEGER NOT NULL CHECK (current_allocated_rooms >= 0),
    picked_up_rooms             INTEGER NOT NULL DEFAULT 0 CHECK (picked_up_rooms >= 0),
    single_scientific_rate_try  NUMERIC(14,2) NOT NULL CHECK (single_scientific_rate_try >= 0),
    double_companion_delta_try  NUMERIC(14,2) NOT NULL CHECK (double_companion_delta_try >= 0),
    ddr_package_included_try    NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    cutoff_date                 TIMESTAMPTZ NOT NULL,
    attrition_allowance_pct     NUMERIC(5,2) NOT NULL DEFAULT 10.00 CHECK (attrition_allowance_pct BETWEEN 0 AND 100),
    release_destination         VARCHAR(32) NOT NULL DEFAULT 'RETURN_TO_PCO_POOL' CHECK (release_destination IN (
                                    'RETURN_TO_PCO_POOL', 'RETURN_TO_HOTEL_BAR', 'LOCK_DEAD_BED_PENALTY'
                                )),
    status                      VARCHAR(24) NOT NULL DEFAULT 'DEFINITE' CHECK (status IN (
                                    'TENTATIVE', 'DEFINITE', 'CUTOFF_REACHED', 'RECONCILED', 'CANCELLED'
                                )),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, master_event_id, subblock_code)
);

CREATE INDEX idx_mice_subblocks_event ON mice_congress_subblocks(property_id, master_event_id, block_role);
CREATE INDEX idx_mice_subblocks_cutoff ON mice_congress_subblocks(cutoff_date, status);

-- -----------------------------------------------------------------------------
-- 2. mice_titck_compliance_rules
-- Enforces Turkish Ministry of Health (TİTCK) & EFPIA/AİFD ethical hospitality
-- caps, companion charge blocks, date-boundary checks, and SKU blacklists
-- -----------------------------------------------------------------------------
CREATE TABLE mice_titck_compliance_rules (
    rule_id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                     UUID NOT NULL,
    master_event_id                 UUID NOT NULL,
    regulatory_regime               VARCHAR(32) NOT NULL DEFAULT 'TR_TITCK_AIFD_EFPIA' CHECK (regulatory_regime IN (
                                        'TR_TITCK_ONLY', 'TR_TITCK_AIFD_EFPIA', 'EU_EFPIA', 'US_SUNSHINE_ACT'
                                    )),
    max_nightly_room_cap_try        NUMERIC(14,2) NOT NULL,
    max_single_meal_cap_try         NUMERIC(14,2) NOT NULL,
    allow_pre_congress_nights       INTEGER NOT NULL DEFAULT 1 CHECK (allow_pre_congress_nights BETWEEN 0 AND 2),
    allow_post_congress_nights      INTEGER NOT NULL DEFAULT 0 CHECK (allow_post_congress_nights BETWEEN 0 AND 1),
    hard_block_companion_delta      BOOLEAN NOT NULL DEFAULT TRUE,
    hard_block_room_upgrades        BOOLEAN NOT NULL DEFAULT TRUE,
    hard_block_alcohol_tobacco      BOOLEAN NOT NULL DEFAULT TRUE,
    hard_block_minibar_paid_spa     BOOLEAN NOT NULL DEFAULT TRUE,
    blacklisted_revenue_codes       TEXT[] NOT NULL DEFAULT ARRAY[
                                        'ALCOHOL_BEV', 'TOBACCO', 'MINIBAR', 'PAID_SPA_MASSAGE',
                                        'COMPANION_SUPPLEMENT', 'ROOM_UPGRADE_DELTA', 'LAUNDRY_DRYCLEAN',
                                        'PAY_TV', 'GIFT_SHOP'
                                    ],
    enforce_duplicate_hcp_check     BOOLEAN NOT NULL DEFAULT TRUE,
    require_efatura_titck_metadata  BOOLEAN NOT NULL DEFAULT TRUE,
    compliance_officer_email        VARCHAR(160) NOT NULL,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, master_event_id)
);

-- -----------------------------------------------------------------------------
-- 3. mice_beo_version_diffs
-- Immutable cryptographic audit log of Banquet Event Order (BEO) revisions,
-- Menu Tasting recipe locks, headcount guarantees, and Kitchen/AV delta alerts
-- -----------------------------------------------------------------------------
CREATE TABLE mice_beo_version_diffs (
    beo_version_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    event_id                    UUID NOT NULL,
    beo_number                  VARCHAR(40) NOT NULL,
    version_seq                 INTEGER NOT NULL CHECK (version_seq >= 1),
    previous_version_id         UUID REFERENCES mice_beo_version_diffs(beo_version_id),
    contracted_pax              INTEGER NOT NULL CHECK (contracted_pax >= 0),
    guaranteed_pax_72h          INTEGER NOT NULL CHECK (guaranteed_pax_72h >= 0),
    oversell_set_pax            INTEGER NOT NULL CHECK (oversell_set_pax >= guaranteed_pax_72h),
    actual_served_plates        INTEGER,
    tasting_scorecard_json      JSONB NOT NULL DEFAULT '{}'::jsonb,
    locked_recipe_bom_json      JSONB NOT NULL DEFAULT '[]'::jsonb,
    av_equipment_manifest_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
    structured_delta_diff_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_food_cost_per_pax_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    selling_price_per_pax_try   NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    mesam_msg_copyright_status  VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (mesam_msg_copyright_status IN (
                                    'VENUE_BLANKET_COVERED', 'CLIENT_CERTIFICATE_UPLOADED',
                                    'EXEMPT_NO_MUSIC', 'PENDING'
                                )),
    client_signed_by_name       VARCHAR(160),
    client_signed_at            TIMESTAMPTZ,
    client_signature_hash       VARCHAR(128),
    kitchen_ack_at              TIMESTAMPTZ,
    banquet_ops_ack_at          TIMESTAMPTZ,
    created_by_user_id          UUID NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, event_id, version_seq)
);

CREATE INDEX idx_mice_beo_diffs_event ON mice_beo_version_diffs(property_id, event_id, version_seq DESC);

-- -----------------------------------------------------------------------------
-- 4. mice_weather_backup_holds
-- Links an Outdoor Lawn primary event to an Indoor Ballroom shadow hold at
-- 0.00 TRY forecast distortion with an automated T-24h weather decision gate
-- -----------------------------------------------------------------------------
CREATE TABLE mice_weather_backup_holds (
    weather_hold_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    event_id                    UUID NOT NULL,
    primary_outdoor_space_id    UUID NOT NULL,
    backup_indoor_space_id      UUID NOT NULL,
    event_start_at              TIMESTAMPTZ NOT NULL,
    event_end_at                TIMESTAMPTZ NOT NULL,
    decision_cutoff_at          TIMESTAMPTZ NOT NULL,
    shadow_revenue_forecast_try NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (shadow_revenue_forecast_try = 0.00),
    outdoor_floorplan_id        UUID NOT NULL,
    indoor_backup_floorplan_id  UUID NOT NULL,
    mgm_rain_probability_pct    NUMERIC(5,2),
    mgm_wind_speed_kmh          NUMERIC(5,2),
    hold_state                  VARCHAR(32) NOT NULL DEFAULT 'SHADOW_LOCKED' CHECK (hold_state IN (
                                    'SHADOW_LOCKED',
                                    'OUTDOOR_CONFIRMED_INDOOR_RELEASED',
                                    'INDOOR_ACTIVATED_OUTDOOR_CANCELLED',
                                    'CLIENT_WAIVER_SIGNED_OUTDOOR_AT_RISK'
                                )),
    activated_space_id          UUID,
    decision_recorded_by        UUID,
    decision_recorded_at        TIMESTAMPTZ,
    client_weather_waiver_hash  VARCHAR(128),
    emergency_relocation_fee_try NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (primary_outdoor_space_id <> backup_indoor_space_id),
    CHECK (decision_cutoff_at < event_start_at)
);

CREATE INDEX idx_weather_holds_space_time ON mice_weather_backup_holds(property_id, backup_indoor_space_id, event_start_at, event_end_at);

-- -----------------------------------------------------------------------------
-- 5. mice_wedding_custody_safes
-- Enforces the Zero-Trust Dual-Custody Wedding Jewelry & Gold Safe Protocol
-- (Çift Anahtarlı Takı Kasası Muhafaza Tutanağı) with tamper-bag weight & CCTV
-- -----------------------------------------------------------------------------
CREATE TABLE mice_wedding_custody_safes (
    custody_record_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    event_id                    UUID NOT NULL,
    safe_compartment_code       VARCHAR(32) NOT NULL,
    tamper_bag_serial_barcode   VARCHAR(64) NOT NULL UNIQUE,
    bag_gross_weight_grams      NUMERIC(10,2) NOT NULL CHECK (bag_gross_weight_grams > 0),
    release_gross_weight_grams  NUMERIC(10,2),
    primary_trustee_full_name   VARCHAR(160) NOT NULL,
    primary_trustee_tc_kimlik   VARCHAR(20) NOT NULL,
    primary_trustee_phone       VARCHAR(32) NOT NULL,
    secondary_trustee_full_name VARCHAR(160),
    secondary_trustee_tc_kimlik VARCHAR(20),
    deposit_duty_manager_id     UUID NOT NULL,
    deposit_timestamp           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deposit_trustee_otp_hash    VARCHAR(128) NOT NULL,
    deposit_seal_photo_url      TEXT NOT NULL,
    deposit_onvif_bookmark_id   VARCHAR(120) NOT NULL,
    custody_status              VARCHAR(32) NOT NULL DEFAULT 'SEALED_IN_VAULT' CHECK (custody_status IN (
                                    'SEALED_IN_VAULT', 'RELEASED_TO_TRUSTEE', 'DISPUTE_SECURITY_HOLD'
                                )),
    release_duty_manager_id     UUID,
    release_timestamp           TIMESTAMPTZ,
    release_trustee_otp_hash    VARCHAR(128),
    release_seal_photo_url      TEXT,
    release_onvif_bookmark_id   VARCHAR(120),
    integrity_verified_match    BOOLEAN,
    notes                       TEXT,
    CHECK (
        custody_status <> 'RELEASED_TO_TRUSTEE'
        OR (
            release_duty_manager_id IS NOT NULL
            AND release_timestamp IS NOT NULL
            AND release_trustee_otp_hash IS NOT NULL
            AND release_gross_weight_grams = bag_gross_weight_grams
            AND integrity_verified_match = TRUE
        )
    )
);

CREATE INDEX idx_wedding_custody_event ON mice_wedding_custody_safes(property_id, event_id, custody_status);

-- -----------------------------------------------------------------------------
-- 6. b2b_tour_operator_contracts
-- Master B2B Tour Operator contract header (ETS, Jolly, Setur, TUI, Jet2)
-- including EB tiers, child age matrices, Rehber/Kaptan quotas & grace rules
-- -----------------------------------------------------------------------------
CREATE TABLE b2b_tour_operator_contracts (
    contract_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    agency_id                   UUID NOT NULL,
    agency_brand_code           VARCHAR(40) NOT NULL, -- e.g. 'ETS', 'JOLLY', 'SETUR', 'TUI_UK'
    contract_code               VARCHAR(60) NOT NULL,
    season_year                 INTEGER NOT NULL CHECK (season_year BETWEEN 2024 AND 2050),
    valid_from                  DATE NOT NULL,
    valid_to                    DATE NOT NULL,
    contract_currency           CHAR(3) NOT NULL DEFAULT 'TRY',
    fx_conversion_rule          VARCHAR(32) NOT NULL DEFAULT 'CHECKIN_TCMB_EFEKTIF_ALIS' CHECK (fx_conversion_rule IN (
                                    'NATIVE_TRY', 'CHECKIN_TCMB_EFEKTIF_ALIS',
                                    'BOOKING_DATE_TCMB_RATE', 'CONTRACT_FIXED_FX_RATE'
                                )),
    fixed_fx_rate_to_try        NUMERIC(12,4),
    advance_recoupment_pct      NUMERIC(5,2) NOT NULL DEFAULT 35.00 CHECK (advance_recoupment_pct BETWEEN 0 AND 100),
    stop_sale_grace_hours       NUMERIC(5,2) NOT NULL DEFAULT 2.00 CHECK (stop_sale_grace_hours >= 0),
    stop_sale_grace_max_rooms   INTEGER NOT NULL DEFAULT 2 CHECK (stop_sale_grace_max_rooms >= 0),
    free_driver_pax_threshold   INTEGER NOT NULL DEFAULT 20 CHECK (free_driver_pax_threshold > 0),
    free_guide_pax_threshold    INTEGER NOT NULL DEFAULT 35 CHECK (free_guide_pax_threshold > 0),
    eb_tiers_json               JSONB NOT NULL DEFAULT '[]'::jsonb,
    child_age_matrix_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    spoil_combinability_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    volume_rebate_tiers_json    JSONB NOT NULL DEFAULT '[]'::jsonb,
    contract_status             VARCHAR(24) NOT NULL DEFAULT 'ACTIVE' CHECK (contract_status IN (
                                    'DRAFT', 'PENDING_SIGNATURE', 'ACTIVE', 'SUSPENDED', 'EXPIRED'
                                )),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, contract_code)
);

-- -----------------------------------------------------------------------------
-- 7. b2b_agency_advance_amortization
-- Tracks Winter Early-Booking Cash/Check/Guarantee advances and per-invoice
-- proportional recoupment (Erken Rezervasyon Avans ve Mahsup Motoru)
-- -----------------------------------------------------------------------------
CREATE TABLE b2b_agency_advance_amortization (
    ledger_entry_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    contract_id                 UUID NOT NULL REFERENCES b2b_tour_operator_contracts(contract_id),
    agency_id                   UUID NOT NULL,
    entry_type                  VARCHAR(32) NOT NULL CHECK (entry_type IN (
                                    'ADVANCE_WIRE_RECEIVED',
                                    'ADVANCE_CHECK_CLEARED',
                                    'STAYED_INVOICE_OFFSET_DEDUCTION',
                                    'FX_KUR_FARKI_ADJUSTMENT',
                                    'SEASON_END_SHORTFALL_SETTLEMENT'
                                )),
    instrument_reference_no     VARCHAR(80) NOT NULL,
    stayed_invoice_id           UUID,
    billing_period_start        DATE,
    billing_period_end          DATE,
    gross_invoice_amount_try    NUMERIC(16,2) NOT NULL DEFAULT 0.00,
    configured_offset_pct       NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    advance_credit_added_try    NUMERIC(16,2) NOT NULL DEFAULT 0.00 CHECK (advance_credit_added_try >= 0),
    advance_offset_deducted_try NUMERIC(16,2) NOT NULL DEFAULT 0.00 CHECK (advance_offset_deducted_try >= 0),
    net_fresh_cash_payable_try  NUMERIC(16,2) NOT NULL DEFAULT 0.00 CHECK (net_fresh_cash_payable_try >= 0),
    running_advance_balance_try NUMERIC(16,2) NOT NULL CHECK (running_advance_balance_try >= 0),
    original_currency           CHAR(3) NOT NULL DEFAULT 'TRY',
    historical_fx_rate          NUMERIC(12,4) NOT NULL DEFAULT 1.0000,
    settlement_fx_rate          NUMERIC(12,4) NOT NULL DEFAULT 1.0000,
    kur_farki_invoice_id        UUID,
    reconciled_by_user_id       UUID NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (
        entry_type <> 'STAYED_INVOICE_OFFSET_DEDUCTION'
        OR (gross_invoice_amount_try = advance_offset_deducted_try + net_fresh_cash_payable_try)
    )
);

CREATE INDEX idx_b2b_advance_contract ON b2b_agency_advance_amortization(property_id, contract_id, created_at);

-- -----------------------------------------------------------------------------
-- 8. b2b_stopsale_acknowledgements
-- Immutable audit trail of Stop-Sale / Open-Sale broadcasts, API push receipts,
-- agency portal counter-signatures, and post-cutoff reservation quarantine
-- -----------------------------------------------------------------------------
CREATE TABLE b2b_stopsale_acknowledgements (
    stopsale_ack_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id                 UUID NOT NULL,
    contract_id                 UUID NOT NULL REFERENCES b2b_tour_operator_contracts(contract_id),
    agency_id                   UUID NOT NULL,
    action_type                 VARCHAR(24) NOT NULL CHECK (action_type IN (
                                    'STOP_SALE', 'OPEN_SALE', 'MIN_STAY_RESTRICTION', 'ALLOTMENT_REDUCE'
                                )),
    room_type_code              VARCHAR(40) NOT NULL,
    affected_stay_start         DATE NOT NULL,
    affected_stay_end           DATE NOT NULL,
    broadcast_dispatched_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    contractual_effective_at    TIMESTAMPTZ NOT NULL,
    channel_api_push_status     VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (channel_api_push_status IN (
                                    'HTTP_200_ACK', 'PARTNER_QUEUED', 'FAILED', 'NOT_CONNECTED', 'PENDING'
                                )),
    channel_api_receipt_hash    VARCHAR(128),
    portal_acknowledged_at      TIMESTAMPTZ,
    portal_ack_officer_name     VARCHAR(160),
    portal_ack_ip_address       INET,
    portal_ack_signature_hash   VARCHAR(128),
    grace_bookings_consumed     INTEGER NOT NULL DEFAULT 0 CHECK (grace_bookings_consumed >= 0),
    grace_bookings_max_allowed  INTEGER NOT NULL DEFAULT 2 CHECK (grace_bookings_max_allowed >= 0),
    post_cutoff_rejected_count  INTEGER NOT NULL DEFAULT 0 CHECK (post_cutoff_rejected_count >= 0),
    dispute_status              VARCHAR(24) NOT NULL DEFAULT 'CLEAN' CHECK (dispute_status IN (
                                    'CLEAN', 'UNACKNOWLEDGED_ESCALATED', 'VIOLATION_QUARANTINED'
                                )),
    issued_by_user_id           UUID NOT NULL,
    CHECK (affected_stay_end >= affected_stay_start)
);

CREATE INDEX idx_b2b_stopsale_lookup ON b2b_stopsale_acknowledgements(property_id, agency_id, room_type_code, affected_stay_start, affected_stay_end);
```

---

### 5.1 Retrospective Architectural Reasoning: Why This Unified Design Wins in Turkey

1. **Zero-Leakage TİTCK Compliance by Construction**:
   - In legacy PMS/S&C stacks (Opera, ElektraWeb), TİTCK compliance relies on front-desk clerks remembering *not* to route a spouse supplement or minibar charge to a Pharma Master folio. Under check-out pressure with 350 doctors departing simultaneously after the Sunday closing session, human routing errors happen on every single congress, forcing the PCO and hotel accounting team to spend 2 weeks voiding and re-issuing GİB e-Fatura documents.
   - By embedding `mice_titck_compliance_rules` and `mice_congress_subblocks` directly into the Night Audit and POS posting pipeline, Panoptesh enforces a **deterministic mathematical split** (`Window 1: Single Scientific Rate` vs. `Window 2: Companion Delta + Room Upgrade + Blacklisted SKUs`) at transaction time.

2. **Solving the Outdoor/Indoor Wedding Revenue & Inventory Paradox**:
   - Properties like **Narven Termal Kasaba** sell high-margin forest/lakeside weddings (`Kır Düğünü`) that always require an indoor ballroom backup (`B Planı`). By introducing `mice_weather_backup_holds` with a strict `CHECK (shadow_revenue_forecast_try = 0.00)` constraint and dual pre-built floor plans, the hotel prevents accidental double-booking of the indoor ballroom without polluting the CFO's revenue forecast or the Executive Chef's raw food purchase orders.

3. **Eliminating Wedding Gold Safe Liability (`Çift Anahtarlı Takı Kasası`)**:
   - By combining serialized tamper-evident bag barcodes, digital gram-scale verification (`release_gross_weight_grams = bag_gross_weight_grams`), dual OTP/biometric custody, and automatic ONVIF VMS camera bookmarking inside `mice_wedding_custody_safes`, Panoptesh transforms the highest-liability moment of a Turkish wedding into an auditable, zero-dispute banking-grade custody workflow.

4. **Automating the Turkish Tour Operator Advance & Stop-Sale Lifecycle**:
   - Domestic tour operator contracting (`ETS, Jolly, Setur, Tatilbudur`) is a working-capital financing instrument as much as a distribution channel. `b2b_agency_advance_amortization` tracks the exact per-invoice recoupment equation ($\min(B_{t-1}, I_t \times \alpha)$) alongside GİB *Kur Farkı* (FX difference) invoicing, while `b2b_stopsale_acknowledgements` pairs instant Sejour/Paximum XML push hashes with portal counter-signatures and grace-window buffer caps — ending the era of disputed post-Stop-Sale overbookings.
