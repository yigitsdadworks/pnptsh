# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 6: Complete 32 Report Family Formula Dictionary (`EXEC-08`), Offline Downtime Pack, Screen Keyboard/Touch Ergonomics & On-Site Edge Infrastructure Sizing

> **Architectural Scope of Step 6:**
> Completes the final operational and infrastructure specifications of the Panoptes System Architecture:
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
1. **Effective-Dated `6802 Art. 34` *Konaklama Vergisi* Base & Tax:**
   $$\text{Tax Base}_{\text{KV}}(d) = \sum_{\text{Bundled Stay Concepts}} (\text{Gross Package Price Excl. KDV}) - \text{Exempt Stays (Diplomatic / Student Dorm)}$$
   $$\text{Konaklama Vergisi}(d) = \text{Tax Base}_{\text{KV}}(d) \times r_{\text{KV}}(d), \quad \text{where } r_{\text{KV}}(d) = \begin{cases} 0.01 \ (1\%) & \text{if } d \le \text{2026-12-31 (Decree 11263)} \\ 0.02 \ (2\%) & \text{if } d \ge \text{2027-01-01} \end{cases}$$
2. **Pro-Rata Foreign-Currency *Kur Farkı* `KDV` Decomposition (`3065 KDVK Art. 24/c`, `FIN-05`):**
   For an invoice settled with exchange-rate difference $\Delta_{\text{gross,TRY}} = A_{\text{FX}} \cdot (\text{FX}_{\text{pay}} - \text{FX}_{\text{inv}})$ where the original invoice comprised net shares $w_{10}, w_{20}, w_{0}$ (`with` $w_{10} + w_{20} + w_{0} = 1$):
   $$\text{KDV}_{10}(\Delta) = (w_{10} \cdot \Delta_{\text{gross,TRY}}) - \frac{w_{10} \cdot \Delta_{\text{gross,TRY}}}{1.10}, \qquad \text{KDV}_{20}(\Delta) = (w_{20} \cdot \Delta_{\text{gross,TRY}}) - \frac{w_{20} \cdot \Delta_{\text{gross,TRY}}}{1.20}, \qquad \text{KDV}_{0}(\Delta) = 0$$
3. **`7183 Sayılı Kanun` `TGA` Tourism Promotion Levy (*Turizm Payı*, `0.075%`):**
   $$\text{TGA Base} = \text{Net Commercial Operating Sales (`600`)} - \text{Sales Returns (`610`)} - \text{Sales Discounts (`611`)}, \qquad \text{TGA Levy} = 0.00075 \times \text{TGA Base}$$

---

## 2. Complete Catalog of All 32 Departmental Report Families (`EXEC-08`)

Every report family in `EXEC-08` supports date-range pickers, `MTD / YTD / STLY / Budget` comparison columns, `Seller VKN` & `Building Block` filters, and 1-click export to **PDF, Excel (`.xlsx`), CSV, and scheduled WhatsApp/Email briefing**:

