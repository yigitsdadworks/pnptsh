import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresPoolSqlDriver, toDeterministicUuid } from '@panoptesh/db';
import { createPanopteshPortalServer } from '../portal-server.js';

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 04 — Live HTTP Public HMAC-SHA256 OTA Webhook (/api/ota/webhook/reservation-ingest)', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  let server: http.Server | null = null;
  let baseUrl = '';

  const tenantKey = `s04_http_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const webhookSecret = `whsec_http_${crypto.randomBytes(16).toString('hex')}`;

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const catId = crypto.randomUUID();
  const unitId = crypto.randomUUID();
  const pkgId = crypto.randomUUID();
  const polId = crypto.randomUUID();
  const rpId = crypto.randomUUID();
  const channelId = crypto.randomUUID();

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, '2026-08-01'::date)`,
        [tenantId, `S04H_${suf}`, `Sprint04 HTTP Resort ${suf}`],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint04 HTTP AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `86${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'HTTP Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `HW_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Thermal Suite', 2, 2)`,
        [catId, tenantId, `TSU_${suf}`],
      );
      await client.query(
        `INSERT INTO public.physical_unit
           (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
         VALUES ($1::uuid, $2::uuid, '601', $3::uuid, 6, 'SEC-6', $4::uuid, 'VACANT', 'INSPECTED')`,
        [unitId, tenantId, blockId, catId],
      );
      await client.query(
        `INSERT INTO public.package_wrapper (package_id, tenant_id, package_code, package_name_tr)
         VALUES ($1::uuid, $2::uuid, $3, 'BB')`,
        [pkgId, tenantId, `PKGH_${suf}`],
      );
      await client.query(
        `INSERT INTO public.cancellation_deposit_policy
           (policy_id, tenant_id, policy_code, deposit_pct_at_booking, free_cancel_days_before, late_cancel_penalty_type, late_cancel_penalty_val)
         VALUES ($1::uuid, $2::uuid, $3, 0.00, 7, 'FIRST_NIGHT', 100.00)`,
        [polId, tenantId, `POLH_${suf}`],
      );
      await client.query(
        `INSERT INTO public.rms_rate_plan
           (rate_plan_id, tenant_id, rate_plan_code, rate_plan_name_tr, package_id, cancel_policy_id)
         VALUES ($1::uuid, $2::uuid, $3, 'BAR HTTP', $4::uuid, $5::uuid)`,
        [rpId, tenantId, `BAR_H_${suf}`, pkgId, polId],
      );
      for (const stayDate of ['2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13']) {
        await client.query(
          `INSERT INTO public.rms_daily_rate_restriction_grid
             (tenant_id, rate_plan_id, category_id, stay_date, single_rate, double_rate, extra_adult_rate)
           VALUES ($1::uuid, $2::uuid, $3::uuid, $4::date, 3500.00, 5000.00, 1000.00)`,
          [tenantId, rpId, catId, stayDate],
        );
      }
      await client.query(
        `INSERT INTO public.channel_manager_connection
           (channel_id, tenant_id, channel_code, channel_name, endpoint_url, commission_default_pct, is_active, webhook_signing_secret)
         VALUES ($1::uuid, $2::uuid, 'BOOKING_COM', 'Booking.com', 'https://supply-xml.booking.com', 15.00, true, $3)`,
        [channelId, tenantId, webhookSecret],
      );
      await client.query(
        `INSERT INTO public.channel_sku_mapping
           (tenant_id, channel_id, category_id, rate_plan_id, external_room_code, external_rate_code, rate_multiplier_pct)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'BDC-TSU', 'BDC-BAR', 100.00)`,
        [tenantId, channelId, catId, rpId],
      );
    });

    server = createPanopteshPortalServer({ port: 0, host: '127.0.0.1' });
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await driver.close();
  });

  function signPayload(rawBody: string): string {
    return `sha256=${crypto.createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex')}`;
  }

  it('rejects unsigned and tampered HMAC requests with HTTP 401 when no staff cookie is present', async () => {
    const rawBody = JSON.stringify({
      tenantId: tenantKey,
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-UNAUTH-1',
      externalRoomCode: 'BDC-TSU',
      externalRateCode: 'BDC-BAR',
      checkInDate: '2026-08-10',
      checkOutDate: '2026-08-12',
    });

    // 1. No signature & no staff cookie -> 401
    const unsignedRes = await fetch(`${baseUrl}/api/ota/webhook/reservation-ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: rawBody,
    });
    expect(unsignedRes.status).toBe(401);

    // 2. Tampered HMAC signature -> 401
    const tamperedRes = await fetch(`${baseUrl}/api/ota/webhook/reservation-ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-OTA-Signature': `sha256=${'f'.repeat(64)}`,
      },
      body: rawBody,
    });
    expect(tamperedRes.status).toBe(401);
  });

  it('accepts signed HMAC-SHA256 CREATE, MODIFY, and CANCEL with NO staff session cookie and updates PostgreSQL cleanly', async () => {
    // 1. CREATE
    const createBody = JSON.stringify({
      tenantId: tenantKey,
      action: 'CREATE',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-HTTP-777',
      externalRoomCode: 'BDC-TSU',
      externalRateCode: 'BDC-BAR',
      checkInDate: '2026-08-10',
      checkOutDate: '2026-08-12',
      adults: 2,
      guestName: 'Elena Schmidt',
      citizenshipCountry: 'DE',
    });
    const createRes = await fetch(`${baseUrl}/api/ota/webhook/reservation-ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-OTA-Signature': signPayload(createBody),
      },
      body: createBody,
    });
    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as Record<string, unknown>;
    expect(createdJson['ok']).toBe(true);
    expect(createdJson['agreedTotalTry']).toBe('10000.00');
    const reservationId = String(createdJson['reservationId']);

    // 2. MODIFY (extend to 3 nights -> 15000.00 TRY)
    const modifyBody = JSON.stringify({
      tenantId: tenantKey,
      action: 'MODIFY',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-HTTP-777',
      checkInDate: '2026-08-10',
      checkOutDate: '2026-08-13',
      adults: 2,
    });
    const modifyRes = await fetch(`${baseUrl}/api/ota/webhook/reservation-ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-OTA-Signature': signPayload(modifyBody),
      },
      body: modifyBody,
    });
    expect(modifyRes.status).toBe(200);
    const modifiedJson = (await modifyRes.json()) as Record<string, unknown>;
    expect(modifiedJson['ok']).toBe(true);
    expect(modifiedJson['agreedTotalTry']).toBe('15000.00');

    // 3. CANCEL
    const cancelBody = JSON.stringify({
      tenantId: tenantKey,
      action: 'CANCEL',
      channelCode: 'BOOKING_COM',
      externalReservationId: 'BDC-HTTP-777',
      cancellationReason: 'OTA_GUEST_CANCELLATION',
    });
    const cancelRes = await fetch(`${baseUrl}/api/ota/webhook/reservation-ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-OTA-Signature': signPayload(cancelBody),
      },
      body: cancelBody,
    });
    expect(cancelRes.status).toBe(200);
    const cancelJson = (await cancelRes.json()) as Record<string, unknown>;
    expect(cancelJson['ok']).toBe(true);
    expect(cancelJson['reservationStatus']).toBe('CANCELLED');

    // Verify final PostgreSQL state
    const pgCheck = await driver.withTenantTransaction(tenantId, async (client) =>
      client.query<{ reservation_status: string; fo_occupancy_status: string | null }>(
        `SELECT r.reservation_status, u.fo_occupancy_status
         FROM public.reservation_master r
         LEFT JOIN public.physical_unit u ON u.unit_id = r.assigned_unit_id
         WHERE r.tenant_id = $1::uuid AND r.reservation_id = $2::uuid`,
        [tenantId, reservationId],
      ),
    );
    expect(pgCheck.rows[0]?.reservation_status).toBe('CANCELLED');
    expect(pgCheck.rows[0]?.fo_occupancy_status).toBe('VACANT');
  });
});
