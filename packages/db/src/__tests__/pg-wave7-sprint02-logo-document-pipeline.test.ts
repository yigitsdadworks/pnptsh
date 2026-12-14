import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type {
  HttpLogoRestApiClientConfig,
  LogoApiClient,
  LogoRestVoucherResponse,
} from '@panoptesh/connector-logo-rest';
import {
  CoreFolioAndNightAuditRepository,
  CorePmsOperationsRepository,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

interface RecordedLogoStub {
  readonly client: LogoApiClient;
  readonly getCalls: Array<{ docNumber: string; resource?: string }>;
  readonly postCalls: Array<{ endpoint: string; payload: Record<string, unknown> }>;
  nextExistingRef: number | null;
  nextPostRef: number;
}

function createRecordingLogoStub(initialPostRef = 9001): RecordedLogoStub {
  const state: RecordedLogoStub = {
    getCalls: [],
    postCalls: [],
    nextExistingRef: null,
    nextPostRef: initialPostRef,
    client: {
      async getVoucherByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null> {
        state.getCalls.push({ docNumber, resource: 'glVouchers' });
        if (state.nextExistingRef !== null) {
          return { logicalRef: state.nextExistingRef, docNumber, status: 'FOUND_EXISTING' };
        }
        return null;
      },
      async getSalesInvoiceByDocNumber(docNumber: string): Promise<LogoRestVoucherResponse | null> {
        state.getCalls.push({ docNumber, resource: 'salesInvoices' });
        if (state.nextExistingRef !== null) {
          return { logicalRef: state.nextExistingRef, docNumber, status: 'FOUND_EXISTING' };
        }
        return null;
      },
      async queryByDocTrackNr(
        docTrackNr: string,
        resource?: 'glVouchers' | 'salesInvoices',
      ): Promise<LogoRestVoucherResponse | null> {
        state.getCalls.push({ docNumber: docTrackNr, resource: resource ?? 'glVouchers' });
        if (state.nextExistingRef !== null) {
          return { logicalRef: state.nextExistingRef, docNumber: docTrackNr, status: 'FOUND_EXISTING' };
        }
        return null;
      },
      async postVoucher(
        endpoint: string,
        payload: Record<string, unknown>,
      ): Promise<LogoRestVoucherResponse> {
        state.postCalls.push({ endpoint, payload });
        const ref = state.nextPostRef;
        state.nextPostRef += 1;
        return {
          logicalRef: ref,
          docNumber: String(payload['DOC_NUMBER'] ?? ''),
          status: 'CREATED',
        };
      },
    },
  };
  return state;
}

async function seedTenantWithTwoReservations(driver: PostgresPoolSqlDriver): Promise<{
  readonly tenantId: string;
  readonly vknId: string;
  readonly reservationId1: string;
  readonly reservationId2: string;
  readonly windowId1: string;
  readonly windowId2: string;
  readonly staffUserId: string;
  readonly businessDate: string;
}> {
  const tenantId = crypto.randomUUID();
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-07-15';
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId1 = crypto.randomUUID();
  const unitId2 = crypto.randomUUID();
  const profileId1 = crypto.randomUUID();
  const profileId2 = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const reservationId1 = crypto.randomUUID();
  const reservationId2 = crypto.randomUUID();
  const windowId1 = crypto.randomUUID();
  const windowId2 = crypto.randomUUID();

  await driver.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, $3, $4::date)`,
      [tenantId, `W702_${suf}`, `Wave7 Sprint02 Resort ${suf}`, businessDate],
    );
    await client.query(
      `INSERT INTO public.legal_entity_vkn
         (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
       VALUES ($1::uuid, $2::uuid, $3, 'Wave7 Sprint02 Hospitality AS', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
      [vknId, tenantId, `72${String(crypto.randomInt(10_000_000, 99_999_999))}`],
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
      `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
       VALUES ($1::uuid, $2::uuid, $3, 'Sprint02 Wing', 'HOTEL_WING')`,
      [blockId, tenantId, `B72_${suf}`],
    );
    await client.query(
      `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
       VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 3, 2)`,
      [categoryId, tenantId, `C72_${suf}`],
    );
    await client.query(
      `INSERT INTO public.physical_unit
         (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
       VALUES ($1::uuid, $3::uuid, '201', $4::uuid, 2, 'SEC-2', $5::uuid, 'OCCUPIED', 'INSPECTED'),
              ($2::uuid, $3::uuid, '202', $4::uuid, 2, 'SEC-2', $5::uuid, 'OCCUPIED', 'INSPECTED')`,
      [unitId1, unitId2, tenantId, blockId, categoryId],
    );
    await client.query(
      `INSERT INTO public.golden_profile
         (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
       VALUES ($1::uuid, $3::uuid, 'TR', 'Deniz', 'Arslan', '10000000146', 'K', '1991-04-10'),
              ($2::uuid, $3::uuid, 'TR', 'Mert', 'Yildiz', '10000000234', 'E', '1988-09-22')`,
      [profileId1, profileId2, tenantId],
    );
    await client.query(
      `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
       VALUES ($1::uuid, $2::uuid, $3, 'Finance Auditor', 'FINANCE_CONTROLLER', 10, 5000.00)`,
      [staffUserId, tenantId, `fin_auditor_${suf}`],
    );
    await client.query(
      `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
       VALUES ($1::uuid, $2::uuid, $3, 'Half Board')`,
      [packageId, tenantId, `PK72_${suf}`],
    );
    await client.query(
      `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
       VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
      [cancelPolicyId, tenantId, `PL72_${suf}`],
    );
    await client.query(
      `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
       VALUES ($1::uuid, $2::uuid, $3, 'BAR 02', $4::uuid, $5::uuid)`,
      [ratePlanId, tenantId, `RP72_${suf}`, packageId, cancelPolicyId],
    );
    await client.query(
      `INSERT INTO public.statutory_tax_rate_schedule
         (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
       VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2026-01-01'::date, NULL),
              ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2026-05-01'::date, '2027-12-31'::date)`,
      [tenantId],
    );
    await client.query(
      `INSERT INTO public.reservation_master
         (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
          rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
          agreed_total_try, agreed_nightly_breakdown_jsonb)
       VALUES ($1::uuid, $3::uuid, $4, $5::uuid, $6::uuid, $7::uuid, $8::uuid, 'DIRECT', $9::date, '2026-07-17'::date, 'CHECKED_IN', 11100.00, '{}'::jsonb),
              ($2::uuid, $3::uuid, $10, $11::uuid, $6::uuid, $12::uuid, $8::uuid, 'DIRECT', $9::date, '2026-07-17'::date, 'CHECKED_IN', 11100.00, '{}'::jsonb)`,
      [
        reservationId1,
        reservationId2,
        tenantId,
        `W702-1-${suf}`,
        profileId1,
        categoryId,
        unitId1,
        ratePlanId,
        businessDate,
        `W702-2-${suf}`,
        profileId2,
        unitId2,
      ],
    );
    await client.query(
      `INSERT INTO public.folio_window
         (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, payer_profile_id, seller_vkn_id, window_status)
       VALUES ($1::uuid, $3::uuid, $4::uuid, 1, 'ACCOMMODATION', $6::uuid, $8::uuid, 'OPEN'),
              ($2::uuid, $3::uuid, $5::uuid, 1, 'ACCOMMODATION', $7::uuid, $8::uuid, 'OPEN')`,
      [windowId1, windowId2, tenantId, reservationId1, reservationId2, profileId1, profileId2, vknId],
    );
    await client.query(
      `INSERT INTO public.logo_service_card_map (tenant_id, trx_code, logo_service_code, is_active)
       VALUES ($1::uuid, 'ROOM_CHARGE', 'SRV_ROOM_ACCOM', TRUE),
              ($1::uuid, 'ROOM_CHG', 'SRV_ROOM_ACCOM', TRUE)`,
      [tenantId],
    );
    await client.query(
      `INSERT INTO public.folio_revenue_gl_account (
         tenant_id, mapping_scope, mapping_key, usali_schedule_code,
         logo_gl_account_code, tax_category_hint, apply_accommodation_tax, is_active
       ) VALUES
         ($1::uuid, 'TRX_CODE', 'ROOM_CHARGE', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
         ($1::uuid, 'TRX_CODE', 'ROOM_CHG', 'ROOMS', '600.01.001', 'ROOM', TRUE, TRUE),
         ($1::uuid, 'TRX_CODE', '*', 'FNB', '600.02.001', 'FNB', FALSE, TRUE)
       ON CONFLICT (tenant_id, mapping_scope, mapping_key) DO NOTHING`,
      [tenantId],
    );
  });

  return {
    tenantId,
    vknId,
    reservationId1,
    reservationId2,
    windowId1,
    windowId2,
    staffUserId,
    businessDate,
  };
}

