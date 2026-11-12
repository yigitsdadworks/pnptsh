# Research 038: Smart Campus IoT/BMS (`KNX / BACnet / M-Bus`), Law No. 5651 Wi-Fi/mDNS Isolation, PCI-DSS Network Security & Offline Edge Disaster-Recovery Deep Dive

**Target Deployment**: **Narven Termal Kasaba (Bolu, Turkey)** & Enterprise Hospitality, Timeshare (`Devremülk`), Thermal Medical Spa & Multi-Depot Resort Campuses  
**Architectural Scope**: 450-Hectare Smart Campus Building Management System (`BMS`), Smart Apartment Guest Room Management System (`GRMS` over `KNX TP1 / IP` & `M-Bus`), 8-State Thermodynamic & Domestic Water Leak Automation, Turkish Law No. 5651 (`5651 Sayılı Kanun`) Captive Portal & **TÜBİTAK Kamu SM (`zds.kamusm.gov.tr`) RFC 3161 WORM Vault**, 7-Zone VLAN & PCI-DSS v4.0 Micro-Segmentation, Per-Apartment `PPSK` & `mDNS` Chromecast/AirPlay Isolation, Mandatory Check-Out IPTV Streaming Credential Wipe, and Active-Passive On-Premise Edge Survival (`Patroni PostgreSQL 17 + NATS JetStream + Offline POS CRDT + 15-Minute Rolling Emergency Pack`).

---

## 1. Smart Hospitality GRMS, Campus Wi-Fi/IPTV & Offline Edge Competitor Matrix (48 Capabilities)

Legacy hotel GRMS and hospitality Wi-Fi/IPTV stacks operate as disconnected silos: the room thermostat (`Honeywell INNCOM` or `Schneider`) knows only local PIR motion and door contacts; the Wi-Fi captive portal (`Nonius` or `Hoist`) knows only basic FIAS check-in status; the IPTV system (`Nevotek` or `LG Pro:Centric`) runs isolated middleware; and the PMS (`Oracle Opera Cloud`) stalls or drops into a crippled basic workstation when rural fiber lines in Bolu are severed by blizzards or forestry excavations.

**Panoptesh Smart Campus, 5651 & Edge Mesh Architecture** unifies thermodynamic control, utility sub-metering, Turkish regulatory cryptography, per-apartment Personal Area Networks (`PAN`), and zero-downtime local edge survival into a single event-driven fabric (`NATS JetStream + KNXnet/IP + RADIUS CoA`).

| # | Capability / Architectural Dimension | Schneider EcoStruxure Guest Room Expert / Interel | Siemens Desigo CC / KNX Hospitality | Honeywell INNCOM (e7 / Direct) | Nonius / Hoist Group (Wi-Fi, mDNS & IPTV) | Nevotek (Turkey IPTV & Voice) | Oracle Opera Cloud (Local Survival Mode) | **Panoptesh Smart Campus, 5651 & Edge Mesh** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A.** | **Smart Apartment GRMS (`KNX / BACnet / M-Bus`)** | | | | | | | |
| 1 | Native `KNX TP1 / KNXnet/IP` Secure Routing | Partial (Gateway-bound) | Native (`KNX` + `BACnet`) | Proprietary (`RF/Wired`) + Gateway | None | None | None | **Native `KNXnet/IP Secure` + Block Edge Gateways** |
| 2 | EN 13757 `M-Bus` 4-Channel Sub-Metering (`kWh`, `Cold m³`, `Hot m³`, `Thermal MWh`) | Add-on BMS module | Supported in Desigo CC | Not native in room controller | None | None | Basic FIAS meter post | **Native 15-Min M-Bus Telemetry $\rightarrow$ Timeshare/Tenant Ledger** |
| 3 | Bolu Winter Antifreeze State (`14.0°C` + Water Valves Closed) | Manual BMS rule | Manual Desigo macro | Basic freeze protection (`7°C`) | None | None | None | **Automated `WINTER_VACANT_ANTIFREEZE` (`14.0°C` + Valve Shutoff)** |
| 4 | Weather-Compensated `T-90m` Thermal Inertia Preheat | Fixed lead-time preheat | Basic Optimal Start | Fixed setpoint upon check-in | None | None | Sends check-in only | **Dynamic `PRE_ARRIVAL_T90M_PREHEAT` via Outdoor Bolu Weather API** |
| 5 | Main Gate `ANPR` License Plate Arrival Boost | None | None | None | None | None | None | **Instant `MAIN_GATE_ANPR_ARRIVAL_BOOST` (`22.5°C` + Water Open)** |
| 6 | Cross-Campus Wristband Eco-Setback (All Family at Pool/Buffet) | None (relies on room PIR timeout) | None (relies on room PIR/keycard) | Keycard/PIR only (false setbacks) | None | None | None | **`TEMPORARY_AWAY_AT_POOL_OR_BUFFET` via Turnstile Presence Graph** |
| 7 | Balcony/Window Magnetic Reed Contact (`>120s` Freeze Guard `10.0°C`) | Supported | Supported | Supported | None | None | None | **Native per-wing reed contact $\rightarrow$ `10.0°C` Freeze Guard + App Alert** |
| 8 | Bathroom/Kitchen Under-Sink Flood Sensor `<2s` Motorized Valve Shutoff | Optional relay output | Optional BACnet alarm | Alert only (rarely actuates main valves) | None | None | None | **Hardware-interlocked `<2s` Cold/Hot Valve Shutoff + CMMS Dispatch** |
| 9 | Corridor `DND / MUR` Panel Inhibiting Doorbell Buzzer | Supported | Supported | Supported | None | None | Syncs HK status only | **Hardware `DND` Doorbell Cutoff + Real-Time HK Mobile Route Sync** |
| 10 | Motorized Domestic Cold & Hot Water Ball Valve Health Exercising | None | Custom script required | None | None | None | None | **Weekly anti-seize valve exercise cycle during long winter vacancies** |
| 11 | Villa Private Geothermal Jacuzzi Valve & Heat Exchanger Interlock | None | Custom PLC required | None | None | None | None | **Native `KNX/Modbus` Jacuzzi Fill/Heat Authorization & Leak Cutoff** |
| 12 | Automatic Check-Out Purge & HK Ventilation Cycle (`30m` Fresh Air) | Basic unrented setback | Basic unrented setback | Basic unrented setback | None | None | Sends checkout message | **`CHECKED_OUT_HK_VENTILATION_TO_VACANT` (`30m` purge $\rightarrow$ `14.0°C`)** |
| **B.** | **450-Hectare Campus BMS & Utility Grid** | | | | | | | |
| 13 | Block Heating Substation (`Bina Alt İstasyonu`) Delta-T Monitoring | EcoStruxure Building Operation | Desigo CC | Niagara N4 integration | None | None | None | **Unified `BACnet/IP` Substation + Apartment Valve Balancing** |
| 14 | Dead-Band Anomaly Detection (Stuck Wax-Motor Actuator Alert) | Paid analytics add-on | Paid Building X add-on | Basic runtime alarm | None | None | None | **Built-in `<15m` Thermal vs. Valve Command Drift Detection** |
| 15 | Timeshare (`Devremülk`) Utility Over-Consumption Quota Billing | None | None | None | None | None | Manual folio posting | **Real-time `M-Bus` Quota Tracker $\rightarrow$ Automated Folio Charge** |
| 16 | Roof Snow-Melt Gutter Heater & Ramp De-Icing Automation | Custom BMS loop | Custom BMS loop | None | None | None | None | **Automated Bolu Snowfall + Temp Trigger (`-2°C` to `+2°C` Moisture)** |
| **C.** | **Law No. 5651 (`5651 Sayılı Kanun`) & TÜBİTAK WORM Vault** | | | | | | | |
| 17 | Native Turkish Law No. 5651 & 2007/2017 Implementing Regulation Compliance | None | None | None | Requires 3rd-party Turkish firewall | Basic portal integration | None | **Native 5651 Engine + CGNAT Port-Block Logger + WORM Archive** |
| 18 | Multi-Modal Captive Portal (`Room+TCKN`, `Foreign Passport`, `SMS OTP`, `MICE`) | None | None | None | Supported | Supported | None | **Native 4-Flow Captive Portal directly bound to PMS/MICE Registry** |
| 19 | RFC 6887 / CGNAT Deterministic Port-Range Allocation Logging | None | None | None | Depends on external gateway | None | None | **Deterministic `Public_IP + Src_Port_Range` + `NetFlow v9/IPFIX`** |
| 20 | Daily `00:05` `SHA-256` Log Sealing via **TÜBİTAK Kamu SM (`zds.kamusm.gov.tr`)** | None | None | None | External appliance required | External appliance required | None | **Native RFC 3161 `.zd` Time-Stamp Token + Primary/Backup TSA Failover** |
| 21 | 2-Year Immutable S3 Object-Lock (`COMPLIANCE` Mode) WORM Storage | None | None | None | Local disk rotation (mutable) | Local DB (mutable) | None | **Cryptographically Verified 730+ Day Dual-Site WORM Object Lock** |
| 22 | Instant BTK / Law Enforcement Judicial Warrant Query (`<30s` Export) | None | None | None | Manual log grep | Manual export | None | **1-Click Signed Judicial Audit Package (`CSV + .sha256 + .zd + Cert`)** |
| **D.** | **7-Zone Network Micro-Segmentation & Per-Room PAN** | | | | | | | |
| 23 | 7-Zone Enforced VLAN & Stateful Firewall Matrix (`Guest` vs `OT` vs `PCI`) | None | None | None | Partial (`Guest`/`IPTV` only) | `IPTV`/`Voice` VLAN only | None | **Full 7-VLAN Hardware Enforcement (`Guest, MICE, IPTV, POS, OT, CCTV, ERP`)** |
| 24 | Per-Apartment Dynamic `PPSK` / `802.1X` Private Virtual LAN (`PVLAN`) | None | None | None | Supported (`Nonius PAN`) | None | None | **Automated Per-Stay `PPSK` + `RADIUS Tunnel-Private-Group-Id`** |
| 25 | Zero-Bleed `mDNS / SSDP / AirPlay / Chromecast` Proxy per Apartment | None | None | None | Supported | Partial | None | **Strict Room-Bound `mDNS` Reflector (`B3-204` sees ONLY `TV-B3-204`)** |
| 26 | Dynamic QR-Code TV Pairing with Ephemeral Session Pin | None | None | None | Supported | Supported | None | **Encrypted WebSocket + Ephemeral QR Pairing rotated per check-in** |
| 27 | `VLAN 40` PCI-DSS v4.0 Isolation for `ÖKC GMP-3` & Pay-at-Table EFT-POS | None | None | None | Basic VLAN tag | None | None | **Dedicated `VLAN 40` + mTLS Only to Payment Proxy + Zero Lateral Reach** |
| 28 | `VLAN 50` Air-Gapped OT (`KNX / BACnet / Modbus`) Deep Packet Inspection | None | None | None | None | None | None | **Unidirectional/mTLS Brokered OT Gateway; Zero Guest/Staff Direct Route** |
| **E.** | **Interactive IPTV & Mandatory Check-Out Credential Wipe** | | | | | | | |
| 29 | Native LG `Pro:Centric` / Samsung `LYNK Reach` / Android TV `ADB` Control | None | None | None | Supported | Supported | FIAS message only | **Direct Multi-Vendor TV Agent (`WebOS / Tizen / Android TV Enterprise`)** |
| 30 | **Mandatory Check-Out Streaming Credential Wipe** (`Netflix/YouTube/Disney+`) | None | None | None | Supported on select TVs | Supported on select TVs | Sends FIAS `CO` only | **Guaranteed Cryptographic App-Data Wipe + Verified ACK Receipt Log** |
| 31 | Unwiped TV Quarantine Alert (Blocks Room `INSPECTED` if TV Offline at Checkout) | None | None | None | Silent failure if TV unplugged | Silent failure if TV unplugged | None | **State-Machine Hold: Queues Retry on Power-Up + Alerts HK Inspector** |
| 32 | Live Timeshare Utility Meter & Folio Balance Widget on Apartment TV | None | None | None | Folio view only | Folio view only | Folio feed only | **Real-Time Folio + Family Wristband Spend + Live `M-Bus` Utility Widget** |
| 33 | Emergency Evacuation Override (Full-Screen Siren + Bilingual Audio/Text) | None | None | None | Supported | Supported | None | **Instant HDMI-CEC Wakeup + Full-Screen Evacuation Route per Building** |
| **F.** | **Active-Passive On-Premise Edge Cluster & Blizzard Survival** | | | | | | | |
| 34 | 100% Full-Feature Local Survival During 72-Hour External Fiber Severance | Room controllers run locally | BMS runs locally | Room controllers run locally | Internet dies; local IPTV lives | Local IPTV lives | Degrades to basic OXI/Offline PC | **100% Zero-Degradation Campus ERP, POS, Turnstiles, Spa & BMS at `<10ms`** |
| 35 | Active-Passive Synchronous `Patroni PostgreSQL 17` across 2 Fire Zones | None | None | None | None | None | None | **2-Node Dual-Building `Patroni PG 17` + 3-Node `etcd/NATS` Witness** |
| 36 | Offline POS & Mobile Waiter Tablet `CRDT` Event Log with Auto-Reconcile | None | None | None | None | None | Simphony Offline limits | **IndexedDB/SQLite Local `CRDT` Journal + Idempotent Wristband Spend** |
| 37 | Offline `Jandarma / Emniyet KBS` XML Batch Outbox Queue with Auto-Flush | None | None | None | None | None | Manual re-upload | **Transactional Outbox with Timestamp Preservation & Reconnect Flush** |
| 38 | Offline `GİB e-Fatura / e-Arşiv` & `ÖKC GMP-3` Fiscal Resilience | None | None | None | None | None | Manual fallback | **Local Fiscal Queue + Hardware `ÖKC` Offline Receipt Sequence Continuity** |
| 39 | Offline OTA Inventory Buffer (Prevents Double-Booking on Fiber Reconnect) | None | None | None | None | None | High risk of overbooking | **Pessimistic Safety Hold + Monotonic Vector-Clock Delta Sync on Reconnect** |
| 40 | **15-Minute Rolling "Fire/Blizzard Clipboard" Emergency Snapshot Pack** | None | None | None | None | None | Scheduled email reports | **Every-15-Min `AES-256-GCM` Signed Snapshot to Reception Tablets & UPS Printer** |
| 41 | Medical / ADA / Oxygen-Concentrator / Dialysis Priority Evacuation Manifest | None | None | None | None | None | Static custom report | **Live Geo-Tagged Priority Evacuation Manifest in 15-Min Emergency Pack** |

