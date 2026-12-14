import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CanonicalOperationsRepository,
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  HkAuthorizationError,
  HkInterlockError,
  PostgresPoolSqlDriver,
  depleteFefoBySkuAtomicTx,
  insertBalancedFolioDoubleEntryTx,
  resolveActiveFolioWindowByRoomOrReservation,
  toDeterministicUuid,
  type HkActorContext,
} from '../index.js';
import { seedSisterAppBaselineFixtureTx } from '../testing/index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 06 — Live PostgreSQL 17.11 HK Supervisor Gate, Minibar FEFO, Discrepancy Ops & CMMS Lifecycle', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const hkRepo = new CoreHkAndCmmsRepository(driver);
  const opsRepo = new CanonicalOperationsRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `s06_hk_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID();
  const unit102Id = crypto.randomUUID();
  const unit103Id = crypto.randomUUID();
  const maidUserId = crypto.randomUUID();
  const supervisorUserId = crypto.randomUUID();
  const techUserId = crypto.randomUUID();
  const guest101Id = crypto.randomUUID();
  const guest102Id = crypto.randomUUID();
  const res101Id = crypto.randomUUID();
  const res102Id = crypto.randomUUID();
  const folio101Id = crypto.randomUUID();
  const folio102Id = crypto.randomUUID();
  const depotId = crypto.randomUUID();
  const skuColaId = crypto.randomUUID();
  const skuWaterId = crypto.randomUUID();
  const lotColaEarlyId = crypto.randomUUID();
  const lotColaLateId = crypto.randomUUID();
  const lotWaterEarliestId = crypto.randomUUID();

  const maidActor: HkActorContext = {
    userId: maidUserId,
    roleCode: 'ROOM_ATTENDANT',
    privilegeTier: 10,
    departmentNo: 7,
  };
  const supervisorActor: HkActorContext = {
    userId: supervisorUserId,
    roleCode: 'HOUSEKEEPING_SUP',
    privilegeTier: 30,
    departmentNo: 7,
    supervisedDeptNos: [7],
  };

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S06_${suf}`, `Sprint06 HK Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint06 Resort AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `86${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing S06', 'HOTEL_WING')`,
        [blockId, tenantId, `B06_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite S06', 3, 2)`,
        [catId, tenantId, `TS6_${suf}`],
      );

      // Units: 101 (OCCUPIED/DIRTY), 102 (OCCUPIED/INSPECTED), 103 (VACANT/DIRTY)
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $4::uuid, '101', $5::uuid, 1, 'SEC-1', $6::uuid, 'OCCUPIED', 'DIRTY'),
           ($2::uuid, $4::uuid, '102', $5::uuid, 1, 'SEC-1', $6::uuid, 'OCCUPIED', 'INSPECTED'),
           ($3::uuid, $4::uuid, '103', $5::uuid, 1, 'SEC-1', $6::uuid, 'VACANT', 'DIRTY')`,
        [unit101Id, unit102Id, unit103Id, tenantId, blockId, catId],
      );

      // Staff users: ROOM_ATTENDANT (tier 10), HOUSEKEEPING_SUP (tier 30), CMMS_TECH (tier 10)
      await client.query(
        `INSERT INTO public.iam_staff_user
           (user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active)
         VALUES
           ($1::uuid, $4::uuid, $5, 'Ayse Maid', 'ROOM_ATTENDANT', 7, 10, true),
           ($2::uuid, $4::uuid, $6, 'Fatma Supervisor', 'HOUSEKEEPING_SUP', 7, 30, true),
           ($3::uuid, $4::uuid, $7, 'Mehmet Tech', 'CMMS_TECH', 8, 10, true)`,
        [
          maidUserId,
          supervisorUserId,
          techUserId,
          tenantId,
          `maid_${suf}`,
          `hksup_${suf}`,
          `tech_${suf}`,
        ],
      );

      // Guests, Reservations & Folio Windows for Room 101 and Room 102
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, first_name, last_name, citizenship_country, identity_doc_type, tckn_or_passport)
         VALUES
           ($1::uuid, $3::uuid, 'Ali', 'Room101', 'TR', 'TCKK', '10000000101'),
           ($2::uuid, $3::uuid, 'Veli', 'Room102', 'TR', 'TCKK', '10000000102')`,
        [guest101Id, guest102Id, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id, booked_category_id,
            channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status, agreed_total_try)
         VALUES
           ($1::uuid, $3::uuid, $4, $5::uuid, $7::uuid, $9::uuid, 'DIRECT', '2026-07-04', '2026-07-08', 2, 0, 'CHECKED_IN', 12000.00),
           ($2::uuid, $3::uuid, $6, $8::uuid, $10::uuid, $9::uuid, 'DIRECT', '2026-07-04', '2026-07-08', 2, 0, 'CHECKED_IN', 12000.00)`,
        [
          res101Id,
          res102Id,
          tenantId,
          `PNR101_${suf}`,
          guest101Id,
          `PNR102_${suf}`,
          unit101Id,
          guest102Id,
          catId,
          unit102Id,
        ],
      );
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, seller_vkn_id, reservation_id, window_number, window_purpose, payer_profile_id, window_status)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, 1, 'GUEST_INCIDENTALS', $7::uuid, 'OPEN'),
           ($2::uuid, $3::uuid, $4::uuid, $6::uuid, 1, 'GUEST_INCIDENTALS', $8::uuid, 'OPEN')`,
        [folio101Id, folio102Id, tenantId, vknId, res101Id, res102Id, guest101Id, guest102Id],
      );

      // Minibar Depot, SKUs & FEFO Lots
      await client.query(
        `INSERT INTO public.wms_depot_location (depot_id, tenant_id, depot_code, depot_name_tr, temperature_regime)
         VALUES ($1::uuid, $2::uuid, $3, 'Floor 1 Minibar Cart', 'AMBIENT')`,
        [depotId, tenantId, `MB_CART_${suf}`],
      );
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom,
            moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES
           ($1::uuid, $3::uuid, 'MB-S06-COLA', 'Minibar Cola 330ml', 'UNIT', 'UNIT', 'UNIT', 150.0000, '150.02.001', '740.02.001'),
           ($2::uuid, $3::uuid, 'MB-S06-WATER', 'Minibar Water 500ml', 'UNIT', 'UNIT', 'UNIT', 60.0000, '150.02.001', '740.02.001')`,
        [skuColaId, skuWaterId, tenantId],
      );
      await client.query(
        `INSERT INTO public.wms_depot_physical_lot
           (lot_id, tenant_id, seller_vkn_id, depot_id, sku_id, lot_allergen_mask,
            received_date, expiry_date_skt, qty_on_hand_stock_uom, lot_purchase_unit_cost)
         VALUES
           ($1::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, '00000000000000', '2026-06-01', '2026-07-10', 2.0000, 45.0000),
           ($2::uuid, $4::uuid, $5::uuid, $6::uuid, $7::uuid, '00000000000000', '2026-06-15', '2026-07-20', 10.0000, 48.0000),
           ($3::uuid, $4::uuid, $5::uuid, $6::uuid, $8::uuid, '00000000000000', '2026-06-01', '2026-07-06', 10.0000, 12.0000)`,
        [lotColaEarlyId, lotColaLateId, lotWaterEarliestId, tenantId, vknId, depotId, skuColaId, skuWaterId],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('1. Enforces 2-step HK workflow: blocks ROOM_ATTENDANT self-inspection (403), supports Supervisor fail->DIRTY re-clean & INSPECTED approval', async () => {
    const task = await hkRepo.createHkTask(tenantId, {
      unitId: unit101Id,
      taskType: 'DEPARTURE_CLEAN',
      effortCredits: 1.5,
      assignedAttendantId: maidUserId,
    });
    expect(task.task_status).toBe('QUEUED');

    // Maid starts cleaning -> CLEANING_IN_PROGRESS
    const inProg = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'IN_PROGRESS', maidActor);
    expect(inProg.task_status).toBe('IN_PROGRESS');
    expect(inProg.hk_condition_status).toBe('CLEANING_IN_PROGRESS');

    // Maid marks clean / requests inspection -> CLEAN_UNINSPECTED (task CLEAN_DONE)
    const cleanUninsp = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'CLEAN_UNINSPECTED', maidActor);
    expect(cleanUninsp.task_status).toBe('CLEAN_DONE');
    expect(cleanUninsp.hk_condition_status).toBe('CLEAN_UNINSPECTED');
    expect(cleanUninsp.inspector_requested_at).toBeTruthy();

    // Maid attempts self-promotion to INSPECTED -> MUST throw 403 SUPERVISOR_INSPECTION_REQUIRED
    let caughtAuthErr: unknown = null;
    try {
      await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'INSPECTED', maidActor);
    } catch (err) {
      caughtAuthErr = err;
    }
    expect(caughtAuthErr).toBeInstanceOf(HkAuthorizationError);
    expect((caughtAuthErr as HkAuthorizationError).statusCode).toBe(403);
    expect((caughtAuthErr as HkAuthorizationError).code).toBe('SUPERVISOR_INSPECTION_REQUIRED');

    // Maid attempts failInspection -> MUST throw 403 SUPERVISOR_INSPECTION_REQUIRED
    await expect(
      hkRepo.failInspection(tenantId, { hkTaskId: task.hk_task_id }, 'Attempt by maid', maidActor),
    ).rejects.toThrow(HkAuthorizationError);

    // Supervisor fails inspection with reason -> unit returns to DIRTY and reason persisted
    const failed = await hkRepo.failInspection(
      tenantId,
      { hkTaskId: task.hk_task_id },
      'Bathroom mirror streaks',
      supervisorActor,
    );
    expect(failed.task_status).toBe('FAILED_RECLEAN');
    expect(failed.hk_condition_status).toBe('DIRTY');
    expect(failed.inspection_failed_reason).toBe('Bathroom mirror streaks');

    // Maid re-cleans -> IN_PROGRESS -> CLEAN_UNINSPECTED
    await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'IN_PROGRESS', maidActor);
    const recleaned = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'CLEAN_UNINSPECTED', maidActor);
    expect(recleaned.hk_condition_status).toBe('CLEAN_UNINSPECTED');

    // Supervisor approves INSPECTED -> PASS
    const inspected = await hkRepo.advanceHkTaskStatus(tenantId, task.hk_task_id, 'INSPECTED', supervisorActor);
    expect(inspected.task_status).toBe('INSPECTED');
    expect(inspected.hk_condition_status).toBe('INSPECTED');
    expect(inspected.inspected_at).toBeTruthy();
    expect(inspected.inspected_by_user_id).toBe(supervisorUserId);
    expect(inspected.inspection_failed_reason).toBeNull();
  });

  it('2. Posts Minibar explicitly to Room 102 folio (not Room 101) AND depletes ONLY MB-COLA via FEFO (WHERE sku_id = $2)', async () => {
    await driver.withTenantTransaction(tenantId, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantKey, businessDate);

      // Resolve Room 102's active folio window (even though Room 101 exists first)
      const resolvedFolio = await resolveActiveFolioWindowByRoomOrReservation(client, tenantId, {
        unitNumber: '102',
        departmentCode: 'MINIBAR',
        trxCode: 'MINIBAR_AR',
        sellerVknId: vknId,
      });
      expect(resolvedFolio.folioWindowId).toBe(folio102Id);
      expect(resolvedFolio.reservationId).toBe(res102Id);

      // Post 3 x MB-COLA (450.00 TRY gross) to Room 102 folio GL 120.01.001
      await insertBalancedFolioDoubleEntryTx(client, baseline, {
        folioWindowId: resolvedFolio.folioWindowId,
        sellerVknId: vknId,
        stayId: resolvedFolio.stayId,
        unitId: resolvedFolio.unitId,
        businessDate,
        netAmountTry: '409.09',
        kdvRatePct: 10,
        kdvAmountTry: '40.91',
        grossAmountTry: '450.00',
        debitLeg: {
          trxCode: 'MINIBAR_AR',
          usaliScheduleCode: 'SCH-AR-GUEST',
          logoGlAccountCode: '120.01.001',
          transactionGroup: 'RECEIVABLE',
          isRevenue: false,
        },
        creditLeg: {
          trxCode: 'MINIBAR',
          usaliScheduleCode: 'SCH-02-MINIBAR',
          logoGlAccountCode: '600.02.002',
          transactionGroup: 'FNB_REVENUE',
          isRevenue: true,
        },
      });

      // Deplete 3.0000 units of MB-COLA via FEFO (strictly filtered by sku_id = skuColaId and depot_id = depotId)
      const depletion = await depleteFefoBySkuAtomicTx(client, tenantId, skuColaId, '3.0000', {
        depotId,
        movementType: 'MINIBAR_ISSUE',
        businessDate,
        sellerVknId: vknId,
        requireFullStock: true,
      });
      expect(depletion.totalDepletedQty).toBe('3.0000');
      expect(depletion.shortfallQty).toBe('0.0000');
      expect(depletion.depletedLots).toHaveLength(2);
      expect(depletion.depletedLots[0]!.lotId).toBe(lotColaEarlyId);
      expect(depletion.depletedLots[0]!.depletedQty).toBe('2.0000');
      expect(depletion.depletedLots[1]!.lotId).toBe(lotColaLateId);
      expect(depletion.depletedLots[1]!.depletedQty).toBe('1.0000');
    });

    // Verify Room 102 balance is 450.00 TRY and Room 101 balance is 0.00 TRY
    const bal102 = await folioRepo.getReservationBalanceTry(tenantId, res102Id);
    const bal101 = await folioRepo.getReservationBalanceTry(tenantId, res101Id);
    expect(bal102).toBe('450.00');
    expect(bal101).toBe('0.00');

    // Verify MB-WATER's earlier-expiring lot was NOT touched (still 10.0000)
    await driver.withTenantTransaction(tenantId, async (client) => {
      const lots = await client.query<{ lot_id: string; qty_on_hand_stock_uom: string }>(
        `SELECT lot_id::text, qty_on_hand_stock_uom::text
           FROM public.wms_depot_physical_lot
          WHERE tenant_id = $1::uuid AND lot_id = ANY($2::uuid[])`,
        [tenantId, [lotColaEarlyId, lotColaLateId, lotWaterEarliestId]],
      );
      const byLot = new Map(lots.rows.map((r) => [r.lot_id, Number(r.qty_on_hand_stock_uom)]));
      expect(byLot.get(lotColaEarlyId)).toBe(0);
      expect(byLot.get(lotColaLateId)).toBe(9);
      expect(byLot.get(lotWaterEarliestId)).toBe(10);
    });
  });

  it('3. Detects real SLEEP_OUT & SKIP discrepancies against live reservation_master and auto-creates Dept 05 Front Office service_ticket', async () => {
    // Room 101 is CHECKED_IN (OCCUPIED). Maid sees VACANT (no luggage) -> SLEEP_OUT + Dept 05 alert ticket
    const sleepOut = await hkRepo.flagRoomDiscrepancy(
      tenantId,
      {
        unitId: unit101Id,
        maidPhysicalOccupancy: 'VACANT',
        notes: 'Bed untouched, no luggage in closet',
      },
      maidActor,
    );
    expect(sleepOut.discrepancyType).toBe('SLEEP_OUT');
    expect(sleepOut.foIsOccupied).toBe(true);
    expect(sleepOut.activeReservationId).toBe(res101Id);
    expect(sleepOut.task.sleep_skip_discrepancy).toBe('SLEEP_OUT');
    expect(sleepOut.alertTicketId).toBeTruthy();

    // Verify service_ticket exists in PostgreSQL routed to Dept 05 Front Office (under Forced Actor RLS)
    await driver.withTenantActorTransaction(
      {
        tenantUuid: tenantId,
        actorUserUuid: supervisorUserId,
        actorKind: 'STAFF',
        departmentNo: 5,
        privilegeTier: 30,
        supervisedDeptNos: [5, 7],
      },
      async (client) => {
        const ticketRes = await client.query<{
          ticket_id: string;
          target_department_no: number;
          unit_id: string;
          reservation_id: string | null;
          subcategory_code: string | null;
        }>(
          `SELECT ticket_id::text, target_department_no, unit_id::text, reservation_id::text, subcategory_code
             FROM public.service_ticket
            WHERE tenant_id = $1::uuid AND ticket_id = $2::uuid`,
          [tenantId, sleepOut.alertTicketId],
        );
        expect(ticketRes.rows).toHaveLength(1);
        expect(ticketRes.rows[0]!.target_department_no).toBe(5);
        expect(ticketRes.rows[0]!.unit_id).toBe(unit101Id);
        expect(ticketRes.rows[0]!.reservation_id).toBe(res101Id);
        expect(ticketRes.rows[0]!.subcategory_code).toBe('SLEEP_OUT');
      },
    );

    // Room 103 is VACANT (no CHECKED_IN stay). Maid sees OCCUPIED (luggage present) -> SKIP + Dept 05 alert ticket
    const skipReport = await hkRepo.flagRoomDiscrepancy(
      tenantId,
      {
        unitId: unit103Id,
        maidPhysicalOccupancy: 'OCCUPIED',
        notes: 'Two suitcases inside vacant room 103',
      },
      maidActor,
    );
    expect(skipReport.discrepancyType).toBe('SKIP');
    expect(skipReport.foIsOccupied).toBe(false);
    expect(skipReport.task.sleep_skip_discrepancy).toBe('SKIP');
    expect(skipReport.alertTicketId).toBeTruthy();

    // Verify CanonicalOperationsRepository.enqueueHkTask persists real DND + photo URI (no hardcoded 'NONE')
    const dndTask = await opsRepo.enqueueHkTask(tenantId, {
      unitId: unit102Id,
      businessDate,
      taskType: 'STAYOVER_CLEAN',
      effortCredits: '1.00',
      sleepSkipDiscrepancy: 'DND',
      dndDoorPhotoUri: 's3://panoptesh-hk/dnd/room-102-1030.jpg',
    });
    expect(dndTask.sleep_skip_discrepancy).toBe('DND');
    expect(dndTask.dnd_door_photo_uri).toBe('s3://panoptesh-hk/dnd/room-102-1030.jpg');

    // listDiscrepancies surfaces all 3 active discrepancies
    const board = await hkRepo.listDiscrepancies(tenantId);
    const types = new Set(board.map((b) => b.sleep_skip_discrepancy));
    expect(types.has('SLEEP_OUT')).toBe(true);
    expect(types.has('SKIP')).toBe(true);
    expect(types.has('DND')).toBe(true);

    // Resolve SLEEP_OUT discrepancy
    const resolved = await hkRepo.resolveDiscrepancy(tenantId, sleepOut.task.hk_task_id, 'Guest confirmed late return');
    expect(resolved.sleep_skip_discrepancy).toBe('NONE');
    expect(resolved.discrepancy_resolved_at).toBeTruthy();
  });

  it('4. Executes full CMMS Work Order lifecycle (OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> VERIFIED) with OOO/OOS blocking & release', async () => {
    // 4a. OOO Work Order on Room 103
    const oooWo = await hkRepo.createWorkOrder(tenantId, {
      unitId: unit103Id,
      assetQrCode: 'HVAC-103',
      woPriority: 'EMERGENCY',
      holdClassification: 'OOO',
      issueDescription: 'Thermal pipe valve leak',
    });
    expect(oooWo.wo_status).toBe('OPEN');
    expect(oooWo.hk_condition_status).toBe('OUT_OF_ORDER');

    // HK Supervisor CANNOT mark Room 103 INSPECTED while OOO WO is open -> 409 CMMS_HK_RECLEAN_INTERLOCK_ACTIVE
    const hkTask103 = await hkRepo.createHkTask(tenantId, { unitId: unit103Id, taskType: 'DEEP_CLEAN' });
    let interlockErr: unknown = null;
    try {
      await hkRepo.advanceHkTaskStatus(tenantId, hkTask103.hk_task_id, 'INSPECTED', supervisorActor);
    } catch (err) {
      interlockErr = err;
    }
    expect(interlockErr).toBeInstanceOf(HkInterlockError);
    expect((interlockErr as HkInterlockError).statusCode).toBe(409);
    expect((interlockErr as HkInterlockError).code).toBe('CMMS_HK_RECLEAN_INTERLOCK_ACTIVE');

    // Lifecycle: OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> VERIFIED
    const assigned = await hkRepo.transitionWorkOrderStatus(tenantId, oooWo.wo_id, {
      nextStatus: 'ASSIGNED',
      assignedTechUserId: techUserId,
    });
    expect(assigned.wo_status).toBe('ASSIGNED');
    expect(assigned.assigned_tech_user_id).toBe(techUserId);

    const inProgress = await hkRepo.transitionWorkOrderStatus(tenantId, oooWo.wo_id, {
      nextStatus: 'IN_PROGRESS',
    });
    expect(inProgress.wo_status).toBe('IN_PROGRESS');
    expect(inProgress.started_at).toBeTruthy();

    const resolved = await hkRepo.transitionWorkOrderStatus(tenantId, oooWo.wo_id, {
      nextStatus: 'RESOLVED',
      resolutionNotes: 'Replaced thermal valve and pressure-tested',
    });
    expect(resolved.wo_status).toBe('RESOLVED');
    expect(resolved.spawned_post_repair_hk).toBeTruthy();
    expect(resolved.hk_condition_status).toBe('DIRTY');

    const verified = await hkRepo.transitionWorkOrderStatus(
      tenantId,
      oooWo.wo_id,
      { nextStatus: 'VERIFIED' },
      supervisorActor,
    );
    expect(verified.wo_status).toBe('VERIFIED');
    expect(verified.verified_at).toBeTruthy();
    expect(verified.verified_by_user_id).toBe(supervisorUserId);

    // 4b. OOS Work Order on Room 102 (currently INSPECTED -> OUT_OF_SERVICE -> restored to INSPECTED)
    const oosWo = await hkRepo.createWorkOrder(tenantId, {
      unitId: unit102Id,
      assetQrCode: 'TV-102',
      woPriority: 'NORMAL',
      holdClassification: 'OOS',
      issueDescription: 'Minor TV bracket alignment',
    });
    expect(oosWo.hk_condition_status).toBe('OUT_OF_SERVICE');
    expect(oosWo.previous_hk_condition_status).toBe('INSPECTED');

    const oosResolved = await hkRepo.transitionWorkOrderStatus(tenantId, oosWo.wo_id, {
      nextStatus: 'RESOLVED',
      resolutionNotes: 'Bracket tightened',
    });
    expect(oosResolved.wo_status).toBe('RESOLVED');
    expect(oosResolved.hk_condition_status).toBe('INSPECTED');
  });
});
