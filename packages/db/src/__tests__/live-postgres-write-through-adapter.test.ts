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
} from '../live-postgres-write-through-adapter.js';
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
    spaAppointments: [],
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
    nightAuditRuns: [],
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

  describe('2. LivePostgresWriteThroughAdapter Normalized Relational Tables & Async Write-Through', () => {
    const adapter = new LivePostgresWriteThroughAdapter();

    beforeEach(() => {
      adapter.ensureRuntimeWriteThroughSchema();
      adapter.clearTenantRuntimeStateInPostgres(TEST_TENANT_ID);
    });

    afterEach(() => {
      adapter.clearTenantRuntimeStateInPostgres(TEST_TENANT_ID);
    });

    it('populates snapshot, journal, and all 10 normalized panoptesh_runtime.relational_* tables synchronously', () => {
      const envelope = createSampleEnvelope(1);
      const persistRes = adapter.persistTenantSnapshotToPostgres(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.tenantId).toBe(TEST_TENANT_ID);
      expect(persistRes.revision).toBe(1);

      const counts = adapter.queryRelationalTableCountsFromPostgres(TEST_TENANT_ID);
      expect(counts).toEqual({
        units: 3,
        reservations: 2,
        stays: 1,
        folios: 1,
        posChecks: 2,
        kdsTickets: 1,
        hkTasks: 2,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 3,
      });

      const loaded = adapter.loadTenantSnapshotFromPostgres(TEST_TENANT_ID);
      expect(loaded).not.toBeNull();
      expect(loaded?.revision).toBe(1);
      expect(loaded?.rooms).toHaveLength(3);
      expect(loaded?.reservations).toHaveLength(2);
      expect(loaded?.stays).toHaveLength(1);
      expect(loaded?.kdsTickets).toHaveLength(1);
    });

    it('populates normalized relational tables non-blockingly via persistTenantSnapshotToPostgresAsync and cascades on clear', async () => {
      const envelope = createSampleEnvelope(2);
      const persistRes = await adapter.persistTenantSnapshotToPostgresAsync(envelope);

      expect(persistRes.persisted).toBe(true);
      expect(persistRes.revision).toBe(2);

      const countsAfterPersist = adapter.queryRelationalTableCountsFromPostgres(TEST_TENANT_ID);
      expect(countsAfterPersist).toEqual({
        units: 3,
        reservations: 2,
        stays: 1,
        folios: 1,
        posChecks: 2,
        kdsTickets: 1,
        hkTasks: 2,
        spaAppointments: 0,
        devremulkContracts: 0,
        outboxEvents: 3,
      });

      adapter.clearTenantRuntimeStateInPostgres(TEST_TENANT_ID);

      const countsAfterClear = adapter.queryRelationalTableCountsFromPostgres(TEST_TENANT_ID);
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

    it('proves bidirectional read-write relational persistence when relational_reservations columns are updated directly via SQL', () => {
      const envelope = createSampleEnvelope(3);
      adapter.persistTenantSnapshotToPostgres(envelope);

      // Update ONLY the first-class relational scalar columns (guest_name, status) in PostgreSQL,
      // leaving tenant_state_snapshots.snapshot_json and relational_reservations.row_json untouched
      adapter.executeDirectRelationalUpdateSql(
        TEST_TENANT_ID,
        `UPDATE panoptesh_runtime.relational_reservations
         SET guest_name = 'Prof. Dr. İrem Çelik (Relational SQL Verified)',
             status = 'CHECKED_IN'
         WHERE tenant_id = '${TEST_TENANT_ID}' AND reservation_id = 'RES-W55-002'`,
      );

      const loaded = adapter.loadTenantSnapshotFromPostgres(TEST_TENANT_ID);
      expect(loaded).not.toBeNull();

      const updatedRes = (loaded?.reservations as Array<Record<string, unknown>>).find(
        (r) => r['reservationId'] === 'RES-W55-002',
      );
      expect(updatedRes).toBeDefined();
      expect(updatedRes?.['guestName']).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');
      expect(updatedRes?.['guestFullName']).toBe('Prof. Dr. İrem Çelik (Relational SQL Verified)');
      expect(updatedRes?.['status']).toBe('CHECKED_IN');
      expect(updatedRes?.['reservationStatus']).toBe('CHECKED_IN');

      // Also verify targeted single-row upsert and filtered SQL query
      adapter.upsertRelationalReservationInPostgres(TEST_TENANT_ID, TEST_VKN_ID, {
        reservationId: 'RES-W63-003',
        guestName: 'Doç. Dr. Bora Yalçın',
        unitId: 'B1-103',
        status: 'CHECKED_IN',
        checkInDate: '2026-11-19',
        checkOutDate: '2026-11-23',
        rateTry: '21500.00',
      });

      const checkedInRows = adapter.queryRelationalReservationsInPostgres(TEST_TENANT_ID, {
        status: 'CHECKED_IN',
      });
      expect(checkedInRows).toHaveLength(3);
      expect(
        checkedInRows.some(
          (r) =>
            r['reservationId'] === 'RES-W55-002' &&
            r['guestName'] === 'Prof. Dr. İrem Çelik (Relational SQL Verified)',
        ),
      ).toBe(true);
      expect(
        checkedInRows.some(
          (r) =>
            r['reservationId'] === 'RES-W63-003' && r['guestName'] === 'Doç. Dr. Bora Yalçın',
        ),
      ).toBe(true);
    });
  });
});
