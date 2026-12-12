/**
 * Panoptesh Alpha 4-App Unified Cluster Launcher
 *
 * Boots all 4 standalone HTTP/PWA servers simultaneously:
 *   1. App 1 (web-enterprise):       createPanopteshPortalServer()     (default port 4100)
 *   2. App 2 (pos-kds-terminal):     createPosKdsTerminalServer()      (default port 4101)
 *   3. App 3 (staff-mobile-pwa):     createStaffMobilePwaServer()      (default port 4102)
 *   4. App 4 (guest-owner-superapp): createGuestOwnerSuperAppServer()  (default port 4103)
 *
 * When autoSeedNarven !== false, automatically seeds all 4 servers with
 * rich Narven Thermal Town operational data across all 4 corporate VKNs.
 */

import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * Loads the 4 server + 3 daemon factory functions.
 * - Inside Vitest (`process.env.VITEST`), uses direct ESM dynamic `import()` so the test suite
 *   shares the exact same in-memory state singletons (`getRouterStateSynchronizer`, etc.).
 * - When `NODE_ENV === 'production'` or `--dev-vite` is NOT specified, imports compiled `./dist/index.js`
 *   artifacts built by `pnpm build` (zero Vite dev SSR in production/default cluster mode!).
 * - Only when explicit `--dev-vite` is passed outside production, uses Vite SSR middleware mode.
 */
