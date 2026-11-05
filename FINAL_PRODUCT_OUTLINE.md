# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 1: Master Catalog of Departments, Positions, Operational Tools & Screens (Panoptes vs. Industry Competitors)

---

## 1. Purpose & Structure of This Document

Before detailing screen wireframes, user flows, or backend schemas, this document establishes the **complete operational inventory** of a modern hospitality and multi-facility resort enterprise.

For each of the **18 Departments & Add-On Sub-Facility Domains**, this catalog lists:
1. **All Job Positions & Staff Roles:** Who works in the department, what they do daily, and how they access the system (`Named Desk Seat`, `Shared Shift Terminal`, or `Mobile Field Device`).
2. **All Operational Tools, Utilities & Connected Hardware:** Every software utility and physical peripheral used by those roles, alongside how major domestic and global competitors (**Oracle Opera Cloud, ElektraWeb, Mews, Protel, Oracle Simphony POS, Adisyo, Book4Time / TAC Spa, Oracle Materials Control, Riser Timeshare, and Logo / SAP**) handle or miss them.
3. **All Screens & Workspaces:** Every screen required to run the department from top to bottom, mapped to its competitor equivalent and core daily functions.

---

## 2. High-Level Competitor Ecosystem Map

Why hotels and resorts currently end up buying 6 to 10 separate software systems:

| Operational Domain | Global Competitors | Turkish Market Competitors | What Competitors Provide vs. Where They Fragment |
| :--- | :--- | :--- | :--- |
| **Core PMS & Front Office** | Oracle Opera Cloud, Mews, Protel, Cloudbeds, Infor HMS | ElektraWeb, Sedna, ModHotel, Sistem Otel, RMOS | Provide Room Rack, Reservations, Check-In/Out, and Folios. Struggle with multi-level Lock-Off suites, family wristband scopes, and multi-facility resort scheduling. |
| **CRS, Call Center & Channel Mgr** | SiteMinder, SynXis, Amadeus iHotelier, Revinate | HotelRunner, Paximum, Reseliva | Separate web portals for OTA sync and call center quotes; agents must tab-switch between SIP phones, WhatsApp Web, bank payment links, and the PMS. |
| **Revenue Management (`RMS`)** | IDeaS G3, Duetto, Atomize, Pace | ElektraWeb RMS (basic rules) | Standalone pricing engines that optimize room-only `RevPAR` without visibility into Spa/Clinic capacity or exact completed-month child age brackets. |
| **F&B POS & Kitchen (`KDS`)** | Oracle Simphony, Lightspeed, Toast, InfoGenesis | Adisyo, SambaPOS, Protel Simphony, Elektra POS | Touchscreen order grids and kitchen printers; typically blind to PMS severe guest allergies, live Half-Board package allowance balances, and real-time FEFO recipe stock. |
| **Spa, Thermal & Clinic** | Book4Time, TAC Reservation Assistant, Mindbody | ElektraWeb Spa, Meddata / Bizmed (Hospital HIS) | 2D appointment calendars (Therapist or Room) without simultaneous 4D equipment/cleaning-buffer locking, Private Bath turnaround boards, or `KDV 13/l` tax dossiers. |
| **Recreation, Kids & Rentals** | Wintersteiger Easyrent (Ski), Roller / FareHarbor | Paper clipboards, standalone Excel sheets | Almost completely unserved by hotel PMS vendors; resorts use paper waivers, paper Mini Club sign-in sheets, and disconnected rental software. |
| **Procurement, Stock & Cost (`WMS`)** | Oracle Materials Control (`MC`), BirchStreet, Fourth | ElektraWeb Stock, Logo Malzeme, Netsis | Back-office stock ledgers that show PO quantities at the receiving dock (enabling rubber-stamp fraud) and lack relative market-value butchery cost allocation. |
| **Timeshare (*Devremülk*) & HOA** | Riser, SPI Software, Emphasys | Custom SQL/Excel trackers, Apsiyon (urban HOA) | Standalone contract/installment (`Senet`) trackers disconnected from the live hotel PMS Tape Chart, Rental Pool, and statutory General Assembly voting rules. |
| **Finance (`ERP`) & HR / Payroll** | SAP S/4HANA, SunSystems, Workday, UKG | Logo Tiger/Netsis, Mikro, Dia, Luca, Kolay İK | General-purpose statutory accounting (`THP`) and payroll systems that require days of manual Excel mapping to produce **USALI 12th Ed.** hotel P&Ls and Schedule 15 FTEs. |

---

## 3. Department-by-Department Catalog of Positions, Tools & Screens

---

### Department 01: Executive Management, Platform Administration & Governance
*Scope: Core Foundation (`CORE-PLATFORM`) — Multi-property oversight, tenant configuration, composable sub-facility creation, seat licensing, parameter governance, and executive BI.*

#### 1.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Board Member / Ownership Representative** | Reviews consolidated multi-property GOP, cash flow, CAPEX progress, and owner yields. | `Named Desk / Mobile Seat` |
| **General Manager (`GM`)** | Oversees daily property performance, flash reports, VIP incidents, and high-value Maker-Checker approvals. | `Named Desk / Mobile Seat` |
| **Hotel / Resort Operations Manager** | Coordinates cross-department bottlenecks (arrivals vs. housekeeping, F&B covers, spa utilization). | `Named Desk / Mobile Seat` |
| **IT / Platform Administrator** | Manages tenant sub-facilities, user roles (`RBAC`), seat/terminal licenses, hardware bridges, and edge nodes. | `Named Desk Seat` |
| **Legal & Compliance Officer (`KVKK / GDPR`)** | Audits statutory tax/contract rules, approves legal parameter changes, and oversees privacy/retention requests. | `Named Desk Seat` |
| **Internal Auditor / Revenue Protection Officer** | Investigates rebates, voids, manual overrides, break-glass events, and ledger reconciliation alerts. | `Named Desk Seat` |

#### 1.2 Operational Tools & Utilities
* **Composable Sub-Facility Builder Wizard:** Configures any venue (`Spa, Private Baths, Clinic, Kids Club, Adventure Park, Ski Rental, Restaurant, Minimarket, Leased Shop`) by attaching typed capabilities (`Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry`).
* **Dual-Mode Seat & Shift-Terminal License Manager:** Assigns Named User seats and enrolls mTLS Shift Terminals (`with <150ms PIN/NFC staff fast-switch and 7-day offline license leases`).
* **Maker-Checker Dual-Control Engine:** Intercepts high-risk mutations (`rebates above threshold, rate floor overrides, HOA budgets, contract cancellations`) and routes them for 2FA supervisor sign-off.
* **Versioned Legal & Parameter Registry:** Maintains effective-dated tax rates (`KDV, Konaklama Vergisi, TGA`), child age brackets, and statutory rules.
* **Pseudonymous AI Executive Copilot & Natural-Language BI Query Tool:** Answers management questions against ClickHouse OLAP cubes without exposing raw guest PII.

#### 1.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`EXEC-01`** | **Executive Morning Flash & Live Campus Command Center** | Opera *Manager Flash Report* / ElektraWeb *Yönetim Özeti* / Mews *Dashboard* | GM, Board, Ops Manager | Web / Tablet Full-Canvas | Live Occupancy, RevPAR, TRevPAR, GOPPAR, Yesterday Actual vs. Budget, Today Arrival/Departure waves, live outlet revenue ticker, and unresolved P1 alerts. |
| **`EXEC-02`** | **Interactive BI Studio & Pseudonymous AI Copilot** | PowerBI / Tableau Exports / Duetto Analytics | GM, Finance Dir, Revenue Dir | Web Full-Canvas | Drag-and-drop pivot tables, cohort retention charts, department margin waterfalls, and natural-language query bar. |
| **`EXEC-03`** | **Maker-Checker Governance & Approval Inbox** | SAP *Workflow Inbox* *(Absent in most PMSs)* | GM, CFO, Dept Heads | Web Split-View + Mobile | Queue of pending high-risk actions showing `Before vs. After` field diffs, financial impact preview, and `[Approve with 2FA]` / `[Reject]` controls. |
| **`EXEC-04A`** | **Tenant Seat, Shift-Terminal & Subscription Console** | Opera *OIM User Admin* / Mews *Subscriptions* | IT Admin, GM | Web Full-Canvas | Active Named Seats vs. Shift Terminals, mTLS device enrollment QR generator, staff PIN/NFC badge binding, and module pack toggles. |
| **`EXEC-04B`** | **Composable Sub-Facility Studio** | Opera *Property Config / Trx Codes* (Manual tables) | IT Admin, Ops Dir, CFO | Web Split-Wizard | Visual property tree (`Wings -> Venues -> Outlets`) and 6-step capability configuration wizard (`USALI/GL mapping, resources, POS, turnstiles, tasks`). |
| **`EXEC-04C`** | **Versioned Parameter & Legal Rule Registry** | ElektraWeb *Sistem Parametreleri* | CFO, Legal Counsel, IT Admin | Web Data Grid | Effective-dated statutory tax rules, child age bracket tables, HOA penalty rates, and parameter snapshot version history. |
| **`EXEC-05`** | **Immutable Audit Trail & Break-Glass Forensic Explorer** | Opera *User Activity Log* / ElektraWeb *Log Kayıtları* | Internal Auditor, IT Admin, Compliance | Web Data Grid + Inspector | Filterable log of every create/update/void/break-glass action across all modules with cryptographic hash-chain verification and JSON payload diffs. |
| **`EXEC-06`** | **Integration Hub & Local Hardware Bridge Monitor (`Panoptes Bridge`)** | Opera *OXI / OWS Monitor* / Mews *Marketplace* | IT Admin | Web Full-Canvas | Live health, webhook queues, and latency monitoring for OTAs, Special Integrators (`e-Fatura`), `KBS`, SALTO locks, `GMP3 EFT-POS` terminals, and Edge node sync. |

---

### Department 02: Revenue Management (`RMS`), Pricing & Distribution Strategy
*Scope: Core PMS + Intelligence (`PACK-PMS-CORE` / `PACK-AI-EDGE`) — Inventory topology, Lock-Off suites, rate plans, package wrappers, child age pricing, and dynamic yield optimization.*

#### 2.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Director of Revenue Management** | Sets pricing strategy, BAR levels, seasonal rate structures, overbooking buffers, and group displacement hurdles. | `Named Desk Seat` |
| **Revenue Analyst** | Monitors daily pickup pace, competitor rate shopping, OTA parity, and stay-pattern restrictions (`CTA, CTD, MinLOS`). | `Named Desk Seat` |
| **Distribution & E-Commerce Manager** | Manages rate/package mappings across direct web, call center, and OTA/B2B channels; builds seasonal packages. | `Named Desk Seat` |

#### 2.2 Operational Tools & Utilities
* **Lock-Off Directed Acyclic Graph (`DAG`) Composer:** Links physical leaf rooms (`2+1` + `1+0`) into composite virtual parent suites (`3+1`) with automatic mutual-exclusion inventory blocking.
* **Contiguous Completed-Month Child-Age Pricing Engine:** Defines gap-free child pricing brackets from `0` to `215 completed months` (`0–17.99 years`) for `1st Child, 2nd Child, 3rd+ Child` across solo-parent and two-parent combinations.
* **Cross-Facility Package Wrapper & USALI Allowance Splitter:** Breaks bundled rates (`Half-Board, All-Inclusive, Thermal Cure, Ski Bundle`) into departmental revenue allowances (`Rooms, F&B, Spa`) at their exact VAT rates (`10% vs. 20%`) with daily or stay-level breakage rules.
* **Total-Profit (`TRevPAR / GOPPAR`) Bid-Price Solver:** Calculates nightly hurdle prices factoring in both room margin and expected ancillary spend (`Spa, F&B, Activities`).

#### 2.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-01-CFG`** | **Physical Unit & Lock-Off Topology Builder** | Opera *Room / Component Room Setup* | Revenue Dir, IT Admin, FOM | Web Visual Graph | Building/Floor/Unit tree, drag-and-drop Lock-Off Parent-Child composer, bed configuration, housekeeping effort credits, and fixture template binding. |
| **`PMS-12`** | **Revenue Management (`RMS`) Rate, Hurdle & Stay-Pattern Matrix** | IDeaS *G3 Calendar* / Duetto *GameChanger* / Mews *Rate Grid* | Revenue Dir, Revenue Analyst | Web Full-Canvas Matrix | 365-day multi-row grid showing physical vs. Lock-Off availability, OTB pickup, competitor rate range, inline editable BAR rates, bid-price hurdles, and `CTA/CTD/MinLOS/FPLOS` toggles. |
| **`PMS-12-PKG`** | **Cross-Facility Package Wrapper & Allowance Studio** | Opera *Package Codes & Transaction Wrappers* | Revenue Dir, Distribution Mgr, CFO | Web Full-Canvas | Builds bundled packages (`BB, HB, AI, Thermal Cure`), sets departmental allowance splits (`GL 380.09`), VAT rates, rollover/breakage rules, and previews exact net margin. |
| **`PMS-12-AGE`** | **Child-Age Bracket & Family Supplement Matrix Builder** | ElektraWeb *Çocuk Yaş İndirim Tablosu* | Revenue Dir, Distribution Mgr | Web Visual Timeline | Visual contiguous timeline (`0..215 completed months`) preventing age gaps or overlaps; configures free child quotas and extra-bed multipliers. |
| **`PMS-11`** | **2-Way OTA Channel Manager, Rate Parity & Conflict Queue** | SiteMinder / HotelRunner / Opera *Channel Mgmt* | Distribution Mgr, Revenue Analyst | Web Full-Canvas | Real-time ARI push status (`Booking.com, Expedia, ETS, Jolly, Airbnb, HalalBooking`), parity checker, Virtual Credit Card (`VCC`) rules, and **External Overbooking Resolution Queue**. |

