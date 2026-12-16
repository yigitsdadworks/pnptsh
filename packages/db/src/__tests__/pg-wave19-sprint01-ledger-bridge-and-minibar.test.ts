/**
 * Wave-19 Sprint 01 — Ledger Integrity, Projection-Only Bridge, Mixed-KDV POS & Minibar 391 Split
 * (Live PostgreSQL 17.11, all DB access through the app_user RLS driver)
 *
 * Proves P0-1, P0-2, P1-1, P1-2 and P2-1:
 *  1. POS room charge: single-rate, mixed 10%+20%, 2 sub-checks (same room / different rooms),
 *     zero duplicate legs after the portal bridge event, retry -> 409.
 *  2. PWA minibar 120 TRY @ 20% -> 3 legs + reference_no / source_app; missing PLU / tax class -> 422.
 *  3. Bridge: apply failure leaves no dedup row; retry applies cleanly; second success dedups;
 *     missing HMAC secret fails closed; emitter retry / auth semantics.
 *  4. insertBalancedFolioDoubleEntryTx rejects revenue + KDV > 0.
 */
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  PostgresPoolSqlDriver,
  insertBalancedFolioDoubleEntryTx,
  insertTaxedRevenuePostingTx,
  toDeterministicUuid,
} from '../index.js';
import {
  assertBridgeSecretConfigured,
  buildCrossAppEventId,
  mintSignedSessionToken,
  resetBridgeDeliveryCountersForTests,
  bridgeDeliveryCounters,
  signBridgeEventWithHeaders,
  startCrossAppEventDelivery,
} from '@panoptesh/kernel';
import {
  buildPosRoomChargeReference,
  createPosKdsTerminalServer,
} from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { createStaffMobilePwaServer } from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const BRIDGE_SECRET = 'wave19-s01-bridge-secret-0123456789abcdef0123456789abcdef';

interface LedgerRow {
  trx_code: string;
  entry_direction: string;
  logo_gl_account_code: string;
  gross_amount_try: string;
  reference_no: string | null;
  source_app: string | null;
  source_ref: string | null;
  folio_window_id: string;
}

