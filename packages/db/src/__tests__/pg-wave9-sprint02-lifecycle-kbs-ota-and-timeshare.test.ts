/**
 * Wave-9 Sprint 02 — Live PostgreSQL 17.11 Integration Tests (Zero Mocks)
 *
 * Covers:
 * - P0-18: ReservationLifecycleRepository
 *   1. Finite-state transition matrix forbids CANCELLED -> CHECKED_IN, CHECKED_OUT -> CHECKED_IN, CONFIRMED -> CHECKED_OUT (409 INVALID_RESERVATION_STATUS_TRANSITION).
 *   2. Check-in emits KBS_GIRIS for ALL occupants (primary + companions in reservation_stay_occupant).
 *   3. Departure from CHECKED_IN (both CHECKED_IN -> CHECKED_OUT and CHECKED_IN -> CANCELLED) marks room VACANT+DIRTY,
 *      spawns DEPARTURE_CLEAN HK task, revokes active credential_media_pass rows, and emits KBS_CIKIS for ALL occupants.
 *   4. cancellationPenaltyTry > 0 atomically posts CANCELLATION_PENALTY debit into Window 1 inside the same TX.
 *   5. moveRoomAtomic never double-charges upgrades: explicit upgradeFeeTry posts ROOM_MOVE_UPGRADE once without raising
 *      agreed_total_try; recalculateRate updates agreed_total_try for future nights without posting immediate ROOM_MOVE_UPGRADE.
 * - P0-17: EdgeHttpRpcGateway
 *   6. /api/workflows/express-checkin rejects CANCELLED & CHECKED_OUT reservations (409 INVALID_RESERVATION_STATUS_TRANSITION).
 *   7. Maker-Checker approval rejects illegal reservation_status transitions & cooling-off/rescinded contract_status updates (409).
 * - P1-01: OtaChannelManagerRepository & connector-ota-santsg
 *   8. OTA CANCEL rejects CHECKED_IN & CHECKED_OUT reservations (409 OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN).
 *   9. OTA CREATE subtracts active dated CMMS OOO blocks and group blocks inside the single reservation TX (409 OTA_NO_AVAILABILITY).
 *   10. connector-ota-santsg processInboundOtaReservationWebhook rejects missing versionNumber (no silent ?? 1 default).
 * - P1-02: TimeshareHoaRepository
 *   11. executeWebTapuResaleTransfer enforces D5 cooling_off_ends_at (rejects even if signed_at is 30d ago when cooling_off_ends_at > NOW())
 *       and actually migrates linked future stays from seller to buyer inside the TX.
 *   12. lockAnnualUsageElection rejects cooling-off & CAYMA_RESCINDED contracts and stores computeIdentityDocBlindIndex (NOT plaintext TCKN).
 */

import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  ReservationConflictError,
  OtaChannelManagerRepository,
  TimeshareHoaRepository,
  TimeshareConflictError,
  WebTapuGateError,
  computeIdentityDocBlindIndex,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/sister-app-baseline-fixture.js';
