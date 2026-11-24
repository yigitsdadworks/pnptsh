/**
 * Wave 44 (Plan 19): Multi-App Headless Chromium Playwright E2E Suite Across All 4 Ports (:4100–:4103)
 * (`tests/e2e_4_app_cluster_playwright.test.ts`)
 *
 * Boots the full 4-App Panoptesh Alpha Cluster via `startPanopteshAlphaCluster({ useEphemeralPorts: true, autoSeedNarven: true })`
 * and opens 4 simultaneous Chromium Page tabs (`pagePortal`, `pagePosKds`, `pageStaffPwa`, `pageGuestSuperApp`):
 *   1. Test 1 — 4-App Simultaneous Chromium DOM Rendering & PWA Assets (`/sw.js` & `/manifest.webmanifest`)
 *   2. Test 2 — In-Browser Cross-App Workflow (Guest SuperApp -> Staff PWA -> POS/KDS -> Enterprise Portal)
 *   3. Test 3 — In-Browser HIL Hardware Simulators & ElektraWeb 3-Phase Cutover Execution
 *   4. Test 4 — In-Browser Live PostgreSQL 17.11 Write-Through Flush & Crash-Recovery Restore
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { chromium, type Browser, type Page } from '@playwright/test';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  ensureTestAuthEnvironment,
  TEST_ESCROW_HMAC_SECRET,
  TEST_KALE_ENCODER_AES_HEX,
  TEST_PCI_VAULT_KEK,
  TEST_STAFF_PINS,
} from '@panoptesh/kernel/testing';
import {
  Gmp3SimulatorTcpServer,
  MockPcscCardReaderTransport,
  MockVposAcquirerServer,
  ModbusTurnstileSimulatorServer,
} from '../tools/hil-hardware-simulators/src/hardware-daemon-simulators.js';
import { MockExternalWireClusterServer } from '../tools/hil-hardware-simulators/src/external-wire-mock.js';
import {
  LivePostgresWriteThroughAdapter,
  getSharedPostgresPoolDriver,
} from '@panoptesh/db';
import {
  clearTestTenantOperationalStateAsync,
  clearTestTenantRuntimeStateInPostgresAsync,
} from '@panoptesh/db/testing';
import { resetLivePosKdsStore } from '@panoptesh/pos-kds-terminal';
import { resetLiveStaffMobileStore } from '@panoptesh/staff-mobile-pwa';
import { resetLiveGuestOwnerSuperAppStore } from '@panoptesh/guest-owner-superapp';
import {
  resetAllLiveRouterState,
  resetSynchronizer,
} from '@panoptesh/edge-api-server';
// @ts-expect-error — Root ESM .mjs cluster launcher script outside package rootDir
import { startPanopteshAlphaCluster as rawStartPanopteshAlphaCluster, stopPanopteshAlphaCluster as rawStopPanopteshAlphaCluster } from '../scripts/start-alpha-cluster.mjs';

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
  readonly hardwareDaemons?: {
    readonly pciTokenizationVault?: {
      readonly url: string | null;
    };
  };
  stop(): Promise<void>;
  close(): Promise<void>;
}

const startPanopteshAlphaCluster = rawStartPanopteshAlphaCluster as (options?: {
  useEphemeralPorts?: boolean;
  autoSeedNarven?: boolean;
  host?: string;
  silent?: boolean;
  tenantId?: string;
  sessionHmacSecret?: string;
  bridgeHmacSecret?: string;
  pciServiceToken?: string;
  hardwareServiceToken?: string;
  kaleMasterKeyHex?: string;
  pciMasterKek?: string;
  escrowHmacSecret?: string;
  cardReaderTransport?: unknown;
  gmp3TcpHost?: string;
  gmp3TcpPort?: number;
  modbusHost?: string;
  modbusPort?: number;
  vposConfig?: { gatewayUrl: string };
}) => Promise<StartedAlphaCluster>;

const stopPanopteshAlphaCluster = rawStopPanopteshAlphaCluster as (
  cluster: StartedAlphaCluster | null | undefined,
) => Promise<void>;

/**
 * Resolves the shared centralized Chromium binary.
 * Ensures strict zero-duplication compliance without downloading external browser packages.
 */
