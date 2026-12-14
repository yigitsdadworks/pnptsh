/**
 * Wave-8 Sprint 04 — Live PostgreSQL 17.11 Integration Tests (Zero Mocks)
 *
 * Covers:
 * - P0-13 (D5): Migration 039 TKHK 6502 Art. 50 cooling-off triggers on
 *   `promissory_senet_note`, `pay_by_link_intent`, and `hoa_aidat_payment_journal`
 *   (active cooling-off, cooling_off_ends_at IS NULL / missing contract, CAYMA_RESCINDED).
 * - P0-14 (Law 1774 KBS): `addStayOccupant` on CHECKED_IN reservation emits `KBS_GIRIS`
 *   outbox row; `moveRoomAtomic` revokes prior active `credential_media_pass` rows and
 *   emits `KBS_ODA_DEGISIKLIGI` outbox row inside the same transaction.
 * - P1-01..04 (POS Real-Shift Integrity):
 *   - P1-04: POS stamps hotel `current_business_date` (not UTC date) and rejects
 *     non-zero checks with empty `items` (422 `POS_PLU_CODE_REQUIRED`, no `'PLU-FNB-001'` fallback).
 *   - P1-01: `merge-tables` preserves `pos_check_discount` + `pos_kds_ticket_state` onto target check.
 *   - P1-03: POS `CASH` settlement requires an OPEN `cashier_shift_session` (409 `CASHIER_SHIFT_NOT_OPEN`).
 *   - P1-02: `void-or-comp-item`, `apply-discount`, and `transfer-item` reject `SETTLED_*`
 *     checks with 409 `POS_CHECK_ALREADY_CLOSED`.
 */

import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';
import { createPosKdsTerminalServer } from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { resetLivePosKdsStore } from '../../../../apps/pos-kds-terminal/src/screens/PosAndKdsScreens.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const SESSION_HMAC_SECRET = 'wave8-sprint04-pos-session-hmac-secret-32b';

