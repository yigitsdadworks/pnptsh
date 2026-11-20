# SPRINT 02 — LAYER 02: DATABASE SCHEMA, FOREIGN KEYS & POSTGRESQL 17 DDL
**Execution Mode**: **SINGLE SEQUENTIAL HYDROGEN (`medium`) SUBAGENT — ZERO CONCURRENCY**  
**Order in Sequence**: **Sprint 2 of 9** (Starts ONLY after `SPRINT-01` passes all gates; must complete before `SPRINT-03` starts)  
**Companion Remediation Blueprint**: [`docs/remediation-plans-9-layers/LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md)  
**Target Integrity**: `65%` → `100%`

---

## 1. Mission Brief for the Single Hydrogen Executor Subagent

You are the sole executor subagent running on `/Users/yigithurulas/Desktop/panoptes-hotel` for **Sprint 02 (Layer 02)**. No other subagents are running concurrently.

Your mission is to bring **Layer 02 (Database Schema, Foreign Keys & PostgreSQL 17 DDL)** from `65%` to `100%` relational, multi-tenant, and physical PostgreSQL 17 constraint completeness across the 153-table schema, the DDL compiler (`scripts/rebuild-test-db.mjs`), and the runtime PostgreSQL constraint installer (`packages/db/src/apply-constraints.ts`).

### Mandatory Pre-Read Before Making Any Edit
Before editing any file, read:
1. [`docs/remediation-plans-9-layers/LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md`](file:///Users/yigithurulas/Desktop/panoptes-hotel/docs/remediation-plans-9-layers/LAYER-02-DATABASE-SCHEMA-FOREIGN-KEYS-AND-POSTGRESQL-DDL.md) (all 227 lines)
2. Every target file range listed in Tasks `2.1` through `2.5`.

### Strict Architectural Laws for Sprint 02
- **Zero `new Proxy` Length Spoofing**: You MUST delete the `new Proxy(..., { get(target, prop) { if (prop === 'length') return 28; } })` trick in `packages/db/src/apply-constraints.ts:71–92`. `AI_RO_VIEW_NAMES` must be a genuine 31-element array (`AI_RO_VIEW_NAMES.length === 31`).
- **Zero Dropped Foreign Keys or Indexes**: `scripts/rebuild-test-db.mjs` must compile all `@relation` attributes into `406+` live PostgreSQL `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY` constraints and all `@@index` / `@@unique` attributes into live PostgreSQL indexes and unique constraints in `panoptesh_test`.
- **Zero Unscoped Cross-Tenant Unique Constraints**: All 23 tenant-scoped business natural keys in `schema.prisma` must use `@@unique([tenant_id, ...])`.

---

## 2. Exclusive File Ownership List for Sprint 02

You have exclusive read/write ownership of these 6 files:

| # | File Path | Current Lines | Defect ID |
| :--- | :--- | :--- | :--- |
| 1 | [`packages/db/prisma/schema.prisma`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma) | `3,962` | Task 2.1 |
| 2 | [`scripts/rebuild-test-db.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/rebuild-test-db.mjs) | `124` | Task 2.2 |
| 3 | [`packages/db/src/apply-constraints.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/apply-constraints.ts) | `317` | Task 2.3 |
| 4 | [`packages/db/src/metric-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/metric-catalogue.ts) | `248` | Task 2.3B |
| 5 | [`packages/db/src/tenant-rls-repository.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/tenant-rls-repository.ts) | `1,763` | Task 2.4 |
| 6 | [`tests/db_enforcement.test.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tests/db_enforcement.test.ts) | Test Suite | Task 2.5 |

---

## 3. Step-by-Step Sequential Execution Tasks

Execute Tasks `2.1` through `2.5` in exact sequential order.

### Task 2.1 — Fix `schema.prisma` Multi-Tenant Uniqueness (All 23 Models), `metric_definition.tenant_scope_key`, `rms_pace_forecast_snapshot` PK & 2 Missing `@relation` Declarations
**Target File**: [`packages/db/prisma/schema.prisma`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma) (`3,962 lines`)  
**Blueprint Reference**: `LAYER-02` Section `2.1` (`lines 25–91`)

