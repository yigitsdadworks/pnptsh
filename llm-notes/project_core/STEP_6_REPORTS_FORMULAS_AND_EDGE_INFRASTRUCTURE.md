# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 6: Complete 32 Report Family Formula Dictionary (`EXEC-08`), Offline Downtime Pack, Screen Keyboard/Touch Ergonomics & On-Site Edge Infrastructure Sizing

> **Architectural Scope of Step 6:**
> Completes the final operational and infrastructure specifications of the Panoptesh System Architecture:
> 1. **Mathematical Formulas, Columns & Filters for All 32 Departmental Report Families (`EXEC-08`)**
> 2. **The 15-Minute Auto-Cached Offline Downtime Report Pack (`Zero-Power / Zero-Network Continuity`)**
> 3. **Screen-Level Keyboard Hotkeys (`F1–F12`), Touch Gestures & UI State Standards (`129 Workspaces + 63 Drawers`)**
> 4. **On-Site Local Facility Edge Server Hardware Sizing, Campus VLAN Segregation & Disaster Recovery (`RPO < 60s, RTO < 3s`)**

---

## 1. Master Mathematical Formula & KPI Dictionary (`USALI 12th Ed. + Turkish Statutory`)

All reports in `EXEC-08` and dashboards in `EXEC-01A / EXEC-02 / FIN-01` evaluate KPIs using a single canonical formula library (`never computing conflicting numbers on different screens`):

### 1.1 Core Rooms, `TRevPAR` & `USALI 12th Ed.` Profitability Formulas
Let $U_{\text{phys}}$ be total physical rooms (`resolved to leaf units in Lock-Off DAG`), $U_{\text{OOO}}(d)$ be rooms in `OOO` status on business date $d$, and $RN_{\text{sold}}(d)$ be overnight paid + owner/comp room nights (**excluding** same-day *Günübirlik* Day-Use stays unless converted to overnight):
1. **Available Rooms ($U_{\text{avail}}$):**
   $$U_{\text{avail}}(d) = U_{\text{phys}} - U_{\text{OOO}}(d)$$
   *(Note: Temporary `OOS` rooms are NOT deducted from $U_{\text{avail}}$ per USALI 12th Revised Edition).*
2. **Occupancy % (`Occ %`):**
   $$\text{Occ \%}(d) = \frac{RN_{\text{sold}}(d)}{U_{\text{avail}}(d)} \times 100$$
3. **Average Daily Rate (`ADR` — Net of `KDV`, `Konaklama Vergisi` & Bundled Package F&B/Spa Allowances):**
   $$\text{ADR}(d) = \frac{\sum \text{Net Room Accommodation Revenue (`600.01`)}(d)}{RN_{\text{sold}}(d)}$$
4. **Revenue Per Available Room (`RevPAR`) & Total Revenue Per Available Room (`TRevPAR`):**
   $$\text{RevPAR}(d) = \frac{\text{Net Room Revenue}(d)}{U_{\text{avail}}(d)}, \qquad \text{TRevPAR}(d) = \frac{R_{\text{Rooms}} + R_{\text{F\&B}} + R_{\text{Thermal/AileBanyosu}} + R_{\text{Clinic}} + R_{\text{Recreation}} + R_{\text{DevremülkMgmt}}}{U_{\text{avail}}(d)}$$
5. **Gross Operating Profit (`GOP`) & `GOPPAR` (`Synced with Logo REST API`):**
   $$\text{GOP} = \sum_{i=1}^{4} \text{Dept Profit}_i - \sum_{j=5}^{9} \text{Undistributed Operating Expenses}_j \quad (\text{A\&G, IT, S\&M, POM, Utilities}), \qquad \text{GOPPAR} = \frac{\text{GOP}}{U_{\text{avail}}}$$

---

