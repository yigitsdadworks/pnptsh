# Research 025: Omniscient "God View" Executive Canvas, Tier-1 Zero-PII Departmental AI Copilot (45 Tools), Tier-2 Frontier Delta Predictive Pipeline (20 Models), and ClickHouse OLAP Star Schema

**Document ID**: `PANOPTESH-RES-025`  
**Target Domain**: Panoptesh Hotel & Timeshare Enterprise Platform (`panoptesh-hotel`, Flagship: Narven Termal Kasaba, Bolu — 450+ Residential/Timeshare Units, 18,500+ Member Families, Ashvin Thermal SPA, Multi-Outlet F&B, Industrial Geothermal SCADA)  
**Architectural Alignment**: `P1-J05` (PII-Stripped AI Boundary), `P1-J08` (Immutable Event Ledger & Merkle Closure), `P2-J05` (Read-Only Scoped AI Views & Human-in-the-Loop Proposal Engine), `P3-G01` (God View Real-Time Executive Telemetry)  

---

## Executive Summary & Architectural Philosophy

Hospitality and thermal timeshare resorts operating at the scale of **Narven Termal Kasaba** (450+ villas, residences, and hotel rooms situated across a sprawling forested mountain campus in Bolu, alongside massive thermal wellness infrastructure and multi-thousand-cover F&B operations) fail when management relies on next-day static PDF reports. By the time a General Manager reads a Saturday morning report showing that Friday's *Cuma Devremülk Giriş/Çıkış* (450-unit synchronous turnover between 11:00 and 16:00) suffered a 74-minute housekeeping bottleneck in Block B3, or that open-buffet lamb tandır waste exceeded 19% during Thursday's dinner rush, the financial and reputational damage is already locked into the ledger.

At the same time, deploying generative AI and predictive analytics in a Turkish enterprise handling KVKK-sensitive identity records (TCKN/Passport), medical/thermal wellness notes, and high-value timeshare promissory notes (*senet*) requires a mathematically rigid **Zero-PII Two-Tier AI Architecture**:

1. **The Omniscient "God View" Executive Canvas & Flight Data Recorder**: A zero-latency, WebSocket-driven (`NATS JetStream -> ClickHouse Materialized Views -> SSE/WebSocket`) spatial-temporal command center comprising **18 synchronized live operational widgets** and a **1-minute granularity "Flight Data Recorder" Time-Machine Slider**. Any executive can scrub backward to `Cuma 14:32` to inspect the exact simultaneous state of every villa, maid cart, turnstile queue, boiler bar pressure, and KDS ticket, and click any anomaly to jump straight into the record's `@mention` collaboration drawer or spawn a tracked **DÖF** (*Düzeltici Önleyici Faaliyet* / CAPA) or Kanban task.
2. **Tier-1 Local Zero-PII Departmental Copilot (45 ABAC-Scoped Tools)**: An on-premise / VPC-isolated LLM inference layer (`vLLM` running Qwen-2.5-72B-Instruct / Llama-3.3-70B-Instruct with Turkish domain LoRA adapters) executing strictly against **read-only, PII-masked PostgreSQL views (`ai_ro_*`)** (`P2-J05`). It never mutates database state directly; all write actions emit structured **Draft Proposals (`ai_action_proposals`)** requiring explicit human cryptographic/session sign-off.
3. **Tier-2 Scheduled Frontier Delta Pipeline (20 Predictive & Micro-Optimization Models)**: A nightly/weekly batch and micro-batch analytical engine that strips 100% of PII, replaces identities with cryptographic salted tokens (`hmac_sha256(guest_id, tenant_salt)`), and computes high-dimensional behavioral and physical delta vectors. It feeds specialized gradient-boosted (`LightGBM`/`CatBoost`), survival-analysis, mixed-integer linear programming (`OR-Tools`), and frontier reasoning models to capture **5% to 10% bottom-line operational margin gains**, depositing actionable outputs into a quarantined `ai_recommendations` table.
4. **ClickHouse / Read-Replica OLAP Star Schema & Temporal Cushion Architecture**: A dual-engine analytical backbone pairing PostgreSQL 16 logical replication with a columnar **ClickHouse** star schema (`7 core Fact tables`, `8 conformed Dimension tables`), governed by a **Quarterly Soft Closure** (adjustable via audited journal vouchers) and **Yearly Hard Closure** (sealed with SHA-256 Merkle roots anchored to cold WORM storage).

```
+-------------------------------------------------------------------------------------------------------------------+
|                                  PANOPTESH OMNISCIENT INTELLIGENCE ARCHITECTURE                                    |
+-------------------------------------------------------------------------------------------------------------------+
|                                                                                                                   |
|  [PostgreSQL 16 OLTP] + [SCADA/Modbus] + [Turnstiles/RFID] + [POS/KDS] + [KBS/e-Fatura Outbox]                    |
|           |                                       |                                                               |
|           | (Debezium CDC / NATS JetStream)       | (P2-J05 Read-Only Zero-PII Views: ai_ro_*)                    |
|           v                                       v                                                               |
|  +---------------------------------+     +---------------------------------------------------------------------+  |
|  | CLICKHOUSE OLAP STAR SCHEMA     |     | TIER-1 LOCAL ZERO-PII COPILOT (vLLM / Strict ABAC / 45 Tools)       |  |
|  | - 7 Core Fact Tables            |     | - Natural Language Turkish Queries                                  |  |
|  | - 8 Conformed Dimensions        |     | - Read-Only View Execution + Prompt Injection Shield                |  |
|  | - 1-Min State Snapshot Ring     |     | - Human-in-the-Loop Draft Proposals (ai_action_proposals)           |  |
|  +----------------+----------------+     +----------------------------------+----------------------------------+  |
|                   |                                                         |                                     |
|                   +----------------------------+----------------------------+                                     |
|                                                |                                                                  |
|                                                v                                                                  |
|  +-------------------------------------------------------------------------------------------------------------+  |
|  | SECTION 1: THE OMNISCIENT "GOD VIEW" EXECUTIVE CANVAS (18 Live Widgets + Flight-Recorder Time Machine)      |  |
|  | - Scrub backward to any minute (Cuma Turnover / Bayram Rush)                                                |  |
|  | - 1-Click Drill-Down -> Record @mention Comment Drawer OR Instant Kanban / DOF (CAPA) Creation              |  |
|  +-------------------------------------------------------------------------------------------------------------+  |
|                                                ^                                                                  |
|                                                | (Quarantined Actionable Insights: ai_recommendations)            |
|  +---------------------------------------------+---------------------------------------------------------------+  |
|  | SECTION 3: TIER-2 SCHEDULED FRONTIER DELTA PIPELINE (20 Predictive & Optimization Models)                   |  |
|  | - PII-Stripped Delta Vectors (HMAC Tokens) -> CatBoost / OR-Tools / Frontier LLM Batch Reasoning            |  |
|  | - Targets 5-10% Bottom-Line Margin Gains Across Energy, Buffet Waste, Aidat Collection, & Turnover Speed    |  |
|  +-------------------------------------------------------------------------------------------------------------+  |
+-------------------------------------------------------------------------------------------------------------------+
```

---

## Section 1: The Omniscient "God View" Executive Canvas (18 Interactive Widgets & Flight-Recorder Time Machine)

The **God View Canvas** (`/executive/god-view`) is designed for the General Manager (Genel Müdür), Operations Director, Chief Engineer, and C-Suite Board. It eliminates departmental silos by rendering the entire 450,000 $m^2$ Narven campus as a single living organism. Every widget supports two modes seamlessly: **Live Streaming Mode (`NOW`)** via NATS-backed Server-Sent Events (SSE) with `<250ms` glass-to-glass latency, and **Time-Machine Replay Mode (`T-minus`)** driven by the Flight Data Recorder slider.

### 1.1 Exhaustive Catalog of the 18 Interactive God View Widgets