---

## 2. Smart Apartment GRMS (`KNX / BACnet / M-Bus`) 8-State Thermodynamic & Water Automation

At **Narven Termal Kasaba (Bolu)**, winter nighttime temperatures routinely plunge to **`-15°C` to `-22°C`**, while hundreds of multi-room timeshare apartments (`1+1`, `2+1`, `3+1`) and detached villas cycle between vacant periods, weekend family arrivals, and full-day excursions to the central Thermal Spa or ski slopes.

### 2.1 Physical Topology & Complete KNX / M-Bus Datapoint Registry per Apartment

Each residential block (`Blok A1..G8`) contains a **Block Edge Aggregator** (`DIN-rail Industrial PC + KNXnet/IP Secure Router + EN 13757-2 M-Bus Master Level Converter`) connected via redundant fiber rings to the Campus OT Core (`VLAN 50`). Inside each apartment, a **Room Distribution Board (`Oda Panosu`)** hosts:

```
┌────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         APARTMENT DISTRIBUTION BOARD (ODA PANOSU - B3-204)                         │
│                                                                                                    │
│  ┌───────────────────────────────────────┐        ┌─────────────────────────────────────────────┐  │
│  │ KNX Room Controller (RCU / Actuator)  │        │ EN 13757 M-Bus Slave Meters (15-Min Poll)   │  │
│  │ - KNX Individual Address: 3.2.4       │        │ - Primary Addr 04: 3-Phase Electricity (kWh)│  │
│  │ - 4x Triac/24V Valve Outputs (HVAC)   │        │ - Primary Addr 05: Ultrasonic Heat (MWh)    │  │
│  │ - 2x Motorized DN20 Ball Valve Relays │        │ - Primary Addr 06: Cold Water Pulse/M-Bus   │  │
│  │ - 8x Binary Inputs (Reed / Flood /DND)│        │ - Primary Addr 07: Hot Water Pulse/M-Bus    │  │
│  │ - 8x Lighting / DALI / Scene Channels │        └──────────────────────┬──────────────────────┘  │
│  └───────────────────┬───────────────────┘                               │                         │
└──────────────────────┼───────────────────────────────────────────────────┼─────────────────────────┘
                       │ KNX TP1 Twisted Pair (29V DC)                     │ M-Bus 2-Wire (36V DC)
                       ▼                                                   ▼
       ┌───────────────────────────────┐                   ┌───────────────────────────────┐
       │ Block B3 KNXnet/IP Secure Rtr │                   │ Block B3 M-Bus Master Gateway │
       └───────────────┬───────────────┘                   └───────────────┬───────────────┘
                       └─────────────────────────┬─────────────────────────┘
                                                 ▼
                           VLAN 50 (SCADA / KNX / BMS OT Core) ──► Panoptesh Edge Cluster
```

#### Complete Apartment Datapoint Registry (`B3-204` Reference)

| Group Addr / M-Bus ID | Bus Protocol | DPT / CIF Encoding | Signal Name | Direction | Physical Device & Operational Function |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `3/1/40` | `KNX TP1` | `DPT 20.102` (1-Byte Enum) | `HVAC_Operating_Mode_Cmd` | `BMS -> RCU` | Sets `Comfort (1)`, `Standby/Away (2)`, `Economy/Night (3)`, `Building Protection (4)` |
| `3/1/41` | `KNX TP1` | `DPT 9.001` (2-Byte Float `°C`) | `Temp_Setpoint_Target` | `Bidirectional` | Target apartment temperature (`10.0°C` to `26.0°C`; default Comfort `22.5°C`) |
| `3/1/42` | `KNX TP1` | `DPT 9.001` (2-Byte Float `°C`) | `Temp_Measured_LivingRoom` | `RCU -> BMS` | Living room wall thermostat thermistor reading (`0.1°C` precision, `30s` COV) |
| `3/1/43` | `KNX TP1` | `DPT 9.001` (2-Byte Float `°C`) | `Temp_Measured_MasterBed` | `RCU -> BMS` | Master bedroom secondary NTC sensor reading |
| `3/1/44` | `KNX TP1` | `DPT 5.001` (1-Byte `0..100%`) | `Heating_Valve_Actuator_Pos` | `RCU -> BMS` | Proportional electro-thermal wax valve position on underfloor/radiator manifold |
| `3/1/45` | `KNX TP1` | `DPT 1.001` (1-Bit Boolean) | `Balcony_Reed_Contact_Status` | `RCU -> BMS` | Series-wired magnetic reed switches on balcony doors & tilt windows (`0=Closed, 1=Open`) |
| `3/1/46` | `KNX TP1` | `DPT 1.005` (1-Bit Alarm) | `Flood_Moisture_Leak_Alarm` | `RCU -> BMS` | Rope/point conductivity sensors under bathroom vanity, toilet cistern & kitchen sink (`1=Wet`) |
| `3/1/47` | `KNX TP1` | `DPT 1.009` (1-Bit Open/Close) | `Water_Valve_Cold_Main_Cmd` | `Bidirectional` | `DN20` motorized full-bore brass ball valve (`24V AC/DC` with spring-return fail-close) |
| `3/1/48` | `KNX TP1` | `DPT 1.009` (1-Bit Open/Close) | `Water_Valve_Hot_Main_Cmd` | `Bidirectional` | `DN20` motorized domestic hot water shutoff valve (`1=Open, 0=Closed`) |
| `3/1/49` | `KNX TP1` | `DPT 1.002` (1-Bit Boolean) | `Water_Valves_LimitSwitch_Ack` | `RCU -> BMS` | Physical end-stop auxiliary contact verifying both water valves reached commanded state |
| `3/1/50` | `KNX TP1` | `DPT 1.001` (1-Bit Boolean) | `Corridor_DND_Active` | `Bidirectional` | Do Not Disturb toggle (`1=DND Active` $\rightarrow$ physically disconnects `24V` doorbell chime relay) |
| `3/1/51` | `KNX TP1` | `DPT 1.001` (1-Bit Boolean) | `Corridor_MUR_Active` | `Bidirectional` | Make Up Room toggle (`1=MUR Active` $\rightarrow$ lights green LED outside + pushes HK priority task) |
| `3/1/52` | `KNX TP1` | `DPT 17.001` (1-Byte Scene) | `Lighting_Scene_Trigger` | `Bidirectional` | `Scene 0: All Off`, `Scene 1: Welcome Warm`, `Scene 2: Night Path`, `Scene 63: HK Full Bright` |
| `3/1/53` | `KNX TP1` | `DPT 1.001` (1-Bit Boolean) | `Fresh_Air_Damper_Purge_Cmd` | `BMS -> RCU` | Opens motorized bathroom exhaust / HRV damper for post-checkout air purge |
| `MBus:B3:04` | `EN 13757` | `VIF 0x03` (`Wh` / `kWh`) | `Meter_Electricity_Total_kWh` | `Meter -> BMS` | MID-certified 3-phase apartment electricity sub-meter cumulative register + instantaneous `W` |
| `MBus:B3:05` | `EN 13757` | `VIF 0x0E` (`MJ` / `MWh`) | `Meter_Thermal_Heat_Total_MWh` | `Meter -> BMS` | Ultrasonic calorimeter (`Supply °C`, `Return °C`, `Flow L/h`, cumulative `kWh/MWh`) |
| `MBus:B3:06` | `EN 13757` | `VIF 0x13` (`m³` `10⁻³`) | `Meter_Cold_Water_Total_m3` | `Meter -> BMS` | Domestic cold water volumetric meter (`0.001 m³` resolution + reverse/leak flow flag) |
| `MBus:B3:07` | `EN 13757` | `VIF 0x13` (`m³` `10⁻³`) | `Meter_Hot_Water_Total_m3` | `Meter -> BMS` | Domestic hot water (`60°C` loop) volumetric meter (`0.001 m³` resolution) |

