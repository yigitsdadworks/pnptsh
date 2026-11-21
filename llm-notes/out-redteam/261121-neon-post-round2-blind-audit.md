# Blind Post-Round-2 Neon Audit Report (`2026-11-21` — Commit `647dedb`)
**Auditor**: Blind Post-Round-2 Neon Subagent (`ae87bc7f-dc30-499a-aa2f-40c60fe3ac28`)  
**Target Commit**: `647dedb`  
**Blind-Audit Compliance**: 100% blind inspection of `packages/*`, `apps/*`, `tools/*`, `scripts/*`, `tests/*`, and live PostgreSQL 17.11 (`panoptesh_test`), with zero access to `out-redteam/`, `docs/`, `llm-notes/`, `project_core/`, or `git log`.

---

## 1. Three-Stage Trajectory Scorecard Across All 9 System Spots + Overall Average

| # | System Spot | Stage 1: Pre-Remediation Blind Carbon (`261118`) | Stage 2: Post-Round-1 Blind Neon (`261121` PM) | Stage 3: Post-Round-2 Blind Neon (`261121` Night) | Round-2 Gain (`Stage 2 -> 3`) | Cumulative Gain (`Stage 1 -> 3`) | Remaining Missing % (`Stage 3`) |
|---:|---|---:|---:|---:|---:|---:|---:|
| **1** | **Domain Math, Financial Kernel & Statutory Rule Engines** (`packages/kernel`, `packages/domain`, `packages/contracts`) | **63%** | **68%** | **78%** | **`+10%`** | **`+15%`** | **22%** |
| **2** | **Database Schema, Foreign Keys & PostgreSQL DDL** (`packages/db/prisma/schema.prisma`, `apply-constraints.ts`, `scripts/rebuild-test-db.mjs`) | **42%** | **64%** | **76%** | **`+12%`** | **`+34%`** | **24%** |
| **3** | **Live Relational DB Querying & Persistence Architecture** (`pg-pool-driver.ts`, `live-postgres-write-through-adapter.ts`, `apps/edge-api-server`) | **14%** | **26%** | **44%** | **`+18%`** | **`+30%`** | **56%** |
| **4** | **Front-Office Core Workstations** (`PMS-01` Tape Chart, `PMS-03` Check-In, `PMS-05` 4-Window Folio, `PMS-10` Night Audit) | **28%** | **35%** | **52%** | **`+17%`** | **`+24%`** | **48%** |
| **5** | **The 192 Department & Catalogue Screens** (`Depts01To04..17To20CompleteScreens.tsx`, `drawer-overlay-engine.tsx`, `live-workbench-hydrator.tsx`, `domain-router-handlers.ts`, `hospitality-models-m01-to-m20.ts`) | **12%** | **28%** | **38%** | **`+10%`** | **`+26%`** | **62%** |
| **6** | **Sister Applications** (`:4101` POS/KDS, `:4102` Staff Mobile PWA, `:4103` Guest/Co-Owner SuperApp) | **26%** | **32%** | **56%** | **`+24%`** | **`+30%`** | **44%** |
| **7** | **External Statutory, OTA & ERP Connectors** (`connector-tr-statutory`, `connector-ota-santsg`, `connector-logo-rest`, gateway outbox) | **25%** | **38%** | **47%** | **`+9%`** | **`+22%`** | **53%** |
| **8** | **Hardware & PCI Services** (`edge-lan-hardware-service`, `station-usb-bridge`, `pci-tokenization-vault`, `elektra-cutover-cli`, `start-alpha-cluster.mjs`) | **18%** | **30%** | **34%** | **`+4%`** | **`+16%`** | **66%** |
| **9** | **Authentication, RBAC & Session Security** (`staff-auth-verifier.ts`, `action-registry.ts`, `http-rpc-gateway.ts`, `portal-server.tsx`) | **15%** | **18%** | **30%** | **`+12%`** | **`+15%`** | **70%** |
| **10** | **OVERALL END-TO-END PRODUCTION COMPLETENESS** *(Unweighted Mean of Spots 1–9)* | **27.0%** | **37.7%** | **50.6%** | **`+12.9%`** | **`+23.6%`** | **49.4%** |

---

## 2. What Round-2 Genuinely Verified as Fixed vs. What the New Blind Neon Auditor Still Caught

### A. Verified Round-2 Breakthroughs (Confirmed Independently by Blind Neon)
1. **Spot 6 Sister Applications Jumped `+24%` (`32% -> 56%`)**:
   - `:4101` POS/KDS now executes `TouchPosTerminalController.settleCheck`, PLU KDV `1/10/20`, TAPDK minor `>=18` check, tip liability separation, 250 TRY HMAC offline wristband escrow, Hamilton-Hare check split, PBKDF2 Supervisor PIN void/comp verification, and **real FEFO recipe BOM lot depletion** (`pos-kds-server.tsx:1520–1569`), plus conditional PostgreSQL persistence (`1573–1599`).
   - `:4102` Staff PWA now executes the real store-mutating `syncOutbox` callback, 6-stage HK turnover + queue room activation, buggy slope `<20%` SoC guard, and `<50°C` Legionella reclean interlock (`819–974`).
   - `:4103` SuperApp now enforces `[startMinutes, endMinutes + 25)` time-interval overlap on both `book-thermal-bath` and `book-bath`, cumulative multi-ballot KMK Art. 31 voting, and explicit `-30% Operator Share` vs `-20% GVK Art. 94 Stopaj` rendering.
