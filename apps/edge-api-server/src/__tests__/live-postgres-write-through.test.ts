import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  ensureTestAuthEnvironment,
  getTestGmActor,
  mintSignedTestGatewayHeaders,
} from '@panoptesh/kernel/testing';
import {
  EdgeHttpRpcGateway,
  HttpRpcGateway,
  resetSynchronizer,
} from '../http-rpc-gateway.js';

interface HydratedFolioShape {
  totalBalanceMoney: {
    minorUnits: bigint;
    toKurus(): bigint;
  };
  windows: ReadonlyArray<{
    balance: {
      minorUnits: bigint;
    };
  }>;
}

describe('Wave 41 — Live PostgreSQL 17.11 Write-Through State Persistence & Recovery', () => {
  const gateway = new EdgeHttpRpcGateway();
  const testTenantId = 'tenant-pg-wt-01';
  let httpServer: Server;
  let httpBaseUrl = '';
  let authHeaders: Record<string, string> = {};

  beforeAll(async () => {
    ensureTestAuthEnvironment();
    authHeaders = mintSignedTestGatewayHeaders(getTestGmActor());
    expect(HttpRpcGateway).toBe(EdgeHttpRpcGateway);
    httpServer = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const parsedBody = rawBody.trim().length > 0 ? (JSON.parse(rawBody) as unknown) : undefined;
      const gatewayRes = await gateway.handleRequest({
        method: (req.method ?? 'GET') as 'GET' | 'POST',
        path: req.url ?? '/',
        headers: req.headers as Record<string, string>,
        body: parsedBody,
      });
      res.writeHead(gatewayRes.status, gatewayRes.headers);
      res.end(JSON.stringify(gatewayRes.body));
    });
    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address() as AddressInfo;
        httpBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (httpServer) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
  });

  it('Test 1: verifies GET /api/v1/persistence/status connects to live PostgreSQL 17.11 panoptesh_test (connected: true, tableCount: 153)', async () => {
    const res = await gateway.handleRequest({
      method: 'GET',
      path: `/api/v1/persistence/status?tenantId=${testTenantId}`,
      headers: authHeaders,
    });

    expect(res.status).toBe(200);
    const body = res.body as {
      connected: boolean;
      pgVersion: string;
      database: string;
      tableCount: number;
      tenantId: string;
      journal: unknown[];
    };

    expect(body.connected).toBe(true);
    expect(body.pgVersion).toContain('17.11');
    expect(body.database).toBe('panoptesh_test');
    expect(body.tableCount).toBe(153);
    expect(body.tenantId).toBe(testTenantId);
    expect(Array.isArray(body.journal)).toBe(true);
  });

  it('Test 2: seeds Narven Thermal Town and executes check-in / POS / folio mutation for tenant-pg-wt-01, then flushes to live PostgreSQL 17.11', async () => {
    // 1. Seed Narven Thermal Town for tenant-pg-wt-01
    const seedRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/v1/simulation/seed-narven-resort',
      headers: authHeaders,
      body: { tenantId: testTenantId },
    });
    expect(seedRes.status).toBe(200);

    // 2. Execute check-in / POS / folio mutation for tenant-pg-wt-01
    const cycleRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/v1/simulation/run-24h-operational-day',
      headers: authHeaders,
      body: { tenantId: testTenantId },
    });
    expect(cycleRes.status).toBe(200);

    // 3. Flush tenant state to live PostgreSQL 17.11
    const flushRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/v1/persistence/flush-to-postgres',
      headers: authHeaders,
      body: {
        tenantId: testTenantId,
        vknId: '9990001111',
        procedureName: 'simulation.run24hOperationalDay+seedNarven',
      },
    });

    expect(flushRes.status).toBe(200);
    const flushBody = flushRes.body as {
      status: string;
      persisted: boolean;
      tenantId: string;
      revision: number;
      journalId: string;
      byteLength: number;
      counts: {
        rooms: number;
        reservations: number;
        stays: number;
        folios: number;
        posChecks: number;
        devremulkContracts: number;
        outboxEvents: number;
      };
    };

    expect(flushBody.status).toBe('FLUSHED_TO_POSTGRES_17');
    expect(flushBody.persisted).toBe(true);
    expect(flushBody.tenantId).toBe(testTenantId);
    expect(flushBody.journalId).toMatch(/^JRN-/);
    expect(flushBody.byteLength).toBeGreaterThan(500);
    expect(flushBody.counts.rooms).toBeGreaterThanOrEqual(16);
    expect(flushBody.counts.reservations).toBeGreaterThanOrEqual(4);
    expect(flushBody.counts.folios).toBeGreaterThanOrEqual(2);
    expect(flushBody.counts.devremulkContracts).toBeGreaterThanOrEqual(1);
    expect(flushBody.counts.outboxEvents).toBeGreaterThanOrEqual(2);

    // 4. Verify journal entry recorded in PostgreSQL 17.11 via status endpoint
    const statusRes = await gateway.handleRequest({
      method: 'GET',
      path: `/api/v1/persistence/status?tenantId=${testTenantId}`,
      headers: authHeaders,
    });
    expect(statusRes.status).toBe(200);
    const statusBody = statusRes.body as {
      journal: Array<{
        journalId: string;
        tenantId: string;
        procedurePath: string;
      }>;
    };
    expect(statusBody.journal.length).toBeGreaterThanOrEqual(1);
    expect(
      statusBody.journal.some(
        (j) =>
          j.journalId === flushBody.journalId &&
          j.procedurePath === 'simulation.run24hOperationalDay+seedNarven',
      ),
    ).toBe(true);
  });

  it('Test 3: simulates full server crash/restart via resetSynchronizer and restores 100% of Narven state + exact Money minorUnits from PostgreSQL 17.11', async () => {
    // Capture pre-crash folio minorUnits from in-memory state
    const preCrashResortDb = gateway.stateSync.getResortDb(testTenantId);
    const preCrashFolio1 = preCrashResortDb.folios.get('FOLIO-NRV-101') as unknown as
      | HydratedFolioShape
      | undefined;
    expect(preCrashFolio1).toBeDefined();
    const preCrashMinorUnits = preCrashFolio1!.totalBalanceMoney.minorUnits;
    expect(typeof preCrashMinorUnits).toBe('bigint');
    expect(preCrashResortDb.units.size).toBeGreaterThanOrEqual(16);
    expect(preCrashResortDb.devremulkContracts.size).toBeGreaterThanOrEqual(1);
    const preCrashRoomCount = preCrashResortDb.units.size;
    const preCrashResCount = preCrashResortDb.reservations.size;
    const preCrashStayCount = preCrashResortDb.stays.size;
    const preCrashFolioCount = preCrashResortDb.folios.size;
    const preCrashDevremulkCount = preCrashResortDb.devremulkContracts.size;

    // 1. Simulate crash/wipe of in-memory state for tenant-pg-wt-01
    resetSynchronizer(testTenantId);

    const wipedResortDb = gateway.stateSync.getResortDb(testTenantId);
    expect(wipedResortDb.folios.has('FOLIO-NRV-101')).toBe(false);
    expect(wipedResortDb.reservations.has('RES-NRV-ARRIVAL-01')).toBe(false);
    expect(wipedResortDb.devremulkContracts.size).toBe(0);

    // 2. Restore from live PostgreSQL 17.11 panoptesh_test
    const restoreRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/v1/persistence/restore-from-postgres',
      headers: authHeaders,
      body: { tenantId: testTenantId },
    });

    expect(restoreRes.status).toBe(200);
    const restoreBody = restoreRes.body as {
      status: string;
      restored: boolean;
      tenantId: string;
      counts: {
        rooms: number;
        reservations: number;
        stays: number;
        folios: number;
        devremulkContracts: number;
        outboxEvents: number;
      };
    };

    expect(restoreBody.status).toBe('RESTORED_FROM_POSTGRES_17');
    expect(restoreBody.restored).toBe(true);
    expect(restoreBody.tenantId).toBe(testTenantId);
    expect(restoreBody.counts.rooms).toBe(preCrashRoomCount);
    expect(restoreBody.counts.reservations).toBe(preCrashResCount);
    expect(restoreBody.counts.stays).toBe(preCrashStayCount);
    expect(restoreBody.counts.folios).toBe(preCrashFolioCount);
    expect(restoreBody.counts.devremulkContracts).toBe(preCrashDevremulkCount);

    // 3. Verify restored ResortDb has exact Money minorUnits (zero kurus discrepancy)
    const restoredResortDb = gateway.stateSync.getResortDb(testTenantId);
    expect(restoredResortDb.units.size).toBe(preCrashRoomCount);
    expect(restoredResortDb.reservations.has('RES-NRV-ARRIVAL-01')).toBe(true);
    expect(restoredResortDb.devremulkContracts.has('DEV-NRV-301')).toBe(true);
    expect(restoredResortDb.outboxEvents.length).toBeGreaterThanOrEqual(2);

    const restoredFolio1 = restoredResortDb.folios.get('FOLIO-NRV-101') as unknown as
      | HydratedFolioShape
      | undefined;
    expect(restoredFolio1).toBeDefined();
    expect(restoredFolio1!.totalBalanceMoney.minorUnits).toBe(preCrashMinorUnits);
    expect(restoredFolio1!.totalBalanceMoney.toKurus()).toBe(preCrashMinorUnits);
    expect(restoredFolio1!.windows.length).toBeGreaterThanOrEqual(4);
    for (const win of restoredFolio1!.windows) {
      expect(typeof win.balance.minorUnits).toBe('bigint');
    }
  });

  it('Test 4: verifies HTTP endpoints (/api/persistence/status, /api/persistence/flush-to-postgres, /api/persistence/restore-from-postgres) end-to-end', async () => {
    // 1. GET /api/persistence/status
    const statusHttpRes = await fetch(
      `${httpBaseUrl}/api/persistence/status?tenantId=${testTenantId}`,
      { headers: authHeaders },
    );
    expect(statusHttpRes.status).toBe(200);
    const statusJson = (await statusHttpRes.json()) as {
      connected: boolean;
      database: string;
      tableCount: number;
    };
    expect(statusJson.connected).toBe(true);
    expect(statusJson.database).toBe('panoptesh_test');
    expect(statusJson.tableCount).toBe(153);

    // 2. POST /api/persistence/flush-to-postgres
    const flushHttpRes = await fetch(
      `${httpBaseUrl}/api/persistence/flush-to-postgres`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          tenantId: testTenantId,
          vknId: '9990001111',
          procedureName: 'portal.e2e.flush',
        }),
      },
    );
    expect(flushHttpRes.status).toBe(200);
    const flushJson = (await flushHttpRes.json()) as {
      status: string;
      persisted: boolean;
      journalId: string;
    };
    expect(flushJson.status).toBe('FLUSHED_TO_POSTGRES_17');
    expect(flushJson.persisted).toBe(true);

    // 3. Reset in-memory state and call POST /api/persistence/restore-from-postgres via HTTP server
    resetSynchronizer(testTenantId);
    const restoreHttpRes = await fetch(
      `${httpBaseUrl}/api/persistence/restore-from-postgres`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...authHeaders },
        body: JSON.stringify({ tenantId: testTenantId }),
      },
    );
    expect(restoreHttpRes.status).toBe(200);
    const restoreJson = (await restoreHttpRes.json()) as {
      status: string;
      restored: boolean;
      counts: { rooms: number; folios: number };
    };
    expect(restoreJson.status).toBe('RESTORED_FROM_POSTGRES_17');
    expect(restoreJson.restored).toBe(true);
    expect(restoreJson.counts.rooms).toBeGreaterThanOrEqual(16);
    expect(restoreJson.counts.folios).toBeGreaterThanOrEqual(2);
  });
});
