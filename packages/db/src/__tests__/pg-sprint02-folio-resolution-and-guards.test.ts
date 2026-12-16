import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  FolioResolutionError,
  PostgresPoolSqlDriver,
  insertBalancedFolioDoubleEntryTx,
  insertTaxedRevenuePostingTx,
  resolveActiveFolioWindowByRoomOrReservation,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 02 — Live PostgreSQL 17.11 Canonical Folio Resolution & DB Guards', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `s02_db_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID(); // CHECKED_IN
  const unit102Id = crypto.randomUUID(); // VACANT
  const unit103Id = crypto.randomUUID(); // CHECKED_IN with no_post_flag = TRUE
  const unit104Id = crypto.randomUUID(); // CONFIRMED (not checked in)
  const profileId = crypto.randomUUID();

  const res101Id = crypto.randomUUID();
  const res103Id = crypto.randomUUID();
  const res104Id = crypto.randomUUID();
  const stay101Id = crypto.randomUUID();
  const win101W2Id = crypto.randomUUID();
  const closedWinId = crypto.randomUUID();
  const wristbandHex = `WB${suf.toUpperCase()}01`;

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S02_${suf}`, `Sprint02 Thermal Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint02 Resort AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `77${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing S02', 'HOTEL_WING')`,
        [blockId, tenantId, `B02_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal', 2, 2)`,
        [categoryId, tenantId, `C02_${suf}`],
      );
      for (const [uId, uNo, foStatus] of [
        [unit101Id, '101', 'OCCUPIED'],
        [unit102Id, '102', 'VACANT'],
        [unit103Id, '103', 'OCCUPIED'],
        [unit104Id, '104', 'RESERVED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, $6, 'INSPECTED')`,
          [uId, tenantId, uNo, blockId, categoryId, foStatus],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TCKN', $3, 'TR', 'Deniz', 'Yilmaz')`,
        [profileId, tenantId, `22${String(Date.now()).slice(-9)}`],
      );

      // Res 101: CHECKED_IN
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 3), 'CHECKED_IN', FALSE)`,
        [res101Id, tenantId, `PNR101-${suf}`, profileId, categoryId, unit101Id, businessDate],
      );
      // Res 103: CHECKED_IN with no_post_flag = TRUE
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 3), 'CHECKED_IN', TRUE)`,
        [res103Id, tenantId, `PNR103-${suf}`, profileId, categoryId, unit103Id, businessDate],
      );
      // Res 104: CONFIRMED (not checked in)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, no_post_flag)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 3), 'CONFIRMED', FALSE)`,
        [res104Id, tenantId, `PNR104-${suf}`, profileId, categoryId, unit104Id, businessDate],
      );

      // W2 for Res 101 + routing rule for FNB -> W2
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2, 'INCIDENTALS', $4::uuid, $5::uuid, 'OPEN')`,
        [win101W2Id, tenantId, res101Id, vknId, profileId],
      );
      await client.query(
        `INSERT INTO public.folio_routing_rule
           (tenant_id, reservation_id, trx_code_pattern, target_folio_window_id, target_seller_vkn_id, split_percentage)
         VALUES ($1::uuid, $2::uuid, 'POS_ROOM_*', $3::uuid, $4::uuid, 100.00)`,
        [tenantId, res101Id, win101W2Id, vknId],
      );

      // Stay + Wristband for Res 101
      await client.query(
        `INSERT INTO public.reservation_stay_occupant
           (stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date, reservation_id, profile_id,
            sharer_arrival_date, sharer_departure_date, completed_months_at_ref, target_folio_window_id, occupant_status, business_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, ($5::date + 3), $6::uuid, $7::uuid,
                 $5::date, ($5::date + 3), 360, $8::uuid, 'IN_HOUSE', $5::date)`,
        [stay101Id, tenantId, vknId, unit101Id, businessDate, res101Id, profileId, win101W2Id],
      );
      await client.query(
        `INSERT INTO public.credential_media_pass
           (tenant_id, stay_id, holder_profile_id, target_folio_window_id, media_type, mifare_uid_hex,
            kale_key_seq_counter, scope_1_door_status, scope_2_wallet_mode, scope_4_board_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'RFID_WRISTBAND', $5, 1, 'ACTIVE', 'FOLIO_CHARGING_ENABLED', 'AI')`,
        [tenantId, stay101Id, profileId, win101W2Id, wristbandHex],
      );

      // Closed W3 on Res 101 for closed-window guard test
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 3, 'SPA_CLINIC', $4::uuid, $5::uuid, 'CLOSED')`,
        [closedWinId, tenantId, res101Id, vknId, profileId],
      );
    });
  });

  afterAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  it('resolves CHECKED_IN room 101, honors W1-W8 folio_routing_rule, and resolves active wristband UID', async () => {
    await driver.withTenantTransaction(tenantId, async (tx) => {
      // 1. Default W1 resolution creates real W1 window for Res 101 (never FOL-DEFAULT-W1)
      const w1 = await resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        unitNumber: '101',
        departmentCode: 'MINIBAR',
        trxCode: 'MINIBAR_AR',
        sellerVknId: vknId,
      });
      expect(w1.reservationId).toBe(res101Id);
      expect(w1.windowNumber).toBe(1);
      expect(w1.folioWindowId).not.toBe(toDeterministicUuid(`folio_win:${tenantId}`, 'FOL-DEFAULT-W1'));

      // 2. Routing rule POS_ROOM_* routes to W2
      const w2 = await resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        unitNumber: '101',
        departmentCode: 'FNB',
        trxCode: 'POS_ROOM_CHARGE',
        sellerVknId: vknId,
      });
      expect(w2.reservationId).toBe(res101Id);
      expect(w2.folioWindowId).toBe(win101W2Id);
      expect(w2.windowNumber).toBe(2);

      // 3. Wristband UID resolution resolves to Res 101
      const viaWristband = await resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        wristbandUid: wristbandHex,
        trxCode: 'POS_ROOM_CHARGE',
        sellerVknId: vknId,
      });
      expect(viaWristband.reservationId).toBe(res101Id);
      expect(viaWristband.stayId).toBe(stay101Id);
      expect(viaWristband.folioWindowId).toBe(win101W2Id);
    });
  });

  it('rejects VACANT room, CONFIRMED reservation, no_post_flag=TRUE reservation, and CLOSED folio window with 422', async () => {
    await driver.withTenantTransaction(tenantId, async (tx) => {
      await expect(
        resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, { unitNumber: '102' }),
      ).rejects.toMatchObject({ statusCode: 422, code: 'ROOM_NOT_OCCUPIED_OR_NO_POST' });

      await expect(
        resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, { reservationId: res104Id }),
      ).rejects.toMatchObject({ statusCode: 422, code: 'ROOM_NOT_OCCUPIED_OR_NO_POST' });

      await expect(
        resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, { unitNumber: '103' }),
      ).rejects.toMatchObject({ statusCode: 422, code: 'ROOM_NOT_OCCUPIED_OR_NO_POST' });

      await expect(
        resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
          unitNumber: '101',
          defaultWindowNumber: 3,
        }),
      ).rejects.toMatchObject({ statusCode: 422, code: 'FOLIO_WINDOW_CLOSED' });
    });
  });

  it('enforces DB trigger trg_folio_ledger_open_window_guard & blocks FOL-DEFAULT-W1 in insertBalancedFolioDoubleEntryTx', async () => {
    // 1. Runtime guard rejects baseline.folioWindowUuid (FOL-DEFAULT-W1)
    await driver.withTenantTransaction(tenantId, async (tx) => {
      const baseline = await seedSisterAppBaselineFixtureTx(tx, tenantKey, businessDate);
      await expect(
        insertBalancedFolioDoubleEntryTx(tx, baseline, {
          folioWindowId: baseline.folioWindowUuid,
          businessDate,
          netAmountTry: '100.00',
          kdvRatePct: 10,
          kdvAmountTry: '10.00',
          grossAmountTry: '110.00',
          debitLeg: {
            trxCode: 'POS_ROOM_CHARGE',
            usaliScheduleCode: 'SCH-AR-GUEST',
            logoGlAccountCode: '120.01.001',
            transactionGroup: 'RECEIVABLE',
            isRevenue: false,
          },
          creditLeg: {
            trxCode: 'FNB_POS_REV',
            usaliScheduleCode: 'SCH-02-FNB',
            logoGlAccountCode: '600.02.001',
            transactionGroup: 'FNB_REVENUE',
            isRevenue: true,
          },
        }),
      ).rejects.toThrow(/FOLIO_WINDOW_ID_REQUIRED/);
    });

    // 2. DB trigger rejects direct SQL insert onto CLOSED folio window
    await expect(
      driver.withTenantTransaction(tenantId, async (tx) => {
        const baseline = await seedSisterAppBaselineFixtureTx(tx, tenantKey, businessDate);
        await insertTaxedRevenuePostingTx(tx, baseline, {
          folioWindowId: closedWinId,
          sellerVknId: vknId,
          businessDate,
          netAmountTry: '100.00',
          kdvRatePct: 10,
          kdvAmountTry: '10.00',
          grossAmountTry: '110.00',
          referenceNo: 'W19-GUARD-REF',
          sourceApp: 'TEST_GUARD',
          sourceRef: `W19-GUARD-${crypto.randomUUID()}`,
          debitLeg: {
            trxCode: 'POS_ROOM_CHARGE',
            usaliScheduleCode: 'SCH-AR-GUEST',
            logoGlAccountCode: '120.01.001',
            transactionGroup: 'RECEIVABLE',
            isRevenue: false,
          },
          revenueLeg: {
            trxCode: 'FNB_POS_REV',
            usaliScheduleCode: 'SCH-02-FNB',
            logoGlAccountCode: '600.02.001',
            transactionGroup: 'FNB_REVENUE',
            isRevenue: true,
          },
        });
      }),
    ).rejects.toThrow(/FOLIO_WINDOW_CLOSED/);

    // 3. DB trigger rejects direct SQL POS_ROOM_CHARGE onto no_post_flag = TRUE reservation
    const res103WinId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (tx) => {
      await tx.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
        [res103WinId, tenantId, res103Id, vknId, profileId],
      );
    });
    await expect(
      driver.withTenantTransaction(tenantId, async (tx) => {
        const baseline = await seedSisterAppBaselineFixtureTx(tx, tenantKey, businessDate);
        await insertTaxedRevenuePostingTx(tx, baseline, {
          folioWindowId: res103WinId,
          sellerVknId: vknId,
          businessDate,
          netAmountTry: '100.00',
          kdvRatePct: 10,
          kdvAmountTry: '10.00',
          grossAmountTry: '110.00',
          referenceNo: 'W19-GUARD-REF',
          sourceApp: 'TEST_GUARD',
          sourceRef: `W19-GUARD-${crypto.randomUUID()}`,
          debitLeg: {
            trxCode: 'POS_ROOM_CHARGE',
            usaliScheduleCode: 'SCH-AR-GUEST',
            logoGlAccountCode: '120.01.001',
            transactionGroup: 'RECEIVABLE',
            isRevenue: false,
          },
          revenueLeg: {
            trxCode: 'FNB_POS_REV',
            usaliScheduleCode: 'SCH-02-FNB',
            logoGlAccountCode: '600.02.001',
            transactionGroup: 'FNB_REVENUE',
            isRevenue: true,
          },
        });
      }),
    ).rejects.toThrow(/ROOM_NOT_OCCUPIED_OR_NO_POST/);

    // Verify Res 101 balance is still 0.00 (no leaked charges)
    const bal = await folioRepo.getReservationBalanceTry(tenantId, res101Id);
    expect(bal).toBe('0.00');
  });
});
