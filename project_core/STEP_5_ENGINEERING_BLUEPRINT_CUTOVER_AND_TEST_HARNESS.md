# PANOPTESH HOSPITALITY & RESORT ENTERPRISE PLATFORM
## Step 5: Engineering Implementation Blueprint, Zero-Duplication Monorepo Stack, Edge HA Replication, Digital-Twin Test Harness & `ElektraWeb` Cutover Playbook

> **Architectural Scope of Step 5:**
> Translates the functional, mathematical, and data specifications of **Steps 1–4 (`192 Screens, 20 Departments, 7 Core Engines, PostgreSQL 16+ DDL, and External API Contracts`)** into an executable software engineering blueprint, a disk-efficient monorepo architecture, an automated verification suite, and the minute-by-minute **Alpha Shadow-Replay $\rightarrow$ Beta Cutover Runbook** for **Narven Thermal Resort**.

---

## 1. Zero-Duplication Monorepo Architecture & Proven `Panoptesh` Runtime Stack

To keep development fast, deterministic, and strictly compliant with disk-efficiency rules (`hardlinked PNPM store + APFS-cloned Astral uv environments + centralized Playwright Chromium`), the entire Panoptesh Hospitality platform adopts the proven, battle-tested **`Panoptesh` (`app-alpha`) PNPM + Turborepo Monorepo Stack**:

```text
panoptesh-hotel/
├── pnpm-workspace.yaml                 # pnpm@9.15.4 (package-import-method = clone-or-copy, 0 KB duplicate node_modules)
├── turbo.json                          # turbo@^2.4.2 incremental build, typecheck, lint & test pipeline
├── scripts/
│   ├── with-test-db.mjs                # Ephemeral test database runner (strictly asserts current_database() == panoptesh_test)
│   └── rebuild-test-db.mjs             # Rebuilds schema + executes packages/db/src/apply-constraints.ts
├── apps/
│   ├── web-enterprise/                 # Next.js 15.1.7 (App Router) + React 19: 129 Workspaces + 63 Drawers (Desktop, Reception, Back-Office)
│   ├── pos-kds-terminal/               # Ultra-fast LAN Touch POS (FNB-01/03), Kitchen KDS (FNB-02) & Turnstile UI (GX-04)
│   ├── staff-mobile-pwa/               # Offline-capable PWA: HK Maid (OPS-02), Bell/Valet (OPS-03), CMMS (OPS-05), Guard (SEC-02), Muster (SEC-05)
│   ├── guest-owner-superapp/           # White-Label Guest & Devremulk Owner PWA/App (APP-01..08) + Direct IBE (WEB-01..03)
│   ├── edge-api-server/                # Local Facility Edge Server (tRPC v11 + Inngest durable sagas + WebSocket bus + Outbox worker)
│   ├── edge-lan-hardware-service/      # Dual-Node Active/Active LAN Daemon (10.10.0.10): TCP/IP GMP-3 YN OKC, Turnstiles, ESC/POS, ANPR
│   ├── station-usb-bridge/             # Per-Workstation Localhost Bridge (VLAN 20 Reception/Spa PCs): USB Kale Kilit, USB MIFARE, USB-HID OCR
│   └── pci-tokenization-vault/         # Isolated zero-middleman PCI-DSS container for OTA VCC & card tokenization (PMS-11)
├── packages/
│   ├── contracts/                      # @panoptesh/contracts: zod@^3.24.2 input/output schemas & canonical 192-Screen SCREEN_CATALOGUE
│   ├── db/                             # @panoptesh/db: PostgreSQL 16+ schema (153 tables: 79 in Part 1 [Section 1 = 24 tables] + 74 in Part 2), replicaPrisma (ai_copilot_ro), primaryPrisma (ai_stage_writer) & src/apply-constraints.ts
│   ├── kernel/                         # @panoptesh/kernel: decimal.js@^10.5.0 Money/Quantity wrappers, actionRegistry, can() RBAC/ABAC & KVKK PII registry
│   ├── domain/                         # @panoptesh/domain: 7 Core Engines + Step 7 Dual-Plane Intelligence (PanopteshPlaneService, MetricRegistry, ThreeMargins)
│   ├── ui/                             # @panoptesh/ui: React 19 + Radix UI + TanStack Table/Virtual + ECharts 6 + cmdk + Hospitality Kit
│   ├── connector-logo-rest/            # 2-Way Logo REST API client (idempotent AUXIL_CODE/DOC_NUMBER push + bank-wire/overhead/advance pull)
│   ├── connector-ota-santsg/           # Native 2-Way Channel Manager (Booking, Expedia, Airbnb, Hotelbeds, SAN TSG, ETS, Jolly, Setur)
│   └── connector-tr-statutory/         # EGM/Jandarma KBS (dual endpoint), Special Integrator UBL-TR 1.2 (e-Fatura/e-Arsiv/e-Irsaliye/e-Adisyon), IYS
├── tests/
│   ├── arch/arch.test.ts               # Static TypeScript AST gate (enforces Decimal-only math, zero Float, module boundaries & screen/PII registries)
│   ├── ai_layer1_territory.test.ts     # Verifies AI Layer 1 scope, byte-identical refusal & honest MODEL_UNAVAILABLE behavior (Step 7)
│   ├── wave_8_intelligence_planes.test.ts # Verifies MetricRegistry versioning, ThreeMargins, STRUCTURAL_ALLOWLIST & pre-send review (Step 7)
│   └── db_enforcement.test.ts          # Verifies app_user & ai_copilot_ro privilege separation, _append_only ledger triggers & GiST constraints
└── tools/
    ├── elektra-cutover-cli/            # Astral uv Python/TS CLI for ElektraWeb import, Alpha Shadow-Replay & Parity Diff (EXEC-10)
    └── hil-hardware-simulators/        # Software emulators for Logo REST API, Kale Kilit Encoder, GMP-3 YN OKC, KBS & OTA webhooks
```