### 1.2 Turkish Statutory Tax & Tourism Levy Worksheet Formulas (`FIN-03`)
1. **Effective-Dated `6802 Art. 34` *Konaklama Vergisi* Base & Tax (`Read Dynamically from statutory_tax_rate_schedule`):**
   $$\text{Tax Base}_{\text{KV}}(d) = \sum_{\text{Bundled Stay Concepts}} (\text{Gross Package Price Excl. KDV}) - \text{Exempt Stays (Diplomatic / Student Dorm)}$$
   $$\text{Konaklama Vergisi}(d) = \text{Tax Base}_{\text{KV}}(d) \times r_{\text{KV}}(d), \quad \text{where } r_{\text{KV}}(d) = \begin{cases} 0.01 \ (1\%) & \text{if } d \le \text{2026-12-31 (Decree 11263)} \\ 0.02 \ (2\%) & \text{if } d \ge \text{2027-01-01} \end{cases}$$
2. **Gross-Bucket Foreign-Currency *Kur Farkı* `KDV` Decomposition (`3065 KDVK Art. 24/c`, `FIN-05`):**
   For an FX invoice whose original gross FX amounts by statutory `KDV` bucket $r \in \{0\%, 1\%, 10\%, 20\%\}$ are $G_{\text{FX},r}$ (`stored in city_ledger_ar_settlement.invoice_gross_fx_kdv01/10/20/00`, with $\sum_r G_{\text{FX},r} = A_{\text{FX}}$), settled at exchange rate $\text{FX}_{\text{pay}}$ vs. invoice-date rate $\text{FX}_{\text{inv}}$:
   $$\Delta_{\text{gross},r} = G_{\text{FX},r} \cdot (\text{FX}_{\text{pay}} - \text{FX}_{\text{inv}}), \qquad \text{KDV}_r(\Delta) = \text{ROUND}\!\left(\Delta_{\text{gross},r} - \frac{\Delta_{\text{gross},r}}{1 + r}, 2\right), \qquad \text{Net Base}_r(\Delta) = \Delta_{\text{gross},r} - \text{KDV}_r(\Delta)$$
   *(Computing directly from each original gross FX bucket $G_{\text{FX},r}$ guarantees exact internal-extraction `KDV` math across mixed `1% / 10% / 20% / 0%` multi-rate invoices).*
3. **`7183 Sayılı Kanun` & `7491 Sayılı Kanun Art. 67` `TGA` Tourism Promotion Levy (*Turizm Payı*, `0.50%` / *Binde Beş*):**
   Read dynamically from `statutory_tax_rate_schedule` (`tax_type_code = 'TGA_TURIZM_PAYI'`, `rate_percent = 0.5000%`, i.e., $r_{\text{TGA}}(d) = 0.005$):
   $$\text{TGA Base} = \text{Net Commercial Tourism Sales (`600`)} - \text{Passive Non-Tourism Lease Rent (`600.99`)} - \text{Sales Returns (`610`)} - \text{Sales Discounts (`611`)}$$
   $$\text{TGA Levy}(d) = \text{ROUND}\!\left(\text{TGA Base} \times r_{\text{TGA}}(d),\ 2\right) = 0.005 \times \text{TGA Base}$$

---

## 2. Complete Catalog of All 32 Departmental Report Families (`EXEC-08`)

Every report family in `EXEC-08` (`100% aligned 1:1 with Section 4.1 of FINAL_PRODUCT_OUTLINE.md`) supports date-range pickers, `MTD / YTD / STLY / Budget` comparison columns, `Seller VKN` & `Building Block` filters, and 1-click export to **PDF, Excel (`.xlsx`), CSV, and scheduled WhatsApp/Email briefing**:

