# Panoptes Resort OS — Complete 192-Screen Master Directory

**Total Registered ERP Screens:** 192 across 20 departments (Port `:4100`), plus 14 standalone Sister App routes (`:4101` POS/KDS, `:4102` Staff PWA, `:4103` Guest & Owner SuperApp).

> **Canonical Screen Structure Standard (Enforced Across All 192 Screens):**
> 1. **ONE single page header** per screen (`[CODE]` compact badge + Newsreader Serif `<h1>` Title + 1-line plain-English operational subtitle + optional right-side primary CTA). **Zero duplicate `<h1>` or stacked second headers.**
> 2. **Clean workspace body**: Primary live table/board directly below with a compact utility toolbar (record count + `+ Add` toggle) — never repeating the page title as a second giant heading right underneath.

## Dept 01 — Executive Management, Platform Administration & Governance (19 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 1 | `EXEC-01A` | Executive Morning Flash & Daily Comparison Dashboard | WORKSPACE | Yesterday Actual vs. Budget vs. STLY (Occupancy, ADR, RevPAR, TRevPAR, GOPPAR), department revenue breakdown, and automated morning email/WhatsApp distribution. | Custom Operational View |
| 2 | `EXEC-01B` | Live Campus Command Wall & Bottleneck Radar | WORKSPACE | Real-time arrival/departure wave progress, live outlet cover flow, spa/private-bath occupancy, gate queue, and active SLA alerts. | Custom Operational View |
| 3 | `EXEC-02` | USALI Business Intelligence Studio & AI Query Copilot | WORKSPACE | Drag-and-drop cross-module pivots (Hotel + Devremülk + Spa + F&B + WMS) and guardrailed natural-language metric queries with source-voucher drill-down. | `finance_department_budget_target` |
| 4 | `EXEC-03` | Maker-Checker Governance & Approval Inbox | WORKSPACE | Pending high-risk mutations (rebates, rate overrides, contract cancellations) with Before vs. After diffs and 2FA approval/rejection controls. | `maker_checker_approval_request` |
| 5 | `EXEC-04A` | Tenant Seat, Shift-Terminal & Subscription Console | WORKSPACE | Named User Seats vs. Shared Shift Terminals, staff PIN/badge fast-switch binding, and module pack toggles. | `registered_shift_terminal` |
| 6 | `EXEC-04B` | Composable Sub-Facility Studio | WORKSPACE | Visual property topology tree and 6-step capability composer (Profit Center, Bookable Resource, POS Catalog, Access Policy, Task Workflow, Telemetry). | `profit_center_facility` |
| 7 | `EXEC-04C` | Admin Policy Toggles & Statutory Parameter Registry | WORKSPACE | *Two-Tier Policy Governance* (Tab 1: Operational Toggles vs. Tab 2: Protected Statutory Compliance Guards), Daily TCMB FX Rate Rules, effective-dated tax rates (KDV, Konaklama Vergisi, TGA), child age rules, and HOA penalty rates. | `admin_policy_toggles` |
| 8 | `EXEC-05` | Immutable Audit Trail & Override Explorer | WORKSPACE | Filterable log of every create/update/void/override action across all modules with field-level JSON payload diffs. | `audit_trail_events` |
| 9 | `EXEC-06A` | Integration Hub (Logo / Mikro, E-Documents, KBS, OTAs) | WORKSPACE | Live sync status, retry queues, and error logs for Logo / Mikro 1-way voucher push / reverse cost summary pull, Special Integrators (e-Fatura / e-Arşiv with locked ETTN), KBS, OTAs, and payment gateways. | `system_integration_credential` |
| 10 | `EXEC-06B` | Peripheral & Hardware Adapter Monitor | DRAWER | Connection status for EFT-POS terminals, passport scanners, keycard/wristband encoders, turnstiles, and optional on-site meters/sensors. | `kiosk_terminal_fleet` |
| 11 | `EXEC-07` | RBAC Role, Field-Masking & Auditor Access Designer | WORKSPACE | Role permission matrix, PII field masking (TCKN, health, VIP folios), outlet scoping, and *Time-Boxed Read-Only Sworn CPA (YMM) / Auditor Role*. | `exec_sla_escalation_and_report_schedule` |
| 12 | `EXEC-08` | Operational Report Center, Scheduler & Offline Downtime Pack | WORKSPACE | Central library of *32 Departmental Report Families (~200 standard reports, listed in Section 4.1) with filter presets, PDF/Excel/CSV export, scheduled email/printer jobs, and Auto-Cached Offline Downtime Report Packs*. | `exec_sla_escalation_and_report_schedule` |
| 13 | `EXEC-09` | Multi-Language Document, Reg-Card & Messaging Template Studio | WORKSPACE | Designs confirmation letters, digital reg cards, folio/invoice layouts, waivers, BEOs, and WhatsApp/SMS/email templates (TR, EN, DE, RU, AR-RTL). | `guest_message_template` |
| 14 | `EXEC-10` | Legacy Data Import, Alpha Shadow-Replay & Beta Cutover Studio | WORKSPACE | Imports ElektraWeb profiles, future reservations, contracts, room codes, AR balances, and stock lots; runs *Alpha Shadow-Replay Parity Verification and Mid-Stay (IN-HOUSE) Open Folio / Active KBS Beta Cutover Transfer*. | `quality_dof_capa_case` |
| 15 | `EXEC-11` | KVKK / GDPR Privacy, VERBİS, Consent & Retention Console | WORKSPACE | VERBİS data inventory, DSAR lookup, marketing consent (İYS) audit, and retention schedules. | `quality_dof_capa_case` |
| 16 | `EXEC-12` | Multi-Property Chain Template & Config Inheritance Studio | WORKSPACE | Publishes chart-of-accounts mappings, master codes, rate structures, and SOP templates across sister properties with controlled local overrides. | `quality_dof_capa_case` |
| 17 | `EXEC-13` | Alert Routing, SLA Escalation & Night Delegation Matrix | DRAWER | Configures P1/P2 escalation paths and *time-of-day Maker-Checker delegation* (routing overnight operational approvals to the Duty/Night Manager). | `exec_sla_escalation_and_report_schedule` |
| 18 | `EXEC-14` | Master Code & Reason-Code Tables Studio | WORKSPACE | Central dictionary for Market Segments, Source Codes, Transaction (Trx) Codes, Payment Methods, and mandatory *Reason Codes* (Void, Rebate, Comp, Room Move, OOO, Cancel). | `master_reason_code` |
| 19 | `OPS-00` | Cross-Department Digital Shift Logbook (Nöbet Defteri) | WORKSPACE | Structured shift-handover log linking notes directly to rooms, guest profiles, VIP arrivals, and open incidents with incoming-shift read acknowledgment. | `shift_handover_logbook` |

## Dept 02 — Revenue Management (RMS), Pricing & Distribution Strategy (10 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 20 | `PMS-01-CFG` | Physical Unit & Lock-Off Topology Builder | WORKSPACE | Building/Floor/Unit hierarchy, Lock-Off Parent-Child composer, bed/accessibility attributes, HK effort credits, and Demirbaş template binding. | Custom Operational View |
| 21 | `PMS-12` | Revenue Management (RMS) Rate, Restriction & Hurdle Matrix | WORKSPACE | 365-day grid with *4 View Modes* (Rates, Restrictions [CTA/CTD/MinLOS], Hurdles, Effective Lock-Off Availability) and comp-set rate ribbon. | `rms_rate_plan` |
| 22 | `PMS-12-RTE` | Rate Plan, Derived-Rate, Day-Use & Hierarchy Configurator | DRAWER | Configures base BAR rates, derived % / ± amount rate plans (Non-Refundable, Corporate, Long-Stay), *Day-Use (Günübirlik)* rate plans, meal-plan inclusions, and channel sell limits. | `rms_rate_plan` |
| 23 | `PMS-12-POL` | Cancellation, Deposit & No-Show Policy Studio | DRAWER | Defines seasonal/channel deposit schedules (e.g., 30% at booking, 70% before arrival) and tiered cancellation/early-departure penalty formulas. | `cancellation_deposit_policy` |
| 24 | `PMS-12-CAL` | Season, Holiday, School-Break & Demand Event Calendar | DRAWER | Maps domestic/international school holidays, Bayram periods, congresses, and peak demand weights used by forecasting and timeshare season bands. | `rms_demand_calendar_day` |
| 25 | `PMS-12-FC` | Demand Forecast, Pickup/Pace & STLY Segment Analyzer | WORKSPACE | Day-by-day OTB rooms/revenue, 1d / 7d / 30d pickup curves vs. STLY and budget, wash/cancellation curves, and segment mix. | `rms_pace_forecast_snapshot` |
| 26 | `PMS-12-GRP` | Group & Allotment Displacement Evaluator | DRAWER | Compares proposed group/tour block net profit (Rooms + Banquet F&B + Spa) against displaced transient demand to calculate Minimum Acceptable Rate (MAR). | `group_block_master` |
| 27 | `PMS-12-PKG` | Cross-Facility Package Wrapper & Allowance Studio | WORKSPACE | Configures bundled packages (BB, HB, AI, Thermal Cure), departmental allowance splits, statutory KDV rates, rollover vs. daily breakage, and upsell routing. | `package_wrapper` |
| 28 | `PMS-12-AGE` | Contiguous Child-Age Bracket & Family Supplement Builder | DRAWER | Visual contiguous timeline (0..215 completed months) preventing age gaps or overlaps; sets free-child quotas and single-parent (Single + Child) pricing rules. | `rms_child_age_bracket` |
| 29 | `PMS-11` | Native 2-Way Channel Manager (Global Switches & Turkish Channels) | WORKSPACE | Native 2-way availability/rate/restriction & booking sync across core global OTA/bedbank switches (Booking.com, Expedia, Airbnb, Hotelbeds, GDS, Metasearch) and major Turkish domestic channels (ETS, Jolly, Setur, Tatilbudur, Sejour, Paximum, HalalBooking), VCC rules, and *Overbooking Resolution Queue*. | `channel_manager_connection` |

