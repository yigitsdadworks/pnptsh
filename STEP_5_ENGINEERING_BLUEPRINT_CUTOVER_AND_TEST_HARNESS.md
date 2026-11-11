# PANOPTES HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 5: Engineering Implementation Blueprint, Zero-Duplication Monorepo Stack, Edge HA Replication, Digital-Twin Test Harness & `ElektraWeb` Cutover Playbook

> **Architectural Scope of Step 5:**
> Translates the functional, mathematical, and data specifications of **Steps 1–4 (`192 Screens, 20 Departments, 7 Core Engines, PostgreSQL 16+ DDL, and External API Contracts`)** into an executable software engineering blueprint, a disk-efficient monorepo architecture, an automated verification suite, and the minute-by-minute **Alpha Shadow-Replay $\rightarrow$ Beta Cutover Runbook** for **Narven Thermal Resort**.

---

## 1. Zero-Duplication Monorepo Architecture & Runtime Stack

To keep development fast, deterministic, and strictly compliant with disk-efficiency rules (`hardlinked PNPM store + APFS-cloned Astral uv environments + centralized Playwright Chromium`), the entire Panoptes platform lives in a single **PNPM + Turborepo Monorepo**:

```text
panoptes-hotel/
├── pnpm-workspace.yaml                 # package-import-method = clone-or-copy (0 KB duplicate node_modules)
├── turbo.json                          # Incremental build & test pipeline
├── apps/
│   ├── web-enterprise/                 # Next.js App Router: 129 Workspaces + 63 Drawers (Desktop, Reception, Back-Office)
│   ├── pos-kds-terminal/               # Ultra-fast LAN Touch POS (FNB-01/03), Kitchen KDS (FNB-02) & Turnstile UI (GX-04)
│   ├── staff-mobile-pwa/               # Offline-capable PWA: HK Maid (OPS-02), Bell/Valet (OPS-03), CMMS (OPS-05), Guard (SEC-02), Muster (SEC-05)
│   ├── guest-owner-superapp/           # White-Label Guest & Devremulk Owner PWA/App (APP-01..08) + Direct IBE (WEB-01..03)
│   ├── edge-api-server/                # Local Facility Edge Server (Fastify + tRPC + WebSocket real-time bus + Outbox worker)
│   ├── edge-hardware-agent/            # Local LAN/USB Daemon: Kale Kilit SDK, MIFARE DESFire EV3, GMP-3 YN OKC, Passport OCR
│   └── pci-tokenization-vault/         # Isolated zero-middleman PCI-DSS container for OTA VCC & card tokenization (PMS-11)
├── packages/
│   ├── db-schema/                      # PostgreSQL 16+ Drizzle/Kysely schema, GiST migrations & append-only ledger triggers (Step 4A)
│   ├── core-engines/                   # The 7 Mathematical Engines (Lock-Off Max-Flow, 5D Spa, Completed-Month Pricing, Folio VKN, AvT, Policy Toggles)
│   ├── connector-logo-rest/            # 2-Way Logo REST API client (idempotent push + bank-wire/overhead/advance-ceiling pull)
│   ├── connector-ota-santsg/           # Native 2-Way Channel Manager (Booking, Expedia, Airbnb, Hotelbeds, SAN TSG, ETS, Jolly, Setur)
│   ├── connector-tr-statutory/         # EGM/Jandarma KBS XML, Special Integrator UBL-TR 1.2 (e-Fatura/e-Arsiv/e-Irsaliye/e-Adisyon), IYS Gateway
│   └── ui-hospitality-kit/             # Shared high-density UI primitives: Tape Chart Canvas, 5D Gantt, N-Window Folio Drag-Drop, Command Palette
└── tools/
    ├── elektra-cutover-cli/            # Astral uv Python/TS CLI for ElektraWeb import, Alpha Shadow-Replay & Parity Diff (EXEC-10)
    └── hil-hardware-simulators/        # Software emulators for Logo REST API, Kale Kilit Encoder, GMP-3 YN OKC, KBS & OTA webhooks
```

