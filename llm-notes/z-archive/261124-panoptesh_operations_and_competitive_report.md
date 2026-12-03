# Panoptesh Hotel — Live System Catalog, Real-Life Operational Flows, Competitive Matrix & Operating System Layer Assessment

> [!IMPORTANT]
> **Verification Basis**: Single reused Hydrogen (`flash`) browser subagent (`fe77804c-980f-4876-81cf-b9e118d240f0`, host-verified across `http://127.0.0.1:4100`, `:4101`, `:4102`, `:4103`) executing **4 live phases** over all **192/192 `:4100` ERP screens** (129 `WORKSPACE` + 63 `DRAWER`), **`:4101` POS/KDS**, **`:4102` Staff Mobile PWA**, and **`:4103` Guest & Devremülk SuperApp** after Round 18 (`R18-1`..`R18-6`, `HEAD ab12530`).

---

## Part 1 — Executive Verification Verdict (Post-Round 18)

### 1.1 Live Browser Scorecard
| Surface | Total Audited | Live Primary PASS | Remaining Failures / Intentional Gates |
|---|---:|---:|---|
| **`:4100` Enterprise ERP (20 Depts)** | **192** | **187 (97.4%)** | **4 real primary failures** (`EXEC-01B`, `PMS-04`, `PMS-16`, `SEC-04`) + **1 intentional business gate** (`PMS-10` `409 NIGHT_AUDIT_PREFLIGHT_BLOCKED`) + **4 secondary button bugs** (`PMS-01` Lock-Off toggle, `SEC-01` Barrier Override, `FNB-01/02` bottom KDS buttons) |
| **`:4101` Touch POS & KDS** | **2 routes** (`/pos`, `/kds`) | **4/5 flows** | Add PLU (`200`), Fire Course (`200`), Bump Ticket (`200`), honest `503 GMP3_DEVICE_OFFLINE` error toast — **1 remaining bug**: Manager Void PIN `847291` returns `401 INVALID_MANAGER_PIN` |
| **`:4102` Staff Mobile PWA** | **4 routes** (`/hk`, `/valet`, `/pool-plant`, `/maintenance`) | **4/4 HTTP 200 & 4/4 RPC 200** | All 4 routes & mutations succeed; **UX gap**: `/valet` & `/pool-plant` still render the full combined screen body above the route banner, and `/maintenance` shares `/hk`'s body |
| **`:4103` Guest & Devremülk SuperApp** | **7 routes** (4 Guest + 3 Owner) | **6/7 flows** | Guest hero isolation (`PASS`), thermal bath booking (`200`/`409` GIST exclusion `PASS`), bottom-right toast clear of `Sign Out / Çıkış` (`PASS`), Owner Aidat Mahsup (`200 PASS`), Owner KMK Vote (`200 PASS`) — **1 remaining bug**: `/rci-exchange` embeds `DEED-KMK-AYDIN-303-P10` → `403 OWNER_IDOR_FORBIDDEN` (honest error toast) |

### 1.2 Exact Remaining Live Bugs (Zero Sugarcoating)
1. **`:4100` Drawer `SEC-04` (`400 VALIDATION_ERROR: actionType Required`)**: Round 18 stripped `actionType` as routing metadata globally in `portal-server.tsx`, which accidentally stripped `SEC-04`'s legitimate domain field named `actionType`.
2. **`:4100` Drawers `PMS-04` & `PMS-16` (`400 Validation Warning`)**: Default prefilled drawer form inputs do not satisfy one of their strict Zod field constraints.
3. **`:4100` `EXEC-01B` (`Return to Live`), `PMS-01` (`Toggle Lock-Off Partition (101 ↔ 102)`), `SEC-01` (`Open Barrier Gate (ANPR OVERRIDE)`)**: Button labels/attributes still miss exact `data-action` keys in `UI_ACTION_RPC_REGISTRY` → `UNREGISTERED_UI_ACTION`.
4. **`:4100` `FNB-01` / `FNB-02` bottom KDS controls (`404 ENDPOINT_NOT_FOUND`)**: The `:4100` embedded bridge forwarded to `kitchenCourseKds.advanceCourseFiring` instead of `kitchenCourseKds.firePosCourseToKds`.
5. **`:4103/rci-exchange` (`403 OWNER_IDOR_FORBIDDEN`)**: The RCI Spacebank card still renders `DEED-KMK-AYDIN-303-P10` instead of the logged-in owner's deed (`OWNER-DEMIR-01`).
6. **`:4101/pos` (`401 INVALID_MANAGER_PIN`)**: `POST /api/pos/void-or-comp-item` still rejects live PG GM PIN `847291` (hash/lookup mismatch between `StaffIamAuthenticator` and `TouchPosTerminalController`).
7. **Cosmetic/UX**: `FNB-07` ↔ `FNB-09` sidebar manifest labels are swapped vs rendered workspace titles; minor horizontal clipping on inline table buttons in `FNB-07`/`FNB-13` at `1114px` width; `:4102` `/valet`, `/pool-plant`, and `/maintenance` need top-level view isolation rather than appending banners below shared bodies.

---

## Part 2 — Complete Catalog of All Available Screens (4 Apps, 205 Total Surfaces)