---

### Department 03: Central Reservations (`CRS`), Call Center (`CRO`) & Individual Sales
*Scope: Core PMS (`PACK-PMS-CORE`) — Inbound/outbound voice, WhatsApp, email, and web inquiries, multi-option quotes, 3DS payment links, and reservation modifications.*

#### 3.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Reservations & Call Center (`CRO`) Manager** | Manages call center conversion rates, agent commission schemes, abandoned-call recovery, and option hold rules. | `Named Desk Seat` |
| **Call Center (`CRO`) Team Leader** | Monitors live call queues, whispers/coaches agents, and approves special repeat-guest discounts. | `Named Desk Seat` |
| **Call Center Reservations Sales Agent** | Handles inbound calls/WhatsApp chats, builds 3-tier family quotes, sends `3DS Pay-by-Link`, and confirms bookings. | `Named Desk Seat` |
| **Reservations Back-Office & Modification Specialist** | Audits special requests, processes date changes/cancellations, verifies bank wire deposits, and manages waitlists. | `Named Desk Seat` |

#### 3.2 Operational Tools & Utilities
* **SIP / WebRTC CTI Screen-Pop Bar:** Matches caller ID against the Guest/Owner Golden Profile in `<200ms`, displaying past stays, saved children's birthdates, and marketing consent status before the agent says hello.
* **3-Tier WhatsApp & Email Interactive Quote Generator:** Sends a single interactive carousel (`Good / Better / Best` room + package options) where the guest taps their choice on their phone.
* **PCI-Compliant `3D Secure Pay-by-Link` & Voice IVR Payment Tool:** Generates bank 3DS payment links (with multi-bank credit card installment tables) and shows live telemetry (`Link Opened -> Card Entered -> 3DS OTP Sent -> Captured`) on the agent's screen.
* **Waitlist & Option Hold Auto-Sweeper:** Places time-boxed tentative inventory holds (`e.g., 4 hours or 24 hours`) and automatically offers released rooms to waitlisted guests.

#### 3.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-02`** | **Unified Fast-Quote & Availability Search Engine** | Opera *Look to Book Sales Screen* / ElektraWeb *Hızlı Rezervasyon* | CRO Agent, Receptionist | Web 3-Column Full-Canvas | Flexible date matrix (`±3 days`), family child-birthdate input, live Lock-Off & category comparison, itemized tax/package breakdown, and 1-click booking conversion. |
| **`PMS-15`** | **Call Center (`CRO`) Omnichannel Sales & Payment Telemetry Workbench** | Amadeus *iHotelier Call Center* / Revinate *Reservation Sales* | CRO Agent, CRO Team Lead | Web Full-Canvas | Integrated SIP softphone bar, 3-Tier WhatsApp quote builder, live `3DS Pay-by-Link` progress tracker, abandoned-quote callback queue, and personal commission ticker. |
| **`PMS-02-RES`** | **Reservation Master Workspace (Individual, Sharer & Routing Editor)** | Opera *Reservation Screen* / Mews *Reservation Module* | CRO Agent, Res Specialist, Receptionist | Web Slide-Over / Full-Canvas | Edits stay dates, staggered companion sub-stays (`Sharers`), rate/package codes, automated **Folio Routing Instructions**, payment guarantees, traces, and cancellation penalties. |
| **`PMS-02-WL`** | **Waitlist, Option-Hold & Abandoned-Quote Recovery Queue** | Opera *Waitlist Screen* | Res Specialist, CRO Agent | Web Data Grid | Prioritized list of waitlisted guests and expiring option holds with 1-click `[Match Available Inventory & Send Instant Payment Link]`. |

---

### Department 04: Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets
*Scope: Core PMS (`PACK-PMS-CORE`) — Tour operator allotment contracts, Early Booking (`EB`) advances, corporate accounts, group rooming lists, conference space scheduling, and regulated congresses.*

#### 4.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Director of Sales & Marketing (`DOSM`)** | Negotiates annual B2B tour operator contracts, corporate RFP rates, and MICE revenue targets. | `Named Desk Seat` |
| **B2B Tour Operator & Wholesale Manager** | Manages agency allotments, release periods, Early Booking (`EB1/EB2/EB3`) advance cash burn-downs, and stop-sales. | `Named Desk Seat` |
| **Corporate & Government Accounts Manager** | Manages negotiated company rates (`LRA / NLRA`), credit limits, and monthly corporate production tracking. | `Named Desk Seat` |
| **MICE, Congress & Groups Sales Manager** | Quotes residential conferences, medical congresses (`TİTCK / EFPIA`), weddings, and group blocks. | `Named Desk Seat` |
| **Conference & Banquet Event Coordinator** | Drafts Banquet Event Orders (`BEO`), coordinates meeting room setups, AV equipment, and coffee-break timings. | `Named Desk / Tablet Seat` |

#### 4.2 Operational Tools & Utilities
* **Tour Operator Contract & `EB` Advance Burn-Down Engine:** Tracks multi-million EUR/TRY pre-season cash advances (`GL 380.02`) against per-stay deduction ratios and blocks unauthorized post-cutoff name swaps (`Anti-Name-Swap Guard`).
* **Smart Group Rooming List Importer & Regulated Congress (`TİTCK`) Splitter:** Imports messy PCO/agency Excel spreadsheets, auto-assigns rooms, creates a **Virtual `PM` Group Master Folio**, and splits companion rate differences ($\text{Rate}_{\text{DBL}} - \text{Rate}_{\text{SGL}}$) onto personal folios so pharma sponsor invoices remain 100% compliant.
* **Combinable Function Space Diary & Live Redline `BEO` Publisher:** Schedules divisible ballrooms (`Grand Ballroom = Hall A + B + C`) with setup/teardown buffers and pushes live redline cover/menu updates to Kitchen KDS and Banquet tablets.

#### 4.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-14`** | **B2B Tour Operator Contract, Allotment & `EB` Burn-Down Studio** | ElektraWeb *Acenta Kontrat & EB* / Opera *Block & Contract* | DOSM, B2B Manager, Revenue Dir | Web Full-Canvas | Seasonal rate tables, allotment/release calendars, `EB1/EB2/EB3` advance cash ledger (`GL 380.02`), child/free-night (`7=6`) rules, and Anti-Name-Swap cutoff guard. |
| **`PMS-08`** | **Group Block, Rooming List & Regulated Congress (`TİTCK`) Workbench** | Opera *Group Rooming List* / ElektraWeb *Grup Rezervasyon* | Group Sales Mgr, Front Office Mgr | Web Spreadsheet Canvas | Bulk Excel import, auto room assignment, bulk wristband/key pre-encoding, Virtual `PM` Master Folio routing rules, and `TİTCK` single-vs-double sponsor splitter. |
| **`PMS-13`** | **MICE Function Space Diary & Live Redline `BEO` Studio** | Opera *Sales & Catering (S&C) Function Diary* / Delphi | Event Coordinator, MICE Mgr, Banquet Captain | Web Gantt + Tablet View | Combinable ballroom Gantt timeline, AV/seating layout selector, coffee-break/gala menu builder, and live Redline `BEO` broadcast to Kitchen & Stewarding. |
| **`PMS-14-CORP`** | **Corporate Accounts, Production & RFP Rate Tracker** | Opera *Company Profile & Negotiated Rates* | Corporate Sales Mgr, DOSM | Web Data Grid + Drawer | Corporate hierarchy (`Parent -> Subsidiary VKNs`), negotiated rate codes, room-night production vs. contract commitment, and City Ledger (`AR`) credit status. |

---

### Department 05: Front Office, Reception, Cashiering & Night Audit
*Scope: Core PMS (`PACK-PMS-CORE`) — Room assignment, express check-in, Police/Jandarma `KBS` reporting, wristband/keycard encoding, room moves, 4-window folio billing, fiscal EFT-POS settlement, and night audit.*

#### 5.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Front Office Manager (`FOM`)** | Oversees reception, mass check-in/out turnover waves, room upgrades/moves, and guest billing escalations. | `Named Desk / Tablet Seat` |
| **Assistant FOM / Duty Manager (`Nöbetçi Müdür`)** | Handles on-the-spot VIP greetings, Sleep/Skip occupancy discrepancies, and supervisor PIN overrides. | `Named Desk / Mobile Seat` |
| **Front Desk Shift Leader** | Balances lobby queue load, audits shift checklists, and approves minor late-checkout extensions. | `Shared Shift Terminal` |
| **Receptionist / Front Desk Agent** | Performs check-ins, scans IDs/Passports, transmits `KBS`, encodes wristbands/keycards, and executes room moves. | `Shared Shift Terminal` |
| **Front Office Cashier** | Manages the 4-Window Folio, processes split tenders (`GMP3 EFT-POS`, FX cash, VCC), and issues `e-Fatura / e-Arşiv`. | `Shared Shift Terminal` |
| **Night Auditor** | Resolves end-of-day exceptions (`no-shows, unsettled departures, rate variances`), runs business-date rollover, and verifies the Three-Ledger Trial Balance. | `Shared Shift Terminal` |

#### 5.2 Operational Tools & Utilities
* **Interactive Hybrid & Lock-Off Tape Chart:** Real-time drag-and-drop room rack displaying composite Lock-Off parents and children together, live Housekeeping states, and Sleep/Skip alerts.
* **Optical/NFC Passport & ID Scanner Bridge (`Desko / Regula`) + Instant `KBS` Transmitter:** Reads MRZ and NFC chips in `<1.5s`, validates TCKN checksums, cross-checks child completed-month ages against the booking, and sends instant arrival/departure notices to Police (`EGM`) or Gendarmerie (`Jandarma`) `KBS`.
* **4-Scope Wristband & Keycard Encoder (`SALTO / Assa Abloy`):** Encodes MIFARE DESFire EV3 wristbands/cards and Mobile Keys with 4 independent server-evaluated scopes: (1) Door/Turnstile Access, (2) POS Charging Limit, (3) Kids Club Guardian Custody, and (4) Wellness/Pool Tier.
* **Guided Mid-Stay Room Move & Upsell Engine:** Handles physical room changes, distinguishes Paid Upsells (with agent commission) from Operational Upgrades, updates HK status on the vacated room, triggers Bell Desk luggage moves, and splits utility sub-meter readings.
* **4-Window Split Folio & Automated Tax/Routing Firewall:** Separates Voucher/VCC (`Window 1`), Personal Extras (`Window 2`), Tax-Exempt Clinical (`Window 3`), and Sponsor/HOA Sub-Meters (`Window 4`) with automated routing rules, advance deposit deduction (`GL 380.01`), prior `GMP3 ØKC` fiscal receipt deduction (*mahsup*), and statutory `Gider Pusulası` / `e-İade` refund workflows.
* **Zero-Downtime Online Night Audit Engine:** Runs end-of-day accruals, package allowance drawdowns/breakage, and business-date rollover without locking 24/7 bars or reception terminals.

