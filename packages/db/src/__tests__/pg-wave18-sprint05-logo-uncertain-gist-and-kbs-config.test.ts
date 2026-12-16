/**
 * Wave-18 Sprint 05 — Logo Pre-Check Uncertainty & Auto-Numbering, Stay-Segment &
 * Board-Basis GiST Exclusions, KBS Config & TTK Art. 82 / VUK Art. 253 Citation
 * (Live PostgreSQL 17.11 — Zero Mocks)
 *
 * Closes 6 findings: O-P2-2, O-P2-3, O-P2-6, O-P2-10, O-P2-13, O-P2-14.
 */
import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Decimal, Money } from '@panoptesh/kernel';
import {
  buildKbsSoap12Request,
  getKbsDialectProfile,
  KBS_DIALECT_PROFILES,
} from '@panoptesh/contracts';
import {
  buildLogoEAdisyonPayload,
  buildLogoGiderPusulasiPayload,
  buildLogoSalesInvoicePayload,
  HttpLogoRestApiClient,
  normalizePanopteshDocNumber,
  pushForeignOtaKdv2ReverseCharge,
  pushGiderPusulasiVoucher,
  pushGlMahsupVoucher,
  pushSalesInvoiceWithKonaklamaTax,
  resolveUseLogoAutoNumber,
  type LogoApiClient,
} from '@panoptesh/connector-logo-rest';
import {
  ExternalIntegrationHubRepository,
  KvkkFiscalRetentionError,
  PostgresPoolSqlDriver,
  PostgresSubjectEncryptionKeyRepository,
  ReservationLifecycleRepository,
} from '../index.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] ?? 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-18 Sprint 05 — Logo UNCERTAIN & Auto-Number, GiST Exclusions, KBS Config & TTK/VUK Citations (Live PG)', () => {
  let driver: PostgresPoolSqlDriver;
  let resRepo: ReservationLifecycleRepository;
  let extHub: ExternalIntegrationHubRepository;
  let keyRepo: PostgresSubjectEncryptionKeyRepository;
  const createdTenantIds: string[] = [];

  beforeAll(() => {
    driver = new PostgresPoolSqlDriver(DATABASE_URL);
    resRepo = new ReservationLifecycleRepository(driver);
    extHub = new ExternalIntegrationHubRepository(driver);
    keyRepo = new PostgresSubjectEncryptionKeyRepository({ driver });
  });

  afterAll(async () => {
    for (const tenantId of createdTenantIds) {
      await driver
        .withTransaction(async (client) => {
          await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [
            tenantId,
          ]);
        })
        .catch(() => {});
    }
    await driver.close();
  });

  async function seedTenantFixture(businessDate = '2026-08-01') {
    const tenantId = crypto.randomUUID();
    const vknId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const unit101Id = crypto.randomUUID();
    const unit102Id = crypto.randomUUID();
    const unit103Id = crypto.randomUUID();
    const profileAId = crypto.randomUUID();
    const profileBId = crypto.randomUUID();
    const staffUserId = crypto.randomUUID();
    createdTenantIds.push(tenantId);

    const suffix = tenantId.slice(0, 8).toUpperCase();
    const vkn10 = String(1000000000 + (parseInt(suffix, 16) % 8999999999)).slice(0, 10);

    await driver.withTransaction(async (client) => {
      await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, $3, $4::date, 'TRY')`,
        [tenantId, `W18S5-${suffix}`, `Wave18 Sprint05 Resort ${suffix}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, legal_title, vkn_tax_number, tax_office_name,
           logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, 'HOTEL_OPERATOR', $3, $4, 'Antalya Kurumlar', 185, 1)`,
        [vknId, tenantId, `W18S5 Otelcilik A.S. ${suffix}`, vkn10],
      );
      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, vknId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-A', 'Main Block', 'HOTEL_WING', '3400185', 'POLICE_EGM')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'DLX', 'Deluxe Room', 2, 3, 2, 1)`,
        [categoryId, tenantId],
      );
      for (const [uid, num] of [
        [unit101Id, '101'],
        [unit102Id, '102'],
        [unit103Id, '103'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit (
             unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
             hk_section_code, fo_occupancy_status, hk_condition_status
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'S1', 'VACANT', 'INSPECTED')`,
          [uid, tenantId, blockId, categoryId, vknId, num],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, first_name, last_name, citizenship_country,
           birth_date, gender, tckn_encrypted
         ) VALUES
           ($1::uuid, $2::uuid, 'Ahmet', 'Yilmaz', 'TR', '1988-05-12', 'M', '10000000146'),
           ($3::uuid, $2::uuid, 'Zeynep', 'Demir', 'TR', '1991-09-23', 'F', '20000000284')`,
        [profileAId, tenantId, profileBId],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no, is_active
         ) VALUES ($1::uuid, $2::uuid, 'system.audit', 'System Audit Actor', 'SYSTEM_AUDIT', 1, true)`,
        [staffUserId, tenantId],
      );
    });

    return {
      tenantId,
      vknId,
      blockId,
      categoryId,
      unit101Id,
      unit102Id,
      unit103Id,
      profileAId,
      profileBId,
      staffUserId,
      businessDate,
    };
  }

  it('1. O-P2-2 & O-P2-3: Logo pre-check 500/network error returns UNCERTAIN (zero blind POST) & emits NUMBER: "~" when useLogoAutoNumber is active', async () => {
    const savedAutoNumEnv = process.env['PANOPTESH_LOGO_AUTO_NUMBER'];
    delete process.env['PANOPTESH_LOGO_AUTO_NUMBER'];

    try {
      // 1a. Default useLogoAutoNumber = true -> NUMBER: '~', DOC_TRACK_NR carries idempotency key
      expect(resolveUseLogoAutoNumber()).toBe(true);
      const salesPayloadDefault = buildLogoSalesInvoicePayload({
        docNumber: 'INV-W18S5-0001',
        invoiceDate: '2026-08-01',
        documentType: 'E_ARSIV',
        buyer: { arpCode: '120.01.GUEST', taxIdOrTckn: '10000000146', displayName: 'Ahmet Yilmaz' },
        lines: [
          {
            logoServiceCode: 'SRV_ROOM',
            description: 'Room Charge',
            netTry: '1000.00',
            kdvRatePct: 10,
            kdvTry: '100.00',
            kvRatePct: 2,
            kvTry: '20.00',
            grossTry: '1120.00',
          },
        ],
      });
      expect(salesPayloadDefault['NUMBER']).toBe('~');
      expect(salesPayloadDefault['DOC_TRACK_NR']).toBe(normalizePanopteshDocNumber('INV-W18S5-0001'));

      const adisyonDefault = buildLogoEAdisyonPayload({
        docNumber: 'ADIS-W18S5-0001',
        checkId: 'CHK-100',
        businessDate: '2026-08-01',
        tableNumber: 'T-01',
        lines: [
          {
            itemName: 'Espresso',
            quantity: 1,
            unitPriceTry: '100.00',
            kdvRatePct: 10,
            netAmountTry: '100.00',
            kdvAmountTry: '10.00',
          },
        ],
      });
      expect(adisyonDefault['NUMBER']).toBe('~');
      expect(adisyonDefault['DOC_TRACK_NR']).toBe(normalizePanopteshDocNumber('ADIS-W18S5-0001'));

      const gpDefault = buildLogoGiderPusulasiPayload({
        docTrackNr: 'GP-W18S5-0001',
        businessDate: '2026-08-01',
        documentType: 'GIDER_PUSULASI',
        grossAmountTry: '5000.00',
        withholdingTaxTry: '1000.00',
        netPayableTry: '4000.00',
      });
      expect(gpDefault['NUMBER']).toBe('~');
      expect(gpDefault['DOC_TRACK_NR']).toBe('GP-W18S5-0001');

      const kvInvoiceDefault = pushSalesInvoiceWithKonaklamaTax({
        invoiceId: 'KV-INV-W18S5',
        invoiceDate: new Date('2026-08-01T00:00:00Z'),
        arpCode: '120.01.0001',
        accommodationBaseMoney: Money.from('1000.00', 'TRY'),
        statutoryKvRateDecimal: new Decimal('0.02'),
        statutoryKdvRateDecimal: new Decimal('0.10'),
        invoiceDescription: 'Konaklama',
      });
      expect(kvInvoiceDefault.payload['NUMBER']).toBe('~');

      const otaKdv2Default = pushForeignOtaKdv2ReverseCharge({
        commissionReference: 'OTA-W18S5-0001',
        invoiceDate: new Date('2026-08-01T00:00:00Z'),
        otaPartner: 'BOOKING_COM',
        commissionBaseMoney: Money.from('2000.00', 'TRY'),
        statutoryKdv2RateDecimal: new Decimal('0.20'),
      });
      expect(otaKdv2Default.payload['NUMBER']).toBe('~');

      // 1b. Explicit useLogoAutoNumber: false -> preserves PMS-derived 16-char NUMBER
      const salesPayloadExplicitFalse = buildLogoSalesInvoicePayload({
        docNumber: 'INV-W18S5-EXPLICIT-FALSE',
        invoiceDate: '2026-08-01',
        documentType: 'E_ARSIV',
        useLogoAutoNumber: false,
        buyer: { arpCode: '120.01.GUEST', taxIdOrTckn: '10000000146', displayName: 'Ahmet Yilmaz' },
        lines: [
          {
            logoServiceCode: 'SRV_ROOM',
            description: 'Room Charge',
            netTry: '1000.00',
            kdvRatePct: 10,
            kdvTry: '100.00',
            kvRatePct: 2,
            kvTry: '20.00',
            grossTry: '1120.00',
          },
        ],
      });
      expect(salesPayloadExplicitFalse['NUMBER']).toBe(
        normalizePanopteshDocNumber('INV-W18S5-EXPLICIT-FALSE').slice(0, 16),
      );

      // 1c. PANOPTESH_LOGO_AUTO_NUMBER=false env override
      process.env['PANOPTESH_LOGO_AUTO_NUMBER'] = 'false';
      expect(resolveUseLogoAutoNumber()).toBe(false);
      const gpEnvFalse = buildLogoGiderPusulasiPayload({
        docTrackNr: 'GP-ENV-FALSE-0001',
        businessDate: '2026-08-01',
        documentType: 'GIDER_PUSULASI',
        grossAmountTry: '5000.00',
        withholdingTaxTry: '1000.00',
        netPayableTry: '4000.00',
      });
      expect(gpEnvFalse['NUMBER']).toBe(
        normalizePanopteshDocNumber('GP-ENV-FALSE-0001').slice(0, 16),
      );
      delete process.env['PANOPTESH_LOGO_AUTO_NUMBER'];

      // 1d. Pre-check HTTP 500 error on pushGiderPusulasiVoucher -> UNCERTAIN with ZERO blind POST
      let postCalledCount = 0;
      const failing500Client: LogoApiClient = {
        getVoucherByDocNumber: async () => {
          throw new Error('LOGO_REST_HTTP_500: Internal Server Error');
        },
        getPurchaseInvoiceByDocNumber: async () => {
          throw new Error('LOGO_REST_HTTP_500: Internal Server Error');
        },
        postVoucher: async () => {
          postCalledCount += 1;
          return { logicalRef: 99999, docNumber: 'SHOULD-NEVER-BE-CALLED', status: 'CREATED' };
        },
      };

      const gp500 = await pushGiderPusulasiVoucher(
        {
          docTrackNr: 'GP-500-NO-BLIND-POST',
          businessDate: '2026-08-01',
          documentType: 'GIDER_PUSULASI',
          grossAmountTry: '1000.00',
          withholdingTaxTry: '200.00',
          netPayableTry: '800.00',
        },
        failing500Client,
      );
      expect(gp500.status).toBe('UNCERTAIN');
      expect(gp500.message).toMatch(/zero blind POST/i);
      expect(postCalledCount).toBe(0);

      // 1e. Pre-check network ECONNRESET error on pushGlMahsupVoucher -> UNCERTAIN with ZERO blind POST
      const glNetworkClient: LogoApiClient = {
        getVoucherByDocNumber: async () => {
          throw new Error('fetch failed: ECONNRESET');
        },
        postVoucher: async () => {
          postCalledCount += 1;
          return { logicalRef: 88888, docNumber: 'SHOULD-NEVER-BE-CALLED', status: 'CREATED' };
        },
      };
      const glRes = await pushGlMahsupVoucher(
        {
          panopteshExtRefUid: 'GL-NETERR-NO-BLIND-POST',
          voucherDate: new Date('2026-08-01T00:00:00Z'),
          journalDescription: 'Night Audit GL',
          lines: [
            { accountCode: '120.01.001', sign: 0, lineMoney: Money.from('500.00', 'TRY'), lineDescription: 'Debit' },
            { accountCode: '600.01.001', sign: 1, lineMoney: Money.from('500.00', 'TRY'), lineDescription: 'Credit' },
          ],
        },
        glNetworkClient,
      );
      expect(glRes.status).toBe('UNCERTAIN');
      expect(glRes.message).toMatch(/zero blind POST/i);
      expect(postCalledCount).toBe(0);

      // 1f. Live PG outbox dispatch: pre-check HTTP 500 on LOGO_GIDER_PUSULASI transitions outbox to UNCERTAIN_DELIVERY with ZERO POST
      const fx = await seedTenantFixture('2026-08-01');
      const outboxId = crypto.randomUUID();
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.integration_transactional_outbox (
             outbox_id, tenant_id, seller_vkn_id, target_system, idempotency_key,
             payload_jsonb, delivery_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 'LOGO_GIDER_PUSULASI', 'GP-OUTBOX-500-W18S5',
             $4::jsonb, 'PENDING'
           )`,
          [
            outboxId,
            fx.tenantId,
            fx.vknId,
            JSON.stringify({
              docTrackNr: 'GP-OUTBOX-500-W18S5',
              businessDate: fx.businessDate,
              documentType: 'GIDER_PUSULASI',
              grossAmountTry: '2000.00',
              withholdingTaxTry: '400.00',
              netPayableTry: '1600.00',
            }),
          ],
        );
      });

      let httpPostHits = 0;
      const dispatchRes = await extHub.dispatchStatutoryOutboxBatch(fx.tenantId, {
        limit: 10,
        targetSystems: ['LOGO_GIDER_PUSULASI'],
        logoClientFactory: () =>
          new HttpLogoRestApiClient({
            baseUrl: 'https://logo-500-test.invalid',
            staticAccessToken: 'tok-test',
            firmNr: '185',
            periodNr: '01',
            fetchImpl: async (_url, init) => {
              const method = (init?.method ?? 'GET').toUpperCase();
              if (method === 'POST') {
                httpPostHits += 1;
                return new Response(JSON.stringify({ INTERNAL_REFERENCE: 777 }), { status: 200 });
              }
              return new Response('Internal Server Error', { status: 500 });
            },
          }),
      });
      expect(httpPostHits).toBe(0);
      expect(dispatchRes.items[0]?.deliveryStatus).toBe('UNCERTAIN_DELIVERY');

      const dbStatus = await driver.withTenantTransaction(fx.tenantId, async (client) => {
        const r = await client.query<{ delivery_status: string }>(
          `SELECT delivery_status FROM public.integration_transactional_outbox WHERE outbox_id = $1::uuid`,
          [outboxId],
        );
        return r.rows[0]?.delivery_status;
      });
      expect(dbStatus).toBe('UNCERTAIN_DELIVERY');
    } finally {
      if (savedAutoNumEnv === undefined) {
        delete process.env['PANOPTESH_LOGO_AUTO_NUMBER'];
      } else {
        process.env['PANOPTESH_LOGO_AUTO_NUMBER'] = savedAutoNumEnv;
      }
    }
  });

  it('2. O-P2-6: reservation_stay_segment GiST blocks overlapping unit segments, allows back-to-back segments, and moveRoomAtomic allows moving Guest B into room vacated by Guest A on moveDate', async () => {
    const fx = await seedTenantFixture('2026-08-01');
    const resAId = crypto.randomUUID();
    const resBId = crypto.randomUUID();

    // Seed Guest A in Room 101 for [2026-08-01, 2026-08-06) and Guest B in Room 103 for [2026-08-01, 2026-08-06), both CHECKED_IN
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code,
           arrival_date, departure_date, reservation_status, adult_count, child_count,
           board_basis_code, agreed_total_try
         ) VALUES
           ($1::uuid, $2::uuid, 'PNR-W18S5-A', $3::uuid, $4::uuid, $5::uuid, 'DIRECT', '2026-08-01', '2026-08-06', 'CHECKED_IN', 1, 0, 'RO', 25000.00),
           ($6::uuid, $2::uuid, 'PNR-W18S5-B', $7::uuid, $8::uuid, $5::uuid, 'DIRECT', '2026-08-01', '2026-08-06', 'CHECKED_IN', 1, 0, 'RO', 25000.00)`,
        [
          resAId,
          fx.tenantId,
          fx.profileAId,
          fx.unit101Id,
          fx.categoryId,
          resBId,
          fx.profileBId,
          fx.unit103Id,
        ],
      );
      await client.query(
        `UPDATE public.physical_unit
            SET fo_occupancy_status = 'OCCUPIED'
          WHERE tenant_id = $1::uuid AND unit_id IN ($2::uuid, $3::uuid)`,
        [fx.tenantId, fx.unit101Id, fx.unit103Id],
      );
    });

    // Advance business_date to 2026-08-03 (Day 3)
    await driver.withTransaction(async (client) => {
      await client.query(
        `UPDATE public.resort_tenant_campus SET current_business_date = '2026-08-03' WHERE tenant_id = $1::uuid`,
        [fx.tenantId],
      );
    });

    // 2a. Guest A moves from Room 101 -> Room 102 on Day 3 (2026-08-03)
    await resRepo.moveRoomAtomic(fx.tenantId, resAId, fx.unit102Id, {
      reason: 'Guest A mid-stay upgrade to 102',
    });

    // Verify Guest A has clean split segments: [2026-08-01, 2026-08-03) on 101, [2026-08-03, 2026-08-06) on 102
    const segsA = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{
        unit_id: string;
        segment_start: string;
        segment_end: string;
      }>(
        `SELECT unit_id::text, TO_CHAR(segment_start, 'YYYY-MM-DD') AS segment_start,
                TO_CHAR(segment_end, 'YYYY-MM-DD') AS segment_end
           FROM public.reservation_stay_segment
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid
          ORDER BY segment_start ASC`,
        [fx.tenantId, resAId],
      );
      return r.rows;
    });
    expect(segsA).toEqual([
      { unit_id: fx.unit101Id, segment_start: '2026-08-01', segment_end: '2026-08-03' },
      { unit_id: fx.unit102Id, segment_start: '2026-08-03', segment_end: '2026-08-06' },
    ]);

    // 2b. Housekeeping inspects Room 101 so it is VACANT + INSPECTED on Day 3
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.physical_unit
            SET hk_condition_status = 'INSPECTED'
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [fx.tenantId, fx.unit101Id],
      );
    });

    // 2c. Guest B (whose whole stay is [2026-08-01, 2026-08-06)) moves from Room 103 -> Room 101 on Day 3!
    // Must succeed cleanly with ZERO false whole-stay conflict!
    const moveB = await resRepo.moveRoomAtomic(fx.tenantId, resBId, fx.unit101Id, {
      reason: 'Guest B moves into vacated 101 on Day 3',
    });
    expect(moveB.reservation.assigned_unit_id).toBe(fx.unit101Id);

    // Verify back-to-back segments on Room 101: Guest A [08-01, 08-03) and Guest B [08-03, 08-06)
    const segs101 = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const r = await client.query<{
        reservation_id: string;
        segment_start: string;
        segment_end: string;
      }>(
        `SELECT reservation_id::text, TO_CHAR(segment_start, 'YYYY-MM-DD') AS segment_start,
                TO_CHAR(segment_end, 'YYYY-MM-DD') AS segment_end
           FROM public.reservation_stay_segment
          WHERE tenant_id = $1::uuid AND unit_id = $2::uuid
          ORDER BY segment_start ASC`,
        [fx.tenantId, fx.unit101Id],
      );
      return r.rows;
    });
    expect(segs101).toEqual([
      { reservation_id: resAId, segment_start: '2026-08-01', segment_end: '2026-08-03' },
      { reservation_id: resBId, segment_start: '2026-08-03', segment_end: '2026-08-06' },
    ]);

    // 2d. Direct SQL INSERT of an overlapping stay segment on Room 101 ([2026-08-02, 2026-08-04)) MUST fail with 23P01
    let overlapErrCode: string | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.reservation_stay_segment (
             tenant_id, reservation_id, unit_id, category_id, segment_start, segment_end, nightly_rate_try
           ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-08-02', '2026-08-04', 5000.00)`,
          [fx.tenantId, resAId, fx.unit101Id, fx.categoryId],
        );
      });
    } catch (err) {
      overlapErrCode = (err as { code?: string }).code ?? null;
    }
    expect(overlapErrCode).toBe('23P01');
  });

  it('3. O-P2-10: board_basis_tax_component GiST exclusion blocks overlapping effective periods and allows contiguous periods', async () => {
    const fx = await seedTenantFixture('2026-08-01');

    // Insert valid Period 1: [2026-01-01, 2026-06-30] summing to 100%
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.board_basis_tax_component (
           tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct,
           konaklama_tax_rate_pct, effective_from, effective_to, is_active
         ) VALUES
           ($1::uuid, 'AI', 'ACCOM', 70.00, 10.00, 2.00, '2026-01-01', '2026-06-30', true),
           ($1::uuid, 'AI', 'FNB',   30.00, 10.00, 2.00, '2026-01-01', '2026-06-30', true)`,
        [fx.tenantId],
      );
    });

    // Contiguous Period 2: [2026-07-01, NULL) must succeed cleanly!
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.board_basis_tax_component (
           tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct,
           konaklama_tax_rate_pct, effective_from, effective_to, is_active
         ) VALUES
           ($1::uuid, 'AI', 'ACCOM', 65.00, 10.00, 2.00, '2026-07-01', NULL, true),
           ($1::uuid, 'AI', 'FNB',   35.00, 10.00, 2.00, '2026-07-01', NULL, true)`,
        [fx.tenantId],
      );
    });

    // Overlapping Period 3: [2026-06-15, 2026-07-15] for ('AI', 'ACCOM') MUST fail with 23P01!
    let bbOverlapCode: string | null = null;
    try {
      await driver.withTenantTransaction(fx.tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.board_basis_tax_component (
             tenant_id, board_basis_code, component_code, share_pct, kdv_rate_pct,
             konaklama_tax_rate_pct, effective_from, effective_to, is_active
           ) VALUES
             ($1::uuid, 'AI', 'ACCOM', 100.00, 10.00, 2.00, '2026-06-15', '2026-07-15', true)`,
          [fx.tenantId],
        );
      });
    } catch (err) {
      bbOverlapCode = (err as { code?: string }).code ?? null;
    }
    expect(bbOverlapCode).toBe('23P01');
  });

  it('4. O-P2-13 & O-P2-14: KBS dialect honors endpoint/SOAPAction overrides (flagging defaults UNVERIFIED_WSDL_DEFAULT) & KVKK shredder cites TTK Art. 82 (10-year) & VUK Art. 253 (5-year)', async () => {
    const envKeys = [
      'PANOPTESH_KBS_EGM_SOAP_URL',
      'PANOPTESH_KBS_EGM_SOAP_ACTION',
      'PANOPTESH_KBS_JBS_SOAP_URL',
      'PANOPTESH_KBS_JBS_SOAP_ACTION',
    ] as const;
    const savedEnv: Record<string, string | undefined> = {};
    for (const k of envKeys) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }

    try {
      // 4a. Default profiles are explicitly flagged UNVERIFIED_WSDL_DEFAULT
      expect(KBS_DIALECT_PROFILES.EGM_KBS_SOAP.endpointSource).toBe('UNVERIFIED_WSDL_DEFAULT');
      expect(KBS_DIALECT_PROFILES.EGM_KBS_SOAP.soapActionSource).toBe('UNVERIFIED_WSDL_DEFAULT');
      expect(KBS_DIALECT_PROFILES.JANDARMA_JBS_SOAP.endpointSource).toBe('UNVERIFIED_WSDL_DEFAULT');
      expect(KBS_DIALECT_PROFILES.JANDARMA_JBS_SOAP.soapActionSource).toBe('UNVERIFIED_WSDL_DEFAULT');

      const defaultEgmReq = buildKbsSoap12Request({
        innerXmlPayload: '<KbsKonaklamaBildirim/>',
        dialect: 'EGM_KBS_SOAP',
        eventType: 'GIRIS',
        facilityCode: '3400185',
        operatorTckn: '10000000146',
        operatorPassword: 'secret',
      });
      expect(defaultEgmReq.endpointSource).toBe('UNVERIFIED_WSDL_DEFAULT');
      expect(defaultEgmReq.soapActionSource).toBe('UNVERIFIED_WSDL_DEFAULT');

      // 4b. Env overrides for EGM and JBS
      process.env['PANOPTESH_KBS_EGM_SOAP_URL'] = 'https://kbs-cert.egm.gov.tr/v2/Bildirim.svc';
      process.env['PANOPTESH_KBS_EGM_SOAP_ACTION'] = 'urn:egm:kbs:v2:MusteriBildirim';
      process.env['PANOPTESH_KBS_JBS_SOAP_URL'] = 'https://jbs-cert.jandarma.gov.tr/v2/Konaklama.svc';
      process.env['PANOPTESH_KBS_JBS_SOAP_ACTION'] = 'urn:jbs:v2:KonaklamaBildirim';

      const egmEnvProfile = getKbsDialectProfile('EGM_KBS_SOAP');
      expect(egmEnvProfile.endpointUrl).toBe('https://kbs-cert.egm.gov.tr/v2/Bildirim.svc');
      expect(egmEnvProfile.defaultSoapAction).toBe('urn:egm:kbs:v2:MusteriBildirim');
      expect(egmEnvProfile.endpointSource).toBe('ENV_OVERRIDE');
      expect(egmEnvProfile.soapActionSource).toBe('ENV_OVERRIDE');

      const jbsEnvReq = buildKbsSoap12Request({
        innerXmlPayload: '<KbsKonaklamaBildirim/>',
        dialect: 'JANDARMA_JBS_SOAP',
        eventType: 'GIRIS',
        facilityCode: '0700185',
        operatorTckn: '10000000146',
        operatorPassword: 'secret',
      });
      expect(jbsEnvReq.endpointUrl).toBe('https://jbs-cert.jandarma.gov.tr/v2/Konaklama.svc');
      expect(jbsEnvReq.soapAction).toBe('urn:jbs:v2:KonaklamaBildirim');
      expect(jbsEnvReq.headers.SOAPAction).toBe('"urn:jbs:v2:KonaklamaBildirim"');
      expect(jbsEnvReq.endpointSource).toBe('ENV_OVERRIDE');
      expect(jbsEnvReq.soapActionSource).toBe('ENV_OVERRIDE');

      // 4c. Explicit per-credential override takes precedence over env override
      const explicitReq = buildKbsSoap12Request({
        innerXmlPayload: '<KbsKonaklamaBildirim/>',
        dialect: 'EGM_KBS_SOAP',
        facilityCode: '3400185',
        operatorTckn: '10000000146',
        operatorPassword: 'secret',
        endpointUrlOverride: 'https://tenant-kbs-gateway.example.tr/soap',
        soapActionOverride: 'urn:tenant:kbs:Bildirim',
      });
      expect(explicitReq.endpointUrl).toBe('https://tenant-kbs-gateway.example.tr/soap');
      expect(explicitReq.soapAction).toBe('urn:tenant:kbs:Bildirim');
      expect(explicitReq.endpointSource).toBe('EXPLICIT_OVERRIDE');
      expect(explicitReq.soapActionSource).toBe('EXPLICIT_OVERRIDE');
    } finally {
      for (const k of envKeys) {
        if (savedEnv[k] === undefined) {
          delete process.env[k];
        } else {
          process.env[k] = savedEnv[k];
        }
      }
    }

    // 4d. KVKK shredder cites TTK Art. 82 (10-year commercial book retention) & VUK Art. 253 (5-year tax record retention)
    const fx = await seedTenantFixture('2026-08-01');
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await keyRepo.ensureOrLoadSubjectDekTx(client, {
        profileId: fx.profileAId,
        tenantId: fx.tenantId,
      });
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code,
           arrival_date, departure_date, reservation_status, adult_count, child_count,
           board_basis_code, agreed_total_try
         ) VALUES (
           $1::uuid, $2::uuid, 'PNR-KVKK-W18S5', $3::uuid, $4::uuid, $5::uuid, 'DIRECT',
           '2026-08-01', '2026-08-05', 'CHECKED_IN', 1, 0, 'RO', 10000.00
         )`,
        [crypto.randomUUID(), fx.tenantId, fx.profileAId, fx.unit101Id, fx.categoryId],
      );
    });

    let caughtErr: unknown = null;
    try {
      await keyRepo.shredSubjectEncryptionKeyAndProfile({
        profileId: fx.profileAId,
        tenantId: fx.tenantId,
        referenceDateIso: '2026-08-01T12:00:00Z',
      });
    } catch (err) {
      caughtErr = err;
    }
    expect(caughtErr).toBeInstanceOf(KvkkFiscalRetentionError);
    const errMsg = (caughtErr as Error).message;
    expect(errMsg).toContain('TTK Art. 82 (10-year commercial book retention)');
    expect(errMsg).toContain('VUK Art. 253 (5-year tax record retention)');
  });
});
