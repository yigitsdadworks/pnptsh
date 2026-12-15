/**
 * Wave-16 Sprint 01 — Logo ERP Fiscal Handoff, AI Multi-Rate Invoicing & VKN/GL Guards
 * (Zero-Mock Live PostgreSQL 17.11 Integration Suite)
 *
 * Verifies all 9 unique Sprint 01 findings against live PostgreSQL:
 *  1. O-P0-1 & O-P2-3: LOGO_REST / LOGO_REST_GL mahsup routes through HttpLogoRestApiClient +
 *     pushGlMahsupVoucher with per-VKN firmNr/periodNr, query-before-post, UNCERTAIN_DELIVERY
 *     on timeout, and zero-activity Night Audit days skip mahsup enqueue (ZERO_ACTIVITY_DAY).
 *  2. N-P0-1 & O-P1-6: Effective-dated board_basis_tax_component + per-component RECEIVABLE
 *     rows for AI/UAI stays (10% Room + 10% Food + 20% Alcohol, full-package 2% KV default)
 *     emitting schematron-valid multi-rate Logo salesInvoices lines.
 *  3. O-P1-1 & N-P1-1: issueFolioInvoice locks folio_window FOR UPDATE, rejects
 *     FOLIO_WINDOW_NOT_FOUND / FOLIO_WINDOW_ALREADY_INVOICED, stamps e_document_invoice_id,
 *     uses deterministic outbox key, and DB partial unique index enforces uniqueness.
 *  4. N-P1-3 & O-P2-12: normalizePanopteshDocNumber('INV-2026-0001') vs ('INV-2026-0002')
 *     produce distinct non-zero 16-char NUMBER values; canonical UUIDs preserve exact hex.
 *  5. O-P1-12, O-P2-10 & N-P2-4: Clinic 13/l service without clinic VKN rejects
 *     CLINIC_SELLER_VKN_REQUIRED; folio_tender_gl_account rejects CASH->102.01.001;
 *     hoa_gl_journal_entry rejects write <= e_defter_locked_until; revision triggers active
 *     on folio_revenue_gl_account and board_basis_tax_component.
 */

