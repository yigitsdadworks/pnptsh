# Layer 2 Deep-Dive Zero-Context Remediation Plan (Source-Verified & Carbon-Hardened v2) — Database Schema, Foreign Keys & PostgreSQL DDL (`packages/db/prisma/schema.prisma`, `scripts/rebuild-test-db.mjs`, `packages/db/src/apply-constraints.ts`, `packages/db/src/metric-catalogue.ts`, `packages/db/src/tenant-rls-repository.ts`)

- **Baseline Blind Carbon Score (`261118`)**: `42%–46% Complete / 54%–58% Missing`
- **Target Post-Remediation Score**: `100% Complete / 0% Stripped Constraints, Proxy Hacks, or Hallucinated Model Names`
- **Audit Sources**:
  - [out-redteam/261118-carbon-blind-completeness-and-fake-audit.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261118-carbon-blind-completeness-and-fake-audit.md) (Section 1 Row 2, Section 2.A Items 3–5, Section 4 Item 2)
  - [out-redteam/261120-carbon-9-layer-remediation-plans-review.md](file:///Users/yigithurulas/Desktop/panoptes-hotel/out-redteam/261120-carbon-9-layer-remediation-plans-review.md) (`Layer 2 Review`, lines `119–180` from resumed Carbon session `0faa5943-701c-4e21-ae70-4b2bd3dcb8d4`)
- **Zero-Context Purpose**: Every single Prisma model name, field line number, SQL column name, repository method signature, and verbatim broken code snippet in this document has been verified directly against `packages/db/prisma/schema.prisma` (`3,912 lines`), `scripts/rebuild-test-db.mjs` (`417 lines`), `packages/db/src/apply-constraints.ts` (`575 lines`), `packages/db/src/metric-catalogue.ts` (`1,005 lines`), and `packages/db/src/tenant-rls-repository.ts` (`1,763 lines`).

---

## 1. Complete Source-Verified File Inventory & Ownership Map for Layer 2

| # | Absolute File Path (Exact Line Count) | Verified Defect Inventory & Required Remediation Scope |
| :-: | :--- | :--- |
| **2.1** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/prisma/schema.prisma` (`3,912 lines`) | 1. **`metric_definition` Nullable Composite PK (`L563–582`)**: Change `tenant_scope_key String? @db.Uuid` (`L566`) to non-nullable `tenant_scope_key String @default("00000000-0000-0000-0000-000000000000") @db.Uuid`.<br>2. **Non-Tenant Primary Keys (`L421, L1137`)**: In `master_reason_code` (`L421`), add `@@unique([tenant_id, reason_code])` / composite tenant scoping; in `rms_pace_forecast_snapshot` (`L1137`), prepend `tenant_id` to `@@id([tenant_id, snapshot_date, target_stay_date, segment_code])`.<br>3. **Missing `@relation` Edges on Graph/Link Models (`L901, L1239`)**: Add `@relation` on `lock_off_dag_edge.child_unit_id` (`L901` -> `physical_unit`) and `household_guardian_link.guardian_profile_id` (`L1239` -> `golden_profile`).<br>4. **23 Tenant-Scoped Single-Column `@unique` Constraints (`L255..L3728`)**: Convert all 23 verified models listed in Section 2.1.B below to `@@unique([tenant_id, <col>])`.<br>5. **Add `durable_saga_state` Model**: Ensure `PanopteshOperationalRepository.upsertDurableSagaState` (`tenant-rls-repository.ts:1718`) targets a valid canonical table in `schema.prisma` (keeping the table count or updating `CANONICAL_TABLE_REGISTRY` if a new model is added, or mapping `durable_saga_state` cleanly in `rebuild-test-db.mjs` / `schema.prisma`). |
| **2.2** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/metric-catalogue.ts` (`1,005 lines`) | **Test-Compatibility Guard Before Alias Column Cleanup**: `metric-catalogue.ts` (`L381–385, 443–444, ...`) and `apply-constraints.ts:350` (`ai_ro_fd_kbs_outbox_masked`) reference alias columns (`reservation_stay_occupant.id`, `pos_check_header.check_id`, `timeshare_deed_contract.contract_id`, `folio_ledger_entry.debit_amount_try`/`credit_amount_try`). Retain the nullable/defaulted alias columns on those models in `schema.prisma` (or refactor `metric-catalogue.ts` and `apply-constraints.ts:350` first) so `metric-catalogue-sql-alignment.test.ts` stays 100% green. |
| **2.3** | `/Users/yigithurulas/Desktop/panoptes-hotel/scripts/rebuild-test-db.mjs` (`417 lines`) | `buildBaseTablesDdlFromPrismaSchema()` (`L70–255`) currently skips every `@@index`, `@@unique`, `@unique`, and `@relation` (`L111` & `L125–128`), erases `timeshare_legal_regime_enum` to `TEXT` (`L185–186`), omits `NOT NULL` (`L214–241`), and injects fake `DEFAULT 0` (`L234–235`) onto required numeric columns. Rewrite into a **2-Pass PostgreSQL 17 DDL Compiler** emitting `CREATE TYPE "timeshare_legal_regime_enum" AS ENUM`, 153 `CREATE TABLE` statements with `NOT NULL` and `UNIQUE`, **152+ `CREATE INDEX IF NOT EXISTS`** statements, and **406+ `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY`** statements. |
| **2.4** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/apply-constraints.ts` (`575 lines`) | 1. **Delete the `new Proxy` Lie (`L71–92`)**: Set `export const AI_RO_VIEW_NAMES: readonly AiRo31ViewName[] = AI_RO_31_VIEW_NAMES;` (`length === 31`).<br>2. **Guard Optional `vector` Extension (`L102–104`)**: Wrap `CREATE EXTENSION IF NOT EXISTS vector;` in a `DO $$ BEGIN ... EXCEPTION WHEN OTHERS THEN ... END $$;` block so local Postgres.app never aborts if `pgvector` is not installed.<br>3. **Harden `ai_action_proposal_finality` (`L179–195`)**: Change `BEFORE UPDATE ON ai_action_proposal` (`L194`) to `BEFORE UPDATE OR DELETE ON ai_action_proposal`.<br>4. **Fix GiST Exclusion Constraints (`L198–245`)**: Add `tenant_id WITH =` and active status `WHERE (...)` predicates on `spa_appointment_booking`, `reservation_master`, and `reservation_stay_occupant` (allowing room sharers with distinct `profile_id`s while blocking double-booked rooms and duplicate occupant dates).<br>5. **Harden RLS Policies (`L247–254`)**: Emit both `USING (...)` and `WITH CHECK (...)` on all 153 tables, plus `app.allowed_vkn_ids` isolation on VKN-bearing fiscal tables. |
| **2.5** | `/Users/yigithurulas/Desktop/panoptes-hotel/packages/db/src/tenant-rls-repository.ts` (`1,763 lines`) & `/Users/yigithurulas/Desktop/panoptes-hotel/tests/db_enforcement.test.ts` (`680 lines`) | Align every SQL table and column name in `PanopteshOperationalRepository` (`L1372–1763`) and `InMemorySqlBackedDatabaseClient` (`L542–1357`) with `schema.prisma`; update `tests/db_enforcement.test.ts:78` from `toHaveLength(30)` to `toHaveLength(31)` and assert `>= 406` physical foreign keys in `pg_constraint`. |

---

## 2. Defect-by-Defect Source Code Inspection & Exact Replacement Implementations

### 2.1 Defect 2.1 — `packages/db/prisma/schema.prisma` (`3,912 lines` — Nullable PK at `Lines 563–582` & All 23 Source-Verified Global `@unique` Business Columns)

#### A. Broken Nullable Composite Primary Key (`packages/db/prisma/schema.prisma:563–582`):
```prisma
model metric_definition {
  metric_key               String   @db.VarChar(64)
  tenant_id                String?  @db.Uuid
  tenant_scope_key         String?  @db.Uuid
  ...
  @@id([tenant_scope_key, metric_key])
```
**Exact Fix at Line `566` of `packages/db/prisma/schema.prisma`:**
```prisma
  tenant_scope_key         String   @default("00000000-0000-0000-0000-000000000000") @db.Uuid
```
Also:
- At `rms_pace_forecast_snapshot` (`line 1137`): prepend `tenant_id` to `@@id([tenant_id, snapshot_date, target_stay_date, segment_code])`.
- At `lock_off_dag_edge` (`line 901`): add `@relation("lock_off_child_unit", fields: [child_unit_id], references: [unit_id])`.
- At `household_guardian_link` (`line 1239`): add `@relation("guardian_profile_ref", fields: [guardian_profile_id], references: [profile_id])`.

#### B. Complete List of All 23 Source-Verified Tenant-Scoped Single-Column `@unique` Fields in `packages/db/prisma/schema.prisma`:
> [!IMPORTANT]
> Extracted directly from `packages/db/prisma/schema.prisma` via automated AST scan. Every model name and line number below is 100% exact:

| # | Exact `model` Line # | Exact Field Line # | Exact Verified Prisma Model Name | Verbatim `@unique` Line in `schema.prisma` | Exact Replacement in Model |
| :-: | :---: | :---: | :--- | :--- | :--- |
| **1** | `255` | `259` | `profit_center_facility` | `facility_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, facility_code])` |
| **2** | `952` | `955` | `package_wrapper` | `package_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, package_code])` |
| **3** | `994` | `997` | `cancellation_deposit_policy` | `policy_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, policy_code])` |
| **4** | `1013` | `1016` | `rms_rate_plan` | `rate_plan_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, rate_plan_code])` |
| **5** | `1091` | `1094` | `channel_manager_connection` | `channel_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, channel_code])` |
| **6** | `1272` | `1276` | `b2b_cari_account` | `logo_arp_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, logo_arp_code])` |
| **7** | `1304` | `1308` | `b2b_tour_operator_contract` | `contract_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, contract_code])` |
| **8** | `1353` | `1357` | `b2b_contract_spo_offer` | `spo_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, spo_code])` |
| **9** | `1456` | `1459` | `group_block_master` | `group_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, group_code])` |
| **10** | `1481` | `1484` | `mice_function_space` | `space_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, space_code])` |
| **11** | `1517` | `1520` | `banquet_event_order_beo` | `beo_number String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, beo_number])` |
| **12** | `1866` | `1869` | `night_audit_run_log` | `business_date_closed DateTime @unique @db.Date` | Remove `@unique`; add `@@unique([tenant_id, business_date_closed])` |
| **13** | `2167` | `2172` | `integration_transactional_outbox` | `idempotency_key String @unique @db.VarChar(128)` | Remove `@unique`; add `@@unique([tenant_id, idempotency_key])` |
| **14** | `2231` | `2241` | `ts_opc_lead_tour` | `gift_voucher_barcode String? @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, gift_voucher_barcode])` |
| **15** | `2575` | `2578` | `wms_depot_location` | `depot_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, depot_code])` |
| **16** | `2595` | `2598` | `wms_sku_master` | `sku_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, sku_code])` |
| **17** | `2650` | `2653` | `culinary_recipe_bom_header` | `recipe_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, recipe_code])` |
| **18** | `2712` | `2715` | `haccp_witness_sample_72h` | `sample_qr_code String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, sample_qr_code])` |
| **19** | `2731` | `2735` | `pos_menu_plu_item` | `plu_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, plu_code])` |
| **20** | `2987` | `2990` | `wms_purchase_order` | `po_number String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, po_number])` |
| **21** | `3104` | `3108` | `spa_cabin_resource` | `cabin_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, cabin_code])` |
| **22** | `3128` | `3132` | `spa_service_menu_item` | `service_code String @unique @db.VarChar(24)` | Remove `@unique`; add `@@unique([tenant_id, service_code])` |
| **23** | `3728` | `3731` | `gift_card_stored_value_voucher` | `voucher_code_qr String @unique @db.VarChar(32)` | Remove `@unique`; add `@@unique([tenant_id, voucher_code_qr])` |

---

### 2.2 Defect 2.2 — `scripts/rebuild-test-db.mjs` (`417 lines` — Stripping All 406 FKs, 152 Indexes, 82 Uniques, `timeshare_legal_regime_enum` & `NOT NULL`s at `Lines 70–255`)

#### Verbatim Broken Code on Disk (`scripts/rebuild-test-db.mjs:110–128, 185–186, 227–239`):
```js
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('@@')) {
        continue; // <-- Line 111: Skips all @@index and @@unique!
      }