### 1.1 Standardized `Panoptesh` Technology Stack & Pinned Versions
To maximize reliability and code reuse across the Panoptesh ecosystem, `panoptesh-hotel` standardizes on the exact production-proven library set from `__PROTECTED_DESKTOP_PANOPTESH_MFG__/app-alpha`:

| Layer | Package / Tool | Version | Architectural Role in `panoptesh-hotel` |
| :--- | :--- | :--- | :--- |
| **Package & Build** | `pnpm` + `turbo` + `typescript` | `9.15.4` / `^2.4.2` / `^5.7.3` | Zero-duplication `clone-or-copy` hardlinked package store, incremental workspace build graph, and strict TypeScript compilation. |
| **Web & UI Runtime** | `next` + `react` + `tailwindcss` | `15.1.7` / `19.0.0` / `^4.0.6` | App Router UI (`129 Workspaces + 63 Drawers`), React 19 concurrent transitions, and Tailwind v4 zero-runtime styling. |
| **High-Density UI Kit (`@panoptesh/ui`)** | `@radix-ui/*` + `@tanstack/react-table` + `@tanstack/react-virtual` + `echarts` + `cmdk` | `^8.21.2` / `^3.13.2` / `^6.1.0` / `^1.1.1` | 60fps virtualized rendering for the 500+ unit `PMS-01` Tape Chart, `PMS-12` 365-day rate grid, `SPA-01` 5D Gantt, `N`-Window Folio Studio, and `Cmd/Ctrl+K` instant jumper. |
| **API & Client State** | `@trpc/server` + `@trpc/react-query` + `@tanstack/react-query` + `zustand` + `react-hook-form` | `^11.0.0` / `^5.66.0` / `^5.0.3` / `^7.54.2` | End-to-end type-safe RPC mutations/queries, optimistic local LAN updates (`< 2 ms`), terminal state persistence, and schema-validated forms (`@hookform/resolvers`). |
| **Kernel & Fixed-Point Math (`@panoptesh/kernel`)** | `decimal.js` + `zod` | `^10.5.0` / `^3.24.2` | Fixed-point `Money` (`NUMERIC(18,4)`) & `Quantity` (`NUMERIC(18,6)`) wrappers (`Round-Half-Even`), `actionRegistry`, `can(actor, action)` ABAC/Maker-Checker evaluator, and `registeredPiiFields` (`KVKK` crypto-shredding registry). |
| **Database & Constraint Engine (`@panoptesh/db`)** | `PostgreSQL 16+` + `prisma` + `pg` + `src/apply-constraints.ts` | `^6.5.0` / `^8.13.3` | Schema migrations + automated post-migration execution of `apply-constraints.ts` (defining immutable RFC 9562 `pg_uuidv7()` helper function, creating isolated roles `ai_view_definer` [`NOLOGIN NOBYPASSRLS`], `ai_copilot_ro` [replica `SELECT` on `ai_ro_*` views], `ai_stage_writer` [primary `stage_ai_action_proposal()` execution], and `metric_eval_ro` [2s timeout], `btree_gist`, `pg_trgm`, `unaccent`, `vector`, `pgcrypto`, non-superuser `app_user` privilege lockdowns, `<table_name>_append_only` triggers, `EXCLUDE USING gist` range locks, and enabling `FORCE ROW LEVEL SECURITY` with `NULLIF(current_setting('app.current_tenant_id', true), '')::uuid`). |
| **Auth & Localization** | `better-auth` + `next-intl` | `^1.1.18` / `^3.26.3` | Multi-tenant session management, `< 200 ms` `F12 / Alt+S` mTLS terminal badge/PIN switching, and `TR / EN / DE / RU` localization. |
| **Durable Sagas & Docs** | `inngest` + `pdfmake` + `exceljs` | `^3.30.0` / `0.3.11` / `4.4.0` | Durable multi-step sagas (`GMP-3`, `GİB+Logo`, `Kale Kilit`, `CAYMA_AFTER_UNLOCK`, 15-min Downtime Pack generator), statutory PDF contracts (`TS-03`, `Gider Pusulası`), and `.xlsx` financial exports (`EXEC-08`). |
| **Verification & E2E** | `vitest` + `@playwright/test` + `Astral uv` | `^2.1.8` / `^1.63.0` | Unit/property tests, AST & DB gate suite (`pnpm gate`), centralized Chromium E2E tests (`$PLAYWRIGHT_BROWSERS_PATH`), and APFS-cloned Python cutover CLI (`UV_LINK_MODE="clone"`). |