| Family ID | Dept | Report Family Title & Included Sub-Reports | Core Columns, Groupings & Source Tables |
| :--- | :---: | :--- | :--- |
| **`RPT-EXEC-01`** | `01` | **GM Morning Flash (*Günlük Yönetim Özeti*)** | Yesterday / MTD / YTD Actual vs. Budget vs. STLY for `Occ %, ADR, RevPAR, TRevPAR, GOPPAR, Buffet Covers, Aile Banyosu Turns, Cash vs. AR`. (`night_audit_run_log`, `folio_ledger_entry`) |
| **`RPT-EXEC-02`** | `01` | **Immutable Override, Void & Policy Exception Audit** | All `SUPERVISOR_PIN_OVERRIDE` events, manual rate overrides, `POST_FIRE_VOID`s, rebates, and `EXEC-03` Maker-Checker approvals with actor, authorizer & reason code. (`audit_trail_events`) |
| **`RPT-RMS-01`** | `02` | **365-Day On-The-Books (`OTB`) Pickup & `STLY` Pace** | Daily OTB rooms, ADR, and revenue vs. STLY as-of-same-lead-day (`1d / 7d / 30d net pickup`) by segment and room category. (`rms_pace_forecast_snapshot`) |
| **`RPT-RMS-02`** | `02` | **Lock-Off `DAG` Effective Availability & Displacement** | Physical count, `LOCKED_BY_PARENT`, `LOCKED_BY_CHILD`, Bipartite Max-Flow coupled suite sellable count, and paid upsell conversion. (`unit_inventory_day_lock`) |
| **`RPT-RMS-03`** | `02` | **Package Allowance Consumption & Breakage Report** | Daily accrued vs. consumed vs. swept breakage allowances across `BB / HB / FB / AI / Cure` packages by USALI department & `KDV` bucket. (`package_allowance_ledger`) |
| **`RPT-CRS-01`** | `03` | **Call Center (`CRO`) Agent Conversion & `Pay-by-Link` Funnel** | Quotes sent, `3DS Pay-by-Link` opened/paid/expired, option hold conversion %, agent revenue & commission (`HR-07`). (`pay_by_link_intent`) |
| **`RPT-CRS-02`** | `03` | **Tour Operator *Fiyat Kontrol* Discrepancy Register** | Voucher claimed net vs. Panoptes 7-layer computed net, `EB` cutoff violations, child completed-month mismatches, and agency claim status. (`to_voucher_price_check_queue`) |
| **`RPT-MICE-01`** | `04` | **B2B Tour Operator Production, Allotment Pickup & `EB` Burn-Down** | Room nights, ADR, release wash %, and `PMS-14C` Early Booking pre-season cash advance pool depletion by operator. (`b2b_allotment_daily_block`, `b2b_eb_advance_cash_pool`) |
| **`RPT-MICE-02`** | `04` | **Banquet `BEO` Guaranteed vs. Actual Cover & Margin Sheet** | Per-event hall rental, DDR package revenue, Guaranteed vs. Actual billed plates, recipe food cost (`WMS-05`), and casual labor cost (`SLS-02`). (`banquet_event_order_beo`) |
| **`RPT-PMS-01`** | `05` | **Arrivals, Departures, In-House, VIP & Day-Use (*Günübirlik*)** | Full guest roster with room/villa #, staggered sharer dates, child ages in months, VIP tier, allergies, and Queue-Room priority. (`reservation_master`, `reservation_stay_occupant`) |
| **`RPT-PMS-02`** | `05` | **High-Balance In-House Folio & Credit-Limit Report** | Open `N`-Window folios exceeding house credit limit, unauthed `VCC`s, and pending post-checkout `LATE_CHARGE` items. (`folio_window`, `folio_ledger_entry`) |
| **`RPT-PMS-03`** | `05` | **Night Audit Trial Balance & Journal Proof (*Gece Raporu*)** | Complete `Debit == Credit` proof across Guest Ledger, City Ledger, and Deposit Ledger + `24/7` cutoff partition reconciliation. (`night_audit_run_log`) |
| **`RPT-PMS-04`** | `05` | **Statutory `EGM / Jandarma KBS` Transmission Reconciliation** | Compares physically checked-in occupants (`PMS-01`) + *Misafir Kullandırım* guests against `KBS` `TRANSMITTED_ACK` receipts (`zero missing IDs`). (`reservation_stay_occupant`) |
| **`RPT-GUEST-01`** | `06` | **In-Stay Pulse (`GX-10`), Service Recovery & SLA Scorecard** | Day-1 pulse ratings, service recovery tickets resolved before checkout, Concierge SLA compliance %, and Lost & Found custody aging. (`guest_concierge_request`, `lost_and_found_item`) |
| **`RPT-GUEST-02`** | `06` | **Bell Desk Turnover Latency, Valet & Airport Transfer Manifest** | Average minutes from `VACANT_INSPECTED` to luggage delivery (`OPS-03A`), EV charging `kWh` billed, and `U-ETDS` shuttle manifests. (`bell_luggage_custody_tag`, `transport_shuttle_manifest`) |
| **`RPT-HK-01`** | `07` | **Housekeeping Effort-Credit Productivity & `SLEEP / SKIP` Log** | Attendant completed credits vs. shift cap, average turnaround time by unit category, and resolved `SLEEP / SKIP` discrepancies. (`hk_room_cleaning_task`) |
| **`RPT-HK-02`** | `07` | **Residence *Demirbaş* Damage & Industrial Laundry Par Report** | Missing/broken *Demirbaş* claims on checkout, linen 3-Par stock levels, mend/rag write-offs, and outsourced plant short-return diffs. (`hk_demirbas_and_loan_custody`, `laundry_batch_and_valet_order`) |
| **`RPT-CMMS-01`** | `08` | **`CMMS` Work-Order SLA, `OOO` Room-Night Loss & Statutory `PM`s** | Mean-time-to-repair (`MTTR`), revenue displaced by `OOO` holds, upcoming statutory boiler/elevator inspection expiries, and Legionella loop logs. (`cmms_engineering_work_order`, `engineering_legionella_and_energy_log`) |
| **`RPT-CMMS-02`** | `08` | **ESG Energy/Water Per-Occupied-Room (`POR`) & `TS-09` Sub-Meters** | Daily `kWh`, `Sm³` gas, geothermal intake, and water `Liters / POR` (`TGA/GSTC compliant`), plus `EPDK` cost-reflection utility sub-meter recoveries. (`utility_sub_meter_reading`) |
| **`RPT-FNB-01`** | `09` | **Outlet Z-Report, Meal-Plan Drawdown & *İkram* Chargeback** | Sales by meal period, waiter, PLU family, `YN ÖKC` vs. Wristband vs. Room Charge, non-KDV `TIP_LIABILITY`, and internal *İkram* cost-center charges. (`pos_check_header`, `pos_check_line`) |
| **`RPT-FNB-02`** | `09` | **All-Inclusive (`AI`) & Buffet Cost-Per-Guest (`CPG`) & Bar Variance** | Daily food & beverage cost per occupied guest (`FNB-13`) by nationality/segment mix, buffet pan waste %, and bar shift open-bottle pour variance (`FNB-06`). (`buffet_pan_replenishment_log`, `bar_shift_bottle_count`) |
| **`RPT-KDS-01`** | `10` | **Kitchen KDS Prep Speed, `72h` *Şahit Numune* & Butchery Yield** | Average course firing-to-bump time by station, Kasavana-Smith menu matrix (`Stars/Dogs`), `72h` witness sample log, and carcass sub-cut yield %. (`butchery_carcass_breakdown`, `haccp_witness_sample_72h`) |
| **`RPT-SPA-01`** | `11` | **5D Thermal Spa, Therapist Fatigue & *Aile Banyoları* Turnaround** | Cabin & *Aile Banyosu* utilization %, turnaround cleaning duration, therapist fatigue points & retail commission (`SPA-06`), and unreturned bathrobes (`SPA-07`). (`spa_appointment_booking`, `spa_cabin_resource`) |
| **`RPT-MED-01`** | `12` | **FTR Clinic Utilization & `KDVK 13/l` Health Tourism Audit Pack** | Completed cure sessions, insurer `GOP` aging, and the 8-point `0% KDV` (`Code 325`) statutory audit dossier list. (`ftr_clinical_cure_session`, `health_tourism_exemption_dossier`) |
| **`RPT-REC-01`** | `13` | **Kids Club Custody Ratios, Activity Waivers & Rental Gear Log** | Peak child-to-educator ratios by age zone, signed `< 216m` guardian waivers, Cabana occupancy, and unreturned serialized bikes/ATVs. (`kids_club_custody_session`, `recreation_rental_and_cabana_booking`) |
| **`RPT-WMS-01`** | `14` | **Multi-Depot `FEFO` Expiry Radar & 3-Way Match Exceptions** | Lots expiring within `7 / 15 / 30 days`, NPV 3-quote savings, blocked 3-way match price/weight discrepancies, and `e-İrsaliye Yanıtı` log. (`wms_depot_physical_lot`, `wms_three_way_match_voucher`) |
| **`RPT-WMS-02`** | `14` | **Monthly Actual vs. Theoretical (`AvT`) Cost Variance & Staff Meals** | Complete `Opening + Purchases - Closing vs. Theoretical BOM` variance by SKU, separated Staff Cafeteria meal cost, and `150 -> 740` `Logo` voucher preview. (`wms_stock_movement_ledger`) |
| **`RPT-TS-01`** | `15` | **Timeshare (*Devremülk*) Sales Funnel, 14-Day *Cayma* & *Senet* Vault** | OPC tour conversion %, contracts in 14-day cooling-off, `CAYMA_AFTER_UNLOCK` reversals, and `TKHK Art. 4(5) / Art. 19` *Nama Yazılı Senet* maturity & bank recall aging. (`timeshare_deed_contract`, `promissory_senet_note`) |
| **`RPT-TS-02`** | `15` | **`634 KMK` HOA *Aidat* Collection, Delay Comp & Rental Pool *Mahsup*** | *İşletme Projesi* budget vs. actual, *Aidat* collection % & simple `5%/mo` delay compensation, Rental Pool gross-to-net waterfall, Tri-Party *Aidat Mahsup*, and `Muhtasar` `Stopaj` table. (`hoa_aidat_installment_accrual`, `rental_pool_consignment_payout`) |
| **`RPT-FIN-01`** | `16` | **USALI 12th Ed. Full P&L (`Schedules 1–16`), *Kur Farkı* & `KDV-2` Pack** | Departmental P&L down to `GOP / GOPPAR`, City Ledger `30/60/90+` aging, `VUK 231/5` 7-day batch invoice countdown, pro-rata *Kur Farkı* register, Foreign-OTA `KDV-2`, and `Konaklama Vergisi / TGA` tax worksheets. (`folio_ledger_entry`, `city_ledger_ar_settlement`, `agency_ota_statement_recon`) |
| **`RPT-HR-01`** | `17` | **USALI Schedule 15 `FTE`, Tourism *Denkleştirme* Bank & `PDKS` Roster** | Departmental `FTE` & labor cost %, `4m / 6m TİS` *Denkleştirme* hour banks, `270h` overtime cap alerts, `SGK` / `İSG` expiry alerts, and `GROSS | NET_TO_GROSS` variable pay export. (`hr_employee_operational_card`, `hr_variable_earning_export_line`) |
| **`RPT-SEC-01`** | `19` | **Emergency Evacuation Muster, Gate ANPR, `Kale` Key & *Revir* Log** | Live building muster status (`Priority 1 Mobility + Priority 2 Kids Club + Priority 3 Rooms/Staff`), unreturned `Kale` master cards, gate truck log, and *Revir* GI cluster alerts. (`infirmary_and_muster_log`, `master_key_custody_audit`) |

