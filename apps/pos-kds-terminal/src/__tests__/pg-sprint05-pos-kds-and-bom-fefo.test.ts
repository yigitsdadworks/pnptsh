/**
 * Sprint 05 — Zero-Mock Live PostgreSQL 17.11 Verification Suite
 *
 * Proves every Sprint 05 acceptance criterion against live PostgreSQL (`panoptesh_test`):
 * 1. Exact per-line item void (`lineId`) with Manager PIN (403 on bad PIN, 400 on missing lineId),
 *    append-only reversal in `pos_check_line`, and `VOID_ALERT` KDS ticket persistence.
 * 2. Split check 2-way into `pos_check_subcheck`, individual `subCheckId` tendering (Cash then Room Charge),
 *    parent check staying OPEN until remaining balance === 0.
 * 3. Atomic Table Transfer (Table 14 -> Table 15) and Table Merge (Table 15 -> Table 16) in PostgreSQL.
 * 4. Real BOM recipe resolution (`culinary_recipe_bom_header`/`line`) + FEFO lot depletion filtered strictly
 *    by `WHERE tenant_id = $1 AND sku_id = $2` (so an earlier-expiring unrelated SKU is never depleted),
 *    verified in both POS settlement and Edge `wmsFefoAndButchery.depleteFefoLot`.
 * 5. Offline-resilient GMP-3 queueing (`QUEUED_OFFLINE_RETRY` -> `integration_transactional_outbox` `PENDING`)
 *    and Blind-Drop Z-Report reconciliation (`cashier_shift_session`).
 * 6. Course 1/2/3 Hold-and-Fire state machine (`HELD -> FIRED -> IN_PREP -> READY -> SERVED` + `RECALL`),
 *    forced modifier rejection (`422 REQUIRED_MODIFIER_MISSING`), allergy flags on KDS, and Tip GL (`335.02.001`).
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
import { DOMAIN_ROUTER_HANDLERS } from '@panoptesh/edge-api-server';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const SESSION_HMAC_SECRET = 'sprint05-test-session-hmac-secret-32bytes';
let authSessionToken = '';
let fixtureProfitCenterUuid = '';

async function postJson(
  baseUrl: string,
  path: string,
  body: Record<string, unknown>,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const payload =
    fixtureProfitCenterUuid && !('profitCenterId' in body) && !('outletCode' in body)
      ? { profitCenterId: fixtureProfitCenterUuid, ...body }
      : body;
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authSessionToken ? { Authorization: `Bearer ${authSessionToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('Sprint 05 — F&B Touch POS, KDS & WMS BOM/FEFO Live PostgreSQL 17.11 Verification', () => {
  const tenantId = `sprint05-pos-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const supervisorPin = '7391';
  const supervisorActorId = `sup-${randomUUID().slice(0, 8)}`;

  let driver: PostgresPoolSqlDriver;
  let server: ReturnType<typeof createPosKdsTerminalServer>;
  let baseUrl: string;
  let offlineServer: ReturnType<typeof createPosKdsTerminalServer>;
  let offlineBaseUrl: string;

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });

    // Seed baseline tenant entities in PostgreSQL
    let fixtureStaffUserUuid = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;

      // Seed PLU master items explicitly (W7-05.1: order entry never creates PLUs)
      const pluSeeds: Array<[string, string, string, string, boolean]> = [
        ['PLU-A', 'Mercimek Corbasi', 'HOT_LINE', '150.00', false],
        ['PLU-B', 'Izgara Antrikot', 'HOT_LINE', '600.00', false],
        ['PLU-C', 'Kunefe', 'HOT_LINE', '250.00', false],
        ['PLU-SP1', 'Termal Izgara', 'HOT_LINE', '500.00', false],
        ['PLU-T14', 'Kuzu Tandir', 'HOT_LINE', '450.00', false],
        ['PLU-T16', 'Somon Izgara', 'HOT_LINE', '550.00', false],
        ['PLU-OFF1', 'Turk Kahvesi', 'HOT_LINE', '125.00', false],
        ['PLU-STEAK-MOD', 'Bonfile Steak', 'KDS-GRILL', '800.00', true],
        ['PLU-SOUP', 'Corba', 'HOT_LINE', '150.00', false],
        ['PLU-DESSERT', 'Baklava', 'HOT_LINE', '200.00', false],
      ];
      for (const [code, name, station, price, reqMod] of pluSeeds) {
        await client.query(
          `INSERT INTO public.pos_menu_plu_item (
             plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
             sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::numeric(18,2), 'KDV_ROOM_FNB', false, $8)
           ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
             sale_price_try = EXCLUDED.sale_price_try,
             requires_modifier = EXCLUDED.requires_modifier`,
          [toDeterministicUuid(`plu:${tenantUuid}`, code), tenantUuid, baseline.profitCenterUuid, code, name, station, price, reqMod],
        );
      }
    });

    // Register a real F&B Captain supervisor in StaffIamAuthenticator for PIN checks
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: supervisorActorId,
      displayName: 'Sprint 05 F&B Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${supervisorActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${supervisorActorId}`,
      plainPinCode: supervisorPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    authSessionToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: supervisorActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Sprint 05 F&B Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-TERM-01',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'PBKDF2_SHA256_PIN_AND_BADGE',
      },
      SESSION_HMAC_SECRET,
    );

    // Primary POS server with healthy transport returning physical 0x06 ACK for online GMP-3 tests
    server = createPosKdsTerminalServer({
      tenantId,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      gmp3Transport: {
        sendTlvFrameAndAwaitAck: async () => ({ acked: true, rawResponseHex: '06' }),
      },
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Secondary POS server whose GMP-3 transport simulates an unreachable fiscal device (10.10.0.10:4444)
    offlineServer = createPosKdsTerminalServer({
      tenantId,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      gmp3Transport: {
        sendTlvFrameAndAwaitAck: async () => ({ acked: false, rawResponseHex: '' }),
      },
    });
    await new Promise<void>((resolve) => offlineServer.listen(0, '127.0.0.1', () => resolve()));
    const offAddr = offlineServer.address() as AddressInfo;
    offlineBaseUrl = `http://127.0.0.1:${offAddr.port}`;
  });

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (offlineServer) await new Promise<void>((resolve) => offlineServer.close(() => resolve()));
    if (driver) await driver.close();
  });

  it('Step 5.1: Voids ONLY exact item B with valid Manager PIN, rejects invalid PIN with 403, and emits VOID_ALERT KDS ticket', async () => {
    const checkId = `CHK-VOID-${randomUUID().slice(0, 6)}`;
    const openRes = await postJson(baseUrl, '/api/pos/open-check', {
      checkId,
      tableCode: 'T-11',
      covers: 3,
      items: [
        { lineId: 'LINE-A', code: 'PLU-A', name: 'Mercimek Corbasi', quantity: 1, unitPriceTry: '150.00', grossTry: '150.00 TRY', kdvPercent: 10, courseNumber: 1, fireStatus: 'FIRED' },
        { lineId: 'LINE-B', code: 'PLU-B', name: 'Izgara Antrikot', quantity: 1, unitPriceTry: '600.00', grossTry: '600.00 TRY', kdvPercent: 10, courseNumber: 1, fireStatus: 'FIRED' },
        { lineId: 'LINE-C', code: 'PLU-C', name: 'Kunefe', quantity: 1, unitPriceTry: '250.00', grossTry: '250.00 TRY', kdvPercent: 10, courseNumber: 1, fireStatus: 'FIRED' },
      ],
    });
    expect(openRes.status).toBe(200);
    expect(openRes.json['ok']).toBe(true);

    // 1. Invalid PIN -> 403
    const badPinRes = await postJson(baseUrl, '/api/pos/void-or-comp-item', {
      checkId,
      lineId: 'LINE-B',
      managerPin: '0000',
      reasonCode: 'GUEST_CHANGED_MIND',
    });
    expect(badPinRes.status).toBe(403);
    expect(badPinRes.json['error']).toBe('INVALID_MANAGER_PIN');

    // 2. Missing lineId -> 400
    const missingLineRes = await postJson(baseUrl, '/api/pos/void-or-comp-item', {
      checkId,
      managerPin: supervisorPin,
      managerActorId: supervisorActorId,
      reasonCode: 'GUEST_CHANGED_MIND',
    });
    expect(missingLineRes.status).toBe(400);
    expect(missingLineRes.json['error']).toBe('MISSING_LINE_ID');

    // 3. Valid Manager PIN on exact LINE-B -> ONLY LINE-B voided, total becomes 150 + 250 = 400.00
    const voidRes = await postJson(baseUrl, '/api/pos/void-or-comp-item', {
      checkId,
      lineId: 'LINE-B',
      managerPin: supervisorPin,
      managerActorId: supervisorActorId,
      reasonCode: 'KITCHEN_ERROR',
    });
    expect(voidRes.status).toBe(200);
    expect(voidRes.json['ok']).toBe(true);
    expect(voidRes.json['lineId']).toBe('LINE-B');
    expect(voidRes.json['newCheckTotalTry']).toBe('400.00');
    expect(voidRes.json['voidAlertTicket']).toBeDefined();

    // Verify in live PostgreSQL: ONLY LINE-B has a reversal row, SUM(net_payable_try) = 400.00, and VOID_ALERT exists in pos_kds_ticket_state
    const pgCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
      const lineUuidB = toDeterministicUuid(`pos_line:${tenantUuid}`, `${checkId}:LINE-B`);
      const sumRes = await client.query<{ net_total: string }>(
        `SELECT SUM(net_payable_try)::numeric(18,2)::text AS net_total
           FROM public.pos_check_line
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      const revRes = await client.query<{ reverses_check_line_id: string; void_reason_code: string }>(
        `SELECT reverses_check_line_id::text, void_reason_code
           FROM public.pos_check_line
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid AND reverses_check_line_id IS NOT NULL`,
        [tenantUuid, posCheckUuid],
      );
      const voidKdsRes = await client.query<{ kds_status: string; ticket_type: string }>(
        `SELECT kds_status, ticket_type
           FROM public.pos_kds_ticket_state
          WHERE tenant_id = $1::uuid AND ticket_type = 'VOID_ALERT'`,
        [tenantUuid],
      );
      return {
        netTotal: sumRes.rows[0]?.net_total,
        reversals: revRes.rows,
        expectedReversedUuid: lineUuidB,
        voidKdsCount: voidKdsRes.rowCount,
      };
    });

    expect(pgCheck.netTotal).toBe('400.00');
    expect(pgCheck.reversals).toHaveLength(1);
    expect(pgCheck.reversals[0]?.reverses_check_line_id).toBe(pgCheck.expectedReversedUuid);
    expect(pgCheck.reversals[0]?.void_reason_code).toBe('KITCHEN_ERROR');
    expect(pgCheck.voidKdsCount).toBeGreaterThanOrEqual(1);
  });

  it('Step 5.2a: Splits check 2-way, settles subCheckId #1 (Cash) leaving parent OPEN, then settles subCheckId #2 (Room Charge) closing parent cleanly', async () => {
    // Seed a real CHECKED_IN reservation + physical unit + open folio window for Room Charge
    const roomNo = `5${Math.floor(10 + Math.random() * 89)}`;
    const reservationId = randomUUID();
    const stayId = randomUUID();
    const folioWindowId = randomUUID();
    const unitId = randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      const unitInfo = await client.query<{ block_id: string; category_id: string }>(
        `SELECT block_id::text, category_id::text FROM public.physical_unit WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantUuid],
      );
      const blockId = unitInfo.rows[0]!.block_id;
      const categoryId = unitInfo.rows[0]!.category_id;
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 5, 'SEC-5', $6::uuid, 'OCCUPIED', 'INSPECTED')`,
        [unitId, tenantUuid, baseline.vknUuid, roomNo, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id, booked_category_id,
           channel_source_code, reservation_status, arrival_date, departure_date, adult_count, child_count
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT_WEB', 'CHECKED_IN', CURRENT_DATE, CURRENT_DATE + 3, 2, 0)`,
        [reservationId, tenantUuid, `PNR-${roomNo}`, baseline.profileUuid, unitId, categoryId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_INCIDENTALS', $4::uuid, 'OPEN')`,
        [folioWindowId, tenantUuid, reservationId, baseline.vknUuid],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, reservation_id, profile_id, unit_id,
           arrival_date, departure_date, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, occupant_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, CURRENT_DATE, CURRENT_DATE + 3, CURRENT_DATE, CURRENT_DATE + 3, 360, $7::uuid, 'IN_HOUSE')`,
        [stayId, tenantUuid, baseline.vknUuid, reservationId, baseline.profileUuid, unitId, folioWindowId],
      );
    });

    const checkId = `CHK-SPLIT-${randomUUID().slice(0, 6)}`;
    await postJson(baseUrl, '/api/pos/open-check', {
      checkId,
      tableCode: 'T-12',
      covers: 2,
      items: [
        { lineId: 'SP-1', code: 'PLU-SP1', name: 'Termal Izgara', quantity: 2, unitPriceTry: '500.00', grossTry: '1000.00 TRY', kdvPercent: 10 },
      ],
    });

    // Split 2-way (500.00 + 500.00)
    const splitRes = await postJson(baseUrl, '/api/pos/split-check', {
      checkId,
      splitMode: 'EQUAL_N_WAYS',
      splitCount: 2,
      totalTry: '1000.00',
    });
    expect(splitRes.status).toBe(200);
    const subChecks = splitRes.json['subChecks'] as Array<{ subCheckId: string; amountTry: string }>;
    expect(subChecks).toHaveLength(2);
    expect(subChecks[0]!.amountTry).toBe('500.00');
    expect(subChecks[1]!.amountTry).toBe('500.00');

    // Settle Sub-Check #1 via Cash -> parent check MUST remain OPEN with 500.00 remaining
    const settle1 = await postJson(baseUrl, '/api/pos/settle-check', {
      checkId,
      subCheckId: subChecks[0]!.subCheckId,
      tenderType: 'CASH',
    });
    expect(settle1.status).toBe(200);
    expect(settle1.json['parentCheckClosed']).toBe(false);
    expect(settle1.json['remainingBalanceTry']).toBe('500.00');

    const midPg = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
      const r = await client.query<{ closed_at: string | null; check_status: string }>(
        `SELECT closed_at::text, check_status FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      return r.rows[0];
    });
    expect(midPg?.closed_at).toBeNull();
    expect(midPg?.check_status).toBe('PARTIALLY_SETTLED');

    // Settle Sub-Check #2 via Room Charge -> parent check closes cleanly & folio receives 500.00
    const settle2 = await postJson(baseUrl, '/api/pos/settle-check', {
      checkId,
      subCheckId: subChecks[1]!.subCheckId,
      tenderType: 'ROOM_CHARGE',
      roomNumber: roomNo,
    });
    expect(settle2.status).toBe(200);
    expect(settle2.json['parentCheckClosed']).toBe(true);
    expect(settle2.json['remainingBalanceTry']).toBe('0.00');
    expect(settle2.json['folioWindowId']).toBe(folioWindowId);

    const endPg = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
      const h = await client.query<{ closed_at: string | null; check_status: string }>(
        `SELECT closed_at::text, check_status FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      const f = await client.query<{ ar_total: string }>(
        `SELECT COALESCE(SUM(debit_amount_try - credit_amount_try), 0)::numeric(18,2)::text AS ar_total
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid AND logo_gl_account_code = '120.01.001'`,
        [tenantUuid, folioWindowId],
      );
      return { header: h.rows[0], arTotal: f.rows[0]?.ar_total };
    });
    expect(endPg.header?.closed_at).not.toBeNull();
    expect(endPg.arTotal).toBe('500.00');
  });

  it('Step 5.2b: Transfers check from Table 14 to Table 15, then merges Table 15 into Table 16 with exact PG line & total parity', async () => {
    const chk14 = `CHK-T14-${randomUUID().slice(0, 6)}`;
    const chk16 = `CHK-T16-${randomUUID().slice(0, 6)}`;

    await postJson(baseUrl, '/api/pos/open-check', {
      checkId: chk14,
      tableCode: 'T-14',
      covers: 2,
      items: [
        { lineId: 'T14-L1', code: 'PLU-T14', name: 'Kuzu Tandir', quantity: 1, unitPriceTry: '450.00', grossTry: '450.00 TRY', kdvPercent: 10 },
      ],
    });

    // Transfer Table 14 -> Table 15
    const trRes = await postJson(baseUrl, '/api/pos/transfer-table', {
      checkId: chk14,
      targetTableId: 'T-15',
    });
    expect(trRes.status).toBe(200);
    expect(trRes.json['targetTableCode']).toBe('T-15');

    // Open check on Table 16
    await postJson(baseUrl, '/api/pos/open-check', {
      checkId: chk16,
      tableCode: 'T-16',
      covers: 2,
      items: [
        { lineId: 'T16-L1', code: 'PLU-T16', name: 'Somon Izgara', quantity: 1, unitPriceTry: '550.00', grossTry: '550.00 TRY', kdvPercent: 10 },
      ],
    });

    // Merge Table 15 (chk14) into Table 16 (chk16)
    const mergeRes = await postJson(baseUrl, '/api/pos/merge-tables', {
      sourceCheckId: chk14,
      targetCheckId: chk16,
    });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.json['sourceStatus']).toBe('MERGED_CLOSED');
    expect(mergeRes.json['targetTotalTry']).toBe('1000.00');

    const pgMerge = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const srcUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, chk14);
      const tgtUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, chk16);
      const srcHdr = await client.query<{ check_status: string; merged_into_check_id: string | null }>(
        `SELECT check_status, merged_into_check_id::text FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, srcUuid],
      );
      const tgtSum = await client.query<{ total_try: string }>(
        `SELECT SUM(net_payable_try)::numeric(18,2)::text AS total_try FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, tgtUuid],
      );
      const t14State = await client.query<{ table_state: string }>(
        `SELECT table_state FROM public.pos_dining_table WHERE tenant_id = $1::uuid AND table_id = $2::uuid`,
        [tenantUuid, toDeterministicUuid(`pos_table:${tenantUuid}`, 'T-14')],
      );
      const t15State = await client.query<{ table_state: string }>(
        `SELECT table_state FROM public.pos_dining_table WHERE tenant_id = $1::uuid AND table_id = $2::uuid`,
        [tenantUuid, toDeterministicUuid(`pos_table:${tenantUuid}`, 'T-15')],
      );
      return {
        srcStatus: srcHdr.rows[0]?.check_status,
        mergedInto: srcHdr.rows[0]?.merged_into_check_id,
        tgtUuid,
        tgtTotal: tgtSum.rows[0]?.total_try,
        t14State: t14State.rows[0]?.table_state,
        t15State: t15State.rows[0]?.table_state,
      };
    });

    expect(pgMerge.srcStatus).toBe('MERGED_CLOSED');
    expect(pgMerge.mergedInto).toBe(pgMerge.tgtUuid);
    expect(pgMerge.tgtTotal).toBe('1000.00');
    expect(pgMerge.t14State).toBe('VACANT');
    expect(pgMerge.t15State).toBe('VACANT');
  });

  it('Step 5.3: Resolves real PG BOM recipe (200g SKU-BEEF) and depletes ONLY SKU-BEEF via FEFO while earlier-expiring SKU-SOAP stays untouched', async () => {
    const skuBeefId = randomUUID();
    const skuSoapId = randomUUID();
    const lotBeefId = randomUUID();
    const lotSoapId = randomUUID();
    const recipeId = randomUUID();
    const beefPluCode = `PLU-BEEF-${randomUUID().slice(0, 5).toUpperCase()}`;
    const beefPluUuid = toDeterministicUuid(`plu:${tenantUuid}`, beefPluCode);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      // Insert SKU-BEEF and SKU-SOAP
      await client.query(
        `INSERT INTO public.wms_sku_master (
           sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
           moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code
         ) VALUES
           ($1::uuid, $3::uuid, 'SKU-BEEF', 'Dana Bonfile', 'KG', 'KG', 'KG', 650.0000, '150.01.001', '740.01.001'),
           ($2::uuid, $3::uuid, 'SKU-SOAP', 'Bulasik Deterjani', 'LT', 'LT', 'LT', 85.0000, '150.02.001', '740.02.001')`,
        [skuBeefId, skuSoapId, tenantUuid],
      );

      // SKU-SOAP expires TOMORROW (+1 day), SKU-BEEF expires in +15 days!
      await client.query(
        `INSERT INTO public.wms_depot_physical_lot (
           lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask,
           received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '00000000000000', CURRENT_DATE, CURRENT_DATE + 1, 5.0000, 85.0000),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $7::uuid, '00000000000000', CURRENT_DATE, CURRENT_DATE + 15, 1.0000, 650.0000)`,
        [lotSoapId, lotBeefId, tenantUuid, baseline.vknUuid, baseline.depotUuid, skuSoapId, skuBeefId],
      );

      // BOM Recipe: 1 portion of Beef Steak uses 0.2000 KG (200g) of SKU-BEEF
      await client.query(
        `INSERT INTO public.culinary_recipe_bom_header (
           recipe_id, tenant_id, recipe_code, recipe_name_tr, portion_yield_count
         ) VALUES ($1::uuid, $2::uuid, $3, 'Dana Bonfile Recete', 1.00)`,
        [recipeId, tenantUuid, `REC-${beefPluCode}`],
      );
      await client.query(
        `INSERT INTO public.culinary_recipe_bom_line (
           tenant_id, parent_recipe_id, component_sku_id, gross_qty_recipe_uom, trim_yield_pct
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 0.2000, 100.00)`,
        [tenantUuid, recipeId, skuBeefId],
      );
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, recipe_id, kds_station_code, sale_price_try
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Dana Bonfile Steak', $5::uuid, 'HOT_LINE', 950.00)`,
        [beefPluUuid, tenantUuid, baseline.profitCenterUuid, beefPluCode, recipeId],
      );
    });

    const checkId = `CHK-BOM-${randomUUID().slice(0, 6)}`;
    await postJson(baseUrl, '/api/pos/open-check', {
      checkId,
      tableCode: 'T-20',
      covers: 1,
      items: [
        { lineId: 'BOM-L1', code: beefPluCode, name: 'Dana Bonfile Steak', quantity: 1, unitPriceTry: '950.00', grossTry: '950.00 TRY', kdvPercent: 10 },
      ],
    });

    const settleRes = await postJson(baseUrl, '/api/pos/settle-check', {
      checkId,
      tenderType: 'CASH',
    });
    expect(settleRes.status).toBe(200);
    const bomDepleted = settleRes.json['bomDepleted'] as Array<{ skuCode: string; depletedQty: string }>;
    expect(bomDepleted).toHaveLength(1);
    expect(bomDepleted[0]?.skuCode).toBe('SKU-BEEF');
    expect(bomDepleted[0]?.depletedQty).toBe('0.200');

    // Verify in PostgreSQL: SKU-BEEF dropped 1.0000 -> 0.8000, SKU-SOAP untouched at 5.0000!
    const afterPosLots = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ lot_id: string; qty_on_hand_stock_uom: string }>(
        `SELECT lot_id::text, qty_on_hand_stock_uom::numeric(18,4)::text
           FROM public.wms_depot_physical_lot
          WHERE tenant_id = $1::uuid AND lot_id IN ($2::uuid, $3::uuid)`,
        [tenantUuid, lotBeefId, lotSoapId],
      );
      return new Map(r.rows.map((x) => [x.lot_id, x.qty_on_hand_stock_uom]));
    });
    expect(afterPosLots.get(lotBeefId)).toBe('0.8000');
    expect(afterPosLots.get(lotSoapId)).toBe('5.0000');

    // Also verify Edge router `wmsFefoAndButchery.depleteFefoLot` enforces WHERE sku_id = $2
    const depleteHandler = DOMAIN_ROUTER_HANDLERS.wmsFefoAndButchery.depleteFefoLot!;
    const edgeRes = await depleteHandler(
      { tenantId, skuId: skuBeefId, quantityToDeplete: 0.3 },
      {
        tenantId,
        requestId: randomUUID(),
        idempotencyKey: randomUUID(),
      } as unknown as Parameters<typeof depleteHandler>[1],
    );
    expect(edgeRes).toBeDefined();
    expect((edgeRes as Record<string, unknown>)['skuId'] ?? (edgeRes as Record<string, unknown>)['lotId']).toBeDefined();

    const afterEdgeLots = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ lot_id: string; qty_on_hand_stock_uom: string }>(
        `SELECT lot_id::text, qty_on_hand_stock_uom::numeric(18,4)::text
           FROM public.wms_depot_physical_lot
          WHERE tenant_id = $1::uuid AND lot_id IN ($2::uuid, $3::uuid)`,
        [tenantUuid, lotBeefId, lotSoapId],
      );
      return new Map(r.rows.map((x) => [x.lot_id, x.qty_on_hand_stock_uom]));
    });
    expect(afterEdgeLots.get(lotBeefId)).toBe('0.5000');
    expect(afterEdgeLots.get(lotSoapId)).toBe('5.0000');
  });

  it('Step 5.4: Queues offline GMP-3 receipt in integration_transactional_outbox without 503 AND reconciles Blind-Drop Z-Report in cashier_shift_session', async () => {
    const checkId = `CHK-OFFLINE-${randomUUID().slice(0, 6)}`;
    await postJson(offlineBaseUrl, '/api/pos/open-check', {
      checkId,
      tableCode: 'T-25',
      covers: 2,
      items: [
        { lineId: 'OFF-1', code: 'PLU-OFF1', name: 'Turk Kahvesi', quantity: 2, unitPriceTry: '125.00', grossTry: '250.00 TRY', kdvPercent: 10 },
      ],
    });

    // Offline GMP-3 must NOT return 503 — must settle in PG with QUEUED_OFFLINE_RETRY
    const settleRes = await postJson(offlineBaseUrl, '/api/pos/settle-check', {
      checkId,
      tenderType: 'CASH',
    });
    expect(settleRes.status).toBe(200);
    expect(settleRes.json['ok']).toBe(true);
    expect(settleRes.json['fiscalSyncStatus']).toBe('QUEUED_OFFLINE_RETRY');

    const outboxRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'GMP3_FISCAL_RECEIPT'
            AND idempotency_key = $2`,
        [tenantUuid, `gmp3_receipt:${checkId}`],
      );
      return r.rows[0];
    });
    expect(outboxRow?.target_system).toBe('GMP3_FISCAL_RECEIPT');
    expect(outboxRow?.delivery_status).toBe('PENDING');

    // Blind-Drop Z-Report Reconciliation
    const shiftId = randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      await client.query(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, cashier_user_id, profit_center_id,
           business_date, opening_float_try, shift_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, CURRENT_DATE, 1000.00, 'OPEN')`,
        [shiftId, tenantUuid, baseline.staffUserUuid, baseline.profitCenterUuid],
      );
    });

    const zRes = await postJson(baseUrl, '/api/pos/z-report/blind-drop', {
      shiftId,
      declaredCashTry: '2690.00',
      declaredCardTry: '0.00',
      varianceReasonCode: 'CASH_COUNT_CHECK',
    });
    expect(zRes.status).toBe(200);
    const zReport = zRes.json['zReport'] as Record<string, string>;
    expect(zReport['shiftStatus']).toBe('CLOSED');
    // Opening float 1000 + Cash checks in this tenant today (500 + 950 + 250 = 1700) => expected 2700.00 -> variance -10.00
    expect(zReport['systemExpectedCashTry']).toBe('2700.00');
    expect(zReport['cashVarianceTry']).toBe('-10.00');

    const shiftRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        shift_status: string;
        over_short_variance_try: string;
        blind_declared_cash: string;
      }>(
        `SELECT shift_status, over_short_variance_try::numeric(18,2)::text, blind_declared_cash::numeric(18,2)::text
           FROM public.cashier_shift_session
          WHERE tenant_id = $1::uuid AND shift_session_id = $2::uuid`,
        [tenantUuid, shiftId],
      );
      return r.rows[0];
    });
    expect(shiftRow?.shift_status).toBe('CLOSED');
    expect(shiftRow?.over_short_variance_try).toBe('-10.00');
    expect(shiftRow?.blind_declared_cash).toBe('2690.00');
  });

  it('Step 5.5: Enforces forced modifiers, Course 1/2/3 Hold-and-Fire, allergy notes on KDS, KDS Bump/Recall in PG, and Tip GL 335.02.001', async () => {
    // 1. Check with Course 2 item requiring a modifier but missing it -> fire-course MUST reject 422
    const chkBadMod = `CHK-MOD-${randomUUID().slice(0, 6)}`;
    await postJson(baseUrl, '/api/pos/open-check', {
      checkId: chkBadMod,
      tableCode: 'T-30',
      covers: 2,
      items: [
        { lineId: 'M-C2', code: 'PLU-STEAK-MOD', name: 'Bonfile Steak', quantity: 1, unitPriceTry: '800.00', grossTry: '800.00 TRY', kdvPercent: 10, courseNumber: 2, fireStatus: 'HELD', requiresModifier: true },
      ],
    });
    const badFire = await postJson(baseUrl, '/api/pos/fire-course', {
      checkId: chkBadMod,
      courseNumber: 2,
      station: 'KDS-GRILL',
    });
    expect(badFire.status).toBe(422);
    expect(badFire.json['error']).toBe('REQUIRED_MODIFIER_MISSING');

    // 2. Check with Course 1, 2 (with modifier + allergyNotes), 3 -> Fire Course 2 -> Bump -> Recall -> Settle with Tip 75.00
    const chkCourse = `CHK-CRS-${randomUUID().slice(0, 6)}`;
    await postJson(baseUrl, '/api/pos/open-check', {
      checkId: chkCourse,
      tableCode: 'T-31',
      covers: 2,
      items: [
        { lineId: 'C1-L1', code: 'PLU-SOUP', name: 'Corba', quantity: 1, unitPriceTry: '150.00', grossTry: '150.00 TRY', kdvPercent: 10, courseNumber: 1, fireStatus: 'HELD' },
        { lineId: 'C2-L1', code: 'PLU-STEAK-MOD', name: 'Bonfile Steak', quantity: 1, unitPriceTry: '800.00', grossTry: '800.00 TRY', kdvPercent: 10, courseNumber: 2, fireStatus: 'HELD', requiresModifier: true, modifiers: ['MEDIUM_RARE'], allergyNotes: 'SEVERE PEANUT ALLERGY' },
        { lineId: 'C3-L1', code: 'PLU-DESSERT', name: 'Baklava', quantity: 1, unitPriceTry: '200.00', grossTry: '200.00 TRY', kdvPercent: 10, courseNumber: 3, fireStatus: 'HELD' },
      ],
    });

    const fire2 = await postJson(baseUrl, '/api/pos/fire-course', {
      checkId: chkCourse,
      courseNumber: 2,
      station: 'KDS-GRILL',
    });
    expect(fire2.status).toBe(200);
    const ticket = fire2.json['ticket'] as { ticketId: string; allergyNotes?: string; status: string };
    expect(ticket.status).toBe('FIRED');
    expect(ticket.allergyNotes).toBe('SEVERE PEANUT ALLERGY');

    // Progress KDS state: FIRED -> IN_PREP -> READY -> SERVED, then RECALL -> IN_PREP
    const prepRes = await postJson(baseUrl, '/api/kds/bump-ticket', { ticketId: ticket.ticketId, nextStatus: 'IN_PREP' });
    expect(prepRes.status).toBe(200);
    const readyRes = await postJson(baseUrl, '/api/kds/bump-ticket', { ticketId: ticket.ticketId, nextStatus: 'READY' });
    expect(readyRes.status).toBe(200);
    const servedRes = await postJson(baseUrl, '/api/kds/bump-ticket', { ticketId: ticket.ticketId, nextStatus: 'SERVED' });
    expect(servedRes.status).toBe(200);

    const recallRes = await postJson(baseUrl, '/api/kds/recall-ticket', { ticketId: ticket.ticketId });
    expect(recallRes.status).toBe(200);
    expect(recallRes.json['status']).toBe('IN_PREP');
    expect(recallRes.json['recallCount']).toBe(1);

    // Verify KDS state & allergy_notes persisted in PG
    const pgKds = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const c2LineUuid = toDeterministicUuid(`pos_line:${tenantUuid}`, `${chkCourse}:C2-L1`);
      const r = await client.query<{ kds_status: string; allergy_notes: string; recall_count: number; course_number: number }>(
        `SELECT kds_status, allergy_notes, recall_count, course_number
           FROM public.pos_kds_ticket_state
          WHERE tenant_id = $1::uuid AND check_line_id = $2::uuid`,
        [tenantUuid, c2LineUuid],
      );
      return r.rows[0];
    });
    expect(pgKds?.kds_status).toBe('IN_PREP');
    expect(pgKds?.allergy_notes).toBe('SEVERE PEANUT ALLERGY');
    expect(pgKds?.recall_count).toBe(1);
    expect(pgKds?.course_number).toBe(2);

    // Settle check with tipAmountTry = 75.00 -> verify GL 335.02.001 Staff Tip Pool credit entry in PostgreSQL
    const tipSettle = await postJson(baseUrl, '/api/pos/settle-check', {
      checkId: chkCourse,
      tenderType: 'CREDIT_CARD',
      tipAmountTry: '75.00',
    });
    expect(tipSettle.status).toBe(200);
    expect(tipSettle.json['tipLedgerBatchPosted']).toBe(true);

    const pgTipGl = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        credit_amount_try: string;
        kdv_rate_pct: string;
        is_revenue: boolean;
      }>(
        `SELECT logo_gl_account_code, credit_amount_try::numeric(18,2)::text,
                kdv_rate_pct::numeric(5,2)::text, is_revenue
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND logo_gl_account_code = '335.02.001'
            AND entry_direction = 'C'`,
        [tenantUuid],
      );
      return r.rows[0];
    });
    expect(pgTipGl?.logo_gl_account_code).toBe('335.02.001');
    expect(pgTipGl?.credit_amount_try).toBe('75.00');
    expect(pgTipGl?.kdv_rate_pct).toBe('0.00');
    expect(pgTipGl?.is_revenue).toBe(false);
  });
});