#### 5.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-01`** | **Interactive Hybrid & Lock-Off Tape Chart (`Room Rack`)** | Opera *Room Plan* / Mews *Timeline* / ElektraWeb *Oda Rack* | Receptionist, FOM, Duty Mgr | Web Full-Canvas (`F3`) | Hierarchical Block/Floor/Lock-Off timeline, drag-and-drop room assignment, live HK status badges, Sleep/Skip discrepancy banner, and 4-step Mid-Stay Room Move drawer. |
| **`PMS-03`** | **Express Family & Staggered-Sharer Check-In Console** | Opera *Arrivals & Check-In* / ElektraWeb *Check-In Ekranı* | Receptionist, Shift Leader | Web Slide-Over / Split-View (`F4`) | Single-grid family & sharer list, batch `Desko` ID/Passport scan, child age-bracket discrepancy guard, instant per-person `KBS` transmission, and staggered companion checkout. |
| **`PMS-04`** | **Multi-Scope Wristband, Keycard & Mobile Key Encoder** | SALTO *ProAccess Space* / Opera *Cut Keys Popup* | Receptionist, Kiosk | Web Drawer + Hardware HUD (`F5`) | Configures per-person Door Access, POS Spending Cap (`Pre-Auth linked, Daily Cap, or Cash-Only`), Kids Club Guardian links, and lost-band instant replacement. |
| **`PMS-05`** | **4-Window Split Folio & Automated Routing Canvas** | Opera *Billing (8-Window Folio)* / ElektraWeb *Folyo Ekranı* | Cashier, Receptionist, Duty Mgr | Web Full-Canvas (`F6`) | 4 side-by-side `400px+` folio windows, drag-and-drop line splitting, automated routing rule editor, live Pre-Auth utilization bar (`85% auto top-up`), and UBL-TR XML preview. |
| **`PMS-06`** | **Fiscal Cashiering, Split-Tender, Advance Mahsup & FX Drawer** | Opera *Cashier Payment* / ElektraWeb *Tahsilat & E-Fatura* | Cashier, Receptionist | Web Workspace + Hardware HUD (`F7`) | Multi-tender payment (`GMP3 EFT-POS` LAN handshake, FX Cash at TCMB rate, OTA VCC, City Ledger AR), Advance Deposit (`GL 380.01`) & prior `ØKC` receipt deduction, and `e-Fatura / e-Arşiv` or `Gider Pusulası` issuance. |
| **`PMS-07`** | **Mass Turnover Wave Controller (Friday/Sunday Peak Coordinator)** | *No direct competitor equivalent (Manual walkie-talkie)* | FOM, Executive Housekeeper, Bell Captain | Web Full-Canvas | Coordinates Due-Out Checkouts $\rightarrow$ ANPR/Lobby Auto-Prioritized Housekeeping Queue $\rightarrow$ Held-Key Waiting Arrivals (auto-activating keys + sending WhatsApp the second the room is inspected). |
| **`PMS-10`** | **Zero-Downtime Online Night Audit & Exception Workbench** | Opera *End of Day Sequence* / ElektraWeb *Gün Sonu* | Night Auditor, Duty Mgr, Income Auditor | Web Full-Canvas | 8-step readiness checklist, inline No-Show/Extension/Rate-Variance resolution, 24/7 outlet cutoff partitioning, Package Allowance & Breakage sweep, and Three-Ledger Trial Balance proof. |

---

### Department 06: Concierge, Guest Relations (`CRM`), Bell Desk, Valet & Transport
*Scope: Core PMS (`PACK-PMS-CORE`) — Guest profile management, omnichannel messaging, in-stay service recovery, reputation management, luggage custody, valet parking, and gate ANPR.*

#### 6.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Guest Relations Manager (`GRM`)** | Manages VIP arrivals, repeat-guest recognition, allergy/medical alerts, and service-recovery escalations. | `Named Desk / Tablet Seat` |
| **Guest Relations Officer / Lobby Host** | Greets arriving families, conducts 30-minute post-check-in comfort checks, and resolves guest requests. | `Shared Tablet / Mobile Seat` |
| **Concierge / Guest Services Agent** | Books restaurants, spa slots, transfers, and local excursions; manages lost & found items. | `Shared Shift Terminal` |
| **PBX / Guest Contact Operator (`Santral`)** | Answers internal/external calls and WhatsApp/App messages, dispatching tasks to HK, Bell Desk, or Engineering. | `Shared Shift Terminal` |
| **Bell Captain / Head Bellman** | Coordinates curb luggage tagging, held-room baggage storage, room deliveries, and departure luggage sweeps. | `Shared Terminal / Mobile PWA` |
| **Bellboy / Luggage Porter** | Scans luggage tags, delivers bags to inspected rooms, and handles room-move luggage transfers. | `Mobile Field Device` |
| **Valet Parking Attendant** | Logs vehicle arrival photos, parks cars, records Key Safe hook numbers, and retrieves summoned vehicles. | `Mobile Field Device` |
| **Main Gate Security & ANPR Officer** | Verifies arriving vehicles/visitors at the property perimeter gate and monitors license-plate recognition alerts. | `Shared Gate Terminal / Tablet` |

#### 6.2 Operational Tools & Utilities
* **Guest & Owner 360° Golden Profile & MDM Deduplication Engine:** Consolidates stay history, family graph, verified identity vault pointers, severe allergies, preferences, and marketing consents with fuzzy duplicate merge.
* **Omnichannel Guest Messaging & 15-Minute Service-Recovery SLA Engine:** Unifies WhatsApp Business API, In-App chat, and room QR requests into one SLA-timed ticket stream.
* **Compliant In-Stay Pulse & Post-Stay Review Solicitation Tool:** Triggers internal service recovery for in-stay issues while sending neutral, un-gated post-stay review links to 100% of checked-out guests.
* **Barcode/NFC Luggage Custody & Auto-Dispatch Tracker:** Links curb-tagged bags to waiting reservations and automatically dispatches the bellman the instant Housekeeping marks the room `VACANT_INSPECTED`.
* **Valet Key-Safe, Vehicle Walk-Around Photo & ANPR Gate Bridge:** Connects perimeter ANPR cameras and Guest App `"Summon My Car"` requests directly to the Bell/Valet team.

#### 6.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`PMS-09`** | **Guest & Owner 360° Golden Profile & MDM Merge Workbench** | Opera *Profile Screen* / Salesforce *Hospitality CRM* | GRM, CRO Agent, FOM, Sales | Web Full-Canvas (`F8`) | Golden profile card, lifetime spend/stays, household & guardian graph, synced allergy/medical flags, KVKK/İYS consent toggles, and side-by-side duplicate profile merge tool. |
| **`GX-01`** | **Unified Concierge, PBX & Omnichannel Guest Request Inbox** | Kipsu / Revinate *Ivy* / Alice *Guest Messaging* | GR Officer, Concierge, PBX Operator | Web + Tablet Split-View | Live WhatsApp/App chat inbox, 15m SLA countdown timers, 1-click task dispatch (`HK, CMMS, Bell Desk, Room Service`), and Lost & Found custody registry. |
| **`GX-10`** | **In-Stay Comfort Pulse, Service Recovery & Reputation Hub** | TrustYou / ReviewPro / Medallia | GRM, GM, Quality Mgr | Web Full-Canvas | 30m post-check-in comfort check monitor, active service-recovery ticket board, neutral post-stay review invitation tracker, and aggregated Google/TripAdvisor/OTA sentiment analysis. |
| **`OPS-03`** | **Bell Desk, Valet Parking, ANPR Gate & Luggage Custody Console** | HotSOS *Bell Desk* / ServiceOptimizer *(Rare in PMS)* | Bell Captain, Bellman, Valet, Gate Security | Web + Mobile PWA | Live Gate ANPR arrival feed, 4-stage luggage tag tracker (`Curb Holding -> Auto-Dispatch on Room Ready -> In Transit -> Delivered`), vehicle damage photo log, Key Safe hook matrix, and Valet Car Summon queue. |

---

### Department 07: Housekeeping (`HK`), Room Inventory (*Demirbaş*), Public Areas & Industrial Laundry
*Scope: Core PMS (`PACK-PMS-CORE`) — Room cleaning, effort-credit shift balancing, residence fixture/inventory checks (*Demirbaş*), minibar replenishment, public area sanitation, and laundry/linen tracking.*

#### 7.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Executive Housekeeper (`HK Müdürü`)** | Plans daily staffing, balances attendant effort-credit loads, manages linen par levels, and coordinates mass turnovers. | `Named Desk / Tablet Seat` |
| **Floor Supervisor (`Kat Şefi`)** | Inspects cleaned rooms (`VACANT_CLEAN -> VACANT_INSPECTED`), verifies VIP/allergy setups, and resolves Sleep/Skip discrepancies. | `Mobile Tablet Device` |
| **Room Attendant (`Kat Görevlisi / Maid`)** | Cleans stayover and departure units, executes special kit setups (`baby crib, hypoallergenic`), and logs room status. | `Mobile Field Device` |
| **Minibar & *Demirbaş* Runner** | Restocks minibars, audits residence kitchen/fixture inventories (*Daire Demirbaş*) on checkout, and delivers extra beds/cribs. | `Mobile Field Device` |
| **Public Area & Thermal Zone Attendant** | Cleans lobbies, restrooms, corridors, and spa common areas on recurring QR/NFC checkpoint schedules. | `Mobile Field Device` |
| **Laundry Manager &RFID/Linen Operator** | Tracks soiled-to-clean linen batches, wash cycles, block par distribution, staff uniforms, and damaged/discarded stock. | `Shared Terminal / Tablet` |

#### 7.2 Operational Tools & Utilities
* **Effort-Credit Auto-Balancing Dispatch Engine:** Assigns dirty units across attendants based on unit size/complexity (`Studio = 1.0 credit` vs. `3+1 Villa = 4.0 credits`), departure vs. stayover status, and floor proximity—dynamically re-sorting queues when an incoming guest is seen at the gate (`OPS-03`) or lobby (`PMS-03`).
* **Configurable Residence Fixture (*Demirbaş*) Audit & Contingent Hold Tool:** Allows attendants to verify room/residence inventory (`appliances, smallwares, bathrobes`) on checkout; any missing/broken item is photographed and attached as a **24-Hour Contingent Pre-Auth Hold Notice** without delaying the guest's express checkout.
* **Sleep / Skip Occupancy Discrepancy Handshake:** Flags any mismatch between physical room occupancy observed by Housekeeping and Front Office system status.
* **UHF-RFID & Batch Laundry Par-Level Tracker:** Counts soiled linen carts entering laundry and clean carts dispatched per building block, tracking wash-cycle lifespan and loss ratios.

#### 7.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`OPS-01`** | **Housekeeping Supervisor Dispatch & Effort-Credit Gantt** | Opera *Housekeeping Management* / Optii *Keeper* / Flexkeeping | Executive Housekeeper, Floor Supervisor | Web / Tablet Full-Canvas | Live departure/dirty/clean/inspected counters, attendant effort-credit load bars, 1-click `[Auto-Balance Shift Credits]`, Gate ANPR priority bump, and Sleep/Skip discrepancy resolution bar. |
| **`OPS-02`** | **Maid & Runner Mobile Room Execution App** | Mews *Housekeeping App* / ElektraWeb *Mobil HK* | Room Attendant, Minibar/Demirbaş Runner, Floor Supervisor | Mobile Touch PWA | Prioritized room queue, 4-tab execution card (`1. Cleaning & Allergy/Baby Kit QR Scan`, `2. 1-Tap Minibar Posting`, `3. Configurable Unit Demirbaş Checklist + Photo`, `4. 1-Tap CMMS Fault Report`). |
| **`OPS-04`** | **Industrial Laundry, Uniform & UHF-RFID Linen Tracker** | Infor *Laundry* / Standalone RFID portals | Laundry Manager, Executive Housekeeper | Web + Tablet Shell | Soiled-to-clean batch pipeline, UHF portal read counters (or scale weights), block-by-block clean linen par status, wash-cycle retirement alerts, and staff uniform issue log. |

---

### Department 08: Technical Services (`CMMS`), Engineering, Utilities & Grounds
*Scope: Core PMS + Edge Telemetry (`PACK-PMS-CORE` / `PACK-AI-EDGE`) — Reactive room/facility repairs, preventive maintenance (`PM`), `OOO/OOS` room holds, spare parts inventory, utility sub-meters, and read-only plant/pool telemetry.*

#### 8.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Chief Engineer / Technical Director (`Teknik Müdür`)** | Oversees property engineering, preventive maintenance schedules, energy/utility budgets, and `OOO` inventory impact. | `Named Desk / Tablet Seat` |
| **Shift Maintenance Supervisor (`Vardiya Şefi`)** | Triages incoming work orders, assigns technicians by trade, and verifies repair completion before releasing `OOO` rooms. | `Shared Terminal / Mobile` |
| **Maintenance Technician (`HVAC, Plumbing, Electrical, Carpentry`)** | Executes room/plant repairs on mobile app, scans asset QR codes, draws spare parts from technical store, and logs root cause. | `Mobile Field Device` |
| **Pool, Plant & Utility Operator** | Monitors boiler/chiller/pool telemetry, logs mandatory manual water checks, and reads M-Bus utility sub-meters. | `Mobile / Tablet Device` |

#### 8.2 Operational Tools & Utilities
* **PMS-Integrated Work-Order & `OOO / OOS` Room Hold Engine:** Links maintenance tickets directly to `PMS-01` (`Out of Order` deducts sellable inventory; `Out of Service` holds room temporarily without deducting OTA availability) and automatically spawns a Housekeeping post-repair cleaning task (`OPS-01`) when closed.
* **Preventive Maintenance (`PM`) & Statutory Inspection Scheduler:** Generates recurring maintenance checklists for rooms, elevators, fire systems, generators, and kitchen equipment.
* **M-Bus Apartment Utility Sub-Meter Reader & Billing Bridge:** Captures check-in and check-out heating (`kWh`), cooling, and water (`m³`) sub-meter readings for timeshare/long-stay units and commercial retail tenants.
* **Read-Only BMS / Plant Telemetry & Advisory Alert Adapter:** Displays live pool, cold-room, and plant sensor feeds and auto-creates maintenance tickets on threshold breaches (while keeping all physical life-safety and dosing cutoffs on independent local hardware PLCs).