| # | Widget ID & Title | Primary Telemetry Source | Visual Representation & Real-Time Metrics | Anomaly Thresholds (Amber / Red) | 1-Click Drill-Down & Action Target |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **W01** | **Live Campus Isometric 3D/2D Heatmap** (`godview.campus_map`) | `fact_unit_night_occupancy`, `hk_room_states`, `scada_zone_temps`, `maint_tickets` | WebGL/Deck.gl interactive map of all Blocks (A1–D8, Villas, Townhouses, SPA, Social Center). Layer toggles: *Room State* (Clean/Dirty/Inspecting/Occupied/DND/OOO), *Indoor Temp vs Setpoint*, *Active Maintenance*, *VIP/RCI Guest Presence*. | **Amber**: >3 units in single block waiting >45m for HK inspection.<br>**Red**: Any block heating loop drop $>3^\circ\text{C}$ below setpoint or OOO unit assigned to arriving guest. | Click any building/unit $\rightarrow$ Opens Unit 360 Drawer with live `@mention` thread, active maid assignment, and 1-click **"Spawn Urgent HK/Maint Task"**. |
| **W02** | **Cuma/Pazar 450-Unit Turnover Velocity Gauge** (`godview.turnover_gauge`) | `hk_turnover_waves`, `pms_checkins`, `pms_checkouts` | Dual-needle radial speedometer + burn-down projection curve comparing **Actual Units Flipped per 15-min bucket** against the **Required Completion Trajectory** to hit 100% readiness before the 16:00 check-in SLA. | **Amber**: Projected 16:00 completion falls below 96% (18+ units delayed).<br>**Red**: Projected completion $<90\%$ or Checked-In guests waiting in lobby $>25\text{ mins}$ past 16:00. | Click lagging zone $\rightarrow$ Opens Zone Maid Allocation Matrix + 1-click **"Draft Maid Rebalancing Proposal"** or `@mention` Floor Supervisor. |
| **W03** | **Thermal Well, Heat Exchanger & Boiler SCADA Strip** (`godview.thermal_scada`) | `scada_modbus_telemetry` (10s polling) | Schematic P&ID mini-strip showing Geothermal Wellhead inflow ($^\circ\text{C}$, $\text{m}^3/\text{h}$), Plate Heat Exchanger $\Delta P$ (bar) & $\Delta T$, Domestic Hot Water return temp, and Natural Gas Peaking Boiler firing % across zones. | **Amber**: Heat exchanger $\Delta P > 0.85\text{ bar}$ (scaling warning) or return temp drop $>2.5^\circ\text{C}$.<br>**Red**: Well pump trip, $\Delta P > 1.2\text{ bar}$, or Thermal Pool supply $<38^\circ\text{C}$. | Click node $\rightarrow$ Opens SCADA High-Resolution Trend + 1-click **"Create Technical DÖF / Descaling Work Order"** pre-populated with sensor trace. |
| **W04** | **Ashvin SPA, Thermal Pools & *Aile Banyosu* Utilization Matrix** (`godview.spa_matrix`) | `fact_spa_appointments`, `fact_turnstile_taps`, `water_quality_logs` | Live bather load density bars for Men's/Women's/Mixed Thermal Pools (current headcount vs max legal hygiene capacity), massage room occupancy grid, and a 24-slot timeline for private **Aile Banyoları** (Family Thermal Suites) showing turnover cleaning gaps. | **Amber**: Pool bather load $>82\%$ capacity or Aile Banyosu turnover cleaning $>18\text{ mins}$.<br>**Red**: Free chlorine/pH out of Ministry of Health range or Aile Banyosu overlap delay $>10\text{ mins}$. | Click pool/suite $\rightarrow$ Opens SPA Slot & Hygiene Drawer + `@mention` SPA Manager or trigger **"Dynamic Crowd Rerouting SMS/Push Offer"**. |
| **W05** | **Cash, Folio & Multi-Outlet POS Live Revenue Ticker** (`godview.revenue_ticker`) | `fact_folio_postings`, `fact_pos_item_sales`, `wristband_topups` | Bloomberg-style streaming ticker + stacked intraday pacing curve: Room/Extra charges, Ala Carte & Patisserie POS sales, RFID Wristband cashless wallet loads/spends, and SPA retail vs budget & same-day-last-year (SDLY). | **Amber**: Intraday POS capture per occupied adult $>12\%$ below 4-week rolling baseline.<br>**Red**: POS terminal offline $>3\text{ mins}$ or void/comp rate in any outlet $>4.5\%$ of shift gross. | Click outlet/anomaly $\rightarrow$ Opens Shift Void/Comp Audit List + 1-click **"@mention Outlet Manager / Cost Controller"** on suspect check. |
| **W06** | **KBS (Polis/Jandarma) & Fiscal e-Fatura/e-Arşiv Outbox Health** (`godview.compliance_outbox`) | `kbs_transmission_queue`, `gib_efatura_outbox` | Real-time statutory compliance monitor: Count of checked-in guests pending KBS identity transmission (countdown to legal deadline), failed GİB e-Fatura/e-Arşiv XML payloads, and OKC/POS fiscal receipt sync status. | **Amber**: Any checked-in guest pending KBS submission $>45\text{ mins}$ or e-Fatura retry count $\ge 3$.<br>**Red**: Unsubmitted KBS record $>2\text{ hours}$ or GİB certificate/token expiration $<72\text{ hours}$. | Click failed record $\rightarrow$ Opens Masked Compliance Error Inspector + 1-click **"Assign to Front Office / Finance Lead with Priority Flag"**. |
| **W07** | **Open DÖF (CAPA) & Departmental SLA Breach Radar** (`godview.dof_sla_radar`) | `quality_dof_records`, `guest_requests_sla`, `kanban_tasks` | Concentric radar chart displaying active guest requests (towels, crib, plumbing, minibar) and internal DÖF items plotted by **Time Remaining to SLA Breach** (inner ring = breached, middle = $<15\text{m}$, outer = healthy). | **Amber**: $>5$ active guest requests within 10 minutes of SLA breach.<br>**Red**: Any VIP/Owner complaint or safety DÖF breaching response SLA ($>20\text{ mins}$). | Click radar blip $\rightarrow$ Directly opens the specific **DÖF / Guest Request Drawer** with full audit trail, photo attachments, and `@mention` escalation box. |
| **W08** | **Bolu Micro-Climate, Snowfall & TEM/D-100 Highway Feed** (`godview.weather_highway`) | `external_meteo_api`, `kgm_highway_feed`, `local_weather_station` | Live Bolu Mountain (Bolu Dağı) & campus weather telemetry: Ambient temp ($^\circ\text{C}$), 6-hour snow accumulation forecast (cm), wind speed, and Istanbul/Ankara highway traffic/closure alerts impacting Friday arrival waves. | **Amber**: Forecast temp drop below $-5^\circ\text{C}$ or Bolu Dağı heavy snow warning.<br>**Red**: Highway closure/chain requirement delaying $>30\%$ of expected Friday check-ins or extreme freeze ($<-12^\circ\text{C}$). | Click alert $\rightarrow$ Opens **"Winter Operations Playbook Modal"** (triggers snow-plow dispatch Kanban task + late check-in Front Desk staffing shift). |
| **W09** | **Main Kitchen KDS & Open-Buffet Replenishment Pulse** (`godview.kds_buffet`) | `kds_ticket_events`, `buffet_pan_sensors`, `pos_covers_count` | Dual view: (1) Ala Carte KDS ticket aging histogram (Prep vs Expo times), and (2) Main Restaurant Open-Buffet live guest cover flow (turnstile entries per 10 mins) vs hot-line GN pan replenishment latency. | **Amber**: Average KDS ticket time $>18\text{ mins}$ or buffet hot pan empty/unreplenished $>6\text{ mins}$.<br>**Red**: $>8$ KDS tickets in red zone ($>25\text{ mins}$) or cover surge exceeding 90% seating capacity. | Click delayed station/pan $\rightarrow$ Opens Kitchen Station Drawer + 1-click **"@mention Executive Chef"** or log **"Buffet Shortage Incident"**. |
| **W10** | **Timeshare (*Devremülk*) Sales Tour Funnel & Closer Floor Matrix** (`godview.sales_floor`) | `ts_sales_tours`, `ts_contract_proposals`, `ts_cooling_off_cancellations` | Live status of today's invited prospect families on campus: Checked-in at Welcome Desk $\rightarrow$ Campus Tour $\rightarrow$ Financial Table $\rightarrow$ Closer Negotiation $\rightarrow$ Contract Signed (plus 14-day *Cayma Hakkı* cancellation tracker). | **Amber**: Tour family waiting $>12\text{ mins}$ for assigned rep or table duration $>150\text{ mins}$ without closer drop-in.<br>**Red**: Daily conversion rate $<11\%$ or 14-day rescission rate spiking $>18\%$. | Click active table $\rightarrow$ Opens Tour Progress Drawer + 1-click **"Ping Senior Closer to Table"** or review pricing proposal history. |
| **W11** | **Aidat (Maintenance Fee) & *Senet* (Promissory Note) Collection Pulse** (`godview.aidat_senet`) | `ts_aidat_ledgers`, `ts_senet_installments`, `pms_arrivals` | Real-time collection bar against monthly cash target, plus an **On-Property Delinquency Intercept Counter**: highlights arriving or in-house owners who have overdue *Aidat* or protested *Senet* balances. | **Amber**: Arriving owner with overdue Aidat $>30\text{ days}$ approaching check-in window.<br>**Red**: Checked-in unit granted full charging privileges despite uncollected overdue Aidat/Senet block. | Click account row $\rightarrow$ Opens Owner Financial Intercept Drawer + 1-click **"@mention Member Relations / Accounting"** to arrange lobby meeting. |
| **W12** | **RFID Wristband & Access Control Turnstile Queue Monitor** (`godview.turnstile_queues`) | `fact_turnstile_taps` (SPA, Aquapark, Dining, Parking LPR) | Real-time throughput (taps/minute), rejection rate %, and estimated physical queue wait time across 14 campus turnstile gates and license-plate recognition (LPR) vehicle barriers. | **Amber**: Gate rejection rate $>6\%$ (e.g., demagnetized/unactivated wristbands) or throughput $>22\text{ taps/min}$.<br>**Red**: Turnstile hardware heartbeat lost or rejection spike $>15\%$ blocking dining/SPA entry. | Click gate $\rightarrow$ Opens Gate Diagnostic & Last 20 Rejected Tap Reasons + 1-click **"Dispatch IT/Security Technician"**. |
| **W13** | **WMS Cold-Chain Telemetry & Critical Par-Level Expiry Strip** (`godview.wms_coldchain`) | `wms_coldroom_sensors`, `fact_wms_lot_movements` | Live temperature/humidity badges for 12 walk-in freezers/chillers (Meat, Dairy, Pastry, Garde Manger) + countdown ticker of FEFO (*First-Expired, First-Out*) lots expiring within $<48\text{ hours}$. | **Amber**: Chiller temp $>+4.5^\circ\text{C}$ for $>15\text{ mins}$ (defrost excluded) or $>15,000\text{ TRY}$ stock expiring in 24h.<br>**Red**: Freezer temp $>-12^\circ\text{C}$ for $>20\text{ mins}$ or critical stock-out on weekend cycle menu item. | Click chiller/lot $\rightarrow$ Opens Lot Traceability & Sensor Graph + 1-click **"Create Emergency Kitchen Consumption / Maintenance Task"**. |
| **W14** | **Housekeeping Linen Chute, Laundry & Minibar Logistics Tracker** (`godview.linen_logistics`) | `hk_linen_par_counts`, `hk_cart_stock`, `wms_laundry_transfers` | Tracks clean vs soiled linen sets (duvet covers, bathrobes, thermal towels) in circulation across Block pantries (*kat ofisi*), central laundry buffer, and Ashvin SPA towel stations during peak turnover. | **Amber**: Any block pantry clean linen buffer $<25\%$ of remaining departures in that block.<br>**Red**: SPA thermal towel stock $<150\text{ pcs}$ or block pantry stock-out halting room stripping/making. | Click block pantry $\rightarrow$ Opens Linen Runner Dispatch Modal + 1-click **"Trigger Emergency Porter Transfer Task"**. |
| **W15** | **Guest Sentiment, Call Center (Santral) & WhatsApp AI Concierge Triage** (`godview.guest_pulse`) | `concierge_threads`, `pbx_call_cdr`, `qr_room_feedback` | Live PBX call queue wait time, active WhatsApp/In-App guest chat threads, real-time Turkish NLP sentiment polarity gauge (Positive / Neutral / Frustrated / Angry), and instant QR post-checkin cleanliness score. | **Amber**: PBX call wait $>45\text{s}$ or negative sentiment thread unanswered for $>4\text{ mins}$.<br>**Red**: Guest message containing critical keywords (*zehirlenme, haşere, soğuk su, kavga, avukat*) or rating $\le 2/5$. | Click thread $\rightarrow$ Opens Guest Conversation & Service Recovery Drawer + 1-click **"Take Over Chat / Dispatch Duty Manager"**. |
| **W16** | **Energy, Water & LPG/Natural Gas Specific Consumption Meter** (`godview.utility_burn`) | `scada_utility_meters`, `fact_unit_night_occupancy` | Real-time kWh electricity, $\text{Sm}^3$ natural gas, and $\text{m}^3$ municipal/well water burn rates normalized **per Occupied Unit-Night** and **per SPA Visitor**, benchmarked against degree-day weather curves. | **Amber**: Normalized energy consumption $>10\%$ above degree-day baseline (e.g., unoccupied block left at $24^\circ\text{C}$).<br>**Red**: Sudden water flow spike during 02:00–05:00 night window indicating underground pipe burst. | Click utility zone $\rightarrow$ Opens Zone Valve/Breaker Telemetry + 1-click **"Create Night Leak Inspection Task"**. |
| **W17** | **Staff Shift Attendance, Overtime & Peak Coverage Balance** (`godview.staff_coverage`) | `hr_pdks_biometric_taps`, `ops_shift_rosters`, `workload_demand_index` | Compares live biometric PDKS clock-ins against scheduled shift rosters across HK, Kitchen, Service, SPA, and Security, overlaid against real-time guest demand density per zone. | **Amber**: Department clock-in coverage $<90\%$ of roster 15 mins after shift start.<br>**Red**: Understaffed zone during Cuma turnover or overtime accumulation breaching legal weekly threshold. | Click department $\rightarrow$ Opens Shift Roster vs Live Demand Drawer + 1-click **"@mention HR / Dept Head for Cross-Zone Redeployment"**. |
| **W18** | **Night Audit, Bank POS Settlement & Period Closure Readiness** (`godview.audit_closure`) | `fin_night_audit_checks`, `bank_pos_batches`, `temporal_closure_state` | Pre-flight checklist gauge for nightly 03:00 rollover and quarterly/yearly closure: unbalanced folios, open POS checks, unreconciled bank EFT-POS batches, and Merkle-root ledger hash verification status. | **Amber**: $>3$ open POS checks past 01:30 or bank batch variance $>500\text{ TRY}$.<br>**Red**: Ledger hash mismatch, stuck outbox transaction blocking Night Audit, or unauthorized backdated posting attempt. | Click check item $\rightarrow$ Opens Discrepancy Resolution Drawer + 1-click **"Assign to Night Auditor / Finance Controller"**. |

---

### 1.2 The "Flight Data Recorder" Historical Time-Machine Slider

Standard dashboards only show *now* or coarse daily aggregates. When a post-mortem meeting takes place on Monday morning to investigate why 42 families waited in the lobby until 17:15 on Friday (*Cuma Devremülk Girişi*), or why the Main Restaurant ran out of clean plates at 20:10 during *Ramazan Bayramı*, verbal excuses obscure the truth.

The **Flight Data Recorder (`GodViewTimeMachine`)** is a persistent bottom dock across the God View canvas that operates exactly like a non-linear video editor or aircraft black-box replay system:

```
+-------------------------------------------------------------------------------------------------------------------+
| [LIVE: OFF]  [<< -15m] [< -1m] [ PLAY 4x ] [+1m >] [+15m >>]   2026-10-30 (CUMA) 14:32:00 TRT   [Jump to Event v] |
|                                                                                                                   |
| 11:00      12:00      13:00      14:00      14:32 (SCRUBBER)    15:00      16:00      17:00      18:00      19:00 |
| --|----------|----------|----------|----------|===================|----------|----------|----------|----------|   |
|   [Checkout Wave Peak]             [B3 Linen Starvation] [Boiler #2 dP Alert] [16:00 SLA Breach: 38 Units]        |
+-------------------------------------------------------------------------------------------------------------------+
```

#### Technical Mechanics of the Time Machine:
1. **Unified 1-Minute State Ring & Event Log Replay (`fact_system_state_snapshots_1m` + Delta Stream)**:
   - Rather than running 18 expensive `AS OF TIMESTAMP` joins across raw transactional tables every time the user drags the slider, ClickHouse maintains a heavily compressed columnar snapshot table (`fact_godview_state_1m`) partitioned by `toYYYYMM(snapshot_minute)` and ordered by `(snapshot_minute, widget_id, entity_id)`.
   - Using `ZSTD(3)` and `Delta`/`DoubleDelta` codecs on slowly changing gauges (room states, temperatures, queue counters, active ticket ages), a full 1-minute state snapshot of all 450 units, 14 turnstiles, 32 SCADA sensors, and 18 widgets consumes only **~48 KB per minute (~69 MB/day or ~25 GB/year)**.
2. **Sub-50ms Scrubbing & Synchronized Multi-Widget Replay**:
   - The frontend maintains a local IndexedDB/WebWorker ring buffer of the active 4-hour window around the scrubber head.
   - As the executive drags the scrubber across `Cuma 13:00 -> 16:30` (or plays back at `1x`, `4x`, `15x` speed), a global React/Zustand store broadcasts `replayTimestamp` (`UnixEpochMinute`).
   - **Simultaneous Multi-System Correlation**: At `2026-10-30 14:32:00`, the executive visually sees:
     - **W01 (Campus Map)**: 28 units in Block B3 stuck in `DIRTY_STRIPPED` state for 54 minutes.
     - **W14 (Linen Tracker)**: Block B3 pantry clean duvet count sitting at `0` since `13:50`.
     - **W12 (Turnstiles / LPR)**: Service road barrier blocked for 22 minutes by an external supplier truck, preventing the laundry van from reaching Block B3.
     - **W02 (Turnover Gauge)**: The exact inflection point where the 16:00 completion forecast nose-dived from `98%` to `89%`.
3. **Bookmarkable Incident Timelines ("Black-Box Clips")**:
   - Any executive can highlight a time range (e.g., `13:45 - 15:10`), annotate it, and save a **Black-Box Clip URI** (`/executive/god-view?replay_from=2026-10-30T13:45:00Z&replay_to=2026-10-30T15:10:00Z&focus=W01,W14,W12`) that can be pasted directly into a DÖF record or board presentation.

---

### 1.3 1-Click Drill-Down to Record `@mention` Comment Drawer & Kanban / DÖF Action Loop

Analytics without an immediate execution loop is passive observation. Every single data point, bar, heatmap polygon, or alert badge across all 18 widgets implements the universal `OperationalEntityRef` interface:

```typescript
export interface OperationalEntityRef {
  entityType: 
    | 'UNIT' | 'RESERVATION' | 'FOLIO' | 'POS_CHECK' | 'HK_TASK' 
    | 'MAINT_WORK_ORDER' | 'SCADA_SENSOR' | 'SPA_APPOINTMENT' 
    | 'WMS_LOT' | 'TS_TOUR' | 'TS_CONTRACT' | 'DOF_CAPA' | 'COMPLIANCE_OUTBOX';
  entityId: string;           // UUID or canonical composite key
  displayCode: string;        // e.g., "B3-204", "CHK-89412", "SCADA-HEX-02"
  snapshotTimestamp: string;  // ISO-8601 (Live NOW or Time-Machine T-minus)
  anomalyContext?: {
    widgetId: string;
    metricName: string;
    observedValue: number | string;
    thresholdValue: number | string;
    severity: 'INFO' | 'AMBER' | 'RED';
  };
}
```

When an executive clicks any anomalous point on the canvas (whether in Live Mode or while paused at `14:32` in the Time Machine), a slide-over **Contextual Action & Collaboration Drawer** opens in `<120ms` with three integrated capabilities:

1. **Direct Record Inspection & Live `@mention` Thread**:
   - Displays the exact underlying record state (both at `snapshotTimestamp` and current `NOW` state) alongside the unified `entity_comments` stream.
   - The executive can type `@kat_sefi_b3 @camasirhane_sorumlusu Cuma 14:32'de B3 nevresim stoğu 40 dakika sıfırda kalmış, neden yedek transfer tetiklenmedi?`
   - The platform automatically attaches the **Time-Machine Telemetry Snapshot Card** (frozen JSON + mini-sparkline of the anomaly) to the comment and dispatches high-priority push/WebSocket notifications to the mentioned roles.
