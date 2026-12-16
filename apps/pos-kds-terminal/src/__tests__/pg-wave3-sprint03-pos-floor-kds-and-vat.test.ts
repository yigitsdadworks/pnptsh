/**
 * Wave-3 Sprint 03 — Zero-Mock Live PostgreSQL 17.11 + HTTP Verification Suite
 *
 * Proves every Wave-3 Sprint 03 acceptance criterion against live PostgreSQL (`panoptesh_test`):
 * 1. W3-3.1: With 0 active checks, `GET /pos` renders all `public.pos_dining_table` rows from PG
 *    as clickable VACANT tables so waiters can immediately select a table and open a check.
 * 2. W3-3.2a: `GET /pos` renders `#pos-nfc-room-input` populated with real `CHECKED_IN` rooms from PG,
 *    and `nfc-charge-folio-btn` NEVER binds a dining table code as `data-room`.
 * 3. W3-3.2b: `GET /pos` renders per-sub-check tender `<select>` (`CASH`, `CARD`, `ROOM_CHARGE`)
 *    next to `pos-pay-subcheck-btn-*`, and `POST /api/pos/settle-check` accepts `paymentMethod`
 *    (+ `roomNumber` for `ROOM_CHARGE`).
 * 4. W3-3.3a: `GET /pos` maps `KDV_ALCOHOL_GENERAL` / `is_alcoholic_beverage = true` menu items
 *    to `data-kdv-percent="20"` (not 10%), `KDV_STAPLE_1` to `1`, and food to `10`.
 * 5. W3-3.3b: Opening a check with a `BAR` PLU + `HOT_LINE` PLU inserts `public.pos_kds_ticket_state`
 *    rows with exact `'BAR'` and `'HOT_LINE'` `kds_station_code` values read from `pos_menu_plu_item`.
 * 6. W3-3.3c: All POS & KDS fallback `<form data-rpc-form="true">` elements include `data-screen-code="FNB-01"`.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { cardAuthEvidence, startOkcDaemonDouble, type OkcDaemonDouble } from './helpers/okc-daemon-double.js';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const SESSION_HMAC_SECRET = 'wave3-sprint03-session-hmac-secret-32bytes';

let fixtureProfitCenterUuid = '';

async function postJson(
  baseUrl: string,
  path: string,
  body: Record<string, unknown>,
  token: string,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const payload =
    fixtureProfitCenterUuid && !('profitCenterId' in body) && !('outletCode' in body)
      ? { profitCenterId: fixtureProfitCenterUuid, ...body }
      : body;
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('Wave-3 Sprint 03 — :4101 POS Floor Plan, NFC Room Charge, Sub-Check Tender, KDS Routing & 20% Alcohol VAT', () => {
  const tenantId = `w3s03-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const actorId = `sup-w3s03-${randomUUID().slice(0, 6)}`;
  const checkedInRoomNumber = '305';
  const checkedInPnr = `PNR-W3S03-${randomUUID().slice(0, 4).toUpperCase()}`;

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl: string;
  let authToken = '';

  let okcDouble: OkcDaemonDouble;

  beforeAll(async () => {
    okcDouble = await startOkcDaemonDouble();
    process.env['PANOPTESH_EDGE_LAN_URL'] = okcDouble.url;
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });

    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10);

    let fixtureStaffUserUuid = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, today);
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;

      // 1. Seed 3 vacant dining tables in public.pos_dining_table
      for (const [tableNo, seats] of [
        ['T-01', 4],
        ['T-02', 2],
        ['T-03', 6],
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

      // 2. Seed PLU items with distinct KDS stations & tax_type_codes (BAR + 20% alcohol, BAR + 1% staple, HOT_LINE + 10% food)
      const pluSeeds = [
        {
          code: 'PLU-ALC-RAKI',
          name: 'Tekirdağ Gold Rakı Double',
          station: 'BAR',
          price: '600.00',
          taxType: 'KDV_ALCOHOL_GENERAL',
          isAlcohol: true,
        },
        {
          code: 'PLU-STAPLE-WTR',
          name: 'Thermal Mineral Water 1L',
          station: 'BAR',
          price: '101.00',
          taxType: 'KDV_STAPLE_1',
          isAlcohol: false,
        },
        {
          code: 'PLU-GRILL-LAMB',
          name: 'Anatolian Lamb Rack',
          station: 'HOT_LINE',
          price: '440.00',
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

      // 3. Seed a real CHECKED_IN guest room (Room 305) with an open folio window
      const unitUuid = toDeterministicUuid(`unit:${baseline.tenantUuid}`, checkedInRoomNumber);
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, category_id, block_id, floor_number, hk_section_code, unit_number,
           fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 3, 'SEC-A', $5, 'OCCUPIED', 'INSPECTED')
         ON CONFLICT (unit_id) DO UPDATE SET fo_occupancy_status = 'OCCUPIED'`,
        [unitUuid, baseline.tenantUuid, baseline.categoryUuid, baseline.blockUuid, checkedInRoomNumber],
      );

      const profileUuid = toDeterministicUuid(`guest:${baseline.tenantUuid}`, checkedInPnr);
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           first_name, last_name, birth_date, gender
         ) VALUES ($1::uuid, $2::uuid, 'TCKN', '12345678901', 'TR', 'Defne', 'Yılmaz', '1988-05-12', 'F')
         ON CONFLICT (profile_id) DO NOTHING`,
        [profileUuid, baseline.tenantUuid],
      );

      const resUuid = toDeterministicUuid(`res:${baseline.tenantUuid}`, checkedInPnr);
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date,
           reservation_status, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, $8::date, 'CHECKED_IN', 2, 0)
         ON CONFLICT (reservation_id) DO UPDATE SET reservation_status = 'CHECKED_IN', assigned_unit_id = EXCLUDED.assigned_unit_id`,
        [resUuid, baseline.tenantUuid, checkedInPnr, profileUuid, baseline.categoryUuid, unitUuid, today, tomorrow],
      );

      const fwUuid = toDeterministicUuid(`fw:${baseline.tenantUuid}`, `${checkedInPnr}:W1`);
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'INCIDENTALS', $4::uuid, $5::uuid, 'OPEN')
         ON CONFLICT (folio_window_id) DO NOTHING`,
        [fwUuid, baseline.tenantUuid, resUuid, baseline.vknUuid, profileUuid],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId,
      displayName: 'Wave3 Sprint 03 Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${actorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${actorId}`,
      plainPinCode: '7391',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    authToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave3 Sprint 03 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: toDeterministicUuid('tenant', tenantId),
        tenantId,
        stationId: 'POS-W3S03',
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
      terminalId: 'POS-W3S03',
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      gmp3Transport: {
        sendTlvFrameAndAwaitAck: async () => ({ acked: true, rawResponseHex: '06' }),
      },
    });
    await new Promise<void>((resolve) => posServer.listen(0, '127.0.0.1', () => resolve()));
    posBaseUrl = `http://127.0.0.1:${(posServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await okcDouble?.close();
    delete process.env['PANOPTESH_EDGE_LAN_URL'];
    if (posServer) {
      await new Promise<void>((resolve) => posServer.close(() => resolve()));
    }
    if (driver) {
      await driver.close();
    }
  });

  it('W3-3.1 + W3-3.2a + W3-3.3a + W3-3.3c: With 0 active checks, GET /pos renders all PG dining tables as clickable VACANT tiles, #pos-nfc-room-input with checked-in room (never dining table as data-room), 20% alcohol tile VAT, and data-screen-code="FNB-01" on all fallback forms', async () => {
    const posRes = await fetch(`${posBaseUrl}/pos`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(posRes.status).toBe(200);
    const posHtml = await posRes.text();

    // W3-3.1: All 3 vacant dining tables rendered even with 0 active checks
    expect(posHtml).toContain('data-testid="pos-floor-vacant-table-T-01"');
    expect(posHtml).toContain('data-testid="pos-floor-vacant-table-T-02"');
    expect(posHtml).toContain('data-testid="pos-floor-vacant-table-T-03"');
    expect(posHtml).toContain('data-table-select="T-01"');
    expect(posHtml).toContain('data-table-status="VACANT"');
    expect(posHtml).not.toContain('No active floor tables.');

    // W3-3.2a: #pos-nfc-room-input populated with checked-in Room 305, and nfc-charge-folio-btn NEVER has data-room="T-01"
    expect(posHtml).toContain('id="pos-nfc-room-input"');
    expect(posHtml).toContain('list="pos-checked-in-rooms-datalist"');
    expect(posHtml).toContain(`value="${checkedInRoomNumber}"`);
    expect(posHtml).toContain(checkedInPnr);
    const nfcBtnMatch = posHtml.match(/<button[^>]*data-testid="nfc-charge-folio-btn"[^>]*>/);
    expect(nfcBtnMatch).toBeTruthy();
    expect(nfcBtnMatch![0]).not.toContain('data-room="T-01"');
    expect(nfcBtnMatch![0]).not.toContain('data-room=');
    expect(nfcBtnMatch![0]).toContain('data-room-source="pos-nfc-room-input"');

    // W3-3.3a: Menu tile VAT tags: KDV_ALCOHOL_GENERAL -> 20%, KDV_STAPLE_1 -> 1%, KDV_ROOM_FNB -> 10%
    const rakiTileMatch = posHtml.match(/<button[^>]*data-testid="pos-menu-item-PLU-ALC-RAKI"[^>]*>/);
    expect(rakiTileMatch).toBeTruthy();
    expect(rakiTileMatch![0]).toContain('data-kdv-percent="20"');
    expect(rakiTileMatch![0]).toContain('data-is-alcoholic="true"');
    expect(rakiTileMatch![0]).toContain('data-station="BAR"');

    const waterTileMatch = posHtml.match(/<button[^>]*data-testid="pos-menu-item-PLU-STAPLE-WTR"[^>]*>/);
    expect(waterTileMatch).toBeTruthy();
    expect(waterTileMatch![0]).toContain('data-kdv-percent="1"');

    const lambTileMatch = posHtml.match(/<button[^>]*data-testid="pos-menu-item-PLU-GRILL-LAMB"[^>]*>/);
    expect(lambTileMatch).toBeTruthy();
    expect(lambTileMatch![0]).toContain('data-kdv-percent="10"');
    expect(lambTileMatch![0]).toContain('data-station="HOT_LINE"');

    // W3-3.3c: Every <form ... data-rpc-form="true"> on /pos and /kds has data-screen-code="FNB-01"
    const posRpcForms = posHtml.match(/<form[^>]*data-rpc-form="true"[^>]*>/g) ?? [];
    expect(posRpcForms.length).toBeGreaterThanOrEqual(3);
    for (const formTag of posRpcForms) {
      expect(formTag).toContain('data-screen-code="FNB-01"');
    }

    const kdsRes = await fetch(`${posBaseUrl}/kds`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(kdsRes.status).toBe(200);
    const kdsHtml = await kdsRes.text();
    const kdsRpcForms = kdsHtml.match(/<form[^>]*data-rpc-form="true"[^>]*>/g) ?? [];
    expect(kdsRpcForms.length).toBeGreaterThanOrEqual(1);
    for (const formTag of kdsRpcForms) {
      expect(formTag).toContain('data-screen-code="FNB-01"');
    }
  });

  it('W3-3.3b + W3-3.2b: Opening a check with BAR + HOT_LINE PLUs persists exact KDS station codes in PG, renders per-sub-check tender selector, and settles sub-checks with paymentMethod CARD and ROOM_CHARGE', async () => {
    const checkId = `CHK-W3S03-${randomUUID().slice(0, 6).toUpperCase()}`;

    // Open check on T-01 with BAR alcohol PLU (600 TRY @ 20%) + HOT_LINE food PLU (440 TRY @ 10%)
    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId,
        tableCode: 'T-01',
        covers: 2,
        fireStatus: 'FIRED',
        items: [
          {
            lineId: `${checkId}-L1`,
            code: 'PLU-ALC-RAKI',
            name: 'Tekirdağ Gold Rakı Double',
            quantity: 1,
            unitPriceTry: '600.00',
            grossTry: '600.00 TRY',
            kdvPercent: 20,
            seatNumber: 1,
            courseNumber: 1,
            fireStatus: 'FIRED',
          },
          {
            lineId: `${checkId}-L2`,
            code: 'PLU-GRILL-LAMB',
            name: 'Anatolian Lamb Rack',
            quantity: 1,
            unitPriceTry: '440.00',
            grossTry: '440.00 TRY',
            kdvPercent: 10,
            seatNumber: 2,
            courseNumber: 1,
            fireStatus: 'FIRED',
          },
        ],
      },
      authToken,
    );
    expect(openRes.status).toBe(200);
    expect(openRes.json['ok']).toBe(true);

    // Verify exact KDS station codes in PostgreSQL `pos_kds_ticket_state`
    const kdsRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
      const res = await client.query<{ plu_code: string; kds_station_code: string }>(
        `SELECT p.plu_code, k.kds_station_code
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
           JOIN public.pos_menu_plu_item p ON p.plu_id = l.plu_id AND p.tenant_id = l.tenant_id
          WHERE k.tenant_id = $1::uuid
            AND l.pos_check_id = $2::uuid
          ORDER BY p.plu_code ASC`,
        [tenantUuid, posCheckUuid],
      );
      return res.rows;
    });

    expect(kdsRows).toEqual([
      { plu_code: 'PLU-ALC-RAKI', kds_station_code: 'BAR' },
      { plu_code: 'PLU-GRILL-LAMB', kds_station_code: 'HOT_LINE' },
    ]);

    // Split check 2 ways and verify GET /pos renders per-sub-check tender <select>
    const splitRes = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      { checkId, splitMode: 'EQUAL_N_WAYS', splitCount: 2 },
      authToken,
    );
    expect(splitRes.status).toBe(200);
    const subChecks = splitRes.json['subChecks'] as Array<{ subCheckId: string; amountTry: string }>;
    expect(subChecks).toHaveLength(2);

    const posRes = await fetch(`${posBaseUrl}/pos?checkId=${encodeURIComponent(checkId)}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(posRes.status).toBe(200);
    const posHtml = await posRes.text();

    // T-01 is now OCCUPIED while T-02 and T-03 remain VACANT on the floor plan
    expect(posHtml).toContain(`data-testid="pos-floor-table-${checkId}"`);
    expect(posHtml).toContain('data-testid="pos-floor-vacant-table-T-02"');
    expect(posHtml).toContain('data-testid="pos-floor-vacant-table-T-03"');

    // Per-sub-check tender selector rendered with CASH, CARD, ROOM_CHARGE
    const sc1Id = subChecks[0]!.subCheckId;
    const sc2Id = subChecks[1]!.subCheckId;
    expect(posHtml).toContain(`data-testid="pos-subcheck-tender-${sc1Id}"`);
    expect(posHtml).toContain(`data-testid="pos-subcheck-tender-${sc2Id}"`);
    expect(posHtml).toContain('<option value="CASH">CASH</option>');
    expect(posHtml).toContain('<option value="CARD">CARD</option>');
    expect(posHtml).toContain('<option value="ROOM_CHARGE">ROOM_CHARGE</option>');

    // Settle sub-check 1 with paymentMethod: 'CARD'
    const settleCardRes = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId,
        subCheckId: sc1Id,
        paymentMethod: 'CARD',
        cardAuthorization: cardAuthEvidence('520.00'),
      },
      authToken,
    );
    expect(settleCardRes.status).toBe(200);
    expect(settleCardRes.json['ok']).toBe(true);

    // Settle sub-check 2 with paymentMethod: 'ROOM_CHARGE' + checked-in roomNumber '305'
    const settleRoomRes = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId,
        subCheckId: sc2Id,
        paymentMethod: 'ROOM_CHARGE',
        roomNumber: checkedInRoomNumber,
      },
      authToken,
    );
    expect(settleRoomRes.status).toBe(200);
    expect(settleRoomRes.json['ok']).toBe(true);
  });
});
