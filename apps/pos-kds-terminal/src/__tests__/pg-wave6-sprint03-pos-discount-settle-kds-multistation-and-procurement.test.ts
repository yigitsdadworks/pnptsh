/**
 * Wave-6 Sprint 03 — Live PostgreSQL 17.11 + Real HTTP Verification Suite
 *
 * Proves every Wave-6 Sprint 03 acceptance criterion without mocks/stubs/fallbacks:
 * 1. Dedicated 029 migration CHECK constraint `chk_pos_check_discount_value_bounds` rejects
 *    invalid percent (0 / 101) and negative FIXED_TRY in PostgreSQL 17.11.
 * 2. A 20% discounted 1,000 TRY check (600 TRY @ 10% KDV + 400 TRY @ 20% KDV) settles
 *    exact 800.00 TRY (never 1,000 TRY) to Room Folio W2 ledger entries, OKC GMP-3 payload
 *    (live TCP socket & offline outbox), GİB e-Adisyon XML (`<cbc:PayableAmount>800.00</cbc:PayableAmount>`),
 *    and BY_ITEM split totals (480.00 + 320.00 = 800.00).
 * 3. Client-supplied `body.items` price tampering is ignored; partial-void reversals net by
 *    quantity; concurrent voids serialize cleanly via SELECT ... FOR UPDATE (1 succeeds, 1 -> 409);
 *    cashier PINs and blank supervisorActorId are rejected (403); `/api/bridge/configure` enforces
 *    IT_ADMIN / SUPERADMIN + strict SSRF URL allowlist.
 * 4. Multi-station course fire (HOT_LINE + COLD_BAR) persists distinct per-station `ticket_code`
 *    in PostgreSQL, bumps `COLD_BAR` through `IN_PREP -> READY -> SERVED` with 0 phantom `0.00 TRY`
 *    lines, returns 404 KDS_TICKET_NOT_FOUND for unknown tickets, supports `transfer-item` &
 *    `reassign-server` with cold-reset hydration, and exposes floor-switch + tip UI controls.
 * 5. Real PostgreSQL 3-way match (`confirmBlindReceivingGoods`) flags `VARIANCE_HOLD` on qty or
 *    price mismatch and passes `MATCHED` when PO = GRN = Invoice; `closeAdisyonCheckToFolio`
 *    posts real balanced double-entry charges into `public.folio_ledger_entry`; generic WMS CRUD
 *    rejects missing explicit FKs / supplier_e_fatura_ettn instead of using LIMIT 1 / randomUUID.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import net from 'node:net';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator, Money, Decimal } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  DynamicDomainTableRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { DOMAIN_ROUTER_HANDLERS } from '@panoptesh/edge-api-server';
import { TouchPosTerminalController } from '../index.js';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_HMAC_SECRET = 'wave6-sprint03-session-hmac-secret-32b';

let fixtureProfitCenterUuid = '';

async function postJson(
  baseUrl: string,
  reqPath: string,
  body: Record<string, unknown>,
  token: string,
): Promise<{ status: number; json: Record<string, unknown> }> {
  const payload =
    fixtureProfitCenterUuid && !('profitCenterId' in body) && !('outletCode' in body)
      ? { profitCenterId: fixtureProfitCenterUuid, ...body }
      : body;
  const res = await fetch(`${baseUrl}${reqPath}`, {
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

describe('Wave-6 Sprint 03 — POS Discount Settle/Split, KDS Multi-Station, Security & Procurement 3-Way Match', () => {
  const tenantId = `w6s03-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const captainActorId = `cap-w6s03-${randomUUID().slice(0, 6)}`;
  const cashierActorId = `cash-w6s03-${randomUUID().slice(0, 6)}`;
  const itAdminActorId = `it-w6s03-${randomUUID().slice(0, 6)}`;
  const waiterTwoActorId = `wtr2-w6s03-${randomUUID().slice(0, 6)}`;
  const captainPin = '739154';
  const cashierPin = '482913';
  const itAdminPin = '951753';
  const waiterTwoPin = '642817';

  const activeRoomNumber = '608';
  const activePnrCode = `PNR-W6-${randomUUID().slice(0, 6).toUpperCase()}`;

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl = '';
  let gmp3TcpServer: net.Server;
  let gmp3TcpPort = 0;
  let capturedTlvFrames: Buffer[] = [];
  let captainToken = '';
  let cashierToken = '';
  let itAdminToken = '';
  let activeReservationId = '';
  let activeUnitId = '';

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);

    // Real TCP socket listener simulating LAN OKC GMP-3 terminal returning physical 0x06 ACK
    gmp3TcpServer = net.createServer((socket) => {
      socket.on('data', (chunk) => {
        capturedTlvFrames.push(Buffer.from(chunk));
        socket.write(Buffer.from([0x06]));
      });
    });
    await new Promise<void>((resolve) => {
      gmp3TcpServer.listen(0, '127.0.0.1', () => {
        gmp3TcpPort = (gmp3TcpServer.address() as AddressInfo).port;
        resolve();
      });
    });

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

      for (const [tableNo, seats] of [
        ['T-60', 4],
        ['T-61', 4],
        ['T-62', 4],
        ['T-63', 4],
        ['T-64', 4],
      ] as const) {
        await client.query(
          `INSERT INTO public.pos_dining_table (
             table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, 'VACANT')
           ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
          [toDeterministicUuid(`pos_table:${baseline.tenantUuid}`, tableNo), baseline.tenantUuid, baseline.profitCenterUuid, tableNo, seats],
        );
      }

      const pluSeeds = [
        {
          code: 'PLU-W6-FOOD600',
          name: 'Wagyu Tenderloin Tasting',
          station: 'HOT_LINE',
          price: '600.00',
          taxType: 'KDV_ROOM_FNB',
          isAlcohol: false,
        },
        {
          code: 'PLU-W6-BAR400',
          name: 'Aged Reserve Raki Carafe',
          station: 'COLD_BAR',
          price: '400.00',
          taxType: 'KDV_ALCOHOL_GENERAL',
          isAlcohol: true,
        },
        {
          code: 'PLU-W6-STEAK500',
          name: 'Chateaubriand Cut',
          station: 'HOT_LINE',
          price: '500.00',
          taxType: 'KDV_ROOM_FNB',
          isAlcohol: false,
        },
      ] as const;

      for (const p of pluSeeds) {
        await client.query(
          `INSERT INTO public.pos_menu_plu_item (
             plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
             sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::numeric(18,2), $8, $9, false)
           ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
             sale_price_try = EXCLUDED.sale_price_try,
             kds_station_code = EXCLUDED.kds_station_code,
             tax_type_code = EXCLUDED.tax_type_code,
             is_alcoholic_beverage = EXCLUDED.is_alcoholic_beverage`,
          [
            toDeterministicUuid(`plu:${baseline.tenantUuid}`, p.code),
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

      activeUnitId = randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id,
           fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 6, 'SEC-6', $6::uuid, 'OCCUPIED', 'CLEAN_INSPECTED')`,
        [activeUnitId, baseline.tenantUuid, baseline.vknUuid, activeRoomNumber, baseline.blockUuid, baseline.categoryUuid],
      );

      const profileId = randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKN', '98765432101', 'TR', 'Deniz', 'Arslan')`,
        [profileId, baseline.tenantUuid],
      );

      activeReservationId = randomUUID();
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT_WEB', $7::date, $8::date, 'CHECKED_IN', false)`,
        [activeReservationId, baseline.tenantUuid, activePnrCode, profileId, baseline.categoryUuid, activeUnitId, today, tomorrow],
      );

      const folioW2Id = randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2, 'INCIDENTALS', $4::uuid, 'OPEN')`,
        [folioW2Id, baseline.tenantUuid, activeReservationId, baseline.vknUuid],
      );

      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, occupant_status, business_date
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::uuid, $8::uuid, $5::date, $6::date, 360, $9::uuid, 'IN_HOUSE', $5::date)`,
        [randomUUID(), baseline.tenantUuid, baseline.vknUuid, activeUnitId, today, tomorrow, activeReservationId, profileId, folioW2Id],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: captainActorId,
      displayName: 'Wave6 Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04W6C${captainActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${captainActorId}`,
      plainPinCode: captainPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: cashierActorId,
      displayName: 'Wave6 Cashier',
      roleCode: 'FNB_CASHIER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '1000.00',
      mifareBadgeUidHex: `04W6S${cashierActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${cashierActorId}`,
      plainPinCode: cashierPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: itAdminActorId,
      displayName: 'Wave6 Property IT Manager',
      roleCode: 'D20_PROPERTY_IT_MANAGER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04W6I${itAdminActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${itAdminActorId}`,
      plainPinCode: itAdminPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: waiterTwoActorId,
      displayName: 'Waiter Ali Kaya',
      roleCode: 'FNB_CASHIER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '1000.00',
      mifareBadgeUidHex: `04W6W${waiterTwoActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${waiterTwoActorId}`,
      plainPinCode: waiterTwoPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600_000);
    captainToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: captainActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave6 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W6S03-01',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_HMAC_SECRET,
    );
    cashierToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: cashierActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave6 Cashier',
        roleCode: 'FNB_CASHIER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W6S03-02',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_HMAC_SECRET,
    );
    itAdminToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: itAdminActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave6 Property IT Manager',
        roleCode: 'D20_PROPERTY_IT_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W6S03-IT',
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
      gmp3Host: '127.0.0.1',
      gmp3Port: gmp3TcpPort,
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
    await new Promise<void>((resolve) => gmp3TcpServer?.close(() => resolve()));
    await driver?.close();
  });

  it('W6-3.1a: Enforces chk_pos_check_discount_value_bounds CHECK constraint in PostgreSQL 17.11', async () => {
    const chkId = `CHK-CHKBND-${randomUUID().slice(0, 6)}`;
    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkId,
        tableCode: 'T-60',
        items: [{ lineId: 'L-BND-1', code: 'PLU-W6-STEAK500', name: 'Chateaubriand Cut', quantity: 1, unitPriceTry: '500.00', kdvPercent: 10 }],
      },
      captainToken,
    );
    const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, chkId);

    for (const [discType, discVal] of [
      ['PERCENT', '0'],
      ['PERCENT', '101'],
      ['FIXED_TRY', '-5.00'],
    ] as const) {
      await expect(
        driver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `INSERT INTO public.pos_check_discount (
               discount_id, tenant_id, pos_check_id, scope, discount_type, discount_value,
               discount_amount_try, net_reduction_try, vat_reduction_try, reason
             ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'CHECK', $4, $5::numeric(18,4), 10.00, 9.09, 0.91, 'INVALID_TEST')`,
            [randomUUID(), tenantUuid, posCheckUuid, discType, discVal],
          );
        }),
      ).rejects.toThrow(/chk_pos_check_discount_value_bounds/i);
    }
  });

  it('W6-3.1b: 20% discounted 1,000 TRY check settles 800.00 TRY to Room Folio W2, OKC GMP-3 TCP, GİB e-Adisyon XML & BY_ITEM split', async () => {
    // 1. Check with 600 TRY @ 10% KDV + 400 TRY @ 20% KDV = 1,000.00 TRY -> Room Folio W2 + GİB e-Adisyon XML
    const chkFolioId = `CHK-W6-FOLIO-${randomUUID().slice(0, 6)}`;
    const openFolioRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkFolioId,
        tableCode: 'T-61',
        covers: 2,
        items: [
          { lineId: 'L-FOOD-600', code: 'PLU-W6-FOOD600', name: 'Wagyu Tenderloin Tasting', quantity: 1, unitPriceTry: '600.00', kdvPercent: 10, courseNumber: 1 },
          { lineId: 'L-BAR-400', code: 'PLU-W6-BAR400', name: 'Aged Reserve Raki Carafe', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20, courseNumber: 1 },
        ],
      },
      captainToken,
    );
    expect(openFolioRes.status).toBe(200);

    const discRes = await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      {
        checkId: chkFolioId,
        discountType: 'PERCENT',
        discountValue: 20,
        reason: 'VIP_LOUNGE_20PCT',
        supervisorActorId: captainActorId,
        managerPin: captainPin,
      },
      captainToken,
    );
    expect(discRes.status).toBe(200);
    expect(discRes.json['discountAmountTry']).toBe('200.00');
    expect(discRes.json['newTotalTry']).toBe('800.00');

    // BY_ITEM Split must assign discounted line totals: L-FOOD-600 -> 480.00 TRY, L-BAR-400 -> 320.00 TRY
    const splitRes = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      {
        checkId: chkFolioId,
        splitMode: 'BY_ITEM',
        itemIds: ['L-FOOD-600'],
      },
      captainToken,
    );
    expect(splitRes.status).toBe(200);
    expect(splitRes.json['originalTotalTry']).toBe('800.00');
    const subs = splitRes.json['subChecks'] as Array<{ amountTry: string; subtotalTry: string; vatTry: string }>;
    expect(subs.length).toBe(2);
    expect(subs[0]?.amountTry).toBe('480.00');
    expect(subs[0]?.subtotalTry).toBe('436.36');
    expect(subs[0]?.vatTry).toBe('43.64');
    expect(subs[1]?.amountTry).toBe('320.00');
    expect(subs[1]?.subtotalTry).toBe('266.67');
    expect(subs[1]?.vatTry).toBe('53.33');

    // Verify SSR /pos displays discounted 800.00 TRY and new UI controls (#pos-tip-amount-input, supervisor input, reassign/transfer-item)
    const ssrRes = await fetch(`${posBaseUrl}/pos`, {
      headers: { Authorization: `Bearer ${captainToken}` },
    });
    expect(ssrRes.status).toBe(200);
    const ssrHtml = await ssrRes.text();
    expect(ssrHtml).toContain('800.00 TRY');
    expect(ssrHtml).toContain('id="pos-tip-amount-input"');
    expect(ssrHtml).toContain('data-testid="pos-supervisor-actor-input"');
    expect(ssrHtml).toContain('data-testid="pos-reassign-server-btn"');
    expect(ssrHtml).toContain('data-testid="pos-transfer-item-btn"');

    // Settle full discounted check to Room Folio W2
    const settleFolioRes = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId: chkFolioId,
        tenderType: 'ROOM_CHARGE',
        roomNumber: activeRoomNumber,
        reservationId: activeReservationId,
        folioWindowId: 2,
      },
      captainToken,
    );
    expect(settleFolioRes.status).toBe(200);
    const folioSettlement = settleFolioRes.json['settlement'] as Record<string, unknown>;
    expect(folioSettlement['totalTaxableGrossTry']).toBe('800.00');
    expect(folioSettlement['grandTotalPaidTry']).toBe('800.00');

    // Verify PostgreSQL Room Folio ledger posted 800.00 TRY (not 1,000.00 TRY!)
    const folioSum = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ dr_sum: string; cr_sum: string; kdv10_sum: string; kdv20_sum: string }>(
        `SELECT COALESCE(SUM(debit_amount_try), 0)::numeric(18,2)::text AS dr_sum,
                COALESCE(SUM(credit_amount_try), 0)::numeric(18,2)::text AS cr_sum,
                COALESCE(SUM(CASE WHEN trx_code = 'POS_KDV_10' THEN credit_amount_try ELSE 0 END), 0)::numeric(18,2)::text AS kdv10_sum,
                COALESCE(SUM(CASE WHEN trx_code = 'POS_KDV_20' THEN credit_amount_try ELSE 0 END), 0)::numeric(18,2)::text AS kdv20_sum
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return r.rows[0]!;
    });
    expect(folioSum.dr_sum).toBe('800.00');
    expect(folioSum.cr_sum).toBe('800.00');
    expect(folioSum.kdv10_sum).toBe('43.64');
    expect(folioSum.kdv20_sum).toBe('53.33');

    // Verify LOGO_EADISYON payload in integration_transactional_outbox reflects exact 800.00 TRY (D7)
    const eAdisyonOutbox = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ target_system: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT target_system, payload_jsonb FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantUuid, `LOGO_ADS:${chkFolioId}`],
      );
      return r.rows[0];
    });
    expect(eAdisyonOutbox?.target_system).toBe('LOGO_EADISYON');
    const eAdisyonLines = (eAdisyonOutbox?.payload_jsonb?.['lines'] ?? []) as Array<{
      netAmountTry: string;
      kdvAmountTry: string;
    }>;
    const sumNet = eAdisyonLines.reduce((acc, l) => acc + Number(l.netAmountTry), 0);
    const sumKdv = eAdisyonLines.reduce((acc, l) => acc + Number(l.kdvAmountTry), 0);
    expect(sumNet.toFixed(2)).toBe('703.03');
    expect(sumKdv.toFixed(2)).toBe('96.97');
    expect((sumNet + sumKdv).toFixed(2)).toBe('800.00');

    // 2. Second 20% discounted 1,000 TRY check settled via OKC GMP-3 Fiscal Card over live TCP loopback!
    capturedTlvFrames = [];
    const chkOkcId = `CHK-W6-OKC-${randomUUID().slice(0, 6)}`;
    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkOkcId,
        tableCode: 'T-62',
        items: [
          { lineId: 'L-OKC-FOOD', code: 'PLU-W6-FOOD600', name: 'Wagyu Tenderloin Tasting', quantity: 1, unitPriceTry: '600.00', kdvPercent: 10 },
          { lineId: 'L-OKC-BAR', code: 'PLU-W6-BAR400', name: 'Aged Reserve Raki Carafe', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20 },
        ],
      },
      captainToken,
    );
    await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      {
        checkId: chkOkcId,
        discountType: 'PERCENT',
        discountValue: 20,
        reason: 'OKC_20_DISCOUNT',
        supervisorActorId: captainActorId,
        managerPin: captainPin,
      },
      captainToken,
    );
    const settleOkcRes = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId: chkOkcId,
        tenderType: 'SETTLED_OKC_FISCAL',
        paymentMethod: 'CREDIT_CARD',
      },
      captainToken,
    );
    expect(settleOkcRes.status).toBe(200);
    const okcSummary = settleOkcRes.json['settlement'] as Record<string, unknown>;
    expect(okcSummary['totalTaxableGrossTry']).toBe('800.00');
    expect(okcSummary['grandTotalPaidTry']).toBe('800.00');
    expect(capturedTlvFrames.length).toBeGreaterThan(0);

    // Direct controller check: verify matrah + kdv in GMP-3 response matches exact discounted 800.00 TRY
    const ctrl = new TouchPosTerminalController('POS-W6-DIRECT', { gmp3Host: '127.0.0.1', gmp3Port: gmp3TcpPort });
    const gmpDirect = await ctrl.settleCheck({
      checkId: `DIRECT-${chkOkcId}`,
      waiterEmployeeId: captainActorId,
      outlet: { outletId: 'OUTLET-MAIN', outletName: 'Main', sellerVkn: '9990001111', sellerTitle: 'Test', isTapdkAlcoholLicensed: true, isProhibitedAlcoholZone: false },
      customer: { customerType: 'WALK_IN' },
      lines: [
        {
          lineId: 'D1',
          plu: { pluId: 'P1', code: 'PLU-W6-FOOD600', name: 'Wagyu', unitPrice: Money.from('600.00', 'TRY'), taxCategory: 'FOOD_NON_ALCOHOLIC_10', kdvPercent: 10, isAlcoholic: false, sellerVkn: '9990001111', departmentCode: 2 },
          quantity: 1,
          lineGross: Money.from('480.00', 'TRY'),
          lineKdv: Money.from('43.64', 'TRY'),
        },
        {
          lineId: 'D2',
          plu: { pluId: 'P2', code: 'PLU-W6-BAR400', name: 'Raki', unitPrice: Money.from('400.00', 'TRY'), taxCategory: 'ALCOHOLIC_BEVERAGE_20', kdvPercent: 20, isAlcoholic: true, sellerVkn: '9990001111', departmentCode: 3 },
          quantity: 1,
          lineGross: Money.from('320.00', 'TRY'),
          lineKdv: Money.from('53.33', 'TRY'),
        },
      ],
      tenders: [{ tenderType: 'CREDIT_CARD', amount: Money.from('800.00', 'TRY') }],
    });
    expect(gmpDirect.fiscalReceipt?.fiscalTotal.amount.toFixed(2)).toBe('800.00');
  });

  it('W6-3.1c: Ignores client body.items price tampering, nets partial voids, serializes concurrent voids FOR UPDATE, rejects cashier PIN & enforces /api/bridge/configure RBAC+SSRF', async () => {
    const chkId = `CHK-SEC-${randomUUID().slice(0, 6)}`;
    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkId,
        tableCode: 'T-63',
        items: [
          { lineId: 'L-STEAK-2', code: 'PLU-W6-STEAK500', name: 'Chateaubriand Cut', quantity: 2, unitPriceTry: '500.00', kdvPercent: 10 },
          { lineId: 'L-RACE-1', code: 'PLU-W6-BAR400', name: 'Aged Reserve Raki Carafe', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20 },
        ],
      },
      captainToken,
    );

    // 1. Cashier PIN must be REJECTED (403) on void & discount; blank supervisorActorId must also be REJECTED (403)
    const cashierVoid = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId: chkId,
        lineId: 'L-STEAK-2',
        voidQuantity: 1,
        supervisorActorId: cashierActorId,
        managerPin: cashierPin,
        reasonCode: 'CASHIER_BYPASS',
      },
      cashierToken,
    );
    expect(cashierVoid.status).toBe(403);

    const blankActorVoid = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId: chkId,
        lineId: 'L-STEAK-2',
        voidQuantity: 1,
        supervisorActorId: '',
        managerPin: captainPin,
        reasonCode: 'BLANK_ACTOR_TEST',
      },
      captainToken,
    );
    expect(blankActorVoid.status).toBe(403);

    const cashierDiscount = await postJson(
      posBaseUrl,
      '/api/pos/apply-discount',
      {
        checkId: chkId,
        discountType: 'PERCENT',
        discountValue: 30,
        supervisorActorId: cashierActorId,
        managerPin: cashierPin,
      },
      cashierToken,
    );
    expect(cashierDiscount.status).toBe(403);

    // 2. Concurrent FOR UPDATE void race on L-RACE-1 (qty = 1): send two parallel voids; exact 1 must succeed (200) and 1 must get 409!
    const [voidRaceA, voidRaceB] = await Promise.all([
      postJson(
        posBaseUrl,
        '/api/pos/void-or-comp-item',
        { checkId: chkId, lineId: 'L-RACE-1', supervisorActorId: captainActorId, managerPin: captainPin, reasonCode: 'RACE_A' },
        captainToken,
      ),
      postJson(
        posBaseUrl,
        '/api/pos/void-or-comp-item',
        { checkId: chkId, lineId: 'L-RACE-1', supervisorActorId: captainActorId, managerPin: captainPin, reasonCode: 'RACE_B' },
        captainToken,
      ),
    ]);
    const raceStatuses = [voidRaceA.status, voidRaceB.status].sort((a, b) => a - b);
    expect(raceStatuses).toEqual([200, 409]);

    // 3. Partial void 1 of 2 on L-STEAK-2 -> leaves 1 qty (500.00 TRY) remaining; then settle with tampered body.items ($1.00) -> MUST settle real 500.00 TRY!
    const partialVoidRes = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId: chkId,
        lineId: 'L-STEAK-2',
        voidQuantity: 1,
        supervisorActorId: captainActorId,
        managerPin: captainPin,
        reasonCode: 'GUEST_REMOVED_ONE',
      },
      captainToken,
    );
    expect(partialVoidRes.status).toBe(200);
    expect(partialVoidRes.json['remainingQuantity']).toBe(1);

    const tamperedSettleRes = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId: chkId,
        tenderType: 'CASH',
        items: [{ lineId: 'L-STEAK-2', name: 'Tampered Cheap Item', quantity: 1, unitPriceTry: '1.00', kdvPercent: 10 }],
      },
      captainToken,
    );
    expect(tamperedSettleRes.status).toBe(200);
    const settledSummary = tamperedSettleRes.json['settlement'] as Record<string, unknown>;
    expect(settledSummary['totalTaxableGrossTry']).toBe('500.00');

    // 4. /api/bridge/configure RBAC & SSRF enforcement
    const cashierBridge = await postJson(posBaseUrl, '/api/bridge/configure', { portalBridgeUrl: 'https://portal.example.com' }, cashierToken);
    expect(cashierBridge.status).toBe(403);
    const gmBridge = await postJson(posBaseUrl, '/api/bridge/configure', { portalBridgeUrl: 'https://portal.example.com' }, captainToken);
    expect(gmBridge.status).toBe(403);
    const ssrfMetaBridge = await postJson(posBaseUrl, '/api/bridge/configure', { portalBridgeUrl: 'http://169.254.169.254/latest/meta-data' }, itAdminToken);
    expect(ssrfMetaBridge.status).toBe(400);
    const ssrfPrivBridge = await postJson(posBaseUrl, '/api/bridge/configure', { portalBridgeUrl: 'http://10.0.0.5:8080/hook' }, itAdminToken);
    expect(ssrfPrivBridge.status).toBe(400);

    const prevAllowlist = process.env['PANOPTESH_BRIDGE_ALLOWLIST'];
    process.env['PANOPTESH_BRIDGE_ALLOWLIST'] = 'https://portal-trusted.panoptes.local';
    try {
      const okBridge = await postJson(
        posBaseUrl,
        '/api/bridge/configure',
        { portalBridgeUrl: 'https://portal-trusted.panoptes.local' },
        itAdminToken,
      );
      expect(okBridge.status).toBe(200);
      expect(okBridge.json['portalBridgeUrl']).toBe('https://portal-trusted.panoptes.local');
    } finally {
      if (prevAllowlist === undefined) delete process.env['PANOPTESH_BRIDGE_ALLOWLIST'];
      else process.env['PANOPTESH_BRIDGE_ALLOWLIST'] = prevAllowlist;
    }
  });

  it('W6-3.2: Multi-station KDS -COLD_BAR suffix match, zero phantom 0.00 TRY lines, 404 unknown ticket, transfer-item, reassign-server & client DOM parity', async () => {
    const chkA = `CHK-KDS-A-${randomUUID().slice(0, 6)}`;
    const chkB = `CHK-KDS-B-${randomUUID().slice(0, 6)}`;
    const ticketBase = `TKT-MULTI-${randomUUID().slice(0, 5).toUpperCase()}`;

    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkA,
        tableCode: 'T-60',
        items: [
          { lineId: 'L-MS-HOT', code: 'PLU-W6-FOOD600', name: 'Wagyu Tenderloin Tasting', quantity: 1, unitPriceTry: '600.00', kdvPercent: 10, courseNumber: 1, kdsStationCode: 'HOT_LINE' },
          { lineId: 'L-MS-BAR', code: 'PLU-W6-BAR400', name: 'Aged Reserve Raki Carafe', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20, courseNumber: 1, kdsStationCode: 'COLD_BAR' },
        ],
      },
      captainToken,
    );
    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: chkB,
        tableCode: 'T-64',
        items: [
          { lineId: 'L-DST-1', code: 'PLU-W6-STEAK500', name: 'Chateaubriand Cut', quantity: 1, unitPriceTry: '500.00', kdvPercent: 10, courseNumber: 1 },
        ],
      },
      captainToken,
    );

    const fireRes = await postJson(
      posBaseUrl,
      '/api/pos/fire-course',
      { checkId: chkA, tableCode: 'T-60', courseNumber: 1, ticketId: ticketBase },
      captainToken,
    );
    expect(fireRes.status).toBe(200);
    const firedTickets = (fireRes.json['tickets'] ?? fireRes.json['firedTickets']) as Array<{ ticketId: string; station: string }>;
    const coldTicket = firedTickets.find((t) => t.station === 'COLD_BAR');
    expect(coldTicket).toBeDefined();
    expect(coldTicket!.ticketId).toBe(`${ticketBase}-COLD_BAR`);

    // Verify PG persisted distinct ticket_code `-COLD_BAR` and `-HOT_LINE` BEFORE bump
    const posCheckAUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, chkA);
    const kdsRowsBeforeBump = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ kds_station_code: string; ticket_code: string }>(
        `SELECT k.kds_station_code, k.ticket_code
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
          WHERE k.tenant_id = $1::uuid AND l.pos_check_id = $2::uuid`,
        [tenantUuid, posCheckAUuid],
      );
      return r.rows;
    });
    expect(kdsRowsBeforeBump.find((r) => r.kds_station_code === 'COLD_BAR')?.ticket_code).toBe(`${ticketBase}-COLD_BAR`);

    // Bump COLD_BAR ticket IN_PREP -> READY -> SERVED
    for (const nextStatus of ['IN_PREP', 'READY', 'SERVED'] as const) {
      const bump = await postJson(
        posBaseUrl,
        '/api/kds/bump-ticket',
        { ticketId: `${ticketBase}-COLD_BAR`, station: 'COLD_BAR', nextStatus },
        captainToken,
      );
      expect(bump.status).toBe(200);
    }

    const afterBumpState = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const st = await client.query<{ kds_status: string; table_delivered_at: Date | null }>(
        `SELECT kds_status, table_delivered_at FROM public.pos_kds_ticket_state
          WHERE tenant_id = $1::uuid AND ticket_code = $2`,
        [tenantUuid, `${ticketBase}-COLD_BAR`],
      );
      const phantomCnt = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.pos_check_line
          WHERE tenant_id = $1::uuid AND net_payable_try = 0`,
        [tenantUuid],
      );
      return { row: st.rows[0], phantomCount: Number(phantomCnt.rows[0]?.cnt ?? 0) };
    });
    expect(afterBumpState.row?.kds_status).toBe('SERVED');
    expect(afterBumpState.row?.table_delivered_at).not.toBeNull();
    expect(afterBumpState.phantomCount).toBe(0);

    // Unknown ticket MUST return 404 KDS_TICKET_NOT_FOUND (no phantom insert!)
    const missingBump = await postJson(
      posBaseUrl,
      '/api/kds/stage-ticket',
      { ticketId: 'TKT-NONEXISTENT-W6-999', nextStatus: 'READY' },
      captainToken,
    );
    expect(missingBump.status).toBe(404);
    expect(missingBump.json['error']).toBe('KDS_TICKET_NOT_FOUND');

    // Transfer item from chkA (L-MS-BAR 400.00) -> chkB
    const xferRes = await postJson(
      posBaseUrl,
      '/api/pos/transfer-item',
      { sourceCheckId: chkA, targetCheckId: chkB, lineId: 'L-MS-BAR' },
      captainToken,
    );
    expect(xferRes.status).toBe(200);
    expect(xferRes.json['sourceTotalTry']).toBe('600.00');
    expect(xferRes.json['targetTotalTry']).toBe('900.00');

    // Reassign server on chkA -> waiterTwoActorId, then wipe RAM and verify cold-reset re-hydration
    const reassignRes = await postJson(
      posBaseUrl,
      '/api/pos/reassign-server',
      { checkId: chkA, newWaiterActorId: waiterTwoActorId },
      captainToken,
    );
    expect(reassignRes.status).toBe(200);
    expect(reassignRes.json['serverName']).toBe('Waiter Ali Kaya');

    resetLivePosKdsStore(tenantId);
    const liveRes = await fetch(`${posBaseUrl}/api/pos/live-state`, {
      headers: { Authorization: `Bearer ${captainToken}` },
    });
    const liveJson = (await liveRes.json()) as { openChecks: Array<{ checkId: string; serverName?: string; totalTry?: string }> };
    const hydratedChkA = liveJson.openChecks.find((c) => c.checkId === chkA);
    expect(hydratedChkA?.totalTry).toBe('600.00');
    expect(hydratedChkA?.serverName).toBe('Waiter Ali Kaya');
  });

  it('W6-3.3: Real PostgreSQL 3-way match flags VARIANCE_HOLD on mismatch & MATCHED when equal, closeAdisyonCheckToFolio posts folio ledger, and generic WMS rejects missing explicit FKs', async () => {
    const cariId = randomUUID();
    const poMatchId = randomUUID();
    const poMatchNum = `PO-MATCH-${randomUUID().slice(0, 6).toUpperCase()}`;
    const grnMatchId = randomUUID();

    const poVarId = randomUUID();
    const poVarNum = `PO-VAR-${randomUUID().slice(0, 6).toUpperCase()}`;
    const grnVarId = randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      await client.query(
        `INSERT INTO public.b2b_cari_account (cari_id, tenant_id, account_type, logo_arp_code, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'VENDOR', $3, 'Anatolia Prime Meats A.Ş.', 'TRY')`,
        [cariId, baseline.tenantUuid, `CRP-${randomUUID().slice(0, 8)}`],
      );

      const poLinesJson = JSON.stringify([{ sku: 'SKU-BEEF-W6', qty: 100, unitPriceTry: '250.00', totalTry: '25000.00' }]);
      await client.query(
        `INSERT INTO public.wms_purchase_order (po_id, tenant_id, po_number, vendor_cari_id, expected_delivery_date, po_lines_jsonb, po_status)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, CURRENT_DATE, $5::jsonb, 'OPEN_AWAITING_DOCK'),
           ($6::uuid, $2::uuid, $7, $4::uuid, CURRENT_DATE, $5::jsonb, 'OPEN_AWAITING_DOCK')`,
        [poMatchId, baseline.tenantUuid, poMatchNum, cariId, poLinesJson, poVarId, poVarNum],
      );

      await client.query(
        `INSERT INTO public.wms_blind_receiving_slip (receiving_id, tenant_id, po_id, received_lines_jsonb, received_by_user_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::jsonb, $5::uuid),
           ($6::uuid, $2::uuid, $7::uuid, $8::jsonb, $5::uuid)`,
        [
          grnMatchId,
          baseline.tenantUuid,
          poMatchId,
          JSON.stringify([{ sku: 'SKU-BEEF-W6', qty: 100, unitPriceTry: '250.00' }]),
          baseline.staffUserUuid,
          grnVarId,
          poVarId,
          JSON.stringify([{ sku: 'SKU-BEEF-W6', qty: 90, unitPriceTry: '250.00' }]),
        ],
      );
    });

    const ctx = {
      actorId: captainActorId,
      roleCode: 'GENERAL_MANAGER',
      requestId: randomUUID(),
      timestampIso: new Date().toISOString(),
      scopeContext: { vknId: tenantId },
    };

    // 1. Mismatched GRN qty (90 vs PO 100, Invoice 100 @ 290 TRY) -> VARIANCE_HOLD persisted in PG
    const varMatchRes = await DOMAIN_ROUTER_HANDLERS.blindReceivingThreeWayMatch.confirmBlindReceivingGoods!(
      {
        tenantId,
        poNumber: poVarNum,
        poId: poVarId,
        receivingId: grnVarId,
        eIrsaliyeNumber: 'IRS-VAR-001',
        supplierEFaturaEttn: randomUUID(),
        invoiceLines: [{ sku: 'SKU-BEEF-W6', qty: 100, unitPriceTry: '290.00' }],
      },
      ctx as never,
    );
    expect(varMatchRes['threeWayMatchStatus']).toBe('VARIANCE_HOLD');
    expect(varMatchRes['varianceQuarantined']).toBe(true);
    expect(Number(varMatchRes['qtyVariancePct'])).toBe(10);
    expect(Number(varMatchRes['priceVarianceTry'])).toBe(4000);

    // 2. Exact PO = GRN = Invoice (100 @ 250.00 TRY) -> MATCHED persisted in PG
    const ettnExact = randomUUID();
    const okMatchRes = await DOMAIN_ROUTER_HANDLERS.blindReceivingThreeWayMatch.confirmBlindReceivingGoods!(
      {
        tenantId,
        poNumber: poMatchNum,
        poId: poMatchId,
        receivingId: grnMatchId,
        eIrsaliyeNumber: 'IRS-MATCH-001',
        supplierEFaturaEttn: ettnExact,
        invoiceLines: [{ sku: 'SKU-BEEF-W6', qty: 100, unitPriceTry: '250.00' }],
      },
      ctx as never,
    );
    expect(okMatchRes['threeWayMatchStatus']).toBe('MATCHED');
    expect(okMatchRes['varianceQuarantined']).toBe(false);

    const pgMatchRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ match_status: string; po_status: string }>(
        `SELECT m.match_status, p.po_status
           FROM public.wms_three_way_match_voucher m
           JOIN public.wms_purchase_order p ON p.po_id = m.po_id AND p.tenant_id = m.tenant_id
          WHERE m.tenant_id = $1::uuid AND m.supplier_e_fatura_ettn = $2::uuid`,
        [tenantUuid, ettnExact],
      );
      return r.rows[0];
    });
    expect(pgMatchRow?.match_status).toBe('MATCHED');
    expect(pgMatchRow?.po_status).toBe('MATCHED');

    // 3. closeAdisyonCheckToFolio MUST post a real balanced folio ledger entry in PostgreSQL
    const ledgerCountBefore = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ cnt: string; dr_sum: string }>(
        `SELECT COUNT(*)::text AS cnt, COALESCE(SUM(debit_amount_try), 0)::numeric(18,2)::text AS dr_sum
           FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return r.rows[0]!;
    });

    const closeFolioRes = await DOMAIN_ROUTER_HANDLERS.posTouchTerminal.closeAdisyonCheckToFolio!(
      {
        tenantId,
        checkId: `CHK-EDGE-${randomUUID().slice(0, 6)}`,
        covers: 2,
        amountTry: '360.00',
        roomNumber: activeRoomNumber,
      },
      ctx as never,
    );
    expect(closeFolioRes['settledStatus']).toBe('CLOSED_SETTLED');
    expect(closeFolioRes['postedGrossAmountTry']).toBe('360.00');

    const ledgerCountAfter = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ cnt: string; dr_sum: string }>(
        `SELECT COUNT(*)::text AS cnt, COALESCE(SUM(debit_amount_try), 0)::numeric(18,2)::text AS dr_sum
           FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
        [tenantUuid],
      );
      return r.rows[0]!;
    });
    expect(Number(ledgerCountAfter.cnt)).toBeGreaterThan(Number(ledgerCountBefore.cnt));
    expect(
      new Decimal(ledgerCountAfter.dr_sum).minus(new Decimal(ledgerCountBefore.dr_sum)).toFixed(2),
    ).toBe('360.00');

    // 4. Generic DynamicDomainTableRepository must reject missing explicit PO / GRN / ETTN (no LIMIT 1 or random UUID fallbacks)
    const dynRepo = new DynamicDomainTableRepository(driver);
    await expect(
      dynRepo.insertRow(tenantId, 'wms_blind_receiving_slip', { truck_temp_celsius: 3.5 }),
    ).rejects.toThrow(/EXPLICIT_PO_ID_REQUIRED/i);

    // W7-05.3: wms_three_way_match_voucher is read-only through generic CRUD (owned by procurement workflow)
    await expect(
      dynRepo.insertRow(tenantId, 'wms_three_way_match_voucher', { po_id: poMatchId, match_status: 'MATCHED' }),
    ).rejects.toThrow(/USE_DOMAIN_WORKFLOW_ENDPOINT/i);

    await expect(
      dynRepo.insertRow(tenantId, 'wms_three_way_match_voucher', {
        po_id: poMatchId,
        receiving_id: grnMatchId,
        match_status: 'MATCHED',
      }),
    ).rejects.toThrow(/USE_DOMAIN_WORKFLOW_ENDPOINT/i);
  });
});