### 2.1 Sister Applications (`:4101`, `:4102`, `:4103` — 13 Routes)
| App & Port | Route | Audience | What It Does | Key Interactive Controls | Live Status |
|---|---|---|---|---|---|
| **POS/KDS (`:4101`)** | `/pos` | Waiters, Bartenders, Cashiers | Touch table & counter POS with PLU grid, course pacing, split-check, MIFARE wristband tap, and GMP-3 ÖKC settlement. | Badge switcher (`F12`), table plan, PLU buttons (`PLU-101..108`), `Fire Course 1/2`, `Split by Seat/Item`, `Manager Void/Comp` (PIN), `Simulate Wristband Tap`, `Charge to Room Folio`, `Print ÖKC Fiscal Slip`. | **PARTIAL** (PLU/Fire `200`; ÖKC honest `503`; Void PIN `401`) |
| **POS/KDS (`:4101`)** | `/kds` | Kitchen Expo & Chefs | Course-paced multi-station kitchen display with SLA timers, 86'd alerts, and buffet pan depletion. | Station filters (`All`/`Hot Grill`/`Cold`/`Pastry`), `BUMP TICKET`, `Live KDS Status Ledger`, `FNB-04` buffet pacing. | **PASS** (`200`) |
| **Staff PWA (`:4102`)** | `/hk` | Room Attendants & Supervisors | Mobile room turnover queue (`DIRTY → CLEAN → INSPECTED`), minibar quick-tap, and *Demirbaş* checklist. | `Strip Bed & Linen`, `Cleaning Completed`, `Call Inspector`, `Mark INSPECTED`, Minibar `+1 Tap Add`. | **PASS** (`200`) |
| **Staff PWA (`:4102`)** | `/valet` | Bellboys & Valet | QR vehicle custody, bay allocation, key-safe hook, and curbside retrieval dispatch. | `Retrieve to Curb`, `Hand Keys`, Valet Dispatch form (`REQUESTED`/`DELIVERED`/`PARKED`). | **PASS** (`200`; UX shares body with pool-plant) |
| **Staff PWA (`:4102`)** | `/pool-plant` | Pool & Thermal Technicians | Geothermal water chemistry (`pH`, free chlorine, °C) and Legionella interlock clearance. | `Acknowledge & Clear Interlock`, `Log Statutory Pool Sample` (`POOL-THERMAL-MAIN`, `VIP-FAMILY`, `SEMI-OLYMPIC`). | **PASS** (`200`; UX shares body with valet) |
| **Staff PWA (`:4102`)** | `/maintenance` | Engineering / CMMS Techs | Mobile CMMS fault dispatch, preventive maintenance logging, and *Demirbaş* damage reporting. | `Dispatch CMMS Maintenance Work Order`, `Log Preventive Maintenance`, `Report Missing/Damaged Demirbaş`. | **PASS** (`200`; UX shares body with `/hk`) |
| **SuperApp (`:4103`)** | `/` | Guests & Co-Owners | Unified mobile concierge home (role-isolated hero: zero Devremülk copy for hotel guests). | Thermal bath quick booker, BLE key card, live folio preview, express checkout, PDF export. | **PASS** (`200`) |
| **SuperApp (`:4103`)** | `/guest` | Guests | Kale Kilit BLE v5.2 digital room key and mobile express pre-check-in with KBS gate. | `Mobile Check-In` (enforces TCKN/passport KBS check), BLE unlock trigger. | **PASS** (`200` / `400` KBS gate) |
| **SuperApp (`:4103`)** | `/thermal-spa` | Guests & Co-Owners | Private *Aile Banyosu* & VIP thermal cabana slot booking with PostgreSQL GIST double-booking lock. | `Book Slot & Charge to Room` across 3 thermal suites (`200` / `409` GIST exclusion). | **PASS** (`200` / `409`) |
| **SuperApp (`:4103`)** | `/folio-checkout` | Guests & Co-Owners | Itemized stay folio with card/wristband authorization attribution and 1-click e-Arşiv checkout. | `Download Folio PDF`, `1-Click Express Checkout & e-Arşiv Invoice`. | **PASS** (`200`) |
| **SuperApp (`:4103`)** | `/owner-portal` | Devremülk Co-Owners | Tapu deed summary, HOA *Aidat* ledger, Rental Pool 20% Stopaj *Mahsup*, and *Gider Pusulası*. | `Offset Aidat via Rental Pool (Mahsup)`, `Generate Gider Pusulası`, `Download Code 041 PDF`, Quick Vote. | **PASS** (`200`) |
| **SuperApp (`:4103`)** | `/rci-exchange` | Devremülk Co-Owners | Law 634 KMK Art. 59 15-day period RCI Spacebank week deposit & trading power. | `Deposit 15-Day Period into RCI Spacebank`. | **FAIL** (`403 OWNER_IDOR_FORBIDDEN` — wrong deed ID) |
| **SuperApp (`:4103`)** | `/general-assembly` | Devremülk Co-Owners | Law 634 KMK Art. 31 double-majority (Headcount + *Arsa Payı*) electronic general assembly ballot. | Agenda resolution `KABUL` / `RED` / `CEKIMSER` buttons. | **PASS** (`200`) |

### 2.2 Enterprise ERP (`:4100` — All 192 Canonical Screens Across 20 Departments)

#### Dept 1 — Executive Management, Platform Administration & Governance (`#1–#19`, 19 screens)
- **Workspaces (17)**: `EXEC-01A` (Morning Flash & flow-through KPIs), `EXEC-01B` (18-widget Live Campus Command Wall — *FAIL on `Return to Live`*), `EXEC-02` (USALI BI & scoped AI copilot), `EXEC-03` (Maker-Checker 2FA inbox), `EXEC-04A` (Tenant seat & shift-terminal admin), `EXEC-04B` (Composable sub-facility studio), `EXEC-04C` (Statutory policy toggles), `EXEC-05` (Cryptographic audit trail), `EXEC-06A` (Integration Hub: Logo/GİB/KBS/OTA outbox), `EXEC-07` (RBAC & field-masking designer), `EXEC-08` (Report center & offline downtime packs), `EXEC-09` (Multilingual template studio), `EXEC-10` (Legacy import & shadow cutover), `EXEC-11` (KVKK/VERBİS & crypto-shred), `EXEC-12` (Multi-property chain inheritance), `EXEC-14` (Master & reason codes), `OPS-00` (Digital shift logbook *Nöbet Defteri*).
- **Drawers (2)**: `EXEC-06B` (Hardware/outbox retry monitor), `EXEC-13` (Alert routing & SLA escalation matrix).
- **Interactions**: `Approve Proposal`, `2FA Approve/Reject`, `Verify Cryptographic Proof`, `Replay Failed Payloads`, `Execute Crypto-Shred`, `Download Executive Audit PDF`, `Apply Drawer Action` (**18/19 PASS**).