### 1.2 Strict Disk-Efficiency & Automated Architecture Gate (`pnpm gate`)
1. **Frontend & Node Packages (`pnpm` Only):**
   * All workspace dependencies are installed via `pnpm install` (`using ~/.local/share/pnpm/store` with `clone-or-copy` hardlinks).
   * Shared UI components (`TapeChart`, `FolioWindowGrid`, `TouchPosKeypad`) live once in `packages/ui`.
2. **Browser Testing (`Centralized Playwright Chromium`):**
   * End-to-end tests bind strictly to `process.env.PLAYWRIGHT_BROWSERS_PATH` (`~/Library/Caches/ms-playwright`) and never download per-package browser binaries.
3. **Data Migration, Analytics & Max-Flow Solver Scripts (`Astral uv` Only):**
   * Any Python utility in `tools/elektra-cutover-cli` runs via `uv run` with `UV_LINK_MODE="clone"`.
4. **Mandatory Pre-Commit & CI Gate (`pnpm gate`):**
   * Runs `scripts/with-test-db.mjs` (`verifying current_database() == panoptesh_test` and running `packages/db/src/apply-constraints.ts`), followed by `tests/arch/arch.test.ts` (**Arch Rule 1:** `@panoptesh/kernel` never imports `@panoptesh/domain`; **Arch Rule 2:** domain modules import peers only via index entrypoints; **Arch Rule 4:** zero `Float` fields in schema; **Arch Rule 5 & 6:** bans `Number(x.amount)`, `parseFloat(x.value)`, `+x.price`, and raw `+ - * /` on `Money`/`Quantity`; 100% `SCREEN_CATALOGUE` & `registeredPiiFields` registration) and `tests/db_enforcement.test.ts` (proving `app_user` cannot `UPDATE/DELETE` immutable ledger rows or bypass `GiST` exclusion constraints).

---

## 2. Hybrid Cloud + Local Facility Edge HA Runtime Mechanics

