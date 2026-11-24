/**
 * @panoptesh/db — Wave 55: Relational PostgreSQL 17 Persistence & Prisma Foreign-Key Integrity Suite
 * (`packages/db/src/__tests__/live-postgres-write-through-adapter.test.ts`)
 *
 * Verifies:
 * 1. `packages/db/prisma/schema.prisma` has >= 35 `@relation` declarations while preserving all 153 canonical tables.
 * 2. `LivePostgresWriteThroughAdapter` provisions normalized relational runtime tables (`relational_tenants`,
 *    `relational_units`, `relational_reservations`, `relational_folios`, `relational_pos_checks`,
 *    `relational_hk_tasks`, `relational_outbox_events`) with foreign key cascades and RLS policies.
 * 3. `persistTenantSnapshotToPostgres` and `persistTenantSnapshotToPostgresAsync` atomically populate
 *    both snapshot/journal and all 6 normalized `panoptesh_runtime.relational_*` tables, and
 *    `queryRelationalTableCountsFromPostgres` returns accurate row counts.
 */

import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  LivePostgresWriteThroughAdapter,
  RuntimeTenantSnapshotEnvelope,
  toDeterministicUuid,
} from '../live-postgres-write-through-adapter.js';
import {
  getSharedPostgresPoolDriver,
  mapPostgresErrorToHttpStatus,
} from '../pg-pool-driver.js';
import { clearTestTenantRuntimeStateInPostgresAsync } from '../testing/index.js';
import {
  resolvePrismaSchemaPath,
  verifyPrismaAndCanonicalTableParity,
} from '../schema-ddl-manifest.js';

const TEST_TENANT_ID = 'wave55-relational-tenant-001';
const TEST_VKN_ID = '9990005501';