## Dept 03 — Central Reservations (CRS), Tour Operator Voucher Ops & Call Center (CRO) (6 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 30 | `PMS-02` | Unified Fast-Quote & Family Availability Workbench | WORKSPACE | Flexible date matrix (±3d), child birthdate completed-month calculator, Lock-Off & category comparison, itemized package/tax breakdown, and CTI screen-pop bar. | Custom Operational View |
| 31 | `PMS-15` | Call Center (CRO) Quote-to-Close & Pay-by-Link Console | WORKSPACE | Hosted 3-option (Good/Better/Best) quote sender, *3D Secure Pay-by-Link installment tracker*, abandoned-quote callback queue, and agent commission ticker. | `pay_by_link_intent` |
| 32 | `PMS-14-INB` | Tour Operator (TO) Voucher Inbox & Contract Price-Check Queue (Fiyat Kontrol) | WORKSPACE | Ingests TO bookings/amendments, runs *automated Contract + EB + SPO + Child Age price recalculation*, flags rate discrepancies, and generates 1-click agency discrepancy notices. | `to_voucher_price_check_queue` |
| 33 | `PMS-02-RES` | Reservation Master Workspace (Stay, Sharer, Concept Upgrade & Routing) | WORKSPACE | Manages stay dates, staggered companion sub-stays (Sharers), *Mid-Stay Meal-Plan / Concept Upgrades (BB -> HB -> AI with pro-rata allowance update), and modular drawers for Automated Folio Routing Rules, Traces, and Cancellation Penalties*. | Custom Operational View |
| 34 | `PMS-02-DEP` | Advance Deposit Due-Date & Wire-Match Queue | DRAWER | Tracks pending pre-arrival deposits, triggers automated Pay-by-Link reminders before option expiry, and matches incoming reservation bank wires. | `payment_card_preauth` |
| 35 | `PMS-02-WL` | Waitlist, Option-Hold & Duplicate-Booking Resolver | DRAWER | Prioritized waitlist queue with automatic inventory-release matching and cross-channel fuzzy duplicate reservation detector. | Custom Operational View |

## Dept 04 — Corporate Sales, B2B Tour Operators, Groups & MICE / Banquets (10 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 36 | `SLS-01` | B2B, Corporate & MICE Sales CRM Pipeline | WORKSPACE | Account/agency hierarchy, contact log, site-inspection calendar, RFP opportunity pipeline, lost-business reason tracker, and annual contract targets. | `sales_b2b_crm_opportunity` |
| 37 | `PMS-14A` | B2B Tour Operator Contract & Tariff Studio | WORKSPACE | Seasonal rate grids, meal-plan/child supplements, free-night (7=6, 14=12) rules, *Tour Driver/Guide (Şoför/Rehber) & Group Free-Pax (20+1) rules, and configurable Anti-Name-Swap Cutoff Guard*. | `b2b_tour_operator_contract` |
| 38 | `PMS-14B` | Tour Operator Allotment, Release Period & Pickup Monitor | DRAWER | Tracks guaranteed vs. release-period (T-14d / T-7d) agency blocks, utilization %, and unsold allotment auto-release. | `b2b_allotment_daily_block` |
| 39 | `PMS-14C` | Early Booking (EB) Advance Cash Burn-Down Ledger | DRAWER | Tracks pre-season tour operator cash/guarantee advances against per-stay deduction ratios and remaining advance balances. | `b2b_eb_advance_cash_pool` |
| 40 | `PMS-14-SPO` | Special Promotion Offer (SPO), Stop-Sale & Release Broadcaster | DRAWER | Creates date-bounded SPO discounts (combinable vs. non-combinable rules) and broadcasts 1-click Stop-Sale / Open-Sale notices to connected agencies. | `b2b_contract_spo_offer` |
| 41 | `PMS-14-CORP` | Corporate Negotiated Rates (LRA/NLRA) & Production Tracker | DRAWER | Links corporate rate codes to company profiles, tracks room-night production vs. volume commitments, and monitors City Ledger credit status. | `corporate_rate_agreement` |
| 42 | `PMS-08` | Group Block, Rooming List & Master Folio Routing Workbench | WORKSPACE | Bulk Excel/portal import, auto room assignment, Virtual PM Master Folio routing templates (including congress sponsor vs. companion split), *Driver/Guide & 20+1 Free-Pax allocator*, and bulk wristband/key pre-encoding. | `group_block_master` |
| 43 | `PMS-13A` | MICE Function Space Diary & Day-Delegate (DDR) Quote Studio | WORKSPACE | Interactive timeline for divisible ballrooms/meeting rooms (preventing parent/child double-booking), setup/teardown buffers, and per-person DDR package calculator. | `mice_function_space` |
| 44 | `PMS-13B` | Banquet Event Order (BEO) Studio & Live Redline Broadcaster | WORKSPACE | Detailed BEO composer (seating diagram, timed courses, AV, flower/cake specs) that highlights post-publication *Redline Diffs* on Kitchen and Banquet tablets. | `banquet_event_order_beo` |
| 45 | `SLS-02` | Banquet Floor Operations, Casual Staffing & Banquet Check | DRAWER | Room-turn setup checklist, casual/extra server shift roster, *Guaranteed vs. Actual Cover* counter, and digital organizer signature on the final Banquet Folio Check. | `banquet_event_order_beo` |