#### 8.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`OPS-05`** | **Technical Services (`CMMS`) Work-Order, Asset & `OOO/OOS` Console** | Amadeus *HotSOS* / Alice / MaintainX / ElektraWeb *Teknik Servis* | Chief Engineer, Shift Supervisor, Technician | Web Kanban/Grid + Mobile PWA | Work-order dispatch board (`Reported -> Assigned -> Spare Part Reserved -> In Repair -> Verified`), direct `PMS-01` `OOO/OOS` hold toggle, asset QR history, and spare-part stock drawdown (`WMS-04`). |
| **`OPS-05-PM`** | **Preventive Maintenance (`PM`) Calendar & Read-Only Plant Telemetry** | Fiix / UpKeep / Honeywell *BMS Viewer* | Chief Engineer, Plant Operator | Web Full-Canvas | Annual/quarterly room & plant PM calendar, elevator/boiler statutory inspection tracker, and read-only BMS telemetry status cards (`cold rooms, pools, heating loops`). |
| **`TS-09`** | **Apartment & Retail M-Bus Utility Sub-Meter Billing Console** | Standalone M-Bus meter software + manual Excel | Utility Operator, FO Cashier, HOA Accountant | Web Full-Canvas | Live M-Bus meter tree (`kWh / m³`), automated check-in vs. check-out delta calculation, tariff multiplier editor, and 1-click posting to `Folio Window 4` or Retail Tenant invoice (`FNB-04`). |

---

### Department 09: Food & Beverage (`F&B`) Service, Bars, Banquets, Room Service & Retail Outlets
*Scope: Resort & POS Pack (`PACK-RESORT-OPS`) — Table-service restaurants, buffets, bars, cafes, room service, pool/cabana ordering, minimarkets, and leased commercial shops.*

#### 9.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Food & Beverage Director (`Yiyecek & İçecek Müdürü`)** | Oversees all dining outlets, bar margins, menu engineering, banquet execution, and F&B USALI Schedule 2 P&L. | `Named Desk / Tablet Seat` |
| **Restaurant / Outlet Manager** | Manages floor table turns, VIP seating, allergy protocols, post-fire void approvals, and shift cash/batch drops. | `Shared POS / Tablet` |
| **Restaurant Host / Hostess** | Manages table reservations, walk-in waitlist pacing, guest wristband greeting, and dietary/VIP pre-briefing. | `Shared Host Tablet` |
| **Head Waiter / Captain & Server (`Garson`)** | Takes table/seat orders by course, taps guest wristbands, fires courses to KDS, splits checks, and closes shift drops. | `Shared Touch POS / Handheld` |
| **Sommelier / Wine Steward** | Manages wine cellar bin inventory, iPad wine list recommendations, and by-the-glass Coravin oxidation timers. | `Shared Tablet` |
| **Head Bartender & Bartender (`Barmen`)** | Rings quick bar orders, executes shift-handover Bluetooth bottle weight audits, and tracks draft/pour variance. | `Shared Touch POS / Scale App` |
| **Room Service (`In-Room Dining`) Coordinator & Runner** | Takes phone/app room-service orders, loads NFC/QR tracked trolleys, delivers to rooms, and sweeps corridor trays. | `Shared POS + Runner Mobile` |
| **Minimarket / Deli Cashier** | Scans `EAN-13` retail items and variable-weight deli/butcher scale labels (`Prefix 27/29`), charging rooms or EFT-POS. | `Shared Retail POS Terminal` |
| **Commercial Retail Leasing Coordinator** | Manages on-property third-party boutiques/hairdressers (`Model A Pass-Through, Model B Consignment, Model C Rent`). | `Named Desk Seat` |

#### 9.2 Operational Tools & Utilities
* **PMS-Native Touch POS with Package Allowance & Allergy Shield:** Tapping a guest's wristband or entering their room number immediately displays their **Severe Allergies** (`hard-blocking anaphylactic dishes and triggering a Red Clean-Station KDS ticket`) and draws down their **Daily Package F&B Allowance (`GL 380.09.FNB`)**, charging only upsell overages to `Window 2`.
* **Course Hold/Fire, Table Transfer & Pre-Fire vs. Post-Fire Void Controller:** Supports seat/course ordering, atomic table transfers, `PRE_FIRE_VOID` (`0` stock impact), and Supervisor-PIN `POST_FIRE_VOID_WASTE` (`depleting WMS FEFO recipe lots into GL 689 Kitchen Waste`).
* **Waiter Blind Cash Drop & Tip-Pool Reconciler:** Requires waiters to transfer/close all open tables and enter a blind physical cash count at shift end before reconciling `GMP3` EFT-POS batches and tip pools.
* **Bluetooth Digital Bottle Scale & Bar Pour Auditor:** Weighs open liquor bottles at shift handover (`gross g - tare g -> remaining ml by specific gravity`) and compares actual poured volume against POS sold recipes.

#### 9.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`FNB-01`** | **Multi-Concept Touch Table & Counter POS** | Oracle *Simphony POS* / Protel *POS* / Adisyo | Waiter, Captain, Bartender, Outlet Mgr | Touch POS + Handheld (`<150ms` PIN/NFC switch) | Interactive floorplan map, touch PLU grid (with live WMS portion counts), Course 1/2/3 grouping, PMS Package Allowance drawdown, Anaphylactic Allergy Shield, split check (`by seat/item/1-N`), and `GMP3 ØKC` + `e-Adisyon` settlement. |
| **`FNB-10`** | **Restaurant Host Table Reservation, Pacing & Waitlist Console** | SevenRooms / OpenTable *GuestCenter* | Host / Hostess, Outlet Mgr | Touch Tablet Shell | 15-minute turn-time pacing grid, interactive table assignment, VIP/Allergy pre-arrival banner from `PMS-09`, and SMS/WhatsApp walk-in waitlist notifier. |
| **`FNB-03`** | **Minimarket, Deli & Variable-Weight Scale Retail POS** | NCR / Ingenico Retail POS / Logo Perakende | Minimarket Cashier | Touch POS + Barcode/Scale | High-speed `EAN-13` barcode scanner, `Prefix 27/29` embedded weight/price deli scale parser, wristband room-charge (`Window 2`), and fiscal receipt printer. |
| **`FNB-06`** | **Bar Control, Bluetooth Bottle Scale & Pour Variance Console** | BevSpot / Sculpture Hospitality / Partender | Head Bartender, F&B Cost Controller | Tablet + Bluetooth Scale | Shift-handover bottle weighing workflow, specific-gravity `g -> ml` converter, draft beer flow meter check, and station pour-variance scorecard. |
| **`FNB-07`** | **Waiter / Bartender Shift Close, Tip Pool & Blind Cash Drop Console** | Simphony *Server Banking & Cash Out* | Waiter, Bartender, Outlet Mgr | Touch POS / Kiosk | Open-table transfer gate, **Blind Physical Cash Count** entry (`TRY/EUR/USD`), `GMP3` Z-batch matcher, Front/Back-of-House tip pool splitter, and cash over/short variance voucher. |
| **`FNB-08`** | **Sommelier Wine Cellar, Vintage Bin & Coravin Tracker** | BinWise / Alfred Wine | Sommelier, Outlet Mgr | Tablet Shell | Visual cellar bin map, guest-facing iPad tasting filter, and open-bottle / Coravin by-the-glass oxidation countdown alerts. |
| **`FNB-09`** | **In-Room Dining (`Room Service`) Delivery & Tray-Pickup Tracker** | HotSOS *Room Service Tray Tracker* | Room Service Coordinator, Runner | Web + Runner Mobile | Order prep-to-delivery timer, trolley QR/NFC tracking, guest `"Clear My Tray"` app ping receiver, and 90-minute floor corridor sweep alert. |
| **`FNB-04`** | **Commercial Tenant Leasing (`Model A / B / C`) & Settlement Console** | Mall/Retail ERP modules *(Absent in hotel PMS)* | Commercial Leasing Coord, Finance | Web Full-Canvas | Manages `Model A` (Independent Merchant VKN room-charge agency clearing via `GL 336.01`), `Model B` (Consignment rev-share), and `Model C` (`MAG` vs. `% Turnover Rent` + M-Bus utility billing). |

---

### Department 10: Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding
*Scope: Resort POS + WMS/ERP (`PACK-RESORT-OPS` / `PACK-WMS-ERP`) — Kitchen display routing, recipe standardization, allergen control, buffet replenishment, carcass breakdown, cook-chill production, food safety (`HACCP`), and porcelain/silverware stewarding.*

#### 10.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Executive Chef (`Aşçıbaşı`)** | Designs menus, approves nested Recipe BOMs, monitors food cost %, and oversees kitchen hygiene & menu engineering. | `Named Desk / Tablet Seat` |
| **Executive Sous Chef & Outlet Sous Chef** | Runs the hot pass (`Expo`), manages KDS ticket pacing, approves post-fire remakes, and signs off manual probe overrides. | `Shared Kitchen KDS / Tablet` |
| **Chef de Partie / Station Line Cook (`Kısım Şefi`)** | Prepares dishes at Grill, Fish, Cold Larder, or Pastry stations following backward-scheduled KDS fire cues. | `Shared Kitchen KDS Touch` |
| **Master Butcher (`Kasap Şefi`)** | Receives whole/half carcasses, weighs sub-cuts (`Bonfile, Antrikot, Kıyma`), and tags portioned vacuum packs. | `Shared Scale Terminal` |
| **Commissary / *Cook-Chill* Production Chef** | Produces bulk sauces, soups, and banquet batches; logs blast-chiller curves and `72-hour` witness sample jars. | `Shared Kitchen Tablet` |
| **Dietitian & Food Safety (`HACCP`) Officer** | Audits ingredient allergen flags, verifies clean-station allergy preparation, and checks `72h` witness samples (*Şahit Numune*). | `Named Desk / Tablet Seat` |
| **Chief Steward (`Stewarding Şefi`)** | Manages dishwashing operations, chemical dosing, banquet equipment counts, and porcelain/glassware breakage logs. | `Shared Tablet` |

#### 10.2 Operational Tools & Utilities
* **Backward-Scheduled Multi-Station Kitchen Display System (`KDS`):** Automatically holds fast-cooking dishes (`6m Fish`) in `SCHEDULED_HOLD` while firing slow items (`22m Steak`) on the same table first, signaling `FIRE_NOW` at `T + 16m` so all plates reach the Pass Expo simultaneously.
* **Nested Recipe BOM, Yield & Automatic Allergen Inheritance Engine:** Builds multi-tier recipes (`Ingredient -> Sub-Recipe -> Plated Dish`), computes live FEFO food cost, plots **Kasavana & Smith Menu Engineering (`Stars, Plowhorses, Puzzles, Dogs`)**, and automatically propagates allergen locks to `FNB-01`.
* **Relative Market-Value Butchery Carcass Cost Allocator:** Distributes carcass invoice cost across weighed prime cuts vs. trim/ground meat based on relative market value with zero rounding drift.
* **Buffet Pan Replenishment & Live Diner Counter:** Connects restaurant entrance wristband taps to kitchen pan replenishment requests to measure exact cost per buffet cover.

#### 10.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`FNB-02`** | **Backward-Scheduled Multi-Station Kitchen Display (`KDS`) & Pass Expo** | Oracle *Simphony KDS* / Toast *KDS* | Sous Chef, Line Cook, Expo | Touch / Bump-Bar Wall Screen | Station prep cards (`Grill, Fish, Cold, Pastry, Expo`), backward-scheduled hold/fire timers, course grouping, recipe photo pop-up, and flashing red **`ALLERGY CLEAN-STATION`** protocol tickets. |
| **`FNB-05`** | **Buffet Replenishment, Pan Counter & Live Diner Flow Monitor** | *No direct competitor equivalent (Manual runners)* | Buffet Chef, Buffet Runner | Kitchen / Buffet Tablet | Live restaurant headcount (`from entrance wristband taps`), 30m arrival wave forecast, 1-tap `GN 1/1` pan refill requests, and per-cover buffet food cost tracker. |
| **`WMS-05`** | **Nested Recipe BOM, Allergen Rollup & Menu Engineering Studio** | Oracle *Materials Control Recipe* / Fourth / Apicbase | Executive Chef, Cost Controller, Dietitian | Web Full-Canvas | Multi-level recipe tree, prep/cooking loss % calculator, automatic 14-allergen inheritance, live FEFO margin %, and Kasavana & Smith profitability matrix. |
| **`WMS-06`** | **Butchery Carcass Yield & Market-Value Cost Allocation Console** | Custom ERP spreadsheets *(Manual in MC/Elektra)* | Master Butcher, Cost Controller | Touch Terminal + RS-232 Scale | Carcass lot selector, live scale capture for each sub-cut, relative market-value unit cost allocator (`0.00` penny conservation), and portion barcode label printer. |
| **`WMS-07`** | **Commissary *Cook-Chill* Batch & `72h` Witness Sample (`HACCP`) Tracker** | Testo *Saveris Food* / Meiko HACCP | Commissary Chef, Food Safety Officer | Kitchen Tablet | Blast-chiller time/temperature curve logger (`+65°C -> +3°C`, with Sous Chef manual probe override), batch shelf-life labeler, and mandatory `72h` *Şahit Numune* QR jar registry. |

