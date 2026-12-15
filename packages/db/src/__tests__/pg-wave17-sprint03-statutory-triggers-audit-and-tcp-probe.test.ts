/**
 * Wave-17 Sprint 03 — Statutory Triggers (1-Yr Cayma), Multi-VKN HOA GL,
 * Audit `SYSTEM` Actor, KBS Sequence, Lock-Off Advisory Lock & Live TCP Printer Probes
 * (Zero-Mock Live PostgreSQL 17.11 Integration Suite)
 *
 * Proves all Sprint 03 deliverables against real PostgreSQL 17.11:
 *  1. Unified TKHK 6502 cooling-off (`public.effective_tkhk6502_cooling_off_end`):
 *     Contract on day 20 with `withdrawal_form_delivered_at IS NULL` is blocked by DB triggers
 *     on senet/payment AND excluded from `runMonthlyAidatAccrualBatch`; once
 *     `withdrawal_form_delivered_at` is set and 14 days pass, aidat accrual & senet collection succeed.
 *  2. Senet double-collection rejects `409 SENET_ALREADY_SETTLED_OR_CANCELLED`;
 *     `public.hoa_gl_journal_entry` rejects `seller_vkn_id = NULL` (`23514`);
 *     `registerSenetCollection` uses `resort_tenant_campus.current_business_date` & stamps `seller_vkn_id`.
 *  3. Audit trail never attributes system actions to a human staff row (`SYSTEM_AUDIT_ACTOR_NOT_PROVISIONED`
 *     until `username = 'system.audit'` is provisioned); `public.kbs_event_seq` generates collision-free
 *     monotonic IDs under concurrent calls; lock-off trigger uses `pg_advisory_xact_lock` and blocks overlap.
 *  4. `runHeartbeatOnce()` performs a live 500ms TCP connect probe: marks unreachable printer `OFFLINE`
 *     with `last_error_detail` and reachable local TCP listener `ONLINE` with `last_error_detail = NULL`.
 *  5. `'399.99.999'` suspense GL (`UNMAPPED_GL_ACCOUNT_CODE`), UTC business date fallbacks
 *     (`MISSING_PROPERTY_BUSINESS_DATE`), and DLQ `'default-tenant'` (`TENANT_ID_REQUIRED`) all fail closed.
 */

import crypto from 'node:crypto';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  CoreHkAndCmmsRepository,
  CorePmsOperationsRepository,
  PostgresPoolSqlDriver,
  TimeshareConflictError,
  TimeshareHoaRepository,
  TransactionalOutboxWorker,
  resolveSystemAuditActorTx,
} from '../index.js';
import { startEdgeLanHardwareDaemon } from '../../../../apps/edge-lan-hardware-service/src/index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

async function getFreeClosedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close(() => reject(new Error('Failed to obtain ephemeral port')));
        return;
      }
      const port = addr.port;
      srv.close(() => resolve(port));
    });
  });
}

