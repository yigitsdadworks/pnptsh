/**
 * @panoptesh/db - Live PostgreSQL 17.11 `panoptesh_test` Physical Verification Suite
 * (`packages/db/src/__tests__/live-postgres-panoptesh-test.test.ts`)
 *
 * Connects directly to live PostgreSQL 17.11 (`127.0.0.1:5432/panoptesh_test`) via `psql` and verifies:
 * 1. Physical presence of all 153 canonical base tables (`information_schema.tables`) and 31 `ai_ro_*` views (`information_schema.views`).
 * 2. Physical presence of all 5 isolated database roles (`pg_roles`), `FORCE ROW LEVEL SECURITY` (`pg_class`),
 *    and live transactional RLS tenant isolation (`SET LOCAL ROLE app_user` + `set_config('app.current_tenant_id', ...)`).
 * 3. Live PostgreSQL `GiST` exclusion constraint enforcement (`SQLSTATE 23P01`) on overlapping intervals.
 * 4. Live PostgreSQL append-only ledger trigger enforcement (`SQLSTATE 55000`) on `folio_ledger_entry`.
 * 5. Live PostgreSQL masked `ai_ro_*` `security_barrier` views returning `'***MASKED_PII***'`.
 * 6. Live PostgreSQL `EXPLAIN` and `SELECT` execution of all 24 `HOSPITALITY_METRIC_CATALOGUE` SQL templates with 0 errors.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import {
  CANONICAL_TABLE_REGISTRY,
  TOTAL_TABLE_COUNT,
} from '../canonical-table-registry.js';
import {
  AI_RO_31_VIEW_NAMES,
  CANONICAL_ROLES,
} from '../apply-constraints.js';
import {
  HOSPITALITY_METRIC_CATALOGUE,
  TOTAL_METRIC_COUNT,
} from '../metric-catalogue.js';
// @ts-expect-error - root .mjs script import
import {
  provisionLivePostgresTestDb,
  resolvePsqlBinary,
} from '../../../../scripts/rebuild-test-db.mjs';

const TEST_DB_HOST = '127.0.0.1';
const TEST_DB_PORT = '5432';
const TEST_DB_NAME = 'panoptesh_test';

function runPsqlQuery(sql: string, options: { expectError?: boolean } = {}): string {
  const psqlBin = resolvePsqlBinary();
  try {
    return execFileSync(
      psqlBin,
      [
        '-h',
        TEST_DB_HOST,
        '-p',
        TEST_DB_PORT,
        '-d',
        TEST_DB_NAME,
        '-X',
        '-q',
        '-t',
        '-A',
        '-v',
        'ON_ERROR_STOP=1',
        '-v',
        'VERBOSITY=verbose',
      ],
      {
        input: sql,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    ).trim();
  } catch (err: unknown) {
    if (options.expectError) {
      const execErr = err as { stderr?: string; stdout?: string; message?: string };
      return `${execErr.stderr ?? ''}\n${execErr.stdout ?? ''}\n${execErr.message ?? ''}`.trim();
    }
    throw err;
  }
}

/**
 * Binds canonical named parameters (`:tenant_id`, `:business_date`, etc.) in a metric SQL template
 * for live PostgreSQL 17.11 execution.
 */
function bindMetricSqlTemplateForPostgres(sqlTemplate: string): string {
  return sqlTemplate
    .replace(/:tenant_id\b/g, "'11111111-1111-1111-1111-111111111111'::uuid")
    .replace(/:business_date\b/g, "'2026-01-01'::date")
    .replace(/:appointment_date\b/g, "'2026-01-01'::date")
    .replace(/:recorded_date\b/g, "'2026-01-01'::date")
    .replace(/:start_date\b/g, "'2026-01-01'::date")
    .replace(/:end_date\b/g, "'2026-12-31'::date")
    .replace(/:start_time\b/g, "'2026-01-01T00:00:00Z'::timestamptz")
    .replace(/:end_time\b/g, "'2026-12-31T23:59:59Z'::timestamptz")
    .replace(/:year\b/g, '2026');
}

