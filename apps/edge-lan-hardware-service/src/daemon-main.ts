import { startEdgeLanHardwareDaemon } from './index.js';

interface PgPoolDriverLike {
  query(sql: string, params?: readonly unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
  withTenantTransaction?<T>(
    tenantId: string,
    fn: (client: {
      query(sql: string, params?: readonly unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
    }) => Promise<T>,
  ): Promise<T>;
  close?(): Promise<void>;
}

async function createTenantScopedPgQuery(
  databaseUrl: string,
  tenantUuid: string,
): Promise<{
  queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
  close: () => Promise<void>;
}> {
  let dbModule: Record<string, unknown>;
  try {
    const pkgName = '@panoptesh/db';
    dbModule = (await import(pkgName)) as Record<string, unknown>;
  } catch {
    const fallbackUrl = new URL('../../../packages/db/dist/index.js', import.meta.url).href;
    dbModule = (await import(fallbackUrl)) as Record<string, unknown>;
  }
  const DriverCtor = dbModule['PostgresPoolSqlDriver'] as new (opts: {
    connectionString: string;
    max?: number;
  }) => PgPoolDriverLike;
  const driver = new DriverCtor({ connectionString: databaseUrl, max: 5 });

  const queryFn = async (
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: Array<Record<string, unknown>> }> => {
    if (typeof driver.withTenantTransaction === 'function') {
      return driver.withTenantTransaction(tenantUuid, (client) => client.query(sql, params));
    }
    return driver.query(sql, params);
  };

  return {
    queryFn,
    close: async () => {
      if (typeof driver.close === 'function') {
        await driver.close();
      }
    },
  };
}

export async function runEdgeLanHardwareDaemonCli(): Promise<void> {
  const host = process.env['PANOPTESH_EDGE_LAN_HOST']?.trim() || '0.0.0.0';
  const httpPort = Number.parseInt(process.env['PANOPTESH_EDGE_LAN_PORT'] ?? '8443', 10);
  const databaseUrl = process.env['DATABASE_URL']?.trim() || '';
  const tenantUuid = process.env['PANOPTESH_TENANT_UUID']?.trim() || '';
  const heartbeatIntervalMs = Number.parseInt(
    process.env['PANOPTESH_HEARTBEAT_INTERVAL_MS'] ?? '30000',
    10,
  );
  const heartbeatDeviceCodes = (process.env['PANOPTESH_DEVICE_CODES'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let pgHandle: {
    queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
    close: () => Promise<void>;
  } | null = null;

  if (databaseUrl && tenantUuid) {
    pgHandle = await createTenantScopedPgQuery(databaseUrl, tenantUuid);
  }

  const daemon = await startEdgeLanHardwareDaemon({
    host,
    httpPort: Number.isFinite(httpPort) ? httpPort : 8443,
    heartbeatIntervalMs: Number.isFinite(heartbeatIntervalMs) ? heartbeatIntervalMs : 30000,
    ...(heartbeatDeviceCodes.length > 0 ? { heartbeatDeviceCodes } : {}),
    ...(pgHandle ? { pgQueryFn: pgHandle.queryFn, pgTenantUuid: tenantUuid } : {}),
  });

  if (pgHandle) {
    await daemon.runHeartbeatOnce();
  }

  console.log(
    `[panoptesh-edge-lan-daemon] listening on ${daemon.httpUrl} (mtls=${String(daemon.isTls)}, queueCapacity=${daemon.spoolQueue.capacity()})`,
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[panoptesh-edge-lan-daemon] received ${signal}, shutting down...`);
    await daemon.stop();
    if (pgHandle) {
      await pgHandle.close();
    }
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('daemon-main.js') || process.argv[1].endsWith('daemon-main.ts'));

if (isDirectEntry) {
  runEdgeLanHardwareDaemonCli().catch((err) => {
    console.error('[panoptesh-edge-lan-daemon] fatal startup error:', err);
    process.exit(1);
  });
}