---

### 2.2 The 8-State Occupancy, Thermodynamic & Water Safety State Machine

Unlike city business hotels that use a naive keycard-slot contractor (`Key in = Power ON`, `Key out = Power OFF`—which causes guests to jam business cards into the slot and causes hydronic radiant floors with `2.5-hour` thermal lag to freeze in Bolu winters), Panoptesh drives each apartment through an **8-State Deterministic State Machine** orchestrated by the local Edge BMS service.

```mermaid
stateDiagram-v2
    [*] --> S1_WINTER_VACANT_ANTIFREEZE

    S1_WINTER_VACANT_ANTIFREEZE --> S2_PRE_ARRIVAL_T90M_PREHEAT : T - Dynamic Ramp (ETA or Check-In Window)
    S1_WINTER_VACANT_ANTIFREEZE --> S3_MAIN_GATE_ANPR_ARRIVAL_BOOST : Unexpected Walk-In / Early ANPR Gate Read

    S2_PRE_ARRIVAL_T90M_PREHEAT --> S3_MAIN_GATE_ANPR_ARRIVAL_BOOST : Main Gate ANPR Plate Match OR Desk Check-In

    S3_MAIN_GATE_ANPR_ARRIVAL_BOOST --> S4_IN_ROOM_OCCUPIED_COMFORT : Salto Door Lock Opened OR Room PIR Motion

    S4_IN_ROOM_OCCUPIED_COMFORT --> S5_TEMPORARY_AWAY_AT_POOL_OR_BUFFET : All Active Family Wristbands Enter Spa/Buffet Turnstile + 15m Zero Room PIR
    S5_TEMPORARY_AWAY_AT_POOL_OR_BUFFET --> S4_IN_ROOM_OCCUPIED_COMFORT : Spa/Buffet Exit Turnstile OR Salto Door Unlock

    S4_IN_ROOM_OCCUPIED_COMFORT --> S6_BALCONY_WINDOW_OPEN_HOLD : Reed Contact Open > 120 Seconds
    S5_TEMPORARY_AWAY_AT_POOL_OR_BUFFET --> S6_BALCONY_WINDOW_OPEN_HOLD : Reed Contact Open > 120 Seconds
    S6_BALCONY_WINDOW_OPEN_HOLD --> S4_IN_ROOM_OCCUPIED_COMFORT : Reed Contact Closed (Restores Previous Setpoint)

    S1_WINTER_VACANT_ANTIFREEZE --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered OR M-Bus Unoccupied Flow > 2 L/min
    S2_PRE_ARRIVAL_T90M_PREHEAT --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered
    S3_MAIN_GATE_ANPR_ARRIVAL_BOOST --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered
    S4_IN_ROOM_OCCUPIED_COMFORT --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered
    S5_TEMPORARY_AWAY_AT_POOL_OR_BUFFET --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered
    S6_BALCONY_WINDOW_OPEN_HOLD --> S7_FLOOD_LEAK_EMERGENCY_SHUTOFF : Moisture Sensor Triggered
    S7_FLOOD_LEAK_EMERGENCY_SHUTOFF --> S4_IN_ROOM_OCCUPIED_COMFORT : Engineering Physical Reset + Dry Sensor Verification

    S4_IN_ROOM_OCCUPIED_COMFORT --> S8_CHECKED_OUT_HK_VENTILATION_TO_VACANT : Folio Checked Out (PMS Event)
    S5_TEMPORARY_AWAY_AT_POOL_OR_BUFFET --> S8_CHECKED_OUT_HK_VENTILATION_TO_VACANT : Folio Checked Out (PMS Event)
    S8_CHECKED_OUT_HK_VENTILATION_TO_VACANT --> S1_WINTER_VACANT_ANTIFREEZE : HK Inspected + 30m Purge Complete (No Same-Day Arrival)
    S8_CHECKED_OUT_HK_VENTILATION_TO_VACANT --> S2_PRE_ARRIVAL_T90M_PREHEAT : Back-to-Back Same-Day Timeshare Turnaround
```

#### Detailed Specification of the 8 Operational States

1. **`S1: WINTER_VACANT_ANTIFREEZE` (`14.0°C` Setpoint | Domestic Water Valves `CLOSED`)**:
   - **Trigger**: Entered automatically once post-checkout housekeeping inspection and 30-minute ventilation purge finish with no immediate arrival scheduled within 4 hours.
   - **Thermodynamic Policy**: Holds apartment at **`14.0°C`** in winter (`Oct 15 – Apr 30`) to prevent structural condensation, drywall cracking, and P-trap freezing, and **`26.0°C` upper limit** in summer.
   - **Water & Electrical Policy**: Commands `Water_Valve_Cold_Main_Cmd = 0` and `Water_Valve_Hot_Main_Cmd = 0` (closing `DN20` motorized ball valves). Even if a flexible braided toilet hose ruptures during a freezing Bolu night, zero municipal/thermal water can flood the building. Non-essential switched socket circuits are de-energized while refrigerator and `ONT/AP/TV` standby remain powered.
   - **Phantom Leak Guard**: If `MBus:B3:06` or `MBus:B3:07` records `> 0.5 liters` of flow over 15 minutes while in `S1`, a **`VALVE_SEAT_WEEPING_ALARM`** is raised to Engineering.

2. **`S2: PRE_ARRIVAL_T90M_PREHEAT` (Weather-Compensated Ramp to `22.5°C` | Water Valves `CLOSED`)**:
   - **Trigger**: Scheduled dynamically ahead of the guest's Expected Time of Arrival (`ETA` from mobile check-in or default `14:00` check-in window).
   - **Thermal Inertia Ramp Calculation**: Because Bolu apartments use high-mass hydronic heating, the Edge BMS computes the required preheat lead time $\Delta t_{\text{preheat}}$ (in minutes) every 10 minutes using each apartment's empirically learned thermal ramp rate $k_{\text{unit}}$ (`°C / hour`, typically `3.8°C/hr` for corner apartments and `5.2°C/hr` for mid-floor interior apartments) adjusted for outdoor Bolu temperature $T_{\text{out}}$:
     $$\Delta t_{\text{preheat}} = \min\left(180,\; \max\left(60,\; \frac{T_{\text{target}} - T_{\text{room}}}{k_{\text{unit}} \cdot \left(1 - 0.018 \cdot \max(0, 10 - T_{\text{out}})\right)} \times 60\right)\right)$$
     At $T_{\text{room}} = 14.0^\circ\text{C}$, $T_{\text{target}} = 22.5^\circ\text{C}$, and $T_{\text{out}} = -12^\circ\text{C}$, the controller triggers preheat at **`T - 135 minutes`** (`11:45` for a `14:00` arrival), opening the hydronic manifold valve `Heating_Valve_Actuator_Pos = 100%` so the apartment hits exactly **`22.5°C`** at arrival. Domestic water valves remain closed until the guest physically reaches the campus.

3. **`S3: MAIN_GATE_ANPR_ARRIVAL_BOOST` (`22.5°C` Boost + Water Valves `OPEN` + `Scene 1: Welcome Warm`)**:
   - **Trigger**: Fired in `<500ms` via `NATS` when the Main Security Gate (`Ana Nizamiye`) `ANPR` camera recognizes the arriving guest's pre-registered license plate (e.g., `34 ABC 123`) **OR** when Front Desk / Kiosk encodes the family's MIFARE DESFire EV3 wristbands.
   - **Actuation**:
     1. Opens motorized cold and hot water valves (`Water_Valve_Cold_Main_Cmd = 1`, `Water_Valve_Hot_Main_Cmd = 1`) and verifies `Water_Valves_LimitSwitch_Ack = 1` within `12 seconds`.
     2. Boosts HVAC setpoint to **`22.5°C`** (`Comfort Mode`).
     3. Triggers `Lighting_Scene_Trigger = 1` (`Welcome Warm`: entryway cove at `60%`, living room warm indirect LEDs at `40%`, curtains opened to Bolu pine forest view).
     4. Pushes the guest's personalized welcome screen and `QR Cast` token to the apartment Smart TV over `VLAN 30`.

4. **`S4: IN_ROOM_OCCUPIED_COMFORT` (Guest Control `19.0°C–25.0°C` | `DND` Doorbell Interlock)**:
   - **Trigger**: Salto wireless lock records `GUEST_KEY_OPEN` (`RFID` wristband/card) followed by interior `PIR` motion.
   - **Thermodynamic Policy**: Unlocks the wall KNX glass thermostat within the soft bounds of **`19.0°C` to `25.0°C`** (preventing guests from setting `32°C` while opening windows).
   - **M-Bus Timeshare Baseline Latch**: At the exact second of first door entry, the Edge BMS snapshots the apartment's 4 M-Bus registers (`kWh`, `MWh`, `Cold m³`, `Hot m³`) into `iot_grms_state_transitions` as the cryptographically signed check-in meter baseline for `Devremülk` utility billing.
   - **Acoustic Privacy**: When the guest touches `DND` on the bedside/entrance KNX panel (`3/1/50 = 1`), the RCU physically opens the `24V` doorbell supply contact so corridor bell pushes cannot wake sleeping children or thermal-cure patients, and suppresses normal housekeeping knocks.

