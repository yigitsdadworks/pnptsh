# Research 046: The 365-Day Synthetic Digital Twin Simulator (`Panoptesh-Sim`), Hardware-in-the-Loop (`HIL`) Emulator Suite & 14-Day ElektraWeb Parallel Shadow Cutover Playbook
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — Zero-Defect Verification & Go-Live Engineering)  

---

## 1. Executive Rationale: Why Unit Tests Are Insufficient for a 28-Domain Hospitality, Timeshare & Fiscal ERP

In a complex hybrid resort where a single guest action (e.g., an early departure on a Lock-Off `2+1` apartment paid partly via OTA VCC, partly via EUR cash, and partly via *Kapalı Sokaklar* wristband credits) simultaneously mutates CRS inventory, KNX HVAC, M-Bus sub-meters, Housekeeping maid credits, OTA commission ledgers, GİB *e-Arşiv / e-Fatura*, and the Three-Ledger Night Audit, isolated unit tests miss multi-day emergent drift.

To guarantee **100% mathematical, fiscal, and operational determinism** before going live at Narven Termal Kasaba, Panoptesh incorporates three verification engines:
1. **`Panoptesh-Sim` (365-Day Discrete-Event Digital Twin Simulator):** Replays a full year of peak/off-peak resort operations (`52 Friday/Sunday 450-unit mass turnovers`, `Ramadan/Bayram surges`, `Kartalkaya winter blizzards`, and `365 Night Audits`) in `< 45 minutes`, asserting **32 hard invariants** after every simulated business date.
2. **`Panoptesh-HIL` (Hardware-in-the-Loop Protocol Emulator):** Emulates every physical device on campus (MIFARE DESFire EV3 readers, Salto encoders, GİB GMP-3 fiscal cash registers, Desko NFC passport scanners, KNX/M-Bus meters, and Geothermal/Pool Modbus PLCs) including adversarial hardware faults.
3. **The 14-Day ElektraWeb Parallel Shadow Run & Thursday `03:00 AM` Atomic Cutover Engine.**

---

## 2. `Panoptesh-Sim`: The 365-Day Synthetic Digital Twin & 32-Invariant Property Checker

### 2.1 Synthetic Agent Population Simulating 1 Full Year of Narven Bolu
`Panoptesh-Sim` spawns 12 classes of stochastic & adversarial virtual actors across 365 simulated business days:
* **3,200 Deeded *Devremülk* Owner Families:** Making annual elections (`Occupy`, `Split-Week 3+4`, `ClubPoints`, `Rental Pool`, `RCI`), paying/defaulting on *Aidat* and *Nama Yazılı Senet* notes, and reading `kWh/m³` stay sub-meters.
* **45,000 Transient Hotel, OTA (`Booking/Expedia/Airbnb`) & Tour Operator (`ETS/Jolly`) Reservations:** Including companion staggered arrivals, undeclared child-age mismatches (`WF-03`), Saturday-Night stay-shortening modifications (`WF-04`), and Lock-Off `3+1 <-> 2+1 + 1+0` splits (`WF-01`).
* **18,000 Ashvin Medical SPA, FTR & *Aile Banyosu* Sessions:** Including `KDV 13/l` (`0% VAT`) foreign health-tourism patients, high-BP contraindication turnstile blocks, and 28-suite PLC drain/sanitize/fill cycles.
* **1,100,000 F&B POS, Open-Buffet, *Kasaba Market* & Leased-Shop (`Model A/B`) Wristband Taps:** Including `1/N` fractional check splits, allergen hard-stops, lost-band freezes, and nested recipe FEFO lot depletions.

