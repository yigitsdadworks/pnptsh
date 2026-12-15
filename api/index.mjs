/**
 * Panoptes Resort OS — Unified Vercel Serverless Entrypoint
 *
 * Routes incoming Vercel Node HTTP requests across all 4 compiled Panoptes apps:
 *   - /pos, /kds, /api/pos/*, /api/kds/*                                               -> Touch POS & KDS Terminal
 *   - /hk, /valet, /maintenance, /pool-plant, /api/staff/*                             -> Staff Mobile PWA
 *   - /guest, /guest/login, /owner, /owner-portal, /folio-checkout, /thermal-spa,
 *     /rci-exchange, /rci, /general-assembly, /genel-kurul, /change-password,
 *     /api/superapp/*                                                                  -> Guest & Owner SuperApp
 *   - /, /login, /?screen=*, /api/cron/*, /api/*, /assets/*                            -> Enterprise ERP (192-Screen Wall)
 *
 * Required Vercel Environment Variables:
 *   - DATABASE_URL                  (Neon PostgreSQL pooled connection string)
 *   - PANOPTESH_SESSION_HMAC_SECRET (32+ char random secret)
 *   - PANOPTES_PCI_VAULT_KEK        (32-byte integration-credential KEK; no card data stored per D3)
 *   - PANOPTESH_PAYMENT_WEBHOOK_SECRET (HMAC-SHA256 secret for payment webhook callbacks)
 */

import { hkdfSync, randomUUID } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_ROOT = process.cwd();

let cachedServersPromise = null;

async function getUnifiedServers() {
  if (!cachedServersPromise) {
    cachedServersPromise = (async () => {
      const [portalMod, posMod, staffMod, guestMod] = await Promise.all([
        import(pathToFileURL(path.join(REPO_ROOT, 'apps/web-enterprise/dist/index.js')).href),
        import(pathToFileURL(path.join(REPO_ROOT, 'apps/pos-kds-terminal/dist/index.js')).href),
        import(pathToFileURL(path.join(REPO_ROOT, 'apps/staff-mobile-pwa/dist/index.js')).href),
        import(pathToFileURL(path.join(REPO_ROOT, 'apps/guest-owner-superapp/dist/index.js')).href),
      ]);

      const sessionHmacSecret = process.env.PANOPTESH_SESSION_HMAC_SECRET || undefined;
      const bridgeHmacSecret =
        process.env.PANOPTESH_BRIDGE_HMAC_SECRET ||
        (sessionHmacSecret
          ? Buffer.from(
              hkdfSync('sha256', sessionHmacSecret, 'panoptesh', 'bridge-hmac-v1', 32),
            ).toString('hex')
          : undefined);

      const publicOrigin =
        process.env.PUBLIC_APP_URL ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL
          ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
          : process.env.VERCEL_URL
            ? `https://${process.env.VERCEL_URL}`
            : '');

      const portalServer = portalMod.createPanopteshPortalServer({
        sessionHmacSecret,
        bridgeHmacSecret,
      });

      const posKdsServer = posMod.createPosKdsTerminalServer({
        requireAuth: true,
        portalBridgeUrl: publicOrigin || undefined,
        sessionHmacSecret,
        bridgeHmacSecret,
        enablePostgresWriteThrough: true,
      });

      const staffPwaServer = staffMod.createStaffMobilePwaServer({
        requireAuth: true,
        portalBridgeUrl: publicOrigin || undefined,
        sessionHmacSecret,
        bridgeHmacSecret,
        enablePostgresWriteThrough: true,
      });

      const guestSuperAppServer = guestMod.createGuestOwnerSuperAppServer({
        requireAuth: true,
        portalBridgeUrl: publicOrigin || undefined,
        sessionHmacSecret,
        bridgeHmacSecret,
        enablePostgresWriteThrough: true,
      });

      return { portalServer, posKdsServer, staffPwaServer, guestSuperAppServer };
    })().catch((err) => {
      cachedServersPromise = null;
      throw err;
    });
  }
  return cachedServersPromise;
}

export function selectTargetServer(urlPath, servers) {
  const pathname = urlPath.split('?')[0] || '/';

  if (pathname.startsWith('/api/cron/')) {
    return servers.portalServer;
  }

  if (
    pathname === '/pos' ||
    pathname.startsWith('/pos/') ||
    pathname === '/kds' ||
    pathname.startsWith('/kds/') ||
    pathname.startsWith('/api/pos/') ||
    pathname.startsWith('/api/kds/')
  ) {
    return servers.posKdsServer;
  }

  if (
    pathname === '/hk' ||
    pathname.startsWith('/hk/') ||
    pathname === '/valet' ||
    pathname.startsWith('/valet/') ||
    pathname === '/maintenance' ||
    pathname.startsWith('/maintenance/') ||
    pathname === '/pool-plant' ||
    pathname.startsWith('/pool-plant/') ||
    pathname.startsWith('/api/staff/')
  ) {
    return servers.staffPwaServer;
  }

  if (
    pathname === '/guest' ||
    pathname.startsWith('/guest/') ||
    pathname === '/owner' ||
    pathname.startsWith('/owner/') ||
    pathname === '/owner-portal' ||
    pathname.startsWith('/owner-portal/') ||
    pathname === '/folio-checkout' ||
    pathname.startsWith('/folio-checkout/') ||
    pathname === '/thermal-spa' ||
    pathname.startsWith('/thermal-spa/') ||
    pathname === '/rci-exchange' ||
    pathname.startsWith('/rci-exchange/') ||
    pathname === '/rci' ||
    pathname.startsWith('/rci/') ||
    pathname === '/general-assembly' ||
    pathname.startsWith('/general-assembly/') ||
    pathname === '/genel-kurul' ||
    pathname.startsWith('/genel-kurul/') ||
    pathname === '/change-password' ||
    pathname.startsWith('/change-password/') ||
    pathname.startsWith('/api/superapp/')
  ) {
    return servers.guestSuperAppServer;
  }

  return servers.portalServer;
}

export default async function handler(req, res) {
  try {
    const servers = await getUnifiedServers();
    const rawUrl = req.url || '/';
    let target = selectTargetServer(rawUrl, servers);

    if (rawUrl === '/guest/login' || rawUrl.startsWith('/guest/login?')) {
      req.url = rawUrl.replace('/guest/login', '/login');
      target = servers.guestSuperAppServer;
    }

    await new Promise((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      res.once('error', reject);
      target.emit('request', req, res);
    });
  } catch (err) {
    const requestId =
      typeof req?.headers?.['x-request-id'] === 'string' && req.headers['x-request-id'].trim()
        ? req.headers['x-request-id'].trim()
        : randomUUID();
    console.error('[vercel-entrypoint] Unhandled request error', {
      requestId,
      method: req?.method,
      url: req?.url,
      error: err instanceof Error ? err.stack ?? err.message : String(err),
    });
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          ok: false,
          error: 'INTERNAL_SERVER_ERROR',
          message: 'Internal server error',
          requestId,
        }),
      );
    }
  }
}