---

### Department 11: Wellness, Thermal Spa, Hammam & Private Family Bath Suites *(Add-On Sub-Facility)*
*Scope: Composable Wellness Pack (`PACK-RESORT-OPS`) — Day spa treatments, Couples/4-Hand rituals, Turkish Hammam, Private Family Thermal Suites (*Aile Banyoları*), locker/towel RFID, and gender-segregated/mixed zone scheduling.*

#### 11.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Spa & Wellness Director** | Manages spa revenue, treatment menus, therapist fatigue caps, commission tiers, and private suite occupancy. | `Named Desk / Tablet Seat` |
| **Spa Receptionist & Booking Coordinator** | Books 4D appointments (`Cabin × Therapist(s) × Equipment`), checks in resident and walk-in Day-Pass guests, and assigns lockers. | `Shared Shift Terminal` |
| **Spa Retail & Home-Care Consultant** | Recommends post-treatment skincare/aromatherapy products and closes retail sales at the spa desk. | `Shared Terminal / Tablet` |
| **Massage / Aesthetics Therapist & Hammam Attendant (*Tellak / Natır*)** | Views personal daily schedule, checks guest health/pressure preferences, executes sessions, and logs retail recommendations. | `Shared Staff Tablet` |
| **Private Family Bath Suite (*Aile Banyosu*) Attendant** | Sanitizes private thermal suites between families and triggers tub drain/clean/refill turnaround cycles. | `Waterproof Mobile Tablet` |
| **Locker Room, Towel & Bathrobe Desk Attendant** | Issues/receives RFID towels and bathrobes, monitors locker availability, and executes gender-transition hall sweeps. | `Shared Kiosk / Tablet` |
| **Thermal & Pool Lifeguard** | Logs shift safety checks, monitors bather loads, and records manual water photometer cross-checks. | `Shared Poolside Tablet` |

#### 11.2 Operational Tools & Utilities
* **4D Multi-Resource Appointment Solver (`Cabin × 1..N Therapists × Mobile Equipment × Clean Buffer`):** Simultaneously locks the treatment cabin, one or multiple qualified/gender-matched therapists (for **Couples Massages** and 4-Hand rituals), shared mobile equipment, and post-session sanitization buffer—supporting both in-house guests (with **Package Spa Allowance `GL 380.09.SPA` drawdown**) and **Non-Resident Walk-In Day-Pass visitors**.
* **Private Family Bath Suite (*Aile Banyosu*) Turnaround Controller:** Tracks suites across `READY -> IN SESSION -> DRAINING -> CLEANING -> REFILLING -> READY` with attendant checklist verification and a **Supervisor Break-Glass Override** if a wall sensor or valve actuator malfunctions.
* **Therapist Skill Matrix & Daily Fatigue-Point Guard:** Prevents burnout and repetitive-strain injuries by capping daily heavy-effort massage points per therapist alongside skill and gender-matching rules.
* **Gender-Schedule Turnstile Policy Switcher:** Manages shared thermal pools/hammams that alternate between `Women-Only`, `Men-Only`, and `Mixed Family` hours, requiring a verified attendant transition sweep before unlocking turnstiles for the next schedule block.

#### 11.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`SPA-01`** | **4D Multi-Venue Spa & Treatment Scheduling Gantt** | Book4Time / TAC *Reservation Assistant* / ElektraWeb *Spa* | Spa Receptionist, Spa Director, Concierge | Web Full-Canvas (`F9`) | Pivotable Gantt (`by Cabin, Therapist, or Equipment`), shaded turnaround buffer tails, live 4D slot highlighter, **Couples / Multi-Therapist booking**, **Walk-In Day-Pass folio creator**, and Package Allowance (`GL 380.09.SPA`) drawdown. |
| **`SPA-05`** | **Private Family Bath Suites (*Aile Banyoları*) Turnaround Board** | *No direct competitor equivalent (Manual timers)* | Spa Receptionist, Suite Attendant, Spa Sup | Web + Waterproof Tablet | Live card grid for 1..50+ private thermal suites with session countdowns, drain/clean/refill state progression, attendant cleaning checklist, and **`[Supervisor Break-Glass Override]`**. |
| **`SPA-06`** | **Spa Retail Upsell, Home-Care & Therapist Commission Console** | Book4Time *POS & Commissions* / Zenoti | Spa Receptionist, Retail Consultant, Spa Dir | Web / Touch POS | Therapist post-session product prescription queue, barcode retail checkout (`depleting Spa WMS Depot`), tiered treatment/Couples split commission calculator, and retail bonus ledger (`feeds HR-07`). |
| **`SPA-07`** | **Smart Locker, Towel & Bathrobe RFID Custody Console** | Gantner *Smart Locker* / Polytex Towel Manager | Locker/Towel Attendant, Guest Self-Kiosk | Touch Desk / Kiosk Shell | Wristband tap locker assignment, UHF-RFID towel/bathrobe issue & return chute counter, and soft 24h Contingent Hold notice for unreturned robes at hotel checkout. |
| **`SPA-08`** | **Pool & Thermal Basin Water Quality (`pH / Cl`) & Lifeguard Log** | Paper pool logs / Standalone SCADA screens | Lifeguard, Pool Tech, Spa Director | Web + Poolside Tablet | Live read-only BMS pool telemetry cards (`Temp, Free Cl, pH, ORP`), statutory 4-hour manual photometer test entry form, and lifeguard rotation/incident log. |
| **`SPA-09`** | **Multi-Day Wellness & Cure Package Progress Tracker** | TAC *Package Series Tracker* | Spa Receptionist, Guest Relations | Web Data Grid | Lists in-house package guests, tracks completed vs. remaining unbooked sessions (`so reception can book remaining slots before departure`), and monitors `GL 380.09.SPA` utilization. |
| **`SPA-10`** | **Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster** | Zenoti / Book4Time *Staff Scheduling* | Spa Director, Head Therapist | Web Full-Canvas | Therapist certification tags, gender-match rules, daily **Fatigue-Point Cap (`e.g., max 6.0 heavy-massage points/shift`)**, and weekly shift/break grid synced with `HR-01`. |
| **`GX-04`** | **Gender-Segregated / Mixed Facility Schedule & Turnstile Controller** | Manual turnstile switches *(Absent in global PMS)* | Spa Director, Locker Sup, Security | Web + Tablet | Weekly timetable (`Women-Only / Transition Sweep / Men-Only / Mixed`), automated turnstile `AccessControlCapability` rule push, and mandatory **`[Transition Sweep Completed]`** sign-off gate. |

---

### Department 12: Medical Spa, Physical Therapy (`FTR`) & Health Tourism Clinic *(Add-On Sub-Facility)*
*Scope: Specialist Clinical Pack (`PACK-CLINIC`) — Physician consultations, `ICD-10` diagnostics, multi-day physical therapy / hydrotherapy cure plans, vital-sign safety flags, and Turkish `KDV Art. 13/l` (`0% VAT`) International Health Tourism compliance.*

#### 12.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Medical Director / Chief Physician (`Başhekim`)** | Oversees clinical protocols, approves `KDV 13/l` medical exemption dossiers, and manages Ministry of Health compliance. | `Named Desk Seat` |
| **Specialist Physician (`FTR` / Internal Medicine / Balneology)** | Examines patients, records `ICD-10` diagnoses, sets thermal contraindication flags, and prescribes multi-day cure plans. | `Named Desk / Tablet Seat` |
| **Triage Nurse & Physiotherapist (`Fizyoterapist`)** | Logs pre/post-session blood pressure & vitals, executes FTR/electrotherapy/mud sessions, and captures patient signatures. | `Shared Clinical Tablet` |
| **International Patient & Health Tourism (`KDV 13/l`) Coordinator** | Verifies foreign passport/non-residency proofs, manages interpreter schedules, and completes the 5-point `0% VAT` audit dossier. | `Named Desk Seat` |

#### 12.2 Operational Tools & Utilities
* **Physician Cure Prescription & Automatic 4D Slot Generator:** Translates a doctor's 7-day or 14-day FTR/balneotherapy prescription (`e.g., 10× Underwater Traction + 10× Mud Wrap + 10× Electrotherapy`) into conflict-free daily appointments on `SPA-01`.
* **Vital-Sign Contraindication & Soft Turnstile Safety Flag:** Allows physicians/nurses to flag patients with uncontrolled hypertension or cardiac risk, automatically advising against or restricting high-temperature (`>40°C`) sauna/thermal turnstile access.
* **5-Point `KDV Art. 13/l (Code 351)` Health Tourism Audit Gate:** Protects the property from tax penalties by enforcing a 5-point documentary checklist (`Foreign Passport + Non-Residency, MoH Health Tourism Certificate, Physician ICD-10 + Qualifying Clinical Code, Licensed Clinic Venue, Separation of Hotel/F&B onto Windows 1–2`) before unlocking `0% VAT` invoicing on `Folio Window 3`.

#### 12.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`SPA-02`** | **Physician Clinical Assessment, `ICD-10` & Multi-Day Cure Planner** | Hospital HIS (*Meddata / Bizmed*) *(Disconnected from hotel PMS)* | Physician, Medical Director | Web / Tablet Full-Canvas | Patient intake history, interactive body chart, `ICD-10` selector, vital-sign contraindication toggle, and 1-click multi-day recurring session generator (`pushed to SPA-01`). |
| **`SPA-03`** | **Physiotherapist & Hydrotherapy Session Execution Tablet** | Standalone clinic EMR tablets | Physiotherapist, Nurse, Hydrotherapy Tech | Touch Tablet Shell | Daily patient queue, pre/post session vital-sign entry (`BP, HR, SpO2`), Range-of-Motion (`ROM`) progress notes, and patient digital signature confirming treatment completion (`routes charge to Window 3`). |
| **`SPA-04`** | **Health Tourism `0% VAT (KDV Art. 13/l Code 351)` Compliance Gate** | Manual accounting folders *(Absent in PMS/HIS)* | Health Tourism Coord, Medical Dir, Accountant | Web Full-Canvas | 5-point statutory evidence checklist, passport/entry-stamp scanner upload, unbundling validator (`ensuring room/F&B stay on Windows 1–2 at standard VAT`), and dual sign-off lock for `Window 3`. |

---

### Department 13: Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment *(Add-On Sub-Facility)*
*Scope: Composable Recreation Pack (`PACK-RECREATION`) — Multi-tier Kids Club custody, zipline/adventure park waivers, ski/bike/watersports equipment rental, VIP cabanas, excursion bus manifests (`U-ETDS`), and resort entertainment.*

#### 13.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Entertainment & Recreation Director (`Animasyon & Rekreasyon Müdürü`)** | Plans weekly entertainment programs, kids club staffing ratios, adventure park safety, and excursion revenue. | `Named Desk / Tablet Seat` |
| **Kids Club Manager & Age-Tier Educator (`Mini Club Eğitmeni`)** | Checks children in/out via dual-guardian wristband tap, monitors severe allergy alerts, and maintains educator-to-child ratios. | `Shared Kids Club Tablet` |
| **Adventure Park / Zipline Safety Master & Activity Instructor** | Verifies participant age/weight limits, captures adult or parent-guardian digital waivers, and checks harness gear. | `Rugged Outdoor Tablet` |
| **Ski, Bike & Equipment Rental Shop Technician** | Weighs/measures guests, calculates `ISO 11088 DIN` ski binding settings, scans serialized gear barcodes, and inspects returns. | `Shared Rental Terminal` |
| **Cabana, Beach & Pool Club Supervisor** | Manages daily VIP cabana/pavilion rentals, sunbed maps, and cabana F&B call-button service. | `Shared Tablet` |
| **Excursion & Tour Desk Coordinator / Bus Driver** | Books off-site tours/shuttles, orders kitchen lunch boxes (*Kumanya*), submits `U-ETDS` manifests, and runs return roll-calls. | `Web Desk + Driver Tablet` |