#### Dept 2 — Revenue Management (`RMS`), Pricing & Distribution (`#20–#29`, 10 screens)
- **Workspaces (5)**: `PMS-01-CFG` (Physical unit & Lock-Off DAG builder), `PMS-12` (RMS rate, CTA/CTD & hurdle matrix), `PMS-12-FC` (Demand forecast & STLY pace), `PMS-12-PKG` (Meal-plan & tax-unbundling studio), `PMS-11` (2-way Channel Manager & OTA mapping).
- **Drawers (5)**: `PMS-12-RTE` (Rate plans & day-use), `PMS-12-POL` (Cancellation/deposit/no-show policies), `PMS-12-CAL` (Season & event calendar), `PMS-12-GRP` (Group displacement evaluator), `PMS-12-AGE` (Contiguous child-age brackets).
- **Interactions**: `Publish BAR Hurdle`, `Toggle CTA/CTD`, `Recompute Topology DAG`, `Push Live Rates`, `Export RMS PDF`, drawer Zod forms (**10/10 PASS**).

#### Dept 3 — Central Reservations (`CRS`), TO Vouchers & Call Center (`CRO`) (`#30–#35`, 6 screens)
- **Workspaces (4)**: `PMS-02` (Fast-quote & child-rate search), `PMS-15` (Call Center CRO + 3D-Secure Pay-by-Link), `PMS-14-INB` (TO rooming-list & *Fiyat Kontrol* queue), `PMS-02-RES` (Master reservation & sharer workspace).
- **Drawers (2)**: `PMS-02-DEP` (Advance deposit wire-match), `PMS-02-WL` (Waitlist & duplicate resolver).
- **Interactions**: `Dispatch 3D-Secure Payment Link`, `Create Guaranteed CRS Reservation`, `Commit`/`Flag TO`, `Edit Profile & Sharers` modal, drawer submits (**6/6 PASS**).

#### Dept 4 — Corporate Sales, B2B Tour Operators, Groups & MICE (`#36–#45`, 10 screens)
- **Workspaces (5)**: `SLS-01` (B2B/MICE CRM & VKN credit audit), `PMS-14A` (TO contracts & Early-Booking tariffs), `PMS-08` (Group blocks & wash-factor), `PMS-13A` (MICE function diary & ballroom partitions), `PMS-13B` (BEO studio & redline kitchen broadcaster).
- **Drawers (5)**: `PMS-14B` (TO allotment pickup), `PMS-14C` (EB cash burn-down), `PMS-14-SPO` (SPO/stop-sale broadcaster), `PMS-14-CORP` (Corporate LRA/NLRA rates), `SLS-02` (Banquet floor ops & check).
- **Interactions**: `Run Fiyat Kontrol Audit`, `Download Proforma Audit PDF`, `Commit B2B Allotment / MICE BEO`, `Broadcast Redline Kitchen Diffs`, drawer submits (**10/10 PASS**).

#### Dept 5 — Front Office, Reception, Cashiering & Night Audit (`#46–#58`, 13 screens)
- **Workspaces (9)**: `PMS-01` (500+ unit Lock-Off Tape Chart — *Look-to-Book PASS, Lock-Off toggle FAIL*), `PMS-03` (`<45s` Express Check-In + MRZ + Kale Key), `PMS-03-OUT` (Express/mass departure), `PMS-05` (4-Window Multi-VKN Split Folio & Tender Settlement), `PMS-06-CLS` (Cashier shift blind drop), `PMS-07` (Mass turnover wave controller), `PMS-10` (13-stage online Night Audit — *intentional `409` preflight gate*), `PMS-10-IA` (Morning income audit), `PMS-17` (Wake-up, traces & locators).
- **Drawers (4)**: `PMS-04` (Wristband & Kale encoder — *FAIL 400*), `PMS-05-HIST` (Folio history & refunds), `PMS-06` (Split-tender & TCMB FX), `PMS-16` (Digital reg-card & queue-room — *FAIL 400*).
- **Interactions**: Look-to-Book / Payment / Split / Void / Profile modals, MRZ scan, Kale encode, Night Audit pipeline, Folio PDFs (**10/13 PASS**, 1 intentional `409`, 2 drawer `400`s).

#### Dept 6 — Concierge, Guest Relations (`CRM`), Bell Desk & Valet (`#59–#66`, 8 screens)
- **Workspaces (6)**: `PMS-09` (360° Golden Profile & merge), `GX-01` (Omnichannel concierge inbox), `GX-10` (In-stay comfort pulse & LQA recovery), `GX-11` (Airport transfers & shuttle scheduler), `OPS-03A` (4-stage barcode luggage custody), `OPS-03B` (Valet walk-around & EV bay console).
- **Drawers (2)**: `GX-12` (Lost & found custody), `GX-13` (VIP/honeymoon amenity board).
- **Interactions**: `Update Guest Trace / Profile` modal, `Merge Golden Profile`, `Bind NFC Wristband`, drawer submits (**8/8 PASS**).

#### Dept 7 — Housekeeping (`HK`), *Demirbaş* & Laundry (`#67–#73`, 7 screens)
- **Workspaces (3)**: `OPS-01` (HK supervisor effort-credit Gantt), `OPS-02` (Maid room execution, minibar & CMMS reporter), `OPS-04` (Industrial laundry & linen par tracker).
- **Drawers (4)**: `OPS-06` (Guest laundry/valet), `OPS-07` (Deep-clean & mattress-turn planner), `OPS-08` (Guest loan-item & baby gear custody), `OPS-09` (HK sections & credit configurator).
- **Interactions**: `Mark Room Inspected (Queue Ready)`, `Transition Room HK Stage`, Minibar `+1`, drawer submits (**7/7 PASS**).