5. **`S5: TEMPORARY_AWAY_AT_POOL_OR_BUFFET` (Cross-Campus Turnstile Presence $\rightarrow$ `-1.5°C` Mild Eco-Setback)**:
   - **Why Legacy PIR Setbacks Fail in Resorts**: In a standard hotel, if a guest sits quietly reading on the sofa or takes an afternoon nap, a 30-minute `PIR` timeout falsely drops the room into unrented setback, freezing the guest. Conversely, if a family of 4 leaves for a 4-hour excursion to the Thermal Pools (`Termal Havuzlar`) or Main Buffet (`Ana Restoran`), leaving the apartment at `24.5°C` wastes massive thermal energy across 1,200 units.
   - **Panoptesh Multi-Modal Presence Fusion**: State `S5` is entered **ONLY** when:
     1. The apartment door (`Salto`) has seen an exit cycle and interior `PIR` sensors report `0 motion` for `15 minutes`, **AND**
     2. Every active wristband (`MIFARE DESFire EV3`) bound to the room's reservation has scanned **INTO** a remote campus zone (Thermal Spa Turnstiles, Ski Shuttle, Main Restaurant, or Kids Club) or exited the Main Gate `ANPR`.
   - **Actuation**: Applies a gentle **`-1.5°C` setback** from the guest's active setpoint (e.g., `22.5°C -> 21.0°C`) and switches off forgotten decorative lighting while keeping domestic water valves open and refrigerator/outlets live. The moment **any** family member taps out of the Thermal Spa turnstile (`Exit Reader`), the apartment immediately transitions back to `S4` (`22.5°C`) during their 7-minute walk back to the residential block!

6. **`S6: BALCONY_WINDOW_OPEN_HOLD` (`>120s` Reed Switch Open $\rightarrow$ `10.0°C` Freeze Guard)**:
   - **Trigger**: Guests at Narven frequently open balcony doors to enjoy crisp Bolu mountain air (`-5°C`) while leaving heating on max. When `Balcony_Reed_Contact_Status (3/1/45) == 1` continuously for **`> 120 seconds`** (debounced so brief step-outs to the balcony do not cycle the valves):
   - **Actuation**:
     1. Saves current target setpoint in memory and drops `Temp_Setpoint_Target` to **`10.0°C` (Freeze Guard)**, closing the hydronic manifold valve (`0%`).
     2. Displays a polite bilingual banner on the wall KNX thermostat and Apartment TV: *"Balkon kapısı açık algılandı — Enerji tasarrufu için ısıtma geçici olarak duraklatıldı / Balcony door open — Heating paused for energy conservation."*
     3. **Winter Pipe-Freeze Override**: If the guest leaves the balcony door open in `-15°C` weather and the interior thermistor drops below **`9.5°C`**, the RCU modulates the heating valve to maintain a `10.0°C` floor temperature so radiators cannot freeze, while firing a **High-Priority BMS Alert** to Front Desk / Bellman to contact the room.
     4. Immediately upon closing the balcony door (`3/1/45 == 0` for `10s`), the prior comfort setpoint (`S4` or `S5`) is restored.

7. **`S7: FLOOD_LEAK_EMERGENCY_SHUTOFF` (`<2s` Hardware-Interlocked Valve Cutoff + CMMS Dispatch)**:
   - **Trigger**: Fired by **either**:
     - Hardware binary input `Flood_Moisture_Leak_Alarm (3/1/46) == 1` (rope/puck moisture sensor in bathroom, toilet, kitchen sink, or utility shaft), **OR**
     - Software anomaly: continuous domestic water flow `> 12 L/min` for `> 45 minutes` during `S5` (unoccupied away) or `> 0.5 L/min` during `S1` (vacant).
   - **Hardware-Speed Execution (`< 2,000 ms`)**:
     1. **Direct KNX RCU Internal Logic**: Without waiting for the central server, the apartment's local KNX actuator immediately drives `Water_Valve_Cold_Main_Cmd = 0` and `Water_Valve_Hot_Main_Cmd = 0` in **`< 250 ms`**, physically closing the `DN20` ball valves in **`< 1.8 seconds`**.
     2. **Cross-Floor Cascade Protection**: If `Water_Valves_LimitSwitch_Ack` fails to confirm closure within `15 seconds` (e.g., scale buildup jams the apartment valve), the Block Edge Aggregator commands the **Vertical Riser Isolation Valve (`Kolon Vana`)** in the basement shaft to close and alerts the Duty Chief Engineer.
     3. **Automated CMMS Ticket & HK Dispatch**: Creates an `EMERGENCY_P1` work order in `iot_flood_leak_incidents`, rings the duty plumber's mobile app with exact sensor zone (`B3-204 Bathroom Vanity`), and dispatches Housekeeping with wet-vac equipment.

8. **`S8: CHECKED_OUT_HK_VENTILATION_TO_VACANT` (`30m` Fresh Air Purge + IPTV Wipe + Meter Finalization)**:
   - **Trigger**: Fired upon `FOLIO_CHECKED_OUT` event from Panoptesh PMS.
   - **Actuation Sequence**:
     1. **Final M-Bus Meter Latch**: Reads `MBus:B3:04..07` to lock the check-out utility reading and posts any over-quota utility consumption (`Devremülk` excess kWh/MWh) before folio closure completes.
     2. **Mandatory IPTV & Wi-Fi Purge**: Fires the synchronous check-out credential wipe (`Section 3.3`) to the apartment's Smart TVs and rotates the apartment's Wi-Fi `PPSK`.
     3. **Housekeeping Work Light & Ventilation**: Sets `Lighting_Scene_Trigger = 63` (100% bright white lighting for cleaning inspection), opens `Fresh_Air_Damper_Purge_Cmd (3/1/53) = 1` for **`30 minutes`** to purge humidity and odors, and lowers heating to **`18.0°C`** (comfortable for active housekeeping staff).
     4. **Transition to Vacant (`S1`) or Preheat (`S2`)**: Once the Housekeeping Inspector scans their staff badge inside the apartment and marks it `INSPECTED` (and the 30-minute purge timer completes), the state machine checks the next reservation: if another arrival is within `< 4 hours`, it transitions directly to `S2 (PRE_ARRIVAL_T90M_PREHEAT)`; otherwise, it closes the domestic water valves, turns off all lights, and transitions to `S1 (WINTER_VACANT_ANTIFREEZE)` at `14.0°C`.


---

## 3. Law No. 5651 Wi-Fi Captive Portal, TÜBİTAK RFC 3161 WORM Logs, Per-Room Personal Area Network (`PAN`) & IPTV Credential Wipe

Operating a 450-hectare resort and congress campus in Turkey requires simultaneous compliance with **Turkish Law No. 5651 (`İnternet Ortamında Yapılan Yayınların Düzenlenmesi ve Bu Yayınlar Yoluyla İşlenen Suçlarla Mücadele Edilmesi Hakkında Kanun`)**, **Implementing Regulation on Commercial Public Internet Access Providers (`Toplu Kullanım Sağlayıcılar Hakkında Yönetmelik`)**, **KVKK**, and **PCI-DSS v4.0**, while giving families seamless apartment casting without exposing neighbors' Smart TVs.

### 3.1 7-Zone Network Micro-Segmentation (VLAN & Stateful Firewall Matrix)

Every physical switch port (`802.1Q`), fiber GPON ONT port, and Wi-Fi SSID (`RADIUS Dynamic VLAN`) is strictly mapped into one of **7 isolated security zones** enforced by redundant Next-Generation Firewalls (`NGFW`) and L3 Core Switches with `VRF` separation:

| VLAN ID | Zone Name & Subnet | Connected Endpoints & Protocols | East-West Isolation Policy | Allowed North-South / Inter-VLAN Conduit |
| :--- | :--- | :--- | :--- | :--- |
| **`VLAN 10`** | **Guest Rooms & Public Wi-Fi** (`10.110.0.0/16`) | Guest smartphones, laptops, tablets via Wall-Plate APs (`802.11ax`) | **Client Isolation + Dynamic PVLAN (`Tunnel-Private-Group-Id`) per Room**; zero reach to other apartments | HTTP/S to Captive Portal (`VLAN 70:443`), Controlled `mDNS/Cast` proxy to room's own TV in `VLAN 30`, NAT to WAN via 5651 Logger |
| **`VLAN 20`** | **Congress / MICE & Exhibitors** (`10.120.0.0/18`) | Ballroom delegates, conference speakers, live-stream encoders | Per-hall VLAN sub-segmentation; dedicated QoS bandwidth pipes | 5651 Event-Code Portal + WAN NAT; zero access to `VLAN 10, 30, 40, 50, 60, 70` |
| **`VLAN 30`** | **Interactive IPTV & Cast Receivers** (`10.130.0.0/17`) | Apartment Smart TVs (`LG WebOS / Samsung Tizen / Android TV`), Digital Signage | Port-isolated at L2 switch (`Protected Port`); TVs cannot talk to other TVs | Receives Multicast DVB-IP TV stream + `mDNS/DIAL/AirPlay` from **only** matching apartment's `PVLAN` in `VLAN 10`; ADB/API control from `VLAN 70` |
| **`VLAN 40`** | **POS & `ÖKC GMP-3` PCI-DSS Zone** (`10.140.0.0/20`) | Ingenico/Beko `ÖKC GMP-3` fiscal EFT-POS terminals, Pay-at-Table handhelds | **Strict PCI-DSS v4.0 Cardholder Data Environment (`CDE`)**; full L2 host isolation | `mTLS (TCP 8443)` **only** to Panoptesh Fiscal Payment Proxy (`VLAN 70`) and Bank Acquirer/GİB gateways; zero general internet or guest access |
| **`VLAN 50`** | **SCADA / KNX / BACnet / M-Bus OT** (`10.150.0.0/18`) | Block `KNXnet/IP` routers, `M-Bus` masters, geothermal boiler PLCs, pool dosing, Salto encoders | **Air-Gapped from Internet**; Deep Packet Inspection (`DPI`) whitelist for `KNX/BACnet/Modbus` | Reaches **only** Panoptesh Edge BMS Broker (`VLAN 70`) via mutual-TLS NATS leaf nodes; zero inbound from `VLAN 10, 20, 30, 40, 60` |
| **`VLAN 60`** | **ONVIF CCTV, ANPR & Fire Panels** (`10.160.0.0/18`) | Main Gate `ANPR` cameras, perimeter thermal cameras, `RTSP` NVRs, addressable fire panels | `802.1X` MAC-authenticated camera ports; zero internet breakout | Streams `RTSP/ONVIF` and `ANPR` webhooks solely to Physical Security NVR & Edge Event Bus (`VLAN 70`) |
| **`VLAN 70`** | **Core ERP, Edge Cluster & Staff** (`10.170.0.0/18`) | `Patroni PG 17` cluster, `NATS` brokers, PMS/POS servers, Reception workstations, HK tablets | Role-based Zero-Trust access (`mTLS` client certs on staff devices) | Orchestrates mediated gateways into `VLAN 30, 40, 50, 60` and replicates encrypted snapshots to Cloud DR |

---