#### 13.2 Operational Tools & Utilities
* **Dual-Guardian Kids Club Custody & Ratio Guard:** Enforces age-in-months zone brackets (`Toddlers 0–35m, Mini 36–83m, Junior 84–143m, Teens`), displays flashing allergy badges, and **blocks child release unless an authorized guardian's wristband (`configured at PMS-04`) is tapped and photo-verified**.
* **Minor-Safe Digital Liability Waiver Pad:** Automatically checks `fn_age_completed_months(birthdate) < 216` (`18.0 years`); if the participant is a minor, blocks self-signing and requires a linked Parent / Legal Guardian co-signature.
* **Serialized Ski/Bike Rental, `DIN` Calculator & Contingent Return Hold:** Calculates ski binding `DIN` release values, tracks serialized gear maintenance cycles, and converts unreturned gear at checkout into a **24-Hour Contingent Pre-Auth Hold** rather than blocking airport departures.
* **Excursion Bus Seat-Map, `U-ETDS` Highway Manifest & Smart Campus Return Roll-Call:** Submits passenger lists to the Ministry of Transport `U-ETDS` API and automatically clears return-bus roll-call for any guest whose wristband/keycard or Wi-Fi device is already detected back on hotel property.

#### 13.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`GX-02`** | **Multi-Tier Kids Club Custody, Allergy & Educator Ratio Console** | KidCheck *(Standalone church/childcare app)* | Kids Club Mgr, Educator | Tablet + Wristband Reader | Live age-tier headcount vs. staff ratio bar, child photo & severe allergy banner, authorized guardian photo gallery, and mandatory Dual-Guardian Wristband Tap pick-up lock. |
| **`GX-03`** | **Adventure Park, Watersports & Minor-Safe Digital Waiver Console** | Smartwaiver / Roller / FareHarbor | Adventure Safety Master, Instructor | Rugged Tablet Shell | Activity slot capacity grid (`Zipline, ATV, Climbing, Tennis`), participant weight/age check, and digital signature pad with automatic `< 216 months` Parent/Guardian Co-Signature gate. |
| **`GX-05`** | **Daily Entertainment Schedule, Amphitheater & Tournament Console** | Resort paper boards / Standalone digital signage | Entertainment Dir, Animator | Web + Tablet | Daily activity/show publisher (`pushes live to Guest App APP-01 & Smart TVs TV-01`), tournament bracket/scoreboard generator, and costume/prop inventory checklist. |
| **`GX-06`** | **Interactive VIP Cabana, Pavilion & Sunbed Booking Map** | SevenRooms *Cabana* / Poolside paper maps | Cabana Supervisor, Concierge, Guest App | Web / Tablet 2D Map | Interactive SVG map of pool/beach/thermal cabanas, dynamic day-rate pricing, villa-tier complimentary inclusion matcher, and live Cabana F&B waiter call-button feed. |
| **`GX-07`** | **Excursion Bus Seat-Map, *Kumanya* & `U-ETDS` Manifest Console** | Standalone tour agency scripts | Excursion Coord, Shuttle Driver | Web + Driver Tablet | Visual coach seat picker (`19/27/45 seats`), automated kitchen box-lunch (*Kumanya*) order trigger, 1-click Ministry of Transport `U-ETDS` XML/API push, and **Smart Return Roll-Call** (`auto-detects guests already back on property`). |
| **`GX-08`** | **Family Nature Quests & Gamified Resort Badge Studio** | Custom theme-park apps | Entertainment Dir, Kids Club Mgr | Web Admin + Guest App | Configures QR/NFC exploration trail checkpoints across the resort where children collect digital badges and unlock non-cash wristband rewards. |
| **`GX-09`** | **Ski, Bike & Serialized Equipment Rental Sub-Facility Console** | Wintersteiger *Easyrent* / Rentrax | Rental Shop Mgr, Binding Tech | Web + Barcode/Scale Terminal | Wristband scan, height/weight/skier-level `ISO 11088 DIN` calculator, serialized barcode checkout (`Skis, Boots, Poles, Helmet, Bike`), heated locker assignment, and 24h Contingent Return Hold. |

---

### Department 14: Procurement, Central Warehouse (`WMS`), Receiving & Cost Control
*Scope: Enterprise WMS & Cost Control Pack (`PACK-WMS-ERP`) — Departmental requisitions, 3-quote `NPV` vendor bidding, blind receiving dock, 3-way GİB `e-İrsaliye / e-Fatura` matching, multi-depot `FEFO` stock, and monthly `Actual vs. Theoretical (AvT)` variance audits.*

#### 14.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Purchasing Director & Category Buyer (`Satınalma Müdürü / Uzmanı`)** | Runs supplier RFQs, compares 3-quote `NPV` bids across credit terms, and issues approved Purchase Orders (`PO`). | `Named Desk Seat` |
| **Receiving Dock Clerk (`Tesellüm Memuru`)** | Weighs/counts incoming supplier deliveries on the blind dock tablet, checks core cold-chain temperatures, and prints `FEFO` lot barcodes. | `Rugged Dock Tablet + Scale` |
| **Central Warehouse & Cold-Store Keeper (`Ana Depo Sorumlusu`)** | Manages `FEFO` shelf storage, executes inter-depot transfers to kitchens/bars/housekeeping, and tracks expiry alerts. | `Shared Terminal / Handheld Scanner` |
| **F&B & Materials Cost Controller (`Maliyet Kontrol Müdürü`)** | Audits 3-Way Match discrepancies, monitors recipe margins, reviews bar pour/butchery yields, and runs monthly `AvT` stock variance. | `Named Desk Seat` |

#### 14.2 Operational Tools & Utilities
* **3-Quote Net Present Value (`NPV`) Bid Matrix:** Normalizes vendor quotes across different payment terms (`Cash vs. 30/60/90 Days`) using the current `TLREF` interest rate so buyers pick the true lowest-cost bid.
* **Blind Receiving Dock & Cold-Chain Gate:** Hides PO ordered quantities (`ordered_qty`) from the receiving clerk's tablet so every box/carcass must be physically weighed on the RS-232 dock scale and temperature-probed (`Frozen <= -18°C, Chilled <= +4°C`).
* **Automated 3-Way Match (`PO <-> Blind Receiving <-> GİB e-İrsaliye / e-Fatura`):** Matches the approved PO against the blind dock count and the vendor's incoming GİB electronic delivery note/invoice, automatically flagging short-weights or price overcharges for commercial rejection or `e-İade`.
* **Multi-Depot `FEFO` (First-Expired, First-Out) Stock & Monthly `AvT` Engine:** Tracks lot expiration dates across `1..N` depots and compares monthly blind physical counts (`Actual`) against `POS Sold Recipes + Buffet + Banquets + Post-Fire Waste + Staff Meals` (`Theoretical`).

#### 14.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`WMS-01`** | **Department Requisition, 3-Quote `NPV` Bid Matrix & `PO` Studio** | Oracle *Materials Control Purchasing* / BirchStreet / ElektraWeb *Satınalma* | Buyer, Purchasing Dir, Dept Heads | Web Full-Canvas | Requisition consolidation, automated vendor RFQ portal, side-by-side Nominal vs. `TLREF`-discounted `NPV` bid comparison matrix, and approved PO generator. |
| **`WMS-02`** | **Blind Receiving Dock, RS-232 Scale & Cold-Chain Tablet Console** | Materials Control *Receiving* *(Usually shows PO qty!)* | Receiving Dock Clerk | Rugged Tablet + RS-232 Scale | Supplier truck queue, **Blind SKU list (`PO quantities hidden`)**, live digital scale weight capture, mandatory core temperature log, and `FEFO` lot/expiry (`SKT`) barcode printer. |
| **`WMS-03`** | **Automated 3-Way Match (`PO <-> Blind Count <-> GİB e-İrsaliye/e-Fatura`)** | SAP *MIRO* / Logo *Fatura Eşleştirme* | Cost Controller, AP Accountant, Purchasing | Web 3-Column Full-Canvas | Side-by-side comparison of PO Price/Qty, Blind Dock Weight/Qty, and Supplier GİB `e-İrsaliye / e-Fatura` XML; 1-click AP approval (`GL 150/320`) or automated price/weight discrepancy claim (`e-İade / Red`). |
| **`WMS-04`** | **Multi-Depot `FEFO` Stock Ledger & Inter-Depot Transfer Console** | Materials Control *Stores & Transfers* / Logo *Ambar Transfer* | Warehouse Keeper, Cost Controller | Web + Handheld Barcode Scanner | Multi-depot inventory matrix (`Main Store, Cold Rooms, Kitchens, Bars, HK, Spa, Technical`), strict `FEFO` lot picking enforcement, par-level reorder alerts, and inter-depot transfer slips. |
| **`WMS-08`** | **Monthly Actual vs. Theoretical (`AvT`) Cost Variance Workbench** | Materials Control *F&B Cost / AvT* / CrunchTime | Cost Controller, Executive Chef, F&B Dir | Web Full-Canvas | Blind physical stock-take entry sheet, automated Theoretical usage rollup (`POS + Buffet + BEO + Waste + Staff Meals`), unexplained shrinkage ranking by SKU/outlet, and period lock. |
| **`WMS-09`** | **Spoilage, Breakage, Return-to-Vendor (`RTV`) & Staff Meal Console** | Manual write-off forms | Cost Controller, Warehouse Keeper, Chief Steward | Web + Tablet | Expired/damaged lot write-offs (`with photo + approval -> GL 689`), porcelain/glass breakage log, Return-to-Vendor `e-İrsaliye` generator, and Staff Cafeteria (*Personel Yemeği*) cost allocation. |

---

### Department 15: Deeded Timeshare (*Devremülk*), Vacation Club Sales & Condominium / HOA (*Site Yönetimi*) *(Add-On Sub-Facility)*
*Scope: Timeshare & HOA Pack (`PACK-TIMESHARE-HOA`) — Fractional deeded inventory (`1/26`, `1/52`), sales tour rotation, statutory `TKHK Art. 50` 14-day cooling-off compliance, promissory note (*Senet*) vault, annual owner elections, `ClubPoints`, Rental Pool (*Kiralama Havuzu*), title-deed (*Tapu*) transfers, and `634 KMK` HOA *Aidat* & General Assembly voting.*

#### 15.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Timeshare Sales Director & Take-Over (`T.O.`) Manager** | Oversees tour conversion, sales rep rotation, pricing floors, and closing desk approvals. | `Named Desk / Tablet Seat` |
| **Sales Lounge Host & Rotation (*Çark*) Coordinator** | Greets invited tour families, assigns sales reps via fair rotation wheel, and tracks tour duration. | `Shared Reception Tablet` |
| **Timeshare Sales Representative** | Conducts property tours and presents available fractional deeded weeks (`TS-01`) on tablet. | `Mobile Tablet Seat` |
| **Contract, Compliance & *Tapu* Transfer Officer** | Generates statutory contracts, verifies the 14-day cooling-off period, and manages *WebTapu* title-deed transfers & resales. | `Named Desk Seat` |
| **Member Collections & Promissory Note (*Senet*) Vault Officer** | Manages post-cooling-off down payments, barcoded *Senet* physical vault/bank custody, and bank wire suspense matching. | `Named Desk Seat` |
| **Owner Services, Exchange (`ClubPoints`) & Rental Pool Coordinator** | Assists owners with annual usage elections (`Stay, Split-Week, Points, or Rental Pool Consignment`) and estate escrow rules. | `Named Desk Seat` |
| **Condominium / HOA (*Site*) Manager & *Aidat* Accountant** | Prepares annual HOA budgets, bills *KMK Aidat* maintenance fees, tracks simple `5%/month` delay compensation, and runs General Assembly voting. | `Named Desk Seat` |

#### 15.2 Operational Tools & Utilities
* **4D Fractional Deed Inventory Matrix ($\sum \text{Shares} \le 1.000000$):** Tracks every apartment across 52 weekly periods/seasons, preventing fractional over-allocation and syncing owner stays directly with `PMS-01`.
* **Statutory Contract Mode Selector & Strict 14-Day Zero-Collection Gate (`TKHK Art. 50(6)`):** Separates immediate title-deed transfers (*KMK Art. 57–65 Devremülk*) from *TKHK Art. 50* memberships (hard-blocking prohibited pre-paid off-plan sales under `Art. 50(8)`) and **physically blocks collecting down payments or printing *Senet* notes during the 14-day withdrawal (*Cayma*) period (`Day 1..14`)**, unlocking collection strictly on `Day 15`.
* **Promissory Note (*Senet*) Custody Vault & `T-24h` Pre-Protest Recall Alert:** Tracks barcoded notes between the property safe (`IN_SAFE`) and bank collection (`AT_BANK_COLLECTION`); if an owner wires money directly to the property's IBAN, posts to `GL 397 Bank Wire Suspense` and alerts Treasury to recall the physical *Senet* from the bank before notary protest.
* **Owner Annual Election, `ClubPoints` & Rental Pool (*Kiralama Havuzu*) Engine:** Lets owners elect Deeded Stay, Split-Week (`3N + 4N`), `ClubPoints`, or Rental Pool consignment (`automatically releasing the unit to hotel CRS/OTA inventory and computing net payout after 20% GVK Art. 70 Stopaj`), including **Deceased Owner Estate Preservation Escrow (`TMK Art. 640`, `GL 336.09`)**.
* **Statutory `634 KMK` HOA *Aidat* & General Assembly Proxy/Voting Calculator:** Calculates simple `5%/month` *KMK Art. 20* delay compensation and enforces all three *KMK Art. 31* voting caps (`1/3 [33.33%]` direct multi-unit owner cap; `max 2 proxies` for $\le 40$ units; `max 5%` proxy cap for $> 40$ units).

