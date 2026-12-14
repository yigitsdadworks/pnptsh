/**
 * Wave-7 Sprint 07 — Live PostgreSQL 17.11 Integration Tests (Zero Mocks)
 *
 * Covers:
 * - W7-07.1: Blind index normalization, HMAC-SHA256, fail-closed key & empty-input guards
 * - W7-07.2/07.3: golden_profile encryption at rest (tckn_or_passport IS NULL, tckn_encrypted non-null,
 *   blind index dedupe & exact search, partial search rejected), KBS preview decrypt, crypto-shredding
 * - W7-07.4: Generic CRUD field removal + backfill-pii-blind-index.mjs (--dry-run & live idempotency)
 * - W7-07.6 (D5): TKHK 6502 Art. 50 cooling-off no-debt trigger on promissory_senet_note + registerSenetCollection
 * - W7-07.6b (D5): SuperApp POST /api/superapp/payments/intents & postAidatPartialPaymentFifo cooling-off guard
 * - W7-07.7 (D5): Cayma rescission with consumer dispatch date + evidence + server-verified checker
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  StaffIamAuthenticator,
  grantServerVerifiedCheckerApproval,
  mintSignedSessionToken,
  type ActorContext,
} from '@panoptesh/kernel';
import { KbsIncompleteIdentityError } from '@panoptesh/contracts';
import {
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  EnvKvkkKmsProvider,
  ExternalIntegrationHubRepository,
  PostgresPoolSqlDriver,
  PostgresSubjectEncryptionKeyRepository,
  ReservationLifecycleRepository,
  TimeshareConflictError,
  TimeshareHoaRepository,
  computeIdentityDocBlindIndex,
  normalizeIdentityDocument,
} from '../index.js';
import { createGuestOwnerSuperAppServer } from '../../../../apps/guest-owner-superapp/src/guest-superapp-server.js';

const DATABASE_URL =
  process.env['DATABASE_URL'] || 'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

const TEST_BLIND_INDEX_KEY = 'wave7-sprint07-test-blind-index-hmac-key-64-chars-0123456789abcd';

async function httpJsonRequest(
  baseUrl: string,
  reqPath: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: Record<string, unknown>;
  } = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  const url = new URL(reqPath, baseUrl);
  const payload = options.body ? JSON.stringify(options.body) : undefined;
  return new Promise((resolve, reject) => {
    const req = http.request(
      url,
      {
        method: options.method ?? 'GET',
        headers: {
          ...(payload ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) } : {}),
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
          resolve({ status: res.statusCode ?? 0, body: parsed });
        });
      },
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

describe('Wave-7 Sprint 07 — KVKK PII Blind Index, Backfill, and TKHK 6502 Cayma Guards (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DATABASE_URL, max: 5 });
  const resRepo = new ReservationLifecycleRepository(driver);
  const extRepo = new ExternalIntegrationHubRepository(driver);
  const tsRepo = new TimeshareHoaRepository(driver);
  const keyRepo = new PostgresSubjectEncryptionKeyRepository({
    driver,
    kmsProvider: new EnvKvkkKmsProvider(),
  });

  const tenantId = crypto.randomUUID();
  const sellerVknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitId = crypto.randomUUID();

  let superAppServer: Server | null = null;
  let superAppBaseUrl = '';
  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  const prevSessionSecret = process.env['PANOPTESH_SESSION_HMAC_SECRET'];
  const prevStaffToken = process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'];

  beforeAll(async () => {
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = TEST_BLIND_INDEX_KEY;
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = 'wave7-sprint07-test-session-hmac-secret-32chars';
    process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'] = 'wave7-sprint07-test-staff-token';

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (
           tenant_id, campus_code, campus_name, current_business_date, default_currency
         ) VALUES ($1::uuid, $2, 'Wave7 S07 Test Resort', '2026-12-14', 'TRY')`,
        [tenantId, `W7S07-${tenantId.slice(0, 8)}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, '1234567890', 'Wave7 S07 Otel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', 1, 1)`,
        [sellerVknId, tenantId],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (
           block_id, tenant_id, block_code, block_name, block_type, kbs_tesis_kodu, kbs_authority_type
         ) VALUES ($1::uuid, $2::uuid, 'BLK-A', 'Block A', 'HOTEL_WING', 'KBS-W7S07-01', 'EGM_POLIS')`,
        [blockId, tenantId],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr, is_composite_parent,
           base_occupancy_adults, max_adults, max_children, max_infants,
           hk_stayover_credits, hk_departure_credits, overbooking_buffer_qty, edge_offline_lease_pct
         ) VALUES ($1::uuid, $2::uuid, 'STD', 'Standard Room', false, 2, 3, 2, 1, 1.0, 1.5, 0, 20.0)`,
        [categoryId, tenantId],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, block_id, category_id, seller_vkn_id, unit_number, floor_number,
           hk_section_code, fo_occupancy_status, hk_condition_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '701', 7, 'SEC-A', 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, categoryId, sellerVknId],
      );
    });

    StaffIamAuthenticator.registerStaffDirectoryMember({
      actorId: 'staff-s07-tester',
      tenantUuid: tenantId,
      roleCode: 'GENERAL_MANAGER',
      displayName: 'Sprint 07 GM Tester',
      isActive: true,
      sgkEmploymentStatus: 'ACTIVE_SGK_VERIFIED',
      allowedVknIds: [sellerVknId],
      allowedBlockIds: [blockId],
      allowedOutletIds: [],
      maxApprovalLimitTry: '999999.00',
      plainPinCode: '774411',
    });

    superAppServer = createGuestOwnerSuperAppServer({
      pgDriver: driver,
      sessionHmacSecret: 'wave7-sprint07-test-session-hmac-secret-32chars',
    });
    await new Promise<void>((resolve) => {
      superAppServer!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = superAppServer.address() as AddressInfo;
    superAppBaseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (superAppServer) {
      await new Promise<void>((resolve) => superAppServer!.close(() => resolve()));
    }
    if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
    if (prevSessionSecret === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionSecret;
    if (prevStaffToken === undefined) delete process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'];
    else process.env['PANOPTESH_SUPERAPP_STAFF_TOKEN'] = prevStaffToken;
    await driver.close();
  });

  it('W7-07.1: normalizeIdentityDocument & computeIdentityDocBlindIndex fail closed on missing/short key or empty input', () => {
    expect(normalizeIdentityDocument(' 123-456.789 50 ')).toBe('12345678950');
    expect(() => normalizeIdentityDocument('   - . ')).toThrow('IDENTITY_DOCUMENT_EMPTY');

    const saved = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
    try {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = 'too-short-key';
      expect(() => computeIdentityDocBlindIndex('12345678950')).toThrow('PII_BLIND_INDEX_KEY_NOT_CONFIGURED');
      delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
      expect(() => computeIdentityDocBlindIndex('12345678950')).toThrow('PII_BLIND_INDEX_KEY_NOT_CONFIGURED');
    } finally {
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = saved;
    }

    // Generic CRUD golden_profile registry must not expose tckn_or_passport
    const gpEntry = DYNAMIC_DOMAIN_TABLE_REGISTRY['golden_profile'];
    expect(gpEntry).toBeDefined();
    expect(gpEntry!.fields.some((f) => f.column === 'tckn_or_passport')).toBe(false);
  });

  it('W7-07.2/07.3: profile encrypts TCKN, nulls plaintext, supports blind-index dedupe & exact search, decrypts for KBS, and fails after crypto-shredding', async () => {
    const tckn = '12345678950';
    const expectedBlind = computeIdentityDocBlindIndex(tckn);

    const created = await resRepo.upsertProfile(tenantId, {
      firstName: 'Ahmet',
      lastName: 'Yilmaz',
      citizenshipCountry: 'TR',
      tcknOrPassport: tckn,
      birthDate: '1988-05-12',
      gender: 'M',
      mobilePhoneE164: '+905321112233',
      emailAddress: 'ahmet.s07@example.com',
    });

    expect(created.tckn_or_passport).toBe(tckn);

    // 1. Verify raw DB columns: plaintext is NULL, ciphertext & blind index populated
    const dbRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        tckn_or_passport: string | null;
        tckn_encrypted: string | null;
        passport_encrypted: string | null;
        identity_doc_blind_index: string | null;
        key_version: number | null;
      }>(
        `SELECT tckn_or_passport, tckn_encrypted, passport_encrypted, identity_doc_blind_index, key_version
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, created.profile_id],
      );
      return r.rows[0]!;
    });
    expect(dbRow.tckn_or_passport).toBeNull();
    expect(dbRow.tckn_encrypted).toBeTruthy();
    expect(dbRow.passport_encrypted).toBeNull();
    expect(dbRow.identity_doc_blind_index).toBe(expectedBlind);
    expect(dbRow.key_version).toBeGreaterThanOrEqual(1);

    // 2. Dedupe lookup by blind index finds the same profile
    const deduped = await resRepo.upsertProfile(tenantId, {
      firstName: 'Ahmet',
      lastName: 'Yilmaz-Updated',
      citizenshipCountry: 'TR',
      tcknOrPassport: tckn,
    });
    expect(deduped.profile_id).toBe(created.profile_id);

    // 3. Exact search by full TCKN finds it; partial search does NOT
    const exactMatches = await resRepo.listProfiles(tenantId, tckn);
    expect(exactMatches.some((p) => p.profile_id === created.profile_id)).toBe(true);
    expect(exactMatches.find((p) => p.profile_id === created.profile_id)?.tckn_or_passport).toBe(tckn);

    const partialMatches = await resRepo.listProfiles(tenantId, '1234567');
    expect(partialMatches.some((p) => p.profile_id === created.profile_id)).toBe(false);

    // 4. KBS XML preview contains decrypted TCKN
    const reservationId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           booked_category_id, channel_source_code, arrival_date, departure_date,
           reservation_status, adult_count, child_count, board_basis_code, agreed_total_try,
           payment_guarantee_method
         ) VALUES (
           $1::uuid, $2::uuid, 'PNR-S07-KBS1', $3::uuid, $4::uuid,
           $5::uuid, 'DIRECT_WEB', '2026-12-14', '2026-12-16',
           'CONFIRMED', 2, 0, 'BB', 5000.00, 'CREDIT_CARD'
         )`,
        [reservationId, tenantId, created.profile_id, unitId, categoryId],
      );
    });

    const kbsXml = await extRepo.buildKbsXmlPreview(tenantId, reservationId);
    expect(kbsXml).toContain(`<KimlikVeyaPasaportNo>${tckn}</KimlikVeyaPasaportNo>`);

    // 5. Cancel the active reservation (VUK Art. 253 / active-stay retention gate), then verify
    //    crypto-shredding clears blind index and causes KBS build to fail with KBS_INCOMPLETE_IDENTITY_DATA
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `UPDATE public.reservation_master
            SET reservation_status = 'CANCELLED'
          WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, reservationId],
      );
    });
    await keyRepo.shredSubjectEncryptionKeyAndProfile({
      tenantId,
      profileId: created.profile_id,
    });

    const postShredRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ identity_doc_blind_index: string | null }>(
        `SELECT identity_doc_blind_index
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, created.profile_id],
      );
      return r.rows[0]!;
    });
    expect(postShredRow.identity_doc_blind_index).toBeNull();

    await expect(extRepo.buildKbsXmlPreview(tenantId, reservationId)).rejects.toThrow(
      KbsIncompleteIdentityError,
    );
    await expect(extRepo.buildKbsXmlPreview(tenantId, reservationId)).rejects.toThrow(
      /KBS_INCOMPLETE_IDENTITY_DATA/,
    );
  });

  it('W7-07.4: backfill-pii-blind-index.mjs dry-run reports count 1 without mutating, live run encrypts and nulls plaintext idempotently', async () => {
    const legacyProfileId = crypto.randomUUID();
    const legacyTckn = '98765432100';

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, tckn_or_passport,
           citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', $3, 'TR', 'Legacy', 'Guest')`,
        [legacyProfileId, tenantId, legacyTckn],
      );
    });

    const scriptPath = path.resolve(process.cwd(), 'scripts/backfill-pii-blind-index.mjs');
    const env = {
      ...process.env,
      DATABASE_URL,
      PANOPTES_PII_BLIND_INDEX_KEY: TEST_BLIND_INDEX_KEY,
    };

    // Dry-run: reports count 1, changes nothing, does not leak identity value
    const dryOut = execFileSync(
      process.execPath,
      [scriptPath, '--dry-run', `--tenant=${tenantId}`],
      { env, encoding: 'utf8' },
    );
    expect(dryOut).not.toContain(legacyTckn);
    const dryJson = JSON.parse(dryOut.trim()) as {
      ok: boolean;
      dryRun: boolean;
      profilesScanned: number;
      profilesMigrated: number;
    };
    expect(dryJson.ok).toBe(true);
    expect(dryJson.dryRun).toBe(true);
    expect(dryJson.profilesScanned).toBe(1);
    expect(dryJson.profilesMigrated).toBe(0);

    const afterDry = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ tckn_or_passport: string | null }>(
        `SELECT tckn_or_passport FROM public.golden_profile WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, legacyProfileId],
      );
      return r.rows[0]!;
    });
    expect(afterDry.tckn_or_passport).toBe(legacyTckn);

    // Live run: encrypts, sets blind index, nulls plaintext
    const liveOut = execFileSync(
      process.execPath,
      [scriptPath, `--tenant=${tenantId}`],
      { env, encoding: 'utf8' },
    );
    expect(liveOut).not.toContain(legacyTckn);
    const liveJson = JSON.parse(liveOut.trim()) as {
      ok: boolean;
      dryRun: boolean;
      profilesScanned: number;
      profilesMigrated: number;
    };
    expect(liveJson.ok).toBe(true);
    expect(liveJson.profilesScanned).toBe(1);
    expect(liveJson.profilesMigrated).toBe(1);

    const afterLive = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        tckn_or_passport: string | null;
        tckn_encrypted: string | null;
        identity_doc_blind_index: string | null;
      }>(
        `SELECT tckn_or_passport, tckn_encrypted, identity_doc_blind_index
           FROM public.golden_profile
          WHERE tenant_id = $1::uuid AND profile_id = $2::uuid`,
        [tenantId, legacyProfileId],
      );
      return r.rows[0]!;
    });
    expect(afterLive.tckn_or_passport).toBeNull();
    expect(afterLive.tckn_encrypted).toBeTruthy();
    expect(afterLive.identity_doc_blind_index).toBe(computeIdentityDocBlindIndex(legacyTckn));

    // Idempotent second run
    const secondOut = execFileSync(
      process.execPath,
      [scriptPath, `--tenant=${tenantId}`],
      { env, encoding: 'utf8' },
    );
    const secondJson = JSON.parse(secondOut.trim()) as {
      profilesScanned: number;
      profilesMigrated: number;
    };
    expect(secondJson.profilesScanned).toBe(0);
    expect(secondJson.profilesMigrated).toBe(0);
  });

  it('W7-07.6 & W7-07.6b (D5): senet trigger, aidat payment guard, and SuperApp payment intent guard enforce 14-day cooling-off window', async () => {
    const buyerProfileId = crypto.randomUUID();
    const coolingContractId = crypto.randomUUID();
    const maturedContractId = crypto.randomUUID();

    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', 'Devremulk', 'Owner')`,
        [buyerProfileId, tenantId],
      );
      // Contract 1: inside 14-day cooling-off window (ends NOW() + 5 days)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at, handwritten_ack_verified
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'DM-S07-COOL-01', 'KMK_634_DEED_MIN_15D', $4::uuid,
           1, 15, 1, 24, 1, 24, $5::uuid, 240000.00, 'ACTIVE',
           NOW() - INTERVAL '9 days', NOW() + INTERVAL '5 days', true
         )`,
        [coolingContractId, tenantId, sellerVknId, unitId, buyerProfileId],
      );
      // Contract 2: past 14-day cooling-off window (ended NOW() - 1 day)
      await client.query(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at, handwritten_ack_verified
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'DM-S07-MATURE-01', 'KMK_634_DEED_MIN_15D', $4::uuid,
           2, 15, 1, 24, 1, 24, $5::uuid, 240000.00, 'ACTIVE',
           NOW() - INTERVAL '15 days', NOW() - INTERVAL '1 day', true
         )`,
        [maturedContractId, tenantId, sellerVknId, unitId, buyerProfileId],
      );
    });

    // 1. Inserting a senet during cooling-off window fails with TKHK6502_COOLING_OFF_NO_DEBT
    await expect(
      driver.withTenantTransaction(tenantId, async (client) => {
        await client.query(
          `INSERT INTO public.promissory_senet_note (
             senet_id, tenant_id, ts_contract_id, installment_seq_no, total_installments,
             due_date, amount_try, note_legal_form, custody_status
           ) VALUES (
             $1::uuid, $2::uuid, $3::uuid, 1, 12,
             CURRENT_DATE + 30, 10000.00, 'NAMA_YAZILI_NON_ENDORS', 'IN_VAULT'
           )`,
          [crypto.randomUUID(), tenantId, coolingContractId],
        );
      }),
    ).rejects.toThrow(/^TKHK6502_COOLING_OFF_NO_DEBT/);

    // 2. Inserting a senet after cooling-off window succeeds
    const maturedSenetId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.promissory_senet_note (
           senet_id, tenant_id, ts_contract_id, installment_seq_no, total_installments,
           due_date, amount_try, note_legal_form, custody_status
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 1, 12,
           CURRENT_DATE + 30, 10000.00, 'NAMA_YAZILI_NON_ENDORS', 'IN_VAULT'
         )`,
        [maturedSenetId, tenantId, maturedContractId],
      );
    });
    const collected = await tsRepo.registerSenetCollection(tenantId, maturedSenetId);
    expect(collected?.custodyStatus).toBe('PAID_SETTLED');

    // 3. postAidatPartialPaymentFifo during cooling-off fails with 422 TKHK6502_COOLING_OFF_NO_PAYMENT
    await expect(
      tsRepo.postAidatPartialPaymentFifo(tenantId, {
        tsContractId: coolingContractId,
        paidAmountTry: '1500.00',
        paymentMethod: 'EFT_IBAN',
      }),
    ).rejects.toMatchObject({
      code: 'TKHK6502_COOLING_OFF_NO_PAYMENT',
      statusCode: 422,
    });

    // 4. SuperApp POST /api/superapp/payments/intents with coolingContractId -> 422 TKHK6502_COOLING_OFF_NO_PAYMENT, 0 rows inserted
    const staffSessionToken = mintSignedSessionToken(
      {
        actorId: 'staff-s07-tester',
        tenantUuid: tenantId,
        roleCode: 'GENERAL_MANAGER',
        allowedVknIds: [sellerVknId],
        allowedBlockIds: [blockId],
        allowedOutletIds: [],
        maxApprovalLimitTry: 999999,
        expiresAtIso: new Date(Date.now() + 3600_000).toISOString(),
      },
      'wave7-sprint07-test-session-hmac-secret-32chars',
    );
    const superAppStaffHeaders = {
      'x-tenant-id': tenantId,
      authorization: `Bearer ${staffSessionToken}`,
    };

    const blockedIntentRes = await httpJsonRequest(superAppBaseUrl, '/api/superapp/payments/intents', {
      method: 'POST',
      headers: superAppStaffHeaders,
      body: {
        tsContractId: coolingContractId,
        amountTry: '5000.00',
        paymentMethod: 'EFT_IBAN_REF',
      },
    });
    expect(blockedIntentRes.status).toBe(422);
    expect(blockedIntentRes.body['error']).toBe('TKHK6502_COOLING_OFF_NO_PAYMENT');

    const intentCountDuringCooling = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM public.pay_by_link_intent
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, coolingContractId],
      );
      return r.rows[0]!.cnt;
    });
    expect(intentCountDuringCooling).toBe(0);

    // 5. SuperApp POST /api/superapp/payments/intents with maturedContractId -> 201 accepted
    const allowedIntentRes = await httpJsonRequest(superAppBaseUrl, '/api/superapp/payments/intents', {
      method: 'POST',
      headers: superAppStaffHeaders,
      body: {
        tsContractId: maturedContractId,
        amountTry: '5000.00',
        paymentMethod: 'EFT_IBAN_REF',
      },
    });
    expect(allowedIntentRes.status).toBe(201);
    expect(allowedIntentRes.body['ok']).toBe(true);
  });

  it('W7-07.7 (D5): Cayma with consumer dispatch date (signed_at + 13d, entered at signed_at + 16d) requires evidence & server-verified checker', async () => {
    const buyerProfileId = crypto.randomUUID();
    const contractId = crypto.randomUUID();

    const signedAtIso = await driver.withTenantTransaction(tenantId, async (client) => {
      await client.query(
        `INSERT INTO public.golden_profile (
           profile_id, tenant_id, identity_doc_type, citizenship_country, first_name, last_name
         ) VALUES ($1::uuid, $2::uuid, 'TCKK', 'TR', 'Cayma', 'DispatchBuyer')`,
        [buyerProfileId, tenantId],
      );
      const ins = await client.query<{ signed_at_iso: string }>(
        `INSERT INTO public.timeshare_deed_contract (
           ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
           annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
           period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
           contract_status, signed_at, cooling_off_ends_at, handwritten_ack_verified
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'DM-S07-DISPATCH-01', 'KMK_634_DEED_MIN_15D', $4::uuid,
           3, 15, 1, 24, 1, 24, $5::uuid, 180000.00, 'ACTIVE',
           NOW() - INTERVAL '16 days', NOW() - INTERVAL '2 days', true
         ) RETURNING signed_at::text AS signed_at_iso`,
        [contractId, tenantId, sellerVknId, unitId, buyerProfileId],
      );
      return ins.rows[0]!.signed_at_iso;
    });

    const signedMs = Date.parse(signedAtIso);
    const dispatchDay13Iso = new Date(signedMs + 13 * 86_400_000).toISOString();

    const checkerActor: Pick<ActorContext, 'id' | 'isActive' | 'sgkVerified'> = {
      id: 'gm_checker_s07',
      isActive: true,
      sgkVerified: true,
    };

    // 1. Without a checker -> CAYMA_DISPATCH_REQUIRES_CHECKER
    await expect(
      tsRepo.exerciseCaymaAndClawback(tenantId, {
        tsContractId: contractId,
        noticeDispatchedAtIso: dispatchDay13Iso,
        noticeEvidenceRef: 'PTT-NOTER-2026-009182',
      }),
    ).rejects.toMatchObject({
      code: 'CAYMA_DISPATCH_REQUIRES_CHECKER',
      statusCode: 422,
    });

    // 2. Without valid evidence -> CAYMA_DISPATCH_EVIDENCE_REQUIRED
    const checkerCtx = grantServerVerifiedCheckerApproval(checkerActor, 'agent_maker_s07', {});
    await expect(
      tsRepo.exerciseCaymaAndClawback(tenantId, {
        tsContractId: contractId,
        noticeDispatchedAtIso: dispatchDay13Iso,
        noticeEvidenceRef: 'x',
        checkerContext: checkerCtx,
      }),
    ).rejects.toMatchObject({
      code: 'CAYMA_DISPATCH_EVIDENCE_REQUIRED',
      statusCode: 422,
    });

    // 3. Invalid dispatch date (future) -> CAYMA_DISPATCH_DATE_INVALID
    await expect(
      tsRepo.exerciseCaymaAndClawback(tenantId, {
        tsContractId: contractId,
        noticeDispatchedAtIso: new Date(Date.now() + 86_400_000).toISOString(),
        noticeEvidenceRef: 'PTT-NOTER-2026-009182',
        checkerContext: checkerCtx,
      }),
    ).rejects.toMatchObject({
      code: 'CAYMA_DISPATCH_DATE_INVALID',
      statusCode: 422,
    });

    // 4. Valid dispatch date (signed_at + 13d), evidence, and server-verified checker -> accepted & penalty-free
    const result = await tsRepo.exerciseCaymaAndClawback(tenantId, {
      tsContractId: contractId,
      noticeDispatchedAtIso: dispatchDay13Iso,
      noticeEvidenceRef: 'PTT-NOTER-2026-009182',
      checkerContext: checkerCtx,
      cashDownpaymentTry: '25000.00',
    });
    expect(result.withinStatutoryWindow).toBe(true);
    expect(result.penaltyFree).toBe(true);
    expect(result.contractStatus).toBe('CAYMA_RESCINDED');

    // Verify new columns persisted on ts_refund_payable
    const payableRow = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{
        notice_dispatched_at: string | null;
        notice_evidence_ref: string | null;
        checker_actor_id: string | null;
      }>(
        `SELECT notice_dispatched_at::text, notice_evidence_ref, checker_actor_id
           FROM public.ts_refund_payable
          WHERE tenant_id = $1::uuid AND ts_contract_id = $2::uuid`,
        [tenantId, contractId],
      );
      return r.rows[0]!;
    });
    expect(payableRow.notice_dispatched_at).toBeTruthy();
    expect(payableRow.notice_evidence_ref).toBe('PTT-NOTER-2026-009182');
    expect(payableRow.checker_actor_id).toBe('gm_checker_s07');
  });
});
