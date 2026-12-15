import { startStationUsbBridgeDaemon } from './index.js';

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

async function createStationPgConnection(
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
  const driver = new DriverCtor({ connectionString: databaseUrl, max: 3 });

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

export async function runStationUsbBridgeDaemonCli(): Promise<void> {
  const host = process.env['PANOPTESH_USB_BRIDGE_HOST']?.trim() || '127.0.0.1';
  const port = Number.parseInt(process.env['PANOPTESH_USB_BRIDGE_PORT'] ?? '8444', 10);
  const databaseUrl = process.env['DATABASE_URL']?.trim() || '';
  const tenantUuid = process.env['PANOPTESH_TENANT_UUID']?.trim() || '';
  const stationCode = process.env['PANOPTESH_STATION_CODE']?.trim() || '';
  const heartbeatIntervalMs = Number.parseInt(
    process.env['PANOPTESH_HEARTBEAT_INTERVAL_MS'] ?? '30000',
    10,
  );

  let pgHandle: {
    queryFn: (sql: string, params?: readonly unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
    close: () => Promise<void>;
  } | null = null;

  if (databaseUrl && tenantUuid) {
    pgHandle = await createStationPgConnection(databaseUrl, tenantUuid);
  }

  const daemon = await startStationUsbBridgeDaemon({
    host,
    port: Number.isFinite(port) ? port : 8444,
    ...(databaseUrl ? { databaseUrl } : {}),
    ...(tenantUuid ? { tenantId: tenantUuid } : {}),
    ...(pgHandle ? { pgQuery: pgHandle.queryFn } : {}),
  });

  const pulseStationHeartbeat = async () => {
    if (!pgHandle || !tenantUuid || !stationCode) return;
    await pgHandle.queryFn(
      `UPDATE public.hardware_device_registry
          SET health_status = 'ONLINE',
              last_heartbeat_at = NOW(),
              last_error_detail = NULL,
              updated_at = NOW()
        WHERE tenant_id = $1::uuid
          AND station_code = $2
          AND device_kind IN ('KALE_ENCODER', 'MRZ_SCANNER')
          AND is_active = true`,
      [tenantUuid, stationCode],
    );
  };

  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  if (pgHandle && tenantUuid && stationCode && Number.isFinite(heartbeatIntervalMs) && heartbeatIntervalMs > 0) {
    await pulseStationHeartbeat();
    heartbeatTimer = setInterval(() => {
      void pulseStationHeartbeat().catch((err) => {
        console.error('[panoptesh-station-usb-bridge] heartbeat update failed:', err);
      });
    }, heartbeatIntervalMs);
    heartbeatTimer.unref();
  }

  console.log(
    `[panoptesh-station-usb-bridge] listening on ${daemon.url} (ws=${daemon.wsUrl}, mtls=${String(daemon.isTls)})`,
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[panoptesh-station-usb-bridge] received ${signal}, shutting down...`);
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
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
  runStationUsbBridgeDaemonCli().catch((err) => {
    console.error('[panoptesh-station-usb-bridge] fatal startup error:', err);
    process.exit(1);
  });
}