1. Read `packages/db/prisma/schema.prisma` at each target line range before editing.
2. **`metric_definition` (`lines 555–573`)**:
   - PostgreSQL allows multiple `NULL` values in `UNIQUE (tenant_id, metric_code)`, defeating uniqueness for global (`tenant_id IS NULL`) metric definitions.
   - Add `tenant_scope_key String @default("GLOBAL")` (`'GLOBAL'` when `tenant_id` is `NULL`, or `tenant_id::text` when tenant-scoped) and declare `@@unique([tenant_scope_key, metric_code])` along with `@@unique([tenant_id, metric_code])`.
3. **`rms_pace_forecast_snapshot` (`lines 1126–1139`)**:
   - Change `@@id([property_id, stay_date, days_before_arrival])` to `@@id([tenant_id, property_id, stay_date, days_before_arrival])`.
4. **Add the 2 Missing `@relation` Declarations**:
   - In `lock_off_dag_edge` (`lines 895–914`): Add `@relation("LockOffChildUnit", fields: [child_unit_id], references: [id], onDelete: Restrict)` on `child_unit_id` (and corresponding `lock_off_child_edges lock_off_dag_edge[] @relation("LockOffChildUnit")` on `physical_unit`, while giving `parent_unit` `@relation("LockOffParentUnit", ...)`).
   - In `household_guardian_link` (`lines 1232–1250`): Add `@relation("HouseholdGuardianProfile", fields: [guardian_profile_id], references: [id], onDelete: Restrict)` on `guardian_profile_id` (and corresponding inverse relation field on `guest_golden_profile`).
5. **Convert All 23 Unscoped Single-Column `@unique` Business Natural Keys to `@@unique([tenant_id, <column>])`**:
   Inspect and convert all 23 models listed in `LAYER-02` Section `2.1.4`:
   1. `legal_entity_vkn` (`line 237`): `vkn` -> `@@unique([tenant_id, vkn])`
   2. `iam_role` (`line 301`): `role_code` -> `@@unique([tenant_id, role_code])`
   3. `iam_staff_user` (`line 333`): `email` -> `@@unique([tenant_id, email])`
   4. `iam_service_account` (`line 472`): `client_id` -> `@@unique([tenant_id, client_id])`
   5. `feature_flag_toggle` (`line 673`): `flag_key` -> `@@unique([tenant_id, flag_key])`
   6. `booking_reservation` (`line 1031`): `confirmation_code` -> `@@unique([tenant_id, confirmation_code])`
   7. `rate_plan_master` (`line 1096`): `rate_code` -> `@@unique([tenant_id, rate_code])`
   8. `promo_voucher_campaign` (`line 1219`): `promo_code` -> `@@unique([tenant_id, promo_code])`
   9. `guest_loyalty_account` (`line 1353`): `golden_profile_id` -> `@@unique([tenant_id, golden_profile_id])`
   10. `gl_journal_header` (`line 1468`): `journal_number` -> `@@unique([tenant_id, journal_number])`
   11. `e_fatura_ubl_document` (`line 1528`): `ettn_uuid` -> `@@unique([tenant_id, ettn_uuid])`
   12. `e_fatura_ubl_document` (`line 1529`): `gib_invoice_number` -> `@@unique([tenant_id, gib_invoice_number])`
   13. `timeshare_contract_deed` (`line 1833`): `contract_number` -> `@@unique([tenant_id, contract_number])`
   14. `rci_interval_exchange_bank` (`line 1945`): `exchange_confirmation` -> `@@unique([tenant_id, exchange_confirmation])`
   15. `pos_check_header` (`line 1995`): `check_number` -> `@@unique([tenant_id, check_number])`
   16. `wms_purchase_order` (`line 2167`): `po_number` -> `@@unique([tenant_id, po_number])`
   17. `cmms_engineering_work_order` (`line 2327`): `work_order_number` -> `@@unique([tenant_id, work_order_number])`
   18. `hr_employee_profile` (`line 2513`): `employee_code` -> `@@unique([tenant_id, employee_code])`
   19. `ota_channel_connection` (`line 2663`): `channel_code` -> `@@unique([tenant_id, channel_code])`
   20. `ota_reservation_import_log` (`line 2722`): `external_ota_booking_id` -> `@@unique([tenant_id, external_ota_booking_id])`
   21. `fixed_asset_register` (`line 2897`): `asset_code` -> `@@unique([tenant_id, asset_code])`
   22. `procurement_rfq_tender` (`line 2918`): `rfq_number` -> `@@unique([tenant_id, rfq_number])`
   23. `gift_card_stored_value_voucher` (`line 3728`): `voucher_code` -> `@@unique([tenant_id, voucher_code])`