## Dept 05 — Front Office, Reception, Cashiering & Night Audit (13 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 46 | `PMS-01` | Interactive Hybrid & Lock-Off Tape Chart (Room Rack) | WORKSPACE | Hierarchical Block/Floor/Lock-Off timeline, drag-and-drop room assignment, live HK status pills, SLEEP/SKIP discrepancy bar, and 4-step *Mid-Stay Room Move & Paid Upsell vs. Comp Upgrade Drawer*. | Custom Operational View |
| 47 | `PMS-03` | Express Family, Staggered-Sharer & Day-Use (Günübirlik) Check-In Console | WORKSPACE | Single-grid family, staggered-sharer & *Day-Use (Günübirlik) check-in, Passport/ID scan, policy-toggled child-age discrepancy check*, async per-person KBS transmission, and individual early sharer checkout. | Custom Operational View |
| 48 | `PMS-03-OUT` | Departure Console: Express, Mass & Group Check-Out | WORKSPACE | Due-out queue filterable by balance (0.00 Express Ready, VCC Pending, Open Extras), 1-click batch group checkout, async KBS exit dispatch, and key/wristband deactivation. | Custom Operational View |
| 49 | `PMS-04` | Multi-Scope Wristband, Cashless Top-Up & Key Encoder | DRAWER | Configures 4 independent scopes per person (1. Door/Turnstile Access, 2. POS Spend Cap & Pre-Paid Cashless Wallet Top-Up, 3. Kids Club Guardian Custody, 4. Wellness Tier) with lost-band balance transfer and manual room+ID fallback. | `credential_media_pass` |
| 50 | `PMS-05` | Configurable N-Window Split Folio & Routing Studio | WORKSPACE | Side-by-side folio windows driven by *Purpose Templates* (Resort 4W vs. City Corporate), automated routing rule editor, line split/transfer, pre-auth tracker, and e-Fatura / e-Arşiv preview. | Custom Operational View |
| 51 | `PMS-05-HIST` | Folio History, Invoice Reprint & Statutory Refund Drawer | DRAWER | Search closed folios, reprint invoices, execute same-day e-Arşiv cancel, issue B2C signed *Gider Pusulası, or match B2B buyer e-İade Faturası* for post-checkout rebates. | `folio_ledger_entry` |
| 52 | `PMS-06` | Fiscal Cashiering, Split-Tender, Wristband Refund & TCMB FX Drawer | DRAWER | Multi-tender settlement (EFT-POS, FX Cash via *Daily TCMB Exchange Rate Board, OTA VCC, City Ledger AR), Pre-Paid Wristband Unused Balance Refund, Advance Deposit & prior ÖKC receipt deduction (mahsup*), and e-Fatura / e-Arşiv issuance. | `cashier_shift_session` |
| 53 | `PMS-06-CLS` | Front Office Cashier Shift Open/Close, Float & Blind Drop | WORKSPACE | Tracks cashier house float, foreign currency cash drawer, EFT-POS Z-batch totals, and policy-toggled *Blind Physical Cash Count* dropped to the General Cashier (FIN-12). | `fx_daily_exchange_rate` |
| 54 | `PMS-07` | Mass Turnover Wave Controller (Peak Friday/Sunday Orchestrator) | WORKSPACE | Real-time command view coordinating Due-Out Departures $\rightarrow$ Priority Housekeeping Queue (OPS-01) $\rightarrow$ Waiting Arrivals (auto-activating held keys + sending WhatsApp when room is inspected). | `hk_room_cleaning_task` |
| 55 | `PMS-10` | Zero-Downtime Online Night Audit & Rollover Workbench | WORKSPACE | Readiness checklist, inline No-Show/Stay-Extension/Rate-Variance resolution, *24/7 outlet cutoff timestamp partitioning*, Package Allowance & Breakage sweep, and Trial Balance proof. | Custom Operational View |
| 56 | `PMS-10-IA` | Morning Income Audit & Revenue Protection Workbench | WORKSPACE | Reconciles PMS room/package postings vs. POS Z-reports, audits all rebates/voids/comps/child-age exceptions, and signs off daily revenue before Logo / Mikro journal export. | `income_audit_exception_task` |
| 57 | `PMS-16` | Digital Registration Card Pad & Queue-Room Manager | DRAWER | Tablet e-signature capture on statutory registration card (including KVKK & pre-auth notices) and live tracker for early-arrival guests waiting in *Queue Rooms*. | `guest_document_attachment` |
| 58 | `PMS-17` | Wake-Up Calls, Guest Messages, Traces & Locator Console | WORKSPACE | Automated PBX/App wake-up call scheduler, inter-department reservation traces, and in-house guest facility locator. | `fo_wakeup_call_and_trace` |

## Dept 06 — Concierge, Guest Relations (CRM), Bell Desk, Valet & Transport (8 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 59 | `PMS-09` | Guest & Owner 360° Golden Profile, Blacklist & Merge Workbench | WORKSPACE | Golden profile card, lifetime stay/spend history, household & authorized guardian graph, *synced severe allergy & accessibility flags, policy-toggled Do-Not-Rent / Blacklist Flag (with mandatory reason code)*, KVKK/İYS consent switches, and duplicate profile merge. | `golden_profile` |
| 60 | `GX-01` | Unified Concierge & Omnichannel Guest Request Inbox | WORKSPACE | Live WhatsApp/App/Room-QR request stream with configurable *SLA countdown timers* and 1-click task dispatch to Housekeeping (OPS-01), CMMS (OPS-05), Bell (OPS-03A), or Room Service (FNB-09). | `guest_concierge_request` |
| 61 | `GX-10` | In-Stay Comfort Pulse, Service Recovery & Reputation Hub | WORKSPACE | Post-check-in internal comfort check (triggers recovery ticket on issue), post-stay survey invitations, and external review feed connector. | `guest_concierge_request` |
| 62 | `GX-11` | Airport Transfer, Flight Tracker & Shuttle Scheduler | WORKSPACE | Links guest flight numbers, assigns transfer vehicles/drivers, posts transfer charges to folio, and publishes resort shuttle timetables. | `transport_shuttle_manifest` |
| 63 | `GX-12` | Lost & Found Chain-of-Custody & Shipping Register | DRAWER | Photo intake of found items, room/location tag, storage bin custody, guest match notification, and unclaimed-item disposal log. | `lost_and_found_item` |
| 64 | `GX-13` | VIP, Honeymoon, Birthday & Amenity Setup Order Board | DRAWER | Generates coordinated cross-department setup tasks (Pastry cake + HK room setup + F&B fruit/wine tray) triggered on VIP arrival or in-stay birthday/anniversary. | `guest_concierge_request` |
| 65 | `OPS-03A` | Bell Desk & Luggage Custody Auto-Dispatch Console | WORKSPACE | 4-stage barcode luggage tag tracker (Curb Holding -> Auto-Dispatched on Room Inspected -> In Transit -> Delivered in Room / Departure Storage) and mid-stay room-move bag transfers. | `bell_luggage_custody_tag` |
| 66 | `OPS-03B` | Valet Parking, Vehicle Walk-Around Photo & Key-Safe Console | WORKSPACE | Vehicle arrival walk-around damage photo capture, *Key Safe Hook # assignment, EV charger bay timer, and Guest App [Summon My Car]* retrieval queue. | `valet_vehicle_custody` |

## Dept 07 — Housekeeping (HK), Room Inventory (Demirbaş), Public Areas & Industrial Laundry (7 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 67 | `OPS-01` | Housekeeping Supervisor Dispatch & Effort-Credit Gantt | WORKSPACE | Live departure/dirty/clean/inspected counters, attendant effort-credit bars, route-stable priority bump (locks Current + Next 1 room), and SLEEP/SKIP discrepancy handshake. | Custom Operational View |
| 68 | `OPS-02` | Maid & Runner Mobile Room Execution App | WORKSPACE | Prioritized room queue + 4-tab card (1. Cleaning & Allergy/Baby Kit Check, 2. Minibar [Priced or AI Free Mode], 3. Policy-Configurable Unit Demirbaş Checklist + Photo, 4. 1-Tap CMMS Fault Report). | `hk_room_cleaning_task` |
| 69 | `OPS-04` | Industrial Laundry, Par-Level & Linen Lifespan Tracker | WORKSPACE | Soiled-to-clean batch weight/count pipeline, block-by-block clean par distribution, outsourced laundry weight reconciliation, mend/discard log, and staff uniform issue tracker. | `laundry_batch_and_valet_order` |
| 70 | `OPS-06` | Guest Laundry, Pressing & Valet Dry-Cleaning Console | DRAWER | Itemized guest laundry slip entry (regular vs. express surcharge), garment tag tracking, automated charge posting to Guest Folio, and room delivery confirmation. | `laundry_batch_and_valet_order` |
| 71 | `OPS-07` | Deep-Clean Rotation, Mattress-Turn & Turndown Planner | DRAWER | Tracks quarterly room deep-cleaning cycles (curtain wash, carpet extraction, mattress flip, filter change) and evening VIP/residence turndown routes. | `hk_room_cleaning_task` |
| 72 | `OPS-08` | Guest Loan-Item & Baby Equipment Custody Tracker | DRAWER | Tracks barcoded loan items (baby cribs, bottle warmers, strollers, wheelchairs, irons, adapters) from delivery to automatic checkout retrieval task. | `hk_demirbas_and_loan_custody` |
| 73 | `OPS-09` | Housekeeping Sections, Effort-Credits & Checklist Configurator | DRAWER | Configures building sections, per-category departure/stayover effort credits, Demirbaş templates, and inspection sampling rules. | Custom Operational View |