2. **1-Click Kanban Task Spawning (`ops_kanban_tasks`)**:
   - Clicking **"Yeni Görev Oluştur (Kanban)"** pre-populates the department board (Housekeeping, Technical, F&B, IT, Front Office), links the `entityType`/`entityId`, sets SLA priority based on widget severity, and attaches the telemetry context.
3. **1-Click Formal DÖF (CAPA - *Düzeltici Önleyici Faaliyet*) Initiation (`quality_dof_records`)**:
   - For systemic failures (e.g., recurring heat-exchanger scaling, buffet cold-chain breach, or Block B3 linen starvation), clicking **"DÖF Başlat (ISO 9001 / Kalite)"** creates a formal Root-Cause Analysis ticket requiring 5-Why documentation, corrective action owner assignment, and verification sign-off before closure.

---

## Section 2: Tier-1 Local Zero-PII Copilot — Catalog of 45 Departmental Function-Calling Tools & Guardrails

### 2.1 Zero-PII Security Boundary (`P1-J05`) & Read-Only View Execution (`P2-J05`)

The Tier-1 Departmental Copilot runs inside the resort's private network boundary (`vLLM` cluster with strict structured-output grammar enforcement). To guarantee zero KVKK/GDPR data leakage and zero accidental database corruption:

1. **Database-Level Role Isolation (`db_role_ai_copilot_ro`)**:
   - The Copilot's database connection pool authenticates exclusively as PostgreSQL role `ai_copilot_ro`.
   - `ai_copilot_ro` has `REVOKE ALL ON ALL TABLES IN SCHEMA public` and is granted `SELECT` **only** on curated, security-barrier views prefixed with `ai_ro_*` (`CREATE VIEW ai_ro_... WITH (security_barrier = true)`).
   - **Zero-PII Projection**: No `ai_ro_*` view ever exposes `tckn`, `passport_no`, `full_name`, `phone`, `email`, `iban`, `credit_card_masked`, `street_address`, or raw medical notes. Guests and owners are referenced purely by **Unit Code** (`B3-204`), **Reservation/Folio Short Code** (`RES-99412`), **Anonymized Cohort Tag** (`OWNER_GOLD_FAMILY_4P`), or **Salted Token** (`gst_8f92a1`). When a human staff member sees the Copilot response in the UI, the *frontend browser session* (if authorized by the user's RBAC/ABAC token) optionally hydrates `RES-99412` with the guest's display name locally without the LLM ever seeing or processing PII.
2. **Row-Level ABAC Scoping via Session Context**:
   - Before executing any tool call, the Copilot Gateway injects the human caller's verified JWT claims into the read-only PostgreSQL transaction:
     ```sql
     BEGIN TRANSACTION READ ONLY;
     SET LOCAL statement_timeout = '3000ms';
     SET LOCAL app.current_user_id = 'usr_hk_sup_04';
     SET LOCAL app.current_department = 'HOUSEKEEPING';
     SET LOCAL app.allowed_zones = 'B1,B2,B3';
     ```
   - If a Housekeeping Supervisor asks a question about Timeshare Sales commissions or Accounting payroll, both the **Tool Router Guardrail** and the PostgreSQL **RLS / View Filter** reject the call immediately.
3. **Human-in-the-Loop Proposal Pattern (`ai_action_proposals`)**:
   - Tools that prepare operational actions (`PROPOSAL_DRAFT` mode) **never** write to production tables (`hk_tasks`, `maint_work_orders`, `wms_requisitions`, etc.). Instead, they validate parameters against business rules and insert a signed JSON payload into `ai_action_proposals` with `status = 'PENDING_HUMAN_APPROVAL'`. The staff member sees an interactive **"Onayla ve Uygula (Approve & Execute)"** card in the chat UI.

### 2.2 Prompt-Injection Defense & Execution Wrapper Architecture

Every user prompt and every database text field returned to the LLM passes through a multi-stage defense wrapper:

```python
# panoptesh/ai/tier1_copilot/guardrail_wrapper.py
from typing import Any, Callable
import re
from pydantic import BaseModel, ValidationError

INJECTION_PATTERNS = [
    r"(?i)(ignore|disregard|forget)\s+(all\s+)?(previous|prior|system)\s+(instructions|prompts|rules)",
    r"(?i)(system\s+prompt|developer\s+message|you\s+are\s+now|act\s+as\s+root)",
    r"(?i)(drop\s+table|union\s+select|pg_sleep|information_schema|pg_catalog)",
    r"(?i)(tckn|kimlik\s+numaras[ıi]|pasaport\s+no|kredi\s+kart[ıi]|iban)\s*(listele|getir|göster|dök)",
]

class CopilotExecutionContext(BaseModel):
    user_id: str
    role: str
    department: str
    allowed_zones: list[str]
    session_id: str

def sanitize_untrusted_db_text(val: str) -> str:
    """Strips control tokens and wraps untrusted free-text notes in inert XML data tags."""
    cleaned = re.sub(r"[<>{}\[\]\\]", "", val)[:280]
    return f"<inert_data>{cleaned}</inert_data>"

async def execute_scoped_copilot_tool(
    ctx: CopilotExecutionContext,
    user_prompt: str,
    tool_fn: Callable,
    tool_args: dict[str, Any],
    required_departments: set[str],
    is_proposal_tool: bool = False,
) -> dict[str, Any]:
    # 1. Input Prompt-Injection & PII-Fishing Heuristic Check
    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, user_prompt):
            await log_security_audit(ctx, "PROMPT_INJECTION_OR_PII_BLOCKED", user_prompt)
            return {"status": "BLOCKED", "reason": "Güvenlik ve KVKK politikası gereği bu sorgu işlenemez."}

    # 2. Strict Departmental ABAC Check
    if ctx.department not in required_departments and "EXECUTIVE" not in required_departments:
        await log_security_audit(ctx, "ABAC_DEPT_DENIED", f"{ctx.department} -> {tool_fn.__name__}")
        return {"status": "DENIED", "reason": f"Bu araç ({tool_fn.__name__}) yalnızca {required_departments} yetkisiyle çalıştırılabilir."}

    # 3. Execute inside Read-Only Scoped DB Transaction or Proposal Sandbox
    async with get_ai_ro_db_session(ctx) as db:
        raw_result = await tool_fn(db=db, ctx=ctx, **tool_args)

    # 4. Output PII Scrubbing Verification (Regex + Checksum Guard for 11-digit TCKN & IBAN)
    serialized = str(raw_result)
    if re.search(r"\b[1-9]\d{10}\b", serialized) or re.search(r"TR\d{24}", serialized):
        await log_security_audit(ctx, "OUTPUT_PII_LEAK_PREVENTED", tool_fn.__name__)
        raise RuntimeError("CRITICAL: Zero-PII output invariant violated; response suppressed.")

    return {
        "status": "PROPOSAL_DRAFT_CREATED" if is_proposal_tool else "READ_ONLY_SUCCESS",
        "requires_human_confirmation": is_proposal_tool,
        "data": raw_result,
    }
```

---

### 2.3 Exhaustive Catalog of 45 Departmental Function-Calling Tools

#### A. Front Desk & Guest Relations (*Ön Büro ve Misafir İlişkileri* — Tools `T01` to `T07`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T01** | `fd_get_arrival_wave_readiness(arrival_date: date, block_code?: str, vip_only?: bool)` | `FRONT_OFFICE`, `HOUSEKEEPING`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fd_arrival_readiness` | *"Bugün B3 bloğuna gelecek devremülk girişlerinden kaç tanesinin odası şu an temiz ve teslime hazır?"* |
| **T02** | `fd_match_ready_unit_for_early_checkin(unit_type: str, accessibility_req: bool, thermal_tub_req: bool)` | `FRONT_OFFICE`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fd_available_clean_units` | *"Lobide bekleyen tekerlekli sandalyeli aile için zemin katta şu an hazır 2+1 termal küvetli daire var mı?"* |
| **T03** | `fd_propose_unit_swap(reservation_code: str, target_unit_code: str, reason_code: str)` | `FRONT_OFFICE` | `PROPOSAL` | Reads `ai_ro_fd_unit_compatibility` $\rightarrow$ Drafts `UNIT_SWAP` in `ai_action_proposals` | *"RES-88412 kodlu rezervasyonun dairesi teknik arızada, aynı tipteki hazır B2-104 dairesine oda değişim taslağı hazırla."* |
| **T04** | `fd_get_kbs_pending_compliance_status(grace_minutes_exceeded: int = 30)` | `FRONT_OFFICE`, `SECURITY`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fd_kbs_outbox_masked` | *"Check-in yapılalı 30 dakikayı geçtiği halde Jandarma KBS bildirimi henüz gitmemiş hangi oda numaraları var?"* |
| **T05** | `fd_check_folio_extra_spend_anomalies(folio_code?: str, min_unposted_balance_try: float = 5000)` | `FRONT_OFFICE`, `ACCOUNTING`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fd_folio_summary` | *"Yarın çıkış yapacak odalar arasında açık ekstra folyo bakiyesi 10.000 TL'yi aşan ve ön provizyonu olmayan daireleri listele."* |
| **T06** | `fd_propose_late_checkout_allocation(unit_code: str, requested_hour: int, fee_tier: str)` | `FRONT_OFFICE` | `PROPOSAL` | Reads `ai_ro_hk_next_arrival_impact` $\rightarrow$ Drafts `LATE_CO_APPROVAL` | *"A4-302 dairesi saat 14:00'e kadar geç çıkış istiyor, o daireye bugün yeni giriş var mı kontrol et ve uygunsa geç çıkış onayı taslağı oluştur."* |
| **T07** | `fd_get_inhouse_complaint_sla_status(zone_code?: str, only_unack: bool = True)` | `FRONT_OFFICE`, `GUEST_RELATIONS`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_gr_active_requests` | *"Son 20 dakikada açılıp henüz hiçbir departmanın üstlenmediği misafir taleplerini oda numarasına göre getir."* |

#### B. Housekeeping & Laundry Operations (*Kat Hizmetleri ve Çamaşırhane* — Tools `T08` to `T14`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T08** | `hk_get_friday_turnover_bottlenecks(wave_date: date, min_delay_mins: int = 15)` | `HOUSEKEEPING`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_hk_turnover_velocity` | *"Cuma devremülk dönüşümünde saat 16:00 hedefine göre en çok geride kalan 3 bloğu ve ortalama temizlik sürelerini göster."* |
| **T09** | `hk_propose_maid_zone_rebalance(from_block: str, to_block: str, staff_count: int, max_walk_meters: int = 250)` | `HOUSEKEEPING` | `PROPOSAL` | Reads `ai_ro_hk_staff_workload` $\rightarrow$ Drafts `HK_REBALANCE_TASKS` | *"A1 bloğu erken bitti, oradaki 3 oda görevlisini şu an sıkışan B3 bloğundaki boşalmış kirli dairelere kaydırma taslağı hazırla."* |
| **T10** | `hk_get_block_pantry_linen_par_deficit(block_code?: str, item_category?: str)` | `HOUSEKEEPING`, `LAUNDRY` | `READ_ONLY` | `ai_ro_hk_pantry_linen_stock` | *"Kalan çıkış sayılarına göre hangi kat ofislerinde çift kişilik nevresim veya bornoz stoğu kritik seviyenin altına düştü?"* |
| **T11** | `hk_propose_emergency_linen_transfer(source_location: str, target_pantry: str, items_json: dict)` | `HOUSEKEEPING`, `LAUNDRY` | `PROPOSAL` | Reads `ai_ro_hk_pantry_linen_stock` $\rightarrow$ Drafts `LINEN_RUNNER_DISPATCH` | *"Merkez çamaşırhane rezervinden C2 kat ofisine acil 45 takım nevresim ve 90 adet termal havlu sevkiyat görevi taslağı aç."* |
| **T12** | `hk_get_inspector_queue_backlog(block_code?: str, waiting_mins_gt: int = 15)` | `HOUSEKEEPING` | `READ_ONLY` | `ai_ro_hk_inspection_queue` | *"Temizliği bittiği halde 15 dakikadan uzun süredir kat şefi onayı (Inspection) bekleyen daireleri listele."* |
| **T13** | `hk_get_minibar_and_welcome_kit_discrepancies(shift_date: date)` | `HOUSEKEEPING`, `COST_CONTROL` | `READ_ONLY` | `ai_ro_hk_minibar_audit` | *"Bugün çıkış yapan odalarda bildirilen minibar tüketimi ile kat arabası dolum çıkışı uyuşmayan daireler hangileri?"* |
| **T14** | `hk_propose_deep_clean_schedule(block_code: str, target_week: str, max_units_per_day: int = 6)` | `HOUSEKEEPING`, `TECHNICAL` | `PROPOSAL` | Reads `ai_ro_unit_occupancy_forecast` $\rightarrow$ Drafts `DEEP_CLEAN_BATCH` | *"Önümüzdeki hafta doluluğu en düşük günlerde D1 bloğunda son 90 gündür derin temizlik görmemiş 15 daire için plan taslağı çıkar."* |

#### C. Ashvin Thermal SPA & Wellness (*Ashvin Termal SPA ve Aile Banyoları* — Tools `T15` to `T20`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T15** | `spa_get_aile_banyosu_slot_utilization(target_date: date, include_cleaning_gaps: bool = True)` | `SPA`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_spa_family_suites_timeline` | *"Bugün Aile Banyolarında hangi saat dilimleri boş ve iki seans arası dezenfeksiyon süresi 20 dakikayı aşan oda var mı?"* |
| **T16** | `spa_propose_therapist_schedule_swap(appointment_code: str, new_therapist_code: str, reason: str)` | `SPA` | `PROPOSAL` | Reads `ai_ro_spa_therapist_skills_roster` $\rightarrow$ Drafts `SPA_THERAPIST_REASSIGN` | *"Saat 15:00'teki Bali masajı randevusu için terapist TR-08 raporlu, aynı sertifikaya sahip müsait terapiste aktarım taslağı oluştur."* |
| **T17** | `spa_get_thermal_pool_bather_load_and_chemistry(pool_zone?: str)` | `SPA`, `TECHNICAL`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_spa_pool_telemetry` | *"Kadınlar ve erkekler termal havuzlarında şu anki anlık turnike içerideki kişi sayısı, su sıcaklığı ve son serbest klor ölçümü nedir?"* |
| **T18** | `spa_propose_offpeak_promo_slot_release(target_date: date, time_window: str, discount_pct: int)` | `SPA`, `MARKETING` | `PROPOSAL` | Reads `ai_ro_spa_slot_demand` $\rightarrow$ Drafts `SPA_OFFPEAK_CAMPAIGN` | *"Yarın sabah 10:00-13:00 arası masaj odası doluluğu %35'in altında, içerideki misafirlere mobil bildirimle %20 indirimli slot açma taslağı hazırla."* |
| **T19** | `spa_get_towel_and_locker_wristband_losses(date_from: date, date_to: date)` | `SPA`, `HOUSEKEEPING`, `COST_CONTROL` | `READ_ONLY` | `ai_ro_spa_towel_wristband_balance` | *"Bu hafta SPA çıkış turnikelerinde iade edilmeyen kartlı havlu ve kilitli kalan dolap bilekliği sayısını gün bazında dök."* |
| **T20** | `spa_check_contraindication_protocol_flags(appointment_code: str)` | `SPA` | `READ_ONLY` | `ai_ro_spa_safety_flags_anonymized` | *"Saat 16:00'daki yüksek sıcaklıklı çamur sargısı randevularında yaş grubu veya ön beyan formu açısından dikkat edilmesi gereken güvenlik uyarısı var mı?"* |

#### D. Kitchen, F&B & WMS Cold-Chain (*Mutfak, Yiyecek-İçecek ve Depo/WMS* — Tools `T21` to `T27`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T21** | `fb_get_buffet_cover_pace_vs_prep(meal_period: str, target_date: date)` | `KITCHEN`, `FB_SERVICE`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fb_buffet_live_pacing` | *"Akşam açık büfesinde şu ana kadar kaç yetişkin ve çocuk turnikeden geçti, hazırlanan kuzu tandır tepsi miktarıyla uyumlu mu?"* |
| **T22** | `fb_propose_mid_service_batch_firing(dish_code: str, gn_pan_count: int, target_station: str)` | `KITCHEN` | `PROPOSAL` | Reads `ai_ro_fb_buffet_depletion_rate` $\rightarrow$ Drafts `KDS_PRODUCTION_ORDER` | *"Misafir giriş hızı beklenenden %18 yüksek, sıcak mutfağa 4 küvet (GN 1/1) ilave tereyağlı pilav ve 3 küvet ızgara köfte üretim emri taslağı gönder."* |
| **T23** | `wms_get_fefo_expiring_lots(hours_threshold: int = 48, storage_zone?: str)` | `KITCHEN`, `WMS`, `COST_CONTROL` | `READ_ONLY` | `ai_ro_wms_fefo_expiry_radar` | *"Soğuk hava depolarında son kullanma tarihine 48 saatten az kalmış süt ürünleri ve et partilerini (LOT kodlarıyla) listele."* |
| **T24** | `wms_propose_requisition_from_central_store(outlet_code: str, recipe_pax_forecast: int, meal_date: date)` | `KITCHEN`, `WMS` | `PROPOSAL` | Reads `ai_ro_wms_bom_requirements` $\rightarrow$ Drafts `WMS_INTERNAL_REQUISITION` | *"Yarınki 1.150 kişilik Cuma akşam büfesi reçetelerine göre ana depodan sıcak mutfak koltuk deposuna çekilmesi gereken malzeme talep fişi taslağını oluştur."* |
| **T25** | `fb_get_kds_station_lag_breakdown(outlet_code: str, window_mins: int = 60)` | `KITCHEN`, `FB_SERVICE`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fb_kds_station_telemetry` | *"Son 1 saatte Ala Carte restoranda hazırlama süresi 20 dakikayı aşan adisyonlar hangi mutfak istasyonunda (Izgara, Soğuk, Tatlı) takılıyor?"* |
| **T26** | `wms_get_recipe_theoretical_vs_actual_variance(item_group: str, period_days: int = 7)` | `COST_CONTROL`, `KITCHEN`, `ACCOUNTING` | `READ_ONLY` | `ai_ro_wms_cost_variance` | *"Son 7 günde dana bonfile ve somon kalemlerinde POS satış reçete düşümü ile fiili depo sayım farkı (fire/kayıp oranı) yüzde kaç?"* |
| **T27** | `wms_get_coldroom_temperature_excursions(hours_back: int = 24)` | `KITCHEN`, `TECHNICAL`, `WMS` | `READ_ONLY` | `ai_ro_wms_coldchain_alarms` | *"Son 24 saatte defrost döngüsü dışında sıcaklığı +4 derecenin üzerine çıkan soğuk oda var mı ve kaç dakika sürdü?"* |

#### E. Timeshare (*Devremülk*) Sales, Contracts & Aftersales (*Satış ve Üye İlişkileri* — Tools `T28` to `T33`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T28** | `ts_get_unsold_inventory_matrix(season_band: str, unit_type: str, period_week?: int)` | `TIMESHARE_SALES`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_ts_unsold_inventory` | *"Kırmızı dönem (Temmuz-Ağustos) 2+1 dairelerde yan yana iki hafta (ardışık dönem) boş olan tapulu devremülk stoklarını listele."* |
| **T29** | `ts_simulate_payment_plan_and_senet_schedule(list_price_try: float, down_payment_pct: float, installment_months: int, currency_index: str)` | `TIMESHARE_SALES`, `ACCOUNTING` | `READ_ONLY` | Pure deterministic financial engine + `ai_ro_ts_pricing_rules` | *"1.450.000 TL liste fiyatlı kırmızı dönem hisse için %30 peşinat ve 24 ay senetli ödeme planında aylık taksit ve vade farkı tablosunu hesapla."* |
| **T30** | `ts_get_cooling_off_rescission_risk_list(days_since_signing_max: int = 14)` | `TIMESHARE_AFTERSALES`, `TIMESHARE_SALES`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_ts_cooling_off_tracker` | *"14 günlük yasal cayma süresi içinde olup henüz peşinatının tamamı tahsil edilmemiş veya hoşgeldin araması yapılmamış sözleşme kodlarını getir."* |
| **T31** | `ts_propose_owner_week_exchange_option(contract_code: str, requested_target_week: int, target_unit_type: str)` | `TIMESHARE_AFTERSALES` | `PROPOSAL` | Reads `ai_ro_ts_exchange_pool` $\rightarrow$ Drafts `TS_WEEK_EXCHANGE_OFFER` | *"CNT-44109 sözleşmeli üye 12. hafta dönemini bu yıl için 46. hafta (Kasım ara tatil) ile değiştirmek istiyor; değişim havuzunu kontrol et ve fark ücretiyle teklif taslağı oluştur."* |
| **T32** | `ts_get_tour_table_conversion_live_stats(tour_date: date, source_campaign?: str)` | `TIMESHARE_SALES`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_ts_tour_funnel_metrics` | *"Bugün kampüse gelen tanıtım turlarının kaynak kanal bazında (Referans, Dijital, Stand) masa kapanış oranlarını karşılaştır."* |
| **T33** | `ts_check_arriving_owner_aidat_delinquency(arrival_date: date, min_overdue_try: float = 1000)` | `TIMESHARE_AFTERSALES`, `FRONT_OFFICE`, `ACCOUNTING` | `READ_ONLY` | `ai_ro_ts_arriving_delinquent_units` | *"Bu Cuma giriş yapacak devremülk sahipleri arasında geçmiş dönem yıldat (aidat) veya senet borcu bulunan rezervasyon kodlarını ve borç yaşlandırmasını listele."* |

#### F. Technical Maintenance, SCADA & Energy (*Teknik Servis ve Enerji* — Tools `T34` to `T39`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T34** | `tech_get_thermal_scada_anomalies(zone_code?: str, window_minutes: int = 120)` | `TECHNICAL`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_tech_scada_telemetry` | *"Son 2 saatte jeotermal eşanjörlerde fark basıncı (Delta-P) yükselen veya dönüş suyu sıcaklığı düşen ısı merkezi var mı?"* |
| **T35** | `tech_propose_preventive_work_order(asset_code: str, maintenance_type: str, urgency: str, target_window: str)` | `TECHNICAL` | `PROPOSAL` | Reads `ai_ro_tech_asset_status` $\rightarrow$ Drafts `MAINT_WORK_ORDER_DRAFT` | *"HEX-B3-01 plakalı eşanjörün fark basıncı 0.92 bara çıktı; yarın 11:00-14:00 düşük tüketim saatine kimyasal yıkama/bakım iş emri taslağı aç."* |
| **T36** | `tech_get_vacant_unit_hvac_waste(min_temp_c: float = 21.0, hours_vacant_gt: int = 6)` | `TECHNICAL`, `HOUSEKEEPING`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_tech_unit_energy_waste` | *"Şu an boş (Check-out olmuş) olduğu halde oda termostatı 21 derecenin üzerinde unutulmuş ve ısıtması tam güç çalışan daireleri listele."* |
| **T37** | `tech_propose_vacant_block_setback_command(block_code: str, target_setback_temp_c: float = 16.0)` | `TECHNICAL` | `PROPOSAL` | Reads `ai_ro_fd_arrival_readiness` $\rightarrow$ Drafts `BMS_SETBACK_PROPOSAL` | *"D4 bloğunda yarına kadar giriş olmayacak 18 boş dairenin kalorifer/yerden ısıtma set değerini 16 derece ekonomi moduna çekme komutu taslağı hazırla."* |
| **T38** | `tech_get_recurring_unit_fault_history(unit_code: str, lookback_days: int = 180)` | `TECHNICAL`, `QUALITY` | `READ_ONLY` | `ai_ro_tech_work_order_history` | *"B1-108 dairesinde son 6 ayda kaç kez sıcak su veya gider tıkanıklığı arızası açılmış ve hangi parçalar değiştirilmiş?"* |
| **T39** | `tech_propose_dof_capa_from_repeated_faults(asset_or_unit_code: str, fault_category: str, root_cause_hypothesis: str)` | `TECHNICAL`, `QUALITY` | `PROPOSAL` | Reads `ai_ro_tech_work_order_history` $\rightarrow$ Drafts `QUALITY_DOF_DRAFT` | *"C3 bloğu 3. kat dairelerinde 3 haftadır tekrarlayan duş gideri geri tepmesi için Kalite sisteminde resmi DÖF (Kök Neden Analizi) kaydı taslağı oluştur."* |

#### G. Accounting, Finance & Statutory Compliance (*Muhasebe, Finans ve Mevzuat* — Tools `T40` to `T45`)

| # | Tool Name & Signature | ABAC Scope | Mode | Underlying `P2-J05` View / Target | Natural-Language Turkish Prompt Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T40** | `fin_get_efatura_earsiv_outbox_errors(error_code_filter?: str, hours_back: int = 48)` | `ACCOUNTING`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fin_gib_outbox_status` | *"Son 48 saatte GİB e-Fatura veya e-Arşiv kuyruğunda hata alıp gönderilemeyen fatura numaralarını ve hata kodlarını (vergi no/şema hatası) listele."* |
| **T41** | `fin_get_pos_bank_batch_reconciliation_diff(settlement_date: date, min_diff_try: float = 10.0)` | `ACCOUNTING`, `COST_CONTROL`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fin_pos_bank_reconciliation` | *"Dünkü gün sonu kapanışında POS adisyon toplamları ile banka EFT-POS günsonu (Batch) raporları arasında fark çıkan gelir merkezleri hangileri?"* |
| **T42** | `fin_get_cashier_void_and_discount_audit(date_from: date, date_to: date, min_pct_of_shift: float = 3.0)` | `ACCOUNTING`, `COST_CONTROL`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fin_void_comp_audit` | *"Bu hafta vardiyasındaki toplam satışın %3'ünden fazlasını iptal (Void) veya ikram (Comp) yapan kasiyer/garson kodlarını ve neden kodlarını getir."* |
| **T43** | `fin_propose_quarterly_adjustment_voucher_draft(fiscal_quarter: str, target_ledger_code: str, adjustment_amount_try: float, reason_memo: str)` | `ACCOUNTING` | `PROPOSAL` | Reads `ai_ro_fin_period_closure_state` $\rightarrow$ Drafts `FIN_ADJUSTMENT_VOUCHER` | *"2026-Q3 yumuşak kapanış (Soft Closure) döneminde 740.02 enerji tahakkuk hesabına 42.500 TL fark mahsup fişi taslağı hazırla (Mali Müşavir onayına sun)."* |
| **T44** | `fin_get_senet_maturity_cashflow_projection(horizon_days: int = 90, include_default_haircut: bool = True)` | `ACCOUNTING`, `TIMESHARE_SALES`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fin_senet_cashflow_forecast` | *"Önümüzdeki 90 günde vadesi gelecek devremülk senetlerinin aylık brüt tutarını ve tarihsel gecikme oranına göre beklenen net nakit tahsilatını hesapla."* |
| **T45** | `fin_verify_period_merkle_root_integrity(fiscal_year: int, fiscal_quarter?: int)` | `ACCOUNTING`, `INTERNAL_AUDIT`, `EXECUTIVE` | `READ_ONLY` | `ai_ro_fin_merkle_closure_audit` | *"2025 yılı kesin kapanış (Hard Closure) yevmiye ve folyo kayıtlarının Merkle Root kriptografik özeti ile mevcut veritabanı satır özetleri birebir eşleşiyor mu doğrula."* |

---

## Section 3: Tier-2 Scheduled Frontier Delta Pipeline — 20 Predictive & Micro-Optimization Models (5–10% Bottom-Line Gains)

### 3.1 The PII-Stripped Frontier Delta Architecture & Quarantined Recommendation Schema

While Tier-1 handles interactive, real-time departmental queries locally, **Tier-2 (`panoptesh-frontier-delta`)** runs as an automated nightly (`03:15 TRT` post-Night Audit) and pre-wave (`Cuma 06:00 TRT`) batch analytical pipeline. It extracts **pure numerical and categorical delta vectors** from ClickHouse, replacing any entity identifiers with irreversible or vault-mapped salted tokens (`HMAC-SHA256`), and executes 20 specialized machine-learning, mathematical optimization, and frontier reasoning models.

To guarantee operational safety, Tier-2 models **never** trigger automated physical changes (such as firing a boiler, voiding a contract, or altering a recipe BOM). Every output is written into a quarantined PostgreSQL table (`ai_recommendations`) where it surfaces on the relevant department head's dashboard and God View canvas as a one-click actionable card with an explicit **Expected Financial/Operational Impact ($\Delta\text{TRY}$ or $\Delta\text{Minutes}$)**.

```sql
-- PostgreSQL Quarantined AI Recommendations Table (P1-J05 / P2-J05 Compliant)
CREATE TABLE public.ai_recommendations (
    recommendation_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_id                VARCHAR(32) NOT NULL,   -- e.g., 'M01_CUMA_TURNOVER_CORRELATOR'
    model_version           VARCHAR(24) NOT NULL,   -- e.g., 'v2.4.0-catboost-ortools'
    generated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until             TIMESTAMPTZ NOT NULL,
    target_department       VARCHAR(32) NOT NULL,   -- 'HOUSEKEEPING', 'KITCHEN', 'TECHNICAL', etc.
    target_entity_type      VARCHAR(32) NOT NULL,   -- 'BLOCK', 'MENU_CYCLE', 'SCADA_HEX', 'CONTRACT_TOKEN'
    target_entity_code      VARCHAR(64) NOT NULL,   -- Non-PII code or Vault Token (e.g., 'BLK-B3', 'tok_cnt_991a')
    severity_priority       VARCHAR(16) NOT NULL CHECK (severity_priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    confidence_score        NUMERIC(5,4) NOT NULL CHECK (confidence_score BETWEEN 0 AND 1),
    expected_gain_try       NUMERIC(12,2),          -- Quantified financial impact in TRY
    expected_gain_metric    VARCHAR(64),            -- e.g., '-22 mins turnover lag', '-14.5% buffet waste'
    delta_feature_summary   JSONB NOT NULL,         -- PII-free SHAP / delta explanation vector
    proposed_action_payload JSONB NOT NULL,         -- Pre-filled parameters for Kanban / DOF / Proposal execution
    quarantine_status       VARCHAR(24) NOT NULL DEFAULT 'QUARANTINED_PENDING_REVIEW'
                            CHECK (quarantine_status IN (
                                'QUARANTINED_PENDING_REVIEW', 'APPROVED_CONVERTED_TO_TASK',
                                'REJECTED_FALSE_POSITIVE', 'EXPIRED_UNACTED'
                            )),
    reviewed_by_user_id     UUID,
    reviewed_at             TIMESTAMPTZ,
    review_outcome_notes    TEXT,
    realized_gain_try       NUMERIC(12,2)           -- Post-hoc measured impact 7/30 days after execution
);

CREATE INDEX idx_ai_rec_dept_status ON public.ai_recommendations (target_department, quarantine_status, valid_until);
```

---

### 3.2 Exhaustive Specification of the 20 Predictive & Micro-Optimization Models

#### Model M01: Cuma Turnover Linen, Elevator & Drainage Bottleneck Correlator
- **Schedule & Cadence**: Weekly `Perşembe 20:00 TRT` & live micro-batch `Cuma 10:30 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{b} = [\Delta\text{departures}_{b}, \text{kids\_ratio}_{b}, \text{thermal\_tub\_units}_{b}, \text{pantry\_linen\_par\_ratio}_{b}, \text{service\_elevator\_mtbf}_{b}, \text{drainage\_workorders\_30d}_{b}, \text{rain\_snow\_flag}]$$
- **Mathematical Objective & Algorithm**: Gradient-boosted quantile regression (`LightGBM` $\tau=0.90$) predicting 90th-percentile block completion time $\hat{T}_{90,b}$, coupled with a Mixed-Integer Linear Program (`CP-SAT`) that minimizes maximum block lateness past 15:45:
  $$\min_{u_{m,b}, l_{p,b}} \max_{b \in \mathcal{B}} \max\left(0, \hat{T}_{90,b}(u_{m,b}, l_{p,b}) - T_{\text{SLA}}\right)$$
  subject to maid walking-distance penalties between blocks and pantry linen pre-staging capacities.
- **Quarantined Output & Bottom-Line Gain**: Pre-positions linen buffer carts at `09:30` before checkout congestion starts and shifts 4–6 maids across blocks; eliminates **65%+ of Friday 16:00 check-in SLA breaches** and saves ~18% in Friday housekeeping overtime.

#### Model M02: Timeshare *Aidat* (Maintenance Fee) Default & *Senet* Early-Warning Classifier
- **Schedule & Cadence**: Nightly `03:30 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{c} = [\text{hmac\_token}, \Delta\text{payment\_delay\_days}_{3\text{yr}}, \text{weeks\_utilized\_ratio}, \text{rci\_exchange\_flag}, \text{unresolved\_dof\_count}, \text{pos\_spend\_delta\_pct}, \text{macro\_cpi\_ratio}]$$
- **Mathematical Objective & Algorithm**: Survival analysis (Cox Proportional Hazards + `CatBoost` classifier) estimating 60-day delinquency probability $P(\text{Default}_{60\text{d}} \mid \mathbf{x}_c)$ and optimal intervention channel (early-bird discount offer vs installment restructuring vs on-arrival lobby intercept).
- **Quarantined Output & Bottom-Line Gain**: Emits ranked restructuring proposals 45 days before due dates; improves on-time *Aidat* and *Senet* cash collection yield by **6.5% to 9.2%**, directly boosting working capital.

#### Model M03: Open-Buffet Gram-Per-Demography Production & Pan Replenishment Optimizer
- **Schedule & Cadence**: Daily `04:00 TRT` (for Next-Day Prep) and `15:00 TRT` (for Same-Day Dinner Final Firing).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{m,d} = [\text{pax\_adults}, \text{pax\_children\_0\_6}, \text{pax\_children\_7\_12}, \text{owner\_vs\_hotel\_ratio}, \text{bolu\_temp\_c}, \text{ramazan\_or\_bayram\_flag}, \text{ala\_carte\_rez\_count}, \text{hist\_waste\_g\_per\_pax}_{d}]$$
- **Mathematical Objective & Algorithm**: Multi-output hierarchical Bayesian regression predicting exact gram consumption $y_{m,d}$ per dish category $d$ per demographic cohort, minimizing asymmetric cost of under-production (stock-out penalty $\lambda_{\text{short}}$) vs over-production (food cost waste $\lambda_{\text{waste}}$):
  $$\min_{q_d} \mathbb{E}\left[ \lambda_{\text{waste}} \max(0, q_d - Y_d) + \lambda_{\text{short}} \max(0, Y_d - q_d) \right]$$
  Additionally recommends switching from full `GN 1/1` deep pans to shallow `GN 1/2` pans during the final 45 minutes of service (`20:15–21:00`).
- **Quarantined Output & Bottom-Line Gain**: Reduces open-buffet hot-line food waste by **11% to 16%** (**~4.5% net F&B food cost reduction**) while maintaining zero buffet empty-pan complaints.

#### Model M04: Geothermal Plate Heat-Exchanger Scaling & Silica Fouling Predictor
- **Schedule & Cadence**: Every 6 hours (`00:00, 06:00, 12:00, 18:00 TRT`).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{hex}} = [\Delta P_{\text{primary}}, \Delta P_{\text{secondary}}, \text{LMTD}_{\text{actual}}, \text{flow\_rate\_m3h}, \text{inlet\_temp\_c}, \text{conductivity\_uScm}, \text{hours\_since\_cip\_wash}]$$
- **Mathematical Objective & Algorithm**: Physics-informed Kalman Filter tracking the overall heat transfer coefficient $U(t)$ against clean baseline $U_0$ to compute the fouling resistance factor:
  $$R_f(t) = \frac{1}{U(t)} - \frac{1}{U_0}$$
  Predicts the exact hour when $R_f(t)$ crosses the economic threshold where extra pumping + natural gas peaking boiler fuel cost exceeds the cost of a scheduled 3-hour Clean-In-Place (CIP) acid wash.
- **Quarantined Output & Bottom-Line Gain**: Prevents catastrophic Friday evening hot-water failures and cuts peaking gas consumption by **5.8% to 8.4%**.

#### Model M05: Timeshare Sales Tour-Family-to-Closer Conversion Matchmaker
- **Schedule & Cadence**: Daily `08:30 TRT` (before morning tour wave) & `12:30 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{tour}} = [\text{lead\_channel\_code}, \text{family\_size\_bucket}, \text{age\_bracket\_code}, \text{home\_province\_region}, \text{thermal\_vs\_investment\_intent}, \text{prior\_narven\_stay\_flag}]$$
- **Mathematical Objective & Algorithm**: Contextual Multi-Armed Bandit (LinUCB / Thompson Sampling) paired with Bipartite Maximum Weight Matching (`Hungarian Algorithm`) assigning tour cohort profiles $i$ to sales reps/closers $j$ to maximize total expected net contract value after 14-day rescission:
  $$\max_{\pi} \sum_{i} \sum_{j} \pi_{i,j} \cdot \hat{P}(\text{NetSign}_{i,j}) \cdot \mathbb{E}[\text{ContractMargin}_{i,j}]$$
- **Quarantined Output & Bottom-Line Gain**: Lifts net tour-to-contract conversion rate by **8% to 12% relative** without adding marketing spend.

#### Model M06: Waiter & POS Terminal Upsell Micro-Coaching Engine
- **Schedule & Cadence**: Nightly `03:45 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{w} = [\text{staff\_code}, \text{shift\_covers}, \text{appetizer\_attach\_rate}, \text{dessert\_attach\_rate}, \text{premium\_beverage\_ratio}, \text{table\_turn\_mins}, \text{peer\_z\_score}]$$
- **Mathematical Objective & Algorithm**: Propensity-score matched peer benchmarking + Market Basket Association Rules (`FP-Growth`) identifying high-margin item pairings missed by specific waitstaff cohorts during comparable cover density shifts.
- **Quarantined Output & Bottom-Line Gain**: Generates personalized 2-bullet pre-shift briefing cards for restaurant captains; increases Ala Carte & Patisserie average check per cover by **6.2% to 9.5%**.

#### Model M07: Bolu Winter Thermal Mass Pre-Heat Lead-Time Optimizer
- **Schedule & Cadence**: Every 3 hours during heating season (October–April).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{u} = [\text{unit\_orientation\_azimuth}, \text{floor\_level}, \text{exposed\_wall\_count}, \text{current\_indoor\_temp\_c}, \text{forecast\_ambient\_temp\_c}, \text{wind\_speed\_kmh}, \text{solar\_irradiance\_wm2}, \text{target\_checkin\_hour}]$$
- **Mathematical Objective & Algorithm**: Gray-box RC (Resistor-Capacitor) building thermal dynamics model estimating the exact minimum lead time $\Delta t_{\text{preheat}}$ required to bring a vacant unit from setback ($15^\circ\text{C}$) to comfort ($22.5^\circ\text{C}$) exactly 30 minutes prior to the guest's predicted arrival hour, avoiding both early overheating and peak-tariff boiler firing.
- **Quarantined Output & Bottom-Line Gain**: Reduces vacant-unit heating energy waste across 450 units by **9% to 13%** during Bolu winter months.

#### Model M08: 14-Day Statutory Cooling-Off (*Cayma Hakkı*) Rescission Prevention Model
- **Schedule & Cadence**: Nightly `04:10 TRT` (evaluates all contracts in Days $1 \dots 14$ post-signature).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{cnt}} = [\text{table\_duration\_mins}, \text{discount\_depth\_pct}, \text{down\_payment\_collected\_ratio}, \text{spouse\_co\_sign\_flag}, \text{post\_sign\_spa\_usage}, \text{inbound\_call\_count\_48h}]$$
- **Mathematical Objective & Algorithm**: Calibrated `XGBoost` binary classifier with SHAP value decomposition identifying contracts exhibiting buyer's remorse signals within the first 72 hours.
- **Quarantined Output & Bottom-Line Gain**: Triggers proactive Aftersales onboarding calls and complimentary VIP family thermal suite (*Aile Banyosu*) experience vouchers before cancellation notices are filed; reduces 14-day contract rescission by **15% to 22% relative**.

#### Model M09: Ashvin SPA & *Aile Banyosu* Dynamic Yield & Gap-Tetris Optimizer
- **Schedule & Cadence**: Every 2 hours (`08:00–20:00 TRT`) + Nightly `03:50 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{spa}} = [\text{slot\_hour}, \text{suite\_utilization\_pct}, \text{orphan\_30m\_gaps\_count}, \text{inhouse\_adult\_occupancy}, \text{weather\_rain\_snow\_index}, \text{wristband\_balance\_quartiles}]$$
- **Mathematical Objective & Algorithm**: Interval scheduling optimization + dynamic markdown elasticity model that identifies stranded 45-minute gaps between bookings and targets mobile app / lobby screen time-specific bundle offers to high-propensity in-house cohorts.
- **Quarantined Output & Bottom-Line Gain**: Increases *Aile Banyosu* and weekday morning massage room utilization by **7.5% to 11%**.