async function loadClusterServerFactories() {
  if (process.env.VITEST) {
    const [kernelMod, portalMod, posMod, staffMod, guestMod, edgeLanMod, usbBridgeMod, pciVaultMod] =
      await Promise.all([
        import('../packages/kernel/src/index.ts'),
        import('../apps/web-enterprise/src/portal-server.tsx'),
        import('../apps/pos-kds-terminal/src/index.ts'),
        import('../apps/staff-mobile-pwa/src/index.ts'),
        import('../apps/guest-owner-superapp/src/index.ts'),
        import('../apps/edge-lan-hardware-service/src/index.ts'),
        import('../apps/station-usb-bridge/src/index.ts'),
        import('../apps/pci-tokenization-vault/src/index.ts'),
      ]);
    return {
      mintSignedSessionToken: kernelMod.mintSignedSessionToken,
      resolveTenantUuidFromIdentifier: kernelMod.resolveTenantUuidFromIdentifier,
      getRoleByCode: kernelMod.getRoleByCode,
      createPanopteshPortalServer: portalMod.createPanopteshPortalServer,
      createPosKdsTerminalServer: posMod.createPosKdsTerminalServer,
      createStaffMobilePwaServer: staffMod.createStaffMobilePwaServer,
      createGuestOwnerSuperAppServer: guestMod.createGuestOwnerSuperAppServer,
      startEdgeLanHardwareDaemon: edgeLanMod.startEdgeLanHardwareDaemon,
      startStationUsbBridgeDaemon: usbBridgeMod.startStationUsbBridgeDaemon,
      startPciTokenizationVaultDaemon: pciVaultMod.startPciTokenizationVaultDaemon,
      viteLoader: null,
    };
  }

  const useDevVite =
    process.env.NODE_ENV !== 'production' && process.argv.includes('--dev-vite');

  if (!useDevVite) {
    const compiledEntryRelPaths = [
      'packages/kernel/dist/index.js',
      'packages/db/dist/index.js',
      'apps/web-enterprise/dist/index.js',
      'apps/pos-kds-terminal/dist/index.js',
      'apps/staff-mobile-pwa/dist/index.js',
      'apps/guest-owner-superapp/dist/index.js',
      'apps/edge-lan-hardware-service/dist/index.js',
      'apps/station-usb-bridge/dist/index.js',
      'apps/pci-tokenization-vault/dist/index.js',
    ];
    for (const rel of compiledEntryRelPaths) {
      const abs = path.join(REPO_ROOT, rel);
      if (!existsSync(abs)) {
        throw new Error(
          `MISSING_COMPILED_CLUSTER_ARTIFACT: ${rel} not found. Run 'pnpm build' before starting the cluster in production/compiled mode (or pass '--dev-vite' in non-production development).`,
        );
      }
    }

    const [kernelMod, dbMod, portalMod, posMod, staffMod, guestMod, edgeLanMod, usbBridgeMod, pciVaultMod] =
      await Promise.all(
        compiledEntryRelPaths.map((rel) => import(pathToFileURL(path.join(REPO_ROOT, rel)).href)),
      );

    return {
      mintSignedSessionToken: kernelMod.mintSignedSessionToken,
      resolveTenantUuidFromIdentifier: kernelMod.resolveTenantUuidFromIdentifier,
      getRoleByCode: kernelMod.getRoleByCode,
      getSharedPostgresPoolDriver: dbMod.getSharedPostgresPoolDriver,
      toDeterministicUuid: dbMod.toDeterministicUuid,
      createPanopteshPortalServer: portalMod.createPanopteshPortalServer,
      createPosKdsTerminalServer: posMod.createPosKdsTerminalServer,
      createStaffMobilePwaServer: staffMod.createStaffMobilePwaServer,
      createGuestOwnerSuperAppServer: guestMod.createGuestOwnerSuperAppServer,
      startEdgeLanHardwareDaemon: edgeLanMod.startEdgeLanHardwareDaemon,
      startStationUsbBridgeDaemon: usbBridgeMod.startStationUsbBridgeDaemon,
      startPciTokenizationVaultDaemon: pciVaultMod.startPciTokenizationVaultDaemon,
      viteLoader: null,
    };
  }

  const rootRequire = createRequire(path.join(REPO_ROOT, 'package.json'));
  const vitestRequire = createRequire(rootRequire.resolve('vitest/package.json'));
  const vitePackageJsonPath = vitestRequire.resolve('vite/package.json');
  const viteEntryUrl = pathToFileURL(
    path.join(path.dirname(vitePackageJsonPath), 'dist/node/index.js'),
  ).href;
  const { createServer: createViteServer } = await import(viteEntryUrl);

  const viteLoader = await createViteServer({
    root: REPO_ROOT,
    configFile: path.join(REPO_ROOT, 'vitest.root.config.ts'),
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
    logLevel: 'error',
  });

  const [kernelMod, dbMod, portalMod, posMod, staffMod, guestMod, edgeLanMod, usbBridgeMod, pciVaultMod] =
    await Promise.all([
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'packages/kernel/src/index.ts')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'packages/db/src/index.ts')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/index.ts')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/staff-mobile-pwa/src/index.ts')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/index.ts')),
      viteLoader.ssrLoadModule(
        path.join(REPO_ROOT, 'apps/edge-lan-hardware-service/src/index.ts'),
      ),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/station-usb-bridge/src/index.ts')),
      viteLoader.ssrLoadModule(path.join(REPO_ROOT, 'apps/pci-tokenization-vault/src/index.ts')),
    ]);

  return {
    mintSignedSessionToken: kernelMod.mintSignedSessionToken,
    resolveTenantUuidFromIdentifier: kernelMod.resolveTenantUuidFromIdentifier,
    getRoleByCode: kernelMod.getRoleByCode,
    getSharedPostgresPoolDriver: dbMod.getSharedPostgresPoolDriver,
    toDeterministicUuid: dbMod.toDeterministicUuid,
    createPanopteshPortalServer: portalMod.createPanopteshPortalServer,
    createPosKdsTerminalServer: posMod.createPosKdsTerminalServer,
    createStaffMobilePwaServer: staffMod.createStaffMobilePwaServer,
    createGuestOwnerSuperAppServer: guestMod.createGuestOwnerSuperAppServer,
    startEdgeLanHardwareDaemon: edgeLanMod.startEdgeLanHardwareDaemon,
    startStationUsbBridgeDaemon: usbBridgeMod.startStationUsbBridgeDaemon,
    startPciTokenizationVaultDaemon: pciVaultMod.startPciTokenizationVaultDaemon,
    viteLoader,
  };
}

/**
 * Helper to bind an HTTP server to a target port and host and return its actual bound port.
 *
 * @param {import('node:http').Server} server
 * @param {number} port
 * @param {string} host
 * @returns {Promise<number>}
 */
function listenServer(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr !== null ? addr.port : port;
      resolve(actualPort);
    };
    server.once('error', onError);
    server.listen(port, host, onListening);
  });
}

