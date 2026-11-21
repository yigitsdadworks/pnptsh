# Sprint 19 (`Wave 63`) — Complete 153-Table Prisma Foreign-Key Graph, Bidirectional Relational PostgreSQL Persistence & Auto Write-Through

**Target Blockers Closed:** Carbon Audit Blocker #1 (Write-only sidecar shadow tables & manual-only flush) & Blocker #2 (~101 models in `schema.prisma` missing `@relation` foreign keys).  
**Concurrency:** Max 2 Hydrogen (`medium` effort) subagents (`Subagent 63-A` and `Subagent 63-B`).

---

## 1. Forbidden Shortcuts & Anti-Hallucination Rules (MANDATORY)

1. **FORBIDDEN:** Leaving `panoptesh_runtime.relational_*` as write-only tables. `loadTenantSnapshotFromPostgres(tenantId)` MUST read from the normalized `panoptesh_runtime.relational_*` tables to reconstruct `rooms`, `reservations`, `folios`, `posChecks`, `hkTasks`, and `outboxEvents` whenever relational rows exist for `tenantId`!
2. **FORBIDDEN:** Leaving `public.reservation_master`, `public.physical_unit`, `public.folio_window`, `public.pos_check_header`, `public.hk_room_cleaning_task`, and `public.integration_transactional_outbox` completely untouched. Add a canonical public-schema mirror/query helper (`syncAndQueryCanonicalPublicTables`) or relational CRUD methods (`upsertRelationalReservationRow`, `upsertRelationalFolioRow`, `queryRelationalReservationsByDateRange`) in `LivePostgresWriteThroughAdapter` so individual relational rows can be inserted, updated, and queried by SQL `WHERE` clauses without rewriting the entire tenant blob.
3. **FORBIDDEN:** Requiring manual `POST /api/persistence/flush-to-postgres` for mutations to reach PostgreSQL. `EdgeHttpRpcGateway` MUST automatically schedule debounced async write-through (`scheduleAsyncTenantWriteThrough`) on every state mutation when `autoWriteThroughPostgres` is enabled.
4. **FORBIDDEN:** Breaking `prisma/schema.prisma` syntax or renaming any of the 153 model names or existing scalar column names. Every new `@relation(...)` field MUST use a distinct relation property name (e.g., `tenant_campus_rel`, `reservation_master_rel`) so scalar column names remain 100% unchanged.
5. **FORBIDDEN:** Any `.toNumber(`, `parseFloat(`, `Number(`, or `Math.round(` in non-test source files (`Arch Rule 6`).

---

