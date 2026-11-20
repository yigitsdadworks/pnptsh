# MASTER SEQUENTIAL SPRINT EXECUTION PLAN (`SPRINT-01` .. `SPRINT-09`)
**Target Repository**: `/Users/yigithurulas/Desktop/panoptes-hotel`  
**Execution Model**: **STRICTLY SEQUENTIAL ONE-BY-ONE (`1` Hydrogen `medium` Subagent at a time — ZERO Concurrency)**  
**Source Blueprints**: `/Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/`  
**Target Integrity**: `54.8%` → `100.0%` Zero-Shortcut Enterprise & Turkish Statutory Production Parity

---

## 1. Why Sequential One-by-One Hydrogen Execution Is Mandatory

In previous multi-subagent waves, running multiple executor subagents concurrently caused severe cross-work interference:
1. **Shared Gateway & Runtime File Contention**: Core files like `apps/edge-api-server/src/http-rpc-gateway.ts`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `apps/web-enterprise/src/portal-server.tsx`, and `packages/ui/src/hospitality-client-runtime.ts` are touched across multiple architectural layers (e.g., Layer 3 Persistence, Layer 4 Front Office, Layer 5 192 Screens, Layer 7 Connectors, Layer 8 Hardware Daemons, and Layer 9 IAM/RBAC).
2. **Schema-First & Math-First Dependency Chain**: Layer 3 (`LivePostgresWriteThroughAdapter` & `PostgresPoolSqlDriver`) cannot compile or execute SQL queries against `public.*` until Layer 2 (`schema.prisma`, `rebuild-test-db.mjs`, `apply-constraints.ts`) has created all 153 tables, 406+ foreign keys, and partial GiST exclusion constraints. Similarly, Layer 4 (`PMS-01/03/05/10`) and Layer 5 (`192 Screens`) depend on Layer 1 (`Money`, `computeEightStepHospitalityWaterfall`, `runNightAuditPipeline`) and Layer 3 (`baseEnvelope` state persistence).
3. **Zero Context Drift**: By running **one Hydrogen (`medium` effort) subagent per sprint**, verifying 100% of its unit/integration/SQL/Playwright gates before launching the next subagent, every subagent inherits a clean, passing, deterministic repository state.

---

## 2. Strict Sequential Sprint Execution Order

> [!IMPORTANT]
> **DO NOT RUN ANY TWO SPRINTS IN PARALLEL.** Wait for the active Hydrogen subagent to finish, verify all exit gates on the host terminal, and only then launch the next sprint's Hydrogen subagent.

