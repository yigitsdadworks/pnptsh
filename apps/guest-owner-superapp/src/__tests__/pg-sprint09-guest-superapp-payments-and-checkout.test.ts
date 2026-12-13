import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CoreFolioAndNightAuditRepository,
  PostgresPoolSqlDriver,
  toDeterministicUuid,
} from '@panoptesh/db';
import { startPciTokenizationVaultDaemon, type PciTokenizationVaultDaemonHandle } from '../../../pci-tokenization-vault/src/index.js';
import { createGuestOwnerSuperAppServer } from '../guest-superapp-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

function extractCookieValue(setCookieHeader: string | null, name: string): string {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(new RegExp(`(?:^|,\\s*)${name}=([^;\\s]+)`));
  return match?.[1] ? `${name}=${match[1]}` : '';
}

describe('Sprint 09 — Guest SuperApp Express Checkout, Payment Intents, Mobile Pre-Check-In & Digital Key Revocation (Live PG 17.11)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 8 });
  const folioRepo = new CoreFolioAndNightAuditRepository(driver);

  const tenantKey = `s09_e2e_${crypto.randomUUID().slice(0, 8)}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantUuid.slice(0, 8).toUpperCase();
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();

  // Units:
  // 201: OCCUPIED/INSPECTED -> Express Checkout with CARD_3DS_TOKEN (1,120.00 TRY)
  // 202: VACANT/DIRTY       -> Mobile Pre-Check-In -> PRE_CHECKED_IN_AWAITING_ROOM
  // 203: VACANT/INSPECTED   -> Mobile Pre-Check-In -> CHECKED_IN + KBS_EGM outbox + Digital Key Revoke
  // 204: OCCUPIED/INSPECTED -> Persisted 3DS Payment Intent + HMAC Webhook + Express Checkout (650.00 TRY)
  // 205: OCCUPIED/INSPECTED -> Express Checkout with EFT_IBAN_REF (420.00 TRY)
  const unit201Id = crypto.randomUUID();
  const unit202Id = crypto.randomUUID();
  const unit203Id = crypto.randomUUID();
  const unit204Id = crypto.randomUUID();
  const unit205Id = crypto.randomUUID();

  const profile201Id = crypto.randomUUID();
  const profile202Id = crypto.randomUUID();
  const profile203Id = crypto.randomUUID();
  const profile204Id = crypto.randomUUID();
  const profile205Id = crypto.randomUUID();

  const res201Id = crypto.randomUUID();
  const res202Id = crypto.randomUUID();
  const res203Id = crypto.randomUUID();
  const res204Id = crypto.randomUUID();
  const res205Id = crypto.randomUUID();

  const pnr201 = `S09A${suf}`;
  const pnr202 = `S09B${suf}`;
  const pnr203 = `S09C${suf}`;
  const pnr204 = `S09D${suf}`;
  const pnr205 = `S09E${suf}`;

  const stay201Id = crypto.randomUUID();
  const stay204Id = crypto.randomUUID();
  const stay205Id = crypto.randomUUID();
  const cred201Id = crypto.randomUUID();
  const cred204Id = crypto.randomUUID();

  const sessionHmacSecret = `s09-session-secret-${suf}`;
  const webhookHmacSecret = `s09-webhook-secret-${suf}`;
  const pciServiceToken = `s09-pci-token-${suf}`;

  let vposAcquirerServer: http.Server;
  let vposAcquirerUrl = '';
  let pciVaultHandle: PciTokenizationVaultDaemonHandle;
  let superAppServer: ReturnType<typeof createGuestOwnerSuperAppServer>;
  let superAppBaseUrl = '';

  const listenServer = async (srv: http.Server): Promise<string> =>
    new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address() as AddressInfo;
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

  async function guestLogin(pnr: string, lastName: string): Promise<string> {
    const res = await fetch(`${superAppBaseUrl}/api/superapp/auth/guest-login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pnr, lastName }),
    });
    expect(res.status).toBe(200);
    const cookie = extractCookieValue(res.headers.get('set-cookie'), 'panoptesh_guest_session');
    expect(cookie).toContain('panoptesh_guest_session=');
    return cookie;
  }

  beforeAll(async () => {
    // 1. Local HTTP VPOS acquirer listener for real PCI Vault authorize-and-charge roundtrip
    vposAcquirerServer = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            approved: true,
            authCode: `VPOS${suf.slice(0, 6)}`,
            rrn: `RRN${Date.now().toString().slice(-9)}`,
          }),
        );
      });
    });
    vposAcquirerUrl = await listenServer(vposAcquirerServer);

    // 2. Real PCI Tokenization Vault daemon (envelope AES-256-GCM + Luhn validation)
    pciVaultHandle = await startPciTokenizationVaultDaemon({
      port: 0,
      host: '127.0.0.1',
      masterKek: crypto.randomBytes(32),
      serviceAuthToken: pciServiceToken,
      disableDiskStore: true,
      vposConfig: {
        gatewayUrl: vposAcquirerUrl,
        apiKey: 's09-vpos-api-key',
      },
    });

    // 3. Seed real PostgreSQL 17.11 tenant, VKN, units, profiles, reservations, stays, keys, and folio charges
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantUuid, `S09_${suf}`, `Sprint09 Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint09 Thermal AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantUuid, `79${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.statutory_tax_rate_schedule (tenant_id, tax_type_code, rate_percent, effective_from)
         VALUES
           ($1::uuid, 'KDV_ROOM_FNB', 10.00, '2024-01-01'::date),
           ($1::uuid, 'KONAKLAMA_VERGISI', 2.00, '2024-01-01'::date)`,
        [tenantUuid],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type, kbs_authority_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Wing S09', 'HOTEL_WING', 'EGM')`,
        [blockId, tenantUuid, `B09_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Deluxe', 2, 2)`,
        [categoryId, tenantUuid, `C09_${suf}`],
      );

      for (const [uId, uNo, foStatus, hkCond] of [
        [unit201Id, '201', 'OCCUPIED', 'INSPECTED'],
        [unit202Id, '202', 'VACANT', 'DIRTY'],
        [unit203Id, '203', 'VACANT', 'INSPECTED'],
        [unit204Id, '204', 'OCCUPIED', 'INSPECTED'],
        [unit205Id, '205', 'OCCUPIED', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 2, 'SEC-2', $6::uuid, $7, $8)`,
          [uId, tenantUuid, vknId, uNo, blockId, categoryId, foStatus, hkCond],
        );
      }

      for (const [pId, fName, lName, doc] of [
        [profile201Id, 'Defne', 'Yilmaz', '10000000146'],
        [profile202Id, 'Mert', 'Kaya', null],
        [profile203Id, 'Ece', 'Demir', null],
        [profile204Id, 'Can', 'Ozturk', '10000000146'],
        [profile205Id, 'Zeynep', 'Acar', '10000000146'],
      ] as const) {
        await client.query(
          `INSERT INTO public.golden_profile
             (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
           VALUES ($1::uuid, $2::uuid, 'TCKK', $3, 'TR', $4, $5, '1990-06-15'::date, 'F')`,
          [pId, tenantUuid, doc, fName, lName],
        );
      }

      // Reservations with explicit multi-night arrival/departure dates (5 nights for res203 to prove no hardcoded 3-day dates)
      for (const [rId, pnr, pId, uId, arr, dep, st] of [
        [res201Id, pnr201, profile201Id, unit201Id, '2026-12-03', '2026-12-05', 'CHECKED_IN'],
        [res202Id, pnr202, profile202Id, unit202Id, '2026-12-05', '2026-12-09', 'CONFIRMED'],
        [res203Id, pnr203, profile203Id, unit203Id, '2026-12-05', '2026-12-10', 'CONFIRMED'],
        [res204Id, pnr204, profile204Id, unit204Id, '2026-12-04', '2026-12-05', 'CHECKED_IN'],
        [res205Id, pnr205, profile205Id, unit205Id, '2026-12-04', '2026-12-05', 'CHECKED_IN'],
      ] as const) {
        await client.query(
          `INSERT INTO public.reservation_master
             (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
              channel_source_code, arrival_date, departure_date, reservation_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, $8::date, $9)`,
          [rId, tenantUuid, pnr, pId, categoryId, uId, arr, dep, st],
        );
      }

      // Create open folio windows, stays & active BLE digital keys for in-house rooms 201, 204, 205
      for (const [rId, pId, uId, sId, cId, arr, dep] of [
        [res201Id, profile201Id, unit201Id, stay201Id, cred201Id, '2026-12-03', '2026-12-05'],
        [res204Id, profile204Id, unit204Id, stay204Id, cred204Id, '2026-12-04', '2026-12-05'],
        [res205Id, profile205Id, unit205Id, stay205Id, null, '2026-12-04', '2026-12-05'],
      ] as const) {
        const fwId = crypto.randomUUID();
        await client.query(
          `INSERT INTO public.folio_window
             (folio_window_id, tenant_id, reservation_id, window_number, window_purpose, seller_vkn_id, payer_profile_id, window_status)
           VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'GUEST_PRIMARY', $4::uuid, $5::uuid, 'OPEN')`,
          [fwId, tenantUuid, rId, vknId, pId],
        );
        await client.query(
          `INSERT INTO public.reservation_stay_occupant
             (stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
              reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
              completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::date, $6::date,
                   $7::uuid, $8::uuid, $5::date, $6::date,
                   360, $9::uuid, 'PENDING_KBS_DISPATCH', 'IN_HOUSE', $10::date)`,
          [sId, tenantUuid, vknId, uId, arr, dep, rId, pId, fwId, businessDate],
        );
        if (cId) {
          await client.query(
            `INSERT INTO public.credential_media_pass
               (credential_id, tenant_id, stay_id, holder_profile_id, target_folio_window_id,
                media_type, mifare_uid_hex, kale_key_seq_counter, scope_1_door_status,
                scope_2_wallet_mode, scope_4_board_code)
             VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5::uuid,
                     'BLE_MOBILE_KEY', $6, 1, 'ACTIVE', 'FOLIO_CHARGING_ENABLED', 'FB_THERMAL')`,
            [cId, tenantUuid, sId, pId, fwId, `BLE-${cId.slice(0, 12).toUpperCase()}`],
          );
        }
      }
    });

    // 4. Post real 120.01.001 charges via CoreFolioAndNightAuditRepository
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res201Id,
      trxCode: 'ROOM_NIGHT',
      grossAmountTry: '1120.00',
      description: 'Thermal Deluxe Nightly Accommodation',
    });
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res204Id,
      trxCode: 'SPA_THERMAL',
      grossAmountTry: '650.00',
      description: 'Private Thermal Family Bath',
    });
    await folioRepo.postFolioCharge(tenantKey, {
      reservationId: res205Id,
      trxCode: 'FNB_DINNER',
      grossAmountTry: '420.00',
      description: 'Anatolian Grill Dinner',
    });

    // 5. Start live Guest & Owner SuperApp server (:4103)
    superAppServer = createGuestOwnerSuperAppServer({
      tenantId: tenantKey,
      pgDriver: driver,
      requireAuth: true,
      sessionHmacSecret,
      bridgeHmacSecret: webhookHmacSecret,
      hardwareDaemons: {
        pciVaultUrl: pciVaultHandle.url,
        pciServiceToken,
      },
    });
    superAppBaseUrl = await listenServer(superAppServer);
  }, 30_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => superAppServer?.close(() => resolve()));
    await pciVaultHandle?.stop();
    await new Promise<void>((resolve) => vposAcquirerServer?.close(() => resolve()));
    await driver.close();
  }, 20_000);

  it('1. Live Guest Folio Statement (GET /api/superapp/folio & SSR /folio-checkout) renders real 120.01.001 PG balance & aligned payment UI', async () => {
    const cookie = await guestLogin(pnr201, 'Yilmaz');

    const folioRes = await fetch(`${superAppBaseUrl}/api/superapp/folio`, {
      headers: { cookie },
    });
    expect(folioRes.status).toBe(200);
    const folioJson = (await folioRes.json()) as {
      ok: boolean;
      folioBalanceTry: string;
      folioItems: Array<{ description: string; amountTry: string }>;
      activeKeys: Array<{ credentialId: string; doorStatus: string }>;
    };
    expect(folioJson.ok).toBe(true);
    expect(folioJson.folioBalanceTry).toBe('1120.00');
    expect(folioJson.folioItems.length).toBeGreaterThanOrEqual(1);
    expect(folioJson.folioItems[0]?.amountTry).toBe('1120.00');
    expect(folioJson.activeKeys.some((k) => k.credentialId === cred201Id && k.doorStatus === 'ACTIVE')).toBe(true);

    const htmlRes = await fetch(`${superAppBaseUrl}/folio-checkout`, {
      headers: { cookie },
    });
    expect(htmlRes.status).toBe(200);
    const html = await htmlRes.text();
    expect(html).toContain('1120.00 TRY');
    expect(html).toContain('value="3DS_CREDIT_CARD"');
    expect(html).toContain('value="SAVED_VCC_TOKEN"');
    expect(html).toContain('value="APPLE_GOOGLE_PAY"');
    expect(html).toContain('value="EFT_IBAN_REF"');
    expect(html).not.toContain('Enter PCI Vault Payment Token');
  });

  it('2. Rejects Express Checkout with 402 if 120.01.001 balance > 0 without payment (leaves reservation & unit untouched)', async () => {
    const cookie = await guestLogin(pnr201, 'Yilmaz');

    const res = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ paymentMethod: '3DS_CREDIT_CARD', skipPayment: true }),
    });
    expect(res.status).toBe(402);
    const body = (await res.json()) as { ok: boolean; error: string; folioBalanceTry: string };
    expect(body.ok).toBe(false);
    expect(body.error).toBe('OUTSTANDING_FOLIO_BALANCE_REQUIRES_PAYMENT');
    expect(body.folioBalanceTry).toBe('1120.00');

    // Verify PG state remained untouched
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res201Id)).toBe('1120.00');
    const state = await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const r = await tx.query<{ reservation_status: string; fo_occupancy_status: string }>(
        `SELECT rm.reservation_status, pu.fo_occupancy_status
           FROM public.reservation_master rm
           JOIN public.physical_unit pu ON pu.unit_id = rm.assigned_unit_id
          WHERE rm.reservation_id = $1::uuid`,
        [res201Id],
      );
      return r.rows[0];
    });
    expect(state?.reservation_status).toBe('CHECKED_IN');
    expect(state?.fo_occupancy_status).toBe('OCCUPIED');
  });

  it('3. PCI Vault Tokenize + Express Checkout (CARD_3DS_TOKEN) settles 1,120.00 TRY -> 0.00, closes windows, CHECKED_OUT, VACANT/DIRTY, DEPARTURE_CLEAN, revokes keys, enqueues GIB_UBL_TR + KBS_CIKIS', async () => {
    const cookie = await guestLogin(pnr201, 'Yilmaz');

    // Tokenize card via SuperApp proxy -> real PCI Vault daemon
    const tokRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/tokenize`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        pan: '4532015112830366',
        expiryMonth: 12,
        expiryYear: 2029,
        cvv: '842',
      }),
    });
    expect(tokRes.status).toBe(200);
    const tokJson = (await tokRes.json()) as { ok: boolean; token: string; cardBrand: string };
    expect(tokJson.ok).toBe(true);
    expect(tokJson.token).toMatch(/^tok_/);

    // Execute Express Checkout with CARD_3DS_TOKEN (previously rejected with 400!)
    const coRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        paymentMethod: 'CARD_3DS_TOKEN',
        paymentToken: tokJson.token,
        expectedAmountTry: '1120.00',
      }),
    });
    const coJson = (await coRes.json()) as {
      ok: boolean;
      error?: string;
      settledAmountTry: string;
      remainingFolioBalanceTry: string;
      revokedKeysCount: number;
      closedWindowsCount: number;
      hkTaskId: string;
      gibOutboxId: string;
      kbsOutboxId: string;
    };
    expect(coRes.status, JSON.stringify(coJson)).toBe(200);
    expect(coJson.ok).toBe(true);
    expect(coJson.settledAmountTry).toBe('1120.00');
    expect(coJson.remainingFolioBalanceTry).toBe('0.00');
    expect(coJson.revokedKeysCount).toBe(1);
    expect(coJson.closedWindowsCount).toBeGreaterThanOrEqual(1);
    expect(coJson.hkTaskId).toBeTruthy();

    // Verify all PostgreSQL side effects
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res201Id)).toBe('0.00');

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const rm = await tx.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE reservation_id = $1::uuid`,
        [res201Id],
      );
      expect(rm.rows[0]?.reservation_status).toBe('CHECKED_OUT');

      const rso = await tx.query<{ occupant_status: string }>(
        `SELECT occupant_status FROM public.reservation_stay_occupant WHERE reservation_id = $1::uuid`,
        [res201Id],
      );
      expect(rso.rows[0]?.occupant_status).toBe('CHECKED_OUT');

      const fw = await tx.query<{ window_status: string }>(
        `SELECT window_status FROM public.folio_window WHERE reservation_id = $1::uuid`,
        [res201Id],
      );
      expect(fw.rows.every((w) => w.window_status === 'CLOSED')).toBe(true);

      const pu = await tx.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit WHERE unit_id = $1::uuid`,
        [unit201Id],
      );
      expect(pu.rows[0]?.fo_occupancy_status).toBe('VACANT');
      expect(pu.rows[0]?.hk_condition_status).toBe('DIRTY');

      const hk = await tx.query<{ task_type: string; task_status: string }>(
        `SELECT task_type, task_status FROM public.hk_room_cleaning_task WHERE unit_id = $1::uuid AND task_type = 'DEPARTURE_CLEAN'`,
        [unit201Id],
      );
      expect(hk.rows.length).toBeGreaterThanOrEqual(1);
      expect(hk.rows[0]?.task_status).toBe('QUEUED');

      const key = await tx.query<{ scope_1_door_status: string; revoked_reason: string | null }>(
        `SELECT scope_1_door_status, revoked_reason FROM public.credential_media_pass WHERE credential_id = $1::uuid`,
        [cred201Id],
      );
      expect(key.rows[0]?.scope_1_door_status).toBe('REVOKED');
      expect(key.rows[0]?.revoked_reason).toBe('EXPRESS_CHECKOUT');

      const outbox = await tx.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND ((payload_jsonb->>'reservationId') = $2 OR outbox_id = $3::uuid)`,
        [tenantUuid, res201Id, coJson.gibOutboxId],
      );
      const targets = outbox.rows.map((o) => `${o.target_system}:${o.delivery_status}`);
      expect(targets).toContain('LOGO_SALES_INVOICE:PENDING');
      expect(targets).toContain('KBS_CIKIS:PENDING');
    });
  });

  it('4. Persisted 3DS Payment Intent lifecycle (rejects unverified intent & bad HMAC webhook, accepts verified webhook) + EFT_IBAN_REF checkout', async () => {
    const cookie204 = await guestLogin(pnr204, 'Ozturk');

    // 4a. Create 3DS payment intent in PostgreSQL
    const createRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie204 },
      body: JSON.stringify({
        paymentMethod: '3DS_CREDIT_CARD',
        intentType: '3DS_PAYMENT',
        vposGatewayCode: 'IYZICO_3DS',
      }),
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      ok: boolean;
      paymentIntent: { payment_intent_id: string; webhook_status: string; amount_requested: string };
    };
    const intentId = createdJson.paymentIntent.payment_intent_id;
    expect(createdJson.paymentIntent.webhook_status).toBe('3DS_CHALLENGE_PENDING');
    expect(createdJson.paymentIntent.amount_requested).toBe('650.00');

    // 4b. Unverified intent MUST NOT be accepted for Express Checkout
    const prematureRes = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie204 },
      body: JSON.stringify({ paymentMethod: '3DS_CREDIT_CARD', paymentIntentId: intentId }),
    });
    expect(prematureRes.status).toBe(402);

    // 4c. Forged HMAC webhook MUST be rejected with 401
    const badWebhookRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-payment-webhook-signature': 'deadbeef',
      },
      body: JSON.stringify({
        paymentIntentId: intentId,
        status: 'AUTHORIZED',
        bankRrnAuthCode: 'RRN-3DS-998877',
      }),
    });
    expect(badWebhookRes.status).toBe(401);

    // 4d. Valid HMAC-SHA256 webhook authorizes intent in PostgreSQL
    const authCode = 'RRN-3DS-998877';
    const validSig = crypto
      .createHmac('sha256', webhookHmacSecret)
      .update(`${intentId}:AUTHORIZED:${authCode}`)
      .digest('hex');
    const goodWebhookRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-payment-webhook-signature': validSig,
      },
      body: JSON.stringify({
        paymentIntentId: intentId,
        status: 'AUTHORIZED',
        bankRrnAuthCode: authCode,
      }),
    });
    const goodWebhookBody = await goodWebhookRes.text();
    expect(goodWebhookRes.status, goodWebhookBody).toBe(200);

    // 4e. Express Checkout with verified paymentIntentId succeeds & settles 650.00 -> 0.00
    const co204Res = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie204 },
      body: JSON.stringify({ paymentMethod: '3DS_CREDIT_CARD', paymentIntentId: intentId }),
    });
    expect(co204Res.status).toBe(200);
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res204Id)).toBe('0.00');

    const intentState = await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const r = await tx.query<{ webhook_status: string }>(
        `SELECT webhook_status FROM public.pay_by_link_intent WHERE payment_intent_id = $1::uuid`,
        [intentId],
      );
      return r.rows[0]?.webhook_status;
    });
    expect(intentState).toBe('SETTLED');

    // 4f. EFT_IBAN_REF Express Checkout on room 205 (Wave-2 Sprint 03: unverified EFT returns 202 PENDING_BANK_VERIFICATION, then settles after HMAC bank webhook!)
    const cookie205 = await guestLogin(pnr205, 'Acar');
    const pending205Res = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie205 },
      body: JSON.stringify({
        paymentMethod: 'EFT_IBAN_REF',
        ibanReference: 'TR330006100519786457841326',
      }),
    });
    const pending205Text = await pending205Res.text();
    expect(pending205Res.status, pending205Text).toBe(202);
    const pending205Json = JSON.parse(pending205Text) as {
      ok: boolean;
      status: string;
      paymentIntentId: string;
      frontDeskTicketId: string;
    };
    expect(pending205Json.status).toBe('PENDING_BANK_VERIFICATION');
    expect(pending205Json.paymentIntentId).toBeTruthy();
    expect(pending205Json.frontDeskTicketId).toBeTruthy();
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res205Id)).toBe('420.00');

    // Verify EFT via HMAC bank webhook -> BANK_CONFIRMED
    const eftBankRef = 'EFT-BANK-CONF-205';
    const eftSig = crypto
      .createHmac('sha256', webhookHmacSecret)
      .update(`${pending205Json.paymentIntentId}:BANK_CONFIRMED:${eftBankRef}`)
      .digest('hex');
    const eftHookRes = await fetch(`${superAppBaseUrl}/api/superapp/payments/intents/webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-payment-webhook-signature': eftSig,
      },
      body: JSON.stringify({
        paymentIntentId: pending205Json.paymentIntentId,
        status: 'BANK_CONFIRMED',
        bankRrnAuthCode: eftBankRef,
      }),
    });
    expect(eftHookRes.status).toBe(200);

    // Now Express Checkout with verified EFT succeeds & settles 420.00 -> 0.00
    const co205Res = await fetch(`${superAppBaseUrl}/api/superapp/express-checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie205 },
      body: JSON.stringify({
        paymentMethod: 'EFT_IBAN_REF',
        ibanReference: 'TR330006100519786457841326',
      }),
    });
    expect(co205Res.status).toBe(200);
    expect(await folioRepo.getReservationBalanceTry(tenantKey, res205Id)).toBe('0.00');
  });

  it('5. Mobile Pre-Check-In enforces HK INSPECTED gate (DIRTY -> PRE_CHECKED_IN_AWAITING_ROOM; INSPECTED -> CHECKED_IN + real dates + PENDING KBS_EGM) & Digital Key Revocation', async () => {
    // 5a. Room 202 is DIRTY -> PRE_CHECKED_IN_AWAITING_ROOM (does NOT flip unit to OCCUPIED!)
    const cookie202 = await guestLogin(pnr202, 'Kaya');
    const dirtyRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie202 },
      body: JSON.stringify({
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1988-05-14',
        gender: 'M',
        idDocumentRef: 's3://kbs-docs/mert-kaya-id.jpg',
        kvkkConsentAccepted: true,
        digitalSignatureData: 'sig:mert-kaya-2026-12-05',
      }),
    });
    expect(dirtyRes.status).toBe(200);
    const dirtyJson = (await dirtyRes.json()) as {
      ok: boolean;
      preCheckInStatus: string;
      roomReady: boolean;
      kbsOutboxQueued: boolean;
    };
    expect(dirtyJson.ok).toBe(true);
    expect(dirtyJson.preCheckInStatus).toBe('PRE_CHECKED_IN_AWAITING_ROOM');
    expect(dirtyJson.roomReady).toBe(false);
    expect(dirtyJson.kbsOutboxQueued).toBe(false);

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const pu = await tx.query<{ fo_occupancy_status: string; hk_condition_status: string }>(
        `SELECT fo_occupancy_status, hk_condition_status FROM public.physical_unit WHERE unit_id = $1::uuid`,
        [unit202Id],
      );
      expect(pu.rows[0]?.fo_occupancy_status).toBe('VACANT');
      expect(pu.rows[0]?.hk_condition_status).toBe('DIRTY');

      const gp = await tx.query<{ tckn_or_passport: string; id_document_ref: string; kvkk_consent_accepted: boolean }>(
        `SELECT tckn_or_passport, id_document_ref, kvkk_consent_accepted FROM public.golden_profile WHERE profile_id = $1::uuid`,
        [profile202Id],
      );
      expect(gp.rows[0]?.tckn_or_passport).toBe('10000000146');
      expect(gp.rows[0]?.id_document_ref).toBe('s3://kbs-docs/mert-kaya-id.jpg');
      expect(gp.rows[0]?.kvkk_consent_accepted).toBe(true);
    });

    // 5b. Room 203 is INSPECTED (5-night stay 2026-12-05 -> 2026-12-10) -> CHECKED_IN + PENDING KBS_EGM outbox (NEVER fake SENT_CONFIRMED!)
    const cookie203 = await guestLogin(pnr203, 'Demir');
    const readyRes = await fetch(`${superAppBaseUrl}/api/superapp/mobile-checkin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie203 },
      body: JSON.stringify({
        tcknOrPassport: '10000000146',
        citizenshipCountry: 'TR',
        birthDate: '1992-09-21',
        gender: 'F',
        idDocumentRef: 's3://kbs-docs/ece-demir-id.jpg',
        kvkkConsentAccepted: true,
        digitalSignatureData: 'sig:ece-demir-2026-12-05',
      }),
    });
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as {
      ok: boolean;
      preCheckInStatus: string;
      roomReady: boolean;
      arrivalDate: string;
      departureDate: string;
      kbsOutboxQueued: boolean;
      credentialId: string;
    };
    expect(readyJson.ok).toBe(true);
    expect(readyJson.preCheckInStatus).toBe('CHECKED_IN');
    expect(readyJson.roomReady).toBe(true);
    expect(readyJson.arrivalDate).toBe('2026-12-05');
    expect(readyJson.departureDate).toBe('2026-12-10'); // Real 5-night stay, NOT hardcoded 3 days!
    expect(readyJson.kbsOutboxQueued).toBe(true);
    expect(readyJson.credentialId).toBeTruthy();

    await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const rso = await tx.query<{ kbs_arrival_status: string; occupant_status: string; departure_date: string }>(
        `SELECT kbs_arrival_status, occupant_status, TO_CHAR(departure_date, 'YYYY-MM-DD') AS departure_date
           FROM public.reservation_stay_occupant WHERE reservation_id = $1::uuid`,
        [res203Id],
      );
      expect(rso.rows[0]?.occupant_status).toBe('IN_HOUSE');
      expect(rso.rows[0]?.kbs_arrival_status).toBe('PENDING_KBS_DISPATCH'); // NEVER fake SENT_CONFIRMED!
      expect(rso.rows[0]?.departure_date).toBe('2026-12-10');

      const kbsOutbox = await tx.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid AND target_system = 'KBS_EGM' AND (payload_jsonb->>'reservationId') = $2`,
        [tenantUuid, res203Id],
      );
      expect(kbsOutbox.rows.length).toBe(1);
      expect(kbsOutbox.rows[0]?.delivery_status).toBe('PENDING');
    });

    // 5c. Revoke Digital Key (POST /api/superapp/digital-key/revoke) -> REVOKED in PostgreSQL
    const revokeRes = await fetch(`${superAppBaseUrl}/api/superapp/digital-key/revoke`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookie203 },
      body: JSON.stringify({ reason: 'LOST_PHONE_GUEST_REPORTED' }),
    });
    expect(revokeRes.status).toBe(200);
    const revokeJson = (await revokeRes.json()) as {
      ok: boolean;
      status: string;
      revokedCount: number;
      revokedCredentialIds: string[];
    };
    expect(revokeJson.ok).toBe(true);
    expect(revokeJson.status).toBe('REVOKED');
    expect(revokeJson.revokedCount).toBe(1);
    expect(revokeJson.revokedCredentialIds).toContain(readyJson.credentialId);

    const keyRow = await driver.withTenantTransaction(tenantUuid, async (tx) => {
      const r = await tx.query<{ scope_1_door_status: string; revoked_reason: string | null }>(
        `SELECT scope_1_door_status, revoked_reason FROM public.credential_media_pass WHERE credential_id = $1::uuid`,
        [readyJson.credentialId],
      );
      return r.rows[0];
    });
    expect(keyRow?.scope_1_door_status).toBe('REVOKED');
    expect(keyRow?.revoked_reason).toBe('LOST_PHONE_GUEST_REPORTED');
  });
});