## Dept 08 — Technical Services (CMMS), Engineering, Utilities & Grounds (8 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 74 | `OPS-05` | Technical Services (CMMS) Work-Order, Asset & OOO/OOS Console | WORKSPACE | Work-order dispatch board (Reported -> Assigned -> Spare Part Reserved -> In Repair -> Verified), direct PMS-01 OOO/OOS hold toggle, asset QR history, and spare-part stock drawdown (WMS-04). | Custom Operational View |
| 75 | `OPS-05-PM` | Preventive Maintenance (PM) & Statutory Inspection Calendar | WORKSPACE | Annual/quarterly room & plant PM calendar, elevator/boiler/pressure-vessel/fire statutory inspection tracker, and vendor service certificates. | `cmms_statutory_inspection_certificate` |
| 76 | `OPS-05-LEG` | Legionella, Geothermal & Thermal Water Safety Log | DRAWER | Logs hot-water return loop temps, room tap temperature sampling, shower descaling rotations, and monthly accredited lab test uploads. | `engineering_legionella_and_energy_log` |
| 77 | `OPS-05-NRG` | Energy, Water, Waste & Plant Telemetry Dashboard | WORKSPACE | Tracks daily electricity, gas, geothermal, and water consumption (total and Per-Occupied-Room), waste sorting logs, and optional BMS/sensor alerts. | `utility_sub_meter_reading` |
| 78 | `OPS-05-PTW` | Permit-to-Work (PTW) & Subcontractor Safety Gate | DRAWER | Issues safety permits for high-risk maintenance (hot work, roof/height work, electrical isolation, confined space) linked to contractor İSG docs. | `cmms_ptw_fleet_and_grounds_log` |
| 79 | `OPS-05-FLT` | Resort Vehicle, Shuttle & Electric Buggy Fleet Maintenance | DRAWER | Tracks resort shuttles, VIP vans, and golf buggies (mileage, fuel/charging logs, tire/brake service, inspection & insurance expiry). | `cmms_ptw_fleet_and_grounds_log` |
| 80 | `OPS-05-GRD` | Grounds, Forest, Irrigation & Pest-Control Planner | DRAWER | Schedules seasonal landscaping, snow/leaf clearing, and statutory pest-control bait-station maps with chemical MSDS records. | `cmms_ptw_fleet_and_grounds_log` |
| 81 | `TS-09` | Apartment & Retail Utility Sub-Meter Billing Console | WORKSPACE | Captures check-in vs. check-out utility readings (automated meter read or manual photo entry), applies tariff multipliers, and posts charges to Owner/Guest Folio or Tenant Invoice. | `utility_sub_meter_reading` |

## Dept 09 — Food & Beverage (F&B) Service, Bars, Banquets, Room Service & Markets (9 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 82 | `FNB-01` | Multi-Concept Touch Table & Counter POS | WORKSPACE | Interactive floorplan map, touch PLU grid (with live portion countdowns), Course 1/2/3 grouping, Package Allowance drawdown, Policy-Toggled Allergy Guard, split check (by seat/item/1-N), and ÖKC + e-Adisyon settlement. | `pos_dining_table` |
| 83 | `FNB-10` | Restaurant Host Reservation, Meal-Plan Check & À-la-Carte Quota Console | WORKSPACE | 15-minute turn-time pacing grid, wristband tap *Meal-Plan (BB/HB/AI) entitlement check, À-la-Carte free-visit quota validator*, VIP/Allergy banner from PMS-09, and walk-in waitlist notifier. | `restaurant_table_reservation` |
| 84 | `FNB-03` | Minimarket, Deli & Weighed-Item Retail POS | WORKSPACE | High-speed EAN-13 barcode & weighed-item label scanner, wristband room-charge, and fiscal receipt printer. | `pos_menu_plu_item` |
| 85 | `FNB-06` | Bar Stock, Open-Bottle & Pour Variance Console | WORKSPACE | Shift-handover bottle count / weight audit, open-bottle & by-the-glass wine tracker, draft meter log, and bar pour-variance scorecard (comparing actual usage against POS sold recipes). | `wms_cycle_count_and_market_list` |
| 86 | `FNB-07` | In-Room Dining (Room Service) Delivery & Forest Villa Buggy Console | WORKSPACE | Order prep-to-delivery timer, thermal hot-box tracker, trolley/tray tracking, forest villa buggy GPS dispatch, and guest "Clear My Tray" app notification receiver. | `pos_menu_plu_item` |
| 87 | `FNB-09` | Kapalı Sokaklar Commercial Arcade & Concessionaire Lease Studio | WORKSPACE | Commercial arcade tenant turnover rents (Models A/B/C), sub-meter utility chargebacks, concessionaire clearing settlements, and multi-VKN invoicing. | `retail_tenant_lease_contract` |
| 88 | `FNB-11` | POS Menu, PLU, Modifier, Happy-Hour & KDS Routing Configurator | WORKSPACE | Central setup for outlet menus, PLU pricing tiers (Standard, Happy Hour, AI Included, Owner Discount), cooking modifiers, printer/KDS station routing, and tax mappings. | `pos_menu_plu_item` |
| 89 | `FNB-12` | Outlet End-of-Day (Z-Report), Void/Comp & Internal Consumption Console | DRAWER | Reconciles daily outlet sales by payment method, meal-plan allowance, waiter, PLU category, *Internal Departmental Consumption / Officer Checks (İç Tüketim / Müdüriyet İkram & OPC Sales Tour Gift chargebacks)*, and pre/post-fire voids. | `cashier_shift_session` |
| 90 | `FNB-13` | All-Inclusive (AI) & Buffet Cost-Per-Guest Consumption Monitor | WORKSPACE | Combines buffet/bar zero-priced consumption, kitchen pan issues (FNB-05), and dining headcount to calculate daily food & beverage cost per occupied guest/nationality segment. | `buffet_pan_replenishment_log` |

## Dept 10 — Culinary, Main Kitchen, Specialty Kitchens, Butchery, Pastry & Stewarding (7 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 91 | `FNB-02` | Multi-Station Kitchen Display (KDS) & Pass Expo | WORKSPACE | Station prep cards (Grill, Fish, Cold, Pastry, Expo), course hold/fire timers, recipe photo pop-up, and flashing red *ALLERGY CLEAN-STATION* protocol tickets. | `pos_menu_plu_item` |
| 92 | `WMS-10` | Forecast-Driven Kitchen Production & Daily Prep-List Planner | WORKSPACE | Translates tomorrow's PMS occupancy, meal-plan mix (BB/HB/AI), and confirmed Banquet BEO covers into station-by-station prep quantities and warehouse pull requisitions. | `wms_requisition_header` |
| 93 | `FNB-05` | Buffet Replenishment, Pan Counter & Diner Flow Monitor | WORKSPACE | Live restaurant headcount (from FNB-10 entrance checks), arrival wave forecast, 1-tap GN 1/1 pan refill requests, and post-service buffet waste/leftover log (feeds WMS-08 AvT). | `culinary_recipe_bom_header` |
| 94 | `WMS-05` | Nested Recipe BOM, Allergen Matrix & Menu Engineering Studio | WORKSPACE | Multi-level recipe tree, prep/cooking yield loss %, automatic 14-allergen inheritance, printable buffet allergen labels, live food cost %, and Menu Engineering profitability matrix. | `culinary_recipe_bom_header` |
| 95 | `WMS-06` | Butchery Carcass Yield & Sub-Cut Cost Allocation Console | WORKSPACE | Carcass/primal lot selector, sub-cut weight entry (scale or manual), relative market-value unit cost allocator, and portion barcode label printer. | `culinary_recipe_bom_header` |
| 96 | `WMS-07` | Daily Food Safety (HACCP), Cold-Room & 72h Witness Sample (Şahit Numune) Suite | WORKSPACE | Daily fridge/freezer temperature checklists, cooking/reheating & frying-oil logs, blast-chiller curves, sanitation schedules, and mandatory 72h Şahit Numune QR jar registry. | `wms_blind_receiving_slip` |
| 97 | `FNB-14` | Stewarding Operating-Equipment (OE) Par, Breakage & Chemical Log | WORKSPACE | Tracks porcelain, glassware, silverware, and chafing-dish par counts across outlets, logs shift breakage/loss, and records dishwasher temperature & chemical dosing checks. | `stewarding_oe_breakage_log` |

