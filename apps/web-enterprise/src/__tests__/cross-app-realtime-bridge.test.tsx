import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import http from 'node:http';
import {
  resetAllLiveRouterState,
  getRouterStateSynchronizer,
  getDefaultStatefulResortDb,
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
import type { CrossAppJournalEntry } from '../portal-server.js';
// @ts-expect-error — Root ESM .mjs cluster launcher script outside package rootDir
import { startPanopteshAlphaCluster as rawStartPanopteshAlphaCluster, stopPanopteshAlphaCluster as rawStopPanopteshAlphaCluster } from '../../../../scripts/start-alpha-cluster.mjs';

interface StartedAlphaCluster {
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

const startPanopteshAlphaCluster = rawStartPanopteshAlphaCluster as (options?: {
  useEphemeralPorts?: boolean;
  autoSeedNarven?: boolean;
  host?: string;
  silent?: boolean;
  tenantId?: string;
  kaleMasterKeyHex?: string;
  cardReaderTransport?: unknown;
  gmp3TcpHost?: string;
  gmp3TcpPort?: number;
}) => Promise<StartedAlphaCluster>;

const stopPanopteshAlphaCluster = rawStopPanopteshAlphaCluster as (
  cluster: StartedAlphaCluster | null | undefined,
) => Promise<void>;

interface BridgeEventsResponse {
  readonly ok: boolean;
  readonly totalEvents: number;
  readonly portalRevision: number;
  readonly events: readonly CrossAppJournalEntry[];
}

describe('Wave 42 (Plan 17): Cross-App Real-Time Bridge Across :4100 <-> :4101 <-> :4102 <-> :4103', () => {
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

  it('1. Initial Cluster Seed Bridge: verifies GET /api/bridge/events on Portal already contains bridged events from pos-kds-terminal, staff-mobile-pwa, and guest-owner-superapp emitted during cluster startup seeding', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };

    const bridgeRes = await fetch(`${activeCluster.urls.portal}/api/bridge/events`, {
      headers: cookieHeader,
    });
    expect(bridgeRes.status).toBe(200);
    const bridgeData = (await bridgeRes.json()) as BridgeEventsResponse;

    expect(bridgeData.totalEvents).toBeGreaterThanOrEqual(6);

    const sources = new Set(bridgeData.events.map((e) => e.sourceApp));
    expect(sources.has('pos-kds-terminal')).toBe(true);
    expect(sources.has('staff-mobile-pwa')).toBe(true);
    expect(sources.has('guest-owner-superapp')).toBe(true);

    const eventTypes = new Set(bridgeData.events.map((e) => e.eventType));
    expect(eventTypes.has('POS_CHECK_OPENED')).toBe(true);
    expect(eventTypes.has('POS_COURSE_FIRED')).toBe(true);
    expect(eventTypes.has('STAFF_HK_ROOM_STATUS_CHANGED')).toBe(true);
    expect(eventTypes.has('STAFF_POOL_TELEMETRY_RECORDED')).toBe(true);
    expect(eventTypes.has('SUPERAPP_MOBILE_CHECKIN')).toBe(true);
    expect(eventTypes.has('SUPERAPP_RCI_DEPOSIT')).toBe(true);
  });

  it('2. App 3 Staff PWA -> App 1 Portal Real-Time HK & Pool Interlock: streams CROSS_APP_MUTATION SSE events and synchronizes room condition and CMMS pool interlock in Portal live state', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };
    const authJsonHeaders = { 'Content-Type': 'application/json', ...cookieHeader };

    const sseChunks: string[] = [];
    let sseReq: http.ClientRequest | undefined;

    try {
      const portalUrl = new URL(activeCluster.urls.portal);
      sseReq = http.get(
        {
          hostname: portalUrl.hostname,
          port: Number(portalUrl.port),
          path: '/api/events/stream',
          headers: cookieHeader,
        },
        (res) => {
          expect(res.statusCode).toBe(200);
          expect(res.headers['content-type']).toContain('text/event-stream');
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => {
            sseChunks.push(chunk);
          });
        },
      );

      // Wait briefly for SSE stream connection
      await new Promise((r) => setTimeout(r, 60));

      // 2A. Update HK Room Status on Staff PWA (turning UNIT-101 / room 101 to INSPECTED)
      const hkRes = await fetch(`${activeCluster.urls.staffPwa}/api/staff/hk-room-status`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          unitId: 'UNIT-101',
          roomNumber: '101',
          hkCondition: 'INSPECTED',
          newCondition: 'INSPECTED',
          assignedMaidId: 'HK-MAID-NRV-15',
          linenKitScanned: true,
        }),
      });
      expect(hkRes.status).toBe(200);

      // 2B. Log low-chlorine pool telemetry on Staff PWA triggering backwash interlock
      const poolRes = await fetch(`${activeCluster.urls.staffPwa}/api/staff/pool-telemetry`, {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          poolId: 'POOL-THERMAL-MAIN',
          freeChlorineMgL: '0.45',
          freeChlorinePpm: '0.45',
          phLevel: '7.40',
          tempCelsius: '38.6',
        }),
      });
      expect(poolRes.status).toBe(200);

      // Wait for Portal SSE stream to receive both CROSS_APP_MUTATION frames
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(
            new Error(
              `Timed out waiting for Portal SSE CROSS_APP_MUTATION frames. Received: ${sseChunks.join('')}`,
            ),
          );
        }, 4000);

        const interval = setInterval(() => {
          const combined = sseChunks.join('');
          if (
            combined.includes('CROSS_APP_MUTATION') &&
            combined.includes('STAFF_HK_ROOM_STATUS_CHANGED') &&
            combined.includes('STAFF_POOL_TELEMETRY_RECORDED')
          ) {
            clearInterval(interval);
            clearTimeout(timeout);
            resolve();
          }
        }, 25);
      });

      const streamOutput = sseChunks.join('');
      expect(streamOutput).toContain('event: CROSS_APP_MUTATION');
      expect(streamOutput).toContain('staff-mobile-pwa');
      expect(streamOutput).toContain('STAFF_HK_ROOM_STATUS_CHANGED');
      expect(streamOutput).toContain('STAFF_POOL_TELEMETRY_RECORDED');

      // Verify GET /api/bridge/events filtered by staff-mobile-pwa
      const bridgeRes = await fetch(
        `${activeCluster.urls.portal}/api/bridge/events?sourceApp=staff-mobile-pwa`,
        { headers: cookieHeader },
      );
      expect(bridgeRes.status).toBe(200);
      const bridgeData = (await bridgeRes.json()) as BridgeEventsResponse;
      expect(
        bridgeData.events.some((e) => e.eventType === 'STAFF_HK_ROOM_STATUS_CHANGED'),
      ).toBe(true);
      expect(
        bridgeData.events.some((e) => e.eventType === 'STAFF_POOL_TELEMETRY_RECORDED'),
      ).toBe(true);

      // Verify Portal live state synchronizer and resortDb reflect updated room condition & pool interlock work order
      const synchronizer = getRouterStateSynchronizer('default-tenant');
      const resortDb = getDefaultStatefulResortDb('default-tenant');

      const unit101 =
        synchronizer.state.units.get('UNIT-101') ??
        synchronizer.state.units.get('UNIT-STD-101') ??
        resortDb.physicalUnits.get('UNIT-101');
      expect(unit101).toBeDefined();
      expect(unit101?.hkConditionStatus).toBe('INSPECTED');

      expect(resortDb.cmmsWorkOrders.size).toBeGreaterThan(0);
      expect(synchronizer.state.liveWorkOrders.length).toBeGreaterThan(0);
      const hasPoolBackwashWo = Array.from(resortDb.cmmsWorkOrders.values()).some(
        (wo) =>
          wo.unitId === 'POOL-THERMAL-MAIN' ||
          wo.issueType.includes('POOL_BACKWASH_INTERLOCK'),
      );
      expect(hasPoolBackwashWo).toBe(true);
    } finally {
      if (sseReq) {
        sseReq.destroy();
      }
    }
  });

  it('3. App 2 POS/KDS -> App 1 Portal Real-Time Check & Course Sync: opens check, fires course, bumps KDS ticket, and settles check on POS/KDS and verifies Portal receives all 4 events and increments portalRevision', async () => {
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
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };
    const authJsonHeaders = { 'Content-Type': 'application/json', ...cookieHeader };

    const initialBridgeRes = await fetch(`${activeCluster.urls.portal}/api/bridge/events`, {
      headers: cookieHeader,
    });
    const initialBridge = (await initialBridgeRes.json()) as BridgeEventsResponse;
    const revBefore = initialBridge.portalRevision;

    // 3A. Open Check on POS/KDS
    const openRes = await fetch(`${activeCluster.urls.posKds}/api/pos/open-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-BRIDGE-4201',
        tableCode: 'Table 08 (Lake View)',
        outletCode: 'OUTLET-NRV-REST-01',
        sellerVkn: '9990002222',
        covers: 2,
        itemName: 'Abant Alabalık Güveç',
        quantity: 2,
        unitPriceTry: '480.00',
        totalTryFormatted: '960.00 TRY',
      }),
    });
    expect(openRes.status).toBe(200);

    // 3B. Fire Course on POS/KDS
    const fireRes = await fetch(`${activeCluster.urls.posKds}/api/pos/fire-course`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-BRIDGE-4201',
        ticketId: 'TKT-BRIDGE-4201',
        tableCode: 'Table 08 (Lake View)',
        courseNumber: 1,
        station: 'KDS-HOT-LINE',
        itemName: 'Abant Alabalık Güveç',
        quantity: 2,
      }),
    });
    expect(fireRes.status).toBe(200);

    // 3C. Bump KDS Ticket on POS/KDS
    const bumpRes = await fetch(`${activeCluster.urls.posKds}/api/kds/bump-ticket`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ticketId: 'TKT-BRIDGE-4201',
      }),
    });
    expect(bumpRes.status).toBe(200);

    // 3D. Settle Check on POS/KDS
    const settleRes = await fetch(`${activeCluster.urls.posKds}/api/pos/settle-check`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        checkId: 'CHK-BRIDGE-4201',
        settlementType: 'ROOM_CHARGE',
      }),
    });
    expect(settleRes.status).toBe(200);

    // Verify all 4 pos-kds-terminal events arrived on Portal and incremented portalRevision
    const afterBridgeRes = await fetch(
      `${activeCluster.urls.portal}/api/bridge/events?sourceApp=pos-kds-terminal`,
      { headers: cookieHeader },
    );
    expect(afterBridgeRes.status).toBe(200);
    const afterBridge = (await afterBridgeRes.json()) as BridgeEventsResponse;

    expect(afterBridge.portalRevision).toBeGreaterThanOrEqual(revBefore + 4);

    const posEventTypes = new Set(afterBridge.events.map((e) => e.eventType));
    expect(posEventTypes.has('POS_CHECK_OPENED')).toBe(true);
    expect(posEventTypes.has('POS_COURSE_FIRED')).toBe(true);
    expect(posEventTypes.has('KDS_TICKET_BUMPED')).toBe(true);
    expect(posEventTypes.has('POS_CHECK_SETTLED')).toBe(true);

    const synchronizer = getRouterStateSynchronizer('default-tenant');
    const resortDb = getDefaultStatefulResortDb('default-tenant');
    expect(synchronizer.state.livePosChecks.has('CHK-BRIDGE-4201')).toBe(true);
      expect(synchronizer.state.liveKdsTickets.has('TKT-BRIDGE-4201')).toBe(true);
      expect(resortDb.posChecks.get('CHK-BRIDGE-4201')?.status).toBe('POSTED_TO_FOLIO');
      expect(resortDb.kdsTickets.get('TKT-BRIDGE-4201')?.courseState).toBe('SERVED');
    } finally {
      await gmp3Sim.stop();
    }
  });

  it('4. App 4 Guest & Devremülk SuperApp -> App 1 Portal Real-Time Check-In, RCI & Aidat Mahsup Sync: executes mobile check-in (RES-NRV-ARRIVAL-01), RCI deposit, Aidat Mahsup, and General Assembly vote and verifies Portal state', async () => {
    activeCluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      cardReaderTransport: new MockPcscCardReaderTransport(),
    });
    const cookieHeader = { Cookie: activeCluster.adminSessionCookie ?? '' };
    const authJsonHeaders = { 'Content-Type': 'application/json', ...cookieHeader };

    // 4A. Mobile Check-In on Guest SuperApp
    const checkInRes = await fetch(
      `${activeCluster.urls.guestSuperApp}/api/superapp/mobile-checkin`,
      {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          guestName: 'Prof. Dr. İrem Çelik',
          tckn: '24681357994',
          unitNumber: 'Thermal Suite 402',
        }),
      },
    );
    expect(checkInRes.status).toBe(200);

    // 4B. RCI Spacebank Deposit on Guest SuperApp
    const rciRes = await fetch(`${activeCluster.urls.guestSuperApp}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        deedId: 'DEED-KMK-NRV-4204-P12',
        ownerId: 'OWNER-NRV-4204',
        unitNumber: 'VILLA-303',
        annualPeriodNumber: 12,
        periodDurationDays: 15,
      }),
    });
    expect(rciRes.status).toBe(200);

    // 4C. Rental Pool Aidat Mahsup on Guest SuperApp
    const mahsupRes = await fetch(
      `${activeCluster.urls.guestSuperApp}/api/superapp/aidat-mahsup`,
      {
        method: 'POST',
        headers: authJsonHeaders,
        body: JSON.stringify({
          statementId: 'MAHSUP-NRV-4204',
          ownerId: 'OWNER-NRV-4204',
          grossRentalShareTry: '70000.00',
          aidatDueTry: '25000.00',
        }),
      },
    );
    expect(mahsupRes.status).toBe(200);

    // 4D. General Assembly Vote on Guest SuperApp
    const voteRes = await fetch(`${activeCluster.urls.guestSuperApp}/api/superapp/assembly-vote`, {
      method: 'POST',
      headers: authJsonHeaders,
      body: JSON.stringify({
        ballotId: 'BAL-NRV-4204',
        resolutionId: 'AGENDA-2027-THERMAL-POOL-EXPANSION',
        voterOwnerId: 'OWNER-NRV-4204',
        vote: 'KABUL',
        arsaPayi: '1/24',
      }),
    });
    expect(voteRes.status).toBe(200);

    // Verify all 4 guest-owner-superapp events arrived on Portal
    const bridgeRes = await fetch(
      `${activeCluster.urls.portal}/api/bridge/events?sourceApp=guest-owner-superapp`,
      { headers: cookieHeader },
    );
    expect(bridgeRes.status).toBe(200);
    const bridgeData = (await bridgeRes.json()) as BridgeEventsResponse;

    const superAppEventTypes = new Set(bridgeData.events.map((e) => e.eventType));
    expect(superAppEventTypes.has('SUPERAPP_MOBILE_CHECKIN')).toBe(true);
    expect(superAppEventTypes.has('SUPERAPP_RCI_DEPOSIT')).toBe(true);
    expect(superAppEventTypes.has('SUPERAPP_AIDAT_MAHSUP')).toBe(true);
    expect(superAppEventTypes.has('SUPERAPP_ASSEMBLY_VOTE')).toBe(true);

    // Verify RES-NRV-ARRIVAL-01 is immediately marked CHECKED_IN in Portal state
    const synchronizer = getRouterStateSynchronizer('default-tenant');
    const resortDb = getDefaultStatefulResortDb('default-tenant');

    expect(resortDb.reservations.get('RES-NRV-ARRIVAL-01')?.status).toBe('CHECKED_IN');
    expect(synchronizer.state.liveReservations.get('RES-NRV-ARRIVAL-01')?.['status']).toBe(
      'CHECKED_IN',
    );
    expect(resortDb.devremulkContracts.has('DEED-KMK-NRV-4204-P12')).toBe(true);
  });
});
