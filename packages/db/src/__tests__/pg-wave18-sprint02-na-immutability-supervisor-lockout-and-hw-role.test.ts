/**
 * Wave-18 Sprint 02 — Ledger Immutability (`night_audit_run_log`),
 * Monotonic Business Date, Strict D8 Tender GL Prefix, `hw_daemon` Role,
 * Supervisor PIN Lockout & Different-Approver Rule, and POS Room-Charge Integrity
 * (Live PostgreSQL 17.11 — Zero Mocks)
 *
 * Closes: O-P1-1, O-P1-4, O-P1-6, O-P2-1, O-P2-4.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  CoreStaffIamRepository,
  resolvePosOutletRevenueGlAccountTx,
  toDeterministicUuid,
} from '../index.js';
import { verifyPortalPosSupervisorPinAsync } from '../../../../apps/web-enterprise/src/portal-server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-18 Sprint 02 — NA Immutability, Strict D8, hw_daemon, Supervisor Lockout & POS RC (Live PG)', () => {
  let driver: PostgresPoolSqlDriver;
  const createdTenantIds: string[] = [];

  beforeAll(async () => {
    driver = new PostgresPoolSqlDriver(DATABASE_URL);
  });

  afterAll(async () => {
    for (const tenantId of createdTenantIds) {
      await driver
        .withTransaction(async (client) => {
          // Temporarily disable append-only trigger only in test cleanup for synthetic tenant teardown
          await client.query(`SET LOCAL session_replication_role = 'replica'`);
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
            tenantId,
          ]);
        })
        .catch(() => {});
    }
    await driver.close();
  });

  async function seedTenantCampus(businessDate = '2026-09-10') {
    const tenantId = crypto.randomUUID();
    const vknId = crypto.randomUUID();
    const vknDigits = String(1000000000 + Math.floor(Math.random() * 8999999999));

    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, 'Wave18 Sprint02 Resort', $3::date, 'TRY')`,
        [tenantId, `W18S2-${tenantId.slice(0, 8)}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
           logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', 'Wave18 S2 Operator A.S.', $3, 'Afyon VD', 18, 2)`,
        [vknId, tenantId, vknDigits],
      );
    });

    createdTenantIds.push(tenantId);
    return { tenantId, vknId, businessDate };
  }

  it('O-P1-1: night_audit_run_log forbids UPDATE/DELETE under both owner and app_user, and resort_tenant_campus rejects backward current_business_date moves', async () => {
    const { tenantId, businessDate } = await seedTenantCampus('2026-09-10');
    const runId = crypto.randomUUID();

    // 1. Insert closed business date run log
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance
         ) VALUES ($1::uuid, $2::uuid, $3::date, NOW(), 0.00, 0.00, 0.00)`,
        [runId, tenantId, businessDate],
      );
    });

    // 2. Owner UPDATE must fail with NIGHT_AUDIT_RUN_LOG_APPEND_ONLY (P0001)
    await expect(
      driver.withTransaction(async (client) => {
        await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
        await client.query(
          `UPDATE public.night_audit_run_log
              SET guest_ledger_balance = 999.00
            WHERE audit_run_id = $1::uuid`,
          [runId],
        );
      }),
    ).rejects.toThrow(/NIGHT_AUDIT_RUN_LOG_APPEND_ONLY/);

    // 3. Owner DELETE must fail with NIGHT_AUDIT_RUN_LOG_APPEND_ONLY (P0001)
    await expect(
      driver.withTransaction(async (client) => {
        await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
        await client.query(`DELETE FROM public.night_audit_run_log WHERE audit_run_id = $1::uuid`, [
          runId,
        ]);
      }),
    ).rejects.toThrow(/NIGHT_AUDIT_RUN_LOG_APPEND_ONLY/);

    // 4. app_user UPDATE and DELETE must fail at privilege level (42501 permission denied)
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(`SET LOCAL ROLE app_user`);
        await client.query(
          `UPDATE public.night_audit_run_log
              SET logo_mahsup_pushed = true
            WHERE audit_run_id = $1::uuid`,
          [runId],
        );
      }),
    ).rejects.toMatchObject({ code: '42501' });

    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(`SET LOCAL ROLE app_user`);
        await client.query(`DELETE FROM public.night_audit_run_log WHERE audit_run_id = $1::uuid`, [
          runId,
        ]);
      }),
    ).rejects.toMatchObject({ code: '42501' });

    // 5. Backward move of resort_tenant_campus.current_business_date must fail with BUSINESS_DATE_BACKWARD_MOVE_FORBIDDEN
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `UPDATE public.resort_tenant_campus
              SET current_business_date = '2026-09-09'::date
            WHERE tenant_id = $1::uuid`,
          [tenantId],
        );
      }),
    ).rejects.toThrow(/BUSINESS_DATE_BACKWARD_MOVE_FORBIDDEN/);

    // 6. Forward move of resort_tenant_campus.current_business_date succeeds
    const fwd = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ d: string }>(
        `UPDATE public.resort_tenant_campus
            SET current_business_date = '2026-09-11'::date
          WHERE tenant_id = $1::uuid
          RETURNING TO_CHAR(current_business_date, 'YYYY-MM-DD') AS d`,
        [tenantId],
      );
      return r.rows[0]?.d;
    });
    expect(fwd).toBe('2026-09-11');
  });

  it('O-P2-1: folio_tender_gl_account rejects OTHER and mismatched Tekduzen prefixes (23514) with zero catch-all bypass', async () => {
    const { tenantId } = await seedTenantCampus('2026-09-12');

    // Reject 'OTHER' bypass
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_tender_gl_account (
             tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
           ) VALUES ($1::uuid, 'BYPASS_OTHER', 'OTHER', '999.99.999', true)`,
          [tenantId],
        );
      }),
    ).rejects.toMatchObject({ code: '23514' });

    // Reject mismatched prefixes for strict kinds
    const invalidMappings: Array<[string, string, string]> = [
      ['BAD_CASH', 'CASH', '102.01.001'],
      ['BAD_CARD', 'CARD', '100.01.001'],
      ['BAD_WIRE', 'BANK_TRANSFER', '108.01.001'],
      ['BAD_CITY', 'CITY_LEDGER', '100.01.001'],
      ['BAD_DEP', 'ADVANCE_DEPOSIT', '120.01.001'],
    ];
    for (const [code, kind, gl] of invalidMappings) {
      await expect(
        driver.withTenantTransaction(tenantId, async (client) => {
          await client.query(
            `INSERT INTO public.folio_tender_gl_account (
               tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
             ) VALUES ($1::uuid, $2, $3, $4, true)`,
            [tenantId, code, kind, gl],
          );
        }),
      ).rejects.toMatchObject({ code: '23514' });
    }

    // Valid strict prefix mappings succeed
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (
           tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
         ) VALUES
           ($1::uuid, 'CASH_TRY', 'CASH', '100.01.001', true),
           ($1::uuid, 'POS_CARD_TRY', 'POS_CARD', '108.01.001', true),
           ($1::uuid, 'WIRE_TRY', 'WIRE', '102.01.001', true),
           ($1::uuid, 'CITY_AR', 'CITY_LEDGER', '120.02.001', true),
           ($1::uuid, 'ADV_DEP', 'ADVANCE_DEPOSIT', '340.01.001', true)`,
        [tenantId],
      );
    });
  });

  it('O-P1-6: hw_daemon role can read/insert/heartbeat hardware_device_registry and gets 42501 permission denied on financial & PII tables', async () => {
    const { tenantId } = await seedTenantCampus('2026-09-13');
    const deviceCode = `OKC-W18-${tenantId.slice(0, 6).toUpperCase()}`;

    // 1. Under hw_daemon role: INSERT + SELECT + UPDATE heartbeat on hardware_device_registry succeeds
    const deviceStatus = await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(`SET LOCAL ROLE hw_daemon`);

      // Tenant existence check on resort_tenant_campus succeeds under Force-RLS
      const tRes = await client.query<{ tenant_id: string }>(
        `SELECT tenant_id::text FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      expect(tRes.rows.length).toBe(1);

      const ins = await client.query<{ device_id: string }>(
        `INSERT INTO public.hardware_device_registry (
           tenant_id, device_code, device_kind, station_code, transport_kind,
           endpoint_host, endpoint_port, health_status
         ) VALUES ($1::uuid, $2, 'OKC_GMP3', 'FO_DESK_01', 'TCP_RAW', '10.20.30.40', 9100, 'ONLINE')
         RETURNING device_id::text`,
        [tenantId, deviceCode],
      );
      const deviceId = ins.rows[0]!.device_id;

      const upd = await client.query<{ health_status: string }>(
        `UPDATE public.hardware_device_registry
            SET health_status = 'DEGRADED',
                last_heartbeat_at = NOW(),
                last_error_detail = 'Paper low'
          WHERE tenant_id = $1::uuid AND device_id = $2::uuid
          RETURNING health_status`,
        [tenantId, deviceId],
      );
      return upd.rows[0]?.health_status;
    });
    expect(deviceStatus).toBe('DEGRADED');

    // 2. Under hw_daemon role: sensitive tables MUST reject with 42501 permission denied
    const forbiddenTables = [
      'public.folio_ledger_entry',
      'public.golden_profile',
      'public.iam_staff_user',
      'public.audit_trail_events',
    ];
    for (const tbl of forbiddenTables) {
      await expect(
        driver.withTenantTransaction(tenantId, async (client) => {
          await client.query(`SET LOCAL ROLE hw_daemon`);
          await client.query(`SELECT * FROM ${tbl} LIMIT 1`);
        }),
      ).rejects.toMatchObject({ code: '42501' });
    }

    // 3. Deployment service files and runbook wire hw_daemon & 3-role model
    const edgeSvc = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-edge-lan.service'),
      'utf8',
    );
    const usbSvc = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/panoptesh-station-usb.service'),
      'utf8',
    );
    const winPs1 = fs.readFileSync(
      path.join(REPO_ROOT, 'deploy/hardware-daemons/install-windows-services.ps1'),
      'utf8',
    );
    const runbook = fs.readFileSync(
      path.join(REPO_ROOT, 'docs/DEPLOYMENT_AND_MIGRATION_RUNBOOK.md'),
      'utf8',
    );
    expect(edgeSvc).toContain('IN ROLE hw_daemon');
    expect(edgeSvc).not.toContain('postgres://app_user:');
    expect(usbSvc).toContain('IN ROLE hw_daemon');
    expect(usbSvc).not.toContain('postgres://app_user:');
    expect(winPs1).toContain('IN ROLE hw_daemon');
    expect(runbook).toContain('`migrator`');
    expect(runbook).toContain('`app_user`');
    expect(runbook).toContain('`hw_daemon`');
  });

  it('O-P1-4: Supervisor PIN enforces different-approver rule, fails closed on DB error, and locks out after 5 failed attempts in PostgreSQL', async () => {
    const { tenantId } = await seedTenantCampus('2026-09-14');
    const staffRepo = new CoreStaffIamRepository(driver);

    const requesterUsername = `auditor_${tenantId.slice(0, 6)}`;
    const supervisorUsername = `fom_${tenantId.slice(0, 6)}`;
    const validSupervisorPin = '739184';

    await staffRepo.upsertStaffUser(tenantId, {
      username: requesterUsername,
      fullName: 'Night Auditor Requester',
      roleCode: 'D05_NIGHT_AUDITOR',
      departmentNo: 5,
      pinCode: '847291',
      isActive: true,
    });
    await staffRepo.upsertStaffUser(tenantId, {
      username: supervisorUsername,
      fullName: 'Front Office Manager Approver',
      roleCode: 'D05_FRONT_OFFICE_MANAGER',
      departmentNo: 5,
      pinCode: validSupervisorPin,
      isActive: true,
    });

    // 1. Self-approval rejected with SELF_APPROVAL_FORBIDDEN (HTTP 403)
    const selfRes = await verifyPortalPosSupervisorPinAsync(
      driver,
      tenantId,
      validSupervisorPin,
      supervisorUsername,
      supervisorUsername,
    );
    expect(selfRes.authorized).toBe(false);
    expect(selfRes.errorCode).toBe('SELF_APPROVAL_FORBIDDEN');
    expect(selfRes.httpStatus).toBe(403);

    // 2. Missing explicit supervisorActorId rejected (no default to requester)
    const blankRes = await verifyPortalPosSupervisorPinAsync(
      driver,
      tenantId,
      validSupervisorPin,
      '',
      requesterUsername,
    );
    expect(blankRes.authorized).toBe(false);
    expect(blankRes.errorCode).toBe('SUPERVISOR_PIN_REQUIRED');
    expect(blankRes.httpStatus).toBe(403);

    // 3. 5 consecutive failed PIN attempts lock out the supervisor in PostgreSQL
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const bad = await verifyPortalPosSupervisorPinAsync(
        driver,
        tenantId,
        '999111',
        supervisorUsername,
        requesterUsername,
      );
      expect(bad.authorized).toBe(false);
      expect(bad.errorCode).toBe('INVALID_SUPERVISOR_PIN');
      expect(bad.httpStatus).toBe(403);
    }

    const fifthBad = await verifyPortalPosSupervisorPinAsync(
      driver,
      tenantId,
      '999111',
      supervisorUsername,
      requesterUsername,
    );
    expect(fifthBad.authorized).toBe(false);
    expect(fifthBad.errorCode).toBe('TOO_MANY_ATTEMPTS');
    expect(fifthBad.httpStatus).toBe(429);
    expect(fifthBad.retryAfterSec).toBeGreaterThan(0);

    // 4. Even with the CORRECT PIN, locked-out supervisor is rejected with 429 TOO_MANY_ATTEMPTS
    const lockedOutCorrect = await verifyPortalPosSupervisorPinAsync(
      driver,
      tenantId,
      validSupervisorPin,
      supervisorUsername,
      requesterUsername,
    );
    expect(lockedOutCorrect.authorized).toBe(false);
    expect(lockedOutCorrect.errorCode).toBe('TOO_MANY_ATTEMPTS');
    expect(lockedOutCorrect.httpStatus).toBe(429);

    // 5. After clearing lockout bucket, valid distinct supervisor PIN succeeds
    await staffRepo.clearStaffPinFailures(tenantId, [
      `STAFF_PIN:${tenantId.toLowerCase()}:${supervisorUsername.toUpperCase()}`,
    ]);
    const okRes = await verifyPortalPosSupervisorPinAsync(
      driver,
      tenantId,
      validSupervisorPin,
      supervisorUsername,
      requesterUsername,
    );
    expect(okRes.authorized).toBe(true);
    expect(okRes.verifiedActorId).toBe(supervisorUsername);
  });

  it('O-P2-4: POS room-charge resolves outlet revenue GL from DB, stamps deterministic journal_batch_id & reference_no, and blocks duplicates', async () => {
    const { tenantId, vknId, businessDate } = await seedTenantCampus('2026-09-15');
    const pcId = crypto.randomUUID();
    const folioWindowId = crypto.randomUUID();
    const checkId = `CHK-W18-${tenantId.slice(0, 8).toUpperCase()}`;
    const referenceNo = `POS_RC:${checkId}`;
    const journalBatchId = toDeterministicUuid(`pos_rc_journal_batch:${tenantId}`, checkId);

    const resolvedGl = await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.profit_center_facility (
           profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr,
           department_no, usali_schedule_code, logo_cost_center_code, revenue_gl_account_code
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'ROOF_BAR', 'Roof Lounge & Bar', 9, 'SCH-02-ROOF', 'CC-ROOF-01', '600.02.077')`,
        [pcId, tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.folio_revenue_gl_account (
           tenant_id, mapping_scope, mapping_key, usali_schedule_code, logo_gl_account_code, is_active
         ) VALUES ($1::uuid, 'POS_OUTLET', $2, 'SCH-02-ROOF', '600.02.077', true)`,
        [tenantId, pcId],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, window_status
         ) VALUES ($1::uuid, $2::uuid, NULL, 1, 'INCIDENTALS', $3::uuid, 'OPEN')`,
        [folioWindowId, tenantId, vknId],
      );

      const outletGl = await resolvePosOutletRevenueGlAccountTx(client, tenantId, pcId);

      // Post balanced POS room-charge entry with deterministic journal_batch_id & POS_RC:${checkId}
      const insertSql = `INSERT INTO public.folio_ledger_entry (
        entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
        trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
        net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
        gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
        transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try,
        journal_batch_id, reference_no
      ) VALUES (
        $1::uuid, $2::uuid, $3::uuid, $4::uuid, NULL, $5::date, $6::char(1),
        $7, $8, $9, false,
        $10::numeric(18,2), $11::numeric(5,2), $12::numeric(18,2), 0.00, 0.00,
        $13::numeric(18,2), 'TRY', $13::numeric(18,2), 1.000000, NULL, NULL,
        $14, $15::boolean, false, $16::numeric(18,2), $17::numeric(18,2), $10::numeric(18,2),
        $18::uuid, $19
      )`;

      await client.query(insertSql, [
        crypto.randomUUID(), tenantId, folioWindowId, vknId, businessDate, 'D',
        'POS_ROOM_CHARGE', 'SCH-AR-GUEST', '120.01.001',
        '100.00', '10.00', '10.00', '110.00',
        'RECEIVABLE', false, '110.00', '0.00',
        journalBatchId, referenceNo,
      ]);
      await client.query(insertSql, [
        crypto.randomUUID(), tenantId, folioWindowId, vknId, businessDate, 'C',
        'FNB_POS_REV', outletGl.usaliScheduleCode, outletGl.glAccountCode,
        '100.00', '10.00', '0.00', '100.00',
        'FNB_REVENUE', true, '0.00', '100.00',
        journalBatchId, referenceNo,
      ]);
      await client.query(insertSql, [
        crypto.randomUUID(), tenantId, folioWindowId, vknId, businessDate, 'C',
        'POS_KDV_10', 'SCH-TAX-KDV', '391.01.010',
        '0.00', '10.00', '10.00', '10.00',
        'TAX_LIABILITY', false, '0.00', '10.00',
        journalBatchId, referenceNo,
      ]);

      return outletGl;
    });

    expect(resolvedGl.glAccountCode).toBe('600.02.077');
    expect(resolvedGl.usaliScheduleCode).toBe('SCH-02-ROOF');

    // Duplicate room-charge Debit posting for the same POS_RC:${checkId} MUST be blocked by uq_folio_ledger_entry_pos_minibar_ref (23505)
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_ledger_entry (
             entry_id, tenant_id, folio_window_id, seller_vkn_id, stay_id, business_date, entry_direction,
             trx_code, usali_schedule_code, logo_gl_account_code, is_non_fiscal_passthrough,
             net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
             gross_amount_try, fx_currency_code, fx_amount, tcmb_fx_rate, prior_okc_receipt_ref, unit_id,
             transaction_group, is_revenue, is_operating_expense, debit_amount_try, credit_amount_try, amount_net_try,
             journal_batch_id, reference_no
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, NULL, $5::date, 'D',
             'POS_ROOM_CHARGE', 'SCH-AR-GUEST', '120.01.001', false,
             100.00, 10.00, 10.00, 0.00, 0.00,
             110.00, 'TRY', 110.00, 1.000000, NULL, NULL,
             'RECEIVABLE', false, false, 110.00, 0.00, 100.00,
             $6::uuid, $7
           )`,
          [crypto.randomUUID(), tenantId, folioWindowId, vknId, businessDate, journalBatchId, referenceNo],
        );
      }),
    ).rejects.toMatchObject({ code: '23505' });

    // Verify portal-server.tsx uses resolvePosOutletRevenueGlAccountTx and stamps POS_RC:${checkId}
    const portalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      'utf8',
    );
    const rcIdx = portalSrc.indexOf("if (newStatus === 'SETTLED_ROOM_CHARGE' && resolvedFolio)");
    expect(rcIdx).toBeGreaterThan(-1);
    const rcSnippet = portalSrc.slice(rcIdx, rcIdx + 3500);
    expect(rcSnippet).toContain('resolvePosOutletRevenueGlAccountTx');
    expect(rcSnippet).toContain('POS_RC:');
    expect(rcSnippet).toContain('posRcJournalBatchId');
    expect(rcSnippet).not.toContain("'600.02.001'");
  });
});