#### 15.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`TS-01`** | **4D Fractional Deed Inventory Matrix (`Unit × Week × Share`)** | Riser / SPI *Timeshare Inventory* | Sales Dir, Contract Officer, Owner Services | Web + Tablet Full-Canvas | Visual `Block -> Unit -> 52 Weeks` matrix, fractional share validator ($\sum \le 1.0$), *Tapu* volume/parcel registry, and live hold status during sales tours. |
| **`TS-02`** | **Sales Tour Reception, Prospect Check-In & Rep Rotation (*Çark*) Lounge** | SPI *Tour Reception* | Sales Host, Sales Director, `T.O.` Mgr | Web + Lounge Tablet | Prospect arrival check-in, automated fair rep rotation wheel (*Çark*), live table timer, and `T.O.` closing manager call button. |
| **`TS-03`** | **Statutory Contract Generator (`KMK Devremülk` vs. `TKHK Club`)** | Custom Word/PDF templates | Contract Officer, Compliance | Web + Signature Tablet | Legal instrument selector, automated Pre-Information Form (*Ön Bilgilendirme*), handwritten acknowledgment capture (with Compliance Officer review fallback), and **14-Day Zero-Payment Lock initialization**. |
| **`TS-04`** | **14-Day Statutory Cooling-Off (*Cayma*) & Cancellation Tracker** | Manual Excel tracking | Compliance Officer, Contract Officer | Web Data Grid | Live 14-day countdown queue (`status = SIGNED_COOLING_OFF_NO_PAYMENT_ALLOWED`), 1-click zero-penalty withdrawal processing, unsolicited wire refund alert, and `Day 15` payment unlock trigger. |
| **`TS-05`** | **Post-Cooling-Off Payment Schedule, *Senet* Vault & Wire Suspense** | Logo *Çek/Senet Bordrosu* / Riser *Loan Servicing* | Collections Officer, Treasury | Web Full-Canvas | Unlocks on `Day 15+`: down-payment collection, barcoded *Senet* printer, `IN_SAFE <-> AT_BANK_COLLECTION` custody tracker, `GL 397` direct wire suspense matcher, and `T-24h` bank recall alert. |
| **`TS-06`** | **Owner Annual Usage Election & Split-Week Desk** | SPI *Owner Reservations* *(Disconnected from hotel PMS)* | Owner Services Agent, Receptionist | Web Full-Canvas (`Synced with PMS-01`) | Annual election selector (`Full Week Stay`, `3N+4N Split-Week`, `Bank to ClubPoints`, `Consign to Rental Pool`), live Lock-Off unit assignment, and deceased-owner estate preservation workflow (`GL 336.09`). |
| **`TS-07`** | **Vacation Club Points (`ClubPoints`) & Season Multiplier Ledger** | RCI / Interval / Hilton Grand Vacations *Club Engine* | Owner Services Agent | Web Full-Canvas | Season/unit point valuation matrix, point banking/borrowing rules, expiration calendar, and cross-season reservation conversion. |
| **`TS-08`** | **`634 KMK` HOA Annual *Aidat* Budget, Billing & Arrears Ledger** | Apsiyon *(Urban HOA — lacks hotel/timeshare fraction logic)* | HOA Manager, HOA Accountant, FO Cashier | Web Full-Canvas | Annual operating budget apportionment by share/land-share (*Arsa Payı*), automated *Aidat* accrual, simple `5%/month` *KMK Art. 20* delay compensation, and Front Desk check-in arrears prompt (`Window 4`). |
| **`TS-10`** | **Owner Rental Pool (*Kiralama Havuzu*) & `20% Stopaj` Settlement** | Manual accounting spreadsheets | Rental Pool Coord, HOA Accountant | Web Full-Canvas | Releases consigned owner weeks into `PMS-11 / CRS`, tracks transient occupancy revenue, deducts OTA commission + HK fee + management share + **`20% GVK Art. 70 Stopaj`**, and generates owner payout/offset vouchers. |
| **`TS-11`** | **Title Deed Transfer (*Tapu Devri*), Secondary Resale & Encumbrance Desk** | Manual legal dossiers | Contract & *Tapu* Specialist, Legal | Web Full-Canvas | 4-gate transfer readiness checklist (`Day 15+ passed, Installments/Mortgage cleared, 0.00 Aidat arrears, No active stay conflict`), *WebTapu* deed registration log, and atomic Seller $\rightarrow$ Buyer share handover. |
| **`TS-12`** | **`634 KMK Art. 31` General Assembly Quorum, Proxy & Voting Calculator** | Paper proxy binders + Excel | HOA Manager, Legal Counsel | Web + Ballot Tablet | Live quorum tracker and automated **3-Rule Statutory Cap Evaluator** (`1/3 [33.33%]` direct multi-unit owner cap; `max 2 proxies` if $\le 40$ units; `max 5%` proxy cap if $> 40$ units). |

---

### Department 16: Finance, Dual-Ledger Accounting (`USALI + Statutory GAAP`), Treasury & Legal
*Scope: Core PMS + Enterprise ERP (`PACK-PMS-CORE` / `PACK-WMS-ERP`) — Simultaneous statutory (`THP 100–799`) and management (`USALI 12th Ed.`) accounting, Special Integrator (`Özel Entegratör`) e-documents, City Ledger (`AR`) `MT940` reconciliation, bank POS *Valör* treasury, fixed assets, CAPEX *Hakediş*, and external audit.*

#### 16.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Chief Financial Officer (`CFO`) & Financial Controller** | Oversees USALI departmental P&Ls, cash flow, rolling budgets, tax compliance, and Maker-Checker approvals. | `Named Desk Seat` |
| **Chief Accountant (`Muhasebe Müdürü`) & GL/Tax Accountant** | Manages the Turkish Uniform Chart of Accounts (`THP 100–799`), month-end `740->741->622` reflections, `e-Defter`, and monthly tax filings (`KDV, Konaklama Vergisi, TGA, Muhtasar`). | `Named Desk Seat` |
| **Income Auditor (`Gelirler Kontrolörü`)** | Audits the morning Night Audit package, verifies `GMP3 ØKC` fiscal Z-reports, checks rebates/voids, and validates `KDV 13/l` exemptions. | `Named Desk Seat` |
| **Accounts Receivable (`AR` / City Ledger) Specialist** | Monitors tour operator and corporate credit limits, matches incoming `MT940` bank wires, and issues *Kur Farkı* (FX Difference) `e-Fatura` invoices. | `Named Desk Seat` |
| **Accounts Payable (`AP`) & CAPEX (*Hakediş*) Accountant** | Processes 3-Way Matched vendor invoices (`WMS-03`), contractor progress certificates (*Hakediş*), and supplier payment runs. | `Named Desk Seat` |
| **Treasury & Cash/Bank Specialist (`Finans / Hazine Uzmanı`)** | Reconciles bank POS *Valör* calendars, defends credit card chargebacks, and manages multi-currency liquidity. | `Named Desk Seat` |
| **External Sworn CPA (`YMM`) / Independent Auditor** | Conducts periodic statutory tax certification (*Tam Tasdik*) and IFRS audit reviews via read-only access. | `Read-Only Auditor Seat` |

#### 16.2 Operational Tools & Utilities
* **Simultaneous Dual-Ledger Posting Engine (`Turkish THP 100–799 <-> USALI 12th Revised Edition`):** Every operational posting writes a single atomic journal entry mapped to both the statutory Turkish account (`100–799`) and the USALI 12th Ed. Schedule/Department (`Schedules 1–14`), eliminating manual month-end Excel mapping.
* **Partitioned Sub-Ledger Buckets (`Guest 108.01 + City 120.01 + Deposit 380.01`):** Prevents database lock contention during peak checkout waves while continuously proving the Three-Ledger Trial Balance.
* **Special Integrator (`Özel Entegratör`) E-Transformation Hub:** Connects via certified adapters (*Sovos/Foriba, Logo, Uyumsoft, QNB eFinans*) for `e-Fatura`, `e-Arşiv`, `e-İrsaliye`, `e-Adisyon`, `e-Müstahsil`, `e-Gider Pusulası`, buyer `e-İade` ingestion, and `e-Defter`.
* **City Ledger (`AR`) `MT940 / CAMT.053` Auto-Matcher & *Kur Farkı* `e-Fatura` Calculator:** Reconciles bulk tour-operator bank wires against multiple checkout invoices and automatically computes/issues statutory FX Difference (*Kur Farkı*) `e-Fatura` documents.

#### 16.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`FIN-01`** | **Simultaneous Dual-Ledger (`THP 100–799 <-> USALI 12th Ed.`) Trial Balance & Journal** | Logo *Tiger/Netsis* + SunSystems + Manual USALI Excel | CFO, Chief Accountant, Controller | Web Full-Canvas | Instant toggle between Statutory Turkish *Mizan* (`100–799`) and USALI 12th Ed. P&L (`Schedules 1–14`), voucher drill-down, and 1-click month-end **`740 -> 741 -> 622` Reflection Voucher (*Yansıtma Fişi*)**. |
| **`FIN-02`** | **Fiscal E-Document Outbox, Inbox & Buyer `e-İade` Bridge** | Sovos / Logo / Uyumsoft Portal | GL Accountant, Income Auditor, AR/AP | Web Full-Canvas | Outbound/inbound `e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon, e-Gider Pusulası, e-Defter` queue, commercial `Accept/Reject (8-day)` controls, and buyer `e-İade` matching. |
| **`FIN-03`** | **Statutory Tax Declaration Workbench (`KDV, 2% Konaklama, 7.5‰ TGA, Muhtasar`)** | Luca / Logo *Beyanname* | Chief Accountant, Sworn CPA (`YMM`) | Web Full-Canvas | Automated monthly worksheets & XML exports for `KDV-1, KDV-2, 2% Konaklama Vergisi, 7.5‰ TGA Turizm Payı`, and `20% GVK Art. 70` Rental Pool *Stopaj*. |
| **`FIN-04`** | **Bank POS *Valör* Settlement Calendar & Chargeback Defense Studio** | Payten / Bank POS Portals | Treasury Specialist, Income Auditor | Web Full-Canvas | Bank POS settlement release calendar (`+1..+38 days`), MDR commission rate auditor, and 1-click **Chargeback Defense PDF Generator** (`ID scan + KBS + SALTO lock read + 3DS proof`). |
| **`FIN-05`** | **City Ledger (`AR`) Aging, `MT940` Auto-Match & *Kur Farkı* `e-Fatura` Console** | Opera *AR* + Logo *Cari Kur Farkı* | AR Specialist, B2B Finance | Web Split Full-Canvas | Agency credit-limit & aging buckets (`1–30, 31–60, 61–90, >90d`), `MT940/CAMT.053` bank wire auto-matcher, and 1-click **FX Difference (*Kur Farkı*) `e-Fatura` generator**. |
| **`FIN-06`** | **CAPEX Construction / Renovation Subcontractor Billing (*Hakediş*) Console** | SAP *PS* / Logo *Proje Hakediş* | CAPEX Accountant, Technical Dir, CFO | Web Full-Canvas | Subcontractor contract registry, progress certificate (*Hakediş*) calculator, retention guarantee (*Teminat*) tracker, and mandatory `SGK Borcu Yoktur` payment gate. |
| **`FIN-07`** | **Multi-Bank Treasury, 13-Week Cash-Flow Forecast & FX Desk** | Kyriba / SAP *TRM* | Treasury Specialist, CFO | Web Full-Canvas | Live multi-bank IBAN balances, 13-week rolling cash-flow forecast (`combining OTB reservations, POS Valör, Senet maturities, AP payables, and Payroll`), and FX conversion log. |
| **`FIN-08`** | **Fixed Assets (*Sabit Kıymet*), VUK/IFRS Depreciation & Capitalization Ledger** | Logo *Sabit Kıymet* / SAP *FI-AA* | GL Accountant, Controller | Web Full-Canvas | Asset registry (`GL 253–255` linked to `OPS-05` CMMS tags), parallel VUK pro-rata/normal depreciation & IFRS component depreciation, and CIP capitalization. |
| **`FIN-09`** | **USALI 12th Ed. Departmental Budget, Rolling Forecast & `POR` Studio** | PMI (d2o) / Fairmas / Otelier | Financial Controller, CFO, GM, Dept Heads | Web Full-Canvas | Departmental budget vs. actual vs. prior year matrix with automatic Per-Occupied-Room (`POR`) and Per-Available-Room (`PAR`) KPI ratios. |
| **`FIN-10`** | **Multi-Property & HOA/Hotel Inter-Company Clearing Allocator** | SAP *Intercompany* | Chief Accountant, Controller | Web Full-Canvas | Automates shared service allocations (`central CRO, laundry, utilities, management fees`) between Hotel and HOA/Timeshare legal entities with transfer-pricing audit trails. |
| **`FIN-11`** | **External Auditor, Sworn CPA (`YMM`) & Tax Inspector Read-Only Data Room** | Custom audit exports | Sworn CPA (`YMM`), External Auditor | Web Read-Only Portal | Scoped, time-boxed read-only workspace tracing any GL line down to source folios, blind dock tickets, and Maker-Checker cryptographic hashes. |

