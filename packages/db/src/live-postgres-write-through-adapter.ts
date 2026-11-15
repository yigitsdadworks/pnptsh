/**
 * @panoptesh/db — Wave 41 (Plan 16): Live PostgreSQL 17.11 Write-Through Persistence Adapter
 * (`packages/db/src/live-postgres-write-through-adapter.ts`)
 *
 * Provides deterministic, zero-mock PostgreSQL 17.11 write-through persistence for
 * the `@panoptesh/api` runtime store and `@panoptesh/worker` outbox / night-audit consumers
 * against live `127.0.0.1:5432/panoptesh_test`.
 *
 * Architectural Guarantees:
 * - Preserves exact 153 canonical base tables in `public` schema by isolating runtime
 *   write-through snapshot & mutation journal tables inside the `panoptesh_runtime` schema.
 * - Enforces RLS (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) on both
 *   `panoptesh_runtime.tenant_state_snapshots` and `panoptesh_runtime.mutation_journal`
 *   keyed by `current_setting('app.current_tenant_id', true)`.
 * - Uses base64-encoded JSONB payloads (`convert_from(decode(..., 'base64'), 'UTF8')::jsonb`)
 *   to guarantee binary-safe UTF-8 persistence for Turkish characters (İ, Ş, Ğ, Ü, Ö, Ç)
 *   and prevent SQL injection.
 */

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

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
   * Executes a raw SQL script against live PostgreSQL 17.11 via `psql` with `ON_ERROR_STOP=1`.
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
   * Idempotently provisions `panoptesh_runtime.tenant_state_snapshots` and
   * `panoptesh_runtime.mutation_journal` with RLS policies without altering
   * the 153 canonical base tables in `public`.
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

      GRANT SELECT, INSERT, UPDATE, DELETE ON panoptesh_runtime.tenant_state_snapshots TO PUBLIC;
      GRANT SELECT, INSERT, UPDATE, DELETE ON panoptesh_runtime.mutation_journal TO PUBLIC;

      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
          EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON panoptesh_runtime.tenant_state_snapshots TO app_user';
          EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON panoptesh_runtime.mutation_journal TO app_user';
        END IF;
      END
      $$;

      ALTER TABLE panoptesh_runtime.tenant_state_snapshots ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.tenant_state_snapshots FORCE ROW LEVEL SECURITY;

      ALTER TABLE panoptesh_runtime.mutation_journal ENABLE ROW LEVEL SECURITY;
      ALTER TABLE panoptesh_runtime.mutation_journal FORCE ROW LEVEL SECURITY;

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

      COMMIT;
    `;

    this.executePsql(ddl);
    this.schemaEnsured = true;
  }

  /**
   * Atomically upserts the full tenant operational state snapshot and appends a
   * mutation journal entry inside a tenant-scoped PostgreSQL 17.11 transaction.
   */
  public persistTenantSnapshotToPostgres(
    envelope: RuntimeTenantSnapshotEnvelope,
  ): PersistTenantSnapshotResult {
    this.ensureRuntimeWriteThroughSchema();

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

      COMMIT;
    `;

    this.executePsql(sql);

    return {
      persisted: true,
      tenantId: safeTenantId,
      revision: revisionInt,
      journalId,
      byteLength,
      savedAtIso: safeSavedAtIso,
    };
  }

  /**
   * Loads the persisted tenant snapshot envelope from `panoptesh_runtime.tenant_state_snapshots`
   * under the tenant's RLS context, or returns `null` if no snapshot exists.
   */
  public loadTenantSnapshotFromPostgres(
    tenantId: string,
  ): RuntimeTenantSnapshotEnvelope | null {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    const output = this.executePsql(`
      BEGIN;
      SELECT 'SET_TENANT=' || set_config('app.current_tenant_id', '${safeTenantId}', true);
      SELECT 'SNAPSHOT_B64=' || translate(encode(convert_to(snapshot_json::text, 'UTF8'), 'base64'), E'\\n\\r', '')
      FROM panoptesh_runtime.tenant_state_snapshots
      WHERE tenant_id = '${safeTenantId}'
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
   * Clears persisted runtime snapshots and journal entries for `tenantId`.
   */
  public clearTenantRuntimeStateInPostgres(tenantId: string): void {
    this.ensureRuntimeWriteThroughSchema();
    const safeTenantId = sanitizeSqlIdentifierValue(tenantId, 'tenantId');

    this.executePsql(`
      BEGIN;
      SELECT set_config('app.current_tenant_id', '${safeTenantId}', true);
      DELETE FROM panoptesh_runtime.mutation_journal WHERE tenant_id = '${safeTenantId}';
      DELETE FROM panoptesh_runtime.tenant_state_snapshots WHERE tenant_id = '${safeTenantId}';
      COMMIT;
    `);
  }
}
