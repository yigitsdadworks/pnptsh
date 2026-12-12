/**
 * Wave-4 Sprint 03 — Zero-Mock Live PostgreSQL 17.11 + HTTP Verification Suite
 *
 * Proves every Wave-4 Sprint 03 acceptance criterion against live PostgreSQL (`panoptesh_test`):
 * 1. W4-3.1a: Firing a check containing a `COLD_BAR` cocktail + `PASTRY` dessert + `HOT_LINE` steak
 *    via `POST /api/pos/fire-course` preserves exact `COLD_BAR`, `PASTRY`, and `HOT_LINE` in
 *    `public.pos_kds_ticket_state` (never overwritten to `'KDS-HOT-LINE'`).
 * 2. W4-3.1b: Voiding the fired `COLD_BAR` cocktail via `POST /api/pos/void-or-comp-item` emits
 *    `VOID_ALERT` to `COLD_BAR` in both `public.pos_kds_ticket_state` and the returned ticket.
 * 3. W4-3.1c & W4-3.2a: Client runtime `hospitality-client-runtime.ts` omits hardcoded
 *    `station: 'KDS-HOT-LINE'` in `pos-fire-course` and syncs `data-check-id` across action buttons
 *    and table tiles in `pos-add-item` so a 2nd item on a vacant table appends to the same check.
 * 4. W4-3.2b: Opening a check with a known DB PLU (`sale_price_try = 450.00`) while sending tampered
 *    `unitPriceTry: '0.01'` persists `450.00` from PostgreSQL in `pos_check_line` and HTTP response.
 * 5. W4-3.3: Cold `ensurePosHydratedFromPostgres` (after `resetLivePosKdsStore`) hydrates open checks
 *    (with `modifiers`, `allergyNotes`, `seatNumber`, `courseNumber`, and `subChecks`), drops closed
 *    checks, and hydrates `store.kdsTickets` directly from active `public.pos_kds_ticket_state` rows.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  toDeterministicUuid,
  ensureSisterAppBaselineTx,
} from '@panoptesh/db';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const SESSION_HMAC_SECRET = 'wave4-sprint03-session-hmac-secret-32bytes';

async function postJson(
  baseUrl: string,
  reqPath: string,
  body: Record<string, unknown>,
  token: string,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${reqPath}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('Wave-4 Sprint 03 — POS KDS Station Preservation, Vacant Table Multi-Add, Server-Side Prices & Multi-Lambda Hydration', () => {
  const tenantId = `w4s03-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const actorId = `sup-w4s03-${randomUUID().slice(0, 6)}`;
  const supervisorPin = '482910';

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl: string;
  let authToken = '';

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });

    const today = new Date().toISOString().slice(0, 10);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await ensureSisterAppBaselineTx(client, tenantId, today);

      // Seed dining tables
      for (const [tableNo, seats] of [
        ['T-10', 4],
        ['T-11', 2],
      ] as const) {
        const tblUuid = toDeterministicUuid(`pos_table:${baseline.tenantUuid}`, tableNo);
        await client.query(
          `INSERT INTO public.pos_dining_table (
             table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'VACANT')
           ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
          [tblUuid, baseline.tenantUuid, baseline.profitCenterUuid, tableNo, seats],
        );
      }

      // Seed 3 PLUs with distinct KDS stations & authoritative server-side prices
      const pluSeeds = [
        {
          code: 'PLU-W4-COCKTAIL',
          name: 'Thermal Citrus Negroni',
          station: 'COLD_BAR',
          price: '320.00',
          taxType: 'KDV_ALCOHOL_GENERAL',
          isAlcohol: true,
        },
        {
          code: 'PLU-W4-PASTRY',
          name: 'Pistachio Baklava Mille-Feuille',
          station: 'PASTRY',
          price: '210.00',
          taxType: 'KDV_ROOM_FNB',
          isAlcohol: false,
        },
        {
          code: 'PLU-W4-STEAK',
          name: 'Dry-Aged Ribeye Steak',
          station: 'HOT_LINE',
          price: '450.00',
          taxType: 'KDV_ROOM_FNB',
          isAlcohol: false,
        },
      ] as const;

      for (const p of pluSeeds) {
        const pluUuid = toDeterministicUuid(`plu:${baseline.tenantUuid}`, p.code);
        await client.query(
          `INSERT INTO public.pos_menu_plu_item (
             plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
             sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::numeric(18,2), $8, $9, false)
           ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
             item_name_tr = EXCLUDED.item_name_tr,
             kds_station_code = EXCLUDED.kds_station_code,
             sale_price_try = EXCLUDED.sale_price_try,
             tax_type_code = EXCLUDED.tax_type_code,
             is_alcoholic_beverage = EXCLUDED.is_alcoholic_beverage`,
          [
            pluUuid,
            baseline.tenantUuid,
            baseline.profitCenterUuid,
            p.code,
            p.name,
            p.station,
            p.price,
            p.taxType,
            p.isAlcohol,
          ],
        );
      }
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId,
      displayName: 'Wave4 Sprint03 Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${actorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${actorId}`,
      plainPinCode: supervisorPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    authToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId,
        displayName: 'Wave4 Sprint03 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-TERM-W4S03',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_HMAC_SECRET,
    );

    posServer = createPosKdsTerminalServer({
      tenantId,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      requireAuthForWrites: true,
    });
    await new Promise<void>((resolve) => posServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = posServer.address() as AddressInfo;
    posBaseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (posServer) {
      await new Promise<void>((resolve) => posServer.close(() => resolve()));
    }
    resetLivePosKdsStore(tenantId);
    await driver?.close();
  });

  it('W4-3.1: /api/pos/fire-course preserves COLD_BAR, PASTRY & HOT_LINE stations (never KDS-HOT-LINE), and voiding COLD_BAR cocktail emits VOID_ALERT to COLD_BAR', async () => {
    const checkId = `CHK-W4-STATIONS-${randomUUID().slice(0, 6).toUpperCase()}`;

    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId,
        tableCode: 'T-10',
        covers: 3,
        items: [
          {
            lineId: 'L-COCKTAIL-1',
            code: 'PLU-W4-COCKTAIL',
            name: 'Thermal Citrus Negroni',
            quantity: 1,
            unitPriceTry: '320.00',
            kdvPercent: 20,
            seatNumber: 1,
            courseNumber: 1,
            fireStatus: 'HELD',
            modifiers: ['No Ice', 'Orange Peel'],
          },
          {
            lineId: 'L-PASTRY-1',
            code: 'PLU-W4-PASTRY',
            name: 'Pistachio Baklava Mille-Feuille',
            quantity: 1,
            unitPriceTry: '210.00',
            kdvPercent: 10,
            seatNumber: 2,
            courseNumber: 1,
            fireStatus: 'HELD',
            allergyNotes: 'NUTS_SEPARATE_PLATE',
          },
          {
            lineId: 'L-STEAK-1',
            code: 'PLU-W4-STEAK',
            name: 'Dry-Aged Ribeye Steak',
            quantity: 1,
            unitPriceTry: '450.00',
            kdvPercent: 10,
            seatNumber: 3,
            courseNumber: 1,
            fireStatus: 'HELD',
            modifiers: ['Medium Rare'],
          },
        ],
      },
      authToken,
    );
    expect(openRes.status).toBe(200);
    expect(openRes.json['ok']).toBe(true);

    // Fire course 1 WITHOUT passing station (matching UI runtime behavior)
    const fireRes = await postJson(
      posBaseUrl,
      '/api/pos/fire-course',
      {
        checkId,
        tableCode: 'T-10',
        courseNumber: 1,
      },
      authToken,
    );
    expect(fireRes.status).toBe(200);
    expect(fireRes.json['ok']).toBe(true);
    const firedStations = (fireRes.json['firedStations'] as string[]) ?? [];
    expect(firedStations).toContain('COLD_BAR');
    expect(firedStations).toContain('PASTRY');
    expect(firedStations).toContain('HOT_LINE');
    expect(firedStations).not.toContain('KDS-HOT-LINE');

    // Verify PostgreSQL pos_kds_ticket_state preserved exact stations per line
    const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
    const kdsRowsAfterFire = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        line_code: string;
        kds_station_code: string;
        kds_status: string;
      }>(
        `SELECT l.line_code, k.kds_station_code, k.kds_status
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
          WHERE k.tenant_id = $1::uuid
            AND l.pos_check_id = $2::uuid
            AND l.reverses_check_line_id IS NULL
          ORDER BY l.line_code ASC`,
        [tenantUuid, posCheckUuid],
      );
      return res.rows;
    });

    const stationByLine = new Map(kdsRowsAfterFire.map((r) => [r.line_code, r]));
    expect(stationByLine.get('L-COCKTAIL-1')?.kds_station_code).toBe('COLD_BAR');
    expect(stationByLine.get('L-COCKTAIL-1')?.kds_status).toBe('FIRED');
    expect(stationByLine.get('L-PASTRY-1')?.kds_station_code).toBe('PASTRY');
    expect(stationByLine.get('L-PASTRY-1')?.kds_status).toBe('FIRED');
    expect(stationByLine.get('L-STEAK-1')?.kds_station_code).toBe('HOT_LINE');
    expect(stationByLine.get('L-STEAK-1')?.kds_status).toBe('FIRED');

    // Void the fired COLD_BAR cocktail and prove VOID_ALERT targets COLD_BAR (never HOT_LINE / KDS-HOT-LINE)
    const voidRes = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId,
        lineId: 'L-COCKTAIL-1',
        itemCode: 'PLU-W4-COCKTAIL',
        itemName: 'Thermal Citrus Negroni',
        operation: 'MANAGER_VOID',
        reasonCode: 'GUEST_CHANGED_MIND',
        managerActorId: actorId,
        managerPin: supervisorPin,
      },
      authToken,
    );
    expect(voidRes.status).toBe(200);
    expect(voidRes.json['ok']).toBe(true);
    const voidAlertTicket = voidRes.json['voidAlertTicket'] as Record<string, unknown> | null;
    expect(voidAlertTicket).not.toBeNull();
    expect(voidAlertTicket?.['station']).toBe('COLD_BAR');
    expect(voidAlertTicket?.['status']).toBe('VOID_ALERT');

    const voidRowsPg = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        kds_station_code: string;
        kds_status: string;
        ticket_type: string;
      }>(
        `SELECT k.kds_station_code, k.kds_status, k.ticket_type
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
          WHERE k.tenant_id = $1::uuid
            AND l.pos_check_id = $2::uuid
            AND l.reverses_check_line_id IS NOT NULL`,
        [tenantUuid, posCheckUuid],
      );
      return res.rows;
    });
    expect(voidRowsPg).toHaveLength(1);
    expect(voidRowsPg[0]?.kds_station_code).toBe('COLD_BAR');
    expect(voidRowsPg[0]?.kds_status).toBe('VOID_ALERT');
    expect(voidRowsPg[0]?.ticket_type).toBe('VOID_ALERT');
  });

  it('W4-3.2: /api/pos/open-check resolves unitPriceTry strictly server-side from pos_menu_plu_item.sale_price_try (ignoring tampered 0.01)', async () => {
    const checkId = `CHK-W4-PRICE-${randomUUID().slice(0, 6).toUpperCase()}`;

    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId,
        tableCode: 'T-11',
        covers: 2,
        itemCode: 'PLU-W4-STEAK',
        itemName: 'Dry-Aged Ribeye Steak',
        quantity: 2,
        unitPriceTry: '0.01',
        kdvPercent: 10,
      },
      authToken,
    );
    expect(openRes.status).toBe(200);
    expect(openRes.json['ok']).toBe(true);

    const returnedCheck = openRes.json['check'] as {
      totalTry: string;
      totalTryFormatted: string;
      items: Array<{ unitPriceTry: string; grossTry: string; kdsStationCode?: string }>;
    };
    expect(returnedCheck.items[0]?.unitPriceTry).toBe('450.00');
    expect(returnedCheck.totalTry).toBe('900.00');

    // Verify PostgreSQL pos_check_line persisted 450.00 unit price & 900.00 net_payable_try
    const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
    const lineRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{
        unit_price_try: string;
        net_payable_try: string;
      }>(
        `SELECT unit_price_try::numeric(18,2)::text AS unit_price_try,
                net_payable_try::numeric(18,2)::text AS net_payable_try
           FROM public.pos_check_line
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      return res.rows;
    });
    expect(lineRows).toHaveLength(1);
    expect(lineRows[0]?.unit_price_try).toBe('450.00');
    expect(lineRows[0]?.net_payable_try).toBe('900.00');
  });

  it('W4-3.3: Cold ensurePosHydratedFromPostgres hydrates open checks (modifiers, allergies, seat/course, subChecks), drops closed checks, and hydrates store.kdsTickets', async () => {
    const openCheckId = `CHK-W4-HYDRATE-OPEN-${randomUUID().slice(0, 6).toUpperCase()}`;
    const closedCheckId = `CHK-W4-HYDRATE-CLOSED-${randomUUID().slice(0, 6).toUpperCase()}`;

    // 1. Open check with modifiers, allergyNotes, seatNumber, courseNumber
    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: openCheckId,
        tableCode: 'T-10',
        covers: 2,
        items: [
          {
            lineId: 'L-HYD-1',
            code: 'PLU-W4-STEAK',
            name: 'Dry-Aged Ribeye Steak',
            quantity: 1,
            unitPriceTry: '450.00',
            kdvPercent: 10,
            seatNumber: 2,
            courseNumber: 2,
            fireStatus: 'HELD',
            modifiers: ['Well Done', 'Garlic Butter'],
            allergyNotes: 'CELIAC_GLUTEN_FREE',
          },
        ],
      },
      authToken,
    );
    expect(openRes.status).toBe(200);

    // 2. Split the open check into 2 sub-checks in PG
    const splitRes = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      {
        checkId: openCheckId,
        splitMode: 'EQUAL_N_WAYS',
        splitCount: 2,
      },
      authToken,
    );
    expect(splitRes.status).toBe(200);

    // 3. Fire Course 2 so an active KDS ticket exists in pos_kds_ticket_state
    const fireRes = await postJson(
      posBaseUrl,
      '/api/pos/fire-course',
      {
        checkId: openCheckId,
        tableCode: 'T-10',
        courseNumber: 2,
      },
      authToken,
    );
    expect(fireRes.status).toBe(200);

    // 4. Open a second check and mark it CLOSED/SETTLED directly in PG (simulating another Vercel lambda settling it)
    const openClosedRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: closedCheckId,
        tableCode: 'T-11',
        covers: 1,
        itemCode: 'PLU-W4-PASTRY',
        itemName: 'Pistachio Baklava Mille-Feuille',
        unitPriceTry: '210.00',
      },
      authToken,
    );
    expect(openClosedRes.status).toBe(200);

    const closedCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, closedCheckId);
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.pos_check_header
            SET check_status = 'SETTLED_OKC_FISCAL',
                settlement_tender = 'SETTLED_OKC_FISCAL',
                closed_at = now()
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, closedCheckUuid],
      );
    });

    // 5. Simulate a cold Vercel lambda by wiping in-memory store completely
    resetLivePosKdsStore(tenantId);

    // 6. Hit GET /api/pos/live-state (triggers ensurePosHydratedFromPostgres)
    const stateRes = await fetch(`${posBaseUrl}/api/pos/live-state`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(stateRes.status).toBe(200);
    const liveState = (await stateRes.json()) as {
      openChecks: Array<{
        checkId: string;
        items: Array<{
          lineId: string;
          seatNumber?: number;
          courseNumber?: number;
          modifiers?: string[];
          allergyNotes?: string;
          kdsStationCode?: string;
        }>;
        subChecks?: Array<{ subCheckId: string; amountTry: string }>;
      }>;
      kdsTickets: Array<{
        ticketId: string;
        checkId: string;
        station: string;
        status: string;
        courseNumber: number;
      }>;
    };

    // Closed check MUST NOT appear in openChecks
    expect(liveState.openChecks.some((c) => c.checkId === closedCheckId)).toBe(false);

    // Open check MUST be hydrated with modifiers, allergyNotes, seatNumber, courseNumber, and subChecks
    const hydratedOpen = liveState.openChecks.find((c) => c.checkId === openCheckId);
    expect(hydratedOpen).toBeDefined();
    expect(hydratedOpen?.items[0]?.seatNumber).toBe(2);
    expect(hydratedOpen?.items[0]?.courseNumber).toBe(2);
    expect(hydratedOpen?.items[0]?.modifiers).toEqual(['Well Done', 'Garlic Butter']);
    expect(hydratedOpen?.items[0]?.allergyNotes).toBe('CELIAC_GLUTEN_FREE');
    expect(hydratedOpen?.items[0]?.kdsStationCode).toBe('HOT_LINE');
    expect(hydratedOpen?.subChecks).toHaveLength(2);
    expect(hydratedOpen?.subChecks?.map((s) => s.amountTry)).toEqual(['225.00', '225.00']);

    // store.kdsTickets MUST be hydrated directly from active public.pos_kds_ticket_state rows
    expect(liveState.kdsTickets.length).toBeGreaterThan(0);
    const hydratedHotTicket = liveState.kdsTickets.find(
      (t) => t.checkId === openCheckId && t.station === 'HOT_LINE' && t.courseNumber === 2,
    );
    expect(hydratedHotTicket).toBeDefined();
    expect(hydratedHotTicket?.status).toBe('FIRED');

    // Cold GET /kds SSR page MUST render hydrated active tickets
    const kdsHtmlRes = await fetch(`${posBaseUrl}/kds`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(kdsHtmlRes.status).toBe(200);
    const kdsHtml = await kdsHtmlRes.text();
    expect(kdsHtml).toContain('Dry-Aged Ribeye Steak');
  });

  it('W4-3.1c & W4-3.2a: Client runtime removes KDS-HOT-LINE fallback on fire-course and propagates data-check-id on pos-add-item', () => {
    const runtimePath = path.resolve(
      process.cwd(),
      'packages/ui/src/hospitality-client-runtime.ts',
    );
    const runtimeSrc = fs.readFileSync(runtimePath, 'utf8');
    // pos-fire-course MUST NOT hardcode 'KDS-HOT-LINE'
    expect(runtimeSrc).not.toContain("station: fds.station || 'KDS-HOT-LINE'");
    // pos-add-item MUST sync data-check-id onto action buttons & table tiles
    expect(runtimeSrc).toContain("el.setAttribute('data-check-id', newCheckId)");
    expect(runtimeSrc).toContain("tile.setAttribute('data-check-id', newCheckId)");
  });
});
