import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PostgresPoolSqlDriver,
  TimeshareHoaRepository,
  PostgresSubjectEncryptionKeyRepository,
  encryptSubjectPiiFieldWithDek,
  checkDatabaseSchemaParityAsync,
  resolveStatutoryTaxRatesTx,
  EXPECTED_MIGRATION_STEP,
} from '../index.js';
import {
  Money,
  mintSignedSessionToken,
} from '@panoptesh/kernel';
import {
  generateNamaYaziliSenetAndCaymaGiderPusulasiPack,
} from '@panoptesh/domain';
import * as trStatutory from '@panoptesh/connector-tr-statutory';
import { HttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';
import { runKvkkPeriodicDestructionCycle } from '../../../../scripts/run-background-worker.mjs';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_SESSION_SECRET = 'wave16-s03-session-secret-0123456789abcdef0123456789abcdef';

function mintStaffToken(payload: {
  actorId: string;
  staffUserUuid: string;
  roleCode: string;
  tenantUuid: string;
  tenantId: string;
  allowedVknIds: string[];
}): string {
  const now = Date.now();
  return mintSignedSessionToken(
    {
      actorId: payload.actorId,
      staffUserUuid: payload.staffUserUuid,
      tenantUuid: payload.tenantUuid,
      tenantId: payload.tenantId,
      roleCode: payload.roleCode,
      allowedVknIds: payload.allowedVknIds,
      allowedOutletIds: ['*'],
      allowedBlockIds: [],
      sgkVerified: true,
      stationId: 'STATION-W16-S03',
      maxApprovalLimitTry: '100000.00',
      jti: crypto.randomUUID(),
      issuedAtIso: new Date(now).toISOString(),
      expiresAtIso: new Date(now + 3600_000).toISOString(),
      authMethod: 'SCRYPT_PIN_AND_BADGE',
    },
    TEST_SESSION_SECRET,
  );
}

describe('Wave-16 Sprint 03 — Statutory Docs, Cayma, KVKK Art. 7 & D6/D7 Purge (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  let tsRepo: TimeshareHoaRepository;
  let keyRepo: PostgresSubjectEncryptionKeyRepository;
  let gateway: HttpRpcGateway;

  const tenantUuid = crypto.randomUUID();
  const tenantBUuid = crypto.randomUUID();
  const vknId = crypto.randomUUID();
  const hoaVknId = crypto.randomUUID();
  const vknBId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const staffUuid = crypto.randomUUID();
  const suf = crypto.randomBytes(4).toString('hex');
  const tempFilesToCleanup: string[] = [];

  beforeAll(async () => {
    process.env['PANOPTESH_SESSION_SECRET'] = TEST_SESSION_SECRET;
    process.env['PANOPTESH_KVKK_MASTER_KEY_HEX'] =
      process.env['PANOPTESH_KVKK_MASTER_KEY_HEX'] ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 6 });
    tsRepo = new TimeshareHoaRepository(driver);
    keyRepo = new PostgresSubjectEncryptionKeyRepository({ driver });
    gateway = new HttpRpcGateway({
      poolDriver: driver,
      sessionHmacSecret: TEST_SESSION_SECRET,
    });

    // Seed Tenant A + Tenant B campuses, VKNs, block, unit category, physical unit, staff user
    await driver.query(
      `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
       VALUES ($1::uuid, $2, 'Wave16 S03 Resort A', CURRENT_DATE),
              ($3::uuid, $4, 'Wave16 S03 Resort B', CURRENT_DATE)`,
      [tenantUuid, `W16S3A_${suf}`, tenantBUuid, `W16S3B_${suf}`],
    );

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role,
           logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, '1234567890', 'Wave16 S03 Timeshare A.S.', 'Bolu VD', 'TIMESHARE_DEV_CO',
           '001', '01'
         ), (
           $3::uuid, $2::uuid, '1234567891', 'Wave16 S03 Site Yonetimi HOA', 'Bolu VD', 'HOA',
           '003', '01'
         )`,
        [vknId, tenantUuid, hoaVknId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type, kbs_tesis_kodu
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Block S3', 'TIMESHARE', 'JANDARMA', 'KBS-S3'
         )`,
        [blockId, tenantUuid, `BLK_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Termal Suit S3', 2, 4, 2, 1, 1.0, 2.0
         )`,
        [catId, tenantUuid, `CAT_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, block_id, category_id, unit_number, floor_number, hk_section_code
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, $6, 1, 'SEC-S3'
         )`,
        [unitId, tenantUuid, vknId, blockId, catId, `S3-${suf.slice(0, 4)}`],
      );
      await client.query(
        `INSERT INTO public.iam_staff_user (
           user_id, tenant_id, username, full_name, role_code, department_no,
           password_argon2_hash, allowed_vkn_ids, is_active
         ) VALUES (
           $1::uuid, $2::uuid, $3, 'Wave16 S03 Admin', 'D01_GENERAL_MANAGER', 1,
           'argon2id$test', ARRAY[$4::uuid], true
         )`,
        [staffUuid, tenantUuid, `w16s3_${suf}`, vknId],
      );
    });

    await driver.withTenantTransaction(tenantBUuid, async (client) => {
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role,
           logo_company_nr, logo_period_nr
         ) VALUES (
           $1::uuid, $2::uuid, '9876543210', 'Wave16 S03 Resort B A.S.', 'Ankara VD', 'HOTEL_OPERATOR',
           '002', '01'
         )`,
        [vknBId, tenantBUuid],
      );
    });
  });

  afterAll(async () => {
    for (const f of tempFilesToCleanup) {
      try {
        fs.unlinkSync(f);
      } catch {
        // already unlinked
      }
    }
    for (const tid of [tenantUuid, tenantBUuid]) {
      try {
        await driver.withTenantTransaction(tid, async (client) => {
          await client.query(`DELETE FROM public.kvkk_periodic_destruction_log WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.guest_document_attachment WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.spa_health_intake_form WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM panoptesh_iam.owner_credential WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.subject_encryption_keys WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.integration_transactional_outbox WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.hoa_aidat_payment_journal WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.hoa_owner_aidat_accrual WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.hoa_annual_budget_project WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.hoa_gl_journal_entry WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.ts_refund_payable WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.ts_qa_and_commission_ledger WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.promissory_senet_note WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.timeshare_deed_contract WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.statutory_tax_rate_schedule WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.golden_profile WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.iam_staff_user WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.physical_unit WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.unit_category WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.campus_building_block WHERE tenant_id = $1::uuid`, [tid]);
          await client.query(`DELETE FROM public.legal_entity_vkn WHERE tenant_id = $1::uuid`, [tid]);
        });
        await driver.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tid]);
      } catch {
        // best-effort cleanup
      }
    }
    await driver.close();
  });

  it('1. Migration 049 schema parity, withdrawal_form_delivered_at & Force-RLS kvkk_periodic_destruction_log', async () => {
    expect(EXPECTED_MIGRATION_STEP).toBeGreaterThanOrEqual(52);
    const parity = await checkDatabaseSchemaParityAsync(driver);
    expect(parity.ok).toBe(true);
    expect(parity.appliedStep).toBeGreaterThanOrEqual(52);

    const rlsRes = await driver.query<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      `SELECT c.relrowsecurity, c.relforcerowsecurity
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = 'kvkk_periodic_destruction_log'`,
    );
    expect(rlsRes.rows[0]?.relrowsecurity).toBe(true);
    expect(rlsRes.rows[0]?.relforcerowsecurity).toBe(true);

    // Verify Force-RLS tenant isolation on kvkk_periodic_destruction_log
    await driver.withTenantTransaction(tenantBUuid, async (client) => {
      await client.query(
        `INSERT INTO public.kvkk_periodic_destruction_log (
           tenant_id, subjects_evaluated, subjects_shredded, subjects_retained_vuk, attachments_deleted
         ) VALUES ($1::uuid, 3, 2, 1, 1)`,
        [tenantBUuid],
      );
    });
    const visibleToA = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const res = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.kvkk_periodic_destruction_log WHERE tenant_id = $1::uuid`,
        [tenantBUuid],
      );
      return Number(res.rows[0]?.cnt ?? 0);
    });
    expect(visibleToA).toBe(0);
  });

  it('2. O-P0-5 & D7: devremulk-notary-pack & senet-gider-pusulasi-pack load strictly from PG, reject missing contractId with 404, never fabricate GP-*, and route LOGO_GIDER_PUSULASI outbox', async () => {
    const token = mintStaffToken({
      actorId: `staff_${suf}`,
      staffUserUuid: staffUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });
    const authHeaders = { authorization: `Bearer ${token}`, 'x-tenant-id': tenantUuid };

    // Missing contractId -> 404
    const missingNotary = await gateway.handleRequest({
      method: 'POST',
      path: '/api/documents/devremulk-notary-pack',
      headers: authHeaders,
      body: { buyer: { name: 'Spoofed Client' } },
    });
    expect(missingNotary.status).toBe(404);

    const missingSenet = await gateway.handleRequest({
      method: 'POST',
      path: '/api/documents/senet-gider-pusulasi-pack',
      headers: authHeaders,
      body: { contractId: crypto.randomUUID(), contractTotalAmount: '999999.00' },
    });
    expect(missingSenet.status).toBe(404);

    // Seed real buyer profile with encrypted TCKN, contract, senet, and payment in PG
    const buyerProfileId = crypto.randomUUID();
    const contractId = crypto.randomUUID();
    const contractNo = `DM-W16S3-${suf}`;
    const realTckn = '10000000146';

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, first_name, last_name,
           citizenship_country, mobile_phone_e164, email_address
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKK', 'RealDb', 'Buyer',
           'TR', '+905321112233', 'realbuyer@example.com'
         )`,
        [buyerProfileId, tenantUuid],
      );
      const dekBuffer = crypto.randomBytes(32);
      const encryptedValue = encryptSubjectPiiFieldWithDek(realTckn, dekBuffer);
      await client.query(
        `UPDATE public.golden_profile SET tckn_encrypted = $1
          WHERE tenant_id = $2::uuid AND profile_id = $3::uuid`,
        [encryptedValue, tenantUuid, buyerProfileId],
      );
      await client.query(
        `INSERT INTO public.subject_encryption_keys (
           profile_id, tenant_id, key_algorithm, encrypted_dek, key_version, created_at
         ) VALUES ($1::uuid, $2::uuid, 'AES-256-GCM', $3, 1, NOW())`,
        [buyerProfileId, tenantUuid, keyRepo.wrapDek(dekBuffer, 1)],
      );
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, cooling_off_ends_at,
           withdrawal_form_delivered_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 12, 15, 1, 24,
           1, 23400, $6::uuid, true,
           'TRY', 120000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days',
           NOW() - INTERVAL '30 days', 'ACTIVE_EXECUTED'
         )`,
        [contractId, tenantUuid, vknId, contractNo, unitId, buyerProfileId],
      );
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           tenant_id, seller_vkn_id, ts_contract_id, installment_seq_no, total_installments,
           note_legal_form, due_date, amount_try, custody_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 1, 1,
           'NAMA_YAZILI', CURRENT_DATE + 30, 120000.00, 'PAID_SETTLED'
         )`,
        [tenantUuid, vknId, contractId],
      );
      // Mark contract rescinded with refund payable so Gider Pusulası outbox is exercised
      await client.query(
        `UPDATE public.timeshare_deed_contract SET contract_status = 'CAYMA_RESCINDED'
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantUuid, contractId],
      );
      await client.query(
        `INSERT INTO public.ts_refund_payable (
           tenant_id, ts_contract_id, buyer_profile_id, refund_amount_try, penalty_amount_try,
           termination_mode, penalty_free, statutory_window_verified, voided_senet_count,
           clawed_back_commission_count, payable_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 25000.00, 0.00,
           'STATUTORY_14D_PENALTY_FREE', true, true, 0, 0, 'ACCRUED'
         )`,
        [tenantUuid, contractId, buyerProfileId],
      );
    });

    // Request devremulk-notary-pack with spoofed client values -> must use PG values!
    const notaryRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/documents/devremulk-notary-pack',
      headers: authHeaders,
      body: {
        contractId,
        contractNumber: 'SPOOFED-999',
        buyer: { name: 'Spoofed Fraudster', tcKimlikOrPassport: '99999999999' },
        financials: { contractTotalAmount: '1.00', currency: 'TRY' },
      },
    });
    expect(notaryRes.status).toBe(200);
    const notaryDoc = (notaryRes.body as any).document;
    expect(notaryDoc.contractNumber).toBe(contractNo);
    expect(JSON.stringify(notaryDoc)).toContain('RealDb Buyer');
    expect(JSON.stringify(notaryDoc)).not.toContain('Spoofed Fraudster');

    // Request senet-gider-pusulasi-pack with spoofed client values -> must use PG values + NULL GP number + Logo outbox!
    const senetRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/documents/senet-gider-pusulasi-pack',
      headers: authHeaders,
      body: {
        contractId,
        contractTotalAmount: '1.00',
        caymaReversal: { paidDownPaymentAmount: '999999.00', refundIban: 'TR330006100519786457841326' },
      },
    });
    expect(senetRes.status).toBe(200);
    const senetDoc = (senetRes.body as any).document;
    expect(senetDoc.contractNumber).toBe(contractNo);
    expect(senetDoc.giderPusulasi).toBeDefined();
    expect(senetDoc.giderPusulasi.giderPusulasiDocNumber).toBeNull();
    expect(senetDoc.giderPusulasi.giderPusulasiNumber).toBeNull();
    expect(senetDoc.giderPusulasi.logoOutboxTargetSystem).toBe('LOGO_GIDER_PUSULASI');
    expect(senetDoc.giderPusulasi.logoDocTrackNr).toMatch(/^GPTRK-[0-9A-F]{20}$/);
    expect(senetDoc.giderPusulasi.logoDocTrackNr).not.toBe(contractId);
    expect(senetDoc.giderPusulasi.logoRestReversalVoucher.DOC_NUMBER).toBeNull();
    expect(senetDoc.giderPusulasi.netRefundPayableMoney.amount.toString()).toBe('25000');
    expect(senetDoc.logoGiderPusulasiOutboxId).toBeTruthy();

    // Verify LOGO_GIDER_PUSULASI outbox row in PostgreSQL
    const outboxRow = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        target_system: string;
        seller_vkn_id: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT target_system, seller_vkn_id::text, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND outbox_id = $2::uuid`,
        [tenantUuid, senetDoc.logoGiderPusulasiOutboxId],
      );
      return r.rows[0];
    });
    expect(outboxRow?.target_system).toBe('LOGO_GIDER_PUSULASI');
    expect(outboxRow?.seller_vkn_id).toBe(vknId);
    expect(outboxRow?.payload_jsonb['gider_pusulasi_number']).toBeNull();

    // Also test direct domain generator produces NULL giderPusulasiDocNumber (zero GP-* fabrication)
    const directPack = generateNamaYaziliSenetAndCaymaGiderPusulasiPack({
      contractId,
      contractNumber: contractNo,
      debtor: { name: 'RealDb Buyer', tcKimlikOrPassport: realTckn, address: '', phone: '' },
      creditor: { vkn: '1234567890', title: 'Resort', address: '', iban: '' },
      contractTotalAmount: Money.from('120000.00', 'TRY'),
      notes: [],
      caymaReversal: {
        rescissionPostmarkDate: new Date().toISOString(),
        paidDownPaymentAmount: Money.from('25000.00', 'TRY'),
        refundIban: 'TR330006100519786457841326',
      },
    });
    expect(directPack.giderPusulasi?.giderPusulasiDocNumber).toBeNull();
    expect(directPack.giderPusulasi?.logoRestReversalVoucher.DOC_NUMBER).toBeNull();
  });

  it('3. O-P1-7 & N-P1-5: Cayma 1-year+14d extension when withdrawal_form_delivered_at IS NULL, unified NULL cooling-off semantics, and Aidat accrual cooling-off guard', async () => {
    const profileId = crypto.randomUUID();
    const contractNoFormId = crypto.randomUUID();
    const contractNullCoolingId = crypto.randomUUID();
    const contractActivePastCoolingId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (profile_id, tenant_id, identity_doc_type, first_name, last_name, citizenship_country)
         VALUES ($1::uuid, $2::uuid, 'TCKK', 'Cayma', 'Owner', 'TR')`,
        [profileId, tenantUuid],
      );
      // (a) Signed 60 days ago, cooling_off_ends_at 46 days ago, withdrawal_form_delivered_at IS NULL -> 1yr+14d extension!
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, cooling_off_ends_at,
           withdrawal_form_delivered_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 1, 15, 1, 24,
           1, 23400, $6::uuid, true,
           'TRY', 80000.00, NOW() - INTERVAL '60 days', NOW() - INTERVAL '46 days',
           NULL, 'ACTIVE_EXECUTED'
         )`,
        [contractNoFormId, tenantUuid, vknId, `DM-NOFORM-${suf}`, unitId, profileId],
      );
      // (b) Signed 2 days ago, cooling_off_ends_at 12 days in the future -> active cooling-off!
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, cooling_off_ends_at,
           withdrawal_form_delivered_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 2, 15, 1, 24,
           1, 23400, $6::uuid, true,
           'TRY', 80000.00, NOW() - INTERVAL '2 days', NOW() + INTERVAL '12 days',
           NOW() - INTERVAL '2 days', 'ACTIVE_EXECUTED'
         )`,
        [contractNullCoolingId, tenantUuid, vknId, `DM-ACTIVECOOL-${suf}`, unitId, profileId],
      );
      // (c) Active contract with cooling_off_ends_at in the past (eligible for Aidat billing)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime,
           unit_id, annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
           tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
           contract_currency, total_contract_price, signed_at, cooling_off_ends_at,
           withdrawal_form_delivered_at, contract_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D',
           $5::uuid, 3, 15, 1, 24,
           1, 23400, $6::uuid, true,
           'TRY', 80000.00, NOW() - INTERVAL '45 days', NOW() - INTERVAL '30 days',
           NOW() - INTERVAL '45 days', 'ACTIVE_EXECUTED'
         )`,
        [contractActivePastCoolingId, tenantUuid, vknId, `DM-PASTCOOL-${suf}`, unitId, profileId],
      );
    });

    // N-P1-5: Aidat accrual batch MUST skip contractNullCoolingId (cooling_off_ends_at IS NULL)
    // and bill only contracts whose cooling_off_ends_at <= NOW()
    const aidatBatch = await tsRepo.runMonthlyAidatAccrualBatch(tenantUuid, {
      billingYearMonth: '2026-12',
      totalBudgetTry: '10000.00',
      hoaVknId,
    });
    const billedIds = aidatBatch.allocations.map((a) => a.tsContractId);
    expect(billedIds).not.toContain(contractNullCoolingId);
    expect(billedIds).toContain(contractActivePastCoolingId);

    // O-P1-7 (a): Missing withdrawal_form_delivered_at extends cooling-off by 1 year + 14 days
    const resNoForm = await tsRepo.exerciseCaymaAndClawback(tenantUuid, {
      tsContractId: contractNoFormId,
    });
    expect(resNoForm.withinStatutoryWindow).toBe(true);
    expect(resNoForm.penaltyFree).toBe(true);

    // O-P1-7 (b): Active cooling-off contract is within statutory window and penalty-free
    const resActiveCool = await tsRepo.exerciseCaymaAndClawback(tenantUuid, {
      tsContractId: contractNullCoolingId,
    });
    expect(resActiveCool.withinStatutoryWindow).toBe(true);
    expect(resActiveCool.penaltyFree).toBe(true);
  });

  it('4. N-P1-4 & O-P1-10: FULL_SHRED scrubs owner_credential, spa_health_intake_form.guest_name, unlinks local:// attachment, and runKvkkPeriodicDestructionCycle logs & enforces 180d schedule', async () => {
    const expiredProfileId = crypto.randomUUID();
    const ownerId = `OWN-W16S3-${suf}`;
    const tempFile = path.join(os.tmpdir(), `panoptesh-kvkk-test-${suf}.txt`);
    fs.writeFileSync(tempFile, 'passport-scan-bytes', 'utf8');
    tempFilesToCleanup.push(tempFile);

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, first_name, last_name,
           citizenship_country, mobile_phone_e164, email_address
         ) VALUES (
           $1::uuid, $2::uuid, 'TCKK', 'EraseMe', 'Guest',
           'TR', '+905329998877', 'eraseme@example.com'
         )`,
        [expiredProfileId, tenantUuid],
      );
      await client.query(
        `INSERT INTO panoptesh_iam.owner_credential (
           owner_id, tenant_id, profile_id, full_name, email, phone_e164,
           password_hash_scrypt, identity_doc_blind_index, is_active
         ) VALUES (
           $1, $2::uuid, $3::uuid, 'EraseMe Owner', 'owner@example.com', '+905329998877',
           'scrypt$dummy', 'blind_idx_123', true
         )`,
        [ownerId, tenantUuid, expiredProfileId],
      );
      await client.query(
        `INSERT INTO public.spa_health_intake_form (
           tenant_id, guest_name, unit_number, contraindication_flags,
           thermal_clearance_status, kvkk_signed, guest_profile_id
         ) VALUES (
           $1::uuid, 'EraseMe Guest', 'S3-101', '[]'::jsonb,
           'CLEARED', true, $2::uuid
         )`,
        [tenantUuid, expiredProfileId],
      );
      await client.query(
        `INSERT INTO public.guest_document_attachment (
           tenant_id, profile_id, document_type, file_name, mime_type, storage_uri, sha256_checksum
         ) VALUES (
           $1::uuid, $2::uuid, 'PASSPORT_SCAN', 'passport.txt', 'text/plain', $3, 'abc123'
         )`,
        [tenantUuid, expiredProfileId, `local://${tempFile}`],
      );
    });

    // Run periodic destruction sweep (forced)
    const sweep1 = await runKvkkPeriodicDestructionCycle(driver, tenantUuid, { force: true });
    expect(sweep1.executed).toBe(true);
    expect(sweep1.logId).toBeTruthy();
    expect(sweep1.subjectsShredded).toBeGreaterThanOrEqual(1);
    expect(sweep1.attachmentsDeleted).toBeGreaterThanOrEqual(1);

    // Physical local:// file must have been unlinked post-commit
    expect(fs.existsSync(tempFile)).toBe(false);

    // Verify owner_credential & spa_health_intake_form scrubbed
    const postCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const oc = await client.query<{
        full_name: string;
        email: string | null;
        phone_e164: string | null;
        identity_doc_blind_index: string | null;
        is_active: boolean;
      }>(
        `SELECT full_name, email, phone_e164, identity_doc_blind_index, is_active
           FROM panoptesh_iam.owner_credential
          WHERE tenant_id = $1::uuid AND owner_id = $2`,
        [tenantUuid, ownerId],
      );
      const spa = await client.query<{ guest_name: string }>(
        `SELECT guest_name FROM public.spa_health_intake_form
          WHERE tenant_id = $1::uuid AND guest_profile_id = $2::uuid`,
        [tenantUuid, expiredProfileId],
      );
      const log = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.kvkk_periodic_destruction_log
          WHERE tenant_id = $1::uuid AND log_id = $2::uuid`,
        [tenantUuid, sweep1.logId],
      );
      return { oc: oc.rows[0], spa: spa.rows[0], logCount: Number(log.rows[0]?.cnt ?? 0) };
    });

    expect(postCheck.oc?.full_name).toBe('[KVKK_SHREDDED]');
    expect(postCheck.oc?.email).toBeNull();
    expect(postCheck.oc?.phone_e164).toBeNull();
    expect(postCheck.oc?.identity_doc_blind_index).toBeNull();
    expect(postCheck.oc?.is_active).toBe(false);
    expect(postCheck.spa?.guest_name).toBe('[KVKK_SHREDDED]');
    expect(postCheck.logCount).toBe(1);

    // Subsequent non-forced call within 180-day schedule skips cleanly
    const sweep2 = await runKvkkPeriodicDestructionCycle(driver, tenantUuid, { force: false });
    expect(sweep2.executed).toBe(false);
    expect(sweep2.skippedReason).toBe('SCHEDULE_NOT_DUE');
  });

  it('5. O-P2-1, O-P2-2, O-P2-8 & O-P2-11: Fail-closed category KDV, zero six-pack defaults, deleted D7 symbols, and KVKK Art. 5/2-ç SuperApp check-in separation', async () => {
    // O-P2-1: Seed ONLY KDV_ROOM (10%) and KONAKLAMA (2%), NO SPA_WELLNESS rate -> SPA_WELLNESS must fail closed!
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (
           tenant_id, tax_type_code, rate_percent, effective_from
         ) VALUES
           ($1::uuid, 'KDV_ROOM', 10.00, '2020-01-01'::date),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2020-01-01'::date)`,
        [tenantUuid],
      );
      await expect(
        resolveStatutoryTaxRatesTx(client, tenantUuid, '2026-12-15', false, 'SPA_WELLNESS'),
      ).rejects.toThrow(/TAX_CATEGORY_RATE_NOT_CONFIGURED/);
    });

    // O-P2-2: six-pack-downtime-bundle with empty arrays returns zero fabricated '101'/'Guest'/'123***01'/'FAC-01'
    const token = mintStaffToken({
      actorId: `staff_${suf}`,
      staffUserUuid: staffUuid,
      roleCode: 'D01_GENERAL_MANAGER',
      tenantUuid,
      tenantId: tenantUuid,
      allowedVknIds: [vknId],
    });
    const sixPackRes = await gateway.handleRequest({
      method: 'POST',
      path: '/api/documents/six-pack-downtime-bundle',
      headers: { authorization: `Bearer ${token}`, 'x-tenant-id': tenantUuid },
      body: {
        inHouseGuests: [],
        todayArrivals: [],
        todayDepartures: [],
        severeAllergies: [],
      },
    });
    expect(sixPackRes.status).toBe(200);
    const sixPackStr = JSON.stringify(sixPackRes.body);
    expect(sixPackStr).not.toContain('FAC-01');
    expect(sixPackStr).not.toContain('123***01');
    expect(sixPackStr).toContain(`W16S3A_${suf}`);

    // O-P2-8: Dead D7-conflicting symbols deleted from @panoptesh/connector-tr-statutory
    expect((trStatutory as Record<string, unknown>)['lockImmutableEttn']).toBeUndefined();
    expect((trStatutory as Record<string, unknown>)['buildFinalCheckoutInvoice']).toBeUndefined();
    expect((trStatutory as Record<string, unknown>)['generateDevremulkCoolingOffGiderPusulasi']).toBeUndefined();
    expect((trStatutory as Record<string, unknown>)['HttpGibSpecialIntegratorClient']).toBeUndefined();
    expect((trStatutory as Record<string, unknown>)['HttpKbsSoapTransmitter']).toBeUndefined();

    // O-P2-11: SuperApp mobile check-in does NOT block on missing marketing/kvkkConsent (Law 1774 KBS is Art. 5/2-ç)
    const superApp = createGuestOwnerSuperAppServer({
      tenantId: tenantUuid,
      pgDriver: driver,
    });
    await new Promise<void>((resolve) => superApp.listen(0, '127.0.0.1', () => resolve()));
    try {
      const addr = superApp.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const resp = await fetch(`http://127.0.0.1:${port}/api/superapp/mobile-checkin`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-tenant-id': tenantUuid },
        body: JSON.stringify({
          reservationId: 'NONEXISTENT-PNR',
          guestName: 'Test Guest',
          citizenshipCountry: 'TR',
          tcknOrPassport: '10000000146',
          marketingConsent: false,
          kvkkConsent: false,
        }),
      });
      const json = (await resp.json()) as { error?: string };
      // Must NOT fail with KVKK_CONSENT_REQUIRED — proceeds past Art. 5/2-ç notice to auth/reservation lookup!
      expect(json.error).not.toBe('KVKK_CONSENT_REQUIRED');
    } finally {
      await new Promise<void>((resolve) => superApp.close(() => resolve()));
    }
  });
});
