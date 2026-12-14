/**
 * Wave-15 Sprint 03 — Live PostgreSQL 17.11 & Architecture Verification Suite
 * (`packages/db/src/__tests__/pg-wave15-sprint03-d6-d7-d3-purge.test.ts`)
 *
 * Verifies all 7 Sprint 03 findings against real PostgreSQL 17.11 (`panoptesh_test`):
 * - O-P2-6: Migration 044 dropped `public.payment_card_preauth.masked_pan` & removed `'4543-****-****-1234'`
 * - O-P0-5: Retired `/persistence/flush-to-postgres` (404), deleted `flushTenantStateToPostgresAsync` &
 *           `persistTenantSnapshotToPostgresAsync`, extracted `toDeterministicUuid`
 * - O-P0-6: D7 sole-issuer on e-İrsaliye (`LOGO_IRSALIYE` outbox, fail-closed on missing statutory fields,
 *           self-ETTN builders deleted from `connector-tr-statutory` & `contracts`)
 * - O-P2-4: Removed silent `'TR'`/`TCKK` & `'BB'` fallbacks in `ReservationLifecycleRepository`
 * - N-P1-5 / O-P2-3 / O-P2-5: Purged `'4200.00'`, `'101'`, `'301'`, `32`, `'default-tenant'`,
 *           `TENANT_DEFAULT_VKN`, `'THERMAL_MAIN'`, `'FOLIO_W1'`
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  DYNAMIC_DOMAIN_TABLE_REGISTRY,
  LivePostgresWriteThroughAdapter,
  PostgresPoolSqlDriver,
  ReservationLifecycleRepository,
  toDeterministicUuid,
} from '../index.js';
import * as trStatutory from '@panoptesh/connector-tr-statutory';
import * as contracts from '@panoptesh/contracts';
import { EdgeHttpRpcGateway } from '../../../../apps/edge-api-server/src/http-rpc-gateway.js';
import {
  getRouterStateSynchronizer,
  resolveTenantId,
} from '../../../../apps/edge-api-server/src/state/router-state-synchronizer.js';
import {
  ensureTestAuthEnvironment,
  getTestGmActor,
  mintSignedTestGatewayHeaders,
} from '@panoptesh/kernel/testing';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const DB_URL =
  process.env['DATABASE_URL'] ??
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Wave-15 Sprint 03 — D6/D7/D3 Purge & Legacy Snapshot Write-Through Retirement (Live PG 17.11)', () => {
  let driver: PostgresPoolSqlDriver;
  const runSuffix = crypto.randomUUID().slice(0, 8);
  const tenantSlug = `w15s03-${runSuffix}`;
  const tenantUuid = toDeterministicUuid('tenant', tenantSlug);
  const vknUuid = crypto.randomUUID();
  const blockUuid = crypto.randomUUID();
  const catUuid = crypto.randomUUID();
  const unitUuid = crypto.randomUUID();
  const supplierVknTaxNo = `99${String(Math.floor(10000000 + Math.random() * 89999999))}`;
  const prevBlindKey = process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
  const prevKvkkKek = process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];
  const prevActorSecret = process.env['PANOPTESH_ACTOR_SESSION_SECRET'];

  beforeAll(async () => {
    ensureTestAuthEnvironment();
    process.env['PANOPTES_PII_BLIND_INDEX_KEY'] =
      process.env['PANOPTES_PII_BLIND_INDEX_KEY'] || '0123456789abcdef'.repeat(4);
    process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] =
      process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] || 'fedcba9876543210'.repeat(4);

    driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 5 });

    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, 'Wave15 Sprint03 Test Campus', '2026-11-15')
         ON CONFLICT (tenant_id) DO NOTHING`,
        [tenantUuid, tenantSlug.slice(0, 24)],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn (
           vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr
         ) VALUES ($1::uuid, $2::uuid, $3, 'Wave15 Sprint03 Hotel A.S.', 'Bolu VD', 'HOTEL_OPERATOR', '001', '01')
         ON CONFLICT (vkn_id) DO NOTHING`,
        [vknUuid, tenantUuid, supplierVknTaxNo],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, 'BLK_EAST_W15', 'East Thermal Wing', 'HOTEL_WING')
         ON CONFLICT (block_id) DO NOTHING`,
        [blockUuid, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.unit_category (
           category_id, tenant_id, category_code, category_name_tr,
           base_occupancy_adults, max_adults, max_children, max_infants
         ) VALUES ($1::uuid, $2::uuid, 'SUITE_W15', 'Thermal Suite', 2, 3, 2, 1)
         ON CONFLICT (category_id) DO NOTHING`,
        [catUuid, tenantUuid],
      );
      await client.query(
        `INSERT INTO public.physical_unit (
           unit_id, tenant_id, seller_vkn_id, unit_number, block_id, floor_number,
           hk_section_code, category_id, kale_lock_is_online,
           fo_occupancy_status, hk_condition_status, connecting_door_bolted,
           is_wheelchair_accessible, wan_partition_lease_owner
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, 'E-305', $4::uuid, 3,
           'SEC-E', $5::uuid, true,
           'VACANT', 'INSPECTED', false, false, 'EDGE_PRIMARY'
         ) ON CONFLICT (unit_id) DO NOTHING`,
        [unitUuid, tenantUuid, vknUuid, blockUuid, catUuid],
      );
    });
  });

  afterAll(async () => {
    try {
      await driver.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantUuid]);
    } finally {
      await driver.close();
      if (prevBlindKey === undefined) delete process.env['PANOPTES_PII_BLIND_INDEX_KEY'];
      else process.env['PANOPTES_PII_BLIND_INDEX_KEY'] = prevBlindKey;
      if (prevKvkkKek === undefined) delete process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'];
      else process.env['PANOPTESH_KVKK_MASTER_KEK_HEX'] = prevKvkkKek;
      if (prevActorSecret === undefined) delete process.env['PANOPTESH_ACTOR_SESSION_SECRET'];
      else process.env['PANOPTESH_ACTOR_SESSION_SECRET'] = prevActorSecret;
    }
  });

  it('O-P2-6: Migration 044 dropped public.payment_card_preauth.masked_pan and purged 4543-****-****-1234', async () => {
    const colRes = await driver.query<{ column_name: string }>(
      `SELECT column_name
         FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'payment_card_preauth'
          AND column_name = 'masked_pan'`,
    );
    expect(colRes.rows).toHaveLength(0);

    const def = DYNAMIC_DOMAIN_TABLE_REGISTRY['payment_card_preauth'];
    expect(def).toBeDefined();
    expect(def.fields.some((f) => f.column === 'masked_pan')).toBe(false);
    expect(JSON.stringify(def.fields)).not.toContain('4543-****-****-1234');
  });

  it('O-P0-5: Legacy snapshot write-through methods and /persistence/flush-to-postgres route are retired; toDeterministicUuid is standalone', async () => {
    const u1 = toDeterministicUuid('tenant', tenantSlug);
    const u2 = toDeterministicUuid('tenant', tenantSlug);
    expect(u1).toBe(u2);
    expect(u1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    const adapterProto = LivePostgresWriteThroughAdapter.prototype as unknown as Record<string, unknown>;
    expect(adapterProto['persistTenantSnapshotToPostgresAsync']).toBeUndefined();
    expect(adapterProto['upsertRelationalReservationInPostgresAsync']).toBeUndefined();
    expect(typeof adapterProto['loadTenantSnapshotFromPostgresAsync']).toBe('function');
    expect(typeof adapterProto['verifyLivePostgresConnectionAsync']).toBe('function');

    const gateway = new EdgeHttpRpcGateway();
    expect((gateway as unknown as Record<string, unknown>)['flushTenantStateToPostgresAsync']).toBeUndefined();

    const actorHeaders = mintSignedTestGatewayHeaders(
      getTestGmActor({ id: 'usr-w15-admin', tenantUuid }),
    );

    const flushRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/persistence/flush-to-postgres',
      headers: {
        ...actorHeaders,
        'x-tenant-id': tenantUuid,
      },
      body: { tenantId: tenantUuid },
    });
    expect([404, 410]).toContain(flushRes.status);
  });

  it('O-P0-6: Self-ETTN builders are deleted and /documents/statutory/e-irsaliye enforces D7 Logo ERP outbox with fail-closed validation', async () => {
    const statutoryExports = trStatutory as unknown as Record<string, unknown>;
    const contractExports = contracts as unknown as Record<string, unknown>;
    expect(statutoryExports['buildGibEAdisyonUblXml']).toBeUndefined();
    expect(statutoryExports['buildGibEIrsaliyeDespatchAdviceXml']).toBeUndefined();
    expect(contractExports['buildSharedGibEAdisyonUblXml']).toBeUndefined();

    const gateway = new EdgeHttpRpcGateway();
    const mintWmsHeaders = () => ({
      ...mintSignedTestGatewayHeaders(getTestGmActor({ id: 'usr-w15-wms', tenantUuid })),
      'x-tenant-id': tenantUuid,
    });

    // 1. Missing statutory titles/driver/despatchId/lines MUST fail closed with 400
    const missingRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/documents/e-irsaliye',
      headers: mintWmsHeaders(),
      body: {
        supplierVkn: supplierVknTaxNo,
        customerVkn: '1234567890',
        vehiclePlate: '14 ABC 123',
        driverTckn: '10000000146',
      },
    });
    expect(missingRes.status).toBe(400);
    expect((missingRes.body as Record<string, unknown>)['error']).toBe('MISSING_STATUTORY_FIELDS');

    // 2. Unprovisioned supplierVkn MUST fail closed with 422
    const unprovRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/documents/e-irsaliye',
      headers: mintWmsHeaders(),
      body: {
        despatchId: `IRS-UNPROV-${runSuffix}`,
        supplierVkn: '0000000000',
        supplierTitle: 'Unknown Supplier A.S.',
        customerVkn: '1234567890',
        customerTitle: 'Buyer Hotel A.S.',
        vehiclePlate: '14 ABC 123',
        driverFullName: 'Mehmet Demir',
        driverTckn: '10000000146',
        lines: [{ lineId: '1', itemName: 'Thermal Towels', deliveredQuantity: '50.00', unitCode: 'C62' }],
      },
    });
    expect(unprovRes.status).toBe(422);
    expect((unprovRes.body as Record<string, unknown>)['error']).toBe('SELLER_VKN_NOT_PROVISIONED');

    // 3. Complete valid payload enqueues strictly to LOGO_IRSALIYE outbox with seller_vkn_id and ZERO self-ETTN
    const despatchId = `IRS-W15-${runSuffix}`;
    const okRes = await gateway.handleRpcRequest({
      method: 'POST',
      path: '/documents/e-irsaliye',
      headers: mintWmsHeaders(),
      body: {
        despatchId,
        issueDateIso: '2026-11-15',
        supplierVkn: supplierVknTaxNo,
        supplierTitle: 'Wave15 Sprint03 Hotel A.S.',
        customerVkn: '5556667778',
        customerTitle: 'Anatolia Laundry Co.',
        vehiclePlate: '14 NRV 777',
        driverFullName: 'Ahmet Yilmaz',
        driverTckn: '10000000146',
        lines: [{ lineId: '1', itemName: 'Thermal Bathrobes', deliveredQuantity: '25.00', unitCode: 'C62' }],
      },
    });
    expect(okRes.status).toBe(202);
    const okBody = okRes.body as Record<string, unknown>;
    expect(okBody['ok']).toBe(true);
    expect(okBody['status']).toBe('QUEUED_FOR_LOGO_ERP');
    expect(okBody['targetSystem']).toBe('LOGO_IRSALIYE');
    expect(okBody['soleIssuerPolicy']).toBe('D7_LOGO_ERP_ONLY');
    expect(okBody['ettnUuid']).toBeUndefined();

    const outboxCheck = await driver.withTenantTransaction(tenantUuid, async (client) => {
      const r = await client.query<{
        target_system: string;
        seller_vkn_id: string;
        idempotency_key: string;
        payload_jsonb: Record<string, unknown>;
      }>(
        `SELECT target_system, seller_vkn_id::text, idempotency_key, payload_jsonb
           FROM public.integration_transactional_outbox
          WHERE tenant_id = $1::uuid
            AND target_system = 'LOGO_IRSALIYE'
            AND idempotency_key = $2`,
        [tenantUuid, `LOGO_IRSALIYE:${despatchId}`],
      );
      return r.rows[0] ?? null;
    });
    expect(outboxCheck).not.toBeNull();
    expect(outboxCheck?.seller_vkn_id).toBe(vknUuid);
    expect(outboxCheck?.payload_jsonb['supplierTitle']).toBe('Wave15 Sprint03 Hotel A.S.');
    expect(outboxCheck?.payload_jsonb['ettnUuid']).toBeUndefined();
  });

  it('O-P2-4: ReservationLifecycleRepository fails closed on missing citizenshipCountry and missing board_basis_code', async () => {
    const repo = new ReservationLifecycleRepository(driver);

    // Missing citizenshipCountry MUST throw GUEST_CITIZENSHIP_COUNTRY_REQUIRED (zero silent 'TR'/'TCKK')
    await expect(
      repo.upsertProfile(tenantUuid, {
        firstName: 'Elif',
        lastName: 'Kaya',
      }),
    ).rejects.toThrow(/GUEST_CITIZENSHIP_COUNTRY_REQUIRED/);

    // Explicit citizenshipCountry succeeds and persists exact country & docType
    const profile = await repo.upsertProfile(tenantUuid, {
      firstName: 'Lukas',
      lastName: 'Weber',
      citizenshipCountry: 'DE',
      tcknOrPassport: `P${runSuffix.toUpperCase()}99`,
    });
    expect(profile.citizenship_country).toBe('DE');
    expect(profile.identity_doc_type).toBe('PASSPORT');

    // Reissue keycard on a reservation with blank board_basis_code MUST fail closed (zero silent 'BB')
    const resId = crypto.randomUUID();
    const fwId = crypto.randomUUID();
    const stayId = crypto.randomUUID();
    await driver.withTenantTransaction(tenantUuid, async (client) => {
      await client.query(
        `INSERT INTO public.reservation_master (
           reservation_id, tenant_id, pnr_code, primary_profile_id, assigned_unit_id,
           channel_source_code, arrival_date, departure_date,
           is_day_use_gunubirlik, is_queue_room_waiting, reservation_status,
           board_basis_code, hold_generation_token, created_at
         ) VALUES (
           $1::uuid, $2::uuid, $3, $4::uuid, $5::uuid,
           'DIRECT_WEB', '2026-11-15', '2026-11-18',
           false, false, 'CHECKED_IN',
           '   ', gen_random_uuid(), NOW()
         )`,
        [resId, tenantUuid, `PNR${runSuffix.slice(0, 6).toUpperCase()}`, profile.profile_id, unitUuid],
      );
      await client.query(
        `INSERT INTO public.folio_window (
           folio_window_id, tenant_id, reservation_id, window_number,
           window_purpose, seller_vkn_id, payer_profile_id, window_status
         ) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'ACCOMMODATION', $4::uuid, $5::uuid, 'OPEN')`,
        [fwId, tenantUuid, resId, vknUuid, profile.profile_id],
      );
      await client.query(
        `INSERT INTO public.reservation_stay_occupant (
           stay_id, tenant_id, seller_vkn_id, unit_id, arrival_date, departure_date,
           reservation_id, profile_id, sharer_arrival_date, sharer_departure_date,
           completed_months_at_ref, target_folio_window_id, kbs_arrival_status, occupant_status, business_date
         ) VALUES (
           $1::uuid, $2::uuid, $3::uuid, $4::uuid, '2026-11-15', '2026-11-18',
           $5::uuid, $6::uuid, '2026-11-15', '2026-11-18',
           360, $7::uuid, 'QUEUED', 'IN_HOUSE', '2026-11-15'
         )`,
        [stayId, tenantUuid, vknUuid, unitUuid, resId, profile.profile_id, fwId],
      );
    });

    await expect(repo.revokeAndReissueKeycard(tenantUuid, resId)).rejects.toThrow(
      /RESERVATION_BOARD_BASIS_REQUIRED/,
    );
  });

  it('O-P2-3 / N-P1-5 / O-P2-5: Zero default-tenant, TENANT_DEFAULT_VKN, 4200.00, THERMAL_MAIN, or FOLIO_W1 fallbacks', () => {
    expect(() => getRouterStateSynchronizer('')).toThrow(/TENANT_ID_REQUIRED/);
    expect(() =>
      resolveTenantId({
        actor: {
          id: 'u1',
          roles: ['ADMIN'],
          permissions: ['*'],
          allowedVknIds: ['*'],
          allowedBlockIds: ['*'],
          mfaVerified: true,
        },
        scopeContext: { vknId: '' },
        requestId: 'req-1',
        idempotencyKey: 'idem-1',
      } as unknown as Parameters<typeof resolveTenantId>[0]),
    ).toThrow(/TENANT_ID_REQUIRED/);

    // Verify SuperApp source resolves buildingBlock & folioWindowId from PG, not hardcoded THERMAL_MAIN / FOLIO_W1
    const superAppSrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/guest-owner-superapp/src/guest-superapp-server.tsx'),
      'utf8',
    );
    expect(superAppSrc).not.toContain("'THERMAL_MAIN'");
    expect(superAppSrc).not.toContain("'FOLIO_W1'");
    expect(superAppSrc).toContain('resolvedBuildingBlock');
    expect(superAppSrc).toContain('resolvedFolioWindowId');

    // Verify Gateway source has zero '4200.00' or TENANT_DEFAULT_VKN fallbacks
    const gatewaySrc = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/edge-api-server/src/http-rpc-gateway.ts'),
      'utf8',
    );
    expect(gatewaySrc).not.toContain("'4200.00'");
    expect(gatewaySrc).not.toContain('TENANT_DEFAULT_VKN');
  });
});
