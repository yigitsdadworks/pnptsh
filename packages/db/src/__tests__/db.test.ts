import { describe, it, expect, vi } from 'vitest';
import {
  CANONICAL_TABLE_REGISTRY,
  TOTAL_TABLE_COUNT,
  PART_1_TABLE_COUNT,
  PART_2_TABLE_COUNT,
  SYNC_CLASS_COUNTS,
  getTableByCode,
  getTableByName,
  getTablesBySection,
  getTablesBySyncClass,
} from '../canonical-table-registry.js';
import {
  buildCanonicalConstraintsSql,
  applyCanonicalConstraints,
  CANONICAL_EXTENSIONS,
  CANONICAL_ROLES,
  AI_RO_VIEW_NAMES,
} from '../apply-constraints.js';
import {
  withAiCopilotReadReplicaTransaction,
  withPrimaryProposalWriter,
  validateAiCopilotQuery,
  ReadReplicaMutationForbiddenError,
  BaseTableAccessForbiddenError,
  PreconditionStateHashInvalidError,
  SelfApprovalForbiddenError,
} from '../read-replica.js';
import {
  HOSPITALITY_METRIC_CATALOGUE,
  TOTAL_METRIC_COUNT,
  getMetricByKey,
  validateSelectOnlySqlAst,
} from '../metric-catalogue.js';
import {
  verifyPrismaAndCanonicalTableParity,
  parsePrismaSchema,
  PRISMA_CANONICAL_SYNONYM_MAP,
} from '../schema-ddl-manifest.js';
// @ts-expect-error - .mjs script imports in root
import { parseAndValidateTestDbUrl, DEFAULT_TEST_DATABASE_URL } from '../../../../scripts/with-test-db.mjs';
// @ts-expect-error - .mjs script imports in root
import { verifyCurrentDatabase, rebuildTestDatabase } from '../../../../scripts/rebuild-test-db.mjs';
// @ts-expect-error - .mjs script imports in root
import { buildForwardOnlyMigrationPlan, runProdMigration } from '../../../../scripts/migrate-prod-db.mjs';

