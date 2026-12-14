/**
 * Wave-7 Sprint 05 — Live PostgreSQL 17.11 POS PLU Master Integrity & Settlement Tests
 *
 * Proves W7-05.1 & W7-05.2 against real PostgreSQL 17.11 with zero mocks:
 * 1. Seeded PLU `T-STEAK` at 850.00 (`KDV_ROOM_FNB`): opening a check with tampered
 *    `unitPriceTry: '0.01'`, `kdvPercent: 1`, `name: 'Hacked'` persists line price 850.00,
 *    resolves KDV 10%, and leaves `pos_menu_plu_item` completely unchanged.
 * 2. Unknown PLU code -> 422 `POS_PLU_NOT_FOUND` and `COUNT(*)` of `pos_menu_plu_item` unchanged.
 * 3. Missing PLU code -> 422 `POS_PLU_CODE_REQUIRED`; zero-priced PLU -> 422 `POS_PLU_PRICE_NOT_CONFIGURED`.
 * 4. Settling a non-existent check ID with `items` in body -> 404 `POS_CHECK_NOT_FOUND`.
 * 5. `kdvPercentForPluTaxTypeCode` maps canonical codes and fails closed on unmapped codes.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  kdvPercentForPluTaxTypeCode,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_HMAC_SECRET = 'wave7-sprint05-pos-session-hmac-secret-32b';

describe('Wave-7 Sprint 05 — POS Menu Master-Data Integrity & Persisted-Only Settlement', () => {
  const tenantId = `w7s05pos-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const captainActorId = `cap-w7s05-${randomUUID().slice(0, 6)}`;

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl = '';
  let captainToken = '';
  let fixtureProfitCenterUuid = '';

  async function postJson(
    reqPath: string,
    body: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${posBaseUrl}${reqPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${captainToken}`,
      },
      body: JSON.stringify({ profitCenterId: fixtureProfitCenterUuid, ...body }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    const today = new Date().toISOString().slice(0, 10);

    let fixtureStaffUserUuid = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, today);
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [baseline.tenantUuid],
      );

      await client.query(
        `INSERT INTO public.pos_dining_table (
           table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'T-75', 4, 'VACANT')
         ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
        [
          toDeterministicUuid(`pos_table:${baseline.tenantUuid}`, 'T-75'),
          baseline.tenantUuid,
          baseline.profitCenterUuid,
        ],
      );

      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'T-STEAK', 'Dry-Aged T-Bone Steak', 'GRILL', 850.00, 'KDV_ROOM_FNB', false, false),
           ($4::uuid, $2::uuid, $3::uuid, 'T-ZERO', 'Unpriced Test Item', 'HOT_LINE', 0.00, 'KDV_ROOM_FNB', false, false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           item_name_tr = EXCLUDED.item_name_tr,
           kds_station_code = EXCLUDED.kds_station_code,
           sale_price_try = EXCLUDED.sale_price_try,
           tax_type_code = EXCLUDED.tax_type_code`,
        [
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'T-STEAK'),
          baseline.tenantUuid,
          baseline.profitCenterUuid,
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'T-ZERO'),
        ],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: captainActorId,
      displayName: 'Wave7 Sprint05 Captain',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04W7C${captainActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${captainActorId}`,
      plainPinCode: '739154',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600_000);
    captainToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: captainActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave7 Sprint05 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W7S05-01',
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
      requireAuth: true,
      sessionHmacSecret: SESSION_HMAC_SECRET,
    });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => posServer?.close(() => resolve()));
    await driver?.close();
  });

  it('W7-05.1(a): kdvPercentForPluTaxTypeCode maps canonical codes and fails closed on unknown codes', () => {
    expect(kdvPercentForPluTaxTypeCode('KDV_STAPLE_1')).toBe(1);
    expect(kdvPercentForPluTaxTypeCode('KDV_ROOM_FNB')).toBe(10);
    expect(kdvPercentForPluTaxTypeCode('KDV_ALCOHOL_GENERAL')).toBe(20);
    expect(() => kdvPercentForPluTaxTypeCode('KDV_INVENTED_99')).toThrow(
      /POS_PLU_TAX_TYPE_UNMAPPED/,
    );
  });

  it('W7-05.1(b): open-check uses authoritative PLU price (850.00) and KDV (10%), ignoring client tampering and leaving PLU master unchanged', async () => {
    const checkId = `CHK-W7S05-STEAK-${randomUUID().slice(0, 6).toUpperCase()}`;
    const res = await postJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-75',
      covers: 2,
      items: [
        {
          lineId: 'L-STEAK-1',
          code: 'T-STEAK',
          name: 'Hacked',
          quantity: 1,
          unitPriceTry: '0.01',
          kdvPercent: 1,
        },
      ],
    });

    expect(res.status, JSON.stringify(res.json)).toBe(200);
    expect(res.json['ok']).toBe(true);
    const check = res.json['check'] as {
      totalTry: string;
      items: Array<{ unitPriceTry: string; kdvPercent: number; kdsStationCode: string }>;
    };
    expect(check.totalTry).toBe('850.00');
    expect(check.items[0]?.unitPriceTry).toBe('850.00');
    expect(check.items[0]?.kdvPercent).toBe(10);
    expect(check.items[0]?.kdsStationCode).toBe('GRILL');

    // Verify persisted line in PostgreSQL and untouched PLU master row
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const lineRes = await client.query<{
        unit_price_try: string;
        net_payable_try: string;
      }>(
        `SELECT l.unit_price_try::numeric(18,2)::text AS unit_price_try,
                l.net_payable_try::numeric(18,2)::text AS net_payable_try
           FROM public.pos_check_line l
           JOIN public.pos_check_header h ON h.pos_check_id = l.pos_check_id
          WHERE l.tenant_id = $1::uuid AND h.check_code = $2`,
        [tenantUuid, checkId],
      );
      expect(lineRes.rows).toHaveLength(1);
      expect(lineRes.rows[0]?.unit_price_try).toBe('850.00');
      expect(lineRes.rows[0]?.net_payable_try).toBe('850.00');

      const pluRes = await client.query<{
        item_name_tr: string;
        tax_type_code: string;
        sale_price_try: string;
      }>(
        `SELECT item_name_tr, tax_type_code, sale_price_try::numeric(18,2)::text AS sale_price_try
           FROM public.pos_menu_plu_item
          WHERE tenant_id = $1::uuid AND plu_code = 'T-STEAK'`,
        [tenantUuid],
      );
      expect(pluRes.rows).toHaveLength(1);
      expect(pluRes.rows[0]?.item_name_tr).toBe('Dry-Aged T-Bone Steak');
      expect(pluRes.rows[0]?.tax_type_code).toBe('KDV_ROOM_FNB');
      expect(pluRes.rows[0]?.sale_price_try).toBe('850.00');
    });
  });

  it('W7-05.1(c): unknown PLU code returns 422 POS_PLU_NOT_FOUND and leaves pos_menu_plu_item count unchanged', async () => {
    const beforeCount = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return r.rows[0]?.cnt ?? 0;
    });

    const checkId = `CHK-W7S05-UNKNOWN-${randomUUID().slice(0, 6).toUpperCase()}`;
    const res = await postJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-75',
      covers: 2,
      items: [
        {
          lineId: 'L-UNK-1',
          code: 'NO-SUCH-PLU-999',
          name: 'Injected Menu Item',
          quantity: 1,
          unitPriceTry: '1.00',
          kdvPercent: 1,
        },
      ],
    });

    expect(res.status, JSON.stringify(res.json)).toBe(422);
    expect(res.json['ok']).toBe(false);
    expect(res.json['error']).toBe('POS_PLU_NOT_FOUND');
    expect(String(res.json['message'] ?? '')).toContain('NO-SUCH-PLU-999');

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const afterRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.pos_menu_plu_item WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      expect(afterRes.rows[0]?.cnt).toBe(beforeCount);

      // Entire transaction aborted: check header was not persisted
      const hdrRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.pos_check_header WHERE tenant_id = $1::uuid AND check_code = $2`,
        [tenantUuid, checkId],
      );
      expect(hdrRes.rows[0]?.cnt).toBe(0);
    });
  });

  it('W7-05.1(d): missing PLU code returns 422 POS_PLU_CODE_REQUIRED and zero-priced PLU returns 422 POS_PLU_PRICE_NOT_CONFIGURED', async () => {
    const missingCodeRes = await postJson('/api/pos/open-check', {
      checkId: `CHK-W7S05-NOCODE-${randomUUID().slice(0, 6).toUpperCase()}`,
      tableCode: 'T-75',
      covers: 1,
      items: [{ lineId: 'L-NC-1', name: 'No Code Item', quantity: 1, unitPriceTry: '50.00' }],
    });
    expect(missingCodeRes.status, JSON.stringify(missingCodeRes.json)).toBe(422);
    expect(missingCodeRes.json['error']).toBe('POS_PLU_CODE_REQUIRED');

    const zeroPriceRes = await postJson('/api/pos/open-check', {
      checkId: `CHK-W7S05-ZERO-${randomUUID().slice(0, 6).toUpperCase()}`,
      tableCode: 'T-75',
      covers: 1,
      items: [
        {
          lineId: 'L-ZERO-1',
          code: 'T-ZERO',
          name: 'Unpriced Test Item',
          quantity: 1,
          unitPriceTry: '99.00',
        },
      ],
    });
    expect(zeroPriceRes.status, JSON.stringify(zeroPriceRes.json)).toBe(422);
    expect(zeroPriceRes.json['error']).toBe('POS_PLU_PRICE_NOT_CONFIGURED');
  });

  it('W7-05.2: settling a non-existent check id with items in the body returns 404 POS_CHECK_NOT_FOUND', async () => {
    const ghostCheckId = `CHK-W7S05-GHOST-${randomUUID().slice(0, 6).toUpperCase()}`;
    const res = await postJson('/api/pos/settle-check', {
      checkId: ghostCheckId,
      settlementType: 'SETTLED_OKC_FISCAL',
      paymentMethod: 'CASH',
      items: [
        {
          lineId: 'L-GHOST-1',
          code: 'T-STEAK',
          name: 'Ghost Steak',
          quantity: 1,
          unitPriceTry: '0.01',
          kdvPercent: 10,
        },
      ],
    });

    expect(res.status, JSON.stringify(res.json)).toBe(404);
    expect(res.json['ok']).toBe(false);
    expect(res.json['error']).toBe('POS_CHECK_NOT_FOUND');
  });
});