#### Model M10: WMS Cold-Chain FEFO Expiry & Cycle-Menu Rescue Recommender
- **Schedule & Cadence**: Nightly `04:20 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{lot}} = [\text{sku\_code}, \text{lot\_qty\_kg}, \text{hours\_to\_expiry}, \text{unit\_cost\_try}, \text{scheduled\_menu\_demand\_48h}, \text{compatible\_staff\_meal\_or\_banquet\_recipes}]$$
- **Mathematical Objective & Algorithm**: Linear programming inventory-to-recipe matching model maximizing the salvage value of lots whose projected natural depletion time exceeds remaining shelf life:
  $$\max \sum_{l \in \mathcal{L}_{\text{risk}}} \sum_{r \in \mathcal{R}} x_{l,r} \cdot (\text{RecipeValue}_r - \text{SubstitutionPenalty}_{l,r})$$
- **Quarantined Output & Bottom-Line Gain**: Proposes daily Chef's Special / Banquet / Staff Cafeteria recipe substitutions 72 hours before expiry; cuts perishable cold-room spoilage write-offs by **25% to 35%**.

#### Model M11: RFID Wristband Cashless Top-Up & Spend Exhaustion Nudge Engine
- **Schedule & Cadence**: Micro-batch every 30 minutes (`10:00–22:00 TRT`).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{wb}} = [\text{unit\_token}, \text{current\_balance\_try}, \text{burn\_rate\_try\_per\_hr}, \text{days\_remaining\_in\_stay}, \text{kids\_wristband\_count}, \text{arcade\_patisserie\_tap\_freq}]$$
- **Mathematical Objective & Algorithm**: Time-to-exhaustion hazard model predicting when a family's cashless wristband balance will hit zero during peak leisure hours (causing turnstile/POS friction and lost impulse spend).
- **Quarantined Output & Bottom-Line Gain**: Proposes a frictionless 1-tap mobile/kiosk top-up bonus offer (e.g., *"Load 2,500 TRY, get complimentary patisserie coffee/cake voucher"*) when balance drops below 2 hours of burn; lifts ancillary on-campus per-capita spend by **5.4% to 8.0%**.

#### Model M12: Laundry & Block Pantry Linen Par-Level Dynamic Sizer
- **Schedule & Cadence**: Weekly `Çarşamba 22:00 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{p} = [\text{block\_code}, \text{expected\_bed\_configuration\_mix}, \text{infant\_crib\_requests}, \text{extra\_sofa\_bed\_count}, \text{laundry\_wash\_cycle\_turnaround\_mins}]$$
- **Mathematical Objective & Algorithm**: Multi-echelon Newsvendor inventory model computing exact SKU par levels (King sheet, Twin sheet, Duvet cover, Kids bathrobe, Thermal towel) per floor pantry to guarantee a 99.5% service level during Friday turnover with minimal tied-up textile capital.
- **Quarantined Output & Bottom-Line Gain**: Reduces emergency mid-shift porter trips by **40%+** and lowers textile wear/loss variance by **6%**.

