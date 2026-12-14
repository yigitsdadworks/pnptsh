import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
} from '../index.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

async function seedTenantFixture(
  driver: PostgresPoolSqlDriver,
  opts: {
    readonly tenantId: string;
    readonly businessDate: string;
    readonly grossNightlyTry?: number;
    readonly reservationStatus?: 'CHECKED_IN' | 'CONFIRMED';
    readonly taxRows: ReadonlyArray<{
      readonly taxTypeCode: string;
      readonly ratePercent: number;
      readonly effectiveFrom: string;
      readonly effectiveTo?: string | null;
    }>;
  },
): Promise<{
  readonly tenantId: string;
  readonly reservationId: string;
  readonly unitId: string;
  readonly staffUserId: string;
  readonly vknId: string;
}> {
  const suf = opts.tenantId.slice(0, 8);
  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const staffUserId = crypto.randomUUID();
  const packageId = crypto.randomUUID();
  const cancelPolicyId = crypto.randomUUID();
  const ratePlanId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();

  const arrivalDate = opts.businessDate;
  const departureDateObj = new Date(`${opts.businessDate}T00:00:00Z`);
  departureDateObj.setUTCDate(departureDateObj.getUTCDate() + 2);
  const departureDate = departureDateObj.toISOString().slice(0, 10);

  await driver.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, $3, $4::date)`,
      [opts.tenantId, `W703_${suf}`, `Wave7 Sprint03 Resort ${suf}`, opts.businessDate],
    );
    await client.query(
      `INSERT INTO public.legal_entity_vkn
         (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
       VALUES ($1::uuid, $2::uuid, $3, 'Wave7 Sprint03 Hospitality AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
      [vknId, opts.tenantId, `73${String(crypto.randomInt(10_000_000, 99_999_999))}`],
    );
    await client.query(
      `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
       VALUES ($1::uuid, $2::uuid, $3, 'Sprint03 Wing', 'HOTEL_WING')`,
      [blockId, opts.tenantId, `B73_${suf}`],
    );
    await client.query(
      `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
       VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 3, 2)`,
      [categoryId, opts.tenantId, `C73_${suf}`],
    );
    await client.query(
      `INSERT INTO public.physical_unit
         (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
       VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 1, 'SEC-1', $5::uuid, $6, 'INSPECTED')`,
      [
        unitId,
        opts.tenantId,
        '301',
        blockId,
        categoryId,
        opts.reservationStatus === 'CONFIRMED' ? 'VACANT' : 'OCCUPIED',
      ],
    );
    await client.query(
      `INSERT INTO public.golden_profile
         (profile_id, tenant_id, citizenship_country, first_name, last_name, tckn_or_passport, gender, birth_date)
       VALUES ($1::uuid, $2::uuid, 'TR', 'Selin', 'Kaya', '10000000146', 'K', '1990-05-15')`,
      [profileId, opts.tenantId],
    );
    await client.query(
      `INSERT INTO public.iam_staff_user (user_id, tenant_id, username, full_name, role_code, department_no, supervisor_override_cap)
       VALUES ($1::uuid, $2::uuid, $3, 'Night Auditor', 'NIGHT_AUDITOR', 10, 5000.00)`,
      [staffUserId, opts.tenantId, `auditor_${suf}`],
    );
    await client.query(
      `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
       VALUES ($1::uuid, $2::uuid, $3, 'Bed and Breakfast')`,
      [packageId, opts.tenantId, `PK73_${suf}`],
    );
    await client.query(
      `INSERT INTO public.cancellation_deposit_policy (policy_id, tenant_id, policy_code, late_cancel_penalty_type)
       VALUES ($1::uuid, $2::uuid, $3, 'FIRST_NIGHT')`,
      [cancelPolicyId, opts.tenantId, `PL73_${suf}`],
    );
    await client.query(
      `INSERT INTO public.rms_rate_plan (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
       VALUES ($1::uuid, $2::uuid, $3, 'BAR 03', $4::uuid, $5::uuid)`,
      [ratePlanId, opts.tenantId, `RP73_${suf}`, packageId, cancelPolicyId],
    );

    for (const row of opts.taxRows) {
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule
           (tenant_id, tax_type_code, rate_percent, effective_from, effective_to)
         VALUES ($1::uuid, $2, $3::numeric(8,4), $4::date, $5::date)`,
        [opts.tenantId, row.taxTypeCode, row.ratePercent, row.effectiveFrom, row.effectiveTo ?? null],
      );
    }

    const grossNightly = opts.grossNightlyTry ?? 11100.0;
    const breakdown = JSON.stringify({ [opts.businessDate]: grossNightly });
    await client.query(
      `INSERT INTO public.reservation_master
         (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
          rate_plan_id, channel_source_code, arrival_date, departure_date, reservation_status,
          agreed_total_try, agreed_nightly_breakdown_jsonb)
       VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid,
               $7::uuid, 'DIRECT', $8::date, $9::date, $10,
               $11::numeric(18,2), $12::jsonb)`,
      [
        reservationId,
        opts.tenantId,
        `W703-${suf}`,
        profileId,
        categoryId,
        unitId,
        ratePlanId,
        arrivalDate,
        departureDate,
        opts.reservationStatus ?? 'CHECKED_IN',
        grossNightly * 2,
        breakdown,
      ],
    );
  });

  return { tenantId: opts.tenantId, reservationId, unitId, staffUserId, vknId };
}

describe('Wave-7 Sprint 03 — Live PostgreSQL Tax Base (D1) & Fail-Closed Rate Schedule', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);
  const lifecycleRepo = new ReservationLifecycleRepository(driver);

  const savedBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  const savedKvkkKek = process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];

  beforeAll(() => {
    if (!process.env['PANOPTES_PII_BLIND_INDEX_KEY']) {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = 'wave7-sprint03-test-blind-key-0000000000000000';
    }
    if (!process.env['PANOPTESH_KVKK_MASTER_KEK_HEX']) {
      process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = '0123456789abcdef'.repeat(4);
    }
  });

  afterAll(async () => {
    if (savedBlindKey === undefined) {
      delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    } else {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = savedBlindKey;
    }
    if (savedKvkkKek === undefined) {
      delete process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];
    } else {
      process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = savedKvkkKek;
    }
    await driver.close();
  });

  it('(a) night-audit rollover at KDV 10% and KONAK 1% posts 600.01.001=10000.00, 391.01.010=1000.00, 360.02.001=100.00 for gross 11100.00', async () => {
    const tenantId = crypto.randomUUID();
    const { staffUserId } = await seedTenantFixture(driver, {
      tenantId,
      businessDate: '2026-12-15',
      grossNightlyTry: 11100.0,
      taxRows: [
        { taxTypeCode: 'KDV_ACCOMMODATION', ratePercent: 10, effectiveFrom: '2026-01-01' },
        { taxTypeCode: 'KONAKLAMA_VERGISI', ratePercent: 1, effectiveFrom: '2026-05-01', effectiveTo: '2027-12-31' },
      ],
    });

    await folioRepo.executeNightAuditRollover(tenantId, staffUserId, {
      roleCode: 'NIGHT_AUDITOR',
    });

    const rows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        credit_amount_try: string;
        kdv_rate_pct: string;
        konaklama_tax_rate_pct: string;
      }>(
        `SELECT logo_gl_account_code, credit_amount_try::numeric(18,2)::text,
                kdv_rate_pct::numeric(5,2)::text, konaklama_tax_rate_pct::numeric(5,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND entry_direction = 'C'`,
        [tenantId],
      );
      return r.rows;
    });

    const byGl = new Map(rows.map((r) => [r.logo_gl_account_code, r]));
    expect(byGl.get('600.01.001')?.credit_amount_try).toBe('10000.00');
    expect(byGl.get('391.01.010')?.credit_amount_try).toBe('1000.00');
    expect(byGl.get('360.02.001')?.credit_amount_try).toBe('100.00');
  });

  it('(a2) effective dating: KONAK 1% through 2027-12-31 and 2% from 2028-01-01 uses 2% on business date 2028-01-01', async () => {
    const tenantId = crypto.randomUUID();
    const { staffUserId } = await seedTenantFixture(driver, {
      tenantId,
      businessDate: '2028-01-01',
      grossNightlyTry: 11200.0,
      taxRows: [
        { taxTypeCode: 'KDV_ACCOMMODATION', ratePercent: 10, effectiveFrom: '2026-01-01' },
        { taxTypeCode: 'KONAKLAMA_VERGISI', ratePercent: 1, effectiveFrom: '2026-05-01', effectiveTo: '2027-12-31' },
        { taxTypeCode: 'KONAKLAMA_VERGISI', ratePercent: 2, effectiveFrom: '2028-01-01', effectiveTo: null },
      ],
    });

    await folioRepo.executeNightAuditRollover(tenantId, staffUserId, {
      roleCode: 'NIGHT_AUDITOR',
    });

    const rows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        credit_amount_try: string;
        konaklama_tax_rate_pct: string;
      }>(
        `SELECT logo_gl_account_code, credit_amount_try::numeric(18,2)::text,
                konaklama_tax_rate_pct::numeric(5,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND entry_direction = 'C'`,
        [tenantId],
      );
      return r.rows;
    });

    const byGl = new Map(rows.map((r) => [r.logo_gl_account_code, r]));
    expect(byGl.get('600.01.001')?.credit_amount_try).toBe('10000.00');
    expect(byGl.get('391.01.010')?.credit_amount_try).toBe('1000.00');
    expect(byGl.get('360.02.001')?.credit_amount_try).toBe('200.00');
    expect(byGl.get('360.02.001')?.konaklama_tax_rate_pct).toBe('2.00');
  });

  it('(b) tenant with no KDV schedule row fails rollover with STATUTORY_TAX_RATE_SCHEDULE_MISSING and posts nothing', async () => {
    const tenantId = crypto.randomUUID();
    const { staffUserId } = await seedTenantFixture(driver, {
      tenantId,
      businessDate: '2026-12-15',
      grossNightlyTry: 11100.0,
      taxRows: [],
    });

    await expect(
      folioRepo.executeNightAuditRollover(tenantId, staffUserId, {
        roleCode: 'NIGHT_AUDITOR',
      }),
    ).rejects.toThrow(/STATUTORY_TAX_RATE_SCHEDULE_MISSING/);

    const count = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
        [tenantId],
      );
      return Number(r.rows[0]?.cnt ?? '0');
    });
    expect(count).toBe(0);
  });

  it('(c) reservation-lifecycle postBalancedFolioChargeTx uses scheduled KDV 20% and KV 1%, not hardcoded 10% and 2%', async () => {
    const tenantId = crypto.randomUUID();
    const { reservationId, staffUserId } = await seedTenantFixture(driver, {
      tenantId,
      businessDate: '2026-12-15',
      reservationStatus: 'CONFIRMED',
      taxRows: [
        { taxTypeCode: 'KDV_ACCOMMODATION', ratePercent: 20, effectiveFrom: '2026-01-01' },
        { taxTypeCode: 'KONAKLAMA_VERGISI', ratePercent: 1, effectiveFrom: '2026-05-01', effectiveTo: '2027-12-31' },
      ],
    });

    await lifecycleRepo.transitionReservationStatus(tenantId, reservationId, 'CHECKED_IN', {
      actorUserId: staffUserId,
      earlyCheckInFeeTry: 12100,
      tcknOrPassport: '10000000146',
    });

    const rows = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        logo_gl_account_code: string;
        credit_amount_try: string;
        kdv_rate_pct: string;
        konaklama_tax_rate_pct: string;
      }>(
        `SELECT logo_gl_account_code, credit_amount_try::numeric(18,2)::text,
                kdv_rate_pct::numeric(5,2)::text, konaklama_tax_rate_pct::numeric(5,2)::text
         FROM public.folio_ledger_entry
         WHERE tenant_id = $1::uuid AND entry_direction = 'C'`,
        [tenantId],
      );
      return r.rows;
    });

    const byGl = new Map(rows.map((r) => [r.logo_gl_account_code, r]));
    expect(byGl.get('600.01.001')?.credit_amount_try).toBe('10000.00');
    expect(byGl.get('391.01.010')?.credit_amount_try).toBe('2000.00');
    expect(byGl.get('391.01.010')?.kdv_rate_pct).toBe('20.00');
    expect(byGl.get('360.02.001')?.credit_amount_try).toBe('100.00');
    expect(byGl.get('360.02.001')?.konaklama_tax_rate_pct).toBe('1.00');
  });
});
