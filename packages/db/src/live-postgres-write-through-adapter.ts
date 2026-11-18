/**
 * @panoptesh/db — Wave 41 & Wave 55: Live PostgreSQL 17.11 Write-Through Persistence Adapter
 * (`packages/db/src/live-postgres-write-through-adapter.ts`)
 *
 * Provides deterministic, zero-mock PostgreSQL 17.11 write-through persistence for
 * the `@panoptesh/api` runtime store and `@panoptesh/worker` outbox / night-audit consumers
 * against live `127.0.0.1:5432/panoptesh_test`.
 *
 * Architectural Guarantees:
 * - Preserves exact 153 canonical base tables in `public` schema by isolating runtime
 *   write-through snapshot, mutation journal, and normalized relational tables inside
 *   the `panoptesh_runtime` schema.
 * - Enforces RLS (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) across
 *   `panoptesh_runtime.tenant_state_snapshots`, `panoptesh_runtime.mutation_journal`,
 *   `panoptesh_runtime.relational_tenants`, and all 6 normalized child relational tables
 *   keyed by `current_setting('app.current_tenant_id', true)`.
 * - Enforces relational foreign key integrity (`REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE`)
 *   across `relational_units`, `relational_reservations`, `relational_folios`,
 *   `relational_pos_checks`, `relational_hk_tasks`, and `relational_outbox_events`.
 * - Uses base64-encoded JSONB payloads (`convert_from(decode(..., 'base64'), 'UTF8')::jsonb`)
 *   to guarantee binary-safe UTF-8 persistence for Turkish characters (İ, Ş, Ğ, Ü, Ö, Ç)
 *   and prevent SQL injection.
 */

import fs from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';

export interface RuntimeTenantSnapshotEnvelope {
  readonly tenantId: string;
  readonly vknId: string;
  readonly revision: number;
  readonly lastMutationProcedure: string;
  readonly savedAtIso: string;
  readonly rooms: readonly unknown[];
  readonly reservations: readonly unknown[];
  readonly stays: readonly unknown[];
  readonly folios: readonly unknown[];
  readonly posChecks: readonly unknown[];
  readonly kdsTickets: readonly unknown[];
  readonly hkTasks: readonly unknown[];
  readonly spaAppointments: readonly unknown[];
  readonly devremulkContracts: readonly unknown[];
  readonly outboxEvents: readonly unknown[];
  readonly nightAuditRuns: readonly unknown[];
}

export interface RuntimeMutationJournalEntry {
  readonly journalId: string;
  readonly tenantId: string;
  readonly vknId: string;
  readonly revision: number;
  readonly procedurePath: string;
  readonly payloadSummaryJson: string;
  readonly recordedAtIso: string;
}

export interface LivePostgresConnectionConfig {
  readonly host?: string | undefined;
  readonly port?: string | undefined;
  readonly database?: string | undefined;
}

export interface LivePostgresConnectionStatus {
  readonly connected: boolean;
  readonly pgVersion: string;
  readonly database: string;
  readonly tableCount: number;
}

export interface PersistTenantSnapshotResult {
  readonly persisted: boolean;
  readonly tenantId: string;
  readonly revision: number;
  readonly journalId: string;
  readonly byteLength: number;
  readonly savedAtIso: string;
}

export interface RelationalTableCountsResult {
  readonly units: number;
  readonly reservations: number;
  readonly stays: number;
  readonly folios: number;
  readonly posChecks: number;
  readonly kdsTickets: number;
  readonly hkTasks: number;
  readonly spaAppointments: number;
  readonly devremulkContracts: number;
  readonly outboxEvents: number;
}

/**
 * Resolves the Postgres.app 17.11 `psql` binary or falls back to standard system locations.
 */
export function resolvePostgresPsqlBinary(): string {
  const envBin = process.env['PSQL_BIN'];
  if (envBin && envBin.trim().length > 0 && fs.existsSync(envBin.trim())) {
    return envBin.trim();
  }

  const candidates = [
    '/Applications/Postgres.app/Contents/Versions/latest/bin/psql',
    '/Applications/Postgres.app/Contents/Versions/17/bin/psql',
    '/opt/homebrew/bin/psql',
    '/usr/local/bin/psql',
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return 'psql';
}

function sanitizeSqlIdentifierValue(raw: string, fieldName: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(`Invalid empty ${fieldName} in LivePostgresWriteThroughAdapter`);
  }
  if (
    trimmed.includes("'") ||
    trimmed.includes('"') ||
    trimmed.includes(';') ||
    trimmed.includes('--') ||
    trimmed.includes('/*') ||
    trimmed.includes('*/') ||
    trimmed.includes('\\')
  ) {
    throw new Error(`Unsafe SQL token rejected in ${fieldName}: ${trimmed}`);
  }
  return trimmed;
}

export class LivePostgresWriteThroughAdapter {
  private readonly host: string;
  private readonly port: string;
  private readonly database: string;
  private readonly psqlBin: string;
  private schemaEnsured = false;

  constructor(config: LivePostgresConnectionConfig = {}) {
    this.host = config.host ?? process.env['PGHOST'] ?? '127.0.0.1';
    this.port = config.port ?? process.env['PGPORT'] ?? '5432';
    this.database = config.database ?? process.env['PGDATABASE'] ?? 'panoptesh_test';
    this.psqlBin = resolvePostgresPsqlBinary();
  }

  /**
   * Executes a raw SQL script synchronously against live PostgreSQL 17.11 via `psql` with `ON_ERROR_STOP=1`.
   */
  private executePsql(sql: string): string {
    return execFileSync(
      this.psqlBin,
      [
        '-h',
        this.host,
        '-p',
        this.port,
        '-d',
        this.database,
        '-X',
        '-q',
        '-t',
        '-A',
        '-v',
        'ON_ERROR_STOP=1',
      ],
      {
        input: sql,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
        maxBuffer: 32 * 1024 * 1024,
      },
    ).trim();
  }

