import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaffIamAuthenticator } from '@panoptesh/kernel';
import {
  KaleCardEncoder,
  type DesfireEv3ApduSequence,
  type KaleKeycardPayload,
  type PcscSmartCardTransport,
  type PcscTransmitResult,
} from '../../../../apps/station-usb-bridge/src/index.js';
import { runElektraCutoverCliAsync } from '../../../../tools/elektra-cutover-cli/src/index.js';
import { createPosKdsTerminalServer } from '../../../../apps/pos-kds-terminal/src/pos-kds-server.js';
import { resetLivePosKdsStore } from '../../../../apps/pos-kds-terminal/src/screens/PosAndKdsScreens.js';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  computeIdentityDocBlindIndex,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_KALE_MASTER_KEY_HEX = '0123456789abcdef0123456789abcdef';
const TEST_SESSION_HMAC_SECRET = 'wave12-sprint01-pos-kds-session-secret-0000000000';

class TestPcscCardTransport implements PcscSmartCardTransport {
  public readonly transmittedPayloads: KaleKeycardPayload[] = [];
  isReaderConnected(): boolean {
    return true;
  }
  async transmitApduSequence(
    _apdu: DesfireEv3ApduSequence,
    payload: KaleKeycardPayload,
  ): Promise<PcscTransmitResult> {
    this.transmittedPayloads.push(payload);
    return {
      sw1: 0x90,
      sw2: 0x00,
      readerName: 'ACR122U-WAVE12-TEST',
      atrHex: '3B8F8001804F0CA000000306030001000000006A',
    };
  }
}