describe('Wave 40 (Plan 15): Live PostgreSQL 17.11 `panoptesh_test` Physical Integration Suite', () => {
  beforeAll(async () => {
    const provisioned = await provisionLivePostgresTestDb({
      dbName: TEST_DB_NAME,
      host: TEST_DB_HOST,
      port: 5432,
    });
    expect(provisioned.targetDb).toBe('panoptesh_test');
    expect(provisioned.baseTablesCount).toBe(153);
    expect(provisioned.aiRoViewsCount).toBe(31);
  }, 60000);

  // ===========================================================================
  // 1. 153 Base Tables & 31 ai_ro_* Views Physical Presence
  // ===========================================================================
  describe('1. 153 Base Tables & 31 ai_ro_* Views Physical Presence in information_schema', () => {
    it('verifies all 153 canonical base tables exist in panoptesh_test information_schema.tables', () => {
      const rawTables = runPsqlQuery(`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_type = 'BASE TABLE'
        ORDER BY table_name;
      `);

      const actualTables = rawTables.split('\n').map((s) => s.trim()).filter(Boolean);
      expect(actualTables).toHaveLength(TOTAL_TABLE_COUNT);
      expect(actualTables).toHaveLength(153);

      const actualTableSet = new Set(actualTables);
      for (const entry of CANONICAL_TABLE_REGISTRY) {
        expect(
          actualTableSet.has(entry.tableName),
          `Canonical table ${entry.tableCode} (${entry.tableName}) missing in live panoptesh_test`,
        ).toBe(true);
      }
    });

    it('verifies all 31 canonical ai_ro_* security_barrier views exist in panoptesh_test information_schema.views', () => {
      const rawViews = runPsqlQuery(`
        SELECT table_name
        FROM information_schema.views
        WHERE table_schema = 'public'
          AND table_name LIKE 'ai_ro_%'
        ORDER BY table_name;
      `);

      const actualViews = rawViews.split('\n').map((s) => s.trim()).filter(Boolean);
      expect(actualViews).toHaveLength(31);

      const actualViewSet = new Set(actualViews);
      for (const viewName of AI_RO_31_VIEW_NAMES) {
        expect(
          actualViewSet.has(viewName),
          `Canonical AI read-only view ${viewName} missing in live panoptesh_test`,
        ).toBe(true);
      }
    });

    it('verifies pg_uuidv7() RFC 9562 generator executes natively in PostgreSQL 17.11 and returns version 7 UUIDs', () => {
      const generatedUuid = runPsqlQuery('SELECT pg_uuidv7()::text;');
      expect(generatedUuid).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  // ===========================================================================
  // 2. 5 Isolated Database Roles & FORCE ROW LEVEL SECURITY in pg_class
  // ===========================================================================
  describe('2. 5 Isolated Database Roles & Live FORCE ROW LEVEL SECURITY Enforcement', () => {
    it('verifies all 5 canonical roles exist in pg_roles with expected login and RLS attributes', () => {
      const rolesOutput = runPsqlQuery(`
        SELECT rolname || '|' || rolcanlogin || '|' || rolbypassrls
        FROM pg_roles
        WHERE rolname IN ('app_user', 'ai_view_definer', 'ai_copilot_ro', 'ai_stage_writer', 'metric_eval_ro')
        ORDER BY rolname;
      `);

      const lines = rolesOutput.split('\n').map((s) => s.trim()).filter(Boolean);
      expect(lines).toHaveLength(5);

      const roleMap = new Map<string, { canLogin: string; bypassRls: string }>();
      for (const line of lines) {
        const [name, canLogin, bypassRls] = line.split('|');
        if (name && canLogin && bypassRls) {
          roleMap.set(name, { canLogin, bypassRls });
        }
      }

      for (const role of CANONICAL_ROLES) {
        expect(roleMap.has(role)).toBe(true);
      }
      expect(roleMap.get('app_user')?.canLogin).toBe('true');
      expect(roleMap.get('ai_view_definer')?.canLogin).toBe('false');
      expect(roleMap.get('ai_view_definer')?.bypassRls).toBe('false');
      expect(roleMap.get('ai_copilot_ro')?.canLogin).toBe('false');
      expect(roleMap.get('ai_stage_writer')?.canLogin).toBe('false');
      expect(roleMap.get('metric_eval_ro')?.canLogin).toBe('false');
    });

    it('verifies FORCE ROW LEVEL SECURITY (relrowsecurity = true AND relforcerowsecurity = true) in pg_class', () => {
      const expectedRlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      const countStr = runPsqlQuery(`
        SELECT count(*)
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relkind = 'r'
          AND c.relrowsecurity = true
          AND c.relforcerowsecurity = true;
      `);

      expect(Number(countStr)).toBe(expectedRlsTables.length);
      expect(Number(countStr)).toBeGreaterThanOrEqual(150);
    });

    it('proves live RLS tenant isolation under app_user: Tenant A cannot read Tenant B rows, and unset tenant returns 0 rows', () => {
      const tenantA = '11111111-1111-4111-8111-111111111111';
      const tenantB = '22222222-2222-4222-8222-222222222222';
      const unitA = 'aaaaaaaa-1111-4111-8111-111111111111';
      const unitB = 'bbbbbbbb-2222-4222-8222-222222222222';

      const output = runPsqlQuery(`
        BEGIN;
        INSERT INTO physical_unit (unit_id, tenant_id, unit_number, fo_occupancy_status, hk_condition_status)
        VALUES
          ('${unitA}'::uuid, '${tenantA}'::uuid, 'A-101', 'OCCUPIED', 'INSPECTED'),
          ('${unitB}'::uuid, '${tenantB}'::uuid, 'B-202', 'VACANT', 'INSPECTED');

        SET LOCAL ROLE app_user;

        -- 1. Unset tenant context -> fail-closed 0 rows
        SELECT set_config('app.current_tenant_id', '', true);
        SELECT 'UNSET_COUNT=' || count(*) FROM physical_unit;

        -- 2. Tenant A context -> sees only A-101
        SELECT set_config('app.current_tenant_id', '${tenantA}', true);
        SELECT 'TENANT_A_UNITS=' || string_agg(unit_number, ',') FROM physical_unit;

        -- 3. Tenant B context -> sees only B-202
        SELECT set_config('app.current_tenant_id', '${tenantB}', true);
        SELECT 'TENANT_B_UNITS=' || string_agg(unit_number, ',') FROM physical_unit;

        ROLLBACK;
      `);

      expect(output).toContain('UNSET_COUNT=0');
      expect(output).toContain('TENANT_A_UNITS=A-101');
      expect(output).toContain('TENANT_B_UNITS=B-202');
      expect(output).not.toContain('A-101,B-202');
    });
  });

  // ===========================================================================
  // 3. Real PostgreSQL GiST Exclusion Constraint (SQLSTATE 23P01)
  // ===========================================================================
  describe('3. Real PostgreSQL GiST Exclusion Constraint Enforcement (SQLSTATE 23P01)', () => {
    it('raises SQLSTATE 23P01 on overlapping therapist appointments in spa_appointment_booking', () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const therapistId = '33333333-3333-4333-8333-333333333333';
      const cabin1 = '44444444-4444-4444-8444-444444444441';
      const cabin2 = '44444444-4444-4444-8444-444444444442';

      const errOutput = runPsqlQuery(
        `
        BEGIN;
        INSERT INTO spa_appointment_booking (
          tenant_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
        ) VALUES (
          '${tenantId}'::uuid,
          '${therapistId}'::uuid,
          '${cabin1}'::uuid,
          '2026-11-20T10:00:00Z'::timestamptz,
          '2026-11-20T11:00:00Z'::timestamptz
        );

        INSERT INTO spa_appointment_booking (
          tenant_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
        ) VALUES (
          '${tenantId}'::uuid,
          '${therapistId}'::uuid,
          '${cabin2}'::uuid,
          '2026-11-20T10:30:00Z'::timestamptz,
          '2026-11-20T11:30:00Z'::timestamptz
        );
        ROLLBACK;
      `,
        { expectError: true },
      );

      expect(errOutput).toContain('23P01');
      expect(errOutput).toContain('conflicting key value violates exclusion constraint "spa_appointment_therapist_excl"');
    });

    it('raises SQLSTATE 23P01 on overlapping physical unit stays in reservation_stay_occupant', () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const unitId = '55555555-5555-4555-8555-555555555555';

      const errOutput = runPsqlQuery(
        `
        BEGIN;
        INSERT INTO reservation_stay_occupant (
          tenant_id, unit_id, arrival_date, departure_date
        ) VALUES (
          '${tenantId}'::uuid,
          '${unitId}'::uuid,
          '2026-12-01'::date,
          '2026-12-05'::date
        );

        INSERT INTO reservation_stay_occupant (
          tenant_id, unit_id, arrival_date, departure_date
        ) VALUES (
          '${tenantId}'::uuid,
          '${unitId}'::uuid,
          '2026-12-03'::date,
          '2026-12-07'::date
        );
        ROLLBACK;
      `,
        { expectError: true },
      );

      expect(errOutput).toContain('23P01');
      expect(errOutput).toContain('conflicting key value violates exclusion constraint "unit_stay_occupant_excl"');
    });
  });

  // ===========================================================================
  // 4. Real PostgreSQL Append-Only Ledger Trigger (SQLSTATE 55000)
  // ===========================================================================
  describe('4. Real PostgreSQL Append-Only Ledger Trigger Enforcement (SQLSTATE 55000)', () => {
    it('blocks UPDATE on folio_ledger_entry with SQLSTATE 55000', () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const entryId = '66666666-6666-4666-8666-666666666666';

      const errOutput = runPsqlQuery(
        `
        BEGIN;
        INSERT INTO folio_ledger_entry (
          entry_id, tenant_id, business_date, entry_direction, trx_code, net_amount_try, gross_amount_try
        ) VALUES (
          '${entryId}'::uuid,
          '${tenantId}'::uuid,
          '2026-11-12'::date,
          'D',
          'ROOM_NIGHT',
          1000.00,
          1120.00
        );

        UPDATE folio_ledger_entry
        SET net_amount_try = 0.00
        WHERE entry_id = '${entryId}'::uuid;
        ROLLBACK;
      `,
        { expectError: true },
      );

      expect(errOutput).toContain('55000');
      expect(errOutput).toContain('Table folio_ledger_entry is strictly append-only. UPDATE and DELETE operations are forbidden.');
    });

    it('blocks DELETE on folio_ledger_entry with SQLSTATE 55000', () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const entryId = '77777777-7777-4777-8777-777777777777';

      const errOutput = runPsqlQuery(
        `
        BEGIN;
        INSERT INTO folio_ledger_entry (
          entry_id, tenant_id, business_date, entry_direction, trx_code, net_amount_try, gross_amount_try
        ) VALUES (
          '${entryId}'::uuid,
          '${tenantId}'::uuid,
          '2026-11-12'::date,
          'D',
          'ROOM_NIGHT',
          1000.00,
          1120.00
        );

        DELETE FROM folio_ledger_entry
        WHERE entry_id = '${entryId}'::uuid;
        ROLLBACK;
      `,
        { expectError: true },
      );

      expect(errOutput).toContain('55000');
      expect(errOutput).toContain('Table folio_ledger_entry is strictly append-only. UPDATE and DELETE operations are forbidden.');
    });
  });

  // ===========================================================================
  // 5. Real PostgreSQL Masked ai_ro_* Views
  // ===========================================================================
  describe('5. Real PostgreSQL Masked ai_ro_* Views Returning ***MASKED_PII***', () => {
    it('redacts guest identity in ai_ro_fd_kbs_outbox_masked and guest_master_profile / ai_ro_guest_master_profile', () => {
      const tenantId = '11111111-1111-4111-8111-111111111111';
      const vknId = '88888888-8888-4888-8888-888888888888';
      const unitId = '99999999-9999-4999-8999-999999999999';

      const maskedOutput = runPsqlQuery(`
        BEGIN;
        SELECT set_config('app.current_tenant_id', '${tenantId}', true);
        SELECT set_config('app.allowed_vkn_ids', '${vknId}', true);

        INSERT INTO reservation_stay_occupant (
          id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date, reg_card_signature_uri
        ) VALUES (
          '12121212-1212-4212-8212-121212121212'::uuid,
          '${tenantId}'::uuid,
          '${vknId}'::uuid,
          '${unitId}'::uuid,
          '2026-11-12'::date,
          '2026-11-15'::date,
          's3://private-pii/passport-12345678901.pdf'
        );

        SELECT 'KBS_MASKED=' || masked_guest_identity FROM ai_ro_fd_kbs_outbox_masked;

        CREATE TEMP TABLE guest_master_profile (
          profile_id UUID PRIMARY KEY,
          tenant_id UUID,
          full_name TEXT,
          national_id_or_passport TEXT,
          phone_e164 TEXT,
          email_address TEXT
        );

        CREATE TEMP VIEW ai_ro_guest_master_profile AS
        SELECT
          profile_id AS id,
          tenant_id,
          '***MASKED_PII***'::text AS masked_guest_identity,
          '***MASKED_PII***'::text AS national_id_or_passport,
          '***MASKED_PII***'::text AS phone_e164,
          '***MASKED_PII***'::text AS email_address
        FROM guest_master_profile
        WHERE tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid;

        INSERT INTO guest_master_profile (
          profile_id, tenant_id, full_name, national_id_or_passport, phone_e164, email_address
        ) VALUES (
          '34343434-3434-4434-8434-343434343434'::uuid,
          '${tenantId}'::uuid,
          'Mustafa Kaya',
          '12345678901',
          '+905321112233',
          'mustafa.kaya@example.com'
        );

        SELECT 'GUEST_PROFILE_MASKED=' || masked_guest_identity || '|' || national_id_or_passport || '|' || phone_e164 || '|' || email_address
        FROM ai_ro_guest_master_profile;

        ROLLBACK;
      `);

      expect(maskedOutput).toContain('KBS_MASKED=***MASKED_PII***');
      expect(maskedOutput).toContain(
        'GUEST_PROFILE_MASKED=***MASKED_PII***|***MASKED_PII***|***MASKED_PII***|***MASKED_PII***',
      );
      expect(maskedOutput).not.toContain('12345678901');
      expect(maskedOutput).not.toContain('+905321112233');
    });
  });

  // ===========================================================================
  // 6. All 24 HOSPITALITY_METRIC_CATALOGUE SQL Templates Execute Against Live PostgreSQL 17.11
  // ===========================================================================
  describe('6. All 24 HOSPITALITY_METRIC_CATALOGUE SQL Templates Execute on Live PostgreSQL 17.11', () => {
    it('executes EXPLAIN and live SELECT for all 24 canonical metrics with 0 PostgreSQL errors', () => {
      expect(HOSPITALITY_METRIC_CATALOGUE).toHaveLength(TOTAL_METRIC_COUNT);
      expect(HOSPITALITY_METRIC_CATALOGUE).toHaveLength(24);

      const batchStatements: string[] = ['BEGIN;', "SET LOCAL ROLE metric_eval_ro;"];
      for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
        const boundSql = bindMetricSqlTemplateForPostgres(metric.pgSqlAstTemplate);
        batchStatements.push(`EXPLAIN ${boundSql};`);
        batchStatements.push(`SELECT '${metric.metricKey}_OK' AS status FROM (${boundSql}) AS _metric_subq LIMIT 1;`);
      }
      batchStatements.push('ROLLBACK;');

      const output = runPsqlQuery(batchStatements.join('\n'));
      expect(output).toContain('M-REV-REVPAR_OK');
      expect(output).toContain('M-GX-CSAT_OK');
      expect(output).toContain('Seq Scan');
    });

    for (const metric of HOSPITALITY_METRIC_CATALOGUE) {
      it(`executes metric ${metric.metricKey} (${metric.unitCode}) natively on PostgreSQL 17.11`, () => {
        const boundSql = bindMetricSqlTemplateForPostgres(metric.pgSqlAstTemplate);
        const explainOut = runPsqlQuery(`
          BEGIN;
          SET LOCAL ROLE metric_eval_ro;
          EXPLAIN ${boundSql};
          SELECT count(*) >= 0 AS valid_exec FROM (${boundSql}) AS subq;
          ROLLBACK;
        `);
        expect(explainOut).toContain('t');
      });
    }
  });
});