### 1.1 Strict Disk-Efficiency & Tooling Guardrails
1. **Frontend & Node Packages (`pnpm` Only):**
   * All workspace dependencies are installed via `pnpm install` (`using ~/.local/share/pnpm/store` with `clone-or-copy` hardlinks).
   * Shared UI components (`TapeChart`, `FolioWindowGrid`, `TouchPosKeypad`) live once in `packages/ui-hospitality-kit`.
2. **Browser Testing (`Centralized Playwright Chromium`):**
   * End-to-end tests bind strictly to `process.env.PLAYWRIGHT_BROWSERS_PATH` (`~/Library/Caches/ms-playwright`) and never download per-package browser binaries.
3. **Data Migration, Analytics & Max-Flow Solver Scripts (`Astral uv` Only):**
   * Any Python utility in `tools/elektra-cutover-cli` runs via `uv run` with `UV_LINK_MODE="clone"`.

---

## 2. Hybrid Cloud + Local Facility Edge HA Runtime Mechanics

```mermaid
flowchart TB
    subgraph OnSiteLAN["Resort Campus LAN (<2ms Local Network — Works 100% Without Internet)"]
        direction LR
        EdgePri["Edge Node A (Primary)\nFastify + PostgreSQL 16 Primary\nVirtual IP: 10.10.0.10"]
        EdgeSec["Edge Node B (Hot Standby)\nFastify + PostgreSQL 16 Sync Replica\nAuto-Failover <3s via Patroni"]
        HWAgent["edge-hardware-agent\n• Kale Kilit USB/TCP Encoder\n• MIFARE DESFire EV3\n• GMP-3 YN ÖKC / EFT-POS\n• Turnstiles & ANPR Gate"]
        EdgePri <-->|"Sync WAL Replication"| EdgeSec
        EdgePri <--> HWAgent
    end

    subgraph CloudPlane["Panoptes Cloud Plane (TR Region — KVKK Art. 9 Compliant)"]
        CloudAPI["Cloud CRS, Direct IBE (WEB-01)\n& Native Channel Manager (PMS-11)"]
        PCIVault["Self-Hosted Isolated\nPCI-DSS Vault (tok_vcc_...)"]
        CloudDB["Cloud PostgreSQL 16\nMulti-Property Replica & BI"]
        CloudAPI <--> PCIVault
        CloudAPI <--> CloudDB
    end

    subgraph ExternalSystems["External Statutory & Accounting Systems"]
        LogoAPI["Logo REST API\n(2-Way Push & Pull)"]
        GIB["Special Integrator UBL-TR\n& EGM/Jandarma KBS"]
        OTAs["Global & Domestic OTAs\n(Booking, Expedia, SAN TSG, ETS)"]
    end

    EdgePri <-->|"Logical Replication + Inventory Lease Protocol"| CloudAPI
    EdgePri <-->|"Transactional Outbox (EXEC-06A)"| LogoAPI
    EdgePri <-->|"Transactional Outbox (EXEC-06A)"| GIB
    CloudAPI <-->|"Monotonic inventory_seq_no ARI"| OTAs
```

### 2.1 WAN Partition Detection & Automatic Lease Failover
1. **`ONLINE_CONNECTED` Mode (Normal Operation):**
   * `EdgePri` and `CloudAPI` exchange heartbeats every `2,000 ms`.
   * Any room assignment (`PMS-01`), check-in (`PMS-03`), or online booking (`WEB-01 / PMS-11`) updates `unit_inventory_day_lock`, increments `inventory_seq_no`, and pushes delta ARI to connected OTAs within `< 1.5 seconds`.