| Execution Step | Sprint File | Layer Covered | Prerequisite Sprint | Target Integrity |
| :--- | :--- | :--- | :--- | :--- |
| **Step 1** | [`SPRINT-01-LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-01-LAYER-01-DOMAIN-MATH-FINANCIAL-KERNEL-AND-STATUTORY-ENGINES.md) | **Layer 01**: Domain Math, Financial Kernel & Statutory Engines | None (Starts from `HEAD`) | `64%` → `100%` |
| **Step 2** | [`SPRINT-02-LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-02-LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md) | **Layer 02**: Database Schema, Foreign Keys & PostgreSQL 17 DDL | `SPRINT-01` Verified | `65%` → `100%` |
| **Step 3** | [`SPRINT-03-LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-03-LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md) | **Layer 03**: Live Relational DB Querying & Write-Through Persistence | `SPRINT-02` Verified | `40%` → `100%` |
| **Step 4** | [`SPRINT-04-LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-04-LAYER-04-FRONT-OFFICE-CORE-WORKSTATIONS-PMS-01-03-05-10.md) | **Layer 04**: Front-Office Core Workstations (`PMS-01`, `03`, `05`, `10`) | `SPRINT-03` Verified | `65%` → `100%` |
| **Step 5** | [`SPRINT-05-LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-05-LAYER-05-THE-192-DEPARTMENT-AND-CATALOGUE-SCREENS.md) | **Layer 05**: The 192 Department & Catalogue Screens + `M01..M20` | `SPRINT-04` Verified | `44%` → `100%` |
| **Step 6** | [`SPRINT-06-LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-06-LAYER-06-SISTER-APPLICATIONS-POS-STAFF-PWA-AND-SUPERAPP.md) | **Layer 06**: Sister Applications (`:4101` POS/KDS, `:4102` Staff PWA, `:4103` SuperApp) | `SPRINT-05` Verified | `62%` → `100%` |
| **Step 7** | [`SPRINT-07-LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-07-LAYER-07-EXTERNAL-STATUTORY-OTA-AND-ERP-CONNECTORS.md) | **Layer 07**: External Statutory, OTA & ERP Connectors (`GİB`, `KBS`, `U-ETDS`, `Logo`) | `SPRINT-06` Verified | `50%` → `100%` |
| **Step 8** | [`SPRINT-08-LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-08-LAYER-08-HARDWARE-DAEMONS-AND-PCI-SERVICES.md) | **Layer 08**: Hardware Daemons (`:4210`, `:4220`), PCI Vault (`:4310`) & Elektra Cutover CLI | `SPRINT-07` Verified | `45%` → `100%` |
| **Step 9** | [`SPRINT-09-LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/sprints-9-layers/SPRINT-09-LAYER-09-AUTHENTICATION-RBAC-AND-SESSION-SECURITY.md) | **Layer 09**: Authentication, RBAC, Session Security & 4-App Playwright Verification | `SPRINT-08` Verified | `58%` → `100%` |

*(Note: Because `SPRINT-01` through `SPRINT-09` are executed strictly one by one, any intermediate tests in `SPRINT-04`..`SPRINT-08` that use existing session cookies or staff PINs remain 100% compatible until `SPRINT-09` locks down `staff-auth-verifier.ts` and updates `tests/e2e_4_app_cluster_playwright.test.ts` and any affected auth test fixtures in a single atomic sweep.)*

---

## 3. The 12 Non-Negotiable Anti-Band-Aid & Anti-Hallucination Laws (Binding on Every Hydrogen Executor)

Every Hydrogen executor subagent MUST obey these 12 laws without exception:

1. **LAW 1 — ZERO OPT-IN ENFORCEMENT BOOLEANS**: Never add `enforce*: boolean`, `skipValidation?: boolean`, `allowFallback?: boolean`, or `useMock?: boolean` flags to bypass validation in production or tests. All statutory, financial, and security constraints are unconditional.
2. **LAW 2 — ZERO `EXCEPTION WHEN OTHERS` IN SQL**: Never wrap PostgreSQL `INSERT`, `UPDATE`, or `DDL` statements in `DO $$ BEGIN ... EXCEPTION WHEN OTHERS THEN NULL; END $$`. Every constraint violation (`23503` FK, `23505` unique, `23P01` GiST overlap, `23514` check) must surface immediately to the caller.
3. **LAW 3 — ZERO `psql` CLI SUBPROCESS FORKS AT RUNTIME**: All runtime PostgreSQL queries and transactions must execute over the persistent `pg.Pool` driver (`packages/db/src/pg-pool-driver.ts`). Using `execFileSync('psql')` or `spawn('psql')` inside application runtime code is strictly forbidden.
4. **LAW 4 — ZERO `panoptesh_runtime.relational_*` SHADOW TABLES OR `PUBLIC` GRANTS**: Never `GRANT USAGE` or `GRANT ALL` to `PUBLIC`. Never execute `DELETE FROM panoptesh_runtime.relational_*`. All relational reads and writes target the canonical 153 `public.*` tables under `app.current_tenant_id` RLS.
5. **LAW 5 — STRICT PACKAGE DEPENDENCY DAG**: `tests/arch/arch.test.ts` enforces:
   - `@panoptesh/kernel` imports **0** `@panoptesh/*` packages.
   - `@panoptesh/contracts` imports only `@panoptesh/kernel`.
   - `@panoptesh/domain` imports only `@panoptesh/kernel` and `@panoptesh/contracts` (NEVER `@panoptesh/db`).
   - `@panoptesh/db` imports `@panoptesh/kernel`, `@panoptesh/contracts`, `@panoptesh/domain`.
6. **LAW 6 — ZERO FLOATING-POINT MONEY OR QUANTITY ARITHMETIC**: All monetary amounts use integer kuruş (`Money.fromMinor` / `bigint`) and all quantities/rates use `Decimal`. `tests/arch/arch.test.ts` scans ASTs for floating-point currency bugs.
7. **LAW 7 — ZERO FAKE PDF BYTES OR STRING-TEMPLATE XREF TABLES**: Every PDF endpoint must compute exact byte offsets (`Buffer.byteLength(..., 'latin1')`) for its `xref` table and `startxref` footer, and escape `/ActualText (...)` delimiters.
8. **LAW 8 — ZERO HARDCODED PIN BACKDOORS OR UNSIGNED SESSION FALLBACKS**: `STANDARD_WORKSTATION_PINS` in `staff-auth-verifier.ts` and unsigned JSON/base64 cookie fallbacks in `parsePanopteshSessionCookie` must be completely removed in `SPRINT-09`.
9. **LAW 9 — ZERO FAKE UI TOASTS WITHOUT BACKEND MUTATION**: Every UI button (`data-action`, `data-modal-open`, `data-drawer-open`, sister-app action) must dispatch a real HTTP request that mutates backend state and updates the live DOM from the server response.
10. **LAW 10 — ZERO MULLET SCREENS OR COLLAPSED ROUTER ALIASES**: All 192 screens in `packages/ui/src/screens/` must render screen-specific domain tables and forms hydrated from live backend state, and all 192 procedures in `domain-router-handlers.ts` must perform distinct domain mutations.
11. **LAW 11 — MACBOOK PRO 128 GB SSD ZERO-DUPLICATION POLICY**:
    - Always use `pnpm` (`pnpm test`, `pnpm typecheck`). Never run `npm install` or `yarn`.
    - Never run `npx playwright install` — always use the centralized Chromium binary at `$PLAYWRIGHT_BROWSERS_PATH` (`~/Library/Caches/ms-playwright`).
12. **LAW 12 — MANDATORY POST-SPRINT VERIFICATION GATE**: No sprint is complete until `pnpm typecheck`, `pnpm vitest run tests/arch/arch.test.ts`, and the sprint's dedicated test suite pass with **0 errors and 0 skipped tests**.

---

## 4. Complete 9-Sprint File Ownership & Touch Matrix

Because sprints run **strictly one by one**, each sprint owns the exact files listed below during its execution window:

| Sprint | Primary Files Modified / Created | Verification Gate Command |
| :--- | :--- | :--- |
| **Sprint 01 (Layer 01)** | `packages/kernel/src/numbers/money.ts`<br>`packages/kernel/src/integrity/merkle-audit.ts`<br>`packages/kernel/src/privacy/pii-registry.ts`<br>`packages/contracts/src/structural-allowlist.ts`<br>`packages/db/src/read-replica.ts`<br>`packages/domain/src/inventory/lock-off-dag-solver.ts`<br>`packages/domain/src/pricing/completed-month-pricing-engine.ts`<br>`packages/domain/src/finance/triple-ledger-engine.ts`<br>`packages/domain/src/ledger/triple-ledger-engine.ts`<br>`packages/domain/src/identity/golden-profile-engine.ts`<br>`packages/db/src/kvkk-crypto-shredder-and-outbox-worker.ts`<br>`packages/domain/src/integrations/logo-gib-kbs-bridge.ts`<br>`packages/domain/src/operations/spa-timeshare-pos-wms-engine.ts`<br>`packages/domain/src/reports/step6-report-formula-engine.ts`<br>`packages/domain/src/reports/complete-32-report-families-engine.ts`<br>`packages/domain/src/reports/statutory-document-generators.ts`<br>`packages/domain/src/intelligence/panoptesh-plane-and-copilot.ts`<br>`packages/domain/src/intelligence/copilot-45-scoped-tools-catalogue.ts`<br>`packages/domain/src/simulation/narven-resort-seeder-and-day-simulator.ts` | `pnpm typecheck && pnpm vitest run tests/arch/arch.test.ts tests/domain_invariants.test.ts tests/security_and_tenancy.test.ts tests/step6_reports_and_statutory_docs.test.ts` |
| **Sprint 02 (Layer 02)** | `packages/db/prisma/schema.prisma`<br>`scripts/rebuild-test-db.mjs`<br>`packages/db/src/apply-constraints.ts`<br>`packages/db/src/metric-catalogue.ts`<br>`packages/db/src/tenant-rls-repository.ts`<br>`tests/db_enforcement.test.ts` | `node scripts/rebuild-test-db.mjs && pnpm typecheck && pnpm vitest run tests/db_enforcement.test.ts tests/security_and_tenancy.test.ts` |
| **Sprint 03 (Layer 03)** | `packages/db/src/pg-pool-driver.ts` *(NEW)*<br>`packages/db/src/live-postgres-write-through-adapter.ts`<br>`packages/db/src/index.ts`<br>`apps/edge-api-server/src/routers/domain-router-handlers.ts`<br>`apps/edge-api-server/src/state/router-state-synchronizer.ts`<br>`apps/edge-api-server/src/persistence/persistent-router-bridge.ts`<br>`apps/edge-api-server/src/offline/wan-partition-sync-controller.ts`<br>`apps/edge-api-server/src/offline/offline-downtime-pack.ts`<br>`apps/edge-api-server/src/godview/godview-flight-recorder.ts`<br>`apps/edge-api-server/src/http-rpc-gateway.ts` | `pnpm typecheck && pnpm vitest run tests/db_enforcement.test.ts tests/edge_api_and_Zero_trust.test.ts` |
| **Sprint 04 (Layer 04)** | `packages/ui/src/screens/PMSScreens.tsx`<br>`apps/web-enterprise/src/portal-server.tsx`<br>`packages/ui/src/hospitality-client-runtime.ts`<br>`apps/edge-api-server/src/http-rpc-gateway.ts` | `pnpm typecheck && pnpm vitest run tests/ui_ux_hospitality_workflows.test.ts tests/edge_api_and_Zero_trust.test.ts` |
| **Sprint 05 (Layer 05)** | `packages/ui/src/jsx-runtime.ts`<br>`packages/ui/src/hospitality-client-runtime.ts`<br>`apps/web-enterprise/src/portal-server.tsx`<br>`packages/ui/src/screens/drawer-overlay-engine.tsx`<br>`packages/ui/src/screens/live-workbench-hydrator.tsx`<br>`packages/ui/src/screens/Depts01To04CompleteScreens.tsx`<br>`packages/ui/src/screens/Depts05To08CompleteScreens.tsx`<br>`packages/ui/src/screens/Depts09To12CompleteScreens.tsx`<br>`packages/ui/src/screens/Depts13To16CompleteScreens.tsx`<br>`packages/ui/src/screens/Depts17To20CompleteScreens.tsx`<br>`apps/edge-api-server/src/routers/domain-router-handlers.ts`<br>`packages/domain/src/intelligence/hospitality-models-m01-to-m20.ts` | `pnpm typecheck && pnpm vitest run tests/ui_ux_hospitality_workflows.test.ts tests/m01_to_m20_intelligence_models.test.ts` |
| **Sprint 06 (Layer 06)** | `apps/pos-kds-terminal/src/pos-kds-application.ts`<br>`apps/pos-kds-terminal/src/pos-kds-server.ts`<br>`apps/staff-mobile-pwa/src/staff-mobile-pwa-application.ts`<br>`apps/staff-mobile-pwa/src/staff-pwa-server.ts`<br>`apps/guest-owner-superapp/src/guest-owner-superapp-application.ts`<br>`apps/guest-owner-superapp/src/superapp-server.ts` | `pnpm typecheck && pnpm vitest run tests/sister_apps_pos_pwa_superapp.test.ts` |
| **Sprint 07 (Layer 07)** | `packages/connector-tr-statutory/src/statutory-connectors.ts`<br>`packages/domain/src/statutory/uetds-and-5651-engine.ts`<br>`packages/connector-logo-rest/src/logo-rest-connector.ts`<br>`packages/connector-ota-santsg/src/santsg-ota-connector.ts`<br>`apps/edge-api-server/src/http-rpc-gateway.ts` | `pnpm typecheck && pnpm vitest run tests/connectors_statutory_ota_logo.test.ts` |
| **Sprint 08 (Layer 08)** | `scripts/start-alpha-cluster.mjs`<br>`apps/edge-lan-hardware-service/src/lan-hardware-daemon.ts`<br>`apps/station-usb-bridge/src/station-usb-bridge-daemon.ts`<br>`apps/pci-tokenization-vault/src/pci-vault-service.ts`<br>`tools/elektra-cutover-cli/src/elektra-cutover-engine.ts`<br>`tools/elektra-cutover-cli/package.json`<br>`apps/edge-api-server/src/cluster/hardware-and-cutover-cluster-controller.ts` | `pnpm typecheck && pnpm vitest run tests/hardware_daemons_and_cutover.test.ts` |
| **Sprint 09 (Layer 09)** | `packages/kernel/src/policy/staff-auth-verifier.ts`<br>`packages/ui/src/action-registry.ts`<br>`packages/ui/src/hospitality-client-runtime.ts`<br>`apps/edge-api-server/src/routers/domain-routers.ts`<br>`apps/edge-api-server/src/http-rpc-gateway.ts`<br>`apps/web-enterprise/src/portal-server.tsx`<br>`tests/e2e_4_app_cluster_playwright.test.ts` | `pnpm typecheck && pnpm test && pnpm vitest run tests/e2e_4_app_cluster_playwright.test.ts` |

---

## 5. Subagent Invocation Template (How Each Sequential Hydrogen Executor Will Be Launched)

When executing this plan, the Coordinator will invoke **one subagent at a time** using:
- **Subagent Type**: `self`
- **Model**: `inherit` (or user-specified Hydrogen executor configuration)
- **Workspace**: `inherit` (safe because strictly 1 subagent runs at a time with zero concurrency)
- **Prompt**:
  1. Direct the subagent to read both its assigned Sprint `.md` file (`docs/sprints-9-layers/SPRINT-0X-LAYER-0X-*.md`) and the corresponding remediation blueprint (`docs/remediation-plans-9-layers/LAYER-0X-*.md`).
  2. Require the subagent to execute every task in sequential order (`Task X.1`, `Task X.2`, ...), reading the exact target lines before applying `edit_file`.
  3. Require the subagent to run all unit, architectural, and integration verification commands at the end of the sprint and report the verbatim CLI output before returning.