```mermaid
flowchart TB
    subgraph OnSiteLAN["Resort Campus LAN (<2ms Local Network — Works 100% Without Internet)"]
        direction LR
        EdgePri["Edge Node A (Primary)\ntRPC + PostgreSQL 16 Primary\nVirtual IP: 10.10.0.10 (VLAN 10)"]
        EdgeSec["Edge Node B (Hot Standby)\ntRPC + PostgreSQL 16 Sync Replica\nAuto-Failover <3s via Patroni"]
        LANHW["edge-lan-hardware-service (Active/Active on 10.10.0.10)\n• TCP/IP GMP-3 YN ÖKC / EFT-POS\n• Online Pool/Spa Turnstiles (GX-04)\n• Network ESC/POS Printers & Gate ANPR"]
        USBBridge["station-usb-bridge (Per-PC Localhost on VLAN 20)\n• USB Kale Kilit Card Encoder\n• USB MIFARE DESFire EV3 Reader\n• USB-HID Passport / TCKK OCR Scanner"]
        EdgePri <-->|"Sync WAL Replication"| EdgeSec
        EdgePri <--> LANHW
        EdgeSec <--> LANHW
        EdgePri <-->|"mTLS WebSocket / Localhost WSS"| USBBridge
    end

    subgraph CloudPlane["Panoptesh Cloud Plane (TR Region — KVKK Art. 9 Compliant)"]
        CloudAPI["Cloud CRS, Direct IBE (WEB-01)\n& Native Channel Manager (PMS-11)"]
        PCIVault["Self-Hosted Isolated\nPCI-DSS Vault (tok_vcc_...)"]
        CloudDB["Cloud PostgreSQL 16\nMulti-Property Replica & BI"]
        CloudAPI <--> PCIVault
        CloudAPI <--> CloudDB
    end

    subgraph ExternalSystems["External Statutory & Accounting Systems"]
        LogoAPI["Logo REST API\n(2-Way Push & Pull)"]
        GIB["Special Integrator UBL-TR\n& Dual KBS (EGM Polis / Jandarma Web+4G)"]
        OTAs["Global & Domestic OTAs\n(Booking, Expedia, SAN TSG, ETS)"]
    end

    EdgePri <-->|"Logical Replication + Root-Tree Lease Protocol"| CloudAPI
    EdgePri <-->|"Transactional Outbox (EXEC-06A)"| LogoAPI
    EdgePri <-->|"Transactional Outbox (EXEC-06A)"| GIB
    CloudAPI <-->|"Monotonic inventory_seq_no ARI"| OTAs
```

### 2.1 Hardware Agent Split (`VLAN 10` Network Daemons vs. `VLAN 20` Workstation USB Bridges)
* **`edge-lan-hardware-service` (`VLAN 10` Server Room — Dual-Node Active/Active behind VIP `10.10.0.10`):**
  * Runs identically on both **Edge Node A** and **Edge Node B**. Connects over the campus LAN to networked TCP/IP peripherals (`wired GMP-3 YN ÖKC fiscal terminals, online thermal/pool turnstile controllers, network ESC/POS kitchen printers, and Main Gate ANPR cameras`). If Node A fails over to Node B (`< 3s`), Node B immediately continues driving all LAN hardware without re-pairing.
* **`station-usb-bridge` (`VLAN 20` Reception & Spa Desks — Per-Workstation Localhost Service):**
  * Because physical USB peripherals (`Kale Kilit` desktop card encoders, USB `MIFARE DESFire EV3` wristband readers, and USB-HID Passport/`TCKK` optical scanners) are plugged directly into Front Desk and Spa PCs in the lobby (`not into the server room`), each workstation runs a lightweight signed `station-usb-bridge` daemon listening on `wss://127.0.0.1:9443` (or WebHID/WebSerial). The browser UI on that desk (`PMS-03 / PMS-04 / SPA-07`) communicates directly with its local USB encoder while committing cryptographic audit tokens to `10.10.0.10`.

### 2.2 WAN Partition Detection & Connected Lock-Off `DAG` Root-Tree Lease Failover
1. **`ONLINE_CONNECTED` Mode (Normal Operation):**
   * `EdgePri` and `CloudAPI` exchange heartbeats every `2,000 ms`.
   * Any room assignment (`PMS-01`), check-in (`PMS-03`), Spa booking (`SPA-01`), or online booking (`WEB-01 / PMS-11`) updates `unit_inventory_day_lock`, increments `inventory_seq_no`, and pushes delta ARI to connected OTAs within `< 1.5 seconds`.
2. **`WAN_PARTITIONED` Mode (`> 6 seconds` Without Heartbeat):**
   * **Connected Lock-Off `DAG` Root-Tree Partitioning (`Zero Split-Brain Lock-Off Collisions`):** Pre-allocated offline leases (`edge_offline_lease_pct`, default `20% or >= 2 root trees per category`) are assigned at the **connected Lock-Off `DAG` root-tree level** (`physical_unit.wan_partition_lease_owner ∈ {'EDGE', 'CLOUD'}`). A coupled `Parent Suite + Child A + Child B` tree is leased as an indivisible whole exclusively to `EDGE` or exclusively to `CLOUD` — never split across planes.
   * **On the Local Facility Edge Server:** Front Desk (`PMS-01 / PMS-03`), POS (`FNB-01`), Kitchen (`FNB-02`), 5D Spa (`SPA-01 / SPA-05` — **100% Edge-Authoritative Class 1**), Housekeeping (`OPS-01 / OPS-02`), and Gate (`SEC-03`) continue running at `< 2 ms` LAN speed with zero interruption. Walk-ins, stay extensions, and Day-Use-to-Overnight conversions draw strictly from `wan_partition_lease_owner = 'EDGE'` units.
   * **On the Cloud CRS / Channel Manager:** `WEB-01` and `PMS-11` continue taking online bookings strictly up to the `wan_partition_lease_owner = 'CLOUD'` quota (`80% minus safety buffer`), while `APP-05 / WEB-01` Spa requests enter `PENDING_EDGE_CONFIRMATION` queue until WAN heals.
   * **On Reconnection:** Both sides exchange their monotonic event logs; because the Edge Lease and Cloud Lease operate on disjoint physical root-trees, **zero split-brain double-bookings or Parent/Child Lock-Off collisions can occur**.

