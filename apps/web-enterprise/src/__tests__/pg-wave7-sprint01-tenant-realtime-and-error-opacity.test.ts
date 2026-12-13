import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  mintSignedActorContextHeaders,
  toClientSafeError,
  type ActorContext,
} from '@panoptesh/kernel';
import {
  ActorHeaderJtiRepository,
  CoreStaffIamRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractCookieValue(setCookies: string[], cookieName: string): string {
  for (const header of setCookies) {
    const match = header.match(new RegExp(`${cookieName}=([^;\\s]+)`));
    if (match?.[1]) {
      return `${cookieName}=${match[1]}`;
    }
  }
  return '';
}

function getSetCookies(res: Response): string[] {
  const headersAny = res.headers as unknown as { getSetCookie?: () => string[] };
  if (typeof headersAny.getSetCookie === 'function') {
    return headersAny.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

describe('Wave-7 Sprint 01 — Realtime Tenant Binding, Error Opacity & Durable Actor-Header Replay Store', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const iamRepo = new CoreStaffIamRepository(driver);
  const jtiRepo = new ActorHeaderJtiRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantAKey = `w7s01a_${suf}`;
  const tenantBKey = `w7s01b_${suf}`;
  const tenantAId = toDeterministicUuid('tenant', tenantAKey);
  const tenantBId = toDeterministicUuid('tenant', tenantBKey);

  const vknAId = crypto.randomUUID();
  const vknBId = crypto.randomUUID();

  const gmAUsername = `w7_gma_${suf}`;
  const gmAPin = '918273';
  const gmBUsername = `w7_gmb_${suf}`;
  const gmBPin = '192837';

  let gmAUserUuid = '';
  let gmBUserUuid = '';

  const sessionSecret = 'wave7-sprint01-hmac-session-secret-64chars-testing-only-987654';
  const cronSecret = 'wave7-sprint01-cron-secret-123456';

  const savedEnv: Record<string, string | undefined> = {};
  let portalServer: PanopteshPortalServer | null = null;
  let portalBaseUrl = '';
  let gmACookie = '';
  let gmBCookie = '';

  beforeAll(async () => {
    for (const k of [
      'DATABASE_URL',
      'PANOPTESH_SESSION_HMAC_SECRET',
      'PANOPTESH_GATEWAY_HMAC_SECRET',
      'CRON_SECRET',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env['DATABASE_URL'] = DB_URL;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = sessionSecret;
    process.env['PANOPTESH_GATEWAY_HMAC_SECRET'] = sessionSecret;
    process.env['CRON_SECRET'] = cronSecret;

    const bizDate = '2026-10-15';
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date), ($5::uuid, $6, $7, $8::date)`,
        [
          tenantAId,
          `W7A_${suf}`,
          `Wave7 Tenant A ${suf}`,
          bizDate,
          tenantBId,
          `W7B_${suf}`,
          `Wave7 Tenant B ${suf}`,
          bizDate,
        ],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01'),
                ($2::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($2::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantAId, tenantBId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Wave7 Tenant A AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1),
           ($4::uuid, $5::uuid, $6, 'Wave7 Tenant B AS', 'Ankara VD', 'OPERATOR_RESORT', 1, 1)`,
        [
          vknAId,
          tenantAId,
          `71${crypto.randomInt(10000000, 99999999)}`,
          vknBId,
          tenantBId,
          `82${crypto.randomInt(10000000, 99999999)}`,
        ],
      );
    });

    const gmA = await iamRepo.upsertStaffUser(tenantAId, {
      username: gmAUsername,
      fullName: 'Wave7 Tenant A GM',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmAPin,
      isActive: true,
    });
    gmAUserUuid = gmA.user_id;

    const gmB = await iamRepo.upsertStaffUser(tenantBId, {
      username: gmBUsername,
      fullName: 'Wave7 Tenant B GM',
      roleCode: 'GENERAL_MANAGER',
      departmentNo: 1,
      pinCode: gmBPin,
      isActive: true,
    });
    gmBUserUuid = gmB.user_id;

    portalServer = createPanopteshPortalServer({ sessionHmacSecret: sessionSecret });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    const addr = portalServer.address() as AddressInfo;
    portalBaseUrl = `http://127.0.0.1:${addr.port}`;

    const loginUser = async (username: string, pinCode: string, expectedTenantUuid: string): Promise<string> => {
      const res = await fetch(`${portalBaseUrl}/api/session/switch-badge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, pinCode }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      expect(res.status, `login status for ${username}: ${JSON.stringify(json)}`).toBe(200);
      expect(json['tenantUuid']).toBe(expectedTenantUuid);
      const cookie = extractCookieValue(getSetCookies(res), 'panoptesh_session');
      expect(cookie).toMatch(/^panoptesh_session=/);
      return cookie;
    };

    gmACookie = await loginUser(gmAUsername, gmAPin, tenantAId);
    gmBCookie = await loginUser(gmBUsername, gmBPin, tenantBId);
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
      portalServer = null;
    }
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        await client.query(`DELETE FROM public.realtime_event_outbox WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.audit_trail_events WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.statutory_tax_rate_schedule WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
        await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id IN ($1::uuid, $2::uuid)`, [
          tenantAId,
          tenantBId,
        ]);
      });
    } finally {
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await driver.close();
    }
  });

  it('W7-01.1 (Case 1 & 2): /api/screen-action rejects cross-tenant tenantId with 403 TENANT_CONTEXT_MISMATCH and publishes valid events strictly to session tenant', async () => {
    const countTenantBOutbox = async (): Promise<number> => {
      const res = await driver.query<{ cnt: string }>(
        `SELECT count(*)::text AS cnt FROM public.realtime_event_outbox WHERE tenant_id = $1::uuid`,
        [tenantBId],
      );
      return Number(res.rows[0]?.cnt ?? 0);
    };

    const fetchKdsSnapshot = async (cookie: string): Promise<Array<Record<string, unknown>>> => {
      const res = await fetch(`${portalBaseUrl}/api/events/stream?snapshot=true&topic=kds-station-events`, {
        headers: { Cookie: cookie },
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as { bufferedEvents?: Array<Record<string, unknown>> };
      return json.bufferedEvents ?? [];
    };

    const beforeBCount = await countTenantBOutbox();
    const beforeBSnap = await fetchKdsSnapshot(gmBCookie);

    // Case 1: Session A posts /api/screen-action with tenantId set to tenant B's slug
    const spoofRes = await fetch(`${portalBaseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmACookie },
      body: JSON.stringify({
        screenCode: 'FNB-01',
        actionType: 'QUERY',
        tenantId: tenantBKey,
        payload: { checkId: `CHK-SPOOF-${suf}`, tableNumber: 'T-99', covers: 2 },
      }),
    });
    const spoofJson = (await spoofRes.json()) as Record<string, unknown>;
    expect(spoofRes.status).toBe(403);
    expect(spoofJson['error']).toBe('TENANT_CONTEXT_MISMATCH');

    expect(await countTenantBOutbox()).toBe(beforeBCount);
    const afterSpoofBSnap = await fetchKdsSnapshot(gmBCookie);
    expect(afterSpoofBSnap.length).toBe(beforeBSnap.length);

    // Case 2: Session A posts the same action with NO tenantId
    const validCheckId = `CHK-VALID-${suf}`;
    const validRes = await fetch(`${portalBaseUrl}/api/screen-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmACookie },
      body: JSON.stringify({
        screenCode: 'FNB-01',
        actionType: 'QUERY',
        payload: { checkId: validCheckId, tableNumber: 'T-12', covers: 2 },
      }),
    });
    const validJson = (await validRes.json()) as Record<string, unknown>;
    expect(validRes.status).toBe(200);
    expect(validJson['ok']).toBe(true);

    const afterValidASnap = await fetchKdsSnapshot(gmACookie);
    expect(
      afterValidASnap.some(
        (ev) =>
          ev['event'] === 'POS_CHECK_TO_KDS_AND_FOLIO' &&
          JSON.stringify(ev['data'] ?? {}).includes(validCheckId),
      ),
    ).toBe(true);

    const afterValidBSnap = await fetchKdsSnapshot(gmBCookie);
    expect(
      afterValidBSnap.some((ev) => JSON.stringify(ev['data'] ?? {}).includes(validCheckId)),
    ).toBe(false);
    expect(await countTenantBOutbox()).toBe(beforeBCount);
  });

  it('W7-01.1 (Case 3): /api/trpc/* proxy POST rejects cross-tenant tenantId with 403 TENANT_CONTEXT_MISMATCH without publishing to tenant B', async () => {
    const beforeBRes = await driver.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM public.realtime_event_outbox WHERE tenant_id = $1::uuid`,
      [tenantBId],
    );
    const beforeBCount = Number(beforeBRes.rows[0]?.cnt ?? 0);

    const spoofRes = await fetch(`${portalBaseUrl}/api/trpc/pms.listReservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmACookie },
      body: JSON.stringify({
        tenantId: tenantBKey,
        input: { limit: 5 },
      }),
    });
    const spoofJson = (await spoofRes.json()) as Record<string, unknown>;
    expect(spoofRes.status).toBe(403);
    expect(spoofJson['error']).toBe('TENANT_CONTEXT_MISMATCH');

    const afterBRes = await driver.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM public.realtime_event_outbox WHERE tenant_id = $1::uuid`,
      [tenantBId],
    );
    expect(Number(afterBRes.rows[0]?.cnt ?? 0)).toBe(beforeBCount);
  });

  it('W7-01.2: toClientSafeError sanitizes unknown/Postgres errors and /api/domain/records hides raw Postgres date syntax errors', async () => {
    // Unit checks for all 3 rules
    expect(toClientSafeError({ code: 'DOMAIN_CONFLICT', message: 'Already exists' }, 'FALLBACK')).toEqual({
      code: 'DOMAIN_CONFLICT',
      message: 'Already exists',
      internal: false,
    });
    expect(toClientSafeError(new Error('POS_PLU_NOT_FOUND: PLU 999 missing'), 'FALLBACK')).toEqual({
      code: 'POS_PLU_NOT_FOUND',
      message: 'POS_PLU_NOT_FOUND: PLU 999 missing',
      internal: false,
    });
    expect(toClientSafeError({ code: '23505', message: 'duplicate key value violates unique constraint' }, 'DOMAIN_CRUD_ERROR')).toEqual({
      code: 'DOMAIN_CRUD_ERROR',
      message: 'Internal server error',
      internal: true,
    });

    // Live PostgreSQL HTTP test: invalid date syntax on gift_card_stored_value_voucher
    const resp = await fetch(`${portalBaseUrl}/api/domain/records/gift_card_stored_value_voucher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: gmACookie },
      body: JSON.stringify({
        voucher_code_qr: `W7-BADDATE-${suf}`,
        initial_amount_try: 500,
        remaining_balance_try: 500,
        expires_on_date: 'not-a-date',
      }),
    });
    const rawText = await resp.text();
    const json = JSON.parse(rawText) as Record<string, unknown>;
    expect(resp.status).toBe(400);
    expect(json['error']).toBe('DOMAIN_CRUD_ERROR');
    expect(json['message']).toBe('Internal server error');
    expect(rawText.toLowerCase()).not.toContain('invalid input syntax');
  });

  it('W7-01.3: signed x-actor-context is single-use across instances (PostgreSQL actor_header_jti_seen), defaults to 60s TTL, and /api/cron/tick prunes expired JTIs', async () => {
    const actorA: ActorContext = {
      id: gmAUserUuid,
      tenantId: tenantAId,
      tenantUuid: tenantAId,
      roleCode: 'GENERAL_MANAGER',
      privilegeTier: 40,
      departmentNo: 1,
      allowedVknIds: [vknAId],
    };

    const beforeMintMs = Date.now();
    const signedHeaders = mintSignedActorContextHeaders(actorA, sessionSecret);
    const parsedHeader = JSON.parse(signedHeaders['x-actor-context']) as { jti: string; exp: number };
    expect(parsedHeader.jti).toMatch(/^[0-9a-f-]{36}$/i);
    // Default TTL is 60_000 ms (reduced from 300_000 ms)
    const ttlDelta = parsedHeader.exp - beforeMintMs;
    expect(ttlDelta).toBeGreaterThanOrEqual(55_000);
    expect(ttlDelta).toBeLessThanOrEqual(65_000);

    // First use succeeds (portal claims caller jti, then re-mints a fresh jti for gateway)
    const firstRes = await fetch(`${portalBaseUrl}/api/events/stream?snapshot=true&topic=god-view-telemetry`, {
      headers: {
        'x-actor-context': signedHeaders['x-actor-context'],
        'x-actor-signature': signedHeaders['x-actor-signature'],
      },
    });
    expect(firstRes.status).toBe(200);

    // Second use with identical header is rejected 401 ACTOR_HEADER_REPLAYED
    const replayRes = await fetch(`${portalBaseUrl}/api/events/stream?snapshot=true&topic=god-view-telemetry`, {
      headers: {
        'x-actor-context': signedHeaders['x-actor-context'],
        'x-actor-signature': signedHeaders['x-actor-signature'],
      },
    });
    const replayJson = (await replayRes.json()) as Record<string, unknown>;
    expect(replayRes.status).toBe(401);
    expect(replayJson['error']).toBe('ACTOR_HEADER_REPLAYED');

    // Simulate a second serverless instance with a cold in-memory Map: PostgreSQL claimOnce still rejects
    const crossInstanceClaim = await jtiRepo.claimOnce(parsedHeader.jti, parsedHeader.exp);
    expect(crossInstanceClaim).toBe(false);

    // Insert an already-expired JTI row and verify /api/cron/tick prunes it and reports prunedActorHeaderJtis
    const expiredJti = crypto.randomUUID();
    const expiredClaim = await jtiRepo.claimOnce(expiredJti, Date.now() - 60_000);
    expect(expiredClaim).toBe(true);

    const cronRes = await fetch(`${portalBaseUrl}/api/cron/tick?tenantId=${tenantAId}`, {
      method: 'POST',
      headers: { 'x-cron-secret': cronSecret },
    });
    const cronJson = (await cronRes.json()) as Record<string, unknown>;
    expect(cronRes.status).toBe(200);
    expect(cronJson['ok']).toBe(true);
    expect(Number(cronJson['prunedActorHeaderJtis'])).toBeGreaterThanOrEqual(1);

    const remainingExpired = await driver.query<{ cnt: string }>(
      `SELECT count(*)::text AS cnt FROM public.actor_header_jti_seen WHERE jti = $1::uuid`,
      [expiredJti],
    );
    expect(Number(remainingExpired.rows[0]?.cnt ?? 0)).toBe(0);

    // Cleanup our active JTI row
    await driver.query(`DELETE FROM public.actor_header_jti_seen WHERE jti = $1::uuid`, [parsedHeader.jti]);
    expect(gmBUserUuid).toBeTruthy();
  });
});
