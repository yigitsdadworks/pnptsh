/**
 * Wave-2 Sprint 04 — Zero-Mock Live PostgreSQL 17.11 + HTTP Verification Suite
 *
 * Proves every Wave-2 Sprint 04 acceptance criterion against live PostgreSQL (`panoptesh_test`):
 * 1. W2-4.1a: Split check with 20% VAT cocktail (600 TRY) + 10% VAT food (440 TRY):
 *    - Sub-check #1 (CASH) computes exact pro-rata item-weighted VAT (70.00 TRY = 50.00 @ 20% + 20.00 @ 10%),
 *      NOT flat 1.10 (47.27 TRY).
 *    - Sub-check #2 (ROOM_CHARGE) posts balanced double-entry GL legs to `folio_ledger_entry`:
 *      120.01.001 DR 520.00, 600.02.001 CR 450.00, 391.01.010 CR 20.00, 391.01.020 CR 50.00.
 * 2. W2-4.1b: `split-check` on an empty check returns HTTP 422 `EMPTY_CHECK_CANNOT_SPLIT` (no `'1400.00'` fallback).
 * 3. W2-4.2: SSR `/pos` (`/?screen=FNB-01`) renders distinct seats/modifiers/allergies and exact per-line
 *    `data-line-id` without collapsing distinct lines, excludes voided lines from active items, and includes
 *    wired `pos-transfer-table-btn` & `pos-merge-tables-btn` controls + inline JS handlers.
 * 4. W2-4.3: `:4102` Staff PWA `POST /api/staff/create-cmms-ticket` with `severity: 'OOO_BLOCKING'`
 *    resolves real >16-char `"Block · 408"` unit labels without phantom `"U-*"` rows, atomically updates
 *    `physical_unit.hk_condition_status = 'OUT_OF_ORDER'` in PostgreSQL, and rejects unknown >16-char
 *    unit labels with HTTP 404 `UNIT_NOT_FOUND` without fabricating `"U-*"` rows.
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
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';
import { createStaffMobilePwaServer } from '../../../staff-mobile-pwa/src/staff-pwa-server.js';
import { resetLiveStaffMobileStore } from '../../../staff-mobile-pwa/src/screens/StaffMobileScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const SESSION_HMAC_SECRET = 'wave2-sprint04-session-hmac-secret-32bytes';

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

describe('Wave-2 Sprint 04 — :4101 POS Sub-Check VAT & UI + :4102 Phantom Units & CMMS OOO', () => {
  const tenantId = `w2s04-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const supervisorPin = '8426';
  const supervisorActorId = `sup-w2s04-${randomUUID().slice(0, 6)}`;

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let posBaseUrl: string;
  let staffServer: ReturnType<typeof createStaffMobilePwaServer>;
  let staffBaseUrl: string;
  let authToken = '';

  beforeAll(async () => {
    resetLivePosKdsStore(tenantId);
    resetLiveStaffMobileStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });

    let fixtureStaffUserUuid = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: supervisorActorId,
      displayName: 'Wave2 Sprint 04 Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04C1D2E3${supervisorActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${supervisorActorId}`,
      plainPinCode: supervisorPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    authToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: supervisorActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave2 Sprint 04 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W2S04',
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
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      gmp3Transport: {
        sendTlvFrameAndAwaitAck: async () => ({ acked: true, rawResponseHex: '06' }),
      },
    });
    await new Promise<void>((resolve) => posServer.listen(0, '127.0.0.1', () => resolve()));
    posBaseUrl = `http://127.0.0.1:${(posServer.address() as AddressInfo).port}`;

    staffServer = createStaffMobilePwaServer({
      tenantId,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
    });
    await new Promise<void>((resolve) => staffServer.listen(0, '127.0.0.1', () => resolve()));
    staffBaseUrl = `http://127.0.0.1:${(staffServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    if (posServer) await new Promise<void>((resolve) => posServer.close(() => resolve()));
    if (staffServer) await new Promise<void>((resolve) => staffServer.close(() => resolve()));
    if (driver) await driver.close();
  });

  it('W2-4.1a: Split sub-check with 20% VAT cocktail (600 TRY) + 10% VAT food (440 TRY) computes exact weighted VAT and posts 600.02.001 + 391.01.xxx GL legs', async () => {
    // Seed real CHECKED_IN room + folio window for sub-check #2 Room Charge
    const roomNo = `6${Math.floor(10 + Math.random() * 89)}`;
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
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 6, 'SEC-6', $6::uuid, 'OCCUPIED', 'INSPECTED')`,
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

      // Seed PLU master items explicitly (W7-05.1: order entry never creates PLUs)
      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'PLU-COCKTAIL-20', 'Signature Martini Cocktail', 'BAR', 600.00, 'KDV_ALCOHOL_GENERAL', true, false),
           ($4::uuid, $2::uuid, $3::uuid, 'PLU-FOOD-10', 'Termal Levrek Izgara', 'HOT_LINE', 440.00, 'KDV_ROOM_FNB', false, false),
           ($5::uuid, $2::uuid, $3::uuid, 'PLU-STEAK', 'Izgara Bonfile', 'GRILL', 750.00, 'KDV_ROOM_FNB', false, false),
           ($6::uuid, $2::uuid, $3::uuid, 'PLU-SOUP', 'Ezogelin Corba', 'HOT_LINE', 150.00, 'KDV_ROOM_FNB', false, false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           sale_price_try = EXCLUDED.sale_price_try,
           tax_type_code = EXCLUDED.tax_type_code,
           kds_station_code = EXCLUDED.kds_station_code`,
        [
          toDeterministicUuid(`plu:${tenantUuid}`, 'PLU-COCKTAIL-20'),
          tenantUuid,
          baseline.profitCenterUuid,
          toDeterministicUuid(`plu:${tenantUuid}`, 'PLU-FOOD-10'),
          toDeterministicUuid(`plu:${tenantUuid}`, 'PLU-STEAK'),
          toDeterministicUuid(`plu:${tenantUuid}`, 'PLU-SOUP'),
        ],
      );
    });

    const checkId = `CHK-VAT-${randomUUID().slice(0, 6)}`;
    const openRes = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId,
        tableCode: 'T-41',
        covers: 2,
        items: [
          {
            lineId: 'VAT-ALC-1',
            code: 'PLU-COCKTAIL-20',
            name: 'Signature Martini Cocktail',
            quantity: 1,
            unitPriceTry: '600.00',
            grossTry: '600.00 TRY',
            kdvPercent: 20,
          },
          {
            lineId: 'VAT-FOOD-1',
            code: 'PLU-FOOD-10',
            name: 'Termal Levrek Izgara',
            quantity: 1,
            unitPriceTry: '440.00',
            grossTry: '440.00 TRY',
            kdvPercent: 10,
          },
        ],
      },
      authToken,
    );
    expect(openRes.status).toBe(200);

    // Split 2-way equally: 520.00 + 520.00
    const splitRes = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      {
        checkId,
        splitMode: 'EQUAL_N_WAYS',
        splitCount: 2,
      },
      authToken,
    );
    expect(splitRes.status).toBe(200);
    const subChecks = splitRes.json['subChecks'] as Array<{ subCheckId: string; amountTry: string }>;
    expect(subChecks).toHaveLength(2);
    expect(subChecks[0]!.amountTry).toBe('520.00');
    expect(subChecks[1]!.amountTry).toBe('520.00');

    // Settle Sub-Check #1 via CASH -> exact weighted VAT:
    // 20% bucket = 520 * (600/1040) = 300.00 -> net 250.00, KDV 50.00
    // 10% bucket = 520 * (440/1040) = 220.00 -> net 200.00, KDV 20.00
    // Total KDV = 70.00 (NOT 47.27 from flat 1.10!)
    const settle1 = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId,
        subCheckId: subChecks[0]!.subCheckId,
        tenderType: 'CASH',
      },
      authToken,
    );
    expect(settle1.status).toBe(200);
    const s1Summary = settle1.json['settlement'] as {
      totalTaxableGrossTry: string;
      totalKdvTry: string;
      kdvBreakdown: Array<{ kdvPercent: number; grossTry: string; netTry: string; kdvTry: string; vatGlAccountCode: string }>;
    };
    expect(s1Summary.totalTaxableGrossTry).toBe('520.00');
    expect(s1Summary.totalKdvTry).toBe('70.00');
    expect(s1Summary.kdvBreakdown).toEqual([
      { kdvPercent: 10, grossTry: '220.00', netTry: '200.00', kdvTry: '20.00', vatGlAccountCode: '391.01.010' },
      { kdvPercent: 20, grossTry: '300.00', netTry: '250.00', kdvTry: '50.00', vatGlAccountCode: '391.01.020' },
    ]);

    // Settle Sub-Check #2 via ROOM_CHARGE -> verify exact GL legs in PostgreSQL folio_ledger_entry
    const settle2 = await postJson(
      posBaseUrl,
      '/api/pos/settle-check',
      {
        checkId,
        subCheckId: subChecks[1]!.subCheckId,
        tenderType: 'ROOM_CHARGE',
        roomNumber: roomNo,
      },
      authToken,
    );
    expect(settle2.status).toBe(200);
    expect(settle2.json['parentCheckClosed']).toBe(true);

    const glSummary = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        dr: string;
        cr: string;
      }>(
        `SELECT logo_gl_account_code,
                SUM(debit_amount_try)::numeric(18,2)::text AS dr,
                SUM(credit_amount_try)::numeric(18,2)::text AS cr
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND folio_window_id = $2::uuid
          GROUP BY logo_gl_account_code
          ORDER BY logo_gl_account_code`,
        [tenantUuid, folioWindowId],
      );
      return new Map(r.rows.map((row) => [row.logo_gl_account_code, { dr: row.dr, cr: row.cr }]));
    });

    expect(glSummary.get('120.01.001')).toEqual({ dr: '520.00', cr: '0.00' });
    expect(glSummary.get('600.02.001')).toEqual({ dr: '0.00', cr: '450.00' });
    expect(glSummary.get('391.01.010')).toEqual({ dr: '0.00', cr: '20.00' });
    expect(glSummary.get('391.01.020')).toEqual({ dr: '0.00', cr: '50.00' });
  });

  it('W2-4.1b: split-check on an empty check returns HTTP 422 EMPTY_CHECK_CANNOT_SPLIT (no 1400.00 fallback)', async () => {
    const emptyCheckId = `CHK-EMPTY-${randomUUID().slice(0, 6)}`;
    const openEmpty = await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: emptyCheckId,
        tableCode: 'T-42',
        covers: 2,
        items: [],
      },
      authToken,
    );
    expect(openEmpty.status).toBe(200);

    const splitEmpty = await postJson(
      posBaseUrl,
      '/api/pos/split-check',
      {
        checkId: emptyCheckId,
        splitMode: 'EQUAL_N_WAYS',
        splitCount: 2,
      },
      authToken,
    );
    expect(splitEmpty.status).toBe(422);
    expect(splitEmpty.json['ok']).toBe(false);
    expect(splitEmpty.json['error']).toBe('EMPTY_CHECK_CANNOT_SPLIT');
  });

  it('W2-4.2: SSR /pos renders ungrouped per-line data-line-id/modifiers/allergies, excludes voided lines from active items, and wires floor transfer/merge controls', async () => {
    resetLivePosKdsStore(tenantId);
    const uiCheckId = `CHK-UI-${randomUUID().slice(0, 6)}`;
    await postJson(
      posBaseUrl,
      '/api/pos/open-check',
      {
        checkId: uiCheckId,
        tableCode: 'T-50',
        covers: 3,
        items: [
          {
            lineId: 'LN-STEAK-1',
            code: 'PLU-STEAK',
            name: 'Izgara Bonfile',
            quantity: 1,
            unitPriceTry: '750.00',
            grossTry: '750.00 TRY',
            kdvPercent: 10,
            seatNumber: 1,
            courseNumber: 2,
            modifiers: ['MEDIUM_RARE'],
            allergyNotes: 'PEANUT ALLERGY',
          },
          {
            lineId: 'LN-STEAK-2',
            code: 'PLU-STEAK',
            name: 'Izgara Bonfile',
            quantity: 1,
            unitPriceTry: '750.00',
            grossTry: '750.00 TRY',
            kdvPercent: 10,
            seatNumber: 2,
            courseNumber: 2,
            modifiers: ['WELL_DONE'],
          },
          {
            lineId: 'LN-VOIDED-3',
            code: 'PLU-SOUP',
            name: 'Ezogelin Corba',
            quantity: 1,
            unitPriceTry: '150.00',
            grossTry: '150.00 TRY',
            kdvPercent: 10,
            seatNumber: 3,
            courseNumber: 1,
          },
        ],
      },
      authToken,
    );

    // Void LN-VOIDED-3 with valid supervisor PIN
    const voidRes = await postJson(
      posBaseUrl,
      '/api/pos/void-or-comp-item',
      {
        checkId: uiCheckId,
        lineId: 'LN-VOIDED-3',
        managerPin: supervisorPin,
        managerActorId: supervisorActorId,
        reasonCode: 'GUEST_CHANGED_MIND',
      },
      authToken,
    );
    expect(voidRes.status).toBe(200);

    // Fetch SSR HTML of Touch POS screen for uiCheckId
    const htmlRes = await fetch(`${posBaseUrl}/pos?checkId=${encodeURIComponent(uiCheckId)}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();

    // Distinct per-line Void buttons with exact lineIds (NOT collapsed onto first lineId)
    expect(html).toContain('data-testid="pos-void-line-btn-LN-STEAK-1"');
    expect(html).toContain('data-line-id="LN-STEAK-1"');
    expect(html).toContain('data-testid="pos-void-line-btn-LN-STEAK-2"');
    expect(html).toContain('data-line-id="LN-STEAK-2"');

    // Distinct seats, modifiers, and allergy badges visible
    expect(html).toContain('Seat 1');
    expect(html).toContain('Seat 2');
    expect(html).toContain('MEDIUM_RARE');
    expect(html).toContain('WELL_DONE');
    expect(html).toContain('PEANUT ALLERGY');

    // Voided line is excluded from active voidable rows and placed only in collapsed audit details
    expect(html).not.toContain('data-testid="pos-void-line-btn-LN-VOIDED-3"');
    expect(html).toContain('data-testid="pos-voided-lines-audit"');
    expect(html).toContain('data-testid="pos-voided-line-LN-VOIDED-3"');

    // Manager Void button initialized with active lineId (not empty "")
    expect(html).toMatch(/data-testid="pos-manager-void-btn"[^>]*data-line-id="LN-STEAK-1"/);

    // Floor transfer & merge buttons and inline JS endpoints wired
    expect(html).toContain('data-testid="pos-transfer-table-btn"');
    expect(html).toContain('data-testid="pos-merge-tables-btn"');
    expect(html).toContain('data-testid="pos-transfer-target-table-input"');
    expect(html).toContain('data-testid="pos-merge-target-check-select"');
    expect(html).toContain('/api/pos/transfer-table');
    expect(html).toContain('/api/pos/merge-tables');
  });

  it('W2-4.3: :4102 Staff PWA CMMS OOO_BLOCKING updates physical_unit.hk_condition_status = OUT_OF_ORDER and rejects unknown >16-char labels with 404 without creating phantom U-* rows', async () => {
    const realUnitId = randomUUID();
    const realRoomNo = '408';

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, new Date().toISOString().slice(0, 10));
      const unitInfo = await client.query<{ block_id: string; category_id: string }>(
        `SELECT block_id::text, category_id::text FROM public.physical_unit WHERE tenant_id = $1::uuid LIMIT 1`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 4, 'SEC-4', $6::uuid, 'VACANT', 'INSPECTED')`,
        [realUnitId, tenantUuid, baseline.vknUuid, realRoomNo, unitInfo.rows[0]!.block_id, unitInfo.rows[0]!.category_id],
      );
    });

    // 1. Unknown >16-char unit label MUST return 404 UNIT_NOT_FOUND and NOT create phantom "U-*" unit
    const unknownRes = await postJson(
      staffBaseUrl,
      '/api/staff/create-cmms-ticket',
      {
        roomNumber: 'Nonexistent Presidential Thermal Suite 9999',
        defectCategory: 'HVAC_GEOTHERMAL',
        severity: 'OOO_BLOCKING',
        description: 'Phantom room test',
      },
      authToken,
    );
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.json['ok']).toBe(false);
    expect(unknownRes.json['error']).toBe('UNIT_NOT_FOUND');

    // 2. Valid >16-char formatted label "Main Thermal Wing · 408" resolves real room 408 and sets OUT_OF_ORDER
    const oooRes = await postJson(
      staffBaseUrl,
      '/api/staff/create-cmms-ticket',
      {
        roomNumber: 'Main Thermal Wing · 408',
        defectCategory: 'PLUMBING_THERMAL',
        severity: 'OOO_BLOCKING',
        description: 'Thermal valve leak blocking room sale',
      },
      authToken,
    );
    expect(oooRes.status).toBe(200);
    expect(oooRes.json['ok']).toBe(true);
    expect(oooRes.json['unitId']).toBe(realUnitId);
    expect(oooRes.json['roomNumber']).toBe('408');

    // Verify in live PostgreSQL: room 408 is OUT_OF_ORDER and ZERO phantom "U-*" rows exist
    const pgCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const uRes = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, realUnitId],
      );
      const phantomRes = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_number LIKE 'U-%'`,
        [tenantUuid],
      );
      const woRes = await client.query<{ hold_classification: string; unit_id: string }>(
        `SELECT hold_classification, unit_id::text FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, realUnitId],
      );
      return {
        hkStatus: uRes.rows[0]?.hk_condition_status,
        phantomCount: Number(phantomRes.rows[0]?.cnt ?? '0'),
        workOrders: woRes.rows,
      };
    });

    expect(pgCheck.hkStatus).toBe('OUT_OF_ORDER');
    expect(pgCheck.phantomCount).toBe(0);
    expect(pgCheck.workOrders.length).toBeGreaterThanOrEqual(1);
    expect(pgCheck.workOrders[0]?.hold_classification).toBe('OOO');
  });
});
