# Strategic Functional & Technical Specification: Law No. 5651 Guest Wi-Fi & TÜBİTAK Time-Stamping, Interactive Hospitality IPTV & Digital Signage CMS, and HA Offline-First Edge / Disaster Recovery Architecture

**Document Reference:** `SPEC-PANOPTESH-IT-5651-IPTV-DR-022`  
**Classification:** Core Infrastructure, Turkish Cyber-Regulatory Compliance & Guest Media Blueprint  
**System Target:** Panoptesh Hotel & Timeshare Enterprise Platform  
**Flagship Benchmark:** Narven Termal Kasaba (Bolu, Turkey) — 450+ Apartment Smart TVs, Campus-Wide Wi-Fi Roaming, Conference VLANs & Forest Campus High-Availability Edge Cluster  
**Competitive Benchmarks:** Oracle FIAS IPTV (Samsung LYNK / LG Pro:Centric), Ruijie/Aruba/Unifi Hospitality Captive Portal + 5651 Log Signer, Cloudflare/Tailscale Zero-Trust Edge

---

## 1. Executive Overview & Retrospective Architectural Reasoning

1. **Statutory Turkish Law No. 5651 Compliance (*5651 Sayılı Kanun ve Zaman Damgalı Log Zorunluluğu*):**
   * *Reasoning:* Under Turkish Law No. 5651, every hotel, resort, and public Wi-Fi provider (*Toplu Kullanım Sağlayıcı*) is legally liable for cybercrimes committed over its internet connection unless it can produce an unalterable log mapping `(Internal IP, Source Port, Destination IP/NAT, MAC Address, Timestamp)` to a verified guest identity (`TCKN` or `Passport + Phone OTP`), signed daily with a **TÜBİTAK Kamu SM (RFC 3161) Qualified Electronic Time Stamp (*Zaman Damgası*)** and retained for 2 full years. Relying on a disconnected third-party firewall appliance creates guest friction (forcing guests to re-type data they already gave at check-in). By integrating the **RADIUS / Captive Portal** directly with Panoptesh's check-in state machine, guests connect seamlessly while 5651 compliance is 100% automated.
2. **Interactive Hospitality IPTV & Live Pool Crowd-Density Signage (*Oda İçi İnteraktif TV ve Havuz Yoğunluk Ekranları*):**
   * *Reasoning:* In a 450-unit thermal town, families frequently call reception to ask: *"Is the indoor thermal pool crowded right now?"*, *"What hours are Women-Only today?"*, or *"What is on the dinner buffet tonight?"* Turning every apartment's Smart TV into an interactive **Panoptesh Guest Portal**—showing live thermal pool occupancy gauges (fed directly from Suite 6's turnstile counters!), daily buffet menus, folio balances, and automatic streaming-app credential wiping on check-out—delights guests while slashing Front Desk phone volume by 40%.
3. **Bolu Forest WAN Resilience & The 24-Hour Offline-First Edge Cluster:**
   * *Reasoning:* A resort in the Bolu mountains faces heavy winter blizzards, falling pine trees on overhead lines, and rural fiber cuts. If an internet outage stops Front Desk check-ins, POS restaurant orders, or wristband encoders, a 1,500-guest resort grinds to a halt. Panoptesh runs a **Dual-Node Active-Passive Local Edge Appliance** on the resort LAN that serves Front Desk, POS, KDS, Locks, and Turnstiles locally during WAN blackouts and reconciles deterministically when cloud connectivity returns.