describe('Wave-17 Sprint 03: Statutory Triggers (1-Yr Cayma), Multi-VKN HOA GL, Audit SYSTEM Actor & Live TCP Probes', () => {
  let driver: PostgresPoolSqlDriver;
  const createdTenantIds: string[] = [];

  beforeAll(() => {
    driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL, max: 10 });
  });

  afterAll(async () => {
    for (const tid of createdTenantIds) {
      await driver
        .query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tid])
        .catch(() => undefined);
    }
    await driver.close();
  });

  async function seedBaseTenant(tag: string, businessDate = '2026-11-15'): Promise<{
    tenantId: string;
    hotelVknId: string;
    hoaVknId: string;
    devVknId: string;
    blockId: string;
    categoryId: string;
    unitId: string;
    profileId: string;
  }> {
    const tenantId = crypto.randomUUID();
    createdTenantIds.push(tenantId);
    const hotelVknId = crypto.randomUUID();
    const hoaVknId = crypto.randomUUID();
    const devVknId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const unitId = crypto.randomUUID();
    const profileId = crypto.randomUUID();

    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const vknBase = String(Math.floor(100000000 + Math.random() * 800000000));

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, $3, $4::date, 'TRY')`,
        [tenantId, `W17S3-${tag}-${suffix}`, `Wave17 S3 Resort ${tag}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, tax_office_name, vkn_tax_number,
           legal_title, logo_company_nr, logo_period_nr
         ) VALUES
           ($1::uuid, $4::uuid, 'HOTEL_OPERATOR', 'Bolu VD', $5, 'W17S3 Hotel A.S.', 101, 1),
           ($2::uuid, $4::uuid, 'TIMESHARE_HOA', 'Bolu VD', $6, 'W17S3 Site Yonetimi', 201, 1),
           ($3::uuid, $4::uuid, 'TIMESHARE_DEVELOPER', 'Bolu VD', $7, 'W17S3 Devremulk A.S.', 301, 1)`,
        [hotelVknId, hoaVknId, devVknId, tenantId, `${vknBase}1`, `${vknBase}2`, `${vknBase}3`],
      );

      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, hotelVknId],
      );

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (
           tenant_id, tax_type_code, rate_percent, effective_from
         ) VALUES
           ($1::uuid, 'KDV_10', 10.0000, DATE '2024-01-01'),
           ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, DATE '2024-01-01'),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, DATE '2024-01-01')`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, $3, 'Block A', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W17S3')`,
        [blockId, tenantId, `BLK-${suffix}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, $3, 'Standard Thermal', 2, 4, 2, 1)`,
        [categoryId, tenantId, `CAT-${suffix}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'S1', 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, categoryId, hotelVknId, `U-${suffix}`],
      );

      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country
         ) VALUES ($1::uuid, $2::uuid, 'Ayse', 'Yilmaz', 'TR')`,
        [profileId, tenantId],
      );
    });

    return { tenantId, hotelVknId, hoaVknId, devVknId, blockId, categoryId, unitId, profileId };
  }

  it('1. Unified TKHK 6502 1-yr cooling-off: blocks senet/payment triggers & excludes aidat batch on day 20 when withdrawal_form_delivered_at IS NULL; allows after delivery', async () => {
    const fx = await seedBaseTenant('CAYMA', '2026-11-20');
    const tsRepo = new TimeshareHoaRepository(driver);
    const contractId = crypto.randomUUID();
    const senetId = crypto.randomUUID();
    const contractNo = `TS-W17S3-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Contract signed 20 days ago, cooling_off_ends_at 6 days ago, but withdrawal_form_delivered_at IS NULL!
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, buyer_profile_id,
           unit_id, annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, signed_at, cooling_off_ends_at,
           withdrawal_form_delivered_at, contract_status, total_contract_price
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'DEVREMULK_DEEDED_KMK', $5::uuid,
           $6::uuid, 5, 15, 1, 24,
           1, 1, NOW() - INTERVAL '20 days', NOW() - INTERVAL '6 days',
           NULL, 'ACTIVE', 250000.00
         )`,
        [contractId, fx.tenantId, fx.devVknId, contractNo, fx.profileId, fx.unitId],
      );
    });

    // 1a. DB trigger enforce_tkhk6502_cooling_off_no_debt MUST block promissory_senet_note INSERT
    let senetErr: { code?: string; message?: string } | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.promissory_senet_note (
             senet_id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 12, '2026-12-15'::date, 10000.00, 'PORTFOLIO')`,
          [senetId, fx.tenantId, fx.devVknId, contractId],
        );
      });
    } catch (e) {
      senetErr = e as { code?: string; message?: string };
    }
    expect(senetErr).not.toBeNull();
    expect(senetErr?.code).toBe('P0001');
    expect(senetErr?.message).toContain('TKHK6502_COOLING_OFF_NO_DEBT');

    // 1b. DB trigger enforce_tkhk6502_cooling_off_no_payment MUST block pay_by_link_intent & hoa_aidat_payment_journal INSERT
    let pblErr: { code?: string; message?: string } | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.pay_by_link_intent (
             payment_intent_id, tenant_id, ts_contract_id, owner_profile_id,
             hold_generation_token, amount_requested, currency_code, installment_count,
             vpos_gateway_code, webhook_status, expires_at
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid,
             $5, 2500.00, 'TRY', 1, 'GARANTI_VPOS', 'PENDING', NOW() + INTERVAL '1 hour'
           )`,
          [crypto.randomUUID(), fx.tenantId, contractId, fx.profileId, crypto.randomUUID()],
        );
      });
    } catch (e) {
      pblErr = e as { code?: string; message?: string };
    }
    expect(pblErr).not.toBeNull();
    expect(pblErr?.code).toBe('P0001');
    expect(pblErr?.message).toContain('TKHK6502_COOLING_OFF_NO_PAYMENT');

    let aidatPayErr: { code?: string; message?: string } | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.hoa_aidat_payment_journal (
             payment_id, tenant_id, ts_contract_id, payment_date, paid_amount_try, payment_method
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, '2026-11-20'::date, 1500.00, 'EFT')`,
          [crypto.randomUUID(), fx.tenantId, contractId],
        );
      });
    } catch (e) {
      aidatPayErr = e as { code?: string; message?: string };
    }
    expect(aidatPayErr).not.toBeNull();
    expect(aidatPayErr?.code).toBe('P0001');
    expect(aidatPayErr?.message).toContain('TKHK6502_COOLING_OFF_NO_PAYMENT');

    // 1c. runMonthlyAidatAccrualBatch MUST exclude the contract while withdrawal_form_delivered_at IS NULL
    const excludedBatch = await tsRepo.runMonthlyAidatAccrualBatch(fx.tenantId, {
      billingYearMonth: '2026-11',
      totalBudgetTry: '12000.00',
      dueDate: '2026-11-28',
    });
    expect(excludedBatch.contractsCount).toBe(0);
    expect(excludedBatch.insertedCount).toBe(0);

    // 1d. Now set withdrawal_form_delivered_at = signed_at + 1 day (14 days have already elapsed!)
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET withdrawal_form_delivered_at = signed_at + INTERVAL '1 day'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [fx.tenantId, contractId],
      );
    });

    // Aidat accrual now includes the contract and stamps seller_vkn_id on hoa_gl_journal_entry
    const includedBatch = await tsRepo.runMonthlyAidatAccrualBatch(fx.tenantId, {
      billingYearMonth: '2026-11',
      totalBudgetTry: '12000.00',
      dueDate: '2026-11-28',
    });
    expect(includedBatch.contractsCount).toBe(1);
    expect(includedBatch.insertedCount).toBe(1);

    // Senet INSERT & collection now succeed
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           senet_id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 12, '2026-12-15'::date, 10000.00, 'PORTFOLIO')`,
        [senetId, fx.tenantId, fx.devVknId, contractId],
      );
    });

    const collected = await tsRepo.registerSenetCollection(fx.tenantId, senetId, {
      paymentMethod: 'BANK_TRANSFER',
    });
    expect(collected).not.toBeNull();
    expect(collected?.custodyStatus).toBe('PAID_SETTLED');

    // Verify hoa_gl_journal_entry stamped seller_vkn_id and property business_date (2026-11-20) on senet collection rows
    const glCheck = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{ seller_vkn_id: string | null; business_date: string }>(
        `SELECT seller_vkn_id::text, TO_CHAR(business_date, 'YYYY-MM-DD') AS business_date
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
        [fx.tenantId, collected!.journalBatchId],
      );
      return r.rows;
    });
    expect(glCheck.length).toBe(2);
    expect(glCheck.every((r) => r.seller_vkn_id === fx.devVknId)).toBe(true);
    expect(glCheck.every((r) => r.business_date === '2026-11-20')).toBe(true);

    // 2a. Second registerSenetCollection MUST reject 409 SENET_ALREADY_SETTLED_OR_CANCELLED
    let secondCollectErr: unknown = null;
    try {
      await tsRepo.registerSenetCollection(fx.tenantId, senetId, {
        paymentMethod: 'BANK_TRANSFER',
      });
    } catch (e) {
      secondCollectErr = e;
    }
    expect(secondCollectErr).toBeInstanceOf(TimeshareConflictError);
    expect((secondCollectErr as TimeshareConflictError).code).toBe('SENET_ALREADY_SETTLED_OR_CANCELLED');
    expect((secondCollectErr as TimeshareConflictError).statusCode).toBe(409);

    // 2b. Direct INSERT INTO public.hoa_gl_journal_entry with seller_vkn_id = NULL MUST fail with 23514
    let nullVknErr: { code?: string; message?: string } | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        const bId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, seller_vkn_id, journal_batch_id, business_date,
             gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description
           ) VALUES
             ($1::uuid, NULL, $2::uuid, '2026-11-20'::date, '102.01.001', 'D', 100.00, 0.00, 'null vkn test'),
             ($1::uuid, NULL, $2::uuid, '2026-11-20'::date, '121.01.001', 'C', 0.00, 100.00, 'null vkn test')`,
          [fx.tenantId, bId],
        );
      });
    } catch (e) {
      nullVknErr = e as { code?: string; message?: string };
    }
    expect(nullVknErr).not.toBeNull();
    expect(nullVknErr?.code).toBe('23514');
    expect(nullVknErr?.message).toContain('chk_hoa_gl_journal_entry_seller_vkn_not_null');
  });

  it('3. Audit SYSTEM actor never attributes to a human staff row; kbs_event_seq is collision-free under concurrency; lock-off trigger uses advisory lock', async () => {
    const fx = await seedBaseTenant('AUDIT', '2026-11-21');
    const pmsOpsRepo = new CorePmsOperationsRepository(driver);
    const humanUserId = crypto.randomUUID();
    const systemAuditUserId = crypto.randomUUID();

    // Provision ONLY a human staff user (no system.audit user yet)
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, department_no, role_code, privilege_tier, is_active
         ) VALUES ($1::uuid, $2::uuid, 'frontdesk.ali', 'Ali Demir', 5, 'FRONT_DESK', 10, true)`,
        [humanUserId, fx.tenantId],
      );
    });

    // Calling recordAuditEvent without actorId MUST fail closed with SYSTEM_AUDIT_ACTOR_NOT_PROVISIONED
    // (never silently attributing to frontdesk.ali!)
    await expect(
      pmsOpsRepo.recordAuditEvent(fx.tenantId, {
        departmentCode: 'D05',
        screenCode: 'SCR-TEST',
        actionType: 'SYSTEM_SWEEP',
        aggregateType: 'TEST',
        aggregateId: crypto.randomUUID(),
      }),
    ).rejects.toThrow(/SYSTEM_AUDIT_ACTOR_NOT_PROVISIONED/);

    // Provision dedicated system.audit actor
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, department_no, role_code, privilege_tier, is_active
         ) VALUES ($1::uuid, $2::uuid, 'system.audit', 'System Audit Actor', 19, 'SYSTEM_AUDIT', 10, true)`,
        [systemAuditUserId, fx.tenantId],
      );

      const resolved = await resolveSystemAuditActorTx(client, fx.tenantId);
      expect(resolved).toBe(systemAuditUserId);
    });

    // Now recordAuditEvent succeeds and attributes strictly to system.audit (NOT frontdesk.ali)
    const auditEvent = await pmsOpsRepo.recordAuditEvent(fx.tenantId, {
      departmentCode: 'D05',
      screenCode: 'SCR-TEST',
      actionType: 'SYSTEM_SWEEP',
      aggregateType: 'TEST',
      aggregateId: crypto.randomUUID(),
    });
    const storedActor = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{ actor_user_id: string }>(
        `SELECT actor_user_id::text FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND event_uuid = $2::uuid`,
        [fx.tenantId, auditEvent.event_uuid],
      );
      return r.rows[0]?.actor_user_id;
    });
    expect(storedActor).toBe(systemAuditUserId);
    expect(storedActor).not.toBe(humanUserId);

    // Concurrent public.kbs_event_seq calls produce 20 strictly distinct monotonic IDs
    const concurrentSeqs = await Promise.all(
      Array.from({ length: 20 }, () =>
        driver
          .query<{ v: string }>(`SELECT nextval('public.kbs_event_seq')::text AS v`)
          .then((r) => Number(r.rows[0]!.v)),
      ),
    );
    expect(new Set(concurrentSeqs).size).toBe(20);
    const sorted = [...concurrentSeqs].sort((a, b) => a - b);
    expect(sorted[sorted.length - 1]! - sorted[0]!).toBeGreaterThanOrEqual(19);

    // Lock-off trigger uses pg_advisory_xact_lock and rejects overlapping parent/child reservations (23P01)
    const fnDefRes = await driver.query<{ def: string }>(
      `SELECT pg_get_functiondef('public.enforce_lock_off_unit_exclusivity()'::regprocedure) AS def`,
    );
    expect(fnDefRes.rows[0]?.def).toContain('pg_advisory_xact_lock');

    const childUnitId = crypto.randomUUID();
    const ratePlanId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, 'U-CHILD-1', 1, 'S1', 'VACANT', 'INSPECTED')`,
        [childUnitId, fx.tenantId, fx.blockId, fx.categoryId, fx.hotelVknId],
      );
      await client.query(
        `INSERT INTO public.lock_off_dag_edge (tenant_id, parent_unit_id, child_unit_id, connecting_door_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 'DOOR-A1')`,
        [fx.tenantId, fx.unitId, childUnitId],
      );
      const pkgId = crypto.randomUUID();
      const polId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'PKG-LOCK', 'BB Package')`,
        [pkgId, fx.tenantId],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, 'POL-LOCK', 'FIRST_NIGHT')`,
        [polId, fx.tenantId],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, 'RP-LOCK', 'LockOff Plan', $3::uuid, $4::uuid)`,
        [ratePlanId, fx.tenantId, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, 'PNR-PARENT-1', $3::uuid, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT', '2026-12-01'::date, '2026-12-05'::date, 2, 0, 'CONFIRMED'
         )`,
        [crypto.randomUUID(), fx.tenantId, fx.profileId, fx.categoryId, ratePlanId, fx.unitId],
      );
    });

    let lockOffErr: { code?: string; message?: string } | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.reservation_master (
             reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
             assigned_unit_id, channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status
           ) VALUES (
             $1::uuid, $2::uuid, 'PNR-CHILD-1', $3::uuid, $4::uuid, $5::uuid,
             $6::uuid, 'DIRECT', '2026-12-02'::date, '2026-12-04'::date, 2, 0, 'CONFIRMED'
           )`,
          [crypto.randomUUID(), fx.tenantId, fx.profileId, fx.categoryId, ratePlanId, childUnitId],
        );
      });
    } catch (e) {
      lockOffErr = e as { code?: string; message?: string };
    }
    expect(lockOffErr).not.toBeNull();
    expect(lockOffErr?.code).toBe('23P01');
    expect(lockOffErr?.message).toContain('LOCK_OFF_EXCLUSIVITY_CONFLICT');
  });

  it('4. Live TCP probe in runHeartbeatOnce(): marks reachable TCP listener ONLINE and unreachable printer OFFLINE with last_error_detail', async () => {
    const fx = await seedBaseTenant('TCP', '2026-11-22');

    // Start a real live local TCP listener for the reachable printer
    const tcpServer = net.createServer((sock) => {
      sock.end();
    });
    await new Promise<void>((resolve, reject) => {
      tcpServer.once('error', reject);
      tcpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const onlinePort = (tcpServer.address() as net.AddressInfo).port;
    const offlinePort = await getFreeClosedPort();

    const pgQueryFn = <T extends Record<string, unknown>>(sql: string, params?: readonly unknown[]) =>
      driver.withTenantTransaction(fx.tenantId, (client) =>
        client.query<T>(sql, params ? [...params] : undefined),
      );

    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.hardware_device_registry (
           tenant_id, device_code, device_kind, station_code, transport_kind,
           endpoint_host, endpoint_port, is_active, health_status
         ) VALUES
           ($1::uuid, 'PRN_ONLINE_01', 'ESCPOS_PRINTER', 'KITCHEN_HOT', 'TCP_RAW', '127.0.0.1', $2, true, 'UNKNOWN'),
           ($1::uuid, 'PRN_OFFLINE_01', 'ESCPOS_PRINTER', 'KITCHEN_COLD', 'TCP_RAW', '127.0.0.1', $3, true, 'UNKNOWN')`,
        [fx.tenantId, onlinePort, offlinePort],
      );
    });

    const prevBypass = process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
    process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = 'true';
    const daemon = await startEdgeLanHardwareDaemon({
      httpPort: 0,
      serviceAuthToken: `w17s3-token-${crypto.randomUUID()}`,
      pgQueryFn,
      pgTenantUuid: fx.tenantId,
      heartbeatIntervalMs: 0,
    });

    try {
      const updatedCount = await daemon.runHeartbeatOnce();
      expect(updatedCount).toBe(2);

      const rows = await driver.withTenantTransaction(fx.tenantId, async (client) => {
        const r = await client.query<{
          device_code: string;
          health_status: string;
          last_error_detail: string | null;
        }>(
          `SELECT device_code, health_status, last_error_detail
             FROM public.hardware_device_registry
            WHERE tenant_id = $1::uuid
            ORDER BY device_code ASC`,
          [fx.tenantId],
        );
        return r.rows;
      });

      const onlineRow = rows.find((r) => r.device_code === 'PRN_ONLINE_01');
      const offlineRow = rows.find((r) => r.device_code === 'PRN_OFFLINE_01');
      expect(onlineRow?.health_status).toBe('ONLINE');
      expect(onlineRow?.last_error_detail).toBeNull();
      expect(offlineRow?.health_status).toBe('OFFLINE');
      expect(offlineRow?.last_error_detail).toMatch(/TCP_PROBE_(ERROR|TIMEOUT)/);
    } finally {
      await daemon.stop();
      await new Promise<void>((resolve) => tcpServer.close(() => resolve()));
      if (prevBypass === undefined) {
        delete process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'];
      } else {
        process.env['PANOPTESH_ALLOW_INSECURE_DEV_TRANSPORT'] = prevBypass;
      }
    }
  });

  it('5. Fail-closed checks: unmapped GL rejects UNMAPPED_GL_ACCOUNT_CODE (never 399.99.999), missing campus date rejects MISSING_PROPERTY_BUSINESS_DATE, DLQ replay without tenantId rejects TENANT_ID_REQUIRED', async () => {
    const fx = await seedBaseTenant('FAILCLOSED', '2026-11-23');
    const folioRepo = new CoreFolioAndNightAuditRepository(driver);
    const pmsOpsRepo = new CorePmsOperationsRepository(driver);
    const hkRepo = new CoreHkAndCmmsRepository(driver);

    // 5a. Insert a balanced folio_ledger_entry pair with NULL logo_gl_account_code and run Night Audit
    const ratePlanId = crypto.randomUUID();
    const resId = crypto.randomUUID();
    const winId = crypto.randomUUID();
    const batchId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const pkgId = crypto.randomUUID();
      const polId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, 'PKG-UNMAP', 'BB Package')`,
        [pkgId, fx.tenantId],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
         VALUES ($1::uuid, $2::uuid, 'POL-UNMAP', 'FIRST_NIGHT')`,
        [polId, fx.tenantId],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan (
           rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id
         ) VALUES ($1::uuid, $2::uuid, 'RP-UNMAP', 'Unmapped Plan', $3::uuid, $4::uuid)`,
        [ratePlanId, fx.tenantId, pkgId, polId],
      );
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, rate_plan_id,
           assigned_unit_id, channel_source_code, arrival_date, departure_date, adult_count, child_count, reservation_status
         ) VALUES (
           $1::uuid, $2::uuid, 'PNR-UNMAP-1', $3::uuid, $4::uuid, $5::uuid,
           $6::uuid, 'DIRECT', '2026-11-23'::date, '2026-11-25'::date, 2, 0, 'CHECKED_OUT'
         )`,
        [resId, fx.tenantId, fx.profileId, fx.categoryId, ratePlanId, fx.unitId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', 'OPEN')`,
        [winId, fx.tenantId, resId, fx.hotelVknId],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, journal_batch_id,
           business_date, trx_code, usali_schedule_code, entry_direction,
           gross_amount_try, net_amount_try, kdv_rate_pct, kdv_amount_try,
           konaklama_tax_rate_pct, konaklama_tax_amt_try, fx_amount,
           logo_gl_account_code, description
         ) VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-11-23'::date, 'MISC_TEST', 'ROOMS', 'D', 500.00, 500.00, 0.00, 0.00, 0.00, 0.00, 500.00, '   ', 'Blank GL debit'),
           ($2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid, '2026-11-23'::date, 'MISC_TEST', 'ROOMS', 'C', 500.00, 500.00, 0.00, 0.00, 0.00, 0.00, 500.00, '600.01.001', 'Mapped credit')`,
        [crypto.randomUUID(), crypto.randomUUID(), fx.tenantId, winId, fx.hotelVknId, batchId],
      );
    });

    await expect(
      folioRepo.executeNightAuditRollover(fx.tenantId, {
        expectedBusinessDate: '2026-11-23',
      }),
    ).rejects.toThrow(/UNMAPPED_GL_ACCOUNT_CODE/);

    // 5b. Missing resort_tenant_campus row -> MISSING_PROPERTY_BUSINESS_DATE (zero UTC fallback)
    const unknownTenantId = crypto.randomUUID();
    await expect(
      pmsOpsRepo.recordAuditEvent(unknownTenantId, {
        departmentCode: 'D05',
        screenCode: 'SCR-TEST',
        actionType: 'TEST',
        aggregateType: 'TEST',
        aggregateId: crypto.randomUUID(),
      }),
    ).rejects.toThrow(/MISSING_PROPERTY_BUSINESS_DATE/);

    await expect(
      hkRepo.createHkTask(unknownTenantId, {
        unitId: crypto.randomUUID(),
        taskType: 'DEPARTURE_CLEAN',
      }),
    ).rejects.toThrow(/MISSING_PROPERTY_BUSINESS_DATE/);

    // 5c. DLQ replay without tenantId -> TENANT_ID_REQUIRED (zero 'default-tenant' fallback)
    const outboxWorker = new TransactionalOutboxWorker({ driver });
    await expect(
      outboxWorker.replayFromDlqAsync('NON-EXISTENT-KEY', Date.now(), undefined),
    ).rejects.toThrow(/TENANT_ID_REQUIRED/);
  });
});
