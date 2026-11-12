/**
 * @panoptesh/web-enterprise — Live Portal Server CLI Entrypoint
 *
 * Provides programmatic and CLI execution of the Panoptesh Unified ERP Portal Server,
 * mounting all 4 App Suites, 192 screens, 32 report families, and live state telemetry.
 */

import { type AddressInfo } from 'node:net';
import { createPanopteshPortalServer, type PanopteshPortalServer } from './portal-server.js';

export interface StartPanopteshPortalCliOptions {
  readonly port?: number | undefined;
  readonly host?: string | undefined;
  readonly silent?: boolean | undefined;
}

export interface StartedPanopteshPortalInstance {
  readonly server: PanopteshPortalServer;
  readonly port: number;
  readonly host: string;
  readonly baseUrl: string;
  close(): Promise<void>;
}

export async function startPanopteshPortalCli(
  options: StartPanopteshPortalCliOptions = {},
): Promise<StartedPanopteshPortalInstance> {
  const host = options.host ?? '127.0.0.1';
  const targetPort = options.port ?? 3100;
  const server = createPanopteshPortalServer();

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(targetPort, host, () => {
      resolve();
    });
  });

  const address = server.address() as AddressInfo;
  const actualPort = address.port;
  const baseUrl = `http://${host}:${actualPort}`;

  if (!options.silent) {
    const banner = [
      '================================================================================',
      '           @panoptesh/web-enterprise — Live Unified ERP Portal Server          ',
      '================================================================================',
      `Base Portal URL: http://${host}:${actualPort}/?screen=PMS-01`,
      `Suite 1 (Web Enterprise — 192 Screens): http://${host}:${actualPort}/?app=web-enterprise&screen=PMS-01`,
      `Suite 2 (POS & Course KDS): http://${host}:${actualPort}/?app=pos-kds&screen=FNB-01`,
      `Suite 3 (Staff Mobile PWA): http://${host}:${actualPort}/?app=staff-mobile&screen=OPS-02`,
      `Suite 4 (Guest & Owner SuperApp): http://${host}:${actualPort}/?app=guest-superapp&screen=APP-01`,
      `Live State Telemetry API: http://${host}:${actualPort}/api/live-state`,
      `192-Screen & 32-Report Manifest: http://${host}:${actualPort}/api/screens`,
      '================================================================================',
    ].join('\n');
    console.log(banner);
  }

  return {
    server,
    port: actualPort,
    host,
    baseUrl,
    close(): Promise<void> {
      return new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    },
  };
}

// Auto-start when invoked directly via CLI
if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1]}` ||
    import.meta.url.endsWith(process.argv[1]))
) {
  const portArg = process.env.PORT ? parseInt(process.env.PORT, 10) : undefined;
  startPanopteshPortalCli(portArg !== undefined ? { port: portArg } : {}).catch((err) => {
    console.error('Failed to start Panoptesh Portal:', err);
    process.exit(1);
  });
}