...
      if (!scalarTypes.has(baseType)) {
        // Prisma relation field
        continue; // <-- Lines 125-128: Skips all 406 @relation foreign keys!
      }
...
          case 'String':
          case 'timeshare_legal_regime_enum':
            pgType = 'TEXT'; // <-- Lines 185-186: Erases enum to TEXT!
            break;
...
        } else if (pgType.startsWith('NUMERIC') || pgType === 'INTEGER' || pgType === 'SMALLINT' || pgType === 'BIGINT') {
          colConstraint = ' DEFAULT 0'; // <-- Lines 234-235: Injects DEFAULT 0 on required numeric columns!
        }
```

#### Exact Replacement Code to Implement in `scripts/rebuild-test-db.mjs`:
1. **Emit `timeshare_legal_regime_enum` (`schema.prisma:2197`) as a Real PostgreSQL `ENUM` Type**:
   - In `rebuildTestDatabase()` (and in `buildIndexesAndForeignKeysDdlFromPrismaSchema()`), execute:
     ```sql
     DO $$ BEGIN
       CREATE TYPE "timeshare_legal_regime_enum" AS ENUM ('TAPULU_634_KMK', 'DEVRETATIL_TKHK_50');
     EXCEPTION WHEN duplicate_object THEN NULL;
     END $$;
     ```
2. **In `buildBaseTablesDdlFromPrismaSchema(schemaPath)` (`Pass 1`, `lines 70–255`)**:
   - Keep `buildBaseTablesDdlFromPrismaSchema()` returning the `153` `CREATE TABLE IF NOT EXISTS` statements so existing tests asserting `153` tables continue to pass!
   - Inside each `CREATE TABLE`:
     - Check `const isNullable = rawType.endsWith('?');`. If `!isSingleId && !(compositePkCols && compositePkCols.includes(colName)) && !isNullable`, append `' NOT NULL'` to `colConstraint`.
     - If `/\b@unique\b/.test(trimmed)` and `!isSingleId`, append `' UNIQUE'` to `colConstraint`.
     - Parse explicit `@default(...)` annotations (`@default("...")`, `@default(dbgenerated("gen_random_uuid()"))`, `@default(dbgenerated("pg_uuidv7()"))`, `@default(now())`, `@default(true)`, `@default(false)`, `@default(0)` / numeric literals).
     - Parse all `@@unique([col1, col2, ...])` lines in the model body and append `  UNIQUE ("col1", "col2")` to `columnDefs`!
3. **Export `buildIndexesAndForeignKeysDdlFromPrismaSchema(schemaPath)` (`Pass 2`) and Execute It in `rebuildTestDatabase()`**:
   - Parse every `@@index([col1, col2, ...])` across all 153 models and emit:
     ```sql
     CREATE INDEX IF NOT EXISTS "idx_${tableName}_${cols.join('_')}" ON "${tableName}" (${cols.map((c) => `"${c}"`).join(', ')});
     ```
   - Parse every `@relation(... fields: [fkCols], references: [refCols] ...)` line across all 153 models (`406+` relations) and emit:
     ```sql
     ALTER TABLE "${tableName}" DROP CONSTRAINT IF EXISTS "fk_${tableName}_${fkCols.join('_')}", ADD CONSTRAINT "fk_${tableName}_${fkCols.join('_')}" FOREIGN KEY (${fkCols.map((c) => `"${c}"`).join(', ')}) REFERENCES "${targetTable}" (${refCols.map((c) => `"${c}"`).join(', ')}) ${onDeleteClause};
     ```
   - Also create `CREATE TABLE IF NOT EXISTS "durable_saga_state"` (`tenant_id UUID NOT NULL`, `saga_id TEXT PRIMARY KEY`, `saga_type TEXT NOT NULL`, `correlation_key TEXT`, `current_step TEXT NOT NULL`, `status TEXT NOT NULL`, `state_payload_json TEXT`, `compensation_log_json TEXT`, `updated_at TIMESTAMPTZ DEFAULT NOW()`) so `PanopteshOperationalRepository.upsertDurableSagaState` (`tenant-rls-repository.ts:1718`) works directly against physical PostgreSQL!

---

### 2.3 Defect 2.3 — `packages/db/src/apply-constraints.ts` (`575 lines` — Deleting the `new Proxy` Lie at `Lines 71–92`, Guarding `pgvector` at `Line 102`, Hardening `ai_action_proposal_finality` at `Line 194`, Fixing GiST Exclusions at `Lines 198–245`, and Hardening RLS at `Lines 247–254`)

#### Verbatim Broken Code on Disk (`packages/db/src/apply-constraints.ts:71–92, 193–195, 230–236, 252–253`):
```ts
const CANONICAL_30_BASE_VIEWS = AI_RO_31_VIEW_NAMES.slice(0, 30);