```mermaid
graph TB
    subgraph Law_5651_WiFi["1. Law No. 5651 Captive Portal, RADIUS QoS & TÜBİTAK Vault"]
        Captive[Hospitality Captive Portal<br/>Auto-Auth via Room + BirthYear/TCKN or Day-Pass OTP]
        RADIUS[FreeRADIUS CoA Engine<br/>Standard Guest vs VIP vs MICE Dedicated Bandwidth]
        TubitakVault[5651 NAT/DHCP Log Signer<br/>Daily RFC 3161 TÜBİTAK Kamu SM Time-Stamp & 2-Yr WORM]
        Captive --> RADIUS
        RADIUS --> TubitakVault
    end

    subgraph IPTV_And_Signage["2. Interactive Hospitality IPTV & Campus Digital Signage CMS"]
        SmartTV[In-Room Smart TV Portal<br/>Welcome Screen, Live Folio, Buffet Menu & Auto Credential Wipe]
        PoolRadar[Live Thermal Pool & Spa Crowd-Density Meter<br/>Real-Time Turnstile Headcount -> TV & PWA]
        SignageCMS[Campus Digital Signage CMS<br/>Meeting Hall Door Tablets, Lobby Boards & E-Ink Buffet Tags]
        PoolRadar --> SmartTV
        PoolRadar --> SignageCMS
    end

    subgraph Offline_Edge_DR["3. HA Local Edge Cluster & Emergency Continuity"]
        EdgeHA[Dual-Node Active-Passive Local Edge Cluster<br/>Local Postgres Buffer + Hardware Broker]
        WANFailover[Dual Fiber ISP + 5G/Starlink SD-WAN Failover<br/>QoS Prioritizing Fiscal & KBS Traffic]
        ClipPack[15-Min Rolling 'Emergency Clipboard' Snapshot<br/>Offline Tablet/Print Pack of Arrivals, In-House & Folios]
        WANFailover --> EdgeHA
        EdgeHA --> ClipPack
    end
```

---

## 2. Law No. 5651 Hospitality Wi-Fi, RADIUS Bandwidth Tiering & TÜBİTAK Vault

### 2.1 Zero-Friction Captive Portal Authentication Modes
1. **In-House Hotel & Timeshare Guests (`PMS_ROOM_AUTH`):**
   * Guest selects `Narven-Guest` Wi-Fi; captive portal prompts for `Unit Number` + `Last 4 Digits of TCKN / Passport` (or auto-authenticates via captive-portal token embedded in the Narven PWA!).
   * Validates in real time that the reservation is currently `CHECKED_IN`.
2. **Day-Pass (*Günübirlik*) & Tour Prospects (`SMS_OTP_TCKN_AUTH`):**
   * Validates Turkish citizens against NVI/TCKN checksum + SMS OTP, or foreign visitors via Passport + SMS OTP.
3. **Conference / MICE Event Voucher Codes (`MICE_BEO_VOUCHER`):**
   * Generates an event-specific Wi-Fi code (e.g., `BAYI2027`) tied to the BEO (`Suite 11`), allocating dedicated symmetrical bandwidth (e.g., `200 Mbps Guaranteed VLAN`) to the conference hall access points during the event window.
4. **Dynamic RADIUS CoA (Change of Authorization):**
   * Automatically throttles or upgrades per-device bandwidth based on Loyalty/Owner tier (`Standard: 15 Mbps`, `Deeded Owner / VIP: 50 Mbps`, `Conference Speaker: 100 Mbps`) and disconnects devices upon reservation `CHECK_OUT`.

### 2.2 Automated 5651 Log Collection & TÜBİTAK RFC 3161 Time-Stamping
* Collects syslog/IPFIX streams (DHCP lease + CGNAT port-block allocation + DNS/HTTP metadata as mandated by Law No. 5651 and BTK regulations) from the campus firewall.
* Every night at `00:05`, the log archive is hashed (`SHA-512`), signed via the **TÜBİTAK Kamu SM Zaman Damgası Sunucusu (RFC 3161 TSA)**, verified for signature validity, and locked in a 2-year WORM bucket (`5651_worm_vault`), alerting L4 IT Admin if TSA credit balances drop below 30 days.

---

## 3. Interactive Hospitality IPTV & Campus Digital Signage CMS

