/**
 * Wave-15 Sprint 07 — Clean Portal Top Header & User Menu Overhaul (Live PG 17.11)
 *
 * Verifies U-01 & U-02 against real PostgreSQL 17.11 + live Portal HTTP Server:
 * 1. Top header has zero suite tabs (`suite-tab-*`, `portal-suite-switcher`), zero `?app=` links,
 *    zero `<input name="app">`, and no standalone top-header theme toggle (`data-testid="theme-toggle-btn"`).
 * 2. Requests like `GET /?screen=PMS-01` and stray legacy `?app=pos-kds|staff-mobile|guest-superapp`
 *    render cleanly with HTTP 200 (never 500) and zero embedded sister-app launcher banners.
 * 3. Top-right operator pill is an accessible User Menu (`aria-haspopup="menu"`, `aria-expanded`)
 *    containing Signed-in Operator Header, Switch Operator submenu, Light/Dark Theme toggle,
 *    Language (`TR`/`EN`) toggle (with `panoptesh_lang` cookie/SSR hydration), and Logout wired to `/api/auth/logout`.
 * 4. `POST /api/auth/logout` clears `panoptesh_session`, revokes the session in PostgreSQL,
 *    and unauthenticates subsequent requests (even if the old cookie is replayed).
 */

import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { getHospitalityInteractiveClientScript } from '@panoptesh/ui';
import { seedSisterAppBaselineFixtureTx } from '../../../../packages/db/src/testing/index.js';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function getSetCookies(res: Response): string[] {
  const headersAny = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof headersAny.getSetCookie === 'function') {
    return headersAny.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractCookiePair(setCookies: string[], cookieName: string): string {
  for (const header of setCookies) {
    const match = header.match(new RegExp(`${cookieName}=([^;\\s]+)`));
    if (match?.[1]) {
      return `${cookieName}=${match[1]}`;
    }
  }
  return '';
}

describe('Wave-15 Sprint 07 — Clean Portal Top Header & User Menu Overhaul (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantKey = `w15s07_hdr_${suf}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const businessDate = '2026-06-30';

  const staffUsername = `w15s07_gm_${suf}`;
  const staffFullName = 'Defne Karahan';
  const staffPin = '739184';

  const sessionSecret = 'wave15-sprint07-portal-header-user-menu-hmac-secret-64chars-99';
  const savedEnv: Record<string, string | undefined> = {};

  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let sessionCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
    });

    await iamRepo.upsertStaffUser(tenantUuid, {
      username: staffUsername,
      fullName: staffFullName,
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: staffPin,
      isActive: true,
    });

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: sessionSecret,
    });
    await new Promise<void>((resolve) => {
      portalServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    const loginRes = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': tenantKey,
      },
      body: JSON.stringify({
        username: staffUsername,
        pinCode: staffPin,
        stationId: 'FRONT-DESK-01',
      }),
    });
    expect(loginRes.status).toBe(200);
    sessionCookie = extractCookiePair(getSetCookies(loginRes), 'panoptesh_session');
    expect(sessionCookie).toMatch(/^panoptesh_session=.+/);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    await driver
      .withTenantTransaction(tenantUuid, async (client) => {
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
          tenantUuid,
        ]);
      })
      .catch(() => {});
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await driver.close();
  });

  it('U-01: Top header has zero suite tabs, zero ?app= links, zero hidden app input, and no standalone theme toggle', async () => {
    const res = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      headers: { Cookie: sessionCookie },
    });
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain('data-testid="portal-top-header"');
    expect(html).not.toContain('portal-suite-switcher');
    expect(html).not.toContain('suite-tab-web-enterprise');
    expect(html).not.toContain('suite-tab-pos-kds');
    expect(html).not.toContain('suite-tab-staff-mobile');
    expect(html).not.toContain('suite-tab-guest-superapp');
    expect(html).not.toContain('name="app"');
    expect(html).not.toMatch(/href="\/\?app=/);
    expect(html).not.toContain('data-testid="theme-toggle-btn"');
  });

  it('U-01: Stray legacy ?app= query params render canonical ERP screens with HTTP 200 (never 500) and zero embedded sister-app wrappers', async () => {
    const paths = [
      '/?screen=PMS-01',
      '/?app=pos-kds&screen=FNB-01',
      '/?app=staff-mobile&screen=OPS-02',
      '/?app=guest-superapp&screen=APP-01',
      '/?app=unknown-suite&screen=PMS-05',
    ];

    for (const path of paths) {
      const res = await fetch(`${portalBaseUrl}${path}`, {
        headers: { Cookie: sessionCookie },
      });
      expect(res.status, `Expected HTTP 200 for ${path}`).toBe(200);
      const html = await res.text();
      expect(html).toContain('data-testid="panoptesh-unified-portal"');
      expect(html).not.toContain('sister-app-launcher-pos-kds');
      expect(html).not.toContain('sister-app-launcher-staff-mobile');
      expect(html).not.toContain('sister-app-launcher-guest-superapp');
    }
  });

  it('U-02: Accessible User Menu renders operator header, Switch Operator submenu, Theme toggle, Language (TR/EN) toggle, and Logout', async () => {
    const res = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      headers: { Cookie: sessionCookie },
    });
    expect(res.status).toBe(200);
    const html = await res.text();

    // Trigger & ARIA menu semantics
    expect(html).toContain('data-testid="portal-user-menu"');
    expect(html).toContain('data-testid="portal-user-menu-trigger"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="portal-user-menu-dropdown"');
    expect(html).toContain('data-testid="portal-user-menu-dropdown"');
    expect(html).toContain('role="menu"');

    // 1. Signed-in Operator Header
    expect(html).toContain('data-testid="user-menu-operator-header"');
    expect(html).toContain('data-testid="user-menu-shift-badge"');
    expect(html).toContain('data-testid="user-menu-property-badge"');

    // 2. Switch Operator Submenu
    expect(html).toContain('data-testid="user-menu-operator-switch-submenu"');
    expect(html).toContain('data-testid="user-menu-switch-operator-trigger"');
    expect(html).toContain('data-testid="user-menu-switch-operator-panel"');
    expect(html).toContain('data-testid="portal-fast-badge-switch-btn"');
    expect(html).toContain('data-action="open-badge-switch-modal"');

    // 3. Theme Toggle inside User Menu
    expect(html).toContain('data-testid="user-menu-theme-toggle"');
    expect(html).toContain('data-action="toggle-theme"');
    expect(html).toContain('panoptes_theme');

    // 4. Language Toggle (TR / EN)
    expect(html).toContain('data-testid="user-menu-language-toggle"');
    expect(html).toContain('data-testid="user-menu-lang-tr"');
    expect(html).toContain('data-testid="user-menu-lang-en"');
    expect(html).toContain('panoptesh_lang');
    expect(html).toContain('<html lang="en" data-lang="en" data-theme="travertine">');

    // 5. Logout wired to POST /api/auth/logout
    expect(html).toContain('data-testid="user-menu-logout-btn"');
    expect(html).toContain('data-action="portal-logout"');
    expect(html).toContain('data-logout-endpoint="/api/auth/logout"');

    // Client runtime includes keyboard, outside-click, language persistence, and logout handlers
    const clientJs = getHospitalityInteractiveClientScript('web-enterprise');
    expect(clientJs).toContain('panoptesh_lang');
    expect(clientJs).toContain('toggleUserMenu');
    expect(clientJs).toContain('toggleUserSubmenu');
    expect(clientJs).toContain('setLanguage');
    expect(clientJs).toContain('/api/auth/logout');
    expect(clientJs).toContain("ev.key === 'Escape'");
    expect(clientJs).toContain("ev.key === 'ArrowDown'");
  });

  it('U-02: SSR respects panoptesh_lang=tr cookie for <html lang="tr" data-lang="tr"> and active TR radio state', async () => {
    const res = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      headers: { Cookie: `${sessionCookie}; panoptesh_lang=tr` },
    });
    expect(res.status).toBe(200);
    const html = await res.text();

    expect(html).toContain('<html lang="tr" data-lang="tr" data-theme="travertine">');
    expect(html).toMatch(/aria-checked="true"[^>]*data-lang-choice="tr"/);
  });

  it('U-02: POST /api/auth/logout clears session cookie, revokes session in PostgreSQL, and unauthenticates subsequent requests', async () => {
    // 1. Confirm current session is valid before logout
    const preRes = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      headers: { Cookie: sessionCookie },
      redirect: 'manual',
    });
    expect(preRes.status).toBe(200);

    // 2. Call POST /api/auth/logout
    const logoutRes = await fetch(`${portalBaseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie },
    });
    expect(logoutRes.status).toBe(200);
    const logoutBody = (await logoutRes.json()) as Record<string, unknown>;
    expect(logoutBody['ok']).toBe(true);
    expect(logoutBody['authenticated']).toBe(false);
    expect(logoutBody['loggedOut']).toBe(true);
    expect(logoutBody['loginPath']).toBe('/login');

    const setCookies = getSetCookies(logoutRes);
    const clearCookie = setCookies.find((c) => c.startsWith('panoptesh_session='));
    expect(clearCookie).toBeDefined();
    expect(clearCookie).toContain('Max-Age=0');

    // 3. Subsequent request with NO cookie -> 302 to /login
    const unauthRes = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      redirect: 'manual',
    });
    expect(unauthRes.status).toBe(302);
    expect(unauthRes.headers.get('location')).toContain('/login');

    // 4. Subsequent request REPLAYING the revoked cookie -> 302 to /login (PostgreSQL revocation enforced)
    const replayRes = await fetch(`${portalBaseUrl}/?screen=PMS-01`, {
      headers: { Cookie: sessionCookie },
      redirect: 'manual',
    });
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers.get('location')).toContain('/login');
  });
});