### 3.2 Per-Apartment `PPSK` / Dynamic `PVLAN` & Zero-Bleed `mDNS` Chromecast/AirPlay Isolation

A classic failure in hospitality Wi-Fi occurs when either:
1. **L2 Client Isolation is turned ON globally** $\rightarrow$ Guests cannot cast YouTube/Netflix or AirPlay photos to their apartment's Smart TV, generating daily front-desk complaints.
2. **L2 Client Isolation is turned OFF** $\rightarrow$ A teenager in Apartment `B3-101` sees 400 TVs in their YouTube Cast menu and accidentally (or maliciously) casts videos at `02:00 AM` onto the bedroom TV of a family in Apartment `B3-204`.

#### The Panoptesh Per-Room Personal Area Network (`Room-PAN`) Architecture

```
Apartment B3-204 Guest Phones (VLAN 10, Dynamic PVLAN ID = 3204)
   │  1. Scans TV Screen QR Code (https://cast.narven.local/pair?room=B3-204&pin=849201)
   │  2. Or joins SSID "Narven-Home" with Stay-Specific PPSK (RADIUS assigns Group-Id = 3204)
   ▼
[Wall-Plate Wi-Fi 6 AP in B3-204]
   │  - Wired Eth1 Port (Untagged VLAN 30, Tagged Room-ID 3204) ──► Smart TV (TV-B3-204: 10.130.12.204)
   │  - Wireless Radio  (VLAN 10, Dynamic PVLAN 3204)           ──► Guest iPhone (10.110.44.89)
   ▼
[Panoptesh Stateful mDNS / SSDP / AirPlay Edge Reflector]
   │  - Intercepts UDP 5353 (mDNS: _googlecast._tcp, _airplay._tcp, _raop._tcp) & UDP 1900 (SSDP/DIAL)
   │  - Queries in-memory Room-PAN Routing Table:
   │      Source IP 10.110.44.89 belongs to Reservation Stay_ID=99412 (Room B3-204, PVLAN 3204)
   │      Permitted Target TVs for Room B3-204 = [10.130.12.204 (Living Room), 10.130.12.205 (Master Bed)]
   ▼
Unicast L3 Firewall Pin-Hole Opened ONLY between [10.110.44.89/32] <──> [10.130.12.204/32] on Ports 8008, 8009, 8443, 7000
```

1. **Dual-Method Room Binding**:
   - **Method A (Captive Portal + QR Pairing on Unified SSID `Narven-Resort`)**: Guest authenticates on the Law No. 5651 Captive Portal with `Room Number + TCKN / Passport` (which automatically binds their MAC address to `room_code = 'B3-204'` in RADIUS). To enable casting, or if a visiting relative wants to cast, they scan the **dynamic QR code** displayed on `TV-B3-204` (`pin` rotated every check-in and every 24h).
   - **Method B (Per-Stay Private Pre-Shared Key `PPSK` for Timeshare Owners)**: Upon check-in, the apartment's TV and guest mobile app display an auto-generated 10-character Wi-Fi password unique to that stay. Any device (including smart baby monitors or Nintendo Switch consoles that lack web browsers for captive portals) connecting with that `PPSK` is automatically mapped by FreeRADIUS (`Tunnel-Private-Group-Id = 3204`) to the primary adult guest's verified 5651 identity and placed inside `B3-204`'s isolated `Room-PAN`.
2. **Strict `mDNS / SSDP` Filtering**:
   - Multicast `224.0.0.251:5353` (`mDNS`) and `239.255.255.250:1900` (`SSDP`) are **blocked from flooding across VLANs**.
   - The **Panoptesh `mDNS` Edge Proxy** listens on `VLAN 10` and `VLAN 30`. When the guest's phone in `B3-204` sends an `mDNS PTR` query for `_googlecast._tcp.local` or `_airplay._tcp.local`, the proxy inspects the source IP's `room_code` in Redis/memory (`< 0.3 ms`) and synthesizes a unicast `mDNS` response advertising **ONLY** `B3-204 Salon TV` and `B3-204 Yatak Odası TV`.
   - Simultaneously, dynamic nftables/firewall set rules allow L3 casting traffic (`TCP 8008-8009`, `TCP 8443`, `TCP/UDP 7000-7100`, `UDP 32768-65535`) **strictly** between the authenticated devices of `B3-204` and the IP addresses of `B3-204`'s TVs. Neighboring apartments (`B3-203`, `B3-205`) are 100% invisible at both L2 and L3.

---

### 3.3 Mandatory Check-Out IPTV Streaming Credential Wipe

When a family checks out of Apartment `B3-204`, leaving their personal **Netflix, YouTube, Disney+, Amazon Prime Video, Exxen, BluTV, or Spotify** accounts logged into the apartment's Smart TV is a critical privacy violation.

```mermaid
sequenceDiagram
    participant PMS as Panoptesh PMS / Folio Engine
    participant NATS as NATS JetStream (Edge Bus)
    participant IPTV as Panoptesh IPTV Controller (VLAN 70)
    participant TV as Apartment Smart TV (VLAN 30)
    participant HK as Housekeeping Inspector App

    PMS->>NATS: Publish Event: FOLIO_CHECKED_OUT (Room: B3-204, Stay: 99412)
    NATS->>IPTV: Consume FOLIO_CHECKED_OUT (Room: B3-204)
    IPTV->>TV: 1. Wake TV via Wake-on-LAN / HDMI-CEC (Silent Panel-Off Mode)
    IPTV->>TV: 2. Execute Vendor API Credential Purge (Pro:Centric / Tizen / ADB pm clear)
    Note over TV: Clears OAuth tokens, cookies, WebView storage & Wi-Fi PPSK:<br/>- com.netflix.ninja<br/>- com.google.android.youtube.tv<br/>- com.disney.disneyplus<br/>- com.amazon.amazonvideo.livingroom<br/>- tr.com.exxen.tv / com.blutv.androidtv
    TV-->>IPTV: 3. Return Cryptographic Wipe ACK (App Storage Hash = CLEAN, Timestamp)
    IPTV->>PMS: 4. Record Verified Wipe in `net_iptv_credential_wipes`
    alt TV Unplugged or Offline at Check-Out
        IPTV->>PMS: Set Room Sub-Status = `TV_WIPE_PENDING_HOLD` (Blocks `INSPECTED`)
        IPTV->>HK: Push Alert to Room Attendant: "Plug in B3-204 TV to complete privacy wipe"
        TV->>IPTV: TV Boots & Sends DHCP/Heartbeat on VLAN 30
        IPTV->>TV: Immediately Execute Queued Credential Purge
        TV-->>IPTV: Return Cryptographic Wipe ACK -> Release `TV_WIPE_PENDING_HOLD`
    end
```

1. **Multi-Vendor Execution Drivers**:
   - **Android TV / Google TV Hospitality (`Philips MediaSuite / Sony / TCL`)**: Executes authenticated `ADB over TLS` / Enterprise Management Agent commands:
     `pm clear com.netflix.ninja && pm clear com.google.android.youtube.tv && pm clear com.disney.disneyplus && pm clear com.amazon.amazonvideo.livingroom && pm clear com.spotify.tv.android && pm clear tr.com.exxen.tv && pm clear com.blutv.androidtv`, plus clears WebView cache, Bluetooth paired audio devices, and rotates the `QR Cast` session token.
   - **LG webOS (`Pro:Centric Direct / IP`) & Samsung Tizen (`LYNK Cloud / H.Browser`)**: Sends the native `Checkout_Factory_App_Reset` JSON-RPC command over `mTLS`, purging all OTT app NVRAM partitions and resetting UI language and volume (`20%`) to default.
2. **Fail-Safe Quarantine (`TV_WIPE_PENDING_HOLD`)**:
   - If a guest physically unplugged the TV power cord before checking out, the IPTV Controller marks `wipe_status = 'QUEUED_OFFLINE_HOLD'` in `net_iptv_credential_wipes`.
   - **Hard PMS Interlock**: The Panoptesh PMS **refuses** to let the apartment transition to `INSPECTED / READY FOR CHECK-IN` while `wipe_status != 'VERIFIED_WIPED'`.
   - The Housekeeping attendant's mobile checklist displays a mandatory step: *"TV fişi çekilmiş — Lütfen TV'yi prize takıp otomatik oturum temizliğini (15 sn) doğrulayın."* The instant the TV obtains DHCP on `VLAN 30`, the IPTV Controller detects its heartbeat, executes the queued wipe in `< 8 seconds`, logs the cryptographic ACK, and unlocks the room for the next guest.

---

### 3.4 Law No. 5651 & Implementing Regulation Daily Cryptographic Seal (`TÜBİTAK Kamu SM` RFC 3161 WORM Vault)

Under **Turkish Law No. 5651** and the **Regulation on Commercial Public Internet Access Providers (`Toplu Kullanım Sağlayıcılar Hakkında Yönetmelik`, Official Gazette No. 30035)**, a hospitality operator must:
1. Authenticate every user before granting internet access (`Identity Verification`).
2. Record internal IP allocation, public NAT IP and port range, MAC address, start/end timestamps, and destination flow summaries so any cybercrime investigation by **BTK / Cumhuriyet Başsavcılığı / Siber Suçlarla Mücadele** can deterministically attribute an external IP:Port at a given second to a verified physical person.
3. Cryptographically hash the daily logs and sign them with an **RFC 3161 Qualified Electronic Time-Stamp (`Nitelikli Elektronik Zaman Damgası`)** from an authorized Turkish Electronic Certificate Service Provider (**TÜBİTAK Kamu SM — `http://zds.kamusm.gov.tr`**) and retain them immutably for **2 full years (`730 days`)**.

#### Multi-Modal Captive Portal Authentication Flows

| User Persona | Authentication Flow on Captive Portal (`portal.narven.com.tr`) | Backend Identity Verification & Binding |
| :--- | :--- | :--- |
| **Checked-In Turkish Citizen (`TCKN`)** | Enters `Apartment/Room Number` + `11-Digit T.C. Kimlik No` + `Birth Year` | Verified in `<5ms` against local Panoptesh PMS in-house guest manifest (`Jandarma KBS` verified); zero external SMS cost |
| **Checked-In Foreign National** | Enters `Apartment/Room Number` + `Passport / Foreign ID Number` + `Last Name` | Verified against local Panoptesh PMS checked-in passport manifest |
| **Day-Use Spa Guest / Restaurant Visitor** | Enters `Mobile Phone Number` $\rightarrow$ receives `6-Digit SMS OTP` (`İYS`-exempt transactional security OTP) or scans `E-Devlet / Kimlik Kartı` | Logs verified MSISDN + OTP verification transaction ID + timestamp |
| **Congress / MICE Delegate** | Enters `MICE Event Code` + `Full Name & TCKN/Mobile OTP` | Verified against MICE registration list + binds device to `VLAN 20` |