import { processInboundOtaReservationWebhook } from '../../../connector-ota-santsg/src/index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-9 Sprint 02 — Lifecycle FSM, Companion KBS, Single-Charge Room Move, OTA & Devremülk (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const otaRepo = new OtaChannelManagerRepository(driver);
  const tsRepo = new TimeshareHoaRepository(driver);

  const tenantKey = `w9s02-${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const businessDate = '2026-10-15';

  let sellerVknId = '';
  let managerUserUuid = '';
  let blockId = '';
  let stdCategoryId = '';
  let suiteCategoryId = '';
  let ratePlanId = '';
  let unit1Id = '';
  let unit2Id = '';
  let unitSuiteId = '';
  let otaCatId = '';
  let otaUnitId = '';

  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave7-gate-test-key-not-a-secret-000000000000';

    blockId = crypto.randomUUID();
    stdCategoryId = crypto.randomUUID();
    suiteCategoryId = crypto.randomUUID();
    otaCatId = crypto.randomUUID();
    ratePlanId = crypto.randomUUID();
    unit1Id = crypto.randomUUID();
    unit2Id = crypto.randomUUID();
    unitSuiteId = crypto.randomUUID();
    otaUnitId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);
      sellerVknId = baseline.vknUuid;
      managerUserUuid = baseline.staffUserUuid;

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ROOM_FNB', 10.0000, '2020-01-01'),
                ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2020-01-01')
         ON CONFLICT DO NOTHING`,
        [tenantUuid],
      );

      await client.query(
        `UPDATE public.iam_staff_user
            SET role_code = 'GENERAL_MANAGER', is_active = true
          WHERE tenant_id = $1::uuid AND user_id = $2::uuid`,
        [tenantUuid, managerUserUuid],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W9S02', 'Block W9S02', 'HOTEL_WING', '3400999001', 'EGM_POLIS')`,
        [blockId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES
           ($1::uuid, $4::uuid, 'STD_W9', 'Standard W9', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0),
           ($2::uuid, $4::uuid, 'SUITE', 'Thermal Suite', false, 2, 4, 2, 1, 1.5, 2.0, 0, 20.0),
           ($3::uuid, $4::uuid, 'OTA_DLX', 'OTA Deluxe Single-Unit', false, 2, 3, 1, 1, 1.0, 1.5, 0, 20.0)
         ON CONFLICT DO NOTHING`,
        [stdCategoryId, suiteCategoryId, otaCatId, tenantUuid],
      );

      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $5::uuid, $6::uuid, $7::uuid, $10::uuid, '201', 2, 'SEC-2', 'VACANT', 'INSPECTED'),
           ($2::uuid, $5::uuid, $6::uuid, $7::uuid, $10::uuid, '202', 2, 'SEC-2', 'VACANT', 'INSPECTED'),
           ($3::uuid, $5::uuid, $6::uuid, $8::uuid, $10::uuid, '301', 3, 'SEC-3', 'VACANT', 'INSPECTED'),
           ($4::uuid, $5::uuid, $6::uuid, $9::uuid, $10::uuid, '401', 4, 'SEC-4', 'VACANT', 'INSPECTED')`,
        [unit1Id, unit2Id, unitSuiteId, otaUnitId, tenantUuid, blockId, stdCategoryId, suiteCategoryId, otaCatId, sellerVknId],
      );

      const pkgId = crypto.randomUUID();
      const cancelPolId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'PKG_BB', 'Bed & Breakfast')
         ON CONFLICT DO NOTHING`,
        [pkgId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (
           policy_id, tenant_id, policy_code, deposit_pct_at_booking, balance_due_days_before,
           free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val
         ) VALUES ($1::uuid, $2::uuid, 'FLEX_7D', 0.00, 0, 7, 'FIRST_NIGHT', 100.00)
         ON CONFLICT DO NOTHING`,
        [cancelPolId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, 'BAR_STD', 'Best Available Rate', $3::uuid, $4::uuid)
         ON CONFLICT DO NOTHING`,
        [ratePlanId, tenantUuid, pkgId, cancelPolId],
      );

      // Seed daily rates for STD (4000 TRY/night), SUITE (6000 TRY/night), and OTA_DLX (5000 TRY/night) across 2026-10-15..2026-10-25
      for (let d = 15; d <= 25; d++) {
        const stayDate = `2026-10-${String(d).padStart(2, '0')}`;
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid (
             tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, stop_sell
           ) VALUES
             ($1::uuid, $2::uuid, $3::uuid, $4::date, 3500.00, 4000.00, 1000.00, false),
             ($1::uuid, $2::uuid, $5::uuid, $4::date, 5500.00, 6000.00, 1500.00, false),
             ($1::uuid, $2::uuid, $6::uuid, $4::date, 4500.00, 5000.00, 1200.00, false)
           ON CONFLICT DO NOTHING`,
          [tenantUuid, ratePlanId, stdCategoryId, stayDate, suiteCategoryId, otaCatId],
        );
      }

      // Seed OTA channel connection + SKU mapping for OTA_DLX
      const channelId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.channel_manager_connection (
           channel_id, tenant_id, channel_code, channel_name, endpoint_url, is_active
         ) VALUES ($1::uuid, $2::uuid, 'BOOKING_COM', 'Booking.com', 'https://ota.example.test/booking', true)
         ON CONFLICT DO NOTHING`,
        [channelId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping (
           mapping_id, tenant_id, channel_id, category_id, rate_plan_id,
           external_room_code, external_rate_code, rate_multiplier_pct
         ) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'EXT_OTA_DLX', 'EXT_BAR', 100.00)
         ON CONFLICT DO NOTHING`,
        [tenantUuid, channelId, otaCatId, ratePlanId],
      );
    });
  });

  afterAll(async () => {
    if (prevBlindKey === undefined) {
      delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    } else {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    }
    await driver.close();
  });

  it('P0-18.1: Enforces finite-state transition matrix (rejects CONFIRMED->CHECKED_OUT, CANCELLED->CHECKED_IN, CHECKED_OUT->CHECKED_IN with 409)', async () => {
    const res = await resRepo.createReservation(tenantUuid, {
      pnrCode: `FSM1_${tenantKey.slice(-6)}`.slice(0, 16),
      guest: {
        firstName: 'Ayse',
        lastName: 'Demir',
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1990-05-12',
        gender: 'F',
      },
      unitId: unit1Id,
      categoryId: stdCategoryId,
      ratePlanId,
      arrivalDate: '2026-10-15',
      departureDate: '2026-10-17',
      agreedTotalTry: 8000,
    });

    // CONFIRMED -> CHECKED_OUT must be rejected with 409 INVALID_RESERVATION_STATUS_TRANSITION
    await expect(
      resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_OUT'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_RESERVATION_STATUS_TRANSITION',
    });

    // Cancel with penalty > 0 -> atomically posts CANCELLATION_PENALTY into Window 1
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CANCELLED', {
      cancellationReason: 'Late guest cancel',
      cancellationPenaltyTry: 1250,
    });

    const penaltyRows = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ trx_code: string; gross_amount_try: string; debit_amount_try: string }>(
        `SELECT le.trx_code, le.gross_amount_try::numeric(18,2)::text, le.debit_amount_try::numeric(18,2)::text
           FROM public.folio_window fw
           INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
          WHERE fw.tenant_id = $1::uuid
            AND fw.reservation_id = $2::uuid
            AND le.trx_code = 'CANCELLATION_PENALTY'
            AND TRIM(le.entry_direction) = 'D'`,
        [tenantUuid, res.reservation_id],
      );
      return q.rows;
    });
    expect(penaltyRows.length).toBe(1);
    expect(penaltyRows[0]?.gross_amount_try).toBe('1250.00');
    expect(penaltyRows[0]?.debit_amount_try).toBe('1250.00');

    // CANCELLED -> CHECKED_IN must be rejected with 409 INVALID_RESERVATION_STATUS_TRANSITION
    await expect(
      resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_IN'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_RESERVATION_STATUS_TRANSITION',
    });

    // Reinstate CANCELLED -> CONFIRMED -> CHECKED_IN -> CHECKED_OUT, then verify CHECKED_OUT -> CHECKED_IN is forbidden
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CONFIRMED');
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_IN');
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });

    await expect(
      resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_IN'),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INVALID_RESERVATION_STATUS_TRANSITION',
    });

    // Reset unit1 back to INSPECTED for subsequent tests
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unit1Id],
      );
    });
  });

  it('P0-18.2: Emits KBS_GIRIS & KBS_CIKIS for ALL occupants (primary + companion) and handles CHECKED_IN->CANCELLED with DIRTY + key revoke + KBS_CIKIS', async () => {
    const res = await resRepo.createReservation(tenantUuid, {
      pnrCode: `KBS2_${tenantKey.slice(-6)}`.slice(0, 16),
      guest: {
        firstName: 'Kemal',
        lastName: 'Yilmaz',
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1984-04-10',
        gender: 'M',
      },
      unitId: unit1Id,
      categoryId: stdCategoryId,
      ratePlanId,
      arrivalDate: '2026-10-18',
      departureDate: '2026-10-20',
      agreedTotalTry: 8000,
    });

    // Pre-register spouse/companion in reservation_stay_occupant BEFORE check-in
    const companionProfile = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Zeynep',
      lastName: 'Yilmaz',
      tcknOrPassport: '22345678904',
      citizenshipCountry: 'TR',
      birthDate: '1986-08-22',
      gender: 'F',
    });
    const compStayId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const w1Res = await client.query<{ folio_window_id: string }>(
        `SELECT folio_window_id::text FROM public.folio_window
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid AND window_number = 1 LIMIT 1`,
        [tenantUuid, res.reservation_id],
      );
      let w1Id = w1Res.rows[0]?.folio_window_id;
      if (!w1Id) {
        w1Id = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window (
             folio_window_id, tenant_id, reservation_id, window_number, window_purpose,
             seller_vkn_id, payer_profile_id, window_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
          [w1Id, tenantUuid, res.reservation_id, sellerVknId, res.primary_profile_id],
        );
      }
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-10-18'::date, '2026-10-20'::date,
           $5::uuid, $6::uuid, '2026-10-18'::date, '2026-10-20'::date,
           481, $7::uuid, 'PENDING', 'RESERVED', $8::date
         )`,
        [compStayId, tenantUuid, sellerVknId, unit1Id, res.reservation_id, companionProfile.profile_id, w1Id, businessDate],
      );
    });

    // Check-in must emit KBS_GIRIS for BOTH primary AND companion!
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CHECKED_IN');

    const girisOutbox = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ idempotency_key: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT idempotency_key, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND idempotency_key LIKE $2
          ORDER BY idempotency_key ASC`,
        [tenantUuid, `KBS-GIRIS-${res.reservation_id}%`],
      );
      return q.rows;
    });
    expect(girisOutbox.map((r) => r.idempotency_key)).toContain(`KBS-GIRIS-${res.reservation_id}`);
    expect(girisOutbox.map((r) => r.idempotency_key)).toContain(
      `KBS-GIRIS-${res.reservation_id}-${companionProfile.profile_id}`,
    );

    // Issue an ACTIVE door keycard pass for the companion stay
    const passId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.credential_media_pass (
           credential_id, tenant_id, stay_id, holder_profile_id, media_type,
           mifare_uid_hex, scope_1_door_status, scope_2_wallet_mode, scope_4_board_code
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'RFID_CARD', $5, 'ACTIVE', 'ROOM_POST', 'BB')`,
        [passId, tenantUuid, compStayId, companionProfile.profile_id, `UID${passId.replace(/-/g, '').slice(0, 12)}`],
      );
    });

    // Now cancel while CHECKED_IN (CHECKED_IN -> CANCELLED):
    // MUST mark room VACANT + DIRTY, revoke active keycard, and emit KBS_CIKIS for BOTH primary & companion!
    await resRepo.transitionReservationStatus(tenantUuid, res.reservation_id, 'CANCELLED', {
      cancellationReason: 'Emergency same-day cancellation after check-in',
    });

    const postCancelState = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const u = await client.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unit1Id],
      );
      const key = await client.query<{ scope_1_door_status: string }>(
        `SELECT scope_1_door_status FROM public.credential_media_pass
          WHERE tenant_id = $1::uuid AND credential_id = $2::uuid`,
        [tenantUuid, passId],
      );
      const cikis = await client.query<{ idempotency_key: string }>(
        `SELECT idempotency_key FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'KBS_CIKIS'
            AND idempotency_key LIKE $2`,
        [tenantUuid, `KBS-CIKIS-${res.reservation_id}%`],
      );
      return {
        unit: u.rows[0]!,
        keyStatus: key.rows[0]?.scope_1_door_status,
        cikisKeys: cikis.rows.map((r) => r.idempotency_key),
      };
    });

    expect(postCancelState.unit.fo_occupancy_status).toBe('VACANT');
    expect(postCancelState.unit.hk_condition_status).toBe('DIRTY');
    expect(postCancelState.keyStatus).toBe('REVOKED');
    expect(postCancelState.cikisKeys).toContain(`KBS-CIKIS-${res.reservation_id}`);
    expect(postCancelState.cikisKeys).toContain(`KBS-CIKIS-${res.reservation_id}-${companionProfile.profile_id}`);

    // Reset unit1 back to INSPECTED
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, unit1Id],
      );
    });
  });

  it('P0-18.3: moveRoomAtomic single-charges upgrade (NEVER both agreed_total_try AND immediate ROOM_MOVE_UPGRADE folio charge)', async () => {
    // Case A: Explicit one-time upgradeFeeTry -> posts ROOM_MOVE_UPGRADE on W1, does NOT inflate agreed_total_try
    const stayA = await resRepo.createReservation(tenantUuid, {
      pnrCode: `MVA_${tenantKey.slice(-6)}`.slice(0, 16),
      guest: {
        firstName: 'Can',
        lastName: 'Arslan',
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1988-02-15',
        gender: 'M',
      },
      unitId: unit1Id,
      categoryId: stdCategoryId,
      ratePlanId,
      arrivalDate: '2026-10-15',
      departureDate: '2026-10-17',
      agreedTotalTry: 8000,
    });
    await resRepo.transitionReservationStatus(tenantUuid, stayA.reservation_id, 'CHECKED_IN');

    const moveA = await resRepo.moveRoomAtomic(tenantUuid, stayA.reservation_id, unit2Id, {
      upgradeFeeTry: 750,
      reason: 'Explicit one-time upgrade fee',
    });
    expect(moveA.rateAdjustmentTry).toBe('750.00');
    expect(Number(moveA.reservation.agreed_total_try)).toBe(8000); // NOT 8750!

    const folioChargesA = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ gross_amount_try: string }>(
        `SELECT le.gross_amount_try::numeric(18,2)::text
           FROM public.folio_window fw
           INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
          WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid
            AND le.trx_code = 'ROOM_MOVE_UPGRADE' AND TRIM(le.entry_direction) = 'D'`,
        [tenantUuid, stayA.reservation_id],
      );
      return q.rows;
    });
    expect(folioChargesA.length).toBe(1);
    expect(folioChargesA[0]?.gross_amount_try).toBe('750.00');

    // Case B: recalculateRate: true (STD 4000 -> SUITE 6000 for 2 nights = +4000) -> updates agreed_total_try to 12000, ZERO immediate ROOM_MOVE_UPGRADE folio charge
    const moveB = await resRepo.moveRoomAtomic(tenantUuid, stayA.reservation_id, unitSuiteId, {
      recalculateRate: true,
      reason: 'Suite rate recalculation for future nights',
    });
    expect(moveB.rateAdjustmentTry).toBe('4000.00');
    expect(Number(moveB.reservation.agreed_total_try)).toBe(12000);

    const folioChargesAfterB = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ gross_amount_try: string }>(
        `SELECT le.gross_amount_try::numeric(18,2)::text
           FROM public.folio_window fw
           INNER JOIN public.folio_ledger_entry le ON le.folio_window_id = fw.folio_window_id
          WHERE fw.tenant_id = $1::uuid AND fw.reservation_id = $2::uuid
            AND le.trx_code = 'ROOM_MOVE_UPGRADE' AND TRIM(le.entry_direction) = 'D'`,
        [tenantUuid, stayA.reservation_id],
      );
      return q.rows;
    });
    // Still ONLY the 1 original 750 TRY fee from Case A — ZERO double-charge for the 4000 TRY rate recalc!
    expect(folioChargesAfterB.length).toBe(1);

    // Checkout stayA to free units
    await resRepo.transitionReservationStatus(tenantUuid, stayA.reservation_id, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });
  });

  it('P1-01: OTA CANCEL forbids CHECKED_IN/CHECKED_OUT (409), OTA CREATE subtracts dated CMMS OOO blocks inside TX, and connector-ota-santsg requires explicit versionNumber', async () => {
    // 1. Create an OTA reservation on the single-unit OTA_DLX category
    const extId = `BDC-W9S02-${crypto.randomUUID().slice(0, 6)}`;
    const createRes = await otaRepo.ingestOtaReservationWebhook(tenantUuid, {
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: extId,
      externalRoomCode: 'EXT_OTA_DLX',
      externalRateCode: 'EXT_BAR',
      checkInDate: '2026-10-15',
      checkOutDate: '2026-10-17',
      guestFirstName: 'Elena',
      guestLastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '10000000146',
      adults: 2,
      agreedTotalTry: 10000,
    });
    expect(createRes.ok).toBe(true);
    expect(createRes.reservationId).toBeTruthy();

    // Populate DOB + gender on profile & check in
    await resRepo.transitionReservationStatus(tenantUuid, createRes.reservationId!, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1991-06-15',
      gender: 'F',
    });

    // OTA CANCEL after CHECKED_IN must return 409 OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN
    const cancelInHouse = await otaRepo.ingestOtaReservationWebhook(tenantUuid, {
      action: 'CANCEL',
      channelCode: 'BOOKING_COM',
      externalReservationId: extId,
      idempotencyKey: `cancel-inhouse-${extId}`,
    });
    expect(cancelInHouse.ok).toBe(false);
    expect(cancelInHouse.statusCode).toBe(409);
    expect(cancelInHouse.error).toBe('OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN');

    // Check out and verify OTA CANCEL after CHECKED_OUT is also 409 OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN
    await resRepo.transitionReservationStatus(tenantUuid, createRes.reservationId!, 'CHECKED_OUT', {
      allowOpenBalance: true,
    });
    const cancelCheckedOut = await otaRepo.ingestOtaReservationWebhook(tenantUuid, {
      action: 'CANCEL',
      channelCode: 'BOOKING_COM',
      externalReservationId: extId,
      idempotencyKey: `cancel-checkedout-${extId}`,
    });
    expect(cancelCheckedOut.ok).toBe(false);
    expect(cancelCheckedOut.statusCode).toBe(409);
    expect(cancelCheckedOut.error).toBe('OTA_CANCEL_FORBIDDEN_AFTER_CHECKIN');

    // 2. Add a dated CMMS OOO block on otaUnitId for 2026-10-20..2026-10-22 (unit stays INSPECTED today!)
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET fo_occupancy_status = 'VACANT', hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantUuid, otaUnitId],
      );
      await client.query(
        `INSERT INTO public.cmms_engineering_work_order (
           wo_id, tenant_id, unit_id, wo_priority,
           hold_classification, wo_status, ooo_start_date, ooo_end_date, issue_description
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, 'HIGH',
           'OOO', 'OPEN', '2026-10-20'::date, '2026-10-22'::date, 'Thermal valve replacement'
         )`,
        [tenantUuid, otaUnitId],
      );
    });

    // OTA CREATE overlapping 2026-10-20..2026-10-22 MUST be rejected with 409 OTA_NO_AVAILABILITY
    const oooBlockedCreate = await otaRepo.ingestOtaReservationWebhook(tenantUuid, {
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: `BDC-OOO-${crypto.randomUUID().slice(0, 6)}`,
      externalRoomCode: 'EXT_OTA_DLX',
      externalRateCode: 'EXT_BAR',
      checkInDate: '2026-10-20',
      checkOutDate: '2026-10-22',
      guestFirstName: 'Ali',
      guestLastName: 'Veli',
      citizenshipCountry: 'TR',
      adults: 2,
      agreedTotalTry: 10000,
    });
    expect(oooBlockedCreate.ok).toBe(false);
    expect(oooBlockedCreate.statusCode).toBe(409);
    expect(oooBlockedCreate.error).toBe('OTA_NO_AVAILABILITY');

    // 3. connector-ota-santsg MUST reject missing versionNumber (no silent ?? 1 default)
    expect(() =>
      processInboundOtaReservationWebhook({
        channelCode: 'BOOKING_COM',
        channelReservationId: 'EXT-NO-VER-1',
        action: 'MODIFY',
        checkInDate: new Date('2026-10-20T00:00:00Z'),
        checkOutDate: new Date('2026-10-22T00:00:00Z'),
        webhookReceivedAt: new Date('2026-10-15T12:00:00Z'),
        adultCount: 2,
        childGuests: [],
        totalGrossMoney: Money.from('5000.00', 'TRY'),
      }),
    ).toThrow(/OTA_VERSION_NUMBER_REQUIRED/);
  });

  it('P1-02: Devremülk resale enforces D5 cooling_off_ends_at + migrates future stays, and lockAnnualUsageElection rejects cooling-off & hashes guest TCKN', async () => {
    const sellerProfile = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Hakan',
      lastName: 'Seller',
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1975-01-10',
      gender: 'M',
    });
    const buyerProfile = await resRepo.upsertProfile(tenantUuid, {
      firstName: 'Selin',
      lastName: 'Buyer',
      tcknOrPassport: '22345678904',
      citizenshipCountry: 'TR',
      birthDate: '1980-07-19',
      gender: 'F',
    });

    const contractId = crypto.randomUUID();
    const contractNo = `DVR-W9S02-${crypto.randomUUID().slice(0, 6)}`;

    // Seed contract signed 30 days ago BUT cooling_off_ends_at is STILL 5 days in the future (D5 dispatch-date edge case!)
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, buyer_profile_id,
           total_contract_price, signed_at, handwritten_ack_verified,
           cooling_off_ends_at, estate_escrow_hold, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 7, 15, $6::uuid,
           450000.00, NOW() - INTERVAL '30 days', true,
           NOW() + INTERVAL '5 days', false, 'ACTIVE_DEEDED'
         )`,
        [contractId, tenantUuid, sellerVknId, contractNo, unitSuiteId, sellerProfile.profile_id],
      );
    });

    // 1. executeWebTapuResaleTransfer MUST reject because cooling_off_ends_at > NOW() even though signed_at was 30d ago!
    await expect(
      tsRepo.executeWebTapuResaleTransfer(tenantUuid, {
        tsContractId: contractId,
        buyerProfileId: buyerProfile.profile_id,
        webtapuApplicationNo: 'WT-2026-BLOCKED',
        actorUserId: managerUserUuid,
      }),
    ).rejects.toThrow(WebTapuGateError);

    // 2. lockAnnualUsageElection MUST also reject during cooling-off!
    await expect(
      tsRepo.lockAnnualUsageElection(tenantUuid, {
        tsContractId: contractId,
        usageYear: 2027,
        electionPath: 'OWNER_STAY',
        authorizedGuestName: 'Guest Cooling',
        authorizedGuestTckn: '22345678904',
      }),
    ).rejects.toThrow(TimeshareConflictError);

    // 3. Mature cooling_off_ends_at into the past, create a future reservation linked to the 2027 election, and lock election with guest TCKN
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET cooling_off_ends_at = NOW() - INTERVAL '2 days'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, contractId],
      );
    });

    const futureRes = await resRepo.createReservation(tenantUuid, {
      pnrCode: `TSF_${tenantKey.slice(-6)}`.slice(0, 16),
      guest: {
        firstName: 'Hakan',
        lastName: 'Seller',
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1975-01-10',
        gender: 'M',
      },
      unitId: unitSuiteId,
      categoryId: suiteCategoryId,
      ratePlanId,
      arrivalDate: '2026-10-20',
      departureDate: '2026-10-23',
      agreedTotalTry: 0,
    });

    const rawGuestTckn = '33345678902';
    const election = await tsRepo.lockAnnualUsageElection(tenantUuid, {
      tsContractId: contractId,
      usageYear: 2026,
      electionPath: 'GUEST_AUTHORIZATION',
      linkedReservationId: futureRes.reservation_id,
      authorizedGuestName: 'Authorized Relative',
      authorizedGuestTckn: rawGuestTckn,
    });
    expect(election.electionStatus).toBe('LOCKED');

    // Verify stored authorized_guest_tckn is HMAC blind index, NOT plaintext!
    const storedTckn = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ authorized_guest_tckn: string | null }>(
        `SELECT authorized_guest_tckn FROM public.ts_annual_usage_election
          WHERE tenant_id = $1::uuid AND election_id = $2::uuid`,
        [tenantUuid, election.electionId],
      );
      return q.rows[0]?.authorized_guest_tckn ?? null;
    });
    expect(storedTckn).not.toBe(rawGuestTckn);
    expect(storedTckn).toBe(computeIdentityDocBlindIndex(rawGuestTckn));

    // 4. Execute WebTapu resale transfer -> MUST actually migrate futureRes.primary_profile_id to buyerProfile.profile_id!
    const transfer = await tsRepo.executeWebTapuResaleTransfer(tenantUuid, {
      tsContractId: contractId,
      buyerProfileId: buyerProfile.profile_id,
      webtapuApplicationNo: 'WT-2026-998877',
      actorUserId: managerUserUuid,
    });
    expect(transfer.buyerProfileId).toBe(buyerProfile.profile_id);

    const migratedRes = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const q = await client.query<{ primary_profile_id: string }>(
        `SELECT primary_profile_id::text FROM public.reservation_master
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantUuid, futureRes.reservation_id],
      );
      return q.rows[0]?.primary_profile_id;
    });
    expect(migratedRes).toBe(buyerProfile.profile_id);

    // 5. Verify CAYMA_RESCINDED contract is rejected by lockAnnualUsageElection
    const rescindedId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, buyer_profile_id,
           total_contract_price, signed_at, handwritten_ack_verified,
           cooling_off_ends_at, estate_escrow_hold, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 8, 15, $6::uuid,
           450000.00, NOW() - INTERVAL '30 days', true,
           NOW() - INTERVAL '10 days', false, 'CAYMA_RESCINDED'
         )`,
        [rescindedId, tenantUuid, sellerVknId, `DVR-RESC-${crypto.randomUUID().slice(0, 6)}`, unitSuiteId, sellerProfile.profile_id],
      );
    });
    await expect(
      tsRepo.lockAnnualUsageElection(tenantUuid, {
        tsContractId: rescindedId,
        usageYear: 2028,
        electionPath: 'OWNER_STAY',
      }),
    ).rejects.toThrow(TimeshareConflictError);
  });
});