2. **`WAN_PARTITIONED` Mode (`> 6 seconds` Without Heartbeat):**
   * **On the Local Facility Edge Server:** Front Desk (`PMS-01 / PMS-03`), POS (`FNB-01`), Kitchen (`FNB-02`), Spa (`SPA-01 / SPA-05`), Housekeeping (`OPS-01 / OPS-02`), and Gate (`SEC-03`) continue running at `< 2 ms` LAN speed with zero interruption. Walk-ins, stay extensions, and Day-Use-to-Overnight conversions draw strictly from the category's pre-allocated **`edge_offline_lease_pct` (`default 20% or >= 2 units`)**.
   * **On the Cloud CRS / Channel Manager:** `WEB-01` and `PMS-11` continue taking online bookings strictly up to the remaining **`Cloud Lease Quota`** (`80% minus safety buffer`), queuing inbound reservations for instant delivery to the Edge Server the second WAN connectivity returns.
   * **On Reconnection:** Both sides exchange their monotonic event logs; because the Edge Lease and Cloud Lease are disjoint subsets of physical/category capacity, **zero split-brain double-bookings can occur**.

---

## 3. Six-Milestone Engineering Build Order (`Critical-Path Dependency Plan`)

To deliver a complete, exceeding `ElektraWeb` replacement without circular dependencies, engineering implementation proceeds in **6 structured milestones**:

| Milestone | Core Modules & Engines Built | Key Screens Unlocked |
| :--- | :--- | :--- |
| **Milestone 1: Core Backbone, Multi-VKN, Golden Profile & 2-Way `Logo REST API` Bridge** | PostgreSQL 16+ schema (`Step 4A`), Multi-VKN registry, Two-Tier Policy Toggles (`Engine 7`), Crypto-Shredding Audit (`EXEC-05`), Golden Profile (`Engine 2`), and 2-Way `Logo REST API` connector (`idempotent push + bank-wire/overhead/advance pull`). | `EXEC-03..07`, `EXEC-11`, `EXEC-14`, `PMS-09`, `FIN-01`, `FIN-02`, `FIN-05`, `FIN-12`, `FIN-13`, `FIN-15` |
| **Milestone 2: Lock-Off `DAG`, `RMS`, CRS, TO *Fiyat Kontrol*, Front Office & `Kale Kilit`** | Lock-Off `DAG` Bipartite Max-Flow Solver (`Engine 1`), Completed-Month Child Pricing (`0..215m`, `Engine 4`), Double-Entry `N`-Window Folio (`1 Window = 1 Seller VKN`, `Engine 5`), `Kale Kilit` + MIFARE encoder agent, `KBS` outbox, and Zero-Downtime Night Audit. | `PMS-01-CFG`, `PMS-01..10-IA`, `PMS-12..17`, `SLS-01..02`, `GX-01`, `GX-10..13`, `OPS-03A/B` |
| **Milestone 3: Deeded *Devremülk*, `TKHK` 14-Day Lock, *Nama Yazılı Senet* & Dual HOA** | *Dönem Takvimi* generator, integer rational share math, `KMK Art. 59 >= 15d` & `TKHK Art. 50` 14-day cooling-off lock (`+ CAYMA_AFTER_UNLOCK`), `TKHK Art. 4(5)` *Nama Yazılı Senet* vault & `Art. 19` acceleration, Dual HOA *Aidat*, and Rental Pool Tri-Party *Aidat Mahsup*. | `TS-01..08B`, `TS-09`, `TS-10..14`, `APP-04` |
| **Milestone 4: Multi-Concept Touch POS, Course-Paced KDS, Butchery & `FEFO / Weighted-Avg` WMS** | Closed-Loop Recipe BOM & `AvT` Engine (`Engine 6`), Atomic Edge Wristband Wallet, `GMP-3 YN ÖKC` & `e-Adisyon`, Course-Paced KDS, Butchery relative market-value yield, `FEFO` physical picking + Moving Weighted Average valuation, Blind Receiving & 3-Way Match. | `FNB-01..14`, `WMS-01A..13` |
| **Milestone 5: 5D Thermal Spa, *Aile Banyoları* Refill Pool, Health Tourism Gate & Recreation** | 5D Multi-Resource & Geothermal Refill Capacity Solver (`Engine 3`), Gender-Transition Turnstile State Machine (`+ Fire Fail-Open Interlock`), 8-Point `KDVK 13/l` Health Tourism Gate (`Code 325`), Kids Club custody, `< 216m` minor waivers, and serialized rentals. | `SPA-01..13`, `GX-02..07`, `GX-09`, `GX-15..16` |
| **Milestone 6: Effort-Credit HK, `CMMS`, Gate ANPR, HR *Denkleştirme*, SuperApp & Direct OTA/IBE** | Route-stable Effort-Credit HK dispatch, Occupancy-preserving `CMMS <-> HK` interlock, Loop-specific Legionella logs, Main Gate ANPR, Emergency Muster, Tourism *Denkleştirme* & `SGK` gate, Guest SuperApp, Direct IBE, and Native 2-Way Channel Manager + PCI Vault. | `OPS-00..02`, `OPS-04..09`, `SEC-01..06`, `MED-01`, `HR-01..12`, `APP-01..08`, `CMS-01`, `KSK-01`, `WEB-01..03`, `MKT-01..04`, `PMS-11`, `FIN-12A`, `EXEC-01..02`, `EXEC-08..10` |