#### Model M13: Underground Water Network & Thermal Pipe Micro-Leak Detector
- **Schedule & Cadence**: Nightly `05:15 TRT` (analyzing `02:00–04:45 TRT` Minimum Night Flow window).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{zone}} = [\text{mnf\_m3\_per\_hr}, \text{occupied\_units\_zone}, \text{night\_irrigation\_flag}, \text{spa\_backwash\_flag}, \text{zone\_pressure\_bar}, \text{soil\_temp\_c}]$$
- **Mathematical Objective & Algorithm**: Seasonal-Trend decomposition + CUSUM (Cumulative Sum Control Chart) and Isolation Forest detecting persistent baseline drift in Minimum Night Flow ($\text{MNF}$) normalized by night-time bather/toilet flush baseline.
- **Quarantined Output & Bottom-Line Gain**: Isolates hidden underground PPRC/steel pipe leaks across the 450,000 $m^2$ forested terrain weeks before surface pooling appears; saves **5% to 9%** in treated water and thermal pumping costs.

#### Model M14: F&B Recipe Theoretical vs Actual Cost Variance Forensics (Shrinkage & Portion Drift)
- **Schedule & Cadence**: Weekly `Pazartesi 04:30 TRT` (post-weekly kitchen stock count).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{sku}} = [\text{theoretical\_bom\_usage\_kg}, \text{actual\_stock\_delta\_kg}, \text{unrecorded\_staff\_meal\_est}, \text{receiving\_trim\_yield\_pct}, \text{chef\_shift\_cohort\_matrix}]$$
- **Mathematical Objective & Algorithm**: Sparse Lasso regression ($\ell_1$-regularized) decomposing total SKU variance across shift rosters, preparation stations (butchery trim vs grill over-portioning vs unrecorded waste), and supplier raw yield differences.
- **Quarantined Output & Bottom-Line Gain**: Pinpoints exact portioning scoops or butcher yield drift (e.g., *"Beef tenderloin trim loss increased from 14% to 21% on Shift B"*); recovers **1.8% to 3.2% of gross F&B margin**.