## Dept 11 — Wellness, Thermal Spa, Hammam & Private Family Bath Suites (Aile Banyoları) (11 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 98 | `SPA-01` | 4D Multi-Venue Spa & Treatment Scheduling Gantt | WORKSPACE | Pivotable Gantt (by Cabin, Therapist, or Equipment), shaded turnaround buffer tails, *Couples / Multi-Therapist booking, Walk-In Day-Pass folio & Pre-Paid Wristband Top-Up/Refund*, and Package Allowance drawdown. | `spa_appointment_booking` |
| 99 | `SPA-05` | Private Family Bath Suites (Aile Banyoları) Turnaround Board | WORKSPACE | Live card grid for private thermal suites with session countdowns, *policy-toggled walk-in guest ID / KBS check*, drain/clean/refill state progression, attendant cleaning checklist, and supervisor override. | `spa_cabin_resource` |
| 100 | `SPA-06` | Spa Retail Upsell, Home-Care & Therapist Commission Console | WORKSPACE | Therapist post-session product recommendation queue, barcode retail checkout (depleting Spa WMS Depot), tiered treatment/Couples split commission calculator, and retail bonus ledger (feeds HR-07). | `spa_service_menu_item` |
| 101 | `SPA-07` | Locker, Towel & Bathrobe Custody Console | WORKSPACE | Wristband tap locker assignment, towel/bathrobe issue & return counter, and policy-toggled unreturned robe notification at hotel checkout. | `hk_demirbas_and_loan_custody` |
| 102 | `SPA-08` | Pool & Thermal Basin Water Quality (pH / Cl) & Lifeguard Log | DRAWER | Statutory 4-hour manual photometer water test entry form (Temp, Free Cl, pH), optional sensor feed view, and lifeguard rotation/incident log. | `pool_thermal_water_quality_log` |
| 103 | `SPA-09` | Multi-Day Wellness & Cure Package Progress Tracker | DRAWER | Lists in-house package guests, tracks completed vs. remaining unbooked sessions (so reception can schedule remaining slots before departure), and monitors allowance utilization. | `spa_bath_slot_schedule` |
| 104 | `SPA-10` | Therapist Skill Matrix, Gender-Rule & Fatigue-Point Roster | WORKSPACE | Therapist certification tags, gender-match rules, daily *Fatigue-Point Cap*, and weekly shift/break grid synced with HR-01. | `hr_shift_roster_assignment` |
| 105 | `SPA-11` | Local Health-Club & Thermal Membership Console | DRAWER | Manages monthly/annual local resident gym & thermal spa memberships, recurring billing, membership freeze rules, and turnstile access validity. | `crm_loyalty_member_tier` |
| 106 | `SPA-12` | Digital Spa Health Intake & Contraindication Consent Pad | DRAWER | Captures pre-treatment guest health questionnaire (pregnancy, blood pressure, skin allergies, pressure preference) and digital signature before session start. | `spa_health_intake_form` |
| 107 | `SPA-13` | Spa Service Menu, Resource Requirement & Buffer Configurator | DRAWER | Configures treatments, duration tiers, required cabin types, therapist skill/count requirements, mobile equipment locks, cleanup buffers, and back-bar product BOMs. | `spa_service_menu_item` |
| 108 | `GX-04` | Gender-Segregated / Mixed Facility Schedule & Turnstile Controller | WORKSPACE | Weekly timetable (Women-Only / Transition Sweep / Men-Only / Mixed), automated turnstile access rule push, T-10m alert, and attendant/supervisor *[Transition Sweep Completed]* sign-off. | `credential_media_pass` |

## Dept 12 — Medical Spa, Physical Therapy (FTR) & Health Tourism Coordination (4 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 109 | `SPA-02` | Cure Plan Scheduler, Thermal Safety Flag & HBYS Bridge | WORKSPACE | Multi-day recurring FTR/hydrotherapy session generator (pushed to SPA-01), high-temp thermal contraindication flag, and two-way patient sync with external certified HBYS. | `ftr_clinical_cure_session` |
| 110 | `SPA-03` | Physiotherapy & Hydrotherapy Session Execution Tablet | WORKSPACE | Daily patient queue, pre/post session vital-sign check (BP, HR), session completion sign-off, and automatic charge routing to the guest's Clinical Folio Window. | `ftr_clinical_cure_session` |
| 111 | `SPA-04` | International Health Tourism KDV Exemption & Unbundling Gate | DRAWER | 8-point documentary checklist (KDVK Art. 13/l, GİB Code 325), passport/entry-stamp upload, strict unbundling validator (keeping room/F&B on standard KDV windows), and approval lock for Logo / Mikro e-Fatura export. | `medical_insurance_gop_guarantee` |
| 112 | `SPA-04B` | Foreign Patient Insurance, Assistance & Guarantee-of-Payment (GOP) Tracker | DRAWER | Tracks international insurance/assistance company guarantees (GOP), pre-approvals, and co-pay splits. | `medical_insurance_gop_guarantee` |

## Dept 13 — Recreation, Kids Club, Adventure Park, Sports, Rentals & Entertainment (8 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 113 | `GX-02` | Multi-Tier Kids Club Custody, Allergy & Educator Ratio Console | WORKSPACE | Live age-tier headcount vs. staff ratio bar, child photo & severe allergy banner, authorized guardian gallery, and policy-toggled Guardian Wristband / Photo pick-up verification. | `kids_club_custody_session` |
| 114 | `GX-03` | Adventure Park & Activity Risk Acknowledgement Console | WORKSPACE | Activity slot capacity grid (Zipline, ATV, Climbing, Archery), participant weight/age check, and digital signature pad with automatic < 216 months Parent/Guardian Co-Signature gate. | `activity_risk_waiver_log` |
| 115 | `GX-05` | Daily Entertainment Schedule, Tournaments & Campus Trails Console | WORKSPACE | Daily activity/show publisher (pushes live to Guest App APP-01 & Smart TVs), animator shift roster, tournament bracket generator, and optional QR campus nature trail setup. | `recreation_activity_and_babysitting_schedule` |
| 116 | `GX-06` | Interactive VIP Cabana, Pavilion & Beach Sunbed Booking Map | WORKSPACE | Interactive map of pool/beach/thermal cabanas, dynamic day-rate pricing, villa complimentary inclusion matcher, and live Cabana F&B waiter call-button feed. | `recreation_rental_and_cabana_booking` |
| 117 | `GX-07` | Excursion Bus Seat-Map, Kumanya & Tour Concession Console | WORKSPACE | Coach seat picker (19/27/45 seats), automated kitchen box-lunch (Kumanya) order trigger, licensed TÜRSAB tour agency commission/manifest handoff, and driver return roll-call checklist. | `transport_shuttle_manifest` |
| 118 | `GX-09` | Bike, ATV & Sports Equipment Rental Shop Console | WORKSPACE | Guest wristband scan, serialized barcode checkout (Bikes, E-Bikes, ATVs, Helmets, Sports Gear), waiver verification link (GX-03), locker assignment, and checkout return alert. | `recreation_rental_and_cabana_booking` |
| 119 | `GX-15` | Sports Court, Tee-Time & Group Class Booking Grid | DRAWER | Books tennis/padel/basketball courts, football pitches, and group fitness classes using the shared multi-resource scheduling engine. | `recreation_rental_and_cabana_booking` |
| 120 | `GX-16` | Vetted Babysitting & Private Childcare Booking Console | DRAWER | Matches vetted educators/babysitters to in-room childcare requests, enforces age/sibling limits, logs parent contact instructions, and posts hourly charges to the guest folio. | `recreation_activity_and_babysitting_schedule` |

## Dept 14 — Procurement, Central Warehouse (WMS), Receiving & Cost Control (11 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 121 | `WMS-01A` | Departmental Purchase Requisition & Store Pull Request Console | WORKSPACE | Allows departments to request stock from the Central Warehouse (Store Transfer) or request external purchasing (Purchase Requisition) against budget pars. | `wms_requisition_header` |
| 122 | `WMS-01B` | Purchasing RFQ, 3-Quote Bid Matrix & Purchase Order (PO) Studio | WORKSPACE | Consolidates approved requisitions, collects supplier bids, normalizes cash vs. credit payment terms, and issues approved Purchase Orders. | `wms_rfq_bid_comparison` |
| 123 | `WMS-02` | Blind Receiving Dock, Cold-Chain & Lot Barcode Console | WORKSPACE | Supplier delivery queue, *policy-toggled Blind SKU list (PO quantities hidden)*, weight/count entry (scale or manual), core temperature log, and FEFO expiry (SKT) barcode printer. | `wms_blind_receiving_slip` |
| 124 | `WMS-03` | Automated 3-Way Match (PO <-> Receiving <-> e-İrsaliye / e-Fatura) | WORKSPACE | Side-by-side comparison of PO Price/Qty, Dock Count/Weight, and Supplier e-İrsaliye / e-Fatura; 1-click approval for *Logo / Mikro AP voucher export* or discrepancy claim (e-İade / Red). | `wms_three_way_match_voucher` |
| 125 | `WMS-04` | Multi-Depot FEFO Stock Ledger, Wine Bin & Inter-Depot Transfers | WORKSPACE | Multi-depot inventory matrix (Main Store, Cold Rooms, Wine Cellar Bins, Kitchens, Bars, HK, Spa, Technical), FEFO lot picking, par-level alerts, and inter-depot transfer slips. | `wms_depot_physical_lot` |
| 126 | `WMS-08` | Monthly Actual vs. Theoretical (AvT) Cost Variance & Staff Meal Workbench | WORKSPACE | Physical stock-take comparison against Theoretical usage (POS + Buffet + BEO + Waste + Staff Cafeteria Meals), unexplained shrinkage ranking by SKU/outlet, and period close export to Logo / Mikro. | `wms_stock_movement_ledger` |
| 127 | `WMS-09A` | Spoilage, Expiration & Equipment Breakage Write-Off Console | DRAWER | Logs expired/spoiled food lots and broken operating equipment with photo evidence and supervisor sign-off. | `wms_stock_movement_ledger` |
| 128 | `WMS-09B` | Return-to-Vendor (RTV) & Outbound e-İrsaliye Console | DRAWER | Processes damaged/rejected supplier goods, generates outbound Return e-İrsaliye / e-İade Faturası drafts, and deducts vendor balances. | `wms_stock_movement_ledger` |
| 129 | `WMS-11` | Item Master, UoM Conversions, Approved Vendors & Price Contracts | WORKSPACE | Manages SKU cards, multi-tier Unit-of-Measure conversions (Case -> Kg -> Portion), Logo / Mikro GL account mappings, vendor hygiene docs, and contracted price lists. | `wms_sku_master` |
| 130 | `WMS-12` | Mobile Handheld Stock-Take & Cycle-Count App | DRAWER | Offline-capable shelf barcode scanner and blind count entry app feeding directly into WMS-08 month-end and mid-month cycle counts. | `wms_cycle_count_and_market_list` |
| 131 | `WMS-13` | Daily Fresh Perishables Market List (Günlük Pazar Listesi) | DRAWER | Rapid daily ordering & 3-supplier quote sheet for fresh produce, fish, dairy, and bakery items with next-morning dock routing. | `wms_cycle_count_and_market_list` |