describe('Wave-19 Sprint 01 — ledger integrity, projection-only bridge & minibar KDV split (live PG17, app_user)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const tenantKey = `w19s01_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantUuid.slice(0, 8);
  const businessDate = '2026-12-05';
  const sessionSecret = `w19s01-session-secret-${suf}-0123456789abcdef`;

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const unit305Id = crypto.randomUUID();
  const unit412Id = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const res305Id = crypto.randomUUID();
  const res412Id = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();

  const staffCookie = mintSignedSessionToken(
    {
      actorId: staffUserId,
      staffUserUuid: staffUserId,
      tenantUuid,
      tenantId: tenantKey,
      roleCode: 'D01_GENERAL_MANAGER',
      allowedVknIds: [vknId],
      sgkVerified: true,
      stationId: 'W19S01-STATION',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    sessionSecret,
  );

  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let staffServer: ReturnType<typeof createStaffMobilePwaServer>;
  let portalServer: ReturnType<typeof createPanopteshPortalServer>;
  let posUrl = '';
  let staffUrl = '';
  let portalUrl = '';

  const listen = (srv: import('node:http').Server): Promise<string> =>
    new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(srv.address() as AddressInfo).port}`));
    });

  async function ledgerByRef(refPrefix: string): Promise<LedgerRow[]> {
    return driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<LedgerRow>(
        `SELECT trx_code, TRIM(entry_direction) AS entry_direction, logo_gl_account_code,
                gross_amount_try::text, reference_no, source_app, source_ref, folio_window_id::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND reference_no LIKE $2
          ORDER BY entry_direction DESC, logo_gl_account_code ASC, reference_no ASC`,
        [tenantUuid, `${refPrefix}%`],
      );
      return r.rows;
    });
  }

  const receivable = (rows: LedgerRow[]): LedgerRow[] =>
    rows.filter((r) => r.entry_direction === 'D' && r.logo_gl_account_code === '120.01.001');

  async function postJson(
    base: string,
    path: string,
    body: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: staffCookie },
      body: JSON.stringify(body),
    });
    return { status: res.status, json: (await res.json()) as Record<string, unknown> };
  }

  async function openMixedCheck(checkId: string, table: string): Promise<void> {
    const r = await postJson(posUrl, '/api/pos/open-check', {
      checkId,
      profitCenterId,
      tableCode: table,
      covers: 2,
      items: [
        { lineId: `${checkId}-L1`, code: 'PLU-W19-RAKI', name: 'Raki Double', quantity: 1 },
        { lineId: `${checkId}-L2`, code: 'PLU-W19-LAMB', name: 'Lamb Rack', quantity: 1 },
      ],
    });
    expect(r.status).toBe(200);
  }

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `W19_${suf}`, `Wave19 S01 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave19 S01 AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantUuid, `77${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave19 GM', 'GENERAL_MANAGER', 1)
         ON CONFLICT (tenant_id, username) DO NOTHING`,
        [staffUserId, tenantUuid, `w19_gm_${suf}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no,
            usali_schedule_code, logo_cost_center_code, scheduling_engine_mode, e_adisyon_obligated, is_active)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Wave19 Outlet', 2, 'SCH-02-FNB', 'CC-02', 'NONE', TRUE, TRUE)`,
        [profitCenterId, tenantUuid, vknId, `PC_${suf}`],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ROOM_FNB', 10.00, '2024-01-01'::date),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.00, '2024-01-01'::date)`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'W19 Wing', 'HOTEL_WING')`,
        [blockId, tenantUuid, `BL_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'W19 Suite', 2, 2)`,
        [categoryId, tenantUuid, `CT_${suf}`],
      );
      for (const [uId, uNo] of [
        [unit305Id, '305'],
        [unit412Id, '412'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 3, 'SEC-1', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
          [uId, tenantUuid, uNo, blockId, categoryId],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TCKN', $3, 'TR', 'Defne', 'Yilmaz')`,
        [profileId, tenantUuid, `55${String(Date.now()).slice(-9)}`],
      );
      for (const [rId, unitId, pnr] of [
        [res305Id, unit305Id, `W19A${suf.toUpperCase()}`],
        [res412Id, unit412Id, `W19B${suf.toUpperCase()}`],
      ] as const) {
        await client.query(
          `INSERT INTO public.reservation_master
             (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
              channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 4), 'CHECKED_IN', FALSE)`,
          [rId, tenantUuid, pnr, profileId, categoryId, unitId, businessDate],
        );
      }
      await client.query(
        `INSERT INTO public.pos_menu_plu_item
           (tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code, sale_price_try, tax_type_code, is_alcoholic_beverage, is_minibar_sku)
         VALUES
           ($1::uuid, $2::uuid, 'PLU-W19-RAKI', 'Raki Double', 'BAR', 600.00, 'KDV_ALCOHOL_GENERAL', TRUE, FALSE),
           ($1::uuid, $2::uuid, 'PLU-W19-LAMB', 'Lamb Rack', 'HOT_LINE', 440.00, 'KDV_ROOM_FNB', FALSE, FALSE),
           ($1::uuid, $2::uuid, 'MB-W19-ALC', 'Minibar Alcohol 120', 'BAR', 120.00, 'KDV_ALCOHOL_GENERAL', TRUE, TRUE),
           ($1::uuid, $2::uuid, 'MB-W19-SNACK', 'Minibar Snack 33.33', 'BAR', 33.33, 'KDV_ROOM_FNB', FALSE, TRUE),
           ($1::uuid, $2::uuid, 'MB-W19-NOSCHED', 'Minibar Unscheduled Tax', 'BAR', 50.00, 'KDV_UNSCHEDULED_CLASS', FALSE, TRUE)`,
        [tenantUuid, profitCenterId],
      );
    });

    posServer = createPosKdsTerminalServer({
      tenantId: tenantKey,
      terminalId: 'POS-W19S01',
      sessionHmacSecret: sessionSecret,
      pgDriver: driver,
    });
    staffServer = createStaffMobilePwaServer({
      tenantId: tenantKey,
      sessionHmacSecret: sessionSecret,
      pgDriver: driver,
    });
    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: sessionSecret,
      bridgeHmacSecret: BRIDGE_SECRET,
    });
    posUrl = await listen(posServer);
    staffUrl = await listen(staffServer);
    portalUrl = await listen(portalServer);
  });

  afterAll(async () => {
    const closeSrv = (srv?: import('node:http').Server): Promise<void> =>
      srv?.listening ? new Promise<void>((r) => srv.close(() => r())) : Promise.resolve();
    await Promise.all([closeSrv(posServer), closeSrv(staffServer), closeSrv(portalServer)]);
    await driver.close();
  });

  it('1a. P0-2: composite per-bucket reference is deterministic, hash-tailed past 64 chars, never blindly truncated', () => {
    expect(buildPosRoomChargeReference('CHK-1', null, 10)).toBe('CHK-1-KDV10');
    expect(buildPosRoomChargeReference('CHK-1', 'CHK-1-S2', 20)).toBe('CHK-1:CHK-1-S2-KDV20');
    const longA = buildPosRoomChargeReference('C'.repeat(70), 'SUB-A', 20);
    const longB = buildPosRoomChargeReference('C'.repeat(70), 'SUB-B', 20);
    expect(longA.length).toBeLessThanOrEqual(64);
    expect(longA.endsWith('-KDV20')).toBe(true);
    expect(longA).not.toBe(longB);
    expect(buildPosRoomChargeReference('C'.repeat(70), 'SUB-A', 20)).toBe(longA);
  });

  it('1b. P0-1/P0-2: single-rate check to room 305 -> exactly one receivable leg with composite ref + source keys', async () => {
    const checkId = `CHK-W19-1-${suf}`;
    const open = await postJson(posUrl, '/api/pos/open-check', {
      checkId,
      profitCenterId,
      tableCode: 'T-W19-1',
      covers: 1,
      items: [{ lineId: `${checkId}-L1`, code: 'PLU-W19-LAMB', name: 'Lamb Rack', quantity: 1 }],
    });
    expect(open.status).toBe(200);
    const settle = await postJson(posUrl, '/api/pos/settle-check', {
      checkId,
      profitCenterId,
      tenderType: 'ROOM_CHARGE',
      roomNumber: '305',
    });
    expect(settle.status).toBe(200);
    const rows = await ledgerByRef(checkId);
    const ar = receivable(rows);
    expect(ar).toHaveLength(1);
    expect(ar[0]!.reference_no).toBe(`${checkId}-KDV10`);
    expect(ar[0]!.source_app).toBe('POS');
    expect(ar[0]!.source_ref).toBe(`${checkId}-KDV10`);
    expect(ar[0]!.gross_amount_try).toBe('440.00');

    // Bridge event (as emitted by POS) must not create any further ledger rows.
    const before = (await ledgerByRef(checkId)).length;
    const evt = JSON.stringify({
      eventId: `pos-kds-terminal:POS_CHECK_SETTLED:${checkId}`,
      sourceApp: 'pos-kds-terminal',
      eventType: 'POS_CHECK_SETTLED',
      tenantId: tenantKey,
      occurredAtIso: new Date().toISOString(),
      payload: { checkId, settlementType: 'SETTLED_ROOM_CHARGE', roomNumber: '305', settledTryFormatted: '440.00 TRY' },
    });
    const bridgeRes = await fetch(`${portalUrl}/api/bridge/cross-app-event`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...signBridgeEventWithHeaders(evt, BRIDGE_SECRET) },
      body: evt,
    });
    expect(bridgeRes.status).toBe(200);
    expect((await ledgerByRef(checkId)).length).toBe(before);
    expect(receivable(await ledgerByRef(checkId))).toHaveLength(1);
  });

  it('1c. P0-2: mixed 10%+20% check to room 305 -> two per-rate receivable legs, exact revenue / 391 legs, balanced', async () => {
    const checkId = `CHK-W19-MIX-${suf}`;
    await openMixedCheck(checkId, 'T-W19-2');
    const settle = await postJson(posUrl, '/api/pos/settle-check', {
      checkId,
      profitCenterId,
      tenderType: 'ROOM_CHARGE',
      roomNumber: '305',
    });
    expect(settle.status).toBe(200);
    const rows = await ledgerByRef(checkId);
    const ar = receivable(rows);
    expect(ar.map((r) => [r.reference_no, r.gross_amount_try]).sort()).toEqual([
      [`${checkId}-KDV10`, '440.00'],
      [`${checkId}-KDV20`, '600.00'],
    ]);
    const gl = (code: string) => rows.filter((r) => r.logo_gl_account_code === code && r.entry_direction === 'C');
    expect(gl('391.01.020').map((r) => r.gross_amount_try)).toEqual(['100.00']);
    expect(gl('391.01.010').map((r) => r.gross_amount_try)).toEqual(['40.00']);
    expect(gl('600.02.001').map((r) => r.gross_amount_try).sort()).toEqual(['400.00', '500.00']);
    const debit = rows.filter((r) => r.entry_direction === 'D').reduce((a, r) => a + Number(r.gross_amount_try), 0);
    const credit = rows.filter((r) => r.entry_direction === 'C').reduce((a, r) => a + Number(r.gross_amount_try), 0);
    expect(debit.toFixed(2)).toBe(credit.toFixed(2));
  });

  it('1d. P0-2: mixed check split into 2 sub-checks, both to room 305 -> 4 receivable legs with distinct refs; retry -> 409', async () => {
    const checkId = `CHK-W19-SPLITSAME-${suf}`;
    await openMixedCheck(checkId, 'T-W19-3');
    const split = await postJson(posUrl, '/api/pos/split-check', { checkId, splitMode: 'EQUAL_N_WAYS', splitCount: 2 });
    expect(split.status).toBe(200);
    const subs = split.json['subChecks'] as Array<{ subCheckId: string }>;
    for (const sc of subs) {
      const r = await postJson(posUrl, '/api/pos/settle-check', {
        checkId,
        subCheckId: sc.subCheckId,
        profitCenterId,
        paymentMethod: 'ROOM_CHARGE',
        roomNumber: '305',
      });
      expect(r.status).toBe(200);
    }
    const ar = receivable(await ledgerByRef(checkId));
    expect(ar).toHaveLength(4);
    expect(new Set(ar.map((r) => r.reference_no)).size).toBe(4);
    expect(new Set(ar.map((r) => r.source_ref)).size).toBe(4);

    const retry = await postJson(posUrl, '/api/pos/settle-check', {
      checkId,
      subCheckId: subs[0]!.subCheckId,
      profitCenterId,
      paymentMethod: 'ROOM_CHARGE',
      roomNumber: '305',
    });
    expect(retry.status).toBe(409);
    expect(receivable(await ledgerByRef(checkId))).toHaveLength(4);
  });

  it('1e. P0-2: sub-check 1 -> room 305, sub-check 2 -> room 412 -> each folio gets only its own legs', async () => {
    const checkId = `CHK-W19-SPLITDIFF-${suf}`;
    await openMixedCheck(checkId, 'T-W19-4');
    const split = await postJson(posUrl, '/api/pos/split-check', { checkId, splitMode: 'EQUAL_N_WAYS', splitCount: 2 });
    const subs = split.json['subChecks'] as Array<{ subCheckId: string }>;
    const rooms = ['305', '412'];
    for (const [i, sc] of subs.entries()) {
      const r = await postJson(posUrl, '/api/pos/settle-check', {
        checkId,
        subCheckId: sc.subCheckId,
        profitCenterId,
        paymentMethod: 'ROOM_CHARGE',
        roomNumber: rooms[i]!,
      });
      expect(r.status).toBe(200);
    }
    const ar = receivable(await ledgerByRef(checkId));
    expect(ar).toHaveLength(4);
    expect(new Set(ar.map((r) => r.folio_window_id)).size).toBe(2);
    for (const sc of subs) {
      const own = ar.filter((r) => (r.reference_no ?? '').includes(`:${sc.subCheckId}-KDV`));
      expect(own).toHaveLength(2);
      expect(new Set(own.map((r) => r.folio_window_id)).size).toBe(1);
    }
  });

  it('1f. P0-2: unique index uq_folio_ledger_entry_source_debit rejects a duplicate source key (23505)', async () => {
    const checkId = `CHK-W19-1-${suf}`;
    const rows = await ledgerByRef(checkId);
    const original = receivable(rows)[0]!;
    let caught: { code?: string; constraint?: string } | null = null;
    try {
      await driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
             trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
             gross_amount_try, fx_currency_code, fx_amount, transaction_group, is_revenue,
             debit_amount_try, credit_amount_try, amount_net_try, reference_no, source_app, source_ref
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 'D',
             'ZZ_DUP_TEST', 'SCH-AR-GUEST', '120.01.001', 1.00, 0, 0,
             1.00, 'TRY', 1.00, 'RECEIVABLE', false,
             1.00, 0.00, 1.00, 'DUP-REF-OTHER', $6, $7
           )`,
          [crypto.randomUUID(), tenantUuid, original.folio_window_id, vknId, businessDate, original.source_app, original.source_ref],
        );
      });
    } catch (e) {
      caught = e as { code?: string; constraint?: string };
    }
    expect(caught?.code).toBe('23505');
    expect(caught?.constraint).toBe('uq_folio_ledger_entry_source_debit');
  });

  it('2a. P1-1/P2-1: PWA minibar 120 TRY @ 20% -> D 120.00 / C 600.02.002 100.00 / C 391.01.020 20.00 with reference + source keys', async () => {
    const postingId = `MB-W19-${suf}-A`;
    const r = await postJson(staffUrl, '/api/staff/minibar-post', {
      postingId,
      roomNumber: '305',
      itemCode: 'MB-W19-ALC',
      quantity: 1,
      amountTry: '0.01',
    });
    expect(r.status).toBe(200);
    const rows = await ledgerByRef(postingId);
    expect(rows).toHaveLength(3);
    const byGl = (gl: string) => rows.find((x) => x.logo_gl_account_code === gl)!;
    expect(byGl('120.01.001')).toMatchObject({ entry_direction: 'D', gross_amount_try: '120.00', source_app: 'PWA_MINIBAR', source_ref: postingId });
    expect(byGl('600.02.002')).toMatchObject({ entry_direction: 'C', gross_amount_try: '100.00' });
    expect(byGl('391.01.020')).toMatchObject({ entry_direction: 'C', gross_amount_try: '20.00' });
    expect(rows.every((x) => x.reference_no === postingId)).toBe(true);

    // Replay of the same postingId: idempotent, still exactly 3 legs.
    const replay = await postJson(staffUrl, '/api/staff/minibar-post', {
      postingId,
      roomNumber: '305',
      itemCode: 'MB-W19-ALC',
      quantity: 1,
    });
    expect(replay.status).toBe(200);
    expect(replay.json['deduplicated']).toBe(true);
    expect(await ledgerByRef(postingId)).toHaveLength(3);
  });

  it('2b. P1-1: 10% minibar sale of 33.33 splits to the kurus (net + KDV = gross)', async () => {
    const postingId = `MB-W19-${suf}-B`;
    const r = await postJson(staffUrl, '/api/staff/minibar-post', {
      postingId,
      roomNumber: '412',
      itemCode: 'MB-W19-SNACK',
      quantity: 1,
    });
    expect(r.status).toBe(200);
    const rows = await ledgerByRef(postingId);
    expect(rows).toHaveLength(3);
    const d = rows.find((x) => x.entry_direction === 'D')!;
    const creditSum = rows.filter((x) => x.entry_direction === 'C').reduce((a, x) => a + Math.round(Number(x.gross_amount_try) * 100), 0);
    expect(d.gross_amount_try).toBe('33.33');
    expect(creditSum).toBe(3333);
    expect(rows.find((x) => x.logo_gl_account_code === '391.01.010')!.gross_amount_try).toBe('3.03');
  });

  it('2c. P1-1/P2-1: missing PLU -> 422 MINIBAR_PRICE_NOT_CONFIGURED; unscheduled tax class -> 422 STATUTORY_TAX_RATE_NOT_CONFIGURED; no ledger rows', async () => {
    const missingId = `MB-W19-${suf}-C`;
    const missing = await postJson(staffUrl, '/api/staff/minibar-post', {
      postingId: missingId,
      roomNumber: '305',
      itemCode: 'SKU-THAT-HAS-NO-PLU',
      quantity: 1,
    });
    expect(missing.status).toBe(422);
    expect(missing.json['error']).toBe('MINIBAR_PRICE_NOT_CONFIGURED');
    expect(await ledgerByRef(missingId)).toHaveLength(0);

    const schedId = `MB-W19-${suf}-D`;
    const unsched = await postJson(staffUrl, '/api/staff/minibar-post', {
      postingId: schedId,
      roomNumber: '305',
      itemCode: 'MB-W19-NOSCHED',
      quantity: 1,
    });
    expect(unsched.status).toBe(422);
    expect(unsched.json['error']).toBe('STATUTORY_TAX_RATE_NOT_CONFIGURED');
    expect(await ledgerByRef(schedId)).toHaveLength(0);
  });

  it('2d. P0-1: PWA without PostgreSQL outside explicit test mode -> 503 PERSISTENCE_REQUIRED, no RAM-only success', async () => {
    const ramServer = createStaffMobilePwaServer({
      tenantId: tenantKey,
      sessionHmacSecret: sessionSecret,
      enablePostgresWriteThrough: false,
    });
    const ramUrl = await listen(ramServer);
    const savedVitest = process.env['VITEST'];
    delete process.env['VITEST'];
    try {
      const r = await postJson(ramUrl, '/api/staff/minibar-post', {
        postingId: `MB-W19-${suf}-RAM`,
        roomNumber: '305',
        itemCode: 'MB-W19-ALC',
        quantity: 1,
      });
      expect(r.status).toBe(503);
      expect(r.json['error']).toBe('PERSISTENCE_REQUIRED');
    } finally {
      if (savedVitest !== undefined) process.env['VITEST'] = savedVitest;
      await new Promise<void>((res) => ramServer.close(() => res()));
    }
  });

  it('3a. P1-2: apply failure leaves no dedup row; retry applies cleanly; second success is deduplicated', async () => {
    const eventId = `pos-kds-terminal:POS_CHECK_OPENED:CHK-W19-BR-${suf}`;
    const body = JSON.stringify({
      eventId,
      sourceApp: 'pos-kds-terminal',
      eventType: 'POS_CHECK_OPENED',
      tenantId: tenantKey,
      occurredAtIso: new Date().toISOString(),
      payload: { checkId: `CHK-W19-BR-${suf}`, tableCode: 'T-W19-BR' },
    });
    const send = () =>
      fetch(`${portalUrl}/api/bridge/cross-app-event`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...signBridgeEventWithHeaders(body, BRIDGE_SECRET) },
        body,
      });
    const dedupCount = async (): Promise<number> =>
      driver.withTenantTransaction(tenantUuid, async (client) => {
        const r = await client.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n FROM public.bridge_event_dedup WHERE tenant_id = $1::uuid AND event_id = $2`,
          [tenantUuid, eventId],
        );
        return Number(r.rows[0]!.n);
      });

    const spy = vi
      .spyOn(portalServer.gateway.stateSync, 'getResortDb')
      .mockImplementationOnce(() => {
        throw new Error('INJECTED_PROJECTION_FAILURE');
      });
    const failed = await send();
    spy.mockRestore();
    expect(failed.status).toBeGreaterThanOrEqual(400);
    expect(await dedupCount()).toBe(0);

    const retried = await send();
    expect(retried.status).toBe(200);
    const retriedJson = (await retried.json()) as Record<string, unknown>;
    expect(retriedJson['accepted']).toBe(true);
    expect(retriedJson['deduplicated']).toBeUndefined();
    expect(await dedupCount()).toBe(1);

    const second = await send();
    expect(second.status).toBe(200);
    expect(((await second.json()) as Record<string, unknown>)['deduplicated']).toBe(true);
  });

  it('3b. P1-2: emitter retries 503,503,200 (3 attempts, retry=2); 401 -> no retry + auth_rejected; 4xx not retried', async () => {
    resetBridgeDeliveryCountersForTests();
    const event = {
      eventId: buildCrossAppEventId('staff-mobile-pwa', 'STAFF_MINIBAR_POSTED', { postingId: 'MB-X' }),
      sourceApp: 'staff-mobile-pwa',
      eventType: 'STAFF_MINIBAR_POSTED',
      tenantId: tenantKey,
      occurredAtIso: new Date().toISOString(),
      payload: { postingId: 'MB-X' },
    };
    expect(event.eventId).toBe('staff-mobile-pwa:STAFF_MINIBAR_POSTED:MB-X');
    const noSleep = async () => {};
    const log = vi.fn();

    const seq = [503, 503, 200];
    const f1 = vi.fn(async () => new Response('{}', { status: seq.shift()! }));
    const r1 = await startCrossAppEventDelivery(event, {
      bridgeUrl: 'http://127.0.0.1:9',
      secret: BRIDGE_SECRET,
      fetchImpl: f1 as unknown as typeof fetch,
      sleepMs: noSleep,
      log,
    }).done;
    expect(r1).toMatchObject({ ok: true, attempts: 3 });
    expect(bridgeDeliveryCounters.retry).toBe(2);
    expect(bridgeDeliveryCounters.ok).toBe(1);

    const f2 = vi.fn(async () => new Response('{}', { status: 401 }));
    const r2 = await startCrossAppEventDelivery(event, {
      bridgeUrl: 'http://127.0.0.1:9',
      secret: BRIDGE_SECRET,
      fetchImpl: f2 as unknown as typeof fetch,
      sleepMs: noSleep,
      log,
    }).done;
    expect(r2).toMatchObject({ ok: false, attempts: 1, lastStatus: 401 });
    expect(f2).toHaveBeenCalledTimes(1);
    expect(bridgeDeliveryCounters.auth_rejected).toBe(1);
    expect(log).toHaveBeenCalledWith('error', expect.objectContaining({ event: 'BRIDGE_AUTH_REJECTED' }));

    const f3 = vi.fn(async () => new Response('{}', { status: 400 }));
    const r3 = await startCrossAppEventDelivery(event, {
      bridgeUrl: 'http://127.0.0.1:9',
      secret: BRIDGE_SECRET,
      fetchImpl: f3 as unknown as typeof fetch,
      sleepMs: noSleep,
      log,
    }).done;
    expect(r3.attempts).toBe(1);
    expect(f3).toHaveBeenCalledTimes(1);
  });

  it('3c. P1-2: bridge URL without HMAC secret fails closed (startup, configure route and emitter)', async () => {
    const savedSecret = process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
    delete process.env['PANOPTESH_BRIDGE_HMAC_SECRET'];
    try {
      expect(() => assertBridgeSecretConfigured('http://127.0.0.1:1', undefined)).toThrow(/BRIDGE_SECRET_REQUIRED/);
      expect(() =>
        startCrossAppEventDelivery(
          {
            eventId: 'x',
            sourceApp: 'staff-mobile-pwa',
            eventType: 'T',
            tenantId: tenantKey,
            occurredAtIso: new Date().toISOString(),
            payload: {},
          },
          { bridgeUrl: 'http://127.0.0.1:1', secret: undefined },
        ),
      ).toThrow(/BRIDGE_SECRET_REQUIRED/);
      expect(() =>
        createStaffMobilePwaServer({ tenantId: tenantKey, portalBridgeUrl: 'http://127.0.0.1:1', enablePostgresWriteThrough: false }),
      ).toThrow(/BRIDGE_SECRET_REQUIRED/);
      expect(() =>
        createPosKdsTerminalServer({ tenantId: tenantKey, portalBridgeUrl: 'http://127.0.0.1:1', enablePostgresWriteThrough: false }),
      ).toThrow(/BRIDGE_SECRET_REQUIRED/);
    } finally {
      if (savedSecret !== undefined) process.env['PANOPTESH_BRIDGE_HMAC_SECRET'] = savedSecret;
    }
  });

  it('4. P1-1: insertBalancedFolioDoubleEntryTx throws REVENUE_LEG_REQUIRES_TAX_SPLIT on revenue + KDV > 0; taxed writer rejects unbalanced splits', async () => {
    const baseline = { tenantUuid, operatorVknUuid: vknId, vknUuid: vknId };
    const revenueLeg = {
      trxCode: 'MINIBAR',
      usaliScheduleCode: 'SCH-02-MINIBAR',
      logoGlAccountCode: '600.02.002',
      transactionGroup: 'FNB_REVENUE',
      isRevenue: true,
    };
    const debitLeg = {
      trxCode: 'MINIBAR_AR',
      usaliScheduleCode: 'SCH-AR-GUEST',
      logoGlAccountCode: '120.01.001',
      transactionGroup: 'RECEIVABLE',
      isRevenue: false,
    };
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await expect(
        insertBalancedFolioDoubleEntryTx(client, baseline, {
          businessDate,
          netAmountTry: '100.00',
          kdvRatePct: 20,
          kdvAmountTry: '20.00',
          grossAmountTry: '120.00',
          folioWindowId: crypto.randomUUID(),
          debitLeg,
          creditLeg: revenueLeg,
        }),
      ).rejects.toThrow(/REVENUE_LEG_REQUIRES_TAX_SPLIT/);
      await expect(
        insertTaxedRevenuePostingTx(client, baseline, {
          businessDate,
          netAmountTry: '100.00',
          kdvRatePct: 20,
          kdvAmountTry: '19.99',
          grossAmountTry: '120.00',
          folioWindowId: crypto.randomUUID(),
          referenceNo: 'R',
          sourceApp: 'T',
          sourceRef: 'R',
          debitLeg,
          revenueLeg,
        }),
      ).rejects.toThrow(/TAXED_POSTING_UNBALANCED/);
    });
  });
});
