import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  OtaChannelManagerRepository,
  PostgresPoolSqlDriver,
  RateRestrictionViolationError,
  ReservationLifecycleRepository,
  RmsRateCalendarRepository,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 04 — Live PostgreSQL 17.11 RMS Restrictions, Child Brackets, Derived Rates & OTA Two-Way Sync', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const rmsRepo = new RmsRateCalendarRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const otaRepo = new OtaChannelManagerRepository(driver);

  const tenantKey = `s04_rms_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-01';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catStdId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polFlexId = crypto.randomUUID();
  const polStrictId = crypto.randomUUID();
  const rpBarId = crypto.randomUUID();
  const rpNrDerivedId = crypto.randomUUID();
  const rpHbDerivedId = crypto.randomUUID();
  const channelId = crypto.randomUUID();
  const webhookSecret = `whsec_s04_${crypto.randomBytes(16).toString('hex')}`;
  const basicApiKey = `apikey_s04_${crypto.randomBytes(12).toString('hex')}`;

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S04_${suf}`, `Sprint04 RMS Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint04 Resort AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `84${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing S04', 'HOTEL_WING')`,
        [blockId, tenantId, `B04_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal', 3, 2)`,
        [catStdId, tenantId, `DLX_${suf}`],
      );
      for (const [uId, uNo] of [
        [unit101Id, '401'],
        [unit102Id, '402'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 4, 'SEC-4', $5::uuid, 'VACANT', 'INSPECTED')`,
          [uId, tenantId, uNo, blockId, catStdId],
        );
      }
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Oda Kahvalti')`,
        [pkgId, tenantId, `PKG_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES
           ($1::uuid, $3::uuid, $4, 0.00, 7, 'FIRST_NIGHT', 100.00),
           ($2::uuid, $3::uuid, $5, 100.00, 30, 'FULL_STAY', 100.00)`,
        [polFlexId, polStrictId, tenantId, `FLEX_${suf}`, `STRICT_${suf}`],
      );

      // Parent BAR plan + 2 derived child plans (NR = BAR * 0.90, HB_DER = BAR + 1200 TRY)
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, parent_rate_plan_id, derived_offset_pct, derived_offset_flat)
         VALUES
           ($1::uuid, $4::uuid, $5, 'Best Available Rate', $8::uuid, $9::uuid, NULL, 0.00, 0.00),
           ($2::uuid, $4::uuid, $6, 'Non-Refundable -10%', $8::uuid, $10::uuid, $1::uuid, -10.00, 0.00),
           ($3::uuid, $4::uuid, $7, 'Half Board +1200', $8::uuid, $9::uuid, $1::uuid, 0.00, 1200.00)`,
        [
          rpBarId,
          rpNrDerivedId,
          rpHbDerivedId,
          tenantId,
          `BAR_${suf}`,
          `NR_${suf}`,
          `HBD_${suf}`,
          pkgId,
          polFlexId,
          polStrictId,
        ],
      );

      // Child-age brackets on BAR (0-24m free = 100% discount; 25-143m = 50% discount)
      await client.query(
        `INSERT INTO public.rms_child_age_bracket
           (tenant_id, rate_plan_id, bracket_code, min_months, max_months, discount_percent, first_child_free, is_active)
         VALUES
           ($1::uuid, $2::uuid, $3, 0, 24, 100.00, false, true),
           ($1::uuid, $2::uuid, $4, 25, 143, 50.00, false, true)`,
        [tenantId, rpBarId, `INF_${suf}`, `CHD_${suf}`],
      );

      // Board-basis supplement for HB (500 TRY/adult, 250 TRY/paid-child)
      await client.query(
        `INSERT INTO public.rms_board_basis_supplement
           (tenant_id, board_basis_code, board_basis_name, adult_supplement_try, child_supplement_try, is_active)
         VALUES ($1::uuid, 'HB', 'Half Board Dinner', 500.00, 250.00, true)`,
        [tenantId],
      );

      // OTA Channel + SKU Mapping (110% rate multiplier)
      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active, webhook_signing_secret, api_key_encrypted)
         VALUES ($1::uuid, $2::uuid, 'BOOKING_COM', 'Booking.com XML', 'https://supply-xml.booking.com/hotels/xml', 15.00, true, $3, $4)`,
        [channelId, tenantId, webhookSecret, basicApiKey],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping
           (tenant_id, channel_id, category_id, rate_plan_id, external_room_code, external_rate_code, rate_multiplier_pct)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'BDC-DLX-01', 'BDC-BAR-STD', 110.00)`,
        [tenantId, channelId, catStdId, rpBarId],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('4.1a — Cascades BAR updates automatically to derived rate plans (NR = BAR*0.90, HBD = BAR+1200)', async () => {
    const res = await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-15',
      singleRate: 3000,
      doubleRate: 4000,
      extraAdultRate: 0, // forces child base ref to doubleRate/2 = 2000.00
      minLosNights: 1,
      maxLosNights: 14,
    });

    expect(res.updatedCount).toBe(6);
    expect(res.cascadedPlansCount).toBe(2);
    expect(res.cascadedRowsCount).toBe(12);

    const nrRows = await rmsRepo.listDailyRates(tenantId, {
      ratePlanId: rpNrDerivedId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-10',
    });
    expect(nrRows[0]?.single_rate).toBe('2700.00');
    expect(nrRows[0]?.double_rate).toBe('3600.00');

    const hbdRows = await rmsRepo.listDailyRates(tenantId, {
      ratePlanId: rpHbDerivedId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-10',
    });
    expect(hbdRows[0]?.single_rate).toBe('4200.00');
    expect(hbdRows[0]?.double_rate).toBe('5200.00');
  });

  it('4.1b — Enforces CTA, CTD, MinLOS, MaxLOS, Stop-Sale on createReservation and logs supervisor override', async () => {
    // Set CTA on 2026-07-10
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-10',
      singleRate: 3000,
      doubleRate: 4000,
      closedToArrival: true,
    });

    await expect(
      resRepo.createReservation(tenantId, {
        guest: { firstName: 'Cta', lastName: 'Blocked' },
        categoryId: catStdId,
        ratePlanId: rpBarId,
        arrivalDate: '2026-07-10',
        departureDate: '2026-07-12',
        adultCount: 2,
      }),
    ).rejects.toThrow(/RESTRICTION_VIOLATION: CTA/);

    // Clear CTA on 2026-07-10, set CTD on 2026-07-12
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-10',
      singleRate: 3000,
      doubleRate: 4000,
      closedToArrival: false,
    });
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-12',
      endDate: '2026-07-12',
      singleRate: 3000,
      doubleRate: 4000,
      closedToDeparture: true,
    });

    await expect(
      resRepo.createReservation(tenantId, {
        guest: { firstName: 'Ctd', lastName: 'Blocked' },
        categoryId: catStdId,
        ratePlanId: rpBarId,
        arrivalDate: '2026-07-10',
        departureDate: '2026-07-12',
        adultCount: 2,
      }),
    ).rejects.toThrow(/RESTRICTION_VIOLATION: CTD/);

    // Clear CTD on 2026-07-12, set MinLOS = 3 & MaxLOS = 4 on 2026-07-10
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-12',
      endDate: '2026-07-12',
      singleRate: 3000,
      doubleRate: 4000,
      closedToDeparture: false,
    });
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-10',
      singleRate: 3000,
      doubleRate: 4000,
      minLosNights: 3,
      maxLosNights: 4,
    });

    try {
      await resRepo.createReservation(tenantId, {
        guest: { firstName: 'MinLos', lastName: 'Blocked' },
        categoryId: catStdId,
        ratePlanId: rpBarId,
        arrivalDate: '2026-07-10',
        departureDate: '2026-07-12',
        adultCount: 2,
      });
      expect.fail('Expected MIN_LOS violation');
    } catch (err) {
      expect(err).toBeInstanceOf(RateRestrictionViolationError);
      expect((err as RateRestrictionViolationError).statusCode).toBe(422);
      expect((err as RateRestrictionViolationError).violationType).toBe('MIN_LOS');
    }

    // Set Stop-Sell on 2026-07-11 -> 3-night stay 10..13 fails STOP_SELL
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-11',
      endDate: '2026-07-11',
      singleRate: 3000,
      doubleRate: 4000,
      stopSell: true,
    });

    await expect(
      resRepo.createReservation(tenantId, {
        guest: { firstName: 'StopSell', lastName: 'Blocked' },
        categoryId: catStdId,
        ratePlanId: rpBarId,
        arrivalDate: '2026-07-10',
        departureDate: '2026-07-13',
        adultCount: 2,
      }),
    ).rejects.toThrow(/RESTRICTION_VIOLATION: STOP_SELL/);

    // Supervisor override succeeds and writes RESTRICTION_OVERRIDE audit event
    const overridden = await resRepo.createReservation(tenantId, {
      guest: { firstName: 'Vip', lastName: 'Override' },
      categoryId: catStdId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-07-10',
      departureDate: '2026-07-12',
      adultCount: 2,
      overrideRestrictions: true,
      overrideReason: 'GM_VIP_EXCEPTION',
    });
    expect(overridden.reservation_status).toBe('CONFIRMED');

    const auditRows = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ action_type: string; reason_code: string }>(
        `SELECT action_type, reason_code FROM public.audit_trail_events
         WHERE tenant_id = $1::uuid AND aggregate_id = $2::uuid AND action_type = 'RESTRICTION_OVERRIDE'`,
        [tenantId, overridden.reservation_id],
      ),
    );
    expect(auditRows.rows.length).toBe(1);
    expect(auditRows.rows[0]?.reason_code).toBe('GM_VIP_EXCEPTION');

    // Clean up reservation & reset restrictions for subsequent pricing tests
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`, [
        tenantId,
        overridden.reservation_id,
      ]);
    });
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-10',
      endDate: '2026-07-15',
      singleRate: 3000,
      doubleRate: 4000,
      extraAdultRate: 0,
      stopSell: false,
      closedToArrival: false,
      closedToDeparture: false,
      minLosNights: 1,
      maxLosNights: 14,
    });
  });

  it('4.1c — Computes exact integer kuruş child-age bracket (0-24m free, 25-143m 50%) & HB board supplement pricing', async () => {
    // 2 adults (4000/night) + 1 infant 12m (0/night) + 1 child 60m (50% of 2000 = 1000/night) on BB for 2 nights = 10000.00 TRY
    const bbQuote = await rmsRepo.quoteStayPricing(tenantId, {
      categoryId: catStdId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-07-10',
      departureDate: '2026-07-12',
      adultCount: 2,
      childAgesMonths: [12, 60],
      boardBasisCode: 'BB',
    });
    expect(bbQuote.ok).toBe(true);
    expect(bbQuote.agreedTotalTry).toBe('10000.00');
    expect(bbQuote.agreedNightlyBreakdownJsonb).toHaveLength(2);
    expect(bbQuote.agreedNightlyBreakdownJsonb[0]?.adultRoomTry).toBe('4000.00');
    expect(bbQuote.agreedNightlyBreakdownJsonb[0]?.childSupplementTry).toBe('1000.00');
    expect(bbQuote.agreedNightlyBreakdownJsonb[0]?.boardSupplementTry).toBe('0.00');

    // Same family on HB (+500/adult * 2 + 250/paid-child * 1 = +1250/night) for 2 nights = 12500.00 TRY
    const hbRes = await resRepo.createReservation(tenantId, {
      guest: { firstName: 'Aile', lastName: 'Yilmaz' },
      categoryId: catStdId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-07-10',
      departureDate: '2026-07-12',
      adultCount: 2,
      childAgesMonths: [12, 60],
      boardBasisCode: 'HB',
    });
    expect(hbRes.agreed_total_try).toBe('12500.00');
    expect(hbRes.agreed_nightly_breakdown_jsonb).toHaveLength(2);
    expect(hbRes.agreed_nightly_breakdown_jsonb?.[0]?.rateTry).toBe('6250.00');

    // Single adult on BB for 2 nights = 3000 * 2 = 6000.00 TRY (exact single_rate, no *0.85 distortion)
    const singleQuote = await rmsRepo.quoteStayPricing(tenantId, {
      categoryId: catStdId,
      ratePlanId: rpBarId,
      arrivalDate: '2026-07-10',
      departureDate: '2026-07-12',
      adultCount: 1,
      boardBasisCode: 'BB',
    });
    expect(singleQuote.agreedTotalTry).toBe('6000.00');

    // Clean up reservation so OTA tests start with 2 clean units
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(`DELETE FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`, [
        tenantId,
        hbRes.reservation_id,
      ]);
    });
  });

  it('4.3 — Enqueues full per-date daily rates & restrictions in OTA_ARI outbox payload', async () => {
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-12',
      endDate: '2026-07-12',
      singleRate: 3000,
      doubleRate: 4000,
      closedToArrival: true,
      minLosNights: 2,
    });

    const push = await otaRepo.pushAriInventoryUpdate(tenantId, channelId, {
      startDate: '2026-07-10',
      days: 3,
    });
    expect(push.mappedCategoryCount).toBe(1);
    const item = push.ariItems[0]!;
    expect(item.dailyAvailability).toHaveLength(3);
    // 110% channel multiplier -> double = 4400.00, single = 3300.00
    expect(item.dailyAvailability[0]?.doubleRateTry).toBe('4400.00');
    expect(item.dailyAvailability[0]?.singleRateTry).toBe('3300.00');
    expect(item.dailyAvailability[2]?.cta).toBe(true);
    expect(item.dailyAvailability[2]?.minLos).toBe(2);

    // Verify persisted in integration_transactional_outbox
    const outboxRes = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ target_system: string; payload_jsonb: Record<string, unknown> }>(
        `SELECT target_system, payload_jsonb FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, push.outboxId],
      ),
    );
    expect(outboxRes.rows[0]?.target_system).toBe('OTA_ARI');
    const outboxItems = (outboxRes.rows[0]?.payload_jsonb['ariItems'] as Array<Record<string, unknown>>) ?? [];
    expect(outboxItems.length).toBe(1);

    // Clear CTA on 2026-07-12 for OTA webhook tests
    await rmsRepo.bulkUpsertDailyRates(tenantId, {
      ratePlanId: rpBarId,
      categoryId: catStdId,
      startDate: '2026-07-12',
      endDate: '2026-07-12',
      singleRate: 3000,
      doubleRate: 4000,
      closedToArrival: false,
      minLosNights: 1,
    });
  });

  it('4.4 — Verifies HMAC-SHA256 & BasicAuth credentials and processes CREATE, replay, MODIFY & CANCEL idempotently', async () => {
    const createBody = JSON.stringify({
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-998877',
      externalRoomCode: 'BDC-DLX-01',
      externalRateCode: 'BDC-BAR-STD',
      checkInDate: '2026-07-10',
      checkOutDate: '2026-07-12',
      adults: 2,
      guestName: 'Hans Mueller',
      citizenshipCountry: 'DE',
    });
    const validSig = crypto.createHmac('sha256', webhookSecret).update(createBody, 'utf8').digest('hex');

    // Valid HMAC succeeds
    const authOk = await otaRepo.verifyWebhookCredentials(tenantId, {
      channelCode: 'BOOKING_COM',
      rawBody: createBody,
      signatureHeader: `sha256=${validSig}`,
    });
    expect(authOk.authenticated).toBe(true);
    expect(authOk.authMethod).toBe('HMAC_SHA256');

    // Tampered signature rejected
    const authBad = await otaRepo.verifyWebhookCredentials(tenantId, {
      channelCode: 'BOOKING_COM',
      rawBody: createBody,
      signatureHeader: `sha256=${'0'.repeat(64)}`,
    });
    expect(authBad.authenticated).toBe(false);
    expect(authBad.reason).toBe('INVALID_HMAC_SIGNATURE');

    // Valid BasicAuth succeeds
    const basicHeader = `Basic ${Buffer.from(`booking:${basicApiKey}`).toString('base64')}`;
    const authBasic = await otaRepo.verifyWebhookCredentials(tenantId, {
      channelCode: 'BOOKING_COM',
      rawBody: createBody,
      authorizationHeader: basicHeader,
    });
    expect(authBasic.authenticated).toBe(true);
    expect(authBasic.authMethod).toBe('BASIC_AUTH');

    // 1. CREATE
    const created = await otaRepo.ingestOtaReservationWebhook(
      tenantId,
      JSON.parse(createBody),
      { authMethod: 'HMAC_SHA256', signatureSha256: validSig },
    );
    expect(created.ok).toBe(true);
    expect(created.statusCode).toBe(201);
    expect(created.idempotentReplay).toBe(false);
    expect(created.agreedTotalTry).toBe('8000.00');
    expect(created.reservationId).toBeTruthy();

    // 2. Replay same CREATE -> idempotentReplay = true, same reservationId
    const replayed = await otaRepo.ingestOtaReservationWebhook(
      tenantId,
      JSON.parse(createBody),
      { authMethod: 'HMAC_SHA256', signatureSha256: validSig },
    );
    expect(replayed.ok).toBe(true);
    expect(replayed.idempotentReplay).toBe(true);
    expect(replayed.reservationId).toBe(created.reservationId);

    // 3. MODIFY -> extend stay by 1 night (2026-07-10 .. 2026-07-13 = 3 nights = 12000.00 TRY)
    const modified = await otaRepo.ingestOtaReservationWebhook(
      tenantId,
      {
        action: 'MODIFY',
        channelCode: 'BOOKING_COM',
        externalReservationId: 'BDC-998877',
        checkInDate: '2026-07-10',
        checkOutDate: '2026-07-13',
        adults: 2,
      },
      { authMethod: 'HMAC_SHA256' },
    );
    expect(modified.ok).toBe(true);
    expect(modified.statusCode).toBe(200);
    expect(modified.agreedTotalTry).toBe('12000.00');

    // 4. CANCEL -> transitions to CANCELLED and releases unit to VACANT
    const cancelled = await otaRepo.ingestOtaReservationWebhook(
      tenantId,
      {
        action: 'CANCEL',
        channelCode: 'BOOKING_COM',
        externalReservationId: 'BDC-998877',
        cancellationReason: 'GUEST_CANCELLED_ON_BOOKING_COM',
      },
      { authMethod: 'HMAC_SHA256' },
    );
    expect(cancelled.ok).toBe(true);
    expect(cancelled.reservationStatus).toBe('CANCELLED');

    const dbRes = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ reservation_status: string; fo_occupancy_status: string | null }>(
        `SELECT r.reservation_status, u.fo_occupancy_status
         FROM public.reservation_master r
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantId, created.reservationId],
      ),
    );
    expect(dbRes.rows[0]?.reservation_status).toBe('CANCELLED');
    expect(dbRes.rows[0]?.fo_occupancy_status).toBe('VACANT');
  });

  it('W7-08.4 (D3): OTA reservation ingest discards card fields; stored reservation and outbox payloads contain none of the card values', async () => {
    const testCardPan = '4532015112830366';
    const testCvv = '847';
    const testExpiry = '12/2029';
    const payloadWithCard = {
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-VCC-DISCARD-01',
      idempotencyKey: 'BDC-VCC-DISCARD-01-V1',
      externalRoomCode: 'BDC-DLX-01',
      externalRateCode: 'BDC-BAR-STD',
      checkInDate: '2026-07-10',
      checkOutDate: '2026-07-12',
      adults: 2,
      boardBasis: 'BB',
      guestFirstName: 'Eren',
      guestLastName: 'Kaya',
      citizenshipCountry: 'TR',
      cardNumber: testCardPan,
      rawCardNumber: testCardPan,
      cvv: testCvv,
      rawCvv: testCvv,
      expiry: testExpiry,
      cardExpiry: testExpiry,
    };

    const ingested = await otaRepo.ingestOtaReservationWebhook(
      tenantId,
      payloadWithCard as unknown as Parameters<typeof otaRepo.ingestOtaReservationWebhook>[1],
      { authMethod: 'HMAC_SHA256' },
    );
    expect(ingested.ok).toBe(true);
    expect(ingested.reservationId).toBeTruthy();

    // Assert stored reservation row and all outbox payloads contain none of the card values
    const persisted = await driver.withTenantTransaction(tenantId, async (client) => {
      const resRow = await client.query(
        `SELECT * FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, ingested.reservationId],
      );
      const outboxRows = await client.query(
        `SELECT payload_jsonb FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      return { resRow: resRow.rows[0], outboxRows: outboxRows.rows };
    });

    const combinedJson = JSON.stringify(persisted);
    expect(combinedJson).not.toContain(testCardPan);
    expect(combinedJson).not.toContain(testCvv);
    expect(combinedJson).not.toContain(testExpiry);
  });
});