### 2.2 The 12 Core Nightly Invariants Asserted After Every Simulated Business Date ($D_1 \dots D_{365}$)
If any invariant deviates by even **`0.01 TRY`** or **`1 unit`**, the simulation halts and dumps the exact seed and transaction trace:
1. **`INV-01` Three-Ledger Conservation:** $\Delta \text{Guest} + \Delta \text{Deposit} + \Delta \text{City} \equiv \sum \text{Debits} - \sum \text{Credits}$ (`0.00 TRY` tolerance).
2. **`INV-02` Lock-Off DAG Non-Overlap (`P2-A01 / P2-A02`):** Zero physical units double-assigned; zero parent units occupied while any child unit is occupied; `category_sold_count <= physical_capacity + overbook_cap`.
3. **`INV-03` Law 6502 *Cayma Hakkı* Zero-Payment Purity (`P2-F01`):** `SUM(payments + senet_issued) == 0.00 TRY` for all contracts where `business_date <= contract_date + 14`.
4. **`INV-04` KMK Art. 20 Late-Fee Principal Ceiling (`P2-F03`):** Accrued *Aidat* late penalty never exceeds `100.00%` of unpaid principal.
5. **`INV-05` KMK Art. 31 Proxy Cap (`5% / 40%`):** No single proxy representative holds `> 5%` (`1/20`) of total HOA shares.
6. **`INV-06` Dual-Ledger USALI <-> Turkish THP Parity:** `SUM(USALI Schedules 1..14 Net Profit) == SUM(THP 600..690 Net Profit)` to `0.00 TRY`.
7. **`INV-07` OTA VCC Window Isolation:** Zero minibar/spa/incidental charges or cash refunds ever posted to `Window 1 (OTA_VCC_CONFIDENTIAL)`.
8. **`INV-08` *TİTCK* & *KDV 13/l* Fiscal Purity (`P3-02 / P3-03`):** Zero companion charges on Pharma Sponsor folios; zero room/food charges inside `0% KDV` (`Code 351`) clinical folios.
9. **`INV-09` FEFO & Mass-Balance Inventory Conservation:** `Opening_Lot_Qty + GRN_In - POS_BOM_Out - Spoilage_Out == Closing_Lot_Qty` with zero negative lot balances.
10. **`INV-10` 4857 Labor Law Shift Compliance:** Zero committed shifts with `< 11.0h` inter-shift rest or expired mandatory safety/hygiene certificates.
11. **`INV-11` Append-Only Ledger Immutability (`Rule 3-bis`):** Zero `UPDATE` or `DELETE` mutations on committed financial postings; recursive daily SHA-256 Merkle root verified.
12. **`INV-12` KBS & 5651 Statutory Completeness:** 100% of checked-in occupants matched to KBS XML records; 100% of daily Wi-Fi logs sealed with RFC 3161 `.zd` timestamps.

---

## 3. Hardware-in-the-Loop (`Panoptesh-HIL`) Fault-Injection Matrix

| Emulated Hardware Subsystem | Protocol | Fault Scenarios Injected Automatically in CI/CD |
| :--- | :--- | :--- |
| **1. MIFARE DESFire EV3 Wristband & Readers** | ISO 14443A / AES-128 CMAC | Card torn away mid-write (`Tearing Anti-Corruption test`), simultaneous offline double-spend at 2 kiosks (`P3-08`), `<50ms` multicast lost-band freeze. |
| **2. GİB GMP-3 Fiscal POS (Ingenico / Beko)** | Wired TCP / Serial TLV | Fiscal paper roll out mid-receipt, bank 3DS timeout after card charged (`Idempotent Terminal Reconciliation`), split tender partial decline. |
| **3. Salto / Assa Abloy Electronic Door Locks** | SHIP / Visionline TCP | Online encoder offline fallback, Lock-Off connecting deadbolt unlatched alarm, lost wristband `key_ver + 1` re-keying. |
| **4. KNX / M-Bus Smart Room & Sub-Meters** | KNXnet/IP & EN 13757 | Balcony door left open at `-12°C` outdoor temp (`Freeze-Guard Override`), bathroom flood sensor trip (`<1.8s` valve shutoff), check-out M-Bus read timeout. |
| **5. Geothermal SCADA & Prominent Pool PLC** | Modbus TCP | Extraction wellhead pressure drop `<3.0 bar`, Free Chlorine drop `<0.5 ppm` (`Pool Turnstile Lockout`), *Aile Banyosu* drain sensor stuck. |

---

## 4. The 14-Day ElektraWeb Parallel Shadow Run & Thursday `03:00 AM` Atomic Cutover

1. **Why Wednesday/Thursday `03:00 AM` Is the Mandatory Cutover Window:**
   * At Narven Termal Kasaba, Friday (`Cuma`) and Sunday (`Pazar`) are 450-unit mass timeshare turnover days, and Saturday is peak 98% occupancy. **Wednesday night into Thursday `03:00 AM` (immediately after Night Audit)** has the lowest arrival/departure velocity of the week.