#### Dept 8 — Technical Services (`CMMS`), Engineering, Utilities & Grounds (`#74–#81`, 8 screens)
- **Workspaces (4)**: `OPS-05` (CMMS work-orders & OOO/OOS interlocks), `OPS-05-PM` (Preventive maintenance calendar), `OPS-05-NRG` (Energy/water/thermal telemetry), `TS-09` (Apartment & retail sub-meter billing + 53rd-week block).
- **Drawers (4)**: `OPS-05-LEG` (Legionella & thermal shock log), `OPS-05-PTW` (Permit-to-Work safety gate), `OPS-05-FLT` (Shuttle & buggy fleet maintenance), `OPS-05-GRD` (Grounds, forest & pest planner).
- **Interactions**: `Dispatch Engineer / Clear Interlock`, CMMS/sub-meter RPC forms, drawer submits (**8/8 PASS**).

#### Dept 9 — Food & Beverage (`F&B`) Service, Bars, Room Service & Markets (`#82–#90`, 9 screens)
- **Workspaces (8)**: `FNB-01` (Multi-concept Touch POS), `FNB-10` (Restaurant host & à-la-carte quota), `FNB-03` (Minimarket/deli weighed POS), `FNB-06` (Bar stock & pour variance), `FNB-07` (In-Room Dining & villa buggy console), `FNB-09` (*Kapalı Sokaklar* commercial arcade leasing), `FNB-11` (POS menu/PLU/KDS routing configurator), `FNB-13` (AI/buffet cost-per-guest monitor).
- **Drawers (1)**: `FNB-12` (Outlet Z-Report, void/comp & internal consumption).
- **Interactions**: `Settle Check to Folio`, `Download Adisyon PDF`, `Track GPS`, `Dispatch Buggy`, drawer submit (**9/9 PASS** on primary; bottom KDS buttons on `FNB-01/02` hit `404`).

#### Dept 10 — Culinary, Kitchens, Butchery, Pastry & Stewarding (`#91–#97`, 7 screens)
- **Workspaces (7)**: `FNB-02` (Multi-station KDS & anaphylaxis guard), `WMS-10` (Forecast prep-list & warehouse pulls), `FNB-05` (Buffet GN pan & allergy clean-station), `WMS-05` (Nested recipe BOM & 14-allergen matrix), `WMS-06` (Butchery carcass yield & sub-cut costing), `WMS-07` (HACCP cold-room & 72h *Şahit Numune*), `FNB-14` (Stewarding OE par & breakage).
- **Interactions**: `Bump KDS Course`, `Dispatch Pull Requisitions`, `Execute Kitchen KDS / Butchery Yield RPC` (**7/7 PASS**).

#### Dept 11 — Wellness, Thermal Spa, Hammam & *Aile Banyoları* (`#98–#108`, 11 screens)
- **Workspaces (6)**: `SPA-01` (4D/5D Spa & Family Bath Gantt), `SPA-05` (*Aile Banyoları* 25m drain-clean-refill board), `SPA-06` (Spa retail & therapist commissions), `SPA-07` (Locker, towel & bathrobe custody), `SPA-10` (Therapist skill, gender-rule & fatigue roster), `GX-04` (Gender-segregated / mixed turnstile schedule).
- **Drawers (5)**: `SPA-08` (Basin water quality & lifeguard log), `SPA-09` (Multi-day cure progress), `SPA-11` (Local health-club membership), `SPA-12` (Digital contraindication intake pad), `SPA-13` (Service menu & turnaround buffers).
- **Interactions**: `Book 5D Spa Slot`, `Complete 25m Hydro-Sanitization Turnaround`, drawer submits (**11/11 PASS**).

#### Dept 12 — Medical Spa, Physical Therapy (`FTR`) & Health Tourism (`#109–#112`, 4 screens)
- **Workspaces (2)**: `SPA-02` (Cure plan scheduler & HBYS bridge), `SPA-03` (Physiotherapy & hydrotherapy execution tablet — *zero drawer overlap*).
- **Drawers (2)**: `SPA-04` (KDVK Art. 13/l 0% KDV Code 325 unbundling gate), `SPA-04B` (Foreign patient insurance & GOP tracker).
- **Interactions**: `Verify & Seal 0% KDV Code 325`, `Download FTR Clinical Dossier PDF`, drawer submits (**4/4 PASS**).

#### Dept 13 — Recreation, Kids Club, Adventure Park & Rentals (`#113–#120`, 8 screens)
- **Workspaces (6)**: `GX-02` (Kids Club custody & dual-custodian PIN), `GX-03` (Adventure park digital waivers), `GX-05` (Daily entertainment & trails), `GX-06` (Interactive VIP cabana/sunbed map), `GX-07` (Excursion bus & *Kumanya* console), `GX-09` (Bike/ATV/sports rental shop).
- **Drawers (2)**: `GX-15` (Sports court/class grid), `GX-16` (Vetted babysitting & liability waiver).
- **Interactions**: `Verify Dual-Custodian Pickup PIN`, `Download Custody & Waiver PDF`, `Sign on Tablet`, `Book Now`, drawer submits (**8/8 PASS**).

#### Dept 14 — Procurement, Central Warehouse (`WMS`), Receiving & Cost Control (`#121–#131`, 11 screens)
- **Workspaces (7)**: `WMS-01A` (Purchase requisitions & store pulls), `WMS-01B` (RFQ 3-quote bid matrix & PO studio), `WMS-02` (Blind receiving dock & `<4.0°C` cold-chain gate), `WMS-03` (3-way match PO ↔ Receiving ↔ e-İrsaliye/e-Fatura), `WMS-04` (Multi-depot FEFO ledger & transfers), `WMS-08` (Actual vs Theoretical shrinkage), `WMS-11` (Item master, 3-tier UoM & ATİK fixed assets).
- **Drawers (4)**: `WMS-09A` (Spoilage/breakage write-off), `WMS-09B` (Return-to-Vendor & outbound e-İrsaliye), `WMS-12` (Handheld cycle-count), `WMS-13` (*Günlük Pazar Listesi* perishables).
- **Interactions**: `Execute FEFO Lot Pick`, `Confirm Blind Dock Receiving`, `1-Click Issue PO`, `Export AP Voucher to Logo/Mikro`, drawer submits (**11/11 PASS**).

