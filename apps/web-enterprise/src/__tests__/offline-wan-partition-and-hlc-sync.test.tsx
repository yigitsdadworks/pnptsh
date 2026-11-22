import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { AddressInfo } from 'node:net';
import {
  createPanopteshPortalServer,
  DEFAULT_DOWNTIME_PACK_KEY_HEX,
  type PanopteshPortalServer,
} from '../portal-server.js';
import {
  OfflineDowntimePackEngine,
  getRouterStateSynchronizer,
  resetAllLiveRouterState,
} from '@panoptesh/edge-api-server';
import {
  ensureTestAuthEnvironment,
  mintSignedTestStaffSession,
} from '@panoptesh/kernel/testing';

describe('Wave 37 (Plan 12): Portal Offline Service Worker, Client IndexedDB HLC Queue & WAN-Partition Verification Suite', () => {
  let server: PanopteshPortalServer;
  let baseUrl: string;
  let cookieHeader: { Cookie: string };
  let authJsonHeaders: Record<string, string>;

  beforeEach(async () => {
    const authEnv = ensureTestAuthEnvironment();
    resetAllLiveRouterState();
    server = createPanopteshPortalServer({ sessionHmacSecret: authEnv.sessionHmacSecret });
    const sessionCookie = mintSignedTestStaffSession({}, authEnv.sessionHmacSecret);
    cookieHeader = { Cookie: sessionCookie };
    authJsonHeaders = { 'Content-Type': 'application/json', Cookie: sessionCookie };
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

  it('1. GET /manifest.webmanifest serves valid PWA manifest for Panoptesh Enterprise Hospitality ERP & Command Wall', async () => {
    const res = await fetch(`${baseUrl}/manifest.webmanifest`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/manifest+json');

    const manifest = (await res.json()) as Record<string, unknown>;
    expect(manifest['name']).toBe('Panoptesh Enterprise Hospitality ERP & Command Wall');
    expect(manifest['display']).toBe('standalone');
    expect(manifest['start_url']).toBe('/?screen=PMS-01');
    expect(Array.isArray(manifest['icons'])).toBe(true);
  });

  it('2. GET /sw.js serves complete offline-first Service Worker with precache URLs and IndexedDB panoptesh_offline_hlc_queue interception', async () => {
    const res = await fetch(`${baseUrl}/sw.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/javascript');

    const swCode = await res.text();
    expect(swCode).toContain('panoptesh_offline_hlc_queue');
    expect(swCode).toContain("'/portal'");
    expect(swCode).toContain("'/api/screens'");
    expect(swCode).toContain("'/api/live-state'");
    expect(swCode).toContain("'/api/offline/status'");
    expect(swCode).toContain("'/api/offline/downtime-pack'");
    expect(swCode).toContain("'/api/screen-action'");
    expect(swCode).toContain('queuedOffline: true');
    expect(swCode).toContain('status: 202');
    expect(swCode).toContain('caches.match');
  });

  it('3. GET & POST /api/offline/downtime-pack generate an AES-256-GCM encrypted 15-minute downtime pack that decrypts cleanly via OfflineDowntimePackEngine', async () => {
    const getRes = await fetch(`${baseUrl}/api/offline/downtime-pack`, {
      headers: cookieHeader,
    });
    expect(getRes.status).toBe(200);

    const packData = (await getRes.json()) as {
      packId: string;
      generatedAtIso: string;
      refreshIntervalSeconds: number;
      ivHex: string;
      authTagHex: string;
      ciphertextHex: string;
      manifestSha256: string;
      passphraseKeyHex: string;
    };

    expect(packData.refreshIntervalSeconds).toBe(900);
    expect(packData.ivHex.length).toBeGreaterThanOrEqual(24);
    expect(packData.authTagHex.length).toBe(32);
    expect(packData.ciphertextHex.length).toBeGreaterThan(32);
    expect(packData.manifestSha256).toMatch(/^[0-9a-f]{64}$/);

    const decrypted = OfflineDowntimePackEngine.decryptAndVerifyDowntimePack(
      packData,
      DEFAULT_DOWNTIME_PACK_KEY_HEX,
    );
    expect(decrypted.tenantId).toBe('default-tenant');
    expect(decrypted.inHouseRooms.length).toBeGreaterThan(0);
    expect(decrypted.openFolios.length).toBeGreaterThan(0);
    expect(decrypted.arrivals.length).toBeGreaterThan(0);
    expect(Array.isArray(decrypted.emergencyMusterRoll)).toBe(true);

    // Also test POST /api/offline/downtime-pack with custom passphraseKeyHex
    const customKeyHex = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const postRes = await fetch(`${baseUrl}/api/offline/downtime-pack`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ passphraseKeyHex: customKeyHex }),
    });
    expect(postRes.status).toBe(200);
    const customPack = (await postRes.json()) as typeof packData;
    const customDecrypted = OfflineDowntimePackEngine.decryptAndVerifyDowntimePack(
      customPack,
      customKeyHex,
    );
    expect(customDecrypted.inHouseRooms.length).toBe(decrypted.inHouseRooms.length);
  });

  it('4. POST /api/offline/toggle-partition switches portal into WAN_PARTITION_AUTONOMOUS_EDGE mode and activates the Amber WAN-Partition Banner in GET /?screen=PMS-01', async () => {
    // Initially online
    const initialStatusRes = await fetch(`${baseUrl}/api/offline/status`, {
      headers: cookieHeader,
    });
    const initialStatus = (await initialStatusRes.json()) as Record<string, unknown>;
    expect(initialStatus['mode']).toBe('ONLINE_CLOUD_CONNECTED');
    expect(initialStatus['isWanPartitioned']).toBe(false);

    // Toggle partition ON
    const toggleRes = await fetch(`${baseUrl}/api/offline/toggle-partition`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ isWanPartitioned: true }),
    });
    expect(toggleRes.status).toBe(200);
    const toggleJson = (await toggleRes.json()) as Record<string, unknown>;
    expect(toggleJson['ok']).toBe(true);
    expect(toggleJson['mode']).toBe('WAN_PARTITION_AUTONOMOUS_EDGE');
    expect(toggleJson['isWanPartitioned']).toBe(true);
    expect(toggleJson['edgeLeaseStatus']).toBe('LEASE_HOLDER_EDGE');
    expect(toggleJson['downtimePack']).toBeDefined();

    // Verify SSE event WAN_PARTITION_STATE_CHANGED was published on gateway.sseHub
    const replay = server.gateway.sseHub.getReplayBuffer('god-view-telemetry');
    expect(replay.some((e) => e.event === 'WAN_PARTITION_STATE_CHANGED')).toBe(true);

    // Verify HTML document renders active Amber WAN-Partition Banner
    const htmlRes = await fetch(`${baseUrl}/?screen=PMS-01`, { headers: cookieHeader });
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('data-partitioned="true"');
    expect(html).toContain('data-tone="AMBER_PARTITION_ACTIVE"');
    expect(html).toContain('WAN PARTITION ACTIVE (CAMPUS EDGE LEASE)');
    expect(html).toContain('wan-banner-amber');
  });

  it('5. POST /api/offline/enqueue queues multiple offline HLC mutations while partitioned and updates status & pending outbox badge', async () => {
    await fetch(`${baseUrl}/api/offline/toggle-partition`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ isWanPartitioned: true }),
    });

    const mutations = [
      {
        mutationId: 'mut-fin-001',
        entityId: 'FOLIO-INIT-001',
        screenCode: 'PMS-05',
        hlcTimestamp: '2026-11-12T19:10:00.000Z-0001-EDGE01',
        mutationType: 'FINANCIAL_POSTING',
        payload: { folioId: 'FOLIO-INIT-001', description: 'Minibar Edge Charge', amountTry: '450.00' },
      },
      {
        mutationId: 'mut-inv-002',
        entityId: 'UNIT-STD-101',
        screenCode: 'PMS-01',
        hlcTimestamp: '2026-11-12T19:11:00.000Z-0001-EDGE01',
        mutationType: 'INVENTORY_LOCK',
        payload: { unitId: 'UNIT-STD-101', reservationId: 'RES-EDGE-WALKIN-77', foOccupancyStatus: 'OCCUPIED' },
      },
      {
        mutationId: 'mut-prof-003',
        entityId: 'RES-INIT-001',
        screenCode: 'PMS-03',
        hlcTimestamp: '2026-11-12T19:12:00.000Z-0002-EDGE01',
        mutationType: 'PROFILE_PREFERENCE',
        payload: { pillowType: 'ORTHOPEDIC_LATEX', vipNotes: 'High Floor Quiet Wing' },
      },
    ];

    for (const m of mutations) {
      const enqRes = await fetch(`${baseUrl}/api/offline/enqueue`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify(m),
      });
      expect(enqRes.status).toBe(200);
      const enqData = (await enqRes.json()) as Record<string, unknown>;
      expect(enqData['ok']).toBe(true);
    }

    const statusRes = await fetch(`${baseUrl}/api/offline/status`, {
      headers: cookieHeader,
    });
    const statusJson = (await statusRes.json()) as {
      queuedOfflineMutationsCount: number;
      queuedOfflineMutations: Array<Record<string, unknown>>;
    };
    expect(statusJson.queuedOfflineMutationsCount).toBe(3);
    expect(statusJson.queuedOfflineMutations).toHaveLength(3);

    // Check HTML portal shows Pending Outbox: 3 tx queued
    const htmlRes = await fetch(`${baseUrl}/?screen=PMS-01`, { headers: cookieHeader });
    const html = await htmlRes.text();
    expect(html).toContain('Pending Outbox: 3 tx queued');
  });

  it('6. POST /api/offline/sync-queue reconciles FINANCIAL_POSTING, INVENTORY_LOCK, and PROFILE_PREFERENCE via HLC, updates StatefulRouterSynchronizer, and restores ONLINE_CLOUD_CONNECTED', async () => {
    const synchronizer = getRouterStateSynchronizer('default-tenant');
    const revBefore = synchronizer.liveStateRevision;
    const lineItemsBefore = synchronizer.state.livePostedLineItems.length;

    // Switch to partition mode and enqueue 3 domain mutations
    await fetch(`${baseUrl}/api/offline/toggle-partition`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({ isWanPartitioned: true }),
    });

    await fetch(`${baseUrl}/api/offline/enqueue`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        mutationId: 'edge-fin-1',
        entityId: 'FOLIO-INIT-001',
        screenCode: 'PMS-05',
        hlcTimestamp: '2026-11-12T20:01:00.000Z-0001-EDGE',
        mutationType: 'FINANCIAL_POSTING',
        payload: { folioId: 'FOLIO-INIT-001', chargeCode: 'SPA_MASSAGE', grossTry: '2400.00' },
      }),
    });

    await fetch(`${baseUrl}/api/offline/enqueue`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        mutationId: 'edge-inv-1',
        entityId: 'UNIT-STD-101',
        screenCode: 'PMS-01',
        hlcTimestamp: '2026-11-12T20:02:00.000Z-0001-EDGE',
        mutationType: 'INVENTORY_LOCK',
        payload: {
          unitId: 'UNIT-STD-101',
          reservationId: 'RES-EDGE-LEASE-999',
          foOccupancyStatus: 'OCCUPIED',
        },
      }),
    });

    await fetch(`${baseUrl}/api/offline/enqueue`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        mutationId: 'edge-prof-1',
        entityId: 'RES-INIT-001',
        screenCode: 'PMS-03',
        hlcTimestamp: '2026-11-12T20:05:00.000Z-0009-EDGE',
        mutationType: 'PROFILE_PREFERENCE',
        payload: { roomTempCelsius: 21, dietaryPreference: 'GLUTEN_FREE' },
      }),
    });

    // Now sync queue with concurrent cloud mutations on the same 3 entities
    const syncRes = await fetch(`${baseUrl}/api/offline/sync-queue`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        cloudConcurrentMutations: [
          {
            entityId: 'FOLIO-INIT-001',
            hlcTimestamp: '2026-11-12T20:01:30.000Z-0001-CLOUD',
            mutationType: 'FINANCIAL_POSTING',
            payload: { folioId: 'FOLIO-INIT-001', chargeCode: 'OTA_VIRTUAL_CARD_AUTH', grossTry: '1500.00' },
          },
          {
            entityId: 'UNIT-STD-101',
            hlcTimestamp: '2026-11-12T20:03:00.000Z-0001-CLOUD',
            mutationType: 'INVENTORY_LOCK',
            payload: {
              unitId: 'UNIT-STD-101',
              reservationId: 'RES-CLOUD-OTA-888',
              foOccupancyStatus: 'RESERVED',
            },
          },
          {
            entityId: 'RES-INIT-001',
            hlcTimestamp: '2026-11-12T20:04:00.000Z-0001-CLOUD',
            mutationType: 'PROFILE_PREFERENCE',
            payload: { roomTempCelsius: 24, dietaryPreference: 'STANDARD' },
          },
        ],
      }),
    });

    expect(syncRes.status).toBe(200);
    const syncData = (await syncRes.json()) as {
      ok: boolean;
      mode: string;
      isWanPartitioned: boolean;
      drainedCount: number;
      conflictsDetected: Array<{
        entityId: string;
        resolution: string;
        winningHlc: string;
      }>;
      liveStateRevision: number;
    };

    expect(syncData.ok).toBe(true);
    expect(syncData.mode).toBe('ONLINE_CLOUD_CONNECTED');
    expect(syncData.isWanPartitioned).toBe(false);
    expect(syncData.drainedCount).toBe(3);
    expect(syncData.liveStateRevision).toBeGreaterThan(revBefore);

    // Verify all 3 domain conflict resolution strategies
    const finConflict = syncData.conflictsDetected.find((c) => c.entityId === 'FOLIO-INIT-001');
    expect(finConflict?.resolution).toBe('APPEND_BOTH_LEDGER_ENTRIES');

    const invConflict = syncData.conflictsDetected.find((c) => c.entityId === 'UNIT-STD-101');
    expect(invConflict?.resolution).toBe('EDGE_LEASE_WINS_OR_MANUAL_QUEUE');

    const profConflict = syncData.conflictsDetected.find((c) => c.entityId === 'RES-INIT-001');
    expect(profConflict?.resolution).toBe('LWW_BY_HLC');
    expect(profConflict?.winningHlc).toBe('2026-11-12T20:05:00.000Z-0009-EDGE');

    // Verify live state in StatefulRouterSynchronizer was updated accurately:
    // 1) FINANCIAL_POSTING appended BOTH ledger entries (+2 line items)
    expect(synchronizer.state.livePostedLineItems.length).toBe(lineItemsBefore + 2);
    // 2) INVENTORY_LOCK preserved the Edge lease holder reservation ('RES-EDGE-LEASE-999')
    const unit101 = synchronizer.state.units.get('UNIT-STD-101');
    expect(unit101?.assignedReservationId).toBe('RES-EDGE-LEASE-999');
    expect(unit101?.foOccupancyStatus).toBe('OCCUPIED');
    // 3) PROFILE_PREFERENCE applied the winning HLC payload ('GLUTEN_FREE')
    const res001 = synchronizer.state.liveReservations.get('RES-INIT-001');
    expect(res001?.['dietaryPreference']).toBe('GLUTEN_FREE');

    // Queue is now empty and mode is back to ONLINE_CLOUD_CONNECTED
    const postSyncStatusRes = await fetch(`${baseUrl}/api/offline/status`, {
      headers: cookieHeader,
    });
    const postSyncStatus = (await postSyncStatusRes.json()) as Record<string, unknown>;
    expect(postSyncStatus['mode']).toBe('ONLINE_CLOUD_CONNECTED');
    expect(postSyncStatus['queuedOfflineMutationsCount']).toBe(0);
  });

  it('7. Portal HTML document embeds Service Worker registration, window.__panopteshOfflineQueue, and online reconnection listener', async () => {
    const res = await fetch(`${baseUrl}/portal?screen=EXEC-01B`, {
      headers: cookieHeader,
    });
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain("navigator.serviceWorker.register('/sw.js')");
    expect(html).toContain('window.__panopteshOfflineQueue');
    expect(html).toContain('/api/offline/sync-queue');
    expect(html).toContain("window.addEventListener('online'");
  });
});