2. **14-Day Automated Shadow Reconciliation (`D-14` to `D-0`):**
   * Every night for 14 days prior to cutover, the **One-Way Shadow Sync Daemon** ingests ElektraWeb's daily transactions, runs Panoptesh Night Audit in parallel, and outputs the **Shadow Parity Diff Report** (`reconciling In-House Room Rack, Guest/Deposit/City Ledgers, Timeshare Aidat/Senet balances, and Warehouse Stock to 0.00 TRY variance`).
3. **60-Minute Atomic Cutover Checklist (`Thursday 02:30 AM – 03:30 AM`):**
   * `02:30 AM`: Complete final ElektraWeb Night Audit; lock ElektraWeb into `READ_ONLY_ARCHIVE` mode.
   * `02:45 AM`: Run final delta import + verify `0.00 TRY` Trial Balance parity + seal Genesis Merkle Root (`GENESIS_CUTOVER_SEAL`).
   * `03:00 AM`: Switch `panoptesh-hald` hardware daemon (Salto Locks, KBS Outbox, GMP-3 POS, Turnstiles, PBX, Channel Manager ARI) to Panoptesh Production Primary.
   * `03:15 AM`: Run live test check-in, wristband encode, `1.00 TRY` POS fiscal test receipt, and KBS ping $\rightarrow$ **Go-Live Complete**.


---

## 5. Complete 32-Invariant Mathematical & Statutory Verification Catalog (`INV-01` to `INV-32`)

In addition to `INV-01` through `INV-12` in Section 2.2, `Panoptesh-Sim` asserts invariants `INV-13` through `INV-32` after every simulated tick:

| Invariant ID | Bounded Context | Formal Mathematical / SQL Invariant Expression Asserted (`0 Tolerance`) |
| :--- | :--- | :--- |
| **`INV-13`** |CRS / OTA VCC | `SUM(vcc_charged_try) <= vcc_exact_authorized_balance` AND `COUNT(incidental_lines_on_window_1) == 0` |
| **`INV-14`** |Tour Op EB | `SUM(eb_advance_deductions_try ± fx_kur_farki_try) <= initial_eb_advance_try` (`GL 340 >= 0.00`) |
| **`INV-15`** |*Kapalı Sokaklar* | `Model A Pass-Through (GL 329.90)` has `0.00 TRY` Narven VAT (`KDV`) and `preauth_coverage >= 100%` |
| **`INV-16`** |Timeshare *Senet* | `COUNT(senet WHERE is_nama_yazili = FALSE) == 0` AND `protesto_recall_sent == TRUE` on direct IBAN wires (`P3-31`) |
| **`INV-17`** |Timeshare Estate | Deceased owner deeds (`TMK Art. 640`) have `0` unilateral transfers without `100%` heir unanimity (`P3-29`) |
| **`INV-18`** |Sub-Meters | Lock-Off shared utility meter billing never exceeds `KMK_Daily_Climate_Ceiling × Stayed_Days` (`P3-09`) |
| **`INV-19`** |Ashvin 4D Spa | Zero overlapping `Therapist`, `Cabin`, or `Equipment` allocations; `>= 15m` sanitization gap enforced |
| **`INV-20`** |*Aile Banyoları* | No suite transitions from `DRAINING_6M` to `FILLING_12M` without a valid intermediate `NFC_SANITIZE_TAP` |
| **`INV-21`** |Geothermal SCADA | `Wellhead_Pressure >= 3.0 bar` ($\text{CO}_2$ anti-flashing) AND `Reinjection_Mass_Ratio >= 99.5%` (*Law 5686*) |
| **`INV-22`** |Pool Chemistry | Turnstile state `== LOCKED` whenever `Free_Cl NOT BETWEEN min_ppm AND max_ppm` OR `pH NOT BETWEEN 6.5 AND 7.8` |
| **`INV-23`** |Kitchen `Cook-Chill` | Zero ZPL shelf-life labels printed unless Blast Chiller probe cooled `+65°C -> <=+10°C` in `<=120 mins` |
| **`INV-24`** |Butchery Yield | $\sum \text{AllocatedCutCost}_k \equiv \text{TotalCarcassCost}$ (`0.00 TRY` rounding loss) AND sub-cut weights within breed bands (`P3-50`) |
| **`INV-25`** |Bar BLE Control | Full-for-empty bottle issue (`bar_serialized_bottles`) requires matching empty bottle QR scan in crush bin |
| **`INV-26`** |Minor Waivers | Zero active Zipline, ATV, Equestrian, or Ski rentals for `< 216 months` (`<18y`) without verified parent signature (`P3-05`) |
| **`INV-27`** |Ski Room `ISO 11088`| Express Check-Out blocked (`ERR_UNRETURNED_SKI_EQUIPMENT_HOLD`) whenever `out_on_slope_count > 0` |
| **`INV-28`** |Payroll `İİK Art. 83`| Garnishment deduction strictly obeys `Alimony (100%) -> FIFO İcra (25% of post-alimony net) -> Voluntary` (`P3-53`) |
| **`INV-29`** |CAPEX *Hakediş* | Zero subcontractor *Hakediş* EFTs released where `sgk_borcu_yoktur_verified = FALSE` (`Law 5510 Art. 12`) |
| **`INV-30`** |Stamp Tax | Every commercial B2B, Lease, and *Taşeron* contract has a sequential entry in `fin_stamp_tax_register` (`P3-06`) |
| **`INV-31`** |*MoTAT* Waste | `Weighed_Waste_Cooking_Oil_200125 >= 0.65 * Issued_Fryer_Oil` AND `Medical_180103_Retention_Hours <= 48h` |
| **`INV-32`** |Bolu Winter Fleet | Zero off-campus highway dispatches between `Nov 15` and `Apr 15` with `tire_season_mounted = 'SUMMER'` (`T-39`) |

