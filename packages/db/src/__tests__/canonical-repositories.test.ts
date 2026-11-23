import crypto from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CanonicalUnitRepository,
  CanonicalReservationRepository,
  CanonicalFolioLedgerRepository,
  CanonicalNightAuditRepository,
  CanonicalOperationsRepository,
  CanonicalFnbSpaRepository,
  CanonicalTimeshareRepository,
  CanonicalOutboxRepository,
  CanonicalRevenueB2bBanquetRepository,
  CanonicalGuestExperienceHkRepository,
  CanonicalEngineeringSpaWellnessRepository,
  CanonicalHrSecurityB2bRepository,
} from '../index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Batch B1: Canonical Normalized PostgreSQL OLTP Repositories (Live PG)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
  const unitRepo = new CanonicalUnitRepository(driver);
  const resRepo = new CanonicalReservationRepository(driver);
  const folioRepo = new CanonicalFolioLedgerRepository(driver);
  const nightAuditRepo = new CanonicalNightAuditRepository(driver);
  const opsRepo = new CanonicalOperationsRepository(driver);
  const fnbSpaRepo = new CanonicalFnbSpaRepository(driver);
  const tsRepo = new CanonicalTimeshareRepository(driver);
  const outboxRepo = new CanonicalOutboxRepository(driver);
  const revRepo = new CanonicalRevenueB2bBanquetRepository(driver);
  const gxHkRepo = new CanonicalGuestExperienceHkRepository(driver);
  const engSpaRepo = new CanonicalEngineeringSpaWellnessRepository(driver);
  const hrSecRepo = new CanonicalHrSecurityB2bRepository(driver);

  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();
  const reservationId2 = crypto.randomUUID();
  const folioWindowId = crypto.randomUUID();
  const businessDate = '2026-11-23';

  beforeAll(async () => {
    const suffix = tenantId.slice(0, 8);
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency, created_at
         ) VALUES ($1::uuid, $2, 'Batch B1 Test Campus', $3::date, '03:00:00', 'TRY', NOW())`,
        [tenantId, `B1-${suffix}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr, e_defter_locked_until, created_at
         ) VALUES ($1::uuid, $2::uuid, $3, 'Batch B1 Hotel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1, '2026-10-31'::date, NOW())`,
        [vknId, tenantId, `${Math.floor(1000000000 + Math.random() * 8999999999)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-B1', 'Block B1', 'HOTEL_TOWER', 'EGM_POLIS')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'STD-B1', 'Standart Oda', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantId],
      );
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, holds_tr_ykn_residence,
           first_name, last_name, dob_precision, vip_loyalty_tier, blacklist_status,
           mobility_evac_assist, thermal_cardiac_flag, iys_sms_opt_in, iys_whatsapp_opt_in,
           iys_email_opt_in, created_at
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKK', 'TR', false,
           'Test', 'Guest', 'EXACT', 'STANDARD', 'CLEAR',
           false, false, false, false, false, NOW()
         )`,
        [profileId, tenantId],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('CanonicalUnitRepository upserts and transitions physical_unit statuses', async () => {
    const created = await unitRepo.upsertUnit(tenantId, {
      unitId,
      sellerVknId: vknId,
      unitNumber: 'B1-101',
      blockId,
      floorNumber: 1,
      hkSectionCode: 'SEC-1',
      categoryId,
      foOccupancyStatus: 'VACANT',
      hkConditionStatus: 'INSPECTED',
    });
    expect(created.unit_number).toBe('B1-101');
    expect(created.fo_occupancy_status).toBe('VACANT');

    const updated = await unitRepo.updateUnitStatus(tenantId, unitId, {
      foOccupancyStatus: 'OCCUPIED',
      hkConditionStatus: 'DIRTY',
    });
    expect(updated?.fo_occupancy_status).toBe('OCCUPIED');
    expect(updated?.hk_condition_status).toBe('DIRTY');

    const listed = await unitRepo.listUnits(tenantId);
    expect(listed.some((u) => u.unit_id === unitId)).toBe(true);
  });

  it('CanonicalReservationRepository persists reservations & stays and enforces native PG GiST 23P01 overlap exclusion', async () => {
    const res1 = await resRepo.createReservation(tenantId, {
      reservationId,
      pnrCode: `PNR-B1-${tenantId.slice(0, 6)}`,
      primaryProfileId: profileId,
      assignedUnitId: unitId,
      channelSourceCode: 'DIRECT_WEB',
      arrivalDate: '2026-12-01',
      departureDate: '2026-12-05',
    });
    expect(res1.reservation_id).toBe(reservationId);

    const win = await folioRepo.ensureFolioWindow(tenantId, {
      folioWindowId,
      reservationId,
      windowNumber: 1,
      windowPurpose: 'GUEST_PRIMARY',
      sellerVknId: vknId,
      payerProfileId: profileId,
    });
    expect(win.folio_window_id).toBe(folioWindowId);

    const stay1 = await resRepo.assignStayOccupant(tenantId, {
      sellerVknId: vknId,
      unitId,
      reservationId,
      profileId,
      arrivalDate: '2026-12-01',
      departureDate: '2026-12-05',
      completedMonthsAtRef: 360,
      targetFolioWindowId: folioWindowId,
    });
    expect(stay1.unit_id).toBe(unitId);

    // Overlapping stay on the exact same unit must fail natively with PostgreSQL SQLSTATE 23P01
    await resRepo.createReservation(tenantId, {
      reservationId: reservationId2,
      pnrCode: `PNR-B1B-${tenantId.slice(0, 6)}`,
      primaryProfileId: profileId,
      assignedUnitId: unitId,
      channelSourceCode: 'DIRECT_WEB',
      arrivalDate: '2026-12-03',
      departureDate: '2026-12-07',
    });

    let caughtPgCode = '';
    try {
      await resRepo.assignStayOccupant(tenantId, {
        sellerVknId: vknId,
        unitId,
        reservationId: reservationId2,
        profileId,
        arrivalDate: '2026-12-03',
        departureDate: '2026-12-07',
        completedMonthsAtRef: 360,
        targetFolioWindowId: folioWindowId,
      });
    } catch (err) {
      caughtPgCode = String((err as { code?: unknown })?.code ?? '');
    }
    expect(caughtPgCode).toBe('23P01');
  });

  it('CanonicalFolioLedgerRepository commits balanced double-entry batches and rejects unbalanced batches natively (23514)', async () => {
    // 1. Unbalanced single-leg batch must be rejected by trg_folio_ledger_double_entry_balance (23514)
    let unbalancedPgCode = '';
    try {
      await folioRepo.postJournalBatch(tenantId, [
        {
          folioWindowId,
          sellerVknId: vknId,
          unitId,
          businessDate,
          entryDirection: 'D',
          trxCode: 'RM_CHG',
          usaliScheduleCode: 'SCH-01',
          logoGlAccountCode: '120.01.001',
          netAmountTry: '1000.00',
          kdvRatePct: '10.00',
          kdvAmountTry: '100.00',
          konaklamaTaxRatePct: '2.00',
          konaklamaTaxAmtTry: '20.00',
          grossAmountTry: '1120.00',
        },
      ]);
    } catch (err) {
      unbalancedPgCode = String((err as { code?: unknown })?.code ?? '');
    }
    expect(unbalancedPgCode).toBe('23514');

    // 2. Balanced double-entry batch (D 1120.00 + C 1120.00) must commit cleanly
    const batch = await folioRepo.postJournalBatch(tenantId, [
      {
        folioWindowId,
        sellerVknId: vknId,
        unitId,
        businessDate,
        entryDirection: 'D',
        trxCode: 'GUEST_AR',
        usaliScheduleCode: 'SCH-01',
        logoGlAccountCode: '120.01.001',
        netAmountTry: '1120.00',
        grossAmountTry: '1120.00',
        isRevenue: false,
      },
      {
        folioWindowId,
        sellerVknId: vknId,
        unitId,
        businessDate,
        entryDirection: 'C',
        trxCode: 'RM_REV',
        usaliScheduleCode: 'SCH-01',
        logoGlAccountCode: '600.01.001',
        netAmountTry: '1000.00',
        kdvRatePct: '10.00',
        kdvAmountTry: '100.00',
        konaklamaTaxRatePct: '2.00',
        konaklamaTaxAmtTry: '20.00',
        grossAmountTry: '1120.00',
        isRevenue: true,
      },
    ]);
    expect(batch.entries.length).toBe(2);
    expect(batch.entries[0]?.journal_batch_id).toBe(batch.journalBatchId);
  });

  it('CanonicalNightAuditRepository computes live Trial Balance and records Night Audit rollover', async () => {
    const tb = await nightAuditRepo.queryTrialBalanceForDate(tenantId, businessDate);
    expect(tb.entryCount).toBe(2);
    expect(tb.totalDebitsTry).toBe('1120.00');
    expect(tb.totalCreditsTry).toBe('1120.00');
    expect(tb.netImbalanceTry).toBe('0.00');
    expect(tb.isBalanced).toBe(true);

    const run = await nightAuditRepo.recordNightAuditRollover(tenantId, {
      businessDateClosed: businessDate,
      guestLedgerBalance: '1120.00',
      cityLedgerBalance: '0.00',
      depositLedgerBalance: '0.00',
      logoMahsupPushed: true,
    });
    expect(run.business_date_closed).toBe(businessDate);
    expect(run.logo_mahsup_pushed).toBe(true);
  });

  it('Batch B2: CanonicalOperationsRepository & CanonicalOutboxRepository commit HK/CMMS/Valet & FOR UPDATE SKIP LOCKED outbox claiming', async () => {
    const hkTask = await opsRepo.enqueueHkTask(tenantId, {
      sellerVknId: vknId,
      unitId,
      businessDate,
      taskType: 'CHECKOUT_CLEAN',
      effortCredits: '1.50',
    });
    expect(hkTask.task_status).toBe('QUEUED');
    const inspected = await opsRepo.transitionHkTaskStatus(tenantId, hkTask.hk_task_id, 'INSPECTED');
    expect(inspected?.task_status).toBe('INSPECTED');

    const wo = await opsRepo.createCmmsWorkOrder(tenantId, {
      sellerVknId: vknId,
      unitId,
      woPriority: 'HIGH',
      holdClassification: 'NONE',
    });
    expect(wo.wo_status).toBe('OPEN');

    const valet = await opsRepo.recordValetCustody(tenantId, {
      reservationId,
      licensePlate: '14-B2-991',
      parkingBayCode: 'BAY-A1',
      keySafeHookNo: 12,
    });
    expect(valet.valet_status).toBe('PARKED');

    const enqueued = await outboxRepo.enqueue(tenantId, {
      sellerVknId: vknId,
      targetSystem: 'GIB_UBL_TR',
      idempotencyKey: `b2-outbox-${tenantId.slice(0, 8)}`,
      payload: { docType: 'E_ADISYON', checkId: 'CHK-B2' },
    });
    expect(enqueued.delivery_status).toBe('PENDING');

    const claimed = await outboxRepo.claimPendingBatch(tenantId, 10);
    expect(claimed.some((r) => r.outbox_id === enqueued.outbox_id && r.delivery_status === 'IN_FLIGHT')).toBe(true);

    // Second concurrent claim must return 0 rows because the event is now IN_FLIGHT
    const secondClaim = await outboxRepo.claimPendingBatch(tenantId, 10);
    expect(secondClaim.length).toBe(0);

    const delivered = await outboxRepo.markPublished(tenantId, enqueued.outbox_id);
    expect(delivered?.delivery_status).toBe('DELIVERED');

    // Verify F&B/Spa and Timeshare query repositories execute cleanly against live PG
    const lots = await fnbSpaRepo.listExpiringFefoLots(tenantId);
    expect(Array.isArray(lots)).toBe(true);
    const contracts = await tsRepo.listContracts(tenantId);
    expect(Array.isArray(contracts)).toBe(true);
  });

  it('Batch B2.5: Extended Track A canonical repositories persist policy, laundry/loan, legionella, and safe-deposit rows to live PG', async () => {
    const policy = await revRepo.upsertCancellationPolicy(tenantId, {
      policyCode: `FLEX-B25-${tenantId.slice(0, 6)}`,
      depositPctAtBooking: '20.00',
      balanceDueDaysBefore: 7,
      freeCancelDaysBefore: 2,
      lateCancelPenaltyType: 'FIRST_NIGHT',
      lateCancelPenaltyVal: '1.00',
    });
    expect(policy.policy_code).toContain('FLEX-B25');

    const laundry = await gxHkRepo.createLaundryOrder(tenantId, {
      batchType: 'GUEST_EXPRESS',
      soiledWeightKg: '2.50',
      expressSurchargeApply: true,
    });
    expect(laundry.express_surcharge_apply).toBe(true);

    const loan = await gxHkRepo.logLoanItemCustody(tenantId, {
      sellerVknId: vknId,
      unitId,
      reservationId,
      recordType: 'LOAN_ISSUED',
      loanItemBarcode: 'LOAN-CRIB-B25',
    });
    expect(loan.loan_item_barcode).toBe('LOAN-CRIB-B25');

    const leg = await engSpaRepo.recordLegionellaLog(tenantId, {
      sellerVknId: vknId,
      businessDate,
      loopType: 'THERMAL_DOMESTIC',
      loopCode: 'THERMAL-LOOP-NORTH-01',
      boilerTempC: '64.5',
      returnTempC: '56.8',
      labLegionellaCfuL: 0,
    });
    expect(leg.loop_code).toBe('THERMAL-LOOP-NORTH-01');

    const stays = await resRepo.listStayOccupants(tenantId);
    const activeStayId = stays[0]?.stay_id;
    expect(activeStayId).toBeTruthy();
    const sdb = await hrSecRepo.assignSafeDepositBox(tenantId, {
      safeBoxNumber: 'SDB-B25-01',
      stayId: activeStayId!,
    });
    expect(sdb.safe_box_number).toBe('SDB-B25-01');
  });
});
