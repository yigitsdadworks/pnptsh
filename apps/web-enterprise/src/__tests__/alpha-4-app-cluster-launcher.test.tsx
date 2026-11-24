import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type http from 'node:http';
import {
  resetAllLiveRouterState,
  getRouterStateSynchronizer,
} from '@panoptesh/edge-api-server';
import { getSharedPostgresPoolDriver } from '@panoptesh/db';
import { clearTestTenantOperationalStateAsync } from '@panoptesh/db/testing';
import {
  ensureTestAuthEnvironment,
  TEST_KALE_ENCODER_AES_HEX,
} from '@panoptesh/kernel/testing';
import {
  MockPcscCardReaderTransport,
  Gmp3SimulatorTcpServer,
} from '../../../../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';
import { resetLivePosKdsStore } from '@panoptesh/pos-kds-terminal';
import { resetLiveStaffMobileStore } from '@panoptesh/staff-mobile-pwa';
import { resetLiveGuestOwnerSuperAppStore } from '@panoptesh/guest-owner-superapp';
// @ts-expect-error — Root ESM .mjs cluster launcher script outside package rootDir
import { startPanopteshAlphaCluster as rawStartPanopteshAlphaCluster, stopPanopteshAlphaCluster as rawStopPanopteshAlphaCluster } from '../../../../scripts/start-alpha-cluster.mjs';

export interface AlphaClusterOptions {
  readonly useEphemeralPorts?: boolean;
  readonly autoSeedNarven?: boolean;
  readonly host?: string;
  readonly silent?: boolean;
  readonly tenantId?: string;
  readonly sessionHmacSecret?: string;
  readonly bridgeHmacSecret?: string;
  readonly pciServiceToken?: string;
  readonly hardwareServiceToken?: string;
  readonly kaleMasterKeyHex?: string;
  readonly cardReaderTransport?: unknown;
  readonly gmp3TcpHost?: string;
  readonly gmp3TcpPort?: number;
  readonly ports?: {
    readonly portal?: number;
    readonly posKds?: number;
    readonly staffPwa?: number;
    readonly guestSuperApp?: number;
  };
}

export interface StartedAlphaCluster {
  readonly host: string;
  readonly tenantId: string;
  readonly seeded: boolean;
  readonly adminSessionCookie?: string | null;
  readonly ports: {
    readonly portal: number;
    readonly posKds: number;
    readonly staffPwa: number;
    readonly guestSuperApp: number;
  };
  readonly urls: {
    readonly portal: string;
    readonly posKds: string;
    readonly staffPwa: string;
    readonly guestSuperApp: string;
  };
  readonly servers: {
    readonly portal: http.Server;
    readonly posKds: http.Server;
    readonly staffPwa: http.Server;
    readonly guestSuperApp: http.Server;
  };
  readonly seedSummary: Record<string, unknown>;
  stop(): Promise<void>;
  close(): Promise<void>;
}

const startPanopteshAlphaCluster = rawStartPanopteshAlphaCluster as (
  options?: AlphaClusterOptions,
) => Promise<StartedAlphaCluster>;

const stopPanopteshAlphaCluster = rawStopPanopteshAlphaCluster as (
  cluster: StartedAlphaCluster | null | undefined,
) => Promise<void>;