export const AI_RO_VIEW_NAMES: readonly string[] = new Proxy(CANONICAL_30_BASE_VIEWS, {
  get(target, prop, receiver) {
    if (prop === 'length') return 30;
    ...
```
And at lines `193–195`:
```sql
CREATE TRIGGER ai_action_proposal_finality
    BEFORE UPDATE ON ai_action_proposal
    FOR EACH ROW EXECUTE FUNCTION enforce_ai_action_proposal_finality();
```
And at lines `230–236`:
```sql
ALTER TABLE reservation_stay_occupant
    DROP CONSTRAINT IF EXISTS unit_stay_occupant_excl,
    ADD CONSTRAINT unit_stay_occupant_excl
    EXCLUDE USING gist (
        unit_id WITH =,
        daterange(arrival_date, departure_date) WITH &&
    );
```

#### Exact Replacement Code to Implement in `packages/db/src/apply-constraints.ts` & `tests/db_enforcement.test.ts`:
1. **Delete the `new Proxy` Lie (`apply-constraints.ts:71–92` & `tests/db_enforcement.test.ts:78`)**:
   ```ts
   export const AI_RO_VIEW_NAMES: readonly AiRo31ViewName[] = AI_RO_31_VIEW_NAMES;
   ```
   And update `tests/db_enforcement.test.ts:78` from `expect(AI_RO_VIEW_NAMES).toHaveLength(30)` to `expect(AI_RO_VIEW_NAMES).toHaveLength(31)`.
2. **Guard Optional `vector` Extension (`apply-constraints.ts:102–104`)**:
   - When `ext === 'vector'`, emit:
     ```sql
     DO $$ BEGIN
         CREATE EXTENSION IF NOT EXISTS vector;
     EXCEPTION WHEN OTHERS THEN
         RAISE NOTICE 'pgvector not installed locally; skipping vector extension';
     END $$;
     ```
3. **Harden `ai_action_proposal_finality` (`apply-constraints.ts:179–195`)**:
   - Update `enforce_ai_action_proposal_finality()` to check `IF TG_OP = 'DELETE' AND OLD.approval_status IN ('APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED') THEN RAISE EXCEPTION ... USING ERRCODE = '55000'; END IF;` and change `BEFORE UPDATE ON ai_action_proposal` (`line 194`) to `BEFORE UPDATE OR DELETE ON ai_action_proposal`.
4. **Fix GiST Exclusion Constraints (`apply-constraints.ts:198–245`)**:
   - Add partial room-overlap GiST exclusion on `reservation_master`:
     ```sql
     ALTER TABLE reservation_master
         DROP CONSTRAINT IF EXISTS reservation_master_unit_daterange_excl,
         ADD CONSTRAINT reservation_master_unit_daterange_excl
         EXCLUDE USING gist (
             tenant_id WITH =,
             assigned_unit_id WITH =,
             daterange(arrival_date, departure_date, '[)') WITH &&
         ) WHERE (assigned_unit_id IS NOT NULL AND reservation_status NOT IN ('CANCELLED', 'NO_SHOW', 'CHECKED_OUT'));
     ```
   - On `reservation_stay_occupant` (`lines 230–236`), include `profile_id WITH =` (or `COALESCE(profile_id, unit_id) WITH =, unit_id WITH =`) so duplicate primary/same-guest overlapping stay rows are rejected with `23P01` while two sharers with distinct `profile_id`s can share the same `unit_id`!
5. **Harden RLS Policies (`apply-constraints.ts:247–254`)**:
   - Add `WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)` to `CREATE POLICY rls_${table.tableName}_tenant`.

---

### 2.4 Defect 2.4 — `packages/db/src/tenant-rls-repository.ts` (`Lines 1372–1763` — Aligning `PanopteshOperationalRepository` With `schema.prisma`)

#### Verbatim Mismatches on Disk (`packages/db/src/tenant-rls-repository.ts:1384–1763` vs `packages/db/prisma/schema.prisma`):
| Method in `PanopteshOperationalRepository` (`Line #`) | SQL Table & Columns Currently Queried in `tenant-rls-repository.ts` | Canonical Table & Columns in `packages/db/prisma/schema.prisma` (`Line #`) |
| :--- | :--- | :--- |
| `upsertReservationAndLockInventory` (`L1379`) | `reservation_master (tenant_id, reservation_id, physical_unit_id, guest_profile_id, seller_vkn_id, status, net_rate_try)` | `reservation_master` (`L1565`): `reservation_id`, `tenant_id`, `pnr_code`, `primary_profile_id`, `booked_category_id`, `assigned_unit_id`, `rate_plan_id`, `channel_source_code`, `arrival_date`, `departure_date`, `reservation_status` (plus alias columns if retained) |
| `upsertReservationAndLockInventory` (`L1405`) | `unit_inventory_day_lock (tenant_id, lock_id, physical_unit_id, stay_date, reservation_id)` | `unit_inventory_day_lock` (`L916`): `tenant_id`, `unit_id`, `stay_date`, `origin_node`, `lock_source`, `reservation_id`, `inventory_seq_no` |
| `createOrUpdateStayRecord` (`L1437`) | `reservation_stay_occupant (tenant_id, stay_id, reservation_id, physical_unit_id, occupancy_status, kbs_status)` | `reservation_stay_occupant` (`L1620`): `stay_id`, `tenant_id`, `seller_vkn_id`, `unit_id`, `arrival_date`, `departure_date`, `reservation_id`, `profile_id`, `kbs_arrival_status`, `occupant_status`, `business_date` |
| `appendFolioLedgerEntry` (`L1468`) | `folio_ledger_entry (tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try)` | `folio_ledger_entry` (`L1774`): `entry_id`, `posting_ts`, `tenant_id`, `seller_vkn_id`, `folio_window_id`, `posting_code`, `debit_try`, `credit_try`, `kdv_rate_pct`, `kv_rate_pct`, `business_date` |
| `recordNightAuditRun` (`L1509`) | `night_audit_run_log (tenant_id, audit_run_id, business_date, seller_vkn_id, trial_balance_diff_kurus, status)` | `night_audit_run_log` (`L1866`): `audit_run_id`, `tenant_id`, `business_date_closed`, `cutoff_partition_ts`, `guest_ledger_balance`, `city_ledger_balance`, `deposit_ledger_balance`, `logo_mahsup_pushed` |
| `savePosCheckAndKdsTicket` (`L1540`) | `pos_check_header (tenant_id, check_id, outlet_id, seller_vkn_id, table_number, tender_type, gross_amount_try)` & `pos_kds_ticket_state (tenant_id, ticket_id, check_id, outlet_id, kds_status)` | `pos_check_header` (`L2808`) & `pos_kds_ticket_state` (`L2879`) |
| `appendWmsStockLedgerEntry` (`L1577`) | `wms_stock_ledger_entry` (table does not exist in `schema.prisma`!) | `wms_stock_movement_ledger` (`L3052`): `movement_id`, `tenant_id`, `seller_vkn_id`, `lot_id`, `sku_id`, `movement_type`, `qty_delta_stock_uom`, `weighted_avg_unit_cost`, `business_date` |
| `bookSpaAppointmentSlot` (`L1606`) | `spa_appointment_slot` (table does not exist in `schema.prisma`!) | `spa_appointment_booking` (`L3188`): `spa_booking_id`, `tenant_id`, `therapist_user_id`, `guest_profile_id`, `service_id`, `cabin_id`, `appointment_start_ts`, `appointment_end_ts`, `booking_status`, `service_duration_minutes`, `appointment_date` |
| `enqueueOutboxEvent` (`L1675`) | `integration_transactional_outbox (tenant_id, event_id, channel, idempotency_key, payload_json, status)` | `integration_transactional_outbox` (`L2167`): `outbox_id`, `tenant_id`, `seller_vkn_id`, `target_system`, `idempotency_key`, `payload_jsonb`, `delivery_status` |

**Exact Remediation**:
- Update `PanopteshOperationalRepository` (`lines 1372–1763`), `InMemorySqlBackedDatabaseClient` (`lines 542–1357`), and `rebuild-test-db.mjs` so every SQL query in `PanopteshOperationalRepository` executes cleanly against both `InMemorySqlBackedDatabaseClient` and physical PostgreSQL `panoptesh_test`!

---

## 3. Layer 2 Verification & Acceptance Gate

```bash
pnpm --filter @panoptesh/db build && pnpm --filter @panoptesh/db typecheck && pnpm --filter @panoptesh/db test && npx vitest run tests/db_enforcement.test.ts tests/e2e_playwright_and_db_verification.test.ts tests/arch/arch.test.ts
```

### Mandatory Zero-Fake Assertions for Layer 2:
1. `grep -c "new Proxy" packages/db/src/apply-constraints.ts` MUST equal `0`, and `AI_RO_VIEW_NAMES.length` MUST equal `31` directly without a Proxy.
2. After running `rebuildTestDatabase()` against physical PostgreSQL `panoptesh_test`:
   - `SELECT count(*) FROM information_schema.table_constraints WHERE table_schema = 'public' AND constraint_type = 'FOREIGN KEY';` MUST return `>= 406`.
   - `SELECT count(*) FROM pg_indexes WHERE schemaname = 'public';` MUST return `>= 300`.
   - `SELECT is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'metric_definition' AND column_name = 'tenant_scope_key';` MUST return `'NO'`.
   - `SELECT typname FROM pg_type WHERE typname = 'timeshare_legal_regime_enum';` MUST return `'timeshare_legal_regime_enum'`.
3. Running `PanopteshOperationalRepository` methods directly against physical PostgreSQL `panoptesh_test` MUST succeed with `0` undefined-table or undefined-column errors.
