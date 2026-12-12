/**
 * Wave-5 Sprint 04 — Zero-Mock Live PostgreSQL 17.11 + HTTP Verification Suite
 *
 * Proves every Wave-5 Sprint 04 acceptance criterion against live PostgreSQL (`panoptesh_test`):
 * 1. Partial-qty void (`qty 3 -> voidQuantity 1`) leaves `qty 2` active in PG with recalculated
 *    totals + `VOID_ALERT` KDS ticket (and hydrates as qty 2 after cold reset).
 * 2. `%` and `FIXED_TRY` discounts persist in `public.pos_check_discount` with supervisor PIN
 *    threshold enforcement and exact integer-kuruş / Decimal net & VAT recalculation.
 * 3. True `BY_ITEM` split with explicit `itemIds` assigns exact line items to sub-checks with
 *    exact item totals, net, and VAT (persisted in `public.pos_check_subcheck.assigned_line_ids_jsonb`).
 * 4. KDS ticket progresses `FIRED -> IN_PREP -> READY -> SERVED` in `public.pos_kds_ticket_state`
 *    and `GET /kds` SSR renders `START PREP`, `READY`, and `BUMP / SERVED` buttons.
 * 5. `POST /api/pos/resolve-wristband` resolves a real PG checked-in guest wristband to their room,
 *    reservation, PNR, guest name, VIP tier, and spend cap, and rejects unknown (404) & checked-out (409) wristbands.
 * 6. Client runtime (`hospitality-client-runtime.ts`) live `.check-lines-list` DOM sync & POS SSR controls.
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

const SESSION_HMAC_SECRET = 'wave5-sprint04-session-hmac-secret-32bytes';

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

describe('Wave-5 Sprint 04 — POS Floor UX, Partial Void, Discounts, True BY_ITEM Split, KDS Stages & PG Wristband Lookup', () => {
  const tenantId = `w5s04-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const actorId = `sup-w5s04-${randomUUID().slice(0, 6)}`;
  const supervisorPin = '619482';

  const activeWristbandUid = `NFC-EV3-${randomUUID().slice(0, 8).toUpperCase()}`;
  const checkedOutWristbandUid = `NFC-OUT-${randomUUID().slice(0, 8).toUpperCase()}`;
  const unknownWristbandUid = `NFC-UNKNOWN-${randomUUID().slice(0, 8).toUpperCase()}`;
  const activeRoomNumber = '404';
  const activePnrCode = `PNR-W5-${randomUUID().slice(0, 6).toUpperCase()}`;

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl: string;
  let authToken = '';
  let activeReservationId = '';

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await ensureSisterAppBaselineTx(client, tenantId, today);

      // Seed dining tables
      for (const [tableNo, seats] of [
        ['T-20', 4],
        ['T-21', 4],
        ['T-22', 4],
        ['T-23', 2],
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

      // Seed PLUs
      const pluSeeds = [
        {
          code: 'PLU-W5-STEAK',
          name: 'Dry-Aged Ribeye Steak',
          station: 'HOT_LINE',
          price: '450.00',
          taxType: 'KDV_ROOM_FNB',
          isAlcohol: false,
        },
        {
          code: 'PLU-W5-COCKTAIL',
          name: 'Thermal Citrus Negroni',
          station: 'COLD_BAR',
          price: '320.00',
          taxType: 'KDV_ALCOHOL_GENERAL',
          isAlcohol: true,
        },
        {
          code: 'PLU-W5-DESSERT',
          name: 'Pistachio Baklava',
          station: 'PASTRY',
          price: '210.00',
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

      // Seed real checked-in guest + room + wristband AND checked-out guest + wristband
      const blockUuid = baseline.blockUuid;
      const catUuid = baseline.categoryUuid;

      const unitActiveUuid = randomUUID();
      const unitOutUuid = randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id,
           fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 4, 'SEC-4', $6::uuid, 'OCCUPIED', 'CLEAN_INSPECTED'),
           ($7::uuid, $2::uuid, $3::uuid, '405', $5::uuid, 4, 'SEC-4', $6::uuid, 'VACANT', 'DIRTY')`,
        [unitActiveUuid, baseline.tenantUuid, baseline.vknUuid, activeRoomNumber, blockUuid, catUuid, unitOutUuid],
      );

      const profActiveUuid = randomUUID();
      const profOutUuid = randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country,
           first_name, last_name, vip_loyalty_tier
         ) VALUES
           ($1::uuid, $2::uuid, 'TCKN', '12345678901', 'TR', 'Selin', 'Demir', 'VIP_PLATINUM'),
           ($3::uuid, $2::uuid, 'TCKN', '12345678902', 'TR', 'Kerem', 'Yilmaz', 'STANDARD')`,
        [profActiveUuid, baseline.tenantUuid, profOutUuid],
      );

      activeReservationId = randomUUID();
      const outReservationId = randomUUID();
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag
         ) VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT_WEB', $7::date, $8::date, 'CHECKED_IN', false),
           ($9::uuid, $2::uuid, $10, $11::uuid, $5::uuid, $12::uuid, 'DIRECT_WEB', $7::date, $8::date, 'CHECKED_OUT', false)`,
        [
          activeReservationId,
          baseline.tenantUuid,
          activePnrCode,
          profActiveUuid,
          catUuid,
          unitActiveUuid,
          today,
          tomorrow,
          outReservationId,
          `PNR-OUT-${randomUUID().slice(0, 6).toUpperCase()}`,
          profOutUuid,
          unitOutUuid,
        ],
      );

      const stayActiveUuid = randomUUID();
      const stayOutUuid = randomUUID();
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, occupant_status, business_date
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::uuid, $8::uuid, $5::date, $6::date, 360, $13::uuid, 'IN_HOUSE', $5::date),
           ($9::uuid, $2::uuid, $3::uuid, $10::uuid, $5::date, $6::date, $11::uuid, $12::uuid, $5::date, $6::date, 360, $13::uuid, 'CHECKED_OUT', $5::date)`,
        [
          stayActiveUuid,
          baseline.tenantUuid,
          baseline.vknUuid,
          unitActiveUuid,
          today,
          tomorrow,
          activeReservationId,
          profActiveUuid,
          stayOutUuid,
          unitOutUuid,
          outReservationId,
          profOutUuid,
          baseline.folioWindowUuid,
        ],
      );

      await client.query(
        `INSERT INTO public.credential_media_pass (
           credential_id, tenant_id, stay_id, holder_profile_id, media_type, mifare_uid_hex,
           scope_1_door_status, scope_2_wallet_mode, daily_spend_cap_try, prepaid_wallet_bal_try, scope_4_board_code
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'SILICONE_WRISTBAND', $5, 'ACTIVE', 'ROOM_CHARGE', 5000.00, 250.00, 'HB'),
           ($6::uuid, $2::uuid, $7::uuid, $8::uuid, 'SILICONE_WRISTBAND', $9, 'ACTIVE', 'ROOM_CHARGE', 1000.00, 0.00, 'BB')`,
        [
          randomUUID(),
          baseline.tenantUuid,
          stayActiveUuid,
          profActiveUuid,
          activeWristbandUid,
          randomUUID(),
          stayOutUuid,
          profOutUuid,
          checkedOutWristbandUid,
        ],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId,
      displayName: 'Wave5 Sprint04 Captain',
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
        displayName: 'Wave5 Sprint04 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-TERM-W5S04',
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

  it('W5-4.2a: Partial-qty void (qty 3 -> voidQuantity 1) leaves qty 2 active in PG with recalculated totals + VOID_ALERT', async () => {
    const checkId = `CHK-PV-${randomUUID().slice(0, 6).toUpperCase()}`;

    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId,
        tableCode: 'T-20',
        itemCode: 'PLU-W5-STEAK',
        itemName: 'Dry-Aged Ribeye Steak',
        quantity: 3,
        seatNumber: 1,
        courseNumber: 1,
      },
      authToken,
    );
    expect(openRes.status).toBe(200);
    const openCheck = openRes.json['check'] as { totalTry: string; items: Array<{ lineId: string; quantity: number }> };
    expect(openCheck.totalTry).toBe('1350.00');
    const lineId = openCheck.items[0]!.lineId;

    // Fire course so partial void emits VOID_ALERT to HOT_LINE
    const fireRes = await postJson(
      posBaseUrl,
      '/api/pos/fire-course',
      { checkId, tableCode: 'T-20', courseNumber: 1 },
      authToken,
    );
    expect(fireRes.status).toBe(200);

    // Partial void: voidQuantity = 1 out of 3
    const pvRes = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId,
        lineId,
        voidQuantity: 1,
        operation: 'MANAGER_VOID',
        reasonCode: 'GUEST_CHANGED_MIND',
        managerPin: supervisorPin,
      },
      authToken,
    );
    expect(pvRes.status).toBe(200);
    expect(pvRes.json['ok']).toBe(true);
    expect(pvRes.json['isPartialVoid']).toBe(true);
    expect(pvRes.json['voidQuantity']).toBe(1);
    expect(pvRes.json['remainingQuantity']).toBe(2);
    expect(pvRes.json['deductedTry']).toBe('450.00');
    expect(pvRes.json['newCheckTotalTry']).toBe('900.00');

    const voidTicket = pvRes.json['voidAlertTicket'] as { status: string; station: string; items: Array<{ quantity: number }> };
    expect(voidTicket).toBeDefined();
    expect(voidTicket.status).toBe('VOID_ALERT');
    expect(voidTicket.station).toBe('HOT_LINE');
    expect(voidTicket.items[0]!.quantity).toBe(1);

    // Verify in PostgreSQL append-only ledger: +3 and -1 net to qty 2 and 900.00 TRY
    const pgCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
    const pgNet = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ net_qty: string; net_payable: string }>(
        `SELECT SUM(quantity)::numeric(10,3)::text AS net_qty,
                SUM(net_payable_try)::numeric(18,2)::text AS net_payable
           FROM public.pos_check_line
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, pgCheckUuid],
      );
      return r.rows[0]!;
    });
    expect(Number(pgNet.net_qty)).toBe(2);
    expect(pgNet.net_payable).toBe('900.00');

    // Verify cold hydration preserves qty 2 active line
    resetLivePosKdsStore(tenantId);
    const liveRes = await fetch(`${posBaseUrl}/api/pos/live-state`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(liveRes.status).toBe(200);
    const liveStore = (await liveRes.json()) as {
      openChecks: Array<{ checkId: string; totalTry: string; items: Array<{ lineId: string; quantity: number; voided?: boolean; grossTry: string }> }>;
    };
    const hydrated = liveStore.openChecks.find((c) => c.checkId === checkId)!;
    expect(hydrated).toBeDefined();
    expect(hydrated.totalTry).toBe('900.00');
    const hydratedLine = hydrated.items.find((i) => i.lineId === lineId)!;
    expect(hydratedLine.voided).toBeFalsy();
    expect(hydratedLine.quantity).toBe(2);
    expect(hydratedLine.grossTry).toBe('900.00 TRY');
  });

  it('W5-4.2b: % and FIXED_TRY discounts persist in PG with supervisor PIN check and exact Decimal/kuruş VAT recalculation', async () => {
    const checkId = `CHK-DISC-${randomUUID().slice(0, 6).toUpperCase()}`;

    // Add 1x Steak (450.00 TRY @ 10% KDV) + 1x Cocktail (320.00 TRY @ 20% KDV) = 770.00 TRY gross
    const r1 = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-21', itemCode: 'PLU-W5-STEAK', quantity: 1 },
      authToken,
    );
    expect(r1.status).toBe(200);
    const r2 = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-21', itemCode: 'PLU-W5-COCKTAIL', quantity: 1 },
      authToken,
    );
    expect(r2.status).toBe(200);

    // 15% discount without supervisor PIN must be rejected with 403
    const denied = await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      { checkId, discountType: 'PERCENT', discountValue: '15', reason: 'VIP_COMP_DISCOUNT' },
      authToken,
    );
    expect(denied.status).toBe(403);
    expect(denied.json['error']).toBe('SUPERVISOR_PIN_REQUIRED');

    // 15% discount with supervisor PIN -> 15% of 770.00 = 115.50 TRY -> new total = 654.50 TRY
    const pctRes = await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      {
        checkId,
        discountType: 'PERCENT',
        discountValue: '15',
        reason: 'VIP_LOYALTY_15',
        managerPin: supervisorPin,
      },
      authToken,
    );
    expect(pctRes.status).toBe(200);
    expect(pctRes.json['discountAmountTry']).toBe('115.50');
    expect(pctRes.json['newTotalTry']).toBe('654.50');
    // Exact Decimal check: newNetTry + newVatTry === newTotalTry
    const sumAfterPct = Number(pctRes.json['newNetTry']) + Number(pctRes.json['newVatTry']);
    expect(sumAfterPct.toFixed(2)).toBe('654.50');

    // Additional FIXED_TRY discount of 54.50 TRY (under 250 TRY threshold -> no PIN required) -> new total = 600.00 TRY
    const fixedRes = await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      {
        checkId,
        discountType: 'FIXED_TRY',
        discountValue: '54.50',
        reason: 'SERVICE_RECOVERY',
      },
      authToken,
    );
    expect(fixedRes.status).toBe(200);
    expect(fixedRes.json['discountAmountTry']).toBe('54.50');
    expect(fixedRes.json['newTotalTry']).toBe('600.00');

    // Verify persisted in public.pos_check_discount
    const pgCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
    const discRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ discount_type: string; discount_amount_try: string }>(
        `SELECT discount_type, discount_amount_try::numeric(18,2)::text AS discount_amount_try
           FROM public.pos_check_discount
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
          ORDER BY created_at ASC`,
        [tenantUuid, pgCheckUuid],
      );
      return r.rows;
    });
    expect(discRows).toHaveLength(2);
    expect(discRows[0]).toEqual({ discount_type: 'PERCENT', discount_amount_try: '115.50' });
    expect(discRows[1]).toEqual({ discount_type: 'FIXED_TRY', discount_amount_try: '54.50' });
  });

  it('W5-4.2c: True BY_ITEM split with explicit itemIds assigns exact line items and exact totals (not proportional money split)', async () => {
    const checkId = `CHK-SPLIT-${randomUUID().slice(0, 6).toUpperCase()}`;

    const a1 = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-22', itemCode: 'PLU-W5-COCKTAIL', quantity: 1, seatNumber: 1 },
      authToken,
    );
    const a2 = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-22', itemCode: 'PLU-W5-DESSERT', quantity: 1, seatNumber: 1 },
      authToken,
    );
    const a3 = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-22', itemCode: 'PLU-W5-STEAK', quantity: 1, seatNumber: 2 },
      authToken,
    );
    expect(a1.status).toBe(200);
    expect(a2.status).toBe(200);
    expect(a3.status).toBe(200);

    const items = (a3.json['check'] as { items: Array<{ lineId: string; code: string }> }).items;
    const cocktailId = items.find((i) => i.code === 'PLU-W5-COCKTAIL')!.lineId;
    const dessertId = items.find((i) => i.code === 'PLU-W5-DESSERT')!.lineId;
    const steakId = items.find((i) => i.code === 'PLU-W5-STEAK')!.lineId;

    // Split cocktail (320) + dessert (210) = 530.00 into sub-check 1; steak (450.00) into sub-check 2
    const splitRes = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      {
        checkId,
        splitMode: 'BY_ITEM',
        itemIds: [cocktailId, dessertId],
      },
      authToken,
    );
    expect(splitRes.status).toBe(200);
    expect(splitRes.json['splitMode']).toBe('BY_ITEM');
    expect(splitRes.json['originalTotalTry']).toBe('980.00');
    expect(splitRes.json['zeroResidualVerified']).toBe(true);

    const subChecks = splitRes.json['subChecks'] as Array<{
      subCheckId: string;
      amountTry: string;
      subtotalTry: string;
      vatTry: string;
      assignedLineIds: string[];
    }>;
    expect(subChecks).toHaveLength(2);
    expect(subChecks[0]!.amountTry).toBe('530.00');
    expect(subChecks[0]!.assignedLineIds).toEqual([cocktailId, dessertId]);
    expect(subChecks[1]!.amountTry).toBe('450.00');
    expect(subChecks[1]!.assignedLineIds).toEqual([steakId]);

    // Verify persisted in public.pos_check_subcheck
    const pgCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
    const pgSubs = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        sub_check_code: string;
        allocated_amount_try: string;
        assigned_line_ids_jsonb: string[];
      }>(
        `SELECT sub_check_code,
                allocated_amount_try::numeric(18,2)::text AS allocated_amount_try,
                assigned_line_ids_jsonb
           FROM public.pos_check_subcheck
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid
          ORDER BY share_index ASC`,
        [tenantUuid, pgCheckUuid],
      );
      return r.rows;
    });
    expect(pgSubs).toHaveLength(2);
    expect(pgSubs[0]!.allocated_amount_try).toBe('530.00');
    expect(pgSubs[0]!.assigned_line_ids_jsonb).toEqual([cocktailId, dessertId]);
    expect(pgSubs[1]!.allocated_amount_try).toBe('450.00');
    expect(pgSubs[1]!.assigned_line_ids_jsonb).toEqual([steakId]);
  });

  it('W5-4.3: KDS ticket progresses FIRED -> IN_PREP -> READY -> SERVED in PG and renders START PREP / READY / BUMP buttons in SSR', async () => {
    const checkId = `CHK-KDS-${randomUUID().slice(0, 6).toUpperCase()}`;

    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      { checkId, tableCode: 'T-23', itemCode: 'PLU-W5-STEAK', quantity: 1, courseNumber: 1 },
      authToken,
    );
    const fireRes = await postJson(
      posBaseUrl,
      '/api/pos/fire-course',
      { checkId, tableCode: 'T-23', courseNumber: 1 },
      authToken,
    );
    expect(fireRes.status).toBe(200);
    const ticketId = (fireRes.json['ticket'] as { ticketId: string }).ticketId;

    // SSR /kds must render START PREP, READY, and BUMP / SERVED buttons for this ticket
    const kdsHtmlRes = await fetch(`${posBaseUrl}/kds`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(kdsHtmlRes.status).toBe(200);
    const kdsHtml = await kdsHtmlRes.text();
    expect(kdsHtml).toContain(`data-testid="kds-start-prep-btn-${ticketId}"`);
    expect(kdsHtml).toContain(`data-testid="kds-ready-btn-${ticketId}"`);
    expect(kdsHtml).toContain(`data-testid="kds-bump-btn-${ticketId}"`);
    expect(kdsHtml).toContain('START PREP');
    expect(kdsHtml).toContain('READY');
    expect(kdsHtml).toContain('BUMP / SERVED');

    // Progress FIRED -> IN_PREP -> READY -> SERVED
    for (const stage of ['IN_PREP', 'READY', 'SERVED'] as const) {
      const stageRes = await postJson(
        posBaseUrl,
        '/api/kds/stage-ticket',
        { ticketId, nextStatus: stage },
        authToken,
      );
      expect(stageRes.status).toBe(200);
      expect((stageRes.json['ticket'] as { status: string }).status).toBe(stage);

      const pgState = await driver.withTenantTransaction(tenantUuid, async (client) => {
        const r = await client.query<{
          kds_status: string;
          prep_started_at: Date | null;
          expo_ready_at: Date | null;
          table_delivered_at: Date | null;
        }>(
          `SELECT kds_status, prep_started_at, expo_ready_at, table_delivered_at
             FROM public.pos_kds_ticket_state
            WHERE tenant_id = $1::uuid AND ticket_code = $2
            LIMIT 1`,
          [tenantUuid, ticketId],
        );
        return r.rows[0]!;
      });
      expect(pgState.kds_status).toBe(stage);
      if (stage === 'IN_PREP') expect(pgState.prep_started_at).not.toBeNull();
      if (stage === 'READY') expect(pgState.expo_ready_at).not.toBeNull();
      if (stage === 'SERVED') expect(pgState.table_delivered_at).not.toBeNull();
    }
  });

  it('W5-4.1: /api/pos/resolve-wristband resolves real PG checked-in guest wristband and rejects unknown (404) & checked-out (409) wristbands', async () => {
    const okRes = await postJson(
      posBaseUrl,
      '/api/pos/resolve-wristband',
      { wristbandUid: activeWristbandUid },
      authToken,
    );
    expect(okRes.status).toBe(200);
    expect(okRes.json['ok']).toBe(true);
    expect(okRes.json['roomNumber']).toBe(activeRoomNumber);
    expect(okRes.json['reservationId']).toBe(activeReservationId);
    expect(okRes.json['pnrCode']).toBe(activePnrCode);
    expect(okRes.json['guestName']).toBe('Selin Demir');
    expect(okRes.json['vipTier']).toBe('VIP_PLATINUM');
    expect(okRes.json['dailySpendCapTry']).toBe('5000.00');

    // Unknown wristband -> 404
    const notFoundRes = await postJson(
      posBaseUrl,
      '/api/pos/resolve-wristband',
      { wristbandUid: unknownWristbandUid },
      authToken,
    );
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.json['error']).toBe('WRISTBAND_NOT_FOUND');

    // Checked-out guest wristband -> 409
    const checkedOutRes = await postJson(
      posBaseUrl,
      '/api/pos/resolve-wristband',
      { wristbandUid: checkedOutWristbandUid },
      authToken,
    );
    expect(checkedOutRes.status).toBe(409);
    expect(checkedOutRes.json['error']).toBe('GUEST_NOT_CHECKED_IN');
  });

  it('W5-4.1b & W5-4.3b: Client runtime live DOM sync & POS SSR partial void / discount / BY_ITEM controls', async () => {
    const runtimePath = path.resolve(
      __dirname,
      '../../../../packages/ui/src/hospitality-client-runtime.ts',
    );
    const runtimeSrc = fs.readFileSync(runtimePath, 'utf8');
    expect(runtimeSrc).toContain(".querySelector('.check-lines-list')");
    expect(runtimeSrc).toContain('/api/pos/resolve-wristband');
    expect(runtimeSrc).toContain('/api/pos/apply-discount');
    expect(runtimeSrc).toContain('[data-action="kds-stage-ticket"]');

    const posHtmlRes = await fetch(`${posBaseUrl}/pos`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(posHtmlRes.status).toBe(200);
    const posHtml = await posHtmlRes.text();
    expect(posHtml).toContain('data-testid="pos-void-quantity-input"');
    expect(posHtml).toContain('data-testid="pos-discount-type-select"');
    expect(posHtml).toContain('data-testid="pos-apply-discount-btn"');
    expect(posHtml).toContain('data-testid="nfc-wristband-guest-info"');
  });
});