describe('Wave-8 Sprint 04 — D5 Cayma Triggers, Law 1774 KBS & POS Real-Shift Integrity (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);

  const tenantId = `w8s04-${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantId);
  const hotelBusinessDate = '2026-11-05';
  const captainActorId = `cap-w8s04-${crypto.randomUUID().slice(0, 6)}`;
  const managerPin = '842916';

  let sellerVknId = '';
  let profitCenterId = '';
  let staffUserUuid = '';
  let blockId = '';
  let categoryId = '';
  let unit1Id = '';
  let unit2Id = '';

  let posServer: ReturnType<typeof createPosKdsTerminalServer> | null = null;
  let posBaseUrl = '';
  let captainToken = '';

  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];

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
      body: JSON.stringify({ profitCenterId, ...body }),
    });
    const json = (await res.json()) as Record<string, unknown>;
    return { status: res.status, json };
  }

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave7-gate-test-key-not-a-secret-000000000000';
    resetLivePosKdsStore(tenantId);

    blockId = crypto.randomUUID();
    categoryId = crypto.randomUUID();
    unit1Id = crypto.randomUUID();
    unit2Id = crypto.randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantId, hotelBusinessDate);
      sellerVknId = baseline.vknUuid;
      profitCenterId = baseline.profitCenterUuid;
      staffUserUuid = baseline.staffUserUuid;

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W8S04', 'Block W8S04', 'HOTEL_WING', 'KBS-W8S04-01', 'EGM_POLIS')`,
        [blockId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'DLX-W8', 'Deluxe W8', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '8401', 4, 'SEC-4', 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '8402', 4, 'SEC-4', 'VACANT', 'INSPECTED')`,
        [unit1Id, unit2Id, tenantUuid, blockId, categoryId, sellerVknId],
      );

      await client.query(
        `INSERT INTO public.pos_menu_plu_item (
           plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code,
           sale_price_try, tax_type_code, is_alcoholic_beverage, requires_modifier
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, 'W8-KEBAB', 'Adana Kebap', 'GRILL', 400.00, 'KDV_ROOM_FNB', false, false),
           ($4::uuid, $2::uuid, $3::uuid, 'W8-SOUP', 'Mercimek Corbasi', 'HOT_LINE', 200.00, 'KDV_ROOM_FNB', false, false)
         ON CONFLICT (tenant_id, plu_code) DO UPDATE SET
           sale_price_try = EXCLUDED.sale_price_try,
           kds_station_code = EXCLUDED.kds_station_code`,
        [
          toDeterministicUuid(`plu:${tenantUuid}`, 'W8-KEBAB'),
          tenantUuid,
          profitCenterId,
          toDeterministicUuid(`plu:${tenantUuid}`, 'W8-SOUP'),
        ],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: captainActorId,
      displayName: 'Wave8 S04 POS Manager',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: ['VKN_HOTEL_OPCO_01'],
      allowedOutletIds: ['OUTLET_FNB_BAR_01'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04W8S${captainActorId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${captainActorId}`,
      plainPinCode: managerPin,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const nowDate = new Date();
    captainToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: captainActorId,
        staffUserUuid,
        displayName: 'Wave8 S04 POS Manager',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid,
        tenantId,
        stationId: 'POS-W8S04-01',
        allowedVknIds: ['VKN_HOTEL_OPCO_01'],
        allowedOutletIds: ['OUTLET_FNB_BAR_01'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: new Date(nowDate.getTime() + 3600_000).toISOString(),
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
      posServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = posServer.address() as AddressInfo;
    posBaseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (posServer) {
      await new Promise<void>((resolve) => posServer!.close(() => resolve()));
    }
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    await driver.close();
  });

  it('P0-13: Cayma triggers block pay_by_link_intent, hoa_aidat_payment_journal, and promissory_senet_note during cooling-off, NULL/unset window, and CAYMA_RESCINDED', async () => {
    const buyerProfileId = crypto.randomUUID();
    const coolingContractId = crypto.randomUUID();
    const rescindedContractId = crypto.randomUUID();
    const maturedContractId = crypto.randomUUID();
    const missingContractId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', 'Cayma', 'TriggerTest')`,
        [buyerProfileId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at, handwritten_ack_verified
         ) VALUES
           ($1::uuid, $4::uuid, $5::uuid, 'W8-COOL-01', 'KMK_634_DEED_MIN_15D', $6::uuid,
            1, 15, 1, 24, 1, 24, $7::uuid, 200000.00, 'ACTIVE',
            NOW() - INTERVAL '3 days', NOW() + INTERVAL '11 days', true),
           ($2::uuid, $4::uuid, $5::uuid, 'W8-RESC-01', 'KMK_634_DEED_MIN_15D', $6::uuid,
            2, 15, 1, 24, 1, 24, $7::uuid, 200000.00, 'CAYMA_RESCINDED',
            NOW() - INTERVAL '20 days', NOW() - INTERVAL '6 days', true),
           ($3::uuid, $4::uuid, $5::uuid, 'W8-MAT-01', 'KMK_634_DEED_MIN_15D', $6::uuid,
            3, 15, 1, 24, 1, 24, $7::uuid, 200000.00, 'ACTIVE',
            NOW() - INTERVAL '20 days', NOW() - INTERVAL '6 days', true)`,
        [coolingContractId, rescindedContractId, maturedContractId, tenantUuid, sellerVknId, unit1Id, buyerProfileId],
      );
    });

    const insertPayByLink = (contractId: string) =>
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.pay_by_link_intent (
             payment_intent_id, tenant_id, ts_contract_id, owner_profile_id,
             hold_generation_token, amount_requested, currency_code, vpos_gateway_code, expires_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5::uuid, 2500.00, 'TRY', 'IYZICO', NOW() + INTERVAL '1 day'
           )`,
          [crypto.randomUUID(), tenantUuid, contractId, buyerProfileId, crypto.randomUUID()],
        );
      });

    const insertAidatJournal = (contractId: string) =>
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.hoa_aidat_payment_journal (
             payment_id, tenant_id, ts_contract_id, owner_profile_id,
             payment_date, payment_method, paid_amount_try, journal_batch_id
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5::date, 'EFT_IBAN', 1200.00, $6::uuid
           )`,
          [crypto.randomUUID(), tenantUuid, contractId, buyerProfileId, hotelBusinessDate, crypto.randomUUID()],
        );
      });

    const insertSenet = (contractId: string) =>
      driver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.promissory_senet_note (
             senet_id, tenant_id, ts_contract_id, installment_seq_no, total_installments,
             due_date, amount_try, note_legal_form, custody_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 1, 12,
             CURRENT_DATE + 30, 10000.00, 'NAMA_YAZILI_NON_ENDORS', 'IN_VAULT'
           )`,
          [crypto.randomUUID(), tenantUuid, contractId],
        );
      });

    // 1. Active cooling-off window -> rejected on pay_by_link_intent & hoa_aidat_payment_journal
    await expect(insertPayByLink(coolingContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);
    await expect(insertAidatJournal(coolingContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);

    // 2. CAYMA_RESCINDED contract -> rejected on pay_by_link_intent, hoa_aidat_payment_journal, and promissory_senet_note
    await expect(insertPayByLink(rescindedContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);
    await expect(insertAidatJournal(rescindedContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);
    await expect(insertSenet(rescindedContractId)).rejects.toThrow(/TKHK6502_CONTRACT_RESCINDED/);

    // 3. Unset / NULL cooling_off_ends_at (no matching contract row -> v_cooling_off_ends_at IS NULL in BEFORE INSERT)
    await expect(insertPayByLink(missingContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);
    await expect(insertAidatJournal(missingContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_PAYMENT/);
    await expect(insertSenet(missingContractId)).rejects.toThrow(/TKHK6502_COOLING_OFF_NO_DEBT/);

    // 4. Matured ACTIVE contract -> allowed on both pay_by_link_intent and hoa_aidat_payment_journal
    await expect(insertPayByLink(maturedContractId)).resolves.toBeUndefined();
    await expect(insertAidatJournal(maturedContractId)).resolves.toBeUndefined();
  });

  it('P0-14: addStayOccupant on CHECKED_IN reservation emits KBS_GIRIS; moveRoomAtomic revokes keycards & emits KBS_ODA_DEGISIKLIGI', async () => {
    const primaryProfile = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Mehmet',
      lastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '12345678950',
      birthDate: '1985-03-10',
      gender: 'M',
    });

    const reservationId = crypto.randomUUID();
    const folioWindowId = crypto.randomUUID();
    const primaryStayId = crypto.randomUUID();
    const keycardId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, adult_count, child_count,
           board_basis_code, agreed_total_try, payment_guarantee_method, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, 'PNR-W8S04-01', $3::uuid, $4::uuid,
           $5::uuid, 'DIRECT_WEB', $6::date, ($6::date + INTERVAL '3 days')::date, 2, 0,
           'AI', 15000.00, 'CREDIT_CARD', 'CHECKED_IN'
         )`,
        [reservationId, tenantUuid, primaryProfile.profile_id, categoryId, unit1Id, hotelBusinessDate],
      );
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'OCCUPIED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unit1Id],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
           seller_vkn_id, payer_profile_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
        [folioWindowId, tenantUuid, reservationId, sellerVknId, primaryProfile.profile_id],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, ($4::date + INTERVAL '3 days')::date,
           $5::uuid, $6::uuid, $4::date, ($4::date + INTERVAL '3 days')::date,
           490, $7::uuid, 'QUEUED', 'IN_HOUSE'
         )`,
        [primaryStayId, tenantUuid, unit1Id, hotelBusinessDate, reservationId, primaryProfile.profile_id, folioWindowId],
      );
      await client.query(
        `INSERT INTO public.credential_media_pass (
           credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
           media_type, mifare_uid_hex, scope_1_door_status, scope_2_wallet_mode, scope_4_board_code
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
           'MIFARE_CARD', '04A1B2C3D4E5F6', 'ACTIVE', 'ROOM_CHARGE', 'ALL_INCL'
         )`,
        [keycardId, tenantUuid, primaryStayId, primaryProfile.profile_id, folioWindowId],
      );
    });

    // 1. Add accompanying guest while CHECKED_IN -> must emit KBS_GIRIS outbox row
    const added = await resRepo.addStayOccupant(tenantUuid, reservationId, {
      firstName: 'Zeynep',
      lastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '11111111110',
      birthDate: '1988-07-22',
      gender: 'F',
    });

    const addOccOutbox = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ idempotency_key: string; target_system: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT idempotency_key, target_system, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND idempotency_key = $2`,
        [tenantUuid, `KBS-GIRIS-${reservationId}-${added.stay_id}`],
      );
      return r.rows[0] ?? null;
    });
    expect(addOccOutbox).not.toBeNull();
    expect(addOccOutbox!.target_system).toBe('KBS_EGM');
    expect(addOccOutbox!.payload_jsonb['eventType']).toBe('KBS_GIRIS');
    expect(addOccOutbox!.payload_jsonb['stayId']).toBe(added.stay_id);

    // 2. Move room atomically -> must revoke prior active credential_media_pass AND emit KBS_ODA_DEGISIKLIGI
    await resRepo.moveRoomAtomic(tenantUuid, reservationId, unit2Id, {
      reason: 'Guest requested quieter floor',
    });

    const postMoveState = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const cred = await client.query<{ scope_1_door_status: string; revoked_at: string | null }>(
        `SELECT scope_1_door_status, revoked_at::text
           FROM public.credential_media_pass
          WHERE tenant_id = $1::uuid AND credential_id = $2::uuid`,
        [tenantUuid, keycardId],
      );
      const outbox = await client.query<{ idempotency_key: string; target_system: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT idempotency_key, target_system, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND idempotency_key = $2`,
        [tenantUuid, `KBS-ODA-${reservationId}-${unit2Id}-${hotelBusinessDate}`],
      );
      return { cred: cred.rows[0] ?? null, outbox: outbox.rows[0] ?? null };
    });

    expect(postMoveState.cred?.scope_1_door_status).toBe('REVOKED');
    expect(postMoveState.cred?.revoked_at).toBeTruthy();
    expect(postMoveState.outbox).not.toBeNull();
    expect(postMoveState.outbox!.target_system).toBe('KBS_EGM');
    expect(postMoveState.outbox!.payload_jsonb['eventType']).toBe('KBS_ODA_DEGISIKLIGI');
    expect(postMoveState.outbox!.payload_jsonb['fromUnitId']).toBe(unit1Id);
    expect(postMoveState.outbox!.payload_jsonb['toUnitId']).toBe(unit2Id);
  });

  it('P1-01..04: POS stamps hotel business_date, rejects missing PLU fallback, preserves discounts & KDS tickets on merge, enforces open cashier shift for CASH, and rejects closed-check mutations', async () => {
    // P1-04a: Non-zero total with empty items must NOT silently fall back to 'PLU-FNB-001'
    const noPluRes = await postPosJson('/api/pos/open-check', {
      checkId: 'CHK-W8-NOPLU',
      tableCode: 'T-80',
      covers: 2,
      totalTry: '250.00',
      items: [],
    });
    expect(noPluRes).toMatchObject({ status: 422, json: { error: 'POS_PLU_CODE_REQUIRED' } });

    // P1-04b: Open source & target checks -> business_date must equal hotel current_business_date ('2026-11-05')
    const srcCheckId = 'CHK-W8-SRC';
    const tgtCheckId = 'CHK-W8-TGT';
    const openSrc = await postPosJson('/api/pos/open-check', {
      checkId: srcCheckId,
      tableCode: 'T-81',
      covers: 2,
      items: [
        { lineId: 'L-SRC-1', code: 'W8-KEBAB', name: 'Adana Kebap', quantity: 1, unitPriceTry: '400.00' },
      ],
    });
    expect(openSrc.status).toBe(200);

    const openTgt = await postPosJson('/api/pos/open-check', {
      checkId: tgtCheckId,
      tableCode: 'T-82',
      covers: 2,
      items: [
        { lineId: 'L-TGT-1', code: 'W8-SOUP', name: 'Mercimek Corbasi', quantity: 1, unitPriceTry: '200.00' },
      ],
    });
    expect(openTgt.status).toBe(200);

    const srcCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, srcCheckId);
    const tgtCheckUuid = toDeterministicUuid(`pos_check:${tenantUuid}`, tgtCheckId);

    const stampedBd = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{ bd: string }>(
        `SELECT TO_CHAR(business_date, 'YYYY-MM-DD') AS bd
           FROM public.pos_check_header
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, srcCheckUuid],
      );
      return r.rows[0]?.bd;
    });
    expect(stampedBd).toBe(hotelBusinessDate);

    // Apply a 10% check discount on source check (40.00 TRY off 400.00 TRY)
    const discRes = await postPosJson('/api/pos/apply-discount', {
      checkId: srcCheckId,
      discountType: 'PERCENT',
      discountValue: '10',
      reason: 'VIP_WELCOME',
    });
    expect(discRes.status).toBe(200);

    // P1-01: Merge source check into target check -> discounts + KDS tickets must migrate to target check
    const mergeRes = await postPosJson('/api/pos/merge-tables', {
      sourceCheckId: srcCheckId,
      targetCheckId: tgtCheckId,
    });
    expect(mergeRes.status).toBe(200);
    // 200.00 (target) + 400.00 (source) - 40.00 (migrated discount) = 560.00
    expect(mergeRes.json['targetTotalTry']).toBe('560.00');

    const postMergePg = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const srcDisc = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.pos_check_discount
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, srcCheckUuid],
      );
      const tgtDisc = await client.query<{ cnt: number; total_disc: string }>(
        `SELECT COUNT(*)::int AS cnt, COALESCE(SUM(discount_amount_try), 0)::numeric(18,2)::text AS total_disc
           FROM public.pos_check_discount
          WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantUuid, tgtCheckUuid],
      );
      const tgtKds = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.pos_kds_ticket_state k
           JOIN public.pos_check_line l
             ON l.check_line_id = k.check_line_id AND l.tenant_id = k.tenant_id
          WHERE k.tenant_id = $1::uuid
            AND l.pos_check_id = $2::uuid`,
        [tenantUuid, tgtCheckUuid],
      );
      return {
        srcDiscCnt: srcDisc.rows[0]!.cnt,
        tgtDiscCnt: tgtDisc.rows[0]!.cnt,
        tgtDiscTotal: tgtDisc.rows[0]!.total_disc,
        tgtKdsCnt: tgtKds.rows[0]!.cnt,
      };
    });
    expect(postMergePg.srcDiscCnt).toBe(0);
    expect(postMergePg.tgtDiscCnt).toBe(1);
    expect(postMergePg.tgtDiscTotal).toBe('40.00');
    expect(postMergePg.tgtKdsCnt).toBeGreaterThanOrEqual(2);

    // P1-03: CASH settlement without an OPEN cashier_shift_session -> 409 CASHIER_SHIFT_NOT_OPEN
    const cashNoShift = await postPosJson('/api/pos/settle-check', {
      checkId: tgtCheckId,
      paymentMethod: 'CASH',
      tenderType: 'CASH',
    });
    expect(cashNoShift.status).toBe(409);
    expect(cashNoShift.json['error']).toBe('CASHIER_SHIFT_NOT_OPEN');

    // Open a cashier_shift_session for the authenticated cashier, then CASH settle succeeds
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.cashier_shift_session (
           shift_session_id, tenant_id, cashier_user_id, profit_center_id,
           business_date, opening_float_try, shift_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, 1000.00, 'OPEN')`,
        [crypto.randomUUID(), tenantUuid, staffUserUuid, profitCenterId, hotelBusinessDate],
      );
    });

    const cashWithShift = await postPosJson('/api/pos/settle-check', {
      checkId: tgtCheckId,
      paymentMethod: 'CASH',
      tenderType: 'CASH',
    });
    expect(cashWithShift.status).toBe(200);

    // P1-02: Settled check rejects void-or-comp-item, apply-discount, and transfer-item with 409 POS_CHECK_ALREADY_CLOSED
    const voidClosed = await postPosJson('/api/pos/void-or-comp-item', {
      checkId: tgtCheckId,
      lineId: 'L-TGT-1',
      managerPin,
      supervisorActorId: captainActorId,
    });
    expect(voidClosed.status).toBe(409);
    expect(voidClosed.json['error']).toBe('POS_CHECK_ALREADY_CLOSED');

    const discClosed = await postPosJson('/api/pos/apply-discount', {
      checkId: tgtCheckId,
      discountType: 'PERCENT',
      discountValue: '5',
      reason: 'POST_SETTLE_TAMPER',
    });
    expect(discClosed.status).toBe(409);
    expect(discClosed.json['error']).toBe('POS_CHECK_ALREADY_CLOSED');

    const otherCheckId = 'CHK-W8-OTHER';
    await postPosJson('/api/pos/open-check', {
      checkId: otherCheckId,
      tableCode: 'T-83',
      covers: 1,
      items: [{ lineId: 'L-OTH-1', code: 'W8-SOUP', name: 'Mercimek Corbasi', quantity: 1, unitPriceTry: '200.00' }],
    });
    const xferClosed = await postPosJson('/api/pos/transfer-item', {
      sourceCheckId: tgtCheckId,
      targetCheckId: otherCheckId,
      lineId: 'L-TGT-1',
    });
    expect(xferClosed.status).toBe(409);
    expect(xferClosed.json['error']).toBe('POS_CHECK_ALREADY_CLOSED');
  });
});
