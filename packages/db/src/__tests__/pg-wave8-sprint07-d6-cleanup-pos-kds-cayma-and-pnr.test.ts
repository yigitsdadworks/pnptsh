/**
 * Wave-8 Sprint 07 — Live PostgreSQL 17.11 Integration Tests (Zero Mocks)
 *
 * Covers:
 * - P0-17: D6 Fake/Seeded Fallback Eradication — production repositories fail closed on
 *   unprovisioned tenant / missing legal entity / missing cari instead of fabricating
 *   'Panoptes Hospitality A.S.', 'Bolu VD', 'GRP-DIRECT', '9990001111', or 'Panoptes Campus'.
 * - P1-19 & P1-20: PosAndKdsScreens dynamic PLU categories, >4 seats & >4-way split,
 *   >3 KDS courses (APPETIZER, SOUP_SALAD, BEVERAGE, COURSE_7), and server-timestamp SLA
 *   computed strictly from `serverNowIso` (zero browser Date.now()).
 * - P1-21: executeCaymaRescissionTx / exerciseCaymaAndClawback reconciles settled cash/wire
 *   payments (`hoa_aidat_payment_journal`), paid senets (`PAID_SETTLED`), and contract
 *   downpayments, records `ts_refund_payable` with 14-day statutory return deadline under
 *   Law 6502 Art. 50, and enqueues a balanced `LOGO_REST_GL` outbox reversal when refund > 0.
 * - Opus Audit-8 Guest Login Hardening: high-entropy `crypto.randomBytes` PNR generation
 *   (no timestamp prefix) + per-IP & per-surname rate limiting blocking PNR spraying across
 *   distinct booking codes against the same surname.
 */

import crypto from 'node:crypto';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { h, renderToHtml } from '@panoptesh/ui';
import {
  CoreFolioAndNightAuditRepository,
  CorePmsOperationsRepository,
  LivePostgresWriteThroughAdapter,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  TimeshareHoaRepository,
  loadPosKdsCanonicalStateAsync,
  toDeterministicUuid,
} from '../index.js';
import {
  TouchPosTerminalScreen,
  CoursePacedKdsScreen,
} from '../../../../apps/pos-kds-terminal/src/screens/PosAndKdsScreens.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