#### Daily `00:05` Sealing & TÜBİTAK Kamu SM RFC 3161 Pipeline

```
[Continuous Flow Ingestion (24x7)]
  - RADIUS Accounting (Start / Interim-Update 5m / Stop)
  - DHCP Ack / Release Lease Journal (MAC <-> Private IPv4/IPv6)
  - CGNAT Deterministic PBA (Port-Block Allocation: e.g., 64 ports per session) + IPFIX/NetFlow v9
          │
          ▼
[00:05:00 TRT Daily Sealing Job (Cron / NATS Worker)]
  1. Exports previous calendar day (00:00:00.000 to 23:59:59.999 TRT) into canonical UTF-8 CSV/JSONL:
     `5651_narven_bolu_2026-11-03.log.gz`
  2. Computes SHA-256 & SHA-512 digest of the compressed log archive.
  3. Builds ASN.1 DER `TimeStampReq` (RFC 3161) with `SHA-256` MessageImprint, random 64-bit cryptographic `nonce`, and `certReq = TRUE`.
  4. Posts `application/timestamp-query` to Primary TSA:
     `http://zds.kamusm.gov.tr` (TÜBİTAK BİLGEM Kamu Sertifikasyon Merkezi)
     (Fallback TSA: `http://zd.kamusm.gov.tr` or licensed TurkTrust/E-Tugra RFC 3161 endpoint).
  5. Receives ASN.1 DER `TimeStampResp` (`.zd` file), verifies `PKIStatus = 0 (granted)`, validates the TÜBİTAK Kamu SM root/intermediate X.509 certificate chain and `nonce` match.
  6. Writes the 4-file Judicial Bundle (`log.gz`, `.sha256`, `.zd`, `kamusm_chain.pem`) to:
     - On-Premise MinIO WORM Appliance (`x-amz-object-lock-mode: COMPLIANCE`, `RetainUntilDate = Now + 735 Days`)
     - Off-Site Cloud S3 WORM Vault (replicated when fiber is online).
```

*Blizzard Offline Resilience for 5651 Sealing*: If Bolu's external fiber is cut at `00:05`, the Edge Sealing Worker signs the log locally with the campus hardware HSM / local key (`LOCAL_PROVISIONAL_SEAL`), locks the file in the local MinIO WORM appliance so it cannot be altered, and queues a high-priority job in `edge_offline_outbox_queue` that obtains the official **TÜBİTAK Kamu SM `.zd` timestamp** the exact second WAN connectivity returns, storing both the provisional seal and the TÜBİTAK `.zd` token side by side.

---

## 4. Active-Passive On-Premise Edge Cluster (`Patroni PG 17 + NATS + Offline POS CRDT`) & 15-Minute Rolling "Fire/Blizzard Clipboard" Pack

**Narven Termal Kasaba** is nestled in the forested mountains of Bolu. When a winter blizzard, falling pine tree, or highway construction crew severs the regional Türk Telekom / Superonline fiber optic trunks for **24 to 72 hours**, a cloud-only SaaS PMS/POS (`100% browser-to-Frankfurt/Istanbul`) paralyzes the entire resort: guests cannot check in, wristbands cannot be encoded, thermal spa turnstiles freeze, 15 F&B outlets cannot close tables, and apartment heating loses its preheat schedules.

### 4.1 Active-Passive On-Premise Edge Cluster Topology (`<10ms` Campus LAN Survival)

Panoptesh deploys a **Dual-Fire-Zone Active-Passive Edge Cluster** physically located on-premise at Narven, connected by dual-path underground single-mode fiber across two separate buildings:

```
┌───────────────────────────────────────────────┐         10GbE Dual-Path Underground Fiber        ┌───────────────────────────────────────────────┐
│   FIRE ZONE A: MAIN ADMINISTRATION SERVER RM  │◄════════════════════════════════════════════════►│  FIRE ZONE B: THERMAL SPA BASEMENT BUNKER RM  │
│   (UPS + 850 kVA Diesel Generator Backed)     │        Synchronous Replication (RPO = 0)         │  (Independent UPS + 600 kVA Generator Backed) │
│                                               │                                                  │                                               │
│  ┌─────────────────────────────────────────┐  │                                                  │  ┌─────────────────────────────────────────┐  │
│  │ Edge Node A (Primary Active)            │  │                                                  │  │ Edge Node B (Hot Standby Passive)       │  │
│  │ - Patroni PostgreSQL 17 (Leader)        │──┼─────── Synchronous WAL Streaming (<0.4ms) ──────►│  │ - Patroni PostgreSQL 17 (Sync Standby)  │  │
│  │ - etcd Raft Member 1                    │  │                                                  │  │ - etcd Raft Member 2                    │  │
│  │ - NATS JetStream Clustered Broker 1     │  │                                                  │  │ - NATS JetStream Clustered Broker 2     │  │
│  │ - Panoptesh Core ERP / PMS / POS API     │  │                                                  │  │ - Panoptesh Core ERP / PMS / POS API     │  │
│  │ - FreeRADIUS + 5651 Logger + MinIO WORM │  │                                                  │  │ - FreeRADIUS + 5651 Logger + MinIO WORM │  │
│  └─────────────────────────────────────────┘  │                                                  │  └─────────────────────────────────────────┘  │
└───────────────────────┬───────────────────────┘                                                  └───────────────────────┬───────────────────────┘
                        │                                                                                                  │
                        └────────────────────────────────────►┌──────────────────────────────┐◄────────────────────────────┘
                                                              │ FIRE ZONE C: MAIN GATEHOUSE  │
                                                              │ - Edge Witness Node C        │
                                                              │ - etcd Raft Member 3 (Tie-Brk)│
                                                              │ - NATS JetStream Arbiter 3   │
                                                              └──────────────────────────────┘