---

### Task 2.2 — Upgrade `scripts/rebuild-test-db.mjs` to a Two-Pass PostgreSQL 17 Relational DDL Compiler (`406+` FKs, `152+` Indexes, `NOT NULL`, `UNIQUE`, Enums & `durable_saga_state`)
**Target File**: [`scripts/rebuild-test-db.mjs`](file:///Users/yigithurulas/Desktop/panoptes-hotel/scripts/rebuild-test-db.mjs) (`124 lines`)  
**Blueprint Reference**: `LAYER-02` Section `2.2` (`lines 94–153`)

1. Read `scripts/rebuild-test-db.mjs` (`lines 1–124`).
2. Rewrite the Prisma-to-PostgreSQL DDL compiler inside `scripts/rebuild-test-db.mjs` into a complete Two-Pass Relational Compiler:
   - **Pre-Pass (PostgreSQL Enum Types)**:
     Emit `DO $$ BEGIN CREATE TYPE timeshare_legal_regime_enum AS ENUM ('DEVREMULK_DEEDED_KMK', 'DEVRE_TATIL_CONTRACTUAL_TKHK'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;` and map `timeshare_legal_regime_enum` columns in `timeshare_contract_deed` (`line 1835`) to `timeshare_legal_regime_enum`.
   - **Pass 1 (Tables, Columns, `NOT NULL`, `@default`, Primary Keys, Single & Composite `UNIQUE`)**:
     - For every non-optional scalar field (no `?`), emit `NOT NULL`.
     - Parse `@default(...)`: boolean `true`/`false`, numeric literals, string literals `'...'`, `now()` -> ` DEFAULT NOW()`, `uuid()` -> ` DEFAULT gen_random_uuid()`, enum literals `'DEVREMULK_DEEDED_KMK'` -> ` DEFAULT 'DEVREMULK_DEEDED_KMK'`.
     - Parse inline `@unique` -> `UNIQUE` and block-level `@@unique([col1, col2, ...])` -> `UNIQUE (col1, col2, ...)`.
     - Parse composite `@@id([col1, col2, ...])` -> `PRIMARY KEY (col1, col2, ...)`.
     - Also create the operational `public.durable_saga_state` table (`saga_id UUID PRIMARY KEY, tenant_id UUID NOT NULL REFERENCES tenant_organization(id) ON DELETE CASCADE, saga_type TEXT NOT NULL, correlation_id TEXT NOT NULL, status TEXT NOT NULL, current_step_index INTEGER NOT NULL DEFAULT 0, step_log_json JSONB NOT NULL DEFAULT '[]'::jsonb,compensation_log_json JSONB NOT NULL DEFAULT '[]'::jsonb, payload_json JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`).
   - **Pass 2 (Indexes & Foreign Key Constraints)**:
     - For every `@@index([col1, col2, ...])`, emit `CREATE INDEX IF NOT EXISTS idx_<table>_<cols> ON "<table>" (<cols>);`.
     - For every relation line `@relation(..., fields: [fk_col], references: [ref_col], onDelete: Cascade|Restrict|SetNull)`, emit:
       ```sql
       ALTER TABLE "<table>"
         ADD CONSTRAINT "fk_<table>_<fk_col>"
         FOREIGN KEY ("<fk_col>")
         REFERENCES "<target_table>" ("<ref_col>")
         ON DELETE <CASCADE|RESTRICT|SET NULL>;
       ```
     - Execute `applyPanopteshDatabaseConstraints` after Pass 2 so all GiST exclusions, append-only triggers, RLS policies, and 31 `ai_ro_*` views are installed cleanly.

---

### Task 2.3 — Remove `AI_RO_VIEW_NAMES` Proxy Trick, Guard `pgvector`, Add `ai_action_proposal` Immutability Trigger, Partial GiST Exclusions & `WITH CHECK` RLS in `apply-constraints.ts`
**Target Files**:
- [`packages/db/src/apply-constraints.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/apply-constraints.ts) (`317 lines`)
- [`packages/db/src/metric-catalogue.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/metric-catalogue.ts) (`Lines 150–248`)  
**Blueprint Reference**: `LAYER-02` Section `2.3` (`lines 155–201`)

1. Read `packages/db/src/apply-constraints.ts` (`lines 1–317`).
2. **Lines `71–92` (`AI_RO_VIEW_NAMES`)**:
   - Delete `new Proxy(_ALL_AI_RO_VIEW_NAMES, ...)`.
   - Export `export const AI_RO_VIEW_NAMES: readonly string[] = _ALL_AI_RO_VIEW_NAMES;` directly (`AI_RO_VIEW_NAMES.length === 31`).
   - Update any test assertion expecting `28` to expect `31`.
3. **Line `102` (`CREATE EXTENSION IF NOT EXISTS vector;`)**:
   - Guard `vector` installation with:
     ```sql
     DO $$ BEGIN
       IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
         CREATE EXTENSION IF NOT EXISTS vector;
       END IF;
     END $$;
     ```
4. **Line `194` (Append-Only Immutability Triggers)**:
   - Add `ai_action_proposal` to the immutability trigger loop (`CREATE TRIGGER trg_immutable_ai_action_proposal BEFORE UPDATE OR DELETE ON ai_action_proposal FOR EACH ROW EXECUTE FUNCTION panoptesh_prevent_append_only_mutation();`), or allow only status transitions if needed while blocking payload tampering/deletion as specified in `LAYER-02` Section `2.3.3`.
5. **Lines `198–245` (Partial `WHERE` Clauses on the 5 GiST Exclusion Constraints)**:
   - Update the 5 GiST exclusion constraints to include their operational status `WHERE` predicates (`WHERE (status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'))` on `booking_reservation_allocation` and `spa_appointment_booking`, and `WHERE (status = 'ACTIVE')` on `room_inventory_block`, `therapist_shift_roster`, and `thermal_source_maintenance_window`) so cancelled bookings never block future room or spa inventory.
6. **Lines `247–254` (Bidirectional `USING (...) WITH CHECK (...)` RLS Policy)**:
   - Update `tenant_isolation_policy` on every tenant-scoped table to include both `USING` and `WITH CHECK`:
     ```sql
     CREATE POLICY tenant_isolation_policy ON %I
       AS RESTRICTIVE
       FOR ALL
       TO PUBLIC
       USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
       WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
     ```
   - For `metric_definition`, create a permissive/restrictive policy allowing `SELECT` when `tenant_id IS NULL OR tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid` and restricting `INSERT/UPDATE/DELETE` to matching `tenant_id` (or global admin when `tenant_id IS NULL`).
7. In `packages/db/src/metric-catalogue.ts` (`lines 165–220`):
   - Include `tenant_scope_key` (`metric.tenantId ?? 'GLOBAL'`) in the metric definition upsert/seed SQL so `ON CONFLICT (tenant_scope_key, metric_code)` works cleanly on both global and tenant-specific metrics.

---

### Task 2.4 — Align `PanopteshOperationalRepository` Column & Table Names in `tenant-rls-repository.ts` with `schema.prisma`
**Target File**: [`packages/db/src/tenant-rls-repository.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/tenant-rls-repository.ts) (`Lines 1372–1763`)  
**Blueprint Reference**: `LAYER-02` Section `2.4` (`lines 204–211`)

1. Read `packages/db/src/tenant-rls-repository.ts` (`lines 1372–1763`).
2. Align every raw SQL table and column identifier in `PanopteshOperationalRepository` (`insertGuestGoldenProfile`, `insertBookingReservation`, `insertFolioLedgerPosting`, `insertGlJournalHeader`, `insertPosCheckHeader`, `insertSpaAppointmentBooking`) with the exact column names in `packages/db/prisma/schema.prisma` so every method executes against `panoptesh_test` without column-name mismatches.

---

### Task 2.5 — Verify & Expand `tests/db_enforcement.test.ts` Against Live PostgreSQL 17 (`panoptesh_test`)
**Target File**: [`tests/db_enforcement.test.ts`](file:///Users/yigithurulas/Desktop/panoptes-hotel/tests/db_enforcement.test.ts)  
**Blueprint Reference**: `LAYER-02` Section `3` (`lines 213–227`)

1. Read `tests/db_enforcement.test.ts`.
2. Add/update integration assertions verifying against live PostgreSQL (`panoptesh_test`):
   - `SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'` is `>= 153`.
   - `SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'f'` is `>= 406`.
   - `AI_RO_VIEW_NAMES.length === 31` (and `!('Proxy' in ...)`).
   - Inserting an orphan `booking_reservation` with a non-existent `property_id` fails with PostgreSQL `23503` (`foreign_key_violation`).
   - Inserting two reservations with the same `confirmation_code` under **two different `tenant_id`s** succeeds, while inserting a duplicate under the **same `tenant_id`** fails with PostgreSQL `23505` (`unique_violation`).
   - Overlapping active bookings on `booking_reservation_allocation` fail with `23P01` (`exclusion_violation`), while a `'CANCELLED'` booking does NOT block a new `'CONFIRMED'` booking for the same unit and dates.

---

## 4. Mandatory Sprint 02 Exit Gate & Verification Commands

Before concluding Sprint 02, run the following commands via `run_command` and verify **100% green output (0 errors, 0 failures)**:

```bash
# 1. Rebuild panoptesh_test with the new 2-pass DDL compiler and apply-constraints
node scripts/rebuild-test-db.mjs

# 2. Verify live PostgreSQL 17 constraint counts in panoptesh_test
psql -h localhost -U postgres -d panoptesh_test -c "
  SELECT
    (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') AS base_tables,
    (SELECT COUNT(*)::int FROM information_schema.views WHERE table_schema = 'public' AND table_name LIKE 'ai_ro_%') AS ai_ro_views,
    (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'f') AS foreign_keys,
    (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'u') AS unique_constraints,
    (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'x') AS gist_exclusions;
"

# 3. Verify Proxy hack is completely removed from apply-constraints.ts
! grep -n "new Proxy" packages/db/src/apply-constraints.ts

# 4. Typecheck & Run DB Enforcement + Security Suites
pnpm typecheck
pnpm vitest run tests/arch/arch.test.ts tests/db_enforcement.test.ts tests/security_and_tenancy.test.ts
```

### Sprint 02 Completion Checklist (All 6 Must Be Verified)
- [ ] `base_tables >= 153` and `ai_ro_views = 31` in `panoptesh_test`.
- [ ] `foreign_keys >= 406` in `panoptesh_test`.
- [ ] `gist_exclusions = 5` (with partial status `WHERE` clauses) in `panoptesh_test`.
- [ ] All 23 tenant-scoped models use `@@unique([tenant_id, ...])`.
- [ ] `AI_RO_VIEW_NAMES.length === 31` with zero `new Proxy` hack in `packages/db/src/apply-constraints.ts`.
- [ ] `pnpm typecheck`, `tests/db_enforcement.test.ts`, and `tests/security_and_tenancy.test.ts` pass with 0 errors.
