import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_PRE_ARRIVAL_STATUSES,
  INVENTORY_HOLDING_STATUSES,
} from '@panoptesh/contracts';
import {
  ALLOWED_RESERVATION_STATUS_TRANSITIONS,
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  NightAuditAuthorizationError,
  NightAuditPrecheckError,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  checkSubjectFiscalRetentionTx,
  depleteFefoBySkuAtomicTx,
} from '../index.js';
import { persistHkTurnoverTx } from '../../../../apps/staff-mobile-pwa/src/staff-pwa-server.js';
import { StationSessionBinder } from '../../../../apps/station-usb-bridge/src/index.js';
import { UI_ACTION_RPC_REGISTRY } from '../../../ui/src/ui-action-registry.js';

const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-15 Sprint 05 — Reservation Canonical Statuses, WMS HACCP/Multi-Depot, HK, Spa, USB Bridge & UI Ops (Live PG)', () => {
  const driver = new PostgresPoolSqlDriver(DATABASE_URL);
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const fnbSpaRepo = new CanonicalFnbSpaRepository(driver);

  const suf = crypto.randomBytes(4).toString('hex');
  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const unit103Id = crypto.randomUUID();
  const supervisorUserId = crypto.randomUUID();
  const receptionistUserId = crypto.randomUUID();
  const guest1Id = crypto.randomUUID();
  const guest2Id = crypto.randomUUID();
  const guest3Id = crypto.randomUUID();
  const depotMinibarId = crypto.randomUUID();
  const depotKitchenId = crypto.randomUUID();
  const skuId = crypto.randomUUID();
  const expiredLotId = crypto.randomUUID();
  const freshMinibarLotId = crypto.randomUUID();
  const kitchenLotId = crypto.randomUUID();
  const spaCabinNonThermalId = crypto.randomUUID();
  const spaCabinThermalId = crypto.randomUUID();
  const spaSvcNonThermalId = crypto.randomUUID();
  const spaSvcThermalId = crypto.randomUUID();
  const businessDate = '2026-08-10';

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date, timezone)
         VALUES ($1::uuid, $2, $3, $4::date, 'Europe/Istanbul')`,
        [tenantId, `W15S05_${suf}`, `Wave15 Sprint05 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave15 S05 Resort A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantId, `85${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2024-01-01'::date),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, '2024-01-01'::date),
           ($1::uuid, 'KDV_ALCOHOL_GENERAL', 20.0000, '2024-01-01'::date)`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.folio_tender_gl_account
           (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
         VALUES ($1::uuid, 'WIRE_TRY', 'BANK_TRANSFER', '102.01.001', true)`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, is_active)
         VALUES
           ($1::uuid, $3::uuid, $4, 'FOM Supervisor', 'D05_FRONT_OFFICE_MANAGER', 5, true),
           ($2::uuid, $3::uuid, $5, 'Front Desk Agent', 'D05_RECEPTIONIST', 5, true)`,
        [supervisorUserId, receptionistUserId, tenantId, `fom_${suf}`, `fd_${suf}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing', 'HOTEL_WING', '1400999', 'EGM_POLIS')`,
        [blockId, tenantId, `BLK_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children, category_overbooking_limit)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Thermal', 2, 1, 0)`,
        [catId, tenantId, `DLX_${suf}`],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Thermal Spa Wellness', 11, 'SPA', 'CC-SPA')`,
        [profitCenterId, tenantId, vknId, `SPA_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $4::uuid, '101', $5::uuid, 1, 'SEC-1', $6::uuid, 'VACANT', 'INSPECTED'),
           ($2::uuid, $4::uuid, '102', $5::uuid, 1, 'SEC-1', $6::uuid, 'VACANT', 'INSPECTED'),
           ($3::uuid, $4::uuid, '103', $5::uuid, 1, 'SEC-1', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unit101Id, unit102Id, unit103Id, tenantId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, first_name, last_name, citizenship_country, identity_doc_type, birth_date, gender, father_name, mother_name)
         VALUES
           ($1::uuid, $4::uuid, 'Ahmet', 'Yilmaz', 'TR', 'TCKK', '1988-05-12'::date, 'E', 'Mehmet', 'Fatma'),
           ($2::uuid, $4::uuid, 'Elif', 'Demir', 'TR', 'TCKK', '1991-09-20'::date, 'K', 'Ali', 'Ayse'),
           ($3::uuid, $4::uuid, 'Can', 'Kaya', 'TR', 'TCKK', '1985-03-15'::date, 'E', 'Hasan', 'Zeynep')`,
        [guest1Id, guest2Id, guest3Id, tenantId],
      );
      // WMS Depots, SKU, and Lots (expired lot + fresh minibar lot + kitchen lot)
      await client.query(
        `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr, temperature_regime)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Minibar Depot', 'CHILLED'),
           ($2::uuid, $3::uuid, $5, 'Main Kitchen Depot', 'AMBIENT')`,
        [depotMinibarId, depotKitchenId, tenantId, `MB_${suf}`, `KIT_${suf}`],
      );
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Premium Olive Oil 1L', 'LT', 'LT', 'ML', '150.01.001', '740.01.001')`,
        [skuId, tenantId, `SKU_${suf}`],
      );
      await client.query(
        `INSERT INTO public.wms_depot_physical_lot
           (lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask, received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6::uuid, $8::uuid, '00000000000000', '2026-07-01'::date, '2026-08-05'::date, 5.0000, 100.0000),
           ($2::uuid, $4::uuid, $5::uuid, $6::uuid, $8::uuid, '00000000000000', '2026-08-01'::date, '2026-09-15'::date, 1.0000, 110.0000),
           ($3::uuid, $4::uuid, $5::uuid, $7::uuid, $8::uuid, '00000000000000', '2026-08-01'::date, '2026-10-15'::date, 20.0000, 95.0000)`,
        [expiredLotId, freshMinibarLotId, kitchenLotId, tenantId, vknId, depotMinibarId, depotKitchenId, skuId],
      );
      // Spa Cabins & Services (Non-Thermal with 15m turnaround vs Thermal with 25m min)
      await client.query(
        `INSERT INTO public.spa_cabin_resource
           (cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath, aile_banyosu_state)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, false, 'READY_INSPECTED'),
           ($2::uuid, $3::uuid, $4::uuid, $6, true, 'READY_INSPECTED')`,
        [spaCabinNonThermalId, spaCabinThermalId, tenantId, vknId, `MSG_${suf}`, `THB_${suf}`],
      );
      await client.query(
        `INSERT INTO public.spa_service_menu_item
           (service_id, tenant_id, profit_center_id, service_code, service_name_tr, duration_minutes, turnaround_buffer_mins, required_modality_tag, requires_thermal_refill, requires_medical_clearance, service_classification, fatigue_points_score, sale_price_try)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, 'Aromatherapy Massage', 60, 15, 'MASSAGE', false, false, 'AESTHETIC_WELLNESS', 2.00, 1800.00),
           ($2::uuid, $3::uuid, $4::uuid, $6, 'Private Thermal Bath', 60, 10, 'THERMAL', true, false, 'THERMAL_BATH', 1.00, 2500.00)`,
        [spaSvcNonThermalId, spaSvcThermalId, tenantId, profitCenterId, `ARO_${suf}`, `THS_${suf}`],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('N-P0-4: Canonical reservation status sets are exported from @panoptesh/contracts and enforced across transitions, overlaps, NA pre-check, EOD No-Show sweep, and KVKK retention', async () => {
    expect(ACTIVE_PRE_ARRIVAL_STATUSES).toEqual([
      'INQUIRY',
      'TENTATIVE_OPTION',
      'CONFIRMED',
      'RESERVED',
      'GUARANTEED',
      'OPTION',
      'ASSIGNED',
      'QUEUE_ROOM_HELD',
    ]);
    expect(INVENTORY_HOLDING_STATUSES).toEqual([
      'CONFIRMED',
      'RESERVED',
      'GUARANTEED',
      'OPTION',
      'ASSIGNED',
      'QUEUE_ROOM_HELD',
      'TENTATIVE_OPTION',
      'CHECKED_IN',
    ]);
    expect(ALLOWED_RESERVATION_STATUS_TRANSITIONS['INQUIRY']).toContain('TENTATIVE_OPTION');
    expect(ALLOWED_RESERVATION_STATUS_TRANSITIONS['TENTATIVE_OPTION']).toContain('CONFIRMED');
    expect(ALLOWED_RESERVATION_STATUS_TRANSITIONS['QUEUE_ROOM_HELD']).toContain('CHECKED_IN');

    // Insert a QUEUE_ROOM_HELD reservation on Unit 101 for 2026-08-10..2026-08-12
    const qResId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
            'DIRECT_WEB', '2026-08-10'::date, '2026-08-12'::date, 'QUEUE_ROOM_HELD', 10000.00)`,
        [qResId, tenantId, `Q${suf.toUpperCase()}`, guest1Id, catId, unit101Id],
      );
    });

    // 1) Unit overlap check MUST reject overlapping booking on Unit 101 against QUEUE_ROOM_HELD
    await expect(
      resRepo.createReservation(tenantId, {
        guest: { firstName: 'Elif', lastName: 'Demir', citizenshipCountry: 'TR' },
        categoryId: catId,
        unitId: unit101Id,
        channelSourceCode: 'DIRECT_WEB',
        arrivalDate: '2026-08-10',
        departureDate: '2026-08-12',
        agreedTotalTry: 10000,
      }),
    ).rejects.toThrow(/UNIT_OVERLAP_CONFLICT/);

    // 2) Night Audit pre-check MUST flag QUEUE_ROOM_HELD due-in
    const preCheck = await folioRepo.getNightAuditPreCheck(tenantId);
    expect(preCheck.unresolvedDueIns.some((r) => r.reservation_id === qResId)).toBe(true);

    // 3) KVKK retention check MUST block erasure for profile with active QUEUE_ROOM_HELD reservation
    const retention = await driver.withTenantTransaction(tenantId, async (client) =>
      checkSubjectFiscalRetentionTx(client, tenantId, guest1Id, '2026-08-10T12:00:00Z'),
    );
    expect(retention.blocked).toBe(true);
    expect(retention.activeReservationCount).toBeGreaterThanOrEqual(1);

    // 4) EOD No-Show sweep MUST sweep QUEUE_ROOM_HELD due-in to NO_SHOW
    const sweep = await folioRepo.executeEodNoShowSweep(tenantId, {
      actorStaffUserUuid: supervisorUserId,
      businessDate,
      applyOneNightPenalty: false,
    });
    expect(sweep.sweptCount).toBe(1);
    expect(sweep.reservations[0]!.reservationId).toBe(qResId);
    expect(sweep.reservations[0]!.newStatus).toBe('NO_SHOW');
  });

  it('N-P1-9: Undo Check-In (CHECKED_IN -> CANCELLED) enforces zero posted nights, and Reinstate Check-Out (CHECKED_OUT -> CHECKED_IN) enforces supervisor + same-day + room vacant', async () => {
    // Create & Check-In reservation A on Unit 102
    const resA = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Elif',
        lastName: 'Demir',
        citizenshipCountry: 'TR',
        birthDate: '1991-09-20',
        gender: 'K',
        fatherName: 'Ali',
        motherName: 'Ayse',
      },
      categoryId: catId,
      unitId: unit102Id,
      channelSourceCode: 'DIRECT_WEB',
      arrivalDate: '2026-08-10',
      departureDate: '2026-08-11',
      agreedTotalTry: 5000,
    });
    await resRepo.transitionReservationStatus(tenantId, resA.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '11111111110',
      citizenshipCountry: 'TR',
      actorUserId: receptionistUserId,
    });

    // Zero posted nights -> Undo Check-In (CHECKED_IN -> CANCELLED) SUCCEEDS
    const undone = await resRepo.transitionReservationStatus(tenantId, resA.reservation_id, 'CANCELLED', {
      cancellationReason: 'Guest changed mind before night audit',
      actorUserId: receptionistUserId,
    });
    expect(undone.reservation_status).toBe('CANCELLED');

    // Re-inspect unit 102 & create reservation B, check in, post ROOM_NIGHT_AUDIT, then attempt Undo Check-In -> MUST REJECT
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET hk_condition_status = 'INSPECTED', fo_occupancy_status = 'VACANT'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit102Id],
      );
    });
    const resB = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Elif',
        lastName: 'Demir',
        citizenshipCountry: 'TR',
        birthDate: '1991-09-20',
        gender: 'K',
        fatherName: 'Ali',
        motherName: 'Ayse',
      },
      categoryId: catId,
      unitId: unit102Id,
      channelSourceCode: 'DIRECT_WEB',
      arrivalDate: '2026-08-10',
      departureDate: '2026-08-11',
      agreedTotalTry: 5000,
    });
    await resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '11111111110',
      citizenshipCountry: 'TR',
      actorUserId: receptionistUserId,
    });

    // Post a ROOM_NIGHT_AUDIT debit entry on resB's Window 1
    await driver.withTenantTransaction(tenantId, async (client) => {
      const wRes = await client.query<{ folio_window_id: string }>(
        `SELECT folio_window_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid LIMIT 1`,
        [tenantId, resB.reservation_id],
      );
      let winId = wRes.rows[0]?.folio_window_id;
      if (!winId) {
        winId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window (folio_window_id, tenant_id, reservation_id, window_number, seller_vkn_id, window_purpose, payer_profile_id)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'ACCOMMODATION', $5::uuid)`,
          [winId, tenantId, resB.reservation_id, vknId, guest2Id],
        );
      }
      const batchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry
           (entry_id, tenant_id, folio_window_id, seller_vkn_id, unit_id, business_date, entry_direction,
            trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
            konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try, fx_currency_code, fx_amount,
            debit_amount_try, credit_amount_try, amount_net_try, is_revenue, transaction_group, journal_batch_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 'D',
            'ROOM_NIGHT_AUDIT', 'ROOMS', '120.01.001', 4464.29, 10, 446.43,
            2, 89.28, 5000.00, 'TRY', 5000.00,
            5000.00, 0.00, 4464.29, false, 'RECEIVABLE', $7::uuid),
           ($8::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::date, 'C',
            'ROOM_NIGHT_AUDIT_REV', 'ROOMS', '600.01.001', 5000.00, 0, 0.00,
            0, 0.00, 5000.00, 'TRY', 5000.00,
            0.00, 5000.00, 5000.00, true, 'REVENUE', $7::uuid)`,
        [crypto.randomUUID(), tenantId, winId, vknId, unit102Id, businessDate, batchId, crypto.randomUUID()],
      );
    });

    // Attempting Undo Check-In after ROOM_NIGHT_AUDIT posted -> MUST throw ReservationConflictError
    await expect(
      resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CANCELLED', {
        actorUserId: supervisorUserId,
      }),
    ).rejects.toThrow(/UNDO_CHECKIN_FORBIDDEN_NIGHTS_POSTED/);

    // Settle resB & Check-Out on same businessDate (2026-08-10)
    await folioRepo.postFolioPayment(tenantId, {
      reservationId: resB.reservation_id,
      windowNumber: 1,
      amountTry: 5000,
      tenderCode: 'WIRE_TRY',
      postedByUserId: supervisorUserId,
    });
    const checkedOut = await resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_OUT', {
      actorUserId: supervisorUserId,
      waiveEarlyDeparturePenalty: true,
    });
    expect(checkedOut.reservation_status).toBe('CHECKED_OUT');

    // Reinstate without reinstateCheckOut flag -> REJECT
    await expect(
      resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_IN', {
        actorUserId: supervisorUserId,
      }),
    ).rejects.toThrow(/REINSTATE_CHECKOUT_SUPERVISOR_REQUIRED/);

    // Reinstate by non-supervisor (receptionist) -> REJECT
    await expect(
      resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_IN', {
        actorUserId: receptionistUserId,
        reinstateCheckOut: true,
      }),
    ).rejects.toThrow(/REINSTATE_CHECKOUT_INSUFFICIENT_ROLE/);

    // Reinstate by supervisor on same business date while room is VACANT -> SUCCEED
    const reinstated = await resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_IN', {
      actorUserId: supervisorUserId,
      reinstateCheckOut: true,
      reinstateReason: 'Guest extended stay same day',
    });
    expect(reinstated.reservation_status).toBe('CHECKED_IN');

    // Check out again and simulate next business day -> Reinstate MUST REJECT (same-day only)
    await resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_OUT', {
      actorUserId: supervisorUserId,
      waiveEarlyDeparturePenalty: true,
    });
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = '2026-08-12'::date WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
    });
    await expect(
      resRepo.transitionReservationStatus(tenantId, resB.reservation_id, 'CHECKED_IN', {
        actorUserId: supervisorUserId,
        reinstateCheckOut: true,
      }),
    ).rejects.toThrow(/REINSTATE_CHECKOUT_SAME_DAY_ONLY/);

    // Restore businessDate to 2026-08-10 for subsequent tests
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = $2::date WHERE tenant_id = $1::uuid`,
        [tenantId, businessDate],
      );
    });
  });

  it('N-P0-6 & N-P2-3: WMS FEFO quarantines expired SKT lots, enforces depotId isolation, uses exact Decimal math, and persists distinct AvT actual vs theoretical quantities', async () => {
    // Missing depotId fails closed
    await expect(
      driver.withTenantTransaction(tenantId, async (client) =>
        depleteFefoBySkuAtomicTx(client, tenantId, skuId, '0.5000', {
          depotId: '',
          businessDate,
        }),
      ),
    ).rejects.toThrow(/INVALID_DEPOT_ID/);

    // Deplete 0.3333 from Minibar Depot with distinct AvT (actual=0.3333, theoretical=0.2500)
    // Must SKIP expiredLotId (expiry 2026-08-05 < 2026-08-10) and NEVER touch kitchenLotId (different depot)
    const depRes = await driver.withTenantTransaction(tenantId, async (client) =>
      depleteFefoBySkuAtomicTx(client, tenantId, skuId, '0.3333', {
        depotId: depotMinibarId,
        movementType: 'POS_BOM_DEPLETION',
        businessDate,
        sellerVknId: vknId,
        requireFullStock: true,
        actualConsumptionQty: '0.3333',
        theoreticalRecipeQty: '0.2500',
      }),
    );

    expect(depRes.totalDepletedQty).toBe('0.3333');
    expect(depRes.depletedLots).toHaveLength(1);
    expect(depRes.depletedLots[0]!.lotId).toBe(freshMinibarLotId);
    expect(depRes.depletedLots[0]!.depotId).toBe(depotMinibarId);
    expect(depRes.depletedLots[0]!.remainingQty).toBe('0.6667');

    // Verify expired lot untouched (5.0000), kitchen lot untouched (20.0000), and AvT ledger variance persisted
    await driver.withTenantTransaction(tenantId, async (client) => {
      const lots = await client.query<{ lot_id: string; qty: string }>(
        `SELECT lot_id::text, qty_on_hand_stock_uom::text AS qty
           FROM public.wms_depot_physical_lot
          WHERE tenant_id = $1::uuid AND sku_id = $2::uuid`,
        [tenantId, skuId],
      );
      const byId = new Map(lots.rows.map((r) => [r.lot_id, r.qty]));
      expect(byId.get(expiredLotId)).toBe('5.0000');
      expect(byId.get(freshMinibarLotId)).toBe('0.6667');
      expect(byId.get(kitchenLotId)).toBe('20.0000');

      const ledger = await client.query<{ actual_consumption_qty: string; theoretical_recipe_qty: string }>(
        `SELECT actual_consumption_qty::text, theoretical_recipe_qty::text
           FROM public.wms_stock_movement_ledger
          WHERE tenant_id = $1::uuid AND movement_id = $2::uuid`,
        [tenantId, depRes.depletedLots[0]!.movementId],
      );
      expect(ledger.rows[0]?.actual_consumption_qty).toBe('0.3333');
      expect(ledger.rows[0]?.theoretical_recipe_qty).toBe('0.2500');
    });

    // Requesting 1.0000 from Minibar Depot (only 0.6667 fresh left) MUST fail with INSUFFICIENT_FEFO_LOT_STOCK
    // and NOT bleed into Kitchen Depot (20.0000) or Expired Lot (5.0000)
    await expect(
      driver.withTenantTransaction(tenantId, async (client) =>
        depleteFefoBySkuAtomicTx(client, tenantId, skuId, '1.0000', {
          depotId: depotMinibarId,
          businessDate,
          requireFullStock: true,
        }),
      ),
    ).rejects.toThrow(/INSUFFICIENT_FEFO_LOT_STOCK/);
  });

  it('N-P1-1 & N-P1-2: Night Audit creates a single idempotent STAYOVER_CLEAN HK task (zero STAYOVER_REFRESH) and Staff PWA persistHkTurnoverTx updates it in place', async () => {
    // Check-In stayover reservation on Unit 103 (2026-08-10 .. 2026-08-13)
    const stayoverRes = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Can',
        lastName: 'Kaya',
        citizenshipCountry: 'TR',
        birthDate: '1985-03-15',
        gender: 'E',
        fatherName: 'Hasan',
        motherName: 'Zeynep',
      },
      categoryId: catId,
      unitId: unit103Id,
      channelSourceCode: 'DIRECT_WEB',
      arrivalDate: '2026-08-10',
      departureDate: '2026-08-13',
      agreedTotalTry: 15000,
    });
    await resRepo.transitionReservationStatus(tenantId, stayoverRes.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '22222222220',
      citizenshipCountry: 'TR',
      actorUserId: supervisorUserId,
    });

    // Execute Night Audit Rollover (2026-08-10 -> 2026-08-11)
    const naResult = await folioRepo.executeNightAuditRollover(tenantId, {
      actorUserId: supervisorUserId,
    });
    expect(naResult.nextBusinessDate).toBe('2026-08-11');
    expect(naResult.stayoverCleanTasksCreatedCount).toBe(1);
    expect(naResult.stayoverTasksCreatedCount).toBe(1);

    // Verify ONLY ONE HK task exists for Unit 103 on 2026-08-11 and it is STAYOVER_CLEAN (zero STAYOVER_REFRESH)
    const tasksAfterNa = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{ hk_task_id: string; task_type: string; task_status: string }>(
        `SELECT hk_task_id::text, task_type, task_status
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND business_date = '2026-08-11'::date`,
        [tenantId, unit103Id],
      );
      return res.rows;
    });
    expect(tasksAfterNa).toHaveLength(1);
    expect(tasksAfterNa[0]!.task_type).toBe('STAYOVER_CLEAN');
    const originalHkTaskId = tasksAfterNa[0]!.hk_task_id;

    // Now invoke Staff PWA persistHkTurnoverTx for Unit 103 on 2026-08-11 -> MUST update existing STAYOVER_CLEAN in place
    const returnedTaskId = await driver.withTenantTransaction(tenantId, async (client) =>
      persistHkTurnoverTx(
        client,
        {
          tenantUuid: tenantId,
          operatorVknUuid: vknId,
          actorStaffUserUuid: supervisorUserId,
          campusName: 'Wave15 S05 Resort',
          campusCode: `W15S05_${suf}`,
        },
        {
          roomNumber: '103',
          wing: 'Main Wing',
          hkCondition: 'CLEAN',
          effortCredits: 1.5,
          cleanStartedAtIso: '2026-08-11T09:00:00Z',
          cleanDoneAtIso: '2026-08-11T09:35:00Z',
        } as any,
        1,
      ),
    );
    expect(returnedTaskId).toBe(originalHkTaskId);

    // Verify still ONLY ONE HK task row (no orphan CHECKOUT_TURNOVER) and status updated to CLEAN_DONE
    const tasksAfterPwa = await driver.withTenantTransaction(tenantId, async (client) => {
      const res = await client.query<{ hk_task_id: string; task_type: string; task_status: string }>(
        `SELECT hk_task_id::text, task_type, task_status
           FROM public.hk_room_cleaning_task
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid AND business_date = '2026-08-11'::date`,
        [tenantId, unit103Id],
      );
      return res.rows;
    });
    expect(tasksAfterPwa).toHaveLength(1);
    expect(tasksAfterPwa[0]!.hk_task_id).toBe(originalHkTaskId);
    expect(tasksAfterPwa[0]!.task_type).toBe('STAYOVER_CLEAN');
    expect(tasksAfterPwa[0]!.task_status).toBe('CLEAN_DONE');
  });

  it('N-P2-1: Non-thermal spa rooms honor serviceRow.turnaround_buffer_mins (15m), while thermal refill keeps 25m minimum', async () => {
    // Book 60m Aromatherapy Massage (non-thermal, turnaround_buffer_mins = 15) at 10:00-11:00 (effective block 10:00-11:15)
    const b1 = await fnbSpaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guest1Id,
      cabinId: spaCabinNonThermalId,
      serviceId: spaSvcNonThermalId,
      appointmentStartTs: '2026-08-11T10:00:00+03:00',
      postToFolio: false,
    });
    const b1BufMins = Math.round(
      (Date.parse(b1.booking.effective_block_end_ts) - Date.parse(b1.booking.appointment_end_ts)) / 60_000,
    );
    expect(b1BufMins).toBe(15);

    // Booking at 11:10 (inside 15m turnaround buffer) MUST fail overlap check
    await expect(
      fnbSpaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: guest2Id,
        cabinId: spaCabinNonThermalId,
        serviceId: spaSvcNonThermalId,
        appointmentStartTs: '2026-08-11T11:10:00+03:00',
        postToFolio: false,
      }),
    ).rejects.toThrow(/CABIN_TIME_SLOT_CONFLICT|exclusion|overlap/i);

    // Booking at 11:15 (right after 15m turnaround buffer) SUCCEEDS
    const b2 = await fnbSpaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guest2Id,
      cabinId: spaCabinNonThermalId,
      serviceId: spaSvcNonThermalId,
      appointmentStartTs: '2026-08-11T11:15:00+03:00',
      postToFolio: false,
    });
    const b2BufMins = Math.round(
      (Date.parse(b2.booking.effective_block_end_ts) - Date.parse(b2.booking.appointment_end_ts)) / 60_000,
    );
    expect(b2BufMins).toBe(15);

    // Thermal service with turnaround_buffer_mins=10 & requires_thermal_refill=true MUST still enforce 25m minimum
    const bThermal = await fnbSpaRepo.bookSpaAppointmentAtomic(tenantId, {
      guestProfileId: guest1Id,
      cabinId: spaCabinThermalId,
      serviceId: spaSvcThermalId,
      appointmentStartTs: '2026-08-11T10:00:00+03:00',
      postToFolio: false,
    });
    const bThermalBufMins = Math.round(
      (Date.parse(bThermal.booking.effective_block_end_ts) - Date.parse(bThermal.booking.appointment_end_ts)) / 60_000,
    );
    expect(bThermalBufMins).toBe(25);
  });

  it('N-P1-6: StationSessionBinder downgrades >200ms scrypt SLA breach from fatal throw to warning telemetry log/metric', async () => {
    const binder = new StationSessionBinder('STN-FRONT-01');
    binder.registerStaff({
      employeeId: 'EMP-101',
      name: 'Ayse FrontDesk',
      roleCode: 'D05_RECEPTIONIST',
      badgeUid: 'BADGE-101',
      pin: '4321',
      allowedDepartmentCodes: ['D05'],
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const realNow = Date.now;
    let callIdx = 0;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => {
      callIdx += 1;
      // First call at start of fastSwitch, later call after scrypt -> simulate 285ms slow workstation
      return callIdx === 1 ? 1_700_000_000_000 : 1_700_000_000_285;
    });

    try {
      const result = await binder.authenticateFastSwitch('BADGE-101', '4321');
      expect(result.success).toBe(true);
      expect(result.operator?.employeeId).toBe('EMP-101');
      expect(result.durationMs).toBeGreaterThan(200);
      expect(result.slaWarning).toMatch(/FAST_SWITCH_SLA_WARNING/);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      const telemetry = binder.getSlaWarningTelemetry();
      expect(telemetry.warningCount).toBe(1);
      expect(telemetry.lastWarning?.durationMs).toBeGreaterThan(200);
    } finally {
      nowSpy.mockImplementation(realNow);
      nowSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('O-P1-11: UI_ACTION_RPC_REGISTRY fixes all 4 mis-wired UI actions to dedicated RPCs', () => {
    expect(UI_ACTION_RPC_REGISTRY['dept-action-encode-and-bind-wrist-tag']).toEqual({
      router: 'wristbandWallet',
      procedure: 'encodeWristbandTag',
      actionType: 'MUTATION',
    });
    expect(UI_ACTION_RPC_REGISTRY['dept-action-encode-day-pass-wristband-open-turnstile']).toEqual({
      router: 'wristbandWallet',
      procedure: 'encodeWristbandTag',
      actionType: 'MUTATION',
    });
    expect(UI_ACTION_RPC_REGISTRY['dept-action-export-ap-voucher-to-logo-mikro']).toEqual({
      router: 'logoAndGibOutbox',
      procedure: 'exportApVoucherToLogo',
      actionType: 'MUTATION',
    });
    expect(UI_ACTION_RPC_REGISTRY['dept-action-sync-handheld-count']).toEqual({
      router: 'wmsFefoAndButchery',
      procedure: 'syncHandheldInventoryCount',
      actionType: 'MUTATION',
    });
    expect(UI_ACTION_RPC_REGISTRY['dept-action-claim-discrepancy-e-ade']).toEqual({
      router: 'blindReceivingThreeWayMatch',
      procedure: 'claimReceivingDiscrepancyEade',
      actionType: 'MUTATION',
    });
  });

  it('O-P2-2 & O-P2-9: Missing property business_date fails closed, NA pre-check flags KBS DEAD_LETTER/UNCERTAIN_DELIVERY & departed open balances, and forceRollover unpriced stays requires overrideReason', async () => {
    // 1) O-P2-2: Missing property business_date fails closed (no UTC wall-clock fallback)
    const missingTenantId = crypto.randomUUID();
    await expect(folioRepo.getNightAuditPreCheck(missingTenantId)).rejects.toThrow(
      /MISSING_PROPERTY_BUSINESS_DATE/,
    );

    // 2) O-P2-9: Insert KBS DEAD_LETTER outbox row + departed stay with open guest ledger balance
    const kbsOutboxId = crypto.randomUUID();
    const depOpenResId = crypto.randomUUID();
    const depOpenWinId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox
           (outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key, payload_jsonb, delivery_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'KBS_POLICE', $4, '{"test":true}'::jsonb, 'DEAD_LETTER')`,
        [kbsOutboxId, tenantId, vknId, `kbs_dl_${suf}`],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id,
            channel_source_code, arrival_date, departure_date, reservation_status, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
            'DIRECT_WEB', '2026-08-09'::date, '2026-08-10'::date, 'CHECKED_OUT', 1000.00)`,
        [depOpenResId, tenantId, `DO${suf.toUpperCase()}`, guest1Id, catId],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, seller_vkn_id, window_purpose, payer_profile_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'ACCOMMODATION', $5::uuid)`,
        [depOpenWinId, tenantId, depOpenResId, vknId, guest1Id],
      );
      const batchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry
           (entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, entry_direction,
            trx_code, usali_schedule_code, logo_gl_account_code, net_amount_try, kdv_rate_pct, kdv_amount_try,
            konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try, fx_currency_code, fx_amount,
            debit_amount_try, credit_amount_try, amount_net_try, is_revenue, transaction_group, journal_batch_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-08-11'::date, 'D',
            'MINIBAR', 'FNB', '120.01.001', 250.00, 0, 0.00, 0, 0.00, 250.00, 'TRY', 250.00,
            250.00, 0.00, 250.00, false, 'RECEIVABLE', $5::uuid),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-08-11'::date, 'C',
            'MINIBAR_REV', 'FNB', '600.02.002', 250.00, 0, 0.00, 0, 0.00, 250.00, 'TRY', 250.00,
            0.00, 250.00, 250.00, true, 'REVENUE', $5::uuid)`,
        [crypto.randomUUID(), tenantId, depOpenWinId, vknId, batchId, crypto.randomUUID()],
      );
    });

    const pre = await folioRepo.getNightAuditPreCheck(tenantId);
    expect(pre.canRolloverCleanly).toBe(false);
    expect(pre.kbsDeliveryFailuresCount).toBe(1);
    expect(pre.departedOpenBalances.some((d) => d.reservation_id === depOpenResId)).toBe(true);
    expect(pre.blockers.some((b) => b.code === 'KBS_DELIVERY_FAILURES')).toBe(true);
    expect(pre.blockers.some((b) => b.code === 'DEPARTED_OPEN_BALANCES')).toBe(true);

    await expect(folioRepo.executeNightAuditRollover(tenantId)).rejects.toThrow(NightAuditPrecheckError);

    // 3) O-P2-9: forceRollover with missing overrideReason MUST throw NightAuditAuthorizationError
    await expect(
      folioRepo.executeNightAuditRollover(tenantId, {
        forceRollover: true,
        actorUserId: supervisorUserId,
        overrideReason: '   ',
      }),
    ).rejects.toThrow(NightAuditAuthorizationError);
  });
});
