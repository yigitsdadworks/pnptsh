# Research 046: The 365-Day Synthetic Digital Twin Simulator (`Panoptes-Sim`), Hardware-in-the-Loop (`HIL`) Emulator Suite & 14-Day ElektraWeb Parallel Shadow Cutover Playbook
**Target Deployment**: Narven Termal Kasaba (Bolu, Turkey — Zero-Defect Verification & Go-Live Engineering)  

---

## 1. Executive Rationale: Why Unit Tests Are Insufficient for a 28-Domain Hospitality, Timeshare & Fiscal ERP

In a complex hybrid resort where a single guest action (e.g., an early departure on a Lock-Off `2+1` apartment paid partly via OTA VCC, partly via EUR cash, and partly via *Kapalı Sokaklar* wristband credits) simultaneously mutates CRS inventory, KNX HVAC, M-Bus sub-meters, Housekeeping maid credits, OTA commission ledgers, GİB *e-Arşiv / e-Fatura*, and the Three-Ledger Night Audit, isolated unit tests miss multi-day emergent drift.

To guarantee **100% mathematical, fiscal, and operational determinism** before going live at Narven Termal Kasaba, Panoptes incorporates three verification engines:
1. **`Panoptes-Sim` (365-Day Discrete-Event Digital Twin Simulator):** Replays a full year of peak/off-peak resort operations (`52 Friday/Sunday 450-unit mass turnovers`, `Ramadan/Bayram surges`, `Kartalkaya winter blizzards`, and `365 Night Audits`) in `< 45 minutes`, asserting **32 hard invariants** after every simulated business date.
2. **`Panoptes-HIL` (Hardware-in-the-Loop Protocol Emulator):** Emulates every physical device on campus (MIFARE DESFire EV3 readers, Salto encoders, GİB GMP-3 fiscal cash registers, Desko NFC passport scanners, KNX/M-Bus meters, and Geothermal/Pool Modbus PLCs) including adversarial hardware faults.
3. **The 14-Day ElektraWeb Parallel Shadow Run & Thursday `03:00 AM` Atomic Cutover Engine.**

---

## 2. `Panoptes-Sim`: The 365-Day Synthetic Digital Twin & 32-Invariant Property Checker

### 2.1 Synthetic Agent Population Simulating 1 Full Year of Narven Bolu
`Panoptes-Sim` spawns 12 classes of stochastic & adversarial virtual actors across 365 simulated business days:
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

## 3. Hardware-in-the-Loop (`Panoptes-HIL`) Fault-Injection Matrix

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
   * Every night for 14 days prior to cutover, the **One-Way Shadow Sync Daemon** ingests ElektraWeb's daily transactions, runs Panoptes Night Audit in parallel, and outputs the **Shadow Parity Diff Report** (`reconciling In-House Room Rack, Guest/Deposit/City Ledgers, Timeshare Aidat/Senet balances, and Warehouse Stock to 0.00 TRY variance`).
3. **60-Minute Atomic Cutover Checklist (`Thursday 02:30 AM – 03:30 AM`):**
   * `02:30 AM`: Complete final ElektraWeb Night Audit; lock ElektraWeb into `READ_ONLY_ARCHIVE` mode.
   * `02:45 AM`: Run final delta import + verify `0.00 TRY` Trial Balance parity + seal Genesis Merkle Root (`GENESIS_CUTOVER_SEAL`).
   * `03:00 AM`: Switch `panoptes-hald` hardware daemon (Salto Locks, KBS Outbox, GMP-3 POS, Turnstiles, PBX, Channel Manager ARI) to Panoptes Production Primary.
   * `03:15 AM`: Run live test check-in, wristband encode, `1.00 TRY` POS fiscal test receipt, and KBS ping $\rightarrow$ **Go-Live Complete**.