---

### Department 17: Human Resources (`HR`), Workforce Planning, Staff Housing (*Lojman*) & Academy
*Scope: Enterprise Workforce Pack (`PACK-WMS-ERP`) — Demand-driven shift rostering, biometric/NFC attendance, statutory Turkish payroll (`Law No. 4857 & SGK`), USALI Schedule 15 FTE reporting, staff dormitory (*Lojman*) & shuttle management, occupational safety (`İSG`), LMS training, tip/commission pools, and compliant exit clearance.*

#### 17.1 Positions & Roles
| Position Title | Daily Operational Responsibility | Primary Access Mode |
| :--- | :--- | :--- |
| **Human Resources Director (`İK Müdürü`)** | Oversees workforce planning, labor cost %, USALI Schedule 15 FTE metrics, and employee relations. | `Named Desk Seat` |
| **Workforce Roster & Timekeeper (`Puantaj`) Specialist** | Audits department shift rosters, reconciles turnstile attendance punches, and tracks overtime approvals. | `Named Desk Seat` |
| **Payroll & `SGK` Compliance Specialist (`Bordro Uzmanı`)** | Runs monthly statutory payroll, `Muhtasar ve Prim Hizmet Beyannamesi`, severance/notice calculations, and tip/commission imports. | `Named Desk Seat` |
| **Staff Dormitory (*Lojman*) & Commuter Shuttle (*Servis*) Coordinator** | Assigns staff housing beds (preventing day/night shift roommate sleep clashes) and sizes shift shuttle buses. | `Named Desk / Tablet Seat` |
| **Occupational Health & Safety (`İSG`) Specialist & Workplace Physician** | Tracks mandatory safety/hygiene/lifeguard certificates and workplace medical examinations. | `Named Desk Seat` |
| **Training & Quality (`LMS`) Manager** | Assigns mobile SOP onboarding courses and tracks cross-departmental skill certifications. | `Named Desk Seat` |

#### 17.2 Operational Tools & Utilities
* **Occupancy-Driven Shift Roster & Labor Law Guard (`Law No. 4857`):** Recommends daily departmental headcount from `PMS-12` occupancy/cover forecasts and flags statutory labor violations (`<11h daily rest between shifts, >45h weekly regular hours, >7.5h night shift, or expired İSG safety certificate`).
* **Staff Dormitory (*Lojman*) Shift-Compatibility Guard:** Prevents assigning a Night-Shift employee (`sleeping 09:00–17:00`) and a Day-Shift employee to the same shared dormitory room.
* **Departmental Tip-Pool, Front-Desk Upsell & Spa Commission Consolidator:** Gathers verified room-upsell incentives (`PMS-01`), therapist commissions (`SPA-06`), and restaurant tip points (`FNB-07`) into monthly payroll exports.
* **Decoupled Statutory Payroll vs. Asset Exit Clearance Tool:** Ensures an outgoing employee's statutory wage and severance settlement (`HR-03`) is never held hostage by unreturned uniforms or equipment (`HR-08`), logging any unreturned property as a separate documented recovery claim.

#### 17.3 Screens & Workspaces
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Positions | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`HR-01`** | **Demand-Driven Shift Roster & Labor Law (`4857`) Guard** | UKG / Fourth / Kolay İK *Vardiya* | Dept Heads, HR Roster Specialist | Web Full-Canvas | Weekly drag-and-drop shift planner, occupancy-based staffing demand bar, automatic `11h rest / 45h week / 7.5h night` violation alerts, and expired `İSG` certificate hard-block. |
| **`HR-02`** | **Biometric/NFC Time & Attendance (*Puantaj*) & Overtime Console** | Meyer / Polimek *PDKS* | Timekeeper (`Puantaj`), Dept Heads | Web Data Grid | Planned shift (`HR-01`) vs. actual staff gate clock-in/out comparison, late/absent exception queue, and department-head overtime sign-off workflow. |
| **`HR-03`** | **Statutory Turkish Payroll (*Bordro*), `SGK` & USALI Schedule 15 FTE Engine** | Logo *Bordro Plus* / Luca / SAP *HCM* | Payroll Specialist, HR Director, CFO | Web Full-Canvas | Gross-to-net payroll engine, `SGK` incentive calculator, severance/notice (*Kıdem/İhbar*) calculator, `Muhtasar/SGK` XML export, and **USALI 12th Ed. Schedule 15 Departmental FTE Report**. |
| **`HR-04`** | **Staff Dormitory (*Lojman*) Bed Matrix & Shuttle (*Servis*) Optimizer** | Manual Excel sheets | Lojman Coordinator, HR Specialist | Web Full-Canvas | Building/Room/Bed map with **Day/Night Shift Roommate Clash Guard**, dorm M-Bus utility quota tracker, and shift-change commuter bus route/seat sizing calculator. |
| **`HR-05`** | **Occupational Health & Safety (`İSG` Law 6331) & Certificate Tracker** | Standalone OSGB portals | `İSG` Specialist, Workplace Physician, HR | Web Full-Canvas | Tracks mandatory certificates (`Hygiene, Lifeguard, Zipline Harness, Boiler, First Aid`), periodic health exams, and auto-blocks `HR-01` scheduling when a safety certificate expires. |
| **`HR-06`** | **Hospitality Academy `LMS` & Cross-Training Skill Matrix** | Lobster Ink / TalentLMS | Training Mgr, All Staff | Web Admin + Staff Mobile App | 3-minute mobile SOP video quizzes (`Allergy Protocol, VIP Service, Chemical Safety`) that automatically unlock skill badges in `HR-01` and `SPA-10`. |
| **`HR-07`** | **Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution Console** | Excel spreadsheets | HR Payroll, FOM, F&B Dir, Spa Dir | Web Full-Canvas | Consolidates `PMS-01` paid upsell bonuses, `SPA-06` treatment/retail commissions, and `FNB-07` tip-pool points into auditable staff payout ledgers feeding `HR-03`. |
| **`HR-08`** | **Compliant Employee Exit & Asset/Access Clearance Console** | Manual paper clearance forms | HR Specialist, IT, Security, HK, Lojman | Web Split-Track | **Track A:** Unconditional statutory final wage/severance calculation (`HR-03`). **Track B:** Parallel IT account revocation, SALTO staff badge kill-switch, *Lojman* key return, and uniform checklist. |

---

### Department 18: Guest, Member & Property Owner Self-Service Digital Channels
*Scope: Guest & Owner Digital Channels (`PACK-RESORT-OPS` / `PACK-TIMESHARE-HOA`) — White-label mobile app (`iOS / Android / Zero-Install PWA`), lobby check-in & wristband dispenser kiosk, and in-room hospitality Smart TV portal.*

#### 18.1 User Personas
| Persona | How They Use the Self-Service Channels | Primary Device |
| :--- | :--- | :--- |
| **Transient Hotel Guest / Family Parent** | Pre-checks in via phone camera MRZ scan, registers car plate for ANPR gate, unlocks room door via BLE, caps kids' wristband spending, books spa/activities, and views live folio. | `Guest Smartphone (PWA / iOS / Android)`, `Lobby Kiosk`, `In-Room Smart TV` |
| **Deeded Timeshare / Residence Owner (*Devremülk Sahibi*)** | Elects annual week / Split-Week / `ClubPoints`, consigns unused weeks to the Rental Pool, monitors apartment utility sub-meters, pays *KMK Aidat*, and votes in the General Assembly. | `Owner Smartphone / Web Portal` |
| **Non-Resident Day-Pass Visitor** | Purchases Spa, Thermal Pool, or Adventure Park day pass, signs digital waiver, and loads wristband wallet. | `Guest Smartphone / Lobby or Spa Kiosk` |

#### 18.2 Self-Service Screens & Touchpoints
| Screen ID | Panoptes Screen Name | Competitor Equivalent | Target Users | Form Factor | Core Functions & Widgets on Screen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`APP-01`** | **White-Label Resort Home, Interactive Campus Map & Valet Summon** | Duve / Canary / Criton *Guest App* | All Guests & Owners | Mobile PWA / iOS / Android | Pre-arrival countdown, 2D/3D interactive map with live pool/outlet crowd indicators, daily entertainment feed (`from GX-05`), and 1-tap **`[Summon My Valet Car]` (`OPS-03`)**. |
| **`APP-02`** | **Mobile Express Pre-Check-In, Camera MRZ Scan & ANPR Plate Entry** | Mews *Online Check-In* / Duve | Arriving Guests & Families | Mobile Smartphone | Smartphone camera passport/ID scan, family companion verification, digital registration signature, and vehicle license-plate entry for automatic Main Gate ANPR opening. |
| **`APP-03`** | **Digital Room Key (`BLE/NFC`), Live 4-Window Folio & Family Spend Sliders** | SALTO *JustIN Mobile* + Mews *Guest Portal* | In-House Guests & Parents | Mobile Smartphone | 1-tap BLE room unlock, real-time itemized `Window 1–4` folio viewer, and **Parent Control Sliders** to set or freeze children's wristband POS spending caps in `<100ms`. |
| **`APP-04`** | **Timeshare & Residence Owner Self-Service Portal** | Custom owner portals *(Rarely synced with live PMS)* | Deeded Timeshare / HOA Owners | Mobile + Web Portal | Annual election wizard (`Stay, Split-Week, ClubPoints, Rental Pool Consignment`), live Rental Pool revenue & `20% Stopaj` statement, live M-Bus meter view, *Aidat* payment, and General Assembly proxy/voting. |
| **`APP-05`** | **Sub-Facility Slot Booking (`Spa, Private Baths, Kids Club, Cabanas, Activities`)** | Mindbody / Book4Time *Guest Web* | Guests, Owners, Day-Pass Visitors | Mobile Smartphone | Live 4D slot picker for Spa/Hammam, Private Family Baths, Kids Club drop-off pre-registration, Cabana map selection, and digital activity waiver signing. |
| **`APP-06`** | **In-Room Dining, Cabana QR Ordering & Minimarket Delivery** | Toast *Order & Pay* / Hotel QR menus | In-House Guests | Mobile Smartphone | Allergen-filtered interactive menus (`auto-hiding or flagging dishes matching guest's PMS-09 severe allergies`), live kitchen/runner tracker (`FNB-09`), and 1-tap **`[Clear My Room-Service Tray]`**. |
| **`KSK-01`** | **Lobby Self-Service Check-In, `KBS` & Wristband/Keycard Dispenser Kiosk** | Ariane / Mews *Kiosk* | Arriving & Departing Guests | 27" Touch Kiosk + Desko + GMP3 + Dispenser | 4-step touch flow: `Scan Booking QR -> Scan Family IDs on Desko Glass (Auto-Sends KBS) -> Tap Card on GMP3 EFT-POS -> Dispense Encoded Adult & Child Wristbands/Keycards`. |
| **`TV-01`** | **In-Room Smart TV Hospitality Portal, Live Folio & Express Check-Out** | Nevaya / Hoist / LG *Pro:Centric* | In-Room Guests | Hospitality Smart TV (`10-Foot UI`) | Personalized welcome screen, daily resort entertainment & weather guide, live 4-Window Folio viewer, 1-click Express Check-Out, and **automated checkout credential/cast privacy wipe**. |

---

## 4. Master Summary Count of the Panoptes Inventory

| Metric | Total Count in Master Catalog |
| :--- | :--- |
| **Operational Departments & Specialist Sub-Facility Domains** | **18 Departments** (`14 Core Hotel/Enterprise Departments + 4 Add-On Sub-Facility Domains`) |
| **Distinct Hospitality, Clinical, Timeshare & Back-Office Job Positions** | **88 Distinct Staff & Management Positions** + **3 External/Guest Personas** |
| **Distinct Operational Screens & Workspaces** | **77 Distinct Screens** (`EXEC: 8` • `PMS/CRS/RMS: 16` • `OPS/HK/CMMS: 6` • `FNB/POS/KDS: 10` • `SPA/CLINIC: 10` • `GX/REC: 9` • `WMS: 9` • `TS/HOA: 11` • `FIN: 11` • `HR: 8` • `APP/KSK/TV: 8` — *with shared cross-departmental screens counted once*) |
