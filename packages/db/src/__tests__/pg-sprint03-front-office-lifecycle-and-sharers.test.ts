import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 03 — Live PostgreSQL 17.11 Front Office Lifecycle, Sharers, Lock-Off, Room Moves, KBS 1774 & Groups', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const extRepo = new ExternalIntegrationHubRepository(driver);

  const tenantKey = `s03_fo_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catStdId = crypto.randomUUID();
  const catSuiteId = crypto.randomUUID();
  const unit101Id = crypto.randomUUID(); // INSPECTED
  const unit102Id = crypto.randomUUID(); // INSPECTED (target for room move)
  const unitDirtyId = crypto.randomUUID(); // DIRTY
  const unitOooId = crypto.randomUUID(); // OUT_OF_ORDER
  const lockOffParentId = crypto.randomUUID(); // Lock-off parent suite
  const lockOffChildId = crypto.randomUUID(); // Lock-off child room
  const unitNoShowId = crypto.randomUUID(); // For No-Show batch
  const unitGrp1Id = crypto.randomUUID(); // Group guest 1
  const unitGrp2Id = crypto.randomUUID(); // Group guest 2

  const pkgId = crypto.randomUUID();
  const polFlexId = crypto.randomUUID();
  const polStrictId = crypto.randomUUID();
  const rpFlexId = crypto.randomUUID();
  const rpStrictId = crypto.randomUUID();
  const cariId = crypto.randomUUID();

  beforeAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S03_${suf}`, `Sprint03 Thermal Resort ${suf}`, businessDate],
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
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [tenantId],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint03 Resort AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `88${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Main Wing S03', 'HOTEL_WING')`,
        [blockId, tenantId, `B03_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Standard Thermal', 2, 2),
           ($2::uuid, $3::uuid, $5, 'King Thermal Suite', 4, 2)`,
        [catStdId, catSuiteId, tenantId, `STD_${suf}`, `STE_${suf}`],
      );

      const units: Array<[string, string, string, string, string]> = [
        [unit101Id, '101', catStdId, 'VACANT', 'INSPECTED'],
        [unit102Id, '102', catSuiteId, 'VACANT', 'INSPECTED'],
        [unitDirtyId, '103', catStdId, 'VACANT', 'DIRTY'],
        [unitOooId, '104', catStdId, 'VACANT', 'OUT_OF_ORDER'],
        [lockOffParentId, '200', catSuiteId, 'VACANT', 'INSPECTED'],
        [lockOffChildId, '201', catStdId, 'VACANT', 'INSPECTED'],
        [unitNoShowId, '301', catStdId, 'VACANT', 'INSPECTED'],
        [unitGrp1Id, '401', catStdId, 'VACANT', 'INSPECTED'],
        [unitGrp2Id, '402', catStdId, 'VACANT', 'INSPECTED'],
      ];
      for (const [uId, uNo, catId, fo, hk] of units) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, $6, $7)`,
          [uId, tenantId, uNo, blockId, catId, fo, hk],
        );
      }

      // Lock-Off DAG edge: Parent 200 <-> Child 201
      await client.query(
        `INSERT INTO public.lock_off_dag_edge (tenant_id, parent_unit_id, child_unit_id, connecting_door_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'DOOR-200-201')`,
        [tenantId, lockOffParentId, lockOffChildId],
      );

      // Package, 2 distinct cancellation policies, and 2 rate plans
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'PKG-BB', 'Oda Kahvalti')`,
        [pkgId, tenantId],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES
           ($1::uuid, $3::uuid, 'POL-FLEX-2D', 2, 'FIRST_NIGHT_PENALTY', 1.00),
           ($2::uuid, $3::uuid, 'POL-NONREF-30D', 30, 'PERCENT_TOTAL', 100.00)`,
        [polFlexId, polStrictId, tenantId],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES
           ($1::uuid, $3::uuid, 'BAR_FLEX', 'Flexible Rate', $4::uuid, $5::uuid),
           ($2::uuid, $3::uuid, 'NRF_STRICT', 'Non-Refundable Rate', $4::uuid, $6::uuid)`,
        [rpFlexId, rpStrictId, tenantId, pkgId, polFlexId, polStrictId],
      );

      // Corporate B2B Cari for Group Master Folio
      await client.query(
        `INSERT INTO public.b2b_cari_account (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title)
         VALUES ($1::uuid, $2::uuid, 'CORPORATE', $3, $4, 'Anatolia Pharma Congress AS')`,
        [cariId, tenantId, `CARI_${suf}`, `99${String(Date.now()).slice(-8)}`],
      );
    });
  });

  afterAll(async () => {
    await driver.close();
  });

  it('1. Allows 2 guest sharers on the same reservation & unit without 23P01 GiST crash', async () => {
    const res = await resRepo.createReservation(tenantKey, {
      pnrCode: `SHR-${suf.slice(0, 6)}`,
      guest: {
        firstName: 'Ahmet',
        lastName: 'Kaya',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1985-05-10',
        gender: 'M',
      },
      unitId: unit101Id,
      categoryId: catStdId,
      ratePlanId: rpFlexId,
      arrivalDate: '2026-12-05',
      departureDate: '2026-12-09',
      agreedTotalTry: 12000,
    });

    const sharer1 = await resRepo.addStayOccupant(tenantKey, res.reservation_id, {
      firstName: 'Ahmet',
      lastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '10000000146',
      birthDate: '1985-05-10',
    });
    const sharer2 = await resRepo.addStayOccupant(tenantKey, res.reservation_id, {
      firstName: 'Zeynep',
      lastName: 'Kaya',
      citizenshipCountry: 'TR',
      tcknOrPassport: '20000000234',
      birthDate: '1988-08-15',
    });

    expect(sharer1.stay_id).toBeTruthy();
    expect(sharer2.stay_id).toBeTruthy();
    expect(sharer2.stay_id).not.toBe(sharer1.stay_id);

    const occupants = await resRepo.listStayOccupants(tenantKey, res.reservation_id);
    expect(occupants.length).toBe(2);
  });

  it('2. Rejects overlapping CONFIRMED reservations on the same physical unit with PG 23P01 GiST exclusion', async () => {
    const profile = await resRepo.upsertProfile(tenantKey, {
      firstName: 'Overlap',
      lastName: 'Guest',
      citizenshipCountry: 'TR',
      tcknOrPassport: '30000000322',
      birthDate: '1990-01-01',
    });

    let pgCode: string | undefined;
    try {
      await driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
             channel_source_code, arrival_date, departure_date, reservation_status
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2, $3::uuid, $4::uuid,
             'DIRECT', '2026-12-06'::date, '2026-12-08'::date, 'CONFIRMED'
           )`,
          [tenantId, `OVL-${suf.slice(0, 6)}`, profile.profile_id, unit101Id],
        );
      });
    } catch (err: unknown) {
      pgCode = (err as { code?: string }).code;
    }

    expect(pgCode).toBe('23P01');
  });

  it('3. Rejects Lock-Off child room booking overlapping its parent suite via DB trigger (23P01)', async () => {
    await resRepo.createReservation(tenantKey, {
      pnrCode: `LKP-${suf.slice(0, 6)}`,
      guest: {
        firstName: 'Parent',
        lastName: 'Suite',
        citizenshipCountry: 'TR',
        tcknOrPassport: '40000000410',
        birthDate: '1982-03-15',
      },
      unitId: lockOffParentId,
      categoryId: catSuiteId,
      arrivalDate: '2026-12-10',
      departureDate: '2026-12-14',
      agreedTotalTry: 24000,
    });

    let pgCode: string | undefined;
    let errMsg = '';
    try {
      await resRepo.createReservation(tenantKey, {
        pnrCode: `LKC-${suf.slice(0, 6)}`,
        guest: {
          firstName: 'Child',
          lastName: 'Room',
          citizenshipCountry: 'TR',
          tcknOrPassport: '50000000508',
          birthDate: '1991-07-20',
        },
        unitId: lockOffChildId,
        categoryId: catStdId,
        arrivalDate: '2026-12-11',
        departureDate: '2026-12-13',
        agreedTotalTry: 8000,
      });
    } catch (err: unknown) {
      pgCode = (err as { code?: string }).code;
      errMsg = (err as Error).message;
    }

    expect(pgCode).toBe('23P01');
    expect(errMsg).toContain('LOCK_OFF_EXCLUSIVITY_CONFLICT');
  });

  it('4. Enforces Check-In room readiness (rejects DIRTY/OOO) & KBS 1774 fields, then enqueues PG KBS_EGM outbox', async () => {
    // 4a. DIRTY room rejected without override
    const dirtyRes = await resRepo.createReservation(tenantKey, {
      pnrCode: `DRT-${suf.slice(0, 6)}`,
      guest: {
        firstName: 'Dirty',
        lastName: 'Check',
        citizenshipCountry: 'TR',
        tcknOrPassport: '60000000696',
        birthDate: '1987-02-14',
        gender: 'M',
      },
      unitId: unitDirtyId,
      categoryId: catStdId,
      arrivalDate: '2026-12-05',
      departureDate: '2026-12-07',
    });
    await expect(
      resRepo.transitionReservationStatus(tenantKey, dirtyRes.reservation_id, 'CHECKED_IN'),
    ).rejects.toThrow(/ROOM_NOT_INSPECTED_FOR_CHECKIN/);

    // 4b. INSPECTED room with missing birth_date rejected by KBS 1774 gate
    const allRes = await resRepo.listReservations(tenantKey);
    const stay101 = allRes.find((r) => r.assigned_unit_id === unit101Id)!;
    // Temporarily null birth_date to verify KBS 1774 validation
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.golden_profile SET birth_date = NULL WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, stay101.primary_profile_id],
      );
    });
    await expect(
      resRepo.transitionReservationStatus(tenantKey, stay101.reservation_id, 'CHECKED_IN'),
    ).rejects.toThrow(/KBS_1774_REQUIRED_FIELDS_MISSING/);

    // 4c. INSPECTED room with valid KBS 1774 fields succeeds + enqueues PENDING KBS_EGM outbox row
    const checkedIn = await resRepo.transitionReservationStatus(tenantKey, stay101.reservation_id, 'CHECKED_IN', {
      birthDate: '1985-05-10',
      kbsJurisdiction: 'EGM_POLIS',
    });
    expect(checkedIn.reservation_status).toBe('CHECKED_IN');

    const outboxRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-GIRIS-${stay101.reservation_id}`],
      );
      return q.rows[0];
    });
    expect(outboxRow?.target_system).toBe('KBS_EGM');
    expect(outboxRow?.delivery_status).toBe('PENDING');
  });

  it('5. Executes moveRoomAtomic from Room 101 to Room 102 -> frees 101 as VACANT+DIRTY (+ HK task), occupies 102, posts upgrade fee & audit', async () => {
    const allRes = await resRepo.listReservations(tenantKey);
    const stay101 = allRes.find((r) => r.assigned_unit_id === unit101Id)!;

    const moveRes = await resRepo.moveRoomAtomic(tenantKey, stay101.reservation_id, unit102Id, {
      recalculateRate: true,
      upgradeFeeTry: 750,
      reason: 'Guest requested King Thermal Suite upgrade',
    });

    expect(moveRes.previousUnitId).toBe(unit101Id);
    expect(moveRes.targetUnitId).toBe(unit102Id);
    expect(moveRes.hkTaskId).toBeTruthy();
    expect(moveRes.rateAdjustmentTry).toBe('750.00');
    expect(moveRes.auditEventId).toBeTruthy();

    const unitsAfter = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ unit_id: string; fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT unit_id, fo_occupancy_status, hk_condition_status
         FROM public.physical_unit
         WHERE tenant_id = $1::uuid AND unit_id IN ($2::uuid, $3::uuid)`,
        [tenantId, unit101Id, unit102Id],
      );
      return q.rows;
    });
    const u101 = unitsAfter.find((u) => u.unit_id === unit101Id)!;
    const u102 = unitsAfter.find((u) => u.unit_id === unit102Id)!;
    expect(u101.fo_occupancy_status).toBe('VACANT');
    expect(u101.hk_condition_status).toBe('DIRTY');
    expect(u102.fo_occupancy_status).toBe('OCCUPIED');

    // Verify ROOM_MOVE_CLEAN HK task exists
    const hkTask = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ task_type: string }>(
        `SELECT task_type FROM public.hk_room_cleaning_task WHERE tenant_id = $1::uuid AND hk_task_id = $2::uuid`,
        [tenantId, moveRes.hkTaskId],
      );
      return q.rows[0];
    });
    expect(hkTask?.task_type).toBe('ROOM_MOVE_CLEAN');
  });

  it('6. Revokes & re-encodes lost keycard, rejects CHECKED_OUT with open balance, then succeeds after payment (VACANT/DIRTY, keys revoked, KBS_CIKIS)', async () => {
    const allRes = await resRepo.listReservations(tenantKey);
    const stay = allRes.find((r) => r.assigned_unit_id === unit102Id)!;

    // Issue key 1 then revoke & reissue -> seq 2
    const key1 = await resRepo.revokeAndReissueKeycard(tenantKey, stay.reservation_id);
    expect(key1.kaleKeySeqCounter).toBe(1);
    const key2 = await resRepo.revokeAndReissueKeycard(tenantKey, stay.reservation_id);
    expect(key2.revokedCount).toBe(1);
    expect(key2.kaleKeySeqCounter).toBe(2);

    // Check-out rejected due to 750.00 TRY open upgrade balance
    await expect(
      resRepo.transitionReservationStatus(tenantKey, stay.reservation_id, 'CHECKED_OUT'),
    ).rejects.toThrow(/FOLIO_BALANCE_OPEN/);

    // Settle 750.00 TRY balance
    await folioRepo.postFolioPayment(tenantKey, {
      reservationId: stay.reservation_id,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: 750,
      postedByUserId: null,
    });

    // Check-out now succeeds
    const checkedOut = await resRepo.transitionReservationStatus(tenantKey, stay.reservation_id, 'CHECKED_OUT');
    expect(checkedOut.reservation_status).toBe('CHECKED_OUT');

    // Verify unit 102 is VACANT + DIRTY, keys revoked, KBS_CIKIS queued
    const verification = await driver.withTenantTransaction(tenantId, async (client) => {
      const u = await client.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unit102Id],
      );
      const activeKeys = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.credential_media_pass
         WHERE tenant_id = $1::uuid AND scope_1_door_status = 'ACTIVE'`,
        [tenantId],
      );
      const kbsOut = await client.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-CIKIS-${stay.reservation_id}`],
      );
      return { unit: u.rows[0], activeKeys: activeKeys.rows[0]?.cnt ?? -1, kbsOut: kbsOut.rows[0] };
    });

    expect(verification.unit?.fo_occupancy_status).toBe('VACANT');
    expect(verification.unit?.hk_condition_status).toBe('DIRTY');
    expect(verification.activeKeys).toBe(0);
    expect(verification.kbsOut?.target_system).toBe('KBS_CIKIS');
    expect(verification.kbsOut?.delivery_status).toBe('PENDING');

    // Guard: modifyReservation must reject CHECKED_OUT stays
    await expect(
      resRepo.modifyReservation(tenantKey, stay.reservation_id, { departureDate: '2026-12-12' }),
    ).rejects.toThrow(/RESERVATION_NOT_MODIFIABLE/);
  });

  it('7. Evaluates cancellation policy bound to actual rate_plan_id, runs processNoShowBatch, and reinstates NO_SHOW stay', async () => {
    // Booking on FLEX plan (2d free window), arrival 5 days out -> 0.00 TRY penalty (even though STRICT 30d policy exists in tenant!)
    const flexRes = await resRepo.createReservation(tenantKey, {
      pnrCode: `FLX-${suf.slice(0, 6)}`,
      guest: { firstName: 'Flex', lastName: 'Guest', citizenshipCountry: 'TR', tcknOrPassport: '70000000784', birthDate: '1992-04-12' },
      ratePlanId: rpFlexId,
      categoryId: catStdId,
      arrivalDate: '2026-12-10',
      departureDate: '2026-12-12',
      agreedTotalTry: 6000,
    });
    const flexEval = await extRepo.evaluateCancellationPolicyPenalty(tenantKey, flexRes.reservation_id);
    expect(flexEval.policyCode).toBe('POL-FLEX-2D');
    expect(flexEval.isFreeCancel).toBe(true);
    expect(flexEval.computedPenaltyTry).toBe('0.00');

    // Past-due booking on STRICT plan (100% total) -> No-Show batch marks NO_SHOW, posts 9000 TRY penalty, releases unit
    const nsRes = await resRepo.createReservation(tenantKey, {
      pnrCode: `NSH-${suf.slice(0, 6)}`,
      guest: { firstName: 'NoShow', lastName: 'Guest', citizenshipCountry: 'TR', tcknOrPassport: '80000000872', birthDate: '1989-11-03' },
      unitId: unitNoShowId,
      ratePlanId: rpStrictId,
      categoryId: catStdId,
      arrivalDate: '2026-12-05',
      departureDate: '2026-12-08',
      agreedTotalTry: 9000,
    });
    const strictEval = await extRepo.evaluateCancellationPolicyPenalty(tenantKey, nsRes.reservation_id);
    expect(strictEval.policyCode).toBe('POL-NONREF-30D');
    expect(strictEval.computedPenaltyTry).toBe('9000.00');

    const batch = await resRepo.processNoShowBatch(tenantKey, '2026-12-05');
    expect(batch.processedReservationIds).toContain(nsRes.reservation_id);
    expect(Number(batch.totalPenaltyTry)).toBeGreaterThanOrEqual(9000);

    // Reinstate NO_SHOW -> CONFIRMED
    const reinstated = await resRepo.transitionReservationStatus(tenantKey, nsRes.reservation_id, 'CONFIRMED');
    expect(reinstated.reservation_status).toBe('CONFIRMED');
  });

  it('8. Creates Group Master Folio & imports Rooming List with linked child reservations and Room & Tax routing rules', async () => {
    const group = await resRepo.createGroupBlockWithMasterFolio(tenantKey, {
      groupCode: `GRP${suf.slice(0, 5).toUpperCase()}`,
      groupName: 'Anatolia Pharma Summit 2026',
      organizerCariId: cariId,
      arrivalDate: '2026-12-15',
      departureDate: '2026-12-18',
    });
    expect(group.master_pm_folio_win_id).toBeTruthy();

    const imported = await resRepo.importGroupRoomingList(tenantKey, group.group_id, [
      {
        guest: { firstName: 'Dr. Ali', lastName: 'Demir', citizenshipCountry: 'TR', tcknOrPassport: '90000000960', birthDate: '1978-06-22' },
        unitId: unitGrp1Id,
        categoryId: catStdId,
        agreedTotalTry: 10500,
      },
      {
        guest: { firstName: 'Dr. Elif', lastName: 'Yildiz', citizenshipCountry: 'TR', tcknOrPassport: '91000000958', birthDate: '1983-09-14' },
        unitId: unitGrp2Id,
        categoryId: catStdId,
        agreedTotalTry: 10500,
      },
    ]);

    expect(imported.importedCount).toBe(2);
    expect(imported.routingRulesCreated).toBe(4); // ROOM_CHARGE + ACCOMMODATION x 2

    const rulesCount = await driver.withTenantTransaction(tenantId, async (client) => {
      const q = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM public.folio_routing_rule
         WHERE tenant_id = $1::uuid
           AND group_id = $2::uuid
           AND target_folio_window_id = $3::uuid`,
        [tenantId, group.group_id, group.master_pm_folio_win_id],
      );
      return q.rows[0]?.cnt ?? 0;
    });
    expect(rulesCount).toBe(4);
  });
});
