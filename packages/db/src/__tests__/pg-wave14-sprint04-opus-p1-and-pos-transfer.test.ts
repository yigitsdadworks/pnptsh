/**
 * Wave-14 Sprint 04 — Zero-Mock PostgreSQL 17.11 Integration Gate
 *
 * Verifies:
 *  - Opus P1-1: assignRoomAllocation / canonical persist requires PG hk_condition_status = 'INSPECTED'
 *               and never blindly writes client-supplied hkConditionStatus / foOccupancyStatus.
 *  - Opus P1-2: createReservationBooking defaults earlyBirdDiscountPercent to 0.00, uses UNVERIFIED_PENDING
 *               (or explicit guaranteeMode) instead of hardcoded CREDIT_CARD_GUARANTEED, and resolves
 *               statutory KDV/KV rates from PostgreSQL resolveStatutoryTaxRatesTx.
 *  - Opus P1-3: /sagas/devremulk-cayma-after-unlock fails closed 422 CAYMA_LEGAL_FIELDS_REQUIRED when
 *               explicit legal dates/IDs are missing (zero fabricated defaults).
 *  - Opus P1-4: CanonicalTimeshareRepository.updateContractStatus blocks leaving CAYMA_RESCINDED, and
 *               http-rpc-gateway removes blind `?? 'ACTIVE'` contract status overwrites.
 *  - Opus P1-5: Logo mahsup outbox dispatch fails closed without explicit balanced GL lines (zero 108/600
 *               defaults), and GMP-3 split-tender settlement resolves GL strictly via folio_tender_gl_account.
 *  - Opus P1-10: /documents/pdf-download requires explicit entity ID (422 DOCUMENT_ENTITY_ID_REQUIRED),
 *                deduplicates double-entry folio legs, and uses non-fiscal "Folio Statement (Mali belge değildir)".
 *  - Neon P1-3: /api/pos/transfer-table resolves existing pos_dining_table by (tenant_id, table_number),
 *               fails closed 404 POS_TARGET_TABLE_NOT_FOUND when missing, and never inserts duplicate rows.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PostgresPoolSqlDriver,
  CanonicalTimeshareRepository,
} from '../index.js';
import {
  Money,
  mintSignedActorContextHeaders,
  StaffIamAuthenticator,
} from '@panoptesh/kernel';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import {
  PersistentEdgeStateStore,
  DurableHospitalitySagaOrchestrator,
} from '../../../../apps/edge-api-server/src/persistence/persistent-router-bridge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DATABASE_URL = process.env['DATABASE_URL'] ?? '';
const describePg = DATABASE_URL ? describe : describe.skip;
const TEST_SESSION_SECRET = 'wave14-sprint04-test-hmac-secret-0123456789abcdef';

interface SeededFixture {
  tenantId: string;
  vknId: string;
  vknTaxNumber: string;
  staffUserId: string;
  blockId: string;
  categoryId: string;
  unitId: string;
  unitNumber: string;
  profileId: string;
  reservationId: string;
  folioWindowId: string;
  profitCenterId: string;
}

async function seedTenantFixture(driver: PostgresPoolSqlDriver): Promise<SeededFixture> {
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
  const profitCenterId = crypto.randomUUID();
  const suffix = tenantId.slice(0, 8);
  const unitNumber = `U${suffix.slice(0, 4)}`;
  const vknTaxNumber = `74${String(crypto.randomInt(10_000_000, 99_999_999))}`;

  await driver.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, $3, '2026-08-15'::date)`,
      [tenantId, `W14S4_${suffix}`, `Wave14 Sprint04 Campus ${suffix}`],
    );
    await client.query(
      `INSERT INTO public.legal_entity_vkn (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
       VALUES ($1::uuid, $2::uuid, $3, $4, 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
      [vknId, tenantId, vknTaxNumber, `Wave14 S04 Resort AS ${suffix}`],
    );
    await client.query(
      `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
       VALUES ($1::uuid, $2::uuid, $3, 'Sprint04 Wing', 'HOTEL_WING')`,
      [blockId, tenantId, `B14_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap, allowed_vkn_ids, privilege_tier, is_active)
       VALUES ($1::uuid, $2::uuid, $3, 'Wave14 GM', 'D01_GENERAL_MANAGER', 1, 50000.00, ARRAY[$4::uuid], 40, true)`,
      [staffUserId, tenantId, `w14_s04_${suffix}`, vknId],
    );
    await client.query(
      `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
       VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 2, 2)`,
      [categoryId, tenantId, `C14_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.physical_unit (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
       VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, 'VACANT', 'DIRTY')`,
      [unitId, tenantId, unitNumber, blockId, categoryId],
    );
    await client.query(
      `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
       VALUES ($1::uuid, $2::uuid, 'TR', 'Selin', 'Kaya', NULL, 'K', '1991-04-10')`,
      [profileId, tenantId],
    );
    await client.query(
      `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
       VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
      [packageId, tenantId, `PK14_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
       VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
      [cancelPolicyId, tenantId, `PL14_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
       VALUES ($1::uuid, $2::uuid, $3, 'BAR 14', $4::uuid, $5::uuid)`,
      [ratePlanId, tenantId, `RP14_${suffix}`, packageId, cancelPolicyId],
    );
    await client.query(
      `INSERT INTO public.reservation_master (
         reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
         rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
         agreed_total_try, agreed_nightly_breakdown_jsonb
       ) VALUES (
         $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
         $7::uuid, 'DIRECT_WEB', '2026-08-15'::date, '2026-08-18'::date, 'CHECKED_IN',
         33600.00, '[]'::jsonb
       )`,
      [reservationId, tenantId, `PNR${suffix.toUpperCase()}`, profileId, categoryId, unitId, ratePlanId],
    );
    await client.query(
      `INSERT INTO public.folio_window (
         folio_window_id, tenant_id, reservation_id, seller_vkn_id, window_number, window_purpose, payer_profile_id
       ) VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 'W1_ACCOMMODATION', $5::uuid
       )`,
      [folioWindowId, tenantId, reservationId, vknId, profileId],
    );
    await client.query(
      `INSERT INTO public.profit_center_facility (
         profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code
       ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Main Thermal Restaurant', 2, 'SCH-02-FNB', 'CC-FNB-01')`,
      [profitCenterId, tenantId, vknId, `PC14_${suffix}`],
    );
    await client.query(
      `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
       VALUES
         ($1::uuid, 'KDV_ACCOMMODATION', 10.00, '2023-07-10'::date),
         ($1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2023-01-01'::date)`,
      [tenantId],
    );
    await client.query(
      `INSERT INTO public.folio_tender_gl_account (tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active)
       VALUES
         ($1::uuid, 'CASH', 'CASH', '100.01.001', TRUE),
         ($1::uuid, 'CARD', 'CARD', '108.01.001', TRUE),
         ($1::uuid, 'WIRE', 'BANK_TRANSFER', '102.01.001', TRUE)
       ON CONFLICT (tenant_id, tender_code) DO UPDATE SET logo_gl_account_code = EXCLUDED.logo_gl_account_code, is_active = TRUE`,
      [tenantId],
    );
  });

  return {
    tenantId,
    vknId,
    vknTaxNumber,
    staffUserId,
    blockId,
    categoryId,
    unitId,
    unitNumber,
    profileId,
    reservationId,
    folioWindowId,
    profitCenterId,
  };
}

function buildActorHeaders(fx: SeededFixture): Record<string, string> {
  return {
    ...mintSignedActorContextHeaders(
      {
        id: fx.staffUserId,
        tenantUuid: fx.tenantId,
        roleCode: 'D05_NIGHT_AUDITOR',
        departmentNo: 5,
        privilegeTier: 50,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: [fx.vknId, fx.vknTaxNumber],
        permissions: [
          'FO_ASSIGN_ROOM',
          'FO_RESERVATION_CREATE',
          'FO_FOLIO_POST',
          'FIN_AUDIT_VERIFY',
          'FIN_CASHFLOW_READ',
          'FNB_POS_OPERATE',
          'TS_CAYMA_PROCESS',
          'TS_CONTRACT_MANAGE',
        ],
      },
      TEST_SESSION_SECRET,
    ),
    'x-tenant-id': fx.tenantId,
  };
}

describePg('Wave-14 Sprint 04 — Opus P1-1..P1-5, P1-10 & Neon P1-3 (PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let gateway: EdgeHttpRpcGateway;
  let portalServer: http.Server | null = null;
  let portalBaseUrl = '';
  let prevSessionSecret: string | undefined;
  let prevBlindKey: string | undefined;
  const createdTenantIds: string[] = [];

  beforeAll(async () => {
    prevSessionSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || 'wave7-gate-test-key-not-a-secret-000000000000';

    driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL });
    gateway = new EdgeHttpRpcGateway({
      poolDriver: driver,
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    portalBaseUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    for (const tid of createdTenantIds) {
      await driver
        .withTransaction(async (client) => {
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tid]);
        })
        .catch(() => {});
    }
    if (prevSessionSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionSecret;
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    await driver.close();
  });

  it('Opus P1-1: assignRoomAllocation requires PG hk_condition_status=INSPECTED and never overwrites HK/FO status from client payload', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    // 1. Unit is DIRTY in PG -> client spoofing hkConditionStatus='INSPECTED' & foOccupancyStatus='OCCUPIED' MUST be rejected
    await expect(
      gateway.persistDomainMutationViaCanonicalReposAsync(
        fx.tenantId,
        fx.vknId,
        'pmsTapeChart.assignRoomAllocation',
        {
          targetUnitId: fx.unitId,
          hkConditionStatus: 'INSPECTED',
          foOccupancyStatus: 'OCCUPIED',
          currentStatus: 'VACANT',
        },
      ),
    ).rejects.toThrow(/HK_INSPECTED_REQUIRED/);

    // Verify PG unit was NOT mutated
    const dirtyRow = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{ hk_condition_status: string; fo_occupancy_status: string }>(
        `SELECT hk_condition_status, fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [fx.tenantId, fx.unitId],
      );
      return r.rows[0];
    });
    expect(dirtyRow?.hk_condition_status).toBe('DIRTY');
    expect(dirtyRow?.fo_occupancy_status).toBe('VACANT');

    // 2. Mark unit INSPECTED in PG -> assignment succeeds, AND client payload still cannot overwrite hk_condition_status or fo_occupancy_status
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit SET hk_condition_status = 'INSPECTED' WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [fx.tenantId, fx.unitId],
      );
    });

    const persistRes = await gateway.persistDomainMutationViaCanonicalReposAsync(
      fx.tenantId,
      fx.vknId,
      'pmsTapeChart.assignRoomAllocation',
      {
        targetUnitId: fx.unitId,
        hkConditionStatus: 'DIRTY',
        foOccupancyStatus: 'OCCUPIED',
      },
    );
    expect(persistRes.repositoryInvoked).toBe('units');

    const inspectedRow = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{ hk_condition_status: string; fo_occupancy_status: string }>(
        `SELECT hk_condition_status, fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [fx.tenantId, fx.unitId],
      );
      return r.rows[0];
    });
    expect(inspectedRow?.hk_condition_status).toBe('INSPECTED');
    expect(inspectedRow?.fo_occupancy_status).toBe('VACANT');
  });

  it('Opus P1-2: createReservationBooking uses 0% default EB, UNVERIFIED_PENDING guarantee (D3), and PG statutory KDV/KV rates', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    const res = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/rpc/reservationCrs/createReservationBooking',
      headers: {
        ...buildActorHeaders(fx),
        'x-idempotency-key': `w14s04-res-${crypto.randomUUID()}`,
      },
      body: {
        tenantId: fx.tenantId,
        arrivalDate: '2026-08-15',
        departureDate: '2026-08-18',
        baseContractRate: '10000.00',
      },
    });
    expect(res.status).toBe(200);
    const body = res.body as Record<string, unknown>;
    const data = (body['data'] ?? body) as Record<string, unknown>;
    const domain = (data['domainResult'] ?? data) as Record<string, unknown>;
    const wf = domain['waterfall'] as Record<string, string>;

    expect(domain['guaranteeStatus']).toBe('UNVERIFIED_PENDING');
    expect(wf['step1BaseRate']).toBe('10000.00 TRY');
    expect(wf['step2EarlyBirdDiscount']).toBe('0.00 TRY');
    expect(wf['step5NetAccommodationBase']).toBe('10000.00 TRY');
    expect(wf['step6KonaklamaVergisi']).toBe('200.00 TRY');
    expect(wf['step7Kdv']).toBe('1000.00 TRY');
    expect(wf['step8GrossFolioTotal']).toBe('11200.00 TRY');
  });

  it('Opus P1-3: /sagas/devremulk-cayma-after-unlock fails closed 422 CAYMA_LEGAL_FIELDS_REQUIRED when legal fields are missing', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    const res = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/sagas/devremulk-cayma-after-unlock',
      headers: buildActorHeaders(fx),
      body: {
        contractTotalAmount: '250000.00',
        paidDownPaymentAmount: '25000.00',
        commissionAmount: '5000.00',
      },
    });

    expect(res.status).toBe(422);
    const body = res.body as Record<string, unknown>;
    expect(body['error']).toBe('CAYMA_LEGAL_FIELDS_REQUIRED');
    const missing = body['missingFields'] as string[];
    expect(missing).toContain('contractId');
    expect(missing).toContain('contractNumber');
    expect(missing).toContain('documentsDeliveredDate');
    expect(missing).toContain('rescissionPostmarkDate');
    expect(missing).toContain('rescissionArrivalDate');

    const gwSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      'utf8',
    );
    const caymaIdx = gwSrc.indexOf("case 'devremulk-cayma-after-unlock':");
    const caymaEnd = gwSrc.indexOf('default:', caymaIdx);
    const caymaBlock = gwSrc.slice(caymaIdx, caymaEnd);
    expect(caymaBlock).not.toContain("'2026-10-10'");
    expect(caymaBlock).not.toContain("'2026-10-12'");
    expect(caymaBlock).not.toContain("'DV-2026-001'");
    expect(caymaBlock).not.toContain("'AGENT-01'");
    expect(caymaBlock).not.toContain("'GUEST-01'");
  });

  it('Opus P1-4: updateContractStatus guards CAYMA_RESCINDED and gateway never overwrites contractStatus to ACTIVE', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    const tsContractId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, buyer_profile_id,
           total_contract_price, signed_at, cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'TS-CAYMA-LOCK-01', 'KMK_634_DEED_MIN_15D',
           $4::uuid, 10, 15, $5::uuid,
           180000.00, NOW() - INTERVAL '5 days', NOW() + INTERVAL '9 days', 'CAYMA_RESCINDED'
         )`,
        [tsContractId, fx.tenantId, fx.vknId, fx.unitId, fx.profileId],
      );
    });

    const tsRepo = new CanonicalTimeshareRepository(driver);
    await expect(
      tsRepo.updateContractStatus(fx.tenantId, tsContractId, 'ACTIVE'),
    ).rejects.toThrow(/TKHK6502_CONTRACT_RESCINDED_IMMUTABLE/);

    await expect(
      gateway.persistDomainMutationViaCanonicalReposAsync(
        fx.tenantId,
        fx.vknId,
        'devremulkCayma.updateContractStatus',
        { contractId: tsContractId },
      ),
    ).rejects.toThrow(/TIMESHARE_CONTRACT_STATUS_REQUIRED/);

    // Senet collection / Aidat assessment must NOT touch contract_status
    const senetNoop = await gateway.persistDomainMutationViaCanonicalReposAsync(
      fx.tenantId,
      fx.vknId,
      'senetVault.registerSenetCollection',
      { contractId: tsContractId },
    );
    expect(senetNoop.repositoryInvoked).toBe('noop');

    const statusCheck = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{ contract_status: string }>(
        `SELECT contract_status FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [fx.tenantId, tsContractId],
      );
      return r.rows[0]?.contract_status;
    });
    expect(statusCheck).toBe('CAYMA_RESCINDED');
  });

  it('Opus P1-5: Logo mahsup dispatch forbids 108/600 defaults & GMP-3 split-tender resolves GL from folio_tender_gl_account', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    // 1. Static check: zero default '108.01.001' / '600.01.001' fallback in http-rpc-gateway.ts Logo mahsup dispatch
    const gwSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      'utf8',
    );
    expect(gwSrc).not.toContain("item['debitAccountCode'] ?? '108.01.001'");
    expect(gwSrc).not.toContain("item['creditAccountCode'] ?? '600.01.001'");
    expect(gwSrc).toContain('OUTBOX_LOGO_GL_LINES_REQUIRED');

    // 2. GMP-3 split-tender saga with CASH + CARD_1 posts DR 100.01.001 (CASH) and DR 108.01.001 (CARD) from folio_tender_gl_account
    const store = new PersistentEdgeStateStore();
    const orchestrator = new DurableHospitalitySagaOrchestrator(store);
    const sagaRes = await orchestrator.executeGmp3FiscalSplitTenderSaga({
      tenantId: fx.tenantId,
      actor: {
        id: fx.staffUserId,
        tenantUuid: fx.tenantId,
        roleCode: 'D05_NIGHT_AUDITOR',
        departmentNo: 5,
        privilegeTier: 50,
        isActive: true,
        sgkVerified: true,
        allowedVknIds: [fx.vknId],
        permissions: ['FO_FOLIO_POST'],
      },
      folioId: fx.folioWindowId,
      terminalIp: '127.0.0.1',
      totalAmount: Money.from('1500.00', 'TRY'),
      tenders: [
        { tenderType: 'CASH', amount: Money.from('500.00', 'TRY') },
        { tenderType: 'CARD_1', amount: Money.from('1000.00', 'TRY') },
      ],
    });
    expect(sagaRes.sagaStatus).toBe('COMPLETED_SUCCESS');

    const glRows = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT logo_gl_account_code, entry_direction, debit_amount_try::text, credit_amount_try::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid
         ORDER BY logo_gl_account_code ASC`,
        [fx.tenantId, fx.folioWindowId],
      );
      return r.rows;
    });
    expect(glRows.find((r) => r.logo_gl_account_code === '100.01.001')?.debit_amount_try).toBe('500.00');
    expect(glRows.find((r) => r.logo_gl_account_code === '108.01.001')?.debit_amount_try).toBe('1000.00');
    expect(glRows.find((r) => r.logo_gl_account_code === '120.01.001')?.credit_amount_try).toBe('1500.00');
    expect(glRows.find((r) => r.logo_gl_account_code === '102.01.001')).toBeUndefined();
  });

  it('Opus P1-10: /documents/pdf-download requires entityId (422), deduplicates double-entry legs, and uses non-fiscal Folio Statement title', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    // 1. Missing entityId on FOLIO_INVOICE and CAYMA_FORM -> MUST return 422 DOCUMENT_ENTITY_ID_REQUIRED
    const missingFolio = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=FOLIO_INVOICE&tenantId=${fx.tenantId}`,
      headers: buildActorHeaders(fx),
    });
    expect(missingFolio.status).toBe(422);
    expect((missingFolio.body as Record<string, unknown>)['error']).toBe('DOCUMENT_ENTITY_ID_REQUIRED');

    const missingCayma = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=CAYMA_FORM&tenantId=${fx.tenantId}`,
      headers: buildActorHeaders(fx),
    });
    expect(missingCayma.status).toBe(422);
    expect((missingCayma.body as Record<string, unknown>)['error']).toBe('DOCUMENT_ENTITY_ID_REQUIRED');

    // 2. Seed a balanced 4-leg room charge (10,000 net + 1,000 KDV + 200 KV = 11,200 gross)
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const batchId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_ledger_entry (
           entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date,
           entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
           net_amount_try, kdv_rate_pct, kdv_amount_try, konaklama_tax_rate_pct, konaklama_tax_amt_try,
           gross_amount_try, fx_currency_code, fx_amount, debit_amount_try, credit_amount_try,
           amount_net_try, is_revenue, transaction_group, journal_batch_id, description
         ) VALUES
         (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, '2026-08-15'::date, 'D', 'ROOM_CHARGE', 'ROOMS', '120.01.001',
          10000.00, 10, 1000.00, 2, 200.00, 11200.00, 'TRY', 11200.00, 11200.00, 0.00, 10000.00, false, 'ROOM', $4::uuid, 'Nightly Room Charge W1'),
         (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, '2026-08-15'::date, 'C', 'ROOM_REV_CR', 'ROOMS', '600.01.001',
          10000.00, 0, 0.00, 0, 0.00, 10000.00, 'TRY', 10000.00, 0.00, 10000.00, 10000.00, true, 'ROOM', $4::uuid, 'Room Revenue Credit Leg'),
         (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, '2026-08-15'::date, 'C', 'KDV_OUT_CR', 'TAX', '391.01.010',
          0.00, 10, 1000.00, 0, 0.00, 1000.00, 'TRY', 1000.00, 0.00, 1000.00, 0.00, false, 'TAX', $4::uuid, 'Output KDV Credit Leg'),
         (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, '2026-08-15'::date, 'C', 'KV_OUT_CR', 'TAX', '360.02.001',
          0.00, 0, 0.00, 2, 200.00, 200.00, 'TRY', 200.00, 0.00, 200.00, 0.00, false, 'TAX', $4::uuid, 'Konaklama Vergisi Credit Leg')`,
        [fx.tenantId, fx.folioWindowId, fx.vknId, batchId],
      );
    });

    const pdfRes = await gateway.handleRpcRequest({
      method: 'GET',
      path: `/documents/pdf-download?type=FOLIO_INVOICE&tenantId=${fx.tenantId}&folioWindowId=${fx.folioWindowId}`,
      headers: buildActorHeaders(fx),
    });
    expect(pdfRes.status).toBe(200);
    expect(Buffer.isBuffer(pdfRes.body)).toBe(true);
    const pdfText = (pdfRes.body as Buffer).toString('latin1');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    // D7 non-fiscal title (encoded via ISO-8859-9 WinAnsi differences; PDF literal escapes '(' as '\(')
    expect(pdfText).toContain('Folio Statement \\(Mali belge de');
    expect(pdfText).not.toContain('STATUTORY FOLIO INVOICE');
    expect(pdfText).not.toContain('VISUAL INVOICE');
    // Deduplicated double-entry legs: ROOM_CHARGE present once, contra credit legs excluded, total = 11200.00
    expect(pdfText).toContain('[ROOM_CHARGE]');
    expect(pdfText).not.toContain('[ROOM_REV_CR]');
    expect(pdfText).not.toContain('[KDV_OUT_CR]');
    expect(pdfText).not.toContain('[KV_OUT_CR]');
    expect(pdfText).toContain('GENEL TOPLAM / TOTAL GROSS AMOUNT: 11200.00 TRY');
  });

  it('Neon P1-3: /api/pos/transfer-table queries existing pos_dining_table, fails closed 404 when missing, and creates zero duplicates', async () => {
    const fx = await seedTenantFixture(driver);
    createdTenantIds.push(fx.tenantId);

    const table1Id = crypto.randomUUID();
    const table2Id = crypto.randomUUID();
    const checkId = crypto.randomUUID();

    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.pos_dining_table (table_id, tenant_id, profit_center_id, table_number, max_seats, table_state)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, 'T-10', 4, 'OCCUPIED'),
           ($2::uuid, $3::uuid, $4::uuid, 'T-20', 4, 'VACANT')`,
        [table1Id, table2Id, fx.tenantId, fx.profitCenterId],
      );
      await client.query(
        `INSERT INTO public.pos_check_header (
           pos_check_id, tenant_id, profit_center_id, seller_vkn_id, table_id, waiter_user_id,
           business_date, guest_cover_count, check_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6::uuid,
           '2026-08-15'::date, 2, 'OPEN'
         )`,
        [checkId, fx.tenantId, fx.profitCenterId, fx.vknId, table1Id, fx.staffUserId],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: fx.staffUserId,
      displayName: 'Wave14 S04 GM',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [fx.vknId],
      allowedOutletIds: [fx.profitCenterId],
      maxApprovalLimitTry: '100000.00',
      mifareBadgeUidHex: `04AA14CC${fx.staffUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${fx.staffUserId}`,
      plainPinCode: '7391',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    const portalBearer = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: fx.staffUserId,
        staffUserUuid: fx.staffUserId,
        displayName: 'Wave14 S04 GM',
        roleCode: 'GENERAL_MANAGER',
        tenantUuid: fx.tenantId,
        tenantId: fx.tenantId,
        stationId: 'POS-W1404',
        allowedVknIds: [fx.vknId],
        allowedOutletIds: [fx.profitCenterId],
        issuedAtIso: new Date().toISOString(),
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      TEST_SESSION_SECRET,
    );
    const portalHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${portalBearer}`,
      'x-tenant-id': fx.tenantId,
    };

    // 1. Transfer to non-existent table -> MUST return 404 POS_TARGET_TABLE_NOT_FOUND
    const missingRes = await fetch(`${portalBaseUrl}/api/pos/transfer-table`, {
      method: 'POST',
      headers: portalHeaders,
      body: JSON.stringify({ checkId, targetTableCode: 'NO-SUCH-TABLE' }),
    });
    expect(missingRes.status).toBe(404);
    const missingBody = (await missingRes.json()) as Record<string, unknown>;
    expect(missingBody['error']).toBe('POS_TARGET_TABLE_NOT_FOUND');

    // 2. Transfer to existing table 'T-20' -> MUST succeed 200 and reuse table2Id with ZERO duplicate rows
    const okRes = await fetch(`${portalBaseUrl}/api/pos/transfer-table`, {
      method: 'POST',
      headers: portalHeaders,
      body: JSON.stringify({ checkId, targetTableCode: 'T-20' }),
    });
    expect(okRes.status).toBe(200);

    const afterState = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const tables = await client.query<{ table_id: string; table_number: string; table_state: string }>(
        `SELECT table_id::text, table_number, table_state FROM public.pos_dining_table WHERE tenant_id = $1::uuid ORDER BY table_number ASC`,
        [fx.tenantId],
      );
      const chk = await client.query<{ table_id: string }>(
        `SELECT table_id::text FROM public.pos_check_header WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [fx.tenantId, checkId],
      );
      return { tables: tables.rows, checkTableId: chk.rows[0]?.table_id };
    });

    expect(afterState.tables).toHaveLength(2);
    expect(afterState.checkTableId).toBe(table2Id);
    expect(afterState.tables.find((t) => t.table_id === table1Id)?.table_state).toBe('VACANT');
    expect(afterState.tables.find((t) => t.table_id === table2Id)?.table_state).toBe('OCCUPIED');
  });
});