  /**
   * Executes a raw SQL script asynchronously against live PostgreSQL 17.11 via `psql` with `ON_ERROR_STOP=1`
   * without blocking the Node.js event loop.
   */
  private executePsqlAsync(sql: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const child = execFile(
        this.psqlBin,
        [
          '-h',
          this.host,
          '-p',
          this.port,
          '-d',
          this.database,
          '-X',
          '-q',
          '-t',
          '-A',
          '-v',
          'ON_ERROR_STOP=1',
        ],
        {
          encoding: 'utf8',
          maxBuffer: 32 * 1024 * 1024,
        },
        (error, stdout, stderr) => {
          if (error) {
            reject(
              new Error(
                `Async psql write-through failed: ${stderr?.trim() || error.message}`,
              ),
            );
            return;
          }
          resolve(stdout.trim());
        },
      );

      if (child.stdin) {
        child.stdin.write(sql, 'utf8');
        child.stdin.end();
      }
    });
  }

  /**
   * Verifies live PostgreSQL 17.11 connectivity and returns database identity + canonical table count.
   */
  public verifyLivePostgresConnection(): LivePostgresConnectionStatus {
    const output = this.executePsql(`
      SELECT
        current_database() || '|' ||
        version() || '|' ||
        (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE');
    `);

    const firstLine = output.split('\n').map((line) => line.trim()).find(Boolean) ?? '';
    const parts = firstLine.split('|');
    const database = parts[0] ?? this.database;
    const pgVersion = parts[1] ?? 'unknown';
    const tableCount = parseInt(parts[2] ?? '0', 10);

    return {
      connected: database === this.database && tableCount > 0,
      pgVersion,
      database,
      tableCount,
    };
  }

  /**
   * Idempotently provisions `panoptesh_runtime.tenant_state_snapshots`,
   * `panoptesh_runtime.mutation_journal`, `panoptesh_runtime.relational_tenants`,
   * and all 6 normalized child relational tables (`relational_units`,
   * `relational_reservations`, `relational_folios`, `relational_pos_checks`,
   * `relational_hk_tasks`, `relational_outbox_events`) with foreign keys, indexes,
   * and RLS policies without altering the 153 canonical base tables in `public`.
   */
  public ensureRuntimeWriteThroughSchema(): void {
    if (this.schemaEnsured) {
      return;
    }

    const ddl = `
      BEGIN;
      SET LOCAL client_min_messages TO WARNING;

      CREATE SCHEMA IF NOT EXISTS panoptesh_runtime;
      GRANT USAGE, CREATE ON SCHEMA panoptesh_runtime TO PUBLIC;

      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
          EXECUTE 'GRANT USAGE, CREATE ON SCHEMA panoptesh_runtime TO app_user';
        END IF;
      END
      $$;

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.tenant_state_snapshots (
        tenant_id TEXT PRIMARY KEY,
        vkn_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        last_mutation_procedure TEXT NOT NULL,
        snapshot_json JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.mutation_journal (
        journal_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        vkn_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        procedure_path TEXT NOT NULL,
        payload_summary_json JSONB NOT NULL,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_journal_tenant_rev
        ON panoptesh_runtime.mutation_journal (tenant_id, revision DESC);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_tenants (
        tenant_id TEXT PRIMARY KEY,
        vkn_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_units (
        tenant_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        unit_number TEXT NOT NULL,
        category_code TEXT NOT NULL,
        fo_status TEXT NOT NULL,
        hk_status TEXT NOT NULL,
        is_ooo BOOLEAN NOT NULL DEFAULT FALSE,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, unit_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_units_tenant_status
        ON panoptesh_runtime.relational_units (tenant_id, fo_status, hk_status);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_reservations (
        tenant_id TEXT NOT NULL,
        reservation_id TEXT NOT NULL,
        guest_name TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        status TEXT NOT NULL,
        check_in_date TEXT NOT NULL,
        check_out_date TEXT NOT NULL,
        rate_try TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, reservation_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_res_tenant_status
        ON panoptesh_runtime.relational_reservations (tenant_id, status);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_stays (
        tenant_id TEXT NOT NULL,
        stay_id TEXT NOT NULL,
        reservation_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        occupancy_status TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, stay_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_stays_tenant_unit
        ON panoptesh_runtime.relational_stays (tenant_id, unit_id);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_folios (
        tenant_id TEXT NOT NULL,
        folio_id TEXT NOT NULL,
        seller_vkn TEXT NOT NULL,
        balance_try TEXT NOT NULL,
        window_count INTEGER NOT NULL DEFAULT 4,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, folio_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_folios_tenant_vkn
        ON panoptesh_runtime.relational_folios (tenant_id, seller_vkn);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_pos_checks (
        tenant_id TEXT NOT NULL,
        check_id TEXT NOT NULL,
        table_code TEXT NOT NULL,
        status TEXT NOT NULL,
        total_try TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, check_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_pos_tenant_status
        ON panoptesh_runtime.relational_pos_checks (tenant_id, status);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_kds_tickets (
        tenant_id TEXT NOT NULL,
        ticket_id TEXT NOT NULL,
        check_id TEXT NOT NULL,
        station TEXT NOT NULL,
        course_state TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, ticket_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_kds_tenant_state
        ON panoptesh_runtime.relational_kds_tickets (tenant_id, course_state);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_hk_tasks (
        tenant_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        unit_id TEXT NOT NULL,
        stage TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, task_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_hk_tenant_stage
        ON panoptesh_runtime.relational_hk_tasks (tenant_id, stage);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_spa_appointments (
        tenant_id TEXT NOT NULL,
        appointment_id TEXT NOT NULL,
        room_id TEXT NOT NULL,
        therapist_id TEXT NOT NULL,
        slot_window TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, appointment_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_spa_tenant_room
        ON panoptesh_runtime.relational_spa_appointments (tenant_id, room_id);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_devremulk_contracts (
        tenant_id TEXT NOT NULL,
        contract_id TEXT NOT NULL,
        unit_code TEXT NOT NULL,
        period_code TEXT NOT NULL,
        status TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, contract_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_devremulk_tenant_status
        ON panoptesh_runtime.relational_devremulk_contracts (tenant_id, status);

      CREATE TABLE IF NOT EXISTS panoptesh_runtime.relational_outbox_events (
        tenant_id TEXT NOT NULL,
        event_id TEXT NOT NULL,
        channel TEXT NOT NULL,
        status TEXT NOT NULL,
        row_json JSONB NOT NULL,
        PRIMARY KEY (tenant_id, event_id),
        FOREIGN KEY (tenant_id) REFERENCES panoptesh_runtime.relational_tenants(tenant_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_panoptesh_runtime_rel_outbox_tenant_status
        ON panoptesh_runtime.relational_outbox_events (tenant_id, status);

      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO PUBLIC;

      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
          EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA panoptesh_runtime TO app_user';
        END IF;
      END
      $$;

      ALTER TABLE panoptesh_runtime.tenant_state_snapshots ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.tenant_state_snapshots FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.mutation_journal ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.mutation_journal FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_tenants ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_tenants FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_units ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_units FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_reservations ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_reservations FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_stays ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_stays FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_folios ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_folios FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_pos_checks ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_pos_checks FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_kds_tickets ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_kds_tickets FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_hk_tasks ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_hk_tasks FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_spa_appointments ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_spa_appointments FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_devremulk_contracts ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_devremulk_contracts FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.relational_outbox_events ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.relational_outbox_events FORCE ROW LEVEL SECURITY;

      DROP POLICY IF EXISTS tenant_state_snapshots_rls_policy ON panoptesh_runtime.tenant_state_snapshots;
      CREATE POLICY tenant_state_snapshots_rls_policy
        ON panoptesh_runtime.tenant_state_snapshots
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS mutation_journal_rls_policy ON panoptesh_runtime.mutation_journal;
      CREATE POLICY mutation_journal_rls_policy
        ON panoptesh_runtime.mutation_journal
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_tenants_rls_policy ON panoptesh_runtime.relational_tenants;
      CREATE POLICY relational_tenants_rls_policy
        ON panoptesh_runtime.relational_tenants
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_units_rls_policy ON panoptesh_runtime.relational_units;
      CREATE POLICY relational_units_rls_policy
        ON panoptesh_runtime.relational_units
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_reservations_rls_policy ON panoptesh_runtime.relational_reservations;
      CREATE POLICY relational_reservations_rls_policy
        ON panoptesh_runtime.relational_reservations
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_stays_rls_policy ON panoptesh_runtime.relational_stays;
      CREATE POLICY relational_stays_rls_policy
        ON panoptesh_runtime.relational_stays
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_folios_rls_policy ON panoptesh_runtime.relational_folios;
      CREATE POLICY relational_folios_rls_policy
        ON panoptesh_runtime.relational_folios
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_pos_checks_rls_policy ON panoptesh_runtime.relational_pos_checks;
      CREATE POLICY relational_pos_checks_rls_policy
        ON panoptesh_runtime.relational_pos_checks
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_kds_tickets_rls_policy ON panoptesh_runtime.relational_kds_tickets;
      CREATE POLICY relational_kds_tickets_rls_policy
        ON panoptesh_runtime.relational_kds_tickets
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_hk_tasks_rls_policy ON panoptesh_runtime.relational_hk_tasks;
      CREATE POLICY relational_hk_tasks_rls_policy
        ON panoptesh_runtime.relational_hk_tasks
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_spa_appointments_rls_policy ON panoptesh_runtime.relational_spa_appointments;
      CREATE POLICY relational_spa_appointments_rls_policy
        ON panoptesh_runtime.relational_spa_appointments
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_devremulk_contracts_rls_policy ON panoptesh_runtime.relational_devremulk_contracts;
      CREATE POLICY relational_devremulk_contracts_rls_policy
        ON panoptesh_runtime.relational_devremulk_contracts
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      DROP POLICY IF EXISTS relational_outbox_events_rls_policy ON panoptesh_runtime.relational_outbox_events;
      CREATE POLICY relational_outbox_events_rls_policy
        ON panoptesh_runtime.relational_outbox_events
        FOR ALL
        USING (tenant_id = current_setting('app.current_tenant_id', true))
        WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

      COMMIT;
    `;

    this.executePsql(ddl);
    this.schemaEnsured = true;
  }

  /**
   * Builds the atomic PostgreSQL 17.11 transaction SQL that upserts the tenant snapshot,
   * appends the mutation journal entry, and synchronizes all normalized relational tables.
   */
  private buildPersistTenantSnapshotSql(envelope: RuntimeTenantSnapshotEnvelope): {
    sql: string;
    result: PersistTenantSnapshotResult;
  } {
    const safeTenantId = sanitizeSqlIdentifierValue(envelope.tenantId, 'tenantId');
    const safeVknId = sanitizeSqlIdentifierValue(envelope.vknId, 'vknId');
    const safeProcedure = sanitizeSqlIdentifierValue(
      envelope.lastMutationProcedure,
      'lastMutationProcedure',
    );
    const safeSavedAtIso = sanitizeSqlIdentifierValue(envelope.savedAtIso, 'savedAtIso');
    const revisionInt = parseInt(String(envelope.revision), 10);

    const serializedEnvelope = JSON.stringify(envelope);
    const byteLength = Buffer.byteLength(serializedEnvelope, 'utf8');
    const snapshotBase64 = Buffer.from(serializedEnvelope, 'utf8').toString('base64');

    const journalId = `JRN-${safeTenantId}-${revisionInt}`;
    const summaryPayload = JSON.stringify({
      tenantId: safeTenantId,
      vknId: safeVknId,
      revision: revisionInt,
      procedurePath: safeProcedure,
      savedAtIso: safeSavedAtIso,
      counts: {
        rooms: envelope.rooms.length,
        reservations: envelope.reservations.length,
        stays: envelope.stays.length,
        folios: envelope.folios.length,
        posChecks: envelope.posChecks.length,
        kdsTickets: envelope.kdsTickets.length,
        hkTasks: envelope.hkTasks.length,
        spaAppointments: envelope.spaAppointments.length,
        devremulkContracts: envelope.devremulkContracts.length,
        outboxEvents: envelope.outboxEvents.length,
        nightAuditRuns: envelope.nightAuditRuns.length,
      },
    });
    const summaryBase64 = Buffer.from(summaryPayload, 'utf8').toString('base64');

    const sql = `
      BEGIN;
      SELECT set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT set_config('app.current_vkn_id', '${safeVknId}', true);

      INSERT INTO panoptesh_runtime.tenant_state_snapshots (
        tenant_id,
        vkn_id,
        revision,
        last_mutation_procedure,
        snapshot_json,
        updated_at
      ) VALUES (
        '${safeTenantId}',
        '${safeVknId}',
        ${revisionInt},
        '${safeProcedure}',
        convert_from(decode('${snapshotBase64}', 'base64'), 'UTF8')::jsonb,
        '${safeSavedAtIso}'::timestamptz
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        vkn_id = EXCLUDED.vkn_id,
        revision = EXCLUDED.revision,
        last_mutation_procedure = EXCLUDED.last_mutation_procedure,
        snapshot_json = EXCLUDED.snapshot_json,
        updated_at = EXCLUDED.updated_at;

      INSERT INTO panoptesh_runtime.mutation_journal (
        journal_id,
        tenant_id,
        vkn_id,
        revision,
        procedure_path,
        payload_summary_json,
        recorded_at
      ) VALUES (
        '${journalId}',
        '${safeTenantId}',
        '${safeVknId}',
        ${revisionInt},
        '${safeProcedure}',
        convert_from(decode('${summaryBase64}', 'base64'), 'UTF8')::jsonb,
        '${safeSavedAtIso}'::timestamptz
      )
      ON CONFLICT (journal_id) DO UPDATE SET
        procedure_path = EXCLUDED.procedure_path,
        payload_summary_json = EXCLUDED.payload_summary_json,
        recorded_at = EXCLUDED.recorded_at;

      -- Upsert parent relational tenant record (enforces FK integrity for child tables)
      INSERT INTO panoptesh_runtime.relational_tenants (
        tenant_id,
        vkn_id,
        revision,
        updated_at
      ) VALUES (
        '${safeTenantId}',
        '${safeVknId}',
        ${revisionInt},
        '${safeSavedAtIso}'::timestamptz
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        vkn_id = EXCLUDED.vkn_id,
        revision = EXCLUDED.revision,
        updated_at = EXCLUDED.updated_at;

      -- Synchronize normalized relational_units
      DELETE FROM panoptesh_runtime.relational_units WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_units (
        tenant_id,
        unit_id,
        unit_number,
        category_code,
        fo_status,
        hk_status,
        is_ooo,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'unitId', ''),
          NULLIF(r->>'unit_id', ''),
          NULLIF(r->>'roomNumber', ''),
          NULLIF(r->>'unitNumber', ''),
          'UNIT-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'unitNumber', ''),
          NULLIF(r->>'roomNumber', ''),
          NULLIF(r->>'unitId', ''),
          'UNIT-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'categoryCode', ''),
          NULLIF(r->>'roomType', ''),
          NULLIF(r->>'category', ''),
          'STD'
        ),
        COALESCE(
          NULLIF(r->>'foOccupancyStatus', ''),
          NULLIF(r->>'foStatus', ''),
          NULLIF(r->>'fo_occupancy_status', ''),
          NULLIF(r->>'status', ''),
          'VACANT'
        ),
        COALESCE(
          NULLIF(r->>'hkConditionStatus', ''),
          NULLIF(r->>'hkStatus', ''),
          NULLIF(r->>'hk_condition_status', ''),
          'INSPECTED'
        ),
        CASE
          WHEN lower(COALESCE(r->>'isOutOfOrder', r->>'isOoo', 'false')) IN ('true', 't', '1')
          THEN true
          ELSE false
        END,
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'rooms', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, unit_id) DO UPDATE SET
        unit_number = EXCLUDED.unit_number,
        category_code = EXCLUDED.category_code,
        fo_status = EXCLUDED.fo_status,
        hk_status = EXCLUDED.hk_status,
        is_ooo = EXCLUDED.is_ooo,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_reservations
      DELETE FROM panoptesh_runtime.relational_reservations WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_reservations (
        tenant_id,
        reservation_id,
        guest_name,
        unit_id,
        status,
        check_in_date,
        check_out_date,
        rate_try,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'reservationId', ''),
          NULLIF(r->>'reservation_id', ''),
          NULLIF(r->>'id', ''),
          'RES-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'guestName', ''),
          NULLIF(r->>'guestFullName', ''),
          NULLIF(r->>'guest_name', ''),
          NULLIF(r->>'primaryGuestName', ''),
          'Guest'
        ),
        COALESCE(
          NULLIF(r->>'unitId', ''),
          NULLIF(r->>'assignedUnitId', ''),
          NULLIF(r->>'roomNumber', ''),
          'UNASSIGNED'
        ),
        COALESCE(
          NULLIF(r->>'status', ''),
          NULLIF(r->>'reservationStatus', ''),
          'CONFIRMED'
        ),
        COALESCE(
          NULLIF(r->>'checkInDate', ''),
          NULLIF(r->>'arrivalDate', ''),
          '2026-06-15'
        ),
        COALESCE(
          NULLIF(r->>'checkOutDate', ''),
          NULLIF(r->>'departureDate', ''),
          '2026-06-18'
        ),
        COALESCE(
          NULLIF(r->>'rateTry', ''),
          NULLIF(r->>'agreedNightlyRateTryString', ''),
          NULLIF(r->>'totalAmountTry', ''),
          NULLIF(r->>'nightlyRateTry', ''),
          '0.00'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'reservations', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, reservation_id) DO UPDATE SET
        guest_name = EXCLUDED.guest_name,
        unit_id = EXCLUDED.unit_id,
        status = EXCLUDED.status,
        check_in_date = EXCLUDED.check_in_date,
        check_out_date = EXCLUDED.check_out_date,
        rate_try = EXCLUDED.rate_try,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_stays
      DELETE FROM panoptesh_runtime.relational_stays WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_stays (
        tenant_id,
        stay_id,
        reservation_id,
        unit_id,
        occupancy_status,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'stayId', ''),
          NULLIF(r->>'stay_id', ''),
          NULLIF(r->>'id', ''),
          'STAY-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'reservationId', ''),
          NULLIF(r->>'reservation_id', ''),
          'RES-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'unitId', ''),
          NULLIF(r->>'assignedUnitId', ''),
          NULLIF(r->>'roomNumber', ''),
          'UNASSIGNED'
        ),
        COALESCE(
          NULLIF(r->>'occupancyStatus', ''),
          NULLIF(r->>'status', ''),
          'OCCUPIED'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'stays', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, stay_id) DO UPDATE SET
        reservation_id = EXCLUDED.reservation_id,
        unit_id = EXCLUDED.unit_id,
        occupancy_status = EXCLUDED.occupancy_status,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_folios
      DELETE FROM panoptesh_runtime.relational_folios WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_folios (
        tenant_id,
        folio_id,
        seller_vkn,
        balance_try,
        window_count,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'folioId', ''),
          NULLIF(r->>'folio_id', ''),
          NULLIF(r->>'id', ''),
          'FOL-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'sellerVkn', ''),
          NULLIF(r->>'vknOrTckn', ''),
          '${safeVknId}'
        ),
        COALESCE(
          NULLIF(r->>'balanceTryString', ''),
          NULLIF(r->'totalBalanceMoney'->>'amountFormatted', ''),
          NULLIF(r->>'balanceTry', ''),
          '0.00'
        ),
        CASE
          WHEN jsonb_typeof(r->'windows') = 'array'
          THEN jsonb_array_length(r->'windows')
          ELSE 4
        END,
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'folios', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, folio_id) DO UPDATE SET
        seller_vkn = EXCLUDED.seller_vkn,
        balance_try = EXCLUDED.balance_try,
        window_count = EXCLUDED.window_count,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_pos_checks
      DELETE FROM panoptesh_runtime.relational_pos_checks WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_pos_checks (
        tenant_id,
        check_id,
        table_code,
        status,
        total_try,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'checkId', ''),
          NULLIF(r->>'pos_check_id', ''),
          NULLIF(r->>'id', ''),
          'CHK-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'tableCode', ''),
          NULLIF(r->>'tableNo', ''),
          NULLIF(r->>'tableNumber', ''),
          NULLIF(r->>'tableId', ''),
          'T-01'
        ),
        COALESCE(
          NULLIF(r->>'status', ''),
          'OPEN'
        ),
        COALESCE(
          NULLIF(r->>'totalTry', ''),
          NULLIF(r->>'totalTryFormatted', ''),
          NULLIF(r->>'grossTotalTryString', ''),
          NULLIF(r->>'totalTryString', ''),
          NULLIF(r->>'amountTry', ''),
          '0.00'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'posChecks', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, check_id) DO UPDATE SET
        table_code = EXCLUDED.table_code,
        status = EXCLUDED.status,
        total_try = EXCLUDED.total_try,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_kds_tickets
      DELETE FROM panoptesh_runtime.relational_kds_tickets WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_kds_tickets (
        tenant_id,
        ticket_id,
        check_id,
        station,
        course_state,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'ticketId', ''),
          NULLIF(r->>'ticket_id', ''),
          NULLIF(r->>'id', ''),
          'KDS-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'checkId', ''),
          NULLIF(r->>'check_id', ''),
          'CHK-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'station', ''),
          NULLIF(r->>'stationCode', ''),
          'HOT_LINE'
        ),
        COALESCE(
          NULLIF(r->>'courseState', ''),
          NULLIF(r->>'status', ''),
          'FIRED_TO_STATION'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'kdsTickets', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, ticket_id) DO UPDATE SET
        check_id = EXCLUDED.check_id,
        station = EXCLUDED.station,
        course_state = EXCLUDED.course_state,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_hk_tasks
      DELETE FROM panoptesh_runtime.relational_hk_tasks WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_hk_tasks (
        tenant_id,
        task_id,
        unit_id,
        stage,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'taskId', ''),
          NULLIF(r->>'hk_task_id', ''),
          NULLIF(r->>'id', ''),
          'HK-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'unitId', ''),
          NULLIF(r->>'roomNumber', ''),
          'UNASSIGNED'
        ),
        COALESCE(
          NULLIF(r->>'stage', ''),
          NULLIF(r->>'cleaningStage', ''),
          NULLIF(r->>'currentStage', ''),
          NULLIF(r->>'status', ''),
          NULLIF(r->>'taskStatus', ''),
          'QUEUED'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'hkTasks', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, task_id) DO UPDATE SET
        unit_id = EXCLUDED.unit_id,
        stage = EXCLUDED.stage,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_spa_appointments
      DELETE FROM panoptesh_runtime.relational_spa_appointments WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_spa_appointments (
        tenant_id,
        appointment_id,
        room_id,
        therapist_id,
        slot_window,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'appointmentId', ''),
          NULLIF(r->>'appointment_id', ''),
          NULLIF(r->>'id', ''),
          'SPA-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'roomId', ''),
          NULLIF(r->>'room_id', ''),
          'SPA-ROOM-01'
        ),
        COALESCE(
          NULLIF(r->>'therapistId', ''),
          NULLIF(r->>'therapist_id', ''),
          'THERAPIST-01'
        ),
        COALESCE(
          NULLIF(r->>'slotWindow', ''),
          NULLIF(r->>'slotStartIso', ''),
          '09:00-10:00'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'spaAppointments', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, appointment_id) DO UPDATE SET
        room_id = EXCLUDED.room_id,
        therapist_id = EXCLUDED.therapist_id,
        slot_window = EXCLUDED.slot_window,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_devremulk_contracts
      DELETE FROM panoptesh_runtime.relational_devremulk_contracts WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_devremulk_contracts (
        tenant_id,
        contract_id,
        unit_code,
        period_code,
        status,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'contractId', ''),
          NULLIF(r->>'contract_id', ''),
          NULLIF(r->>'id', ''),
          'DEV-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'unitCode', ''),
          NULLIF(r->>'unitId', ''),
          '301'
        ),
        COALESCE(
          NULLIF(r->>'periodCode', ''),
          NULLIF(r->>'weekNo', ''),
          'W32'
        ),
        COALESCE(
          NULLIF(r->>'status', ''),
          NULLIF(r->>'contractStatus', ''),
          'ACTIVE'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'devremulkContracts', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, contract_id) DO UPDATE SET
        unit_code = EXCLUDED.unit_code,
        period_code = EXCLUDED.period_code,
        status = EXCLUDED.status,
        row_json = EXCLUDED.row_json;

      -- Synchronize normalized relational_outbox_events
      DELETE FROM panoptesh_runtime.relational_outbox_events WHERE tenant_id = '${safeTenantId}';
      INSERT INTO panoptesh_runtime.relational_outbox_events (
        tenant_id,
        event_id,
        channel,
        status,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'eventId', ''),
          NULLIF(r->>'id', ''),
          NULLIF(r->>'outbox_id', ''),
          'EV-' || idx::text
        ),
        COALESCE(
          NULLIF(r->>'channel', ''),
          NULLIF(r->>'targetSystem', ''),
          'GIB_EFATURA'
        ),
        COALESCE(
          NULLIF(r->>'status', ''),
          NULLIF(r->>'deliveryStatus', ''),
          'QUEUED'
        ),
        r
      FROM panoptesh_runtime.tenant_state_snapshots s,
      LATERAL jsonb_array_elements(COALESCE(s.snapshot_json->'outboxEvents', '[]'::jsonb)) WITH ORDINALITY AS elem(r, idx)
      WHERE s.tenant_id = '${safeTenantId}'
      ON CONFLICT (tenant_id, event_id) DO UPDATE SET
        channel = EXCLUDED.channel,
        status = EXCLUDED.status,
        row_json = EXCLUDED.row_json;

      COMMIT;
    `;

    return {
      sql,
      result: {
        persisted: true,
        tenantId: safeTenantId,
        revision: revisionInt,
        journalId,
        byteLength,
        savedAtIso: safeSavedAtIso,
      },
    };
  }

  /**
   * Atomically upserts the full tenant operational state snapshot, appends a
   * mutation journal entry, and synchronizes all 10 normalized relational tables
   * inside a single tenant-scoped PostgreSQL 17.11 transaction.
   */
  public persistTenantSnapshotToPostgres(
    envelope: RuntimeTenantSnapshotEnvelope,
  ): PersistTenantSnapshotResult {
    this.ensureRuntimeWriteThroughSchema();
    const { sql, result } = this.buildPersistTenantSnapshotSql(envelope);
    this.executePsql(sql);
    return result;
  }

  /**
   * Non-blocking async write-through persistence using `execFile` so callers can
   * persist tenant state and normalized relational rows without blocking the Node.js event loop.
   */
  public async persistTenantSnapshotToPostgresAsync(
    envelope: RuntimeTenantSnapshotEnvelope,
  ): Promise<PersistTenantSnapshotResult> {
    this.ensureRuntimeWriteThroughSchema();
    const { sql, result } = this.buildPersistTenantSnapshotSql(envelope);
    await this.executePsqlAsync(sql);
    return result;
  }

  /**
   * Queries exact row counts from all 10 normalized relational runtime tables
   * (`relational_units`, `relational_reservations`, `relational_stays`,
   * `relational_folios`, `relational_pos_checks`, `relational_kds_tickets`,
   * `relational_hk_tasks`, `relational_spa_appointments`,
   * `relational_devremulk_contracts`, `relational_outbox_events`)
   * under the tenant's RLS context.
   */
  public queryRelationalTableCountsFromPostgres(
    tenantId: string,
  ): RelationalTableCountsResult {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    const output = this.executePsql(`
      BEGIN;
      SELECT 'SET_TENANT=' || set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT 'REL_COUNTS=' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_units WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_reservations WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_stays WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_folios WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_pos_checks WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_kds_tickets WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_hk_tasks WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_spa_appointments WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_devremulk_contracts WHERE tenant_id = '${safeTenantId}') || '|' ||
        (SELECT count(*) FROM panoptesh_runtime.relational_outbox_events WHERE tenant_id = '${safeTenantId}');
      COMMIT;
    `);

    const countsLine = output
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('REL_COUNTS='));

    if (!countsLine) {
      return {
        units: 0,
        reservations: 0,
        stays: 0,
        folios: 0,
        posChecks: 0,
        kdsTickets: 0,
        hkTasks: 0,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 0,
      };
    }

    const rawCounts = countsLine.slice('REL_COUNTS='.length).trim().split('|');
    return {
      units: parseInt(rawCounts[0] ?? '0', 10),
      reservations: parseInt(rawCounts[1] ?? '0', 10),
      stays: parseInt(rawCounts[2] ?? '0', 10),
      folios: parseInt(rawCounts[3] ?? '0', 10),
      posChecks: parseInt(rawCounts[4] ?? '0', 10),
      kdsTickets: parseInt(rawCounts[5] ?? '0', 10),
      hkTasks: parseInt(rawCounts[6] ?? '0', 10),
      spaAppointments: parseInt(rawCounts[7] ?? '0', 10),
      devremulkContracts: parseInt(rawCounts[8] ?? '0', 10),
      outboxEvents: parseInt(rawCounts[9] ?? '0', 10),
    };
  }

  /**
   * Loads the persisted tenant snapshot envelope from PostgreSQL 17.11 by reading
   * and merging all 10 normalized `panoptesh_runtime.relational_*` tables onto `row_json`
   * using `row_json || jsonb_build_object(...)` under the tenant's RLS context.
   */
  public loadTenantSnapshotFromPostgres(
    tenantId: string,
  ): RuntimeTenantSnapshotEnvelope | null {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    const output = this.executePsql(`
      BEGIN;
      SELECT 'SET_TENANT=' || set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT 'SNAPSHOT_B64=' || translate(
        encode(
          convert_to(
            (
              s.snapshot_json || jsonb_build_object(
                'rooms', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_units WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'unitId', unit_id,
                          'unitNumber', unit_number,
                          'categoryCode', category_code,
                          'foOccupancyStatus', fo_status,
                          'hkConditionStatus', hk_status,
                          'isOutOfOrder', is_ooo
                        )
                      )
                      FROM panoptesh_runtime.relational_units
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'rooms', '[]'::jsonb)
                END,
                'reservations', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_reservations WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'reservationId', reservation_id,
                          'guestName', guest_name,
                          'guestFullName', guest_name,
                          'unitId', unit_id,
                          'assignedUnitId', unit_id,
                          'status', status,
                          'reservationStatus', status,
                          'checkInDate', check_in_date,
                          'arrivalDate', check_in_date,
                          'checkOutDate', check_out_date,
                          'departureDate', check_out_date,
                          'rateTry', rate_try
                        )
                      )
                      FROM panoptesh_runtime.relational_reservations
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'reservations', '[]'::jsonb)
                END,
                'stays', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_stays WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'stayId', stay_id,
                          'reservationId', reservation_id,
                          'unitId', unit_id,
                          'occupancyStatus', occupancy_status
                        )
                      )
                      FROM panoptesh_runtime.relational_stays
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'stays', '[]'::jsonb)
                END,
                'folios', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_folios WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'folioId', folio_id,
                          'sellerVkn', seller_vkn,
                          'balanceTryString', balance_try
                        )
                      )
                      FROM panoptesh_runtime.relational_folios
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'folios', '[]'::jsonb)
                END,
                'posChecks', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_pos_checks WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'checkId', check_id,
                          'tableCode', table_code,
                          'status', status,
                          'totalTryFormatted', total_try
                        )
                      )
                      FROM panoptesh_runtime.relational_pos_checks
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'posChecks', '[]'::jsonb)
                END,
                'kdsTickets', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_kds_tickets WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'ticketId', ticket_id,
                          'checkId', check_id,
                          'station', station,
                          'courseState', course_state
                        )
                      )
                      FROM panoptesh_runtime.relational_kds_tickets
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'kdsTickets', '[]'::jsonb)
                END,
                'hkTasks', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_hk_tasks WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'taskId', task_id,
                          'unitId', unit_id,
                          'stage', stage
                        )
                      )
                      FROM panoptesh_runtime.relational_hk_tasks
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'hkTasks', '[]'::jsonb)
                END,
                'spaAppointments', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_spa_appointments WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'appointmentId', appointment_id,
                          'roomId', room_id,
                          'therapistId', therapist_id,
                          'slotWindow', slot_window
                        )
                      )
                      FROM panoptesh_runtime.relational_spa_appointments
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'spaAppointments', '[]'::jsonb)
                END,
                'devremulkContracts', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_devremulk_contracts WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'contractId', contract_id,
                          'unitCode', unit_code,
                          'periodCode', period_code,
                          'status', status
                        )
                      )
                      FROM panoptesh_runtime.relational_devremulk_contracts
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'devremulkContracts', '[]'::jsonb)
                END,
                'outboxEvents', CASE
                  WHEN EXISTS (SELECT 1 FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}')
                    OR EXISTS (SELECT 1 FROM panoptesh_runtime.relational_outbox_events WHERE tenant_id = '${safeTenantId}')
                  THEN COALESCE(
                    (
                      SELECT jsonb_agg(
                        row_json || jsonb_build_object(
                          'eventId', event_id,
                          'channel', channel,
                          'status', status
                        )
                      )
                      FROM panoptesh_runtime.relational_outbox_events
                      WHERE tenant_id = '${safeTenantId}'
                    ),
                    '[]'::jsonb
                  )
                  ELSE COALESCE(s.snapshot_json->'outboxEvents', '[]'::jsonb)
                END
              )
            )::text,
            'UTF8'
          ),
          'base64'
        ),
        E'\\n\\r',
        ''
      )
      FROM panoptesh_runtime.tenant_state_snapshots s
      WHERE s.tenant_id = '${safeTenantId}'
      LIMIT 1;
      COMMIT;
    `);

    const snapshotLine = output
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('SNAPSHOT_B64='));

    if (!snapshotLine) {
      return null;
    }

    const base64Payload = snapshotLine.slice('SNAPSHOT_B64='.length).trim();
    if (!base64Payload) {
      return null;
    }

    const decodedJson = Buffer.from(base64Payload, 'base64').toString('utf8');
    return JSON.parse(decodedJson) as RuntimeTenantSnapshotEnvelope;
  }

  /**
   * Targeted single-row relational reservation upsert in `panoptesh_runtime.relational_reservations`
   * without rewriting the entire tenant snapshot.
   */
  public upsertRelationalReservationInPostgres(
    tenantId: string,
    vknId: string,
    reservation: Record<string, unknown>,
  ): void {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const safeVknId = sanitizeSqlIdentifierValue(vknId, 'vknId');

    const rowJson = JSON.stringify(reservation);
    const rowBase64 = Buffer.from(rowJson, 'utf8').toString('base64');

    const emptyEnvelope: RuntimeTenantSnapshotEnvelope = {
      tenantId: safeTenantId,
      vknId: safeVknId,
      revision: 1,
      lastMutationProcedure: 'relational.upsertReservation',
      savedAtIso: new Date().toISOString(),
      rooms: [],
      reservations: [],
      stays: [],
      folios: [],
      posChecks: [],
      kdsTickets: [],
      hkTasks: [],
      spaAppointments: [],
      devremulkContracts: [],
      outboxEvents: [],
      nightAuditRuns: [],
    };
    const emptySnapshotBase64 = Buffer.from(JSON.stringify(emptyEnvelope), 'utf8').toString(
      'base64',
    );

    this.executePsql(`
      BEGIN;
      SELECT set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT set_config('app.current_vkn_id', '${safeVknId}', true);

      INSERT INTO panoptesh_runtime.tenant_state_snapshots (
        tenant_id,
        vkn_id,
        revision,
        last_mutation_procedure,
        snapshot_json,
        updated_at
      ) VALUES (
        '${safeTenantId}',
        '${safeVknId}',
        1,
        'relational.upsertReservation',
        convert_from(decode('${emptySnapshotBase64}', 'base64'), 'UTF8')::jsonb,
        NOW()
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        updated_at = NOW();

      INSERT INTO panoptesh_runtime.relational_tenants (
        tenant_id,
        vkn_id,
        revision,
        updated_at
      ) VALUES (
        '${safeTenantId}',
        '${safeVknId}',
        1,
        NOW()
      )
      ON CONFLICT (tenant_id) DO UPDATE SET
        updated_at = NOW();

      WITH input_row AS (
        SELECT convert_from(decode('${rowBase64}', 'base64'), 'UTF8')::jsonb AS r
      )
      INSERT INTO panoptesh_runtime.relational_reservations (
        tenant_id,
        reservation_id,
        guest_name,
        unit_id,
        status,
        check_in_date,
        check_out_date,
        rate_try,
        row_json
      )
      SELECT
        '${safeTenantId}',
        COALESCE(
          NULLIF(r->>'reservationId', ''),
          NULLIF(r->>'reservation_id', ''),
          NULLIF(r->>'id', ''),
          'RES-UPSERT-1'
        ),
        COALESCE(
          NULLIF(r->>'guestName', ''),
          NULLIF(r->>'guestFullName', ''),
          NULLIF(r->>'guest_name', ''),
          NULLIF(r->>'primaryGuestName', ''),
          'Guest'
        ),
        COALESCE(
          NULLIF(r->>'unitId', ''),
          NULLIF(r->>'assignedUnitId', ''),
          NULLIF(r->>'roomNumber', ''),
          'UNASSIGNED'
        ),
        COALESCE(
          NULLIF(r->>'status', ''),
          NULLIF(r->>'reservationStatus', ''),
          'CONFIRMED'
        ),
        COALESCE(
          NULLIF(r->>'checkInDate', ''),
          NULLIF(r->>'arrivalDate', ''),
          '2026-06-15'
        ),
        COALESCE(
          NULLIF(r->>'checkOutDate', ''),
          NULLIF(r->>'departureDate', ''),
          '2026-06-18'
        ),
        COALESCE(
          NULLIF(r->>'rateTry', ''),
          NULLIF(r->>'agreedNightlyRateTryString', ''),
          NULLIF(r->>'totalAmountTry', ''),
          NULLIF(r->>'nightlyRateTry', ''),
          '0.00'
        ),
        r
      FROM input_row
      ON CONFLICT (tenant_id, reservation_id) DO UPDATE SET
        guest_name = EXCLUDED.guest_name,
        unit_id = EXCLUDED.unit_id,
        status = EXCLUDED.status,
        check_in_date = EXCLUDED.check_in_date,
        check_out_date = EXCLUDED.check_out_date,
        rate_try = EXCLUDED.rate_try,
        row_json = EXCLUDED.row_json;

      COMMIT;
    `);
  }

  /**
   * Executes a direct relational SQL `UPDATE` / `INSERT` / `DELETE` statement under the tenant's RLS context.
   */
  public executeDirectRelationalUpdateSql(
    tenantId: string,
    sqlStatement: string,
  ): void {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    this.executePsql(`
      BEGIN;
      SELECT set_config('app.current_tenant_id', '${safeTenantId}', true);
      ${sqlStatement};
      COMMIT;
    `);
  }

  /**
   * Queries normalized reservation rows directly from `panoptesh_runtime.relational_reservations`
   * with optional SQL `WHERE` filters (`unitId`, `status`, `startDate`, `endDate`), merging
   * first-class relational scalar columns onto `row_json`.
   */
  public queryRelationalReservationsInPostgres(
    tenantId: string,
    filter?: {
      unitId?: string;
      status?: string;
      startDate?: string;
      endDate?: string;
    },
  ): Array<Record<string, unknown>> {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    const conditions: string[] = [`tenant_id = '${safeTenantId}'`];
    if (filter?.unitId) {
      const safeUnitId = sanitizeSqlIdentifierValue(filter.unitId, 'filter.unitId');
      conditions.push(`unit_id = '${safeUnitId}'`);
    }
    if (filter?.status) {
      const safeStatus = sanitizeSqlIdentifierValue(filter.status, 'filter.status');
      conditions.push(`status = '${safeStatus}'`);
    }
    if (filter?.startDate) {
      const safeStart = sanitizeSqlIdentifierValue(filter.startDate, 'filter.startDate');
      conditions.push(`check_in_date >= '${safeStart}'`);
    }
    if (filter?.endDate) {
      const safeEnd = sanitizeSqlIdentifierValue(filter.endDate, 'filter.endDate');
      conditions.push(`check_out_date <= '${safeEnd}'`);
    }

    const whereClause = conditions.join(' AND ');
    const output = this.executePsql(`
      BEGIN;
      SELECT 'SET_TENANT=' || set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT 'RES_ROW_B64=' || translate(
        encode(
          convert_to(
            (
              row_json || jsonb_build_object(
                'reservationId', reservation_id,
                'guestName', guest_name,
                'guestFullName', guest_name,
                'unitId', unit_id,
                'assignedUnitId', unit_id,
                'status', status,
                'reservationStatus', status,
                'checkInDate', check_in_date,
                'arrivalDate', check_in_date,
                'checkOutDate', check_out_date,
                'departureDate', check_out_date,
                'rateTry', rate_try
              )
            )::text,
            'UTF8'
          ),
          'base64'
        ),
        E'\\n\\r',
        ''
      )
      FROM panoptesh_runtime.relational_reservations
      WHERE ${whereClause}
      ORDER BY reservation_id ASC;
      COMMIT;
    `);

    const lines = output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('RES_ROW_B64='));

    const rows: Array<Record<string, unknown>> = [];
    for (const line of lines) {
      const b64 = line.slice('RES_ROW_B64='.length).trim();
      if (!b64) continue;
      const decoded = Buffer.from(b64, 'base64').toString('utf8');
      rows.push(JSON.parse(decoded) as Record<string, unknown>);
    }

    return rows;
  }

  /**
   * Queries recent mutation journal entries for `tenantId` ordered by `revision DESC`.
   */
  public queryRuntimeJournalFromPostgres(
    tenantId: string,
    limit = 25,
  ): RuntimeMutationJournalEntry[] {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');
    const safeLimit = parseInt(String(limit), 10) > 0 ? parseInt(String(limit), 10) : 25;

    const output = this.executePsql(`
      BEGIN;
      SELECT 'SET_TENANT=' || set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT 'JOURNAL_B64=' || translate(
        encode(
          convert_to(
            json_build_object(
              'journalId', journal_id,
              'tenantId', tenant_id,
              'vknId', vkn_id,
              'revision', revision,
              'procedurePath', procedure_path,
              'payloadSummaryJson', payload_summary_json::text,
              'recordedAtIso', to_char(recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
            )::text,
            'UTF8'
          ),
          'base64'
        ),
        E'\\n\\r',
        ''
      )
      FROM panoptesh_runtime.mutation_journal
      WHERE tenant_id = '${safeTenantId}'
      ORDER BY revision DESC
      LIMIT ${safeLimit};
      COMMIT;
    `);

    const lines = output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('JOURNAL_B64='));

    const entries: RuntimeMutationJournalEntry[] = [];
    for (const line of lines) {
      const b64 = line.slice('JOURNAL_B64='.length).trim();
      if (!b64) continue;
      const decoded = Buffer.from(b64, 'base64').toString('utf8');
      entries.push(JSON.parse(decoded) as RuntimeMutationJournalEntry);
    }

    return entries;
  }

  /**
   * Clears persisted runtime snapshots, journal entries, and normalized relational rows
   * (via `ON DELETE CASCADE` on `panoptesh_runtime.relational_tenants`) for `tenantId`.
   */
  public clearTenantRuntimeStateInPostgres(tenantId: string): void {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    this.executePsql(`
      BEGIN;
      SELECT set_config('app.current_tenant_id', '${safeTenantId}', true);
      DELETE FROM panoptesh_runtime.relational_tenants WHERE tenant_id = '${safeTenantId}';
      DELETE FROM panoptesh_runtime.mutation_journal WHERE tenant_id = '${safeTenantId}';
      DELETE FROM panoptesh_runtime.tenant_state_snapshots WHERE tenant_id = '${safeTenantId}';
      COMMIT;
    `);
  }
}