---

### 2.1 The 15-Minute Auto-Cached Offline Downtime Report Pack (`EXEC-08 / SEC-05`)
Every **15 minutes**, a background worker on the Local Facility Edge Server generates a self-contained, encrypted **Offline Downtime Report Pack (`offline_pack_YYYYMMDD_HHMM.html.gz` + JSON)** and pushes it to the local `IndexedDB` storage of designated Reception, Duty Manager, Housekeeping, and Security tablets.
* **Even if both Edge nodes lose power or the campus switch fails, staff can open the cached pack offline on any tablet or laptop and view/print:**
  1. **Emergency Accessibility & Kids Club Muster Roster (`SEC-05`):** Every checked-in guest with mobility/evacuation flags (`by Building -> Floor -> Room`) and every child currently inside the Kids Club (`GX-02`) with parent phone numbers.
  2. **In-House Guest & Room Rack Snapshot (`PMS-01`):** Occupied units, guest names, sharer departure dates, and board entitlements.
  3. **Today's Remaining Arrivals & Due-Out Departures (`PMS-03 / PMS-03-OUT`):** Including pre-allocated rooms and VIP notes.
  4. **In-House Folio Balance Summary (`PMS-05`):** Latest itemized balance per folio window (`W1..W8`) so Front Desk can settle urgent departures manually during a total power blackout.
  5. **Housekeeping Room Condition Sheet (`OPS-01`):** Latest `VACANT / OCCUPIED × DIRTY / CLEAN / INSPECTED` list by building block.