describe('Wave 40 (Plan 15): Unified 4-App Alpha Cluster Launcher & Cross-Suite Operational E2E', () => {
  let activeCluster: StartedAlphaCluster | null = null;

  beforeEach(async () => {
    ensureTestAuthEnvironment();
    resetAllLiveRouterState();
    resetLivePosKdsStore('default-tenant');
    resetLiveStaffMobileStore('default-tenant');
    resetLiveGuestOwnerSuperAppStore('default-tenant');
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'default-tenant');
  });

  afterEach(async () => {
    if (activeCluster) {
      await stopPanopteshAlphaCluster(activeCluster);
      activeCluster = null;
    }
    resetAllLiveRouterState();
    resetLivePosKdsStore('default-tenant');
    resetLiveStaffMobileStore('default-tenant');
    resetLiveGuestOwnerSuperAppStore('default-tenant');
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'default-tenant');
  });

  it('1. Boots all 4 HTTP/PWA servers simultaneously on independent ephemeral ports with autoSeedNarven enabled', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });

    expect(activeCluster.seeded).toBe(true);
    expect(activeCluster.ports.portal).toBeGreaterThan(0);
    expect(activeCluster.ports.posKds).toBeGreaterThan(0);
    expect(activeCluster.ports.staffPwa).toBeGreaterThan(0);
    expect(activeCluster.ports.guestSuperApp).toBeGreaterThan(0);

    // Ensure all 4 servers are bound to distinct independent ports
    const uniquePorts = new Set([
      activeCluster.ports.portal,
      activeCluster.ports.posKds,
      activeCluster.ports.staffPwa,
      activeCluster.ports.guestSuperApp,
    ]);
    expect(uniquePorts.size).toBe(4);

    expect(activeCluster.urls.portal).toBe(`http://127.0.0.1:${activeCluster.ports.portal}`);
    expect(activeCluster.urls.posKds).toBe(`http://127.0.0.1:${activeCluster.ports.posKds}`);
    expect(activeCluster.urls.staffPwa).toBe(`http://127.0.0.1:${activeCluster.ports.staffPwa}`);
    expect(activeCluster.urls.guestSuperApp).toBe(
      `http://127.0.0.1:${activeCluster.ports.guestSuperApp}`,
    );

    expect(activeCluster.servers.portal.listening).toBe(true);
    expect(activeCluster.servers.posKds.listening).toBe(true);
    expect(activeCluster.servers.staffPwa.listening).toBe(true);
    expect(activeCluster.servers.guestSuperApp.listening).toBe(true);
  });

  it('2. Serves valid PWA Web App Manifests (/manifest.webmanifest) and Offline Service Workers (/sw.js) across all 4/4 servers', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });

    const baseUrls = [
      { suite: 'web-enterprise', url: activeCluster.urls.portal },
      { suite: 'pos-kds-terminal', url: activeCluster.urls.posKds },
      { suite: 'staff-mobile-pwa', url: activeCluster.urls.staffPwa },
      { suite: 'guest-owner-superapp', url: activeCluster.urls.guestSuperApp },
    ];

    for (const entry of baseUrls) {
      const manifestRes = await fetch(`${entry.url}/manifest.webmanifest`);
      expect(manifestRes.status).toBe(200);
      expect(manifestRes.headers.get('content-type')).toContain('application/manifest+json');
      const manifestJson = (await manifestRes.json()) as {
        name: string;
        short_name: string;
        display: string;
        start_url: string;
      };
      expect(typeof manifestJson.name).toBe('string');
      expect(manifestJson.name.length).toBeGreaterThan(3);
      expect(manifestJson.display).toBe('standalone');

      const swRes = await fetch(`${entry.url}/sw.js`);
      expect(swRes.status).toBe(200);
      expect(swRes.headers.get('content-type')).toContain('javascript');
      const swScript = await swRes.text();
      expect(swScript).toContain('addEventListener');
      expect(swScript).toContain('fetch');
    }
  });

  it('3. Verifies auto-seeded Narven Thermal Town dataset is live on Enterprise Portal (PMS-01 HTML and /api/live-state across all 4 VKNs)', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };

    // Check seed summary returned from cluster startup
    const portalSeed = activeCluster.seedSummary['portal'] as {
      ok: boolean;
      seeded: boolean;
      vknsSeeded: string[];
      unitsCount: number;
      reservationsCount: number;
      foliosCount: number;
    };
    expect(portalSeed.ok).toBe(true);
    expect(portalSeed.seeded).toBe(true);
    expect(portalSeed.vknsSeeded).toEqual([
      '9990001111',
      '9990002222',
      '9990003333',
      '9990004444',
    ]);

    // 1) GET /?screen=PMS-01 shows seeded Narven units and reservations
    const pms01Res = await fetch(`${activeCluster.urls.portal}/?screen=PMS-01`, {
      headers: cookieHeader,
    });
    expect(pms01Res.status).toBe(200);
    const pms01Html = await pms01Res.text();
    expect(pms01Html).toContain('data-testid="pms-01-tape-chart"');
    expect(pms01Html).toContain('RES-NRV-ARRIVAL-01');
    expect(pms01Html).toContain('RES-NRV-FIT-201');
    expect(pms01Html).toContain('RES-NRV-DEVREMULK-301');
    expect(pms01Html).toContain('VILLA-THERMAL-01');

    // 2) GET /?screen=PMS-05 shows seeded folios across all 4 VKNs
    const pms05Res = await fetch(`${activeCluster.urls.portal}/?screen=PMS-05`, {
      headers: cookieHeader,
    });
    expect(pms05Res.status).toBe(200);
    const pms05Html = await pms05Res.text();
    expect(pms05Html).toContain('FOLIO-NRV-101');
    expect(pms05Html).toContain('FOLIO-NRV-201');
    expect(pms05Html).toContain('9990001111');
    expect(pms05Html).toContain('9990002222');
    expect(pms05Html).toContain('9990003333');
    expect(pms05Html).toContain('9990004444');

    // 3) GET /api/live-state confirms live state revision and synchronizer state
    const liveStateRes = await fetch(`${activeCluster.urls.portal}/api/live-state`, {
      headers: cookieHeader,
    });
    expect(liveStateRes.status).toBe(200);
    const liveStateJson = (await liveStateRes.json()) as {
      liveStateRevision: number;
      businessDate: string;
    };
    expect(liveStateJson.liveStateRevision).toBeGreaterThanOrEqual(2);

    const synchronizer = getRouterStateSynchronizer('default-tenant');
    expect(synchronizer.state.units.has('VILLA-THERMAL-01')).toBe(true);
    expect(synchronizer.state.liveReservations.has('RES-NRV-ARRIVAL-01')).toBe(true);
    expect(synchronizer.state.liveFolios.has('FOLIO-NRV-101')).toBe(true);
  });

  it('4. Verifies auto-seeded baseline operational state across POS/KDS, Staff Mobile PWA, and Guest/Owner SuperApp servers', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };

    // 1) POS & KDS live state
    const posStateRes = await fetch(`${activeCluster.urls.posKds}/api/pos/live-state`, {
      headers: cookieHeader,
    });
    expect(posStateRes.status).toBe(200);
    const posState = (await posStateRes.json()) as {
      openChecks: Array<{ checkId: string; sellerVkn: string }>;
      kdsTickets: Array<{ ticketId: string; checkId: string }>;
    };
    expect(posState.openChecks.some((c) => c.checkId === 'CHK-NRV-CLUSTER-01')).toBe(true);
    expect(posState.kdsTickets.some((t) => t.ticketId === 'TKT-NRV-CLUSTER-01')).toBe(true);

    // 2) Staff Mobile PWA live state
    const staffStateRes = await fetch(`${activeCluster.urls.staffPwa}/api/staff/live-state`, {
      headers: cookieHeader,
    });
    expect(staffStateRes.status).toBe(200);
    const staffState = (await staffStateRes.json()) as {
      roomTurnovers: Array<{ roomNumber: string; hkCondition: string }>;
      poolReadings: Array<{ poolId: string; compliant: boolean }>;
    };
    expect(
      staffState.roomTurnovers.some((r) => r.roomNumber === 'Room 304 (Deluxe Thermal)'),
    ).toBe(true);
    expect(
      staffState.poolReadings.some((p) => p.poolId === 'POOL-THERMAL-MAIN' && p.compliant === true),
    ).toBe(true);

    // 3) Guest & Owner SuperApp live state
    const guestStateRes = await fetch(
      `${activeCluster.urls.guestSuperApp}/api/superapp/live-state`,
      { headers: cookieHeader },
    );
    expect(guestStateRes.status).toBe(200);
    const guestState = (await guestStateRes.json()) as {
      ok: boolean;
      mobileCheckIns: Array<{ reservationId: string; status: string }>;
      ownerTapuDeeds: Array<{ deedId: string; rciSpacebankStatus: string }>;
    };
    expect(guestState.ok).toBe(true);
    expect(
      guestState.mobileCheckIns.some(
        (m) =>
          m.reservationId === 'RES-NRV-ARRIVAL-01' && m.status === 'CHECKED_IN_BLE_ISSUED',
      ),
    ).toBe(true);
    expect(
      guestState.ownerTapuDeeds.some(
        (d) =>
          d.deedId === 'DEED-KMK-NRV-301-P10' && d.rciSpacebankStatus === 'DEPOSITED_RCI',
      ),
    ).toBe(true);
  });

  it('5. Executes a full cross-suite operational flow across all 4 running servers (SuperApp BLE check-in -> Staff PWA HK INSPECTED -> POS/KDS check & settlement -> Portal 24h Night Audit roll)', async () => {
    const gmp3Sim = new Gmp3SimulatorTcpServer();
    const gmp3Port = await gmp3Sim.start('127.0.0.1', 0);
    try {
      activeCluster = await startPanopteshAlphaCluster({
        useEphemeralPorts: true,
        autoSeedNarven: true,
        kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
        cardReaderTransport: new MockPcscCardReaderTransport(),
        gmp3TcpHost: '127.0.0.1',
        gmp3TcpPort: gmp3Port,
      });
    const authJsonHeaders = {
      'Content-Type': 'application/json',
      Cookie: activeCluster.adminSessionCookie ?? '',
    };

    // Step A: Guest checks in & gets BLE digital key on Guest/Owner SuperApp
    const checkInRes = await fetch(
      `${activeCluster.urls.guestSuperApp}/api/superapp/mobile-checkin`,
      {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-NRV-CROSS-501',
          guestName: 'Doç. Dr. Kerem Aydın',
          tckn: '24681357994',
          unitNumber: 'Thermal Villa 501',
        }),
      },
    );
    expect(checkInRes.status).toBe(200);
    const checkInData = (await checkInRes.json()) as {
      ok: boolean;
      checkIn: {
        reservationId: string;
        bleKeyTokenId: string;
        status: string;
      };
    };
    expect(checkInData.ok).toBe(true);
    expect(checkInData.checkIn.reservationId).toBe('RES-NRV-CROSS-501');
    expect(checkInData.checkIn.status).toBe('CHECKED_IN_BLE_ISSUED');
    expect(checkInData.checkIn.bleKeyTokenId).toMatch(/^KALE-DESFIRE-/);

    // Step B: Maid marks room INSPECTED on Staff Mobile PWA
    const hkRes = await fetch(`${activeCluster.urls.staffPwa}/api/staff/hk-room-status`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        roomNumber: 'Room 304 (Deluxe Thermal)',
        hkCondition: 'INSPECTED',
        assignedMaidId: 'HK-MAID-NRV-12',
        linenKitScanned: true,
      }),
    });
    expect(hkRes.status).toBe(200);
    const hkData = (await hkRes.json()) as {
      ok: boolean;
      room: { roomNumber: string; hkCondition: string };
    };
    expect(hkData.ok).toBe(true);
    expect(hkData.room.hkCondition).toBe('INSPECTED');

    // Step C: Waiter opens check, fires course to KDS, and settles check on POS & KDS Terminal
    const openCheckRes = await fetch(`${activeCluster.urls.posKds}/api/pos/open-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-NRV-CROSS-501',
        tableCode: 'Table 22 (Thermal Lounge)',
        outletCode: 'OUTLET-NRV-REST-01',
        sellerVkn: '9990002222',
        covers: 2,
        itemName: 'Kızılcık Şerbeti & Kuzu Tandır',
        quantity: 2,
        unitPriceTry: '600.00',
        totalTryFormatted: '1200.00 TRY',
      }),
    });
    expect(openCheckRes.status).toBe(200);

    const fireCourseRes = await fetch(`${activeCluster.urls.posKds}/api/pos/fire-course`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-NRV-CROSS-501',
        ticketId: 'TKT-NRV-CROSS-501',
        tableCode: 'Table 22 (Thermal Lounge)',
        courseNumber: 2,
        station: 'KDS-HOT-LINE',
        itemName: 'Kızılcık Şerbeti & Kuzu Tandır',
        quantity: 2,
      }),
    });
    expect(fireCourseRes.status).toBe(200);
    const fireCourseData = (await fireCourseRes.json()) as {
      ok: boolean;
      ticket: { ticketId: string; status: string };
    };
    expect(fireCourseData.ok).toBe(true);
    expect(fireCourseData.ticket.status).toBe('FIRED');

    const settleCheckRes = await fetch(`${activeCluster.urls.posKds}/api/pos/settle-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-NRV-CROSS-501',
        settlementType: 'ROOM_CHARGE',
      }),
    });
    expect(settleCheckRes.status).toBe(200);
    const settleCheckData = (await settleCheckRes.json()) as {
      ok: boolean;
      check: { checkId: string; status: string };
    };
    expect(settleCheckData.ok).toBe(true);
    expect(settleCheckData.check.status).toBe('SETTLED_ROOM_CHARGE');

    // Step D: Night Auditor runs the 24-hour operational cycle & Night Audit roll on Enterprise Portal
    const auditCycleRes = await fetch(
      `${activeCluster.urls.portal}/api/simulation/run-24h-operational-day`,
      {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({}),
      },
    );
    expect(auditCycleRes.status).toBe(200);
    const auditCycleData = (await auditCycleRes.json()) as {
      ok: boolean;
      simulationCompleted: boolean;
      phasesExecuted: number;
      previousBusinessDate: string;
      newBusinessDate: string;
      trialBalance: {
        isBalanced: boolean;
        varianceTry: string;
      };
    };
    expect(auditCycleData.ok).toBe(true);
    expect(auditCycleData.simulationCompleted).toBe(true);
    expect(auditCycleData.phasesExecuted).toBe(8);
    expect(auditCycleData.trialBalance.isBalanced).toBe(true);
      expect(auditCycleData.trialBalance.varianceTry).toBe('0.00');
      expect(auditCycleData.newBusinessDate).toBe('2026-11-13');
    } finally {
      await gmp3Sim.stop();
    }
  });

  it('6. Cleanly shuts down all 4 HTTP/PWA servers via stopPanopteshAlphaCluster(cluster) and releases ports', async () => {
    const cluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: false,
    });

    expect(cluster.servers.portal.listening).toBe(true);
    expect(cluster.servers.posKds.listening).toBe(true);
    expect(cluster.servers.staffPwa.listening).toBe(true);
    expect(cluster.servers.guestSuperApp.listening).toBe(true);

    await stopPanopteshAlphaCluster(cluster);

    expect(cluster.servers.portal.listening).toBe(false);
    expect(cluster.servers.posKds.listening).toBe(false);
    expect(cluster.servers.staffPwa.listening).toBe(false);
    expect(cluster.servers.guestSuperApp.listening).toBe(false);

    // Calling stopPanopteshAlphaCluster a second time is idempotent
    await expect(stopPanopteshAlphaCluster(cluster)).resolves.toBeUndefined();
  });
});