describe('Wave-12 Sprint 01 — Kale PG Key Sequence, Elektra PG Loader & Real-Shift Parity (P1-04, P1-05, P1-08)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantSlug = `w12-s01-${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantId.slice(0, 8);
  const startDate = '2026-09-01';
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const pluId = crypto.randomUUID();
  const diningTableId = toDeterministicUuid(`pos_table:${tenantId}`, 'T-W12');

  // Units:
  // unitKale: P1-04 Kale encoder test
  // unitStayover: P1-08a stayover CHECKED_IN room (departure > nextBusinessDate)
  // unitDueOut: P1-08a departing room (departure == nextBusinessDate, NOT stayover)
  // unitNoShow: P1-08b CONFIRMED unarrived room for EOD No-Show sweep
  const unitKale = crypto.randomUUID();
  const unitStayover = crypto.randomUUID();
  const unitDueOut = crypto.randomUUID();
  const unitNoShow = crypto.randomUUID();

  const kaleResId = crypto.randomUUID();
  const kaleFwId = crypto.randomUUID();
  const kaleStayId = crypto.randomUUID();

  const stayoverResId = crypto.randomUUID();
  const stayoverFwId = crypto.randomUUID();
  const dueOutResId = crypto.randomUUID();
  const dueOutFwId = crypto.randomUUID();
  const noShowResId = crypto.randomUUID();

  let tmpDir: string;

  beforeAll(async () => {
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
        'wave7-gate-test-key-not-a-secret-000000000000';
    }
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wave12-s01-elektra-'));

    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);

      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `W12_${suf}`, `Wave12 Sprint01 Resort ${suf}`, startDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave12 Hotel Operator AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `94${String(crypto.randomInt(10_000_000, 99_999_999))}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave12 Main Block', 'HOTEL_WING')`,
        [blockId, tenantId, `BW12_${suf}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, 'DLX_THERMAL', 'Deluxe Thermal W12', 3, 2)`,
        [categoryId, tenantId],
      );

      // Seed physical units
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, kale_lock_door_addr, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $5::uuid, $6::uuid, '1201', $7::uuid, 1, 'SEC-12', $8::uuid, 'W12-A-1201', 'OCCUPIED', 'INSPECTED'),
           ($2::uuid, $5::uuid, $6::uuid, '1202', $7::uuid, 1, 'SEC-12', $8::uuid, 'W12-A-1202', 'OCCUPIED', 'INSPECTED'),
           ($3::uuid, $5::uuid, $6::uuid, '1203', $7::uuid, 1, 'SEC-12', $8::uuid, 'W12-A-1203', 'VACANT', 'INSPECTED'),
           ($4::uuid, $5::uuid, $6::uuid, '1204', $7::uuid, 1, 'SEC-12', $8::uuid, 'W12-A-1204', 'ASSIGNED', 'INSPECTED')`,
        [unitKale, unitStayover, unitDueOut, unitNoShow, tenantId, vknId, blockId, categoryId],
      );

      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Bed & Breakfast')`,
        [packageId, tenantId, `PKW12_${suf}`],
      );

      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
        [cancelPolicyId, tenantId, `PLW12_${suf}`],
      );

      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR W12', $4::uuid, $5::uuid)`,
        [ratePlanId, tenantId, `RPW12_${suf}`, packageId, cancelPolicyId],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2026-01-01'::date, NULL),
           ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2026-01-01'::date, NULL)`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, is_active)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave12 Night Auditor', 'GENERAL_MANAGER', 1, true)`,
        [staffUserId, tenantId, `auditor_w12_${suf}`],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'TCKK', NULL, 'TR', 'Selin', 'Kaya')`,
        [profileId, tenantId],
      );

      // P1-04 Kale reservation + folio window + stay occupant
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
            $7::uuid, 'DIRECT', '2026-09-01'::date, '2026-09-05'::date, 'CHECKED_IN', 4480.00)`,
        [kaleResId, tenantId, `W12KALE${suf.slice(0, 4)}`, profileId, categoryId, unitKale, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PERSONAL', $4::uuid, $5::uuid, 'OPEN')`,
        [kaleFwId, tenantId, kaleResId, vknId, profileId],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant
           (stay_id, tenant_id, reservation_id, unit_id, profile_id, target_folio_window_id,
            arrival_date, departure_date, sharer_arrival_date, sharer_departure_date)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
                 '2026-09-01'::date, '2026-09-05'::date, '2026-09-01'::date, '2026-09-05'::date)`,
        [kaleStayId, tenantId, kaleResId, unitKale, profileId, kaleFwId],
      );

      // P1-08a Stayover reservation (2026-09-01 -> 2026-09-04, stays past rolled date 2026-09-02)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
            $7::uuid, 'DIRECT', '2026-09-01'::date, '2026-09-04'::date, 'CHECKED_IN', 3360.00)`,
        [stayoverResId, tenantId, `W12STYO${suf.slice(0, 4)}`, profileId, categoryId, unitStayover, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PERSONAL', $4::uuid, $5::uuid, 'OPEN')`,
        [stayoverFwId, tenantId, stayoverResId, vknId, profileId],
      );

      // P1-08a Due-out reservation (2026-09-01 -> 2026-09-02, departing on rolled date 2026-09-02)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
            $7::uuid, 'DIRECT', '2026-09-01'::date, '2026-09-02'::date, 'CHECKED_IN', 1120.00)`,
        [dueOutResId, tenantId, `W12DOUT${suf.slice(0, 4)}`, profileId, categoryId, unitDueOut, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PERSONAL', $4::uuid, $5::uuid, 'OPEN')`,
        [dueOutFwId, tenantId, dueOutResId, vknId, profileId],
      );

      // P1-08b Unarrived CONFIRMED reservation for EOD No-Show sweep (arrival 2026-09-02, 3 nights = 3360.00 -> 1120.00/night)
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
            $7::uuid, 'DIRECT', '2026-09-02'::date, '2026-09-05'::date, 'CONFIRMED', 3360.00)`,
        [noShowResId, tenantId, `W12NOSH${suf.slice(0, 4)}`, profileId, categoryId, unitNoShow, ratePlanId],
      );
      await client.query(
        `INSERT INTO public.unit_inventory_day_lock
           (tenant_id, unit_id, stay_date, lock_source, reservation_id, inventory_seq_no)
         VALUES ($1::uuid, $2::uuid, '2026-09-02'::date, 'RESERVATION', $3::uuid, 1)`,
        [tenantId, unitNoShow, noShowResId],
      );

      // P1-08c POS outlet, table, and menu PLU item
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'OUTLET_W12_MAIN', 'Wave12 Main Restaurant', 3, 'FNB', 'CC-FNB-W12')`,
        [profitCenterId, tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.pos_dining_table
           (table_id, tenant_id, profit_center_id, table_number, max_seats, table_state)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'T-W12', 4, 'VACANT')`,
        [diningTableId, tenantId, profitCenterId],
      );
      await client.query(
        `INSERT INTO public.pos_menu_plu_item
           (plu_id, tenant_id, profit_center_id, plu_code, item_name_tr, kds_station_code, sale_price_try, tax_type_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'PLU-W12-SALMON', 'Izgara Somon', 'HOT_LINE', 480.00, 'KDV_ROOM_FNB')`,
        [pluId, tenantId, profitCenterId],
      );
    });
  });

  afterAll(async () => {
    resetLivePosKdsStore(tenantSlug);
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
    await driver.close();
  });

  it('P1-04: KaleCardEncoder allocates strictly monotonic PG-backed key sequences across simulated daemon restarts and fails closed in production without store', async () => {
    const transport1 = new TestPcscCardTransport();
    const encoder1 = new KaleCardEncoder('USB_HID_KALE_01', {
      masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
      cardReaderTransport: transport1,
      pgDriver: driver,
      tenantId,
    });

    const firstCard = await encoder1.encodeGuestCard({
      encoderStationId: 'FO_DESK_01',
      tenantId,
      stayId: kaleStayId,
      folioWindowId: kaleFwId,
      buildingBlock: 'BLOCK_A',
      primaryDoorAddr: 'W12-A-1201',
      cardUidHex: '04AABBCCDD1122',
      validFromIso: '2026-09-01T14:00:00Z',
      validUntilIso: '2026-09-05T12:00:00Z',
      overridePreviousGuestKeys: true,
      doorActivationState: 'ACTIVE',
    });
    expect(firstCard.writeSuccess).toBe(true);
    expect(firstCard.keySequenceCounter).toBe(1);
    expect(firstCard.sector3TimestampsAndKeySeq).toContain('SEQ:1');

    // Simulate USB bridge daemon restart: brand-new KaleCardEncoder instance with empty RAM Map
    const transport2 = new TestPcscCardTransport();
    const encoder2 = new KaleCardEncoder('USB_HID_KALE_01', {
      masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
      cardReaderTransport: transport2,
      pgDriver: driver,
      tenantId,
    });

    // Attempting to replay sequence 1 after restart MUST be rejected
    await expect(
      encoder2.encodeGuestCard({
        encoderStationId: 'FO_DESK_01',
        tenantId,
        stayId: kaleStayId,
        folioWindowId: kaleFwId,
        buildingBlock: 'BLOCK_A',
        primaryDoorAddr: 'W12-A-1201',
        cardUidHex: '04AABBCCDD1133',
        validFromIso: '2026-09-01T14:00:00Z',
        validUntilIso: '2026-09-05T12:00:00Z',
        keySequenceCounter: 1,
        overridePreviousGuestKeys: true,
        doorActivationState: 'ACTIVE',
      }),
    ).rejects.toThrow(/strictly increasing/i);

    // Auto-allocating next card after restart MUST return sequence 2
    const secondCard = await encoder2.encodeGuestCard({
      encoderStationId: 'FO_DESK_01',
      tenantId,
      stayId: kaleStayId,
      folioWindowId: kaleFwId,
      buildingBlock: 'BLOCK_A',
      primaryDoorAddr: 'W12-A-1201',
      cardUidHex: '04AABBCCDD1144',
      validFromIso: '2026-09-01T14:00:00Z',
      validUntilIso: '2026-09-05T12:00:00Z',
      overridePreviousGuestKeys: true,
      doorActivationState: 'ACTIVE',
    });
    expect(secondCard.writeSuccess).toBe(true);
    expect(secondCard.keySequenceCounter).toBe(2);
    expect(secondCard.sector3TimestampsAndKeySeq).toContain('SEQ:2');

    // Verify PostgreSQL persisted both credential passes with card 1 REVOKED and card 2 ACTIVE
    const credRows = await driver.withTenantTransaction(tenantId, async (tx) => {
      return tx.query<{ kale_key_seq_counter: number; scope_1_door_status: string }>(
        `SELECT kale_key_seq_counter, scope_1_door_status
           FROM public.credential_media_pass
          WHERE tenant_id = $1::uuid AND stay_id = $2::uuid
          ORDER BY kale_key_seq_counter ASC`,
        [tenantId, kaleStayId],
      );
    });
    expect(credRows.rows).toEqual([
      { kale_key_seq_counter: 1, scope_1_door_status: 'REVOKED' },
      { kale_key_seq_counter: 2, scope_1_door_status: 'ACTIVE' },
    ]);

    // Fail-closed check in NODE_ENV=production when neither store nor DATABASE_URL is configured
    const prevNodeEnv = process.env['NODE_ENV'];
    const prevDbUrl = process.env['DATABASE_URL'];
    try {
      process.env['NODE_ENV'] = 'production';
      delete process.env['DATABASE_URL'];
      const prodEncoder = new KaleCardEncoder('USB_HID_KALE_01', {
        masterKeyHex: TEST_KALE_MASTER_KEY_HEX,
        cardReaderTransport: new TestPcscCardTransport(),
      });
      await expect(
        prodEncoder.encodeGuestCard({
          encoderStationId: 'FO_DESK_01',
          stayId: kaleStayId,
          folioWindowId: kaleFwId,
          buildingBlock: 'BLOCK_A',
          primaryDoorAddr: 'W12-A-1201',
          cardUidHex: '04AABBCCDD1155',
          validFromIso: '2026-09-01T14:00:00Z',
          validUntilIso: '2026-09-05T12:00:00Z',
          overridePreviousGuestKeys: true,
          doorActivationState: 'ACTIVE',
        }),
      ).rejects.toThrow(/KALE_KEY_SEQUENCE_STORE_REQUIRED/);
    } finally {
      if (prevNodeEnv === undefined) delete process.env['NODE_ENV'];
      else process.env['NODE_ENV'] = prevNodeEnv;
      if (prevDbUrl === undefined) delete process.env['DATABASE_URL'];
      else process.env['DATABASE_URL'] = prevDbUrl;
    }
  });

  it('P1-05: ElektraCutoverCLI ingests guests (encrypted + blind-indexed, NULL plaintext) and reservations + W1 idempotently with safe --dry-run', async () => {
    const tckn = '38472910482';
    const passport = 'DE9823417';
    const pnrTr = `ELK${suf.slice(0, 5)}01`;
    const pnrDe = `ELK${suf.slice(0, 5)}02`;

    const guestsFile = path.join(tmpDir, 'elektra-guests.json');
    const reservationsFile = path.join(tmpDir, 'elektra-reservations.json');

    fs.writeFileSync(
      guestsFile,
      JSON.stringify([
        {
          GuestId: 'ELK-G-1',
          FirstName: 'Deniz',
          LastName: 'Yilmaz',
          TCKN_Passport: tckn,
          DOB: '1988-05-14',
          Nationality: 'TUR',
          Gender: 'F',
          Phone: '+905321112233',
          Email: 'deniz.yilmaz@example.com',
        },
        {
          GuestId: 'ELK-G-2',
          FirstName: 'Lukas',
          LastName: 'Weber',
          TCKN_Passport: passport,
          DOB: '1991-09-22',
          Nationality: 'DEU',
          Gender: 'M',
          Email: 'lukas.weber@example.de',
        },
      ]),
      'utf8',
    );

    fs.writeFileSync(
      reservationsFile,
      JSON.stringify([
        {
          PNR: pnrTr,
          GuestIdentity: tckn,
          AgencyCode: 'ETS_TUR',
          RoomTypeCode: 'DLX_THERMAL',
          BoardCode: 'HB',
          Rate: '2250.00',
          Currency: 'TRY',
          CheckIn: '2026-10-10',
          CheckOut: '2026-10-13',
          Status: 'CONFIRMED',
        },
        {
          PNR: pnrDe,
          GuestIdentity: passport,
          AgencyCode: 'BOOKING_COM',
          RoomTypeCode: 'DLX_THERMAL',
          BoardCode: 'BB',
          Rate: '1800.00',
          Currency: 'TRY',
          CheckIn: '2026-10-15',
          CheckOut: '2026-10-17',
          Status: 'CONFIRMED',
        },
      ]),
      'utf8',
    );

    // 1. --dry-run validates against PG and rolls back cleanly without persisting
    const dryRunRes = await runElektraCutoverCliAsync([
      '--guests-file',
      guestsFile,
      '--reservations-file',
      reservationsFile,
      '--tenant-id',
      tenantId,
      '--dry-run',
    ]);
    expect(dryRunRes.exitCode).toBe(0);
    expect(dryRunRes.summary['mode']).toBe('ELEKTRAWEB_EXPORT_PG_DRY_RUN');
    const dryReport = dryRunRes.summary['ingestionReport'] as {
      dryRun: boolean;
      rolledBack: boolean;
      guestsInserted: number;
      reservationsInserted: number;
      folioWindowsCreated: number;
    };
    expect(dryReport.dryRun).toBe(true);
    expect(dryReport.rolledBack).toBe(true);
    expect(dryReport.guestsInserted).toBe(2);
    expect(dryReport.reservationsInserted).toBe(2);
    expect(dryReport.folioWindowsCreated).toBe(2);

    const afterDryCount = await driver.withTenantTransaction(tenantId, async (tx) => {
      return tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND pnr_code = ANY($2::text[])`,
        [tenantId, [pnrTr, pnrDe]],
      );
    });
    expect(Number(afterDryCount.rows[0]?.cnt)).toBe(0);

    // 2. Live run commits encrypted guests + reservations + Window 1 to PG
    const liveRes = await runElektraCutoverCliAsync([
      '--guests-file',
      guestsFile,
      '--reservations-file',
      reservationsFile,
      '--tenant-id',
      tenantId,
    ]);
    expect(liveRes.exitCode).toBe(0);
    expect(liveRes.summary['mode']).toBe('ELEKTRAWEB_EXPORT_PG_INGESTED');
    const liveReport = liveRes.summary['ingestionReport'] as {
      guestsInserted: number;
      guestsUpdated: number;
      reservationsInserted: number;
      reservationsUpdated: number;
      folioWindowsCreated: number;
    };
    expect(liveReport.guestsInserted).toBe(2);
    expect(liveReport.reservationsInserted).toBe(2);
    expect(liveReport.folioWindowsCreated).toBe(2);

    // Verify KVKK/D2 zero-plaintext + encrypted + blind-indexed profiles in PG
    const expectedTrBlind = computeIdentityDocBlindIndex(tckn);
    const expectedDeBlind = computeIdentityDocBlindIndex(passport);
    const pgProfiles = await driver.withTenantTransaction(tenantId, async (tx) => {
      return tx.query<{
        first_name: string;
        tckn_or_passport: string | null;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        identity_doc_blind_index: string | null;
      }>(
        `SELECT first_name, tckn_or_passport, tckn_encrypted, passport_encrypted, identity_doc_blind_index
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid
            AND identity_doc_blind_index = ANY($2::text[])
          ORDER BY first_name ASC`,
        [tenantId, [expectedTrBlind, expectedDeBlind]],
      );
    });
    expect(pgProfiles.rows).toHaveLength(2);
    const deniz = pgProfiles.rows.find((r) => r.first_name === 'Deniz')!;
    const lukas = pgProfiles.rows.find((r) => r.first_name === 'Lukas')!;
    expect(deniz.tckn_or_passport).toBeNull();
    expect(deniz.tckn_encrypted).toBeTruthy();
    expect(deniz.identity_doc_blind_index).toBe(expectedTrBlind);
    expect(lukas.tckn_or_passport).toBeNull();
    expect(lukas.passport_encrypted).toBeTruthy();
    expect(lukas.identity_doc_blind_index).toBe(expectedDeBlind);

    // Verify reservations + W1 folio windows in PG
    const pgReservations = await driver.withTenantTransaction(tenantId, async (tx) => {
      return tx.query<{
        pnr_code: string;
        agreed_total_try: string;
        window_number: number;
      }>(
        `SELECT rm.pnr_code, rm.agreed_total_try::numeric(18,2)::text AS agreed_total_try, fw.window_number
           FROM public.reservation_master rm
           JOIN public.folio_window fw
             ON fw.reservation_id = rm.reservation_id AND fw.tenant_id = rm.tenant_id
          WHERE rm.tenant_id = $1::uuid
            AND rm.pnr_code = ANY($2::text[])
          ORDER BY rm.pnr_code ASC`,
        [tenantId, [pnrTr, pnrDe]],
      );
    });
    expect(pgReservations.rows).toHaveLength(2);
    expect(pgReservations.rows[0]?.agreed_total_try).toBe('6750.00'); // 3 nights * 2250
    expect(pgReservations.rows[0]?.window_number).toBe(1);
    expect(pgReservations.rows[1]?.agreed_total_try).toBe('3600.00'); // 2 nights * 1800
    expect(pgReservations.rows[1]?.window_number).toBe(1);

    // 3. Idempotent re-run produces 0 duplicates
    const rerunRes = await runElektraCutoverCliAsync([
      '--guests-file',
      guestsFile,
      '--reservations-file',
      reservationsFile,
      '--tenant-id',
      tenantId,
    ]);
    expect(rerunRes.exitCode).toBe(0);
    const rerunReport = rerunRes.summary['ingestionReport'] as {
      guestsInserted: number;
      guestsUpdated: number;
      reservationsInserted: number;
      reservationsUpdated: number;
      folioWindowsCreated: number;
    };
    expect(rerunReport.guestsInserted).toBe(0);
    expect(rerunReport.guestsUpdated).toBe(2);
    expect(rerunReport.reservationsInserted).toBe(0);
    expect(rerunReport.reservationsUpdated).toBe(2);
    expect(rerunReport.folioWindowsCreated).toBe(0);
  });

  it('P1-08a & P1-08b: Night Audit resets stayover rooms to DIRTY + creates STAYOVER_CLEAN tasks, and executeEodNoShowSweep marks NO_SHOW with balanced 1-night penalty & releases unit', async () => {
    // Roll business date from 2026-09-01 -> 2026-09-02
    const rollover = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: true,
      actorUserId: staffUserId,
    });
    expect(rollover.closedBusinessDate).toBe('2026-09-01');
    expect(rollover.nextBusinessDate).toBe('2026-09-02');
    expect(rollover.stayoverCleanTasksCreatedCount).toBeGreaterThanOrEqual(2); // unitKale + unitStayover

    // Verify stayover unit (departure 2026-09-04 > 2026-09-02) is DIRTY and has STAYOVER_CLEAN task
    const hkVerify = await driver.withTenantTransaction(tenantId, async (tx) => {
      const units = await tx.query<{ unit_id: string; hk_condition_status: string }>(
        `SELECT unit_id::text AS unit_id, hk_condition_status
           FROM public.physical_unit
          WHERE tenant_id = $1::uuid AND unit_id = ANY($2::uuid[])`,
        [tenantId, [unitStayover, unitDueOut]],
      );
      const stayoverTasks = await tx.query<{ unit_id: string; task_type: string; business_date: string }>(
        `SELECT unit_id::text AS unit_id, task_type, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid
            AND business_date = '2026-09-02'::date
            AND task_type = 'STAYOVER_CLEAN'`,
        [tenantId],
      );
      return { units: units.rows, stayoverTasks: stayoverTasks.rows };
    });

    const stayoverUnitRow = hkVerify.units.find((u) => u.unit_id === unitStayover);
    expect(stayoverUnitRow?.hk_condition_status).toBe('DIRTY');
    expect(hkVerify.stayoverTasks.some((t) => t.unit_id === unitStayover)).toBe(true);
    // Due-out unit departing ON 2026-09-02 (NOT > 2026-09-02) must NOT get STAYOVER_CLEAN
    expect(hkVerify.stayoverTasks.some((t) => t.unit_id === unitDueOut)).toBe(false);

    // Now run EOD No-Show Sweep on business_date = 2026-09-02
    const sweep = await folioRepo.executeEodNoShowSweep(tenantId, {
      actorStaffUserUuid: staffUserId,
      applyOneNightPenalty: true,
    });
    expect(sweep.businessDate).toBe('2026-09-02');
    expect(sweep.sweptCount).toBe(1);
    expect(sweep.totalPenaltyPostedTry).toBe('1120.00');
    expect(sweep.reservations[0]?.reservationId).toBe(noShowResId);
    expect(sweep.reservations[0]?.newStatus).toBe('NO_SHOW');
    expect(sweep.reservations[0]?.releasedUnitId).toBe(unitNoShow);
    expect(sweep.reservations[0]?.journalBatchId).toBeTruthy();

    // Verify DB state: NO_SHOW status, assigned_unit_id NULL, unit VACANT, lock deleted, balanced ledger batch
    const sweepVerify = await driver.withTenantTransaction(tenantId, async (tx) => {
      const resRow = await tx.query<{
        reservation_status: string;
        assigned_unit_id: string | null;
        cancellation_penalty_try: string;
      }>(
        `SELECT reservation_status, assigned_unit_id::text AS assigned_unit_id,
                cancellation_penalty_try::numeric(18,2)::text AS cancellation_penalty_try
           FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, noShowResId],
      );
      const unitRow = await tx.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitNoShow],
      );
      const lockRows = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.unit_inventory_day_lock
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, noShowResId],
      );
      const ledgerBatch = await tx.query<{
        total_debit: string;
        total_credit: string;
        leg_count: string;
      }>(
        `SELECT COALESCE(SUM(debit_amount_try), 0)::numeric(18,2)::text AS total_debit,
                COALESCE(SUM(credit_amount_try), 0)::numeric(18,2)::text AS total_credit,
                COUNT(*)::text AS leg_count
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
        [tenantId, sweep.reservations[0]!.journalBatchId!],
      );
      return {
        res: resRow.rows[0],
        unit: unitRow.rows[0],
        lockCount: Number(lockRows.rows[0]?.cnt ?? 0),
        ledger: ledgerBatch.rows[0],
      };
    });

    expect(sweepVerify.res?.reservation_status).toBe('NO_SHOW');
    expect(sweepVerify.res?.assigned_unit_id).toBeNull();
    expect(sweepVerify.res?.cancellation_penalty_try).toBe('1120.00');
    expect(sweepVerify.unit?.fo_occupancy_status).toBe('VACANT');
    expect(sweepVerify.lockCount).toBe(0);
    expect(sweepVerify.ledger?.total_debit).toBe('1120.00');
    expect(sweepVerify.ledger?.total_credit).toBe('1120.00');
    expect(Number(sweepVerify.ledger?.leg_count)).toBe(4);
  });

  it('P1-08c: POS /api/pos/open-check persists modifiers, allergyNotes & dietaryFlags in PG and returns them on KDS ticket reads after server restart', async () => {
    const actorId = `auditor_w12_${suf}`;
    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId,
      displayName: 'Wave12 Captain',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: ['OUTLET_W12_MAIN'],
      maxApprovalLimitTry: '50000.00',
      mifareBadgeUidHex: `04A1B2C3${suf.slice(0, 4).toUpperCase()}`,
      pinSalt: `salt_${actorId}`,
      plainPinCode: '619482',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });
    const nowDate = new Date();
    const expDate = new Date(nowDate.getTime() + 3600_000);
    const authToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId,
        staffUserUuid: staffUserId,
        displayName: 'Wave12 Captain',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: tenantId,
        tenantId: tenantSlug,
        stationId: 'POS-W12-01',
        allowedVknIds: [vknId],
        allowedOutletIds: ['OUTLET_W12_MAIN'],
        issuedAtIso: nowDate.toISOString(),
        expiresAtIso: expDate.toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      TEST_SESSION_HMAC_SECRET,
    );

    const server1 = createPosKdsTerminalServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: TEST_SESSION_HMAC_SECRET,
    });
    await new Promise<void>((resolve) => server1.listen(0, '127.0.0.1', () => resolve()));
    const baseUrl1 = `http://127.0.0.1:${(server1.address() as AddressInfo).port}`;

    const checkId = `CHK-W12-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    try {
      const openResp = await fetch(`${baseUrl1}/api/pos/open-check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          checkId,
          tableCode: 'T-W12',
          outletCode: 'OUTLET_W12_MAIN',
          fireStatus: 'FIRED',
          items: [
            {
              lineId: 'L-ALLERGY-1',
              code: 'PLU-W12-SALMON',
              name: 'Izgara Somon',
              quantity: 1,
              unitPriceTry: '480.00',
              modifiers: ['NO_ONION', 'EXTRA_HOT'],
              allergyNotes: 'SEVERE PEANUT & SHELLFISH ALLERGY',
              dietaryFlags: ['GLUTEN_FREE', 'NUT_FREE'],
              fireStatus: 'FIRED',
            },
          ],
        }),
      });
      const openJson = (await openResp.json()) as { ok: boolean; error?: string; message?: string };
      expect(openResp.status, JSON.stringify(openJson)).toBe(200);
      expect(openJson.ok).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server1.close(() => resolve()));
    }

    // Verify PostgreSQL tables directly
    const pgCheck = await driver.withTenantTransaction(tenantId, async (tx) => {
      return tx.query<{
        allergy_clean_protocol: boolean;
        allergy_notes: string | null;
        line_mods: Record<string, unknown>;
        kds_allergy: string | null;
        kds_mods: Record<string, unknown>;
      }>(
        `SELECT l.allergy_clean_protocol,
                l.allergy_notes,
                l.modifiers_jsonb AS line_mods,
                k.allergy_notes AS kds_allergy,
                k.modifiers_jsonb AS kds_mods
           FROM public.pos_check_line l
           JOIN public.pos_kds_ticket_state k
             ON k.check_line_id = l.check_line_id AND k.tenant_id = l.tenant_id
          WHERE l.tenant_id = $1::uuid AND l.line_code = 'L-ALLERGY-1'`,
        [tenantId],
      );
    });
    expect(pgCheck.rows).toHaveLength(1);
    expect(pgCheck.rows[0]?.allergy_clean_protocol).toBe(true);
    expect(pgCheck.rows[0]?.allergy_notes).toBe('SEVERE PEANUT & SHELLFISH ALLERGY');
    expect(pgCheck.rows[0]?.kds_allergy).toBe('SEVERE PEANUT & SHELLFISH ALLERGY');
    expect(pgCheck.rows[0]?.line_mods['dietaryFlags']).toEqual(['GLUTEN_FREE', 'NUT_FREE']);
    expect(pgCheck.rows[0]?.kds_mods['dietaryFlags']).toEqual(['GLUTEN_FREE', 'NUT_FREE']);

    // Simulate full server restart: wipe RAM store & start brand-new server instance
    resetLivePosKdsStore(tenantSlug);
    const server2 = createPosKdsTerminalServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      enablePostgresWriteThrough: true,
      sessionHmacSecret: TEST_SESSION_HMAC_SECRET,
    });
    await new Promise<void>((resolve) => server2.listen(0, '127.0.0.1', () => resolve()));
    const baseUrl2 = `http://127.0.0.1:${(server2.address() as AddressInfo).port}`;

    try {
      const kdsResp = await fetch(`${baseUrl2}/api/kds/tickets`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      expect(kdsResp.status).toBe(200);
      const kdsJson = (await kdsResp.json()) as {
        ok: boolean;
        tickets: Array<{
          checkId: string;
          allergyNotes?: string;
          dietaryFlags?: string[];
          items: Array<{
            itemId: string;
            modifiers?: string[];
            allergyNotes?: string;
            dietaryFlags?: string[];
          }>;
        }>;
      };
      expect(kdsJson.ok).toBe(true);
      const ticket = kdsJson.tickets.find((t) => t.checkId === checkId);
      expect(ticket).toBeDefined();
      expect(ticket?.allergyNotes).toBe('SEVERE PEANUT & SHELLFISH ALLERGY');
      expect(ticket?.dietaryFlags).toEqual(['GLUTEN_FREE', 'NUT_FREE']);
      const item = ticket?.items.find((i) => i.itemId === 'L-ALLERGY-1');
      expect(item?.modifiers).toEqual(['NO_ONION', 'EXTRA_HOT']);
      expect(item?.allergyNotes).toBe('SEVERE PEANUT & SHELLFISH ALLERGY');
      expect(item?.dietaryFlags).toEqual(['GLUTEN_FREE', 'NUT_FREE']);
    } finally {
      await new Promise<void>((resolve) => server2.close(() => resolve()));
    }
  });
});