async function httpJsonRequest(
  baseUrl: string,
  reqPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Record<string, unknown> }> {
  const url = new URL(reqPath, baseUrl);
  const payload = options.body ? JSON.stringify(options.body) : undefined;
  return new Promise((resolve, reject) => {
    const req = http.request(
      url,
      {
        method: options.method ?? 'GET',
        headers: {
          ...(payload
            ? {
                'content-type': 'application/json',
                'content-length': String(Buffer.byteLength(payload)),
              }
            : {}),
          ...(options.headers ?? {}),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed: Record<string, unknown> = {};
          try {
            parsed = JSON.parse(text) as Record<string, unknown>;
          } catch {
            parsed = { raw: text };
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body: parsed });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

describe('Wave-8 Sprint 07 — P0-17 D6 Cleanup, P1-19/20 POS/KDS, P1-21 Cayma Refund, Opus PNR Hardening', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 6 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const pmsRepo = new CorePmsOperationsRepository(driver);
  const timeshareRepo = new TimeshareHoaRepository(driver);
  const writeThrough = new LivePostgresWriteThroughAdapter(driver);

  const createdTenantIds: string[] = [];
  let superAppServer: Server | null = null;
  let superAppBaseUrl = '';

  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] ||
      'wave7-gate-test-key-not-a-secret-000000000000';
  });

  afterAll(async () => {
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer!.close(() => resolve()));
      superAppServer = null;
    }
    for (const tid of createdTenantIds) {
      try {
        await driver.withTenantTransaction(tid, async (client) => {
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
            tid,
          ]);
        });
      } catch {
        // best-effort cleanup
      }
    }
    if (prevBlindKey === undefined) {
      delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    } else {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    }
    await driver.close();
  });

  async function provisionCleanTenant(opts?: {
    withVkn?: boolean;
    withStaff?: boolean;
    withUnit?: boolean;
  }): Promise<{
    tenantId: string;
    vknId: string | null;
    staffUserId: string | null;
    unitId: string | null;
    categoryId: string | null;
    profileId: string | null;
  }> {
    const tenantId = crypto.randomUUID();
    createdTenantIds.push(tenantId);
    const suffix = tenantId.replace(/-/g, '').slice(0, 8).toUpperCase();
    const withVkn = opts?.withVkn ?? true;
    const withStaff = opts?.withStaff ?? true;
    const withUnit = opts?.withUnit ?? true;

    let vknId: string | null = null;
    let staffUserId: string | null = null;
    let unitId: string | null = null;
    let categoryId: string | null = null;
    let profileId: string | null = null;

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency
         ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, '03:00:00', 'TRY')`,
        [tenantId, `W8S07-${suffix}`, `Wave8 Sprint07 Campus ${suffix}`],
      );

      if (withVkn) {
        vknId = crypto.randomUUID();
        const taxDigits = String(1000000000 + (parseInt(suffix.slice(0, 6), 16) % 8000000000)).slice(
          0,
          10,
        );
        await client.query(
          `INSERT INTO public.legal_entity_vkn (
             vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
             entity_role, logo_company_nr, logo_period_nr
           ) VALUES ($1::uuid, $2::uuid, $3, $4, 'Ankara VD', 'HOTEL_OPERATOR', 1, 1)`,
          [vknId, tenantId, taxDigits, `Sprint07 Resort A.S. ${suffix}`],
        );
      }

      if (withStaff) {
        staffUserId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.iam_staff_user (
             user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active
           ) VALUES ($1::uuid, $2::uuid, $3, 'Sprint07 Supervisor', 'GENERAL_MANAGER', 1, 20, true)`,
          [staffUserId, tenantId, `sup_${suffix.toLowerCase()}`],
        );
      }

      if (withUnit) {
        const blockId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.campus_building_block (
             block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type
           ) VALUES ($1::uuid, $2::uuid, 'BLK1', 'Main Block', 'HOTEL_TOWER', 'EGM_POLIS')`,
          [blockId, tenantId],
        );
        categoryId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.unit_category (
             category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
             base_occupancy_adults, max_adults, max_children, max_infants,
             hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
           ) VALUES ($1::uuid, $2::uuid, 'STD', 'Standard Suite', false, 2, 3, 2, 1, 1.0, 1.5, 0, 15.0)`,
          [categoryId, tenantId],
        );
        unitId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, unit_number, floor_number,
             hk_section_code, hk_condition_status, fo_occupancy_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, 1, 'SEC-01', 'INSPECTED', 'VACANT')`,
          [unitId, tenantId, blockId, categoryId, `S7-${suffix.slice(0, 4)}`],
        );
        profileId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.golden_profile (
             profile_id, tenant_id, identity_doc_type, citizenship_country, holds_tr_ykn_residence,
             first_name, last_name, dob_precision, vip_loyalty_tier, blacklist_status
           ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', false, 'Mehmet', 'Yilmaz', 'EXACT', 'STANDARD', 'CLEAR')`,
          [profileId, tenantId],
        );
      }
    });

    return { tenantId, vknId, staffUserId, unitId, categoryId, profileId };
  }

  it('P0-17: fails closed on unprovisioned tenant / missing legal entity / missing cari instead of fabricating D6 rows', async () => {
    const unknownTenantId = crypto.randomUUID();

    // 1. ReservationLifecycleRepository must reject unprovisioned tenant with TENANT_NOT_PROVISIONED
    await expect(
      resRepo.upsertProfile(unknownTenantId, {
        firstName: 'Ali',
        lastName: 'Kaya',
      }),
    ).rejects.toThrow(/TENANT_NOT_PROVISIONED/);

    // Verify 0 rows were fabricated in resort_tenant_campus or legal_entity_vkn
    await driver.withTenantTransaction(unknownTenantId, async (client) => {
      const cRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`,
        [unknownTenantId],
      );
      expect(cRes.rows[0]?.cnt).toBe(0);
      const vRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`,
        [unknownTenantId],
      );
      expect(vRes.rows[0]?.cnt).toBe(0);
    });

    // 2. LivePostgresWriteThroughAdapter must fail closed on unprovisioned tenant (no 'Campus ...' / 'Bolu VD')
    await expect(
      writeThrough.persistTenantSnapshotToPostgresAsync({
        tenantId: unknownTenantId,
        vknId: 'VKN-UNKNOWN',
        businessDate: '2026-12-14',
        revision: 1,
        savedAtIso: new Date().toISOString(),
        rooms: [],
      }),
    ).rejects.toThrow(/TENANT_NOT_PROVISIONED/);

    // 3. Provision a tenant WITHOUT legal_entity_vkn and WITHOUT crm_corporate_agency_cari
    const noVknTenant = await provisionCleanTenant({
      withVkn: false,
      withStaff: true,
      withUnit: true,
    });

    // CoreFolioAndNightAuditRepository must fail closed with CONFIG_MISSING instead of fabricating 'Panoptes Hospitality A.S.' / 'Bolu VD'
    await expect(
      folioRepo.generateBatchAgencyInvoice(noVknTenant.tenantId, {
        agencyCode: 'S07-AGENCY',
      }),
    ).rejects.toThrow(/CONFIG_MISSING/);

    // Verify still 0 legal_entity_vkn rows
    await driver.withTenantTransaction(noVknTenant.tenantId, async (client) => {
      const vRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`,
        [noVknTenant.tenantId],
      );
      expect(vRes.rows[0]?.cnt).toBe(0);
    });

    // CorePmsOperationsRepository.upsertGroupBlock must fail closed with CONFIG_MISSING instead of fabricating 'GRP-DIRECT' / 500000.00
    await expect(
      pmsRepo.upsertGroupBlock(noVknTenant.tenantId, {
        groupCode: 'GRP-S07-TEST',
        groupName: 'Test Group',
        arrivalDate: '2026-12-20',
        departureDate: '2026-12-23',
      }),
    ).rejects.toThrow(/CONFIG_MISSING/);

    // sister-app-pg-helper.loadPosKdsCanonicalStateAsync must not fabricate '9990001111' / 'MAIN_RESTAURANT' / 'TABLE-01'
    const emptyPosState = await loadPosKdsCanonicalStateAsync(driver, noVknTenant.tenantId);
    expect(emptyPosState.openChecks).toEqual([]);
  });

  it('P1-19 & P1-20: PosAndKdsScreens renders dynamic categories, >4 seats/splits, >3 courses, and server-clock SLA without Date.now()', () => {
    const customMenuItems = [
      {
        code: 'PLU-TAPAS-01',
        name: 'Anatolian Meze Platter',
        category: 'Anatolian Tapas',
        priceTry: '420.00',
        kdvPercent: 10,
        isAlcoholic: false,
        station: 'COLD_GARDE_MANGER',
        courseNumber: 1,
      },
      {
        code: 'PLU-BAKERY-02',
        name: 'Sourdough pide',
        category: 'Artisan Bakery',
        priceTry: '260.00',
        kdvPercent: 10,
        isAlcoholic: false,
        station: 'HOT_LINE',
        courseNumber: 4,
      },
      {
        code: 'PLU-BEV-05',
        name: 'Thermal Herbal Elixir',
        category: 'Thermal Smoothies',
        priceTry: '185.00',
        kdvPercent: 10,
        isAlcoholic: false,
        station: 'BAR',
        courseNumber: 6,
      },
    ];

    const posHtml = renderToHtml(
      h(TouchPosTerminalScreen, {
        activeTableNumber: 'T-BANQUET-08',
        menuItems: customMenuItems,
        liveState: {
          tables: [
            {
              tableCode: 'T-BANQUET-08',
              section: 'Banquet Hall',
              capacity: 10,
              status: 'OCCUPIED',
              activeCheckId: 'CHK-BANQ-08',
              covers: 8,
            },
          ],
          openChecks: [
            {
              checkId: 'CHK-BANQ-08',
              tableCode: 'T-BANQUET-08',
              status: 'OPEN',
              covers: 8,
              totalTryFormatted: '865.00 TRY',
              items: [
                {
                  lineId: 'L1',
                  code: 'PLU-TAPAS-01',
                  name: 'Anatolian Meze Platter',
                  quantity: 1,
                  unitPriceTry: '420.00',
                  grossTry: '420.00 TRY',
                  kdvPercent: 10,
                  seatNumber: 8,
                  courseNumber: 1,
                },
              ],
            },
          ],
          kdsTickets: [],
        },
      }),
    );

    // P1-19: Dynamic categories derived from live PLUs (not hardcoded 'Thermal Café')
    expect(posHtml).toContain('data-pos-category="Anatolian Tapas"');
    expect(posHtml).toContain('data-pos-category="Artisan Bakery"');
    expect(posHtml).toContain('data-pos-category="Thermal Smoothies"');
    expect(posHtml).not.toContain('data-pos-category="Thermal Café"');

    // P1-19: Dynamic seats > 4 (up to 12+) and split-count > 4
    expect(posHtml).toContain('Seat 6');
    expect(posHtml).toContain('Seat 8');
    expect(posHtml).toContain('Seat 12');
    expect(posHtml).toContain('8-Way Split (Seats 1–8)');
    expect(posHtml).toContain('12-Way Split (Seats 1–12)');

    // P1-19/20: Dynamic course dispatch buttons > 3 (Course 4, 5, 6)
    expect(posHtml).toContain('Fire Course 4');
    expect(posHtml).toContain('Fire Course 5');
    expect(posHtml).toContain('Fire Course 6');

    // P1-20: KDS supports >3 courses and computes SLA strictly from serverNowIso (not browser Date.now())
    const ticketCreatedAt = new Date('2024-06-15T18:00:00.000Z');
    const serverNowIso = '2024-06-15T18:14:30.000Z'; // exactly 14m 30s later -> WARNING, NOT 2 years later!
    const kdsHtml = renderToHtml(
      h(CoursePacedKdsScreen, {
        stationCode: 'KDS-EXPO',
        serverNowIso,
        tickets: [
          {
            ticketId: 'TKT-S07-MULTI',
            checkId: 'CHK-BANQ-08',
            tableNumber: '8',
            waiterEmployeeId: 'W-01',
            state: 'FIRED_TO_STATION',
            createdAt: ticketCreatedAt,
            isExperiment: false,
            isReconstructed: false,
            items: [
              { checkLineId: 'CL-1', pluName: 'Soup', quantity: 1, stationCode: 'HOT', courseIndex: 1 },
              { checkLineId: 'CL-2', pluName: 'Steak', quantity: 1, stationCode: 'GRILL', courseIndex: 2 },
              { checkLineId: 'CL-3', pluName: 'Baklava', quantity: 1, stationCode: 'PASTRY', courseIndex: 3 },
              { checkLineId: 'CL-4', pluName: 'Amuse', quantity: 1, stationCode: 'COLD', courseIndex: 4 },
              { checkLineId: 'CL-5', pluName: 'Salad', quantity: 1, stationCode: 'COLD', courseIndex: 5 },
              { checkLineId: 'CL-6', pluName: 'Tea', quantity: 1, stationCode: 'BAR', courseIndex: 6 },
              { checkLineId: 'CL-7', pluName: 'Digestif', quantity: 1, stationCode: 'BAR', courseIndex: 7 },
            ],
          },
        ],
      }),
    );

    expect(kdsHtml).toContain('STARTER');
    expect(kdsHtml).toContain('MAIN');
    expect(kdsHtml).toContain('DESSERT');
    expect(kdsHtml).toContain('APPETIZER');
    expect(kdsHtml).toContain('SOUP_SALAD');
    expect(kdsHtml).toContain('BEVERAGE');
    expect(kdsHtml).toContain('COURSE_7');
    expect(kdsHtml).toContain('SLA: 14:30 (Warning)');
    expect(kdsHtml).toContain('data-clock-source="server"');
    expect(kdsHtml).toContain(`data-server-now-iso="${serverNowIso}"`);
  });

  it('P1-21: executeCaymaRescissionTx reconciles cash/wire + paid senet refunds, sets 14-day deadline, and enqueues balanced LOGO_REST_GL outbox', async () => {
    const prov = await provisionCleanTenant({ withVkn: true, withStaff: true, withUnit: true });
    const tsContractId = crypto.randomUUID();
    const contractNo = `DM-S07-${tsContractId.slice(0, 6).toUpperCase()}`;

    // 1. Contract within 14-day statutory cooling-off window with cash downpayment 45,000.00 TRY
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, handwritten_ack_verified,
           cooling_off_ends_at, estate_escrow_hold, contract_status, signing_date
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
           $5::uuid, 1, 15, 1, 24, 1, 24000, $6::uuid, true,
           'TRY', 240000.00, NOW() - INTERVAL '5 days', true,
           NOW() + INTERVAL '9 days', true, 'ACTIVE', CURRENT_DATE - 5
         )`,
        [tsContractId, prov.tenantId, prov.vknId, contractNo, prov.unitId, prov.profileId],
      );
    });

    const statutoryRes = await timeshareRepo.exerciseCaymaAndClawback(prov.tenantId, {
      tsContractId,
      cashDownpaymentTry: '45000.00',
    });

    expect(statutoryRes.contractStatus).toBe('CAYMA_RESCINDED');
    expect(statutoryRes.penaltyFree).toBe(true);
    expect(statutoryRes.refundPayableId).toBeTruthy();
    expect(statutoryRes.cashDownpaymentRefundTry).toBe('45000.00');
    expect(statutoryRes.refundAmountTry).toBe('45000.00');
    expect(statutoryRes.penaltyAmountTry).toBe('0.00');
    expect(statutoryRes.statutoryRefundDeadlineDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(statutoryRes.glOutboxId).toBeTruthy();

    // Verify balanced LOGO_REST_GL outbox row in PostgreSQL
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      const outboxRes = await client.query<{
        target_system: string;
        delivery_status: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT target_system, delivery_status, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [prov.tenantId, statutoryRes.glOutboxId],
      );
      expect(outboxRes.rows).toHaveLength(1);
      expect(outboxRes.rows[0]!.target_system).toBe('LOGO_REST_GL');
      expect(outboxRes.rows[0]!.delivery_status).toBe('PENDING');
      const payload = outboxRes.rows[0]!.payload_jsonb;
      expect(payload['refundAmountTry']).toBe('45000.00');
      expect(payload['cashDownpaymentRefundTry']).toBe('45000.00');
      expect(payload['totalDebitTry']).toBe('45000.00');
      expect(payload['totalCreditTry']).toBe('45000.00');
      expect(payload['statutoryRefundDeadlineDate']).toBe(statutoryRes.statutoryRefundDeadlineDate);
    });

    // 2. Contract past cooling-off with real PAID_SETTLED senet (30,000.00) + hoa_aidat_payment_journal wire (10,000.00)
    const tsContractId2 = crypto.randomUUID();
    const contractNo2 = `DM-S07B-${tsContractId2.slice(0, 5).toUpperCase()}`;
    await driver.withTenantTransaction(prov.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, handwritten_ack_verified,
           cooling_off_ends_at, estate_escrow_hold, contract_status, signing_date
         ) VALUES (
           $1::uuid, $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum,
           $5::uuid, 2, 15, 1, 24, 1, 24000, $6::uuid, true,
           'TRY', 240000.00, NOW() - INTERVAL '30 days', true,
           NOW() - INTERVAL '16 days', false, 'ACTIVE', CURRENT_DATE - 30
         )`,
        [tsContractId2, prov.tenantId, prov.vknId, contractNo2, prov.unitId, prov.profileId],
      );
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           senet_id, tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments, due_date,
           amount_try, custody_status
         ) VALUES
         ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 2, CURRENT_DATE - 10, 30000.00, 'PAID_SETTLED'),
         ($5::uuid, $2::uuid, $3::uuid, $4::uuid, 2, 2, CURRENT_DATE + 20, 30000.00, 'VAULT_CUSTODY')`,
        [crypto.randomUUID(), prov.tenantId, prov.vknId, tsContractId2, crypto.randomUUID()],
      );
      await client.query(
        `INSERT INTO public.hoa_aidat_payment_journal (
           tenant_id, ts_contract_id, owner_profile_id, payment_date,
           payment_method, payment_ref, paid_amount_try, journal_batch_id
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, CURRENT_DATE - 8,
           'EFT_WIRE', 'WIRE-DOWNPAY-01', 10000.00, $4::uuid
         )`,
        [prov.tenantId, tsContractId2, prov.profileId, crypto.randomUUID()],
      );
    });

    const penaltyRes = await timeshareRepo.exerciseCaymaAndClawback(prov.tenantId, {
      tsContractId: tsContractId2,
      terminationMode: 'CONTRACTUAL_PENALTY',
      supervisorApproved: true,
      supervisorUserId: prov.staffUserId!,
      penaltyAmountTry: '4000.00',
    });

    // Total collected = 30,000 (paid senet) + 10,000 (wire) = 40,000; penalty = 4,000; net refund = 36,000
    expect(penaltyRes.refundAmountTry).toBe('36000.00');
    expect(penaltyRes.paidSenetRefundTry).toBe('30000.00');
    expect(penaltyRes.cashDownpaymentRefundTry).toBe('10000.00');
    expect(penaltyRes.penaltyAmountTry).toBe('4000.00');
    expect(penaltyRes.voidedSenetCount).toBe(1);
    expect(penaltyRes.glOutboxId).toBeTruthy();
  });

  it('Opus Guest Login Hardening: high-entropy crypto.randomBytes PNR + per-IP/surname rate limit blocks PNR spraying', async () => {
    const tenantSlug = `w8s07-pnr-${crypto.randomUUID().slice(0, 8)}`;
    const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
    createdTenantIds.push(tenantUuid);
    const suffix = tenantUuid.replace(/-/g, '').slice(0, 8).toUpperCase();

    let categoryId = '';
    let profileId = '';
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date,
           night_audit_cutoff_time, default_currency
         ) VALUES ($1::uuid, $2, $3, CURRENT_DATE, '03:00:00', 'TRY')`,
        [tenantUuid, `PNR-${suffix}`, `PNR Test Campus ${suffix}`],
      );
      const vknId = crypto.randomUUID();
      const taxDigits = String(2000000000 + (parseInt(suffix.slice(0, 6), 16) % 7000000000)).slice(
        0,
        10,
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name,
           entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, $3, 'PNR Test Resort A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [vknId, tenantUuid, taxDigits],
      );
      const staffId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, privilege_tier, is_active
         ) VALUES ($1::uuid, $2::uuid, $3, 'FO Agent', 'FRONT_DESK_AGENT', 1, 20, true)`,
        [staffId, tenantUuid, `fo_${suffix.toLowerCase()}`],
      );
      const blockId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK1', 'Main Block', 'HOTEL_TOWER', 'EGM_POLIS')`,
        [blockId, tenantUuid],
      );
      categoryId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'STD', 'Standard Room', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, unit_number, floor_number,
           hk_section_code, hk_condition_status, fo_occupancy_status
         ) VALUES
         ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'P-101', 1, 'SEC-01', 'INSPECTED', 'VACANT'),
         ($5::uuid, $2::uuid, $3::uuid, $4::uuid, 'P-102', 1, 'SEC-01', 'INSPECTED', 'VACANT')`,
        [crypto.randomUUID(), tenantUuid, blockId, categoryId, crypto.randomUUID()],
      );
      profileId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, holds_tr_ykn_residence,
           first_name, last_name, dob_precision, vip_loyalty_tier, blacklist_status
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', false, 'Ahmet', 'Yilmaz', 'EXACT', 'STANDARD', 'CLEAR')`,
        [profileId, tenantUuid],
      );
    });

    // 1. Verify newly generated PNR uses high-entropy crypto.randomBytes (not Date.now() prefix)
    const created1 = await resRepo.createReservation(tenantUuid, {
      guest: { firstName: 'Ahmet', lastName: 'Yilmaz' },
      categoryId,
      arrivalDate: '2026-12-20',
      departureDate: '2026-12-22',
      adultCount: 2,
    });
    const created2 = await resRepo.createReservation(tenantUuid, {
      guest: { firstName: 'Ahmet', lastName: 'Yilmaz' },
      categoryId,
      arrivalDate: '2026-12-23',
      departureDate: '2026-12-25',
      adultCount: 2,
    });
    const highEntropyPnrRe = /^PNR-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{5}$/;
    expect(created1.pnr_code).toMatch(highEntropyPnrRe);
    expect(created2.pnr_code).toMatch(highEntropyPnrRe);
    // Two consecutive PNRs generated milliseconds apart must NOT share a timestamp prefix
    expect(created1.pnr_code.slice(4, 9)).not.toBe(created2.pnr_code.slice(4, 9));

    // 2. Start live Guest SuperApp server backed by PG driver and verify PNR-spraying lockout
    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      sessionHmacSecret: 'wave8-sprint07-test-hmac-secret-not-production-0000',
    });
    await new Promise<void>((resolve) => {
      superAppServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = superAppServer.address() as AddressInfo;
    superAppBaseUrl = `http://127.0.0.1:${addr.port}`;

    // Spray 5 DISTINCT PNR codes against the same common surname ('Yilmaz')
    for (let i = 1; i <= 5; i += 1) {
      const resp = await httpJsonRequest(superAppBaseUrl, '/api/superapp/auth/guest-login', {
        method: 'POST',
        headers: {
          'x-tenant-id': tenantSlug,
        },
        body: {
          pnr: `SPRAY-CODE-00${i}`,
          lastName: 'Yilmaz',
        },
      });
      expect(resp.status).toBe(401);
      expect(resp.body['error']).toBe('INVALID_GUEST_PNR_OR_LAST_NAME');
    }

    // 6th attempt with yet another DISTINCT PNR against the same surname must be rate-limited (429)!
    const blocked = await httpJsonRequest(superAppBaseUrl, '/api/superapp/auth/guest-login', {
      method: 'POST',
      headers: {
        'x-tenant-id': tenantSlug,
      },
      body: {
        pnr: 'SPRAY-CODE-006',
        lastName: 'Yilmaz',
      },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body['error']).toBe('GUEST_LOGIN_RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });
});
