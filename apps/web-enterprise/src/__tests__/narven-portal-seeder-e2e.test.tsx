import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import {
  createPanopteshPortalServer,
  type PanopteshPortalServer,
} from '../portal-server.js';
import {
  EdgeHttpRpcGateway,
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
  resetAllLiveRouterState,
} from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
} from '@panoptesh/kernel/testing';

describe('Wave 38 (Plan 13): Narven Thermal Town Seeder, 24h Operational Day Cycle & Enterprise Portal E2E Verification Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let authCookie: string;

  beforeEach(async () => {
    resetAllLiveRouterState();
    const authEnv = ensureTestAuthEnvironment();
    authCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
    server = createPanopteshPortalServer({
      sessionHmacSecret: authEnv.sessionHmacSecret,
      bridgeHmacSecret: authEnv.bridgeHmacSecret,
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('1. POST /api/simulation/seed-narven-resort seeds all 4 Narven VKNs, Lock-Off units, FIT/B2B/Devremülk reservations, folios, POS checks, and HK tasks, and bumps liveStateRevision', async () => {
    const syncBefore = getRouterStateSynchronizer('default-tenant');
    const initialRevision = syncBefore.liveStateRevision;

    const res = await fetch(`${baseUrl}/api/simulation/seed-narven-resort`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({}),
    });
    expect(res.status).toBe(200);

    const payload = (await res.json()) as {
      ok: boolean;
      seeded: boolean;
      tenantId: string;
      vknsSeeded: string[];
      unitsCount: number;
      reservationsCount: number;
      foliosCount: number;
      liveStateRevision: number;
    };

    expect(payload.ok).toBe(true);
    expect(payload.seeded).toBe(true);
    expect(payload.vknsSeeded).toEqual([
      '9990001111',
      '9990002222',
      '9990003333',
      '9990004444',
    ]);
    expect(payload.unitsCount).toBeGreaterThanOrEqual(7);
    expect(payload.reservationsCount).toBeGreaterThanOrEqual(4);
    expect(payload.foliosCount).toBeGreaterThanOrEqual(2);
    expect(payload.liveStateRevision).toBeGreaterThan(initialRevision);

    // Verify synchronizer & resortDb state directly
    const synchronizer = getRouterStateSynchronizer('default-tenant');
    const resortDb = getDefaultStatefulResortDb('default-tenant');

    expect(synchronizer.state.units.has('101')).toBe(true);
    expect(synchronizer.state.units.has('102')).toBe(true);
    expect(synchronizer.state.units.has('201')).toBe(true);
    expect(synchronizer.state.units.has('202')).toBe(true);
    expect(synchronizer.state.units.has('301')).toBe(true);
    expect(synchronizer.state.units.has('302')).toBe(true);
    expect(synchronizer.state.units.has('VILLA-THERMAL-01')).toBe(true);
    expect(resortDb.units.has('VILLA-THERMAL-01')).toBe(true);

    expect(synchronizer.state.liveReservations.has('RES-NRV-ARRIVAL-01')).toBe(true);
    expect(synchronizer.state.liveReservations.has('RES-NRV-FIT-201')).toBe(true);
    expect(synchronizer.state.liveReservations.has('RES-NRV-ETS-B2B-01')).toBe(true);
    expect(synchronizer.state.liveReservations.has('RES-NRV-DEVREMULK-301')).toBe(true);

    expect(synchronizer.state.liveFolios.has('FOLIO-NRV-101')).toBe(true);
    expect(synchronizer.state.liveFolios.has('FOLIO-NRV-201')).toBe(true);
    expect(synchronizer.state.livePosChecks.has('CHK-NRV-01')).toBe(true);
    expect(synchronizer.state.liveKdsTickets.has('KDS-NRV-01')).toBe(true);
    expect(synchronizer.state.liveSenetNotes.has('SENET-NRV-01')).toBe(true);
    expect(resortDb.hkTaskBoard.has('HK-NRV-101')).toBe(true);
    expect(resortDb.spaAppointments.has('SPA-NRV-01')).toBe(true);
  });

  it('2. Subsequent GET /?screen=PMS-01, GET /?screen=PMS-05, and GET /?screen=EXEC-01A visibly render the seeded Narven reservations (RES-NRV-...) and folios (FOLIO-NRV-101) in primary screen HTML', async () => {
    const seedRes = await fetch(`${baseUrl}/api/simulation/seed-narven-resort`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({}),
    });
    expect(seedRes.status).toBe(200);

    // 1) PMS-01 TapeChartScreen
    const pms01Res = await fetch(`${baseUrl}/?screen=PMS-01`, {
      headers: { Cookie: authCookie },
    });
    expect(pms01Res.status).toBe(200);
    const pms01Html = await pms01Res.text();
    expect(pms01Html).toContain('data-testid="pms-01-tape-chart"');
    expect(pms01Html).toContain('RES-NRV-ARRIVAL-01');
    expect(pms01Html).toContain('RES-NRV-FIT-201');
    expect(pms01Html).toContain('RES-NRV-DEVREMULK-301');
    expect(pms01Html).toContain('VILLA-THERMAL-01');

    // 2) PMS-05 NWindowFolioScreen
    const pms05Res = await fetch(`${baseUrl}/?screen=PMS-05`, {
      headers: { Cookie: authCookie },
    });
    expect(pms05Res.status).toBe(200);
    const pms05Html = await pms05Res.text();
    expect(pms05Html).toContain('data-testid="pms-05-folio-studio"');
    expect(pms05Html).toContain('data-testid="live-folio-card-FOLIO-NRV-101"');
    expect(pms05Html).toContain('data-testid="live-folio-card-FOLIO-NRV-201"');
    expect(pms05Html).toContain('FOLIO-NRV-101');
    expect(pms05Html).toContain('9990001111');
    expect(pms05Html).toContain('9990002222');
    expect(pms05Html).toContain('9990003333');
    expect(pms05Html).toContain('9990004444');

    // 3) EXEC-01A Morning Flash Screen (PrimaryLiveDomainGrid)
    const exec01aRes = await fetch(`${baseUrl}/?screen=EXEC-01A`, {
      headers: { Cookie: authCookie },
    });
    expect(exec01aRes.status).toBe(200);
    const exec01aHtml = await exec01aRes.text();
    expect(exec01aHtml).toContain('data-testid="screen-EXEC-01A"');
    expect(exec01aHtml).toContain('data-testid="primary-live-domain-grid-EXEC-01A"');
    expect(exec01aHtml).toContain('RES-NRV-');
    expect(exec01aHtml).toContain('FOLIO-NRV-101');
  });

  it('3. POST /api/simulation/run-24h-operational-day executes all 8 operational phases, rolls businessDate forward (2026-11-13), confirms zero-float trialBalance (varianceTry === 0.00), and emits SIMULATION_24H_CYCLE_COMPLETED on /api/events/stream', async () => {
    const cycleRes = await fetch(`${baseUrl}/api/simulation/run-24h-operational-day`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({}),
    });
    expect(cycleRes.status).toBe(200);

    const cycleData = (await cycleRes.json()) as {
      ok: boolean;
      simulationCompleted: boolean;
      phasesExecuted: number;
      previousBusinessDate: string;
      newBusinessDate: string;
      trialBalance: {
        isBalanced: boolean;
        varianceTry: string;
      };
      liveStateRevision: number;
    };

    expect(cycleData.ok).toBe(true);
    expect(cycleData.simulationCompleted).toBe(true);
    expect(cycleData.phasesExecuted).toBe(8);
    expect(cycleData.previousBusinessDate).toBe('2026-11-12');
    expect(cycleData.newBusinessDate).toBe('2026-11-13');
    expect(cycleData.trialBalance.isBalanced).toBe(true);
    expect(cycleData.trialBalance.varianceTry).toBe('0.00');
    expect(cycleData.liveStateRevision).toBeGreaterThanOrEqual(3);

    // Verify SSE stream on /api/events/stream replays SIMULATION_24H_CYCLE_COMPLETED
    const ac = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/events/stream`, {
      headers: { Accept: 'text/event-stream', Cookie: authCookie },
      signal: ac.signal,
    });
    expect(sseRes.status).toBe(200);

    const reader = sseRes.body!.getReader();
    let streamText = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      streamText += new TextDecoder().decode(value);
      if (streamText.includes('SIMULATION_24H_CYCLE_COMPLETED')) {
        break;
      }
    }
    ac.abort();

    expect(streamText).toContain('event: SIMULATION_24H_CYCLE_COMPLETED');
    expect(streamText).toContain('"newBusinessDate":"2026-11-13"');
  });

  it('4. Subsequent GET /?screen=PMS-10 (NightAuditScreen) and GET /api/live-state reflect the new businessDate (2026-11-13) and updated liveStateRevision', async () => {
    const cycleRes = await fetch(`${baseUrl}/api/simulation/run-24h-operational-day`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({}),
    });
    expect(cycleRes.status).toBe(200);
    const cycleJson = (await cycleRes.json()) as {
      newBusinessDate: string;
      liveStateRevision: number;
    };

    // 1) GET /api/live-state
    const liveStateRes = await fetch(`${baseUrl}/api/live-state`, {
      headers: { Cookie: authCookie },
    });
    expect(liveStateRes.status).toBe(200);
    const liveStateJson = (await liveStateRes.json()) as {
      businessDate: string;
      liveStateRevision: number;
    };
    expect(liveStateJson.businessDate).toBe('2026-11-13');
    expect(liveStateJson.liveStateRevision).toBe(cycleJson.liveStateRevision);

    // 2) GET /?screen=PMS-10 (NightAuditScreen)
    const pms10Res = await fetch(`${baseUrl}/?screen=PMS-10`, {
      headers: { Cookie: authCookie },
    });
    expect(pms10Res.status).toBe(200);
    const pms10Html = await pms10Res.text();
    expect(pms10Html).toContain('data-testid="pms-10-night-audit"');
    expect(pms10Html).toContain('Operational Date: 2026-11-13');
    expect(pms10Html).toContain('Business Date: 2026-11-13');
    expect(pms10Html).toContain(`Revision #${cycleJson.liveStateRevision}`);
  });

  it('5. Verifies Lock-Off DAG locking (101 OCCUPIED -> 102 LOCKED_BY_PARENT), POS room-charge settlement (CHK-NRV-REST-01), HK turnover on 204 (INSPECTED), and authenticated actor gate', async () => {
    await fetch(`${baseUrl}/api/simulation/run-24h-operational-day`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: authCookie },
      body: JSON.stringify({}),
    });

    const synchronizer = getRouterStateSynchronizer('default-tenant');
    expect(synchronizer.state.units.get('101')?.foOccupancyStatus).toBe('OCCUPIED');
    expect(synchronizer.state.units.get('102')?.foOccupancyStatus).toBe('LOCKED_BY_PARENT');
    expect(synchronizer.state.units.get('204')?.hkConditionStatus).toBe('INSPECTED');
    expect(synchronizer.state.livePosChecks.get('CHK-NRV-REST-01')?.['status']).toBe('POSTED_TO_FOLIO');

    // Verify requireAuthenticatedGatewayActor rejects unauthenticated requests when requireAuthenticatedActor is enabled
    const strictGateway = new EdgeHttpRpcGateway({ requireAuthenticatedActor: true });
    const unauthRes = await strictGateway.handleRpcRequest({
      method: 'POST',
      path: '/simulation/seed-narven-resort',
      headers: {},
    });
    expect(unauthRes.status).toBe(401);
  });
});
