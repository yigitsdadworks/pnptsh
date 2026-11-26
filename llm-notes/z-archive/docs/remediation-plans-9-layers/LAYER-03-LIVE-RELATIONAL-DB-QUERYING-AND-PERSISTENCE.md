# Layer 3 Deep-Dive Zero-Context Remediation Plan (Source-Verified & Carbon-Hardened v2) — Live Relational DB Querying & Persistence Architecture (`packages/db/src/pg-pool-driver.ts`, `packages/db/src/live-postgres-write-through-adapter.ts`, `apps/edge-api-server/src/state/*`, `apps/edge-api-server/src/persistence/*`, `apps/edge-api-server/src/routers/domain-router-handlers.ts`, `apps/edge-api-server/src/offline/*`, `apps/edge-api-server/src/godview/*`, `apps/edge-api-server/src/http-rpc-gateway.ts`)

- **Baseline Blind Carbon Score (`261118`)**: `12%–18% Complete / 82%–88% Missing`
- **Target Post-Remediation Score**: `100% Complete / 0% Split-Brain Stores, Double Mutations, `psql` Process Forks, `EXCEPTION WHEN OTHERS` Swallowing, or Empty Canonical `public.*` Tables`
- **Audit Sources**:
  - [out-redteam/261118-carbon-blind-completeness-and-fake-audit.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261118-carbon-blind-completeness-and-fake-audit.md) (Section 1 Row 3, Section 2.A Items 1–2, Section 4 Item 2)
  - [out-redteam/261120-carbon-9-layer-remediation-plans-review.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261120-carbon-9-layer-remediation-plans-review.md) (`Layer 3 Review`, lines `183–239` from resumed Carbon session `0faa5943-701c-4e21-ae70-4b2bd3dcb8d4`)
- **Zero-Context Purpose**: Every file path, line count, line number, SQL table name, and verbatim broken code block in this document has been verified directly against `packages/db/src/live-postgres-write-through-adapter.ts` (`1,871 lines`), `packages/db/prisma/schema.prisma` (`3,912 lines`), `apps/edge-api-server/src/routers/domain-router-handlers.ts` (`2,743 lines`), `apps/edge-api-server/src/persistence/persistent-router-bridge.ts` (`2,063 lines`), `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts` (`501 lines`), `apps/edge-api-server/src/offline/offline-downtime-pack.ts` (`298 lines`), `apps/edge-api-server/src/godview/godview-flight-recorder.ts` (`503 lines`), and `apps/edge-api-server/src/http-rpc-gateway.ts` (`8,063 lines`).

---

## 1. Complete Source-Verified File Inventory & Ownership Map for Layer 3