## Dept 15 — Deeded Timeshare (Devremülk), Vacation Club Sales & Condominium / HOA (Site Yönetimi) (14 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 132 | `TS-01` | 4D Fractional Deed Inventory & Period Calendar (Dönem Takvimi) Matrix | WORKSPACE | Visual Block -> Unit -> Annual Periods matrix, *Annual Period Calendar (Dönem Takvimi) with KMK Art. 59 >= 15-day deed validation, Maintenance Weeks (Bakım Haftası), 53rd-week rules & staggered Fri/Sat/Sun changeover days, integer-fraction share validator ($\sum \le 1.0$), and Tapu* parcel/permit registry. | `ts_period_calendar_master` |
| 133 | `TS-13` | OPC Lead Qualification, Tour Invitation & Gift Voucher Desk | DRAWER | Logs in-house/local tour prospects, schedules tour slots, issues tour attendance gift vouchers (Spa/Dining with *Marketing İkram cost-center & tax chargeback*), and tracks lead-to-tour conversion. | `ts_opc_lead_tour` |
| 134 | `TS-02` | Sales Tour Reception, Prospect Check-In & Rep Rotation (Çark) Lounge | WORKSPACE | Prospect arrival check-in, automated fair rep rotation wheel (Çark), live table timer, and T.O. closing manager call button. | `ts_opc_lead_tour` |
| 135 | `TS-03` | Statutory Contract & Pre-Information Generator (KMK vs. TKHK) | WORKSPACE | Legal instrument selector (with building permit & Decree 32 FX residency check), automated Pre-Information Form (Ön Bilgilendirme), acknowledgment capture, and *Dynamic 14-Day Cooling-Off Lock initialization*. | `timeshare_deed_contract` |
| 136 | `TS-04` | 14-Day Statutory Cooling-Off (Cayma) & Cancellation Tracker | WORKSPACE | Dynamic 14-day countdown queue (gated on 3 statutory document delivery proofs), 1-click zero-penalty withdrawal (including post-unlock Day-14 dispatch reversal), early wire refund trigger, and Day 15 payment unlock. | `timeshare_deed_contract` |
| 137 | `TS-14` | Post-Sale QA Verification Call, Rep Commission & Clawback Console | DRAWER | Post-signing buyer verification checklist, tiered sales rep/T.O. commission calculator (Accrued Unpaid -> Released post-Day-15), and automatic commission cancel/clawback on withdrawal or default. | `ts_qa_and_commission_ledger` |
| 138 | `TS-05` | Installment Schedule, Nama Yazılı Senet Vault & Bank Recall Console | WORKSPACE | Unlocks on Day 15+: down-payment collection, *TKHK Art. 4(5) 1-note-per-installment Nama Yazılı Senet printer*, TKHK Art. 19 acceleration guard, In Safe <-> Deposited at Bank custody tracker, and pre-protest bank recall alert when Logo REST API syncs a wire payment. | `promissory_senet_note` |
| 139 | `TS-06` | Owner Annual Usage Election, Split-Week & Guest Authorization Desk | WORKSPACE | Annual election selector (Full Stay, 3N+4N Split-Week, *Misafir Kullandırım Guest Authorization with KBS, Owner Day-Use [Günübirlik]*, ClubPoints, Rental Pool), Lock-Off assignment, and estate escrow hold. | `ts_annual_usage_election` |
| 140 | `TS-07` | Vacation Club Points (ClubPoints), Season Multipliers & Exchange Desk | DRAWER | Internal season/unit point valuation matrix, point banking/borrowing rules, cross-season reservation conversion, and external exchange (RCI / Interval) tracking. | `ts_club_points_ledger` |
| 141 | `TS-08A` | 634 KMK HOA Annual Operating Budget & Share Apportionment Studio | WORKSPACE | Builds annual site operating & reserve budgets, apportions dues by deeded fraction and land share (Arsa Payı), and tracks 7-day İşletme Projesi notification & finality (Kesinleşme). | `hoa_annual_budget_project` |
| 142 | `TS-08B` | HOA Aidat Billing, Delay Compensation & Arrears Collection Ledger | WORKSPACE | Dual-mode HOA billing (Non-KDV Aidat Makbuzu vs. Mgmt Co KDV e-Fatura), statutory KMK Art. 20 simple delay compensation calculator, Logo REST API bank collection sync, and policy-toggled check-in arrears prompt. | `hoa_aidat_installment_accrual` |
| 143 | `TS-10` | Owner Rental Pool (Kiralama Havuzu), Aidat Mahsup & Payout Console | WORKSPACE | Releases consigned owner weeks (with lock-date guard) into PMS-11 / CRS, deducts OTA commission + HK fee + management share + *mandate-authorized HOA Aidat / utility arrears (Aidat Mahsup)* + per-payee tax (Stopaj Detail vs. KDV Invoice), and exports payouts to Logo. | `rental_pool_consignment_payout` |
| 144 | `TS-11` | Title Deed Transfer (Tapu Devri), Secondary Resale & Encumbrance Desk | DRAWER | 4-gate transfer readiness checklist (Cooling-off passed, Installments cleared, 0.00 Aidat arrears, No stay conflict), WebTapu deed registration log, and Seller $\rightarrow$ Buyer share handover. | `ts_tapu_transfer_dossier` |
| 145 | `TS-12` | 634 KMK Art. 31 General Assembly Quorum, Proxy & Voting Tally Console | DRAWER | Attendance & proxy verifier enforcing statutory KMK Art. 31 voting caps (1/3 [33.33%] single-owner cap; max 2 proxies if $\le 40$ units; max 5% proxy cap if $> 40$ units) and paper-ballot resolution tallying. | `hoa_general_assembly_proxy_vote` |