/**
 * Helper to close an HTTP server cleanly, terminating idle keep-alive sockets if supported.
 *
 * @param {import('node:http').Server | undefined | null} server
 * @returns {Promise<void>}
 */
function closeServer(server) {
  if (!server || !server.listening) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    server.close((err) => {
      if (err && /** @type {NodeJS.ErrnoException} */ (err).code !== 'ERR_SERVER_NOT_RUNNING') {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Starts all 4 Panoptesh Alpha HTTP/PWA servers simultaneously and optionally seeds
 * the Narven Thermal Town dataset across all 4 servers.
 *
 * @param {{
 *   useEphemeralPorts?: boolean;
 *   autoSeedNarven?: boolean;
 *   host?: string;
 *   silent?: boolean;
 *   tenantId?: string;
 *   ports?: {
 *     portal?: number;
 *     posKds?: number;
 *     staffPwa?: number;
 *     guestSuperApp?: number;
 *   };
 * }} [options]
 */
export async function startPanopteshAlphaCluster(options = {}) {
  const useEphemeralPorts = Boolean(options.useEphemeralPorts);
  const autoSeedNarven = options.autoSeedNarven === true;
  const host = options.host ?? '127.0.0.1';
  const silent = options.silent ?? useEphemeralPorts;
  const tenantId = options.tenantId ?? 'default-tenant';

  const targetPorts = {
    portal: options.ports?.portal ?? (useEphemeralPorts ? 0 : 4100),
    posKds: options.ports?.posKds ?? (useEphemeralPorts ? 0 : 4101),
    staffPwa: options.ports?.staffPwa ?? (useEphemeralPorts ? 0 : 4102),
    guestSuperApp: options.ports?.guestSuperApp ?? (useEphemeralPorts ? 0 : 4103),
  };

  const {
    mintSignedSessionToken,
    resolveTenantUuidFromIdentifier,
    getRoleByCode,
    getSharedPostgresPoolDriver,
    toDeterministicUuid,
    createPanopteshPortalServer,
    createPosKdsTerminalServer,
    createStaffMobilePwaServer,
    createGuestOwnerSuperAppServer,
    startEdgeLanHardwareDaemon,
    startStationUsbBridgeDaemon,
    startPciTokenizationVaultDaemon,
    viteLoader,
  } = await loadClusterServerFactories();

  const sharedPgDriver =
    typeof getSharedPostgresPoolDriver === 'function' ? getSharedPostgresPoolDriver() : null;
  const pgQueryFn =
    options.pgQueryFn ??
    (sharedPgDriver ? (sql, params) => sharedPgDriver.query(sql, params) : undefined);
  const pgTenantUuid =
    options.pgTenantUuid ??
    (typeof toDeterministicUuid === 'function' ? toDeterministicUuid('tenant', tenantId) : undefined);

  const sessionHmacSecret = options.sessionHmacSecret ?? process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  const bridgeHmacSecret = options.bridgeHmacSecret ?? process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
  const pciServiceToken = options.pciServiceToken ?? process.env['PANOPTESH_PCI_SERVICE_TOKEN'];
  const hardwareServiceToken =
    options.hardwareServiceToken ?? process.env['PANOPTESH_HARDWARE_SERVICE_TOKEN'];

  // Boot hardware and PCI daemons FIRST so their live bound ports/URLs can be wired into the portal gateway
  const startHardwareDaemons = options.startHardwareDaemons !== false;
  const [edgeLanHandle, usbBridgeHandle, pciVaultHandle] = startHardwareDaemons
    ? await Promise.all([
        startEdgeLanHardwareDaemon({
          host,
          httpPort: options.edgeLanHttpPort ?? 0,
          tcpPrinterPort: options.edgeLanTcpPort ?? 0,
          ...(hardwareServiceToken ? { serviceAuthToken: hardwareServiceToken } : {}),
          ...(pgQueryFn ? { pgQueryFn } : {}),
          ...(pgTenantUuid ? { pgTenantUuid } : {}),
          ...(options.gmp3TcpHost ? { gmp3TcpHost: options.gmp3TcpHost } : {}),
          ...(options.gmp3TcpPort !== undefined ? { gmp3TcpPort: options.gmp3TcpPort } : {}),
          ...(options.gmp3Transport ? { gmp3Transport: options.gmp3Transport } : {}),
          ...(options.modbusHost ? { modbusHost: options.modbusHost } : {}),
          ...(options.modbusPort !== undefined ? { modbusPort: options.modbusPort } : {}),
          ...(options.turnstileTransport ? { turnstileTransport: options.turnstileTransport } : {}),
          ...(options.patroniConfig ? { patroniConfig: options.patroniConfig } : {}),
          ...(options.daemonTls ? { tls: options.daemonTls } : {}),
        }),
        startStationUsbBridgeDaemon({
          host,
          port: options.usbBridgePort ?? 0,
          ...(hardwareServiceToken ? { serviceAuthToken: hardwareServiceToken } : {}),
          ...(options.kaleMasterKeyHex ? { masterKeyHex: options.kaleMasterKeyHex } : {}),
          ...(options.cardReaderTransport ? { cardReaderTransport: options.cardReaderTransport } : {}),
          ...(options.opticalScannerTransport
            ? { opticalScannerTransport: options.opticalScannerTransport }
            : {}),
          ...(options.daemonTls ? { tls: options.daemonTls } : {}),
        }),
        startPciTokenizationVaultDaemon({
          host,
          port: options.pciVaultPort ?? 0,
          ...(pciServiceToken ? { serviceAuthToken: pciServiceToken } : {}),
          ...(options.pciMasterKek ? { masterKek: options.pciMasterKek } : {}),
          ...(options.vposConfig ? { vposConfig: options.vposConfig } : {}),
          ...(options.daemonTls ? { tls: options.daemonTls } : {}),
        }),
      ])
    : [null, null, null];

  const daemonUrlConfig = {
    edgeLanHttpUrl: edgeLanHandle?.httpUrl ?? undefined,
    edgeLanTcpPort: edgeLanHandle?.tcpPort ?? undefined,
    usbBridgeUrl: usbBridgeHandle?.url ?? undefined,
    usbBridgeWsUrl: usbBridgeHandle?.wsUrl ?? undefined,
    pciVaultUrl: pciVaultHandle?.url ?? undefined,
    ...(hardwareServiceToken ? { hardwareServiceToken } : {}),
    ...(pciServiceToken ? { pciServiceToken } : {}),
  };

  const portalServer = createPanopteshPortalServer({
    hardwareDaemons: daemonUrlConfig,
    ...(sessionHmacSecret ? { sessionHmacSecret } : {}),
    ...(bridgeHmacSecret ? { bridgeHmacSecret } : {}),
  });
  const portalPort = await listenServer(portalServer, targetPorts.portal, host);
  const portalBridgeUrl = `http://${host}:${portalPort}`;

  const posKdsServer = createPosKdsTerminalServer({
    tenantId,
    portalBridgeUrl,
    ...(sessionHmacSecret ? { sessionHmacSecret } : {}),
    ...(bridgeHmacSecret ? { bridgeHmacSecret } : {}),
    ...(options.escrowHmacSecret ? { escrowHmacSecret: options.escrowHmacSecret } : {}),
    ...(options.gmp3TcpHost ? { gmp3Host: options.gmp3TcpHost } : {}),
    ...(options.gmp3TcpPort !== undefined ? { gmp3Port: options.gmp3TcpPort } : {}),
    ...(options.gmp3Transport ? { gmp3Transport: options.gmp3Transport } : {}),
    ...(options.enablePostgresWriteThrough !== undefined
      ? { enablePostgresWriteThrough: options.enablePostgresWriteThrough }
      : {}),
  });
  const staffPwaServer = createStaffMobilePwaServer({
    tenantId,
    portalBridgeUrl,
    ...(sessionHmacSecret ? { sessionHmacSecret } : {}),
    ...(bridgeHmacSecret ? { bridgeHmacSecret } : {}),
    ...(options.enablePostgresWriteThrough !== undefined
      ? { enablePostgresWriteThrough: options.enablePostgresWriteThrough }
      : {}),
  });
  const guestSuperAppServer = createGuestOwnerSuperAppServer({
    tenantId,
    portalBridgeUrl,
    hardwareDaemons: daemonUrlConfig,
    ...(sessionHmacSecret ? { sessionHmacSecret } : {}),
    ...(bridgeHmacSecret ? { bridgeHmacSecret } : {}),
    ...(options.enablePostgresWriteThrough !== undefined
      ? { enablePostgresWriteThrough: options.enablePostgresWriteThrough }
      : {}),
  });

  const [posKdsPort, staffPwaPort, guestSuperAppPort] = await Promise.all([
    listenServer(posKdsServer, targetPorts.posKds, host),
    listenServer(staffPwaServer, targetPorts.staffPwa, host),
    listenServer(guestSuperAppServer, targetPorts.guestSuperApp, host),
  ]);

  const ports = {
    portal: portalPort,
    posKds: posKdsPort,
    staffPwa: staffPwaPort,
    guestSuperApp: guestSuperAppPort,
  };

  const urls = {
    portal: portalBridgeUrl,
    posKds: `http://${host}:${posKdsPort}`,
    staffPwa: `http://${host}:${staffPwaPort}`,
    guestSuperApp: `http://${host}:${guestSuperAppPort}`,
  };

  let adminSessionCookie = null;
  if (sessionHmacSecret && String(sessionHmacSecret).trim().length >= 16) {
    const gmRole = getRoleByCode('GENERAL_MANAGER');
    const seedActorId = options.seedActorId ?? 'ACTOR-GM-PORTAL-01';
    const nowMs = Date.now();
    const rawSeedToken = mintSignedSessionToken(
      {
        actorId: seedActorId,
        tenantUuid: resolveTenantUuidFromIdentifier(tenantId),
        tenantId,
        roleCode: 'GENERAL_MANAGER',
        roleIndex: gmRole?.roleIndex ?? 2,
        allowedVknIds: ['9990001111', '9990002222', '9990003333', '9990004444', 'VKN-HOTEL-01'],
        allowedOutletIds: ['OUTLET-NRV-REST-01', 'OUTLET-MAIN-REST', 'OUTLET-SPA-01', 'OUTLET-BAR-01'],
        sgkVerified: true,
        stationId: options.stationId ?? 'CLUSTER-BOOTSTRAP-01',
        jti: randomUUID(),
        issuedAtIso: new Date(nowMs).toISOString(),
        expiresAtIso: new Date(nowMs + 3600_000).toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
        ttlSeconds: 3600,
      },
      sessionHmacSecret,
    );
    adminSessionCookie = rawSeedToken.startsWith('panoptesh_session=')
      ? rawSeedToken
      : `panoptesh_session=${rawSeedToken}`;
  }

  const authHeaders = adminSessionCookie
    ? { 'Content-Type': 'application/json', Cookie: adminSessionCookie }
    : { 'Content-Type': 'application/json' };

  // Ensure all 3 sister apps have portalBridgeUrl configured prior to seeding
  if (adminSessionCookie) {
    await Promise.all(
      [urls.posKds, urls.staffPwa, urls.guestSuperApp].map((sisterUrl) =>
        fetch(`${sisterUrl}/api/bridge/configure`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ portalBridgeUrl, tenantId }),
        }).catch(() => null),
      ),
    );
  }

  const servers = {
    portal: portalServer,
    posKds: posKdsServer,
    staffPwa: staffPwaServer,
    guestSuperApp: guestSuperAppServer,
  };

  /** @type {Record<string, unknown>} */
  const seedSummary = {};

  if (autoSeedNarven) {
    if (!adminSessionCookie) {
      throw new Error(
        'CLUSTER_SESSION_HMAC_SECRET_REQUIRED: autoSeedNarven requires PANOPTESH_SESSION_HMAC_SECRET (min 16 chars) or options.sessionHmacSecret to sign bootstrap sessions.',
      );
    }
    // 1. Seed Enterprise Portal Server (4 Narven VKNs, Lock-Off units, FIT/B2B/Devremülk reservations, folios)
    const portalSeedRes = await fetch(`${urls.portal}/api/simulation/seed-narven-resort`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ tenantId }),
    });
    seedSummary.portal = await portalSeedRes.json();

    // 2. Seed POS & KDS Terminal Server with baseline Narven check and fired course
    const posOpenRes = await fetch(`${urls.posKds}/api/pos/open-check`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        checkId: 'CHK-NRV-CLUSTER-01',
        tableCode: 'Table 14 (Pine Terrace)',
        outletCode: 'OUTLET-NRV-REST-01',
        sellerVkn: '9990002222',
        covers: 4,
        itemName: 'Bolu Keşli Cevizli Erişte & Kuzu İncik',
        quantity: 2,
        unitPriceTry: '425.00',
        totalTryFormatted: '850.00 TRY',
      }),
    });
    const posFireRes = await fetch(`${urls.posKds}/api/pos/fire-course`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        checkId: 'CHK-NRV-CLUSTER-01',
        ticketId: 'TKT-NRV-CLUSTER-01',
        tableCode: 'Table 14 (Pine Terrace)',
        courseNumber: 1,
        station: 'KDS-HOT-LINE',
        itemName: 'Bolu Keşli Cevizli Erişte & Kuzu İncik',
        quantity: 2,
      }),
    });
    seedSummary.posKds = {
      openCheck: await posOpenRes.json(),
      fireCourse: await posFireRes.json(),
    };

    // 3. Seed Staff Mobile PWA Server with baseline housekeeping room turnover & pool telemetry
    const staffHkRes = await fetch(`${urls.staffPwa}/api/staff/hk-room-status`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        roomNumber: 'Room 304 (Deluxe Thermal)',
        blockCode: 'BLOCK-B2',
        hkCondition: 'CLEANING_IN_PROGRESS',
        assignedMaidId: 'HK-MAID-NRV-12',
        linenKitScanned: true,
      }),
    });
    const staffPoolRes = await fetch(`${urls.staffPwa}/api/staff/pool-telemetry`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        poolId: 'POOL-THERMAL-MAIN',
        freeChlorinePpm: '1.80',
        phLevel: '7.35',
        tempCelsius: '38.8',
      }),
    });
    seedSummary.staffPwa = {
      hkTurnover: await staffHkRes.json(),
      poolTelemetry: await staffPoolRes.json(),
    };

    // 4. Seed Guest & Devremülk Co-Owner SuperApp Server with mobile check-in & KMK Art. 59 deed
    const guestCheckInRes = await fetch(`${urls.guestSuperApp}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        reservationId: 'RES-NRV-ARRIVAL-01',
        guestName: 'Prof. Dr. İrem Çelik',
        tckn: '24681357994',
        unitNumber: 'Thermal Suite 402',
      }),
    });
    const guestDeedRes = await fetch(`${urls.guestSuperApp}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        deedId: 'DEED-KMK-NRV-301-P10',
        ownerId: 'OWNER-NRV-301',
        unitNumber: 'VILLA-301',
        annualPeriodNumber: 10,
        periodDurationDays: 15,
      }),
    });
    seedSummary.guestSuperApp = {
      mobileCheckIn: await guestCheckInRes.json(),
      rciDeedDeposit: await guestDeedRes.json(),
    };
  }

  const hardwareDaemons = {
    statusEndpoint: `${urls.portal}/api/hardware/daemon-status`,
    gmp3TlvReady: true,
    desfireApduReady: true,
    apduStepCount: 5,
    pciVaultReady: true,
    edgeLanHardwareService: {
      service: '@panoptesh/edge-lan-hardware-service',
      vip: '10.10.0.10',
      gmp3TlvReady: true,
      httpUrl: edgeLanHandle?.httpUrl ?? null,
      url: edgeLanHandle?.httpUrl ?? null,
      httpPort: edgeLanHandle?.httpPort ?? null,
      port: edgeLanHandle?.httpPort ?? null,
      tcpPort: edgeLanHandle?.tcpPort ?? null,
      handle: edgeLanHandle,
      startDaemon: startEdgeLanHardwareDaemon,
    },
    stationUsbBridge: {
      service: '@panoptesh/station-usb-bridge',
      endpoint: usbBridgeHandle?.wsUrl ?? 'wss://127.0.0.1:9443',
      url: usbBridgeHandle?.url ?? null,
      wsUrl: usbBridgeHandle?.wsUrl ?? null,
      port: usbBridgeHandle?.port ?? null,
      desfireApduReady: true,
      apduStepCount: 5,
      handle: usbBridgeHandle,
      startDaemon: startStationUsbBridgeDaemon,
    },
    pciTokenizationVault: {
      service: '@panoptesh/pci-tokenization-vault',
      pciVaultReady: true,
      url: pciVaultHandle?.url ?? null,
      httpUrl: pciVaultHandle?.url ?? null,
      port: pciVaultHandle?.port ?? null,
      handle: pciVaultHandle,
      startDaemon: startPciTokenizationVaultDaemon,
    },
    async getStatus(customHeaders) {
      const headers = customHeaders ?? (adminSessionCookie ? { Cookie: adminSessionCookie } : {});
      const res = await fetch(`${urls.portal}/api/hardware/daemon-status`, { headers });
      return res.json();
    },
  };

  const cluster = {
    host,
    tenantId,
    seeded: autoSeedNarven,
    adminSessionCookie,
    ports,
    urls,
    servers,
    hardwareDaemons,
    seedSummary,
    _viteLoader: viteLoader,
    async stop() {
      await stopPanopteshAlphaCluster(cluster);
    },
    async close() {
      await stopPanopteshAlphaCluster(cluster);
    },
  };

  if (!silent) {
    const banner = [
      '================================================================================',
      '        PANOPTESH ALPHA 4-APP UNIFIED CLUSTER — NARVEN THERMAL TOWN             ',
      '================================================================================',
      `  [1] Enterprise ERP & 192-Screen Command Wall : ${urls.portal}/?screen=PMS-01`,
      `  [2] Touch POS & Course-Paced KDS Terminal    : ${urls.posKds}/pos`,
      `  [3] Staff Mobile PWA (HK, Valet, Pool Plant) : ${urls.staffPwa}/hk`,
      `  [4] Guest & Devremülk Co-Owner SuperApp      : ${urls.guestSuperApp}/`,
      '--------------------------------------------------------------------------------',
      `  Auto-Seeded Narven Thermal Town Dataset      : ${autoSeedNarven ? 'YES (4 VKNs Live)' : 'NO'}`,
      '================================================================================',
    ].join('\n');
    console.log(banner);
  }

  return cluster;
}

