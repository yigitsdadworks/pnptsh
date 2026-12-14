import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  RmsPaceForecastRepository,
  RmsPaceForecastError,
  RmsRateCalendarRepository,
  computeAdditivePickupForecast,
  toDeterministicUuid,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function addDays(isoDate: string, delta: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`) + delta * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

describe('Wave-7 Sprint 09 — RMS Pace Forecast & BAR Threshold Rules (Live PostgreSQL)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const paceRepo = new RmsPaceForecastRepository(driver);
  const rateRepo = new RmsRateCalendarRepository(driver);

  const suf = crypto.randomUUID().slice(0, 8);
  const tenantAKey = `w7s09_a_${suf}`;
  const tenantBKey = `w7s09_b_${suf}`;
  const businessDate = '2026-11-12';

  let tenantAUuid = '';
  let tenantBUuid = '';
  let categoryAUuid = '';
  let ratePlanAUuid = '';
  let profileAUuid = '';
  let unitA1Uuid = '';
  let unitA2Uuid = '';
  let staffAUuid = '';
  let blockAUuid = '';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      const baseA = await seedSisterAppBaselineFixtureTx(client, tenantAKey, businessDate);
      tenantAUuid = baseA.tenantUuid;
      categoryAUuid = baseA.categoryUuid;
      profileAUuid = baseA.profileUuid;
      unitA1Uuid = baseA.unitUuid;
      staffAUuid = baseA.staffUserUuid;
      blockAUuid = baseA.blockUuid;
      ratePlanAUuid = toDeterministicUuid(`rp:${tenantAUuid}`, 'BAR_STANDARD');

      // Remove baseline's default reservation so OTB counts are 100% controlled by this test
      await client.query(`DELETE FROM public.reservation_stay_occupant WHERE tenant_id = $1::uuid`, [tenantAUuid]);
      await client.query(`DELETE FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`, [tenantAUuid]);
      await client.query(`DELETE FROM public.folio_window WHERE tenant_id = $1::uuid`, [tenantAUuid]);
      await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tenantAUuid]);

      // Add a second physical unit so hotel capacity is 2 rooms
      unitA2Uuid = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, unit_number, floor_number,
           hk_section_code, hk_condition_status, fo_occupancy_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, '102', 1, 'SEC-1', 'CLEAN', 'VACANT'
         )`,
        [unitA2Uuid, tenantAUuid, blockAUuid, categoryAUuid],
      );

      const baseB = await seedSisterAppBaselineFixtureTx(client, tenantBKey, businessDate);
      tenantBUuid = baseB.tenantUuid;
    });
  });

  afterAll(async () => {
    try {
      await driver.withTransaction(async (client) => {
        await client.query(`SET LOCAL session_replication_role = 'replica'`);
        for (const tId of [tenantAUuid, tenantBUuid].filter(Boolean)) {
          await client.query(`DELETE FROM public.rms_bar_threshold_rule WHERE tenant_id = $1::uuid`, [tId]);
          await client.query(`DELETE FROM public.rms_pace_forecast_snapshot WHERE tenant_id = $1::uuid`, [tId]);
          await client.query(`DELETE FROM public.rms_daily_rate_restriction_grid WHERE tenant_id = $1::uuid`, [tId]);
          await client.query(`DELETE FROM public.cmms_engineering_work_order WHERE tenant_id = $1::uuid`, [tId]);
          await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid`, [tId]);
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tId]);
        }
      });
    } finally {
      await driver.close();
    }
  });

  it('1. Pure computeAdditivePickupForecast handles insufficient history, odd/even medians, rounding half away from zero, and GREATEST(0) guard', () => {
    // 3 samples -> OTB_ONLY_INSUFFICIENT_HISTORY
    expect(computeAdditivePickupForecast(12, [1, 2, 3])).toEqual({
      forecastRooms: 12,
      method: 'OTB_ONLY_INSUFFICIENT_HISTORY',
      sampleCount: 3,
    });

    // [2,4,6,8] with OTB 10 -> median 5 -> 15
    expect(computeAdditivePickupForecast(10, [2, 4, 6, 8])).toEqual({
      forecastRooms: 15,
      method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
      sampleCount: 4,
    });

    // [-3,-1,0,2,5] with OTB 1 -> median 0 -> 1
    expect(computeAdditivePickupForecast(1, [-3, -1, 0, 2, 5])).toEqual({
      forecastRooms: 1,
      method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
      sampleCount: 5,
    });

    // [-9,-9,-9,-9] with OTB 4 -> 0 (GREATEST guard)
    expect(computeAdditivePickupForecast(4, [-9, -9, -9, -9])).toEqual({
      forecastRooms: 0,
      method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
      sampleCount: 4,
    });

    // [1,1,2,2] -> mean of middle two is 1.5 -> round half away from zero = 2
    expect(computeAdditivePickupForecast(10, [1, 1, 2, 2])).toEqual({
      forecastRooms: 12,
      method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
      sampleCount: 4,
    });

    // [-2,-2,-1,-1] -> mean of middle two is -1.5 -> round half away from zero = -2
    expect(computeAdditivePickupForecast(10, [-2, -2, -1, -1])).toEqual({
      forecastRooms: 8,
      method: 'ADDITIVE_PICKUP_MEDIAN_DOW8W',
      sampleCount: 4,
    });
  });

  it('2. Live capture counts active OTB by segment + ALL, computes grid-valued revenue and unpriced room-nights, and is idempotent', async () => {
    const d1 = addDays(businessDate, 1); // 2026-11-13
    const d2 = addDays(businessDate, 2); // 2026-11-14
    const d3 = addDays(businessDate, 3); // 2026-11-15

    // Insert 3 CONFIRMED reservations (2 OTA_BOOKING, 1 DIRECT) + 1 CANCELLED
    // Grid row exists ONLY for d1 (double_rate = 3500.00); d2 has no grid row
    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid (
           tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate,
           extra_adult_rate, bid_hurdle_price, stop_sell, closed_to_arrival_cta,
           closed_to_departure_ctd, min_los_nights, max_los_nights
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::date, 2800.00, 3500.00,
           800.00, 1000.00, FALSE, FALSE, FALSE, 1, 30
         )`,
        [tenantAUuid, ratePlanAUuid, categoryAUuid, d1],
      );

      // Res 1: OTA_BOOKING, d1..d3 (nights: d1, d2) -> priced on d1, unpriced on d2
      await client.query(
        `INSERT INTO public.reservation_master (
           tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date, reservation_status, is_day_use_gunubirlik
         ) VALUES
           ($1::uuid, 'PNR-OTA-1', $2::uuid, $3::uuid, $4::uuid, 'OTA_BOOKING', $5::date, $7::date, 'CONFIRMED', FALSE),
           ($1::uuid, 'PNR-OTA-2', $2::uuid, $3::uuid, $4::uuid, 'OTA_BOOKING', $5::date, $6::date, 'CONFIRMED', FALSE),
           ($1::uuid, 'PNR-DIR-1', $2::uuid, $3::uuid, NULL,     'DIRECT',      $5::date, $6::date, 'CONFIRMED', FALSE),
           ($1::uuid, 'PNR-CAN-1', $2::uuid, $3::uuid, $4::uuid, 'OTA_BOOKING', $5::date, $7::date, 'CANCELLED', FALSE)`,
        [tenantAUuid, profileAUuid, categoryAUuid, ratePlanAUuid, d1, d2, d3],
      );
    });

    const firstCapture = await paceRepo.captureLivePaceSnapshot(tenantAUuid);
    expect(firstCapture.snapshotDate).toBe(businessDate);
    expect(firstCapture.rowsWritten).toBeGreaterThanOrEqual(90);

    const report = await paceRepo.getPaceReport(tenantAUuid, { horizonDays: 10 });
    expect(report.snapshotDate).toBe(businessDate);
    expect(report.rows.length).toBe(10);

    const rowD1 = report.rows.find((r) => r.stayDate === d1)!;
    expect(rowD1.otbRooms).toBe(3); // 2 OTA + 1 DIRECT (CANCELLED excluded)
    expect(rowD1.unpricedRoomNights).toBe(1); // DIRECT has NULL rate_plan_id
    expect(rowD1.otbRevenueTry).toBe('7000.00'); // 2 priced nights * 3500.00
    expect(rowD1.capacityRooms).toBe(2);

    const rowD2 = report.rows.find((r) => r.stayDate === d2)!;
    expect(rowD2.otbRooms).toBe(1); // only PNR-OTA-1 stays night d2
    expect(rowD2.unpricedRoomNights).toBe(1); // no grid row for d2
    expect(rowD2.otbRevenueTry).toBe('0.00');

    const segD1 = await paceRepo.listPaceBySegment(tenantAUuid, d1);
    expect(segD1.rows.map((s) => s.segmentCode)).toEqual(['ALL', 'DIRECT', 'OTA_BOOKING']);
    expect(segD1.rows.find((s) => s.segmentCode === 'OTA_BOOKING')?.otbRooms).toBe(2);
    expect(segD1.rows.find((s) => s.segmentCode === 'DIRECT')?.otbRooms).toBe(1);

    // Re-run capture -> idempotent row count
    const secondCapture = await paceRepo.captureLivePaceSnapshot(tenantAUuid);
    expect(secondCapture.rowsWritten).toBe(firstCapture.rowsWritten);
  });

  it('3. Capacity deducts CMMS OOO work orders covering the target stay date', async () => {
    const d4 = addDays(businessDate, 4); // 2026-11-16
    const d5 = addDays(businessDate, 5); // 2026-11-17

    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      await client.query(
        `INSERT INTO public.cmms_engineering_work_order (
           tenant_id, unit_id, wo_priority, wo_status,
           hold_classification, ooo_start_date, ooo_end_date, issue_description
         ) VALUES (
           $1::uuid, $2::uuid, 'HIGH', 'OPEN',
           'OOO', $3::date, $4::date, 'HVAC coil replacement OOO test'
         )`,
        [tenantAUuid, unitA2Uuid, d4, d5],
      );
    });

    await paceRepo.captureLivePaceSnapshot(tenantAUuid);
    const report = await paceRepo.getPaceReport(tenantAUuid, { horizonDays: 10 });
    const rowD4 = report.rows.find((r) => r.stayDate === d4)!;
    const rowD5 = report.rows.find((r) => r.stayDate === d5)!;

    expect(rowD4.capacityRooms).toBe(1); // 2 units - 1 OOO
    expect(rowD5.capacityRooms).toBe(2); // OOO ends at d5 (exclusive)
  });

  it('4. Historical reconstruction respects created_at and cancelled_at, and live capture never overwrites RECONSTRUCTED rows', async () => {
    const sMinus10 = addDays(businessDate, -10);
    const sMinus5 = addDays(businessDate, -5);
    const sMinus2 = addDays(businessDate, -2);
    const sMinus1 = addDays(businessDate, -1);
    const stayT = addDays(businessDate, 6);
    const stayTNext = addDays(businessDate, 7);

    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
           channel_source_code, arrival_date, departure_date, reservation_status,
           is_day_use_gunubirlik, created_at, cancelled_at
         ) VALUES (
           $1::uuid, 'PNR-HIST-CAN', $2::uuid, $3::uuid, $4::uuid,
           'DIRECT', $5::date, $6::date, 'CANCELLED',
           FALSE, ($7::date + TIME '10:00:00') AT TIME ZONE 'UTC', ($8::date + TIME '12:00:00') AT TIME ZONE 'UTC'
         )`,
        [tenantAUuid, profileAUuid, categoryAUuid, ratePlanAUuid, stayT, stayTNext, sMinus10, sMinus2],
      );
    });

    const recon = await paceRepo.reconstructHistoricalPace(tenantAUuid, {
      fromSnapshotDate: sMinus5,
      toSnapshotDate: sMinus1,
    });
    expect(recon.rowsWritten).toBeGreaterThan(0);
    expect(recon.limitation).toContain('date-shifted');

    // Check reconstructed OTB for stayT at snapshot S-5 (before cancel) vs S-1 (after cancel)
    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      const checkRes = await client.query<{ snapshot_date: string; otb_rooms: number; capture_source: string }>(
        `SELECT TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date, otb_rooms, capture_source
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND target_stay_date = $2::date
            AND segment_code = 'ALL'
            AND snapshot_date IN ($3::date, $4::date)
          ORDER BY snapshot_date ASC`,
        [tenantAUuid, stayT, sMinus5, sMinus1],
      );
      expect(checkRes.rows).toEqual([
        { snapshot_date: sMinus5, otb_rooms: 1, capture_source: 'RECONSTRUCTED' },
        { snapshot_date: sMinus1, otb_rooms: 0, capture_source: 'RECONSTRUCTED' },
      ]);
    });

    // Insert a RECONSTRUCTED row on today's businessDate for stayDate = D+20 and ensure live capture does NOT overwrite it
    const d20 = addDays(businessDate, 20);
    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      await client.query(
        `UPDATE public.rms_pace_forecast_snapshot
            SET otb_rooms = 77, capture_source = 'RECONSTRUCTED'
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND target_stay_date = $3::date
            AND segment_code = 'ALL'`,
        [tenantAUuid, businessDate, d20],
      );
    });

    await paceRepo.captureLivePaceSnapshot(tenantAUuid);

    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      const preserved = await client.query<{ otb_rooms: number; capture_source: string }>(
        `SELECT otb_rooms, capture_source
           FROM public.rms_pace_forecast_snapshot
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND target_stay_date = $3::date
            AND segment_code = 'ALL'`,
        [tenantAUuid, businessDate, d20],
      );
      expect(preserved.rows[0]).toEqual({ otb_rooms: 77, capture_source: 'RECONSTRUCTED' });
    });
  });

  it('5. Additive pickup forecast computes median over 8 prior same-weekday samples', async () => {
    const targetT = addDays(businessDate, 10); // lead L = 10
    const lead = 10;
    // Known pickups across 8 weeks: [1, 2, 3, 4, 6, 7, 8, 9] -> middle two are 4 & 6 -> median = 5
    const pickups = [1, 2, 3, 4, 6, 7, 8, 9];

    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      // Ensure targetT on businessDate has otb_rooms = 2 (capture_source = LIVE)
      await client.query(
        `UPDATE public.rms_pace_forecast_snapshot
            SET otb_rooms = 2, capacity_rooms = 10
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND target_stay_date = $3::date
            AND segment_code = 'ALL'`,
        [tenantAUuid, businessDate, targetT],
      );

      for (let k = 1; k <= 8; k += 1) {
        const tk = addDays(targetT, -7 * k);
        // Only T_k < businessDate are eligible; for k=1, targetT - 7 = D+3 >= D (not eligible),
        // wait: targetT = D+10 -> k=1 is D+3 (>= D), k=2..8 are D-4..D-46 (7 samples).
        // Let's use targetT = businessDate + 3 so k=1..8 are ALL < businessDate (8 samples)!
        void tk;
      }
    });

    // Use targetT3 = businessDate + 3 (lead L = 3) so all k=1..8 (D-4, D-11, ..., D-53) are strictly < businessDate
    const targetT3 = addDays(businessDate, 3);
    const lead3 = 3;
    await driver.withTenantTransaction(tenantAUuid, async (client) => {
      await client.query(
        `UPDATE public.rms_pace_forecast_snapshot
            SET otb_rooms = 2, capacity_rooms = 10
          WHERE tenant_id = $1::uuid
            AND snapshot_date = $2::date
            AND target_stay_date = $3::date
            AND segment_code = 'ALL'`,
        [tenantAUuid, businessDate, targetT3],
      );

      for (let k = 1; k <= 8; k += 1) {
        const tk = addDays(targetT3, -7 * k);
        const snapAtLead = addDays(tk, -lead3);
        const baseOtb = 3;
        const finalOtb = baseOtb + pickups[k - 1]!;

        await client.query(
          `INSERT INTO public.rms_pace_forecast_snapshot (
             tenant_id, snapshot_date, target_stay_date, segment_code,
             otb_rooms, otb_room_revenue_try, forecast_final_rooms, capacity_rooms,
             capture_source, forecast_method
           ) VALUES
             ($1::uuid, $2::date, $3::date, 'ALL', $4, 0, $4, 10, 'RECONSTRUCTED', 'NONE'),
             ($1::uuid, $3::date, $3::date, 'ALL', $5, 0, $5, 10, 'RECONSTRUCTED', 'NONE')
           ON CONFLICT (tenant_id, snapshot_date, target_stay_date, segment_code)
           DO UPDATE SET otb_rooms = EXCLUDED.otb_rooms`,
          [tenantAUuid, snapAtLead, tk, baseOtb, finalOtb],
        );
      }
    });
    void lead;

    await paceRepo.computeForecastForSnapshot(tenantAUuid, businessDate);
    const report = await paceRepo.getPaceReport(tenantAUuid, { horizonDays: 10 });
    const rowT3 = report.rows.find((r) => r.stayDate === targetT3)!;
    expect(rowT3.forecastSampleCount).toBe(8);
    expect(rowT3.forecastMethod).toBe('ADDITIVE_PICKUP_MEDIAN_DOW8W');
    expect(rowT3.forecastRooms).toBe(7); // otb 2 + median 5 = 7
    expect(rowT3.forecastOccupancyPct).toBe('70.00'); // 7 / 10 * 100
  });

  it('6. BAR rules block overlap (409), generate recommendations, apply server-computed rates preserving restrictions, and ignore tampered client rates', async () => {
    const targetT3 = addDays(businessDate, 3); // forecastOccupancyPct = 70.00%

    const ruleLow = await paceRepo.createBarRule(tenantAUuid, {
      categoryId: categoryAUuid,
      ratePlanId: ratePlanAUuid,
      occupancyFromPct: 0,
      occupancyToPct: 60,
      singleRate: 2100,
      doubleRate: 2600,
      createdByUserId: staffAUuid,
    });
    expect(ruleLow.occupancyFromPct).toBe('0.00');

    // Overlapping rule -> 409 RMS_BAR_RULE_OVERLAP
    await expect(
      paceRepo.createBarRule(tenantAUuid, {
        categoryId: categoryAUuid,
        ratePlanId: ratePlanAUuid,
        occupancyFromPct: 50,
        occupancyToPct: 80,
        singleRate: 3000,
        doubleRate: 3500,
        createdByUserId: staffAUuid,
      }),
    ).rejects.toMatchObject({
      code: 'RMS_BAR_RULE_OVERLAP',
      statusCode: 409,
    });

    const ruleHigh = await paceRepo.createBarRule(tenantAUuid, {
      categoryId: categoryAUuid,
      ratePlanId: ratePlanAUuid,
      occupancyFromPct: 60,
      occupancyToPct: 100,
      singleRate: 4100,
      doubleRate: 4800,
      createdByUserId: staffAUuid,
    });

    // Seed an existing grid row on targetT3 with min_los_nights=3, stop_sell=true
    await rateRepo.bulkUpsertDailyRates(tenantAUuid, {
      ratePlanId: ratePlanAUuid,
      categoryId: categoryAUuid,
      startDate: targetT3,
      endDate: targetT3,
      singleRate: 2500,
      doubleRate: 3000,
      minLosNights: 3,
      stopSell: true,
      closedToArrival: true,
    });

    const recs = await paceRepo.getBarRecommendations(tenantAUuid, { horizonDays: 10 });
    const recT3 = recs.rows.find(
      (r) => r.stayDate === targetT3 && r.categoryId === categoryAUuid && r.ratePlanId === ratePlanAUuid,
    );
    expect(recT3).toBeDefined();
    expect(recT3?.ruleId).toBe(ruleHigh.ruleId);
    expect(recT3?.forecastOccupancyPct).toBe('70.00');
    expect(recT3?.recommendedSingleRate).toBe('4100.00');
    expect(recT3?.recommendedDoubleRate).toBe('4800.00');
    expect(recT3?.changed).toBe(true);

    // Apply with a tampered client rate in the item object (must be ignored!)
    const tamperedItem = {
      stayDate: targetT3,
      categoryId: categoryAUuid,
      ratePlanId: ratePlanAUuid,
      singleRate: 1,
      doubleRate: 1,
    } as unknown as { stayDate: string; categoryId: string; ratePlanId: string };

    const applied = await paceRepo.applyBarRecommendations(
      tenantAUuid,
      { items: [tamperedItem], actorUserId: staffAUuid },
      rateRepo,
    );
    expect(applied.appliedCount).toBe(1);
    expect(applied.skipped).toEqual([]);

    const gridAfter = await rateRepo.listDailyRates(tenantAUuid, {
      ratePlanId: ratePlanAUuid,
      categoryId: categoryAUuid,
      startDate: targetT3,
      endDate: targetT3,
    });
    expect(gridAfter.length).toBe(1);
    expect(gridAfter[0]!.single_rate).toBe('4100.00');
    expect(gridAfter[0]!.double_rate).toBe('4800.00');
    expect(gridAfter[0]!.min_los_nights).toBe(3);
    expect(gridAfter[0]!.stop_sell).toBe(true);
    expect(gridAfter[0]!.closed_to_arrival_cta).toBe(true);

    // Deactivate rule and verify 404 on second deactivation
    const deact = await paceRepo.deactivateBarRule(tenantAUuid, ruleLow.ruleId, staffAUuid);
    expect(deact.ruleId).toBe(ruleLow.ruleId);
    await expect(
      paceRepo.deactivateBarRule(tenantAUuid, ruleLow.ruleId, staffAUuid),
    ).rejects.toBeInstanceOf(RmsPaceForecastError);
  });

  it('7. RLS isolates rms_pace_forecast_snapshot and rms_bar_threshold_rule under app_user', async () => {
    await driver.withTransaction(async (client) => {
      const roleExistsRes = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') AS exists`,
      );
      expect(roleExistsRes.rows[0]?.exists).toBe(true);

      await client.query(`SET LOCAL ROLE app_user`);
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantBUuid]);

      const paceVisible = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.rms_pace_forecast_snapshot WHERE tenant_id = $1::uuid`,
        [tenantAUuid],
      );
      expect(paceVisible.rows[0]?.cnt).toBe(0);

      const rulesVisible = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.rms_bar_threshold_rule WHERE tenant_id = $1::uuid`,
        [tenantAUuid],
      );
      expect(rulesVisible.rows[0]?.cnt).toBe(0);
    });
  });
});