| # | Absolute File Path (Exact Line Count) | Verified Defect Inventory & Required Remediation Scope |
| :-: | :--- | :--- |
| **3.1** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/pg-pool-driver.ts` *(New)* & `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/tenant-rls-repository.ts` (`1,763 lines`) | Currently **zero** `pg` (`pg.Pool`) driver is wired at runtime; `PanopteshOperationalRepository` (`tenant-rls-repository.ts:1372–1763`) is never instantiated against PostgreSQL by `apps/edge-api-server`. Install `pg` and `@types/pg` in `@panoptesh/db` (hardlinked from central PNPM store), implement `PostgresPoolSqlDriver` (`DatabaseQueryClient` with interactive `BEGIN ... SET LOCAL app.current_tenant_id = $1; ... COMMIT / ROLLBACK` transactions), and instantiate a shared pool for `PanopteshOperationalRepository` and `LivePostgresWriteThroughAdapter`. |
| **3.2** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts` (`1,871 lines`) | 1. **Spawns OS `psql` Processes (`L153–223`)**: `executePsql` (`L153`) and `executePsqlAsync` (`L183`) fork `/usr/bin/psql` via `execFileSync` / `execFile` on every mutation.<br>2. **Grants `ALL PRIVILEGES ... TO PUBLIC` on `panoptesh_runtime` (`L268, 450–451`)**: Allows restricted roles (`ai_copilot_ro`) to bypass RLS and read unmasked JSONB dumps.<br>3. **Full-Table `DELETE` Wipes (`L708–1131`) & Empty Canonical `public.*` Tables (`L10–22`)**: Runs `DELETE FROM panoptesh_runtime.relational_*` across `relational_units`, `relational_reservations`, `relational_stays`, `relational_folios`, `relational_pos_checks`, `relational_kds_tickets`, `relational_hk_tasks`, `relational_spa_appointments`, `relational_devremulk_contracts`, and `relational_outbox_events` (`L307–445`) while leaving the 153 canonical `public.*` tables empty.<br>4. **Drops 20 of 31 Operational Collections (`L34–68`)**: Only serializes 11 collections. |
| **3.3** | `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/routers/domain-router-handlers.ts` (`2,743 lines`), `domain-routers.ts` (`1,353 lines`), & `persistence/persistent-router-bridge.ts` (`2,063 lines`) | **The True `/trpc/*` Double-Mutation Bug**:<br>1. First mutation happens inside **`baseEnvelope()` at `apps/edge-api-server/src/routers/domain-router-handlers.ts:146`** (`return synchronizeRouterProcedureExecution(ctx, input, baseResp);`), called from `DomainRouterEngine.dispatch` (`domain-routers.ts:1227–1234`) where **`ctx` has NO `rpcId` and NO `tenantId`**—so `baseEnvelope()` mutates `'default-tenant'` first!<br>2. Second mutation happens at **`apps/edge-api-server/src/persistence/persistent-router-bridge.ts:1946`**, which calls `synchronizer.synchronizeExecution()` a second time against `'TENANT-NARVEN-01'`!<br>Remove `synchronizeRouterProcedureExecution` from `baseEnvelope()` (`domain-router-handlers.ts:146`) or pass `tenantId` + `rpcId` into `ctx` and deduplicate via `executedRpcIds: Set<string>` in `RouterStateSynchronizer.synchronizeExecution()`. |
| **3.4** | `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts` (`8,063 lines`) | 1. **3-Way Default `tenantId` Split-Brain**: Lines `1724, 2452, 3155` default `tenantId` to `'default-tenant'`; line `6310` (`handleTrpc`) defaults to `'TENANT-NARVEN-01'`; line `6509` (`handleReport`) defaults to `'tenant-resort-01'`.<br>2. **Untrusted Report State Override (`L6572–6580`)** & **Swallowed Persistence Errors (`L1744` `.catch(() => {})`)**.<br>3. **Unpersisted Gateway Routes**: `handleWorkflow` (`L7538–8059`), `handleSaga` (`L7327–7533`), `handleOfflineRoute` (`L5070–5208`), and `handleCutoverRoute` (`L4476–4592`). |
| **3.5** | `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/offline/wan-partition-sync-controller.ts` (`501 lines`) & `offline-downtime-pack.ts` (`298 lines`) | 1. **Replay Duplication Bug (`wan-partition-sync-controller.ts:280–286`)**: When `pendingEdgeMutations.length === 0`, falls back to `this.state.queuedOfflineMutations` (`L286`), re-appending already-synced `FINANCIAL_POSTING` lines onto `liveFolios` (`L379–383`) without updating folio balance!<br>2. **Blind Conflict Resolution Fallback (`wan-partition-sync-controller.ts:456–458`)**: Falls back to `this.state.unresolvedConflicts.find((c) => !c.resolvedByOperator)` when `conflictId` is not found.<br>3. **Mixed-Mutation Batch Bug & String `localeCompare` HLC (`offline-downtime-pack.ts:214–231`)**: `const sample = edgeList[0] ?? cloudList[0]` (`L214`) checks only the first item's `mutationType` per `entityId` instead of grouping by `(entityId, mutationType)`, and uses string `.localeCompare()` (`L221, 229`) instead of structured `(wallTimeMs, logicalCounter, nodeId)` HLC comparison. |
| **3.6** | `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/godview/godview-flight-recorder.ts` (`503 lines`) | 1. **Uncompressed JSON in `widgetPayloadsZstd` (`L289`)**: Stores `canonicalizeJson(fullWidgets)` plain text in `widgetPayloadsZstd`.<br>2. **Wrong Target Table Name (`L465`)**: `executeGodViewEntityAction` (`WORK_ORDER_DISPATCH`) returns `targetTable: 'work_order_dispatch'` instead of canonical `'cmms_engineering_work_order'` (`schema.prisma:3553`). |

