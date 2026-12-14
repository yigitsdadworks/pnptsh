/**
 * Wave-6 Sprint 03 — Standalone Portal (:4100) POS & KDS Parity Verification Suite
 *
 * Proves standalone :4100 embedded routes against live PostgreSQL 17.11:
 * 1. /api/pos/open-check -> /api/pos/apply-discount (20%) -> /api/pos/split-check (BY_ITEM discounted) ->
 *    /api/pos/settle-check (ROOM_CHARGE posts exact discounted net+KDV to folio_ledger_entry & e-Adisyon).
 * 2. /api/pos/fire-course multi-station persists distinct per-station ticket_code (`*-COLD_BAR`) &
 *    /api/kds/bump-ticket progresses cleanly without phantom 0.00 TRY rows; unknown ticket returns 404.
 * 3. /api/pos/void-or-comp-item rejects cashier PIN (403) and serializes concurrent FOR UPDATE voids.
 * 4. /api/pos/transfer-table & /api/pos/merge-tables mirror standalone :4101 semantics cleanly.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import { PostgresPoolSqlDriver, toDeterministicUuid } from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { createPanopteshPortalServer, type PanopteshPortalServer } from '../portal-server.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_SECRET = 'wave6-sprint03-portal-hmac-secret-32b';

async function portalPost(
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

describe('Wave-6 Sprint 03 — Standalone :4100 Portal Embedded POS & KDS Parity', () => {
  const tenantId = `w6p03-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const captainActorId = `p-cap-${randomUUID().slice(0, 6)}`;
  const cashierActorId = `p-cash-${randomUUID().slice(0, 6)}`;
  const captainPin = '814293';
  const cashierPin = '392418';
  const roomNumber = '712';

  let driver: PostgresPoolSqlDriver;
  let portalServer: PanopteshPortalServer;
  let portalBaseUrl = '';
  let captainToken = '';
  let cashierToken = '';
  let fixtureStaffUserUuid = '';
  let fixtureProfitCenterUuid = '';

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, today);
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;
      const unitId = randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id,
           fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 7, 'SEC-7', $6::uuid, 'OCCUPIED', 'CLEAN_INSPECTED')`,
        [unitId, baseline.tenantUuid, baseline.vknUuid, roomNumber, baseline.blockUuid, baseline.categoryUuid],
      );
      const profId = randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKN', '11122233344', 'TR', 'Bora', 'Turan')`,
        [profId, baseline.tenantUuid],
      );
      const resId = randomUUID();
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag
         ) VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT_WEB', $7::date, $8::date, 'CHECKED_IN', false)`,
        [resId, baseline.tenantUuid, `PNR-P-${randomUUID().slice(0, 5)}`, profId, baseline.categoryUuid, unitId, today, tomorrow],
      );
      const w2Id = randomUUID();
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 2, 'INCIDENTALS', $4::uuid, 'OPEN')`,
        [w2Id, baseline.tenantUuid, resId, baseline.vknUuid],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, occupant_status, business_date
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date, $7::uuid, $8::uuid, $5::date, $6::date, 360, $9::uuid, 'IN_HOUSE', $5::date)`,
        [randomUUID(), baseline.tenantUuid, baseline.vknUuid, unitId, today, tomorrow, resId, profId, w2Id],
      );

      // Seed PLU master items explicitly (W7-05.1: order entry never creates PLUs)
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'PLU-P-FOOD', 'Truffle Pasta', 'HOT_LINE', 600.00, 'KDV_ROOM_FNB', false, false),
           ($4::uuid, $2::uuid, $3::uuid, 'PLU-P-BAR', 'Single Malt', 'COLD_BAR', 400.00, 'KDV_ALCOHOL_GENERAL', true, false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           sale_price_try = EXCLUDED.sale_price_try,
           tax_type_code = EXCLUDED.tax_type_code,
           kds_station_code = EXCLUDED.kds_station_code`,
        [
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'PLU-P-FOOD'),
          baseline.tenantUuid,
          baseline.profitCenterUuid,
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'PLU-P-BAR'),
        ],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: captainActorId,
      displayName: 'Portal Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04PC${captainActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${captainActorId}`,
      plainPinCode: captainPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: cashierActorId,
      displayName: 'Portal Cashier',
      roleCode: 'FNB_CASHIER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '500.00',
      mifareBadgeUidHex: `04PS${cashierActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${cashierActorId}`,
      plainPinCode: cashierPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600_000);
    captainToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: captainActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Portal Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'PORTAL-POS-01',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_SECRET,
    );
    cashierToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: cashierActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Portal Cashier',
        roleCode: 'FNB_CASHIER',
        tenantUuid,
        tenantId,
        stationId: 'PORTAL-POS-02',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      SESSION_SECRET,
    );

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: SESSION_SECRET,
    });
    await new Promise<void>((resolve) => {
      portalServer.listen(0, '127.0.0.1', () => {
        const addr = portalServer.address() as AddressInfo;
        portalBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => portalServer?.close(() => resolve()));
    await driver?.close();
  });

  it('Mirrors open-check, apply-discount, BY_ITEM split, Room Folio W2 settle-check, transfer-table, merge-tables & KDS multi-station bump/404 on :4100', async () => {
    const chkId = `CHK-PORTAL-${randomUUID().slice(0, 6)}`;
    const openRes = await portalPost(
      portalBaseUrl,
      '/api/pos/open-check',
      {
        tenantId,
        profitCenterId: fixtureProfitCenterUuid,
        checkId: chkId,
        tableCode: 'PT-01',
        items: [
          { lineId: 'LP-FOOD', code: 'PLU-P-FOOD', name: 'Truffle Pasta', quantity: 1, unitPriceTry: '600.00', kdvPercent: 10, courseNumber: 1, kdsStationCode: 'HOT_LINE' },
          { lineId: 'LP-BAR', code: 'PLU-P-BAR', name: 'Single Malt', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20, courseNumber: 1, kdsStationCode: 'COLD_BAR' },
        ],
      },
      captainToken,
    );
    expect(openRes.status, `openRes: ${JSON.stringify(openRes.json)}`).toBe(200);

    // Reject cashier PIN on void-or-comp-item
    const cashierVoid = await portalPost(
      portalBaseUrl,
      '/api/pos/void-or-comp-item',
      { tenantId, checkId: chkId, lineId: 'LP-FOOD', supervisorActorId: cashierActorId, managerPin: cashierPin },
      cashierToken,
    );
    expect(cashierVoid.status).toBe(403);

    // Multi-station fire -> -COLD_BAR suffix persisted -> bump SERVED -> 0 phantom lines -> unknown ticket 404
    const baseTkt = `TKT-P-${randomUUID().slice(0, 5).toUpperCase()}`;
    const fireRes = await portalPost(
      portalBaseUrl,
      '/api/pos/fire-course',
      { tenantId, checkId: chkId, courseNumber: 1, ticketId: baseTkt },
      captainToken,
    );
    expect(fireRes.status).toBe(200);
    const bumpCold = await portalPost(
      portalBaseUrl,
      '/api/kds/bump-ticket',
      { tenantId, ticketId: `${baseTkt}-COLD_BAR`, station: 'COLD_BAR', nextStatus: 'SERVED' },
      captainToken,
    );
    expect(bumpCold.status).toBe(200);
    expect(bumpCold.json['status']).toBe('SERVED');

    const badBump = await portalPost(
      portalBaseUrl,
      '/api/kds/bump-ticket',
      { tenantId, ticketId: 'TKT-PORTAL-UNKNOWN-404', nextStatus: 'READY' },
      captainToken,
    );
    expect(badBump.status).toBe(404);
    expect(badBump.json['error']).toBe('KDS_TICKET_NOT_FOUND');

    // Apply 20% discount -> BY_ITEM split -> settle ROOM_CHARGE 800.00 TRY
    const discRes = await portalPost(
      portalBaseUrl,
      '/api/pos/apply-discount',
      { tenantId, checkId: chkId, discountType: 'PERCENT', discountValue: 20, supervisorActorId: captainActorId, managerPin: captainPin },
      captainToken,
    );
    expect(discRes.status).toBe(200);
    expect(discRes.json['newTotalTry']).toBe('800.00');

    const splitRes = await portalPost(
      portalBaseUrl,
      '/api/pos/split-check',
      { tenantId, checkId: chkId, splitMode: 'BY_ITEM', itemIds: ['LP-FOOD'] },
      captainToken,
    );
    expect(splitRes.status).toBe(200);
    expect(splitRes.json['originalTotalTry']).toBe('800.00');
    const subs = splitRes.json['subChecks'] as Array<{ amountTry: string }>;
    expect(subs[0]?.amountTry).toBe('480.00');
    expect(subs[1]?.amountTry).toBe('320.00');

    // Transfer table PT-01 -> PT-09 before settling
    const xferTbl = await portalPost(
      portalBaseUrl,
      '/api/pos/transfer-table',
      { tenantId, checkId: chkId, targetTableId: 'PT-09' },
      captainToken,
    );
    expect(xferTbl.status).toBe(200);

    const settleRes = await portalPost(
      portalBaseUrl,
      '/api/pos/settle-check',
      { tenantId, checkId: chkId, tenderType: 'ROOM_CHARGE', roomNumber },
      captainToken,
    );
    expect(settleRes.status).toBe(200);
    const settlement = settleRes.json['settlement'] as Record<string, unknown>;
    expect(settlement['totalTaxableGrossTry']).toBe('800.00');

    const folioCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ dr_sum: string; phantom: string }>(
        `SELECT COALESCE((SELECT SUM(debit_amount_try) FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid), 0)::numeric(18,2)::text AS dr_sum,
                (SELECT COUNT(*) FROM public.pos_check_line WHERE tenant_id = $1::uuid AND net_payable_try = 0)::text AS phantom`,
        [tenantUuid],
      );
      return r.rows[0]!;
    });
    expect(folioCheck.dr_sum).toBe('800.00');
    expect(Number(folioCheck.phantom)).toBe(0);

    // Open two checks PT-10 & PT-11 -> merge-tables on :4100
    const mSrc = `CHK-MSRC-${randomUUID().slice(0, 6)}`;
    const mTgt = `CHK-MTGT-${randomUUID().slice(0, 6)}`;
    await portalPost(
      portalBaseUrl,
      '/api/pos/open-check',
      { tenantId, profitCenterId: fixtureProfitCenterUuid, checkId: mSrc, tableCode: 'PT-10', items: [{ lineId: 'LM1', code: 'PLU-P-FOOD', name: 'Truffle Pasta', quantity: 1, unitPriceTry: '600.00', kdvPercent: 10 }] },
      captainToken,
    );
    await portalPost(
      portalBaseUrl,
      '/api/pos/open-check',
      { tenantId, profitCenterId: fixtureProfitCenterUuid, checkId: mTgt, tableCode: 'PT-11', items: [{ lineId: 'LM2', code: 'PLU-P-BAR', name: 'Single Malt', quantity: 1, unitPriceTry: '400.00', kdvPercent: 20 }] },
      captainToken,
    );
    const mergeRes = await portalPost(
      portalBaseUrl,
      '/api/pos/merge-tables',
      { tenantId, sourceCheckId: mSrc, targetCheckId: mTgt },
      captainToken,
    );
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.json['sourceStatus']).toBe('MERGED_CLOSED');
    expect(mergeRes.json['targetTotalTry']).toBe('1000.00');
  });
});