## Dept 16 — Operational Finance, City Ledger (AR), Cost Allocation & Logo / Mikro Accounting Bridge (12 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 146 | `FIN-01` | USALI 12th Ed. Departmental P&L, TCMB FX & Logo REST API Sync Hub | WORKSPACE | Live *USALI 12th Ed. P&L (Schedules 1–16 + All-Inclusive) with source-folio drill-down, Daily TCMB FX Rate Manager, GL mapping table, idempotent operational voucher push (respecting Logo e-Defter period locks), and reverse Logo overhead/payroll/bank-collection pull*. | `finance_department_budget_target` |
| 147 | `FIN-02` | E-Document (e-Fatura, e-Arşiv, e-İrsaliye, e-Adisyon), Series & Multi-VKN Hub | WORKSPACE | *Gapless Fiscal Series Registry (per VKN × Edge/Cloud/Logo)*, Multi-VKN routing & 136 <-> 336 clearing, outbound/inbound e-document queue (exported to Logo with locked GİB ETTN), commercial 8-day Accept/Reject controls, and buyer e-İade matching. | `e_document_invoice` |
| 148 | `FIN-12` | General Cashier (Ana Kasa): House Floats, Shift Drop Verification & Bank Deposit | WORKSPACE | Reconciles daily blind cash/FX drops from Front Office (PMS-06-CLS) and F&B (FNB-07) against counted physical cash, tracks house floats, and generates daily bank deposit vouchers for Logo. | `cashier_shift_session` |
| 149 | `FIN-05` | City Ledger (AR) Aging, Batch Agency Billing & Kur Farkı Console | WORKSPACE | Agency/corporate credit-limit & aging buckets, *VUK 231/5 7-Day Batch Agency Invoicing (Toplu Acenta Faturası), consolidated B2C Muhtelif Müşteriler vs. 1:1 B2B Cari sync, inbound Logo REST API bank-wire settlement sync, and pro-rata tax FX Difference (Kur Farkı) e-Fatura calculator*. | `payment_card_preauth` |
| 150 | `FIN-12A` | Tour Operator & OTA Reconciliation (Acenta & OTA Mutabakat) & Commission Desk | WORKSPACE | Reconciles stayed reservations and EB advance deductions (PMS-14C) against Tour Operator monthly statements and *Global OTA / VCC Commission statements (including Foreign OTA Reverse-Charge KDV-2 calculation for Logo)*. | `fx_daily_exchange_rate` |
| 151 | `FIN-04` | Bank POS Valör Settlement Calendar & Chargeback Defense Studio | WORKSPACE | Tracks bank POS settlement release dates (Valör), audits bank MDR commission deductions, and generates 1-click *Chargeback Defense Evidence PDFs* (ID scan + KBS + lock read + 3DS proof). | `bank_pos_valor_settlement` |
| 152 | `FIN-13` | Operational AP Invoice Queue & Logo / Mikro Export Console | DRAWER | Queues verified 3-Way Matched supplier invoices (WMS-03), utility bills, and subcontractor progress certificates for approval and clean export into Logo / Mikro AP ledgers. | `city_ledger_ar_settlement` |
| 153 | `FIN-15` | Property Petty Cash (İş Avansı) & Staff Expense Claim Console | DRAWER | Tracks departmental petty-cash floats, receipt photo uploads, supervisor approvals, and expense voucher exports to Logo / Mikro. | `finance_petty_cash_voucher` |
| 154 | `FIN-09` | USALI Departmental Budget, Rolling Forecast & POR / PAR Studio | WORKSPACE | Departmental budget vs. actual vs. prior year matrix with automatic Per-Occupied-Room (POR) and Per-Available-Room (PAR) KPI ratios. | `finance_department_budget_target` |
| 155 | `FIN-16` | Management Contract Fee (Base / Incentive) & Owner Reporting Pack | DRAWER | Calculates hotel operator Base Fees (% of TRev), Incentive Fees (% of GOP/AGOP), and FF&E Reserve contributions; generates monthly ownership board packs. | `finance_management_fee_accrual` |
| 156 | `FIN-17` | Commercial Retail Tenant Leasing (Models A / B / C) & Clearing Console | WORKSPACE | Manages on-campus third-party shops/concessions: Model A (Independent VKN room-charge pass-through clearing), Model B (Consignment rev-share), and Model C (Minimum Guaranteed vs. % Turnover Rent + TS-09 utility billing). | `retail_tenant_lease_contract` |
| 157 | `FIN-03` | Operational Tax & Tourism Levy Summary Worksheet (Konaklama Vergisi & TGA) | DRAWER | Reconciles monthly operational revenue bases for KDV, Konaklama Vergisi, TGA Turizm Payı, and Rental Pool withholding to assist the accountant's filings in Logo / Mikro. | `statutory_tax_rate_schedule` |

## Dept 17 — Human Resources (HR), Workforce Planning, Timekeeping (Puantaj) & Staff Housing (Lojman) (12 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 158 | `HR-01` | Demand-Driven Shift Roster & Tourism Denkleştirme Guard | WORKSPACE | Weekly drag-and-drop shift planner, occupancy-based staffing demand bar, policy-toggled *4–6 Month Tourism Denkleştirme (Law 4857 Art. 63) / 11h rest / 7.5h night* alerts, and expired İSG certificate guard. | `hr_shift_roster_assignment` |
| 159 | `HR-02` | Time & Attendance (PDKS Puantaj) & Overtime Approval Console | WORKSPACE | Planned shift (HR-01) vs. actual turnstile clock-in/out comparison, late/absent exception queue, Denkleştirme hour bank ledger, and department-head overtime sign-off workflow. | `hr_shift_roster_assignment` |
| 160 | `HR-03A` | Monthly Payroll Input, Salary Advance (Avans) & Logo / Mikro Bordro Export | WORKSPACE | Locks monthly Puantaj regular/overtime/holiday hours, paid leaves, *Mid-Month Salary Advances (Maaş Avansı) & Payroll Deductions (Kesinti)*, and consolidated tips/commissions (HR-07); exports validated payroll batches into Logo / Mikro. | `hr_payroll_advance_garnishment` |
| 161 | `HR-03B` | USALI 12th Ed. Schedule 15 Departmental FTE & Labor Cost Analyzer | DRAWER | Converts worked hours and imported Logo / Mikro payroll cost summaries into *USALI Schedule 15 Full-Time Equivalent (FTE)* and Labor Cost Per Occupied Room metrics across all departments. | `hr_variable_earning_export_line` |
| 162 | `HR-09` | Seasonal Recruitment, Re-Hire Pool & Pre-Day-1 Onboarding Console | WORKSPACE | Tracks seasonal applicants, past-season returning staff ratings, document collection, and mandatory pre-shift SGK İşe Giriş verification gate. | `hr_recruitment_candidate` |
| 163 | `HR-10` | Digital Personnel File (Özlük Dosyası), Uniform Zimmet & Work Permits | DRAWER | Stores employee contracts, criminal/health records, foreign animator/therapist work-permit expiry alerts, and issued uniform/equipment custody (Zimmet). | `hr_employee_operational_card` |
| 164 | `HR-11` | Annual Leave, Shift-Off & Sick Leave (e-Rapor) Tracker | DRAWER | Tracks statutory annual leave accruals, public holiday credits, sick-leave reports, and department-head leave approvals. | `hr_leave_accrual_and_request` |
| 165 | `HR-04` | Staff Dormitory (Lojman) Bed Matrix & Shift Shuttle Counter | WORKSPACE | Building/Room/Bed map with *Day/Night Shift Roommate Clash Guard, room inspection log, and shift-change commuter bus (Servis*) headcount summary. | `hr_lojman_bed_assignment` |
| 166 | `HR-05` | Occupational Health & Safety (İSG Law 6331) & Certificate Tracker | WORKSPACE | Tracks mandatory certificates (Hygiene, Lifeguard, High-Work/Zipline, Boiler, First Aid), periodic health exams, and links to HR-01 scheduling guards. | `hr_isg_safety_certificate` |
| 167 | `HR-07` | Tip-Pool, Room-Upsell Incentive & Spa Commission Distribution Console | WORKSPACE | Consolidates PMS-01 paid upsell bonuses, SPA-06 treatment/retail commissions, and FNB-07 tip-pool points with *GROSS vs. NET_TO_GROSS (Netten Brüte)* earning tags for HR-03A and Logo / Mikro Bordro. | `hr_variable_earning_export_line` |
| 168 | `HR-12` | Employee Self-Service (ESS) & Micro-Training (LMS) Mobile App | DRAWER | Lets staff view weekly shifts (HR-01), shuttle times, leave balances, tip/commission statements, and short mobile SOP onboarding videos. | `hr_shift_roster_assignment` |
| 169 | `HR-08` | Employee Exit, Access Revocation & Asset Clearance Console | DRAWER | Parallel exit checklist: revokes IT/POS logins, deactivates staff door/turnstile badges (SEC-04), clears Lojman bed/keys, checks uniform returns, and notifies Logo / Mikro payroll. | `hr_exit_clearance_record` |

