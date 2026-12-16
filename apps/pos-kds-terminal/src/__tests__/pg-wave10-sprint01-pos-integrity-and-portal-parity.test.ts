/**
 * Wave-10 Sprint 01 — Live PostgreSQL 17.11 POS Integrity & Portal Parity Tests (P0-07..P0-10)
 *
 * Zero mocks, zero hardcodes, zero skipped tests. Verifies every Sprint 01 deliverable
 * against real PostgreSQL 17.11:
 *  1. P0-07: Server-side TAPDK alcohol compliance from `pos_menu_plu_item.is_alcoholic_beverage`
 *     across ALL `items[]` (minor rejection & DB-backed prohibited zone / unlicensed outlet rejection).
 *  2. P0-07: Closed (`SETTLED_*`) & merged (`MERGED_CLOSED`) check append rejection (`409 POS_CHECK_ALREADY_CLOSED`).
 *  3. P0-08: Strict `tenderType` validation (`422 POS_TENDER_TYPE_REQUIRED`, never default to `ROOM_CHARGE`).
 *  4. P0-08: Snapshot `unit_price_try` preservation on open lines when PLU master price changes.
 *  5. P0-08: Zero `Math.random()` in `apps/pos-kds-terminal/src/index.ts`, `null` / `FISCAL_PENDING`
 *     when ÖKC is offline (D7), and exact line-level `1% / 10% / 20%` KDV splits on room-charge settlements.
 *  6. P0-09: `/api/pos/split-check` subtracts already `'SETTLED'` subchecks from remaining splittable balance.
 *  7. P0-09: `/api/pos/void-or-comp-item` & `/api/pos/transfer-item` cascade ITEM-scoped `pos_check_discount`.
 *  8. P0-09: `/api/pos/z-report/blind-drop` accounts for `pos_check_discount`, tips, and cashier scoping.
 *  9. P0-09: `/api/pos/adisyon-pdf` hydrates directly from PostgreSQL when RAM `store.openChecks` is empty.
 * 10. P0-10: Embedded `:4100` `/api/pos/settle-check` with `subCheckId` settles ONLY that subcheck's
 *     exact balance (never the full parent check total) and rejects already-settled subchecks with `409`.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { StaffIamAuthenticator, Money } from '@panoptesh/kernel';
import { PostgresPoolSqlDriver, toDeterministicUuid } from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import { createPanopteshPortalServer } from '../../../web-enterprise/src/portal-server.js';
import { cardAuthEvidence, startOkcDaemonDouble, type OkcDaemonDouble } from './helpers/okc-daemon-double.js';
import { createPosKdsTerminalServer } from '../pos-kds-server.js';
import { TouchPosTerminalController } from '../index.js';
import { resetLivePosKdsStore } from '../screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_HMAC_SECRET = 'wave10-sprint01-pos-session-hmac-secret-32b';

describe('Wave-10 Sprint 01 — POS Integrity & Portal Parity (P0-07..P0-10)', () => {
  const tenantId = `w10s01pos-${randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const captainActorId = `cap-w10s01-${randomUUID().slice(0, 6)}`;
  const supervisorPin = '4829';

  let driver: PostgresPoolSqlDriver;
  let posServer: ReturnType<typeof createPosKdsTerminalServer>;
  let portalServer: ReturnType<typeof createPanopteshPortalServer>;
  let posBaseUrl = '';
  let portalBaseUrl = '';
  let captainToken = '';
  let portalToken = '';
  let fixtureProfitCenterUuid = '';
  let fixtureStaffUserUuid = '';
  let fixtureVknUuid = '';

  async function postPosJson(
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

  async function postPortalJson(
    reqPath: string,
    body: Record<string, unknown>,
  ): Promise<{ status: number; json: Record<string, unknown> }> {
    const res = await fetch(`${portalBaseUrl}${reqPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${portalToken}`,
      },
      body: JSON.stringify({ tenantId, ...body }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  let okcDouble: OkcDaemonDouble;

  beforeAll(async () => {
    okcDouble = await startOkcDaemonDouble();
    process.env['PANOPTESH_EDGE_LAN_URL'] = okcDouble.url;
    resetLivePosKdsStore(tenantId);
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    const today = new Date().toISOString().slice(0, 10);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, today);
      fixtureStaffUserUuid = baseline.staffUserUuid;
      fixtureProfitCenterUuid = baseline.profitCenterUuid;
      fixtureVknUuid = baseline.vknUuid;

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01'),
                ($1::uuid, 'KDV_STAPLE_1', 1.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [baseline.tenantUuid],
      );

      await client.query(
        `INSERT INTO public.pos_dining_table (
           table_id, tenant_id, profit_center_id, table_number, max_seats, table_state
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'T-101', 6, 'VACANT')
         ON CONFLICT (table_id) DO UPDATE SET table_state = 'VACANT'`,
        [
          toDeterministicUuid(`pos_table:${baseline.tenantUuid}`, 'T-101'),
          baseline.tenantUuid,
          baseline.profitCenterUuid,
        ],
      );

      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, alcohol_regulatory_class, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'W10-RAKI', 'Tekirdag Gold 35cl', 'BAR', 450.00, 'KDV_ALCOHOL_GENERAL', true, 'HIGH_SPIRITS', false),
           ($4::uuid, $2::uuid, $3::uuid, 'W10-STEAK', 'Antrikot Izgara', 'GRILL', 300.00, 'KDV_ROOM_FNB', false, 'NONE', false),
           ($5::uuid, $2::uuid, $3::uuid, 'W10-SNAP', 'Snapshot Special', 'HOT_LINE', 500.00, 'KDV_ROOM_FNB', false, 'NONE', false),
           ($6::uuid, $2::uuid, $3::uuid, 'W10-BREAD', 'Artisan Bread', 'COLD_LINE', 100.00, 'KDV_STAPLE_1', false, 'NONE', false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           sale_price_try = EXCLUDED.sale_price_try,
           tax_type_code = EXCLUDED.tax_type_code,
           is_alcoholic_beverage = EXCLUDED.is_alcoholic_beverage`,
        [
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'W10-RAKI'),
          baseline.tenantUuid,
          baseline.profitCenterUuid,
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'W10-STEAK'),
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'W10-SNAP'),
          toDeterministicUuid(`plu:${baseline.tenantUuid}`, 'W10-BREAD'),
        ],
      );
    });

    // Register supervisor in IAM with PIN for void/discount authorization
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: captainActorId,
      displayName: 'Wave-10 Sprint 01 F&B Captain',
      roleCode: 'FB_OUTLET_CAPTAIN',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${captainActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${captainActorId}`,
      plainPinCode: supervisorPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600 * 1000);
    captainToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: captainActorId,
        staffUserUuid: fixtureStaffUserUuid,
        displayName: 'Wave-10 Sprint 01 F&B Captain',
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

    portalToken = captainToken;

    posServer = createPosKdsTerminalServer({
      tenantId,
      pgDriver: driver,
      sessionHmacSecret: SESSION_HMAC_SECRET,
      terminalId: 'POS-TERM-01',
    });
    await new Promise<void>((resolve) => {
      posServer.listen(0, '127.0.0.1', () => {
        const addr = posServer.address() as AddressInfo;
        posBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: SESSION_HMAC_SECRET,
      tenantId,
    });
    await new Promise<void>((resolve) => {
      portalServer.listen(0, '127.0.0.1', () => {
        const addr = portalServer.address() as AddressInfo;
        portalBaseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  }, 30000);

  afterAll(async () => {
    await okcDouble?.close();
    delete process.env['PANOPTESH_EDGE_LAN_URL'];
    if (posServer) {
      await new Promise<void>((resolve) => posServer.close(() => resolve()));
    }
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer.close(() => resolve()));
    }
    if (driver) {
      await driver.close();
    }
  });

  it('P0-07: enforces TAPDK alcohol compliance from server-side pos_menu_plu_item across items[] and DB outlet policy', async () => {
    // 1. Alcoholic PLU inside items[] WITHOUT top-level alcohol flags + minor guest -> 422 TAPDK_ALCOHOL_GUARD_REJECTED
    const minorCheckId = `CHK-TAPDK-MIN-${randomUUID().slice(0, 6)}`;
    const minorRes = await postPosJson('/api/pos/open-check', {
      checkId: minorCheckId,
      tableCode: 'T-101',
      guestAgeYears: 16,
      items: [{ lineId: 'L-ALC-1', code: 'W10-RAKI', name: 'Soft Drink Alias', quantity: 1 }],
    });
    expect(minorRes.status).toBe(422);
    expect(minorRes.json['error']).toBe('TAPDK_ALCOHOL_GUARD_REJECTED');

    // Verify zero lines persisted in PG
    const minorCount = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, minorCheckId);
      const r = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.pos_check_line WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      return Number(r.rows[0]?.cnt ?? 0);
    });
    expect(minorCount).toBe(0);

    // 2. DB-configured prohibited alcohol zone in admin_policy_toggles blocks adult guest even when body claims licensed
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.admin_policy_toggles (
           tenant_id, policy_code, policy_tier, enforcement_mode, action_payload_jsonb, updated_by_user_id
         ) VALUES ($1::uuid, $2, 'STATUTORY', 'BLOCK_ALCOHOL', $3::jsonb, $4::uuid)
         ON CONFLICT (tenant_id, policy_code) DO UPDATE SET
           enforcement_mode = EXCLUDED.enforcement_mode,
           action_payload_jsonb = EXCLUDED.action_payload_jsonb`,
        [
          tenantUuid,
          `TAPDK_OUTLET_${fixtureProfitCenterUuid}`.slice(0, 64),
          JSON.stringify({ isProhibitedAlcoholZone: true, isTapdkAlcoholLicensed: false }),
          fixtureStaffUserUuid,
        ],
      );
    });

    const zoneCheckId = `CHK-TAPDK-ZONE-${randomUUID().slice(0, 6)}`;
    const zoneRes = await postPosJson('/api/pos/open-check', {
      checkId: zoneCheckId,
      tableCode: 'T-101',
      guestAgeYears: 32,
      // Attempt to bypass DB policy by passing permissive body flags
      isTapdkAlcoholLicensed: true,
      isProhibitedAlcoholZone: false,
      items: [{ lineId: 'L-ALC-2', code: 'W10-RAKI', name: 'Beverage', quantity: 1 }],
    });
    expect(zoneRes.status).toBe(422);
    expect(zoneRes.json['error']).toBe('TAPDK_ALCOHOL_GUARD_REJECTED');

    // Clean up policy toggle for subsequent tests
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `DELETE FROM public.admin_policy_toggles WHERE tenant_id = $1::uuid AND policy_code = $2`,
        [tenantUuid, `TAPDK_OUTLET_${fixtureProfitCenterUuid}`.slice(0, 64)],
      );
    });
  });

  it('P0-07: rejects /api/pos/open-check line appends on SETTLED_* and MERGED_CLOSED checks with 409 POS_CHECK_ALREADY_CLOSED', async () => {
    const checkId = `CHK-CLOSED-${randomUUID().slice(0, 6)}`;
    const openRes = await postPosJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-1', code: 'W10-STEAK', name: 'Antrikot', quantity: 1 }],
    });
    expect(openRes.status).toBe(200);

    const settleRes = await postPosJson('/api/pos/settle-check', {
      checkId,
      tenderType: 'CREDIT_CARD',
      cardAuthorization: cardAuthEvidence('300.00'),
    });
    expect(settleRes.status).toBe(200);

    // Attempt to append a line to the settled check
    const appendRes = await postPosJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-TAMPER', code: 'W10-BREAD', name: 'Tamper Bread', quantity: 1 }],
    });
    expect(appendRes.status).toBe(409);
    expect(appendRes.json['error']).toBe('POS_CHECK_ALREADY_CLOSED');

    // Also verify PG-level rejection when RAM is cleared and check is MERGED_CLOSED
    const mergedCheckId = `CHK-MERGED-${randomUUID().slice(0, 6)}`;
    await postPosJson('/api/pos/open-check', {
      checkId: mergedCheckId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-M1', code: 'W10-BREAD', name: 'Bread', quantity: 1 }],
    });
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, mergedCheckId);
      await client.query(
        `UPDATE public.pos_check_header SET check_status = 'MERGED_CLOSED' WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
    });
    resetLivePosKdsStore(tenantId);
    const mergedAppendRes = await postPosJson('/api/pos/open-check', {
      checkId: mergedCheckId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-M2', code: 'W10-BREAD', name: 'Tamper', quantity: 1 }],
    });
    expect(mergedAppendRes.status).toBe(409);
    expect(mergedAppendRes.json['error']).toBe('POS_CHECK_ALREADY_CLOSED');
  });

  it('P0-08: rejects missing/unrecognized tenderType with 422 POS_TENDER_TYPE_REQUIRED and preserves snapshot unit_price_try', async () => {
    const checkId = `CHK-SNAP-${randomUUID().slice(0, 6)}`;
    const openRes = await postPosJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-SNAP-1', code: 'W10-SNAP', name: 'Snapshot Special', quantity: 1 }],
    });
    expect(openRes.status).toBe(200);

    // Missing tenderType -> 422 POS_TENDER_TYPE_REQUIRED (never defaults to ROOM_CHARGE)
    const missingTenderRes = await postPosJson('/api/pos/settle-check', { checkId });
    expect(missingTenderRes.status).toBe(422);
    expect(missingTenderRes.json['error']).toBe('POS_TENDER_TYPE_REQUIRED');

    // Unrecognized tenderType -> 422 POS_TENDER_TYPE_REQUIRED
    const bogusTenderRes = await postPosJson('/api/pos/settle-check', {
      checkId,
      tenderType: 'UNRECOGNIZED_CRYPTO',
    });
    expect(bogusTenderRes.status).toBe(422);
    expect(bogusTenderRes.json['error']).toBe('POS_TENDER_TYPE_REQUIRED');

    // Mutate PLU master price AFTER ordering: 500.00 -> 999.00
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.pos_menu_plu_item SET sale_price_try = 999.00 WHERE tenant_id = $1::uuid AND plu_code = 'W10-SNAP'`,
        [tenantUuid],
      );
    });

    // Clear RAM so settlement reads strictly from PG
    resetLivePosKdsStore(tenantId);
    const settleRes = await postPosJson('/api/pos/settle-check', {
      checkId,
      tenderType: 'CREDIT_CARD',
      cardAuthorization: cardAuthEvidence('500.00'),
    });
    expect(settleRes.status).toBe(200);
    const settledChk = settleRes.json['check'] as Record<string, unknown>;
    expect(settledChk['totalTry']).toBe('500.00');
  });

  it('P0-08: zero Math.random() in pos-kds-terminal/src/index.ts, exact 1%/10%/20% room-charge KDV splits, and null/FISCAL_PENDING when ÖKC offline', async () => {
    const indexSrc = fs.readFileSync(path.resolve(__dirname, '../index.ts'), 'utf8');
    expect(indexSrc.includes('Math.random')).toBe(false);

    delete process.env['PANOPTESH_EDGE_LAN_URL'];
    const controller = new TouchPosTerminalController('POS-W10-TEST', {
      hmacSecret: SESSION_HMAC_SECRET,
      gmp3Host: '127.0.0.1',
      gmp3Port: 1, // Guaranteed unreachable -> offline ÖKC
    });

    const outlet = {
      outletId: 'MAIN-BAR',
      outletName: 'Main Bar',
      sellerVkn: '1234567890',
      sellerTitle: 'Test Hotel A.S.',
      isTapdkAlcoholLicensed: true,
      isProhibitedAlcoholZone: false,
    };
    const customer = {
      customerType: 'HOTEL_GUEST' as const,
      stayId: 'stay-w10',
      assignedFolioWindowId: 1,
      assignedSellerVkn: '1234567890',
    };

    const line1 = controller.validatePluOrderLine(
      {
        pluId: 'P1',
        code: 'P1',
        name: 'Staple Bread',
        unitPrice: Money.from('101.00', 'TRY'),
        taxCategory: 'STAPLE_RETAIL_1',
        kdvPercent: 1,
        isAlcoholic: false,
        sellerVkn: '1234567890',
        departmentCode: 1,
      },
      1,
      customer,
      outlet,
    );
    const line10 = controller.validatePluOrderLine(
      {
        pluId: 'P10',
        code: 'P10',
        name: 'Steak',
        unitPrice: Money.from('220.00', 'TRY'),
        taxCategory: 'FOOD_NON_ALCOHOLIC_10',
        kdvPercent: 10,
        isAlcoholic: false,
        sellerVkn: '1234567890',
        departmentCode: 2,
      },
      1,
      customer,
      outlet,
    );
    const line20 = controller.validatePluOrderLine(
      {
        pluId: 'P20',
        code: 'P20',
        name: 'Raki',
        unitPrice: Money.from('360.00', 'TRY'),
        taxCategory: 'ALCOHOLIC_BEVERAGE_20',
        kdvPercent: 20,
        isAlcoholic: true,
        sellerVkn: '1234567890',
        departmentCode: 3,
      },
      1,
      customer,
      outlet,
    );

    const roomRes = await controller.settleCheck({
      checkId: 'CHK-MULTI-KDV',
      waiterEmployeeId: captainActorId,
      outlet,
      customer,
      lines: [line1, line10, line20],
      tenders: [{ tenderType: 'ROOM_CHARGE', amount: Money.from('681.00', 'TRY') }],
      isNetworkOnline: true,
    });
    expect(roomRes.fiscalReceipt).toBeNull();
    expect(roomRes.fiscalSyncStatus).toBe('NON_FISCAL_ROOM_TRANSFER');
    expect(roomRes.roomChargeKdvBreakdown).toHaveLength(3);
    const b1 = roomRes.roomChargeKdvBreakdown!.find((b) => b.kdvPercent === 1)!;
    const b10 = roomRes.roomChargeKdvBreakdown!.find((b) => b.kdvPercent === 10)!;
    const b20 = roomRes.roomChargeKdvBreakdown!.find((b) => b.kdvPercent === 20)!;
    expect(b1.net.amount.toFixed(2)).toBe('100.00');
    expect(b1.kdv.amount.toFixed(2)).toBe('1.00');
    expect(b10.net.amount.toFixed(2)).toBe('200.00');
    expect(b10.kdv.amount.toFixed(2)).toBe('20.00');
    expect(b20.net.amount.toFixed(2)).toBe('300.00');
    expect(b20.kdv.amount.toFixed(2)).toBe('60.00');
    expect(roomRes.roomChargeWaterfall?.step7Kdv.amount.toFixed(2)).toBe('81.00');

    // Fiscal tender when ÖKC is unreachable -> fiscalReceipt === null & fiscalSyncStatus === 'FISCAL_PENDING'
    const cardRes = await controller.settleCheck({
      checkId: 'CHK-OFFLINE-OKC',
      waiterEmployeeId: captainActorId,
      outlet,
      customer,
      lines: [line10],
      tenders: [{ tenderType: 'CREDIT_CARD', amount: Money.from('220.00', 'TRY') }],
      isNetworkOnline: true,
    });
    expect(cardRes.fiscalReceipt).toBeNull();
    expect(cardRes.fiscalSyncStatus).toBe('FISCAL_PENDING');
  });

  it('P0-09: /api/pos/split-check subtracts already SETTLED subchecks so paid subchecks are never double-charged', async () => {
    const checkId = `CHK-SPLIT-${randomUUID().slice(0, 6)}`;
    const openRes = await postPosJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-S1', code: 'W10-STEAK', name: 'Antrikot', quantity: 2 }], // 600.00 TRY
    });
    expect(openRes.status).toBe(200);

    // Split 600.00 into 3 equal shares (200.00 each)
    const split1 = await postPosJson('/api/pos/split-check', {
      checkId,
      splitMode: 'EQUAL',
      splitCount: 3,
    });
    expect(split1.status).toBe(200);
    const firstSubs = split1.json['subChecks'] as Array<Record<string, unknown>>;
    expect(firstSubs).toHaveLength(3);
    expect(firstSubs[0]!['amountTry']).toBe('200.00');

    // Settle subcheck 1 (200.00 TRY)
    const settleSub1 = await postPosJson('/api/pos/settle-check', {
      checkId,
      subCheckId: String(firstSubs[0]!['subCheckId']),
      tenderType: 'CREDIT_CARD',
      cardAuthorization: cardAuthEvidence('200.00'),
    });
    expect(settleSub1.status).toBe(200);

    // Re-split the remaining unpaid balance into 2 equal shares -> must be 200.00 + 200.00 (total 400.00), NOT 300.00 + 300.00!
    const split2 = await postPosJson('/api/pos/split-check', {
      checkId,
      splitMode: 'EQUAL',
      splitCount: 2,
    });
    expect(split2.status).toBe(200);
    expect(split2.json['originalTotalTry']).toBe('400.00');
    const secondSubs = split2.json['subChecks'] as Array<Record<string, unknown>>;
    expect(secondSubs).toHaveLength(2);
    expect(secondSubs[0]!['amountTry']).toBe('200.00');
    expect(secondSubs[1]!['amountTry']).toBe('200.00');
  });

  it('P0-09: void-or-comp-item and transfer-item cascade ITEM-scoped pos_check_discount rows', async () => {
    // 1. Void cascades ITEM discount
    const voidCheckId = `CHK-VDISC-${randomUUID().slice(0, 6)}`;
    await postPosJson('/api/pos/open-check', {
      checkId: voidCheckId,
      tableCode: 'T-101',
      items: [
        { lineId: 'L-V1', code: 'W10-STEAK', name: 'Antrikot', quantity: 1 }, // 300
        { lineId: 'L-V2', code: 'W10-BREAD', name: 'Bread', quantity: 1 }, // 100
      ],
    });
    const discVoidRes = await postPosJson('/api/pos/apply-discount', {
      checkId: voidCheckId,
      scope: 'ITEM',
      lineId: 'L-V1',
      discountType: 'FIXED_TRY',
      discountValue: '50.00',
      reason: 'Guest comp',
      managerPin: supervisorPin,
      supervisorActorId: captainActorId,
    });
    expect(discVoidRes.status).toBe(200);

    const voidRes = await postPosJson('/api/pos/void-or-comp-item', {
      checkId: voidCheckId,
      lineId: 'L-V1',
      operation: 'VOID',
      reasonCode: 'GUEST_CHANGED_MIND',
      managerPin: supervisorPin,
      supervisorActorId: captainActorId,
    });
    expect(voidRes.status).toBe(200);
    expect(voidRes.json['newCheckTotalTry']).toBe('100.00');

    const remainingVoidDiscounts = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, voidCheckId);
      const r = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      return Number(r.rows[0]?.cnt ?? 0);
    });
    expect(remainingVoidDiscounts).toBe(0);

    // 2. Transfer moves ITEM discount to target check
    const srcCheckId = `CHK-XSRC-${randomUUID().slice(0, 6)}`;
    const tgtCheckId = `CHK-XTGT-${randomUUID().slice(0, 6)}`;
    await postPosJson('/api/pos/open-check', {
      checkId: srcCheckId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-X1', code: 'W10-STEAK', name: 'Antrikot', quantity: 1 }], // 300
    });
    await postPosJson('/api/pos/open-check', {
      checkId: tgtCheckId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-T1', code: 'W10-BREAD', name: 'Bread', quantity: 1 }], // 100
    });
    const discXferRes = await postPosJson('/api/pos/apply-discount', {
      checkId: srcCheckId,
      scope: 'ITEM',
      lineId: 'L-X1',
      discountType: 'FIXED_TRY',
      discountValue: '60.00',
      reason: 'VIP item discount',
      managerPin: supervisorPin,
      supervisorActorId: captainActorId,
    });
    expect(discXferRes.status).toBe(200);

    const xferRes = await postPosJson('/api/pos/transfer-item', {
      sourceCheckId: srcCheckId,
      targetCheckId: tgtCheckId,
      lineId: 'L-X1',
    });
    expect(xferRes.status).toBe(200);
    // Source should be 0.00, Target should be 100 + 300 - 60 = 340.00
    expect(xferRes.json['sourceTotalTry']).toBe('0.00');
    expect(xferRes.json['targetTotalTry']).toBe('340.00');

    const discCounts = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const srcUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, srcCheckId);
      const tgtUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, tgtCheckId);
      const s = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, srcUuid],
      );
      const t = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.pos_check_discount WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, tgtUuid],
      );
      return { src: Number(s.rows[0]?.cnt ?? 0), tgt: Number(t.rows[0]?.cnt ?? 0) };
    });
    expect(discCounts.src).toBe(0);
    expect(discCounts.tgt).toBe(1);
  });

  it('P0-09: /api/pos/z-report/blind-drop accounts for discounts and tips, and /api/pos/adisyon-pdf hydrates from PG when not in RAM', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const shiftId = randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, cashier_user_id, profit_center_id, business_date, opening_float_try, shift_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 100.00, 'OPEN')`,
        [shiftId, tenantUuid, fixtureStaffUserUuid, fixtureProfitCenterUuid, today],
      );
    });

    const cashCheckId = `CHK-ZREP-${randomUUID().slice(0, 6)}`;
    await postPosJson('/api/pos/open-check', {
      checkId: cashCheckId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-Z1', code: 'W10-STEAK', name: 'Antrikot', quantity: 1 }], // 300.00
    });
    await postPosJson('/api/pos/apply-discount', {
      checkId: cashCheckId,
      scope: 'CHECK',
      discountType: 'FIXED_TRY',
      discountValue: '50.00',
      reason: 'Promo',
      managerPin: supervisorPin,
      supervisorActorId: captainActorId,
    });
    const settleCash = await postPosJson('/api/pos/settle-check', {
      checkId: cashCheckId,
      tenderType: 'CASH',
      tipAmountTry: '25.00',
    });
    expect(settleCash.status).toBe(200);

    // Expected cash = 100.00 opening float + (300.00 - 50.00) + 25.00 tip = 375.00
    const zRes = await postPosJson('/api/pos/z-report/blind-drop', {
      shiftId,
      cashierUserId: fixtureStaffUserUuid,
      filterByShiftWindow: true,
      declaredCashTry: '375.00',
      declaredCardTry: '0.00',
    });
    expect(zRes.status).toBe(200);
    const zReport = zRes.json['zReport'] as Record<string, unknown>;
    expect(zReport['systemExpectedCashTry']).toBe('375.00');
    expect(zReport['cashVarianceTry']).toBe('0.00');

    // Clear RAM completely and fetch /api/pos/adisyon-pdf -> must hydrate from PostgreSQL!
    resetLivePosKdsStore(tenantId);
    const pdfRes = await fetch(`${posBaseUrl}/api/pos/adisyon-pdf?checkId=${encodeURIComponent(cashCheckId)}`, {
      headers: { Authorization: `Bearer ${captainToken}` },
    });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get('content-type')).toContain('application/pdf');
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    expect(pdfBuf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('P0-10: embedded :4100 /api/pos/settle-check with subCheckId settles ONLY that subcheck amount and rejects duplicate with 409', async () => {
    const checkId = `CHK-PORTAL-SUB-${randomUUID().slice(0, 6)}`;
    // Open a 600.00 TRY check and split into 2 equal subchecks (300.00 each)
    const openRes = await postPosJson('/api/pos/open-check', {
      checkId,
      tableCode: 'T-101',
      items: [{ lineId: 'L-P1', code: 'W10-STEAK', name: 'Antrikot', quantity: 2 }], // 600.00 TRY
    });
    expect(openRes.status).toBe(200);

    const splitRes = await postPosJson('/api/pos/split-check', {
      checkId,
      splitMode: 'EQUAL',
      splitCount: 2,
    });
    expect(splitRes.status).toBe(200);
    const subs = splitRes.json['subChecks'] as Array<Record<string, unknown>>;
    const sub1Code = String(subs[0]!['subCheckId']);
    expect(subs[0]!['amountTry']).toBe('300.00');

    // Settle ONLY subcheck 1 via embedded :4100 portal-server
    const portalSettle1 = await postPortalJson('/api/pos/settle-check', {
      checkId,
      subCheckId: sub1Code,
      tenderType: 'CREDIT_CARD',
      cardAuthorization: cardAuthEvidence('300.00'),
    });
    expect(portalSettle1.status).toBe(200);
    const settlement = portalSettle1.json['settlement'] as Record<string, unknown>;
    expect(settlement['totalTaxableGrossTry']).toBe('300.00');
    expect(settlement['grandTotalPaidTry']).toBe('300.00');
    expect(portalSettle1.json['parentCheckClosed']).toBe(false);
    expect(portalSettle1.json['remainingBalanceTry']).toBe('300.00');

    // Verify in PG: parent check is PARTIALLY_SETTLED, subcheck 1 is SETTLED at 300.00
    const pgState = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const posCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, checkId);
      const hdr = await client.query<{ check_status: string; closed_at: Date | null }>(
        `SELECT check_status, closed_at FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, posCheckUuid],
      );
      const sc = await client.query<{ sub_check_status: string; settled_amount_try: string }>(
        `SELECT sub_check_status, settled_amount_try::numeric(18,2)::text FROM public.pos_check_subcheck WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid AND sub_check_code = $3`,
        [tenantUuid, posCheckUuid, sub1Code],
      );
      return { hdr: hdr.rows[0], sc: sc.rows[0] };
    });
    expect(pgState.hdr?.check_status).toBe('PARTIALLY_SETTLED');
    expect(pgState.hdr?.closed_at).toBeNull();
    expect(pgState.sc?.sub_check_status).toBe('SETTLED');
    expect(pgState.sc?.settled_amount_try).toBe('300.00');

    // Re-settling the same subCheckId on :4100 must fail with 409 SUBCHECK_ALREADY_SETTLED
    const dupSettle = await postPortalJson('/api/pos/settle-check', {
      checkId,
      subCheckId: sub1Code,
      tenderType: 'CREDIT_CARD',
      cardAuthorization: cardAuthEvidence('300.00'),
    });
    expect(dupSettle.status).toBe(409);
    expect(dupSettle.json['error']).toBe('SUBCHECK_ALREADY_SETTLED');
  });
});
