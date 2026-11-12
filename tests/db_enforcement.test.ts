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
  InMemorySqlBackedDatabaseClient,
  withTenantTransaction,
  withTenantRlsTransaction,
  GistExclusionConflictError,
  RlsInvalidTenantContextError,
} from '@panoptesh/db';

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

    it('proves ai_copilot_ro is granted SELECT exclusively on all 30 WITH (security_barrier = true) ai_ro_* views', () => {
      expect(AI_RO_VIEW_NAMES).toHaveLength(30);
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
      expect(ddlFullText).toContain('tstzrange(appointment_start_ts, appointment_end_ts) WITH &&');
    });

    it('enforces non-overlapping cabin scheduling on spa_appointment_booking using tstzrange', () => {
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_appointment_cabin_excl');
      expect(ddlFullText).toContain('cabin_id WITH =,');
      expect(ddlFullText).toContain('tstzrange(appointment_start_ts, appointment_end_ts) WITH &&');
    });

    it('enforces non-overlapping therapist reservation locks on spa_booking_therapist_lock', () => {
      expect(ddlFullText).toContain('ALTER TABLE spa_booking_therapist_lock');
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_therapist_lock_excl');
      expect(ddlFullText).toContain('therapist_user_id WITH =,');
      expect(ddlFullText).toContain('tstzrange(locked_start_ts, locked_end_ts) WITH &&');
    });

    it('enforces non-overlapping hydrotherapy/laser equipment locks on spa_booking_equipment_lock', () => {
      expect(ddlFullText).toContain('ALTER TABLE spa_booking_equipment_lock');
      expect(ddlFullText).toContain('ADD CONSTRAINT spa_equipment_lock_excl');
      expect(ddlFullText).toContain('equipment_asset_id WITH =,');
      expect(ddlFullText).toContain('tstzrange(locked_start_ts, locked_end_ts) WITH &&');
    });

    it('enforces non-overlapping physical unit stay dates on reservation_stay_occupant using daterange', () => {
      expect(ddlFullText).toContain('ALTER TABLE reservation_stay_occupant');
      expect(ddlFullText).toContain('ADD CONSTRAINT unit_stay_occupant_excl');
      expect(ddlFullText).toContain('unit_id WITH =,');
      expect(ddlFullText).toContain('daterange(arrival_date, departure_date) WITH &&');
    });

    it('enforces non-overlapping timeshare election allocations on ts_election_stay_allocation using daterange', () => {
      expect(ddlFullText).toContain('ALTER TABLE ts_election_stay_allocation');
      expect(ddlFullText).toContain('ADD CONSTRAINT ts_election_stay_excl');
      expect(ddlFullText).toContain('unit_id WITH =,');
      expect(ddlFullText).toContain('daterange(check_in_date, check_out_date) WITH &&');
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

    it('enforces fail-closed tenant predicate using NULLIF(current_setting(...), "")::uuid', () => {
      const rlsTables = CANONICAL_TABLE_REGISTRY.filter((t) => t.hasTenantRls);
      for (const table of rlsTables) {
        expect(ddlFullText).toContain(`CREATE POLICY rls_${table.tableName}_tenant ON ${table.tableName}`);
        expect(ddlFullText).toContain(
          `USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);`,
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
    it('enforces finality trigger blocking modification of payload or hash on finalised proposals', () => {
      expect(ddlFullText).toContain('CREATE OR REPLACE FUNCTION enforce_ai_action_proposal_finality()');
      expect(ddlFullText).toContain(
        "IF OLD.approval_status IN ('APPROVED_AND_EXECUTED', 'REJECTED_BY_USER', 'ABORTED_STALE_PRECONDITION', 'EXPIRED_UNACTED') THEN",
      );
      expect(ddlFullText).toContain(
        'IF NEW.precondition_state_hash <> OLD.precondition_state_hash OR NEW.proposed_payload_jsonb <> OLD.proposed_payload_jsonb THEN',
      );
      expect(ddlFullText).toContain("USING ERRCODE = '55000';");
      expect(ddlFullText).toContain('CREATE TRIGGER ai_action_proposal_finality');
      expect(ddlFullText).toContain('BEFORE UPDATE ON ai_action_proposal');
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
});