2. **Spot 3 Live Relational DB Persistence Jumped `+18%` (`26% -> 44%`) & Spot 2 DB Schema/DDL Jumped `+12%` (`64% -> 76%`)**:
   - Populated `public.*` tables in `panoptesh_test` more than doubled from **`26` tables to `54` tables** (`67` total with `panoptesh_runtime.*`).
   - All GiST-cheating `UPDATE ... SET occupant_status = 'CHECKED_OUT'` and `UPDATE ... SET booking_status = 'CANCELLED'` hacks are confirmed gone.
   - `LiveReportSqlHydrator` (`packages/db/src/live-report-sql-hydrator.ts:220–299`) and the PostgreSQL `FOR UPDATE SKIP LOCKED` outbox processor (`kvkk-crypto-shredder-and-outbox-worker.ts:820–865`) are confirmed genuinely built.
3. **Spot 4 Front-Office Workstations Jumped `+17%` (`35% -> 52%`)**:
   - `PMS-01`, `PMS-03`, `PMS-05`, and `PMS-10` now compute live `ADR`/`RevPAR`, live arrivals, live 4-window `Money` balances, and a real non-empty SHA-256 Merkle root (`PMSScreens.tsx:2957–2985`, zero empty-string hash `e3b0c442...`).
4. **Spot 9 Auth/RBAC Jumped `+12%` (`18% -> 30%`) & Spot 1 Domain Math Jumped `+10%` (`68% -> 78%`)**:
   - Unknown actor IDs no longer escalate to General Manager (`UNKNOWN_UNPRIVILEGED_ACTOR`), Maker-Checker self-approval via `body.approverActor` is blocked (`403 CLIENT_APPROVER_OVERRIDE_FORBIDDEN`), `defaultPin` is removed from client JS, Decree 11263 (`2026-05-01..2026-12-31`) bounds are enforced in `money.ts`, `EMAIL_REGEX` + two-line ICAO MRZ scrubbing with RFC 4122 UUID preservation is active, and the 5-hop BFS Lock-Off DAG solver has zero 4-hop cap.

---

### B. Remaining High-Impact Gaps Caught by the Blind Post-Round-2 Neon Auditor
1. **Built-in `@panoptesh/db` SQL Engines Not Yet Called by `http-rpc-gateway.ts` (Spot 3 & Spot 4)**:
   - Even though `LiveReportSqlHydrator` (`packages/db/src/live-report-sql-hydrator.ts`) and `TransactionalOutboxWorker.processBatchAsync` (`FOR UPDATE SKIP LOCKED`) were built and tested in `@panoptesh/db`, `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 8535–8735`) still reads from in-memory Maps and computes `opex = rev * 0.20`, `deptProfit = rev * 0.60`, `electricityKwh = rooms * 10` instead of calling `hydrateLiveReportDataSource`!
   - Likewise, `registerCopilotLiveTelemetryProvider` in `copilot-45-scoped-tools-catalogue.ts:166–234` is only called in unit tests, never registered by `edge-api-server` at startup.
   - `100 of 154` `public.*` tables in `panoptesh_test` still hold `0` rows (`54` populated), and `:4102` Staff PWA, `:4103` SuperApp, and `pci-tokenization-vault` still lack PostgreSQL write-through persistence.
2. **Remaining Trial Balance & `kvRateOverride: 0.02` Shortcuts in `PMS-05` / `PMS-10` (Spot 4)**:
   - `PMSScreens.tsx:2541` and `http-rpc-gateway.ts:7898` hardcode `kvRateOverride: 0.02` when calling `computeEightStepHospitalityWaterfall`, overriding the `2026-05-01..2026-12-31` Decree 11263 (`0.01`) logic we just fixed in `money.ts`!
   - `domain-router-handlers.ts:1186–1250` and `http-rpc-gateway.ts:8187–8195` still add identical folio amounts simultaneously to both `totalDebits` and `totalCredits` during Night Audit trial balance checks (guaranteeing `0.00` variance instead of summing actual `'D'` vs `'C'` ledger legs independently).
   - `portal-server.tsx:5445–5617` fallback handlers for `folio-settle-payment` and `folio-void-rebate` still bypass PostgreSQL write-through and Supervisor PIN verification.
3. **Remaining Auth Bypasses Even When `requireAuthenticatedActor: true` (Spot 8 & Spot 9)**:
   - In `http-rpc-gateway.ts:1387–1498`, passing a known directory actor header `x-panoptesh-actor-id: ACTOR-GM-PORTAL-01` **without** a signed session cookie or `x-actor-signature` still looks up `ACTOR-GM-PORTAL-01` in `CANONICAL_STAFF_DIRECTORY` and grants General Manager privileges (`1,000,000 TRY` limit), `x-panoptesh-allowed-vkns` (`1476–1481`) still overrides VKNs without subset checking on that branch, and passing `body.actor` / `body.input.actor` without `x-actor-context` still falls through to `actor = bodyActor` at line `1496–1498`!
   - In `apps/pci-tokenization-vault/src/index.ts:585–620, 710–722`, service token authentication is only checked on `/api/pci/detokenize`, leaving `/api/pci/tokenize`, `/api/pci/authorize-and-charge`, and `/api/pci/purge-expired` unauthenticated when `requireServiceAuth` is enabled.
4. **Static Secondary Department Screens & Collapsed Router Aliases (Spot 5)**:
   - `FinanceAndStatutoryScreens.tsx:300–329, 1404–1437`, `MedicalAndRecreationScreens.tsx:372–405`, and `EngineeringSecurityAndGovernanceScreens.tsx:331–414` still contain static KPI numbers (`249,800,000.00 TRY`, `'Hans Gruber'`, `'HL7 FHIR R4: CONNECTED_ACK'`), and `domain-router-handlers.ts:3315–3414` still has secondary alias mappings (`depleteFefoLot -> getExpiringLotsReport`, `splitTransferWindow -> postFolioCharge`).
