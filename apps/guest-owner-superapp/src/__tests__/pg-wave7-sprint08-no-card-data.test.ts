/**
 * Wave-7 Sprint 08 — Live PostgreSQL 17.11 Integration Tests (D3 + N13)
 *
 * Verifies:
 * 1. POST /api/superapp/payments/tokenize and /api/superapp/payments/hosted-session return 404.
 * 2. SuperApp card payments (express-checkout & pay-aidat) fail closed with 503
 *    ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED and write zero folio_ledger_entry or
 *    pay_by_link_intent rows (count before === count after).
 * 3. Guest (/folio-checkout) and Owner (/owner-portal) HTML contain no card-pan, cardPan, cvv,
 *    or expMonth inputs/fields.
 * 4. Payment webhook (N13):
 *    - PANOPTESH_PAYMENT_WEBHOOK_SECRET unset -> 503 PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED
 *    - Signed with session secret when webhook secret differs -> 401
 *    - Correctly signed with webhook secret -> 200
 *    - Signature of wrong length -> 401 without exception
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { seedSisterAppBaselineFixtureTx } from '@panoptesh/db/testing';
import {
  createGuestOwnerSuperAppServer,
  mintGuestOrOwnerSubjectToken,
} from '../guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';
process.env['DATABASE_URL'] = DB_URL;

const SESSION_SECRET = 'wave7-sprint08-session-hmac-secret-32chars!';
const WEBHOOK_SECRET = 'wave7-sprint08-dedicated-webhook-secret-99!';

async function httpReq(
  baseUrl: string,
  path: string,
  options?: { method?: string; headers?: Record<string, string>; body?: unknown },
): Promise<{ status: number; text: string; json: Record<string, unknown> | null }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options?.method ?? 'GET',
    headers: {
      ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options?.headers ?? {}),
    },
    ...(options?.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { status: res.status, text, json };
}

async function listen(srv: http.Server): Promise<string> {
  return new Promise((resolve, reject) => {
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address() as AddressInfo;
      resolve(`http://127.0.0.1:${addr.port}`);
    });
  });
}

describe('Wave-7 Sprint 08 — No Card Data in System & Payment Webhook Secret Hardening (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantSlug = `w7s08_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-08-15';

  const guestProfileId = crypto.randomUUID();
  const ownerProfileId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const ownerUnitId = crypto.randomUUID();
  const reservationId = crypto.randomUUID();
  const pnr = `W7S8${suf}`;
  const tsContractId = crypto.randomUUID();
  const aidatId = crypto.randomUUID();
  const webhookIntentId = crypto.randomUUID();

  let serverWithWebhookSecret: http.Server;
  let baseUrlWithSecret = '';
  let serverNoWebhookSecret: http.Server;
  let baseUrlNoSecret = '';

  let guestCookie = '';
  let ownerCookie = '';

  const prevWebhookEnv = process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
  const prevSessionEnv = process.env['PANOPTESH_SESSION_HMAC_SECRET'];

  beforeAll(async () => {
    process.env['PANOPTESH_SESSION_HMAC_SECRET'] = SESSION_SECRET;
    delete process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      const baseline = await seedSisterAppBaselineFixtureTx(client, tenantSlug, businessDate);

      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES ($1::uuid, 'KDV_ACCOMMODATION', 10.0000, '2020-01-01'),
                ($1::uuid, 'KONAKLAMA_VERGISI', 1.0000, '2020-01-01')`,
        [baseline.tenantUuid],
      );

      const vknId = crypto.randomUUID();
      const blockId = crypto.randomUUID();
      const categoryId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 Thermal AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantUuid, `88${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block
           (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 Wing', 'HOTEL_WING', 'EGM')`,
        [blockId, tenantUuid, `B8_${suf.slice(0, 6)}`],
      );
      await client.query(
        `INSERT INTO public.unit_category
           (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint08 Deluxe', 2, 2)`,
        [categoryId, tenantUuid, `C8_${suf.slice(0, 6)}`],
      );

      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 2, 'SEC-1', $6::uuid, 'OCCUPIED', 'INSPECTED'),
           ($7::uuid, $2::uuid, $3::uuid, $8, $5::uuid, 3, 'SEC-1', $6::uuid, 'VACANT', 'INSPECTED')`,
        [unitId, tenantUuid, vknId, `G${suf.slice(0, 4)}`, blockId, categoryId, ownerUnitId, `O${suf.slice(0, 4)}`],
      );

      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES
           ($1::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Selin', 'Kaya', '1991-04-12'::date, 'F'),
           ($3::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Ahmet', 'Yilmaz', '1980-09-20'::date, 'M')`,
        [guestProfileId, tenantUuid, ownerProfileId],
      );

      await client.query(
        `INSERT INTO public.reservation_master
           (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
            channel_source_code, arrival_date, departure_date, reservation_status)
         VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', '2026-08-14'::date, '2026-08-16'::date, 'CHECKED_IN')`,
        [reservationId, tenantUuid, pnr, guestProfileId, categoryId, unitId],
      );

      const fwId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.folio_window
           (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PRIMARY', $4::uuid, $5::uuid, 'OPEN')`,
        [fwId, tenantUuid, reservationId, vknId, guestProfileId],
      );

      await client.query(
        `INSERT INTO public.timeshare_deed_contract
           (ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
            annual_period_no, period_nights, tapu_unit_share_num, tapu_unit_share_den,
            period_co_owner_num, period_co_owner_den, buyer_profile_id, total_contract_price,
            signed_at, cooling_off_ends_at, contract_status)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4, 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $5::uuid,
            10, 15, 1, 24, 1, 1, $6::uuid, 450000.00,
            NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', 'VERIFIED_OFFICIAL')`,
        [tsContractId, tenantUuid, vknId, `TS-W7S8-${suf}`, ownerUnitId, ownerProfileId],
      );

      const budgetProjectId = crypto.randomUUID();
      await client.query(
        `INSERT INTO public.hoa_annual_budget_project
           (budget_project_id, tenant_id, hoa_vkn_id, fiscal_year, equal_share_pool_try,
            arsa_payi_pool_try, notified_owners_at, objection_window_ends, project_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, 2026, 500000.00, 500000.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '23 days', 'FINALIZED')`,
        [budgetProjectId, tenantUuid, vknId],
      );

      await client.query(
        `INSERT INTO public.hoa_aidat_installment_accrual
           (aidat_id, tenant_id, seller_vkn_id, budget_project_id, ts_contract_id, due_date,
            principal_amount_try, paid_principal_try, simple_delay_comp_try, billing_year_month, accrual_status)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid, '2026-07-01'::date, 1200.00, 0.00, 0.00, '2026-07', 'OPEN')`,
        [aidatId, tenantUuid, vknId, budgetProjectId, tsContractId],
      );

      await client.query(
        `INSERT INTO public.pay_by_link_intent
           (payment_intent_id, tenant_id, reservation_id, hold_generation_token,
            amount_requested, currency_code, installment_count, vpos_gateway_code,
            webhook_status, expires_at, payment_method, intent_type, folio_window_id)
         VALUES
           ($1::uuid, $2::uuid, $3::uuid, $4::uuid,
            850.00, 'TRY', 1, 'EFT_FAST_IBAN',
            'PENDING_VERIFICATION', NOW() + INTERVAL '2 hours', 'EFT_IBAN_REF', 'EFT_IBAN', $5::uuid)`,
        [webhookIntentId, tenantUuid, reservationId, crypto.randomUUID(), fwId],
      );
    });

    await folioRepo.postFolioCharge(tenantSlug, {
      reservationId,
      windowNumber: 1,
      trxCode: 'ROOM_NIGHT',
      grossAmountTry: '850.00',
      description: 'Thermal Suite Nightly Charge',
    });

    serverWithWebhookSecret = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      requireAuth: true,
      sessionHmacSecret: SESSION_SECRET,
      paymentWebhookSecret: WEBHOOK_SECRET,
    });
    baseUrlWithSecret = await listen(serverWithWebhookSecret);

    serverNoWebhookSecret = createGuestOwnerSuperAppServer({
      tenantId: tenantSlug,
      pgDriver: driver,
      requireAuth: true,
      sessionHmacSecret: SESSION_SECRET,
    });
    baseUrlNoSecret = await listen(serverNoWebhookSecret);

    guestCookie = `panoptesh_guest_session=${mintGuestOrOwnerSubjectToken('guest', reservationId, SESSION_SECRET)}`;
    ownerCookie = `panoptesh_owner_session=${mintGuestOrOwnerSubjectToken('owner', ownerProfileId, SESSION_SECRET)}`;
  }, 30_000);

  afterAll(async () => {
    if (prevWebhookEnv === undefined) delete process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
    else process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = prevWebhookEnv;
    if (prevSessionEnv === undefined) delete process.env['PANOPTESH_SESSION_HMAC_SECRET'];
    else process.env['PANOPTESH_SESSION_HMAC_SECRET'] = prevSessionEnv;

    if (serverWithWebhookSecret) {
      await new Promise<void>((r) => serverWithWebhookSecret.close(() => r()));
    }
    if (serverNoWebhookSecret) {
      await new Promise<void>((r) => serverNoWebhookSecret.close(() => r()));
    }
    await driver.close();
  }, 20_000);

  it('1. POST /api/superapp/payments/tokenize and /payments/hosted-session return 404', async () => {
    const tokRes = await httpReq(baseUrlWithSecret, '/api/superapp/payments/tokenize', {
      method: 'POST',
      headers: { cookie: guestCookie },
      body: { pan: '4532015112830366', expiryMonth: 12, expiryYear: 2029, cvv: '123' },
    });
    expect(tokRes.status).toBe(404);

    const hostedRes = await httpReq(baseUrlWithSecret, '/api/superapp/payments/hosted-session', {
      method: 'POST',
      headers: { cookie: guestCookie },
      body: {},
    });
    expect(hostedRes.status).toBe(404);
  });

  it('2. SuperApp card payments (express-checkout & pay-aidat) return 503 ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED with zero DB writes', async () => {
    const countRows = async (): Promise<{ ledgerCount: number; intentCount: number }> =>
      driver.withTenantTransaction(tenantUuid, async (client) => {
        const l = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.folio_ledger_entry WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        const p = await client.query<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM public.pay_by_link_intent WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        );
        return { ledgerCount: l.rows[0]?.cnt ?? 0, intentCount: p.rows[0]?.cnt ?? 0 };
      });

    const before = await countRows();

    const coRes = await httpReq(baseUrlWithSecret, '/api/superapp/express-checkout', {
      method: 'POST',
      headers: { cookie: guestCookie },
      body: {
        reservationId,
        paymentMethod: '3DS_CREDIT_CARD',
      },
    });
    expect(coRes.status, coRes.text).toBe(503);
    expect(coRes.json?.['ok']).toBe(false);
    expect(coRes.json?.['error']).toBe('ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED');

    const aidatRes = await httpReq(baseUrlWithSecret, '/api/superapp/pay-aidat', {
      method: 'POST',
      headers: { cookie: ownerCookie },
      body: {
        contractId: tsContractId,
        amountTry: '500.00',
        paymentMethod: 'CARD_3DS',
      },
    });
    expect(aidatRes.status, aidatRes.text).toBe(503);
    expect(aidatRes.json?.['ok']).toBe(false);
    expect(aidatRes.json?.['error']).toBe('ONLINE_CARD_PAYMENT_PROVIDER_NOT_CONFIGURED');

    const after = await countRows();
    expect(after.ledgerCount).toBe(before.ledgerCount);
    expect(after.intentCount).toBe(before.intentCount);
  });

  it('3. SuperApp guest and owner HTML pages contain no card-pan, cardPan, cvv, or expMonth', async () => {
    const guestHtml = await httpReq(baseUrlWithSecret, '/folio-checkout', {
      headers: { cookie: guestCookie },
    });
    expect(guestHtml.status).toBe(200);
    expect(guestHtml.text).toContain('Online card payment is not available yet.');
    for (const forbidden of ['card-pan', 'cardPan', 'cvv', 'CVV', 'expMonth']) {
      expect(guestHtml.text).not.toContain(forbidden);
    }

    const ownerHtml = await httpReq(baseUrlWithSecret, '/owner-portal', {
      headers: { cookie: ownerCookie },
    });
    expect(ownerHtml.status).toBe(200);
    expect(ownerHtml.text).toContain('Online card payment is not available yet.');
    for (const forbidden of ['card-pan', 'cardPan', 'cvv', 'CVV', 'expMonth']) {
      expect(ownerHtml.text).not.toContain(forbidden);
    }
  });

  it('4. Payment webhook fails closed (503) when secret unset, rejects session-secret signature (401), rejects wrong-length signature (401 without throw), and accepts valid webhook-secret signature (200)', async () => {
    const authCode = 'BANK-RRN-W7S08';
    const payload = {
      paymentIntentId: webhookIntentId,
      status: 'BANK_CONFIRMED',
      bankRrnAuthCode: authCode,
    };

    // 4a. PANOPTESH_PAYMENT_WEBHOOK_SECRET unset -> 503 PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED
    const prevEnv = process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
    delete process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'];
    try {
      const unsetRes = await httpReq(baseUrlNoSecret, '/api/superapp/payments/intents/webhook', {
        method: 'POST',
        body: payload,
      });
      expect(unsetRes.status, unsetRes.text).toBe(503);
      expect(unsetRes.json?.['error']).toBe('PAYMENT_WEBHOOK_SECRET_NOT_CONFIGURED');
    } finally {
      if (prevEnv !== undefined) process.env['PANOPTESH_PAYMENT_WEBHOOK_SECRET'] = prevEnv;
    }

    // 4b. Signed with SESSION_SECRET while webhook secret is WEBHOOK_SECRET -> 401
    const sessionSignedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(`${webhookIntentId}:BANK_CONFIRMED:${authCode}`)
      .digest('hex');
    const wrongKeyRes = await httpReq(baseUrlWithSecret, '/api/superapp/payments/intents/webhook', {
      method: 'POST',
      headers: { 'x-payment-webhook-signature': sessionSignedSig },
      body: payload,
    });
    expect(wrongKeyRes.status, wrongKeyRes.text).toBe(401);
    expect(wrongKeyRes.json?.['error']).toBe('INVALID_WEBHOOK_SIGNATURE');

    // 4c. Wrong-length signature (including multi-byte / short) -> 401 and no exception
    const shortSigRes = await httpReq(baseUrlWithSecret, '/api/superapp/payments/intents/webhook', {
      method: 'POST',
      headers: { 'x-payment-webhook-signature': 'short-bad-sig' },
      body: payload,
    });
    expect(shortSigRes.status, shortSigRes.text).toBe(401);
    expect(shortSigRes.json?.['error']).toBe('INVALID_WEBHOOK_SIGNATURE');

    // 4d. Correctly signed with WEBHOOK_SECRET -> 200
    const validSig = crypto
      .createHmac('sha256', WEBHOOK_SECRET)
      .update(`${webhookIntentId}:BANK_CONFIRMED:${authCode}`)
      .digest('hex');
    const okRes = await httpReq(baseUrlWithSecret, '/api/superapp/payments/intents/webhook', {
      method: 'POST',
      headers: { 'x-payment-webhook-signature': validSig },
      body: payload,
    });
    expect(okRes.status, okRes.text).toBe(200);
    expect(okRes.json?.['ok']).toBe(true);
  });
});