import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  normalizePanopteshDocNumber,
  type HttpLogoRestApiClientConfig,
  type LogoApiClient,
  type LogoRestVoucherResponse,
} from '@panoptesh/connector-logo-rest';
import {
  CanonicalFnbSpaRepository,
  CoreFolioAndNightAuditRepository,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
} from '../index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-16 Sprint 01 — Logo Fiscal Handoff, AI Multi-Rate Invoicing & VKN/GL Guards (Live PG)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL, max: 5 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const resRepo = new ReservationLifecycleRepository(driver);
  const opsRepo = new CorePmsOperationsRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);
  const spaRepo = new CanonicalFnbSpaRepository(driver);

  const tenantId = crypto.randomUUID();
  const hotelVknId = crypto.randomUUID();
  const hoaVknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unit1Id = crypto.randomUUID();
  const unit2Id = crypto.randomUUID();
  const cabinNoVknId = crypto.randomUUID();
  const actorUserId = crypto.randomUUID();
  const initialBusinessDate = '2026-07-01';

  const prevRetailArp = process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'];

  beforeAll(async () => {
    process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = '120.01.RETAIL';
    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);

      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, 'Wave16 Sprint01 Resort', $3::date, 'TRY')`,
        [tenantId, `W16S01-${tenantId.slice(0, 6).toUpperCase()}`, initialBusinessDate],
      );

      // Provision Hotel Operator VKN (firm 007 / period 02) and HOA VKN (firm 009 / period 02)
      // Deliberately NO clinic VKN on this tenant so O-P1-12 can prove CLINIC_SELLER_VKN_REQUIRED.
      const vknBase = String(Math.floor(100000000 + Math.random() * 800000000));
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
           logo_company_nr, logo_period_nr, e_defter_locked_until
         ) VALUES
           ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', 'Wave16 Hotel A.S.', $4, 'Afyonkarahisar VD', 7, 2, NULL),
           ($3::uuid, $2::uuid, 'HOA', 'Wave16 Site Yonetimi', $5, 'Afyonkarahisar VD', 9, 2, DATE '2026-06-30')`,
        [hotelVknId, tenantId, hoaVknId, `${vknBase}1`, `${vknBase}9`],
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
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.0000, DATE '2024-01-01'),
           ($1::uuid, 'KDV_SPA', 20.0000, DATE '2024-01-01')`,
        [tenantId],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, is_active, privilege_tier
         ) VALUES ($1::uuid, $2::uuid, $3, 'W16 Auditor', 'GENERAL_MANAGER', 1, true, 30)`,
        [actorUserId, tenantId, `w16_audit_${tenantId.slice(0, 6)}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, 'BLK-W16', 'Wave16 Block', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W16')`,
        [blockId, tenantId],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'DLX-AI', 'Deluxe AI Suite', 2, 3, 2, 1)`,
        [categoryId, tenantId],
      );

      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id,
           unit_number, floor_number, hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '1601', 1, 'S1', 'VACANT', 'INSPECTED'),
           ($6::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '1602', 1, 'S1', 'VACANT', 'INSPECTED')`,
        [unit1Id, tenantId, blockId, categoryId, hotelVknId, unit2Id],
      );

      // Seed Logo service card mappings for AI package components
      await client.query(
        `INSERT INTO public.logo_service_card_map (
           tenant_id, trx_code, logo_service_code, is_active
         ) VALUES
           ($1::uuid, 'ROOM_NIGHT_AUDIT_REV', 'HIZ.KONAKLAMA.10', true),
           ($1::uuid, 'PKG_FOOD_NON_ALC_REV', 'HIZ.YEMEK.10', true),
           ($1::uuid, 'PKG_ALCOHOL_BEV_REV', 'HIZ.ALKOL.20', true)`,
        [tenantId],
      );

      // Seed Spa cabin WITHOUT seller_vkn_id for O-P1-12 test
      await client.query(
        `INSERT INTO public.spa_cabin_resource (
           cabin_id, tenant_id, seller_vkn_id, cabin_code, is_private_family_bath,
           aile_banyosu_state, pull_cord_tested_ok
         ) VALUES ($1::uuid, $2::uuid, NULL, 'MED-W16-01', false, 'READY', true)`,
        [cabinNoVknId, tenantId],
      );
    });
  });

  afterAll(async () => {
    if (prevRetailArp === undefined) {
      delete process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'];
    } else {
      process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = prevRetailArp;
    }
    await driver.close();
  });

  it('1. O-P2-3: Zero-activity Night Audit day skips LOGO_REST mahsup enqueue (ZERO_ACTIVITY_DAY) instead of creating empty dead-letter', async () => {
    const naRes = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: false,
    });

    expect(naRes.closedBusinessDate).toBe('2026-07-01');
    expect(naRes.nextBusinessDate).toBe('2026-07-02');
    expect(naRes.roomChargesPostedCount).toBe(0);
    expect(naRes.logoMahsupOutboxId).toBeNull();
    expect(naRes.logoMahsupOutboxIds).toEqual([]);
    expect(naRes.logoMahsupStatus).toBe('ZERO_ACTIVITY_DAY');

    const outboxCnt = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_REST'
            AND idempotency_key LIKE $2`,
        [tenantId, `logo_mahsup:${tenantId}:%:2026-07-01`],
      );
      return r.rows[0]?.cnt ?? 0;
    });
    expect(outboxCnt).toBe(0);
  });

  it('2. N-P0-1 & O-P1-6: Effective-dated AI split posts 3 separate RECEIVABLE rows (full-package 2% KV default) & produces schematron-valid Logo salesInvoices lines', async () => {
    // 2a. Reject invalid effective_to < effective_from
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.board_basis_tax_component (
             tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct, konaklama_tax_rate_pct,
             usali_schedule_code, logo_gl_account_code, trx_code, effective_from, effective_to
           ) VALUES (
             $1::uuid, 'HB', 'ROOM', 100.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'ROOM_NIGHT_AUDIT_REV',
             DATE '2026-07-10', DATE '2026-07-01'
           )`,
          [tenantId],
        );
      }),
    ).rejects.toThrow(/chk_board_basis_tax_component_effective_range/);

    // 2b. Seed two effective-dated AI schedules:
    //     - 2025-01-01..2025-12-31 (expired, 100% single component)
    //     - 2026-01-01..NULL (active for 2026-07-02):
    //         ROOM 60% (10% KDV, KV explicit 2.00%)
    //         FOOD_NON_ALC 25% (10% KDV, KV NULL -> defaults to full-package 2.00% KV)
    //         ALCOHOLIC_BEV 15% (20% KDV, KV NULL -> defaults to full-package 2.00% KV)
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.board_basis_tax_component (
           tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct, konaklama_tax_rate_pct,
           usali_schedule_code, logo_gl_account_code, trx_code, effective_from, effective_to
         ) VALUES
           ($1::uuid, 'AI', 'ROOM', 100.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'ROOM_NIGHT_AUDIT_REV', DATE '2025-01-01', DATE '2025-12-31'),
           ($1::uuid, 'AI', 'ROOM', 60.00, 10.00, 2.00, 'ROOMS', '600.01.001', 'ROOM_NIGHT_AUDIT_REV', DATE '2026-01-01', NULL),
           ($1::uuid, 'AI', 'FOOD_NON_ALC', 25.00, 10.00, NULL, 'FNB', '600.02.001', 'PKG_FOOD_NON_ALC_REV', DATE '2026-01-01', NULL),
           ($1::uuid, 'AI', 'ALCOHOLIC_BEV', 15.00, 20.00, NULL, 'FNB', '600.02.020', 'PKG_ALCOHOL_BEV_REV', DATE '2026-01-01', NULL)`,
        [tenantId],
      );
    });

    // 2c. Create and check in a 1-night AI stay on 2026-07-02 at 10,000.00 TRY
    const created = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Zeynep',
        lastName: 'Kaya',
        citizenshipCountry: 'TR',
        tcknOrPassport: '10000000146',
        birthDate: '1990-04-15',
        gender: 'F',
        fatherName: 'ALI',
        motherName: 'FATMA',
      },
      unitId: unit1Id,
      arrivalDate: '2026-07-02',
      departureDate: '2026-07-03',
      adultCount: 2,
      boardBasisCode: 'AI',
      agreedTotalTry: 10000.0,
    });
    await resRepo.transitionReservationStatus(tenantId, created.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: '10000000146',
      citizenshipCountry: 'TR',
      birthDate: '1990-04-15',
      gender: 'F',
      fatherName: 'ALI',
      motherName: 'FATMA',
    });

    // 2d. Execute Night Audit for 2026-07-02
    const rollover = await folioRepo.executeNightAuditRollover(tenantId, {
      forceRollover: false,
    });
    expect(rollover.closedBusinessDate).toBe('2026-07-02');
    expect(rollover.roomChargesPostedCount).toBe(1);
    expect(rollover.logoMahsupStatus).toBe('ENQUEUED');
    expect(rollover.logoMahsupOutboxId).toBeTruthy();

    // 2e. Verify 3 separate RECEIVABLE rows exist on 120.01.001, all with 2.00% KV (D1 non-compounding)
    const receivableRows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        trx_code: string;
        kdv_rate_pct: string;
        kdv_amount_try: string;
        konaklama_tax_rate_pct: string;
        konaklama_tax_amt_try: string;
        net_amount_try: string;
        debit_amount_try: string;
      }>(
        `SELECT trx_code, kdv_rate_pct::text, kdv_amount_try::text,
                konaklama_tax_rate_pct::text, konaklama_tax_amt_try::text,
                net_amount_try::text, debit_amount_try::text
           FROM public.folio_ledger_entry
          WHERE tenant_id = $1::uuid
            AND business_date = DATE '2026-07-02'
            AND transaction_group = 'RECEIVABLE'
            AND TRIM(entry_direction) = 'D'
            AND reference_no = $2
          ORDER BY debit_amount_try DESC`,
        [tenantId, `NA:${created.reservation_id}`],
      );
      return r.rows;
    });

    expect(receivableRows).toHaveLength(3);
    // ROOM: 6000 gross / 1.12 = 5357.14 net, 535.72 KDV (10%), 107.14 KV (2%)
    expect(receivableRows[0]).toMatchObject({
      trx_code: 'ROOM_NIGHT_AUDIT_REV',
      kdv_rate_pct: '10.00',
      konaklama_tax_rate_pct: '2.00',
      net_amount_try: '5357.14',
      debit_amount_try: '6000.00',
    });
    // FOOD: 2500 gross / 1.12 = 2232.14 net, 223.22 KDV (10%), 44.64 KV (2% default!)
    expect(receivableRows[1]).toMatchObject({
      trx_code: 'PKG_FOOD_NON_ALC_REV',
      kdv_rate_pct: '10.00',
      konaklama_tax_rate_pct: '2.00',
      net_amount_try: '2232.14',
      debit_amount_try: '2500.00',
    });
    // ALCOHOL: 1500 gross / 1.22 = 1229.51 net, 245.90 KDV (20%), 24.59 KV (2% default!)
    expect(receivableRows[2]).toMatchObject({
      trx_code: 'PKG_ALCOHOL_BEV_REV',
      kdv_rate_pct: '20.00',
      konaklama_tax_rate_pct: '2.00',
      net_amount_try: '1229.51',
      debit_amount_try: '1500.00',
    });

    // 2f. Issue invoice on Window 1 & dispatch LOGO_SALES_INVOICE -> verify 3 multi-rate Logo lines
    const invoice = await opsRepo.issueFolioInvoice(tenantId, {
      reservationId: created.reservation_id,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });
    expect(invoice.folio_window_id).toBeTruthy();

    const postedSalesPayloads: Array<{ endpoint: string; payload: Record<string, unknown> }> = [];
    const salesDispatch = await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      ignoreNextRetryAt: true,
      logoClientFactory: (): LogoApiClient => ({
        async getVoucherByDocNumber() {
          return null;
        },
        async getSalesInvoiceByDocNumber() {
          return null;
        },
        async postVoucher(endpoint, payload) {
          postedSalesPayloads.push({ endpoint, payload });
          return { logicalRef: 88001, docNumber: String(payload['DOC_NUMBER'] ?? ''), status: 'CREATED' };
        },
      }),
    });

    expect(salesDispatch.ackConfirmed).toBe(1);
    expect(postedSalesPayloads).toHaveLength(1);
    expect(postedSalesPayloads[0]!.endpoint).toBe('/api/v1/salesInvoices');
    const txItems = (
      (postedSalesPayloads[0]!.payload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> })
        .items
    );
    expect(txItems).toHaveLength(3);
    const vatRates = txItems.map((i) => Number(i['VAT_RATE'])).sort((a, b) => a - b);
    expect(vatRates).toEqual([10, 10, 20]);
    for (const item of txItems) {
      expect(item['ADD_TAX_CODE']).toBe('0059_KONAKLAMA');
      expect(Number(item['ADD_TAX_RATE'])).toBe(2);
    }

    // 3. O-P1-1 & N-P1-1: Second issueFolioInvoice on same window rejects FOLIO_WINDOW_ALREADY_INVOICED
    await expect(
      opsRepo.issueFolioInvoice(tenantId, {
        reservationId: created.reservation_id,
        windowNumber: 1,
        documentType: 'E_ARSIV',
      }),
    ).rejects.toThrow(/FOLIO_WINDOW_ALREADY_INVOICED/);

    // Missing window rejects FOLIO_WINDOW_NOT_FOUND
    await expect(
      opsRepo.issueFolioInvoice(tenantId, {
        reservationId: created.reservation_id,
        windowNumber: 7,
        documentType: 'E_ARSIV',
      }),
    ).rejects.toThrow(/FOLIO_WINDOW_NOT_FOUND/);

    // Direct SQL duplicate active invoice on same (tenant_id, folio_window_id, seller_vkn_id) rejected by unique index
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.e_document_invoice (
             invoice_id, tenant_id, folio_window_id, seller_vkn_id,
             document_type, fiscal_document_ts, business_date,
             already_sent_to_gib, refund_workflow_state, panoptesh_ext_ref_uid, logo_sync_status
           ) VALUES (
             gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
             'E_ARSIV', NOW(), DATE '2026-07-02',
             false, 'NONE', gen_random_uuid(), 'QUEUED'
           )`,
          [tenantId, invoice.folio_window_id, hotelVknId],
        );
      }),
    ).rejects.toThrow(/uq_e_document_invoice_active_window_vkn/);

    // Verify folio_window.e_document_invoice_id stamped and deterministic outbox key created
    const winAndOutbox = await driver.withTenantTransaction(tenantId, async (client) => {
      const fw = await client.query<{ e_document_invoice_id: string | null }>(
        `SELECT e_document_invoice_id::text FROM public.folio_window WHERE tenant_id = $1::uuid AND folio_window_id = $2::uuid`,
        [tenantId, invoice.folio_window_id],
      );
      const ob = await client.query<{ idempotency_key: string }>(
        `SELECT idempotency_key FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'LOGO_SALES_INVOICE'`,
        [tenantId],
      );
      return { winInvId: fw.rows[0]?.e_document_invoice_id, outboxKey: ob.rows[0]?.idempotency_key };
    });
    expect(winAndOutbox.winInvId).toBe(invoice.invoice_id);
    expect(winAndOutbox.outboxKey).toBe(
      `logo_invoice:${tenantId}:${invoice.folio_window_id}:${hotelVknId}`,
    );
  });

  it('3. O-P0-1: LOGO_REST mahsup dispatches via HttpLogoRestApiClient.pushGlMahsupVoucher with per-VKN firmNr/periodNr, query-before-post, and UNCERTAIN_DELIVERY on timeout', async () => {
    const capturedCfgs: HttpLogoRestApiClientConfig[] = [];
    const callOrder: string[] = [];
    const postedMahsupPayloads: Array<{ endpoint: string; payload: Record<string, unknown> }> = [];

    // 3a. Dispatch the 2026-07-02 mahsup outbox row with per-VKN firmNr='007', periodNr='02'
    const res1 = await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
      targetSystems: ['LOGO_REST'],
      ignoreNextRetryAt: true,
      logoClientFactory: (cfg): LogoApiClient => {
        capturedCfgs.push(cfg);
        return {
          async getVoucherByDocNumber(docNumber): Promise<LogoRestVoucherResponse | null> {
            callOrder.push(`GET:${docNumber}`);
            return null;
          },
          async postVoucher(endpoint, payload): Promise<LogoRestVoucherResponse> {
            callOrder.push(`POST:${endpoint}`);
            postedMahsupPayloads.push({ endpoint, payload });
            return { logicalRef: 77001, docNumber: String(payload['DOC_NUMBER'] ?? ''), status: 'CREATED' };
          },
        };
      },
    });

    expect(res1.ackConfirmed).toBe(1);
    expect(capturedCfgs).toHaveLength(1);
    expect(capturedCfgs[0]!.firmNr).toBe('007');
    expect(capturedCfgs[0]!.periodNr).toBe('02');
    expect(callOrder[0]).toMatch(/^GET:/);
    expect(callOrder[1]).toBe('POST:/api/v1/glVouchers');
    expect(postedMahsupPayloads).toHaveLength(1);
    expect(postedMahsupPayloads[0]!.payload['TYPE']).toBe(1);
    expect(postedMahsupPayloads[0]!.payload['voucherType']).toBeUndefined();
    expect(postedMahsupPayloads[0]!.payload['DOC_TRACK_NR']).toBe(
      postedMahsupPayloads[0]!.payload['DOC_NUMBER'],
    );

    // 3b. Enqueue a LOGO_REST_GL row and simulate network AbortError timeout -> must transition to UNCERTAIN_DELIVERY
    const timeoutOutboxId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_REST_GL', $4, $5::jsonb, 'PENDING'
         )`,
        [
          timeoutOutboxId,
          tenantId,
          hotelVknId,
          `logo_gl_timeout:${timeoutOutboxId}`,
          JSON.stringify({
            businessDate: '2026-07-02',
            lines: [
              { GL_ACCOUNT: '100.01.001', DEBIT: '500.00', CREDIT: '0.00', DESCRIPTION: 'Cash DR' },
              { GL_ACCOUNT: '120.01.001', DEBIT: '0.00', CREDIT: '500.00', DESCRIPTION: 'AR CR' },
            ],
          }),
        ],
      );
    });

    const timeoutDispatch = await hubRepo.dispatchStatutoryOutboxBatch(tenantId, {
      targetSystems: ['LOGO_REST_GL'],
      ignoreNextRetryAt: true,
      logoClientFactory: (): LogoApiClient => ({
        async getVoucherByDocNumber() {
          return null;
        },
        async postVoucher() {
          const err = new Error('The operation was aborted due to timeout');
          err.name = 'AbortError';
          throw err;
        },
      }),
    });

    expect(timeoutDispatch.items[0]?.deliveryStatus).toBe('UNCERTAIN_DELIVERY');
    const persistedStatus = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ delivery_status: string }>(
        `SELECT delivery_status FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantId, timeoutOutboxId],
      );
      return r.rows[0]?.delivery_status;
    });
    expect(persistedStatus).toBe('UNCERTAIN_DELIVERY');
  });

  it('4. N-P1-3 & O-P2-12: normalizePanopteshDocNumber produces collision-free non-zero 16-char NUMBER values', () => {
    const doc1 = normalizePanopteshDocNumber('INV-2026-0001');
    const doc2 = normalizePanopteshDocNumber('INV-2026-0002');
    expect(doc1).toHaveLength(32);
    expect(doc2).toHaveLength(32);
    expect(doc1).not.toBe(doc2);
    expect(doc1.slice(0, 16)).not.toBe('0000000000000000');
    expect(doc2.slice(0, 16)).not.toBe('0000000000000000');
    expect(doc1.slice(0, 16)).not.toBe(doc2.slice(0, 16));

    // Canonical UUID preserves exact 32 lowercase hex chars
    const uuid = 'A1B2C3D4-E5F6-4789-ABCD-0123456789EF';
    expect(normalizePanopteshDocNumber(uuid)).toBe('a1b2c3d4e5f64789abcd0123456789ef');
  });

  it('5. O-P1-12, O-P2-10 & N-P2-4: Clinic VKN fail-closed, D8 tender GL prefix check, HOA e-Defter lock & revision triggers', async () => {
    // 5a. O-P1-12: Clinic 13/l service without any clinic VKN rejects CLINIC_SELLER_VKN_REQUIRED
    const created2 = await resRepo.createReservation(tenantId, {
      guest: {
        firstName: 'Hans',
        lastName: 'Mueller',
        citizenshipCountry: 'DE',
        tcknOrPassport: 'C99112233',
        birthDate: '1982-03-10',
        gender: 'M',
      },
      unitId: unit2Id,
      arrivalDate: '2026-07-03',
      departureDate: '2026-07-05',
      adultCount: 1,
      boardBasisCode: 'RO',
      agreedTotalTry: 8000.0,
    });
    await resRepo.transitionReservationStatus(tenantId, created2.reservation_id, 'CHECKED_IN', {
      tcknOrPassport: 'C99112233',
      citizenshipCountry: 'DE',
      birthDate: '1982-03-10',
      gender: 'M',
    });

    await spaRepo.signSpaHealthIntakeClearance(tenantId, {
      guestProfileId: created2.primary_profile_id,
      contraindicationFlags: 'NONE',
      thermalClearanceStatus: 'CLEARED',
      kvkkSigned: true,
    });

    await expect(
      spaRepo.bookSpaAppointmentAtomic(tenantId, {
        guestProfileId: created2.primary_profile_id,
        cabinId: cabinNoVknId,
        durationMinutes: 45,
        grossAmountTry: '4500.00',
        appointmentStartTs: '2026-07-03T11:00:00.000Z',
        reservationId: created2.reservation_id,
        folioWindowNumber: 3,
        healthTourism13lContext: {
          citizenship: 'DE',
          foreignPassportNumber: 'C99112233',
          hasPassportBioScan: true,
          hasEntryStampOrETicket: true,
          daysInTurkeyLast12Months: 5,
          isMinistryLicensedPremises: true,
          serviceClassification: 'MEDICAL_FTR_CURE',
          ftrDoctorPrescriptionId: 'RX-1601',
          hasSignedClinicalCureLogs: true,
          hasFxPaymentProof: true,
          folioWindowNumber: 3,
          hasMedicalDirectorSignOff: true,
          hasIncomeAuditorSignOff: true,
        },
      }),
    ).rejects.toThrow(/CLINIC_SELLER_VKN_REQUIRED/);

    // 5b. O-P2-10: folio_tender_gl_account rejects CASH -> 102.01.001, accepts CASH -> 100.01.001
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.folio_tender_gl_account (
             tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
           ) VALUES ($1::uuid, 'CASH_BAD', 'CASH', '102.01.001', true)`,
          [tenantId],
        );
      }),
    ).rejects.toThrow(/chk_folio_tender_gl_account_d8_prefix/);

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.folio_tender_gl_account (
           tenant_id, tender_code, tender_kind, logo_gl_account_code, is_active
         ) VALUES
           ($1::uuid, 'CASH_TRY', 'CASH', '100.01.001', true),
           ($1::uuid, 'CARD_POS', 'CARD', '108.01.001', true),
           ($1::uuid, 'WIRE_TRY', 'BANK_TRANSFER', '102.01.001', true)`,
        [tenantId],
      );
    });

    // 5c. N-P2-4: hoa_gl_journal_entry rejects write <= e_defter_locked_until ('2026-06-30')
    const lockedBatchId = crypto.randomUUID();
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.hoa_gl_journal_entry (
             tenant_id, journal_batch_id, seller_vkn_id, business_date,
             gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description
           ) VALUES
             ($1::uuid, $2::uuid, $3::uuid, DATE '2026-06-30', '102.01.001', 'D', 1000.00, 0.00, 'Locked HOA DR'),
             ($1::uuid, $2::uuid, $3::uuid, DATE '2026-06-30', '120.03.001', 'C', 0.00, 1000.00, 'Locked HOA CR')`,
          [tenantId, lockedBatchId, hoaVknId],
        );
      }),
    ).rejects.toThrow(/E_DEFTER_PERIOD_LOCKED/);

    // Open date (> 2026-06-30) succeeds
    const openBatchId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.hoa_gl_journal_entry (
           tenant_id, journal_batch_id, seller_vkn_id, business_date,
           gl_account_code, entry_direction, debit_amount_try, credit_amount_try, description
         ) VALUES
           ($1::uuid, $2::uuid, $3::uuid, DATE '2026-07-01', '102.01.001', 'D', 1000.00, 0.00, 'Open HOA DR'),
           ($1::uuid, $2::uuid, $3::uuid, DATE '2026-07-01', '120.03.001', 'C', 0.00, 1000.00, 'Open HOA CR')`,
        [tenantId, openBatchId, hoaVknId],
      );
    });

    // 5d. N-P2-4: Missing revision triggers attached on folio_revenue_gl_account & board_basis_tax_component
    const trigRes = await driver.query<{ table_name: string; trigger_name: string }>(
      `SELECT c.relname AS table_name, t.tgname AS trigger_name
         FROM pg_trigger t
         JOIN pg_class c ON c.oid = t.tgrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND NOT t.tgisinternal
          AND c.relname IN ('folio_revenue_gl_account', 'board_basis_tax_component')
          AND t.tgname IN ('trg_tenant_rev_ins', 'trg_tenant_rev_upd', 'trg_tenant_rev_del')
        ORDER BY c.relname, t.tgname`,
    );
    expect(trigRes.rows).toHaveLength(6);
  });
});