---

## 3. Screen-Level Keyboard Ergonomics, Touch Gestures & UI State Standards

To ensure receptionists and cashiers operate faster than on legacy desktop PMS apps without ever touching a mouse during peak arrival waves:

### 3.1 Global Reception & Cashiering Function-Key Bar (`F1–F12` + `Cmd/Ctrl + K`)
| Shortcut | Global / Context Action | Target Screen / Drawer Opened |
| :--- | :--- | :--- |
| **`Cmd/Ctrl + K`** | **Global Command & Instant Guest/Room Jumper** | Type `#204`, `PNR`, `Plate 34ABC12`, or `Guest Name` to jump in `< 100 ms`. |
| **`F2`** | **New Walk-In / Fast Family Quote** | Opens `PMS-02` Fast-Quote with cursor focused on Arrival Date. |
| **`F3`** | **Room Rack (`Tape Chart`)** | Focuses `PMS-01` Interactive Hybrid & Lock-Off Tape Chart. |
| **`F4`** | **Express Check-In / Optical ID Scan** | Opens `PMS-03` and triggers USB Passport/`TCKK` scanner read. |
| **`F5`** | **Encode `Kale Kilit` Card / MIFARE Wristband** | Opens `PMS-04` Encoder Drawer for the active stay. |
| **`F6`** | **Split Folio Studio (`W1..W8`)** | Opens `PMS-05` Multi-Window Folio for the active room. |
| **`F8`** | **Fiscal Cashiering & `GMP-3 YN ÖKC` Settlement** | Opens `PMS-06` Cashiering Drawer (`Enter` confirms exact balance tender). |
| **`F9`** | **Express Check-Out & `KBS` Exit** | Opens `PMS-03-OUT` Departure Console for the active room. |
| **`F10`** | **Log Concierge / Housekeeping / `CMMS` Ticket** | Opens `GX-01` / `OPS-05` quick-dispatch modal linked to current room. |
| **`F12`** | **Fast Staff Badge / 4-Digit PIN Switch** | Locks/switches the active terminal operator in `< 200 ms`. |