#### Dept 15 — Deeded Timeshare (*Devremülk*), Vacation Club & HOA (`#132–#145`, 14 screens)
- **Workspaces (9)**: `TS-01` (4D fractional deed & *Dönem Takvimi*), `TS-02` (Tour reception & *Çark* rep rotation), `TS-03` (KMK/TKHK contract & 14-day lock), `TS-04` (14-day *Cayma* zero-penalty cancellation), `TS-05` (*Nama Yazılı Senet* vault & recall), `TS-06` (Annual usage & guest certificates), `TS-08A` (Law 634 KMK HOA budget & *Arsa Payı*), `TS-08B` (*Aidat* billing & arrears), `TS-10` (Rental pool *Mahsup* & payouts).
- **Drawers (5)**: `TS-13` (OPC lead & tour vouchers), `TS-14` (Post-sale QA & clawback), `TS-07` (ClubPoints multipliers), `TS-11` (*Tapu Devri* secondary resale), `TS-12` (KMK Art. 31 General Assembly ballot).
- **Interactions**: `CALL T.O. CLOSER`, `Issue Statutory Contract`, `Process TKHK Art. 50 Cayma`, `Download Notary/Cayma PDF`, drawer submits (**14/14 PASS**).

#### Dept 16 — Operational Finance, City Ledger (`AR`) & `Logo / Mikro` Bridge (`#146–#157`, 12 screens)
- **Workspaces (8)**: `FIN-01` (USALI 12th Ed. P&L & multi-VKN GİB outbox), `FIN-02` (e-Document series & multi-VKN entities), `FIN-12` (*Ana Kasa* floats & bank batches), `FIN-05` (City Ledger AR & 3-date *Kur Farkı* 601/646/656), `FIN-12A` (*Acenta & OTA Mutabakat*), `FIN-04` (Bank Virtual POS/ÖKC *Valör* & Logo Tiger GL parity), `FIN-09` (USALI budgeting & POR/PAR), `FIN-17` (Commercial retail tenant leasing).
- **Drawers (4)**: `FIN-13` (AP export queue), `FIN-15` (Petty cash *İş Avansı*), `FIN-16` (Management contract fees), `FIN-03` (2% *Konaklama Vergisi* & 0.5% TGA worksheet).
- **Interactions**: `Retry GİB / Logo`, `Void Document`, `Download UBL-TR Invoice PDF`, `Dispatch Logo Tiger GL Voucher Batch`, drawer submits (**12/12 PASS**).

#### Dept 17 — Human Resources (`HR`), Timekeeping (*Puantaj*) & *Lojman* (`#158–#169`, 12 screens)
- **Workspaces (7)**: `HR-01` (Shift rosters, biometric PDKS & pre-shift SGK gate), `HR-02` (Law 4857 Art. 63 4-month *Denkleştirme*), `HR-03A` (Monthly *Puantaj* & Logo Bordro Plus / Mikro V16 export), `HR-09` (Seasonal recruitment & batch SGK *İşe Giriş*), `HR-04` (*Lojman* dormitory bed grid), `HR-05` (`İSG` Law 6331 safety certifications), `HR-07` (*Tronc* tip-pool & commissions).
- **Drawers (5)**: `HR-03B` (USALI Schedule 15 FTE/labor), `HR-10` (*Özlük Dosyası* & *Zimmet*), `HR-11` (Leave & `e-Rapor`), `HR-12` (ESS & micro-training LMS), `HR-08` (Exit clearance & badge/PIN revocation).
- **Interactions**: `Verify SGK & Clock-In Staff`, `Export to Logo Bordro Plus`, `Dispatch SGK İşe Giriş Batch`, `Dispatch Tronc to Payroll`, drawer submits (**12/12 PASS**).

#### Dept 18 — Guest, Member & Owner Digital Channels (`#170–#178`, 9 screens)
- **Workspaces (7)**: `APP-01` (Embedded SuperApp home), `APP-02` (Mobile pre-check-in & BLE key), `APP-03` (Digital key, folio & parental spend limits), `APP-04` (Embedded Devremülk owner portal), `APP-05` (Sub-facility slot booker), `APP-06` (In-room/cabana QR ordering), `CMS-01` (Multilingual TR/EN/DE/RU/AR-RTL app/IPTV CMS).
- **Drawers (2)**: `APP-08` (Mobile express checkout & survey), `KSK-01` (Self-service kiosk & Smart TV bridge).
- **Interactions**: Embedded SuperApp actions, PDF downloads, drawer submits (**9/9 PASS**).

#### Dept 19 — Security, Life Safety, Gate Control & Infirmary (`#179–#185`, 7 screens)
- **Workspaces (4)**: `SEC-01` (Security incidents, ANPR, dual KBS & muster roll — *`Open Barrier Gate` secondary button FAIL*), `SEC-03` (Main gate ANPR & patrol monitor), `SEC-05` (Emergency evacuation & accessibility muster), `MED-01` (Resort Infirmary *Revir*, narcotics double-lock & KDVK 13/l).
- **Drawers (3)**: `SEC-02` (NFC/QR guard tour checkpoints), `SEC-04` (Master-key custody — *FAIL 400 `actionType Required`*), `SEC-06` (Safe-deposit box custody).
- **Interactions**: `Verify Emergency Muster Roll & KBS`, `Download Muster Roll PDF`, `Verify Dual-Lock Count`, drawer submits (**6/7 PASS**).