function createSampleEnvelope(revision = 1): RuntimeTenantSnapshotEnvelope {
  return {
    tenantId: TEST_TENANT_ID,
    vknId: TEST_VKN_ID,
    revision,
    lastMutationProcedure: 'frontDesk.checkInWithRelationalSync',
    savedAtIso: '2026-11-16T17:00:00.000Z',
    rooms: [
      {
        unitId: 'B1-101',
        roomNumber: '101',
        categoryCode: 'VILLA_2BR',
        foStatus: 'OCCUPIED',
        hkStatus: 'INSPECTED',
        isOoo: false,
      },
      {
        unitId: 'B1-102',
        roomNumber: '102',
        categoryCode: 'SUITE_1BR',
        foStatus: 'VACANT',
        hkStatus: 'DIRTY',
        isOoo: false,
      },
      {
        unitId: 'B1-103',
        roomNumber: '103',
        categoryCode: 'STD_THERMAL',
        foStatus: 'VACANT',
        hkStatus: 'OUT_OF_ORDER',
        isOoo: true,
      },
    ],
    reservations: [
      {
        reservationId: 'RES-W55-001',
        guestName: 'Çağrı Öztürk',
        unitId: 'B1-101',
        status: 'CHECKED_IN',
        checkInDate: '2026-11-16',
        checkOutDate: '2026-11-20',
        rateTry: '14500.00',
      },
      {
        reservationId: 'RES-W55-002',
        guestName: 'İdil Şahin',
        unitId: 'B1-102',
        status: 'CONFIRMED',
        checkInDate: '2026-11-18',
        checkOutDate: '2026-11-22',
        rateTry: '18250.00',
      },
    ],
    stays: [
      {
        stayId: 'STAY-W55-001',
        reservationId: 'RES-W55-001',
        unitId: 'B1-101',
      },
    ],
    folios: [
      {
        folioId: 'FOL-W55-001',
        vknOrTckn: TEST_VKN_ID,
        balanceTryString: '14500.00',
        windows: [
          { windowNumber: 1, purpose: 'W1_ACCOMMODATION', sellerVkn: TEST_VKN_ID, balanceTry: '14500.00' },
          { windowNumber: 2, purpose: 'W2_EXTRAS', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
          { windowNumber: 3, purpose: 'W3_SPA_CLINIC', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
          { windowNumber: 4, purpose: 'W4_DEVREMULK', sellerVkn: TEST_VKN_ID, balanceTry: '0.00' },
        ],
      },
    ],
    posChecks: [
      {
        checkId: 'CHK-W55-001',
        tableCode: 'TERRACE-04',
        status: 'OPEN',
        totalTry: '1850.00',
      },
      {
        checkId: 'CHK-W55-002',
        tableCode: 'LOBBY-02',
        status: 'CLOSED_FOLIO_CHARGED',
        totalTry: '920.00',
      },
    ],
    kdsTickets: [
      {
        ticketId: 'KDS-W55-001',
        checkId: 'CHK-W55-001',
        status: 'FIRED',
      },
    ],
    hkTasks: [
      {
        taskId: 'HK-W55-001',
        unitId: 'B1-102',
        stage: 'CLEANING_STARTED',
      },
      {
        taskId: 'HK-W55-002',
        unitId: 'B1-103',
        stage: 'QUEUED',
      },
    ],
    spaAppointments: [
      {
        appointmentId: 'SPA-W55-001',
        guestName: 'Dr. Selin Demir',
        treatmentName: 'Termal Balneoterapi 50dk',
        status: 'CONFIRMED',
      },
    ],
    devremulkContracts: [],
    outboxEvents: [
      {
        eventId: 'EV-W55-001',
        channel: 'GIB_EFATURA',
        status: 'DELIVERED',
      },
      {
        eventId: 'EV-W55-002',
        channel: 'JANDARMA_KBS',
        status: 'QUEUED',
      },
      {
        eventId: 'EV-W55-003',
        channel: 'LOGO_TIGER_MAHSUP',
        status: 'DELIVERED',
      },
    ],
    nightAuditRuns: [
      {
        runId: 'NA-W55-001',
        businessDate: '2026-11-12',
        status: 'COMPLETED',
        varianceTry: '0.00',
      },
    ],
  };
}

describe('Wave 55: Relational PostgreSQL 17 Persistence & Prisma Foreign-Key Integrity', () => {
  describe('1. Prisma Schema @relation Foreign-Key Integrity (>= 35 Relations & 153 Models)', () => {
    it('verifies schema.prisma contains at least 35 explicit @relation(...) foreign key declarations and 153 models', () => {
      const schemaPath = resolvePrismaSchemaPath();
      const schemaContent = fs.readFileSync(schemaPath, 'utf8');

      const relationMatches = schemaContent.match(/@relation\s*\(/g) ?? [];
      expect(relationMatches.length).toBeGreaterThanOrEqual(35);

      const parity = verifyPrismaAndCanonicalTableParity(schemaPath);
      expect(parity.valid).toBe(true);
      expect(parity.prismaModelCount).toBe(153);
      expect(parity.totalCanonicalTables).toBe(153);
      expect(parity.modelsWithZeroFloat).toBe(true);
    });
  });

  describe('2. LivePostgresWriteThroughAdapter Canonical Normalized Public Tables & Async Write-Through', () => {
    const adapter = new LivePostgresWriteThroughAdapter();

    beforeEach(async () => {
      await adapter.ensureRuntimeWriteThroughSchemaAsync();
      await clearTestTenantRuntimeStateInPostgresAsync(getSharedPostgresPoolDriver(), TEST_TENANT_ID);
    });

    afterEach(async () => {
      await clearTestTenantRuntimeStateInPostgresAsync(getSharedPostgresPoolDriver(), TEST_TENANT_ID);
    });

    it('persists and reloads canonical public.* rows and mutation journal asynchronously via pool driver', async () => {
      const envelope = createSampleEnvelope(1);
      const persistRes = await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.tenantId).toBe(TEST_TENANT_ID);
      expect(persistRes.revision).toBe(1);

      const counts = await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(counts.units).toBe(3);
      expect(counts.reservations).toBe(2);
      expect(counts.stays).toBe(1);
      expect(counts.folios).toBe(1);
      expect(counts.posChecks).toBe(2);
      expect(counts.kdsTickets).toBe(1);
      expect(counts.hkTasks).toBe(2);
      expect(counts.spaAppointments).toBe(1);
      expect(counts.outboxEvents).toBe(3);

      const loaded = await adapter.loadTenantSnapshotFromPostgresAsync(TEST_TENANT_ID);
      expect(loaded).not.toBeNull();
      expect(loaded?.revision).toBe(1);
      expect(loaded?.rooms).toHaveLength(3);
      expect(loaded?.reservations).toHaveLength(2);
      expect(loaded?.posChecks).toHaveLength(2);
      expect(loaded?.kdsTickets).toHaveLength(1);
      expect(loaded?.hkTasks).toHaveLength(2);
      expect(loaded?.spaAppointments).toHaveLength(1);
      expect(loaded?.outboxEvents).toHaveLength(3);
      expect(loaded?.nightAuditRuns).toHaveLength(1);
    });

    it('persists canonical public.* rows non-blockingly and clears cleanly on clearTenantRuntimeStateInPostgresAsync', async () => {
      const envelope = createSampleEnvelope(2);
      const persistRes = await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.revision).toBe(2);

      const countsAfterPersist =
        await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(countsAfterPersist.units).toBe(3);
      expect(countsAfterPersist.reservations).toBe(2);
      expect(countsAfterPersist.folios).toBe(1);
      expect(countsAfterPersist.hkTasks).toBe(2);
      expect(countsAfterPersist.outboxEvents).toBe(3);

      await clearTestTenantRuntimeStateInPostgresAsync(getSharedPostgresPoolDriver(), TEST_TENANT_ID);

      const countsAfterClear =
        await adapter.queryRelationalTableCountsFromPostgresAsync(TEST_TENANT_ID);
      expect(countsAfterClear).toEqual({
        units: 0,
        reservations: 0,
        stays: 0,
        folios: 0,
        posChecks: 0,
        kdsTickets: 0,
        hkTasks: 0,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 0,
      });
    });

    it('supports targeted reservation status updates, single-row upserts, and filtered queries directly on public.reservation_master', async () => {
      const envelope = createSampleEnvelope(3);
      await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      const updatedCount = await adapter.updateRelationalReservationGuestAsync(
        TEST_TENANT_ID,
        'RES-W55-002',
        'Prof. Dr. İrem Çelik (Relational SQL Verified)',
        'CHECKED_IN',
      );
      expect(updatedCount).toBe(1);

      await adapter.upsertRelationalReservationInPostgresAsync(TEST_TENANT_ID, TEST_VKN_ID, {
        reservationId: 'RES-W63-003',
        guestName: 'Doç. Dr. Bora Yalçın',
        unitId: 'B1-103',
        status: 'CHECKED_IN',
        checkInDate: '2026-11-19',
        checkOutDate: '2026-11-23',
        rateTry: '21500.00',
      });

      const checkedInRows = await adapter.queryRelationalReservationsInPostgresAsync(TEST_TENANT_ID, {
        status: 'CHECKED_IN',
      });
      expect(checkedInRows.length).toBeGreaterThanOrEqual(2);
      expect(checkedInRows.every((r) => r['status'] === 'CHECKED_IN')).toBe(true);
    });
  });

  describe('3. Spot 2 & Spot 3 True OLTP Integrity: Balanced Ledger, GiST Rejections & Statutory CHECK Constraints', () => {
    const adapter = new LivePostgresWriteThroughAdapter();

    it('writes balanced D/C folio ledger entries into public.folio_ledger_entry via canonical adapter', async () => {
      const tenantId = `spot3-bal-${Date.now()}`;
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const envelope: RuntimeTenantSnapshotEnvelope = {
        ...createSampleEnvelope(10),
        tenantId,
        businessDate: '2026-11-16',
        folios: [
          {
            folioId: 'FOL-BAL-01',
            reservationId: 'RES-W55-001',
            windowNumber: 1,
            lines: [
              { lineId: 'LINE-1', trxCode: 'RM_TARIFF', grossAmountTry: '14500.00', businessDate: '2026-11-16' },
            ],
          },
        ],
      };

      const res = await adapter.persistTenantSnapshotToPostgresAsync(envelope);
      expect(res.persisted).toBe(true);

      const poolDriver = getSharedPostgresPoolDriver();
      const sumsRes = await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
        client.query<{ debit_sum: string; credit_sum: string }>(
          `SELECT
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'D'), 0)::numeric(18,2)::text AS debit_sum,
             COALESCE(SUM(gross_amount_try) FILTER (WHERE entry_direction = 'C'), 0)::numeric(18,2)::text AS credit_sum
           FROM public.folio_ledger_entry
           WHERE tenant_id = $1::uuid`,
          [tenantUuid],
        ),
      );
      const row = sumsRes.rows[0]!;
      expect(row.debit_sum).toBe('14500.00');
      expect(row.credit_sum).toBe('14500.00');
    });

    it('enforces real GiST 23P01 exclusions for overlapping active stays on public.reservation_stay_occupant', async () => {
      const tenantId = `spot3-gist-${Date.now()}`;
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const vknUuid = toDeterministicUuid('vkn', `${tenantId}:${TEST_VKN_ID}`);
      await adapter.persistTenantSnapshotToPostgresAsync({
        ...createSampleEnvelope(1),
        tenantId,
      });

      const unitUuid = toDeterministicUuid('unit', `${tenantId}:B1-101`);
      const res1Uuid = toDeterministicUuid('reservation', `${tenantId}:RES-W55-001`);
      const res2Uuid = toDeterministicUuid('reservation', `${tenantId}:RES-W55-002`);
      const folioUuid = toDeterministicUuid('folio_window', `${tenantId}:FOL-W55-001`);
      const profileUuid = toDeterministicUuid('golden_profile', `${tenantId}:PRIMARY`);
      const poolDriver = getSharedPostgresPoolDriver();

      await poolDriver.withTenantTransaction(tenantUuid, async (client) => {
        await client.query(
          `INSERT INTO public.reservation_stay_occupant (
             stay_id, id, tenant_id, seller_vkn_id, unit_id,
             arrival_date, departure_date, reservation_id, profile_id,
             sharer_arrival_date, sharer_departure_date,
             completed_months_at_ref, age_discrepancy_flagged,
             target_folio_window_id, kbs_arrival_status, kbs_departure_status,
             occupant_status, business_date, created_at
           ) VALUES (
             gen_random_uuid(), gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
             '2026-11-16'::date, '2026-11-20'::date, $4::uuid, $5::uuid,
             '2026-11-16'::date, '2026-11-20'::date,
             360, false, $6::uuid, 'PENDING', 'PENDING', 'IN_HOUSE', '2026-11-16'::date, NOW()
           )`,
          [tenantUuid, vknUuid, unitUuid, res1Uuid, profileUuid, folioUuid],
        );
      });

      let stayOverlapErr: unknown;
      try {
        await poolDriver.withTenantTransaction(tenantUuid, async (client) => {
          await client.query(
            `INSERT INTO public.reservation_stay_occupant (
               stay_id, id, tenant_id, seller_vkn_id, unit_id,
               arrival_date, departure_date, reservation_id, profile_id,
               sharer_arrival_date, sharer_departure_date,
               completed_months_at_ref, age_discrepancy_flagged,
               target_folio_window_id, kbs_arrival_status, kbs_departure_status,
               occupant_status, business_date, created_at
             ) VALUES (
               gen_random_uuid(), gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,
               '2026-11-18'::date, '2026-11-21'::date, $4::uuid, $5::uuid,
               '2026-11-18'::date, '2026-11-21'::date,
               360, false, $6::uuid, 'PENDING', 'PENDING', 'IN_HOUSE', '2026-11-18'::date, NOW()
             )`,
            [tenantUuid, vknUuid, unitUuid, res2Uuid, profileUuid, folioUuid],
          );
        });
      } catch (err) {
        stayOverlapErr = err;
      }
      expect(stayOverlapErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(stayOverlapErr).status).toBe(409);
    });

    it('enforces chk_kmk_634_min_15_nights and chk_folio_entry_direction statutory CHECK constraints with SQLSTATE 23514', async () => {
      const tenantId = `spot2-chk-${Date.now()}`;
      const tenantUuid = toDeterministicUuid('tenant', tenantId);
      const vknUuid = toDeterministicUuid('vkn', `${tenantId}:${TEST_VKN_ID}`);
      const unitUuid = toDeterministicUuid('unit', `${tenantId}:B1-101`);
      const folioUuid = toDeterministicUuid('folio_window', `${tenantId}:FOL-W55-001`);
      const profileUuid = toDeterministicUuid('golden_profile', `${tenantId}:PRIMARY`);
      await adapter.persistTenantSnapshotToPostgresAsync({
        ...createSampleEnvelope(1),
        tenantId,
      });

      const poolDriver = getSharedPostgresPoolDriver();

      let kmkErr: unknown;
      try {
        await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
          client.query(
            `INSERT INTO public.timeshare_deed_contract (
               ts_contract_id, tenant_id, seller_vkn_id, contract_no, legal_regime, unit_id,
               annual_period_no, period_nights, period_co_owner_num, period_co_owner_den,
               tapu_unit_share_num, tapu_unit_share_den, buyer_profile_id, construction_permit_ok,
               contract_currency, total_contract_price, signed_at, handwritten_ack_verified,
               cooling_off_ends_at, estate_escrow_hold, contract_status
             ) VALUES (
               gen_random_uuid(), $1::uuid, $2::uuid, 'INVALID-7D-KMK', 'KMK_634_DEED_MIN_15D'::timeshare_legal_regime_enum, $3::uuid,
               2, 7, 1, 24, 1, 24000, $4::uuid, true,
               'TRY', 240000.00, NOW(), true, NOW() + interval '14 days', true, 'ACTIVE'
             )`,
            [tenantUuid, vknUuid, unitUuid, profileUuid],
          ),
        );
      } catch (err) {
        kmkErr = err;
      }
      expect(kmkErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(kmkErr).status).toBe(422);

      let dirErr: unknown;
      try {
        await poolDriver.withTenantTransaction(tenantUuid, async (client) =>
          client.query(
            `INSERT INTO public.folio_ledger_entry (
               entry_id, tenant_id, folio_window_id, seller_vkn_id, business_date, occurred_at,
               entry_direction, trx_code, usali_schedule_code, logo_gl_account_code,
               is_non_fiscal_passthrough, net_amount_try, kdv_rate_pct, kdv_amount_try,
               konaklama_tax_rate_pct, konaklama_tax_amt_try, gross_amount_try,
               fx_currency_code, fx_amount, tcmb_fx_rate, is_revenue, is_operating_expense
             ) VALUES (
               gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, '2026-11-16'::date, NOW(),
               'X', 'BAD-DIR', 'SCH-01', '600.01.001',
               false, 100.00, 10.00, 10.00, 1.00, 1.00, 111.00,
               'TRY', 111.00, 1.00, true, false
             )`,
            [tenantUuid, folioUuid, vknUuid],
          ),
        );
      } catch (err) {
        dirErr = err;
      }
      expect(dirErr).toBeDefined();
      expect(mapPostgresErrorToHttpStatus(dirErr).status).toBe(422);
    });
  });
});