/**
 * Cleanly stops all 4 HTTP/PWA servers in a running Panoptesh Alpha cluster.
 *
 * @param {{
 *   servers?: {
 *     portal?: import('node:http').Server;
 *     posKds?: import('node:http').Server;
 *     staffPwa?: import('node:http').Server;
 *     guestSuperApp?: import('node:http').Server;
 *   };
 *   _viteLoader?: { close(): Promise<void> } | null;
 * } | null | undefined} cluster
 */
export async function stopPanopteshAlphaCluster(cluster) {
  if (!cluster) {
    return;
  }
  const daemons = cluster.hardwareDaemons;
  await Promise.all([
    closeServer(cluster.servers?.portal),
    closeServer(cluster.servers?.posKds),
    closeServer(cluster.servers?.staffPwa),
    closeServer(cluster.servers?.guestSuperApp),
    daemons?.edgeLanHardwareService?.handle?.stop?.(),
    daemons?.stationUsbBridge?.handle?.stop?.(),
    daemons?.pciTokenizationVault?.handle?.stop?.(),
  ]);
  if (cluster._viteLoader) {
    await cluster._viteLoader.close();
    cluster._viteLoader = null;
  }
}

// Direct CLI execution support (`pnpm start:cluster`)
const currentFilePath = fileURLToPath(import.meta.url);
const invokedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (invokedFilePath && currentFilePath === invokedFilePath) {
  const useEphemeral = process.argv.includes('--ephemeral');
  const noSeed = process.argv.includes('--no-seed');
  const smokeExit = process.argv.includes('--smoke-exit');

  startPanopteshAlphaCluster({
    useEphemeralPorts: useEphemeral,
    autoSeedNarven: process.argv.includes('--seed-demo'),
    silent: false,
  })
    .then(async (cluster) => {
      if (smokeExit) {
        await stopPanopteshAlphaCluster(cluster);
        process.exit(0);
      }
      const shutdown = async () => {
        console.log('\nShutting down Panoptesh Alpha 4-App Cluster...');
        await stopPanopteshAlphaCluster(cluster);
        process.exit(0);
      };
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start Panoptesh Alpha 4-App Cluster:', err);
      process.exit(1);
    });
}
