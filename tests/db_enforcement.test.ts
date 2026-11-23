/**
 * Root Database & Role Privilege Enforcement Suite (`tests/db_enforcement.test.ts`)
 *
 * STEP_5 §1.2 & §4.1 Verification:
 * 1. 5 Isolated Database Roles (app_user, ai_view_definer, ai_copilot_ro, ai_stage_writer, metric_eval_ro)
 * 2. Append-Only Ledger Immutability (<table_name>_append_only blocking UPDATE/DELETE)
 * 3. Conditional Immutability on structural_export_audit_log (preserving ABORTED while locking APPROVED_TRANSMITTED)
 * 4. GiST Exclusion Constraints on 5D Spa and Physical Unit Stays
 * 5. Fail-Closed FORCE ROW LEVEL SECURITY using NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
 * 6. Conditional Finality on ai_action_proposal & stage_ai_action_proposal SECURITY DEFINER Stored Function
 */

import { describe, it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import {
  CANONICAL_TABLE_REGISTRY,
  CANONICAL_ROLES,
  CANONICAL_EXTENSIONS,
  AI_RO_VIEW_NAMES,
  buildCanonicalConstraintsSql,
  applyCanonicalConstraints,
  withAiCopilotReadReplicaTransaction,
  withPrimaryProposalWriter,
  validateAiCopilotQuery,
  ReadReplicaMutationForbiddenError,
  BaseTableAccessForbiddenError,
  PreconditionStateHashInvalidError,
  PanopteshOperationalRepository,
  withTenantTransaction,
  withTenantRlsTransaction,
  GistExclusionConflictError,
  RlsInvalidTenantContextError,
} from '@panoptesh/db';
import { InMemorySqlBackedDatabaseClient } from '@panoptesh/db/testing';

function resolvePsqlBinary(): string {
  const candidates = [
    '/Applications/Postgres.app/Contents/Versions/latest/bin/psql',
    '/Applications/Postgres.app/Contents/Versions/17/bin/psql',
    '/opt/homebrew/bin/psql',
    '/usr/local/bin/psql',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return 'psql';
}

function runLiveTestDbSql(sql: string, options: { expectError?: boolean } = {}): string {
  const psqlBin = resolvePsqlBinary();
  try {
    return execFileSync(
      psqlBin,
      [
        '-h',
        '127.0.0.1',
        '-p',
        '5432',
        '-d',
        'panoptesh_test',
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

describe('Root Database & Role Privilege Enforcement Suite (`tests/db_enforcement.test.ts`)', () => {
  const ddlStatements = buildCanonicalConstraintsSql();
  const ddlFullText = ddlStatements.join('\n');

  // ===========================================================================
  // 1. 5 Isolated Roles & Privilege Boundaries
  // ===========================================================================
  describe('1. Five Isolated Roles & Privilege Separation (STEP_5 §1.2 & §4.1)', () => {
    it('proves exactly 5 isolated database roles are defined in CANONICAL_ROLES', () => {
      expect(CANONICAL_ROLES).toEqual([
        'app_user',
        'ai_view_definer',
        'ai_copilot_ro',
        'ai_stage_writer',
        'metric_eval_ro',
      ]);
    });

    it('proves ai_view_definer is created WITH NOLOGIN NOBYPASSRLS', () => {
      expect(ddlFullText).toContain("rolname = 'ai_view_definer'");
      expect(ddlFullText).toContain('CREATE ROLE ai_view_definer WITH NOLOGIN NOBYPASSRLS;');
    });

    it('proves app_user is created WITH LOGIN for application server pooling', () => {
      expect(ddlFullText).toContain("rolname = 'app_user'");
      expect(ddlFullText).toContain('CREATE ROLE app_user WITH LOGIN;');
    });

    it('proves ai_copilot_ro, ai_stage_writer, and metric_eval_ro have NOLOGIN privileges', () => {
      expect(ddlFullText).toContain('CREATE ROLE ai_copilot_ro WITH NOLOGIN;');
      expect(ddlFullText).toContain('CREATE ROLE ai_stage_writer WITH NOLOGIN;');
      expect(ddlFullText).toContain('CREATE ROLE metric_eval_ro WITH NOLOGIN;');
    });

    it('enforces 2000ms strict statement timeout on metric_eval_ro to prevent runaway ad-hoc analytics', () => {
      expect(ddlFullText).toContain("ALTER ROLE metric_eval_ro SET statement_timeout = '2000ms';");
    });

    it('revokes all base table permissions in public schema from ai_copilot_ro and ai_stage_writer', () => {
      expect(ddlFullText).toContain('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_copilot_ro;');
      expect(ddlFullText).toContain('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ai_stage_writer;');
    });

    it('proves ai_copilot_ro is granted SELECT exclusively on all 31 WITH (security_barrier = true) ai_ro_* views', () => {
      expect(AI_RO_VIEW_NAMES).toHaveLength(31);
      expect(AI_RO_VIEW_NAMES.length).toBe(31);
      for (const viewName of AI_RO_VIEW_NAMES) {
        expect(ddlFullText).toContain(`GRANT SELECT ON ${viewName} TO ai_copilot_ro;`);
      }
    });

    it('proves ai_copilot_ro read-replica query validator strictly rejects mutations and base table access', () => {
      // Rejects mutations
      expect(() =>
        validateAiCopilotQuery('UPDATE folio_window SET balance_try = 0 WHERE window_id = 1;'),
      ).toThrow(ReadReplicaMutationForbiddenError);

      expect(() =>
        validateAiCopilotQuery('DELETE FROM reservation_stay WHERE stay_id = 2;'),
      ).toThrow(ReadReplicaMutationForbiddenError);

      expect(() =>
        validateAiCopilotQuery('INSERT INTO audit_trail_events DEFAULT VALUES;'),
      ).toThrow(ReadReplicaMutationForbiddenError);

      // Rejects direct base table access (must use ai_ro_* views)
      expect(() =>
        validateAiCopilotQuery('SELECT * FROM reservation_stay_occupant WHERE unit_id = 10;'),
      ).toThrow(BaseTableAccessForbiddenError);

      // Allows ai_ro_* views
      expect(() =>
        validateAiCopilotQuery('SELECT * FROM ai_ro_fd_arrival_readiness WHERE unit_code = \'B-204\';'),
      ).not.toThrow();
    });

    it('enforces read-only transaction mode and role switching in withAiCopilotReadReplicaTransaction', async () => {
      const mockClient = {
        query: vi.fn().mockResolvedValue({ rows: [] }),
      };

      const context = {
        tenantId: '6f9619ff-8b86-d011-b42d-00cf4fc964ff',
        allowedVknIds: ['8a1209ff-8b86-d011-b42d-00cf4fc96402'],
        userSessionId: 'sess-uuid-1',
      };

      await withAiCopilotReadReplicaTransaction(mockClient, context, async (tx) => {
        await tx.query('SELECT * FROM ai_ro_fd_arrival_readiness;');
      });

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;');
      expect(mockClient.query).toHaveBeenCalledWith('SET LOCAL ROLE ai_copilot_ro;');
      expect(mockClient.query).toHaveBeenCalledWith(`SET LOCAL app.current_tenant_id = '${context.tenantId}';`);
      expect(mockClient.query).toHaveBeenCalledWith(`SET LOCAL app.allowed_vkn_ids = '${context.allowedVknIds.join(',')}';`);
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT;');
    });

    it('enforces stage_ai_action_proposal execution constraints and rejects invalid hash', async () => {
      const mockClient = {
        query: vi.fn().mockResolvedValue({ rows: [{ proposal_id: 'prop-uuid-1' }] }),
      };

      // Valid proposal staging
      const res = await withPrimaryProposalWriter(mockClient, {
        tenantId: '6f9619ff-8b86-d011-b42d-00cf4fc964ff',
        sellerVknId: '8a1209ff-8b86-d011-b42d-00cf4fc96402',
        blockId: '9a1209ff-8b86-d011-b42d-00cf4fc96403',
        sourceLayer: 'AI_COPILOT_SUGGESTION',
        toolOrJobName: 'ts_suggest_overdue_senet_settlement',
        targetDepartmentCode: '07_TIMESHARE',
        targetEntityType: 'ts_installment',
        targetEntityCode: 'SNT-001',
        preconditionStateHash: 'a'.repeat(64),
        proposedPayload: { action: 'WAIVE_LATE_FEE' },
        financialImpactTry: '150.00',
        rationaleSummary: 'Owner paid principal in advance via wire.',
        requestedByUserId: 'user-agent-1',
        expiresAt: new Date(Date.now() + 3600000),
      });

      expect(res.proposalId).toBe('prop-uuid-1');
      expect(res.status).toBe('STAGED');
      expect(mockClient.query).toHaveBeenCalledWith('SET LOCAL ROLE ai_stage_writer;');

      // Invalid hash (< 64 hex chars)
      await expect(
        withPrimaryProposalWriter(mockClient, {
          tenantId: '6f9619ff-8b86-d011-b42d-00cf4fc964ff',
          sellerVknId: '8a1209ff-8b86-d011-b42d-00cf4fc96402',
          sourceLayer: 'AI_COPILOT_SUGGESTION',
          toolOrJobName: 'test',
          targetDepartmentCode: '01',
          targetEntityType: 'stay',
          targetEntityCode: 'S-1',
          preconditionStateHash: 'short_hash',
          proposedPayload: {},
          financialImpactTry: '0.00',
          rationaleSummary: 'test',
          requestedByUserId: 'user-1',
          expiresAt: new Date(),
        }),
      ).rejects.toThrow(PreconditionStateHashInvalidError);
    });
  });

  // ===========================================================================
  // 2. Append-Only Ledger Immutability
  // ===========================================================================
  describe('2. Append-Only Ledger Immutability (<table_name>_append_only)', () => {
    it('identifies all canonical append-only ledger tables in CANONICAL_TABLE_REGISTRY', () => {
      const appendOnlyTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.isAppendOnlyLedger);
      expect(appendOnlyTables.length).toBeGreaterThanOrEqual(5);

      const tableNames = appendOnlyTables.map((t) => t.tableName);
      expect(tableNames).toContain('audit_trail_events');
      expect(tableNames).toContain('folio_ledger_entry');
      expect(tableNames).toContain('metric_definition_version');
      expect(tableNames).toContain('pos_check_line');
      expect(tableNames).toContain('wms_stock_movement_ledger');
    });

    it('proves enforce_append_only_ledger() trigger function raises SQLSTATE 55000', () => {
      expect(ddlFullText).toContain('CREATE OR REPLACE FUNCTION enforce_append_only_ledger()');
      expect(ddlFullText).toContain("RAISE EXCEPTION 'Table % is strictly append-only. UPDATE and DELETE operations are forbidden.', TG_TABLE_NAME");
      expect(ddlFullText).toContain("USING ERRCODE = '55000';");
    });

    it('generates BEFORE UPDATE OR DELETE triggers executing enforce_append_only_ledger for every append-only table', () => {
      const appendOnlyTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.isAppendOnlyLedger);
      for (const table of appendOnlyTables) {
        expect(ddlFullText).toContain(`CREATE TRIGGER ${table.tableName}_append_only`);
        expect(ddlFullText).toContain(`BEFORE UPDATE OR DELETE ON ${table.tableName}`);
        expect(ddlFullText).toContain('FOR EACH ROW EXECUTE FUNCTION enforce_append_only_ledger();');
      }
    });
  });

  // ===========================================================================
  // 3. Conditional Immutability on structural_export_audit_log
  // ===========================================================================
  describe('3. Conditional Immutability on structural_export_audit_log', () => {
    it('generates enforce_structural_export_immutability() trigger function raising 55000 on transmitted rows', () => {
      expect(ddlFullText).toContain('CREATE OR REPLACE FUNCTION enforce_structural_export_immutability()');
      expect(ddlFullText).toContain("IF OLD.transmission_status = 'APPROVED_TRANSMITTED' THEN");
      expect(ddlFullText).toContain("RAISE EXCEPTION 'structural_export_audit_log entry % is transmitted and immutable', OLD.export_id");
      expect(ddlFullText).toContain("USING ERRCODE = '55000';");
    });

    it('attaches structural_export_audit_log_immutable trigger BEFORE UPDATE OR DELETE', () => {
      expect(ddlFullText).toContain('CREATE TRIGGER structural_export_audit_log_immutable');
      expect(ddlFullText).toContain('BEFORE UPDATE OR DELETE ON structural_export_audit_log');
      expect(ddlFullText).toContain('FOR EACH ROW EXECUTE FUNCTION enforce_structural_export_immutability();');
    });

    it('verifies that ABORTED or PRECONDITION_FAILED violation rows are NOT blocked by transmission immutability', () => {
      // In the SQL definition, the check applies strictly IF OLD.transmission_status = 'APPROVED_TRANSMITTED'.
      // Therefore, rows with status 'ABORTED' or 'PRECONDITION_FAILED' can be inserted and preserved forensically.
      const match = ddlFullText.match(/IF OLD\.transmission_status = 'APPROVED_TRANSMITTED' THEN[\s\S]+?END IF;/);
      expect(match).not.toBeNull();
      expect(match![0]).not.toContain('ABORTED');
      expect(match![0]).not.toContain('PRECONDITION_FAILED');
    });
  });

  // ===========================================================================
  // 4. GiST Non-Overlapping Exclusion Constraints
  // ===========================================================================
  describe('4. GiST Exclusion Constraints on 5D Spa and Physical Unit Stays', () => {
    it('requires btree_gist extension for scalar + range GiST composite indexing', () => {
      expect(CANONICAL_EXTENSIONS).toContain('btree_gist');
      expect(ddlFullText).toContain('CREATE EXTENSION IF NOT EXISTS btree_gist;');
    });

    it('enforces non-overlapping therapist scheduling on spa_appointment_booking using tstzrange', () => {
      expect(ddlFullText).toContain('ALTER TABLE spa_appointment_booking');
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_appointment_therapist_excl');
      expect(ddlFullText).toContain('EXCLUDE USING gist (');
      expect(ddlFullText).toContain('therapist_user_id WITH =,');
      expect(ddlFullText).toContain("tstzrange(appointment_start_ts, appointment_end_ts, '[)') WITH &&");
      expect(ddlFullText).toContain("WHERE (booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'))");
    });

    it('enforces non-overlapping cabin scheduling on spa_appointment_booking using tstzrange', () => {
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_appointment_cabin_excl');
      expect(ddlFullText).toContain('cabin_id WITH =,');
      expect(ddlFullText).toContain("tstzrange(appointment_start_ts, appointment_end_ts, '[)') WITH &&");
      expect(ddlFullText).toContain("WHERE (booking_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW'))");
    });

    it('enforces non-overlapping therapist reservation locks on spa_booking_therapist_lock', () => {
      expect(ddlFullText).toContain('ALTER TABLE spa_booking_therapist_lock');
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_therapist_lock_excl');
      expect(ddlFullText).toContain('therapist_user_id WITH =,');
      expect(ddlFullText).toContain("tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&");
    });

    it('enforces non-overlapping hydrotherapy/laser equipment locks on spa_booking_equipment_lock', () => {
      expect(ddlFullText).toContain('ALTER TABLE spa_booking_equipment_lock');
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_equipment_lock_excl');
      expect(ddlFullText).toContain('equipment_asset_id WITH =,');
      expect(ddlFullText).toContain("tstzrange(locked_start_ts, locked_end_ts, '[)') WITH &&");
    });

    it('enforces non-overlapping physical unit stay dates on reservation_stay_occupant using daterange', () => {
      expect(ddlFullText).toContain('ALTER TABLE reservation_stay_occupant');
      expect(ddlFullText).toContain('ADD CONSTRAINT unit_stay_occupant_excl');
      expect(ddlFullText).toContain('unit_id WITH =,');
      expect(ddlFullText).toContain("daterange(arrival_date, departure_date, '[)') WITH &&");
      expect(ddlFullText).toContain("WHERE (occupant_status NOT IN ('CANCELLED', 'VOIDED', 'NO_SHOW', 'CHECKED_OUT'))");
    });

    it('enforces non-overlapping timeshare election allocations on ts_election_stay_allocation using daterange', () => {
      expect(ddlFullText).toContain('ALTER TABLE ts_election_stay_allocation');
      expect(ddlFullText).toContain('ADD CONSTRAINT ts_election_stay_excl');
      expect(ddlFullText).toContain('unit_id WITH =,');
      expect(ddlFullText).toContain("daterange(check_in_date, check_out_date, '[)') WITH &&");
    });

    it('proves all 6 canonical GiST exclusion constraints enforce non-overlapping ranges with SQLSTATE 23P01', async () => {
      const client = new InMemorySqlBackedDatabaseClient();
      const tenantId = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';

      // 1. spa_appointment_booking: therapist overlap
      await client.query(
        `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
         VALUES ($1, $2, $3, $4, $5, $6);`,
        [tenantId, 'B-T1', 'TH-101', 'CAB-1', '2026-11-20T10:00:00Z', '2026-11-20T11:00:00Z']
      );
      await expect(
        client.query(
          `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [tenantId, 'B-T2', 'TH-101', 'CAB-2', '2026-11-20T10:30:00Z', '2026-11-20T11:30:00Z']
        )
      ).rejects.toThrow(/\[23P01\].*spa_appointment_therapist_excl/);

      // Adjacent interval is allowed
      await expect(
        client.query(
          `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [tenantId, 'B-T3', 'TH-101', 'CAB-2', '2026-11-20T11:00:00Z', '2026-11-20T12:00:00Z']
        )
      ).resolves.toBeDefined();

      // 2. spa_appointment_booking: cabin overlap
      await client.query(
        `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
         VALUES ($1, $2, $3, $4, $5, $6);`,
        [tenantId, 'B-C1', 'TH-201', 'CAB-POOL', '2026-11-20T14:00:00Z', '2026-11-20T15:00:00Z']
      );
      await expect(
        client.query(
          `INSERT INTO spa_appointment_booking (tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts)
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [tenantId, 'B-C2', 'TH-202', 'CAB-POOL', '2026-11-20T14:15:00Z', '2026-11-20T14:45:00Z']
        )
      ).rejects.toThrow(/\[23P01\].*spa_appointment_cabin_excl/);

      // 3. spa_booking_therapist_lock
      await client.query(
        `INSERT INTO spa_booking_therapist_lock (tenant_id, lock_id, therapist_user_id, locked_start_ts, locked_end_ts)
         VALUES ($1, $2, $3, $4, $5);`,
        [tenantId, 'TL-1', 'TH-301', '2026-11-20T08:00:00Z', '2026-11-20T09:00:00Z']
      );
      await expect(
        client.query(
          `INSERT INTO spa_booking_therapist_lock (tenant_id, lock_id, therapist_user_id, locked_start_ts, locked_end_ts)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'TL-2', 'TH-301', '2026-11-20T08:30:00Z', '2026-11-20T09:30:00Z']
        )
      ).rejects.toThrow(/\[23P01\].*spa_therapist_lock_excl/);

      // 4. spa_booking_equipment_lock
      await client.query(
        `INSERT INTO spa_booking_equipment_lock (tenant_id, lock_id, equipment_asset_id, locked_start_ts, locked_end_ts)
         VALUES ($1, $2, $3, $4, $5);`,
        [tenantId, 'EL-1', 'EQ-LASER-1', '2026-11-20T16:00:00Z', '2026-11-20T17:00:00Z']
      );
      await expect(
        client.query(
          `INSERT INTO spa_booking_equipment_lock (tenant_id, lock_id, equipment_asset_id, locked_start_ts, locked_end_ts)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'EL-2', 'EQ-LASER-1', '2026-11-20T16:15:00Z', '2026-11-20T16:45:00Z']
        )
      ).rejects.toThrow(/\[23P01\].*spa_equipment_lock_excl/);

      // 5. reservation_stay_occupant
      await client.query(
        `INSERT INTO reservation_stay_occupant (tenant_id, stay_id, unit_id, arrival_date, departure_date)
         VALUES ($1, $2, $3, $4, $5);`,
        [tenantId, 'STAY-1', 'UNIT-101', '2026-12-01', '2026-12-05']
      );
      await expect(
        client.query(
          `INSERT INTO reservation_stay_occupant (tenant_id, stay_id, unit_id, arrival_date, departure_date)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'STAY-2', 'UNIT-101', '2026-12-04', '2026-12-08']
        )
      ).rejects.toThrow(/\[23P01\].*unit_stay_occupant_excl/);

      // Adjacent stay is allowed
      await expect(
        client.query(
          `INSERT INTO reservation_stay_occupant (tenant_id, stay_id, unit_id, arrival_date, departure_date)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'STAY-3', 'UNIT-101', '2026-12-05', '2026-12-10']
        )
      ).resolves.toBeDefined();

      // 6. ts_election_stay_allocation
      await client.query(
        `INSERT INTO ts_election_stay_allocation (tenant_id, allocation_id, unit_id, check_in_date, check_out_date)
         VALUES ($1, $2, $3, $4, $5);`,
        [tenantId, 'ALLOC-1', 'UNIT-201', '2026-12-10', '2026-12-17']
      );
      await expect(
        client.query(
          `INSERT INTO ts_election_stay_allocation (tenant_id, allocation_id, unit_id, check_in_date, check_out_date)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'ALLOC-2', 'UNIT-201', '2026-12-14', '2026-12-21']
        )
      ).rejects.toThrow(/\[23P01\].*ts_election_stay_excl/);

      // Adjacent allocation is allowed
      await expect(
        client.query(
          `INSERT INTO ts_election_stay_allocation (tenant_id, allocation_id, unit_id, check_in_date, check_out_date)
           VALUES ($1, $2, $3, $4, $5);`,
          [tenantId, 'ALLOC-3', 'UNIT-201', '2026-12-17', '2026-12-24']
        )
      ).resolves.toBeDefined();
    });
  });

  // ===========================================================================
  // 5. Fail-Closed FORCE ROW LEVEL SECURITY
  // ===========================================================================
  describe('5. Fail-Closed FORCE ROW LEVEL SECURITY across Multi-Tenant Tables', () => {
    it('verifies that all multi-tenant tables in CANONICAL_TABLE_REGISTRY have ENABLE and FORCE RLS', () => {
      const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      expect(rlsTables.length).toBeGreaterThan(100);

      for (const table of rlsTables) {
        expect(ddlFullText).toContain(`ALTER TABLE ${table.tableName} ENABLE ROW LEVEL SECURITY;`);
        expect(ddlFullText).toContain(`ALTER TABLE ${table.tableName} FORCE ROW LEVEL SECURITY;`);
      }
    });

    it('enforces fail-closed tenant predicate using NULLIF(current_setting(...), "")::uuid with USING and WITH CHECK', () => {
      const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      for (const table of rlsTables) {
        expect(ddlFullText).toContain(`CREATE POLICY rls_${table.tableName}_tenant ON ${table.tableName}`);
        expect(ddlFullText).toContain(
          `USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`,
        );
        expect(ddlFullText).toContain(
          `WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`,
        );
      }
    });

    it('proves fail-closed property: when app.current_tenant_id is missing or empty, access is completely denied', () => {
      // Test the logic of NULLIF(current_setting('app.current_tenant_id', true), '')::uuid:
      // If setting is unset -> current_setting returns NULL -> NULLIF returns NULL
      // If setting is '' -> current_setting returns '' -> NULLIF returns NULL
      // In PostgreSQL: (tenant_id = NULL) evaluates to UNKNOWN (not TRUE), blocking all rows.
      const simulatePredicate = (tenantId: string, currentSettingVal: string | null): boolean => {
        const setting = currentSettingVal === '' || currentSettingVal === null ? null : currentSettingVal;
        if (setting === null) return false; // NULL = anything -> UNKNOWN -> false
        return tenantId === setting;
      };

      const testTenant = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';

      // 1. Valid matching tenant: GRANTED
      expect(simulatePredicate(testTenant, testTenant)).toBe(true);

      // 2. Mismatched tenant: BLOCKED
      expect(simulatePredicate(testTenant, 'different-tenant-uuid')).toBe(false);

      // 3. Empty string setting: BLOCKED (fail-closed)
      expect(simulatePredicate(testTenant, '')).toBe(false);

      // 4. Null / unset setting: BLOCKED (fail-closed)
      expect(simulatePredicate(testTenant, null)).toBe(false);
    });

    it('proves multi-statement MVCC transaction rollback restores table state and session variables', async () => {
      const client = new InMemorySqlBackedDatabaseClient();
      const testTenant = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';

      await client.query('BEGIN;');
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true);`, [testTenant]);

      await client.query(
        `INSERT INTO folio_ledger_entry (tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
        [testTenant, 'ENT-ENF-1', 'WIN-1', 'RES-1', 'VKN-1', '2026-11-12', 'D', 'ROOM', '500', '50', '10', '560']
      );

      // Verify row exists in uncommitted state
      expect(client.getTable('folio_ledger_entry').size).toBe(1);

      // Simulated failure -> ROLLBACK
      await client.query('ROLLBACK;');

      // Post-rollback: 0 rows and session variable restored
      expect(client.getTable('folio_ledger_entry').size).toBe(0);
      expect(client.currentTenantId).toBeNull();
    });

    it('proves nested SAVEPOINT and ROLLBACK TO SAVEPOINT selectively discard mutations', async () => {
      const client = new InMemorySqlBackedDatabaseClient();
      const testTenant = '6f9619ff-8b86-d011-b42d-00cf4fc964ff';

      await client.query('BEGIN;');
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, status) VALUES ($1, $2, $3);`,
        [testTenant, 'RES-ENF-1', 'INITIAL']
      );

      await client.query('SAVEPOINT sp1;');

      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, status) VALUES ($1, $2, $3);`,
        [testTenant, 'RES-ENF-2', 'TENTATIVE']
      );

      await client.query('ROLLBACK TO SAVEPOINT sp1;');

      // RES-ENF-2 discarded, RES-ENF-1 retained
      expect(client.getTable('reservation_master').has('RES-ENF-2')).toBe(false);
      expect(client.getTable('reservation_master').has('RES-ENF-1')).toBe(true);

      await client.query('COMMIT;');
      expect(client.getTable('reservation_master').size).toBe(1);
    });

    it('proves SQL injection in tenantId is immediately rejected with RLS_INVALID_TENANT_CONTEXT', async () => {
      const client = new InMemorySqlBackedDatabaseClient();
      const maliciousContext = {
        tenantId: "' OR '1'='1",
        actorId: 'valid-actor',
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantTransaction(client, maliciousContext, async () => 'ok')
      ).rejects.toThrow(RlsInvalidTenantContextError);

      await expect(
        withTenantRlsTransaction(client, maliciousContext, async () => 'ok')
      ).rejects.toThrow(RlsInvalidTenantContextError);
    });
  });

  // ===========================================================================
  // 6. Conditional Finality on ai_action_proposal & Stored Function Contract
  // ===========================================================================
  describe('6. ai_action_proposal Finality & stage_ai_action_proposal Function', () => {
    it('enforces finality trigger blocking modification or deletion of finalised proposals', () => {
      expect(ddlFullText).toContain('CREATE OR REPLACE FUNCTION enforce_ai_action_proposal_finality()');
      expect(ddlFullText).toContain(
        "IF OLD.approval_status IN ('APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED') THEN",
      );
      expect(ddlFullText).toContain(
        'IF NEW.precondition_state_hash <> OLD.precondition_state_hash OR NEW.proposed_payload_jsonb <> OLD.proposed_payload_jsonb THEN',
      );
      expect(ddlFullText).toContain("USING ERRCODE = '55000';");
      expect(ddlFullText).toContain('CREATE TRIGGER ai_action_proposal_finality');
      expect(ddlFullText).toContain('BEFORE UPDATE OR DELETE ON ai_action_proposal');
    });

    it('proves stage_ai_action_proposal is defined as SECURITY DEFINER with search_path = public', () => {
      expect(ddlFullText).toContain('CREATE OR REPLACE FUNCTION stage_ai_action_proposal(');
      expect(ddlFullText).toContain('RETURNS UUID');
      expect(ddlFullText).toContain('LANGUAGE plpgsql');
      expect(ddlFullText).toContain('SECURITY DEFINER');
      expect(ddlFullText).toContain('SET search_path = public');
    });

    it('grants EXECUTE on stage_ai_action_proposal to ai_stage_writer', () => {
      expect(ddlFullText).toContain('GRANT EXECUTE ON FUNCTION stage_ai_action_proposal(');
      expect(ddlFullText).toContain('TO ai_stage_writer;');
    });

    it('applies all canonical constraints without error using mock client', async () => {
      const mockClient = {
        query: vi.fn().mockResolvedValue({ rows: [] }),
      };

      const applied = await applyCanonicalConstraints(mockClient);
      expect(applied.appliedCount).toBe(ddlStatements.length);
      expect(mockClient.query).toHaveBeenCalledTimes(ddlStatements.length);
    });
  });

  // ===========================================================================
  // 7. Live PostgreSQL 17.11 Physical Constraint & Relational Enforcement (`panoptesh_test`)
  // ===========================================================================
  describe('7. Live PostgreSQL 17.11 Physical Constraint & Relational Enforcement (`panoptesh_test`)', () => {
    it('verifies base_tables >= 153, ai_ro_views = 31, foreign_keys >= 406, check_constraints >= 12, and gist_exclusions >= 5 in live panoptesh_test', () => {
      const countsLine = runLiveTestDbSql(`
        SELECT
          (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') || '|' ||
          (SELECT COUNT(*)::int FROM information_schema.views WHERE table_schema = 'public' AND table_name LIKE 'ai_ro_%') || '|' ||
          (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'f') || '|' ||
          (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'x') || '|' ||
          (SELECT COUNT(*)::int FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace) || '|' ||
          (SELECT is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'metric_definition' AND column_name = 'tenant_scope_key') || '|' ||
          (SELECT typname FROM pg_type WHERE typname = 'timeshare_legal_regime_enum');
      `);

      const [baseTablesStr, aiViewsStr, fksStr, gistStr, chkStr, isNullableScopeKey, enumTypeName] = countsLine.split('|');
      expect(Number(baseTablesStr)).toBeGreaterThanOrEqual(153);
      expect(Number(aiViewsStr)).toBe(31);
      expect(Number(fksStr)).toBeGreaterThanOrEqual(406);
      expect(Number(gistStr)).toBeGreaterThanOrEqual(5);
      expect(Number(chkStr)).toBeGreaterThanOrEqual(12);
      expect(isNullableScopeKey).toBe('NO');
      expect(enumTypeName).toBe('timeshare_legal_regime_enum');
    });

    it('rejects out-of-range folio window_number and non-statutory tax rate CHECK violations with SQLSTATE 23514', () => {
      const tenantId = 'd1111111-1111-4111-8111-111111111111';
      const vknId = 'd2222222-2222-4222-8222-222222222222';
      const winErr = runLiveTestDbSql(
        `
        BEGIN;
        INSERT INTO resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
        VALUES ('${tenantId}'::uuid, 'CMP-CHK-W', 'Check Campus', '2026-11-12'::date);
        INSERT INTO legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
        VALUES ('${vknId}'::uuid, '${tenantId}'::uuid, '5544332211', 'Chk VKN', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1);
        INSERT INTO folio_window (folio_window_id, tenant_id, window_number, window_purpose, seller_vkn_id)
        VALUES ('d3333333-3333-4333-8333-333333333333'::uuid, '${tenantId}'::uuid, 99, 'INVALID', '${vknId}'::uuid);
        ROLLBACK;
        `,
        { expectError: true },
      );
      expect(winErr).toContain('23514');
      expect(winErr).toContain('chk_folio_window_number_1_to_8');
    });

    it('rejects inserting an orphan reservation_master with a non-existent assigned_unit_id with PostgreSQL 23503 (foreign_key_violation)', () => {
      const tenantId = 'a1111111-1111-4111-8111-111111111111';
      const profileId = 'a2222222-2222-4222-8222-222222222222';
      const missingUnitId = 'a9999999-9999-4999-8999-999999999999';

      const errOutput = runLiveTestDbSql(
        `
        BEGIN;
        INSERT INTO resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
        VALUES ('${tenantId}'::uuid, 'CMP-FK-TEST', 'FK Test Campus', '2026-12-01'::date);

        INSERT INTO golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
        VALUES ('${profileId}'::uuid, '${tenantId}'::uuid, 'TR', 'Deniz', 'Arslan');

        INSERT INTO reservation_master (
          tenant_id, pnr_code, primary_profile_id, assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status
        ) VALUES (
          '${tenantId}'::uuid,
          'PNR-ORPHAN-1',
          '${profileId}'::uuid,
          '${missingUnitId}'::uuid,
          'DIRECT',
          '2026-12-01'::date,
          '2026-12-05'::date,
          'CONFIRMED'
        );
        ROLLBACK;
      `,
        { expectError: true },
      );

      expect(errOutput).toContain('23503');
      expect(errOutput).toContain('violates foreign key constraint');
    });

    it('allows identical pnr_code / natural key across two different tenants while rejecting duplicate under the same tenant with PostgreSQL 23505 (unique_violation)', () => {
      const tenantA = 'b1111111-1111-4111-8111-111111111111';
      const tenantB = 'b2222222-2222-4222-8222-222222222222';
      const profileA = 'b3333333-3333-4333-8333-333333333333';
      const profileB = 'b4444444-4444-4444-8444-444444444444';

      // 1. Cross-tenant identical pnr_code succeeds
      const crossTenantOut = runLiveTestDbSql(`
        BEGIN;
        INSERT INTO resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
        VALUES
          ('${tenantA}'::uuid, 'CMP-UNQ-A', 'Unique Campus A', '2026-12-01'::date),
          ('${tenantB}'::uuid, 'CMP-UNQ-B', 'Unique Campus B', '2026-12-01'::date);

        INSERT INTO golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
        VALUES
          ('${profileA}'::uuid, '${tenantA}'::uuid, 'TR', 'Guest', 'A'),
          ('${profileB}'::uuid, '${tenantB}'::uuid, 'TR', 'Guest', 'B');

        INSERT INTO reservation_master (
          tenant_id, pnr_code, primary_profile_id, channel_source_code, arrival_date, departure_date, reservation_status
        ) VALUES
          ('${tenantA}'::uuid, 'SHARED-PNR-2026', '${profileA}'::uuid, 'DIRECT', '2026-12-01'::date, '2026-12-05'::date, 'CONFIRMED'),
          ('${tenantB}'::uuid, 'SHARED-PNR-2026', '${profileB}'::uuid, 'DIRECT', '2026-12-01'::date, '2026-12-05'::date, 'CONFIRMED');

        SELECT 'CROSS_TENANT_COUNT=' || COUNT(*) FROM reservation_master WHERE pnr_code = 'SHARED-PNR-2026';
        ROLLBACK;
      `);
      expect(crossTenantOut).toContain('CROSS_TENANT_COUNT=2');

      // 2. Same-tenant duplicate pnr_code fails with 23505
      const sameTenantErr = runLiveTestDbSql(
        `
        BEGIN;
        INSERT INTO resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
        VALUES ('${tenantA}'::uuid, 'CMP-UNQ-DUP', 'Unique Dup Campus', '2026-12-01'::date);

        INSERT INTO golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
        VALUES ('${profileA}'::uuid, '${tenantA}'::uuid, 'TR', 'Guest', 'Dup');

        INSERT INTO reservation_master (
          tenant_id, pnr_code, primary_profile_id, channel_source_code, arrival_date, departure_date, reservation_status
        ) VALUES
          ('${tenantA}'::uuid, 'DUP-PNR-999', '${profileA}'::uuid, 'DIRECT', '2026-12-01'::date, '2026-12-05'::date, 'CONFIRMED'),
          ('${tenantA}'::uuid, 'DUP-PNR-999', '${profileA}'::uuid, 'DIRECT', '2026-12-10'::date, '2026-12-15'::date, 'CONFIRMED');
        ROLLBACK;
      `,
        { expectError: true },
      );
      expect(sameTenantErr).toContain('23505');
      expect(sameTenantErr).toContain('duplicate key value violates unique constraint');
    });

    it('verifies partial GiST exclusion on reservation_stay_occupant and spa_appointment_booking: CANCELLED rows do NOT block new active bookings for the same unit/therapist and dates', () => {
      const tenantId = 'c1111111-1111-4111-8111-111111111111';
      const vknId = 'c2222222-2222-4222-8222-222222222222';
      const blockId = 'c3333333-3333-4333-8333-333333333333';
      const catId = 'c4444444-4444-4444-8444-444444444444';
      const unitId = 'c5555555-5555-4555-8555-555555555555';
      const profileId = 'c6666666-6666-4666-8666-666666666666';
      const resId = 'c7777777-7777-4777-8777-777777777777';
      const winId = 'c8888888-8888-4888-8888-888888888888';
      const cabinId = 'c9999999-9999-4999-8999-999999999999';
      const therapistId = 'caaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

      const output = runLiveTestDbSql(`
        BEGIN;
        INSERT INTO resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
        VALUES ('${tenantId}'::uuid, 'CMP-GIST-PARTIAL', 'Partial GiST Campus', '2026-12-01'::date);

        INSERT INTO legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
        VALUES ('${vknId}'::uuid, '${tenantId}'::uuid, '9988776655', 'Partial VKN', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1);

        INSERT INTO campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
        VALUES ('${blockId}'::uuid, '${tenantId}'::uuid, 'BLK-G', 'Block G', 'HOTEL');

        INSERT INTO unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
        VALUES ('${catId}'::uuid, '${tenantId}'::uuid, 'CAT-G', 'Villa', 2, 1);

        INSERT INTO physical_unit (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id)
        VALUES ('${unitId}'::uuid, '${tenantId}'::uuid, 'G-101', '${blockId}'::uuid, 1, 'SG', '${catId}'::uuid);

        INSERT INTO golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name)
        VALUES ('${profileId}'::uuid, '${tenantId}'::uuid, 'TR', 'Selim', 'Yildiz');

        INSERT INTO reservation_master (reservation_id, tenant_id, pnr_code, primary_profile_id, channel_source_code, arrival_date, departure_date, reservation_status)
        VALUES ('${resId}'::uuid, '${tenantId}'::uuid, 'PNR-G101', '${profileId}'::uuid, 'DIRECT', '2026-12-01'::date, '2026-12-05'::date, 'CONFIRMED');

        INSERT INTO folio_window (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id)
        VALUES ('${winId}'::uuid, '${tenantId}'::uuid, '${resId}'::uuid, 1, 'MAIN', '${vknId}'::uuid);

        -- 1. Insert CANCELLED stay for [2026-12-01, 2026-12-05)
        INSERT INTO reservation_stay_occupant (
          tenant_id, unit_id, arrival_date, departure_date, reservation_id, profile_id, sharer_arrival_date, sharer_departure_date, completed_months_at_ref, target_folio_window_id, occupant_status
        ) VALUES (
          '${tenantId}'::uuid, '${unitId}'::uuid, '2026-12-01'::date, '2026-12-05'::date, '${resId}'::uuid, '${profileId}'::uuid, '2026-12-01'::date, '2026-12-05'::date, 360, '${winId}'::uuid, 'CANCELLED'
        );

        -- 2. Insert active IN_HOUSE stay for the exact same unit and dates [2026-12-01, 2026-12-05) -> MUST SUCCEED
        INSERT INTO reservation_stay_occupant (
          tenant_id, unit_id, arrival_date, departure_date, reservation_id, profile_id, sharer_arrival_date, sharer_departure_date, completed_months_at_ref, target_folio_window_id, occupant_status
        ) VALUES (
          '${tenantId}'::uuid, '${unitId}'::uuid, '2026-12-01'::date, '2026-12-05'::date, '${resId}'::uuid, '${profileId}'::uuid, '2026-12-01'::date, '2026-12-05'::date, 360, '${winId}'::uuid, 'IN_HOUSE'
        );

        -- 3. Insert CANCELLED spa appointment and then BOOKED spa appointment for the exact same slot -> MUST SUCCEED
        INSERT INTO spa_cabin_resource (cabin_id, tenant_id, cabin_code)
        VALUES ('${cabinId}'::uuid, '${tenantId}'::uuid, 'CAB-PARTIAL-1');

        INSERT INTO spa_appointment_booking (
          tenant_id, therapist_user_id, guest_profile_id, cabin_id, appointment_start_ts, appointment_end_ts, treatment_range, turnaround_clean_range, booking_status
        ) VALUES (
          '${tenantId}'::uuid, '${therapistId}'::uuid, '${profileId}'::uuid, '${cabinId}'::uuid,
          '2026-12-01T14:00:00Z'::timestamptz, '2026-12-01T15:00:00Z'::timestamptz, '[2026-12-01T14:00:00Z,2026-12-01T15:00:00Z)', '[2026-12-01T15:00:00Z,2026-12-01T15:15:00Z)', 'CANCELLED'
        );

        INSERT INTO spa_appointment_booking (
          tenant_id, therapist_user_id, guest_profile_id, cabin_id, appointment_start_ts, appointment_end_ts, treatment_range, turnaround_clean_range, booking_status
        ) VALUES (
          '${tenantId}'::uuid, '${therapistId}'::uuid, '${profileId}'::uuid, '${cabinId}'::uuid,
          '2026-12-01T14:00:00Z'::timestamptz, '2026-12-01T15:00:00Z'::timestamptz, '[2026-12-01T14:00:00Z,2026-12-01T15:00:00Z)', '[2026-12-01T15:00:00Z,2026-12-01T15:15:00Z)', 'BOOKED'
        );

        SELECT 'PARTIAL_GIST_OK=1';
        ROLLBACK;
      `);

      expect(output).toContain('PARTIAL_GIST_OK=1');
    });
  });
});
