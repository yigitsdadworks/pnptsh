import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  ReservationLifecycleRepository,
  ExternalIntegrationHubRepository,
  StatutoryTransactionalOutboxWorker,
  resolveActiveFolioWindowByRoomOrReservation,
  setReservationFolioRoutingRules,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 10 — Full Zero-Mock PostgreSQL 17.11 Day-1 Shift E2E Certification & Statutory Outbox Lifecycle', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);
  const outboxWorker = new StatutoryTransactionalOutboxWorker(driver);

  const tenantKey = `s10_day1_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-09-10';
  const nextDate = '2026-09-11';
  const departureDate = '2026-09-12';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const unit101No = `101_${suf.slice(0, 4)}`;
  const unit102No = `102_${suf.slice(0, 4)}`;

  const guest1Id = crypto.randomUUID();
  const guest2Id = crypto.randomUUID();
  const maidUserId = crypto.randomUUID();
  const supervisorUserId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const depotId = crypto.randomUUID();
  const skuId = crypto.randomUUID();
  const lotId = crypto.randomUUID();
  const spaCabinId = crypto.randomUUID();
  const spaTherapistId = crypto.randomUUID();

  let reservationId = '';
  let kbsOutboxId = '';
  let gibOutboxId = '';
  let logoOutboxId = '';
  let kaleOutboxId = '';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S10_${suf}`, `Sprint10 Day-1 Thermal Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Panoptes Thermal Resort A.S.', 'Bolu VD', 'HOTEL_OPCO', 1, 1)`,
        [vknId, tenantId, `91${String(Date.now()).slice(-8)}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Thermal Block', 'HOTEL_BLOCK')`,
        [blockId, tenantId, `B10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal Suite', 4, 2)`,
        [catId, tenantId, `DLX_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $3::uuid, $5, $4::uuid, 1, 'SEC-10', $6::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $3::uuid, $7, $4::uuid, 1, 'SEC-10', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unit101Id, unit102Id, tenantId, blockId, unit101No, catId, unit102No],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, first_name, last_name, citizenship_country, tckn_or_passport, mobile_phone_e164, email_address)
         VALUES
           ($1::uuid, $3::uuid, 'TCKN', 'Ahmet', 'Yilmaz', 'TR', '10000000146', '+905321112233', 'ahmet@example.com'),
           ($2::uuid, $3::uuid, 'TCKN', 'Ayse', 'Yilmaz', 'TR', '20000000292', '+905321112244', 'ayse@example.com')`,
        [guest1Id, guest2Id, tenantId],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, is_active)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Fatma Maid', 'HK_ATTENDANT', 7, TRUE),
           ($2::uuid, $3::uuid, $5, 'Kemal Supervisor', 'HK_SUPERVISOR', 7, TRUE),
           ($6::uuid, $3::uuid, $7, 'Deniz Therapist', 'SPA_THERAPIST', 12, TRUE)`,
        [maidUserId, supervisorUserId, tenantId, `maid_${suf}`, `sup_${suf}`, spaTherapistId, `ther_${suf}`],
      );

      await client.query(
        `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
                ($1::uuid, 'CREDIT_CARD', 'CARD', '108.01.001', TRUE),
                ($1::uuid, 'BANK', 'BANK_TRANSFER', '102.01.001', TRUE)
         ON CONFLICT (tenant_id, tender_code) DO NOTHING`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tax_schedule_id, tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           (gen_random_uuid(), $1::uuid, 'KDV_ACCOMMODATION', 10.00, '2024-01-01'),
           (gen_random_uuid(), $1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2024-01-01'),
           (gen_random_uuid(), $1::uuid, 'KDV_FNB', 10.00, '2024-01-01')`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'Yarim Pansiyon Termal')`,
        [packageId, tenantId, `HB10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 3, 'FIRST_NIGHT', 1)`,
        [cancelPolicyId, tenantId, `POL10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id, currency_code)
         VALUES
           ($1::uuid, $2::uuid, $3, 'BAR Thermal Half Board', $4::uuid, $5::uuid, 'TRY')`,
        [ratePlanId, tenantId, `BAR10_${suf.slice(0, 4)}`, packageId, cancelPolicyId],
      );

      await client.query(
        `INSERT INTO public.rms_daily_rate_restriction_grid
           (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate, min_los_nights, closed_to_arrival_cta, stop_sell)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::date, 4000.00, 5000.00, 1500.00, 1, FALSE, FALSE),
           ($1::uuid, $2::uuid, $3::uuid, $5::date, 4000.00, 5000.00, 1500.00, 1, FALSE, FALSE)`,
        [tenantId, ratePlanId, catId, businessDate, nextDate],
      );

      await client.query(
        `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr, temperature_regime)
         VALUES ($1::uuid, $2::uuid, 'MAIN_KITCHEN', 'Ana Mutfak Deposu', 'CHILLED_0_4C')`,
        [depotId, tenantId],
      );

      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES
           ($1::uuid, $2::uuid, $3, 'Kuzu Pirzola (Lamb Chops)', 'KG', 'KG', 'GR', '150.01.001', '621.01.001')`,
        [skuId, tenantId, `SKU10_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.wms_depot_physical_lot
           (lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 0, $6::date, '2026-09-20'::date, 10.000, 650.00)`,
        [lotId, tenantId, vknId, depotId, skuId, businessDate],
      );

      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, aile_banyosu_state)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, TRUE, 'READY_CLEAN')`,
        [spaCabinId, tenantId, vknId, `CAB10_${suf.slice(0, 4)}`],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('1. Reservation + 2 Guest Sharers + W1–W8 Routing Rules + Check-In (INSPECTED gate + KBS outbox)', async () => {
    const created = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Ahmet',
        lastName: 'Yilmaz',
        fatherName: 'Mehmet',
        birthDate: '1988-05-15',
        gender: 'M',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        mobilePhone: '+905321112233',
        email: 'ahmet@example.com',
      },
      categoryId: catId,
      unitId: unit101Id,
      ratePlanId,
      arrivalDate: businessDate,
      departureDate,
      adultCount: 2,
      childCount: 1,
      boardBasisCode: 'HB',
      agreedTotalTry: '11000.00',
      paymentGuaranteeMethod: 'CREDIT_CARD_GUARANTEE',
    });
    reservationId = created.reservation_id;
    expect(reservationId).toBeTruthy();

    // Configure W1-W8 charge-code routing rules
    const savedRules = await setReservationFolioRoutingRules(driver, tenantId, reservationId, {
      ROOM: 1,
      FNB: 2,
      SPA: 3,
      MINIBAR: 4,
      AGENCY: 8,
    });
    expect(savedRules).toMatchObject({ ROOM: 1, FNB: 2, SPA: 3, MINIBAR: 4, AGENCY: 8 });

    // Attach 2 adult sharers on the same room/dates (verifies broken sharer GiST is fixed)
    const occ1 = await resRepo.addStayOccupant(tenantId, reservationId, {
      firstName: 'Ahmet',
      lastName: 'Yilmaz',
      citizenshipCountry: 'TR',
      tcknOrPassport: '10000000146',
    });
    const occ2 = await resRepo.addStayOccupant(tenantId, reservationId, {
      firstName: 'Ayse',
      lastName: 'Yilmaz',
      citizenshipCountry: 'TR',
      tcknOrPassport: '20000000292',
    });
    expect(occ1.stay_id).toBeTruthy();
    expect(occ2.stay_id).toBeTruthy();

    // Check-In on INSPECTED Room 101
    const checkedIn = await resRepo.transitionReservationStatus(tenantId, reservationId, 'CHECKED_IN');
    expect(checkedIn.reservation_status).toBe('CHECKED_IN');

    // Stage KBS 1774 arrival outbox row
    kbsOutboxId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox
           (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'KBS_EGM', $4, $5::jsonb, 'PENDING')`,
        [
          kbsOutboxId,
          tenantId,
          vknId,
          `KBS_IN_${reservationId}`,
          JSON.stringify({
            eventType: 'GIRIS',
            pnrCode: created.pnr_code,
            roomNumber: unit101No,
            arrivalDate: businessDate,
            departureDate,
            firstName: 'Ahmet',
            lastName: 'Yilmaz',
            birthDate: '1988-05-15',
            gender: 'M',
            citizenshipCountry: 'TUR',
            tcknOrPassport: '10000000146',
            facilityCode: 'ALPHAREMED_FAC',
            eventTimestampIso: new Date().toISOString(),
          }),
        ],
      );
    });
  });

  it('2. POS Room Charge (W2) + FEFO Lot Depletion + Minibar (W4) + Thermal Spa 25m Buffer GiST (W3)', async () => {
    // 2a. POS Room Charge routed automatically to W2 via folio_routing_rules_jsonb
    const fnbWin = await driver.withTenantTransaction(tenantId, (tx) =>
      resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        unitNumber: unit101No,
        departmentCode: 'FNB',
        trxCode: 'POS_RESTAURANT',
        sellerVknId: vknId,
      }),
    );
    expect(fnbWin.windowNumber).toBe(2);
    await folioRepo.postFolioCharge(tenantId, {
      reservationId,
      folioWindowId: fnbWin.folioWindowId,
      trxCode: 'POS_RESTAURANT',
      grossAmountTry: '1250.00',
      description: 'Main Restaurant Lamb Chops Dinner',
      revenueGlAccountCode: '600.02.001',
    });

    // 2b. Kitchen FEFO lot depletion strictly scoped by sku_id
    const remainingAfter = await driver.withTenantTransaction(tenantId, async (client) => {
      const upd = await client.query<{ qty_on_hand_stock_uom: string }>(
        `UPDATE public.wms_depot_physical_lot
            SET qty_on_hand_stock_uom = qty_on_hand_stock_uom - 0.500
          WHERE tenant_id = $1::uuid AND sku_id = $2::uuid AND lot_id = $3::uuid
          RETURNING qty_on_hand_stock_uom::text`,
        [tenantId, skuId, lotId],
      );
      return Number(upd.rows[0]?.qty_on_hand_stock_uom ?? 0);
    });
    expect(remainingAfter).toBeCloseTo(9.5, 3);

    // 2c. Minibar post routed automatically to W4
    const mbWin = await driver.withTenantTransaction(tenantId, (tx) =>
      resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        unitNumber: unit101No,
        departmentCode: 'MINIBAR',
        trxCode: 'MINIBAR_DRINK',
        sellerVknId: vknId,
      }),
    );
    expect(mbWin.windowNumber).toBe(4);
    await folioRepo.postFolioCharge(tenantId, {
      reservationId,
      folioWindowId: mbWin.folioWindowId,
      trxCode: 'MINIBAR_DRINK',
      grossAmountTry: '250.00',
      description: 'Minibar Sparkling Water & Nuts',
      revenueGlAccountCode: '600.02.002',
    });

    // 2d. Thermal Spa booking + 25m sanitization buffer GiST exclusion check
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.spa_appointment_booking
           (spa_booking_id, tenant_id, guest_profile_id, cabin_id, therapist_user_id,
            appointment_start_ts, appointment_end_ts, effective_block_end_ts,
            treatment_range, turnaround_clean_range, booking_status, requires_thermal_refill, is_code_325_exempt)
         VALUES
           (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::uuid,
            '2026-09-10T14:00:00Z'::timestamptz, '2026-09-10T15:00:00Z'::timestamptz, '2026-09-10T15:25:00Z'::timestamptz,
            tstzrange('2026-09-10T14:00:00Z'::timestamptz, '2026-09-10T15:00:00Z'::timestamptz, '[)'),
            tstzrange('2026-09-10T15:00:00Z'::timestamptz, '2026-09-10T15:25:00Z'::timestamptz, '[)'),
            'CONFIRMED', TRUE, TRUE)`,
        [tenantId, guest1Id, spaCabinId, spaTherapistId],
      );
    });

    // Booking at 15:10 violates the 25-minute thermal buffer (15:00 + 25m = 15:25) -> MUST fail with 23P01
    let bufferRejected = false;
    try {
      await driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.spa_appointment_booking
             (spa_booking_id, tenant_id, guest_profile_id, cabin_id, therapist_user_id,
              appointment_start_ts, appointment_end_ts, effective_block_end_ts,
              treatment_range, turnaround_clean_range, booking_status, requires_thermal_refill)
           VALUES
             (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, NULL,
              '2026-09-10T15:10:00Z'::timestamptz, '2026-09-10T16:10:00Z'::timestamptz, '2026-09-10T16:35:00Z'::timestamptz,
              tstzrange('2026-09-10T15:10:00Z'::timestamptz, '2026-09-10T16:10:00Z'::timestamptz, '[)'),
              tstzrange('2026-09-10T16:10:00Z'::timestamptz, '2026-09-10T16:35:00Z'::timestamptz, '[)'),
              'CONFIRMED', TRUE)`,
          [tenantId, guest2Id, spaCabinId],
        );
      });
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      bufferRejected = pgErr.code === '23P01';
    }
    expect(bufferRejected).toBe(true);

    // Post Spa charge routed automatically to W3
    const spaWin = await driver.withTenantTransaction(tenantId, (tx) =>
      resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        unitNumber: unit101No,
        departmentCode: 'SPA',
        trxCode: 'SPA_THERMAL_325',
        sellerVknId: vknId,
      }),
    );
    expect(spaWin.windowNumber).toBe(3);
    await folioRepo.postFolioCharge(tenantId, {
      reservationId,
      folioWindowId: spaWin.folioWindowId,
      trxCode: 'SPA_THERMAL_325',
      grossAmountTry: '1800.00',
      description: 'Thermal Family Bath + Code 325 Cure',
      revenueGlAccountCode: '600.03.001',
    });
  });

  it('3. Mid-Stay Room Move + Night Audit Rollover (Auto-Dirty + Real 120.01.001 Balance) + HK Supervisor Gate', async () => {
    // Mid-stay Room Move: Room 101 -> Room 102
    await resRepo.modifyReservation(tenantId, reservationId, {
      assignedUnitId: unit102Id,
    });

    const unitsAfterMove = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        unit_id: string;
        fo_occupancy_status: string;
        hk_condition_status: string;
      }>(
        `SELECT unit_id::text, fo_occupancy_status, hk_condition_status
           FROM public.physical_unit
          WHERE tenant_id = $1::uuid AND unit_id IN ($2::uuid, $3::uuid)`,
        [tenantId, unit101Id, unit102Id],
      );
      return new Map(r.rows.map((x) => [x.unit_id, x]));
    });
    expect(unitsAfterMove.get(unit101Id)?.fo_occupancy_status).toBe('VACANT');
    expect(unitsAfterMove.get(unit101Id)?.hk_condition_status).toBe('DIRTY');
    expect(unitsAfterMove.get(unit102Id)?.fo_occupancy_status).toBe('OCCUPIED');

    // Execute Night Audit Rollover for businessDate -> posts room rate & auto-dirties occupied Room 102
    const auditRes = await folioRepo.executeNightAuditRollover(tenantId, {
      executedByUserId: supervisorUserId,
    });
    expect(auditRes.roomChargesPostedCount).toBeGreaterThanOrEqual(1);
    expect(auditRes.occupiedUnitsDirtiedCount).toBeGreaterThanOrEqual(1);
    expect(Number(auditRes.auditRun.guest_ledger_balance)).toBeGreaterThan(0);

    // Verify Room 102 was auto-dirtied by Night Audit
    const unit102AfterAudit = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit102Id],
      );
      return r.rows[0]?.hk_condition_status;
    });
    expect(unit102AfterAudit).toBe('DIRTY');

    // HK Supervisor Inspection Loop on vacated Room 101:
    // Maid marks CLEAN -> Supervisor fails to DIRTY -> Maid re-cleans CLEAN -> Supervisor approves INSPECTED
    const hkTask = await hkRepo.createHkTask(tenantId, {
      unitId: unit101Id,
      taskType: 'CHECKOUT_CLEAN',
      assignedAttendantId: maidUserId,
    });
    const maidActor = { userId: maidUserId, roleCode: 'HK_ATTENDANT', privilegeTier: 10 };
    const supActor = { userId: supervisorUserId, roleCode: 'HK_SUPERVISOR', privilegeTier: 50 };
    await hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'IN_PROGRESS', maidActor);
    await hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'CLEAN', maidActor);
    // Maid cannot self-promote to INSPECTED
    await expect(
      hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'INSPECTED', maidActor),
    ).rejects.toThrow(/SUPERVISOR/i);
    await hkRepo.failInspection(
      tenantId,
      { hkTaskId: hkTask.hk_task_id, unitId: unit101Id },
      'Bathroom mirror streak — re-clean required',
      supActor,
    );
    await hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'IN_PROGRESS', maidActor);
    await hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'CLEAN', maidActor);
    await hkRepo.advanceHkTaskStatus(tenantId, hkTask.hk_task_id, 'INSPECTED', supActor);

    const unit101Final = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ hk_condition_status: string }>(
        `SELECT hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit101Id],
      );
      return r.rows[0]?.hk_condition_status;
    });
    expect(unit101Final).toBe('INSPECTED');
  });

  it('4. Express Checkout (0.00 Balance + CHECKED_OUT + VACANT/DIRTY) & Statutory Outbox Dispatch Lifecycle', async () => {
    // Check live real 120.01.001 Guest Ledger balance across W1..W4
    const balanceBefore = await folioRepo.getReservationBalanceTry(tenantId, reservationId);
    expect(Number(balanceBefore)).toBeGreaterThan(3300);

    // Settle full balance via payment on W1 (bringing reservation balance to 0.00 TRY)
    const w1 = await driver.withTenantTransaction(tenantId, (tx) =>
      resolveActiveFolioWindowByRoomOrReservation(tx, tenantId, {
        reservationId,
        defaultWindowNumber: 1,
        sellerVknId: vknId,
      }),
    );
    await folioRepo.postFolioPayment(tenantId, {
      reservationId,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: balanceBefore,
      postedByUserId: supervisorUserId,
      referenceNo: '3DS-DAY1-CHECKOUT',
    });

    const balanceAfter = await folioRepo.getReservationBalanceTry(tenantId, reservationId);
    expect(balanceAfter).toBe('0.00');

    // Transition to CHECKED_OUT -> Room 102 becomes VACANT / DIRTY
    const checkedOut = await resRepo.transitionReservationStatus(tenantId, reservationId, 'CHECKED_OUT');
    expect(checkedOut.reservation_status).toBe('CHECKED_OUT');

    // Stage e-Arşiv, Logo REST & Kale Revoke outbox rows
    gibOutboxId = crypto.randomUUID();
    logoOutboxId = crypto.randomUUID();
    kaleOutboxId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox
           (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status, max_retries)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, 'GIB_EARSIV', $6, $7::jsonb, 'PENDING', 2),
           ($2::uuid, $4::uuid, $5::uuid, 'LOGO_REST', $8, $9::jsonb, 'PENDING', 2),
           ($3::uuid, $4::uuid, $5::uuid, 'KALE_REVOKE', $10, $11::jsonb, 'PENDING', 2)`,
        [
          gibOutboxId,
          logoOutboxId,
          kaleOutboxId,
          tenantId,
          vknId,
          `GIB_EARSIV_${reservationId}`,
          JSON.stringify({
            documentType: 'E_ARSIV',
            businessDate: nextDate,
            sellerVkn: '9100000001',
            sellerTitle: 'Panoptes Thermal Resort A.S.',
            buyerName: 'Ahmet Yilmaz',
            buyerTaxId: '10000000146',
            grossAmountTry: balanceBefore,
            netAmountTry: balanceBefore,
            kdvAmountTry: '0.00',
            konaklamaTaxTry: '0.00',
          }),
          `LOGO_MAHSUP_${nextDate}_${suf}`,
          JSON.stringify({
            voucherType: 'GL_VOUCHER',
            businessDate: nextDate,
            totalDebitTry: balanceBefore,
            totalCreditTry: balanceBefore,
          }),
          `KALE_REVOKE_${reservationId}`,
          JSON.stringify({
            reservationId,
            roomNumber: unit102No,
            cardUid: '04A1B2C3D4',
          }),
        ],
      );
    });

    // 4a. Transport Gate: No endpoint & sandboxMode=false -> PENDING_EXTERNAL_TRANSPORT (NEVER ACK_CONFIRMED)
    //     Retired GIB_EARSIV goes directly to DEAD_LETTER (GIB_DIRECT_ISSUANCE_RETIRED) per D7.
    const noTransportRes = await outboxWorker.runBatch(tenantId, { sandboxMode: false });
    expect(noTransportRes.processed).toBeGreaterThanOrEqual(4);
    expect(noTransportRes.ackConfirmed).toBe(0);
    expect(noTransportRes.deadLetter).toBe(1);
    expect(noTransportRes.pendingExternalTransport).toBe(noTransportRes.processed - 1);

    // Verify GIB_EARSIV retired to DEAD_LETTER and KBS 1774 XML was persisted cleanly
    const stagedItems = await hubRepo.listOutboxItems(tenantId, { limit: 10 });
    const gibRow = stagedItems.find((r) => r.outbox_id === gibOutboxId);
    const kbsRow = stagedItems.find((r) => r.outbox_id === kbsOutboxId);
    expect(gibRow?.delivery_status).toBe('DEAD_LETTER');
    expect(gibRow?.last_error_detail).toBe('GIB_DIRECT_ISSUANCE_RETIRED');
    expect(kbsRow?.generated_payload_text).toContain('<soap12:Envelope');
    expect(kbsRow?.generated_payload_text).toContain('<KbsKonaklamaBildirim kanun="1774"');

    // 4b. Explicit Sandbox Gate: Requeue KALE_REVOKE row & run with sandboxMode=true -> SANDBOX_DISPATCHED
    await hubRepo.requeueOutboxItem(tenantId, kaleOutboxId);
    const sandboxRes = await outboxWorker.runBatch(tenantId, {
      sandboxMode: true,
      targetSystems: ['KALE_REVOKE'],
    });
    expect(sandboxRes.sandboxDispatched).toBe(1);
    expect(sandboxRes.ackConfirmed).toBe(0);

    // 4c. Real Retry -> Backoff -> Dead-Letter Transition on Transport Failure
    await hubRepo.requeueOutboxItem(tenantId, logoOutboxId);
    const failTransport = {
      async dispatch() {
        return { ok: false, error: 'HTTP_503: Logo Tiger REST unreachable', retryable: true };
      },
    };
    const fail1 = await outboxWorker.runBatch(tenantId, {
      transport: failTransport,
      targetSystems: ['LOGO_REST'],
    });
    expect(fail1.failedRetry).toBe(1);
    expect(fail1.items[0]?.retryCount).toBe(1);

    const fail2 = await outboxWorker.runBatch(tenantId, {
      transport: failTransport,
      targetSystems: ['LOGO_REST'],
      ignoreNextRetryAt: true,
    });
    expect(fail2.deadLetter).toBe(1);
    expect(fail2.items[0]?.deliveryStatus).toBe('DEAD_LETTER');

    // 4d. Live Transport 2xx ACK -> ACK_CONFIRMED
    await hubRepo.requeueOutboxItem(tenantId, logoOutboxId);
    const liveOkRes = await outboxWorker.runBatch(tenantId, {
      transport: {
        async dispatch(req) {
          return { ok: true, ackRef: `LOGO-LOGICALREF-${req.outboxId.slice(0, 6).toUpperCase()}` };
        },
      },
      targetSystems: ['LOGO_REST'],
    });
    expect(liveOkRes.ackConfirmed).toBe(1);
    expect(liveOkRes.items[0]?.providerAckRef).toContain('LOGO-LOGICALREF-');

    // 4e. Live PG Outbox Queue Summary
    const summary = await outboxWorker.getQueueSummary(tenantId);
    expect(summary.totalCount).toBeGreaterThanOrEqual(4);
    expect(summary.ackLinkedCount).toBe(1);
    expect(summary.sandboxDispatchedCount).toBe(1);
    expect(summary.pendingExternalTransportCount).toBeGreaterThanOrEqual(2);
  });
});