```

1. **Zero-Split-Brain 3-Zone Quorum**: `etcd` and `NATS JetStream` run a 3-node Raft quorum across **Main Administration (Zone A)**, **Thermal Spa Bunker (Zone B)**, and **Main Security Gatehouse (`Ana Nizamiye`, Zone C)**. If a fire or flooding hits Server Room A, `Patroni` promotes **Node B** to PostgreSQL Leader in **`< 4 seconds`** with **`RPO = 0` (zero lost transactions)** and switches the internal VIP (`10.170.0.10`) via `VRRP / Keepalived`.
2. **100% Local LAN Operations During External Fiber Cut (`WAN_DOWN_SURVIVAL_MODE`)**:
   - **Check-In, Salto Locks & MIFARE DESFire EV3 Wristbands**: Run 100% against the local Edge Cluster (`< 4 ms` RTT). Turkish ID cards (`T.C. Kimlik`) and passports are scanned via local optical/MRZ readers; `Jandarma / Emniyet KBS` check-in/out notifications are written to `edge_offline_outbox_queue` with their exact physical check-in timestamp and flushed automatically in FIFO order when WAN returns.
   - **Thermal Spa Turnstiles, *Aile Banyoları* & Lockers**: Local turnstile controllers validate wristband cryptographic sectors and update real-time pool occupancy counters on the local Edge DB, keeping the `S5 (TEMPORARY_AWAY_AT_POOL_OR_BUFFET)` GRMS automation working even during a blizzard!
   - **15 F&B POS Outlets, KDS & Offline Waiter Tablet `CRDT`s**: All POS terminals communicate with the local Edge Cluster over `VLAN 70 / VLAN 40`. Even if a specific restaurant patio Wi-Fi AP temporarily drops connection to the Edge Cluster, waiter tablets store order mutations as **Conflict-Free Replicated Data Types (`CRDT` state-based LWW-Element-Set + monotonic sequence counters)** in local `IndexedDB / SQLite` and enforce an offline wristband spend ceiling (`e.g., 5,000 TRY`) stored on the wristband's encrypted MIFARE DESFire file before syncing back to the Edge DB.
   - **GİB `e-Fatura / e-Arşiv` & `ÖKC GMP-3` Fiscal Continuity**: Physical `ÖKC GMP-3` terminals print fiscal receipts locally using their internal fiscal memory; `e-Fatura / e-Arşiv` invoices are assigned deterministic sequential series numbers from the local Edge DB, rendered as signed PDFs for the guest at check-out, and queued in `edge_offline_outbox_queue` for GİB submission upon WAN recovery.
   - **OTA Inventory Buffer (`Channel Manager Safety Hold`)**: The moment external internet drops for `> 120 seconds`, the Cloud DR relay (running in Istanbul/Frankfurt) automatically places a **Pessimistic Safety Buffer** on remaining online OTA inventory (withholding the last `15%` of each room type from Booking.com/Expedia) so walk-ins at Bolu during the fiber outage never collide with online bookings.

---

### 4.2 Total Power / Server-Room Blackout Contingency: The `15-Minute Rolling Emergency Pack` ("Fire/Blizzard Clipboard")

What if an extreme catastrophe occurs—such as a campus-wide high-voltage transformer explosion combined with a generator transfer switch failure—knocking out the main server rooms and campus core switches?

Every **15 minutes** (`:00, :15, :30, :45`), the Edge Cluster compiles a self-contained, zero-dependency **Emergency Survival Bundle (`Fire/Blizzard Clipboard Pack`)**, encrypts it with `AES-256-GCM` (unlocked by the Duty Manager's offline passphrase or hardware YubiKey), and pushes it via Service Worker / local storage to:
1. **3 Dedicated Offline-Capable Reception & Security iPads / Android Tablets** (kept on trickle charge at Front Desk, Main Gatehouse, and Spa Reception).
2. **A Dedicated USB/Serial Flash Drive & Local UPS-Backed Thermal/Laser Printer** at the Front Desk (`Auto-Prints Delta Summary on UPS Power-Loss Signal`).

#### Contents of the 15-Minute Rolling Emergency Pack

| Manifest Section | Exact Data Fields Included | Operational Use During Total Blackout |
| :--- | :--- | :--- |
| **1. Medical, ADA & Priority Evacuation Roster (`CRITICAL`)** | `Room_Code`, `Guest_Full_Name`, `Age`, `Mobility_Status (Wheelchair / Bedridden / Infant)`, `Medical_Device_Dependency (Oxygen Concentrator / CPAP / Dialysis / Refrigerated Insulin)`, `Emergency_Contact_Phone` | **First sheet printed/opened during fire or power loss**: Civil Defense (`AFAD`) and resort security immediately know which apartments require physical stretcher evacuation or portable battery power packs. |
| **2. Complete In-House Occupancy & Vehicle Manifest** | `Building_Block`, `Room_Code`, `Adult_Count`, `Child_Count`, `Primary_Guest_Name`, `TCKN_Masked`, `Phone`, `Vehicle_License_Plate`, `Check_In_Time`, `Scheduled_Checkout`, `Current_Campus_Zone (In-Room vs Thermal Spa)` | Enables physical roll-call muster at assembly points (`Toplanma Alanları`) per residential block (`Blok A1..G8`). |
| **3. Live Folio Balances & Wristband Spend Ledger** | `Room_Code`, `Folio_ID`, `Guest_Name`, `Prepaid_Deposit_TRY`, `Itemized_Charges_Total_TRY`, `Wristband_Spend_Total_TRY`, `Net_Payable_Balance_TRY`, `Devremulk_Contract_No` | Allows Front Desk to manually settle departing guests' accounts via paper receipt / cellular backup POS without losing a single lira of accrued spa or restaurant charges. |
| **4. Expected Arrivals (`Today + Next 24h`) & Pre-Assigned Rooms** | `Reservation_Code`, `Guest_Name`, `Pax`, `VIP_Code`, `Room_Type`, `Pre_Assigned_Room_Code`, `Clean_Inspected_Status`, `Rate_Paid_Status`, `Special_Notes` | Allows Reception to check in arriving families during a blackout using pre-encoded emergency master/backup keycards. |
| **5. Vacant Clean / Dirty Room Inventory & Emergency Key Matrix** | `Room_Code`, `HK_Status (INSPECTED / DIRTY / OOO)`, `GRMS_State`, `Water_Valve_State`, `Offline_Emergency_Mechanical_Cyl_Ref` | Tells Front Desk and Engineering which vacant apartments are clean, warm, and have open water valves for immediate emergency allocation. |

---

## 5. Production PostgreSQL 17 DDL Schema & Retrospective Architectural Reasoning

Below are the **8 production PostgreSQL 17 tables** backing the Smart Campus GRMS, Water Leak Protection, Law No. 5651 TÜBİTAK WORM Vault, IPTV Credential Wipe, and Offline Edge Survival engine.

```sql
-- =============================================================================
-- 1. SMART APARTMENT GRMS CONTROLLER & M-BUS SUB-METER REGISTRY
-- =============================================================================
CREATE TABLE iot_grms_unit_controllers (
    unit_controller_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL,
    property_id             UUID NOT NULL,
    building_block_code     VARCHAR(16) NOT NULL,          -- e.g., 'B3'
    room_code               VARCHAR(24) NOT NULL,          -- e.g., 'B3-204'
    knx_individual_address  VARCHAR(16) NOT NULL,          -- e.g., '3.2.4'
    knx_ip_router_endpoint  INET NOT NULL,                 -- Block KNXnet/IP Secure Router in VLAN 50
    mbus_gateway_endpoint   INET NOT NULL,                 -- Block M-Bus Master Gateway in VLAN 50
    mbus_addr_elec_kwh      SMALLINT NOT NULL,
    mbus_addr_heat_mwh      SMALLINT NOT NULL,
    mbus_addr_cold_water_m3 SMALLINT NOT NULL,
    mbus_addr_hot_water_m3  SMALLINT NOT NULL,
    current_grms_state      VARCHAR(40) NOT NULL DEFAULT 'WINTER_VACANT_ANTIFREEZE'
        CHECK (current_grms_state IN (
            'WINTER_VACANT_ANTIFREEZE',
            'PRE_ARRIVAL_T90M_PREHEAT',
            'MAIN_GATE_ANPR_ARRIVAL_BOOST',
            'IN_ROOM_OCCUPIED_COMFORT',
            'TEMPORARY_AWAY_AT_POOL_OR_BUFFET',
            'BALCONY_WINDOW_OPEN_HOLD',
            'FLOOD_LEAK_EMERGENCY_SHUTOFF',
            'CHECKED_OUT_HK_VENTILATION_TO_VACANT'
        )),
    target_setpoint_c       NUMERIC(4,1) NOT NULL DEFAULT 14.0,
    measured_temp_living_c  NUMERIC(4,1),
    measured_temp_bedroom_c NUMERIC(4,1),
    heating_valve_pos_pct   SMALLINT DEFAULT 0 CHECK (heating_valve_pos_pct BETWEEN 0 AND 100),
    cold_water_valve_open   BOOLEAN NOT NULL DEFAULT FALSE,
    hot_water_valve_open    BOOLEAN NOT NULL DEFAULT FALSE,
    valve_limit_switch_ack  BOOLEAN NOT NULL DEFAULT TRUE,
    balcony_reed_open       BOOLEAN NOT NULL DEFAULT FALSE,
    balcony_opened_at       TIMESTAMPTZ,
    flood_sensor_alarm      BOOLEAN NOT NULL DEFAULT FALSE,
    dnd_active              BOOLEAN NOT NULL DEFAULT FALSE,
    mur_active              BOOLEAN NOT NULL DEFAULT FALSE,
    thermal_ramp_rate_c_hr  NUMERIC(4,2) NOT NULL DEFAULT 4.20, -- Learned thermal inertia coefficient
    meter_elec_total_kwh    NUMERIC(12,3) NOT NULL DEFAULT 0,
    meter_heat_total_mwh    NUMERIC(12,4) NOT NULL DEFAULT 0,
    meter_cold_water_m3     NUMERIC(12,3) NOT NULL DEFAULT 0,
    meter_hot_water_m3      NUMERIC(12,3) NOT NULL DEFAULT 0,
    last_telemetry_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, room_code)
);

CREATE INDEX idx_grms_controllers_state ON iot_grms_unit_controllers (property_id, current_grms_state);