---

## 6. Production PostgreSQL 17 DDL for Nightly Invariant Verification Runner (`fn_run_nightly_32_invariants`)

```sql
CREATE TABLE gov_nightly_invariant_audit_runs (
    audit_run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_date DATE NOT NULL UNIQUE,
    total_invariants_checked INTEGER NOT NULL DEFAULT 32,
    passed_count INTEGER NOT NULL,
    failed_count INTEGER NOT NULL,
    three_ledger_variance_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    usali_thp_variance_try NUMERIC(14,2) NOT NULL DEFAULT 0.00,
    merkle_root_hash CHAR(64) NOT NULL,
    failure_details_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_zero_invariant_failures CHECK (failed_count = 0 AND three_ledger_variance_try = 0.00 AND usali_thp_variance_try = 0.00)
);
```


---

## 7. Hardware-in-the-Loop (`HIL`) Virtual Campus Emulator Architecture (18 Simulated Hardware Protocols)

To prevent unverified firmware updates or network edge cases from breaking physical resort operations at Narven Termal Kasaba, Panoptesh includes a containerized **Hardware-in-the-Loop (`HIL`) Virtual Campus Emulator (`sim_campus_hil_cluster`)** that emulates every physical hardware bus and Turkish government gateway with deterministic latency, packet loss, and fault-injection hooks:

| Emulator ID | Emulated Hardware / Statutory Gateway | Protocol / Transport | Determinism & Fault-Injection Capabilities (`Chaos T-01`..`T-40`) |
| :--- | :--- | :--- | :--- |
| **`HIL-01`** | **Mifare DESFire EV3 Turnstiles & Locks (450 Doors / 24 Turnstiles)** | TCP / WebSocket / RS-485 (`SALTO SHIP`) | Simulates 500 concurrent morning turnstile taps (`<100ms`), cloned UID replay attacks, low-battery door locks, and antipassback tailgating. |
| **`HIL-02`** | **Beko 300 TR / Ingenico ØKC EFT-POS Terminals (35 Terminals)** | GMP3 / TCP-IP Encrypted | Simulates split-tender (`Wristband + Credit Card + Cash`), timeout mid-authorization, duplicate ACK replay, and offline store-and-forward. |
| **`HIL-03`** | **KNX IP / BACnet Room Thermostats & Window Reed Switches (1,200 Rooms)** | KNXnet/IP UDP Multicast | Simulates balcony door open in `-12°C` Bolu frost (`+6°C` floor guard), condensation dew-point events, and stuck motorized heating valves. |
| **`HIL-04`** | **M-Bus Ultrasonic Heat (`kWh`), Hot Water & Cold Water Meters (2,400 Meters)** | EN 13757 M-Bus / Modbus TCP | Simulates monotonic counter rollover, frozen pipe burst (`> 25 L/min` at `03:00 AM`), and reverse-flow tampering alerts. |
| **`HIL-05`** | **Geothermal Wellhead (`BJ-1..BJ-4`) & Plate Heat Exchanger SCADA** | Modbus TCP / OPC-UA | Simulates wellhead pressure drop (`< 3.0 bar` $\text{CO}_2$ flashing), scaling $\Delta P > 0.8\text{ bar}$, and reinjection flow meter drift (`T-23`). |
| **`HIL-06`** | **14 Thermal & Chlorinated Pool ORP / Free-Cl / pH Analyzers** | Modbus RTU-over-TCP | Simulates fecal/vomitus shock dosing (`Free Cl = 20 ppm`), sensor probe fouling, and acid pump interlock cutoff. |
| **`HIL-07`** | **46 *Aile Banyoları* Motorized DN50 Fill, Drain & Sanitize Valves** | Modbus TCP PLC | Simulates `6m Drain -> Maid NFC Tap -> 12m Fill` state machine, stuck drain valve flood sensor, and emergency pull-cord alarm (`T-25`). |
| **`HIL-08`** | **Bolu Highway ANPR Cameras (4 Gates) & Weighbridge (`Kantar`)** | ONVIF / RTSP + RS-232 Serial | Simulates muddy snow-covered plates, blacklisted contractor plates, and supplier truck weight tare variances. |
| **`HIL-09`** | **Winter Ski Room `ISO 11088` Electronic Binding Testers (Wintersteiger)** | RS-232 / USB Virtual COM | Simulates `DIN Z-value` lookup table, torque release pass/fail packets, and age/weight/sole-length calibration mismatches (`T-13`). |
| **`HIL-10`** | **Bluetooth / RS-232 Butchery, Buffet Waste & *MoTAT* Scales** | BLE GATT / Serial ASCII | Simulates carcass hanging tare weights, sub-cut yield tagging, and hazardous waste barrel barcodes (`T-38`). |
| **`HIL-11`** | **Zebra ZPL Thermal Printers (Kitchen `Cook-Chill`, Ski Tags, Wristbands)** | Raw TCP Port 9100 ZPL-II | Parses emitted ZPL-II streams to assert shelf-life expiry dates, allergen icons, and barcode check-digits. |
| **`HIL-12`** | **Jandarma / Polis `KBS` (*Kimlik Bildirme Sistemi*) Gateway** | HTTPS SOAP / XML + OTP | Simulates 60-second check-in registration, `MERNİS` birth-date mismatches (`T-05`), and 6-hour KBS endpoint outages. |
| **`HIL-13`** | **GİB `e-Fatura` / `e-Arşiv` / `e-İrsaliye` / `e-SMM` / `e-Müstahsil` Integrator** | UBL-TR 1.2 SOAP / REST | Validates XSD schema, `KDV 13/l` Exemption Code `351`, *TİTCK* companion sanitization (`P3-03`), and `9/10` VAT withholding (`T-17`). |
| **`HIL-14`** | **SGK `MEDULA V3` & Ministry of Health `USS / E-Nabız` Gateway** | SOAP WS-Security / HL7 FHIR | Simulates `FTR Grup A/B/C` pre-authorizations, `SÜDGE` finger-vein biometric tokens (`T-11`), and `ICD-10` code rejections. |
| **`HIL-15`** | **Ministry of Transport `U-ETDS` Highway Manifest Gateway** | REST / SOAP JSON-XML | Simulates excursion/shuttle passenger manifest submission and blocks Main Gate barrier if `uetds_sefer_referans_no IS NULL`. |
| **`HIL-16`** | **`İYS` (*İleti Yönetim Sistemi*) & WhatsApp Business BSP Gateway** | REST Webhook + HMAC-SHA256 | Simulates real-time opt-out revocation during active telemarketing dialer batches (`T-15`). |
| **`HIL-17`** | **Central Bank (`TCMB`) FX Feed & 6 Turkish Bank Host-to-Host APIs** | ISO 20022 XML / MT940 / VPOS | Simulates 3D Secure callbacks, *Senet* bank protest recall interlock (`P3-31`), and multi-currency DCC spreads. |
| **`HIL-18`** | **WAN Fiber Cut & Split-Brain Network Partition Controller (`Toxiproxy`)** | Linux `tc netem` / `iptables` | Injects 48-hour Ankara/Istanbul cloud fiber cuts (`T-03`, `T-24`), `250ms` jitter, and packet reordering during peak Friday arrivals. |