---

## 4. On-Site Local Facility Edge Server Sizing, Network VLANs & Disaster Recovery

### 4.1 Recommended Hardware Specification for Narven (`2-Node Active/Passive HA Pair`)
* **Form Factor:** 2 $\times$ Compact 1U Rack Servers (`or Enterprise Mini-Servers installed in the Resort Server Room`).
* **Per-Node Spec (`Node A Primary + Node B Hot Standby`):**
  * **CPU:** 8-Core / 16-Thread Xeon E / Ryzen Pro (`>= 3.4 GHz`).
  * **Memory:** `64 GB ECC DDR5 RAM` (`32 GB allocated to PostgreSQL 16 shared_buffers/cache; entire 124-table operational dataset fits 100% in RAM`).
  * **Storage:** `2 × 1 TB Enterprise NVMe SSD in Hardware/ZFS Mirror (RAID-1)` (`< 0.1 ms disk commit latency`).
  * **Power Continuity:** Connected to Resort Dual-Online UPS + Emergency Diesel Generator circuit (`minimum 4 hours local battery runtime for Edge Pair + Core PoE Switches`).

### 4.2 Campus Network VLAN Segregation
1. **`VLAN 10 (EDGE_CORE_SERVERS)`:** `10.10.0.10` (`Patroni Virtual IP`), `edge-api-server`, `edge-hardware-agent`, `pci-tokenization-vault`.
2. **`VLAN 20 (STAFF_TERMINALS_AND_POS)`:** Front Desk PCs, `Kale Kilit` USB/TCP encoders, `GMP-3 YN ÖKC` fiscal terminals, Kitchen KDS screens, Turnstile controllers, Main Gate ANPR (`isolated from guest traffic`).
3. **`VLAN 30 (GUEST_CAMPUS_WIFI)`:** Captive-portal authenticated via Law `5651` webhook; allowed to reach **only** port `443` of the Split-Horizon Ingress (`api.panoptes.narven.com -> 10.10.0.10:443`) for Guest SuperApp (`APP-01..08`).

### 4.3 Backup, Recovery Point (`RPO`) & Recovery Time (`RTO`) Guarantees
* **Local Node Failure (`RTO < 3 Seconds, RPO = 0 Bytes Lost`):** `Node A` replicates PostgreSQL WAL synchronously to `Node B` over a dedicated 10GbE crossover link. If `Node A` fails, `Patroni + keepalived` shifts Virtual IP `10.10.0.10` to `Node B` in `< 3 seconds`.
* **Off-Site Cloud Disaster Backup (`RPO < 60 Seconds`):** Continuous `pgBackRest` encrypted WAL archiving (`AES-256`) streams to Turkish-region Object Storage (`plus daily immutable snapshots retained per VUK 5-year / TTK 10-year rules`).