-- =============================================================================
-- 2. 8-STATE GRMS TRANSITION AUDIT & TIMESHARE UTILITY METER SNAPSHOTS
-- =============================================================================
CREATE TABLE iot_grms_state_transitions (
    transition_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_controller_id      UUID NOT NULL REFERENCES iot_grms_unit_controllers(unit_controller_id),
    room_code               VARCHAR(24) NOT NULL,
    reservation_stay_id     UUID,
    from_state              VARCHAR(40) NOT NULL,
    to_state                VARCHAR(40) NOT NULL,
    trigger_source          VARCHAR(64) NOT NULL,          -- 'ETA_PREHEAT_CALC', 'ANPR_MAIN_GATE', 'SALTO_DOOR_OPEN', 'SPA_TURNSTILE_ALL_AWAY', 'REED_OPEN_120S', 'FLOOD_SENSOR', 'FOLIO_CHECKOUT'
    trigger_payload_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
    outdoor_bolu_temp_c     NUMERIC(4,1),
    prev_setpoint_c         NUMERIC(4,1) NOT NULL,
    new_setpoint_c          NUMERIC(4,1) NOT NULL,
    water_valves_commanded  VARCHAR(16) NOT NULL,          -- 'OPEN_BOTH', 'CLOSE_BOTH', 'UNCHANGED'
    snapshot_elec_kwh       NUMERIC(12,3) NOT NULL,
    snapshot_heat_mwh       NUMERIC(12,4) NOT NULL,
    snapshot_cold_water_m3  NUMERIC(12,3) NOT NULL,
    snapshot_hot_water_m3   NUMERIC(12,3) NOT NULL,
    transitioned_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_grms_transitions_room_time ON iot_grms_state_transitions (room_code, transitioned_at DESC);
CREATE INDEX idx_grms_transitions_stay ON iot_grms_state_transitions (reservation_stay_id) WHERE reservation_stay_id IS NOT NULL;

-- =============================================================================
-- 3. DOMESTIC WATER FLOOD / LEAK INCIDENTS & <2s VALVE SHUTOFF LOG
-- =============================================================================
CREATE TABLE iot_flood_leak_incidents (
    incident_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    unit_controller_id      UUID NOT NULL REFERENCES iot_grms_unit_controllers(unit_controller_id),
    room_code               VARCHAR(24) NOT NULL,
    detection_source        VARCHAR(40) NOT NULL
        CHECK (detection_source IN ('KNX_ROPE_SENSOR_BATHROOM', 'KNX_PUCK_SENSOR_KITCHEN', 'MBUS_UNOCCUPIED_FLOW_ANOMALY', 'MBUS_VACANT_VALVE_WEEP')),
    detected_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valve_close_cmd_sent_at TIMESTAMPTZ NOT NULL,
    valve_limit_ack_at      TIMESTAMPTZ,
    shutoff_latency_ms      INTEGER GENERATED ALWAYS AS (
        EXTRACT(EPOCH FROM (COALESCE(valve_limit_ack_at, valve_close_cmd_sent_at) - detected_at)) * 1000
    ) STORED,
    riser_isolation_closed  BOOLEAN NOT NULL DEFAULT FALSE, -- True if apartment valve failed & block riser closed
    cmms_work_order_id      UUID,
    resolved_by_staff_id    UUID,
    sensor_dried_verified   BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at             TIMESTAMPTZ,
    incident_notes          TEXT
);

-- =============================================================================
-- 4. LAW NO. 5651 CAPTIVE PORTAL & CGNAT SESSION ATTRIBUTION LOGS
-- =============================================================================
CREATE TABLE net_5651_session_logs (
    session_log_id          BIG GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    property_id             UUID NOT NULL,
    session_acct_unique_id  VARCHAR(64) NOT NULL UNIQUE,   -- FreeRADIUS Acct-Unique-Session-Id
    vlan_id                 SMALLINT NOT NULL,             -- 10 (Guest), 20 (MICE)
    room_code               VARCHAR(24),                   -- e.g., 'B3-204'
    pvlan_group_id          INTEGER,                       -- e.g., 3204
    auth_method             VARCHAR(32) NOT NULL
        CHECK (auth_method IN ('PMS_ROOM_TCKN', 'PMS_ROOM_PASSPORT', 'SMS_OTP_GUEST', 'MICE_DELEGATE_CODE', 'PPSK_ROOM_OWNER')),
    verified_identity_hash  CHAR(64) NOT NULL,             -- SHA-256 of TCKN/Passport + Salt
    verified_identity_mask  VARCHAR(32) NOT NULL,          -- Masked ref + Encrypted KMS pointer for Judicial Warrant
    reservation_stay_id     UUID,
    client_mac_address      MACADDR NOT NULL,
    private_ipv4_address    INET NOT NULL,
    public_nat_ipv4_address INET NOT NULL,
    cgnat_port_range_start  INTEGER NOT NULL CHECK (cgnat_port_range_start BETWEEN 1024 AND 65535),
    cgnat_port_range_end    INTEGER NOT NULL CHECK (cgnat_port_range_end BETWEEN 1024 AND 65535),
    ap_bssid_mac            MACADDR NOT NULL,
    ap_location_code        VARCHAR(40) NOT NULL,
    session_start_utc       TIMESTAMPTZ NOT NULL,
    session_end_utc         TIMESTAMPTZ,
    bytes_uploaded          BIGINT NOT NULL DEFAULT 0,
    bytes_downloaded        BIGINT NOT NULL DEFAULT 0,
    terminate_cause         VARCHAR(32),
    worm_seal_batch_id      UUID                           -- Linked once sealed at 00:05
);

CREATE INDEX idx_5651_sessions_time ON net_5651_session_logs (session_start_utc, session_end_utc);
CREATE INDEX idx_5651_sessions_nat_lookup ON net_5651_session_logs (public_nat_ipv4_address, cgnat_port_range_start, session_start_utc);
CREATE INDEX idx_5651_sessions_mac ON net_5651_session_logs (client_mac_address, session_start_utc DESC);

-- =============================================================================
-- 5. LAW NO. 5651 DAILY TÜBİTAK KAMU SM (RFC 3161) WORM SEALS (2-YEAR RETENTION)
-- =============================================================================
CREATE TABLE net_5651_tubitak_worm_seals (
    worm_seal_batch_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    log_calendar_date_trt   DATE NOT NULL,
    total_session_records   BIGINT NOT NULL,
    archive_file_name       VARCHAR(128) NOT NULL,         -- e.g., '5651_narven_bolu_2026-11-03.log.gz'
    archive_size_bytes      BIGINT NOT NULL,
    sha256_digest_hex       CHAR(64) NOT NULL,
    sha512_digest_hex       CHAR(128) NOT NULL,
    rfc3161_tsa_authority   VARCHAR(128) NOT NULL DEFAULT 'http://zds.kamusm.gov.tr',
    rfc3161_serial_number   VARCHAR(128) NOT NULL,
    rfc3161_gen_time_utc    TIMESTAMPTZ NOT NULL,
    rfc3161_zd_token_DER    BYTEA NOT NULL,                -- Binary .zd TimeStampResp token from TÜBİTAK Kamu SM
    tsa_cert_fingerprint    CHAR(64) NOT NULL,
    local_minio_worm_uri    TEXT NOT NULL,
    cloud_s3_worm_uri       TEXT,
    worm_retain_until_utc   TIMESTAMPTZ NOT NULL,          -- Minimum +730 days (COMPLIANCE lock)
    seal_verification_state VARCHAR(32) NOT NULL DEFAULT 'VERIFIED_TUBITAK_OK'
        CHECK (seal_verification_state IN ('LOCAL_PROVISIONAL_OFFLINE', 'VERIFIED_TUBITAK_OK', 'VERIFICATION_FAILED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (property_id, log_calendar_date_trt)
);

-- =============================================================================
-- 6. MANDATORY CHECK-OUT IPTV STREAMING CREDENTIAL WIPE LEDGER
-- =============================================================================
CREATE TABLE net_iptv_credential_wipes (
    wipe_execution_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    room_code               VARCHAR(24) NOT NULL,
    reservation_stay_id     UUID NOT NULL,
    tv_device_id            VARCHAR(64) NOT NULL,          -- e.g., 'TV-B3-204-LIVING'
    tv_ip_address           INET NOT NULL,                 -- VLAN 30 IP
    tv_platform_driver      VARCHAR(32) NOT NULL
        CHECK (tv_platform_driver IN ('ANDROID_TV_ADB', 'LG_WEBOS_PROCENTRIC', 'SAMSUNG_TIZEN_LYNK')),
    checkout_triggered_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    wipe_command_sent_at    TIMESTAMPTZ,
    wipe_verified_ack_at    TIMESTAMPTZ,
    wiped_packages_list     TEXT[] NOT NULL DEFAULT ARRAY[
        'com.netflix.ninja',
        'com.google.android.youtube.tv',
        'com.disney.disneyplus',
        'com.amazon.amazonvideo.livingroom',
        'tr.com.exxen.tv',
        'com.blutv.androidtv',
        'com.spotify.tv.android'
    ],
    ppsk_rotated            BOOLEAN NOT NULL DEFAULT FALSE,
    qr_cast_pin_rotated     BOOLEAN NOT NULL DEFAULT FALSE,
    device_ack_signature    VARCHAR(128),
    wipe_status             VARCHAR(32) NOT NULL DEFAULT 'PENDING'
        CHECK (wipe_status IN ('PENDING', 'VERIFIED_WIPED', 'QUEUED_OFFLINE_HOLD', 'FAILED_MANUAL_INTERVENTION')),
    retry_count             SMALLINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_iptv_wipes_pending ON net_iptv_credential_wipes (property_id, room_code, wipe_status)
    WHERE wipe_status != 'VERIFIED_WIPED';

-- =============================================================================
-- 7. ACTIVE-PASSIVE EDGE OFFLINE OUTBOX QUEUE (KBS, GİB, OTA, CLOUD WORM)
-- =============================================================================
CREATE TABLE edge_offline_outbox_queue (
    outbox_msg_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    target_external_system  VARCHAR(32) NOT NULL
        CHECK (target_external_system IN (
            'JANDARMA_KBS_XML',
            'EMNİYET_KBS_XML',
            'GIB_EFATURA_EARSIV',
            'TUBITAK_5651_TSA_SEAL',
            'OTA_CHANNEL_INVENTORY_DELTA',
            'CLOUD_DR_S3_WORM_SYNC'
        )),
    idempotency_key         VARCHAR(128) NOT NULL UNIQUE,
    business_event_time_utc TIMESTAMPTZ NOT NULL,          -- Preserves exact check-in/sale timestamp during fiber cut
    payload_encrypted       BYTEA NOT NULL,
    payload_schema_version  SMALLINT NOT NULL DEFAULT 1,
    priority_level          SMALLINT NOT NULL DEFAULT 5 CHECK (priority_level BETWEEN 1 AND 10),
    delivery_status         VARCHAR(24) NOT NULL DEFAULT 'QUEUED_OFFLINE'
        CHECK (delivery_status IN ('QUEUED_OFFLINE', 'IN_FLIGHT', 'DELIVERED_ACK', 'DEAD_LETTER')),
    attempt_count           INTEGER NOT NULL DEFAULT 0,
    next_retry_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    delivered_at            TIMESTAMPTZ,
    last_error_detail       TEXT
);

CREATE INDEX idx_edge_outbox_dispatch ON edge_offline_outbox_queue (delivery_status, priority_level ASC, business_event_time_utc ASC)
    WHERE delivery_status = 'QUEUED_OFFLINE';

-- =============================================================================
-- 8. 15-MINUTE ROLLING "FIRE / BLIZZARD CLIPBOARD" EMERGENCY SNAPSHOT PACKS
-- =============================================================================
CREATE TABLE edge_emergency_clipboard_snapshots (
    snapshot_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id             UUID NOT NULL,
    generated_at_utc        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    in_house_rooms_count    INTEGER NOT NULL,
    in_house_pax_count      INTEGER NOT NULL,
    medical_ada_priority_ct INTEGER NOT NULL,              -- Guests needing evacuation assistance / oxygen / power
    expected_arrivals_24h   INTEGER NOT NULL,
    vacant_clean_rooms_ct   INTEGER NOT NULL,
    payload_aes256_gcm      BYTEA NOT NULL,                -- Self-contained HTML/JSON/PDF emergency bundle
    payload_sha256_hex      CHAR(64) NOT NULL,
    pushed_to_fd_tablet_ack BOOLEAN NOT NULL DEFAULT FALSE,
    pushed_to_gate_tab_ack  BOOLEAN NOT NULL DEFAULT FALSE,
    pushed_to_spa_tab_ack   BOOLEAN NOT NULL DEFAULT FALSE,
    ups_printer_spooled     BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_emergency_snapshots_latest ON edge_emergency_clipboard_snapshots (property_id, generated_at_utc DESC);
```

---

### 5.2 Retrospective Architectural Reasoning & Design Trade-Offs

1. **Why Event-Driven Multi-Modal Presence (`Salto + Turnstiles + ANPR`) Instead of Room PIR/Keycard-Slot Setbacks?**
   - In a thermal resort and timeshare campus (`Narven`), apartments have hydronic underfloor/radiator loops with high thermal inertia, and families spend hours either sleeping quietly inside or visiting the Thermal Spa pools. Relying on room PIR motion causes freezing false setbacks while guests sleep; relying on keycard power slots leads guests to insert a second plastic card permanently. By fusing **Main Gate `ANPR`**, **Salto door lock direction**, **MIFARE DESFire EV3 wristband turnstile entry/exit events at the Thermal Spa & Buffet**, and **outdoor Bolu weather telemetry**, the 8-state machine achieves **31–38% winter heating energy savings** while guaranteeing the apartment is always **`22.5°C`** when the family walks through the door.
2. **Why Hardware-Autonomous `<2s` Water Valve Shutoff on `KNX TP1` Instead of Server-Polled Shutoff?**
   - If a braided steel flexible hose bursts under a bathroom sink in a vacant 3rd-floor timeshare apartment at `03:00 AM`, a `3 bar` domestic line discharges `~24 liters/minute`, destroying the ceilings of the 2nd and 1st floors before a technician arrives. By wiring the moisture sensor directly into the apartment's local `KNX` actuator (`3/1/46 -> 3/1/47 & 3/1/48`) and keeping water valves closed (`0`) throughout `S1 (WINTER_VACANT_ANTIFREEZE)`, water shutoff happens in **`< 1.8 seconds` at the hardware bus level** even if the IP network is unreachable.
3. **Why Stateful Unicast `mDNS` Proxy + `PVLAN` Over Flat Multicast VLANs?**
   - Flat multicast (`Avahi` reflector across a `/16` guest subnet) floods airtime on every Wi-Fi AP and exposes 1,200 Smart TVs in every guest's Cast dialog. By combining per-stay `PPSK` / QR pairing with an identity-aware `mDNS` proxy that answers `_googlecast._tcp` and `_airplay._tcp` queries strictly with the IP addresses of the caller's own apartment TVs (`B3-204`), combined with mandatory check-out app credential wiping (`net_iptv_credential_wipes`), guests enjoy home-like casting with zero cross-room leakage.
4. **Why On-Premise Active-Passive `Patroni PG 17` + 15-Minute Rolling Emergency Packs?**
   - Mountain resorts in Bolu face real physical hazards—blizzards, fiber cuts, and power grid trips. Running a synchronous 2-fire-zone `Patroni PostgreSQL 17` + `NATS JetStream` cluster on-premise guarantees `<10ms` local response across 100% of campus workflows during a 72-hour fiber cut, while the **15-Minute Rolling Emergency Pack** ensures that even in a catastrophic total campus power failure, Front Desk and Civil Defense (`AFAD`) immediately hold an up-to-the-quarter-hour medical evacuation roster, occupancy list, and folio ledger on battery-backed tablets and paper.