describe('@panoptesh/db Canonical Database Layer', () => {
  describe('Canonical Table Registry (153 Tables)', () => {
    it('contains exactly 153 tables: 79 in Part 1 and 74 in Part 2', () => {
      expect(TOTAL_TABLE_COUNT).toBe(153);
      expect(PART_1_TABLE_COUNT).toBe(79);
      expect(PART_2_TABLE_COUNT).toBe(74);
      expect(CANONICAL_TABLE_REGISTRY).toHaveLength(153);
    });

    it('enforces exact canonical section counts for Part 1 (Sections 1–6)', () => {
      expect(getTablesBySection(1)).toHaveLength(24);
      expect(getTablesBySection(2)).toHaveLength(14);
      expect(getTablesBySection(3)).toHaveLength(11);
      expect(getTablesBySection(4)).toHaveLength(14);
      expect(getTablesBySection(5)).toHaveLength(9);
      expect(getTablesBySection(6)).toHaveLength(7);

      const part1Sum =
        getTablesBySection(1).length +
        getTablesBySection(2).length +
        getTablesBySection(3).length +
        getTablesBySection(4).length +
        getTablesBySection(5).length +
        getTablesBySection(6).length;
      expect(part1Sum).toBe(79);
    });

    it('covers all sections 1 through 14 across Part 1 and Part 2', () => {
      for (let s = 1; s <= 14; s++) {
        const tables = getTablesBySection(s);
        expect(tables.length).toBeGreaterThan(0);
      }
      expect(getTablesBySection(14)).toHaveLength(7);
    });

    it('has zero duplicate tableCodes and zero duplicate tableNames', () => {
      const codes = CANONICAL_TABLE_REGISTRY.map((t) => t.tableCode);
      const names = CANONICAL_TABLE_REGISTRY.map((t) => t.tableName);

      expect(new Set(codes).size).toBe(153);
      expect(new Set(names).size).toBe(153);
    });

    it('starts Part 1 at 1.01 and ends Part 2 at 14.07', () => {
      expect(CANONICAL_TABLE_REGISTRY[0]?.tableCode).toBe('1.01');
      expect(CANONICAL_TABLE_REGISTRY[0]?.tableName).toBe('resort_tenant_campus');

      expect(CANONICAL_TABLE_REGISTRY[78]?.tableCode).toBe('6.07');
      expect(CANONICAL_TABLE_REGISTRY[78]?.tableName).toBe('integration_transactional_outbox');

      expect(CANONICAL_TABLE_REGISTRY[79]?.tableCode).toBe('7.01');
      expect(CANONICAL_TABLE_REGISTRY[79]?.tableName).toBe('ts_period_calendar_master');

      expect(CANONICAL_TABLE_REGISTRY[152]?.tableCode).toBe('14.07');
      expect(CANONICAL_TABLE_REGISTRY[152]?.tableName).toBe('hr_variable_earning_export_line');
    });

    it('enforces exact distributed sync class counts: 112 Class 1 + 24 Class 2 + 17 Class 3 = 153', () => {
      expect(SYNC_CLASS_COUNTS.CLASS_1_EDGE_MASTER).toBe(112);
      expect(SYNC_CLASS_COUNTS.CLASS_2_CLOUD_MASTER).toBe(24);
      expect(SYNC_CLASS_COUNTS.CLASS_3_LEASE_PARTITIONED).toBe(17);

      expect(
        SYNC_CLASS_COUNTS.CLASS_1_EDGE_MASTER +
          SYNC_CLASS_COUNTS.CLASS_2_CLOUD_MASTER +
          SYNC_CLASS_COUNTS.CLASS_3_LEASE_PARTITIONED
      ).toBe(153);

      expect(getTablesBySyncClass('CLASS_1_EDGE_MASTER')).toHaveLength(112);
      expect(getTablesBySyncClass('CLASS_2_CLOUD_MASTER')).toHaveLength(24);
      expect(getTablesBySyncClass('CLASS_3_LEASE_PARTITIONED')).toHaveLength(17);
    });

    it('includes all Step 7 Dual-Plane AI, Metric, Margin, CAPA & Collaboration tables (1.16..1.24)', () => {
      const t16 = getTableByCode('1.16');
      expect(t16).toBeDefined();
      expect(t16?.tableName).toBe('metric_definition');
      expect(t16?.syncClass).toBe('CLASS_2_CLOUD_MASTER');

      const t17 = getTableByCode('1.17');
      expect(t17).toBeDefined();
      expect(t17?.tableName).toBe('metric_definition_version');
      expect(t17?.isAppendOnlyLedger).toBe(true);

      const t18 = getTableByCode('1.18');
      expect(t18).toBeDefined();
      expect(t18?.tableName).toBe('ai_action_proposal');
      expect(t18?.syncClass).toBe('CLASS_1_EDGE_MASTER');

      const t19 = getTableByCode('1.19');
      expect(t19?.tableName).toBe('ai_recommendation');

      const t20 = getTableByCode('1.20');
      expect(t20?.tableName).toBe('structural_export_audit_log');

      const t21 = getTableByCode('1.21');
      expect(t21?.tableName).toBe('external_ingest_source_config');

      const t22 = getTableByCode('1.22');
      expect(t22?.tableName).toBe('commercial_margin_variance_snapshot');
      expect(t22?.isAppendOnlyLedger).toBe(true);

      const t23 = getTableByCode('1.23');
      expect(t23?.tableName).toBe('quality_dof_capa_case');

      const t24 = getTableByCode('1.24');
      expect(t24?.tableName).toBe('entity_collaboration_mention');
    });

    it('registers corridorTimestampColumns with is_experiment and is_reconstructed for telemetry tables', () => {
      const hk = getTableByName('hk_room_cleaning_task');
      expect(hk?.corridorTimestampColumns).toContain('is_experiment');
      expect(hk?.corridorTimestampColumns).toContain('is_reconstructed');
      expect(hk?.corridorTimestampColumns).toContain('queued_at');
      expect(hk?.corridorTimestampColumns).toContain('inspected_at');

      const bell = getTableByName('bell_luggage_custody_tag');
      expect(bell?.corridorTimestampColumns).toContain('is_experiment');
      expect(bell?.corridorTimestampColumns).toContain('is_reconstructed');
      expect(bell?.corridorTimestampColumns).toContain('tagged_at');
      expect(bell?.corridorTimestampColumns).toContain('delivered_at');

      const kds = getTableByName('pos_kds_ticket_state');
      expect(kds?.corridorTimestampColumns).toEqual(['is_experiment', 'is_reconstructed']);

      const spa = getTableByName('spa_appointment_booking');
      expect(spa?.corridorTimestampColumns).toEqual(['is_experiment', 'is_reconstructed']);
    });
  });

  describe('PostgreSQL 16+ DDL & Constraints Engine (apply-constraints.ts)', () => {
    const ddl = buildCanonicalConstraintsSql();

    it('includes all canonical PostgreSQL extensions', () => {
      expect(CANONICAL_EXTENSIONS).toEqual([
        'pgcrypto',
        'btree_gist',
        'pg_trgm',
        'unaccent',
        'vector',
      ]);
      for (const ext of CANONICAL_EXTENSIONS) {
        expect(ddl.some((sql) => sql.includes(`CREATE EXTENSION IF NOT EXISTS ${ext}`))).toBe(true);
      }
    });

    it('defines immutable RFC 9562 pg_uuidv7() function', () => {
      const uuidFunc = ddl.find((sql) => sql.includes('CREATE OR REPLACE FUNCTION pg_uuidv7()'));
      expect(uuidFunc).toBeDefined();
      expect(uuidFunc).toContain("extract(epoch FROM clock_timestamp()) * 1000");
      expect(uuidFunc).toContain("version 7 (0111)");
      expect(uuidFunc).toContain("variant RFC 4122 (10)");
    });

    it('provisions all 5 isolated database roles with privilege boundaries', () => {
      expect(CANONICAL_ROLES).toEqual([
        'app_user',
        'ai_view_definer',
        'ai_copilot_ro',
        'ai_stage_writer',
        'metric_eval_ro',
      ]);

      const roleBlock = ddl.find((sql) => sql.includes('ai_view_definer WITH NOLOGIN NOBYPASSRLS'));
      expect(roleBlock).toBeDefined();
      expect(roleBlock).toContain('CREATE ROLE ai_copilot_ro WITH NOLOGIN');
      expect(roleBlock).toContain('CREATE ROLE ai_stage_writer WITH NOLOGIN');
      expect(roleBlock).toContain('CREATE ROLE metric_eval_ro WITH NOLOGIN');

      expect(ddl.some((sql) => sql.includes("ALTER ROLE metric_eval_ro SET statement_timeout = '2000ms'"))).toBe(true);
      expect(ddl.some((sql) => sql.includes('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_copilot_ro'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_stage_writer'))).toBe(true);
    });

    it('provisions enforce_append_only_ledger() and attaches triggers across append-only tables', () => {
      const func = ddl.find((sql) => sql.includes('CREATE OR REPLACE FUNCTION enforce_append_only_ledger()'));
      expect(func).toBeDefined();
      expect(func).toContain('is strictly append-only');

      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER folio_ledger_entry_append_only'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER package_allowance_ledger_append_only'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER pos_check_line_append_only'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER wms_stock_movement_ledger_append_only'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER audit_trail_events_append_only'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('CREATE TRIGGER metric_definition_version_append_only'))).toBe(true);
    });

    it('provisions conditional immutability for structural_export_audit_log and ai_action_proposal finality', () => {
      expect(ddl.some((sql) => sql.includes('enforce_structural_export_immutability'))).toBe(true);
      expect(ddl.some((sql) => sql.includes("OLD.transmission_status = 'APPROVED_TRANSMITTED'"))).toBe(true);

      expect(ddl.some((sql) => sql.includes('enforce_ai_action_proposal_finality'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('APPROVED_AND_EXECUTED'))).toBe(true);
    });

    it('enforces GiST non-overlapping exclusion constraints for 5D Spa and Physical Unit stays', () => {
      expect(ddl.some((sql) => sql.includes('spa_appointment_therapist_excl') && sql.includes('EXCLUDE USING gist'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('spa_appointment_cabin_excl') && sql.includes('EXCLUDE USING gist'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('unit_stay_occupant_excl') && sql.includes('EXCLUDE USING gist'))).toBe(true);
      expect(ddl.some((sql) => sql.includes('ts_election_stay_excl') && sql.includes('EXCLUDE USING gist'))).toBe(true);
    });

    it('enforces FORCE ROW LEVEL SECURITY with fail-closed tenant predicate across all tenant tables', () => {
      const rlsDdl = ddl.filter((sql) => sql.includes('FORCE ROW LEVEL SECURITY'));
      expect(rlsDdl.length).toBeGreaterThanOrEqual(24);

      const policyDdl = ddl.filter((sql) => sql.includes("tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid"));
      expect(policyDdl.length).toBeGreaterThanOrEqual(24);
    });

    it('creates SECURITY DEFINER stored procedure stage_ai_action_proposal() callable by ai_stage_writer', () => {
      const proc = ddl.find((sql) => sql.includes('CREATE OR REPLACE FUNCTION stage_ai_action_proposal'));
      expect(proc).toBeDefined();
      expect(proc).toContain('SECURITY DEFINER');
      expect(proc).toContain('SET search_path = public');
      expect(proc).toContain('INSERT INTO ai_action_proposal');

      expect(ddl.some((sql) => sql.includes('GRANT EXECUTE ON FUNCTION stage_ai_action_proposal') && sql.includes('TO ai_stage_writer'))).toBe(true);
    });

    it('creates exactly 31 WITH (security_barrier = true) ai_ro_* views owned by ai_view_definer', () => {
      expect(AI_RO_VIEW_NAMES).toHaveLength(31);

      for (const viewName of AI_RO_VIEW_NAMES) {
        const viewDef = ddl.find((sql) => sql.includes(`CREATE OR REPLACE VIEW ${viewName}`));
        expect(viewDef).toBeDefined();
        expect(viewDef).toContain('WITH (security_barrier = true)');
        expect(viewDef).toContain("tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid");
        expect(viewDef).toContain("string_to_array(NULLIF(current_setting('app.allowed_vkn_ids', true), ''), ',')::uuid[]");

        expect(ddl.some((sql) => sql.includes(`ALTER VIEW ${viewName} OWNER TO ai_view_definer`))).toBe(true);
        expect(ddl.some((sql) => sql.includes(`GRANT SELECT ON ${viewName} TO ai_copilot_ro`))).toBe(true);
      }
    });

    it('executes applyCanonicalConstraints against executor', async () => {
      const executed: string[] = [];
      const mockExecutor = {
        query: vi.fn(async (sql: string) => {
          executed.push(sql);
          return { rows: [] };
        }),
      };

      const result = await applyCanonicalConstraints(mockExecutor);
      expect(result.appliedCount).toBe(ddl.length);
      expect(mockExecutor.query).toHaveBeenCalledTimes(ddl.length);
    });

    it('builds PostgreSQL 17 GodView Flight Recorder panoptesh_runtime schema & 15m materialized rollup and all 12 public CHECK constraints', () => {
      const ddlText = ddl.join('\n');
      expect(ddlText).toContain('CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;');
      expect(ddlText).toContain('CREATE TABLE IF NOT EXISTS panoptesh_runtime.fact_godview_state_1m');
      expect(ddlText).toContain('wan_partition_active BOOLEAN NOT NULL DEFAULT FALSE');
      expect(ddlText).toContain('is_reconstructed     BOOLEAN NOT NULL DEFAULT FALSE');
      expect(ddlText).toContain('CREATE MATERIALIZED VIEW IF NOT EXISTS panoptesh_runtime.mv_godview_property_15m_rollup');

      const requiredCheckConstraints = [
        'chk_kmk_634_min_15_nights',
        'chk_folio_entry_direction',
        'chk_folio_window_number_1_to_8',
        'chk_folio_entry_amounts_non_negative',
        'chk_folio_entry_statutory_tax_rates',
        'chk_pos_plu_non_negative_price_and_86',
        'chk_child_age_0_to_215_months',
        'chk_wms_lot_non_negative_qty_and_dates',
        'chk_kdvk_13l_days_in_tr_bounds',
        'chk_rms_grid_rates_and_los_valid',
        'chk_b2b_contract_free_pax_positive',
        'chk_eng_energy_meters_non_negative',
      ];
      for (const chk of requiredCheckConstraints) {
        expect(ddlText, `Missing CHECK constraint ${chk}`).toContain(`ADD CONSTRAINT ${chk}`);
      }
    });
  });

  describe('Read-Replica & Primary Isolation Contracts (read-replica.ts)', () => {
    const validTenantId = '11111111-1111-1111-1111-111111111111';
    const validVknId1 = '22222222-2222-2222-2222-222222222222';
    const validVknId2 = '33333333-3333-3333-3333-333333333333';

    it('enforces REPEATABLE READ READ ONLY, SET LOCAL role, tenant and VKN variables in read-replica transactions', async () => {
      const queries: string[] = [];
      const mockClient = {
        query: vi.fn(async <T>(sql: string) => {
          queries.push(sql);
          return { rows: [] as T[] };
        }),
      };

      const result = await withAiCopilotReadReplicaTransaction(
        mockClient,
        {
          tenantId: validTenantId,
          allowedVknIds: [validVknId1, validVknId2],
        },
        async (scoped) => {
          await scoped.query('SELECT * FROM ai_ro_fd_arrival_readiness;');
          return 'ok';
        }
      );

      expect(result).toBe('ok');
      expect(queries[0]).toContain('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;');
      expect(queries[1]).toBe('SET LOCAL ROLE ai_copilot_ro;');
      expect(queries[2]).toBe(`SET LOCAL app.current_tenant_id = '${validTenantId}';`);
      expect(queries[3]).toBe(`SET LOCAL app.allowed_vkn_ids = '${validVknId1},${validVknId2}';`);
      expect(queries[4]).toBe('SELECT * FROM ai_ro_fd_arrival_readiness;');
      expect(queries[5]).toBe('COMMIT;');
    });

    it('blocks INSERT, UPDATE, DELETE and DDL queries on the read replica', () => {
      expect(() => validateAiCopilotQuery('INSERT INTO physical_unit (unit_code) VALUES (\'101\')')).toThrow(
        ReadReplicaMutationForbiddenError
      );
      expect(() => validateAiCopilotQuery('UPDATE physical_unit SET fo_occupancy_status = \'OCCUPIED\'')).toThrow(
        ReadReplicaMutationForbiddenError
      );
      expect(() => validateAiCopilotQuery('DELETE FROM folio_ledger_entry WHERE entry_id = \'x\'')).toThrow(
        ReadReplicaMutationForbiddenError
      );
      expect(() => validateAiCopilotQuery('DROP TABLE physical_unit;')).toThrow(
        ReadReplicaMutationForbiddenError
      );
      expect(() => validateAiCopilotQuery('ALTER TABLE physical_unit ADD COLUMN foo INT;')).toThrow(
        ReadReplicaMutationForbiddenError
      );
    });

    it('blocks direct queries to base tables outside ai_ro_* views', () => {
      expect(() => validateAiCopilotQuery('SELECT * FROM reservation_master;')).toThrow(
        BaseTableAccessForbiddenError
      );
      expect(() => validateAiCopilotQuery('SELECT * FROM physical_unit pu JOIN folio_window fw ON pu.unit_id = fw.unit_id;')).toThrow(
        BaseTableAccessForbiddenError
      );
    });

    it('permits queries on allowlisted ai_ro_* security_barrier views and system catalogs', () => {
      expect(() => validateAiCopilotQuery('SELECT * FROM ai_ro_fd_arrival_readiness;')).not.toThrow();
      expect(() => validateAiCopilotQuery('SELECT * FROM ai_ro_spa_family_suites_timeline WHERE cabin_id = \'abc\';')).not.toThrow();
      expect(() => validateAiCopilotQuery('SELECT * FROM pg_catalog.pg_tables;')).not.toThrow();
    });

    it('permits CTE queries over allowlisted views and rejects comma-join base table bypasses', () => {
      expect(() =>
        validateAiCopilotQuery(
          'WITH my_cte AS (SELECT * FROM ai_ro_reservations) SELECT * FROM my_cte',
        ),
      ).not.toThrow();
      expect(() =>
        validateAiCopilotQuery('SELECT * FROM ai_ro_reservations, public.iam_staff_user'),
      ).toThrow(BaseTableAccessForbiddenError);
    });

    it('rolls back transaction on error in withAiCopilotReadReplicaTransaction', async () => {
      const queries: string[] = [];
      const mockClient = {
        query: vi.fn(async <T>(sql: string) => {
          queries.push(sql);
          return { rows: [] as T[] };
        }),
      };

      await expect(
        withAiCopilotReadReplicaTransaction(
          mockClient,
          { tenantId: validTenantId, allowedVknIds: [] },
          async (scoped) => {
            await scoped.query('UPDATE folio_window SET is_closed = true;');
          }
        )
      ).rejects.toThrow(ReadReplicaMutationForbiddenError);

      expect(queries).toContain('ROLLBACK;');
    });

    it('executes stage_ai_action_proposal via withPrimaryProposalWriter with valid preconditionStateHash', async () => {
      const queries: string[] = [];
      const mockClient = {
        query: vi.fn(async <T>(sql: string) => {
          queries.push(sql);
          return { rows: [{ proposal_id: '99999999-9999-9999-9999-999999999999' }] as T[] };
        }),
      };

      const result = await withPrimaryProposalWriter(mockClient, {
        tenantId: validTenantId,
        sellerVknId: validVknId1,
        sourceLayer: 'AI_LAYER_1_TOOL',
        toolOrJobName: 'fd_propose_unit_swap',
        targetDepartmentCode: '05_FRONT_OFFICE',
        targetEntityType: 'UNIT',
        targetEntityCode: 'B3-204',
        preconditionStateHash: 'a'.repeat(64),
        proposedPayload: { newUnit: 'B3-205' },
        financialImpactTry: 0.00,
        rationaleSummary: 'Guest requested ground floor unit swap',
        requestedByUserId: '44444444-4444-4444-4444-444444444444',
        reviewedByUserId: '55555555-5555-5555-5555-555555555555',
        expiresAt: new Date(Date.now() + 3600000),
      });

      expect(result.status).toBe('STAGED');
      expect(result.proposalId).toBe('99999999-9999-9999-9999-999999999999');
      expect(queries[0]).toBe('SET LOCAL ROLE ai_stage_writer;');
      expect(queries[1]).toContain('SELECT stage_ai_action_proposal(');
    });

    it('rejects invalid preconditionStateHash format in withPrimaryProposalWriter', async () => {
      const mockClient = { query: vi.fn() };

      await expect(
        withPrimaryProposalWriter(mockClient, {
          tenantId: validTenantId,
          sourceLayer: 'AI_LAYER_1_TOOL',
          toolOrJobName: 'fd_propose_unit_swap',
          targetDepartmentCode: '05_FRONT_OFFICE',
          targetEntityType: 'UNIT',
          targetEntityCode: 'B3-204',
          preconditionStateHash: 'too_short_hash',
          proposedPayload: {},
          rationaleSummary: 'test',
          requestedByUserId: '44444444-4444-4444-4444-444444444444',
          expiresAt: new Date(),
        })
      ).rejects.toThrow(PreconditionStateHashInvalidError);
    });

    it('rejects self-approval when requestedByUserId matches reviewedByUserId', async () => {
      const mockClient = { query: vi.fn() };
      const userId = '44444444-4444-4444-4444-444444444444';

      await expect(
        withPrimaryProposalWriter(mockClient, {
          tenantId: validTenantId,
          sourceLayer: 'AI_LAYER_1_TOOL',
          toolOrJobName: 'fd_propose_unit_swap',
          targetDepartmentCode: '05_FRONT_OFFICE',
          targetEntityType: 'UNIT',
          targetEntityCode: 'B3-204',
          preconditionStateHash: 'b'.repeat(64),
          proposedPayload: {},
          rationaleSummary: 'test',
          requestedByUserId: userId,
          reviewedByUserId: userId, // self-approval violation!
          expiresAt: new Date(),
        })
      ).rejects.toThrow(SelfApprovalForbiddenError);
    });
  });

  describe('Hospitality Metric Catalogue & AST Gate (metric-catalogue.ts)', () => {
    it('defines exactly 24 canonical hospitality metrics', () => {
      expect(TOTAL_METRIC_COUNT).toBe(24);
      expect(HOSPITALITY_METRIC_CATALOGUE).toHaveLength(24);
    });

    it('contains all core required metrics: RevPAR, ADR, GOPPAR, ThreeMargins, Cuma Turnover, Bellboy, KDS, AvT, Fouling, POR, Çark, Cayma', () => {
      const requiredKeys = [
        'M-REV-REVPAR',
        'M-REV-ADR',
        'M-FIN-GOPPAR',
        'M-FIN-MARGIN',
        'M-OPS-TURNOVER',
        'M-OPS-BELL',
        'M-FNB-KDS',
        'M-WMS-AVT',
        'M-ENG-FOULING',
        'M-ENG-POR',
        'M-TS-CARK',
        'M-TS-CAYMA',
      ];

      for (const key of requiredKeys) {
        const metric = getMetricByKey(key);
        expect(metric, `Metric ${key} should be registered`).toBeDefined();
        expect(metric?.metricKey).toBe(key);
        expect(metric?.activeVersionNo).toBe(1);
      }
    });

    it('verifies that all 24 metric pgSqlAstTemplate and chSqlAstTemplate pass validateSelectOnlySqlAst', () => {
      for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
        const pgValidation = validateSelectOnlySqlAst(metric.pgSqlAstTemplate);
        expect(pgValidation.valid, `Metric ${metric.metricKey} pgSqlAstTemplate failed: ${pgValidation.error}`).toBe(true);

        if (metric.chSqlAstTemplate) {
          const chValidation = validateSelectOnlySqlAst(metric.chSqlAstTemplate);
          expect(chValidation.valid, `Metric ${metric.metricKey} chSqlAstTemplate failed: ${chValidation.error}`).toBe(true);
        }
      }
    });

    it('rejects SQL injection attacks: DDL, DML mutations, and multi-statements', () => {
      expect(validateSelectOnlySqlAst('DROP TABLE folio_ledger_entry;').valid).toBe(false);
      expect(validateSelectOnlySqlAst('DELETE FROM physical_unit WHERE unit_id = 1;').valid).toBe(false);
      expect(validateSelectOnlySqlAst('UPDATE physical_unit SET fo_occupancy_status = \'OCCUPIED\';').valid).toBe(false);
      expect(validateSelectOnlySqlAst('INSERT INTO audit_trail_events (event_uuid) VALUES (\'x\');').valid).toBe(false);
      expect(validateSelectOnlySqlAst('SELECT 1; DROP TABLE physical_unit;').valid).toBe(false);
      expect(validateSelectOnlySqlAst('ALTER TABLE physical_unit DROP COLUMN unit_code;').valid).toBe(false);
      expect(validateSelectOnlySqlAst('TRUNCATE TABLE folio_window;').valid).toBe(false);
    });
  });

  // ===========================================================================
  // 5. Prisma Schema & Canonical Parity Manifest (schema-ddl-manifest.ts)
  // ===========================================================================
  describe('5. Prisma Schema & Canonical Table Parity Manifest (schema-ddl-manifest.ts)', () => {
    it('verifies that schema.prisma exists, contains zero Float fields, and maps cleanly to CANONICAL_TABLE_REGISTRY (153 tables)', () => {
      const parity = verifyPrismaAndCanonicalTableParity();

      expect(parity.valid).toBe(true);
      expect(parity.totalCanonicalTables).toBe(153);
      expect(parity.modelsWithZeroFloat).toBe(true);
      expect(parity.floatViolations).toHaveLength(0);
      expect(parity.unmappedModels).toHaveLength(0);
      expect(parity.prismaModelCount).toBe(153);

      // Verify all 14 canonical sections are represented
      expect(parity.representedSections).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);

      // Verify all 153 canonical tables in CANONICAL_TABLE_REGISTRY are mapped 1:1 in schema.prisma
      const mappedTableNames = new Set(parity.modelMappings.map((m) => m.canonicalTableName));
      expect(mappedTableNames.size).toBe(153);
      for (const entry of CANONICAL_TABLE_REGISTRY) {
        expect(
          mappedTableNames.has(entry.tableName),
          `Expected canonical table '${entry.tableName}' (${entry.tableCode}) to be mapped in schema.prisma`,
        ).toBe(true);
      }
    });

    it('proves fail-closed detection when a synthetic schema contains a prohibited Float field', () => {
      const syntheticSchemaWithFloat = `
        datasource db {
          provider = "postgresql"
          url      = env("DATABASE_URL")
        }

        model FaultyFolioRate {
          id        String @id @db.Uuid
          badAmount Float  // Arch Rule 4 violation!
          @@map("folio_window")
        }
      `;

      const models = parsePrismaSchema(syntheticSchemaWithFloat);
      expect(models).toHaveLength(1);
      const faultyModel = models[0];
      expect(faultyModel).toBeDefined();

      const floatField = faultyModel?.fields.find((f) => f.name === 'badAmount');
      expect(floatField?.isFloat).toBe(true);
      expect(floatField?.isDecimal).toBe(false);
    });

    it('proves fail-closed detection when a synthetic model is not in CANONICAL_TABLE_REGISTRY', () => {
      const syntheticSchemaWithRogueModel = `
        datasource db {
          provider = "postgresql"
          url      = env("DATABASE_URL")
        }

        model RogueShadowTable {
          id String @id @db.Uuid
          @@map("rogue_shadow_table")
        }
      `;

      const models = parsePrismaSchema(syntheticSchemaWithRogueModel);
      expect(models).toHaveLength(1);
      const rogueModel = models[0];
      expect(rogueModel).toBeDefined();

      const isKnown =
        CANONICAL_TABLE_REGISTRY.some((t) => t.tableName === rogueModel?.mappedTableName) ||
        Boolean(PRISMA_CANONICAL_SYNONYM_MAP[rogueModel?.mappedTableName ?? '']);

      expect(isKnown).toBe(false);
    });
  });

  // ===========================================================================
  // 6. Test Database Safety Runner (scripts/with-test-db.mjs & scripts/rebuild-test-db.mjs)
  // ===========================================================================
  describe('6. Test Database Safety Guard (scripts/with-test-db.mjs & scripts/rebuild-test-db.mjs)', () => {
    it('verifies DEFAULT_TEST_DATABASE_URL strictly targets panoptesh_test', () => {
      expect(DEFAULT_TEST_DATABASE_URL).toBe(
        'postgresql://postgres:postgres@127.0.0.1:5432/panoptesh_test',
      );
      const validated = parseAndValidateTestDbUrl(DEFAULT_TEST_DATABASE_URL);
      expect(validated.dbName).toBe('panoptesh_test');
    });

    it('accepts valid test database URLs ending with _test', () => {
      const validUrls = [
        'postgresql://postgres:postgres@127.0.0.1:5432/panoptesh_test',
        'postgresql://usr:pwd@db.host.internal:5432/hotel_unit_test?schema=public',
        'postgres://root@localhost:5433/ephemeral_e2e_test',
        'postgresql://app:pass@narven-cluster:5432/ci_regression_test',
      ];

      for (const url of validUrls) {
        const result = parseAndValidateTestDbUrl(url);
        expect(result.dbName.endsWith('_test')).toBe(true);
      }
    });

    it('strictly rejects non-_test database URLs to prevent touching production or staging databases', () => {
      const dangerousUrls = [
        'postgresql://admin:secret@prod.narven.com:5432/panoptesh_production',
        'postgresql://admin:secret@staging.narven.com:5432/panoptesh_staging',
        'postgresql://localhost:5432/panoptesh',
        'postgresql://localhost:5432/narven_hotel',
        'postgresql://localhost:5432/master',
        'postgresql://localhost:5432/postgres',
      ];

      for (const url of dangerousUrls) {
        expect(
          () => parseAndValidateTestDbUrl(url),
          `Expected URL '${url}' to be rejected by safety guard`,
        ).toThrow(/SAFETY VIOLATION.*Target database name must strictly end with '_test'/);
      }
    });

    it('strictly rejects invalid or missing database names in DATABASE_URL', () => {
      expect(() => parseAndValidateTestDbUrl('postgresql://localhost:5432/')).toThrow(
        /Database name is missing in DATABASE_URL/,
      );
      expect(() => parseAndValidateTestDbUrl('')).toThrow(
        /DATABASE_URL must be a non-empty string/,
      );
      expect(() => parseAndValidateTestDbUrl('not-a-valid-url')).toThrow(
        /Invalid DATABASE_URL format/,
      );
    });

    it('verifies rebuild-test-db current_database() assertion strictly requires panoptesh_test', () => {
      expect(verifyCurrentDatabase('panoptesh_test')).toBe(true);

      expect(() => verifyCurrentDatabase('panoptesh_prod')).toThrow(
        /SAFETY VIOLATION: Expected current_database\(\) === 'panoptesh_test', got 'panoptesh_prod'/,
      );
      expect(() => verifyCurrentDatabase('panoptesh_staging')).toThrow(
        /SAFETY VIOLATION: Expected current_database\(\) === 'panoptesh_test', got 'panoptesh_staging'/,
      );
      expect(() => verifyCurrentDatabase('panoptesh')).toThrow(
        /SAFETY VIOLATION: Expected current_database\(\) === 'panoptesh_test', got 'panoptesh'/,
      );
      expect(() => verifyCurrentDatabase('postgres')).toThrow(
        /SAFETY VIOLATION: Expected current_database\(\) === 'panoptesh_test', got 'postgres'/,
      );
    });

    it('executes rebuildTestDatabase against mock executor verifying current_database and statement count', async () => {
      const executedStatements: string[] = [];
      const mockExecutor = {
        query: vi.fn().mockImplementation((sql: string) => {
          if (sql.includes('current_database()')) {
            return Promise.resolve({ rows: [{ current_db: 'panoptesh_test' }] });
          }
          executedStatements.push(sql);
          return Promise.resolve({ rows: [] });
        }),
      };

      const result = await rebuildTestDatabase(mockExecutor);
      expect(result.targetDb).toBe('panoptesh_test');
      expect(result.statementsCount).toBeGreaterThan(760);
      expect(executedStatements.length).toBe(result.statementsCount);
      expect(mockExecutor.query).toHaveBeenCalledWith('SELECT current_database() AS current_db;');
    });

    it('builds non-destructive forward-only migration plan (zero DROP TABLE) and enforces --prod-only safety on panoptesh_test', async () => {
      const plan = buildForwardOnlyMigrationPlan();
      expect(plan).toHaveLength(4);
      for (const step of plan) {
        expect(step.sha256).toMatch(/^[a-f0-9]{64}$/);
        const sqlText = step.statements.join('\n');
        expect(sqlText).not.toMatch(/\bDROP\s+(?:TABLE|SCHEMA)\b/i);
      }

      const mockProdDriver = {
        query: vi.fn(async (sql: string) => {
          if (sql.includes('current_database()')) {
            return { rows: [{ db_name: 'panoptesh_test' }], rowCount: 1 };
          }
          return { rows: [], rowCount: 0 };
        }),
      };

      await expect(
        runProdMigration({ driver: mockProdDriver, prodOnly: true }),
      ).rejects.toThrow(/SAFETY VIOLATION.*panoptesh_test/);
    });
  });
});