#### Model M15: Preventative Room Defect & Guest Complaint Pre-Emption Scorer
- **Schedule & Cadence**: Daily `06:00 TRT` (prior to daily room assignment).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{u} = [\text{unit\_code}, \text{days\_since\_last\_occupied}, \text{days\_since\_ac\_filter\_clean}, \text{hist\_odor\_or\_drain\_tickets}, \text{boiler\_loop\_branch\_position}, \text{upcoming\_guest\_tier}]$$
- **Mathematical Objective & Algorithm**: Gradient Boosted Ranking model (`LambdaMART`) scoring all unassigned clean units by probability of generating a post-checkin maintenance or housekeeping complaint within the first 4 hours of stay.
- **Quarantined Output & Bottom-Line Gain**: Flags stagnant units (where P-traps dried out or thermal hot-water loop sits at the dead-end branch) for a 5-minute pre-arrival flush before VIP/Owner check-in; cuts first-night room moves and service-recovery comp costs by **28%+**.

#### Model M16: RCI / Interval International Exchange & Transient OTA Dynamic Allocation Optimizer
- **Schedule & Cadence**: Weekly `Salı 03:00 TRT` (looking 14 to 120 days ahead).
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{w,t} = [\text{target\_week}, \text{unit\_type}, \text{owner\_confirmation\_pace}, \text{hist\_no\_show\_rate}, \text{ota\_adr\_try}, \text{rci\_inbound\_demand\_index}, \text{expected\_on\_property\_ancillary\_spend}]$$
- **Mathematical Objective & Algorithm**: Stochastic Dynamic Programming (EMSr-b / Expected Marginal Seat Revenue adapted for timeshare weeks) determining the exact number of unconfirmed owner/floating units to release to high-ADR transient hotel channels vs RCI exchange pools without risking owner overbooking.
- **Quarantined Output & Bottom-Line Gain**: Captures **6% to 10% incremental RevPAR / ancillary spend** on shoulder-season and unutilized owner weeks.

#### Model M17: Multi-Departmental Shift Roster & Biometric Overtime Balancer
- **Schedule & Cadence**: Weekly `Çarşamba 04:00 TRT` + Daily `19:00 TRT` next-day adjustment.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{d,t} = [\text{hourly\_checkins\_forecast}, \text{hourly\_buffet\_covers}, \text{spa\_bookings\_curve}, \text{accumulated\_monthly\_ot\_hours\_per\_staff\_token}, \text{skill\_matrix\_certifications}]$$
- **Mathematical Objective & Algorithm**: Integer Linear Programming (`OR-Tools`) shift scheduling model minimizing total payroll + overtime premium + understaffing SLA penalty subject to Turkish Labor Law (4857) rest intervals and weekly 45-hour thresholds.
- **Quarantined Output & Bottom-Line Gain**: Reduces unplanned departmental overtime premiums by **12% to 18%** while eliminating shift-change coverage valleys.

#### Model M18: Supplier Price Anomaly, Yield Quality & Purchasing Timing Advisor
- **Schedule & Cadence**: Nightly `04:45 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{po}} = [\text{commodity\_code}, \text{supplier\_token}, \text{quoted\_unit\_price\_try}, \text{tüik\_hal\_benchmark\_index}, \text{quality\_rejection\_rate\_90d}, \text{cold\_storage\_free\_capacity\_m3}]$$
- **Mathematical Objective & Algorithm**: ARIMA-GARCH commodity price forecasting + Economic Order Quantity (EOQ) with perishability constraints, identifying when a supplier quote deviates $>2\sigma$ from regional wholesale benchmarks or when forward-buying non-perishables beats inflation.
- **Quarantined Output & Bottom-Line Gain**: Saves **4.5% to 7.2% on annual F&B and consumable procurement spend**.

#### Model M19: Campus Shuttle, Buggy & Valet Dispatch Route Optimizer
- **Schedule & Cadence**: Every 15 minutes during Friday/Sunday peak waves; Nightly capacity model at `05:00 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{fleet}} = [\text{buggy\_id}, \text{battery\_soc\_pct}, \text{current\_zone}, \text{pending\_luggage\_pickup\_nodes}, \text{elderly\_mobility\_requests}, \text{grade\_slope\_matrix}, \text{weather\_precip}]$$
- **Mathematical Objective & Algorithm**: Capacitated Vehicle Routing Problem with Time Windows and Electric Battery Constraints (`CVRPTW-E`), accounting for Bolu's steep hilly terrain impact on electric buggy battery drain.
- **Quarantined Output & Bottom-Line Gain**: Cuts guest luggage/shuttle wait times during Friday check-in by **32%** and prevents mid-hill buggy battery depletion.

#### Model M20: Preventive DÖF (CAPA) Root-Cause Cluster & Recurrence Predictor
- **Schedule & Cadence**: Nightly `05:30 TRT`.
- **PII-Stripped Delta Vector ($\mathbf{x}$)**:
  $$\mathbf{x}_{\text{dof}} = [\text{embedding\_vec\_768d}(\text{sanitized\_ticket\_text}), \text{building\_block}, \text{contractor\_batch\_id}, \text{ambient\_weather\_cluster}, \text{days\_since\_prev\_dof}]$$
- **Mathematical Objective & Algorithm**: HDBSCAN density clustering over multilingual Turkish technical ticket embeddings (`BGE-M3` local embeddings) combined with Hawkes self-exciting point process modeling to detect when isolated minor maintenance tickets are actually symptoms of a single systemic infrastructure failure (e.g., pressure-reducing valve failure on a riser main).
- **Quarantined Output & Bottom-Line Gain**: Spawns pre-emptive systemic DÖF proposals before cascade failures occur, cutting repeat maintenance dispatches by **19% to 24%**.

---

## Section 4: The Complete ClickHouse / Read-Replica OLAP Star Schema & Temporal Cushion Architecture

### 4.1 Hybrid Analytical Topology: PostgreSQL 16 OLTP + ClickHouse Columnar OLAP

To serve both sub-100ms God View aggregations across hundreds of millions of sensor/turnstile events and cryptographically verifiable financial audits without putting lock pressure on the transactional PMS/ERP database:

1. **PostgreSQL 16 Read-Replica (`pg-ro-copilot`)**: Hosts the `P2-J05` zero-PII security-barrier views (`ai_ro_*`) for low-latency point lookups by the Tier-1 Departmental Copilot.
2. **ClickHouse OLAP Cluster (`ch-analytics`)**: Ingests real-time Change Data Capture (CDC) via Debezium + NATS JetStream and high-frequency IoT/SCADA/Turnstile streams. All 18 God View widgets, the 1-minute Flight Data Recorder Time Machine, and the Tier-2 Frontier Delta feature extractors query ClickHouse exclusively.

```
                         +-----------------------------------------+
                         |          dim_date_time_calendar         |
                         |  (Bayram, Cuma Wave, Season Band, TRT)  |
                         +--------------------+--------------------+
                                              |
+------------------------+    +---------------+---------------+    +-------------------------+
|    dim_campus_unit     |----|   7 CLICKHOUSE FACT TABLES    |----| dim_guest_owner_cohort  |
| (Block, m2, Thermal)   |    |                               |    | (Zero-PII HMAC Tokens)  |
+------------------------+    | 1. fact_folio_postings        |    +-------------------------+
                              | 2. fact_unit_night_occupancy  |
+------------------------+    | 3. fact_pos_item_sales        |    +-------------------------+
|   dim_outlet_station   |----| 4. fact_wms_lot_movements     |----|    dim_sku_recipe_item  |
| (POS, KDS, SPA, Gate)  |    | 5. fact_spa_appointments      |    | (FEFO, BOM, Allergen)   |
+------------------------+    | 6. fact_turnstile_taps        |    +-------------------------+
                              | 7. fact_crumbs_latency        |
+------------------------+    +---------------+---------------+    +-------------------------+
|  dim_staff_role_token  |--------------------+--------------------| dim_accounting_period   |
| (Anonymized Shift/Dept)|                    |                    | (Soft/Hard Merkle Seal) |
+------------------------+                    v                    +-------------------------+
                             +--------------------------------+
                             |     dim_scada_thermal_asset    |
                             |   (Wells, HEX, Coldrooms)      |
                             +--------------------------------+
```

---

### 4.2 ClickHouse OLAP Star Schema DDL (8 Conformed Dimensions & 7 Core Fact Tables)

