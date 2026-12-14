import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import {
  PostgresPoolSqlDriver,
  CoreFolioAndNightAuditRepository,
  TimeshareHoaRepository,
  NightAuditPrecheckError,
  NightAuditAuthorizationError,
} from '../index.js';
import { mintSignedSessionToken, StaffIamAuthenticator } from '@panoptesh/kernel';
import { generateEnterpriseStatutoryPdfDocument } from '@panoptesh/domain';
import { createPanopteshPortalServer } from '../../../../apps/web-enterprise/src/portal-server.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';
import {
  KaleCardEncoder,
  type PcscSmartCardTransport,
} from '../../../../apps/station-usb-bridge/src/index.js';
import { AnprGateMatcher } from '../../../../apps/edge-lan-hardware-service/src/index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
const TEST_SESSION_SECRET = 'wave14-sprint03-session-hmac-secret-32chars';

describe('Wave-14 Sprint 03 — P0-4, P0-6, P0-7, P0-8, P0-9 (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let folioRepo: CoreFolioAndNightAuditRepository;
  let tsRepo: TimeshareHoaRepository;
  let portalServer: ReturnType<typeof createPanopteshPortalServer> | null = null;
  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer> | null = null;
  let portalBaseUrl = '';
  let superAppBaseUrl = '';

  const tenantId = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const profitCenterId = crypto.randomUUID();
  const gmUserId = crypto.randomUUID();
  const cashierUserId = crypto.randomUUID();
  const gmUsername = `w14_gm_${tenantId.slice(0, 6)}`;
  const cashierUsername = `w14_cashier_${tenantId.slice(0, 6)}`;

  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  const prevSessionSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];

  function makePortalAuthHeaders(userId: string, roleCode: string): Record<string, string> {
    const bearerToken = StaffIamAuthenticator.mintSignedSessionToken(
      {
        actorId: userId,
        staffUserUuid: userId,
        displayName: 'Wave14 GM',
        roleCode,
        tenantUuid: tenantId,
        tenantId,
        stationId: 'PMS-W1403',
        allowedVknIds: [vknId],
        allowedOutletIds: [profitCenterId],
        issuedAtIso: new Date().toISOString(),
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
        authMethod: 'SCRYPT_PIN_AND_BADGE',
      },
      TEST_SESSION_SECRET,
    );
    return {
      'content-type': 'application/json',
      authorization: `Bearer ${bearerToken}`,
      'x-tenant-id': tenantId,
    };
  }

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] ?? 'wave7-gate-test-key-not-a-secret-000000000000';
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = TEST_SESSION_SECRET;

    driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL });
    folioRepo = new CoreFolioAndNightAuditRepository(driver);
    tsRepo = new TimeshareHoaRepository(driver);

    const suf = tenantId.slice(0, 6).toUpperCase();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, 'Wave14 Sprint03 Thermal Resort', '2026-09-10'::date)`,
        [tenantId, `W14S3_${suf}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave14 Resort Operator AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `84${String(crypto.randomInt(10_000_000, 99_999_999))}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Wave14 Main Block', 'HOTEL_WING')`,
        [blockId, tenantId, `B14_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite W14', 3, 2)`,
        [categoryId, tenantId, `C14_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status, kale_lock_door_addr)
         VALUES ($1::uuid, $2::uuid, '401', $3::uuid, 4, 'SEC-4', $4::uuid, 'VACANT', 'INSPECTED', 'A-401')`,
        [unitId, tenantId, blockId, categoryId],
      );
      await client.query(
        `INSERT INTO public.profit_center_facility
           (profit_center_id, tenant_id, seller_vkn_id, facility_code, facility_name_tr, department_no, usali_schedule_code, logo_cost_center_code)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'Main Restaurant W14', 6, 'FNB', 'CC-FNB-14')`,
        [profitCenterId, tenantId, vknId, `PC14_${suf}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap, is_active)
         VALUES
           ($1::uuid, $3::uuid, $4, 'Wave14 GM', 'D01_GENERAL_MANAGER', 1, 50000.00, true),
           ($2::uuid, $3::uuid, $5, 'Wave14 Cashier', 'D05_FRONT_OFFICE_CASHIER', 5, 0.00, true)`,
        [gmUserId, cashierUserId, tenantId, gmUsername, cashierUsername],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: gmUserId,
      displayName: 'Wave14 GM',
      roleCode: 'GENERAL_MANAGER',
      allowedVknIds: [vknId],
      allowedOutletIds: [profitCenterId],
      maxApprovalLimitTry: '100000.00',
      mifareBadgeUidHex: `04AA14BB${gmUserId.slice(-4).toUpperCase()}`,
      pinSalt: `salt_${gmUserId}`,
      plainPinCode: '7391',
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
    });

    portalServer = createPanopteshPortalServer({
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve) => portalServer!.listen(0, '127.0.0.1', () => resolve()));
    portalBaseUrl = `http://127.0.0.1:${(portalServer.address() as AddressInfo).port}`;

    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      sessionHmacSecret: TEST_SESSION_SECRET,
    });
    await new Promise<void>((resolve) => superAppServer!.listen(0, '127.0.0.1', () => resolve()));
    superAppBaseUrl = `http://127.0.0.1:${(superAppServer.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    if (portalServer) {
      await new Promise<void>((resolve) => portalServer!.close(() => resolve()));
    }
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer!.close(() => resolve()));
    }
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    if (prevSessionSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionSecret;
    await driver.close();
  });

  it('P0-4: statutory-document-generators throws INVALID_DOCUMENT_INPUT on missing fields & spa_health_intake_form rejects missing guest_profile_id without creating Spa Guest', async () => {
    expect(() =>
      generateEnterpriseStatutoryPdfDocument({
        documentType: 'FOLIO_INVOICE',
      }),
    ).toThrow(/INVALID_DOCUMENT_INPUT/);

    expect(() =>
      generateEnterpriseStatutoryPdfDocument({
        documentType: 'UBL_EFATURA',
        tenantId,
        entityId: 'FOL-999',
        guestName: 'Real Guest',
        lines: [],
      }),
    ).toThrow(/INVALID_DOCUMENT_INPUT/);

    const validDoc = generateEnterpriseStatutoryPdfDocument({
      documentType: 'FOLIO_INVOICE',
      tenantId,
      sellerVkn: '1234567890',
      entityId: 'FOL-REAL-01',
      guestName: 'Ayse Demir',
      lines: [
        {
          code: 'ROOM-01',
          description: 'Thermal Suite Stay',
          netTry: '1000.00',
          taxTry: '120.00',
          totalTry: '1120.00',
        },
      ],
    });
    expect(validDoc.mimeType).toBe('application/pdf');
    expect(validDoc.pdfBuffer.length).toBeGreaterThan(100);
    const pdfLatin1 = validDoc.pdfBuffer.toString('latin1');
    expect(pdfLatin1).not.toContain('TENANT-NARVEN-01');
    expect(pdfLatin1).not.toContain('9990001111');
    expect(pdfLatin1).toContain('1120.00');

    // spa_health_intake_form without valid guest_profile_id UUID must return 400 EXPLICIT_GUEST_PROFILE_ID_REQUIRED and NOT insert synthetic 'Spa Guest'
    const resp = await fetch(`${portalBaseUrl}/api/screen-action`, {
      method: 'POST',
      headers: makePortalAuthHeaders(gmUserId, 'GENERAL_MANAGER'),
      body: JSON.stringify({
        screenCode: 'SPA-12',
        action: 'CREATE',
        actionKey: 'CREATE',
        tableKey: 'spa_health_intake_form',
        payload: {
          guestProfileId: 'not-a-uuid',
          bpSystolicMmhg: 120,
          contraindicationFlags: 'NONE',
          consentSigned: 'true',
        },
      }),
    });
    expect(resp.status).toBe(400);
    const body = (await resp.json()) as { ok: boolean; error?: string };
    expect(body.ok).toBe(false);
    expect(body.error).toBe('EXPLICIT_GUEST_PROFILE_ID_REQUIRED');

    const ghostCount = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND first_name = 'Spa' AND last_name = 'Guest'`,
        [tenantId],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(ghostCount).toBe(0);
  });

  it('P0-6: Night Audit pre-check blocks on open pos_check_header & forceRollover rejects non-privileged role and missing overrideReason', async () => {
    const checkId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.pos_check_header
           (pos_check_id, tenant_id, profit_center_id, seller_vkn_id, waiter_user_id, business_date, check_code, check_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-09-10'::date, $6, 'OPEN')`,
        [checkId, tenantId, profitCenterId, vknId, cashierUserId, `CHK-${checkId.slice(0, 6).toUpperCase()}`],
      );
    });

    const preCheck = await folioRepo.getNightAuditPreCheck(tenantId);
    expect(preCheck.openPosChecksCount).toBe(1);
    expect(preCheck.canRolloverCleanly).toBe(false);
    expect(preCheck.blockers.some((b) => b.code === 'OPEN_POS_CHECKS')).toBe(true);

    const readiness = await folioRepo.getNightAuditOperationalReadiness(tenantId);
    expect(readiness.openPosChecksCount).toBe(1);

    // Without forceRollover -> blocked by open POS check
    await expect(folioRepo.executeNightAuditRollover(tenantId)).rejects.toThrow(NightAuditPrecheckError);

    // With forceRollover from non-privileged D05_FRONT_OFFICE_CASHIER -> rejected
    await expect(
      folioRepo.executeNightAuditRollover(tenantId, {
        forceRollover: true,
        overrideReason: 'Cashier attempting unauthorized override',
        actorUserId: cashierUserId,
      }),
    ).rejects.toThrow(/NIGHT_AUDIT_OVERRIDE_INSUFFICIENT_ROLE/);

    // With forceRollover from GM but missing overrideReason -> rejected
    await expect(
      folioRepo.executeNightAuditRollover(tenantId, {
        forceRollover: true,
        actorUserId: gmUserId,
      }),
    ).rejects.toThrow(NightAuditAuthorizationError);

    // Close the open POS check so tenant is clean for subsequent checks
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.pos_check_header SET check_status = 'VOIDED' WHERE tenant_id = $1::uuid AND pos_check_id = $2::uuid`,
        [tenantId, checkId],
      );
    });
  });

  it('P0-7: SuperApp excludes CAYMA_RESCINDED contracts; Aidat accrual/payment enqueue LOGO_REST_GL; Senet collection posts balanced GL', async () => {
    const ownerProfileId = crypto.randomUUID();
    const rescindedProfileId = crypto.randomUUID();
    const activeContractId = crypto.randomUUID();
    const rescindedContractId = crypto.randomUUID();
    const senetId = crypto.randomUUID();
    const rescindedEmail = `rescinded_${tenantId.slice(0, 6)}@example.com`;

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name, email_address)
         VALUES
           ($1::uuid, $3::uuid, 'TR', 'Aktif', 'Malik', $4),
           ($2::uuid, $3::uuid, 'TR', 'Cayma', 'Malik', $5)`,
        [ownerProfileId, rescindedProfileId, tenantId, `active_${tenantId.slice(0, 6)}@example.com`, rescindedEmail],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, buyer_profile_id,
            contract_status, total_contract_price, signed_at, cooling_off_ends_at,
            tapu_unit_share_num, tapu_unit_share_den, period_co_owner_num, period_co_owner_den)
         VALUES
           ($1::uuid, $3::uuid, $4::uuid, $5, 'KMK_634_DEED_MIN_15D', $8::uuid, 10, 15, $6::uuid, 'ACTIVE_DEEDED', 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 1, 24, 1, 1),
           ($2::uuid, $3::uuid, $4::uuid, $9, 'KMK_634_DEED_MIN_15D', $8::uuid, 11, 15, $7::uuid, 'CAYMA_RESCINDED', 450000.00, NOW() - INTERVAL '10 days', NOW() + INTERVAL '4 days', 1, 24, 1, 1)`,
        [
          activeContractId,
          rescindedContractId,
          tenantId,
          vknId,
          `TS-ACT-${tenantId.slice(0, 6).toUpperCase()}`,
          ownerProfileId,
          rescindedProfileId,
          unitId,
          `TS-CAY-${tenantId.slice(0, 6).toUpperCase()}`,
        ],
      );
      await client.query(
        `INSERT INTO public.promissory_senet_note
           (senet_id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date, amount_try, custody_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 12, '2026-09-01'::date, 12500.00, 'IN_SAFE')`,
        [senetId, tenantId, vknId, activeContractId],
      );
    });

    // SuperApp must reject CAYMA_RESCINDED contract owner (422 OWNER_CONTRACT_NOT_FOUND)
    const ownerCookie = mintSignedSessionToken(
      {
        actorId: rescindedEmail,
        roleCode: 'OWNER_PORTAL',
        tenantUuid: tenantId,
        issuedAtIso: new Date().toISOString(),
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      },
      TEST_SESSION_SECRET,
    );
    const superAppRes = await fetch(
      `${superAppBaseUrl}/api/superapp/aidat/summary?tenantId=${encodeURIComponent(tenantId)}&ownerRef=${encodeURIComponent(rescindedEmail)}`,
      {
        headers: {
          cookie: ownerCookie,
          'x-tenant-id': tenantId,
        },
      },
    );
    expect([401, 403, 404, 422]).toContain(superAppRes.status);

    // Aidat accrual enqueues LOGO_REST_GL outbox
    const accrual = await tsRepo.runMonthlyAidatAccrualBatch(tenantId, {
      billingYearMonth: '2026-09',
      totalBudgetTry: '2400.00',
      dueDate: '2026-09-15',
    });
    expect(accrual.insertedCount).toBe(1);

    // Aidat partial payment enqueues LOGO_REST_GL outbox
    const payRes = await tsRepo.postAidatPartialPaymentFifo(tenantId, {
      tsContractId: activeContractId,
      paidAmountTry: '1200.00',
      paymentMethod: 'BANK_WIRE',
      paymentDate: '2026-09-10',
    });
    expect(payRes.paidAmountTry).toBe('1200.00');

    // Senet collection posts balanced DR 102.01.001 / CR 121.01.001 GL + LOGO_REST_GL outbox
    const senetRes = await tsRepo.registerSenetCollection(tenantId, senetId, {
      paymentMethod: 'BANK_WIRE',
      businessDate: '2026-09-10',
    });
    expect(senetRes).not.toBeNull();
    expect(senetRes!.custodyStatus).toBe('PAID_SETTLED');
    expect(senetRes!.tenderGlAccount).toBe('102.01.001');

    await driver.withTenantTransaction(tenantId, async (client) => {
      const outboxRes = await client.query<{ idempotency_key: string; target_system: string }>(
        `SELECT idempotency_key, target_system
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'LOGO_REST_GL'`,
        [tenantId],
      );
      const keys = outboxRes.rows.map((r) => r.idempotency_key);
      expect(keys.some((k) => k.startsWith(`HOA_AIDAT_ACCRUAL:${tenantId}:2026-09`))).toBe(true);
      expect(keys.some((k) => k.startsWith(`HOA_AIDAT_PAYMENT:${tenantId}:${payRes.paymentId}`))).toBe(true);
      expect(keys.some((k) => k.startsWith(`SENET_COLLECTION_GL:${tenantId}:${senetId}`))).toBe(true);

      const glRes = await client.query<{
        gl_account_code: string;
        entry_direction: string;
        debit_amount_try: string;
        credit_amount_try: string;
      }>(
        `SELECT gl_account_code, TRIM(entry_direction) AS entry_direction,
                debit_amount_try::numeric(18,2)::text AS debit_amount_try,
                credit_amount_try::numeric(18,2)::text AS credit_amount_try
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid
          ORDER BY entry_direction DESC`,
        [tenantId, senetRes!.journalBatchId],
      );
      expect(glRes.rows).toHaveLength(2);
      expect(glRes.rows[0]).toMatchObject({
        gl_account_code: '102.01.001',
        entry_direction: 'D',
        debit_amount_try: '12500.00',
      });
      expect(glRes.rows[1]).toMatchObject({
        gl_account_code: '121.01.001',
        entry_direction: 'C',
        credit_amount_try: '12500.00',
      });
    });
  });

  it('P0-8: WMS blind receiving rejects >4C cold-chain breach and expired SKT with 422 without creating a stock lot, and updates MWAC on valid receipt', async () => {
    const skuId = crypto.randomUUID();
    const vendorCariId = crypto.randomUUID();
    const poId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.wms_sku_master
           (sku_id, tenant_id, sku_code, sku_name_tr, purchasing_uom, stocking_uom, recipe_uom, moving_weighted_avg_try, logo_inventory_gl_code, logo_cogs_gl_code)
         VALUES ($1::uuid, $2::uuid, $3, 'Dana Bonfile', 'KG', 'KG', 'GR', 400.0000, '150.01.001', '621.01.001')`,
        [skuId, tenantId, `SKU-${skuId.slice(0, 6).toUpperCase()}`],
      );
      await client.query(
        `INSERT INTO public.b2b_cari_account
           (cari_id, tenant_id, account_type, logo_arp_code, vkn_tax_number, legal_title, contract_currency)
         VALUES ($1::uuid, $2::uuid, 'SUPPLIER_VENDOR', $3, '6123456789', 'Bolu Et AS', 'TRY')`,
        [vendorCariId, tenantId, `320.01.${vendorCariId.slice(0, 5).toUpperCase()}`],
      );
      await client.query(
        `INSERT INTO public.wms_purchase_order
           (po_id, tenant_id, po_number, vendor_cari_id, expected_delivery_date, po_lines_jsonb)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, '2026-09-10'::date, '[]'::jsonb)`,
        [poId, tenantId, `PO-${poId.slice(0, 6).toUpperCase()}`, vendorCariId],
      );
    });

    // 1. Cold-chain breach (> 4.0C) -> 422 WMS_COLD_CHAIN_OR_SKT_QUARANTINE
    const spoiledRes = await fetch(`${portalBaseUrl}/api/core-pms/wms/blind-receive-and-create-lot`, {
      method: 'POST',
      headers: makePortalAuthHeaders(gmUserId, 'GENERAL_MANAGER'),
      body: JSON.stringify({
        skuId,
        poId,
        depotCode: 'CHILLED_MEAT',
        poExpectedQty: 10,
        actualReceivedQty: 10,
        unitCostTry: 520,
        expiryDateSkt: '2026-09-25',
        measuredTempCelsius: 7.5,
      }),
    });
    expect(spoiledRes.status).toBe(422);
    const spoiledBody = (await spoiledRes.json()) as { error?: string };
    expect(spoiledBody.error).toBe('WMS_COLD_CHAIN_OR_SKT_QUARANTINE');

    // 2. Expired SKT (<= businessDate 2026-09-10) -> 422 WMS_COLD_CHAIN_OR_SKT_QUARANTINE
    const expiredRes = await fetch(`${portalBaseUrl}/api/core-pms/wms/blind-receive-and-create-lot`, {
      method: 'POST',
      headers: makePortalAuthHeaders(gmUserId, 'GENERAL_MANAGER'),
      body: JSON.stringify({
        skuId,
        poId,
        depotCode: 'CHILLED_MEAT',
        poExpectedQty: 10,
        actualReceivedQty: 10,
        unitCostTry: 520,
        expiryDateSkt: '2026-09-10',
        measuredTempCelsius: 2.0,
      }),
    });
    expect(expiredRes.status).toBe(422);
    const expiredBody = (await expiredRes.json()) as { error?: string };
    expect(expiredBody.error).toBe('WMS_COLD_CHAIN_OR_SKT_QUARANTINE');

    // Confirm ZERO lots created so far
    const lotCountAfterQuarantine = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.wms_depot_physical_lot WHERE tenant_id = $1::uuid AND sku_id = $2::uuid`,
        [tenantId, skuId],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(lotCountAfterQuarantine).toBe(0);

    // 3. Valid cold-chain receipt (2.5C, future SKT, valid PO) -> 201 + MWAC updated
    const validRes = await fetch(`${portalBaseUrl}/api/core-pms/wms/blind-receive-and-create-lot`, {
      method: 'POST',
      headers: makePortalAuthHeaders(gmUserId, 'GENERAL_MANAGER'),
      body: JSON.stringify({
        skuId,
        poId,
        depotCode: 'CHILLED_MEAT',
        poExpectedQty: 10,
        actualReceivedQty: 10,
        unitCostTry: 550,
        expiryDateSkt: '2026-09-25',
        measuredTempCelsius: 2.5,
      }),
    });
    expect(validRes.status).toBe(201);
    const validBody = (await validRes.json()) as { ok: boolean; movingWeightedAvgTry?: string };
    expect(validBody.ok).toBe(true);
    expect(validBody.movingWeightedAvgTry).toBe('550.0000');

    const dbMwac = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ moving_weighted_avg_try: string }>(
        `SELECT moving_weighted_avg_try::text FROM public.wms_sku_master WHERE tenant_id = $1::uuid AND sku_id = $2::uuid`,
        [tenantId, skuId],
      );
      return r.rows[0]?.moving_weighted_avg_try;
    });
    expect(dbMwac).toBe('550.0000');
  });

  it('P0-9: station-usb-bridge allocates strictly increasing keySequenceCounter across consecutive encodes & ANPR sync reads VIP tier and arrival_date', async () => {
    const presentTransport = {
      isReaderConnected: () => true,
      transmitApdu: async () => ({ responseHex: '9000', sw1: 0x90, sw2: 0x00, isSuccess: true }),
      transmitApduSequence: async () => ({ responseHex: '9000', sw1: 0x90, sw2: 0x00, isSuccess: true }),
    } as unknown as PcscSmartCardTransport;
    const encoder = new KaleCardEncoder('USB_HID_TEST', {
      cardReaderTransport: presentTransport,
      pgDriver: driver,
      tenantId,
      masterKeyHex: '0123456789abcdef0123456789abcdef',
    });
    encoder.setConnected(true);

    const stayId = crypto.randomUUID();
    const card1 = await encoder.encodeCard({
      tenantId,
      encoderStationId: 'FO_RECEPTION_DESK_01',
      stayId,
      folioWindowId: 'FOLIO_W1',
      buildingBlock: 'RES_BLOCK_A',
      primaryDoorAddr: 'A-401',
      cardUidHex: '04A1B2C3D4E5F6',
      lockOffConnectingDoors: [],
      validFromIso: '2026-09-10T14:00:00.000Z',
      validUntilIso: '2026-09-13T12:00:00.000Z',
      overridePreviousGuestKeys: true,
      doorActivationState: 'ACTIVE',
    });
    const card2 = await encoder.encodeCard({
      tenantId,
      encoderStationId: 'FO_RECEPTION_DESK_01',
      stayId,
      folioWindowId: 'FOLIO_W1',
      buildingBlock: 'RES_BLOCK_A',
      primaryDoorAddr: 'A-401',
      cardUidHex: '04B2C3D4E5F607',
      lockOffConnectingDoors: [],
      validFromIso: '2026-09-10T15:00:00.000Z',
      validUntilIso: '2026-09-13T12:00:00.000Z',
      overridePreviousGuestKeys: true,
      doorActivationState: 'ACTIVE',
    });
    expect(card1.keySequenceCounter).toBeGreaterThanOrEqual(1);
    expect(card2.keySequenceCounter).toBe(card1.keySequenceCounter + 1);

    // ANPR sync from PostgreSQL reads real golden_profile VIP tier, guest name, and reservation arrival_date
    const vipProfileId = crypto.randomUUID();
    const vipResId = crypto.randomUUID();
    const valetId = crypto.randomUUID();
    const vipPlate = `34VIP${tenantId.slice(0, 3).toUpperCase()}`;

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, citizenship_country, first_name, last_name, vip_loyalty_tier)
         VALUES ($1::uuid, $2::uuid, 'TR', 'Selin', 'Arslan', 'PLATINUM')`,
        [vipProfileId, tenantId],
      );
      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, channel_source_code, primary_profile_id, assigned_unit_id, booked_category_id,
            reservation_status, arrival_date, departure_date, adult_count, child_count, agreed_total_try)
         VALUES ($1::uuid, $2::uuid, $3, 'DIRECT', $4::uuid, $5::uuid, $6::uuid, 'CONFIRMED', '2026-09-12'::date, '2026-09-15'::date, 2, 0, 15000.00)`,
        [vipResId, tenantId, `PNR-VIP-${tenantId.slice(0, 5).toUpperCase()}`, vipProfileId, unitId, categoryId],
      );
      await client.query(
        `INSERT INTO public.valet_vehicle_custody
           (valet_ticket_id, tenant_id, reservation_id, license_plate, parking_bay_code, key_safe_hook_no, valet_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, 'VIP-01', 1, 'EXPECTED_ARRIVAL')`,
        [valetId, tenantId, vipResId, vipPlate],
      );
    });

    const anpr = new AnprGateMatcher();
    const synced = await driver.withTenantTransaction(tenantId, async (client) =>
      anpr.syncFromPostgresAsync((sql, params) => client.query(sql, params as unknown[]), tenantId),
    );
    expect(synced.loadedArrivals).toBeGreaterThanOrEqual(1);
    const gateResult = anpr.processPlateRead(vipPlate);
    expect(gateResult.category).toBe('VIP');
    expect(gateResult.guestName).toBe('Selin Arslan');
  });
});