---

## 2. Exact Canonical `public.*` Table Name Mapping (100% Verified Against `packages/db/prisma/schema.prisma`)

> [!CAUTION]
> Every SQL query or upsert targeting `public.*` in Layer 3 MUST use the **exact verified table names** from `packages/db/prisma/schema.prisma` below, and **NEVER wrap canonical `public.*` writes in `EXCEPTION WHEN OTHERS THEN`**!

| Domain Entity | FORBIDDEN / Non-Existent Name | EXACT Verified `public.*` Table Name (`schema.prisma` Line #) | Primary Key Column(s) |
| :--- | :--- | :--- | :--- |
| Tenant / Campus | `public.tenant` | **`public.resort_tenant_campus`** (`L25`) | `tenant_id` (`@db.Uuid`) |
| Legal Entity Seller VKN | `public.legal_entity_seller_vkn` | **`public.legal_entity_vkn`** (`L194`) | `seller_vkn_id` (`@db.Uuid`) |
| Profit Center / Facility | `public.pos_outlet` | **`public.profit_center_facility`** (`L255`) | `profit_center_id` (`@db.Uuid`) |
| Building Block | `public.building_block_master` | **`public.campus_building_block`** (`L805`) | `block_id` (`@db.Uuid`) |
| Room Category / Type | `public.room_category_master` | **`public.unit_category`** (`L827`) | `category_id` (`@db.Uuid`) |
| Physical Room Unit | `public.physical_room_unit` | **`public.physical_unit`** (`L856`) | `unit_id` (`@db.Uuid`) |
| Rate Plan | `public.rate_plan_master` | **`public.rms_rate_plan`** (`L1013`) | `rate_plan_id` (`@db.Uuid`) |
| Golden Guest Profile | `public.guest_golden_profile` | **`public.golden_profile`** (`L1154`) | `profile_id` (`@db.Uuid`) |
| B2B Cari Agency | `public.agency_operator_cari_account` | **`public.b2b_cari_account`** (`L1272`) | `cari_account_id` (`@db.Uuid`) |
| B2B Tour Operator Contract | `public.b2b_allotment_contract` | **`public.b2b_tour_operator_contract`** (`L1304`) | `b2b_contract_id` (`@db.Uuid`) |
| Group Block Master | `public.mice_group_master` | **`public.group_block_master`** (`L1456`) | `group_block_id` (`@db.Uuid`) |
| Banquet Event Order | `public.banquet_beo` | **`public.banquet_event_order_beo`** (`L1517`) | `beo_id` (`@db.Uuid`) |
| Reservation Master | `public.reservation` | **`public.reservation_master`** (`L1565`) | `reservation_id` (`@db.Uuid`) |
| Stay Occupant | `public.stay_occupant` | **`public.reservation_stay_occupant`** (`L1620`) | `stay_id` (`@db.Uuid`) |
| Folio Window | `public.folio` | **`public.folio_window`** (`L1715`) | `folio_window_id` (`@db.Uuid`) |
| Folio Routing Rule | `public.folio_routing` | **`public.folio_routing_rule`** (`L1750`) | `routing_rule_id` (`@db.Uuid`) |
| Folio Ledger Entry | `public.folio_routing_transaction` | **`public.folio_ledger_entry`** (`L1774`) | `(entry_id, posting_ts)` |
| Night Audit Run Log | `public.night_audit_runs` | **`public.night_audit_run_log`** (`L1866`) | `audit_run_id` (`@db.Uuid`) |
| City Ledger AR Settlement | `public.city_ledger_ar_invoice` | **`public.city_ledger_ar_settlement`** (`L2076`) | `ar_settlement_id` (`@db.Uuid`) |
| Transactional Outbox | `public.outbox_event` | **`public.integration_transactional_outbox`** (`L2167`) | `outbox_id` (`@db.Uuid`) |
| Devremülk Deed Contract | `public.ts_deed_contract` | **`public.timeshare_deed_contract`** (`L2275`) | `ts_contract_id` (`@db.Uuid`) |
| Promissory Note (Senet) | `public.ts_promissory_note_senet` | **`public.promissory_senet_note`** (`L2345`) | `senet_id` (`@db.Uuid`) |
| HOA Aidat Installment | `public.ts_annual_dues_aidat` | **`public.hoa_aidat_installment_accrual`** (`L2458`) | `aidat_accrual_id` (`@db.Uuid`) |
| HOA General Assembly Vote | `public.assembly_ballot` | **`public.hoa_assembly_resolution_vote`** (`L2552`) | `vote_id` (`@db.Uuid`) |
| WMS Depot Physical Lot | `public.wms_stock_lot` | **`public.wms_depot_physical_lot`** (`L2624`) | `lot_id` (`@db.Uuid`) |
| POS Menu PLU Item | `public.pos_menu_item` | **`public.pos_menu_plu_item`** (`L2731`) | `plu_item_id` (`@db.Uuid`) |
| POS Check Header | `public.pos_check` | **`public.pos_check_header`** (`L2808`) | `pos_check_id` (`@db.Uuid`) |
| POS Check Line | `public.pos_check_line_item` | **`public.pos_check_line`** (`L2846`) | `check_line_id` (`@db.Uuid`) |
| POS KDS Ticket State | `public.kds_ticket` | **`public.pos_kds_ticket_state`** (`L2879`) | `check_line_id` (`@db.Uuid`) |
| WMS Purchase Order | `public.procurement_purchase_order` | **`public.wms_purchase_order`** (`L2987`) | `po_id` (`@db.Uuid`) |
| Spa Appointment Booking | `public.spa_appointment_slot` | **`public.spa_appointment_booking`** (`L3188`) | `spa_booking_id` (`@db.Uuid`) |
| Health Tourism 13/l Dossier | `public.ftr_clinical_dossier` | **`public.health_tourism_exemption_dossier`** (`L3363`) | `dossier_id` (`@db.Uuid`) |
| Kids Club Custody Session | `public.kids_club_log` | **`public.kids_club_custody_session`** (`L3410`) | `custody_session_id` (`@db.Uuid`) |
| Housekeeping Cleaning Task | `public.hk_clean_task` | **`public.hk_room_cleaning_task`** (`L3476`) | `hk_task_id` (`@db.Uuid`) |
| CMMS Engineering Work Order | `public.cmms_work_order` | **`public.cmms_engineering_work_order`** (`L3553`) | `work_order_id` (`@db.Uuid`) |
| Engineering Legionella Log | `public.cmms_preventive_maintenance_plan` | **`public.engineering_legionella_and_energy_log`** (`L3581`) | `eng_log_id` (`@db.Uuid`) |
| HR Shift Roster Assignment | `public.hr_shift` | **`public.hr_shift_roster_assignment`** (`L3804`) | `roster_id` (`@db.Uuid`) |

---

## 3. Defect-by-Defect Source Code Inspection & Exact Replacement Implementations

### 3.1 Defect 3.1 — Wiring `pg.Pool` (`PostgresPoolSqlDriver`) & Retiring `execFile('psql')`, `GRANT ... TO PUBLIC`, and `DELETE FROM panoptesh_runtime.relational_*` (`packages/db/src/live-postgres-write-through-adapter.ts`)

#### Verbatim Broken Code on Disk (`packages/db/src/live-postgres-write-through-adapter.ts:153–223, 268, 450–451, 708–710`):
```ts
  private executePsql(sql: string): string {
    return execFileSync(this.psqlBin, ['-h', this.host, '-p', this.port, '-d', this.database, ...], ...);
  }
...
      CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;
      GRANT USAGE, CREATE ON SCHEMA panoptesh_runtime TO PUBLIC;
...
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC;
...
      DELETE FROM panoptesh_runtime.relational_units WHERE tenant_id = '${safeTenantId}';
```

#### Exact Replacement Code to Implement:
1. Add `pg` and `@types/pg` to `packages/db/package.json` (`pnpm --filter @panoptesh/db add pg && pnpm --filter @panoptesh/db add -D @types/pg`).
2. Create [`packages/db/src/pg-pool-driver.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/pg-pool-driver.ts) implementing `DatabaseQueryClient` from `packages/db/src/read-replica.ts` / `tenant-rls-repository.ts` using `new Pool({ host, port, database, user, max: 20 })`.
3. In `packages/db/src/live-postgres-write-through-adapter.ts`:
   - Remove `GRANT USAGE, CREATE ON SCHEMA panoptesh_runtime TO PUBLIC;` (`line 268`) and `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC;` (`line 450`), adding `REVOKE ALL ON SCHEMA panoptesh_runtime FROM PUBLIC, ai_copilot_ro;`.
   - Replace all 10 `DELETE FROM panoptesh_runtime.relational_* WHERE tenant_id = ...` statements (`lines 708–1131`) with `INSERT INTO ... ON CONFLICT (...) DO UPDATE SET ...` upserts.
   - Add **`buildCanonicalPublicTablesUpsertSql(envelope)`** that upserts directly into the canonical `public.*` tables from Section 2 (`public.resort_tenant_campus`, `public.legal_entity_vkn`, `public.campus_building_block`, `public.unit_category`, `public.physical_unit`, `public.golden_profile`, `public.rms_rate_plan`, `public.reservation_master`, `public.reservation_stay_occupant`, `public.folio_window`, `public.folio_ledger_entry`, `public.pos_check_header`, `public.pos_kds_ticket_state`, `public.hk_room_cleaning_task`, `public.spa_appointment_booking`, `public.timeshare_deed_contract`, `public.promissory_senet_note`, `public.integration_transactional_outbox`, `public.night_audit_run_log`) **with ZERO `EXCEPTION WHEN OTHERS` block**!
   - When `restoreTenantStateFromPostgres()` runs, hydrate scalar mutations (`hk_condition_status`, `fo_occupancy_status` from `public.physical_unit`, `reservation_status`, `assigned_unit_id` from `public.reservation_master`, `delivery_status` from `public.integration_transactional_outbox`) directly from `public.*` so external SQL updates are immediately reflected in `/api/live-state`!

---

### 3.2 Defect 3.2 — Eliminating the `baseEnvelope()` Ghost Mutation (`apps/edge-api-server/src/routers/domain-router-handlers.ts:146`) & 3-Way `tenantId` Split-Brain (`http-rpc-gateway.ts`)

#### Verbatim Broken Code on Disk (`apps/edge-api-server/src/routers/domain-router-handlers.ts:124–147` & `persistence/persistent-router-bridge.ts:1946`):
```ts
function baseEnvelope(
  ctx: RpcExecutionContext,
  input: Record<string, unknown>,
  domainResult: Record<string, unknown>,
  topLevelFields: Record<string, unknown> = {},
): Record<string, unknown> {
  ...
  return synchronizeRouterProcedureExecution(ctx, input, baseResp); // <-- Line 146: Mutates 'default-tenant' with no rpcId!
}
```
And then `apps/edge-api-server/src/persistence/persistent-router-bridge.ts:1946` calls `synchronizer.synchronizeExecution(...)` a **second time**!

#### Exact Replacement Code to Implement:
1. In `apps/edge-api-server/src/routers/domain-routers.ts:1227–1234`, pass `tenantId: request.ctx.actor.tenantId` and `rpcId: request.rpcId` on `ctx` when invoking the handler.
2. In `apps/edge-api-server/src/state/router-state-synchronizer.ts` (`synchronizeExecution`):
   - Maintain `private readonly executedRpcIds = new Set<string>();`.
   - If `envelope.rpcId && this.executedRpcIds.has(envelope.rpcId)`, return `this.getSnapshot()` immediately without re-executing!
   - In `apps/edge-api-server/src/persistence/persistent-router-bridge.ts:1943–1962`, pass the exact `rpcId` into `synchronizer.synchronizeExecution()` (or skip the second call when `baseEnvelope` already synchronized for that `tenantId`), guaranteeing that every `/trpc/*` or `/rpc/*` call increments `liveStateRevision` by **exactly `+1` (never `+2`)** and mutates only the target `tenantId`!
3. In `apps/edge-api-server/src/http-rpc-gateway.ts` (`lines 1724, 2452, 3155, 6310, 6509`):
   - Change the fallback default `tenantId` in `handleTrpc` (`line 6310`) and `handleReport` (`line 6509`) when no explicit `x-tenant-id` header, query param, or body `tenantId` is passed to `'default-tenant'` (and mirror/alias default Narven keys when un-isolated), while keeping explicit multi-tenant test IDs (`'TENANT-NARVEN-01'` vs `'TENANT-OTHER-02'`) strictly isolated.
   - Persist `handleWorkflow` (`lines 7538–8059`), `handleSaga` (`lines 7327–7533`), `handleOfflineRoute` (`lines 5070–5208`), and `handleCutoverRoute` (`lines 4476–4592`) via `scheduleAsyncTenantWriteThrough`.

---

### 3.3 Defect 3.3 — Complete 31-Collection Serialization & Hydration (`live-postgres-write-through-adapter.ts` & `http-rpc-gateway.ts`)

Extend `RuntimeTenantSnapshotEnvelope` (`packages/db/src/live-postgres-write-through-adapter.ts:34–68`), `buildTenantSnapshotEnvelope()` (`http-rpc-gateway.ts:1655–1717`), and `restoreTenantStateFromPostgres()` (`http-rpc-gateway.ts:1835–1990`) to persist and restore all **31 operational collections**:
`rooms`, `reservations`, `checkedInStays`, `queueRooms`, `folios`, `postedLineItems`, `folioRoutingRules`, `depositLedgerEntries`, `arInvoices`, `ratePlans`, `b2bContracts`, `crsAllotmentBlocks`, `posChecks`, `kdsTickets`, `banquetBeoOrders`, `hkTasks`, `conciergeValetLogs`, `cmmsWorkOrders`, `preventiveMaintenanceLogs`, `spaBookings`, `familyBathSuites`, `ftrDossiers`, `recreationKidsClubLogs`, `wmsStockLots`, `procurementPurchaseOrders`, `devremulkContracts`, `senetNotes`, `aidatAssessments`, `generalAssemblyBallots`, `hrShiftsAndPdks`, `outboxEvents`, `nightAuditRuns`, `nightAuditDiscrepancies`, `nightAuditDueIns`, `nightAuditDueOuts`, `nightAuditRateVariances`, and `securityMusterRolls`.

---

### 3.4 Defect 3.4 — Fixing Offline HLC Sync Replay Duplication, Conflict Lookup & Mixed-Batch Reconciliation (`wan-partition-sync-controller.ts` & `offline-downtime-pack.ts`)

#### Verbatim Broken Code on Disk (`apps/edge-api-server/src/offline/wan-partition-sync-controller.ts:280–286, 456–458`):
```ts
    const pendingEdgeMutations = this.state.queuedOfflineMutations.filter(
      (m) => m.status === 'QUEUED_OFFLINE',
    );
    const edgeListToReconcile =
      pendingEdgeMutations.length > 0
        ? pendingEdgeMutations
        : this.state.queuedOfflineMutations; // <-- Line 286: Re-applies already-synced mutations!
...
    const target =
      this.state.unresolvedConflicts.find((c) => c.conflictId === conflictId) ??
      this.state.unresolvedConflicts.find((c) => !c.resolvedByOperator); // <-- Line 458: Resolves wrong conflict!
```
And in `apps/edge-api-server/src/offline/offline-downtime-pack.ts:214–222`:
```ts
      const sample = edgeList[0] ?? cloudList[0];
      if (!sample) continue;
      const mutationType = sample.mutationType; // <-- Ignores mixed mutation types on the same entityId!
```

#### Exact Replacement Code to Implement:
1. In `apps/edge-api-server/src/offline/wan-partition-sync-controller.ts`:
   - At lines `283–286`: only reconcile `pendingEdgeMutations` (unless `cloudConcurrentMutations && cloudConcurrentMutations.length > 0` requires conflict comparison against already-queued items, in which case **skip re-appending any `winning` mutation whose `status === 'SYNCED_APPLIED'` or whose `lineId` is already present in `synchronizer.state.livePostedLineItems`**!).
   - At lines `380–384`: when appending a new `FINANCIAL_POSTING` line to `liveFolio.lineItems`, also update `liveFolio.balanceTry` in `Money` arithmetic.
   - At lines `456–458`: remove `?? this.state.unresolvedConflicts.find((c) => !c.resolvedByOperator)` whenever an explicit non-empty `conflictId` is passed that does not match any conflict!
2. In `apps/edge-api-server/src/offline/offline-downtime-pack.ts`:
   - Add a structured HLC comparator `compareHlcStrings(a: string, b: string): number` that parses `<isoOrWallMs>-<counterHexOrDec>-<nodeId>` tuples numerically instead of raw string `.localeCompare()`.
   - At lines `199–238`, partition `edgeList` and `cloudList` for each `entityId` by `mutationType` (`'FINANCIAL_POSTING'`, `'INVENTORY_LOCK'`, `'PROFILE_PREFERENCE'`) so a mixed batch for the same `entityId` reconciles every `mutationType` group without dropping any mutations.

---

### 3.5 Defect 3.5 — Compressing `widgetPayloadsZstd` & Fixing `cmms_engineering_work_order` in `godview-flight-recorder.ts` (`Lines 289, 465`)

#### Verbatim Broken Code on Disk (`apps/edge-api-server/src/godview/godview-flight-recorder.ts:289, 465`):
```ts
    widgetPayloadsZstd: canonicalizeJson(fullWidgets), // <-- Line 289: Uncompressed JSON string!
...
        targetTable: 'work_order_dispatch', // <-- Line 465: Non-existent table name!
```

#### Exact Replacement Code to Implement in `apps/edge-api-server/src/godview/godview-flight-recorder.ts`:
1. At line `289`: compress `canonicalizeJson(fullWidgets)` using `zlib.gzipSync(Buffer.from(canonicalizeJson(fullWidgets), 'utf8')).toString('base64')` (and export `decompressGodViewWidgetPayloads(compressedB64)`).
2. At line `465`: change `targetTable: 'work_order_dispatch'` to `targetTable: 'cmms_engineering_work_order'` (matching `packages/db/prisma/schema.prisma:3553`), and also append the dispatched work order into `getRouterStateSynchronizer().state.liveCmmsTickets` so GodView 1-click work orders appear immediately in the Engineering CMMS tables!

---

## 4. Layer 3 Verification & Acceptance Gate

```bash
pnpm --filter @panoptesh/db build && pnpm --filter @panoptesh/edge-api-server typecheck && pnpm --filter @panoptesh/db test && pnpm --filter @panoptesh/edge-api-server test && npx vitest run tests/arch/arch.test.ts
```

### Mandatory Zero-Fake Assertions for Layer 3:
1. `grep -c "DELETE FROM panoptesh_runtime.relational_" packages/db/src/live-postgres-write-through-adapter.ts` MUST equal `0`.
2. `grep -c "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC" packages/db/src/live-postgres-write-through-adapter.ts` MUST equal `0`.
3. `grep -c "EXCEPTION WHEN OTHERS" packages/db/src/live-postgres-write-through-adapter.ts` MUST equal `0`.
4. Executing a mutation via `/trpc/*` MUST increment `liveStateRevision` by **1** (never 2!).
5. Flushing tenant state to PostgreSQL MUST populate `public.resort_tenant_campus`, `public.legal_entity_vkn`, `public.campus_building_block`, `public.unit_category`, `public.physical_unit`, `public.golden_profile`, `public.rms_rate_plan`, `public.reservation_master`, `public.folio_window`, `public.folio_ledger_entry`, and `public.integration_transactional_outbox` with `count(*) > 0`.
6. Mutating all 31 collections, flushing to PostgreSQL, resetting RAM (`resetAllLiveRouterState()`), and calling `restoreTenantStateFromPostgres()` MUST restore all 31 collections with 100% fidelity.