### 3.1 In-Room Smart TV Integration (Samsung LYNK / LG Pro:Centric / Android TV)
* **Check-In Event (`GI`):**
  * Sets TV interface language to guest profile language (`TR`, `EN`, `DE`, `RU`, `AR`).
  * Displays personalized welcome banner, current Bolu weather & snow report, Wi-Fi QR code (scan to connect without typing!), and emergency evacuation map for that specific apartment floor.
* **Live Campus Telemetry Widgets on TV:**
  * **Live Pool & Thermal Occupancy Gauge:** Shows real-time crowd levels (`Quiet <35%`, `Moderate 35–75%`, `Busy >75%`) and water temperatures for Men's Thermal Pool, Women's Thermal Pool, Mixed Semi-Olympic Pool, and Fitness Center!
  * **Interactive Folio & Express Check-Out:** Guest can review itemized Window $W_2$ charges on the TV screen and approve express check-out.
  * **Tonight's Open-Buffet & A La Carte Menu Preview:** Pulls tonight's live dishes and allergen icons from Suite 12.
* **Check-Out Privacy Wipe (`GO`):**
  * The instant Front Desk or Kiosk completes check-out, the Edge Broker sends a mandatory `FACTORY_APP_CREDENTIAL_WIPE` command to the room's Smart TV, clearing Netflix, YouTube, Disney+, and browser cookies so the next arriving family cannot access the prior guest's streaming accounts!

### 3.2 Unified Campus Digital Signage CMS
* **Meeting Hall Outside-Door Displays (`Suite 11` Sync):** Automatically updates 10" PoE tablets outside every conference hall with the current BEO's company logo, event title, session start/end countdown, and directional arrows.
* **Thermal Zone Schedule Boards:** Displays countdown to Women-Only / Men-Only / Mixed schedule transitions and live water chemistry/temperature readouts (`pH 7.4 | Free Cl 1.2 ppm | Water Temp 39.2°C`) outside pool entrances, building guest trust and fulfilling Ministry of Health transparency guidelines!

---

## 4. HA Offline-First Local Edge Cluster & "Emergency Clipboard" Continuity

### 4.1 Active-Passive Local Edge Appliance & WAN Failover Mode
* **Hardware Topology:** Two ruggedized local edge servers (Primary + Hot Standby with automatic VIP failover via Keepalived/VRRP) on the Narven server room UPS/Generator circuit.
* **What Runs Locally When All External Internet Is Dead (`WAN_ISOLATED_MODE`):**
  1. **Local Read/Write Operational Mirror:** Serves Tape Chart, Check-In/Out, Room Moves, Wristband Encoding (`MIFARE DESFire EV3`), Door Lock/Turnstile Whitelists, Touch POS, and KDS on the local LAN with `<5ms` latency.
  2. **Store-and-Forward Transactional Outbox:** Queues EGM/Jandarma KBS payloads, Logo/Mikro accounting vouchers, and OTA ARI inventory deltas locally; the moment fiber or 5G/Starlink backup WAN restores, drains the queue in strict causal sequence (`aggregate_seq`, `P2-J02`).

### 4.2 The 15-Minute Rolling "Emergency Clipboard" Pack (*Acil Durum Kağıt/Tablet Paketi*)
* Every 15 minutes, the Edge Broker generates a lightweight, password-protected offline HTML/PDF bundle (`emergency_continuity_pack_YYYYMMDD_HHMM.zip`) mirrored to a dedicated Front Desk emergency tablet and local USB flash drive:
  * **Report 1:** Complete In-House Guest List by Block & Apartment (`Name, Pax, Board, Departure Date, Current Folio Balance`).
  * **Report 2:** Remaining Expected Arrivals for Today (`Name, Unit Assigned, Prepaid Balance, VIP/Medical Notes`).
  * **Report 3:** Vacant Clean & Inspected Units Available for Walk-Ins/Room Moves.
  * **Report 4:** Active Wristband UID-to-Room Lookup Table.

