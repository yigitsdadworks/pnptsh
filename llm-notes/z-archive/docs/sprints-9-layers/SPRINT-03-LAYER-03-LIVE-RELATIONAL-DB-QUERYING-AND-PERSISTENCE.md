# SPRINT 03 — LAYER 03: LIVE RELATIONAL DB QUERYING & WRITE-THROUGH PERSISTENCE
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 3 of 9** (Starts ONLY after `SPRINT-02` passes all gates; must complete before `SPRINT-04` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md)  
**Target Integrity**: `40%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 03 (Layer 03)**. No other subagents are running concurrently.

Your mission is to bring **Layer 03 (Live Relational DB Querying & Write-Through Persistence)** from `40%` to `100%` genuine relational PostgreSQL persistence across `@panoptesh/db` and `apps/edge-api-server`.

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-03-LIVE-RELATIONAL-DB-QUERYING-AND-PERSISTENCE.md) (all 197 lines, especially Section 2's canonical `public.*` table mapping table!)
2. Every target file range listed in Tasks `3.1` through `3.6`.

### Strict Architectural Laws for Sprint 03
- **ZERO `EXCEPTION WHEN OTHERS` SQL Error Swallowing**: Never wrap canonical `public.*` table upserts in `DO $$ BEGIN ... EXCEPTION WHEN OTHERS THEN NULL; END $$`.
- **ZERO `GRANT ... TO PUBLIC` on `panoptesh_runtime`**: Revoke all privileges on `panoptesh_runtime` from `PUBLIC` and `ai_copilot_ro`.
- **ZERO `DELETE FROM panoptesh_runtime.relational_*`**: Replace all 10 full-table `DELETE` wipes with idempotent `INSERT ... ON CONFLICT DO UPDATE` upserts and canonical `public.*` relational upserts.
- **ZERO `/trpc/*` Double Mutations**: Every `/trpc/*` or `/rpc/*` procedure call must increment `liveStateRevision` by **exactly `+1` (never `+2`)** and mutate only the caller's target `tenantId`.

---

## 2. Exclusive File Ownership List for Sprint 03

You have exclusive read/write ownership of these 11 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/db/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/package.json) | Package manifest | Task 3.1 |
| 2 | [`packages/db/src/pg-pool-driver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/pg-pool-driver.ts) | *NEW FILE* | Task 3.1 |
| 3 | [`packages/db/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/index.ts) | Exports | Task 3.1 |
| 4 | [`packages/db/src/live-postgres-write-through-adapter.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts) | `1,871` | Task 3.2 |
| 5 | [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) | `2,743` (`L120–155`) | Task 3.3 |
| 6 | [`apps/edge-api-server/src/routers/domain-routers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-routers.ts) | `1,353` (`L1220–1240`) | Task 3.3 |
| 7 | [`apps/edge-api-server/src/state/router-state-synchronizer.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/state/router-state-synchronizer.ts) | Synchronizer | Task 3.3 |
| 8 | [`apps/edge-api-server/src/persistence/persistent-router-bridge.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/persistence/persistent-router-bridge.ts) | `2,063` (`L1935–1970`) | Task 3.3 |
| 9 | [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) | `8,063` | Task 3.4 |
| 10 | [`apps/edge-api-server/src/offline/wan-partition-sync-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/offline/wan-partition-sync-controller.ts) & [`offline-downtime-pack.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/offline/offline-downtime-pack.ts) | `501` & `298` | Task 3.5 |
| 11 | [`apps/edge-api-server/src/godview/godview-flight-recorder.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/godview/godview-flight-recorder.ts) | `503` | Task 3.6 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `3.1` through `3.6` in exact sequential order.

### Task 3.1 — Install `pg` via PNPM & Create `PostgresPoolSqlDriver` (`packages/db/src/pg-pool-driver.ts`)
**Target Files**:
- [`packages/db/package.json`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/package.json)
- [`packages/db/src/pg-pool-driver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/pg-pool-driver.ts) *(NEW)*
- [`packages/db/src/index.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/index.ts)  
**Blueprint Reference**: `LAYER-03` Section `3.1` (`lines 74–98`)

1. Run `pnpm --filter @panoptesh/db add pg && pnpm --filter @panoptesh/db add -D @types/pg` (hardlinked from central PNPM store).
2. Create `packages/db/src/pg-pool-driver.ts` implementing `PostgresPoolSqlDriver` (conforming to `DatabaseQueryClient` from `tenant-rls-repository.ts` and `SqlQueryDriver` from `read-replica.ts`):
   - Maintain a shared `pg.Pool` (`max: 20`, `idleTimeoutMillis: 15000`) connected to `process.env.DATABASE_URL ?? 'postgresql://postgres@localhost:5432/panoptesh_test'`.
   - Implement `query<T>(sql: string, params?: readonly unknown[]): Promise<{ rows: readonly T[]; rowCount: number }>` and `withTenantTransaction<R>(tenantUuid: string, fn: (client: DatabaseQueryClient) => Promise<R>): Promise<R>` using `BEGIN`, `SELECT set_config('app.current_tenant_id', $1, true)`, and `COMMIT` / `ROLLBACK`.
   - Export `getSharedPostgresPoolDriver()` and `closeSharedPostgresPoolDriver()` from `packages/db/src/pg-pool-driver.ts` and re-export them from `packages/db/src/index.ts`.

---

### Task 3.2 — Overhaul `LivePostgresWriteThroughAdapter`: Remove `GRANT ... TO PUBLIC`, Remove `DELETE FROM panoptesh_runtime.relational_*`, Persist All 31 Collections & Upsert Canonical `public.*` Tables
**Target File**: [`packages/db/src/live-postgres-write-through-adapter.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts) (`1,871 lines`)  
**Blueprint Reference**: `LAYER-03` Section `2` (`lines 25–69`) & Section `3.1` (`lines 74–98`) & Section `3.3` (`lines 129–133`)

1. Read `packages/db/src/live-postgres-write-through-adapter.ts` across all sections (`lines 1–1871`).
2. **Remove `PUBLIC` Grants (`lines 268, 450–451`)**:
   - Delete `GRANT USAGE, CREATE ON SCHEMA panoptesh_runtime TO PUBLIC;` (`line 268`) and `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC;` (`line 450`).
   - Add `DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_copilot_ro') THEN REVOKE ALL ON SCHEMA panoptesh_runtime FROM ai_copilot_ro; END IF; END $$;`.
3. **Remove All 10 `DELETE FROM panoptesh_runtime.relational_*` Statements (`lines 708–1131`)**:
   - Replace every `DELETE FROM panoptesh_runtime.relational_* WHERE tenant_id = ...` with `INSERT INTO panoptesh_runtime.relational_* (...) VALUES (...) ON CONFLICT (...) DO UPDATE SET ...`.
   - Verify `grep -c "DELETE FROM panoptesh_runtime.relational_" packages/db/src/live-postgres-write-through-adapter.ts` equals `0`.
4. **Extend `RuntimeTenantSnapshotEnvelope` (`lines 34–68`) to All 31+ Operational Collections**:
   - Add all missing operational collections (`checkedInStays`, `queueRooms`, `postedLineItems`, `folioRoutingRules`, `depositLedgerEntries`, `arInvoices`, `ratePlans`, `b2bContracts`, `crsAllotmentBlocks`, `banquetBeoOrders`, `conciergeValetLogs`, `cmmsWorkOrders`, `preventiveMaintenanceLogs`, `familyBathSuites`, `ftrDossiers`, `recreationKidsClubLogs`, `wmsStockLots`, `procurementPurchaseOrders`, `senetNotes`, `aidatAssessments`, `generalAssemblyBallots`, `hrShiftsAndPdks`, `nightAuditDiscrepancies`, `nightAuditDueIns`, `nightAuditDueOuts`, `nightAuditRateVariances`, `securityMusterRolls`) to `RuntimeTenantSnapshotEnvelope`.
5. **Write Direct Canonical `public.*` Relational Upserts (`buildCanonicalPublicTablesUpsertSql`) with ZERO `EXCEPTION WHEN OTHERS`**:
   - Using deterministic UUID v5-style mapping (via `toDeterministicUuid(namespace, businessCode)`) for non-UUID business IDs (`'default-tenant'`, `'RM-101'`, `'RES-1001'`, `'FOL-001'`, etc.), emit valid, FK-ordered `INSERT INTO public.<table_name> (...) VALUES (...) ON CONFLICT (...) DO UPDATE SET ...` statements for the canonical `public.*` tables listed in `LAYER-03` Section 2 (`public.tenant_organization` / `public.resort_property`, `public.legal_entity_vkn`, `public.building_block`, `public.room_category_type`, `public.physical_unit`, `public.guest_golden_profile`, `public.rate_plan_master`, `public.booking_reservation`, `public.in_house_stay_session`, `public.guest_folio_account`, `public.folio_ledger_posting`, `public.pos_check_header`, `public.hk_cleaning_task`, `public.spa_appointment_booking`, `public.timeshare_contract_deed`, `public.transactional_outbox_event`, etc. — **verify the exact model names in `packages/db/prisma/schema.prisma` before writing each SQL statement!**).
   - **CRITICAL CHECK**: Double-check `packages/db/prisma/schema.prisma` for every table name and column name you write in `buildCanonicalPublicTablesUpsertSql` so that every `INSERT ... ON CONFLICT DO UPDATE` succeeds against `panoptesh_test` with **zero** `EXCEPTION WHEN OTHERS` wrappers!
6. **Live Hydration from Canonical `public.*` Tables on `loadTenantSnapshot(tenantId)`**:
   - When loading a tenant snapshot from PostgreSQL, query the canonical `public.*` tables (`physical_unit`, `booking_reservation`, `guest_folio_account`, `transactional_outbox_event`, etc.) and overlay any updated scalar columns (`hk_status` / `occupancy_status`, `status`, `balance_minor`, `delivery_status`) onto the restored snapshot so direct SQL updates to `public.*` are immediately visible in `/api/live-state`.

---

### Task 3.3 — Fix the `/trpc/*` & `/rpc/*` Double-Mutation Bug (`domain-router-handlers.ts:146`, `domain-routers.ts:1227`, `router-state-synchronizer.ts`, `persistent-router-bridge.ts:1946`)
**Target Files**:
- [`apps/edge-api-server/src/routers/domain-router-handlers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts) (`Lines 120–155`)
- [`apps/edge-api-server/src/routers/domain-routers.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-routers.ts) (`Lines 1220–1240`)
- [`apps/edge-api-server/src/state/router-state-synchronizer.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/state/router-state-synchronizer.ts)
- [`apps/edge-api-server/src/persistence/persistent-router-bridge.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/persistence/persistent-router-bridge.ts) (`Lines 1935–1970`)  
**Blueprint Reference**: `LAYER-03` Section `3.2` (`lines 101–126`)

1. Read `apps/edge-api-server/src/routers/domain-router-handlers.ts` (`lines 115–160`), `apps/edge-api-server/src/routers/domain-routers.ts` (`lines 1215–1245`), `apps/edge-api-server/src/state/router-state-synchronizer.ts` (`lines 1–160`), and `apps/edge-api-server/src/persistence/persistent-router-bridge.ts` (`lines 1930–1975`).
2. In `apps/edge-api-server/src/routers/domain-routers.ts:1227–1234`:
   - Ensure `request.ctx` passed to `handler(request.input, request.ctx)` always includes `tenantId: request.ctx.actor?.tenantId ?? request.ctx.tenantId ?? 'default-tenant'` and `rpcId: request.rpcId`.
3. In `apps/edge-api-server/src/state/router-state-synchronizer.ts`:
   - Add `private readonly executedRpcIds = new Set<string>();` (cleared on `reset()`).
   - In `synchronizeExecution(envelope)`, if `envelope.rpcId` is present and `this.executedRpcIds.has(envelope.rpcId)`, return `this.getSnapshot()` immediately without incrementing `this.state.liveStateRevision` or re-applying the mutation! Otherwise add `envelope.rpcId` to `this.executedRpcIds`.
4. In `apps/edge-api-server/src/routers/domain-router-handlers.ts:146` & `apps/edge-api-server/src/persistence/persistent-router-bridge.ts:1946`:
   - Ensure `baseEnvelope()` and `PersistentRouterBridge.executeWithPersistence()` use the same resolved `tenantId` and `rpcId` so `synchronizeExecution` runs **at most once per request**, incrementing `liveStateRevision` by **`+1` (never `+2`)** and never polluting `'default-tenant'` when a specific `tenantId` is targeted.

---

### Task 3.4 — Unify the 3-Way Default `tenantId` Split-Brain & Persist All Gateway Routes in `http-rpc-gateway.ts`
**Target File**: [`apps/edge-api-server/src/http-rpc-gateway.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts) (`Lines 1650–2000, 4476–4592, 5070–5208, 6305–6330, 6505–6590, 7327–8059`)  
**Blueprint Reference**: `LAYER-03` Section `3.2` (`lines 123–126`) & Section `3.3` (`lines 129–133`)

1. Read `apps/edge-api-server/src/http-rpc-gateway.ts` around lines `1650–2000`, `6305–6330`, and `6505–6590`.
2. Unify the default `tenantId` resolution helper across `handleLiveState`, `handleScreenAction`, `handleTrpc`, and `handleReport` so that when no explicit `x-tenant-id` header, query `tenantId`, or body `tenantId` is provided, all routes resolve to `'default-tenant'` (and when explicit tenant IDs like `'TENANT-NARVEN-01'` or `'TENANT-B'` are provided, they remain strictly isolated).
3. Update `buildTenantSnapshotEnvelope(tenantId)` (`lines 1655–1717`) and `restoreTenantStateFromPostgres(tenantId)` (`lines 1835–1990`) to serialize and restore all **31+ operational collections** on `RouterStateSynchronizer`.
4. Ensure `handleWorkflow` (`lines 7538–8059`), `handleSaga` (`lines 7327–7533`), `handleOfflineRoute` (`lines 5070–5208`), and `handleCutoverRoute` (`lines 4476–4592`) trigger `scheduleAsyncTenantWriteThrough(tenantId)`.

---

### Task 3.5 — Fix Offline HLC Sync Replay Duplication, Conflict Lookup & Mixed-Batch Reconciliation
**Target Files**:
- [`apps/edge-api-server/src/offline/wan-partition-sync-controller.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/offline/wan-partition-sync-controller.ts) (`Lines 275–465`)
- [`apps/edge-api-server/src/offline/offline-downtime-pack.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/offline/offline-downtime-pack.ts) (`Lines 180–255`)  
**Blueprint Reference**: `LAYER-03` Section `3.4` (`lines 136–167`)

1. Read `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts` (`lines 275–465`).
   - Prevent already-synced (`status === 'SYNCED_APPLIED'`) `FINANCIAL_POSTING` mutations from being re-appended to `liveFolios` or `livePostedLineItems` when `reconcilePartitionOnReconnect` is called multiple times.
   - Update `liveFolio.balanceTry` using `Money` arithmetic whenever a new offline `FINANCIAL_POSTING` line is applied.
   - At lines `456–458` (`resolveConflict`), when an explicit `conflictId` is supplied and not found in `this.state.unresolvedConflicts`, do NOT fall back to `this.state.unresolvedConflicts.find((c) => !c.resolvedByOperator)` — return a `404` / `CONFLICT_NOT_FOUND` error or `resolved: false`.
2. Read `apps/edge-api-server/src/offline/offline-downtime-pack.ts` (`lines 180–255`).
   - Add `compareHlcStrings(a: string, b: string): number` that compares HLC timestamps by `(wallTimeMs, logicalCounter, nodeId)` numerically instead of raw string `.localeCompare()`.
   - Group mutations by `${entityId}::${mutationType}` instead of `entityId` alone so mixed batches containing both `FINANCIAL_POSTING` and `INVENTORY_LOCK` on the same `entityId` reconcile each mutation type according to its own CRDT/concurrency rule.

---

### Task 3.6 — Compress `widgetPayloadsZstd` & Fix `cmms_engineering_work_order` Target Table in `godview-flight-recorder.ts`
**Target File**: [`apps/edge-api-server/src/godview/godview-flight-recorder.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/godview/godview-flight-recorder.ts) (`Lines 280–305, 455–485`)  
**Blueprint Reference**: `LAYER-03` Section `3.5` (`lines 170–182`)

1. Read `apps/edge-api-server/src/godview/godview-flight-recorder.ts` (`lines 275–310` and `450–495`).
2. At line `289`, compress `canonicalizeJson(fullWidgets)` with `zlib.gzipSync(Buffer.from(canonicalizeJson(fullWidgets), 'utf8')).toString('base64')` and export `decompressGodViewWidgetPayloads(compressedB64: string)`.
3. At line `465`, change `targetTable: 'work_order_dispatch'` to `targetTable: 'cmms_engineering_work_order'`, and push the created work order into `getRouterStateSynchronizer().state.liveCmmsTickets`.

---

## 4. Mandatory Sprint 03 Exit Gate & Verification Commands

Before concluding Sprint 03, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Verify forbidden SQL patterns are 0 in live-postgres-write-through-adapter.ts
! grep -n "DELETE FROM panoptesh_runtime.relational_" packages/db/src/live-postgres-write-through-adapter.ts
! grep -n "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC" packages/db/src/live-postgres-write-through-adapter.ts
! grep -n "EXCEPTION WHEN OTHERS" packages/db/src/live-postgres-write-through-adapter.ts

# 2. Build @panoptesh/db and Typecheck full workspace
pnpm --filter @panoptesh/db build
pnpm typecheck

# 3. Run Architecture, DB Enforcement & Edge API Zero-Trust Suites
pnpm vitest run tests/arch/arch.test.ts tests/db_enforcement.test.ts tests/edge_api_and_Zero_trust.test.ts
```

### Sprint 03 Completion Checklist (All 6 Must Be Verified)
- [ ] `packages/db/src/pg-pool-driver.ts` is implemented, exported, and passes `pnpm typecheck`.
- [ ] Zero `DELETE FROM panoptesh_runtime.relational_*`, zero `GRANT ... TO PUBLIC`, and zero `EXCEPTION WHEN OTHERS` remain in `packages/db/src/live-postgres-write-through-adapter.ts`.
- [ ] Every `/trpc/*` mutation increments `liveStateRevision` by **1** (never 2).
- [ ] Flushing tenant state to PostgreSQL populates canonical `public.*` tables (`physical_unit`, `booking_reservation`, `guest_folio_account`, `transactional_outbox_event`, etc.) with `COUNT(*) > 0`.
- [ ] Flushing all 31 collections, resetting in-memory state (`resetAllLiveRouterState()`), and restoring from PostgreSQL restores all 31 collections with 100% fidelity.
- [ ] `tests/db_enforcement.test.ts` and `tests/edge_api_and_Zero_trust.test.ts` pass with 0 errors.