---

## 4. Digital-Twin Test Harness & Hardware-in-the-Loop (`HIL`) Simulators

Before deploying any build to Narven's staging environment, the automated test suite (`tools/hil-hardware-simulators`) verifies 100% of statutory and mathematical invariants locally:

1. **Mathematical Invariant Property Tests (`packages/core-engines/__tests__`):**
   * **Lock-Off Bipartite Max-Flow Test:** Generates 10,000 random overlapping combinations of assigned and unassigned `Parent Suite`, `Child A`, and `Child B` bookings across 30-day horizons and proves `Sellable(Parent)` never exceeds physical coupled pairs.
   * **Contiguous Completed-Month Clamping Test:** Tests every leap-year (`Feb 29`) and month-end (`Jan 31, Mar 31, May 31`) birthdate against `ARRIVAL_DATE`, `BOOKING_DATE`, and `EACH_STAY_NIGHT` contract rules across `0..215` months.
   * **Double-Entry Multi-VKN Trial Balance Test:** Simulates 5,000 concurrent folio splits, package allowance sweeps, pre-paid wristband top-ups/refunds, `KDVK 13/l` clinical exemptions, and pro-rata *Kur Farkı* settlements, asserting $\sum \text{Debits} = \sum \text{Credits}$ per VKN at every step.
   * **Statutory *Devremülk* Guard Test:** Attempts to trigger payment collection on Day 14 (`asserting hard block`), triggers a Day-14 postmarked notice arriving on Day 16 (`asserting CAYMA_AFTER_UNLOCK full reversal`), and attempts to accelerate *Senet* notes with only 1 overdue installment (`asserting TKHK Art. 19 hard block`).
2. **Hardware-in-the-Loop (`HIL`) Emulators (`tools/hil-hardware-simulators`):**
   * **`mock-logo-rest-server`:** Simulates `Logo Tiger / Netsis / Bordro` REST endpoints, testing HTTP 504 timeouts, `panoptes_ext_ref_uid` Query-Before-Retry deduplication, `e-Defter` closed-period rejections, and inbound `102` bank wire webhooks.
   * **`mock-kale-lock-and-turnstile`:** Emulates a USB/TCP `Kale Kilit` card encoder and an online thermal pool turnstile, verifying that an early-arrival `PMS-07` Queue Room card (`HELD_UNTIL_ROOM_READY`) automatically receives its `kale_sector_write_back` room activation when tapped at the turnstile after `OPS-02` marks the unit `VACANT + INSPECTED`.
   * **`mock-gmp3-yn-okc`:** Emulates a wired TCP/IP `YN ÖKC` fiscal terminal, testing split-tender settlement, `TIP_LIABILITY` separation, and `prior_okc_receipt_ref` deduction on final `e-Fatura`.

---

## 5. Alpha Shadow-Replay & Overnight Beta Cutover Runbook at Narven (`EXEC-10`)