function resolveCentralChromiumExecutable(): string {
  const browserPath =
    process.env.PLAYWRIGHT_BROWSERS_PATH ||
    path.join(os.homedir(), 'Library/Caches/ms-playwright');

  const candidatePaths = [
    path.join(browserPath, 'Google Chrome.app/Contents/MacOS/Google Chrome'),
    path.join(browserPath, 'chromium-1254/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return chromium.executablePath();
}

describe('Wave 44 (Plan 19): Multi-App Headless Chromium Playwright E2E Suite Across All 4 Ports (:4100–:4103)', () => {
  let cluster: StartedAlphaCluster;
  let browser: Browser;
  let pagePortal: Page;
  let pagePosKds: Page;
  let pageStaffPwa: Page;
  let pageGuestSuperApp: Page;
  let resolvedChromiumPath: string;
  let gmp3Sim: Gmp3SimulatorTcpServer;
  let modbusSim: ModbusTurnstileSimulatorServer;
  let vposSim: MockVposAcquirerServer;
  let simExternalCluster: MockExternalWireClusterServer;
  let prevWireEnv: Record<string, string | undefined>;
  let pciServiceToken: string;

  beforeAll(async () => {
    const authEnv = ensureTestAuthEnvironment();
    pciServiceToken = authEnv.pciServiceToken;

    resetAllLiveRouterState();
    resetLivePosKdsStore('default-tenant');
    resetLiveStaffMobileStore('default-tenant');
    resetLiveGuestOwnerSuperAppStore('default-tenant');
    const pgBootstrap = new LivePostgresWriteThroughAdapter();
    await pgBootstrap.ensureRuntimeWriteThroughSchemaAsync();
    await clearTestTenantRuntimeStateInPostgresAsync(getSharedPostgresPoolDriver(), 'default-tenant');
    await clearTestTenantRuntimeStateInPostgresAsync(getSharedPostgresPoolDriver(), 'TENANT_NARVEN_01');
    await clearTestTenantOperationalStateAsync(getSharedPostgresPoolDriver(), 'default-tenant');

    // 1. Resolve centralized Chromium executable & boot HIL hardware/acquirer/external-wire protocol servers
    resolvedChromiumPath = resolveCentralChromiumExecutable();
    expect(fs.existsSync(resolvedChromiumPath)).toBe(true);

    gmp3Sim = new Gmp3SimulatorTcpServer();
    modbusSim = new ModbusTurnstileSimulatorServer();
    vposSim = new MockVposAcquirerServer();
    simExternalCluster = new MockExternalWireClusterServer();
    const [gmp3Port, modbusPort, vposUrl] = await Promise.all([
      gmp3Sim.start('127.0.0.1', 0),
      modbusSim.start('127.0.0.1', 0),
      vposSim.start('127.0.0.1', 0),
      simExternalCluster.start(),
    ]);
    prevWireEnv = simExternalCluster.applyEnvOverrides();

    // 2. Boot full 4-App Panoptesh Alpha Cluster with Narven Thermal Town auto-seeding
    cluster = await startPanopteshAlphaCluster({
      useEphemeralPorts: true,
      autoSeedNarven: true,
      sessionHmacSecret: authEnv.sessionHmacSecret,
      bridgeHmacSecret: authEnv.bridgeHmacSecret,
      pciServiceToken: authEnv.pciServiceToken,
      hardwareServiceToken: authEnv.hardwareServiceToken,
      kaleMasterKeyHex: TEST_KALE_ENCODER_AES_HEX,
      pciMasterKek: TEST_PCI_VAULT_KEK,
      escrowHmacSecret: TEST_ESCROW_HMAC_SECRET,
      cardReaderTransport: new MockPcscCardReaderTransport(),
      gmp3TcpHost: '127.0.0.1',
      gmp3TcpPort: gmp3Port,
      modbusHost: '127.0.0.1',
      modbusPort,
      vposConfig: { gatewayUrl: vposUrl },
    });

    // Register USR-EXEC-GM-01 in staff directory for badge switch verification
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: 'USR-EXEC-GM-01',
      displayName: 'Genel Müdür — Kemalettin Narven (USR-EXEC-GM-01)',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
      allowedOutletIds: ['OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
      pinSalt: 'salt_usr_exec_gm_01',
      plainPinCode: '1234',
      mifareBadgeUidHex: '04A1B2C3D4E599',
      maxApprovalLimitTry: '1000000.00',
    });

    // 3. Launch Headless Chromium, inject signed panoptesh_session cookie across all 4 app ports, and open 4 tabs
    browser = await chromium.launch({
      headless: true,
      executablePath: resolvedChromiumPath,
    });

    const context = await browser.newContext();
    const rawCookieStr = (cluster.adminSessionCookie ?? '').split(';')[0] ?? '';
    const eqIdx = rawCookieStr.indexOf('=');
    const cookieVal = eqIdx >= 0 ? rawCookieStr.slice(eqIdx + 1) : '';
    expect(cookieVal.length).toBeGreaterThan(10);
    await context.addCookies([
      {
        name: 'panoptesh_session',
        value: cookieVal,
        domain: '127.0.0.1',
        path: '/',
      },
    ]);
    [pagePortal, pagePosKds, pageStaffPwa, pageGuestSuperApp] = await Promise.all([
      context.newPage(),
      context.newPage(),
      context.newPage(),
      context.newPage(),
    ]);
  }, 45000);

  afterAll(async () => {
    await Promise.all([
      pagePortal?.close().catch(() => {}),
      pagePosKds?.close().catch(() => {}),
      pageStaffPwa?.close().catch(() => {}),
      pageGuestSuperApp?.close().catch(() => {}),
    ]);
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (cluster) {
      await stopPanopteshAlphaCluster(cluster);
    }
    await Promise.all([
      gmp3Sim?.stop().catch(() => {}),
      modbusSim?.stop().catch(() => {}),
      vposSim?.stop().catch(() => {}),
      simExternalCluster?.close().catch(() => {}),
    ]);
    if (prevWireEnv) {
      MockExternalWireClusterServer.restoreEnvOverrides(prevWireEnv);
    }
    resetAllLiveRouterState();
  });

  // ===========================================================================
  // Test 1 — 4-App Simultaneous Chromium DOM Rendering & PWA Assets
  // ===========================================================================
  it('1. Test 1 — 4-App Simultaneous Chromium DOM Rendering & PWA Assets (/sw.js & /manifest.webmanifest)', async () => {
    expect(cluster.seeded).toBe(true);
    expect(browser.version()).toBeTruthy();

    // 1A. Navigate all 4 tabs simultaneously to their primary workstation routes
    const [resPortalPms01, resPos, resStaffHk, resGuestOwner] = await Promise.all([
      pagePortal.goto(`${cluster.urls.portal}/workbench/PMS-01`, { waitUntil: 'domcontentloaded' }),
      pagePosKds.goto(`${cluster.urls.posKds}/pos`, { waitUntil: 'domcontentloaded' }),
      pageStaffPwa.goto(`${cluster.urls.staffPwa}/hk`, { waitUntil: 'domcontentloaded' }),
      pageGuestSuperApp.goto(`${cluster.urls.guestSuperApp}/owner-portal`, { waitUntil: 'domcontentloaded' }),
    ]);

    expect(resPortalPms01?.status()).toBe(200);
    expect(resPos?.status()).toBe(200);
    expect(resStaffHk?.status()).toBe(200);
    expect(resGuestOwner?.status()).toBe(200);

    const [htmlPortal, htmlPos, htmlStaffHk, htmlGuestOwner] = await Promise.all([
      pagePortal.content(),
      pagePosKds.content(),
      pageStaffPwa.content(),
      pageGuestSuperApp.content(),
    ]);

    expect(htmlPortal).toContain('data-testid="pms-01-tape-chart"');
    expect(htmlPortal).toContain('RES-NRV-ARRIVAL-01');
    expect(htmlPos).toContain('data-testid="fnb-01-pos-terminal"');
    expect(htmlPos).toContain('CHK-NRV-CLUSTER-01');
    expect(htmlStaffHk).toContain('data-testid="ops-02-maid-turnover"');
    expect(htmlStaffHk).toContain('Room 304 (Deluxe Thermal)');
    expect(htmlGuestOwner).toContain('data-testid="app-06-owner-portal"');

    // 1B. Navigate PosKds to /kds, StaffPwa to /pool-plant, and GuestSuperApp to /general-assembly
    const [resKds, resPoolPlant, resGeneralAssembly] = await Promise.all([
      pagePosKds.goto(`${cluster.urls.posKds}/kds`, { waitUntil: 'domcontentloaded' }),
      pageStaffPwa.goto(`${cluster.urls.staffPwa}/pool-plant`, { waitUntil: 'domcontentloaded' }),
      pageGuestSuperApp.goto(`${cluster.urls.guestSuperApp}/general-assembly`, { waitUntil: 'domcontentloaded' }),
    ]);

    expect(resKds?.status()).toBe(200);
    expect(resPoolPlant?.status()).toBe(200);
    expect(resGeneralAssembly?.status()).toBe(200);

    const [htmlKds, htmlPoolPlant, htmlGeneralAssembly] = await Promise.all([
      pagePosKds.content(),
      pageStaffPwa.content(),
      pageGuestSuperApp.content(),
    ]);

    expect(htmlKds).toContain('TKT-NRV-CLUSTER-01');
    expect(htmlPoolPlant).toContain('POOL-THERMAL-MAIN');
    expect(htmlGeneralAssembly).toContain('Genel Kurul Voting');

    // 1C. Verify /sw.js and /manifest.webmanifest return 200 OK across all 4 servers inside their Chromium tabs
    const pwaAssetsCheck = await Promise.all([
      pagePortal.evaluate(async () => {
        const [sw, mf] = await Promise.all([fetch('/sw.js'), fetch('/manifest.webmanifest')]);
        return {
          swStatus: sw.status,
          swText: await sw.text(),
          mfStatus: mf.status,
          mfJson: (await mf.json()) as { name: string; display: string },
        };
      }),
      pagePosKds.evaluate(async () => {
        const [sw, mf] = await Promise.all([fetch('/sw.js'), fetch('/manifest.webmanifest')]);
        return {
          swStatus: sw.status,
          swText: await sw.text(),
          mfStatus: mf.status,
          mfJson: (await mf.json()) as { name: string; display: string },
        };
      }),
      pageStaffPwa.evaluate(async () => {
        const [sw, mf] = await Promise.all([fetch('/sw.js'), fetch('/manifest.webmanifest')]);
        return {
          swStatus: sw.status,
          swText: await sw.text(),
          mfStatus: mf.status,
          mfJson: (await mf.json()) as { name: string; display: string },
        };
      }),
      pageGuestSuperApp.evaluate(async () => {
        const [sw, mf] = await Promise.all([fetch('/sw.js'), fetch('/manifest.webmanifest')]);
        return {
          swStatus: sw.status,
          swText: await sw.text(),
          mfStatus: mf.status,
          mfJson: (await mf.json()) as { name: string; display: string },
        };
      }),
    ]);

    for (const asset of pwaAssetsCheck) {
      expect(asset.swStatus).toBe(200);
      expect(asset.swText).toContain('addEventListener');
      expect(asset.mfStatus).toBe(200);
      expect(asset.mfJson.display).toBe('standalone');
      expect(asset.mfJson.name.length).toBeGreaterThan(3);
    }
  });

  // ===========================================================================
  // Test 2 — In-Browser Cross-App Workflow
  // ===========================================================================
  it('2. Test 2 — In-Browser Cross-App Workflow (Guest SuperApp -> Staff PWA -> POS/KDS -> Enterprise Portal)', async () => {
    // 2A. Inside pageGuestSuperApp: execute mobile-checkin for RES-NRV-ARRIVAL-01 and aidat-mahsup
    const guestResults = await pageGuestSuperApp.evaluate(async () => {
      const checkInRes = await fetch('/api/superapp/mobile-checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          guestName: 'Prof. Dr. İrem Çelik',
          tckn: '24681357994',
          unitNumber: 'Thermal Suite 402',
        }),
      });
      const mahsupRes = await fetch('/api/superapp/aidat-mahsup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statementId: 'MAHSUP-NRV-E2E-44',
          ownerId: 'OWNER-NRV-301',
          unitCode: 'VILLA-301',
          grossRentalShareTry: '70000.00',
          aidatDueTry: '25000.00',
        }),
      });
      return {
        checkInStatus: checkInRes.status,
        checkInBody: await checkInRes.json(),
        mahsupStatus: mahsupRes.status,
        mahsupBody: await mahsupRes.json(),
      };
    });

    expect(guestResults.checkInStatus).toBe(200);
    expect((guestResults.checkInBody as { ok: boolean }).ok).toBe(true);
    expect(guestResults.mahsupStatus).toBe(200);
    expect((guestResults.mahsupBody as { ok: boolean }).ok).toBe(true);

    // 2B. Inside pageStaffPwa: execute hk-room-status (UNIT-101 -> INSPECTED) and pool-telemetry (freeChlorineMgL: '0.50')
    const staffResults = await pageStaffPwa.evaluate(async () => {
      const hkRes = await fetch('/api/staff/hk-room-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unitId: 'UNIT-101',
          roomNumber: '101',
          newCondition: 'INSPECTED',
          hkCondition: 'INSPECTED',
          assignedMaidId: 'HK-MAID-NRV-19',
          linenKitScanned: true,
        }),
      });
      const poolRes = await fetch('/api/staff/pool-telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          poolId: 'POOL-THERMAL-MAIN',
          freeChlorineMgL: '0.50',
          freeChlorinePpm: '0.50',
          phLevel: '7.40',
          tempCelsius: '38.5',
        }),
      });
      return {
        hkStatus: hkRes.status,
        hkBody: await hkRes.json(),
        poolStatus: poolRes.status,
        poolBody: await poolRes.json(),
      };
    });

    expect(staffResults.hkStatus).toBe(200);
    expect((staffResults.hkBody as { ok: boolean }).ok).toBe(true);
    expect(staffResults.poolStatus).toBe(200);
    const poolJson = staffResults.poolBody as { ok: boolean; compliant: boolean };
    expect(poolJson.ok).toBe(true);
    expect(poolJson.compliant).toBe(false);

    // 2C. Inside pagePosKds: execute open-check, fire-course, bump-ticket, and settle-check
    const posResults = await pagePosKds.evaluate(async () => {
      const openRes = await fetch('/api/pos/open-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-NRV-E2E-44',
          tableCode: 'Table 18 (Thermal Garden)',
          outletCode: 'OUTLET-NRV-REST-01',
          sellerVkn: '9990002222',
          covers: 2,
          itemName: 'Bolu Mengen Kuzu Kapama',
          quantity: 2,
          unitPriceTry: '550.00',
          totalTryFormatted: '1100.00 TRY',
        }),
      });
      const fireRes = await fetch('/api/pos/fire-course', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-NRV-E2E-44',
          ticketId: 'TKT-NRV-E2E-44',
          tableCode: 'Table 18 (Thermal Garden)',
          courseNumber: 1,
          station: 'KDS-HOT-LINE',
          itemName: 'Bolu Mengen Kuzu Kapama',
          quantity: 2,
        }),
      });
      const bumpRes = await fetch('/api/kds/bump-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: 'TKT-NRV-E2E-44',
          checkId: 'CHK-NRV-E2E-44',
        }),
      });
      const settleRes = await fetch('/api/pos/settle-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-NRV-E2E-44',
          settlementType: 'ROOM_CHARGE',
          tenderType: 'ROOM_CHARGE',
          roomNumber: '402',
          folioId: 'FOLIO-NRV-101',
        }),
      });

      return {
        openStatus: openRes.status,
        fireStatus: fireRes.status,
        bumpStatus: bumpRes.status,
        settleStatus: settleRes.status,
        settleBody: await settleRes.json(),
      };
    });

    expect(posResults.openStatus).toBe(200);
    expect(posResults.fireStatus).toBe(200);
    expect(posResults.bumpStatus).toBe(200);
    expect(posResults.settleStatus).toBe(200);
    expect((posResults.settleBody as { ok: boolean }).ok).toBe(true);

    // 2D. Inside pagePortal: fetch /api/bridge/events and verify all cross-app mutations arrived in real time
    const portalBridgeResult = await pagePortal.evaluate(async () => {
      const res = await fetch('/api/bridge/events');
      const liveStateRes = await fetch('/api/live-state');
      return {
        status: res.status,
        body: await res.json(),
        liveState: await liveStateRes.json(),
      };
    });

    expect(portalBridgeResult.status).toBe(200);
    const bridgeBody = portalBridgeResult.body as {
      ok: boolean;
      totalEvents: number;
      portalRevision: number;
      events: Array<{
        sourceApp: string;
        eventType: string;
        payload: Record<string, unknown>;
      }>;
    };

    expect(bridgeBody.ok).toBe(true);
    expect(bridgeBody.totalEvents).toBeGreaterThanOrEqual(8);

    const sources = new Set(bridgeBody.events.map((e) => e.sourceApp));
    expect(sources.has('guest-owner-superapp')).toBe(true);
    expect(sources.has('staff-mobile-pwa')).toBe(true);
    expect(sources.has('pos-kds-terminal')).toBe(true);

    const eventTypes = new Set(bridgeBody.events.map((e) => e.eventType));
    expect(eventTypes.has('SUPERAPP_MOBILE_CHECKIN')).toBe(true);
    expect(eventTypes.has('SUPERAPP_AIDAT_MAHSUP')).toBe(true);
    expect(eventTypes.has('STAFF_HK_ROOM_STATUS_CHANGED')).toBe(true);
    expect(eventTypes.has('STAFF_POOL_TELEMETRY_RECORDED')).toBe(true);
    expect(eventTypes.has('POS_CHECK_OPENED')).toBe(true);
    expect(eventTypes.has('POS_COURSE_FIRED')).toBe(true);
    expect(eventTypes.has('KDS_TICKET_BUMPED')).toBe(true);
    expect(eventTypes.has('POS_CHECK_SETTLED')).toBe(true);

    // Verify specific mutated records inside Portal live-state
    const liveState = portalBridgeResult.liveState as {
      reservations: Record<string, { status?: string }>;
      posChecks: Record<string, { status?: string; dbStatus?: string }>;
      kdsTickets: Record<string, { status?: string; courseState?: string }>;
      cmmsWorkOrders: Record<string, { unitId?: string; issueType?: string }>;
    };
    expect(liveState.reservations['RES-NRV-ARRIVAL-01']?.status).toBe('CHECKED_IN');
    expect(liveState.posChecks['CHK-NRV-E2E-44']?.dbStatus).toBe('POSTED_TO_FOLIO');
    expect(liveState.kdsTickets['TKT-NRV-E2E-44']?.courseState).toBe('SERVED');
    expect(
      Object.values(liveState.cmmsWorkOrders).some(
        (wo) =>
          wo.unitId === 'POOL-THERMAL-MAIN' ||
          (wo.issueType ?? '').includes('POOL_BACKWASH_INTERLOCK'),
      ),
    ).toBe(true);
  });

  // ===========================================================================
  // Test 3 — In-Browser HIL Hardware Simulators & ElektraWeb 3-Phase Cutover
  // ===========================================================================
  it('3. Test 3 — In-Browser HIL Hardware Simulators & ElektraWeb 3-Phase Cutover Execution', async () => {
    const hilAndCutoverResult = await pagePortal.evaluate(async () => {
      // 3A. Kale Kilit MIFARE DESFire EV3 encode & tap with Queue-Room 180ms sector write-back
      const kaleRes = await fetch('/api/hardware/kale-encode-and-tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          cardUid: 'UID-KALE-CHROMIUM-44',
          stayId: 'STAY-CHROMIUM-44',
          primaryDoorAddr: 'B-204',
          doorActivationState: 'HELD_UNTIL_ROOM_READY',
          unitReadinessStatus: 'VACANT_INSPECTED',
          zoneCode: 'ZONE_THERMAL_POOLS',
          dailySpendCapTry: '5000.00',
        }),
      });

      // 3B. GMP-3 YN ÖKC Fiscal Terminal Split/Tip Settlement (0% KDV tip liability)
      const gmp3Res = await fetch('/api/hardware/gmp3-settle-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          checkId: 'CHK-GMP3-CHROMIUM-44',
          tableOrOutletId: 'OUTLET-MAIN-REST-T14',
          itemGrossTry: '1100.00',
          kdvRatePercent: 10,
          voluntaryTipTry: '150.00',
          tenderType: 'CREDIT_CARD',
        }),
      });

      // 3C. ElektraWeb 3-Phase Cutover Pipeline
      const days = Array.from({ length: 7 }, (_, i) => ({
        businessDate: `2026-11-0${i + 1}`,
        legacyRoomRevenue: '180000.00',
        panopteshRoomRevenue: '180000.00',
        legacyChildPricing: '12000.00',
        panopteshChildPricing: '12000.00',
        legacyKdv: '18000.00',
        panopteshKdv: '18000.00',
        legacyKv: '1800.00',
        panopteshKv: '1800.00',
        legacyLogoGlDebit: '199800.00',
        panopteshLogoGlDebit: '199800.00',
        legacyLogoGlCredit: '199800.00',
        panopteshLogoGlCredit: '199800.00',
      }));
      const cutoverRes = await fetch('/api/cutover/run-elektra-pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          crosswalk: {
            rooms: [
              {
                roomId: 'room-parent-204',
                roomNumber: 'B-204',
                categoryCode: 'SUITE_CONNECT',
                buildingBlock: 'BLOCK-B2',
                isLockOffChild: false,
                doorLockHardwareAddr: 'B-204',
                currentKeySeqCounter: 3,
              },
              {
                roomId: 'room-child-204a',
                roomNumber: 'B-204A',
                categoryCode: 'STD_THERMAL',
                buildingBlock: 'BLOCK-B2',
                isLockOffChild: true,
                parentRoomId: 'room-parent-204',
                connectingDoorAddr: 'LOCKOFF-204-A',
                doorLockHardwareAddr: 'B-204A',
                currentKeySeqCounter: 3,
              },
            ],
            contracts: [
              {
                contractId: 'B2B-ETS-01',
                agencyCode: 'ETS_TUR',
                agencyName: 'ETS Turizm A.Ş.',
                currency: 'TRY',
                marketSegment: 'DOMESTIC_THERMAL_B2B',
                contractedDailyRate: '4250.00',
                earlyBirdDiscountPct: '0.10',
                paymentTermsDays: 14,
                validFrom: '2026-01-01',
                validUntil: '2026-12-31',
              },
            ],
            timeshares: [],
            logoAccounts: [
              {
                elektraAccountCode: 'ACC-ROOM',
                logoGlCode: '600.01.001',
                logoCariArpCode: '120.01.ETS',
                accountDescription: 'Konaklama Gelirleri',
              },
            ],
          },
          dailyComparisons: days,
        }),
      });

      return {
        kaleStatus: kaleRes.status,
        kaleBody: await kaleRes.json(),
        gmp3Status: gmp3Res.status,
        gmp3Body: await gmp3Res.json(),
        cutoverStatus: cutoverRes.status,
        cutoverBody: await cutoverRes.json(),
      };
    });

    // Verify Kale Kilit APDU write-back over Modbus TCP & DOOR_UNLOCKED
    expect(hilAndCutoverResult.kaleStatus).toBe(200);
    const kaleData = hilAndCutoverResult.kaleBody as {
      turnstileResult: {
        accessGranted: boolean;
        kaleSectorWriteBack?: {
          doorActivationState: string;
          rawPayloadHex?: string;
        };
      };
      doorResult: {
        accessGranted: boolean;
        reason: string;
      };
    };
    expect(kaleData.turnstileResult.accessGranted).toBe(true);
    expect(kaleData.turnstileResult.kaleSectorWriteBack).toBeDefined();
    expect(kaleData.turnstileResult.kaleSectorWriteBack?.doorActivationState).toBe('ACTIVE');
    expect(kaleData.turnstileResult.kaleSectorWriteBack?.rawPayloadHex).toBeTruthy();
    expect(kaleData.doorResult.accessGranted).toBe(true);
    expect(kaleData.doorResult.reason).toBe('DOOR_UNLOCKED');

    // Verify GMP-3 YN ÖKC fiscal receipt & 0% KDV tip liability separation
    expect(hilAndCutoverResult.gmp3Status).toBe(200);
    const gmp3Data = hilAndCutoverResult.gmp3Body as {
      success: boolean;
      fiscalReceiptNo: string;
      zNo: string;
      grossTotalTry: string;
      tipLiabilityTry: string;
      taxableMatrahTry: string;
      totalKdvTry: string;
    };
    expect(gmp3Data.success).toBe(true);
    expect(gmp3Data.fiscalReceiptNo).toMatch(/^ÖKC-\d+/);
    expect(gmp3Data.zNo).toMatch(/^Z-\d+/);
    expect(gmp3Data.grossTotalTry).toBe('1250.00');
    expect(gmp3Data.tipLiabilityTry).toBe('150.00');
    expect(gmp3Data.taxableMatrahTry).toBe('1000.00');
    expect(gmp3Data.totalKdvTry).toBe('100.00');

    // Verify ElektraWeb 3-Phase Cutover pipeline
    expect(hilAndCutoverResult.cutoverStatus).toBe(200);
    const cutoverData = hilAndCutoverResult.cutoverBody as {
      runId: string;
      crosswalkSummary: {
        allTaggedIsReconstructed: boolean;
      };
      shadowReplaySummary: {
        daysReplayed: number;
        totalUnexplainedVarianceTry: string;
        isBetaCutoverUnlocked: boolean;
      };
      runbookResult: {
        overallStatus: string;
        decision?: string;
        goNoGoEvaluation?: {
          decision: string;
        };
      };
    };
    expect(cutoverData.runId).toBeTruthy();
    expect(cutoverData.crosswalkSummary.allTaggedIsReconstructed).toBe(true);
    expect(cutoverData.shadowReplaySummary.daysReplayed).toBe(7);
    expect(cutoverData.shadowReplaySummary.totalUnexplainedVarianceTry).toBe('0.00');
    expect(cutoverData.shadowReplaySummary.isBetaCutoverUnlocked).toBe(true);
    expect(cutoverData.runbookResult.overallStatus).toBe('SUCCESS_GO_LIVE');
    const decision =
      cutoverData.runbookResult.decision ??
      cutoverData.runbookResult.goNoGoEvaluation?.decision;
    expect(decision).toBe('GO');
  });

  // ===========================================================================
  // Test 4 — In-Browser Live PostgreSQL 17.11 Write-Through Flush & Restore
  // ===========================================================================
  it('4. Test 4 — In-Browser Live PostgreSQL 17.11 Write-Through Flush & Crash-Recovery Restore', async () => {
    // 4A. Inside pagePortal: flush live cluster state to PostgreSQL 17.11 panoptesh_test
    const flushResult = await pagePortal.evaluate(async () => {
      const statusRes = await fetch('/api/persistence/status?tenantId=default-tenant');
      const flushRes = await fetch('/api/persistence/flush-to-postgres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          vknId: '9990001111',
          procedureName: 'chromium.4app.cluster.e2e.flush',
        }),
      });
      return {
        statusHttpCode: statusRes.status,
        statusBody: await statusRes.json(),
        flushHttpCode: flushRes.status,
        flushBody: await flushRes.json(),
      };
    });

    expect(flushResult.statusHttpCode).toBe(200);
    const pgStatus = flushResult.statusBody as {
      connected: boolean;
      database: string;
      pgVersion: string;
      tableCount: number;
    };
    expect(pgStatus.connected).toBe(true);
    expect(pgStatus.database).toBe('panoptesh_test');
    expect(pgStatus.pgVersion).toContain('17.11');
    expect(pgStatus.tableCount).toBe(153);

    expect(flushResult.flushHttpCode).toBe(200);
    const flushData = flushResult.flushBody as {
      status: string;
      persisted: boolean;
      tenantId: string;
      journalId: string;
      counts: {
        rooms: number;
        reservations: number;
        folios: number;
      };
    };
    expect(flushData.status).toBe('FLUSHED_TO_POSTGRES_17');
    expect(flushData.persisted).toBe(true);
    expect(flushData.tenantId).toBe('default-tenant');
    expect(flushData.journalId).toMatch(/^JRN-/);
    expect(flushData.counts.rooms).toBeGreaterThanOrEqual(16);
    expect(flushData.counts.reservations).toBeGreaterThanOrEqual(4);
    expect(flushData.counts.folios).toBeGreaterThanOrEqual(2);

    // 4B. Simulate in-memory edge crash/wipe via resetSynchronizer('default-tenant')
    resetSynchronizer('default-tenant');

    // 4C. Inside pagePortal: call POST /api/persistence/restore-from-postgres and verify recovery
    const restoreResult = await pagePortal.evaluate(async () => {
      const restoreRes = await fetch('/api/persistence/restore-from-postgres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
        }),
      });
      const liveStateRes = await fetch('/api/live-state?tenantId=default-tenant');
      return {
        restoreHttpCode: restoreRes.status,
        restoreBody: await restoreRes.json(),
        liveStateBody: await liveStateRes.json(),
      };
    });

    expect(restoreResult.restoreHttpCode).toBe(200);
    const restoreData = restoreResult.restoreBody as {
      status: string;
      restored: boolean;
      tenantId: string;
      counts: {
        rooms: number;
        reservations: number;
        folios: number;
      };
    };
    expect(restoreData.status).toBe('RESTORED_FROM_POSTGRES_17');
    expect(restoreData.restored).toBe(true);
    expect(restoreData.tenantId).toBe('default-tenant');
    expect(restoreData.counts.rooms).toBeGreaterThanOrEqual(16);
    expect(restoreData.counts.reservations).toBeGreaterThanOrEqual(4);
    expect(restoreData.counts.folios).toBeGreaterThanOrEqual(2);

    const restoredLiveState = restoreResult.liveStateBody as {
      reservations: Record<string, { status?: string }>;
    };
    expect(restoredLiveState.reservations['RES-NRV-ARRIVAL-01']?.status).toBe('CHECKED_IN');
  });

  // ===========================================================================
  // Test 5 — Multi-App Computed CSS Layout, 2D ElektraWeb/Amadeus Tape Chart &
  // Interactive Client Runtime (window.PanopteshUI) Verification Across All 4 Ports
  // ===========================================================================
  it('5. Test 5 — Multi-App Computed CSS Layout, 2D ElektraWeb/Amadeus Tape Chart & Interactive Client Runtime (window.PanopteshUI) Verification Across All 4 Ports (:4100–:4103)', async () => {
    // 1. App 1 (pagePortal — Enterprise PMS & ERP :4100)
    const portalNavRes = await pagePortal.goto(`${cluster.urls.portal}/?screen=PMS-01`, {
      waitUntil: 'domcontentloaded',
    });
    expect(portalNavRes?.status()).toBe(200);

    await pagePortal.waitForSelector('[data-testid="pms-01-blokaj-timeline-grid"]');
    expect(
      await pagePortal.locator('[data-testid="pms-01-blokaj-timeline-grid"]').isVisible(),
    ).toBe(true);
    expect(await pagePortal.locator('[data-testid="room-rack-grid"]').isVisible()).toBe(true);

    const portalStylesAndRuntime = await pagePortal.evaluate(() => {
      const rackSection = document.querySelector('[data-testid="room-rack-grid"]');
      const rackGrid =
        document.querySelector('[data-testid="room-rack-grid"] .room-grid') ?? rackSection;
      const unitCard = document.querySelector('.unit-card');
      const timelineTable = document.querySelector('.tape-timeline-table');
      const resBar = document.querySelector('.tape-res-bar');
      const ui = (window as unknown as { PanopteshUI?: Record<string, unknown> }).PanopteshUI;

      return {
        rackGridDisplay: rackGrid ? window.getComputedStyle(rackGrid).display : null,
        unitCardBorderRadius: unitCard ? window.getComputedStyle(unitCard).borderRadius : '0px',
        timelineTableTag: timelineTable?.tagName.toLowerCase() ?? null,
        hasResBar: Boolean(resBar),
        panopteshUiType: typeof ui,
        openRoomModalType: typeof ui?.openRoomModal,
        toastType: typeof ui?.toast,
        closeModalType: typeof ui?.closeModal,
        hasQuickLaunchRibbon: Boolean(
          document.querySelector('[data-testid="portal-quick-launch-ribbon"]'),
        ),
        hasWorkbenchDrawer: Boolean(
          document.querySelector('[data-testid="portal-workbench-drawer"]'),
        ),
      };
    });

    expect(portalStylesAndRuntime.rackGridDisplay).toBe('grid');
    expect(portalStylesAndRuntime.unitCardBorderRadius).not.toBe('0px');
    expect(portalStylesAndRuntime.timelineTableTag).toBe('table');
    expect(portalStylesAndRuntime.hasResBar).toBe(true);
    expect(portalStylesAndRuntime.panopteshUiType).toBe('object');
    expect(portalStylesAndRuntime.openRoomModalType).toBe('function');
    expect(portalStylesAndRuntime.toastType).toBe('function');
    expect(portalStylesAndRuntime.closeModalType).toBe('function');
    expect(portalStylesAndRuntime.hasQuickLaunchRibbon).toBe(true);
    expect(portalStylesAndRuntime.hasWorkbenchDrawer).toBe(true);

    // Click room-cell-101 (.unit-card) to open the interactive glassmorphic Room / Reservation modal
    await pagePortal.locator('[data-testid="room-cell-101"]').click();
    await pagePortal.waitForSelector('#panoptesh-modal-backdrop');
    expect(await pagePortal.locator('#panoptesh-modal-backdrop').isVisible()).toBe(true);

    // Close modal cleanly via PanopteshUI.closeModal() and verify backdrop is removed
    await pagePortal.evaluate(() => {
      (window as unknown as { PanopteshUI: { closeModal: () => void } }).PanopteshUI.closeModal();
    });
    expect(await pagePortal.locator('#panoptesh-modal-backdrop').count()).toBe(0);

    // 2. App 2 (pagePosKds — Touch POS & Course KDS :4101)
    const posNavRes = await pagePosKds.goto(`${cluster.urls.posKds}/pos`, {
      waitUntil: 'domcontentloaded',
    });
    expect(posNavRes?.status()).toBe(200);

    const posStylesAndRuntime = await pagePosKds.evaluate(() => {
      const menuGrid = document.querySelector('[data-testid="pos-menu-grid"]');
      const ui = (window as unknown as { PanopteshUI?: Record<string, unknown> }).PanopteshUI;
      const inspectorDrawer = document.querySelector('[data-testid="pos-kds-inspector-drawer"]');
      return {
        menuGridDisplay: menuGrid ? window.getComputedStyle(menuGrid).display : null,
        panopteshUiType: typeof ui,
        inspectorDrawerTag: inspectorDrawer?.tagName.toLowerCase() ?? null,
      };
    });

    expect(posStylesAndRuntime.menuGridDisplay).toBe('grid');
    expect(posStylesAndRuntime.panopteshUiType).toBe('object');
    expect(posStylesAndRuntime.inspectorDrawerTag).toBe('details');

    // 3. App 3 (pageStaffPwa — Staff Mobile PWA :4102)
    const staffNavRes = await pageStaffPwa.goto(`${cluster.urls.staffPwa}/hk`, {
      waitUntil: 'domcontentloaded',
    });
    expect(staffNavRes?.status()).toBe(200);

    const staffStylesAndRuntime = await pageStaffPwa.evaluate(() => {
      const turnoverGrid = document.querySelector('[data-testid="turnover-grid"]');
      const ui = (window as unknown as { PanopteshUI?: Record<string, unknown> }).PanopteshUI;
      const inspectorDrawer = document.querySelector('[data-testid="staff-pwa-inspector-drawer"]');
      return {
        turnoverGridDisplay: turnoverGrid ? window.getComputedStyle(turnoverGrid).display : null,
        panopteshUiType: typeof ui,
        inspectorDrawerTag: inspectorDrawer?.tagName.toLowerCase() ?? null,
      };
    });

    expect(staffStylesAndRuntime.turnoverGridDisplay).toBe('grid');
    expect(staffStylesAndRuntime.panopteshUiType).toBe('object');
    expect(staffStylesAndRuntime.inspectorDrawerTag).toBe('details');

    // 4. App 4 (pageGuestSuperApp — Luxury Guest & Devremülk Co-Owner SuperApp :4103)
    const guestNavRes = await pageGuestSuperApp.goto(`${cluster.urls.guestSuperApp}/`, {
      waitUntil: 'domcontentloaded',
    });
    expect(guestNavRes?.status()).toBe(200);

    const guestStylesAndRuntime = await pageGuestSuperApp.evaluate(() => {
      const bathSlotsGrid = document.querySelector('.bath-slots-grid');
      const ownerCardGrid =
        document.querySelector('.owner-portal-card .card-body') ??
        document.querySelector('.deed-cards-grid');
      const ownerPanel = document.querySelector('.owner-grid-panel');
      const ui = (window as unknown as { PanopteshUI?: Record<string, unknown> }).PanopteshUI;
      const inspectorDrawer = document.querySelector('[data-testid="superapp-inspector-drawer"]');
      return {
        bathSlotsDisplay: bathSlotsGrid ? window.getComputedStyle(bathSlotsGrid).display : null,
        ownerCardGridDisplay: ownerCardGrid ? window.getComputedStyle(ownerCardGrid).display : null,
        ownerPanelDisplay: ownerPanel ? window.getComputedStyle(ownerPanel).display : null,
        panopteshUiType: typeof ui,
        inspectorDrawerTag: inspectorDrawer?.tagName.toLowerCase() ?? null,
      };
    });

    expect(guestStylesAndRuntime.bathSlotsDisplay).toBe('grid');
    expect(guestStylesAndRuntime.ownerCardGridDisplay).toBe('grid');
    expect(['grid', 'flex']).toContain(guestStylesAndRuntime.ownerPanelDisplay);
    expect(guestStylesAndRuntime.panopteshUiType).toBe('object');
    expect(guestStylesAndRuntime.inspectorDrawerTag).toBe('details');
  });

  // ===========================================================================
  // Test 6 — Panoptesh Maritime Navy & Dark Navy Visual Token, Orphaned Selector
  // & Right-Docked Drawer E2E Verification Across All 4 Ports (:4100–:4103)
  // ===========================================================================
  it('6. Test 6 — Panoptesh Maritime Navy & Dark Navy Visual Token, Orphaned Selector & Right-Docked Drawer E2E Verification', async () => {
    const allowedNavyRgbSet = new Set([
      'rgb(6, 13, 26)',   // #060D1A (--navy-950)
      'rgb(10, 22, 40)',  // #0A1628 (--navy-900)
      'rgb(15, 32, 56)',  // #0F2038 (--navy-850)
      'rgb(21, 42, 71)',  // #152A47 (--navy-800)
      'rgb(5, 11, 20)',   // #050B14 (Deepest Navy)
    ]);

    // 6A. Check PMS-01 + Drawer Overlay PMS-DRW-01 on App 1 (:4100)
    await pagePortal.goto(`${cluster.urls.portal}/?screen=PMS-01&drawer=PMS-DRW-01`, {
      waitUntil: 'domcontentloaded',
    });

    const portalDrawerAudit = await pagePortal.evaluate(() => {
      const htmlLang = document.documentElement.getAttribute('lang');
      const bodyBg = window.getComputedStyle(document.body).backgroundColor;
      const kpiPill = document.querySelector('.kpi-pill');
      const filterPill = document.querySelector('.filter-pill');
      const drawerOverlay = document.querySelector('.portal-contextual-drawer-overlay');

      return {
        htmlLang,
        bodyBg,
        kpiPillDisplay: kpiPill ? window.getComputedStyle(kpiPill).display : null,
        kpiPillRadius: kpiPill ? window.getComputedStyle(kpiPill).borderRadius : '0px',
        filterPillDisplay: filterPill ? window.getComputedStyle(filterPill).display : null,
        filterPillBg: filterPill ? window.getComputedStyle(filterPill).backgroundColor : null,
        drawerPosition: drawerOverlay ? window.getComputedStyle(drawerOverlay).position : null,
        drawerRight: drawerOverlay ? window.getComputedStyle(drawerOverlay).right : null,
      };
    });

    expect(portalDrawerAudit.htmlLang).toBe('en');
    expect(allowedNavyRgbSet.has(portalDrawerAudit.bodyBg)).toBe(true);
    expect(['inline-flex', 'flex', 'block']).toContain(portalDrawerAudit.kpiPillDisplay);
    expect(portalDrawerAudit.kpiPillRadius).not.toBe('0px');
    expect(['inline-flex', 'flex', 'block']).toContain(portalDrawerAudit.filterPillDisplay);
    expect(portalDrawerAudit.filterPillBg).not.toBe('rgb(255, 255, 255)');
    expect(portalDrawerAudit.drawerPosition).toBe('fixed');
    expect(portalDrawerAudit.drawerRight).toBe('0px');

    // 6B. Check EXEC-01 (.widgets-grid-18) and EXEC-01A KPI grid on App 1 (:4100)
    await pagePortal.goto(`${cluster.urls.portal}/?screen=EXEC-01`, {
      waitUntil: 'domcontentloaded',
    });
    const exec01GridDisplay = await pagePortal.evaluate(() => {
      const grid = document.querySelector('.widgets-grid-18');
      return grid ? window.getComputedStyle(grid).display : null;
    });
    expect(exec01GridDisplay).toBe('grid');

    await pagePortal.goto(`${cluster.urls.portal}/?screen=EXEC-01A`, {
      waitUntil: 'domcontentloaded',
    });
    const exec01aHeroGridDisplay = await pagePortal.evaluate(() => {
      const grid =
        document.querySelector('[data-testid="exec-01a-flash-dashboard"] .grid') ??
        document.querySelector('.grid');
      return grid ? window.getComputedStyle(grid).display : null;
    });
    expect(exec01aHeroGridDisplay).toBe('grid');

    // 6C. Check App 2 (:4101 POS), App 3 (:4102 Staff Mobile PWA /pool-plant), and App 4 (:4103 SuperApp)
    await Promise.all([
      pagePosKds.goto(`${cluster.urls.posKds}/pos`, { waitUntil: 'domcontentloaded' }),
      pageStaffPwa.goto(`${cluster.urls.staffPwa}/pool-plant`, { waitUntil: 'domcontentloaded' }),
      pageGuestSuperApp.goto(`${cluster.urls.guestSuperApp}/general-assembly`, {
        waitUntil: 'domcontentloaded',
      }),
    ]);

    const [posBodyBg, staffPoolAudit, guestAssemblyAudit] = await Promise.all([
      pagePosKds.evaluate(() => window.getComputedStyle(document.body).backgroundColor),
      pageStaffPwa.evaluate(() => {
        const bodyBg = window.getComputedStyle(document.body).backgroundColor;
        const shell =
          document.querySelector('.staff-pwa-shell') ??
          document.querySelector('.staff-mobile-container') ??
          document.querySelector('main');
        const shellMaxWidth = shell ? window.getComputedStyle(shell).maxWidth : null;
        return { bodyBg, shellMaxWidth };
      }),
      pageGuestSuperApp.evaluate(() => {
        const bodyBg = window.getComputedStyle(document.body).backgroundColor;
        const bodyBgImage = window.getComputedStyle(document.body).backgroundImage;
        const heroGrid = document.querySelector('.hero-metrics-grid');
        const heroGridDisplay = heroGrid ? window.getComputedStyle(heroGrid).display : null;
        const hasAssemblyHeading = document.body.innerText.includes('Genel Kurul Voting');
        return { bodyBg, bodyBgImage, heroGridDisplay, hasAssemblyHeading };
      }),
    ]);

    expect(allowedNavyRgbSet.has(posBodyBg)).toBe(true);
    expect(allowedNavyRgbSet.has(staffPoolAudit.bodyBg)).toBe(true);
    expect(staffPoolAudit.shellMaxWidth).toBe('560px');
    expect(allowedNavyRgbSet.has(guestAssemblyAudit.bodyBg)).toBe(true);
    expect(guestAssemblyAudit.bodyBgImage).toBe('none');
    expect(guestAssemblyAudit.heroGridDisplay).toBe('grid');
    expect(guestAssemblyAudit.hasAssemblyHeading).toBe(true);
  });

  // ===========================================================================
  // Test 7 — Production Parity End-to-End Verification (Drag-and-Drop Room Move,
  // Guest Profile/Sharer CRUD, Folio Window Split/Transfer, Binary Turkish PDF 1.4
  // Streaming, Cryptographic Badge Auth, POS Split-Check, Staff CMMS Ticket,
  // SuperApp 5D Bath Booking & Relational PostgreSQL Table Verification)
  // ===========================================================================
  it('7. Test 7 — Production Parity End-to-End Verification (Drag-and-Drop Room Move, Guest Profile/Sharer CRUD, Folio Window Split/Transfer, Binary Turkish PDF 1.4 Streaming, Cryptographic Badge Auth, POS Split-Check, Staff CMMS Ticket, SuperApp 5D Bath Booking & Relational PostgreSQL Table Verification)', async () => {
    // 7A. App 1 (pagePortal — :4100 Front-Office Receptionist Litmus Verification)
    const portalNavRes = await pagePortal.goto(`${cluster.urls.portal}/?screen=PMS-01`, {
      waitUntil: 'domcontentloaded',
    });
    expect(portalNavRes?.status()).toBe(200);

    await pagePortal.waitForSelector('.tape-res-bar[draggable="true"]');
    await pagePortal.waitForSelector('[data-testid="tape-horizon-controls"]');
    expect(await pagePortal.locator('.tape-res-bar[draggable="true"]').count()).toBeGreaterThan(0);
    expect(await pagePortal.locator('[data-testid="tape-horizon-controls"]').count()).toBe(1);

    const portalParityResults = await pagePortal.evaluate(async (pins) => {
      // 1. POST /api/pms/tape-chart-move (move reservation to unit '102' and update dates)
      const moveRes = await fetch('/api/pms/tape-chart-move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          targetUnitId: '102',
          unitId: '102',
          checkInDate: '2026-11-13',
          checkOutDate: '2026-11-17',
        }),
      });

      // 2. POST /api/pms/guest-profile-update
      const profileRes = await fetch('/api/pms/guest-profile-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          guestName: 'Prof. Dr. İrem Çelik',
          tcknOrPassport: '10928374650',
          sharers: 'Dr. Selin Çelik, Kerem Çelik',
          routingRule: 'WIN1_ROOM_WIN2_EXTRAS',
        }),
      });

      // 3. POST /api/pms/folio-split-transfer (250.00 TRY from Window 1 to Window 2)
      const splitTransferRes = await fetch('/api/pms/folio-split-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folioId: 'FOLIO-NRV-101',
          sourceWindowNumber: 1,
          targetWindowNumber: 2,
          amountTry: '250.00',
        }),
      });

      // 4. GET /documents/pdf-download?type=FOLIO_INVOICE&window=1
      const pdfRes = await fetch('/documents/pdf-download?type=FOLIO_INVOICE&window=1');
      const pdfText = await pdfRes.text();

      // 5. POST /api/session/switch-badge (valid registered cashier PIN -> 200, invalid PIN '0000' -> 401, then switch back to GM for remaining E2E checks)
      const badgeOkRes = await fetch('/api/session/switch-badge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          pinCode: pins.cashierPin,
          stationId: 'STATION-E2E-62',
        }),
      });
      const badgeFailRes = await fetch('/api/session/switch-badge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-FO-CASHIER-01',
          pinCode: '0000',
          stationId: 'STATION-E2E-62',
        }),
      });
      await fetch('/api/session/switch-badge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorId: 'ACTOR-GM-PORTAL-01',
          pinCode: pins.gmPin,
          stationId: 'STATION-E2E-62',
        }),
      });

      return {
        moveStatus: moveRes.status,
        moveBody: (await moveRes.json()) as { ok: boolean; targetUnitId?: string },
        profileStatus: profileRes.status,
        profileBody: (await profileRes.json()) as { ok: boolean },
        splitTransferStatus: splitTransferRes.status,
        splitTransferBody: (await splitTransferRes.json()) as { ok: boolean },
        pdfStatus: pdfRes.status,
        pdfContentType: pdfRes.headers.get('content-type') ?? '',
        pdfEncodingHeader: pdfRes.headers.get('x-panoptesh-pdf-encoding') ?? '',
        pdfText,
        badgeOkStatus: badgeOkRes.status,
        badgeOkBody: (await badgeOkRes.json()) as {
          ok: boolean;
          authenticated: boolean;
          authMethod: string;
          sessionSignatureVerified: boolean;
        },
        badgeFailStatus: badgeFailRes.status,
      };
    }, {
      cashierPin: TEST_STAFF_PINS['ACTOR-FO-CASHIER-01']!,
      gmPin: TEST_STAFF_PINS['ACTOR-GM-PORTAL-01']!,
    });

    expect(portalParityResults.moveStatus).toBe(200);
    expect(portalParityResults.moveBody.ok).toBe(true);
    expect(portalParityResults.profileStatus).toBe(200);
    expect(portalParityResults.profileBody.ok).toBe(true);
    expect(portalParityResults.splitTransferStatus).toBe(200);
    expect(portalParityResults.splitTransferBody.ok).toBe(true);

    expect(portalParityResults.pdfStatus).toBe(200);
    expect(portalParityResults.pdfContentType).toContain('application/pdf');
    expect(portalParityResults.pdfEncodingHeader).toBe('WINANSI_TR_ISO8859_9_DIFFERENCES');
    expect(portalParityResults.pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(portalParityResults.pdfText).toContain('/Differences [ 208 /Gbreve 221 /Idotaccent');

    expect(portalParityResults.badgeOkStatus).toBe(200);
    expect(portalParityResults.badgeOkBody.ok).toBe(true);
    expect(portalParityResults.badgeOkBody.authenticated).toBe(true);
    expect(portalParityResults.badgeOkBody.authMethod).toBe('PBKDF2_SHA256_PIN_AND_BADGE');
    expect(portalParityResults.badgeOkBody.sessionSignatureVerified).toBe(true);
    expect(portalParityResults.badgeFailStatus).toBe(401);

    // 7B. App 2 (pagePosKds — :4101 Touch POS Split-Check & Adisyon PDF)
    const posParityResults = await pagePosKds.evaluate(async () => {
      const splitRes = await fetch('/api/pos/split-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-101',
          splitMode: 'EQUAL_N_WAYS',
          splitCount: 3,
        }),
      });
      const adisyonPdfRes = await fetch('/api/pos/adisyon-pdf?checkId=CHK-101');
      const adisyonPdfText = await adisyonPdfRes.text();

      return {
        splitStatus: splitRes.status,
        splitBody: (await splitRes.json()) as {
          ok: boolean;
          zeroResidualVerified: boolean;
          subChecks: Array<Record<string, unknown>>;
        },
        adisyonPdfStatus: adisyonPdfRes.status,
        adisyonPdfContentType: adisyonPdfRes.headers.get('content-type') ?? '',
        adisyonPdfText,
      };
    });

    expect(posParityResults.splitStatus).toBe(200);
    expect(posParityResults.splitBody.zeroResidualVerified).toBe(true);
    expect(posParityResults.splitBody.subChecks.length).toBe(3);
    expect(posParityResults.adisyonPdfStatus).toBe(200);
    expect(posParityResults.adisyonPdfContentType).toContain('application/pdf');
    expect(posParityResults.adisyonPdfText).toContain('%PDF-1.4');

    // 7C. App 3 (pageStaffPwa — :4102 Staff Mobile CMMS Work-Order Ticket)
    const staffParityResults = await pageStaffPwa.evaluate(async () => {
      const cmmsRes = await fetch('/api/staff/create-cmms-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          unitId: 'UNIT-101',
          roomNumber: '101',
          defectCategory: 'HVAC_GEOTHERMAL',
          severity: 'URGENT',
          description: 'Geothermal valve actuator calibration',
        }),
      });
      return {
        cmmsStatus: cmmsRes.status,
        cmmsBody: (await cmmsRes.json()) as {
          ok: boolean;
          status: string;
        },
      };
    });

    expect(staffParityResults.cmmsStatus).toBe(200);
    expect(staffParityResults.cmmsBody.status).toBe('DISPATCHED_TO_CMMS');

    // 7D. App 4 (pageGuestSuperApp — :4103 SuperApp 5D Thermal Bath Solver & PDF Statement)
    const superAppParityResults = await pageGuestSuperApp.evaluate(async () => {
      const bathPayload = {
        bathSuiteId: 'BATH-SULTAN-01',
        suiteName: 'Sultan Aile Banyosu #1',
        slotWindow: '10:00 - 11:30',
        priceTry: '1200.00',
        guestsCount: 4,
      };

      const firstBathRes = await fetch('/api/superapp/book-thermal-bath', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bathPayload),
      });

      const secondBathRes = await fetch('/api/superapp/book-thermal-bath', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bathPayload),
      });

      const pdfRes = await fetch('/api/superapp/documents/pdf?type=GIDER_PUSULASI_041');
      const pdfText = await pdfRes.text();

      return {
        firstBathStatus: firstBathRes.status,
        firstBathBody: (await firstBathRes.json()) as {
          ok: boolean;
          turnaroundMinutes: number;
          geothermalHeaderValidated: boolean;
        },
        secondBathStatus: secondBathRes.status,
        secondBathBody: (await secondBathRes.json()) as {
          ok: boolean;
          error: string;
        },
        pdfStatus: pdfRes.status,
        pdfContentType: pdfRes.headers.get('content-type') ?? '',
        pdfText,
      };
    });

    expect(superAppParityResults.firstBathStatus).toBe(200);
    expect(superAppParityResults.firstBathBody.turnaroundMinutes).toBe(25);
    expect(superAppParityResults.firstBathBody.geothermalHeaderValidated).toBe(true);
    expect(superAppParityResults.secondBathStatus).toBe(409);
    expect(superAppParityResults.secondBathBody.error).toBe('SLOT_ALREADY_BOOKED_GIST_EXCLUSION');
    expect(superAppParityResults.pdfStatus).toBe(200);
    expect(superAppParityResults.pdfContentType).toContain('application/pdf');
    expect(superAppParityResults.pdfText).toContain('%PDF-1.4');

    // 7E. Normalized Relational PostgreSQL 17 Tables Verification
    const flushRes = await pagePortal.evaluate(async () => {
      const res = await fetch('/api/persistence/flush-to-postgres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          vknId: '9990001111',
          procedureName: 'chromium.4app.wave62.relational.flush',
        }),
      });
      return {
        status: res.status,
        body: (await res.json()) as { persisted: boolean; status: string },
      };
    });

    expect(flushRes.status).toBe(200);
    expect(flushRes.body.persisted).toBe(true);

    const pgAdapter = new LivePostgresWriteThroughAdapter();
    const relationalCounts = await pgAdapter.queryRelationalTableCountsFromPostgresAsync('default-tenant');

    expect(relationalCounts.units).toBeGreaterThan(0);
    expect(relationalCounts.reservations).toBeGreaterThan(0);
    expect(relationalCounts.folios).toBeGreaterThan(0);
    expect(relationalCounts.posChecks).toBeGreaterThan(0);
    expect(relationalCounts.hkTasks).toBeGreaterThan(0);
  });

  // ===========================================================================
  // Test 8 — Post-Wave-70 Complete Production Parity & Anti-Fake Verification
  // Across All 4 Apps (:4100–:4103)
  // ===========================================================================
  it('8. Post-Wave-70 Complete Production Parity & Anti-Fake Verification Across All 4 Apps (:4100–:4103)', async () => {
    const portalUrl = cluster.urls.portal;
    const posUrl = cluster.urls.posKds;
    const staffUrl = cluster.urls.staffPwa;
    const superAppUrl = cluster.urls.guestSuperApp;

    // -------------------------------------------------------------------------
    // 8.1 Bidirectional Relational PostgreSQL Persistence
    // -------------------------------------------------------------------------
    const pgFlushAndStatus = await pagePortal.evaluate(async () => {
      await fetch('/api/simulation/seed-narven-resort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: 'default-tenant' }),
      });
      await fetch('/api/simulation/seed-narven-resort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: 'TENANT_NARVEN_01' }),
      });

      const statusRes = await fetch('/api/persistence/status?tenantId=default-tenant');
      const flushDefaultRes = await fetch('/api/persistence/flush-to-postgres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'default-tenant',
          vknId: '9990001111',
          procedureName: 'wave70.e2e.test8.relational.flush.default',
        }),
      });
      const flushNarvenRes = await fetch('/api/persistence/flush-to-postgres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'TENANT_NARVEN_01',
          vknId: '9990001111',
          procedureName: 'wave70.e2e.test8.relational.flush.narven',
        }),
      });
      return {
        statusCode: statusRes.status,
        statusBody: (await statusRes.json()) as {
          ok: boolean;
          connected: boolean;
          livePostgresEnabled?: boolean;
        },
        flushDefaultStatus: flushDefaultRes.status,
        flushDefaultBody: (await flushDefaultRes.json()) as { persisted: boolean },
        flushNarvenStatus: flushNarvenRes.status,
        flushNarvenBody: (await flushNarvenRes.json()) as { persisted: boolean },
      };
    });

    expect(pgFlushAndStatus.statusCode).toBe(200);
    expect(pgFlushAndStatus.flushDefaultStatus).toBe(200);
    expect(pgFlushAndStatus.flushDefaultBody.persisted).toBe(true);
    expect(pgFlushAndStatus.flushNarvenStatus).toBe(200);
    expect(pgFlushAndStatus.flushNarvenBody.persisted).toBe(true);

    const livePostgresEnabled =
      pgFlushAndStatus.statusBody.livePostgresEnabled ?? pgFlushAndStatus.statusBody.connected;

    if (livePostgresEnabled) {
      const pgAdapter = new LivePostgresWriteThroughAdapter();

      await pgAdapter.updateRelationalReservationGuestAsync(
        'default-tenant',
        'RES-NRV-ARRIVAL-01',
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
      );
      await pgAdapter.updateRelationalReservationGuestAsync(
        'TENANT_NARVEN_01',
        'RES-NRV-ARRIVAL-01',
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
      );

      const snapDefault = await pgAdapter.loadTenantSnapshotFromPostgresAsync('default-tenant');
      const snapResDefault = snapDefault?.reservations.find(
        (r) => (r as Record<string, unknown>)['reservationId'] === 'RES-NRV-ARRIVAL-01',
      ) as Record<string, unknown> | undefined;
      expect(snapResDefault?.['guestName']).toBe(
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
      );

      const snapNarven = await pgAdapter.loadTenantSnapshotFromPostgresAsync('TENANT_NARVEN_01');
      const snapResNarven = snapNarven?.reservations.find(
        (r) => (r as Record<string, unknown>)['reservationId'] === 'RES-NRV-ARRIVAL-01',
      ) as Record<string, unknown> | undefined;
      expect(snapResNarven?.['guestName']).toBe(
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
      );

      const restoreVerification = await pagePortal.evaluate(async () => {
        const restoreDefault = await fetch('/api/persistence/restore-from-postgres', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId: 'default-tenant' }),
        });
        const restoreNarven = await fetch('/api/persistence/restore-from-postgres', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId: 'TENANT_NARVEN_01' }),
        });
        const liveDefault = await fetch('/api/live-state?tenantId=default-tenant');
        const liveNarven = await fetch('/api/live-state?tenantId=TENANT_NARVEN_01');
        return {
          restoreDefaultStatus: restoreDefault.status,
          restoreDefaultBody: (await restoreDefault.json()) as {
            ok: boolean;
            restored: boolean;
          },
          restoreNarvenStatus: restoreNarven.status,
          restoreNarvenBody: (await restoreNarven.json()) as {
            ok: boolean;
            restored: boolean;
          },
          liveDefaultBody: (await liveDefault.json()) as {
            reservations: Record<string, { guestName?: string }>;
          },
          liveNarvenBody: (await liveNarven.json()) as {
            reservations: Record<string, { guestName?: string }>;
          },
        };
      });

      expect(restoreVerification.restoreDefaultStatus).toBe(200);
      expect(restoreVerification.restoreDefaultBody.restored).toBe(true);
      expect(
        restoreVerification.liveDefaultBody.reservations['RES-NRV-ARRIVAL-01']?.guestName,
      ).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');

      expect(restoreVerification.restoreNarvenStatus).toBe(200);
      expect(restoreVerification.restoreNarvenBody.restored).toBe(true);
      expect(
        restoreVerification.liveNarvenBody.reservations['RES-NRV-ARRIVAL-01']?.guestName,
      ).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');
    }

    // -------------------------------------------------------------------------
    // 8.2 True Iterative Night Audit & Discrepancy Resolution (PMS-10)
    // -------------------------------------------------------------------------
    const nightAuditResults = await pagePortal.evaluate(async () => {
      const resolveDiscRes = await fetch('/api/pms/night-audit-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESOLVE_DISCREPANCY',
          actionType: 'RESOLVE_DISCREPANCY',
          targetId: 'DISC-204',
          resolutionChoice: 'CONFIRM_HK_SLEEP_SKIP',
        }),
      });
      const noShowRes = await fetch('/api/pms/night-audit-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PROCESS_NO_SHOW',
          actionType: 'PROCESS_NO_SHOW',
          targetId: 'RES-NRV-NOSHOW-01',
        }),
      });
      const rolloverRes = await fetch('/api/pms/night-audit-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'EXECUTE_EOD_ROLLOVER',
          actionType: 'EXECUTE_EOD_ROLLOVER',
        }),
      });
      return {
        resolveDiscStatus: resolveDiscRes.status,
        resolveDiscBody: (await resolveDiscRes.json()) as { ok: boolean },
        noShowStatus: noShowRes.status,
        noShowBody: (await noShowRes.json()) as { ok: boolean },
        rolloverStatus: rolloverRes.status,
        rolloverBody: (await rolloverRes.json()) as {
          ok: boolean;
          staysProcessedCount?: number;
          staysProcessed?: number;
          foliosPostedCount?: number;
          lastNightAuditClosure?: {
            staysProcessedCount?: number;
            foliosPostedCount?: number;
          };
        },
      };
    });

    expect(nightAuditResults.resolveDiscStatus).toBe(200);
    expect(nightAuditResults.resolveDiscBody.ok).toBe(true);
    expect(nightAuditResults.noShowStatus).toBe(200);
    expect(nightAuditResults.noShowBody.ok).toBe(true);
    expect(nightAuditResults.rolloverStatus).toBe(200);
    expect(nightAuditResults.rolloverBody.ok).toBe(true);

    const activeStaysOrFoliosPosted =
      nightAuditResults.rolloverBody.staysProcessedCount ??
      nightAuditResults.rolloverBody.staysProcessed ??
      nightAuditResults.rolloverBody.foliosPostedCount ??
      nightAuditResults.rolloverBody.lastNightAuditClosure?.staysProcessedCount ??
      nightAuditResults.rolloverBody.lastNightAuditClosure?.foliosPostedCount ??
      0;
    expect(activeStaysOrFoliosPosted).toBeGreaterThanOrEqual(2);

    // -------------------------------------------------------------------------
    // 8.3 Zero-Backdoor Staff IAM Auth & Real RSA-2048 XAdES-BES Signature
    // -------------------------------------------------------------------------
    const hackerAuthRes = await fetch(`${portalUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorId: 'UNKNOWN-HACKER-99',
        pinCode: '9999',
      }),
    });
    const hackerAuthBody = (await hackerAuthRes.json()) as { ok: boolean };
    expect(hackerAuthRes.status).toBe(401);
    expect(hackerAuthBody.ok).toBe(false);

    const gmAuthRes = await fetch(`${portalUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorId: 'USR-EXEC-GM-01',
        pinCode: '1234',
        workstationId: 'WS-FO-01',
        stationId: 'WS-FO-01',
      }),
    });
    const gmAuthBody = (await gmAuthRes.json()) as {
      ok: boolean;
      authenticated: boolean;
      sessionSignatureVerified: boolean;
    };
    const gmSetCookie = gmAuthRes.headers.get('set-cookie') ?? '';
    expect(gmAuthRes.status).toBe(200);
    expect(gmAuthBody.ok).toBe(true);
    expect(gmAuthBody.authenticated).toBe(true);
    expect(gmAuthBody.sessionSignatureVerified).toBe(true);
    expect(gmSetCookie).toContain('panoptesh_session=');

    const outboxAndDaemonResults = await pagePortal.evaluate(async () => {
      const outboxRes = await fetch('/api/outbox/dispatch-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: 'default-tenant' }),
      });
      const daemonRes = await fetch('/api/hardware/daemon-status?tenantId=default-tenant');
      return {
        outboxStatus: outboxRes.status,
        outboxBody: (await outboxRes.json()) as {
          ok: boolean;
          xadesSignatureValid: boolean;
          dispatchedCount: number;
        },
        daemonStatus: daemonRes.status,
        daemonBody: (await daemonRes.json()) as {
          ok: boolean;
          gmp3TlvReady: boolean;
          desfireApduReady: boolean;
          pciVaultReady: boolean;
        },
      };
    });

    expect(outboxAndDaemonResults.outboxStatus).toBe(200);
    expect(outboxAndDaemonResults.outboxBody.ok).toBe(true);
    expect(outboxAndDaemonResults.outboxBody.xadesSignatureValid).toBe(true);

    expect(outboxAndDaemonResults.daemonStatus).toBe(200);
    expect(outboxAndDaemonResults.daemonBody.ok).toBe(true);
    expect(outboxAndDaemonResults.daemonBody.gmp3TlvReady).toBe(true);
    expect(outboxAndDaemonResults.daemonBody.desfireApduReady).toBe(true);
    expect(outboxAndDaemonResults.daemonBody.pciVaultReady).toBe(true);

    // -------------------------------------------------------------------------
    // 8.4 Multi-Booking Tape Chart, Date-Horizon Fetch & Group Rooming Import (PMS-01)
    // -------------------------------------------------------------------------
    const pms01Nav = await pagePortal.goto(`${portalUrl}/?screen=PMS-01`, {
      waitUntil: 'domcontentloaded',
    });
    expect(pms01Nav?.status()).toBe(200);

    const unit101BarCount = await pagePortal
      .locator('tr[data-unit-row="101"] .tape-res-bar')
      .count();
    expect(unit101BarCount).toBeGreaterThanOrEqual(2);

    const tapeAndGroupResults = await pagePortal.evaluate(async () => {
      const gridRes = await fetch('/api/pms/tape-chart-grid?startDate=2026-07-16&days=10');
      const groupRes = await fetch('/api/pms/group-rooming-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupCode: 'GRP-WAVE70-MICE',
          agencyName: 'TUI / SanTSG Executive MICE',
          rows: [
            {
              reservationId: 'RES-GRP70-01',
              guestName: 'Prof. Dr. Ahmet Demir',
              unitNumber: '105',
              checkInDate: '2026-07-17',
              checkOutDate: '2026-07-21',
              rateTry: '4600.00',
            },
            {
              reservationId: 'RES-GRP70-02',
              guestName: 'Doç. Dr. Zeynep Arslan',
              unitNumber: '106',
              checkInDate: '2026-07-17',
              checkOutDate: '2026-07-21',
              rateTry: '4600.00',
            },
            {
              reservationId: 'RES-GRP70-03',
              guestName: 'Dr. Kerem Yılmaz',
              unitNumber: '107',
              checkInDate: '2026-07-17',
              checkOutDate: '2026-07-21',
              rateTry: '4600.00',
            },
          ],
        }),
      });
      return {
        gridStatus: gridRes.status,
        gridBody: (await gridRes.json()) as {
          ok: boolean;
          dateHeaders?: unknown[];
          dateColumns?: unknown[];
        },
        groupStatus: groupRes.status,
        groupBody: (await groupRes.json()) as {
          ok: boolean;
          importedCount: number;
        },
      };
    });

    expect(tapeAndGroupResults.gridStatus).toBe(200);
    expect(tapeAndGroupResults.gridBody.ok).toBe(true);
    const dateHeadersList =
      tapeAndGroupResults.gridBody.dateHeaders ??
      tapeAndGroupResults.gridBody.dateColumns ??
      [];
    expect(dateHeadersList.length).toBe(10);

    expect(tapeAndGroupResults.groupStatus).toBe(200);
    expect(tapeAndGroupResults.groupBody.ok).toBe(true);
    expect(tapeAndGroupResults.groupBody.importedCount).toBeGreaterThanOrEqual(2);

    // -------------------------------------------------------------------------
    // 8.5 Mutable Folio Line Transfer, Payment Tender Settlement & Multi-Page PDF xref (PMS-05 & :4101)
    // -------------------------------------------------------------------------
    const folioAndPortalPdfResults = await pagePortal.evaluate(async () => {
      const settleRes = await fetch('/api/pms/folio-settle-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folioId: 'FOL-001',
          windowNumber: 2,
          tenderType: 'CREDIT_CARD_EFT_POS',
          amountTry: '640.00',
        }),
      });
      const pdfRes = await fetch(
        '/documents/pdf-download?docType=FOLIO_TAX_INVOICE&refId=FOL-001',
      );
      return {
        settleStatus: settleRes.status,
        settleBody: (await settleRes.json()) as {
          ok: boolean;
          newWindowBalanceTry?: string;
          windowBalanceTry?: string;
          updatedWindowBalanceTry?: string;
        },
        pdfStatus: pdfRes.status,
        pdfText: await pdfRes.text(),
      };
    });

    expect(folioAndPortalPdfResults.settleStatus).toBe(200);
    expect(folioAndPortalPdfResults.settleBody.ok).toBe(true);
    const settledWindow2Balance =
      folioAndPortalPdfResults.settleBody.newWindowBalanceTry ??
      folioAndPortalPdfResults.settleBody.windowBalanceTry ??
      folioAndPortalPdfResults.settleBody.updatedWindowBalanceTry;
    expect(settledWindow2Balance).toBe('0.00');

    expect(folioAndPortalPdfResults.pdfStatus).toBe(200);
    expect(folioAndPortalPdfResults.pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(folioAndPortalPdfResults.pdfText).toContain('xref');
    expect(folioAndPortalPdfResults.pdfText).toContain('startxref');

    await pagePosKds.goto(`${posUrl}/pos`, { waitUntil: 'domcontentloaded' });
    const posPdfAndVoidResults = await pagePosKds.evaluate(async (supervisorPin) => {
      const adisyonRes = await fetch('/api/pos/adisyon-pdf?checkId=CHK-101');
      const adisyonText = await adisyonRes.text();

      const voidRejectRes = await fetch('/api/pos/void-or-comp-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-101',
          itemCode: 'PLU-101',
          itemName: 'Kıymalı Narven Pidesi',
          amountTry: '250.00',
          operation: 'MANAGER_VOID',
          managerActorId: 'ACTOR-POS-CAPTAIN-01',
          managerPin: '0000',
          reasonCode: 'UNAUTHORIZED_ATTEMPT',
        }),
      });

      const voidAcceptRes = await fetch('/api/pos/void-or-comp-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkId: 'CHK-101',
          itemCode: 'PLU-101',
          itemName: 'Kıymalı Narven Pidesi',
          amountTry: '250.00',
          operation: 'MANAGER_VOID',
          managerActorId: 'ACTOR-POS-CAPTAIN-01',
          managerPin: supervisorPin,
          reasonCode: 'VIP_COMP_OR_KITCHEN_REFIRE',
        }),
      });

      return {
        adisyonStatus: adisyonRes.status,
        adisyonText,
        voidRejectStatus: voidRejectRes.status,
        voidRejectBody: (await voidRejectRes.json()) as { ok: boolean },
        voidAcceptStatus: voidAcceptRes.status,
        voidAcceptBody: (await voidAcceptRes.json()) as { ok: boolean },
      };
    }, TEST_STAFF_PINS['ACTOR-POS-CAPTAIN-01']!);

    expect(posPdfAndVoidResults.adisyonStatus).toBe(200);
    expect(posPdfAndVoidResults.adisyonText.startsWith('%PDF-1.4')).toBe(true);
    expect(posPdfAndVoidResults.adisyonText).toContain('xref');
    expect(posPdfAndVoidResults.adisyonText).toContain('startxref');

    expect(posPdfAndVoidResults.voidRejectStatus).toBe(401);
    expect(posPdfAndVoidResults.voidRejectBody.ok).toBe(false);
    expect(posPdfAndVoidResults.voidAcceptStatus).toBe(200);
    expect(posPdfAndVoidResults.voidAcceptBody.ok).toBe(true);

    // -------------------------------------------------------------------------
    // 8.6 De-Mulleted Department Screens (Depts 01–20), :4102 Preventive Maintenance & :4103 Express Checkout
    // -------------------------------------------------------------------------
    const exec01aNav = await pagePortal.goto(`${portalUrl}/?screen=EXEC-01A`, {
      waitUntil: 'domcontentloaded',
    });
    expect(exec01aNav?.status()).toBe(200);
    const exec01aHtml = await pagePortal.content();
    const liveGovIdx = exec01aHtml.indexOf('dept01-live-governance-grid');
    const refSpecIdx = exec01aHtml.indexOf('dept-reference-spec-drawer');
    expect(liveGovIdx).toBeGreaterThan(-1);
    expect(refSpecIdx).toBeGreaterThan(-1);
    expect(liveGovIdx).toBeLessThan(refSpecIdx);

    await pageStaffPwa.goto(`${staffUrl}/hk`, { waitUntil: 'domcontentloaded' });
    const staffPmResult = await pageStaffPwa.evaluate(async () => {
      const res = await fetch('/api/staff/log-preventive-maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: 'ASSET-KALE-LOCK-304',
          unitOrZoneId: 'Room 304 (Deluxe Thermal)',
          taskType: 'DEMIRBAS_INVENTORY_AUDIT',
          sparePartSku: 'SPARE-CR123A-LITHIUM-PACK',
          sparePartQtyUsed: 1,
          technicianId: 'TECH-HASAN-04',
        }),
      });
      return {
        status: res.status,
        body: (await res.json()) as { ok: boolean; demirbasVerified: boolean },
      };
    });
    expect(staffPmResult.status).toBe(200);
    expect(staffPmResult.body.ok).toBe(true);
    expect(staffPmResult.body.demirbasVerified).toBe(true);

    const pciVaultUrl = cluster.hardwareDaemons?.pciTokenizationVault?.url;
    expect(pciVaultUrl).toBeTruthy();
    const tokenizeRes = await fetch(`${pciVaultUrl}/api/pci/tokenize`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-pci-service-token': pciServiceToken,
      },
      body: JSON.stringify({
        pan: '4111111111111111',
        expiryMonth: 12,
        expiryYear: 2028,
        cvv: '123',
        isVirtualCreditCard: false,
      }),
    });
    expect(tokenizeRes.status).toBe(200);
    const { token: expressCheckoutPaymentToken } = (await tokenizeRes.json()) as { token: string };

    await pageGuestSuperApp.goto(`${superAppUrl}/`, { waitUntil: 'domcontentloaded' });
    const superAppCheckoutResult = await pageGuestSuperApp.evaluate(async (paymentToken) => {
      const res = await fetch('/api/superapp/express-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservationId: 'RES-NRV-ARRIVAL-01',
          roomNumber: 'Thermal Suite 402',
          guestName: 'Prof. Dr. İrem Çelik',
          paymentMethod: 'SAVED_VCC_TOKEN',
          paymentToken,
          requestEArsivInvoice: true,
        }),
      });
      return {
        status: res.status,
        body: (await res.json()) as {
          ok: boolean;
          remainingFolioBalanceTry?: string;
          data?: { remainingFolioBalanceTry?: string };
        },
      };
    }, expressCheckoutPaymentToken);
    expect(superAppCheckoutResult.status).toBe(200);
    expect(superAppCheckoutResult.body.ok).toBe(true);
    const remainingBalance =
      superAppCheckoutResult.body.remainingFolioBalanceTry ??
      superAppCheckoutResult.body.data?.remainingFolioBalanceTry;
    expect(remainingBalance).toBe('0.00');
  }, 90000);
});
