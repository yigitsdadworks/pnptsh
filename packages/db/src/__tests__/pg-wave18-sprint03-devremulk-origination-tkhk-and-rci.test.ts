/**
 * Wave-18 Sprint 03 — Devremülk Origination, Withdrawal-Form Delivery,
 * Unified TKHK 6502 1-Yr Cooling-Off Gates, RCI Annual Election & Elektra Timeshare Cutover
 * (Zero-Mock Live PostgreSQL 17.11 Integration Suite)
 *
 * Closes: O-P0-2, O-P1-3, O-P1-7, O-P2-9
 */

import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Money } from '@panoptesh/kernel';
import {
  DynamicDomainTableRepository,
  PostgresPoolSqlDriver,
  TimeshareConflictError,
  TimeshareHoaRepository,
  WebTapuGateError,
} from '../index.js';
import { ingestElektraExportsToPostgresAsync } from '../../../../tools/elektra-cutover-cli/src/index.js';

const TEST_DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-18 Sprint 03: Devremülk Origination, TKHK 6502 STABLE Late-Delivery Gates, RCI Election & Elektra Cutover', () => {
  let driver: PostgresPoolSqlDriver;
  let tsRepo: TimeshareHoaRepository;
  let dynRepo: DynamicDomainTableRepository;
  const createdTenantIds: string[] = [];

  beforeAll(() => {
    driver = new PostgresPoolSqlDriver({ connectionString: TEST_DB_URL, max: 10 });
    tsRepo = new TimeshareHoaRepository(driver);
    dynRepo = new DynamicDomainTableRepository(driver);
  });

  afterAll(async () => {
    for (const tid of createdTenantIds) {
      await driver
        .query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tid])
        .catch(() => undefined);
    }
    await driver.close();
  });

  async function seedTenantFixtures(tag: string) {
    const tenantId = crypto.randomUUID();
    createdTenantIds.push(tenantId);
    const devVknId = crypto.randomUUID();
    const hoaVknId = crypto.randomUUID();
    const blockId = crypto.randomUUID();
    const categoryId = crypto.randomUUID();
    const unitId = crypto.randomUUID();
    const buyerProfileId = crypto.randomUUID();
    const resaleBuyerProfileId = crypto.randomUUID();
    const makerUserId = crypto.randomUUID();
    const checkerUserId = crypto.randomUUID();
    const systemAuditUserId = crypto.randomUUID();

    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const unitNumber = `TS-${suffix}`;
    const vknBase = String(Math.floor(100000000 + Math.random() * 800000000));

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, $3, '2026-11-15'::date, 'TRY')`,
        [tenantId, `W18S3-${suffix}`, `Wave18 Sprint03 Resort ${tag}`],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, entity_role, tax_office_name, vkn_tax_number,
           legal_title, logo_company_nr, logo_period_nr
         ) VALUES
           ($1::uuid, $3::uuid, 'TIMESHARE_DEVELOPER', 'Afyon VD', $4, 'Wave18 Dev A.S.', 301, 1),
           ($2::uuid, $3::uuid, 'TIMESHARE_HOA', 'Afyon VD', $5, 'Wave18 Site Yonetimi', 201, 1)`,
        [devVknId, hoaVknId, tenantId, `${vknBase}1`, `${vknBase}2`],
      );

      await client.query(
        `UPDATE public.resort_tenant_campus SET seller_vkn_id = $2::uuid WHERE tenant_id = $1::uuid`,
        [tenantId, devVknId],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES ($1::uuid, $2::uuid, $3, 'Timeshare Block A', 'HOTEL_WING', 'POLICE_EGM', 'TESIS-W18S3')`,
        [blockId, tenantId, `BLK-${suffix}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite 1+1', 2, 4, 2, 1)`,
        [categoryId, tenantId, `CAT-${suffix}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 2, 'S1', 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, categoryId, devVknId, unitNumber],
      );

      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name, birth_date
         ) VALUES
           ($1::uuid, $3::uuid, 'TCKN', NULL, 'TR', 'Mehmet', 'Yilmaz', '1980-05-12'::date),
           ($2::uuid, $3::uuid, 'TCKN', NULL, 'TR', 'Ayse', 'Kaya', '1985-08-20'::date)`,
        [buyerProfileId, resaleBuyerProfileId, tenantId],
      );

      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, department_no, role_code, privilege_tier, is_active
         ) VALUES
           ($1::uuid, $4::uuid, $5, 'Maker Agent', 14, 'TS_SALES_AGENT', 10, true),
           ($2::uuid, $4::uuid, $6, 'Checker Supervisor', 14, 'TS_SALES_DIRECTOR', 20, true),
           ($3::uuid, $4::uuid, 'system.audit', 'System Audit Actor', 19, 'SYSTEM_AUDIT', 10, true)`,
        [
          makerUserId,
          checkerUserId,
          systemAuditUserId,
          tenantId,
          `maker_${suffix.toLowerCase()}`,
          `checker_${suffix.toLowerCase()}`,
        ],
      );
    });

    return {
      tenantId,
      devVknId,
      hoaVknId,
      unitId,
      unitNumber,
      buyerProfileId,
      resaleBuyerProfileId,
      makerUserId,
      checkerUserId,
      systemAuditUserId,
    };
  }

  it('verifies public.effective_tkhk6502_cooling_off_end volatility is STABLE (provolatile = s) and late-delivery recompute is exact', async () => {
    const fnRes = await driver.query<{ provolatile: string }>(
      `SELECT p.provolatile::text AS provolatile
         FROM pg_proc p
         JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname = 'effective_tkhk6502_cooling_off_end'`,
    );
    expect(fnRes.rows[0]?.provolatile).toBe('s');

    const evalRes = await driver.query<{
      null_end: string | null;
      undelivered_end: string;
      day30_delivered_end: string;
      day370_capped_end: string;
      expected_day44: string;
      expected_cap: string;
    }>(
      `WITH base AS (
         SELECT '2026-01-01T10:00:00Z'::timestamptz AS signed_at,
                '2026-01-15T10:00:00Z'::timestamptz AS base_end
       )
       SELECT
         public.effective_tkhk6502_cooling_off_end(NULL, signed_at, NULL)::text AS null_end,
         public.effective_tkhk6502_cooling_off_end(base_end, signed_at, NULL)::text AS undelivered_end,
         public.effective_tkhk6502_cooling_off_end(base_end, signed_at, signed_at + INTERVAL '30 days')::text AS day30_delivered_end,
         public.effective_tkhk6502_cooling_off_end(base_end, signed_at, signed_at + INTERVAL '370 days')::text AS day370_capped_end,
         (signed_at + INTERVAL '44 days')::text AS expected_day44,
         (signed_at + INTERVAL '1 year' + INTERVAL '14 days')::text AS expected_cap
       FROM base`,
    );
    const row = evalRes.rows[0]!;
    expect(row.null_end).toBeNull();
    expect(row.undelivered_end).toBe(row.expected_cap);
    expect(row.day30_delivered_end).toBe(row.expected_day44);
    expect(row.day370_capped_end).toBe(row.expected_cap);
  });

  it('originates Devremülk contract (period_nights >= 15), rejects < 15 & self-approval, recomputes late delivery on day 30 to day 44 with audit, and gates senet schedule', async () => {
    const fx = await seedTenantFixtures('origination');

    // 1. Reject period_nights < 15 (KMK Art. 59)
    await expect(
      tsRepo.originateTimeshareContractAndSenets(fx.tenantId, {
        contractNo: 'DM-REJECT-7D',
        buyerProfileId: fx.buyerProfileId,
        unitId: fx.unitId,
        sellerVknId: fx.devVknId,
        annualPeriodNo: 5,
        periodNights: 7,
        agreedPriceTry: Money.from('320000.00', 'TRY'),
        signedAtIso: new Date(Date.now() - 40 * 86_400_000).toISOString(),
        makerUserId: fx.makerUserId,
        checkerUserId: fx.checkerUserId,
      }),
    ).rejects.toMatchObject({ code: 'KMK_59_MIN_15_DAYS_VIOLATION', statusCode: 400 });

    // 2. Reject Maker === Checker self-approval
    await expect(
      tsRepo.originateTimeshareContractAndSenets(fx.tenantId, {
        contractNo: 'DM-REJECT-SELF',
        buyerProfileId: fx.buyerProfileId,
        unitId: fx.unitId,
        sellerVknId: fx.devVknId,
        annualPeriodNo: 5,
        periodNights: 15,
        agreedPriceTry: '320000.00',
        signedAtIso: new Date(Date.now() - 40 * 86_400_000).toISOString(),
        makerUserId: fx.makerUserId,
        checkerUserId: fx.makerUserId,
      }),
    ).rejects.toMatchObject({ code: 'MAKER_CHECKER_SELF_APPROVAL_FORBIDDEN', statusCode: 403 });

    // 3. Reject raw generic CRUD insert on timeshare_deed_contract with explicit canonical endpoint hint
    await expect(
      dynRepo.insertRow(
        fx.tenantId,
        'timeshare_deed_contract',
        { contract_no: 'RAW-BYPASS-01', period_nights: 15 },
        { actorUserId: fx.makerUserId },
      ),
    ).rejects.toThrow(/POST \/api\/timeshare\/contracts/);

    // 4. Originate valid contract signed 40 days ago (withdrawal_form_delivered_at IS NULL -> 1-yr extended cooling-off active)
    const signedAt = new Date(Date.now() - 40 * 86_400_000);
    const created = await tsRepo.originateTimeshareContractAndSenets(fx.tenantId, {
      contractNo: 'DM-2026-ORIG-01',
      buyerProfileId: fx.buyerProfileId,
      unitId: fx.unitId,
      sellerVknId: fx.devVknId,
      annualPeriodNo: 10,
      periodNights: 15,
      agreedPriceTry: Money.from('450000.00', 'TRY'),
      signedAtIso: signedAt.toISOString(),
      makerUserId: fx.makerUserId,
      checkerUserId: fx.checkerUserId,
    });
    expect(created.contractStatus).toBe('COOLING_OFF_14D');
    expect(created.periodNights).toBe(15);
    expect(created.auditEventUuid).toMatch(/^[0-9a-f-]{36}$/i);

    // 5. Issuing senets while withdrawal_form_delivered_at IS NULL fails closed
    await expect(
      tsRepo.issuePromissorySenetSchedule(fx.tenantId, {
        tsContractId: created.tsContractId,
        installments: [
          { installmentSeqNo: 1, dueDate: '2027-01-15', amountTry: '25000.00' },
        ],
        actorUserId: fx.checkerUserId,
      }),
    ).rejects.toMatchObject({ code: 'TKHK6502_COOLING_OFF_NO_DEBT', statusCode: 409 });

    // 6. Record late withdrawal-form delivery on day 30 -> cooling_off_ends_at recomputed to day 44 (4 days in future!)
    const day30 = new Date(signedAt.getTime() + 30 * 86_400_000);
    const day44ExpectedMs = signedAt.getTime() + 44 * 86_400_000;
    const delivery = await tsRepo.recordWithdrawalFormDelivery(fx.tenantId, {
      tsContractId: created.tsContractId,
      withdrawalFormDeliveredAtIso: day30.toISOString(),
      preContractInfoDeliveredAtIso: signedAt.toISOString(),
      deliveryEvidenceRef: 'PTT-KEP-2026-998811',
      actorUserId: fx.checkerUserId,
    });
    expect(Math.abs(Date.parse(delivery.effectiveCoolingOffEndsAt) - day44ExpectedMs)).toBeLessThan(2000);
    expect(delivery.auditEventUuid).toMatch(/^[0-9a-f-]{36}$/i);

    // Verify audit_trail_events row persisted
    const auditRes = await driver.withTenantTransaction(fx.tenantId, async (client) =>
      client.query<{ action_type: string; delivery_ref: string | null }>(
        `SELECT action_type, public_diff_jsonb->>'deliveryEvidenceRef' AS delivery_ref
           FROM public.audit_trail_events
          WHERE tenant_id = $1::uuid AND aggregate_id = $2::uuid
          ORDER BY shard_seq_no ASC`,
        [fx.tenantId, created.tsContractId],
      ),
    );
    expect(auditRes.rows.map((r) => r.action_type)).toEqual([
      'TS_CONTRACT_ORIGINATED',
      'TS_WITHDRAWAL_FORM_DELIVERED',
    ]);
    expect(auditRes.rows[1]?.delivery_ref).toBe('PTT-KEP-2026-998811');

    // 7. Still within day 44 cooling-off (signed 40d ago, ends at day 44) -> senet issuance STILL blocked!
    await expect(
      tsRepo.issuePromissorySenetSchedule(fx.tenantId, {
        tsContractId: created.tsContractId,
        installments: [
          { installmentSeqNo: 1, dueDate: '2027-01-15', amountTry: '25000.00' },
        ],
        actorUserId: fx.checkerUserId,
      }),
    ).rejects.toMatchObject({ code: 'TKHK6502_COOLING_OFF_NO_DEBT', statusCode: 409 });

    // 8. Originate a matured contract (signed 40d ago, delivered on day 5 -> expired on day 19, 21 days ago) -> senets succeed!
    const matured = await tsRepo.originateTimeshareContractAndSenets(fx.tenantId, {
      contractNo: 'DM-2026-MATURED-01',
      buyerProfileId: fx.buyerProfileId,
      unitId: fx.unitId,
      sellerVknId: fx.devVknId,
      annualPeriodNo: 11,
      periodNights: 15,
      agreedPriceTry: '450000.00',
      signedAtIso: signedAt.toISOString(),
      withdrawalFormDeliveredAtIso: new Date(signedAt.getTime() + 5 * 86_400_000).toISOString(),
      withdrawalFormDeliveryRef: 'NOTER-YEVMIYE-4412',
      makerUserId: fx.makerUserId,
      checkerUserId: fx.checkerUserId,
    });

    const senetSchedule = await tsRepo.issuePromissorySenetSchedule(fx.tenantId, {
      tsContractId: matured.tsContractId,
      installments: [
        { installmentSeqNo: 1, dueDate: '2027-01-15', amountTry: '150000.00' },
        { installmentSeqNo: 2, dueDate: '2027-02-15', amountTry: '150000.00' },
      ],
      actorUserId: fx.checkerUserId,
    });
    expect(senetSchedule.senets).toHaveLength(2);
    expect(senetSchedule.senets[0]?.amountTry).toBe('150000.00');
  });

  it('enforces unified 1-yr extended cooling-off on Aidat, WebTapu transfer, and Usage/RCI election, and records RCI deposit without mutating contract_status', async () => {
    const fx = await seedTenantFixtures('unified-gates');

    // Contract signed 20 days ago, raw cooling_off_ends_at = 6 days ago, but withdrawal_form_delivered_at IS NULL!
    // Effective cooling-off is signed_at + 1y + 14d (ACTIVE).
    const signed20dAgo = new Date(Date.now() - 20 * 86_400_000);
    const created = await tsRepo.originateTimeshareContractAndSenets(fx.tenantId, {
      contractNo: 'DM-2026-UNIFIED-01',
      buyerProfileId: fx.buyerProfileId,
      unitId: fx.unitId,
      sellerVknId: fx.devVknId,
      annualPeriodNo: 12,
      periodNights: 15,
      agreedPriceTry: '380000.00',
      signedAtIso: signed20dAgo.toISOString(),
      makerUserId: fx.makerUserId,
      checkerUserId: fx.checkerUserId,
    });

    // 1. Aidat payment blocked by unified effective_tkhk6502_cooling_off_end()
    await expect(
      tsRepo.postAidatPartialPaymentFifo(fx.tenantId, {
        tsContractId: created.tsContractId,
        paidAmountTry: '1000.00',
        paymentMethod: 'BANK_EFT',
      }),
    ).rejects.toMatchObject({ code: 'TKHK6502_COOLING_OFF_NO_PAYMENT' });

    // 2. Usage election / RCI deposit blocked by unified effective_tkhk6502_cooling_off_end()
    await expect(
      tsRepo.lockAnnualUsageElection(fx.tenantId, {
        tsContractId: created.tsContractId,
        usageYear: 2027,
        electionPath: 'DEPOSITED_RCI',
      }),
    ).rejects.toMatchObject({ code: 'TKHK6502_COOLING_OFF_ACTIVE', statusCode: 409 });

    // 3. WebTapu transfer blocked by unified effective_tkhk6502_cooling_off_end()
    await expect(
      tsRepo.executeWebTapuResaleTransfer(fx.tenantId, {
        tsContractId: created.tsContractId,
        buyerProfileId: fx.resaleBuyerProfileId,
        webtapuApplicationNo: 'WT-2026-99001',
        actorUserId: fx.checkerUserId,
      }),
    ).rejects.toThrow(WebTapuGateError);

    // 4. Now record withdrawal-form delivery at signing (20 days ago -> expired 6 days ago)
    await tsRepo.recordWithdrawalFormDelivery(fx.tenantId, {
      tsContractId: created.tsContractId,
      withdrawalFormDeliveredAtIso: signed20dAgo.toISOString(),
      deliveryEvidenceRef: 'SIGNED-AT-DESK-001',
      actorUserId: fx.checkerUserId,
    });

    // Mark contract ACTIVE to prove RCI deposit preserves contract_status = 'ACTIVE'
    await driver.withTenantTransaction(fx.tenantId, async (client) => {
      await client.query(
        `UPDATE public.timeshare_deed_contract
            SET contract_status = 'ACTIVE'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [fx.tenantId, created.tsContractId],
      );
    });

    // 5. Post-cooling-off RCI deposit succeeds & records in ts_annual_usage_election without mutating contract_status
    const rciElection = await tsRepo.lockAnnualUsageElection(fx.tenantId, {
      tsContractId: created.tsContractId,
      usageYear: 2027,
      electionPath: 'DEPOSITED_RCI',
      rciSpacebankRef: 'RCI-2027-SPACE-777',
    });
    expect(rciElection.electionPath).toBe('DEPOSITED_RCI');
    expect(rciElection.rciSpacebankRef).toBe('RCI-2027-SPACE-777');

    const dbCheck = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const cRow = await client.query<{ contract_status: string }>(
        `SELECT contract_status FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [fx.tenantId, created.tsContractId],
      );
      const eRow = await client.query<{ election_path: string; election_type: string | null; rci_deposit_ref: string | null }>(
        `SELECT election_path, election_type, rci_deposit_ref
           FROM public.ts_annual_usage_election
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid AND usage_year = 2027`,
        [fx.tenantId, created.tsContractId],
      );
      return { contractStatus: cRow.rows[0]?.contract_status, election: eRow.rows[0] };
    });

    expect(dbCheck.contractStatus).toBe('ACTIVE');
    expect(dbCheck.election?.election_path).toBe('DEPOSITED_RCI');
    expect(dbCheck.election?.election_type).toBe('DEPOSITED_RCI');
    expect(dbCheck.election?.rci_deposit_ref).toBe('RCI-2027-SPACE-777');
  });

  it('persists Elektra timeshare contracts, senets & aidat opening balances idempotently and rolls back cleanly under --dry-run', async () => {
    const fx = await seedTenantFixtures('elektra-cutover');

    const timesharePayload = [
      {
        deedContractId: 'ELK-DM-2025-0088',
        ownerFullName: 'Kemal Demir',
        ownerTcknOrVkn: '10000000146',
        unitNumber: fx.unitNumber,
        annualPeriodNo: 8,
        periodNights: 15,
        totalContractPriceTry: '420000.00',
        contractDate: '2025-06-01',
        coolingOffLockedUntil: '2025-06-15T23:59:59Z',
        coolingOffStatus: 'UNLOCKED_MATURED' as const,
        withdrawalFormDeliveredAt: '2025-06-01T12:00:00Z',
        preContractInfoDeliveredAt: '2025-06-01T11:30:00Z',
        senetNotes: [
          {
            senetNumber: 'SNT-ELK-0088-01',
            installmentNo: 1,
            dueDate: '2026-12-15',
            nominalAmount: Money.from('35000.00', 'TRY'),
            protestStatus: 'CLEAN' as const,
          },
          {
            senetNumber: 'SNT-ELK-0088-02',
            installmentNo: 2,
            dueDate: '2027-01-15',
            nominalAmount: Money.from('35000.00', 'TRY'),
            protestStatus: 'PROTESTED' as const,
          },
        ],
        aidatOpeningBalances: [
          {
            aidatSourceId: 'AIDAT-2026-M10',
            fiscalYear: 2026,
            billingYearMonth: '2026-10',
            dueDate: '2026-10-15',
            principalAmountTry: '4500.00',
            paidPrincipalTry: '1500.00',
            simpleDelayCompTry: '150.00',
          },
        ],
      },
    ];

    // 1. Dry-run rolls back cleanly
    const dryReport = await ingestElektraExportsToPostgresAsync(driver, fx.tenantId, {
      timeshares: timesharePayload,
      sellerVknId: fx.devVknId,
      hoaVknId: fx.hoaVknId,
      dryRun: true,
    });
    expect(dryReport.dryRun).toBe(true);
    expect(dryReport.rolledBack).toBe(true);
    expect(dryReport.timesharesInserted).toBe(1);
    expect(dryReport.senetsInserted).toBe(2);
    expect(dryReport.aidatBalancesInserted).toBe(1);

    const afterDryCounts = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const c = await client.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid`, [fx.tenantId]);
      const s = await client.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM public.promissory_senet_note WHERE tenant_id = $1::uuid`, [fx.tenantId]);
      const a = await client.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM public.hoa_aidat_installment_accrual WHERE tenant_id = $1::uuid`, [fx.tenantId]);
      return { contracts: c.rows[0]!.cnt, senets: s.rows[0]!.cnt, aidat: a.rows[0]!.cnt };
    });
    expect(afterDryCounts).toEqual({ contracts: 0, senets: 0, aidat: 0 });

    // 2. Live run persists contract, senets, and Logo-safe OPENING_BALANCE_FORWARD aidat
    const liveReport1 = await ingestElektraExportsToPostgresAsync(driver, fx.tenantId, {
      timeshares: timesharePayload,
      sellerVknId: fx.devVknId,
      hoaVknId: fx.hoaVknId,
      dryRun: false,
    });
    expect(liveReport1.rolledBack).toBe(false);
    expect(liveReport1.timesharesInserted).toBe(1);
    expect(liveReport1.senetsInserted).toBe(2);
    expect(liveReport1.aidatBalancesInserted).toBe(1);

    // 3. Second live run is 100% idempotent
    const liveReport2 = await ingestElektraExportsToPostgresAsync(driver, fx.tenantId, {
      timeshares: timesharePayload,
      sellerVknId: fx.devVknId,
      hoaVknId: fx.hoaVknId,
      dryRun: false,
    });
    expect(liveReport2.timesharesInserted).toBe(0);
    expect(liveReport2.timesharesUpdated).toBe(1);
    expect(liveReport2.senetsInserted).toBe(0);
    expect(liveReport2.aidatBalancesInserted).toBe(0);

    const afterLive = await driver.withTenantTransaction(fx.tenantId, async (client) => {
      const c = await client.query<{ contract_no: string; withdrawal_form_delivered_at: string | null }>(
        `SELECT contract_no, withdrawal_form_delivered_at::text FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid`,
        [fx.tenantId],
      );
      const s = await client.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM public.promissory_senet_note WHERE tenant_id = $1::uuid`, [fx.tenantId]);
      const a = await client.query<{ settlement_source: string; principal_amount_try: string }>(
        `SELECT settlement_source, principal_amount_try::text FROM public.hoa_aidat_installment_accrual WHERE tenant_id = $1::uuid`,
        [fx.tenantId],
      );
      return { contracts: c.rows, senetsCount: s.rows[0]!.cnt, aidat: a.rows };
    });
    expect(afterLive.contracts).toHaveLength(1);
    expect(afterLive.contracts[0]?.contract_no).toBe('ELK-DM-2025-0088');
    expect(afterLive.contracts[0]?.withdrawal_form_delivered_at).not.toBeNull();
    expect(afterLive.senetsCount).toBe(2);
    expect(afterLive.aidat).toHaveLength(1);
    expect(afterLive.aidat[0]?.settlement_source).toBe('OPENING_BALANCE_FORWARD');
    expect(afterLive.aidat[0]?.principal_amount_try).toBe('4500.00');
  });
});
