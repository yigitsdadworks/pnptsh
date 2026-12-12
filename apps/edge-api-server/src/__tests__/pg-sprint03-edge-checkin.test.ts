import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresPoolSqlDriver, toDeterministicUuid } from '@panoptesh/db';
import { DOMAIN_ROUTER_REGISTRY } from '../routers/domain-routers.js';

const getCheckInHandler = () => {
  const proc = (DOMAIN_ROUTER_REGISTRY.frontDeskCheckIn.procedures as Record<string, { handler?: (...args: any[]) => Promise<unknown> }>)[
    'executeFrontDeskCheckIn'
  ];
  if (!proc?.handler) throw new Error('executeFrontDeskCheckIn handler not attached');
  return proc.handler;
};

const DB_URL =
  process.env['DATABASE_URL'] ||
  'postgres://postgres:postgres@127.0.0.1:5432/panoptesh_test';

describe('Sprint 03 — Edge executeFrontDeskCheckIn Live PostgreSQL Readiness & KBS Outbox', () => {
  const driver = new PostgresPoolSqlDriver({ connectionString: DB_URL, max: 4 });
  const tenantKey = `s03_edge_${crypto.randomUUID().slice(0, 8)}`;
  const tenantId = toDeterministicUuid('tenant', tenantKey);
  const suf = tenantId.slice(0, 8);
  const businessDate = '2026-12-05';

  const vknId = crypto.randomUUID();
  const blockId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  const unitDirtyId = crypto.randomUUID();
  const unitOooId = crypto.randomUUID();
  const unitCleanInspectedId = crypto.randomUUID();
  const profileId = crypto.randomUUID();
  const resDirtyId = crypto.randomUUID();
  const resOooId = crypto.randomUUID();
  const resReadyId = crypto.randomUUID();

  beforeAll(async () => {
    process.env['DATABASE_URL'] = DB_URL;
    await driver.withTransaction(async (client) => {
      await client.query(
        `INSERT INTO public.resort_tenant_campus (tenant_id, campus_code, campus_name, current_business_date)
         VALUES ($1::uuid, $2, $3, $4::date)`,
        [tenantId, `S03E_${suf}`, `Sprint03 Edge Resort ${suf}`, businessDate],
      );
      await client.query(
        `INSERT INTO public.legal_entity_vkn
           (vkn_id, tenant_id, vkn_tax_number, legal_title, tax_office_name, entity_role, logo_company_nr, logo_period_nr)
         VALUES ($1::uuid, $2::uuid, $3, 'Sprint03 Edge AS', 'Bolu VD', 'OPERATOR_RESORT', 1, 1)`,
        [vknId, tenantId, `71${String(Date.now()).slice(-8)}`],
      );
      await client.query(
        `INSERT INTO public.campus_building_block (block_id, tenant_id, block_code, block_name, block_type)
         VALUES ($1::uuid, $2::uuid, $3, 'Edge Wing', 'HOTEL_WING')`,
        [blockId, tenantId, `BE_${suf}`],
      );
      await client.query(
        `INSERT INTO public.unit_category (category_id, tenant_id, category_code, category_name_tr, max_adults, max_children)
         VALUES ($1::uuid, $2::uuid, $3, 'Deluxe Edge', 2, 1)`,
        [categoryId, tenantId, `CE_${suf}`],
      );
      for (const [uId, uNo, hk] of [
        [unitDirtyId, '501', 'DIRTY'],
        [unitOooId, '502', 'OUT_OF_ORDER'],
        [unitCleanInspectedId, '503', 'INSPECTED'],
      ] as const) {
        await client.query(
          `INSERT INTO public.physical_unit
             (unit_id, tenant_id, unit_number, block_id, floor_number, hk_section_code, category_id, fo_occupancy_status, hk_condition_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, 5, 'SEC-5', $5::uuid, 'RESERVED', $6)`,
          [uId, tenantId, uNo, blockId, categoryId, hk],
        );
      }
      await client.query(
        `INSERT INTO public.golden_profile
           (profile_id, tenant_id, identity_doc_type, tckn_or_passport, citizenship_country, first_name, last_name, birth_date, gender)
         VALUES ($1::uuid, $2::uuid, 'TCKK', '10000000146', 'TR', 'Selin', 'Acar', '1990-06-15'::date, 'F')`,
        [profileId, tenantId],
      );
      for (const [rId, pnr, uId] of [
        [resDirtyId, `EDG-D-${suf.slice(0, 5)}`, unitDirtyId],
        [resOooId, `EDG-O-${suf.slice(0, 5)}`, unitOooId],
        [resReadyId, `EDG-R-${suf.slice(0, 5)}`, unitCleanInspectedId],
      ] as const) {
        await client.query(
          `INSERT INTO public.reservation_master
             (reservation_id, tenant_id, pnr_code, primary_profile_id, booked_category_id, assigned_unit_id,
              channel_source_code, arrival_date, departure_date, reservation_status)
           VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::uuid, $6::uuid, 'DIRECT', $7::date, ($7::date + 2), 'CONFIRMED')`,
          [rId, tenantId, pnr, profileId, categoryId, uId, businessDate],
        );
      }
    });
  });

  afterAll(async () => {
    await driver.withTransaction(async (client) => {
      await client.query(`DELETE FROM public.resort_tenant_campus WHERE tenant_id = $1::uuid`, [tenantId]);
    });
    await driver.close();
  });

  const makeCtx = () => ({
    tenantId: tenantKey,
    actorId: 'ACTOR-FD-01',
    roleCode: 'FRONT_DESK_AGENT',
    correlationId: crypto.randomUUID(),
    timestampIso: new Date().toISOString(),
  });

  it('rejects DIRTY room in PostgreSQL without INSPECTED default bypass', async () => {
    await expect(
      getCheckInHandler()(
        {
          tenantId: tenantKey,
          reservationId: resDirtyId,
          roomNumber: '501',
          guestName: 'Selin Acar',
          tcknOrPassport: '10000000146',
          jurisdiction: 'EGM_POLIS',
        },
        makeCtx() as never,
      ),
    ).rejects.toThrow(/INSPECTED|DIRTY|InvalidStateTransition/i);
  });

  it('rejects OUT_OF_ORDER room in PostgreSQL', async () => {
    await expect(
      getCheckInHandler()(
        {
          tenantId: tenantKey,
          reservationId: resOooId,
          roomNumber: '502',
          guestName: 'Selin Acar',
          tcknOrPassport: '10000000146',
          jurisdiction: 'EGM_POLIS',
        },
        makeCtx() as never,
      ),
    ).rejects.toThrow(/UNIT_OUT_OF_ORDER/i);
  });

  it('checks in INSPECTED room, updates PG reservation_master + physical_unit, and persists PENDING KBS_EGM outbox row', async () => {
    const result = await getCheckInHandler()(
      {
        tenantId: tenantKey,
        reservationId: resReadyId,
        roomNumber: '503',
        guestName: 'Selin Acar',
        tcknOrPassport: '10000000146',
        jurisdiction: 'EGM_POLIS',
      },
      makeCtx() as never,
    );
    expect((result as Record<string, unknown>)['occupancyStatus']).toBe('OCCUPIED');

    const pgState = await driver.withTenantTransaction(tenantId, async (client) => {
      const r = await client.query<{ reservation_status: string }>(
        `SELECT reservation_status FROM public.reservation_master WHERE tenant_id = $1::uuid AND reservation_id = $2::uuid`,
        [tenantId, resReadyId],
      );
      const u = await client.query<{ fo_occupancy_status: string }>(
        `SELECT fo_occupancy_status FROM public.physical_unit WHERE tenant_id = $1::uuid AND unit_id = $2::uuid`,
        [tenantId, unitCleanInspectedId],
      );
      const ob = await client.query<{ target_system: string; delivery_status: string }>(
        `SELECT target_system, delivery_status FROM public.integration_transactional_outbox
         WHERE tenant_id = $1::uuid AND idempotency_key = $2`,
        [tenantId, `KBS-GIRIS-${resReadyId}`],
      );
      return { resStatus: r.rows[0]?.reservation_status, foStatus: u.rows[0]?.fo_occupancy_status, outbox: ob.rows[0] };
    });

    expect(pgState.resStatus).toBe('CHECKED_IN');
    expect(pgState.foStatus).toBe('OCCUPIED');
    expect(pgState.outbox?.target_system).toBe('KBS_EGM');
    expect(pgState.outbox?.delivery_status).toBe('PENDING');
  });
});