describe('Wave-7 Sprint 02: Logo Sole-Issuer Document Pipeline (Real PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const opsRepo = new CorePmsOperationsRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const hubRepo = new ExternalIntegrationHubRepository(driver);
  const createdTenantIds: string[] = [];

  const envSnapshot: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'PANOPTESH_LOGO_RETAIL_ARP_CODE',
    'PANOPTESH_LOGO_USERNAME',
    'PANOPTESH_LOGO_PASSWORD',
    'PANOPTESH_LOGO_FIRM_NR',
    'PANOPTES_LOGO_REST_URL',
    'PANOPTESH_LOGO_EADISYON_PATH',
  ];

  beforeAll(() => {
    for (const k of ENV_KEYS) {
      envSnapshot[k] = process.env[k];
    }
    process.env['PANOPTESH_LOGO_RETAIL_ARP_CODE'] = '120.01.RETAIL';
    process.env['PANOPTESH_LOGO_USERNAME'] = 'logo_api_user';
    process.env['PANOPTESH_LOGO_PASSWORD'] = 'logo_api_pass';
    process.env['PANOPTESH_LOGO_FIRM_NR'] = '001';
    process.env['PANOPTES_LOGO_REST_URL'] = 'https://logo-erp.example.test';
    delete process.env['PANOPTESH_LOGO_EADISYON_PATH'];
  });

  afterAll(async () => {
    for (const k of ENV_KEYS) {
      if (envSnapshot[k] === undefined) {
        delete process.env[k];
      } else {
        process.env[k] = envSnapshot[k];
      }
    }
    await driver.close();
  });

  it('1. issueFolioInvoice (E_ARSIV) stores NULL legal identity, QUEUED status, and LOGO_INV outbox only', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    const inv = await opsRepo.issueFolioInvoice(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });

    expect(inv.gib_invoice_number).toBeNull();
    expect(inv.gib_ettn_uuid).toBeNull();
    expect(inv.logo_sync_status).toBe('QUEUED');
    expect(inv.already_sent_to_gib).toBe(false);

    const outboxCheck = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const logoRows = await client.query<{
        target_system: string;
        idempotency_key: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT target_system, idempotency_key, payload_jsonb
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [fx.tenantId, `LOGO_INV:${inv.invoice_id}`],
      );
      const gibRows = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND target_system LIKE 'GIB%'`,
        [fx.tenantId],
      );
      return { logoRows: logoRows.rows, gibCount: gibRows.rows[0]?.cnt ?? 0 };
    });

    expect(outboxCheck.logoRows).toHaveLength(1);
    expect(outboxCheck.logoRows[0]!.target_system).toBe('LOGO_SALES_INVOICE');
    expect(outboxCheck.logoRows[0]!.payload_jsonb).toEqual({ invoiceId: inv.invoice_id });
    expect(outboxCheck.gibCount).toBe(0);
  });

  it('2. two concurrent issueFolioInvoice calls on different reservations both succeed (no COUNT(*)+1 race)', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    // Warm up two pool connections so both transactions execute concurrently
    await Promise.all([driver.query('SELECT pg_sleep(0.02)'), driver.query('SELECT pg_sleep(0.02)')]);

    const [inv1, inv2] = await Promise.all([
      opsRepo.issueFolioInvoice(fx.tenantId, {
        reservationId: fx.reservationId1,
        windowNumber: 1,
        documentType: 'E_ARSIV',
      }),
      opsRepo.issueFolioInvoice(fx.tenantId, {
        reservationId: fx.reservationId2,
        windowNumber: 1,
        documentType: 'E_ARSIV',
      }),
    ]);

    expect(inv1.invoice_id).not.toBe(inv2.invoice_id);
    expect(inv1.gib_invoice_number).toBeNull();
    expect(inv2.gib_invoice_number).toBeNull();
    expect(inv1.logo_sync_status).toBe('QUEUED');
    expect(inv2.logo_sync_status).toBe('QUEUED');
  });

  it('3 & 4. line selection excludes payments, locks D1 tax math (10% KDV / 1% KV), sets SENT_TO_LOGO, and query-before-post prevents duplicate POST', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    // Post room charge of gross 11,100.00 at KDV 10% / KV 1% -> net 10,000.00, KDV 1,000.00, KV 100.00
    await folioRepo.postFolioCharge(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      trxCode: 'ROOM_CHARGE',
      grossAmountTry: '11100.00',
      description: 'Thermal Suite 1 Night',
    });
    // Post a payment on the same window — MUST NOT appear as an invoice line
    await folioRepo.postFolioPayment(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      tenderCode: 'CREDIT_CARD',
      amountTry: '11100.00',
      postedByUserId: fx.staffUserId,
      description: 'Card Checkout Settlement',
    });

    const inv = await opsRepo.issueFolioInvoice(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });

    const stub = createRecordingLogoStub(7701);
    const factory = (_cfg: HttpLogoRestApiClientConfig): LogoApiClient => stub.client;

    const batch1 = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      logoClientFactory: factory,
      ignoreNextRetryAt: true,
    });

    expect(batch1.ackConfirmed).toBe(1);
    expect(stub.postCalls).toHaveLength(1);
    expect(stub.postCalls[0]!.endpoint).toBe('/api/v1/salesInvoices');

    const sentPayload = stub.postCalls[0]!.payload;
    const sentItems = (sentPayload['TRANSACTIONS'] as { items: Array<Record<string, unknown>> }).items;
    expect(sentItems).toHaveLength(1);
    expect(sentItems[0]!['MASTER_CODE']).toBe('SRV_ROOM_ACCOM');
    expect(sentItems[0]!['PRICE']).toBe('10000.00');
    expect(sentItems[0]!['TOTAL']).toBe('10000.00');
    expect(sentItems[0]!['VAT_RATE']).toBe(10);
    expect(sentItems[0]!['VAT_AMOUNT']).toBe('1000.00');
    expect(sentItems[0]!['ADD_TAX_RATE']).toBe(1);
    expect(sentItems[0]!['ADD_TAX_AMOUNT']).toBe('100.00');

    const invAfterDispatch = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{
        logo_sync_status: string;
        logo_logical_ref: number | null;
        already_sent_to_gib: boolean;
      }>(
        `SELECT logo_sync_status, logo_logical_ref, already_sent_to_gib
         FROM public.e_document_invoice
         WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [fx.tenantId, inv.invoice_id],
      );
      return r.rows[0]!;
    });

    expect(invAfterDispatch.logo_sync_status).toBe('SENT_TO_LOGO');
    expect(invAfterDispatch.logo_logical_ref).toBe(7701);
    expect(invAfterDispatch.already_sent_to_gib).toBe(false);

    // Case 4: Query before post — reset to QUEUED, requeue outbox, stub returns existing ref -> no second POST
    const outboxId = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.e_document_invoice
            SET logo_sync_status = 'QUEUED', logo_logical_ref = NULL
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [fx.tenantId, inv.invoice_id],
      );
      const ob = await client.query<{ outbox_id: string }>(
        `SELECT outbox_id::text FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [fx.tenantId, `LOGO_INV:${inv.invoice_id}`],
      );
      return ob.rows[0]!.outbox_id;
    });
    await hubRepo.requeueOutboxItem(fx.tenantId, outboxId);

    stub.nextExistingRef = 7701;
    const batch2 = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      logoClientFactory: factory,
      ignoreNextRetryAt: true,
    });
    expect(batch2.ackConfirmed).toBe(1);
    expect(stub.postCalls).toHaveLength(1); // POST count unchanged!
  });

  it('5. unmapped service card sends outbox row to DEAD_LETTER with LOGO_SERVICE_CARD_NOT_MAPPED and no POST', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    // Post a receivable charge with an unmapped trx_code
    await folioRepo.postFolioCharge(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      trxCode: 'UNMAPPED_SPA_X',
      grossAmountTry: '600.00',
      description: 'Unmapped Spa Charge',
    });

    await opsRepo.issueFolioInvoice(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });

    const stub = createRecordingLogoStub(8801);
    const batch = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
      targetSystems: ['LOGO_SALES_INVOICE'],
      logoClientFactory: () => stub.client,
      ignoreNextRetryAt: true,
    });

    expect(batch.deadLetter).toBe(1);
    expect(batch.items[0]!.deliveryStatus).toBe('DEAD_LETTER');
    expect(batch.items[0]!.errorDetail).toContain('LOGO_SERVICE_CARD_NOT_MAPPED:UNMAPPED_SPA_X');
    expect(stub.postCalls).toHaveLength(0);
  });

  it('6 & 7. recordLogoDocumentStatus validations, ISSUED transition, and DB CHECK 23514 guard', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    const inv = await opsRepo.issueFolioInvoice(fx.tenantId, {
      reservationId: fx.reservationId1,
      windowNumber: 1,
      documentType: 'E_ARSIV',
    });

    // Empty evidence -> LOGO_STATUS_EVIDENCE_REQUIRED
    await expect(
      hubRepo.recordLogoDocumentStatus(fx.tenantId, inv.invoice_id, {
        status: 'REJECTED',
        evidenceRef: '  ',
        actorId: fx.staffUserId,
      }),
    ).rejects.toThrow(/LOGO_STATUS_EVIDENCE_REQUIRED/);

    // Case 7: Direct UPDATE SET logo_sync_status = 'ISSUED' without GIB identity -> SQLSTATE 23514
    let caughtSqlState: string | undefined;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `UPDATE public.e_document_invoice
              SET logo_sync_status = 'ISSUED'
            WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
          [fx.tenantId, inv.invoice_id],
        );
      });
    } catch (err: unknown) {
      caughtSqlState = (err as { code?: string })?.code;
    }
    expect(caughtSqlState).toBe('23514');

    // ISSUED from REJECTED -> LOGO_DOCUMENT_NOT_SENT (QUEUED -> ISSUED is allowed per P0-15)
    await hubRepo.recordLogoDocumentStatus(fx.tenantId, inv.invoice_id, {
      status: 'REJECTED',
      evidenceRef: 'Temp reject to verify guard',
      actorId: fx.staffUserId,
    });
    await expect(
      hubRepo.recordLogoDocumentStatus(fx.tenantId, inv.invoice_id, {
        status: 'ISSUED',
        gibInvoiceNumber: 'EAR2026000000123',
        gibEttnUuid: crypto.randomUUID(),
        evidenceRef: 'Logo portal receipt #1',
        actorId: fx.staffUserId,
      }),
    ).rejects.toThrow(/LOGO_DOCUMENT_NOT_SENT/);

    // Move row to SENT_TO_LOGO to test ISSUED validations
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.e_document_invoice
            SET logo_sync_status = 'SENT_TO_LOGO', logo_logical_ref = 5555
          WHERE tenant_id = $1::uuid AND invoice_id = $2::uuid`,
        [fx.tenantId, inv.invoice_id],
      );
    });

    // Invalid GİB number -> LOGO_GIB_INVOICE_NUMBER_INVALID
    await expect(
      hubRepo.recordLogoDocumentStatus(fx.tenantId, inv.invoice_id, {
        status: 'ISSUED',
        gibInvoiceNumber: 'BAD-NO-123',
        gibEttnUuid: crypto.randomUUID(),
        evidenceRef: 'Logo portal receipt #2',
        actorId: fx.staffUserId,
      }),
    ).rejects.toThrow(/LOGO_GIB_INVOICE_NUMBER_INVALID/);

    // Valid ISSUED -> ISSUED + already_sent_to_gib = true
    const ettn = crypto.randomUUID();
    const issued = await hubRepo.recordLogoDocumentStatus(fx.tenantId, inv.invoice_id, {
      status: 'ISSUED',
      gibInvoiceNumber: 'EAR2026000000123',
      gibEttnUuid: ettn,
      evidenceRef: 'Logo e-Arsiv portal onay #99412',
      actorId: fx.staffUserId,
    });
    expect(issued.logo_sync_status).toBe('ISSUED');
    expect(issued.already_sent_to_gib).toBe(true);
    expect(issued.gib_invoice_number).toBe('EAR2026000000123');
    expect(issued.gib_ettn_uuid).toBe(ettn);
  });

  it('8. manually inserted GIB_EFATURA outbox row goes to DEAD_LETTER with GIB_DIRECT_ISSUANCE_RETIRED and no stub call', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    const outboxId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'GIB_EFATURA', $4, $5::jsonb, 'PENDING'
         )`,
        [outboxId, fx.tenantId, fx.vknId, `LEGACY_GIB:${outboxId}`, JSON.stringify({ invoiceId: crypto.randomUUID() })],
      );
    });

    const stub = createRecordingLogoStub(9100);
    const batch = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
      targetSystems: ['GIB_EFATURA'],
      logoClientFactory: () => stub.client,
      ignoreNextRetryAt: true,
    });

    expect(batch.deadLetter).toBe(1);
    expect(batch.items[0]!.deliveryStatus).toBe('DEAD_LETTER');
    expect(batch.items[0]!.errorDetail).toBe('GIB_DIRECT_ISSUANCE_RETIRED');
    expect(stub.getCalls).toHaveLength(0);
    expect(stub.postCalls).toHaveLength(0);
  });

  it('9. LOGO_EADISYON with PANOPTESH_LOGO_EADISYON_PATH unset transitions to PENDING_TRANSPORT', async () => {
    const fx = await seedTenantWithTwoReservations(driver);
    createdTenantIds.push(fx.tenantId);

    delete process.env['PANOPTESH_LOGO_EADISYON_PATH'];
    const outboxId = crypto.randomUUID();
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.integration_transactional_outbox (
           outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
           payload_jsonb, delivery_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'LOGO_EADISYON', $4, $5::jsonb, 'PENDING'
         )`,
        [
          outboxId,
          fx.tenantId,
          fx.vknId,
          `LOGO_ADS:CHK-${outboxId.slice(0, 8)}`,
          JSON.stringify({
            checkId: `CHK-${outboxId.slice(0, 8)}`,
            businessDate: fx.businessDate,
            tableNumber: 'T-12',
            lines: [
              {
                itemName: 'Izgara Levrek',
                quantity: 1,
                unitPriceTry: '450.00',
                kdvRatePct: 10,
                netAmountTry: '409.09',
                kdvAmountTry: '40.91',
              },
            ],
          }),
        ],
      );
    });

    const stub = createRecordingLogoStub(9200);
    const batch = await hubRepo.dispatchStatutoryOutboxBatch(fx.tenantId, {
      targetSystems: ['LOGO_EADISYON'],
      logoClientFactory: () => stub.client,
      ignoreNextRetryAt: true,
    });

    expect(batch.pendingExternalTransport).toBe(1);
    expect(batch.items[0]!.deliveryStatus).toBe('PENDING_TRANSPORT');
    expect(stub.postCalls).toHaveLength(0);
  });
});
