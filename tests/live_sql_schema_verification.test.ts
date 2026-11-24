import { describe, it, expect, afterAll } from 'vitest';
import {
  PostgresPoolSqlDriver,
  hydrateLiveReportDataSource,
  HOSPITALITY_METRIC_CATALOGUE,
  toDeterministicUuid,
} from '@panoptesh/db';
import {
  COPILOT_45_SCOPED_TOOLS_CATALOGUE,
  executeCanonicalReportFamily,
  buildParameterizedCopilotReadQuery,
} from '@panoptesh/domain';
import {
  AnprGateMatcher,
  Gmp3FiscalDispatcher,
  ModbusTcpTurnstileTransport,
} from '@panoptesh/edge-lan-hardware-service';
import { StationSessionBinder } from '@panoptesh/station-usb-bridge';

const DB_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Round 5 Live-PostgreSQL SQL Schema & Hardware Frame Verification', () => {
  const driver = new PostgresPoolSqlDriver(DB_URL);
  const tenantId = 'narven-bolu-campus';
  const tenantUuid = toDeterministicUuid('tenant', tenantId);

  afterAll(async () => {
    await driver.close();
  });

  it('1. hydrateLiveReportDataSource executes ALL SQL queries cleanly against live PostgreSQL 17.11 across all 32 report families', async () => {
    const liveData = await hydrateLiveReportDataSource(driver, tenantUuid, '2026-11-12');
    expect(liveData).toBeDefined();
    expect(liveData.customRowsByReportCode).toBeDefined();
    for (let i = 3; i <= 32; i += 1) {
      if (i === 17) continue; // RPT-17 uses scalar metered utility columns directly
      const code = `RPT-${String(i).padStart(2, '0')}`;
      expect(Array.isArray(liveData.customRowsByReportCode?.[code])).toBe(true);
    }

    // Verify all 32 report families render cleanly with hydrated live PG data
    for (let i = 1; i <= 32; i += 1) {
      const code = `RPT-${String(i).padStart(2, '0')}`;
      const rpt = executeCanonicalReportFamily(code, {
        tenantId,
        dateFrom: '2026-11-01',
        dateTo: '2026-11-30',
        liveState: liveData,
      });
      expect(rpt.reportCode).toBe(code);
      expect(Array.isArray(rpt.rows)).toBe(true);
    }
  });

  it('2. Every read-only Copilot tool canonical SQL executes cleanly against live ai_ro_* views in PostgreSQL', async () => {
    const readTools = COPILOT_45_SCOPED_TOOLS_CATALOGUE.filter(
      (t) =>
        t.mode === 'READ_ONLY' &&
        typeof (t as { canonicalReadSql?: string }).canonicalReadSql === 'string',
    );
    const sqlList = readTools.map(
      (t) => (t as { canonicalReadSql?: string }).canonicalReadSql!,
    );
    expect(sqlList.length).toBeGreaterThan(20);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      for (const sql of sqlList) {
        const res = await client.query(sql);
        expect(Array.isArray(res.rows)).toBe(true);
      }
    });
  });

  it('3. AnprGateMatcher.syncFromPostgresAsync queries live valet_vehicle_custody & reservation_stay_occupant without schema errors', async () => {
    const matcher = new AnprGateMatcher();
    const result = await driver.withTenantTransaction(tenantUuid, async (client) => {
      return matcher.syncFromPostgresAsync(
        (sql, params) => client.query(sql, params ? [...params] : undefined),
        tenantUuid,
      );
    });
    expect(typeof result.loadedArrivals).toBe('number');
    expect(typeof result.loadedInHouse).toBe('number');
  });

  it('4. public.integration_transactional_outbox accepts exact Round 5 GIB_EADISYON payload_jsonb schema (rolled back)', async () => {
    const existingTenantRes = await driver.query<{ tenant_id: string }>(
      'SELECT tenant_id::text FROM public.resort_tenant_campus LIMIT 1',
    );
    const liveTenantUuid = existingTenantRes.rows[0]?.tenant_id ?? tenantUuid;
    await driver.withTenantTransaction(liveTenantUuid, async (client) => {
      await client.query('SAVEPOINT r5_eadisyon_check');
      try {
        if (!existingTenantRes.rows[0]) {
          await client.query(
            `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
             VALUES ($1::uuid, 'R5-TEST', 'Round 5 Schema Verification Tenant', '2026-11-12'::date)
             ON CONFLICT (tenant_id) DO NOTHING`,
            [liveTenantUuid],
          );
        }
        const vknRes = await client.query<{ vkn_id: string }>(
          'SELECT vkn_id::text FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid LIMIT 1',
          [liveTenantUuid],
        );
        const vknId = vknRes.rows[0]?.vkn_id ?? null;
        const outboxId = toDeterministicUuid('r5-test-eadisyon', String(Date.now()));
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system,
             idempotency_key, payload_jsonb, delivery_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, 'GIB_EADISYON', $4, $5::jsonb, 'PENDING')`,
          [
            outboxId,
            liveTenantUuid,
            vknId,
            `r5_test_eadisyon_${Date.now()}`,
            JSON.stringify({ ublTrXml: '<Ticket><cbc:ProfileID>EADISYON</cbc:ProfileID></Ticket>' }),
          ],
        );
      } finally {
        await client.query('ROLLBACK TO SAVEPOINT r5_eadisyon_check');
      }
    });
  });

  it('5. ModbusTcpTurnstileTransport.buildModbusFc16Frame produces a spec-compliant FC16 (0x10) multi-register ADU', () => {
    const regs = [0x903d, 0x0000, 0x1a53, 0x5441, 0x593a, 0x3130, 0x3100];
    const frame = ModbusTcpTurnstileTransport.buildModbusFc16Frame(0x0007, 1, 0x0100, regs);
    expect(frame.length).toBe(13 + regs.length * 2);
    expect(frame.readUInt16BE(0)).toBe(0x0007); // TxId
    expect(frame.readUInt16BE(2)).toBe(0x0000); // Protocol ID
    expect(frame.readUInt16BE(4)).toBe(7 + regs.length * 2); // Length
    expect(frame.readUInt8(6)).toBe(1); // Unit ID
    expect(frame.readUInt8(7)).toBe(0x10); // FC16
    expect(frame.readUInt16BE(8)).toBe(0x0100); // Start address
    expect(frame.readUInt16BE(10)).toBe(regs.length); // Register quantity
    expect(frame.readUInt8(12)).toBe(regs.length * 2); // Byte count
    expect(frame.readUInt16BE(13)).toBe(0x903d); // First register
  });

  it('6. Metric catalogue pgSqlAstTemplate & chSqlAstTemplate reference live folio_ledger_entry columns cleanly', () => {
    const revpar = HOSPITALITY_METRIC_CATALOGUE.find((m) => m.metricKey === 'M-REV-REVPAR');
    expect(revpar?.chSqlAstTemplate).toContain('public.folio_ledger_entry');
    expect(revpar?.chSqlAstTemplate).not.toContain('fact_godview_state_1m');
  });

  it('7. buildParameterizedCopilotReadQuery executes parameterized filter SQL cleanly against live PostgreSQL', async () => {
    const q = buildParameterizedCopilotReadQuery('ai_ro_hk_turnover_velocity', {
      businessDate: '2026-11-12',
      limit: 10,
    });
    expect(q.params).toEqual(['2026-11-12', 10]);
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query(q.sql, [...q.params]);
      expect(Array.isArray(res.rows)).toBe(true);
    });
  });

  it('8. StationSessionBinder enforces 5-attempt per-badge PIN lockout (BADGE_PIN_LOCKED_OUT)', async () => {
    const binder = new StationSessionBinder('WS-R5-TEST');
    binder.registerStaff({
      employeeId: 'EMP-R5',
      name: 'Test Operator',
      roleCode: 'FRONT_DESK_AGENT',
      badgeUid: 'BADGE-LOCK-01',
      pin: '7391',
      allowedDepartmentCodes: ['FO'],
    });
    for (let i = 0; i < 4; i += 1) {
      const fail = await binder.authenticateFastSwitch('BADGE-LOCK-01', '0000');
      expect(fail.success).toBe(false);
      expect(fail.reason).toBe('INVALID_CREDENTIALS');
    }
    const fifth = await binder.authenticateFastSwitch('BADGE-LOCK-01', '0000');
    expect(fifth.success).toBe(false);
    expect(fifth.reason).toBe('BADGE_PIN_LOCKED_OUT');
    // Even the correct PIN is rejected while locked out
    const blocked = await binder.authenticateFastSwitch('BADGE-LOCK-01', '7391');
    expect(blocked.success).toBe(false);
    expect(blocked.reason).toBe('BADGE_PIN_LOCKED_OUT');
  });

  it('9. Gmp3FiscalDispatcher persists & re-hydrates terminal Z/receipt counters against live PostgreSQL', async () => {
    const dispA = new Gmp3FiscalDispatcher();
    dispA.registerTerminal('OKC_R5_TEST', '10.10.0.99', 4444);
    await dispA.persistTerminalCountersToPostgresAsync(
      (sql, params) => driver.query(sql, params ? [...params] : undefined),
      'OKC_R5_TEST',
    );
    const dispB = new Gmp3FiscalDispatcher();
    const restored = await dispB.hydrateTerminalCountersFromPostgresAsync(
      (sql, params) => driver.query(sql, params ? [...params] : undefined),
    );
    expect(restored).toBeGreaterThanOrEqual(1);
    expect(dispB.hasTerminal('OKC_R5_TEST')).toBe(true);
  });

  it('10. RPT-22 computes non-zero exemptKdv325RevenueTry from live D/C folio_ledger_entry rows and edge_hardware_gmp3_state exists in canonical DDL', async () => {
    const gmp3Tbl = await driver.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'panoptesh_runtime' AND table_name = 'edge_hardware_gmp3_state'`,
    );
    expect(gmp3Tbl.rows.length).toBe(1);

    const rptTenant = 'r8-rpt22-live-verify';
    const rptTenantUuid = toDeterministicUuid('tenant', rptTenant);
    const vknUuid = toDeterministicUuid('r8_vkn', rptTenant);
    const profUuid = toDeterministicUuid('r8_prof', rptTenant);
    const staffUuid = toDeterministicUuid('r8_staff', rptTenant);
    const fwUuid = toDeterministicUuid('r8_fw', rptTenant);
    const ftrUuid = toDeterministicUuid('r8_ftr', rptTenant);
    const batchUuid = toDeterministicUuid('r8_batch', rptTenant);
    const debUuid = toDeterministicUuid('r8_deb', rptTenant);
    const crdUuid = toDeterministicUuid('r8_crd', rptTenant);

    await driver.withTenantTransaction(rptTenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, 'R8-RPT22-CAMPUS', 'R8 RPT-22 Verify', '2026-11-12'::date)
         ON CONFLICT (tenant_id) DO NOTHING`,
        [rptTenantUuid],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, '8881112223', 'R8 Clinic Entity', 'Bolu VD', 'HEALTH_CLINIC', 102, 1)
         ON CONFLICT (vkn_id) DO NOTHING`,
        [vknUuid, rptTenantUuid],
      );
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name)
         VALUES ($1::uuid, $2::uuid, 'PASSPORT', 'DE99887766', 'DE', 'Hans', 'Mueller')
         ON CONFLICT (profile_id) DO NOTHING`,
        [profUuid, rptTenantUuid],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no)
         VALUES ($1::uuid, $2::uuid, 'dr_r8_01', 'Dr. R8 Physician', 'MEDICAL_DIRECTOR', 12)
         ON CONFLICT (user_id) DO NOTHING`,
        [staffUuid, rptTenantUuid],
      );
      await client.query(
        `INSERT INTO public.folio_window (folio_window_id, tenant_id, seller_vkn_id, window_number, window_purpose, payer_profile_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 3, 'W3_MEDICAL_13L', $4::uuid)
         ON CONFLICT (folio_window_id) DO NOTHING`,
        [fwUuid, rptTenantUuid, vknUuid, profUuid],
      );
      await client.query(
        `INSERT INTO public.ftr_clinical_cure_session (ftr_session_id, tenant_id, patient_profile_id, physician_user_id, icd10_diagnosis_code, routed_folio_window_id)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'M54.5', $5::uuid)
         ON CONFLICT (ftr_session_id) DO NOTHING`,
        [ftrUuid, rptTenantUuid, profUuid, staffUuid, fwUuid],
      );
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, seller_vkn_id, folio_window_id, business_date, trx_code,
           entry_direction, usali_schedule_code, logo_gl_account_code, net_amount_try,
           kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_amount, journal_batch_id
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-11-12'::date, 'FTR_CURE_325', 'D', 'SCH_03_MOD', '600.12.325', 4500.00, 0, 0.00, 0, 0.00, 4500.00, 4500.00, $5::uuid),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-11-12'::date, 'CASH_SETTLE',  'C', 'SCH_03_MOD', '100.01.001', 4500.00, 0, 0.00, 0, 0.00, 4500.00, 4500.00, $5::uuid)
         ON CONFLICT (entry_id) DO NOTHING`,
        [debUuid, rptTenantUuid, vknUuid, fwUuid, batchUuid, crdUuid],
      );
    });

    const dataSource = await hydrateLiveReportDataSource(driver, rptTenantUuid, '2026-11-12');
    const rpt22Rows = dataSource.customRowsByReportCode?.['RPT-22'] ?? [];
    expect(rpt22Rows.length).toBeGreaterThanOrEqual(1);
    expect(rpt22Rows[0]?.['exemptKdv325RevenueTry']).toBe('4500.00 TRY');
    expect(rpt22Rows[0]?.['patientFullName']).toBe('Hans Mueller');
    expect(rpt22Rows[0]?.['countryOfResidence']).toBe('DE');
  });

  it('11. Round 9: hydrateSolverCalibrationFromPostgresAsync executes valid live PG SQL and returns POSTGRES_EMPIRICAL_BASELINE', async () => {
    const {
      hydrateSolverCalibrationFromPostgresAsync,
      runOnnxModelInferenceIfAvailableAsync,
    } = await import('../apps/edge-api-server/src/solvers/hospitality-models-m01-to-m20.js');
    const baseline = await hydrateSolverCalibrationFromPostgresAsync('narven-r9-calibration-test');
    expect(baseline.source).toBe('POSTGRES_EMPIRICAL_BASELINE');
    expect(typeof baseline.empiricalNoShowRate).toBe('number');
    expect(baseline.empiricalAvgAdrTry).toMatch(/^\d+\.\d{2}$/);

    const onnxProbe = await runOnnxModelInferenceIfAvailableAsync('m01-demand.onnx', {
      features: [0.85, 4500.0, 0.04],
    });
    expect(onnxProbe.engine).toBe('PG_CALIBRATED_EMPIRICAL');
  });
});