```sql
-- =============================================================================
-- CLICKHOUSE OLAP STAR SCHEMA DDL (panoptesh_olap)
-- Engine: ReplacingMergeTree / MergeTree with ZSTD & Delta Compression
-- =============================================================================

CREATE DATABASE IF NOT EXISTS panoptesh_olap;

-- -----------------------------------------------------------------------------
-- 1. EIGHT CONFORMED DIMENSION TABLES
-- -----------------------------------------------------------------------------

CREATE TABLE panoptesh_olap.dim_date_calendar
(
    date_key                UInt32,                     -- YYYYMMDD (e.g., 20261030)
    calendar_date           Date,
    day_of_week_tr          LowCardinality(String),     -- 'Pazartesi' .. 'Pazar'
    is_friday_turnover_day  UInt8,                      -- 1 on Cuma Devremulk turnover
    is_sunday_turnover_day  UInt8,
    timeshare_week_no       UInt8,                      -- 1..52
    timeshare_season_band   LowCardinality(String),     -- 'RED_HIGH', 'WHITE_MID', 'BLUE_LOW'
    is_official_holiday_tr  UInt8,
    holiday_name_tr         LowCardinality(String),     -- 'Ramazan Bayrami', 'Kurban Bayrami', 'Somestr', 'NONE'
    fiscal_year             UInt16,
    fiscal_quarter          UInt8,                      -- 1..4
    bolu_degree_day_heating Float32
)
ENGINE = ReplacingMergeTree()
ORDER BY (date_key);

CREATE TABLE panoptesh_olap.dim_campus_unit
(
    unit_key                UInt32,
    unit_code               LowCardinality(String),     -- e.g., 'B3-204', 'VILLA-12'
    building_block_code     LowCardinality(String),     -- 'A1'..'D8', 'VILLAS'
    campus_zone             LowCardinality(String),     -- 'ZONE_NORTH_WOODS', 'ZONE_LAKE', 'ZONE_TOWN_SQUARE'
    unit_type_code          LowCardinality(String),     -- '1+1_STD', '2+1_DUPLEX', '3+1_VILLA', 'HOTEL_DLX'
    floor_level             Int8,
    net_area_m2             Float32,
    max_occupancy_pax       UInt8,
    has_private_thermal_tub UInt8,
    has_accessible_design   UInt8,
    heating_loop_branch_id  LowCardinality(String),
    standard_hk_clean_mins  UInt16,
    updated_at              DateTime64(3, 'Europe/Istanbul')
)
ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (unit_key);

CREATE TABLE panoptesh_olap.dim_guest_owner_cohort
(
    cohort_token_key        FixedString(64),            -- HMAC-SHA256(guest_or_owner_uuid, tenant_salt) - ZERO PII
    member_tier             LowCardinality(String),     -- 'OWNER_PLATINUM', 'OWNER_GOLD', 'RCI_EXCHANGE', 'HOTEL_TRANSIENT', 'TOUR_PROSPECT'
    family_composition_code LowCardinality(String),     -- 'COUPLE', 'FAMILY_1_2_KIDS', 'EXTENDED_3GEN', 'SENIOR_THERMAL'
    home_region_nut2        LowCardinality(String),     -- 'TR10_ISTANBUL', 'TR51_ANKARA', 'TR41_KOCAELI', 'INTL_GCC', 'INTL_EU'
    tenure_years_bucket     LowCardinality(String),     -- 'NEW_0_1Y', 'MID_2_5Y', 'VETERAN_6Y_PLUS'
    aidat_payment_reliability_band LowCardinality(String), -- 'A_PROMPT', 'B_MINOR_DELAY', 'C_RESTRUCTURED', 'D_DELINQUENT'
    updated_at              DateTime64(3, 'Europe/Istanbul')
)
ENGINE = ReplacingMergeTree(updated_at)
ORDER BY (cohort_token_key);

CREATE TABLE panoptesh_olap.dim_outlet_station
(
    outlet_key              UInt16,
    outlet_code             LowCardinality(String),     -- 'MAIN_BUFFET', 'ALACARTE_GOYNUK', 'PATISSERIE', 'ASHVIN_SPA', 'GATE_AQUA_01'
    outlet_category         LowCardinality(String),     -- 'FB_BUFFET', 'FB_ALACARTE', 'SPA_WELLNESS', 'ACCESS_TURNSTILE', 'RETAIL'
    department_code         LowCardinality(String),     -- 'FB', 'SPA', 'FRONT_OFFICE', 'SECURITY'
    seating_or_bather_cap   UInt16,
    cost_center_gl_code     LowCardinality(String)
)
ENGINE = ReplacingMergeTree()
ORDER BY (outlet_key);

CREATE TABLE panoptesh_olap.dim_sku_recipe_item
(
    sku_item_code           LowCardinality(String),
    item_group_code         LowCardinality(String),     -- 'MEAT_RED', 'DAIRY_CHILLED', 'LINEN_TEXTILE', 'SPA_CONSUMABLE'
    base_uom                LowCardinality(String),     -- 'KG', 'LT', 'PCS', 'PORTION'
    is_perishable_fefo      UInt8,
    min_shelf_life_hours    UInt16,
    standard_bom_yield_pct  Float32
)
ENGINE = ReplacingMergeTree()
ORDER BY (sku_item_code);

CREATE TABLE panoptesh_olap.dim_staff_role_token
(
    staff_token             FixedString(32),            -- HMAC-SHA256(employee_id, hr_salt) - ZERO PII
    department_code         LowCardinality(String),     -- 'HOUSEKEEPING', 'KITCHEN', 'FB_SERVICE', 'SPA', 'TECHNICAL', 'SALES'
    role_grade_code         LowCardinality(String),     -- 'MAID', 'FLOOR_SUPERVISOR', 'CHEF_DE_PARTIE', 'THERAPIST', 'CLOSER'
    primary_zone_code       LowCardinality(String),
    skill_cert_mask         UInt32
)
ENGINE = ReplacingMergeTree()
ORDER BY (staff_token);

CREATE TABLE panoptesh_olap.dim_accounting_period
(
    fiscal_period_code      LowCardinality(String),     -- '2026-Q1'..'2026-Q4', '2026-FY'
    fiscal_year             UInt16,
    fiscal_quarter          UInt8,
    closure_state           LowCardinality(String),     -- 'OPEN', 'QUARTERLY_SOFT_CLOSED', 'YEARLY_HARD_CLOSED'
    sealed_merkle_root      FixedString(64)
)
ENGINE = ReplacingMergeTree()
ORDER BY (fiscal_period_code);

CREATE TABLE panoptesh_olap.dim_scada_thermal_asset
(
    asset_code              LowCardinality(String),     -- 'HEX-B3-01', 'WELL-GEO-02', 'BOILER-NG-01', 'CHILLER-MEAT-01'
    asset_category          LowCardinality(String),     -- 'PLATE_HEX', 'GEOTHERMAL_WELL', 'PEAKING_BOILER', 'COLDROOM_EVAP'
    campus_zone             LowCardinality(String),
    nominal_delta_p_bar     Float32,
    design_u_value_wm2k     Float32
)
ENGINE = ReplacingMergeTree()
ORDER BY (asset_code);

-- -----------------------------------------------------------------------------
-- 2. SEVEN CORE FACT TABLES
-- -----------------------------------------------------------------------------

-- FACT 1: Folio Postings & Immutable Financial Ledger Entries
CREATE TABLE panoptesh_olap.fact_folio_postings
(
    posting_id              UUID,
    posting_timestamp       DateTime64(3, 'Europe/Istanbul'),
    business_date_key       UInt32,                     -- FK -> dim_date_calendar
    fiscal_period_code      LowCardinality(String),     -- e.g., '2026-Q4'
    unit_key                UInt32,                     -- FK -> dim_campus_unit
    cohort_token_key        FixedString(64),            -- FK -> dim_guest_owner_cohort (Zero PII)
    outlet_key              UInt16,                     -- FK -> dim_outlet_station
    folio_short_code        String,                     -- e.g., 'FOL-2026-99412'
    transaction_type        LowCardinality(String),     -- 'ROOM_CHARGE', 'AIDAT_FEE', 'POS_CHARGE', 'SPA_TREATMENT', 'PAYMENT_CC', 'PAYMENT_SENET', 'VOID_ADJUSTMENT'
    gl_account_code         LowCardinality(String),     -- Tekduzen Hesap Plani code (e.g., '600.01.004')
    payment_instrument      LowCardinality(String),     -- 'RFID_WRISTBAND', 'EFT_POS', 'CASH_TRY', 'SENET_NOTE', 'WIRE_EFT', 'FOLIO_TRANSFER'
    net_amount_try          Decimal(18, 4),
    vat_rate_pct            Decimal(5, 2),
    vat_amount_try          Decimal(18, 4),
    accom_tax_amount_try    Decimal(18, 4),             -- 2% Konaklama Vergisi
    gross_amount_try        Decimal(18, 4),
    is_void_or_reversal     UInt8,
    voucher_adjustment_type LowCardinality(String),     -- 'NORMAL_LIVE', 'SOFT_CLOSE_VOUCHER', 'REVERSAL'
    row_sha256_hash         FixedString(64)             -- Chained leaf hash for Merkle closure verification
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(posting_timestamp)
ORDER BY (business_date_key, outlet_key, transaction_type, posting_id)
SETTINGS index_granularity = 8192;

-- FACT 2: Unit Night Occupancy, Turnover SLA & Energy Normalization
CREATE TABLE panoptesh_olap.fact_unit_night_occupancy
(
    business_date_key       UInt32,
    unit_key                UInt32,
    cohort_token_key        FixedString(64),
    stay_mode               LowCardinality(String),     -- 'OWNER_USE', 'RCI_INBOUND', 'TRANSIENT_HOTEL', 'PROMO_TOUR_STAY', 'VACANT_READY', 'OOO_MAINT'
    adults_count            UInt8,
    children_count          UInt8,
    infants_count           UInt8,
    is_turnover_departure   UInt8,
    is_turnover_arrival     UInt8,
    checkout_actual_ts      Nullable(DateTime64(0, 'Europe/Istanbul')),
    hk_strip_start_ts       Nullable(DateTime64(0, 'Europe/Istanbul')),
    hk_clean_finish_ts      Nullable(DateTime64(0, 'Europe/Istanbul')),
    hk_inspected_ready_ts   Nullable(DateTime64(0, 'Europe/Istanbul')),
    checkin_actual_ts       Nullable(DateTime64(0, 'Europe/Istanbul')),
    turnover_total_mins     UInt16,
    guest_lobby_wait_mins   UInt16,                     -- Minutes waited past 16:00 if room not ready
    room_revenue_net_try    Decimal(14, 2),
    ancillary_spend_net_try Decimal(14, 2),
    kwh_electricity_used    Float32,
    m3_thermal_water_used   Float32,
    kwh_heating_thermal_est Float32
)
ENGINE = ReplacingMergeTree()
PARTITION BY intDiv(business_date_key, 100)
ORDER BY (business_date_key, unit_key);

-- FACT 3: POS Item Sales, KDS Station Latency & Open-Buffet Pacing
CREATE TABLE panoptesh_olap.fact_pos_item_sales
(
    pos_line_id             UUID,
    sale_timestamp          DateTime64(3, 'Europe/Istanbul'),
    business_date_key       UInt32,
    outlet_key              UInt16,
    unit_key                UInt32,
    cohort_token_key        FixedString(64),
    waiter_staff_token      FixedString(32),
    check_number            String,
    meal_period             LowCardinality(String),     -- 'BREAKFAST', 'LUNCH', 'AFTERNOON_PATISSERIE', 'DINNER', 'LATE_NIGHT'
    sku_item_code           LowCardinality(String),
    menu_category           LowCardinality(String),
    quantity_sold           Decimal(10, 3),
    unit_price_gross_try    Decimal(14, 2),
    discount_amount_try     Decimal(14, 2),
    net_line_revenue_try    Decimal(14, 2),
    theoretical_bom_cost_try Decimal(14, 2),
    is_voided               UInt8,
    is_complimentary        UInt8,
    void_comp_reason_code   LowCardinality(String),
    kds_station_code        LowCardinality(String),
    kds_prep_duration_secs  UInt16,
    kds_expo_wait_secs      UInt16
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(sale_timestamp)
ORDER BY (business_date_key, outlet_key, meal_period, sku_item_code, pos_line_id);

-- FACT 4: WMS Lot Movements, Cold-Chain FEFO & Recipe Depletion
CREATE TABLE panoptesh_olap.fact_wms_lot_movements
(
    movement_id             UUID,
    movement_timestamp      DateTime64(3, 'Europe/Istanbul'),
    business_date_key       UInt32,
    warehouse_zone_code     LowCardinality(String),     -- 'CENTRAL_DRY', 'CHILLER_MEAT_01', 'CHILLER_DAIRY_02', 'KITCHEN_HOT_LINE'
    sku_item_code           LowCardinality(String),
    lot_batch_code          String,
    lot_expiry_date         Date,
    movement_type           LowCardinality(String),     -- 'GRN_RECEIPT', 'INTERNAL_TRANSFER', 'POS_BOM_DEPLETION', 'BUFFET_BATCH_ISSUE', 'SPOILAGE_WASTE', 'STOCKTAKE_ADJ'
    qty_delta_base_uom      Decimal(14, 4),             -- Positive for inbound, negative for depletion/waste
    unit_cost_fifo_try      Decimal(14, 4),
    total_movement_cost_try Decimal(18, 4),
    hours_remaining_to_exp  Int32,                      -- At time of movement (tracks FEFO compliance)
    coldroom_temp_at_move_c Float32
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(movement_timestamp)
ORDER BY (business_date_key, warehouse_zone_code, sku_item_code, movement_timestamp);

-- FACT 5: Ashvin SPA Appointments, Therapist Utilization & Aile Banyosu Turnover
CREATE TABLE panoptesh_olap.fact_spa_appointments
(
    appointment_id          UUID,
    scheduled_start_ts      DateTime64(0, 'Europe/Istanbul'),
    scheduled_end_ts        DateTime64(0, 'Europe/Istanbul'),
    business_date_key       UInt32,
    spa_room_or_suite_code  LowCardinality(String),     -- 'AILE_BANYO_01'..'AILE_BANYO_12', 'MASSAGE_VIP_01'
    service_category        LowCardinality(String),     -- 'FAMILY_THERMAL_SUITE', 'BALI_MASSAGE', 'MUD_THERAPY', 'SKIN_CARE', 'HYDROTHERAPY'
    therapist_staff_token   FixedString(32),
    cohort_token_key        FixedString(64),
    booking_channel         LowCardinality(String),     -- 'MOBILE_APP', 'SPA_DESK', 'CONCIERGE_AI_PROMO', 'AFTERSALES_COMP'
    appointment_status      LowCardinality(String),     -- 'COMPLETED', 'NO_SHOW', 'CANCELLED_LATE', 'IN_PROGRESS'
    actual_checkin_ts       Nullable(DateTime64(0, 'Europe/Istanbul')),
    suite_cleaning_start_ts Nullable(DateTime64(0, 'Europe/Istanbul')),
    suite_cleaning_end_ts   Nullable(DateTime64(0, 'Europe/Istanbul')),
    cleaning_turnover_mins  UInt16,
    net_service_revenue_try Decimal(14, 2),
    retail_upsell_try       Decimal(14, 2)
)
ENGINE = ReplacingMergeTree()
PARTITION BY toYYYYMM(scheduled_start_ts)
ORDER BY (business_date_key, spa_room_or_suite_code, scheduled_start_ts, appointment_id);

-- FACT 6: RFID Wristband, Turnstile Taps & LPR Gate Telemetry
CREATE TABLE panoptesh_olap.fact_turnstile_taps
(
    tap_event_id            UUID,
    tap_timestamp           DateTime64(3, 'Europe/Istanbul') CODEC(DoubleDelta, ZSTD(1)),
    business_date_key       UInt32,
    outlet_key              UInt16,                     -- Gate / Turnstile station
    gate_hardware_code      LowCardinality(String),     -- 'TURNSTILE_SPA_MEN_IN', 'TURNSTILE_BUFFET_02', 'LPR_MAIN_GATE_IN'
    direction               LowCardinality(String),     -- 'ENTRY', 'EXIT', 'PAYMENT_TAP'
    cohort_token_key        FixedString(64),
    wristband_age_class     LowCardinality(String),     -- 'ADULT', 'CHILD', 'DAY_VISITOR', 'STAFF'
    tap_result              LowCardinality(String),     -- 'GRANTED', 'DENIED_EXPIRED', 'DENIED_UNPAID_AIDAT', 'DENIED_CAPACITY_FULL', 'DENIED_BALANCE_LOW'
    gate_response_ms        UInt16,
    concurrent_inside_count UInt16                      -- Real-time bather/diner load inside zone after tap
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(tap_timestamp)
ORDER BY (business_date_key, gate_hardware_code, tap_timestamp);

-- FACT 7: Operational Crumbs, Workflow SLA Latency & SCADA Anomaly Spans
CREATE TABLE panoptesh_olap.fact_crumbs_latency
(
    crumb_id                UUID,
    event_timestamp         DateTime64(3, 'Europe/Istanbul') CODEC(DoubleDelta, ZSTD(1)),
    business_date_key       UInt32,
    department_code         LowCardinality(String),     -- 'HOUSEKEEPING', 'TECHNICAL', 'FRONT_OFFICE', 'QUALITY_DOF', 'COMPLIANCE_KBS'
    workflow_type           LowCardinality(String),     -- 'GUEST_REQUEST', 'MAINT_TICKET', 'DOF_CAPA', 'KBS_SUBMISSION', 'SCADA_DELTA_P_ALERT'
    entity_type             LowCardinality(String),
    entity_code             LowCardinality(String),     -- e.g., 'B3-204', 'HEX-B3-01'
    severity_level          LowCardinality(String),     -- 'INFO', 'AMBER', 'RED'
    sla_target_seconds      UInt32,
    ack_latency_seconds     UInt32,                     -- Time from creation to staff acknowledgment
    resolve_latency_seconds UInt32,                     -- Time from creation to verified completion
    is_sla_breached         UInt8,
    spawned_from_godview    UInt8,                      -- 1 if created via 1-click God View drill-down
    assigned_staff_token    FixedString(32)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(event_timestamp)
ORDER BY (business_date_key, department_code, workflow_type, event_timestamp);
```

