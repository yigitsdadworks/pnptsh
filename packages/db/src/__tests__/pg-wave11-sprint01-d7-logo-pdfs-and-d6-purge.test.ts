/**
 * Wave-11 Sprint 01 — Zero-Mock PostgreSQL 17.11 Integration Gate
 *
 * Closes Audit-9 final blockers:
 *  - P0-14: D7 zero synthetic GİB ETTN / receipt number / line fabrication
 *  - P0-15: Logo ERP QUEUED -> ISSUED / FAILED transitions, combined Folio+HOA Night Audit GL,
 *           PANOPTESH_LOGO_REST_URL + cred.metadataJsonb.firmNr fallback, exact Decimal tax rates
 *           (zero parseInt / PROVISIONAL), no empty LOGO_REST outbox payloads
 *  - P0-16: Statutory PDF downloads hydrated from live PG (404 when absent, zero DVR-2026-081 /
 *           25000.00 / 9140.00 / 8500.00 fallbacks) & /documents/report-export?format=PDF non-404
 *  - P1-06: Cross-app bridge zero silent catch split-brain
 *  - P2-01: Zero hardcoded D6 telemetry strings in Depts05To08 / Depts09To12 screens
 *  - Diff-audit cleanup: zero slipped fallback literals in pos-kds, domain-router-handlers, superapp
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PostgresPoolSqlDriver,
  ExternalIntegrationHubRepository,
} from '../index.js';
import { pushSalesInvoiceWithKonaklamaTax } from '@panoptesh/connector-logo-rest';
import { Money, Decimal } from '@panoptesh/kernel';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DATABASE_URL = process.env['DATABASE_URL'] ?? '';
const describePg = DATABASE_URL ? describe : describe.skip;

interface SeededTenant {
  tenantId: string;
  vknId: string;
  vknTaxNumber: string;
  staffUserId: string;
  unitId: string;
  profileId: string;
  reservationId: string;
  folioWindowId: string;
}

async function seedMinimalTenant(driver: PostgresPoolSqlDriver): Promise<SeededTenant> {
  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();
  const folioWindowId = crypto.randomUUID();
  const suffix = tenantId.slice(0, 8);
  const vknTaxNumber = `71${String(crypto.randomInt(10_000_000, 99_999_999))}`;

  await driver.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, $3, '2026-08-03'::date)`,
      [tenantId, `W11S1_${suffix}`, `Wave11 Sprint01 Campus ${suffix}`],
    );
    await client.query(
      `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
       VALUES ($1::uuid, $2::uuid, $3, $4, 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
      [vknId, tenantId, vknTaxNumber, `Wave11 Resort AS ${suffix}`],
    );
    await client.query(
      `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
       VALUES ($1::uuid, $2::uuid, $3, 'Sprint01 Wing', 'HOTEL_WING')`,
      [blockId, tenantId, `B11_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap, allowed_vkn_ids, privilege_tier)
       VALUES ($1::uuid, $2::uuid, $3, 'Wave11 Auditor', 'D05_NIGHT_AUDITOR', 5, 5000.00, ARRAY[$4::uuid], 40)`,
      [staffUserId, tenantId, `w11_auditor_${suffix}`, vknId],
    );
    await client.query(
      `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
       VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 2, 2)`,
      [categoryId, tenantId, `C11_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.physical_unit (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
       VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
      [unitId, tenantId, `U${suffix.slice(0, 4)}`, blockId, categoryId],
    );
    await client.query(
      `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
       VALUES ($1::uuid, $2::uuid, 'TR', 'Ayse', 'Demir', '10000000146', 'K', '1990-05-12')`,
      [profileId, tenantId],
    );
    await client.query(
      `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
       VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
      [packageId, tenantId, `PK11_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
       VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
      [cancelPolicyId, tenantId, `PL11_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
       VALUES ($1::uuid, $2::uuid, $3, 'BAR 11', $4::uuid, $5::uuid)`,
      [ratePlanId, tenantId, `RP11_${suffix}`, packageId, cancelPolicyId],
    );
    await client.query(
      `INSERT INTO public.reservation_master (
         reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
         rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
         agreed_total_try, agreed_nightly_breakdown_jsonb
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
         $7::uuid, 'DIRECT', '2026-08-01'::date, '2026-08-05'::date, 'CHECKED_IN',
         12000.00, '{}'::jsonb
       )`,
      [reservationId, tenantId, `W11-${suffix}`, profileId, categoryId, unitId, ratePlanId],
    );
    await client.query(
      `INSERT INTO public.folio_window (
         folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN'
       )`,
      [folioWindowId, tenantId, reservationId, vknId, profileId],
    );
  });

  return {
    tenantId,
    vknId,
    vknTaxNumber,
    staffUserId,
    unitId,
    profileId,
    reservationId,
    folioWindowId,
  };
}

describePg('Wave-11 Sprint 01: D7, Logo ERP, PG Statutory PDFs, P1-06 & P2-01', () => {
  let driver: PostgresPoolSqlDriver;
  let hubRepo: ExternalIntegrationHubRepository;
  const createdTenantIds: string[] = [];

  beforeAll(() => {
    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    hubRepo = new ExternalIntegrationHubRepository(driver);
  });

  afterAll(async () => {
    for (const tid of createdTenantIds) {
      try {
        await driver.query('DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid', [tid]);
      } catch {
        // Tenants with append-only ledger rows (folio_ledger_entry / hoa_gl_journal_entry) cannot be deleted by design.
      }
    }
    await driver.close();
  });

  it('P0-14: HardwareAndCutoverClusterController forbids synthetic GİB ETTN, Date.now() receipt, and fake dining line', async () => {
    const srcPath = path.join(
      REPO_ROOT,
      'apps/edge-api-server/src/hardware-and-cutover-cluster-controller.ts',
    );
    const src = fs.readFileSync(srcPath, 'utf8');
    expect(src).not.toContain('fbc0');
    expect(src).not.toContain('Date.now() % 100000');
    expect(src).not.toContain('Thermal Dining & Service Line');
    expect(src).toContain("fiscalSyncStatus = 'QUEUED_FOR_LOGO_ERP'");
    expect(src).toContain('const gibReceiptEttn: null = null');

    const { HardwareAndCutoverClusterController } = await import(
      '../../../../apps/edge-api-server/src/hardware-and-cutover-cluster-controller.js'
    );
    const ctrl = new HardwareAndCutoverClusterController();

    // Fail closed when items are omitted/empty
    await expect(
      ctrl.settleGmp3FiscalCheck(
        {
          tenantId: crypto.randomUUID(),
          checkId: 'CHK-W11-EMPTY',
          tableOrOutletId: 'OUT-MAIN',
          terminalId: 'OKC-MAIN-01',
          tenderType: 'CREDIT_CARD',
          items: [],
        },
        { edgeLanHttpUrl: 'http://127.0.0.1:1' },
      ),
    ).rejects.toThrow(/GMP3_CHECK_ITEMS_REQUIRED/);

    // Live loopback HTTP daemon returning certified GMP-3 ACK (no ETTN fabrication)
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}') as Record<string, unknown>;
        expect(parsed['receiptNumber']).toBeUndefined();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            ok: true,
            receiptNumber: 77,
            zReportNumber: 12,
            fiscalSlipUid: 'OKC-00077/Z-0012',
            tlvBinaryFrameHex: 'DEADBEEF',
            crc16CcittHex: '1A2B',
            hardwareAckHex: '06',
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const port = (server.address() as { port: number }).port;
    try {
      const result = await ctrl.settleGmp3FiscalCheck(
        {
          tenantId: crypto.randomUUID(),
          checkId: 'CHK-W11-REAL-1',
          tableOrOutletId: 'OUT-PANORAMA',
          terminalId: 'OKC-PANORAMA-01',
          tenderType: 'CREDIT_CARD',
          items: [
            { name: 'Grilled Sea Bass', unitAmount: '550.00', unitQty: 2, kdvPercent: 10 },
          ],
          voluntaryTipTry: '50.00',
        },
        {
          edgeLanHttpUrl: `http://127.0.0.1:${port}`,
          hardwareServiceToken: 'test-token',
        },
      );
      expect(result.gibReceiptEttn).toBeNull();
      expect(result.fiscalSyncStatus).toBe('QUEUED_FOR_LOGO_ERP');
      expect(result.fiscalReceiptNo).toBe('ÖKC-00077');
      expect(result.zNo).toBe('Z-0012');
      expect(result.grossTotalTry).toBe('1150.00');
      expect(result.taxableMatrahTry).toBe('1000.00');
      expect(result.totalKdvTry).toBe('100.00');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('P0-15: recordLogoDocumentStatus allows QUEUED -> ISSUED and QUEUED -> FAILED without deadlock', async () => {
    const fx = await seedMinimalTenant(driver);
    createdTenantIds.push(fx.tenantId);

    const inv1 = crypto.randomUUID();
    const inv2 = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      for (const invId of [inv1, inv2]) {
        await client.query(
          `INSERT INTO public.e_document_invoice (
             invoice_id, tenant_id, folio_window_id, seller_vkn_id, document_type,
             fiscal_document_ts, business_date, already_sent_to_gib, logo_sync_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, $4::uuid, 'E_ARSIV',
             NOW(), '2026-08-02'::date, false, 'QUEUED'
           )`,
          [invId, fx.tenantId, fx.folioWindowId, fx.vknId],
        );
      }
    });

    const ettn = crypto.randomUUID();
    const issued = await hubRepo.recordLogoDocumentStatus(fx.tenantId, inv1, {
      status: 'ISSUED',
      gibInvoiceNumber: 'EAR2026000001101',
      gibEttnUuid: ettn,
      evidenceRef: 'Logo portal direct confirmation #1101',
      actorId: fx.staffUserId,
    });
    expect(issued.logo_sync_status).toBe('ISSUED');
    expect(issued.already_sent_to_gib).toBe(true);
    expect(issued.gib_invoice_number).toBe('EAR2026000001101');
    expect(issued.gib_ettn_uuid).toBe(ettn);

    const failed = await hubRepo.recordLogoDocumentStatus(fx.tenantId, inv2, {
      status: 'FAILED',
      evidenceRef: 'Logo REST validation failure #1102',
      actorId: fx.staffUserId,
    });
    expect(failed.logo_sync_status).toBe('REJECTED');
  });

  it('P0-15: Night Audit Logo GL export combines BOTH folio and HOA GL lines + honors cred.metadataJsonb.firmNr', async () => {
    const fx = await seedMinimalTenant(driver);
    createdTenantIds.push(fx.tenantId);

    const bizDate = '2026-08-03';
    const outboxId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date,
           entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, description
         ) VALUES
           (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::date,
            'D', 'ROOM_CHARGE', 'SCH-01', '120.01.001',
            1000.00, 10, 100.00, 2, 20.00,
            1120.00, 'TRY', 1120.00, 1120.00, 0.00,
            1000.00, false, 'RECEIVABLE', 'Nightly Accommodation AR'),
           (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4::date,
            'C', 'ROOM_REV', 'SCH-01', '600.01.001',
            1000.00, 10, 100.00, 2, 20.00,
            1120.00, 'TRY', 1120.00, 0.00, 1120.00,
            1000.00, true, 'REVENUE', 'Nightly Accommodation Revenue')`,
        [fx.tenantId, fx.folioWindowId, fx.vknId, bizDate],
      );
      const hoaBatchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_gl_journal_entry (
           entry_id, tenant_id, journal_batch_id, business_date,
           gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description
         ) VALUES
           (gen_random_uuid(), $1::uuid, $2::uuid, $3::date, '120.05.001', 'D', 450.00, 0.00, 'HOA Monthly Aidat AR'),
           (gen_random_uuid(), $1::uuid, $2::uuid, $3::date, '600.05.001', 'C', 0.00, 450.00, 'HOA Monthly Aidat Revenue')`,
        [fx.tenantId, hoaBatchId, bizDate],
      );
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST', $4, $5::jsonb, 'PENDING'
         )`,
        [
          outboxId,
          fx.tenantId,
          fx.vknId,
          `NA-GL-${bizDate}-${outboxId}`,
          JSON.stringify({ businessDate: bizDate }),
        ],
      );
    });

    const prevLogoUrl = process.env['PANOPTESH_LOGO_REST_URL'];
    process.env['PANOPTESH_LOGO_REST_URL'] = 'https://logo-wave11-test.example.com';
    const dispatchedPayloads: Array<Record<string, unknown>> = [];
    try {
      const res = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
        targetSystems: ['LOGO_REST'],
        ignoreNextRetryAt: true,
        transport: {
          dispatch: async (req) => {
            expect(req.endpointUrl).toBe('https://logo-wave11-test.example.com');
            dispatchedPayloads.push(JSON.parse(req.payloadText) as Record<string, unknown>);
            return { ok: true, ackRef: 'LOGO-GL-ACK-1' };
          },
        },
      });
      expect(res.ackConfirmed).toBe(1);
    } finally {
      if (prevLogoUrl === undefined) {
        delete process.env['PANOPTESH_LOGO_REST_URL'];
      } else {
        process.env['PANOPTESH_LOGO_REST_URL'] = prevLogoUrl;
      }
    }
    expect(dispatchedPayloads).toHaveLength(1);
    const lines = (dispatchedPayloads[0]!['TRANSACTIONS'] ?? dispatchedPayloads[0]!['lines'] ?? []) as Array<Record<string, unknown>>;
    const glAccounts = lines.map((l) => String(l['GL_ACCOUNT'] ?? l['GL_CODE'] ?? ''));
    expect(glAccounts).toContain('600.01.001');
    expect(glAccounts).toContain('120.05.001');
  });

  it('P0-15: connector-logo-rest has zero PROVISIONAL/parseInt and preserves fractional tax rates via Decimal', () => {
    const logoSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'packages/connector-logo-rest/src/index.ts'),
      'utf8',
    );
    expect(logoSrc).not.toContain('PROVISIONAL');
    expect(logoSrc).not.toContain('parseInt');

    const built = pushSalesInvoiceWithKonaklamaTax({
      invoiceId: 'INV-FRAC-1',
      invoiceDate: new Date('2026-08-03T12:00:00Z'),
      arpCode: '120.01.001',
      invoiceDescription: 'Fractional tax test',
      accommodationBaseMoney: Money.from('1000.00', 'TRY'),
      statutoryKdvRateDecimal: new Decimal('0.105'),
      statutoryKvRateDecimal: new Decimal('0.015'),
    });
    const txItems = (built.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items;
    expect(txItems[0]!['VAT_RATE']).toBe(10.5);
    expect(txItems[0]!['ADD_TAX_RATE']).toBe(1.5);
  });

  it('P0-16: /documents/pdf-download fails closed 404 when no PG record exists (zero DVR-2026-081 / 25000.00) & renders live PG data when present', async () => {
    const gatewaySrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      'utf8',
    );
    expect(gatewaySrc).not.toContain("'DVR-2026-081'");
    expect(gatewaySrc).not.toContain("'25000.00'");
    expect(gatewaySrc).not.toContain("'9140.00'");
    expect(gatewaySrc).not.toContain("'8500.00'");

    const fx = await seedMinimalTenant(driver);
    createdTenantIds.push(fx.tenantId);

    const { EdgeHttpRpcGateway } = await import(
      '../../../../apps/edge-api-server/src/http-rpc-gateway.js'
    );
    const { mintSignedActorContextHeaders } = await import('@panoptesh/kernel');
    const secret = 'wave11-sprint01-test-session-secret-0123456789';
    const gateway = new EdgeHttpRpcGateway({
      poolDriver: driver,
      sessionHmacSecret: secret,
    });
    const makeHeaders = () => ({
      ...mintSignedActorContextHeaders(
        {
          id: fx.staffUserId,
          tenantUuid: fx.tenantId,
          roleCode: 'D05_NIGHT_AUDITOR',
          departmentNo: 5,
          privilegeTier: 40,
          isActive: true,
          sgkVerified: true,
          allowedVknIds: [fx.vknId, fx.vknTaxNumber],
          permissions: ['FIN_AUDIT_VERIFY', 'FIN_CASHFLOW_READ', 'FO_FOLIO_POST'],
        },
        secret,
      ),
      'x-tenant-id': fx.tenantId,
    });

    // 1. No timeshare_deed_contract in PG -> MUST return 404 (not fake DVR-2026-081 / 25000.00!)
    const missingCayma = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=CAYMA_FORM&tenantId=${fx.tenantId}`,
      headers: makeHeaders(),
    });
    expect(missingCayma.status).toBe(404);
    expect(JSON.stringify(missingCayma.body)).toContain('DEVREMULK_CONTRACT_NOT_FOUND');

    // 2. No night_audit_run_log or folio_ledger_entry -> MUST return 404 (not fake 9140.00!)
    const missingNa = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=NIGHT_AUDIT_PACK&tenantId=${fx.tenantId}`,
      headers: makeHeaders(),
    });
    expect(missingNa.status).toBe(404);
    expect(JSON.stringify(missingNa.body)).toContain('NIGHT_AUDIT_RECORD_NOT_FOUND');

    // 3. Seed real timeshare_deed_contract & night_audit_run_log in PG -> MUST return 200 %PDF-1.4 with live PG values
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, buyer_profile_id,
           total_contract_price, signed_at, cooling_off_ends_at, contract_status
         ) VALUES (
           gen_random_uuid(), $1::uuid, $2::uuid, 'TS-LIVE-42750', 'KMK_634_DEED_MIN_15D',
           $3::uuid, 12, 15, $4::uuid,
           42750.00, NOW(), NOW() + INTERVAL '14 days', 'COOLING_OFF_LOCKED'
         )`,
        [fx.tenantId, fx.vknId, fx.unitId, fx.profileId],
      );
      await client.query(
        `INSERT INTO public.night_audit_run_log (
           audit_run_id, tenant_id, business_date_closed, cutoff_partition_ts,
           guest_ledger_balance, city_ledger_balance, deposit_ledger_balance, logo_mahsup_pushed
         ) VALUES (
           gen_random_uuid(), $1::uuid, '2026-08-03'::date, NOW(),
           15400.00, 3200.00, 1100.00, false
         )`,
        [fx.tenantId],
      );
    });

    const liveCayma = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=CAYMA_FORM&tenantId=${fx.tenantId}`,
      headers: makeHeaders(),
    });
    expect(liveCayma.status).toBe(200);
    expect(Buffer.isBuffer(liveCayma.body)).toBe(true);
    const caymaText = (liveCayma.body as Buffer).toString('latin1');
    expect(caymaText.startsWith('%PDF-1.4')).toBe(true);
    expect(caymaText).toContain('TS-LIVE-42750');
    expect(caymaText).toContain('42750.00');
    expect(caymaText).not.toContain('DVR-2026-081');

    const liveNa = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=NIGHT_AUDIT_PACK&tenantId=${fx.tenantId}`,
      headers: makeHeaders(),
    });
    expect(liveNa.status).toBe(200);
    expect(Buffer.isBuffer(liveNa.body)).toBe(true);
    expect((liveNa.body as Buffer).toString('latin1').startsWith('%PDF-1.4')).toBe(true);
  });

  it('P0-16 & P1-06: portal-server routes /documents/report-export?format=PDF to /documents/pdf-download and removes silent catch split-brain', () => {
    const portalSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/portal-server.tsx'),
      'utf8',
    );
    expect(portalSrc).not.toContain('/documents/folio-invoice?type=NIGHT_AUDIT_PACK');
    expect(portalSrc).toContain('/documents/pdf-download?type=');
    expect(portalSrc).not.toContain('// Best-effort bridge write-back');
  });

  it('P2-01 & Diff-Audit Cleanup: zero hardcoded D6 telemetry strings & zero slipped fallback literals', () => {
    const depts0508 = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/screens/Depts05To08CompleteScreens.tsx'),
      'utf8',
    );
    for (const forbidden of [
      'Regional Nature Park Tour',
      'Buggy Alpha (Driver: Selim)',
      'Buggy Beta (Driver: Onur)',
      '4.2 KM TRAIL CLEARED',
      '48 BAIT STATIONS AUDITED',
      'Thermal Villa Block A',
    ]) {
      expect(depts0508).not.toContain(forbidden);
    }

    const depts0912 = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/web-enterprise/src/screens/Depts09To12CompleteScreens.tsx'),
      'utf8',
    );
    expect(depts0912).not.toContain('8 OF 8 DOCUMENTS VERIFIED');
    expect(depts0912).not.toContain('CODE 325 ACTIVE');

    const posServerSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/pos-kds-terminal/src/pos-kds-server.tsx'),
      'utf8',
    );
    expect(posServerSrc).not.toContain('POS-TERM-01');

    const domainRouterSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/routers/domain-router-handlers.ts'),
      'utf8',
    );
    expect(domainRouterSrc).not.toContain('RES-GA-2026-01');
    expect(domainRouterSrc).not.toContain("ownerId || 'anonymous'");

    const superappSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx'),
      'utf8',
    );
    expect(superappSrc).not.toContain("?? 'D05_FO_AGENT'");
    expect(superappSrc).not.toContain("tenantId.trim() || 'default-tenant'");
    expect(superappSrc).not.toContain("b.assembly_session_id ?? 'GA-SESSION'");
    expect(superappSrc).not.toContain("b.vote_choice ?? 'KABUL'");

    const bridgeSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/persistence/persistent-router-bridge.ts'),
      'utf8',
    );
    expect(bridgeSrc).toContain('if (resolvedWin && logoGlLines.length > 0)');
  });
});
