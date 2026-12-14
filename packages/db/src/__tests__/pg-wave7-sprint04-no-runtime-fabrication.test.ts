import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { mintSignedSessionToken } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  resolveProfitCenterVknTx,
  resolveTenantWriteContextTx,
  toDeterministicUuid,
} from '../index.js';
import { createPosKdsTerminalServer } from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';

const DB_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_SECRET = 'wave7-sprint04-test-session-secret-0123456789abcdef';
const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const PROVISION_SCRIPT = path.join(REPO_ROOT, 'scripts/provision-tenant.mjs');
const EXAMPLE_JSON = path.join(REPO_ROOT, 'scripts/fixtures/provision-tenant.example.json');

describe('Wave-7 Sprint 04 — No Runtime Fabrication, Tenant Provisioning & Simulation Removal', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  const tempFiles: string[] = [];

  afterAll(async () => {
    for (const f of tempFiles) {
      try {
        fs.unlinkSync(f);
      } catch {
        // ignore cleanup error
      }
    }
    await driver.close();
  });

  it('W7-04.4(a): unprovisioned tenant throws TENANT_NOT_PROVISIONED and inserts zero rows', async () => {
    const freshTenantSlug = `w7s04_empty_${randomUUID().slice(0, 8)}`;
    const freshTenantUuid = toDeterministicUuid('tenant', freshTenantSlug);

    await expect(
      driver.withTenantTransaction(freshTenantUuid, async (client) => {
        await resolveTenantWriteContextTx(client, freshTenantUuid, {
          staffUserUuid: randomUUID(),
        });
      }),
    ).rejects.toThrow(/TENANT_NOT_PROVISIONED/);

    const counts = await driver.withTenantTransaction(freshTenantUuid, async (client) => {
      const [vkn, plu, res, ts] = await Promise.all([
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`,
          [freshTenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid`,
          [freshTenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.reservation_master WHERE tenant_id = $1::uuid`,
          [freshTenantUuid],
        ),
        client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid`,
          [freshTenantUuid],
        ),
      ]);
      return {
        vkn: vkn.rows[0]?.cnt ?? -1,
        plu: plu.rows[0]?.cnt ?? -1,
        res: res.rows[0]?.cnt ?? -1,
        ts: ts.rows[0]?.cnt ?? -1,
      };
    });

    expect(counts).toEqual({ vkn: 0, plu: 0, res: 0, ts: 0 });
  });

  it('W7-04.5 + W7-04.4(b): provision-tenant.mjs provisions a real tenant, resolves context, rejects unknown actor, and rejects example fixture', async () => {
    // 1. Example fixture must fail validation with exit 2
    let exampleExitCode: number | null = null;
    try {
      execFileSync(process.execPath, [PROVISION_SCRIPT, `--input=${EXAMPLE_JSON}`], {
        env: { ...process.env, DATABASE_URL: DB_URL },
        stdio: 'pipe',
      });
    } catch (err: unknown) {
      exampleExitCode = (err as { status?: number }).status ?? null;
    }
    expect(exampleExitCode).toBe(2);

    // 2. Write valid tenant provisioning payload to tmp
    const slug = `w7s04_prov_${randomUUID().slice(0, 8)}`;
    const tmpJsonPath = path.join(os.tmpdir(), `${slug}.json`);
    tempFiles.push(tmpJsonPath);
    const payload = {
      tenantSlug: slug,
      campus: {
        code: `CMP-${slug.slice(-6).toUpperCase()}`,
        name: 'Anatolia Thermal Hotel',
      },
      operatorLegalEntity: {
        vkn: '1234567890',
        title: 'Anatolia Otelcilik A.S.',
        taxOffice: 'Ankara Vergi Dairesi',
      },
      profitCenters: [
        {
          code: 'PC-REST-01',
          name: 'Ana Restoran',
          departmentNo: 2,
          scheduleCode: 'SCH-02-FNB',
          costCenterCode: 'CC-FNB-01',
        },
      ],
      blocks: [
        {
          code: 'BLK-A',
          name: 'A Blok',
          blockType: 'HOTEL_AND_RESIDENCE',
        },
      ],
      unitCategories: [
        {
          code: 'DLX',
          name: 'Deluxe Oda',
          maxAdults: 3,
          maxChildren: 1,
        },
      ],
      units: [
        {
          blockCode: 'BLK-A',
          categoryCode: 'DLX',
          unitNumber: '201',
          floorNo: 2,
          sectionCode: 'SEC-A',
        },
      ],
      adminUser: {
        username: 'ops_admin',
        displayName: 'Operations Admin',
        roleCode: 'GENERAL_MANAGER',
      },
      logoServiceCards: [
        {
          trxCode: 'ROOM_REV',
          logoServiceCode: 'SRV-ROOM-01',
        },
      ],
      tenderGlAccounts: [
        {
          tenderCode: 'CASH',
          tenderKind: 'CASH',
          logoGlAccountCode: '100.01.001',
        },
        {
          tenderCode: 'CREDIT_CARD',
          tenderKind: 'CARD',
          logoGlAccountCode: '108.01.001',
        },
      ],
    };
    fs.writeFileSync(tmpJsonPath, JSON.stringify(payload, null, 2), 'utf8');

    // 2a. --dry-run must exit 0 and roll back
    const dryOut = execFileSync(process.execPath, [PROVISION_SCRIPT, `--input=${tmpJsonPath}`, '--dry-run'], {
      env: { ...process.env, DATABASE_URL: DB_URL },
      encoding: 'utf8',
    });
    const dryParsed = JSON.parse(dryOut) as { ok: boolean; rolledBack: boolean; planned: { tenantUuid: string } };
    expect(dryParsed.ok).toBe(true);
    expect(dryParsed.rolledBack).toBe(true);

    await expect(
      driver.withTenantTransaction(dryParsed.planned.tenantUuid, async (client) => {
        await resolveTenantWriteContextTx(client, dryParsed.planned.tenantUuid, {
          staffUserUuid: randomUUID(),
        });
      }),
    ).rejects.toThrow(/TENANT_NOT_PROVISIONED/);

    // 2b. Real run commits
    const realOut = execFileSync(process.execPath, [PROVISION_SCRIPT, `--input=${tmpJsonPath}`], {
      env: { ...process.env, DATABASE_URL: DB_URL },
      encoding: 'utf8',
    });
    const realParsed = JSON.parse(realOut) as {
      ok: boolean;
      committed: boolean;
      provisioned: {
        tenantUuid: string;
        operatorLegalEntity: { vknUuid: string };
        adminUser: { userUuid: string };
        profitCenters: Array<{ profitCenterUuid: string; code: string }>;
      };
    };
    expect(realParsed.ok).toBe(true);
    expect(realParsed.committed).toBe(true);

    const provTenantUuid = realParsed.provisioned.tenantUuid;
    const provAdminUuid = realParsed.provisioned.adminUser.userUuid;
    const provPcUuid = realParsed.provisioned.profitCenters[0]!.profitCenterUuid;

    // 3. resolveTenantWriteContextTx & resolveProfitCenterVknTx succeed with real provisioned IDs
    const resolved = await driver.withTenantTransaction(provTenantUuid, async (client) => {
      const ctx = await resolveTenantWriteContextTx(client, provTenantUuid, {
        staffUserUuid: provAdminUuid,
      });
      const pc = await resolveProfitCenterVknTx(client, provTenantUuid, provPcUuid);
      const cardRes = await client.query<{ logo_service_code: string }>(
        `SELECT logo_service_code FROM public.logo_service_card_map
          WHERE tenant_id = $1::uuid AND trx_code = 'ROOM_REV' LIMIT 1`,
        [provTenantUuid],
      );
      return { ctx, pc, logoServiceCode: cardRes.rows[0]?.logo_service_code };
    });

    expect(resolved.ctx.tenantUuid).toBe(provTenantUuid);
    expect(resolved.ctx.actorStaffUserUuid).toBe(provAdminUuid);
    expect(resolved.ctx.operatorVknUuid).toBe(realParsed.provisioned.operatorLegalEntity.vknUuid);
    expect(resolved.pc.profitCenterUuid).toBe(provPcUuid);
    expect(resolved.pc.vknUuid).toBe(realParsed.provisioned.operatorLegalEntity.vknUuid);
    expect(resolved.logoServiceCode).toBe('SRV-ROOM-01');

    // 4. W7-04.4(b): unknown actor -> ACTOR_STAFF_USER_UNRESOLVED
    await expect(
      driver.withTenantTransaction(provTenantUuid, async (client) => {
        await resolveTenantWriteContextTx(client, provTenantUuid, {
          staffUserUuid: randomUUID(),
        });
      }),
    ).rejects.toThrow(/ACTOR_STAFF_USER_UNRESOLVED/);
  });

  it('W7-04.4(c): HTTP smoke test — POS /api/pos/open-check on unprovisioned tenant returns 409 TENANT_NOT_PROVISIONED with 0 rows created', async () => {
    const unprovSlug = `w7s04_pos_unprov_${randomUUID().slice(0, 8)}`;
    const unprovTenantUuid = toDeterministicUuid('tenant', unprovSlug);
    const fakeStaffUuid = randomUUID();

    const posServer = createPosKdsTerminalServer({
      tenantId: unprovSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: SESSION_SECRET,
    });
    await new Promise<void>((resolve) => posServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = posServer.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const now = new Date();
      const exp = new Date(now.getTime() + 3600_000);
      const token = mintSignedSessionToken(
        {
          jti: randomUUID(),
          actorId: `unprov_gm_${unprovSlug}`,
          staffUserUuid: fakeStaffUuid,
          roleCode: 'GENERAL_MANAGER',
          roleIndex: 2,
          sgkVerified: true,
          tenantUuid: unprovTenantUuid,
          tenantId: unprovSlug,
          stationId: 'POS-SMOKE-01',
          allowedVknIds: ['VKN_HOTEL_OPCO_01'],
          allowedOutletIds: ['OUTLET_FNB_01'],
          issuedAtIso: now.toISOString(),
          expiresAtIso: exp.toISOString(),
          authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
        },
        SESSION_SECRET,
      );

      const cookieHeader = token.startsWith('panoptesh_session=') ? token : `panoptesh_session=${token}`;
      const res = await fetch(`${baseUrl}/api/pos/open-check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieHeader,
        },
        body: JSON.stringify({
          checkId: 'CHK-UNPROV-01',
          tableCode: 'T-01',
          covers: 2,
          profitCenterId: randomUUID(),
        }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      expect(res.status).toBe(409);
      expect(json['ok']).toBe(false);
      expect(json['error']).toBe('TENANT_NOT_PROVISIONED');

      const counts = await driver.withTenantTransaction(unprovTenantUuid, async (client) => {
        const vkn = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`,
          [unprovTenantUuid],
        );
        const chk = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.pos_check_header WHERE tenant_id = $1::uuid`,
          [unprovTenantUuid],
        );
        return { vkn: vkn.rows[0]?.cnt ?? -1, chk: chk.rows[0]?.cnt ?? -1 };
      });
      expect(counts).toEqual({ vkn: 0, chk: 0 });
    } finally {
      await new Promise<void>((resolve) => posServer.close(() => resolve()));
    }
  });

  it('W7-04.7 + W7-04.9: GET /api/simulation/seed-narven-resort returns 404 on both portal and gateway', async () => {
    const tenantSlug = `w7s04_sim404_${randomUUID().slice(0, 8)}`;
    const tenantUuid = toDeterministicUuid('tenant', tenantSlug);

    // 1. Gateway direct check
    const gateway = new EdgeHttpRpcGateway({
      sessionHmacSecret: SESSION_SECRET,
    });
    const gwRes = await gateway.handleRpcRequest({
      method: 'GET',
      path: '/api/simulation/seed-narven-resort',
      headers: {},
    });
    expect(gwRes.status).toBe(404);

    // 2. Portal server check (authenticated session)
    const actorId = `sim404_gm_${tenantSlug}`;
    const now = new Date();
    const exp = new Date(now.getTime() + 3600_000);
    const token = mintSignedSessionToken(
      {
        jti: randomUUID(),
        actorId,
        staffUserUuid: randomUUID(),
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId: tenantSlug,
        stationId: 'PORTAL-SIM404',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_01'],
        issuedAtIso: now.toISOString(),
        expiresAtIso: exp.toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
      },
      SESSION_SECRET,
    );
    const portalCookie = token.startsWith('panoptesh_session=') ? token : `panoptesh_session=${token}`;

    const portal = createPanopteshPortalServer({
      sessionHmacSecret: SESSION_SECRET,
      enablePostgresWriteThrough: false,
    });
    await new Promise<void>((resolve) => portal.listen(0, '127.0.0.1', () => resolve()));
    const addr = portal.address() as AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/simulation/seed-narven-resort`, {
        method: 'GET',
        headers: {
          Cookie: portalCookie,
        },
      });
      expect(res.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => portal.close(() => resolve()));
    }
  });
});