#### Dept 20 — Commercial Marketing, Loyalty, Direct IBE & Property IT (`#186–#192`, 7 screens)
- **Workspaces (5)**: `WEB-01` (Direct IBE with completed-month child pricing & 3DS 2.2), `MKT-01` (RFM cohorts & İYS campaigns), `MKT-02` (Loyalty tiers & opt-outs), `MKT-03` (Gift cards & stored-value ledgers), `MKT-04` (Law 5651 TÜBİTAK Wi-Fi syslog & 4-VLAN monitor).
- **Drawers (2)**: `WEB-02` (B2B agency extranet), `WEB-03` (PCO congress/wedding rooming-list portal).
- **Interactions**: `Sync İYS Consent & Dispatch NPS Survey`, `Reserve Directly via APP-03`, drawer submits (**7/7 PASS**).

---

## Part 3 — Real-Life End-to-End Operational Flows

### Flow 1: Transient Family Guest Lifecycle (CRO/IBE → Check-In → Extras → 4-Window Multi-VKN Checkout → HK Turnover)
```mermaid
flowchart LR
  A["WEB-01 / PMS-15 / PMS-02\nLook-to-Book + Child-Month Pricing\n+ 3DS Pay-by-Link"] --> B["PMS-03 Front Desk\nMRZ/TCKK Scan + Dual KBS\n+ Kale DESFire Keycard/Wristband"]
  B --> C[":4103 SuperApp / :4101 POS\nThermal Bath (GIST Lock)\n+ POS Check + Wristband Auth"]
  C --> D["PMS-05 4-Window Split Folio\nW1 OpCo · W2 HOA · W3 Clinic · W4 Retail\n(1 Window = 1 Seller VKN)"]
  D --> E["FIN-01/02 GİB UBL-TR\ne-Fatura / e-Arşiv + 2% KV + 10% KDV\n+ Express Checkout"]
  E --> F[":4102 Staff PWA (/hk) & OPS-01\nDIRTY → CLEAN → INSPECTED\nRipples Ready to PMS-01 Tape Chart"]
```
- **What works live today**: Look-to-Book modal (`PMS-01`), 3DS & CRS booking (`PMS-15`), Express Check-In & MRZ route (`PMS-03`), live thermal bath booking with GIST overlap protection (`:4103`), POS PLU + KDS fire + bump (`:4101`), 4-window settlement modal (`PMS-05`), GİB retry/void/UBL-TR PDF (`FIN-01`), and HK status transition (`:4102/hk` & `OPS-01`).
- **Real-world gaps**: Physical GMP-3 ÖKC terminal on `10.10.0.10:4444` is offline in dev (honestly returns `503`), and `:4101` manager void PIN `847291` still needs fixing.

### Flow 2: Devremülk (Deeded Timeshare) & Condominium HOA Lifecycle (Law 6502 + Law 634 KMK)
```mermaid
flowchart LR
  A["TS-13 / TS-02\nOPC Lead + Çark Tour\n+ T.O. Closer"] --> B["TS-03 / TS-04 / TS-05\nKMK/TKHK Contract\n+ 14-Day Cayma Escrow\n+ Nama Yazılı Senet Vault"]
  B --> C["TS-08A / TS-08B / TS-12\nKMK Annual Budget (Arsa Payı)\n+ Aidat Billing\n+ Art. 31 Double-Majority Vote"]
  C --> D["TS-10 & :4103 /owner-portal\nRental Pool Revenue\n→ 20% Stopaj + Aidat Mahsup\n→ Code 041 Gider Pusulası PDF"]
  D --> E[":4103 /rci-exchange & TS-06\n15-Day Period Election\n/ Guest Certificate / RCI Deposit"]
```
- **What works live today**: All 14 ERP screens (`TS-01`..`TS-14`) pass `200`, `:4103 /owner-portal` Aidat Mahsup (`200`), and `:4103 /general-assembly` KMK Art. 31 voting (`200`).
- **Real-world gap**: `:4103 /rci-exchange` still sends another owner's deed ID (`403 OWNER_IDOR_FORBIDDEN`) and needs owner-deed hydration matching `/owner-portal`.

### Flow 3: Medical Spa, Physical Therapy (`FTR`) & International Health Tourism (KDVK Art. 13/l)
```mermaid
flowchart LR
  A["SPA-01 / SPA-05 / :4103\n5D Spa & Aile Banyosu Gantt\n+ 25m Hydro-Sanitization Buffer"] --> B["SPA-02 / SPA-03\nFTR Cure Plan + HBYS Sync\n+ Physio Session Execution"]
  B --> C["SPA-04 / SPA-04B / MED-01\n8-Point KDVK Art. 13/l Gate\n(Passport + ICD-10 + FX Proof)\n+ Strict Unbundling Lock"]
  C --> D["PMS-05 Window 3 (Clinic VKN)\n0% KDV Code 325 e-Fatura\n(Room/F&B kept on Standard KDV)"]
```
- **What works live today**: All 15 screens in Depts 11 & 12 (`SPA-01`..`SPA-13`, `GX-04`) pass `200`, `SPA-03` has zero drawer overlap, and `SPA-04` enforces strict 8-point documentary Zod validation.

### Flow 4: F&B, Purchasing, WMS & Statutory FinOps Lifecycle
```mermaid
flowchart LR
  A["WMS-01A / 01B\nKitchen Prep Pull\n→ 3-Quote RFQ → PO"] --> B["WMS-02 / 03\nBlind Dock (<4.0°C)\n+ 3-Way Match\n(PO ↔ Recv ↔ e-İrsaliye)"]
  B --> C["WMS-04 / 05 / 06\nFEFO Lot Pick\n+ Butchery Yield\n+ Nested Recipe BOM"]
  C --> D[":4101 POS & KDS\nTouch PLU → Course Fire\n→ KDS Bump → e-Adisyon"]
  D --> E["FIN-04 / 05 / PMS-10\nBank Valör + 3-Date TCMB Kur Farkı\n+ 13-Stage Night Audit\n→ Logo Tiger / Mikro GL"]
```
- **What works live today**: All 11 WMS screens (`WMS-01A`..`WMS-13`), all 7 Culinary screens, and all 12 Finance screens (`FIN-01`..`FIN-17`) pass `200`; `PMS-10` enforces its real `409 NIGHT_AUDIT_PREFLIGHT_BLOCKED` guard when open discrepancies/due-outs exist.

