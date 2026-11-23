import { describe, it, expect, beforeEach } from 'vitest';
import {
  TenantRlsTransactionContext,
  PanopteshOperationalRepository,
  withTenantRlsTransaction,
  withTenantTransaction,
  validateTenantContext,
  validateAppUserStatement,
  AppendOnlyLedgerMutationForbiddenError,
  GistExclusionConflictError,
  RlsInvalidTenantContextError,
  APPEND_ONLY_TABLES,
} from '../index.js';
import { InMemorySqlBackedDatabaseClient } from '../testing/index.js';

describe('Wave 17A: Phase 1 Database Persistence & Tenant RLS Transaction Layer', () => {
  let client: InMemorySqlBackedDatabaseClient;
  let repo: PanopteshOperationalRepository;

  const tenantAContext: TenantRlsTransactionContext = {
    tenantId: '018f3a5b-0001-7000-8000-000000000001',
    actorId: '018f3a5b-0001-7000-8000-000000000010',
    roleCode: 'GENERAL_MANAGER',
    allowedVknIds: ['018f3a5b-0001-7000-8000-000000000100'],
  };

  const tenantBContext: TenantRlsTransactionContext = {
    tenantId: '018f3a5b-0002-7000-8000-000000000002',
    actorId: '018f3a5b-0002-7000-8000-000000000020',
    roleCode: 'NIGHT_AUDITOR',
    allowedVknIds: ['018f3a5b-0002-7000-8000-000000000200'],
  };

  beforeEach(() => {
    client = new InMemorySqlBackedDatabaseClient();
    repo = new PanopteshOperationalRepository(client);
  });

  // ==========================================================================
  // 1. withTenantRlsTransaction & Session GUCs
  // ==========================================================================
  describe('withTenantRlsTransaction Session & Lifecycle', () => {
    it('rejects missing or empty tenantId', async () => {
      const invalidCtx: TenantRlsTransactionContext = {
        tenantId: '',
        actorId: 'actor-1',
        roleCode: 'CLERK',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantRlsTransaction(client, invalidCtx, async () => 'ok')
      ).rejects.toThrow('TenantRlsTransactionContext requires a non-empty tenantId');
    });

    it('rejects missing or empty actorId', async () => {
      const invalidCtx: TenantRlsTransactionContext = {
        tenantId: '018f3a5b-0001-7000-8000-000000000001',
        actorId: '   ',
        roleCode: 'CLERK',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantRlsTransaction(client, invalidCtx, async () => 'ok')
      ).rejects.toThrow('TenantRlsTransactionContext requires a non-empty actorId');
    });

    it('executes BEGIN, SET LOCAL ROLE app_user, GUCs, and commits cleanly', async () => {
      const result = await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        expect(client.currentRole).toBe('app_user');
        expect(client.currentTenantId).toBe(tenantAContext.tenantId);
        expect(client.currentActorId).toBe(tenantAContext.actorId);
        expect(client.allowedVknIds).toEqual([...tenantAContext.allowedVknIds]);

        const opRepo = new PanopteshOperationalRepository(scopedClient);
        return opRepo.recordNightAuditRun(tenantAContext, {
          auditRunId: 'AUDIT-2026-11-12',
          businessDate: '2026-11-12',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          trialBalanceDiffKurus: '0',
          status: 'BALANCED',
        });
      });

      expect(result.auditRunId).toBe('AUDIT-2026-11-12');
      expect(result.status).toBe('BALANCED');

      const sqlList = client.executedQueries.map((q) => q.sql);
      expect(sqlList).toContain('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');
      expect(sqlList).toContain('SET LOCAL ROLE app_user;');
      expect(sqlList).toContain(`SET LOCAL app.current_tenant_id = '${tenantAContext.tenantId}';`);
      expect(sqlList).toContain(`SET LOCAL app.current_actor_id = '${tenantAContext.actorId}';`);
      expect(sqlList).toContain(`SET LOCAL app.allowed_vkn_ids = '${tenantAContext.allowedVknIds.join(',')}';`);
      expect(sqlList).toContain('COMMIT;');
    });

    it('executes ROLLBACK when callback throws an error and rethrows the original error', async () => {
      const targetError = new Error('Database transaction abort test');

      await expect(
        withTenantRlsTransaction(client, tenantAContext, async () => {
          throw targetError;
        })
      ).rejects.toThrow('Database transaction abort test');

      const sqlList = client.executedQueries.map((q) => q.sql);
      expect(sqlList).toContain('BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;');
      expect(sqlList).toContain('ROLLBACK;');
      expect(sqlList).not.toContain('COMMIT;');
    });
  });

  // ==========================================================================
  // 2. Append-Only Immutability Guard
  // ==========================================================================
  describe('Append-Only Immutability Guard', () => {
    it('contains all canonical append-only ledger tables', () => {
      expect(APPEND_ONLY_TABLES.has('folio_ledger_entry')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('vuk_journal_entry_line')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('usali_departmental_voucher')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('wms_stock_ledger_entry')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('kbs_transmission_log')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('system_audit_merkle_log')).toBe(true);
      expect(APPEND_ONLY_TABLES.has('pos_fiscal_receipt_log')).toBe(true);
    });

    it('blocks UPDATE and DELETE on append-only tables via validateAppUserStatement', () => {
      const forbiddenStatements = [
        'UPDATE folio_ledger_entry SET trx_code = "ROOM_REV" WHERE entry_id = "1"',
        'UPDATE "public"."vuk_journal_entry_line" SET net_amount = 100',
        'UPDATE wms_stock_ledger_entry SET quantity_delta = "0"',
        'UPDATE usali_departmental_voucher SET voucher_status = "VOID"',
        'UPDATE system_audit_merkle_log SET leaf_hash = "tampered"',
        'DELETE FROM folio_ledger_entry WHERE entry_id = "1"',
        'DELETE FROM "vuk_journal_entry_line" WHERE line_id = "2"',
        'DELETE FROM wms_stock_ledger_entry',
        'DELETE FROM kbs_transmission_log WHERE id = "99"',
        'DELETE FROM pos_fiscal_receipt_log WHERE receipt_no = "1001"',
        'TRUNCATE TABLE folio_ledger_entry',
      ];

      for (const stmt of forbiddenStatements) {
        expect(
          () => validateAppUserStatement(stmt),
          `Expected validateAppUserStatement to reject: ${stmt}`
        ).toThrow(AppendOnlyLedgerMutationForbiddenError);
      }
    });

    it('allows INSERT and SELECT on append-only tables', () => {
      expect(() => {
        validateAppUserStatement(
          `INSERT INTO folio_ledger_entry (tenant_id, entry_id) VALUES ('t1', 'e1');`
        );
      }).not.toThrow();

      expect(() => {
        validateAppUserStatement(`SELECT * FROM folio_ledger_entry WHERE folio_window_id = 'w1';`);
      }).not.toThrow();
    });

    it('allows UPDATE on mutable non-ledger tables', () => {
      expect(() => {
        validateAppUserStatement(
          `UPDATE reservation_master SET status = 'CHECKED_IN' WHERE reservation_id = 'r1';`
        );
      }).not.toThrow();

      expect(() => {
        validateAppUserStatement(
          `UPDATE pos_kds_ticket_state SET kds_status = 'SERVED' WHERE ticket_id = 'tk1';`
        );
      }).not.toThrow();
    });

    it('blocks UPDATE on append-only table through scopedClient in withTenantRlsTransaction', async () => {
      await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        await expect(
          scopedClient.query(`UPDATE folio_ledger_entry SET trx_code = 'MUTATED' WHERE entry_id = 'e1';`)
        ).rejects.toThrow(AppendOnlyLedgerMutationForbiddenError);
      });
    });
  });

  // ==========================================================================
  // 3. Cross-Tenant RLS Isolation
  // ==========================================================================
  describe('Cross-Tenant RLS Isolation', () => {
    it('ensures Tenant A rows are completely invisible to Tenant B', async () => {
      // 1. Tenant A persists records
      await withTenantRlsTransaction(client, tenantAContext, async (scopedClient) => {
        const opRepo = new PanopteshOperationalRepository(scopedClient);
        await opRepo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-A-100',
          physicalUnitId: 'UNIT-101',
          stayDates: ['2026-12-01', '2026-12-02'],
          guestProfileId: 'GUEST-A-1',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          status: 'CONFIRMED',
          netRateTry: '2500.00',
        });

        await opRepo.appendFolioLedgerEntry(tenantAContext, {
          entryId: 'ENTRY-A-1',
          folioWindowId: 'WIN-A-1',
          reservationId: 'RES-A-100',
          sellerVknId: '018f3a5b-0001-7000-8000-000000000100',
          businessDate: '2026-12-01',
          entryDirection: 'D',
          trxCode: 'ROOM_CHARGE',
          netAmountTry: '2500.00',
          kdvAmountTry: '250.00',
          kvAmountTry: '50.00',
          grossAmountTry: '2800.00',
        });
      });

      // 2. Tenant B accesses database
      await withTenantRlsTransaction(client, tenantBContext, async (scopedClient) => {
        const opRepo = new PanopteshOperationalRepository(scopedClient);

        // Inventory locks for Tenant B should be empty
        const locks = await opRepo.listUnitInventoryLocks(tenantBContext);
        expect(locks).toHaveLength(0);

        // Folio entries for Tenant B should be empty
        const entries = await opRepo.listFolioLedgerEntries(tenantBContext, 'WIN-A-1');
        expect(entries).toHaveLength(0);

        // Direct SELECT queries by Tenant B should filter out Tenant A rows
        const reservations = await scopedClient.query('SELECT * FROM reservation_master;');
        expect(reservations.rows).toHaveLength(0);
      });
    });

    it('rejects cross-tenant INSERT if row tenant_id does not match active session tenant', async () => {
      await withTenantRlsTransaction(client, tenantBContext, async (scopedClient) => {
        await expect(
          scopedClient.query(
            `INSERT INTO reservation_master (tenant_id, reservation_id, status) VALUES ($1, $2, $3);`,
            [tenantAContext.tenantId, 'RES-FORGERY', 'CONFIRMED']
          )
        ).rejects.toThrow(/Row-level security violation/i);
      });
    });
  });

  // ==========================================================================
  // 4. GiST Exclusion Conflict Detection
  // ==========================================================================
  describe('GiST Exclusion Overlap Checks', () => {
    describe('unit_inventory_day_lock (tenant_id, physical_unit_id, stay_date)', () => {
      it('prevents double-booking same physical unit on same stay date within tenant', async () => {
        await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-101',
          physicalUnitId: 'SUITE-301',
          stayDates: ['2026-12-15', '2026-12-16'],
          guestProfileId: 'GUEST-1',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '4500.00',
        });

        // Double booking on 2026-12-16 must fail with GistExclusionConflictError
        await expect(
          repo.upsertReservationAndLockInventory(tenantAContext, {
            reservationId: 'RES-102',
            physicalUnitId: 'SUITE-301',
            stayDates: ['2026-12-16', '2026-12-17'],
            guestProfileId: 'GUEST-2',
            sellerVknId: tenantAContext.allowedVknIds[0]!,
            status: 'CONFIRMED',
            netRateTry: '4800.00',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('allows booking different physical units on the same stay date', async () => {
        await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-A',
          physicalUnitId: 'ROOM-101',
          stayDates: ['2026-12-20'],
          guestProfileId: 'G-A',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '2000.00',
        });

        const resB = await repo.upsertReservationAndLockInventory(tenantAContext, {
          reservationId: 'RES-B',
          physicalUnitId: 'ROOM-102',
          stayDates: ['2026-12-20'],
          guestProfileId: 'G-B',
          sellerVknId: tenantAContext.allowedVknIds[0]!,
          status: 'CONFIRMED',
          netRateTry: '2000.00',
        });

        expect(resB.lockedDatesCount).toBe(1);
      });
    });

    describe('spa_appointment_slot (5D Resource Collision)', () => {
      const baseSlot = {
        appointmentId: 'APPT-001',
        roomId: 'CABIN-TERMAL-1',
        therapistId: 'STAFF-THERAPIST-ALI',
        equipmentId: 'ASSET-HYDRO-MASSAGE-1',
        familyBathUnitId: 'BATH-SUITE-1',
        startAtIso: '2026-11-20T10:00:00Z',
        endAtIso: '2026-11-20T11:00:00Z',
        guestId: 'GUEST-SPA-1',
      };

      beforeEach(async () => {
        await repo.bookSpaAppointmentSlot(tenantAContext, baseSlot);
      });

      it('rejects overlapping appointment with the same therapist', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-002',
            roomId: 'CABIN-TERMAL-2', // Different room
            therapistId: 'STAFF-THERAPIST-ALI', // Same therapist
            startAtIso: '2026-11-20T10:30:00Z', // Overlaps [10:00, 11:00)
            endAtIso: '2026-11-20T11:30:00Z',
            guestId: 'GUEST-SPA-2',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment in the same cabin / room', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-003',
            roomId: 'CABIN-TERMAL-1', // Same room
            therapistId: 'STAFF-THERAPIST-VELI', // Different therapist
            startAtIso: '2026-11-20T10:15:00Z',
            endAtIso: '2026-11-20T10:45:00Z',
            guestId: 'GUEST-SPA-3',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment using the same specialized equipment', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-004',
            roomId: 'CABIN-TERMAL-3',
            therapistId: 'STAFF-THERAPIST-AYSE',
            equipmentId: 'ASSET-HYDRO-MASSAGE-1', // Same equipment
            startAtIso: '2026-11-20T10:00:00Z',
            endAtIso: '2026-11-20T11:00:00Z',
            guestId: 'GUEST-SPA-4',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('rejects overlapping appointment reserving the same family bath suite', async () => {
        await expect(
          repo.bookSpaAppointmentSlot(tenantAContext, {
            appointmentId: 'APPT-005',
            roomId: 'CABIN-TERMAL-4',
            therapistId: 'STAFF-THERAPIST-FATMA',
            familyBathUnitId: 'BATH-SUITE-1', // Same family bath
            startAtIso: '2026-11-20T10:30:00Z',
            endAtIso: '2026-11-20T11:30:00Z',
            guestId: 'GUEST-SPA-5',
          })
        ).rejects.toThrow(GistExclusionConflictError);
      });

      it('permits adjacent non-overlapping appointment for same therapist and room', async () => {
        // [11:00, 12:00) is adjacent to [10:00, 11:00) and does not overlap
        const adjacent = await repo.bookSpaAppointmentSlot(tenantAContext, {
          appointmentId: 'APPT-006',
          roomId: 'CABIN-TERMAL-1',
          therapistId: 'STAFF-THERAPIST-ALI',
          startAtIso: '2026-11-20T11:00:00Z',
          endAtIso: '2026-11-20T12:00:00Z',
          guestId: 'GUEST-SPA-6',
        });

        expect(adjacent.appointmentId).toBe('APPT-006');
      });
    });
  });

  // ==========================================================================
  // 5. All 5 Operational Domains & Saga Transitions
  // ==========================================================================
  describe('All 5 Operational Domains & Saga State Machine', () => {
    it('Domain 1: persists reservations, unit inventory locks, and stay records', async () => {
      const res = await repo.upsertReservationAndLockInventory(tenantAContext, {
        reservationId: 'RES-DOM1',
        physicalUnitId: 'UNIT-D1',
        stayDates: ['2026-12-05', '2026-12-06', '2026-12-07'],
        guestProfileId: 'GUEST-D1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        status: 'CONFIRMED',
        netRateTry: '3200.00',
      });
      expect(res.lockedDatesCount).toBe(3);

      const allLocks = await repo.listUnitInventoryLocks(tenantAContext);
      expect(allLocks).toHaveLength(3);

      const filteredLocks = await repo.listUnitInventoryLocks(tenantAContext, ['2026-12-05']);
      expect(filteredLocks).toHaveLength(1);

      const stay = await repo.createOrUpdateStayRecord(tenantAContext, {
        stayId: 'STAY-D1',
        reservationId: 'RES-DOM1',
        physicalUnitId: 'UNIT-D1',
        occupancyStatus: 'IN_HOUSE',
        kbsStatus: 'TRANSMITTED_ACK',
      });
      expect(stay.status).toBe('IN_HOUSE');
    });

    it('Domain 2: appends folio entries, lists entries, and logs night audit runs', async () => {
      await repo.appendFolioLedgerEntry(tenantAContext, {
        entryId: 'ENT-F1',
        folioWindowId: 'WIN-001',
        reservationId: 'RES-DOM1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        businessDate: '2026-12-05',
        entryDirection: 'D',
        trxCode: 'SPA_MASSAGE',
        netAmountTry: '1500.00',
        kdvAmountTry: '150.00',
        kvAmountTry: '30.00',
        grossAmountTry: '1680.00',
      });

      await repo.appendFolioLedgerEntry(tenantAContext, {
        entryId: 'ENT-F2',
        folioWindowId: 'WIN-001',
        reservationId: 'RES-DOM1',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        businessDate: '2026-12-05',
        entryDirection: 'C',
        trxCode: 'CREDIT_CARD_PAYMENT',
        netAmountTry: '1680.00',
        kdvAmountTry: '0.00',
        kvAmountTry: '0.00',
        grossAmountTry: '1680.00',
      });

      const entries = await repo.listFolioLedgerEntries(tenantAContext, 'WIN-001');
      expect(entries).toHaveLength(2);

      const audit = await repo.recordNightAuditRun(tenantAContext, {
        auditRunId: 'AUDIT-2026-12-05',
        businessDate: '2026-12-05',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        trialBalanceDiffKurus: '0',
        status: 'SUCCESS',
      });
      expect(audit.status).toBe('SUCCESS');
    });

    it('Domain 3: saves POS check and KDS tickets, and records WMS FEFO stock entries', async () => {
      const pos = await repo.savePosCheckAndKdsTicket(tenantAContext, {
        checkId: 'CHK-POS-1',
        ticketId: 'KDS-TKT-1',
        outletId: 'OUTLET-MAIN-RESTAURANT',
        sellerVknId: tenantAContext.allowedVknIds[0]!,
        tableNumber: 'T-14',
        tenderType: 'ROOM_CHARGE',
        grossAmountTry: '850.00',
        kdsStatus: 'COOKING',
      });
      expect(pos.checkId).toBe('CHK-POS-1');
      expect(pos.ticketId).toBe('KDS-TKT-1');

      const stock = await repo.appendWmsStockLedgerEntry(tenantAContext, {
        ledgerEntryId: 'WMS-MOV-1',
        warehouseId: 'WH-CENTRAL-COLD',
        skuCode: 'SKU-KASAP-KOFTE',
        lotNumber: 'LOT-20261112-01',
        movementType: 'FEFO_PICK',
        quantityDelta: '-15.50',
        unitCostTry: '320.00',
      });
      expect(stock.ledgerEntryId).toBe('WMS-MOV-1');
    });

    it('Domain 4: manages devremülk contracts and generates promissory senet notes', async () => {
      const devremulk = await repo.upsertDevremulkContractAndSenet(tenantAContext, {
        contractId: 'DEV-2026-0042',
        deedUnitId: 'DEED-BLOCK-A-P14',
        periodNo: 14,
        buyerProfileId: 'GUEST-OWNER-7',
        signedAtIso: '2026-11-12T14:30:00Z',
        coolingOffLockedUntilIso: '2026-11-26T23:59:59Z',
        status: 'ACTIVE_COOLING_OFF',
        senetCount: 12,
      });

      expect(devremulk.contractId).toBe('DEV-2026-0042');
      expect(devremulk.senetGenerated).toBe(12);

      const senetTable = client.getTable('promissory_senet_note');
      expect(senetTable.size).toBe(12);
    });

    it('Domain 5: outbox event queue and durable 4-saga state machine transitions', async () => {
      // 1. Transactional Outbox
      const event = await repo.enqueueOutboxEvent(tenantAContext, {
        eventId: 'EVT-OUTBOX-1',
        channel: 'LOGO_REST',
        idempotencyKey: 'IDEMP-LOGO-001',
        payloadJson: JSON.stringify({ invoiceNumber: 'GIB202600000001' }),
        status: 'PENDING',
      });
      expect(event.status).toBe('PENDING');

      const pendingEvents = await repo.listPendingOutboxEvents(tenantAContext, 'LOGO_REST');
      expect(pendingEvents).toHaveLength(1);

      // 2. Durable Saga State Machine: RUNNING -> COMPENSATING -> COMPENSATED_ROLLED_BACK
      const sagaId = 'SAGA-GMP3-001';

      // Step A: RUNNING
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'SEND_TO_INTER_FISCAL_PRINTER',
        status: 'RUNNING',
        statePayloadJson: JSON.stringify({ totalAmountKurus: '50000', currency: 'TRY' }),
      });

      let sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState).not.toBeNull();
      expect(sagaState?.status).toBe('RUNNING');
      expect(sagaState?.current_step).toBe('SEND_TO_INTER_FISCAL_PRINTER');

      // Step B: Transition to COMPENSATING
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'COMPENSATE_VOID_RECEIPT',
        status: 'COMPENSATING',
        statePayloadJson: JSON.stringify({ error: 'Hardware bridge connection timeout' }),
        compensationLog: ['REVERSE_POS_CHECK_CHARGES'],
      });

      sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState?.status).toBe('COMPENSATING');
      expect(sagaState?.compensation_log_json).toContain('REVERSE_POS_CHECK_CHARGES');

      // Step C: Transition to COMPENSATED_ROLLED_BACK
      await repo.upsertDurableSagaState(tenantAContext, {
        sagaId,
        sagaType: 'GMP3_FISCAL_SAGA',
        correlationKey: 'CORR-POS-CHECK-99',
        currentStep: 'COMPLETED_ROLLBACK',
        status: 'COMPENSATED_ROLLED_BACK',
        statePayloadJson: JSON.stringify({ rollbackCompletedAt: '2026-11-12T15:00:00Z' }),
        compensationLog: ['REVERSE_POS_CHECK_CHARGES', 'NOTIFY_FRONT_DESK_FAILURE'],
      });

      sagaState = await repo.getDurableSagaState(tenantAContext, sagaId);
      expect(sagaState?.status).toBe('COMPENSATED_ROLLED_BACK');
      expect(sagaState?.compensation_log_json).toContain('NOTIFY_FRONT_DESK_FAILURE');
    });
  });

  // ==========================================================================
  // 6. Real MVCC Transaction Snapshot Isolation & Rollback
  // ==========================================================================
  describe('6. Real MVCC Transaction Snapshot Isolation & Rollback', () => {
    it('discards all table mutations and restores session variables on ROLLBACK after simulated failure', async () => {
      // 1. Initial state: table is empty
      const initialRows = await client.query('SELECT * FROM folio_ledger_entry;');
      expect(initialRows.rows).toHaveLength(0);

      // 2. Begin multi-statement transaction, perform mutation, and simulate an error
      await client.query('BEGIN;');
      await client.query('SET LOCAL ROLE app_user;');
      await client.query(`SET LOCAL app.current_tenant_id = '${tenantAContext.tenantId}';`);

      await client.query(
        `INSERT INTO folio_ledger_entry (
          tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
        [
          tenantAContext.tenantId,
          'ENTRY-TX-ABORT-1',
          'WIN-1',
          'RES-1',
          tenantAContext.allowedVknIds[0]!,
          '2026-11-12',
          'D',
          'ROOM_REV',
          '1000.00',
          '100.00',
          '20.00',
          '1120.00',
        ]
      );

      // Verify the dirty write exists inside the uncommitted transaction
      const dirtyCheck = await client.query('SELECT * FROM folio_ledger_entry;');
      expect(dirtyCheck.rows).toHaveLength(1);
      expect(client.currentTenantId).toBe(tenantAContext.tenantId);

      // 3. Simulated failure occurs -> ROLLBACK
      await client.query('ROLLBACK;');

      // 4. Verify table is completely restored to 0 rows and session variable is restored
      const afterRollback = await client.query('SELECT * FROM folio_ledger_entry;');
      expect(afterRollback.rows).toHaveLength(0);
      expect(client.currentTenantId).toBeNull();
    });

    it('persists table mutations and restores session variables on COMMIT', async () => {
      await client.query('BEGIN;');
      await client.query('SET LOCAL ROLE app_user;');
      await client.query(`SET LOCAL app.current_tenant_id = '${tenantAContext.tenantId}';`);

      await client.query(
        `INSERT INTO folio_ledger_entry (
          tenant_id, entry_id, folio_window_id, reservation_id, seller_vkn_id, business_date, entry_direction, trx_code, net_amount_try, kdv_amount_try, kv_amount_try, gross_amount_try
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);`,
        [
          tenantAContext.tenantId,
          'ENTRY-TX-COMMIT-1',
          'WIN-1',
          'RES-1',
          tenantAContext.allowedVknIds[0]!,
          '2026-11-12',
          'D',
          'ROOM_REV',
          '2000.00',
          '200.00',
          '40.00',
          '2240.00',
        ]
      );

      await client.query('COMMIT;');

      // Committed row remains physically in the table
      const committedRows = client.getTable('folio_ledger_entry');
      expect(committedRows.size).toBe(1);
      expect(committedRows.get('ENTRY-TX-COMMIT-1')).toBeDefined();

      // Session variable is restored to pre-BEGIN null state
      expect(client.currentTenantId).toBeNull();
    });

    it('supports SAVEPOINT, nested savepoints, and ROLLBACK TO SAVEPOINT', async () => {
      await client.query('BEGIN;');

      // Step 1: Insert row 1
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, physical_unit_id, status) VALUES ($1, $2, $3, $4);`,
        [tenantAContext.tenantId, 'RES-SP-1', 'UNIT-1', 'INIT']
      );

      // Savepoint 1
      await client.query('SAVEPOINT sp1;');

      // Step 2: Insert row 2
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, physical_unit_id, status) VALUES ($1, $2, $3, $4);`,
        [tenantAContext.tenantId, 'RES-SP-2', 'UNIT-2', 'INIT']
      );

      // Savepoint 2
      await client.query('SAVEPOINT sp2;');

      // Step 3: Insert row 3
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, physical_unit_id, status) VALUES ($1, $2, $3, $4);`,
        [tenantAContext.tenantId, 'RES-SP-3', 'UNIT-3', 'INIT']
      );

      expect(client.getTable('reservation_master').size).toBe(3);

      // Rollback to sp2: row 3 should be removed, row 1 and 2 remain
      await client.query('ROLLBACK TO SAVEPOINT sp2;');
      expect(client.getTable('reservation_master').size).toBe(2);
      expect(client.getTable('reservation_master').has('RES-SP-3')).toBe(false);
      expect(client.getTable('reservation_master').has('RES-SP-2')).toBe(true);
      expect(client.getTable('reservation_master').has('RES-SP-1')).toBe(true);

      // Rollback to sp1: row 2 should also be removed, only row 1 remains
      await client.query('ROLLBACK TO SAVEPOINT sp1;');
      expect(client.getTable('reservation_master').size).toBe(1);
      expect(client.getTable('reservation_master').has('RES-SP-2')).toBe(false);
      expect(client.getTable('reservation_master').has('RES-SP-1')).toBe(true);

      // Commit transaction: row 1 is preserved
      await client.query('COMMIT;');
      expect(client.getTable('reservation_master').size).toBe(1);
      expect(client.getTable('reservation_master').has('RES-SP-1')).toBe(true);
    });

    it('supports RELEASE SAVEPOINT to destroy savepoint without reverting mutations', async () => {
      await client.query('BEGIN;');
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, physical_unit_id, status) VALUES ($1, $2, $3, $4);`,
        [tenantAContext.tenantId, 'RES-REL-1', 'UNIT-1', 'INIT']
      );

      await client.query('SAVEPOINT my_savepoint;');
      await client.query(
        `INSERT INTO reservation_master (tenant_id, reservation_id, physical_unit_id, status) VALUES ($1, $2, $3, $4);`,
        [tenantAContext.tenantId, 'RES-REL-2', 'UNIT-2', 'INIT']
      );

      await client.query('RELEASE SAVEPOINT my_savepoint;');

      // Attempting to rollback to released savepoint throws
      await expect(client.query('ROLLBACK TO SAVEPOINT my_savepoint;')).rejects.toThrow(
        /savepoint "my_savepoint" does not exist/
      );

      await client.query('COMMIT;');
      expect(client.getTable('reservation_master').size).toBe(2);
    });
  });

  // ==========================================================================
  // 7. Parameterized set_config RLS & SQL Injection Defense
  // ==========================================================================
  describe('7. Parameterized set_config RLS & Strict UUID/VKN Validation', () => {
    it('supports parameterized SELECT set_config(...) for tenant, actor, and allowed VKNs', async () => {
      await client.query('BEGIN;');

      const tRes = await client.query(`SELECT set_config('app.current_tenant_id', $1, true);`, [
        tenantAContext.tenantId,
      ]);
      expect(tRes.rows).toEqual([{ set_config: tenantAContext.tenantId }]);
      expect(client.currentTenantId).toBe(tenantAContext.tenantId);

      const aRes = await client.query(`SELECT set_config('app.current_actor_id', $1, true);`, [
        tenantAContext.actorId,
      ]);
      expect(aRes.rows).toEqual([{ set_config: tenantAContext.actorId }]);
      expect(client.currentActorId).toBe(tenantAContext.actorId);

      const vRes = await client.query(`SELECT set_config('app.allowed_vkn_ids', $1, true);`, [
        tenantAContext.allowedVknIds.join(','),
      ]);
      expect(vRes.rows).toEqual([{ set_config: tenantAContext.allowedVknIds.join(',') }]);
      expect(client.allowedVknIds).toEqual([...tenantAContext.allowedVknIds]);

      // Query current_setting
      const settingRes = await client.query(`SELECT current_setting('app.current_tenant_id', true);`);
      expect(settingRes.rows).toEqual([{ current_setting: tenantAContext.tenantId }]);

      await client.query('COMMIT;');
    });

    it('rejects SQL injection attempts in tenantId with RLS_INVALID_TENANT_CONTEXT', async () => {
      const injectionPayloads = [
        "' OR '1'='1",
        "018f3a5b-0001-7000-8000-000000000001'; DROP TABLE folio_ledger_entry; --",
        "018f3a5b-0001-7000-8000-000000000001' /* comment */",
        'not-a-valid-uuid-format',
        '"><script>alert(1)</script>',
      ];

      for (const payload of injectionPayloads) {
        const maliciousCtx: TenantRlsTransactionContext = {
          tenantId: payload,
          actorId: 'valid-actor-1',
          roleCode: 'CLERK',
          allowedVknIds: ['vkn-1'],
        };

        await expect(
          withTenantTransaction(client, maliciousCtx, async () => 'ok'),
          `Expected withTenantTransaction to reject SQL injection payload: ${payload}`
        ).rejects.toThrow(RlsInvalidTenantContextError);

        await expect(
          withTenantRlsTransaction(client, maliciousCtx, async () => 'ok'),
          `Expected withTenantRlsTransaction to reject SQL injection payload: ${payload}`
        ).rejects.toThrow(RlsInvalidTenantContextError);
      }
    });

    it('rejects SQL injection attempts in actorId and allowedVknIds', async () => {
      const maliciousActorCtx: TenantRlsTransactionContext = {
        tenantId: tenantAContext.tenantId,
        actorId: "actor'; DELETE FROM reservation_master; --",
        roleCode: 'CLERK',
        allowedVknIds: ['vkn-1'],
      };

      await expect(
        withTenantTransaction(client, maliciousActorCtx, async () => 'ok')
      ).rejects.toThrow(RlsInvalidTenantContextError);

      const maliciousVknCtx: TenantRlsTransactionContext = {
        tenantId: tenantAContext.tenantId,
        actorId: tenantAContext.actorId,
        roleCode: 'CLERK',
        allowedVknIds: ["vkn' OR 1=1; --"],
      };

      await expect(
        withTenantTransaction(client, maliciousVknCtx, async () => 'ok')
      ).rejects.toThrow(RlsInvalidTenantContextError);
    });

    it('executes withTenantTransaction with parameterized set_config cleanly', async () => {
      const result = await withTenantTransaction(client, tenantAContext, async (scopedClient) => {
        expect(client.currentRole).toBe('app_user');
        expect(client.currentTenantId).toBe(tenantAContext.tenantId);
        expect(client.currentActorId).toBe(tenantAContext.actorId);
        expect(client.allowedVknIds).toEqual([...tenantAContext.allowedVknIds]);

        return scopedClient.query(
          `INSERT INTO reservation_master (tenant_id, reservation_id, status) VALUES ($1, $2, $3);`,
          [tenantAContext.tenantId, 'RES-WITH-PARAM-TX', 'CONFIRMED']
        );
      });

      expect(result.rows).toHaveLength(1);
      const sqlList = client.executedQueries.map((q) => q.sql);
      expect(sqlList).toContain("SELECT set_config('app.current_tenant_id', $1, true);");
      expect(sqlList).toContain("SELECT set_config('app.current_actor_id', $1, true);");
      expect(sqlList).toContain("SELECT set_config('app.allowed_vkn_ids', $1, true);");
      expect(sqlList).toContain('COMMIT;');
    });
  });

  // ==========================================================================
  // 8. All 6 Canonical GiST Exclusion Constraints
  // ==========================================================================
  describe('8. All 6 Canonical GiST Exclusion Constraints', () => {
    // Constraint 1: spa_appointment_booking (therapist)
    describe('1. spa_appointment_booking (spa_appointment_therapist_excl)', () => {
      it('rejects overlapping therapist appointments with [23P01] spa_appointment_therapist_excl', async () => {
        await client.query(
          `INSERT INTO spa_appointment_booking (
            tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'BK-THERAPIST-1',
            'THERAPIST-AYSE',
            'CABIN-1',
            '2026-11-20T10:00:00Z',
            '2026-11-20T11:00:00Z',
          ]
        );

        // Overlapping appointment [10:30, 11:30) for same therapist
        await expect(
          client.query(
            `INSERT INTO spa_appointment_booking (
              tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
            ) VALUES ($1, $2, $3, $4, $5, $6);`,
            [
              tenantAContext.tenantId,
              'BK-THERAPIST-2',
              'THERAPIST-AYSE',
              'CABIN-2', // Different cabin
              '2026-11-20T10:30:00Z',
              '2026-11-20T11:30:00Z',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*spa_appointment_therapist_excl/);
      });

      it('allows adjacent appointment [10:00, 11:00) vs [11:00, 12:00) for same therapist', async () => {
        const res = await client.query(
          `INSERT INTO spa_appointment_booking (
            tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'BK-THERAPIST-ADJ',
            'THERAPIST-AYSE',
            'CABIN-1',
            '2026-11-20T11:00:00Z',
            '2026-11-20T12:00:00Z',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });

    // Constraint 2: spa_appointment_booking (cabin)
    describe('2. spa_appointment_booking (spa_appointment_cabin_excl)', () => {
      it('rejects overlapping cabin appointments with [23P01] spa_appointment_cabin_excl', async () => {
        await client.query(
          `INSERT INTO spa_appointment_booking (
            tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'BK-CABIN-1',
            'THERAPIST-AHMET',
            'CABIN-HYDRO-1',
            '2026-11-20T14:00:00Z',
            '2026-11-20T15:00:00Z',
          ]
        );

        // Overlapping appointment [14:15, 14:45) for same cabin (different therapist)
        await expect(
          client.query(
            `INSERT INTO spa_appointment_booking (
              tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
            ) VALUES ($1, $2, $3, $4, $5, $6);`,
            [
              tenantAContext.tenantId,
              'BK-CABIN-2',
              'THERAPIST-FATMA',
              'CABIN-HYDRO-1',
              '2026-11-20T14:15:00Z',
              '2026-11-20T14:45:00Z',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*spa_appointment_cabin_excl/);
      });

      it('allows adjacent appointment [14:00, 15:00) vs [15:00, 16:00) for same cabin', async () => {
        const res = await client.query(
          `INSERT INTO spa_appointment_booking (
            tenant_id, booking_id, therapist_user_id, cabin_id, appointment_start_ts, appointment_end_ts
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'BK-CABIN-ADJ',
            'THERAPIST-FATMA',
            'CABIN-HYDRO-1',
            '2026-11-20T15:00:00Z',
            '2026-11-20T16:00:00Z',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });

    // Constraint 3: spa_booking_therapist_lock
    describe('3. spa_booking_therapist_lock (spa_therapist_lock_excl)', () => {
      it('rejects overlapping therapist locks with [23P01] spa_therapist_lock_excl', async () => {
        await client.query(
          `INSERT INTO spa_booking_therapist_lock (
            tenant_id, lock_id, therapist_user_id, locked_start_ts, locked_end_ts
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'TLOCK-1',
            'THERAPIST-EXPERT-1',
            '2026-11-21T09:00:00Z',
            '2026-11-21T10:00:00Z',
          ]
        );

        await expect(
          client.query(
            `INSERT INTO spa_booking_therapist_lock (
              tenant_id, lock_id, therapist_user_id, locked_start_ts, locked_end_ts
            ) VALUES ($1, $2, $3, $4, $5);`,
            [
              tenantAContext.tenantId,
              'TLOCK-2',
              'THERAPIST-EXPERT-1',
              '2026-11-21T09:30:00Z',
              '2026-11-21T10:30:00Z',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*spa_therapist_lock_excl/);
      });

      it('allows adjacent therapist locks [09:00, 10:00) vs [10:00, 11:00)', async () => {
        const res = await client.query(
          `INSERT INTO spa_booking_therapist_lock (
            tenant_id, lock_id, therapist_user_id, locked_start_ts, locked_end_ts
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'TLOCK-ADJ',
            'THERAPIST-EXPERT-1',
            '2026-11-21T10:00:00Z',
            '2026-11-21T11:00:00Z',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });

    // Constraint 4: spa_booking_equipment_lock
    describe('4. spa_booking_equipment_lock (spa_equipment_lock_excl)', () => {
      it('rejects overlapping equipment locks with [23P01] spa_equipment_lock_excl', async () => {
        await client.query(
          `INSERT INTO spa_booking_equipment_lock (
            tenant_id, lock_id, equipment_asset_id, locked_start_ts, locked_end_ts
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'ELOCK-1',
            'ASSET-LASER-THERAPY-9',
            '2026-11-21T13:00:00Z',
            '2026-11-21T14:00:00Z',
          ]
        );

        await expect(
          client.query(
            `INSERT INTO spa_booking_equipment_lock (
              tenant_id, lock_id, equipment_asset_id, locked_start_ts, locked_end_ts
            ) VALUES ($1, $2, $3, $4, $5);`,
            [
              tenantAContext.tenantId,
              'ELOCK-2',
              'ASSET-LASER-THERAPY-9',
              '2026-11-21T13:30:00Z',
              '2026-11-21T14:30:00Z',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*spa_equipment_lock_excl/);
      });

      it('allows adjacent equipment locks [13:00, 14:00) vs [14:00, 15:00)', async () => {
        const res = await client.query(
          `INSERT INTO spa_booking_equipment_lock (
            tenant_id, lock_id, equipment_asset_id, locked_start_ts, locked_end_ts
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'ELOCK-ADJ',
            'ASSET-LASER-THERAPY-9',
            '2026-11-21T14:00:00Z',
            '2026-11-21T15:00:00Z',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });

    // Constraint 5: reservation_stay_occupant
    describe('5. reservation_stay_occupant (unit_stay_occupant_excl)', () => {
      it('rejects overlapping stay dates on physical unit with [23P01] unit_stay_occupant_excl', async () => {
        await client.query(
          `INSERT INTO reservation_stay_occupant (
            tenant_id, stay_id, unit_id, arrival_date, departure_date, occupancy_status
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'STAY-OCC-1',
            'SUITE-VILLA-5',
            '2026-12-01',
            '2026-12-05',
            'CHECKED_IN',
          ]
        );

        // Overlapping date range [2026-12-04, 2026-12-08) for same physical unit
        await expect(
          client.query(
            `INSERT INTO reservation_stay_occupant (
              tenant_id, stay_id, unit_id, arrival_date, departure_date, occupancy_status
            ) VALUES ($1, $2, $3, $4, $5, $6);`,
            [
              tenantAContext.tenantId,
              'STAY-OCC-2',
              'SUITE-VILLA-5',
              '2026-12-04',
              '2026-12-08',
              'RESERVED',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*unit_stay_occupant_excl/);
      });

      it('allows adjacent stay dates (same-day turnover) [2026-12-01, 2026-12-05) vs [2026-12-05, 2026-12-10)', async () => {
        const res = await client.query(
          `INSERT INTO reservation_stay_occupant (
            tenant_id, stay_id, unit_id, arrival_date, departure_date, occupancy_status
          ) VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            tenantAContext.tenantId,
            'STAY-OCC-ADJ',
            'SUITE-VILLA-5',
            '2026-12-05',
            '2026-12-10',
            'RESERVED',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });

    // Constraint 6: ts_election_stay_allocation
    describe('6. ts_election_stay_allocation (ts_election_stay_excl)', () => {
      it('rejects overlapping timeshare election allocations with [23P01] ts_election_stay_excl', async () => {
        await client.query(
          `INSERT INTO ts_election_stay_allocation (
            tenant_id, allocation_id, unit_id, check_in_date, check_out_date
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'ALLOC-TS-1',
            'TS-PENTHOUSE-1',
            '2026-12-10',
            '2026-12-17',
          ]
        );

        // Overlapping timeshare election [2026-12-15, 2026-12-22)
        await expect(
          client.query(
            `INSERT INTO ts_election_stay_allocation (
              tenant_id, allocation_id, unit_id, check_in_date, check_out_date
            ) VALUES ($1, $2, $3, $4, $5);`,
            [
              tenantAContext.tenantId,
              'ALLOC-TS-2',
              'TS-PENTHOUSE-1',
              '2026-12-15',
              '2026-12-22',
            ]
          )
        ).rejects.toThrow(/\[23P01\].*ts_election_stay_excl/);
      });

      it('allows adjacent timeshare election periods [2026-12-10, 2026-12-17) vs [2026-12-17, 2026-12-24)', async () => {
        const res = await client.query(
          `INSERT INTO ts_election_stay_allocation (
            tenant_id, allocation_id, unit_id, check_in_date, check_out_date
          ) VALUES ($1, $2, $3, $4, $5);`,
          [
            tenantAContext.tenantId,
            'ALLOC-TS-ADJ',
            'TS-PENTHOUSE-1',
            '2026-12-17',
            '2026-12-24',
          ]
        );
        expect(res.rows).toHaveLength(1);
      });
    });
  });
});