## 2. Subagent 63-A Specification (`packages/db/prisma/schema.prisma` & `packages/db/src/__tests__/`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma`
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/__tests__/live-postgres-write-through-adapter.test.ts` (schema relation assertions only)

### Step-by-Step Implementation Instructions
1. Inspect all 153 models in `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma` (currently 52 `@relation` lines).
2. Every tenant-scoped model in `schema.prisma` (Sections 1–14) that has a `tenant_id String @db.Uuid` scalar column and does not yet have a `@relation` to `resort_tenant_campus` MUST be given an explicit Prisma relation:
   ```prisma
   tenant_campus resort_tenant_campus @relation("<ModelName>ToTenant", fields: [tenant_id], references: [tenant_id], onDelete: Cascade)
   ```
   and the corresponding inverse array field MUST be added inside `model resort_tenant_campus`:
   ```prisma
   <model_name>_list <model_name>[] @relation("<ModelName>ToTenant")
   ```
3. In addition to tenant foreign keys, add explicit domain parent-child `@relation` declarations across all remaining unlinked domain pairs in `schema.prisma` where scalar UUID columns match parent `@id` columns (`@db.Uuid`), including:
   - Section 2/3 Inventory & Rates: `unit_lock_off_edge` -> `physical_unit`, `unit_inventory_day_lock` -> `physical_unit`, `rate_plan_master` -> `rate_season_calendar` / `rate_daily_hurdle_matrix`.
   - Section 4/5 Front Office & Folios: `queue_room_priority_entry` -> `reservation_master`, `folio_routing_rule` -> `folio_window`, `folio_tax_waterfall_breakdown` -> `folio_ledger_entry`.
   - Section 7/8 Spa, Medical & Recreation: `spa_treatment_catalog` -> `spa_appointment_booking`, `ftr_clinical_prescription` -> `ftr_cure_session_log`, `kids_club_custody_session` -> `golden_profile`.
   - Section 10/11 F&B, POS & WMS: `wms_stock_movement_ledger` -> `wms_sku_master` & `wms_depot_location`, `butchery_carcass_yield_test` -> `wms_sku_master`.
   - Section 12/13 Housekeeping, CMMS, HR & Security: `cmms_maintenance_work_order` -> `cmms_engineering_asset`, `iam_role_permission_grant` -> `iam_staff_user`.
4. **Target Metric:** Total `@relation(` count in `packages/db/prisma/schema.prisma` MUST be **>= 135** across the 153 models, and every `@relation` MUST have a matching inverse relation field on the referenced model with matching `@relation("...")` name and matching field types (`@db.Uuid` to `@db.Uuid`).
5. **Verification Gate for Subagent 63-A:**
   - Write a structural validator test in `packages/db/src/__tests__/live-postgres-write-through-adapter.test.ts` that parses `schema.prisma`, verifies `modelCount === 153`, verifies `relationCount >= 135`, and verifies that every `@relation("Name", fields: [fk], references: [pk])` references an existing model and field of identical scalar type.

---

## 3. Subagent 63-B Specification (`packages/db/src/live-postgres-write-through-adapter.ts` & `apps/edge-api-server/src/http-rpc-gateway.ts`)

### Strict File Ownership
- `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/http-rpc-gateway.ts`
- `/Users/yigithurulas/Desktop/panoptes-hotel/apps/edge-api-server/src/__tests__/live-router-execution.test.ts`

### Step-by-Step Implementation Instructions
1. **Make `panoptesh_runtime.relational_*` Tables Truly Read-Write (`live-postgres-write-through-adapter.ts`):**
   - Expand `ensureRuntimeWriteThroughSchema()` to also create normalized tables for the remaining operational collections:
     - `panoptesh_runtime.relational_stays` (`tenant_id`, `stay_id`, `reservation_id`, `unit_id`, `occupancy_status`, `row_json`)
     - `panoptesh_runtime.relational_kds_tickets` (`tenant_id`, `ticket_id`, `check_id`, `station`, `course_state`, `row_json`)
     - `panoptesh_runtime.relational_spa_appointments` (`tenant_id`, `appointment_id`, `room_id`, `therapist_id`, `slot_window`, `row_json`)
     - `panoptesh_runtime.relational_devremulk_contracts` (`tenant_id`, `contract_id`, `unit_code`, `period_code`, `status`, `row_json`)
   - Upgrade `loadTenantSnapshotFromPostgres(tenantId)` ([lines 995–1027](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/live-postgres-write-through-adapter.ts#L995-L1027)):
     - Instead of reading ONLY `tenant_state_snapshots.snapshot_json`, query the normalized rows from `panoptesh_runtime.relational_units`, `relational_reservations`, `relational_stays`, `relational_folios`, `relational_pos_checks`, `relational_kds_tickets`, `relational_hk_tasks`, `relational_spa_appointments`, `relational_devremulk_contracts`, and `relational_outbox_events` in a single SQL transaction, and **merge each table's first-class relational columns onto `row_json` using PostgreSQL `jsonb_build_object(...)`** (e.g., for `relational_reservations`: `row_json || jsonb_build_object('reservationId', reservation_id, 'guestName', guest_name, 'guestFullName', guest_name, 'unitId', unit_id, 'assignedUnitId', unit_id, 'status', status, 'reservationStatus', status, 'checkInDate', check_in_date, 'arrivalDate', check_in_date, 'checkOutDate', check_out_date, 'departureDate', check_out_date, 'rateTry', rate_try)`; for `relational_units`: `row_json || jsonb_build_object('unitId', unit_id, 'unitNumber', unit_number, 'categoryCode', category_code, 'foOccupancyStatus', fo_status, 'hkConditionStatus', hk_status, 'isOutOfOrder', is_ooo)`; for `relational_folios`: `row_json || jsonb_build_object('folioId', folio_id, 'sellerVkn', seller_vkn, 'balanceTryString', balance_try)`)!
     - **CRITICAL ANTI-LOOPHOLE GUARD:** Merging the relational columns onto `row_json` guarantees that if a SQL query updates a relational column directly (e.g. `UPDATE panoptesh_runtime.relational_reservations SET guest_name = '...', status = '...' WHERE tenant_id = '...' AND reservation_id = '...'` without modifying `row_json`), `loadTenantSnapshotFromPostgres(tenantId)` and `restoreTenantStateFromPostgres(tenantId)` immediately reflect the updated relational column values!
     - Prove in a test that when `UPDATE panoptesh_runtime.relational_reservations SET guest_name = 'Prof. Dr. İrem Çelik (Relational SQL Verified)' WHERE tenant_id = ...` is executed in SQL, calling `loadTenantSnapshotFromPostgres(tenantId)` returns `guestName === 'Prof. Dr. İrem Çelik (Relational SQL Verified)'`!
2. **Add Targeted Single-Row Relational Upsert & Date-Range Query Methods (`live-postgres-write-through-adapter.ts`):**
   - Implement `upsertRelationalReservationInPostgres(tenantId: string, vknId: string, reservation: Record<string, unknown>): void` — executes a targeted `INSERT INTO panoptesh_runtime.relational_reservations ... ON CONFLICT (tenant_id, reservation_id) DO UPDATE` without rewriting the entire tenant snapshot.
   - Implement `queryRelationalReservationsInPostgres(tenantId: string, filter?: { unitId?: string; status?: string; startDate?: string; endDate?: string }): Array<Record<string, unknown>>` — executes a real SQL `SELECT` with `WHERE` filtering against `panoptesh_runtime.relational_reservations` (merging relational columns onto `row_json`).
3. **Wire Automatic Non-Blocking Debounced Write-Through in `EdgeHttpRpcGateway` (`http-rpc-gateway.ts`):**
   - Note that the adapter instance on `EdgeHttpRpcGateway` (`http-rpc-gateway.ts:1071`) is named `this.pgWriteThrough` (`private readonly pgWriteThrough = new LivePostgresWriteThroughAdapter()`).
   - Add `private readonly autoWriteThroughTimers = new Map<string, ReturnType<typeof setTimeout>>()` and `public readonly autoWriteThroughPostgres: boolean` (defaulting to `Boolean(options?.autoWriteThroughPostgres)` or `process.env['PANOPTESH_AUTO_PG_WRITE_THROUGH'] === 'true'`) to `EdgeHttpRpcGateway`.
   - Implement `public scheduleAsyncTenantWriteThrough(tenantId = 'default-tenant', vknId = '9990001111', procedureName = 'auto.mutation'): void` on `EdgeHttpRpcGateway` that debounces (e.g., `25ms`), builds the `RuntimeTenantSnapshotEnvelope`, and calls `void this.pgWriteThrough.persistTenantSnapshotToPostgresAsync(envelope).catch(() => {})` so event-loop execution is never blocked during live traffic.
   - Invoke `if (this.autoWriteThroughPostgres) { this.scheduleAsyncTenantWriteThrough(tenantId, vknId, procedureName); }` automatically inside mutating endpoints in `http-rpc-gateway.ts` (`/api/pms/*`, `/api/screen-action`, `/api/bridge/ingest`, and `MUTATION` RPC calls).
   - Keep `POST /api/persistence/flush-to-postgres` (`flushTenantStateToPostgres`) synchronous so explicit flush requests wait for completion before returning HTTP 200.

---

## 4. Sprint 19 Verification & Commit Gate

```bash
pnpm --filter @panoptesh/db build && pnpm typecheck && pnpm --filter @panoptesh/db test && pnpm --filter @panoptesh/edge-api-server test && npx vitest run tests/arch/arch.test.ts
```
- **Mandatory Negative Checks:**
  1. `grep -c "@relation(" packages/db/prisma/schema.prisma` MUST be `>= 135`.
  2. Updating a row in `panoptesh_runtime.relational_reservations` directly in PostgreSQL MUST be reflected when `loadTenantSnapshotFromPostgres()` is called (proving the relational tables are **read-write**, not write-only!).