Per founder directive, **`ElektraWeb` will not run side-by-side forever**: Panoptes is validated during **Alpha (`Shadow-Replay Parity Mode`)** and takes over 100% of live operations on **Beta Cutover Night**.

### Phase A: Alpha Shadow-Replay Verification (`T-30 Days to T-1 Day`)
1. **Master Crosswalk Freeze:** `EXEC-10` imports Narven's `ElektraWeb` room/villa topology (`mapping Lock-Off DAG pairs`), B2B Tour Operator contracts, *Devremülk* deed/period ledgers, and `Logo` GL/Cari codes.
2. **7-Day Parallel Shadow-Replay:** For 7 consecutive business days, daily `ElektraWeb` reservations, Tour Operator vouchers, POS checks, and Night Audit runs are replayed through Panoptes `EXEC-10`.
3. **Exit Gate to Beta (`Zero Unexplained Variance`):** Beta cutover is unlocked when the `EXEC-10` **Penny-by-Penny Parity Diff Report** shows `0.00 TRY` unexplained variance across Night Audit room/package postings, child-age pricing, and `Logo REST API` journal outputs.

### Phase B: Overnight Beta Cutover Execution Timeline (`Cutover Night: 23:30 -> 07:00`)

| Cutover Clock | Responsible Team | Exact Execution Step in `EXEC-10` |
| :--- | :--- | :--- |
| **`23:30` (`T-30m`)** | Front Office & F&B Cashiers | Close all F&B outlet shifts (`FNB-07`) and Front Office cashier shifts (`PMS-06-CLS`). Place `ElektraWeb` into final Night Audit preparation freeze. |
| **`00:00` (`T-00m`)** | Night Manager & IT | Run the **final `ElektraWeb` Night Audit** and export the closing Trial Balance (`Guest Ledger + City Ledger + Deposit Ledger`), In-House Guest List, and future OTB reservations. |
| **`00:15` (`T+15m`)** | `EXEC-10` Cutover CLI | Execute `pnpm --filter elektra-cutover-cli run cutover:ingest`. Imports all future OTB reservations and all currently checked-in **`IN-HOUSE` Stays** into Panoptes. |
| **`00:30` (`T+30m`)** | `EXEC-10` + Income Auditor | **Mid-Stay (`IN-HOUSE`) Folio & `KBS` Adoption:** Each in-house room's accumulated pre-cutover balance is posted as a verified `Brought-Forward Opening Balance Line` on Folio Window 1/2 (`preserving prior ÖKC / deposit references so checkout never double-taxes prior nights`), and active `KBS` arrival statuses are marked `TRANSMITTED_ACK` (`so departures on Day+1/+2 transmit valid KBS exit notices`). |
| **`00:50` (`T+50m`)** | CFO & Chief Accountant | **Cutover Trial Balance Proof:** Verify on `EXEC-10` that `ElektraWeb Closing Guest + City + Deposit Balance == Panoptes Opening Balance` to the exact kuruş (`0.00 TRY diff`). |
| **`01:15` (`T+75m`)** | Property IT & Security | Switch reception `Kale Kilit` encoders, MIFARE wristband readers, `GMP-3 YN ÖKC` terminals, and Main Gate ANPR (`SEC-03`) to the **Panoptes Local Facility Edge Server (`10.10.0.10`)**. Existing in-house `Kale` room cards continue opening doors without re-encoding; new replacements/check-ins encode via `PMS-04`. |
| **`02:00` (`T+120m`)** | Revenue & Distribution | Flip `WEB-01` (Direct IBE) and `PMS-11` (Native Channel Manager) live as the single master of availability, rates, and restrictions. Decommission `ElektraWeb` write access (`Archive Read-Only`). |
| **`07:00` (`T+7.5h`)** | GM, FOM & Income Auditor | Verify first live morning arrivals/departures (`PMS-03 / PMS-03-OUT`), Morning Flash (`EXEC-01A`), and 2-way `Logo REST API` sync health (`FIN-01`). |