---

## 3. Six-Milestone Engineering Build Order (`Critical-Path Dependency Plan`)

To deliver a complete, exceeding `ElektraWeb` replacement without circular dependencies — and so Alpha Shadow-Replay (`EXEC-10`) can begin ingesting real Narven master data from Milestone 1 — engineering implementation proceeds in **6 structured milestones**:

| Milestone | Core Modules & Engines Built | Key Screens Unlocked |
| :--- | :--- | :--- |
| **Milestone 1: Core Backbone, Multi-VKN, Golden Profile, Staff `SGK` Gate & 2-Way `Logo REST API` Bridge** | PostgreSQL 16+ schema & `@panoptesh/db` `apply-constraints.ts` (`Step 4A`), Multi-VKN registry, Two-Tier Policy Toggles (`Engine 7`), Crypto-Shredding Audit (`EXEC-05`), Golden Profile (`Engine 2`), foundational `hr_employee_operational_card` (`SGK İşe Giriş` pre-shift gate for all operational tables), Phase-1 `elektra-cutover-cli` Master Crosswalk Importer, and Bidirectional `Logo REST API` Bridge (`Engine 6`: idempotent `AUXIL_CODE/DOC_NUMBER` push + bank-wire/overhead/advance pull). | `EXEC-03..07`, `EXEC-10` *(Phase-1 Master Import)*, `EXEC-11`, `EXEC-14`, `PMS-09`, `FIN-01`, `FIN-02`, `FIN-15`, `HR-01` |
| **Milestone 2: Lock-Off `DAG`, `RMS`, CRS, TO *Fiyat Kontrol*, Front Office, AR/*Kur Farkı* & `Kale Kilit`** | Lock-Off `DAG` Bipartite Max-Flow Solver (`Engine 3`), Completed-Month Child Pricing (`0..215m`, `Engine 4`), Double-Entry `N`-Window Folio (`1 Window = 1 Seller VKN`, `Engine 1`), `station-usb-bridge` (`Kale Kilit` + MIFARE encoder + OCR), Dual `KBS` (`EGM / Jandarma`) outbox, Zero-Downtime Night Audit, B2B City Ledger AR, Gross-Bucket *Kur Farkı* (`FIN-05`), and OTA/Agency Statement Recon (`FIN-12`). | `PMS-01-CFG`, `PMS-01..10-IA`, `PMS-12..17`, `SLS-01..02`, `FIN-03..12`, `GX-01`, `GX-10..13`, `OPS-03A/B` |
| **Milestone 3: Deeded *Devremülk*, `TKHK` 14-Day Lock, *Nama Yazılı Senet* & Dual HOA** | *Dönem Takvimi* generator, dual integer rational share math (`period_co_owner` vs. `tapu_unit_share`), Notary/*WebTapu* pack (`KMK Art. 59 >= 15d`), `TKHK Art. 50` 14-day cooling-off lock (`+ CAYMA_AFTER_UNLOCK`), `TKHK Art. 4(5)` *Nama Yazılı Senet* vault & `Art. 19` acceleration, Dual HOA *Aidat*, Assembly Voting (`TS-06`), and Rental Pool Tri-Party *Aidat Mahsup* (`GMSİ vs. Ticari Kazanç`). | `TS-01..08B`, `TS-09`, `TS-10..14`, `APP-04` |
| **Milestone 4: Multi-Concept Touch POS, Course-Paced KDS, Butchery & `FEFO / Weighted-Avg` WMS** | Closed-Loop Recipe BOM & `AvT` Engine, Per-PLU `KDV` (`1%/10%/20%`) & `TAPDK` Guard, Atomic Edge Wristband Wallet (`+ 250 TRY Offline Escrow`), `GMP-3 YN ÖKC` & `e-Adisyon`, Course-Paced KDS (`pos_kds_ticket_state`), Butchery market-value yield, `FEFO` physical picking + Moving Weighted Average valuation, and Blind Receiving & 3-Way Match (`FIN-13`). | `FNB-01..14`, `WMS-01A..13`, `FIN-13`, `FIN-14` |
| **Milestone 5: 5D Thermal Spa, *Aile Banyoları* Refill Pool, Health Tourism Gate & Recreation** | 5D Multi-Resource & Geothermal Refill Capacity Solver (`Engine 5` with PostgreSQL `GiST` locks), Gender-Transition Turnstile State Machine (`+ Fire Fail-Open Interlock`), Local Membership (`SPA-12`), 8-Point `KDVK 13/l` Health Tourism Gate (`Code 325`), Kids Club custody, `< 216m` minor waivers, and serialized rentals. | `SPA-01..13`, `GX-02..07`, `GX-09`, `GX-15..16` |
| **Milestone 6: Effort-Credit HK, `CMMS`, Gate ANPR, HR *Denkleştirme*, SuperApp & Direct OTA/IBE** | Route-stable Effort-Credit HK dispatch, Occupancy-preserving `CMMS <-> HK` interlock, Loop-specific Legionella logs, Main Gate ANPR, Emergency Muster, Tourism *Denkleştirme* & Annual Leave (`HR-02..12`), Guest SuperApp, Direct IBE, and Native 2-Way Channel Manager + PCI Vault. | `OPS-00..02`, `OPS-04..09`, `SEC-01..06`, `MED-01`, `HR-02..12`, `APP-01..08`, `CMS-01`, `KSK-01`, `WEB-01..03`, `MKT-01..04`, `PMS-11`, `FIN-12A`, `EXEC-01..02`, `EXEC-08..10` |

---

## 4. Digital-Twin Test Harness & Hardware-in-the-Loop (`HIL`) Simulators

Before deploying any build to Narven's staging environment, the automated test suite (`pnpm gate` + `tools/hil-hardware-simulators`) verifies 100% of statutory, architectural, and mathematical invariants locally:

1. **Static AST & Database Enforcement Gate (`tests/arch/arch.test.ts` & `tests/db_enforcement.test.ts`):**
   * Verifies zero `Float` columns, zero `Number()`/`parseFloat()` coercions on financial/inventory fields, strict `@panoptesh/kernel` vs. `@panoptesh/domain` boundary rules, 100% `SCREEN_CATALOGUE` (`192 screens`) and `registeredPiiFields` coverage, `app_user` `UPDATE/DELETE` revocation on append-only ledgers, and `GiST` exclusion constraint enforcement.
2. **Mathematical Invariant Property Tests (`packages/domain/__tests__`):**
   * **Lock-Off Bipartite Max-Flow Test (`Engine 3`):** Generates 10,000 random overlapping combinations of assigned and unassigned `Parent Suite`, `Child A`, and `Child B` bookings across 30-day horizons and proves `Sellable(Parent)` never exceeds physical coupled pairs.
   * **Contiguous Completed-Month Clamping Test (`Engine 4`):** Tests every leap-year (`Feb 29`) and month-end (`Jan 31, Mar 31, May 31`) birthdate against `ARRIVAL_DATE`, `BOOKING_DATE`, and `EACH_STAY_NIGHT` contract rules across `0..215` months (`including single_adult_override`).
   * **Double-Entry Multi-VKN Trial Balance Test (`Engine 1`):** Simulates 5,000 concurrent folio splits, package allowance sweeps, pre-paid wristband top-ups/refunds, `KDVK 13/l` clinical exemptions, and gross-bucket *Kur Farkı* settlements, asserting $\sum \text{Debits} = \sum \text{Credits}$ per VKN at every step.
   * **Statutory *Devremülk* Guard Test:** Attempts to trigger payment collection on Day 14 (`asserting hard block`), triggers a Day-14 postmarked notice arriving on Day 16 (`asserting CAYMA_AFTER_UNLOCK full reversal`), and attempts to accelerate *Senet* notes with only 1 overdue installment (`asserting TKHK Art. 19 hard block`).
   * **Three-Margin & Six-Component Exact Variance Identity Test (`T-440` & `T-441`):** Verifies the zero-residual fixed-$R_{\text{contract}}$ variance identity where all operational margins are evaluated Net of KDV & Konaklama Vergisi at $\text{FX}_{\text{quoted}}$:
     $$\Delta_{\text{total}} = (\text{Margin}_{\text{quoted}} - \text{Margin}_{\text{realised\_ops}}) = \Delta_{\text{material}} + \Delta_{\text{yield}} + \Delta_{\text{labour}} + \Delta_{\text{utility}} + \Delta_{\text{commercial}} + \Delta_{\text{overhead}}$$
     Asserts exact `0.00 TRY` kuruş residual with joint interaction $\Delta P \cdot \Delta Q$ cleanly absorbed into $\Delta_{\text{material}}$, and tests the isolated 3-date FX split separating operational margin from `commercial_fx_drift_net_try` ($R_{\text{net,FX}} \cdot (\text{FX}_{\text{invoiced}} - \text{FX}_{\text{quoted}})$) and `accounting_kur_farki_net_try` ($R_{\text{net,FX}} \cdot (\text{FX}_{\text{settled\_or\_tcmb\_mark}} - \text{FX}_{\text{invoiced}})$).
3. **Hardware-in-the-Loop (`HIL`) Emulators (`tools/hil-hardware-simulators`):**
   * **`mock-logo-rest-server` (`Engine 6`):** Simulates `Logo Tiger / Netsis / Bordro` REST endpoints, strictly enforcing `Logo Tiger`'s **10-character `AUXIL_CODE` (`SPECODE`) truncation limit**, validating 32-char hex `DOC_NUMBER` / `DOC_TRACK_NR` Query-Before-Retry deduplication across HTTP 504 timeouts, testing `ADD_TAX_CODE: "0059_KONAKLAMA"` and `purchaseInvoices (TYPE=4)` Foreign-OTA `KDV-2` payloads, `e-Defter` closed-period rejections, and inbound `102` bank wire webhooks.
   * **`mock-kale-lock-and-turnstile`:** Emulates a `station-usb-bridge` `Kale Kilit` card encoder and an `edge-lan-hardware-service` online thermal pool turnstile, verifying that an early-arrival `PMS-07` Queue Room card (`HELD_UNTIL_ROOM_READY`) automatically receives its `kale_sector_write_back` room activation when tapped at the turnstile after `OPS-02` marks the unit `VACANT + INSPECTED`.
   * **`mock-gmp3-yn-okc`:** Emulates a wired TCP/IP `YN ÖKC` fiscal terminal, testing split-tender settlement, `TIP_LIABILITY` separation, retail staple `1% KDV` vs. service `10%/20% KDV` routing, and `prior_okc_receipt_ref` deduction on final `e-Fatura`.

---

## 5. Alpha Shadow-Replay & Overnight Beta Cutover Runbook at Narven (`EXEC-10`)

Per founder directive, **`ElektraWeb` will not run side-by-side forever**: Panoptesh is validated during **Alpha (`Shadow-Replay Parity Mode`)** and takes over 100% of live operations on **Beta Cutover Night**.

### Phase A: Alpha Shadow-Replay Verification (`T-30 Days to T-1 Day`)
1. **Master Crosswalk Freeze:** `EXEC-10` imports Narven's `ElektraWeb` room/villa topology (`mapping Lock-Off DAG pairs`), B2B Tour Operator contracts, *Devremülk* deed/period ledgers (`including active 14-day cooling-off contracts & physical Senet vault notes`), `Kale Kilit` Hotel System Secret (`Sistem Şifresi`) + Door Address Map (`door_lock_hardware_addr`), and `Logo` GL/Cari codes.
2. **7-Day Parallel Shadow-Replay:** For 7 consecutive business days, daily `ElektraWeb` reservations, Tour Operator vouchers, POS checks, and Night Audit runs are replayed through Panoptesh `EXEC-10`.
3. **Exit Gate to Beta (`Zero Unexplained Variance`):** Beta cutover is unlocked when the `EXEC-10` **Penny-by-Penny Parity Diff Report** shows `0.00 TRY` unexplained variance across Night Audit room/package postings, child-age pricing, and `Logo REST API` journal outputs.

### Phase B: Overnight Beta Cutover Execution Timeline (`Cutover Night: 23:30 -> 07:00`)

| Cutover Clock | Responsible Team | Exact Execution Step in `EXEC-10` |
| :--- | :--- | :--- |
| **`23:30` (`T-30m`)** | Front Office, F&B & Distribution | Close all F&B outlet shifts (`FNB-07`) and Front Office cashier shifts (`PMS-06-CLS`). Place `ElektraWeb` into final Night Audit preparation freeze. Activate **Channel Manager In-Flight Reservation Hold Queue (`00:00–02:00`)** so any online OTA bookings arriving during the cutover window are safely buffered for immediate post-cutover ingestion. |
| **`00:00` (`T-00m`)** | Night Manager & IT | Run the **final `ElektraWeb` Night Audit** and export the closing Trial Balance (`Guest Ledger + City Ledger + Deposit Ledger`), In-House Guest List, future OTB reservations, active `Kale Kilit` per-room Key Sequence Counters, unredeemed Gift Cards / Pre-Paid Wristband balances, active `TS-04` 14-day cooling-off locks, physical `TS-05` *Senet* notes, and open `WMS` Purchase Orders / stock lots. **Quiesce AI Schedulers:** Set `admin_policy_toggles['AI_LAYER2_NIGHTLY_SWEEP'] = 'DISABLED'` to quiesce `AI_LAYER2_NIGHTLY_SWEEP` (`03:15`) and `AI_MORNING_BRIEFING_PACK` (`06:00`) BullMQ cron schedulers until `Cutover + 24h` / 72h warm-up, preventing false-positive alerts on bulk brought-forward opening balances. |
| **`00:15` (`T+15m`)** | `EXEC-10` Cutover CLI | Execute `pnpm --filter elektra-cutover-cli run cutover:ingest`. Imports all future OTB reservations, all checked-in **`IN-HOUSE` Stays**, open `WMS` Purchase Orders (`so 06:00 AM morning kitchen truck deliveries can be blind-received on WMS-02`), opening `WMS-04` stock lots, unredeemed Gift Card / Wristband liabilities, and active `TS-04 / TS-05` *Devremülk* states. |
| **`00:30` (`T+30m`)** | `EXEC-10` + Income Auditor | **Mid-Stay (`IN-HOUSE`) Folio & `KBS` Adoption:** Each in-house room's accumulated pre-cutover balance is posted as a verified `Brought-Forward Opening Balance Line` on Folio Window 1/2 (`preserving prior ÖKC / deposit references so checkout never double-taxes prior nights`), and active `KBS` arrival statuses (`Jandarma / EGM`) are marked `TRANSMITTED_ACK` (`so departures on Day+1/+2 transmit valid KBS exit notices`). |
| **`00:50` (`T+50m`)** | CFO & Chief Accountant | **Cutover Trial Balance Proof:** Verify on `EXEC-10` that `ElektraWeb Closing Guest + City + Deposit + Wristband/GiftCard Balance == Panoptesh Opening Balance` to the exact kuruş (`0.00 TRY diff`). |
| **`01:05` (`T+65m`)** | Property IT & Security | **`Kale Kilit` Cryptographic Sequence Sync & Live Door Test:** Import the active `Kale` Hotel System Secret (`Sistem Şifresi`), Door Address Map, and current per-room Key Sequence Counters into `station-usb-bridge` (`PMS-04`). Encode a **Join / Duplicate Key Card** (`kale_join_existing_stay = TRUE`) for 3 occupied test rooms and physically verify on the door locks that the new card opens the door **without** invalidating the sleeping guest's existing card. |
| **`01:15` (`T+75m`)** | GM, CFO & Lead Architect | **Mandatory 5-Point Go / No-Go Rollback Decision Checkpoint:** Verify: **(1)** `0.00 TRY` Trial Balance diff; **(2)** 100% In-House & OTB room/lock-off count parity; **(3)** `01:05` physical `Kale Kilit` join-card door test `PASS`; **(4)** `GMP-3 YN ÖKC` `0.01 TRY` test receipt `PASS`; **(5)** `Logo REST API` + `KBS` heartbeat `PASS`. **Go:** Switch all `VLAN 20` terminals to Panoptesh Edge (`10.10.0.10`). **No-Go Abort:** If any check fails and cannot be resolved by `01:30`, abort cutover, unlock `ElektraWeb`, and replay buffered `00:00–01:30` events into `ElektraWeb` with zero guest disruption. |
| **`02:00` (`T+120m`)** | Revenue & Distribution | Flip `WEB-01` (Direct IBE) and `PMS-11` (Native Channel Manager) live as the single master of availability, rates, and restrictions; drain the `00:00–02:00` in-flight OTA hold queue into Panoptesh. Decommission `ElektraWeb` write access (`Archive Read-Only`). |
| **`07:00` (`T+7.5h`)** | GM, FOM, Chef & Auditor | Verify first `06:00 AM` kitchen blind receiving (`WMS-02`), morning arrivals/departures (`PMS-03 / PMS-03-OUT`), Morning Flash (`EXEC-01A`), and 2-way `Logo REST API` sync health (`FIN-01`). |
