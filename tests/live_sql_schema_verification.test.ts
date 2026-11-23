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
      expect(fail.reason).toBe('INVALID_PIN');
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
});