### Flow 5: Campus Operations, Engineering (`CMMS`), Security & HR Lifecycle
```mermaid
flowchart LR
  A["HR-01 / HR-09\nPre-Shift SGK Gate\n+ Law 4857 Denkleştirme\n+ Lojman / İSG"] --> B[":4102 Staff PWA\n/hk · /valet · /pool-plant · /maintenance"]
  B --> C["OPS-05 / OPS-05-LEG / TS-09\nCMMS OOO Interlock\n+ Legionella Thermal Shock\n+ Sub-Meter Billing"]
  C --> D["SEC-01 / 02 / 03 / 05\nANPR Gate + Guard Patrol\n+ Dual KBS + Emergency Muster"]
  D --> E["HR-03A / HR-07\nMonthly Puantaj + Tronc\n→ Logo Bordro Plus / Mikro V16"]
```
- **What works live today**: 12/12 HR screens, 8/8 Engineering screens, 6/7 Security screens (`SEC-04` drawer 400), and 4/4 `:4102` mobile routes pass `200`.

### Flow 6: Executive Governance & Multi-Property Oversight
- **Flow**: `EXEC-01A` Morning Flash → `EXEC-02` USALI BI & Scoped AI Copilot → `EXEC-03` Maker-Checker 2FA Dual Sign-Off → `EXEC-05` Immutable Audit Trail → `EXEC-06A/B` Integration Outbox → `EXEC-11` KVKK Crypto-Shred → `EXEC-12` Chain Inheritance.
- **What works live today**: 18/19 Dept 1 screens pass `200` (`EXEC-01B` `Return to Live` still `UNREGISTERED_UI_ACTION`).

---

## Part 4 — Competitive Landscape Matrix

Real resorts in Turkey (especially thermal + devremülk + medical/FTR campuses like Narven) normally stitch together **5 to 7 separate vendors** with fragile nightly CSV/API bridges. Here is how Panoptesh compares honestly against each major category:

| Operational Scenario | **Panoptesh** | **ElektraWeb** *(TR Leader)* | **Oracle Opera Cloud** | **Mews** | **Protel / Micros Simphony** | **Logo Tiger / Mikro** | **Timeshare / Apsiyon** | **HBYS (Meddata / Bizmed)** |
|---|---|---|---|---|---|---|---|---|
| **Core PMS, Tape Chart & Lock-Off DAG** | **Native** (500+ units, Lock-Off DAG, orthogonal FO×HK) | **Native** (Strong TR market fit) | **Native** (Enterprise gold standard) | **Native** (Modern cloud UX) | *Partner PMS* | Absent | Absent | Absent |
| **TR Fiscal: 4-VKN Split Folio, 2% KV, GİB UBL-TR, 3-Date Kur Farkı** | **Native** (1 Window = 1 VKN, Decree 11263, 601/646/656) | **Native** (Strong TR fiscal) | **Partial** (Requires TR localization partners) | **Partial** (Via TR fiscal middleware) | **Partial** (POS fiscal via partner) | **Native** (GL/Accounting side only) | Partial (HOA only) | Partial (Medical e-Fatura) |
| **Touch POS, Course KDS, e-Adisyon & GMP-3 ÖKC** | **Native** (`:4101` + live BOM/folio bridge) | **Native** (Built-in POS) | **Plugin** (Simphony separate product) | **Plugin** (Marketplace POS) | **Native** (Industry leader in F&B POS) | Absent | Absent | Absent |
| **Purchasing, Blind Receiving, FEFO WMS & Butchery Yield** | **Native** (11 screens, `<4°C` gate, 3-way match) | **Native** (Basic/Mid stock) | **Plugin** (Materials Control) | **Absent** (3rd-party only) | **Plugin** (MC / Inventory) | **Native** (Generic ERP WMS) | Absent | Absent |
| **5D Thermal Spa, *Aile Banyosu* 25m Turnaround & Gender Rules** | **Native** (GIST exclusion + 25m buffer) | **Partial** (Standard spa module) | **Plugin** (Nor1 / 3rd-party spa) | **Partial** (Bookable spaces) | **Absent** | Absent | Absent | Absent |
| **Medical FTR Clinic + KDVK Art. 13/l (Code 325) Unbundling** | **Native** (8-point gate + Window 3 isolation) | **Absent / Custom** | **Absent** | **Absent** | **Absent** | **Partial** (Manual tax code) | Absent | **Native** (Clinical only; no hotel folio) |
| **Devremülk (Law 6502 Cayma, Senet Vault, KMK Art. 31, Rental Pool Mahsup)** | **Native** (14 ERP screens + `:4103` Owner Portal) | **Partial** (Basic timeshare add-on) | **Absent** (Needs separate vacation-ownership suite) | **Absent** | **Absent** | **Partial** (Accounting only) | **Native** (Apsiyon = HOA only; RCI = exchange only) | Absent |
| **Guest & Owner SuperApp + BLE Digital Key + Wristband Attribution** | **Native** (`:4103`, role-isolated Guest/Owner) | **Partial** (Guest App; separate owner tools) | **Plugin** (3rd-party guest apps) | **Native** (Strong Guest Portal; no owner/timeshare) | **Absent** | Absent | **Partial** (Resident app only) | Absent |
| **CMMS, Legionella Interlocks, ANPR Security & SGK/Law 4857 HR** | **Native** (`:4102` + 27 ERP screens) | **Partial** (Basic HK/Tech; no Law 4857/ANPR) | **Plugin** (HotSOS / Knowcross / Kronos) | **Plugin** (Flexkeeping / Optii) | **Absent** | **Native** (Logo Bordro HR only) | **Partial** (Basic site tickets) | Absent |
| **Production Battle-Testing & Live Hardware Field Maturity** | **Alpha / Pre-Pilot** *(honest assessment)* | **Production Mature** (1000s of TR hotels) | **Production Mature** (Global enterprise) | **Production Mature** (Global cloud) | **Production Mature** (Global F&B) | **Production Mature** (TR ERP standard) | **Production Mature** | **Production Mature** |