---

## 8. 30-Day Parallel Shadow-Cutover & Automated Daily Parity Auditor (`ElektraWeb + Netsis + Riser -> Panoptesh`)

Before decommissioning legacy software at Narven Termal Kasaba, Panoptesh executes a **30-Day Live Parallel Shadow Run** governed by 5 strict Go/No-Go gates:

```
+----------------------------------------------------------------------------------------------------------------------+
| PANOPTESH SHADOW-CUTOVER PARITY DASHBOARD (30-DAY PARALLEL RUN: ELEKTRAWEB + NETSIS + RISER <-> PANOPTESH)             |
| Parallel Day: Day 28 of 30 (Target Cutover: Tuesday 03:00 AM Low-Occupancy Window) | Overall Parity: 100.000% [PASS] |
+----------------------------------------------------------------------------------------------------------------------+
| Parity Dimension                        | Legacy Source (Elektra/Netsis/Riser) | Panoptesh Shadow Engine | Delta      |
| ----------------------------------------+--------------------------------------+------------------------+------------|
| 1. In-House Occupied Units & Pax Count  | 842 Units / 2,614 Guests             | 842 Units / 2,614 Pax  | 0          |
| 2. Guest Ledger Closing Balance (TRY)   | 14,892,410.50 TRY                    | 14,892,410.50 TRY      | 0.00 TRY   |
| 3. City Ledger / B2B AR Balance (TRY)   | 38,410,200.00 TRY                    | 38,410,200.00 TRY      | 0.00 TRY   |
| 4. Deposit / Deferred Revenue (380/480) | 62,105,880.25 TRY                    | 62,105,880.25 TRY      | 0.00 TRY   |
| 5. Deeded Timeshare Deeds & Tapu Shares | 72,418 Active Deeds (0 Over-Issued)  | 72,418 Active Deeds    | 0          |
| 6. KMK HOA Aidat Principal & Interest   | 19,204,115.80 TRY                    | 19,204,115.80 TRY      | 0.00 TRY   |
| 7. WMS Stock Valuation (68 Depots)      | 24,512,900.40 TRY                    | 24,512,900.40 TRY      | 0.00 TRY   |
| 8. Nightly 32 Invariants (INV-01..32)   | N/A (14 Historical Bugs Isolated!)   | 32 / 32 PASSED         | 0 Failures |
+----------------------------------------------------------------------------------------------------------------------+
| [Run Instant Parity Diff]  [Inspect 14 Legacy Quarantine Adjustments]  [Download Statutory Cutover Sign-Off PDF]     |
+----------------------------------------------------------------------------------------------------------------------+
```

1. **Automated Legacy-Bug Quarantine (`legacy_reconciliation_adjustments`):** Whenever the Shadow Parity Auditor detects that legacy ElektraWeb or Netsis produced a mathematically invalid state (e.g., an unlinked deposit or a `1 Kuruş` VAT rounding drift), Panoptesh logs the exact diff into `legacy_reconciliation_adjustments` for CFO review so Panoptesh's strict `0.00 TRY` invariant is never compromised while still reconciling `100%` to the legacy trial balance.
2. **Zero-Downtime Tuesday `03:00 AM` Cutover Choreography (`15 Minutes Total`):**
   * `02:45 AM`: Final Night Audit completes on legacy systems; final CDC snapshot ingested and verified (`Delta == 0.00 TRY`).
   * `02:50 AM`: DNS / VLAN switchover points all 35 Beko ØKC terminals, 450 SALTO locks, 24 turnstiles, and 18 KDS screens from theHIL shadow collector to the live Panoptesh On-Premise Edge Cluster.
   * `03:00 AM`: Front desk, security gate, and 24/7 F&B outlets confirm live wristband tap and fiscal receipt printing; legacy systems are flipped to **Read-Only Archival Mode (`10-Year VUK Retention`)**.
