import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  TimeshareHoaRepository,
  toDeterministicUuid,
} from '@panoptesh/db';
import { evaluateKmkArt31ProxyLimit } from '@panoptesh/domain';
import { RationalShare, mintSignedSessionToken } from '@panoptesh/kernel';
import { DevremulkOwnerPortalController } from '../index.js';
import { createGuestOwnerSuperAppServer } from '../guest-superapp-server.js';
import { DOMAIN_ROUTER_REGISTRY } from '../../../edge-api-server/src/routers/domain-routers.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 08 — Live HTTP + PG17.11 KMK Art. 31 5% Proxy Cap Parity, Direct Aidat Card/EFT Settlement & RCI Election Lock', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
  const tsHoaRepo = new TimeshareHoaRepository(driver);

  const tenantKey = `s08_e2e_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantUuid.slice(0, 8);
  const businessDate = '2026-08-14';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const ownerProfileId = crypto.randomUUID();
  const tsContractId = crypto.randomUUID();
  const tsContractNo = `DVR-S08-${suf.toUpperCase()}`;

  const testHmacSecret = `sprint08-hmac-secret-${suf}`;
  const staffCookie = mintSignedSessionToken(
    {
      actorId: crypto.randomUUID(),
      tenantUuid,
      tenantId: tenantKey,
      roleCode: 'D01_GENERAL_MANAGER',
      allowedVknIds: [vknId],
      sgkVerified: true,
      stationId: 'S08-TEST-STATION',
      issuedAtIso: new Date().toISOString(),
      expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    testHmacSecret,
  );

  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer>;
  let superAppBaseUrl = '';

  const listenServer = async (srv: import('node:http').Server): Promise<string> =>
    new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address() as AddressInfo;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

  beforeAll(async () => {
    process.env['PANOPTES_SESSION_SECRET'] = testHmacSecret;

    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `S08E_${suf}`, `Sprint08 SuperApp Resort ${suf}`, businessDate],
      );

      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 HOA AS', 'Bolu VD', 'HOA_ASSOCIATION', 1, 1)`,
        [vknId, tenantUuid, `88${String(Date.now()).slice(-8)}`],
      );

      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Block S08', 'TIMESHARE_BLOCK')`,
        [blockId, tenantUuid, `BS08_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite S08', 4, 2)`,
        [categoryId, tenantUuid, `CS08_${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 2, 'SEC-8', $5::uuid, 'VACANT', 'INSPECTED')`,
        [unitId, tenantUuid, `801-${suf.slice(0, 3)}`, blockId, categoryId],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, first_name, last_name, citizenship_country, email_address, mobile_phone_e164)
         VALUES ($1::uuid, $2::uuid, 'Kemal', 'Ozturk', 'TR', $3, '+905551008080')`,
        [ownerProfileId, tenantUuid, `kemal_${suf}@panoptes.test`],
      );

      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id,
           total_contract_price, signed_at, handwritten_ack_verified, cooling_off_ends_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 10, 15, 1, 1,
           1, 24, $6::uuid,
           520000.00, '2026-01-10T10:00:00Z', true, '2026-01-24T10:00:00Z', 'ACTIVE_DEEDED'
         )`,
        [tsContractId, tenantUuid, vknId, tsContractNo, unitId, ownerProfileId],
      );
    });

    // Accrue overdue June 2026 Aidat (500.00 TRY, due 2026-06-15 -> 60 days overdue on 2026-08-14 -> 50.00 TRY KMK Art. 20 delay comp)
    await tsHoaRepo.runMonthlyAidatAccrualBatch(tenantUuid, {
      billingYearMonth: '2026-06',
      totalBudgetTry: '500.00',
      dueDate: '2026-06-15',
      hoaVknId: vknId,
    });

    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      tenantId: tenantKey,
      sessionHmacSecret: testHmacSecret,
    });
    superAppBaseUrl = await listenServer(superAppServer);
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => superAppServer.close(() => resolve()));
    await driver.close();
  });

  it('enforces canonical KMK Art. 31 5% proxy cap across @panoptesh/domain, Edge API, and SuperApp (100 units -> 5 allowed, 6 rejected)', async () => {
    // 1. Canonical @panoptesh/domain helper
    expect(evaluateKmkArt31ProxyLimit(100, 5)).toMatchObject({
      allowed: true,
      maxProxiesAllowed: 5,
      statutoryRule: 'KMK_634_ART_31_FIVE_PCT',
    });
    expect(evaluateKmkArt31ProxyLimit(100, 6)).toMatchObject({
      allowed: false,
      maxProxiesAllowed: 5,
      exceededBy: 1,
      statutoryRule: 'KMK_634_ART_31_FIVE_PCT',
    });
    expect(evaluateKmkArt31ProxyLimit(40, 2)).toMatchObject({
      allowed: true,
      maxProxiesAllowed: 2,
      statutoryRule: 'KMK_634_ART_31_MAX_TWO',
    });
    expect(evaluateKmkArt31ProxyLimit(40, 3)).toMatchObject({
      allowed: false,
      maxProxiesAllowed: 2,
      exceededBy: 1,
      statutoryRule: 'KMK_634_ART_31_MAX_TWO',
    });

    // 2. SuperApp DevremulkOwnerPortalController on 100-unit resort: 6 proxies held -> 6th excluded
    const ctrl = new DevremulkOwnerPortalController();
    for (let i = 1; i <= 6; i++) {
      ctrl.castAssemblyBallot({
        ballotId: `BAL-${i}`,
        ownerId: `OWN-${i}`,
        agendaItemId: 'AG-2026-01',
        vote: 'KABUL',
        arsaPayi: RationalShare.from(1n, 1000n),
        proxyOwnerId: 'PROXY-HOLDER-A',
      });
    }
    const tally = ctrl.tallyAssemblyVote('AG-2026-01', 100, { enforceKmkArt31Caps: true });
    expect(tally.cappedProxiesCount).toBe(1);
    expect(tally.totalKabulOwners).toBe(5); // Exactly 5 proxies counted, 6th excluded!

    // 3. Edge API hoaAidatAndAssembly.castGeneralAssemblyArsaPayiVote on 100-unit resort
    const castVoteHandler =
      DOMAIN_ROUTER_REGISTRY.hoaAidatAndAssembly.procedures.castGeneralAssemblyArsaPayiVote.handler!;
    const mockCtx = {
      requestId: 'req-kmk-1',
      correlationId: 'corr-kmk-1',
      actorId: 'staff-1',
      scopeContext: { vknId: tenantKey },
    } as unknown as Parameters<typeof castVoteHandler>[1];

    const edgeAllowed = (await castVoteHandler(
      {
        tenantId: tenantKey,
        resolutionId: 'RES-100',
        ownerId: ownerProfileId,
        vote: 'FOR',
        totalIndependentUnits: 100,
        ownerShares: 5,
        heldProxyCount: 5,
        isProxyVote: true,
      },
      mockCtx,
    )) as { domainResult: Record<string, unknown> };
    expect(edgeAllowed.domainResult['voteAccepted']).toBe(true);
    expect(edgeAllowed.domainResult['effectiveVotingShares']).toBe(5);

    const edgeRejected = (await castVoteHandler(
      {
        tenantId: tenantKey,
        resolutionId: 'RES-100',
        ownerId: ownerProfileId,
        vote: 'FOR',
        totalIndependentUnits: 100,
        ownerShares: 6,
        heldProxyCount: 6,
        isProxyVote: true,
      },
      mockCtx,
    )) as { domainResult: Record<string, unknown> };
    expect(edgeRejected.domainResult['voteAccepted']).toBe(false);
    expect(edgeRejected.domainResult['rejectionCode']).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');

    // 4. Live HTTP :4103 SuperApp POST /api/superapp/assembly-vote on 100-unit resort
    const http5Res = await fetch(`${superAppBaseUrl}/api/superapp/assembly-vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        resolutionId: 'AG-HTTP-100',
        voterOwnerId: ownerProfileId,
        contractId: tsContractId,
        vote: 'KABUL',
        proxyRepresentativeId: 'PROXY-HTTP-1',
        totalResortOwners: 100,
        heldProxyCount: 5,
      }),
    });
    expect(http5Res.status).toBe(200);

    const http6Res = await fetch(`${superAppBaseUrl}/api/superapp/assembly-vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        resolutionId: 'AG-HTTP-100',
        voterOwnerId: ownerProfileId,
        contractId: tsContractId,
        vote: 'KABUL',
        proxyRepresentativeId: 'PROXY-HTTP-1',
        totalResortOwners: 100,
        heldProxyCount: 6,
      }),
    });
    expect(http6Res.status).toBe(400);
    const http6Json = (await http6Res.json()) as { ok: boolean; error: string };
    expect(http6Json.ok).toBe(false);
    expect(http6Json.error).toBe('KMK_ART_31_PROXY_CAP_EXCEEDED');
  });

  it('settles direct Owner Aidat payment via HTTP POST /api/superapp/pay-aidat into PG with FIFO interest-first & balanced GL', async () => {
    // Wave-4 Sprint 01: Card Aidat settlement requires a verified pay_by_link_intent (or live PCI Vault auth)
    const verifiedIntentId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.pay_by_link_intent (
           payment_intent_id, tenant_id, reservation_id, ts_contract_id, owner_profile_id,
           hold_generation_token, amount_requested, currency_code, installment_count,
           vpos_gateway_code, webhook_status, bank_rrn_auth_code, expires_at,
           payment_method, intent_type, payment_token_ref
         ) VALUES (
           $1::uuid, $2::uuid, NULL, $3::uuid, $4::uuid,
           $5::uuid, 550.00, 'TRY', 1,
           'GARANTI_VPOS', 'VERIFIED', 'VPOS-AUTH-9988', NOW() + INTERVAL '24 hours',
           '3DS_CREDIT_CARD', '3DS_PAYMENT', 'tok_aidat_9988'
         )`,
        [verifiedIntentId, tenantUuid, tsContractId, ownerProfileId, crypto.randomUUID()],
      );
    });

    const payRes = await fetch(`${superAppBaseUrl}/api/superapp/pay-aidat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        ownerId: ownerProfileId,
        contractId: tsContractId,
        amountTry: '550.00',
        paymentMethod: 'CARD_3DS',
        paymentDate: '2026-08-14',
        paymentIntentId: verifiedIntentId,
        cardTokenRef: 'tok_aidat_9988',
      }),
    });
    expect(payRes.status).toBe(200);
    const payJson = (await payRes.json()) as {
      ok: boolean;
      paymentId: string;
      journalBatchId: string;
      allocatedDelayCompTry: string;
      allocatedPrincipalTry: string;
      remainingAidatBalanceTry: string;
    };
    expect(payJson.ok).toBe(true);
    expect(payJson.allocatedDelayCompTry).toBe('50.00'); // 500 * 5% * (60/30) = 50.00 TRY
    expect(payJson.allocatedPrincipalTry).toBe('500.00');
    expect(payJson.remainingAidatBalanceTry).toBe('0.00');

    // Verify in PostgreSQL
    const dbCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const a = await client.query<{
        paid_principal_try: string;
        paid_delay_comp_try: string;
        accrual_status: string;
      }>(
        `SELECT paid_principal_try::text, paid_delay_comp_try::text, accrual_status
           FROM public.hoa_aidat_installment_accrual
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, tsContractId],
      );
      const gl = await client.query<{ sum_d: string; sum_c: string }>(
        `SELECT SUM(debit_amount_try)::text AS sum_d, SUM(credit_amount_try)::text AS sum_c
           FROM public.hoa_gl_journal_entry
          WHERE tenant_id = $1::uuid AND journal_batch_id = $2::uuid`,
        [tenantUuid, payJson.journalBatchId],
      );
      return { aidat: a.rows[0]!, gl: gl.rows[0]! };
    });
    expect(dbCheck.aidat.paid_principal_try).toBe('500.00');
    expect(dbCheck.aidat.paid_delay_comp_try).toBe('50.00');
    expect(dbCheck.aidat.accrual_status).toBe('SETTLED');
    expect(dbCheck.gl.sum_d).toBe('550.00');
    expect(dbCheck.gl.sum_c).toBe('550.00');
  });

  it('locks ts_annual_usage_election on HTTP POST /api/superapp/rci-deposit and rejects duplicate/conflicting calls with 409', async () => {
    const firstRes = await fetch(`${superAppBaseUrl}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        ownerId: ownerProfileId,
        contractId: tsContractId,
        usageYear: 2026,
        annualPeriodNumber: 10,
        periodDurationDays: 15,
        rciSpacebankDepositId: 'RCI-LIVE-2026-P10',
      }),
    });
    expect(firstRes.status).toBe(200);
    const firstJson = (await firstRes.json()) as {
      ok: boolean;
      election: { electionPath: string; electionStatus: string; usageYear: number };
    };
    expect(firstJson.ok).toBe(true);
    expect(firstJson.election.electionPath).toBe('DEPOSITED_RCI');
    expect(firstJson.election.electionStatus).toBe('LOCKED');

    // Duplicate RCI deposit for same contract & usageYear MUST be rejected with HTTP 409
    const secondRes = await fetch(`${superAppBaseUrl}/api/superapp/rci-deposit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: staffCookie,
      },
      body: JSON.stringify({
        ownerId: ownerProfileId,
        contractId: tsContractId,
        usageYear: 2026,
        annualPeriodNumber: 10,
        periodDurationDays: 15,
        rciSpacebankDepositId: 'RCI-DUPLICATE-2026-P10',
      }),
    });
    expect(secondRes.status).toBe(409);
    const secondJson = (await secondRes.json()) as { ok: boolean; error: string };
    expect(secondJson.ok).toBe(false);
    expect(secondJson.error).toBe('USAGE_ELECTION_ALREADY_LOCKED');
  });
});
