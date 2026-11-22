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
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/**
 * Loads the 4 server factory functions.
 * - Inside Vitest (`process.env.VITEST`), uses direct ESM dynamic `import()` so the test suite
 *   shares the exact same in-memory state singletons (`getRouterStateSynchronizer`, etc.).
 * - Outside Vitest (CLI `pnpm start:cluster` or `node scripts/start-alpha-cluster.mjs`), uses
 *   Vite's SSR module loader configured with `vitest.root.config.ts` workspace aliases.
 */
async function loadClusterServerFactories() {
  if (process.env.VITEST) {
    const [portalMod, posMod, staffMod, guestMod, edgeLanMod, usbBridgeMod, pciVaultMod] =
      await Promise.all([
        import('../apps/web-enterprise/src/portal-server.tsx'),
        import('../apps/pos-kds-terminal/src/index.ts'),
        import('../apps/staff-mobile-pwa/src/index.ts'),
        import('../apps/guest-owner-superapp/src/index.ts'),
        import('../apps/edge-lan-hardware-service/src/index.ts'),
        import('../apps/station-usb-bridge/src/index.ts'),
        import('../apps/pci-tokenization-vault/src/index.ts'),
      ]);
    return {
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

  const [portalMod, posMod, staffMod, guestMod, edgeLanMod, usbBridgeMod, pciVaultMod] =
    await Promise.all([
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
  const autoSeedNarven = options.autoSeedNarven !== false;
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
    createPanopteshPortalServer,
    createPosKdsTerminalServer,
    createStaffMobilePwaServer,
    createGuestOwnerSuperAppServer,
    startEdgeLanHardwareDaemon,
    startStationUsbBridgeDaemon,
    startPciTokenizationVaultDaemon,
    viteLoader,
  } = await loadClusterServerFactories();

  // Boot hardware and PCI daemons FIRST so their live bound ports/URLs can be wired into the portal gateway
  const startHardwareDaemons = options.startHardwareDaemons !== false;
  const [edgeLanHandle, usbBridgeHandle, pciVaultHandle] = startHardwareDaemons
    ? await Promise.all([
        startEdgeLanHardwareDaemon({
          host,
          httpPort: options.edgeLanHttpPort ?? 0,
          tcpPrinterPort: options.edgeLanTcpPort ?? 0,
        }),
        startStationUsbBridgeDaemon({
          host,
          port: options.usbBridgePort ?? 0,
        }),
        startPciTokenizationVaultDaemon({
          host,
          port: options.pciVaultPort ?? 0,
        }),
      ])
    : [null, null, null];

  const daemonUrlConfig = {
    edgeLanHttpUrl: edgeLanHandle?.httpUrl ?? undefined,
    edgeLanTcpPort: edgeLanHandle?.tcpPort ?? undefined,
    usbBridgeUrl: usbBridgeHandle?.url ?? undefined,
    usbBridgeWsUrl: usbBridgeHandle?.wsUrl ?? undefined,
    pciVaultUrl: pciVaultHandle?.url ?? undefined,
  };

  const portalServer = createPanopteshPortalServer({
    hardwareDaemons: daemonUrlConfig,
  });
  const portalPort = await listenServer(portalServer, targetPorts.portal, host);
  const portalBridgeUrl = `http://${host}:${portalPort}`;

  const posKdsServer = createPosKdsTerminalServer({ tenantId, portalBridgeUrl });
  const staffPwaServer = createStaffMobilePwaServer({ tenantId, portalBridgeUrl });
  const guestSuperAppServer = createGuestOwnerSuperAppServer({
    tenantId,
    portalBridgeUrl,
    hardwareDaemons: daemonUrlConfig,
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

  // Ensure all 3 sister apps have portalBridgeUrl configured prior to seeding
  await Promise.all(
    [urls.posKds, urls.staffPwa, urls.guestSuperApp].map((sisterUrl) =>
      fetch(`${sisterUrl}/api/bridge/configure`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ portalBridgeUrl, tenantId }),
      }).catch(() => null),
    ),
  );

  const servers = {
    portal: portalServer,
    posKds: posKdsServer,
    staffPwa: staffPwaServer,
    guestSuperApp: guestSuperAppServer,
  };

  /** @type {Record<string, unknown>} */
  const seedSummary = {};

  if (autoSeedNarven) {
    // 1. Seed Enterprise Portal Server (4 Narven VKNs, Lock-Off units, FIT/B2B/Devremülk reservations, folios)
    const portalSeedRes = await fetch(`${urls.portal}/api/simulation/seed-narven-resort`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tenantId }),
    });
    seedSummary.portal = await portalSeedRes.json();

    // 2. Seed POS & KDS Terminal Server with baseline Narven check and fired course
    const posOpenRes = await fetch(`${urls.posKds}/api/pos/open-check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reservationId: 'RES-NRV-ARRIVAL-01',
        guestName: 'Prof. Dr. İrem Çelik',
        tckn: '24681357994',
        unitNumber: 'Thermal Suite 402',
      }),
    });
    const guestDeedRes = await fetch(`${urls.guestSuperApp}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    async getStatus() {
      const res = await fetch(`${urls.portal}/api/hardware/daemon-status`);
      return res.json();
    },
  };

  const cluster = {
    host,
    tenantId,
    seeded: autoSeedNarven,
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
    autoSeedNarven: !noSeed,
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