| # | Family ID | Dept | Report Family Title & Included Sub-Reports | Core Columns, Groupings & Source Tables |
| :---: | :--- | :---: | :--- | :--- |
| `01` | **`RPT-EXEC-FLASH`** | `01` | **Daily Manager Flash & History/Forecast (*Günlük Yönetim Özeti*)** | Yesterday / MTD / YTD Actual vs. Budget vs. STLY for `Occ %, ADR, RevPAR, TRevPAR, GOPPAR, Buffet Covers, Aile Banyosu Turns, Cash vs. AR`, plus 30d History & 90d Forecast. (`night_audit_run_log`, `folio_ledger_entry`) |
| `02` | **`RPT-EXEC-AUDIT`** | `01` | **Overrides, Policy Toggles & Security Audit** | All `SUPERVISOR_PIN_OVERRIDE` events, manual rate overrides, `POST_FIRE_VOID`s, rebates, `EXEC-03` Maker-Checker approvals, and `EXEC-04C` policy changes with actor, authorizer & reason code. (`audit_trail_events`) |
| `03` | **`RPT-RMS-PACE`** | `02` | **Pickup, Pace, `STLY`, Channel Production & Lock-Off Yield** | Daily OTB rooms, ADR & revenue vs. STLY (`1d / 7d / 30d net pickup`), OTA vs. Direct net contribution, and Lock-Off `DAG` Bipartite Max-Flow coupled suite utilization (`LOCKED_BY_PARENT` vs. `LOCKED_BY_CHILD`). (`rms_pace_forecast_snapshot`, `unit_inventory_day_lock`) |
| `04` | **`RPT-RMS-PKG`** | `02` | **Package Allowance, Breakage & Tax Split** | Daily accrued vs. consumed vs. swept breakage allowances across `BB / HB / FB / AI / Cure` packages by USALI department & `KDV` bucket (`1%/10%/20%`), plus Completed-Month Child Bracket distribution (`0..215m`). (`package_allowance_ledger`, `rate_plan_child_age_bracket`) |
| `05` | **`RPT-CRS-CRO`** | `03` | **Call Center (`CRO`) Conversion & Deposit Aging** | Agent quotes sent, `3DS Pay-by-Link` opened/paid/expired funnel, pre-arrival deposit due list, waitlist conversion %, and agent commission attribution (`HR-07`). (`pay_by_link_intent`, `reservation_master`) |
| `06` | **`RPT-CRS-TO`** | `03` | **Tour Operator Voucher & *Fiyat Kontrol* Exceptions** | Voucher claimed net vs. Panoptesh 7-layer computed net, `EB` cutoff violations, child completed-month mismatches, unconfirmed XML queue, and post-cutoff name-swap alerts. (`to_voucher_price_check_queue`) |
| `07` | **`RPT-SLS-B2B`** | `04` | **Tour Operator Production, Allotment & `EB` Burn-Down** | Tour Operator room nights, ADR, release wash %, and `PMS-14C` Early Booking pre-season cash advance pool depletion by operator. (`b2b_allotment_daily_block`, `b2b_eb_advance_cash_pool`) |
| `08` | **`RPT-SLS-MICE`** | `04` | **Group Rooming, Free-Pax (`20+1`) & Banquet `BEO`** | Group pickup & master folio summary, Driver/Guide & `20+1` free-pax audit, per-event `BEO` hall rental, Guaranteed vs. Actual billed plates, recipe food cost (`WMS-05`), and casual labor cost (`SLS-02`). (`banquet_event_order_beo`) |
| `09` | **`RPT-FO-ARRDEP`** | `05` | **Arrivals, Departures, In-House & `KBS` Police/Jandarma** | Expected arrivals/departures, VIP & Owner arrival manifest, In-House guest roster with staggered sharer dates, Day-Use (*Günübirlik*) list, and dual `EGM / Jandarma KBS` `TRANSMITTED_ACK` reconciliation (`zero missing IDs`). (`reservation_master`, `reservation_stay_occupant`) |
| `10` | **`RPT-FO-CASH`** | `05` | **Cashier Shift Closure, `TCMB` FX & High-Balance** | Cashier shift closure & blind drop slip (`PMS-06-CLS`), `TCMB` FX purchase bordro, open `N`-Window folios exceeding credit limit, unauthed `VCC`s, and Pre-Paid Wristband / `250 TRY` offline escrow liability. (`cashier_shift_session`, `folio_window`, `credential_media_pass`) |
| `11` | **`RPT-FO-NA`** | `05` | **Night Audit Trial Balance & Morning Income Audit** | Complete `Debit == Credit` proof across Guest Ledger, City Ledger, and Deposit Ledger + `24/7` cutoff partition reconciliation, room rate variance report, and Morning Income Audit sign-off pack (`PMS-10-IA`). (`night_audit_run_log`) |
| `12` | **`RPT-CRM-GUEST`** | `06` | **VIP, Allergy, Repeat Guest & Service Recovery SLA** | Daily Severe Allergy, Anaphylaxis & Special Diet Roster, VIP/Honeymoon/Birthday amenity sheet, Day-1 pulse ratings (`GX-10`), service recovery SLA compliance %, and Do-Not-Rent blacklist audit. (`profile_allergy_flag`, `guest_concierge_request`) |
| `13` | **`RPT-OPS-BELL`** | `06` | **Bell Luggage Custody, Valet & Airport Transfer Manifest** | Average minutes from `VACANT_INSPECTED` to luggage delivery (`OPS-03A`), valet key-safe inventory, EV charging `kWh` billed, and `U-ETDS` airport shuttle passenger manifests. (`bell_luggage_custody_tag`, `transport_shuttle_manifest`, `transport_manifest_passenger`) |
| `14` | **`RPT-HK-DISPATCH`** | `07` | **Housekeeping Status, Effort Credits & `SLEEP/SKIP`** | Section attendant worksheet, completed effort credits vs. shift cap, average turnaround time by unit category, resolved `SLEEP / SKIP` discrepancies, and minibar consumption log. (`hk_room_cleaning_task`) |
| `15` | **`RPT-HK-DEMIRBAS`** | `07` | **Residence *Demirbaş*, Laundry Par & Loan Items** | Missing/broken *Demirbaş* claims on checkout, linen 3-Par stock levels, mend/rag write-offs, outsourced plant short-return diffs, and unreturned guest loan items. (`hk_demirbas_and_loan_custody`, `laundry_batch_and_valet_order`) |
| `16` | **`RPT-ENG-CMMS`** | `08` | **`CMMS` Work Orders, `OOO/OOS` Impact & Preventive Maint.** | Mean-time-to-repair (`MTTR`), revenue displaced by `OOO` holds, open/overdue work orders, and statutory elevator/boiler/fire PM compliance log. (`cmms_engineering_work_order`) |
| `17` | **`RPT-ENG-UTIL`** | `08` | **Energy/Water per Occupied Room, Sub-Meters & Legionella** | Daily `kWh`, `Sm³` gas, geothermal intake & water `Liters / POR` (`TGA/GSTC compliant`), `EPDK` cost-reflection utility sub-meter recoveries (`TS-09`), and loop-specific statutory Legionella & pool water logs. (`utility_sub_meter_reading`, `engineering_legionella_and_energy_log`) |
| `18` | **`RPT-FNB-POS`** | `09` | **Outlet `Z-Report`, Sales Mix & Payment Reconciliation** | Sales by meal period, waiter, PLU family & `KDV` rate (`1%/10%/20%`), `YN ÖKC` vs. Wristband vs. Room Charge, non-KDV `TIP_LIABILITY`, and meal-plan allowance vs. upsell revenue. (`pos_check_header`, `pos_check_line`) |
| `19` | **`RPT-FNB-COMP`** | `09` | **Voids, Officer Checks (*İç Tüketim*) & `AI` Cost-per-Guest** | Pre-Fire vs. Post-Fire Void & Waste report, internal *İkram* (`Müdüriyet & OPC Satış İkram`) cost-center chargebacks, All-Inclusive daily cost per guest (`FNB-13`), and bar shift open-bottle pour variance (`FNB-06`). (`buffet_pan_replenishment_log`, `bar_shift_bottle_count`) |
| `20` | **`RPT-CUL-KITCHEN`** | `10` | **Kitchen Prep Forecast, Butchery Yield & `HACCP`** | Tomorrow's forecasted prep & pull sheet, average course firing-to-bump time by KDS station (`pos_kds_ticket_state`), Kasavana-Smith menu matrix, `72h` *Şahit Numune* log, and carcass sub-cut yield %. (`butchery_carcass_breakdown`, `haccp_witness_sample_72h`) |
| `21` | **`RPT-SPA-OPS`** | `11` | **Spa Utilization, *Aile Banyoları* Turns & Commissions** | Cabin & *Aile Banyosu* utilization %, geothermal refill turnaround duration, therapist fatigue points & retail commission (`SPA-06`), local memberships (`SPA-12`), and unreturned bathrobes (`SPA-07`). (`spa_appointment_booking`, `spa_cabin_resource`, `spa_local_membership_contract`) |
| `22` | **`RPT-MED-CLINIC`** | `12` | **FTR Cure Completion & Health Tourism `KDV` Dossiers** | Completed cure sessions, insurer `GOP` aging, and the 8-point `0% KDV` (`Code 325`) statutory audit dossier list (`Passport, Foreign Entry Stamp/E-Ticket, Ministry Cert, Doctor Prescription, Treatment Log, FX/Foreign Card Proof`). (`ftr_clinical_cure_session`, `health_tourism_exemption_dossier`) |
| `23` | **`RPT-REC-KIDS`** | `13` | **Kids Club Custody, Waivers, Rentals & Excursions** | Peak child-to-educator ratios by age zone, Kids Club active custody & allergy roster, signed `< 216m` guardian waivers, Cabana occupancy, unreturned serialized bikes/ATVs, and excursion bus/*Kumanya* manifest. (`kids_club_custody_session`, `recreation_rental_and_cabana_booking`) |
| `24` | **`RPT-WMS-PROC`** | `14` | **Open Purchase Orders, Blind Receiving & 3-Way Match** | Requisition-to-PO status, NPV 3-quote supplier savings, blind receiving vs. PO weight/temp discrepancy log, blocked 3-way match exceptions, and `e-İrsaliye Yanıtı` log. (`wms_purchase_order`, `wms_three_way_match_voucher`) |
| `25` | **`RPT-WMS-AVT`** | `14` | **Multi-Depot Stock Valuation, `FEFO` Expiry & Monthly `AvT`** | Lots expiring within `7 / 15 / 30 days`, Monthly `Opening + Purchases - Closing vs. Theoretical BOM` (`AvT`) variance by SKU, separated Staff Cafeteria meal cost, Stewarding `OE` breakage (`WMS-10`), and `150 -> 740` `Logo` voucher preview. (`wms_depot_physical_lot`, `wms_stock_movement_ledger`, `stewarding_oe_breakage_log`) |
| `26` | **`RPT-TS-SALES`** | `15` | **Timeshare (*Devremülk*) Tour Funnel, Cooling-Off & *Senet* Vault** | OPC tour & rep rotation (*Çark*) conversion %, Notary/*WebTapu* execution pack status, contracts in 14-day cooling-off (`TS-04`), `CAYMA_AFTER_UNLOCK` reversals, and `TKHK Art. 4(5) / Art. 19` *Nama Yazılı Senet* custody & maturity aging. (`timeshare_deed_contract`, `promissory_senet_note`) |
| `27` | **`RPT-TS-HOA`** | `15` | ***Dönem Takvimi*, Rental Pool, *Aidat Mahsup* & `634 KMK` HOA** | Annual *Dönem Takvimi* & maintenance week occupancy, *Misafir Kullandırım* log, *İşletme Projesi* budget vs. actual, *Aidat* collection % & simple `5%/mo` delay comp, Assembly resolution votes (`TS-06`), and Rental Pool *Aidat Mahsup* & `GMSİ / Ticari` tax breakdown. (`hoa_aidat_installment_accrual`, `hoa_assembly_resolution_vote`, `rental_pool_consignment_payout`) |
| `28` | **`RPT-FIN-USALI`** | `16` | **USALI 12th Ed. Departmental P&Ls & `Logo / Mikro` Sync** | USALI 12th Ed. Summary P&L & Schedules `1–16` down to `GOP / GOPPAR`, 2-way `Logo REST API` push & reverse overhead/payroll pull reconciliation (`FIN-01`), month-end straddle accrual worksheet, and `Konaklama Vergisi / TGA (0.50%) / KDV-2` tax worksheets. (`folio_ledger_entry`, `logo_gl_mapping_matrix`) |
| `29` | **`RPT-FIN-AR`** | `16` | **City Ledger (`AR`) Aging, *Acenta Mutabakat* & *Kur Farkı*** | City Ledger aging (`30/60/90+`), Tour Operator statement reconciliation (*Acenta Mutabakat*), `VUK 231/5` 7-day batch invoice countdown, gross-bucket *Kur Farkı* register (`FIN-05`), and Bank POS *Valör* calendar. (`city_ledger_ar_settlement`, `agency_ota_statement_recon`) |
| `30` | **`RPT-HR-PUANTAJ`** | `17` | **Attendance (*Puantaj*), *Denkleştirme*, Advances & `Logo Bordro`** | USALI Schedule 15 `FTE` & labor cost %, `4m / 6m TİS` *Denkleştirme* hour banks, `270h` overtime cap alerts, `SGK / İSG / Work Permit` expiry alerts, Annual Leave liabilities (`HR-06`), and `GROSS | NET_TO_GROSS` variable pay export. (`hr_employee_operational_card`, `hr_leave_accrual_and_request`, `hr_variable_earning_export_line`) |
| `31` | **`RPT-SEC-SAFETY`** | `19` | **Emergency Muster Roster, Gate Logs & Infirmary (*Revir*)** | Live building muster status (`Priority 1 Mobility + Priority 2 Kids Club + Priority 3 Rooms/Staff`), unreturned `Kale` master cards, Safe-Deposit Box custody (`SEC-06`), gate truck log, and *Revir* clinical vitals, `SGK` occupational accident & GI cluster alerts. (`infirmary_and_muster_log`, `master_key_custody_audit`, `safe_deposit_box_custody`) |
| `32` | **`RPT-MKT-COMM`** | `20` | **Direct `IBE` Funnel, `İYS` Campaigns, Loyalty & Gift Cards** | Direct Booking (`WEB-01`) conversion funnel, Pre-Arrival Upsell merchandising (`MKT-04 / APP-07`) revenue, `İYS` consent & campaign ROI attribution (`MKT-01`), Repeat-Guest Loyalty tier liability (`MKT-02`), and Gift Card / Experience Voucher stored-value ledger (`MKT-03`). (`marketing_campaign_and_voucher`) |

---

### 2.1 The 15-Minute Auto-Cached Offline Downtime Report Pack (`EXEC-08 / SEC-05`)
Every **15 minutes**, a background worker on the Local Facility Edge Server generates a self-contained, encrypted **Offline Downtime Report Pack (`offline_pack_YYYYMMDD_HHMM.html.gz` + JSON)** and pushes it to the local `IndexedDB` storage of designated Reception, Duty Manager, Kitchen/Buffet, Housekeeping, Kids Club, and Security tablets.
* **Even if both Edge nodes lose power or the campus switch fails, staff can open the cached pack offline on any tablet or laptop and view/print all 6 life-safety & operational continuity packs:**
  1. **Emergency Accessibility & Kids Club Muster Roster (`SEC-05 / RPT-SEC-SAFETY`):** Every checked-in guest with mobility/evacuation flags (`by Building -> Floor -> Room`) and every child currently inside the Kids Club (`GX-02`) with parent phone numbers.
  2. **In-House Guest & Room Rack Snapshot (`PMS-01 / RPT-FO-ARRDEP`):** Occupied units, guest names, sharer departure dates, and board entitlements.
  3. **Today's Remaining Arrivals & Due-Out Departures (`PMS-03 / PMS-03-OUT`):** Including pre-allocated rooms and VIP notes.
  4. **In-House Folio Balance & Wristband Liability Summary (`PMS-05 / RPT-FO-CASH`):** Latest itemized balance per folio window (`W1..W8`) and pre-paid wristband balances so Front Desk can settle urgent departures manually during a total power blackout.
  5. **Housekeeping Room Condition Sheet (`OPS-01 / RPT-HK-DISPATCH`):** Latest `VACANT / OCCUPIED × DIRTY / CLEAN / INSPECTED` list by building block.
  6. **Daily Severe Allergy, Anaphylaxis & Special Diet Roster (`RPT-CRM-GUEST / RPT-REC-KIDS`):** Every in-house adult and child with a `SEVERE_ANAPHYLAXIS` or medical dietary flag (`profile_allergy_flag`) mapped to `Room # + Guest Name + Child Age + Kids Club Custody Status` so Kitchen, Buffet, and Kids Club teams never lose allergy visibility during an outage.

---

## 3. Screen-Level Keyboard Ergonomics, Touch Gestures & UI State Standards

To ensure receptionists and cashiers operate faster than on legacy desktop PMS apps without ever touching a mouse during peak arrival waves (`with cross-browser chord aliases where F3/F12 conflict with Chrome/Windows defaults`):

### 3.1 Global Reception & Cashiering Function-Key Bar (`F1–F12` + `Alt` Chords + `Cmd/Ctrl + K`)
| Shortcut | Global / Context Action | Target Screen / Drawer Opened |
| :--- | :--- | :--- |
| **`Cmd/Ctrl + K`** | **Global Command & Instant Guest/Room Jumper** | Type `#204`, `PNR`, `Plate 34ABC12`, or `Guest Name` to jump in `< 100 ms`. |
| **`F2` (`or Alt+N`)** | **New Walk-In / Fast Family Quote** | Opens `PMS-02` Fast-Quote with cursor focused on Arrival Date. |
| **`F3` (`or Alt+R`)** | **Room Rack (`Tape Chart`)** | Calls `e.preventDefault()` (`or uses Alt+R`) to focus `PMS-01` Interactive Hybrid & Lock-Off Tape Chart. |
| **`F4` (`or Alt+I`)** | **Express Check-In / Optical ID Scan** | Opens `PMS-03` and triggers `station-usb-bridge` Passport/`TCKK` scanner read. |
| **`F5` (`or Alt+K`)** | **Encode `Kale Kilit` Card / MIFARE Wristband** | Opens `PMS-04` Encoder Drawer (`via station-usb-bridge`) for the active stay. |
| **`F6` (`or Alt+F`)** | **Split Folio Studio (`W1..W8`)** | Opens `PMS-05` Multi-Window Folio for the active room. |
| **`F8` (`or Alt+C`)** | **Fiscal Cashiering & `GMP-3 YN ÖKC` Settlement** | Opens `PMS-06` Cashiering Drawer (`Enter` confirms exact balance tender). |
| **`F9` (`or Alt+O`)** | **Express Check-Out & `KBS` Exit** | Opens `PMS-03-OUT` Departure Console for the active room. |
| **`F10` (`or Alt+T`)** | **Log Concierge / Housekeeping / `CMMS` Ticket** | Opens `GX-01` / `OPS-05` quick-dispatch modal linked to current room. |
| **`F12` (`or Alt+S`)** | **Fast Staff Badge / 4-Digit PIN Switch** | Uses **`Alt+S`** (`or F12 in installed PWA kiosk mode`) to lock/switch the active terminal operator in `< 200 ms` without opening Chrome DevTools. |

---

## 4. On-Site Local Facility Edge Server Sizing, Network VLANs & Disaster Recovery

### 4.1 Recommended Hardware Specification for Narven (`2-Node Active/Passive HA Pair + Optional AI Sidecar Node C`)
* **Form Factor:** 2 $\times$ Compact 1U Rack Servers (`or Enterprise Mini-Servers installed in the Resort Server Room`) + 1 $\times$ 2U GPU Sidecar Server.
* **Tier-0 OLTP Core Nodes (`Node A Primary + Node B Hot Standby` — 100% Dedicated to Transactional Operations):**
  * **CPU:** 8-Core / 16-Thread Xeon E / Ryzen Pro (`>= 3.4 GHz`).
  * **Memory:** `64 GB ECC DDR5 RAM` (`32 GB allocated to PostgreSQL 16 shared_buffers/cache; entire 153-table operational dataset [1.16..1.24] fits 100% in RAM`).
  * **Storage:** `2 × 1 TB Enterprise NVMe SSD in Hardware/ZFS Mirror (RAID-1)` (`< 0.1 ms disk commit latency`).
  * **Power Continuity:** Connected to Resort Dual-Online UPS + Emergency Diesel Generator circuit (`minimum 4 hours local battery runtime for Edge Pair + Core PoE Switches`).
* **Dedicated AI & OLAP Sidecar Node (`Edge Node C` — Optional Intelligence Appliance):**
  * **Role:** Hosts local LLM inference (`vLLM` serving the 45 scoped Turkish tool schemas for AI Layer 1 Copilot), local OLAP historical engine (`ClickHouse 24.8 LTS` storing the 1-minute `fact_godview_state_1m` flight recorder ring and star schema), and mathematical solvers (`Google OR-Tools CP-SAT / MILP` for AI Layer 2 nightly sweeps: M01 housekeeping staging, M10 FEFO LP, M17 Denkleştirme, M19 buggy routing).
  * **Specifications:** 16 vCPU / 32-Thread Xeon / EPYC, `128 GB ECC RAM`, **1× NVIDIA L4 (24 GB VRAM) / RTX 4000 Ada (20 GB VRAM) GPU**, `2 × 2 TB Enterprise NVMe SSD`.
  * **Isolation Guarantee:** Reads asynchronously from Edge Node B (Hot Standby replica) under the strictly restricted read-only role `ai_copilot_ro`. If Edge Node C is powered down, experiences maintenance, or is not provisioned at a smaller boutique property, **Edge Node A & Node B suffer zero CPU/RAM impact**, and Tier-0 operations (`< 2 ms` check-in, POS, Turnstiles, and GMP-3 EFT-POS) run with 100% hardware isolation while AI Copilot tools cleanly return honest `MODEL_UNAVAILABLE`.

### 4.2 Campus Network VLAN Segregation
1. **`VLAN 10 (EDGE_CORE_SERVERS)`:** `10.10.0.10` (`Patroni Virtual IP`), `edge-api-server`, `edge-lan-hardware-service` (`Active/Active TCP/IP daemon for GMP-3 YN ÖKC, turnstiles, ESC/POS printers & ANPR`), `pci-tokenization-vault`.
2. **`VLAN 20 (STAFF_TERMINALS_AND_POS)`:** Front Desk & Spa PCs (`each running local station-usb-bridge for USB Kale Kilit card encoders, USB MIFARE DESFire EV3 wristband readers, and USB-HID Passport/TCKK OCR scanners`), `GMP-3 YN ÖKC` fiscal terminals, Kitchen KDS screens, Turnstile controllers, Main Gate ANPR (`isolated from guest traffic`).
3. **`VLAN 30 (GUEST_CAMPUS_WIFI)`:** Captive-portal authenticated via Law `5651` webhook; allowed to reach **only** port `443` of the Split-Horizon Ingress (`api.panoptesh.narven.com -> 10.10.0.10:443`, renewed automatically via Let's Encrypt `ACME DNS-01` public CA certificates) for Guest SuperApp (`APP-01..08`).

### 4.3 Backup, Recovery Point (`RPO`) & Recovery Time (`RTO`) Guarantees
* **Local Node Failure (`RTO < 3 Seconds, RPO = 0 Bytes Lost`):** `Node A` replicates PostgreSQL WAL synchronously to `Node B` over a dedicated 10GbE crossover link. If `Node A` fails, `Patroni + keepalived` shifts Virtual IP `10.10.0.10` to `Node B` in `< 3 seconds`.
* **Off-Site Cloud Disaster Backup (`RPO < 60 Seconds`):** Continuous `pgBackRest` encrypted WAL archiving (`AES-256`) streams to Turkish-region Object Storage (`plus daily immutable snapshots retained per VUK 5-year / TTK 10-year rules`).