---

## 5. Production PostgreSQL DDL Schema (5651 WORM Logs, IPTV & Edge Continuity)

```sql
-- =============================================================================
-- 1. LAW NO. 5651 GUEST WI-FI SESSIONS & TÜBİTAK RFC 3161 TIME-STAMP VAULT
-- =============================================================================
CREATE TABLE it_5651_wifi_auth_sessions (
    wifi_session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_method VARCHAR(24) NOT NULL CHECK (auth_method IN (
        'PMS_INHOUSE_ROOM','TCKN_SMS_OTP','PASSPORT_SMS_OTP','MICE_EVENT_VOUCHER','STAFF_8021X'
    )),
    reservation_id UUID,
    master_account_id UUID,
    verified_identity_hash CHAR(64) NOT NULL,
    client_mac_address MACADDR NOT NULL,
    assigned_local_ip INET NOT NULL,
    nat_public_ip INET NOT NULL,
    nat_port_range INT4RANGE,
    ap_location_code VARCHAR(64),
    bandwidth_profile VARCHAR(32) NOT NULL DEFAULT 'STANDARD_GUEST',
    session_start_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    session_end_at TIMESTAMPTZ
);

CREATE TABLE it_5651_tubitak_daily_archives (
    archive_date DATE PRIMARY KEY,
    log_file_uri TEXT NOT NULL,
    log_sha512_hash CHAR(128) NOT NULL,
    tubitak_tsa_serial VARCHAR(128) NOT NULL,
    tubitak_rfc3161_token_b64 TEXT NOT NULL,
    stamped_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    retention_locked_until DATE NOT NULL -- Minimum archive_date + 2 years per Law 5651
);

-- =============================================================================
-- 2. IN-ROOM SMART TV (IPTV) STATE & PRIVACY CREDENTIAL WIPE LOG
-- =============================================================================
CREATE TABLE it_iptv_room_terminals (
    tv_terminal_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node_id UUID NOT NULL,
    tv_mac_address MACADDR NOT NULL UNIQUE,
    tv_ip_address INET NOT NULL,
    vendor_protocol VARCHAR(24) NOT NULL CHECK (vendor_protocol IN ('SAMSUNG_LYNK','LG_PROCENTRIC','ANDROID_TV_ADB')),
    active_language_code CHAR(2) NOT NULL DEFAULT 'TR',
    last_credential_wipe_at TIMESTAMPTZ,
    last_wipe_reservation_id UUID,
    wipe_verified BOOLEAN NOT NULL DEFAULT TRUE,
    online_status VARCHAR(16) NOT NULL DEFAULT 'ONLINE'
);
```



---

## 6. Law No. 5651 Wi-Fi Logging, Hospitality IPTV Privacy & Offline Edge Cluster Competitor Matrix

| Capability / Feature | Generic 5651 Appliance (LogSign / Berqnet) | Hospitality IPTV (Samsung LYNK / LG Pro:Centric) | Cloud-Only PMS (Mews / Cloudbeds) | ElektraWeb Local Backup | Panoptesh Cyber, 5651 & Edge Mesh Engine |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. Automatic Check-In/Out <-> `5651` Captive Portal & Per-Room `PPSK` Sync** | Via RADIUS Plugin | No | No | Basic | **Native (`Zero Re-Login + Instant Room-Move CoA P3-25`)** |
| **2. TÜBİTAK `RFC 3161` Time-Stamp Authority (`Zaman Damgası`) WORM Vault** | Yes | No | No | External | **Native (`it_5651_tubitak_daily_archives` 2-Year Lock)** |
| **3. Per-Apartment `mDNS / AirPlay / Chromecast` Isolation (`Zero Cross-Room`)**| No | Partial | No | No | **Native (`Dynamic Per-Stay PPSK VLAN Micro-Segment`)** |
| **4. Checkout Automatic Smart-TV (`Netflix / YouTube`) Credential Wipe Gate** | No | Yes | No | No | **Native (`it_iptv_room_terminals` Verified on Checkout)** |
| **5. 48-Hour Full Campus Survival During Bolu Blizzard Fiber Cut (`T-40`)** | Internet Only | TV Only | Cloud Fails! | Read-Only CSV | **Native (`3-Node Local Patroni PG17 + NATS + MinIO`)** |
| **6. Sub-50ms Local LAN Multicast Wristband Freeze (`Lost Band / Checkout`)** | No | No | Cloud Latency | No | **Native (`Zero-Trust Local Reader Blacklist Push`)** |