## Dept 18 — Guest, Member & Property Owner Self-Service Digital Channels (9 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 170 | `APP-01` | White-Label Resort Home, Interactive Campus Map & Valet Summon | WORKSPACE | Pre-arrival countdown, interactive campus map, daily entertainment schedule (from GX-05), WhatsApp/Chat concierge link (GX-01), and 1-tap *[Summon My Valet Car] (OPS-03B)*. | `cms_iptv_content_item` |
| 171 | `APP-02` | Mobile Express Pre-Check-In, ID Scan & Vehicle Plate Entry | WORKSPACE | Smartphone camera passport/ID scan, family companion details, digital registration signature, and vehicle license-plate entry for Main Gate (SEC-03) arrival recognition. | `cms_iptv_content_item` |
| 172 | `APP-03` | Digital Key, Live Multi-Window Folio & Parental Spend Controls | WORKSPACE | Optional BLE room key, real-time itemized folio viewer, and *Parent Control Sliders* to set or freeze children's wristband POS spending caps. | `cms_iptv_content_item` |
| 173 | `APP-04` | Timeshare (Devremülk) & Residence Owner Self-Service Portal | WORKSPACE | Annual election wizard (Stay, Split-Week, Misafir Kullandırım Guest Authorization, Owner Day-Use, ClubPoints, Rental Pool Consignment), live Rental Pool & Aidat Mahsup statement (TS-10), utility meter view (TS-09), and online Aidat payment (TS-08B). | `cms_iptv_content_item` |
| 174 | `APP-05` | Sub-Facility Slot Booking (Spa, Private Baths, Kids Club, Cabanas, Activities) | WORKSPACE | Live slot picker for Spa/Hammam (SPA-01), Private Family Baths (SPA-05), Kids Club pre-registration (GX-02), Cabana map selection (GX-06), Courts (GX-15), and digital activity consent (GX-03). | `cms_iptv_content_item` |
| 175 | `APP-06` | In-Room Dining, Cabana QR Ordering & Minimarket Delivery | WORKSPACE | Allergen-aware interactive menus (flagging dishes matching guest's PMS-09 severe allergies), order tracker (FNB-09), and 1-tap *[Clear My Room-Service Tray]*. | `cms_iptv_content_item` |
| 176 | `APP-08` | Mobile Express Check-Out, Invoice Download & Post-Stay Survey | DRAWER | 1-tap folio settlement (via saved card / 3DS), e-Arşiv / e-Fatura PDF download, and post-stay feedback form (feeds GX-10). | `cms_iptv_content_item` |
| 177 | `CMS-01` | Multilingual Guest App, QR Menu & Signage Content Studio (TR/EN/DE/RU/AR-RTL) | WORKSPACE | Manages translations, photos, outlet opening hours, dress codes, campus map pins, and announcements across the Guest App, QR menus, and digital signage. | `cms_iptv_content_item` |
| 178 | `KSK-01` | Self-Service Check-In Kiosk & Hospitality Smart TV (TV-01) API Adapter | DRAWER | Provides open self-service APIs and web views for lobby check-in/wristband kiosks and in-room Smart TV welcome/folio screens (with automated checkout privacy wipe). | `kiosk_terminal_fleet` |

## Dept 19 — Security, Life Safety, Gate Control & Resort Infirmary (Güvenlik & Revir) (7 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 179 | `SEC-01` | Security Incident, Accident, Witness & Insurance Claim Register | WORKSPACE | Structured incident intake (Time, Location, Persons Involved, Photos, Witness Statements, CCTV Clip Ref, Corrective Action) with restricted legal access. | `security_incident_and_patrol_log` |
| 180 | `SEC-02` | NFC/QR Guard Tour & Night Patrol Checkpoint Console | DRAWER | Guides guards through timed night patrol checkpoints across villa blocks, forest trails, thermal plant rooms, and perimeter fences; flags missed checkpoints. | `security_incident_and_patrol_log` |
| 181 | `SEC-03` | Main Gate Vehicle/ANPR, Visitor, Contractor & Supplier Access Console | WORKSPACE | Live arrival/owner plate lookup (with KVKK retention timer), visitor ID registration, contractor work-permit check (OPS-05-PTW), and delivery truck dock dispatch (WMS-02). | `main_gate_access_log` |
| 182 | `SEC-04` | Physical Master-Key Custody & Staff Badge Access Audit | DRAWER | Logs sign-out/return of physical grand-master keys, alerts on overdue keys, and executes instant staff badge revocation on employee exit (HR-08). | `security_incident_and_patrol_log` |
| 183 | `SEC-05` | Emergency Building Evacuation & Accessibility Muster Roster | WORKSPACE | 1-click live emergency muster list by Building/Floor showing checked-in guests, *guests requiring mobility/evacuation assistance*, Kids Club custody lists, and on-shift staff. | `security_incident_and_patrol_log` |
| 184 | `SEC-06` | Guest Safe-Deposit Box Custody Register | DRAWER | Tracks front-office safe-deposit box assignments, dual-key access logs, and checkout key return verification. | `security_incident_and_patrol_log` |
| 185 | `MED-01` | Resort Infirmary (Revir) First-Aid, Doctor Visit & Ambulance Log | WORKSPACE | Logs acute guest/staff first-aid visits, medical consumables, ambulance/hospital referrals, linked safety incidents (SEC-01), and doctor-visit folio/insurance billing. | `infirmary_and_muster_log` |

## Dept 20 — Commercial Marketing, Loyalty, Direct Digital Commerce & Property IT Operations (7 screens)

| # | Code | Screen Title | Type | What This Screen Is Made For | Live Data Binding |
|---:|---|---|---|---|---|
| 186 | `WEB-01` | Direct Internet Booking Engine (IBE) & Corporate Booking Portal | WORKSPACE | Family completed-month child age calculator, Lock-Off & package comparison, promo/corporate rate code unlock, add-on cart (Spa, Transfers), and 3D Secure bank installment checkout. | `web_booking_engine_config` |
| 187 | `WEB-02` | B2B Tour Operator & Travel Agency Extranet Portal (= SLS-03) | DRAWER | Lets contracted agencies book against their allotment (PMS-14B), view active SPO & Stop-Sale notices (PMS-14-SPO), and download reconciled proforma statements (FIN-12A). | `mkt_promo_code_campaign` |
| 188 | `WEB-03` | PCO Congress & Wedding Organizer Rooming-List Portal | DRAWER | Self-service portal for event organizers to upload/edit group rooming lists (feeding PMS-08), track block pickup, and review BEO event schedules (PMS-13B). | `web_booking_engine_config` |
| 189 | `MKT-01` | Guest & Owner Segmentation & İYS-Compliant Campaign Studio | WORKSPACE | Builds audience segments (by stay history, child ages, thermal/spa interest, Devremülk ownership), verifies Turkish *İYS (İleti Yönetim Sistemi)* opt-in consent, and sends WhatsApp/Email/SMS campaigns with direct attribution tracking. | `crm_cdp_rfm_segment` |
| 190 | `MKT-02` | Repeat-Guest Loyalty, Tier Recognition & Benefits Engine | WORKSPACE | Configures transient repeat-guest tiers (Silver, Gold, Platinum — separate from deeded ClubPoints), automatic recognition perks (late checkout, room upgrade, spa credit), and point redemption rules. | `crm_loyalty_member_tier` |
| 191 | `MKT-03` | Gift Card, Spa/Dining Voucher & Stored-Value Ledger | WORKSPACE | Issues digital/physical gift cards and experience vouchers (Spa Day, Romantic Dinner, Weekend Stay), tracks expiration & liability balances, and syncs redemptions to Logo / Mikro. | `gift_card_stored_value_voucher` |
| 192 | `MKT-04` | Pre-Arrival Upsell & Ancillary Merchandising Engine (+ APP-07) | WORKSPACE | Automatically sends pre-arrival (T-7d / T-2d) personalized offers for paid room upgrades, early check-in, airport transfers (GX-11), Private Family Baths (SPA-05), and VIP Cabanas (GX-06). | `crm_cdp_rfm_segment` |

## Standalone Sister Apps (Ports `:4101` – `:4103`, 14 routes)

| Port | Route | Screen Title | What This Screen Is Made For |
|---|---|---|---|
| `:4101` | `/pos` | Touch Table & Counter POS | Waiter/cashier 3-pane touch order entry, course firing, check splitting, and room/card settlement |
| `:4101` | `/kds` | Kitchen Display System (KDS) | Multi-station kitchen pass ticket queue, course pacing, and buffet pan replenishment |
| `:4102` | `/hk` | Staff Housekeeping Queue | Room attendant daily assigned rooms, effort credits, cleaning stage progression, and minibar logging |
| `:4102` | `/valet` | Bellboy & Valet Custody | Guest vehicle QR custody tickets, parking bay tracking, and buggy dispatch |
| `:4102` | `/pool-plant` | Thermal Pool Plant Telemetry | Live water chemistry (Cl, pH, ORP, temperature) and Ministry of Health basin compliance logging |
| `:4102` | `/maintenance` | Maintenance & CMMS Reporter | Mobile room defect reporting and OOO engineering work-order dispatch |
| `:4103` | `/` | Guest My Stay Home | Hero digital room key, stay overview KPIs, and quick concierge/spa shortcuts |
| `:4103` | `/guest` | Mobile Door Key & Requests | Digital room key activation/unlock and guest support ticket requests |
| `:4103` | `/thermal-spa` | Thermal Spa & Aile Banyosu | Private thermal bath & spa slot booking charged directly to stay folio |
| `:4103` | `/folio-checkout` | Live Stay Folio & Express Checkout | Real-time itemized stay balance review and contactless express checkout |
| `:4103` | `/owner-portal` | Devremülk Co-Owner Portal | Deeded timeshare ownership overview, land share, aidat balance, and tax statements |
| `:4103` | `/rci-exchange` | RCI Spacebank Week Exchange | Deposit annual deeded weeks into RCI exchange pool (Law 634 KMK >= 15-day validation) |
| `:4103` | `/general-assembly` | Co-Owner General Assembly Voting | Weighted deed-share voting on resort HOA resolutions |
| `:4103` | `/login` | Guest & Co-Owner Sign In | Unified PNR login for hotel guests and credential login for deeded co-owners |