**Key Competitive Takeaway**:
- **Architectural scope**: Panoptesh's biggest differentiator is **true single-database convergence** of **7 domains** that no single competitor unifies natively (PMS + Multi-VKN TR Fiscal + POS/KDS/WMS + 5D Thermal/Medical FTR KDVK 13/l + Law 6502/634 Devremülk/HOA + Staff PWA/CMMS/SGK + Guest/Owner SuperApp).
- **Where competitors still beat Panoptesh today**: Production field maturity, live certified GİB/KBS/bank/ÖKC integrator deployments at scale, and deeply bespoke per-screen visual polish (many Panoptesh department workspaces currently share standardized form shells rather than custom drag-and-drop canvases).

---

## Part 5 — Hospitality Operating System Layer Assessment (L1–L6)

```mermaid
flowchart TB
  L6["L6: Enterprise Production Ops, Observability & True E2E CI — 45% (Alpha)"]
  L5["L5: Live UI/UX & Interactive Surfaces (192 Screens + 3 Apps) — 82% (Functional Alpha)"]
  L4["L4: Cross-App Domain Workflows, Outbox & RBAC Plane — 90% (Strong)"]
  L3["L3: Turkish Statutory, Fiscal & Legal Compliance Engine — 92% (Differentiator)"]
  L2["L2: Edge, Hardware & IoT Drivers (Kale, GMP-3, MRZ, Modbus) — 65% (Protocol-Ready, Uncommissioned)"]
  L1["L1: Kernel, Double-Entry Ledger & Relational PG Plane (154 Tables) — 95% (Solid Core)"]
  L1 --> L2 --> L3 --> L4 --> L5 --> L6
```

| OS Layer | Maturity | What Is Genuinely Built & Verified | Honest Remaining Gaps Before Real Hotel Pilot |
|---|---:|---|---|
| **L1 — Kernel, Ledger & Relational DB Plane** | **95%** | Live PostgreSQL 17 with **154 canonical tables**, 12 CHECK constraints, double-entry ledger trigger (`imbalanced_ledger_dates=0`), GIST exclusion constraints, `Decimal` exact money/tax math, zero JSONB state fallbacks, **75/75** zero-fallback security gates. | Load/concurrency stress testing (500-room peak Friday check-in + simultaneous POS/KDS rush), automated PG PITR backup/restore drills. |
| **L2 — Edge, Hardware & IoT Plane** | **65%** | Real protocol implementations for Kale DESFire EV3 (`PC/SC` batch APDUs), GMP-3 ÖKC TCP framing, ICAO 9303 MRZ parser, Modbus TCP multi-register writes, PCI tokenization vault, Law 5651 syslog. | Zero physical hotel hardware field commissioning yet (e.g. live Beko/Ingenico GMP-3 ÖKC on LAN, real Kale encoder USB dongle, real ANPR camera webhook). |
| **L3 — Turkish Statutory, Fiscal & Legal Plane** | **92%** | 4-VKN folio window separation, Decree 11263 KV, KDVK Art. 13/l Code 325 8-point unbundling, 3-date TCMB Kur Farkı (601/646/656), Law 634 KMK Art. 31 Arsa Payı voting, Law 6502 14-day Cayma, Code 041 Gider Pusulası, SGK pre-shift gate, KVKK crypto-shred. | Live sandbox/production certification with a real Turkish GİB Özel Entegratör, Emniyet/Jandarma KBS SOAP endpoints, and live Logo/Mikro customer DBs. |
| **L4 — Cross-App Domain Workflows & Auth/RBAC** | **90%** | Fail-closed RBAC across tRPC + REST/Workflow/Saga dispatchers, scrypt/PBKDF2 auth, Guest PNR & Owner credential isolation, 100% `UI_ACTION_RPC_REGISTRY` ↔ `DOMAIN_ROUTER_REGISTRY` binding, transactional outbox worker, SSE event replay. | Fix the remaining `:4101` void PIN lookup (`401`), `:4103/rci-exchange` deed hydration (`403`), and `:4100` embedded KDS bridge procedure name (`404`). |
| **L5 — Live UI/UX & Interactive Surfaces** | **82%** | **187/192 (97.4%)** ERP screens + 4/4 `:4102` + 6/7 `:4103` + 4/5 `:4101` flows verified live in Hydrogen browser with honest error toasts and zero silent green-toast lies. | Fix the 4 remaining ERP primary failures (`EXEC-01B`, `PMS-04`, `PMS-16`, `SEC-04`), 2 unregistered secondary buttons (`PMS-01`, `SEC-01`), `FNB-07`/`09` label swap, `:4102` view separation, and upgrade shared dept form shells into bespoke interactive canvases (drag-and-drop Gantt, live table maps). |
| **L6 — Production Readiness & True E2E Testing** | **45%** | Strong unit/integration suites (`portal-server`, `superapp`, `pos-kds`, `staff-mobile-pwa`) and static gate audit (`75/75`). | **Missing true browser E2E CI**: we need real headless-browser E2E suites that execute multi-step user journeys (e.g. Guest books bath on `:4103` → appears on `PMS-05` on `:4100` → checked out → verified in PG `folio_ledger_entry`), plus TLS/reverse-proxy/metrics/alerting deployment scripts. |