---

## 7. Textual UI Wireframe: `OPS-11` IT, Law No. 5651 WORM Logger, IPTV Privacy & Edge HA Cluster Console

```
+----------------------------------------------------------------------------------------------------------------------+
| PANOPTESH OPS-11 : CAMPUS IT, LAW NO. 5651 TÜBİTAK WORM LOGGER, IPTV PRIVACY & EDGE HA CLUSTER COMMAND                |
| Edge Cluster: 3/3 Nodes ONLINE (Sync Replication 0.2ms) | WAN Trunk1 (TürkTelekom): UP | Trunk2 (Superonline): UP    |
+----------------------------------------------------------------------------------------------------------------------+
| [A] LAW NO. 5651 WI-FI SESSIONS & TÜBİTAK RFC 3161 DAILY TIME-STAMP ARCHIVE                                          |
|  * Active Wi-Fi Devices: 3,418 Clients across 620 APs (In-House Guests: 2,890 | MICE Vouchers: 140 | Staff 802.1X:388)|
|  * Last Night's 5651 Log Archive (2026-11-03): SHA-512 Verified | TÜBİTAK TSA Serial: #TSA-99481204 [LOCKED UNTIL 28]|
|  * Dynamic Room-Move CoA Events Today: 14 Seamless Session Re-Binds (0 Guest Re-Logins Required - P3-25)             |
+----------------------------------------------------------------------------------------------------------------------+
| [B] IN-ROOM SMART TV (IPTV) PRIVACY CREDENTIAL WIPE & PER-APARTMENT CASTING ISOLATION                                |
|  * Total Smart TVs: 1,210 (Samsung LYNK / LG Pro:Centric) | Online: 1,208 | Offline (Maintenance): 2 (B2-104, V-19)  |
|  * Today's Checkouts: 184 Apartments -> 184 / 184 Smart TV App Caches & Netflix/YouTube Tokens Wiped (100.0% Verified)|
+----------------------------------------------------------------------------------------------------------------------+
| [C] 3-NODE ON-PREMISE EDGE CLUSTER (PATRONI PG17 + NATS JETSTREAM + REDIS SENTINEL) & 12-VLAN FIREWALL               |
|  Node Name          | Role            | CPU / RAM     | NVMe WORM Raid | Replication Lag | Last Chaos Failover Drill |
|  -------------------+-----------------+---------------+----------------+-----------------+---------------------------|
|  nrv-edge-db-01     | PATRONI_LEADER  | 24% / 38.2 GB | 1.4 TB Free    | 0.00 ms (Leader)| Passed (2.1s Switchover)  |
|  nrv-edge-db-02     | SYNC_STANDBY    | 18% / 36.0 GB | 1.4 TB Free    | 0.18 ms (Sync)  | Passed                    |
|  nrv-edge-db-03     | ASYNC_STANDBY   | 15% / 34.8 GB | 1.4 TB Free    | 0.45 ms         | Passed                    |
+----------------------------------------------------------------------------------------------------------------------+
| [Verify TÜBİTAK 5651 Token]  [Force Room IPTV Wipe]  [Simulate WAN Fiber Cut (Island Mode)]  [Inspect 12-VLAN Matrix]|
+----------------------------------------------------------------------------------------------------------------------+
```