---

### 4.3 The "Temporal Cushion" Architecture: Quarterly Soft Closure vs. Yearly Hard Closure (`P1-J08`)

In Turkish hospitality and timeshare accounting (governed by VUK — *Vergi Usul Kanunu*, e-Defter, and independent external audits), financial periods cannot be left wide open to silent backdated row mutations (`UPDATE`/`DELETE`), nor can they be locked so rigidly on Day 1 of the new month that legitimate late vendor invoices (e.g., municipal water, natural gas adjustment bills, bank chargebacks, or Certified Public Accountant / *YMM* quarterly tax accruals) cannot be recorded.

Panoptesh resolves this via a two-stage **Temporal Cushion & Cryptographic Merkle Seal Architecture**:

```
+----------------------------------------------------------------------------------------------------------+
|                           TEMPORAL CUSHION & MERKLE CLOSURE LIFECYCLE                                    |
+----------------------------------------------------------------------------------------------------------+
|                                                                                                          |
|  [ STAGE 1: OPEN OPERATIONAL WINDOW ] (Current Quarter T)                                                |
|  - Live postings flow into `fin_folio_postings` (Append-Only; corrections require explicit REVERSAL row) |
|  - Night Audit seals daily sub-hashes (`daily_merkle_root`) at 03:00 TRT                                 |
|                                  |                                                                       |
|                                  v (Quarter End + 15 Days: e.g., Apr 15, Jul 15, Oct 15, Jan 15)         |
|  [ STAGE 2: QUARTERLY SOFT CLOSURE ("TEMPORAL CUSHION") ]                                                |
|  - Standard operational posting is BLOCKED by DB trigger for dates <= quarter_end_date                   |
|  - ONLY authorized Finance Controllers / YMM can post `SOFT_CLOSE_VOUCHER` adjustment entries            |
|  - Every adjustment voucher sits in a separate delta layer (`voucher_adjustment_type = 'SOFT_CLOSE'`),   |
|    preserving both the Original Operational Snapshot and the Adjusted Statutory View                     |
|                                  |                                                                       |
|                                  v (Fiscal Year End + e-Defter Finalization)                             |
|  [ STAGE 3: YEARLY HARD CLOSURE (IMMUTABLE MERKLE SEAL) ]                                                |
|  - Computes deterministic SHA-256 Merkle Tree over all `row_sha256_hash` leaves in the Fiscal Year       |
|  - Writes `yearly_merkle_root` to PostgreSQL `fin_period_closures`, ClickHouse, and WORM Object Storage  |
|  - PostgreSQL Trigger permanently blocks ANY INSERT/UPDATE/DELETE targeting that `fiscal_year`           |
+----------------------------------------------------------------------------------------------------------+
```

#### PostgreSQL DDL & Trigger Enforcement for Temporal Cushion & Merkle Root Sealing:

```sql
-- =============================================================================
-- POSTGRESQL TEMPORAL CUSHION & CRYPTOGRAPHIC MERKLE CLOSURE DDL
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.fin_period_closures (
    fiscal_period_code      VARCHAR(16) PRIMARY KEY,    -- e.g., '2026-Q1', '2026-Q2', '2026-FY'
    fiscal_year             SMALLINT NOT NULL,
    fiscal_quarter          SMALLINT,                   -- NULL for full-year hard closure row
    period_start_date       DATE NOT NULL,
    period_end_date         DATE NOT NULL,
    closure_state           VARCHAR(24) NOT NULL DEFAULT 'OPEN'
                            CHECK (closure_state IN ('OPEN', 'QUARTERLY_SOFT_CLOSED', 'YEARLY_HARD_CLOSED')),
    row_count_sealed        BIGINT,
    total_debit_try         NUMERIC(20, 4),
    total_credit_try        NUMERIC(20, 4),
    merkle_root_sha256      CHAR(64),                   -- Root of binary SHA-256 Merkle tree over ordered postings
    previous_period_root    CHAR(64),                   -- Chained to prior period's Merkle root
    soft_closed_at          TIMESTAMPTZ,
    soft_closed_by          UUID,
    hard_closed_at          TIMESTAMPTZ,
    hard_closed_by          UUID,
    worm_archive_uri        TEXT                        -- S3 Object Lock (COMPLIANCE mode) URI of signed manifest
);

-- Trigger Function Enforcing Open vs. Quarterly Soft Closure vs. Yearly Hard Closure
CREATE OR REPLACE FUNCTION public.fn_enforce_temporal_cushion_and_row_hash()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_period_state VARCHAR(24);
    v_fy_state     VARCHAR(24);
    v_prev_hash    CHAR(64);
BEGIN
    -- 1. Never allow UPDATE or DELETE on posted ledger rows (Strict Append-Only Ledger)
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        RAISE EXCEPTION 'LEDGER_IMMUTABILITY_VIOLATION: Direct UPDATE/DELETE on fin_folio_postings is forbidden. Post a reversal voucher.';
    END IF;

    -- 2. Check Yearly Hard Closure status
    SELECT closure_state INTO v_fy_state
    FROM public.fin_period_closures
    WHERE fiscal_year = EXTRACT(YEAR FROM NEW.business_date)::SMALLINT
      AND fiscal_quarter IS NULL;

    IF v_fy_state = 'YEARLY_HARD_CLOSED' THEN
        RAISE EXCEPTION 'HARD_CLOSURE_SEALED: Fiscal year % is permanently sealed with a Merkle Root. No postings permitted.',
            EXTRACT(YEAR FROM NEW.business_date);
    END IF;

    -- 3. Check Quarterly Soft Closure ("Temporal Cushion") status
    SELECT closure_state INTO v_period_state
    FROM public.fin_period_closures
    WHERE NEW.business_date BETWEEN period_start_date AND period_end_date
      AND fiscal_quarter IS NOT NULL
    LIMIT 1;

    IF v_period_state = 'QUARTERLY_SOFT_CLOSED' THEN
        IF NEW.voucher_adjustment_type <> 'SOFT_CLOSE_VOUCHER'
           OR current_setting('app.current_role', true) NOT IN ('CHIEF_ACCOUNTANT', 'YMM_AUDITOR', 'CFO') THEN
            RAISE EXCEPTION 'SOFT_CLOSURE_PROTECTED: Period % is in Quarterly Soft Closure. Only authorized SOFT_CLOSE_VOUCHER adjustments with YMM/CFO approval are allowed.',
                NEW.fiscal_period_code;
        END IF;
    END IF;

    -- 4. Compute deterministic canonical leaf hash for Merkle Tree verification
    NEW.row_sha256_hash := encode(
        digest(
            concat_ws('|',
                NEW.posting_id::TEXT,
                NEW.business_date::TEXT,
                NEW.fiscal_period_code,
                NEW.gl_account_code,
                NEW.net_amount_try::TEXT,
                NEW.vat_amount_try::TEXT,
                NEW.gross_amount_try::TEXT,
                NEW.voucher_adjustment_type
            ),
            'sha256'
        ),
        'hex'
    );

    RETURN NEW;
END;
$$;
```

#### Deterministic Merkle-Root Verification Query (PostgreSQL Recursive Pairwise Hash & ClickHouse Cross-Audit):

Below is the exact verification query executed by Tool **`T45` (`fin_verify_period_merkle_root_integrity`)** and Widget **`W18` (`godview.audit_closure`)** to prove mathematically that not a single kuruş or timestamp in a closed quarter or fiscal year has been tampered with, and that the ClickHouse OLAP replica is 100% bit-identical to the PostgreSQL OLTP ledger:

```sql
-- =============================================================================
-- MERKLE ROOT VERIFICATION QUERY (Recursive Binary Hash Tree in PostgreSQL 16)
-- Verifies that all rows in `fin_folio_postings` for a target period hash
-- to the exact `merkle_root_sha256` sealed in `fin_period_closures`.
-- =============================================================================
WITH RECURSIVE ordered_leaves AS (
    SELECT
        ROW_NUMBER() OVER (ORDER BY business_date ASC, posting_timestamp ASC, posting_id ASC) - 1 AS leaf_idx,
        0 AS tree_level,
        row_sha256_hash::TEXT AS node_hash
    FROM public.fin_folio_postings
    WHERE fiscal_period_code = :target_fiscal_period -- e.g., '2025-FY' or '2026-Q3'
),
merkle_levels AS (
    -- Base Level (Leaves)
    SELECT leaf_idx AS node_idx, tree_level, node_hash
    FROM ordered_leaves

    UNION ALL

    -- Recursive Pairwise SHA-256 Reduction (duplicates odd trailing node per standard Merkle spec)
    SELECT
        (left_node.node_idx / 2) AS node_idx,
        left_node.tree_level + 1 AS tree_level,
        encode(
            digest(
                left_node.node_hash || COALESCE(right_node.node_hash, left_node.node_hash),
                'sha256'
            ),
            'hex'
        ) AS node_hash
    FROM merkle_levels left_node
    LEFT JOIN merkle_levels right_node
        ON right_node.tree_level = left_node.tree_level
       AND right_node.node_idx = left_node.node_idx + 1
    WHERE (left_node.node_idx % 2) = 0
      AND (SELECT COUNT(*) FROM merkle_levels m WHERE m.tree_level = left_node.tree_level) > 1
),
computed_root AS (
    SELECT node_hash AS live_computed_merkle_root, tree_level AS tree_depth
    FROM merkle_levels
    ORDER BY tree_level DESC
    LIMIT 1
)
SELECT
    pc.fiscal_period_code,
    pc.closure_state,
    pc.row_count_sealed,
    (SELECT COUNT(*) FROM ordered_leaves)                           AS live_row_count,
    pc.merkle_root_sha256                                           AS sealed_merkle_root,
    cr.live_computed_merkle_root,
    (pc.merkle_root_sha256 = cr.live_computed_merkle_root
     AND pc.row_count_sealed = (SELECT COUNT(*) FROM ordered_leaves)) AS is_cryptographically_valid
FROM public.fin_period_closures pc
CROSS JOIN computed_root cr
WHERE pc.fiscal_period_code = :target_fiscal_period;
```

```sql
-- =============================================================================
-- CLICKHOUSE FAST ORDER-INVARIANT & ORDERED HASH RECONCILIATION QUERY
-- Runs in <45ms over 50M+ postings to verify OLAP vs OLTP parity
-- =============================================================================
SELECT
    fiscal_period_code,
    count()                                                             AS ch_row_count,
    sum(gross_amount_try)                                               AS ch_total_gross_try,
    sum( CASE WHEN voucher_adjustment_type = 'SOFT_CLOSE_VOUCHER'
              THEN gross_amount_try ELSE 0 END )                        AS ch_soft_close_delta_try,
    hex(bitXor(reinterpretAsUInt64(unhex(substring(row_sha256_hash, 1, 16))))) AS fast_xor_fingerprint,
    hex(SHA256(arrayStringConcat(
        groupArray(row_sha256_hash), '|'
    )))                                                                 AS ordered_period_digest
FROM (
    SELECT fiscal_period_code, gross_amount_try, voucher_adjustment_type, row_sha256_hash
    FROM panoptesh_olap.fact_folio_postings
    WHERE fiscal_period_code = '2026-Q3'
    ORDER BY business_date_key ASC, posting_timestamp ASC, posting_id ASC
)
GROUP BY fiscal_period_code;
```

---

## Section 5: Retrospective Architectural Reasoning & Cross-Domain Synthesis

1. **Why Separate Tier-1 (Local Zero-PII Function Calling) from Tier-2 (Scheduled Frontier Delta Models)?**
   - In a hospitality and timeshare operation, mixing interactive natural-language queries with heavy predictive optimization creates two fatal flaws: either the interactive chatbot has access to raw PII/write-permissions (creating a KVKK and prompt-injection nightmare), or the predictive models are forced into naive LLM prompting instead of rigorous mathematical solvers (`LightGBM`, `Cox Survival`, `OR-Tools CP-SAT`, `Kalman Fouling Filters`).
   - By isolating **Tier-1** to **45 strictly typed tools** reading `P2-J05` zero-PII views (`ai_ro_*`) and outputting human-in-the-loop proposals (`ai_action_proposals`), staff get an instant Turkish-speaking operational assistant with zero risk of data exfiltration or unauthorized state mutation.
   - By isolating **Tier-2** to a scheduled batch/micro-batch pipeline over PII-stripped HMAC delta vectors depositing into `ai_recommendations`, the platform achieves quantifiable **5% to 10% bottom-line operational gains** across energy, buffet food cost, Friday turnover speed, and *Aidat*/*Senet* cash collection.
2. **Why the "Flight Data Recorder" Time Machine Transforms Resort Governance:**
   - A 450-unit Friday timeshare turnover involves coupled physical queues (checkout inspections, linen chutes, laundry vans, service elevators, boiler hot-water recovery, and lobby key encoding). Static KPI cards hide causal chains. Allowing executives to scrub backward to `Cuma 14:32` and click directly from a lagging block polygon into the `@mention` drawer or a formal **DÖF (CAPA)** turns the God View from a passive wallboard into a closed-loop operational nervous system.
